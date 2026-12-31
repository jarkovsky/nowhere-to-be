// Has a car wait on the road to a far land whose pack isn't here yet (see landpacks.js), so that it never comes
// onto ground that isn't there: it is eased down, as a driver would who sees the road isn't ready, stands still well
// short of the border, and goes on by itself once the land is there. Where the packs come in time, which is long before
// a car does, nobody ever sees it. A land that has been given up is not waited for: its road is closed instead (see
// roadclosed.js). Every land in FAR_LANDS has it, from nothing but its road and its border.

/**
 * How far short of the border the car stands, in metres along the road: between the fences either side of it, so
 * there is no way round, and further than AT_ONCE in arrivals.js, so that a land whose pack comes while the car
 * stands there is still built a little every frame.
 */
export const SHORT = 150;
/** How far short of the border the boards stand that close the road to a land given up: ahead of a car that was waiting for it. */
export const CLOSED = 140;
/** On cruise the car comes up to them no faster than this, in m/s. */
const CREEP = 1.5;
/** How gently it is eased down, in m/s²: from the fastest any car goes on a road, in some 100 metres. */
const EASE = 1.6;
/** Whether the land is there is looked at from this far before where the car would stand, in metres. */
const LOOKED = 240;
/** The ring that says something is on its way shows from this far before it. */
const SHOWN = 75;
/** A land whose mouth is further off than this, in metres, isn't looked at more closely. */
const NEAR = 600;
/** Facing the land less than this, as a share, the car is turning round. */
const FACING = 0.2;

/** `lands` are the far lands, each `{ land, awake, buildable, given, renewable }` (see FarLand in farbuild.js). */
export function createLandWait(lands) {
  /** Those that aren't there: from when one was found missing until all of it is, so the car isn't let go to be held again. */
  const missing = new Set();
  let [cap, shown, standing] = [Infinity, false, false];
  /** How far along its road a car may go, in metres. */
  const end = ({ land, given }) => land.border - (given ? CLOSED : SHORT);

  /** How far along the road to `land` a point is, in metres, or null off it. */
  function along({ road, neck }, x, z) {
    if (!road.isNear(x, z, neck.width)) return null;
    const { s, sample } = road.nearest(x, z);
    return s + (x - sample.x) * sample.dx + (z - sample.z) * sample.dz;
  }

  /** How far `car` still is from where it would stand for `one`, less than 0 past it, or null if it isn't held for it. */
  function leftBefore(one, car) {
    const { land } = one;
    if (one.awake || Math.hypot(car.x - land.mouth.x, car.z - land.mouth.z) > NEAR) {
      missing.delete(one);
      return null;
    }
    if (one.buildable && !missing.has(one)) return null;
    const s = along(land, car.x, car.z);
    const left = s === null ? Infinity : end(one) - s;
    if (left > LOOKED) return null;
    missing.add(one);
    return left;
  }

  return {
    /** The driver's `input` as it goes on to the car: no faster than lets it stop in time, and held once it has. Called every frame. */
    guide(input, car) {
      [cap, shown, standing] = [Infinity, false, false];
      for (const one of lands) {
        const left = leftBefore(one, car);
        if (left === null) continue;
        const { dx, dz } = one.land.road.nearest(car.x, car.z).sample;
        const backing = car.speed < -0.3 || (car.speed < 0.3 && input.backward && !input.forward);
        const facing = -(Math.sin(car.heading) * dx + Math.cos(car.heading) * dz) * (backing ? -1 : 1);
        // Going back the way it came, or turning round to, it is free.
        if (facing < FACING) continue;
        const speed = Math.abs(car.speed);
        if (one.given) {
          // Nothing holds it but the boards across the road, as a fence would.
          const pace = Math.max(CREEP, Math.sqrt(2 * EASE * Math.max(0, left - 6)));
          return input.cruise && pace < speed + 2
            ? { ...input, cruiseSpeed: Math.min(input.cruiseSpeed ?? Infinity, pace) }
            : input;
        }
        cap = Math.sqrt(2 * EASE * Math.max(0, left - 0.5));
        shown = left < SHOWN;
        if (cap < 0.2) {
          standing = speed < 0.5 && one;
          return { ...input, forward: false, backward: false, cruise: false, brake: true };
        }
        if (backing) return speed > cap ? { ...input, backward: false, brake: true } : input;
        if (cap > speed + 2) return input;
        // A held pedal is drawn in on cruise, so that it doesn't push against the easing.
        const pace = input.forward ? cap : Math.min(input.cruiseSpeed ?? Infinity, cap);
        return { ...input, forward: false, cruise: input.forward || input.cruise, cruiseSpeed: pace };
      }
      return input;
    },
    /** The fastest the car may go just now, in m/s. */
    cap: () => cap,
    /** Whether the car stands waiting. */
    holding: () => Boolean(standing),
    /** Whether it stands waiting for a land that only the game as it is published now has: the time to load that. */
    renewable: () => Boolean(standing && standing.renewable),
    /** Whether to show that something is on its way. */
    showing: () => shown,
    /** Whether going on from `from` to `to` would take the car further than it may, whatever it is that takes it there (see stepRide). */
    holds(from, to) {
      for (const one of missing) {
        const s = along(one.land, to.x, to.z);
        if (s !== null && s > end(one) && s > along(one.land, from.x, from.z)) return true;
      }
      return false;
    },
  };
}
