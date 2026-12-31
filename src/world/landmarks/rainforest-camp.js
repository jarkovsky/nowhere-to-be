// What people have left in the rainforest, or are at: a camp for those who study it, with its hut on
// stilts under a roof of palm thatch, its table and a lamp that is lit at night; a bridge of rope and planks high over the loop from one giant
// to another; an old lorry that the forest has grown through; and a canoe drawn up by the ford.
import * as THREE from 'three';
import { clamp, createRandom, damp, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { PartsBuilder, flatMaterial, localFrame, profile } from '../build.js';
import { rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { Craft, mossyBark, toneOf } from './rainforest-craft.js';
import { softDisc } from './rainforest-falls.js';

const WOOD = ['#8a6f4c', '#7d6343', '#94794f'];
const ROPE = '#a89468';
/** Bamboo, split and dried, and round poles with their bark off. */
const BAMBOO = ['#c0a566', '#a98c50', '#cdb67c'];
const pole = (out, x, y, z, normal) =>
  mossyBark(out, x, y, z, normal[1], { bark: '#9a7c55', furrow: '#6d5438', moss: 0.12 });

/** The rope bridge crosses the loop here, from a giant `reach` metres to one side to another as far to the other. */
const ROPES = { s: 452, reach: 13.5, high: 13.2 };
/** The old lorry, off to the left of the muddy track. */
const LORRY = { s: 128, side: -10.5 };

/** Where the camp's middle is, and which way it faces: to the loop. */
export function campSpot(land) {
  const { x, z, s } = land.camp;
  const on = land.ways[1].path.at(s);
  return { x, z, rotation: Math.atan2(on.x - x, on.z - z) };
}

/** Where the two giants the rope bridge hangs from stand. */
export const ropeTrees = land => [-1, 1].map(side => land.ways[1].path.offset(ROPES.s, side * ROPES.reach));

export function lorrySpot(land) {
  const { path } = land.ways[4];
  const p = path.offset(LORRY.s, LORRY.side);
  const on = path.at(LORRY.s);
  return { x: p.x, z: p.z, rotation: Math.atan2(-on.dx, -on.dz) - 0.55 };
}

/** Where the canoe lies, half out of the water a little way up the river from the ford. */
export function canoeSpot(land) {
  const { river, ford, riverLevel } = land;
  const s = ford.s - 17;
  const on = river.at(s);
  let out = 4;
  while (out < 30 && terrainHeight(river.offset(s, out).x, river.offset(s, out).z) < riverLevel + 0.12) out += 0.25;
  const p = river.offset(s, out);
  return { x: p.x, z: p.z, rotation: Math.atan2(p.x - on.x, p.z - on.z) + 0.45 };
}

export function* campSlices(kit) {
  yield* kit.stand('camp', (group, obstacles) => camp(group, obstacles, campSpot(kit.land)), { sight: 300 });
  yield* kit.stand('rope-bridge', group => ropeBridge(group, kit.land), { sight: 330 });
  yield* kit.stand('old-lorry', (group, obstacles) => oldLorry(group, obstacles, lorrySpot(kit.land)), { sight: 200 });
  yield* kit.stand('canoe', (group, obstacles) => canoe(group, obstacles, canoeSpot(kit.land)), { sight: 200 });
}

/**
 * One slope of a thatched roof, over the quarter from `eaves` (two points, its lower edge) up to `ridge` (two
 * points): palm leaves in courses, each lying over the one below it with its tips hanging out ragged, a hand
 * thick at the eaves. `up` is the way out of the slope.
 */
function thatch(craft, eaves, ridge, up, random, { courses = 6, step = 0.24, thick = 0.2 } = {}) {
  const long = Math.hypot(...eaves[0].map((value, k) => value - eaves[1][k]));
  const count = Math.round(long / step);
  const tall = Math.hypot(...eaves[0].map((value, k) => value - ridge[0][k]));
  const at = (across, high, lift) =>
    [0, 1, 2].map(
      k => lerp(lerp(eaves[0][k], eaves[1][k], across), lerp(ridge[0][k], ridge[1][k], across), high) + up[k] * lift,
    );
  const [pale, straw, old, dark] = ['#d9c083', '#b99a5c', '#97845c', '#4d3d25'].map(toneOf);
  const flat = [ridge[0], eaves[0], eaves[1]];
  const wound = new THREE.Vector3()
    .fromArray(flat[1])
    .sub(new THREE.Vector3(...flat[0]))
    .cross(new THREE.Vector3(...flat[2]).sub(new THREE.Vector3(...flat[0])));
  const turned = wound.dot(new THREE.Vector3(...up)) < 0;
  const put = (p, q, r, normal, tones) =>
    turned ? craft.tri([p, r, q], normal, [tones[0], tones[2], tones[1]]) : craft.tri([p, q, r], normal, tones);
  for (let course = 0; course < courses; course++) {
    const [low, high] = [course / courses, Math.min(1, (course + 1.5) / courses)];
    let last = null;
    for (let k = 0; k <= count; k++) {
      const across = k / count;
      const jag = (k % 2 ? 0.09 : -0.02) + random() * 0.13;
      const lift = thick * (0.75 + random() * 0.5);
      const own = straw
        .clone()
        .lerp(random() < 0.5 ? pale : old, random() * 0.8)
        .multiplyScalar(0.9 + valueNoise(across * 9, course, 8353) * 0.25);
      const edge = at(across, low - jag / tall, lift);
      // The tips bend down over the edge.
      edge[1] -= 0.05 + jag * 0.25;
      const under = at(across, low - (jag * 0.6) / tall, course ? lift * 0.35 : -0.03);
      const now = { top: at(across, high, 0.03), edge, under, own, deep: own.clone().lerp(dark, 0.55) };
      if (last) {
        const lean = (random() - 0.5) * 0.35;
        const normal = [
          up[0] + (lean * (eaves[1][0] - eaves[0][0])) / long,
          up[1],
          up[2] + (lean * (eaves[1][2] - eaves[0][2])) / long,
        ];
        const size = Math.hypot(...normal);
        const facing = normal.map(value => value / size);
        put(last.top, last.edge, now.edge, facing, [last.deep, last.own, now.own]);
        put(last.top, now.edge, now.top, facing, [last.deep, now.own, now.deep]);
        // The thickness of it, in its own shade.
        const out = [up[0] * 0.9, 0.05, up[2] * 0.9];
        put(last.edge, last.under, now.edge, out, [last.own, dark, now.own]);
        put(now.edge, last.under, now.under, out, [now.own, dark, dark]);
      }
      last = now;
    }
  }
  // Its underside, seen from below, with the rafters dark on it.
  const [a, b, c, d] = [at(0, 0, -0.03), at(1, 0, -0.03), at(1, 1, -0.03), at(0, 1, -0.03)];
  const down = up.map(value => -value);
  const shade = toneOf('#6e5836');
  if (turned) {
    craft.tri([a, b, c], down, shade);
    craft.tri([a, c, d], down, shade);
  } else {
    craft.tri([a, c, b], down, shade);
    craft.tri([a, d, c], down, shade);
  }
}

/**
 * A gabled roof of thatch about (x, z), its ridge along x: `half` is how far it reaches along and across, `eave` and
 * `top` how high its edge and its ridge are. Bundles of leaves are folded over the ridge and pegged down with poles.
 */
function thatchedRoof(craft, { x, z, half, eave, top }, random, options) {
  const [along, across] = half;
  const slope = Math.hypot(across, top - eave);
  for (const side of [-1, 1]) {
    const up = [0, across / slope, (side * (top - eave)) / slope];
    thatch(
      craft,
      [-1, 1].map(end => [x + end * along, eave, z + side * across]),
      [-1, 1].map(end => [x + end * along * 0.96, top, z]),
      up,
      random,
      options,
    );
    // The poles it is tied to, showing at its ends.
    for (const end of [-1, 1])
      craft.tube(
        [
          [x + end * (along - 0.12), eave - 0.12, z + side * (across + 0.12), 0.055],
          [x + end * (along * 0.96 - 0.1), top + 0.02, z, 0.05],
          [x + end * (along * 0.96 - 0.1), top + 0.48, z - side * 0.4, 0.035],
        ],
        5,
        pole,
      );
  }
  const count = Math.round((along * 2) / 0.3);
  for (let k = 0; k < count; k++) {
    const px = x + lerp(-along * 0.95, along * 0.95, (k + 0.5) / count);
    const own = toneOf(k % 3 ? '#c7aa69' : '#a58c5b')
      .clone()
      .multiplyScalar(0.9 + random() * 0.2);
    for (const side of [-1, 1]) {
      const low = 0.42 + random() * 0.22;
      const spot = (dx, t, lift) => [px + dx, lerp(top, eave, t) + lift, z + side * across * t];
      const t = low / slope;
      const [p, q, r, m] = [spot(-0.17, 0, 0.24), spot(0.17, 0, 0.24), spot(0.04, t * 1.25, 0.16), spot(-0.2, t, 0.18)];
      const e = spot(0.2, t, 0.18);
      const facing = [0, 0.75, side * 0.66];
      for (const [i, j, l] of [
        [p, m, r],
        [p, r, q],
        [q, r, e],
      ])
        craft.tri(side > 0 ? [i, j, l] : [i, l, j], facing, own);
    }
  }
}

function* camp(group, obstacles, { x, z, rotation }) {
  const random = createRandom(8311);
  const to = localFrame(x, z, rotation);
  const base = terrainHeight(x, z);
  const ground = (lx, lz) => {
    const p = to(lx, lz);
    return terrainHeight(p.x, p.z) - base;
  };
  group.position.set(x, base, z);
  group.rotation.y = rotation;
  const parts = new PartsBuilder({ bevel: 0.05 });
  const solid = (lx, lz, halfX, halfZ, turn = 0) =>
    obstacles.push({ ...to(lx, lz), halfX, halfZ, rotation: rotation + turn, radius: 0 });

  const craft = new Craft();
  /** A pole from one point to another, `r` thick. */
  const stick = (from, end, r = 0.06, sides = 6, color = pole) =>
    craft.tube(
      [
        [...from, r],
        [...from.map((value, k) => lerp(value, end[k], 0.5) + (random() - 0.5) * r * 0.4), r * 0.96],
        [...end, r * 0.9],
      ],
      sides,
      color,
    );

  // The hut: a floor of split bamboo on stilts, off the wet ground, a room at its back with walls to the waist and
  // blinds over them, a veranda in front with a hammock slung across it, and a deep roof of thatch over it all.
  const [tx, tz] = [-3.6, -5.2];
  const deck = ground(tx, tz) + 1.15;
  const eave = deck + 2.05;
  for (let k = 0; k < 19; k++)
    parts.box(5.3 + random() * 0.12, 0.08, 0.27, BAMBOO[k % 3], { x: tx, y: deck, z: tz - 2.72 + k * 0.3 });
  for (const sx of [-2.35, 0, 2.35]) {
    stick([tx + sx, deck - 0.12, tz - 2.85], [tx + sx, deck - 0.12, tz + 2.85], 0.085);
    for (const sz of [-2.5, 0.35, 2.5]) {
      const tall = sx === 0 && sz > 0 ? deck : eave + 0.1;
      stick([tx + sx, ground(tx + sx, tz + sz) - 0.4, tz + sz], [tx + sx, tall, tz + sz], 0.105, 7);
    }
  }
  for (const sz of [-2.5, 0.35, 2.5]) stick([tx - 2.7, eave + 0.02, tz + sz], [tx + 2.7, eave + 0.02, tz + sz], 0.075);
  stick([tx - 2.35, deck - 0.6, tz - 2.5], [tx - 2.35, ground(tx, tz) + 0.05, tz + 0.35], 0.05);
  stick([tx + 2.35, deck - 0.1, tz - 2.5], [tx + 2.35, ground(tx, tz) + 0.05, tz + 0.35], 0.05);
  yield 'rainforest-camp';
  thatchedRoof(craft, { x: tx, z: tz, half: [3.35, 3.75], eave: eave - 0.12, top: eave + 2.25 }, random);
  yield 'rainforest-camp';
  // Its walls, of canes side by side.
  const canes = (from, to, tall) => {
    const count = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.17);
    for (let k = 0; k <= count; k++) {
      const [px, pz] = [0, 1].map(c => lerp(from[c], to[c], k / count));
      parts.box(0.13, tall + (random() - 0.5) * 0.06, 0.13, BAMBOO[(k * 5 + (k >> 2)) % 3], {
        x: tx + px,
        y: deck + tall / 2,
        z: tz + pz,
      });
    }
    for (const h of [0.12, tall - 0.12])
      stick([tx + from[0], deck + h, tz + from[1]], [tx + to[0], deck + h, tz + to[1]], 0.04, 5);
  };
  canes([-2.35, -2.5], [2.35, -2.5], 1.95);
  yield 'rainforest-camp';
  canes([-2.35, -2.5], [-2.35, 0.35], 1.05);
  canes([2.35, -2.5], [2.35, 0.35], 1.05);
  yield 'rainforest-camp';
  canes([-2.35, 0.35], [-0.75, 0.35], 1.05);
  canes([0.75, 0.35], [2.35, 0.35], 1.05);
  // The gable ends, closed with plaited leaves.
  for (const side of [-1, 1]) {
    const px = tx + side * 2.55;
    for (let k = 0; k < 6; k++) {
      const [low, high] = [k / 6, (k + 1.15) / 6];
      const spot = (t, s) => [px + side * 0.03 * k, eave + t * 1.95, tz + s * 2.75 * (1 - t)];
      const tone = toneOf(k % 2 ? '#a48a58' : '#b99d66');
      const [p, q, r, m] = [spot(low, -1), spot(low, 1), spot(high, 1), spot(high, -1)];
      for (const three of [
        [p, q, r],
        [p, r, m],
      ])
        craft.tri(side < 0 ? three : [three[0], three[2], three[1]], [side, 0.1, 0], tone);
    }
  }
  // A blind half let down at the front of the room, and a cloth hung to dry on the rail.
  parts.box(1.5, 0.62, 0.05, '#c8b179', { x: tx + 1.55, y: eave - 0.36, z: tz + 0.42 });
  craft.tube(
    [
      [tx + 0.8, eave - 0.7, tz + 0.44, 0.06],
      [tx + 2.3, eave - 0.7, tz + 0.44, 0.06],
    ],
    6,
    '#a98c50',
  );
  for (const side of [-1, 1]) {
    stick([tx + side * 2.35, deck + 0.85, tz + 0.35], [tx + side * 2.35, deck + 0.85, tz + 2.5], 0.045, 5);
    stick([tx + side * 2.35, deck + 0.45, tz + 0.35], [tx + side * 2.35, deck + 0.45, tz + 2.5], 0.035, 5);
    stick([tx + side * 2.35, deck + 0.85, tz + 2.5], [tx + side * 0.62, deck + 0.85, tz + 2.5], 0.045, 5);
    stick([tx + side * 0.62, deck - 0.05, tz + 2.5], [tx + side * 0.62, deck + 0.95, tz + 2.5], 0.05, 6);
  }
  parts.box(0.8, 0.62, 0.05, '#b8553a', { x: tx + 1.45, y: deck + 0.6, z: tz + 2.56, rz: 0.02 });
  parts.box(0.8, 0.1, 0.07, '#e6d3a6', { x: tx + 1.45, y: deck + 0.4, z: tz + 2.565, rz: 0.02 });
  // A ladder of steps up to it.
  const step = ground(tx, tz + 3);
  for (const side of [-0.48, 0.48])
    stick([tx + side, step - 0.15, tz + 3.35], [tx + side, deck + 0.05, tz + 2.62], 0.055);
  for (let k = 0; k < 4; k++) {
    const t = (k + 0.7) / 4.4;
    parts.box(1.02, 0.07, 0.26, WOOD[k % 3], { x: tx, y: lerp(step, deck, t), z: tz + lerp(3.32, 2.66, t) });
  }
  // The hammock, from post to post across the veranda.
  const slung = (t, across) => {
    const drop = 4 * t * (1 - t);
    const wide = 0.42 * Math.sin(Math.PI * clamp(t, 0.06, 0.94)) ** 0.6;
    return [
      tx + lerp(-2.25, 2.25, t),
      deck + 1.45 - drop * 0.95 + Math.abs(across) ** 2 * 0.3 * drop,
      tz + 1.45 + across * wide,
    ];
  };
  for (let k = 0; k < 12; k++)
    for (let c = 0; c < 4; c++) {
      const [s0, s1] = [(c - 2) / 2, (c - 1) / 2];
      const [t0, t1] = [k / 12, (k + 1) / 12];
      const tone = toneOf(['#e0cfa2', '#c4663f', '#e0cfa2', '#4f8088'][(c + (k > 1 && k < 10 ? 0 : 2)) % 4]);
      const [p, q, r, m] = [slung(t0, s0), slung(t0, s1), slung(t1, s0), slung(t1, s1)];
      craft.leaf([p, q, r], [0, 0.9, 0.4], tone);
      craft.leaf([q, m, r], [0, 0.9, 0.4], tone);
    }
  // A bed at the back of the room under a net, a shelf, a hat on the wall.
  parts.box(1.9, 0.14, 0.9, '#e4dcc4', { x: tx - 1.2, y: deck + 0.5, z: tz - 1.9 });
  parts.box(1.2, 0.06, 0.94, '#6d8f7c', { x: tx - 0.9, y: deck + 0.6, z: tz - 1.9 });
  parts.box(0.36, 0.14, 0.6, '#f2ecdb', { x: tx - 1.9, y: deck + 0.64, z: tz - 1.9 });
  for (const sx of [-2.05, -0.35]) parts.box(0.09, 0.45, 0.8, WOOD[1], { x: tx + sx, y: deck + 0.25, z: tz - 1.9 });
  parts.box(1.5, 0.05, 0.3, WOOD[0], { x: tx + 1.35, y: deck + 1.3, z: tz - 2.3 });
  for (const [bx, tall, color] of [
    [0.85, 0.24, '#a8553a'],
    [1.02, 0.3, '#3f6b70'],
    [1.17, 0.22, '#c9a650'],
    [1.34, 0.27, '#75824e'],
    [1.75, 0.2, '#d9d2bd'],
  ])
    parts.box(0.11, tall, 0.2, color, { x: tx + bx, y: deck + 1.32 + tall / 2, z: tz - 2.3 });
  solid(tx, tz, 2.9, 3.1);

  // The table with what they are looking at on it: jars, a book, a press for leaves; and a stool.
  const [bx, bz] = [3.6, -2.4];
  const top = ground(bx, bz) + 0.92;
  parts.box(2.5, 0.08, 1.15, WOOD[2], { x: bx, y: top, z: bz });
  for (const sx of [-1.1, 1.1])
    for (const sz of [-0.45, 0.45]) parts.box(0.09, 0.95, 0.09, WOOD[1], { x: bx + sx, y: top - 0.47, z: bz + sz });
  parts.box(0.5, 0.05, 0.36, '#ece4cd', { x: bx - 0.1, y: top + 0.07, z: bz + 0.2, ry: 0.2 });
  parts.box(0.36, 0.3, 0.4, WOOD[0], { x: bx - 0.85, y: top + 0.19, z: bz });
  for (const [jx, color] of [
    [0.35, '#8fb39b'],
    [0.56, '#a9c08a'],
    [0.77, '#87a9ad'],
  ])
    parts.add(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 7), color, { x: bx + jx, y: top + 0.16, z: bz - 0.25 });
  parts.add(new THREE.CylinderGeometry(0.26, 0.22, 0.5, 8), WOOD[0], {
    x: bx - 0.2,
    y: ground(bx, bz + 1.3) + 0.25,
    z: bz + 1.25,
  });
  solid(bx, bz, 1.3, 0.7);
  // A small roof of thatch of its own over the table, on four poles at its corners.
  for (const sx of [-1.18, 1.12])
    for (const sz of [-0.58, 0.58]) {
      stick([bx + sx, ground(bx, bz) - 0.4, bz + sz], [bx + sx, top + 1.5, bz + sz * 1.15], 0.06, 6);
      if (sx < 0) stick([bx - 1.6, top + 1.46, bz + sz * 1.15], [bx + 1.35, top + 1.46, bz + sz * 1.15], 0.05, 5);
    }
  thatchedRoof(craft, { x: bx - 0.18, z: bz, half: [1.75, 1.5], eave: top + 1.3, top: top + 2.25 }, random, {
    courses: 4,
    thick: 0.15,
    step: 0.21,
  });
  // Boxes of stores under a cloth, a rucksack leaning on them, and a drum of water.
  const [sx, sz] = [6, -5.4];
  const floor = ground(sx, sz);
  parts.box(1.3, 0.8, 0.9, '#8d7a55', { x: sx, y: floor + 0.4, z: sz });
  parts.box(1, 0.65, 0.8, '#7c8a68', { x: sx + 0.1, y: floor + 1.12, z: sz, ry: 0.15 });
  parts.box(0.9, 0.75, 0.8, '#97835b', { x: sx + 1.2, y: floor + 0.37, z: sz + 0.1, ry: -0.2 });
  yield 'rainforest-camp';
  parts.add(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 10), '#5f7f86', { x: sx - 1.25, y: floor + 0.45, z: sz });
  for (const [cx, h, wide, front] of [
    [0, 0.4, 1.3, 0.46],
    [1.2, 0.37, 0.9, 0.52],
  ])
    for (const rail of [-0.28, 0, 0.28])
      parts.box(wide + 0.04, 0.05, 0.03, WOOD[1], {
        x: sx + cx,
        y: floor + h + rail,
        z: sz + front,
        ry: cx ? -0.2 : 0,
      });
  const cloth = color => (out, px, py) =>
    out.copy(toneOf(color)).multiplyScalar(0.8 + 0.3 * smoothstep(py - floor, 0, 0.8));
  craft.egg([sx + 0.2, floor + 0.42, sz + 0.74], [0.31, 0.46, 0.22], cloth('#b8623a'), {
    turn: [-0.18, 0, 0],
    lumps: 0.1,
  });
  craft.egg([sx + 0.2, floor + 0.34, sz + 0.94], [0.2, 0.2, 0.12], cloth('#9c4d2c'), { turn: [-0.18, 0, 0] });
  craft.egg([sx + 0.2, floor + 0.82, sz + 0.68], [0.27, 0.13, 0.2], cloth('#8f452a'), { turn: [-0.18, 0, 0] });
  craft.tube(
    [
      [sx - 0.24, floor + 0.96, sz + 0.6, 0.1],
      [sx + 0.64, floor + 0.98, sz + 0.62, 0.1],
    ],
    7,
    '#5f7f86',
  );
  solid(sx, sz, 1.9, 0.9);
  // The place for a fire, out in front, cold now, with logs to sit on.
  const [fx, fz] = [1.6, 3.2];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const [px, pz] = [fx + Math.cos(a) * 0.62, fz + Math.sin(a) * 0.62];
    parts.add(new THREE.IcosahedronGeometry(0.2 + random() * 0.07, 0), '#83807a', {
      x: px,
      y: ground(px, pz) + 0.08,
      z: pz,
      ry: k,
    });
  }
  const hearth = ground(fx, fz);
  for (const turn of [0.4, 1.7, 2.7]) {
    const [dx, dz] = [Math.sin(turn) * 0.45, Math.cos(turn) * 0.45];
    stick([fx - dx, hearth + 0.06, fz - dz], [fx + dx, hearth + 0.2, fz + dz], 0.06, 6, '#3a332c');
  }
  // A kettle hung over it from three sticks.
  for (const turn of [0.2, 2.3, 4.4])
    stick(
      [fx + Math.sin(turn) * 0.6, hearth - 0.05, fz + Math.cos(turn) * 0.6],
      [fx - Math.sin(turn) * 0.06, hearth + 1.35, fz - Math.cos(turn) * 0.06],
      0.032,
      5,
    );
  stick([fx, hearth + 1.3, fz], [fx, hearth + 0.72, fz], 0.012, 4, '#2f2b26');
  craft.egg([fx, hearth + 0.58, fz], [0.17, 0.15, 0.17], '#4d4f50', { detail: 1 });

  // The lamp on its pole at the corner of the table: its glass glows at dusk, and light lies on the ground round it.
  const post = [bx + 1.55, bz - 0.7];
  const foot = ground(...post);
  parts.box(0.1, 3.1, 0.1, WOOD[1], { x: post[0], y: foot + 1.5, z: post[1] });
  parts.box(0.75, 0.08, 0.08, WOOD[1], { x: post[0] + 0.32, y: foot + 2.98, z: post[1] });
  const lampAt = [post[0] + 0.62, foot + 2.62, post[1]];
  parts.add(new THREE.CylinderGeometry(0.05, 0.19, 0.12, 8), '#4d4a43', {
    x: lampAt[0],
    y: lampAt[1] + 0.24,
    z: lampAt[2],
  });
  parts.add(new THREE.CylinderGeometry(0.15, 0.17, 0.08, 8), '#4d4a43', {
    x: lampAt[0],
    y: lampAt[1] - 0.2,
    z: lampAt[2],
  });
  yield 'rainforest-camp';
  group.add(yield* whole(craft, parts));
  const { glass, glow, light } = lamp(group, lampAt, ground);

  let lit = 0;
  return {
    update(dt, night) {
      lit = damp(lit, night > 0.25 ? 1 : 0, 1.5, dt);
      light(lit);
      glow.visible = lit > 0.01;
      glass.visible = true;
    },
  };
}

/** What was built of plain parts and what was crafted, as one mesh, the plain parts lit as flat as they are. */
function* whole(craft, parts) {
  const plain = yield* parts.geometrySlices();
  if (!plain.attributes.normal) plain.computeVertexNormals();
  yield* craft.takeSlices(plain, new THREE.Matrix4());
  const mesh = new THREE.Mesh(yield* craft.geometrySlices(), rockMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A lamp's glass at `at`, and the soft light it throws on the ground, which lies as `ground(x, z)` says, both brighter as `light(lit)` goes to 1. */
function lamp(group, at, ground) {
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.32, 8), new THREE.MeshBasicMaterial());
  glass.position.set(...at);
  group.add(glass);
  const material = new THREE.MeshBasicMaterial({
    color: '#ffb45e',
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  // Laid over the ground ring by ring.
  const positions = [];
  const colors = [];
  const [rings, sides] = [7, 18];
  const corner = (ring, k) => {
    const [r, a] = [(ring / rings) * 11, (k / sides) * Math.PI * 2];
    const [px, pz] = [at[0] + Math.sin(a) * r, at[2] + Math.cos(a) * r];
    positions.push(px, ground(px, pz) + 0.1, pz);
    colors.push(1, 1, 1, 0.6 * (1 - ring / rings) ** 1.7);
  };
  for (let ring = 0; ring < rings; ring++) {
    for (let k = 0; k < sides; k++) {
      for (const [out, turn] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ])
        corner(ring + out, k + turn);
    }
  }
  const pool = new THREE.BufferGeometry();
  pool.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  pool.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const glow = new THREE.Mesh(pool, material);
  // A halo round the glass, that shows from the way.
  const halo = new THREE.Mesh(softDisc(12, 0.9), material);
  halo.position.copy(glass.position);
  halo.scale.setScalar(2.4);
  group.add(glow, halo);
  const [cold, warm] = [new THREE.Color('#d8d3bd'), new THREE.Color('#ffdf9a')];
  return {
    glass,
    glow,
    light(lit) {
      glass.material.color.lerpColors(cold, warm, lit);
      material.opacity = 0.9 * lit;
      halo.visible = lit > 0.01;
    },
  };
}

/** Planks on ropes, sagging a little, from a platform round one giant's trunk to one round the other's, high over the loop. */
function* ropeBridge(group, land) {
  const [a, b] = ropeTrees(land);
  const level = land.levelOn(land.ways[1], ROPES.s) + ROPES.high;
  group.position.set((a.x + b.x) / 2, level, (a.z + b.z) / 2);
  const turn = Math.atan2(b.x - a.x, b.z - a.z);
  group.rotation.y = turn;
  const random = createRandom(8317);
  const parts = new PartsBuilder();
  const half = ROPES.reach;
  const inner = half - 3.4;
  const sag = t => -1.35 * (1 - (2 * t - 1) ** 2);
  const across = 0.75;
  const count = 34;
  for (let k = 0; k < count; k++) {
    if (k === 9 || k === 22) continue;
    const t = (k + 0.5) / count;
    const slope = Math.atan((-1.35 * 4 * (1 - 2 * t)) / (inner * 2));
    parts.box(1.45 + random() * 0.25, 0.09, 0.42, WOOD[k % 3], {
      x: (random() - 0.5) * 0.08,
      y: sag(t),
      z: lerp(-inner, inner, t),
      rx: -slope,
      rz: (random() - 0.5) * 0.05,
    });
  }
  yield 'rope-bridge';
  const spans = 14;
  for (const side of [-1, 1]) {
    for (let k = 0; k < spans; k++) {
      const [t0, t1] = [k / spans, (k + 1) / spans];
      const [z0, z1] = [t0, t1].map(t => lerp(-inner, inner, t));
      for (const [up, thick] of [
        [-0.06, 0.09],
        [1.15, 0.08],
      ])
        parts.beam(
          { x: side * across, y: sag(t0) + up, z: z0 },
          { x: side * across * (up > 1 ? 1.12 : 1), y: sag(t1) + up, z: z1 },
          thick,
          ROPE,
        );
      parts.beam(
        { x: side * across, y: sag(t0), z: z0 },
        { x: side * across * 1.12, y: sag(t0) + 1.15, z: z0 },
        0.045,
        ROPE,
      );
      if (k % 2)
        parts.beam(
          { x: side * across, y: sag(t0), z: z0 },
          { x: side * across * 1.12, y: sag(t1) + 1.15, z: z1 },
          0.035,
          ROPE,
        );
    }
  }
  yield 'rope-bridge';
  // The platforms, on struts from the trunks, with a rail round, and the ropes that hold the bridge up.
  for (const end of [-1, 1]) {
    const z = end * half;
    for (let k = -4; k <= 4; k++) parts.box(6.2, 0.12, 0.62, WOOD[(k + 9) % 3], { x: 0, y: 0, z: z + k * 0.68 });
    for (const sx of [-2.8, 0, 2.8])
      for (const sz of [-1, 1]) {
        parts.beam({ x: sx * 0.35, y: -3, z: z + sz * 0.7 }, { x: sx, y: -0.05, z: z + sz * 2.7 }, 0.2, WOOD[1]);
        if (sx !== 0 || sz === end) parts.box(0.12, 1.2, 0.12, WOOD[1], { x: sx, y: 0.6, z: z + sz * 2.8 });
      }
    for (const sx of [-2.8, 2.8]) parts.box(0.08, 0.08, 5.6, ROPE, { x: sx, y: 1.15, z });
    parts.box(5.6, 0.08, 0.08, ROPE, { x: 0, y: 1.15, z: z + end * 2.8 });
    // A lantern on the corner, and a rope ladder rolled up out of reach.
    for (const side of [-1, 1])
      parts.beam(
        { x: side * across, y: 1.15, z: end * inner },
        { x: side * 0.9, y: 2.6, z: z - end * 1.3 },
        0.08,
        ROPE,
      );
    parts.add(new THREE.CylinderGeometry(0.32, 0.32, 1.1, 7), ROPE, {
      x: 2.3,
      y: -0.35,
      z: z + end * 1.4,
      rz: Math.PI / 2,
    });
  }
  group.add(yield* parts.meshSlices());
}

const RUST = ['#8d5434', '#7c4a30', '#99603b'];
const PAINT = ['#6f8b80', '#668075'];

/** A lorry left here long ago: sunk to its axles and canted over, rust showing through its paint, a tree through its bed. */
function* oldLorry(group, obstacles, { x, z, rotation }) {
  const random = createRandom(8329);
  const base = terrainHeight(x, z);
  group.position.set(x, base - 0.25, z);
  group.rotation.set(0.03, rotation, 0.085, 'YXZ');
  const parts = new PartsBuilder({ bevel: 0.09 });
  const worn = () => (random() < 0.42 ? RUST[Math.floor(random() * 3)] : PAINT[Math.floor(random() * 2)]);
  // Its frame, its bonnet with the grille between round wings, and its cab with a split screen gone dark.
  parts.box(0.9, 0.24, 6.8, RUST[1], { x: 0, y: 0.72, z: -0.3 });
  parts.box(1.15, 0.85, 1.75, PAINT[0], { x: 0, y: 1.3, z: 2.55 });
  parts.box(1.2, 0.2, 1.7, RUST[2], { x: 0.05, y: 1.76, z: 2.5, rz: -0.05 });
  parts.box(1, 0.75, 0.12, '#4b3a2d', { x: 0, y: 1.28, z: 3.45 });
  for (let k = -3; k <= 3; k++) parts.box(0.06, 0.72, 0.08, RUST[0], { x: k * 0.14, y: 1.28, z: 3.52 });
  for (const side of [-1, 1]) {
    parts.add(profile(wing(), 0.52), side > 0 ? PAINT[1] : RUST[2], { x: side * 0.84, y: 0.62, z: 2.55 });
    parts.add(new THREE.CylinderGeometry(0.17, 0.12, 0.2, 9), '#8f8f86', {
      x: side * 0.72,
      y: 1.4,
      z: 3.3,
      rx: Math.PI / 2,
    });
    parts.box(0.09, 0.95, 1.2, worn(), { x: side * 0.98, y: 1.5, z: 1 });
    parts.box(0.4, 0.1, 1.3, RUST[0], { x: side * 1.05, y: 0.7, z: 1 });
  }
  parts.box(1.95, 0.9, 0.1, PAINT[1], { x: 0, y: 1.5, z: 1.65 });
  parts.box(1.95, 1.9, 0.12, PAINT[0], { x: 0, y: 1.9, z: 0.35 });
  parts.box(2.05, 0.16, 1.55, RUST[2], { x: 0, y: 2.84, z: 0.95 });
  for (const px of [-0.95, 0, 0.95])
    parts.box(0.1, 0.95, 0.1, px ? PAINT[1] : RUST[1], { x: px, y: 2.35, z: 1.62, rx: -0.12 });
  parts.box(1.8, 0.5, 0.6, '#4f4234', { x: 0, y: 1.25, z: 0.75 });
  parts.add(new THREE.TorusGeometry(0.24, 0.03, 4, 10), '#2f2b26', { x: -0.45, y: 1.85, z: 1.3, rx: -0.6 });
  // Its bed: planks half gone, one side of it fallen down.
  for (let k = 0; k < 7; k++)
    if (k !== 2 && k !== 5) parts.box(0.3, 0.09, 3.6, WOOD[k % 3], { x: -0.96 + k * 0.32, y: 0.98, z: -1.7 });
  for (const h of [1.25, 1.55]) parts.box(0.07, 0.24, 3.6, WOOD[h > 1.4 ? 0 : 2], { x: -1.12, y: h, z: -1.7 });
  parts.box(0.07, 0.5, 3.5, WOOD[1], { x: 1.45, y: 0.72, z: -1.7, rz: 1.15 });
  for (const h of [1.25, 1.55]) parts.box(2.2, 0.24, 0.07, WOOD[1], { x: 0, y: h, z: 0.05 });
  // Its wheels, down in the ground, one at the back lying beside it.
  const wheel = (px, py, pz, rx = 0, rz = Math.PI / 2) => {
    parts.add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12), '#37332d', { x: px, y: py, z: pz, rx, rz });
    parts.add(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 8), RUST[0], { x: px, y: py, z: pz, rx, rz });
  };
  wheel(-0.88, 0.42, 2.55);
  wheel(0.88, 0.42, 2.55);
  wheel(-0.95, 0.42, -2.2);
  wheel(2.05, 0.35, -1.4, 0.15, 0.1);
  yield 'lorry';
  // Moss on all that lies flat, hanging over its edges, creepers over the bonnet and through the cab, and ferns in its bed.
  const craft = new Craft();
  for (const [px, py, half, from, to] of [
    [0, 2.92, 1.02, 0.2, 1.7],
    [0.05, 1.87, 0.6, 1.7, 3.3],
    [-0.84, 1.3, 0.27, 2.1, 3.1],
    [0.84, 1.3, 0.27, 2, 3],
    [-0.2, 1.03, 0.95, -3.4, -2],
    [0.2, 1.03, 0.7, -1.4, -0.1],
  ])
    for (const side of [-1, 1])
      craft.drape(
        [px + side * half, py, from + random() * 0.2],
        [px + side * half, py, to - random() * 0.2],
        [side, 0, 0],
        {
          back: half * (0.7 + random() * 0.4),
          hang: 0.18 + random() * 0.3,
          random,
        },
      );
  for (const [from, to, out, hang] of [
    [[-1.03, 2.9, 0.2], [-1.03, 2.9, 1.75], [-1, 0, 0], 1.7],
    [[1.03, 2.9, 0.3], [1.03, 2.9, 1.7], [1, 0, 0], 1.4],
    [[-0.9, 2.86, 1.76], [0.5, 2.86, 1.76], [0, 0, 1], 0.9],
    [[-0.6, 1.8, 3.5], [0.6, 1.8, 3.5], [0, 0, 1], 0.7],
    [[-0.62, 1.8, 1.8], [-0.62, 1.8, 3.4], [-1, 0, 0], 0.8],
    [[-1.2, 1.66, -3.4], [-1.2, 1.66, -0.2], [-1, 0, 0], 0.9],
  ])
    craft.creeper(from, to, out, { hang, every: 0.2, size: 0.17, random });
  yield 'lorry';
  for (const [px, py, pz, size] of [
    [-0.6, 1.02, -2.6, 0.9],
    [0.5, 1.02, -0.7, 0.7],
    [0.2, 2.98, 0.8, 0.7],
    [-1.3, 0.2, 1.2, 0.9],
    [1.4, 0.2, 3, 0.9],
    [-1.2, 0.2, -3.2, 1],
  ])
    craft.fern([px, py, pz], size, random, { count: 8 });
  group.add(yield* whole(craft, parts));
  obstacles.push({ x, z, halfX: 1.35, halfZ: 3.7, rotation, radius: 0 });
}

/** The side of a round wing over a wheel, as [z, y] corners. */
function wing() {
  const over = Array.from({ length: 7 }, (_, k) => {
    const a = (k / 6) * Math.PI;
    return [Math.cos(a) * 0.82, Math.sin(a) * 0.68];
  });
  const under = [...over].reverse().map(([z, y]) => [z * 0.84, y * 0.84]);
  return [...over, ...under];
}

/** The forest's own tree through the lorry's bed, for it to be drawn with the rest. */
export function lorryTree(land) {
  const { x, z, rotation } = lorrySpot(land);
  return localFrame(x, z, rotation)(0.35, -1.6);
}

/** A canoe hollowed from one trunk, its bow up on the bank, with a paddle across it and a basket in it. */
function canoe(group, obstacles, { x, z, rotation }) {
  const stern = localFrame(x, z, rotation)(0, -2.4);
  const bow = localFrame(x, z, rotation)(0, 2.4);
  const [low, high] = [stern, bow].map(p => terrainHeight(p.x, p.z));
  group.position.set(x, Math.max((low + high) / 2, terrainHeight(x, z)) + 0.1, z);
  group.rotation.set(-Math.atan2(high - low, 4.8), rotation, 0.06, 'YXZ');
  const parts = new PartsBuilder();
  const positions = [];
  const stations = 12;
  const [long, deep] = [6.2, 0.62];
  const rib = (k, inside) => {
    const t = (k / stations) * 2 - 1;
    const wide = (inside ? 0.4 : 0.5) * (1 - Math.abs(t) ** 2.6) + (inside ? 0 : 0.045);
    const lift = 0.34 * Math.abs(t) ** 3;
    const keel = inside ? 0.12 : 0;
    const zed = (t * long * (inside ? 0.93 : 1)) / 2;
    return [
      [-wide, deep + lift, zed],
      [-wide * 0.8, 0.2 + lift + keel * 0.5, zed],
      [0, lift + keel, zed],
      [wide * 0.8, 0.2 + lift + keel * 0.5, zed],
      [wide, deep + lift, zed],
    ];
  };
  const quad = (a, b, c, d) => positions.push(...a, ...b, ...c, ...b, ...d, ...c);
  for (let k = 0; k < stations; k++) {
    const [o, p, i, q] = [rib(k, false), rib(k + 1, false), rib(k, true), rib(k + 1, true)];
    for (let j = 0; j < 4; j++) {
      quad(o[j], o[j + 1], p[j], p[j + 1]);
      quad(i[j + 1], i[j], q[j + 1], q[j]);
    }
    quad(o[0], p[0], i[0], q[0]);
    quad(p[4], o[4], q[4], i[4]);
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hull.computeVertexNormals();
  parts.add(hull, (px, py) => (py > 0.5 ? '#9a7a50' : Math.abs(px) < 0.3 ? '#6f5437' : '#7d6040'));
  for (const sz of [-1.5, 1.1]) parts.box(0.86, 0.07, 0.3, '#a08458', { x: 0, y: 0.5, z: sz });
  parts.beam({ x: -0.75, y: 0.72, z: -0.5 }, { x: 0.6, y: 0.68, z: 0.9 }, 0.06, '#b59a6a');
  parts.box(0.26, 0.05, 0.62, '#b59a6a', { x: -0.92, y: 0.73, z: -0.7, ry: 0.77 });
  parts.add(new THREE.CylinderGeometry(0.27, 0.21, 0.36, 9), '#b3935a', { x: 0, y: 0.34, z: -0.6 });
  parts.add(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 9), '#6a5236', { x: 0, y: 0.5, z: -0.6 });
  const mesh = parts.mesh({ material: canvasSides() });
  group.add(mesh);
  obstacles.push({ ax: stern.x, az: stern.z, bx: bow.x, bz: bow.z, radius: 0.55 });
}

/** The colours of the parts, seen from both sides. */
const canvasSides = () => flatMaterial('#ffffff', { vertexColors: true, side: THREE.DoubleSide });
