import assert from 'node:assert/strict';
import * as THREE from 'three';
import { easeDown } from '../src/core/hitch.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { createPath, headingOf } from '../src/world/path.js';
import { SAVANNA, SAVANNA_LIE } from '../src/world/savanna.js';
import { createShadowMaps } from '../src/world/shadows.js';
import { createStops } from '../src/world/stops.js';
import { drivingHeight } from '../src/world/terrain.js';
import { back, buildLand } from './farland.js';
import { steerTowards } from './helpers.js';
import { testsOf } from './openland.js';

const test = testsOf(SAVANNA);

const STEP = 1 / 60;
const { road } = SAVANNA;
const model = createCar();
const { maps } = createShadowMaps(new THREE.DirectionalLight());

/** The last of the road, on from well before the gap, and the same the other way round. */
const down = createPath(Array.from({ length: 64 }, (_, k) => road.at(road.length - 252 + k * 4)).map(p => [p.x, p.z]));
const up = back(down);

/**
 * Drives `name` along `way` on cruise after `wait` seconds of standing at its beginning, or has it stand there for
 * good (`parked` metres along); tells how long it stood, how near an elephant was, how hard it braked and how long
 * the road was closed.
 */
function meets(way, { name = 'offroader', speed = 9, wait = 0, parked = null, seconds = 90 } = {}) {
  const { lands, solid } = buildLand(SAVANNA);
  model.customize('orange', [], name);
  const start = way.at(parked ?? 3);
  const { size } = model;
  const pose = { x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) };
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(pose), name, wheels, { ...size });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles: solid });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  const help = createStops(solid);
  const camera = new THREE.PerspectiveCamera(50, 1.5, 0.5, 1900);
  const live = dt => {
    camera.position.set(car.x, car.y + 4, car.z);
    camera.updateMatrixWorld();
    lands.update(dt, camera, maps, { player: car, night: 0 });
  };
  for (let t = 0; t < wait; t += 1 / 30) live(1 / 30);
  const met = { stood: 0, nearest: Infinity, hardest: 0, closed: 0, passed: false };
  const held = {};
  const speeds = [];
  let along = way.nearest(car.x, car.z).s;
  for (let t = 0; t < seconds && !met.passed; t += STEP) {
    if (parked === null) {
      along = way.nearest(car.x, car.z).s;
      const ahead = way.at(Math.min(along + 8, way.length));
      const steer = steerTowards(car, Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z)), held);
      const feet = { front: size.front, back: size.back, half: size.halfWidth ?? 1 };
      const input = help.guide({ cruise: true, cruiseSpeed: speed, steer }, car, STEP, {
        size: feet,
        camps: lands.stops,
      });
      stepRide(ride, input, STEP, world);
      easeDown(car, help.cap(), STEP);
      met.passed = along > way.length - 14;
      speeds.push(car.speed);
      if (speeds.length > 16) met.hardest = Math.max(met.hardest, (speeds.shift() - car.speed) * 4);
      if (Math.abs(car.speed) < 0.1) met.stood += STEP;
    }
    live(STEP);
    if (lands.stops.some(({ id, x, stays }) => id.startsWith('savanna-elephants') && x < 1e5 && stays))
      met.closed += STEP;
    const [s, c] = [Math.sin(car.heading), Math.cos(car.heading)];
    for (const { x, z, radius } of lands.colliders) {
      if (SAVANNA_LIE.elephants.nearest(x, z).distance > 14) continue;
      const [dx, dz] = [x - car.x, z - car.z];
      const [ahead, side] = [-(s * dx + c * dz), Math.abs(c * dx - s * dz)];
      const gap = Math.hypot(
        Math.max(0, ahead - size.front, -ahead - size.back),
        Math.max(0, side - (size.halfWidth ?? 1)),
      );
      met.nearest = Math.min(met.nearest, gap - radius);
    }
  }
  return met;
}

const waits = (met, what) => {
  assert.ok(met.passed, `${what} gets by`);
  assert.ok(met.stood < 32, `${what} waits ${met.stood.toFixed(0)} s`);
  assert.ok(met.closed < 34, `the road is closed to ${what} for ${met.closed.toFixed(0)} s`);
  assert.ok(met.nearest > 4, `${what} comes within ${met.nearest.toFixed(1)} m of one`);
  assert.ok(met.hardest < 7, `${what} brakes at ${met.hardest.toFixed(1)} m/s2`);
};

test('whoever comes down from the gap on cruise waits while the elephants cross, well short of them, and goes on', () => {
  for (const [name, speed] of [
    ['offroader', 6],
    ['fireengine', 9],
    ['dunebuggy', 18],
  ]) {
    const met = meets(down, { name, speed });
    waits(met, `the ${name}`);
    assert.ok(met.stood > 5, `the ${name} waits for them`);
  }
});

test('whoever leaves while they go home waits for them too', () => {
  const met = meets(up, { wait: 238 });
  waits(met, 'the car');
  assert.ok(met.stood > 5, 'it waits for them');
});

test('a car standing in the very middle of their path is walked round', () => {
  const crossing = down.samples.reduce((best, p) => {
    const d = SAVANNA_LIE.elephants.nearest(p.x, p.z).distance;
    return !best || d < best.d ? { d, s: p.s } : best;
  }, null);
  for (const off of [0, 4]) {
    const met = meets(down, { parked: crossing.s + off, seconds: 60 });
    assert.ok(met.nearest > 1.5, `one comes within ${met.nearest.toFixed(1)} m`);
    assert.ok(met.closed > 5 && met.closed < 34, `they are over in ${met.closed.toFixed(0)} s`);
  }
});
