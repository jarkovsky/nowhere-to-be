// Parking up at a first responder's base: stopped in the ring at the bay of the base its vehicle
// belongs to (see world/bases.js), it parks there, and the place answers. It is held still while it
// does, and then drives on by itself for a driver on cruise or with the pedal still down; a pedal
// pressed or the wheel turned lets it go sooner. Let go, it can only park there again once it has
// been out of the ring. Pure logic, independent of rendering.
import { steeringOf } from './stops.js';
import { RING } from './towhome.js';

/** How far from the middle of a bay the ring reaches, as at a workshop. */
export const BASE_RING = RING;
/** How slowly it has to be going in the ring, and for how long, to park. */
const RING_SPEED = 1.2;
const RING_TIME = 0.5;
/** How long it stays for the place to answer before a driver on cruise is let go, in seconds. */
export const ANSWER = 9;
/** After how long, how far and for how long the wheel is turned for it to be let go sooner. */
const STEERED = { after: 1.5, steer: 0.5, time: 0.6 };
/** Carried or moved this far from where it parked, it has gone. */
const MOVED = 1.5;

/** The base the vehicle called `vehicle` belongs to, among `bases`, or null. */
export const baseOf = (bases, vehicle) => bases.find(base => base.vehicles.includes(vehicle)) ?? null;

/**
 * Where the player's vehicle stands with its base: `parked` is the base it is parked at, or null,
 * and `time` how long it has been there.
 */
export function createParkUp(bases) {
  return {
    bases,
    parked: null,
    time: 0,
    ringed: 0,
    /** The base it was let go from, until it has been out of its ring. */
    left: null,
    steered: 0,
    /** Whether the pedals were down last time, so that one pressed anew can be told. */
    pressed: { forward: false, backward: false },
    at: { x: 0, z: 0 },
  };
}

/**
 * Moves it on by `dt` seconds, the car ({ x, z, speed }) being the vehicle called `vehicle` and
 * `input` what its driver does. Returns 'parked' as it parks, 'left' as it leaves, and otherwise
 * null.
 */
export function stepParkUp(park, vehicle, car, dt, input = {}) {
  const base = baseOf(park.bases, vehicle);
  const inside = base !== null && Math.hypot(car.x - base.x, car.z - base.z) < BASE_RING;
  const { forward = false, backward = false, cruise = false } = input;
  const pressed = (forward && !park.pressed.forward) || (backward && !park.pressed.backward);
  Object.assign(park.pressed, { forward, backward });
  if (!inside) park.left = null;
  if (park.parked) {
    park.time += dt;
    const turned = park.time > STEERED.after && Math.abs(steeringOf(input)) > STEERED.steer;
    park.steered = turned ? park.steered + dt : 0;
    const moved = Math.hypot(car.x - park.at.x, car.z - park.at.z) > MOVED;
    const done = park.time > ANSWER && (cruise || forward);
    if (park.parked === base && inside && !moved && !pressed && !done && park.steered < STEERED.time) return null;
    Object.assign(park, { parked: null, ringed: 0, steered: 0, left: inside ? base : null });
    return 'left';
  }
  const stopped = inside && park.left !== base && !backward && Math.abs(car.speed) < RING_SPEED;
  park.ringed = stopped ? park.ringed + dt : 0;
  if (park.ringed < RING_TIME) return null;
  Object.assign(park, { parked: base, ringed: 0, time: 0, steered: 0 });
  Object.assign(park.at, { x: car.x, z: car.z });
  return 'parked';
}

/** What the vehicle is driven with while it is parked: held, the brake on, as at a petrol pump. */
export function guided(park, input) {
  if (!park.parked) return input;
  return { ...input, forward: false, backward: false, cruise: false, brake: true };
}
