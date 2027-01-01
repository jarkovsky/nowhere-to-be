import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NORTHWOODS, NORTHWOODS_LIE } from '../src/world/northwoods.js';
import { buildCaribou } from '../src/world/landmarks/northwoods-animals.js';
import { HEARTH, buildBus } from '../src/world/landmarks/northwoods-bus.js';
import { buildAurora } from '../src/world/landmarks/northwoods-range.js';
import { haze } from '../src/world/sight.js';
import { runToEnd } from '../src/core/slices.js';
import { boulderLift, isDriveable, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { createShadowMaps } from '../src/world/shadows.js';
import { buildLand, checkGround, everyVehicleDrives, stretch, trianglesOf } from './farland.js';

const built = buildLand(NORTHWOODS);
const way = id => NORTHWOODS.ways.find(one => one.id === `northwoods-${id}`);
const [loop, clearing, ridge, rapids] = ['loop', 'clearing', 'ridge', 'rapids'].map(id => way(id).path);
const [trestle] = NORTHWOODS.spans;

/** Whether a place along the loop is in the ford, or on or just at either end of the trestle bridge. */
const inFord = p => way('loop').ford(p.x, p.z) > 0;
const onBridge = p => p.s > trestle.from - 9 && p.s < trestle.to + 9;

test('the ways of the northwoods are gentle, dry and clear, and its fence holds', () => {
  // The loop goes through the river at the ford and over it on the bridge, which have tests of their own.
  const samples = loop.samples.filter(p => !inFord(p) && !onBridge(p));
  const shown = Object.assign(Object.create(loop), { samples });
  const ways = NORTHWOODS.ways.map(one => (one.path === loop ? { ...one, path: shown } : one));
  checkGround({ ...NORTHWOODS, ways, outside: NORTHWOODS.outside, has: NORTHWOODS.has }, built);
});

test('the ford is shallow, gentle and clear, with dry gravel between its three beds', () => {
  const ford = loop.samples.filter(inFord);
  assert.ok(ford.length > 100, 'it crosses the whole width of the river');
  let beds = 0;
  let wet = false;
  let deepest = 0;
  for (const p of ford) {
    const depth = waterDepth(p.x, p.z);
    if (depth > 0 && !wet) beds++;
    wet = depth > 0;
    deepest = Math.max(deepest, depth);
    const q = loop.at(p.s + 8);
    const grade = Math.abs(terrainHeight(q.x, q.z) - terrainHeight(p.x, p.z)) / 8;
    assert.ok(grade < 0.13, `steep at ${p.s.toFixed(0)}: ${grade.toFixed(3)}`);
    assert.ok(isDriveable(p.x, p.z));
    for (const side of [-3.5, 0, 3.5]) {
      const at = loop.offset(p.s, side);
      assert.ok(waterDepth(at.x, at.z) < 0.6, `deep ${side} m to the side at ${p.s.toFixed(0)}`);
      assert.equal(
        [...built.solid.near(at.x, at.z, 1)].filter(o => Math.hypot(o.x - at.x, o.z - at.z) < o.radius).length,
        0,
      );
    }
  }
  assert.equal(beds, 3, 'three branches, one after another');
  assert.ok(deepest > 0.25 && deepest < 0.6, `${deepest.toFixed(2)} m at its deepest`);
});

test('the stones and logs in the ways are low enough for any wheel', () => {
  let highest = 0;
  for (const path of [loop, ridge, rapids])
    for (let s = 0; s < path.length; s += 0.25)
      for (const side of [-1.2, -0.7, 0.7, 1.2]) {
        const p = path.offset(s, side);
        highest = Math.max(highest, boulderLift(p.x, p.z));
      }
  assert.ok(highest > 0.05, 'they can be felt');
  assert.ok(highest < 0.16, `${highest.toFixed(2)} m, higher than the lowest car can climb`);
});

test('every vehicle drives round the northwoods on cruise, through the ford and over the bridge', () => {
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), built.solid, 'the loop');
});

test('every vehicle drives by the bus, along the ridge and past the rapids', () => {
  for (const [path, name] of [
    [clearing, 'the clearing'],
    [ridge, 'the ridge'],
    [rapids, 'the rapids'],
  ])
    everyVehicleDrives(stretch(path), built.solid, name);
});

/** A car on cruise, going along `path` at `speed`: where it is after each step, given to `each`. */
function cruise(path, from, to, speed, each) {
  const dt = 1 / 30;
  for (let s = from; s < to; s += speed * dt) {
    const p = path.at(s);
    each(dt, { x: p.x, z: p.z, vx: p.dx * speed, vz: p.dz * speed, speed });
  }
}

test('the hearth by the bus is lit by a car that only goes by on cruise, and burns down once it has gone', () => {
  const bus = runToEnd(buildBus(new THREE.Group(), []));
  const away = { x: HEARTH.x + 200, z: HEARTH.z, speed: 0 };
  for (let k = 0; k < 90; k++) bus.update(1 / 30, 1, away);
  assert.equal(bus.getState().lit, false, 'cold until somebody comes');
  cruise(clearing, 0, clearing.length, 6, (dt, car) => bus.update(dt, 1, car));
  assert.equal(bus.getState().lit, true);
  assert.ok(bus.getState().size > 0.5, 'it has caught');
  for (let k = 0; k < 60 * 200; k++) bus.update(1 / 30, 1, away);
  assert.equal(bus.getState().lit, false);
  assert.ok(bus.getState().size < 0.05);
});

test('the caribou cross ahead of a car, one after another, and are never run into', () => {
  for (const stops of [true, false]) {
    const herd = buildCaribou(new THREE.Group());
    const { over } = herd;
    assert.ok(loop.isNear(over.x, over.z, 2), 'their way goes over the track');
    const far = { x: over.x, z: over.z + 300, vx: 0, vz: 0, speed: 0 };
    for (let k = 0; k < 30 * 30; k++) herd.update(1 / 30, 0, far);
    assert.equal(herd.getState().going, false, 'they graze until somebody comes');
    const at = loop.nearest(over.x, over.z).s;
    const [dt, speed] = [1 / 30, 6];
    let [s, seen, nearest, waited] = [at - 100, 0, Infinity, 0];
    for (let k = 0; k < 30 * 120 && s < at + 60; k++) {
      seen = Math.max(seen, herd.getState().on);
      // Somebody who brakes for them, and somebody who never does.
      const wait = stops && s > at - 18 && s < at - 12 && herd.getState().going;
      const p = loop.at(s);
      if (!wait) s += speed * dt;
      else waited += dt;
      const v = wait ? 0 : speed;
      herd.update(dt, 0, { x: p.x, z: p.z, vx: p.dx * v, vz: p.dz * v, speed: v });
      for (const one of herd.places) nearest = Math.min(nearest, Math.hypot(one.x - p.x, one.z - p.z));
    }
    assert.ok(seen > 0, 'some of them are on the track as it comes');
    assert.ok(nearest > 1.6, `one was ${nearest.toFixed(1)} m from the car's middle`);
    if (stops) {
      assert.ok(waited > 8 && waited < 75, `it waited ${waited.toFixed(0)} s for them`);
      assert.equal(herd.getState().going, false, 'and then the way was clear');
    }
  }
});

test('the northwoods costs little to draw', () => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(NORTHWOODS_LIE.ridge.x, 110, -2700);
  camera.updateMatrixWorld();
  built.lands.update(1 / 60, camera, createShadowMaps(new THREE.DirectionalLight()).maps);
  const triangles = trianglesOf(built.scene);
  assert.ok(triangles > 100_000, 'all of it is there');
  assert.ok(triangles < 400_000, `${triangles} triangles before anything is drawn many times over`);
});

test('the wolves are there all the way round, for someone who follows them', () => {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 3000);
  const player = { x: 560, z: -2550 };
  const pack = new THREE.Vector3(560, 80, -2618);
  let furthest = 0;
  for (let t = 0; t < 420; t += 0.5) {
    camera.position.set(pack.x, pack.y + 20, pack.z + 90);
    camera.lookAt(pack);
    Object.assign(player, { x: pack.x, z: pack.z + 90 });
    built.lands.update(0.5, camera, null, { player });
    const group = built.scene.getObjectByName('wolves');
    assert.ok(group.visible, `gone ${t} s into their round, ${furthest.toFixed(0)} m from where they began`);
    const mesh = group.children.find(one => one.visible);
    pack.copy(mesh.boundingSphere.center);
    furthest = Math.max(furthest, Math.hypot(pack.x - 560, pack.z + 2618));
  }
  assert.ok(furthest > 250, `they went ${furthest.toFixed(0)} m`);
});

test('on a clear night the northern lights hang in the north, over the range', t => {
  t.after(
    (
      (density, eye) => () =>
        Object.assign(haze, { density, eye })
    )(haze.density, haze.eye),
  );
  Object.assign(haze, { density: 0.001, eye: new THREE.Vector3(NORTHWOODS.x, 180, NORTHWOODS.z) });
  const place = new THREE.Group();
  const { update } = buildAurora(place);
  for (let k = 0; k < 3; k++) update(1 / 60, 1);
  const [sky] = place.children;
  assert.ok(sky.visible);
  for (const { geometry } of sky.children) {
    const { position } = geometry.attributes;
    const angles = Array.from({ length: position.count }, (_, k) => position.getX(k));
    // Each point has the angle it is at, from north round towards the east (see aurora.js).
    const middle = (Math.min(...angles) + Math.max(...angles)) / 2;
    const way = new THREE.Vector3(Math.sin(middle), 0, -Math.cos(middle)).applyQuaternion(sky.quaternion);
    assert.ok(way.z < -0.7, `a curtain hangs ${way.x.toFixed(2)} east and ${way.z.toFixed(2)} south`);
  }
});
