// Rock worn by the sea: the beach's arch, its stacks, its reefs and what has come down from its cliffs
// (see beachrocks.js), and the dark stacks off the island (see island.js). Each is one solid mass, told
// by a function that is negative inside it, over which a skin is laid. The beds the rock was laid down
// in show in that one skin: thick ones and thin by turns, each standing out a little more or less than
// the next, with a groove worn in here and there where one ends. The rows of the skin follow the beds,
// so that a ledge is crisp though the faces are large. The colour goes by the bed, with the dark of the
// tide round the foot.
import * as THREE from 'three';
import { createRandom, smoothstep, valueNoise } from '../../core/math.js';
import { SHADE_BLUE } from '../build.js';
import { SEA } from '../layout.js';
import { softenShape } from '../sandstone.js';

const palette = (beds, pale) => ({ beds: beds.map(c => new THREE.Color(c)), pale: new THREE.Color(pale) });
/** The stone of the beach, honey and straw, no bed far from the next; and the island's dark lava. */
export const HONEY = palette(['#c9a676', '#c29c69', '#d0b181', '#c3a070', '#c7a271', '#ceae7e'], '#e0cda3');
export const LAVA = palette(['#4d4844', '#45413f', '#544e49', '#494442'], '#7a736a');
const WET = new THREE.Color('#4b4a3f');
const WEED = new THREE.Color('#55653a');
const BARNACLE = new THREE.Color('#c3bda9');
const GUANO = new THREE.Color('#ece7d8');
const TURF = new THREE.Color('#a39a4a');

/** How far above the sea the tide's mark is on the rock: dark and weedy below it, barnacles along its top. */
export const TIDE = 2.4;

const scratch = new THREE.Color();

/**
 * The colour of the rock at a point: bed number `bed`, `up` how far it looks up. `white` is how much
 * the birds have whitened the top, and `turf` the height over the sea from which thin grass grows on it.
 */
export function bedColor(out, x, y, z, { bed, up = 0, white = 0, turf = Infinity, stone = HONEY }) {
  const { beds, pale } = stone;
  out.copy(beds[((bed % beds.length) + beds.length) % beds.length]);
  // Patchy, and streaked down the face where the rain runs.
  out.multiplyScalar(0.88 + 0.2 * valueNoise(x * 0.22 + 9, z * 0.22 + y * 0.12, 7502));
  out.multiplyScalar(0.93 + 0.13 * valueNoise(x * 1.1, z * 1.1 + y * 0.1, 7504));
  out.lerp(pale, 0.45 * Math.max(0, up) + 0.2 * smoothstep(valueNoise(x / 5, z / 5 + y / 3, 7505), 0.6, 0.8));
  if (white > 0) out.lerp(GUANO, white * smoothstep(up, 0.35, 0.8));
  const grown =
    smoothstep(up, 0.6, 0.85) * smoothstep(y - SEA.level + 2 * valueNoise(x / 3, z / 3, 7508), turf, turf + 1.5);
  if (grown > 0) out.lerp(TURF, 0.9 * grown);
  const low = y - SEA.level - TIDE + 0.9 * (valueNoise(x * 0.45, z * 0.45, 7503) - 0.5);
  if (low < 0.3) {
    const wet = smoothstep(low, 0.22, -0.3);
    scratch.copy(WET).lerp(WEED, 0.75 * smoothstep(valueNoise(x * 0.8, z * 0.8 + y * 0.5, 7506), 0.35, 0.62));
    out.lerp(scratch, 0.92 * wet);
    // A broken pale band of barnacles along the top of the dark.
    const band = smoothstep(low, -0.95, -0.5) * smoothstep(low, 0.05, -0.15);
    out.lerp(BARNACLE, 0.45 * band * smoothstep(valueNoise(x * 1.9, z * 1.9, 7507), 0.4, 0.6));
  }
  return out;
}

/** The larger of two, rounded off over `k` metres where they are near each other: the edge between two faces of a rock. */
export const roundMax = (a, b, k) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

/** Lumps from -0.5 to 0.5 all through the rock, `size` metres from one to the next. */
export const lumps = (u, h, v, size, seed) =>
  0.5 * (valueNoise((u + h * 0.35) / size, (v - h * 0.6) / size, seed) - 0.5) +
  0.5 * (valueNoise((u - v * 0.5) / size + 7, (h + v * 0.45) / size, seed + 1) - 0.5);

/**
 * The beds of a rock from `from` up to `to`: thick ones of about `thick` metres and, after one or two of
 * those, a few thin ones together. Each is { from, to, out, deep }: how far it stands out, and how deep the
 * groove at its foot is.
 */
export function bedsOf(from, to, thick, seed, { out = 0.2, deep = 0.45 } = {}) {
  const random = createRandom(seed * 17 + 3);
  const beds = [];
  let [y, massive] = [from, 1 + Math.floor(random() * 2)];
  let thin = 0;
  while (y < to - 0.05) {
    const tall = thin > 0 ? thick * (0.2 + random() * 0.16) : thick * (0.75 + random() * 0.75);
    let next = y + tall;
    if (to - next < thick * 0.3) next = to;
    beds.push({
      from: y,
      to: next,
      out: out * (thin > 0 ? random() * 2 - 1.3 : random()),
      deep: deep * (0.4 + random()),
    });
    if (thin > 0) thin--;
    else if (--massive <= 0) [thin, massive] = [1 + Math.floor(random() * 2.4), 1 + Math.floor(random() * 2)];
    y = next;
  }
  return beds;
}

/** Half of how high a groove's floor is, and how far over and under that its lips are, in metres. */
const [FLOOR, LIP] = [0.12, 0.34];

/** The bed the level `s` is in. */
const bedAt = (beds, s) => {
  let n = 0;
  while (n < beds.length - 1 && s >= beds[n].to) n++;
  return n;
};

/** How much the groove under bed `k` is worn in at (u, v): not at all along most of it, and deep in places. */
const worn = (k, u, v, seed) => smoothstep(valueNoise(u * 0.15 + k * 5.3, v * 0.22 + seed, 7520), 0.38, 0.72);

/**
 * How far the rock stands out at the level `s`, at (u, v) along and across it. Joints split it into blocks,
 * the larger ones through several beds and smaller ones in each, and some blocks have come away further
 * than the next. A groove is worn in here and there where a bed ends.
 */
function relief(beds, s, u, v, seed) {
  const n = bedAt(beds, s);
  const block = (id, wide, salt) =>
    valueNoise(Math.floor((u + 0.3 * v) / wide + id * 0.37), Math.floor((v - 0.2 * u) / wide + id * 0.61), salt) - 0.5;
  const run = Math.floor((n + 1) / 3);
  let out =
    beds[n].out + block(run, 4.2 + (run % 3), 7541 + seed + run) + 0.5 * block(n, 2.4 + (n % 2), 7560 + seed + n);
  for (const k of [n, n + 1]) {
    if (k === 0 || k >= beds.length) continue;
    const off = Math.abs(s - beds[k].from);
    if (off < 1) out -= beds[k].deep * (0.2 + 0.8 * worn(k, u, v, seed)) * (1 - smoothstep(off, FLOOR, LIP + 0.05));
  }
  return out;
}

/** The levels of the rows of a rock's skin, none more than `cell` from the next: two either side of each groove (one where it is `plain`), and as many between as it takes. */
function rowsOf(beds, cell, plain) {
  const wanted = [beds[0].from];
  beds.forEach(({ from, to }, k) => {
    if (k && plain) wanted.push(from - LIP, from + FLOOR);
    else if (k) wanted.push(from - LIP, from - FLOOR, from + FLOOR, from + LIP);
    if (k === beds.length - 1) wanted.push(to);
  });
  wanted.sort((a, b) => a - b);
  const rows = [wanted[0]];
  for (const level of wanted.slice(1)) {
    const gap = level - rows.at(-1);
    if (gap < 0.12) continue;
    const steps = Math.ceil(gap / cell - 0.15);
    const from = rows.at(-1);
    for (let k = 1; k <= steps; k++) rows.push(from + (gap * k) / steps);
  }
  return rows;
}

/** Takes out of `faces`, three corners each of `count` in all, whatever hangs together with fewer than two dozen others: crumbs that the joints and the lumps have cut off from the rock, left in the air. */
function dropCrumbs(faces, count) {
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const find = i => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < faces.length; i += 3) {
    parent[find(faces[i])] = find(faces[i + 1]);
    parent[find(faces[i])] = find(faces[i + 2]);
  }
  const sizes = new Int32Array(count);
  for (let i = 0; i < faces.length; i += 3) sizes[find(faces[i])]++;
  let kept = 0;
  for (let i = 0; i < faces.length; i += 3) {
    if (sizes[find(faces[i])] < 24) continue;
    for (let k = 0; k < 3; k++) faces[kept++] = faces[i + k];
  }
  faces.length = kept;
}

/**
 * The skin of a rock. `solid(u, h, v, out)` tells how far a point is outside it, less than nothing
 * inside: `u` along it, `v` across it and `h` up, within `box` ([u0, u1, v0, v1]), where its sides stand `out` of
 * their bare shape as its beds and joints have it; `beds` are laid through
 * it (see bedsOf), dipping by `dip` ([along, across]) and waving a little, and `place(u, h, v)` gives the point
 * in the world as [x, y, z]. `cell` is about how large its faces are and `tall` how high, `plain` for a rock seen from far off; `lump` how uneven it is.
 * Faces that lie wholly under the ground, whose height `ground(x, z)` gives, are left out: nobody ever sees them.
 * Gives back a geometry with normals and colours of its own, as a model's part has, yielding on the way (see core/slices.js).
 */
export function* rockSlices({
  box: [u0, u1, v0, v1],
  beds,
  solid,
  place,
  cell = 0.8,
  tall = cell * 1.3,
  plain = false,
  dip = [0, 0],
  lump = 0.5,
  size = 5,
  seed = 1,
  white = 0,
  turf = Infinity,
  stone = HONEY,
  crease = 27,
  ground = () => -Infinity,
}) {
  const rows = rowsOf(beds, tall, plain);
  const [nu, nv, ns] = [Math.ceil((u1 - u0) / cell) + 1, Math.ceil((v1 - v0) / cell) + 1, rows.length];
  const [du, dv] = [(u1 - u0) / (nu - 1), (v1 - v0) / (nv - 1)];
  /** How high the level `s` lies at (u, v). */
  const rise = (u, v) => dip[0] * u + dip[1] * v + 0.7 * (valueNoise(u * 0.13 + seed, v * 0.13, 7521) - 0.5);
  const values = new Float32Array(nu * nv * ns);
  const rises = new Float32Array(nu * nv);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) rises[j * nu + i] = rise(u0 + i * du, v0 + j * dv);
  yield 'rock';
  for (let k = 0; k < ns; k++) {
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const at = (k * nv + j) * nu + i;
        const [u, v] = [u0 + i * du, v0 + j * dv];
        const h = rows[k] + rises[j * nu + i];
        // Closed all round, whatever the mass does at the edge of the box.
        const edge = i === 0 || j === 0 || k === 0 || i === nu - 1 || j === nv - 1 || k === ns - 1;
        const out = relief(beds, rows[k], u, v, seed) - lump * 2 * lumps(u, h, v, size, 7523 + seed);
        const f = solid(u, h, v, out);
        values[at] = edge ? Math.max(f, 0.02) : f;
      }
    }
    yield 'rock';
    if (k % 12 === 11) yield 'rock';
  }
  // One corner of the skin in every cell the face runs through, in the middle of where it does.
  const cells = new Int32Array(nu * nv * ns).fill(-1);
  const points = [];
  const levels = [];
  const steps = [1, nu, nu * nv];
  const p = [0, 0, 0];
  for (let k = 0; k + 1 < ns; k++) {
    for (let j = 0; j + 1 < nv; j++) {
      for (let i = 0; i + 1 < nu; i++) {
        const at = (k * nv + j) * nu + i;
        let count = 0;
        let [su, sv, ss] = [0, 0, 0];
        for (let axis = 0; axis < 3; axis++) {
          const [b, c] = [(axis + 1) % 3, (axis + 2) % 3];
          for (let q = 0; q < 4; q++) {
            p[axis] = 0;
            p[b] = q & 1;
            p[c] = q >> 1;
            const from = at + p[0] + p[1] * steps[1] + p[2] * steps[2];
            const [f, g] = [values[from], values[from + steps[axis]]];
            if (f < 0 === g < 0) continue;
            p[axis] = f / (f - g);
            su += p[0];
            sv += p[1];
            ss += p[2];
            count++;
          }
        }
        if (!count) continue;
        cells[at] = levels.length;
        const s = rows[k] + (rows[k + 1] - rows[k]) * (ss / count);
        const [u, v] = [u0 + (i + su / count) * du, v0 + (j + sv / count) * dv];
        levels.push(s);
        points.push([u, s + rise(u, v), v]);
      }
    }
    yield 'rock';
  }
  yield 'rock';
  const world = points.map(([u, h, v]) => place(u, h, v));
  // Which way round a face goes, by whether `place` turns the rock's frame inside out.
  const [o, a, b, c] = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ].map(q => new THREE.Vector3(...place(u0 + q[0], q[1], v0 + q[2])));
  const turned = a.sub(o).dot(b.sub(o).cross(c.sub(o))) < 0;
  const hidden = world.map(([x, y, z]) => y < ground(x, z) - 0.3);
  const faces = [];
  const quad = (one, two, three, four, flip) => {
    if (hidden[one] && hidden[two] && hidden[three] && hidden[four]) return;
    const ring = flip !== turned ? [one, four, three, two] : [one, two, three, four];
    // Split along the shorter way across, which follows the ledges.
    const far = (m, n) =>
      (world[m][0] - world[n][0]) ** 2 + (world[m][1] - world[n][1]) ** 2 + (world[m][2] - world[n][2]) ** 2;
    if (far(ring[0], ring[2]) <= far(ring[1], ring[3]))
      faces.push(ring[0], ring[1], ring[2], ring[0], ring[2], ring[3]);
    else faces.push(ring[1], ring[2], ring[3], ring[1], ring[3], ring[0]);
  };
  for (let k = 0; k + 1 < ns; k++) {
    for (let j = 0; j + 1 < nv; j++) {
      for (let i = 0; i + 1 < nu; i++) {
        const at = (k * nv + j) * nu + i;
        const inside = values[at] < 0;
        const [x, y, z] = steps;
        if (j && k && inside !== values[at + x] < 0)
          quad(cells[at - y - z], cells[at - z], cells[at], cells[at - y], inside);
        if (i && k && inside !== values[at + y] < 0)
          quad(cells[at - x - z], cells[at - x], cells[at], cells[at - z], inside);
        if (i && j && inside !== values[at + z] < 0)
          quad(cells[at - x - y], cells[at - y], cells[at], cells[at - x], inside);
      }
    }
    yield 'rock';
  }
  dropCrumbs(faces, world.length);
  yield 'rock';
  // The way each corner looks, for its colour.
  const looks = new Float32Array(world.length * 3);
  const [e1, e2] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < faces.length; i += 3) {
    const [m, n, q] = [faces[i], faces[i + 1], faces[i + 2]];
    e1.set(world[n][0] - world[m][0], world[n][1] - world[m][1], world[n][2] - world[m][2]);
    e2.set(world[q][0] - world[m][0], world[q][1] - world[m][1], world[q][2] - world[m][2]);
    e1.cross(e2);
    for (const w of [m, n, q]) {
      looks[w * 3] += e1.x;
      looks[w * 3 + 1] += e1.y;
      looks[w * 3 + 2] += e1.z;
    }
  }
  const color = new THREE.Color();
  const shades = new Float32Array(world.length * 3);
  yield 'rock';
  world.forEach(([x, y, z], w) => {
    const up = looks[w * 3 + 1] / (Math.hypot(looks[w * 3], looks[w * 3 + 1], looks[w * 3 + 2]) || 1);
    const [u, , v] = points[w];
    const n = bedAt(beds, levels[w]);
    bedColor(color, x, y, z, { bed: n + seed, up, white, turf, stone });
    // Dark in the grooves, as deep as they are worn, and under an overhang.
    const near = Math.min(...[n, n + 1].map(k => (k && beds[k] ? Math.abs(levels[w] - beds[k].from) : 9)));
    const k = near === Math.abs(levels[w] - beds[n].from) ? n : n + 1;
    const groove = (0.1 + 0.3 * worn(k, u, v, seed)) * (1 - smoothstep(near, FLOOR, LIP));
    const open = (1 - groove) * (0.74 + 0.26 * smoothstep(up, -0.75, 0.05));
    shades.set([color.r * open, color.g * open, color.b * (open + (1 - open) * SHADE_BLUE)], w * 3);
  });
  yield 'rock';
  const positions = new Float32Array(faces.length * 3);
  const colors = new Float32Array(faces.length * 3);
  faces.forEach((w, i) => {
    positions.set(world[w], i * 3);
    colors.set([shades[w * 3], shades[w * 3 + 1], shades[w * 3 + 2]], i * 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  yield 'rock';
  const soft = softenShape(geometry, crease);
  yield 'rock';
  soft.userData.shade = new Float32Array(soft.attributes.position.count).fill(1);
  return soft;
}

/** A line through `points`, each [at, value] in order, held level past either end. */
export const along = points => at => {
  let i = 1;
  while (i < points.length - 1 && points[i][0] < at) i++;
  const [[a, from], [b, to]] = [points[i - 1], points[i]];
  return from + (to - from) * smoothstep(at, a, b);
};

/** Cuts a rock flat where a corner of it has broken off: each cut a way ([along, up, across]) and how far out that way it lies. */
export const cutTo = (value, cuts, u, h, v) => {
  let f = value;
  for (const [n, out] of cuts) f = roundMax(f, (n[0] * u + n[1] * h + n[2] * v - out) / Math.hypot(...n), 0.35);
  return f;
};

/**
 * A stack standing in the sea, `height` above it: a stump of the cliff with a neck where the sea cuts in at the
 * tide, stout over it, its top aslant and white with the birds; `side` ({ u, v, r, height }) is a lower part of it that still stands against it.
 */
export function* stackSlices(
  { x, z, r, height, oblong = 0.8, turn = 0, side },
  seed,
  { stone, white = 0.85, cell = Math.max(1.15, r * 0.29) } = {},
) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const reach = Math.max(r * 1.35, side ? Math.hypot(side.u, side.v) + side.r * 1.35 : 0) + 1;
  const [lean, slope] = [0.05 * Math.sin(seed * 1.7), 0.2 * Math.sin(seed * 2.9)];
  const size = Math.max(3, r * 0.8);
  /** One stump: how far (u, v) is outside it at the height `h`. */
  const stump = (u, v, h, wide, tall, out) => {
    const t = Math.min(1, Math.max(0, h) / tall);
    const neck = 0.16 * Math.exp(-(((h - 1.5) / 1.7) ** 2));
    const round =
      wide * (1.02 - neck + 0.14 * Math.sin(Math.min(1, t * 1.25) * Math.PI) - 0.3 * t ** 2.4) + 0.12 * Math.max(0, -h);
    // Between round and square in plan, as its joints left it.
    const [p, q] = [Math.abs(u - lean * h), Math.abs(v) / oblong];
    const off = (p ** 2.8 + q ** 2.8) ** (1 / 2.8);
    return roundMax(off - round - out * wide * 0.2, h - tall - slope * u - 0.4 * out, Math.min(1.4, wide * 0.3));
  };
  const cuts = [0, 1, 2].map(k => {
    const a = seed * 1.3 + k * 2.2;
    return [[Math.cos(a), 0.25 + 0.2 * k, Math.sin(a)], r * (0.95 - 0.04 * k) + height * (0.12 + 0.14 * k)];
  });
  return yield* rockSlices({
    box: [-reach, reach, -reach, reach],
    beds: bedsOf(-2.2, height + 2.5, Math.min(4.4, 1.6 + height * 0.17), seed, {
      out: r * 0.07,
      deep: 0.35 + r * 0.05,
    }),
    solid: (u, h, v, out) => {
      let f = cutTo(stump(u, v, h, r, height, out), cuts, u, h, v);
      if (side) f = -roundMax(-f, -stump(u - side.u, v - side.v, h, side.r, side.height, out), 0.8);
      return f;
    },
    place: (u, h, v) => [x + u * cos + v * sin, SEA.level + h, z - u * sin + v * cos],
    cell,
    plain: true,
    dip: [0.04, -0.03],
    lump: 0.7,
    size,
    seed,
    white,
    stone,
  });
}
