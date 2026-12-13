import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSurfaces } from '../src/world/surfaces.js';
import { puddleSpots } from '../src/world/puddles.js';
import { FORD, MUD_HOLE, ROAD, SURFACES } from '../src/world/layout.js';
import { terrainHeight, waterLevel } from '../src/world/terrain.js';
import { handlingOf } from '../src/core/handling.js';

// What the wheels leave behind and throw up: ruts in the snow and the sand, water in a ford or a
// puddle, and mud only from wheels spinning in it; nothing at all from leaves, snow, sand or crops.

const STEP = 1 / 60;
const SNOW = { x: 564.5, z: -622.8 };
const SAND = { x: -112, z: 797 };
const LEAVES = SURFACES.find(patch => patch.id === 'leaves');

/** Wheels on the ground, and a car to drive over it with them. */
function setUp({ cropAt } = {}) {
  const scene = new THREE.Scene();
  const surfaces = createSurfaces(scene, { surface() {} }, { cropAt });
  return { scene, surfaces };
}

/**
 * Drives a car from `from` at `speed` m/s for `seconds`, facing `heading`, its wheels spinning
 * `spin` m/s faster than it goes, calling `each` after every step.
 */
function drive(surfaces, { from, heading = 0, speed = 6, spin = 0, seconds = 3, wetness = 0 }, each = () => {}) {
  const car = { x: from.x, z: from.z, heading, speed, handling: handlingOf(), flying: false };
  for (let t = 0; t < seconds; t += STEP) {
    car.x -= Math.sin(heading) * speed * STEP;
    car.z -= Math.cos(heading) * speed * STEP;
    surfaces.update(STEP, car, true, spin, false, wetness);
    each(car);
  }
  return car;
}

/** Where every drop in the air is drawn. */
function dropsIn(scene) {
  const points = [];
  const matrix = new THREE.Matrix4();
  scene.traverse(object => {
    if (!object.name.endsWith(' drops') || !object.visible) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix);
      points.push(new THREE.Vector3().setFromMatrixPosition(matrix));
    }
  });
  return points;
}

/** The heading that drives along `path` at `s`. */
function along(path, s) {
  const [a, b] = [path.at(s), path.at(s + 1)];
  return Math.atan2(-(b.x - a.x), -(b.z - a.z));
}

test('nothing flies from the wheels on leaves, snow, sand or through a standing crop, even with them spinning', () => {
  for (const [what, from, cropAt] of [
    ['leaves', LEAVES, undefined],
    ['snow', SNOW, undefined],
    ['sand', SAND, undefined],
    ['a crop', { x: -2.5, z: 9.4 }, () => true],
  ]) {
    for (const spin of [0, 6]) {
      const { surfaces } = setUp({ cropAt });
      let most = 0;
      drive(surfaces, { from, heading: Math.PI / 3, speed: 8, spin }, () => {
        most = Math.max(most, surfaces.getState().particles);
      });
      assert.equal(most, 0, `${what}, wheels spinning ${spin} m/s`);
    }
  }
});

test('snow and sand keep a soft rut behind each back wheel, lying on the ground and unbroken as the car drives on', () => {
  for (const [what, from, key] of [
    ['snow', SNOW, 'tracks'],
    ['sand', SAND, 'sandTracks'],
  ]) {
    const { scene, surfaces } = setUp();
    const speed = 6;
    const seconds = 4;
    drive(surfaces, { from, heading: Math.PI, speed, seconds });
    const laid = surfaces.getState()[key];
    // A stretch every 0.4 m behind each of the two wheels.
    const expected = (2 * speed * seconds) / 0.4;
    assert.ok(laid > expected * 0.9 && laid < expected * 1.1, `${what}: ${laid} stretches, ${expected} expected`);
    let ruts;
    scene.traverse(object => {
      if (object.isMesh && object.geometry.attributes.color?.itemSize === 4 && object.geometry.drawRange.count > 0)
        ruts = object;
    });
    assert.ok(ruts, `${what}: no ruts drawn`);
    const { position, color } = ruts.geometry.attributes;
    // Six points to a stretch: each of its two ends has an edge, a middle and an edge.
    const points = laid * 6;
    for (let i = 0; i < points; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      assert.ok(
        Math.abs(y - terrainHeight(x, z)) < 0.1,
        `${what}: a rut ${(y - terrainHeight(x, z)).toFixed(2)} m off the ground`,
      );
      // Their edges fade into the ground, and their middles are never solid.
      const alpha = color.getW(i);
      if (i % 3 === 1) assert.ok(alpha < 0.6, `${what}: a rut's middle ${alpha}`);
      else assert.equal(alpha, 0, `${what}: a rut's edge`);
    }
  }
});

test('in the ford the tyres throw a little water, low and quick, which is gone as soon as the car stops', () => {
  const { scene, surfaces } = setUp();
  const start = ROAD.at(FORD.s - 8);
  let thrown = 0;
  let highest = 0;
  let furthest = 0;
  const car = drive(surfaces, { from: start, heading: along(ROAD, FORD.s - 8), speed: 4, seconds: 4 }, car => {
    thrown = Math.max(thrown, surfaces.getState().particles);
    for (const drop of dropsIn(scene)) {
      highest = Math.max(highest, drop.y - Math.max(waterLevel(drop.x, drop.z), terrainHeight(drop.x, drop.z)));
      furthest = Math.max(furthest, Math.hypot(drop.x - car.x, drop.z - car.z));
    }
  });
  assert.ok(thrown > 10, `only ${thrown} drops`);
  assert.ok(highest < 0.9, `a drop ${highest.toFixed(2)} m up`);
  assert.ok(furthest < 4.5, `a drop ${furthest.toFixed(2)} m from the car`);
  drive(surfaces, { from: car, heading: car.heading, speed: 0, seconds: 0.6 });
  assert.equal(surfaces.getState().particles, 0);
});

test('a puddle the rain has left splashes as the tyres go through it, and not once it has dried', () => {
  const spot = puddleSpots().sort((a, b) => a.need - b.need)[0];
  // Through the puddle along its length, from 6 m before it.
  const heading = spot.angle + Math.PI;
  const from = { x: spot.x - Math.sin(spot.angle) * 6, z: spot.z - Math.cos(spot.angle) * 6 };
  for (const wetness of [1, 0]) {
    const { surfaces } = setUp();
    let thrown = 0;
    drive(surfaces, { from, heading, speed: 5, seconds: 2.4, wetness }, () => {
      thrown = Math.max(thrown, surfaces.getState().particles);
    });
    if (wetness) assert.ok(thrown > 0, 'no splash');
    else assert.equal(thrown, 0, 'a splash from a dry hollow');
  }
});

test('in the mud hole the wheels throw mud only while they spin, close behind them', () => {
  const from = { x: MUD_HOLE.x - 1, z: MUD_HOLE.z };
  const rolling = setUp();
  let thrown = 0;
  drive(rolling.surfaces, { from, heading: -Math.PI / 2, speed: 1.5, seconds: 1.2 }, () => {
    thrown = Math.max(thrown, rolling.surfaces.getState().particles);
  });
  assert.equal(thrown, 0, 'mud from wheels rolling through it');

  const stuck = setUp();
  let furthest = 0;
  let highest = 0;
  drive(stuck.surfaces, { from, heading: -Math.PI / 2, speed: 0, spin: 6, seconds: 2 }, car => {
    thrown = Math.max(thrown, stuck.surfaces.getState().particles);
    for (const drop of dropsIn(stuck.scene)) {
      furthest = Math.max(furthest, Math.hypot(drop.x - car.x, drop.z - car.z));
      highest = Math.max(highest, drop.y - terrainHeight(drop.x, drop.z));
    }
  });
  assert.ok(thrown > 4, `only ${thrown} clods`);
  assert.ok(furthest < 3.6, `a clod ${furthest.toFixed(2)} m from the car's middle`);
  assert.ok(highest < 0.8, `a clod ${highest.toFixed(2)} m up`);
});
