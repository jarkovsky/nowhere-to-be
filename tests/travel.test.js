import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { MAP_PLACES } from '../src/ui/mapart.js';
import { createCar } from '../src/vehicles/car.js';
import { arrivalAt, nearestWay } from '../src/world/arrival.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  AIRFIELD,
  FERRY_LANE,
  FERRY_QUAYS,
  PLACES,
  RAILWAY,
  insideFence,
  onAirfield,
  surfaceAt,
} from '../src/world/layout.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, onDeck, waterDepth } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
/** The longest vehicle with its trailer straight behind it, and the widest, in metres. */
const LENGTH = 12;
const WIDTH = 2.6;
/** How far the car's middle is behind its nose, and how much room it wants round it. */
const NOSE = 2.5;
const CLEAR = 2.5;
/** How far from the place the car may be put, in metres, except where the data says why not. */
const REACH = 80;

/** What is wrong with putting a car in `pose`, as a list. */
function problems({ x, z, heading }) {
  const found = [];
  const [fx, fz] = [-Math.sin(heading), -Math.cos(heading)];
  if (!insideFence(x, z, 4)) found.push('outside the fence');
  for (let d = NOSE; d >= NOSE - LENGTH; d--) {
    const p = { x: x + fx * d, z: z + fz * d };
    if (waterDepth(p.x, p.z) > 0.1 && !onDeck(p.x, p.z)) found.push('in water');
    const height = (a, b) => drivingHeight(a, b);
    const slope = Math.hypot(
      (height(p.x + 1, p.z) - height(p.x - 1, p.z)) / 2,
      (height(p.x, p.z + 1) - height(p.x, p.z - 1)) / 2,
    );
    if (slope >= 0.25) found.push(`slope ${slope.toFixed(2)}`);
    for (const obstacle of solid.near(p.x, p.z, WIDTH / 2 + CLEAR + 8)) {
      if (penetration(p.x, p.z, WIDTH / 2 + CLEAR, obstacle)) {
        found.push(`an obstacle within ${CLEAR} m`);
        break;
      }
    }
    if (onAirfield(p.x, p.z, 2) && Math.abs(p.x - AIRFIELD.x) < 12) found.push('on the runway');
    if (RAILWAY.isNear(p.x, p.z, 4)) found.push('on the railway');
    if (surfaceAt(p.x, p.z) === 'mud') found.push('in mud');
    for (const quay of FERRY_QUAYS) {
      if (Math.hypot(p.x - quay.dock.x, p.z - quay.dock.z) < 16) found.push('on a ferry berth');
    }
    if (FERRY_LANE.isNear(p.x, p.z, 14)) found.push('on the ferry lane');
  }
  return [...new Set(found)];
}

const model = createCar();
/** Drives a vehicle on cruise from `pose` for five seconds along the way it stands on, and how it got on. */
function runFrom(pose, name) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(pose), name, wheels, { ...model.size });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles: solid, cropAt: landmarks.cropAt });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  const held = {};
  let stopped = 0;
  for (let i = 0; i < 5 * 60; i++) {
    const { path } = nearestWay(car.x, car.z);
    const near = path.nearest(car.x, car.z);
    // Along the way, whichever direction the car is facing on it.
    const sign = near.sample.dx * -Math.sin(car.heading) + near.sample.dz * -Math.cos(car.heading) < 0 ? -1 : 1;
    const ahead = path.at(near.s + sign * 8);
    const desired = near.distance < 6 ? Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z)) : pose.heading;
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    if (i > 120 && Math.abs(car.speed) < 0.3) stopped++;
  }
  return { moved: Math.hypot(car.x - pose.x, car.z - pose.z), stopped };
}

test('every place on the map is taken to somewhere a car can stand, and not too far from it', () => {
  assert.ok(MAP_PLACES.length > 30);
  const faults = [];
  for (const place of MAP_PLACES) {
    const pose = arrivalAt(place);
    const wrong = problems(pose);
    const apart = Math.hypot(pose.x - place.x, pose.z - place.z);
    if (apart > (place.arrive?.reach ?? REACH)) wrong.push(`${apart.toFixed(0)} m from the place`);
    if (wrong.length) faults.push(`${place.id} at ${pose.x.toFixed(0)}, ${pose.z.toFixed(0)}: ${wrong.join('; ')}`);
  }
  assert.deepEqual(faults, []);
});

test('a car put there and left on cruise drives on', () => {
  const faults = [];
  for (const place of MAP_PLACES) {
    const pose = arrivalAt(place);
    for (const name of ['offroader', 'lorry']) {
      const { moved, stopped } = runFrom(pose, name);
      if (moved < (name === 'lorry' ? 10 : 15) || stopped > 60)
        faults.push(`${place.id} (${name}): moved ${moved.toFixed(0)} m, stood ${stopped} steps`);
    }
  }
  assert.deepEqual(faults, []);
});

test('every place there is has a picture on the map to take the car there', () => {
  const missing = PLACES.filter(place => !MAP_PLACES.some(entry => entry.id === place.id && entry.x === place.x));
  assert.deepEqual(
    missing.map(place => place.id),
    [],
  );
});
