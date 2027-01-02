// Parking up at a first responder's base: stopped in the ring at the bay of the base its vehicle
// belongs to (see world/bases.js), it parks there, and the place answers. It is held still while it
// does, and then drives on by itself for a driver on cruise or with the pedal still down; a pedal
// pressed or the wheel turned lets it go sooner. Let go, it can only park there again once it has
// been out of the ring. A base that is driven into (one with a bay `inside`) then has its ring in
// there, where it parks once more and stays, behind a door that shuts, until a pedal is pressed: once the
// door is open again it is let go, to back out (see stops.js). From then on no ring is shown until it
// has been well away. Pure logic, independent of rendering.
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

const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The base the vehicle called `vehicle` belongs to, among `bases`, or null. */
export const baseOf = (bases, vehicle) => bases.find(base => base.vehicles.includes(vehicle)) ?? null;

/** Where `base`'s bay is just now, for the vehicle as it stands with it: in front of the place, or inside. */
export const bayNow = (park, base) => (base?.inside && park.shownIn === base ? base.inside : base);

/** The bay to mark for it, or null for none: once it has been let go inside, it is on its way out. */
export const bayShown = (park, base) =>
  park.shownIn && park.shownIn === base && park.been ? null : bayNow(park, base);

/** How far from the middle of `bay` a vehicle stopped still parks in it. */
export const reachOf = bay => bay.reach ?? BASE_RING;

/**
 * Where the player's vehicle stands with its base: `parked` is the base it is parked at, or null,
 * `time` how long it has been there, `shownIn` the base whose bay inside it is shown on to, and
 * `been` whether it has parked in there since, and `leaving` whether, parked in there, it has asked to be let out.
 */
export function createParkUp(bases) {
  return {
    bases,
    parked: null,
    time: 0,
    ringed: 0,
    shownIn: null,
    been: false,
    leaving: false,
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
 * `input` what its driver does; `open` is whether the door behind a vehicle parked inside is open.
 * Returns 'parked' as it parks, 'left' as it leaves, and otherwise null.
 */
export function stepParkUp(park, vehicle, car, dt, input = {}, open = true) {
  const base = baseOf(park.bases, vehicle);
  // Another vehicle, or well away from it, it finds the bay in front of the place again.
  if (park.shownIn && (park.shownIn !== base || apart(car, base.inside) > base.inside.away)) {
    Object.assign(park, { shownIn: null, been: false, left: null });
  }
  const bay = bayNow(park, base);
  const inside = base !== null && apart(car, bay) < reachOf(bay);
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
    if (base?.inside && park.shownIn === base) {
      // Inside there is no driving on, so it stays until a pedal is pressed, and then until the door is up.
      park.leaving ||= pressed;
      if (park.parked === base && inside && !moved && !(park.leaving && open)) return null;
    } else if (park.parked === base && inside && !moved && !pressed && !done && park.steered < STEERED.time)
      return null;
    // Let go in front of a place that is driven into, it is shown on inside.
    const showIn = base?.inside && park.parked === base && park.shownIn !== base;
    Object.assign(park, {
      parked: null,
      ringed: 0,
      steered: 0,
      leaving: false,
      left: inside && !showIn ? base : null,
    });
    if (showIn) park.shownIn = base;
    else if (park.shownIn) park.been = true;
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
