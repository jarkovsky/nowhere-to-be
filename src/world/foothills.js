// The foothills' own ground cover and rails, and what they clear away of the valley's (see
// FOOTHILLS in layout.js for the lie of the land, and heightfield.js for its ground).
import { besideFarRoad } from './farlands.js';
import { FOOTHILLS, OUTER_ROAD, RIVERS, SPANS, TRACKS } from './layout.js';
import { foothillsHold } from './heightfield.js';
import { AXIS, footRailLevel, heightBeforeEast, heightField, terrainHeight } from './terrain.js';
import { compiled } from './compiled.js';
import { traceRails } from './edges.js';

/** The square the foothills changed the land in. */
const BOX = {
  x0: AXIS[heightField.foothills.ix0],
  x1: AXIS[heightField.foothills.ix1],
  z0: AXIS[heightField.foothills.iz0],
  z1: AXIS[heightField.foothills.iz1],
};

/**
 * True where the foothills take the place of whatever the valley's scenery would put there: on
 * their own ground and in the mountains round them, and along their road where that runs through
 * the valley. The valley's trees, rocks and grass are still tried there, from the same run of random
 * numbers as ever, and then left out (see grows in placing.js).
 */
export function foothillsTakes(x, z) {
  if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return false;
  return foothillsHold(x, z) > 0.5 || FOOTHILLS.road.isNear(x, z, 12);
}

const OWN_TRACKS = TRACKS.filter(track => track.laid === 'foothills');
/** The roads, each with how far from its middle nothing may stand, and then the tracks. */
const WAYS = [
  ...[FOOTHILLS.road, FOOTHILLS.street, FOOTHILLS.loop, OUTER_ROAD].map(path => ({ path, clear: 5 })),
  ...OWN_TRACKS.map(track => ({ path: track.path, clear: 3.6 })),
];

/**
 * The wooden rails that keep a car from going over an edge, as lines of posts ({ x, z } each, none
 * more than 3.2 m from the next): along both edges of the dam's crest, where its parapets will be,
 * and wherever else gentle ground gives on to a fall of more than three metres steeper than a car
 * can drive back up: round the tops of the quarry's faces and along the edges of its upper terrace
 * and its ramp, along the tops of the spurs either side of the gorge below the dam and over the
 * tunnels' mouths, and along the tops of the railway's cuttings and of the old line's. They stop
 * short of every road and track that crosses them, and of the railway, which has fences of its own
 * (see LINESIDE). Loaded on a page, where they were worked out ahead of time (see compiled.js), or
 * worked out here.
 */
export const FOOT_RAILS = compiled?.footRails ?? [...damEdges(), ...traceEdges()];

/** The rails along both edges of the dam's crest, and on a little past its ends into the spurs. */
function damEdges() {
  const { dam } = FOOTHILLS;
  // On the reservoir's side the rail stops a little sooner at the left-hand end, where the road
  // turns off the crest towards the water.
  return [-1, 1].map(side => {
    const line = [];
    const [from, to] = [side < 0 ? dam.c0 - 14 : dam.c0 - 6, dam.c1 + 14];
    const count = Math.ceil((to - from) / 3);
    for (let k = 0; k <= count; k++)
      line.push(FOOTHILLS.spot(dam.a + (side * dam.width) / 2, from + ((to - from) * k) / count));
    return line;
  });
}

/** True near the dam's crest, whose edges have rails of their own. */
function byDam(a, c) {
  const { dam } = FOOTHILLS;
  return Math.abs(a - dam.a) < dam.flat / 2 + 6 && c > dam.c0 - 20 && c < dam.c1 + 20;
}

/** Where the rails along the edges run (see FOOT_RAILS), traced from the ground. */
function traceEdges() {
  // Beside the line only up on the top of a cutting or over a tunnel's portal, well above the train.
  const byLine = (x, z) => {
    const { s, distance } = FOOTHILLS.railway.nearest(x, z);
    return distance < 7.5 && terrainHeight(x, z) - footRailLevel(s) < 5;
  };
  return traceRails({
    at: FOOTHILLS.at,
    local: FOOTHILLS.local,
    reach: FOOTHILLS.radius + 12,
    blocked: (a, c, x, z) =>
      Math.hypot(a, c) > FOOTHILLS.radius - 1.5 ||
      byDam(a, c) ||
      byLine(x, z) ||
      WAYS.some(({ path, clear }) => path.isNear(x, z, clear)),
  });
}

/**
 * The fences either side of the railway, 6 m out from it, all the way round but for the crossings,
 * where the road goes through, and the tunnels and the viaduct between them, where nothing can
 * reach the line: they end at the fences across the cuttings in front of the outer portals
 * (PORTAL_FENCES). Along the station the fence on the platform's side stands back 10 m, behind
 * the platform. Lines of posts, as FOOT_RAILS.
 */
export const LINESIDE = (() => {
  const { railway, station, crossings, tunnels } = FOOTHILLS;
  // Up to the fences across the cuttings in front of the outer portals (PORTAL_FENCES).
  const [shutFrom, shutTo] = [tunnels[0].from - 1, tunnels[1].to + 1];
  const open = s => (s > shutFrom && s < shutTo) || crossings.some(crossing => railway.apart(s, crossing.s) < 6.5);
  const away = (s, side) => {
    if (side !== station.side) return 6;
    const into = Math.min(s - (station.from - 16), station.to + 16 - s);
    return 6 + 4 * Math.min(1, Math.max(0, into / 6));
  };
  const lines = [];
  for (const side of [-1, 1]) {
    let line = [];
    // Start just past the tunnels, so the only breaks are at the crossings.
    const count = Math.ceil(railway.length / 2.4);
    for (let k = 0; k <= count; k++) {
      const s = railway.wrap(shutTo + (k * (railway.length - (shutTo - shutFrom))) / count);
      if (open(s)) {
        if (line.length > 1) lines.push(line);
        line = [];
        continue;
      }
      const { x, z } = railway.offset(s, side * away(s, side));
      line.push({ x, z });
    }
    if (line.length > 1) lines.push(line);
  }
  return lines;
})();

/**
 * A fence across the cutting 1 m in front of each outer portal, from one of its walls to the other,
 * so whatever drives along the bed from a crossing, or beside it, stops short of the portal's face.
 * The railway's portal stands out in front of the fence across the width of the bed, so each fence
 * is two lines of posts, one either side of it, that run from the portal's wall to the cutting's.
 * Lines of posts.
 */
export const PORTAL_FENCES = (() => {
  const { railway, tunnels } = FOOTHILLS;
  const across = [-16, -13.7, -11.4, -9.1];
  return [tunnels[0].from - 1, tunnels[1].to + 1].flatMap(s =>
    [across, across.map(c => -c).reverse()].map(side =>
      side.map(c => {
        const { x, z } = railway.offset(s, c);
        return { x, z };
      }),
    ),
  );
})();

const OWN_STREAMS = RIVERS.filter(river => river.id.startsWith('foot'));
const OWN_SPANS = SPANS.filter(span => span.laid === 'foothills');

/** The rails' and the fences' posts in 20 m squares, to find those near a point. */
const POSTS = (() => {
  const squares = new Map();
  const key = (x, z) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
  for (const line of [...FOOT_RAILS, ...LINESIDE, ...PORTAL_FENCES]) {
    // The rails above the cutting of the road to a far land came later, and move nothing that stood there.
    if (line.every(p => besideFarRoad(p.x, p.z, 40))) continue;
    for (let k = 0; k < line.length; k++) {
      const [p, q] = [line[k], line[Math.min(k + 1, line.length - 1)]];
      for (const at of [p, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }]) {
        const list = squares.get(key(at.x, at.z)) ?? [];
        list.push(at);
        squares.set(key(at.x, at.z), list);
      }
    }
  }
  return {
    near(x, z, room) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const list = squares.get(key(x + dx * 20, z + dz * 20)) ?? [];
          if (list.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < room * room)) return true;
        }
      }
      return false;
    },
  };
})();

/**
 * True in the foothills where one of their own trees or rocks may stand, or anything else solid:
 * on dry ground, `room` metres from their tracks and a few more from their roads, off the stream
 * and the race and their banks, out of the fields, clear of the railway, the bridge, the sites,
 * the rails and fences, and not so near the foot of a bank too steep to drive that a car could be
 * caught between the two.
 */
export function foothillsIsClear(x, z, room) {
  if (FOOTHILLS.wet(x, z) < 3) return false;
  const { a, c } = FOOTHILLS.local(x, z);
  if (FOOTHILLS.ponds.some(pond => FOOTHILLS.ovalOut(a, c, pond) < 4)) return false;
  if (byDam(a, c) || (Math.abs(a - FOOTHILLS.dam.a) < 30 && c > FOOTHILLS.dam.c0 - 20 && c < FOOTHILLS.dam.c1 + 20))
    return false;
  if (WAYS.some(({ path, clear }) => path.isNear(x, z, room + clear - 3.2))) return false;
  if (FOOTHILLS.railway.isNear(x, z, room + 6)) return false;
  if (OWN_STREAMS.some(river => river.path.isNear(x, z, river.id === 'foot-stream' ? 9 : 5))) return false;
  if (OWN_SPANS.some(span => Math.hypot(x - span.x, z - span.z) < span.length / 2 + 10)) return false;
  if (FOOTHILLS.plots.some(plot => plot.a0 - 6 < a && a < plot.a1 + 6 && plot.c0 - 6 < c && c < plot.c1 + 6))
    return false;
  if (FOOTHILLS.clearings.some(clearing => Math.hypot(x - clearing.x, z - clearing.z) < clearing.r)) return false;
  if (POSTS.near(x, z, 8)) return false;
  // Nor at the foot of a bank too steep to drive up, where a car backing away from the bank
  // would be caught against it: by the land as it was before the road to a far land was cut
  // through it, which moves nothing that stood here.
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
