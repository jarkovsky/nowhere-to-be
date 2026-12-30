// The rock fin that carries the car over the road on a natural arch: every vehicle drives the whole
// of it both ways, whatever is on the road below, and the traffic below takes no notice.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createChaseCamera } from '../src/core/camera.js';
import { createObstacleIndex } from '../src/core/collision.js';
import { VEHICLES } from '../src/core/journal.js';
import { angleDelta } from '../src/core/math.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { OUTER, createTraffic, saloon } from '../src/vehicles/traffic.js';
import { createDrivingWorld, gradeAhead } from '../src/world/drivable.js';
import { buildRockGate } from '../src/world/landmarks/rockgate.js';
import { OUTER_ROAD, ROCK_FIN, ROCK_GATE } from '../src/world/layout.js';
import { GATE_TOP, finLevel, onFin, terrainHeight } from '../src/world/terrain.js';

const STEP = 1 / 60;
const { path } = ROCK_FIN;
const solid = [];
const { occluders } = buildRockGate(new THREE.Group(), solid);
const obstacles = createObstacleIndex(solid);
const model = createCar();

/** Drives a vehicle along the middle of the fin's top from `from` to `to` metres along it, and says how far it got. */
function cross(vehicle, from, to, dynamic = []) {
  model.customize('orange', [], vehicle);
  const way = Math.sign(to - from);
  const start = path.at(from);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const spawn = { x: start.x, z: start.z, heading: Math.atan2(-start.dx * way, -start.dz * way) };
  const ride = fitRide(createRide(spawn), vehicle, wheels, { ...model.size });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles, dynamic });
  let s = from;
  let up = true;
  stepRide(ride, {}, STEP, world, { held: true });
  for (let time = 0; time < 90 && (to - s) * way > 0; time += STEP) {
    s = path.nearest(car.x, car.z).sample.s;
    const aim = path.at(s + 8 * way);
    const off = angleDelta(car.heading, Math.atan2(car.x - aim.x, car.z - aim.z));
    stepRide(ride, { cruise: true, cruiseSpeed: 7.8, left: off > 0.04, right: off < -0.04 }, STEP, world);
    if (s > 30 && s < path.length - 30) up &&= onFin(car.x, car.z, car.y);
  }
  return { s, up, there: (to - s) * way <= 0 };
}

test('every vehicle drives the whole of the rock fin, over the arch, both ways', () => {
  for (const id of VEHICLES)
    for (const [from, to] of [
      [8, path.length - 8],
      [path.length - 8, 8],
    ]) {
      const { s, up, there } = cross(id, from, to);
      assert.ok(there, `${id} going from ${from.toFixed(0)} m stopped at ${s.toFixed(0)} m`);
      assert.ok(up, `${id} going from ${from.toFixed(0)} m stayed up on it`);
    }
});

test('up on the fin the camera looks along it to the way ahead, not down on the car from above', () => {
  for (const way of [1, -1]) {
    const camera = new THREE.PerspectiveCamera(50, 1.4, 0.5, 3000);
    const chase = createChaseCamera(camera, { occluders, groundHeight: terrainHeight });
    chase.setMode('chase');
    const facing = new THREE.Vector3();
    const speed = 7.8;
    for (let gone = 0; gone < path.length - 20; gone += speed * STEP) {
      const s = way > 0 ? 10 + gone : path.length - 10 - gone;
      const { x, z, dx, dz } = path.at(s);
      const y = finLevel(s);
      const heading = Math.atan2(-dx * way, -dz * way);
      const grade = gradeAhead(x, z, y, heading, 12);
      // Its top never climbs or falls as steeply as one in four, whatever lies below it.
      assert.ok(Math.abs(grade) < 0.25, `reads a slope of ${grade.toFixed(2)} at ${s.toFixed(0)} m`);
      const view = { x, y, z, heading, speed, grade, scale: 1, turn: 0 };
      if (gone === 0) chase.snap(view, {});
      else chase.update(STEP, view, {});
      const down = THREE.MathUtils.radToDeg(-Math.asin(camera.getWorldDirection(facing).y));
      assert.ok(down < 23, `looks ${down.toFixed(0)} degrees down at ${s.toFixed(0)} m`);
    }
  }
});

test('the feet of the arch and the sides of the fin still stop a car down on the ground', () => {
  for (const s of [40, 70, ROCK_FIN.arch, ROCK_FIN.archEnd, 180, 230]) {
    const { x, z } = path.at(s);
    assert.ok(obstacles.near(x, z, 1, terrainHeight(x, z)).size > 0, `solid at ${s.toFixed(0)} m along`);
  }
});

test('the traffic under the arch and a car up on it take no notice of each other', () => {
  const under = OUTER_ROAD.nearest(ROCK_GATE.x, ROCK_GATE.z).s;
  const run = player => {
    const traffic = createTraffic(new THREE.Scene(), {
      ...OUTER,
      travellers: [[saloon, (under - 60) / OUTER_ROAD.length, 1, 7]],
      visitors: [],
    });
    let least = Infinity;
    let below = null;
    for (let time = 0; time < 18; time += STEP) {
      traffic.update(STEP, { player, night: 0 });
      const [t] = traffic.getState();
      if (time > 4) least = Math.min(least, t.speed);
      if (Math.abs(t.s - under) < 1) below = traffic.colliders.map(circle => ({ ...circle }));
    }
    return { least, below };
  };
  const { x, z } = OUTER_ROAD.offset(under, 2.3);
  // Standing in the road it is waited for or gone round; up on the arch it is nobody's business.
  const over = run({ x, z, y: GATE_TOP, heading: 0, speed: 0 });
  const inTheWay = run({ x, z, y: terrainHeight(x, z), heading: 0, speed: 0 });
  assert.ok(over.least > 5, `slowed to ${over.least.toFixed(1)} m/s under a car on the arch`);
  assert.ok(inTheWay.least < 5, `only slowed to ${inTheWay.least.toFixed(1)} m/s for a car in the road`);
  assert.ok(over.below?.length, 'it went under the arch');
  for (const [from, to] of [
    [8, 180],
    [path.length - 8, 80],
  ])
    assert.ok(cross('offroader', from, to, over.below).there, 'a car crosses above it');
});
