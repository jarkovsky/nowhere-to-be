// The canyonlands' walls of rock: the rim, the buttes and mesas, the fins and the slot's two sides, all built from one
// thing, a wall along a line on the ground, with its beds at the heights of canyonlands-beds.js.
//
// From the foot up it is what such a wall is in the country it is traced from: a slope of red shale and fallen stone,
// the pale ledge that juts out over it, a sheer wall split from top to bottom into columns, three thin ledges, and bare
// rock that rounds off like a loaf. Where a wall is lower than that it just ends sooner, flat on top. Nothing here knows of the land's plan or its ground:
// the land's own file gives the lines, and adds its `level` to the heights by where it puts the mesh.
//
// A wall is a grid: a column of corners for every joint and every face between two, a row for every line of the beds.
// Two rows at the same height are a step. Every face is the colour of its bed alone, so that the lines stay sharp, and
// the light runs smoothly over what is nearly flat and breaks at the edges.
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { BEDS, DUST, VARNISH, bedAt } from './canyonlands-beds.js';

/** How deep the groove along the foot of a bed is worn in, and how tall it is. */
const GROOVE = 0.36;
const TALL = 0.42;
/** Faces that meet at less than this are lit as one: the cosine of 34 degrees. */
const SMOOTH = Math.cos((34 * Math.PI) / 180);

const colors = new Map();
const swatch = hex => {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex));
  return colors.get(hex);
};

// --- The line a wall runs along ------------------------------------------------------------------

/**
 * A line on the ground as { length, at(s) }, at(s) giving [x, z, outX, outZ]: the place `s` metres along `points` ([x, z]
 * each), its corners rounded, and which way is out of the rock there, to the right of the way it runs. A `closed` one is
 * taken so that out is away from what it goes round, whichever way round its points are given.
 */
export function wallLine(points, closed = false) {
  let line = points.map(([x, z]) => [x, z]);
  if (closed) {
    let area = 0;
    line.forEach(([x, z], i) => {
      const [nx, nz] = line[(i + 1) % line.length];
      area += x * nz - nx * z;
    });
    if (area > 0) line.reverse();
  }
  // Each corner is cut off twice, which leaves it round.
  for (let k = 0; k < 3; k++) {
    const cut = [];
    const count = closed ? line.length : line.length - 1;
    if (!closed) cut.push(line[0]);
    for (let i = 0; i < count; i++) {
      const [a, b] = [line[i], line[(i + 1) % line.length]];
      cut.push([lerp(a[0], b[0], 0.25), lerp(a[1], b[1], 0.25)], [lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.75)]);
    }
    if (!closed) cut.push(line.at(-1));
    line = cut;
  }
  if (closed) line.push(line[0]);
  const along = [0];
  for (let i = 1; i < line.length; i++) {
    along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  }
  const length = along.at(-1);
  const spot = s => {
    const t = closed ? ((s % length) + length) % length : clamp(s, 0, length);
    let [low, high] = [0, along.length - 1];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (along[middle] <= t) low = middle;
      else high = middle;
    }
    const share = (t - along[low]) / (along[high] - along[low] || 1);
    return [lerp(line[low][0], line[high][0], share), lerp(line[low][1], line[high][1], share)];
  };
  return {
    length,
    closed,
    at(s) {
      const [x, z] = spot(s);
      const [a, b] = [spot(s - 2), spot(s + 2)];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const long = Math.hypot(dx, dz) || 1;
      return [x, z, -dz / long, dx / long];
    },
  };
}

// --- The rows: how far out of its line a wall stands at each height ---------------------------------

/**
 * The rows of a wall `top` metres high, from its foot up: { y, out, dent }, how far it stands out of its line there, and
 * how deep a groove it lies in. `talus` is how far the slope at its foot runs out for each metre it is high,
 * `round` how far its slickrock lies back, 0 for a wall sheer to its top, and `ledge` how far the pale one juts out.
 */
function rowsOf({ top, foot, talus, round, ledge, plain }) {
  const rows = [];
  const row = (y, out, dent = 0) => {
    if (y <= top + 1e-6) rows.push({ y, out, dent });
  };
  /** A groove along the foot of the bed that starts at `y`, where the wall stands `out`. */
  const groove = (y, out, deep = GROOVE) => {
    row(y, out);
    if (!plain) {
      row(y + 0.02, out, deep);
      row(y + TALL, out, deep * 0.9);
      row(y + TALL + 0.05, out);
    }
  };
  // The slope: red beds that lie back, two small steps in them.
  row(foot, 1.3 + (9 - foot) * talus);
  row(3, 1.5 + 6 * talus);
  row(3.05, 1.1 + 5.7 * talus);
  row(4, 0.9 + 5 * talus);
  row(5.6, 0.7 + 3.4 * talus);
  row(7.4, 0.5 + 1.5 * talus);
  row(7.5, 0.1 + 1.2 * talus);
  row(8.95, 0.1 + 0.2 * talus, plain ? 0 : 0.4);
  // The pale ledge juts out over it.
  row(9, 0.35 + 1.4 * ledge);
  row(10, 0.35 + 1.6 * ledge);
  row(10.8, 0.35 + 1.5 * ledge);
  row(11, 0.35 + 1.2 * ledge);
  row(11.05, 0.35, plain ? 0 : 0.2);
  // The great wall.
  if (!plain) row(14.1, 0.1);
  groove(17, 0);
  row(18.2, -0.05);
  if (!plain) row(22.4, -0.15);
  row(27, -0.3);
  groove(28, -0.35);
  if (!plain) row(31, -0.45);
  row(34, -0.6);
  // Three thin ledges, each back from the one under it.
  row(34.02, -1.5);
  row(35.4, -1.6);
  row(35.42, -2.4);
  row(36.6, -2.5);
  row(36.62, -3.2);
  row(38, -3.3);
  // Slickrock, rounding off to its top.
  const loaf = y => -4 - round * 11 * (1 - Math.sqrt(Math.max(0, 1 - ((y - 38) / 14.6) ** 2)));
  row(38.02, loaf(38.02));
  for (const y of plain ? [41.6, 46.8] : [40.1, 41.6, 42.9, 44.6, 46.8, 48, 50.3]) {
    if (round < 0.5 && !plain && y !== 44.6 && y !== 40.1) groove(y, loaf(y), 0.25);
    else row(y, loaf(y));
  }
  row(52, loaf(52));
  if (top > 52.5) {
    row(52.02, loaf(52) - 0.8);
    row(54, loaf(52) - 0.9);
    groove(54.02, loaf(52) - 1);
    groove(56.5, loaf(52) - 1.2);
    row(top, loaf(52) - 1.5);
  }
  if (rows.at(-1).y < top - 0.3) row(top, rows.at(-1).out - 0.1);
  return rows;
}

// --- The columns: joints, faces between them, bays and buttresses -------------------------------------

/**
 * Where whole slabs have come away from a wall, every forty metres or so: { from, to, deep, foot }, how far along it, how far the
 * wall stands back there, and from what height up. The same near by and far off.
 */
function slabsOf(length, seed) {
  const random = createRandom(seed * 4129 + 7);
  const slabs = [];
  let s = 12 + random() * 26;
  while (s < length - 16) {
    const wide = 5 + random() * 10;
    slabs.push({ from: s, to: s + wide, deep: 1.7 + random() * 1.9, foot: random() < 0.55 ? 16.99 : 27.99 });
    s += wide + 22 + random() * 44;
  }
  return slabs;
}

/**
 * The columns of a wall: { s, out, crack, own, parts }, how far each stands out of the wall, how deep in a joint it is, its own shade,
 * and how much further out or in than the rest of it each of its blocks stands: up to 17 m, up to 28 m and above. They come in
 * bays: here a broad face with hardly a joint in it, there a cluster of narrow ones. There is always one at each of `cuts`.
 */
function columnsOf(line, { seed, plain, wide, slabs, cuts }) {
  const random = createRandom(seed * 7919 + 13);
  // What it is split into is the same however plainly it is drawn.
  const blocks = [];
  let s = 0;
  let last = 0;
  while (s < line.length - 0.5) {
    const broad = smoothstep(valueNoise(s / 21 + seed * 3.3, seed * 1.9, 6151), 0.3, 0.72);
    // Whole stretches of it have never split at all.
    const whole = smoothstep(valueNoise(s / 34 + seed * 2.1, seed * 4.7, 6157), 0.5, 0.6);
    const width = Math.min(
      wide * lerp(lerp(0.36, 2.2, broad), line.closed ? 2 : 4.6, whole) * (0.55 + random() * 0.95),
      line.length - s,
    );
    const out = clamp(last * -0.35 + (random() - 0.45) * lerp(2.6, 1.7, broad), -1.2, 1.5);
    // The joints of a cluster are shallow, those between one mass and the next deep.
    const crack =
      (random() < 0.3 ? 1 + random() * 0.35 : lerp(0.3, 0.75, broad) * (0.5 + random() * 0.7)) * (1 - 0.6 * whole);
    // Some run from top to bottom, some down from the ledges and out half way, some up from the foot.
    const kind = random();
    const ends = kind < 0.4 ? [0, 99] : kind < 0.75 ? [16 + random() * 11, 99] : [0, 17 + random() * 10];
    const parts = [(random() - 0.5) * 0.7, (random() - 0.5) * 0.5, (random() - 0.6) * 0.8];
    // Now and then a block has gone from the top of a column, or from its foot.
    const gone = random();
    if (gone < 0.12) parts[2] -= 1.6;
    else if (gone < 0.2) parts[0] -= 1.1;
    blocks.push({ s, width, out, crack, ends, own: 0.93 + random() * 0.14, parts });
    last = out;
    s += width;
  }
  const columns = [];
  const add = (at, out, crack, { own, parts, ends = [0, 99] }) => {
    let gone = parts;
    let dark = 0;
    for (const { from, to, deep, foot } of slabs) {
      if (at < from - 0.01 || at > to + 0.01) continue;
      const edge = Math.min(at - from, to - at) < 0.4;
      gone = parts.map((part, k) => (k === 0 || (k === 1 && foot > 20) ? part : -deep * (edge && !plain ? 0.75 : 1)));
      dark = edge && !plain ? 0.6 : 0;
    }
    columns.push({ s: at, out, crack: Math.max(crack, dark), ends: dark ? [0, 99] : ends, own, parts: gone });
  };
  blocks.forEach((block, k) => {
    const { width, out, crack } = block;
    const before = blocks[k - 1]?.out ?? out;
    if (plain) {
      // From far off only the deeper joints show.
      if (width < wide * 0.7 && k % 2 && crack < 1) return;
      add(block.s, Math.min(out, before), crack > 0.9 ? crack : 0, block);
      if (width > wide * 0.8) add(block.s + width * 0.5, out, 0, block);
      return;
    }
    const edge = Math.min(0.55, width * 0.16);
    add(block.s, Math.min(out, before), crack, block);
    add(block.s + edge, out, 0, block);
    // A broad face is hardly ever quite flat.
    const inner = Math.floor((width - edge * 2) / 3.4);
    for (let i = 1; i <= inner; i++) {
      const at = block.s + edge + ((width - edge * 2) * i) / (inner + 1);
      add(at, out + (valueNoise(at / 2.7, seed * 5.1, 6153) - 0.3) * 0.9, 0, block);
    }
    add(block.s + width - edge, out - 0.1, 0, block);
  });
  // Corners of their own at the edges of what has come away, and where the wall is cut into pieces.
  const put = at => {
    const next = columns.findIndex(one => one.s > at - 0.05);
    if (next < 1 || Math.abs(columns[next].s - at) < 0.1) return;
    const [a, b] = [columns[next - 1], columns[next]];
    const blend = lerp(a.out, b.out, (at - a.s) / (b.s - a.s || 1));
    const block = { own: a.own, parts: blocks.findLast(one => one.s <= at)?.parts ?? a.parts };
    const rest = columns.splice(next);
    add(at, blend, 0, block);
    columns.push(...rest);
  };
  for (const { from, to } of slabs) for (const at of [from - 0.08, from, to, to + 0.08]) put(at);
  for (const at of cuts) {
    put(at);
    const one = columns.reduce((best, c) => (Math.abs(c.s - at) < Math.abs(best.s - at) ? c : best));
    Object.assign(one, { s: at, out: 0, crack: 0, ends: [0, 99], own: 1, parts: [0, 0, 0], cut: true });
  }
  if (line.closed) columns.push({ ...columns[0], s: line.length });
  else columns.push({ s: line.length, out: last, crack: 0.5, ends: [0, 99], own: 1, parts: [0, 0, 0] });
  return columns.filter((one, k) => k === 0 || one.s - columns[k - 1].s > 0.02);
}

/** How much of a wall's columns and joints shows at the height `y`: all of it in the great wall, some in the ledges, little below and above. */
const split = y => (y < 8.9 ? 0.12 : y < 11 ? 0.45 : y < 34.01 ? 1 : y < 38.01 ? 0.75 : y < 52.01 ? 0.22 : 0.8);

/**
 * Where a place `s` along a wall and `y` high lies in an alcove, a hollow with a level floor and a round roof: how deep it goes in
 * there, 0 to 1, or under 0 for the brow over it, which juts out. What lies close to its rim is moved on to that, in `spot`, so
 * that the rim is a clean curve.
 */
function hollow({ at, wide, low, high }, s, y, spot) {
  spot.s = s;
  spot.y = y;
  if (y < low) return 0;
  const [across, up] = [(s - at) / (wide / 2), (y - low) / (high - low)];
  const reach = Math.hypot(across, up);
  if (reach > 1.05) return up > 0.05 ? -(1 - smoothstep(reach, 1.05, 1.5)) * smoothstep(up, 0.05, 0.6) : 0;
  if (reach > 0.88) {
    spot.s = at + (across / reach) * (wide / 2);
    spot.y = low + (up / reach) * (high - low);
    return 0;
  }
  return Math.min(1, (1 - reach * reach) * 2.4) ** 0.6;
}

/**
 * How far each column of a closed wall may stand back before it meets the rock's other side: its top must not come out through
 * the far face of a thin fin or a sharp corner.
 */
function roomOf(line, columns) {
  const round = [];
  for (let s = 0; s < line.length; s += 2.5) round.push(line.at(s));
  return columns.map(({ s }) => {
    const [x, z, ox, oz] = line.at(s);
    let room = 1;
    for (; room < 12; room++) {
      const [px, pz] = [x - ox * (room + 1), z - oz * (room + 1)];
      if (round.some(([qx, qz]) => (qx - px) ** 2 + (qz - pz) ** 2 < (0.8 * (room + 1)) ** 2)) break;
    }
    return room * 0.8;
  });
}

// --- The grid ---------------------------------------------------------------------------------------

const [stone, mixed] = [new THREE.Color(), new THREE.Color()];

/**
 * Triangles of a grid of corners, `count` columns by `rows.length` rows, as a geometry with a normal and a colour at each
 * corner. `places` holds the corners row by row; `paint(i, j, band, facing, color)` colours the corner of column i and row j as
 * the face between rows `band` and `band` + 1 has it, `facing` how far up it faces. A `closed` grid's last column lies on its first.
 */
export function* gridSlices(places, count, rows, paint, { closed = false, marks = [] } = {}) {
  const cells = (count - 1) * (rows - 1);
  // Two triangles to a cell: which way each faces, and how large it is.
  const faces = new Float32Array(cells * 8);
  const spot = (i, j) => (j * count + i) * 3;
  const edge = (a, b, c, out) => {
    const [ux, uy, uz] = [places[b] - places[a], places[b + 1] - places[a + 1], places[b + 2] - places[a + 2]];
    const [vx, vy, vz] = [places[c] - places[a], places[c + 1] - places[a + 1], places[c + 2] - places[a + 2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const long = Math.sqrt(x * x + y * y + z * z);
    const shorten = long > 1e-9 ? 1 / long : 0;
    faces[out] = x * shorten;
    faces[out + 1] = y * shorten;
    faces[out + 2] = z * shorten;
    faces[out + 3] = long;
  };
  let kept = 0;
  for (let j = 0; j + 1 < rows; j++) {
    for (let i = 0; i + 1 < count; i++) {
      const cell = j * (count - 1) + i;
      const [a, b, c, d] = [spot(i, j), spot(i + 1, j), spot(i, j + 1), spot(i + 1, j + 1)];
      // Cut along the way that leaves the flatter of two folds: every other cell the other way.
      if ((i + j) % 2) {
        edge(a, d, c, cell * 8);
        edge(a, b, d, cell * 8 + 4);
      } else {
        edge(a, b, c, cell * 8);
        edge(b, d, c, cell * 8 + 4);
      }
      // Where the grid draws together to a point one of the two has no size.
      kept += (faces[cell * 8 + 3] > 1e-7) + (faces[cell * 8 + 7] > 1e-7);
    }
    if (j % 6 === 5) yield 'rock';
  }
  const position = new Float32Array(kept * 9);
  const normal = new Float32Array(kept * 9);
  const color = new Float32Array(kept * 9);
  let n = 0;
  /** The corner (i, j) of the triangle `own`, lit by all the faces round it that lie nearly as that one does. */
  const corner = (i, j, own, band) => {
    let [x, y, z] = [0, 0, 0];
    for (let dj = -1; dj <= 0; dj++) {
      const row = j + dj;
      if (row < 0 || row >= rows - 1) continue;
      for (let di = -1; di <= 0; di++) {
        let column = i + di;
        if (closed) column = (column + count - 1) % (count - 1);
        if (column < 0 || column >= count - 1) continue;
        const cell = (row * (count - 1) + column) * 8;
        for (let k = cell; k < cell + 8; k += 4) {
          const same = faces[k] * faces[own] + faces[k + 1] * faces[own + 1] + faces[k + 2] * faces[own + 2];
          if (same < SMOOTH) continue;
          x += faces[k] * faces[k + 3];
          y += faces[k + 1] * faces[k + 3];
          z += faces[k + 2] * faces[k + 3];
        }
      }
    }
    const long = Math.sqrt(x * x + y * y + z * z);
    if (long > 1e-9) [x, y, z] = [x / long, y / long, z / long];
    else [x, y, z] = [faces[own], faces[own + 1], faces[own + 2]];
    const at = spot(i, j);
    position[n] = places[at];
    position[n + 1] = places[at + 1];
    position[n + 2] = places[at + 2];
    normal[n] = x;
    normal[n + 1] = y;
    normal[n + 2] = z;
    paint(i, j, band, y, mixed);
    color[n] = mixed.r;
    color[n + 1] = mixed.g;
    color[n + 2] = mixed.b;
    n += 3;
  };
  const starts = [0];
  for (let i = 0; i + 1 < count; i++) {
    if (marks.includes(i)) starts.push(n / 3);
    for (let j = 0; j + 1 < rows; j++) {
      const cell = j * (count - 1) + i;
      const [one, two] = [cell * 8, cell * 8 + 4];
      const slant = (i + j) % 2;
      if (faces[one + 3] > 1e-7) {
        corner(i, j, one, j);
        corner(i + 1, slant ? j + 1 : j, one, j);
        corner(i, j + 1, one, j);
      }
      if (faces[two + 3] > 1e-7) {
        corner(slant ? i : i + 1, j, two, j);
        corner(i + 1, slant ? j : j + 1, two, j);
        corner(slant ? i + 1 : i, j + 1, two, j);
      }
    }
    if (i % 24 === 23) yield 'rock';
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.computeBoundingSphere();
  geometry.userData.starts = starts;
  return geometry;
}

/** The colour of a bed's face at a place: dark streaks down what is steep, dust on what is level, its own shade by where it is. */
function layStone(out, band, { x, y, z, s, facing, own, dark, fell, seed }) {
  out.copy(swatch(BEDS[band][1]));
  const steep = Math.max(0, 1 - Math.abs(facing) * 1.6);
  if (steep > 0 && y > 9 && fell < 0.5) {
    const run = valueNoise(s / 2.3 + seed * 3, y / 26, 6101) * 0.65 + valueNoise(s / 0.9, y / 40 + seed, 6103) * 0.35;
    out.lerp(swatch(VARNISH), 0.62 * steep * smoothstep(run, 0.56, 0.8));
  }
  // The slope at the foot is strewn with what has come off the wall above it.
  if (fell > 0) {
    stone.copy(swatch('#a5573d')).multiplyScalar(0.86 + 0.24 * valueNoise(s / 1.7, y / 1.3 + seed, 6131));
    out.lerp(stone, fell);
  } else if (y < 8.9) out.lerp(swatch('#a5573d'), 0.75 * smoothstep(valueNoise(s / 5 + seed, y / 5, 6107), 0.4, 0.75));
  const level = smoothstep(facing, 0.6, 0.95);
  out.lerp(swatch(DUST), (y > 36 ? 0.35 : 0.6) * level * (y > 10 ? 1 : 0.35));
  // Bare rock on top is marked with the sweep of old dunes and stained in hollows, as the ground behind it is.
  if (level > 0 && y > 36) {
    const sweep = 0.5 + 0.5 * Math.sin(y * 2.3 + (x + z * 0.6) * 0.5 + valueNoise(x / 9, z / 9, 6175) * 7);
    out.lerp(swatch('#c0714a'), level * (0.4 * sweep + 0.45 * smoothstep(valueNoise(x / 5, z / 5, 6177), 0.5, 0.8)));
  }
  return out.multiplyScalar(own * dark * (0.94 + 0.12 * valueNoise(x / 7, z / 7 + y / 9, 6109)));
}

// --- What the land builds with it ---------------------------------------------------------------------

/** How far out from its line a wall has to stand at height `y`, if not `stands`, for steep ground behind it not to come out of it there. */
function clearOf(ground, [x, z, ox, oz], stands, y, most) {
  // The ground is drawn in triangles some metres across: what counts is the highest of it a little behind the face.
  const high = at => {
    const [px, pz] = [x + ox * (at - 0.8), z + oz * (at - 0.8)];
    return Math.max(ground(px, pz), ground(px - oz * 2, pz + ox * 2), ground(px + oz * 2, pz - ox * 2));
  };
  const lies = high(stands);
  if (lies < y - 1) return stands;
  for (let more = 0.6; more < most; more += 0.6) {
    const there = high(stands + more);
    if (there >= y - 1) continue;
    // Not where it only slopes away before the wall's foot: that is meant to be buried in it.
    return lies - there > more * 0.5 ? stands + more : stands;
  }
  return stands;
}

/**
 * A wall of rock, a slice at a time; gives back its geometry, whose heights are above the basin's floor.
 *
 *   line     [x, z] points it runs along, the rock on the left of the way it runs, open air on the right
 *   closed   it runs all the way round: a butte, a mesa, a fin. It gets a top as well
 *   top      how high it is: 52 is the rim, and where a bed ends is always a good height
 *   foot     how far down it goes, under the ground
 *   talus    how far the slope at its foot runs out for each metre of its height (0 for a wall that stands in a floor)
 *   round    how far its slickrock lies back, 0 to 1
 *   back     how far its top goes in over the rock behind it, to end under the ground there
 *   wide     how broad its columns are
 *   bays     how far it swings in and out of its line in bays and buttresses
 *   ledge    how far the pale ledge juts out, 0 to 1
 *   rubble   how high up the wall the cones of fallen stone reach, 0 to 1; they bury the ledge where they do
 *   steps    how many metres parts of its top stand back from the rest, as those of a butte do
 *   crown    whether the edge of its top is worn and broken, as that of a butte is
 *   alcoves  hollows in it: { at, wide, low, high, deep }, `at` metres along the line, their floor level at `low`
 *   from     nothing of it lower than this is built: what is always under the ground
 *   tops     how high the rock behind its edge stands, `tops(x, z)`, where that is less than `top`
 *   behind   how high the ground lies there, `behind(x, z)`, for its top to end under
 *   ground   how high the ground lies, `ground(x, z)`: no slab is broken out of it so deep that the ground shows in its place
 *   cuts     how far along it it can be cut into pieces (see piecesOf)
 *   plain    the far shape: the same lines and outline with about a fifth of the triangles
 *
 * The geometry's `userData` has `starts`, where in it each cut comes, and `toe(s, y)`, how far out of its line it reaches there.
 */
export function* wallSlices({
  line,
  closed = false,
  top = 52,
  foot = -3,
  talus = 1.1,
  round = 1,
  back = 7,
  wide = 5.2,
  bays = 2.4,
  ledge = 1,
  rubble = 0.5,
  steps = 0,
  crown = 0,
  alcoves = [],
  seed = 1,
  from = -Infinity,
  tops = null,
  behind = null,
  ground = null,
  cuts = [],
  plain = false,
}) {
  const way = wallLine(line, closed);
  const slabs = closed ? [] : slabsOf(way.length, seed);
  const columns = columnsOf(way, { seed, plain, wide, slabs, cuts });
  let rows = rowsOf({ top, foot, talus, round, ledge, plain });
  const lowest = rows.findLastIndex(one => one.y <= from);
  if (lowest > 0) rows = rows.slice(lowest);
  if (alcoves.length) {
    // Rows of its own for a hollow's floor and for the curve of its roof.
    for (const { low, high } of alcoves) {
      for (const y of [
        low - 0.02,
        low,
        ...Array.from({ length: plain ? 3 : 9 }, (_, k) => lerp(low, high, (k + 1) / (plain ? 3 : 9))),
      ]) {
        const next = rows.findIndex(one => one.y > y);
        if (next < 1 || rows.some(one => Math.abs(one.y - y) < 0.015)) continue;
        const [a, b] = [rows[next - 1], rows[next]];
        rows.splice(next, 0, {
          y,
          out: lerp(a.out, b.out, (y - a.y) / (b.y - a.y || 1)),
          dent: Math.min(a.dent, b.dent),
        });
      }
    }
    // Finer columns in it as well.
    const inside = [];
    for (const { at, wide: broad } of alcoves) {
      for (let s = at - broad / 2 - 1; s <= at + broad / 2 + 1; s += plain ? 4 : 1.6) inside.push(s);
    }
    for (const s of inside) {
      const next = columns.findIndex(one => one.s > s);
      if (next < 1 || Math.min(columns[next].s - s, s - columns[next - 1].s) < 0.5) continue;
      const [a, b] = [columns[next - 1], columns[next]];
      columns.splice(next, 0, { s, out: lerp(a.out, b.out, 0.5), crack: 0, ends: a.ends, own: a.own, parts: a.parts });
    }
  }
  yield 'rock';
  const count = columns.length;
  const last = rows.length + 1;
  const places = new Float32Array(count * last * 3);
  const deep = new Float32Array(count * last);
  const strewn = new Float32Array(count * last);
  const reach = new Float32Array(count * last);
  // A sheer top is split into columns as the great wall is; slickrock hardly.
  const sheer = round < 0.5;
  const place = { s: 0, y: 0 };
  const room = closed ? roomOf(way, columns) : null;
  for (let i = 0; i < count; i++) {
    const column = columns[i];
    const line = way.at(column.s);
    const [x, z] = line;
    // Bays and buttresses, the same all the way up; a closed wall's end meets its start.
    const [bx, bz] = [x / 19 + seed * 5.3, z / 19];
    const bay = (valueNoise(bx, bz, 6113) - 0.5) * 2 * bays + (valueNoise(bx * 2.7, bz * 2.7, 6115) - 0.5) * bays * 0.8;
    // Fans of fallen stone at its foot, under the joints, and boulders in them.
    const fan = (valueNoise(x / 9 + seed, z / 9, 6117) - 0.35) * 4.2;
    // Where a piece of the pale ledge has broken off, and where a piece of a tower's crown has.
    const broken = smoothstep(valueNoise(x / 6.5, z / 6.5 + seed * 3.1, 6119), 0.45, 0.72) * 0.6;
    // The pale bed is thick here and thin there, and neither its foot nor its top is quite level.
    const bed = [
      (valueNoise(x / 12 + seed * 1.3, z / 12, 6161) - 0.5) * 1.5 + (valueNoise(x / 3.7, z / 3.7, 6163) - 0.5) * 0.5,
      (valueNoise(x / 15, z / 15 + seed * 2.9, 6165) - 0.5) * 1.7 + (valueNoise(x / 4.3, z / 4.3, 6167) - 0.5) * 0.5,
    ];
    const shoulder = valueNoise(x / 15, z / 15 + seed * 2.3, 6133) > 0.5 ? 34.01 : 52.01;
    const setback = steps && smoothstep(valueNoise(x / 9 + seed * 1.7, z / 9, 6123), 0.46, 0.54) * steps;
    // How high the cone of fallen stone reaches here.
    let cone = 5.6 + rubble * 7 * smoothstep(valueNoise(x / 10 + seed * 4.1, z / 10, 6135), 0.35, 0.8);
    // What has come away lies in a heap at its foot.
    for (const { from: first, to: end } of slabs) {
      const heap = 1 - smoothstep(Math.abs(column.s - (first + end) / 2), (end - first) * 0.3, (end - first) * 0.8);
      cone = lerp(cone, Math.max(cone, 9), heap * Math.min(1, rubble * 2));
    }
    // It never buries the pale bed, which runs on along the whole wall.
    cone = Math.min(cone, 8.3 + Math.min(0, bed[0]));
    let highest = tops ? Math.min(top, tops(x - line[2] * 11, z - line[3] * 11)) : top;
    if (closed && crown) {
      // Its edge is worn: whole blocks of the top bed are gone from it, two beds of them in places.
      const gone = valueNoise(x / 8.5 + seed * 2.7, z / 8.5, 6171);
      highest -=
        1.5 * smoothstep(gone, 0.4, 0.44) + 2.1 * smoothstep(gone, 0.57, 0.61) + 2 * smoothstep(gone, 0.7, 0.74);
      highest -= valueNoise(x / 2.6, z / 2.6 + seed, 6173) * 0.7;
    }
    const level = columns[closed && i === count - 1 ? 0 : i].s;
    for (let j = 0; j < rows.length; j++) {
      const { y, out, dent } = rows[j];
      const share = sheer && y > 38.01 ? 0.85 : split(y);
      // A groove comes and goes along the wall, and a joint on its way up it.
      const worn = dent ? dent * smoothstep(valueNoise(level / 11, y * 0.83 + seed, 6125), 0.42, 0.68) : 0;
      const [low, high] = column.ends;
      const joint = column.crack
        ? column.crack *
          smoothstep(valueNoise(level * 0.71, y / 9 + seed, 6127), 0.2, 0.5) *
          smoothstep(y, low - 3, low) *
          smoothstep(y, high + 3, high)
        : 0;
      const part = y < 17.01 ? 0 : y < 28.01 ? 1 : 2;
      let stands =
        out -
        worn +
        bay * (y < 8.9 ? 0.7 : 1) +
        (column.out + (y > 11.01 ? column.parts[part] : 0)) * share -
        joint * share * (y > 10.9 && (sheer || y < 34.01) ? 1.7 : 0.7);
      if (y < 8.9) {
        stands += fan * talus * smoothstep(y, 9, 1);
        stands +=
          (valueNoise(level / 1.9, y / 1.6 + seed, 6129) - 0.5) * 1.7 * Math.min(talus, 1.2) * smoothstep(y, -1, 2);
      } else if (y < 11.02) stands -= broken;
      if (y > shoulder) stands -= setback;
      if (room) stands = Math.max(stands, -room[i]);
      if (ground && y < 50 && y < highest - 1) stands = clearOf(ground, line, stands, y, talus ? 8 : 2.6);
      let dark = 1 - Math.min(0.4, worn);
      dark *= 1 - 0.42 * share * joint;
      const lie =
        (cone - y) * Math.max(talus, 0.6) +
        (valueNoise(level / 1.7, y / 1.5 + seed, 6137) - 0.5) * 1.5 * (cone > y ? 1 : 0);
      if (talus > 0 && lie > stands) {
        stands = lie;
        dark = 1;
        strewn[j * count + i] = 1;
      }
      let [px, py, pz, ox, oz] = [x, y, z, line[2], line[3]];
      for (const alcove of alcoves) {
        const into = hollow(alcove, column.s, y, place);
        if (place.s !== column.s) [px, pz, ox, oz] = way.at(place.s);
        py = place.y;
        if (into <= 0) {
          stands -= into * 1.9;
          continue;
        }
        stands = lerp(stands, out - alcove.deep, into);
        // Darkest at the back of it, under its roof.
        dark *= 1 - 0.3 * into * smoothstep(y, alcove.low, alcove.high) - 0.42 * into;
      }
      const at = (j * count + i) * 3;
      const lift =
        y > 38.5 && y < 52.01 && !closed
          ? (valueNoise(x / 13, z / 13 + seed, 6121) - 0.5) * 1.6 * ((y - 38) / 14)
          : y > 8.9 && y < 11.06
            ? lerp(bed[0], bed[1], smoothstep(y, 9.4, 10.7))
            : 0;
      places[at] = px + ox * stands;
      places[at + 1] = Math.min(py + lift, highest);
      places[at + 2] = pz + oz * stands;
      reach[j * count + i] = stands;
      deep[j * count + i] = dark;
    }
    const [, , ox, oz] = line;
    // The last row: in over the rock behind.
    const [under, over] = [((rows.length - 1) * count + i) * 3, (rows.length * count + i) * 3];
    // Where the ground behind lies deep under its top, as far as that takes to come up.
    let into = back;
    while (
      behind &&
      into < back + 11 &&
      behind(places[under] - ox * into, places[under + 2] - oz * into) < places[under + 1] - 1.5
    )
      into += 1.5;
    places[over] = places[under] - ox * into;
    places[over + 2] = places[under + 2] - oz * into;
    places[over + 1] = behind
      ? behind(places[over], places[over + 2]) - 0.35
      : places[under + 1] + (closed ? 0.25 : -0.6);
    deep[rows.length * count + i] = 1;
    if (i % (ground ? 24 : 60) === 23) yield 'rock';
  }
  if (closed) {
    // The top draws together to its middle.
    let [mx, my, mz] = [0, 0, 0];
    for (let i = 0; i + 1 < count; i++) {
      const at = ((rows.length - 1) * count + i) * 3;
      mx += places[at] / (count - 1);
      my += places[at + 1] / (count - 1);
      mz += places[at + 2] / (count - 1);
    }
    for (let i = 0; i < count; i++) {
      const [under, over] = [((rows.length - 1) * count + i) * 3, (rows.length * count + i) * 3];
      places[over] = mx;
      places[over + 1] = Math.max(my, places[under + 1]) + 0.35;
      places[over + 2] = mz;
    }
  }
  const middles = Array.from({ length: last - 1 }, (_, j) =>
    bedAt(j + 1 < rows.length ? (rows[j].y + rows[j + 1].y) / 2 : rows[j].y - 0.1),
  );
  const facts = { x: 0, y: 0, z: 0, s: 0, facing: 0, own: 1, dark: 1, fell: 0, seed };
  const geometry = yield* gridSlices(
    places,
    count,
    last,
    (i, j, band, facing, out) => {
      const at = (j * count + i) * 3;
      facts.x = places[at];
      facts.y = places[at + 1];
      facts.z = places[at + 2];
      facts.s = columns[i].s;
      facts.facing = facing;
      facts.own = columns[i].own;
      facts.dark = deep[j * count + i];
      facts.fell = strewn[j * count + i];
      layStone(out, middles[band], facts);
    },
    { closed, marks: columns.flatMap(({ cut }, i) => (cut ? [i] : [])) },
  );
  const { userData } = geometry;
  userData.toe = (s, y) => {
    const next = clamp(
      columns.findIndex(one => one.s >= s),
      0,
      count - 1,
    );
    const above = rows.findIndex(one => one.y > y);
    if (above < 1) return reach[(above < 0 ? rows.length - 1 : 0) * count + next];
    const [low, high] = [reach[(above - 1) * count + next], reach[above * count + next]];
    return lerp(low, high, (y - rows[above - 1].y) / (rows[above].y - rows[above - 1].y));
  };
  return geometry;
}

/** Cuts a wall's geometry where its `cuts` are: a list of { geometry, middle }, each piece round a middle of its own. */
export function piecesOf(geometry) {
  const { starts } = geometry.userData;
  const { position, normal, color } = geometry.attributes;
  return starts.map((from, k) => {
    const to = starts[k + 1] ?? position.count;
    const piece = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries({ position, normal, color }))
      piece.setAttribute(name, new THREE.BufferAttribute(attribute.array.slice(from * 3, to * 3), 3));
    piece.computeBoundingBox();
    const middle = piece.boundingBox.getCenter(new THREE.Vector3());
    piece.translate(-middle.x, -middle.y, -middle.z);
    piece.computeBoundingSphere();
    return { geometry: piece, middle };
  });
}

/** The same all at once. */
export const wallGeometry = spec => runToEnd(wallSlices(spec));

/**
 * One side of the slot, a slice at a time: a wall that water has worn, with no ledge or joint in it. It swells and draws back
 * in long curves that lean along the way as they rise, each side into the hollows of the other, so that from the sand one sees
 * only a crooked strip of sky, and it glows where the light comes down on it from the far side.
 *
 *   line   as in wallSlices: open air, the slot, on the right of the way it runs
 *   along  how far along the slot a place is, `along(x, z)`, the same for both sides
 *   behind how high the ground lies there, `behind(x, z)`, for its top to end where that comes up to it
 *   inner  how much of a place is inside the slot, `inner(x, z)`, 0 to 1: out in the open it has the colours of the walls
 *   lean   how far it comes in over the slot above the height of a car, so that only a ribbon of sky is left
 *   facing 1 or -1, the two sides of one slot: what stands out of one is worn into the other
 *   top    how high it is; out there it ends in `back` metres of bare rock
 */
export function* slotSlices({
  line,
  along = null,
  behind = null,
  inner = null,
  facing = 1,
  top = 28,
  foot = -1,
  back = 6,
  swell = 1.5,
  lean = 0,
  seed = 1,
  plain = false,
}) {
  const way = wallLine(line);
  const step = plain ? 4.5 : 1.7;
  const count = Math.max(3, Math.round(way.length / step) + 1);
  const heights = [];
  for (let y = foot; y < top - 0.6; y += plain ? 4 : 1.45) heights.push(y);
  heights.push(top - 0.4, top);
  const last = heights.length + 1;
  const places = new Float32Array(count * last * 3);
  const deep = new Float32Array(count * last);
  const far = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [x, z, ox, oz] = way.at((i / (count - 1)) * way.length);
    const s = along ? along(x, z) : (i / (count - 1)) * way.length;
    far[i] = s;
    // Round the end of the slot, where its two sides meet, both are the same.
    const own = along ? smoothstep(s, 1, 16) : 1;
    const leans = lean * smoothstep(s, 12, 26) * (inner ? inner(x, z) : 1);
    let shift = 0;
    heights.forEach((y, j) => {
      const up = (y - foot) / (top - foot);
      // Both sides know the same curve; it leans along the slot as it rises.
      const curve =
        Math.sin(s / 7.5 - y / 4.6 + seed) * 0.62 +
        Math.sin(s / 3.6 + y / 6.1 + seed * 2.3) * 0.3 +
        (valueNoise(s / 6, y / 5 + seed, 6131) - 0.5) * 0.9;
      const at = (j * count + i) * 3;
      // Broadest a little over the sand, where the floods run, and again at the top.
      const belly =
        -0.9 * Math.exp(-(((y - 1.6) / 1.7) ** 2)) - lerp(1.7, 0.9, leans ? 1 : 0) * smoothstep(up, 0.72, 1);
      // Down where cars go it keeps clear of them; over that both sides lean in, and sway together from one side to the other.
      const over = leans ? smoothstep(y, 6.2, 11.5) : 0;
      const sway = swell * lerp(1, 0.62, leans / (lean || 1)) * (1 - over) + (swell + leans * 0.62) * over;
      shift = leans * over;
      const out =
        facing * curve * (leans ? sway : swell) * smoothstep(y, -0.5, 3) * own +
        belly +
        shift +
        (j === heights.length - 1 ? -0.5 : 0);
      places[at] = x + ox * out;
      places[at + 1] = y;
      places[at + 2] = z + oz * out;
      // What is worn in is darker, and it gets lighter the further up.
      deep[j * count + i] = (0.62 + 0.5 * up ** 0.7) * (1 + 0.26 * clamp(facing * curve * own, -1, 1));
    });
    const [under, over] = [((heights.length - 1) * count + i) * 3, (heights.length * count + i) * 3];
    // Back over the rock behind until it comes up through it.
    let into = (behind ? 4 : back) + shift * 1.6;
    while (into < back + shift && behind(places[under] - ox * into, places[under + 2] - oz * into) < top) into += 1.5;
    places[over] = places[under] - ox * into;
    places[over + 1] = places[under + 1] + (behind ? -0.2 : 0.3);
    places[over + 2] = places[under + 2] - oz * into;
    deep[heights.length * count + i] = 1;
    if (i % 40 === 39) yield 'rock';
  }
  return yield* gridSlices(places, count, last, (i, j, band, up, out) => {
    const at = (j * count + i) * 3;
    const y = places[at + 1];
    // Thin beds that sweep up and down along it, from rose to apricot: the one place where they don't lie level.
    const sweep = y + Math.sin(far[i] / 9 + seed) * 0.9 + (band % 2 ? 0.45 : 0);
    const tone = 0.5 + 0.5 * Math.sin(sweep * 1.9 + Math.sin(sweep * 0.7) * 2);
    out.copy(swatch('#d85c30')).lerp(swatch('#ffa95e'), tone);
    // Rose in the shade down by the sand, gold up where the sun comes in.
    out.lerp(swatch('#c9566c'), 0.55 * smoothstep(y, 13, 0));
    out.lerp(swatch('#ffc27a'), 0.45 * smoothstep(y / heights.at(-1), 0.55, 1));
    const within = inner ? inner(places[at], places[at + 2]) : 1;
    if (within < 1) {
      // Without the pale ledge, which is only where the rock is split.
      const [, tone] = BEDS[bedAt(y > 8.5 && y < 11.5 ? 12 : y)];
      mixed.set(swatch(tone)).lerp(swatch(DUST), 0.5 * smoothstep(up, 0.6, 0.95));
      // Nor as dark at its foot: its mouth lies in the shade for most of the day.
      mixed.lerp(swatch('#b9694a'), 0.7 * smoothstep(y, 13, 8));
      out.lerp(mixed, 1 - within);
    }
    out.lerp(swatch(DUST), 0.5 * smoothstep(up, 0.7, 0.95));
    out.multiplyScalar(lerp(1, deep[j * count + i], within));
  });
}

export const slotGeometry = spec => runToEnd(slotSlices(spec));

/**
 * Domes of slickrock to stand about the hard trail and along the rim: bare whalebacks, longer one way, swollen here and drawn in
 * there, with the sweep of old dunes in the stone. `high` over a foot that stands `base` metres above the basin's floor, `long`
 * and `broad` across.
 */
export function domeGeometry({ long = 22, broad = 14, high = 5, base = 38, seed = 1, plain = false } = {}) {
  const around = plain ? 10 : 26;
  const rings = plain ? 4 : 10;
  const count = around + 1;
  const places = new Float32Array(count * (rings + 2) * 3);
  for (let j = 0; j < rings + 2; j++) {
    // From under the ground up over the shoulder to the top.
    const lean = (Math.max(0, j - 1) / rings) * (Math.PI / 2);
    const [reach, up] = [j ? Math.cos(lean) ** 0.8 : 1.07, Math.sin(lean) ** 0.9];
    for (let i = 0; i <= around; i++) {
      const turn = ((i % around) / around) * Math.PI * 2;
      const [across, along] = [Math.cos(turn), Math.sin(turn)];
      const lump = 0.76 + 0.48 * valueNoise(across * 1.3 + seed * 3.7, along * 1.3 + up * 0.6, 6141);
      // Shallow troughs that the rain has worn down its sides, and a small step where a bed ends.
      const trough = 1 - 0.07 * Math.sin(lean * 2) * valueNoise(turn * 2.6 + seed, up * 0.7, 6143);
      const at = (j * count + i) * 3;
      const [x, z] = [along * long * 0.5 * reach * lump * trough, across * broad * 0.5 * reach * lump * trough];
      places[at] = x + up * (valueNoise(seed, 1.5, 6145) - 0.5) * long * 0.3;
      const swell = 1 + (valueNoise(x / 5 + seed, z / 5, 6147) - 0.5) * 0.34 * (1 - (up > 0.999 ? 1 : 0));
      places[at + 1] = j ? base + high * up * (up > 0.999 ? 1 : Math.min(swell, 1 / up)) : base - 1.5;
      places[at + 2] = z;
    }
  }
  return runToEnd(
    gridSlices(
      places,
      count,
      rings + 2,
      (i, j, band, facing, out) => {
        const at = (j * count + i) * 3;
        const [x, y, z] = [places[at], places[at + 1], places[at + 2]];
        // The dunes it was: fine lines that lean through it.
        const sweep = Math.sin(y * 2.6 + x * 0.5 + Math.sin(z * 0.4 + seed) * 1.4);
        out.copy(swatch('#d98f5e')).lerp(swatch('#c4724a'), 0.5 + 0.5 * sweep);
        out.lerp(swatch(BEDS[bedAt(y)][1]), 0.35);
        // Dark streaks where the rain runs off it, bleached on top.
        const run = valueNoise((i % around) * 0.9 + seed, y / 20, 6147);
        out.lerp(swatch(VARNISH), 0.4 * smoothstep(run, 0.6, 0.85) * clamp(1.1 - facing, 0, 1));
        out.lerp(swatch(DUST), 0.4 * smoothstep(facing, 0.6, 1));
        out.multiplyScalar(
          (0.84 + 0.16 * smoothstep(y, base, base + 1.5)) * (0.94 + 0.12 * valueNoise(x / 3, z / 3, 6149)),
        );
      },
      { closed: true },
    ),
  );
}
