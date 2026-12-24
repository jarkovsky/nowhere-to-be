// What grows on the beach and what the sea has left there (see BEACH in layout.js): the pine wood its
// road comes down through, and more pines over the hills behind; marram on the dunes, bending in the
// wind; and along the sand shells, small stones and sticks of driftwood, all too small to feel under
// the wheels. Its numbers are its own, so nothing else moves for it.
import * as THREE from 'three';
import { createRandom, fractalNoise, smoothstep } from '../core/math.js';
import { BEACH, NEWTOWN, polygonDistance } from './layout.js';
import { beachTakes, firmTo, marramAt, sandness } from './beachground.js';
import { PartsBuilder, tintable } from './build.js';
import { foliageMaterial } from './detail.js';
import { terrainHeight } from './terrain.js';

/** Where it lies, for building it once the game is under way (see far in scenery.js). */
export const BEACH_REACH = {
  x: BEACH.x,
  z: BEACH.z,
  radius: BEACH.reach,
  beyond: (x, z) => polygonDistance(BEACH.outline, x, z),
};

/** How far off the marram, and the small things on the sand, are drawn. */
const MARRAM_RANGE = 150;
const LITTER_RANGE = 70;

const { road, tracks, parking, turning, finds } = BEACH;
const ways = Object.values(tracks);
/** What is kept clear among the pines, and how far round each. */
const clearings = [
  { ...parking, r: parking.radius + 6.5 },
  { ...turning, r: turning.radius + 2 },
  { ...finds.lighthouse, r: 14 },
];

/** True where something `room` metres round may stand: off the road, the tracks and the places to stop. */
const isClear = (x, z, room) =>
  !road.isNear(x, z, 5 + room) &&
  !ways.some(path => path.isNear(x, z, 3 + room)) &&
  !clearings.some(c => Math.hypot(x - c.x, z - c.z) < c.r + room);

/** A tuft of marram: long narrow blades leaning out all round from one root. */
function marramGeometry() {
  const parts = new PartsBuilder();
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const height = 0.62 + ((k * 0.37) % 1) * 0.42;
    const lean = 0.16 + (k % 3) * 0.17;
    const from = 0.09 * (k % 4);
    const [rx, rz] = [dx * from, dz * from];
    const left = [rx - dz * 0.03, 0, rz + dx * 0.03];
    const right = [rx + dz * 0.03, 0, rz - dx * 0.03];
    const top = [rx + dx * lean * height, height, rz + dz * lean * height];
    const blade = new THREE.BufferGeometry();
    blade.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([...left, ...right, ...top, ...right, ...left, ...top], 3),
    );
    blade.computeVertexNormals();
    parts.add(blade, '#ffffff');
  }
  return tintable(parts.geometry());
}

/** A cockle's shell lying on its rim, a razor shell, a round stone and a stick: [each a geometry]. */
function litterGeometries() {
  const one = build => tintable(build(new PartsBuilder()).geometry());
  return [
    one(p =>
      p
        .add(new THREE.ConeGeometry(0.1, 0.055, 7), '#ffffff', { y: 0.025 })
        .box(0.07, 0.03, 0.05, '#e9dccb', { x: -0.09, y: 0.015 }),
    ),
    one(p => p.box(0.3, 0.025, 0.05, '#ffffff', { y: 0.015 }).box(0.26, 0.02, 0.02, '#c9b9a2', { y: 0.03 })),
    one(p => p.add(new THREE.IcosahedronGeometry(0.1, 0), '#ffffff', { y: 0.03, sy: 0.55 })),
    one(p =>
      p
        .add(new THREE.CylinderGeometry(0.025, 0.04, 0.9, 5), '#ffffff', { y: 0.035, rz: Math.PI / 2 })
        .add(new THREE.CylinderGeometry(0.015, 0.025, 0.35, 4), '#ffffff', {
          x: 0.1,
          y: 0.04,
          z: 0.12,
          rz: 1.5,
          ry: 0.9,
        }),
    ),
  ];
}
const LITTER = [
  ['#f1e3d3', '#e9c9b4', '#d9cfc4', '#c9a58c'],
  ['#d8cbb5', '#b7a68e'],
  ['#8f8d88', '#b3aca0', '#6f7173', '#c7bfb0'],
  ['#b3a48d', '#9c8d78'],
];

const placement = new THREE.Object3D();
function placed(x, z, scale, turn, sink = 0, sy = 1) {
  placement.position.set(x, terrainHeight(x, z) - sink * scale, z);
  placement.rotation.set(0, turn, 0);
  placement.scale.set(scale, scale * sy, scale);
  placement.updateMatrix();
  return placement.matrix.clone();
}

const steepness = (x, z) => {
  const h = terrainHeight(x, z);
  return Math.hypot(terrainHeight(x + 1.5, z) - h, terrainHeight(x, z + 1.5) - h) / 1.5;
};

/**
 * Scatters all of it over the beach, a slice at a time (see core/slices.js), with the trunks a car
 * can reach added to `obstacles`. `pines` makes the shape of a pine near by (true) and far off.
 */
export function* buildBeachScenery(scatter, obstacles, pines) {
  const random = createRandom(7401);

  // The pines: an open wood between the cleft and the dunes, with room to drive between any two of
  // them, straggling out along the backs of the dunes, and closer together up the hills where no car goes.
  const wood = [];
  const standing = [];
  for (let gx = 1130; gx < 1440; gx += 6.5) {
    for (let gz = 680; gz < 1800; gz += 6.5) {
      const [x, z] = [gx + (random() - 0.5) * 6, gz + (random() - 0.5) * 6];
      const [chance, size, tall, turn, hue] = [random(), random(), random(), random(), random()];
      if (!beachTakes(x, z) || NEWTOWN.outside(x, z) < 6 || !isClear(x, z, 1.5)) continue;
      const out = polygonDistance(BEACH.outline, x, z);
      // Nor on the headland's seaward half or the sand under it, where the wind has them all.
      if (z < 965 && x > (z < 906 ? 1308 : 1332)) continue;
      const inCleft = z < 925 && road.isNear(x, z, BEACH.neck.width + 1.5);
      const reached = out < 0 || inCleft;
      if (reached && (inCleft || out > -6)) continue;
      const open = smoothstep(z, 1010, 1130);
      const groves = smoothstep(fractalNoise(x / 60 + 2, z / 60, 2, 7403), 0.42, 0.6);
      const share = reached
        ? sandness(x, z) > 0.4
          ? 0
          : 0.85 * (1 - open)
        : 0.75 * (1 - open * 0.7) * (0.3 + 0.7 * groves);
      if (chance > share || steepness(x, z) > 1.45) continue;
      if (reached) {
        if (standing.some(o => Math.hypot(o.x - x, o.z - z) < 6.6)) continue;
        standing.push({ x, z });
        obstacles.push({ x, z, radius: 0.34 });
      }
      const scale = 0.85 + size * 0.55;
      const matrix = placed(x, z, scale, turn * 6.3, 0.2, 0.95 + tall * 0.3);
      wood.push({ matrix, color: new THREE.Color().setHSL(0.24 + hue * 0.05, 0.27 + tall * 0.08, 0.25 + size * 0.08) });
    }
    if (Math.round(gx / 6.5) % 12 === 0) yield 'pines';
  }
  scatter.add({
    geometry: pines(true),
    far: pines(false),
    near: 130,
    // The hills hide it from further off than this.
    range: 1000,
    cell: 480,
    material: foliageMaterial('crowns'),
    items: wood,
  });
  yield 'wood';

  // The marram, thickest on the crests, in clumps, and off the tracks.
  const tufts = [];
  for (let gz = 930; gz < 1762; gz += 1.7) {
    const shore = BEACH.shoreAt(gz);
    for (let gx = BEACH.backAt(gz); gx < shore - 60; gx += 1.7) {
      const [x, z] = [gx + (random() - 0.5) * 1.7, gz + (random() - 0.5) * 1.7];
      const [chance, size, turn, hue] = [random(), random(), random(), random()];
      if (chance > 0.62 * marramAt(x, z) || sandness(x, z) < 0.5 || !isClear(x, z, -1.2)) continue;
      const matrix = placed(x, z, 0.75 + size * 0.7, turn * 6.3, 0.05);
      tufts.push({
        matrix,
        color: new THREE.Color().setHSL(0.16 + hue * 0.05, 0.3 + size * 0.12, 0.42 + chance * 0.2),
      });
    }
    if (Math.round(gz) % 100 < 2) yield 'marram';
  }
  scatter.add({
    geometry: marramGeometry(),
    near: MARRAM_RANGE,
    shadows: false,
    material: foliageMaterial('grass', MARRAM_RANGE),
    items: tufts,
  });

  // The line the last high tide left along the sand, of shells, stones and sticks, and a few more anywhere.
  const litter = [];
  for (let k = 0; k < 2600; k++) {
    const z = 925 + random() * 830;
    const line = firmTo(z) + 6 + 2.5 * Math.sin(z / 9);
    const d = random() < 0.75 ? line + (random() - 0.5) * 5 : 3 + random() * 75;
    const { x } = BEACH.onShore(z, d);
    const kind = random();
    const shape = kind < 0.45 ? 0 : kind < 0.6 ? 1 : kind < 0.85 ? 2 : 3;
    const [scale, turn, tone] = [0.7 + random() * 0.9, random() * 6.3, random()];
    if (sandness(x, z) < 0.6) continue;
    const colors = LITTER[shape];
    litter.push({
      matrix: placed(x, z, scale, turn),
      color: new THREE.Color(colors[Math.floor(tone * colors.length)]),
      shape,
    });
  }
  scatter.add({
    geometry: litterGeometries(),
    near: LITTER_RANGE,
    shadows: false,
    material: foliageMaterial('trees'),
    items: litter,
  });
  yield 'litter';
}
