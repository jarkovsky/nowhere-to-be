// Broken-down and old vehicles standing about the map that only the tow truck takes away, on the
// wheel-lift behind it. Pure logic, independent of rendering so it can be unit tested.
//
// Each stands at a spot of its own. Backing the tow truck up to either end of one, its lift comes
// down and out as it nears, and once the lift is under that end's wheels the truck is held still
// while they are taken up. Driving past close by its nose or its tail does it too: the rope from
// the boom hooks on and winds that end in to the lift along the way the truck went, as a car on a
// tow truck's rope does (see core/towhome.js). Up on the lift it rolls along on its other two
// wheels, turning after the truck as a trailer does (see core/trailer.js), swinging clear of what
// its sides would go into, and holding the truck back rather than be backed into anything.
//
// A bus, a lorry or a tractor is taken up only by its front wheels, the lift sliding out further
// for the long nose of a bus or a lorry so it never swings into the truck's back, and the truck
// goes a little slower with something that heavy on. It is taken to a workshop with room for it.
//
// Asked to (a tap, its button or a key), the truck eases down and the lift sets it down where it
// stands. Stopped in the ring at the nearest workshop, the lift sets it down there and it is
// mended: its bonnet shuts, it toots and drives off by itself. A wreck is set down in the ring at
// the scrapyard, by the stack. A few minutes after either, another stands at a spot out of sight.
// Nothing is counted.
import { angleDelta, clamp, smoothstep } from './math.js';
import {
  createRoute,
  createFollower,
  startRoute,
  addCrumb,
  layCrumbs,
  leaderAlong,
  poseAt,
  stepFollower,
  SPACING,
} from './follow.js';
import { createTrailerState, stepTrailer, swingClear } from './trailer.js';

/** How near the lift's cradle comes to an end's axle, along the car and across it, for the lift to take it up as the truck backs. */
export const LIFT_ALONG = 1.3;
export const LIFT_ACROSS = 0.75;
/** The most the truck may be turned from straight in line with the car, in radians, for either. */
export const LINE = 0.55;
/** How near the boom's hook passes an end for the rope to hook on as the truck drives by, and the fastest it may be going. */
export const HOOK_REACH = 7;
export const HOOK_SPEED = 12.5;
/** How far off, backing towards an end in line with it, the lift begins to come down and out. */
const READY = 9;
/** The pace the truck is eased down to as it backs the last little way to a car's wheels. */
const BACK_LEAST = 0.9;
/** How far from the middle of a workshop's ring, or the scrapyard's, the truck stops to set a car down there, how slowly, and for how long. */
export const RING = 5.5;
const RING_SPEED = 2;
const RING_TIME = 0.6;
/** How far from a ring the truck begins to be eased down into it, and the least it is eased to. */
const EASE_REACH = 9;
const EASE_LEAST = 1.5;
/** How slowly the truck must go for the lift to set a car down where it stands when asked. */
export const LET_GO_SPEED = 0.8;
/** How long the lift takes to come down and out (or fold away), and to take a car up (or set it down), in seconds. */
const DEPLOY = 1.4;
const RAISE = 1.8;
/** How fast the rope winds a car in, faster than the truck goes, and how near its wheels come before the lift has them. */
const REEL = 1.8;
/** How fast the truck is eased to while the rope winds a car in. */
const WIND_SPEED = 3;
const SEATED = 0.5;
/** How slowly the truck must be going for it to be held still while the lift works. */
const STILL = 0.4;
/** How far the truck must go from a car it has set down before it can take it up again. */
const REARM = 10;
/** How long a mended car takes to shut its bonnet, when it toots, and how far off the truck must be before it drives away. */
const SHUT = 1.6;
const TOOT = 2.2;
const ROOM = 11;
/** How fast a mended car drives off, how fast it gathers speed and brakes, and how far away it is gone. */
const LEAVE = 5;
const GATHER = 1.2;
const BRAKE = 4;
const GONE = 220;
/** How far off the truck must be for a car left lying somewhere, or a wreck at the scrapyard, to be taken away. */
const TAKEN = 400;
const CLEARED = 200;
/** How long after one is taken away the next stands at its spot, in seconds, and how long to wait to try again if none is out of sight. */
export const BETWEEN = [60, 120];
const RETRY = 30;
/** A truck that moves further than this in one step has been put somewhere else. */
const JUMP = 8;
/** The most speed the truck is eased to with a bus, a lorry or a tractor on its lift, in m/s. */
export const HEAVY_PACE = 9;
/** How fast the lift's slide goes further out or back in for a vehicle with a longer nose, in metres a second. */
const SLIDE = 0.8;

export const facing = heading => ({ x: -Math.sin(heading), z: -Math.cos(heading) });
const behind = (truck, distance) => ({
  x: truck.x + Math.sin(truck.heading) * distance,
  z: truck.z + Math.cos(truck.heading) * distance,
});

/**
 * The vehicles: `specs` lists them by their spots ({ id, kind, x, z, heading, size, bonnet }), where
 * `kind` is 'mend' for one to be taken to a workshop and 'scrap' for a wreck to go to the scrapyard,
 * and `size` is { front, back, frontAxle, backAxle, half }: how far its nose and its tail, and its
 * front and back axles, are ahead of and behind its middle, and how far its sides are from it.
 * `bonnet` is set for one that stands with its bonnet up. `size.reach` is how much further out the
 * lift slides for it, for a long nose (0 when left out), and `heavy` is set for a bus, a lorry or a
 * tractor: taken up by its front wheels only, the truck eased to `HEAVY_PACE` while it is on and
 * taken only to a workshop that is `big`. At first `standing` of them stand at their spots, chosen
 * with `random`, and the rest are away. One without a `size` is still to be made, and is away until it is
 * (see cameIn).
 */
export function createJobs(specs, { random = Math.random, standing = specs.length } = {}) {
  const order = specs.map((spec, index) => ({ index, key: random() })).sort((a, b) => a.key - b.key);
  const chosen = new Set(order.slice(0, standing).map(entry => entry.index));
  const jobs = specs.map((spec, index) => ({
    id: spec.id,
    spec,
    kind: spec.kind,
    size: spec.size ?? null,
    status: spec.size && chosen.has(index) ? 'standing' : 'away',
    /** Whether it is to stand at its spot as soon as it has come and nobody would see it appear there. */
    due: !spec.size && chosen.has(index),
    x: spec.x,
    z: spec.z,
    heading: spec.heading,
    speed: 0,
    /** Which end is on the lift: 1 its front, -1 its back. */
    end: 1,
    /** Where the end on the lift is, and which way the car faces from it, as a trailer's hitch; and how far that end still has to come to the cradle. */
    hitch: createTrailerState(),
    offset: { x: 0, z: 0 },
    route: createRoute(256),
    follower: createFollower(),
    /** How far its bonnet is up, 1 to 0. */
    bonnet: spec.bonnet ? 1 : 0,
    /** Whether it can be taken up: not until the truck has gone a little way from where it set it down. */
    free: true,
    /** Seconds in its present state, and where it was set down, if at a workshop or the scrapyard. */
    time: 0,
    delivered: null,
    /** The way it drives off once mended: a path, and how far along it it is. */
    away: null,
    d: 0,
  }));
  return {
    jobs,
    /** The one on the lift, being wound in, taken up or set down, or null. */
    busy: null,
    /** The wheel-lift: how far it is down and out (0 folded, 1 out), and up (0 down, 1 carrying), and how much further its slide is out. */
    deploy: 0,
    raise: 0,
    reach: 0,
    /** Whether the truck is held still while the lift takes a car up or sets it down, and the most speed it is eased to. */
    held: false,
    cap: Infinity,
    /** Whether the car on the lift is to be set down as soon as the truck is down to a crawl. */
    letting: false,
    /** The ring a car on the lift is to be taken to: { x, z, heading, scrap }, or null. */
    bay: null,
    ringed: 0,
    /** The rope from the boom while a car is wound in: where it is tied on the car. */
    rope: { shown: false, end: { x: 0, z: 0 }, length: 0 },
    /** What happened this step, for sounds: 'hook', 'up', 'down', 'toot'. */
    events: [],
    /** Seconds until the next one stands somewhere, once one has been taken away; Infinity while none is due. */
    timer: Infinity,
    /** The spot the last one was taken from, which the next is not put at. */
    last: null,
    /** Where the truck was last step, to tell when it has been put somewhere else. */
    was: null,
  };
}

/** One that was still to be made has been, and is this big. `unseen` if nobody is looking yet: it stands there at once if it is to. */
export function cameIn(job, size, unseen = false) {
  job.size = size;
  if (job.due && unseen) Object.assign(job, { due: false, status: 'standing' });
}

/** Where `job`'s end `e` (1 front, -1 back) is: its axle, its tip, and the heading of a trailer that end leads. */
export function endOf(job, e) {
  const f = facing(job.heading);
  const reach = e > 0 ? job.size.frontAxle : job.size.backAxle;
  const tip = e > 0 ? job.size.front : job.size.back;
  return {
    axle: { x: job.x + f.x * e * reach, z: job.z + f.z * e * reach },
    tip: { x: job.x + f.x * e * tip, z: job.z + f.z * e * tip },
    heading: e > 0 ? job.heading : job.heading + Math.PI,
    reach,
  };
}

const wheelbase = job => job.size.frontAxle + job.size.backAxle;
/** The ends of `job` the lift takes up: only the front of a bus, a lorry or a tractor. */
const endsOf = job => (job.spec.heavy ? [1] : [1, -1]);
/** How far behind the truck's middle the lift takes up `job`'s wheels, `cradle` being how far it does for a car. */
const cradleFor = (job, cradle) => cradle + (job.size.reach ?? 0);

/**
 * The circles down a car on the lift, as a trailer's sides (see swingClear): how far back from the
 * end on the lift each is, from a little behind it to its far end, and how big.
 */
export function sidesOf(job, e = job.end) {
  const { size } = job;
  const reach = e > 0 ? size.frontAxle : size.backAxle;
  const far = reach + (e > 0 ? size.back : size.front);
  const radius = Math.max(0.8, size.half + 0.05);
  const along = [];
  for (let a = Math.max(1.2, reach - 0.4); a < far - radius * 0.6; a += radius * 1.1) along.push(a);
  along.push(far - radius * 0.9);
  return { along, radius };
}

/** Puts the car where its end on the lift and the way it faces from it say. */
function poseFromHitch(job) {
  const { hitch, end } = job;
  const reach = end > 0 ? job.size.frontAxle : job.size.backAxle;
  job.x = hitch.x + Math.sin(hitch.heading) * reach;
  job.z = hitch.z + Math.cos(hitch.heading) * reach;
  job.heading = end > 0 ? hitch.heading : hitch.heading + Math.PI;
}

/** Whether the car is standing where it can be taken up. */
const waiting = job => job.status === 'standing' && job.free;

/** True for a car standing about for the truck to take: for the map. */
export const standingOut = job => job.status === 'standing';

/** The rope hooks on at end `e`, and starts to wind the car in along the way the truck goes. */
function hookOn(set, job, e, cradle) {
  const end = endOf(job, e);
  const f = facing(end.heading);
  const base = wheelbase(job);
  // The middle of its axles, then on out of the end, and curving round to the lift.
  const mid = { x: end.axle.x - f.x * base * 0.5, z: end.axle.z - f.z * base * 0.5 };
  const a = end.tip;
  const b = { x: a.x + f.x * 3.5, z: a.z + f.z * 3.5 };
  startRoute(job.route, [
    [mid.x - f.x * base * 0.5, mid.z - f.z * base * 0.5],
    [end.axle.x, end.axle.z],
    [a.x, a.z],
  ]);
  const steps = Math.max(
    1,
    Math.ceil((Math.hypot(b.x - a.x, b.z - a.z) + Math.hypot(cradle.x - b.x, cradle.z - b.z)) / SPACING),
  );
  for (let k = 1; k <= steps; k++) {
    const u = k / steps;
    const [w0, w1, w2] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
    addCrumb(job.route, w0 * a.x + w1 * b.x + w2 * cradle.x, w0 * a.z + w1 * b.z + w2 * cradle.z);
  }
  Object.assign(job.follower, { s: base * 0.5, speed: 0 });
  Object.assign(job, { status: 'winding', end: e, time: 0 });
  Object.assign(set.rope, { shown: true, end: a, length: Math.hypot(cradle.x - a.x, cradle.z - a.z) });
  set.busy = job;
  set.events.push('hook');
}

/** The lift is under end `e`'s wheels: it takes them up once it is all the way out. */
function seat(set, job, e, axle, cradle) {
  const end = endOf(job, e);
  Object.assign(job.hitch, { x: axle.x, z: axle.z, heading: end.heading, ready: true });
  Object.assign(job.offset, { x: axle.x - cradle.x, z: axle.z - cradle.z });
  Object.assign(job, { status: 'lifting', end: e, time: 0, speed: 0 });
  set.rope.shown = false;
  set.busy = job;
}

/** Winding in: along the way the truck went until its end's wheels are over the lift. */
function wind(set, job, truck, cradle, dt) {
  const base = wheelbase(job);
  const along = leaderAlong(job.route, cradle.x, cradle.z);
  const clear = stepFollower(job.follower, job.route, { along, speed: truck.speed }, dt, {
    length: base * 0.5,
    gap: 0,
    least: 0,
    top: REEL + Math.abs(truck.speed),
  });
  const pose = poseAt(job.route, job.follower.s, base, { x: 0, z: 0, heading: 0 });
  const end = job.end;
  const f = facing(pose.heading);
  // The pose is the middle of its axles, facing out of the end being wound in.
  const reach = end > 0 ? job.size.frontAxle : job.size.backAxle;
  const shift = base * 0.5 - reach;
  job.x = pose.x + f.x * shift;
  job.z = pose.z + f.z * shift;
  job.heading = end > 0 ? pose.heading : pose.heading + Math.PI;
  job.speed = job.follower.speed;
  const tip = endOf(job, end).tip;
  set.rope.end = tip;
  set.rope.length = Math.hypot(cradle.x - tip.x, cradle.z - tip.z) + 0.1;
  if (clear > SEATED || set.deploy < 1) return;
  seat(set, job, end, endOf(job, end).axle, cradle);
}

/** On the lift: its end eases onto the cradle, and it turns after the truck and swings clear of what it would go into. */
function carry(job, truck, cradle, dt, { obstacles, level, climb }) {
  const k = Math.exp(-6 * dt);
  job.offset.x *= k;
  job.offset.z *= k;
  stepTrailer(job.hitch, { x: cradle.x + job.offset.x, z: cradle.z + job.offset.z }, truck.heading, wheelbase(job));
  if (obstacles) swingClear(job.hitch, truck.heading, obstacles, level, climb, sidesOf(job));
  poseFromHitch(job);
  job.speed = truck.speed;
}

/** Lets it down where it is at once, the lift folded: for a truck changed for another vehicle, or put somewhere else without it (see bring). */
export function drop(set) {
  const job = set.busy;
  if (job) Object.assign(job, { status: 'standing', free: false, speed: 0, time: 0 });
  Object.assign(set, { busy: null, deploy: 0, raise: 0, held: false, letting: false, bay: null, ringed: 0 });
  set.rope.shown = false;
}

/** The nearest of `bays` to (x, z), or null. */
export function nearestBay(bays, x, z) {
  let best = null;
  let bestDistance = Infinity;
  for (const bay of bays) {
    const d = Math.hypot(bay.x - x, bay.z - z);
    if (d < bestDistance) [best, bestDistance] = [bay, d];
  }
  return best;
}

/** The speed it keeps behind the truck when it is in its way. */
function yieldSpeed(job, truck) {
  const f = facing(job.heading);
  const dx = truck.x - job.x;
  const dz = truck.z - job.z;
  const along = dx * f.x + dz * f.z;
  const aside = Math.abs(dx * f.z - dz * f.x);
  return along > 0 && along < 26 && aside < 3.4 ? Math.max(0, (along - 7) * 0.6) : LEAVE;
}

/** A mended car drives off along its way, and is gone at its end or once far off. */
function leave(job, truck, dt) {
  const target = yieldSpeed(job, truck);
  job.speed += clamp(target - job.speed, -BRAKE * dt, GATHER * dt);
  job.d += job.speed * dt;
  const p = job.away.at(job.d);
  const decay = Math.exp(-1.2 * dt);
  job.off.x *= decay;
  job.off.z *= decay;
  // It turns towards the way ahead only as fast as it moves, as a car does.
  const heading = Math.atan2(-p.dx, -p.dz);
  job.heading += angleDelta(job.heading, heading) * (1 - Math.exp(-0.9 * Math.max(job.speed, 0.4) * dt));
  job.x = p.x + job.off.x;
  job.z = p.z + job.off.z;
  if (job.d >= job.away.length - 0.5 || Math.hypot(truck.x - job.x, truck.z - job.z) > GONE) taken(job);
}

/** It is gone from the map: away until it is wanted again. */
function taken(job) {
  Object.assign(job, { status: 'away', speed: 0, away: null, delivered: null, time: 0 });
}

/**
 * Whether a spot is far from the truck and out of its sight: behind it, or a long way off (as
 * core/rescue.js picks a spot).
 */
function outOfSight(spot, truck, far = 150, distant = 380) {
  const f = facing(truck.heading);
  const dx = spot.x - truck.x;
  const dz = spot.z - truck.z;
  const distance = Math.hypot(dx, dz);
  if (distance < far) return false;
  return distance > distant || (dx * f.x + dz * f.z) / distance < 0.5;
}

/** Puts one that is away at its spot, out of sight of the truck and not where the last one was taken from. True if there was one. */
function standOne(set, truck, random) {
  const choices = set.jobs.filter(
    job => job.size && !job.due && job.status === 'away' && job.spec !== set.last && outOfSight(job.spec, truck),
  );
  if (!choices.length) return false;
  const job = choices[Math.floor(random() * choices.length)];
  Object.assign(job, {
    status: 'standing',
    x: job.spec.x,
    z: job.spec.z,
    heading: job.spec.heading,
    bonnet: job.spec.bonnet ? 1 : 0,
    free: true,
    time: 0,
  });
  return true;
}

/** Counts down to the next one, from when one has been taken away. */
function startTimer(set, random) {
  if (set.timer === Infinity) set.timer = BETWEEN[0] + random() * (BETWEEN[1] - BETWEEN[0]);
}

/**
 * Asks for the car on the lift to be set down where the truck stands: the truck is eased down to a
 * crawl first. True if there is one on it to set down.
 */
export function letDown(set) {
  if (!set.busy || set.busy.status !== 'carried') return false;
  set.letting = true;
  return true;
}

/**
 * Puts `job` straight up on the lift of the truck standing at `truck`, its `end` (1 front, -1 back)
 * on it, as if it had been taken up there. `cradle` is how far behind the truck's middle the lift
 * takes up a wheel.
 */
export function putOnLift(set, job, truck, cradle, end = 1) {
  if (set.busy && set.busy !== job) drop(set);
  const at = behind(truck, cradleFor(job, cradle));
  Object.assign(job.hitch, { x: at.x, z: at.z, heading: truck.heading, ready: true });
  Object.assign(job.offset, { x: 0, z: 0 });
  Object.assign(job, { status: 'carried', end, time: 0, speed: 0, free: true });
  poseFromHitch(job);
  Object.assign(set, {
    busy: job,
    deploy: 1,
    raise: 1,
    reach: job.size.reach ?? 0,
    letting: false,
    ringed: 0,
    was: { x: truck.x, z: truck.z },
  });
  set.rope.shown = false;
}

/**
 * Brings the car on the lift along with a truck that has just been put at `truck` (the map, a jump
 * home), up on the lift straight behind it. One still being wound in or taken up is on the lift
 * when it gets there; one being set down is left where it was.
 */
export function bring(set, truck, cradle) {
  const job = set.busy;
  if (job && job.status !== 'lowering') putOnLift(set, job, truck, cradle, job.end);
}

/**
 * Moves everything on `dt` seconds. `truck` is the car the player drives ({ x, z, heading, speed }),
 * with `cradle` and `hook`, how far behind its middle the wheel-lift takes up a wheel when it is out
 * and the boom's hook hangs: both left out for any vehicle but the tow truck. `free` is false while
 * the truck can't take a car up (a trailer on it, another car on its rope, or carried on the ferry).
 * `workshops` and `scrapyards` are the rings cars are taken to ({ x, z }), `obstacles` an obstacle
 * index with `level` the truck's height and `climb` the tallest rock it rides over, for a car on
 * the lift to swing clear of, and `exit(job, bay)` the way a mended car drives off from where it
 * stands (a path). `active` is false while the truck isn't being driven, and `eased` where it is
 * eased into the rings by stops.js, as in the game.
 */
export function stepJobs(set, dt, truck, options = {}) {
  const {
    cradle: cradleBack,
    hook: hookBack,
    free = true,
    active = true,
    eased = true,
    workshops = [],
    scrapyards = [],
    exit = null,
    random = Math.random,
  } = options;
  set.events.length = 0;
  set.held = false;
  set.cap = Infinity;
  if (dt <= 0) return set;
  const lift = cradleBack !== undefined;
  // Put somewhere else without bringing it along (see bring) or changed for another vehicle, a car on the lift is left where it was.
  const jumped = set.was && Math.hypot(truck.x - set.was.x, truck.z - set.was.z) > JUMP;
  set.was = { x: truck.x, z: truck.z };
  if (set.busy && (jumped || !lift)) drop(set);

  for (const job of set.jobs) {
    job.time += dt;
    if (job.due && job.size && outOfSight(job.spec, truck)) cameIn(job, job.size, true);
    if (job.status === 'standing') {
      job.speed = 0;
      // Set down, it can be taken up again once the truck has gone a little way off.
      if (!job.free) job.free = Math.hypot(truck.x - job.x, truck.z - job.z) > REARM + job.size.front;
      // Left lying somewhere other than its spot, it is taken away once the truck is far off.
      const home = Math.hypot(job.x - job.spec.x, job.z - job.spec.z) < 15;
      if (!home && Math.hypot(truck.x - job.x, truck.z - job.z) > TAKEN) {
        taken(job);
        set.last = job.spec;
        startTimer(set, random);
      }
    } else if (job.status === 'mending') {
      job.bonnet = Math.max(0, job.bonnet - dt / SHUT);
      if (job.time - dt < TOOT && job.time >= TOOT) set.events.push('toot');
      // Once the truck has made room, it drives off.
      const room = Math.hypot(truck.x - job.x, truck.z - job.z) > ROOM;
      if (job.time > TOOT + 0.8 && room && exit) {
        job.away = exit(job, job.delivered);
        job.d = job.away.nearest(job.x, job.z).s;
        const p = job.away.at(job.d);
        job.off = { x: job.x - p.x, z: job.z - p.z };
        Object.assign(job, { status: 'leaving', time: 0, speed: 0 });
      }
    } else if (job.status === 'leaving') {
      leave(job, truck, dt);
      if (job.status === 'away') startTimer(set, random);
    } else if (job.status === 'scrapped') {
      if (Math.hypot(truck.x - job.x, truck.z - job.z) > CLEARED) {
        taken(job);
        startTimer(set, random);
      }
    }
  }

  // Another stands at a spot out of sight a while after one is taken away.
  if (set.timer !== Infinity) {
    set.timer -= dt;
    if (set.timer <= 0) set.timer = standOne(set, truck, random) ? Infinity : RETRY;
  }

  const hook = lift ? behind(truck, hookBack ?? cradleBack) : null;
  const job = set.busy;
  const cradle = lift && job ? behind(truck, cradleFor(job, cradleBack)) : null;
  let ready = false;
  /** How much further the lift's slide is to be out: for the car on it, or the one it comes out for. */
  let reach = job ? (job.size.reach ?? 0) : set.reach;

  if (job && active) {
    switch (job.status) {
      case 'winding':
        set.cap = WIND_SPEED;
        if (!layCrumbs(job.route, cradle.x, cradle.z, truck.speed)) drop(set);
        else wind(set, job, truck, cradle, dt);
        break;
      case 'lifting': {
        // The truck is eased to a stop and stands while the lift comes out under the wheels and takes them up.
        const still = Math.abs(truck.speed) < STILL;
        set.cap = 0;
        set.held = still;
        carry(job, truck, cradle, dt, options);
        if (set.deploy >= 1 && still) set.raise = Math.min(1, set.raise + dt / RAISE);
        if (set.raise >= 1) {
          Object.assign(job, { status: 'carried', time: 0 });
          set.events.push('up');
        }
        break;
      }
      case 'carried': {
        carry(job, truck, cradle, dt, options);
        // A bus, a lorry or a tractor is taken a little slower, and only to a workshop with room for it.
        if (job.spec.heavy) set.cap = HEAVY_PACE;
        const bays = job.kind === 'scrap' ? scrapyards : workshops.filter(bay => !job.spec.heavy || bay.big);
        set.bay = nearestBay(bays, truck.x, truck.z);
        if (set.letting) {
          // Asked to set it down: down to a crawl, and the lift lets it down where it is.
          if (Math.abs(truck.speed) <= LET_GO_SPEED + 0.05) Object.assign(job, { status: 'lowering', time: 0 });
          else set.cap = LET_GO_SPEED;
          break;
        }
        if (!set.bay) break;
        // Into the ring at a workshop or the scrapyard: eased down, and set down once stopped there.
        const distance = Math.hypot(truck.x - set.bay.x, truck.z - set.bay.z);
        if (eased && distance < EASE_REACH + RING)
          set.cap = Math.min(set.cap, EASE_LEAST + 0.9 * Math.max(0, distance - RING));
        set.ringed = distance < RING && Math.abs(truck.speed) < RING_SPEED ? set.ringed + dt : 0;
        if (set.ringed > RING_TIME) {
          Object.assign(job, { status: 'lowering', time: 0, delivered: set.bay });
          set.ringed = 0;
        }
        break;
      }
      case 'lowering': {
        const still = Math.abs(truck.speed) < STILL;
        set.cap = 0;
        set.held = still;
        carry(job, truck, cradle, dt, options);
        if (still) set.raise = Math.max(0, set.raise - dt / RAISE);
        if (set.raise <= 0) {
          const delivered = job.delivered;
          if (!delivered) Object.assign(job, { status: 'standing', free: false });
          else if (delivered.scrap) job.status = 'scrapped';
          else job.status = 'mending';
          Object.assign(job, { time: 0, speed: 0 });
          if (delivered) {
            set.last = job.spec;
            job.free = false;
          }
          Object.assign(set, { busy: null, letting: false, bay: null });
          set.events.push('down');
        }
        break;
      }
      default:
    }
  } else if (!job && lift && active && free) {
    // Backing up to one, in line with it, the lift comes down and out, and takes the wheels up once
    // it is under them; driving past close by an end, the rope hooks on.
    let best = null;
    for (const other of set.jobs) {
      if (!waiting(other)) continue;
      if (Math.hypot(truck.x - other.x, truck.z - other.z) > 30) continue;
      const cradle = behind(truck, cradleFor(other, cradleBack));
      for (const e of endsOf(other)) {
        const end = endOf(other, e);
        const lined = Math.abs(angleDelta(truck.heading, end.heading)) < LINE;
        const out = facing(end.heading);
        const dx = cradle.x - end.axle.x;
        const dz = cradle.z - end.axle.z;
        const along = dx * out.x + dz * out.z;
        const across = Math.abs(dx * out.z - dz * out.x);
        if (lined && truck.speed < 0.5 && along > -LIFT_ALONG && along < READY && across < LIFT_ACROSS * 2) {
          ready = true;
          reach = other.size.reach ?? 0;
          // Backing on, it is eased down to a gentle pace as the lift comes to the wheels.
          set.cap = Math.min(set.cap, BACK_LEAST + 0.6 * Math.max(0, along - LIFT_ALONG));
          if (Math.abs(along) < LIFT_ALONG && across < LIFT_ACROSS)
            best = { job: other, e, axle: end.axle, lift: true, cradle };
        }
        const near = Math.hypot(hook.x - end.tip.x, hook.z - end.tip.z);
        if (!best && truck.speed > 0.3 && truck.speed <= HOOK_SPEED && near < HOOK_REACH) {
          best = { job: other, e, near, cradle };
        }
      }
      if (best?.lift) break;
    }
    if (best?.lift) seat(set, best.job, best.e, best.axle, best.cradle);
    else if (best) hookOn(set, best.job, best.e, best.cradle);
    if (set.busy) reach = set.busy.size.reach ?? 0;
  }
  if (!set.busy) Object.assign(set, { letting: false, bay: null, ringed: 0 });

  // The lift comes out for a car to be taken up and folds away once it is set down.
  const out = Boolean(set.busy) || ready;
  // The slide goes further out, or back in, for a longer nose; folded away it changes at once.
  if (set.deploy <= 0) set.reach = reach;
  else set.reach += clamp(reach - set.reach, -SLIDE * dt, SLIDE * dt);
  set.deploy = clamp(set.deploy + (out ? dt : -dt) / DEPLOY, 0, 1);
  if (!set.busy) set.raise = Math.max(0, set.raise - dt / RAISE);
  return set;
}

/**
 * The driver's `input` as the jobs allow it for the truck at `truck`: held still while the lift
 * works, and over the speed it is eased to, no pedal or cruise that would take it faster, so a
 * held pedal is eased down as cruise is (see easeDown in core/hitch.js).
 */
export function guided(set, input, truck) {
  // Held, or crawling to a stop to be held, the truck is braked.
  if (set.held || (set.cap === 0 && Math.abs(truck.speed) < 1))
    return { ...input, forward: false, backward: false, cruise: false, brake: true };
  if (set.cap === Infinity) return input;
  const cruiseSpeed = Math.min(input.cruiseSpeed ?? Infinity, set.cap);
  if (Math.abs(truck.speed) <= set.cap) return input.cruise ? { ...input, cruiseSpeed } : input;
  return {
    ...input,
    forward: input.forward && truck.speed < 0,
    backward: input.backward && truck.speed > 0,
    cruise: input.cruise && set.cap > 0.5,
    cruiseSpeed,
  };
}

/** How high a car's end on the lift is carried, from 0 on the ground to 1 up, eased in and out. */
export const liftEase = raise => smoothstep(raise, 0, 1);
