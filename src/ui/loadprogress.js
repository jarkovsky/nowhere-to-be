// Where the car on the title screen is along its trail while the game is being built. The build has
// stages that take about the same share of the time on every device, so the car's place follows the
// shares of the stages finished, and while a stage is being built it is sent gliding towards that
// stage's end over the time it is expected to take (the page's own script is blocked while a stage
// runs, so the glide has to be handed to the browser ahead of it, as a CSS transition).

/** How far short of the end of its stage the car is sent while the stage is built, as a share of the stage. */
const HOLD_BACK = 0.06;
/** How long the car takes over the last stretch, when everything is built. */
const ARRIVAL_MS = 450;
/** The slowest and the quickest a device is taken to be, against the weights. */
const SLOWEST = 14;
const QUICKEST = 0.35;

/**
 * `stages` is a list of `{ name, weight }`, in the order they are built; a weight is roughly how
 * long the stage takes, in any unit. Every call that tells the progress what has happened is
 * given the time, in milliseconds, so the timing can be tested.
 */
export function createProgress(stages) {
  const total = stages.reduce((sum, stage) => sum + stage.weight, 0);
  /** The share of the trail the car is at when stage `i` is finished. */
  let sum = 0;
  const ends = stages.map(stage => (sum += stage.weight) / total);
  let finished = 0;
  /** When the first stage was finished: the stages after it are the ones that are timed. */
  let began = null;
  /** How long a unit of weight is taking on this device, found from the stages built so far. */
  let scale = 1;
  /** The glide the car is on now: from `from` to `to`, started at `since`, taking `duration`. */
  let glide = { from: 0, to: 0, since: 0, duration: 1 };

  const endOf = count => (count === 0 ? 0 : ends[count - 1]);

  /** Where the car is at `now`, a share of the trail from 0 to 1. */
  function position(now) {
    const { from, to, since, duration } = glide;
    const along = Math.min(1, Math.max(0, (now - since) / duration));
    return from + (to - from) * along;
  }

  /** Sends the car on towards the end of the stage that is being built (or all the way, once none is left). */
  function plan(now) {
    const here = position(now);
    if (finished >= stages.length) {
      glide = { from: here, to: 1, since: now, duration: ARRIVAL_MS };
      return { target: 1, duration: ARRIVAL_MS };
    }
    const span = ends[finished] - endOf(finished);
    const expected = stages[finished].weight * scale;
    // Never back, and never so far on that the end of the stage is passed before it is built.
    const target = Math.max(here, ends[finished] - span * HOLD_BACK);
    // The pace the stage is expected to go at, so a car that is behind catches up smoothly.
    const duration = Math.max(1, ((target - here) / span) * expected);
    glide = { from: here, to: target, since: now, duration };
    return { target, duration };
  }

  return {
    stages,
    position,
    /** The time the first stage is expected to take, in milliseconds. */
    expectedNext: () => (finished < stages.length ? stages[finished].weight * scale : 0),
    /** Called as the build starts: the glide for the first stage. */
    start(now) {
      return plan(now);
    },
    /** Called as stage `name` (and any before it) is finished: the glide for the next. */
    done(name, now) {
      const index = stages.findIndex(stage => stage.name === name);
      if (index < finished) return plan(now);
      finished = index + 1;
      // The first stage is the files arriving, which depends on the network and not the device.
      if (began === null) began = now;
      else {
        const weight = stages.slice(1, finished).reduce((sum, stage) => sum + stage.weight, 0);
        scale = Math.min(SLOWEST, Math.max(QUICKEST, (now - began) / weight));
      }
      return plan(now);
    },
    /** Called as the build ends, whichever stages were left: the glide to the end. */
    finish(now) {
      finished = stages.length;
      return plan(now);
    },
    /** The share of the trail at the end of each stage. */
    ends: () => [...ends],
  };
}
