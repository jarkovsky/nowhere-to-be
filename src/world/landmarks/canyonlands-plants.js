// What grows in the canyonlands and nowhere else: the Utah juniper, a small tree with a grey trunk that the wind has
// twisted and leaned, half of it often dead, its dark clumps of green held up on bare limbs; and the cottonwood of the
// hidden bowl and the wash, broad, forked low, and gone to gold. Sage and prickly pear are those of the desert (see desertplants.js).
//
// They are made like the other trees (see trees.js): leaves painted pale to take the tint of the place they stand in, wood
// in its own colour, a plainer shape for 'mid' and 'far' off. All of them take the 'boughs' foliage material.
import * as THREE from 'three';
import { createRandom, lerp } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { Shape, addCrown, addLeafyCrown } from '../trees.js';

/** The tints of a juniper's green and of a cottonwood's gold, for whoever sets them about. */
export const JUNIPER_TINTS = ['#66764a', '#727f4e', '#7d8652', '#5f7046'];
export const COTTONWOOD_TINTS = ['#e0a62c', '#d9992a', '#e8b63e'];

const rgb = (hex, shade = 1) => {
  const { r, g, b } = new THREE.Color(hex);
  return [r * shade, g * shade, b * shade];
};
const mix = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));

const [SILVER, GREY, DEEP] = [rgb('#b5a895'), rgb('#8d7d6b'), rgb('#54463a')];
const [BARK, FURROW] = [rgb('#8f7c66'), rgb('#5c4c3e')];

/**
 * A limb through `points` ([x, y, z, how thick]), closed at both ends, its bark in ridges that wind round it by `twist` turns
 * from its foot to its end: a ridge at every other corner, pale, and a furrow between, dark.
 */
function addLimb(shape, points, { sides = 6, twist = 0.35, ridge = 0.16, pale = SILVER, dark = GREY } = {}) {
  const at = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const side = new THREE.Vector3(1, 0, 0.3).normalize();
  const [way, other] = [new THREE.Vector3(), new THREE.Vector3()];
  const rings = at.map((p, n) => {
    way.subVectors(at[Math.min(n + 1, at.length - 1)], at[Math.max(n - 1, 0)]).normalize();
    side.addScaledVector(way, -side.dot(way)).normalize();
    other.crossVectors(way, side);
    const turn = (n / (at.length - 1)) * twist * Math.PI * 2;
    const r = points[n][3];
    return Array.from({ length: sides }, (_, i) => {
      const a = turn + (i / sides) * Math.PI * 2;
      const proud = i % 2 ? 1 - ridge : 1 + ridge;
      const [c, s] = [Math.cos(a) * r * proud, Math.sin(a) * r * proud];
      const color = mix(dark, pale, i % 2 ? 0.1 : 0.9).map(v => v * (n ? 1 : 0.8));
      const corner = shape.corner(
        p.x + side.x * c + other.x * s,
        p.y + side.y * c + other.y * s,
        p.z + side.z * c + other.z * s,
        color,
        0,
      );
      // The middle of the limb there, which its wood thins to as the tree changes shape.
      shape.hearts?.set(corner, [p.x, p.y, p.z]);
      return corner;
    });
  });
  const wind = (lower, upper) =>
    lower.forEach((a, i) => {
      const j = (i + 1) % sides;
      shape.triangle(a, upper[j], upper[i]).triangle(a, lower[j], upper[j]);
    });
  for (let n = 0; n + 1 < rings.length; n++) wind(rings[n], rings[n + 1]);
  const [first, last] = [rings[0], rings.at(-1)];
  for (let i = 1; i + 1 < sides; i++) {
    shape.triangle(first[0], first[i + 1], first[i]);
    shape.triangle(last[0], last[i], last[i + 1]);
  }
  return shape;
}

// --- The juniper --------------------------------------------------------------------------------------

/**
 * Three junipers, each { limbs, bare, crown }: the limbs with leaves at their ends, those that are dead, and the clumps
 * [radius, x, y, z, how much taller than wide]. One leans out with a round head, one is a bush from the ground up with several stems, one lies half dead.
 */
const JUNIPERS = {
  leaning: {
    limbs: [
      [
        [0, -0.2, 0, 0.36],
        [0.12, 0.5, 0.05, 0.27],
        [0.42, 1.1, 0.02, 0.22],
        [0.5, 1.75, -0.12, 0.2],
        [0.2, 2.35, -0.1, 0.15],
        [-0.25, 2.8, 0.05, 0.09],
      ],
      [
        [0.5, 1.6, -0.1, 0.13],
        [1.0, 2.1, 0.1, 0.09],
        [1.35, 2.6, 0.15, 0.05],
      ],
      [
        [0.35, 2.1, -0.1, 0.1],
        [0.1, 2.5, -0.7, 0.07],
        [0.15, 2.9, -0.95, 0.04],
      ],
    ],
    bare: [
      [
        [0.3, 0.85, 0, 0.11],
        [0.85, 1.05, 0.35, 0.06],
        [1.35, 1.0, 0.5, 0.035],
        [1.6, 1.2, 0.72, 0.012],
      ],
      [
        [0.1, 0.05, 0.1, 0.16],
        [-0.45, 0.06, 0.35, 0.1],
        [-1.05, 0.0, 0.42, 0.05],
        [-1.4, -0.08, 0.6, 0.03],
      ],
    ],
    crown: [
      [0.95, -0.35, 3.0, 0.1, 0.72],
      [0.85, 0.45, 3.35, -0.25, 0.75],
      [0.72, 1.35, 2.75, 0.2, 0.7],
      [0.7, 0.2, 2.95, -1.05, 0.7],
      [0.62, -1.0, 2.55, 0.35, 0.65],
      [0.55, 0.55, 2.75, 0.75, 0.7],
    ],
  },
  bushy: {
    limbs: [
      [
        [0, -0.2, 0, 0.24],
        [-0.15, 0.6, 0.1, 0.18],
        [-0.5, 1.4, 0.15, 0.13],
        [-0.6, 2.2, 0.1, 0.06],
      ],
      [
        [0.12, -0.2, -0.05, 0.22],
        [0.4, 0.55, -0.1, 0.17],
        [0.55, 1.4, -0.25, 0.12],
        [0.5, 2.4, -0.2, 0.05],
      ],
      [
        [0.05, -0.1, 0.1, 0.15],
        [0.2, 0.5, 0.55, 0.11],
        [0.3, 1.1, 0.95, 0.06],
      ],
    ],
    bare: [
      [
        [0, 0.1, -0.1, 0.1],
        [-0.35, 0.45, -0.7, 0.06],
        [-0.75, 0.6, -1.15, 0.03],
        [-0.85, 0.95, -1.4, 0.012],
      ],
    ],
    crown: [
      [1.0, -0.65, 2.0, 0.1, 0.95],
      [0.95, 0.65, 2.2, -0.25, 1.05],
      [0.85, 0.05, 2.95, -0.1, 0.95],
      [0.8, 0.45, 1.2, 0.95, 0.8],
      [0.75, -1.05, 1.15, -0.35, 0.8],
      [0.7, 1.2, 1.25, -0.4, 0.85],
      [0.65, -0.35, 1.3, 0.9, 0.8],
    ],
  },
  halfdead: {
    limbs: [
      [
        [0, -0.2, 0, 0.4],
        [-0.35, 0.3, 0.08, 0.3],
        [-0.95, 0.65, 0.1, 0.22],
        [-1.45, 1.15, 0.0, 0.17],
        [-1.6, 1.8, -0.05, 0.11],
        [-1.5, 2.3, 0.0, 0.05],
      ],
      [
        [-1.4, 1.2, 0, 0.1],
        [-1.95, 1.6, 0.25, 0.07],
        [-2.3, 1.95, 0.3, 0.04],
      ],
    ],
    bare: [
      [
        [0.1, -0.1, 0, 0.3],
        [0.45, 0.6, 0.02, 0.2],
        [0.8, 1.3, -0.1, 0.14],
        [0.75, 2.0, -0.05, 0.08],
        [1.0, 2.6, 0.05, 0.04],
        [0.92, 3.0, 0.1, 0.012],
      ],
      [
        [0.75, 1.2, -0.1, 0.1],
        [1.3, 1.65, 0.15, 0.06],
        [1.75, 1.75, 0.2, 0.035],
        [2.05, 2.15, 0.3, 0.012],
      ],
      [
        [0.78, 1.7, -0.05, 0.07],
        [0.45, 2.15, -0.35, 0.045],
        [0.4, 2.6, -0.5, 0.012],
      ],
      [
        [-0.5, 0.35, 0.05, 0.12],
        [-0.9, 0.2, 0.6, 0.07],
        [-1.45, 0.12, 0.8, 0.04],
        [-1.8, 0.25, 1.15, 0.015],
      ],
    ],
    crown: [
      [0.85, -1.55, 2.45, -0.05, 0.7],
      [0.72, -2.25, 2.1, 0.3, 0.68],
      [0.62, -0.95, 2.2, 0.25, 0.65],
      [0.58, -1.65, 1.95, -0.65, 0.65],
    ],
  },
};
export const JUNIPER_KINDS = Object.keys(JUNIPERS);

/** The clumps of a crown, for a plainer shape each a little `larger` to close the gaps between them, and `plain` for the plainest. */
const clumps = (table, larger = 1, plain = larger > 1) =>
  table.map(([r, x, y, z, tall]) => ({ r: r * larger, x, y, z, tall, plain }));

/** A leafy crown a few of its clumps at a time, each few with their share of its leaves: a whole one takes too long for one frame. */
function* leafySlices(shape, random, table, middle, { count, ...look }) {
  const share = lobes => lobes.reduce((sum, { r }) => sum + r ** 1.4, 0);
  const all = share(table);
  for (let k = 0; k < table.length; k += 2) {
    const few = table.slice(k, k + 2);
    addLeafyCrown(shape, random, few, middle, { count: Math.round((count * share(few)) / all), ...look });
    yield 'leaves';
  }
}

/** A juniper of one of JUNIPER_KINDS, about 3.5 m high, as it is drawn 'near', in the 'mid' distance, 'far' off and 'furthest'. */
export const juniperGeometry = (kind, distance) => runToEnd(juniperSlices(kind, distance));
/** The same, a slice at a time (see core/slices.js). */
export function* juniperSlices(kind = 'leaning', distance = 'near') {
  const { limbs, bare, crown } = JUNIPERS[kind];
  const shape = new Shape();
  const random = createRandom(811 + JUNIPER_KINDS.indexOf(kind));
  const middle = [0, 1, 2].map(k => crown.reduce((sum, c) => sum + c[k + 1], 0) / crown.length);
  if (distance === 'far' || distance === 'furthest') {
    addLimb(shape, [limbs[0][0], limbs[0].at(-2)], { sides: 3, ridge: 0, twist: 0 });
    if (bare.length > 2 && distance === 'far')
      addLimb(shape, [bare[0][0], bare[0].at(-2)], { sides: 3, ridge: 0, twist: 0 });
    // There are hundreds of them: a few of its clumps, larger, fill the same crown.
    const largest = [...crown].sort(([a], [b]) => b - a);
    const few = distance === 'furthest' ? largest.slice(1, 3) : largest.slice(0, 4);
    return addCrown(shape, random, clumps(few, distance === 'furthest' ? 1.62 : 1.34, false), middle, {
      lumpy: 0.2,
      far: true,
      deep: 1.3,
    }).geometry(true);
  }
  const mid = distance === 'mid';
  for (const limb of limbs)
    addLimb(shape, mid ? limb.filter((_, k) => k % 2 === 0 || k === limb.length - 1) : limb, {
      sides: mid ? 4 : 6,
      ridge: mid ? 0 : 0.17,
      pale: GREY,
      dark: DEEP,
    });
  for (const limb of mid ? bare.slice(0, 2) : bare)
    addLimb(shape, limb, { sides: mid ? 3 : 4, ridge: mid ? 0 : 0.14, twist: 0.5 });
  yield* leafySlices(
    shape,
    random,
    clumps(crown, mid ? 1.1 : 1),
    middle,
    mid
      ? { count: 70, size: 0.62, skirt: -0.7, loose: 1.4, tone: 0.24 }
      : { count: 330, size: 0.36, skirt: -0.85, loose: 1.6, tone: 0.26, deep: 0.62 },
  );
  return yield* shape.geometrySlices(true);
}

// --- The cottonwood -------------------------------------------------------------------------------------

const COTTONWOOD = {
  limbs: [
    [
      [0, -0.3, 0, 0.66],
      [0.05, 0.6, 0, 0.5],
      [-0.1, 1.7, 0.05, 0.46],
      [-0.6, 3.1, 0.15, 0.33],
      [-1.5, 5.0, 0.3, 0.22],
      [-2.0, 7.2, 0.2, 0.1],
    ],
    [
      [0.05, 1.3, 0, 0.36],
      [0.9, 2.8, -0.2, 0.29],
      [1.8, 4.6, -0.3, 0.2],
      [2.3, 6.8, -0.4, 0.09],
    ],
    [
      [0, 1.6, 0.1, 0.3],
      [0.1, 3.4, 0.9, 0.24],
      [0.2, 5.6, 1.6, 0.15],
      [0.1, 7.6, 1.9, 0.07],
    ],
    [
      [-0.3, 2.6, 0, 0.2],
      [-0.2, 4.4, -1.1, 0.16],
      [0.1, 6.6, -1.7, 0.08],
    ],
    [
      [1.2, 3.4, -0.2, 0.14],
      [2.6, 4.2, 0.4, 0.1],
      [3.5, 5.2, 0.7, 0.05],
    ],
    [
      [-0.9, 3.8, 0.2, 0.14],
      [-2.4, 4.4, -0.3, 0.1],
      [-3.4, 5.3, -0.4, 0.05],
    ],
  ],
  crown: [
    [1.75, -2.0, 7.4, 0.3, 0.85],
    [1.8, 2.1, 7.2, -0.5, 0.85],
    [1.9, 0.1, 8.7, 0.2, 0.85],
    [1.55, 0.1, 7.3, 2.2, 0.85],
    [1.55, 0.1, 7.0, -2.1, 0.85],
    [1.4, 3.6, 5.6, 0.7, 0.75],
    [1.4, -3.5, 5.6, -0.4, 0.75],
    [1.2, -1.6, 5.5, 2.2, 0.7],
    [1.2, 1.9, 5.3, 2.0, 0.7],
    [1.15, -1.9, 5.9, -2.0, 0.75],
  ],
};

/** A cottonwood 10 m high and as broad, as it is drawn 'near', in the 'mid' distance and 'far' off. */
export const cottonwoodGeometry = distance => runToEnd(cottonwoodSlices(distance));
/** The same, a slice at a time. */
export function* cottonwoodSlices(distance = 'near') {
  const { limbs, crown } = COTTONWOOD;
  const shape = new Shape();
  const random = createRandom(853);
  const middle = [0, 6.6, 0];
  if (distance === 'far') {
    addLimb(shape, [limbs[0][0], limbs[0].at(-2)], { sides: 3, ridge: 0, twist: 0, pale: BARK, dark: BARK });
    return addCrown(shape, random, clumps(crown, 1.14, false), middle, { lumpy: 0.18, far: true, deep: 1.1 }).geometry(
      true,
    );
  }
  const mid = distance === 'mid';
  limbs.forEach((limb, k) => {
    if (mid && k > 3) return;
    addLimb(shape, mid ? limb.filter((_, n) => n !== 1) : limb, {
      sides: mid ? 4 : k ? 6 : 8,
      ridge: mid ? 0 : 0.12,
      twist: 0.12,
      pale: BARK,
      dark: FURROW,
    });
  });
  yield* leafySlices(
    shape,
    random,
    clumps(crown, mid ? 1.1 : 1),
    middle,
    mid
      ? { count: 200, size: 1.05, skirt: -0.75, loose: 1.5, tone: 0.24 }
      : { count: 640, size: 0.72, skirt: -0.85, loose: 1.6, tone: 0.26, deep: 0.66 },
  );
  return yield* shape.geometrySlices(true);
}

/** A bunch of dry grass, as it grows between the sage: thin blades out of one crown, pale to take their tint, each seen from both sides. */
export function bunchGrassGeometry() {
  const random = createRandom(877);
  const shape = new Shape();
  for (let k = 0; k < 15; k++) {
    const a = k * 2.39996 + random() * 0.6;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [out, tall, wide] = [0.12 + random() * 0.4, 0.42 + random() * 0.5, 0.022 + random() * 0.014];
    const tone = 0.84 + random() * 0.24;
    const at = (x, y, z, light) =>
      shape.corner(x, y, z, [tone * light, tone * light, tone * light], 1, [c * 0.3, 1, s * 0.3, 1]);
    const [x, z] = [c * 0.07, s * 0.07];
    const [one, other, tip] = [
      at(x - s * wide, -0.03, z + c * wide, 0.72),
      at(x + s * wide, -0.03, z - c * wide, 0.72),
      at(x + c * out, tall, z + s * out, 1.14),
    ];
    shape.triangle(one, other, tip).triangle(other, one, tip);
  }
  return shape.geometry(true);
}
