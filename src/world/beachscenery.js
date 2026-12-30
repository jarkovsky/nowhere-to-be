// What grows on the beach and what the sea has left there (see BEACH in layout.js): the pine wood its
// road comes down through, and more pines over the hills behind; marram on the dunes, bending in the
// wind; and along the sand shells, small stones and sticks of driftwood, all too small to feel under
// the wheels. Its numbers are its own, so nothing else moves for it.
import * as THREE from 'three';
import { createRandom, fractalNoise, smoothstep } from '../core/math.js';
import { BEACH, NEWTOWN, SEA, polygonDistance } from './layout.js';
import { beachTakes, firmTo, marramAt, sandness } from './beachground.js';
import { PartsBuilder, tintable } from './build.js';
import { foliageMaterial } from './detail.js';
import { sweep } from './landmarks/timber.js';
import { terrainHeight } from './terrain.js';

/** Where it lies, for building it once the game is under way (see far in scenery.js). */
export const BEACH_REACH = {
  x: BEACH.x,
  z: BEACH.z,
  radius: BEACH.reach,
  beyond: (x, z) => polygonDistance(BEACH.outline, x, z),
};

/** How far off the marram, and the small things on the sand, are drawn. */
const MARRAM_RANGE = 150;
const LITTER_RANGE = 70;

const { road, tracks, parking, turning, finds } = BEACH;
const ways = Object.values(tracks);
/** What is kept clear among the pines, and how far round each. */
const clearings = [
  { ...parking, r: parking.radius + 6.5 },
  { ...turning, r: turning.radius + 2 },
  { ...finds.lighthouse, r: 14 },
];

/** True on or close by something that stands on the sand: people, the hut, a boat. */
const onFinds = (x, z) =>
  [...finds.parasols, finds.hut, finds.castle, finds.camper, finds.fire, finds.boat, finds.wreck, finds.arch]
    .filter(Boolean)
    .some(spot => Math.hypot(x - (spot.x ?? BEACH.onShore(spot.z, 6).x), z - spot.z) < 13);

/** True where something `room` metres round may stand: off the road, the tracks and the places to stop. */
const isClear = (x, z, room) =>
  !road.isNear(x, z, 5 + room) &&
  !ways.some(path => path.isNear(x, z, 3 + room)) &&
  !clearings.some(c => Math.hypot(x - c.x, z - c.z) < c.r + room);

/** A leaf that bends over: `wide` at its root, up to `top` by way of `knee`, seen from both sides. */
function leaf(parts, [x, y, z], [nx, nz], wide, knee, top) {
  const [left, right] = [-1, 1].map(side => [x + nx * wide * side, y, z + nz * wide * side]);
  const [kl, kr] = [-0.7, 0.7].map(side => [knee[0] + nx * wide * side, knee[1], knee[2] + nz * wide * side]);
  const faces = [left, right, kr, left, kr, kl, kl, kr, top];
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute([...faces, ...faces.toReversed()].flat(), 3));
  shape.computeVertexNormals();
  parts.add(shape, '#ffffff');
}

/** A tuft of marram: long narrow blades out of one root, each bending over at its end, most of them the one way as the wind has them. */
function marramGeometry() {
  const parts = new PartsBuilder();
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const height = 0.68 + ((k * 0.37) % 1) * 0.5;
    const lean = 0.12 + (k % 3) * 0.12;
    const from = 0.05 * (k % 4);
    const root = [dx * from, 0, dz * from];
    const knee = [root[0] + dx * lean * 0.6 + 0.04, height * 0.68, root[2] + dz * lean * 0.6];
    const top = [knee[0] + dx * lean * 1.1 + 0.17, height * (0.9 - lean * 0.3), knee[2] + dz * lean * 1.1 + 0.05];
    leaf(parts, root, [-dz, dx], 0.024, knee, top);
  }
  return tintable(parts.geometry());
}

/** The same tuft from far off, where the bend in a blade can't be made out: a few plain ones, a little broader. */
function farMarramGeometry() {
  const parts = new PartsBuilder();
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + 0.4;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const [root, wide] = [0.05 * k, 0.034];
    const [left, right] = [-1, 1].map(side => [dx * root - dz * wide * side, 0, dz * root + dx * wide * side]);
    const top = [dx * (root + 0.24) + 0.15, 0.68 + ((k * 0.37) % 1) * 0.4, dz * (root + 0.24) + 0.05];
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute([left, right, top, right, left, top].flat(), 3));
    shape.computeVertexNormals();
    parts.add(shape, '#ffffff');
  }
  return tintable(parts.geometry());
}

/** Half a cockle or a scallop, lying hollow side down: ribs fanned out from its hinge, scalloped at the rim. */
function shellGeometry() {
  const RIBS = 6;
  const points = [];
  const at = (k, r) => {
    const a = ((k / (RIBS * 2)) * 1.24 - 0.12) * Math.PI;
    const rib = k % 2 ? 1 : 0.88;
    return [
      Math.cos(a) * r * rib * 0.12,
      0.012 + 0.05 * Math.sin(r * 2.2) * rib - (r > 0.9 ? 0.012 : 0),
      Math.sin(a) * r * rib * 0.12 - 0.05,
    ];
  };
  for (let k = 0; k < RIBS * 2; k++) {
    points.push(...at(0, 0), ...at(k + 1, 0.55), ...at(k, 0.55));
    points.push(...at(k, 0.55), ...at(k + 1, 0.55), ...at(k + 1, 1), ...at(k, 0.55), ...at(k + 1, 1), ...at(k, 1));
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.computeVertexNormals();
  return shape;
}

/**
 * What lies on the sand: a cockle's shell, a razor shell, a round stone, a crooked stick, and a heap of the
 * brown weed that marks where the tide got to: [each a geometry].
 */
function litterGeometries() {
  const one = build => tintable(build(new PartsBuilder()).geometry());
  const stick = (points, radius) => sweep(points, { radius, sides: 4, color: '#ffffff', worn: 0.12 });
  return [
    one(p => p.add(shellGeometry(), '#ffffff')),
    one(p => p.box(0.3, 0.025, 0.05, '#ffffff', { y: 0.015 }).box(0.26, 0.02, 0.02, '#c9b9a2', { y: 0.03 })),
    one(p => p.add(new THREE.SphereGeometry(0.1, 7, 4), '#ffffff', { y: 0.02, sx: 1.25, sy: 0.5, rz: 0.06 })),
    one(p =>
      p
        .add(
          stick(
            [
              [-0.48, 0.03, 0.03],
              [-0.2, 0.05, -0.03],
              [0.12, 0.045, 0.02],
              [0.34, 0.06, -0.05],
              [0.5, 0.03, -0.02],
            ],
            [0.03, 0.042, 0.036, 0.026, 0.01],
          ),
        )
        .add(
          stick(
            [
              [0.1, 0.045, 0.02],
              [0.24, 0.07, 0.13],
              [0.4, 0.11, 0.2],
            ],
            [0.026, 0.02, 0.007],
          ),
        ),
    ),
    one(p => {
      // A low torn mat of it, and a few thin straps thrown out over the sand.
      const low = (sx, sz, x, z, ry) =>
        p.add(new THREE.ConeGeometry(1, 0.07, 7, 1, true), '#ffffff', { sx, sz, x, z, ry, y: 0.03 });
      low(0.24, 0.13, 0, 0, 0.2);
      low(0.15, 0.09, 0.27, 0.09, 1.1);
      low(0.12, 0.08, -0.26, -0.07, 2.2);
      for (const [a, long] of [
        [0.5, 0.46],
        [2.2, 0.4],
        [3.6, 0.5],
        [5.2, 0.34],
      ]) {
        const [dx, dz] = [Math.cos(a), Math.sin(a)];
        const out = (r, y, side = 0) => [dx * r - dz * side, y, dz * r + dx * side];
        leaf(p, out(0.08, 0.05), [-dz, dx], 0.018, out(long * 0.7, 0.028, 0.06), out(long, 0.008, 0.16));
      }
      return p;
    }),
  ];
}
const LITTER = [
  ['#f1e3d3', '#e9c9b4', '#d9cfc4', '#c9a58c'],
  ['#d8cbb5', '#b7a68e'],
  ['#8f8d88', '#b3aca0', '#6f7173', '#c7bfb0'],
  ['#b3a48d', '#9c8d78'],
  ['#7d6d40', '#8a7444', '#69633c'],
];

const placement = new THREE.Object3D();
function placed(x, z, scale, turn, sink = 0, sy = 1) {
  placement.position.set(x, terrainHeight(x, z) - sink * scale, z);
  placement.rotation.set(0, turn, 0);
  placement.scale.set(scale, scale * sy, scale);
  placement.updateMatrix();
  return placement.matrix.clone();
}

const steepness = (x, z) => {
  const h = terrainHeight(x, z);
  return Math.hypot(terrainHeight(x + 1.5, z) - h, terrainHeight(x, z + 1.5) - h) / 1.5;
};

/**
 * Scatters all of it over the beach, a slice at a time (see core/slices.js), with the trunks a car
 * can reach added to `obstacles`. `pines` makes the shape of a pine 'near' by and 'far' off.
 */
export function* buildBeachScenery(scatter, obstacles, pines) {
  const random = createRandom(7401);

  // The pines: an open wood between the cleft and the dunes, with room to drive between any two of
  // them, straggling out along the backs of the dunes, and closer together up the hills where no car goes.
  const wood = [];
  const standing = [];
  for (let gx = 1130; gx < 1440; gx += 6.5) {
    for (let gz = 680; gz < 1800; gz += 6.5) {
      const [x, z] = [gx + (random() - 0.5) * 6, gz + (random() - 0.5) * 6];
      const [chance, size, tall, turn, hue] = [random(), random(), random(), random(), random()];
      if (!beachTakes(x, z) || NEWTOWN.outside(x, z) < 6 || !isClear(x, z, 1.5)) continue;
      const out = polygonDistance(BEACH.outline, x, z);
      // Nor on the headland's seaward half or the sand under it, where the wind has them all.
      if (z < 965 && x > (z < 906 ? 1308 : 1332)) continue;
      const inCleft = z < 925 && road.isNear(x, z, BEACH.neck.width + 1.5);
      const reached = out < 0 || inCleft;
      if (reached && (inCleft || out > -6)) continue;
      const open = smoothstep(z, 1010, 1130);
      const groves = smoothstep(fractalNoise(x / 60 + 2, z / 60, 2, 7403), 0.42, 0.6);
      const share = reached
        ? sandness(x, z) > 0.4
          ? 0
          : 0.85 * (1 - open)
        : 0.75 * (1 - open * 0.7) * (0.3 + 0.7 * groves);
      if (chance > share || steepness(x, z) > 1.45) continue;
      yield 'pines';
      if (reached) {
        if (standing.some(o => Math.hypot(o.x - x, o.z - z) < 6.6)) continue;
        standing.push({ x, z });
        obstacles.push({ x, z, radius: 0.34 });
      }
      const scale = 0.85 + size * 0.55;
      const matrix = placed(x, z, scale, turn * 6.3, 0.2, 0.95 + tall * 0.3);
      wood.push({ matrix, color: new THREE.Color().setHSL(0.24 + hue * 0.05, 0.27 + tall * 0.08, 0.25 + size * 0.08) });
    }
    yield 'pines';
    if (Math.round(gx / 6.5) % 12 === 0) yield 'pines';
  }
  yield* scatter.addSlices({
    geometry: pines('near'),
    far: pines('far'),
    near: 130,
    // The hills hide it from further off than this.
    range: 1000,
    cell: 480,
    material: foliageMaterial('boughs'),
    items: wood,
  });
  yield 'wood';

  // The marram, thickest on the crests, in clumps, and off the tracks.
  const tufts = [];
  for (let gz = 930; gz < 1762; gz += 1.7) {
    const shore = BEACH.shoreAt(gz);
    for (let gx = BEACH.backAt(gz); gx < shore - 60; gx += 1.7) {
      const [x, z] = [gx + (random() - 0.5) * 1.7, gz + (random() - 0.5) * 1.7];
      const [chance, size, turn, hue] = [random(), random(), random(), random()];
      if (chance > 0.62 * marramAt(x, z) || sandness(x, z) < 0.5 || !isClear(x, z, -1.2)) continue;
      const matrix = placed(x, z, 0.75 + size * 0.7, turn * 6.3, 0.05);
      tufts.push({
        matrix,
        color: new THREE.Color().setHSL(0.16 + hue * 0.05, 0.3 + size * 0.12, 0.42 + chance * 0.2),
      });
    }
    if (Math.round(gz) % 100 < 2) yield 'marram';
  }
  // Below the dunes it has a hold here and there on the open sand too, in drifts drawn out along the wind,
  // thick in the middle of each and a few tufts round it. These are by a chance of their own.
  const own = createRandom(7411);
  for (let k = 0; k < 150; k++) {
    const z = 960 + own() * 770;
    const d = 40 + own() ** 0.6 * (BEACH.widthAt(z) - 38);
    const [size, many] = [1.2 + own() * 2.6, 6 + Math.floor(own() * 20)];
    const middle = BEACH.onShore(z, d);
    yield 'marram';
    for (let n = 0; n < many; n++) {
      const [turn, r] = [own() * 6.3, own() ** 0.8 * size];
      const [x, zz] = [middle.x + Math.cos(turn) * r * 0.8, middle.z + Math.sin(turn) * r * 1.5];
      const [scale, face, hue] = [0.6 + own() * 0.6, (own() - 0.5) * 1.6, own()];
      if (sandness(x, zz) < 0.6 || terrainHeight(x, zz) < SEA.level + 0.7 || !isClear(x, zz, 0) || onFinds(x, zz))
        continue;
      tufts.push({
        matrix: placed(x, zz, scale * (1.15 - (0.4 * r) / size), face, 0.05),
        color: new THREE.Color().setHSL(0.15 + hue * 0.05, 0.32, 0.45 + own() * 0.14),
      });
    }
  }
  yield 'marram';
  yield* scatter.addSlices({
    geometry: marramGeometry(),
    far: farMarramGeometry(),
    near: 42,
    range: MARRAM_RANGE,
    shadows: false,
    material: foliageMaterial('grass', MARRAM_RANGE),
    items: tufts,
  });

  // The line the last high tide left along the sand, of shells, stones and sticks, and a few more anywhere.
  const litter = [];
  for (let k = 0; k < 2600; k++) {
    const z = 925 + random() * 830;
    const line = firmTo(z) + 6 + 2.5 * Math.sin(z / 9);
    const d = random() < 0.75 ? line + (random() - 0.5) * 5 : 3 + random() * 75;
    const { x } = BEACH.onShore(z, d);
    const kind = random();
    const shape = kind < 0.45 ? 0 : kind < 0.6 ? 1 : kind < 0.85 ? 2 : 3;
    const [scale, turn, tone] = [0.7 + random() * 0.9, random() * 6.3, random()];
    if (sandness(x, z) < 0.6) continue;
    const colors = LITTER[shape];
    litter.push({
      matrix: placed(x, z, scale, turn),
      color: new THREE.Color(colors[Math.floor(tone * colors.length)]),
      shape,
    });
  }
  yield 'marram';
  // And the weed it brought, in broken heaps along the same line, with a fainter one from the tide before.
  const tide = createRandom(7412);
  for (let k = 0; k < 900; k++) {
    const z = 925 + tide() * 830;
    const older = tide() < 0.3;
    const thick = fractalNoise(z / 14, older ? 8 : 3, 2, 7413);
    const [off, scale, turn, tone] = [tide() - 0.5, 0.5 + tide() * 0.8, tide() * 6.3, tide()];
    if (tide() > smoothstep(thick, 0.38, 0.62)) continue;
    const { x } = BEACH.onShore(z, firmTo(z) + (older ? 14 : 5.4) + 2.5 * Math.sin(z / 9) + off * 2.2);
    if (sandness(x, z) < 0.6) continue;
    litter.push({
      matrix: placed(x, z, scale, turn),
      color: new THREE.Color(LITTER[4][Math.floor(tone * 3)]),
      shape: 4,
    });
  }
  yield 'marram';
  yield* scatter.addSlices({
    geometry: litterGeometries(),
    near: LITTER_RANGE,
    shadows: false,
    material: foliageMaterial('trees'),
    items: litter,
  });
  yield 'litter';
}
