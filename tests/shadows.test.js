import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { castIntoView, shadowSeen } from '../src/world/shadows.js';

/** A camera at (0, 5, 0) looking north (-Z), level, and the sides of its view. */
const camera = new THREE.PerspectiveCamera(50, 4 / 3, 0.5, 2000);
camera.position.set(0, 5, 0);
camera.updateMatrixWorld();
const view = new THREE.Frustum().setFromProjectionMatrix(
  new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
);

/** A thing `radius` round at (x, y, z). */
const thing = (x, y, z, radius = 2) => new THREE.Sphere(new THREE.Vector3(x, y, z), radius);
const way = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

test('a shadow falling into the picture is seen, wherever what casts it stands', () => {
  // The sun behind the camera, low: a tower behind it throws its shadow on ahead.
  assert.ok(shadowSeen(thing(0, 20, 30), way(0, -0.4, -1), 60, view.planes));
  // The sun on the left: a barn out of the picture on that side throws its shadow into it.
  assert.ok(shadowSeen(thing(-40, 6, -30), way(1, -0.3, 0), 60, view.planes));
  // What is in the picture itself.
  assert.ok(shadowSeen(thing(0, 5, -20), way(0, -1, 0), 10, view.planes));
});

test('a shadow falling out of the picture is not', () => {
  assert.ok(!shadowSeen(thing(0, 5, 30), way(0, -0.4, 1), 60, view.planes), 'behind, falling further back');
  assert.ok(!shadowSeen(thing(-40, 6, -30), way(-1, -0.3, 0), 60, view.planes), 'on the left, falling left');
  assert.ok(!shadowSeen(thing(0, 5, 30), way(0, -0.4, -1), 10, view.planes), 'behind, falling short of the camera');
});

test('no point of the picture loses the shadow of anything in the sun’s box', () => {
  const sun = new THREE.DirectionalLight();
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 420 });
  sun.shadow.camera.updateProjectionMatrix();
  const renderer = { shadowMap: { render: () => {} } };
  castIntoView(renderer, sun);
  let kept = 0;
  let left = 0;
  for (const from of [way(-90, 60, -85), way(80, 25, 90), way(5, 100, 5), way(-100, 12, 20)]) {
    sun.position.copy(from).multiplyScalar(180);
    sun.updateMatrixWorld();
    sun.target.updateMatrixWorld();
    sun.shadow.updateMatrices(sun);
    renderer.shadowMap.render([sun], null, camera);
    for (let i = 0; i < 4000; i++) {
      // Points on the ground in the picture, and what stands in the sun's way there.
      const ground = new THREE.Vector3(((i * 7919) % 1400) / 10 - 70, -((i * 13) % 60), -((i * 104729) % 700) / 10);
      const object = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2));
      object.position.copy(ground).addScaledVector(from, (i * 31) % 90);
      object.updateMatrixWorld();
      const seen = view.containsPoint(ground);
      object.geometry.computeBoundingSphere();
      const drawn = sun.shadow.getFrustum().intersectsObject(object);
      if (drawn) kept++;
      else left++;
      if (seen && !drawn) {
        const { x, y, z } = object.position.clone().applyMatrix4(sun.shadow.camera.matrixWorldInverse);
        const boxed = Math.abs(x) < 75 && Math.abs(y) < 75 && z < -1 && z > -420;
        assert.ok(!boxed, `what shades ${ground.toArray()} is left out`);
      }
    }
  }
  assert.ok(kept > 1000 && left > 1000, `${kept} drawn, ${left} left out`);
});
