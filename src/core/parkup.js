// Parking up at a first responder's base: stopped in the ring at the bay of the base its vehicle
// belongs to (see world/bases.js), it parks there, and driving off again, or out of the ring,
// undoes it. Pure logic, independent of rendering.
import { RING } from './towhome.js';

/** How far from the middle of a bay the ring reaches, as at a workshop. */
export const BASE_RING = RING;
/** How slowly it has to be going in the ring, for how long, to park; and how fast it goes to leave again. */
const RING_SPEED = 1.2;
const RING_TIME = 0.7;
const LEAVE_SPEED = 1.5;

/** The base the vehicle called `vehicle` belongs to, among `bases`, or null. */
export const baseOf = (bases, vehicle) => bases.find(base => base.vehicle === vehicle) ?? null;

/** Where the player's vehicle stands with its base: `parked` is the base it is parked at, or null. */
export function createParkUp(bases) {
  return { bases, parked: null, ringed: 0 };
}

/**
 * Moves it on by `dt` seconds, the car ({ x, z, speed }) being the vehicle called `vehicle`, with
 * `going` whether a pedal is down. Returns 'parked' as it parks, 'left' as it leaves, and
 * otherwise null.
 */
export function stepParkUp(park, vehicle, car, dt, going = false) {
  const base = baseOf(park.bases, vehicle);
  const inside = base !== null && Math.hypot(car.x - base.x, car.z - base.z) < BASE_RING;
  if (park.parked) {
    if (park.parked === base && inside && !going && Math.abs(car.speed) < LEAVE_SPEED) return null;
    park.parked = null;
    park.ringed = 0;
    return 'left';
  }
  park.ringed = inside && !going && Math.abs(car.speed) < RING_SPEED ? park.ringed + dt : 0;
  if (park.ringed < RING_TIME) return null;
  park.parked = base;
  park.ringed = 0;
  return 'parked';
}
