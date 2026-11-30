// The foothills' own ground cover and rails, and what they clear away of the valley's (see
// FOOTHILLS in layout.js for the lie of the land, and heightfield.js for its ground).
import { FOOTHILLS, OUTER_ROAD, RIVERS, SPANS, TRACKS } from './layout.js';
import { foothillsHold } from './heightfield.js';
import { AXIS, footRailLevel, heightField, terrainHeight } from './terrain.js';
import { compiled } from './compiled.js';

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
  const STEP = 2;
  /** Steeper than this a car only creeps up, if at all. */
  const STEEP = 0.6;
  /** A fall from higher than this needs a rail. */
  const FALL = 3;
  const reach = FOOTHILLS.radius + 12;
  const [a0, c0] = [-reach, -reach];
  const n = Math.round((2 * reach) / STEP) + 1;
  const heights = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) heights[i * n + j] = terrainHeight(...FOOTHILLS.at(a0 + i * STEP, c0 + j * STEP));
  }
  const clampIndex = i => Math.min(n - 1, Math.max(0, i));
  const height = (i, j) => heights[clampIndex(i) * n + clampIndex(j)];
  // How much more steeply than a car can climb the ground falls away from each point, at its steepest.
  const field = new Float32Array(n * n);
  const around = [-2, 0, 2]
    .flatMap(di => [-2, 0, 2].map(dj => [di, dj, STEP * Math.hypot(di, dj)]))
    .filter(([di, dj]) => di || dj);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let fall = 0;
      for (const [di, dj, apart] of around) fall = Math.max(fall, (height(i, j) - height(i + di, j + dj)) / apart);
      field[i * n + j] = fall - STEEP;
    }
  }
  const value = (i, j) => field[clampIndex(i) * n + clampIndex(j)];
  // The line between gentle and steep ground, cell by cell (marching squares), each piece kept
  // where the gentle side is the high one: the top of a fall, not its foot.
  const point = (i, j, di, dj) => {
    const [p, q] = [value(i, j), value(i + di, j + dj)];
    const t = Math.min(1, Math.max(0, p / (p - q)));
    return { a: a0 + (i + di * t) * STEP, c: c0 + (j + dj * t) * STEP, key: `${i + di / 2},${j + dj / 2}` };
  };
  const pieces = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const corners = [value(i, j) > 0, value(i + 1, j) > 0, value(i + 1, j + 1) > 0, value(i, j + 1) > 0];
      if (corners.every(steep => steep === corners[0])) continue;
      const edges = [
        [i, j, 1, 0],
        [i + 1, j, 0, 1],
        [i, j + 1, 1, 0],
        [i, j, 0, 1],
      ];
      const cut = [0, 1, 2, 3].filter(k => corners[k] !== corners[(k + 1) % 4]).map(k => edges[k]);
      for (let k = 0; k + 1 < cut.length; k += 2) pieces.push([point(...cut[k]), point(...cut[k + 1])]);
    }
  }
  const sample = (a, c) => terrainHeight(...FOOTHILLS.at(a, c));
  const gentleHigh = ([p, q]) => {
    const [a, c] = [(p.a + q.a) / 2, (p.c + q.c) / 2];
    const [ta, tc] = [q.a - p.a, q.c - p.c];
    const length = Math.hypot(ta, tc) || 1;
    const [na, nc] = [-tc / length, ta / length];
    const fieldAt = side => value(Math.round((a + na * side - a0) / STEP), Math.round((c + nc * side - c0) / STEP));
    const gentle = fieldAt(2) < fieldAt(-2) ? 1 : -1;
    const top = sample(a + na * 3 * gentle, c + nc * 3 * gentle);
    const below = Math.min(...[3, 6, 9, 12].map(k => sample(a - na * k * gentle, c - nc * k * gentle)));
    return top - below > FALL ? gentle : 0;
  };
  // The pieces joined end to end into lines, each point a metre and a half back from the edge.
  const ends = new Map();
  pieces.forEach((piece, k) => {
    for (const end of piece) ends.set(end.key, [...(ends.get(end.key) ?? []), k]);
  });
  const used = new Uint8Array(pieces.length);
  const lines = [];
  for (let start = 0; start < pieces.length; start++) {
    if (used[start]) continue;
    const walk = key => {
      const out = [];
      for (;;) {
        const next = (ends.get(key) ?? []).find(k => !used[k]);
        if (next === undefined) return out;
        used[next] = 1;
        const [p, q] = pieces[next];
        const far = p.key === key ? q : p;
        out.push({ piece: next, end: far });
        key = far.key;
      }
    };
    used[start] = 1;
    const [p, q] = pieces[start];
    const back = walk(p.key).reverse();
    const ahead = walk(q.key);
    const chain = [...back.map(step => step.end), p, q, ...ahead.map(step => step.end)];
    const which = [...back.map(step => step.piece), start, ...ahead.map(step => step.piece)];
    // Split where the pieces are the foot of a fall rather than its top, or no fall at all, for
    // more than a few metres: a piece or two that is neither, at a corner or a knob, is bridged.
    const sides = which.map(k => gentleHigh(pieces[k]));
    for (let k = 0; k < sides.length; k++) {
      if (sides[k]) continue;
      let end = k;
      while (end < sides.length && !sides[end]) end++;
      const [before, after] = [sides[k - 1], sides[end]];
      if (before && end - k <= 4) for (let m = k; m < end; m++) sides[m] = after || before;
      k = end;
    }
    let line = [];
    which.forEach((_, k) => {
      const gentle = sides[k];
      if (!gentle) {
        if (line.length > 1) lines.push(line);
        line = [];
        return;
      }
      const [from, to] = [chain[k], chain[k + 1]];
      const [ta, tc] = [to.a - from.a, to.c - from.c];
      const length = Math.hypot(ta, tc) || 1;
      const back = { a: (-tc / length) * gentle * 1.5, c: (ta / length) * gentle * 1.5 };
      if (!line.length) line.push({ a: from.a + back.a, c: from.c + back.c });
      line.push({ a: to.a + back.a, c: to.c + back.c });
    });
    if (line.length > 1) lines.push(line);
  }
  // Posts along each line no more than 3 m apart, inside the fence, and clear of every way, of the
  // railway and of the dam. The line is smoothed first, as the edge is traced in steps of the grid:
  // laid out a metre at a time and averaged over 9 m, twice, then a point every 2.5 m.
  const resample = (line, spacing) => {
    const out = [line[0]];
    let left = spacing;
    for (let k = 0; k + 1 < line.length; k++) {
      const [p, q] = [line[k], line[k + 1]];
      const length = Math.hypot(q.a - p.a, q.c - p.c);
      let along = left;
      for (; along <= length; along += spacing)
        out.push({ a: p.a + ((q.a - p.a) * along) / length, c: p.c + ((q.c - p.c) * along) / length });
      left = along - length;
    }
    if (left < spacing) out.push(line.at(-1));
    return out;
  };
  const average = line =>
    line.map((_, k) => {
      const near = line.slice(Math.max(0, k - 4), k + 5);
      return {
        a: near.reduce((sum, q) => sum + q.a, 0) / near.length,
        c: near.reduce((sum, q) => sum + q.c, 0) / near.length,
      };
    });
  const smooth = line => resample(average(average(resample(line, 1))), 2.5);
  // Beside the line only up on the top of a cutting or over a tunnel's portal, well above the train.
  const byLine = (x, z) => {
    const { s, distance } = FOOTHILLS.railway.nearest(x, z);
    return distance < 7.5 && terrainHeight(x, z) - footRailLevel(s) < 5;
  };
  const blocked = (a, c) => {
    const [x, z] = FOOTHILLS.at(a, c);
    return (
      Math.hypot(a, c) > FOOTHILLS.radius - 1.5 ||
      byDam(a, c) ||
      byLine(x, z) ||
      WAYS.some(({ path, clear }) => path.isNear(x, z, clear))
    );
  };
  const posts = [];
  for (const line of lines.map(smooth)) {
    let run = [];
    const flush = () => {
      if (run.length > 1) posts.push(run);
      run = [];
    };
    for (let k = 0; k + 1 < line.length; k++) {
      const [p, q] = [line[k], line[k + 1]];
      const count = Math.max(1, Math.ceil(Math.hypot(q.a - p.a, q.c - p.c) / 3));
      for (let m = k ? 1 : 0; m <= count; m++) {
        const [a, c] = [p.a + ((q.a - p.a) * m) / count, p.c + ((q.c - p.c) * m) / count];
        if (blocked(a, c)) flush();
        else run.push(FOOTHILLS.spot(a, c));
      }
    }
    flush();
  }
  // Lines that end near each other are joined, so no gap is left that a car could be caught in or
  // squeeze through, where the ground between stays high and clear of the ways. What is too short
  // to be a rail is left out.
  const gap = (first, second) => Math.hypot(second[0].x - first.at(-1).x, second[0].z - first.at(-1).z);
  const bridges = (p, q) => {
    const length = Math.hypot(q.x - p.x, q.z - p.z);
    if (length < 6) return true;
    if (length > 20) return false;
    for (let t = 0; t <= length; t += 2) {
      const [x, z] = [p.x + ((q.x - p.x) * t) / length, p.z + ((q.z - p.z) * t) / length];
      const { a, c } = FOOTHILLS.local(x, z);
      if (blocked(a, c)) return false;
    }
    return true;
  };
  const flip = line => [...line].reverse();
  for (let joined = true; joined; ) {
    joined = false;
    for (let m = 0; m < posts.length && !joined; m++) {
      for (let k = 0; k < posts.length && !joined; k++) {
        if (m === k) continue;
        const options = [
          [posts[m], posts[k]],
          [posts[m], flip(posts[k])],
          [flip(posts[m]), posts[k]],
        ].sort(([a, b], [c, d]) => gap(a, b) - gap(c, d));
        const [first, second] = options[0];
        if (!bridges(first.at(-1), second[0])) continue;
        const [p, q] = [first.at(-1), second[0]];
        const count = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 3);
        const between = [];
        for (let i = 1; i < count; i++)
          between.push({ x: p.x + ((q.x - p.x) * i) / count, z: p.z + ((q.z - p.z) * i) / count });
        posts[Math.min(m, k)] = [...first, ...between, ...second];
        posts.splice(Math.max(m, k), 1);
        joined = true;
      }
    }
  }
  // Where a join or a knob turns a line back on itself, the post at the turn is left out, and posts
  // are put back between any two left more than 3 m apart.
  const tidy = line => {
    let out = [...line];
    for (let changed = true; changed; ) {
      changed = false;
      for (let k = 1; k + 1 < out.length; k++) {
        const [p, q, r] = [out[k - 1], out[k], out[k + 1]];
        const [ux, uz, vx, vz] = [q.x - p.x, q.z - p.z, r.x - q.x, r.z - q.z];
        if (ux * vx + uz * vz < 0.2 * Math.hypot(ux, uz) * Math.hypot(vx, vz)) {
          out.splice(k, 1);
          changed = true;
          break;
        }
      }
    }
    const filled = [out[0]];
    for (let k = 1; k < out.length; k++) {
      const [p, q] = [out[k - 1], out[k]];
      const count = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 3);
      for (let i = 1; i < count; i++)
        filled.push({ x: p.x + ((q.x - p.x) * i) / count, z: p.z + ((q.z - p.z) * i) / count });
      filled.push(q);
    }
    return filled;
  };
  const length = line =>
    line.reduce((sum, p, k) => (k ? sum + Math.hypot(p.x - line[k - 1].x, p.z - line[k - 1].z) : 0), 0);
  return posts.filter(line => length(line) >= 7.5).map(tidy);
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
  // would be caught against it.
  const h = terrainHeight(x, z);
  for (const reach of [3, 6, 9]) {
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4;
      if (terrainHeight(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach) > h + 0.6 * reach + 0.5) return false;
    }
  }
  return true;
}
