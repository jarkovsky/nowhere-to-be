// Fires for the fire engine to put out. Pure logic, independent of rendering so it can be unit
// tested; world/fires.js draws them and aims the water.
//
// While the fire engine is driven, a few fires burn at places across the lands (see
// world/firespots.js): dry grass, heather or scrub, a car or a van by the road, a cottage, a
// house or a fishing hut. Stopping in the ring beside one, or tapping it from near enough, the fire
// engine is held: the monitor on its roof turns towards the fire and lifts, the water arcs onto it,
// and over a quarter of a minute the flames go out. Then the water stops, the monitor swings back
// to rest and the fire engine is let go. What burned is left dark and wet, fading back over a few
// minutes, and a while after one is put out another starts somewhere out of sight. Nothing burns
// while another vehicle is driven, and nothing is counted.
import { guided as guidedBy } from './wheellift.js';

/** How many burn at a time. */
export const BURNING = 4;
/** How long after one is put out the next starts, and after that the one after it while fewer than BURNING burn, in seconds; and how long to wait to try again if no place is out of sight. */
export const BETWEEN = [120, 200];
const RETRY = 30;
/** How far from the middle of a fire's ring the fire engine stops for it to be put out, and how slowly. */
export const RING = 5.5;
export const STILL = 0.4;
/** How far off a ring the fire engine heading into it is eased down, how hard, and how far short of its middle it is meant to stop. */
export const APPROACH = 30;
const EASE = 1.4;
const SHORT = 1;
/** How far from a fire the fire engine can be for a tap on it to put it out, and how hard it is slowed to a stop after the tap, in m/s². */
export const REACH = 45;
const STOPPING = 2;
/**
 * How long the monitor takes to turn and lift towards the fire, the water to put it out, and the
 * monitor to swing back to rest once the last of the water has come down, in seconds.
 */
export const TIMES = { aim: 2, douse: 15, back: 2 };
/** How long what burned stays dark and wet, fading back, in seconds. */
export const WET = 200;
/** How long the smoke goes on as steam once the flames are out, thinning away, in seconds. */
export const STEAM = 30;
/** How fast a fire partly put out and left burns up again, a share of its whole a second. */
const REKINDLE = 1 / 40;
/** A truck that moves further than this in one step has been put somewhere else; held, one that has moved this far has gone. */
const JUMP = 8;
const MOVED = 3;

/**
 * The places: `specs` lists them ({ id, x, z, ring: { x, z } }). At first `burning` of them burn,
 * chosen with `random`, and the rest are away.
 */
export function createFires(specs, { random = Math.random, burning = BURNING } = {}) {
  const order = specs.map((spec, index) => ({ index, key: random() })).sort((a, b) => a.key - b.key);
  const lit = new Set(order.slice(0, burning).map(entry => entry.index));
  return {
    fires: specs.map((spec, index) => ({
      id: spec.id,
      spec,
      /** 'burning', 'out' once put out, while it is still dark and wet, or 'away'. */
      status: lit.has(index) ? 'burning' : 'away',
      /** How big its flames are, 1 burning fully and 0 out. */
      heat: 1,
      /** How dark and wet what burned is, 1 just put out and 0 faded back. */
      wet: 0,
      /** Seconds since it was put out. */
      time: 0,
    })),
    /** The fire being put out, or null. */
    busy: null,
    /** 'idle', 'stopping' (slowed to a stop after a tap), 'aiming', 'spraying' or 'returning'. */
    phase: 'idle',
    /** Seconds in the present phase. */
    time: 0,
    /** How far the monitor is turned towards the fire, from 0 at rest to 1 aimed. */
    aim: 0,
    /** Whether the fire engine is held still, and the most speed it is eased to. */
    held: false,
    cap: Infinity,
    /** Where the fire engine stood when it was held. */
    at: { x: 0, z: 0 },
    /** How fast it was going when a tap asked it to stop. */
    from: 0,
    /** What happened this step: 'held', 'out', 'let go'. */
    events: [],
    /** How many burn at a time, and the seconds until the next starts while fewer do; Infinity while none is due. */
    burning,
    timer: Infinity,
    /** The place the last was put out at, which the next is not started at. */
    last: null,
    /** Where the fire engine was last step. */
    was: null,
    /** Whether it was on duty last step. */
    duty: false,
  };
}

const facing = heading => ({ x: -Math.sin(heading), z: -Math.cos(heading) });

/**
 * Whether a place is far from the fire engine and out of its sight: behind it, or a long way off
 * (as the tow truck's next car is placed, see core/wheellift.js).
 */
export function outOfSight(spot, truck, far = 200, distant = 450) {
  const f = facing(truck.heading);
  const dx = spot.x - truck.x;
  const dz = spot.z - truck.z;
  const distance = Math.hypot(dx, dz);
  if (distance < far) return false;
  return distance > distant || (dx * f.x + dz * f.z) / distance < 0.5;
}

/**
 * The fastest the fire engine may go heading into `ring`, or Infinity while it isn't: within
 * APPROACH of it with the way ahead through it, or in it already, so that it comes to a stop a
 * little short of its middle without braking hard.
 */
export function approachSpeed(ring, truck) {
  const dx = ring.x - truck.x;
  const dz = ring.z - truck.z;
  const distance = Math.hypot(dx, dz);
  if (distance > APPROACH) return Infinity;
  const f = facing(truck.heading);
  const along = dx * f.x + dz * f.z;
  const across = Math.abs(dx * f.z - dz * f.x);
  if (distance > RING && (along <= 0 || across > RING * 0.8)) return Infinity;
  return Math.sqrt(2 * EASE * Math.max(0, along - SHORT));
}

/** Stops putting out the fire at once and lets the fire engine go: changed for another vehicle, or put somewhere else. */
function stop(set) {
  Object.assign(set, { busy: null, phase: 'idle', time: 0, aim: 0, held: false, cap: Infinity });
}

/** Holds the fire engine where it is and turns the monitor towards `fire`. */
function begin(set, fire, truck) {
  Object.assign(set, { busy: fire, phase: 'aiming', time: 0, held: true, cap: 0 });
  Object.assign(set.at, { x: truck.x, z: truck.z });
  set.events.push('held');
}

const between = random => BETWEEN[0] + random() * (BETWEEN[1] - BETWEEN[0]);

/** Starts a fire at a place that is away, out of sight of the fire engine and not where the last was put out. True if there was one. */
function lightOne(set, truck, random) {
  const choices = set.fires.filter(
    fire => fire.status === 'away' && fire.spec !== set.last && outOfSight(fire.spec, truck),
  );
  if (!choices.length) return false;
  const fire = choices[Math.floor(random() * choices.length)];
  Object.assign(fire, { status: 'burning', heat: 1, wet: 0, time: 0 });
  return true;
}

/**
 * Asks for `fire` to be put out from where the fire engine is, as a tap on it does: the fire
 * engine is slowed to a stop first. True if it is burning, near enough and nothing else is being
 * put out.
 */
export function douse(set, fire, truck) {
  if (!set.duty || set.phase !== 'idle' || fire?.status !== 'burning') return false;
  if (Math.hypot(fire.spec.x - truck.x, fire.spec.z - truck.z) > REACH) return false;
  Object.assign(set, { busy: fire, phase: 'stopping', time: 0, from: Math.abs(truck.speed) });
  return true;
}

/**
 * Moves everything on `dt` seconds. `truck` is the car the player drives ({ x, z, heading,
 * speed }). `duty` is true while it is the fire engine (or put on fire duty for the tests), `free`
 * false while it can't stop for a fire (held by something else, or carried on a ferry), and
 * `flight` how long the water takes to come down on the fire, in seconds. `eased` is false where the
 * fire engine is eased into the rings by stops.js, as in the game.
 */
export function stepFires(
  set,
  dt,
  truck,
  { duty = true, free = true, flight = 1.2, random = Math.random, eased = true } = {},
) {
  set.events.length = 0;
  set.held = false;
  set.cap = Infinity;
  if (dt <= 0) return set;
  const jumped = set.was && Math.hypot(truck.x - set.was.x, truck.z - set.was.z) > JUMP;
  set.was = { x: truck.x, z: truck.z };
  set.duty = duty;
  // Nothing burns while another vehicle is driven: everything waits as it is.
  if (!duty) {
    stop(set);
    return set;
  }

  for (const fire of set.fires) {
    fire.time += dt;
    if (fire.status === 'burning' && fire !== set.busy) fire.heat = Math.min(1, fire.heat + dt * REKINDLE);
    if (fire.status === 'out') {
      fire.wet = Math.max(0, fire.wet - dt / WET);
      // Faded back, it is gone once the fire engine is out of sight of it.
      if (fire.wet <= 0 && fire.time > STEAM && outOfSight(fire.spec, truck)) fire.status = 'away';
    }
  }

  // Another starts somewhere out of sight a while after one is put out.
  if (set.timer !== Infinity) {
    set.timer -= dt;
    if (set.timer <= 0) {
      if (!lightOne(set, truck, random)) set.timer = RETRY;
      else
        set.timer =
          set.fires.filter(other => other.status === 'burning').length < set.burning ? between(random) : Infinity;
    }
  }

  if (set.busy && (jumped || (!free && set.phase === 'stopping'))) stop(set);
  set.time += dt;
  const still = Math.abs(truck.speed) < STILL;
  const fire = set.busy;
  switch (set.phase) {
    case 'idle': {
      if (!free) break;
      for (const other of set.fires) {
        if (other.status !== 'burning') continue;
        const { ring } = other.spec;
        if (Math.hypot(truck.x - ring.x, truck.z - ring.z) < RING && still) {
          begin(set, other, truck);
          break;
        }
        // Heading into a ring, it is eased down to stop in it.
        if (eased) set.cap = Math.min(set.cap, approachSpeed(ring, truck));
      }
      if (set.phase !== 'idle') set.cap = 0;
      break;
    }
    case 'stopping':
      // Eased down steadily to a stop, as a driver stops on seeing a fire.
      set.cap = Math.max(0, set.from - STOPPING * set.time);
      if (Math.abs(truck.speed) < STILL) begin(set, fire, truck);
      break;
    case 'aiming':
      set.cap = 0;
      set.held = true;
      set.aim = Math.min(1, set.aim + dt / TIMES.aim);
      if (set.aim >= 1) Object.assign(set, { phase: 'spraying', time: 0 });
      break;
    case 'spraying':
      set.cap = 0;
      set.held = true;
      // The water reaches the fire a moment after it leaves the nozzle.
      if (set.time > flight) fire.heat = Math.max(0, fire.heat - dt / TIMES.douse);
      if (fire.heat <= 0) {
        Object.assign(fire, { status: 'out', wet: 1, time: 0 });
        set.last = fire.spec;
        if (set.timer === Infinity) set.timer = between(random);
        Object.assign(set, { phase: 'returning', time: 0 });
        set.events.push('out');
      }
      break;
    case 'returning':
      set.cap = 0;
      set.held = true;
      // The last of the water comes down, then the monitor swings back.
      if (set.time > flight) set.aim = Math.max(0, set.aim - dt / TIMES.back);
      if (set.aim <= 0) {
        stop(set);
        set.events.push('let go');
      }
      break;
    default:
  }
  // Carried off while it was held (by the ferry, say), it lets go.
  const moved = Math.hypot(truck.x - set.at.x, truck.z - set.at.z) > MOVED;
  if (set.held && moved && set.phase !== 'returning') stop(set);
  return set;
}

/** The driver's `input` as the fire allows it: held still while the water is on, and eased into a ring (see guided in core/wheellift.js). */
export const guided = (set, input, truck) => guidedBy(set, input, truck);
