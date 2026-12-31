// Where everything in the swamp grows: the cypresses standing in the water, the palms and palmettos on
// the dry hammocks, the mangroves in their keys, the woods that close the far shores, and the sedge,
// reeds and lilies. What each looks like is in swampshapes.js. Those that stand in water have a plainer
// shape for their image in it (see swampwater.js).
import * as THREE from 'three';
import { createRandom, fractalNoise, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { mostWithin } from '../scatter.js';
import { terrainHeight } from '../terrain.js';
import { growsTall } from '../trample.js';
import { HAMMOCKS, LAGOON, SLOUGHS, SPRING, STRAND, SWAMP, WATER, outOf } from '../swamp.js';
import { leafMaterials, shadeOf, tintOf } from './rainforest-plants.js';
import {
  cypressGeometry,
  driftGeometry,
  kneesGeometry,
  liliesGeometry,
  mangroveGeometry,
  myrtleGeometry,
  oakGeometry,
  palmGeometry,
  palmettoGeometry,
  plainCypressGeometry,
  plainMangroveGeometry,
  plainMyrtleGeometry,
  plainOakGeometry,
  plainPalmGeometry,
  plainPalmettoGeometry,
  reedGeometry,
  sedgeGeometry,
  snagGeometry,
  understoreyGeometry,
  woodsGeometry,
} from './swampshapes.js';
import { forMirror, mirroredPlants } from './swampwater.js';

export { BARK, MOSS, addLimb, addMoss, addSpray, trunkGeometry } from './swampshapes.js';

const FORD = SWAMP.ways.find(way => way.id === 'swamp-ford').path;
/** How high the ground stands over the water. */
export const overWater = (x, z) => terrainHeight(x, z) - WATER;

/** The finest of what grows on the ground is drawn only this near the camera. */
const FLOOR_RANGE = 40;
/** The wide drifts of sedge are drawn this far, and the reeds; the ground under them is their colour, so further off they go on into that. */
const DRIFT_RANGE = 110;

// --- Where it all stands ------------------------------------------------------------------------

/** The stands of cypress: each an oval, thick in the middle and thinning out at its edge. */
const DOMES = [
  { x: 664, z: 2440, rx: 50, rz: 56 },
  { x: 606, z: 2322, rx: 52, rz: 26 },
  { x: 938, z: 2696, rx: 46, rz: 30 },
  { x: 1124, z: 2520, rx: 30, rz: 62 },
  { x: 792, z: 2700, rx: 34, rz: 36 },
  { x: 560, z: 2828, rx: 44, rz: 26 },
  { x: 984, z: 2292, rx: 44, rz: 26 },
  { x: 852, z: 2852, rx: 44, rz: 22 },
  { ...STRAND, rx: 26, rz: 50 },
];

/** Where the mangroves stand, in keys of a few together: round the lagoon, and out in the open water by the way in. */
const KEYS = [
  [834, 2462, 4],
  [806, 2520, 3],
  [822, 2630, 5],
  [948, 2424, 4],
  [1004, 2470, 5],
  [1008, 2616, 4],
  [968, 2654, 5],
  [742, 2292, 5],
  [690, 2286, 4],
  [862, 2378, 4],
  [778, 2384, 3],
  [1130, 2420, 4],
  [470, 2508, 4],
  [604, 2512, 3],
  [760, 2822, 4],
];

/** The live oaks, [x, z, scale, turn]. */
const MOUND_OAKS = [
  [466, 2622, 1.15, 0.4],
  [470, 2560, 0.9, 2],
  [1094, 2700, 1.05, 1],
  [1070, 2762, 1.1, 3.4],
  [1104, 2778, 0.9, 5],
  [512, 2372, 1, 2.6],
  [642, 2826, 1, 0.9],
  [905, 2270, 0.95, 4],
];

/** Places kept open, `r` metres round each: what stands there itself, and the water in front of it. */
export const OPEN = [
  { x: SPRING.x, z: SPRING.z, r: 30 },
  // The view over the water from the road in, which grass on its banks does not hide.
  { x: 800, z: 2262, r: 34, grassy: true },
  { x: 1010, z: 2546, r: 30 },
  { x: 710, z: 2547, r: 14 },
  { x: 722, z: 2434, r: 11 },
  { x: 958, z: 2798, r: 11 },
];
/** Keeps the grass and the bushes `r` metres off (x, z), for what is to be seen there. To be called before anything grows. */
export function keepOpen(x, z, r) {
  if (!OPEN.some(spot => spot.x === x && spot.z === z)) OPEN.push({ x, z, r });
}
const open = (x, z, room = 0) => OPEN.some(spot => Math.hypot(x - spot.x, z - spot.z) < spot.r + room);
/** Where not even sedge grows. */
const bare = (x, z) => OPEN.some(spot => !spot.grassy && Math.hypot(x - spot.x, z - spot.z) < spot.r - 5);

/** The side of the squares that each kind is sorted into: small enough for the haze to hide the far ones. */
const CELL = 150;

/** Between solid things there is either no way through or one wide enough for any car. */
const GAP = 5.8;

const dummy = new THREE.Object3D();

/**
 * Tries `tries` places in the oval, or in all of the land, for one kind of plant, and gives back the
 * ones that `fits(x, z, over, random)` lets stand there (a chance, 0 to 1), as spots { x, z, y, scale, turn }.
 * With `solid`, metres across its middle at a scale of one, it keeps GAP from everything solid and is
 * added to it. Yields as it goes.
 */
function* findSpots(kit, { tries, area = null, fits, clear = 7, scale, sink = 0.1, solid = 0 }) {
  const { random, land, obstacles } = kit;
  const spots = [];
  yield 'looking';
  for (let k = 0; k < tries; k++) {
    if (k % 250 === 249) yield 'looking';
    let x;
    let z;
    if (area) {
      const [a, r] = [random() * Math.PI * 2, Math.sqrt(random()) * 1.1];
      [x, z] = [area.x + Math.cos(a) * r * area.rx, area.z + Math.sin(a) * r * area.rz];
    } else {
      [x, z] = [land.x + (random() * 2 - 1) * land.half.x, land.z + (random() * 2 - 1) * land.half.z];
    }
    const size = scale(random);
    const [chance, turn] = [random(), random() * Math.PI * 2];
    if (land.outside(x, z) > -3 || land.wayAt(x, z, clear) || open(x, z)) continue;
    const y = terrainHeight(x, z);
    if (chance > fits(x, z, y - WATER)) continue;
    if (solid) {
      const reach = solid * size;
      const crowded = obstacles.some(o => {
        const gap =
          o.x === undefined
            ? Math.min(Math.hypot(o.ax - x, o.az - z), Math.hypot(o.bx - x, o.bz - z)) - o.radius
            : Math.hypot(o.x - x, o.z - z) - (o.radius + (o.halfX === undefined ? 0 : Math.hypot(o.halfX, o.halfZ)));
        return gap - reach < GAP;
      });
      if (crowded) continue;
      obstacles.push({ x, z, radius: reach });
    }
    spots.push({ x, z, y: y - sink * size, scale: size, turn });
  }
  return spots;
}

/** Spots as the scatter takes them, each tinted `color(random, spot)` and one of `shapes`. */
function itemsAt(spots, random, color, shapes = 1) {
  return spots.map(spot => {
    dummy.position.set(spot.x, spot.y, spot.z);
    dummy.rotation.set(0, spot.turn, 0);
    dummy.scale.setScalar(spot.scale);
    dummy.updateMatrix();
    const item = { matrix: dummy.matrix.clone(), shape: shapes > 1 ? Math.floor(random() * shapes) : 0 };
    if (color) item.color = color(random, spot);
    return item;
  });
}

const hsl = (h, s, l) => new THREE.Color().setHSL(h, s, l);
/** The soft green of the cypresses, going over to straw here and there, and one in ten gone to rust. */
const cypressTint = random => {
  if (random() < 0.1) return hsl(0.065 + random() * 0.035, 0.52, 0.42);
  const [hue, light] = [random(), random()];
  return hue < 0.14 ? hsl(0.13 + hue * 0.3, 0.46, 0.42) : hsl(0.185 + hue * 0.055, 0.36, 0.33 + light * 0.09);
};
const palmTint = random => hsl(0.23 + random() * 0.05, 0.32, 0.26 + random() * 0.07);
const mangroveTint = random => hsl(0.25 + random() * 0.05, 0.42, 0.26 + random() * 0.05);
const TINTS = {
  myrtle: [0.225, 0.4, 0.28, 0.035, 0.08, 0.05],
  palmetto: [0.25, 0.34, 0.27, 0.03, 0.07, 0.045],
  reeds: [0.175, 0.42, 0.36, 0.03, 0.08, 0.05],
  lilies: [0.215, 0.46, 0.34, 0.035, 0.08, 0.05],
  // The woods along the shores: mostly green, and in places going over to gold and to rust.
  woods: [0.235, 0.38, 0.29, 0.03, 0.06, 0.045],
  straw: [0.165, 0.42, 0.36, 0.025, 0.06, 0.04],
  rust: [0.085, 0.46, 0.38, 0.02, 0.06, 0.03],
};

/** How far the image of a plant is drawn. */
const IMAGE_RANGE = 150;

/** Adds a kind of tree with its image in the water, as `image`, wherever it stands low enough to have one. */
export function* addTrees(kit, { items, geometry, far, near, image = far }) {
  if (!items.length) return;
  yield* kit.scatter.addSlices({ cell: CELL, geometry, far, items, near, material: leafMaterials(FLOOR_RANGE).trees });
  const wet = items.filter(({ matrix }) => matrix.elements[13] - WATER < 0.35);
  if (!wet.length) return;
  const shape = forMirror(image);
  yield* kit.scatter.addSlices({
    cell: CELL,
    geometry: shape,
    far: shape,
    items: wet.map(item => ({ ...item, shape: 0 })),
    range: IMAGE_RANGE,
    material: mirroredPlants,
  });
}

/**
 * The shadows of the trees, `crowns` metres across and `high` as shares of the shape that throws them (see
 * shadeOf in rainforest-plants.js): all of them from one plain shape with light between its leaves.
 */
function castShade(kit, kinds) {
  const size = new THREE.Vector3();
  const items = kinds.flatMap(([trees, wide, high]) =>
    trees.map(({ matrix }) => ({ matrix: matrix.clone().scale(size.set(wide, high, wide)) })),
  );
  kit.scatter.add({ geometry: shadeOf(), shadows: true, items });
}

/** The trees and bushes, a slice at a time, once whatever else is solid stands in `kit.obstacles`, with a thick clump of bushes round each of the `thickets`, { x, z }. */
export function* treeSlices(kit, thickets = []) {
  const { random } = kit;
  // The cypresses. Along the wet track they stand on both sides, close enough to meet overhead.
  const cypresses = [];
  const nearFord = (x, z) => {
    const { s, distance } = FORD.nearest(x, z);
    const along = smoothstep(s, 50, 80) * (1 - smoothstep(s, 440, 480));
    // A gap on the one side with the lagoon to be seen through it.
    return along * (1 - smoothstep(distance, 20, 30));
  };
  const look = { scale: r => 0.78 + r() ** 1.5 * 0.55, solid: 0.95, sink: 0.05 };
  cypresses.push(
    ...(yield* findSpots(kit, {
      ...look,
      tries: 1900,
      area: { x: 722, z: 2566, rx: 60, rz: 200 },
      clear: 2.6,
      fits: (x, z, over) => (over < 0.6 ? nearFord(x, z) : 0),
    })),
  );
  for (const dome of DOMES)
    cypresses.push(
      ...(yield* findSpots(kit, {
        ...look,
        tries: Math.round(dome.rx * dome.rz * 0.16),
        area: dome,
        clear: 7,
        fits: (x, z, over) => (over < 0.3 ? 1 - smoothstep(outOf(dome, x, z, 0.5), 0.55, 1.05) : 0),
      })),
    );
  const items = itemsAt(cypresses, random, cypressTint, 2);
  yield 'cypresses';
  const tall = [yield* cypressGeometry(0), yield* cypressGeometry(1)];
  const [plainTall, tallImage] = [yield* plainCypressGeometry(), yield* plainCypressGeometry(true)];
  yield 'cypresses';
  yield* addTrees(kit, {
    items,
    geometry: tall,
    far: plainTall,
    near: 76,
    image: tallImage,
  });
  yield 'cypresses';
  const knees = cypresses.flatMap(({ x, z, scale }) => {
    const a = random() * Math.PI * 2;
    const [kx, kz] = [x + Math.cos(a) * 1.75 * scale, z + Math.sin(a) * 1.75 * scale];
    return random() < 0.7
      ? [{ x: kx, z: kz, y: Math.max(terrainHeight(kx, kz), WATER) - 0.1, scale: 0.7 + random() * 0.6, turn: a }]
      : [];
  });
  yield* kit.scatter.addSlices({
    cell: CELL,
    geometry: kneesGeometry(),
    items: itemsAt(knees, random, null),
    near: 85,
    material: leafMaterials(FLOOR_RANGE).trees,
  });
  yield 'knees';

  // The mangroves: each key's stand close together, all one thing to a car.
  const mangroves = [];
  for (const [x, z, count] of KEYS) {
    for (let k = 0; k < count; k++) {
      const a = k * 2.4 + x;
      const r = k ? 1.6 + k * 0.45 : 0;
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      const y = Math.min(terrainHeight(px, pz), WATER + 0.1);
      mangroves.push({ x: px, z: pz, y: Math.max(y, WATER - 0.55), scale: 0.85 + random() * 0.45, turn: a });
      kit.obstacles.push({ x: px, z: pz, radius: 1.7 });
    }
  }
  const keys = itemsAt(mangroves, random, mangroveTint);
  yield 'knees';
  const mangrove = yield* mangroveGeometry();
  yield* addTrees(kit, {
    items: keys,
    geometry: mangrove,
    far: plainMangroveGeometry(),
    near: 85,
    image: plainMangroveGeometry(true),
  });
  yield 'mangroves';

  // Live oaks, the biggest trees on the dry ground: one on top of the mound and a few on the hammocks.
  const oaks = MOUND_OAKS.map(([x, z, scale, turn]) => ({ x, z, y: terrainHeight(x, z) - 0.1, scale, turn }));
  for (const { x, z, scale } of oaks) kit.obstacles.push({ x, z, radius: 0.8 * scale });
  const broad = itemsAt(oaks, random, r => hsl(0.19 + r() * 0.04, 0.36, 0.29 + r() * 0.05));
  const [oak, plainOak] = [yield* oakGeometry(), yield* plainOakGeometry()];
  yield* addTrees(kit, { items: broad, geometry: oak, far: plainOak, near: 100 });
  yield 'oaks';

  // Palms on the hammocks, thick on theirs and a few on the rest.
  const palms = [];
  for (const [name, oval] of Object.entries(HAMMOCKS)) {
    const thick = name === 'palms' ? 1 : name === 'glade' || name === 'boat' ? 0.1 : 0.5;
    palms.push(
      ...(yield* findSpots(kit, {
        tries: Math.round(oval.rx * oval.rz * 0.2),
        area: oval,
        clear: 3.8,
        solid: 0.6,
        scale: r => 0.78 + r() * 0.5,
        fits: (x, z, over) => (over > 0.25 ? thick * (1 - smoothstep(outOf(oval, x, z, 0.4), 0.7, 1.1)) : 0),
      })),
    );
  }
  const heads = itemsAt(palms, random, palmTint, 3);
  yield* addTrees(kit, {
    items: heads,
    geometry: [palmGeometry(1), palmGeometry(2), palmGeometry(3)],
    far: plainPalmGeometry(),
    near: 60,
  });
  yield 'palms';
  castShade(kit, [
    [items, 1.25, 1.75],
    [keys, 0.75, 0.48],
    [broad, 1.9, 0.9],
    [heads, 0.7, 0.92],
  ]);
  yield 'shade';

  // Dead trees standing about in the open water.
  const snags = yield* findSpots(kit, {
    tries: 420,
    solid: 0.5,
    scale: r => 0.7 + r() * 0.5,
    fits: (x, z, over) => (over < -0.1 && over > -0.6 ? 0.1 : 0),
  });
  const snag = snagGeometry();
  yield* addTrees(kit, {
    items: itemsAt(snags, random, () => new THREE.Color(1, 1, 1)),
    geometry: snag,
    far: snag,
    near: 0,
  });
  yield 'snags';

  // Wax myrtles along the dry banks, where they stand clear of the shallows.
  const myrtles = yield* findSpots(kit, {
    tries: 3600,
    clear: 4.5,
    scale: r => 0.6 + r() * 0.75,
    fits: (x, z, over) =>
      over > 0.12 && over < 7 ? 0.85 * smoothstep(fractalNoise(x / 31 + 3, z / 31 + 1, 2, 7219), 0.46, 0.62) : 0,
  });
  for (const { x, z } of thickets) {
    for (let k = 0; k < 6; k++) {
      const [px, pz] = [x + Math.cos(k * 1.1) * (1.1 + (k % 3) * 0.7), z + Math.sin(k * 1.1) * (1.1 + (k % 3) * 0.7)];
      myrtles.push({ x: px, z: pz, y: terrainHeight(px, pz) - 0.15, scale: 1.05 + (k % 3) * 0.17, turn: k * 1.9 });
    }
  }
  yield* addTrees(kit, {
    items: itemsAt(myrtles, random, r => tintOf(TINTS.myrtle, r)),
    geometry: myrtleGeometry(),
    far: plainMyrtleGeometry(),
    near: 42,
  });
  yield 'myrtles';

  // Palmettos under the palms and round the other hammocks, in drifts.
  const palmettos = [];
  for (const [name, oval] of Object.entries(HAMMOCKS)) {
    const thick = name === 'palms' ? 1 : 0.7;
    palmettos.push(
      ...(yield* findSpots(kit, {
        tries: Math.round(oval.rx * oval.rz * 0.42),
        area: oval,
        clear: 1.9,
        scale: r => 0.75 + r() * 0.75,
        fits: (x, z, over) =>
          over > 0.15
            ? thick *
              (1 - smoothstep(outOf(oval, x, z, 0.4), 0.8, 1.2)) *
              smoothstep(valueNoise(x / 9, z / 9, 7223), 0.35, 0.6)
            : 0,
      })),
    );
  }
  yield* kit.scatter.addSlices({
    cell: CELL,
    geometry: palmettoGeometry(),
    far: plainPalmettoGeometry(),
    items: itemsAt(palmettos, random, r => tintOf(TINTS.palmetto, r)),
    near: 40,
    range: 135,
    material: leafMaterials(FLOOR_RANGE).trees,
  });
  yield 'palmettos';
  yield* woodsSlices(kit);
}

/**
 * The woods beyond the fence, all along the far shores and up the hills behind them, in stands that are
 * bigger and further apart the higher they are. From inside they are only ever seen from a way off, but the
 * road in runs close by some.
 */
function* woodsSlices({ land, random, scatter }) {
  const items = [];
  const step = 9;
  const reach = 225;
  const { x: mx, z: mz, half } = land;
  let tried = 0;
  for (let gx = mx - half.x - reach; gx < mx + half.x + reach; gx += step) {
    for (let gz = mz - half.z - reach; gz < mz + half.z + reach; gz += step) {
      if (++tried % 300 === 0) yield 'woods';
      const [x, z] = [gx + (random() - 0.5) * step, gz + (random() - 0.5) * step];
      const [roll, size, turn, tall] = [random(), random(), random() * 6.3, random()];
      const out = land.outside(x, z);
      if (out < 7 || out > reach || !land.has(x, z)) continue;
      // Smaller by the road in, which runs close under them.
      const beside = land.road.isNear(x, z, 48);
      const apart = beside ? 10 : lerp(11, 29, smoothstep(out, 10, 150));
      if (roll > (step / apart) ** 2) continue;
      const y = terrainHeight(x, z);
      if (y < WATER - 0.5 || y - WATER > 95 + size * 40) continue;
      const slope = Math.hypot(terrainHeight(x + 3, z) - y, terrainHeight(x, z + 3) - y) / 3;
      if (slope > 1.1) continue;
      const wide = apart * (0.6 + size * 0.3);
      if (land.road.isNear(x, z, 14 + wide * 1.1)) continue;
      const patch = fractalNoise(x / 70 + 3.3, z / 70 + 1.7, 2, 7243);
      const tint = tall < 0.06 ? TINTS.rust : patch + tall * 0.25 > 0.74 ? TINTS.straw : TINTS.woods;
      dummy.position.set(x, y - wide * (0.12 + 0.3 * slope), z);
      dummy.rotation.set(0, turn, 0);
      dummy.scale.set(wide, wide * (0.85 + tall * 0.5), wide);
      dummy.updateMatrix();
      items.push({ matrix: dummy.matrix.clone(), color: tintOf(tint, random), beside });
    }
    yield 'woods';
  }
  const material = leafMaterials(FLOOR_RANGE).trees;
  const [beside, close, plain] = [
    yield* woodsGeometry('beside'),
    yield* woodsGeometry('close'),
    yield* woodsGeometry('far'),
  ];
  yield 'woods';
  yield* scatter.addSlices({
    cell: CELL,
    geometry: beside,
    far: close,
    near: 40,
    range: 300,
    items: items.filter(item => item.beside),
    material,
  });
  yield* scatter.addSlices({
    cell: CELL,
    geometry: close,
    far: plain,
    near: 135,
    items: items.filter(item => !item.beside),
    material,
  });
  yield 'woods';
}

/** How thick the sedge stands at a point, `over` the water, from 0 to 1. */
function sedgeAt(x, z, over) {
  if (over < -0.38) return 0;
  if (over > 4.5) return roadsideAt(x, z);
  const prairie = smoothstep(fractalNoise(x / 47 + 2.9, z / 47 + 6.3, 2, 7211), 0.36, 0.52);
  // It stands out into the shallows in places, and all along the banks, and thins out up the mound and under the trees.
  const wet = smoothstep(over, -0.36, -0.12);
  const bank = smoothstep(over, -0.12, 0.08);
  let thick = Math.max(prairie * wet, bank * 0.8) * (1 - 0.45 * smoothstep(over, 1.2, 4));
  // Here and there the bank is bare, and its wet dark earth goes down into the water.
  const trodden = smoothstep(valueNoise(x / 13 + 2, z / 13 + 9, 7213), 0.56, 0.72);
  thick *= 1 - 0.9 * trodden * (1 - smoothstep(over, 0.1, 0.55));
  for (const oval of Object.values(HAMMOCKS)) thick *= lerp(0.16, 1, smoothstep(outOf(oval, x, z, 0.35), 0.75, 1.1));
  return thick;
}

/** How thick the grass stands on the banks of the road in, up where nothing is wet: in tufts, but not on the rock. */
function roadsideAt(x, z) {
  const y = terrainHeight(x, z);
  const slope = Math.hypot(terrainHeight(x + 1, z) - y, terrainHeight(x, z + 1) - y);
  return (
    smoothstep(fractalNoise(x / 11 + 7, z / 11 + 3, 2, 7229), 0.36, 0.6) * 0.62 * (1 - smoothstep(slope, 0.6, 0.95))
  );
}

/** How dry the sedge is: green, and straw where it has dried (see also the ground's colours in swamp.js). */
const drynessAt = (x, z) => smoothstep(fractalNoise(x / 33 + 6.1, z / 33 + 2.4, 2, 7127), 0.44, 0.68);

/** The side of the squares that what grows on the ground is worked out in. */
const PATCH = 12;
/** How far from the fence, and from the middle of the road in, the sedge goes on along it. */
const ALONG_ROAD = { out: 260, wide: 26 };

/** The sedge, the reeds and the water lilies, a slice at a time. */
export function* reedSlices(kit) {
  const { land, random } = kit;
  // Inside the fence, and on both sides of the road on its way in.
  const grows = (x, z, clear = 4.4) => {
    const out = land.outside(x, z);
    if (out < -1) return true;
    if (out > ALONG_ROAD.out || !land.road.isNear(x, z, ALONG_ROAD.wide) || !land.has(x, z)) return false;
    return !land.road.isNear(x, z, clear);
  };
  const beyond = { x: land.half.x + ALONG_ROAD.out, z: land.half.z + ALONG_ROAD.out };
  // Each square's clumps come from its own number, so that they grow back the same each time the camera comes by.
  const squares = [];
  const middles = [];
  let tried = 0;
  for (let z = land.z - beyond.z; z < land.z + beyond.z; z += PATCH) {
    for (let x = land.x - beyond.x; x < land.x + beyond.x; x += PATCH) {
      if (++tried % 150 === 0) yield 'sedge';
      const [cx, cz] = [x + PATCH / 2, z + PATCH / 2];
      if (!grows(cx, cz, 0)) continue;
      let highest = -Infinity;
      for (const dx of [-5, 0, 5])
        for (const dz of [-5, 0, 5]) highest = Math.max(highest, overWater(cx + dx, cz + dz));
      if (highest < -0.3) continue;
      squares.push([x, z]);
      middles.push(cx, cz);
    }
  }
  const grown = new THREE.Color();
  /** A kind of plant that grows all over the ground, `each` tried for in every square, as thick as `thick(x, z, over)` has it. */
  const spread = ({ seed, geometry, near, each, size, thick, clear, tint, sink = 0.04 }) =>
    kit.scatter.addPatches({
      geometry,
      material: leafMaterials(near).floor,
      near,
      count: squares.length,
      most: Math.round(mostWithin(Float32Array.from(middles), near) * each * 0.75),
      scale: size[1],
      where: index => ({ x: squares[index][0] + PATCH / 2, z: squares[index][1] + PATCH / 2, radius: PATCH * 0.71 }),
      grow(index) {
        const own = createRandom(seed + index);
        const [matrices, colors] = [[], []];
        for (let k = 0; k < each; k++) {
          const [x, z] = [squares[index][0] + own() * PATCH, squares[index][1] + own() * PATCH];
          const [chance, much, turn, tone, high] = [own(), own(), own() * 6.3, own(), own()];
          const y = terrainHeight(x, z);
          const here = thick(x, z, y - WATER);
          if (chance > here || !grows(x, z) || land.wayAt(x, z, clear) || bare(x, z)) continue;
          growsTall(x, z, 1);
          const scale = lerp(size[0], size[1], much);
          dummy.position.set(x, y - sink, z);
          dummy.rotation.set(0, turn, 0);
          dummy.scale.set(scale, scale * (0.72 + here * 0.3 + high * 0.2), scale);
          dummy.updateMatrix();
          matrices.push(...dummy.matrix.elements);
          tint(x, z, y - WATER, tone, grown);
          colors.push(grown.r, grown.g, grown.b);
        }
        return { matrices: Float32Array.from(matrices), colors: Float32Array.from(colors) };
      },
    });
  // Greener down by the water, and gold up on the dry banks.
  const sedgeTint = (x, z, over, tone, out) => {
    const dry = drynessAt(x, z) * smoothstep(over, -0.25, 0.3);
    out.setHSL(0.21 - dry * 0.075 + tone * 0.018, 0.42, 0.26 + dry * 0.12 + tone * 0.07);
  };
  spread({
    seed: 7300,
    geometry: driftGeometry(),
    near: DRIFT_RANGE,
    each: 120,
    size: [0.75, 1.35],
    clear: 0.9,
    thick: sedgeAt,
    tint: sedgeTint,
  });
  yield 'sedge';
  spread({
    seed: 17300,
    geometry: sedgeGeometry(),
    near: FLOOR_RANGE,
    each: 92,
    size: [0.8, 1.4],
    clear: 0.7,
    thick: sedgeAt,
    tint: sedgeTint,
  });
  yield 'sedge';
  // Ferns and dead leaves on the hammocks, under the trees.
  spread({
    seed: 27300,
    geometry: understoreyGeometry(),
    near: FLOOR_RANGE,
    each: 30,
    size: [0.7, 1.3],
    clear: 0.2,
    sink: 0,
    thick(x, z, over) {
      if (over < 0.12) return 0;
      const shade = Math.max(
        ...Object.values(HAMMOCKS).map(oval => 1 - smoothstep(outOf(oval, x, z, 0.35), 0.75, 1.15)),
      );
      return shade * 0.95;
    },
    tint: (_x, _z, _over, tone, out) => out.setHSL(0.18 + tone * 0.07, 0.4, 0.29 + tone * 0.06),
  });
  yield 'understorey';

  // Reeds in stands along the sloughs and the edge of the lagoon, and here and there on any other bank.
  const reeds = yield* findSpots(kit, {
    tries: 16000,
    scale: r => 0.85 + r() * 0.45,
    clear: 1.5,
    fits(x, z, over) {
      if (over < -0.62 || over > 0.1) return 0;
      if (fractalNoise(x / 15, z / 15, 2, 7221) < 0.44) return 0;
      const bank = Math.min(...SLOUGHS.map(slough => Math.abs(slough.nearest(x, z).distance - 13)));
      const shore = Math.abs(outOf(LAGOON, x, z, 0.16) - 1.12) * 95;
      if (Math.min(bank, shore) < 5) return 1;
      return over > -0.34 && over < 0.04 ? smoothstep(valueNoise(x / 19 + 4, z / 19, 7225), 0.5, 0.66) * 0.75 : 0;
    },
  });
  yield* kit.scatter.addSlices({
    cell: CELL,
    geometry: reedGeometry(),
    items: itemsAt(reeds, random, r => tintOf(TINTS.reeds, r)),
    near: DRIFT_RANGE,
    material: leafMaterials(DRIFT_RANGE).floor,
  });
  yield 'reeds';

  // Water lilies all round the lagoon where it gets too deep to drive, and in quiet corners elsewhere.
  const lilies = [];
  for (let k = 0; k < 1100; k++) {
    if (k % 200 === 199) yield 'lilies';
    const a = random() * Math.PI * 2;
    const out = 0.88 + random() * 0.16;
    const [x, z] = [LAGOON.x + Math.cos(a) * LAGOON.rx * out, LAGOON.z + Math.sin(a) * LAGOON.rz * out];
    const [size, turn] = [0.8 + random() * 0.7, random() * 6.3];
    const over = overWater(x, z);
    if (over > -0.6 || over < -1.45 || open(x, z, -16) || fractalNoise(x / 21, z / 21, 2, 7231) < 0.36) continue;
    lilies.push({ x, z, y: WATER + 0.01, scale: size, turn });
  }
  for (const spot of yield* findSpots(kit, {
    tries: 9000,
    scale: r => 0.7 + r() * 0.6,
    clear: 2.5,
    sink: 0,
    fits: (x, z, over) => (over < -0.2 && fractalNoise(x / 19 + 5, z / 19 + 8, 2, 7237) > 0.6 ? 0.8 : 0),
  }))
    lilies.push({ ...spot, y: WATER + 0.01 });
  yield* kit.scatter.addSlices({
    cell: CELL,
    geometry: [liliesGeometry(false), liliesGeometry(true)],
    items: itemsAt(lilies, random, r => tintOf(TINTS.lilies, r), 2),
    near: 115,
    material: leafMaterials(FLOOR_RANGE).trees,
  });
  yield 'lilies';
}
