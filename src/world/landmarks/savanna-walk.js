// How the savanna's animals go about: each walks to where it is going at its own pace, turns as a heavy animal does,
// stops for a car that is in its way or about to be, and moves calmly out of the way of one that comes up to it.
// Nothing here ever runs from a car or at one.
import { angleDelta, clamp, damp } from '../../core/math.js';

/** Which way something at (x, z) must face to look at (tx, tz), as a car's heading. */
export const towards = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));

/** Turns `one` to `heading`, no faster than `rate` radians a second. */
export function turnTo(one, heading, rate, dt) {
  const off = angleDelta(one.heading, heading);
  one.heading += clamp(off, -rate * dt, rate * dt) * Math.min(1, 0.35 + Math.abs(off) * 2);
}

/**
 * Walks `one` ({ x, z, heading, going }) towards (tx, tz) at `pace` m/s, in a curve; `going` is how fast it is just
 * now. Gives how far it still has to go.
 */
export function walkTo(one, tx, tz, pace, dt, { rate = 0.9, close = 0.6 } = {}) {
  const left = Math.hypot(tx - one.x, tz - one.z);
  const heading = towards(one.x, one.z, tx, tz);
  const off = Math.abs(angleDelta(one.heading, heading));
  // It turns nearly on the spot before it sets off, and slows down as it gets there.
  const wanted = left < close ? 0 : pace * Math.max(0.12, 1 - off * 0.75) * Math.min(1, 0.3 + left / 2.5);
  one.going = damp(one.going ?? 0, wanted, 2.6, dt);
  if (left > close * 0.5) turnTo(one, heading, rate * Math.max(0.5, Math.min(1, one.going + 0.4)), dt);
  const step = Math.min(one.going * dt, left);
  one.x -= Math.sin(one.heading) * step;
  one.z -= Math.cos(one.heading) * step;
  return left;
}

/** How far the car is from (x, z), or Infinity without one. */
export const carFrom = (player, x, z) => (player ? Math.hypot(player.x - x, player.z - z) : Infinity);

/** Whether the car will come within `reach` metres of (x, z) in the next `seconds`, going on as it is. */
export function carComing(player, x, z, reach, seconds) {
  if (!player) return false;
  const { heading = 0, speed = 0 } = player;
  const [vx, vz] = [-Math.sin(heading) * speed, -Math.cos(heading) * speed];
  const [dx, dz] = [x - player.x, z - player.z];
  const v2 = vx * vx + vz * vz;
  const t = v2 < 0.25 ? 0 : clamp((dx * vx + dz * vz) / v2, 0, seconds);
  return Math.hypot(dx - vx * t, dz - vz * t) < reach;
}

/**
 * Moves `one` out of the car's way if it is within `reach` metres of it, at a walk; true while it does. `solid` is
 * how near its middle and the car's never come.
 */
export function giveWay(one, player, reach, pace, dt) {
  const off = carFrom(player, one.x, one.z);
  if (off > reach || off < 0.01) return false;
  // Straight away from the car, or to the side it is on of a car that is driving.
  let [ax, az] = [(one.x - player.x) / off, (one.z - player.z) / off];
  if (Math.abs(player.speed ?? 0) > 0.6) {
    const [fx, fz] = [-Math.sin(player.heading ?? 0), -Math.cos(player.heading ?? 0)];
    const side = Math.sign(ax * fz - az * fx) || 1;
    ax = ax * 0.5 + fz * side;
    az = az * 0.5 - fx * side;
  }
  walkTo(one, one.x + ax * 6, one.z + az * 6, pace * (1.6 - (off / reach) * 0.6), dt, { rate: 2.2 });
  return true;
}
