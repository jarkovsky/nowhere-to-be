import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { useModels } from '../src/vehicles/modelled.js';
import { LORRY } from '../src/core/stucklorry.js';
import { tipper } from '../src/world/landmarks/crew.js';
import { balerRig, loaderRig, lorryRig } from '../src/world/landmarks/hay.js';
import { parkedCars } from '../src/world/landmarks/parkedcars.js';
import { snowPlough } from '../src/world/landmarks/plough.js';
import { buildStuckLorry } from '../src/world/stucklorry.js';
import { PartsBuilder } from '../src/world/build.js';

/** Every mesh drawn at or under `root` near to, or `far` off. */
function drawn(root, far = false) {
  root.updateMatrixWorld(true);
  const list = [];
  const visit = object => {
    if (object.isMesh) list.push(object);
    const levels = object.isLOD ? [object.levels[far ? 1 : 0].object] : object.children;
    levels.forEach(visit);
  };
  visit(root);
  return list;
}

const roomOf = meshes => {
  const box = new THREE.Box3();
  for (const mesh of meshes) box.expandByObject(mesh, true);
  return box;
};
const triangles = meshes =>
  meshes.reduce((sum, { geometry, count = 1 }) => sum + (geometry.attributes.position.count / 3) * count, 0);
const lodOf = root => {
  let found = null;
  root.traverse(object => (found ??= object.isLOD ? object : null));
  return found;
};

/** That every wheel of `axles` stands on the ground, `lift` above the machine's own. */
function standsOn(root, axles, lift = 0) {
  root.updateMatrixWorld(true);
  for (const { pivot } of axles) {
    const foot = roomOf(drawn(pivot)).min.y;
    assert.ok(Math.abs(foot - lift) < 0.03, `a wheel is ${foot - lift} m up`);
  }
}

test('the baler stands behind the tractor on wheels of its own, and its back swings up to let a bale out', () => {
  const rig = balerRig();
  const machine = lodOf(rig.gate.parent.parent);
  standsOn(rig.root, rig.towed, 0.06);
  const room = roomOf(drawn(machine));
  assert.ok(room.max.x - room.min.x > 2.4 && room.max.x - room.min.x < 3, `${room.max.x - room.min.x} m wide`);
  assert.ok(room.max.z > 6.2 && room.max.z < 6.9, `it ends ${room.max.z} m behind`);
  // The body, the gate, the reel and the axle; from far off the one shape.
  assert.equal(drawn(machine).length, 4);
  assert.equal(drawn(machine, true).length, 1);
  assert.ok(triangles(drawn(machine)) < 4000 && triangles(drawn(machine, true)) < 500);
  // Open, a bale 1.7 m across goes out under it, and it is clear of the ground.
  rig.gate.rotation.x = -1.1;
  rig.gate.updateMatrixWorld(true);
  assert.ok(roomOf([rig.gate]).min.y > 1.2, `the gate opens to ${roomOf([rig.gate]).min.y} m`);
  // The reel never digs into the ground.
  for (let turn = 0; turn < 1; turn += 0.2) {
    rig.reel.rotation.x = turn;
    rig.reel.updateMatrixWorld(true);
    assert.ok(roomOf([rig.reel]).min.y > 0.06);
  }
});

test('the bale spike stays level as the loader lifts, from the height of a bale on the ground to over the lorry', () => {
  const { root, arm, held } = loaderRig();
  const at = lift => {
    arm.rotation.x = lift;
    held.rotation.x = -lift;
    root.updateMatrixWorld(true);
    const tip = held.localToWorld(new THREE.Vector3(0, 0, -0.75));
    const hinge = held.localToWorld(new THREE.Vector3());
    assert.ok(Math.abs(tip.y - hinge.y) < 1e-6, 'level');
    return tip.y;
  };
  // A bale on the ground has its middle at 0.85 m.
  assert.ok(Math.abs(at(-0.24) - 0.85) < 0.1, `down to ${at(-0.24)}`);
  assert.ok(at(0.95) > 3.7, `up to ${at(0.95)}`);
});

test('the lorry that takes the bales has room for them behind its cab, and rolls on its own wheels', () => {
  const { root, axles, hits } = lorryRig();
  standsOn(root, axles);
  assert.equal(axles.filter(axle => axle.steers).length, 2);
  const room = roomOf(drawn(root));
  assert.ok(Math.min(...hits.map(([, z, r]) => z - r)) < room.min.z + 0.3);
  assert.ok(Math.max(...hits.map(([, z, r]) => z + r)) > room.max.z - 0.3);
});

test('the snow plough is as wide as its lane at the blade, and its circles hold all of it', () => {
  const { root, axles, hits, light } = snowPlough();
  standsOn(root, axles);
  // The body, its glass, its blade, four parts that roll and the beacons; far off the one shape and the beacons.
  assert.equal(drawn(root).length, 8);
  assert.equal(drawn(root, true).length, 2);
  assert.ok(triangles(drawn(root, true)) < 1500);
  const room = roomOf(drawn(root));
  assert.ok(room.max.x - room.min.x < 4, `${room.max.x - room.min.x} m wide`);
  assert.ok(room.min.y > -0.03, `down to ${room.min.y}`);
  assert.ok(Math.min(...hits.map(([, z, r]) => z - r)) < room.min.z + 0.2, `it reaches ${room.min.z} m ahead`);
  assert.ok(Math.max(...hits.map(([, z, r]) => z + r)) > room.max.z - 0.4, `and ${room.max.z} m behind`);
  assert.ok(light.isMaterial);
});

test("the lorry stuck in the snow is as long as the drift's own lorry, its hook at its tow eye", () => {
  const { root, body, wheels, clods, eye, layout } = buildStuckLorry();
  standsOn(root, wheels);
  const room = roomOf(drawn(body));
  assert.ok(room.max.z > LORRY.half - 0.1 && room.max.z < LORRY.half + 0.15, `its tail is at ${room.max.z}`);
  assert.ok(room.min.z > -LORRY.half - 0.1, `its nose at ${room.min.z}`);
  assert.ok(eye > 0.6 && eye < 1.1);
  assert.ok(layout.front < -1 && layout.rear > 1.5);
  assert.ok(clods.isMesh);
  assert.ok(drawn(root, true).length < drawn(root).length);
});

test("the road crew's tipper lifts its bed about the tail and lets go at the back", () => {
  const { root, bed, axles, tip, radius } = tipper();
  assert.equal(axles.length, 6);
  for (const { pivot } of axles) assert.ok(Math.abs(pivot.position.y - radius) < 0.01);
  root.updateMatrixWorld(true);
  const front = bed.localToWorld(new THREE.Vector3(0, 0, -4)).y;
  bed.rotation.x = tip;
  root.updateMatrixWorld(true);
  assert.ok(bed.localToWorld(new THREE.Vector3(0, 0, -4)).y > front + 2.5);
});

test('only the parked cars near the camera are drawn whole, each kind in one mesh', () => {
  const cars = parkedCars(new PartsBuilder());
  for (let k = 0; k < 12; k++) cars.park('#8e2f2b', k % 3, { x: k * 15, y: 0, z: 0, heading: 0 });
  const park = cars.object();
  const shown = () => {
    const list = [];
    park.traverseVisible(object => object.isMesh && list.push(object));
    return list;
  };
  assert.equal(shown().length, 1);
  const [far] = shown();
  const all = far.geometry.drawRange.count / 3;
  assert.ok(all < 12 * 1600, `${all} triangles from far off`);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2, 0);
  camera.updateMatrixWorld();
  park.update(camera);
  const near = shown().filter(mesh => mesh.isInstancedMesh);
  assert.deepEqual(
    near.map(({ count }) => count),
    [1, 1, 1],
  );
  assert.ok(Math.abs(far.geometry.drawRange.count / 3 - all * 0.75) < 2, 'nine of the twelve are left in the far mesh');
  // It has its colour on its panels and not on its tyres.
  const { tinted } = near[0].geometry.attributes;
  assert.ok(tinted.array.includes(0) && tinted.array.includes(1));
});

test('without the models all of them are built in code', () => {
  useModels(false);
  try {
    for (const build of [balerRig, loaderRig, lorryRig, snowPlough, buildStuckLorry, tipper])
      assert.ok(drawn(build().root).length > 1, build.name);
    const parts = new PartsBuilder();
    const cars = parkedCars(parts);
    cars.park('#8e2f2b', 0, { x: 0, y: 0, z: 0, heading: 0 });
    assert.equal(cars.object(), null);
    assert.ok(!parts.isEmpty);
  } finally {
    useModels(true);
  }
});
