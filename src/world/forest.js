// What the forest takes of the valley's scenery, and where its own may stand (see FOREST in
// layout.js for the lie of the land, and heightfield.js for its ground).
import { BRIDGES, FOREST, OUTER_ROAD, RIVERS, TRACKS, inForest } from './layout.js';
import { FOREST_CANAL_CUT, forestHold } from './heightfield.js';
import { AXIS, heightBeforeEast, heightField, terrainHeight, waterLevel } from './terrain.js';
import { compiled } from './compiled.js';

/** The square the forest changed the land in. */
const BOX = {
  x0: AXIS[heightField.forest.ix0],
  x1: AXIS[heightField.forest.ix1],
  z0: AXIS[heightField.forest.iz0],
  z1: AXIS[heightField.forest.iz1],
};

/**
 * True where the forest takes the place of whatever the valley's scenery would put there: on its
 * own ground and in the mountains round it, and along its road where that runs through the valley.
 * The valley's trees, rocks and grass are still tried there, from the same run of random numbers as
 * ever, and then left out (see grows in placing.js).
 */
export function forestTakes(x, z) {
  if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return false;
  return forestHold(x, z) > 0.5 || FOREST.road.isNear(x, z, 12);
}

const OWN_TRACKS = TRACKS.filter(track => track.laid === 'forest');
/** The roads, each with how far from its middle nothing may stand, and then the tracks. */
const WAYS = [
  ...[FOREST.road, OUTER_ROAD].map(path => ({ path, clear: 6.5 })),
  ...OWN_TRACKS.map(track => ({ path: track.path, clear: 4.5 })),
];
const STREAMS = RIVERS.filter(river => river.id.startsWith('forest'));
const OWN_BRIDGES = BRIDGES.filter(bridge => bridge.path === FOREST.loop || bridge.path === FOREST.tracks.gorge);

/** The sites kept clear of trees and stones: the yards, the clearings and what stands in the woods. */
const SITES = [
  ...FOREST.clearings,
  { x: FOREST.glassworks.x, z: FOREST.glassworks.z, r: 14 },
  { x: FOREST.seat.x, z: FOREST.seat.z, r: 6 },
  { ...FOREST.boardwalk.platform, r: 5 },
  { ...FOREST.wild.lynx, r: 5 },
  { ...FOREST.wild.capercaillie, r: 9 },
  ...FOREST.wild.snags.map(snag => ({ ...snag, r: 3 })),
  { ...FOREST.wild.owl, r: 3 },
  // Where the spruce lies fallen beside the hard trail.
  ...[-1, 1].map(side => ({ ...FOREST.tracks.trail.offset(FOREST.wild.fallen, side * 8), r: 9 })),
  // The view from the stop on the shore out over the lake.
  ...[0.1, 0.3, 0.5].map(t => ({
    x: FOREST.shore.x + (FOREST.lake.x - FOREST.shore.x) * t,
    z: FOREST.shore.z + (FOREST.lake.z - FOREST.shore.z) * t,
    r: 16,
  })),
];

/**
 * True where nothing of the forest's own may stand `room` metres across: not on or beside a way,
 * in the water or on the canal and its banks, on a site, nor at the foot of a bank too steep to drive
 * up, where a car backing away would be caught against it.
 */
export function forestIsClear(x, z, room) {
  const { lake, canal, boardwalk } = FOREST;
  if (FOREST.lakeOut(x, z) < room + 2) return false;
  if (FOREST.pools.some(pool => Math.hypot(x - pool.x, z - pool.z) < pool.radius + room)) return false;
  if (FOREST.poolOut(x, z) < room + 4) return false;
  if (canal.path.isNear(x, z, FOREST_CANAL_CUT + 5 + room)) return false;
  if (boardwalk.path.isNear(x, z, room + 2)) return false;
  if (WAYS.some(({ path, clear }) => path.isNear(x, z, room + clear))) return false;
  if (STREAMS.some(river => river.path.isNear(x, z, river.id === 'forest-river' ? 8 + room : 4 + room))) return false;
  if (OWN_BRIDGES.some(bridge => Math.hypot(x - bridge.x, z - bridge.z) < bridge.length / 2 + 8)) return false;
  if (SITES.some(site => Math.hypot(x - site.x, z - site.z) < site.r + room)) return false;
  if (RAIL_POSTS.some(post => Math.hypot(x - post.x, z - post.z) < 7 + room)) return false;
  if (Math.hypot(x - lake.x, z - lake.z) < lake.radius + 4) return false;
  // By the land as it was before the road to a far land was cut through it, which moves nothing that stood here.
  const h = heightBeforeEast(x, z);
  for (const reach of [3, 6, 9]) {
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4;
      if (heightBeforeEast(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach) > h + 0.6 * reach + 0.5)
        return false;
    }
  }
  return true;
}

/** True within `reach` metres of the middle of the forest's road or any of its tracks. */
export const forestByWay = (x, z, reach) => WAYS.some(({ path }) => path.isNear(x, z, reach));

/**
 * The rails of thin trunks on posts that keep a car from going over the steep banks beside the
 * forest's ways, as lines of posts ({ x, z } each, 2.4 m apart), 4.8 m out from the middle of the
 * way: wherever, within a few metres of its edge, the ground falls more than three metres more
 * steeply than a car can drive back up (as down to the river in the gorge, and below the hard
 * trail's steep pitch). They run on a few metres past the steep ground at either end, and stop
 * short of the ways that join, the bridges and the canal's walls.
 */
function traceRails() {
  const OUT = 4.8;
  const STEEP = 0.7;
  const FALL = 3;
  const ways = WAYS.filter(({ path }) => path !== OUTER_ROAD);
  /** The ground at a point, or a little under the water where there is any. */
  const ground = (x, z) => Math.max(terrainHeight(x, z), waterLevel(x, z) - 0.6);
  const steep = (path, s, side) => {
    const at = out => {
      const q = path.offset(s, side * out);
      return ground(q.x, q.z);
    };
    let slope = 0;
    for (let out = 3; out <= 12; out += 1) slope = Math.max(slope, (at(out) - at(out + 3)) / 3);
    return slope > STEEP && at(3) - Math.min(at(6), at(9), at(12), at(15)) > FALL;
  };
  const clear = (path, x, z) =>
    !ways.some(way => way.path !== path && way.path.isNear(x, z, 4.5)) &&
    !OWN_BRIDGES.some(bridge => Math.hypot(x - bridge.x, z - bridge.z) < bridge.length / 2 + 6) &&
    !FOREST.canal.path.isNear(x, z, 5);
  const lines = [];
  for (const { path } of ways) {
    for (const side of [-1, 1]) {
      // The stretches that are steep beside, joined up where they are close, and run on past their ends.
      const runs = [];
      for (let s = 2; s < path.length - 2; s += 2) {
        if (!steep(path, s, side)) continue;
        const last = runs.at(-1);
        if (last && s - last.to < 16) last.to = s;
        else runs.push({ from: s, to: s });
      }
      for (const { from, to } of runs) {
        let line = [];
        for (let s = Math.max(0, from - 6); s <= Math.min(path.length, to + 6); s += 2.4) {
          const p = path.offset(s, side * OUT);
          if (clear(path, p.x, p.z)) line.push({ x: p.x, z: p.z });
          else if (line.length) {
            if (line.length > 1) lines.push(line);
            line = [];
          }
        }
        if (line.length > 1) lines.push(line);
      }
    }
  }
  return lines;
}

/** The rails (see traceRails). Loaded on a page, where they were worked out ahead of time (see compiled.js), or worked out here. */
export const FOREST_RAILS = compiled?.forestRails ?? traceRails();
const RAIL_POSTS = FOREST_RAILS.flat();

/** True inside the forest's fence, `margin` in from it. */
export const insideForest = (x, z, margin = 0) => inForest(x, z, margin);
