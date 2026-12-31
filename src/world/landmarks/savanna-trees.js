// What grows on the savanna in numbers: the umbrella acacias that stand about the plain, one by one, and the
// biggest of them, which the camp is under; the yellow fever trees by the water; and the nests weaver birds hang by
// the hundred in one tree. A crown of an acacia is a wide shelf of leaves a metre or two deep, held up on limbs that
// leave the trunk low and fork and fork again as they spread, traced from old trees seen side on.
//
// Each has a 'near' shape, a 'mid' one with fewer and bigger leaves, and a 'far' one of a few dozen triangles of the
// same outline. They take a tint like every tree (see trees.js) and stand with their feet a little under the origin.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { Shape, addCrown, leafyCrownSlices, shadowCaster } from '../trees.js';

const paint = (color, shade = 1) => {
  const { r, g, b } = new THREE.Color(color);
  return [r * shade, g * shade, b * shade];
};
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

/** The bark of each kind, at the foot and out on the limbs. */
const BARK = {
  acacia: [paint('#77685a'), paint('#a3937f')],
  fever: [paint('#96914f'), paint('#b9b184')],
};

/**
 * A limb through `spots`, each [x, y, z, radius], round and smooth, drawn to a point at its end. `sides` round;
 * `colors` go from its foot to its end.
 */
export function addLimb(shape, spots, sides, [low, high], closed = false) {
  const at = spots.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const way = new THREE.Vector3();
  const side = new THREE.Vector3(1, 0, 0);
  const other = new THREE.Vector3();
  const rings = spots.slice(0, -1).map(([x, y, z, r], n) => {
    way.subVectors(at[n + 1], at[Math.max(0, n - 1)]).normalize();
    // The same side is kept along the limb, so that it does not twist.
    side.addScaledVector(way, -side.dot(way));
    if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(way, -way.z);
    side.normalize();
    other.crossVectors(side, way);
    const color = mix(low, high, n / (spots.length - 1));
    return Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
      return shape.corner(
        x + side.x * c + other.x * s,
        y + side.y * c + other.y * s,
        z + side.z * c + other.z * s,
        color.map(v => v * (i % 2 ? 0.9 : 1.05)),
        0,
      );
    });
  });
  for (let n = 0; n + 1 < rings.length; n++) shape.band(rings[n], rings[n + 1]);
  const end = spots.at(-1).slice(0, 3);
  const point = shape.corner(...end, high, 0);
  // Where its middle is, for wood that thins to nothing as the tree changes shape. Two rings know theirs once they are
  // joined, but a twig has only one.
  for (const corner of rings.at(-1)) shape.hearts?.set(corner, spots[rings.length - 1].slice(0, 3));
  shape.hearts?.set(point, end);
  shape.fan(point, rings.at(-1));
  if (closed) for (let i = 1; i + 1 < sides; i++) shape.triangle(rings[0][0], rings[0][i], rings[0][i + 1]);
  return shape;
}

/**
 * The kinds of acacia: how high the crown's top is and how far it reaches, how high the trunk forks and how thick it
 * is there, how many limbs it sends out, how many shelves of leaves lie on them, how deep a shelf is for its width,
 * how far the whole leans, and how many tufts of leaves it has near by.
 */
export const ACACIAS = {
  umbrella: {
    seed: 5,
    top: 8.6,
    reach: 7.6,
    fork: 2.9,
    trunk: 0.42,
    limbs: 5,
    shelves: 11,
    flat: 0.24,
    lean: 0.5,
    tufts: 620,
  },
  table: {
    seed: 12,
    top: 10.4,
    reach: 6.2,
    fork: 5.2,
    trunk: 0.38,
    limbs: 5,
    shelves: 9,
    flat: 0.2,
    lean: -0.8,
    tufts: 500,
  },
  spreading: {
    seed: 31,
    top: 6.4,
    reach: 5.6,
    fork: 1.5,
    trunk: 0.36,
    limbs: 6,
    shelves: 9,
    flat: 0.3,
    lean: 0.9,
    tufts: 460,
  },
  young: {
    seed: 44,
    top: 3.6,
    reach: 2.3,
    fork: 1.3,
    trunk: 0.12,
    limbs: 4,
    shelves: 5,
    flat: 0.32,
    lean: 0.2,
    tufts: 190,
  },
  // The camp's: 24 m across, its lowest limbs higher than the roof of any car.
  camp: {
    seed: 8,
    top: 13.2,
    reach: 12,
    fork: 4.3,
    trunk: 0.85,
    limbs: 7,
    shelves: 19,
    flat: 0.2,
    lean: 0.6,
    tufts: 1250,
  },
  fever: {
    seed: 21,
    top: 12.5,
    reach: 5.4,
    fork: 4.6,
    trunk: 0.34,
    limbs: 5,
    shelves: 10,
    flat: 0.34,
    lean: 0.4,
    tufts: 520,
    bark: 'fever',
  },
};

/** Where the shelves of leaves lie in a crown, as lobes (see addCrown): one row round its rim, one within, one on top. */
function shelvesOf(random, { top, reach, shelves, flat, lean }) {
  const rim = Math.round(shelves * 0.55);
  const inner = Math.round(shelves * 0.3);
  const crown = Math.max(1, shelves - rim - inner);
  const deep = reach * flat;
  const rows = [
    // How many, how far out, how high its middle is, how wide.
    [rim, 0.7, top - deep * 1.5, 0.34],
    [inner, 0.34, top - deep * 0.95, 0.38],
    [crown, 0.12, top - deep * 0.6, 0.4],
  ];
  return rows.flatMap(([count, out, y, wide]) => {
    const turn = random() * 6.3;
    return Array.from({ length: count }, () => 0).map((_, i) => {
      const a = turn + ((i + (random() - 0.5) * 0.5) / count) * Math.PI * 2;
      const far = reach * out * (0.86 + random() * 0.28);
      const r = reach * wide * (0.82 + random() * 0.36);
      return {
        x: lean + Math.cos(a) * far,
        y: y + (random() - 0.5) * deep * 0.5,
        z: Math.sin(a) * far,
        r,
        tall: Math.max(0.16, (flat * 0.78 * reach * 0.34) / r),
      };
    });
  });
}

/** The trunk, crooked, and the limbs from its fork to each shelf, forking on the way. Far off only the trunk and a few of them. */
function addFrame(shape, random, kind, lobes, distance) {
  const { fork, trunk, lean, limbs } = kind;
  const colors = BARK[kind.bark ?? 'acacia'];
  const near = distance === 'near';
  const sides = { near: 8, mid: 5, far: 3 }[distance];
  const knee = [lean * 0.25, fork * 0.5, trunk * 0.4];
  const crook = [lean * 0.45, fork, 0];
  addLimb(
    shape,
    [
      [0, -0.4, 0, trunk * 1.75],
      [0, 0.25, 0, trunk * 1.3],
      [...knee, trunk * 0.95],
      [...crook, trunk * 0.95],
      [crook[0], fork + trunk * 1.6, crook[2], 0],
    ],
    sides,
    [colors[0], mix(colors[0], colors[1], 0.6)],
  );
  // Every limb serves the shelves that lie its way.
  const turnOf = ({ x, z }) => (Math.atan2(z - crook[2], x - crook[0]) + Math.PI * 2) % (Math.PI * 2);
  const sorted = [...lobes].sort((a, b) => turnOf(a) - turnOf(b));
  const share = Math.ceil(sorted.length / limbs);
  for (let i = 0; i < sorted.length; i += share) {
    const group = sorted.slice(i, i + share);
    const middle = { x: 0, y: 0, z: 0 };
    for (const lobe of group) for (const axis of ['x', 'y', 'z']) middle[axis] += lobe[axis] / group.length;
    const wander = () => (random() - 0.5) * trunk * 2.4;
    const between = t => [
      crook[0] + (middle.x - crook[0]) * t + wander(),
      // Out first and then up: the limbs of an acacia bow outward.
      fork + (middle.y - fork) * t ** 1.25 + wander() * 0.4,
      crook[2] + (middle.z - crook[2]) * t + wander(),
    ];
    const [elbow, wrist] = [between(0.36), between(0.7)];
    const thick = trunk * (0.42 + random() * 0.16);
    const branch = [mix(colors[0], colors[1], 0.55), colors[1]];
    addLimb(
      shape,
      [
        [crook[0], fork - trunk * 0.7, crook[2], thick * 1.15],
        [...elbow, thick * 0.82],
        [...wrist, thick * 0.55],
        [middle.x, middle.y, middle.z, 0],
      ],
      near ? 6 : 3,
      branch,
    );
    if (distance === 'far') continue;
    for (const lobe of group) {
      const from = random() < 0.5 ? elbow : wrist;
      const end = [lobe.x, lobe.y - lobe.r * lobe.tall * 0.3, lobe.z];
      const bend = from.map((v, k) => (v + end[k]) / 2 + wander() * 0.5);
      bend[1] -= lobe.r * 0.12;
      addLimb(
        shape,
        [
          [...from, thick * 0.45],
          [...bend, thick * 0.32],
          [...end, 0],
        ],
        near ? 4 : 3,
        branch,
      );
      if (!near) continue;
      // Twigs that fan out under the shelf and hold up its edge.
      for (let k = 0; k < 4; k++) {
        const a = random() * 6.3;
        const tip = [
          lobe.x + Math.cos(a) * lobe.r * 0.72,
          lobe.y + lobe.r * lobe.tall * 0.1,
          lobe.z + Math.sin(a) * lobe.r * 0.72,
        ];
        addLimb(
          shape,
          [
            [...bend, thick * 0.2],
            [...tip, 0],
          ],
          3,
          branch,
        );
      }
    }
  }
}

/**
 * The leaves on `shelves`: each is made up of small flat clumps that lie apart, so that the sky and the limbs show
 * between them. `each` of them to a shelf, `wide` as a share of its reach.
 */
function clumpsOf(random, shelves, each, wide) {
  return shelves.flatMap(({ x, y, z, r, tall }) => {
    const clumps = [];
    for (let tries = 0; clumps.length < each && tries < each * 12; tries++) {
      const [a, out] = [random() * Math.PI * 2, Math.sqrt(random()) * 0.86];
      const [cx, cz] = [Math.cos(a) * out, Math.sin(a) * out];
      if (clumps.some(one => Math.hypot(one.u - cx, one.v - cz) < wide * 1.32)) continue;
      const own = r * wide * (0.8 + random() * 0.4);
      clumps.push({
        u: cx,
        v: cz,
        x: x + cx * r,
        // The shelf bows down a little towards its rim.
        y: y + r * tall * (0.45 - 0.75 * out * out) + (random() - 0.5) * 0.18,
        z: z + cz * r,
        r: own,
        tall: Math.min(0.5, (0.2 + 0.055 * r) / own),
        plain: true,
      });
    }
    return clumps;
  });
}

function* buildAcacia(name, distance) {
  const kind = ACACIAS[name];
  const random = createRandom(kind.seed);
  const shape = new Shape();
  const lobes = shelvesOf(random, kind);
  addFrame(shape, random, kind, lobes, distance);
  const middle = [kind.lean, kind.top - kind.reach * 0.75, 0];
  if (distance === 'far') {
    // A few broad clumps of eight faces, with room between them too.
    const few = clumpsOf(random, lobes, 2, 0.62);
    addCrown(shape, random, few, middle, { far: true, lumpy: 0.12 });
    return yield* shape.geometrySlices();
  }
  const mid = distance === 'mid';
  yield* leafyCrownSlices(shape, random, clumpsOf(random, lobes, mid ? 4 : 6, mid ? 0.42 : 0.33), middle, {
    count: Math.round(kind.tufts * (mid ? 0.3 : 1)),
    size: (0.3 + kind.reach * 0.026) * (mid ? 1.7 : 1),
    skirt: -0.35,
    // They lie nearly flat, as the sprays of an acacia do.
    loose: 0.55,
    tone: 0.24,
    deep: 0.7,
  });
  return yield* shape.geometrySlices(true);
}

/**
 * What an acacia throws its shade with, never drawn itself: its trunk and limbs, and for every clump of its leaves one flat
 * piece with a broken edge. They face the ground, as it is the backs of things that cast.
 */
function buildShade(name) {
  const kind = ACACIAS[name];
  const random = createRandom(kind.seed);
  const shape = new Shape();
  const lobes = shelvesOf(random, kind);
  addFrame(shape, random, kind, lobes, 'far');
  const plain = [1, 1, 1];
  for (const { x, y, z, r } of clumpsOf(random, lobes, 6, 0.36)) {
    const count = 11;
    const turn = random() * 6.3;
    const rim = Array.from({ length: count }, (_, i) => {
      const a = turn + ((i + (random() - 0.5) * 0.7) / count) * Math.PI * 2;
      const out = r * (i % 2 ? 0.62 + random() * 0.3 : 1 + random() * 0.42);
      return shape.corner(x + Math.cos(a) * out, y + (random() - 0.5) * 0.3, z + Math.sin(a) * out, plain);
    });
    shape.fan(shape.corner(x, y, z, plain), rim, true);
  }
  return shape.geometry();
}

/** The shapes made, each for as long as something is drawn of it: the land is let go of when it is left. */
const made = new Map();
function* sharedSlices(name, build) {
  const kept = made.get(name)?.deref();
  if (kept) return kept;
  const shape = yield* build();
  made.set(name, new WeakRef(shape));
  return shape;
}
const shared = (name, build) =>
  runToEnd(
    sharedSlices(name, function* () {
      return build();
    }),
  );

/** An acacia of the kind `name` in ACACIAS, seen from 'near', 'mid' or 'far'. Made once each. */
export const acaciaGeometry = (name, distance) => runToEnd(acaciaSlices(name, distance));
/** The same, a slice at a time (see core/slices.js). */
export const acaciaSlices = (name = 'umbrella', distance = 'near') =>
  sharedSlices(`${name} ${distance}`, () => buildAcacia(name, distance));

/** What casts the shade of the kind `name`, on a trunk as thick as its own. Made once each. */
export const acaciaShade = name =>
  shared(`${name} shade`, () => shadowCaster(buildShade(name), ACACIAS[name].fork, ACACIAS[name].trunk));

/** Where the shelves of a kind of acacia lie, each { x, y, z, r, tall }: for what sits or hangs in it. */
export const acaciaShelves = name => shelvesOf(createRandom(ACACIAS[name].seed), ACACIAS[name]);

/** The clumps a thorn bush is made of from further off, in the places the leaves of a near one lie in (see bushGeometry in trees.js). */
const THORN = [
  [0.86, 0.05, 0.5, 0.02, 0.8],
  [0.68, 0.78, 0.38, 0.24, 0.85],
  [0.66, -0.7, 0.38, -0.3, 0.85],
  [0.58, -0.2, 0.34, 0.7, 0.85],
  [0.5, 0.3, 0.36, -0.62, 0.85],
].map(([r, x, y, z, tall]) => ({ r, x, y, z, tall, plain: true }));

/** A thorn bush seen from some way off: forty triangles. */
export const farThornGeometry = () =>
  shared('thorn', () => {
    const shape = new Shape();
    addCrown(shape, createRandom(8141), THORN, [0, 0.1, 0], { far: true, lumpy: 0.24, deep: 1.22 });
    return shape.geometry();
  });

/** The straw a nest is woven of, fresh green ones among the old. */
const STRAW = ['#b79a58', '#a5884c', '#c3a968', '#93965a'].map(color => paint(color));

/** One weaver's nest, hanging from the origin by its thread: a ball of straw with its door below. `far` is a plain one. */
export function weaverNestGeometry(far = false) {
  return shared(`nest ${far}`, () => {
    const shape = new Shape();
    const sides = far ? 4 : 7;
    const rings = far
      ? [
          [-0.34, 0.12],
          [-0.2, 0.125],
        ]
      : [
          [-0.43, 0.045],
          [-0.37, 0.095],
          [-0.27, 0.13],
          [-0.17, 0.105],
          [-0.1, 0.04],
        ];
    const round = rings.map(([y, r], n) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2 + n * 0.3;
        // Lopsided: the door hangs to one side.
        return shape.corner(Math.cos(a) * r + (n === 0 ? 0.035 : 0), y, Math.sin(a) * r, STRAW[(i + n) % 3], 0.35);
      }),
    );
    for (let n = 0; n + 1 < round.length; n++) shape.band(round[n], round[n + 1]);
    shape.fan(shape.corner(0, far ? -0.08 : 0, 0, STRAW[1], 0.2), round.at(-1));
    shape.fan(shape.corner(0.02, far ? -0.42 : -0.39, 0, paint('#4a3a26'), 0), round[0], true);
    return shape.geometry();
  });
}

/**
 * Where `count` nests hang in the acacia `name`, each { x, y, z, scale, turn }: from the undersides of its outer
 * shelves, close together in clusters, as weavers build.
 */
export function weaverNests(name, count, seed = 3) {
  const random = createRandom(seed);
  const shelves = acaciaShelves(name);
  const { lean } = ACACIAS[name];
  const outer = [...shelves]
    .sort((a, b) => Math.hypot(b.x - lean, b.z) - Math.hypot(a.x - lean, a.z))
    .slice(0, Math.ceil(shelves.length * 0.7));
  return Array.from({ length: count }, (_, i) => {
    const { x, y, z, r, tall } = outer[i % outer.length];
    const out = Math.sqrt(random()) * 0.82;
    const a = random() * Math.PI * 2;
    return {
      x: x + Math.cos(a) * out * r,
      // On the shelf's underside, just inside its leaves.
      y: y - r * tall * Math.sqrt(1 - out * out) * 0.85 - random() * 0.12,
      z: z + Math.sin(a) * out * r,
      scale: 0.85 + random() * 0.45,
      turn: random() * Math.PI * 2,
    };
  });
}
