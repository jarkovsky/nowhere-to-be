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
/** A pack nothing has come of for this long, in ms, is given up and sent for again: a connection can go quiet without ever saying so. One that is only slow is let come. */
const QUIET = 15000;
/** Why a pack is given up when it is to be sent for again at once. */
const AFRESH = new Error('sent for again');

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

/**
 * The packs at `addresses` (null where there are none). `load(address, { signal, heard })` fetches and reads one,
 * `take` and `letGo` are given what is in it and told when it is to go, and `now()` is the time in ms. `taken` may
 * take its time over it, and give a promise: the pack is here once that is kept.
 *
 * What follows the ? in an address is the stamp of the pack the page was built with (see scripts/landpacks.mjs).
 * The game may have been published again since, with another land there: its pack is never taken, as the page's own
 * plan of the land, its roads and all that stands by them would no longer lie on that ground. One that is refused,
 * for that or for what is in it, is not sent for again until the land has been let go of. With `newer`, a pack
 * from a later publish is taken all the same, as the packs of the places in the square are (see placepacks.js).
 */
export function createLandPacks(
  addresses = ADDRESSES,
  { load = fetchPacked, taken = take, left = letGo, now = () => performance.now(), newer = false } = {},
) {
  /** The packs sent for, by land: whether each is here, the fetching of it, how often it failed, and why it was refused if it was. */
  const sent = new Map();
  const addressOf = id => (typeof addresses === 'string' ? addresses.replace('*', id) : addresses[id]);
  const ready = land => !addresses || sent.get(land)?.here === true;

  /** One try at fetching a pack: gives up once it has gone quiet, or when `one.giveUp(why)` says so. */
  const fetching = (one, address) =>
    new Promise((done, fail) => {
      const stop = new AbortController();
      let timer;
      one.giveUp = why => {
        clearTimeout(timer);
        fail(why);
        stop.abort();
      };
      const heard = () => {
        if (stop.signal.aborted) return;
        one.heard = now();
        clearTimeout(timer);
        timer = setTimeout(() => one.giveUp(new Error(`nothing came for ${QUIET / 1000} s`)), QUIET);
      };
      heard();
      Promise.resolve(address)
        .then(at => load(at, { signal: stop.signal, heard }))
        .then(done, fail)
        .finally(() => clearTimeout(timer));
    });

  /** Fetches a land's pack and takes it: resolves to whether it is here. */
  async function bring(land, one) {
    const address = addressOf(land.id);
    let pack = null;
    while (!pack) {
      try {
        pack = await fetching(one, address);
      } catch (error) {
        if (error === AFRESH) continue;
        // The game goes on without the land meanwhile.
        console.warn(`The ${land.id} could not be loaded, and is tried again:`, error);
        one.again = now() + Math.min(AGAIN[1], AGAIN[0] * 2 ** one.failed++);
        return false;
      }
    }
    const stamp = address.split('?')[1];
    if (stamp && pack.stamp !== stamp) {
      console.warn(`The ${land.id} has changed since this page was loaded`);
      if (!newer) {
        one.refused = { other: `${land.id} ${stamp} ${pack.stamp}` };
        return false;
      }
    }
    try {
      await taken(land, pack);
    } catch (error) {
      console.warn(`The ${land.id} can't be used:`, error);
      one.refused = { other: null };
      return false;
    }
    one.here = true;
    one.failed = 0;
    return true;
  }

  /** Sends for a land's pack, unless it is here, on its way or refused. Resolves to whether it is here in the end. */
  function send(land) {
    if (ready(land)) return Promise.resolve(true);
    const one = sent.get(land) ?? { here: false, coming: null, heard: 0, failed: 0, again: 0, refused: null };
    sent.set(land, one);
    if (one.refused) return Promise.resolve(false);
    one.coming ??= bring(land, one).finally(() => (one.coming = null));
    return one.coming;
  }

  return {
    /** Whether everything a land is built from is here. */
    ready,
    send,
    /** The same, asked every frame while the car is near enough: one that could not be had is left for a while before it is sent for again. */
    want(land) {
      const one = sent.get(land);
      if (one && (one.here || one.coming || one.refused || now() < one.again)) return;
      send(land);
    },
    /**
     * Has whatever is on its way sent for again if nothing has come of it for `quiet` ms, and whatever could not be
     * had as soon as it is wanted: the connection is back, or somebody is waiting. Whoever waits for one goes on waiting.
     */
    afresh(quiet = 0) {
      for (const one of sent.values()) {
        one.again = 0;
        if (one.coming && now() - one.heard >= quiet) one.giveUp(AFRESH);
      }
    },
    /** When something last came of any of them, by `now()`. */
    heard: () => Math.max(0, ...[...sent.values()].map(one => one.heard)),
    /** Whether a land's pack is on its way. */
    coming: land => Boolean(sent.get(land)?.coming),
    /** Whether a pack that isn't here may be sent for now: not one that was refused, nor one that could not be had a moment ago. */
    due(land) {
      const one = sent.get(land);
      return !one || (!one.here && !one.coming && !one.refused && now() >= one.again);
    },
    /** Why a land's pack was refused, or null: `other` tells the pack the page was built with from the one there is now, or is null if they are the same. */
    refused: land => sent.get(land)?.refused ?? null,
    /** Lets go of a land's pack, if it is here, and forgets that it was refused. The browser keeps the file, so it is soon back. */
    letGo(land) {
      const one = sent.get(land);
      if (one?.refused) sent.delete(land);
      if (!one?.here) return;
      sent.delete(land);
      left(land);
    },
  };
}

/** The packs of this page. */
export const landPacks = createLandPacks();

/** Sends for every land's pack: for the object viewer, which shows everything there is. */
export const everyLandPack = () => Promise.all(FAR_LANDS.map(landPacks.send));
