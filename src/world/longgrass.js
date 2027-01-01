// Long grass in patches across the meadows and along the edges of the woods, taller in the middle
// of a patch than at its edges. It sways, bends ahead of the car and lies down where the car has
// driven through it (see trample.js). It has random numbers of its own, so it doesn't move anything
// else. Where the patches lie is worked out ahead of time (see compile.js); the clumps of each are
// grown when the camera first comes near it, so the grass costs by how much of it is near the
// camera rather than by how much there is.
import * as THREE from 'three';
import { createRandom, fractalNoise, smoothstep } from '../core/math.js';
import {
  ROAD,
  ROAD_HALF_WIDTH,
  CREEK,
  BROOK,
  OXBOW,
  CAMP_TRAIL,
  onDriveway,
  onRoughGround,
  RAILWAY,
  FIELDS,
  VALLEY_RADIUS,
  GRAVEL_HALF_WIDTH,
  inFjord,
  onAirfield,
  onPaved,
  onVillagePlot,
  VALLEY_PAVED,
  lakeDistance,
  winterness,
} from './layout.js';
import { terrainHeight, placementHeight, highSnow } from './terrain.js';
import { CLEARINGS, PLACED_TRACKS, grows, inMud, nearPlacedRiver, onPlacedGravel, steepness } from './placing.js';
import { desertTakes } from './sand.js';
import { WINTER_TINTS } from './snow.js';
import { PartsBuilder, tintable } from './build.js';
import { foliageMaterial } from './detail.js';
import { groundColorAt, groundColors } from './groundcolor.js';
import { growsHigh } from './trample.js';
import { compiled } from './compiled.js';
import { mostWithin } from './scatter.js';

/** Long grass grows this close to the camera, rising out of the ground as it comes into range. */
export const LONG_GRASS_RANGE = 150;

/** True where long grass can grow: off every trail, road and track, and out of the water, the mud and the snow. */
export function isLongGrassGround(x, z) {
  if (Math.hypot(x, z) > VALLEY_RADIUS - 3) return false;
  if (ROAD.isNear(x, z, ROAD_HALF_WIDTH + 0.8) || CAMP_TRAIL.isNear(x, z, 2.8) || RAILWAY.isNear(x, z, 4.5))
    return false;
  if (onPaved(x, z, ROAD_HALF_WIDTH + 0.8, VALLEY_PAVED) || onAirfield(x, z, 2)) return false;
  if (onPlacedGravel(x, z, GRAVEL_HALF_WIDTH + 0.8)) return false;
  if (PLACED_TRACKS.some(track => track.path.isNear(x, z, track.ruts ? 1.6 : 1.3))) return false;
  if (onDriveway(x, z, 0.8) || onRoughGround(x, z, 0.8)) return false;
  if (CLEARINGS.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r * 0.7) ** 2) || inMud(x, z)) return false;
  if (Math.hypot(x - FIELDS.x, z - FIELDS.z) < FIELDS.radius + 4) return false;
  if (lakeDistance(x, z) < 2.4 || CREEK.isNear(x, z, 6)) return false;
  if (BROOK.isNear(x, z, 3.2) || nearPlacedRiver(x, z, 7) || inFjord(x, z, 3) || OXBOW.path.isNear(x, z, 11))
    return false;
  const h = placementHeight(x, z);
  return h < 92 && highSnow(x, z, h) < 0.2 && steepness(x, z) < 0.5;
}

/** How many numbers describe a patch (see findLongGrass). */
const PATCH = 8;

/**
 * Grows the clumps of one patch, drawing its numbers from `random`: calls `add(matrix, color)`
 * for each clump that stands, and `stands(x, z)` wherever one is tall enough to be laid over.
 * `data` holds the patch at `at`: its middle (x, z), its hue, radius, stretch, turn and ragged
 * edge, and how many clumps are tried. `ground` is the ground's colours (see groundColors), which
 * the clumps take on; without it they are left uncoloured, for when only their places are wanted.
 * `open(k, x, z)` says whether the clump tried for number `k`, at (x, z), is on ground where one can grow.
 */
function growClumps(data, at, random, add, stands, open, ground = null) {
  const [cx, cz, hue, radius, stretch, turn, ragged, count] = data.subarray(at, at + PATCH);
  for (let k = 0; k < count; k++) {
    // Thicker and taller towards the middle, with a ragged edge.
    const t = Math.sqrt(random());
    const b = random() * Math.PI * 2;
    const reach = t * radius * (0.75 + 0.25 * Math.sin(b * 3 + ragged));
    const u = Math.cos(b) * reach;
    const v = Math.sin(b) * reach * stretch;
    const x = cx + u * Math.cos(turn) - v * Math.sin(turn);
    const z = cz + u * Math.sin(turn) + v * Math.cos(turn);
    const height = 1 - 0.5 * t * t;
    if (!open(k, x, z)) continue;
    // On the plot of a village house the grass is mown (see below).
    const mown = onVillagePlot(x, z);
    if (!mown && !desertTakes(x, z)) stands(x, z);
    dummy.position.set(x, terrainHeight(x, z) - 0.05, z);
    dummy.rotation.set(0, random() * 6.3, 0);
    const width = 1 + random() * 0.5;
    dummy.scale.set(width, height * (0.8 + random() * 0.4), width);
    if (ground) {
      // It leans with the slope it stands on, so that the light falls on it as on the ground there.
      slope.set(
        terrainHeight(x - 1, z) - terrainHeight(x + 1, z),
        2,
        terrainHeight(x, z - 1) - terrainHeight(x, z + 1),
      );
      dummy.quaternion.premultiply(leaning.setFromUnitVectors(UP, slope.normalize()));
    }
    dummy.updateMatrix();
    // A clump is the colour of the ground it stands on, so that it is the same meadow grown
    // taller. Most have gone over to seed, paler and more golden, among a few still green.
    const golden = random() < 0.6 + hue;
    const [shift, , light] = [random(), golden ? 0 : random(), random()];
    if (ground) {
      groundColorAt(ground, x, z, color);
      color.lerp(golden ? SEED : GREEN, 0.14 + 0.14 * shift).multiplyScalar(0.94 + 0.12 * light);
    }
    // In the winter the clumps are frosted, a little bluer than the snow they stand in.
    const winter = winterness(x, z);
    if (winter > 0) {
      const [h, s, l, dh, ds, dl] = WINTER_TINTS.grass;
      const spread = (hue - 0.2) * 5;
      color.lerp(frost.setHSL(h + spread * dh, s + spread * ds, l + spread * dl), winter * 0.25);
    }
    // None grows in the crops or the desert, or on the plots of the village's houses. It is left out
    // once its numbers are drawn, so leaving it out moves nothing placed after it.
    if (!mown && grows(x, z)) add(dummy.matrix, color);
  }
}

const dummy = new THREE.Object3D();
const color = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const slope = new THREE.Vector3();
const leaning = new THREE.Quaternion();
const frost = new THREE.Color();
/** What a clump gone to seed leans towards, and one still green. */
const SEED = new THREE.Color('#e3ca6e');
const GREEN = new THREE.Color('#7a9c44');

/**
 * Finds the patches of long grass: a few metres to ten across, in some meadows and along the
 * edges of the woods. Every patch and every clump in it comes from one run of random numbers, so
 * finding them means growing them all, once. What is kept is small: each patch as `PATCH` numbers
 * in `data`, where the run of numbers had got to when its clumps were grown (`seeds`), so that the
 * clumps of any one patch can be grown again by themselves just as they were (see growPatch), which
 * of the clumps tried for are on ground where one can grow, a bit for each of them (`open`, those of a
 * patch starting at its number in `first`), as finding that out takes longer than all the rest, and
 * the most clumps there are within LONG_GRASS_RANGE of any one spot (`most`).
 */
export function findLongGrass() {
  const grassRandom = createRandom(6011);
  const data = [];
  const seeds = [];
  const spots = [];
  const first = [];
  const open = [];
  let tried = 0;
  // A try for every 35 square metres inside the fence, and no more than a patch for every 1580.
  let patches = 0;
  const area = Math.PI * VALLEY_RADIUS ** 2;
  for (let attempt = 0; attempt < area / 35 && patches < area / 1580; attempt++) {
    const a = grassRandom() * Math.PI * 2;
    const r = Math.sqrt(grassRandom()) * (VALLEY_RADIUS - 8);
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const meadow = smoothstep(fractalNoise(cx / 90 + 1.3, cz / 90 + 7.7, 2, 91), 0.45, 0.68);
    // The same noise as the woods: there is more of it where the woods begin.
    const woods = fractalNoise(cx / 150 + 3.3, cz / 150 + 8.1, 2, 5);
    const edge = 1 - smoothstep(Math.abs(woods - 0.42), 0, 0.08);
    // Most of it within sight of the trails and tracks, though not along them.
    const seen =
      ROAD.isNear(cx, cz, 60) ||
      CAMP_TRAIL.isNear(cx, cz, 40) ||
      onPaved(cx, cz, 50, VALLEY_PAVED) ||
      onPlacedGravel(cx, cz, 50) ||
      PLACED_TRACKS.some(track => track.path.isNear(cx, cz, 40));
    const chance = Math.max(meadow, edge * 0.8) * (seen ? 1 : 0.2);
    if (grassRandom() > chance || !isLongGrassGround(cx, cz)) continue;
    patches++;
    const hue = grassRandom() * 0.4;
    const radius = 3 + grassRandom() * 8;
    const stretch = 0.55 + grassRandom() * 0.7;
    const turn = grassRandom() * Math.PI;
    const ragged = grassRandom() * 6.3;
    const count = Math.round(radius * radius * stretch * Math.PI * 0.55);
    data.push(cx, cz, hue, radius, stretch, turn, ragged, count);
    seeds.push(grassRandom.state());
    first.push(tried);
    growClumps(
      Float64Array.of(cx, cz, hue, radius, stretch, turn, ragged, count),
      0,
      grassRandom,
      matrix => spots.push(matrix.elements[12], matrix.elements[14]),
      () => {},
      (k, x, z) => {
        const can = isLongGrassGround(x, z);
        if (can) open[(tried + k) >> 3] |= 1 << ((tried + k) & 7);
        return can;
      },
    );
    tried += count;
  }
  return {
    data: Float64Array.from(data),
    seeds: Int32Array.from(seeds),
    first: Int32Array.from(first),
    open: Uint8Array.from({ length: (tried + 7) >> 3 }, (_, k) => open[k] ?? 0),
    most: mostWithin(Float32Array.from(spots), LONG_GRASS_RANGE),
  };
}

/**
 * The clumps of patch `index` of the patches findLongGrass() found, as the scatter keeps them
 * (see scatter.js): `matrices`, 16 numbers to a clump, and `colors`, 3. Where they stand tall
 * enough for a car to lay them over is noted as they grow (see trample.js).
 */
function growPatch({ data, seeds, first, open }, index) {
  const matrices = [];
  const colors = [];
  growClumps(
    data,
    index * PATCH,
    createRandom(seeds[index]),
    (matrix, tint) => {
      matrices.push(...matrix.elements);
      colors.push(tint.r, tint.g, tint.b);
    },
    // Every clump stands higher than a car's bumper, so a car pushes it over as it does a crop.
    growsHigh,
    k => Boolean(open[(first[index] + k) >> 3] & (1 << ((first[index] + k) & 7))),
    groundColors(),
  );
  return { matrices: Float32Array.from(matrices), colors: Float32Array.from(colors) };
}

/**
 * Adds the long grass to `scatter`, a patch at a time as the camera comes near. `found` is what
 * findLongGrass() gave: loaded on a page, where it was worked out ahead of time (see compiled.js),
 * or worked out here.
 */
export function addLongGrass(scatter, found = compiled?.longGrass ?? findLongGrass()) {
  const { data } = found;
  scatter.addPatches({
    geometry: tintable(grassClumpGeometry(0.8)),
    near: LONG_GRASS_RANGE,
    material: foliageMaterial('meadow', LONG_GRASS_RANGE),
    count: data.length / PATCH,
    most: found.most,
    // A clump is at most half as wide again as its shape.
    scale: 1.5,
    // A patch reaches as far as its radius, or further the long way if it is stretched.
    where: index => ({
      x: data[index * PATCH],
      z: data[index * PATCH + 1],
      radius: data[index * PATCH + 3] * Math.max(1, data[index * PATCH + 4]),
    }),
    grow: index => growPatch(found, index),
  });
}

/**
 * One clump of long grass: seven flat blades leaning out from the middle, each with a face on both
 * sides. With `level` more than 0, the blades are lit less by the way each faces and more as the
 * ground they stand on is (wholly so at 1), as the meadow's grass is (see grass.js), so that a
 * clump is as bright as the grass round it.
 */
export function grassClumpGeometry(level = 0) {
  const blades = new PartsBuilder();
  for (let k = 0; k < 7; k++) {
    const height = 0.7 + ((k * 0.37) % 1) * 0.5;
    for (const face of [1, -1]) {
      const blade = new THREE.BufferGeometry();
      blade.setAttribute(
        'position',
        new THREE.Float32BufferAttribute([-0.065 * face, 0, 0, 0.065 * face, 0, 0, 0, height, 0], 3),
      );
      blade.computeVertexNormals();
      const spot = 0.06 + (k % 3) * 0.1;
      blades.add(blade, '#ffffff', {
        x: Math.cos(k * 2.4) * spot,
        z: Math.sin(k * 2.4) * spot,
        ry: Math.PI / 2 - k * 2.4,
        rx: 0.18 + (k % 2) * 0.17,
      });
    }
  }
  const geometry = blades.geometry();
  if (level > 0) {
    const { normal } = geometry.attributes;
    const faces = new THREE.Vector3();
    for (let i = 0; i < normal.count; i++) {
      faces.fromBufferAttribute(normal, i).multiplyScalar(1 - level);
      faces.y += level;
      faces.normalize();
      normal.setXYZ(i, faces.x, faces.y, faces.z);
    }
  }
  return geometry;
}
