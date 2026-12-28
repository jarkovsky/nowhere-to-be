// How much is worked out in a frame, by counting it: what nobody can see must stay cheap, however
// much is built in the world. Counts are the same on every machine, unlike times.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { RESTING, createRest } from '../src/core/resting.js';
import { FOOT, createTraffic } from '../src/vehicles/traffic.js';
import { letGoOfShades } from '../src/world/build.js';
import { buildLandmarks, landmarkCensus } from '../src/world/landmarks/index.js';
import { createLater } from '../src/world/later.js';
import { buildScenery } from '../src/world/scenery.js';

const FRAME = 1 / 60;

test('what rests is moved on a few times a second, by all the time gone by', () => {
  const rests = Array.from({ length: 40 }, createRest);
  const moved = rests.map(() => 0);
  let steps = 0;
  let most = 0;
  for (let frame = 0; frame < 600; frame++) {
    let woken = 0;
    rests.forEach((rest, i) => {
      const step = rest(FRAME, false);
      if (step === null) return;
      woken++;
      moved[i] += step;
      // The first time is sooner, so that they don't all wake together.
      assert.ok(step <= RESTING + FRAME + 1e-9, `moved on ${step} s at once`);
    });
    steps += woken;
    most = Math.max(most, woken);
  }
  assert.ok(steps <= (rests.length * 10) / RESTING + rests.length, `${steps} steps in ten seconds`);
  assert.ok(most <= 8, `${most} woke in one frame`);
  rests.forEach((rest, i) => assert.ok(Math.abs(moved[i] + rest(0, true) - 10) < 1e-6));
  // What is watched is moved every frame.
  const rest = createRest();
  for (let frame = 0; frame < 5; frame++) assert.equal(rest(FRAME, true), FRAME);
});

test('traffic nobody can see is moved a few times a second, and still gets as far', () => {
  const run = rests => {
    const traffic = createTraffic(new THREE.Scene(), FOOT);
    const player = { x: 1e5, z: 1e5, speed: 0, heading: 0 };
    let moves = 0;
    let far = 0;
    for (let frame = 0; frame < 1200; frame++) {
      const { x, z } = traffic.places[0];
      traffic.update(FRAME, { player, night: 0, rests });
      const gone = Math.hypot(traffic.places[0].x - x, traffic.places[0].z - z);
      if (gone > 0) moves++;
      far += gone;
    }
    return { moves, far };
  };
  const all = run(false);
  const resting = run(true);
  assert.ok(resting.moves <= 210, `moved in ${resting.moves} of 1200 frames`);
  assert.ok(Math.abs(resting.far / all.far - 1) < 0.1, `${resting.far} m rather than ${all.far} m`);
});

// The world as the game builds it: what lies near the start, and the rest once that has been drawn.
let kept = 0;
let gone = 0;
/** Lets go of the shades under `root`, and then does as the renderer does once it has sent them to the graphics card. */
const drawn = root => {
  letGoOfShades(root);
  root.traverse(({ geometry, isInstancedMesh }) => {
    if (!geometry || isInstancedMesh) return;
    for (const shades of [geometry.attributes.normal, geometry.attributes.color]) {
      // What is kept in short has its numbers in a buffer of its own.
      const attribute = shades?.data ?? shades;
      if (!attribute?.array) continue;
      const { byteLength } = attribute.array;
      attribute.onUploadCallback();
      if (attribute.array) kept += byteLength;
      else gone += byteLength;
    }
  });
};
const scene = new THREE.Scene();
const later = createLater(root => root && drawn(root));
const scenery = buildScenery(scene, later);
const landmarks = buildLandmarks(scene, [...scenery.obstacles], later, landmarkCensus());

test('nothing looks again at the colours and normals let go of once they are drawn', () => {
  drawn(scene.getObjectByName('scenery'));
  for (const { group } of Object.values(landmarks.places)) if (group) drawn(group);
  // The places built later are made after the first ones have been drawn, some of the same shapes.
  later.all(0, 0);
  assert.ok(gone > 50e6 && gone > kept * 5, `let go of ${gone / 1e6} MB and kept ${kept / 1e6} MB`);
  // Then everything goes about its business for a while, the car by each place in turn.
  const places = Object.values(landmarks.places).filter(({ sphere }) => Number.isFinite(sphere.radius));
  const camera = new THREE.PerspectiveCamera(50, 1.44, 0.5, 1900);
  places.forEach(({ sphere: { center } }, i) => {
    const player = { x: center.x, z: center.z, speed: 0, heading: 0 };
    camera.position.set(center.x, 40, center.z + 60);
    camera.updateMatrixWorld();
    landmarks.show(camera);
    landmarks.hearHorn(player.x, player.z);
    for (let step = 0; step < 10; step++) {
      landmarks.update(0.4, ((i * 50 + step * 40) % 2000) / 2000, { crossingClosed: step < 5, player });
    }
  });
});

test('only the landmarks in view, or coming into it, are moved every frame', () => {
  const camera = new THREE.PerspectiveCamera(50, 1.44, 0.5, 1900);
  const looks = [
    ['the start', 0, 60],
    ['the winter land', 519, -620],
    ['the lakeland', 863, 1009],
    ['the forest', -1293, 180],
    ['the mountains', -84, -1439],
  ];
  for (const [name, x, z] of looks) {
    for (const [dx, dz] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      camera.position.set(x, 40, z);
      camera.lookAt(x + dx * 100, 38, z + dz * 100);
      camera.updateMatrixWorld();
      landmarks.show(camera);
      const awake = Object.values(landmarks.places).filter(place => place.awake).length;
      assert.ok(awake <= 70, `${awake} landmarks awake at ${name}, looking (${dx}, ${dz})`);
    }
  }
});
