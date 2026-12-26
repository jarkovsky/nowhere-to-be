// A car's whole physics, a step at a time, as the game runs it: the driving (driving.js), which
// moves it over the ground, then its body on its springs (chassis.js), which says how it stands
// there and whether its wheels are on the ground for the next step. The game, the tests and the
// probes all step a car through here, so they drive the same car.
import { createChassis, springLayout, stepChassis, unsettle } from './chassis.js';
import { bodyOf, createCarState, placeCar, stepDriving } from './driving.js';
import { footprintOf, giveFootprint } from './footprint.js';
import { handlingOf } from './handling.js';
import { valueNoise } from './math.js';

/**
 * Rough ground is lumpy under the tyres: the body rides over lumps up to `size` metres from top
 * to bottom, some `long` and some `short` metres across, as far as the driving says the ground
 * shakes it (`shake`, more on rougher ground and nearer the pace it allows), so the ride gets
 * bumpier as the car goes faster off the road. The wheels are drawn on the ground itself, so
 * the body moves on its springs over them.
 */
const LUMPS = { size: 0.06, long: 3.2, short: 1.4 };

/** How far a lump lifts the ground at (x, z), from -0.5 to 0.5 of the lumps' size. */
const lumpAt = (x, z) =>
  0.65 * valueNoise(x / LUMPS.long, z / LUMPS.long, 211) +
  0.35 * valueNoise(x / LUMPS.short, z / LUMPS.short, 223) -
  0.5;

/** The off-roader's wheels and size, for a ride that is not fitted to a vehicle. */
const WHEELS = [-1.08, 1.08].flatMap(x => [-1.2, 1.24].map(z => ({ x, z, radius: 0.59 })));

/**
 * A car standing at `spawn` ({ x, z, heading }): its `state` (see driving.js), the `chassis` its
 * body rides on, and its wheels' `layout` for the springs. It drives as the off-roader until it
 * is fitted to another vehicle.
 */
export function createRide(spawn) {
  const ride = { state: createCarState(spawn), chassis: createChassis(), layout: null };
  return fitRide(ride, 'offroader', WHEELS);
}

/**
 * Fits the ride to the vehicle called `name` (see handling.js) with its `wheels` ({ x, z, radius }
 * each) and, if given, its `size` ({ front, back, half }, for what it bumps into), which gives it a
 * footprint that long and wide: or as wide and as round at the corners as the `plan` its body is
 * drawn to (see vehicles/plan.js). Its body starts at rest where it stands.
 */
export function fitRide(ride, name, wheels, size, plan) {
  ride.state.handling = handlingOf(name, wheels);
  if (size) ride.state.body = bodyOf(size);
  if (size) giveFootprint(ride.state.body, footprintOf(size, plan));
  ride.layout = springLayout(wheels);
  unsettle(ride.chassis);
  return ride;
}

/** Puts the car at `place` ({ x, z, heading }), standing still, its body at rest there. */
export function placeRide(ride, place) {
  placeCar(ride.state, place);
  unsettle(ride.chassis);
  return ride;
}

/** Where the car was before its last step, for `holds` to see which way it went. */
const from = { x: 0, z: 0, heading: 0 };

/**
 * Moves the car on by `dt` seconds in `world` (see stepDriving, whose `height` is needed here)
 * with the driver's `input`. A car that is `held`, carried on a ferry or pulled on a rope, is
 * not driven: it goes where it is taken, and only its body moves on its springs. `holds(from,
 * state)`, if given, says whether what it pulls holds it back from where the step took it (see
 * holdsBack in trailer.js): then it stands where it was, as against a wall.
 */
export function stepRide(ride, input, dt, world, { held = false, holds = null } = {}) {
  const { state, chassis, layout } = ride;
  if (held)
    Object.assign(state, { yawRate: 0, throttle: 0, ahead: 0, aside: 0, joltAhead: 0, joltAside: 0, vy: 0, shake: 0 });
  else {
    Object.assign(from, { x: state.x, z: state.z, heading: state.heading });
    stepDriving(state, input, dt, world);
    if (holds?.(from, state)) Object.assign(state, from, { vx: 0, vz: 0, speed: 0, yawRate: 0 });
  }
  const lumps = LUMPS.size * (state.shake ?? 0);
  const ground = lumps > 0.001 ? (x, z) => world.height(x, z) + lumps * lumpAt(x, z) : world.height;
  stepChassis(chassis, state, state.handling, layout, dt, ground);
  return ride;
}
