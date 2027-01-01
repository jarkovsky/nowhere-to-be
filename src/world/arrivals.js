// What becomes of the places far from the start once the game is under way: when each is built (see
// later.js and farbuild.js), and what is still to be done before it is in the picture. What the car
// bumps into is there as soon as a place is built, but to draw it takes its shapes put in short (see
// lettingGoOfShades in build.js), its shaders compiled and all of it sent to the graphics card (see
// sending.js), or its first frame would be a long one. All of that is done in the time left over once each
// frame is drawn, and whatever the car will come to soonest goes first, with more of the frame the
// sooner that is. On a device too slow to have it all done in time, a place is shown all the same before the
// car is upon it: a late frame is better than a wall nobody sees.
import { clamp } from '../core/math.js';
import { runToEnd } from '../core/slices.js';
import { NEAR } from './later.js';
import { SIGHT } from './sight.js';

/** How far ahead, in seconds, the car is taken to go on as it is going, for what is built first. */
const LOOKING_AHEAD = 5;
/** What isn't built, or isn't in the picture yet, is once the camera is this near it, in metres, however long the frame takes. */
export const AT_ONCE = 120;
/** And if the camera has gone further than this since the last frame, it was put somewhere else. */
const PUT = 60;
/** With no more than this many seconds before a frame would be held up for it, a place is given a good part of every frame. */
const PRESSING = 10;
/** The least of a frame that is worth giving to it, in ms: with less than that free, only every few frames are given any, so that the rest are in time. */
const LEAST = 2;
/** One frame in this many is left alone while driving, to see how long they take by themselves. */
const RESTS = 12;
/** How many of the places not in the picture yet are looked at in a frame, to see whether the camera has come near. */
const LOOKS = 40;
/** What is left free of each frame, in ms, for whatever the browser has to do in it. */
const SPARE = 3;

/**
 * On a device that draws a frame in less than half of its time, building ends once this share of it has gone: some slices take
 * several times as long as the rest, and begun any later one would make a long frame of it.
 */
const EASY = 0.6;

/**
 * `sender` is what sends shapes to the graphics card, `letGo(root)` puts a place's shapes in short, a slice
 * at a time, and `compile(root)` resolves once its shaders are compiled. `awake(root)` tells whether a
 * landmark is near or in the picture, or undefined for anything else, `reach(root)` gives what the sender should know
 * of where it is seen from (see sending.js), and `shown()` is called whenever a place has come into the picture.
 */
export function createArrivals({
  later,
  farLands,
  sender,
  letGo,
  compile,
  awake = () => undefined,
  reach = () => ({}),
  shown = () => {},
  clock = () => performance.now(),
}) {
  /**
   * The places that are built but not in the picture yet: { root, away(x, z), far, job, stowed, settled, forgotten }, with
   * how `far` off each was when it was last looked at, and the `job` to be done for it, if any. One that is `stowed` waits
   * for the camera to come near before it is sent to the graphics card: the whole world would fill a
   * good part of a tablet's memory, and most of it is never driven to.
   */
  const hidden = [];
  let turn = 0;
  /** The jobs to be done, a slice at a time, `{ one, slices, done, must }`, and the one being done. */
  const jobs = [];
  let doing = null;
  /** Resolved by each place once its shaders are compiled. */
  const warming = new Set();
  /** Whether what is built is wanted at once, and nobody is looking meanwhile (see hurry). */
  let hurried = false;
  const camera = { x: Infinity, z: 0 };

  /** Has nothing more be done for a place, once it is shown or let go of. */
  function settle(one) {
    one.settled = true;
    hidden.splice(hidden.indexOf(one), 1);
  }

  function show(one) {
    if (one.settled) return;
    settle(one);
    one.root.visible = true;
    shown();
  }

  /** Resolves once `slices` have been gone through, or need not be any more; those that `must` be are in any case. */
  function job(one, slices, must = false) {
    if (one.settled && !must) return Promise.resolve();
    return new Promise(done => {
      one.job = { one, slices, done, must };
      jobs.push(one.job);
    });
  }

  function over(ended) {
    jobs.splice(jobs.indexOf(ended), 1);
    if (doing === ended) doing = null;
    ended.one.job = null;
    ended.done();
  }

  /** The job being done, or else that of the nearest place. */
  const next = () => (doing ??= jobs.reduce((nearest, other) => (other.one.far < nearest.one.far ? other : nearest)));

  /** Goes on with the job of the nearest place, and then the next, for `budget` ms or until `enough()`. */
  function goOn(budget, enough) {
    const from = clock();
    while (jobs.length && clock() - from < budget && !enough()) {
      const at = next();
      let step = null;
      try {
        step = at.slices.next();
      } catch (error) {
        // It is drawn as it is: at worst its first frame takes longer.
        console.error(error);
      }
      if (!step || step.done) over(at);
    }
  }

  /** Shows a place now, whatever is still to be done for it. */
  function uncover(one) {
    const { job: left } = one;
    show(one);
    if (!left) return;
    if (left.must) runToEnd(left.slices);
    over(left);
  }

  /**
   * Looks at some of the places that aren't in the picture, for a camera at (x, z): one it is upon is shown,
   * and one it has come near, or would see, is sent to the graphics card.
   */
  function look({ x, z }, looks = LOOKS) {
    for (let n = Math.min(looks, hidden.length); n > 0; n--) {
      if (turn >= hidden.length) turn = 0;
      const one = hidden[turn];
      one.far = one.away(x, z);
      if (one.far < AT_ONCE && !hurried) {
        uncover(one);
        continue;
      }
      turn++;
      if (one.job && doing && one.job !== doing && one.far < doing.one.far && one.far < NEAR) doing = one.job;
      if (!one.stowed) continue;
      if (one.far > (hurried ? SIGHT : NEAR) && !(awake(one.root) ?? one.far < SIGHT)) continue;
      one.stowed = false;
      job(one, sender.sending(one.root, reach(one.root))).then(() => show(one));
    }
  }

  /** How soon a place that must be there in `room` metres holds up a frame until it is done, at `speed`. */
  const secondsLeft = (room, speed) => (room + NEAR - AT_ONCE) / Math.max(speed, 1);

  /**
   * How much of a frame goes to a place that must be there in `room` metres, given that `spent` ms of it have gone,
   * frames come every `interval` ms and the car does `speed` metres a second.
   */
  function shareOf(room, speed, spent, interval) {
    const quick = pace.spent < interval / 2;
    const free = (quick ? interval * EASY : interval - SPARE) - spent;
    if (secondsLeft(room, speed) < PRESSING) return clamp(free, LEAST * 4, 12);
    return clamp(free, LEAST, room < 0 ? 8 : 4);
  }

  /** How many frames have gone by without building, while driving on a device slow to draw them. */
  let unbuilt = 0;
  /**
   * How far apart frames come, in ms, when nothing is built in them: what is built makes some of them late, and were
   * those counted there would seem to be all the more time for it. So one frame in RESTS is left alone, to see.
   * And how much of a frame has usually been `spent` before anything is built in it: one that has drawn a wide shadow
   * map again too has less room for building, and must not pass for one of a slower device, which gets more.
   */
  const pace = { ms: 1000 / 60, every: 1000 / 60, began: 0, rested: false, frames: 0, spent: 0 };
  /**
   * Called with when each frame `began`, and with how often one is asked for: gives whether it is one of those. Asked
   * for more or less often (see core/frames.js), they will come so from now on, and that needn't be found out.
   */
  function keepPace(began, every) {
    const took = began - pace.began;
    if (every !== pace.every) pace.ms = pace.every = every;
    else if (pace.rested && took < 100) pace.ms += (took - pace.ms) * 0.3;
    Object.assign(pace, { began, rested: true });
    return ++pace.frames % RESTS === 0;
  }

  return {
    /**
     * Keeps `root`, a place just built that lies `away(x, z)` metres from (x, z), out of the picture until
     * drawing it will not hold up a frame. A far land `returns`: it is let go of when the car is far off
     * and sent again when it comes back, and sees to that itself (see farbuild.js).
     */
    add(root, away, returns = false) {
      root.visible = false;
      const one = {
        root,
        away,
        far: away(camera.x, camera.z),
        job: null,
        stowed: false,
        settled: false,
        forgotten: false,
      };
      hidden.push(one);
      const compiled = (returns ? Promise.resolve() : job(one, letGo(root), true))
        .then(() => one.forgotten || compile(root))
        .catch(() => {})
        .then(() => job(one, sender.meeting(root)))
        .then(() => {
          warming.delete(compiled);
          if (returns || one.settled) return show(one);
          if (hurried && away(camera.x, camera.z) < SIGHT)
            return job(one, sender.sending(root, { ...reach(root), none: true })).then(() => show(one));
          one.stowed = true;
        });
      warming.add(compiled);
      one.compiled = compiled;
    },

    /** Has nothing more be done for `root`, a far land let go of before it was in the picture: it never will be. */
    forget(root) {
      const one = hidden.find(place => place.root === root);
      if (!one) return;
      one.forgotten = true;
      warming.delete(one.compiled);
      settle(one);
      if (one.job) over(one.job);
    },

    /**
     * Has what of `root`, a place built while the game loaded and in the picture from the start, isn't seen from there
     * sent to the graphics card before it is, as that of the places built later. `there(sphere)` tells what lies where
     * something has been drawn already.
     */
    follow: (root, there) => runToEnd(sender.sending(root, { ...reach(root), none: true, there })),

    /** Called every frame once the camera at (x, z) is where it will be: builds and shows at once whatever it can't be without. */
    near({ x, z }) {
      // Put somewhere else, by the map or the menu, it sees all that is near there from the first frame on.
      const within = Math.hypot(x - camera.x, z - camera.z) > PUT ? undefined : AT_ONCE;
      Object.assign(camera, { x, z });
      const before = hidden.length;
      if (later.count()) later.near(x, z, within);
      farLands.near(x, z, within);
      look(camera, hidden.length > before ? Infinity : LOOKS);
    },

    /**
     * Called once a frame that `began` then is drawn: goes on, in the time left, with what is wanted
     * soonest where the `car` is going, for so many milliseconds or a slice at least. So building the world
     * never holds up a frame for long, in any browser. Nothing is
     * built while it is `settling`, for the first moments of driving, and more when it isn't `driving`, as on the title.
     * The game asks for a frame `every` so many milliseconds.
     */
    goOn({ car, driving, began, settling = false, every = pace.every }) {
      if (!driving) look(camera);
      sender.goOn();
      const resting = keepPace(began, every);
      const spent = clock() - began;
      pace.spent += (spent - pace.spent) * 0.05;
      const interval = pace.ms;
      const far = driving ? car.speed * LOOKING_AHEAD : 0;
      const ahead = { x: car.x - Math.sin(car.heading) * far, z: car.z - Math.cos(car.heading) * far };
      const speed = driving ? Math.abs(car.speed) : 0;
      // A place whose models have not come yet can't be gone on with (see placepacks.js): only those that are ready count.
      const anyPlace = !settling && later.count() > 0 && later.buildable(car.x, car.z);
      const building =
        !settling && (anyPlace || farLands.waiting(car.x, car.z) || (driving && farLands.waiting(ahead.x, ahead.z)));
      if (!building && !jobs.length) return;
      /** Of `places`, how far the car may go without the one it is wanted soonest from, and from where. */
      const soonest = places => {
        const [here, there] = [places.room(car.x, car.z), places.room(ahead.x, ahead.z)];
        return there < here ? { room: there, at: ahead } : { room: here, at: car };
      };
      const [place, land] = building ? [soonest(later), soonest(farLands)] : [null, null];
      const toBuild = building ? Math.min(place.room, land.room) : Infinity;
      const toShow = jobs.length ? next().one.far - NEAR : Infinity;
      // What is built already is only of use once it is in the picture, unless something else is overdue and nearer.
      const showing = jobs.length > 0 && !(toBuild < 0 && toBuild < toShow);
      const room = showing ? toShow : toBuild;
      const enough = () => !hurried && sender.full();
      if (resting && driving && !hurried) return;
      pace.rested = false;
      if (hurried) return goOn(30, enough);
      if (!driving) {
        if (showing) return goOn(6, enough);
      } else if (showing && room >= 0) return goOn(clamp(10 - spent, 1, 3), enough);
      else if (interval - spent - SPARE < LEAST / 2 && ++unbuilt < (room < 0 ? 2 : 4)) {
        if (secondsLeft(room, speed) > PRESSING) {
          pace.rested = true;
          return;
        }
      }
      unbuilt = 0;
      const budget = driving ? shareOf(room, speed, spent, interval) : clamp(26 - spent, 4, 16);
      if (showing) goOn(budget, enough);
      else if (land.room < place.room || !anyPlace) farLands.step(land.at.x, land.at.z, budget);
      else later.step(place.at.x, place.at.z, budget, clock);
    },

    /** Has all that is built be ready to be drawn from (x, z), however long it takes; resolves once it is, or after two seconds at most, should the browser never say. */
    hurry({ x, z }) {
      hurried = true;
      Object.assign(camera, { x, z });
      look(camera, Infinity);
      goOn(Infinity, () => false);
      return Promise.race([Promise.all(warming), new Promise(resolve => setTimeout(resolve, 2000))]).then(() => {
        hurried = false;
      });
    },

    /** The places that are built but not in the picture yet, by how far off each was when last looked at. */
    hidden: () => hidden.map(({ root, far }) => [root, far]),
  };
}
