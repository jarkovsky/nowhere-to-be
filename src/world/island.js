// The island's rails and what it and the harbour clear away of the valley's scenery (see HARBOUR
// and ISLAND in layout.js for the lie of the land, and heightfield.js for their ground).
import { FROZENSEA, HARBOUR, ISLAND, TRACKS, inLakeland, inRocktown, polygonDistance } from './layout.js';
import { gridCoordinate, harbourHold } from './heightfield.js';
import { AXIS, heightBeforeEast, heightField, terrainHeight } from './terrain.js';
import { compiled } from './compiled.js';
import { traceRails } from './edges.js';

/** The square the harbour, the sea and the island changed the land in, but for the harbour's road. */
const BOX = {
  x0: AXIS[Math.floor(gridCoordinate(930))],
  z0: AXIS[heightField.east.iz0],
  z1: AXIS[heightField.east.iz1],
};

/**
 * True where the harbour, the sea or the island take the place of whatever the valley's scenery
 * would put there: on the harbour's ground and in the mountains it was cut from, out to sea and on
 * the island, and along the harbour's road. The valley's trees, rocks and grass are still tried there, from the same run of random
 * numbers as ever, and then left out (see grows in placing.js).
 */
export function eastTakes(x, z) {
  // Along the harbour's road through the valley too.
  if (HARBOUR.road.isNear(x, z, 12)) return true;
  if (x < BOX.x0 || z < BOX.z0 || z > BOX.z1) return false;
  return harbourHold(x, z) > 0.2 || x > HARBOUR.shoreAt(z) - 40 || polygonDistance(HARBOUR.outline, x, z) < 30;
}

/**
 * True outside the lakeland's and the rock town's fences where the harbour, the sea or the island
 * took the ground: on the harbour's ground and along its road, and wherever the land was cut down or
 * built up for them, as for the harbour's road through the valley's mountains. The valley's and
 * the lands' trees and rocks are still tried there, by the land as it was (see placementHeight and
 * heightBeforeEast), from the same run of random numbers as ever, and then left out, so that none of
 * the others moves.
 */
export function eastTook(x, z) {
  // Along the road to the ice harbour across the rock town's heath, and all along the frozen sea's snowy coast.
  if (x > 1100 && z < -430 && (FROZENSEA.south.road.isNear(x, z, 9) || FROZENSEA.winter(x, z) > 0.4)) return true;
  if (inLakeland(x, z) || inRocktown(x, z)) return false;
  return eastTakes(x, z) || Math.abs(terrainHeight(x, z) - heightBeforeEast(x, z)) > 0.5;
}

const OWN_TRACKS = TRACKS.filter(track => track.laid === 'island');
/** The island's roads, each with how far from its middle nothing may stand, and then its tracks. */
const WAYS = [
  ...[ISLAND.loop, ISLAND.townStreet, ISLAND.quayRoad].map(path => ({ path, clear: 5 })),
  ...OWN_TRACKS.map(track => ({ path: track.path, clear: 3.6 })),
];

/**
 * The wooden rails along the tops of the island's sea cliffs, round the lookout on the crater's
 * rim and along the outer edge of the track up the cone, wherever a car could otherwise go over a
 * fall: lines of posts, as FOOT_RAILS. Not along the quays, which have kerbs of their own (see
 * ISLAND.edges), nor scraps a few posts long, where the ground only just falls steeply enough, which
 * would leave narrow gaps beside the rails proper. Loaded on a page, where they were worked out ahead
 * of time (see compiled.js), or worked out here.
 */
export const ISLAND_RAILS =
  compiled?.islandRails ??
  traceRails({
    at: (a, c) => [ISLAND.x + a, ISLAND.z + c],
    local: (x, z) => ({ a: x - ISLAND.x, c: z - ISLAND.z }),
    reach: 290,
    blocked: (_a, _c, x, z) =>
      ISLAND.shore(x, z) < 1 ||
      ISLAND.onFlat(x, z) ||
      ISLAND.flats.some(f => x > f.x0 - 3 && x < f.x1 + 3 && z > f.z0 - 3 && z < f.z1 + 3) ||
      WAYS.some(({ path, clear }) => path.isNear(x, z, clear)),
  }).filter(line => line.length >= 8);
