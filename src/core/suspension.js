// Fits the car body to the ground under its four wheels, then drops each
// faceted tyre onto the exact triangle beneath it.
import * as THREE from 'three';

const TRACK = 2.16;
const FRONT_Z = -1.2;
const REAR_Z = 1.24;
const CONTACT_CLEARANCE = 0.012;

/**
 * How far each wheel can move from its rest height: up into the arch, and down.
 * Wheels may carry their own `rest` height; big wheels sit higher.
 */
export const TRAVEL = { rest: 0.65, up: 0.13, down: 0.24 };

/** The offroader's wheels: how far apart across, and how far ahead of its middle and behind. */
const LAYOUT = { track: TRACK, front: FRONT_Z, rear: REAR_Z };

const layouts = new WeakMap();

/** A vehicle's wheel layout from its wheels ({ x, z } each): its front and back axles and its widest track. */
export function layoutOf(wheels) {
  if (!layouts.has(wheels)) {
    const zs = wheels.map(wheel => wheel.z);
    const track = 2 * Math.max(...wheels.map(wheel => Math.abs(wheel.x)));
    layouts.set(wheels, { track, front: Math.min(...zs), rear: Math.max(...zs) });
  }
  return layouts.get(wheels);
}

/**
 * Height, pitch and roll of a chassis at (x, z) facing `heading` on the surface `sample`, resting
 * on wheels laid out as `layout` says (the offroader's, unless it says otherwise).
 */
export function chassisPose(x, z, heading, sample, layout = LAYOUT) {
  const { track, front, rear } = layout;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const at = (lx, lz) => sample(x + cos * lx + sin * lz, z - sin * lx + cos * lz);
  const fl = at(-track / 2, front);
  const fr = at(track / 2, front);
  const bl = at(-track / 2, rear);
  const br = at(track / 2, rear);
  // A positive X rotation raises the front of a car facing -Z.
  const pitch = Math.atan2((fl + fr - bl - br) / 2, rear - front);
  const sideSlope = (fr + br - fl - bl) / (2 * track);
  return { height: (fl + fr + bl + br) / 4 - 0.06, pitch, roll: Math.atan(sideSlope * Math.cos(pitch)) };
}

const vertex = new THREE.Vector3();
const up = new THREE.Vector3();

/** The outermost ring of tyre vertices: the only ones that can touch the ground. */
function rimPoints(tire) {
  const position = tire.geometry.attributes.position;
  const points = [];
  let radius = 0;
  for (let i = 0; i < position.count; i++) radius = Math.max(radius, Math.hypot(position.getX(i), position.getZ(i)));
  for (let i = 0; i < position.count; i++) {
    const point = new THREE.Vector3().fromBufferAttribute(position, i);
    if (Math.hypot(point.x, point.z) > radius * 0.98 && !points.some(p => p.distanceToSquared(point) < 1e-6))
      points.push(point);
  }
  return points;
}

/** Where the points round the rim of the wheel being settled are in the world, x, y and z by turns. */
const rim = [];

/**
 * Works out where the rim of a wheel's tyre is. A wheel that is a model comes with a `rim` of
 * its own, round its `contact`, which does not turn with the tyre (see vehicles/modelled.js).
 */
function placeRim(wheel) {
  const frame = wheel.contact ?? wheel.tire;
  frame.updateWorldMatrix(true, false);
  wheel.rim.forEach((point, i) => {
    vertex.copy(point).applyMatrix4(frame.matrixWorld);
    rim[i * 3] = vertex.x;
    rim[i * 3 + 1] = vertex.y;
    rim[i * 3 + 2] = vertex.z;
  });
}

/** Moves the rim worked out by placeRim as the wheel's pivot moves `by` metres up what it hangs from. */
function raiseRim(wheel, by) {
  const { elements } = wheel.pivot.parent.matrixWorld;
  for (let i = 0; i < wheel.rim.length * 3; i += 3) {
    rim[i] += elements[4] * by;
    rim[i + 1] += elements[5] * by;
    rim[i + 2] += elements[6] * by;
  }
}

/** How far the lowest of the rim's `count` points is above the ground. */
function clearanceOf(count, sample) {
  let clearance = Infinity;
  for (let i = 0; i < count * 3; i += 3) clearance = Math.min(clearance, rim[i + 1] - sample(rim[i], rim[i + 2]));
  return clearance;
}

/**
 * Moves one wheel along the suspension axis until its tyre rests on the ground. On a slope
 * the axis leans, so the wheel also moves across the ground as it rises and the ground under
 * it falls away: how much the clearance changes per metre of travel is measured from each
 * step rather than assumed, or on steep ground the steps overshoot further and further.
 */
function settleWheel(wheel, sample) {
  wheel.rim ??= rimPoints(wheel.tire);
  const count = wheel.rim.length;
  placeRim(wheel);
  let clearance = clearanceOf(count, sample);
  let rate = up.y;
  for (let iteration = 0; iteration < 6; iteration++) {
    const correction = (CONTACT_CLEARANCE - clearance) / rate;
    if (Math.abs(correction) < 0.0005) break;
    wheel.pivot.position.y += correction;
    raiseRim(wheel, correction);
    const next = clearanceOf(count, sample);
    rate = Math.min(Math.max((next - clearance) / correction, 0.3), 4);
    clearance = next;
  }
}

/**
 * Drops each tyre onto the ground beneath it, accounting for wheel spin,
 * steering, body pitch and roll, and sharp crests. If a wheel would have to
 * rise further into its arch than the suspension allows, the whole car is
 * lifted instead; a wheel over a dip hangs at full droop. A vehicle with more
 * (or less) wheel travel than the usual gives its own `travel` ({ up, down }, m).
 */
export function settleWheels(car, sample, travel = TRAVEL) {
  const { up: rise = TRAVEL.up, down: droop = TRAVEL.down } = travel;
  car.root.updateWorldMatrix(true, true);
  up.set(0, 1, 0).applyQuaternion(car.root.quaternion);
  for (let pass = 0; pass < 2; pass++) {
    let lift = 0;
    for (const wheel of car.wheels) {
      settleWheel(wheel, sample);
      lift = Math.max(lift, wheel.pivot.position.y - (wheel.rest ?? TRAVEL.rest) - rise);
    }
    if (lift < 0.002) break;
    car.root.position.y += lift * up.y;
    car.root.updateWorldMatrix(true, true);
  }
  for (const wheel of car.wheels) {
    const rest = wheel.rest ?? TRAVEL.rest;
    wheel.pivot.position.y = Math.min(Math.max(wheel.pivot.position.y, rest - droop), rest + rise);
    wheel.pivot.updateWorldMatrix(true, true);
  }
}
