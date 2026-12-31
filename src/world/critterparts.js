// What the quieter wild animals look like: each is built facing +X on flat ground, from blocks with
// their edges bevelled off like the others (see wildlife.js), as geometry that critters.js puts in
// instanced or plain meshes. The swans, the beaver and the lynx are modelled in Blender (see
// models/README.md), and built from blocks only where their models can't be had; what is drawn from
// either takes its material from critterMaterial. Homes (nests, lodges, boulders) are built the same way for
// landmarks/critterhomes.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { animalKit, standingShape } from './animals.js';
import { ANIMAL_BEVEL, PartsBuilder, flatMaterial, smoothColorMaterial, vertexColorMaterial } from './build.js';
import { createRandom } from '../core/math.js';
import { model } from './models.js';
import { boulderGeometry } from './rocks.js';
import { Shape, addBough, addLeafyCrown, addTrunk } from './trees.js';

const DARK = '#2f2b26';

const animalParts = () => new PartsBuilder({ bevel: ANIMAL_BEVEL });

/** The material an animal of these is drawn with: a model is lit by its own normals, and blocks flat across each face. */
export const critterMaterial = geometry => (geometry.userData.shade ? smoothColorMaterial : vertexColorMaterial);

const place = new THREE.Matrix4();
const TURN = new THREE.Matrix4().makeRotationY(-Math.PI / 2);

/** All of the model `name` as it stands, facing +X and moved up by `y`, or null if there is no such model. */
export function wholeModel(name, y = 0) {
  const source = model(name);
  if (!source) return null;
  const p = new PartsBuilder();
  for (const node of source.parts)
    p.add(node.geometry, null, place.makeTranslation(0, y, 0).multiply(TURN).multiply(node.modelMatrix));
  return p.geometry();
}

// --- Storks -----------------------------------------------------------------------------------

const STORK_WHITE = '#f1ede2';
const STORK_BLACK = '#2c2a2b';
const STORK_RED = '#d2442f';

/** A white stork standing: black flight feathers folded over its back, a long red bill and long red legs. */
export function storkStanding() {
  const p = animalParts()
    .box(0.85, 0.42, 0.44, STORK_WHITE, { y: 1.02, rz: 0.1 })
    .box(0.62, 0.16, 0.46, STORK_BLACK, { x: -0.16, y: 1.2, rz: 0.1 })
    .box(0.3, 0.08, 0.26, STORK_BLACK, { x: -0.55, y: 1.1, rz: 0.1 })
    .box(0.15, 0.55, 0.15, STORK_WHITE, { x: 0.44, y: 1.38, rz: -0.18 })
    .box(0.24, 0.17, 0.17, STORK_WHITE, { x: 0.52, y: 1.7 })
    .box(0.62, 0.08, 0.08, STORK_RED, { x: 0.93, y: 1.66, rz: -0.06 })
    .box(0.04, 0.04, 0.2, STORK_BLACK, { x: 0.6, y: 1.74 });
  for (const z of [-0.1, 0.1]) {
    p.box(0.06, 0.8, 0.06, STORK_RED, { x: 0.02, y: 0.4, z });
    p.box(0.22, 0.05, 0.08, STORK_RED, { x: 0.1, y: 0.03, z });
  }
  return p.geometry();
}

/** A white stork soaring with its wings spread, neck and bill stretched forward and its legs trailing. */
export function storkFlying() {
  const p = animalParts()
    .box(0.95, 0.3, 0.34, STORK_WHITE)
    .box(0.12, 0.12, 0.12, STORK_WHITE, { x: 0.62, y: 0.02 })
    .box(0.4, 0.14, 0.12, STORK_WHITE, { x: 0.78, y: 0.02 })
    .box(0.58, 0.07, 0.07, STORK_RED, { x: 1.2, y: 0.02 })
    .box(0.4, 0.06, 0.2, STORK_BLACK, { x: -0.62, y: 0.02 });
  for (const z of [-0.07, 0.07]) p.box(0.7, 0.05, 0.05, STORK_RED, { x: -0.95, y: -0.02, z });
  for (const side of [-1, 1]) {
    // A broad white inner wing, and black flight feathers along the back edge and the tip.
    p.box(0.8, 0.05, 0.55, STORK_WHITE, { x: 0.1, y: 0.07, z: side * 0.43, rx: -side * 0.06 });
    p.box(0.36, 0.05, 0.55, STORK_BLACK, { x: -0.48, y: 0.07, z: side * 0.43, rx: -side * 0.06 });
    p.box(0.75, 0.04, 0.5, STORK_BLACK, { x: -0.06, y: 0.12, z: side * 0.95, rx: -side * 0.14 });
  }
  return p.geometry();
}

/** The nest on top of its pole: a wheel of timber, and a big untidy heap of sticks on it. */
export function storkNest(height) {
  const p = new PartsBuilder()
    .box(0.3, height, 0.3, '#7a6249', { y: height / 2 })
    .box(0.2, 0.2, 2.3, '#6d5740', { y: height - 0.3, ry: 0.4 })
    .box(0.2, 0.2, 2.3, '#6d5740', { y: height - 0.3, ry: -0.4 });
  const stick = ['#8a6c49', '#6e5238', '#9b7b52'];
  p.add(new THREE.CylinderGeometry(1.05, 0.9, 0.45, 9), '#7b5e3f', { y: height + 0.1 });
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const r = 0.75 + (k % 3) * 0.2;
    p.box(0.07, 0.06, 0.9 + (k % 4) * 0.12, stick[k % 3], {
      x: Math.cos(a) * r * 0.8,
      y: height + 0.2 + (k % 2) * 0.1,
      z: Math.sin(a) * r * 0.8,
      ry: -a + (k % 5) * 0.5,
      rx: (k % 3) * 0.12 - 0.1,
    });
  }
  p.add(new THREE.CylinderGeometry(0.75, 0.85, 0.2, 9), '#5d4733', { y: height + 0.38 });
  return p.geometry();
}

// --- Herons -----------------------------------------------------------------------------------

const HERON_GREY = '#8a97a2';
const HERON_WHITE = '#e9ece8';
const HERON_BILL = '#d8b04a';
const HERON_LEG = '#a3a56a';

/** A grey heron standing still: a hunched body, a long white neck, a dagger of a yellow bill, a black crest and thin legs. */
export function heronStanding() {
  const p = animalParts()
    .box(0.72, 0.38, 0.3, HERON_GREY, { y: 0.98, rz: 0.4 })
    .box(0.5, 0.22, 0.34, '#6f7d89', { x: -0.08, y: 1.04, rz: 0.4 })
    .box(0.13, 0.55, 0.13, HERON_WHITE, { x: 0.3, y: 1.38, rz: -0.12 })
    .box(0.3, 0.11, 0.11, HERON_WHITE, { x: 0.44, y: 1.72 })
    .box(0.58, 0.05, 0.06, HERON_BILL, { x: 0.89, y: 1.7, rz: -0.07 })
    .box(0.34, 0.03, 0.05, DARK, { x: 0.18, y: 1.74, rz: 0.2 })
    .box(0.05, 0.05, 0.14, DARK, { x: 0.42, y: 1.76 })
    .box(0.3, 0.05, 0.05, '#cdd2cf', { x: 0.2, y: 1.16, rz: -0.9 });
  for (const z of [-0.07, 0.07]) {
    p.box(0.04, 0.72, 0.04, HERON_LEG, { x: 0.1, y: 0.36, z });
    p.box(0.2, 0.04, 0.06, HERON_LEG, { x: 0.16, y: 0.02, z });
  }
  return p.geometry();
}

/** A heron in flight, without its wings: neck drawn in, bill forward, legs trailing behind. */
export function heronFlying() {
  const p = animalParts()
    .box(0.82, 0.3, 0.28, HERON_GREY)
    .box(0.22, 0.2, 0.14, HERON_WHITE, { x: 0.5, y: 0.1, rz: -0.5 })
    .box(0.26, 0.11, 0.11, HERON_WHITE, { x: 0.68, y: 0.04 })
    .box(0.5, 0.05, 0.06, HERON_BILL, { x: 1.06, y: 0.03 });
  for (const z of [-0.06, 0.06]) p.box(0.95, 0.04, 0.04, HERON_LEG, { x: -0.85, y: -0.03, z });
  return p.geometry();
}

/** One wing of a heron, out along +Z from its hinge; the other is the same one turned half over. */
export function heronWing() {
  return animalParts()
    .box(0.62, 0.04, 0.85, HERON_GREY, { x: -0.02, z: 0.43 })
    .box(0.5, 0.04, 0.4, DARK, { x: -0.06, z: 1.05 })
    .geometry();
}

// --- Swans ------------------------------------------------------------------------------------

/** A mute swan floating, its neck in an S and its bill orange; with `young`, a grey cygnet with a shorter neck and a dark bill. */
export function swan(young = false) {
  // Drawn with its origin a little under the water, the young one's less so, as it is mostly drawn smaller.
  const modelled = wholeModel(young ? 'cygnet' : 'swan', young ? 0.14 : 0.03);
  if (modelled) return modelled;
  const white = young ? '#b3a592' : '#fbf8f0';
  const neck = young ? '#a39683' : '#fbf8f0';
  const p = animalParts()
    .box(1.5, 0.5, 0.74, white, { y: 0.4 })
    .box(0.5, 0.3, 0.5, white, { x: -0.8, y: 0.62, rz: 0.4 })
    .box(1, 0.3, 0.9, white, { x: -0.12, y: 0.78, rz: 0.05 });
  if (young) {
    p.box(0.2, 0.6, 0.18, neck, { x: 0.68, y: 0.95, rz: -0.12 })
      .box(0.34, 0.2, 0.22, neck, { x: 0.82, y: 1.3 })
      .box(0.22, 0.1, 0.14, '#5b5750', { x: 1.08, y: 1.26 });
  } else {
    p.box(0.22, 0.75, 0.2, neck, { x: 0.62, y: 1.0, rz: -0.22 })
      .box(0.2, 0.55, 0.18, neck, { x: 0.74, y: 1.55, rz: 0.2 })
      .box(0.36, 0.18, 0.22, neck, { x: 0.9, y: 1.86 })
      .box(0.3, 0.1, 0.14, '#e4813a', { x: 1.16, y: 1.8 })
      .box(0.1, 0.13, 0.16, DARK, { x: 1.0, y: 1.9 });
  }
  return p.geometry();
}

// --- Beavers ----------------------------------------------------------------------------------

const BEAVER = '#6b4a30';

/** A beaver swimming, the water at the height of its origin: its back, head and flat tail just above it. */
export function beaverSwimming() {
  const modelled = wholeModel('beaver', -0.2);
  if (modelled) return modelled;
  const p = animalParts()
    .box(0.85, 0.3, 0.42, BEAVER, { y: 0.1 })
    .box(0.32, 0.24, 0.3, '#7a5738', { x: 0.55, y: 0.17 })
    .box(0.1, 0.08, 0.16, DARK, { x: 0.74, y: 0.2 })
    .box(0.55, 0.04, 0.34, '#3b2c22', { x: -0.7, y: 0.02 });
  for (const z of [-0.1, 0.1]) p.box(0.06, 0.1, 0.07, '#3b2c22', { x: 0.45, y: 0.3, z });
  for (const side of [-1, 1]) {
    // Each arm of the ripple trails back and out from the head.
    p.box(2.4, 0.02, 0.09, '#dcebea', { x: -1.5, y: -0.06, z: side * 0.82, ry: -side * 0.33 });
    p.box(1.4, 0.02, 0.07, '#dcebea', { x: -2.4, y: -0.06, z: side * 1.5, ry: -side * 0.33 });
  }
  return p.geometry();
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

// --- Hares ------------------------------------------------------------------------------------

const HARE = '#a98a62';

/** A brown hare sitting up on its haunches: long black-tipped ears, long hind legs and a white scut. */
export function hareSitting() {
  const p = animalParts()
    .box(0.6, 0.55, 0.42, HARE, { x: -0.05, y: 0.42, rz: 0.6 })
    .box(0.5, 0.18, 0.52, '#8f7350', { x: -0.22, y: 0.14 })
    .box(0.3, 0.28, 0.26, HARE, { x: 0.32, y: 0.84 })
    .box(0.16, 0.14, 0.2, '#e7dcc4', { x: 0.5, y: 0.78 })
    .box(0.06, 0.06, 0.08, DARK, { x: 0.6, y: 0.82 })
    .box(0.2, 0.2, 0.2, '#f1ebdd', { x: -0.45, y: 0.22 })
    .box(0.1, 0.34, 0.16, '#e7dcc4', { x: 0.28, y: 0.5, rz: 0.2 });
  for (const z of [-0.12, 0.12]) {
    p.box(0.1, 0.62, 0.07, HARE, { x: 0.27, y: 1.27, z: z * 1.15, rz: 0.12 });
    p.box(0.1, 0.18, 0.075, DARK, { x: 0.3, y: 1.6, z: z * 1.15, rz: 0.12 });
    p.box(0.06, 0.06, 0.04, DARK, { x: 0.46, y: 0.9, z: z * 1.7 });
    p.box(0.42, 0.14, 0.12, '#8f7350', { x: 0.0, y: 0.08, z: z * 2.2 });
  }
  return p.geometry();
}

// --- Hedgehogs --------------------------------------------------------------------------------

const SPINES = ['#7a634a', '#947a5c', '#6a563f'];

/** A hedgehog trundling along: a domed back of spines, a pale pointed snout and little legs. */
export function hedgehogWalking() {
  const p = animalParts()
    .add(new THREE.IcosahedronGeometry(0.28, 1), SPINES[0], { y: 0.26, sx: 1.3, sy: 0.85, sz: 0.95 })
    .box(0.26, 0.2, 0.24, '#cdb08a', { x: 0.4, y: 0.17 })
    .box(0.1, 0.08, 0.12, DARK, { x: 0.56, y: 0.16 })
    .box(0.05, 0.05, 0.05, DARK, { x: 0.44, y: 0.26, z: 0.1 })
    .box(0.05, 0.05, 0.05, DARK, { x: 0.44, y: 0.26, z: -0.1 });
  for (let k = 0; k < 26; k++) {
    const a = k * 2.399;
    p.box(0.05, 0.14, 0.05, SPINES[k % 3], {
      x: Math.cos(a) * 0.2 - 0.06,
      y: 0.46 - Math.abs(Math.sin(a)) * 0.04,
      z: Math.sin(a) * 0.17,
      rz: -Math.cos(a) * 0.5,
      rx: Math.sin(a) * 0.5,
    });
  }
  for (const x of [-0.14, 0.2]) for (const z of [-0.12, 0.12]) p.box(0.08, 0.1, 0.06, '#cdb08a', { x, y: 0.05, z });
  return p.geometry();
}

/** The same hedgehog rolled into a ball of spines. */
export function hedgehogCurled() {
  const p = animalParts().add(new THREE.IcosahedronGeometry(0.3, 1), SPINES[0], { y: 0.26, sx: 1.1, sy: 0.95 });
  for (let k = 0; k < 30; k++) {
    const a = k * 2.399;
    const b = Math.acos(1 - ((k + 0.5) / 30) * 1.6);
    p.box(0.06, 0.16, 0.06, SPINES[k % 3], {
      x: Math.cos(a) * Math.sin(b) * 0.28,
      y: 0.24 + Math.cos(b) * 0.28,
      z: Math.sin(a) * Math.sin(b) * 0.28,
      rz: -Math.cos(a) * Math.sin(b) * 1.2,
      rx: Math.sin(a) * Math.sin(b) * 1.2,
    });
  }
  p.box(0.12, 0.08, 0.12, '#cdb08a', { x: 0.3, y: 0.1 });
  return p.geometry();
}

// --- Squirrels --------------------------------------------------------------------------------

const SQUIRREL = '#b4552b';

/**
 * A red squirrel clinging head up to a trunk: its feet at the origin, its belly towards +X and its
 * head towards +Y, with a long bushy tail curling up behind it and tufts on its ears.
 */
export function squirrelClinging() {
  const p = animalParts()
    .box(0.22, 0.34, 0.16, SQUIRREL, { x: -0.1, y: 0.2 })
    .box(0.06, 0.24, 0.1, '#eadfc6', { x: 0.0, y: 0.2 })
    .box(0.16, 0.16, 0.16, SQUIRREL, { x: -0.04, y: 0.46 })
    .box(0.08, 0.06, 0.08, '#eadfc6', { x: 0.06, y: 0.5 })
    .box(0.04, 0.04, 0.04, DARK, { x: 0.05, y: 0.55 })
    .box(0.16, 0.36, 0.2, '#c46b36', { x: -0.3, y: 0.24, rz: 0.12 })
    .box(0.2, 0.34, 0.24, '#cf7a40', { x: -0.42, y: 0.52, rz: -0.25 })
    .box(0.16, 0.22, 0.18, '#9a4623', { x: -0.36, y: 0.8, rz: -0.5 });
  for (const z of [-0.06, 0.06]) {
    p.box(0.04, 0.12, 0.04, DARK, { x: -0.1, y: 0.62, z });
    p.box(0.06, 0.12, 0.05, SQUIRREL, { x: 0.02, y: 0.04, z: z * 1.4 });
  }
  return p.geometry();
}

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

// --- Marmots ----------------------------------------------------------------------------------

const MARMOT = '#8a7355';

/** An alpine marmot standing upright on its hind legs with its forepaws held up to its chest, to look about. */
export function marmotStanding() {
  const p = animalParts()
    .box(0.32, 0.5, 0.36, MARMOT, { x: -0.02, y: 0.3 })
    .box(0.06, 0.34, 0.26, '#cdb88c', { x: 0.15, y: 0.3 })
    .box(0.28, 0.24, 0.28, '#7a644a', { x: 0.1, y: 0.7 })
    .box(0.12, 0.12, 0.16, '#d6c4a0', { x: 0.27, y: 0.66 })
    .box(0.06, 0.05, 0.08, DARK, { x: 0.34, y: 0.69 })
    .box(0.3, 0.12, 0.14, '#5d4936', { x: -0.28, y: 0.08 });
  for (const z of [-0.12, 0.12]) {
    p.box(0.07, 0.08, 0.07, '#5d4936', { x: 0.04, y: 0.84, z: z * 1.3 });
    p.box(0.04, 0.04, 0.04, DARK, { x: 0.24, y: 0.76, z: z * 1.1 });
    p.box(0.16, 0.08, 0.07, '#6a563f', { x: 0.19, y: 0.44, z: z * 1.15 });
    p.box(0.2, 0.08, 0.1, '#6a563f', { x: 0.06, y: 0.03, z: z * 1.3 });
  }
  return p.geometry();
}

// --- Lynx -------------------------------------------------------------------------------------

const LYNX = '#b9966a';
const LYNX_CREAM = '#eadfc8';

/** A Eurasian lynx sitting up and watching: tufted ears, ruffed cheeks, a stub of a tail with a black tip and long legs. */
export function lynxSitting() {
  const modelled = wholeModel('lynxsitting');
  if (modelled) return modelled;
  const p = animalParts()
    .box(0.75, 0.6, 0.5, LYNX, { x: -0.18, y: 0.34 })
    .box(0.34, 0.66, 0.4, LYNX, { x: 0.3, y: 0.58, rz: -0.08 })
    .box(0.36, 0.3, 0.42, LYNX, { x: 0.44, y: 0.98 })
    .box(0.2, 0.22, 0.14, LYNX_CREAM, { x: 0.5, y: 0.88, z: 0.23 })
    .box(0.2, 0.22, 0.14, LYNX_CREAM, { x: 0.5, y: 0.88, z: -0.23 })
    .box(0.14, 0.14, 0.22, LYNX_CREAM, { x: 0.66, y: 0.92 })
    .box(0.06, 0.05, 0.08, DARK, { x: 0.74, y: 0.97 })
    .box(0.34, 0.12, 0.13, LYNX, { x: -0.62, y: 0.1 })
    .box(0.12, 0.12, 0.14, DARK, { x: -0.85, y: 0.1 });
  for (const z of [-0.13, 0.13]) {
    p.box(0.1, 0.2, 0.08, LYNX, { x: 0.37, y: 1.25, z, rz: z * 0.5 });
    p.box(0.05, 0.16, 0.05, DARK, { x: 0.37, y: 1.42, z: z * 1.15 });
    p.box(0.05, 0.05, 0.04, DARK, { x: 0.63, y: 1.04, z: z * 1.2 });
    p.box(0.13, 0.5, 0.13, LYNX, { x: 0.46, y: 0.25, z: z * 1.15 });
    p.box(0.2, 0.08, 0.14, LYNX_CREAM, { x: 0.52, y: 0.04, z: z * 1.15 });
    p.box(0.3, 0.08, 0.16, LYNX, { x: -0.1, y: 0.05, z: z * 2.3 });
  }
  for (const [x, y, z] of [
    [-0.2, 0.5, 0.26],
    [-0.35, 0.4, 0.26],
    [-0.1, 0.32, 0.26],
    [-0.2, 0.5, -0.26],
    [-0.4, 0.34, -0.26],
  ]) {
    p.box(0.08, 0.08, 0.03, '#6b543a', { x, y, z });
  }
  return p.geometry();
}

/** The same lynx slipping away: low to the ground with its head down, in the middle of a stride. */
export function lynxWalking() {
  const kit = animalKit('lynx');
  if (kit) return standingShape(kit, { nod: 0.3, legs: [0.36, -0.34, -0.3, 0.38], lift: 1e-3, drop: 0.03 });
  const p = animalParts()
    .box(0.95, 0.42, 0.44, LYNX, { y: 0.5, rz: 0.06 })
    .box(0.36, 0.3, 0.4, LYNX, { x: 0.65, y: 0.52 })
    .box(0.2, 0.22, 0.14, LYNX_CREAM, { x: 0.68, y: 0.42, z: 0.22 })
    .box(0.2, 0.22, 0.14, LYNX_CREAM, { x: 0.68, y: 0.42, z: -0.22 })
    .box(0.13, 0.13, 0.2, LYNX_CREAM, { x: 0.86, y: 0.46 })
    .box(0.06, 0.05, 0.08, DARK, { x: 0.94, y: 0.5 })
    .box(0.34, 0.12, 0.13, LYNX, { x: -0.62, y: 0.55, rz: 0.2 })
    .box(0.12, 0.12, 0.14, DARK, { x: -0.84, y: 0.6 });
  for (const z of [-0.13, 0.13]) {
    p.box(0.1, 0.2, 0.08, LYNX, { x: 0.57, y: 0.78, z, rz: z * 0.5 });
    p.box(0.05, 0.16, 0.05, DARK, { x: 0.57, y: 0.94, z: z * 1.15 });
  }
  for (const x of [-0.38, 0.38]) {
    for (const z of [-0.14, 0.14]) p.box(0.12, 0.32, 0.12, LYNX, { x, y: 0.17, z: z * 1.3 });
  }
  return p.geometry();
}

// --- Seals ------------------------------------------------------------------------------------

const SEAL = '#a6a198';

/** A grey seal hauled out on its belly, without its head: a long fat body, a tail of flippers and a pair of front flippers. */
export function sealBody() {
  const p = animalParts()
    .box(1.5, 0.55, 0.7, SEAL, { x: 0.05, y: 0.3 })
    .box(0.7, 0.36, 0.5, '#99948b', { x: -0.95, y: 0.2 })
    .box(1.1, 0.12, 0.6, '#d6d2c6', { x: 0.1, y: 0.04 })
    .box(0.5, 0.08, 0.16, '#7d786f', { x: -1.4, y: 0.3, z: 0.16 })
    .box(0.5, 0.08, 0.16, '#7d786f', { x: -1.4, y: 0.3, z: -0.16 });
  for (const side of [-1, 1]) {
    p.box(0.34, 0.07, 0.17, '#857f76', { x: 0.45, y: 0.12, z: side * 0.42, ry: side * 0.5 });
    p.box(0.1, 0.08, 0.06, '#7a756c', { x: -0.1, y: 0.62, z: side * 0.18 });
  }
  for (const [x, z] of [
    [0, 0.2],
    [-0.4, -0.18],
    [0.3, -0.22],
    [-0.7, 0.14],
  ]) {
    p.box(0.14, 0.04, 0.12, '#7a756c', { x, y: 0.6, z });
  }
  return p.geometry();
}

/** A seal's head on its neck, with big dark eyes, whiskers and a blunt snout, as it lifts it to look about; the origin is at its neck. */
export function sealHead() {
  return animalParts()
    .box(0.32, 0.3, 0.36, '#938e85', { x: 0.12, y: 0.12 })
    .box(0.16, 0.18, 0.26, '#b1ab9f', { x: 0.3, y: 0.06 })
    .box(0.07, 0.06, 0.1, DARK, { x: 0.4, y: 0.12 })
    .box(0.06, 0.09, 0.05, DARK, { x: 0.22, y: 0.17, z: 0.17 })
    .box(0.06, 0.09, 0.05, DARK, { x: 0.22, y: 0.17, z: -0.17 })
    .box(0.06, 0.02, 0.4, '#e3dfd2', { x: 0.36, y: 0.03 })
    .geometry();
}

// --- Bats and butterflies ---------------------------------------------------------------------

/** A bat in flight, wings spread in a shallow V and ears pricked: about a hand across. */
export function bat() {
  const p = animalParts()
    .box(0.12, 0.08, 0.08, '#2c2a2e', { x: 0.02 })
    .box(0.06, 0.06, 0.07, '#35323a', { x: 0.1, y: 0.03 })
    .box(0.03, 0.05, 0.02, '#2c2a2e', { x: 0.1, y: 0.09, z: 0.025 })
    .box(0.03, 0.05, 0.02, '#2c2a2e', { x: 0.1, y: 0.09, z: -0.025 });
  for (const side of [-1, 1]) {
    p.box(0.16, 0.012, 0.24, '#3a3640', { x: 0, y: 0.05, z: side * 0.15, rx: -side * 0.45 });
    p.box(0.1, 0.012, 0.18, '#3a3640', { x: -0.03, y: 0.12, z: side * 0.3, rx: -side * 0.8 });
  }
  return p.geometry();
}

/** A butterfly: two wings held up in a V over a thin body, white so that each is tinted its own colour. */
export function butterfly() {
  const p = new PartsBuilder().box(0.012, 0.012, 0.09, '#2c2a26', { y: 0.02, rx: 0 });
  for (const side of [-1, 1]) {
    p.box(0.1, 0.008, 0.09, '#ffffff', { x: 0.01, y: 0.04, z: side * 0.055, rx: -side * 0.55 });
    p.box(0.07, 0.008, 0.06, '#e8e8e8', { x: -0.05, y: 0.035, z: side * 0.05, rx: -side * 0.5 });
  }
  return p.geometry();
}

// --- Falcons and lizards ----------------------------------------------------------------------

const FALCON_BACK = '#6f5f4e';
const FALCON_PALE = '#e6dac4';
const FALCON_DARK = '#3a322b';

/** A falcon soaring, wings out and swept back, its tail fanned, pale below and barred dark on top: a little over a metre across. */
export function falconFlying() {
  const p = animalParts()
    .box(0.62, 0.16, 0.2, FALCON_PALE)
    .box(0.18, 0.15, 0.17, FALCON_PALE, { x: 0.38, y: 0.02 })
    .box(0.08, 0.05, 0.05, FALCON_DARK, { x: 0.5, y: 0.0 })
    .box(0.4, 0.04, 0.2, FALCON_BACK, { x: -0.5, y: 0.0 })
    .box(0.18, 0.035, 0.3, FALCON_DARK, { x: -0.72, y: 0.006 });
  for (const side of [-1, 1]) {
    p.box(0.34, 0.035, 0.55, FALCON_BACK, { x: -0.02, y: 0.06, z: side * 0.37, ry: side * 0.25, rx: -side * 0.06 });
    p.box(0.28, 0.03, 0.5, FALCON_DARK, { x: -0.22, y: 0.07, z: side * 0.85, ry: side * 0.5, rx: -side * 0.1 });
  }
  return p.geometry();
}

/** A falcon sitting upright on its ledge, its back to the cliff and its head turned, with its tail hanging. */
export function falconSitting() {
  return animalParts()
    .box(0.24, 0.42, 0.2, FALCON_BACK, { y: 0.28, rz: -0.18 })
    .box(0.2, 0.3, 0.16, FALCON_PALE, { x: 0.06, y: 0.26, rz: -0.18 })
    .box(0.17, 0.17, 0.16, FALCON_PALE, { x: 0.1, y: 0.56 })
    .box(0.08, 0.06, 0.05, FALCON_DARK, { x: 0.2, y: 0.55 })
    .box(0.1, 0.4, 0.16, FALCON_DARK, { x: -0.12, y: 0.1, rz: 0.2 })
    .box(0.1, 0.12, 0.05, '#d8b43a', { x: 0.05, y: 0.04, z: 0.06 })
    .geometry();
}

/** A heap of dry sticks on a ledge: a flat nest a metre across, the sticks crossed every way. */
export function stickNest() {
  const p = new PartsBuilder();
  const tones = ['#7a6249', '#6d5740', '#8a7050', '#5f4b36'];
  for (let k = 0; k < 14; k++) {
    const a = k * 2.399;
    const r = 0.18 + (k % 4) * 0.12;
    p.box(0.6 + (k % 3) * 0.12, 0.05, 0.05 + (k % 2) * 0.01, tones[k % 4], {
      x: Math.cos(a) * r,
      y: 0.04 + (k % 3) * 0.04 + k * 0.003,
      z: Math.sin(a) * r,
      ry: a * 2,
    });
  }
  p.box(0.5, 0.1, 0.5, '#a89878', { y: 0.07 });
  return p.geometry();
}

/** A lizard lying flat, a hand long, with its head up a little and its tail curved out behind. */
export function lizard() {
  const p = animalParts()
    .box(0.1, 0.03, 0.045, '#7d8a52', { x: 0.01, y: 0.03 })
    .box(0.05, 0.03, 0.035, '#8a9658', { x: 0.075, y: 0.045 })
    .box(0.09, 0.02, 0.025, '#6f7a48', { x: -0.095, y: 0.025, ry: 0.15 })
    .box(0.08, 0.015, 0.018, '#6f7a48', { x: -0.17, y: 0.02, ry: 0.4 });
  for (const side of [-1, 1]) {
    p.box(0.035, 0.012, 0.03, '#6f7a48', { x: 0.04, y: 0.015, z: side * 0.04, ry: side * 0.5 });
    p.box(0.035, 0.012, 0.03, '#6f7a48', { x: -0.04, y: 0.015, z: side * 0.04, ry: -side * 0.5 });
  }
  return p.geometry();
}

// --- Rocks ------------------------------------------------------------------------------------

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

/** A body with a wing out to each side, hinged at `hinge` metres to either side of its middle. */
function withWings(body, wing, hinge) {
  const group = new THREE.Group();
  group.add(meshOf(body));
  for (const side of [-1, 1]) {
    const mesh = meshOf(wing);
    mesh.position.z = side * hinge;
    if (side < 0) mesh.rotation.x = Math.PI;
    group.add(mesh);
  }
  return group;
}

/** A squirrel on a bit of trunk, as the object viewer shows it. */
function squirrelOnTrunk() {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8), flatMaterial('#6b5039'));
  trunk.position.set(0.4, 0.8, 0);
  const squirrel = meshOf(squirrelClinging());
  squirrel.position.y = 0.3;
  group.add(trunk, squirrel);
  return group;
}

/** A seal lying with its head up. */
function sealWithHead() {
  const group = new THREE.Group();
  group.add(meshOf(sealBody()));
  const head = meshOf(sealHead());
  head.position.set(0.75, 0.4, 0);
  head.rotation.z = 0.5;
  group.add(head);
  return group;
}

/** Every animal on its own, facing +X, for the object viewer: [id, name, create]. */
export const CRITTER_MODELS = [
  ['stork', 'Stork', () => meshOf(storkStanding())],
  ['stork.flying', 'Stork (flying)', () => meshOf(storkFlying())],
  ['heron.standing', 'Heron', () => meshOf(heronStanding())],
  ['heron.flying', 'Heron (flying)', () => withWings(heronFlying(), heronWing(), 0.12)],
  ['swan', 'Swan', () => meshOf(swan())],
  ['cygnet', 'Cygnet', () => meshOf(swan(true))],
  ['beaver', 'Beaver (swimming)', () => meshOf(beaverSwimming())],
  ['hare', 'Hare', () => meshOf(hareSitting())],
  ['hedgehog', 'Hedgehog', () => meshOf(hedgehogWalking())],
  ['hedgehog.curled', 'Hedgehog (curled up)', () => meshOf(hedgehogCurled())],
  ['squirrel', 'Squirrel (on its trunk)', () => squirrelOnTrunk()],
  ['marmot', 'Marmot', () => meshOf(marmotStanding())],
  ['lynx', 'Lynx', () => meshOf(lynxSitting())],
  ['lynx.walking', 'Lynx (slipping away)', () => meshOf(lynxWalking())],
  ['seal', 'Seal', () => sealWithHead()],
  ['bat', 'Bat', () => meshOf(bat())],
  ['butterfly', 'Butterfly', () => meshOf(butterfly())],
  ['falcon.flying', 'Falcon (flying)', () => meshOf(falconFlying())],
  ['falcon', 'Falcon (on its ledge)', () => meshOf(falconSitting())],
  ['falcon.nest', 'Falcon nest', () => meshOf(stickNest())],
  ['lizard', 'Lizard', () => meshOf(lizard())],
];
