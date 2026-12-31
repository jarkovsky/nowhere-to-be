// The village fire station, driven through: stopped in the ring in front of it the fire engine has the door
// go up, and on cruise it then drives in, stops inside while the firefighters answer, and goes on out at the back.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { easeDown } from '../src/core/hitch.js';
import { baseOf, bayNow, bayShown, createParkUp, guided, stepParkUp } from '../src/core/parkup.js';
import { createRide, fitRide, placeRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { BASES } from '../src/world/bases.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { framer } from '../src/world/landmarks/frame.js';
import { buildVillage } from '../src/world/landmarks/village.js';
import { VILLAGE } from '../src/world/layout.js';
import { createStops } from '../src/world/stops.js';
import { drivingHeight } from '../src/world/terrain.js';

const STEP = 1 / 60;
const { fireStation: station } = VILLAGE;
const { local } = framer(station);
const base = baseOf(BASES, 'fireengine');
const FAR = local(0, 200);

const obstacles = [];
const village = buildVillage(new THREE.Group(), obstacles);
const solid = createObstacleIndex(obstacles);
const car = createCar({ mud: false, headlight: false });
car.customize('orange', [], 'fireengine');

/** Where (x, z) is in the station's frame: across it, and out in front of it. */
function within({ x, z }) {
  const [cos, sin] = [Math.cos(station.rotation), Math.sin(station.rotation)];
  const [dx, dz] = [x - station.x, z - station.z];
  return { across: dx * cos - dz * sin, out: dx * sin + dz * cos };
}

/** Lets `seconds` go by at the station, with the player's car at `at`, `home` if it is parked at its base. */
function wait(seconds, at, home = false, gone = true) {
  for (let time = 0; time < seconds; time += 1 / 30) {
    village.setResponder(gone, home, at);
    village.update(1 / 30);
  }
  return village.getState();
}

/** How many things a wheel's width across stand in the way at a point in the station's frame. */
function inTheWay(across, out) {
  const { x, z } = local(across, out);
  return [...solid.near(x, z, 1)].filter(obstacle => !obstacle.off && penetration(x, z, 1, obstacle)).length;
}

test('its floor lies level from the road side to the back, with room for the fire engine between its doorposts', () => {
  const floor = drivingHeight(local(0, 0).x, local(0, 0).z);
  for (const across of [-12, station.bay, 7]) {
    for (let out = station.back; out <= 20; out += 1) {
      const { x, z } = local(across, out);
      assert.ok(Math.abs(drivingHeight(x, z) - floor) < 0.12, `${across}, ${out}`);
    }
  }
  assert.ok(station.door.half > car.size.half + 0.6);
  const top = new THREE.Box3().setFromObject(car.root).max.y;
  assert.ok(station.door.height > top, `under the lintel with ${(station.door.height - top).toFixed(2)} m to spare`);
});

test('the way in is shut until the fire engine has stopped in front of it, and open from front to back once it is in', () => {
  wait(8, FAR);
  assert.ok(inTheWay(station.bay, station.front) > 0, 'the front door is shut');
  assert.ok(inTheWay(station.bay, station.back) > 0, 'and the back one');
  assert.equal(wait(5, base).door, 0, 'driving up to it is not enough');
  assert.equal(wait(5, base, true).door, 1, 'parked, the door goes up');
  assert.equal(village.getState().back, 0);
  assert.equal(inTheWay(station.bay, station.front), 0);
  // Let go, it stays up to be driven in at; and going in, the way out opens.
  assert.equal(wait(20, base).door, 1);
  const state = wait(5, base.inside);
  assert.deepEqual([state.door, state.back], [1, 1]);
  for (let out = 19; out > -20; out -= 0.5) assert.equal(inTheWay(station.bay, out), 0, `clear ${out} m out`);
});

test('its doors never come down with a car inside, whichever it is, and do once it is well away', () => {
  wait(5, base, true);
  wait(5, base.inside, true);
  // The player gets into another vehicle in there.
  const state = wait(60, base.inside, false, false);
  assert.deepEqual([state.door, state.back], [1, 1]);
  assert.equal(state.engine, false, "and the station's own engine is not in the way out");
  const after = wait(8, FAR, false, false);
  assert.deepEqual([after.door, after.back, after.engine], [0, 0, true]);
});

test('let go in front of it, the ring is shown inside; let go in there, none is until the fire engine has been away', () => {
  const park = createParkUp(BASES);
  const step = (at, seconds, input = {}) => {
    for (let time = 0; time < seconds; time += 1 / 30)
      stepParkUp(park, 'fireengine', { ...at, speed: 0 }, 1 / 30, input);
  };
  assert.equal(bayShown(park, base), base);
  step(base, 1);
  assert.equal(park.parked, base);
  assert.equal(bayShown(park, base), base);
  step(base, 0.1, { forward: true });
  assert.equal(park.parked, null);
  assert.equal(bayShown(park, base), base.inside);
  step(base, 3);
  assert.equal(park.parked, null, 'it does not park in front of it again');
  step(base.inside, 1);
  assert.equal(park.parked, base, 'it parks inside');
  assert.equal(bayShown(park, base), base.inside);
  step(base.inside, 0.1, { forward: true });
  assert.equal(bayShown(park, base), null, 'nothing hangs in its way out');
  step(local(station.bay, -24), 1);
  assert.equal(bayShown(park, base), null);
  step(FAR, 0.1);
  assert.equal(bayShown(park, base), base);
  // Another vehicle finds everything as it was.
  step(base, 1);
  step(base, 0.1, { forward: true });
  assert.equal(bayNow(park, base), base.inside);
  stepParkUp(park, 'offroader', { ...base, speed: 0 }, STEP, {});
  assert.equal(bayNow(park, base), base);
});

test('on cruise the fire engine stops in front, drives in, stops inside and drives out at the back, by itself', () => {
  for (const [speed, across, turn] of [
    [5.2, station.bay, 0],
    [5.2, 3, 0.2],
    [5.2, -7, -0.5],
    [7.8, 0, -0.2],
    [7.8, 3, 0.5],
    [10.4, -7, 0],
    [10.4, 0, 0.5],
  ]) {
    const label = `at ${speed} m/s from ${across} m across, turned ${turn}`;
    wait(8, FAR);
    const start = { ...local(across + Math.sin(turn) * 12, 19), heading: station.rotation + turn };
    const ride = placeRide(fitRide(createRide(start), 'fireengine', car.spec.wheels, car.size), start);
    const { state } = ride;
    const world = createDrivingWorld(state, { obstacles: solid, dynamic: [] });
    const park = createParkUp(BASES);
    const stops = createStops(solid);
    const cruise = { cruise: true, cruiseSpeed: speed, steer: 0 };
    const parkedAt = [];
    let hardest = 0;
    let time = 0;
    for (; time < 70 && within(state).out > -22; time += STEP) {
      const held = park.parked !== null;
      const sets = { park, vehicle: 'fireengine', size: car.size, solids: [], held };
      stepRide(ride, stops.guide(guided(park, cruise), state, STEP, sets), STEP, world);
      hardest = Math.max(hardest, state.impact ?? 0);
      if (stepParkUp(park, 'fireengine', state, STEP, cruise) === 'parked') parkedAt.push(within(state));
      easeDown(state, Math.min(stops.cap(), held ? 0 : Infinity), STEP);
      village.setResponder(true, park.parked !== null, state);
      village.update(STEP);
    }
    assert.ok(within(state).out <= -22, `${label}: out at the back after ${time.toFixed(0)} s`);
    assert.equal(parkedAt.length, 2, `${label}: parked twice`);
    assert.ok(parkedAt[0].out > station.front, `${label}: in front`);
    assert.ok(parkedAt[1].out < station.front - 3 && parkedAt[1].out > station.back + 3, `${label}: and inside`);
    assert.ok(hardest < 0.05, `${label}: it runs into nothing`);
  }
});
