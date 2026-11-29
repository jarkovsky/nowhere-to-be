import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.js';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { bodyOf, createCarState, stepDriving } from '../src/core/driving.js';
import { handlingOf } from '../src/core/handling.js';
import { VEHICLES } from '../src/core/journal.js';
import {
  AGAIN,
  FILLING,
  LAMPS,
  MOST,
  approachSpeed,
  createRefuel,
  fillerOf,
  guided,
  holding,
  inBay,
  lampLevels,
  stepRefuel,
} from '../src/core/refuel.js';
import { createCar } from '../src/vehicles/car.js';
import { DESERT, OUTER_ROAD, PUMPS } from '../src/world/layout.js';
import { buildDesert } from '../src/world/landmarks/desert.js';
import { createPath, headingOf } from '../src/world/path.js';
import { bayOf } from '../src/world/pumps.js';
import { buildScenery } from '../src/world/scenery.js';
import { boulderLift, drivingHeight, isDriveable } from '../src/world/terrain.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { steerTowards } from './helpers.js';

const STEP = 1 / 60;
const entry = PUMPS[0];
const bay = bayOf(entry);
const { frame } = entry;

const scene = new THREE.Scene();
const { obstacles } = buildScenery(scene);
buildDesert(scene, obstacles);
const world = {
  obstacles: createObstacleIndex(obstacles),
  dynamic: [],
  surface: () => 'road',
  slope: (x, z, heading) => {
    const dx = -Math.sin(heading) * 1.5;
    const dz = -Math.cos(heading) * 1.5;
    return (drivingHeight(x + dx, z + dz) - drivingHeight(x - dx, z - dz)) / 3;
  },
  height: (x, z) => drivingHeight(x, z),
  boulderLift,
  isDriveable,
};

/** A point in the station's frame, in the world. */
const local = (lx, lz) => {
  const cos = Math.cos(frame.rotation);
  const sin = Math.sin(frame.rotation);
  return [frame.x + lx * cos + lz * sin, frame.z - lx * sin + lz * cos];
};

/**
 * Routes from the outer road into the bay and out again, in the station's frame, one for each way
 * along the road: in by the end of the forecourt it comes to first, past the pump and out by the other.
 */
const ROUTES = {
  westward: [
    [60, 16.7],
    [30, 16.7],
    [16, 17],
    [11.5, 15],
    [8.7, 9],
    [8, 3],
    [6, -0.3],
    [-2, -0.3],
    [-8, -0.3],
    [-12, 4],
    [-12.5, 11],
    [-16, 16.7],
    [-30, 16.7],
    [-60, 16.7],
  ],
  eastward: [
    [-60, 21.3],
    [-30, 21.3],
    [-16, 15.5],
    [-11, 9],
    [-9, 3],
    [-6, -0.3],
    [2, -0.3],
    [8, -0.3],
    [8.5, 4],
    [9, 10],
    [11, 16.5],
    [16, 21.3],
    [30, 21.3],
    [60, 21.3],
  ],
};

const model = createCar();

/** How far into anything the lorry's trailer goes, once it has swung clear of it as far as it can, along its length. */
function trailerDepth(car, towed, { hitch: [hx, , hz], axle }) {
  const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
  stepTrailer(towed, { x: car.x + hx * cos + hz * sin, z: car.z - hx * sin + hz * cos }, car.heading, axle);
  swingClear(towed, car.heading, world.obstacles, car.y, 0);
  let deepest = 0;
  for (const back of [2.6, 4.25, 5.9, 7.55, 8.8]) {
    const [x, z] = [towed.x + Math.sin(towed.heading) * back, towed.z + Math.cos(towed.heading) * back];
    for (const obstacle of world.obstacles.near(x, z, 3, car.y)) {
      deepest = Math.max(deepest, penetration(x, z, 1.25, obstacle)?.depth ?? 0);
    }
  }
  return deepest;
}

/**
 * Drives `name` on cruise along `route`, as a careful driver steers it, with the pump in charge
 * of its pedals, and reports what happened: when it was held and let go, where it stopped, the
 * longest it stood still outside the bay and whether it got to the end.
 */
function drive(name, route) {
  model.customize('orange', [], name);
  const path = createPath(route.map(([lx, lz]) => local(lx, lz)));
  const start = path.at(0);
  const car = createCarState({ x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) });
  car.handling = handlingOf(name, model.spec.wheels);
  car.body = bodyOf(model.size);
  Object.assign(car, { speed: 6, vx: -Math.sin(car.heading) * 6, vz: -Math.cos(car.heading) * 6 });
  const refuel = createRefuel();
  const memory = {};
  const result = { name, heldAt: null, letGoAt: null, stoppedAt: null, impact: 0, still: 0, reached: false };
  // A lorry's trailer follows its hitch, and swings clear of what it can.
  const hitch = model.trailer?.spec;
  const towed = createTrailerState();
  let still = 0;
  let lastS = 0;
  for (let step = 0; step < 60 * 90; step++) {
    const time = step * STEP;
    const near = path.nearest(car.x, car.z);
    if (near.distance > 6) {
      result.left = near.s;
      break;
    }
    lastS = Math.max(lastS, near.s);
    const ahead = path.offset(near.s + 7, 0);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    const wanted = { cruise: true, cruiseSpeed: 6, steer: steerTowards(car, desired, memory) };
    const input = guided(refuel, wanted, car, bay);
    stepDriving(car, input, STEP, world);
    stepRefuel(refuel, STEP, { car, bay });
    result.impact = Math.max(result.impact, car.impact);
    if (hitch) result.trailer = Math.max(result.trailer ?? 0, trailerDepth(car, towed, hitch));
    if (result.heldAt === null && holding(refuel)) {
      result.heldAt = time;
      result.stoppedAt = { x: car.x, z: car.z, speed: car.speed, inBay: inBay(bay, car.x, car.z), time };
    }
    if (result.heldAt !== null && result.letGoAt === null && !holding(refuel)) result.letGoAt = time;
    if (!inBay(bay, car.x, car.z) && !holding(refuel) && result.letGoAt !== null) {
      still = Math.abs(car.speed) < 0.3 ? still + STEP : 0;
      result.still = Math.max(result.still, still);
    }
    if (near.s > path.length - 8) {
      result.reached = true;
      break;
    }
  }
  result.s = lastS;
  return result;
}

test('the bay is a ring on the free side of the pump island, beside the road and clear of the pumps', () => {
  const { pump, bay: spot } = entry;
  assert.equal(pump.side, Math.sign(spot.z - pump.z), 'on the side the pump faces');
  assert.ok(spot.z + spot.halfWidth < pump.z - 0.75, 'its ring stops short of the island');
  const road = OUTER_ROAD.nearest(frame.x, frame.z);
  assert.ok(road.distance > 15);
  assert.ok(DESERT.station === frame);
});

test('a car in the bay and nearly still is held, filled in seven seconds or so and let go, and not offered another fill until it has been away', () => {
  const refuel = createRefuel();
  const car = { x: bay.x, z: bay.z, heading: frame.rotation + Math.PI / 2, speed: 0 };
  const seen = [];
  for (let t = 0; t < FILLING + 2; t += STEP) {
    stepRefuel(refuel, STEP, { car, bay });
    seen.push({ t, holding: holding(refuel), lamps: refuel.lamps, reach: refuel.reach, events: [...refuel.events] });
  }
  assert.ok(FILLING > 6 && FILLING < 8, `${FILLING} s`);
  assert.equal(seen[0].holding, true, 'held at once');
  assert.ok(seen[0].events.includes('held'));
  assert.ok(seen.filter(s => s.holding).length * STEP < MOST, 'never held longer than the most');
  assert.equal(seen.find(s => !s.holding).events.includes('full'), true);
  // The nozzle goes out to the car and comes back, and the lamps light one at a time from the bottom.
  assert.ok(Math.max(...seen.map(s => s.reach)) > 0.99);
  assert.ok(seen.every((s, i) => i === 0 || s.lamps >= seen[i - 1].lamps || !s.holding));
  const levels = seen.map(s => s.lamps);
  assert.ok(levels.some(l => l > 2.4 && l < 2.6));
  assert.equal(Math.max(...levels), LAMPS);
  assert.deepEqual(lampLevels({ lamps: 2.5 }), [1, 1, 0.5, 0, 0, 0]);
  // Back at the pump, and let go.
  assert.ok(refuel.reach < 0.02);
  assert.equal(refuel.phase, 'done');
  // Still standing in the bay, it is not held again.
  stepRefuel(refuel, STEP, { car, bay });
  assert.equal(holding(refuel), false);
  // Away by 30 m it is not offered again; 60 m away it is.
  stepRefuel(refuel, STEP, { car: { ...car, x: bay.x + 30 }, bay });
  assert.equal(refuel.phase, 'done');
  stepRefuel(refuel, STEP, { car: { ...car, x: bay.x + AGAIN + 1 }, bay });
  assert.equal(refuel.phase, 'idle');
  stepRefuel(refuel, STEP, { car, bay });
  assert.equal(holding(refuel), true);
});

test('a car moving faster than a walk, or outside the ring, is not held', () => {
  const refuel = createRefuel();
  const car = { x: bay.x, z: bay.z, heading: 0, speed: 3 };
  stepRefuel(refuel, STEP, { car, bay });
  assert.equal(holding(refuel), false);
  stepRefuel(refuel, STEP, { car: { ...car, speed: 0, x: bay.x + 20 }, bay });
  assert.equal(holding(refuel), false);
  stepRefuel(refuel, STEP, { car: { ...car, speed: 0.4 }, bay });
  assert.equal(holding(refuel), true);
});

test('held, the brake is on and the pedals do nothing; free, the controls are left alone', () => {
  const refuel = createRefuel();
  const car = { x: bay.x, z: bay.z, heading: 0, speed: 0 };
  const input = { forward: true, cruise: true, cruiseSpeed: 6, steer: 0.4 };
  assert.deepEqual(guided(refuel, input, { ...car, x: bay.x + 80 }, bay), input);
  stepRefuel(refuel, STEP, { car, bay });
  const held = guided(refuel, input, car, bay);
  assert.equal(held.brake, true);
  assert.equal(held.forward, false);
  assert.equal(held.cruise, false);
  assert.equal(held.steer, 0.4);
});

test('whatever goes wrong mid-fill, the hold ends and the nozzle goes back', () => {
  const car = { x: bay.x, z: bay.z, heading: 0, speed: 0 };
  // The car is put somewhere else (the map, the menu's home button).
  let refuel = createRefuel();
  for (let t = 0; t < 3; t += STEP) stepRefuel(refuel, STEP, { car, bay });
  assert.ok(refuel.reach > 0.9 && holding(refuel));
  stepRefuel(refuel, STEP, { car: { ...car, x: bay.x + 400 }, bay });
  assert.equal(holding(refuel), false);
  assert.ok(refuel.events.includes('aborted'));
  for (let t = 0; t < 1.5; t += STEP) stepRefuel(refuel, STEP, { car: { ...car, x: bay.x + 400 }, bay });
  assert.ok(refuel.reach < 0.01, 'the nozzle is back');
  // Nobody driving any more.
  refuel = createRefuel();
  for (let t = 0; t < 3; t += STEP) stepRefuel(refuel, STEP, { car, bay });
  stepRefuel(refuel, STEP, { car: null, bay });
  assert.equal(holding(refuel), false);
  assert.ok(refuel.events.includes('aborted'));
  // A car pushed or towed a little way is let go as well.
  refuel = createRefuel();
  for (let t = 0; t < 3; t += STEP) stepRefuel(refuel, STEP, { car, bay });
  stepRefuel(refuel, STEP, { car: { ...car, x: bay.x + 3.5 }, bay });
  assert.equal(holding(refuel), false);
});

test('a car on cruise is slowed as it nears the bay, so as to stop in it without braking hard', () => {
  assert.equal(approachSpeed(bay, { x: bay.x + 40, z: bay.z, heading: Math.PI / 2 }), null);
  // Heading away from it, it is left alone.
  assert.equal(approachSpeed(bay, { x: bay.x + 10, z: bay.z, heading: -Math.PI / 2 }), null);
  const fast = approachSpeed(bay, { x: bay.x + 12, z: bay.z, heading: Math.PI / 2 });
  const slow = approachSpeed(bay, { x: bay.x + 2, z: bay.z, heading: Math.PI / 2 });
  assert.ok(fast > slow && slow < 3 && fast < 6);
  assert.ok(approachSpeed(bay, { x: bay.x, z: bay.z, heading: 0 }) < 1);
});

test('the filler is on the pump side of every vehicle, between its axles, above its wheels, a little behind the middle', () => {
  for (const name of VEHICLES) {
    model.customize('orange', [], name);
    const { size } = model;
    const wheels = model.spec.wheels;
    for (const side of [-1, 1]) {
      const mark = fillerOf(size, wheels, side);
      assert.equal(Math.sign(mark.x), side, `${name} flank`);
      assert.ok(Math.abs(mark.x) <= size.half, `${name} within its width`);
      assert.ok(Math.abs(mark.x) > size.half * 0.8, `${name} on its side`);
      const axles = wheels.map(w => w.z);
      assert.ok(mark.z > Math.min(...axles) && mark.z < Math.max(...axles), `${name} between its axles`);
      assert.ok(mark.z > (Math.min(...axles) + Math.max(...axles)) / 2, `${name} behind the middle`);
      assert.ok(mark.y > Math.max(...wheels.map(w => w.radius)), `${name} above its wheels`);
      assert.ok(mark.y < 2, `${name} not on the roof`);
    }
  }
});

for (const [way, route] of Object.entries(ROUTES)) {
  test(`every vehicle driven on cruise along the road ${way} and into the bay stops in the ring, is held, is let go within ten seconds and drives out forwards`, () => {
    for (const name of VEHICLES) {
      const run = drive(name, route);
      const label = `${name} ${way}`;
      assert.equal(run.left, undefined, `${label} left the way at s=${run.left}`);
      assert.ok(run.heldAt !== null, `${label} was never held (got to s=${run.s?.toFixed(0)})`);
      assert.ok(run.stoppedAt.inBay && Math.abs(run.stoppedAt.speed) < 1, `${label} stopped in the ring`);
      assert.ok(run.letGoAt - run.heldAt < MOST, `${label} held ${(run.letGoAt - run.heldAt).toFixed(1)} s`);
      assert.ok((run.trailer ?? 0) < 0.3, `${label} trailer into something by ${run.trailer?.toFixed(2)}`);
      assert.ok(run.impact < 2.5, `${label} hit something (${run.impact.toFixed(1)})`);
      assert.ok(run.reached, `${label} did not get out to the road (s=${run.s?.toFixed(0)})`);
      assert.ok(run.still < 2, `${label} stood still for ${run.still.toFixed(1)} s on the way out`);
    }
  });
}
