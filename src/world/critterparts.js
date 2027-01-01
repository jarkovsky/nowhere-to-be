// What some of the quieter wild animals look like: each is a model made in Blender (see models/README.md), facing +X on
// flat ground, as geometry that critters.js puts in instanced or plain meshes. Those whose parts move are not here but
// where they are moved (see creatures.js and waders.js). The homes some of them have are here too (lodges, boulders),
// for landmarks/critterhomes.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { animalKit, standingShape } from './animals.js';
import { PartsBuilder, smoothColorMaterial, vertexColorMaterial } from './build.js';
import { createRandom } from '../core/math.js';
import { model } from './models.js';
import { SEALS } from './critterplaces.js';
import { boulderGeometry } from './rocks.js';
import { terrainHeight, waterLevel } from './terrain.js';
import { Shape, addBough, addLeafyCrown, addTrunk } from './trees.js';

/** The material an animal of these is drawn with: a model is lit by its own normals, and what is built here flat across each face. */
export const critterMaterial = geometry => (geometry.userData.shade ? smoothColorMaterial : vertexColorMaterial);

const place = new THREE.Matrix4();
const TURN = new THREE.Matrix4().makeRotationY(-Math.PI / 2);

/** All of the model `name` as it stands, facing +X and moved up by `y`. */
export function wholeModel(name, y = 0) {
  const source = model(name);
  const p = new PartsBuilder();
  for (const node of source.parts)
    p.add(node.geometry, null, place.makeTranslation(0, y, 0).multiply(TURN).multiply(node.modelMatrix));
  return p.geometry();
}

// --- Swans ------------------------------------------------------------------------------------

/** A mute swan floating, its neck in an S and its bill orange; with `young`, a grey cygnet with a shorter neck and a dark bill. */
export function swan(young = false) {
  // Drawn with its origin a little under the water, the young one's less so, as it is mostly drawn smaller.
  return wholeModel(young ? 'cygnet' : 'swan', young ? 0.14 : 0.03);
}

// --- Beavers ----------------------------------------------------------------------------------

/** A beaver swimming, the water at the height of its origin: its back, head and flat tail just above it. */
export function beaverSwimming() {
  return wholeModel('beaver', -0.2);
}

/** The beavers' lodge: a dome of sticks piled on the bank, with an arch of dark under it. */
export function beaverLodge() {
  const p = new PartsBuilder().add(new THREE.IcosahedronGeometry(2.1, 1), '#6d5238', { y: 0.2, sy: 0.62 });
  const sticks = ['#8c6c47', '#745a3c', '#a08058'];
  for (let k = 0; k < 40; k++) {
    const a = k * 2.399;
    const r = 0.5 + (((k * 7) % 11) / 11) * 1.5;
    const h = 1.25 * Math.sqrt(Math.max(0, 1 - (r / 2.1) ** 2)) + 0.12;
    p.box(0.08, 0.07, 1.1 + (k % 4) * 0.2, sticks[k % 3], {
      x: Math.cos(a) * r,
      y: h,
      z: Math.sin(a) * r,
      ry: -a + (k % 5) * 0.7,
      rx: ((k % 3) - 1) * 0.25,
    });
  }
  p.box(0.9, 0.7, 0.3, '#2c2018', { x: 1.75, y: 0.35 });
  return p.geometry();
}

/** The beavers' dam: stakes driven into the bed and branches laid along them, `length` metres across, standing `height` above the water. */
export function beaverDam(length, height) {
  const p = new PartsBuilder();
  const sticks = ['#8c6c47', '#745a3c', '#a08058', '#6a5038'];
  const half = length / 2;
  const bottom = -1.5;
  const layers = 5;
  // Mud and stones packed behind the branches, which they lean on.
  p.box(0.5, height - bottom - 0.25, length * 0.97, '#4f3d2c', { y: (height + bottom - 0.25) / 2, x: 0.05 });
  for (const end of [-1, 1]) p.box(0.6, 2.4, 1.2, '#4f3d2c', { y: -0.3, x: 0.05, z: end * (half - 0.45) });
  for (let layer = 0; layer < layers; layer++) {
    for (let k = 0; k < 6; k++) {
      const a = -half + (k + 0.5) * (length / 6) + (layer % 2) * 0.5;
      // Each branch a little higher, thicker or further along than the next, so no two share a face.
      p.box(
        length / 5 + (k % 3) * 0.1,
        0.13 + (k % 2) * 0.03,
        0.3 + ((k + layer) % 3) * 0.07,
        sticks[(k + layer) % 4],
        {
          z: a,
          y: bottom + layer * ((height - bottom) / (layers - 0.5)) + (k % 3) * 0.04,
          x: ((k * 5 + layer) % 4) * 0.07 - 0.1,
          ry: Math.PI / 2 + (((k + layer) % 3) - 1) * 0.1,
        },
      );
    }
  }
  for (let k = 0; k <= 8; k++) {
    p.box(0.1, height - bottom + 0.4, 0.1, '#58432f', {
      z: -half + (k / 8) * length,
      y: (height + bottom + 0.4) / 2,
      x: 0.34,
    });
  }
  return p.geometry();
}

// --- Squirrels --------------------------------------------------------------------------------

/** The colours of the leaves of the squirrels' trees, golden and copper. */
export const SQUIRREL_LEAVES = ['#f2b526', '#d95a22'];

/**
 * The tree a squirrel lives on: an old broadleaved tree with a thick eight-sided trunk for it to run
 * round, a little thicker at the foot and flaring into its roots, and a wide leafy crown that starts
 * above the highest it climbs. Drawn with the 'boughs' foliage material, which gives it its leaves' colour.
 */
export function squirrelTree() {
  const shape = new Shape();
  const random = createRandom(139);
  const [bark, roots] = ['#7a5c40', '#6b5039'].map(color => new THREE.Color(color).toArray());
  const side = { sides: 8, twist: 0 };
  addTrunk(
    shape,
    [
      [-0.1, 0.78, roots],
      [0.45, 0.52, roots],
      [1.0, 0.44, bark],
      [6.4, 0.37, bark],
    ],
    [7.6, bark],
    side,
  );
  for (const [x, y, z] of [
    [1.7, 6.3, 0.3],
    [-1.6, 6.2, -0.5],
    [0.3, 6.5, 1.7],
    [-0.2, 6.4, -1.7],
  ])
    addBough(shape, [0, 4.7, 0], [x, y, z], 0.17, bark);
  const lobes = [
    [1.9, 0, 7.6, 0, 1.05],
    [1.6, 2.1, 6.9, 0.5, 0.82],
    [1.65, -2.1, 6.6, -0.6, 0.82],
    [1.5, 0.4, 6.6, 2.2, 0.82],
    [1.55, -0.3, 7.0, -2.2, 0.82],
    [1.45, 1.2, 8.6, -0.8, 0.88],
    [1.4, -1.2, 8.5, 0.8, 0.88],
    [1.25, 0.1, 9.6, 0, 0.92],
  ].map(([r, x, y, z, tall]) => ({ r, x, y, z, tall }));
  return addLeafyCrown(shape, random, lobes, [0, 7.3, 0], {
    count: 1000,
    size: 0.58,
    skirt: -0.85,
    loose: 1.5,
  }).geometry(true);
}

// --- Lynx -------------------------------------------------------------------------------------

/** A Eurasian lynx sitting up and watching: tufted ears, ruffed cheeks, a stub of a tail with a black tip and long legs. */
export function lynxSitting() {
  return wholeModel('lynxsitting');
}

/** The same lynx slipping away: low to the ground with its head down, in the middle of a stride. */
export function lynxWalking() {
  return standingShape(animalKit('lynx'), { nod: 0.3, legs: [0.36, -0.34, -0.3, 0.38], lift: 1e-3, drop: 0.03 });
}

// --- Seals ------------------------------------------------------------------------------------

/** A boulder of `seed`'s shape, `size` = [x, y, z] metres across, standing on the ground with its middle at the origin. */
export function rockOf(seed, size, { moss = 0.3, detail = 2 } = {}) {
  const geometry = boulderGeometry(seed, { moss, detail });
  geometry.scale(size[0] / 2, size[1] / 1.4, size[2] / 2);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** How high the top of `rockOf(seed, size)` stands above the ground. */
export const rockTop = (seed, size, options) => rockOf(seed, size, options).boundingBox.max.y;

/** The seals' skerry: a pillar of rock from the sea bed, which is the ground to it. */
export function skerry() {
  const rise = waterLevel(SEALS.x, SEALS.z) + SEALS.top - terrainHeight(SEALS.x, SEALS.z);
  return rockOf(SEALS.seed, [SEALS.size[0], rise / 0.46, SEALS.size[2]], { moss: 0.1 });
}

/** Several geometries ({ geometry, x, y, z, ry }: each turned about the vertical and put where it stands) merged into one, colours and all. */
export function placedTogether(things) {
  const parts = things.map(({ geometry, x = 0, y = 0, z = 0, ry = 0 }) =>
    geometry
      .clone()
      .applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
          new THREE.Vector3(1, 1, 1),
        ),
      ),
  );
  const merged = mergeGeometries(parts);
  merged.computeBoundingSphere();
  return merged;
}

const meshOf = geometry => new THREE.Mesh(geometry, critterMaterial(geometry));

/** Every animal on its own, facing +X, for the object viewer: [id, name, create]. */
export const CRITTER_MODELS = [
  ['swan', 'Swan', () => meshOf(swan())],
  ['cygnet', 'Cygnet', () => meshOf(swan(true))],
  ['beaver', 'Beaver (swimming)', () => meshOf(beaverSwimming())],
  ['lynx', 'Lynx', () => meshOf(lynxSitting())],
  ['lynx.walking', 'Lynx (slipping away)', () => meshOf(lynxWalking())],
];
