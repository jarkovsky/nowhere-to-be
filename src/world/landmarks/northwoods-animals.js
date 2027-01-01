// The northwoods' animals. Caribou go over the track in a long line, one after another, when a car
// comes up to them, and it has to wait; a moose and another stand in the beavers' pond with their
// heads down; a bear fishes at the rapids with her two cubs, where the salmon jump; a lynx watches from
// its boulder by the ridge and slips away; wolves trot along the river's far bars, an eagle turns over
// the water, a beaver swims its round and swans rest on a lake. All of them are modelled in Blender (see
// models/README.md) and each kind is drawn in one call.
import * as THREE from 'three';
import { angleDelta, clamp, createRandom, damp, smoothstep } from '../../core/math.js';
import { animalKit, createFlock } from '../animals.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { beaverSwimming, critterMaterial, lynxSitting, rockOf, swan, wholeModel } from '../critterparts.js';
import { createDodge, stepDodge } from '../dodge.js';
import { NORTHWOODS, NORTHWOODS_LIE } from '../northwoods.js';
import { createPath } from '../path.js';
import { terrainHeight } from '../terrain.js';

const { lakes, rapids, riverAt } = NORTHWOODS_LIE;
const facing = (dx, dz) => Math.atan2(-dz, dx);
const AWAY = { x: Infinity, z: Infinity };

/** A flock of `count` of the animals of the model called `name`, its `kit` beside it (see animals.js). */
function createBand(group, name, count, seed) {
  const kit = animalKit(name);
  return { kit, flock: createFlock(group, kit, count, { seed }) };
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
  const { kit, flock } = createBand(group, 'caribou', COUNT, 7951);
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
      flock.begin(player ?? AWAY);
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
        // Standing, they graze and look up by turns.
        const down = !walking && Math.sin(time * 0.23 + one.graze) > -0.2 && from > 14 ? kit.graze : 0.06;
        one.nod = damp(one.nod, down, 1.5, dt);
        const { x, z } = places[i];
        const { heading, size: scale, nod } = one;
        flock.place(i, { x, z, heading, scale, nod }, dt);
      });
      if (going && there) {
        going = false;
        way = -way;
      }
      flock.end();
    },
  };
}

// --- The moose and the beaver -------------------------------------------------------------

export function buildPond(group) {
  const { level } = lakes.beavers;
  const { flock } = createBand(group, 'moose', 2, 7019);
  const moose = [
    { x: 939, z: -2707, heading: 2.2, scale: 1.05, at: 0 },
    { x: 985, z: -2713, heading: -2.5, scale: 0.92, at: 7 },
  ].map(one => {
    return { ...one, nod: 0.4, look: 0, steady: true };
  });
  const beaver = beaverSwimming();
  const swimmer = new THREE.Mesh(beaver, critterMaterial(beaver));
  group.add(swimmer);
  let time = 0;
  return {
    update(dt, _night, player) {
      time += dt;
      flock.begin(player ?? AWAY);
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
        flock.place(i, one, dt);
      });
      flock.end();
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

export function buildRapids(group) {
  const level = riverAt(BEAR.x, BEAR.z).level;
  const { flock } = createBand(group, 'bear', 3, 7027);
  const FISH = 3;
  // A salmon in its red coat, its nose along +X and its middle on the origin.
  const leaping = wholeModel('salmon', -0.3);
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
      flock.begin(player ?? AWAY);
      // On a stone in the river, her legs half out of the white water.
      const { nod, look } = mother;
      flock.place(0, { ...BEAR, heading: 1.35, scale: 1.12, lift: 0.29, nod, look, steady: true }, dt);
      // One cub sits by and the other trots rounds about it.
      const sit = { x: BEAR.x + 2.6, z: BEAR.z + 5.2 };
      const seated = {
        ...sit,
        heading: 1.8,
        scale: 0.52,
        nod: 0.45 + Math.sin(time * 0.7) * 0.12,
        look: Math.sin(time * 0.43) * 0.5,
        sit: 0.9,
        steady: true,
      };
      flock.place(1, seated, dt);
      const a = time * 0.42;
      const run = { x: sit.x - 2.4 + Math.cos(a) * 1.9, z: sit.z + 1.0 + Math.sin(a) * 1.5 };
      const heading = facing(-Math.sin(a) * 1.9, Math.cos(a) * 1.5);
      flock.place(2, { ...run, heading, scale: 0.5, nod: 0.15 }, dt);
      flock.end();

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
  // It slips away on its own legs.
  const stroller = createFlock(group, animalKit('lynx'), 1, { seed: 7039 });
  sitting.castShadow = true;
  group.add(boulder, sitting);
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
      if (!leaving) stroller.hide();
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
        stroller.begin(player ?? AWAY);
        stroller.place(0, { x, z, heading: goes, pitch, lift, scale, nod: 0.25 }, dt);
        stroller.end();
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
  // They trot on their own legs (see animals.js).
  const { flock } = createBand(group, 'wolf', PACK, 7057);
  const drawn = Array.from({ length: PACK }, () => ({ x: 0, z: 0, heading: 0, scale: 1, nod: 0, look: 0 }));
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
      flock.begin(player ?? AWAY);
      for (let i = 0; i < PACK; i++) {
        const p = round.offset(
          (((s - i * 4.2 - (i % 2)) % round.length) + round.length) % round.length,
          ((i * 7) % 3) - 1,
        );
        const one = drawn[i];
        Object.assign(one, { x: p.x, z: p.z, heading: facing(p.dx, p.dz), scale: i ? 0.92 : 1.02 });
        one.look = damp(one.look, halt ? 0.8 : 0, 2.5, dt);
        one.nod = damp(one.nod, halt ? 0 : 0.18, 2.5, dt);
        flock.place(i, one, dt);
      }
      flock.end();
    },
  };
}

export function buildEagle(group) {
  // A bald eagle, larger than life, so it can be spotted from the ground.
  const shape = wholeModel('eagle', -0.6);
  const bird = new THREE.Mesh(shape, critterMaterial(shape));
  bird.scale.setScalar(1.7);
  bird.castShadow = true;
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
  // How deep they lie in the water.
  const draught = 0.26;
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
