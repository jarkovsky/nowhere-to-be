// The canyonlands' single rocks, each a thing to find: the great arch on the benches, the fin with a hole in
// it that the road goes through, the natural bridge over the wash, the balanced rock under the shelf
// road, the sitting stones, the painted wall under its overhang, the bones in the slab and the trees that
// turned to stone; and the bare swells of slickrock the hard trail winds through.
//
// Places are given from the land's middle, heights above its floor (see canyonlands.js). A rock whose beds run on in
// the walls round about stands at the height its beds are drawn for, whatever the ground does there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { valueNoise } from '../../core/math.js';
import { CANYONLANDS_LIE } from '../canyonlands.js';
import { model } from '../models.js';
import { rockMaterial } from '../rocks.js';
import { muralSlices } from './canyonlands-paintings.js';
import { domeGeometry } from './canyonlands-rock.js';
import { eitherShape, fromMiddle, lies } from './canyonlands-walls.js';
import { drawModel } from './onemodel.js';

const { middle } = CANYONLANDS_LIE;

/** Something solid `radius` across its middle at [x, z] from the land's middle. */
const post = ([x, z], radius) => ({ x: x + middle.x, z: z + middle.z, radius });
/** Where a point [x, z] of something standing at `at` and turned `ry` is. */
export const turned = ([ax, az], ry, [x, z]) => [
  ax + x * Math.cos(ry) + z * Math.sin(ry),
  az - x * Math.sin(ry) + z * Math.cos(ry),
];
export const matrixAt = ([x, z], y, ry = 0, scale = 1) =>
  new THREE.Matrix4()
    .makeRotationY(ry)
    .scale(new THREE.Vector3(scale, scale, scale))
    .setPosition(x, y, z);

/** Puts a model of stone in `group` where `at` says: the whole of it near by, its far shape from `far` metres. */
function rock(group, found, at, { y, ry = 0, scale = 1, far = 150, without } = {}) {
  const shown = drawModel(found, { at: matrixAt([0, 0], 0, ry, scale), material: rockMaterial, far, without });
  shown.position.set(at[0], y ?? lies(...at), at[1]);
  group.add(shown);
  return shown;
}

/** The great arch, broadside on to the rim the road comes in over. */
const ARCH = { at: [-330, 284], ry: -0.47, scale: 1.5 };
export function* buildArch(group, obstacles) {
  const { at, ry, scale } = ARCH;
  const found = model('greatarch');
  yield 'arch';
  rock(fromMiddle(group), found, at, { y: lies(...at) + 0.4, ry, scale, far: 230 });
  for (const [x, radius] of [
    [-7.9, 2.5],
    [7.2, 3.9],
  ])
    obstacles.push(post(turned(at, ry, [x * scale, 0]), radius * scale));
}

/** The fin the loop goes through: its inner end runs into the wall in the east. */
const FIN = { at: [285, -6], ry: 0.02 };
export function buildFin(group, obstacles) {
  const { at, ry } = FIN;
  rock(fromMiddle(group), model('finarch'), at, { y: 3, ry, far: 190 });
  for (const [from, to] of [
    [-15.5, -9.4],
    [9.4, 20],
  ]) {
    const [a, b] = [turned(at, ry, [from, 0]), turned(at, ry, [to, 0])];
    obstacles.push({ ax: a[0] + middle.x, az: a[1] + middle.z, bx: b[0] + middle.x, bz: b[1] + middle.z, radius: 3 });
  }
}

/** The natural bridge, square across the wash. */
const BRIDGE = { at: [170.5, 57], ry: 0.33 };
export function buildBridge(group, obstacles) {
  const { at, ry } = BRIDGE;
  rock(fromMiddle(group), model('naturalbridge'), at, { y: -2, ry, far: 170 });
  for (const side of [-1, 1]) {
    const [a, b] = [turned(at, ry, [side * 16.5, 0]), turned(at, ry, [side * 22, 0])];
    obstacles.push({ ax: a[0] + middle.x, az: a[1] + middle.z, bx: b[0] + middle.x, bz: b[1] + middle.z, radius: 3.6 });
  }
}

const BALANCED = { at: [22, -194], ry: 0.6 };
export function buildBalanced(group, obstacles) {
  const { at, ry } = BALANCED;
  rock(fromMiddle(group), model('balancedrock'), at, { y: Math.min(2.4, lies(...at) + 0.4), ry, far: 140 });
  obstacles.push(post(at, 3.8), post(turned(at, ry, [5.4, -0.6]), 2.6));
}

/** The sitting stones: which of the three, where, how it is turned and how large. They sit round in a ring, one of them outside it. */
const SITTING = [
  ['stout', 84, 276, 0.1, 1.5],
  ['bent', 95, 279, -0.7, 1.35],
  ['small', 100, 287.5, -1.4, 1.3],
  ['stout', 97, 297, -2.3, 1.25],
  ['bent', 86, 301, 3.1, 1.45],
  ['small', 76, 299, 2.4, 1.1],
  ['stout', 70, 290, 1.6, 1.7],
  ['bent', 72, 280, 0.8, 1.15],
  ['small', 60, 268, 0.5, 1.6],
  ['bent', 118, 296, -1.2, 1.7],
  ['stout', 126, 300, -1.4, 1.2],
];
export function buildSitting(group, obstacles) {
  const own = fromMiddle(group);
  const found = model('hoodoos');
  const [near, plain] = ['', 'far.'].map(prefix => {
    const shapes = SITTING.map(([kind, x, z, ry, scale]) =>
      found
        .node(prefix + kind)
        .geometry.clone()
        .applyMatrix4(matrixAt([x - 90, z - 288], lies(x, z) - 0.1, ry, scale)),
    );
    return joined(shapes);
  });
  own.add(eitherShape(near, plain, new THREE.Vector3(90, 0, 288), 120));
  for (const [, x, z, , scale] of SITTING) obstacles.push(post([x, z], 1.35 * scale));
}

/** Several shapes of the same attributes as one. */
export function joined(shapes) {
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const arrays = shapes.map(shape => shape.attributes[name].array);
    const all = new Float32Array(arrays.reduce((sum, { length }) => sum + length, 0));
    let from = 0;
    for (const array of arrays) {
      all.set(array, from);
      from += array.length;
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  geometry.computeBoundingSphere();
  return geometry;
}

// --- The painted wall -------------------------------------------------------------------------------

/** A long low cave under an overhang at the foot of the wall, `long` metres of it, open along +Z. */
const SHELTER = { at: [313, 205], ry: -0.6, long: 24, high: 6.2 };
/** Its outline from the foot of its back up under the roof, out over the edge and back into the wall: [out, up], for its middle. */
const HOLLOW = [
  [-1.4, -1.2],
  [-2.5, 0.2],
  [-3, 1.6],
  [-2.9, 3.4],
  [-1.9, 4.9],
  [-0.2, 5.9],
  [1.6, 6.3],
  [2.3, 6.9],
  [2.2, 8.2],
  [1.1, 9.2],
  [-2.5, 9.8],
  [-9, 9.9],
];
const PAINTS = ['#b86a48', '#c37a54', '#bf7350', '#a45a40', '#8d4c3a', '#c26a45', '#b65c3c'].map(
  tone => new THREE.Color(tone),
);
/** Where a place `u` along it and `k` of the way through HOLLOW lies: towards its ends the hollow fills out into the rock. */
function hollowed(u, k) {
  const { long } = SHELTER;
  const end = Math.min(1, Math.max(0, (Math.abs(u) / (long / 2) - 0.55) / 0.45)) ** 2;
  const i = Math.min(HOLLOW.length - 2, Math.floor(k));
  const t = k - i;
  const [out, up] = [0, 1].map(n => HOLLOW[i][n] + (HOLLOW[i + 1][n] - HOLLOW[i][n]) * t);
  const lump = (valueNoise(u / 3.1 + 7, up / 2.2, 6311) - 0.5) * (k > 6 ? 1.5 : 0.35);
  // At its ends it runs back into the wall behind.
  return [u, up - end * Math.max(0, up - 1) * 0.35, (out + lump) * (1 - end) + end * (-4.5 - 5 * end)];
}
export function* buildPaintedWall(group, obstacles) {
  const own = new THREE.Group();
  own.position.set(SHELTER.at[0], lies(...SHELTER.at), SHELTER.at[1]);
  own.rotation.y = SHELTER.ry;
  fromMiddle(group).add(own);
  const [positions, colors] = [[], []];
  const across = 22;
  const tone = new THREE.Color();
  const spot = (i, k) => hollowed((i / across - 0.5) * SHELTER.long, k);
  for (let i = 0; i < across; i++) {
    if (i % 6 === 5) yield 'shelter';
    for (let k = 0; k < HOLLOW.length - 1; k++) {
      const [a, b, c, d] = [spot(i, k), spot(i + 1, k), spot(i + 1, k + 1), spot(i, k + 1)];
      for (const [x, y, z] of [a, b, c, a, c, d]) {
        positions.push(x, y, z);
        tone.copy(PAINTS[Math.min(PAINTS.length - 1, k >> 1)]);
        // Dark streaks down from the lip, and soot of old fires under the roof.
        const run = valueNoise(x / 1.1, y / 9, 6313);
        tone.multiplyScalar((k > 5 && run > 0.6 ? 0.68 : 1) * (k > 2 && k < 6 ? 0.8 : 1) * (0.94 + 0.12 * run));
        colors.push(tone.r, tone.g, tone.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const cave = new THREE.Mesh(geometry, rockMaterial);
  yield 'shelter';
  // The pictures, twice as large as they were drawn, on the back of it.
  const onto = (u, v) => {
    const up = v * 1.5 + 0.35;
    let k = 1;
    while (k < 5 && hollowed(u * 1.5, k + 0.05)[1] < up) k += 0.05;
    const [x, y, z] = hollowed(u * 1.5, k);
    return [x, y, z + 0.03];
  };
  const pictures = new THREE.Mesh(yield* muralSlices(onto, '#bf7350'), rockMaterial);
  for (const mesh of [cave, pictures]) mesh.receiveShadow = true;
  cave.castShadow = true;
  own.add(cave, pictures);
  for (const x of [-10, -5, 0, 5, 10]) obstacles.push(post(turned(SHELTER.at, SHELTER.ry, [x, -4.4]), 2.8));
}

// --- Bones, footprints and stone trees -----------------------------------------------------------------

/** The bones, in a slab that leans on the bank of the wash and looks at its track. */
const BONES = { at: [84, -66], ry: 0.42 + Math.PI };
/** The slab with the footprints, down in the bed beside the track, and the way they go along it. */
const PRINTED = { at: [57, -75.5], ry: 0.36, long: 19, broad: 5.2 };
export function buildBones(group, obstacles) {
  const own = fromMiddle(group);
  const found = model('fossil');
  rock(own, found, BONES.at, {
    y: lies(...turned(BONES.at, BONES.ry, [0, -2])) - 0.1,
    ry: BONES.ry,
    far: 90,
    without: ['print'],
  });
  obstacles.push(post(turned(BONES.at, BONES.ry, [-2.6, 0]), 2), post(turned(BONES.at, BONES.ry, [2.2, 0]), 2));
  const { at, ry, long, broad } = PRINTED;
  // All of it lies on the ground as that rises and falls.
  const laid = (shape, x, z, turn, scale, up) => {
    shape.applyMatrix4(matrixAt([x, z], 0, turn, scale));
    const { array } = shape.attributes.position;
    for (let i = 0; i < array.length; i += 3) array[i + 1] += lies(array[i], array[i + 2]) + up;
    shape.computeBoundingSphere();
    return shape;
  };
  const slab = domeGeometry({ long, broad, high: 0.1, base: 1, seed: 6 }).translate(0, -1, 0);
  const flat = new THREE.Mesh(laid(slab, ...at, ry, 1, 0.16), rockMaterial);
  const print = found.node('print').geometry;
  // Two rows of steps, left and right, that turn off towards the bones.
  const steps = [];
  for (let k = 0; k < 9; k++) {
    const [x, z] = [-7.6 + k * 1.75, (k % 2 ? 0.34 : -0.34) + 0.0045 * k ** 2];
    const [wx, wz] = turned(at, ry, [x, z]);
    steps.push(laid(print.clone(), wx, wz, ry + Math.PI / 2, 1.15, 0.28));
  }
  const prints = new THREE.Mesh(joined(steps), rockMaterial);
  for (const mesh of [flat, prints]) mesh.receiveShadow = true;
  own.add(flat, prints);
}

const LOGS = [
  ['long', 204, 252, 0.4, 1.15],
  ['short', 212, 247, 2.2, 1.2],
  ['long', 216, 258, -0.9, 0.9],
  ['short', 199, 261, 0.9, 1],
  ['short', 223, 251, -0.3, 0.8],
];
export function buildLogs(group, obstacles) {
  const own = fromMiddle(group);
  const found = model('petrified');
  const [cx, cz] = [210, 254];
  const placed = (kind, x, z, ry, scale) =>
    found
      .node(kind)
      .geometry.clone()
      .applyMatrix4(matrixAt([x - cx, z - cz], lies(x, z) - 0.05, ry, scale));
  const chips = Array.from({ length: 14 }, (_, k) => {
    const [a, out] = [k * 2.4, 3 + ((k * 37) % 11)];
    return placed('chips', cx + Math.cos(a) * out * 1.3, cz + Math.sin(a) * out * 0.7, k * 1.7, 0.8 + (k % 4) * 0.2);
  });
  const near = joined([...LOGS.map(log => placed(...log)), ...chips]);
  const plain = joined(LOGS.map(([kind, ...where]) => placed(`far.${kind}`, ...where)));
  own.add(eitherShape(near, plain, new THREE.Vector3(cx, 0, cz), 75));
  for (const [kind, x, z, ry, scale] of LOGS) {
    const reach = (kind === 'long' ? 3.2 : 1) * scale;
    const [a, b] = [turned([x, z], ry, [-reach, -0.3]), turned([x, z], ry, [reach * 0.8, -0.3])];
    obstacles.push({
      ax: a[0] + middle.x,
      az: a[1] + middle.z,
      bx: b[0] + middle.x,
      bz: b[1] + middle.z,
      radius: 0.6 * scale,
    });
  }
}

// --- Slickrock --------------------------------------------------------------------------------------

/** Bare swells of rock about the hard trail and on the rim: [x, z, long, broad, high, turned]. */
const SWELLS = [
  [-300, -40, 26, 15, 5.4, 0.3],
  [-342, -62, 22, 14, 4.8, -0.5],
  [-372, -4, 20, 11, 4.4, 1.2],
  [-300, 14, 24, 13, 5, 1.5],
  [-378, 48, 26, 16, 6, 1.3],
  [-325, 48, 18, 11, 4.2, 0.1],
  [-296, 116, 26, 14, 5.6, 1.1],
  [-350, 108, 20, 13, 5, 0.4],
  [-378, 176, 22, 13, 5.5, 1.5],
  [-330, 172, 26, 15, 6.4, 1.2],
  [-345, 226, 16, 10, 4, 0.2],
  [-300, 226, 30, 17, 7, 0.4],
  [-262, 300, 26, 16, 5.6, 0.5],
  [-190, 306, 24, 13, 5, 0.1],
  [-120, -290, 20, 12, 3.4, 0.2],
  [-112, -330, 26, 15, 5, 1.1],
  [-30, -322, 24, 14, 4.2, 0.1],
  [30, -318, 30, 15, 5.4, 0.1],
];
/** How many of them, in the order of the list, are drawn together: those that lie near each other. */
const TOGETHER = [6, 8, 4];
export function* swellsSlices(group, obstacles) {
  const own = fromMiddle(group);
  let some = [];
  let next = 0;
  for (const [k, [x, z, long, broad, high, ry]] of SWELLS.entries()) {
    const spec = { long, broad, high, base: 0, seed: k + 2 };
    const y = Math.min(
      ...[-1, 1].flatMap(a => [-1, 1].map(b => lies(...turned([x, z], ry, [a * long * 0.4, b * broad * 0.4])))),
    );
    some.push(
      [domeGeometry(spec), domeGeometry({ ...spec, plain: true })].map(shape =>
        shape.rotateY(ry).translate(x, y - 0.3, z),
      ),
    );
    if (some.length === TOGETHER[next]) {
      const [near, plain] = [0, 1].map(which => mergeGeometries(some.map(shapes => shapes[which])));
      near.computeBoundingSphere();
      const at = near.boundingSphere.center.clone();
      for (const shape of [near, plain]) shape.translate(-at.x, -at.y, -at.z).computeBoundingSphere();
      own.add(eitherShape(near, plain, at, 100 + near.boundingSphere.radius));
      some = [];
      next++;
    }
    const [a, b] = [-1, 1].map(end => turned([x, z], ry, [end * (long - broad) * 0.36, 0]));
    obstacles.push({
      ax: a[0] + middle.x,
      az: a[1] + middle.z,
      bx: b[0] + middle.x,
      bz: b[1] + middle.z,
      radius: broad * 0.36,
    });
    yield 'swell';
  }
}
