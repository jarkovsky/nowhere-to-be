// The winter's granite, standing in ribs with gullies and chimneys between them. A slope of the ground is
// taken as it is, looked at from the way that runs below it, and pushed out towards the way in
// tall blocks a few metres across wherever it is too steep for snow to lie; where it is not, the skin
// goes under the ground. It is drawn as the ground is (see ROCK in detail.js), with snow on whatever
// of it lies back, so it is not to be told from the ground round it but by its edges and its shadows.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { colorAsGround } from '../groundcolor.js';
import { terrainHeight } from '../terrain.js';

/** The size of the skin's cells along the slope and up it, and how far apart the ground is looked at out from the way. */
const ALONG = 2.3;
const UP = 2.4;
const STEP = 1.5;
/** How far into the hill the rim of the skin goes. */
const BURIED = 1.1;

const DARK = new THREE.Color('#596170');
const PALE = new THREE.Color('#858b96');

const chance = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** How far the rock stands out at `s` along the slope, `y` high: ribs that lean a little, each broken across in storeys that step back. */
function standsOut(s, y, seed) {
  let u = (s + y * 0.25) / 7.5 + seed;
  u += 0.3 * Math.sin(u * 2.3);
  const rib = Math.floor(u);
  const across = u - rib;
  const own = chance(rib, seed);
  const v = (y + own * 40) / (9 + own * 7);
  const storey = Math.floor(v);
  const block = chance(rib, storey + 17);
  const groove = 1 - smoothstep(Math.min(across, 1 - across), 0, 0.2);
  // Broad buttresses, with bays between them that hold snow.
  const broad = smoothstep(valueNoise(s / 27 + seed, y / 60, 8803), 0.3, 0.7);
  return broad * 2.2 + own * 1.7 + block * 1.3 - (v - storey) * 1.1 - groove * 1.2;
}

/** Leaves out the faces that are not part of a lump of rock large enough to be more than a flake lying on the snow. */
function lumps(faces, bare) {
  const count = bare.length;
  const root = Int32Array.from({ length: count }, (_, i) => i);
  const find = i => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  const rocky = faces.filter(four => four.reduce((sum, i) => sum + bare[i], 0) > 2);
  for (const four of rocky) for (const i of four) root[find(i)] = find(four[0]);
  const sizes = new Int32Array(count);
  for (const four of rocky) sizes[find(four[0])]++;
  return faces.filter(four => four.some(i => sizes[find(i)] >= 14));
}

/** The corners along the rim of what is left, where a face has no other beside it. */
function rimOf(faces) {
  const seen = new Map();
  for (const [a, b, c, d] of faces) {
    for (const [p, q] of [
      [a, b],
      [b, d],
      [d, c],
      [c, a],
    ]) {
      const name = p < q ? `${p},${q}` : `${q},${p}`;
      if (seen.has(name)) seen.set(name, null);
      else seen.set(name, [p, q]);
    }
  }
  return new Set([...seen.values()].filter(Boolean).flat());
}

/**
 * Stands the ribs of the slope on one `side` of `path`, `from` and `to` metres along it, looked for from `near`
 * to `reach` metres out, a slice at a time. There are none where `clear(spot)` is false. What comes
 * back is a geometry, or null if there is no rock there. Low down it hardly stands out of the slope, so that
 * a car at the foot of it is stopped by the ground before it is in the rock, and nothing solid is needed.
 */
export function* standRibs({ path, from, to, side, near, reach, seed, clear }) {
  const random = createRandom(8811 + seed);
  const columns = Math.round((to - from) / ALONG);
  // The slope at each column: how far out it is as high as each row, from the foot up.
  const slopes = [];
  for (let c = 0; c <= columns; c++) {
    const s = lerp(from, to, c / columns);
    const heights = [];
    for (let o = near; o <= reach; o += STEP) {
      const p = path.offset(s, side * o);
      if (o > near + 9 && path.nearest(p.x, p.z).distance < o * 0.94) break;
      heights.push(terrainHeight(p.x, p.z));
    }
    slopes.push({ s, heights });
    if (c % 4 === 0) yield 'ribs';
  }
  const first = Math.floor(Math.min(...slopes.map(({ heights }) => heights[0])) / UP);
  const rows = Math.ceil(Math.max(...slopes.map(({ heights }) => Math.max(...heights))) / UP) - first;
  yield 'ribs';
  const out = slopes.map(({ heights }) => {
    const list = [];
    let k = 0;
    for (let r = 0; r <= rows; r++) {
      const y = (first + r) * UP;
      while (k < heights.length && heights[k] < y) k++;
      if (k >= heights.length) list.push(null);
      else if (k === 0) list.push(near);
      else list.push(near + (k - 1 + (y - heights[k - 1]) / (heights[k] - heights[k - 1])) * STEP);
    }
    return list;
  });
  yield 'ribs';
  // The corners of the skin: where each is, how bare its rock is, and where the ground is behind it.
  const index = new Int32Array((columns + 1) * (rows + 1)).fill(-1);
  const [positions, bare, behind] = [[], [], []];
  for (let c = 0; c <= columns; c++) {
    const { s } = slopes[c];
    // Where the slope sets out from the ground beside the way.
    let foot = -Infinity;
    for (let r = 0; r <= rows; r++) {
      const o = out[c][r];
      if (o === null) continue;
      const y = (first + r) * UP;
      const [under, over] = [out[c][Math.max(0, r - 1)], out[c][Math.min(rows, r + 1)]];
      // As a rise over a run; at the foot, and over the crest, there is none of it.
      const steep = under === null || over === null || o <= near ? 0 : (2 * UP) / Math.max(over - under, 0.1);
      const patch = (valueNoise(s / 13 + seed, y / 19, 8807) - 0.5) * 0.9;
      const rock = clear(path.offset(s, side * o)) ? smoothstep(steep + patch, 1.05, 1.5) : 0;
      if (rock < 0.05) foot = y;
      const face = Math.max(
        near,
        o - rock * (0.35 + standsOut(s, y, seed) * (0.15 + 0.85 * smoothstep(y - foot, 1.5, 9))) + 0.5 * (1 - rock),
      );
      const q = path.offset(s, side * face);
      index[c * (rows + 1) + r] = bare.length;
      positions.push(q.x, y, q.z);
      bare.push(rock);
      behind.push([s, o]);
    }
    if (c % 3 === 0) yield 'ribs';
  }
  const all = [];
  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows; r++) {
      const four = [
        [c, r],
        [c + 1, r],
        [c, r + 1],
        [c + 1, r + 1],
      ].map(([i, j]) => index[i * (rows + 1) + j]);
      if (four.every(i => i >= 0) && four.some(i => bare[i] > 0.2)) all.push(four);
    }
  }
  yield 'ribs';
  const kept = lumps(all, bare);
  yield 'ribs';
  if (!kept.length) return null;
  // The rim goes into the hill, so that nobody sees in behind the skin.
  for (const i of rimOf(kept)) {
    const [s, o] = behind[i];
    const q = path.offset(s, side * (o + BURIED));
    positions[i * 3] = q.x;
    positions[i * 3 + 1] = Math.min(positions[i * 3 + 1], terrainHeight(q.x, q.z) - 0.2);
    positions[i * 3 + 2] = q.z;
    bare[i] = 0;
  }
  // Only the corners that are used.
  const slim = new Map();
  const triangles = [];
  yield 'ribs';
  for (const [a, b, c, d] of kept) {
    for (const i of side > 0 ? [a, c, b, b, c, d] : [a, b, c, c, b, d]) {
      if (!slim.has(i)) slim.set(i, slim.size);
      triangles.push(slim.get(i));
    }
  }
  yield 'ribs';
  const used = [...slim.keys()];
  const geometry = new THREE.BufferGeometry();
  const at = used.flatMap(i => positions.slice(i * 3, i * 3 + 3));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  yield 'ribs';
  const { normal } = geometry.attributes;
  const colors = new Uint8Array(used.length * 4);
  const lies = new Uint8Array(used.length * 4);
  const tone = new THREE.Color();
  const snow = new THREE.Color();
  for (const [n, i] of used.entries()) {
    const up = normal.getY(n);
    const [x, y, z] = at.slice(n * 3, n * 3 + 3);
    tone.copy(DARK).lerp(PALE, smoothstep(valueNoise(y / 5.5 + x / 140, z / 140 + y / 37, 931), 0.3, 0.7));
    // What snow lies on it is the snow of the slope, with the same blue in its hollows.
    colorAsGround(x, z, y, 0.97, snow, random);
    tone.lerp(snow, Math.max(smoothstep(up, 0.56, 0.82), 1 - bare[i]) * 0.95);
    colors.set(
      tone.toArray().map(v => v * 255),
      n * 4,
    );
    lies.set([Math.min(up, 1 - 0.35 * bare[i]) * 255, 255, 255, 255], n * 4);
    if (n % 300 === 299) yield 'ribs';
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4, true));
  geometry.setAttribute('lie', new THREE.BufferAttribute(lies, 4, true));
  return geometry;
}
