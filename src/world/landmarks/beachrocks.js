// What stands and lies along the sand (see BEACH in layout.js): the arch the sea has cut through a rib
// of rock, which a car drives under on the wet sand, with a line of rocks running out from it and the
// stacks off the shore; the reef under the headland and the boulders at the foot of the cliffs in the
// south; the ribs of an old wooden ship half sunk in the sand; a rowing boat pulled up and forgotten;
// and trunks the sea has brought in and the sun has bleached.
import * as THREE from 'three';
import { createRandom, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { BEACH, SEA } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { boulderGeometry, rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { TIDE, along, bedColor, bedsOf, cutTo, rockSlices, roundMax, stackSlices } from './seastone.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { lying, setDown, stretched } from './setdown.js';

const { onShore, finds } = BEACH;

/** Where the arch stands: its two feet, `d` metres in from the waterline, and how high the way between them is. */
export const ARCH = { z: finds.arch.z, land: 17, sea: -4.8, foot: 3.7, rise: 11 };

/** Barnacles: small pale cones in patches on the faces of a foot, each on the rock's own skin. */
function barnacles(parts, rock, random, count, low, high) {
  const { position, normal } = rock.attributes;
  const shell = new THREE.ConeGeometry(1, 1.1, 4);
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  const [turn, up, place] = [new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Matrix4()];
  const spots = [];
  for (let i = 0; i < position.count; i += 3) {
    const y = position.getY(i) - SEA.level;
    if (y > low && y < high && Math.abs(normal.getY(i)) < 0.6) spots.push(i);
  }
  for (let k = 0; k < count && spots.length; k++) {
    const i = spots[Math.floor(random() * spots.length)];
    // A few together, anywhere on the one face.
    for (let own = 0; own < 4; own++) {
      let [u, v] = [random(), random()];
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      const mix = axis =>
        position.array[i * 3 + axis] * (1 - u - v) +
        position.array[(i + 1) * 3 + axis] * u +
        position.array[(i + 2) * 3 + axis] * v;
      p.set(mix(0), mix(1), mix(2));
      if (p.y - SEA.level > high + 0.2) continue;
      n.fromBufferAttribute(normal, i);
      turn.setFromUnitVectors(up, n);
      const size = 0.07 + random() * 0.08;
      parts.add(
        shell,
        k % 3 ? '#cfc8b4' : '#b3ab97',
        place.compose(p.addScaledVector(n, size * 0.35), turn, n.set(size, size, size)),
      );
    }
  }
}

/**
 * The arch: a rib of the cliff's own rock that the sea has cut a way through, the one mass from foot to
 * foot. It is highest to the land, where it slopes away in a shoulder into the sand, and ends over the
 * water in a blunt nose, cut in under at the tide.
 */
function* arch(parts, obstacles, random) {
  const { z, land, sea, foot, rise } = ARCH;
  /** Where the rock ends at the height `h`, in to the land and out to the sea, and how high its top is at `u`. */
  const inner = along([
    [-2, 27.4],
    [1.4, 26.4],
    [3.4, 23.4],
    [7, 22.3],
    [11.5, 21.2],
    [16, 18.4],
    [18, 15],
  ]);
  const outer = along([
    [-3, -9.6],
    [0.6, -8.5],
    [2, -7.7],
    [4.4, -8.3],
    [8, -9.9],
    [12, -9.3],
    [15, -6.2],
  ]);
  const top = along([
    [-9, 13],
    [-5.5, 14.8],
    [-1, 15.3],
    [4, 14.5],
    [8, 15.2],
    [11.5, 17.3],
    [15.5, 17.9],
    [21, 15.6],
  ]);
  /** Half as thick as it is through: worn in at the tide, stout over it, and thinner again over the way through. */
  const thick = along([
    [-2, 3.9],
    [0.8, 3.5],
    [2.2, 3.35],
    [5, 3.95],
    [9, 4.15],
    [13, 3.6],
    [17.5, 2.7],
  ]);
  const cuts = [
    [[-0.55, 0.42, -0.8], 12.2],
    [[0.62, 0.3, -0.75], 17.6],
    [[-0.2, 0.75, 0.8], 14.2],
    [[0.8, 0.5, 0.62], 23.9],
    [[-0.85, 0.1, 0.6], 10],
  ];
  const middle = (land + sea) / 2;
  const solid = (u, h, v, out) => {
    // The way through: a round vault a little out of true, wider at the tide.
    const t = Math.abs(u - middle + 0.1 + 0.09 * Math.max(0, h)) / (7.35 + 0.35 * Math.exp(-(((h - 2.2) / 1.3) ** 2)));
    const way = ((t ** 2.4 + (Math.max(0, h) / rise) ** 2.2) ** (1 / 2.3) - 1) * 7.6;
    const ends = roundMax(u - inner(h), outer(h) - u, 0.5) - out;
    const low = 0.9 * smoothstep(u, 20.5, 23.5);
    const waist = 0.55 * Math.exp(-(((u - middle + 1) / 5) ** 2)) * smoothstep(h, 9, 12);
    const sides = roundMax(Math.abs(v) - thick(h) + low + waist - out, ends, 1.4);
    const f = roundMax(roundMax(sides, h - top(u), 0.7), -way - 0.5 * out, 0.8);
    return cutTo(f, cuts, u, h, v);
  };
  const [from, lean] = [onShore(z, 0).x, onShore(z, 1).x - onShore(z, 0).x];
  const rock = yield* rockSlices({
    ground: terrainHeight,
    box: [-12.5, 29.5, -5.6, 5.6],
    beds: ARCH_BEDS,
    solid,
    place: (u, h, v) => [from + lean * u, SEA.level + h, z + v],
    cell: 1.06,
    // The beds dip a little out to the sea, all of them together.
    dip: [0.05, 0.02],
    lump: 0.5,
    size: 4.6,
    seed: 11,
    turf: 15,
  });
  parts.add(rock);
  yield 'arch';
  barnacles(parts, rock, random, 28, 1, TIDE);
  // What has fallen from it lies against the shoulder and the foot out in the water.
  for (const [d, off, size, sunk] of [
    [21.6, -3.5, 1.5, 0.2],
    [24.4, -2.9, 0.85, 0.1],
    [25.2, 2.9, 1.25, 0.15],
    [-9.6, -3.1, 1.7, 0.75],
    [-8.4, 3.6, 1.2, 0.7],
  ]) {
    const { x } = onShore(z, d);
    yield 'arch';
    boulder(parts, random, x, z + off, size, sunk);
    yield 'arch';
    if (d > 0) obstacles.push({ x, z: z + off, radius: size * 0.92 });
  }
  const [a, b] = [onShore(z, land), onShore(z, land + 7.6)];
  obstacles.push({ x: a.x, z: a.z, radius: foot + 0.3 }, { ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 2.9 });
  yield 'arch';
  // From the other foot a broken reef of the same beds runs out into the water as far as a car could wade.
  parts.add(
    yield* reefSlices({
      long: 33,
      top: along([
        [0, 1.6],
        [4, 2.3],
        [8, 1.1],
        [11.5, 0.7],
        [15, 2.4],
        [20, 1.4],
        [23, -0.3],
        [27, 1.5],
        [32, 0.4],
      ]),
      wide: along([
        [0, 2.9],
        [6, 3.3],
        [11, 2.5],
        [16, 3.3],
        [23, 2.1],
        [27, 2.9],
        [32, 1.4],
      ]),
      place: (u, h, v) => [from + lean * (-7.6 - u), SEA.level + h, z + v + 0.5 * Math.sin(u * 0.22)],
      dip: 0.24,
      seed: 21,
    }),
  );
  const [c, e] = [onShore(z, sea), onShore(z, -40)];
  obstacles.push({ x: c.x, z: c.z, radius: foot + 0.3 }, { ax: c.x, az: c.z, bx: e.x, bz: e.z, radius: 3.2 });
}

/** The beds of the arch, from under the sand to its top: massive ones, with a few thin ones over the tide's mark and under its roof. */
const ARCH_BEDS = [
  [-6, 0.1],
  [0.7, 0.3, 0.2],
  [2.9, -0.2, 0.35],
  [3.6, 0.1, 0.2],
  [5.4, 0.2, 0.3],
  [9.2, -0.15, 0.4],
  [9.9, 0.05, 0.25],
  [12.6, 0.25, 0.45],
  [14.3, -0.35, 0.35],
  [15, 0, 0.3],
  [16.6, -0.25, 0.3],
].map(([from, out, deep = 0], k, all) => ({ from, to: all[k + 1]?.[0] ?? 20, out, deep }));

/**
 * A reef: a low back of rock `long` metres from end to end whose beds stand up aslant, `dip` metres up for
 * each metre along, so that it goes up in steps to one end and ends in a little cliff, again and again.
 * `top` and `wide` give its height over the sea and half its width, by how far along it is.
 */
function* reefSlices({ long, top, wide, place, dip, seed, deep = 3 }) {
  const low = Math.min(0, dip * long);
  return yield* rockSlices({
    ground: terrainHeight,
    box: [-2.4, long + 2.4, -5, 5],
    beds: bedsOf(-deep - 1 - Math.max(0, dip * long), 3.6 - low, 1.9, seed, { out: 0.8, deep: 0.5 }),
    solid: (u, h, v, out) => {
      const t = top(u) + out;
      // Wider under the water, and one side of it steeper.
      const side = Math.abs(v) - wide(u) - 0.35 * Math.max(0, t - h) - 0.1 * v - out;
      return roundMax(roundMax(side, h - t + 0.12 * v, 0.7), Math.max(-u, u - long), 1.5);
    },
    place,
    cell: 1.5,
    tall: 1.5,
    plain: true,
    dip: [dip, 0.08],
    lump: 0.7,
    size: 3.4,
    seed,
  });
}

/** The stacks off the shore, out past where a car can wade. */
const STACKS = [
  { ...onShore(1626, -56), r: 4.8, height: 12.5, turn: 0.4, side: { u: 5, v: 1.5, r: 3, height: 5.5 } },
  { ...onShore(1652, -70), r: 6.2, height: 20, turn: 2.1, oblong: 0.72, side: { u: -5.5, v: 1, r: 3.8, height: 12.5 } },
  { ...onShore(1712, -64), r: 4.2, height: 8.5, turn: 1.2, oblong: 0.9 },
  { ...onShore(1752, -52), r: 5.8, height: 15.5, turn: 0.2, oblong: 0.7, side: { u: 6, v: -0.5, r: 3.4, height: 8 } },
];

const color = new THREE.Color();
/** A block that has come down from the cliff, lying as it fell, standing in the sand or the water: the shape of any boulder, in the cliff's own stone with its beds still to be seen. */
function boulder(parts, random, x, z, size, sunk = 0.25) {
  // On a slope it is bedded in as far as its lower side.
  const y = Math.max(Math.min(terrainHeight(x, z), terrainHeight(x, z - size * 0.8)), SEA.level - 1.5);
  const seed = Math.round(size * 97);
  const shape = boulderGeometry(seed, { detail: size > 2.6 ? 2 : 1, moss: 0, root: 0.8 });
  const wide = [size * (0.95 + random() * 0.2), size * (1.0 + random() * 0.35), size * (0.9 + random() * 0.2)];
  const place = {
    x,
    y: y + size * sunk,
    z,
    rx: (random() - 0.5) * 0.45,
    rz: 0.22 * Math.sin(size * 40),
    ry: random() * 6.3,
    sx: wide[0],
    sy: wide[1],
    sz: wide[2],
  };
  const { position, normal } = shape.attributes;
  const shade = shape.attributes.color;
  const grey = i => (shade.getX(i) + shade.getY(i) + shade.getZ(i)) / 3;
  const most = Math.max(...Array.from({ length: shade.count }, (_, i) => grey(i)));
  for (let i = 0; i < position.count; i++) {
    // Two or three beds up the height of it, each its own colour, at a slant.
    const h = position.getY(i) + 0.22 * position.getX(i);
    const bed = seed + Math.floor(h * 2.6);
    bedColor(color, x + position.getX(i) * size, place.y + position.getY(i) * wide[1], z + position.getZ(i) * size, {
      bed,
      up: normal.getY(i),
    });
    color.multiplyScalar(0.94 * (0.3 + (0.7 * grey(i)) / most));
    shade.setXYZ(i, color.r, color.g, color.b);
  }
  // Without the faces under the sand, which nobody ever sees.
  const { rx, ry, rz, sx, sy, sz } = place;
  const at = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))
    .scale(new THREE.Vector3(sx, sy, sz))
    .setPosition(x, place.y, z);
  const point = new THREE.Vector3();
  const hidden = Array.from({ length: position.count }, (_, i) => {
    point.fromBufferAttribute(position, i).applyMatrix4(at);
    return point.y < terrainHeight(point.x, point.z) - 0.3;
  });
  const [order, seen] = [shape.index.array, []];
  for (let i = 0; i < order.length; i += 3) {
    const face = [order[i], order[i + 1], order[i + 2]];
    if (!face.every(k => hidden[k])) seen.push(...face);
  }
  shape.setIndex(seen);
  parts.add(shape, null, place);
}

/** The reef that runs out from the foot of the headland, and boulders under the cliffs at the south end. */
function* reef(parts, obstacles, random) {
  const line = [
    [1432, 908],
    [1445, 911.75],
    [1458, 915.5],
    [1471, 917.5],
    [1484, 919.5],
  ];
  const aside = along(line);
  parts.add(
    yield* reefSlices({
      long: 55,
      top: along([
        [0, 3.2],
        [5, 2.6],
        [11, 1.4],
        [16, 2.2],
        [22, 1],
        [27, 2],
        [33, 0.9],
        [38, -0.2],
        [43, 1.4],
        [49, 0.9],
        [54, 0],
      ]),
      wide: along([
        [0, 3],
        [14, 2.4],
        [20, 2.9],
        [30, 2.3],
        [38, 1.7],
        [44, 2.4],
        [54, 1.2],
      ]),
      place: (u, h, v) => [line[0][0] - 1 + u, SEA.level + h, aside(line[0][0] - 1 + u) + v],
      dip: -0.2,
      seed: 34,
    }),
  );
  obstacles.push({ ax: line[0][0], az: line[0][1], bx: line[2][0], bz: line[2][1], radius: 2.6 });
  obstacles.push({ ax: line[2][0], az: line[2][1], bx: line[4][0], bz: line[4][1], radius: 2.4 });
  yield 'reef';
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
      yield 'reef';
      boulder(parts, random, x, z, size, 0.05);
      yield 'reef';
      obstacles.push({ x, z, radius: size * 0.92 });
      if (k % 2 === 0) {
        const [bx, bz, small] = [x + size * 0.5, z - size * 0.8, size * (0.35 + random() * 0.2)];
        boulder(parts, random, bx, bz, small, 0.1);
        obstacles.push({ x: bx, z: bz, radius: small * 0.9 });
      }
      d += size * 0.75;
    }
    yield 'reef';
  }
}

/** The wreck: the stem and the stumps of its ribs, lying as the sand does (models/shipwreck.py). */
function wreck(parts, obstacles) {
  const { x, z, rotation } = finds.wreck;
  const { local } = framer(finds.wreck);
  setDown(parts, building('shipwreck'), lying(x, z, rotation, { halfX: 2.4, halfZ: 8, most: 0.12 }));
  const [a, b] = [local(0, -9), local(0, 9.5)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 2.9 });
}

/**
 * The rowing boat, over on its side a little, its rope still fast to the ring on a post half buried, and the sand
 * blown up against it, most along the side it leans to (models/rowingboat.py and models/boatpost.py).
 */
function boat(parts, obstacles) {
  const { x, z, rotation } = finds.boat;
  const { local } = framer(finds.boat);
  // Its bow is towards the post, which stands behind the spot's own front.
  const lies = lying(x, z, rotation + Math.PI, { halfZ: 1.9, lift: -0.08 });
  const over = new THREE.Matrix4().makeRotationZ(0.2);
  setDown(parts, building('rowingboat'), lies.multiply(over), null, { painted: '#8f4636' });
  setDown(parts, building('boatpost'), lying(x, z, rotation + Math.PI, { halfX: 1, halfZ: 2.4 }));
  const [a, b] = [local(0, -1.9), local(0, 1.7)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.05 });
  obstacles.push({ ...local(1.1, -3.1), radius: 0.2 });
}

/** Bleached trunks, each { z, d, length, turn }, with the stubs of their branches and a torn plate of roots (models/drifttrunk.py). */
const TRUNKS = [
  { z: 1112, d: 36, length: 6.5, turn: 0.5 },
  { z: 1249, d: 30, length: 5, turn: 2.4 },
  { z: 1322, d: 46, length: 7.5, turn: 1.2 },
  { z: 1481, d: 38, length: 6, turn: 0.2 },
  { z: 1548, d: 63, length: 5.5, turn: 1.9 },
  { z: 1686, d: 60, length: 7, turn: 2.8 },
];
function trunks(parts, obstacles) {
  for (const { z, d, length, turn } of TRUNKS) {
    const { x } = onShore(z, d);
    const size = length / 6;
    const lies = lying(x, z, turn, { halfX: 0.8, halfZ: length * 0.45, lift: -0.06 });
    setDown(parts, building('drifttrunk'), lies.multiply(stretched(size)));
    const end = t => ({ x: x + Math.sin(turn) * t, z: z + Math.cos(turn) * t });
    const [a, b] = [end(-length / 2), end(length / 2)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.5 });
  }
}

/** Builds it all at once (see beachRockSlices). */
export const buildBeachRocks = (group, obstacles) => runToEnd(beachRockSlices(group, obstacles));

/** Builds the rocks and what lies on the sand, yielding between them so it can be built a slice at a time (see core/slices.js). */
export function* beachRockSlices(group, obstacles) {
  const random = createRandom(7531);
  // What is only looks has a chance of its own, so nothing solid moves for it.
  const looks = createRandom(7533);
  const rocks = new PartsBuilder();
  yield* arch(rocks, obstacles, looks);
  yield 'arch';
  for (const [k, spot] of STACKS.entries()) {
    rocks.add(yield* stackSlices(spot, 41 + k * 3));
    yield 'stacks';
  }
  obstacles.push(...STACKS.map(({ x, z, r }) => ({ x, z, radius: r * 1.5 })));
  yield* reef(rocks, obstacles, random);
  yield 'reef';
  group.add(rocks.mesh({ material: rockMaterial }));
  yield 'reef';
  const old = new PartsBuilder({ bevel: 0.03 });
  wreck(old, obstacles);
  yield 'wreck';
  boat(old, obstacles);
  trunks(old, obstacles);
  yield 'trunks';
  group.add(old.mesh());
}
