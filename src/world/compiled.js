// The parts of the world that are worked out ahead of time: the height field, the ground's colours,
// where the long grass grows and where the rails beside the steep places run (see compile.js),
// and where each landmark lies (see landmarkCensus in landmarks/index.js). They take the
// longest to work out and are the same on every visit, so when the game is built they are worked
// out once and kept in a file, and a page fetches the file. Where there is no file (in Node, for the tests and for making the file
// itself) or it can't be read, each part is worked out where it is first wanted, as it would be.
import { fetchPacked } from './pack.js';

/* global __WORLD_PACK__ */

/** What the packed file at `address` holds, or null where there is none or it can't be read. */
export async function loadPack(address) {
  if (!address || typeof document === 'undefined') return null;
  try {
    return await fetchPacked(address);
  } catch (error) {
    console.warn('The world is worked out here rather than loaded:', error);
    return null;
  }
}

/** The parts of the world worked out ahead of time, by name, or null where there are none. */
// The address of the file is set when the page is built or served (see scripts/world.mjs).
export const compiled = await loadPack(typeof __WORLD_PACK__ === 'undefined' ? null : __WORLD_PACK__);
