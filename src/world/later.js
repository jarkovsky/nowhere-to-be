// The places far from where the game starts, built once it is under way rather than before it can be
// played: the landmarks of the far lands and the lands' own scenery. Each waits with where it lies
// and how near the camera may come before it must be there, and they are built one at a time in the
// time left over once each frame is drawn, a few milliseconds at a go, the nearest to the car first;
// any the camera comes near is built at once, and all of them before the car is taken anywhere by
// the map.
import { inSlices, runToEnd } from '../core/slices.js';

/**
 * A place whose nearest edge lies further than this from where the game starts, the start or the
 * camp, is built once the game is under way: it lies deep in the haze from there, if it can be seen
 * at all.
 */
export const FAR = 850;

/** And it is built by the time the camera comes this near it, or as near as it can be seen from, if that is nearer. */
export const NEAR = 700;

/**
 * A list of places waiting to be built. Each is `{ name, x, z, radius, near, build }` (and a `beyond(x, z)` for one that isn't round): the circle it
 * lies in, how near the camera may come to it before it must be there, and `build()`, which builds
 * it and gives back what it built, `{ root, obstacles }`: the group it is in and the obstacles it
 * added (if any). Each is handed to `built(root, obstacles)` as it is built. A place may be built in
 * slices instead: then `build()` gives a generator that yields at the seams between its parts and
 * returns what it built (see core/slices.js), and step() builds it a slice at a time.
 */
export function createLater(built = () => {}) {
  const waiting = [];
  /** The place being built a slice at a time, `{ place, slices }`, if any: it is still waiting until it is done. */
  let started = null;
  /** How far a place's circle lies from (x, z): 0 or less inside it. */
  // A place that isn't round, such as the long forest, says how far a point is from its edge by `beyond(x, z)`.
  const distance = (place, x, z) => place.beyond?.(x, z) ?? Math.hypot(place.x - x, place.z - z) - place.radius;
  const nearest = (x, z) =>
    waiting.reduce((best, place) => (distance(place, x, z) < distance(best, x, z) ? place : best));

  function done(place, made) {
    waiting.splice(waiting.indexOf(place), 1);
    if (started?.place === place) started = null;
    const { root = null, obstacles = [] } = made ?? {};
    built(root, obstacles);
  }

  /** Starts building `place`: whole, or its first slice is waiting to be built (see step). */
  function start(place) {
    const made = place.build();
    if (inSlices(made)) started = { place, slices: made };
    else done(place, made);
  }

  /** Builds `place` at once, finishing first whatever was being built a slice at a time. */
  function build(place) {
    if (started) done(started.place, runToEnd(started.slices));
    if (!waiting.includes(place)) return;
    start(place);
    if (started) done(place, runToEnd(started.slices));
  }

  return {
    /** Adds a place to be built later. */
    add(place) {
      waiting.push(place);
    },
    /** How many places are still waiting. */
    count: () => waiting.length,
    /** The names of the places still waiting, nearest to (x, z) first. */
    order(x, z) {
      return [...waiting].sort((a, b) => distance(a, x, z) - distance(b, x, z)).map(place => place.name);
    },
    /** Builds the place nearest to (x, z), if any is still waiting: true if one was. */
    next(x, z) {
      if (!waiting.length) return false;
      build(started?.place ?? nearest(x, z));
      return true;
    },
    /**
     * Builds for about `budget` milliseconds by `clock`: the next slices of the place being built,
     * at least one, or else the place nearest to (x, z), whole or its first slices. A place given
     * whole is built whole however long it takes, so no more than one is started at a time. True
     * while any wait.
     */
    step(x, z, budget, clock = () => performance.now()) {
      const from = clock();
      if (!started && waiting.length) start(nearest(x, z));
      while (started) {
        const { place, slices } = started;
        const slice = slices.next();
        if (slice.done) done(place, slice.value);
        if (clock() - from >= budget) break;
      }
      return waiting.length > 0;
    },
    /** Builds every place still waiting that (x, z) is too near to be without it. */
    near(x, z) {
      for (const place of waiting.filter(place => distance(place, x, z) < place.near)) build(place);
    },
    /** Builds every place still waiting, nearest to (x, z) first. */
    all(x, z) {
      while (this.next(x, z));
    },
  };
}
