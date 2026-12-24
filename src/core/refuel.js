// Filling up at a petrol pump. A car that comes to a stop in the pump's bay is held there while the
// nozzle swings across to its filler, the lamps on the pump light one by one and the nozzle goes
// back, and is then let go. Nothing is counted or kept. This is the logic on its own; world/pumps.js
// builds the pump and draws it.
import { clamp, smoothstep } from './math.js';

/** How many lamps there are in the pump's column. */
export const LAMPS = 6;
/** How long the nozzle takes to reach the car, each lamp takes to light, the last stays lit, and the nozzle takes to go back, in seconds. */
export const TIMES = { reach: 1.4, lamp: 0.7, full: 0.5, back: 1.2 };
/** How long the car is held, in seconds: the whole of the filling. */
export const FILLING = TIMES.reach + LAMPS * TIMES.lamp + TIMES.full + TIMES.back;
/** The longest the car is ever held for, however it goes. */
export const MOST = 10;
/** Slower than this, in the bay, the car is held. */
export const STILL = 1;
/** On cruise, a car heading for the bay starts slowing this far from its middle. */
export const APPROACH = 16;
/** How hard a car on cruise brakes for the bay, in m/s², and how far short of its middle it is meant to stop. */
const EASE = 1.25;
const SHORT = 1.2;
/** A car carried or put this far from where it was held has gone: the filling stops. */
const MOVED = 3;
/** Once filled, a car is offered another fill only after it has been this far from the bay. */
export const AGAIN = 60;
/** How far the nozzle goes back at once if the car is gone, and how long the lamps stay lit after it is let go. */
const SNAP = 3;
const AFTERGLOW = 3;

/** A pump that is waiting for a car. */
export function createRefuel() {
  return {
    /** 'idle' waiting, 'filling' holding a car, 'done' let go and waiting for it to go away. */
    phase: 'idle',
    /** How long the filling has gone on. */
    time: 0,
    /** How far the nozzle is from the pump towards the car's filler, from 0 to 1. */
    reach: 0,
    /** How many of the lamps are lit; a part of one is on its way. */
    lamps: 0,
    /** How far the pump's wheel has turned. */
    wheel: 0,
    /** Which side of the car the pump is on, -1 on its left and 1 on its right. */
    side: 1,
    /** Where the car was when it was held. */
    at: { x: 0, z: 0 },
    glow: 0,
    /** What happened this step: 'held', 'full', 'let go' or 'aborted'. */
    events: [],
  };
}

/**
 * The bay in the world: `x`, `z`, `rotation` its middle and how it is turned (as for localFrame),
 * `halfLength` and `halfWidth` how far its ring reaches along that frame's X and Z, and `pump`
 * the pump's middle, { x, z }.
 */
export function inBay(bay, x, z) {
  const cos = Math.cos(bay.rotation);
  const sin = Math.sin(bay.rotation);
  const [dx, dz] = [x - bay.x, z - bay.z];
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return (lx / bay.halfLength) ** 2 + (lz / bay.halfWidth) ** 2 < 1;
}

/**
 * The fastest a car on cruise may go for the bay, or null while it is no business of the bay's:
 * once it is within reach of it, and heading more or less for its middle, so that it comes to a
 * stop there without braking hard, a little short of its middle, which is well inside the ring.
 */
export function approachSpeed(bay, car) {
  const [dx, dz] = [bay.x - car.x, bay.z - car.z];
  const distance = Math.hypot(dx, dz);
  if (distance > APPROACH) return null;
  const aimed = (-Math.sin(car.heading) * dx - Math.cos(car.heading) * dz) / Math.max(distance, 1e-6);
  if (aimed < 0.5 && !inBay(bay, car.x, car.z)) return null;
  return Math.sqrt(2 * EASE * Math.max(0, distance - SHORT));
}

/** Where the lamps stand: how far each is lit, from 0 to 1, over the lamps. */
export const lampLevels = refuel => Array.from({ length: LAMPS }, (_, k) => clamp(refuel.lamps - k, 0, 1));

/**
 * Where on a vehicle the nozzle goes, in the vehicle's own frame (+X to its right, -Z ahead):
 * a point on the flank towards the pump, `side` -1 for its left and 1 for its right, a little
 * behind the middle between its axles and about two thirds of the way up its body. `size` is its
 * { front, back, half } and `wheels` its { x, z, radius } each; how tall it stands is taken from
 * how wide it is.
 */
export function fillerOf(size, wheels, side) {
  const zs = wheels.map(w => w.z);
  const [front, back] = [Math.min(...zs), Math.max(...zs)];
  const radius = Math.max(...wheels.map(w => w.radius));
  const body = 1.2 + 1.1 * (size.half - 1);
  return {
    x: side * size.half * 0.97,
    y: Math.max((2 / 3) * body, radius * 1.25),
    z: (front + back) / 2 + 0.12 * (back - front),
  };
}

/**
 * Moves the pump on by `dt` seconds. `car` is { x, z, heading, speed }, or null when nobody is
 * driving, and `bay` is as for inBay. A car that stops in the bay is held (see `holding`) until the
 * filling is over, never for more than MOST seconds.
 */
export function stepRefuel(r, dt, { car, bay }) {
  r.events.length = 0;
  const to = (value, target, rate) => value + clamp(target - value, -rate * dt, rate * dt);
  const away = car ? Math.hypot(car.x - bay.x, car.z - bay.z) : Infinity;

  if (r.phase === 'idle' && car && inBay(bay, car.x, car.z) && Math.abs(car.speed) < STILL) {
    const [dx, dz] = [bay.pump.x - car.x, bay.pump.z - car.z];
    Object.assign(r, { phase: 'filling', time: 0, lamps: 0, glow: 0 });
    // The car's right is (cos, -sin) of its heading.
    r.side = dx * Math.cos(car.heading) - dz * Math.sin(car.heading) >= 0 ? 1 : -1;
    Object.assign(r.at, { x: car.x, z: car.z });
    r.events.push('held');
  }

  let nozzle = 0;
  if (r.phase === 'filling') {
    if (!car || Math.hypot(car.x - r.at.x, car.z - r.at.z) > MOVED) {
      r.phase = 'done';
      r.events.push('aborted');
    } else {
      r.time += dt;
      const t = r.time;
      const lit = clamp((t - TIMES.reach) / TIMES.lamp, 0, LAMPS);
      r.lamps = lit;
      const going = t < TIMES.reach + LAMPS * TIMES.lamp + TIMES.full;
      nozzle = going ? smoothstep(t, 0, TIMES.reach) : 1 - smoothstep(t, FILLING - TIMES.back, FILLING);
      if (lit > 0 && lit < LAMPS) r.wheel += dt * 3.2;
      if (t >= FILLING || t >= MOST) {
        r.phase = 'done';
        r.glow = 0;
        r.events.push(t >= FILLING ? 'full' : 'aborted');
      }
    }
  }
  if (r.phase === 'filling') r.reach = nozzle;
  // Let go, or never held, the nozzle goes back to the pump, at once if the car has gone.
  else r.reach = to(r.reach, 0, car && away < MOVED + 10 ? 1 / TIMES.back : SNAP);

  if (r.phase === 'done') {
    r.glow += dt;
    if (r.glow > AFTERGLOW || away > 12) r.lamps = Math.max(0, r.lamps - dt * 4);
    if (away > AGAIN || !car) {
      r.phase = 'idle';
      r.lamps = 0;
    }
  } else if (r.phase === 'idle') r.lamps = Math.max(0, r.lamps - dt * 4);
  return r;
}

/** True while the car is held. */
export const holding = r => r.phase === 'filling';

/**
 * What the car is driven with: with the bay's pedals, left alone; held, the brake on and the
 * pedals doing nothing; and on cruise with the bay ahead, slowed so as to stop in it, unless it
 * isn't `eased` because stops.js does that, as in the game.
 */
export function guided(r, input, car, bay, eased = true) {
  if (r.phase === 'filling') return { ...input, forward: false, backward: false, cruise: false, brake: true };
  if (!eased || r.phase !== 'idle' || !car || !input.cruise) return input;
  const cap = approachSpeed(bay, car);
  if (cap === null || cap >= (input.cruiseSpeed ?? Infinity)) return input;
  return { ...input, cruiseSpeed: cap };
}
