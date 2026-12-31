// What grows in the savanna: acacias far apart on the plain and closer along the river, one great one over the camp,
// yellow fever trees where there is water, figs that hold on to the foot of the bare rock, thickets of thorn on the
// inside of the loop's bends, so that what lies behind one is come upon and not seen from afar; gold grass as high as a
// bonnet in drifts, green tufts on the burnt patch, and reeds round the pools.
import * as THREE from 'three';
import { clamp, createRandom, fractalNoise, smoothstep, valueNoise } from '../../core/math.js';
import { foliageMaterial } from '../detail.js';
import { SAVANNA, SAVANNA_LIE, SAVANNA_PLACES } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { broadleafGeometry, bushGeometry, shadowCaster } from '../trees.js';
import { PAINTED } from './savanna-finds.js';
import { savannaGrassGeometry } from './savanna-grass.js';
import { PASTURES } from './savanna-herd.js';
import { ACACIAS, acaciaShade, acaciaSlices, farThornGeometry } from './savanna-trees.js';

const { panOut, holeOut, foot, rockOut, stripOut, burntOut, river, bed, elephants, city, shallowOut } = SAVANNA_LIE;
const pathOf = id => SAVANNA.ways.find(way => way.id === `savanna-${id}`).path;
const LOOP = pathOf('loop');

/** How far (x, z) is from the line a-b, each [x, z]. */
function fromLine(x, z, [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az];
  const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** Kept free of trees and thorn for what stands there and for looking at it: `{ x, z, r }`. */
export const CLEARINGS = [
  ...Object.entries(SAVANNA_PLACES)
    .filter(([id]) => id !== 'herd')
    .map(([, { x, z, r }]) => ({ x, z, r: r + 7 })),
  { x: city.x, z: city.z, r: 34 },
  { x: SAVANNA_LIE.hide.x, z: SAVANNA_LIE.hide.z, r: 22 },
  { x: PAINTED.x, z: PAINTED.z, r: 17 },
  // The lookout, and the slope before it.
  { x: -2256, z: -459, r: 30 },
  // Where the car comes to when it is sent here, and the camp.
  { ...SAVANNA.campsite, r: 17 },
];

/** What is looked at from where, with nothing that hides it: from, to, and how wide the way between is kept at its far end. */
const VIEWS = [
  // From the gap over the waterhole and the herd.
  [[-2255, -600], [-2396, -654], 30],
  [[-2255, -600], [-2482, -560], 46],
  // From the camp and the hide to the water.
  [[-2453, -606], [-2396, -654], 22],
  [[-2447, -668], [-2396, -654], 22],
  [[-2836, -500], [-2904, -530], 10],
];

function hides(x, z) {
  return VIEWS.some(([from, to, wide]) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const along = clamp(((x - from[0]) * (to[0] - from[0]) + (z - from[1]) * (to[1] - from[1])) / long ** 2, 0, 1);
    return fromLine(x, z, from, to) < 5 + wide * along;
  });
}

/** True where nothing with a trunk may stand: in the water, on bare rock, on the pan, the airstrip, and where the animals walk. */
function kept(x, z, more = 0) {
  if (panOut(x, z) < 9 + more || holeOut(x, z) < 7 + more || rockOut(x, z) > -0.3 || stripOut(x, z) < 14 + more)
    return true;
  if (river.isNear(x, z, 22) && river.nearest(x, z).distance < bed + 3 + more) return true;
  if (elephants.isNear(x, z, 9 + more)) return true;
  if (CLEARINGS.some(c => Math.hypot(x - c.x, z - c.z) < c.r + more)) return true;
  if (PASTURES.some(([px, pz]) => Math.hypot(x - px, z - pz) < 26 + more)) return true;
  if (PASTURES.some((to, i) => i > 0 && fromLine(x, z, PASTURES[i - 1], to) < 15 + more)) return true;
  return hides(x, z);
}

/** The bends of the loop, by the thicket on the inside of each: `{ x, z, r }`. */
export const THICKETS = (() => {
  const found = [];
  for (let s = 0; s < LOOP.length; s += 6) {
    const [before, at, after] = [-16, 0, 16].map(d => LOOP.at((s + d + LOOP.length) % LOOP.length));
    const turn = Math.atan2(before.dx * after.dz - before.dz * after.dx, before.dx * after.dx + before.dz * after.dz);
    if (Math.abs(turn) < 0.42) continue;
    // To the inside of the bend: to the right as one goes, if it turns that way.
    const side = Math.sign(turn);
    const spot = { x: at.x - at.dz * side * 14, z: at.z + at.dx * side * 14, r: 8.5 };
    if (found.some(one => Math.hypot(one.x - spot.x, one.z - spot.z) < 17) || kept(spot.x, spot.z, 2)) continue;
    found.push(spot);
  }
  return found;
})();
/** The way from the loop to each of the animals that are low on the ground: no tall grass stands in it. */
const SIGHTS = ['hippos', 'meerkats', 'rhinos', 'cranes', 'bones'].map(id => {
  const to = SAVANNA_PLACES[id];
  const { x, z } = LOOP.at(LOOP.nearest(to.x, to.z).s);
  return [
    [x, z],
    [to.x, to.z],
  ];
});
const inSight = (x, z) => SIGHTS.some(([from, to]) => fromLine(x, z, from, to) < 9);
const inThicket = (x, z, more = 0) => THICKETS.some(t => Math.hypot(x - t.x, z - t.z) < t.r + more);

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

/** How thick the acacias stand, from 0 to 1: a little on the plain, more in groves, and most along the river. */
function wooded(x, z) {
  const grove = smoothstep(fractalNoise(x / 92 + 7.3, z / 92 + 2.2, 2, 8121), 0.54, 0.7);
  const bank = river.isNear(x, z, 24) ? 1 - smoothstep(river.nearest(x, z).distance, bed + 6, 24) : 0;
  return Math.max(0.12, grove * 0.62, bank * 0.75);
}

/** The kinds that grow on the plain, by how many of them there are to one another. */
const MIXED = [
  ['umbrella', 0.42],
  ['spreading', 0.2],
  ['table', 0.2],
  ['young', 0.18],
];
/** Acacias put where the eye wants one: [kind, x, z, turn, size]. */
const CHOSEN = [
  // Either side of the view from the gap, and one beyond the water that the herd comes by.
  ['umbrella', -2318, -636, 0.6, 1.02],
  ['spreading', -2306, -652, 2.4, 0.9],
  ['umbrella', -2342, -540, 4.1, 0.96],
  ['table', -2462, -718, 1.4, 1],
  ['umbrella', -2532, -516, 2.9, 1.08],
  // What the giraffes feed from, and the one the leopard lies in.
  ['table', SAVANNA_PLACES.giraffes.x, SAVANNA_PLACES.giraffes.z, 0.4, 0.74],
  ['umbrella', SAVANNA_PLACES.limb.x, SAVANNA_PLACES.limb.z, 1.9, 1.05],
  // Beside the view from the lookout.
  ['umbrella', -2249, -433, 3.4, 0.9],
  // The one the old plane stands under, at the end of the strip.
  ['umbrella', -2431, -816, 5.2, 1.1],
];
/** The fever trees that stand by the water. */
const FEVERS = [
  [-2420, -690, 0.3, 0.95],
  [-2407, -701, 2.2, 0.8],
  [-2366, -676, 4.4, 1.05],
  [-2358, -667, 1.2, 0.86],
  [-2428, -632, 3.3, 0.78],
];

function* acacias(kit) {
  const random = createRandom(8123);
  const { x, z, half } = SAVANNA;
  /** What of each kind stands where. */
  const items = Object.fromEntries(Object.keys(ACACIAS).map(name => [name, []]));
  const spots = [];
  const plant = (name, px, pz, turn, size, tone, solid = true) => {
    const fever = name === 'fever';
    const color = new THREE.Color().setHSL(
      (fever ? 0.185 : 0.205) + tone * 0.03,
      (fever ? 0.4 : 0.3) + tone * 0.06,
      (fever ? 0.4 : 0.35) + tone * 0.05,
    );
    items[name].push({ matrix: standing(px, pz, { scale: size, turn, sink: 0.12 }), color });
    spots.push({ x: px, z: pz, r: ACACIAS[name].reach * size });
    if (solid) kit.obstacles.push({ x: px, z: pz, radius: ACACIAS[name].trunk * size * 1.1 });
  };
  // The camp's, behind the awning, with its crown over all of it.
  const { x: cx, z: cz, heading } = SAVANNA.campsite;
  plant('camp', cx + Math.cos(heading) * 13.5, cz - Math.sin(heading) * 13.5, 0.4, 1, 0.4);
  for (const [name, px, pz, turn, size] of CHOSEN) plant(name, px, pz, turn, size, random());
  for (const [px, pz, turn, size] of FEVERS) plant('fever', px, pz, turn, size, random());
  // The stout ones a car winches itself to on the hard trail, a strap round each (see winch.js, which makes them solid).
  for (const { x: px, z: pz } of SAVANNA.anchors) {
    const turn = random() * 6.3;
    // Its trunk leans: where the strap is, and not its foot, it stands over the place.
    const [dx, dz] = [0.1, 0.14];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    plant('umbrella', px - c * dx - s * dz, pz + s * dx - c * dz, turn, 1.2, random(), false);
  }
  yield 'trees';
  const beyond = 150;
  const count = Math.round((4 * (half.x + beyond) * (half.z + beyond)) / 900);
  for (let k = 0; k < count; k++) {
    if (k % 90 === 89) yield 'trees';
    const px = x + (random() * 2 - 1) * (half.x + beyond);
    const pz = z + (random() * 2 - 1) * (half.z + beyond);
    const [chance, which, size, turn, tone] = [random(), random(), random(), random() * Math.PI * 2, random()];
    const out = SAVANNA.outside(px, pz);
    if (out > beyond || (out > -5 && out < 5) || chance > wooded(px, pz) * (out > 0 ? 0.5 : 1)) continue;
    if (SAVANNA.wayAt(px, pz, 5) || SAVANNA.road.isNear(px, pz, 15) || SAVANNA.offCamp(px, pz) < 3 || kept(px, pz))
      continue;
    // Yellow ones along the river, and the rest as they come.
    let name = 'fever';
    if (!river.isNear(px, pz, 24) || which < 0.45) {
      let left = which;
      name = MIXED.find(([, share]) => (left -= share) < 0)?.[0] ?? 'umbrella';
    }
    const reach = ACACIAS[name].reach * (0.78 + size * 0.36);
    if (spots.some(one => Math.hypot(one.x - px, one.z - pz) < Math.max(6.4, (one.r + reach) * 0.62))) continue;
    if (steepAt(px, pz) > 0.42) continue;
    plant(name, px, pz, turn, 0.78 + size * 0.36, tone, out < 0);
  }
  for (const [name, stands] of Object.entries(items)) {
    if (!stands.length) continue;
    yield* kit.scatter.addSlices({
      geometry: yield* acaciaSlices(name, 'near'),
      mid: yield* acaciaSlices(name, 'mid'),
      far: yield* acaciaSlices(name, 'far'),
      midway: 150,
      near: name === 'camp' ? 110 : 75,
      shadow: acaciaShade(name),
      material: foliageMaterial('boughs'),
      plainly: false,
      items: stands,
    });
    yield 'trees';
  }
}

/** Where the figs grow, at the foot of the domes. */
function* figs(kit) {
  const random = createRandom(8127);
  const items = [];
  for (const dome of SAVANNA_LIE.domes) {
    for (let k = 0; k < 9; k++) {
      const a = random() * Math.PI * 2;
      const [size, turn, tone] = [random(), random() * 6.3, random()];
      // Out from the middle until the rock ends.
      let far = 4;
      while (far < 60 && rockOut(dome.x + Math.cos(a) * far, dome.z + Math.sin(a) * far) > 0) far += 1;
      const [px, pz] = [dome.x + Math.cos(a) * (far + 1.8), dome.z + Math.sin(a) * (far + 1.8)];
      if (SAVANNA.wayAt(px, pz, 4.5) || CLEARINGS.some(c => Math.hypot(px - c.x, pz - c.z) < c.r)) continue;
      if (kit.obstacles.some(o => Math.hypot(o.x - px, o.z - pz) < o.radius + 1.6)) continue;
      if (items.some(({ x, z }) => Math.hypot(x - px, z - pz) < 9) || steepAt(px, pz) > 0.7) continue;
      const scale = 0.42 + size * 0.3;
      items.push({
        x: px,
        z: pz,
        matrix: standing(px, pz, { scale: scale * 1.2, tall: scale * 0.86, turn }),
        color: new THREE.Color().setHSL(0.25 + tone * 0.03, 0.34, 0.27 + tone * 0.05),
      });
      kit.obstacles.push({ x: px, z: pz, radius: 0.4 });
    }
    yield 'trees';
  }
  const far = broadleafGeometry('far');
  yield* kit.scatter.addSlices({
    geometry: broadleafGeometry('near'),
    far,
    near: 70,
    shadow: shadowCaster(far, 3, 0.4),
    material: foliageMaterial('boughs'),
    plainly: false,
    items: items.map(({ matrix, color }) => ({ matrix, color })),
  });
  yield 'trees';
}

/** Thorn, grey-green and higher than a car, in thickets, and lower ones about. */
function* thorns(kit) {
  const random = createRandom(8129);
  const items = [];
  const put = (px, pz, scale, tall) => {
    items.push({
      matrix: standing(px, pz, { scale, tall, turn: random() * 6.3, sink: 0.14 * scale }),
      color: new THREE.Color().setHSL(0.17 + random() * 0.05, 0.24 + random() * 0.08, 0.33 + random() * 0.08),
    });
  };
  for (const thicket of THICKETS) {
    for (let k = 0; k < 26; k++) {
      const [a, out] = [random() * Math.PI * 2, Math.sqrt(random()) * thicket.r];
      const [px, pz] = [thicket.x + Math.cos(a) * out, thicket.z + Math.sin(a) * out * 0.9];
      const size = 1.5 - (0.7 * out) / thicket.r + random() * 0.5;
      if (SAVANNA.wayAt(px, pz, 3.6 + size * 0.5)) continue;
      put(px, pz, size * 1.05, size * 1.25);
    }
    yield 'thorn';
  }
  const { x, z, half } = SAVANNA;
  for (let k = 0; k < 1500; k++) {
    const [px, pz] = [x + (random() * 2 - 1) * half.x, z + (random() * 2 - 1) * half.z];
    const [chance, size] = [random(), random()];
    if (k % 120 === 119) yield 'thorn';
    if (fractalNoise(px / 62 + 1.7, pz / 62 + 4.9, 2, 7761) < 0.5 + chance * 0.2) continue;
    if (SAVANNA.outside(px, pz) > -3 || SAVANNA.wayAt(px, pz, 5) || SAVANNA.offCamp(px, pz) < 2) continue;
    if (kept(px, pz, -2) || steepAt(px, pz) > 0.6) continue;
    put(px, pz, 0.5 + size * 0.9, 0.5 + size * 0.95);
  }
  yield* kit.scatter.addSlices({
    geometry: bushGeometry(),
    near: 44,
    far: farThornGeometry(),
    range: 330,
    shadows: true,
    material: foliageMaterial('boughs'),
    items,
  });
  yield 'thorn';
}

/** The side of a square of grass, in metres. */
const PATCH = 12;
/** And of one that is drawn only close by: a square is drawn whole, and what is in it past the last of the grass for nothing. */
const SMALL = 6;

/** Grows one kind of grass near the camera: `plant(x, z, random, color)` gives where a clump of it stands and paints it, or null. */
function cover(kit, { near, side = PATCH, each, geometry, material, scale, seed, plant }) {
  const { x, z, half } = SAVANNA;
  const [columns, rows] = [Math.ceil((2 * half.x) / side), Math.ceil((2 * half.z) / side)];
  const middle = index => ({
    x: x - half.x + ((index % columns) + 0.5) * side,
    z: z - half.z + (Math.floor(index / columns) + 0.5) * side,
  });
  const color = new THREE.Color();
  kit.scatter.addPatches({
    geometry,
    material,
    near,
    count: columns * rows,
    most: Math.round((Math.PI * (near + side) ** 2 * each) / side ** 2),
    scale,
    where: index => ({ ...middle(index), radius: side * 0.71 }),
    grow(index) {
      const random = createRandom(seed + index);
      const at = middle(index);
      const matrices = [];
      const colors = [];
      for (let k = 0; k < each; k++) {
        const matrix = plant(at.x + (random() - 0.5) * side, at.z + (random() - 0.5) * side, random, color);
        if (!matrix) continue;
        matrices.push(...matrix.elements);
        colors.push(color.r, color.g, color.b);
      }
      return { matrices: Float32Array.from(matrices), colors: Float32Array.from(colors) };
    },
  });
}

/** How high the grass stands, from 0 (cropped short) to 1, in drifts, and low where feet and water keep it so. */
export function grassHigh(x, z) {
  if (rockOut(x, z, foot + 0.4) > 0) return 0;
  // The rain runs down off the bare rock, and it is thickest there.
  const watered = rockOut(x, z, foot + 3.5) > 0 ? 0.4 + 0.6 * smoothstep(valueNoise(x / 5, z / 5, 8133), 0.3, 0.5) : 0;
  const drift = Math.max(watered, smoothstep(fractalNoise(x / 34 + 3.1, z / 34 + 8.8, 2, 8131), 0.4, 0.57));
  const from = Math.min(
    holeOut(x, z) - 12,
    panOut(x, z) - 4,
    stripOut(x, z) - 3,
    shallowOut(x, z),
    (city ? Math.hypot(x - city.x, z - city.z) : 99) - 20,
  );
  return drift * smoothstep(from, 0, 14) * smoothstep(burntOut(x, z), 0, 8);
}

const clear = (x, z, by) => {
  if (SAVANNA.outside(x, z) > -1.5 || SAVANNA.wayAt(x, z, by) || SAVANNA.offCamp(x, z) < 0) return false;
  if (elephants.isNear(x, z, 3.4) || (river.isNear(x, z, 16) && river.nearest(x, z).distance < bed + 4)) return false;
  return !inSight(x, z) && !CLEARINGS.some(c => Math.hypot(x - c.x, z - c.z) < c.r - 5);
};

/** Tall grass: whole clumps close by, and further off ones of a few broad blades, so that it doesn't end anywhere. */
function* tallGrass(kit) {
  const tall = (size, random, color) => {
    color.setHSL(0.125 + random() * 0.02, 0.3 + random() * 0.15, 0.78 + random() * 0.12);
    return size;
  };
  const plant = share => (x, z, random, color) => {
    const [chance, size, turn] = [random(), random(), random() * 6.3];
    const high = grassHigh(x, z);
    if (chance > high * share || !clear(x, z, 2.3)) return null;
    const s = tall(0.75 + size * 0.55, random, color);
    return standing(x, z, { scale: s * 1.25, tall: s * (0.55 + 0.6 * high), turn, sink: 0.04 });
  };
  cover(kit, {
    near: 25,
    side: SMALL,
    each: 17,
    geometry: savannaGrassGeometry('tall', { level: 0.85 }),
    material: foliageMaterial('grass', 25),
    scale: 1.7,
    seed: 81330,
    plant: plant(1),
  });
  yield 'grass';
  cover(kit, {
    near: 120,
    each: 34,
    geometry: savannaGrassGeometry('tall', { level: 0.85, far: true, seed: 3 }),
    material: foliageMaterial('grass', 120),
    scale: 2.2,
    seed: 81430,
    plant: plant(0.9),
  });
  yield 'grass';
  // On the burnt patch, green and soft.
  cover(kit, {
    near: 60,
    each: 60,
    geometry: savannaGrassGeometry('fresh', { level: 0.85 }),
    material: foliageMaterial('grass', 60),
    scale: 1.7,
    seed: 81530,
    plant(x, z, random, color) {
      const [chance, size, turn] = [random(), random(), random() * 6.3];
      if (chance > 1 - smoothstep(burntOut(x, z), -8, 3) || !clear(x, z, 1.9)) return null;
      color.setHSL(0.24 + random() * 0.03, 0.5, 0.42 + random() * 0.08);
      return standing(x, z, { scale: 0.8 + size * 0.7, turn, sink: 0.03 });
    },
  });
  yield 'grass';
}

/** Reeds, in stands at the water's edge: round the waterhole's far side, where nothing drinks, and at the river's pools. */
function* reeds(kit) {
  const random = createRandom(8137);
  const items = [];
  const put = (x, z) => {
    if (SAVANNA.wayAt(x, z, 4)) return;
    const size = 0.75 + random() * 0.55;
    items.push({
      matrix: standing(x, z, { scale: size, tall: size * (0.85 + random() * 0.3), turn: random() * 6.3, sink: 0.05 }),
      color: new THREE.Color().setHSL(0.19 + random() * 0.05, 0.36, 0.42 + random() * 0.1),
    });
  };
  const stand = (x, z, r, count) => {
    for (let k = 0; k < count; k++) {
      const [a, out] = [random() * 6.3, Math.sqrt(random()) * r];
      const [px, pz] = [x + Math.cos(a) * out * 1.5, z + Math.sin(a) * out];
      const deep = SAVANNA.water(px, pz) - terrainHeight(px, pz);
      if (deep > -0.35 && deep < 0.55) put(px, pz);
    }
  };
  const { hole } = SAVANNA_LIE;
  for (let k = 0; k < 7; k++) {
    // To the east and the north-east of it, behind whoever drinks as it is seen from the hide.
    const a = -1.15 + k * 0.2;
    stand(hole.x + Math.cos(a) * hole.rx, hole.z + Math.sin(a) * hole.rz, 3.4, 38);
  }
  yield 'reeds';
  for (let s = 14; s < river.length; s += 31) {
    const p = river.at(s);
    const side = random() < 0.5 ? 1 : -1;
    stand(p.x - p.dz * side * bed * 0.85, p.z + p.dx * side * bed * 0.85, 3, 26);
  }
  yield* kit.scatter.addSlices({
    geometry: savannaGrassGeometry('reeds', { level: 0.5 }),
    far: savannaGrassGeometry('reeds', { level: 0.5, far: true }),
    near: 45,
    range: 230,
    material: foliageMaterial('grass'),
    items,
  });
  yield 'reeds';
}

/** Grows all of it. */
export function* plantSlices(kit) {
  yield* acacias(kit);
  yield* figs(kit);
  yield* thorns(kit);
  yield* tallGrass(kit);
  yield* reeds(kit);
}
