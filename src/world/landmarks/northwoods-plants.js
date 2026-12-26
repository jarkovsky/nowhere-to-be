// What grows in the northwoods and lies about on its ground: slender spruces, thick in the north-east
// and thin on the open tundra, and up the fells past the fence too; groves of gold birches; dwarf birch
// turned red and willow turned ochre, in drifts where the ground is coloured by them; straw-coloured
// tussocks close to the camera; boulders the ice left, and stones and driftwood on the river's bars.
import * as THREE from 'three';
import { createRandom, fractalNoise, smoothstep, valueNoise } from '../../core/math.js';
import { PartsBuilder, tintable } from '../build.js';
import { foliageMaterial, wetsWithGround } from '../detail.js';
import { NORTHWOODS, NORTHWOODS_LIE, birches, spruces } from '../northwoods.js';
import { boulderGeometry } from '../rocks.js';
import { birchGeometry, pineGeometry } from '../scenery.js';
import { terrainHeight } from '../terrain.js';
import { BEAR } from './northwoods-animals.js';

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
  kit.scatter.add({ ...look, items });
  yield 'trees';
}

/** The three shapes of a tree by how far off it is, the plainer one casting its shadow too. */
function shapes(make) {
  const far = make('far');
  return { geometry: make('near'), far, furthest: make('furthest'), shadow: far };
}

export function* plantSlices(kit) {
  yield* trees(kit, {
    ...shapes(pineGeometry),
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
    ...shapes(birchGeometry),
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
    const scale = 0.5 + size * 0.75;
    const color = new THREE.Color();
    if (hue < 0.62) color.setHSL(0.012 + hue * 0.055, 0.52, 0.17 + size * 0.06);
    else color.setHSL(0.085 + (hue - 0.62) * 0.1, 0.48, 0.32 + size * 0.06);
    items.push({ matrix: standing(px, pz, { scale, tall: scale * 0.85, turn: hue * 40, sink: 0.12 }), color });
    if (k % 700 === 699) yield 'shrubs';
  }
  kit.scatter.add({
    geometry: shrubGeometry(),
    near: 78,
    far: squat(),
    range: 190,
    shadows: false,
    cell: 60,
    material: foliageMaterial('crowns'),
    items,
  });
  yield 'shrubs';
}

/** A dwarf birch: a low mound of small clumps of leaves grown into each other, a few twigs standing out of it. */
function shrubGeometry() {
  const random = createRandom(7621);
  const parts = new PartsBuilder();
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4;
    const out = k ? 0.42 + random() * 0.34 : 0;
    const size = k ? 0.3 + random() * 0.14 : 0.52;
    const tone = 0.74 + random() * 0.3;
    parts.add(new THREE.IcosahedronGeometry(size, 0), new THREE.Color(tone, tone, tone), {
      x: Math.cos(a) * out * 1.15,
      y: (k ? 0.16 : 0.34) + random() * 0.12,
      z: Math.sin(a) * out,
      sy: 0.8,
      ry: random() * 3,
      rx: random(),
    });
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + 0.7;
    parts.add(new THREE.ConeGeometry(0.03, 0.4, 3), '#9a9a9a', {
      x: Math.cos(a) * 0.36,
      y: 0.66,
      z: Math.sin(a) * 0.32,
      rx: Math.sin(a) * 0.5,
      rz: -Math.cos(a) * 0.5,
    });
  }
  return tintable(parts.dropBuried().geometry());
}

/** A shrub from further off: one low clump. */
function squat() {
  const geometry = new THREE.OctahedronGeometry(1, 0);
  geometry.deleteAttribute('uv');
  geometry.scale(1.2, 0.8, 0.95).translate(0, 0.35, 0);
  geometry.setAttribute(
    'color',
    new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(0.82), 3),
  );
  const { position, normal } = geometry.attributes;
  const up = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    up.set(position.getX(i), position.getY(i) + 0.2, position.getZ(i)).normalize();
    normal.setXYZ(i, up.x, up.y, up.z);
  }
  return tintable(geometry);
}

/**
 * What covers the ground close to the camera is grown a square at a time as it comes near: this is the
 * side of the squares, and how far off each kind shows and how many of it are tried in a square.
 */
const PATCH = 22;
const TUFTS = { near: 56, each: 170 };
const MATS = { near: 52, each: 190 };

/** A tuft of dry grass: narrow blades leaning out every way, each seen from both sides. */
function tuftGeometry() {
  const random = createRandom(7639);
  const positions = [];
  const normals = [];
  const colors = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + random() * 0.6;
    const [out, tall, wide] = [0.1 + random() * 0.26, 0.55 + random() * 0.5, 0.022 + random() * 0.012];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [fx, fz] = [c * 0.05, s * 0.05];
    const corners = [
      [fx - s * wide, 0, fz + c * wide],
      [fx + s * wide, 0, fz - c * wide],
      [c * out, tall, s * out],
    ];
    for (const order of [
      [0, 1, 2],
      [1, 0, 2],
    ])
      for (const i of order) {
        positions.push(...corners[i]);
        normals.push(c * 0.3, 0.95, s * 0.3);
        const tone = i === 2 ? 1.12 : 0.7;
        colors.push(tone, tone, tone);
      }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return tintable(geometry);
}

/** A mat of low growth: bearberry, moss or lichen, a hand high in the middle and ragged round its edge. */
function matGeometry() {
  const random = createRandom(7649);
  const n = 8;
  const ring = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    const r = 0.7 + random() * 0.45;
    return [Math.cos(a) * r, -0.03, Math.sin(a) * r];
  });
  const positions = [];
  const colors = [];
  for (let k = 0; k < n; k++) {
    positions.push(0.05, 0.09, 0, ...ring[(k + 1) % n], ...ring[k]);
    const tone = 0.93 + random() * 0.14;
    for (let i = 0; i < 9; i++) colors.push(tone);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      positions.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return tintable(geometry);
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

const DRY = new THREE.Color('#b3a26c');
const MAT_TONES = ['#7c3b30', '#8f4a34', '#5b6b3d', '#6b7848', '#a9ad97', '#b7b8a3', '#7a6238'].map(
  tone => new THREE.Color(tone),
);

function* tussocks(kit) {
  cover(kit, {
    ...TUFTS,
    geometry: tuftGeometry(),
    material: foliageMaterial('grass', TUFTS.near),
    scale: 1.9,
    seed: 7700,
    plant(px, pz, random, color) {
      const [chance, size, hue, turn] = [random(), random(), random(), random() * 6.3];
      const thick = smoothstep(valueNoise(px / 9, pz / 9, 7643), 0.3, 0.7);
      const { lake, out } = NORTHWOODS_LIE.lakeAt(px, pz);
      // Sedge stands tall and thick along the lakes' shores and a little way out into them.
      const shore = lake ? smoothstep(out, -3.5, -1) * (1 - smoothstep(out, 4, 11)) : 0;
      if ((lake && out < 0 && shore === 0) || chance > Math.max(0.12 + thick * 0.88, shore)) return null;
      if (bare(px, pz, 0.36) || cleared(px, pz, -5)) return null;
      NORTHWOODS.color(px, pz, terrainHeight(px, pz), 1, color);
      color.lerp(DRY, 0.42 + hue * 0.4).multiplyScalar(0.95 + size * 0.2);
      const tall = (0.42 + size * 0.36) * (1 + shore * 0.9);
      return standing(px, pz, { scale: 0.95 + size * 0.5, tall, turn, sink: 0.03 });
    },
  });
  yield 'tussocks';
  cover(kit, {
    ...MATS,
    geometry: matGeometry(),
    material: foliageMaterial('grass', MATS.near),
    scale: 1.6,
    seed: 17700,
    plant(px, pz, random, color) {
      const [chance, size, hue, turn] = [random(), random(), random(), random() * 6.3];
      const kind = fractalNoise(px / 13 + 3.7, pz / 13 + 8.2, 2, 7651);
      const { lake, out } = NORTHWOODS_LIE.lakeAt(px, pz);
      if ((lake && out < 1.5) || chance > 0.9 - spruces(px, pz) * 0.3 || bare(px, pz, 0.2)) return null;
      // Berries in one place, moss in another and lichen in a third, with a few of each strayed among the rest.
      const tone =
        hue < 0.16
          ? Math.floor(hue * 43)
          : kind < 0.45
            ? 2 + (hue > 0.6)
            : kind > 0.56
              ? hue > 0.55
                ? 1
                : 0
              : 4 + (hue > 0.6) + (hue > 0.88 ? 1 : 0);
      NORTHWOODS.color(px, pz, terrainHeight(px, pz), 1, color);
      color.lerp(MAT_TONES[Math.min(6, tone)], 0.5);
      const wide = 0.18 + size * size * 0.42;
      const matrix = standing(px, pz, { scale: wide, tall: 0.75 + size * 0.5, turn, sink: 0 });
      return leaning(matrix, px, pz);
    },
  });
  yield 'mats';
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

/** Stone in flat facets, wet with the ground. */
const craggy = wetsWithGround(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, name: 'crags' }), {
  darken: 0.3,
  gloss: 0.2,
});

/** A stone the river has rounded, white for its tint to colour. */
function cobble() {
  const parts = new PartsBuilder();
  return parts.add(new THREE.IcosahedronGeometry(1, 0), '#ffffff', { y: 0.3, sy: 0.55, sx: 1.25 }).geometry();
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
    if (NORTHWOODS.outside(px, pz) > -5 || NORTHWOODS.wayAt(px, pz, 4 + size) || cleared(px, pz, 2)) continue;
    const { lake, out } = NORTHWOODS_LIE.lakeAt(px, pz);
    const river = NORTHWOODS_LIE.besideRiver(px, pz);
    if ((lake && out < 3) || river.distance < NORTHWOODS_LIE.floorHalf(river.x) + 4) continue;
    boulder(px, pz, size);
    kit.obstacles.push({ x: px, z: pz, radius: size * 0.95 });
  }
  yield 'boulders';
  kit.scatter.add({
    geometry: [3, 5, 8].map(seed => boulderGeometry(seed, { detail: 1, moss: 0.3 })),
    far: boulderGeometry(3, { detail: 0, moss: 0.3 }),
    near: 90,
    material: craggy,
    items,
  });
  yield 'boulders';

  // The river's stones: washed grey, thickest at the edges of its beds.
  const washed = [];
  for (let k = 0; k < 11000; k++) {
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
    if (k % 80 === 79) yield 'stones';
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
  kit.scatter.add({
    geometry: cobble(),
    near: 95,
    shadows: false,
    material: craggy,
    items: washed,
  });
  yield 'stones';
}
