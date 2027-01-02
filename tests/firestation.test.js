// The village fire station, driven into: stopped in the ring in front of it the fire engine has the door go up, and
// on cruise it then drives in and stops inside, where the door comes down behind it. At a press of a pedal the door
// goes up again, and it backs out and turns to drive on.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { easeDown } from '../src/core/hitch.js';
import { baseOf, bayNow, bayShown, createParkUp, guided, stepParkUp } from '../src/core/parkup.js';
import { createRide, fitRide, placeRide, stepRide } from '../src/core/ride.js';
import { angleDelta } from '../src/core/math.js';
import { createCar } from '../src/vehicles/car.js';
import { nearestWay } from '../src/world/arrival.js';
import { BASES } from '../src/world/bases.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { framer } from '../src/world/landmarks/frame.js';
import { buildVillage } from '../src/world/landmarks/village.js';
import { VILLAGE } from '../src/world/layout.js';
import { headingOf } from '../src/world/path.js';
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

/** Lets `seconds` go by at the station, with the player's car at `at`, `home` if it is parked at its base, and `more` of it. */
function wait(seconds, at, home = false, gone = true, more = {}) {
  for (let time = 0; time < seconds; time += 1 / 30) {
    village.setResponder(gone, home, at, { front: car.size.front, back: car.size.back, ...more });
    village.update(1 / 30);
  }
  return village.getState();
}
const INSIDE = { ...base.inside, speed: 0 };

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

test('it has no way through at the back, and the way in is shut until the fire engine has stopped in front of it', () => {
  wait(12, FAR);
  const shut = () => inTheWay(station.bay, station.front) > 0;
  assert.ok(shut());
  assert.equal(wait(5, base).door, 0, 'driving up to it is not enough');
  assert.equal(wait(5, base, true).door, 1, 'parked, the door goes up');
  assert.ok(village.isOpen() && !shut());
  // Let go, it stays up to be driven in at, and the hall is clear as far in as it stops.
  assert.equal(wait(20, base).door, 1);
  for (let out = 19; out > base.inside.reach - 15; out -= 0.5)
    assert.equal(inTheWay(station.bay, out), 0, `${out} m out`);
  for (let across = station.left; across <= station.right; across += 0.5)
    assert.ok(inTheWay(across, station.back) > 0, `the back wall is whole ${across} m across`);
});

test('once the fire engine has stood still inside for a while the door comes down behind it, and a pedal has it up again', () => {
  wait(5, base, true);
  assert.equal(wait(20, { ...INSIDE, speed: 1 }).door, 1, 'not while it moves');
  assert.equal(wait(4, INSIDE, true).door, 1, 'nor at once');
  assert.equal(wait(4, INSIDE, true).door, 0, 'but after a while');
  assert.ok(inTheWay(station.bay, station.front) > 0);
  assert.equal(wait(60, INSIDE, true).door, 0, 'and it stays down');
  wait(0.03, INSIDE, true, true, { pedal: true });
  assert.equal(wait(3, INSIDE, true).door, 1, 'a tap on a pedal is enough');
  assert.equal(wait(20, FAR).door, 0, 'and it comes down once the engine is well away');
});

test('the door never comes down on a car in the doorway or on what it tows, and lets any vehicle out that moves', () => {
  wait(5, base, true);
  wait(1, INSIDE, true);
  const doorway = { ...local(station.bay, -3), heading: base.inside.heading, speed: 0 };
  assert.equal(wait(60, doorway, false, false).door, 1, 'half in');
  assert.equal(wait(60, INSIDE, false, false, { back: 12 }).door, 1, 'with a trailer behind it');
  // The player gets into another vehicle in there.
  const state = wait(60, INSIDE, false, false);
  assert.equal(state.door, 0);
  assert.equal(state.engine, false, "the station's own engine is not in the yard meanwhile");
  assert.equal(wait(3, { ...INSIDE, speed: -0.5 }, false, false).door, 1, 'it moves off');
  const after = wait(12, FAR, false, false);
  assert.deepEqual([after.door, after.engine], [0, true]);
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
  // There is no driving on from there: it stays, on cruise or steered too, until a pedal is pressed and the door is up.
  step(base.inside, 60, { cruise: true, steer: 1 });
  assert.equal(park.parked, base);
  stepParkUp(park, 'fireengine', { ...base.inside, speed: 0 }, STEP, { backward: true }, false);
  for (let k = 0; k < 60; k++) stepParkUp(park, 'fireengine', { ...base.inside, speed: 0 }, STEP, {}, false);
  assert.equal(park.parked, base, 'not through a door that is still shut');
  step(base.inside, 0.1);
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

test('on cruise the fire engine stops in front, drives in and stays, and after a tap on the pedal backs out and drives on', () => {
  for (const [speed, across, turn, press = 0.15] of [
    [5.2, station.bay, 0],
    [5.2, station.bay, 0, 6],
    [5.2, 3, 0.2],
    [5.2, -7, -0.5],
    [7.8, 0, -0.2],
    [7.8, 3, 0.5],
    [10.4, -7, 0],
    [10.4, 0, 0.5],
  ]) {
    const label = `at ${speed} m/s from ${across} m across, turned ${turn}`;
    wait(12, FAR);
    const start = { ...local(across + Math.sin(turn) * 12, 19), heading: station.rotation + turn };
    const ride = placeRide(fitRide(createRide(start), 'fireengine', car.spec.wheels, car.size), start);
    const { state } = ride;
    const world = createDrivingWorld(state, { obstacles: solid, dynamic: [] });
    const park = createParkUp(BASES);
    const stops = createStops(solid);
    const parkedAt = [];
    let hardest = 0;
    /** Drives on until `done()`, for `most` seconds, pressing the pedal for a while at first if `tap` is set: gives how long it took. */
    const drive = (most, done, tap = false) => {
      let time = 0;
      for (; time < most && !done(); time += STEP) {
        const cruise = { cruise: true, cruiseSpeed: speed, steer: 0, backward: tap && time < press };
        const held = park.parked !== null;
        const sets = { park, vehicle: 'fireengine', size: car.size, solids: [], held };
        stepRide(ride, stops.guide(guided(park, cruise), state, STEP, sets), STEP, world);
        hardest = Math.max(hardest, state.impact ?? 0);
        if (stepParkUp(park, 'fireengine', state, STEP, cruise, village.isOpen()) === 'parked')
          parkedAt.push(within(state));
        easeDown(state, Math.min(stops.cap(), held ? 0 : Infinity), STEP);
        const { front, back } = car.size;
        village.setResponder(true, park.parked !== null, state, { pedal: cruise.backward, front, back });
        village.update(STEP);
      }
      return time;
    };
    drive(70, () => parkedAt.length === 2);
    assert.equal(parkedAt.length, 2, `${label}: parked twice`);
    assert.ok(parkedAt[0].out > station.front, `${label}: in front`);
    assert.ok(parkedAt[1].out < station.front - 3 && parkedAt[1].out > station.back + 3, `${label}: and inside`);
    drive(30, () => false);
    assert.equal(village.getState().door, 0, `${label}: the door is shut`);
    assert.ok(Math.hypot(within(state).out - parkedAt[1].out) < 0.3, `${label}: it stays where it is`);
    const turned = () => Math.abs(angleDelta(state.heading, station.rotation + Math.PI / 2));
    const out = drive(30, () => turned() < 0.15 && state.speed > 0.5, true);
    const { sample, distance } = nearestWay(state.x, state.z);
    assert.ok(
      distance < 2.6,
      `${label}: on the road after ${out.toFixed(0)} s, ${distance.toFixed(1)} m from its middle`,
    );
    const along = Math.abs(Math.sin(angleDelta(state.heading, headingOf(sample.dx, sample.dz))));
    assert.ok(along < 0.2, `${label}: along it`);
    drive(6, () => false);
    assert.ok(state.speed > speed * 0.8, `${label}: and off it goes`);
    assert.equal(parkedAt.length, 2, `${label}: without being drawn in again`);
    assert.ok(hardest < 0.05, `${label}: it runs into nothing`);
  }
});
