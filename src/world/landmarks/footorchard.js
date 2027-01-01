// The foothills' orchard: rows of apple and plum trees seven metres apart each way, wide enough to
// drive between, with two pickers, ladders against the trees, crates and a hand cart at the foot of
// some, and a few painted beehives with bees about them at the far end.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS, FOOTWORK } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { foliageMaterial } from '../detail.js';
import { FRUIT, fruitTreeGeometry } from '../scenery.js';
import { framer } from './frame.js';
import { POSES } from '../people.js';
import { handsOfPerson, person, place } from './footfolk.js';

const WOOD = '#9a7550';
const DARK_WOOD = '#6f5238';
const CRATE = '#b48a55';
const HIVES = ['#4f86b8', '#e0b13d', '#6b9a54', '#c0563f'];

/** Leaves on the trees: the apples' still mostly green, the plums' gone dark and a little purple. */
function leafColor(fruit, random) {
  return fruit === 'plum'
    ? new THREE.Color().setHSL(0.22 + random() * 0.05, 0.3 + random() * 0.08, 0.3 + random() * 0.05)
    : new THREE.Color().setHSL(0.17 + random() * 0.05, 0.38 + random() * 0.08, 0.35 + random() * 0.06);
}

/** Builds it all at once (see footOrchardSlices). */
export const buildFootOrchard = (group, obstacles) => runToEnd(footOrchardSlices(group, obstacles));

/** Builds the orchard, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* footOrchardSlices(group, obstacles) {
  const { trees } = FOOTWORK.orchard;
  const dummy = new THREE.Object3D();
  const random = createRandom(7743);
  for (const fruit of ['apple', 'plum']) {
    const own = trees.filter(tree => tree.fruit === fruit);
    const mesh = new THREE.InstancedMesh(fruitTreeGeometry(fruit, true), foliageMaterial('boughs'), own.length);
    own.forEach((tree, i) => {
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
    group.add(mesh);
    yield 'trees';
  }

  const parts = new PartsBuilder({ bevel: 0.03 });
  const tree = (row, i) => trees[row * 10 + i];
  const [orchard] = [FOOTWORK.orchard];
  /** A frame at (a, c) in the land's own frame, turned to the fields' rotation plus `turn`. */
  const frameAt = (a, c, turn = 0) => {
    const spot = FOOTHILLS.spot(a, c);
    return framer({ x: spot.x, z: spot.z, rotation: FOOTHILLS.fields.rotation + turn });
  };
  const crate = (frame, lx, y, lz, full) => {
    parts.box(0.62, 0.34, 0.44, CRATE, frame.at(lx, y + 0.17, lz));
    parts.box(0.64, 0.03, 0.46, DARK_WOOD, frame.at(lx, y + 0.19, lz));
    if (full) parts.box(0.54, 0.04, 0.36, full, frame.at(lx, y + 0.34, lz));
  };

  // Crates at the foot of three trees, each a stack of two close in to the trunk, on its diagonal.
  [
    [2, 0, FRUIT.apple],
    [6, 9, FRUIT.plum],
    [9, 4, null],
  ].forEach(([row, i, full], n) => {
    const t = tree(row, i);
    const frame = frameAt(t.a + 0.5, t.c + 0.5, n * 0.5);
    crate(frame, 0, 0, 0, null);
    crate(frame, 0, 0.34, 0.02, full);
    obstacles.push({ ...frame.local(0, 0), radius: 0.4 });
  });
  yield 'crates';

  // Two ladders against trees, with a picker by each, all close in to the trunks.
  [
    [4, 3, { build: 'woman', jacket: '#b5402f', trousers: '#5a4a3a', skirt: true, apron: '#e6dfcc', sleeves: 'short' }],
    [8, 6, { jacket: '#3f6f9a', trousers: '#4d4a40', braces: '#5b4636', beard: true }],
  ].forEach(([row, i, dress]) => {
    const t = tree(row, i);
    const foot = FOOTHILLS.spot(t.a + 0.6, t.c + 0.6);
    const [dx, dz] = [t.x - foot.x, t.z - foot.z];
    const length = Math.hypot(dx, dz);
    const [ux, uz] = [dx / length, dz / length];
    const [sx, sz] = [-uz, ux];
    const base = terrainHeight(foot.x, foot.z);
    const end = { x: foot.x + ux * (length - 0.2), y: base + 2.9, z: foot.z + uz * (length - 0.2) };
    for (const side of [-0.22, 0.22]) {
      parts.beam(
        { x: foot.x + sx * side, y: base - 0.05, z: foot.z + sz * side },
        { x: end.x + sx * side, y: end.y, z: end.z + sz * side },
        0.05,
        WOOD,
        0.07,
      );
    }
    for (let k = 1; k <= 8; k++) {
      const f = k / 9;
      const [px, py, pz] = [foot.x + (end.x - foot.x) * f, base + (end.y - base) * f, foot.z + (end.z - foot.z) * f];
      parts.beam(
        { x: px - sx * 0.22, y: py, z: pz - sz * 0.22 },
        { x: px + sx * 0.22, y: py, z: pz + sz * 0.22 },
        0.035,
        WOOD,
      );
    }
    obstacles.push({ x: foot.x, z: foot.z, radius: 0.3 });
    // The picker stands on the ground the other side of the trunk, with a basket, looking up at the tree.
    const stand = FOOTHILLS.spot(t.a - 0.6, t.c + 0.6);
    const picker = { ...dress, shirt: true, hat: '#c9a23c', pose: POSES.carry };
    const hands = handsOfPerson(picker);
    place(
      parts,
      person(picker).box(0.36, 0.24, 0.3, '#b48a55', {
        x: (hands.l.x + hands.r.x) / 2,
        y: hands.l.y - 0.03,
        z: hands.l.z + 0.06,
      }),
      {
        ...stand,
        y: terrainHeight(stand.x, stand.z),
        ry: Math.atan2(t.x - stand.x, t.z - stand.z),
      },
    );
    obstacles.push({ ...stand, radius: 0.4 });
  });
  yield 'pickers';

  // A hand cart with crates at the west end, across the way in.
  const middle = (orchard.c0 + orchard.c1) / 2;
  const cart = frameAt(orchard.a0 + 2.5, middle, Math.PI / 2);
  parts.box(1.1, 0.12, 1.8, '#6f5238', cart.at(0, 0.7, 0));
  for (const x of [-0.58, 0.58]) parts.box(0.06, 0.4, 1.8, '#6f5238', cart.at(x, 0.9, 0));
  parts.box(1.2, 0.4, 0.06, '#6f5238', cart.at(0, 0.9, -0.9));
  for (const x of [-0.65, 0.65])
    parts.add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 10), '#4f3b29', cart.at(x, 0.42, 0.1, { rz: Math.PI / 2 }));
  parts.box(0.08, 0.08, 1.4, '#6f5238', cart.at(0, 0.8, 2.3, { rx: 0.1 }));
  crate(cart, -0.25, 0.76, -0.3, FRUIT.apple);
  crate(cart, 0.25, 0.76, 0.3, FRUIT.apple);
  obstacles.push({ ...cart.local(0, 0.2), halfX: 0.7, halfZ: 1.2, rotation: cart.rotation, radius: 0 });
  yield 'cart';

  // The hives, in a row at the east end beyond the last of the trees.
  const hives = [-1.5, 0, 1.5].map((dc, k) => {
    const frame = frameAt(orchard.a0 + 79.5, middle + dc, Math.PI / 2);
    parts.box(0.08, 0.32, 0.5, DARK_WOOD, frame.at(-0.26, 0.14, 0));
    parts.box(0.08, 0.32, 0.5, DARK_WOOD, frame.at(0.26, 0.14, 0));
    parts.box(0.62, 0.5, 0.52, HIVES[k % HIVES.length], frame.at(0, 0.52, 0));
    parts.box(0.64, 0.06, 0.54, '#f0e8d4', frame.at(0, 0.62, 0));
    parts.box(0.74, 0.08, 0.64, '#5b5a55', frame.at(0, 0.81, 0));
    parts.box(0.34, 0.04, 0.04, '#2b2622', frame.at(0, 0.33, 0.27));
    obstacles.push({ ...frame.local(0, 0), halfX: 0.4, halfZ: 0.35, rotation: frame.rotation, radius: 0 });
    return frame.local(0, 0);
  });
  yield 'hives';
  group.add(parts.mesh());

  // Bees about the hives: little dark and yellow boxes flitting in loops. Left out at night.
  const beeParts = new PartsBuilder()
    .box(0.1, 0.07, 0.07, '#2f2b26')
    .box(0.04, 0.075, 0.075, '#e0b13d', { x: 0.01 })
    .box(0.04, 0.02, 0.14, '#e8ecee', { y: 0.05 });
  const bees = new THREE.InstancedMesh(beeParts.geometry(), vertexColorMaterial, 9);
  const beeSphere = new THREE.Sphere(
    new THREE.Vector3(hives[1].x, terrainHeight(hives[1].x, hives[1].z) + 1, hives[1].z),
    5,
  );
  bees.boundingSphere = beeSphere;
  group.add(bees);

  const update = (time, night = 0) => {
    for (let i = 0; i < 9; i++) {
      const hive = hives[i % 3];
      const a = time * (1.1 + (i % 3) * 0.3) + i * 2.1;
      const r = 0.7 + 0.5 * Math.sin(time * 0.7 + i);
      dummy.position.set(
        hive.x + Math.cos(a) * r,
        terrainHeight(hive.x, hive.z) + 0.9 + 0.35 * Math.sin(a * 1.7 + i),
        hive.z + Math.sin(a * 1.3) * r,
      );
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(night > 0.5 ? 0 : 1);
      dummy.updateMatrix();
      bees.setMatrixAt(i, dummy.matrix);
    }
    bees.instanceMatrix.needsUpdate = true;
  };
  // The bees are put about the hives now, so the landmark's reach is where it stands.
  update(0);
  return { update };
}
