// The lorry's trailer, and the ones the other vehicles tow. A trailer's front rests on the hitch
// and its wheels roll the way they point, never sideways: pulled forwards, its axle follows the
// hitch as a real trailer's does, so it turns at once when the tow ball swings out as the car
// turns, and cuts in a little on bends. Reversing is made forgiving: the trailer always swings back
// into line rather than folding up, which a small driver would have no way to undo.
import { penetration } from './collision.js';
import { angleDelta, clamp } from './math.js';

/** How far the trailer can swing out to either side before it would touch the lorry's wheels. */
export const MAX_SWING = 1.05;

export function createTrailerState() {
  return { x: 0, z: 0, heading: 0, ready: false };
}

/**
 * Moves the trailer on after the hitch has moved to (x, z) with the lorry facing
 * `heading`. `length` is from the hitch back to the trailer's middle axle. A big jump
 * (a new vehicle, or a teleport) puts it straight behind the lorry.
 */
export function stepTrailer(trailer, hitch, heading, length) {
  const dx = hitch.x - trailer.x;
  const dz = hitch.z - trailer.z;
  const moved = Math.hypot(dx, dz);
  if (!trailer.ready || moved > 5) {
    trailer.heading = heading;
    trailer.ready = true;
  } else if (moved > 1e-9) {
    // Forwards is the way the car faces: -Z at heading 0.
    const ahead = -(dx * Math.sin(heading) + dz * Math.cos(heading)) >= 0;
    if (ahead) {
      // Pulled: the axle stays on its line and the drawbar points from it to where the hitch is now.
      const ax = trailer.x + Math.sin(trailer.heading) * length;
      const az = trailer.z + Math.cos(trailer.heading) * length;
      trailer.heading += angleDelta(trailer.heading, Math.atan2(ax - hitch.x, az - hitch.z));
    } else {
      // Pushed: it comes back into line behind the car, as a long car's back end would.
      trailer.heading += clamp(moved / length, 0, 1) * Math.sin(angleDelta(trailer.heading, heading));
    }
    const swing = angleDelta(heading, trailer.heading);
    if (Math.abs(swing) > MAX_SWING) trailer.heading = heading + Math.sign(swing) * MAX_SWING;
  }
  trailer.x = hitch.x;
  trailer.z = hitch.z;
  return trailer;
}

/**
 * The trailer's sides as circles: how far back from the hitch each is, clear of the lorry's own
 * back, and how big. They reach from just behind the lorry to the trailer's back, close enough
 * together that a trunk never sinks more than a hand's breadth into the side between two of them.
 */
const SIDES = { along: [2.6, 3.425, 4.25, 5.075, 5.9, 6.725, 7.55], radius: 1.25 };

/**
 * Swings the trailer away from whatever its sides would go into, no further than it can swing
 * from the lorry facing `heading`. It never holds the lorry back: running into a wall end on, it
 * goes into it a little rather than stopping the lorry. `obstacles` is an obstacle index, and
 * `level` how high the lorry's wheels are. Rocks no taller than `climb` it rides over. `sides` is where
 * the trailer's sides are, for one that isn't the lorry's.
 */
export function swingClear(trailer, heading, obstacles, level, climb = 0, sides = SIDES) {
  for (let pass = 0; pass < 3; pass++) {
    const sin = Math.sin(trailer.heading);
    const cos = Math.cos(trailer.heading);
    let turn = 0;
    for (const along of sides.along) {
      const x = trailer.x + sin * along;
      const z = trailer.z + cos * along;
      for (const obstacle of obstacles.near(x, z, sides.radius + 2, level)) {
        if (obstacle.climb !== undefined && obstacle.climb <= climb) continue;
        const hit = penetration(x, z, sides.radius, obstacle);
        if (!hit) continue;
        // Turning the trailer by an angle moves this circle that far times `along`, sideways.
        const want = (hit.depth * (hit.nx * cos - hit.nz * sin)) / along;
        if (Math.abs(want) > Math.abs(turn)) turn = want;
      }
    }
    if (Math.abs(turn) < 1e-4) break;
    trailer.heading += turn;
    const swing = angleDelta(heading, trailer.heading);
    if (Math.abs(swing) > MAX_SWING) trailer.heading = heading + Math.sign(swing) * MAX_SWING;
  }
  return trailer;
}

/** How far the trailer is swung out from straight behind the lorry, in radians. */
export const swingOf = (trailer, heading) => angleDelta(heading, trailer.heading);

/** How deep the trailer's sides are in anything solid, by what `swingClear` swings it away from. */
export function depthIn(trailer, obstacles, level, climb = 0, sides = SIDES) {
  const sin = Math.sin(trailer.heading);
  const cos = Math.cos(trailer.heading);
  let deepest = 0;
  for (const along of sides.along) {
    const x = trailer.x + sin * along;
    const z = trailer.z + cos * along;
    for (const obstacle of obstacles.near(x, z, sides.radius + 2, level)) {
      if (obstacle.climb !== undefined && obstacle.climb <= climb) continue;
      deepest = Math.max(deepest, penetration(x, z, sides.radius, obstacle)?.depth ?? 0);
    }
  }
  return deepest;
}

/** How far into anything solid a trailer may be backed before it holds the car back, in metres. */
const GIVE = 0.03;
/** How steeply the ground may fall or rise from a trailer's hitch to its axle before it can be backed no further. */
const STEEPEST = 0.45;
/** How far ahead of the car's front there must be room for it to pull away and turn, for its trailer to hold it back, in metres. */
const ROOM = 2.5;
const was = createTrailerState();
const will = createTrailerState();

/** Whether a car at `car` ({ x, z, heading, body }, its body as driving.js has it) has room ahead of it to pull away into. */
export function roomAhead({ x, z, heading, body }, obstacles, level, climb) {
  for (const ahead of [0.5, 1.25, 2, ROOM]) {
    const px = x - Math.sin(heading) * (body.offsets[0] + ahead);
    const pz = z - Math.cos(heading) * (body.offsets[0] + ahead);
    for (const obstacle of obstacles.near(px, pz, body.radius + 2, level)) {
      if (obstacle.climb !== undefined && obstacle.climb <= climb) continue;
      if (penetration(px, pz, body.radius, obstacle)) return false;
    }
  }
  return true;
}

/**
 * Whether a car backing from `from` to `to` ({ x, z, heading, speed }) would push its trailer, now at
 * `trailer`, further into anything solid than a few centimetres, or out over a drop or up into a
 * bank too steep for its wheels to follow: if so it holds the car where it was, as a wall does.
 * Pulled forwards it never holds the car, nor backing when something stands just ahead of it, so a
 * car is never caught between that and its trailer. `back` is how far behind the car's middle the
 * hitch is, `length` from it to the trailer's middle axle, `sides` the trailer's sides (as
 * swingClear's), `sample` how high the ground is, and the rest as swingClear's.
 */
export function holdsBack(trailer, from, to, { back, length, obstacles, level, climb = 0, sides = SIDES, sample }) {
  // Only while it backs: not pushed back off something it drove into.
  const moved = (to.x - from.x) * Math.sin(from.heading) + (to.z - from.z) * Math.cos(from.heading);
  if (!trailer.ready || moved <= 0 || to.speed >= 0) return false;
  // Nor with something just ahead of it: then backing, trailer and all, is how it gets out.
  if (to.body && !roomAhead(to, obstacles, level, climb)) return false;
  const follow = (car, out) => {
    Object.assign(out, trailer);
    const hitch = { x: car.x + Math.sin(car.heading) * back, z: car.z + Math.cos(car.heading) * back };
    stepTrailer(out, hitch, car.heading, length);
    return swingClear(out, car.heading, obstacles, level, climb, sides);
  };
  follow(from, was);
  follow(to, will);
  const deeper = depthIn(will, obstacles, level, climb, sides);
  if (deeper > GIVE && deeper > depthIn(was, obstacles, level, climb, sides) + 1e-5) return true;
  if (!sample) return false;
  const steep = ({ x, z, heading }) =>
    Math.abs(sample(x + Math.sin(heading) * length, z + Math.cos(heading) * length) - sample(x, z)) / length;
  const steeper = steep(will);
  return steeper > STEEPEST && steeper > steep(was) + 1e-5;
}

/**
 * Hangs a lorry's trailer from its hitch, lets it follow on behind and rests its wheels on the
 * ground `sample` gives. `car` is the lorry's model, `trailer` where its trailer is, and `hitch`
 * and `point` vectors to work in. Given `obstacles` (an index) it swings clear of them, for the
 * lorry's wheels at `level`, all but rocks no taller than `climb`, which it rides over.
 */
export function hangTrailer({ car, trailer, hitch, point, obstacles, level, climb }, heading, speed, sample) {
  const { root, axles, spec } = car.trailer;
  const { radius } = spec.wheel;
  car.root.localToWorld(hitch.set(...spec.hitch));
  const moved = Math.hypot(hitch.x - trailer.x, hitch.z - trailer.z);
  stepTrailer(trailer, hitch, heading, spec.axle);
  if (obstacles) swingClear(trailer, heading, obstacles, level, climb, spec.sides);
  const sin = Math.sin(trailer.heading);
  const cos = Math.cos(trailer.heading);
  const ground = (lx, lz) => sample(hitch.x + cos * lx + sin * lz, hitch.z - sin * lx + cos * lz);
  const left = ground(-spec.track / 2, spec.axle);
  const right = ground(spec.track / 2, spec.axle);
  // Tip it until the middle axle's wheels are on the ground, and lean it with the ground beneath them.
  const drop = (left + right) / 2 + radius + 0.01 - hitch.y - spec.rest;
  root.position.copy(hitch);
  root.rotation.set(
    Math.asin(clamp(-drop / spec.axle, -0.5, 0.5)),
    trailer.heading,
    Math.atan((right - left) / spec.track),
    'YXZ',
  );
  root.updateMatrixWorld();
  // Then each axle rides up or down a little to meet the ground under it.
  const roll = moved < 5 ? moved * Math.sign(speed) : 0;
  for (const axle of axles) {
    const under = (ground(-spec.track / 2, axle.z) + ground(spec.track / 2, axle.z)) / 2 + radius + 0.01;
    const height = root.localToWorld(point.set(0, spec.rest, axle.z)).y;
    axle.pivot.position.y = spec.rest + clamp(under - height, -0.24, 0.13);
    axle.spin.rotation.x -= roll / radius;
  }
}
