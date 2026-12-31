// Basalt columns: the wall of six-sided pillars, packed like the cells of a comb, that the fall in the
// highlands comes over and that line the river's gut. The lava cooled in them from the top down, so they
// stand side by side in rows, in bundles that have each broken off at a height of their own: steps up and
// steps down, a few snapped off short, here a bundle that leans and there one spread like a fan. Over a
// hollow the ones above hang by nothing, their ends in the air, like the pipes of an organ.
//
// A wall is told of as { length, at, top, foot, rows, brink, under, wet, size, seed }: `at(s)` is where its face runs, `s`
// metres along it, with the direction (nx, nz) that it looks; `top(x, z)` and `foot(x, z)` are how high the ground is
// behind it and before it; `brink(s)` is how far its top stands out over its foot, and `under(s, out)` how high the ends
// that hang there are over the ground `out` metres from the wall; `wet(s)` is how wet it is, from 0 to 1.
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { Faces } from './highlands-faces.js';

/** How wide a column is from its middle to a corner. Larger than life, as the animals are, to be told apart from the track. */
export const COLUMN = 0.88;
/** How long a column is between two of its joints. */
const JOINT = 1.3;

const TONES = ['#504d4e', '#454345', '#5a5655', '#4c494a', '#605a57'].map(tone => new THREE.Color(tone));
const DARK = new THREE.Color('#2b292c');
const WET = new THREE.Color('#33353a');
const RUST = new THREE.Color('#6e5a4a');
const MOSS = new THREE.Color('#8e9b38');
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

/** Which bundle of columns a place along a wall is in: they are four to nine metres wide, and those behind lie a little on from those in front. */
const bundleAt = (s, row, seed) =>
  Math.floor(s / 6.2 + row * 0.23 + (valueNoise(s / 9, row * 0.6, seed + 11) - 0.5) * 1.4);

/**
 * Where the columns of a wall stand, a list of { x, z, low, high, row, s, out, hangs, turn, lean: [x, z] }: `low` and `high` are the
 * heights of its two ends, and `lean` how far its top stands from over its foot.
 */
export function columnsOf(wall) {
  const { length, at, top, foot, rows = 3, brink = () => 0, under = () => 0, size = COLUMN, seed = 1 } = wall;
  const [along, back] = [size * Math.sqrt(3), size * 1.5];
  const random = createRandom(seed * 977 + 5);
  const columns = [];
  let furthest = 0;
  for (let s = 0; s <= length; s += 2) furthest = Math.max(furthest, brink(s));
  for (let row = -Math.ceil(furthest / back); row < rows; row++) {
    const shift = Math.abs(row % 2) ? along / 2 : 0;
    const off = -row * back;
    for (let s = shift; s <= length; ) {
      const p = at(s);
      const out = off + (random() - 0.5) * 0.14;
      const [x, z] = [p.x + p.nx * out, p.z + p.nz * out];
      // Round the inside of a bend a row further out is shorter, and has fewer in it.
      const q = at(Math.min(length, s + 1));
      const turned = 1 + off * ((q.nx - p.nx) * (q.x - p.x) + (q.nz - p.nz) * (q.z - p.z));
      const here = s;
      s += along / Math.max(0.5, turned);
      const [chance, chip, twist] = [random(), random(), random()];
      const hangs = off > size;
      if (hangs && off > brink(here)) continue;
      const ground = foot(x, z);
      const whole = top(x, z);
      const tall = whole - ground;
      if (tall < 0.8) continue;
      // Every bundle has broken off at a height of its own, the ones in front lower than those behind.
      const bundle = bundleAt(here, row, seed);
      const own = valueNoise(bundle * 3.7 + 0.5, row * 1.9 + 7.5, seed + 3);
      const steps =
        hangs || brink(here) > size
          ? own * 1.1
          : own * lerp(0.44, 0.1, clamp(row / Math.max(1, rows - 1), 0, 1)) * tall;
      let high = whole - Math.round(steps / JOINT) * JOINT * 0.98 + (chip - 0.5) * 0.35 - (chance < 0.22 ? JOINT : 0);
      if (row === 0 && !hangs && brink(here) < size && chance > 0.93) high = ground + tall * (0.12 + 0.3 * chip);
      const low = hangs ? ground + under(here, off) + own * 1.7 + chip * 0.8 : ground - 0.7;
      // A few bundles lean together, and one in four is spread out like a fan from its foot.
      const kind = valueNoise(bundle * 5.3 + 0.5, 4.5, seed + 5);
      const within = here / 6.2 - Math.floor(here / 6.2) - 0.5;
      const over = row > 1 || hangs ? 0 : kind > 0.72 ? within * 0.32 : kind < 0.2 ? 0.1 * (own - 0.5) * 2 : 0;
      const forward = row > 1 || hangs ? 0 : kind < 0.3 ? 0.045 : 0;
      const reach = high - low;
      columns.push({
        x,
        z,
        low,
        high: Math.max(high, low + 0.5),
        row,
        s: here,
        out: off,
        hangs,
        turn: (twist - 0.5) * 0.16,
        lean: [(p.nx * forward - p.nz * over) * reach, (p.nz * forward + p.nx * over) * reach],
        nx: p.nx,
        nz: p.nz,
      });
    }
  }
  return columns;
}

/** Writes a wall of columns into `faces`, a slice at a time (see core/slices.js). Gives back the columns. */
export function* layColumns(wall, faces) {
  const { seed = 1, size: whole = COLUMN, wet = () => 0, brink = () => 0 } = wall;
  const columns = columnsOf(wall);
  const random = createRandom(seed * 31 + 11);
  const [color, shade] = [new THREE.Color(), new THREE.Color()];
  const out = new THREE.Vector3();
  for (const [k, column] of columns.entries()) {
    if (k % 60 === 59) yield 'columns';
    const { x, z, low, high, row, s, hangs, turn, lean, nx, nz } = column;
    const facingOut = Math.atan2(nx, nz);
    const size = whole * (0.95 + random() * 0.09);
    const corners = Array.from({ length: 6 }, (_, i) => {
      const a = facingOut + turn + ((i + 0.5) * Math.PI) / 3;
      const reach = size * (0.94 + random() * 0.1);
      return [Math.sin(a) * reach, Math.cos(a) * reach];
    });
    const damp = wet(s);
    // Each is of its own grey, and those of a bundle are of much the same one.
    const tone =
      TONES[
        Math.floor(clamp(valueNoise(s / 6.2, row * 0.7, seed + 8) * 0.8 + random() * 0.3, 0, 0.999) * TONES.length)
      ];
    // One joint or two show as a line where the pieces have shifted a little on each other.
    const joints = row > 1 && !hangs ? 1 : clamp(Math.round((high - low) / 5), 1, 3);
    const levels = Array.from({ length: joints + 1 }, (_, j) =>
      j && j < joints ? lerp(low, high, (j + (random() - 0.5) * 0.5) / joints) : j ? high : low,
    );
    const at = ([cx, cz], y) => {
      const t = (y - low) / (high - low);
      return { x: x + cx + lean[0] * t, y, z: z + cz + lean[1] * t };
    };
    // Of those behind, only what stands over the ones before them is ever seen.
    const hidden = row > 1 && !hangs && brink(s) < 1 ? low + (high - low) * 0.42 : -Infinity;
    for (let j = 0; j < joints; j++) {
      const [sx, sz] = j ? [(random() - 0.5) * 0.09, (random() - 0.5) * 0.09] : [0, 0];
      color.copy(tone).multiplyScalar(0.82 + random() * 0.14);
      if (random() < 0.08) color.lerp(RUST, 0.25);
      color.lerp(WET, damp * 0.7);
      for (let i = 0; i < 6; i++) {
        const [a, b] = [corners[i], corners[(i + 1) % 6]];
        out.set(a[0] + b[0], 0, a[1] + b[1]).normalize();
        // The sides that look into the rock are never seen.
        if (out.x * nx + out.z * nz < -0.2) continue;
        const [y0, y1] = [Math.max(hidden, levels[j]), levels[j + 1]];
        // Dark where it goes down between the others and at its foot, where the wall is always wet.
        shade.copy(color).lerp(DARK, hangs ? 0.12 : clamp(0.55 - (y0 - low) * 0.12, 0, 0.55));
        const [p, q] = [
          [a[0] + sx, a[1] + sz],
          [b[0] + sx, b[1] + sz],
        ];
        faces.quad(at(p, y0), at(q, y0), at(q, y1), at(p, y1), [shade, shade, color, color], out);
      }
    }
    // Its two ends: the top, with moss on it where it has stood long enough to hold any, and the broken end of one that hangs.
    const mossy = random() < (row > 1 ? 0.8 : 0.35);
    color
      .copy(tone)
      .multiplyScalar(1.15)
      .lerp(WET, damp * 0.5);
    if (mossy) color.lerp(MOSS, 0.8);
    for (const [y, way, paint] of [
      [high, UP, color],
      ...(hangs ? [[low, DOWN, shade.copy(tone).multiplyScalar(0.7 + random() * 0.3)]] : []),
    ]) {
      // One corner of it chipped a little lower than the rest.
      const rim = corners.map((corner, i) => at(corner, y - (i === 0 ? 0.12 : 0)));
      for (let i = 1; i < 5; i++) faces.triangle(rim[0], rim[i], rim[i + 1], paint, way);
    }
  }
  return columns;
}

/**
 * The same wall for far away: one skin with an upright fold for every bundle and its own height to each, from the columns that
 * layColumns gave back.
 */
export function layFarColumns({ length, at, foot, wet = () => 0, seed = 1 }, columns, faces) {
  const every = 3.1;
  const count = Math.ceil(length / every);
  const heads = Array.from({ length: count + 1 }, () => ({ high: -Infinity, low: Infinity, out: 0 }));
  for (const { s, high, low, out, hangs, row } of columns) {
    if (row > 1) continue;
    const head = heads[Math.min(count, Math.round(s / every))];
    head.high = Math.max(head.high, high - (row === 0 ? 0.3 : 0.8));
    if (hangs && out > head.out) Object.assign(head, { out, low });
  }
  let before = null;
  for (let k = 0; k <= count; k++) {
    const s = Math.min(length, k * every);
    const p = at(s);
    const { high, low, out } = heads[k];
    if (high === -Infinity) {
      before = null;
      continue;
    }
    const step = (k % 2 ? 0.5 : -0.4) + out;
    const color = TONES[Math.floor(valueNoise(k * 0.8, 3, seed) * 4.99)].clone().lerp(WET, wet(s) * 0.7);
    const put = (ahead, y) => ({ x: p.x + p.nx * ahead, y, z: p.z + p.nz * ahead });
    const ground = foot(p.x + p.nx, p.z + p.nz) - 0.6;
    // Under a brink the wall goes back in to its foot.
    const now = [
      put(0.6, ground),
      put(0.4, out ? low : (ground + high) / 2),
      put(step, out ? low : (ground + high) / 2),
      put(step, high),
      put(-5, high + 0.5),
    ];
    if (before) {
      const way = { x: p.nx, y: 0.15, z: p.nz };
      for (let i = 0; i < now.length - 1; i++) {
        if (i === 1 && !out && !before.out) continue;
        const paint = i === 1 ? DARK : i === 3 ? MOSS : i === 0 ? color.clone().lerp(DARK, 0.35) : color;
        faces.quad(before.row[i], now[i], now[i + 1], before.row[i + 1], paint, i === 1 ? DOWN : i === 3 ? UP : way);
      }
    }
    before = { row: now, out };
  }
}

/** How wet a wall is `off` metres to the side of a fall that comes over it. */
export const wetBeside = off => 1 - smoothstep(Math.abs(off), 5, 17);

/**
 * Where the pieces that have come off lie at the foot of a wall: { x, z, long, turn, tip, size }, short lengths of column on their
 * sides, more of them where more has gone. `clear(x, z)` says where none may lie.
 */
export function fallenColumns({ length, at, seed = 1 }, { count, reach = 6, clear = () => false }) {
  const random = createRandom(seed * 53 + 29);
  const fallen = [];
  for (let tries = 0; fallen.length < count && tries < count * 6; tries++) {
    const p = at(random() * length);
    const out = 0.8 + random() ** 1.6 * reach;
    const [x, z] = [p.x + p.nx * out, p.z + p.nz * out];
    const piece = {
      x,
      z,
      long: 0.9 + random() * 1.7,
      turn: random() * Math.PI * 2,
      tip: (random() - 0.5) * 0.5,
      size: 0.85 + random() * 0.3,
    };
    if (!clear(x, z)) fallen.push(piece);
  }
  return fallen;
}

/** One length of column on its side, one metre long and with its middle on the ground at (0, 0, 0): many are drawn from it. */
export function fallenGeometry() {
  const faces = new Faces();
  const out = new THREE.Vector3();
  const wide = COLUMN * 0.8;
  const ring = end =>
    Array.from({ length: 6 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 3;
      return {
        x: end / 2 + (end * Math.cos(a) * 0.12) / 2,
        y: Math.cos(a) * wide + wide * 0.7,
        z: Math.sin(a) * wide,
      };
    });
  const [one, two] = [ring(-1), ring(1)];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    out.set(0, one[i].y + one[j].y - wide * 1.4, one[i].z + one[j].z);
    faces.quad(one[i], one[j], two[j], two[i], TONES[i % 3], out);
  }
  for (const [end, way] of [
    [one, -1],
    [two, 1],
  ]) {
    out.set(way, 0, 0);
    for (let i = 1; i < 5; i++) faces.triangle(end[0], end[i], end[i + 1], TONES[4], out);
  }
  return faces.geometry();
}
