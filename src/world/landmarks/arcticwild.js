// The animals of the frozen sea (see FROZENSEA's north.wild in layout.js), all of them out on the sea
// ice beyond the ridge, where no car comes: ringed seals lying by the holes they breathe through, which
// lift their heads and look about; walruses in a heap near the northern quay; and far out a polar bear
// with her two cubs. The reindeer and the foxes ashore are herds (see HERDS in layout.js).
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { FROZENSEA } from '../layout.js';
import { ANIMAL_BEVEL, PartsBuilder, vertexColorMaterial } from '../build.js';
import { KINDS } from '../herds.js';
import { TOP } from '../seaice.js';
import { createFlock } from './alpinewild.js';

const SEAL = '#8b929a';
const SEAL_PALE = '#c3c8cb';
const HIDE = '#8d6550';
const HIDE_PALE = '#a87c62';
const DARK = '#2c2d30';

const parts = () => new PartsBuilder({ bevel: ANIMAL_BEVEL });

/** A seal lying on its belly, facing +X, but for its head; its neck is at (0.55, 0.3). */
const sealBody = () =>
  parts()
    .add(new THREE.IcosahedronGeometry(0.5, 1), SEAL, { y: 0.27, sx: 1.7, sy: 0.56, sz: 0.74 })
    .add(new THREE.IcosahedronGeometry(0.42, 1), SEAL_PALE, { x: 0.08, y: 0.18, sx: 1.6, sy: 0.4, sz: 0.76 })
    .box(0.5, 0.07, 0.16, SEAL, { x: -1, y: 0.14, z: 0.1, ry: 0.3 })
    .box(0.5, 0.07, 0.16, SEAL, { x: -1, y: 0.14, z: -0.1, ry: -0.3 })
    .box(0.18, 0.06, 0.36, SEAL, { x: 0.36, y: 0.08, z: 0.42, ry: 0.5 })
    .box(0.18, 0.06, 0.36, SEAL, { x: 0.36, y: 0.08, z: -0.42, ry: -0.5 })
    .geometry();

const sealHead = () =>
  parts()
    .add(new THREE.IcosahedronGeometry(0.24, 1), SEAL, { x: 0.2, y: 0.06, sx: 1.3, sy: 0.9, sz: 0.9 })
    .box(0.16, 0.13, 0.18, SEAL_PALE, { x: 0.45, y: 0 })
    .box(0.05, 0.05, 0.07, DARK, { x: 0.53, y: 0.04 })
    .box(0.05, 0.06, 0.32, DARK, { x: 0.36, y: 0.12 })
    .geometry();

/** A walrus lying, facing +X, but for its head; its neck is at (1, 0.75). */
const walrusBody = () =>
  parts()
    .add(new THREE.IcosahedronGeometry(1, 1), HIDE, { y: 0.6, sx: 1.55, sy: 0.64, sz: 0.86 })
    .add(new THREE.IcosahedronGeometry(0.8, 1), HIDE_PALE, { x: 0.55, y: 0.7, sx: 1, sy: 0.78, sz: 0.86 })
    .box(0.7, 0.12, 0.4, HIDE_PALE, { x: -1.65, y: 0.16, z: 0.2, ry: 0.3 })
    .box(0.7, 0.12, 0.4, HIDE_PALE, { x: -1.65, y: 0.16, z: -0.2, ry: -0.3 })
    .box(0.36, 0.12, 0.7, HIDE_PALE, { x: 0.8, y: 0.12, z: 0.86, ry: 0.5 })
    .box(0.36, 0.12, 0.7, HIDE_PALE, { x: 0.8, y: 0.12, z: -0.86, ry: -0.5 })
    .geometry();

const walrusHead = () =>
  parts()
    .add(new THREE.IcosahedronGeometry(0.4, 1), HIDE, { x: 0.25, y: 0.1 })
    .box(0.26, 0.3, 0.44, '#c4a08a', { x: 0.58, y: -0.02 })
    .box(0.08, 0.6, 0.08, '#efe6cf', { x: 0.64, y: -0.36, z: 0.13, rz: 0.14 })
    .box(0.08, 0.6, 0.08, '#efe6cf', { x: 0.64, y: -0.36, z: -0.13, rz: 0.14 })
    .box(0.05, 0.07, 0.5, DARK, { x: 0.46, y: 0.24 })
    .geometry();

/**
 * Animals that lie where they are, their bodies in one mesh and their heads in another: `lying` is
 * [{ x, z, heading, scale }], `neck` where a head is joined on, and `up` how far it is raised to look about.
 */
function createLying(group, name, body, head, lying, neck, up) {
  const meshes = [body, head].map(geometry => {
    const mesh = new THREE.InstancedMesh(geometry, vertexColorMaterial, lying.length);
    mesh.name = name;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  });
  const root = new THREE.Object3D();
  const joint = new THREE.Object3D();
  joint.rotation.order = 'YZX';
  joint.position.set(...neck, 0);
  root.add(joint);
  const place = time => {
    lying.forEach((animal, i) => {
      root.position.set(animal.x, TOP, animal.z);
      root.rotation.y = animal.heading;
      root.scale.setScalar(animal.scale);
      // Now and then it lifts its head, looks one way and the other, and lays it down again.
      const t = (time * 0.055 + i * 0.391) % 1;
      const raised = t < 0.4 ? Math.sin((t / 0.4) * Math.PI) ** 0.6 : 0;
      joint.rotation.set(0, raised * 0.7 * Math.sin(t * 24 + i), up * raised - 0.12);
      root.updateMatrixWorld(true);
      meshes[0].setMatrixAt(i, root.matrixWorld);
      meshes[1].setMatrixAt(i, joint.matrixWorld);
    });
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  };
  place(0);
  for (const mesh of meshes) mesh.computeBoundingSphere();
  return place;
}

/** Builds the animals, a kind at a time. `update(time, dt, player)` moves them. */
export function* arcticWildSlices(group) {
  const random = createRandom(7450);
  const { seals, walrus, bears } = FROZENSEA.north.wild;

  // Each seal lies with its nose to its own hole, or to one it shares.
  const holes = new PartsBuilder();
  const lying = seals.flatMap(({ x, z, count }) =>
    Array.from({ length: count }, (_, k) => {
      const a = (k / count) * Math.PI * 2 + random();
      const hole = { x: x + Math.cos(a) * 3.4, z: z + Math.sin(a) * 3.4 };
      const heading = random() * Math.PI * 2;
      holes.add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 9), '#1f4252', { ...hole, y: TOP + 0.03 });
      holes.add(new THREE.TorusGeometry(0.47, 0.09, 4, 9), '#e6f0f5', { ...hole, y: TOP + 0.04, rx: Math.PI / 2 });
      return {
        x: hole.x - Math.cos(heading) * 1.75,
        z: hole.z + Math.sin(heading) * 1.75,
        heading,
        scale: 0.95 + random() * 0.25,
      };
    }),
  );
  group.add(holes.mesh({ castShadow: false }));
  const moveSeals = createLying(group, 'arctic-seals', sealBody(), sealHead(), lying, [0.6, 0.3], 0.75);
  yield 'seals';
  // The walruses close together, all ways round.
  const heap = Array.from({ length: walrus.count }, (_, k) => {
    const ring = k === 0 ? 0 : 1;
    const a = (k / (walrus.count - 1)) * Math.PI * 2;
    return {
      x: walrus.x + Math.cos(a) * 3.3 * ring,
      z: walrus.z + Math.sin(a) * 3.3 * ring,
      heading: -a + (random() - 0.5) * 1.6,
      scale: 0.85 + random() * 0.3,
    };
  });
  const moveWalrus = createLying(group, 'arctic-walrus', walrusBody(), walrusHead(), heap, [1.05, 0.8], 0.45);
  yield 'walrus';

  const spot = () => {
    const [a, r] = [random() * Math.PI * 2, Math.sqrt(random()) * bears.radius * 0.85];
    return { x: bears.x + Math.cos(a) * r, z: bears.z + Math.sin(a) * r };
  };
  const family = yield* createFlock(group, KINDS.polarBear, {
    name: 'arctic-bears',
    count: bears.count,
    young: bears.young,
    home: bears,
    radius: bears.radius,
    spot,
    refuge: spot,
    keep: animal => {
      const out = Math.hypot(animal.x - bears.x, animal.z - bears.z);
      if (out <= bears.radius) return;
      animal.x = bears.x + ((animal.x - bears.x) * bears.radius) / out;
      animal.z = bears.z + ((animal.z - bears.z) * bears.radius) / out;
    },
    height: () => TOP,
    random,
    watch: 130,
    shy: 20,
    seen: 460,
  });
  yield 'bears';
  return {
    update(time, dt, player) {
      moveSeals(time);
      moveWalrus(time);
      if (player) family.update(dt, player);
    },
    /** Where each lies or walks, for the tests. */
    animals: () => [...lying, ...heap, ...family.animals].map(({ x, z }) => ({ x, z })),
  };
}
