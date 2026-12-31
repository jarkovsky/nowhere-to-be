// What the gorge takes of the valley's scenery, where its own may stand, and the rails along the
// drops beside its ways (see GORGE in layout.js for the lie of the land, and heightfield.js for its
// ground).
import { GORGE, OUTER_ROAD, RIVERS, TRACKS, inGorge } from './layout.js';
import { gorgeHold } from './heightfield.js';
import { AXIS, heightBeforeEast, heightField, terrainHeight, waterLevel } from './terrain.js';
import { compiled } from './compiled.js';

/** The square the gorge changed the land in. */
const BOX = {
  x0: AXIS[heightField.gorge.ix0],
  x1: AXIS[heightField.gorge.ix1],
  z0: AXIS[heightField.gorge.iz0],
  z1: AXIS[heightField.gorge.iz1],
};

/**
 * True where the gorge takes the place of whatever the valley's scenery would put there: on its
 * own ground and in the mountains round it, and along its road where that runs through the valley.
 * The valley's trees, rocks and grass are still tried there, from the same run of random numbers as
 * ever, and then left out (see grows in placing.js).
 */
export function gorgeTakes(x, z) {
  if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return false;
  return gorgeHold(x, z) > 0.5 || GORGE.road.isNear(x, z, 12);
}

const OWN_TRACKS = TRACKS.filter(track => track.laid === 'gorge');
/** The roads, each with how far from its middle nothing may stand, and then the tracks. */
const WAYS = [
  ...[GORGE.road, OUTER_ROAD].map(path => ({ path, clear: 6.5 })),
  ...OWN_TRACKS.map(track => ({ path: track.path, clear: 4.5 })),
];
const RIVER = RIVERS.find(river => river.id === 'gorge-river');

/** The sites kept clear of trees and stones: the yards, the clearings and where the animals keep. */
const SITES = [
  ...GORGE.clearings,
  { ...GORGE.wild.beavers, r: 12 },
  { ...GORGE.wild.heron, r: 6 },
  { ...GORGE.wild.kingfisher, r: 4 },
  // The view from the lookout down over the bend.
  ...[0.2, 0.45].map(t => ({
    x: GORGE.lookout.x + (GORGE.castle.x - GORGE.lookout.x) * t * 0.4,
    z: GORGE.lookout.z + (GORGE.castle.z - GORGE.lookout.z) * t * 0.4,
    r: 16,
  })),
];

/** True within `reach` metres of the middle of the gorge's road or any of its tracks. */
export const gorgeByWay = (x, z, reach) => WAYS.some(({ path }) => path.isNear(x, z, reach));

/**
 * The rails that keep a car from going over the steep drops beside the gorge's ways, as lines of
 * posts ({ x, z } each, 2.4 m apart), 5 m out from the middle of the way: wherever, within a few
 * metres of its edge, the ground falls more than three metres more steeply than a car can drive
 * back up (down to the water from the road along the valley's side, or to the river below the dam
 * from the track to the power station). They run on a few metres past the steep ground at either
 * end, and stop short of the ways that join and of the dam, which has railings of its own.
 */
function traceRails() {
  const OUT = 5;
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
  const { dam } = GORGE;
  const onDam = (x, z) => {
    const { out, turn } = dam.local(x, z);
    return Math.abs(turn) < dam.to + 0.08 && out > -dam.half - 8 && out < dam.toe + 2;
  };
  const clear = (path, x, z) =>
    !ways.some(way => way.path !== path && way.path.isNear(x, z, 5.5)) &&
    !onDam(x, z) &&
    !GORGE.clearings.some(c => Math.hypot(x - c.x, z - c.z) < c.r * 0.6) &&
    !RIVER.path.isNear(x, z, 7);
  const lines = [];
  for (const { path } of ways) {
    for (const side of [-1, 1]) {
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
export const GORGE_RAILS = compiled?.gorgeRails ?? traceRails();
const RAIL_POSTS = GORGE_RAILS.flat();

/**
 * True where nothing of the gorge's own may stand `room` metres across: not on or beside a way, in
 * the water or by the river, on a site, by the rails, nor at the foot of a bank too steep to drive
 * up, where a car backing away would be caught against it.
 */
export function gorgeIsClear(x, z, room) {
  if (GORGE.waterOut(x, z) < room + 1.5) return false;
  if (RIVER.path.isNear(x, z, 9 + room)) return false;
  if (WAYS.some(({ path, clear }) => path.isNear(x, z, room + clear))) return false;
  if (SITES.some(site => Math.hypot(x - site.x, z - site.z) < site.r + room)) return false;
  if (RAIL_POSTS.some(post => Math.hypot(x - post.x, z - post.z) < 7 + room)) return false;
  const { out, turn } = GORGE.dam.local(x, z);
  if (Math.abs(turn) < GORGE.dam.to + 0.12 && out > -GORGE.dam.half - 4 && out < GORGE.dam.toe + 8) return false;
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

/** True inside the gorge's fence, `margin` in from it. */
export const insideGorge = (x, z, margin = 0) => inGorge(x, z, margin);
