// The orchard: rows of apple and pear trees with wide grassy lanes between them, windfalls in
// the grass under them, stacks of crates at the ends of the rows, a ladder against one tree,
// a row of painted beehives along the side and a fruit stall by the track at the foot, with
// crates of apples on its tray and a heap of pumpkins beside it. The stall, the hives, the crates, the
// ladder and the pumpkins are modelled (see fruitstall.py, beehive.py, crate.py, ladder.py and pumpkin.py in
// models/): this sets them down.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { ORCHARD } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { foliageMaterial } from '../detail.js';
import { FRUIT, fruitTreeGeometry } from '../scenery.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { setDown, standing, stretched } from './setdown.js';

/** The hives are painted in bright colours, as they often are, each its own. */
const HIVES = ['#4f86b8', '#e0b13d', '#6b9a54', '#c0563f'];
/** How high one crate stands on another (see crate.py). */
const CRATE = 0.31;
/** A third kind of apple on the stall, green ones. */
const GREEN = '#8fae46';
/**
 * The stall (see fruitstall.py): how high the boards of its tray are, and where along it the three crates on it
 * stand; where the two stand that are stacked on the ground at its end; and the ground a car is kept off,
 * the stall's and those crates' together: its middle and half its size.
 */
const STALL = {
  tray: 0.9,
  crates: [-0.85, -0.2, 0.45],
  beside: -2.15,
  keep: { lx: -0.33, lz: 0.1, halfX: 2.15, halfZ: 0.85 },
};
/**
 * The pumpkins heaped at the end of the stall towards the road: where each lies, how big it is beside the one
 * that is modelled, how it is turned and how high it lies, the last of them on three of the others. And the
 * middle of the heap and how far round it a car is kept off.
 */
const PUMPKINS = [
  [2.1, 0.3, 1.15, 0.3, 0],
  [2.5, 0.22, 1.05, 1.9, 0],
  [2.28, -0.1, 1.1, 3.4, 0],
  [2.76, -0.22, 0.9, 5, 0],
  [2.29, 0.14, 0.95, 2.4, 0.2],
];
const HEAP = { lx: 2.42, lz: 0.05, radius: 0.65 };
/** The ladder (see ladder.py): how far short of the trunk its head comes to rest, and how high up. */
const LADDER = { short: 0.3, high: 2.9 };

/** Leaves on the trees: the apples' still mostly green, the pears' gone yellow and orange. */
function leafColor(fruit, random) {
  return fruit === 'pear'
    ? new THREE.Color().setHSL(0.1 + random() * 0.03, 0.62, 0.44 + random() * 0.06)
    : new THREE.Color().setHSL(0.17 + random() * 0.05, 0.38 + random() * 0.08, 0.35 + random() * 0.06);
}

function buildTrees(scene, obstacles) {
  const dummy = new THREE.Object3D();
  const random = createRandom(4447);
  for (const fruit of ['apple', 'pear']) {
    const trees = ORCHARD.trees.filter(tree => tree.fruit === fruit);
    const mesh = new THREE.InstancedMesh(fruitTreeGeometry(fruit), foliageMaterial('boughs'), trees.length);
    trees.forEach((tree, i) => {
      dummy.position.set(tree.x, terrainHeight(tree.x, tree.z) - 0.1, tree.z);
      dummy.rotation.set(0, tree.rotation, 0);
      dummy.scale.setScalar(tree.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, leafColor(fruit, random));
      obstacles.push({ x: tree.x, z: tree.z, radius: 0.24 * tree.scale });
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

/** Fruit that has fallen into the grass under each tree, a few apples or pears to a tree. */
function windfalls(parts) {
  const random = createRandom(4451);
  const apple = new THREE.IcosahedronGeometry(0.09, 0);
  for (const tree of ORCHARD.trees) {
    const count = 3 + Math.floor(random() * 5);
    for (let k = 0; k < count; k++) {
      const a = random() * Math.PI * 2;
      const r = 0.6 + random() * 1.8 * tree.scale;
      const [x, z] = [tree.x + Math.cos(a) * r, tree.z + Math.sin(a) * r];
      // Some have lain there a while and gone brown.
      const color = random() < 0.25 ? '#8a5a32' : FRUIT[tree.fruit];
      parts.add(apple, color, { x, y: terrainHeight(x, z) + 0.05, z, ry: a, sy: tree.fruit === 'pear' ? 1.3 : 0.9 });
    }
  }
}

/**
 * A crate at (lx, lz) in a frame, its foot `y` up, turned by `turn`, and `full` of fruit of the colour given or
 * empty. A full one is the whole model, and so is drawn by its far shape from far off; an empty one is the
 * crate without the fruit.
 */
function crate(parts, model, { at, rotation }, lx, y, lz, { full = null, turn = 0 } = {}) {
  const place = at(lx, y, lz, { ry: rotation + turn });
  if (full) model?.add(parts, place, null, false, { fruit: full });
  else model?.add(parts, place, ['crate']);
}

/** The fruit stall: a tray of boards between two posts under an iron roof, with crates of fruit on it. */
function buildStall(parts, obstacles, crates) {
  const frame = framer(ORCHARD.stall);
  building('fruitstall')?.add(parts, frame.at(0, 0, 0));
  // Crates of apples and pears on the tray, and more on the ground beside it.
  [FRUIT.apple, FRUIT.pear, GREEN].forEach((full, k) => {
    const lx = STALL.crates[k];
    crate(parts, crates, frame, lx, STALL.tray, 0.03, { full, turn: 0.05 * lx });
  });
  crate(parts, crates, frame, STALL.beside, 0, 0.1, { full: FRUIT.apple, turn: 0.2 });
  crate(parts, crates, frame, STALL.beside, CRATE, 0.1, { full: FRUIT.apple, turn: 0.1 });
  // A heap of pumpkins at the end of the stall towards the road, one on top of the others.
  const pumpkin = building('pumpkin');
  for (const [lx, lz, size, turn, lift] of PUMPKINS) {
    const spot = frame.local(lx, lz);
    const place = { ...spot, y: terrainHeight(spot.x, spot.z) - 0.01 + lift, ry: turn };
    if (pumpkin) setDown(parts, pumpkin, standing(place).multiply(stretched(size)));
  }
  const { lx, lz, halfX, halfZ } = STALL.keep;
  obstacles.push({ ...frame.local(lx, lz), halfX, halfZ, rotation: frame.rotation, radius: 0 });
  obstacles.push({ ...frame.local(HEAP.lx, HEAP.lz), radius: HEAP.radius });
}

/** The beehives: stacked boxes on low stands, each hive painted its own colour, the way in at the foot of its front. */
function buildHives(parts, obstacles) {
  const hive = building('beehive');
  ORCHARD.hives.forEach((spot, i) => {
    const { at, local, rotation } = framer(spot);
    hive?.add(parts, at(0, 0, 0), undefined, false, { boxes: HIVES[i % HIVES.length] });
    obstacles.push({ ...local(0, 0), halfX: 0.4, halfZ: 0.35, rotation, radius: 0 });
  });
}

/** Stacks of crates at the foot of some of the rows, empty and waiting for the picking. */
function buildCrates(parts, obstacles, crates) {
  ORCHARD.crates.forEach((spot, i) => {
    const frame = framer({ ...spot, rotation: ORCHARD.rotation + i * 0.4 });
    crate(parts, crates, frame, -0.33, 0, 0);
    crate(parts, crates, frame, 0.33, 0, 0.04, { turn: 0.06 });
    crate(parts, crates, frame, 0, CRATE, 0.02, { turn: -0.1, full: i === 1 ? FRUIT.apple : null });
    obstacles.push({ ...frame.local(0, 0), radius: 0.75 });
  });
}

/** A fruit picker's ladder leaning against a tree, up into its crown. */
function buildLadder(parts, obstacles) {
  const { x, z, tree } = ORCHARD.ladder;
  const [dx, dz] = [tree.x - x, tree.z - z];
  const ladder = building('ladder');
  // It leans towards the trunk, its head among the boughs.
  const lean = new THREE.Matrix4().makeRotationX(Math.atan2(Math.hypot(dx, dz) - LADDER.short, LADDER.high));
  const foot = { x, y: terrainHeight(x, z), z, ry: Math.atan2(dx, dz) };
  if (ladder) setDown(parts, ladder, standing(foot).multiply(lean));
  obstacles.push({ x, z, radius: 0.4 });
}

export function buildOrchard(scene, obstacles) {
  buildTrees(scene, obstacles);
  const parts = new PartsBuilder();
  windfalls(parts);
  const crates = building('crate');
  buildStall(parts, obstacles, crates);
  buildHives(parts, obstacles);
  buildCrates(parts, obstacles, crates);
  buildLadder(parts, obstacles);
  scene.add(parts.mesh());
}
