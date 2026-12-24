// The trailers that stand about the map, and hitching them to the car. Pure logic, independent of
// rendering so it can be unit tested.
//
// A trailer stands in a bay with its drawbar pointing the way a car is to leave. A car that comes
// near gets a ring on the ground just ahead of the drawbar, and a car whose middle comes into the
// ring, facing roughly the way the trailer does, slowly enough, takes the trailer on once it is as
// near the middle as it comes: the drawbar swings onto the car's tow ball, and the trailer follows
// it (see trailer.js). A car heading for the ring is eased down and drawn into it (see stops.js), so
// one that never touches the brake still hitches.
//
// Most trailers are for one place, marked while it is hitched with a ring of its own: a car that
// comes into that unhitches it, and the trailer is left there, to do what it is for. One that
// carries a load to its place (`cargo`: the hay wagon's hay, the firewood trailer's logs) is for it
// only while it carries that (see core/cargo.js); emptied, or carrying something else, it is a
// trailer like the farm trailer, which has no place and goes wherever it is taken. Stopping in a bay
// leaves one anywhere, and so does asking for it to be let go (the trailer's button, or a tap on
// the trailer): the car is eased down to a crawl and the trailer stays where it is. A trailer left
// anywhere stays there, to be picked up again once the car has driven out of its ring and come
// back; after a delivery a fresh one stands in its home bay once the car has been a long way off.
// Nothing is counted.
import { penetration } from './collision.js';
import { angleDelta, clamp, lerp, smoothstep } from './math.js';

/** How far off the car is when a trailer's ring first shows, in metres. */
export const SEEN = 30;
/** The ring's radius, round where the car's middle should be, in metres. */
export const RING = 4.2;
/** How far ahead of the drawbar's tip the tow ball comes to rest, in metres. */
export const BALL_GAP = 0.9;
/** The most the car's heading may differ from the trailer's for it to hitch, in radians. */
export const FACING = 1.0;
/** The fastest the car goes into the ring and still hitches, in metres a second. */
export const HITCH_SPEED = 3.2;
/** How far from a ring the car begins to be eased down, and the least speed it is eased to. */
export const EASE_REACH = 9;
export const EASE_LEAST = 1.5;
/** How near the car must be for a tap on a trailer to hitch it, in metres. */
export const TAP_REACH = 10;
/** How far off the car must have gone for a fresh trailer to stand in an empty bay, in metres. */
export const REFILL = 400;
/** The ring a delivery is made in, and how fast the car may be going to make it. */
export const DELIVERY_RING = 4.6;
export const DELIVERY_SPEED = 2.6;
/** How near a bay's middle the car must stop to leave a trailer there, and for how long. */
export const BAY_REACH = 5;
export const BAY_WAIT = 0.8;
/** The speed the car is eased down to for its trailer to be let go, in metres a second. */
export const LET_GO_SPEED = 0.8;
/** This near a ring's middle, or slower than this, the car needn't come any nearer. */
const MIDDLE = 1;
const STILL = 0.4;
/** How far the car must go from the middle of a trailer's ring before it can hitch it again, once left. */
const CLEAR = RING + 2;
/** How long the drawbar takes to swing onto the ball at the least, and how fast it moves, as metres a second. */
const SWING_LEAST = 0.9;
const SWING_PACE = 3.5;
/** How long a delivered trailer takes to glide into its place. */
const GLIDE = 1.6;

/** The way a heading faces, as a unit vector. */
export const facing = heading => ({ x: -Math.sin(heading), z: -Math.cos(heading) });

/**
 * Where the middle of a car with its tow ball `back` metres behind it stands for the trailer whose
 * drawbar tip is at (x, z) and which faces `heading`: the ring's middle.
 */
export function ringAt({ x, z, heading }, back) {
  const f = facing(heading);
  return { x: x + f.x * (BALL_GAP + back), z: z + f.z * (BALL_GAP + back) };
}

/** Where a car at `car` ({ x, z, heading }) has its tow ball, `back` metres behind its middle. */
export function ballOf(car, back) {
  const f = facing(car.heading);
  return { x: car.x - f.x * back, z: car.z - f.z * back };
}

/**
 * The trailers: `specs` lists them by their bays ({ id, model, bay: { x, z, heading }, delivery:
 * { stops: [{ x, z }], slots: [{ x, z, heading }] }, cargo, load, copies }), where `model` is the
 * kind of trailer that stands there (its `id`, if left out), `delivery` is left out of one with no
 * place, `cargo` is the kind of load its place wants and `load` the kind it starts with, if not
 * that. Each bay has `copies` trailers: the first stands in it, and the rest are kept for when it is
 * used up. Every trailer is { id, kind, spec, status, home, state, link, delivered, load }: its
 * `kind` is its model, and its `state` is its hitch point, where its drawbar ends, and which way it
 * faces. One with a load starts full of it: `full(spec)` pieces, as many as its deck holds.
 */
export function createTrailerSet(specs, { full = () => 1 } = {}) {
  const entities = [];
  for (const spec of specs) {
    for (let copy = 0; copy < (spec.copies ?? 2); copy++) {
      entities.push({
        id: `${spec.id}-${copy}`,
        kind: spec.model ?? spec.id,
        spec,
        /** What it carries (see core/cargo.js): full of what it starts with, if anything. */
        load: (spec.load ?? spec.cargo) ? { kind: spec.load ?? spec.cargo, count: full(spec) } : null,
        status: copy === 0 ? 'standing' : 'unused',
        home: copy === 0,
        state: { x: spec.bay.x, z: spec.bay.z, heading: spec.bay.heading, ready: true },
        /** From 0 standing to 1 on the tow ball, and how far the jockey wheel is lifted. */
        link: 0,
        swing: SWING_LEAST,
        /** Seconds since it was hitched, left or delivered, and whether it was delivered. */
        since: 0,
        delivered: false,
        glide: null,
        /** Whether a car may hitch it by driving into its ring: not until it has driven out after leaving it. */
        free: true,
      });
    }
  }
  return {
    specs,
    entities,
    /** The trailer on the car's tow ball, or null. */
    towing: null,
    /** What there is to show: the ring of the trailer the car is near, and where a delivery is made. */
    cue: null,
    mark: null,
    /** How fast the car may go just now, for it to be eased down into a ring, or Infinity. */
    cap: Infinity,
    /** The ring the car was near last step, and how far it was from its middle. */
    near: { ring: null, distance: Infinity },
    /** What happened in the last step, to be told of: { type: 'hitched' | 'left' | 'delivered', entity }. */
    events: [],
    /** Whether the trailer on the car is to be let go as soon as the car is down to a crawl. */
    letting: false,
    /** Whether the car has been out of every bay since it hitched its trailer, so that stopping in one leaves it. */
    outOfBay: false,
    stopped: 0,
    clock: 0,
  };
}

const specOf = (set, id) => set.specs.find(spec => spec.id === id);

/** The trailers that stand, which a car may hitch. */
export const standing = set => set.entities.filter(entity => entity.status === 'standing');

/** Whether the car's middle is in the ring of `entity`, and its heading and speed let it hitch. */
function inRing(entity, car) {
  const centre = ringAt(entity.state, car.back);
  const inside = Math.hypot(car.x - centre.x, car.z - centre.z) < RING;
  return (
    inside && Math.abs(angleDelta(car.heading, entity.state.heading)) < FACING && Math.abs(car.speed) < HITCH_SPEED
  );
}

/** How far the drawbar has to swing to reach the ball of a car at `car`. */
function reachOf(entity, car) {
  const ball = ballOf(car, car.back);
  const tip = entity.state;
  return Math.hypot(ball.x - tip.x, ball.z - tip.z);
}

/** Hitches `entity` to the car. */
function take(set, entity, car) {
  entity.status = 'hitched';
  entity.link = 0;
  entity.since = 0;
  entity.home = false;
  entity.glide = null;
  entity.swing = clamp(reachOf(entity, car) / SWING_PACE, SWING_LEAST, 2.6);
  set.towing = entity;
  set.outOfBay = false;
  set.events.push({ type: 'hitched', entity });
}

/** Lets `entity` go where it stands (its state is where it last hung), at a bay's own place or not. */
function leave(set, entity, atBay = false) {
  entity.status = 'standing';
  entity.since = 0;
  entity.link = 0;
  // The car is in its ring as it lets it go: it has to drive out before it takes it again.
  entity.free = false;
  set.letting = false;
  // Left within reach of its own bay, it is at home there, and no fresh one comes.
  const { bay } = entity.spec;
  entity.home = atBay && Math.hypot(entity.state.x - bay.x, entity.state.z - bay.z) < BAY_REACH;
  entity.state.ready = true;
  if (set.towing === entity) set.towing = null;
  set.events.push({ type: 'left', entity });
}

/** Lets the car's trailer go where it hangs at once: for a move it can't take it on. */
export function release(set) {
  if (set.towing) leave(set, set.towing);
}

/**
 * Asks for the car's trailer to be let go: the car is eased down to a crawl, and it is left where it
 * stands then. True if there is one on the ball to let go.
 */
export function letGo(set) {
  if (!set.towing || set.towing.link < 1) return false;
  set.letting = true;
  return true;
}

/** Starts a delivery: the trailer unhitches and glides into the next free place at the delivery. */
function deliver(set, entity) {
  const { spec } = entity;
  const used = set.entities.filter(other => other.spec === spec && other.delivered).length;
  const slot = spec.delivery.slots[Math.min(used, spec.delivery.slots.length - 1)];
  entity.status = 'delivered';
  entity.delivered = true;
  entity.since = 0;
  entity.link = 1;
  entity.glide = { from: { ...entity.state }, to: slot, time: 0 };
  entity.slot = used;
  set.towing = null;
  set.letting = false;
  set.events.push({ type: 'delivered', entity });
}

/**
 * Whether the car, `distance` from the middle of `ring` (whatever stands for it), is as near as it
 * comes: at the middle, stopped, or no nearer than last step. `last` keeps what it was then.
 */
export function nearest(last, ring, distance, speed) {
  const closing = last.ring === ring && distance < last.distance - 1e-4;
  Object.assign(last, { ring, distance });
  return !closing || distance < MIDDLE || Math.abs(speed) < STILL;
}

/** Whether the car's middle is in the ring at `stop` and goes slowly enough, whichever way it faces. */
function arrived(car, stop, radius) {
  return Math.hypot(car.x - stop.x, car.z - stop.z) < radius && Math.abs(car.speed) < DELIVERY_SPEED;
}

/**
 * Whether `entity` is for its place just now: it has one, and carries what that wants if it wants
 * a load (see core/cargo.js).
 */
export function bound(entity) {
  const { delivery, cargo } = entity.spec;
  return Boolean(delivery) && (!cargo || entity.load?.kind === cargo);
}

/** Where the car's middle goes for a trailer from the bay `id` to be delivered: the ring for the next one from there to be left. */
export function stopOf(set, id) {
  const { stops } = specOf(set, id).delivery;
  const used = set.entities.filter(entity => entity.spec.id === id && entity.delivered).length;
  return stops[Math.min(used, stops.length - 1)];
}

/** The most speed allowed `distance` from the middle of a ring of `radius`, for the car to be eased down into it. */
const allowed = (distance, radius) => EASE_LEAST + 0.9 * Math.max(0, distance - radius);

/**
 * Moves everything on `dt` seconds with the car at `car` ({ x, z, heading, speed, back }: where it
 * is, and how far behind its middle its tow ball is). `active` is false while the car isn't being
 * driven, and `lorry` for the one vehicle that has a trailer of its own and can't hitch one.
 * `eased` is false where the car is eased into the rings by stops.js, as in the game. What happened
 * is in `set.events`, cleared at the start of each step.
 */
export function stepTrailers(set, dt, car, { active = true, lorry = false, eased = true } = {}) {
  set.events.length = 0;
  set.clock += dt;
  set.cap = Infinity;
  set.cue = null;
  set.mark = null;

  for (const entity of set.entities) {
    entity.since += dt;
    // A delivered trailer glides to its place, easing in and out.
    if (entity.glide) {
      const { from, to } = entity.glide;
      entity.glide.time += dt;
      const t = smoothstep(entity.glide.time, 0, GLIDE);
      entity.state.x = lerp(from.x, to.x, t);
      entity.state.z = lerp(from.z, to.z, t);
      entity.state.heading = from.heading + angleDelta(from.heading, to.heading) * t;
      if (t >= 1) entity.glide = null;
    }
    // A trailer just left is free to be hitched again once the car has driven out of its ring.
    if (!entity.free && entity.status === 'standing') {
      const centre = ringAt(entity.state, car.back);
      entity.free = Math.hypot(car.x - centre.x, car.z - centre.z) > CLEAR;
    }
  }

  // Fresh trailers for empty bays, once the car is a long way off.
  for (const spec of set.specs) {
    const empty = !set.entities.some(entity => entity.spec === spec && entity.status === 'standing' && entity.home);
    const spare = set.entities.find(entity => entity.spec === spec && entity.status === 'unused');
    if (empty && spare && Math.hypot(car.x - spec.bay.x, car.z - spec.bay.z) > REFILL) {
      Object.assign(spare, { status: 'standing', home: true, since: 0, link: 0, free: true });
      Object.assign(spare.state, { x: spec.bay.x, z: spec.bay.z, heading: spec.bay.heading, ready: true });
    }
  }

  const towing = set.towing;
  if (towing) {
    towing.link = clamp(towing.link + dt / towing.swing, 0, 1);
    const stop = bound(towing) ? stopOf(set, towing.spec.id) : null;
    if (stop) set.mark = { entity: towing, x: stop.x, z: stop.z, radius: DELIVERY_RING };
    // Delivered: into the ring of its own place, slowly enough.
    if (active && towing.link >= 1) {
      // Asked to let it go: down to a crawl, and it stays where it is.
      if (set.letting) {
        if (Math.abs(car.speed) <= LET_GO_SPEED + 0.05) leave(set, towing, true);
        else set.cap = LET_GO_SPEED;
        return set;
      }
      const distance = stop ? Math.hypot(car.x - stop.x, car.z - stop.z) : Infinity;
      if (stop && nearest(set.near, stop, distance, car.speed) && arrived(car, stop, DELIVERY_RING)) {
        deliver(set, towing);
        return set;
      }
      if (eased && distance < EASE_REACH + DELIVERY_RING) set.cap = Math.min(set.cap, allowed(distance, DELIVERY_RING));
      // Stopped in any bay it has driven into since it was hitched, it is left there.
      const bay = set.specs.find(other => Math.hypot(car.x - other.bay.x, car.z - other.bay.z) < BAY_REACH);
      if (!bay) set.outOfBay = true;
      const still = Math.abs(car.speed) < 0.3 && bay && set.outOfBay;
      set.stopped = still ? set.stopped + dt : 0;
      if (set.stopped > BAY_WAIT) {
        set.stopped = 0;
        leave(set, towing, true);
      }
    } else set.stopped = 0;
    return set;
  }
  set.stopped = 0;
  if (lorry || !active) return set;

  // The nearest trailer that stands, within sight.
  let best = null;
  for (const entity of standing(set)) {
    if (!entity.free) continue;
    const distance = Math.hypot(car.x - entity.state.x, car.z - entity.state.z);
    if (distance < SEEN && (!best || distance < best.distance)) best = { entity, distance };
  }
  if (!best) return set;
  const { entity } = best;
  const centre = ringAt(entity.state, car.back);
  const distance = Math.hypot(car.x - centre.x, car.z - centre.z);
  set.cue = {
    entity,
    x: centre.x,
    z: centre.z,
    radius: RING,
    strength: 1 - smoothstep(best.distance, SEEN - 8, SEEN),
  };
  // Heading roughly its way, the car comes down to a gentle pace as it nears the ring.
  const alike = Math.abs(angleDelta(car.heading, entity.state.heading)) < FACING * 1.4;
  if (eased && alike && distance < EASE_REACH + RING) set.cap = allowed(distance, RING);
  if (nearest(set.near, entity, distance, car.speed) && inRing(entity, car)) take(set, entity, car);
  return set;
}

/**
 * A tap on `entity` with the car at `car`. A trailer that stands is hitched if the car is within
 * reach and roughly ahead of it, facing its way; the car's own trailer is let go (see `letGo`).
 */
export function tapTrailer(set, entity, car, { lorry = false } = {}) {
  if (set.towing === entity) {
    letGo(set);
    return true;
  }
  if (set.towing || lorry || entity.status !== 'standing') return false;
  const { state } = entity;
  const f = facing(state.heading);
  const ahead = (car.x - state.x) * f.x + (car.z - state.z) * f.z > 0;
  const near = Math.hypot(car.x - state.x, car.z - state.z) < TAP_REACH;
  if (!near || !ahead || Math.abs(angleDelta(car.heading, state.heading)) > FACING * 1.4) return false;
  take(set, entity, car);
  return true;
}

/** The circles round a trailer that stands, for the car to bump into: down its length from its drawbar's tip. */
export function circlesOf(entity, along, radius, out = []) {
  const { x, z, heading } = entity.state;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  along.forEach((d, i) => {
    out[i] ??= { x: 0, z: 0, radius };
    out[i].x = x + sin * d;
    out[i].z = z + cos * d;
    out[i].radius = radius;
  });
  return out;
}

/**
 * Whether a trailer of `shape` ({ along, radius }: circles down its length from its hitch point)
 * hung straight behind a car at `pose` ({ x, z, heading }), its tow ball `back` metres behind the
 * car's middle, is clear: out of anything in `solid` (an obstacle index) and out of water deeper
 * than `deep` says.
 */
export function clearBehind(pose, back, shape, { solid, wet }) {
  const f = facing(pose.heading);
  const hx = pose.x - f.x * back;
  const hz = pose.z - f.z * back;
  for (const d of shape.along) {
    const x = hx - f.x * d;
    const z = hz - f.z * d;
    if (wet(x, z)) return false;
    for (const obstacle of solid.near(x, z, shape.radius + 2)) {
      if (obstacle.climb !== undefined) continue;
      if (penetration(x, z, shape.radius, obstacle)) return false;
    }
  }
  return true;
}

/**
 * The car's driving made a little heavier by what it pulls: the same car, gathering speed and
 * climbing a touch more slowly and braking a little less, never so much that it can't keep its
 * cruising speed on the level.
 */
export function loaded(handling) {
  return {
    ...handling,
    power: handling.power * 0.82,
    pull: handling.pull * 0.9,
    brakes: handling.brakes * 0.92,
  };
}

/**
 * Eases the car's speed down towards `cap`, as a driver lifting off: at most 4 m/s² and never
 * below the cap. Moves `velocity` ({ vx, vz, speed }) in step.
 */
export function easeDown(velocity, cap, dt) {
  if (!(Math.abs(velocity.speed) > cap)) return;
  const slower = Math.max(cap, Math.abs(velocity.speed) - 4 * dt);
  const scale = slower / Math.abs(velocity.speed);
  velocity.speed *= scale;
  velocity.vx *= scale;
  velocity.vz *= scale;
}
