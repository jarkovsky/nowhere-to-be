// The plane that came down in the meadow, drawn from its model: it lies on the ground, what is solid
// covers it, its wheel can be driven over, and without the model it is built in code.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { useModels } from '../src/vehicles/modelled.js';
import { buildCrash } from '../src/world/landmarks/crash.js';
import { CRASH } from '../src/world/layout.js';
import { localFrame } from '../src/world/build.js';
import { terrainHeight } from '../src/world/terrain.js';

function built() {
  const scene = new THREE.Scene();
  const obstacles = [];
  buildCrash(scene, obstacles);
  return { scene, obstacles, lod: scene.children.find(child => child.isLOD) };
}

/** Every corner of a mesh, in the world. */
function* corners(mesh) {
  const at = new THREE.Vector3();
  const { position } = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) yield at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
}

test('the wreck lies on its belly, sunk in a little, near to and from far off', () => {
  const { lod } = built();
  assert.equal(lod.levels.length, 2);
  const { x, z, rotation } = CRASH;
  const local = localFrame(x, z, rotation);
  for (const { object } of lod.levels) {
    let lowest = Infinity;
    let nose = Infinity;
    for (const at of corners(object)) {
      lowest = Math.min(lowest, at.y - terrainHeight(at.x, at.z));
      const front = local(0, 3.1);
      nose = Math.min(nose, Math.hypot(at.x - front.x, at.z - front.z));
    }
    assert.ok(lowest < 0 && lowest > -0.7, `its lowest is ${lowest} above the ground`);
    assert.ok(nose < 0.4, 'its nose is towards its local +Z');
  }
  const [near, far] = lod.levels.map(({ object }) => object.geometry.attributes.position.count / 3);
  assert.ok(far < near / 5, `${far} triangles from far off, ${near} near to`);
});

test('the wreck and what came off it are drawn in two calls, and its wheel is a bump to drive over', () => {
  const { scene, obstacles } = built();
  let meshes = 0;
  scene.traverseVisible(object => (meshes += object.isMesh ? 1 : 0));
  assert.equal(meshes, 2);
  const wheel = obstacles.find(o => Math.hypot(o.x - CRASH.wheel.x, o.z - CRASH.wheel.z) < 0.01);
  assert.ok(wheel.climb, 'it can be climbed');
});

test('the whole body of the wreck is inside what is solid', () => {
  const { lod, obstacles } = built();
  const body = obstacles.find(o => o.ax !== undefined);
  const local = localFrame(CRASH.x, CRASH.z, CRASH.rotation);
  const [dx, dz] = [body.bx - body.ax, body.bz - body.az];
  const ahead = local(0, 1);
  const right = local(1, 0);
  for (const at of corners(lod.levels[0].object)) {
    const across = (at.x - CRASH.x) * (right.x - CRASH.x) + (at.z - CRASH.z) * (right.z - CRASH.z);
    const along = (at.x - CRASH.x) * (ahead.x - CRASH.x) + (at.z - CRASH.z) * (ahead.z - CRASH.z);
    if (Math.abs(across) > 0.56 || along < -5.35) continue;
    const t = Math.min(1, Math.max(0, ((at.x - body.ax) * dx + (at.z - body.az) * dz) / (dx * dx + dz * dz)));
    const off = Math.hypot(at.x - body.ax - dx * t, at.z - body.az - dz * t);
    assert.ok(off < body.radius + 0.1, `${along.toFixed(2)} along, ${across.toFixed(2)} across`);
  }
});

test('without the file of models the wreck is built in code', () => {
  useModels(false);
  try {
    const { scene, lod, obstacles } = built();
    assert.equal(lod, undefined);
    assert.equal(scene.children.length, 1);
    assert.equal(obstacles.length, 5);
  } finally {
    useModels(true);
  }
});
