// The places far from where the game starts, built once it is under way rather than before it can be
// played: the landmarks of the far lands and the lands' own scenery. Each waits with where it lies
// and how near the camera may come before it must be there, and they are built one at a time in the
// time left over once each frame is drawn, a few milliseconds at a go, the one wanted soonest where the
// car is going first (see arrivals.js); and those near where it is put at once when the map takes it anywhere.
import { inSlices, runToEnd } from '../core/slices.js';

/**
 * A place whose nearest edge lies further than this from where the game starts, the start or the
 * camp, is built once the game is under way: it lies deep in the haze from there, if it can be seen
 * at all.
 */
export const FAR = 850;

/** And it is built by the time the camera comes this near it, or as near as it can be seen from, if that is nearer. */
export const NEAR = 700;

/** How far (x, z) may go, in metres, before the places that wait are all looked at again: what is known of them till then is less by as much. */
const AGAIN = 8;

/**
 * A list of places waiting to be built. Each is `{ name, x, z, radius, near, build }` (and a `beyond(x, z)` for one that isn't round): the circle it
 * lies in, how near the camera may come to it before it must be there, and `build()`, which builds
 * it and gives back what it built, `{ root, obstacles }`: the group it is in and the obstacles it
 * added (if any). Each is handed to `built(root, obstacles, away)` as it is built, `away(x, z)` telling how
 * far (x, z) is from its edge. A place may be built in
 * slices instead: then `build()` gives a generator that yields at the seams between its parts and
 * returns what it built (see core/slices.js), and step() builds it a slice at a time. One that can't be
 * built is left out, and `failed(name, error)` is told.
 */
export function createLater(
  built = () => {},
  failed = (name, error) => {
    throw error;
  },
) {
  const waiting = [];
  /** The place being built a slice at a time, `{ place, slices }`, if any: it is still waiting until it is done. */
  let started = null;
  /** How far a place's circle lies from (x, z): 0 or less inside it. */
  // A place that isn't round, such as the long forest, says how far a point is from its edge by `beyond(x, z)`.
  const distance = (place, x, z) => place.beyond?.(x, z) ?? Math.hypot(place.x - x, place.z - z) - place.radius;
  /**
   * What was found where the places were last looked at from, the car and a point ahead of it: the `place` that must be there
   * soonest, how much `room` it leaves, and how far off the nearest `edge` of any lies.
   */
  let views = [];
  /** The one of them for (x, z), and how far (x, z) has `moved` from it: a frame costs the same however many places wait. */
  function viewFrom(x, z) {
    for (const view of views) {
      view.moved = Math.hypot(view.x - x, view.z - z);
      if (view.moved <= AGAIN) return view;
    }
    const view = { x, z, moved: 0, place: null, room: Infinity, edge: Infinity };
    for (const place of waiting) {
      const far = distance(place, x, z);
      view.edge = Math.min(view.edge, far);
      if (view.place && far - place.near >= view.room) continue;
      Object.assign(view, { place, room: far - place.near });
    }
    views = [view, ...views.slice(0, 1)];
    return view;
  }

  /** `place` waits no longer. */
  function strike(place) {
    waiting.splice(waiting.indexOf(place), 1);
    views = [];
    if (started?.place === place) started = null;
  }

  /** Runs `work()`, which builds `place` or some of it, and gives what it gives, or null if it can't be built. */
  function trying(place, work) {
    try {
      return work();
    } catch (error) {
      strike(place);
      failed(place.name, error);
      return null;
    }
  }

  function done(place, made) {
    strike(place);
    const { root = null, obstacles = [] } = made ?? {};
    built(root, obstacles, (x, z) => distance(place, x, z));
  }

  /** Starts building `place`: whole, or its first slice is waiting to be built (see step). */
  function start(place) {
    const made = trying(place, () => ({ of: place.build() }));
    if (!made) return;
    if (inSlices(made.of)) started = { place, slices: made.of };
    else done(place, made.of);
  }

  /** Finishes the place being built a slice at a time. */
  function finish() {
    const { place, slices } = started;
    const made = trying(place, () => ({ of: runToEnd(slices) }));
    if (made) done(place, made.of);
  }

  /** Builds `place` at once, finishing first whatever was being built a slice at a time. */
  function build(place) {
    if (started) finish();
    if (!waiting.includes(place)) return;
    start(place);
    if (started) finish();
  }

  return {
    /** Adds a place to be built later. */
    add(place) {
      waiting.push(place);
      views = [];
    },
    /** How many places are still waiting. */
    count: () => waiting.length,
    /** The names of the places still waiting, the one that must be there soonest for (x, z) first. */
    order(x, z) {
      const room = place => distance(place, x, z) - place.near;
      return [...waiting].sort((a, b) => room(a) - room(b)).map(place => place.name);
    },
    /** Builds the place that must be there soonest for (x, z), if any is still waiting: true if one was. */
    next(x, z) {
      if (!waiting.length) return false;
      build(started?.place ?? viewFrom(x, z).place);
      return true;
    },
    /**
     * Builds for about `budget` milliseconds by `clock`: the next slices of the place being built,
     * at least one, or else the place that must be there soonest for (x, z), whole or its first slices. A place given
     * whole is built whole however long it takes, so no more than one is started at a time. True
     * while any wait.
     */
    step(x, z, budget, clock = () => performance.now()) {
      const from = clock();
      if (!started && waiting.length) start(viewFrom(x, z).place);
      while (started) {
        const { place, slices } = started;
        const slice = trying(place, () => slices.next());
        if (slice?.done) done(place, slice.value);
        if (clock() - from >= budget) break;
      }
      return waiting.length > 0;
    },
    /** How many metres the camera at (x, z) may still go, at the least, before a place that isn't there must be: less than 0 once one should have been. */
    room(x, z) {
      const { room, moved } = viewFrom(x, z);
      return room - moved;
    },
    /** Builds at once every place still waiting that (x, z) is too near to be without: by its own `near`, or only those nearer than `within`. */
    near(x, z, within = Infinity) {
      const { room, edge, moved } = viewFrom(x, z);
      if (room - moved >= 0 || edge - moved >= within) return;
      for (const place of waiting.filter(place => distance(place, x, z) < Math.min(place.near, within))) build(place);
    },
    /** Builds every place still waiting. */
    all(x, z) {
      while (this.next(x, z));
    },
  };
}
