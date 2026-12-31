// What grows in the canyonlands, and the loose stone between it: junipers on the rim, on the bare benches and at the
// feet of the walls, gold cottonwoods along the wash, where there is water under the sand, sage and dry grass in
// drifts, prickly pear and barrel cactus, and blocks fallen from the walls lying where they rolled to.
import * as THREE from 'three';
import { createRandom, fractalNoise, smoothstep } from '../../core/math.js';
import { CANYONLANDS, CANYONLANDS_LIE } from '../canyonlands.js';
import { barrelCactusGeometry, dryBushGeometry, pricklyPearGeometry } from '../desertplants.js';
import { foliageMaterial } from '../detail.js';
import { boulderGeometry, rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { shadowCaster } from '../trees.js';
import {
  COTTONWOOD_TINTS,
  JUNIPER_KINDS,
  JUNIPER_TINTS,
  bunchGrassGeometry,
  cottonwoodSlices,
  juniperSlices,
} from './canyonlands-plants.js';
import { gathered } from './canyonlands-laid.js';
import { wallLine } from './canyonlands-rock.js';

const { middle, wash, washHalf, edges, buttes, onBenches, floor, bowl } = CANYONLANDS_LIE;

/** Kept clear, for what stands there and to be seen: [x, z, radius] from the land's middle. */
const CLEARINGS = [
  // The view from the rim, the arch, and the ground before it.
  [-50, -300, 9],
  [-330, 284, 24],
  [-300, 272, 12],
  // The fin, the bridge, the balanced rock, the sitting stones.
  [285, -6, 12],
  [170, 57, 15],
  [22, -194, 9],
  [88, 288, 26],
  // The painted wall, the bones, the footprints, the stone trees.
  [306, 212, 17],
  [84, -60, 11],
  [57, -75, 11],
  [210, 254, 17],
  // The cabin with its wind pump, the old pickup, and where the balloon stands.
  [-28, 206, 19],
  [304, -92, 7],
  [78, 182, 26],
  // The round bowl.
  [bowl[0], bowl[1], bowl[2] + 8],
];
const cleared = (x, z, more = 0) => CLEARINGS.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < (r + more) ** 2);

const dummy = new THREE.Object3D();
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
/** How far a point [x, z] in the world is from the wash's bed: negative in it. */
function offBed(x, z) {
  const { s, distance } = wash.path.nearest(x, z);
  return distance - washHalf(s);
}
const tints = names => names.map(tone => new THREE.Color(tone));
const [GREENS, GOLDS] = [tints(JUNIPER_TINTS), tints(COTTONWOOD_TINTS)];
const pick = (list, random) => list[Math.floor(random() * list.length)];

// --- Junipers ----------------------------------------------------------------------------------------

/** Set by hand, for the pictures they stand in: which kind, [x, z], its turn and its size. */
const JUNIPERS = [
  // Either side of the road where it comes out on the rim, and by the view.
  ['halfdead', -96, -318, 0.6, 1.25],
  ['bushy', -57, -323, 2.2, 1.05],
  ['leaning', -101, -352, 3.6, 1.2],
  ['leaning', 12, -301, 4.4, 1.1],
  // On the treads under the view.
  ['leaning', -92, -291, 2.9, 0.75],
  ['bushy', -74, -274, 1.2, 0.7],
  ['halfdead', -38, -266, 5.1, 0.85],
  ['bushy', -22, -272, 3.3, 0.55],
  ['leaning', 6, -262, 0.7, 0.7],
  ['bushy', 28, -268, 4.1, 0.8],
  // One at the end of some of the ledges out on the floor.
  ['leaning', 239, 54, 5.2, 0.95],
  ['bushy', 145, 187, 2.6, 0.8],
  ['halfdead', -26, -49, 0.3, 1],
  ['leaning', -184, 161, 3.9, 0.9],
  ['bushy', 140, 47, 1.7, 0.7],
  // The one under the great arch, and one alone on the hard trail's highest swell.
  ['halfdead', -345, 306, 1.1, 1.15],
  ['leaning', -378, 160, 0.4, 1.2],
  // By the camp, for its shade.
  ['bushy', -207, 84, 0.9, 1.2],
];

/** How many junipers there are at a place, from none, 0, to a stand of them, 1. */
function junipers(x, z, h) {
  const [lx, lz] = [x - middle.x, z - middle.z];
  const stand = smoothstep(fractalNoise(x / 46 + 4.7, z / 46 + 2.1, 2, 7681), 0.44, 0.62);
  if (h > floor + 38) return 0.1 + stand * 0.62;
  const bare = onBenches(lx, lz);
  if (bare > 0.3) return 0.03 + stand * 0.34;
  return 0.012 + stand * 0.06;
}

function* junipersIn(kit) {
  const random = createRandom(7683);
  const { x, z, half } = CANYONLANDS;
  const beyond = 150;
  const items = [];
  const add = (kind, px, pz, turn, size) => {
    items.push({
      shape: JUNIPER_KINDS.indexOf(kind),
      matrix: standing(px, pz, { scale: size, tall: size * (0.9 + random() * 0.2), turn, sink: 0.12 }),
      color: pick(GREENS, random)
        .clone()
        .multiplyScalar(0.92 + random() * 0.3),
    });
    kit.obstacles.push({ x: px, z: pz, radius: 0.5 * size });
  };
  for (const [kind, lx, lz, turn, size] of JUNIPERS) add(kind, lx + x, lz + z, turn, size);
  // Those at either end of the pocket of sand on the hard trail are what a car is winched to.
  for (const [k, { x: ax, z: az }] of CANYONLANDS.anchors.entries())
    add(k ? 'leaning' : 'halfdead', ax, az, k * 2.4 + 0.7, 1.15);
  yield 'junipers';
  const count = Math.round((4 * (half.x + beyond) * (half.z + beyond)) / 150);
  for (let k = 0; k < count; k++) {
    if (k % 150 === 149) yield 'junipers';
    const [px, pz] = [x + (random() * 2 - 1) * (half.x + beyond), z + (random() * 2 - 1) * (half.z + beyond)];
    const [chance, size, turn, sort] = [random(), random(), random() * 6.3, random()];
    const out = CANYONLANDS.outside(px, pz);
    if (out > beyond || (out > -2.5 && out < 3)) continue;
    const h = terrainHeight(px, pz);
    if (chance > junipers(px, pz, h) || cleared(px - x, pz - z, 2)) continue;
    if (CANYONLANDS.wayAt(px, pz, 4) || CANYONLANDS.road.isNear(px, pz, 9)) continue;
    if (CANYONLANDS.offCamp(px, pz) < 4 || offBed(px, pz) < 4 || steepAt(px, pz) > 0.42) continue;
    if (gathered(px - x, pz - z)) continue;
    if (items.some(({ matrix: { elements } }) => Math.hypot(elements[12] - px, elements[14] - pz) < 4.2)) continue;
    const kind = JUNIPER_KINDS[sort < 0.34 ? 0 : sort < 0.8 ? 1 : 2];
    add(kind, px, pz, turn, 0.62 + size * 0.62);
  }
  const near = [];
  for (const kind of JUNIPER_KINDS) near.push(yield* juniperSlices(kind));
  const mid = yield* juniperSlices('bushy', 'mid');
  const far = yield* juniperSlices('bushy', 'far');
  const furthest = yield* juniperSlices('bushy', 'furthest');
  yield* kit.scatter.addSlices({
    items,
    geometry: near,
    mid,
    midway: 180,
    far,
    furthest,
    shadow: shadowCaster(far, 1.2, 0.24),
    near: 88,
    material: foliageMaterial('boughs'),
  });
  yield 'junipers';
}

// --- Cottonwoods -------------------------------------------------------------------------------------

/** In groups along the banks of the wash: how far along it, how far out from its bed (to the right of the way the water runs, or to the left), and how large. */
const COTTONWOODS = [
  [207, 6, 0.9],
  [199, -6, 1.05],
  [206, -9, 0.75],
  [262, -5, 1],
  [271, -8, 0.8],
  [279, -4.5, 0.6],
  [330, 6, 1.1],
  [341, 9, 0.85],
  [392, -6, 0.95],
  [401, -5, 1.15],
  [413, -9, 0.8],
  [416, 6, 0.7],
  [474, 7, 1],
  [486, 6, 0.7],
  [540, -7, 1.05],
  [550, -5, 0.8],
  [618, 7, 1.1],
  [628, 10, 0.8],
  [704, -7, 0.95],
  [716, -9, 1.1],
  [770, 7, 0.85],
];
function* cottonwoodsIn(kit) {
  const random = createRandom(7687);
  const items = [];
  const add = (px, pz, size) => {
    items.push({
      matrix: standing(px, pz, { scale: size, tall: size * (0.95 + random() * 0.15), turn: random() * 6.3, sink: 0.2 }),
      color: pick(GOLDS, random)
        .clone()
        .multiplyScalar(0.92 + random() * 0.2),
    });
    kit.obstacles.push({ x: px, z: pz, radius: 0.75 * size });
  };
  for (const [s, side, size] of COTTONWOODS) {
    const p = wash.path.offset(s, side + Math.sign(side) * washHalf(s));
    if (CANYONLANDS.wayAt(p.x, p.z, 4.5) || CANYONLANDS.outside(p.x, p.z) > -3) continue;
    add(p.x, p.z, size);
  }
  // One in the bowl at the end of the slot, where nobody would look for it.
  add(middle.x + bowl[0] - 9.5, middle.z + bowl[1] + 5, 0.85);
  yield 'cottonwoods';
  const geometry = yield* cottonwoodSlices();
  const mid = yield* cottonwoodSlices('mid');
  const far = yield* cottonwoodSlices('far');
  yield* kit.scatter.addSlices({
    items,
    geometry,
    mid,
    midway: 210,
    far,
    shadow: shadowCaster(far, 4, 0.5),
    near: 100,
    material: foliageMaterial('boughs'),
  });
  yield 'cottonwoods';
}

// --- Low things ----------------------------------------------------------------------------------------

/** How thick the sage stands: in drifts, and thickest on the banks of the wash. */
function sage(x, z) {
  const bank = offBed(x, z);
  if (bank < 1.5) return 0;
  const about = gathered(x - middle.x, z - middle.z);
  if (about < 0) return 0;
  return Math.max(
    about * 1.15,
    smoothstep(fractalNoise(x / 60 + 3.1, z / 60 + 7.7, 2, 7661), 0.42, 0.66),
    0.75 * (1 - smoothstep(bank, 6, 22)),
  );
}

const PATCH = 22;
const GRASS = { near: 58, each: 120 };
const STRAW = new THREE.Color('#dcbf7e');
function* grassSlices(kit) {
  const { x, z, half } = CANYONLANDS;
  const [columns, rows] = [Math.ceil((2 * half.x) / PATCH), Math.ceil((2 * half.z) / PATCH)];
  const at = index => ({
    x: x - half.x + ((index % columns) + 0.5) * PATCH,
    z: z - half.z + (Math.floor(index / columns) + 0.5) * PATCH,
  });
  const color = new THREE.Color();
  kit.scatter.addPatches({
    geometry: bunchGrassGeometry(),
    material: foliageMaterial('grass', GRASS.near),
    near: GRASS.near,
    count: columns * rows,
    most: Math.round((Math.PI * (GRASS.near + PATCH) ** 2 * GRASS.each) / PATCH ** 2),
    scale: 1.7,
    where: index => ({ ...at(index), radius: PATCH * 0.71 }),
    grow(index) {
      const random = createRandom(77000 + index);
      const own = at(index);
      const [matrices, colors] = [[], []];
      for (let k = 0; k < GRASS.each; k++) {
        const [px, pz] = [own.x + (random() - 0.5) * PATCH, own.z + (random() - 0.5) * PATCH];
        const [chance, size, hue, turn] = [random(), random(), random(), random() * 6.3];
        const about = gathered(px - middle.x, pz - middle.z);
        if (about < 0) continue;
        const thick = Math.max(about, smoothstep(fractalNoise(px / 24 + 2.9, pz / 24 + 8.4, 2, 7691), 0.44, 0.62));
        if (chance > 0.05 + thick * 0.8 || offBed(px, pz) < 0.5) continue;
        if (onBenches(px - middle.x, pz - middle.z) > 0.4 && thick < 0.9) continue;
        if (CANYONLANDS.wayAt(px, pz, 0.4) || CANYONLANDS.outside(px, pz) > 6 || steepAt(px, pz) > 0.55) continue;
        CANYONLANDS.color(px, pz, terrainHeight(px, pz), 1, color);
        color.lerp(STRAW, 0.45 + hue * 0.4).multiplyScalar(1 + size * 0.22);
        const wide = 0.75 + size * 0.55;
        matrices.push(...standing(px, pz, { scale: wide, tall: wide * (0.55 + hue * 0.5), turn, sink: 0.03 }).elements);
        colors.push(color.r, color.g, color.b);
      }
      return { matrices: Float32Array.from(matrices), colors: Float32Array.from(colors) };
    },
  });
  yield 'grass';
}

function* lowSlices(kit) {
  const dry = (x, z) =>
    offBed(x, z) > 2 && !cleared(x - middle.x, z - middle.z) && gathered(x - middle.x, z - middle.z) >= 0;
  yield* kit.strewSlices({
    every: 74,
    geometry: dryBushGeometry(),
    far: dryBushGeometry('far'),
    near: 48,
    range: 300,
    shadows: false,
    material: foliageMaterial('boughs'),
    clear: 1.6,
    inside: 1,
    keeps: (x, z, random) => random() < sage(x, z) * 0.85 && !cleared(x - middle.x, z - middle.z, -4),
    scale: random => 0.6 + random() * 0.85,
    color: (x, z, random) => new THREE.Color().setHSL(0.17 + random() * 0.07, 0.17, 0.52 + random() * 0.14),
  });
  yield 'sage';
  yield* kit.strewSlices({
    every: 1500,
    geometry: barrelCactusGeometry(),
    far: barrelCactusGeometry('far'),
    near: 45,
    range: 200,
    material: foliageMaterial('boughs'),
    clear: 1.5,
    keeps: dry,
    scale: random => 0.7 + random() * 0.7,
  });
  yield 'cactus';
  yield* kit.strewSlices({
    every: 1700,
    geometry: pricklyPearGeometry(),
    far: pricklyPearGeometry('far'),
    near: 45,
    range: 230,
    material: foliageMaterial('boughs'),
    clear: 2.2,
    keeps: (x, z, random) => dry(x, z) && fractalNoise(x / 50 + 5.5, z / 50 + 1.4, 2, 7693) > 0.42 + random() * 0.2,
    scale: random => 0.45 + random() * 0.45,
  });
  yield 'pears';
}

// --- Loose stone ---------------------------------------------------------------------------------------

/** What has fallen from the walls, near their feet and further out the larger it is, and a few on the rim. */
function* blockSlices(kit) {
  const random = createRandom(7697);
  const items = [];
  const reds = tints(['#c4694a', '#b85f42', '#d08258', '#a9543c']);
  const add = (px, pz, size) => {
    if (CANYONLANDS.outside(px, pz) > -2 || CANYONLANDS.wayAt(px, pz, 2 + size * 1.3)) return;
    if (offBed(px, pz) < 2 + size || cleared(px - middle.x, pz - middle.z, size) || steepAt(px, pz) > 0.8) return;
    if (CANYONLANDS.offCamp(px, pz) < 4 || gathered(px - middle.x, pz - middle.z) < 0) return;
    items.push({
      matrix: standing(px, pz, {
        scale: size,
        tall: size * (0.75 + random() * 0.5),
        turn: random() * 6.3,
        tilt: (random() - 0.5) * 0.35,
        sink: size * 0.3,
      }),
      shape: Math.floor(random() * 3),
      color: pick(reds, random)
        .clone()
        .multiplyScalar(1.35 + random() * 0.5),
    });
    if (size > 0.45) kit.obstacles.push({ x: px, z: pz, radius: size * 0.9 });
  };
  const walls = [
    ...['west', 'rim', 'east', 'south'].map(name => wallLine(edges[name])),
    ...buttes.map(({ line }) => wallLine(line, true)),
  ];
  const { x, z, half } = CANYONLANDS;
  const shapes = [];
  for (const seed of [7669, 7673, 7677]) {
    shapes.push(boulderGeometry(seed, { moss: 0, root: 0.3 }));
    yield 'blocks';
  }
  for (const wall of walls) {
    for (let s = 4; s < wall.length; s += 2.6) {
      const [wx, wz, ox, oz] = wall.at(s);
      const size = 0.28 + random() ** 3 * 2.3;
      const out = 9 + random() ** 2 * 22 + size * 2;
      // They lie in heaps, where a piece of the wall came down, and few between.
      if (random() > 0.12 + smoothstep(fractalNoise(wx / 21, wz / 21, 2, 7699), 0.45, 0.62) * 0.8) continue;
      add(wx + ox * out + middle.x, wz + oz * out + middle.z, size);
    }
    yield 'blocks';
  }
  for (let k = 0; k < 420; k++) {
    const [px, pz] = [x + (random() * 2 - 1) * half.x, z + (random() * 2 - 1) * half.z];
    if (fractalNoise(px / 60 + 6.4, pz / 60 + 1.8, 2, 7671) > 0.4 + random() * 0.24)
      add(px, pz, 0.22 + random() ** 4 * 1.2);
    if (k % 100 === 99) yield 'blocks';
  }
  yield* kit.scatter.addSlices({
    items,
    geometry: shapes,
    far: boulderGeometry(7669, { detail: 0, moss: 0, root: 0.3 }),
    near: 100,
    range: 460,
    material: rockMaterial,
  });
  yield 'blocks';
}

export function* growthSlices(kit) {
  yield* junipersIn(kit);
  yield* cottonwoodsIn(kit);
  yield* lowSlices(kit);
  yield* grassSlices(kit);
  yield* blockSlices(kit);
}
