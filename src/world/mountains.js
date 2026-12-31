// The mountains' own ground cover, surfaces and rails, and what they clear away of the valley's (see
// MOUNTAINS in layout.js for the lie of the land, and heightfield.js for its ground).
import { GRAVEL_HALF_WIDTH, MOUNTAINS, OUTER_ROAD, TRACKS, inMountains } from './layout.js';
import { mountainsHold } from './heightfield.js';
import { AXIS, heightField, terrainHeight } from './terrain.js';
import { compiled } from './compiled.js';
import { besideFarRoad } from './farlands.js';
import { ALPINE_CLEARINGS } from './alpine.js';

/** The square the mountains changed the land in. */
const BOX = {
  x0: AXIS[heightField.mountains.ix0],
  x1: AXIS[heightField.mountains.ix1],
  z0: AXIS[heightField.mountains.iz0],
  z1: AXIS[heightField.mountains.iz1],
};

/**
 * True where the mountains take the place of whatever the valley's scenery would put there: on
 * their own ground and in the peaks round it, and along their road up the neck. The valley's trees,
 * rocks and grass are still tried there, from the same run of random numbers as ever, and then left
 * out (see grows in placing.js).
 */
export function mountainsTakes(x, z) {
  if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return false;
  return mountainsHold(x, z) > 0.5 || MOUNTAINS.road.isNear(x, z, 12);
}

/** The mountains' tracks. */
export const MOUNTAIN_TRACKS = TRACKS.filter(track => track.laid === 'mountains');

/**
 * What the tyres are on in the mountains, or null outside them: the snow is packed hard on the road
 * and the tracks, and lies deep everywhere else, and the lake in the cirque is ice, which grips as
 * little as the icy snow on the far peaks.
 */
export function mountainsSurface(x, z) {
  if (!inMountains(x, z, -30)) return null;
  const { a, c } = MOUNTAINS.local(x, z);
  if (MOUNTAINS.offLake(a, c) < 0) return 'snow';
  if (MOUNTAINS.road.isNear(x, z, GRAVEL_HALF_WIDTH + 0.4)) return 'packed';
  if (MOUNTAIN_TRACKS.some(track => track.path.isNear(x, z, 2))) return 'packed';
  return 'drift';
}

/** The roads, each with how far from its middle nothing may stand, and then the tracks. */
const WAYS = [
  { path: MOUNTAINS.road, clear: 5 },
  { path: OUTER_ROAD, clear: 5 },
  ...MOUNTAIN_TRACKS.map(track => ({ path: track.path, clear: 3.6 })),
];

/** True beside the road's climb, where the walls of snow (MOUNTAINS.snowWalls) keep a car on it. */
function byWalls(x, z, reach = 14) {
  const { road, climb, pass } = MOUNTAINS;
  if (Math.abs(x - MOUNTAINS.x + 60) > 220 || z > MOUNTAINS.z + 240 || z < MOUNTAINS.z - 40) return false;
  const { s, distance } = road.nearest(x, z);
  return distance < reach && s > climb.from - 14 && s < pass.s + 14;
}

/**
 * The wooden rails that keep a car from going over an edge, as lines of posts ({ x, z } each, none
 * more than 3 m from the next): wherever gentle ground gives on to a fall of more than two and a half metres
 * steeper than a car can climb back up: round the rim of the cirque, along the tops of the sides of
 * the mines' valley and of the cuttings into the ridge, round the edges of the shelves the road's
 * climb is laid on where its walls of snow stop, and along the summit's top. Where two would end
 * a few metres apart they are joined, and a short one close beside a longer one is left out, so
 * that no gap is left between them that a car could be caught in. They stop short of every
 * road and track that crosses them, and of the walls of snow, which keep a car on the climb
 * themselves. Loaded on a page, where they were worked out ahead of time (see compiled.js), or
 * worked out here.
 */
export const MOUNTAIN_RAILS = compiled?.mountainRails ?? traceEdges();

/** Where the rails run (see MOUNTAIN_RAILS), traced from the ground in the land's frame. */
function traceEdges() {
  const M = MOUNTAINS;
  const STEP = 2;
  /** Steeper than this a car only creeps up, if at all. */
  const STEEP = 0.6;
  /** A fall from higher than this needs a rail. */
  const FALL = 2.5;
  const [a0, a1] = [-M.radius - 6, M.radius + 6];
  const [c0, c1] = [-M.half - M.radius - 6, M.half + M.radius + 6];
  const [na, nc] = [Math.round((a1 - a0) / STEP) + 1, Math.round((c1 - c0) / STEP) + 1];
  const heights = new Float32Array(na * nc);
  for (let i = 0; i < na; i++) {
    for (let j = 0; j < nc; j++) heights[i * nc + j] = terrainHeight(...M.at(a0 + i * STEP, c0 + j * STEP));
  }
  const clampTo = (i, n) => Math.min(n - 1, Math.max(0, i));
  const height = (i, j) => heights[clampTo(i, na) * nc + clampTo(j, nc)];
  // How much more steeply than a car can climb the ground falls away from each point, at its steepest.
  const field = new Float32Array(na * nc);
  const around = [-2, 0, 2]
    .flatMap(di => [-2, 0, 2].map(dj => [di, dj, STEP * Math.hypot(di, dj)]))
    .filter(([di, dj]) => di || dj);
  for (let i = 0; i < na; i++) {
    for (let j = 0; j < nc; j++) {
      let fall = 0;
      for (const [di, dj, apart] of around) fall = Math.max(fall, (height(i, j) - height(i + di, j + dj)) / apart);
      field[i * nc + j] = fall - STEEP;
    }
  }
  const value = (i, j) => field[clampTo(i, na) * nc + clampTo(j, nc)];
  // The line between gentle and steep ground, cell by cell (marching squares), each piece kept
  // where the gentle side is the high one: the top of a fall, not its foot.
  const point = (i, j, di, dj) => {
    const [p, q] = [value(i, j), value(i + di, j + dj)];
    const t = Math.min(1, Math.max(0, p / (p - q)));
    return { a: a0 + (i + di * t) * STEP, c: c0 + (j + dj * t) * STEP, key: `${i + di / 2},${j + dj / 2}` };
  };
  const pieces = [];
  for (let i = 0; i < na - 1; i++) {
    for (let j = 0; j < nc - 1; j++) {
      const corners = [value(i, j) > 0, value(i + 1, j) > 0, value(i + 1, j + 1) > 0, value(i, j + 1) > 0];
      if (corners.every(steep => steep === corners[0])) continue;
      if (M.outside(a0 + i * STEP, c0 + j * STEP) > 2) continue;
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
  const sample = (a, c) => terrainHeight(...M.at(a, c));
  const gentleHigh = ([p, q]) => {
    const [a, c] = [(p.a + q.a) / 2, (p.c + q.c) / 2];
    const [ta, tc] = [q.a - p.a, q.c - p.c];
    const length = Math.hypot(ta, tc) || 1;
    const [na2, nc2] = [-tc / length, ta / length];
    const fieldAt = side => value(Math.round((a + na2 * side - a0) / STEP), Math.round((c + nc2 * side - c0) / STEP));
    const gentle = fieldAt(2) < fieldAt(-2) ? 1 : -1;
    const top = sample(a + na2 * 3 * gentle, c + nc2 * 3 * gentle);
    const below = Math.min(...[3, 6, 9, 12].map(k => sample(a - na2 * k * gentle, c - nc2 * k * gentle)));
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
  // Posts along each line no more than 3 m apart, inside the fence, and clear of every way and of
  // the walls of snow. The line is smoothed first, as the edge is traced in steps of the grid: laid
  // out a metre at a time and averaged over 9 m, twice, then a point every 2.5 m.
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
  const blocked = (a, c) => {
    const [x, z] = M.at(a, c);
    return (
      M.outside(a, c) > -1.5 ||
      byWalls(x, z) ||
      M.offLake(a, c) < 2 ||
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
        else run.push(M.spot(a, c));
      }
    }
    flush();
  }
  // Lines that end near each other are joined, so no gap is left that a car could be caught in or
  // squeeze through, where the ground between stays clear of the ways. What is too short to be a
  // fence is left out.
  const gap = (first, second) => Math.hypot(second[0].x - first.at(-1).x, second[0].z - first.at(-1).z);
  const bridges = (p, q) => {
    const length = Math.hypot(q.x - p.x, q.z - p.z);
    if (length < 6) return true;
    if (length > 20) return false;
    for (let t = 0; t <= length; t += 2) {
      const [x, z] = [p.x + ((q.x - p.x) * t) / length, p.z + ((q.z - p.z) * t) / length];
      const { a, c } = M.local(x, z);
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
        ].sort(([p, q], [r, s]) => gap(p, q) - gap(r, s));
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
    const out = [...line];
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
  // Out on the wild slopes, far from anywhere a car is driven, the edges are left as they are.
  const nearWay = ({ x, z }) => WAYS.some(({ path }) => path.isNear(x, z, 70));
  const long = posts.filter(line => length(line) >= 7.5 && line.some(nearWay)).map(tidy);
  // A short line that comes close to a longer one, round a knob or along a second step of the same
  // edge, is left out: the longer keeps a car from it, and the two would leave a strip between them
  // to be caught in.
  const beside = (line, other) => line.filter(p => other.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 6.5)).length;
  const kept = long.filter(
    line =>
      !long.some(
        other =>
          other !== line &&
          length(other) > length(line) &&
          (beside(line, other) > line.length * 0.6 || (length(line) < 40 && beside(line, other) > 2)),
      ),
  );
  // A line that ends a few metres short of another is carried on to meet it, at the other's
  // nearest post, so the two are one fence with no gap between them.
  for (const line of kept) {
    for (const [end, put] of [
      [() => line.at(-1), post => line.push(post)],
      [() => line[0], post => line.unshift(post)],
    ]) {
      const from = end();
      let nearest = null;
      for (const other of kept) {
        if (other === line) continue;
        for (const post of other) {
          const d = Math.hypot(post.x - from.x, post.z - from.z);
          if (!nearest || d < nearest.d) nearest = { d, post };
        }
      }
      if (!nearest || nearest.d < 0.01 || nearest.d > 6.5) continue;
      const count = Math.ceil(nearest.d / 3);
      for (let i = 1; i <= count; i++) {
        const t = i / count;
        put(
          i === count
            ? nearest.post
            : { x: from.x + (nearest.post.x - from.x) * t, z: from.z + (nearest.post.z - from.z) * t },
        );
      }
    }
  }
  // Where the road to a far land leaves a track, the edge beside the track is banked up and a line
  // begins further on. It is carried on towards the road, as far as its verge, so that it still
  // reaches past where the ground falls away.
  for (const line of kept) {
    for (const [p, q, put] of [
      [line.at(-2), line.at(-1), post => line.push(post)],
      [line[1], line[0], post => line.unshift(post)],
    ]) {
      const step = 2.4 / Math.hypot(q.x - p.x, q.z - p.z);
      for (let i = 1; i <= 3; i++) {
        const [x, z] = [q.x + (q.x - p.x) * step * i, q.z + (q.z - p.z) * step * i];
        const { a, c } = M.local(x, z);
        if (!besideFarRoad(x, z, 14) || besideFarRoad(x, z, 7) || blocked(a, c)) break;
        put({ x, z });
      }
    }
  }
  return kept;
}

/** Every post of the rails along the edges, in cells 20 m across, to find those near a point quickly. */
const RAIL_CELLS = (() => {
  const cells = new Map();
  for (const line of MOUNTAIN_RAILS) {
    for (const p of line) {
      const key = `${Math.floor(p.x / 20)},${Math.floor(p.z / 20)}`;
      cells.set(key, [...(cells.get(key) ?? []), p]);
    }
  }
  return cells;
})();

/** True within `reach` (no more than 20 m) of a post of the rails along the edges. */
export function nearMountainRail(x, z, reach) {
  const [i, j] = [Math.floor(x / 20), Math.floor(z / 20)];
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      for (const p of RAIL_CELLS.get(`${i + di},${j + dj}`) ?? [])
        if (Math.hypot(p.x - x, p.z - z) < reach) return true;
    }
  }
  return false;
}

/**
 * True where something of the mountains' scenery may stand with `room` metres to spare: off the
 * road and the tracks, the lake's ice and the sites, clear of the walls of snow, the rails and
 * the poles, and not at the foot of a bank too steep to drive up, where a car backing away from the
 * bank would be caught against it.
 */
export function mountainsIsClear(x, z, room) {
  const M = MOUNTAINS;
  if (M.road.isNear(x, z, room + 2) || OUTER_ROAD.isNear(x, z, room + 3)) return false;
  if (byWalls(x, z, room + 10)) return false;
  if (MOUNTAIN_TRACKS.some(track => track.path.isNear(x, z, room))) return false;
  const { a, c } = M.local(x, z);
  if (M.offLake(a, c) < room) return false;
  if (M.clearings.some(clearing => Math.hypot(x - clearing.x, z - clearing.z) < clearing.r)) return false;
  // Nor in or by what lives in them: the huts, the lift's pylons, the things by the ways, the animals' ground.
  if (ALPINE_CLEARINGS.some(clearing => Math.hypot(x - clearing.x, z - clearing.z) < clearing.r)) return false;
  if (M.poles.some(pole => Math.hypot(x - pole.x, z - pole.z) < room)) return false;
  // Nor by the heap of ice at the icefall's foot, which is solid.
  if (Math.hypot(x - M.icefall.x, z - M.icefall.z) < room + 14) return false;
  // Nor under the chair lift's cable, which runs straight from one station to the other.
  {
    const { bottom, top } = M.lift;
    const [dx, dz] = [top.x - bottom.x, top.z - bottom.z];
    const t = Math.min(1, Math.max(0, ((x - bottom.x) * dx + (z - bottom.z) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - bottom.x - dx * t, z - bottom.z - dz * t) < room + 8) return false;
  }
  if (nearMountainRail(x, z, Math.min(20, room + 4))) return false;
  const h = terrainHeight(x, z);
  for (const reach of [3, 6, 9]) {
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4;
      if (terrainHeight(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach) > h + 0.75 * reach + 0.5)
        return false;
    }
  }
  return true;
}
