// The animals that live in the savanna and go on with their day whoever comes by: giraffes at the top of an acacia, hippos
// in the river's deep pool, a rhinoceros and her calf with the birds that ride on them, lions asleep on their rocks,
// meerkats that stand up in turn, ostriches on the plain, flamingos on the pan's shallow water, vultures over the old
// bones, a leopard on a limb, and cranes that dance. None of them runs from anybody or at anybody.
import * as THREE from 'three';
import { clamp, createRandom, damp, smoothstep, valueNoise } from '../../core/math.js';
import { smoothColorMaterial } from '../build.js';
import { SAVANNA, SAVANNA_LIE, SAVANNA_PLACES } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { Shape } from '../trees.js';
import { createBeasts, ease } from './savanna-beasts.js';
import { createFlock } from './savanna-birds.js';
import { rockAt } from './savanna-kopje.js';
import { addLimb } from './savanna-trees.js';
import { BOWS, bow } from './savanna-visitors.js';
import { carComing, carFrom, giveWay, towards, turnTo, walkTo } from './savanna-walk.js';

const TAU = Math.PI * 2;
const waterAt = (x, z) => SAVANNA.water(x, z);

/** Solid balls that go with the animals: [{ x, z, radius }]. */
const balls = (herd, radius) => herd.beasts.map(beast => ({ x: beast.x, z: beast.z, radius: radius * beast.size }));
const follow = (solid, herd) =>
  solid.forEach((ball, i) => {
    ball.x = herd.beasts[i].x;
    ball.z = herd.beasts[i].z;
  });

/** Five giraffes about the trees they feed from, their heads up among the leaves. */
export function buildGiraffes(group) {
  const { x, z } = SAVANNA_PLACES.giraffes;
  const random = createRandom(8501);
  const herd = createBeasts(group, 'giraffe', 5, { gait: 'giraffe', near: 110, most: 4, seed: 21 });
  if (!herd) return {};
  const all = herd.beasts.map((beast, i) => {
    const a = (i / 5) * TAU + 0.5;
    const r = i === 4 ? 9.5 : 5.4 + random() * 1.4;
    Object.assign(beast, {
      x: x + Math.cos(a) * r,
      z: z + Math.sin(a) * r,
      size: i === 4 ? 0.62 : 0.93 + random() * 0.12,
    });
    beast.heading = towards(beast.x, beast.z, x, z) + (random() - 0.5) * 0.5;
    return { beast, home: { x: beast.x, z: beast.z }, faces: beast.heading, clock: random() * 9, eats: true, look: 0 };
  });
  const colliders = balls(herd, 0.85);
  return {
    colliders,
    update(dt, _night, player) {
      for (const one of all) {
        const { beast } = one;
        one.clock -= dt;
        if (one.clock < 0) {
          one.eats = !one.eats;
          one.clock = one.eats ? 6 + random() * 9 : 2.5 + random() * 4;
          one.look = (random() - 0.5) * (one.eats ? 0.5 : 1.3);
        }
        const off = carFrom(player, beast.x, beast.z);
        if (off < 24 && carComing(player, beast.x, beast.z, 4.6, 3)) {
          giveWay(beast, player, 25, 1.4, dt);
          bow(beast, herd.joint, BOWS.giraffe.walk, 1.4, dt);
          continue;
        }
        const left = Math.hypot(one.home.x - beast.x, one.home.z - beast.z);
        if (left > 2.5 && off > 9) walkTo(beast, one.home.x, one.home.z, 1.1, dt, { rate: 0.6 });
        else {
          beast.going = damp(beast.going ?? 0, 0, 2, dt);
          turnTo(beast, one.faces, 0.3, dt);
        }
        // It pulls at the leaves with its head, a little at a time.
        const pull = one.eats ? Math.sin(one.clock * 3.1) * 0.05 : 0;
        bow(beast, herd.joint, one.eats ? BOWS.giraffe.up : BOWS.giraffe.walk, 1.1, dt, one.look + pull);
        // One of them looks down at whoever stops close by.
        if (!one.eats && off < 16) ease(beast, herd.joint.head, -0.35, 0, 0, 1.2, dt);
      }
      follow(colliders, herd);
      herd.update(dt, player);
    },
  };
}

/** Hippos in the deep pool: backs, ears and eyes over the water, one going under and another coming up, and now and then a yawn. */
export function buildHippos(group) {
  const { x, z } = SAVANNA_PLACES.hippos;
  const random = createRandom(8503);
  const herd = createBeasts(group, 'hippo', 8, { gait: 'still', near: 95, most: 8, seed: 23 });
  if (!herd) return {};
  const level = waterAt(x, z);
  // Where the pool is deep enough to lie in, not two in one place.
  const spots = [];
  for (let tries = 0; spots.length < 8 && tries < 3000; tries++) {
    const [px, pz] = [x + 2 + (random() * 2 - 1) * 21, z + (random() * 2 - 1) * 16];
    if (waterAt(px, pz) - terrainHeight(px, pz) < 0.48) continue;
    if (spots.every(spot => Math.hypot(spot.x - px, spot.z - pz) > 3)) spots.push({ x: px, z: pz });
  }
  /** A place in water that comes up to a hippo's belly, on this side of the pool. */
  const shoreSpot = i => {
    const spot = { x: x + 9 + i * 7, z: z - 16 };
    for (let k = 0; k < 80 && waterAt(spot.x, spot.z) - terrainHeight(spot.x, spot.z) < 0.4; k++) spot.z += 0.4;
    return spot;
  };
  const all = herd.beasts.map((beast, i) => {
    const spot = spots[i];
    if (!spot) beast.hidden = true;
    else Object.assign(beast, spot);
    beast.heading = random() * TAU;
    beast.size = i === 5 ? 0.5 : 0.88 + random() * 0.16;
    // Two of them stand up to their bellies at the edge, on the side of whoever comes.
    const stands = i < 2;
    if (stands) Object.assign(beast, shoreSpot(i), { hidden: false, heading: i ? -1.9 : -0.6 });
    return { stands, beast, clock: random() * 26, turn: random() * 6 };
  });
  return {
    colliders: balls(herd, 1),
    update(dt, _night, player) {
      all.forEach((one, i) => {
        const { beast } = one;
        if (beast.hidden) return;
        one.clock = (one.clock + dt) % 26;
        // Mostly eyes and ears and a wet back; under for some seconds, and up again with a breath.
        const under = smoothstep(one.clock, 8, 10) * (1 - smoothstep(one.clock, 13.5, 14.6));
        const yawns = i % 3 === 0 && one.clock > 17 ? Math.sin(clamp((one.clock - 17) / 6, 0, 1) * Math.PI) ** 0.6 : 0;
        if (!one.stands)
          beast.y = level - (1.2 + under * 0.42) * beast.size + yawns * 0.2 + Math.sin(one.clock * 0.9 + i) * 0.02;
        if (!one.stands) beast.heading += Math.sin(one.clock * 0.24 + one.turn) * 0.03 * dt;
        const flick = Math.sin(one.clock * 9) * 0.1 * (one.clock % 6 < 0.5 ? 1 : 0);
        ease(beast, herd.joint.head, yawns * 0.62, 0, flick, 5, dt);
        ease(beast, herd.joint.neck, one.stands ? 0.1 : 0.6, 0, 0, 5, dt);
        ease(beast, herd.joint.jaw, -1.15 * yawns, 0, 0, 5, dt);
      });
      herd.update(dt, player);
    },
  };
}

/**
 * The corners of a rhinoceros `geometry` with its horns worn down to stubs, as a calf's are: each is a piece of its own,
 * narrow and far forward, and is drawn in towards its foot.
 */
function hornless(geometry) {
  const { position } = geometry.attributes;
  const index = geometry.index?.array;
  const corners = position.clone();
  // Which corners hang together: those at one place, and those of one face.
  const parent = Int32Array.from({ length: position.count }, (_, i) => i);
  const root = i => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const places = new Map();
  for (let i = 0; i < position.count; i++) {
    const place = [position.getX(i), position.getY(i), position.getZ(i)].map(v => Math.round(v * 1000)).join();
    if (places.has(place)) parent[root(i)] = root(places.get(place));
    else places.set(place, i);
  }
  const count = index ? index.length : position.count;
  for (let t = 0; t < count; t += 3)
    for (const k of [1, 2]) parent[root(index ? index[t + k] : t + k)] = root(index ? index[t] : t);
  const pieces = new Map();
  for (let i = 0; i < position.count; i++) {
    const own = root(i);
    if (!pieces.has(own)) pieces.set(own, []);
    pieces.get(own).push(i);
  }
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (const piece of pieces.values()) {
    box.makeEmpty();
    for (const i of piece) box.expandByPoint(point.fromBufferAttribute(position, i));
    if (box.max.x > 0.13 || box.min.x < -0.13 || box.max.z > -1.4) continue;
    for (const i of piece) {
      point.fromBufferAttribute(position, i);
      const up = point.y - box.min.y;
      corners.setXYZ(i, point.x * 0.8, box.min.y + up * 0.3, box.max.z - 0.03 + (point.z - box.max.z) * 0.5);
    }
  }
  return corners;
}

/** A white rhinoceros and her calf, cropping the grass, with oxpeckers that ride on their backs and fly up and settle again. */
export function buildRhinos(group) {
  const { x, z } = SAVANNA_PLACES.rhinos;
  const random = createRandom(8507);
  const old = createBeasts(group, 'rhino', 1, { gait: 'heavy', near: 110, seed: 25 });
  if (!old) return {};
  const small = createBeasts(group, 'rhino', 1, { gait: 'heavy', near: 110, seed: 26, young: hornless });
  const herd = { beasts: [...old.beasts, ...small.beasts], joint: old.joint };
  const [cow, calf] = herd.beasts;
  Object.assign(cow, { x, z, heading: 1.1, size: 1 });
  Object.assign(calf, { x: x + 3.4, z: z + 2.6, heading: 1.5, size: 0.5 });
  const mind = [
    { beast: cow, clock: 6, eats: true, goal: { x, z } },
    { beast: calf, clock: 3, eats: true, goal: { x: x + 3.4, z: z + 2.6 } },
  ];
  const birds = createFlock(group, 5, {
    size: 0.26,
    colors: ['#7d6a52', '#b9442c', '#6a5a47'],
    rate: 7,
    seed: 27,
    around: { x, z, reach: 34 },
  });
  const riders = birds.birds.map((bird, i) => ({
    bird,
    clock: i * 4.1,
    along: -0.7 + i * 0.36,
    on: i === 4 ? calf : cow,
    a: i * 1.7,
  }));
  const colliders = balls(herd, 1.15);
  return {
    colliders,
    update(dt, night, player) {
      for (const one of mind) {
        const { beast } = one;
        one.clock -= dt;
        if (one.clock < 0) {
          one.eats = !one.eats;
          one.clock = one.eats ? 9 + random() * 10 : 3 + random() * 4;
          // A few steps on, never far from here, and the calf by its mother.
          if (one.eats) {
            const a = random() * TAU;
            const by = beast === calf ? cow : { x, z };
            one.goal = {
              x: by.x + Math.cos(a) * (beast === calf ? 3.6 : 7),
              z: by.z + Math.sin(a) * (beast === calf ? 3.6 : 7),
            };
          }
        }
        const off = carFrom(player, beast.x, beast.z);
        const left = Math.hypot(one.goal.x - beast.x, one.goal.z - beast.z);
        let walks = false;
        if (off < 24 && carComing(player, beast.x, beast.z, 5, 3)) walks = giveWay(beast, player, 25, 1.3, dt);
        else if (left > 1.6 && off > 7) {
          walkTo(beast, one.goal.x, one.goal.z, 0.75, dt, { rate: 0.5, close: 1.2 });
          walks = true;
        } else beast.going = damp(beast.going ?? 0, 0, 2, dt);
        const down = one.eats || walks;
        ease(beast, herd.joint.neck, down ? -0.36 : 0.02, 0, 0, 1.3, dt);
        ease(
          beast,
          herd.joint.head,
          (down ? -0.22 : 0.05) + (down ? Math.sin(one.clock * 4) * 0.02 : 0),
          0,
          0,
          1.3,
          dt,
        );
      }
      for (const one of riders) {
        const { bird, on } = one;
        bird.hidden = night > 0.7;
        one.clock = (one.clock + dt) % 23;
        const [sin, cos] = [Math.sin(on.heading), Math.cos(on.heading)];
        const back = {
          x: on.x + sin * one.along * on.size,
          z: on.z + cos * one.along * on.size,
          // Its back is highest over the shoulders and the hips.
          y: terrainHeight(on.x, on.z) + (1.54 + 0.17 * (one.along - 0.35) ** 2) * on.size,
        };
        const flies = one.clock > 18;
        const t = flies ? (one.clock - 18) / 5 : 0;
        const out = Math.sin(t * Math.PI);
        const a = one.a + t * 5;
        const [px, pz] = [back.x + Math.cos(a) * out * 6, back.z + Math.sin(a) * out * 6];
        bird.heading = flies ? Math.atan2(bird.x - px, bird.z - pz) : on.heading + one.a;
        Object.assign(bird, {
          x: px,
          z: pz,
          y: back.y + out * 3.2,
          folded: !flies,
          flaps: flies ? 1 : 0,
          pitch: flies ? 0 : 0.35,
        });
      }
      follow(colliders, herd);
      old.update(dt, player);
      small.update(dt, player);
      birds.update(dt);
    },
  };
}

/** Where the lions lie on their rocks: [x, z, heading, whether it is the lion, whether it only dozes, with its head up]. */
const LYING = [
  [-2889.5, -531, -1.9, true],
  [-2891, -524.5, -0.35, false, true],
  [-2893.5, -537, -2.75, false, true],
  [-2896.5, -520.5, -0.7, false],
  [-2897.5, -541.5, 2.4, false],
  [-2899, -529, 0.25, false, true],
];
const ASLEEP = { neck: -0.95, head: 0.5, lids: -2.6 };
const DOZING = { neck: -0.1, head: 0, lids: -1.5 };
const AWAKE = { neck: 0.06, head: 0.02, lids: 0 };

/** Lions asleep in the sun on warm rock. When somebody comes near one of them lifts its head, looks, and lays it down again. */
export function buildLions(group) {
  const kinds = {
    lion: createBeasts(group, 'lion', 1, { gait: 'still', near: 85, most: 1, seed: 31 }),
    lioness: createBeasts(group, 'lioness', LYING.length - 1, { gait: 'still', near: 75, most: 5, seed: 33 }),
  };
  if (!kinds.lion || !kinds.lioness) return {};
  let used = 0;
  const all = LYING.map(([x, z, heading, male, dozes], i) => {
    const kind = male ? kinds.lion : kinds.lioness;
    const beast = kind.beasts[male ? 0 : used++];
    Object.assign(beast, { x, z, heading, y: rockAt(x, z) - 0.05, size: male ? 1.08 : 0.94 + (i % 3) * 0.05 });
    const rests = dozes ? DOZING : ASLEEP;
    for (const id in rests) beast.bend[kind.joint[id] * 3] = rests[id];
    return { beast, kind, i, rests, awake: 0, turn: 0 };
  });
  let [who, clock] = [0, 0];
  return {
    colliders: all.map(({ beast }) => ({ x: beast.x, z: beast.z, radius: 0.9 })),
    all,
    update(dt, night, player) {
      clock += dt;
      if (clock > 11) {
        clock = 0;
        who = (who + 1) % all.length;
      }
      for (const one of all) {
        const { beast, kind } = one;
        const off = carFrom(player, beast.x, beast.z);
        // By night they are all awake and lie looking about.
        const wakes = night > 0.6 || (one.i === who && clock > 1 && clock < 8 && off < 70);
        const at = wakes ? AWAKE : one.rests;
        const wanted =
          wakes && player ? clamp(wrap(towards(beast.x, beast.z, player.x, player.z) - beast.heading), -0.9, 0.9) : 0;
        one.turn = damp(one.turn, wanted, 1.2, dt);
        ease(beast, kind.joint.neck, at.neck + Math.sin(clock * 1.3 + one.i) * 0.012, one.turn * 0.5, 0, 1.1, dt);
        ease(beast, kind.joint.head, at.head, one.turn * 0.5, 0, 1.1, dt);
        ease(beast, kind.joint.lids, at.lids, 0, 0, wakes ? 4 : 1.6, dt);
      }
      kinds.lion.update(dt, player);
      kinds.lioness.update(dt, player);
    },
  };
}
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * The earth meerkats have thrown up about their burrows: low humps with no two sides alike, each with the dark way in
 * on one side.
 */
function burrows({ x, z }) {
  const random = createRandom(8511);
  const [soil, pale, dark] = ['#b08a55', '#c9a56b', '#2e2119'].map(tone => new THREE.Color(tone));
  const color = new THREE.Color();
  const [positions, colors, index] = [[], [], []];
  const [rings, sides] = [12, 26];
  for (let k = 0; k < 6; k++) {
    const a = k * 1.35 + 0.4;
    const r = k ? 1.8 + random() * 3.4 : 0;
    const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    const wide = 0.85 + random() * 0.55;
    const high = wide * (0.26 + random() * 0.1);
    const [way, seed] = [random() * TAU, random() * 90];
    const [hx, hz] = [Math.cos(way) * wide * 0.5, Math.sin(way) * wide * 0.5];
    const first = positions.length / 3;
    for (let i = 0; i <= rings; i++) {
      for (let j = 0; j < sides; j++) {
        const [t, turn] = [i / rings, (j / sides) * TAU];
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const out = t * wide * (0.82 + 0.36 * valueNoise(c * 1.4 + seed, s * 1.4 + seed, 8519));
        const [qx, qz] = [px + c * out, pz + s * out];
        const lump = 0.8 + 0.4 * valueNoise(qx * 2.6, qz * 2.6, 8521);
        const hole = 1 - smoothstep(Math.hypot(c * out - hx, s * out - hz), 0.09, 0.2);
        const y = high * lump * (1 - smoothstep(t, 0.15, 1)) - 0.05 - hole * 0.16;
        positions.push(qx, terrainHeight(qx, qz) + y, qz);
        color
          .copy(soil)
          .lerp(pale, clamp(lump * 1.6 - 1.1 + t * 0.5, 0, 1))
          .lerp(dark, smoothstep(hole, 0.1, 0.6));
        colors.push(color.r, color.g, color.b);
        if (i === rings) continue;
        const [p, q] = [first + i * sides + j, first + i * sides + ((j + 1) % sides)];
        index.push(p, q, p + sides, q, q + sides, p + sides);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, smoothColorMaterial);
  mesh.receiveShadow = true;
  mesh.name = 'burrows';
  return mesh;
}

/** Meerkats about their burrows. They stand up in turn to look out, all go below when somebody is too near, and come up again one by one. */
export function buildMeerkats(group) {
  const { x, z } = SAVANNA_PLACES.meerkats;
  const random = createRandom(8513);
  group.add(burrows(SAVANNA_PLACES.meerkats));
  const herd = createBeasts(group, 'meerkat', 11, { gait: 'still', near: 60, most: 11, seed: 35, shadows: true });
  if (!herd) return {};
  const all = herd.beasts.map((beast, i) => {
    const a = i * 2.4;
    const r = 0.7 + Math.sqrt(i) * 1.25;
    Object.assign(beast, {
      x: x + Math.cos(a) * r,
      z: z + Math.sin(a) * r,
      size: 1.25 + random() * 0.3,
      heading: random() * TAU,
    });
    return { beast, up: 1, clock: random() * 12, base: 0, waits: 0 };
  });
  for (const one of all) one.base = terrainHeight(one.beast.x, one.beast.z);
  return {
    update(dt, night, player) {
      const off = carFrom(player, x, z);
      const shy = off < 11 || night > 0.55;
      all.forEach((one, i) => {
        const { beast } = one;
        one.clock -= dt;
        if (shy) one.waits = 2.5 + i * 0.8 + random() * 1.5;
        else one.waits = Math.max(0, one.waits - dt);
        if (one.clock < 0) {
          one.clock = 3 + random() * 9;
          one.down = random() < 0.35;
          one.look = (random() - 0.5) * 2;
        }
        // Most of them face whoever is coming.
        if (off < 60 && player && i % 4)
          turnTo(beast, towards(beast.x, beast.z, player.x, player.z) + (i % 3) * 0.3 - 0.3, 3, dt);
        const wanted = shy || one.waits > 0 ? 0 : one.down ? 0.45 : 1;
        one.up = damp(one.up, wanted, shy ? 7 : 4.5, dt);
        beast.y = one.base - (1 - one.up) * 0.46 * beast.size;
        beast.hidden = one.up < 0.03;
        ease(beast, herd.joint.neck, 0, (one.look ?? 0) * 0.4, 0, 5, dt);
        ease(beast, herd.joint.head, 0, (one.look ?? 0) * 0.5, 0, 6, dt);
      });
      herd.update(dt, player);
    },
  };
}

/** Animals of one kind that go about an area on foot: `walks(one)` picks where each goes next. */
function wanderers(group, name, count, { seed, gait, near, most, pace, area, radius = 0.45, y = null, bowed, tint }) {
  const random = createRandom(seed);
  const herd = createBeasts(group, name, count, { gait, near, most, seed, tint });
  if (!herd) return null;
  const pick = () => {
    for (let k = 0; k < 30; k++) {
      const [a, r] = [random() * TAU, Math.sqrt(random()) * area.r];
      const spot = { x: area.x + Math.cos(a) * r * (area.wide ?? 1), z: area.z + Math.sin(a) * r };
      if (area.keeps(spot.x, spot.z)) return spot;
    }
    return { x: area.x, z: area.z };
  };
  const all = herd.beasts.map(beast => {
    Object.assign(beast, pick(), { heading: random() * TAU, size: 0.9 + random() * 0.18 });
    return { beast, goal: pick(), clock: random() * 14, eats: random() < 0.6, walks: false };
  });
  const colliders = radius ? balls(herd, radius) : [];
  return {
    all,
    herd,
    colliders,
    update(dt, _night, player) {
      for (const one of all) {
        const { beast } = one;
        one.clock -= dt;
        if (one.clock < 0) {
          const walked = one.walks;
          one.walks = !walked && random() < 0.55;
          one.eats = !one.walks && random() < 0.7;
          one.clock = one.walks ? 12 : 3 + random() * 8;
          if (one.walks) one.goal = pick();
        }
        const off = carFrom(player, beast.x, beast.z);
        let walks = false;
        if (radius && off < 26 && carComing(player, beast.x, beast.z, 4.2, 3))
          walks = giveWay(beast, player, 27, pace * 1.3, dt);
        else if (one.walks && Math.hypot(one.goal.x - beast.x, one.goal.z - beast.z) > 0.8 && off > 5) {
          walkTo(beast, one.goal.x, one.goal.z, pace, dt, { rate: 1, close: 0.5 });
          walks = true;
        } else beast.going = damp(beast.going ?? 0, 0, 3, dt);
        if (y) beast.y = y(beast.x, beast.z);
        const bob = walks ? Math.sin(beast.stride * TAU * 2) * 0.06 : Math.sin(one.clock * 4) * 0.03;
        bow(beast, herd.joint, one.eats && !walks ? bowed.down : bowed.walk, bowed.slow ?? 2, dt, 0);
        ease(beast, herd.joint.head, (one.eats && !walks ? bowed.down.head : bowed.walk.head) + bob, 0, 0, 5, dt);
      }
      if (radius) follow(colliders, herd);
      herd.update(dt, player);
    },
  };
}

/** Ostriches on the open plain between the lions' rocks and the pan. */
export const buildOstriches = group =>
  wanderers(group, 'ostrich', 6, {
    seed: 8517,
    gait: 'strider',
    near: 70,
    most: 4,
    pace: 1.5,
    bowed: BOWS.ostrich,
    area: {
      x: -2800,
      z: -648,
      r: 30,
      keeps: (x, z) => SAVANNA_LIE.panOut(x, z) > -14 && !SAVANNA.wayAt(x, z, 7) && SAVANNA_LIE.graniteAt(x, z) === 0,
    },
  }) ?? {};

/** The flamingos, on the shallow water of the pan, all their heads down at once and coming up one by one. */
export function buildFlamingos(group) {
  const { shallow } = SAVANNA_LIE;
  const level = waterAt(shallow.x, shallow.z);
  return (
    wanderers(group, 'flamingo', 58, {
      seed: 8519,
      gait: 'wader',
      near: 46,
      most: 12,
      pace: 0.42,
      tint: [1.02, 0.76, 0.74],
      radius: 0,
      y: (x, z) => Math.max(level - 0.24, terrainHeight(x, z)),
      bowed: {
        down: { 'neck.1': -1.75, 'neck.2': -0.9, 'neck.3': -0.4, 'neck.4': -0.3, head: -0.9 },
        walk: { 'neck.1': 0, 'neck.2': 0, 'neck.3': 0, 'neck.4': 0, head: 0 },
        slow: 1.6,
      },
      area: {
        x: shallow.x,
        z: shallow.z,
        r: shallow.radius * 0.85,
        keeps: (x, z) => waterAt(x, z) - terrainHeight(x, z) > 0.03,
      },
    }) ?? {}
  );
}

/** Vultures: some on the ground by the old bones, and more of them going round high over it on the warm air. */
export function buildVultures(group) {
  const { x, z } = SAVANNA_PLACES.bones;
  const ground = terrainHeight(x, z);
  const herd = createBeasts(group, 'vulture', 4, { gait: 'still', near: 60, most: 4, seed: 41 });
  if (!herd) return {};
  [
    [4.6, -2.2, 2],
    [6.2, 2.4, 1],
    [-4.8, 3.4, -1.2],
    [12, 3, 0.4],
  ].forEach(([dx, dz, heading], i) =>
    Object.assign(herd.beasts[i], { x: x + dx, z: z + dz, heading, size: 1.1 + (i % 2) * 0.1 }),
  );
  const birds = createFlock(group, 7, {
    size: 2.7,
    colors: ['#5b4a3a', '#3a3029', '#7a6650'],
    rate: 0.5,
    seed: 43,
    around: { x, z, y: ground + 55, reach: 75 },
  });
  let clock = 0;
  return {
    update(dt, night, player) {
      clock += dt;
      birds.birds.forEach((bird, i) => {
        const r = 24 + i * 5.5;
        const a = (clock * 6.5) / r + i * 1.9;
        Object.assign(bird, {
          x: x + Math.cos(a) * r,
          z: z + Math.sin(a) * r,
          y: ground + 38 + i * 5 + Math.sin(clock * 0.21 + i) * 3,
          heading: -a - Math.PI,
          bank: 0.3,
          flaps: (clock + i * 7) % 19 < 1.6 ? 0.8 : 0.05,
          hidden: night > 0.5,
        });
      });
      herd.beasts.forEach((beast, i) => {
        const look = Math.sin(clock * 0.5 + i * 2) > 0.3 ? 0.7 : -0.4;
        ease(beast, herd.joint['neck.1'], -0.2, look * 0.4, 0, 1.5, dt);
        ease(beast, herd.joint.head, -0.1, look, 0, 2, dt);
      });
      herd.update(dt, player);
      birds.update(dt);
    },
  };
}

/** How high over the model's own foot the top of the limb is that the leopard lies along. */
const LIMB = 0.62;

/** A leopard along the lowest limb of an old acacia, its legs and its tail hanging. By dusk it is awake, and lifts its head. */
export function buildLeopard(group, obstacles) {
  const { x, z } = SAVANNA_PLACES.limb;
  const herd = createBeasts(group, 'leopard', 1, { gait: 'still', near: 60, most: 1, seed: 45 });
  if (!herd) return {};
  const ground = terrainHeight(x, z);
  const high = 3.1;
  const way = 0.35;
  const [cx, cz] = [Math.cos(way), Math.sin(way)];
  // The old tree's trunk goes on up into its crown (see CHOSEN in savanna-plants.js); this is the limb of it that dips.
  const shape = new Shape();
  const bark = ['#77685a', '#a3937f'].map(tone => new THREE.Color(tone)).map(({ r, g, b }) => [r, g, b]);
  addLimb(
    shape,
    [
      [0, 2.1, 0, 0.3],
      [cx * 1.1, high - 0.28, cz * 1.1, 0.24],
      [cx * 2.6, high - 0.17, cz * 2.6, 0.17],
      [cx * 4.4, high + 0.1, cz * 4.4, 0.13],
      [cx * 6.2, high + 1, cz * 6.2, 0],
    ],
    9,
    bark,
  );
  const limb = new THREE.Mesh(shape.geometry(), smoothColorMaterial);
  limb.position.set(x, ground, z);
  limb.castShadow = limb.receiveShadow = true;
  group.add(limb);
  const [beast] = herd.beasts;
  Object.assign(beast, {
    x: x + cx * 2.7,
    z: z + cz * 2.7,
    y: ground + high - LIMB,
    heading: Math.atan2(-cx, -cz),
    size: 1.12,
  });
  obstacles.push({ x, z, radius: 0.5 });
  let clock = 0;
  return {
    update(dt, night, player) {
      clock += dt;
      const wakes = night > 0.15 && clock % 17 < 11;
      const near = player && carFrom(player, x, z) < 45;
      const look =
        wakes && near ? clamp(wrap(towards(beast.x, beast.z, player.x, player.z) - beast.heading), -1, 1) : 0;
      ease(beast, herd.joint.neck, wakes ? 0.5 : -0.04, look * 0.5, 0, 0.9, dt);
      ease(beast, herd.joint.head, wakes ? -0.25 : -0.1, look * 0.6, 0, 1.1, dt);
      ease(beast, herd.joint['tail.tip'], Math.sin(clock * 1.4) * 0.25, Math.sin(clock * 0.9) * 0.35, 0, 3, dt);
      herd.update(dt, player);
    },
  };
}

/** Crowned cranes in pairs: they bow to one another, spring up off the ground and go round each other. */
export function buildCranes(group) {
  const { x, z } = SAVANNA_PLACES.cranes;
  const herd = createBeasts(group, 'crownedcrane', 6, { gait: 'wader', near: 60, most: 6, seed: 47 });
  if (!herd) return {};
  const { joint, beasts } = herd;
  const pairs = [0, 1, 2].map(k => ({ x: x + Math.cos(k * 2.1) * 5, z: z + Math.sin(k * 2.1) * 4.4, clock: k * 5.3 }));
  beasts.forEach(beast => (beast.size = 1.25));
  return {
    update(dt, _night, player) {
      pairs.forEach((pair, k) => {
        pair.clock = (pair.clock + dt) % 16;
        const { clock } = pair;
        const dances = clock < 11;
        const turn = k + (dances ? clock * 0.3 : 3.3);
        [0, 1].forEach(side => {
          const beast = beasts[k * 2 + side];
          const a = turn + side * Math.PI;
          beast.x = pair.x + Math.cos(a) * 1.15;
          beast.z = pair.z + Math.sin(a) * 1.15;
          beast.heading = towards(beast.x, beast.z, pair.x, pair.z);
          const beat = (clock * 0.72 + side * 0.5) % 2;
          // One bows while the other springs.
          const bows = dances && beat < 1 ? Math.sin(beat * Math.PI) : 0;
          const springs = dances && beat >= 1 && beat < 1.6 ? Math.sin(((beat - 1) / 0.6) * Math.PI) : 0;
          beast.y = terrainHeight(beast.x, beast.z) + springs * 0.75;
          ease(beast, joint['neck.1'], -1.1 * bows + 0.25 * springs, 0, 0, 7, dt);
          ease(beast, joint['neck.2'], -0.5 * bows, 0, 0, 7, dt);
          ease(beast, joint.head, 0.2 * springs, 0, 0, 7, dt);
        });
      });
      herd.update(dt, player);
    },
  };
}
