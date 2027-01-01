// The packs of the places built after the start (see later.js): the models made in Blender that only such
// places use, a pack for each place with models of its own and one, 'shared', for those that several of them
// use (see scripts/placepacks.mjs). None of it is in what is fetched before the game can be played. A page sends
// for them once the world round the start is built, the pack of the place wanted soonest first, and a place is
// not begun until every model it asks for is here: there is nothing else to build it from. Without a connection
// the game goes on without those places, and their packs are tried again. In Node there are no packs: each model
// is read from its file when it is wanted, so every place is always ready.
import { createLandPacks } from './landpacks.js';
import { modelApart, namesApart } from './modelpack.js';
import { laterPacks, packsOf, takeModels } from './models.js';

/* global __PLACE_PACKS__ */

/**
 * Where a page fetches them: an address for each pack by its id or, while developing, one address for all
 * of them with a * where the id goes. Set when the page is built or served: there are none in Node.
 */
const ADDRESSES = typeof __PLACE_PACKS__ === 'undefined' ? null : __PLACE_PACKS__;

/** The id of the pack a garage vehicle's own models come in, and of the one for the traffic of a road (see vehicles/census.js). */
export const carPack = id => `car-${id}`;
export const roadPack = name => `road-${name}`;

/** How many packs are on their way at a time: the one wanted soonest is not kept waiting by the rest. */
const ABREAST = 3;
/** A pack is read for this long at a go, in ms, and then whatever else is waiting has its turn. */
const AT_A_GO = 1;

/** Lets everything else that is waiting have its turn: a frame, if one is due. */
const pause = () => new Promise(resolve => setTimeout(resolve, 0));

/**
 * Takes what is in a pack, a model at a time, with a `rest()` whenever that has taken `atAGo` ms, so that no frame
 * waits for a whole pack to be read. None of it is handed over until all of it is read.
 */
async function take({ id }, { models }, rest, atAGo) {
  const names = namesApart(models);
  const kept = {};
  let from = performance.now();
  for (let k = 0; k < names.length; k++) {
    kept[names[k]] = modelApart(models, k);
    if (k + 1 < names.length && performance.now() - from >= atAGo) {
      await rest();
      from = performance.now();
    }
  }
  takeModels(id, kept);
}

/**
 * The packs at `addresses` (see landpacks.js, whose way of fetching, trying again and telling a pack from another
 * publish this is, and which the other options are for). `packsFor(model)` gives the ids of the packs a model comes
 * in, and `every()` the ids of all there are. A pack is read for `atAGo` ms at a go, with a `rest()` after each.
 */
export function createPlacePacks(
  addresses = ADDRESSES,
  { packsFor = packsOf, every = laterPacks, rest = pause, atAGo = AT_A_GO, ...options } = {},
) {
  /** A pack from a later publish is taken: a place whose models no longer fit is left out when it can't be built. */
  const packs = createLandPacks(addresses, {
    taken: (pack, file) => take(pack, file, rest, atAGo),
    left: () => {},
    newer: true,
    ...options,
  });
  /** Each pack by its id, as what the fetching knows it by. */
  const known = new Map();
  const packOf = id => known.get(id) ?? known.set(id, { id }).get(id);
  /** Those that some place has said it needs and that are not here. */
  const missing = new Set();
  /** Who is told whenever a pack has come. */
  const told = new Set();
  const here = pack => packs.ready(pack);

  function send(pack) {
    return packs.send(pack).then(came => {
      if (came && missing.delete(pack)) for (const tell of told) tell(pack.id);
      return came;
    });
  }

  return {
    /**
     * What a place that asks for `models`, by name, must wait for: the packs they come in, none for a place whose
     * models were all fetched before anything was built. `ready` and `fetch` are given this.
     */
    needs(models = []) {
      if (!addresses) return [];
      const ids = new Set(models.flatMap(name => packsFor(name)));
      const needed = [...ids].sort().map(packOf);
      for (const pack of needed) if (!here(pack)) missing.add(pack);
      return needed;
    },
    /** The same for the packs called `ids`, those of them that there are: for what is wanted whether a place asks for it or not. */
    named(ids) {
      if (!addresses) return [];
      const all = new Set(every());
      const needed = ids.filter(id => all.has(id)).map(packOf);
      for (const pack of needed) if (!here(pack)) missing.add(pack);
      return needed;
    },
    /** Whether all of them are here. */
    ready: needed => needed.every(here),
    /** Has `tell(id)` called whenever a pack that something needs has come. */
    whenHere(tell) {
      if (addresses) told.add(tell);
    },
    /**
     * Asked every frame: sends for the packs that are needed and not here, a few at a time. `places()` gives what
     * needs them, each with its `needs`, the one wanted soonest first; it is only asked when a pack can be sent for.
     * While anything of one that is `alone` is still to come, nothing after it is sent for: it has the line to itself.
     */
    want(places) {
      if (!missing.size) return;
      let coming = 0;
      // Nobody is asked where the car is while none can be sent for: each is on its way, or was refused a moment ago.
      let due = false;
      for (const pack of missing) {
        if (packs.coming(pack)) coming++;
        else due ||= packs.due(pack);
      }
      if (coming >= ABREAST || !due) return;
      for (const { needs = [], alone = false } of places()) {
        for (const pack of needs) {
          if (here(pack) || packs.coming(pack) || !packs.due(pack)) continue;
          send(pack);
          if (++coming >= ABREAST) return;
        }
        if (alone && needs.some(packs.coming)) return;
      }
    },
    /**
     * Sends at once for those of `needed` that are not here, for somebody who can't go on without them: resolves to
     * whether they all are then, or is null if nothing was missing. One that nothing has come of for `quiet` ms is
     * sent for again rather than waited for.
     */
    fetch(needed, quiet = 3000) {
      const wanted = needed.filter(pack => !here(pack));
      if (!wanted.length) return null;
      packs.afresh(quiet);
      return Promise.all(wanted.map(send)).then(came => came.every(Boolean));
    },
    /** Sends for every pack there is, for whoever builds everything at once: resolves once they are here, or can't be had. */
    all() {
      if (!addresses) return Promise.resolve(true);
      return Promise.all(every().map(id => send(packOf(id)))).then(came => came.every(Boolean));
    },
    /** When something last came of any of them (see landpacks.js). */
    heard: () => packs.heard(),
    /** Has whatever is on its way sent for again, and whatever could not be had as soon as it is wanted: the connection is back. */
    afresh: () => packs.afresh(),
    /** How many of the packs that places have said they need are not here. */
    missing: () => missing.size,
  };
}

/** The packs of this page. */
export const placePacks = createPlacePacks();
