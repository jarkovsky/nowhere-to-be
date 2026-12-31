// The rock town's sandstone: towers, buttresses, mushroom and balanced rocks and a window arch,
// built once each as a handful of shapes and set about the land turned, scaled and squashed
// differently (see rockplan.js and landmarks/rocktowers.js). Pale banded stone, as in the valley's
// arch (see rockgate.js), blocky and rounded at the edges and lumpy: a stack of drums a little out
// of line, with a bed worn in at the waist, a groove every metre and a half where a bed ends, and a
// rounded cap.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom, valueNoise } from '../core/math.js';
import { runToEnd } from '../core/slices.js';

/** The stone's bands, as in the arch. */
const BANDS = ['#b9ad95', '#a99d86', '#c2b69c', '#9f947f'];
const TOP = new THREE.Color('#c9bea4');
const GROOVE = new THREE.Color('#7f7360');
const SIDES = 8;
/** How far into the ground the foot of each shape goes. */
export const SUNK = 1.4;

const PINE = ['#3f5f3a', '#4b6e40'];
const BIRCH_TRUNK = '#d8d2c0';
const BIRCH_LEAF = '#c9a23c';
const HEATHER = ['#8a5a6e', '#9a6676'];

/** A colour as a THREE.Color, once. */
const swatches = new Map();
const swatch = hex => {
  if (!swatches.has(hex)) swatches.set(hex, new THREE.Color(hex));
  return swatches.get(hex);
};

/**
 * The stone's colour at height `y` on a shape: a band of one of the four colours every `bed`
 * metres, and a dark groove where one ends, `groove` 0 to 1.
 */
function stone(out, y, { bed, seed, groove = 0, tone = 1 }) {
  const band = Math.floor(y / bed + 100);
  out.copy(swatch(BANDS[(band + seed) % BANDS.length]));
  out.multiplyScalar(tone * (0.96 + 0.08 * valueNoise(band * 3.1, seed * 1.7, 5)));
  if (groove > 0) out.lerp(GROOVE, groove * 0.75);
  return out;
}

/**
 * Triangles (not indexed) for a stack of rings `sides` round: each ring `{ y, r, ox, oz, color,
 * bulge }`, a polygon of radius r about (ox, oz), its corners pushed out and in by the shape
 * (`lump`, a function of the corner and the height). The top ring is closed over with a cap.
 */
function lathe(rings, { sides = SIDES, lump, stretch = [1, 1] }) {
  const positions = [];
  const colors = [];
  const points = rings.map(ring =>
    Array.from({ length: sides }, (_, k) => {
      const angle = (k / sides) * Math.PI * 2;
      const r = ring.r * lump(k, ring.y);
      return [ring.ox + Math.cos(angle) * r * stretch[0], ring.y, ring.oz + Math.sin(angle) * r * stretch[1]];
    }),
  );
  const push = (a, b, c, ca, cb, cc) => {
    positions.push(...a, ...b, ...c);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    const [lo, hi] = [rings[i].color, rings[i + 1].color];
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      const [a, b, c, d] = [points[i][k], points[i][n], points[i + 1][k], points[i + 1][n]];
      push(a, c, b, lo, hi, lo);
      push(b, c, d, lo, hi, hi);
    }
  }
  // The foot is closed too, so that nothing is seen through it where the ground falls away.
  const foot = rings[0];
  for (let k = 0; k < sides; k++) {
    push([foot.ox, foot.y, foot.oz], points[0][k], points[0][(k + 1) % sides], foot.color, foot.color, foot.color);
  }
  const top = rings.at(-1);
  const middle = [top.ox, top.y, top.oz];
  for (let k = 0; k < sides; k++) {
    push(middle, points.at(-1)[(k + 1) % sides], points.at(-1)[k], top.color, top.color, top.color);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The lumpiness of a shape: each corner a little in or out, differently at each height. */
function lumps(seed, amount = 0.11) {
  return (k, y) => 1 + amount * (valueNoise(k * 1.9 + seed * 7.3, y * 0.31, 11 + seed) - 0.5) * 2;
}

/** A few small things standing on the top of a shape: a pine, a birch or a tuft of heather. */
function topper(kind, y, ox, oz, seed) {
  const random = createRandom(seed * 31 + 7);
  const parts = [];
  const cone = (radius, height, base, hex, sides = 6) => {
    const geometry = flat(new THREE.ConeGeometry(radius, height, sides));
    geometry.translate(ox, base + height / 2, oz);
    paint(geometry, hex);
    parts.push(geometry);
  };
  const trunk = (radius, height, hex) => {
    const geometry = flat(new THREE.CylinderGeometry(radius * 0.8, radius, height, 5));
    geometry.translate(ox, y + height / 2, oz);
    paint(geometry, hex);
    parts.push(geometry);
  };
  if (kind === 'pine') {
    trunk(0.14, 0.7, '#5d4632');
    for (let k = 0; k < 3; k++) cone(0.95 - k * 0.22, 1.5, y + 0.5 + k * 0.85, PINE[k % 2]);
  } else if (kind === 'birch') {
    trunk(0.11, 1.9, BIRCH_TRUNK);
    const blob = flat(new THREE.IcosahedronGeometry(0.85, 0));
    blob.scale(1, 1.15, 1);
    blob.translate(ox, y + 2.3, oz);
    paint(blob, BIRCH_LEAF);
    parts.push(blob);
  } else {
    for (let k = 0; k < 3; k++) {
      const tuft = flat(new THREE.IcosahedronGeometry(0.45 + random() * 0.2, 0));
      tuft.scale(1.3, 0.7, 1.3);
      tuft.translate(ox + (random() - 0.5) * 1.2, y + 0.15, oz + (random() - 0.5) * 1.2);
      paint(tuft, HEATHER[k % 2]);
      parts.push(tuft);
    }
  }
  return parts;
}

/**
 * What softenRock (see rocks.js) does, for the shapes here, quicker: each corner takes the normal and the
 * colour of the faces round it that meet at less than `crease` degrees, so the light and the colour run
 * smoothly over the rock while its ledges and ridges stay sharp. For non-indexed geometry with a colour
 * on each corner.
 */
export function softenShape(geometry, crease = 50) {
  const position = geometry.attributes.position.array;
  const color = geometry.attributes.color.array;
  const count = position.length / 3;
  const faces = new Float32Array(count * 3);
  const corner = new Int32Array(count * 3);
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [i * 3, (i + 1) * 3, (i + 2) * 3];
    const [ux, uy, uz] = [
      position[b] - position[a],
      position[b + 1] - position[a + 1],
      position[b + 2] - position[a + 2],
    ];
    const [vx, vy, vz] = [
      position[c] - position[a],
      position[c + 1] - position[a + 1],
      position[c + 2] - position[a + 2],
    ];
    // Weighted by the face's size: twice its area is the cross product's length.
    for (let k = a; k <= c; k += 3) {
      faces[k] = uy * vz - uz * vy;
      faces[k + 1] = uz * vx - ux * vz;
      faces[k + 2] = ux * vy - uy * vx;
    }
  }
  // How long each face's is, by its corners.
  const lengths = new Float64Array(count);
  for (let i = 0; i < count; i++) lengths[i] = Math.hypot(faces[i * 3], faces[i * 3 + 1], faces[i * 3 + 2]);
  const heads = new Map();
  const next = new Int32Array(count).fill(-1);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) corner[i * 3 + k] = Math.round(position[i * 3 + k] * 1000);
    const key =
      Math.imul(corner[i * 3], 73856093) ^
      Math.imul(corner[i * 3 + 1], 19349663) ^
      Math.imul(corner[i * 3 + 2], 83492791);
    next[i] = heads.get(key) ?? -1;
    heads.set(key, i);
  }
  const limit = Math.cos((crease * Math.PI) / 180);
  const smooth = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const key =
      Math.imul(corner[i * 3], 73856093) ^
      Math.imul(corner[i * 3 + 1], 19349663) ^
      Math.imul(corner[i * 3 + 2], 83492791);
    const own = lengths[i] || 1;
    const [ox, oy, oz] = [faces[i * 3] / own, faces[i * 3 + 1] / own, faces[i * 3 + 2] / own];
    let [nx, ny, nz, r, g, b, n] = [0, 0, 0, 0, 0, 0, 0];
    for (let j = heads.get(key); j !== -1; j = next[j]) {
      if (
        corner[j * 3] !== corner[i * 3] ||
        corner[j * 3 + 1] !== corner[i * 3 + 1] ||
        corner[j * 3 + 2] !== corner[i * 3 + 2]
      )
        continue;
      const length = lengths[j];
      if (length > 0 && (faces[j * 3] * ox + faces[j * 3 + 1] * oy + faces[j * 3 + 2] * oz) / length < limit) continue;
      nx += faces[j * 3];
      ny += faces[j * 3 + 1];
      nz += faces[j * 3 + 2];
      r += color[j * 3];
      g += color[j * 3 + 1];
      b += color[j * 3 + 2];
      n++;
    }
    const length = Math.hypot(nx, ny, nz);
    smooth[i * 3] = length > 0 ? nx / length : ox;
    smooth[i * 3 + 1] = length > 0 ? ny / length : oy;
    smooth[i * 3 + 2] = length > 0 ? nz / length : oz;
    colors[i * 3] = n ? r / n : color[i * 3];
    colors[i * 3 + 1] = n ? g / n : color[i * 3 + 1];
    colors[i * 3 + 2] = n ? b / n : color[i * 3 + 2];
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(smooth, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** A geometry with each triangle's own corners, as it is or made so. */
const flat = geometry => (geometry.index ? geometry.toNonIndexed() : geometry);

/** Gives every corner of a geometry one colour. */
function paint(geometry, hex) {
  const color = swatch(hex);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('normal');
  return geometry;
}

/** Joins non-indexed geometries with positions, normals and colours into one. */
function join(parts) {
  const count = parts.reduce((sum, part) => sum + part.attributes.position.count, 0);
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'color']) {
    const array = new Float32Array(count * 3);
    let at = 0;
    for (const part of parts) {
      array.set(part.attributes[name].array, at);
      at += part.attributes[name].array.length;
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(array, 3));
  }
  return geometry;
}

/**
 * A tower: `drums` stacked drums of `radius` round to `height` tall, each a little out of line
 * with the one below, one with a bed worn in at its waist, narrowing a little as they rise, then
 * a rounded cap. Rings every half metre or so, and a groove every `bed` metres.
 */
function tower(
  seed,
  { radius, height, drums, waist = -1, wide = 1, bed = 1.5, on = null, stretch = [1, 1], sides = SIDES },
) {
  const random = createRandom(seed * 977 + 3);
  const colorOf = (y, groove) => stone(new THREE.Color(), y, { bed, seed, groove });
  const rings = [];
  const ring = (y, r, ox, oz, groove = 0) => rings.push({ y, r, ox, oz, color: colorOf(y, groove) });
  // The heights of the drums: tall and short ones, adding up to `height` less the cap.
  const weights = Array.from({ length: drums }, (_, d) => (d === waist ? 0.55 : 0.8 + random() * 0.7));
  const cap = Math.min(2.2, height * 0.12);
  const total = weights.reduce((a, b) => a + b, 0);
  let [y, ox, oz] = [-SUNK, 0, 0];
  for (let d = 0; d < drums; d++) {
    const h = (weights[d] / total) * (height - cap + SUNK);
    const r = radius * (d === waist ? 0.72 : 1 - 0.04 * d + (random() - 0.5) * 0.14) * (d === drums - 1 ? wide : 1);
    if (d) {
      ox = Math.max(-radius * 0.22, Math.min(radius * 0.22, ox + (random() - 0.5) * radius * 0.4));
      oz = Math.max(-radius * 0.22, Math.min(radius * 0.22, oz + (random() - 0.5) * radius * 0.4));
    }
    const b = Math.min(0.5, h * 0.2);
    ring(y, r * 0.86, ox, oz, 0.35);
    ring(y + b, r, ox, oz);
    const first = y + b + 0.5;
    const last = y + h - b - 0.5;
    for (let line = Math.ceil(first / bed) * bed; line < last; line += bed) {
      ring(line, r * 0.94, ox, oz, 1);
    }
    ring(y + h - b, r, ox, oz);
    ring(y + h, r * 0.86, ox, oz, 0.35);
    y += h;
  }
  // The rounded cap, paler on its top.
  const last = rings.at(-1);
  const [cr, ctop] = [last.r / 0.86, (c, f) => c.lerp(TOP, f)];
  for (const [rise, shrink, pale] of [
    [0.25, 1, 0.3],
    [cap * 0.55, 0.88, 0.5],
    [cap * 0.9, 0.55, 0.75],
    [cap, 0.22, 1],
  ]) {
    rings.push({
      y: y + rise,
      r: cr * shrink,
      ox: last.ox,
      oz: last.oz,
      color: ctop(colorOf(y + rise, 0), pale),
    });
  }
  const geometry = lathe(rings, { lump: lumps(seed, 0.15), stretch, sides });
  const parts = [geometry];
  if (on) parts.push(...topper(on, y + cap, last.ox, last.oz, seed));
  return { geometry: join(parts), radius: radius * 0.92, height };
}

/**
 * A buttress: a wall of rock standing against a cliff, made of columns of different heights side
 * by side, each a stack of drums as a tower is but broader across than deep, so that the cracks
 * between them run the whole height of its front and its top is ragged. Its front is +z and its
 * back goes into the cliff.
 */
function buttress(seed, columns) {
  const parts = columns.map(({ x, z = 0, ...column }, k) => {
    const shape = tower(seed * 10 + k, { ...column, stretch: [1.15, 1], sides: 6 });
    shape.geometry.translate(x, 0, z);
    return shape.geometry;
  });
  const width = Math.max(...columns.map(c => Math.abs(c.x) + c.radius * 1.15)) * 2;
  const depth = Math.max(...columns.map(c => c.radius)) * 2;
  const height = Math.max(...columns.map(c => c.height));
  return { geometry: join(parts), radius: depth / 2, width, height };
}

/** A mushroom rock: a short stem and a wide cap that overhangs it all round. */
function mushroom(seed) {
  const bed = 1;
  const colorOf = (y, groove = 0) => stone(new THREE.Color(), y, { bed, seed, groove });
  const specs = [
    [-SUNK, 0.95, 0.4],
    [0, 0.8, 0.2],
    [1, 0.66, 0],
    [2, 0.7, 0],
    [2.6, 0.9, 0.5],
    [2.9, 1.9, 0.5],
    [3.2, 2.25, 0],
    [3.6, 2.2, 0],
    [4.05, 1.5, 0],
    [4.35, 0.6, 0],
  ];
  const rings = specs.map(([y, r, g], i) => ({
    y,
    r,
    ox: 0,
    oz: 0,
    color: i > 7 ? colorOf(y, g).lerp(TOP, 0.6) : colorOf(y, g),
  }));
  return { geometry: lathe(rings, { lump: lumps(seed, 0.09) }), radius: 1.05, height: 4.4 };
}

/** A balanced rock: a block on a narrow neck, on a broad foot. */
function balanced(seed) {
  const bed = 1;
  const colorOf = (y, groove = 0) => stone(new THREE.Color(), y, { bed, seed, groove });
  const specs = [
    [-SUNK, 1.7, 0.3],
    [0, 1.9, 0],
    [0.9, 1.6, 0],
    [1.4, 0.75, 0.4],
    [2.1, 0.55, 0.6],
    [2.6, 0.8, 0.5],
    [2.9, 1.7, 0.4],
    [3.6, 2.05, 0],
    [4.6, 2.0, 0],
    [5.3, 1.35, 0],
    [5.7, 0.55, 0],
  ];
  const rings = specs.map(([y, r, g], i) => ({
    y,
    r,
    ox: i > 4 ? 0.25 : 0,
    oz: 0,
    color: i > 9 ? colorOf(y, g).lerp(TOP, 0.6) : colorOf(y, g),
  }));
  return { geometry: lathe(rings, { lump: lumps(seed, 0.1) }), radius: 1.75, height: 5.7 };
}

/** A low arch of rock, a window a person could walk through, standing across its z. */
function arch(seed) {
  const bed = 1;
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const [inner, outer, deep, steps] = [1.35, 2.75, 1.5, 10];
  // The arch's ring in x and y, as a stack of quads swept through half a turn, with a face at
  // each end buried in the ground.
  const edge = (t, radius, z) => {
    const a = t * Math.PI;
    const lump = 1 + 0.08 * (valueNoise(t * 5 + seed, radius * 2, 77) - 0.5) * 2;
    return [Math.cos(a) * radius * lump, Math.sin(a) * radius * lump * 1.05, z];
  };
  const tri = (a, b, c) => {
    for (const v of [a, b, c]) {
      positions.push(...v);
      stone(color, v[1], { bed, seed, groove: 0 });
      if (v[1] > 2.6) color.lerp(TOP, 0.4);
      colors.push(color.r, color.g, color.b);
    }
  };
  const quad = (a, b, c, d) => {
    tri(a, b, c);
    tri(b, d, c);
  };
  for (let i = 0; i < steps; i++) {
    const [t0, t1] = [i / steps, (i + 1) / steps];
    // Outer face, inner face, front and back, going round the section.
    const [o0, o1] = [edge(t0, outer, -deep), edge(t1, outer, -deep)];
    const [O0, O1] = [edge(t0, outer, deep), edge(t1, outer, deep)];
    const [i0, i1] = [edge(t0, inner, -deep), edge(t1, inner, -deep)];
    const [I0, I1] = [edge(t0, inner, deep), edge(t1, inner, deep)];
    quad(o0, O0, o1, O1);
    quad(I0, i0, I1, i1);
    quad(O0, I0, O1, I1);
    quad(i0, o0, i1, o1);
  }
  for (const t of [0, 1]) {
    const [a, b, c, d] = [edge(t, outer, -deep), edge(t, outer, deep), edge(t, inner, -deep), edge(t, inner, deep)];
    for (const v of [a, b, c, d]) v[1] -= SUNK;
    if (t) quad(c, a, d, b);
    else quad(a, c, b, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return { geometry, radius: 2.9, height: outer * 1.05 };
}

/**
 * A lumpy block of rock `x` by `y` by `z` metres, its edges rounded, banded as the towers are,
 * with its middle at the origin: for slabs, the blocks of walls and the rest of what is built
 * of cut stone and loose rock. `tone` darkens or lightens it.
 */
export function stoneBlock(x, y, z, seed, { bevel = 0.35, lump = 0.12, tone = 1, bed = 1.5, pale = 0 } = {}) {
  const geometry = flat(new RoundedBoxGeometry(x, y, z, 1, Math.min(bevel, x / 2.2, y / 2.2, z / 2.2)));
  geometry.deleteAttribute('uv');
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
    const n = valueNoise(px * 0.55 + seed * 3.3, pz * 0.55 + py * 0.4, 91 + seed) - 0.5;
    const f = 1 + lump * n * 2;
    position.setXYZ(i, px * f, py * (1 + lump * 0.4 * n), pz * f);
    stone(color, py + y / 2, { bed, seed, tone });
    if (pale) color.lerp(TOP, pale);
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Collects blocks of lumpy rock (see stoneBlock) set about with a matrix each, softened as the towers
 * are, into one mesh. Blocks of the same size and `variant` share one softened shape.
 */
export class StoneBuilder {
  constructor() {
    this.parts = [];
    this.shapes = new Map();
  }

  /** A block `size` ([x, y, z]) metres of shape `variant`, placed by `matrix`; `tone` darkens or lightens it. */
  block(size, variant, matrix, { tone = 1, pale = 0, bevel = 0.35, lump = 0.12 } = {}) {
    const key = `${size.join('|')}|${variant}|${pale}|${bevel}|${lump}`;
    if (!this.shapes.has(key)) {
      this.shapes.set(key, softenShape(stoneBlock(...size, variant, { bevel, lump, pale }), 55));
    }
    const geometry = this.shapes.get(key).clone().applyMatrix4(matrix);
    if (tone !== 1) {
      const color = geometry.attributes.color;
      for (let i = 0; i < color.count; i++)
        color.setXYZ(i, color.getX(i) * tone, color.getY(i) * tone, color.getZ(i) * tone);
    }
    this.parts.push(geometry);
    return geometry;
  }

  /** The blocks as one mesh drawn with the rock material. */
  geometry() {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    return merged;
  }
}

/** The shapes, built the first time they are wanted. */
let built = null;

/**
 * The shapes the rock town is made of, each `{ geometry, radius, height }` with the geometry
 * non-indexed, softened, coloured and standing on y = 0 (with its foot sunk a metre and a half below
 * that): `towers` (five), `buttresses` (two), `mushrooms` (two), `balanced` (one) and `arches` (one).
 */
export const sandstoneKit = () => runToEnd(sandstoneKitSlices());

/** The same, yielding after each shape so the game can build it a slice at a time (see core/slices.js). */
export function* sandstoneKitSlices() {
  if (built) return built;
  const makers = {
    towers: [
      () => tower(1, { radius: 2.5, height: 23, drums: 5, waist: 2, on: 'pine', bed: 1.7 }),
      () => tower(2, { radius: 4, height: 14, drums: 3, waist: 1, bed: 1.7 }),
      () => tower(3, { radius: 3.2, height: 18, drums: 4, waist: 2, wide: 1.18, on: 'birch', bed: 1.6 }),
      () => tower(4, { radius: 4.4, height: 9, drums: 3, waist: 1, wide: 1.12, bed: 1.5 }),
      () => tower(5, { radius: 2.9, height: 20, drums: 6, waist: 3, on: 'heather', bed: 1.6 }),
    ],
    buttresses: [
      () =>
        buttress(1, [
          { x: -4.6, radius: 3.4, height: 31, drums: 5, waist: 3, bed: 2.4 },
          { x: 0.2, z: 0.8, radius: 3.6, height: 34, drums: 6, waist: 2, bed: 2.4 },
          { x: 4.8, z: -0.3, radius: 3.3, height: 27, drums: 5, waist: 1, bed: 2.4 },
        ]),
      () =>
        buttress(2, [
          { x: -7.4, radius: 3.3, height: 26, drums: 4, waist: 2, bed: 2.4 },
          { x: -2.6, z: 0.6, radius: 3.5, height: 33, drums: 6, waist: 3, bed: 2.4 },
          { x: 2.4, radius: 3.4, height: 36, drums: 6, waist: 2, bed: 2.4 },
          { x: 7.2, z: 0.5, radius: 3.3, height: 29, drums: 5, waist: 1, bed: 2.4 },
        ]),
    ],
    mushrooms: [() => mushroom(7), () => mushroom(8)],
    balanced: [() => balanced(9)],
    arches: [() => arch(11)],
  };
  const kit = {};
  for (const [kind, shapes] of Object.entries(makers)) {
    kit[kind] = [];
    for (const make of shapes) {
      const shape = make();
      kit[kind].push({ ...shape, geometry: softenShape(shape.geometry, 52) });
      yield 'kit';
    }
  }
  built = kit;
  return built;
}
