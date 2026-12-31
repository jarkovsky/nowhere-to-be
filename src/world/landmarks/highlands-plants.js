// What lies and grows on the highlands' ground, and is only drawn close to the camera: broken lava and pebbles all over the black sand,
// cushions of moss campion with their pink flowers, stiff blue lyme grass in drifts, cotton grass with its white heads along the water,
// angelica by the becks and the turf house, and arctic willow creeping over the slopes.
import * as THREE from 'three';
import { createRandom, fractalNoise, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { foliageMaterial } from '../detail.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { Growth } from './rainforest-plants.js';

const {
  snowAt,
  river,
  riverAt,
  floorHalf,
  beck,
  rill,
  lagoon,
  outOfLagoon,
  iceAt,
  lavaAt,
  hillsAt,
  geyser,
  mud,
  pool,
  overCliff,
} = HIGHLANDS_LIE;

const TURN = Math.PI * 2;
const GOLDEN = 2.39996;
const rgb = tone => new THREE.Color(tone).toArray();

/** A clump of broken lava: a few blocks as big as a head and many as big as a fist, flat on top and sharp all round, bedded in the sand. */
export function rubbleGeometry(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < 11; k++) {
    const a = k * GOLDEN + random() * 0.7;
    const out = 0.25 + 2.1 * Math.sqrt(k / 11) * (0.7 + random() * 0.5);
    const size = k < 3 ? 0.17 + random() * 0.15 : 0.06 + random() * 0.09;
    const [cx, cz] = [Math.cos(a) * out, Math.sin(a) * out];
    const [turn, wide, tall] = [random() * TURN, 0.75 + random() * 0.6, size * (0.7 + random() * 0.6)];
    const [leanX, leanZ] = [(random() - 0.5) * 0.7, (random() - 0.5) * 0.7];
    const tone = 0.8 + random() * 0.45;
    const ring = (share, y, light) =>
      Array.from({ length: 5 }, (_, i) => {
        const b = turn + ((i + (random() - 0.5) * 0.45) / 5) * TURN;
        const [dx, dz] = [Math.cos(b) * size * share * wide, Math.sin(b) * size * share];
        return growth.corner(cx + dx, y + (dx * leanX + dz * leanZ) * (y > 0 ? 1 : 0), cz + dz, [
          tone * light,
          tone * light,
          tone * light,
        ]);
      });
    const [low, high] = [ring(1.12, -0.05, 0.7), ring(0.72, tall, 1.1)];
    growth.band(low, high);
    growth.triangle(high[0], high[2], high[1]).triangle(high[0], high[3], high[2]).triangle(high[0], high[4], high[3]);
  }
  return growth.geometry(true);
}

/** A cushion 1 m across from its middle: a tight low dome, with its small flowers all over it if it is in `bloom`. */
export function campionGeometry(bloom = true) {
  const random = createRandom(7901);
  const growth = new Growth();
  const ring = (r, y, count, light) =>
    Array.from({ length: count }, (_, k) => {
      const a = (k / count) * TURN;
      const at = r * (0.9 + random() * 0.2);
      const tone = light * (0.9 + random() * 0.2);
      return growth.corner(Math.cos(a) * at, y, Math.sin(a) * at, [tone, tone, tone], 1, [
        Math.cos(a) * r,
        0.8,
        Math.sin(a) * r,
        0.9,
      ]);
    });
  const [rim, waist, brow] = [ring(1, -0.06, 9, 0.62), ring(0.86, 0.2, 9, 0.9), ring(0.5, 0.36, 9, 1.05)];
  growth.band(rim, waist).band(waist, brow);
  growth.fan(growth.corner(0, 0.4, 0, [1.1, 1.1, 1.1], 1, [0, 1, 0, 1]), brow);
  if (bloom)
    for (let k = 0; k < 24; k++) {
      const [a, r] = [k * GOLDEN, 0.93 * Math.sqrt((k + 0.5) / 24)];
      const y = 0.42 * Math.sqrt(1 - r * r * 0.86) + 0.015;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      const size = 0.07 + random() * 0.03;
      const pink = rgb(k % 5 ? '#d9789f' : '#eab0c6');
      const turn = random() * TURN;
      const corner = b =>
        growth.corner(
          x + Math.cos(b) * size,
          y - (x * Math.cos(b) + z * Math.sin(b)) * size * 0.6,
          z + Math.sin(b) * size,
          pink,
          0,
          [x * 0.6, 1, z * 0.6, 1],
        );
      const [p, q, s, t] = [0, 1, 2, 3].map(i => corner(turn - (i / 4) * TURN));
      growth.triangle(p, q, s).triangle(p, s, t);
    }
  return growth.geometry(true);
}

/** A tuft of stiff blades leaning out every way, 1 m high, each seen from both sides; `heads` white heads nod over it on stalks. */
export function bladesGeometry(blades, { spread = 0.34, wide = 0.034, heads = 0 } = {}) {
  const random = createRandom(7907 + blades);
  const growth = new Growth();
  const blade = (x, z, dx, dz, tall, half, light, tinted = 1) => {
    const [across, along] = [Math.atan2(dz, dx) + Math.PI / 2, [dx, 1, dz, 1]];
    const [ax, az] = [Math.cos(across) * half, Math.sin(across) * half];
    const at = (px, y, pz, shade) =>
      growth.corner(px, y, pz, [light * shade, light * shade, light * shade * 0.97], tinted, along);
    const [a, b, tip] = [
      at(x - ax, -0.03, z - az, 0.7),
      at(x + ax, -0.03, z + az, 0.7),
      at(x + dx, tall, z + dz, 1.15),
    ];
    growth.triangle(a, b, tip).triangle(b, a, tip);
  };
  for (let k = 0; k < blades; k++) {
    const a = k * GOLDEN + random() * 0.5;
    const from = 0.16 * random();
    const out = spread * (0.35 + random() * 0.75);
    const tall = 0.55 + random() * 0.45;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    blade(c * from, s * from, c * out, s * out, tall, wide * (0.8 + random() * 0.5), 0.86 + random() * 0.26);
  }
  for (let k = 0; k < heads; k++) {
    const a = k * GOLDEN + 0.8;
    const [dx, dz] = [Math.cos(a) * spread * (0.4 + random() * 0.7), Math.sin(a) * spread * (0.4 + random() * 0.7)];
    const tall = 0.95 + random() * 0.4;
    blade(0, 0, dx, dz, tall, 0.012, 0.8);
    // A tuft of cotton: a ragged ball, wider on the side the wind blows it to.
    const size = 0.075 + random() * 0.03;
    const white = light => [0.93 * light, 0.94 * light, 0.9 * light];
    const [top, foot] = [
      growth.corner(dx, tall + size, dz, white(1.06), 0, [0, 1, 0, 1]),
      growth.corner(dx, tall - size * 1.2, dz, white(0.78), 0, [0, -1, 0, 0.5]),
    ];
    const ring = Array.from({ length: 5 }, (_, i) => {
      const b = (i / 5) * TURN + a;
      const r = size * (0.85 + random() * 0.4);
      return growth.corner(dx + Math.cos(b) * r + 0.02, tall, dz + Math.sin(b) * r, white(0.96), 0, [
        Math.cos(b),
        0.5,
        Math.sin(b),
        1,
      ]);
    });
    growth.fan(top, ring).fan(foot, ring, true);
  }
  return growth.geometry(true);
}

/** A stand of angelica 1.3 m high: big toothed leaves low down, stout stalks, and flat round heads of green-white flowers. */
export function angelicaGeometry() {
  const random = createRandom(7919);
  const growth = new Growth();
  const [stalk, leaf, flower] = [rgb('#6d7a3e'), rgb('#5f7d38'), rgb('#cfd6a4')];
  const lit = (tone, light) => tone.map(value => value * light);
  for (let k = 0; k < 15; k++) {
    const a = k * GOLDEN + random() * 0.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [long, high] = [0.34 + random() * 0.3, 0.12 + (k / 15) * 0.55];
    const light = 0.8 + random() * 0.35;
    // Each leaf is three, one at the end of its stalk and one to either side.
    for (const [from, to, size] of [
      [0.35, 0, 0.72],
      [0.3, 1.05, 0.52],
      [0.3, -1.05, 0.52],
    ]) {
      const [cos, sin] = [Math.cos(a + to), Math.sin(a + to)];
      const at = (along, side, y, shade) =>
        growth.corner(
          c * long * from + (cos * along - sin * side) * long * size,
          y,
          s * long * from + (sin * along + cos * side) * long * size,
          lit(leaf, light * shade),
          0,
          [c * 0.3, 1, s * 0.3, 0.9],
        );
      const [root, left, end, right] = [
        at(0, 0, high, 0.7),
        at(0.5, 0.36, high + 0.09, 1),
        at(1.05, 0, high + 0.01, 1.12),
        at(0.5, -0.36, high + 0.07, 0.94),
      ];
      growth.triangle(root, left, end).triangle(root, end, right);
    }
  }
  for (let k = 0; k < 6; k++) {
    const a = k * GOLDEN + 0.4;
    const out = k ? 0.16 + random() * 0.2 : 0.02;
    const tall = k ? 0.85 + random() * 0.35 : 1.32;
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
    growth.stem(
      [
        { x: x * 0.15, y: -0.05, z: z * 0.15, r: 0.026, color: stalk },
        { x, y: tall, z, r: 0.014, color: stalk },
      ],
      3,
      random,
    );
    const size = k ? 0.13 + random() * 0.05 : 0.2;
    const middle = growth.corner(x, tall + size * 0.55, z, flower, 0, [0, 1, 0, 1]);
    const rim = Array.from({ length: 8 }, (_, i) => {
      const b = (i / 8) * TURN;
      const r = size * (i % 2 ? 0.82 : 1.05);
      return growth.corner(
        x + Math.cos(b) * r,
        tall + size * (i % 2 ? 0.28 : 0.1),
        z + Math.sin(b) * r,
        lit(flower, 0.88),
        0,
        [Math.cos(b) * 0.6, 1, Math.sin(b) * 0.6, 1],
      );
    });
    growth.fan(middle, rim).fan(growth.corner(x, tall - 0.04, z, lit(stalk, 0.9), 0), rim, true);
  }
  return growth.geometry(true);
}

/** A mat of arctic willow, 1 m across from its middle and no higher than a hand: small round leaves lying over each other every way. */
export function willowGeometry() {
  const random = createRandom(7927);
  const growth = new Growth();
  const leaves = 46;
  for (let k = 0; k < leaves; k++) {
    const [a, r] = [k * GOLDEN + random() * 0.4, Math.sqrt((k + 0.5) / leaves) * (0.85 + random() * 0.25)];
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const y = 0.17 * (1 - r * r) + random() * 0.05;
    const [turn, long, tone] = [random() * TURN, 0.17 + random() * 0.08, 0.78 + random() * 0.42];
    const lean = [x * 0.4 + (random() - 0.5) * 0.6, 1, z * 0.4 + (random() - 0.5) * 0.6, 0.9];
    const corner = (b, far, up, light) =>
      growth.corner(
        x + Math.cos(b) * far,
        y + up,
        z + Math.sin(b) * far,
        [tone * light, tone * light, tone * light],
        1,
        lean,
      );
    const [root, left, tip, right] = [
      corner(turn + Math.PI, long, -0.03, 0.75),
      corner(turn + 1.4, long * 0.62, 0.01, 1),
      corner(turn, long, 0.04, 1.12),
      corner(turn - 1.4, long * 0.62, 0.01, 1),
    ];
    growth.triangle(root, left, tip).triangle(root, tip, right);
  }
  return growth.geometry(true);
}

/** What covers the ground is laid a square at a time as the camera comes near: the side of the squares. */
const PATCH = 24;
const dummy = new THREE.Object3D();
const slope = new THREE.Vector3();
const [upright, tip] = [new THREE.Vector3(0, 1, 0), new THREE.Quaternion()];
const own = new THREE.Color();

/** Where something stands at (x, z), lying along the ground there, as a matrix. */
function lying(x, z, { wide, tall = wide, turn, sink = 0.02, upTo = 1 }) {
  const h = terrainHeight(x, z);
  slope.set((h - terrainHeight(x + 1, z)) * upTo, 1, (h - terrainHeight(x, z + 1)) * upTo).normalize();
  tip.setFromUnitVectors(upright, slope);
  dummy.position.set(x, h - sink, z);
  dummy.quaternion.setFromAxisAngle(upright, turn).premultiply(tip);
  dummy.scale.set(wide, tall, wide);
  dummy.updateMatrix();
  return dummy.matrix;
}

/** How far the ground bends away from flat within `reach` metres of (x, z): over a crest a whole drift of stones would hang in the air. */
function bends(x, z, reach) {
  const h = 2 * terrainHeight(x, z);
  const along = terrainHeight(x + reach, z) + terrainHeight(x - reach, z) - h;
  const across = terrainHeight(x, z + reach) + terrainHeight(x, z - reach) - h;
  return Math.max(Math.abs(along), Math.abs(across)) / 2;
}

/** Whether nothing lies at (x, z): out of the land, in the water, under the ice, on the wheels' lines, or on the crust of the springs. */
function bare(x, z, clear) {
  if (HIGHLANDS.outside(x, z) > 20 || HIGHLANDS.wayAt(x, z, clear) || iceAt(x, z) > 0.02) return true;
  if (HIGHLANDS.offCamp(x, z) < -3) return true;
  if (Math.hypot(x - geyser.x, z - geyser.z) < 24 || Math.hypot(x - mud.x, z - mud.z) < 11) return true;
  return terrainHeight(x, z) < HIGHLANDS.water(x, z) + 0.06;
}

/** Lays one kind of cover over the land: `plant(x, z, random, color)` gives where one stands, or null, and paints it. */
function cover(kit, { near, each, geometry, material, scale, seed, plant }) {
  const { x, z, half } = HIGHLANDS;
  const [columns, rows] = [Math.ceil((2 * half.x) / PATCH), Math.ceil((2 * half.z) / PATCH)];
  const middle = index => ({
    x: x - half.x + ((index % columns) + 0.5) * PATCH,
    z: z - half.z + (Math.floor(index / columns) + 0.5) * PATCH,
  });
  const color = new THREE.Color();
  kit.scatter.addPatches({
    geometry,
    material,
    near,
    count: columns * rows,
    most: Math.round((Math.PI * (near + PATCH) ** 2 * each) / PATCH ** 2),
    scale,
    where: index => ({ ...middle(index), radius: PATCH * 0.71 }),
    grow(index) {
      const random = createRandom(seed + index);
      const at = middle(index);
      const [matrices, colors] = [[], []];
      for (let k = 0; k < each; k++) {
        const matrix = plant(at.x + (random() - 0.5) * PATCH, at.z + (random() - 0.5) * PATCH, random, color);
        if (!matrix) continue;
        matrices.push(...matrix.elements);
        colors.push(color.r, color.g, color.b);
      }
      return { matrices: Float32Array.from(matrices), colors: Float32Array.from(colors) };
    },
  });
}

/** Wide enough apart to lie in drifts: how thick a kind of cover is at a point, from 0 between them to 1 within them. */
const drift = (x, z, size, seed, from) => smoothstep(fractalNoise(x / size, z / size, 2, seed), from, from + 0.13);
/** The ground's own colour at a point, into `own`; gives how much of it is snow, as far round as its colours run together. */
function groundAt(x, z) {
  const h = terrainHeight(x, z);
  HIGHLANDS.color(x, z, h, 1, own);
  return Math.max(...ROUND.map(([dx, dz]) => snowAt(x + dx, z + dz, h)));
}
const ROUND = [
  [0, 0],
  [3.4, 0],
  [-3.4, 0],
  [0, 3.4],
  [0, -3.4],
];
/** How near a point is to water that lies or runs quietly: 1 at its edge and 0 some `far` metres off. */
function damp(x, z, far) {
  let out = Math.min(outOfLagoon(x, z), Math.hypot(x - pool.x, z - pool.z) - pool.radius);
  for (const { path, half = 3 } of [beck, rill])
    if (path.isNear(x, z, far + half)) out = Math.min(out, path.nearest(x, z).distance - half);
  return out < 0 ? 0 : 1 - smoothstep(out, 1, far);
}

const [CLINKER, RUST, GREY] = ['#57545a', '#6d5148', '#8b8a8d'].map(tone => new THREE.Color(tone));
const [CUSHION, LYME, SEDGE, WILLOW] = ['#6f8442', '#8c9d7c', '#7d8a48', '#74834f'].map(tone => new THREE.Color(tone));
const GOLD = new THREE.Color('#b7a24e');

export function* plantSlices(kit) {
  cover(kit, {
    near: 62,
    each: 15,
    geometry: rubbleGeometry(7931),
    material: rockMaterial,
    scale: 1.7,
    seed: 41000,
    plant(x, z, random, color) {
      const [chance, size, hue, turn] = [random(), random(), random(), random() * TURN];
      const inRiver = river.isNear(x, z, 70) ? riverAt(x, z) : null;
      const stony = inRiver && inRiver.distance < floorHalf(inRiver.s) + 14;
      const thick = lerp(0.22, 1, drift(x, z, 27, 7933, 0.4));
      if (chance > (stony ? 0.8 : thick) || lavaAt(x, z) > 0.4 || bare(x, z, 0.4) || groundAt(x, z) > 0.4) return null;
      if (stony) color.copy(GREY).multiplyScalar(0.75 + hue * 0.4);
      else
        color
          .copy(CLINKER)
          .lerp(RUST, smoothstep(hue, 0.6, 1) * 0.7)
          .multiplyScalar(0.8 + hue * 0.35);
      // The coloured hills are strewn with their own stone.
      const wide = (0.55 + size * 0.9) * (stony ? 0.8 : 1);
      if (hillsAt(x, z) > 2) {
        if (bends(x, z, wide * 1.5) > 0.12) return null;
        color.lerp(own, 0.7);
      }
      return lying(x, z, { wide, turn, sink: 0.01 });
    },
  });
  yield 'plants';
  const campion = (bloom, share, seed) =>
    cover(kit, {
      near: 46,
      each: 26,
      geometry: campionGeometry(bloom),
      material: foliageMaterial('grass', 46),
      scale: 0.5,
      seed,
      plant(x, z, random, color) {
        const [chance, size, hue, turn] = [random(), random(), random(), random() * TURN];
        if (chance > share * (0.04 + drift(x, z, 13, 7937, 0.52))) return null;
        if (lavaAt(x, z) > 0.3 || bare(x, z, 0.5) || groundAt(x, z) > 0.3) return null;
        color
          .copy(CUSHION)
          .lerp(own, 0.2)
          .multiplyScalar(0.85 + hue * 0.35);
        const wide = 0.12 + size ** 2 * 0.3;
        return lying(x, z, { wide, tall: wide * (0.75 + hue * 0.4), turn });
      },
    });
  campion(true, 0.75, 52000);
  campion(false, 0.8, 63000);
  yield 'plants';
  cover(kit, {
    near: 62,
    each: 30,
    geometry: bladesGeometry(15),
    material: foliageMaterial('grass', 62),
    scale: 1.3,
    seed: 74000,
    plant(x, z, random, color) {
      const [chance, size, hue, turn] = [random(), random(), random(), random() * TURN];
      // In drifts over the sand, and all along the foot of the mountains where it is damp enough.
      const thick = drift(x, z, 19, 7941, 0.57);
      if (chance > 0.02 + thick * 0.9 || lavaAt(x, z) > 0.3 || hillsAt(x, z) > 3) return null;
      if (bare(x, z, 0.5) || groundAt(x, z) > 0.3) return null;
      color
        .copy(LYME)
        .lerp(GOLD, hue * 0.35)
        .multiplyScalar(0.85 + size * 0.3);
      return lying(x, z, { wide: 0.7 + size * 0.5, tall: 0.42 + size * 0.36, turn, upTo: 0.4 });
    },
  });
  yield 'plants';
  const wet = (geometry, share, seed) =>
    cover(kit, {
      near: 56,
      each: 60,
      geometry,
      material: foliageMaterial('grass', 56),
      scale: 1.2,
      seed,
      plant(x, z, random, color) {
        const [chance, size, hue, turn] = [random(), random(), random(), random() * TURN];
        const near = damp(x, z, 13);
        if (near <= 0 || chance > share * near * (0.25 + drift(x, z, 9, 7943, 0.44))) return null;
        if (bare(x, z, 0.6) || overCliff(x, z) > 0) return null;
        color
          .copy(SEDGE)
          .lerp(GOLD, hue * 0.4)
          .multiplyScalar(0.85 + size * 0.3);
        return lying(x, z, { wide: 0.6 + size * 0.5, tall: 0.3 + size * 0.22, turn, upTo: 0.3 });
      },
    });
  wet(bladesGeometry(11, { spread: 0.26, wide: 0.026, heads: 6 }), 0.55, 85000);
  wet(bladesGeometry(17, { spread: 0.36 }), 0.9, 96000);
  yield 'plants';
  cover(kit, {
    near: 58,
    each: 26,
    geometry: willowGeometry(),
    material: foliageMaterial('grass', 58),
    scale: 1.7,
    seed: 107000,
    plant(x, z, random, color) {
      const [chance, size, hue, turn] = [random(), random(), random(), random() * TURN];
      // Wherever the ground is green already, thickest on the slopes.
      const thick = drift(x, z, 16, 7947, 0.47);
      if (chance > thick * 0.9 || lavaAt(x, z) > 0.3 || bare(x, z, 0.6) || groundAt(x, z) > 0.25) return null;
      const green = smoothstep(own.g - own.b, 0.06, 0.2) * (own.g > own.r * 0.95 ? 1 : 0);
      if (hue > green) return null;
      color
        .copy(WILLOW)
        .lerp(own, 0.35)
        .lerp(GOLD, valueNoise(x / 6, z / 6, 7949) * 0.35)
        .multiplyScalar(0.9 + size * 0.3);
      const wide = 0.5 + size * 1.1;
      return lying(x, z, { wide, tall: 0.7 + size * 0.7, turn, sink: 0.01 });
    },
  });
  yield 'plants';
  yield* angelica(kit);
}

/** Angelica stands in a few clumps where it is wet and out of the wind: by the beck, below the fall's basalt, and at the turf house. */
function* angelica(kit) {
  const random = createRandom(7951);
  const items = [];
  const clump = (x, z, count, spread) => {
    for (let k = 0; k < count; k++) {
      const [a, r] = [k * GOLDEN + random(), spread * Math.sqrt((k + random()) / count)];
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      if (bare(px, pz, 1.5) || groundAt(px, pz) > 0.2) continue;
      items.push({ matrix: lying(px, pz, { wide: 0.7 + random() * 0.5, turn: random() * TURN, upTo: 0.2 }).clone() });
    }
  };
  for (let s = 12; s < beck.path.length - 12; s += 23) {
    const side = random() < 0.5 ? -1 : 1;
    const { x, z, dx, dz } = beck.path.at(s);
    const out = (beck.half + 2.2 + random() * 2) * side;
    if (random() < 0.7) clump(x - dz * out, z + dx * out, 3 + Math.floor(random() * 5), 2.4);
  }
  for (let k = 0; k < 7; k++) {
    const a = 0.6 + k * 0.85;
    clump(pool.x + Math.cos(a) * (pool.radius + 4.5), pool.z + Math.sin(a) * (pool.radius + 4.5), 4, 2);
  }
  yield 'plants';
  if (items.length)
    yield* kit.scatter.addSlices({
      geometry: angelicaGeometry(),
      material: foliageMaterial('boughs'),
      range: 130,
      shadows: false,
      items,
    });
  yield 'plants';
}
