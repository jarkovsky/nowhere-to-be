// The ground of a place where people dig, build and haul, shaped here as the land is: heaps of sand, gravel and
// earth as they come to lie when they are tipped, puddles standing in the hollows and the ruts of wheels.
import * as THREE from 'three';
import { clamp, smoothstep } from '../../core/math.js';

/** How steeply loose sand or gravel lies: about 33 degrees. */
const REPOSE = 0.65;
/** How near to one another two corners' colours are at the least and the most, so that a heap is not one flat tone. */
const TONES = [0.93, 1.05];

const from = new THREE.Color();

/** `value`, but running over into 0 in a curve about `soft` wide. */
const above = (value, soft) => soft * Math.log1p(Math.exp(clamp(value / soft, -30, 30)));

/**
 * The height of a heap `r` from its middle and `turn` round it. Its sides are straight and as steep as `steep`; its
 * top, where it is cut off at `height`, and its foot are round. On the side `slid` some of it has come down: a
 * hollow under the top and a tongue at the foot.
 */
function heapAt(r, turn, { radius, height, steep, slid, seed }) {
  // Not quite round, but the same from every side at its very top, where all of them meet.
  const own = 0.045 * Math.sin(turn * 2 + seed * 1.9) + 0.03 * Math.sin(turn * 3 + seed * 4.1);
  const reach = radius * (0.93 + own * smoothstep(r / radius, 0, 0.4));
  // Blunt at the very top: loose stuff keeps no point.
  const side = above((reach - Math.hypot(r, radius * 0.1)) * steep, height * 0.045);
  const whole = height - above(height - side, height * 0.05);
  if (slid === null) return whole;
  const off = Math.atan2(Math.sin(turn - slid), Math.cos(turn - slid));
  const [hollow, tongue] = [Math.exp(-((off / 0.5) ** 2)), Math.exp(-((off / 0.34) ** 2))];
  const s = r / reach;
  const bulge = smoothstep(s, 0.5, 0.8) * (1 - smoothstep(s, 0.92, 1.2));
  const scar = smoothstep(s, 0.04, 0.2) * (1 - smoothstep(s, 0.45, 0.66));
  return whole + height * (0.1 * bulge * tongue - 0.1 * scar * hollow);
}

/** A heap as a shape: `rings` of corners, `around` in each, its middle at the origin and its foot a little under y = 0. */
function heapShape(heap, rings, around, color) {
  const [corners, normals, colors] = [[], [], []];
  const { radius, height, long, seed } = heap;
  // Closer together at the top and at the foot, where it bends.
  const out = Array.from({ length: rings + 1 }, (_, k) => {
    const t = k / rings;
    return radius * 1.16 * (t + 0.09 * Math.sin(t * Math.PI * 2));
  });
  const high = (r, turn) => heapAt(r, turn, heap) - 0.035 * height * smoothstep(r / radius, 0.9, 1.16) - 0.01;
  const at = (k, n) => {
    const turn = ((n + (k % 2) * 0.5) / around) * Math.PI * 2;
    const r = out[k];
    const [cos, sin, e] = [Math.cos(turn), Math.sin(turn), radius * 0.02];
    const down = (high(r + e, turn) - high(Math.max(0, r - e), turn)) / (r < e ? r + e : e * 2);
    const aside = r > e ? (high(r, turn + 0.05) - high(r, turn - 0.05)) / (0.1 * r) : 0;
    const normal = new THREE.Vector3((-down * cos + aside * sin) / long, 1, -down * sin - aside * cos).normalize();
    if (!k) normal.set(0, 1, 0);
    // What rolled furthest is the coarsest and lies darkest; what slid last is fresh.
    const grain = Math.sin(k * 12.9898 + (n % around) * 78.233 + seed) * 43758.5453;
    // At the top, where its corners are close together, the tones would make a star.
    const spread = (grain - Math.floor(grain) - 0.5) * smoothstep(r / radius, 0.15, 0.5);
    const tone = (TONES[0] + TONES[1]) / 2 + (TONES[1] - TONES[0]) * spread - 0.07 * smoothstep(r / radius, 0.6, 1);
    return { corner: [r * cos * long, high(r, turn), r * sin], normal, tone };
  };
  from.set(color);
  const add = (...those) => {
    for (const { corner, normal, tone } of those) {
      corners.push(...corner);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(from.r * tone, from.g * tone, from.b * tone);
    }
  };
  for (let k = 0; k < rings; k++) {
    for (let n = 0; n < around; n++) {
      const [a, b] = [at(k, n), at(k, n + 1)];
      // Every second ring is turned by half a step, so the ways across change over with it.
      const [c, d] = [at(k + 1, n), at(k + 1, n + 1)];
      if (k % 2) {
        const [e, f] = [at(k + 1, n + 1), at(k + 1, n + 2)];
        add(a, b, e);
        add(b, f, e);
      } else {
        if (k) add(a, b, c);
        add(b, d, c);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries({ position: corners, normal: normals, color: colors }))
    shape.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  // With a shade of its own it is lit by its own normals, as a model is, and looks round.
  shape.userData.shade = new Float32Array(corners.length / 3).fill(1);
  return shape;
}

/**
 * Adds a heap of something loose to `parts`, in `color`: a round cone `radius` across from its middle as it lies when
 * it is tipped, with a soft foot. `height` is where its top is cut off, if it is lower than it would be, `steep` how
 * steep its sides are, `long` how many times longer it is along its own X than across, and `slid` the way some of it has
 * slid (null for none). `at` is { x, y, z, ry }.
 */
export function addHeap(
  parts,
  { x, y, z, ry = 0 },
  color,
  { radius, steep = REPOSE, height = radius * 0.9 * steep, long = 1, slid = 0.7, seed = 0 },
) {
  const heap = { radius, height, steep, long, slid, seed };
  const size = radius > 1.5 ? [7, 17] : [6, 12];
  // The far shape has fewer corners round it, and nothing of what has slid.
  const off = 0.035 * radius * long + (slid === null ? 0.03 : 0.1) * height;
  parts.addNearAndFar(
    [[heapShape(heap, ...size, color), null, { x, y, z, ry }]],
    [[heapShape({ ...heap, slid: null }, 4, 12, color), null, { x, y, z, ry }]],
    { x, y: y + height / 2, z, apart: off, outline: off },
  );
}

/** The dry earth of a building plot (as the ground's colours have it), the same where it is freshly dug, and where wheels have pressed it. */
const EARTH = { dry: '#97795a', dug: '#6e5640', rut: '#7c654c', wet: '#6b563f' };

/** Flat on the ground at a place ({ x, y, z, ry }): corners `[x, z]` in the place's frame, three to a triangle, each `[x, y, z, colour]`. */
function addFlat(parts, { x, y, z, ry = 0 }, corners) {
  const shape = new THREE.BufferGeometry();
  const colors = corners.flatMap(([, , , color]) => from.set(color).toArray());
  shape.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      corners.flatMap(c => c.slice(0, 3)),
      3,
    ),
  );
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  parts.add(shape, null, { x, y, z, ry });
}

/** The corners of what lies between two rings of as many corners each. */
const betweenRings = (outer, inner) =>
  outer.flatMap((a, k) => {
    const n = (k + 1) % outer.length;
    return [a, inner[k], outer[n], outer[n], inner[k], inner[n]];
  });

/** A puddle in a hollow, about `r` across from its middle: wet mud round it that dries out into the ground's own colour, and the sky in the water. */
export function addPuddle(parts, at, r, turn) {
  const ring = (reach, y, color) =>
    Array.from({ length: 12 }, (_, k) => {
      const a = turn + (k / 12) * Math.PI * 2;
      const own = reach * (1 + 0.2 * Math.sin(a * 2 + turn * 3) + 0.1 * Math.sin(a * 3 + 1));
      return [Math.cos(a) * own * 1.35, y, Math.sin(a) * own * 0.8, color];
    });
  const [dry, wet, edge] = [ring(r * 2, 0.02, EARTH.dry), ring(r * 1.12, 0.03, EARTH.wet), ring(r, 0.034, '#7a7a70')];
  const middle = edge.map(() => [0, 0.036, 0, '#a3b4b7']);
  addFlat(parts, at, [...betweenRings(dry, wet), ...betweenRings(wet, edge), ...betweenRings(edge, middle)]);
}

/** Two ruts where lorries turn in from the street, before `at` and behind it, wearing out where they end. */
export function addRuts(parts, at) {
  const corners = [];
  for (const side of [-0.95, 0.95]) {
    const across = [0, 1, 2, 3, 4, 5].map(k => {
      const t = k / 5;
      const [middle, half] = [side * (1 + 0.45 * t * t), 0.14 + 0.12 * Math.sin(Math.PI * t)];
      const color = k === 0 || k === 5 ? EARTH.dry : EARTH.rut;
      return [-half, half].map(by => [middle + by, 0.028, 1.2 - 6.8 * t, color]);
    });
    for (let k = 0; k < 5; k++) {
      const [[a, b], [c, d]] = [across[k], across[k + 1]];
      corners.push(a, b, c, b, d, c);
    }
  }
  addFlat(parts, at, corners);
}

/** Ground that has been dug over, `width` by `depth` round `at`, its edge crumbling. */
export function addPatch(parts, at, width, depth) {
  const ring = (by, y, color) =>
    Array.from({ length: 24 }, (_, k) => {
      const a = (k / 24) * Math.PI * 2;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      // A rectangle with its corners well rounded.
      const reach = (Math.abs(cos) ** 5 + Math.abs(sin) ** 5) ** -0.2 * (1 + 0.03 * Math.sin(k * 2.4));
      return [cos * reach * (width / 2 + by), y, sin * reach * (depth / 2 + by), color];
    });
  const [edge, dug] = [ring(0.5, 0.02, EARTH.dry), ring(0, 0.04, EARTH.dug)];
  addFlat(parts, at, [
    ...betweenRings(edge, dug),
    ...betweenRings(
      dug,
      dug.map(() => [0, 0.04, 0, EARTH.dug]),
    ),
  ]);
}
