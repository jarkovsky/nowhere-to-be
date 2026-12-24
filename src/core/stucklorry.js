// A big lorry stuck nose first in deep snow beside a road, and the car that pulls it out. Pure
// logic, independent of rendering so it can be unit tested.
//
// It stands well off the road, clear of the traffic and the snow plough, with its back towards
// the road. When the player's car comes by close to its tow eye, at the back, a rope hooks on by
// itself. The pull is long and heavy: the car is held to a slow crawl and its wheels spin, the
// lorry rocks for a moment before it breaks free, and then it creeps out backwards along a set way
// that swings it round to lie along the road behind the car, the way the car is going. Out, the
// rope drops, it flashes its lights twice and toots, its driver walks over and climbs in, and it
// drives off the other way along the road, away from the car. If the car backs or turns away
// the rope goes slack, and after a while it comes off and the lorry slides back into the drift.
// Once it has driven out of sight, another is stuck there some minutes later, while the player is
// far away and can't see it.
import { angleDelta, clamp, damp } from './math.js';
import { HOOK_SPEED } from './rescue.js';

/** The lorry's length, half its length, and half its width, in metres. */
export const LORRY = { length: 8.6, half: 4.3, side: 1.25 };
/**
 * How close the car's end of the rope comes to the tow eye for the rope to hook on: from the near
 * half of the road, so a car going by on the far side passes.
 */
export const LORRY_REACH = 9.5;
/** How long the rope is at least, and how far the car goes from the lorry before it can hook on again. */
const ROPE = 8;
const REARM = 16;
/** How far the rope can be drawn out beyond its length, or the car go from the lorry, before it comes off. */
const STRETCH = 4;
const FAR = 45;
/** How long the rope can hang slack, or be on altogether, before it comes off, in seconds. */
const SLACK_TIME = 10;
const HOOKED_TIME = 180;
/** How long the lorry only rocks before it breaks free, for the strongest and the weakest car, in seconds. */
const BREAK = [1.8, 3.4];
/** The speed the car is held to while the lorry rocks, m/s. */
const ROCKING = 0.1;
/** How far from the middle of the road the tow eye ends up, on the lorry's side, and how far along it. */
export const OUT_ASIDE = 2.6;
const OUT_ALONG = 13;
/** The pause after it is out, in seconds: the rope drops, it flashes its lights twice and toots. */
const THANKS = 2;
const TOOT = 0.7;
/** How fast its driver walks to the cab and how long climbing in takes. */
const WALK = 1.4;
const CLIMB = 0.7;
/** How fast it drives off, and how fast it gathers speed and brakes. */
const LEAVE = 5;
const GATHER = 0.8;
const BRAKE = 4;
/** How far from the player it is gone, out of sight. */
const GONE = 200;
/** How far aside it pulls to pass a friend or another traveller coming the other way. */
const DODGE = 3.6;
/** How long after it has gone another is stuck there, at the least, and how far off the player must be, in seconds and metres. */
export const RETURN = 300;
const RETURN_FAR = 250;
const RETURN_DISTANT = 400;

const facing = heading => ({ x: -Math.sin(heading), z: -Math.cos(heading) });
const headingOf = (dx, dz) => Math.atan2(-dx, -dz);

/**
 * How strongly each vehicle in the garage pulls, from 0 to 1: the heavy ones and the four-wheel
 * drives well, the light ones, the racing cars and the roadster, poorly. Any other goes by how big
 * a rock it climbs.
 */
const HEFT = {
  tractor: 1,
  expedition: 1,
  lorry: 1,
  flatbed: 1,
  offroader: 0.85,
  pickup: 0.8,
  van: 0.6,
  saloon: 0.55,
  hyundai: 0.5,
  mercedes: 0.35,
  miata: 0.3,
  gt: 0.4,
  formula: 0.3,
  classic: 0.3,
  dunebuggy: 0.55,
};
export const strengthOf = handling => HEFT[handling?.name] ?? clamp(0.4 + (handling?.climb ?? 0.3), 0.4, 1);

/** The speed a car crawls at while it pulls the lorry, m/s: a weaker one more slowly. */
export const crawlOf = strength => 0.6 + 0.7 * strength;

/** A point on a cubic curve. */
function bezier(a, b, c, d, t) {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    z: u * u * u * a.z + 3 * u * u * t * b.z + 3 * u * t * t * c.z + t * t * t * d.z,
  };
}

/** Circles along the lorry for collisions: how far ahead of its middle each is, and how big. */
const ALONG = [-3.15, -1.05, 1.05, 3.15];
const RADIUS = 1.3;
/** The circles round the lorry with its middle at (x, z) facing `heading`, as [{ x, z, radius }]. */
export function lorryCircles(x, z, heading) {
  const f = facing(heading);
  return ALONG.map(along => ({ x: x + f.x * along, z: z + f.z * along, radius: RADIUS }));
}

/** Where the lorry's tow eye is when its middle is at (x, z) facing `heading`: the middle of its back. */
export function eyeOf(x, z, heading) {
  const f = facing(heading);
  return { x: x - f.x * LORRY.half, z: z - f.z * LORRY.half };
}

/**
 * The way out of the drift for a lorry stuck at `spot` ({ x, z, heading }: its middle, nose into
 * the drift) beside `path`, pulled by a car going `sign` along the path (1 or -1). The tow eye
 * comes in from the drift on a curve and on along the road on the lorry's side, `OUT_ASIDE` from
 * its middle, and the lorry follows it as a trailer follows its hitch, swinging round to lie along
 * the road behind the car, nose back the way the car came. Returns { reach, poses }: how far the
 * eye goes, and the lorry's pose every `STEP` metres of that, { x, z, heading, ex, ez } with
 * the eye at (ex, ez). It ends once the lorry lies along the road, out of the snow.
 */
const STEP = 0.25;
export function wayOut(spot, path, sign) {
  const f = facing(spot.heading);
  const eye = eyeOf(spot.x, spot.z, spot.heading);
  const near = path.nearest(eye.x, eye.z);
  const side = Math.sign(near.side) || 1;
  const lane = along => path.offset(near.s + sign * along, side * OUT_ASIDE);
  const a = lane(OUT_ALONG * 0.45);
  const b = lane(OUT_ALONG);
  const curve = [];
  const tail = { x: eye.x - f.x * 3.5, z: eye.z - f.z * 3.5 };
  for (let k = 0; k <= 160; k++) curve.push(bezier(eye, tail, a, b, k / 160));
  for (let along = OUT_ALONG + 0.5; along <= OUT_ALONG + 16; along += 0.5) curve.push(lane(along));

  // The eye moves along the curve a little at a time, and the middle trails behind it.
  const poses = [{ x: spot.x, z: spot.z, heading: spot.heading, ex: eye.x, ez: eye.z }];
  const middle = { x: spot.x, z: spot.z };
  let carried = 0;
  let next = STEP;
  for (let i = 1; i < curve.length; i++) {
    const [p, q] = [curve[i - 1], curve[i]];
    const length = Math.hypot(q.x - p.x, q.z - p.z);
    for (let d = 0; d < length; d += 0.05) {
      const t = Math.min(1, (d + 0.05) / length);
      const ex = p.x + (q.x - p.x) * t;
      const ez = p.z + (q.z - p.z) * t;
      const k = LORRY.half / (Math.hypot(middle.x - ex, middle.z - ez) || 1);
      middle.x = ex + (middle.x - ex) * k;
      middle.z = ez + (middle.z - ez) * k;
      carried += Math.min(0.05, length - d);
      if (carried >= next) {
        const heading = headingOf(middle.x - ex, middle.z - ez);
        poses.push({ x: middle.x, z: middle.z, heading, ex, ez });
        next += STEP;
        // Lying along the road on its side, nose back the way the car came, it is out.
        const road = path.nearest(middle.x, middle.z);
        const back = headingOf(-road.sample.dx * sign, -road.sample.dz * sign);
        if (poses.length > 8 && Math.abs(angleDelta(heading, back)) < 0.14 && Math.abs(road.side) < OUT_ASIDE + 0.5) {
          return { reach: (poses.length - 1) * STEP, poses, side };
        }
      }
    }
  }
  return { reach: (poses.length - 1) * STEP, poses, side };
}

/** The lorry's pose `p` (0 to 1) of the way out along `way`. */
export function poseOn(way, p) {
  const u = clamp(p, 0, 1) * (way.poses.length - 1);
  const i = Math.min(Math.floor(u), way.poses.length - 2);
  const t = u - i;
  const [a, b] = [way.poses[i], way.poses[i + 1]];
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    heading: a.heading + angleDelta(a.heading, b.heading) * t,
    ex: a.ex + (b.ex - a.ex) * t,
    ez: a.ez + (b.ez - a.ez) * t,
  };
}

/** The way the tow eye moves at `p` along `way`, as a unit vector. */
function tangentOf(way, p) {
  const i = Math.min(Math.floor(clamp(p, 0, 1) * (way.poses.length - 1)), way.poses.length - 2);
  const [a, b] = [way.poses[i], way.poses[i + 1]];
  const length = Math.hypot(b.ex - a.ex, b.ez - a.ez) || 1;
  return { x: (b.ex - a.ex) / length, z: (b.ez - a.ez) / length };
}

/**
 * `spot` is where the lorry is stuck, { x, z, heading }, beside `path`; `driver` where its driver
 * stands meanwhile, { x, z, heading }, and `aside(way, sign)` where the driver steps to, clear of
 * the lorry, while it is pulled out that way. `route(lorry)` gives the way it drives off once it is
 * out (given the lorry, to see where it is and which way it faces): a path with `length`, `at(d)`
 * ({ x, z, dx, dz }) and `nearest(x, z)`.
 */
export function createStuckLorry({ spot, path, driver, aside, route }) {
  const ways = { 1: wayOut(spot, path, 1), [-1]: wayOut(spot, path, -1) };
  const lorry = {
    spot,
    path,
    ways,
    makeRoute: route,
    stand: driver,
    aside,
    /** 'stuck', 'hooked', 'out' (the thanks), 'boarding' (its driver climbs in), 'leaving' or 'gone'. */
    phase: 'stuck',
    x: spot.x,
    z: spot.z,
    heading: spot.heading,
    /** How fast it moves the way it faces, negative while it is pulled out backwards. */
    speed: 0,
    /** The way out it is on, 1 or -1 for the way along the road the car pulls, and how far along it, 0 to 1. */
    sign: 1,
    p: 0,
    armed: true,
    /** How far the car's end of the rope was from the tow eye a step ago. */
    near: Infinity,
    held: 0,
    taut: 0,
    idle: 0,
    pulled: 0,
    entry: 0,
    /** True once it has broken free of the drift, and how hard the rope pulls at it, 0 to 1. */
    free: false,
    effort: 0,
    /** How strongly the car pulling it pulls, 0 to 1. */
    strength: 1,
    /** The speed the car is held to while the rope is tight, or null. */
    cap: null,
    /** How much faster than the car its wheels spin, m/s. */
    slip: 0,
    wait: 0,
    /** Counts the time since it went, until another is stuck there. */
    away: 0,
    /** The hazard lights: true while they flash, otherwise they blink slowly while it waits. */
    flashing: false,
    /** Its driver: where, which way facing, whether walking, how far climbed in (0 to 1), and aboard. */
    driver: { ...driver, walking: false, climb: 0, aboard: false },
    rope: {
      shown: false,
      attached: false,
      length: ROPE,
      hook: { x: 0, z: 0 },
      end: { x: 0, z: 0 },
      fall: 0,
      lying: 0,
    },
    route: null,
    d: 0,
    off: { x: 0, z: 0 },
    dodge: 0,
    /** What happened this step, for sounds: 'hook', 'free', 'out', 'toot', 'back'. */
    events: [],
  };
  return lorry;
}

/** Where the rope goes on the lorry: the middle of its back. */
export const towEye = lorry => eyeOf(lorry.x, lorry.z, lorry.heading);

/** True while it waits in the drift or is being pulled out of it, for the maps and its lights. */
export const waiting = lorry => lorry.phase === 'stuck' || lorry.phase === 'hooked';

/** How deep in the drift it is, from 1 (stuck) to 0 (out on the road). */
export const driftDepth = lorry =>
  lorry.phase === 'stuck' || lorry.phase === 'hooked' ? clamp(1 - lorry.p * 1.6, 0, 1) : 0;

/** Moves it to a pose, working out how fast it moved the way it faces. */
function moveTo(lorry, x, z, heading, dt) {
  const f = facing(lorry.heading);
  lorry.speed = ((x - lorry.x) * f.x + (z - lorry.z) * f.z) / dt;
  Object.assign(lorry, { x, z, heading });
}

function placeOnWay(lorry, dt) {
  const pose = poseOn(lorry.ways[lorry.sign], lorry.p);
  moveTo(lorry, pose.x, pose.z, pose.heading, dt);
}

function drop(lorry) {
  Object.assign(lorry.rope, { attached: false, fall: 0, lying: 0 });
}

function unhook(lorry) {
  drop(lorry);
  Object.assign(lorry, { phase: 'stuck', armed: false, cap: null, free: false, taut: 0 });
}

/** The rope draws the tow eye on along the way out, as far as it is drawn beyond its length the way the eye goes. */
function pull(lorry, car, hook, dt, handling) {
  lorry.held += dt;
  const eye = towEye(lorry);
  const gap = Math.hypot(hook.x - eye.x, hook.z - eye.z);
  const { rope } = lorry;
  // A car that is suddenly far off (it has been put somewhere else) leaves the rope behind.
  if (gap > rope.length + STRETCH || Math.hypot(car.x - lorry.x, car.z - lorry.z) > FAR) {
    unhook(lorry);
    return;
  }
  const strength = strengthOf(handling);
  lorry.strength = strength;
  if (gap > rope.length) {
    const crawl = crawlOf(strength);
    if (lorry.taut === 0) lorry.entry = Math.max(Math.abs(car.speed), crawl);
    lorry.taut += dt;
    lorry.pulled += dt;
    lorry.idle = 0;
    // At first it only rocks in the drift; then it breaks free and creeps out, in heaves.
    const breaking = BREAK[0] + (BREAK[1] - BREAK[0]) * (1 - strength);
    if (!lorry.free && lorry.pulled >= breaking) {
      lorry.free = true;
      lorry.events.push('free');
    }
    const heave = 0.65 + 0.35 * Math.sin(lorry.pulled * 2.4) ** 2;
    const pace = lorry.free ? crawl * heave : ROCKING;
    // The car slows from what it was doing to the crawl it pulls at, within a second or so.
    lorry.cap = pace + (lorry.entry - pace) * Math.exp(-lorry.taut * 5);
    if (lorry.free) {
      const way = lorry.ways[lorry.sign];
      const t = tangentOf(way, lorry.p);
      const toward = ((hook.x - eye.x) * t.x + (hook.z - eye.z) * t.z) / gap;
      const drawn = (gap - rope.length) * Math.max(0, toward);
      lorry.p = Math.min(1, lorry.p + Math.min(drawn, pace * 1.6 * dt) / way.reach);
    }
    lorry.effort = damp(lorry.effort, 1, 4, dt);
  } else {
    lorry.taut = 0;
    lorry.idle += dt;
    lorry.effort = damp(lorry.effort, 0, 3, dt);
  }
  // The wheels spin as the car strains at the rope, a light car's the more.
  const spin = lorry.free ? 0.6 + 1.6 * (1 - strength) : 1.8 + 2.2 * (1 - strength);
  lorry.slip = lorry.effort * spin;
  placeOnWay(lorry, dt);
  rope.hook = { x: hook.x, z: hook.z };
  rope.end = towEye(lorry);
  if (lorry.p >= 1) {
    // Out on the road: the rope drops, and it has something to say about it.
    drop(lorry);
    Object.assign(lorry, { phase: 'out', wait: 0, cap: null, speed: 0, slip: 0 });
    lorry.events.push('out');
  } else if (lorry.idle > SLACK_TIME || lorry.held > HOOKED_TIME) {
    unhook(lorry);
  }
}

/** Where its driver gets in: beside the cab door on the side away from the middle of the road. */
export function doorOf(lorry) {
  const f = facing(lorry.heading);
  const right = { x: -f.z, z: f.x };
  const pick = side => ({
    x: lorry.x + f.x * 1.7 + right.x * side * (LORRY.side + 0.55),
    z: lorry.z + f.z * 1.7 + right.z * side * (LORRY.side + 0.55),
  });
  const [a, b] = [pick(1), pick(-1)];
  return lorry.path.nearest(a.x, a.z).distance > lorry.path.nearest(b.x, b.z).distance ? a : b;
}

/** Walks its driver towards (x, z); true once there. */
function walk(driver, x, z, dt) {
  const dx = x - driver.x;
  const dz = z - driver.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.05) {
    driver.walking = false;
    return true;
  }
  const step = Math.min(distance, WALK * dt);
  driver.x += (dx / distance) * step;
  driver.z += (dz / distance) * step;
  driver.heading += angleDelta(driver.heading, Math.atan2(dx, dz)) * (1 - Math.exp(-8 * dt));
  driver.walking = true;
  return false;
}

/** The speed it keeps behind whatever is ahead of it on the way it is going: the car and the plough. */
function yieldSpeed(lorry, ahead) {
  const f = facing(lorry.heading);
  let speed = LEAVE;
  for (const other of ahead) {
    const dx = other.x - lorry.x;
    const dz = other.z - lorry.z;
    const along = dx * f.x + dz * f.z;
    const across = Math.abs(dx * f.z - dz * f.x);
    if (along > 0 && along < 30 && across < 3.8) speed = Math.min(speed, Math.max(0, (along - LORRY.half - 6) * 0.5));
  }
  return speed;
}

/** How far to the right of its way it keeps, to go round a vehicle in the way on the verge. */
function dodgeFor(lorry, others) {
  const f = facing(lorry.heading);
  for (const other of others) {
    const dx = other.x - lorry.x;
    const dz = other.z - lorry.z;
    const along = dx * f.x + dz * f.z;
    const across = dx * -f.z + dz * f.x;
    if (along > -3 && along < 20 && Math.abs(across) < 3.4) return across > 0 ? -DODGE : DODGE;
  }
  return 0;
}

/** Drives it on along its route, slowing for the car and the plough and going round the others. */
function leave(lorry, car, dt, ahead, others) {
  if (!lorry.route) {
    lorry.route = lorry.makeRoute(lorry);
    lorry.d = lorry.route.nearest(lorry.x, lorry.z).s;
    const p = lorry.route.at(lorry.d);
    lorry.off = { x: lorry.x - p.x, z: lorry.z - p.z };
  }
  const target = yieldSpeed(lorry, [car, ...ahead]);
  lorry.speed += clamp(target - lorry.speed, -BRAKE * dt, GATHER * dt);
  lorry.d += lorry.speed * dt;
  const p = lorry.route.at(lorry.d);
  const decay = Math.exp(-1.2 * dt);
  lorry.off.x *= decay;
  lorry.off.z *= decay;
  lorry.dodge = damp(lorry.dodge, dodgeFor(lorry, others), 1.8, dt);
  const heading = headingOf(p.dx, p.dz);
  Object.assign(lorry, {
    x: p.x + lorry.off.x - p.dz * lorry.dodge,
    z: p.z + lorry.off.z + p.dx * lorry.dodge,
    heading: lorry.heading + angleDelta(lorry.heading, heading) * (1 - Math.exp(-2.5 * dt)),
  });
  if (lorry.d >= lorry.route.length - 0.5 || Math.hypot(car.x - lorry.x, car.z - lorry.z) > GONE) {
    Object.assign(lorry, { phase: 'gone', speed: 0, away: 0 });
  }
}

/** True if the spot is where the player can't see it: far off, and behind them or a long way away. */
function outOfSight(spot, player) {
  const dx = spot.x - player.x;
  const dz = spot.z - player.z;
  const distance = Math.hypot(dx, dz);
  if (distance < RETURN_FAR) return false;
  const f = facing(player.heading ?? 0);
  return distance > RETURN_DISTANT || (dx * f.x + dz * f.z) / distance < 0.5;
}

/** Puts a lorry stuck at its spot again, as it was at the start. */
export function strandAgain(lorry) {
  const { spot } = lorry;
  Object.assign(lorry, {
    phase: 'stuck',
    x: spot.x,
    z: spot.z,
    heading: spot.heading,
    speed: 0,
    p: 0,
    sign: 1,
    armed: true,
    free: false,
    effort: 0,
    cap: null,
    slip: 0,
    wait: 0,
    away: 0,
    flashing: false,
    route: null,
    dodge: 0,
    driver: { ...lorry.stand, walking: false, climb: 0, aboard: false },
  });
  Object.assign(lorry.rope, { shown: false, attached: false });
}

/**
 * Moves the lorry on by `dt` seconds, after the car has been driven for the step. `car` is the
 * driving state ({ x, z, heading, speed }) and `hook` where the rope goes on it. While `lorry.cap`
 * is a number the car is held to that speed. `ahead` are what it waits behind as it drives off
 * (the plough), `others` what it goes round (the friends and the other traffic), and `busy` keeps
 * the rope off while something else has hold of the car.
 */
export function stepStuckLorry(lorry, car, hook, dt, { handling, ahead = [], others = [], busy = false } = {}) {
  lorry.events.length = 0;
  lorry.cap = null;
  if (dt <= 0) return lorry;
  const { rope, driver } = lorry;
  switch (lorry.phase) {
    case 'stuck': {
      // Let go part way, it slides back into the drift.
      if (lorry.p > 0) {
        lorry.p = damp(lorry.p, 0, 0.6, dt);
        if (lorry.p < 0.002) lorry.p = 0;
      }
      placeOnWay(lorry, dt);
      lorry.slip = 0;
      lorry.effort = damp(lorry.effort, 0, 3, dt);
      // Its driver goes back to stand by the cab.
      if (walk(driver, lorry.stand.x, lorry.stand.z, dt)) {
        driver.heading += angleDelta(driver.heading, lorry.stand.heading) * (1 - Math.exp(-3 * dt));
      }
      const eye = towEye(lorry);
      const near = Math.hypot(hook.x - eye.x, hook.z - eye.z);
      // The rope hooks on where the car comes closest to the tow eye, so that it is no longer than it need be.
      const closing = near < lorry.near - 0.002;
      lorry.near = near;
      if (!lorry.armed) {
        if (near > REARM) lorry.armed = true;
      } else if (!busy && !closing && near < LORRY_REACH && Math.abs(car.speed) <= HOOK_SPEED) {
        // It is pulled out the way along the road the car is going, or on the way it was already part way along.
        if (lorry.p < 0.02) {
          const f = facing(car.heading ?? 0);
          const { sample } = lorry.path.nearest(eye.x, eye.z);
          lorry.sign = Math.sign((f.x * sample.dx + f.z * sample.dz) * (car.speed < 0 ? -1 : 1)) || 1;
        }
        Object.assign(lorry, { phase: 'hooked', held: 0, taut: 0, idle: 0, pulled: 0, free: lorry.p > 0.02 });
        Object.assign(rope, {
          shown: true,
          attached: true,
          fall: 0,
          lying: 0,
          hook: { x: hook.x, z: hook.z },
          end: eye,
          length: Math.max(ROPE, near + 0.4),
        });
        lorry.events.push('hook');
      }
      break;
    }
    case 'hooked': {
      pull(lorry, car, hook, dt, handling);
      // Its driver steps out of the way and watches.
      const spot = lorry.aside(lorry.ways[lorry.sign], lorry.sign);
      if (walk(driver, spot.x, spot.z, dt)) {
        driver.heading += angleDelta(driver.heading, Math.atan2(lorry.x - driver.x, lorry.z - driver.z)) * dt * 2;
      }
      break;
    }
    case 'out':
      lorry.wait += dt;
      lorry.speed = 0;
      lorry.slip = 0;
      lorry.effort = damp(lorry.effort, 0, 3, dt);
      lorry.flashing = lorry.wait < THANKS;
      if (lorry.wait - dt < TOOT && lorry.wait >= TOOT) lorry.events.push('toot');
      if (lorry.wait >= THANKS) Object.assign(lorry, { phase: 'boarding', flashing: false });
      break;
    case 'boarding': {
      const door = doorOf(lorry);
      if (driver.climb > 0 || walk(driver, door.x, door.z, dt)) {
        driver.heading += angleDelta(driver.heading, Math.atan2(lorry.x - driver.x, lorry.z - driver.z)) * dt * 6;
        driver.climb = Math.min(1, driver.climb + dt / CLIMB);
        if (driver.climb >= 1) {
          driver.aboard = true;
          lorry.phase = 'leaving';
        }
      }
      break;
    }
    case 'leaving':
      leave(lorry, car, dt, ahead, others);
      break;
    case 'gone':
      lorry.away += dt;
      if (lorry.away >= RETURN && outOfSight(lorry.spot, car)) {
        strandAgain(lorry);
        lorry.events.push('back');
      }
      break;
    default:
  }
  // A rope that has come off falls to the ground and lies there until it is gone.
  if (!rope.attached && rope.shown) {
    rope.fall = Math.min(1, rope.fall + dt / 0.6);
    if (rope.fall >= 1) rope.lying += dt;
    if (rope.lying > 1.2) rope.shown = false;
  }
  return lorry;
}
