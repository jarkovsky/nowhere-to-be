// The shapes of the trees and bushes scattered over the land: conifers of many drooping tiers of
// boughs, broadleaved trees and birches with crowns of leafy clumps over a forking trunk, and the
// undergrowth between them. Each is built corner by corner, with the light and shade of its crown
// painted into its colours: pale at the tips of the boughs and on the tops of the clumps, dark
// inside and underneath. The leaves are painted pale and take each tree's own tint (see
// foliageMaterial in detail.js), the shaded ones a little less of it, so that shade is cooler
// rather than only darker; the trunks keep their own colour. Corners that triangles share are the
// same in every way, so the graphics chip works each out once (see shareCorners in scatter.js).
// Every shape stands with its foot at the origin. The boughs and the tufts of leaves are single
// sheets, so they are drawn with the 'boughs' foliage material, which shows both their sides
// (`userData.sheets`); a shape without them can take the 'crowns' one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '../core/math.js';
import { runToEnd } from '../core/slices.js';

/** Leaves are painted pale, and each tree's own tint gives them their colour. */
export const LEAVES = '#e8eae0';
export const TRUNK = '#7a6d52';
const BIRCH_BARK = '#ece8dc';
const BIRCH_MARKS = '#3f4440';
/** The bark of a pine high up, where it is thin and red. */
const PINE_BARK = '#a8683f';

const pale = new THREE.Color(LEAVES);

/**
 * A leaf colour: the pale paint times `shade`, one number or one for each of red, green and blue.
 * Shade a little bluer than light keeps the dark of a crown from going muddy.
 */
function leaf(shade) {
  const [r, g, b] = typeof shade === 'number' ? [shade, shade, shade] : shade;
  return [pale.r * r, pale.g * g, pale.b * b];
}

const bark = (color, shade = 1) => {
  const c = new THREE.Color(color);
  return [c.r * shade, c.g * shade, c.b * shade];
};

const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

/** How the boughs of a conifer are lit: dark where they come out from under the tier above, pale at their tips. */
const BOUGH = {
  inner: leaf([0.2, 0.26, 0.33]),
  shade: leaf([0.34, 0.41, 0.46]),
  middle: leaf([0.7, 0.76, 0.68]),
  tip: leaf([1.12, 1.14, 0.9]),
};

/** And the clumps of a broadleaved crown: pale on top, dark underneath. */
const CLUMP = {
  top: leaf([1.16, 1.13, 0.94]),
  side: leaf([0.78, 0.79, 0.8]),
  under: leaf([0.38, 0.41, 0.52]),
};

/**
 * A shape being built: corners, each with its place, colour and how much of the tree's tint it
 * takes, and the triangles between them. A corner used by several triangles is shaded smoothly
 * across them; to crease the shape, give each side corners of its own.
 */
export class Shape {
  constructor() {
    this.places = [];
    this.colors = [];
    this.tints = [];
    this.leans = [];
    this.triangles = [];
    /** The corners that take no tint and yet are no wood: leaves painted a colour of their own. */
    this.loose = new Set();
    /** The middle of the ring each corner of a stem or a bough is on, by its number: what it thins to. */
    this.hearts = new Map();
  }

  /**
   * Adds a corner and gives back its number. `lean` ([x, y, z, share]) turns the way it faces
   * towards a direction of its own by that share, so that a whole crown is lit as one soft form.
   */
  corner(x, y, z, color, tinted = 1, lean = null) {
    this.places.push(x, y, z);
    this.colors.push(color[0], color[1], color[2]);
    this.tints.push(tinted);
    this.leans.push(lean);
    return this.tints.length - 1;
  }

  /** A triangle between three corners, seen from the side on which they run anticlockwise. */
  triangle(a, b, c) {
    this.triangles.push(a, b, c);
    return this;
  }

  /** A fan of triangles from `middle` round the ring of corners `rim`, which is closed; `flip` turns them to face the other way. */
  fan(middle, rim, flip = false) {
    rim.forEach((a, i) => {
      const b = rim[(i + 1) % rim.length];
      if (flip) this.triangle(middle, a, b);
      else this.triangle(middle, b, a);
    });
    return this;
  }

  /** A band of triangles between two closed rings of as many corners each, `upper` above `lower`. */
  band(lower, upper) {
    for (const ring of [lower, upper]) {
      const heart = [0, 1, 2].map(k => ring.reduce((sum, i) => sum + this.places[i * 3 + k], 0) / ring.length);
      for (const i of ring) this.hearts.set(i, heart);
    }
    lower.forEach((a, i) => {
      const j = (i + 1) % lower.length;
      this.triangle(a, upper[i], upper[j]).triangle(a, upper[j], lower[j]);
    });
    return this;
  }

  get count() {
    return this.triangles.length / 3;
  }

  /**
   * How far from `origin` ([x, y, z]) along `way`, a direction, the outermost of the triangles is
   * crossed, counting them from number `first` to before `last`, or 0 if none is: where something
   * hung on the shape that way would sit on its faces.
   */
  reach(origin, way, first = 0, last = this.count) {
    const ray = new THREE.Ray(new THREE.Vector3(...origin), new THREE.Vector3(...way).normalize());
    const [a, b, c, hit] = [0, 0, 0, 0].map(() => new THREE.Vector3());
    const { places, triangles } = this;
    let reach = 0;
    for (let t = first * 3; t < last * 3; t += 3) {
      a.fromArray(places, triangles[t] * 3);
      b.fromArray(places, triangles[t + 1] * 3);
      c.fromArray(places, triangles[t + 2] * 3);
      if (ray.intersectTriangle(a, b, c, false, hit)) reach = Math.max(reach, hit.distanceTo(ray.origin));
    }
    return reach;
  }

  /**
   * The geometry: three corners to a triangle, with `position`, `normal`, `color` and `tinted`.
   * `sheets` says it has single sheets in it that are seen from both sides.
   */
  geometry(sheets = false) {
    return runToEnd(this.geometrySlices(sheets));
  }

  /** The same, a slice at a time (see core/slices.js). */
  *geometrySlices(sheets = false) {
    const { places, triangles } = this;
    const corners = this.tints.length;
    const normals = new Float32Array(corners * 3);
    const [a, b, c, ab, ac] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());
    yield 'faces';
    for (let t = 0; t < triangles.length; t += 3) {
      if (t % 24000 === 23997) yield 'faces';
      a.fromArray(places, triangles[t] * 3);
      b.fromArray(places, triangles[t + 1] * 3);
      c.fromArray(places, triangles[t + 2] * 3);
      // Twice the triangle's area long, so that big faces count for more.
      ab.subVectors(b, a).cross(ac.subVectors(c, a));
      for (let k = 0; k < 3; k++) {
        const at = triangles[t + k] * 3;
        normals[at] += ab.x;
        normals[at + 1] += ab.y;
        normals[at + 2] += ab.z;
      }
    }
    yield 'faces';
    yield 'faces';
    for (let i = 0; i < corners; i++) {
      if (i % 4000 === 3999) yield 'corners';
      a.fromArray(normals, i * 3).normalize();
      const lean = this.leans[i];
      if (lean) a.multiplyScalar(1 - lean[3]).addScaledVector(b.set(lean[0], lean[1], lean[2]).normalize(), lean[3]);
      a.normalize().toArray(normals, i * 3);
    }
    const count = triangles.length;
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    const tinted = new Float32Array(count);
    yield 'corners';
    yield 'corners';
    for (let n = 0; n < count; n++) {
      if (n % 12000 === 11999) yield 'triangles';
      const i = triangles[n];
      for (let k = 0; k < 3; k++) {
        position[n * 3 + k] = places[i * 3 + k];
        normal[n * 3 + k] = normals[i * 3 + k];
        color[n * 3 + k] = this.colors[i * 3 + k];
      }
      tinted[n] = this.tints[i];
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setAttribute('tinted', new THREE.BufferAttribute(tinted, 1));
    geometry.computeBoundingSphere();
    // Shaded smoothly (see plant in dev/models.js).
    geometry.userData.crown = true;
    yield 'triangles';
    geometry.userData.sheets = sheets;
    // For what changes shape a leaf at a time: all else that takes no tint is wood (see bothShapes in scatter.js).
    if (this.loose.size) geometry.userData.loose = Uint8Array.from(triangles, i => Number(this.loose.has(i)));
    if (this.hearts.size) {
      geometry.userData.hearts = Float32Array.from({ length: count * 3 }, (_, n) => {
        const [i, k] = [triangles[Math.floor(n / 3)], n % 3];
        return this.hearts.get(i)?.[k] ?? (k === 1 ? places[i * 3 + 1] : 0);
      });
    }
    return geometry;
  }
}

/**
 * A trunk: rings of `sides` corners at the given [height, radius, colour], closed underneath and
 * drawn to a point at `top`, each ring turned by `twist` against the one below. `lean` ([x, z] for each metre up) lets it stand a little crooked.
 */
export function addTrunk(shape, rings, top, { sides = 5, turn = 0, twist = 0.4, lean = [0, 0], closed = true } = {}) {
  const made = rings.map(([y, radius, color], n) =>
    Array.from({ length: sides }, (_, i) => {
      const a = turn + n * twist + (i / sides) * Math.PI * 2;
      return shape.corner(lean[0] * y + Math.cos(a) * radius, y, lean[1] * y + Math.sin(a) * radius, color, 0);
    }),
  );
  for (let n = 0; n + 1 < made.length; n++) shape.band(made[n], made[n + 1]);
  const [y, color] = top;
  shape.fan(shape.corner(lean[0] * y, y, lean[1] * y, color, 0), made.at(-1));
  if (closed) for (let i = 1; i + 1 < sides; i++) shape.triangle(made[0][0], made[0][i], made[0][i + 1]);
  return shape;
}

/**
 * A tier of a conifer's boughs round the trunk at (x, z). Each bough is one long triangle: broad
 * where it comes out from under the tier above at height `top`, close to the trunk, and drooping
 * to a point `radius` out at height `tip`. They are broad enough to lie over one another near
 * the trunk, so together they make a steep skirt with a jagged hem, dark at the top, where the
 * tier above hangs over it, and pale at the tips. `ragged` is how far the boughs differ from each
 * other, `dark` how deep in the shade of the boughs above the tier is, and `soft` how far the
 * light runs round the whole tree rather than over each bough. A bough is a single sheet, to be
 * drawn so that it is seen from beneath too.
 */
export function addBoughs(
  shape,
  random,
  { x = 0, z = 0, top, tip, radius, branches, turn = 0, root = 0.25, broad = 1.5, ragged = 0.2, dark = 0, soft = 0.4 },
) {
  const vary = amount => 1 + (random() * 2 - 1) * amount;
  const step = (Math.PI * 2) / branches;
  const lit = color => mix(color, BOUGH.inner, dark);
  // How broad a bough is where it leaves the trunk, to be `broad` times its share of the round half way out.
  const half = (broad * Math.PI * (root + 1) * radius) / branches;
  for (let i = 0; i < branches; i++) {
    const a = turn + (i + (random() - 0.5) * ragged * 1.6) * step;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [near, far] = [radius * root, radius * vary(ragged * 0.6)];
    const [high, low] = [top + (random() - 0.5) * ragged * 0.5, tip - (top - tip) * (vary(ragged) - 1)];
    const out = up => [c, up, s, soft];
    const base = lit(mix(BOUGH.inner, BOUGH.shade, random()));
    const pale = lit(mix(BOUGH.tip, BOUGH.middle, random() * 0.4));
    const point = shape.corner(x + c * far, low, z + s * far, pale, 1, out(0.3));
    const left = shape.corner(x + c * near + s * half, high, z + s * near - c * half, base, 1, out(0.7));
    const right = shape.corner(x + c * near - s * half, high, z + s * near + c * half, base, 1, out(0.7));
    shape.triangle(left, right, point);
  }
  return shape;
}

/** A plain cone of boughs for a conifer seen from far off: open underneath, dark at its top and pale at its foot, as the tiers it stands for are. */
function addCone(shape, { y, radius, rise, sides, turn = 0, top = 0.14, foot = 0.52 }) {
  // Its corners face more upward than its sides do, as the boughs it stands for do, so it takes the sun as they would.
  const apex = shape.corner(0, y + rise, 0, mix(BOUGH.inner, BOUGH.tip, top), 1, [0, 1, 0, 0.4]);
  const rim = Array.from({ length: sides }, (_, i) => {
    const a = turn + (i / sides) * Math.PI * 2;
    return shape.corner(Math.cos(a) * radius, y, Math.sin(a) * radius, mix(BOUGH.inner, BOUGH.tip, foot), 1, [
      Math.cos(a),
      0.5,
      Math.sin(a),
      0.5,
    ]);
  });
  return shape.fan(apex, rim);
}

/**
 * The conifers, by name: how tall each is, where its boughs begin, how wide they reach at the
 * foot of the crown and how that narrows towards the top (`taper` under 1 keeps it full higher
 * up), how many tiers of how many boughs, and how they hang.
 */
const CONIFERS = {
  // Slim and regular, its boughs hanging steeply.
  spruce: {
    height: 13.5,
    foot: 1.7,
    reach: 2.65,
    taper: 1,
    tiers: 20,
    boughs: [28, 7],
    slope: 0.66,
    ragged: 0.24,
    seed: 11,
  },
  // Fuller, with fewer and broader tiers that stand out more level.
  fir: {
    height: 13.2,
    foot: 1.6,
    reach: 2.85,
    taper: 0.9,
    tiers: 16,
    boughs: [26, 8],
    slope: 0.52,
    ragged: 0.3,
    seed: 23,
  },
};

/**
 * A conifer of the `kind` named in CONIFERS, or 'pine' (see pineGeometry): in full 'near' the
 * camera; in the 'mid' distance with fewer tiers of fewer and broader boughs; 'far' off as a few
 * plain cones of the same outline and shade; and 'furthest' off as two.
 */
export function coniferGeometry(kind = 'spruce', distance = 'near') {
  if (kind === 'pine') return pineGeometry(distance);
  const { height, foot, reach, taper, slope, ragged, seed } = CONIFERS[kind];
  const mid = distance === 'mid';
  const tiers = mid ? 13 : CONIFERS[kind].tiers;
  const boughs = mid ? [16, 5] : CONIFERS[kind].boughs;
  const shape = new Shape();
  const random = createRandom(seed);
  const crown = height - foot;
  // How far out the boughs reach at a share `t` of the way up the crown.
  const reachAt = t => reach * (0.03 + 0.97 * (1 - t) ** taper);
  if (distance !== 'near' && !mid) {
    // Both conifers share these, so they are made for the outline between the two.
    const [count, sides] = distance === 'far' ? [5, 5] : [2, 4];
    const wide = (CONIFERS.spruce.reach + CONIFERS.fir.reach) / 2;
    const tall = (CONIFERS.spruce.height + CONIFERS.fir.height) / 2;
    const low = (CONIFERS.spruce.foot + CONIFERS.fir.foot) / 2;
    if (distance === 'far')
      addTrunk(shape, [[0, 0.27, bark(TRUNK)]], [low + 1.2, bark(TRUNK)], { sides: 3, closed: false });
    for (let k = 0; k < count; k++) {
      const t = k / count;
      const y = low + (tall - low) * t * 0.98;
      const radius = wide * (distance === 'far' ? 0.93 : 0.88) * (0.03 + 0.97 * (1 - t) ** 0.95);
      const rise = ((tall - low) / count) * (k === count - 1 ? 1 : 1.9);
      addCone(shape, { y, radius, rise: Math.min(rise, tall - y), sides, turn: k * 2.4 });
    }
    return shape.geometry(true);
  }
  addTrunk(
    shape,
    [
      [0, 0.27, bark(TRUNK)],
      [foot * 1.2, 0.2, bark(TRUNK, 0.9)],
    ],
    [height - 1.4, bark(TRUNK, 0.7)],
    mid ? { sides: 3, closed: false } : {},
  );
  // The tiers stand closer together towards the top, as the boughs there are shorter.
  let tip = foot;
  const gaps = Array.from({ length: tiers }, (_, k) => 0.45 + 0.55 * (1 - k / (tiers - 1)));
  const total = gaps.slice(0, -1).reduce((sum, gap) => sum + gap, 0);
  const leader = 1.5;
  for (let k = 0; k < tiers; k++) {
    const t = (tip - foot) / crown;
    const radius = reachAt(t) * (1 + (random() - 0.5) * ragged * 0.5);
    // Near the top the boughs come out closer together, and narrower, or they would end in a flat cap.
    const slight = 1 - 0.65 * Math.min(1, Math.max(0, (t - 0.5) / 0.35));
    addBoughs(shape, random, {
      root: 0.25 * slight,
      broad: 1.5 * slight,
      // Few tiers stand far apart, so each reaches up under the one above.
      top: Math.min(height - 0.5, tip + (mid ? 0.55 + radius * slope * 1.1 : 0.3 + radius * slope)),
      tip,
      radius,
      branches: Math.round(boughs[0] + (boughs[1] - boughs[0]) * (k / (tiers - 1)) ** 0.8),
      turn: k * 2.399 + random(),
      ragged,
      // The lowest boughs are in the shade of all the rest.
      dark: 0.2 * (1 - t) ** 2,
    });
    tip += (gaps[k] / total) * (crown - leader);
  }
  // The leader, the shoot that stands straight up out of the top, broad enough at its foot to hide where the last boughs begin.
  const point = shape.corner(0, height, 0, BOUGH.middle, 1, [0, 1, 0, 0.6]);
  const foots = [0, 1, 2, 3].map(i => {
    const a = (i / 4) * Math.PI * 2;
    const way = [Math.cos(a), 0.4, Math.sin(a), 0.6];
    return shape.corner(way[0] * 0.3, height - 2.1 + (i % 2) * 0.35, way[2] * 0.3, BOUGH.middle, 1, way);
  });
  shape.fan(point, foots);
  return shape.geometry(true);
}

/** An old pine's crown: rounded masses of needles at different heights, the biggest at the top, each on a bough. */
const PINE_CROWN = lobesOf([
  [1.75, 0.1, 10.6, 0, 0.75],
  [1.3, 1.2, 9.6, 0.5, 0.65],
  [1.3, -1.2, 9.3, -0.4, 0.65],
  [1.1, 0.2, 8.9, -1.3, 0.65],
  [1.0, -0.4, 8.3, 1.3, 0.65],
  [0.85, 1.6, 7.3, -0.6, 0.6],
]);
const PINE_FAR = [
  ...lobesOf([[1.8, 0.1, 10.8, 0, 0.55]]),
  ...lobesOf(
    [
      [1.75, 1.2, 9.6, 0.6, 0.5],
      [1.75, -1.2, 9.3, 0.7, 0.5],
      [1.75, 0, 8.9, -1.3, 0.5],
    ],
    true,
  ),
];
const PINE_FURTHEST = lobesOf(
  [
    [2, 0.1, 10.5, 0, 0.6],
    [1.8, 1.1, 9.2, 0.8, 0.5],
    [1.8, -1.1, 8.9, -0.8, 0.5],
  ],
  true,
);

/**
 * An old pine: a long bare trunk, red high up where the bark is thin, and an open crown of a few
 * rounded masses of needles on boughs that stand out from it. In the 'mid' distance they are plainer
 * and their tufts fewer and bigger; 'far' off its crown has four of them, and 'furthest' off three.
 */
export const pineGeometry = (distance = 'near') => shared(`pine ${distance}`, () => buildPine(distance));

function buildPine(distance) {
  const shape = new Shape();
  const random = createRandom(37);
  const middle = [0, 9.2, 0];
  const [grey, red] = [bark(TRUNK), bark(PINE_BARK)];
  const mid = distance === 'mid';
  if (distance !== 'near' && !mid) {
    // As thick as it is from near by up to its crown, or it would throw no shadow, and the crown's would lie by itself.
    const stem = [
      [0, 0.29, grey],
      [7.4, 0.2, red],
    ];
    addTrunk(shape, stem, [9.5, red], { sides: 3, closed: false });
    if (distance === 'far')
      return addLeafyCrown(shape, random, PINE_FAR, middle, { count: 34, size: 1.25, skirt: -0.3 }).geometry(true);
    return addCrown(shape, random, PINE_FURTHEST, middle, { lumpy: 0.14, far: true }).geometry();
  }
  addTrunk(
    shape,
    [
      [0, 0.27, grey],
      [3.4, 0.2, mix(grey, red, 0.5)],
      [7.4, 0.15, red],
    ],
    [10.6, bark(PINE_BARK, 0.8)],
    mid ? { sides: 3, closed: false } : { sides: 6 },
  );
  for (const { x, y, z } of PINE_CROWN.slice(1)) {
    addBough(shape, [0, y - 1.2, 0], [x, y - 0.1, z], 0.1, bark(PINE_BARK, 0.9));
  }
  if (mid)
    return addLeafyCrown(shape, random, plainly(PINE_CROWN), middle, {
      count: 76,
      size: 1.05,
      skirt: -0.4,
      loose: 1.3,
    }).geometry(true);
  // And a bough that has lost its needles.
  addBough(shape, [0, 5.2, 0], [0.5, 5.8, 1.0], 0.08, bark(PINE_BARK, 0.9));
  return addLeafyCrown(shape, random, PINE_CROWN, middle, { count: 200, size: 0.66, skirt: -0.4, loose: 1.3 }).geometry(
    true,
  );
}

/**
 * What a tree throws its shadow with, never drawn itself: its shape from `far` off, whose trunk runs to
 * a point and is so thin that it would throw none at all, on a trunk `radius` thick all the way up to
 * its crown at `top`. Without it the shadow of the crown would lie by itself, metres from the tree,
 * and on snow or pale ground look like a pool of water.
 */
export function shadowCaster(far, top, radius) {
  const shape = new Shape();
  const plain = [1, 1, 1];
  const rings = [
    [-0.3, radius, plain],
    [top, radius * 0.8, plain],
  ];
  addTrunk(shape, rings, [top + 0.4, plain]);
  const caster = mergeGeometries([far, shape.geometry()]);
  caster.computeBoundingSphere();
  return caster;
}

/** A bare bough from one point to another, three-sided and closed at both ends, `radius` thick at its foot and half that at its end. */
export function addBough(shape, from, to, radius, color) {
  const along = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const side = new THREE.Vector3(0, 1, 0).cross(along);
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
  side.normalize();
  const other = along.clone().cross(side).normalize();
  const ring = (at, r) =>
    [0, 1, 2].map(i => {
      const a = (i / 3) * Math.PI * 2;
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
      return shape.corner(
        at[0] + side.x * c + other.x * s,
        at[1] + side.y * c + other.y * s,
        at[2] + side.z * c + other.z * s,
        color,
        0,
      );
    });
  const [foot, end] = [ring(from, radius), ring(to, radius / 2)];
  shape.band(foot, end);
  shape.triangle(foot[0], foot[1], foot[2]).triangle(end[0], end[2], end[1]);
  return shape;
}

/** The corners of a ball of twenty faces, and which three each face lies between. */
const BALL = (() => {
  const ball = new THREE.IcosahedronGeometry(1, 0);
  const at = ball.attributes.position;
  const corners = [];
  const faces = [];
  for (let i = 0; i < at.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(at, i);
    let found = corners.findIndex(c => c.distanceTo(p) < 1e-4);
    if (found < 0) found = corners.push(p) - 1;
    faces.push(found);
  }
  return { corners, faces };
})();

/** And of one of eight faces, for seeing from far off. */
const GEM = {
  corners: [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ].map(p => new THREE.Vector3(...p)),
  faces: [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5],
};

/** How much darker a crown of a few big clumps is painted, to come out as dark as one of many small ones with the shade between them. */
const FAR_SHADE = 0.82;

/**
 * A crown of leafy clumps, each { x, y, z, r, tall } (a ball `r` across and `tall` times as high)
 * with its corners pushed in and out a little, so that no two are alike. The light is painted on:
 * pale on top, dark underneath and in the creases where clumps meet, each clump a little lighter
 * or darker than the next, and the ones lower in the crown darker. The way each corner faces is
 * part its own clump's and part the whole crown's, round `middle` ([x, y, z]), so the light runs
 * over the crown as one form and still picks out its clumps. A clump
 * marked `plain` has eight faces rather than twenty; `far` is for the few big clumps of a crown seen
 * from far off.
 */
export function addCrown(shape, random, clumps, middle, { lumpy = 0.16, tone = 0.12, far = false, deep = 1 } = {}) {
  const [low, high] = [
    Math.min(...clumps.map(c => c.y - c.r * (c.tall ?? 1))),
    Math.max(...clumps.map(c => c.y + c.r * (c.tall ?? 1))),
  ];
  const turn = new THREE.Euler();
  const p = new THREE.Vector3();
  const facing = new THREE.Vector3();
  for (const clump of clumps) {
    const { x, y, z, r, tall = 1 } = clump;
    const { corners, faces } = clump.plain ? GEM : BALL;
    turn.set(random() * 6.3, random() * 6.3, random() * 6.3);
    const own = 1 + (random() * 2 - 1) * tone;
    const made = corners.map(corner => {
      p.copy(corner).applyEuler(turn);
      const reach = r * (1 + (random() * 2 - 1) * lumpy) * (corners === GEM.corners && clumps.length < 5 ? 1.16 : 1);
      const at = [x + p.x * reach, y + p.y * reach * tall, z + p.z * reach];
      // Which way it faces: out from its own clump, and out from the whole crown.
      face(facing, at, p, middle);
      const up = facing.y;
      // Lit from a little above whichever way it faces, so the shade under a clump is painted, not black.
      facing.y = facing.y * 0.55 + 0.3;
      facing.normalize();
      // How deep it lies in the crease against another clump.
      const crease = creaseAt(at, clump, clumps);
      let color =
        up > 0
          ? mix(CLUMP.side, CLUMP.top, Math.min(1, up * 1.3))
          : mix(CLUMP.side, CLUMP.under, Math.min(1, -up * 1.6));
      const height = (at[1] - low) / (high - low);
      color = color.map(
        v =>
          v *
          own *
          deep *
          (far ? (clumps.length > 1 ? FAR_SHADE : FAR_SHADE * 0.93) : 0.8 + 0.26 * height) *
          (1 - 0.34 * crease),
      );
      return shape.corner(...at, color, 1, [facing.x, facing.y, facing.z, 0.75]);
    });
    for (let f = 0; f < faces.length; f += 3) shape.triangle(made[faces[f]], made[faces[f + 1]], made[faces[f + 2]]);
  }
  return shape;
}

/** The shapes with crowns of leaves, by name: each takes some milliseconds to make, and every place it grows in shares it. */
const made = new Map();
function shared(name, build) {
  if (!made.has(name)) made.set(name, build());
  return made.get(name);
}

/** How deep a place on `clump` lies in the crease between it and the other clumps of a crown, from 0 to 1. */
function creaseAt([x, y, z], clump, clumps) {
  return clumps.reduce((crease, other) => {
    if (other === clump) return crease;
    const d = Math.hypot(
      (x - other.x) / other.r,
      (y - other.y) / (other.r * (other.tall ?? 1)),
      (z - other.z) / other.r,
    );
    return Math.max(crease, 1 - Math.min(1, Math.max(0, (d - 0.9) / 0.5)));
  }, 0);
}

/** Turns `facing` the way a leaf at `at` faces: out from its own lobe of the crown, `out`, and from the whole crown. */
function face(facing, at, out, middle) {
  facing.set(at[0] - middle[0], (at[1] - middle[1]) * 0.8, at[2] - middle[2]).normalize();
  return facing.multiplyScalar(0.45).addScaledVector(out, 0.55).normalize();
}

/**
 * A crown of `lobes` (see addCrown) with tufts of leaves all over it: `count` ragged triangles about
 * `size` across, lying loosely on the lobes and standing out of them at their edges, so that the
 * crown is patchy light and dark and has a leafy outline. Each is its own shade, paler the higher
 * and the more upward it lies. None grows where one lobe is inside another, or on the crown's
 * underside, beyond `skirt` of the way down each lobe, where it would not be seen.
 */
export const addLeafyCrown = (shape, random, lobes, middle, look) =>
  runToEnd(leafyCrownSlices(shape, random, lobes, middle, look));

/** How many tufts of leaves are laid in one slice of leafyCrownSlices. */
const TUFTS = 40;

/** The same, a slice at a time (see core/slices.js): a crown of many clumps takes several frames' worth of time. */
export function* leafyCrownSlices(
  shape,
  random,
  lobes,
  middle,
  { count, size, skirt = -0.6, loose = 1.1, tone = 0.2, deep = 0.72 },
) {
  const [out, across, along, facing, q] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());
  const [low, high] = [
    Math.min(...lobes.map(c => c.y - c.r * (c.tall ?? 1))),
    Math.max(...lobes.map(c => c.y + c.r * (c.tall ?? 1))),
  ];
  const first = shape.count;
  addCrown(shape, random, lobes, middle, { lumpy: 0.1, deep });
  const last = shape.count;
  const areas = lobes.map(lobe => lobe.r ** 1.4);
  const total = areas.reduce((sum, area) => sum + area, 0);
  // Where the tufts are, three numbers for each.
  const grown = new Float64Array(count * 3);
  let tufts = 0;
  const pickLobe = () => {
    let pick = random() * total;
    for (let i = 0; i < lobes.length; i++) if ((pick -= areas[i]) < 0) return lobes[i];
    return lobes[0];
  };
  const inAnother = (lobe, x, y, z) => {
    for (const c of lobes) {
      if (c === lobe) continue;
      const [dx, dy, dz] = [(x - c.x) / c.r, (y - c.y) / (c.r * (c.tall ?? 1)), (z - c.z) / c.r];
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) < 0.94) return true;
    }
    return false;
  };
  for (let n = 0; n < count; n++) {
    if (n % TUFTS === 0) yield 'leaves';
    let [lobe, x, y, z] = [null, 0, 0, 0];
    let room = -1;
    // The best of a few places: the one furthest from the tufts there are, so that they cover the crown evenly.
    const best = { lobe: null, x: 0, y: 0, z: 0, out: new THREE.Vector3() };
    for (let tries = 0, found = 0; tries < 30 && found < 5; tries++) {
      lobe = pickLobe();
      const up = skirt + random() * (1 - skirt);
      const a = random() * 6.3;
      const flat = Math.sqrt(1 - up * up);
      out.set(Math.cos(a) * flat, up, Math.sin(a) * flat);
      const { r, tall = 1 } = lobe;
      [x, y, z] = [lobe.x + out.x * r, lobe.y + out.y * r * tall, lobe.z + out.z * r];
      if (inAnother(lobe, x, y, z)) continue;
      found++;
      let nearest = 1e9;
      for (let i = 0; i < tufts * 3 && nearest > room; i += 3) {
        const [dx, dy, dz] = [grown[i] - x, grown[i + 1] - y, grown[i + 2] - z];
        nearest = Math.min(nearest, dx ** 2 + dy ** 2 + dz ** 2);
      }
      if (nearest <= room) continue;
      room = nearest;
      Object.assign(best, { lobe, x, y, z }).out.copy(out);
    }
    if (!best.lobe) continue;
    ({ lobe, x, y, z } = best);
    out.copy(best.out);
    grown.set([x, y, z], tufts++ * 3);
    // On the lobe's faces, which lie a little in or out of its round, so that it holds on to them.
    const [r, tall] = [lobe.r, lobe.tall ?? 1];
    q.set(out.x * r, out.y * r * tall, out.z * r).normalize();
    const reach = shape.reach([lobe.x, lobe.y, lobe.z], q.toArray(), first, last);
    if (reach > 0 && reach < r * 1.15) [x, y, z] = [lobe.x + q.x * reach, lobe.y + q.y * reach, lobe.z + q.z * reach];
    // Two directions along the lobe's side, each tipped a little in or out of it.
    across.set(-out.z, 0, out.x);
    if (across.lengthSq() < 1e-4) across.set(1, 0, 0);
    across.normalize();
    along.crossVectors(out, across);
    across.addScaledVector(out, (random() - 0.5) * loose);
    along.addScaledVector(out, (random() - 0.5) * loose);
    const turn = random() * 6.3;
    const shade = (1 + (random() * 2 - 1) * tone) * (1 - 0.3 * creaseAt([x, y, z], lobe, lobes));
    const height = 0.84 + 0.3 * ((y - low) / (high - low));
    const made = [0, 1, 2].map(k => {
      const a = turn + ((k + (random() - 0.5) * 0.5) / 3) * Math.PI * 2;
      const far = size * (0.42 + random() * 0.38);
      q.set(x, y, z);
      q.addScaledVector(across, Math.cos(a) * far).addScaledVector(along, Math.sin(a) * far);
      const at = [q.x, q.y, q.z];
      face(facing, at, out, middle);
      const up = facing.y;
      const color =
        up > 0
          ? mix(CLUMP.side, CLUMP.top, Math.min(1, up * 1.3))
          : mix(CLUMP.side, CLUMP.under, Math.min(1, -up * 1.6));
      return shape.corner(
        ...at,
        color.map(v => v * shade * height),
        1,
        [facing.x, facing.y * 0.55 + 0.3, facing.z, 0.85],
      );
    });
    shape.triangle(made[0], made[1], made[2]);
    // Seen from outside the crown.
    if (!facesOut(shape, made, out)) shape.triangles.splice(-3, 3, made[0], made[2], made[1]);
  }
  return shape;
}

/** Whether the triangle between three corners of `shape` is seen from the way `out`. */
function facesOut({ places }, [i, j, k], out) {
  const [a, b, c] = [i, j, k].map(n => new THREE.Vector3().fromArray(places, n * 3));
  return b.sub(a).cross(c.sub(a)).dot(out) > 0;
}

/** Lobes of a crown from a table of [radius, x, y, z, how much taller than wide], `plain` ones of eight faces. */
function lobesOf(table, plain = false) {
  return table.map(([r, x, y, z, tall = 1]) => ({ r, x, y, z, tall, plain }));
}

/** The same lobes, each of eight faces: a little bigger, as those lie inside the round they stand for. */
const plainly = lobes => lobes.map(lobe => ({ ...lobe, r: lobe.r * 1.08, plain: true }));

const BROAD_BARK = '#a5977f';

/** A broadleaved tree's crown: a big lobe, those round its foot, and those stacked up to its top. */
const BROAD_CROWN = lobesOf([
  [1.6, 0, 6.1, 0, 1.3],
  [1.4, 1.65, 5.3, 0.6, 0.85],
  [1.35, -1.7, 5.0, -0.6, 0.85],
  [1.25, 0.1, 4.8, 1.75, 0.85],
  [1.25, -0.1, 5.7, -1.8, 0.85],
  [1.3, 1.05, 7.2, -0.75, 0.9],
  [1.25, -1.05, 7.0, 0.85, 0.9],
  [1.15, 0.1, 8.3, 0, 0.95],
]);
/** And as it is drawn far off, and furthest off. */
const BROAD_FAR = lobesOf(
  [
    [2.8, 0, 5.2, 0, 0.72],
    [1.8, 0.1, 7.3, -0.1, 1.05],
  ],
  true,
);
const BROAD_FURTHEST = lobesOf([[3, 0, 6, 0, 1.02]]);

/**
 * A broadleaved tree: a full crown of leafy clumps, light on top and dark underneath, over a pale
 * trunk that forks into boughs under it. In the 'mid' distance its lobes are plainer and have fewer,
 * bigger tufts; 'far' off its crown has two of them, and 'furthest' off it is one clump.
 */
export const broadleafGeometry = (distance = 'near') => shared(`broadleaf ${distance}`, () => buildBroadleaf(distance));

function buildBroadleaf(distance) {
  const shape = new Shape();
  const random = createRandom(71);
  const middle = [0, 6, 0];
  const trunk = bark(BROAD_BARK);
  const mid = distance === 'mid';
  if (distance !== 'near' && !mid) {
    addTrunk(shape, [[0, 0.32, trunk]], [6.4, trunk], { sides: 3, closed: false });
    const lobes = distance === 'far' ? BROAD_FAR : BROAD_FURTHEST;
    if (distance === 'far')
      return addLeafyCrown(shape, random, lobes, middle, { count: 60, size: 1.45, skirt: -0.5, loose: 1.1 }).geometry(
        true,
      );
    return addCrown(shape, random, lobes, middle, { lumpy: 0.14, far: true }).geometry();
  }
  addTrunk(
    shape,
    [
      [0, 0.3, trunk],
      [1.4, 0.22, trunk],
      [3.0, 0.2, bark(BROAD_BARK, 0.9)],
    ],
    [5.6, bark(BROAD_BARK, 0.6)],
    mid ? { sides: 3, closed: false } : {},
  );
  // The boughs it forks into, each up into the crown.
  for (const [x, y, z] of [
    [1.25, 4.9, 0.4],
    [-1.2, 4.8, -0.55],
    [-0.25, 5.0, 1.3],
    [0.4, 4.7, -1.35],
  ])
    addBough(shape, [0, 2.4, 0], [x, y, z], 0.14, bark(BROAD_BARK, 0.85));
  if (mid)
    return addLeafyCrown(shape, random, plainly(BROAD_CROWN), middle, {
      count: 230,
      size: 0.95,
      skirt: -0.85,
      loose: 1.4,
    }).geometry(true);
  return addLeafyCrown(shape, random, BROAD_CROWN, middle, {
    count: 620,
    size: 0.66,
    skirt: -0.85,
    loose: 1.5,
  }).geometry(true);
}

/** A young tree's crown, about one across from its middle: a few leafy lobes. */
const YOUNG_CROWN = lobesOf([
  [0.72, 0, -0.05, 0, 1.15],
  [0.5, 0.42, -0.3, 0.2],
  [0.5, -0.38, -0.25, -0.3],
  [0.48, 0.05, 0.62, 0.05, 1.2],
]);
const youngCrowns = new Map();

/**
 * The crown of a young tree planted in a street or a garden, its middle at the origin and painted
 * `color` throughout, to be added to other parts with its own colours (see PartsBuilder.add).
 */
export function youngCrownGeometry(color) {
  if (!youngCrowns.has(color)) {
    const shape = new Shape();
    addLeafyCrown(shape, createRandom(31), YOUNG_CROWN, [0, 0, 0], { count: 90, size: 0.5 });
    // Its tufts are seen from behind too where they stand out of it.
    const tufts = shape.triangles.slice(YOUNG_CROWN.length * BALL.faces.length);
    for (let t = 0; t < tufts.length; t += 3) shape.triangle(tufts[t], tufts[t + 2], tufts[t + 1]);
    const geometry = shape.geometry();
    const { r, g, b } = new THREE.Color(color);
    const { array } = geometry.attributes.color;
    for (let i = 0; i < array.length; i += 3) {
      array[i] *= r;
      array[i + 1] *= g;
      array[i + 2] *= b;
    }
    youngCrowns.set(color, geometry);
  }
  return youngCrowns.get(color);
}

/** A birch's crown: slim, of small lobes one above another. */
const BIRCH_CROWN = lobesOf([
  [1.25, 0, 5.3, 0, 1.55],
  [0.95, 0.5, 4.9, -0.35, 1.2],
  [1.0, -0.6, 5.5, 0.3, 1.2],
  [1.0, 0.35, 6.3, 0.45, 1.2],
  [1.0, -0.2, 7.0, -0.35, 1.15],
  [0.85, 0.1, 7.9, 0.1, 1.25],
]);
const BIRCH_FAR = lobesOf(
  [
    [1.6, 0, 5.3, 0, 1],
    [1.15, 0, 7.2, 0, 1.4],
  ],
  true,
);
const BIRCH_FURTHEST = lobesOf([[1.7, 0, 6, 0, 1.75]]);

/** A birch: slim, its white trunk with dark marks showing well up into a tall crown of small clumps; from 'mid', 'far' and 'furthest' off as the broadleaved tree is. */
export const birchGeometry = (distance = 'near') => shared(`birch ${distance}`, () => buildBirch(distance));

function buildBirch(distance) {
  const shape = new Shape();
  const random = createRandom(83);
  const middle = [0, 6, 0];
  const white = bark(BIRCH_BARK);
  const mid = distance === 'mid';
  if (distance !== 'near' && !mid) {
    const stem = [
      [0, 0.2, white],
      [4.4, 0.15, white],
    ];
    addTrunk(shape, stem, [5, white], { sides: 3, closed: false });
    const lobes = distance === 'far' ? BIRCH_FAR : BIRCH_FURTHEST;
    if (distance === 'far')
      return addLeafyCrown(shape, random, lobes, middle, { count: 46, size: 1.2, skirt: -0.5, loose: 0.9 }).geometry(
        true,
      );
    return addCrown(shape, random, lobes, middle, { lumpy: 0.14, far: true }).geometry();
  }
  addTrunk(
    shape,
    [
      [0, 0.18, white],
      [3.6, 0.12, white],
    ],
    [8.4, white],
    mid ? { sides: 3, closed: false } : {},
  );
  if (mid)
    return addLeafyCrown(shape, random, plainly(BIRCH_CROWN), middle, {
      count: 125,
      size: 0.86,
      skirt: -0.7,
      loose: 1.4,
    }).geometry(true);
  // The dark marks in the bark, standing a little out of it.
  const dark = bark(BIRCH_MARKS);
  for (const [y, a] of [
    [0.9, 0.4],
    [1.7, 2.6],
    [2.5, 4.6],
    [3.3, 1.5],
  ]) {
    const r = 0.18 - (0.06 * y) / 3.6;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (out, across, up) => shape.corner(c * out - s * across, y + up, s * out + c * across, dark, 0);
    const [left, right, top, back] = [
      at(r - 0.01, -0.12, 0),
      at(r - 0.01, 0.12, 0),
      at(r + 0.03, 0, 0.11),
      at(r - 0.12, 0, 0),
    ];
    shape.triangle(left, top, right).triangle(left, right, back).triangle(right, top, back).triangle(top, left, back);
  }
  return addLeafyCrown(shape, random, BIRCH_CROWN, middle, {
    count: 390,
    size: 0.53,
    skirt: -0.7,
    loose: 1.5,
  }).geometry(true);
}

/** Something small and round hanging in a tree, of eight faces: a fruit `r` across at [x, y, z], `tall` times as high, in its own colour. */
export function addFruit(shape, [x, y, z], r, color, tall = 1) {
  const paint = new THREE.Color(color).toArray();
  const made = GEM.corners.map(p =>
    shape.corner(x + p.x * r, y + p.y * r * tall, z + p.z * r, paint, 0, [p.x, p.y * 0.6 + 0.3, p.z, 0.8]),
  );
  for (let f = 0; f < GEM.faces.length; f += 3)
    shape.triangle(made[GEM.faces[f]], made[GEM.faces[f + 1]], made[GEM.faces[f + 2]]);
  return shape;
}

/** A bush: a low mound of small clumps of leaves. */
export const bushGeometry = () => shared('bush', buildBush);

function buildBush() {
  const shape = new Shape();
  const random = createRandom(97);
  return addLeafyCrown(shape, random, BUSH, [0, 0.1, 0], { count: 170, size: 0.37, skirt: -0.3, loose: 1.6 }).geometry(
    true,
  );
}

const BUSH = lobesOf(
  [
    [0.85, 0, 0.45, 0, 0.8],
    [0.65, 0.75, 0.35, 0.25, 0.85],
    [0.6, -0.65, 0.35, -0.3, 0.85],
    [0.5, -0.2, 0.3, 0.7, 0.85],
  ],
  true,
);

/**
 * Bracken: fronds arching up and out from one root and over to their tips, the outer ones
 * long and low and the inner ones shorter and more upright. Each is pairs of leaflets along a
 * stalk, single sheets, shorter and shorter towards the tip, dark at the foot and pale at the end.
 */
export function fernGeometry() {
  const shape = new Shape();
  const random = createRandom(101);
  for (const [count, out, high, low] of [
    [9, 1.05, 0.55, 0.44],
    [6, 0.6, 0.7, 1.0],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = ((i + (random() - 0.5) * 0.5) / count) * Math.PI * 2 + out;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [reach, bend, end] = [
        out * (0.8 + random() * 0.4),
        high * (0.85 + random() * 0.3),
        low * (0.8 + random() * 0.4),
      ];
      const lean = [c * 0.4, 1, s * 0.4, 0.7];
      const own = 0.85 + random() * 0.3;
      // A place on the frond, a share `t` of the way along it and `across` to its side.
      const at = (t, across, drop = 0) => {
        const up = 2 * t * (1 - t) * bend * 1.6 + t * t * end - drop;
        const color = mix(BOUGH.shade, BOUGH.tip, t).map(v => v * own);
        return shape.corner(c * reach * t - s * across, up, s * reach * t + c * across, color, 1, lean);
      };
      // Broadest half way along, and each leaflet's point a little further out than its foot.
      for (const [from, to, wide] of [
        [0.12, 0.42, 0.15],
        [0.36, 0.64, 0.17],
        [0.58, 0.82, 0.12],
      ]) {
        const [near, far] = [at(from, 0), at(to, 0)];
        shape.triangle(near, far, at(to + 0.06, -wide, 0.04)).triangle(near, at(to + 0.06, wide, 0.04), far);
      }
      shape.triangle(at(0.76, -0.045), at(0.76, 0.045), at(1.04, 0));
    }
  }
  return shape.geometry(true);
}
