// The rails along the tops of falls a car could go over, traced from the ground: the foothills' (see
// FOOT_RAILS in foothills.js) and the island's sea cliffs (see ISLAND_RAILS in island.js).
import { terrainHeight } from './terrain.js';

/**
 * Lines of posts ({ x, z } each, none more than 3.2 m from the next) a metre and a half back from
 * the top of every fall in a land of more than `FALL` metres steeper than a car can drive back up,
 * traced from the ground. The land is laid out in its own frame: `at(a, c)` is where its point
 * (a, c) is, as [x, z], and `local(x, z)` the other way, as { a, c }; it is traced `reach` either
 * way from its middle. No post stands where `blocked(a, c, x, z)` holds: off the land, on a way or
 * wherever else a rail of its own, or none, is wanted.
 */
export function traceRails({ at, local, reach, blocked }) {
  const STEP = 2;
  /** Steeper than this a car only creeps up, if at all. */
  const STEEP = 0.6;
  /** A fall from higher than this needs a rail. */
  const FALL = 3;
  const [a0, c0] = [-reach, -reach];
  const n = Math.round((2 * reach) / STEP) + 1;
  const heights = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) heights[i * n + j] = terrainHeight(...at(a0 + i * STEP, c0 + j * STEP));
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
  const sample = (a, c) => terrainHeight(...at(a, c));
  const spot = (a, c) => ({ x: at(a, c)[0], z: at(a, c)[1] });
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
  const stopped = (a, c) => blocked(a, c, ...at(a, c));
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
        if (stopped(a, c)) flush();
        else run.push(spot(a, c));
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
      const { a, c } = local(x, z);
      if (stopped(a, c)) return false;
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
