// Winching a stuck car to a tree. Pure logic, independent of rendering so it can be unit tested.
//
// A car whose driver is asking it to go, and which has hardly moved for a moment, is stalled. If
// a tree with a strap round it (an anchor) stands ahead of it, within reach, the tree is offered:
// ringed, for a tap. Tapped, or left for twenty seconds, the car throws a rope to the strap and
// is drawn along it, slowly, until it is out of the ground that held it or its nose is a few
// metres from the tree; then the rope lets go and the car drives on. Anything solid in the way,
// or a second tap, lets the rope go early, and the brake pauses the pull.
import { angleDelta, clamp, damp, smoothstep } from './math.js';

/** How far away an anchor can be, and how far either side of the car's nose it can be (radians). */
export const REACH = 32;
export const CONE = (80 * Math.PI) / 180;
/** How long a stalled car with no tree ahead of it is asked to go before it is offered one behind or beside it, in seconds. */
export const LAST_RESORT = 6;
/** How close the car's nose is drawn to the trunk. */
export const NOSE = 4;
/** How long an offer stands before the car winches itself, in seconds. */
export const WAIT = 20;
/** A car is stalled when the driver asks it to go and it moves less than `move` metres in `time` seconds. */
export const STALL = { time: 1.2, move: 0.3 };
/** How far from where it stood the car can go before the offer is withdrawn. */
const STRAYED = 1.5;
/** How long the rope takes to fly out, and to fall and be reeled in once let go, in seconds. */
export const THROW = 0.6;
export const REEL = 1;
/** How fast the car is drawn on, how quickly it gathers that speed and slows, how fast it turns onto the rope's line. */
export const PULL = 1.6;
const GATHER = 1.6;
const SLOW = 4;
const TURN = 0.7;
/** How far past the edge of the ground that held it the car is drawn, and how far the back of the car has to be clear of it. */
const COAST = 0.6;
const CLEAR = 1;
/** How high a tree's strap is, and how tall the tree is, for the tap. */
export const STRAP = 1.2;
export const TREE = 11;
/** How far from the trunk's axis a tap counts, and from the middle of the ring on the ground. */
export const TAP_AXIS = 3.5;
export const TAP_RING = 3.1;

const facing = heading => ({ x: -Math.sin(heading), z: -Math.cos(heading) });
const headingOf = (dx, dz) => Math.atan2(-dx, -dz);
const approach = (value, target, step) => value + clamp(target - value, -step, step);

/** `anchors` is the list of trees ({ x, z }) that can be winched to; it may grow while the game runs. */
export function createWinch({ anchors }) {
  return {
    anchors,
    /** 'idle', 'offered', 'throwing', 'pulling' or 'releasing'. */
    phase: 'idle',
    time: 0,
    clock: 0,
    anchor: null,
    /** Where the car stood when it was offered, and where it was at the end of the last step. */
    spot: null,
    at: null,
    history: [],
    asked: 0,
    speed: 0,
    /** Whether the car started in ground that stalls cars: then it is drawn until it is out of it. */
    fromZone: false,
    coasted: 0,
    /** The rope, for drawing: `thrown` goes 0 to 1 as it flies out, `slack` 1 to 0 as it comes taut, `fall` 0 to 1 as it is let go. */
    rope: { shown: false, thrown: 0, slack: 1, fall: 0 },
    /** What happened this step, for the game: 'offer', 'throw', 'let go'. */
    events: [],
  };
}

/** True while the car is on the rope: it goes where it is drawn, and the pedals do nothing. */
export const isWinching = w => w.phase === 'throwing' || w.phase === 'pulling';

/**
 * The nearest anchor within reach and within the cone either side of the car's nose, or null.
 * With `anywhere`, the nearest all round the car and half as far again.
 */
export function findAnchor(anchors, car, anywhere = false) {
  const f = facing(car.heading);
  const cone = anywhere ? Math.PI : CONE;
  let best = null;
  let nearest = anywhere ? REACH * 1.5 : REACH;
  for (const anchor of anchors) {
    const dx = anchor.x - car.x;
    const dz = anchor.z - car.z;
    const distance = Math.hypot(dx, dz);
    if (distance > nearest) continue;
    if (distance > 0.5 && Math.abs(angleDelta(headingOf(f.x, f.z), headingOf(dx, dz))) > cone) continue;
    best = anchor;
    nearest = distance;
  }
  return best;
}

function reset(w) {
  Object.assign(w, { phase: 'idle', time: 0, anchor: null, spot: null, asked: 0, speed: 0 });
  w.history.length = 0;
  Object.assign(w.rope, { shown: false, thrown: 0, slack: 1, fall: 0 });
}

function begin(w) {
  Object.assign(w, { phase: 'throwing', time: 0, speed: 0, coasted: 0 });
  Object.assign(w.rope, { shown: true, thrown: 0, slack: 1, fall: 0 });
  w.events.push('throw');
}

function letGo(w, car) {
  Object.assign(car, { vx: 0, vz: 0, speed: 0 });
  Object.assign(w, { phase: 'releasing', time: 0, speed: 0, asked: 0 });
  w.history.length = 0;
  w.events.push('let go');
}

/**
 * A tap on the tree, or its key: starts the winch if the tree is offered, and lets the rope go
 * if it is out. Returns whether it did anything.
 */
export function pressWinch(w) {
  if (w.phase === 'offered') {
    begin(w);
    return true;
  }
  if (isWinching(w)) {
    w.phase = 'letting';
    return true;
  }
  return false;
}

/**
 * Moves the winch on by `dt` seconds, after the car has been driven for the step (or not, while
 * it is winched): works out whether it is stalled, offers a tree, and draws the car along the rope.
 * `car` is the driving state, which it changes; `input` the controls. `body` is { front, rear,
 * ahead }: how far the car's nose and tail are from its middle, and how far ahead of it the
 * winch is. `busy` says that something else has hold of the car; `blocked(x, z, heading)` that
 * the car can't stand there; `inZone(x, z)` that the ground there is ground that stalls a car;
 * `course(x, z, heading)` which way the track there runs, as the car would drive along it, or null.
 */
export function stepWinch(
  w,
  car,
  input,
  dt,
  { body, busy = false, blocked = () => false, inZone = () => false, course = () => null },
) {
  w.events.length = 0;
  if (!(dt > 0)) return w;
  w.clock += dt;
  // A jump (back to the start, or a night at camp) ends whatever was going on.
  if (w.at && Math.hypot(car.x - w.at.x, car.z - w.at.z) > 2 && w.phase !== 'idle' && w.phase !== 'releasing') reset(w);
  const free = !busy && !car.flying;

  if (w.phase === 'idle') {
    const asking = !input.brake && (input.forward || input.backward || input.cruise);
    w.asked = asking && free ? w.asked + dt : 0;
    if (!free) w.history.length = 0;
    else w.history.push({ t: w.clock, x: car.x, z: car.z });
    while (w.history.length > 1 && w.clock - w.history[1].t >= STALL.time) w.history.shift();
    const oldest = w.history[0];
    if (
      oldest &&
      w.asked >= STALL.time &&
      w.clock - oldest.t >= STALL.time - 1e-6 &&
      Math.hypot(car.x - oldest.x, car.z - oldest.z) < STALL.move
    ) {
      // A car left standing across the track has no tree ahead of it: after a while it is offered
      // the nearest one all round, so that it is never left where it is.
      const anchor = findAnchor(w.anchors, car) ?? (w.asked >= LAST_RESORT ? findAnchor(w.anchors, car, true) : null);
      if (anchor) {
        Object.assign(w, { phase: 'offered', time: 0, anchor, spot: { x: car.x, z: car.z } });
        w.events.push('offer');
      }
    }
  } else if (w.phase === 'offered') {
    w.time += dt;
    const strayed = Math.hypot(car.x - w.spot.x, car.z - w.spot.z) > STRAYED;
    if (busy || car.flying || strayed || !w.anchors.includes(w.anchor)) reset(w);
    else if (w.time >= WAIT) begin(w);
  } else if (w.phase === 'releasing') {
    w.time += dt;
    w.rope.fall = Math.min(1, w.time / REEL);
    if (w.time >= REEL) reset(w);
  }

  if (w.phase === 'letting') letGo(w, car);
  else if (isWinching(w)) {
    if (busy) reset(w);
    else if (w.phase === 'throwing') {
      w.time += dt;
      w.rope.thrown = Math.min(1, w.time / THROW);
      Object.assign(car, { vx: 0, vz: 0, speed: 0 });
      if (w.time >= THROW) Object.assign(w, { phase: 'pulling', time: 0 });
    } else pull(w, car, input, dt, { body, blocked, inZone, course });
  }
  w.at = { x: car.x, z: car.z };
  return w;
}

/** Draws the car one step along the rope towards the tree. */
function pull(w, car, input, dt, { body, blocked, inZone, course }) {
  const { anchor } = w;
  if (w.time === 0) w.fromZone = inZone(car.x, car.z) || inZone(...behind(car, body.rear + CLEAR));
  w.time += dt;
  w.rope.slack = 1 - smoothstep(w.time, 0, 0.5);
  const f = facing(car.heading);
  const mx = car.x + f.x * body.ahead;
  const mz = car.z + f.z * body.ahead;
  const length = Math.hypot(anchor.x - mx, anchor.z - mz) || 1;
  const ux = (anchor.x - mx) / length;
  const uz = (anchor.z - mz) / length;
  // Its nose, the metres it has to go before it is four from the trunk, and whether it is clear of the ground that held it.
  const remaining = Math.hypot(anchor.x - (car.x + f.x * body.front), anchor.z - (car.z + f.z * body.front)) - NOSE;
  const out = w.fromZone && !inZone(car.x, car.z) && !inZone(...behind(car, body.rear + CLEAR));
  if (remaining <= 0.05 || w.coasted >= COAST) return letGo(w, car);

  let target = PULL * smoothstep(w.time, 0, 1) * (0.12 + 0.88 * smoothstep(remaining, 0, 1.5));
  if (out) target *= 0.15 + 0.85 * (1 - w.coasted / COAST);
  if (input.brake) target = 0;
  w.speed = approach(w.speed, target, (target < w.speed ? SLOW : GATHER) * dt);
  // It points along the rope while it is drawn, and turns to point along the track as it nears the tree, so that
  // let go it drives on along the track rather than at the tree.
  let heading = headingOf(ux, uz);
  const along = course(car.x, car.z, car.heading);
  if (along !== null) {
    heading += angleDelta(heading, along) * Math.max(out ? 1 : 0, 1 - smoothstep(remaining, 2, 9));
  }
  const turned = car.heading + angleDelta(car.heading, heading) * (1 - Math.exp(-2.5 * dt));
  const step = Math.min(w.speed * dt, Math.max(0, remaining));
  const nx = car.x + ux * step;
  const nz = car.z + uz * step;
  if (step > 0 && blocked(nx, nz, turned)) return letGo(w, car);
  const [ox, oz] = [car.x, car.z];
  car.x = nx;
  car.z = nz;
  car.heading += clamp(angleDelta(car.heading, turned), -TURN * dt, TURN * dt);
  car.vx = (car.x - ox) / dt;
  car.vz = (car.z - oz) / dt;
  const forward = facing(car.heading);
  car.speed = car.vx * forward.x + car.vz * forward.z;
  car.steering = damp(car.steering ?? 0, 0, 3, dt);
  if (out) w.coasted += step;
}

/** The point `distance` behind the car's middle. */
const behind = (car, distance) => {
  const f = facing(car.heading);
  return [car.x - f.x * distance, car.z - f.z * distance];
};

/**
 * How near a ray (`origin` and unit `direction`, each { x, y, z }) passes to the tree's trunk,
 * anywhere up its height: the distance between the ray and the vertical line from (x, `ground`,
 * z) up to the top of the tree.
 */
export function distanceToTrunk(ray, anchor, ground) {
  const { origin: o, direction: d } = ray;
  // The ray o + t d (t >= 0) and the segment p + s e (0 <= s <= TREE), e straight up, from p = (x, ground, z).
  const wx = o.x - anchor.x;
  const wy = o.y - ground;
  const wz = o.z - anchor.z;
  const b = d.y;
  const denominator = 1 - b * b;
  const dw = d.x * wx + d.y * wy + d.z * wz;
  // The nearest points if neither were limited, then each limited in turn.
  let s = denominator > 1e-9 ? (wy - b * dw) / denominator : wy;
  s = clamp(s, 0, TREE);
  let t = Math.max(0, b * s - dw);
  s = clamp(wy + t * b, 0, TREE);
  const px = o.x + d.x * t - anchor.x;
  const py = o.y + d.y * t - (ground + s);
  const pz = o.z + d.z * t - anchor.z;
  return Math.hypot(px, py, pz);
}

/** True if a tap along `ray` is on the tree: near its trunk, or within the ring on the ground round its foot. */
export function tapsAnchor(ray, anchor, ground) {
  if (distanceToTrunk(ray, anchor, ground) <= TAP_AXIS) return true;
  const { origin: o, direction: d } = ray;
  if (d.y >= -1e-6) return false;
  const t = (ground - o.y) / d.y;
  return Math.hypot(o.x + d.x * t - anchor.x, o.z + d.z * t - anchor.z) <= TAP_RING;
}
