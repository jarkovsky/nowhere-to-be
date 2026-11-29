// A broken-down car taken home on a tow rope. It stands on the verge with its bonnet up and its
// lights blinking. When the player's car comes by close to its nose a rope hooks on by itself, and
// it stays on: the car follows the way the player drove, a rope's length behind, braking when the
// player brakes, so that the rope never goes over its bonnet. Stopping in the ring at a workshop
// lets the rope go, and the car rolls itself into its bay, shuts its bonnet, and toots. If the
// player stops for a long time, goes where the car can't follow or is carried off, the rope comes
// off and it waits where it is. Pure logic, independent of rendering.
import { angleDelta, clamp } from './math.js';
import {
  SPACING,
  addCrumb,
  createFollower,
  createRoute,
  layCrumbs,
  leaderAlong,
  poseAt,
  startRoute,
  stepFollower,
} from './follow.js';

/** How close the car's rope end comes to the broken-down car's nose for the rope to hook on, and the fastest it can be going. */
export const TOW_REACH = 8;
export const TOW_SPEED = 12.5;
/** The slack rope between the player's hook and the car's nose, and the least the car comes to it. */
export const ROPE_GAP = 4.2;
export const ROPE_LEAST = 2.6;
/** How far from the middle of a workshop's bay the player stops for the car to be let go, and how slowly, and for how long. */
export const RING = 5.5;
const RING_SPEED = 1.2;
const RING_TIME = 0.7;
/** How long the player can stand still, and how far the car can fall behind, before the rope comes off. */
const STOPPED = 25;
const FAR = 40;
/** The most a towed car follows at, and how far it is from the car it is moved to its bay. */
const TOP = 8;
/** How fast it rolls into its bay, in m/s, how fast it turns, and how long its bonnet takes to close, in seconds. */
const ROLL = 3;
const TURN = 3.5;
const CLOSE = 1.6;
/** The speed a car tows at: a weaker one more slowly. */
export const towSpeed = handling => clamp(3 + (handling?.pull ?? 6) * 0.55, 5, 7.6);
/** The time a rope takes to fall, and lies on the ground. */
const FALL = 0.6;
const LIE = 1.2;

const facing = heading => ({ x: -Math.sin(heading), z: -Math.cos(heading) });

/**
 * `spot` is where the car stands, { x, z, heading }; `front` how far its nose is from its middle,
 * `wheelbase` how far apart its axles are. `unfit(x, z)` says where it can't be towed: deep water
 * and the rough trails. `workshops` are the bays it can be taken to, { x, z, heading }, where the
 * car ends up in a bay facing `heading`.
 */
export function createTow({ spot, front, wheelbase, unfit = () => false, workshops }) {
  return {
    spot,
    front,
    wheelbase,
    unfit,
    workshops,
    /** 'waiting', 'towed', 'arriving' or 'parked'. */
    phase: 'waiting',
    x: spot.x,
    z: spot.z,
    heading: spot.heading,
    speed: 0,
    armed: true,
    time: 0,
    /** How long the player has stood still with the rope on, and how long they have stopped in the ring. */
    still: 0,
    ringed: 0,
    route: createRoute(512),
    follower: createFollower(),
    /** The workshop it is being taken to, while it is on the rope or rolling in. */
    bay: null,
    /** How far its bonnet is open, 1 to 0, and whether its hazard lights are blinking. */
    bonnet: 1,
    blinking: true,
    wait: 0,
    /** Set while it rolls in: where it is going, in turn. */
    goals: [],
    rope: {
      shown: false,
      attached: false,
      length: ROPE_GAP,
      hook: { x: 0, z: 0 },
      end: { x: 0, z: 0 },
      fall: 0,
      lying: 0,
    },
    /** What happened this step, for sounds: 'hook', 'toot'. */
    events: [],
  };
}

/** The car's nose, where the rope goes on it. */
export function noseOf(t) {
  const f = facing(t.heading);
  return { x: t.x + f.x * t.front, z: t.z + f.z * t.front };
}

/** True while the broken-down car is waiting or on the rope, for the map. */
export const needsHelp = t => t.phase === 'waiting' || t.phase === 'towed';

/** The nearest bay to (x, z), or null. */
export function nearestBay(workshops, x, z) {
  let best = null;
  let bestDistance = Infinity;
  for (const bay of workshops) {
    const d = Math.hypot(bay.x - x, bay.z - z);
    if (d < bestDistance) [best, bestDistance] = [bay, d];
  }
  return best;
}

function drop(t) {
  Object.assign(t.rope, { attached: false, fall: 0, lying: 0 });
}

/** The rope comes off and the car stays where it is, to be picked up again later. */
function release(t) {
  drop(t);
  Object.assign(t, { phase: 'waiting', armed: false, speed: 0, still: 0, ringed: 0, bay: null });
}

/** The way the car goes to its bay: first to a point square to it, a few metres out, then in. */
function roll(t, dt) {
  const goal = t.goals[0];
  const dx = goal.x - t.x;
  const dz = goal.z - t.z;
  const distance = Math.hypot(dx, dz);
  const last = t.goals.length === 1;
  const slow = last ? clamp(distance * 1.2, 0.4, ROLL) : ROLL;
  const step = Math.min(distance, slow * dt);
  const toward = distance > 0.01 ? Math.atan2(-dx, -dz) : t.heading;
  // It turns towards where it is going, and in the end to lie as the bay does.
  const want = last && distance < 2 ? goal.heading : toward;
  t.heading += angleDelta(t.heading, want) * (1 - Math.exp(-TURN * dt));
  if (distance > 0.01) {
    t.x += (dx / distance) * step;
    t.z += (dz / distance) * step;
  }
  t.speed = step / dt;
  if (distance < 0.12 && (!last || Math.abs(angleDelta(t.heading, goal.heading)) < 0.05)) {
    if (last) {
      t.speed = 0;
      t.heading = goal.heading;
    } else t.goals.shift();
  }
  return last && distance < 0.12 && t.speed === 0;
}

/**
 * Moves the tow on by `dt` seconds, after the car has been driven for the step. `car` is the
 * driving state ({ x, z, speed }), `hook` where the rope goes on it. `busy` keeps the rope off
 * while the car is carried by something else (the ferry, another rope). A car that has been put
 * somewhere else (the map) has left the way the tow follows, and the rope comes off.
 */
export function stepTow(t, car, hook, dt, { busy = false } = {}) {
  t.events.length = 0;
  if (dt <= 0) return t;
  t.time += dt;
  const { rope } = t;
  switch (t.phase) {
    case 'waiting': {
      t.speed = 0;
      const nose = noseOf(t);
      const near = Math.hypot(hook.x - nose.x, hook.z - nose.z);
      if (!t.armed) {
        if (near > 14) t.armed = true;
      } else if (!busy && near < TOW_REACH && Math.abs(car.speed) <= TOW_SPEED) {
        t.phase = 'towed';
        t.still = 0;
        t.ringed = 0;
        // It sets off straight ahead and curves round to where the rope's end is, and follows the car's way from there.
        const f = facing(t.heading);
        const a = { x: t.x + f.x * t.front, z: t.z + f.z * t.front };
        const b = { x: a.x + f.x * 3.5, z: a.z + f.z * 3.5 };
        startRoute(t.route, [
          [t.x - f.x * t.wheelbase * 0.5, t.z - f.z * t.wheelbase * 0.5],
          [t.x + f.x * t.wheelbase * 0.5, t.z + f.z * t.wheelbase * 0.5],
          [a.x, a.z],
        ]);
        const steps = Math.max(
          1,
          Math.ceil((Math.hypot(b.x - a.x, b.z - a.z) + Math.hypot(hook.x - b.x, hook.z - b.z)) / SPACING),
        );
        for (let k = 1; k <= steps; k++) {
          const u = k / steps;
          const [w0, w1, w2] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
          addCrumb(t.route, w0 * a.x + w1 * b.x + w2 * hook.x, w0 * a.z + w1 * b.z + w2 * hook.z);
        }
        Object.assign(t.follower, { s: t.wheelbase * 0.5, speed: 0 });
        Object.assign(rope, {
          shown: true,
          attached: true,
          fall: 0,
          lying: 0,
          length: ROPE_GAP,
          hook: { x: hook.x, z: hook.z },
          end: nose,
        });
        t.events.push('hook');
      }
      break;
    }
    case 'towed': {
      if (busy || !layCrumbs(t.route, hook.x, hook.z, car.speed)) {
        release(t);
        break;
      }
      const nose = noseOf(t);
      t.still = Math.abs(car.speed) < 0.3 ? t.still + dt : 0;
      const far = Math.hypot(hook.x - nose.x, hook.z - nose.z) > FAR;
      if (t.still > STOPPED || far || t.unfit(hook.x, hook.z) || t.unfit(nose.x, nose.z)) {
        release(t);
        break;
      }
      t.bay = nearestBay(t.workshops, hook.x, hook.z);
      const along = leaderAlong(t.route, hook.x, hook.z);
      stepFollower(t.follower, t.route, { along, speed: car.speed }, dt, {
        length: t.front,
        gap: ROPE_GAP,
        least: ROPE_LEAST,
        top: TOP,
      });
      poseAt(t.route, t.follower.s, t.wheelbase, t);
      t.speed = t.follower.speed;
      const end = noseOf(t);
      rope.hook = { x: hook.x, z: hook.z };
      rope.end = end;
      rope.length = Math.max(ROPE_GAP, Math.hypot(hook.x - end.x, hook.z - end.z) + 0.2);
      // Stopped in the ring, the rope comes off and the car rolls itself in.
      const inside =
        Math.hypot(hook.x - t.bay.x, hook.z - t.bay.z) < RING + 2.5 &&
        Math.hypot(car.x - t.bay.x, car.z - t.bay.z) < RING;
      t.ringed = inside && Math.abs(car.speed) < RING_SPEED ? t.ringed + dt : 0;
      if (t.ringed > RING_TIME) {
        drop(t);
        const bay = t.bay;
        const out = facing(bay.heading);
        t.phase = 'arriving';
        t.wait = 0;
        t.goals = [{ x: bay.x - out.x * 6, z: bay.z - out.z * 6, heading: bay.heading }, bay];
      }
      break;
    }
    case 'arriving': {
      const done = roll(t, dt);
      t.bonnet = Math.max(0, t.bonnet - dt / CLOSE);
      if (done && t.bonnet === 0) {
        Object.assign(t, { phase: 'parked', wait: 0, speed: 0, blinking: false });
        t.events.push('toot');
      }
      break;
    }
    case 'parked':
      t.wait += dt;
      t.speed = 0;
      break;
    default:
  }
  // A rope that has come off falls to the ground and lies there until it is gone.
  if (!rope.attached && rope.shown) {
    rope.fall = Math.min(1, rope.fall + dt / FALL);
    if (rope.fall >= 1) rope.lying += dt;
    if (rope.lying > LIE) rope.shown = false;
  }
  return t;
}
