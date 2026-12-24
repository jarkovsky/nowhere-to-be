// The rock town's own ground cover, and what it clears away of the valley's (see ROCKTOWN in
// layout.js for the lie of the land, and heightfield.js for its ground).
import { besideFarRoad } from './farlands.js';
import { RIVERS, ROCKTOWN, SPANS, TRACKS, OUTER_ROAD, WINCH_ANCHORS } from './layout.js';
import { rocktownHold } from './heightfield.js';
import { AXIS, heightBeforeEast, heightField, terrainHeight } from './terrain.js';
import { compiled } from './compiled.js';

/** The square the rock town changed the land in. */
const BOX = {
  x0: AXIS[heightField.rocktown.ix0],
  x1: AXIS[heightField.rocktown.ix1],
  z0: AXIS[heightField.rocktown.iz0],
  z1: AXIS[heightField.rocktown.iz1],
};

/**
 * True where the rock town takes the place of whatever the valley's scenery would put there: on
 * its own ground and in the mountains round it, and along its road where that runs through the
 * valley. The valley's trees, rocks and grass are still tried there, from the same run of random
 * numbers as ever, and then left out (see grows in placing.js).
 */
export function rocktownTakes(x, z) {
  if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return false;
  return rocktownHold(x, z) > 0.5 || ROCKTOWN.road.isNear(x, z, 12);
}

const OWN_TRACKS = TRACKS.filter(track => track.laid === 'rocktown');

/**
 * The wooden rail along the edge of the plateau, as lines of posts ({ x, z } each, none more than
 * 3.2 m from the next): along the top of the scarp from the land's fence round to it again, in
 * along the rims of the clefts and of the beck's notch to where their walls are too low to be a
 * fall, and round the high ground at the land's west edge, where the valley's mountains come down
 * into it. It is found from the ground itself: where ground high above the heath, and gentle, gives
 * on to ground falling away more steeply than any track, the rail stands a metre and a half back
 * from the edge, and it stops short of every way that comes up on to the plateau. Where the crest of a cleft's wall is thin, with the ground falling away steeply beyond it, a line stands along the crest, and another round the top of each half of the spur's rib of rock. Two lines never
 * end closer together than a car could be caught between. Loaded on a page, where it was worked
 * out ahead of time (see compiled.js), or worked out here.
 */
export const ROCK_RAILS = compiled?.rockRails ?? traceRails();

/** Where the rail runs (see ROCK_RAILS), traced from the ground. */
function traceRails() {
  const STEP = 2;
  const STEEP = 0.75;
  /** How far a car would have to fall for the edge to need a rail: no less than off a slab of the hard trail. */
  const FALL = 5.5;
  const high = ROCKTOWN.heath + 3 + 18;
  const [a0, a1, c0, c1] = [-ROCKTOWN.radius - 12, ROCKTOWN.radius + 12, -ROCKTOWN.radius - 12, ROCKTOWN.radius + 12];
  const [na, nc] = [Math.round((a1 - a0) / STEP) + 1, Math.round((c1 - c0) / STEP) + 1];
  const heights = new Float32Array(na * nc);
  for (let i = 0; i < na; i++) {
    for (let j = 0; j < nc; j++) heights[i * nc + j] = terrainHeight(...ROCKTOWN.at(a0 + i * STEP, c0 + j * STEP));
  }
  const height = (i, j) => heights[clampIndex(i, na) * nc + clampIndex(j, nc)];
  // How much more steeply than any track the ground falls away from each point, at its steepest.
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
  const value = (i, j) => field[clampIndex(i, na) * nc + clampIndex(j, nc)];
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
      // Most cells are all gentle or all steep, with nothing to trace.
      if (corners.every(steep => steep === corners[0])) continue;
      const edges = [
        [i, j, 1, 0],
        [i + 1, j, 0, 1],
        [i, j + 1, 1, 0],
        [i, j, 0, 1],
      ];
      // The edges round the cell in order, each between two corners: bottom, right, top and left.
      const cut = [0, 1, 2, 3].filter(k => corners[k] !== corners[(k + 1) % 4]).map(k => edges[k]);
      for (let k = 0; k + 1 < cut.length; k += 2) pieces.push([point(...cut[k]), point(...cut[k + 1])]);
    }
  }
  const gentleHigh = ([p, q]) => {
    const [a, c] = [(p.a + q.a) / 2, (p.c + q.c) / 2];
    const [ta, tc] = [q.a - p.a, q.c - p.c];
    const length = Math.hypot(ta, tc) || 1;
    const [na2, nc2] = [-tc / length, ta / length];
    const sample = side => terrainHeight(...ROCKTOWN.at(a + na2 * side, c + nc2 * side));
    const fieldAt = side => {
      const [i, j] = [Math.round((a + na2 * side - a0) / STEP), Math.round((c + nc2 * side - c0) / STEP)];
      return value(i, j);
    };
    const gentle = fieldAt(2) < fieldAt(-2) ? 1 : -1;
    const top = sample(3 * gentle);
    const below = Math.min(...[3, 6, 9, 12].map(k => sample(-k * gentle)));
    return top > high && top - below > FALL ? gentle : 0;
  };
  // The pieces joined end to end into lines, each point a metre and a half back from the edge.
  const ends = new Map();
  pieces.forEach((piece, n) => {
    for (const end of piece) ends.set(end.key, [...(ends.get(end.key) ?? []), n]);
  });
  const used = new Uint8Array(pieces.length);
  const lines = [];
  for (let start = 0; start < pieces.length; start++) {
    if (used[start]) continue;
    // Walk one way from this piece, then the other, to the ends of its line.
    const walk = key => {
      const out = [];
      for (;;) {
        const next = (ends.get(key) ?? []).find(n => !used[n]);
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
    const sides = which.map(n => gentleHigh(pieces[n]));
    for (let k = 0; k < sides.length; k++) {
      if (sides[k]) continue;
      let end = k;
      while (end < sides.length && !sides[end]) end++;
      const [before, after] = [sides[k - 1], sides[end]];
      if (before && end - k <= 4) for (let m = k; m < end; m++) sides[m] = after || before;
      k = end;
    }
    let line = [];
    which.forEach((n, k) => {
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
  // Posts along each line no more than 3.2 m apart, inside the fence and clear of every way. The
  // line is smoothed first, as the edge is traced in steps of the grid.
  const ways = [ROCKTOWN.road, OUTER_ROAD, ...OWN_TRACKS.map(track => track.path)];
  const inside = ROCKTOWN.radius + 1.5;
  const posts = [];
  const smooth = line =>
    line.map((p, k) => {
      const near = line.slice(Math.max(0, k - 2), k + 3);
      return {
        a: near.reduce((sum, q) => sum + q.a, 0) / near.length,
        c: near.reduce((sum, q) => sum + q.c, 0) / near.length,
      };
    });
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
        const [x, z] = ROCKTOWN.at(a, c);
        if (Math.hypot(a, c) > inside || ways.some(way => way.isNear(x, z, 6))) flush();
        else run.push({ x, z });
      }
    }
    flush();
  }
  // Round the top of each half of the rib of rock the cutting divides, 3.2 m in from its edge, so no car hangs over it against the rail: the
  // hard trail runs along its foot, and a car steered up the bank beside it would go over the top.
  for (const run of ribRuns()) {
    let piece = [];
    for (const p of [...run, null]) {
      if (p && !ways.some(way => way.isNear(p.x, p.z, way === ROCKTOWN.paths.crawl ? 14 : 6))) {
        piece.push({ ...p, crest: true });
      } else {
        if (piece.length > 1) posts.push(piece);
        piece = [];
      }
    }
  }
  // Along the crest of each cleft's walls where the ground beyond falls away steeply: a car that
  // climbs the wall would go over the top of it, and a crest as thin as that is steep on both
  // sides, so the lines above, which follow the top of a fall from gentle ground, miss it.
  const placed = posts.flat();
  for (const run of crestRuns(ways, 2)) {
    // Where a line above already stands, it is left to that.
    let piece = [];
    for (const p of [...run, null]) {
      if (p && !placed.some(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 2.2 * 2.2)) piece.push({ ...p, crest: true });
      else {
        if (piece.length > 1) posts.push(piece);
        piece = [];
      }
    }
  }
  // Lines that end near each other are joined, so no gap is left that a car could be caught in or
  // squeeze through: across a corner of the plateau where the ground between stays high, and
  // clear of the ways. What is too short to be a rail is left out.
  const bridges = (p, q) => {
    const length = Math.hypot(q.x - p.x, q.z - p.z);
    if (length < 8) return true;
    if (length > 30) return false;
    for (let t = 0; t <= length; t += 2) {
      const [x, z] = [p.x + ((q.x - p.x) * t) / length, p.z + ((q.z - p.z) * t) / length];
      if (terrainHeight(x, z) < high || ways.some(way => way.isNear(x, z, 6))) return false;
    }
    return true;
  };
  const flip = line => [...line].reverse();
  for (let joined = true; joined; ) {
    joined = false;
    for (let m = 0; m < posts.length && !joined; m++) {
      for (let n = 0; n < posts.length && !joined; n++) {
        if (m === n) continue;
        // Either end of one to either end of the other, nearest first.
        const options = [
          [posts[m], posts[n]],
          [posts[m], flip(posts[n])],
          [flip(posts[m]), posts[n]],
        ].sort(([a, b], [c, d]) => gap(a, b) - gap(c, d));
        const [first, second] = options[0];
        if (!bridges(first.at(-1), second[0])) continue;
        const [p, q] = [first.at(-1), second[0]];
        const count = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 3);
        const between = [];
        for (let k = 1; k < count; k++)
          between.push({ x: p.x + ((q.x - p.x) * k) / count, z: p.z + ((q.z - p.z) * k) / count });
        posts[Math.min(m, n)] = [...first, ...between, ...second];
        posts.splice(Math.max(m, n), 1);
        joined = true;
      }
    }
  }
  return posts
    .filter(line => line.length >= 12 || line.some(p => p.crest))
    .map(line => line.map(({ x, z }) => ({ x, z })));
}

/** Runs of posts, 3 m apart, round the top of each half of the spur's rib of rock, a side at a time. */
function ribRuns() {
  const { spur } = ROCKTOWN;
  const [near, far] = spur.reach;
  const edge = spur.through / 2 - 2 - 3.2;
  const reach = 10.5 + 3.2;
  const runs = [];
  for (const [a0, a1] of [
    [far + 3.2, spur.a - reach],
    [spur.a + reach, near - 3.2],
  ]) {
    const corners = [
      [a0, spur.c - edge],
      [a1, spur.c - edge],
      [a1, spur.c + edge],
      [a0, spur.c + edge],
    ];
    for (let k = 0; k < 4; k++) {
      const [p, q] = [corners[k], corners[(k + 1) % 4]];
      const count = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3);
      const run = [];
      for (let m = 0; m <= count; m++) {
        const [x, z] = ROCKTOWN.at(p[0] + ((q[0] - p[0]) * m) / count, p[1] + ((q[1] - p[1]) * m) / count);
        run.push({ x, z });
      }
      runs.push(run);
    }
  }
  return runs;
}

/**
 * Runs of posts along the crest of the walls of each cleft, wherever the ground beyond the crest
 * falls away by more than `fall` metres within a few more, and by more than 0.6 over some 4 m of
 * it, so that no car is left to climb a low wall and go over the top of it. They stand a little
 * inboard of the crest, and break where a way comes within 6 m or the fence is.
 */
function crestRuns(ways, fall) {
  const runs = [];
  const inside = ROCKTOWN.radius + 1.5;
  for (const cleft of ROCKTOWN.clefts) {
    for (const side of [-1, 1]) {
      let run = [];
      // Where the crest stops being an edge, the line goes on for a few metres at the same distance from the cleft, so a car doesn't go round its end.
      const place = (s, crest) => {
        const p = cleft.path.at(Math.min(cleft.path.length, Math.max(0, s)));
        const [x, z] = [p.x - p.dz * side * (crest - 0.7), p.z + p.dx * side * (crest - 0.7)];
        return Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z) < inside && !ways.some(way => way.isNear(x, z, 6))
          ? { x, z, s, crest }
          : null;
      };
      const close = () => {
        if (run.length > 1) {
          const [first, last] = [run[0], run.at(-1)];
          const before = [1, 2, 3].map(k => place(first.s - 2 * k, first.crest));
          const after = [1, 2, 3].map(k => place(last.s + 2 * k, last.crest));
          const [head, tail] = [before.findIndex(q => !q), after.findIndex(q => !q)];
          run = [...before.slice(0, head < 0 ? 3 : head).reverse(), ...run, ...after.slice(0, tail < 0 ? 3 : tail)];
          runs.push(run);
        }
        run = [];
      };
      for (let s = 0; s <= cleft.path.length; s += 2) {
        const p = cleft.path.at(s);
        const [nx, nz] = [-p.dz * side, p.dx * side];
        const height = t => terrainHeight(p.x + nx * t, p.z + nz * t);
        let [crest, top] = [cleft.half - 3, -Infinity];
        for (let t = cleft.half - 3; t <= cleft.half + 20; t += 0.5) {
          if (height(t) > top) [crest, top] = [t, height(t)];
        }
        let [lowest, steepest] = [Infinity, 0];
        for (let t = crest + 1; t <= crest + 16; t += 1) {
          lowest = Math.min(lowest, height(t));
          steepest = Math.max(steepest, (height(t - 1) - height(t + 3)) / 4);
        }
        const [x, z] = [p.x + nx * (crest - 0.7), p.z + nz * (crest - 0.7)];
        const edge =
          crest < cleft.half + 19.5 &&
          top - lowest > fall &&
          steepest > 0.45 &&
          Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z) < inside &&
          !ways.some(way => way.isNear(x, z, 6));
        if (edge) run.push({ x, z, s, crest });
        else close();
      }
      close();
    }
  }
  // No two posts of a run more than 3 m apart.
  return runs.map(run => {
    const dense = [run[0]];
    for (const q of run.slice(1)) {
      const p = dense.at(-1);
      const count = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 3);
      for (let k = 1; k <= count; k++) {
        dense.push({ x: p.x + ((q.x - p.x) * k) / count, z: p.z + ((q.z - p.z) * k) / count });
      }
    }
    return dense;
  });
}

/** How far the end of one line of posts is from the start of another. */
function gap(first, second) {
  const [p, q] = [first.at(-1), second[0]];
  return Math.hypot(q.x - p.x, q.z - p.z);
}

function clampIndex(i, n) {
  return Math.min(n - 1, Math.max(0, i));
}
const OWN_BECKS = RIVERS.filter(river => river.id.startsWith('rock'));
const OWN_SPANS = SPANS.filter(span => span.laid === 'rocktown');

/** The rail's posts in 20 m squares, to find those near a point. */
const RAIL_POSTS = (() => {
  const squares = new Map();
  const key = (x, z) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
  for (const line of ROCK_RAILS) {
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
 * True in the rock town where one of its own trees or rocks may stand, or anything else built
 * there that is solid: on dry ground, `room` metres from its tracks and a few more from its road,
 * off the beds of its becks and the floors of its clefts, clear of its bridges, its clearings, the
 * winch anchors by the hard trail and the rail along the plateau's edge, and not so near the foot
 * of a bank too steep to drive that a car could be caught between the two.
 */
export function rocktownIsClear(x, z, room) {
  if (ROCKTOWN.wet(x, z) < 3) return false;
  if (ROCKTOWN.road.isNear(x, z, room + 2) || OUTER_ROAD.isNear(x, z, room + 3)) return false;
  if (OWN_TRACKS.some(track => track.path.isNear(x, z, room))) return false;
  if (OWN_BECKS.some(river => river.path.isNear(x, z, river.id === 'rockbeck' ? 14 : 6))) return false;
  if (ROCKTOWN.clefts.some(cleft => cleft.path.isNear(x, z, cleft.half + 1))) return false;
  if (OWN_SPANS.some(span => Math.hypot(x - span.x, z - span.z) < span.length / 2 + 10)) return false;
  if (ROCKTOWN.clearings.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r)) return false;
  if (WINCH_ANCHORS.some(anchor => (x - anchor.x) ** 2 + (z - anchor.z) ** 2 < 6 * 6)) return false;
  if (RAIL_POSTS.near(x, z, 8)) return false;
  // Nor at the foot of a bank too steep to drive up, where a car backing away from the bank
  // would be caught against it: by the land as it was before the road to a far land was cut
  // through it, which moves nothing that stood here.
  const h = heightBeforeEast(x, z);
  for (const reach of [3, 6, 9]) {
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4;
      if (heightBeforeEast(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach) > h + 0.75 * reach + 0.5)
        return false;
    }
  }
  return true;
}
