// The far lands' packs: each land's ground, worked out ahead of time, and the models only it uses,
// in one file for each (see scripts/landpacks.mjs). Nothing of a land is in what is fetched before the
// game can be played: a page sends for its pack only once the car is on its way there, and lets go of what
// was in it once the car has gone (see farbuild.js). In Node there are no packs: a land's ground is
// worked out and its models are read from their files when they are wanted, so every land is always ready.
import { FAR_LANDS } from './farlands.js';
import { farField } from './farfields.js';
import { modelsIn } from './modelpack.js';
import { letGoOfModels, takeModels } from './models.js';
import { fetchPacked } from './pack.js';

/* global __LAND_PACKS__ */

/**
 * Where a page fetches them: an address for each land by its id or, while developing, one address for all
 * of them with a * where the id goes. Set when the page is built or served: there are none in Node.
 */
const ADDRESSES = typeof __LAND_PACKS__ === 'undefined' ? null : __LAND_PACKS__;

/** How long after a pack could not be had it is sent for again, in ms: twice as long each time, up to the second. */
const AGAIN = [2000, 30000];
/**
 * How long a pack that doesn't come is waited for before it counts as one that can't be had, in ms: a connection can
 * go quiet without ever saying so. Twice as long each time, up to the second, for one that is only slow.
 */
const PATIENT = [30000, 120000];

/** Gives what is in a land's pack to those who answer for it. */
function take(land, { ground, models }) {
  // Both are looked at before either is taken, so half a pack never is.
  const kept = modelsIn(models);
  farField(land).take(ground);
  takeModels(land.id, kept);
}

function letGo(land) {
  farField(land).letGo();
  letGoOfModels(land.id);
}

/** What `load(address, signal)` gives, or an error once `ms` have gone by without it. */
async function inTime(load, address, ms) {
  const stop = new AbortController();
  let timer;
  const late = new Promise((_, fail) => {
    timer = setTimeout(() => {
      fail(new Error(`nothing came in ${ms / 1000} s`));
      stop.abort();
    }, ms);
  });
  try {
    return await Promise.race([load(address, stop.signal), late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The packs at `addresses` (null where there are none). `load(address, signal)` fetches and reads one, `take` and
 * `letGo` are given what is in it and told when it is to go, and `now()` is the time in ms.
 */
export function createLandPacks(
  addresses = ADDRESSES,
  { load = fetchPacked, taken = take, left = letGo, now = () => performance.now() } = {},
) {
  /** The packs sent for, by land: whether each is here, the fetching of it, and how often it failed. */
  const sent = new Map();
  const addressOf = id => (typeof addresses === 'string' ? addresses.replace('*', id) : addresses[id]);
  const ready = land => !addresses || sent.get(land)?.here === true;

  /** Sends for a land's pack, unless it is here or on its way. Resolves to whether it is here in the end. */
  function send(land) {
    if (ready(land)) return Promise.resolve(true);
    const one = sent.get(land) ?? { here: false, coming: null, failed: 0, again: 0 };
    sent.set(land, one);
    one.coming ??= Promise.resolve(addressOf(land.id))
      .then(address => inTime(load, address, Math.min(PATIENT[1], PATIENT[0] * 2 ** one.failed)))
      .then(pack => {
        taken(land, pack);
        one.here = true;
        one.failed = 0;
      })
      .catch(error => {
        // The game goes on without the land meanwhile.
        console.warn(`The ${land.id} could not be loaded, and is tried again:`, error);
        one.again = now() + Math.min(AGAIN[1], AGAIN[0] * 2 ** one.failed++);
      })
      .then(() => {
        one.coming = null;
        return one.here;
      });
    return one.coming;
  }

  return {
    /** Whether everything a land is built from is here. */
    ready,
    send,
    /** The same, asked every frame while the car is near enough: one that could not be had is left for a while before it is sent for again. */
    want(land) {
      const one = sent.get(land);
      if (one && (one.here || one.coming || now() < one.again)) return;
      send(land);
    },
    /** Lets go of a land's pack, if it is here. The browser keeps the file, so it is soon back. */
    letGo(land) {
      if (!sent.get(land)?.here) return;
      sent.delete(land);
      left(land);
    },
  };
}

/** The packs of this page. */
export const landPacks = createLandPacks();

/** Sends for every land's pack: for the object viewer, which shows everything there is. */
export const everyLandPack = () => Promise.all(FAR_LANDS.map(landPacks.send));
