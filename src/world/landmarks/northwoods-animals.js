// The northwoods' animals. Caribou go over the track in a long line, one after another, when a car
// comes up to them, and it has to wait; a moose and another stand in the beavers' pond with their
// heads down; a bear fishes at the rapids with her two cubs, where the salmon jump; a lynx watches from
// its boulder by the ridge and slips away; wolves trot along the river's far bars, an eagle turns over
// the water, a beaver swims its round and swans rest on a lake. All of them are modelled in Blender (see
// models/README.md) and each kind is drawn in one call; the blocks here stand in where a model can't be had.
import * as THREE from 'three';
import { angleDelta, clamp, createRandom, damp, smoothstep } from '../../core/math.js';
import { animalKit, createFlock } from '../animals.js';
import { ANIMAL_BEVEL, PartsBuilder, vertexColorMaterial } from '../build.js';
import {
  beaverSwimming,
  critterMaterial,
  lynxSitting,
  lynxWalking,
  rockOf,
  swan,
  wholeModel,
} from '../critterparts.js';
import { createDodge, stepDodge } from '../dodge.js';
import { NORTHWOODS, NORTHWOODS_LIE } from '../northwoods.js';
import { createPath } from '../path.js';
import { terrainHeight } from '../terrain.js';
import { eagle } from '../wildlife.js';
import { createTroop } from './northwoods-kit.js';

const { lakes, rapids, riverAt } = NORTHWOODS_LIE;
const TAU = Math.PI * 2;

const stick = (p, w, h, d, color, at) => p.add(new THREE.BoxGeometry(w, h, d), color, at);

/** The caribou in their autumn coats, from blocks: brown, with a white neck and rump, and tall antlers that sweep back and up. */
const CARIBOU = {
  body: p =>
    p
      .box(1.7, 0.74, 0.58, '#665b50', { y: 1.32 })
      .box(0.5, 0.62, 0.6, '#cfc6b4', { x: 0.72, y: 1.36, rz: 0.35 })
      .box(1.2, 0.18, 0.5, '#b7ab98', { x: -0.05, y: 0.96 })
      .box(0.2, 0.4, 0.44, '#e4ddcf', { x: -0.84, y: 1.36 }),
  head: p => {
    p.box(0.42, 0.66, 0.34, '#d6cebd', { x: 0.1, y: 0.16, rz: -0.6 })
      .box(0.56, 0.27, 0.26, '#574c43', { x: 0.52, y: 0.42, rz: -0.24 })
      .box(0.12, 0.17, 0.2, '#c9bfae', { x: 0.8, y: 0.34, rz: -0.24 });
    for (const side of [-1, 1]) {
      const at = (x, y, z, rz, rx = 0) => ({ x, y, z: side * z, rz, rx: side * rx });
      stick(p, 0.05, 0.13, 0.12, '#574c43', at(0.28, 0.56, 0.17, 0.2, 0.8));
      stick(p, 0.06, 0.5, 0.05, '#b8a17c', at(0.28, 0.78, 0.2, 0.5, 0.4));
      stick(p, 0.05, 0.6, 0.05, '#c3ad88', at(0.11, 1.22, 0.36, 0.12, 0.28));
      stick(p, 0.05, 0.42, 0.04, '#cdb893', at(0.2, 1.62, 0.44, -0.55, 0.1));
      stick(p, 0.04, 0.26, 0.04, '#cdb893', at(0.02, 1.6, 0.44, 0.7, 0.1));
      stick(p, 0.04, 0.22, 0.04, '#cdb893', at(0.4, 1.86, 0.45, 0.1));
      stick(p, 0.3, 0.12, 0.03, '#cdb893', at(0.52, 0.74, 0.07, 0.4));
    }
    return p;
  },
  leg: p => p.box(0.15, 0.96, 0.15, '#554b43', { y: -0.46 }).box(0.16, 0.12, 0.17, '#37302a', { x: 0.02, y: -0.96 }),
  hip: 1.0,
  feet: [0.6, 0.18],
  neck: [0.86, 1.5],
};

/** A wolf built from blocks: drawn if its model can't be had. */
const WOLF = {
  body: p =>
    p
      .box(1.45, 0.6, 0.55, '#7d7f79', { y: 1.02 })
      .box(0.55, 0.5, 0.6, '#b4b2a6', { x: 0.55, y: 0.92 })
      .box(0.5, 0.42, 0.62, '#66675f', { x: 0.45, y: 1.32 })
      .box(0.9, 0.24, 0.24, '#74756e', { x: -1.0, y: 0.9, rz: 0.55 }),
  head: p =>
    p
      .box(0.46, 0.42, 0.42, '#7d7f79', { x: 0.12, y: 0.06 })
      .box(0.34, 0.2, 0.24, '#b4b2a6', { x: 0.46, y: -0.04 })
      .box(0.1, 0.24, 0.12, '#66675f', { x: 0.02, y: 0.36, z: 0.13 })
      .box(0.1, 0.24, 0.12, '#66675f', { x: 0.02, y: 0.36, z: -0.13 }),
  leg: p => p.box(0.14, 0.8, 0.14, '#66675f', { y: -0.4 }),
  hip: 0.8,
  feet: [0.5, 0.17],
  neck: [0.78, 1.32],
};

/** A bull moose, from blocks: high in the shoulder, long in the face, with broad flat antlers and pale legs. */
const MOOSE = {
  body: p =>
    p
      .box(1.9, 1.0, 0.8, '#5f4937', { x: -0.12, y: 1.92, rz: 0.06 })
      .box(0.95, 1.2, 0.86, '#594433', { x: 0.62, y: 2.08 })
      .box(0.7, 0.36, 0.6, '#6b533f', { x: 0.55, y: 2.72, rz: 0.12 })
      .box(0.5, 0.7, 0.7, '#6b533f', { x: -0.95, y: 1.86 }),
  head: p => {
    p.box(0.62, 0.62, 0.46, '#594433', { x: 0.12, y: 0.0, rz: -0.35 })
      .box(0.92, 0.42, 0.36, '#4f3c2e', { x: 0.66, y: -0.2, rz: -0.42 })
      .box(0.36, 0.38, 0.4, '#6b5545', { x: 1.04, y: -0.42, rz: -0.3 })
      .box(0.12, 0.42, 0.1, '#4a382b', { x: 0.42, y: -0.56 });
    for (const side of [-1, 1]) {
      p.box(0.1, 0.12, 0.34, '#5f4937', { x: 0.06, y: 0.3, z: side * 0.32, rx: side * -0.3 });
      stick(p, 0.1, 0.09, 0.4, '#b59d74', { x: 0.24, y: 0.38, z: side * 0.34, rx: side * -0.25 });
      stick(p, 0.62, 0.06, 0.56, '#c8b48c', { x: 0.16, y: 0.6, z: side * 0.74, rx: side * -0.62, ry: side * 0.2 });
      for (let k = 0; k < 5; k++)
        stick(p, 0.055, 0.34, 0.055, '#d3c19b', {
          x: 0.46 - k * 0.15,
          y: 0.88 + Math.sin(k * 0.8) * 0.08,
          z: side * (0.98 + 0.03 * k),
          rx: side * 0.3,
          rz: 0.25 - k * 0.13,
        });
      stick(p, 0.32, 0.05, 0.06, '#d3c19b', { x: 0.56, y: 0.5, z: side * 0.56, rz: 0.5 });
    }
    return p;
  },
  leg: p => p.box(0.22, 0.8, 0.22, '#6f5946', { y: -0.3 }).box(0.16, 0.95, 0.16, '#b3a48c', { y: -1.06 }),
  hip: 1.52,
  feet: [0.76, 0.26],
  neck: [1.0, 2.34],
};

/** A brown bear of these rivers, from blocks: honey-coloured along the back and the hump, darker in the legs. */
const BEARS = {
  body: p =>
    p
      .box(2.2, 1.05, 1.02, '#795a3d', { y: 1.4 })
      .box(0.95, 0.5, 0.86, '#94724d', { x: 0.52, y: 2.0, rz: 0.06 })
      .box(1.3, 0.24, 0.8, '#8a6944', { x: -0.4, y: 1.92 })
      .box(0.75, 0.86, 0.96, '#6d5037', { x: -0.92, y: 1.38 })
      .box(0.22, 0.22, 0.24, '#6d5037', { x: -1.32, y: 1.7 }),
  head: p => {
    p.box(0.74, 0.68, 0.7, '#87663f', { x: 0.3, y: 0.05, rz: -0.12 })
      .box(0.44, 0.3, 0.36, '#a5835a', { x: 0.76, y: -0.1 })
      .box(0.13, 0.12, 0.18, '#231c17', { x: 0.99, y: -0.03 });
    for (const side of [-1, 1])
      p.box(0.15, 0.18, 0.15, '#6d5037', { x: 0.1, y: 0.44, z: side * 0.28 }).box(0.06, 0.07, 0.06, '#231c17', {
        x: 0.65,
        y: 0.13,
        z: side * 0.24,
      });
    return p;
  },
  leg: p => p.box(0.42, 0.95, 0.42, '#60462f', { y: -0.44 }).box(0.5, 0.14, 0.52, '#4a3626', { x: 0.05, y: -0.86 }),
  hip: 0.93,
  feet: [0.78, 0.31],
  neck: [1.08, 1.5],
};

const facing = (dx, dz) => Math.atan2(-dz, dx);
const AWAY = { x: Infinity, z: Infinity };

/**
 * `count` animals of the model `name`, or built from the blocks of `kind` if it can't be had, which keep
 * within `reach` metres of `middle`. Between `begin(player)` and `end()`, `pose(i, one, dt)` sets one: `one` is
 * what a troop is told of it (see createTroop), and a flock takes from it what it needs (see pose in
 * animals.js), its stride and the ground under its feet being its own affair. `graze` is how far a head is
 * lowered to be down in the grass.
 */
function createBand(group, name, kind, count, middle, reach, seed) {
  const kit = animalKit(name);
  if (!kit) {
    const troop = createTroop(group, kind, count, middle, reach);
    return { graze: 1.35, begin() {}, pose: (i, one) => troop.pose(i, one), end: () => troop.flush() };
  }
  const flock = createFlock(group, kit, count, { seed });
  return {
    graze: kit.graze,
    begin: player => flock.begin(player ?? AWAY),
    pose: (i, one, dt) => flock.place(i, one, dt),
    end: () => flock.end(),
  };
}

// --- The caribou --------------------------------------------------------------------------

const COUNT = 13;
const GAP = 4.6;
/** The way they go: over the open tundra from the west to the shore of the farthest lake. */
const CROSSING = createPath(
  [
    [408, -2398],
    [440, -2412],
    [472, -2428],
    [506, -2438],
    [540, -2436],
    [560, -2420],
    [592, -2412],
    [628, -2432],
    [640, -2452],
  ],
  { spacing: 1 },
);

export function buildCaribou(group) {
  const loop = NORTHWOODS.ways.find(way => way.id === 'northwoods-loop').path;
  const band = createBand(group, 'caribou', CARIBOU, COUNT, { x: 520, z: -2430 }, 140, 7951);
  // Where their way goes over the track.
  const over = CROSSING.samples.reduce(
    (best, p) => {
      const d = loop.isNear(p.x, p.z, 6) ? loop.nearest(p.x, p.z).distance : 99;
      return d < best.d ? { d, s: p.s, x: p.x, z: p.z } : best;
    },
    { d: 99, s: 0, x: 0, z: 0 },
  );
  const line = (COUNT - 1) * GAP;
  // The line stands with its head a little short of the track, on one side or the other.
  const [WEST, EAST] = [over.s - 11, over.s + 11];
  const random = createRandom(7951);
  const herd = Array.from({ length: COUNT }, (_, i) => ({
    s: WEST - i * GAP,
    side: (random() - 0.5) * 1.6,
    size: i % 5 === 4 ? 0.72 : 0.94 + random() * 0.16,
    pace: 0,
    stride: random() * 9,
    heading: 0,
    nod: 0,
    graze: random() * 9,
    dodge: createDodge(),
  }));
  /** Where each of them is just now. */
  const places = herd.map(() => ({ x: 0, z: 0 }));
  let way = 1;
  let going = false;
  let time = 0;
  let waited = 0;
  return {
    over,
    places,
    getState: () => ({ going, way, on: herd.filter(one => Math.abs(one.s - over.s) < 4).length }),
    update(dt, _night, player) {
      time += dt;
      const from = player ? Math.hypot(player.x - over.x, player.z - over.z) : Infinity;
      const moving = player && Math.abs(player.speed ?? 0) > 1;
      waited = going ? 0 : waited + dt;
      if (!going && waited > 25 && from < 85) going = true;
      let there = true;
      band.begin(player);
      herd.forEach((one, i) => {
        // Going back the other way the last goes first.
        const rank = way > 0 ? i : COUNT - 1 - i;
        const goal = way > 0 ? EAST + line - rank * GAP : WEST - line + rank * GAP;
        const left = (goal - one.s) * way;
        const short = (over.s - one.s) * way;
        let pace = going && left > 0.2 ? 1.45 : 0;
        // Those still short of the track stop for a car that is nearly there, and those on it hurry off.
        if (moving && from < 16 && short > 3.4 && short < 9) pace = 0;
        if (pace && from < 22 && Math.abs(short) < 3.4) pace = 3;
        // Nobody walks into the one in front.
        const ahead = herd[way > 0 ? i - 1 : i + 1];
        if (ahead && (ahead.s - one.s) * way < GAP * 0.72) pace = Math.min(pace, 0.4);
        if (left > 0.2) there = false;
        one.pace = damp(one.pace, pace, 2.2, dt);
        one.s += one.pace * way * dt;
        const p = CROSSING.offset(clamp(one.s, 0, CROSSING.length), one.side);
        const place = player
          ? stepDodge(one.dodge, p.x, p.z, { x: player.x, z: player.z, vx: player.vx ?? 0, vz: player.vz ?? 0 }, dt)
          : p;
        Object.assign(places[i], { x: place.x, z: place.z });
        const walking = one.pace > 0.25;
        const want = place.facing ?? (walking ? facing(p.dx * way, p.dz * way) : one.heading);
        one.heading += angleDelta(one.heading, want) * Math.min(1, dt * 3);
        const speed = place.moving === 'run' ? 5 : Math.max(one.pace, place.moving ? 1 : 0);
        one.stride += dt * (speed * 2.6 + 0.001);
        // Standing, they graze and look up by turns.
        const down = !walking && Math.sin(time * 0.23 + one.graze) > -0.2 && from > 14 ? band.graze : 0.06;
        one.nod = damp(one.nod, down, 1.5, dt);
        const { x, z } = places[i];
        const { heading, size: scale, nod, stride } = one;
        band.pose(
          i,
          { x, y: terrainHeight(x, z), z, heading, scale, nod, stride, pace: clamp(speed / 1.4, 0, 1.25) },
          dt,
        );
      });
      if (going && there) {
        going = false;
        way = -way;
      }
      band.end();
    },
  };
}

// --- The moose and the beaver -------------------------------------------------------------

export function buildPond(group) {
  const { level } = lakes.beavers;
  const band = createBand(group, 'moose', MOOSE, 2, lakes.beavers, 60, 7019);
  const moose = [
    { x: 939, z: -2707, heading: 2.2, scale: 1.05, at: 0 },
    { x: 985, z: -2713, heading: -2.5, scale: 0.92, at: 7 },
  ].map(one => {
    // Blocks stand no deeper in the pond than this; the models stand on its bed.
    const y = Math.max(terrainHeight(one.x, one.z), level - 0.65);
    return { ...one, y, nod: 0.4, look: 0, steady: true };
  });
  const beaver = beaverSwimming();
  const swimmer = new THREE.Mesh(beaver, critterMaterial(beaver));
  group.add(swimmer);
  let time = 0;
  return {
    update(dt, _night, player) {
      time += dt;
      band.begin(player);
      moose.forEach((one, i) => {
        // Heads under for a good while, then up, dripping, to look about; and at a car close by.
        const cycle = (time + one.at) % 19;
        const car = player ? Math.hypot(player.x - one.x, player.z - one.z) : Infinity;
        const near = car < 48 && Math.abs(player.speed ?? 0) > 0.5;
        one.nod = damp(one.nod, near || cycle > 12 ? -0.05 : 1.05, 1.1, dt);
        const turn = near
          ? clamp(angleDelta(one.heading, facing(player.x - one.x, player.z - one.z)), -0.9, 0.9)
          : cycle > 14
            ? 0.45 * Math.sin(cycle)
            : 0;
        one.look = damp(one.look, turn, 1.3, dt);
        band.pose(i, one, dt);
      });
      band.end();
      const a = time * 0.055;
      const { x, z } = lakes.beavers;
      swimmer.position.set(x + 6 + Math.cos(a) * 21, level + 0.02, z + 3 + Math.sin(a) * 9);
      swimmer.rotation.y = facing(-Math.sin(a) * 21, Math.cos(a) * 9);
    },
  };
}

// --- The bears and the salmon -------------------------------------------------------------

/** Where the bear stands, in the edge of the rapids. */
export const BEAR = { x: 941, z: -2571.5 };

/** A salmon in its red coat, its nose along +X and its middle on the origin. */
function salmon() {
  const modelled = wholeModel('salmon', -0.3);
  if (modelled) return modelled;
  return new PartsBuilder({ bevel: ANIMAL_BEVEL })
    .add(new THREE.IcosahedronGeometry(0.3, 1), (_x, y) => (y > 0.08 ? '#7d8064' : y > -0.1 ? '#b0584a' : '#d8cbb6'), {
      sx: 1.75,
      sy: 0.72,
      sz: 0.46,
    })
    .box(0.26, 0.38, 0.05, '#8a5a4c', { x: -0.58 })
    .box(0.2, 0.14, 0.04, '#8a5a4c', { x: -0.05, y: 0.24 })
    .geometry();
}

export function buildRapids(group) {
  const level = riverAt(BEAR.x, BEAR.z).level;
  const band = createBand(group, 'bear', BEARS, 3, BEAR, 24, 7027);
  const FISH = 3;
  const leaping = salmon();
  const fish = new THREE.InstancedMesh(leaping, critterMaterial(leaping), FISH);
  const drops = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.075, 0),
    new THREE.MeshLambertMaterial({ color: '#eef4f3', flatShading: true }),
    FISH * 7,
  );
  const about = new THREE.Sphere(new THREE.Vector3(943, level + 1, -2582), 20);
  fish.boundingSphere = drops.boundingSphere = about;
  group.add(fish, drops);
  const random = createRandom(7963);
  const leaps = Array.from({ length: FISH }, (_, i) => ({ wait: 1 + i * 2.1, t: 0, x: 943, z: -2580, y: 0, turn: 0 }));
  const dummy = new THREE.Object3D();
  const UP = 1.05;
  let time = 0;
  const mother = { nod: 0.7, look: 0, step: 0 };
  return {
    update(dt, _night, player) {
      time += dt;
      const car = player ? Math.hypot(player.x - BEAR.x, player.z - BEAR.z) : Infinity;
      const watched = car < 30;
      // She stands looking into the water, plunges her head in now and then, and looks round at a car.
      const cycle = time % 11;
      const plunge = smoothstep(cycle, 8.2, 8.5) * (1 - smoothstep(cycle, 9.1, 10));
      mother.nod = damp(mother.nod, watched && !plunge ? 0.1 : 0.3 + plunge * 0.8, 4, dt);
      const towards = player ? clamp(angleDelta(1.35, facing(player.x - BEAR.x, player.z - BEAR.z)), -1.1, 1.1) : 0;
      mother.look = damp(mother.look, watched && !plunge ? towards : Math.sin(time * 0.5) * 0.2, 1.4, dt);
      band.begin(player);
      // On a stone in the river, her legs half out of the white water.
      const y = Math.max(terrainHeight(BEAR.x, BEAR.z), level - 0.5);
      const { nod, look } = mother;
      band.pose(0, { ...BEAR, y, heading: 1.35, scale: 1.12, lift: 0.29, nod, look, steady: true }, dt);
      // One cub sits by and the other trots rounds about it.
      const sit = { x: BEAR.x + 2.6, z: BEAR.z + 5.2 };
      const seated = {
        ...sit,
        y: terrainHeight(sit.x, sit.z) - 0.12,
        heading: 1.8,
        scale: 0.52,
        nod: 0.45 + Math.sin(time * 0.7) * 0.12,
        look: Math.sin(time * 0.43) * 0.5,
        sits: 0.5,
        sit: 0.9,
        steady: true,
      };
      band.pose(1, seated, dt);
      const a = time * 0.42;
      const run = { x: sit.x - 2.4 + Math.cos(a) * 1.9, z: sit.z + 1.0 + Math.sin(a) * 1.5 };
      const heading = facing(-Math.sin(a) * 1.9, Math.cos(a) * 1.5);
      band.pose(
        2,
        { ...run, y: terrainHeight(run.x, run.z), heading, scale: 0.5, nod: 0.15, stride: time * 7, pace: 0.7 },
        dt,
      );
      band.end();

      leaps.forEach((leap, i) => {
        leap.wait -= dt;
        if (leap.wait < 0 && leap.t === 0) {
          // From below the white water, up against it.
          leap.x = lerpBetween(rapids.to + 6, rapids.from - 14, random());
          const middle = NORTHWOODS_LIE.valley.samples.find(p => p.x < leap.x);
          leap.z = middle.z + (random() - 0.35) * 8;
          leap.y = riverAt(leap.x, leap.z).level;
          leap.t = 1e-4;
          leap.turn = facing(1, -0.42) + (random() - 0.5) * 0.5;
        }
        if (leap.t > 0) leap.t += dt / UP;
        const up = leap.t > 0 && leap.t < 1;
        const h = up ? 4 * leap.t * (1 - leap.t) : 0;
        const run = (leap.t - 0.5) * 2.6;
        dummy.position.set(
          leap.x + Math.cos(leap.turn) * run,
          leap.y - 0.25 + h * 1.35,
          leap.z - Math.sin(leap.turn) * run,
        );
        dummy.rotation.set(0, leap.turn, Math.atan2(5.4 * (1 - 2 * leap.t), 2.6) * 0.8, 'YZX');
        dummy.scale.setScalar(up ? 1 : 0);
        dummy.updateMatrix();
        fish.setMatrixAt(i, dummy.matrix);
        // Drops where it leaves the water and where it goes back in.
        for (let k = 0; k < 7; k++) {
          const out = k < 3;
          const age = out ? leap.t * 1.6 : (leap.t - 0.94) * 2;
          const shown = leap.t > 0 && age > 0 && age < 1;
          const b = k * 2.4 + i;
          const at = (out ? -0.5 : 0.5) * 2.6;
          dummy.position.set(
            leap.x + Math.cos(leap.turn) * at + Math.cos(b) * age * 0.7,
            leap.y + 4 * age * (1 - age) * (0.5 + (k % 3) * 0.2),
            leap.z - Math.sin(leap.turn) * at + Math.sin(b) * age * 0.7,
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(shown ? 1.1 - age * 0.6 : 0);
          dummy.updateMatrix();
          drops.setMatrixAt(i * 7 + k, dummy.matrix);
        }
        if (leap.t > 1.5) Object.assign(leap, { t: 0, wait: 1.5 + random() * 5 });
      });
      fish.instanceMatrix.needsUpdate = drops.instanceMatrix.needsUpdate = true;
    },
  };
}
const lerpBetween = (a, b, t) => a + (b - a) * t;

// --- The lynx -----------------------------------------------------------------------------

/** Its boulder, beside the track along the ridge, and where it goes from there. */
export const LYNX = { x: 706, z: -2834, away: { x: 716, z: -2862 } };

export function buildLynx(group, obstacles) {
  const y = terrainHeight(LYNX.x, LYNX.z);
  const rock = rockOf(21, [2.9, 1.5, 2.5], { moss: 0.5 });
  const top = rock.boundingBox.max.y;
  const boulder = new THREE.Mesh(rock, vertexColorMaterial);
  boulder.position.set(LYNX.x, y - 0.35, LYNX.z);
  boulder.castShadow = boulder.receiveShadow = true;
  const seated = lynxSitting();
  const sitting = new THREE.Mesh(seated, critterMaterial(seated));
  // It goes on its own legs if there is a model of it, and as one piece if there is not.
  const kit = animalKit('lynx');
  const stroller = kit && createFlock(group, kit, 1, { seed: 7039 });
  const walking = stroller ? null : new THREE.Mesh(lynxWalking(), vertexColorMaterial);
  sitting.castShadow = true;
  group.add(boulder, sitting);
  if (walking) {
    walking.castShadow = true;
    group.add(walking);
  }
  obstacles.push({ x: LYNX.x, z: LYNX.z, radius: 1.5 });
  const heading = facing(0.4, 1);
  const goes = facing(LYNX.away.x - LYNX.x, LYNX.away.z - LYNX.z);
  let gone = 0; // how far it has slipped away, from 0 on its boulder to 1 out of sight
  let watched = 0;
  return {
    update(dt, _night, player) {
      const from = player ? Math.hypot(player.x - LYNX.x, player.z - LYNX.z) : Infinity;
      watched = from < 26 ? watched + dt : 0;
      if (gone > 0 || watched > 1.6) gone = Math.min(1, gone + dt / 17);
      if (gone === 1 && from > 170) gone = 0;
      sitting.visible = gone === 0;
      const leaving = gone > 0 && gone < 1;
      if (walking) walking.visible = leaving;
      else if (!leaving) stroller.hide();
      if (sitting.visible) {
        sitting.position.set(LYNX.x, y - 0.35 + top - 0.06, LYNX.z);
        const turn = from < 40 ? clamp(angleDelta(heading, facing(player.x - LYNX.x, player.z - LYNX.z)), -1, 1) : 0;
        sitting.rotation.y += angleDelta(sitting.rotation.y, heading + turn) * Math.min(1, dt * 1.5);
      } else if (leaving) {
        const t = Math.max(0, gone - 0.03) / 0.97;
        const x = lerpBetween(LYNX.x, LYNX.away.x, t);
        const z = lerpBetween(LYNX.z, LYNX.away.z, t);
        // Down off the boulder in one soft leap to begin with, and on between the trees.
        const down = smoothstep(t, 0.02, 0.09);
        const h = terrainHeight(x, z);
        const pitch = down < 1 && down > 0 ? -0.3 : 0;
        const scale = 1 - smoothstep(gone, 0.93, 1);
        const lift = (1 - down) * (y - 0.35 + top - h);
        if (stroller) {
          stroller.begin(player ?? AWAY);
          stroller.place(0, { x, z, heading: goes, pitch, lift, scale, nod: 0.25 }, dt);
          stroller.end();
          return;
        }
        walking.position.set(x, h + lift + Math.abs(Math.sin(gone * 95)) * 0.05, z);
        walking.rotation.set(0, goes, pitch, 'YZX');
        walking.scale.setScalar(scale);
      }
    },
    getState: () => ({ gone }),
  };
}

// --- The wolves, the eagle and the swans --------------------------------------------------

export function buildWolves(group) {
  const round = createPath(
    [
      [560, -2618],
      [620, -2632],
      [700, -2624],
      [780, -2612],
      [850, -2618],
      [858, -2640],
      [800, -2650],
      [735, -2648],
      [690, -2636],
      [610, -2645],
      [560, -2640],
    ],
    { closed: true, spacing: 2 },
  );
  const PACK = 4;
  // Drawn from the wolf's model (see animals.js), and trotting on their own legs.
  const kit = animalKit('wolf');
  const flock = kit && createFlock(group, kit, PACK, { seed: 7057 });
  const drawn = Array.from({ length: PACK }, () => ({ x: 0, z: 0, heading: 0, scale: 1, nod: 0, look: 0 }));
  const troop = flock ? null : createTroop(group, WOLF, PACK, { x: 705, z: -2630 }, 170);
  let s = 0;
  let time = 0;
  let pace = 1.9;
  return {
    update(dt, _night, player) {
      time += dt;
      const lead = round.at(s % round.length);
      const from = player ? Math.hypot(player.x - lead.x, player.z - lead.z) : Infinity;
      // They keep their distance, and stop now and then to look back.
      const halt = Math.sin(time * 0.11) > 0.86 && from > 60;
      pace = damp(pace, halt ? 0 : from < 60 ? 5.2 : 1.9, 1.2, dt);
      s += pace * dt;
      flock?.begin(player ?? AWAY);
      for (let i = 0; i < PACK; i++) {
        const p = round.offset(
          (((s - i * 4.2 - (i % 2)) % round.length) + round.length) % round.length,
          ((i * 7) % 3) - 1,
        );
        if (flock) {
          const one = drawn[i];
          Object.assign(one, { x: p.x, z: p.z, heading: facing(p.dx, p.dz), scale: i ? 0.92 : 1.02 });
          one.look = damp(one.look, halt ? 0.8 : 0, 2.5, dt);
          one.nod = damp(one.nod, halt ? 0 : 0.18, 2.5, dt);
          flock.place(i, one, dt);
          continue;
        }
        troop.pose(i, {
          x: p.x,
          y: terrainHeight(p.x, p.z),
          z: p.z,
          heading: facing(p.dx, p.dz),
          scale: i ? 0.92 : 1.02,
          nod: 0.22,
          look: halt ? 0.8 : 0,
          stride: s * 2.3 + i * 1.3,
          pace: clamp(pace / 2, 0, 1.2),
        });
      }
      flock?.end();
      troop?.flush();
    },
  };
}

export function buildEagle(group) {
  // A bald eagle; or, if its model can't be had, the one that turns over the other mountains.
  const modelled = wholeModel('eagle', -0.6);
  const bird = modelled ? new THREE.Mesh(modelled, critterMaterial(modelled)) : eagle();
  if (modelled) {
    // Larger than life, so it can be spotted from the ground.
    bird.scale.setScalar(1.7);
    bird.castShadow = true;
  }
  group.add(bird);
  let time = 0;
  return {
    update(dt) {
      time += dt;
      const a = time * 0.16;
      const wide = 46 + 9 * Math.sin(time * 0.07);
      bird.position.set(790 + Math.cos(a) * wide * 1.5, 112 + Math.sin(time * 0.11) * 6, -2560 + Math.sin(a) * wide);
      bird.rotation.set(0.24, facing(-Math.sin(a) * 1.5, Math.cos(a)), 0, 'YXZ');
    },
  };
}

export function buildSwans(group) {
  const { level, x, z } = lakes.far;
  const birds = [swan(), swan(), swan(true)].map((geometry, i) => {
    const place = new THREE.Matrix4()
      .makeRotationY([0.3, 0.9, 0.5][i])
      .setPosition([0, -2.6, -1.9][i], [0, 0, 0.12][i], [0, 1.4, -1.6][i]);
    return geometry.applyMatrix4(place);
  });
  const parts = new PartsBuilder();
  for (const bird of birds) parts.add(bird, null);
  const mesh = parts.mesh({ receiveShadow: false });
  // How deep they lie in the water: those built from blocks not so deep.
  const draught = parts.smooth ? 0.26 : 0.06;
  mesh.position.set(x, level - draught, z);
  group.add(mesh);
  let time = 0;
  return {
    update(dt) {
      time += dt;
      const a = time * 0.03;
      mesh.position.set(x + Math.cos(a) * 9, level - draught + Math.sin(time * 0.9) * 0.012, z + Math.sin(a) * 3.4);
      mesh.rotation.y = facing(-Math.sin(a) * 9, Math.cos(a) * 3.4) - 0.5;
    },
  };
}
