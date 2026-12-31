// The herd out on the plain: zebras and wildebeest together, forty of them, that graze a while and then move on, those in
// front first and the rest strung out after them, over the plain and back. They cross the way over the middle when nobody
// is coming along it, and whoever drives up to them has them walk aside.
import { angleDelta, clamp, createRandom, damp } from '../../core/math.js';
import { SAVANNA } from '../savanna.js';
import { createBeasts, ease } from './savanna-beasts.js';
import { carComing, carFrom, giveWay, walkTo } from './savanna-walk.js';

/** Where they graze, one place after another and back again: [x, z]. The first is in the view from the gap. */
export const PASTURES = [
  [-2482, -540],
  [-2592, -604],
  [-2606, -664],
  [-2572, -728],
];
/** How far apart they stand, how long they stay (s), and how fast they walk (m/s). */
const APART = 3.7;
const STAYS = 55;
const PACE = 1.15;
/** How far from the middle of a way none of them stops, and how far off a car on it is waited for. */
const CLEAR = 7.5;
const WAITS = 52;
/** How far each bends its neck and its head to the grass. */
export const BITES = { zebra: [-1.65, 0.36], wildebeest: [-1.55, 0.76] };
const ZEBRAS = 17;
const WILDEBEEST = 23;
const AWAY = 1e6;

/**
 * Has `one` graze as time goes by: its head down for some seconds and up for a few, looking about. `clock` is its own;
 * `down` is how far it bends its neck and its head to reach the grass.
 */
export function graze(beast, one, joint, dt, [neck, head]) {
  one.clock -= dt;
  if (one.clock < 0) {
    one.down = !one.down;
    one.clock = one.down ? 5 + one.random() * 11 : 1.6 + one.random() * 3.4;
    one.look = one.down ? 0 : (one.random() - 0.5) * 1.1;
  }
  beast.grazes = one.down;
  const bite = one.down ? Math.sin(one.clock * 5.2) * 0.035 : 0;
  ease(beast, joint.neck, one.down ? neck : 0.02, one.look * 0.45, 0, 1.5, dt);
  ease(beast, joint.head, (one.down ? head : -0.04) + bite, one.look * 0.55, 0, 1.8, dt);
}

/** Holds its head as it walks: up, nodding a little at every step. */
export function headUp(beast, joint, dt, nod = 0.05) {
  beast.grazes = false;
  const step = Math.sin(beast.stride * Math.PI * 4) * nod;
  ease(beast, joint.neck, -0.12 + step, 0, 0, 2, dt);
  ease(beast, joint.head, 0.02 - step * 0.5, 0, 0, 2, dt);
}

/** Builds the herd. */
export function buildHerd(group) {
  const random = createRandom(8117);
  const zebras = createBeasts(group, 'zebra', ZEBRAS, {
    gait: 'grazer',
    most: 4,
    near: 60,
    seed: 11,
    low: BITES.zebra,
  });
  const gnus = createBeasts(group, 'wildebeest', WILDEBEEST, {
    gait: 'grazer',
    most: 4,
    near: 60,
    seed: 13,
    low: BITES.wildebeest,
  });
  if (!zebras || !gnus) return {};
  const ways = SAVANNA.ways.map(way => way.path);
  /** Where in the herd each one stands: spread out evenly, zebras in knots of their own. */
  const spots = [];
  for (let tries = 0; spots.length < ZEBRAS + WILDEBEEST && tries < 4000; tries++) {
    const [a, r] = [random() * Math.PI * 2, Math.sqrt(random())];
    const [x, z] = [Math.cos(a) * r * 23, Math.sin(a) * r * 17];
    if (spots.every(spot => Math.hypot(spot.x - x, spot.z - z) > APART)) spots.push({ x, z });
  }
  const knot = ({ x, z }) => Math.sin(x / 6.5 + 0.8) + Math.sin(z / 5.5 + x / 9);
  spots.sort((a, b) => knot(b) - knot(a));
  /** The nearest place to (x, z) that is well clear of every way. */
  const clear = (x, z) => {
    for (const path of ways) {
      if (!path.isNear(x, z, CLEAR)) continue;
      const near = path.nearest(x, z);
      const p = path.offset(near.s, (near.side < 0 ? -1 : 1) * CLEAR);
      return { x: p.x, z: p.z };
    }
    return { x, z };
  };
  const herd = spots.map((spot, i) => {
    const striped = i < ZEBRAS;
    const kind = striped ? zebras : gnus;
    const beast = kind.beasts[striped ? i : i - ZEBRAS];
    beast.size = 0.9 + random() * 0.16;
    beast.heading = random() * Math.PI * 2;
    // Some of them are young.
    if (i % 9 === 4) beast.size = 0.66;
    if (!striped) beast.coat = 0.85 + random() * 0.3;
    return {
      beast,
      kind,
      striped,
      /** Where it stands in each pasture. */
      stands: PASTURES.map(([x, z]) => clear(x + spot.x, z + spot.z)),
      spot,
      at: 0,
      wait: 0,
      clock: random() * 9,
      down: random() < 0.8,
      look: 0,
      moves: false,
      random: createRandom(8200 + i),
    };
  });
  for (const one of herd) Object.assign(one.beast, one.stands[0]);

  const colliders = Array.from({ length: 10 }, () => ({ x: AWAY, z: AWAY, radius: 0.5 }));
  let [at, way, clock] = [0, 1, 20];
  /** Sends all of them on to the next pasture, the foremost first. */
  function moveOn() {
    if (at + way < 0 || at + way >= PASTURES.length) way = -way;
    const [from, to] = [PASTURES[at], PASTURES[at + way]];
    at += way;
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [dx, dz] = [(to[0] - from[0]) / far, (to[1] - from[1]) / far];
    for (const one of herd) one.wait = clamp((24 - one.spot.x * dx - one.spot.z * dz) * 0.55 + one.random() * 7, 0, 60);
    for (const one of herd) one.at = at;
    clock = STAYS + far / PACE;
  }
  /** Whether it stands before a way that somebody is coming along. */
  function held(one, player) {
    if (!player || Math.abs(player.speed ?? 0) < 0.6) return false;
    const { x, z, heading } = one.beast;
    if (carFrom(player, x, z) > WAITS) return false;
    const [ax, az] = [x - Math.sin(heading) * 6, z - Math.cos(heading) * 6];
    return ways.some(path => path.isNear(ax, az, 5) && !path.isNear(x, z, 4.2));
  }

  return {
    herd,
    colliders,
    moveOn,
    update(dt, _night, player) {
      clock -= dt;
      if (clock < 0) moveOn();
      let solid = 0;
      for (const one of herd) {
        const { beast, kind } = one;
        const off = carFrom(player, beast.x, beast.z);
        one.wait -= dt;
        const goal = one.stands[one.at];
        const left = Math.hypot(goal.x - beast.x, goal.z - beast.z);
        // One sets off once and goes the whole way, and doesn't go back for a step aside.
        if (one.wait < 0 && left > (one.moves ? 1.2 : 4.5)) one.moves = true;
        else if (left < 1.2) one.moves = false;
        const aside =
          off < 9 || (off < 34 && carComing(player, beast.x, beast.z, 4.6, 3.2))
            ? giveWay(beast, player, Math.max(9, off + 1), 1.5, dt)
            : false;
        if (aside) headUp(beast, kind.joint, dt);
        else if (one.moves) {
          const pace = held(one, player) ? 0 : PACE * (0.92 + (one.spot.x % 1) * 0.08);
          walkTo(beast, goal.x, goal.z, pace, dt, { rate: 0.8, close: 1.1 });
          headUp(beast, kind.joint, dt);
          one.clock = Math.min(one.clock, 1);
          one.down = false;
        } else {
          beast.going = damp(beast.going ?? 0, 0, 2.5, dt);
          graze(beast, one, kind.joint, dt, one.striped ? BITES.zebra : BITES.wildebeest);
          // It takes a step or two now and then, the way it faces.
          const step = one.down && one.clock % 6 < 1.1 ? 0.35 * dt : 0;
          if (step && left < 3) {
            beast.x -= Math.sin(beast.heading) * step;
            beast.z -= Math.cos(beast.heading) * step;
          } else if (step)
            beast.heading +=
              clamp(angleDelta(beast.heading, Math.atan2(beast.x - goal.x, beast.z - goal.z)), -1, 1) * dt;
        }
        if (off < 30 && solid < colliders.length) {
          const ball = colliders[solid++];
          ball.x = beast.x;
          ball.z = beast.z;
        }
      }
      while (solid < colliders.length && colliders[solid].x !== AWAY) colliders[solid].x = colliders[solid++].z = AWAY;
      zebras.update(dt, player);
      gnus.update(dt, player);
    },
  };
}
