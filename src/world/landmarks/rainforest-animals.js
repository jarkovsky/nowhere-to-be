// Who lives in the rainforest, each in one place, for whoever comes by slowly: toucans on a dead tree at
// the end of the road in, macaws round over the gorge, a sloth and a family of monkeys on lianas over
// the loop, a jaguar asleep on a bough a way off, a tapir and her calf by the ford, blue butterflies,
// tree frogs, and ants carrying their leaves home by the camp. None of them makes a sound, and none of
// them minds the car. The animals are models made in Blender (see models/toucan.py and the rest); where there
// are none, what they sit on stands empty. What they sit on is made here, and does not move.
import * as THREE from 'three';
import { clamp, createRandom, damp, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { inSlices } from '../../core/slices.js';
import { PartsBuilder, flatMaterial } from '../build.js';
import { rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { campSpot } from './rainforest-camp.js';
import { Craft, mossyBark, toneOf } from './rainforest-craft.js';
import { addModel, modelReady, createTroupe } from './rainforest-troupe.js';

const TAU = Math.PI * 2;

/** Bark, mossy where it faces up, of a living tree, of one long dead and of a vine: colours for Craft's stems. */
const bark = (out, x, y, z, normal) => mossyBark(out, x, y, z, normal[1], { bark: '#8a6f55', furrow: '#54402f' });
const greyBark = (out, x, y, z, normal) =>
  mossyBark(out, x, y, z, normal[1], { bark: '#b3a58c', furrow: '#7d705b', moss: 0.35 });
const vineBark = (out, x, y, z, normal) =>
  mossyBark(out, x, y, z, normal[1], { bark: '#7f6a45', furrow: '#554728', moss: 0.5 });
/** Furrows down a trunk, for Craft's stems. */
const furrowed = (i, turn) => 0.07 * Math.sin(turn * TAU * 3 + i * 0.3) + 0.04 * Math.sin(turn * TAU * 5 + i);

/** Adds what stands still to a place, all of it in one mesh, a slice at a time (see core/slices.js). */
function* standing(group, craft) {
  const mesh = new THREE.Mesh(yield* craft.geometrySlices(), rockMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

/** A bough through `points`, each [x, y, z, r], bending from one to the next. */
function bough(craft, points, sides, color, steps = 4) {
  const path = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
  );
  const last = points.length - 1;
  const stem = Array.from({ length: last * steps + 1 }, (_, i) => {
    const f = i / steps;
    const k = Math.min(last - 1, Math.floor(f));
    return [...path.getPoint(f / last).toArray(), lerp(points[k][3], points[k + 1][3], f - k)];
  });
  craft.tube(stem, sides, color, { swell: furrowed });
}

/** A liana hung from one tree to another: where it is `t` of the way along, sagging by `sag`. */
function hung(a, b, sag) {
  return t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)];
}

/** Draws a liana along `at`: a stem with a thinner one wound round it, leaves along it, and loose ends hanging off it. */
function drawLiana(craft, at, thick, random) {
  const steps = 26;
  const stem = Array.from({ length: steps + 1 }, (_, k) => [...at(k / steps), thick * (0.85 + random() * 0.3)]);
  craft.tube(stem, 6, vineBark);
  const wound = Array.from({ length: steps * 2 + 1 }, (_, k) => {
    const [x, y, z] = at(k / (steps * 2));
    return [
      x + Math.cos(k * 0.9) * thick * 0.3,
      y + Math.sin(k * 0.9) * thick * 1.15,
      z + Math.cos(k * 0.9) * thick * 1.1,
      thick * 0.4,
    ];
  });
  craft.tube(wound, 4, vineBark);
  for (let k = 0; k < 13; k++) {
    const [x, y, z] = at(0.04 + random() * 0.92);
    if (Math.abs(x) + Math.abs(z) < 4.5) continue;
    const long = 0.7 + random() * 1.5;
    const sway = (random() - 0.5) * 0.5;
    craft.tube(
      [
        [x, y, z, thick * 0.3],
        [x + sway, y - long * 0.6, z, thick * 0.2],
        [x + sway * 0.6, y - long, z + sway, thick * 0.12],
      ],
      4,
      vineBark,
    );
    craft.crown([[x + sway * 0.6, y - long, z + sway, 0.36]], [x, y, z], random, {
      leaves: 12,
      size: 0.8,
      flat: 1.2,
      core: false,
    });
  }
  for (let k = 0; k < 9; k++) {
    const [x, y, z] = at(0.03 + random() * 0.94);
    craft.fern([x, y + thick * 0.6, z], 0.5 + random() * 0.35, random, { count: 5, pairs: 3 });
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

/** How the jaguar lies: along its bough, its face turned to whoever comes. */
const ASLEEP = { turn: -Math.PI / 2, high: 1.5, turns: { head: Math.PI + 0.55 } };

export function* animalSlices(kit, sites) {
  const { land } = kit;
  const [, loop] = land.ways;
  const near = { sight: 170 };
  /** The same creatures, with the shapes of the model they are made of got ready first. */
  const of = (name, look, build) =>
    function* (group, obstacles) {
      yield* modelReady(name, look);
      const made = build(group, obstacles);
      return inSlices(made) ? yield* made : made;
    };
  yield* kit.stand(
    'toucans',
    of('toucan', {}, group => toucans(group, sites.snag, land)),
    near,
  );
  yield* kit.stand(
    'macaws',
    of('macaw', {}, group => macaws(group, land)),
    { sight: 260 },
  );
  yield* kit.stand(
    'sloth',
    of('sloth', {}, group => sloth(group, land, loop)),
    near,
  );
  yield* kit.stand(
    'monkeys',
    of('spidermonkey', {}, group => monkeys(group, land, loop)),
    near,
  );
  yield* kit.stand(
    'jaguar',
    of('jaguar', ASLEEP, group => jaguar(group, sites.jaguar, land)),
    near,
  );
  yield* kit.stand(
    'tapirs',
    of('tapir', {}, group => tapirs(group, land)),
    { ...near, roams: 14 },
  );
  yield* kit.stand(
    'frogs',
    of('treefrog', {}, (group, obstacles) => frogs(group, obstacles, land)),
    { sight: 90 },
  );
  yield* kit.stand('ants', group => ants(group, land), { sight: 80 });
  const { court, falls } = land;
  const [ford] = [land.ways[2].path.offset(206, -7)];
  for (const [k, spot] of [{ x: court.x + 4, z: court.z - 6 }, falls.at(-46, -7), ford].entries())
    yield* kit.stand(`butterflies-${k}`, group => butterflies(group, spot, k), { sight: 110 });
}

// --- Birds -------------------------------------------------------------------------------------

function* toucans(group, spot, land) {
  const random = createRandom(8411);
  const base = terrainHeight(spot.x, spot.z);
  const troupe = createTroupe(group, { x: spot.x, y: base, z: spot.z });
  const [road] = land.ways;
  const on = road.path.at(road.path.length - SNAG.back - 14);
  const toRoad = Math.atan2(on.x - spot.x, on.z - spot.z);
  // The dead tree: a pale trunk, bare but for ferns and moss, with boughs out over the ferns towards the road.
  const [sx, sz] = [Math.sin(toRoad), Math.cos(toRoad)];
  const point = (out, y, aside, r) => [sx * out + sz * aside, y, sz * out - sx * aside, r];
  const craft = new Craft();
  bough(
    craft,
    [
      point(0, -0.6, 0, 0.72),
      point(0.05, 0.7, 0, 0.5),
      point(0.25, 4.3, 0, 0.36),
      point(-0.3, 8.6, 0, 0.2),
      point(-0.8, 10.2, 0.3, 0.05),
    ],
    9,
    greyBark,
  );
  bough(
    craft,
    [point(0.2, 4, 0, 0.24), point(1.6, 5.9, 0.4, 0.15), point(3.1, 6.3, 2.2, 0.09), point(3.7, 6.9, 2.9, 0.02)],
    6,
    greyBark,
  );
  bough(craft, [point(1.5, 5.8, 0.4, 0.1), point(2.4, 6.7, 0.1, 0.06), point(3, 7.5, 0.3, 0.02)], 5, greyBark, 3);
  bough(
    craft,
    [point(-0.1, 6.7, 0, 0.18), point(1.1, 7.7, -1.6, 0.12), point(1.8, 7.95, -3.3, 0.06), point(2, 8.4, -4, 0.02)],
    6,
    greyBark,
  );
  bough(craft, [point(-0.2, 7.6, 0, 0.12), point(-1.2, 8.6, 0.9, 0.07), point(-1.7, 9.7, 1.1, 0.02)], 5, greyBark, 3);
  bough(craft, [point(0.12, 2.9, 0, 0.2), point(-0.6, 3.6, -0.7, 0.12), point(-0.8, 3.9, -0.9, 0.08)], 6, greyBark, 2);
  for (const [out, y, aside, size] of [
    [0.1, 4.45, 0.25, 0.9],
    [-0.15, 6.9, -0.1, 0.7],
    [-0.6, 3.75, -0.7, 0.75],
    [2.3, 6.2, 1.2, 0.4],
  ])
    craft.fern(point(out, y, aside, 0).slice(0, 3), size, random, { count: 8 });
  for (const [y, side] of [
    [1.5, 1],
    [1.95, 1.3],
    [2.5, 0.8],
  ])
    craft.shelf(
      point(0.05 + 0.36 * Math.cos(side), y, 0.4 * Math.sin(side), 0).slice(0, 3),
      [sx * Math.cos(side) + sz * Math.sin(side), sz * Math.cos(side) - sx * Math.sin(side)],
      0.34,
      {},
    );
  for (let k = 0; k < 7; k++) {
    const angle = (k / 7) * TAU;
    craft.fern([Math.cos(angle) * 0.75, -0.1, Math.sin(angle) * 0.75], 0.9 + random() * 0.4, random, {
      count: 6,
      lean: [Math.cos(angle) * 0.6, Math.sin(angle) * 0.6],
    });
  }
  yield* standing(group, craft);
  // Each on top of its bough, facing the road.
  const birds = [
    [point(2.45, 6.24, 1.35), 0.5],
    [point(1.45, 7.94, -2.4), -0.3],
    [point(1.05, 5.42, 0.25), 0.1],
  ].flatMap(([at, turn], k) => {
    const pieces = addModel(troupe, 'toucan', null, { high: 0.57 });
    if (!pieces) return [];
    const { body, head } = pieces;
    body.at.set(...at.slice(0, 3));
    body.size.setScalar(1.12);
    return [{ body, head, turn: toRoad + turn, look: 0, tip: 0, next: k + random() * 2, to: 0, tipTo: 0 }];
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
  // Two of the red kind and two of the blue, which are the same bird in other colours.
  const blue = [
    ['#c5342a', '#2f74c0'],
    ['#b92d25', '#edae36'],
    ['#ecb32f', '#3f8ed6'],
  ];
  const birds = [null, null, blue, blue].flatMap((paints, k) => {
    const pieces = addModel(troupe, 'macaw', null, { high: 1, paints });
    if (!pieces) return [];
    const { body } = pieces;
    // The model's left is on this side once it has been turned to face the way it flies.
    const wings = [
      [1, 'l'],
      [-1, 'r'],
    ].map(([side, name]) => ({ side, inner: pieces[`wing.${name}`], outer: pieces[`hand.${name}`] }));
    body.size.setScalar(1.3);
    // They fly two by two, one a little behind the other, as macaws do.
    const pair = k >> 1;
    return [
      {
        body,
        wings,
        start: pair * Math.PI + (k % 2) * 0.16,
        out: 25 + pair * 9 + (k % 2) * 2.4,
        up: pair * 4 + (k % 2) * 0.9,
        beat: 6.6 + k * 0.23,
      },
    ];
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
function* overLoop(group, land, loop, { s, reach, high }, sag) {
  const p = loop.path.at(s);
  const y = land.levelOn(loop, s);
  const troupe = createTroupe(group, { x: p.x, y, z: p.z });
  const [a, b] = [-1, 1].map(side => {
    const q = loop.path.offset(s, side * reach);
    return [q.x - p.x, high + side * 0.7, q.z - p.z];
  });
  const at = hung(a, b, sag);
  const random = createRandom(Math.round(s));
  const craft = new Craft();
  drawLiana(craft, at, 0.125, random);
  yield* standing(group, craft);
  return { troupe, at, along: Math.atan2(b[0] - a[0], b[2] - a[2]) };
}

function* sloth(group, land, loop) {
  const { troupe, at, along } = yield* overLoop(group, land, loop, SLOTH, 1.7);
  // Hanging on its back, its head to one end, arms and legs up over the liana.
  const pieces = addModel(troupe, 'sloth', null, { high: 2.05 });
  if (!pieces) return null;
  const { body, head } = pieces;
  const limbs = ['arm.l', 'arm.r', 'leg.l', 'leg.r'].map(name => pieces[name]);
  body.size.setScalar(1.35);
  let time = 40;
  const creep = () => {
    // There and back along the liana in ten minutes or so, one limb at a time.
    const t = 0.5 + 0.17 * Math.sin(time * 0.011);
    const [x, y, z] = at(t);
    const [x1, y1, z1] = at(t + 0.02);
    body.at.set(x, y + 0.02, z);
    body.turn.set(-Math.atan2(y1 - y, Math.hypot(x1 - x, z1 - z)), along, Math.sin(time * 0.35) * 0.05);
    // It turns its head right round to look, slowly, and lets it loll.
    const look = smoothstep(Math.sin(time * 0.13), -0.2, 0.5);
    head.turn.set(0.3 - 0.35 * look, Math.sin(time * 0.21) * 0.8, lerp(0.9, 0.12, look) * Math.sin(time * 0.09 + 1));
    limbs.forEach((limb, k) => {
      const step = Math.max(0, Math.sin(time * 0.3 + (k * TAU) / 4)) ** 3;
      limb.turn.set((k < 2 ? 0.05 : -0.05) + step * 0.35 * (k < 2 ? 1 : -1), 0, 0);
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

function* monkeys(group, land, loop) {
  const { troupe, at, along } = yield* overLoop(group, land, loop, MONKEYS, 1.6);
  const family = [
    { size: 1.35, start: 0 },
    { size: 1.15, start: 0.11 },
    { size: 0.8, start: 0.19 },
  ].flatMap(({ size, start }) => {
    const pieces = addModel(troupe, 'spidermonkey', null, { high: 2.05 });
    if (!pieces) return [];
    const { body, head, tail } = pieces;
    body.size.setScalar(size);
    return [
      {
        body,
        head,
        tail,
        arms: [pieces['arm.r'], pieces['arm.l']],
        legs: [pieces['leg.r'], pieces['leg.l']],
        size,
        start,
      },
    ];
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
        arm.turn.set(-reach, 0, 0);
      });
      legs.forEach((leg, k) =>
        leg.turn.set(0.05 + Math.sin(hand * Math.PI + k * 2) * 0.35 * moves, 0, (k ? 1 : -1) * 0.08),
      );
      tail.turn.set(0.05 + lean * 0.3 * moves, 0, Math.sin(time * 1.4 + size * 9) * 0.25);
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

function* jaguar(group, spot, land) {
  const base = terrainHeight(spot.x, spot.z);
  const troupe = createTroupe(group, { x: spot.x, y: base, z: spot.z });
  const on = land.ways[1].path.at(JAGUAR.s - 6);
  // The bough lies across the line it is seen along.
  const facing = Math.atan2(on.x - spot.x, on.z - spot.z);
  const frame = troupe.add(null, [0, 0, 0]);
  frame.turn.y = facing;
  const random = createRandom(8419);
  const craft = new Craft();
  bough(
    craft,
    [
      [0.5, -0.8, -0.5, 1.35],
      [0.25, 0.8, -0.2, 0.98],
      [0.1, 2.4, 0, 0.78],
      [0, 5.4, 0, 0.64],
      [-0.7, 9, -0.5, 0.45],
      [-1.6, 12.8, -1, 0.22],
    ],
    11,
    bark,
  );
  const seat = [
    [-0.2, 4.4, 0, 0.6],
    [1.3, 5.2, 0.25, 0.46],
    [3, 5.52, 0.36, 0.38],
    [6.3, 5.98, 0.22, 0.27],
    [8.4, 7.6, -0.6, 0.1],
  ];
  bough(craft, seat, 9, bark);
  bough(
    craft,
    [
      [-0.4, 7.6, -0.3, 0.3],
      [-2, 9.6, 0.2, 0.2],
      [-3.6, 11.8, -0.4, 0.09],
    ],
    7,
    bark,
  );
  bough(
    craft,
    [
      [5.6, 5.86, 0.24, 0.16],
      [6.8, 6.9, -0.7, 0.1],
      [7.7, 8.4, -1.4, 0.04],
    ],
    6,
    bark,
    3,
  );
  yield 'jaguar';
  // Buttresses at its foot, and roots out over the ground.
  for (const angle of [0.4, 1.5, 2.7, 3.9, 5.2]) {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    bough(
      craft,
      [
        [0.2 + dx * 0.5, 2, dz * 0.5 - 0.15, 0.2],
        [0.35 + dx * 1.2, 0.7, dz * 1.2 - 0.3, 0.27],
        [0.4 + dx * 2.3, -0.1, dz * 2.3 - 0.4, 0.2],
        [0.4 + dx * 3.4, -0.6, dz * 3.4 - 0.4, 0.08],
      ],
      6,
      bark,
      3,
    );
  }
  craft.crown(
    [
      [-1.8, 13, -1.2, 2.8],
      [-3.7, 12.2, -0.4, 2.1],
      [0.5, 12.6, -2, 2.2],
      [8.8, 8.2, -0.7, 1.7],
      [7.6, 8.8, -1.4, 1.3],
    ],
    [1, 10, -1],
    random,
    { leaves: 44, size: 0.36 },
  );
  yield 'jaguar';
  // What grows along the bough: ferns, and moss and creepers let down from it.
  for (const [x, y, size] of [
    [1.2, 5.6, 1],
    [2, 5.75, 0.7],
    [6.7, 6.5, 0.6],
    [0.2, 5, 0.8],
  ])
    craft.fern([x, y, 0.3], size, random, { count: 8, lean: [0, 0.3] });
  for (const [from, to, hang] of [
    [1, 2.4, 1.1],
    [5.8, 7, 1.5],
  ])
    craft.creeper([from, 5.05 + from * 0.13, 0.62], [to, 5.05 + to * 0.13, 0.55], [0, 0, 1], {
      hang,
      random,
      size: 0.3,
    });
  yield 'jaguar';
  craft.moved(new THREE.Matrix4().makeRotationY(facing));
  yield* standing(group, craft);
  // Asleep along it, its right side to whoever comes, and its face turned to them.
  const pieces = addModel(troupe, 'jaguar', frame, ASLEEP);
  if (!pieces) return null;
  const { body, head, tail, tip } = pieces;
  body.at.set(4.3, 6, 0.3);
  body.size.setScalar(1.4);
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
      head.at.y = head.rest.y + lerp(-0.12, 0.08, up) + Math.sin(time * 1.3) * 0.01;
      const look = player ? clamp(Math.atan2(player.x - spot.x, player.z - spot.z) - facing, -0.9, 0.9) : 0;
      head.turn.set(lerp(0.2, 0.05, up), (look - 0.3) * up, lerp(-0.25, 0, up));
      body.size.y = 1.4 * (1 + Math.sin(time * 1.3) * 0.012);
      tail.turn.set(0, 0, Math.sin(time * 0.7) * 0.16);
      tip.turn.set(0, 0, 0.1 + Math.sin(time * 0.7 - 0.8) * 0.5);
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
  const tapir = (size, options) => {
    const pieces = addModel(troupe, 'tapir', null, options);
    if (!pieces) return null;
    const { body, head } = pieces;
    body.size.setScalar(size);
    const legs = ['fr', 'fl', 'rr', 'rl'].map(leg => pieces[`leg.${leg}`]);
    return { body, head, legs, size, step: 0, at: 0, turn: 0, down: 0, x: middle.x, z: middle.z };
  };
  const mother = tapir(1.2, { without: ['stripes'] });
  // Her calf is browner, and has the stripes and spots that it will lose as it grows.
  const calf = tapir(0.66, {
    paints: [
      ['#6a574a', '#8f6440'],
      ['#a08a77', '#c49a6c'],
      ['#54443a', '#6f4c31'],
    ],
  });
  if (!mother) return null;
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
        one.head.at.y = one.head.rest.y - one.down * 0.16;
        Object.assign(colliders[k], { x: one.x, z: one.z });
      }
      troupe.pose();
    },
  };
}

/**
 * A great fallen trunk, 8 m long and lying `along`, that the forest is taking back: bark in ridges, hollow
 * and splintered at its ends, moss over the top and hanging down its sides, ferns and shelves of fungus.
 */
function* fallenLog(random, along) {
  const craft = new Craft();
  const rotten = (out, x, y, z, normal, i, turn) => {
    const ridge = Math.cos(turn * TAU * 12) * 0.7 + (valueNoise(z * 1.7, turn * 9, 8423) - 0.5) * 1.4;
    out.copy(toneOf('#a5825c')).lerp(toneOf('#38281c'), smoothstep(ridge, -0.4, 0.6) * 0.85);
    out.lerp(toneOf('#a87f55'), smoothstep(valueNoise(z * 1.1, y * 2.3, 8429), 0.62, 0.8) * 0.6);
    const patch = valueNoise(x * 1.4 + 4, z * 1.1, 8431);
    out.lerp(
      toneOf(patch > 0.6 ? '#7a9540' : patch > 0.4 ? '#678438' : '#506d2e'),
      smoothstep(normal[1] + (patch - 0.5) * 0.9, 0.42, 0.85) * 0.95,
    );
    // Dark and wet where it lies on the ground.
    return out.multiplyScalar(lerp(0.55, 1, smoothstep(y, -0.15, 0.4)));
  };
  const ridges = (i, turn) => -0.055 * Math.cos(turn * TAU * 12) + (valueNoise(i * 0.8, turn * 5, 8437) - 0.5) * 0.13;
  const steps = 15;
  const stem = Array.from({ length: steps + 1 }, (_, k) => {
    const u = lerp(-4, 4, k / steps);
    return [Math.sin(u * 0.5) * 0.1, 0.42 + 0.03 * Math.sin(u), u, lerp(0.72, 0.6, k / steps)];
  });
  const rings = craft.tube(stem, 24, rotten, { swell: ridges, close: false });
  yield 'log';
  // Broken off in splinters round a hollow.
  for (const [ring, way] of [
    [rings[0], -1],
    [rings.at(-1), 1],
  ]) {
    const middle = stem[way < 0 ? 0 : steps];
    const wood = toneOf('#b98d5c');
    const tips = ring.map(({ at }, k) =>
      at.map((value, c) =>
        c === 2 ? value + way * (k % 2 ? 0.08 : 0.2 + random() * 0.4) : lerp(value, middle[c], 0.1),
      ),
    );
    const inner = ring.map(({ at }) =>
      at.map((value, c) => (c === 2 ? value - way * 0.5 : lerp(value, middle[c], 0.38))),
    );
    const out = [0, 0.2, way];
    ring.forEach((corner, k) => {
      const n = (k + 1) % ring.length;
      const turnsOut = (p, q, r, normals, colors) =>
        way > 0
          ? craft.tri([p, q, r], normals, colors)
          : craft.tri([p, r, q], normals, Array.isArray(colors) ? [colors[0], colors[2], colors[1]] : colors);
      turnsOut(corner.at, ring[n].at, tips[k], corner.out, [corner.tone, ring[n].tone, wood]);
      turnsOut(ring[n].at, tips[n], tips[k], corner.out, [ring[n].tone, wood, wood]);
      turnsOut(tips[k], tips[n], inner[k], out, [wood, wood, toneOf('#4b3423')]);
      turnsOut(tips[n], inner[n], inner[k], out, [wood, toneOf('#4b3423'), toneOf('#4b3423')]);
      turnsOut(inner[k], inner[n], [middle[0], middle[1], middle[2] - way * 0.6], out, toneOf('#20160f'));
    });
  }
  // The stub of a bough, and roots or boughs of it lying by.
  craft.tube(
    [
      [0.4, 0.7, -2.9, 0.24],
      [0.8, 1, -3.1, 0.18],
      [1, 1.25, -3.2, 0.13],
    ],
    8,
    rotten,
  );
  craft.tube(
    [
      [-0.45, 0.75, 2.1, 0.17],
      [-0.75, 1.15, 2.4, 0.11],
      [-0.85, 1.7, 2.7, 0.04],
    ],
    6,
    rotten,
  );
  yield 'log';
  // Moss in thick sheets that hang down its sides.
  for (const side of [-1, 1])
    for (let u = -3.7; u < 3.3; ) {
      const long = 0.8 + random() * 1.5;
      if (random() < 0.74)
        craft.drape([side * 0.47, 0.99, u], [side * 0.45, 0.97, Math.min(3.8, u + long)], [side, 0, 0], {
          back: 0.6,
          hang: 0.4 + random() * 0.45,
          thick: 0.08,
          random,
        });
      u += long + random() * 0.4;
    }
  yield 'log';
  // Fungus in tiers on the side that is seen, and ferns out of the top and round the foot.
  const seen = -1;
  for (const [u, y, r] of [
    [-1.9, 0.4, 0.27],
    [-1.62, 0.6, 0.21],
    [-1.75, 0.22, 0.2],
    [1.2, 0.5, 0.3],
    [1.5, 0.3, 0.23],
    [0.95, 0.28, 0.18],
    [3.1, 0.52, 0.2],
  ])
    craft.shelf([seen * Math.sqrt(Math.max(0.05, 0.42 - (y - 0.42) ** 2)) * 1.08, y, u], [seen, 0], r, { thick: 0.06 });
  for (const [x, y, u, size] of [
    [0.1, 1.05, -3.3, 0.85],
    [0.2, 1.06, -0.4, 0.6],
    [0.05, 1.05, 2.1, 0.95],
    [0.15, 1.02, 3.5, 0.6],
    [-0.75, 0, -3.4, 0.9],
    [-0.8, 0, -0.5, 0.65],
    [-0.8, 0, 2.6, 0.85],
    [0.85, 0, 1, 0.9],
    [0.85, 0, -2, 1],
  ])
    craft.fern([x, y, u], size, random, { count: 9, pairs: 5, lean: [Math.sign(x) * 0.5, 0] });
  yield 'log';
  /** How high its top is `u` metres along, with the moss on it. */
  const topAt = u => {
    const k = clamp(Math.round(((u + 4) / 8) * steps), 1, steps - 1);
    return Math.max(...[k - 1, k, k + 1].flatMap(near => rings[near].map(({ at }) => at[1])));
  };
  return { craft: craft.moved(new THREE.Matrix4().makeRotationY(along)), topAt };
}

function* frogs(group, obstacles, land) {
  const random = createRandom(8431);
  const p = land.ways[2].path.offset(212, 6.4);
  const on = land.ways[2].path.at(212);
  const base = terrainHeight(p.x, p.z);
  const troupe = createTroupe(group, { x: p.x, y: base, z: p.z });
  const toWay = Math.atan2(on.x - p.x, on.z - p.z);
  const along = toWay + Math.PI / 2;
  const [ax, az] = [Math.sin(along), Math.cos(along)];
  const { craft, topAt } = yield* fallenLog(random, along);
  yield* standing(group, craft);
  obstacles.push({ ax: p.x - ax * 3.6, az: p.z - az * 3.6, bx: p.x + ax * 3.6, bz: p.z + az * 3.6, radius: 0.75 });
  const list = [-2.4, -1.1, 0.5, 1.4, 2.8].flatMap((u, k) => {
    const pieces = addModel(troupe, 'treefrog');
    if (!pieces) return [];
    const { body } = pieces;
    const y = topAt(u);
    body.at.set(ax * u, y, az * u);
    body.turn.y = toWay + (random() - 0.5) * 1.3;
    body.size.setScalar(0.92);
    return [{ body, y, turn: body.turn.y, hop: 0, next: 2 + k * 1.7 + random() * 3 }];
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
        frog.body.at.y = frog.y + Math.sin(t * Math.PI) * 0.35 * (frog.hop > 0 ? 1 : 0);
        frog.body.turn.y = frog.hop > 0 ? lerp(frog.from, frog.turn, t) : frog.turn;
        // Not all of them at once, to have fewer to move.
        const breathes = Math.sin(time * 0.6 + k * 1.3) > 0.2 ? Math.sin(time * 7 + k * 2) : 0;
        frog.body.size.y = 0.92 * (1 + breathes * 0.03);
      });
      troupe.pose();
    },
  };
}

/**
 * Half of a butterfly, 0.17 m from its body to the tip of its wing: a fore wing and a hind wing, each a
 * shining blue that pales outwards within a dark edge, and brown with pale eyes underneath.
 */
function butterflyWing(side) {
  const craft = new Craft();
  const [bright, pale, edge] = ['#1f7fe8', '#5fb4f7', '#151c33'].map(toneOf);
  const [brown, eye] = ['#7a5a3e', '#e3cf9e'].map(toneOf);
  const wings = [
    // The fore wing, its long front edge first, then the hind wing, each round from where it joins the body.
    {
      root: [0.004, 0.03],
      rim: [
        [0.05, 0.1],
        [0.115, 0.142],
        [0.165, 0.138],
        [0.172, 0.105],
        [0.15, 0.055],
        [0.125, 0.01],
        [0.06, 0.0],
      ],
    },
    {
      root: [0.004, 0.0],
      rim: [
        [0.06, 0.004],
        [0.12, 0.004],
        [0.138, -0.03],
        [0.128, -0.075],
        [0.095, -0.115],
        [0.055, -0.118],
        [0.02, -0.075],
      ],
    },
  ];
  for (const { root, rim } of wings) {
    const at = ([x, z], y = 0) => [side * x, y, z];
    const inner = rim.map(([x, z]) => [lerp(root[0], x, 0.76), lerp(root[1], z, 0.76)]);
    for (let k = 0; k + 1 < rim.length; k++) {
      const faces = [
        [root, inner[k], inner[k + 1], [bright, pale, pale], [brown, brown, k % 3 ? brown : eye]],
        [inner[k], rim[k], rim[k + 1], edge, brown],
        [inner[k], rim[k + 1], inner[k + 1], edge, brown],
      ];
      for (const [p, q, r, over, under] of faces) {
        const turned = side > 0;
        const flip = list => (Array.isArray(list) ? [list[0], list[2], list[1]] : list);
        const up = [at(p), at(q), at(r)];
        craft.tri(turned ? up : flip(up), [0, 1, 0], turned ? over : flip(over));
        const down = [at(p, -0.002), at(q, -0.002), at(r, -0.002)];
        craft.tri(turned ? flip(down) : down, [0, -1, 0], turned ? flip(under) : under);
      }
    }
  }
  return craft.geometry();
}

function butterflies(group, spot, seed) {
  const random = createRandom(8443 + seed * 17);
  const base = terrainHeight(spot.x, spot.z);
  const troupe = createTroupe(group, { x: spot.x, y: base, z: spot.z });
  const list = Array.from({ length: 9 }, () => {
    const trunk = new Craft();
    trunk.tube(
      [
        [0, 0, -0.1, 0.005],
        [0, 0, 0, 0.011],
        [0, 0.004, 0.07, 0.009],
        [0, 0.008, 0.095, 0.004],
      ],
      5,
      '#1d1a1e',
    );
    const body = troupe.add(null, [0, 0, 0], trunk.geometry());
    const wings = [-1, 1].map(side => troupe.add(body, [side * 0.006, 0.006, 0], butterflyWing(side)));
    // A little larger than life, to be seen from a car at all.
    body.size.setScalar(1.15 + random() * 0.45);
    return {
      body,
      wings,
      a: random() * TAU,
      b: random() * TAU,
      reach: 2.5 + random() * 6,
      up: 1.1 + random() * 1.8,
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
function* ants(group, land) {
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
  const craft = new Craft();
  const earth = (out, x, y, z, ny) => {
    out.copy(toneOf('#b06a3c')).lerp(toneOf('#7d4527'), valueNoise(x * 3 + y * 2, z * 3, 8453));
    return out.lerp(toneOf('#d08d56'), smoothstep(ny, 0.6, 1) * 0.5);
  };
  for (let k = 0; k < 8; k++) {
    const [out, turn] = [k ? 0.62 + (k % 3) * 0.12 : 0, k * 0.9];
    const [px, pz] = [home.x + Math.sin(turn) * out, home.z + Math.cos(turn) * out];
    const size = k ? 0.36 + (k % 3) * 0.08 : 0.68;
    craft.egg(
      [px - middle.x, terrainHeight(px, pz) - base, pz - middle.z],
      [size, size * (k ? 0.62 : 0.95), size],
      earth,
      { detail: 2, lumps: 0.24, seed: k * 3 },
    );
  }
  yield* standing(group, craft);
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
