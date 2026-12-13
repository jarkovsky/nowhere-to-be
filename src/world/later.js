// The places far from where the game starts, built once it is under way rather than before it can be
// played: the landmarks of the far lands and the lands' own scenery. Each waits with where it lies
// and how near the camera may come before it must be there, and they are built one at a time while the page has nothing
// else to do, the nearest to the car first; any the camera comes near is built at once, and all of
// them before the car is taken anywhere by the map.

/**
 * A place whose nearest edge lies further than this from where the game starts, the start or the
 * camp, is built once the game is under way: it lies deep in the haze from there, if it can be seen
 * at all.
 */
export const FAR = 850;

/** And it is built by the time the camera comes this near it, or as near as it can be seen from, if that is nearer. */
export const NEAR = 700;

/**
 * A list of places waiting to be built. Each is `{ name, x, z, radius, near, build }` (and an `outside(x, z)` for one that isn't round): the circle it
 * lies in, how near the camera may come to it before it must be there, and `build()`, which builds
 * it and gives back what it built, `{ root, obstacles }`: the group it is in and the obstacles it
 * added (if any). Each is handed to `built(root, obstacles)` as it is built.
 */
export function createLater(built = () => {}) {
  const waiting = [];
  /** How far a place's circle lies from (x, z): 0 or less inside it. */
  // A place that isn't round, such as the long forest, says how far a point is from its edge by `outside(x, z)`.
  const distance = (place, x, z) => place.outside?.(x, z) ?? Math.hypot(place.x - x, place.z - z) - place.radius;

  function build(place) {
    waiting.splice(waiting.indexOf(place), 1);
    const { root = null, obstacles = [] } = place.build() ?? {};
    built(root, obstacles);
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
      build(waiting.reduce((best, place) => (distance(place, x, z) < distance(best, x, z) ? place : best)));
      return true;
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
