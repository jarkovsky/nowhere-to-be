// What grows in the northwoods and lies about on its ground: slender spruces, thick in the north-east
// and thin on the open tundra, and up the fells past the fence too; groves of gold birches; dwarf birch
// turned red and willow turned ochre, in drifts where the ground is coloured by them; tussocks of dry
// grass, cushions of moss and lichen and creeping berries close to the camera; stones bedded in the turf, boulders the ice left, and stones and driftwood on the river's bars.
import * as THREE from 'three';
import { createRandom, fractalNoise, smoothstep, valueNoise } from '../../core/math.js';
import { foliageMaterial } from '../detail.js';
import { NORTHWOODS, NORTHWOODS_LIE, birches, spruces } from '../northwoods.js';
import { boulderGeometry, rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { birchGeometry, bushGeometry, coniferGeometry, shadowCaster } from '../trees.js';
import { BEAR } from './northwoods-animals.js';
import { Growth, farThicket } from './rainforest-plants.js';

/** Kept clear for the places that stand in the land, and for the views of them and from them: `{ x, z, r }`. */
export const CLEARINGS = [
  // The bus, its yard and the lane before it.
  { x: 656, z: -2671, r: 13 },
  { x: 640, z: -2662, r: 9 },
  { x: 676, z: -2664, r: 9 },
  // The lookout, and what it looks down over.
  { x: 800, z: -2843, r: 9 },
  { x: 800, z: -2812, r: 14 },
  { x: 800, z: -2785, r: 16 },
  // The cabin, and the way to it from the track.
  { x: 1086, z: -2722, r: 12 },
  { x: 1070, z: -2717, r: 8 },
  // The hot spring, the canoe, the landing, and the lynx's boulder.
  { x: 888, z: -2444, r: 10 },
  { x: 784, z: -2388, r: 8 },
  { x: 700, z: -2352, r: 12 },
  { x: 706, z: -2834, r: 5 },
  // The bears' bank, and the beavers' dam.
  { x: 944, z: -2563, r: 14 },
  { x: 913, z: -2676, r: 10 },
];

const cleared = (x, z, more = 0) => CLEARINGS.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + more) ** 2);

const dummy = new THREE.Object3D();

/** Where something stands on the ground, sunk by `sink`, as a matrix. */
function standing(x, z, { scale = 1, tall = scale, turn = 0, tilt = 0, sink = 0.1 }) {
  dummy.position.set(x, terrainHeight(x, z) - sink, z);
  dummy.rotation.set(tilt, turn, 0);
  dummy.scale.set(scale, tall, scale);
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

const steepAt = (x, z) => {
  const h = terrainHeight(x, z);
  return Math.hypot(terrainHeight(x + 1.5, z) - h, terrainHeight(x, z + 1.5) - h) / 1.5;
};

/** Trees over the land and `beyond` metres past its fence: `thick(x, z)` from 0 to 1, about one to every `every` square metres at the most. */
function* trees(kit, { every, beyond, thick, scale, color, highest, solid, seed, ...look }) {
  const random = createRandom(seed);
  yield 'trees';
  const { x, z, half } = NORTHWOODS;
  const [wide, deep] = [half.x + beyond, half.z + beyond];
  const count = Math.round((4 * wide * deep) / every);
  const items = [];
  for (let k = 0; k < count; k++) {
    const [px, pz] = [x + (random() * 2 - 1) * wide, z + (random() * 2 - 1) * deep];
    const [chance, size, turn] = [random(), random(), random() * Math.PI * 2];
    const out = NORTHWOODS.outside(px, pz);
    if (out > beyond || (out > -2 && out < 3)) continue;
    // Past the fence they thin out up the fells.
    const share = thick(px, pz) * (out > 0 ? 0.55 + 0.45 * (1 - smoothstep(out, 60, beyond)) : 1);
    if (chance > share || cleared(px, pz, 2)) continue;
    if (NORTHWOODS.wayAt(px, pz, 4.2) || NORTHWOODS.road.isNear(px, pz, 15)) continue;
    const { lake, out: ashore } = NORTHWOODS_LIE.lakeAt(px, pz);
    if (lake && ashore < 5) continue;
    const river = NORTHWOODS_LIE.besideRiver(px, pz);
    if (river.distance < NORTHWOODS_LIE.floorHalf(river.x) + 7) continue;
    const h = terrainHeight(px, pz);
    if (h > highest + size * 10 || steepAt(px, pz) > 0.8) continue;
    const s = scale(size);
    items.push({ matrix: standing(px, pz, { ...s, turn, sink: 0.15 }), color: color(px, pz, random) });
    if (solid && out < 0) kit.obstacles.push({ x: px, z: pz, radius: solid * s.scale });
    if (k % 150 === 149) yield 'trees';
  }
  yield* kit.scatter.addSlices({ ...look, items });
  yield 'trees';
}

/** The trees are drawn in the plainer shape for the middle distance as far off as this: they are small ones. */
const MID_DETAIL = 150;

/** The four shapes of a tree by how far off it is, and what casts its shadow, whose trunk is `stem` metres high to its crown and `thick` across from the middle. */
function shapes(make, stem, thick) {
  const far = make('far');
  return {
    geometry: make('near'),
    mid: make('mid'),
    midway: MID_DETAIL,
    far,
    furthest: make('furthest'),
    shadow: shadowCaster(far, stem, thick),
  };
}

export function* plantSlices(kit) {
  yield* trees(kit, {
    ...shapes(distance => coniferGeometry('spruce', distance), 3, 0.42),
    near: 85,
    every: 62,
    beyond: 165,
    seed: 7601,
    material: foliageMaterial('boughs'),
    thick: (x, z) => Math.max(spruces(x, z) * 0.62, 0.022),
    highest: 106,
    solid: 0.4,
    // Thin and dark, as they grow where the summers are short.
    scale: size => ({ scale: 0.36 + size * 0.24, tall: 0.55 + size * 0.55 }),
    color: (x, z, random) => new THREE.Color().setHSL(0.31 + random() * 0.05, 0.22, 0.17 + random() * 0.07),
  });
  yield* trees(kit, {
    ...shapes(birchGeometry, 5, 0.26),
    near: 85,
    every: 105,
    beyond: 60,
    seed: 7603,
    material: foliageMaterial('boughs'),
    thick: (x, z) => Math.max(birches(x, z) * 0.75, 0.004),
    highest: 92,
    solid: 0.35,
    scale: size => ({ scale: 0.62 + size * 0.36, tall: 0.6 + size * 0.45 }),
    color: (x, z, random) =>
      new THREE.Color().setHSL(0.1 + random() * 0.035, 0.76 + random() * 0.1, 0.5 + random() * 0.08),
  });
  yield* shrubs(kit);
  yield* tussocks(kit);
  yield* stones(kit);
}

/** Dwarf birch and willow, thickest where the ground is reddest (see color in northwoods.js). */
function* shrubs(kit) {
  const random = createRandom(7607);
  const { x, z, half } = NORTHWOODS;
  const items = [];
  for (let k = 0; k < 11000; k++) {
    const [px, pz] = [x + (random() * 2 - 1) * half.x, z + (random() * 2 - 1) * half.z];
    const [chance, size, hue] = [random(), random(), random()];
    const berry = smoothstep(fractalNoise(px / 21 + 8.1, pz / 21 + 0.9, 2, 7333), 0.48, 0.64);
    if (chance > 0.07 + berry * 0.75) continue;
    if (NORTHWOODS.outside(px, pz) > -3 || NORTHWOODS.wayAt(px, pz, 1) || cleared(px, pz, -2)) continue;
    const { lake, out } = NORTHWOODS_LIE.lakeAt(px, pz);
    if (lake && out < 4) continue;
    const river = NORTHWOODS_LIE.besideRiver(px, pz);
    if (river.distance < NORTHWOODS_LIE.floorHalf(river.x) + 3 || terrainHeight(px, pz) > 104) continue;
    const scale = 0.42 + size * 0.6;
    const color = new THREE.Color();
    if (hue < 0.62) color.setHSL(0.012 + hue * 0.055, 0.6, 0.27 + size * 0.09);
    else color.setHSL(0.085 + (hue - 0.62) * 0.1, 0.58, 0.38 + size * 0.08);
    items.push({ matrix: standing(px, pz, { scale, tall: scale * 0.85, turn: hue * 40, sink: 0.12 }), color });
    if (k % 700 === 699) yield 'shrubs';
  }
  yield 'shrubs';
  yield* kit.scatter.addSlices({
    geometry: bushGeometry(),
    near: 62,
    far: farThicket(),
    range: 190,
    shadows: false,
    cell: 60,
    material: foliageMaterial('boughs'),
    items,
  });
  yield 'shrubs';
}

/**
 * What covers the ground close to the camera is grown a square at a time as it comes near: this is the
 * side of the squares, and how far off each kind shows and how many of it are tried in a square.
 */
const PATCH = 22;
const TUFTS = { near: 56, each: 230 };
const CUSHIONS = { near: 52, each: 150 };
const BERRIES = { near: 52, each: 170 };

/** A tussock of dry grass: narrow blades leaning out every way from a few crowns grown together, each seen from both sides. */
function tuftGeometry() {
  const random = createRandom(7639);
  const growth = new Growth();
  for (let k = 0; k < 17; k++) {
    const a = k * 2.39996 + random() * 0.6;
    const crown = (k % 3) * 2.1;
    const [cx, cz] = [Math.cos(crown) * 0.3, Math.sin(crown) * 0.3];
    const [out, tall, wide] = [0.14 + random() * 0.34, 0.5 + random() * 0.5, 0.026 + random() * 0.014];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const tone = 0.86 + random() * 0.22;
    const lean = [c * 0.3, 1, s * 0.3, 1];
    const at = (x, y, z, light) => growth.corner(x, y, z, [tone * light, tone * light, tone * light], 1, lean);
    const [fx, fz] = [cx + c * 0.06, cz + s * 0.06];
    const [a1, b1, tip] = [
      at(fx - s * wide, -0.02, fz + c * wide, 0.74),
      at(fx + s * wide, -0.02, fz - c * wide, 0.74),
      at(cx + c * out, tall, cz + s * out, 1.14),
    ];
    growth.triangle(a1, b1, tip).triangle(b1, a1, tip);
  }
  return growth.geometry(true);
}

/** A low heap `rings` of corners high, 1 m across from the middle and lumpy, lit as one soft form: `[radius, height, corners]` for each ring, out from the middle. */
function heap(growth, random, top, rings, light) {
  const corner = (r, y, a) => {
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const tone = light(y / top) * (0.93 + random() * 0.14);
    return growth.corner(x, y, z, [tone, tone, tone], 1, [x * 0.9, 0.75, z * 0.9, 0.85]);
  };
  let inner = null;
  for (const [r, y, count] of rings) {
    const turn = random() * 6.3;
    const ring = Array.from({ length: count }, (_, k) =>
      corner(r * (0.86 + random() * 0.3), y * (0.85 + random() * 0.3), turn + (k / count) * Math.PI * 2),
    );
    if (!inner) growth.fan(corner(0.03, top, 0), ring);
    else {
      // Each corner outside is joined to the nearest within, and the gaps between those are filled.
      const nearest = k => {
        const at = i => new THREE.Vector2(growth.places[i * 3], growth.places[i * 3 + 2]);
        return inner.reduce((best, i) => (at(i).distanceTo(at(ring[k])) < at(best).distanceTo(at(ring[k])) ? i : best));
      };
      ring.forEach((a, k) => {
        const next = (k + 1) % count;
        const [i, j] = [nearest(k), nearest(next)];
        growth.triangle(i, ring[next], a);
        if (i !== j) growth.triangle(i, j, ring[next]);
      });
    }
    inner = ring;
  }
}

/** A cushion of moss or lichen: a low rounded heap, its rim down in the turf, with sprigs standing out of it all over. */
function cushionGeometry() {
  const random = createRandom(7649);
  const growth = new Growth();
  const rings = [
    [0.42, 0.33, 6],
    [0.8, 0.21, 9],
    [1.02, -0.08, 9],
  ];
  heap(growth, random, 0.38, rings, high => 0.72 + 0.34 * Math.max(0, high));
  for (let k = 0; k < 30; k++) {
    const [a, r] = [k * 2.39996, 0.98 * Math.sqrt((k + 0.5) / 30)];
    const y = 0.37 * Math.sqrt(1 - Math.min(1, r) ** 2 * 0.92);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const [turn, size, tone] = [random() * 6.3, 0.11 + random() * 0.08, 0.86 + random() * 0.4];
    const lean = [x * 0.8, 0.9, z * 0.8, 0.9];
    const corner = (b, up) =>
      growth.corner(x + Math.cos(b) * size, y + up, z + Math.sin(b) * size, [tone, tone, tone], 1, lean);
    growth.triangle(corner(turn, 0.06), corner(turn - 2.1, -0.02), corner(turn - 4.2, 0.03));
  }
  return growth.geometry(true);
}

/** Creeping cranberry or bearberry: small leaves lying every way over each other in a low ragged heap, darker down between them. */
function berryGeometry() {
  const random = createRandom(7653);
  const growth = new Growth();
  const rings = [
    [0.4, 0.13, 5],
    [0.85, -0.05, 7],
  ];
  heap(growth, random, 0.16, rings, () => 0.7);
  const leaves = 40;
  for (let k = 0; k < leaves; k++) {
    const [a, r] = [k * 2.39996 + random() * 0.5, 0.98 * Math.sqrt((k + 0.5) / leaves)];
    const y = 0.02 + 0.19 * (1 - r * r * 0.9) + random() * 0.04;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const [turn, long, tone] = [
      a + (random() - 0.5) * 2,
      (0.19 + random() * 0.09) * (1 - 0.35 * r),
      0.84 + random() * 0.4,
    ];
    const [c, s] = [Math.cos(turn) * long, Math.sin(turn) * long];
    const lean = [x * 0.5 + (random() - 0.5) * 0.5, 1, z * 0.5 + (random() - 0.5) * 0.5, 0.9];
    const corner = (dx, up, dz, light) =>
      growth.corner(x + dx, y + up, z + dz, [tone * light, tone * light, tone * light], 1, lean);
    growth.triangle(
      corner(-c * 0.5 + s * 0.36, 0.01, -s * 0.5 - c * 0.36, 0.9),
      corner(-c * 0.5 - s * 0.36, 0, -s * 0.5 + c * 0.36, 0.9),
      corner(c * 0.8, 0.03 + random() * 0.05, s * 0.8, 1.1),
    );
  }
  return growth.geometry(true);
}

const WAYS = NORTHWOODS.ways.slice(1).map(way => way.path);
/** Whether a point is on one of the wheels' lines, or in the fence's posts, out of the land or on a stony bed. */
function bare(px, pz, between) {
  if (NORTHWOODS.outside(px, pz) > 1 || NORTHWOODS.road.isNear(px, pz, 4.4)) return true;
  for (const path of WAYS) {
    if (!path.isNear(px, pz, 1.35)) continue;
    // Grass has come up between the ruts.
    if (path.nearest(px, pz).distance > between) return true;
  }
  const river = NORTHWOODS_LIE.besideRiver(px, pz);
  return river.distance < NORTHWOODS_LIE.floorHalf(river.x) + 8 || NORTHWOODS_LIE.tailingsAt(px, pz) > 0.1;
}

/** Grows one kind of ground cover over the land: `plant(px, pz, random, color)` gives where one stands, or null, and paints it. */
function cover(kit, { near, each, geometry, material, scale, seed, plant }) {
  const { x, z, half } = NORTHWOODS;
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
    // As many as could stand in the squares that reach within sight.
    most: Math.round((Math.PI * (near + PATCH) ** 2 * each) / PATCH ** 2),
    scale,
    where: index => ({ ...middle(index), radius: PATCH * 0.71 }),
    grow(index) {
      const random = createRandom(seed + index);
      const at = middle(index);
      const matrices = [];
      const colors = [];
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

const DRY = new THREE.Color('#c0a860');
/** Moss in greens and yellow-green, and lichen as pale as bone. */
const MOSS = ['#6d8038', '#8c9a42', '#a3a84a'].map(tone => new THREE.Color(tone));
const LICHEN = ['#c9c8a8', '#b9bd9d'].map(tone => new THREE.Color(tone));
/** Bearberry in scarlet and wine, and cranberry, bronze and green. */
const BERRY = ['#bd4a31', '#a04338', '#b8702f', '#84803c'].map(tone => new THREE.Color(tone));
/** Wide enough apart to lie in drifts: how thick a kind of cover is at a point, from 0 between its drifts to 1 within them. */
const drift = (x, z, size, seed, from = 0.48) =>
  smoothstep(fractalNoise(x / size, z / size, 2, seed), from, from + 0.14);

function* tussocks(kit) {
  cover(kit, {
    ...TUFTS,
    geometry: tuftGeometry(),
    material: foliageMaterial('grass', TUFTS.near),
    scale: 1.9,
    seed: 7700,
    plant(px, pz, random, color) {
      const [chance, size, hue, turn] = [random(), random(), random(), random() * 6.3];
      const thick = drift(px, pz, 15, 7643, 0.42);
      const { lake, out } = NORTHWOODS_LIE.lakeAt(px, pz);
      // Sedge stands tall and thick along the lakes' shores and a little way out into them.
      const shore = lake ? smoothstep(out, -3.5, -1) * (1 - smoothstep(out, 4, 11)) : 0;
      if ((lake && out < 0 && shore === 0) || chance > Math.max(0.03 + thick * 0.92, shore)) return null;
      if (bare(px, pz, 0.36) || cleared(px, pz, -5)) return null;
      NORTHWOODS.color(px, pz, terrainHeight(px, pz), 1, color);
      color.lerp(DRY, 0.3 + hue * 0.4).multiplyScalar(1.02 + size * 0.2);
      const tall = (0.44 + size * 0.34) * (1 + shore * 0.9);
      return standing(px, pz, { scale: 0.95 + size * 0.5, tall, turn, sink: 0.03 });
    },
  });
  yield 'tussocks';
  /** Whether low things can grow at a point: not in a lake, on the ways or out on the stones. */
  const grows = (px, pz, between) => {
    const { lake, out } = NORTHWOODS_LIE.lakeAt(px, pz);
    return (!lake || out > 1.5) && !bare(px, pz, between);
  };
  cover(kit, {
    ...CUSHIONS,
    geometry: cushionGeometry(),
    material: foliageMaterial('grass', CUSHIONS.near),
    scale: 1.6,
    seed: 17700,
    plant(px, pz, random, color) {
      const [chance, size, hue, turn] = [random(), random(), random(), random() * 6.3];
      // Moss in the damp and under the trees, lichen where it is dry and open, each in drifts.
      const pale = smoothstep(fractalNoise(px / 30 + 3.3, pz / 30 + 6.6, 2, 7331), 0.5, 0.6);
      const thick = Math.max(drift(px, pz, 8, 7651, 0.5), spruces(px, pz) * 0.4);
      if (chance > 0.02 + thick * 0.75 || !grows(px, pz, 0)) return null;
      NORTHWOODS.color(px, pz, terrainHeight(px, pz), 1, color);
      const tones = chance * 7 < pale ? LICHEN : MOSS;
      color.lerp(tones[Math.floor(hue * tones.length)], 0.72);
      const wide = 0.2 + size * size * 0.5;
      return leaning(standing(px, pz, { scale: wide, tall: wide * (0.8 + hue * 0.4), turn, sink: 0.02 }), px, pz);
    },
  });
  cover(kit, {
    ...BERRIES,
    geometry: berryGeometry(),
    material: foliageMaterial('grass', BERRIES.near),
    scale: 1.8,
    seed: 27700,
    plant(px, pz, random, color) {
      const [chance, size, hue, turn] = [random(), random(), random(), random() * 6.3];
      // Where the ground is red with them (see color in northwoods.js), and in smaller drifts elsewhere.
      const red = smoothstep(fractalNoise(px / 21 + 8.1, pz / 21 + 0.9, 2, 7333), 0.47, 0.6);
      const thick = Math.max(red, drift(px, pz, 11, 7657, 0.54) * 0.8);
      if (chance > thick * 0.85 || !grows(px, pz, 0)) return null;
      NORTHWOODS.color(px, pz, terrainHeight(px, pz), 1, color);
      // One sort of them to a drift, for the most part.
      const sort = valueNoise(px / 7.5, pz / 7.5, 7659) * 3.2 + hue * 1.2 - 0.4;
      color.lerp(BERRY[Math.max(0, Math.min(3, Math.floor(sort)))], 0.78);
      const wide = 0.3 + size * 0.5;
      return leaning(standing(px, pz, { scale: wide, tall: wide * (0.9 + hue * 0.4), turn, sink: 0.01 }), px, pz);
    },
  });
  yield 'cushions';
}

const [flatUp, slope, upright] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
/** Tips what stands at (x, z) to lie along the ground there. */
function leaning(matrix, x, z) {
  const h = terrainHeight(x, z);
  slope.set(h - terrainHeight(x + 1, z), 1, h - terrainHeight(x, z + 1)).normalize();
  flatUp.setFromUnitVectors(upright, slope);
  const tip = new THREE.Matrix4().makeRotationFromQuaternion(flatUp);
  const [px, py, pz] = [matrix.elements[12], matrix.elements[13], matrix.elements[14]];
  return matrix.setPosition(0, 0, 0).premultiply(tip).setPosition(px, py, pz);
}

/** A stone worn round by ice or water, white for its tint to colour, lying low. */
function cobble() {
  const geometry = boulderGeometry(12, { detail: 0, moss: 0, root: 0.2 });
  const { color } = geometry.attributes;
  // What light and shade there is on it, without the colour of its stone.
  for (let i = 0; i < color.count; i++) {
    const light = (color.getX(i) / 0.43 + color.getY(i) / 0.39 + color.getZ(i) / 0.32) / 3;
    color.setXYZ(i, light, light, light);
  }
  return geometry.scale(1.2, 0.62, 1).translate(0, 0.2, 0);
}

/** Boulders the ice left standing on the tundra, and the river's stones. */
function* stones(kit) {
  const random = createRandom(7613);
  const { x, z, half } = NORTHWOODS;
  const pale = new THREE.Color('#ffffff');
  const items = [];
  const boulder = (px, pz, size, tall = size, sink = size * 0.28) =>
    items.push({
      matrix: standing(px, pz, { scale: size, tall, turn: random() * 6.3, tilt: (random() - 0.5) * 0.3, sink }),
      shape: Math.floor(random() * 3),
      color: pale.clone().multiplyScalar(1.05 + random() * 0.35),
    });
  for (let k = 0; k < 420; k++) {
    const [px, pz] = [x + (random() * 2 - 1) * half.x, z + (random() * 2 - 1) * half.z];
    const size = 0.5 + random() ** 3 * 2;
    if (random() > 0.16 + smoothstep(terrainHeight(px, pz), 88, 98)) continue;
    yield 'trees';
    if (NORTHWOODS.outside(px, pz) > -5 || NORTHWOODS.wayAt(px, pz, 4 + size) || cleared(px, pz, 2)) continue;
    const { lake, out } = NORTHWOODS_LIE.lakeAt(px, pz);
    const river = NORTHWOODS_LIE.besideRiver(px, pz);
    if ((lake && out < 3) || river.distance < NORTHWOODS_LIE.floorHalf(river.x) + 4) continue;
    boulder(px, pz, size);
    kit.obstacles.push({ x: px, z: pz, radius: size * 0.95 });
  }
  yield 'boulders';
  yield* kit.scatter.addSlices({
    geometry: [3, 5, 8].map(seed => boulderGeometry(seed, { detail: 1, moss: 0.3 })),
    far: boulderGeometry(3, { detail: 0, moss: 0.3 }),
    near: 90,
    material: rockMaterial,
    items,
  });
  yield 'boulders';

  // The river's stones: washed grey, thickest at the edges of its beds.
  const washed = [];
  for (let k = 0; k < 11000; k++) {
    if (k % 250 === 249) yield 'stones';
    const px = 452 + random() * 690;
    const river = NORTHWOODS_LIE.riverAt(px, NORTHWOODS_LIE.valley.samples.find(p => p.x < px).z);
    const half2 = NORTHWOODS_LIE.floorHalf(px);
    const middle = NORTHWOODS_LIE.valley.offset(river.s, (random() * 2 - 1) * (half2 + 2));
    const { within, level, wide } = NORTHWOODS_LIE.riverAt(middle.x, middle.z);
    const size = 0.12 + random() ** 4 * 0.75 * (1.3 - wide * 0.7);
    if (random() > 0.25 + 0.75 * Math.exp(-Math.abs(within) * 3)) continue;
    if (NORTHWOODS.outside(middle.x, middle.z) > -1 || (size > 0.24 && NORTHWOODS.wayAt(middle.x, middle.z, 3.4)))
      continue;
    if (terrainHeight(middle.x, middle.z) < level - 0.7) continue;
    // None where the bears are.
    if (Math.hypot(middle.x - BEAR.x - 1, middle.z - BEAR.z - 4) < 8) continue;
    washed.push({
      matrix: standing(middle.x, middle.z, { scale: size, tall: size * 0.8, turn: random() * 6.3, sink: size * 0.1 }),
      color: new THREE.Color().setHSL(0.09 + random() * 0.5, 0.05, 0.36 + random() * 0.26),
    });
  }
  // And along the brook, where they line both its sides.
  const { path } = NORTHWOODS_LIE.brook;
  for (let k = 0; k < 170; k++) {
    const p = path.offset(random() * path.length, (random() < 0.5 ? -1 : 1) * (1.7 + random() * 2));
    const size = 0.14 + random() ** 2 * 0.42;
    washed.push({
      matrix: standing(p.x, p.z, { scale: size, tall: size * 0.8, turn: random() * 6.3, sink: size * 0.1 }),
      color: new THREE.Color().setHSL(0.09 + random() * 0.5, 0.05, 0.36 + random() * 0.26),
    });
  }
  yield 'stones';
  // And stones here and there over the land, bedded in the turf up to their shoulders, a few together.
  for (let k = 0; k < 5200; k++) {
    if (k % 250 === 249) yield 'stones';
    const [px, pz] = [x + (random() * 2 - 1) * half.x, z + (random() * 2 - 1) * half.z];
    const [chance, size] = [random(), 0.12 + random() ** 3 * 0.42];
    if (chance > 0.04 + drift(px, pz, 13, 7661, 0.5) * 0.7 || bare(px, pz, 0) || cleared(px, pz)) continue;
    const { lake, out } = NORTHWOODS_LIE.lakeAt(px, pz);
    if ((lake && out < 1) || NORTHWOODS.wayAt(px, pz, 1.2)) continue;
    washed.push({
      matrix: standing(px, pz, { scale: size, tall: size * 0.9, turn: random() * 6.3, sink: size * 0.22 }),
      color: new THREE.Color().setHSL(0.09 + random() * 0.06, 0.07, 0.42 + random() * 0.2),
    });
  }
  yield 'stones';
  yield* kit.scatter.addSlices({
    geometry: cobble(),
    near: 95,
    shadows: false,
    material: rockMaterial,
    items: washed,
  });
  yield 'stones';
}
