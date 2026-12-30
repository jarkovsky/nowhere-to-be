// What stands and grows in the rainforest (see rainforest.js for its site and its ground). It is
// built only as the camera comes near the land, a slice at a time, and is given the tools to do it
// with (see kitFor in farbuild.js). Here is where everything grows: giants beside the ways, the tall
// trees whose crowns close over them, the understorey between their trunks, and the ferns and broad
// leaves on the floor. What the plants look like is in rainforest-plants.js.
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { triangleGeometry } from '../build.js';
import { reflectSky } from '../reflection.js';
import { boulderGeometry, rockMaterial, softenRock } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { animalSites, animalSlices } from './rainforest-animals.js';
import { campSlices, canoeSpot, lorrySpot, lorryTree, ropeTrees } from './rainforest-camp.js';
import { fallsSlices } from './rainforest-falls.js';
import { airSlices } from './rainforest-light.js';
import { ruinsSlices, templeTree } from './rainforest-ruins.js';
import {
  TINTS,
  bananaPlant,
  broadLeaves,
  canopyTree,
  creepers,
  farCanopy,
  farMound,
  farPalm,
  farThicket,
  floorFern,
  giantTree,
  groundCover,
  heliconia,
  jungleMound,
  leafLitter,
  leafMaterials,
  palmTree,
  shadeOf,
  smallTree,
  thicket,
  tintOf,
  treeFern,
} from './rainforest-plants.js';

/** The trees are drawn in full this near the camera, and as a crown on a stalk further off. */
const DETAIL = 70;
/** What grows on the floor is drawn only this near the camera. */
const FLOOR_RANGE = 45;
/** The tall trees that are not in blossom (see CANOPY in rainforest-plants.js), as often as each comes up. */
const CHARACTERS = ['umbrella', 'dome', 'oval'];
/** Two solid things stand at least this far apart, wider than any car, so there is a way between them everywhere. */
const ROOM = 5.7;
/** A crown over a way hangs at least this high over it, clear of the camera. */
const HEADROOM = 9;

/** Everything solid in the land, in squares, for keeping a car's width between them all. */
function createSolids() {
  const SIZE = 16;
  const cells = new Map();
  const key = (cx, cz) => cx * 8192 + cz;
  return {
    /** True if something `radius` across its half can stand at (x, z) with a car's width round it. */
    room(x, z, radius) {
      const reach = radius + ROOM + 5;
      for (let cx = Math.floor((x - reach) / SIZE); cx <= Math.floor((x + reach) / SIZE); cx++) {
        for (let cz = Math.floor((z - reach) / SIZE); cz <= Math.floor((z + reach) / SIZE); cz++) {
          for (const o of cells.get(key(cx, cz)) ?? [])
            if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.radius + radius + ROOM) ** 2) return false;
        }
      }
      return true;
    },
    add(x, z, radius) {
      const k = key(Math.floor(x / SIZE), Math.floor(z / SIZE));
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push({ x, z, radius });
    },
  };
}

/** The nearest of the land's ways within `reach` metres (up to 24) of a point: how far off its middle is, and how high it lies there. */
function wayNear(land, x, z, reach = 24) {
  let best = null;
  for (const way of land.ways) {
    if (!way.path.isNear(x, z, reach)) continue;
    const { distance, s } = way.path.nearest(x, z);
    const clear = distance - way.half;
    if (!best || clear < best.clear) best = { clear, distance, way, s };
  }
  if (best) best.level = land.levelOn(best.way, best.s);
  return best;
}

/** Builds what is in the rainforest, a slice at a time: yield between its parts, every few milliseconds. */
export function* rainforestSlices(kit) {
  const { land, obstacles, scatter } = kit;
  const solids = createSolids();
  /** Places kept clear of trees, each { x, z, radius }. */
  const { falls, hill } = land;
  const { pool } = falls;
  const glades = [
    { x: hill.x, z: hill.z, radius: 21 },
    { x: pool.x, z: pool.z, radius: 21 },
    // The ruins' court, and the temple beside it.
    ...courtGlades(land.court),
    ...[-22, -11, 0, 11, 22].map(u => ({ ...falls.at(u, 1), radius: 10 })),
  ];
  const { perches, hanging } = yield* fallsSlices(kit);
  yield* ruinsSlices(kit);
  const sites = animalSites(land);
  glades.push(...sites.glades);
  const [lorry, canoe] = [lorrySpot(land), canoeSpot(land)];
  glades.push({ ...lorry, radius: 5 }, { ...canoe, radius: 6 });
  const { camp } = land;
  glades.push(
    { ...camp, radius: 14 },
    { x: (camp.x * 2 + land.ways[1].path.at(camp.s).x) / 3, z: camp.z + 7, radius: 10 },
  );
  // What stands there is there first, and the trees that something hangs from or grows through.
  for (const { x, z, radius } of [
    ...sites.solids,
    { ...lorry, radius: 3.9 },
    { ...canoe, radius: 3.2 },
    { ...land.ways[2].path.offset(212, 6.4), radius: 4 },
    ...land.anchors.map(anchor => ({ ...anchor, radius: 0.6 })),
  ])
    solids.add(x, z, radius);
  for (const { x, z, radius } of sites.solids) obstacles.push({ x, z, radius });
  yield* campSlices(kit);
  yield* animalSlices(kit, sites);
  yield* kit.stand('bog', group => mire(group, land), { sight: 160 });
  yield* airSlices(kit);
  yield* strewStones({ land, obstacles, scatter, solids });
  const { giants, tall } = yield* plantTrees({ land, obstacles, scatter, solids, glades, perches, posts: sites.trees });
  yield* hangCreepers({ scatter, hanging });
  castShade(scatter, giants, tall);
  yield* plantThickets({ land, scatter, glades });
  yield* plantFloor({ land, scatter, glades });
  yield 'floor';
}

/** Circles that cover the ruins' court and the temple on one side of it. */
function courtGlades({ x, z, dx, dz }) {
  const spots = [];
  for (const a of [-18, -6, 6, 18])
    for (const b of [-13, 0, 13, 24]) if (b < 20 || Math.abs(a) < 10) spots.push([a, b]);
  return spots.map(([a, b]) => ({ x: x + dx * a - dz * b, z: z + dz * a + dx * b, radius: 11.5 }));
}

/** The mud over the muddy track where it holds a car fast: dark and wet, churned into ruts, with water standing in them. */
function mire(group, land) {
  const { path } = land.ways[4];
  const { from, to } = land.bog;
  const middle = path.at((from + to) / 2);
  const base = terrainHeight(middle.x, middle.z);
  group.position.set(middle.x, base, middle.z);
  const [dry, wet] = ['#6b4630', '#3f291d'].map(color => new THREE.Color(color));
  const [rows, columns] = [26, 14];
  const mud = { positions: [], colors: [] };
  const point = (i, k) => {
    const t = i / rows;
    const side = (k / columns) * 2 - 1;
    const s = lerp(from - 5, to + 5, t);
    const wide =
      5.4 *
      Math.sin(Math.PI * clamp(t * 0.94 + 0.03, 0, 1)) ** 0.45 *
      (0.8 + 0.4 * valueNoise(t * 7, side > 0 ? 4 : 1, 9241));
    const p = path.offset(s, side * wide);
    const rut = Math.exp(-(((Math.abs(side * wide) - 0.95) / 0.42) ** 2));
    const clod = valueNoise(p.x * 1.3, p.z * 1.3, 9247);
    const rim = 1 - Math.max(Math.abs(side), Math.abs(t * 2 - 1)) ** 5;
    // Over the wheel tracks laid along the way, which it buries.
    const high = rim * (0.21 + clod * 0.1 - rut * 0.07) - 0.03;
    return {
      at: [p.x - middle.x, terrainHeight(p.x, p.z) - base + high, p.z - middle.z],
      wetness: rim * (0.45 + rut * 0.55),
    };
  };
  const tone = new THREE.Color();
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < columns; k++) {
      const square = [
        [i, k],
        [i, k + 1],
        [i + 1, k],
        [i + 1, k],
        [i, k + 1],
        [i + 1, k + 1],
      ];
      const corners = square.map(([a, b]) => point(a, b));
      for (const { at, wetness } of corners) {
        tone.lerpColors(dry, wet, clamp(wetness, 0, 1));
        mud.positions.push(...at);
        mud.colors.push(tone.r, tone.g, tone.b);
      }
    }
  }
  // Water lying in long pools in the ruts.
  const water = { positions: [], colors: [] };
  for (const [along, side, long, wide] of [
    [-3.4, -1.05, 1.7, 0.42],
    [0.6, -0.9, 2, 0.5],
    [4.6, -1.1, 1.3, 0.36],
    [-1.8, 1, 2.1, 0.46],
    [2.9, 1.1, 1.8, 0.52],
    [-4.6, 2.5, 0.9, 0.5],
    [1.6, -2.7, 1, 0.6],
  ]) {
    const rim = Array.from({ length: 14 }, (_, k) => {
      const a = (k / 14) * Math.PI * 2;
      const r = 0.85 + 0.3 * valueNoise(Math.cos(a) * 1.4 + along, Math.sin(a) * 1.4 + side, 9257);
      const p = path.offset((from + to) / 2 + along + Math.cos(a) * r * long, side + Math.sin(a) * r * wide);
      return [p.x - middle.x, terrainHeight(p.x, p.z) - base + 0.2, p.z - middle.z];
    });
    const centre = [0, 1, 2].map(k => rim.reduce((sum, p) => sum + p[k], 0) / rim.length);
    rim.forEach((p, k) => {
      water.positions.push(...centre, ...rim[(k + 1) % rim.length], ...p);
      for (let i = 0; i < 3; i++) water.colors.push(0.16, 0.1, 0.065);
    });
  }
  const churned = new THREE.Mesh(softenRock(triangleGeometry(mud.positions, mud.colors)), rockMaterial);
  const standingWater = new THREE.Mesh(
    triangleGeometry(water.positions, water.colors),
    reflectSky(new THREE.MeshLambertMaterial({ vertexColors: true }), {
      strength: 0.34,
      saturation: 1.1,
      dark: 0.7,
      band: 1,
    }),
  );
  churned.receiveShadow = standingWater.receiveShadow = true;
  group.add(churned, standingWater);
}

/** Stones along the river: big ones by its banks and in its gorge, and flat ones out of the water at the ford. */
function* strewStones({ land, obstacles, scatter, solids }) {
  const random = createRandom(9221);
  const { river, riverLevel, ford, falls } = land;
  const items = [];
  const put = (x, z, size, flat, solid) => {
    const near = wayNear(land, x, z, 12);
    if (near && near.clear < size + 1.4) return;
    if (land.outside(x, z) > -3 || (solid && !solids.room(x, z, size))) return;
    const y = terrainHeight(x, z);
    const low = Math.min(y, riverLevel - 0.9);
    // In deep water it stands on the bottom, and is not seen.
    if (y < riverLevel - 1.1) return;
    const matrix = standing(x, z, size, random() * 6.28, {
      y: solid ? y : Math.max(low, riverLevel - size * flat * 0.45),
      tall: flat,
      tilt: (random() - 0.5) * 0.2,
    });
    items.push({ matrix, color: STONES[Math.floor(random() * STONES.length)], shape: Math.floor(random() * 2) });
    if (!solid) return;
    solids.add(x, z, size);
    obstacles.push({ x, z, radius: size * 0.92 });
  };
  for (let s = 26; s < river.length - 150; s += 6 + random() * 9) {
    const side = random() < 0.5 ? -1 : 1;
    if (Math.abs(s - ford.s) < 16) continue;
    const p = river.offset(s, side * (7 + random() * 9));
    put(p.x, p.z, 0.8 + random() ** 2 * 1.7, 0.62 + random() * 0.3, true);
  }
  for (let k = 0; k < 9; k++) {
    const p = falls.at((k % 2 ? 1 : -1) * (9 + random() * 8), -8 - random() * 20);
    put(p.x, p.z, 1 + random() * 1.4, 0.7, true);
  }
  yield 'stones';
  // Low stones that show above the shallows, up and down the river from the ford; the tyres go over them.
  for (let k = 0; k < 70; k++) {
    const p = river.offset(ford.s + (random() * 2 - 1) * 30, (random() * 2 - 1) * 13);
    put(p.x, p.z, 0.22 + random() * 0.4, 0.55, false);
  }
  yield 'stones';
  yield* scatter.addSlices({
    geometry: [boulderGeometry(911, { moss: 0.55 }), boulderGeometry(917, { moss: 0.3 })],
    near: 190,
    material: rockMaterial,
    shadows: true,
    items,
  });
  yield 'stones';
}

/** What the river's stones are tinted: grey, and brown with silt. */
const STONES = ['#ffffff', '#e6dccb', '#d3c4ac'].map(stone => new THREE.Color(stone));

/** Creepers down the falls' cliff, each { x, y, z, turn, long }. */
function* hangCreepers({ scatter, hanging }) {
  const random = createRandom(9311);
  const items = hanging.map(({ x, y, z, turn, long }) => ({
    matrix: standing(x, z, long, turn, { y }),
    color: tintOf(random() < 0.3 ? TINTS.banana : TINTS.under, random),
    shape: random() < 0.5 ? 0 : 1,
  }));
  scatter.add({
    geometry: [creepers(103), creepers(107, { wide: 5, strands: 6 })],
    near: 210,
    shadows: false,
    material: leafMaterials(FLOOR_RANGE).trees,
    items,
  });
}

/** The shadows of the tall trees, thrown by shapes of a few triangles with light between their leaves, which are never seen. */
function castShade(scatter, giants, tall) {
  const items = [
    ...giants.map(({ matrix }) => ({ matrix, shape: 1 })),
    ...tall.map(({ matrix }) => ({ matrix, shape: 0 })),
  ];
  scatter.add({ geometry: [shadeOf(), shadeOf(true)], shadows: true, items });
}

const dummy = new THREE.Object3D();
/** The matrix of something standing on the ground at (x, z), sunk a little into it. */
function standing(x, z, scale, turn, { sink = 0, tilt = 0, tall = 1, y = terrainHeight(x, z) } = {}) {
  dummy.position.set(x, y - sink, z);
  dummy.rotation.set(tilt, turn, 0, 'YXZ');
  dummy.scale.set(scale, scale * tall, scale);
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

const slopeAt = (x, z, h) => Math.hypot(terrainHeight(x + 1.5, z) - h, terrainHeight(x, z + 1.5) - h) / 1.5;

function* plantTrees({ land, obstacles, scatter, solids, glades, perches, posts }) {
  const random = createRandom(9101);
  const { trees } = leafMaterials(FLOOR_RANGE);
  const { hill, falls, riverLevel } = land;
  const summit = riverLevel + 4.8 + hill.height;
  const away = Math.hypot(falls.x - hill.x, falls.z - hill.z);
  const toFalls = Math.atan2(falls.z - hill.z, falls.x - hill.x);
  const inGlade = (x, z, margin) => glades.some(g => Math.hypot(x - g.x, z - g.z) < g.radius + margin);
  /** How tall something at (x, z) on ground `h` high may stand for the view from the hill to go over it. */
  const under = (x, z, h) => {
    const [dx, dz] = [x - hill.x, z - hill.z];
    if (Math.hypot(dx, dz) < hill.foot + 10) return summit + 0.5 - h;
    // And down along the line from its top to the falls, so they are seen over the trees.
    const off = Math.abs(Math.atan2(dz, dx) - toFalls) * Math.hypot(dx, dz);
    return off < 27 ? lerp(summit + 0.5, riverLevel + 9, Math.hypot(dx, dz) / away) - h : Infinity;
  };

  // The giants: beside the ways every hundred metres or so, first on one side and then on the other.
  const giants = [];
  const stand = (x, z, scale) => {
    const h = terrainHeight(x, z);
    if (h < riverLevel + 0.8 || inGlade(x, z, 6) || under(x, z, h) < 10.2 * scale) return;
    if (land.outside(x, z) > -12 || slopeAt(x, z, h) > 0.4 || !solids.room(x, z, 3.5)) return;
    const near = wayNear(land, x, z);
    if (near && near.clear < 7.4) return;
    solids.add(x, z, 3.5);
    obstacles.push({ x, z, radius: 3.5 });
    const tint = tintOf(TINTS.giant, random);
    giants.push({
      matrix: standing(x, z, scale, random() * 6.28, { sink: 0.4 }),
      color: tint,
    });
  };
  // The rope bridge hangs from two.
  for (const { x, z } of ropeTrees(land)) stand(x, z, 4);
  // One faces whoever comes in by the road, across the loop from its end.
  const [road, loop] = land.ways;
  const end = road.path.at(road.path.length);
  stand(end.x + end.dx * 15, end.z + end.dz * 15 - 3, 4.1);
  for (const way of [loop, land.ways[2]]) {
    for (let s = 40, side = 1; s < way.path.length - 30; s += 62 + random() * 40, side = -side) {
      const p = way.path.offset(s, side * (way.half + 8.2 + random() * 3.5));
      yield 'floor';
      stand(p.x, p.z, 3.5 + random() * 0.7);
    }
  }
  yield 'giants';
  const { x, z, half, box } = land;
  for (let k = 0; k < 90; k++)
    stand(x + (random() * 2 - 1) * half.x, z + (random() * 2 - 1) * half.z, 3.4 + random() * 0.8);
  const [giant, farGiant] = [yield* giantTree(11), yield* giantTree(11, true)];
  yield* scatter.addSlices({
    geometry: giant,
    far: farGiant,
    near: 110,
    cell: 400,
    material: trees,
    shadows: false,
    items: giants,
  });
  yield 'giants';

  // Everything else, in one go over the land and up the mountains round it: the tall ones and the low ones.
  const tall = { umbrella: [], dome: [], oval: [], blossom: [], palms: [] };
  const low = [];
  const mounds = [];
  for (const { x: px, y, z: pz, u } of perches) {
    const palm = random() < 0.45;
    const matrix = standing(px, pz, palm ? 0.8 + random() * 0.4 : 0.9 + random() * 0.8, random() * 6.28, { y });
    const color = tintOf(palm ? TINTS.palm : TINTS.canopy, random);
    if (palm) tall.palms.push({ matrix, color, shape: Math.abs(u) < 40 && random() < 0.5 ? 1 : 0 });
    else tall.dome.push({ matrix, color });
  }
  // The trees the lianas over the loop hang from, those the bog's winch goes round, and the one in the lorry.
  const plant = (px, pz, scale) => {
    tall.umbrella.push({
      matrix: standing(px, pz, scale, random() * 6.28, { sink: 0.3 }),
      color: tintOf(TINTS.canopy, random),
    });
    solids.add(px, pz, 0.2 * scale);
    obstacles.push({ x: px, z: pz, radius: 0.2 * scale });
  };
  for (const post of posts) plant(post.x, post.z, post.scale);
  for (const anchor of land.anchors) plant(anchor.x, anchor.z, 3.05);
  const through = lorryTree(land);
  tall.oval.push({ matrix: standing(through.x, through.z, 1.75, 2, {}), color: tintOf(TINTS.young, random) });
  // One stands on top of the temple.
  const { x: tx, y: ty, z: tz } = templeTree(land);
  tall.umbrella.push({ matrix: standing(tx, tz, 1.35, 1, { y: ty }), color: tintOf(TINTS.young, random) });
  const step = 7;
  const [x0, x1] = [box.x0 + 60, land.road.at(land.border).x - 70];
  const [z0, z1] = [box.z0 + 60, box.z1 - 60];
  for (let gx = x0; gx < x1; gx += step) {
    let done = 0;
    for (let gz = z0; gz < z1; gz += step) {
      const [px, pz] = [gx + (random() - 0.5) * step * 0.95, gz + (random() - 0.5) * step * 0.95];
      const [roll, size, turn] = [random(), random(), random() * 6.28];
      const out = land.outside(px, pz);
      if (out > -3) {
        // Up the mountains outside the fence, in mounds, bigger and further apart towards their tops.
        const apart = lerp(12, 19, smoothstep(out, 0, 170));
        if (roll > (step / apart) ** 2 || out < 7 || out > 260) continue;
        if (land.road.isNear(px, pz, land.neck.width + 9)) continue;
        const h = terrainHeight(px, pz);
        if (h < riverLevel + 1 || h > riverLevel + 150) continue;
        const wide = apart * (0.86 + size * 0.45);
        // Deeper into the ground where it is steep, or the lower side would hang over it.
        const sink = wide * (0.32 + 0.22 * Math.min(1.5, slopeAt(px, pz, h)));
        const mound = {
          matrix: standing(px, pz, wide, turn, { sink, tall: 1 + random() * 0.5 }),
          color: tintOf(roll * 900 < 1 ? TINTS.gold : TINTS.canopy, random),
        };
        if (!land.road.isNear(px, pz, land.neck.width + 60)) mounds.push(mound);
        // Close above the road in, where its leaves would be a metre long, smaller ones stand in its place.
        else {
          for (let k = 0; k < 4; k++) {
            const a = turn + k * 1.57;
            const [mx, mz] = [px + Math.cos(a) * wide * 0.42, pz + Math.sin(a) * wide * 0.42];
            if (land.road.isNear(mx, mz, land.neck.width + 9)) continue;
            const [small, steep] = [wide * (0.42 + 0.06 * k), slopeAt(mx, mz, terrainHeight(mx, mz))];
            mounds.push({
              matrix: standing(mx, mz, small, a * 3, { sink: small * (0.3 + 0.25 * Math.min(1.5, steep)), tall: 1.15 }),
              color: mound.color,
            });
          }
        }
        continue;
      }
      if (!solids.room(px, pz, 0.45) || inGlade(px, pz, 1)) continue;
      const h = terrainHeight(px, pz);
      if (h < riverLevel + 0.7 || slopeAt(px, pz, h) > 0.85) continue;
      const near = wayNear(land, px, pz);
      const clear = near ? near.clear : 30;
      if (clear < 3.2) continue;
      const lid = under(px, pz, h);
      const tight = near && clear < 11;
      // What it is: tall trees for a third of them, palms and tree ferns in drifts, and the rest leafy to the ground.
      const wet = valueNoise(px / 47, pz / 47, 9107);
      let kind = roll < 0.4 ? 'canopy' : roll < 0.4 + 0.24 * wet ? 'palm' : roll < 0.44 + 0.36 * wet ? 'fern' : 'low';
      let scale = 2.15 + size * 0.75;
      if (kind === 'canopy' && (lid < scale * 10 || (tight && h + scale * 4.9 < near.level + HEADROOM))) kind = 'low';
      if (kind === 'palm' && clear < 5.2) kind = 'low';
      if (kind === 'canopy') {
        // One in twenty-five or so is in blossom, and a few more are in new leaf or going over to bronze.
        const rare = random();
        const [bloom] = [
          [TINTS.gold, 0.016],
          [TINTS.pink, 0.032],
          [TINTS.white, 0.042],
        ].find(([, share]) => rare < share) ?? [null];
        const tint = bloom ?? (rare < 0.17 ? TINTS.young : rare < 0.21 ? TINTS.bronze : TINTS.canopy);
        tall[bloom ? 'blossom' : CHARACTERS[Math.floor(turn * 7) % CHARACTERS.length]].push({
          matrix: standing(px, pz, scale, turn, { sink: 0.3 }),
          color: tintOf(tint, random),
        });
      } else if (kind === 'palm' || kind === 'fern') {
        const palm = kind === 'palm';
        scale = palm ? 0.85 + size * 0.35 : 0.5 + size * 0.24;
        if (!palm && clear < 4.4) continue;
        if (lid < scale * 10) continue;
        tall.palms.push({
          matrix: standing(px, pz, scale, turn, { sink: 0.1 }),
          color: tintOf(palm ? TINTS.palm : TINTS.fern, random),
          shape: palm ? 0 : 1,
        });
      } else {
        const banana = valueNoise(px / 31 + 5, pz / 31, 9109) > 0.6;
        scale = banana ? 0.44 + size * 0.2 : 0.72 + size * 0.42;
        if (!banana && clear < 5.4) scale *= 0.7;
        if (clear < 4 || lid < scale * 8.4) continue;
        low.push({
          matrix: standing(px, pz, scale, turn, { sink: 0.1 }),
          color: tintOf(banana ? TINTS.banana : TINTS.under, random),
          shape: banana ? 1 : 0,
        });
      }
      const radius = kind === 'canopy' ? 0.19 * scale : 0.3;
      solids.add(px, pz, radius);
      obstacles.push({ x: px, z: pz, radius });
      if (++done % 40 === 0) yield 'trees';
    }
    yield 'trees';
  }
  for (const kind of ['umbrella', 'dome', 'oval', 'blossom']) {
    const [near, far] = [yield* canopyTree(kind), yield* farCanopy(kind)];
    yield* scatter.addSlices({
      geometry: near,
      far,
      near: DETAIL,
      cell: 310,
      shadows: false,
      material: trees,
      items: tall[kind],
    });
    yield 'tall';
  }
  yield* scatter.addSlices({
    geometry: [palmTree(31), treeFern(41)],
    far: farPalm(),
    near: DETAIL,
    cell: 310,
    shadows: false,
    material: trees,
    items: tall.palms,
  });
  const [mound, farMounds] = [yield* jungleMound(true), yield* jungleMound()];
  yield* scatter.addSlices({
    geometry: mound,
    far: farMounds,
    near: 72,
    cell: 400,
    shadows: false,
    material: trees,
    items: mounds,
  });
  yield 'tall';
  yield* scatter.addSlices({
    geometry: [smallTree(51), bananaPlant(61)],
    far: farMound(),
    near: DETAIL,
    range: 160,
    cell: 250,
    shadows: false,
    material: trees,
    items: low,
  });
  yield 'low';
  return { giants, tall: Object.values(tall).flat() };
}

/** Thickets between the trunks, that a car can push through, so the forest is green to its floor as far as it can be seen into. */
function* plantThickets({ land, scatter, glades }) {
  const random = createRandom(9203);
  const { trees } = leafMaterials(FLOOR_RANGE);
  const { x, z, half, hill, riverLevel } = land;
  const items = [];
  const step = 6.4;
  for (let gx = x - half.x; gx < x + half.x; gx += step) {
    for (let gz = z - half.z; gz < z + half.z; gz += step) {
      const [px, pz] = [gx + (random() - 0.5) * step, gz + (random() - 0.5) * step];
      const [roll, size, turn] = [random(), random(), random() * 6.28];
      const color = tintOf(roll < 0.12 ? TINTS.banana : TINTS.under, random);
      if (land.outside(px, pz) > -2 || roll > 0.55 + 0.4 * valueNoise(px / 21, pz / 21, 9211)) continue;
      const near = wayNear(land, px, pz, 12);
      // Taller away from the ways, where it closes the view between the trunks.
      const deep = near ? smoothstep(near.clear, 7, 12) : 1;
      const scale = (1.1 + size * 1.1) * (1 + deep * 0.7 * roll);
      if (near && near.clear < 1.6 + scale * 1.05) continue;
      if (glades.some(g => Math.hypot(px - g.x, pz - g.z) < g.radius)) continue;
      const h = terrainHeight(px, pz);
      if (h < riverLevel + 0.5 || slopeAt(px, pz, h) > 1.2) continue;
      if (Math.hypot(px - hill.x, pz - hill.z) < 30) continue;
      items.push({ matrix: standing(px, pz, scale, turn, { sink: 0.1, y: h, tall: 0.9 + random() * 0.4 }), color });
    }
    yield 'thickets';
  }
  // And along the road in through the mountains: low beside it, and over the feet of the crags behind its fences.
  const { road, border, entry, neck } = land;
  for (let s = border - 20; s < entry + 10; s += 0.4) {
    for (const side of [-1, 1]) {
      const off = 5 + random() ** 1.3 * 40;
      const p = road.offset(s + random() * 3, side * off);
      const [chance, size, turn] = [random(), random(), random() * 6.28];
      const color = tintOf(size < 0.15 ? TINTS.banana : TINTS.under, random);
      if (land.beyond(p.x, p.z) < 0 || land.outside(p.x, p.z) < 0) continue;
      // In drifts, thickest where the ground turns up into the crags.
      const drift = smoothstep(valueNoise(p.x / 17, p.z / 17, 9213), 0.25, 0.6);
      if (chance > drift * (off > 11 ? 1 : 0.6)) continue;
      const scale = lerp(0.6, 1.5, smoothstep(off, 6, 18)) * (0.85 + size * 0.8);
      const h = terrainHeight(p.x, p.z);
      if (slopeAt(p.x, p.z, h) > 1 || road.nearest(p.x, p.z).distance < 4.4 + scale) continue;
      items.push({ matrix: standing(p.x, p.z, scale, turn, { sink: scale * 0.15, y: h }), color });
    }
  }
  yield 'thickets';
  yield* scatter.addSlices({
    geometry: thicket(47),
    far: farThicket(),
    near: 42,
    range: 115,
    cell: 150,
    shadows: false,
    material: trees,
    items,
  });
  yield 'thickets';
}

/** What grows on the floor is worked out in squares this many metres across. */
const PLOT = 14;

/** Ferns, broad leaves and flowers all over the floor, thickest along the edges of the ways, grown only near the camera. */
function* plantFloor({ land, scatter, glades }) {
  const { x, z, half, hill, riverLevel } = land;
  // As far as the border, along the road in through the mountains.
  const columns = Math.ceil((land.road.at(land.border).x - x + half.x) / PLOT);
  const rows = Math.ceil((half.z * 2) / PLOT);
  const [x0, z0] = [x - half.x, z - half.z];
  const where = index => ({
    x: x0 + ((index % columns) + 0.5) * PLOT,
    z: z0 + (Math.floor(index / columns) + 0.5) * PLOT,
    radius: PLOT * 0.71,
  });
  const open = glades.filter(g => Math.hypot(g.x - hill.x, g.z - hill.z) > 1);
  const kind = ({ seed, geometry, every, size, tint, thick, near = FLOOR_RANGE, room = 1, roadside = true }) => {
    const each = Math.round((PLOT * PLOT) / every);
    scatter.addPatches({
      geometry,
      material: leafMaterials(near).floor,
      near,
      count: columns * rows,
      most: Math.ceil((Math.PI * near * near * 1.12) / every),
      scale: size[1],
      where,
      grow(index) {
        const random = createRandom(seed + index * 31);
        const plot = where(index);
        const matrices = [];
        const colors = [];
        for (let k = 0; k < each; k++) {
          const [px, pz] = [plot.x + (random() - 0.5) * PLOT, plot.z + (random() - 0.5) * PLOT];
          const [chance, much, turn] = [random(), random(), random() * 6.28];
          const color = tintOf(tint, random);
          if (land.outside(px, pz) > -1.5 && (!roadside || land.beyond(px, pz) < 0 || !land.inside(px, pz, 1.5)))
            continue;
          const way = wayNear(land, px, pz, 14);
          const clear = way ? way.clear : 14;
          let scale = lerp(size[0], size[1], much * much);
          if (clear < room + scale * 0.6) continue;
          // Lowest right beside the way, rising back from it.
          scale *= lerp(0.72, 1, smoothstep(clear, 2, 6));
          if (chance > thick(px, pz, clear)) continue;
          if (open.some(g => Math.hypot(px - g.x, pz - g.z) < g.radius - 1)) continue;
          const top = Math.hypot(px - hill.x, pz - hill.z);
          if (top < 9) continue;
          // Low on the hill's top, for the view.
          if (top < 24) scale *= 0.6;
          const h = terrainHeight(px, pz);
          if (h < riverLevel + 0.25 || slopeAt(px, pz, h) > 1.1) continue;
          const matrix = standing(px, pz, scale, turn, {
            tilt: (random() - 0.5) * 0.24,
            tall: 0.85 + random() * 0.35,
            y: h,
          });
          matrices.push(...matrix.elements);
          colors.push(color.r, color.g, color.b);
        }
        return { matrices: new Float32Array(matrices), colors: new Float32Array(colors) };
      },
    });
  };
  const edge = clear => 1 - smoothstep(clear, 5, 13);
  kind({
    seed: 5003,
    geometry: floorFern(71),
    every: 5,
    size: [0.8, 1.9],
    tint: TINTS.fern,
    thick: (px, pz, clear) => 0.3 + 0.5 * edge(clear) + 0.3 * valueNoise(px / 9, pz / 9, 9113),
  });
  kind({
    seed: 6007,
    geometry: broadLeaves(81),
    every: 6,
    size: [0.8, 2.1],
    tint: TINTS.broad,
    thick: (px, pz, clear) =>
      0.12 + 0.35 * edge(clear) + 0.75 * smoothstep(valueNoise(px / 13, pz / 13, 9117), 0.42, 0.7),
  });
  yield 'floor';
  kind({
    seed: 4001,
    geometry: groundCover(83),
    every: 3,
    size: [0.8, 1.7],
    tint: TINTS.cover,
    near: 38,
    room: 0.1,
    // Thickest a little way in from the ways, and in patches under the trees.
    thick: (px, pz, clear) =>
      0.25 + 0.6 * smoothstep(valueNoise(px / 11, pz / 11, 9121), 0.4, 0.65) - 0.3 * (1 - smoothstep(clear, 0.4, 2)),
  });
  kind({
    seed: 3001,
    geometry: leafLitter(87),
    every: 4.5,
    size: [0.8, 1.4],
    tint: TINTS.cover,
    near: 32,
    room: -0.6,
    // Only under the trees, as are the flowers.
    roadside: false,
    thick: (px, pz, clear) =>
      0.25 + 0.6 * smoothstep(valueNoise(px / 8 + 3, pz / 8, 9123), 0.4, 0.62) * smoothstep(clear, -0.4, 2),
  });
  kind({
    seed: 7001,
    geometry: heliconia(91),
    every: 26,
    size: [1, 1.7],
    tint: TINTS.banana,
    near: 42,
    roadside: false,
    thick: (px, pz) => smoothstep(valueNoise(px / 23, pz / 23, 9119), 0.62, 0.78),
  });
}
