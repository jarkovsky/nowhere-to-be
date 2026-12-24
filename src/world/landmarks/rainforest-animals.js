// Who lives in the rainforest, each in one place, for whoever comes by slowly: toucans on a dead tree at
// the end of the road in, macaws round over the gorge, a sloth and a family of monkeys on lianas over
// the loop, a jaguar asleep on a bough a way off, a tapir and her calf by the ford, blue butterflies,
// tree frogs, and ants carrying their leaves home by the camp. None of them makes a sound, and none of
// them minds the car. Everyone in one place is drawn in a single call (see createPosedMesh).
import * as THREE from 'three';
import { clamp, createRandom, damp, lerp, smoothstep } from '../../core/math.js';
import { ANIMAL_BEVEL, PartsBuilder, flatMaterial } from '../build.js';
import { createPosedMesh } from '../posed.js';
import { terrainHeight } from '../terrain.js';
import { campSpot } from './rainforest-camp.js';

const TAU = Math.PI * 2;
const BARK = '#7d6c56';
const GREY_BARK = '#988c78';
const VINE = '#6b6a40';

const world = new THREE.Matrix4();
const turned = new THREE.Quaternion();

/**
 * Creatures made of pieces that turn on each other, all in one mesh at `middle`. `add(parent, at, build)`
 * puts in a piece at `at` on the piece `parent`, or on its own if that is null, and gives it back to be
 * moved by its `at`, `turn` and `size`; `done(reach)` makes the mesh, which is seen within `reach` metres
 * of the middle; and `pose()` moves the mesh to where the pieces have been put.
 */
function createTroupe(group, middle, { bothSides = false } = {}) {
  group.position.set(middle.x, middle.y, middle.z);
  const pieces = [];
  let posed;
  return {
    add(parent, at, build) {
      const parts = new PartsBuilder({ bevel: ANIMAL_BEVEL });
      build?.(parts);
      const piece = {
        parent,
        at: new THREE.Vector3(...at),
        turn: new THREE.Euler(0, 0, 0, 'YXZ'),
        size: new THREE.Vector3(1, 1, 1),
        world: new THREE.Matrix4(),
        geometry: parts.isEmpty ? null : parts.geometry(),
        index: -1,
        still: false,
      };
      pieces.push(piece);
      return piece;
    },
    done(reach) {
      const drawn = pieces.filter(piece => piece.geometry);
      drawn.forEach((piece, i) => (piece.index = i));
      const material = bothSides ? flatMaterial('#ffffff', { vertexColors: true, side: THREE.DoubleSide }) : undefined;
      posed = createPosedMesh(
        drawn.map(piece => piece.geometry),
        { material },
      );
      posed.mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach);
      posed.mesh.frustumCulled = true;
      posed.mesh.receiveShadow = false;
      this.pose();
      group.add(posed.mesh);
    },
    pose() {
      for (const piece of pieces) {
        world.compose(piece.at, turned.setFromEuler(piece.turn), piece.size);
        if (piece.parent) piece.world.multiplyMatrices(piece.parent.world, world);
        else piece.world.copy(world);
        if (piece.index < 0 || piece.still) continue;
        posed.place(piece.index, piece.world);
        if (piece.fixed) piece.still = true;
      }
      posed.flush();
    },
  };
}

/** A round bough or trunk from `a` to `b`, `r0` thick at one end and `r1` at the other. */
function bough(parts, a, b, r0, r1, color, sides = 8) {
  const [from, to] = [a, b].map(({ x, y, z }) => new THREE.Vector3(x, y, z));
  const along = to.clone().sub(from);
  const geometry = new THREE.CylinderGeometry(r1, r0, along.length() + r1 * 0.6, sides);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
  parts.add(geometry, color, from.add(to).multiplyScalar(0.5));
}

/** A liana hung from one tree to another: where it is `t` of the way along, sagging by `sag`. */
function hung(a, b, sag) {
  return t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)];
}

/** Draws a liana along `at`, with a few loose ends and leaves hanging off it. */
function drawLiana(parts, at, thick, random) {
  const steps = 16;
  const point = t => {
    const [x, y, z] = at(t);
    return { x, y, z };
  };
  for (let k = 0; k < steps; k++) parts.beam(point(k / steps), point((k + 1.06) / steps), thick, VINE);
  for (let k = 0; k < 9; k++) {
    const from = point(0.05 + random() * 0.9);
    const long = 0.5 + random() * 1.3;
    if (Math.abs(from.x) + Math.abs(from.z) < 4.5) continue;
    parts.beam(from, { ...from, y: from.y - long, x: from.x + 0.2 }, thick * 0.35, VINE);
    parts.add(new THREE.OctahedronGeometry(0.22, 0), k % 2 ? '#5f8238' : '#4d7030', {
      ...from,
      y: from.y - long,
      sy: 1.6,
    });
  }
}

/** Two trees either side of a way at `s`, `reach` metres off, for something to hang between: { x, z, scale }. */
const across = (way, s, reach) => [-1, 1].map(side => ({ ...way.path.offset(s, side * reach), scale: 2.55 }));

const SLOTH = { s: 150, reach: 9.5, high: 12.4 };
const MONKEYS = { s: 1236, reach: 9.5, high: 13 };
const JAGUAR = { s: 58, side: -27 };
const SNAG = { back: 34, side: 10.5 };

/** The trees the animals need, to be planted before the rest, what else stands there, and the places to be kept open. */
export function animalSites(land) {
  const [road, loop] = land.ways;
  const snag = road.path.offset(road.path.length - SNAG.back, SNAG.side);
  const jaguar = loop.path.offset(JAGUAR.s, JAGUAR.side);
  const from = loop.path.at(JAGUAR.s - 6);
  return {
    trees: [...across(loop, SLOTH.s, SLOTH.reach), ...across(loop, MONKEYS.s, MONKEYS.reach)],
    solids: [
      { ...snag, radius: 0.5 },
      { ...jaguar, radius: 0.9 },
    ],
    // An open lane to see the jaguar down, and room round the toucans.
    glades: [
      { ...snag, radius: 7 },
      ...[0.3, 0.55, 0.8, 1].map(t => ({
        x: lerp(from.x, jaguar.x, t),
        z: lerp(from.z, jaguar.z, t),
        radius: 5.5,
      })),
    ],
    snag,
    jaguar,
  };
}

export function* animalSlices(kit, sites) {
  const { land } = kit;
  const [, loop] = land.ways;
  const near = { sight: 170 };
  yield* kit.stand('toucans', group => toucans(group, sites.snag, land), near);
  yield* kit.stand('macaws', group => macaws(group, land), { sight: 260 });
  yield* kit.stand('sloth', group => sloth(group, land, loop), near);
  yield* kit.stand('monkeys', group => monkeys(group, land, loop), near);
  yield* kit.stand('jaguar', group => jaguar(group, sites.jaguar, land), near);
  yield* kit.stand('tapirs', group => tapirs(group, land), { ...near, roams: 14 });
  yield* kit.stand('frogs', (group, obstacles) => frogs(group, obstacles, land), { sight: 90 });
  yield* kit.stand('ants', group => ants(group, land), { sight: 80 });
  const { court, falls } = land;
  const [ford] = [land.ways[2].path.offset(206, -7)];
  for (const [k, spot] of [{ x: court.x + 4, z: court.z - 6 }, falls.at(-46, -7), ford].entries())
    yield* kit.stand(`butterflies-${k}`, group => butterflies(group, spot, k), { sight: 110 });
}

// --- Birds -------------------------------------------------------------------------------------

function toucans(group, spot, land) {
  const random = createRandom(8411);
  const base = terrainHeight(spot.x, spot.z);
  const troupe = createTroupe(group, { x: spot.x, y: base, z: spot.z });
  const [road] = land.ways;
  const on = road.path.at(road.path.length - SNAG.back - 14);
  const toRoad = Math.atan2(on.x - spot.x, on.z - spot.z);
  // The dead tree: a pale, bare trunk with two boughs, out over the ferns towards the road.
  const [sx, sz] = [Math.sin(toRoad), Math.cos(toRoad)];
  const point = (out, y, aside = 0) => ({ x: sx * out + sz * aside, y, z: sz * out - sx * aside });
  const tree = troupe.add(null, [0, 0, 0], parts => {
    bough(parts, point(0, -0.6), point(0.25, 4.4), 0.52, 0.34, GREY_BARK);
    bough(parts, point(0.25, 4.2), point(-0.3, 8.6), 0.33, 0.2, GREY_BARK);
    bough(parts, point(-0.3, 8.5), point(-0.8, 9.9, 0.3), 0.19, 0.07, GREY_BARK, 6);
    bough(parts, point(0.2, 4.2), point(1.6, 5.9, 0.4), 0.2, 0.16, GREY_BARK, 6);
    bough(parts, point(1.55, 5.85, 0.4), point(3.1, 6.3, 2.2), 0.15, 0.08, GREY_BARK, 6);
    bough(parts, point(-0.1, 6.8), point(1.1, 7.7, -1.6), 0.16, 0.12, GREY_BARK, 6);
    bough(parts, point(1.05, 7.65, -1.55), point(1.7, 7.95, -3.2), 0.12, 0.05, GREY_BARK, 6);
    for (const [out, y, aside] of [
      [0.3, 2.2, 0.2],
      [-0.1, 5.4, -0.3],
      [0.1, 3.4, -0.25],
    ])
      parts.add(new THREE.OctahedronGeometry(0.42, 0), '#5f7f38', { ...point(out, y, aside), sy: 0.6 });
  });
  tree.fixed = true;
  const birds = [
    [point(2.35, 6.18, 1.3), 0.5],
    [point(1.3, 7.85, -2.2), -0.3],
    [point(0.95, 5.35, 0.25), 0.1],
  ].map(([at, turn], k) => {
    const body = troupe.add(null, [at.x, at.y + 0.18, at.z], parts => {
      parts.box(0.36, 0.42, 0.66, '#22242a', { y: 0.24, rx: -0.75 });
      parts.box(0.26, 0.08, 0.6, '#1c1e24', { y: -0.18, z: -0.46, rx: -0.95 });
      parts.box(0.2, 0.1, 0.14, '#b8392f', { y: -0.03, z: -0.2 });
      for (const side of [-1, 1]) {
        parts.box(0.09, 0.32, 0.56, '#191b20', { x: side * 0.2, y: 0.24, z: -0.06, rx: -0.75 });
        parts.box(0.06, 0.14, 0.07, '#5f86a8', { x: side * 0.09, y: -0.1, z: 0.05 });
      }
    });
    const head = troupe.add(body, [0, 0.5, 0.2], parts => {
      parts.box(0.32, 0.32, 0.34, '#22242a', { y: 0.12, z: 0.04 });
      parts.box(0.3, 0.3, 0.12, '#f3ead0', { y: 0, z: 0.17, rx: -0.2 });
      parts.box(0.17, 0.21, 0.36, '#f0a02c', { y: 0.13, z: 0.38 });
      parts.box(0.15, 0.17, 0.28, '#f3b53c', { y: 0.1, z: 0.64, rx: 0.16 });
      parts.box(0.12, 0.13, 0.12, '#2a211c', { y: 0.055, z: 0.8, rx: 0.3 });
      for (const side of [-1, 1]) {
        parts.box(0.03, 0.15, 0.15, '#58a2cf', { x: side * 0.16, y: 0.17, z: 0.11 });
        parts.box(0.03, 0.07, 0.07, '#141414', { x: side * 0.175, y: 0.17, z: 0.11 });
      }
    });
    body.turn.y = toRoad + turn;
    body.size.setScalar(1.35);
    return { body, head, y: body.at.y, turn: toRoad + turn, look: 0, tip: 0, next: k + random() * 2, to: 0, tipTo: 0 };
  });
  troupe.done(11);
  return {
    update(dt) {
      for (const bird of birds) {
        bird.next -= dt;
        if (bird.next < 0) {
          bird.next = 1.2 + random() * 3.4;
          bird.to = (random() - 0.5) * 2;
          bird.tipTo = random() < 0.3 ? 0.5 : (random() - 0.5) * 0.3;
        }
        bird.look = damp(bird.look, bird.to, 9, dt);
        bird.tip = damp(bird.tip, bird.tipTo, 9, dt);
        bird.head.turn.set(bird.tip * 0.5, bird.look, bird.tip);
        bird.body.turn.set(bird.tip * 0.12, bird.turn + bird.look * 0.12, 0);
      }
      troupe.pose();
    },
  };
}

function macaws(group, land) {
  const { bridge, riverLevel } = land;
  const over = land.ways[1].path.at(bridge.s);
  const troupe = createTroupe(group, { x: over.x, y: riverLevel + 17, z: over.z });
  const KINDS = [
    { back: '#c3352c', wing: '#e0b13a', tip: '#2c5fb0' },
    { back: '#c3352c', wing: '#e0b13a', tip: '#2c5fb0' },
    { back: '#2f6fc0', wing: '#3a80cf', tip: '#24559a', under: '#e6ab34' },
    { back: '#2f6fc0', wing: '#3a80cf', tip: '#24559a', under: '#e6ab34' },
  ];
  const birds = KINDS.map(({ back, wing, tip, under = back }, k) => {
    const body = troupe.add(null, [0, 0, 0], parts => {
      parts.box(0.26, 0.26, 0.78, back, {});
      parts.box(0.22, 0.12, 0.7, under, { y: -0.1 });
      parts.box(0.24, 0.24, 0.26, back, { y: 0.05, z: 0.48 });
      parts.box(0.18, 0.15, 0.06, '#f2ece0', { y: 0.03, z: 0.6 });
      parts.box(0.09, 0.17, 0.16, '#26221f', { y: -0.01, z: 0.68, rx: 0.4 });
      parts.box(0.14, 0.06, 0.6, tip, { y: 0, z: -0.62 });
      parts.box(0.07, 0.05, 0.8, back, { y: 0, z: -1.2 });
    });
    const wings = [-1, 1].map(side => {
      const inner = troupe.add(body, [side * 0.11, 0.08, 0.12], parts =>
        parts.box(0.62, 0.05, 0.44, wing, { x: side * 0.31, z: -0.02 }),
      );
      const outer = troupe.add(inner, [side * 0.6, 0, 0], parts => {
        parts.box(0.44, 0.04, 0.36, tip, { x: side * 0.21, z: -0.05, ry: side * 0.12 });
        parts.box(0.34, 0.035, 0.2, tip, { x: side * 0.5, z: -0.12, ry: side * 0.42 });
      });
      return { side, inner, outer };
    });
    body.size.setScalar(1.45);
    // They fly two by two, one a little behind the other, as macaws do.
    const pair = k >> 1;
    return {
      body,
      wings,
      start: pair * Math.PI + (k % 2) * 0.16,
      out: 25 + pair * 9 + (k % 2) * 2.4,
      up: pair * 4 + (k % 2) * 0.9,
      beat: 6.6 + k * 0.23,
    };
  });
  let time = 0;
  const fly = () => {
    for (const { body, wings, start, out, up, beat } of birds) {
      const at = angle => [Math.cos(angle) * out, up + Math.sin(angle * 2 + start) * 1.8, Math.sin(angle) * out * 1.35];
      const angle = start + time * (6.2 / out);
      const [p, q] = [at(angle), at(angle + 0.05)];
      body.at.set(...p);
      body.turn.set(
        -Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])),
        Math.atan2(q[0] - p[0], q[2] - p[2]),
        0.24,
      );
      // A run of beats, and then a glide.
      const glide = smoothstep(Math.sin(time * 0.5 + start * 3), 0.55, 0.8);
      const flap = Math.sin(time * beat) * lerp(0.62, 0.05, glide);
      for (const { side, inner, outer } of wings) {
        inner.turn.z = side * (0.12 + flap);
        outer.turn.z = side * (lerp(-0.08, 0, glide) + Math.sin(time * beat - 0.9) * lerp(0.5, 0.04, glide));
      }
    }
  };
  fly();
  troupe.done(54);
  return {
    update(dt, night) {
      group.visible = group.visible && night < 0.6;
      time += dt;
      fly();
      troupe.pose();
    },
  };
}

// --- On the lianas ------------------------------------------------------------------------------

/** What hangs over the loop at `s`: a liana from one tree to the other, in a frame at the way's middle. */
function overLoop(group, land, loop, { s, reach, high }, sag, options) {
  const p = loop.path.at(s);
  const y = land.levelOn(loop, s);
  const troupe = createTroupe(group, { x: p.x, y, z: p.z }, options);
  const [a, b] = [-1, 1].map(side => {
    const q = loop.path.offset(s, side * reach);
    return [q.x - p.x, high + side * 0.7, q.z - p.z];
  });
  const at = hung(a, b, sag);
  const random = createRandom(Math.round(s));
  const liana = troupe.add(null, [0, 0, 0], parts => drawLiana(parts, at, 0.17, random));
  liana.fixed = true;
  return { troupe, at, along: Math.atan2(b[0] - a[0], b[2] - a[2]) };
}

function sloth(group, land, loop) {
  const { troupe, at, along } = overLoop(group, land, loop, SLOTH, 1.7);
  const fur = ['#9c8a6c', '#8c7b5f', '#a89879'];
  // Hanging on its back, its head to one end, arms and legs up over the liana.
  const body = troupe.add(null, [0, 0, 0], parts => {
    parts.box(0.52, 0.5, 1.05, fur[0], { y: -0.78 });
    parts.box(0.42, 0.26, 0.8, fur[1], { y: -1.02 });
    parts.box(0.44, 0.2, 0.5, '#7f8a55', { y: -0.96, z: -0.2 });
  });
  const head = troupe.add(body, [0, -0.72, 0.55], parts => {
    parts.box(0.36, 0.34, 0.32, fur[2], { z: 0.14 });
    parts.box(0.28, 0.22, 0.06, '#d9cba9', { z: 0.32, y: 0 });
    parts.box(0.12, 0.09, 0.08, '#3b2f26', { z: 0.36, y: 0.03 });
    for (const side of [-1, 1]) {
      parts.box(0.1, 0.06, 0.03, '#5b4733', { x: side * 0.1, z: 0.355, y: -0.03, rz: side * 0.35 });
      parts.box(0.04, 0.04, 0.02, '#1a1613', { x: side * 0.085, z: 0.375, y: -0.03 });
    }
  });
  const limbs = [
    [0.18, 0.4],
    [-0.18, 0.4],
    [0.16, -0.4],
    [-0.16, -0.4],
  ].map(([x, z]) =>
    troupe.add(body, [x, -0.66, z], parts => {
      parts.box(0.15, 0.82, 0.16, fur[1], { y: 0.36 });
      parts.box(0.13, 0.13, 0.2, '#4c4234', { y: 0.78, z: 0.02 });
    }),
  );
  body.size.setScalar(1.45);
  let time = 40;
  const creep = () => {
    // There and back along the liana in ten minutes or so, one limb at a time.
    const t = 0.5 + 0.17 * Math.sin(time * 0.011);
    const [x, y, z] = at(t);
    const [x1, y1, z1] = at(t + 0.02);
    body.at.set(x, y + 0.02, z);
    body.turn.set(-Math.atan2(y1 - y, Math.hypot(x1 - x, z1 - z)), along, Math.sin(time * 0.35) * 0.05);
    // Its face is upside down, but it turns it right round to look, as a sloth can.
    const look = smoothstep(Math.sin(time * 0.13), 0.1, 0.5);
    head.turn.set(0.35 * look, Math.sin(time * 0.21) * 0.7, Math.PI * (1 - look * 0.15));
    limbs.forEach((limb, k) => {
      const step = Math.max(0, Math.sin(time * 0.3 + (k * TAU) / 4)) ** 3;
      limb.turn.set((k < 2 ? 0.16 : -0.16) + step * 0.35 * (k < 2 ? 1 : -1), 0, (k % 2 ? 1 : -1) * 0.2);
    });
  };
  creep();
  troupe.done(18);
  return {
    update(dt) {
      time += dt;
      creep();
      troupe.pose();
    },
  };
}

function monkeys(group, land, loop) {
  const { troupe, at, along } = overLoop(group, land, loop, MONKEYS, 1.6);
  const [fur, dark, pale] = ['#6b4a33', '#4c3527', '#d2b48c'];
  const family = [
    { size: 1.35, start: 0 },
    { size: 1.15, start: 0.11 },
    { size: 0.8, start: 0.19 },
  ].map(({ size, start }) => {
    const body = troupe.add(null, [0, 0, 0], parts => {
      parts.box(0.3, 0.58, 0.3, fur, { y: -0.86 });
      parts.box(0.2, 0.42, 0.06, pale, { y: -0.84, z: 0.15 });
    });
    const head = troupe.add(body, [0, -0.52, 0.05], parts => {
      parts.box(0.3, 0.3, 0.28, fur, { y: 0.13 });
      parts.box(0.24, 0.2, 0.08, pale, { y: 0.1, z: 0.14 });
      parts.box(0.13, 0.09, 0.08, '#bf9c74', { y: 0.05, z: 0.18 });
      for (const side of [-1, 1]) {
        parts.box(0.05, 0.05, 0.03, '#17120f', { x: side * 0.065, y: 0.14, z: 0.18 });
        parts.box(0.06, 0.13, 0.11, '#c29d76', { x: side * 0.17, y: 0.14 });
      }
    });
    const limb = (x, y, long, color) =>
      troupe.add(body, [x, y, 0], parts => {
        parts.box(0.1, long, 0.11, color, { y: (Math.sign(-y - 0.8) * -long) / 2 });
        parts.box(0.11, 0.1, 0.13, dark, { y: Math.sign(-y - 0.8) * -long });
      });
    const arms = [-1, 1].map(side => limb(side * 0.17, -0.62, 0.66, fur));
    const legs = [-1, 1].map(side => limb(side * 0.11, -1.12, 0.52, fur));
    const tail = troupe.add(body, [0, -1.1, -0.14], parts => {
      parts.box(0.07, 0.5, 0.07, dark, { y: -0.18, z: -0.12, rx: 0.6 });
      parts.box(0.06, 0.4, 0.06, dark, { y: -0.46, z: -0.16, rx: -0.5 });
      parts.box(0.06, 0.24, 0.06, dark, { y: -0.6, z: 0.02, rx: -1.3 });
    });
    body.size.setScalar(size);
    return { body, head, arms, legs, tail, size, start };
  });
  let time = 0;
  const swing = () => {
    for (const { body, head, arms, legs, tail, start, size } of family) {
      // Over the way hand over hand, a rest at the far tree, and back again.
      const round = (time * 0.028 + 1 - start) % 2;
      const t = 0.09 + 0.82 * smoothstep(round < 1 ? round : 2 - round, 0.12, 0.88);
      const forth = round < 1;
      const moves = smoothstep(Math.abs((round % 1) - 0.5), 0.4, 0.34);
      const hand = t * 34;
      const [x, y, z] = at(t);
      const lean = Math.sin(hand * Math.PI);
      body.at.set(x, y + 0.05 - Math.abs(lean) * 0.1 * moves, z);
      body.turn.set(0, along + (forth ? 0 : Math.PI) + lean * 0.5 * moves, lean * 0.2 * moves);
      head.turn.set(0.1, Math.sin(time * 0.9 + start * 40) * 0.6 * (1 - moves * 0.6), 0);
      arms.forEach((arm, k) => {
        const reach = Math.sin(hand * Math.PI + k * Math.PI) * 0.75 * moves;
        arm.turn.set(-reach, 0, (k ? 1 : -1) * 0.14);
      });
      legs.forEach((leg, k) =>
        leg.turn.set(0.5 + Math.sin(hand * Math.PI + k * 2) * 0.35 * moves, 0, (k ? 1 : -1) * 0.2),
      );
      tail.turn.set(0.25 + lean * 0.3 * moves, 0, Math.sin(time * 1.4 + size * 9) * 0.25);
    }
  };
  swing();
  troupe.done(18);
  return {
    update(dt) {
      time += dt;
      swing();
      troupe.pose();
    },
  };
}

// --- On the ground and off it -------------------------------------------------------------------

function jaguar(group, spot, land) {
  const base = terrainHeight(spot.x, spot.z);
  const troupe = createTroupe(group, { x: spot.x, y: base, z: spot.z });
  const on = land.ways[1].path.at(JAGUAR.s - 6);
  // The bough lies across the line it is seen along.
  const facing = Math.atan2(on.x - spot.x, on.z - spot.z);
  const frame = troupe.add(null, [0, 0, 0]);
  frame.turn.y = facing;
  const tree = troupe.add(frame, [0, 0, 0], parts => {
    bough(parts, { x: 0.5, y: -0.8, z: -0.5 }, { x: 0.1, y: 2.4, z: 0 }, 1.25, 0.78, BARK);
    bough(parts, { x: 0.1, y: 2.3, z: 0 }, { x: 0, y: 5.4, z: 0 }, 0.78, 0.66, BARK);
    bough(parts, { x: 0, y: 5.1, z: 0 }, { x: -1.6, y: 12.5, z: -1 }, 0.62, 0.3, BARK);
    bough(parts, { x: -0.1, y: 4.7, z: 0 }, { x: 3, y: 5.5, z: 0.4 }, 0.52, 0.4, BARK);
    bough(parts, { x: 2.8, y: 5.45, z: 0.38 }, { x: 6.4, y: 6, z: 0.2 }, 0.4, 0.27, BARK);
    bough(parts, { x: 6.2, y: 5.95, z: 0.2 }, { x: 8.4, y: 7.6, z: -0.6 }, 0.26, 0.13, BARK);
    for (const [x, y, z, r] of [
      [-1.8, 13, -1.2, 2.8],
      [-3.6, 12.2, -0.4, 2],
      [0.4, 12.6, -2, 2.1],
      [8.8, 8.2, -0.7, 1.6],
      [7.7, 8.7, -1.4, 1.2],
    ])
      parts.add(new THREE.IcosahedronGeometry(r, 1), (px, py) => (py > y ? '#5d8a3a' : '#456b2c'), {
        x,
        y,
        z,
        sy: 0.5,
        ry: x,
      });
    for (const [x, y, w] of [
      [1.6, 5.42, 1.3],
      [5.6, 6.18, 1.1],
      [0.1, 4.9, 1],
    ])
      parts.box(w, 0.16, 0.7, '#64813a', { x, y: y + 0.03, z: 0.3, rz: 0.16 });
  });
  tree.fixed = true;
  const [coat, light, spot1] = ['#c98f45', '#ecd9b0', '#3d2b1c'];
  const body = troupe.add(frame, [4.1, 5.98, 0.32], parts => {
    parts.box(1.55, 0.5, 0.56, coat, { x: 0, y: 0.2 });
    parts.box(1.3, 0.16, 0.5, light, { x: 0, y: 0, z: 0.03 });
    // Rosettes, on the side that is seen and along its back.
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++)
        parts.box(0.13, 0.1, 0.03, spot1, {
          x: -0.62 + i * 0.25 + (j % 2) * 0.09,
          y: 0.06 + j * 0.15,
          z: 0.285,
          rz: i,
        });
    for (let i = 0; i < 6; i++)
      parts.box(0.12, 0.03, 0.2, spot1, { x: -0.6 + i * 0.24, y: 0.455, z: ((i % 2) - 0.5) * 0.2 });
    // Its legs, let hang on either side of the bough.
    for (const [x, z, long] of [
      [0.66, 0.36, 0.72],
      [-0.6, 0.36, 0.6],
      [0.5, -0.36, 0.7],
      [-0.65, -0.36, 0.6],
    ]) {
      parts.box(0.24, long, 0.22, coat, { x, y: 0.12 - long / 2, z });
      parts.box(0.26, 0.16, 0.28, light, { x, y: 0.1 - long, z: z + 0.02 });
      if (z > 0) parts.box(0.1, 0.08, 0.03, spot1, { x, y: -0.25, z: z + 0.115 });
    }
  });
  const head = troupe.add(body, [0.86, 0.3, 0.12], parts => {
    parts.box(0.44, 0.38, 0.4, coat, { x: 0.12, y: 0.04, z: 0.02 });
    parts.box(0.26, 0.19, 0.18, light, { x: 0.12, y: -0.04, z: 0.26 });
    parts.box(0.12, 0.08, 0.05, '#7a4a3c', { x: 0.12, y: 0.04, z: 0.36 });
    for (const side of [-1, 1]) {
      parts.box(0.12, 0.12, 0.07, spot1, { x: 0.12 + side * 0.19, y: 0.26, z: 0 });
      parts.box(0.09, 0.03, 0.03, '#20160f', { x: 0.12 + side * 0.11, y: 0.1, z: 0.225 });
      parts.box(0.05, 0.05, 0.03, spot1, { x: 0.12 + side * 0.13, y: 0.18, z: 0.225 });
    }
  });
  const tail = troupe.add(body, [-0.78, 0.2, 0.1], parts => {
    parts.box(0.13, 0.6, 0.13, coat, { y: -0.28 });
    parts.box(0.12, 0.14, 0.14, spot1, { y: -0.4 });
  });
  const tip = troupe.add(tail, [0, -0.56, 0], parts => {
    parts.box(0.12, 0.5, 0.12, coat, { y: -0.22 });
    parts.box(0.13, 0.17, 0.13, spot1, { y: -0.44 });
  });
  body.size.setScalar(1.5);
  body.turn.z = 0.13;
  troupe.done(17);
  let time = 0;
  let up = 0;
  return {
    update(dt, night, player) {
      time += dt;
      // Asleep with its head down, till a car comes by; then it lifts its head to look, and that is all.
      const close = player && Math.hypot(player.x - spot.x, player.z - spot.z) < 46;
      up = damp(up, close ? 1 : 0, 1.1, dt);
      head.at.y = lerp(0.12, 0.36, up) + Math.sin(time * 1.3) * 0.012;
      const look = player ? clamp(Math.atan2(player.x - spot.x, player.z - spot.z) - facing, -0.9, 0.9) : 0;
      head.turn.set(lerp(0.35, 0.12, up), look * up, lerp(-0.3, 0, up));
      body.size.y = 1.5 * (1 + Math.sin(time * 1.3) * 0.012);
      tail.turn.set(0, 0, Math.sin(time * 0.7) * 0.16);
      tip.turn.set(0, 0, 0.25 + Math.sin(time * 0.7 - 0.8) * 0.5);
      troupe.pose();
    },
  };
}

/** Where the tapirs go: along the bank of the river a little way up from the ford, just out of the water. */
function tapirWalk(land) {
  const { river, ford, riverLevel } = land;
  const points = [];
  for (let s = ford.s - 62; s <= ford.s - 30; s += 4) {
    let out = -3;
    const height = () => {
      const p = river.offset(s, out);
      return terrainHeight(p.x, p.z);
    };
    while (out > -30 && height() < riverLevel + 0.45) out -= 0.25;
    points.push(river.offset(s, out));
  }
  return points;
}

function tapirs(group, land) {
  const walk = tapirWalk(land);
  const middle = walk[Math.floor(walk.length / 2)];
  const base = land.riverLevel;
  const troupe = createTroupe(group, { x: middle.x, y: base, z: middle.z });
  const tapir = ({ size, coat, belly, striped }) => {
    const body = troupe.add(null, [0, 0, 0], parts => {
      parts.box(0.72, 0.74, 1.5, coat, { y: 0.96 });
      parts.box(0.66, 0.6, 0.6, coat, { y: 1, z: -0.62 });
      parts.box(0.56, 0.2, 1.2, belly, { y: 0.62 });
      if (!striped) return;
      // The calf's cream stripes and spots, that it will lose as it grows.
      for (const side of [-1, 1])
        for (let row = 0; row < 4; row++)
          for (let k = 0; k < 5; k++)
            parts.box(0.03, 0.055, row % 2 ? 0.11 : 0.24, '#e8d9b4', {
              x: side * 0.365,
              y: 0.74 + row * 0.15,
              z: -0.6 + k * 0.29 + row * 0.05,
            });
    });
    const head = troupe.add(body, [0, 1.16, 0.74], parts => {
      parts.box(0.44, 0.5, 0.5, coat, { y: 0.02, z: 0.08, rx: 0.2 });
      parts.box(0.34, 0.38, 0.46, coat, { y: -0.02, z: 0.42, rx: 0.3 });
      parts.box(0.2, 0.18, 0.3, coat, { y: -0.12, z: 0.74, rx: 0.75 });
      parts.box(0.09, 0.14, 0.5, belly, { y: 0.3, z: -0.05 });
      for (const side of [-1, 1]) {
        parts.box(0.06, 0.2, 0.14, coat, { x: side * 0.2, y: 0.34, z: -0.05, rz: side * -0.25 });
        parts.box(0.07, 0.05, 0.12, '#e6dfcd', { x: side * 0.21, y: 0.43, z: -0.05, rz: side * -0.25 });
        parts.box(0.03, 0.06, 0.06, '#15110e', { x: side * 0.22, y: 0.1, z: 0.25 });
      }
    });
    const legs = [
      [-0.24, 0.55],
      [0.24, 0.55],
      [-0.24, -0.62],
      [0.24, -0.62],
    ].map(([x, z]) =>
      troupe.add(body, [x, 0.72, z], parts => {
        parts.box(0.21, 0.7, 0.24, coat, { y: -0.32 });
        parts.box(0.22, 0.1, 0.27, '#2b2420', { y: -0.68, z: 0.02 });
      }),
    );
    body.size.setScalar(size);
    return { body, head, legs, size, step: 0, at: 0, turn: 0, down: 0, x: middle.x, z: middle.z };
  };
  const mother = tapir({ size: 1.25, coat: '#5b4a3f', belly: '#76655a' });
  const calf = tapir({ size: 0.68, coat: '#7a5638', belly: '#c4a67c', striped: true });
  const length = walk.length - 1.001;
  const on = t => {
    const k = Math.floor(clamp(t, 0, length));
    const f = clamp(t, 0, length) - k;
    return { x: lerp(walk[k].x, walk[k + 1].x, f), z: lerp(walk[k].z, walk[k + 1].z, f) };
  };
  let time = 0;
  let t = 2;
  let way = 1;
  const colliders = [
    { x: 0, z: 0, radius: 0.95 },
    { x: 0, z: 0, radius: 0.55 },
  ];
  const settle = (one, target, dt, first = false) => {
    const [dx, dz] = [target.x - one.x, target.z - one.z];
    const far = Math.hypot(dx, dz);
    const pace = first ? far : Math.min(far, dt * 1.1);
    if (far > 1e-4) {
      one.x += (dx / far) * pace;
      one.z += (dz / far) * pace;
    }
    if (pace > dt * 0.15 && far > 0.02) {
      const to = Math.atan2(dx, dz);
      const change = Math.atan2(Math.sin(to - one.turn), Math.cos(to - one.turn));
      one.turn += change * (first ? 1 : Math.min(1, dt * 1.6));
    }
    one.step += (first ? 0 : pace) * (2.9 / one.size);
    const moves = first ? 0 : clamp(pace / (dt * 0.5 + 1e-5), 0, 1);
    one.body.at.set(one.x - middle.x, terrainHeight(one.x, one.z) - base, one.z - middle.z);
    one.body.turn.y = one.turn;
    one.legs.forEach((leg, k) => (leg.turn.x = Math.sin(one.step + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.42 * moves));
  };
  settle(mother, on(t), 0.1, true);
  settle(calf, on(t - 0.45), 0.1, true);
  troupe.done(24);
  return {
    colliders,
    update(dt, night, player) {
      time += dt;
      // An amble up the bank and back, with long stops to drink and to nose about.
      const rests = Math.sin(time * 0.17) > -0.1;
      const near = player && Math.hypot(player.x - mother.x, player.z - mother.z) < 11;
      if (!rests && !near) {
        t += way * dt * 0.12;
        if (t > length - 0.4 || t < 0.6) way = t < 0.6 ? 1 : -1;
      }
      settle(mother, on(t), dt);
      settle(calf, on(t - way * 0.52), dt);
      for (const [k, one] of [mother, calf].entries()) {
        one.down = damp(one.down, rests && !near && Math.sin(time * 0.4 + k * 2.1) > -0.35 ? 1 : 0, 1.6, dt);
        const watches = near ? clamp(Math.atan2(player.x - one.x, player.z - one.z) - one.turn, -0.7, 0.7) : 0;
        one.head.turn.set(one.down * 0.85 + Math.sin(time * 2.3 + k) * 0.05 * one.down, watches, 0);
        one.head.at.y = 1.16 - one.down * 0.2;
        Object.assign(colliders[k], { x: one.x, z: one.z });
      }
      troupe.pose();
    },
  };
}

function frogs(group, obstacles, land) {
  const random = createRandom(8431);
  const p = land.ways[2].path.offset(212, 6.4);
  const on = land.ways[2].path.at(212);
  const base = terrainHeight(p.x, p.z);
  const troupe = createTroupe(group, { x: p.x, y: base, z: p.z });
  const toWay = Math.atan2(on.x - p.x, on.z - p.z);
  const along = toWay + Math.PI / 2;
  const [ax, az] = [Math.sin(along), Math.cos(along)];
  // A great fallen log, soft with moss, and on it frogs no bigger than a hand, a little larger than life.
  const log = troupe.add(null, [0, 0, 0], parts => {
    const trunk = new THREE.CylinderGeometry(0.62, 0.74, 8, 9).rotateX(Math.PI / 2);
    parts.add(trunk, (x, y) => (y > 0.72 ? '#66853a' : y > 0.4 ? '#567235' : '#6d5a43'), { y: 0.42, ry: along });
    for (let k = 0; k < 6; k++) {
      const u = -3 + k * 1.15;
      parts.add(new THREE.IcosahedronGeometry(0.4, 0), k % 2 ? '#6f9240' : '#5f7f36', {
        x: ax * u,
        y: 0.88,
        z: az * u,
        sy: 0.45,
        ry: k,
      });
    }
    for (let k = 0; k < 4; k++) {
      const u = -2.2 + k * 1.5;
      parts.add(new THREE.CylinderGeometry(0.2, 0.06, 0.09, 7), '#d9b98c', {
        x: ax * u + Math.sin(toWay) * 0.72,
        y: 0.55 + (k % 2) * 0.2,
        z: az * u + Math.cos(toWay) * 0.72,
      });
    }
  });
  log.fixed = true;
  obstacles.push({ ax: p.x - ax * 3.6, az: p.z - az * 3.6, bx: p.x + ax * 3.6, bz: p.z + az * 3.6, radius: 0.75 });
  const list = [-2.4, -1.1, 0.5, 1.4, 2.8].map((u, k) => {
    const body = troupe.add(null, [ax * u, 1.09, az * u], parts => {
      parts.box(0.3, 0.2, 0.4, '#62b83d', { y: 0.14, rx: -0.25 });
      parts.box(0.27, 0.12, 0.2, '#6fc646', { y: 0.2, z: 0.2 });
      parts.box(0.24, 0.08, 0.3, '#ece7c4', { y: 0.05, z: 0.08 });
      for (const side of [-1, 1]) {
        parts.box(0.09, 0.1, 0.09, '#d8402c', { x: side * 0.11, y: 0.29, z: 0.2 });
        parts.box(0.1, 0.07, 0.03, '#191212', { x: side * 0.11, y: 0.29, z: 0.25, sx: 0.3 });
        parts.box(0.05, 0.12, 0.26, '#3f79b5', { x: side * 0.16, y: 0.12, z: -0.02 });
        parts.box(0.1, 0.12, 0.26, '#56a636', { x: side * 0.2, y: 0.09, z: -0.12, ry: side * 0.5 });
        parts.box(0.13, 0.03, 0.12, '#ee8b34', { x: side * 0.23, y: 0.02, z: 0.02 });
        parts.box(0.12, 0.03, 0.11, '#ee8b34', { x: side * 0.16, y: 0.02, z: 0.28 });
      }
    });
    body.turn.y = toWay + (random() - 0.5) * 1.3;
    body.size.setScalar(1.25);
    return { body, turn: body.turn.y, u, hop: 0, next: 2 + k * 1.7 + random() * 3 };
  });
  troupe.done(6);
  let time = 0;
  return {
    update(dt) {
      time += dt;
      list.forEach((frog, k) => {
        frog.next -= dt;
        if (frog.next < 0) {
          frog.next = 4 + random() * 7;
          frog.hop = 1;
          frog.from = frog.turn;
          frog.turn = toWay + (random() - 0.5) * 1.5;
        }
        // A hop on the spot to look another way, and a throat that flutters.
        frog.hop = Math.max(0, frog.hop - dt * 2.8);
        const t = 1 - frog.hop;
        frog.body.at.y = 1.09 + Math.sin(t * Math.PI) * 0.35 * (frog.hop > 0 ? 1 : 0);
        frog.body.turn.y = frog.hop > 0 ? lerp(frog.from, frog.turn, t) : frog.turn;
        frog.body.size.y = 1.25 * (1 + Math.sin(time * 7 + k * 2) * 0.03);
      });
      troupe.pose();
    },
  };
}

function butterflies(group, spot, seed) {
  const random = createRandom(8443 + seed * 17);
  const base = terrainHeight(spot.x, spot.z);
  const troupe = createTroupe(group, { x: spot.x, y: base, z: spot.z }, { bothSides: true });
  const wing = side => {
    const shape = [
      [0, 0, 0.1],
      [side * 0.42, 0, 0.34],
      [side * 0.46, 0, 0.06],
      [side * 0.12, 0, -0.04],
      [side * 0.36, 0, -0.1],
      [side * 0.24, 0, -0.34],
      [0, 0, -0.12],
    ];
    const list = corners => {
      const geometry = new THREE.BufferGeometry();
      const points = corners.flatMap(k => shape[k]);
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      geometry.computeVertexNormals();
      return geometry;
    };
    return parts => {
      parts.add(list([0, 1, 3, 0, 3, 6, 6, 3, 5]), '#2b8cf0');
      parts.add(list([1, 2, 3, 3, 4, 5]), '#1b4f9e');
    };
  };
  const list = Array.from({ length: 7 }, () => {
    const body = troupe.add(null, [0, 0, 0], parts => parts.box(0.05, 0.05, 0.36, '#2a2422'));
    const wings = [-1, 1].map(side => troupe.add(body, [side * 0.02, 0.02, 0], wing(side)));
    body.size.setScalar(0.95 + random() * 0.45);
    return {
      body,
      wings,
      a: random() * TAU,
      b: random() * TAU,
      reach: 2.5 + random() * 6,
      up: 1.3 + random() * 1.9,
      pace: 0.16 + random() * 0.14,
    };
  });
  let time = random() * 50;
  const flutter = () => {
    for (const { body, wings, a, b, reach, up, pace } of list) {
      const at = t => [
        Math.cos(a + t * pace) * reach + Math.sin(b + t * 0.9) * 0.9,
        up + Math.sin(b + t * 0.6) * 0.7 + Math.sin(t * 2.3 + a) * 0.22,
        Math.sin(a + t * pace * 1.3) * reach + Math.cos(a + t * 1.1) * 0.8,
      ];
      const [p, q] = [at(time), at(time + 0.12)];
      body.at.set(...p);
      body.turn.set(-0.25, Math.atan2(q[0] - p[0], q[2] - p[2]), 0);
      const beat = 0.35 + 0.85 * Math.sin(time * 9 + a * 5) * (0.55 + 0.45 * Math.sin(time * 0.8 + b));
      wings[0].turn.z = -beat;
      wings[1].turn.z = beat;
    }
  };
  flutter();
  troupe.done(13);
  return {
    update(dt, night) {
      // They are away under the leaves at night.
      group.visible = group.visible && night < 0.5;
      time += dt;
      flutter();
      troupe.pose();
    },
  };
}

/** Ants in a line, each under a piece of leaf bigger than itself, from the trees to their mound at the camp's edge. */
function ants(group, land) {
  const { x, z, rotation } = campSpot(land);
  const random = createRandom(8447);
  const [sin, cos] = [Math.sin(rotation), Math.cos(rotation)];
  const at = (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos });
  const line = [
    [-13, 5.5],
    [-9, 7.4],
    [-5, 8.2],
    [-1, 9.4],
    [3, 9.2],
    [6.4, 8],
  ].map(([lx, lz]) => at(lx, lz));
  const middle = at(-2, 8);
  const base = terrainHeight(middle.x, middle.z);
  group.position.set(middle.x, base, middle.z);
  const home = line.at(-1);
  const parts = new PartsBuilder();
  for (let k = 0; k < 7; k++) {
    const [out, turn] = [k ? 0.55 : 0, k * 1.05];
    const [px, pz] = [home.x + Math.sin(turn) * out, home.z + Math.cos(turn) * out];
    parts.add(new THREE.ConeGeometry(0.62 - (k ? 0.2 : 0), k ? 0.4 : 0.75, 7), k % 2 ? '#9c5a35' : '#8c4f2f', {
      x: px - middle.x,
      y: terrainHeight(px, pz) - base + (k ? 0.14 : 0.3),
      z: pz - middle.z,
      ry: k,
    });
  }
  group.add(parts.mesh());
  const count = 46;
  const leaf = new PartsBuilder()
    .add(new THREE.OctahedronGeometry(0.15, 0), '#79b23f', { y: 0.2, sx: 0.22, sy: 1, sz: 1.15 })
    .box(0.06, 0.05, 0.17, '#4a2618', { y: 0.05 })
    .geometry();
  const mesh = new THREE.InstancedMesh(leaf, flatMaterial('#ffffff', { vertexColors: true }), count);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 13);
  group.add(mesh);
  const walkers = Array.from({ length: count }, (_, k) => ({
    start: (k + random() * 0.6) / count,
    aside: (random() - 0.5) * 0.28,
    size: 0.75 + random() * 0.55,
  }));
  const dummy = new THREE.Object3D();
  let time = 0;
  const march = () => {
    walkers.forEach(({ start, aside, size }, i) => {
      const t = ((start + time * 0.012) % 1) * (line.length - 1.0001);
      const k = Math.floor(t);
      const [a, b] = [line[k], line[k + 1]];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const long = Math.hypot(dx, dz);
      const wander = aside + Math.sin(t * 7 + i) * 0.05;
      const [px, pz] = [lerp(a.x, b.x, t - k) + (dz / long) * wander, lerp(a.z, b.z, t - k) - (dx / long) * wander];
      dummy.position.set(px - middle.x, terrainHeight(px, pz) - base + 0.02, pz - middle.z);
      dummy.rotation.set(0, Math.atan2(dx, dz), Math.sin(time * 5 + i * 1.7) * 0.22);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  march();
  return {
    update(dt) {
      time += dt;
      march();
    },
  };
}
