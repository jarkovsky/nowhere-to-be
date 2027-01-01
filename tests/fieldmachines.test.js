import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { useModels } from '../src/vehicles/modelled.js';
import { LOGGING, MINE } from '../src/world/layout.js';
import { terrainHeight } from '../src/world/terrain.js';
import { HEADER, LANE, TAIL, combineHarvester, farmTractor } from '../src/world/landmarks/fields.js';
import { buildLogging } from '../src/world/landmarks/logging.js';
import { buildMine } from '../src/world/landmarks/mine.js';
import { model } from '../src/world/models.js';

/** Everything drawn at or under `root` near to (or `far` off), as [mesh, its points where they stand]. */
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
  // To the point: a box round a turned box is bigger than what is in it.
  for (const mesh of meshes) box.expandByObject(mesh, true);
  return box;
};
const lods = root => {
  const list = [];
  root.traverse(object => object.isLOD && list.push(object));
  return list;
};
const triangles = meshes => meshes.reduce((sum, { geometry }) => sum + geometry.attributes.position.count / 3, 0);

test('the combine stands on its four wheels, its table as wide as its pass, and only the reel and the wheels turn', () => {
  const machine = combineHarvester();
  const meshes = drawn(machine.root);
  // The body, its glass, the reel, the cut wheat and the four wheels.
  assert.equal(meshes.length, 8);
  const all = roomOf(meshes);
  assert.ok(all.max.x - all.min.x >= HEADER && all.max.x - all.min.x < HEADER + 0.5, `${all.max.x - all.min.x} m wide`);
  // Its origin is 0.06 m above the ground.
  assert.ok(Math.abs(all.min.y - 0.06) < 0.02, `down to ${all.min.y}`);
  assert.ok(Math.abs(all.max.z - TAIL) < 0.6, 'the chaff comes out at its tail');
  assert.deepEqual(
    machine.wheels.map(w => w.steers),
    [false, false, true, true],
  );
  for (const { pivot, mesh, radius } of machine.wheels) {
    const { min, max } = roomOf([mesh]);
    assert.ok(
      Math.abs((max.y - min.y) / 2 - radius) < 0.02,
      `a wheel ${max.y - min.y} m high turns as one of ${radius}`,
    );
    assert.ok(Math.abs(pivot.position.y - radius - 0.06) < 1e-6);
  }
  // The reel turns clear of the ground, the auger and the body, however far round it is.
  for (let turn = 0; turn < 1; turn += 0.17) {
    machine.reel.rotation.x = -turn;
    machine.root.updateMatrixWorld(true);
    const reel = roomOf([machine.reel.children[0]]);
    assert.ok(reel.min.y > 0.6 && reel.max.z < -3.1 && reel.max.x < HEADER / 2, JSON.stringify(reel));
  }
  // The circles it is met by reach from its table to its tail.
  const behind = Math.max(...machine.hits.map(([, z, radius]) => z + radius));
  const ahead = Math.min(...machine.hits.map(([, z, radius]) => z - radius));
  assert.ok(behind > 5.7 && ahead < -4.6);
});

test('the plough and the mower hang on the back of the tractor, as wide as its pass and no wider', () => {
  for (const implement of ['plough', 'mower']) {
    const { root, hits } = farmTractor('#4f8a4b', implement);
    const [lod] = lods(root);
    const tool = roomOf(drawn(lod));
    assert.ok(tool.max.x - tool.min.x < LANE + 0.15, `${implement}: ${tool.max.x - tool.min.x} m wide`);
    assert.ok(tool.max.x - tool.min.x > LANE - 0.9, `${implement}: ${tool.max.x - tool.min.x} m wide`);
    // It meets the ends of the tractor's lower links, and stays inside the circles it is met by.
    assert.ok(tool.min.z > 2 && tool.min.z < 2.36, `${implement} starts ${tool.min.z} m behind`);
    assert.ok(tool.max.z < hits.at(-1)[1] + hits.at(-1)[2] + 0.75, `${implement} ends ${tool.max.z} m behind`);
    // The mower's skids slide on the ground, and the plough's shares are in it.
    const depth = tool.min.y - 0.06;
    assert.ok(
      implement === 'mower' ? depth > -0.01 && depth < 0.08 : depth < 0 && depth > -0.12,
      `${implement}: ${depth}`,
    );
  }
});

test('the skidder stands on the ground of its glade, and what is solid of it is as big as it is', () => {
  const [scene, obstacles] = [new THREE.Scene(), []];
  buildLogging(scene, obstacles);
  const [lod] = lods(scene);
  const { x, z, rotation } = LOGGING.skidder;
  const wheels = model('skidder').parts.filter(node => node.name.startsWith('wheel'));
  assert.equal(wheels.length, 4);
  lod.updateMatrixWorld(true);
  for (const { modelPosition } of wheels) {
    // The model faces -Z and the glade's frame +Z.
    const foot = lod.localToWorld(new THREE.Vector3(-modelPosition.x, 0, -modelPosition.z));
    assert.ok(
      Math.abs(foot.y - terrainHeight(foot.x, foot.z)) < 0.08,
      `a wheel is ${foot.y - terrainHeight(foot.x, foot.z)} m up`,
    );
  }
  const box = obstacles.find(o => o.rotation === rotation && Math.hypot(o.x - x, o.z - z) < 1);
  // In the frame of the obstacle, all but the corners of the blade and the mirrors is inside it.
  lod.position.set(0, 0, 0);
  lod.rotation.set(0, 0, 0);
  const own = roomOf(drawn(lod));
  assert.ok(Math.abs(own.max.z - own.min.z - 2 * box.halfZ) < 0.25, `${own.max.z - own.min.z} m long`);
  assert.ok(Math.abs(own.max.x - own.min.x - 2 * box.halfX) < 0.25, `${own.max.x - own.min.x} m wide`);
});

test('the ore carts stand on the rails, one of them loaded, and are drawn where they are', () => {
  const [scene, obstacles] = [new THREE.Scene(), []];
  buildMine(scene, obstacles);
  const [lod] = lods(scene);
  const near = roomOf(drawn(lod));
  for (const k of [0, 1]) {
    const at = {
      x: MINE.x + Math.sin(MINE.rotation) * MINE.carts[k],
      z: MINE.z + Math.cos(MINE.rotation) * MINE.carts[k],
    };
    assert.ok(near.containsPoint(new THREE.Vector3(at.x, near.min.y + 0.5, at.z)), `cart ${k}`);
    // The place it is told to be, which says how far off it is, is among the carts.
    assert.ok(Math.hypot(lod.position.x - at.x, lod.position.z - at.z) < 3);
    assert.ok(obstacles.some(o => Math.hypot(o.x - at.x, o.z - at.z) < 0.01 && o.halfZ === 0.85));
  }
  const cart = model('orecart');
  const load = cart.node('load').triangles;
  assert.equal(triangles(drawn(lod)), 2 * cart.triangles - load);
});

test('far off each machine is one simple shape in the room of the whole, and all are built in code without their models', () => {
  const makers = {
    combine: () => combineHarvester().root,
    plough: () => farmTractor('#b5402f', 'plough').root,
    mower: () => farmTractor('#b5402f', 'mower').root,
  };
  for (const [name, make] of Object.entries(makers)) {
    const [lod] = lods(make());
    const [near, far] = [drawn(lod), drawn(lod, true)];
    assert.equal(far.length, 1);
    assert.ok(triangles(far) < triangles(near) / 5, `${name}: ${triangles(far)} triangles far off`);
    const [a, b] = [roomOf(near), roomOf(far)];
    for (const axis of ['x', 'y', 'z']) {
      const slack = Math.max(Math.abs(a.min[axis] - b.min[axis]), Math.abs(a.max[axis] - b.max[axis]));
      assert.ok(slack < 0.45, `${name} is ${slack.toFixed(2)} m different along ${axis} far off`);
    }
  }
  useModels(false);
  try {
    for (const [name, make] of Object.entries(makers)) {
      const root = make();
      assert.equal(lods(root).length, 0, name);
      assert.ok(drawn(root).length > 2, name);
    }
    // The logging camp has its skidder in code. Of the mine there is nothing to see, but it is as solid.
    for (const [build, meshes] of [
      [buildLogging, 1],
      [buildMine, 0],
    ]) {
      const [scene, obstacles] = [new THREE.Scene(), []];
      build(scene, obstacles);
      assert.equal(drawn(scene).length, meshes);
      assert.ok(obstacles.length > 5);
    }
  } finally {
    useModels(true);
  }
});
