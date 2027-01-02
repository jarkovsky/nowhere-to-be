// Helping the car to a stop at the places where stopping makes something happen: a trailer's ring,
// a stack of hay, a petrol pump, a workshop, a fire, a base, a ferry's deck. A car driven more or
// less towards one is eased down and drawn gently in over the last metres, by its own steering and
// speed, so that a driver who only roughly aims still gets there. It is only help: steering clearly
// away, reversing or pressing the pedal again calls it off, and the place then leaves the car alone
// until it has been away from it. Held somewhere until its nose is against a wall, the car is backed
// out for a driver who has no way of doing it on cruise. Pure logic, independent of rendering;
// world/stops.js gathers the places.
//
// A place is { id, x, z, radius }: where the middle of the car is to go, and how far from there still
// counts. A `gentle` one never steers the car: it only slows one whose own way goes through it, over
// the last few metres (see GENTLE). It may have a `heading` the car must roughly face, `creep`, the speed to roll through it at
// rather than stop, and `via`, points to pass on the way (along the quay to a ferry's ramp). One where there
// is something to sit and look at gives how long it `stays`, in seconds, unless the driver steers or drives on.
import { angleDelta, clamp } from './math.js';

/** How far to the side of a place a car may be heading and still be drawn in, in metres. */
export const MISS = 8;
/** How far from a place's heading the car's may be, and how far off to the side of its nose a place may be, in radians. */
export const FACING = 1.15;
const ASIDE = 1.3;
/** How nearly the car must face along a place's `via` as it comes to it, in radians. */
const LINED = 0.6;
/** From how far off a place draws the car in: the slowing it is reckoned with, in m/s², and the least and most, in metres. */
const REACH = { slowing: 2.2, more: 13, least: 22, most: 44 };
/**
 * The same for a `gentle` place, where the driver does all the steering: how far aside of it their
 * own way may go by, how far from its heading, and from how far off the car is slowed. It is called
 * off at the first sign of the driver steering away.
 */
const GENTLE = {
  miss: 3.4,
  facing: 0.6,
  reach: { slowing: 2.6, more: 4, least: 7, most: 15 },
  away: { steer: 0.3, time: 0.35 },
};
/** How hard the car is eased down, in m/s², at the least and most, and how fast it goes round a corner on its way. */
const EASE = { least: 1.2, most: 3.2 };
const CORNER = 4.2;
/** How much the car steers for how far off its nose the way goes, in radians. */
const GAIN = 2.4;
/** How hard and for how long the driver steers away for the help to be called off. */
const AWAY = { steer: 0.55, time: 0.8 };
/** How far past its ring the car must go before a place it was let go from, or that was called off, draws it in again. */
const GONE = 9;
/** How often it looks for a place, how long the car may be stopped by something on the way, and how long it waits where nothing comes of it, in seconds. */
const LOOK = 0.1;
const STUCK = 1.6;
const WAIT = 3;
/** How tightly a car turns, and a long one, in metres. */
const TURN = 6;
const LONG = { size: 6.6, turn: 8.5 };
/** How fast the car backs out from in front of a wall, how much room it then has ahead, and how far it may back, in metres. */
const BACK_SPEED = 2.2;
const ROOM = 11;
const FARTHEST = 15;
/** Backing out of a hall by the way given for it: how fast, how near the point it turns at it turns, and how hard it keeps to the line there. */
const LEAVING = { speed: 3.4, near: 0.3, gain: 2.5 };

const facing = heading => ({ x: -Math.sin(heading), z: -Math.cos(heading) });
const bearing = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** What the driver steers: the keys, or how far the wheel is turned. */
export const steeringOf = input => (input.left ? 1 : 0) - (input.right ? 1 : 0) || (input.steer ?? 0);

export function createStops() {
  return {
    /** The place the car is being drawn in to, or null, the way there as points still to pass, and whether it has got there. */
    place: null,
    route: [],
    arrived: false,
    /** The most speed the car may go at, or Infinity. */
    cap: Infinity,
    ease: EASE.least,
    /** The places that leave the car alone until it has gone away from them, by id. */
    resting: new Map(),
    away: 0,
    stuck: 0,
    waited: 0,
    look: 0,
    /** Whether the forward pedal was down last time. */
    pressed: false,
    /** Backing out: which way it steers and how far is left, and the `way` it takes if it was given one, or null. */
    backing: null,
  };
}

const turnOf = car => (car.size.front + car.size.back > LONG.size ? LONG.turn : TURN);

/** Whether a car at `from` facing `heading` can turn to go through `to` without driving round it. */
function reachable(from, heading, to, turn) {
  const angle = Math.abs(angleDelta(heading, bearing(from, to)));
  return angle < ASIDE && apart(from, to) >= 2 * turn * Math.sin(angle) * 0.9;
}

/** The points of a place's `via` the car has yet to pass, and the place itself. */
function yetToPass(place, car) {
  const f = facing(car.heading);
  const ahead = point => (point.x - car.x) * f.x + (point.z - car.z) * f.z > 1;
  const first = (place.via ?? []).findIndex(ahead);
  return [...(first < 0 ? [] : place.via.slice(first)), place].map(({ x, z }) => ({ x, z }));
}

/**
 * The way from the car to `place` as the points to pass: straight there, or round what stands in
 * the way by one point beside it. Null if there is none. `clear(a, b, half)` is whether a car that
 * wide can go from one point to another; a place's own `via` is taken to lead to it. A `gentle` place
 * steers nothing round anything, so its way is just to it.
 */
export function routeTo(place, car, clear) {
  const rest = yetToPass(place, car);
  if (place.gentle) return rest;
  const turn = turnOf(car);
  const { half } = car.size;
  const [goal] = rest;
  const most = rest.length > 1 ? LINED : FACING - 0.2;
  /** Whether the car comes to the first of them, from `from`, facing the way it should. */
  const faces = from => place.heading === undefined || Math.abs(angleDelta(place.heading, bearing(from, goal))) < most;
  if (faces(car) && reachable(car, car.heading, goal, turn) && clear(car, goal, half)) return rest;
  let best = null;
  for (const out of [5, 7.5, 10]) {
    for (let k = 0; k < 16; k++) {
      const angle = (k * Math.PI) / 8;
      const point = { x: goal.x + Math.sin(angle) * out, z: goal.z + Math.cos(angle) * out };
      const first = bearing(car, point);
      const second = bearing(point, goal);
      const corner = Math.abs(angleDelta(first, second));
      if (corner > 1.4 || !faces(point) || !reachable(car, car.heading, point, turn)) continue;
      const cost = apart(car, point) + out + 5 * (Math.abs(angleDelta(car.heading, first)) + corner);
      if (best && cost >= best.cost) continue;
      if (clear(car, point, half) && clear(point, goal, half)) best = { cost, route: [point, ...rest] };
    }
  }
  return best?.route ?? null;
}

/** How well the car is heading for `place`: smaller is better, or null if it isn't. */
function aimed(place, car) {
  const [to] = yetToPass(place, car);
  const f = facing(car.heading);
  const [dx, dz] = [to.x - car.x, to.z - car.z];
  const distance = Math.hypot(dx, dz);
  const { miss, facing: turned, reach: far } = place.gentle ? GENTLE : { miss: MISS, facing: FACING, reach: REACH };
  const reach = clamp(car.speed ** 2 / (2 * far.slowing) + far.more, far.least, far.most);
  if (distance > reach) return null;
  const along = dx * f.x + dz * f.z;
  const across = Math.abs(dx * f.z - dz * f.x);
  if (along <= 0.5 || across > miss) return null;
  if (place.heading !== undefined && Math.abs(angleDelta(place.heading, car.heading)) > turned) return null;
  return along + 2 * across;
}

/** Leaves the place alone until the car has gone away from it. */
function rest(stops, place, car) {
  if (!place) return;
  // Called off on the way there, it goes on until the car is further away than it was.
  const reach = Math.max(place.radius, car ? apart(car, place) : 0) + GONE;
  stops.resting.set(place.id, { x: place.x, z: place.z, reach });
}

/** Ends the help where it is. */
export function letBe(stops, car = null) {
  rest(stops, stops.place, car);
  Object.assign(stops, { place: null, route: [], arrived: false, cap: Infinity, away: 0, stuck: 0, waited: 0 });
}

/** Forgets everything: the car has been put somewhere else. */
export function clearStops(stops) {
  letBe(stops);
  stops.resting.clear();
  stops.backing = null;
}

/**
 * Whether the way ahead of the car, as far as it needs to drive off, is clear, `clear` being as for
 * routeTo.
 */
export function clearAhead(car, clear) {
  const f = facing(car.heading);
  const far = car.size.front + ROOM;
  return clear(car, { x: car.x + f.x * far, z: car.z + f.z * far }, car.size.half);
}

/**
 * How a car with something in front of it backs out: { steer, left }, which way it steers and how
 * far it goes, for the way ahead to be clear, or for it to be `ready` some other way where it then
 * stands, the shortest there is. Null if there is none.
 */
export function wayOut(car, clear, ready = pose => clearAhead(pose, clear)) {
  const { front, back, half } = car.size;
  const turn = turnOf(car);
  let best = null;
  for (const steer of [0, 1, -1]) {
    let [x, z, heading] = [car.x, car.z, car.heading];
    for (let gone = 1; gone <= FARTHEST; gone++) {
      heading -= steer / turn;
      const f = facing(heading);
      x -= f.x;
      z -= f.z;
      const tail = { x: x - f.x * (back - half * 0.5), z: z - f.z * (back - half * 0.5) };
      if (!clear({ x: x + f.x * (front - half), z: z + f.z * (front - half) }, tail, half)) break;
      if (best && gone >= best.left) break;
      if (gone >= 3 && ready({ ...car, x, z, heading })) best = { steer, left: gone };
    }
  }
  return best;
}

/**
 * Backs the car out if there is something in front of it: called as it is let go from a place it was
 * held at. With a place to go on to from there, `next`, it backs only as far as it must to be drawn in to it.
 * Let go in a hall with one way out, it has that given, `way`: it backs straight to the point `at`, and from there
 * steers `steer` until it faces `heading`.
 */
export function backOut(stops, car, clear, next = null, way = null) {
  if (way) {
    const left = apart(car, way.at) + Math.abs(angleDelta(car.heading, way.heading)) * turnOf(car) * 1.5;
    stops.backing = { steer: way.steer, left, way, turning: false };
    // The pedal that let it go may still be down.
    stops.pressed = true;
    return;
  }
  if (next) {
    const ready = pose => routeTo(next, pose, clear) !== null;
    stops.backing = ready(car) ? null : wayOut(car, clear, ready);
    if (stops.backing || ready(car)) return;
  }
  stops.backing = clearAhead(car, clear) ? null : wayOut(car, clear);
}

/** The driver's input with the car backing out, or left alone once it has. */
function backwards(stops, input, car, dt) {
  const { backing } = stops;
  // On a way given for it, holding the pedal that backs is asking for the same.
  const touched = (input.backward && !backing.way) || input.brake || (input.forward && !stops.pressed);
  stops.away = Math.abs(steeringOf(input)) > AWAY.steer ? stops.away + dt : 0;
  if (touched || stops.away > AWAY.time || !(input.cruise || input.forward)) backing.left = 0;
  if (car.speed < 0) backing.left += car.speed * dt;
  stops.stuck = Math.abs(car.speed) < 0.2 ? stops.stuck + dt : 0;
  if (backing.left <= 0 || stops.stuck > STUCK) {
    Object.assign(stops, { backing: null, stuck: 0, away: 0 });
    return input;
  }
  const { way } = backing;
  let { steer } = backing;
  if (way) {
    // Straight to where it turns, its tail kept on the point, and then round until it faces the way on.
    const f = facing(car.heading);
    const behind = (car.x - way.at.x) * f.x + (car.z - way.at.z) * f.z;
    backing.turning ||= behind < LEAVING.near;
    if (!backing.turning)
      steer = behind < 2 ? 0 : -clamp(angleDelta(car.heading, bearing(way.at, car)) * LEAVING.gain, -1, 1);
    else if (angleDelta(car.heading, way.heading) * -steer <= 0.05) backing.left = 0;
  }
  stops.cap = Math.max(0.6, Math.min(way ? LEAVING.speed : BACK_SPEED, 1.4 * Math.sqrt(backing.left)));
  return { ...input, forward: false, cruise: false, backward: true, left: false, right: false, steer };
}

/**
 * Moves the help on by `dt` seconds and returns the driver's `input` as it changes it. `car` is
 * { x, z, heading, speed, size: { front, back, half } }, `places` the places that would have it
 * just now, `clear` as for routeTo, and `passing(car, place)` whether the car is only following a
 * road that goes by the place. The car's speed is to be eased to `stops.cap` as well.
 */
export function guideToStop(stops, input, car, dt, { places, clear, passing = () => false }) {
  stops.cap = Infinity;
  const pressed = input.forward && !stops.pressed;
  if (stops.backing) {
    const out = backwards(stops, input, car, dt);
    stops.pressed = input.forward;
    return out;
  }
  stops.pressed = input.forward;
  for (const [id, spot] of stops.resting) if (apart(car, spot) > spot.reach) stops.resting.delete(id);
  const driving = (input.cruise || input.forward) && !input.backward && !input.brake;

  if (!stops.place) {
    stops.look -= dt;
    if (!driving || car.speed < 0.5 || stops.look > 0) return input;
    stops.look = LOOK;
    const choices = [];
    for (const place of places) {
      const score = stops.resting.has(place.id) ? null : aimed(place, car);
      if (score !== null) choices.push({ place, score });
    }
    choices.sort((a, b) => a.score - b.score);
    for (const { place } of choices) {
      if (passing(car, place)) continue;
      const route = routeTo(place, car, clear);
      if (!route) continue;
      Object.assign(stops, { place, route, arrived: false, away: 0, stuck: 0, waited: 0 });
      const way = route.reduce((sum, point, k) => sum + apart(k ? route[k - 1] : car, point), 0);
      stops.ease = clamp(car.speed ** 2 / (2 * Math.max(1, way - 1)), EASE.least, EASE.most);
      break;
    }
    if (!stops.place) return input;
  }

  // The place as it is now, or none: it has what it wanted, or is gone.
  const place = places.find(other => other.id === stops.place.id);
  if (!place) {
    letBe(stops, car);
    return input;
  }
  if (pressed || car.speed < -0.2) {
    letBe(stops, car);
    return input;
  }
  // The brake is the driver's own, and so is coasting with no pedal down.
  if (!driving) return input;

  const { route } = stops;
  Object.assign(route[route.length - 1], { x: place.x, z: place.z });
  const f = facing(car.heading);
  if (route.length > 1) {
    const [next] = route;
    const ahead = (next.x - car.x) * f.x + (next.z - car.z) * f.z;
    if (apart(car, next) < 1.6 + 0.3 * car.speed || ahead < 0) route.shift();
  }
  const [next] = route;
  const last = route.length === 1;
  const error = angleDelta(car.heading, bearing(car, next));
  const distance = apart(car, place);
  const along = (place.x - car.x) * f.x + (place.z - car.z) * f.z;

  // Steering clearly away calls it off, and has its way at once.
  const own = steeringOf(input);
  const against = place.gentle ? GENTLE.away : AWAY;
  const away = Math.abs(own) > against.steer && (Math.abs(error) < 0.12 || own * error < 0);
  stops.away = Math.max(0, stops.away + (away ? dt : -2 * dt));
  if (stops.away > against.time) {
    letBe(stops, car);
    return input;
  }

  // There: as near as it comes, inside the ring. Past it outside the ring, it has missed.
  if (last && !place.creep && distance < place.radius && along < 0.35) stops.arrived = true;
  if (last && along < -0.3 && !stops.arrived && (distance > place.radius || place.creep)) {
    letBe(stops, car);
    return input;
  }
  if (stops.arrived) {
    stops.cap = 0;
    stops.waited += dt;
    // Where it only stands and looks, turning the wheel is enough to be off again.
    stops.away = place.stays && Math.abs(steeringOf(input)) > AWAY.steer ? stops.away + dt : 0;
    if (stops.waited > (place.stays ?? WAIT) || stops.away > AWAY.time) letBe(stops, car);
    return { ...input, forward: false, cruise: false, left: false, right: false, steer: 0, brake: true };
  }

  // Standing against something on the way, it is let go.
  stops.stuck = car.speed < 0.25 ? stops.stuck + dt : 0;
  if (stops.stuck > STUCK) {
    letBe(stops, car);
    return input;
  }

  const legs = route.reduce((sum, point, k) => sum + (k ? apart(route[k - 1], point) : 0), apart(car, next));
  const left = last && distance < place.radius ? Math.max(0, along) : legs;
  const slowest = place.creep ?? 0.5;
  let cap = Math.sqrt(2 * stops.ease * Math.max(0, left - 0.3) + slowest ** 2);
  // Slower round a corner, and while it still has far to turn.
  if (!last) {
    const corner = Math.abs(angleDelta(bearing(car, next), bearing(next, route[1])));
    if (corner > 0.35) cap = Math.min(cap, Math.sqrt(2 * stops.ease * apart(car, next) + CORNER ** 2));
  }
  if (Math.abs(error) > 0.45) cap = Math.min(cap, Math.max(CORNER, car.speed - 3 * dt));
  stops.cap = cap;
  // Close to the point it is making for, it holds its course rather than swing about.
  const near = clamp(apart(car, next) / 2.5, 0, 1);
  const share = 1 - stops.away / against.time;
  const help = clamp(error * GAIN, -1, 1) * near * share;
  const steer = clamp(place.gentle ? own : help + own * (1 - share), -1, 1);
  const cruiseSpeed = Math.min(input.cruiseSpeed ?? Infinity, Math.max(cap, 0.5));
  // A held pedal is drawn in on cruise, so that it doesn't push against the easing.
  return {
    ...input,
    left: false,
    right: false,
    steer,
    forward: false,
    cruise: true,
    cruiseSpeed: input.forward ? cap : cruiseSpeed,
  };
}
