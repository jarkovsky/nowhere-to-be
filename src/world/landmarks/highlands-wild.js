// The highlands' animals: small shaggy horses that go over the river in a string, sheep in twos and threes, reindeer on the
// moss, a fox at the edge of the lava, golden plovers that run and stop, a raven that keeps a car company from cairn to cairn,
// terns over the lagoon and seals on its ice, whooper swans, and a snowy owl on her stone. They are modelled in Blender
// (see models/README.md), a little over life size, the small ones more so than the large.
import * as THREE from 'three';
import { angleDelta, clamp, createRandom, damp, smoothstep, valueNoise } from '../../core/math.js';
import { animalKit, createFlock } from '../animals.js';
import { vertexColorMaterial } from '../build.js';
import { rockOf } from '../critterparts.js';
import { createDodge, stepDodge } from '../dodge.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { createPath } from '../path.js';
import { terrainHeight, waterDepth } from '../terrain.js';
import { createFlyers, createPuppets, yawTo } from './highlands-birds.js';

const { place, lagoon } = HIGHLANDS_LIE;
const LOOP = HIGHLANDS.ways.find(({ id }) => id === 'highlands-loop');
const AWAY = { x: Infinity, z: Infinity };

/** How much of its model's size each kind is drawn. */
const SIZE = {
  horse: 0.86,
  reindeer: 0.86,
  sheep: 0.84,
  fox: 0.56,
  plover: 0.76,
  raven: 0.78,
  tern: 0.66,
  owl: 0.78,
  whooper: 0.74,
  seal: 0.9,
};

/** The heading of an animal of animals.js that looks the way (dx, dz). */
const facing = (dx, dz) => Math.atan2(-dz, dx);
/** The car as the dodging has it, made once. */
const car = { x: 0, z: 0, vx: 0, vz: 0 };
const carOf = player => Object.assign(car, { x: player.x, z: player.z, vx: player.vx ?? 0, vz: player.vz ?? 0 });

/** How long they hold their heads up once a horn has sounded, seconds. */
const LISTEN = 5;

/**
 * Has `kind` stand about in `group` where `spots` says, [x, z, scale, coat] in the land's own metres, each within `roams` of its place:
 * it eats, walks a few steps and eats again, lifts its head at a car or a horn, and steps out of a car's way.
 */
function createGrazers(group, name, spots, { seed, roams = 5, pace = 0.7, rests = [5, 14], wary = 24, size = 1 }) {
  const kit = animalKit(name);
  if (!kit) return {};
  const flock = createFlock(group, kit, spots.length, { seed });
  const random = createRandom(seed);
  const beasts = spots.map(([lx, lz, scale = 1, coat]) => {
    const [x, z] = place([lx, lz]);
    return {
      home: { x, z },
      to: { x, z },
      dodge: createDodge(),
      waits: random() * rests[1],
      moving: 0,
      at: { x, z, heading: random() * 6.3, scale: scale * size, nod: 0, look: 0, coat: coat && new THREE.Color(coat) },
      px: x,
      pz: z,
      eats: random() * 9,
    };
  });
  let listens = 0;
  const horn = { x: 0, z: 0 };
  let time = 0;
  return {
    beasts,
    getState: () => ({ listening: listens > 0 }),
    hearHorn(x, z) {
      listens = LISTEN;
      Object.assign(horn, { x, z });
    },
    update(dt, _night, player) {
      time += dt;
      listens = Math.max(0, listens - dt);
      flock.begin(player ?? AWAY);
      for (let i = 0; i < beasts.length; i++) {
        const one = beasts[i];
        const { at, home, to } = one;
        const near = player ? Math.hypot(player.x - at.x, player.z - at.z) : Infinity;
        const watches = listens > 0 || near < wary;
        let left = Math.hypot(to.x - one.px, to.z - one.pz);
        if (left < 0.15) {
          one.waits -= dt;
          if (one.waits < 0 && !watches) {
            const [a, out] = [random() * 6.3, roams * Math.sqrt(random())];
            const [x, z] = [home.x + Math.cos(a) * out, home.z + Math.sin(a) * out];
            if (waterDepth(x, z) <= 0 && !HIGHLANDS.wayAt(x, z, 1.5)) Object.assign(to, { x, z });
            one.waits = rests[0] + random() * (rests[1] - rests[0]);
          }
        }
        one.moving = damp(one.moving, left >= 0.15 && !watches ? pace : 0, 4, dt);
        left = Math.max(left, 1e-6);
        const on = Math.min(left, one.moving * dt);
        const [dx, dz] = [(to.x - one.px) / left, (to.z - one.pz) / left];
        one.px += dx * on;
        one.pz += dz * on;
        const spot = player ? stepDodge(one.dodge, one.px, one.pz, carOf(player), dt) : null;
        at.x = spot ? spot.x : one.px;
        at.z = spot ? spot.z : one.pz;
        const want = spot?.facing ?? (one.moving > 0.1 ? facing(dx, dz) : at.heading);
        at.heading += angleDelta(at.heading, want) * Math.min(1, dt * 3.5);
        const still = one.moving < 0.1 && !spot?.moving;
        const down = still && !watches && Math.sin(time * 0.21 + one.eats) > -0.35;
        at.nod = damp(at.nod, down ? kit.graze : watches ? -0.12 : 0.1, 2.6, dt);
        const eye = listens > 0 ? horn : player;
        const look =
          watches && still ? clamp(angleDelta(at.heading, facing(eye.x - at.x, eye.z - at.z)), -1.1, 1.1) : 0;
        at.look = damp(at.look, look, 2.4, dt);
        flock.place(i, at, dt);
      }
      flock.end();
    },
  };
}

// --- The horses ---------------------------------------------------------------------------

const COATS = ['#8a5a36', '#4a3a30', '#c59a62', '#8d8780', '#a0673b', '#d6cbb8', '#6b4a35'];
/** The way they go over the river, upstream of the track's own ford, from the south bank to the north. */
const STRING = createPath(
  [
    [184, 116],
    [168, 92],
    [157, 52],
    [149, 10],
    [140, -30],
    [131, -70],
    [112, -98],
  ].map(place),
  { spacing: 1 },
);
const GAP = 3.7;

/** Seven horses that stand about on one bank until a car comes by, and then go over to the other, one behind another. */
export function buildHorses(group) {
  const kit = animalKit('shaggyhorse');
  if (!kit) return {};
  const flock = createFlock(group, kit, COATS.length, { seed: 7411 });
  const random = createRandom(7411);
  const last = COATS.length - 1;
  /** Where number `i` stands when they are over: `way` 1 on the north bank, -1 on the south. */
  const goal = (i, way) => (way > 0 ? STRING.length - 3 - i * GAP : 3 + (last - i) * GAP);
  const herd = COATS.map((coat, i) => ({
    s: goal(i, -1),
    aside: (random() - 0.5) * 13,
    pace: 0,
    eats: random() * 9,
    dodge: createDodge(),
    at: {
      x: 0,
      z: 0,
      heading: 1 + random() * 4,
      scale: SIZE.horse * (0.94 + random() * 0.1),
      nod: 0,
      look: 0,
      coat: new THREE.Color(coat),
    },
  }));
  const middle = STRING.at(STRING.length / 2);
  const horn = { x: 0, z: 0 };
  let [way, going, waited, time, listens] = [-1, false, 101, 0, 0];
  return {
    herd,
    getState: () => ({ way, going, listening: listens > 0 }),
    hearHorn(x, z) {
      listens = LISTEN;
      Object.assign(horn, { x, z });
    },
    update(dt, _night, player) {
      time += dt;
      listens = Math.max(0, listens - dt);
      const from = player ? Math.hypot(player.x - middle.x, player.z - middle.z) : Infinity;
      waited = going ? 0 : waited + dt;
      if (!going && waited > 100 && from < 120) {
        going = true;
        way = -way;
      }
      let there = true;
      flock.begin(player ?? AWAY);
      for (let i = 0; i < herd.length; i++) {
        const one = herd[i];
        const { at } = one;
        const left = (goal(i, way) - one.s) * way;
        let pace = going && left > 0.3 ? 1.55 : 0;
        // One behind another, whoever is in front.
        const ahead = herd[way > 0 ? i - 1 : i + 1];
        if (ahead && (ahead.s - one.s) * way < GAP * 0.8) pace = Math.min(pace, 0.5);
        if (going && left > 0.3) there = false;
        // At the horn they stop where they are and look.
        if (listens > LISTEN - 2.5) pace = 0;
        one.pace = damp(one.pace, pace, 2, dt);
        one.s = clamp(one.s + one.pace * way * dt, 0, STRING.length);
        // On the banks they stand scattered, and draw into line on their way down to the water.
        const loose = 1 - smoothstep(Math.min(one.s, STRING.length - one.s), 22, 46);
        const p = STRING.offset(one.s, one.aside * loose + Math.sin(i * 2.3) * 0.5);
        const spot = player ? stepDodge(one.dodge, p.x, p.z, carOf(player), dt) : p;
        at.x = spot.x;
        at.z = spot.z;
        const walks = one.pace > 0.25;
        const want = spot.facing ?? (walks ? facing(p.dx * way, p.dz * way) : at.heading);
        at.heading += angleDelta(at.heading, want) * Math.min(1, dt * 2.6);
        const near = player ? Math.hypot(player.x - at.x, player.z - at.z) : Infinity;
        const watches = listens > 0 || near < 22;
        const down = !walks && !watches && Math.sin(time * 0.19 + one.eats) > -0.3;
        at.nod = damp(at.nod, down ? kit.graze : watches ? -0.14 : 0.12, 2.2, dt);
        const eye = listens > 0 ? horn : player;
        const look =
          watches && !walks ? clamp(angleDelta(at.heading, facing(eye.x - at.x, eye.z - at.z)), -1.1, 1.1) : 0;
        at.look = damp(at.look, look, 2.2, dt);
        flock.place(i, at, dt);
      }
      flock.end();
      if (going && there) going = false;
    },
  };
}

// --- Sheep, reindeer, plovers and the fox -------------------------------------------------

const [FLEECE, BROWN, DARK] = ['#e6ddcb', '#8a6a4e', '#4b403a'];

export const buildSheep = group =>
  createGrazers(
    group,
    'hornedsheep',
    [
      [-66, 292, 1, FLEECE],
      [-62.5, 295, 0.94, BROWN],
      [-68, 297, 0.66, FLEECE],
      [128, 296, 1.04, FLEECE],
      [132, 293, 0.96, DARK],
      [-352, 72, 1, FLEECE],
      [-349, 76, 0.7, FLEECE],
      [-356, 77, 0.98, FLEECE],
    ],
    { seed: 7417, size: SIZE.sheep, roams: 6, wary: 20 },
  );

export const buildReindeer = group =>
  createGrazers(
    group,
    'hillreindeer',
    [
      [-128, 178, 1.04],
      [-134, 171, 0.95],
      [-122, 169, 0.92],
      [-139, 181, 0.97],
      [-117, 180, 0.7],
      [-130, 163, 0.9],
    ],
    { seed: 7423, size: SIZE.reindeer, roams: 7, wary: 34 },
  );

/** They run a few steps, stop dead, bow for something, and run on. */
export const buildPlovers = group =>
  createGrazers(
    group,
    'plover',
    [
      [62, 226],
      [69, 221],
      [57, 218],
      [-24, 214],
      [-31, 218],
      [52, -176],
      [45, -179],
    ],
    { seed: 7433, size: SIZE.plover, roams: 6, pace: 1.9, rests: [0.8, 4], wary: 9 },
  );

export const buildFox = group =>
  createGrazers(group, 'arcticfox', [[-214, 62]], {
    seed: 7451,
    size: SIZE.fox,
    roams: 26,
    pace: 1.5,
    rests: [2, 7],
    wary: 22,
  });

// --- The raven ----------------------------------------------------------------------------

/**
 * A raven that has taken to the car. It sits on a cairn or a stake ahead, lets the car come up, and flies on to the next,
 * whichever way round it is driven. `perches` are { s, x, y, z }, by how far along the loop they are.
 */
export function buildRaven(group, perches) {
  const flyers = createFlyers(group, 'raven', 1, { scale: SIZE.raven, reach: 3 });
  if (!flyers || !perches.length) return {};
  const { length } = LOOP.path;
  const [bird] = flyers.birds;
  const first = perches[0];
  Object.assign(bird, { x: first.x, y: first.y, z: first.z });
  // Until it has first been drawn, the land knows by this where it is: in the middle of all it flies between.
  const box = new THREE.Box3().setFromPoints(perches);
  box.getCenter(flyers.sphere.center);
  // It sits there from the first, for it may be a while before its turn comes to be moved.
  flyers.sit(0);
  flyers.done();
  let at = first;
  let [time, look, rests] = [0, 0, 0];
  return {
    bird,
    getState: () => ({ on: at.s, flies: bird.gone < 1 }),
    update(dt, _night, player) {
      time += dt;
      flyers.sphere.center.set(bird.x, bird.y, bird.z);
      if (bird.gone < 1) {
        if (flyers.travel(0, dt)) rests = 0;
        flyers.done();
        return;
      }
      rests += dt;
      const away = player ? Math.hypot(player.x - bird.x, player.z - bird.z) : Infinity;
      const speed = player ? Math.hypot(player.vx ?? 0, player.vz ?? 0) : 0;
      if (speed > 1.5 && (away < 15 || away > 130) && rests > 1.2) {
        const { s, distance, sample } = LOOP.path.nearest(player.x, player.z);
        if (distance < 30) {
          const way = sample.dx * player.vx + sample.dz * player.vz > 0 ? 1 : -1;
          // The first one that is far enough ahead of the car, and not so far that it is lost to sight.
          let best = null;
          let least = Infinity;
          for (const one of perches) {
            const ahead = ((((one.s - s) * way) % length) + length) % length;
            if (ahead > 42 && ahead < least) [best, least] = [one, ahead];
          }
          if (best && best !== at && least < 230) {
            at = best;
            flyers.send(0, at.x, at.y, at.z, Math.max(11, speed + 6), 3 + least * 0.02);
          }
        }
      }
      const turned =
        away < 45 ? clamp(angleDelta(bird.yaw, yawTo(player.x - bird.x, player.z - bird.z)), -1.7, 1.7) : 0;
      // It looks about once it has settled.
      const about = 0.25 * smoothstep(rests, 0.5, 1.5);
      look = damp(look, turned + about * Math.sin(time * 0.9) * Math.sin(time * 0.37), 5, dt);
      // It bows as it calls.
      flyers.sit(0, look, 0.5 * smoothstep(Math.sin(time * 0.7), 0.93, 0.99));
      flyers.done();
    },
  };
}

// --- The terns over the lagoon ------------------------------------------------------------

export function buildTerns(group) {
  const COUNT = 7;
  const flyers = createFlyers(group, 'tern', COUNT, { scale: SIZE.tern, reach: 75, shadows: false });
  if (!flyers) return {};
  const [cx, cz] = place([-196, -166]);
  flyers.sphere.center.set(cx, lagoon.level + 8, cz);
  const drawn = { up: 0.2, wide: 0.55, pitch: 0, roll: 0 };
  let time = 0;
  const spot = { x: 0, z: 0 };
  /** Where tern `i` is over the water at a time: round and round, no two rounds alike. */
  const over = (i, t) => {
    const a = (t * 0.24 + i * 2.1) * (i % 2 ? 1 : -1);
    spot.x = cx + Math.cos(a) * (24 + 7 * Math.sin(t * 0.13 + i * 1.7)) + (i % 3) * 7;
    spot.z = cz + Math.sin(a) * (15 + 5 * Math.sin(t * 0.17 + i)) + Math.sin(i * 2) * 6;
    return spot;
  };
  return {
    birds: flyers.birds,
    update(dt) {
      time += dt;
      for (let i = 0; i < COUNT; i++) {
        const bird = flyers.birds[i];
        // Every so often one stands still in the air with its head down, drops into the water and is up again.
        const cycle = (time + i * 5.3) % 23;
        const hangs = smoothstep(cycle, 17, 18.2) * (1 - smoothstep(cycle, 21.6, 23));
        const drop = smoothstep(cycle, 19.6, 20.3) * (1 - smoothstep(cycle, 20.5, 21.8));
        bird.slow = (bird.slow ?? i * 7) + dt * (1 - 0.97 * hangs);
        const { x, z } = over(i, bird.slow);
        const [dx, dz] = [x - bird.x, z - bird.z];
        if (dx * dx + dz * dz > 1e-5) {
          const off = angleDelta(bird.yaw, yawTo(dx, dz));
          bird.yaw += off * Math.min(1, dt * 4);
          drawn.roll = clamp(off * 2, -0.6, 0.6) * (1 - hangs);
        }
        bird.x = x;
        bird.z = z;
        const high = 7 + 2.4 * Math.sin(time * 0.31 + i * 1.3) + (i % 3);
        bird.y = lagoon.level + 0.1 + high * (1 - drop);
        bird.beat += dt * (11 + hangs * 7);
        drawn.wide = 0.55 * (1 - 0.75 * drop);
        drawn.up = 0.18 + 0.7 * drop;
        drawn.pitch = -1.2 * smoothstep(cycle, 19.4, 19.8) * (1 - smoothstep(cycle, 20.3, 20.7));
        flyers.fly(i, drawn);
      }
      flyers.done();
    },
  };
}

// --- The owl ------------------------------------------------------------------------------

/** Her stones, on the slope under the road. */
const STONES = [
  { x: -34, z: 252 },
  { x: -92, z: 262 },
  { x: -8, z: 278 },
];

export function buildOwl(group, obstacles) {
  const flyers = createFlyers(group, 'snowyowl', 1, { scale: SIZE.owl, reach: 3 });
  const tops = STONES.map((stone, k) => {
    const [x, z] = place([stone.x, stone.z]);
    const geometry = rockOf(61 + k, [1.9, 1.5, 1.6], { moss: 0.25 });
    // The stone of these parts is black.
    const { array } = geometry.attributes.color;
    for (let i = 0; i < array.length; i++) array[i] *= [0.15, 0.16, 0.2][i % 3];
    const mesh = new THREE.Mesh(geometry, vertexColorMaterial);
    mesh.position.set(x, terrainHeight(x, z) - 0.3, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    obstacles.push({ x, z, radius: 0.9 });
    return { x, y: mesh.position.y + geometry.boundingBox.max.y - 0.05, z };
  });
  if (!flyers) return {};
  const [bird] = flyers.birds;
  Object.assign(bird, tops[0], { yaw: yawTo(0.2, -1) });
  flyers.sphere.center.copy(tops[0]);
  /** Where she looks of herself at a time: about her, a quarter turn at a time. */
  const about = time => (Math.round(valueNoise(time * 0.22, 3, 7457) * 4) - 2) * 0.8;
  let [on, look, time] = [0, about(0), 0];
  // Like the raven, she is there before her turn comes to be moved.
  flyers.sit(0, look);
  flyers.done();
  return {
    bird,
    getState: () => ({ on, flies: bird.gone < 1 }),
    update(dt, _night, player) {
      time += dt;
      flyers.sphere.center.set(bird.x, bird.y, bird.z);
      if (bird.gone < 1) {
        // Low over the ground, on slow wings.
        flyers.travel(0, dt, 7.5);
        flyers.done();
        return;
      }
      const away = player ? Math.hypot(player.x - bird.x, player.z - bird.z) : Infinity;
      if (away < 13) {
        // To whichever of her stones is furthest from the car.
        let most = 0;
        tops.forEach((top, k) => {
          const far = Math.hypot(top.x - player.x, top.z - player.z);
          if (k !== on && far > most) [on, most] = [k, far];
        });
        flyers.send(0, tops[on].x, tops[on].y, tops[on].z, 8, 1.2);
      }
      // She turns her head after a car as far as it goes, and else looks about.
      const turned =
        away < 60 ? clamp(angleDelta(bird.yaw, yawTo(player.x - bird.x, player.z - bird.z)), -2.6, 2.6) : about(time);
      look = damp(look, turned, 4, dt);
      flyers.sit(0, look);
      flyers.done();
    },
  };
}

// --- Swans and seals ----------------------------------------------------------------------

/** Two swans at the lagoon's mouth and three in its quiet corner, that turn about each other and put their heads under. */
export function buildWhoopers(group) {
  const SWANS = [
    { x: -178, z: -168, a: 0.4 },
    { x: -174.6, z: -166.4, a: 0.9 },
    { x: -276, z: -176, a: 2.4 },
    { x: -272.8, z: -173.6, a: 2.9 },
    { x: -278.6, z: -172.4, a: 1.8 },
  ];
  const puppets = createPuppets(
    group,
    'whooper',
    SWANS.length,
    { body: { nodes: ['body'] }, head: { nodes: ['head'], on: 'head' } },
    { reach: 62 },
  );
  if (!puppets) return {};
  puppets.sphere.center.set(...place([-226, 0]).slice(0, 1), lagoon.level, place([0, -170])[1]);
  let time = 0;
  return {
    update(dt) {
      time += dt;
      for (let i = 0; i < SWANS.length; i++) {
        const { x, z, a } = SWANS[i];
        const t = time * 0.05 + i * 2;
        const [wx, wz] = place([x + Math.sin(t) * 1.7, z + Math.cos(t * 0.8) * 1.3]);
        const yaw = a + Math.sin(time * 0.043 + i) * 0.7;
        puppets.stand(wx, lagoon.level - 0.14 + Math.sin(time * 0.9 + i) * 0.012, wz, yaw, SIZE.whooper);
        puppets.set('body', i);
        const under = smoothstep(Math.sin(time * 0.17 + i * 1.9), 0.55, 0.8);
        puppets.set('head', i, -1.75 * under, X_AXIS, (1 - under) * 0.5 * Math.sin(time * 0.31 + i * 2.2));
      }
      puppets.done();
    },
  };
}
const X_AXIS = new THREE.Vector3(1, 0, 0);

/**
 * Has seals lie on a piece of ice: `floe` is what they go with as it rocks, `on` its shape, and `lie` where each lies, { x, z, yaw }, in
 * the frame of the ice. Gives back what moves them.
 */
export function sealsOn(floe, on, lie, grown = 1) {
  const group = new THREE.Group();
  floe.add(group);
  const puppets = createPuppets(
    group,
    'spottedseal',
    lie.length,
    {
      body: { nodes: ['body', 'flipper.l', 'flipper.r'] },
      head: { nodes: ['head'], on: 'head' },
      tail: { nodes: ['tail'], on: 'tail' },
    },
    { reach: 4, shadows: true },
  );
  if (!puppets) return { update() {} };
  // On the ice itself, whose top slopes, and not as high as the nearest of its corners.
  const ice = new THREE.Mesh(on);
  const ray = new THREE.Raycaster();
  const topAt = (x, z) => {
    ray.set(new THREE.Vector3(x, 50, z), new THREE.Vector3(0, -1, 0));
    return ray.intersectObject(ice)[0]?.point.y;
  };
  const tops = lie.map(({ x, z, yaw }) => {
    const under = [-0.4, 0, 0.4].map(out => topAt(x + Math.sin(yaw) * out, z + Math.cos(yaw) * out));
    return Math.min(...under.filter(y => y !== undefined));
  });
  const scale = SIZE.seal / grown;
  return {
    group,
    update(time, player, at) {
      const near = player ? Math.hypot(player.x - at.x, player.z - at.z) : Infinity;
      group.visible = near < 260;
      if (!group.visible) return;
      lie.forEach(({ x, z, yaw }, i) => {
        puppets.stand(x, tops[i] - 0.06, z, yaw, scale);
        puppets.set('body', i);
        // Each lifts its head by turns, and longer when somebody is on the shore.
        const up = smoothstep(Math.sin(time * 0.23 + i * 2.1), near < 60 ? -0.6 : 0.3, near < 60 ? -0.2 : 0.7);
        puppets.set('head', i, -0.28 + up * 0.5, X_AXIS, up * 0.6 * Math.sin(time * 0.4 + i));
        puppets.set('tail', i, 0.45 * smoothstep(Math.sin(time * 0.31 + i * 1.3), 0.75, 0.95));
      });
      puppets.done();
    },
  };
}
