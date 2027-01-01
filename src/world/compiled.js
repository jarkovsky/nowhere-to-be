// The parts of the world that are worked out ahead of time: the height field, the ground's colours,
// where the long grass grows and where the rails beside the steep places run (see compile.js),
// and where each landmark lies (see landmarkCensus in landmarks/index.js). They take the
// longest to work out and are the same on every visit, so when the game is built they are worked
// out once and kept in a file, and a page fetches the file, however many tries that takes (see core/insist.js).
// Where there is no file (in Node, for the tests and for making the file itself), each part is worked out where it is
// first wanted.
import { firstFiles } from '../core/insist.js';
import { fetchPacked } from './pack.js';

/* global __WORLD_PACK__ */

/** What the packed file at `address` holds, or null where there is none. */
export async function loadPack(address) {
  if (!address || typeof document === 'undefined') return null;
  return firstFiles.get(options => fetchPacked(address, options));
}

/** The parts of the world worked out ahead of time, by name, or null where there are none. */
// The address of the file is set when the page is built or served (see scripts/world.mjs).
export const compiled = await loadPack(typeof __WORLD_PACK__ === 'undefined' ? null : __WORLD_PACK__);
