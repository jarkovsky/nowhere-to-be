import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { castShadows, createShadowMaps, shadowSeen } from '../src/world/shadows.js';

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
  const shadows = createShadowMaps(sun);
  const [near] = shadows.maps;
  let kept = 0;
  let left = 0;
  for (const from of [way(-90, 60, -85), way(80, 25, 90), way(5, 100, 5), way(-100, 12, 20)]) {
    sun.position.copy(from).multiplyScalar(180);
    shadows.follow({ x: 0, z: -1 });
    near.look();
    near.lookFrom(camera);
    for (let i = 0; i < 4000; i++) {
      // Points on the ground in the picture, and what stands in the sun's way there.
      const ground = new THREE.Vector3(((i * 7919) % 1400) / 10 - 70, -((i * 13) % 60), -((i * 104729) % 700) / 10);
      const object = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2));
      object.position.copy(ground).addScaledVector(from, (i * 31) % 90);
      object.updateMatrixWorld();
      const seen = view.containsPoint(ground);
      object.geometry.computeBoundingSphere();
      const drawn = near.intersectsObject(object);
      if (drawn) kept++;
      else left++;
      if (seen && !drawn) {
        const { x, y, z } = object.position.clone().applyMatrix4(near.camera.matrixWorldInverse);
        const boxed = Math.abs(x) < 75 && Math.abs(y) < 75 && z < -1 && z > -near.deep;
        assert.ok(!boxed, `what shades ${ground.toArray()} is left out`);
      }
    }
  }
  assert.ok(kept > 1000 && left > 1000, `${kept} drawn, ${left} left out`);
});

/** The sun low in the west on (x, 0, z), and its maps for a camera looking north. */
function lowSun(turned = 0) {
  const sun = new THREE.DirectionalLight();
  const shadows = createShadowMaps(sun);
  const shineOn = (x, z, dt) => {
    sun.target.position.set(x, 0, z);
    sun.position.set(x - 180 * Math.cos(turned), 60, z + 180 * Math.sin(turned));
    shadows.follow({ x: 0, z: -1 }, dt);
    for (const map of shadows.maps) map.look();
  };
  shineOn(0, 0);
  return { sun, shadows, shineOn };
}

test('everything keeps its place on each map’s dots while the car drives on, so no edge crawls', () => {
  const { shadows, shineOn } = lowSun();
  const corner = new THREE.Vector3(30, 4, -50);
  const dots = map => {
    const at = corner.clone().applyMatrix4(map.matrix).multiplyScalar(2048);
    return [at.x, at.y].map(v => v - Math.floor(v));
  };
  const before = shadows.maps.map(dots);
  const middles = shadows.maps.map(map => map.middle.clone());
  for (let on = 0; on < 90; on += 0.37) {
    shineOn(on * 0.3, -on, 1 / 60);
    shadows.maps.forEach((map, k) =>
      dots(map).forEach((part, i) => {
        const off = Math.abs(part - before[k][i]);
        assert.ok(Math.min(off, 1 - off) < 1e-3, `map ${k} has moved by ${off} of a dot`);
      }),
    );
  }
  shadows.maps.forEach((map, k) => assert.ok(map.middle.distanceTo(middles[k]) > 40, `map ${k} has come along`));
});

test('the wide maps are drawn again only when the car has got on, the sun has turned or a while has gone by', () => {
  const { sun, shadows, shineOn } = lowSun();
  const drawn = [0, 0, 0];
  const renderer = {
    shadowMap: {
      render: (lights, root) => drawn[shadows.maps.findIndex(map => map.camera === lights[0].shadow.camera)]++,
    },
  };
  const targets = shadows.maps.map(() => ({}));
  castShadows(renderer, sun, shadows, targets, () => []);
  const frames = (count, each = () => {}) => {
    drawn.fill(0);
    for (let i = 0; i < count; i++) {
      each(i);
      renderer.shadowMap.render([sun], null, camera);
    }
    return [...drawn];
  };
  assert.deepEqual(frames(1), [1, 1, 1], 'all of them at first');
  assert.deepEqual(
    frames(120, () => shineOn(0, 0, 1 / 60)),
    [120, 0, 0],
    'standing still',
  );
  assert.deepEqual(
    frames(120, () => shineOn(0, 0, 1 / 60)),
    [120, 1, 1],
    'now and then for what has changed',
  );
  const [near, middle, wide] = frames(60, i => shineOn(0, -0.6 * i, 1 / 60));
  assert.equal(near, 60);
  assert.ok(middle >= 2 && middle <= 5 && wide <= 2, `${middle} and ${wide} in a second on the pedal`);
});

test('what moves is only in the map that is drawn every frame', () => {
  const { shadows } = lowSun();
  const [near, middle] = shadows.maps;
  near.lookFrom(camera);
  const sails = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 1));
  sails.position.set(0, 5, -40);
  sails.updateMatrixWorld();
  assert.ok(near.intersectsObject(sails) && middle.intersectsObject(sails));
  sails.rotation.z = 0.1;
  sails.updateMatrixWorld();
  for (let i = 0; i < 3; i++) assert.ok(near.intersectsObject(sails) && !middle.intersectsObject(sails));
});
