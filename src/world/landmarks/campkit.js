// What the camps are made of: ridge tents with their poles, guy ropes and an open door, a ring of stones round
// a fire and logs to sit on, each of them modelled (see ridgetent.py, firering.py and logseat.py in models/) and
// set down here as the ground lies; and cloth that hangs, for what a camp stretches of its own.
import * as THREE from 'three';
import { clamp } from '../../core/math.js';
import { terrainHeight } from '../terrain.js';
import { building } from './homes.js';
import { lying, moved, setDown, stretched } from './setdown.js';
import { softSkin } from './timber.js';

const rgb = (color, amount) => new THREE.Color(color).multiplyScalar(amount).toArray();

/**
 * A piece of cloth: `at(u, v)` gives the point [x, y, z] of it for u and v from 0 to 1, in `across` by `up`
 * pieces, its face where u turns to v anticlockwise. `color` is that side and `inside` the other,
 * and `tone(u, v)` and `dark(u, v)` how light each piece of the two is.
 */
export function drape(at, across, up, { color, inside = color, tone = () => 1, dark = tone }) {
  const [positions, colors] = [[], []];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < up; j++) {
      const corner = (a, b) => at((i + a) / across, (j + b) / up);
      const [p, q, r, s] = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
      const middle = [(i + 0.5) / across, (j + 0.5) / up];
      positions.push(...p, ...q, ...r, ...p, ...r, ...s, ...p, ...r, ...q, ...p, ...s, ...r);
      const [face, back] = [rgb(color, tone(...middle)), rgb(inside, dark(...middle))];
      for (let k = 0; k < 6; k++) colors.push(...face);
      for (let k = 0; k < 6; k++) colors.push(...back);
    }
  }
  return softSkin(positions, colors, 48);
}

/**
 * How a ridge tent is pitched: on the ground as it lies a step from its middle, which is never far from level
 * where a tent is put up, its floor let a little into it.
 */
const TENT = { halfX: 0.8, halfZ: 0.8, lift: -0.02, most: 0.08 };
/**
 * Its guy ropes, by the node they are in (see ridgetent.py): which way they run out, how far from the middle
 * they leave the canvas or the pole and how far their pegs are; and the most a set of pegs is moved up or down.
 */
const GUYS = {
  left: { axis: 'x', from: -1.75, to: -2.66 },
  right: { axis: 'x', from: 1.75, to: 2.66 },
  back: { axis: 'z', from: -2.04, to: -3.65 },
  front: { axis: 'z', from: 2.04, to: 3.65 },
};
const REACH = 0.9;
const peg = new THREE.Vector3();

/** The tent's `frame` with a set of guy ropes leant down or up in it, so that their pegs go in where the ground is. */
function leant(frame, { axis, from, to }) {
  peg.set(axis === 'x' ? to : 0, 0, axis === 'z' ? to : 0).applyMatrix4(frame);
  const slope = clamp(terrainHeight(peg.x, peg.z) + TENT.lift - peg.y, -REACH, REACH) / (to - from);
  const [x, z] = axis === 'x' ? [slope, 0] : [0, slope];
  return frame.clone().multiply(new THREE.Matrix4().set(1, 0, 0, 0, x, 1, z, -slope * from, 0, 0, 1, 0, 0, 0, 0, 1));
}

/**
 * A ridge tent of canvas standing at (x, z) with its door towards `rotation`: the roof sags between the ridge
 * pole and the eaves, which stand out over low walls, a pole holds it at each end, and guy ropes run to pegs all
 * round, each where the ground is. The door's flaps are tied back, and the bedding shows in the dark inside.
 * `colors` are those of the roof and, last, of the ends and walls; the roof's far slope is a shade darker of
 * itself, so the second of the three, once its colour, is no longer looked at.
 */
export function* addTent(parts, x, z, rotation, colors = ['#d08d55', '#c98650', '#e0b27c']) {
  const tent = building('ridgetent');
  if (tent) {
    const frame = lying(x, z, rotation, TENT);
    setDown(parts, tent, frame, ['roof', 'ends', 'frame'], { roof: colors[0], ends: colors.at(-1) });
    for (const [name, guys] of Object.entries(GUYS)) setDown(parts, tent, leant(frame, guys), [name]);
  }
  yield 'campkit';
}

/** How far the stones of the modelled ring are from its middle. */
const RING = 0.8;

/**
 * Stones round a fire at (x, z), their middles `radius` from its own, with the ash and the blackened ends of the
 * logs in it: the ring is modelled 1.6 m across, and all of it grows with the radius asked for.
 */
export function* addFireRing(parts, x, z, { radius }) {
  const ring = building('firering');
  // No two rings lie the same way round.
  const turned = (x * 0.7 + z * 1.3) % (Math.PI * 2);
  const frame = lying(x, z, turned, { halfX: radius, halfZ: radius });
  if (ring) setDown(parts, ring, frame.multiply(stretched(radius / RING)));
  yield 'campkit';
}

/**
 * The modelled seat: how long its trunk is, where the two logs lie under it, and how high its top is over the
 * ground; and how high the top of a log of radius 1 lying on the ground was, which is what those who sit on a
 * seat take it to be.
 */
const SEAT = { long: 2.6, rests: { back: -0.92, front: 0.95 }, top: 0.47, log: 1.84 };

/**
 * A log to sit on, `length` long, its middle at (x, z) and lying along `angle` round from east: a trunk on two
 * short logs, lying as the ground does under these. Its top is as high as that of a log of `radius` lying on
 * the ground would be, and the whole of it as much bigger or smaller than it is modelled.
 */
export function addLogSeat(parts, x, z, angle, length, radius) {
  const seat = building('logseat');
  if (!seat) return;
  const [big, long] = [(radius * SEAT.log) / SEAT.top, length / SEAT.long];
  const frame = lying(x, z, Math.PI / 2 - angle, { halfZ: SEAT.rests.front * long });
  setDown(parts, seat, frame.clone().multiply(stretched(big, big, long)), ['trunk']);
  // The two it lies on keep their shape, and move with its ends.
  for (const [name, at] of Object.entries(SEAT.rests)) {
    setDown(
      parts,
      seat,
      frame
        .clone()
        .multiply(moved(0, 0, at * (long - big)))
        .multiply(stretched(big)),
      [name],
    );
  }
}
