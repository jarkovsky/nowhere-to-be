// How the other travellers drive along their roads. Each keeps to a line, a distance to the right
// of the road's middle, and goes from one line to another as a car does: its heading is the
// road's direction turned by the angle its sideways motion makes with its forward motion, it only
// moves sideways while it rolls forward, and it turns no faster than its speed and its lock allow,
// onto a new line along a gentle curve like an S (a long vehicle more gently still). It looks a
// little way ahead along the line it wants and steers for that point, as a driver does. It speeds
// up and slows down smoothly, and its body dips as it brakes and leans out in a bend, by as much
// for each m/s² as the player's car (see handling.js). No Three.js here, so it can be tested on
// its own.
import { clamp } from './math.js';

/** As far as the front wheels turn either way, as far as the player's car turns them (see steering.js). */
export const LOCK = 0.58;
/** The hardest a traveller ever brakes, when something is suddenly close, in m/s². */
export const HARD = 4.5;
/** How hard a traveller brakes to stop short of something it saw coming, in m/s². */
export const EASY = 1.3;
/** The hardest it brakes for anything it saw coming, in m/s². */
const BRAKE = 2;
/** Longer than this, in metres, a traveller is a long one: it steers and pulls away more gently. */
const LONG = 6.5;
/** How the body moves on its springs: how stiff (radians a second) and how damped. */
const SPRING = { stiff: 7, damped: 0.55 };
/** As far as speeding up, braking and a bend tip the body, in radians. */
const TIP = 0.05;

/**
 * The line of a traveller with `wheelbase` metres between its axles and `length` long, starting
 * `offset` metres right of the road's middle at `speed`.
 */
export function createLine({ wheelbase, length, offset = 0, speed = 0 }) {
  const long = length > LONG;
  return {
    wheelbase: Math.max(1.5, wheelbase),
    /** How far ahead along its line it looks at a standstill, and how much further for each m/s. */
    reach: long ? 11 : 7,
    /** The most sideways pull it steers onto a new line with, in m/s². */
    swing: long ? 1 : 1.5,
    /** How quickly it can turn the wheel: the change in how sharply it turns, in 1/m a second. */
    turning: long ? 0.05 : 0.09,
    /** How hard it pulls away, in m/s². */
    pull: long ? 0.7 : 1.1,
    /** How far its body pitches and rolls for each m/s² of braking or of pull in a bend. */
    squat: long ? 0.005 : 0.007,
    lean: long ? 0.006 : 0.009,
    // Where it is: `n` metres right of the road's middle, its heading `psi` radians to the right
    // of the road's direction, turning `curve` (1/m, right positive) more sharply than the road.
    n: offset,
    psi: 0,
    curve: 0,
    speed,
    accel: 0,
    // Its body on its springs, pitched (nose up positive) and rolled (right side up positive).
    pitch: 0,
    roll: 0,
    pitching: 0,
    rolling: 0,
  };
}

/** How far ahead along its line a traveller going at `speed` steers for. */
export const lookahead = (line, speed) => line.reach + 0.9 * speed;

/**
 * How sharply, more than the road bends (`bend`, 1/m to the right), a traveller at `n` heading
 * `psi` to the road and going at `speed` wants to turn to come onto the line `to`: towards a point
 * on it a little way ahead (no further than `nearer`), no harder than its `swing` allows at that
 * speed nor past its lock.
 */
function aim(line, n, psi, to, speed, bend, nearer = Infinity) {
  const ahead = Math.min(nearer, lookahead(line, speed));
  const across = to - n;
  const angle = Math.atan2(across, ahead) - psi;
  const curve = (2 * Math.sin(angle)) / Math.hypot(ahead, across);
  const most = line.swing / Math.max(speed, 2.5) ** 2;
  const lock = Math.tan(LOCK) / line.wheelbase;
  return clamp(clamp(curve, -most, most), -lock - bend, lock - bend);
}

/** Moves a spring-held `value` (with its rate of change `rate`) towards `target` for `dt` seconds. */
function spring(line, value, rate, target, dt) {
  const { stiff, damped } = SPRING;
  line[rate] += (stiff * stiff * (clamp(target, -TIP, TIP) - line[value]) - 2 * damped * stiff * line[rate]) * dt;
  line[value] += line[rate] * dt;
}

/**
 * One step of `dt` seconds: the traveller steers towards the line `to`, and its speed goes towards
 * `target`, easing on and off, so as to stop `stop` metres on if it is to; if it must stop within
 * `room` metres it brakes as hard as that takes, and it steers for a point on the line no further
 * ahead than `nearer`. `bend` is how sharply the road turns where it is (1/m, right positive, the
 * way it goes). Returns how far along the road's middle it went.
 */
export function stepLine(line, { to, target, room = Infinity, stop = Infinity, nearer = Infinity }, bend, dt) {
  // Speed: towards the target, with the pedal moved smoothly, unless it must stop shorter than that would.
  const needed = room > 0.05 ? line.speed ** 2 / (2 * room) : HARD;
  if (needed > EASY * 1.6 && line.speed > 0) {
    // Still with the pedal pressed down quickly rather than at once.
    line.accel = Math.max(-Math.min(HARD, needed), line.accel - 15 * dt);
  } else {
    // Coming up to where it stops, as hard as it takes to stop just there.
    const stopping = stop < Infinity && line.speed > 0 ? -(line.speed ** 2) / (2 * Math.max(stop, 0.05)) : 0;
    const towards = (target - line.speed) * 1.5;
    const want = clamp(stopping < -0.2 ? Math.min(towards, stopping) : towards, -BRAKE, line.pull);
    const jerk = (want < line.accel ? 5 : 2.5) * dt;
    line.accel = clamp(want, line.accel - jerk, line.accel + jerk);
  }
  line.speed += line.accel * dt;
  if (line.speed <= 0 || (target <= 0 && line.speed < 0.05)) {
    line.speed = 0;
    line.accel = Math.max(0, line.accel);
  }

  // Steering: the wheel turned no faster than it can be, and the body moved along the way it faces.
  const speed = line.speed;
  const curve = aim(line, line.n, line.psi, to, speed, bend, nearer);
  const turn = line.turning * dt;
  line.curve = clamp(curve, line.curve - turn, line.curve + turn);
  // The road is shorter on the inside of a bend than along its middle.
  const across = Math.max(0.5, 1 - bend * line.n);
  const along = ((speed * Math.cos(line.psi)) / across) * dt;
  line.n += speed * Math.sin(line.psi) * dt;
  line.psi += speed * line.curve * dt;

  // The body: nose down as it brakes, up as it pulls away, and out in a bend.
  spring(line, 'pitch', 'pitching', line.squat * line.accel, dt);
  spring(line, 'roll', 'rolling', line.lean * speed * speed * (line.curve + bend), dt);
  return along;
}

/**
 * Where the traveller would go if it drove on towards the line `to` at `speed`: steps along a
 * metre at a time for up to `reach` metres, with `bendAt(x)` how sharply the road bends `x` metres
 * on and steering for a point no further ahead than `nearer`, and returns the first distance at
 * which `blocked(x, n, psi)` says it would be too close to something, or Infinity.
 */
export function foresee(line, to, speed, bendAt, blocked, reach, nearer = Infinity) {
  const v = Math.max(speed, 1.5);
  const turn = (line.turning * 1) / v;
  let { n, psi, curve } = line;
  for (let x = 1; x <= reach; x++) {
    const bend = bendAt(x);
    curve = clamp(aim(line, n, psi, to, v, bend, nearer), curve - turn, curve + turn);
    n += Math.sin(psi);
    psi += curve;
    if (blocked(x, n, psi)) return x;
  }
  return Infinity;
}
