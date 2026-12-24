// What stands and lies along the sand (see BEACH in layout.js): the arch the sea has cut through a rib
// of rock, which a car drives under on the wet sand, with a line of rocks running out from it and the
// stacks off the shore; the reef under the headland and the boulders at the foot of the cliffs in the
// south; the ribs of an old wooden ship half sunk in the sand; a rowing boat pulled up and forgotten;
// and trunks the sea has brought in and the sun has bleached.
import * as THREE from 'three';
import { createRandom, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { BEACH, SEA } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { terrainHeight } from '../terrain.js';
import { framer } from './frame.js';

const { onShore, finds } = BEACH;
const STRATA = ['#a08d72', '#b19c7c', '#8f8069', '#bba888', '#998a76'].map(c => new THREE.Color(c));
const WET_ROCK = new THREE.Color('#5d574c');
const WEED = new THREE.Color('#5f6a45');
const GUANO = new THREE.Color('#d9d4c6');

const roughness = (x, y, z, seed) =>
  valueNoise(x + y * 0.63, z - y * 0.41, seed) * 0.6 + valueNoise((x - y) * 2.1, (z + y) * 2.1, seed + 1) * 0.4 - 0.5;

/** The colour of the rock at a point: laid down in bands, dark and weedy where the tide reaches. */
function rockColor(x, y, z) {
  const band = y / 1.15 + 2.2 * valueNoise(x / 9, z / 9, 7501);
  const color = STRATA[((Math.floor(band) % STRATA.length) + STRATA.length) % STRATA.length].clone();
  color.multiplyScalar(0.92 + 0.16 * valueNoise(x * 0.8, z * 0.8 + y, 7502));
  const low = y - SEA.level;
  color.lerp(WEED, 0.55 * smoothstep(low, 2.1, 1.1) * smoothstep(valueNoise(x, z + y, 7503), 0.35, 0.7));
  return color.lerp(WET_ROCK, 0.75 * smoothstep(low, 1.4, 0.5));
}

/**
 * A body of rock round the line through `spine`, each { x, y, z, r } a point of it and how thick it is
 * there: many-sided, its faces broken up, and flat across the way it was laid down.
 */
function rockAlong(parts, spine, seed, { sides = 11, rough = 0.42, flat = 0.82 } = {}) {
  const at = spine.map(p => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(at, false, 'centripetal');
  const rows = Math.max(4, Math.round(curve.getLength() / 1.7));
  const rings = [];
  const [up, side, over, centre] = [0, 0, 0, 0].map(() => new THREE.Vector3());
  // One way across the whole body, square to the plane it lies in, so its rings never twist.
  const plane = new THREE.Vector3(at.at(-1).z - at[0].z, 0, at[0].x - at.at(-1).x);
  if (plane.lengthSq() < 1) plane.set(0, 0, 1);
  plane.normalize();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    curve.getPoint(t, centre);
    curve.getTangent(t, up);
    side.copy(plane);
    over.crossVectors(up, side).normalize();
    side.crossVectors(over, up).normalize();
    const u = t * (spine.length - 1);
    const k = Math.min(spine.length - 2, Math.floor(u));
    const r = spine[k].r + (spine[k + 1].r - spine[k].r) * (u - k);
    rings.push(
      Array.from({ length: sides }, (_, j) => {
        const a = ((j + (i % 2) * 0.5) / sides) * Math.PI * 2;
        const p = centre
          .clone()
          .addScaledVector(side, Math.cos(a) * r)
          .addScaledVector(over, Math.sin(a) * r * flat);
        const out = p.clone().sub(centre).normalize();
        return p.addScaledVector(out, roughness(p.x * 0.42, p.y * 0.42, p.z * 0.42, seed) * r * rough * 1.6);
      }),
    );
  }
  const triangles = [];
  const face = (a, b, c) => triangles.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < sides; j++) {
      const n = (j + 1) % sides;
      const [a, b, c, d] = [rings[i][j], rings[i][n], rings[i + 1][j], rings[i + 1][n]];
      // The rings are turned half a side from one to the next, so the faces lean by turns.
      if (i % 2) (face(a, b, d), face(a, d, c));
      else (face(a, b, c), face(b, d, c));
    }
  }
  for (const [ring, first] of [
    [rings[0], true],
    [rings[rows], false],
  ]) {
    const middle = ring.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(sides);
    for (let j = 0; j < sides; j++) {
      const [a, b] = [ring[j], ring[(j + 1) % sides]];
      if (first) face(middle, b, a);
      else face(middle, a, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles, 3));
  orient(geometry);
  geometry.computeVertexNormals();
  parts.add(geometry, rockColor);
}

/** Turns the faces of a closed body the right way out, if they were made inside out: by its volume's sign. */
function orient(geometry) {
  const p = geometry.attributes.position.array;
  let volume = 0;
  for (let i = 0; i < p.length; i += 9) {
    volume +=
      p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) -
      p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) +
      p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  }
  if (volume >= 0) return;
  for (let i = 0; i < p.length; i += 9) {
    for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  }
}

/** A stack standing in the sea, `height` above it, a little wider at its foot and at its ledges. */
function stack(parts, { x, z, r, height }, seed) {
  const lean = 0.08 * Math.sin(seed);
  rockAlong(
    parts,
    [
      { x, y: SEA.level - 6, z, r: r * 1.35 },
      { x: x + lean * height * 0.2, y: SEA.level + 0.4, z, r: r * 1.05 },
      { x: x + lean * height * 0.5, y: SEA.level + height * 0.45, z: z + 0.3, r: r * 0.86 },
      { x: x + lean * height * 0.8, y: SEA.level + height * 0.8, z: z - 0.2, r: r * 0.92 },
      { x: x + lean * height, y: SEA.level + height, z, r: r * 0.6 },
    ],
    seed,
  );
  parts.add(new THREE.IcosahedronGeometry(1, 0), GUANO, {
    x: x + lean * height,
    y: SEA.level + height,
    z,
    sx: r * 0.5,
    sy: 0.4,
    sz: r * 0.42,
  });
}

/** Where the arch stands: its two feet, `d` metres in from the waterline, and the clear way between them. */
export const ARCH = { z: finds.arch.z, land: 17, sea: -4.8, foot: 3.7, rise: 11.5 };

function arch(parts, obstacles) {
  const { z, land, sea, foot, rise } = ARCH;
  const spot = d => onShore(z, d);
  const middle = (land + sea) / 2;
  const spine = [
    { ...spot(land + 0.8), y: SEA.level - 2.5, r: foot + 0.7 },
    { ...spot(land + 0.3), y: SEA.level + 2.5, r: foot },
    { ...spot(land - 0.4), y: SEA.level + rise * 0.55, r: foot - 0.2 },
    { ...spot(land - 4), y: SEA.level + rise * 0.98, r: foot - 0.5 },
    { ...spot(middle), y: SEA.level + rise * 1.14, r: foot - 1 },
    { ...spot(sea + 4.2), y: SEA.level + rise * 0.96, r: foot - 0.7 },
    { ...spot(sea + 0.3), y: SEA.level + rise * 0.5, r: foot - 0.3 },
    { ...spot(sea), y: SEA.level + 1.5, r: foot },
    { ...spot(sea - 0.6), y: SEA.level - 4, r: foot + 0.8 },
  ];
  rockAlong(parts, spine, 7511, { sides: 13, rough: 0.34 });
  // A low shoulder of rock behind the landward foot, sinking into the sand, and from the other a
  // broken line of rocks out into the water as far as a car could wade.
  rockAlong(
    parts,
    [
      { ...spot(land), y: SEA.level + 1, r: 3.4 },
      { ...spot(land + 5), y: SEA.level + 1.3, r: 3 },
      { ...spot(land + 10), y: SEA.level + 0.2, r: 2 },
    ],
    7512,
  );
  const [a, b] = [spot(land), spot(land + 9)];
  obstacles.push({ x: a.x, z: a.z, radius: foot + 0.3 }, { ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 2.5 });
  const out = [sea, -13, -22, -31, -40];
  const heights = [3, 1.9, 2.6, 1.3, 1.8];
  rockAlong(
    parts,
    out.map((d, k) => ({ ...spot(d), z: z + (k % 2) * 1.4, y: SEA.level + heights[k] - 2.6, r: 3.1 - k * 0.15 })),
    7513,
    { rough: 0.6 },
  );
  const [c, d] = [spot(sea), spot(-40)];
  obstacles.push({ x: c.x, z: c.z, radius: foot + 0.3 }, { ax: c.x, az: c.z, bx: d.x, bz: d.z, radius: 3.2 });
}

/** The stacks off the shore, out past where a car can wade. */
const STACKS = [
  { ...onShore(1626, -56), r: 4.6, height: 13 },
  { ...onShore(1652, -70), r: 6, height: 19 },
  { ...onShore(1712, -64), r: 3.8, height: 9 },
  { ...onShore(1752, -52), r: 5.4, height: 15 },
];

/** Big rounded boulders, each its own shape, standing in the sand or the water. */
function boulder(parts, random, x, z, size, sunk = 0.25) {
  // On a slope it is bedded in as far as its lower side.
  const y = Math.max(Math.min(terrainHeight(x, z), terrainHeight(x, z - size * 0.8)), SEA.level - 1.5);
  parts.add(new THREE.IcosahedronGeometry(1, 1), rockColor, {
    x,
    y: y + size * sunk,
    z,
    sx: size * (0.9 + random() * 0.3),
    sy: size * (0.65 + random() * 0.25),
    sz: size * (0.85 + random() * 0.3),
    rx: random() * 0.5,
    ry: random() * 6.3,
  });
}

/** The reef that runs out from the foot of the headland, and boulders under the cliffs at the south end. */
function reef(parts, obstacles, random) {
  const line = [
    [1432, 908],
    [1444, 913.5],
    [1458, 915.5],
    [1473, 918],
    [1484, 919.5],
  ];
  rockAlong(
    parts,
    line.map(([x, z], k) => ({ x, y: SEA.level + [1.2, 0.2, 0.7, -0.4, 0.1][k] - 0.8, z, r: 2.9 - k * 0.2 })),
    7521,
    { rough: 0.62 },
  );
  obstacles.push({ ax: line[0][0], az: line[0][1], bx: line[2][0], bz: line[2][1], radius: 2.6 });
  obstacles.push({ ax: line[2][0], az: line[2][1], bx: line[4][0], bz: line[4][1], radius: 2.4 });
  // Hard against the foot of the cliffs, so nothing can get in behind them: heaps of what has come
  // down, big ones at the back and smaller at their feet, and bare rock between one heap and the next.
  for (const [from, count] of [
    [-27, 3],
    [-6, 4],
    [24, 3],
    [49, 5],
    [83, 3],
  ]) {
    let d = from;
    for (let k = 0; k < count; k++) {
      const size = 1.7 + random() * 2.1;
      d += size * 0.85;
      const { x } = onShore(1758, d);
      const z = BEACH.south - size * 0.3 + random() * 0.8;
      boulder(parts, random, x, z, size, 0.05);
      obstacles.push({ x, z, radius: size * 0.92 });
      if (k % 2 === 0) {
        const [bx, bz, small] = [x + size * 0.5, z - size * 0.8, size * (0.35 + random() * 0.2)];
        boulder(parts, random, bx, bz, small, 0.1);
        obstacles.push({ x: bx, z: bz, radius: small * 0.9 });
      }
      d += size * 0.75;
    }
  }
}

const TIMBER = ['#6d6153', '#7c6f5f', '#5d5347', '#8a7d6b'];

/** The wreck: a keel and its ribs, leaning over and deep in the sand at the stern, a few planks still on one side. */
function wreck(parts, obstacles, random) {
  const spot = finds.wreck;
  const ground = terrainHeight(spot.x, spot.z);
  const { at, local } = framer(spot, ground);
  const lean = 0.2;
  const length = 19;
  const wood = () => TIMBER[Math.floor(random() * TIMBER.length)];
  const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
  /** A point of the hull: `along` it, `across` and `up` in its own leaning frame, sinking towards the stern. */
  const hull = (along, across, up) => at(across * cos - up * sin, across * sin + up * cos - 0.56 + along * 0.07, along);
  const half = along => 2.55 * Math.sqrt(Math.max(0.05, 1 - (Math.abs(along) / (length / 2 + 0.8)) ** 2.4));
  /** Up one side of the hull at `along`: t from the keel to the rail. */
  const rib = (along, side, t) => {
    const w = half(along);
    return hull(along, side * w * Math.sin(Math.min(1, t * 1.25) * (Math.PI / 2)), 3.5 * t ** 1.7);
  };
  for (let along = -length / 2; along < length / 2 - 0.5; along += 2.4) {
    parts.beam(hull(along, 0, 0), hull(along + 2.45, 0, 0), 0.46, TIMBER[2], 0.55);
  }
  // The stem, curving up at the bow, and the broken sternpost.
  parts.beam(hull(length / 2 - 0.4, 0, 0), hull(length / 2 + 0.9, 0, 1.9), 0.42, TIMBER[0], 0.5);
  parts.beam(hull(length / 2 + 0.9, 0, 1.9), hull(length / 2 + 1.5, 0, 4.1), 0.36, TIMBER[1], 0.44);
  parts.beam(hull(-length / 2 + 0.1, 0, 0), hull(-length / 2 - 0.5, 0, 2.1), 0.42, TIMBER[0], 0.5);
  const STEPS = 5;
  for (let k = 0; k < 13; k++) {
    const along = -length / 2 + 0.9 + k * 1.43;
    for (const side of [-1, 1]) {
      // Broken off at different heights, more of them on the side turned up to the weather.
      const tall = side > 0 ? 0.35 + random() * 0.4 : 0.6 + random() * 0.4;
      const color = wood();
      for (let i = 0; i < STEPS; i++) {
        const [t0, t1] = [(i / STEPS) * tall, ((i + 1.04) / STEPS) * tall];
        parts.beam(rib(along, side, t0), rib(along, side, t1), 0.27, color, 0.24);
      }
    }
  }
  // The planks that have held, low down on the lee side, and one hanging loose.
  for (const [t, from, to] of [
    [0.3, 1, 11],
    [0.42, 2, 9],
    [0.54, 3, 8],
    [0.66, 5, 8],
  ]) {
    for (let k = from; k < to; k++) {
      const [a, b] = [k, k + 1].map(n => rib(-length / 2 + 0.9 + n * 1.43, -1, t));
      parts.beam(a, b, 0.09, wood(), 0.4);
    }
  }
  // The stump of the mast, and a few timbers that lie about in the hull's lee.
  parts.beam(hull(2.2, 0, 0.1), hull(2.0, 0.25, 3.6), 0.4, TIMBER[1]);
  parts.beam(hull(-3.5, -1.2, 0.35), hull(0.6, 0.9, 0.3), 0.24, TIMBER[3]);
  const [a, b] = [local(0, -length / 2 + 0.5), local(0, length / 2)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 2.9 });
}

/** An old clinker rowing boat, open, its bow at -Z, 4.4 m long, its keel at the origin's height: three planks a side, the top one pale. */
function rowingBoat(parts, matrix) {
  /** The hull's outline `t` of the way from the bow (0) to the transom (1): out to the side and up, from the keel to the rail. */
  const section = t => {
    const wide = 0.82 * (t < 0.55 ? 1 - ((0.55 - t) / 0.55) ** 2.3 : 1 - 1.1 * (t - 0.55) ** 2);
    const lift = 0.34 * Math.max(0, 1 - t * 2.2) ** 2;
    return [
      [0, lift],
      [wide * 0.62, lift * 0.9 + 0.1],
      [wide * 0.92, lift * 0.7 + 0.34],
      [wide, lift * 0.6 + 0.6],
    ];
  };
  const STATIONS = 9;
  const zAt = t => -2.2 + 4.4 * t;
  /** One strake of one side, from `k` to the next line up: a thin closed plank, bent along the hull. */
  const strake = (side, k) => {
    const positions = [];
    const at = (t, line, inside) => {
      const [x, y] = section(t)[line];
      return [side * (inside ? Math.max(0, x - 0.05) : x + 0.004), y + (inside ? 0.05 : 0), zAt(t)];
    };
    /** The plank's cross-section at a station: outside from the bottom up, then inside from the top down. */
    const ring = i => {
      const t = i / STATIONS;
      return [at(t, k, false), at(t, k + 1, false), at(t, k + 1, true), at(t, k, true)];
    };
    const quad = (a, b, c, d) => positions.push(...(side > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d]).flat());
    for (let i = 0; i < STATIONS; i++) {
      const [here, next] = [ring(i), ring(i + 1)];
      for (let n = 0; n < 4; n++) quad(here[n], next[n], next[(n + 1) % 4], here[(n + 1) % 4]);
    }
    const [bow, stern] = [ring(0), ring(STATIONS)];
    quad(...bow);
    quad(stern[3], stern[2], stern[1], stern[0]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    orient(geometry);
    geometry.computeVertexNormals();
    return geometry;
  };
  const boat = new PartsBuilder({ bevel: 0.02 });
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      boat.add(strake(side, k), ['#87402f', '#9c4a3a', '#c9bda3'][k]);
    }
    for (let i = 0; i < STATIONS; i++) {
      const [from, to] = [i / STATIONS, (i + 1) / STATIONS].map(t => {
        const [x, y] = section(t)[3];
        return { x: side * x, y, z: zAt(t) };
      });
      boat.beam(from, to, 0.08, '#8a7355');
    }
    // The oars, shipped, laid along the seats.
    boat.box(0.07, 0.06, 2.9, '#b3a184', { x: side * 0.2, y: 0.52, z: 0.25, ry: side * 0.05 });
    boat.box(0.19, 0.04, 0.7, '#b3a184', { x: side * 0.27, y: 0.53, z: 1.65, ry: side * 0.05 });
  }
  boat.box(1.24, 0.5, 0.07, '#7d694f', { y: 0.34, z: 2.18 });
  boat.box(0.09, 0.75, 0.12, '#6f5b43', { y: 0.55, z: -2.2, rx: 0.12 });
  for (const [z, width] of [
    [-0.95, 1.18],
    [0.35, 1.54],
    [1.5, 1.44],
  ])
    boat.box(width, 0.06, 0.3, '#a08a68', { y: 0.45, z });
  // Sand has blown in over the floor of it.
  boat.box(0.9, 0.12, 2.9, '#d8c496', { y: 0.14, z: 0.4 });
  for (const part of boat.parts) parts.parts.push(part.applyMatrix4(matrix));
}

/** The rowing boat, over on its side a little, its oars shipped and the sand blown up against it. */
function boat(parts, obstacles) {
  const spot = finds.boat;
  const { local } = framer(spot);
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(spot.x, terrainHeight(spot.x, spot.z) - 0.14, spot.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, spot.rotation, 0.2, 'YXZ')),
    new THREE.Vector3(1.1, 1.1, 1.1),
  );
  rowingBoat(parts, matrix);
  const [a, b] = [local(0, -1.9), local(0, 1.7)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.05 });
  // The iron ring its rope was tied to, on a post half buried.
  const post = local(1.1, -3.1);
  parts.box(0.22, 0.7, 0.22, '#8b7d69', { ...post, y: terrainHeight(post.x, post.z) + 0.25, rz: 0.12 });
  obstacles.push({ ...post, radius: 0.2 });
}

/** Bleached trunks, each { z, d, length, turn }: with the stubs of their branches and a torn plate of roots. */
const TRUNKS = [
  { z: 1112, d: 36, length: 6.5, turn: 0.5 },
  { z: 1249, d: 30, length: 5, turn: 2.4 },
  { z: 1322, d: 46, length: 7.5, turn: 1.2 },
  { z: 1481, d: 38, length: 6, turn: 0.2 },
  { z: 1548, d: 63, length: 5.5, turn: 1.9 },
  { z: 1686, d: 60, length: 7, turn: 2.8 },
];
function trunks(parts, obstacles, random) {
  for (const { z, d, length, turn } of TRUNKS) {
    const { x } = onShore(z, d);
    const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
    const end = t => {
      const [px, pz] = [x + dx * t, z + dz * t];
      return { x: px, y: terrainHeight(px, pz) + 0.24, z: pz };
    };
    const [a, b] = [end(-length / 2), end(length / 2)];
    const pale = ['#c4b9a6', '#b5a994', '#cfc6b5'][Math.floor(random() * 3)];
    const lie = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
    parts.add(
      new THREE.CylinderGeometry(0.24, 0.4, length, 8),
      pale,
      new THREE.Matrix4().compose(
        new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.06, (a.z + b.z) / 2),
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), lie),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    for (let k = 0; k < 5; k++) {
      const angle = (k / 5) * Math.PI * 2 + random();
      const out = 0.55 + random() * 0.45;
      parts.beam(
        a,
        {
          x: a.x - dx * 0.35 + dz * Math.cos(angle) * out,
          y: a.y + 0.25 + Math.sin(angle) * out * 0.8,
          z: a.z - dz * 0.35 - dx * Math.cos(angle) * out,
        },
        0.14,
        pale,
      );
    }
    for (const t of [0.05, 0.28]) {
      const from = end(length * t);
      const lean = random() < 0.5 ? 1 : -1;
      parts.beam(from, { x: from.x + dz * lean * 0.7, y: from.y + 0.7, z: from.z - dx * lean * 0.7 }, 0.13, pale);
    }
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.5 });
  }
}

/** Builds it all at once (see beachRockSlices). */
export const buildBeachRocks = (group, obstacles) => runToEnd(beachRockSlices(group, obstacles));

/** Builds the rocks and what lies on the sand, yielding between them so it can be built a slice at a time (see core/slices.js). */
export function* beachRockSlices(group, obstacles) {
  const random = createRandom(7531);
  const rocks = new PartsBuilder();
  arch(rocks, obstacles);
  yield 'arch';
  STACKS.forEach((spot, k) => stack(rocks, spot, 7541 + k * 3));
  obstacles.push(...STACKS.map(({ x, z, r }) => ({ x, z, radius: r * 1.5 })));
  yield 'stacks';
  reef(rocks, obstacles, random);
  group.add(rocks.mesh());
  yield 'reef';
  const old = new PartsBuilder({ bevel: 0.03 });
  wreck(old, obstacles, random);
  yield 'wreck';
  boat(old, obstacles);
  trunks(old, obstacles, random);
  group.add(old.mesh());
}
