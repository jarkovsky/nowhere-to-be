// The ships whose shapes are models made in Blender (see models/README.md): the fjord's ferry, the
// island's and the icebreaker, and the small fishing boats tied up in the harbours. What stands still of one is a single mesh, with the railings and the marks
// on its deck, which are cheaper typed in than fetched, built into it here; its windows are one more, which
// light up at night; and each ramp, visor or gate is a mesh of its own, for whoever sails the ship to move.
// From far off the ship is a plain shape in the same colours, with the same windows.
//
// A ship's file has the water at height 0 and its bow towards -Z, as the ferries' frames do (world/ferry.js).
import * as THREE from 'three';
import { smoothstep } from '../core/math.js';
import { fileOf, glassMaterial, satinMaterial } from '../vehicles/modelled.js';
import { PartsBuilder } from './build.js';

/** Further from the camera than this, in metres, a ship is drawn as its far shape. */
const FAR = 150;

/** A ship's windows: dark glass with the sky in it, and lamplight behind it at night. Each ship has its own, as each lights its own. */
function windowGlass() {
  const glass = glassMaterial.clone();
  // Which a clone leaves behind, and the shader does not compile without.
  glass.onBeforeCompile = glassMaterial.onBeforeCompile;
  glass.customProgramCacheKey = glassMaterial.customProgramCacheKey;
  glass.defines = { ...glassMaterial.defines };
  glass.emissive.set('#ffcf87');
  glass.emissiveIntensity = 0;
  return glass;
}

/**
 * The ship in the file called `file`, or null if there is no such model. `fit(parts)` adds what is
 * built in code to the PartsBuilder of its near shape. It has:
 *
 *   root          a group to put in a scene, its origin on the water in the ship's middle
 *   part(name)    a mesh of one of the parts that move, its origin at its hinge
 *   at(name)      where that part's hinge is, or a named point of the file
 *   light(night)  lights its windows, `night` being 0 by day and 1 in the dark
 */
export function modelledShip(file, fit) {
  const found = fileOf(file);
  if (!found) return null;
  const drawn = (geometry, material = satinMaterial) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = material === satinMaterial;
    return mesh;
  };
  // Those of the file's parts whose names are like this, as one shape. What stands in many places on a ship is
  // in its file once and has a node for each: fixed.raft.0, fixed.raft.1.
  const joined = (nodes, names) => {
    const parts = new PartsBuilder();
    for (const node of nodes) if (names.test(node.name)) parts.add(node.geometry, null, node.modelMatrix);
    return parts;
  };
  const near = joined(found.parts, /^(trim$|fixed\.)/);
  fit?.(near);
  const root = new THREE.Group();
  const simple = drawn(joined(found.far, /^/).geometry());
  simple.visible = false;
  root.add(new THREE.LOD().addLevel(drawn(near.geometry()), 0).addLevel(simple, FAR));
  const glass = windowGlass();
  root.add(drawn(joined(found.parts, /^(glass$|pane\.)/).geometry(), glass));
  return {
    root,
    part: name => drawn(found.node(name).geometry),
    at: name => found.node(name).modelPosition.clone(),
    light(night) {
      glass.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 0.85;
    },
  };
}

/**
 * Adds a railing through `points` ({ x, y, z }, at the deck's height) to `parts`: a post at each and
 * about every `every` metres between them, a round rail on top and thinner ones under it.
 */
export function railing(parts, points, { height = 1, every = 1.5, rails = 3, color = '#f2efe6', thick = 0.05 } = {}) {
  const post = p => parts.box(thick, height, thick, color, { x: p.x, y: p.y + height / 2, z: p.z });
  points.forEach((a, i) => {
    const b = points[i + 1];
    if (!b) return post(a);
    const count = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / every));
    for (let k = 0; k < count; k++) {
      const t = k / count;
      post({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
    }
    for (let k = 1; k <= rails; k++) {
      const up = (height * k) / rails;
      const wide = k === rails ? thick * 1.3 : thick * 0.6;
      parts.beam({ ...a, y: a.y + up }, { ...b, y: b.y + up }, wide, color);
    }
  });
}

/** Dashed white lines along the deck between the lanes, at each of `across`, out to `end` either way, `deck` high. */
export function laneMarks(parts, across, end, deck) {
  for (const x of across) {
    for (let z = -end + 1.5; z < end - 1; z += 3) parts.box(0.14, 0.02, 1.6, '#f2efe6', { x, y: deck + 0.005, z });
  }
}

const placed = new THREE.Matrix4();
const standing = new THREE.Matrix4();

/** How long and how broad a small fishing boat is, in metres, and how deep its keel lies. */
export const FISHING_BOAT = { length: 10.3, beam: 3, keel: 0.75 };

/**
 * Adds a small wooden fishing boat (see models/fishingboat.py) to `parts`, floating at height `y` with its
 * bow towards -Z when `ry` is 0, `size` times its full size: its planks under the white bulwark in `hull`
 * and the roof of its wheelhouse in `roof`. Answers false, having added nothing, where there is no such model.
 */
export function fishingBoat(parts, { x, y, z, ry = 0 }, { hull, roof = hull, size = 1 }) {
  const found = fileOf('fishingboat');
  if (!found) return false;
  standing
    .makeRotationY(ry)
    .scale(new THREE.Vector3(size, size, size))
    .setPosition(x, y, z);
  for (const node of found.parts) {
    const color = { hull, roof }[node.name] ?? null;
    parts.add(node.geometry, color, placed.multiplyMatrices(standing, node.modelMatrix));
  }
  return true;
}
