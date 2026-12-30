// The northwoods' places, each found by itself and far from the next: a fire lookout on its stilts on
// the ridge, a trapper's cabin under turf, a float plane at a small landing on the mirror lake, a
// canoe drawn up on the shore of the next one, an old gold dredge afloat in the pond it dug for itself,
// the beavers' dam and lodge, and a hot spring steaming on its pale terraces.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { PartsBuilder, createSmoke, gableRoof, gableEnds, hipRoof, localFrame } from '../build.js';
import { beaverDam, beaverLodge } from '../critterparts.js';
import { NORTHWOODS_LIE } from '../northwoods.js';
import { terrainHeight } from '../terrain.js';
import { BARK, CUT, logBetween } from './forestkit.js';
import { IRON, RUST, WOOD, setDown, skin } from './northwoods-kit.js';

const { lakes, brook } = NORTHWOODS_LIE;

const LOOKOUT = { x: 800, z: -2846 };
export const CABIN = { x: 1087, z: -2723, ry: -Math.PI / 2 + 0.12 };
export const SPRING = { x: 890, z: -2446 };
const PLANE = { x: 694, z: -2379, ry: 2.75 };
const CANOE = { x: 784, z: -2392.5, ry: 1.05 };
const DREDGE = { x: 1008, z: -2450, ry: 2.35 };

/** Lamps behind panes: `parts` drawn over the dark glass as the night comes. */
function lamplit(group, parts, at) {
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mesh = setDown(group, parts, { ...at, material, castShadow: false, receiveShadow: false });
  return night => {
    mesh.visible = night > 0.25;
    material.opacity = Math.min(1, (night - 0.25) * 1.8) * 0.9;
  };
}

// --- The fire lookout ---------------------------------------------------------------------

/** A cab with windows all round on four tall braced legs, a gallery about it and a stair up through the legs. */
export function* buildLookout(group, obstacles) {
  const y = terrainHeight(LOOKOUT.x, LOOKOUT.z);
  const p = new PartsBuilder({ bevel: 0.03 });
  const [deck, foot, top] = [8.2, 2.7, 1.9];
  const leg = (sx, sz, h) => {
    const r = foot + (top - foot) * (h / deck);
    return { x: sx * r, y: h, z: sz * r };
  };
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  corners.forEach(([sx, sz], k) => {
    const [nx, nz] = corners[(k + 1) % 4];
    logBetween(p, leg(sx, sz, -0.6), leg(sx, sz, deck), 0.15, WOOD.old, WOOD.pale, 7);
    p.box(0.7, 0.4, 0.7, '#8f8d85', { ...leg(sx, sz, 0), y: 0.1 });
    for (let level = 0; level < 3; level++) {
      const [low, high] = [0.35 + level * 2.6, 0.35 + (level + 1) * 2.6];
      p.beam(leg(sx, sz, low), leg(nx, nz, high), 0.08, WOOD.older, 0.13);
      p.beam(leg(nx, nz, low), leg(sx, sz, high), 0.08, WOOD.old, 0.13);
      p.beam(leg(sx, sz, high), leg(nx, nz, high), 0.1, WOOD.old, 0.14);
    }
  });
  yield 'lookout';
  // The stair: four flights back and forth inside the legs, with a landing at each turn.
  for (let f = 0; f < 4; f++) {
    const [from, to] = [f * 2.05, (f + 1) * 2.05];
    const dir = f % 2 ? -1 : 1;
    const z = f % 2 ? 0.45 : -0.45;
    for (const off of [-0.36, 0.36])
      p.beam({ x: -dir * 1.15, y: from, z: z + off }, { x: dir * 1.15, y: to, z: z + off }, 0.05, WOOD.older, 0.16);
    for (let k = 0; k < 8; k++) {
      const t = (k + 0.5) / 8;
      p.add(new THREE.BoxGeometry(0.28, 0.04, 0.7), WOOD.pale, {
        x: dir * (-1.15 + 2.3 * t),
        y: from + 2.05 * t + 0.05,
        z,
      });
    }
    p.box(0.5, 0.06, 1.7, WOOD.old, { x: dir * 1.38, y: to });
    p.beam(
      { x: -dir * 1.15, y: from + 0.95, z: z + (f % 2 ? 0.4 : -0.4) },
      { x: dir * 1.15, y: to + 0.95, z: z + (f % 2 ? 0.4 : -0.4) },
      0.05,
      WOOD.old,
    );
  }
  // The gallery, its rail, and the cab.
  p.box(6.2, 0.14, 6.2, WOOD.old, { y: deck + 0.07 });
  for (let k = 0; k < 4; k++) {
    const turn = localFrame(0, 0, (k * Math.PI) / 2);
    for (const h of [0.55, 1.02]) {
      const [a, b] = [turn(-3, 3), turn(3, 3)];
      yield 'lookout';
      p.beam({ ...a, y: deck + 0.14 + h }, { ...b, y: deck + 0.14 + h }, 0.06, WOOD.pale, 0.09);
    }
    for (let i = 0; i < 5; i++) p.box(0.08, 1.04, 0.08, WOOD.old, { ...turn(-3 + i * 1.5, 3), y: deck + 0.64 });
  }
  const floor = deck + 0.14;
  p.box(4, 0.9, 4, '#a7a08c', { y: floor + 0.45 })
    .box(3.84, 1.2, 3.84, '#41505a', { y: floor + 1.45 })
    .box(4.04, 0.16, 4.04, '#8d8675', { y: floor + 2.1 })
    .box(4.1, 0.08, 4.1, '#8d8675', { y: floor + 0.92 });
  for (let k = 0; k < 4; k++) {
    const turn = localFrame(0, 0, (k * Math.PI) / 2);
    for (const lx of [-1.96, -0.66, 0.66])
      p.box(0.09, 1.2, 0.09, '#8d8675', { ...turn(lx, 1.95), y: floor + 1.45, ry: (k * Math.PI) / 2 });
    // Shutters propped open over the windows.
    p.box(3.7, 0.05, 0.75, '#7a8a72', { ...turn(0, 2.36), y: floor + 2.0, ry: (k * Math.PI) / 2, rx: -0.12 });
  }
  p.box(0.8, 1.86, 0.06, '#6d5c48', { x: 0.9, y: floor + 0.95, z: -2.02 });
  p.add(hipRoof(5.4, 5.4, floor + 2.1, 0.3, 0.3, floor + 3.3), '#72766c')
    .add(new THREE.CylinderGeometry(0.025, 0.03, 1.7, 5), IRON, { y: floor + 4.0 })
    .add(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 7), IRON, { x: -1.3, y: floor + 3.1, z: 1.0 });
  const mesh = setDown(group, p, { ...LOOKOUT, y });
  mesh.receiveShadow = false;
  const glass = new PartsBuilder().add(new THREE.BoxGeometry(3.88, 1.1, 3.88), '#f0bd74', { y: floor + 1.45 });
  const lamp = lamplit(group, glass, { ...LOOKOUT, y });
  for (const [sx, sz] of corners) obstacles.push({ x: LOOKOUT.x + sx * foot, z: LOOKOUT.z + sz * foot, radius: 0.35 });
  // Nothing fits between the legs.
  obstacles.push({ x: LOOKOUT.x, z: LOOKOUT.z, halfX: 2.6, halfZ: 2.6, rotation: 0, radius: 0.2 });
  yield 'lookout';
  return { update: (_dt, night) => lamp(night) };
}

// --- The trapper's cabin ------------------------------------------------------------------

/** One side of a moose's antlers: a broad palm with points along its edge, out along `side`. */
function antler(p, x, y, z, side, s = 1) {
  p.add(
    skin([
      {
        x: 0.05 * s,
        ring: [
          [-0.05 * s, 0],
          [0.05 * s, 0],
          [0.04 * s, 0.05],
          [-0.04 * s, 0.05],
        ],
      },
      {
        x: 0.42 * s,
        ring: [
          [0.02 * s, 0],
          [0.34 * s, 0],
          [0.3 * s, 0.05],
          [0.05 * s, 0.05],
        ],
      },
      {
        x: 0.8 * s,
        ring: [
          [0.18 * s, 0],
          [0.5 * s, 0],
          [0.46 * s, 0.05],
          [0.22 * s, 0.05],
        ],
      },
    ]),
    '#cfc3a4',
    { x, y, z, ry: side > 0 ? 0 : Math.PI, sz: side },
  );
  for (let k = 0; k < 4; k++)
    p.add(new THREE.ConeGeometry(0.035 * s, 0.24 * s, 4), '#d9ceb2', {
      x: x + side * (0.36 + k * 0.16) * s,
      y: y + (0.42 + k * 0.06) * s,
      z: z + 0.02,
      rz: side * -(0.05 + k * 0.22),
    });
}

/** A low cabin of round logs under a roof of turf, its door to the track, with a store up on posts beside it. */
export function* buildCabin(group, obstacles) {
  const y = terrainHeight(CABIN.x, CABIN.z);
  const p = new PartsBuilder({ bevel: 0.03 });
  const [w, d, courses, r] = [5.2, 4.2, 9, 0.13];
  for (let k = 0; k < courses; k++) {
    const h = 0.1 + k * 0.235;
    const over = 0.34 + ((k * 7) % 3) * 0.05;
    const bark = ['#76695a', '#6b6052', '#80735f'][k % 3];
    for (const side of [-1, 1]) {
      const [x, z] = [(side * w) / 2, (side * d) / 2];
      logBetween(p, { x: -w / 2 - over, y: h, z }, { x: w / 2 + over, y: h, z }, r, bark, '#a08c68', 7);
      yield 'lookout';
      logBetween(p, { x, y: h + 0.117, z: -d / 2 - over }, { x, y: h + 0.117, z: d / 2 + over }, r, bark, '#a08c68', 7);
    }
  }
  p.box(w - 0.1, courses * 0.235, d - 0.1, '#57503f', { y: courses * 0.118 });
  yield 'cabin';
  const eave = courses * 0.235 + 0.08;
  p.add(gableEnds(w + 0.1, d + 0.06, eave, eave + 1.5), '#8a7b64');
  for (const side of [-1, 1])
    for (let k = 0; k < 5; k++)
      logBetween(
        p,
        { x: -2.3 + k * 0.5, y: eave + 0.12 + k * 0.25, z: (side * d) / 2 },
        { x: 2.3 - k * 0.5, y: eave + 0.12 + k * 0.25, z: (side * d) / 2 },
        r,
        k % 2 ? '#76695a' : '#80735f',
        '#a08c68',
        7,
      );
  // The roof: poles showing under a thick lid of turf gone gold, with grass standing on it.
  p.add(gableRoof(w + 0.1, d, eave, eave + 1.5, 0.6, 0.12), WOOD.older);
  p.add(gableRoof(w + 0.1, d - 0.16, eave + 0.12, eave + 1.62, 0.5, 0.2), '#7f7a48');
  const random = createRandom(7853);
  for (let k = 0; k < 60; k++) {
    const [lz, t, side] = [(random() - 0.5) * (d + 0.7), random() * 0.98, random() < 0.5 ? -1 : 1];
    yield 'cabin';
    p.add(
      new THREE.ConeGeometry(0.07 + random() * 0.05, 0.28 + random() * 0.34, 3),
      random() < 0.3 ? '#a3522f' : random() < 0.6 ? '#b39a52' : '#8f8a4c',
      {
        x: side * t * 2.75,
        y: eave + 1.9 - t * 1.6,
        z: lz,
        rx: (random() - 0.5) * 0.5,
        rz: (random() - 0.5) * 0.5,
      },
    );
  }
  const front = d / 2 + 0.12;
  p.box(0.95, 1.78, 0.12, '#5c4a38', { x: -0.7, y: 0.95, z: front })
    .box(1.12, 0.1, 0.18, WOOD.pale, { x: -0.7, y: 1.9, z: front })
    .box(0.08, 0.2, 0.08, IRON, { x: -0.38, y: 0.95, z: front + 0.08 })
    .box(0.86, 0.68, 0.14, WOOD.pale, { x: 1.35, y: 1.25, z: front })
    .box(0.7, 0.52, 0.16, '#3a464c', { x: 1.35, y: 1.25, z: front })
    .box(0.05, 0.54, 0.18, WOOD.pale, { x: 1.35, y: 1.25, z: front })
    .box(0.05, 0.05, 0.18, WOOD.pale, { x: 1.35, y: 1.25, z: front });
  yield 'cabin';
  for (const side of [-1, 1]) antler(p, side * 0.06, eave + 0.5, front + 0.08, side, 1.25);
  p.box(0.2, 0.42, 0.12, '#cbbf9f', { x: 0, y: eave + 0.42, z: front + 0.08 });
  // Snowshoes and a saw on the wall; a block with an axe in it, firewood along the side, and a sledge.
  for (const x of [-2.1, -1.75]) {
    p.add(new THREE.TorusGeometry(0.17, 0.022, 4, 10), '#a07c4c', { x, y: 1.3, z: front + 0.05, sy: 2.2 });
    p.add(new THREE.BoxGeometry(0.02, 0.74, 0.02), '#cbb98f', { x, y: 1.3, z: front + 0.05 });
    p.add(new THREE.BoxGeometry(0.32, 0.02, 0.02), '#cbb98f', { x, y: 1.3, z: front + 0.05 });
  }
  p.add(new THREE.CylinderGeometry(0.3, 0.34, 0.5, 9), BARK[1], { x: 2.6, y: 0.24, z: 4.0 })
    .add(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 9), CUT[0], { x: 2.6, y: 0.5, z: 4.0 })
    .beam({ x: 2.62, y: 0.56, z: 4.0 }, { x: 3.05, y: 0.98, z: 4.1 }, 0.045, '#b0905e')
    .box(0.1, 0.22, 0.05, '#8b8d8b', { x: 2.6, y: 0.6, z: 4.0, rz: 0.6 });
  for (let row = 0; row < 4; row++)
    for (let k = 0; k < 11; k++)
      logBetween(
        p,
        { x: w / 2 + 0.32, y: 0.12 + row * 0.2, z: -1.5 + k * 0.27 + (row % 2) * 0.1 },
        { x: w / 2 + 0.8 + ((k + row) % 3) * 0.05, y: 0.12 + row * 0.2, z: -1.5 + k * 0.27 + (row % 2) * 0.1 },
        0.11,
        BARK[(k + row) % 4],
        CUT[(k * 2 + row) % 3],
        6,
      );
  p.add(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 8), IRON, { x: 1.4, y: eave + 1.5, z: -0.7 }).add(
    new THREE.CylinderGeometry(0.03, 0.22, 0.14, 8),
    RUST,
    { x: 1.4, y: eave + 2.18, z: -0.7 },
  );
  yield 'cabin';
  // The store: a small log box up on four peeled posts, out of the bears' reach, with a ladder.
  const [sx, sz] = [-6.4, -0.6];
  for (const [ox, oz] of [
    [-0.8, -0.8],
    [0.8, -0.8],
    [0.8, 0.8],
    [-0.8, 0.8],
  ]) {
    logBetween(
      p,
      { x: sx + ox, y: -0.4, z: sz + oz },
      { x: sx + ox * 0.9, y: 2.9, z: sz + oz * 0.9 },
      0.1,
      WOOD.pale,
      CUT[2],
      6,
    );
    p.add(new THREE.CylinderGeometry(0.13, 0.13, 0.4, 7), '#8c8f8c', { x: sx + ox * 0.95, y: 1.9, z: sz + oz * 0.95 });
  }
  p.box(2.2, 0.12, 2.2, WOOD.old, { x: sx, y: 2.96, z: sz }).box(1.7, 1.1, 1.7, '#75694f', { x: sx, y: 3.55, z: sz });
  for (let k = 0; k < 4; k++)
    for (const side of [-1, 1]) {
      logBetween(
        p,
        { x: sx - 1, y: 3.14 + k * 0.27, z: sz + side * 0.86 },
        { x: sx + 1, y: 3.14 + k * 0.27, z: sz + side * 0.86 },
        0.13,
        '#7c705e',
        '#a08c68',
        6,
      );
      logBetween(
        p,
        { x: sx + side * 0.86, y: 3.26 + k * 0.27, z: sz - 1 },
        { x: sx + side * 0.86, y: 3.26 + k * 0.27, z: sz + 1 },
        0.13,
        '#746855',
        '#a08c68',
        6,
      );
    }
  p.add(gableRoof(1.9, 1.9, 4.2, 4.85, 0.35, 0.16), '#857c4a', { x: sx, z: sz }).box(0.6, 0.7, 0.06, '#5c4a38', {
    x: sx,
    y: 3.6,
    z: sz + 1.02,
  });
  for (const off of [-0.2, 0.2])
    p.beam({ x: sx + 1.9 + off, y: 0, z: sz + 2.4 }, { x: sx + off * 0.9, y: 3.0, z: sz + 1.2 }, 0.06, WOOD.pale);
  for (let k = 1; k < 9; k++) {
    const t = k / 9;
    yield 'cabin';
    p.add(new THREE.BoxGeometry(0.46, 0.04, 0.04), WOOD.old, {
      x: sx + 1.9 * (1 - t),
      y: 3 * t,
      z: sz + 2.4 - 1.2 * t,
    });
  }
  setDown(group, p, { ...CABIN, y });
  const lamp = lamplit(
    group,
    new PartsBuilder().add(new THREE.BoxGeometry(0.68, 0.5, 0.02), '#f2b765', { x: 1.35, y: 1.25, z: front + 0.075 }),
    { ...CABIN, y },
  );
  const on = localFrame(CABIN.x, CABIN.z, CABIN.ry);
  const pipe = on(1.4, -0.7);
  const smoke = createSmoke(group, new THREE.Vector3(pipe.x, y + eave + 2.3, pipe.z), {
    count: 5,
    rate: 0.07,
    rise: 8,
    size: 0.28,
  });
  smoke.update(0);
  obstacles.push(
    { x: CABIN.x, z: CABIN.z, halfX: 3.2, halfZ: 2.3, rotation: CABIN.ry, radius: 0.2, tall: 3.6 },
    { ...on(sx, sz), halfX: 0.9, halfZ: 0.9, rotation: CABIN.ry, radius: 0.2, tall: 4.6 },
    { ...on(2.6, 4), radius: 0.4 },
  );
  yield 'cabin';
  let time = 0;
  return {
    update(dt, night) {
      time += dt;
      lamp(night);
      smoke.update(time);
    },
  };
}

// --- The float plane and the canoe --------------------------------------------------------

const round = (r, y = 0, flat = 1, n = 8) =>
  Array.from({ length: n }, (_, k) => {
    const a = -((k + 0.5) / n) * Math.PI * 2;
    return [y + Math.sin(a) * r * flat, Math.cos(a) * r];
  });

/** A small high-winged plane on floats, its nose along +X, the water at 0. */
function planeParts() {
  const RED = '#a8483a';
  const WHITE = '#dcd7c9';
  const p = new PartsBuilder({ bevel: 0.05 });
  p.add(
    skin([
      { x: 2.75, ring: round(0.42, 1.62) },
      { x: 2.5, ring: round(0.52, 1.62) },
      { x: 1.6, ring: round(0.62, 1.68) },
      { x: 0.2, ring: round(0.66, 1.74, 1.08) },
      { x: -1.1, ring: round(0.56, 1.74) },
      { x: -4.0, ring: round(0.16, 1.92) },
    ]),
    (x, y) => (y < 1.5 ? RED : y < 1.66 ? '#8d3b30' : WHITE),
  );
  // The cabin's windows, the wing over it, its struts and the tail.
  p.box(0.9, 0.52, 1.02, '#3d4b54', { x: 1.02, y: 2.22, rz: -0.18 })
    .box(1.5, 0.46, 1.16, '#3d4b54', { x: 0.05, y: 2.18 })
    .box(1.6, 0.17, 11, WHITE, { x: 0.35, y: 2.52 })
    .box(1.62, 0.1, 1.3, RED, { x: 0.35, y: 2.56, z: 4.9 })
    .box(1.62, 0.1, 1.3, RED, { x: 0.35, y: 2.56, z: -4.9 })
    .box(0.95, 0.08, 3.5, WHITE, { x: -3.8, y: 2.0 })
    .add(
      skin([
        {
          x: -4.3,
          ring: [
            [1.95, 0.05],
            [3.15, 0.04],
            [3.15, -0.04],
            [1.95, -0.05],
          ],
        },
        {
          x: -3.7,
          ring: [
            [1.95, 0.06],
            [3.05, 0.04],
            [3.05, -0.04],
            [1.95, -0.06],
          ],
        },
        {
          x: -2.8,
          ring: [
            [1.95, 0.05],
            [2.1, 0.03],
            [2.1, -0.03],
            [1.95, -0.05],
          ],
        },
      ]),
      RED,
    );
  for (const side of [-1, 1]) {
    p.beam({ x: 0.7, y: 1.35, z: side * 0.55 }, { x: 0.6, y: 2.45, z: side * 2.9 }, 0.07, WHITE);
    p.beam({ x: -0.1, y: 1.35, z: side * 0.55 }, { x: 0.0, y: 2.45, z: side * 2.9 }, 0.06, WHITE);
    // A float: a long flat-topped hull, up at the nose.
    const hull = (x, deep, wide, lift = 0) => ({
      x,
      ring: [
        [0.3 + lift, side * 1.2 + wide],
        [0.3 + lift, side * 1.2 - wide],
        [0.05 + lift, side * 1.2 - wide * 0.95],
        [-deep + lift, side * 1.2],
        [0.05 + lift, side * 1.2 + wide * 0.95],
      ].reverse(),
    });
    p.add(
      skin(
        [
          hull(3.3, 0, 0.05, 0.22),
          hull(2.6, 0.12, 0.26, 0.06),
          hull(0.4, 0.26, 0.34),
          hull(-2.4, 0.04, 0.12, 0.08),
        ].reverse(),
      ),
      '#b9bcb6',
    );
    for (const [from, to] of [
      [1.6, 1.3],
      [-0.6, -0.3],
    ]) {
      p.beam({ x: from, y: 0.3, z: side * 1.2 }, { x: to, y: 1.3, z: side * 0.42 }, 0.07, '#9a9d98');
      p.beam({ x: from, y: 0.36, z: side * 1.2 }, { x: from, y: 0.36, z: 0 }, 0.05, '#9a9d98');
    }
    p.beam({ x: 1.6, y: 0.3, z: side * 1.2 }, { x: -0.3, y: 1.3, z: side * 0.42 }, 0.05, '#9a9d98');
  }
  p.add(new THREE.ConeGeometry(0.17, 0.34, 7), RED, { x: 2.94, y: 1.62, rz: -Math.PI / 2 });
  for (const a of [0.5, 0.5 + Math.PI])
    p.box(0.05, 1.0, 0.13, '#4b4a46', { x: 2.86, y: 1.62 + Math.cos(a) * 0.52, z: Math.sin(a) * 0.52, rx: a });
  return p;
}

/** The landing and the plane made fast to it, stirring a little on the still water. */
export function* buildPlane(group, obstacles) {
  const { level } = lakes.mirror;
  const mesh = setDown(group, planeParts(), { ...PLANE, y: level });
  yield 'plane';
  // The landing, out from the shore on posts, with a bench of planks, a coil of rope and a fuel drum on it.
  const on = localFrame(700, -2361, 0.12);
  const p = new PartsBuilder({ bevel: 0.02 });
  const y = level + 0.42;
  const turn = { ry: 0.12 };
  for (let k = 0; k < 30; k++)
    p.add(new THREE.BoxGeometry(1.7 + (k % 4) * 0.03, 0.06, 0.38), [WOOD.pale, WOOD.old, '#8d8473'][k % 3], {
      ...on(0, 2.4 - k * 0.42),
      y,
      ...turn,
    });
  for (const lx of [-0.72, 0.72]) {
    p.beam({ ...on(lx, 2.6), y: y - 0.1 }, { ...on(lx, -10.0), y: y - 0.1 }, 0.1, WOOD.older, 0.14);
    for (const lz of [-0.6, -3.7, -6.8, -9.8])
      logBetween(
        p,
        { ...on(lx * 1.18, lz), y: level - 2.2 },
        { ...on(lx * 1.18, lz), y: y + (lz < -9 ? 0.55 : 0.18) },
        0.09,
        WOOD.older,
        WOOD.pale,
        6,
      );
  }
  p.add(new THREE.CylinderGeometry(0.26, 0.26, 0.78, 10), '#6f7c6c', { ...on(0.5, -1.2), y: y + 0.42 });
  for (let k = 0; k < 3; k++)
    p.add(new THREE.TorusGeometry(0.2 - k * 0.02, 0.035, 4, 9), '#c2b48c', {
      ...on(-0.45, -8.6),
      y: y + 0.07 + k * 0.05,
      rx: Math.PI / 2,
    });
  // Two lines from its posts to the near float.
  const plane = localFrame(PLANE.x, PLANE.z, PLANE.ry);
  p.beam({ ...on(-0.85, -9.8), y: y + 0.4 }, { ...plane(2.2, 1.2), y: level + 0.35 }, 0.025, '#c2b48c');
  p.beam({ ...on(-0.85, -6.8), y: y + 0.1 }, { ...plane(-1.6, 1.2), y: level + 0.3 }, 0.025, '#c2b48c');
  group.add(p.mesh());
  obstacles.push({ ax: on(0, 1.8).x, az: on(0, 1.8).z, bx: on(0, -10).x, bz: on(0, -10).z, radius: 0.95 });
  yield 'plane';
  let time = 0;
  return {
    update(dt) {
      time += dt;
      mesh.position.y = level + Math.sin(time * 0.8) * 0.02;
      mesh.rotation.set(
        Math.sin(time * 0.62) * 0.012,
        PLANE.ry + Math.sin(time * 0.21) * 0.01,
        Math.sin(time * 0.9) * 0.006,
      );
    },
  };
}

/** A canoe drawn half out of the water, its paddles left in it. */
export function buildCanoe(group, obstacles) {
  const p = new PartsBuilder();
  const rib = (x, wide, low, high) => {
    const t = 0.045;
    return {
      x,
      ring: [
        [high, wide],
        [low + 0.14, wide * 0.86],
        [low, wide * 0.42],
        [low, -wide * 0.42],
        [low + 0.14, -wide * 0.86],
        [high, -wide],
        [high, -wide + t],
        [low + 0.16, -wide * 0.86 + t],
        [low + t, -wide * 0.4],
        [low + t, wide * 0.4],
        [low + 0.16, wide * 0.86 - t],
        [high, wide - t],
      ],
    };
  };
  const ribs = [
    rib(-2.5, 0.06, 0.2, 0.66),
    rib(-2.15, 0.2, 0.05, 0.54),
    rib(-1.3, 0.39, 0, 0.44),
    rib(0, 0.46, 0, 0.41),
    rib(1.3, 0.39, 0, 0.44),
    rib(2.15, 0.2, 0.05, 0.54),
    rib(2.5, 0.06, 0.2, 0.66),
  ];
  p.add(skin(ribs), (x, y, z) => {
    const inside = Math.abs(z) < 0.4 * (1 - (x / 2.7) ** 2) + 0.02 && y < 0.4 && y > 0.03;
    return inside ? '#a88a5a' : y > 0.47 ? '#8c6d43' : '#7c3f33';
  });
  for (const side of [-1, 1])
    for (let i = 0; i < ribs.length - 1; i++) {
      const [a, b] = [ribs[i], ribs[i + 1]];
      p.beam(
        { x: a.x, y: a.ring[0][0], z: side * a.ring[0][1] },
        { x: b.x, y: b.ring[0][0], z: side * b.ring[0][1] },
        0.05,
        '#b4935c',
      );
    }
  for (const x of [-1.35, 1.35]) p.box(0.24, 0.03, 0.72, '#b4935c', { x, y: 0.36 });
  p.box(0.06, 0.04, 0.86, '#b4935c', { y: 0.4 });
  for (const [z, ry] of [
    [0.12, 0.05],
    [-0.14, -0.08],
  ]) {
    p.beam({ x: -0.9, y: 0.42, z }, { x: 0.75, y: 0.46, z: z + ry * 2 }, 0.035, '#c9a866');
    p.box(0.5, 0.02, 0.17, '#c9a866', { x: 0.98, y: 0.47, z: z + ry * 2.6, ry: -ry });
  }
  const [bow, stern] = [2.2, -2.2].map(lx => localFrame(CANOE.x, CANOE.z, CANOE.ry)(lx, 0));
  const { level } = lakes.middle;
  const [high, low] = [bow, stern].map(({ x, z }) => Math.max(terrainHeight(x, z) - 0.03, level - 0.1));
  const mesh = setDown(group, p, { ...CANOE, y: (high + low) / 2 });
  mesh.rotation.set(0.05, CANOE.ry, Math.atan2(high - low, 4.4), 'YXZ');
  obstacles.push({ ax: bow.x, az: bow.z, bx: stern.x, bz: stern.z, radius: 0.5 });
}

// --- The dredge ---------------------------------------------------------------------------

/** The old gold dredge, afloat where it stopped: a tall shed of grey boards on a barge, buckets down at its bow and a long boom up behind. */
export function* buildDredge(group, obstacles) {
  const random = createRandom(7877);
  const p = new PartsBuilder({ bevel: 0.03 });
  const board = () => ['#857b6c', '#7a7164', '#91876f', '#6e675b'][Math.floor(random() * 4)];
  const sheet = () => ['#8d5f48', '#7d5a4a', '#96705a', '#84786c'][Math.floor(random() * 4)];
  // The barge, low in the water, with a deck and a kerb round it.
  p.box(17, 1.5, 7.4, '#5b5147', { y: 0.05 }).box(17.2, 0.16, 7.6, '#8a8071', { y: 0.82 });
  // The shed in two storeys, of upright boards, some gone; its corners of rough posts.
  const wall = (x0, x1, z, low, high, holes) => {
    const width = 0.42;
    for (let x = x0; x < x1 - 0.1; x += width) {
      const gone = holes.some(
        ([a, b, lo, hi]) => x + width / 2 > a && x + width / 2 < b && lo <= low + 0.1 && hi >= high - 0.1,
      );
      if (gone) continue;
      const sag = random() * 0.12;
      p.add(new THREE.BoxGeometry(width - 0.03, high - low - sag, 0.07), board(), {
        x: x + width / 2,
        y: (low + high + sag) / 2,
        z,
      });
    }
  };
  const inside = '#2b2a28';
  p.box(10.6, 3.3, 5.5, inside, { x: -0.6, y: 2.5 }).box(6.0, 2.3, 4.1, inside, { x: 0.6, y: 5.2 });
  for (const side of [-1, 1]) {
    wall(-6, 4.8, side * 2.86, 0.9, 4.2, [
      [-3.4, -2.2, 0, 9],
      [1.2, 1.9, 0, 9],
    ]);
    yield 'lookout';
    wall(-2.5, 3.7, side * 2.16, 4.1, 6.4, [[0.4, 1.4, 0, 9]]);
    for (const x of [-4.8, -0.6, 3.4]) {
      p.box(1.0, 0.8, 0.1, WOOD.pale, { x, y: 2.8, z: side * 2.9 }).box(0.82, 0.62, 0.12, '#39434a', {
        x,
        y: 2.8,
        z: side * 2.9,
      });
      p.box(0.05, 0.64, 0.14, WOOD.pale, { x, y: 2.8, z: side * 2.9 });
    }
  }
  yield 'dredge';
  for (const [x, z, low, high, half] of [
    [-6.0, 0, 0.9, 4.2, 2.86],
    [4.8, 0, 0.9, 4.2, 2.86],
    [-2.5, 0, 4.2, 6.4, 2.16],
    [3.7, 0, 4.2, 6.4, 2.16],
  ])
    for (let k = -half; k < half - 0.1; k += 0.44)
      if (random() > 0.05)
        p.add(new THREE.BoxGeometry(0.07, high - low, 0.41), board(), { x, y: (low + high) / 2, z: z + k + 0.22 });
  // Roofs of rusted sheets, a few of them slipped.
  for (const [x0, x1, half, eave, rise] of [
    [-6.4, 5.2, 3.2, 4.2, 0.9],
    [-2.9, 4.1, 2.5, 6.4, 0.85],
  ]) {
    const long = Math.hypot(half, rise);
    for (const side of [-1, 1])
      for (let x = x0; x < x1 - 0.1; x += 0.83) {
        if (random() < 0.05) continue;
        const slip = random() < 0.12 ? 0.22 : 0;
        p.box(0.82, 0.05, long + 0.1, sheet(), {
          x: x + 0.41,
          y: eave + rise / 2 - slip * 0.3 + random() * 0.03,
          z: side * (half / 2 + slip),
          rx: side * Math.atan2(rise, half),
          ry: slip * 0.2,
        });
      }
  }
  p.add(new THREE.CylinderGeometry(0.26, 0.28, 2.6, 9), RUST, { x: -4.4, y: 5.9, z: 1.2 }).add(
    new THREE.CylinderGeometry(0.05, 0.42, 0.26, 9),
    '#6f4a38',
    { x: -4.4, y: 7.3, z: 1.2 },
  );
  yield 'dredge';
  // The gantry at the bow, and the ladder of buckets slung from it down into the pond.
  for (const side of [-1, 1]) {
    p.beam({ x: 5.4, y: 0.9, z: side * 2.6 }, { x: 7.7, y: 7.6, z: side * 0.9 }, 0.24, WOOD.older);
    p.beam({ x: 8.3, y: 0.9, z: side * 2.6 }, { x: 7.7, y: 7.6, z: side * 0.9 }, 0.24, WOOD.old);
    p.beam({ x: 7.7, y: 7.5, z: side * 0.9 }, { x: 2.2, y: 7.0, z: side * 1.2 }, 0.08, IRON);
    p.beam({ x: 3.6, y: 3.4, z: side * 0.55 }, { x: 13.4, y: -1.9, z: side * 0.55 }, 0.2, '#6b4d3e', 0.4);
  }
  p.box(0.3, 0.3, 2.2, WOOD.older, { x: 7.7, y: 7.6 });
  p.beam({ x: 7.7, y: 7.4, z: 0 }, { x: 11.2, y: -0.3, z: 0 }, 0.06, IRON);
  for (let k = 0; k < 11; k++) {
    const t = k / 11;
    p.add(new THREE.CylinderGeometry(0.42, 0.3, 0.55, 7), k % 3 ? '#6d5144' : '#7f5c49', {
      x: 4.2 + t * 8.9,
      y: 3.6 - t * 4.8,
      z: 0,
      rz: -0.5,
    });
  }
  // The boom that carried the stones away, up over the heaps behind.
  const [root, tip] = [
    { x: -6.0, y: 2.6 },
    { x: -17.5, y: 7.6 },
  ];
  for (const side of [-1, 1]) {
    p.beam({ ...root, z: side * 0.7 }, { ...tip, z: side * 0.55 }, 0.14, WOOD.older);
    p.beam({ x: root.x, y: root.y + 1.3, z: side * 0.7 }, { x: tip.x, y: tip.y + 0.7, z: side * 0.55 }, 0.12, WOOD.old);
    for (let k = 0; k < 8; k++) {
      const [a, b] = [k / 8, (k + 1) / 8];
      const at = (t, up) => ({
        x: root.x + (tip.x - root.x) * t,
        y: root.y + (tip.y - root.y) * t + up * (1.3 - 0.6 * t),
        z: side * (0.7 - 0.15 * t),
      });
      p.beam(at(a, k % 2), at(b, 1 - (k % 2)), 0.07, WOOD.pale);
    }
    p.beam({ x: -5.4, y: 4.3, z: side * 1.8 }, { x: -5.8, y: 8.8, z: side * 0.3 }, 0.18, WOOD.older);
  }
  p.beam({ x: -5.8, y: 8.7, z: 0 }, { x: -15.2, y: 7.2, z: 0 }, 0.05, IRON);
  p.beam({ ...root, y: root.y + 0.1, z: 0 }, { ...tip, y: tip.y + 0.1, z: 0 }, 1.0, '#4a4640', 0.06);
  setDown(group, p, { ...DREDGE, y: lakes.dredge.level - 0.1 }).rotation.set(0.022, DREDGE.ry, -0.012, 'YXZ');
  // A gangplank from the bank would be long gone: it is out of reach, and only the pond's shore is solid there by its depth.
  obstacles.push({ x: DREDGE.x, z: DREDGE.z, halfX: 8.4, halfZ: 3.6, rotation: DREDGE.ry, radius: 0.2, tall: 7 });
  yield 'dredge';
}

// --- The beavers' works, and the hot spring -----------------------------------------------

/** The dam across the mouth of the brook, the lodge out in the pond, and trees gnawed down along its shore. */
export function buildBeavers(group) {
  const { path, dam } = brook;
  const at = path.at(dam);
  const { level } = lakes.beavers;
  const parts = new PartsBuilder();
  const place = new THREE.Matrix4().makeRotationY(Math.atan2(-at.dz, at.dx)).setPosition(at.x, level, at.z);
  const sticks = beaverDam(15, 0.3).applyMatrix4(place);
  // Old sticks, bleached by the sun.
  const { color } = sticks.attributes;
  for (let i = 0; i < color.array.length; i++) color.array[i] = Math.min(0.9, color.array[i] * 1.7 + 0.05);
  parts.parts.push(sticks);
  parts.parts.push(
    beaverLodge().applyMatrix4(new THREE.Matrix4().makeRotationY(-0.6).setPosition(966, level - 0.1, -2700)),
  );
  const random = createRandom(7883);
  for (let k = 0; k < 11; k++) {
    const a = 1.2 + (k / 11) * 4.6;
    const { x, z, rx, rz } = lakes.beavers;
    const [px, pz] = [x + Math.cos(a) * (rx + 7 + random() * 5), z + Math.sin(a) * (rz + 7 + random() * 5)];
    const y = terrainHeight(px, pz);
    if (y < level + 0.05 || path.isNear(px, pz, 9)) continue;
    // A stump gnawed to a point, and beside every other one the pale trunk it was cut from.
    parts
      .add(new THREE.CylinderGeometry(0.14, 0.17, 0.42, 7), '#a59c8a', { x: px, y: y + 0.18, z: pz })
      .add(new THREE.ConeGeometry(0.14, 0.26, 7), '#d3b583', { x: px, y: y + 0.52, z: pz });
    if (k % 2) continue;
    const turn = random() * 6.3;
    const end = { x: px + Math.cos(turn) * 4.4, z: pz + Math.sin(turn) * 4.4 };
    logBetween(
      parts,
      { x: px + Math.cos(turn) * 0.5, y: y + 0.12, z: pz + Math.sin(turn) * 0.5 },
      { ...end, y: Math.max(terrainHeight(end.x, end.z), level) + 0.08 },
      0.11,
      '#c9c4b6',
      '#d3b583',
      6,
    );
  }
  group.add(parts.mesh());
}

const SINTER = ['#d3cdbd', '#bdb5a0', '#9c937b', '#b58a5c'];

/** The hot spring: a round blue pool on a pale terrace, spilling into two smaller ones below it, with steam over all three. */
export function* buildSpring(group, obstacles) {
  const y = terrainHeight(SPRING.x, SPRING.z);
  const random = createRandom(7901);
  const p = new PartsBuilder();
  const n = 20;
  const pool = (x, z, r, h, tone) => {
    // Ragged round the outside, and evener in towards the water.
    const bays = Array.from({ length: n }, () => random() - 0.5);
    const ring = (radius, height, wave) =>
      Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2;
        const w = radius * (1 + 0.1 * Math.sin(a * 2 + x * 3) + wave * bays[k]);
        return [x + Math.cos(a) * w, height + (wave > 0.2 ? bays[(k + 5) % n] * 0.05 : 0), z + Math.sin(a) * w * 0.88];
      });
    const rings = [
      ring(r * 2.2, -0.35, 0.5),
      ring(r * 1.62, h * 0.35, 0.34),
      ring(r * 1.3, h * 0.8, 0.22),
      ring(r * 1.1, h, 0.1),
      ring(r, h - 0.03, 0.06),
      ring(r * 0.93, h - 0.16, 0.05),
    ];
    const colors = [SINTER[2], SINTER[1], SINTER[0], SINTER[0], SINTER[3]];
    const band = (inner, outer, color) => {
      const points = [];
      for (let k = 0; k < n; k++) {
        const [a, b, c, d] = [outer[k], outer[(k + 1) % n], inner[k], inner[(k + 1) % n]];
        points.push(...a, ...c, ...b, ...b, ...c, ...d);
      }
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      shape.computeVertexNormals();
      p.add(shape, color);
    };
    for (let i = 0; i < rings.length - 1; i++) band(rings[i + 1], rings[i], colors[i]);
    // Its water: a deep blue eye, paler to the edge.
    const y = h - 0.1;
    band(ring(r * 0.62, y, 0.06), ring(r * 0.97, y, 0.05), tone[1]);
    band(ring(r * 0.34, y, 0.05), ring(r * 0.62, y, 0.06), tone[2]);
    band(ring(0.001, y, 0), ring(r * 0.34, y, 0.05), tone[0]);
  };
  pool(0, 0, 3.0, 0.42, ['#2c7488', '#6fb3b0', '#4696a0']);
  pool(-4.9, 2.6, 1.8, 0.32, ['#4a96a0', '#8dc0b4', '#69aca9']);
  pool(-3.0, 6.1, 1.4, 0.27, ['#5fa3a3', '#9cc7b6', '#7cb5ad']);
  setDown(group, p, { ...SPRING, y });
  yield 'spring';
  const steam = [
    createSmoke(group, new THREE.Vector3(SPRING.x, y + 0.8, SPRING.z), {
      count: 9,
      rate: 0.055,
      rise: 6.5,
      size: 0.75,
    }),
    createSmoke(group, new THREE.Vector3(SPRING.x - 4, y + 0.5, SPRING.z + 3.4), {
      count: 5,
      rate: 0.07,
      rise: 4,
      size: 0.5,
    }),
  ];
  for (const one of steam) {
    one.puffs.material.setValues({ color: '#f1f3f0', emissive: '#7f8583', opacity: 0.2, flatShading: false });
    one.update(0);
  }
  obstacles.push({ ...SPRING, radius: 4.2 }, { x: SPRING.x - 4.2, z: SPRING.z + 3.8, radius: 3.3 });
  let time = 0;
  return {
    update(dt) {
      time += dt;
      steam.forEach((one, k) => one.update(time + k * 3));
    },
  };
}
