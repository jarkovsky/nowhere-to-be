// The buildings that are models made in Blender (see models/README.md), put into the meshes of the
// places they stand in. A model's front looks the way a car's does; a place's local +Z is its front
// (see frame.js), so each is turned half round as it is set down. Its nodes go by their names to one
// of three builders: `glass…` to the panes, which are clear, `glow…` to what lights up at night, and
// the rest to the place's own parts, so a building costs no more to draw than if it were typed there.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { windowGlow } from '../glow.js';
import { sheenOfSky } from '../reflection.js';
import { glowOf, windowMaterial } from '../windowlight.js';

const ABOUT = new THREE.Matrix4().makeRotationY(Math.PI);
const euler = new THREE.Euler();
const turned = new THREE.Quaternion();
const spot = new THREE.Vector3();
const unscaled = new THREE.Vector3(1, 1, 1);

/** The matrix that sets a model down at a place given as `frame.at` gives it: { x, y, z, ry }, with `rz` to tilt it up a slope along its front. */
function setDown({ x, y, z, ry = 0, rz = 0 }) {
  return new THREE.Matrix4()
    .compose(spot.set(x, y, z), turned.setFromEuler(euler.set(0, ry, rz, 'YXZ')), unscaled)
    .multiply(ABOUT);
}

/** Clear glass one can see a room through, with the sky in it where it is seen at a low angle. */
export const paneMaterial = sheenOfSky(
  new THREE.MeshPhongMaterial({
    name: 'panes',
    vertexColors: true,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    shininess: 90,
    specular: '#8a949a',
  }),
  { facing: 0.08, glance: 0.7, wet: 0.2, solid: true },
);

/** `windowMaterial` for a mesh with a model in it, which is lit by its own normals. */
const smoothWindowMaterial = Object.assign(windowMaterial.clone(), {
  flatShading: false,
  onBeforeCompile: windowMaterial.onBeforeCompile,
});

/**
 * Gives `shine` the `strength` at the corners of the triangles light comes out of: those of the front
 * of a pane, and of the underside of a lamp. Each such face has a soft light round it (see glow.js),
 * which the edges of the glass and its back, inside the wall, are not to have as well.
 */
function shineOut(shine, { attributes: { normal } }, strength) {
  for (let i = 0; i < shine.length; i++) if (normal.getY(i) < -0.6 || normal.getZ(i) < -0.6) shine[i] = strength;
}

/**
 * Adds a model, or some of what is in its file, to a place.
 * The builders are { parts, panes, glow }. Without a `glow` the lit parts go to `lamps`, or else among
 * the others, to be lit as windows are (see windowlight.js).
 * `only` names what is wanted of a file that holds several things: a list of names, each standing for
 * the nodes called that and that with a letter after it. They are then set down about the origin of the
 * first of them, wherever it stands in the file.
 * `tint` paints them, and `bright(name)` says how strongly a lit part shines, from 0 to 1.
 */
export function raise(
  found,
  { parts, panes = parts, glow = null, lamps = parts },
  place,
  { only, tint = null, bright = () => 1 } = {},
) {
  const down = setDown(place);
  if (only) {
    const { x, y, z } = found.nodes.get(only[0]).modelPosition;
    down.multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));
  }
  for (const node of found.nodes.values()) {
    if (!node.geometry || node.isFar) continue;
    if (only && !only.includes(node.name.replace(/\.[b-j]$/, ''))) continue;
    const lit = node.name.startsWith('glow');
    const into = lit ? (glow ?? lamps) : node.name.startsWith('glass') ? panes : parts;
    into.add(node.geometry, tint, down.clone().multiply(node.modelMatrix));
    if (!lit) continue;
    const part = into.parts.at(-1);
    const shine = new Float32Array(part.attributes.position.count);
    if (glow) shine.fill(bright(node.name));
    else shineOut(shine, node.geometry, glowOf(bright(node.name), 1));
    part.setAttribute('glow', new THREE.BufferAttribute(shine, 1));
  }
}

/** One mesh of parts among which there may be models with lit panes: as `parts.mesh()`, with the light in the panes either way. */
export const placeMesh = (parts, options) => runToEnd(placeMeshSlices(parts, options));

/** The same, a slice at a time (see core/slices.js). */
export function* placeMeshSlices(parts, options) {
  if (!parts.smooth || !parts.parts.some(part => part.attributes.glow)) return yield* parts.meshSlices(options);
  const mesh = yield* parts.meshSlices({ ...options, material: smoothWindowMaterial });
  mesh.add(windowGlow(mesh.geometry));
  return mesh;
}

/** The mesh of the clear panes, or null where there are none. */
export function paneMesh(panes) {
  return panes.isEmpty ? null : panes.mesh({ material: paneMaterial, castShadow: false, receiveShadow: false });
}

/**
 * What a place's lamps are drawn with where some are a model's: in their own colours by day, times
 * `color`, and at night shining in `emissive`, each as strongly as its `glow` says. `emissiveIntensity`
 * turns them up.
 */
export function lampMaterial({ color = '#ffffff', emissive }) {
  const material = new THREE.MeshLambertMaterial({ color, vertexColors: true, emissive, emissiveIntensity: 0 });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGlow = glow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vGlow;');
  };
  return material;
}

/** The mesh of a place's lamps on that material: those built in code among them shine with all their strength. */
export function lampMesh(glow, material) {
  for (const part of glow.parts) {
    if (part.attributes.glow) continue;
    part.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(part.attributes.position.count).fill(1), 1));
  }
  return glow.mesh({ material, castShadow: false });
}
