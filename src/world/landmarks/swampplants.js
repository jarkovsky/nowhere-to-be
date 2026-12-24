// What grows in the swamp: bald cypresses standing in the water on spread feet, hung with moss; cabbage
// palms and saw palmettos on the dry hammocks; mangroves on arched roots; bleached dead trees;
// sawgrass, cattails and water lilies. Each shape is painted pale where it takes a tint of its own (see
// tintable in build.js), and those that stand in water have a plain one for their image in it.
import * as THREE from 'three';
import { createRandom, fractalNoise, smoothstep } from '../../core/math.js';
import { PartsBuilder, bothSides, prism, tintable } from '../build.js';
import { foliageMaterial } from '../detail.js';
import { crownShading } from '../scenery.js';
import { mostWithin } from '../scatter.js';
import { terrainHeight } from '../terrain.js';
import { growsTall } from '../trample.js';
import { HAMMOCKS, LAGOON, SLOUGHS, SPRING, STRAND, SWAMP, WATER, outOf } from '../swamp.js';
import { forMirror, mirroredPlants } from './swampwater.js';

const LEAVES = '#eceee2';
export const BARK = '#8f8a82';
const WET_BARK = '#5c554c';
export const MOSS = '#a5ab93';
const PALM_TRUNK = '#8d7f6a';
const DEAD_FROND = '#94805c';
const OAK_BARK = '#6e6153';
const ROOT = '#75604c';
const BLEACHED = '#b9b3a6';

const FORD = SWAMP.ways.find(way => way.id === 'swamp-ford').path;
/** How high the ground stands over the water. */
export const overWater = (x, z) => terrainHeight(x, z) - WATER;

// --- Shapes -------------------------------------------------------------------------------------

/**
 * A trunk through `rings` of [height, radius, how deeply fluted, x, z], with `sides` faces round it: every
 * other corner is pushed in by the fluting, as a cypress's foot is.
 */
export function trunkGeometry(rings, sides) {
  const points = [];
  const corner = ([y, r, flute, dx = 0, dz = 0], k) => {
    const a = (k / sides) * Math.PI * 2;
    const reach = r * (k % 2 ? 1 - flute : 1 + flute);
    return [dx + Math.cos(a) * reach, y, dz + Math.sin(a) * reach];
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < sides; k++) {
      const [a, b] = [corner(rings[i], k), corner(rings[i], k + 1)];
      const [c, d] = [corner(rings[i + 1], k), corner(rings[i + 1], k + 1)];
      points.push(a, c, b, b, c, d);
    }
  }
  return prism(points);
}

/** A strand of moss hanging `long` metres from (x, y, z), seen from both sides. */
export function addMoss(parts, x, y, z, long, wide, turn) {
  const [dx, dz] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
  const [a, b] = [
    [x - dx, y, z - dz],
    [x + dx, y, z + dz],
  ];
  const c = [x + dx * 0.3, y - long, z + dz * 0.3];
  parts.add(prism([a, b, c, a, c, b]), MOSS);
}

/** A limb from one point to another, thinning as it goes. */
export function addLimb(parts, from, to, thick, color, sides = 3) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const along = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
  const middle = a.clone().add(b).multiplyScalar(0.5);
  const shape = new THREE.CylinderGeometry(thick * 0.55, thick, along.length(), sides, 1, true);
  parts.add(shape, color, new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(1, 1, 1)));
}

/**
 * A spray of leaves `r` metres across to either side: a low dome with a ragged, drooping rim, of `tips`
 * branches, no two of the same length.
 */
function sprayGeometry(r, tips, seed) {
  const random = createRandom(seed);
  const rim = Array.from({ length: tips * 2 }, (_, k) => {
    const a = ((k + random() * 0.4) / (tips * 2)) * Math.PI * 2;
    const out = k % 2 ? 0.58 + random() * 0.14 : 0.85 + random() * 0.3;
    return [Math.cos(a) * r * out, r * (k % 2 ? 0.1 : -0.16 - random() * 0.12), Math.sin(a) * r * out];
  });
  const [top, under] = [
    [r * 0.1, r * 0.52, -r * 0.08],
    [0, r * 0.02, 0],
  ];
  return prism(rim.flatMap((a, k) => [top, rim[(k + 1) % rim.length], a, under, a, rim[(k + 1) % rim.length]]));
}

/** Adds a spray of leaves painted `color` outright, for a tree that is not one of the scattered ones. */
export function addSpray(parts, r, color, { x, y, z }) {
  parts.add(sprayGeometry(r, 7, Math.round(x * 31 + z * 17 + r * 100)), color, { x, y, z, sy: 1.25 });
}

/** The sprays of a cypress's crown, [radius, x, y, z]: one old and flat-topped, one tall and narrow. */
const CYPRESS = [
  [
    [2.5, 0.1, 13.9, 0],
    [2.2, 2.1, 12.6, 0.8],
    [2.2, -1.9, 12.9, -1],
    [2.1, 0.3, 11.7, -2.2],
    [2.0, -1.1, 10.8, 1.9],
    [1.8, 2.2, 9.9, -1.2],
    [1.6, -2.2, 9, -0.2],
    [1.3, 1.1, 8, 1.7],
  ],
  [
    [1.7, 0.3, 15.8, 0.1],
    [2.0, -0.6, 14.3, 0.6],
    [2.1, 1.0, 12.9, -0.8],
    [2.0, -1.1, 11.6, -0.9],
    [1.9, 0.6, 10.4, 1.4],
    [1.7, 1.7, 9.1, -0.4],
    [1.5, -1.6, 8.1, 0.6],
    [1.1, 0.3, 6.9, -1.5],
  ],
];

/** A bald cypress, about fifteen metres tall, one of two; with `mirrored`, only what is made out of it in the water. */
export function cypressGeometry(kind, mirrored = false) {
  const random = createRandom(7200 + kind);
  const parts = new PartsBuilder();
  const lean = kind ? 0.35 : -0.25;
  parts.add(
    trunkGeometry(
      [
        // Straight down as far as the water ever comes, so that it meets its image.
        [-0.7, 1.15, 0.2],
        [0.5, 1.15, 0.2],
        [1.9, 0.68, 0.14, lean * 0.2],
        [4.4, 0.43, 0, lean * 0.6],
        [13.6, 0.16, 0, lean],
      ],
      10,
    ),
    (_x, y) => (y < 0.65 ? WET_BARK : BARK),
  );
  const clumps = CYPRESS[kind];
  for (const [r, x, y, z] of clumps.slice(1)) {
    if (mirrored) continue;
    addLimb(parts, [lean * 0.8, y - 1.3, 0], [x * 0.85, y - 0.1, z * 0.85], 0.13, BARK);
    for (let k = 0; k < 3; k++) {
      const a = random() * Math.PI * 2;
      addMoss(
        parts,
        x + Math.cos(a) * r * 0.7,
        y - r * 0.1,
        z + Math.sin(a) * r * 0.7,
        1.2 + random() * 1.9,
        0.13 + random() * 0.1,
        random() * 3,
      );
    }
  }
  clumps.forEach(([r, x, y, z], k) =>
    parts.add(sprayGeometry(r, mirrored ? 5 : 6, 7210 + k), LEAVES, { x, y: y - r * 0.15, z, sy: 1.25 }),
  );
  return crownShading(tintable(parts.geometry(), [BARK, WET_BARK, MOSS]), 9.5, 0.7);
}

/** The same tree far off, and in the water: a plain trunk and a few plates of leaves. */
function plainCypressGeometry() {
  const parts = new PartsBuilder();
  parts.add(
    trunkGeometry(
      [
        [-0.7, 1.15, 0],
        [0.4, 1.15, 0],
        [1.9, 0.62, 0],
        [13.6, 0.18, 0],
      ],
      5,
    ),
    (_x, y) => (y < 0.65 ? WET_BARK : BARK),
  );
  for (const [r, x, y, z] of [
    [2.2, 0.3, 14, 0],
    [2.3, 1.3, 12.3, 0.5],
    [2.4, -1.4, 11.7, -0.6],
    [2.2, 0.8, 9.9, -0.9],
    [1.8, -0.7, 8.6, 0.9],
  ])
    parts.add(new THREE.OctahedronGeometry(r, 0), LEAVES, {
      x,
      y,
      z,
      sy: 0.72,
      ry: y,
      rz: 0.3 * Math.sin(y * 5),
      rx: x * 0.2,
    });
  return crownShading(tintable(parts.geometry(), [BARK, WET_BARK]), 9.5, 0.7);
}

/** Cypress knees: a handful of smooth pegs standing up out of the water by a tree. */
function kneesGeometry() {
  const parts = new PartsBuilder();
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const r = 0.25 + (k % 4) * 0.28;
    const high = 0.5 + ((k * 0.37) % 1) * 0.5;
    parts.add(new THREE.ConeGeometry(0.13, high, 5, 1, true), k % 2 ? BARK : '#857767', {
      x: Math.cos(a) * r,
      y: high / 2 - 0.15,
      z: Math.sin(a) * r,
      rz: Math.cos(k) * 0.12,
    });
  }
  return parts.geometry();
}

/** One fan of a palm's: a stalk's length out from the middle, folded along its rib, with a ragged edge that droops. */
function addFan(parts, { x = 0, y = 0, z = 0, turn, up, stalk, size, color }) {
  const root = [stalk * 0.35, 0, 0];
  // Round its edge from one side to the other: a finger, a gap, the finger at its tip, a gap and a finger.
  const edge = [
    [0.38, -0.62, -0.12],
    [0.62, -0.3, -0.03],
    [1, 0, -0.3],
    [0.62, 0.3, -0.03],
    [0.38, 0.62, -0.12],
  ].map(([out, side, low]) => [stalk + size * out, size * low, size * side]);
  const rib = [stalk + size * 0.32, size * 0.1, 0];
  const points = [root, rib, edge[0], root, edge[4], rib];
  for (let k = 0; k < 4; k++) points.push(rib, edge[k + 1], edge[k]);
  for (let k = 0; k < 4; k++) points.push(root, edge[k], edge[k + 1]);
  parts.add(prism(points), color, { x, y, z, ry: -turn, rz: up });
}

/** Cabbage palms, `count` of them leaning out from one foot: bare trunks under round heads of fans, a few of them dead and hanging. */
export function palmGeometry(count = 1) {
  const parts = new PartsBuilder();
  for (let n = 0; n < count; n++) {
    const turn = n * 2.1 + 0.3;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const high = 6.9 - n * 1.5;
    const lean = count > 1 ? 0.9 + n * 0.5 : 0.42;
    const foot = count > 1 ? 0.3 : 0;
    parts.add(
      trunkGeometry(
        [
          [-0.3, 0.27, 0, c * foot, s * foot],
          [high * 0.5, 0.18, 0, c * (foot + lean * 0.62), s * (foot + lean * 0.62)],
          [high, 0.2, 0, c * (foot + lean), s * (foot + lean)],
        ],
        5,
      ),
      PALM_TRUNK,
    );
    const top = { x: c * (foot + lean), y: high, z: s * (foot + lean) };
    for (let k = 0; k < 20; k++) {
      const up = 1.3 - (k / 19) * 1.9;
      addFan(parts, { ...top, turn: k * 2.4 + n, up, stalk: 0.62 + (k % 3) * 0.12, size: 1.12, color: LEAVES });
    }
    for (let k = 0; k < 4; k++)
      addFan(parts, { ...top, y: high - 0.15, turn: k * 1.6 + n, up: -1.2, stalk: 0.3, size: 0.95, color: DEAD_FROND });
  }
  return crownShading(tintable(parts.geometry(), [PALM_TRUNK, DEAD_FROND]), 6.4);
}

/** The boughs of a live oak, each from [height up the trunk] out to where its leaves are, [radius, x, y, z]. */
const OAK = [
  [2.6, 0.4, 7.6, 0.2],
  [2.5, 3.2, 6.6, 0.9],
  [2.5, -3, 6.7, -0.6],
  [2.3, 0.7, 6.5, -3.1],
  [2.4, -0.8, 6.4, 3.1],
  [2.1, 5.1, 5.1, -0.9],
  [2.1, -5, 5.2, 1],
  [1.9, 2.6, 5.2, 3.4],
  [1.8, -2.7, 5.2, -3.4],
];

/** A live oak: a thick short trunk, long crooked boughs held out low and wide, and moss hanging from all of them. */
export function oakGeometry() {
  const random = createRandom(7240);
  const parts = new PartsBuilder();
  parts.add(
    trunkGeometry(
      [
        [-0.4, 1.0, 0.18],
        [0.6, 0.66, 0.1],
        [2.6, 0.52, 0, 0.1],
      ],
      8,
    ),
    OAK_BARK,
  );
  OAK.forEach(([r, x, y, z], k) => {
    const elbow = [x * 0.55, 3.3 + (k % 3) * 0.35, z * 0.55];
    addLimb(parts, [0.1, 2.2, 0], elbow, 0.32, OAK_BARK);
    addLimb(parts, elbow, [x * 0.95, y, z * 0.95], 0.18, OAK_BARK);
    parts.add(sprayGeometry(r, 6, 7250 + k), LEAVES, { x, y, z, sy: 1.3 });
    for (let m = 0; m < 4; m++) {
      const a = random() * Math.PI * 2;
      const [mx, mz] = [x + Math.cos(a) * r * 0.75, z + Math.sin(a) * r * 0.75];
      addMoss(parts, mx, y - 0.1, mz, 1 + random() * 1.7, 0.15 + random() * 0.1, random() * 3);
    }
  });
  return crownShading(tintable(parts.geometry(), [OAK_BARK, MOSS]), 5, 0.8);
}

export function plainOakGeometry() {
  const parts = new PartsBuilder();
  addLimb(parts, [0, -0.3, 0], [0.1, 5, 0], 0.7, OAK_BARK);
  for (const [r, x, y, z] of [
    [3.4, 0, 7, 0],
    [3, 3.3, 6, 0.4],
    [3, -3.3, 6, -0.4],
    [2.8, 0.2, 5.9, 3],
    [2.8, -0.2, 5.9, -3],
  ])
    parts.add(new THREE.OctahedronGeometry(r, 0), LEAVES, { x, y, z, sy: 0.55, ry: x + z * 0.4 });
  return crownShading(tintable(parts.geometry(), [OAK_BARK]), 5, 0.8);
}

/** A tree of the woods on the hills round about, as plain as it can be. */
function plainTreeGeometry() {
  const parts = new PartsBuilder();
  // Rough heaps of leaves down to the ground, wider together than they are high.
  parts.add(new THREE.IcosahedronGeometry(3.6, 0), LEAVES, { y: 3.4, sy: 1.05, rx: 0.25, rz: 0.2 });
  parts.add(new THREE.IcosahedronGeometry(3, 0), LEAVES, { x: 2.8, y: 2, z: 0.9, rx: 0.4, ry: 0.7 });
  return crownShading(tintable(parts.geometry()), 1.5);
}

/** A wax myrtle: a loose bush of small leaves, wider than it is tall. */
function myrtleGeometry() {
  const parts = new PartsBuilder();
  for (const [r, x, y, z] of [
    [1.0, 0, 1.15, 0],
    [0.85, 0.75, 0.75, 0.3],
    [0.8, -0.7, 0.8, -0.25],
    [0.7, 0.1, 0.6, -0.8],
    [0.7, -0.2, 0.55, 0.8],
  ])
    parts.add(sprayGeometry(r, 5, Math.round(r * 100 + x * 10)), LEAVES, { x, y, z, sy: 1.9 });
  return crownShading(tintable(parts.geometry()), 0.4);
}

function plainMyrtleGeometry() {
  const parts = new PartsBuilder();
  parts.add(new THREE.OctahedronGeometry(1.35, 0), LEAVES, { y: 0.75, sy: 0.75, ry: 0.4 });
  return crownShading(tintable(parts.geometry()), 0.4);
}

function plainPalmGeometry() {
  const parts = new PartsBuilder();
  addLimb(parts, [0, -0.3, 0], [0.42, 6.9, 0], 0.27, PALM_TRUNK);
  parts.add(new THREE.OctahedronGeometry(1.75, 0), LEAVES, { x: 0.42, y: 7, sy: 0.8 });
  parts.add(new THREE.OctahedronGeometry(1.75, 0), LEAVES, { x: 0.42, y: 7, sy: 0.72, ry: 0.8 });
  return crownShading(tintable(parts.geometry(), [PALM_TRUNK]), 6.6);
}

/** A saw palmetto: a low burst of fans from the ground. */
export function palmettoGeometry() {
  const parts = new PartsBuilder();
  for (let k = 0; k < 8; k++)
    addFan(parts, {
      y: 0.05,
      turn: k * 2.4,
      up: 0.35 + (k % 4) * 0.27,
      stalk: 0.55 + (k % 3) * 0.12,
      size: 0.85,
      color: LEAVES,
    });
  return crownShading(tintable(parts.geometry()), 0.1);
}

/** A palmetto from further off: seven plain leaves. */
function plainPalmettoGeometry() {
  const parts = new PartsBuilder();
  for (let k = 0; k < 7; k++) {
    const up = 0.35 + (k % 4) * 0.27;
    const leaf = prism([
      [0.1, 0, 0],
      [0.95, 0.05, 0.5],
      [1.35, -0.12, 0],
      [0.1, 0, 0],
      [1.35, -0.12, 0],
      [0.95, 0.05, -0.5],
    ]);
    parts.add(bothSides(leaf), LEAVES, { y: 0.05, ry: -k * 2.4, rz: up });
  }
  return crownShading(tintable(parts.geometry()), 0.1);
}

/** A mangrove: a tangle of roots arching down into the water from a short trunk, under a low dense crown. */
function mangroveGeometry() {
  const parts = new PartsBuilder();
  addLimb(parts, [0, 1.3, 0], [0.2, 3.1, 0.1], 0.22, ROOT);
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + (k % 2) * 0.2;
    const out = 1.25 + (k % 3) * 0.42;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const top = 1.35 + (k % 4) * 0.25;
    const knee = [c * out * 0.68, top * 0.78, s * out * 0.68];
    addLimb(parts, [0, top, 0], knee, 0.1, ROOT);
    addLimb(parts, [c * out * 1.02, -0.75, s * out * 1.02], knee, 0.09, WET_BARK);
  }
  for (const [r, x, y, z] of [
    [1.7, 0, 3.7, 0],
    [1.3, 1.3, 3.1, 0.6],
    [1.25, -1.2, 3.2, -0.5],
    [1.15, 0.1, 2.9, -1.4],
    [1.1, -0.4, 3, 1.4],
  ])
    parts.add(new THREE.IcosahedronGeometry(r, 0), LEAVES, { x, y, z, sy: 0.72, ry: x * 2 + z });
  return crownShading(tintable(parts.geometry(), [ROOT, WET_BARK]), 2.9);
}

function plainMangroveGeometry() {
  const parts = new PartsBuilder();
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05;
    addLimb(parts, [Math.cos(a) * 1.5, -0.7, Math.sin(a) * 1.5], [0, 1.9, 0], 0.09, WET_BARK);
  }
  parts.add(new THREE.OctahedronGeometry(2, 0), LEAVES, { y: 3.4, sy: 0.7 });
  parts.add(new THREE.OctahedronGeometry(1.9, 0), LEAVES, { y: 3.2, sy: 0.6, ry: 0.8 });
  return crownShading(tintable(parts.geometry(), [WET_BARK]), 2.9);
}

/** A dead tree, bleached grey: a tapering trunk, broken off, with a few bare arms. */
function snagGeometry() {
  const parts = new PartsBuilder();
  parts.add(
    trunkGeometry(
      [
        [-0.7, 0.62, 0.15],
        [1.2, 0.34, 0.06],
        [8.6, 0.13, 0, 0.5, 0.2],
      ],
      6,
    ),
    BLEACHED,
  );
  for (const [y, turn, out, rise] of [
    [4.4, 0.4, 1.9, 1.2],
    [5.6, 2.9, 1.6, 1.4],
    [6.7, 4.8, 1.3, 0.9],
    [7.6, 1.6, 0.8, 0.9],
  ]) {
    const from = [0.05 * y, y, 0.02 * y];
    const bend = [from[0] + Math.cos(turn) * out, y + rise * 0.45, from[2] + Math.sin(turn) * out];
    addLimb(parts, from, bend, 0.11, BLEACHED);
    addLimb(parts, bend, [bend[0] + Math.cos(turn) * out * 0.35, y + rise * 1.5, bend[2]], 0.07, BLEACHED);
  }
  const geometry = parts.geometry();
  geometry.setAttribute('tinted', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count), 1));
  return geometry;
}

/** A clump of sawgrass, chest high: narrow blades leaning out all round, some of them gone to seed. */
function sawgrassGeometry() {
  const parts = new PartsBuilder();
  for (let k = 0; k < 10; k++) {
    const height = 1.05 + ((k * 0.37) % 1) * 0.65;
    const blade = prism([
      [-0.075, 0, 0],
      [0.075, 0, 0],
      [0, height, 0],
    ]);
    const spot = 0.12 + (k % 4) * 0.13;
    parts.add(blade, k % 5 === 4 ? '#9a9060' : LEAVES, {
      x: Math.cos(k * 2.4) * spot,
      z: Math.sin(k * 2.4) * spot,
      ry: k * 1.7,
      rx: 0.1 + (k % 3) * 0.13,
    });
  }
  const geometry = tintable(parts.geometry(), ['#9a9060']);
  // Lit as the ground under it is, not blade by blade.
  geometry.attributes.normal.array.forEach((_, i, normals) => (normals[i] = i % 3 === 1 ? 1 : 0));
  return geometry;
}

/** Cattails: tall stalks each with its brown head, and a few long leaves. */
function cattailGeometry() {
  const parts = new PartsBuilder();
  for (let k = 0; k < 5; k++) {
    const [x, z] = [Math.cos(k * 2.4) * (0.1 + k * 0.08), Math.sin(k * 2.4) * (0.1 + k * 0.08)];
    const high = 1.7 + ((k * 0.43) % 1) * 0.6;
    addLimb(parts, [x, 0, z], [x * 1.4, high, z * 1.4], 0.025, LEAVES);
    addLimb(parts, [x * 1.33, high - 0.42, z * 1.33], [x * 1.4, high - 0.08, z * 1.4], 0.075, '#6b4427');
    for (const side of [0, Math.PI]) {
      parts.add(
        prism([
          [-0.04, 0, 0],
          [0.04, 0, 0],
          [0, high * 0.9, 0],
        ]),
        LEAVES,
        { x: x * 1.8, z: z * 1.8, ry: k * 1.3 + side, rx: side ? -0.16 : 0.16 },
      );
    }
  }
  return tintable(parts.geometry(), ['#6b4427']);
}

/** A raft of water lilies: round leaves lying on the water, each with its notch, and with `flower`, a white one open among them. */
function liliesGeometry(flower) {
  const parts = new PartsBuilder();
  for (let k = 0; k < 7; k++) {
    const r = 0.34 + (k % 3) * 0.1;
    const spot = 0.15 + k * 0.17;
    parts.add(new THREE.CircleGeometry(r, 7, 0.3, Math.PI * 2 - 0.55).rotateX(-Math.PI / 2), LEAVES, {
      x: Math.cos(k * 2.4) * spot,
      y: 0.02 + (k % 4) * 0.012,
      z: Math.sin(k * 2.4) * spot,
      ry: k * 1.9,
    });
  }
  if (flower) {
    parts.add(new THREE.ConeGeometry(0.2, 0.2, 7, 1, true).rotateX(Math.PI), '#f6f2ea', { x: 0.3, y: 0.15, z: 0.2 });
    parts.add(new THREE.ConeGeometry(0.17, 0.06, 7).rotateX(Math.PI), '#f3ead9', { x: 0.3, y: 0.2, z: 0.2 });
    parts.add(new THREE.OctahedronGeometry(0.06, 0), '#e8b93c', { x: 0.3, y: 0.25, z: 0.2 });
  }
  return tintable(parts.geometry(), ['#f6f2ea', '#f3ead9', '#e8b93c']);
}

// --- Where it all stands ------------------------------------------------------------------------

/** The stands of cypress: each an oval, thick in the middle and thinning out at its edge. */
const DOMES = [
  { x: 664, z: 2440, rx: 50, rz: 56 },
  { x: 606, z: 2322, rx: 52, rz: 26 },
  { x: 938, z: 2696, rx: 46, rz: 30 },
  { x: 1124, z: 2520, rx: 30, rz: 62 },
  { x: 792, z: 2700, rx: 34, rz: 36 },
  { x: 560, z: 2828, rx: 44, rz: 26 },
  { x: 984, z: 2292, rx: 44, rz: 26 },
  { x: 852, z: 2852, rx: 44, rz: 22 },
  { ...STRAND, rx: 26, rz: 50 },
];

/** Where the mangroves stand, in keys of a few together: round the lagoon, and out in the open water by the way in. */
const KEYS = [
  [834, 2462, 4],
  [806, 2520, 3],
  [822, 2630, 5],
  [948, 2424, 4],
  [1004, 2470, 5],
  [1008, 2616, 4],
  [968, 2654, 5],
  [742, 2292, 5],
  [690, 2286, 4],
  [862, 2378, 4],
  [778, 2384, 3],
  [1130, 2420, 4],
  [470, 2508, 4],
  [604, 2512, 3],
  [760, 2822, 4],
];

/** The live oaks, [x, z, scale, turn]. */
const MOUND_OAKS = [
  [466, 2622, 1.15, 0.4],
  [470, 2560, 0.9, 2],
  [1094, 2700, 1.05, 1],
  [1070, 2762, 1.1, 3.4],
  [1104, 2778, 0.9, 5],
  [512, 2372, 1, 2.6],
  [642, 2826, 1, 0.9],
  [905, 2270, 0.95, 4],
];

/** Places kept open, `r` metres round each: what stands there itself, and the water in front of it. */
export const OPEN = [
  { x: SPRING.x, z: SPRING.z, r: 30 },
  { x: 800, z: 2262, r: 34 },
  { x: 1010, z: 2546, r: 30 },
  { x: 710, z: 2547, r: 14 },
  { x: 722, z: 2434, r: 11 },
  { x: 958, z: 2798, r: 11 },
];
/** Keeps the grass and the bushes `r` metres off (x, z), for what is to be seen there. To be called before anything grows. */
export function keepOpen(x, z, r) {
  if (!OPEN.some(spot => spot.x === x && spot.z === z)) OPEN.push({ x, z, r });
}
const open = (x, z, room = 0) => OPEN.some(spot => Math.hypot(x - spot.x, z - spot.z) < spot.r + room);

/** The side of the squares that each kind is drawn in from further off: few and big, so that a view takes in few of them. */
const CELL = 480;

/** Between solid things there is either no way through or one wide enough for any car. */
const GAP = 5.8;

const dummy = new THREE.Object3D();

/**
 * Tries `tries` places in the oval, or in all of the land, for one kind of plant, and gives back the
 * ones that `fits(x, z, over, random)` lets stand there (a chance, 0 to 1), as spots { x, z, y, scale, turn }.
 * With `solid`, metres across its middle at a scale of one, it keeps GAP from everything solid and is
 * added to it. Yields as it goes.
 */
function* findSpots(kit, { tries, area = null, fits, clear = 7, scale, sink = 0.1, solid = 0 }) {
  const { random, land, obstacles } = kit;
  const spots = [];
  for (let k = 0; k < tries; k++) {
    if (k % 250 === 249) yield 'looking';
    let x;
    let z;
    if (area) {
      const [a, r] = [random() * Math.PI * 2, Math.sqrt(random()) * 1.1];
      [x, z] = [area.x + Math.cos(a) * r * area.rx, area.z + Math.sin(a) * r * area.rz];
    } else {
      [x, z] = [land.x + (random() * 2 - 1) * land.half.x, land.z + (random() * 2 - 1) * land.half.z];
    }
    const size = scale(random);
    const [chance, turn] = [random(), random() * Math.PI * 2];
    if (land.outside(x, z) > -3 || land.wayAt(x, z, clear) || open(x, z)) continue;
    const y = terrainHeight(x, z);
    if (chance > fits(x, z, y - WATER)) continue;
    if (solid) {
      const reach = solid * size;
      const crowded = obstacles.some(o => {
        const gap =
          o.x === undefined
            ? Math.min(Math.hypot(o.ax - x, o.az - z), Math.hypot(o.bx - x, o.bz - z)) - o.radius
            : Math.hypot(o.x - x, o.z - z) - (o.radius + (o.halfX === undefined ? 0 : Math.hypot(o.halfX, o.halfZ)));
        return gap - reach < GAP;
      });
      if (crowded) continue;
      obstacles.push({ x, z, radius: reach });
    }
    spots.push({ x, z, y: y - sink * size, scale: size, turn });
  }
  return spots;
}

/** Spots as the scatter takes them, each tinted `color(random, spot)` and one of `shapes`. */
function itemsAt(spots, random, color, shapes = 1) {
  return spots.map(spot => {
    dummy.position.set(spot.x, spot.y, spot.z);
    dummy.rotation.set(0, spot.turn, 0);
    dummy.scale.setScalar(spot.scale);
    dummy.updateMatrix();
    const item = { matrix: dummy.matrix.clone(), shape: shapes > 1 ? Math.floor(random() * shapes) : 0 };
    if (color) item.color = color(random, spot);
    return item;
  });
}

const hsl = (h, s, l) => new THREE.Color().setHSL(h, s, l);
/** The feathery green of the cypresses, and here and there one already rusty. */
const cypressTint = random =>
  random() < 0.1 ? hsl(0.075 + random() * 0.03, 0.42, 0.36) : hsl(0.24 + random() * 0.06, 0.3, 0.28 + random() * 0.08);
const palmTint = random => hsl(0.23 + random() * 0.05, 0.3, 0.3 + random() * 0.08);
const mangroveTint = random => hsl(0.27 + random() * 0.05, 0.3, 0.25 + random() * 0.05);

/** How far the image of a plant is drawn. */
const IMAGE_RANGE = 230;

/** Adds a kind of tree with its image in the water, plain or as `image` close by, wherever it stands low enough to have one. */
export function addTrees(kit, { items, geometry, far, near, image = far }) {
  if (!items.length) return;
  const material = foliageMaterial('crowns');
  kit.scatter.add({ cell: CELL, geometry, far, items, near, material });
  const wet = items.filter(({ matrix }) => matrix.elements[13] - WATER < 0.35);
  if (!wet.length) return;
  const shapes = [image].flat().map(forMirror);
  kit.scatter.add({
    cell: CELL,
    geometry: shapes,
    far: forMirror(far),
    items: shapes.length > 1 ? wet : wet.map(item => ({ ...item, shape: 0 })),
    near: image === far ? 0 : 65,
    range: IMAGE_RANGE,
    shadows: false,
    material: mirroredPlants,
  });
}

/** The trees and bushes, a slice at a time, once whatever else is solid stands in `kit.obstacles`, with a thick clump of bushes round each of the `thickets`, { x, z }. */
export function* treeSlices(kit, thickets = []) {
  const { random } = kit;
  // The cypresses. Along the wet track they stand on both sides, close enough to meet overhead.
  const cypresses = [];
  const nearFord = (x, z) => {
    const { s, distance } = FORD.nearest(x, z);
    const along = smoothstep(s, 50, 80) * (1 - smoothstep(s, 440, 480));
    // A gap on the one side with the lagoon to be seen through it.
    return along * (1 - smoothstep(distance, 20, 30));
  };
  const look = { scale: r => 0.78 + r() ** 1.5 * 0.55, solid: 0.95, sink: 0.05 };
  cypresses.push(
    ...(yield* findSpots(kit, {
      ...look,
      tries: 1900,
      area: { x: 722, z: 2566, rx: 60, rz: 200 },
      clear: 2.6,
      fits: (x, z, over) => (over < 0.6 ? nearFord(x, z) : 0),
    })),
  );
  for (const dome of DOMES)
    cypresses.push(
      ...(yield* findSpots(kit, {
        ...look,
        tries: Math.round(dome.rx * dome.rz * 0.16),
        area: dome,
        clear: 7,
        fits: (x, z, over) => (over < 0.3 ? 1 - smoothstep(outOf(dome, x, z, 0.5), 0.55, 1.05) : 0),
      })),
    );
  const items = itemsAt(cypresses, random, cypressTint, 2);
  yield 'cypresses';
  const tall = [cypressGeometry(0), cypressGeometry(1)];
  yield 'cypresses';
  const image = [cypressGeometry(0, true), cypressGeometry(1, true)];
  addTrees(kit, { items, geometry: tall, far: plainCypressGeometry(), near: 120, image });
  yield 'cypresses';
  const knees = cypresses.flatMap(({ x, z, scale }) => {
    const a = random() * Math.PI * 2;
    const [kx, kz] = [x + Math.cos(a) * 1.75 * scale, z + Math.sin(a) * 1.75 * scale];
    return random() < 0.7
      ? [{ x: kx, z: kz, y: Math.max(terrainHeight(kx, kz), WATER) - 0.1, scale: 0.7 + random() * 0.6, turn: a }]
      : [];
  });
  kit.scatter.add({
    cell: CELL,
    geometry: kneesGeometry(),
    items: itemsAt(knees, random, null),
    near: 85,
    shadows: false,
  });
  yield 'knees';

  // The mangroves: each key's stand close together, all one thing to a car.
  const mangroves = [];
  for (const [x, z, count] of KEYS) {
    for (let k = 0; k < count; k++) {
      const a = k * 2.4 + x;
      const r = k ? 1.6 + k * 0.45 : 0;
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      const y = Math.min(terrainHeight(px, pz), WATER + 0.1);
      mangroves.push({ x: px, z: pz, y: Math.max(y, WATER - 0.55), scale: 0.85 + random() * 0.45, turn: a });
      kit.obstacles.push({ x: px, z: pz, radius: 1.7 });
    }
  }
  addTrees(kit, {
    items: itemsAt(mangroves, random, mangroveTint),
    geometry: mangroveGeometry(),
    far: plainMangroveGeometry(),
    near: 110,
  });
  yield 'mangroves';

  // Live oaks, the biggest trees on the dry ground: one on top of the mound and a few on the hammocks.
  const oaks = MOUND_OAKS.map(([x, z, scale, turn]) => ({ x, z, y: terrainHeight(x, z) - 0.1, scale, turn }));
  for (const { x, z, scale } of oaks) kit.obstacles.push({ x, z, radius: 0.8 * scale });
  addTrees(kit, {
    items: itemsAt(oaks, random, r => hsl(0.24 + r() * 0.04, 0.28, 0.25 + r() * 0.04)),
    geometry: oakGeometry(),
    far: plainOakGeometry(),
    near: 150,
  });
  yield 'oaks';

  // Palms on the hammocks, thick on theirs and a few on the rest.
  const palms = [];
  for (const [name, oval] of Object.entries(HAMMOCKS)) {
    const thick = name === 'palms' ? 1 : name === 'glade' || name === 'boat' ? 0.1 : 0.5;
    palms.push(
      ...(yield* findSpots(kit, {
        tries: Math.round(oval.rx * oval.rz * 0.2),
        area: oval,
        clear: 3.8,
        solid: 0.6,
        scale: r => 0.78 + r() * 0.5,
        fits: (x, z, over) => (over > 0.25 ? thick * (1 - smoothstep(outOf(oval, x, z, 0.4), 0.7, 1.1)) : 0),
      })),
    );
  }
  addTrees(kit, {
    items: itemsAt(palms, random, palmTint, 3),
    geometry: [palmGeometry(1), palmGeometry(2), palmGeometry(3)],
    far: plainPalmGeometry(),
    near: 110,
  });
  yield 'palms';

  // Dead trees standing about in the open water.
  const snags = yield* findSpots(kit, {
    tries: 420,
    solid: 0.5,
    scale: r => 0.7 + r() * 0.5,
    fits: (x, z, over) => (over < -0.1 && over > -0.6 ? 0.1 : 0),
  });
  const snag = snagGeometry();
  const bare = itemsAt(snags, random, () => new THREE.Color(1, 1, 1));
  kit.scatter.add({
    cell: CELL,
    geometry: snag,
    far: snag,
    items: bare,
    range: 600,
    material: foliageMaterial('crowns'),
  });
  const bareImage = forMirror(snag);
  kit.scatter.add({
    cell: CELL,
    geometry: bareImage,
    far: bareImage,
    items: bare,
    range: IMAGE_RANGE,
    shadows: false,
    material: mirroredPlants,
  });
  yield 'snags';

  // Wax myrtles along the dry banks, where they stand clear of the shallows.
  const myrtles = yield* findSpots(kit, {
    tries: 3600,
    clear: 4.5,
    scale: r => 0.6 + r() * 0.75,
    fits: (x, z, over) =>
      over > 0.12 && over < 7 ? 0.85 * smoothstep(fractalNoise(x / 31 + 3, z / 31 + 1, 2, 7219), 0.46, 0.62) : 0,
  });
  for (const { x, z } of thickets) {
    for (let k = 0; k < 6; k++) {
      const [px, pz] = [x + Math.cos(k * 1.1) * (1.1 + (k % 3) * 0.7), z + Math.sin(k * 1.1) * (1.1 + (k % 3) * 0.7)];
      myrtles.push({ x: px, z: pz, y: terrainHeight(px, pz) - 0.15, scale: 1.05 + (k % 3) * 0.17, turn: k * 1.9 });
    }
  }
  addTrees(kit, {
    items: itemsAt(myrtles, random, r => hsl(0.22 + r() * 0.06, 0.27, 0.28 + r() * 0.08)),
    geometry: myrtleGeometry(),
    far: plainMyrtleGeometry(),
    near: 95,
  });
  yield 'myrtles';

  // Palmettos under the palms and round the other hammocks.
  const palmettos = [];
  for (const [name, oval] of Object.entries(HAMMOCKS)) {
    const thick = name === 'palms' ? 0.5 : 0.32;
    palmettos.push(
      ...(yield* findSpots(kit, {
        tries: Math.round(oval.rx * oval.rz * 0.17),
        area: oval,
        clear: 2.2,
        scale: r => 0.7 + r() * 0.7,
        fits: (x, z, over) => (over > 0.15 ? thick * (1 - smoothstep(outOf(oval, x, z, 0.4), 0.8, 1.2)) : 0),
      })),
    );
  }
  kit.scatter.add({
    cell: CELL,
    geometry: palmettoGeometry(),
    far: plainPalmettoGeometry(),
    items: itemsAt(palmettos, random, r => hsl(0.24 + r() * 0.06, 0.28, 0.3 + r() * 0.08)),
    near: 42,
    range: 190,
    shadows: false,
    material: foliageMaterial('crowns'),
  });
  yield 'palmettos';

  // The woods beyond the fence, at the foot of the hills: only ever seen from a way off.
  const woods = [];
  for (let k = 0; k < 2600; k++) {
    if (k % 250 === 249) yield 'woods';
    const [x, z] = [
      kit.land.x + (random() * 2 - 1) * (kit.land.half.x + 95),
      kit.land.z + (random() * 2 - 1) * (kit.land.half.z + 95),
    ];
    const [chance, size, turn] = [random(), 0.75 + random() * 0.6, random() * 6.3];
    const out = kit.land.outside(x, z);
    if (out < 7 || kit.land.road.isNear(x, z, 22) || chance > 1 - smoothstep(out, 50, 100)) continue;
    const y = terrainHeight(x, z);
    // They thin out up the slopes, and none stand where it is as steep as a roof.
    const steep = Math.hypot(terrainHeight(x + 4, z) - y, terrainHeight(x, z + 4) - y) / 4;
    if (steep > 0.62 || y - kit.land.level > 14 + chance * 30) continue;
    woods.push({ x, z, y: y - 0.4, scale: size, turn });
  }
  const tree = plainTreeGeometry();
  kit.scatter.add({
    cell: CELL,
    geometry: tree,
    far: tree,
    items: itemsAt(woods, random, r => hsl(0.25 + r() * 0.06, 0.26, 0.22 + r() * 0.07)),
    shadows: false,
    material: foliageMaterial('crowns'),
  });
  yield 'woods';
}

/** How thick the sawgrass stands at a point, `over` the water, from 0 to 1. */
function sawgrassAt(x, z, over) {
  if (over < -0.38 || over > 2.6) return 0;
  const prairie = smoothstep(fractalNoise(x / 47 + 2.9, z / 47 + 6.3, 2, 7211), 0.36, 0.52);
  // It stands out into the shallows, and thins out on the higher ground and under the trees.
  const wet = smoothstep(over, -0.36, -0.12);
  let thick = Math.max(prairie * wet, smoothstep(over, -0.22, -0.02) * 0.6) * (1 - 0.6 * smoothstep(over, 0.45, 1.2));
  for (const oval of Object.values(HAMMOCKS)) thick *= smoothstep(outOf(oval, x, z, 0.35), 0.75, 1.1);
  return thick;
}

/** How near the camera the sawgrass is drawn; the ground under it is its colour, so further off it goes on into that. */
const SAWGRASS_RANGE = 105;
/** The side of the squares it grows in, and how many clumps are tried for in each. */
const PATCH = 12;
const TRIED = 68;

/** The sawgrass, the cattails and the water lilies, a slice at a time. */
export function* reedSlices(kit) {
  const { land, random } = kit;
  // Each square's clumps come from its own number, so that they grow back the same each time the camera comes by.
  const squares = [];
  const thickest = [];
  let tried = 0;
  for (let z = land.z - land.half.z; z < land.z + land.half.z; z += PATCH) {
    for (let x = land.x - land.half.x; x < land.x + land.half.x; x += PATCH) {
      if (++tried % 150 === 0) yield 'sawgrass';
      const [cx, cz] = [x + PATCH / 2, z + PATCH / 2];
      if (land.outside(cx, cz) > 0) continue;
      let most = 0;
      for (const [dx, dz] of [
        [0, 0],
        [-4, -4],
        [4, -4],
        [-4, 4],
        [4, 4],
      ])
        most = Math.max(most, sawgrassAt(cx + dx, cz + dz, overWater(cx + dx, cz + dz)));
      if (most < 0.1) continue;
      squares.push([x, z]);
      for (let k = 0; k < TRIED; k++) thickest.push(cx, cz);
    }
  }
  const grown = new THREE.Color();
  kit.scatter.addPatches({
    geometry: sawgrassGeometry(),
    material: foliageMaterial('grass', SAWGRASS_RANGE),
    near: SAWGRASS_RANGE,
    count: squares.length,
    most: Math.round(mostWithin(Float32Array.from(thickest), SAWGRASS_RANGE) * 0.6),
    scale: 1.4,
    where: index => ({ x: squares[index][0] + PATCH / 2, z: squares[index][1] + PATCH / 2, radius: PATCH * 0.71 }),
    grow(index) {
      const own = createRandom(7300 + index);
      const [matrices, colors] = [[], []];
      for (let k = 0; k < TRIED; k++) {
        const [x, z] = [squares[index][0] + own() * PATCH, squares[index][1] + own() * PATCH];
        const [chance, size, turn, tone] = [own(), 0.8 + own() * 0.5, own() * 6.3, own()];
        const y = terrainHeight(x, z);
        const thick = sawgrassAt(x, z, y - WATER);
        if (chance > thick || land.outside(x, z) > -1 || land.wayAt(x, z, 1.4) || open(x, z, -5)) continue;
        growsTall(x, z, 1);
        dummy.position.set(x, y - 0.08, z);
        dummy.rotation.set(0, turn, 0);
        dummy.scale.set(size, size * (0.75 + thick * 0.4), size);
        dummy.updateMatrix();
        matrices.push(...dummy.matrix.elements);
        // Green, and gold where it has dried.
        const dry = smoothstep(fractalNoise(x / 33 + 6.1, z / 33 + 2.4, 2, 7127), 0.36, 0.6);
        grown.setHSL(0.215 - dry * 0.07 + tone * 0.02, 0.34 + dry * 0.03, 0.27 + dry * 0.09 + tone * 0.07);
        colors.push(grown.r, grown.g, grown.b);
      }
      return { matrices: Float32Array.from(matrices), colors: Float32Array.from(colors) };
    },
  });
  yield 'sawgrass';

  // Cattails in stands along the sloughs and the edge of the lagoon.
  const cattails = yield* findSpots(kit, {
    tries: 5200,
    scale: r => 0.85 + r() * 0.4,
    clear: 2,
    fits(x, z, over) {
      if (over < -0.62 || over > 0.1) return 0;
      const bank = Math.min(...SLOUGHS.map(slough => Math.abs(slough.nearest(x, z).distance - 13)));
      const shore = Math.abs(outOf(LAGOON, x, z, 0.16) - 1.12) * 95;
      return Math.min(bank, shore) < 5 && fractalNoise(x / 15, z / 15, 2, 7221) > 0.44 ? 1 : 0;
    },
  });
  const [stalks] = [cattailGeometry()];
  kit.scatter.add({
    cell: CELL,
    geometry: stalks,
    items: itemsAt(cattails, random, r => hsl(0.2 + r() * 0.05, 0.34, 0.34 + r() * 0.08)),
    near: 115,
    shadows: false,
    material: foliageMaterial('grass', 115),
  });
  yield 'cattails';

  // Water lilies all round the lagoon where it gets too deep to drive, and in quiet corners elsewhere.
  const lilies = [];
  for (let k = 0; k < 760; k++) {
    if (k % 200 === 199) yield 'lilies';
    const a = random() * Math.PI * 2;
    const out = 0.9 + random() * 0.14;
    const [x, z] = [LAGOON.x + Math.cos(a) * LAGOON.rx * out, LAGOON.z + Math.sin(a) * LAGOON.rz * out];
    const [size, turn] = [0.8 + random() * 0.7, random() * 6.3];
    const over = overWater(x, z);
    if (over > -0.6 || over < -1.45 || open(x, z, -16) || fractalNoise(x / 21, z / 21, 2, 7231) < 0.36) continue;
    lilies.push({ x, z, y: WATER + 0.01, scale: size, turn });
  }
  for (const spot of yield* findSpots(kit, {
    tries: 2600,
    scale: r => 0.7 + r() * 0.6,
    clear: 2.5,
    sink: 0,
    fits: (x, z, over) => (over < -0.2 && fractalNoise(x / 19 + 5, z / 19 + 8, 2, 7237) > 0.66 ? 0.8 : 0),
  }))
    lilies.push({ ...spot, y: WATER + 0.01 });
  kit.scatter.add({
    cell: CELL,
    geometry: [liliesGeometry(false), liliesGeometry(false), liliesGeometry(true)],
    items: itemsAt(lilies, random, r => hsl(0.24 + r() * 0.06, 0.34, 0.32 + r() * 0.1), 3),
    near: 125,
    shadows: false,
    material: foliageMaterial('crowns'),
  });
  yield 'lilies';
}
