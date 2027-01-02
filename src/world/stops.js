// The places in the world that help the car to a stop (see core/stops.js), gathered from what would
// have it just now: the trailers' rings and where they are delivered, the loads' rings, the
// workshops and the scrapyard, the fires, the petrol pumps, the camps in the far lands, the first
// responders' bases and the ferries. Only what is near the car is gathered, and the ground is only looked at when it is
// heading for one.
import { RING as LOAD_RING, roomFor, sources } from '../core/cargo.js';
import { penetration } from '../core/collision.js';
import { toWorld } from '../core/ferry.js';
import { RING as FIRE_RING } from '../core/fires.js';
import { DELIVERY_RING, RING as TRAILER_RING, bound, ringAt, standing, stopOf } from '../core/hitch.js';
import { angleDelta } from '../core/math.js';
import { baseOf, bayNow, reachOf } from '../core/parkup.js';
import { backOut, clearStops, createStops as createHelp, guideToStop, letBe } from '../core/stops.js';
import { RING as WORKSHOP_RING } from '../core/towhome.js';
import { joins, nearestWay } from './arrival.js';
import { headingOf } from './path.js';
import { isDriveable, onDeck, waterDepth } from './terrain.js';

/** No place further from the car than this is gathered, in metres. */
const NEAR = 80;
/** How fast the car rolls through a trailer's ring, and through the one it is delivered in. */
const CREEP = 1.4;
/**
 * A car within this of the middle of a road or track and this nearly along it is following it, and
 * is left alone by a place it goes by further off than this, if the way goes on this far past it.
 */
const FOLLOWING = { side: 3.6, turn: 0.24, by: 1.2, past: 10, about: [-6, 0, 6] };
/** How far apart it looks along a way for it to be clear, and how deep water there may be, in metres. */
const STEP = 0.8;
const DEEP = 0.3;
/**
 * How far in from the end of a ferry's deck the car's back is meant to stop, and how far out from
 * it the car lines up for it: before the quay's kerbs begin, between them, and at the ramp.
 */
const ABOARD = 2.6;
const LINE_UP = [15, 10, 5];
/** Once it has been parked in a base's hall, only a vehicle still this near to its middle is drawn in to it again. */
const INDOORS = 9;

/**
 * Whether the car is only following a road or track that goes by `place`: along it, near its
 * middle, with the way going on past the place.
 */
export function goesBy(car, place) {
  const way = nearestWay(car.x, car.z);
  if (way.distance > FOLLOWING.side) return false;
  const turned = Math.abs(angleDelta(car.heading, headingOf(way.sample.dx, way.sample.dz)));
  // Round a bend it is along the way a little further on or back.
  const off = FOLLOWING.about.map(along => {
    const p = way.path.at(way.s + along);
    const angle = Math.abs(angleDelta(car.heading, headingOf(p.dx, p.dz)));
    return Math.min(angle, Math.PI - angle);
  });
  if (Math.min(...off) > FOLLOWING.turn) return false;
  const there = way.path.nearest(place.x, place.z);
  const side = Math.sign(there.side) * there.distance - Math.sign(way.side) * way.distance;
  if (Math.abs(side) < FOLLOWING.by) return false;
  const onwards = turned < Math.PI / 2;
  const past = onwards ? way.path.length - there.s : there.s;
  return past > FOLLOWING.past || joins(way.path, onwards);
}

/**
 * The places that would have the car now. `sets` holds what there is, each left out where there is
 * none: `trailers` (see core/hitch.js; `back` how far behind the car its tow ball is, `lorry` if it
 * can't hitch one), `cargo` and the `carriers` there are, `jobs` (core/wheellift.js), the `tow`'s
 * workshop bay { x, z }, `fires`, `pumps`, `camps` ({ id, x, z, radius, stays }), `park` with the `vehicle` that is driven, and the
 * ferry's `deck` with how long what the car pulls is (`length`). `coming` is the id of the place
 * it is being drawn in to.
 */
export function placesFor(car, sets) {
  const places = [];
  const add = place => {
    if (Math.abs(place.x - car.x) < NEAR && Math.abs(place.z - car.z) < NEAR) places.push(place);
  };
  const { trailers, cargo, jobs, tow, fires, pumps, camps, park, deck } = sets;
  if (trailers?.towing) {
    const entity = trailers.towing;
    if (entity.link >= 1 && bound(entity) && !trailers.letting) {
      const { x, z } = stopOf(trailers, entity.spec.id);
      add({ id: `delivery ${entity.id}`, x, z, radius: DELIVERY_RING, creep: CREEP, gentle: true });
    }
  } else if (trailers && !sets.lorry) {
    for (const entity of standing(trailers)) {
      if (!entity.free) continue;
      const { x, z } = ringAt(entity.state, sets.back);
      const { heading } = entity.state;
      add({ id: `trailer ${entity.id}`, x, z, heading, radius: TRAILER_RING, creep: CREEP, gentle: true });
    }
  }
  if (cargo && !cargo.transfer && !cargo.unloading && !cargo.wanted) {
    for (const source of sources(cargo)) {
      if (source.blocked || !roomFor(sets.carriers, source.kind)) continue;
      add({ id: `load ${source.id}`, x: source.stop.x, z: source.stop.z, radius: LOAD_RING });
    }
  }
  if (jobs?.bay && jobs.busy?.status === 'carried' && !jobs.letting)
    add({ id: 'job', x: jobs.bay.x, z: jobs.bay.z, radius: WORKSHOP_RING });
  if (tow) add({ id: 'workshop', x: tow.x, z: tow.z, radius: WORKSHOP_RING });
  if (fires?.duty && fires.phase === 'idle') {
    for (const fire of fires.fires) {
      if (fire.status !== 'burning') continue;
      const { x, z } = fire.spec.ring;
      add({ id: `fire ${fire.id}`, x, z, radius: FIRE_RING });
    }
  }
  pumps?.forEach(({ bay, refuel }, index) => {
    if (refuel.phase === 'idle') add({ id: `pump ${index}`, x: bay.x, z: bay.z, radius: bay.halfWidth });
  });
  camps?.forEach(({ id, x, z, radius, stays }) => add({ id: `camp ${id}`, x, z, radius, stays }));
  const base = park ? baseOf(park.bases, sets.vehicle) : null;
  const bay = base && bayNow(park, base);
  // Backed out of the hall, it is on its way and not drawn in again.
  const gone = park?.been && bay !== base && Math.hypot(bay.x - car.x, bay.z - car.z) > INDOORS;
  if (base && !park.parked && park.left !== base && !gone) {
    // One inside is driven into through its door, and so from the one side.
    const way = bay === base ? { id: 'base' } : { id: 'base inside', heading: bay.heading, via: bay.via, onward: true };
    add({ ...way, x: bay.x, z: bay.z, radius: reachOf(bay) });
  }
  // Once the car is aboard, it is only still stopping there.
  if (deck && (!deck.aboard || sets.coming === `ferry ${deck.at}`)) {
    const { hull, end } = deck;
    // Just inside the end it drives in at, unless the ferry has a better place for it.
    const inside = deck.stand ?? Math.max(0, hull.halfLength - ABOARD - car.size.back - (sets.length ?? 0));
    add({
      id: `ferry ${deck.at}`,
      ...toWorld(deck, 0, end * inside),
      heading: deck.heading + (end > 0 ? 0 : Math.PI),
      radius: 2.4,
      via: LINE_UP.map(out => toWorld(deck, 0, end * (hull.halfLength + out))),
    });
  }
  return places;
}

/** The way out of the hall of its base for a vehicle that has just been let go in there, or null. */
const wayFrom = (park, vehicle) => (park?.been && baseOf(park.bases, vehicle)?.inside?.out) || null;

/**
 * The help itself, one for the game: `obstacles` is the index of everything solid that stands
 * still.
 */
export function createStops(obstacles) {
  const help = createHelp();
  let moving = [];
  const body = { x: 0, z: 0, heading: 0, speed: 0, size: null };

  /** Whether a circle of `radius` at (x, z) is on ground a car can stand on, out of everything solid. */
  function free(x, z, radius) {
    if (!isDriveable(x, z) || (waterDepth(x, z) > DEEP && !onDeck(x, z))) return false;
    for (const obstacle of obstacles.near(x, z, radius + 0.5))
      if (obstacle.climb === undefined && penetration(x, z, radius, obstacle)) return false;
    return !moving.some(obstacle => penetration(x, z, radius, obstacle));
  }
  /** Whether a car `half` as wide as this can go from `a` to `b`; where it stands now is not asked. */
  function clear(a, b, half) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(length / STEP);
    for (let k = Math.min(2, steps); k <= steps; k++) {
      const t = k / steps;
      if (!free(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, half + 0.1)) return false;
    }
    return true;
  }
  const poseOf = (state, size) => {
    Object.assign(body, { x: state.x, z: state.z, heading: state.heading, speed: state.speed, size });
    return body;
  };
  let was = null;

  return {
    help,
    /**
     * Moves the help on `dt` seconds and returns the driver's `input` as it changes it, for the
     * car's driving `state`. `size` is the car's { front, back, half }, `solids` what else stands
     * about for it to drive round (circles), `held` whether something holds the car still, and the
     * rest as for placesFor. Let go from a hold with its nose to a wall, the car is backed out,
     * unless it `tows`; let go in front of a place it is to be driven into, it lines up for that.
     */
    guide(input, state, dt, { size, solids = [], held = false, tows = false, ...sets }) {
      const car = poseOf(state, size);
      moving = solids;
      if (held) {
        if (help.place) letBe(help);
        help.cap = Infinity;
        was = { x: state.x, z: state.z };
        return input;
      }
      if (was) {
        const here = Math.hypot(state.x - was.x, state.z - was.z) < 3;
        was = null;
        if (here && !tows && (input.cruise || input.forward)) {
          const next = placesFor(car, sets).find(({ onward }) => onward);
          backOut(help, car, clear, next, wayFrom(sets.park, sets.vehicle));
        }
      }
      // Gathered only when it looks for one, a few times a second, or is on its way.
      const places = help.place || help.look <= dt ? placesFor(car, { ...sets, coming: help.place?.id }) : [];
      return guideToStop(help, input, car, dt, { places, clear, passing: goesBy });
    },
    /** The most speed the car may go at, for easeDown. */
    cap: () => help.cap,
    /** The car has been put somewhere else. */
    clear: () => {
      was = null;
      clearStops(help);
    },
    getState: () => ({
      place: help.place?.id ?? null,
      arrived: help.arrived,
      backing: help.backing !== null,
      resting: [...help.resting.keys()],
    }),
  };
}
