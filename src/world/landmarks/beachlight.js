// The lighthouse on the headland at the beach's north end (see BEACH in layout.js): a white tower with
// one broad blue band, its lamp turning slowly from dusk on with a soft beam; the keeper's low cottage
// against the fence, its windows lit then; a bench looking out over the whole length of the sand; and
// the rail fence along the top of the cliffs.
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';
import { BEACH } from '../layout.js';
import { PartsBuilder, gableEnds, gableRoof } from '../build.js';
import { createFences } from '../fences.js';
import { terrainHeight } from '../terrain.js';
import { framer } from './frame.js';

const WHITE = '#efeadd';
const BLUE = '#4d7288';
const DARK = '#3d4144';
const HEIGHT = 17;

/** The tower, from its stone foot to its cap; its lamp and the lantern's glass go in `lit`. Returns the lamp's height. */
function tower(parts, lit, { x, z }, y) {
  parts.add(new THREE.CylinderGeometry(3.1, 3.3, 1.4, 14), '#a39c8d', { x, y: y + 0.3, z });
  const at = t => 2.45 - 0.95 * t;
  for (const [from, to, color] of [
    [0, 0.42, WHITE],
    [0.42, 0.66, BLUE],
    [0.66, 1, WHITE],
  ]) {
    parts.add(new THREE.CylinderGeometry(at(to), at(from), HEIGHT * (to - from), 14), color, {
      x,
      y: y + 1 + (HEIGHT * (from + to)) / 2,
      z,
    });
  }
  const top = y + 1 + HEIGHT;
  // Small deep windows up the side to the land, and a door with a step.
  for (const t of [0.2, 0.52, 0.82]) {
    parts.box(0.2, 0.9, 0.5, DARK, { x: x - at(t) + 0.03, y: y + 1 + HEIGHT * t, z });
  }
  parts.box(0.3, 2.1, 1.1, BLUE, { x: x - 2.42, y: y + 2.05, z: z + 0.7, ry: 0.28 });
  parts.box(1, 0.35, 1.6, '#a39c8d', { x: x - 3.1, y: y + 0.6, z: z + 0.8, ry: 0.28 });
  // The gallery and its rail, the lantern, and the cap with its vane.
  parts.add(new THREE.CylinderGeometry(2.4, 1.6, 0.6, 14), DARK, { x, y: top + 0.1, z });
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    parts.box(0.07, 0.95, 0.07, WHITE, { x: x + Math.cos(a) * 2.25, y: top + 0.85, z: z + Math.sin(a) * 2.25 });
  }
  parts.add(new THREE.TorusGeometry(2.25, 0.05, 4, 20).rotateX(Math.PI / 2), WHITE, { x, y: top + 1.32, z });
  lit.add(new THREE.CylinderGeometry(1.05, 1.05, 1.9, 10), '#f4dd96', { x, y: top + 1.35, z });
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    parts.box(0.09, 1.9, 0.09, DARK, { x: x + Math.cos(a) * 1.09, y: top + 1.35, z: z + Math.sin(a) * 1.09 });
  }
  parts.add(new THREE.ConeGeometry(1.55, 1.3, 10), BLUE, { x, y: top + 2.95, z });
  parts.add(new THREE.SphereGeometry(0.22, 6, 4), DARK, { x, y: top + 3.65, z });
  return top + 1.4;
}

/** The keeper's cottage: low and white under a slate roof, its door and two windows to the turning place. */
function cottage(parts, lit, obstacles) {
  const spot = { x: 1402, z: 880.6, rotation: 0 };
  const { at } = framer(spot);
  parts.box(6.6, 0.6, 4.4, '#a39c8d', at(0, 0.1, 0));
  parts.box(6.4, 2.6, 4.2, WHITE, at(0, 1.6, 0));
  parts.add(gableRoof(4.4, 6.9, 2.85, 4.5, 0.3), '#5c6266', at(0, 0, 0, { ry: Math.PI / 2 }));
  parts.add(gableEnds(4.2, 6.4, 2.88, 4.42), WHITE, at(0, 0, 0, { ry: Math.PI / 2 }));
  for (const side of [-1, 1]) {
    parts.box(0.7, 1.4, 0.7, '#a39c8d', at(side * 2.5, 4.4, 0));
    lit.box(0.85, 0.85, 0.1, '#ffffff', at(side * 1.9, 1.75, 2.12));
    parts.box(1.05, 0.12, 0.16, BLUE, at(side * 1.9, 1.24, 2.16));
  }
  parts.box(0.95, 1.95, 0.12, BLUE, at(0, 1.35, 2.13));
  obstacles.push({ x: spot.x, z: spot.z, halfX: 3.3, halfZ: 2.3, rotation: 0, radius: 0.1 });
}

export function buildBeachLight(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const lit = new PartsBuilder();
  const { lighthouse } = BEACH.finds;
  const lampY = tower(parts, lit, lighthouse, terrainHeight(lighthouse.x, lighthouse.z));
  obstacles.push({ x: lighthouse.x, z: lighthouse.z, radius: 3.4 });
  cottage(parts, lit, obstacles);
  // The bench, on the brow above the sand, facing down the length of it.
  {
    const spot = { x: 1383, z: 907, rotation: 0.25 };
    const { at } = framer(spot);
    parts.box(1.8, 0.08, 0.42, '#a08a6a', at(0, 0.46, 0));
    parts.box(1.8, 0.34, 0.06, '#a08a6a', at(0, 0.78, -0.22));
    for (const side of [-0.72, 0.72]) {
      parts.box(0.09, 0.5, 0.4, '#6e6252', at(side, 0.2, 0));
      parts.box(0.09, 0.6, 0.06, '#6e6252', at(side, 0.65, -0.17));
    }
    obstacles.push({ x: spot.x, z: spot.z, halfX: 0.95, halfZ: 0.3, rotation: spot.rotation, radius: 0.1 });
  }

  // The fence along the cliffs, from the shoulder of the ridge round to the brow over the beach.
  const rim = [
    [1318, 884],
    [1326, 879],
    [1338, 876.5],
    ...Array.from({ length: 23 }, (_, k) => [1341 + k * 3, 876.5]),
    [1410, 877],
    [1414, 878.2],
    [1418, 880.2],
    [1421.4, 883],
    [1424, 886.4],
    [1425.4, 890],
    [1425.8, 893.6],
    [1425.2, 897.2],
    [1423.4, 900.6],
  ];
  const fences = createFences();
  fences.add(rim.map(([x, z]) => ({ x, y: terrainHeight(x, z), z })));
  group.add(fences.mesh());
  obstacles.push(...fences.obstacles);
  group.add(parts.mesh());

  const lamps = new THREE.MeshLambertMaterial({ color: '#56636a', emissive: '#ffd890', emissiveIntensity: 0 });
  group.add(lit.mesh({ material: lamps, castShadow: false }));
  const { beam, material } = createBeam();
  beam.position.set(lighthouse.x, lampY, lighthouse.z);
  group.add(beam);
  let time = 0;
  return {
    update(dt, night = 0) {
      time += dt;
      // Lit from early dusk, before the sky is dark.
      const lamp = smoothstep(night, 0.12, 0.5);
      lamps.emissiveIntensity = lamp * 1.4;
      beam.visible = night > 0.2;
      material.opacity = Math.max(0, night - 0.2) * 0.13;
      beam.rotation.y = time * 0.4;
    },
  };
}

/** Two long soft cones of light opposite each other, each fading out along its length, to turn about the lamp. */
function createBeam() {
  const material = new THREE.MeshBasicMaterial({
    color: '#fff1c8',
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const reach = 75;
  const cone = new THREE.ConeGeometry(4.5, reach, 16, 4, true).translate(0, -reach / 2, 0).rotateZ(Math.PI / 2);
  const { position } = cone.attributes;
  const fade = [];
  for (let i = 0; i < position.count; i++) {
    const t = Math.max(0, 1 - position.getX(i) / reach) ** 1.6;
    fade.push(t, t, t);
  }
  cone.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
  const beam = new THREE.Group();
  for (const turn of [0, Math.PI]) {
    const mesh = new THREE.Mesh(cone, material);
    mesh.rotation.y = turn;
    mesh.castShadow = false;
    beam.add(mesh);
  }
  beam.visible = false;
  return { beam, material };
}
