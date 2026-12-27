// The mine through the ridge in the mountains (see mtnmine.js and mineplan.js): every vehicle
// drives through it both ways, even steered carelessly, the lorry with its trailer too; its walls
// stop a car; its floor is level and dry, with nothing falling on it; its train keeps off the way;
// and its hall is big enough to turn round in. The camera under its roofs is checked with the
// others' in camera.test.js.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { angleDelta } from '../src/core/math.js';
import { VEHICLES } from '../src/core/journal.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld, surfaceUnder } from '../src/world/drivable.js';
import { insideTunnel, tunnelLight } from '../src/world/landmarks/index.js';
import { buildMountainRails, MOUNTAIN_RAIL_SECTORS } from '../src/world/landmarks/mountains.js';
import { buildMountainMine } from '../src/world/landmarks/mtnmine.js';
import { buildMountainYard } from '../src/world/landmarks/mtnyard.js';
import { HALL, MINE_FLOOR, MINE_PATH, MINE_S, BORE, TRAIN_LOOP, insideMountainMine } from '../src/world/mineplan.js';
import { createPath, headingOf } from '../src/world/path.js';
import { drivingHeight } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

// The mine, its yard and the rails along the edges about them, with everything solid in them.
const group = new THREE.Group();
const obstacles = [];
const mine = buildMountainMine(group, obstacles);
const yard = new THREE.Group();
const headframe = buildMountainYard(yard, obstacles);
for (let k = 0; k < MOUNTAIN_RAIL_SECTORS; k++) buildMountainRails(k)(new THREE.Group(), obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const model = createCar();
const F = MINE_FLOOR;
const { south, north } = MINE_S;

/** The way from `from` to `to` along the mine's track, either way round. */
function way(from, to) {
  const points = [];
  const step = from < to ? 2 : -2;
  for (let s = from; step > 0 ? s <= to : s >= to; s += step) points.push([MINE_PATH.at(s).x, MINE_PATH.at(s).z]);
  return createPath(points);
}
const ways = [
  ['from the yard', way(south - 45, north + 40)],
  ['from the far valley', way(north + 45, south - 40)],
];

/** A vehicle from the garage standing at `pose`, in the world above. */
function standing(name, pose) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(pose), name, wheels, { ...model.size });
  const world = createDrivingWorld(ride.state, { obstacles: solid });
  ride.state.y = drivingHeight(pose.x, pose.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  return { ride, world, car: ride.state };
}

/**
 * Drives vehicle `name` along `path` on cruise, aiming `bias` metres off its middle and weaving
 * `zigzag` metres either way, and reports how far it got, how long it stood still and how far its
 * trailer, if it has one, went into anything.
 */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0 } = {}) {
  const start = path.at(2);
  const { ride, world, car } = standing(name, { x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) });
  const hitched = model.spec.trailer;
  const trailer = hitched ? createTrailerState() : null;
  const held = {};
  const length = path.length - 5;
  let [along, reached, still, stopped, scraped] = [2, 2, 0, 0, 0];
  for (let i = 0; i < 60 * 240 && reached < length; i++) {
    let best = { s: along, d: Infinity };
    for (let s = along - 4; s < along + 12; s += 0.5) {
      const p = path.at(Math.max(0, Math.min(path.length, s)));
      const d = Math.hypot(p.x - car.x, p.z - car.z);
      if (d < best.d) best = { s, d };
    }
    along = best.s;
    if (best.d > 6) return { problem: `left the way ${reached.toFixed(0)} m along`, stopped, scraped };
    reached = Math.max(reached, along);
    const aim = bias + zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6));
    const ahead = path.offset(along + 7, aim);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    if (trailer) {
      const [, , behind] = hitched.hitch;
      const hitch = { x: car.x + Math.sin(car.heading) * behind, z: car.z + Math.cos(car.heading) * behind };
      stepTrailer(trailer, hitch, car.heading, hitched.axle);
      swingClear(trailer, car.heading, solid, car.y, car.handling.climb);
      for (const back of [2.6, 4.25, 5.9, 7.55]) {
        const [x, z] = [trailer.x + Math.sin(trailer.heading) * back, trailer.z + Math.cos(trailer.heading) * back];
        for (const obstacle of solid.near(x, z, 3.5, car.y)) {
          scraped = Math.max(scraped, penetration(x, z, 1.25, obstacle)?.depth ?? 0);
        }
      }
    }
    still = i > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 6) return { problem: `held up ${reached.toFixed(0)} m along`, stopped, scraped };
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    stopped,
    scraped,
  };
}

test('every vehicle drives through the mine from portal to portal both ways on cruise, even steered carelessly', () => {
  for (const name of VEHICLES) {
    for (const [label, path] of ways) {
      for (const careless of name === 'offroader' ? [{ zigzag: 2 }, { bias: 2 }, { bias: -2 }] : [{ zigzag: 1.5 }]) {
        const run = drive(path, { name, ...careless });
        const what = `the ${name} ${label} ${JSON.stringify(careless)}`;
        assert.equal(run.problem, null, `${what}: ${run.problem}`);
        assert.ok(run.stopped < 1.5, `${what}: stood still for ${run.stopped.toFixed(1)} s`);
        if (model.spec.trailer)
          assert.ok(run.scraped < 0.3, `${what}: its trailer goes ${run.scraped.toFixed(2)} m into the rock`);
      }
    }
  }
});

test('the walls are solid: a car driven straight at them anywhere stops at them', () => {
  /** Drives the off-roader from (x, z) towards `heading` for four seconds, and how far it got. */
  const ram = (x, z, heading) => {
    const { ride, world, car } = standing('offroader', { x, z, heading });
    for (let i = 0; i < 4 * 60; i++) stepRide(ride, { forward: true }, STEP, world);
    return car;
  };
  // Across the bores, both sides.
  for (const s of [south + 6, (south + MINE_S.in) / 2, (MINE_S.out + north) / 2, north - 6]) {
    const p = MINE_PATH.at(s);
    for (const side of [-1, 1]) {
      const heading = headingOf(-p.dz * side, p.dx * side);
      const car = ram(p.x, p.z, heading);
      const out = (car.x - p.x) * -p.dz * side + (car.z - p.z) * p.dx * side;
      assert.ok(
        out < BORE.half,
        `the bore's wall at ${s.toFixed(0)} m on the ${side > 0 ? 'right' : 'left'}: ${out.toFixed(1)} m out`,
      );
    }
  }
  // Out from the middle of the hall, every way but along the bores.
  const along = Math.atan2(MINE_PATH.at(MINE_S.hall).dz, MINE_PATH.at(MINE_S.hall).dx);
  for (let k = 0; k < 16; k++) {
    const angle = (k / 16) * Math.PI * 2;
    if (Math.abs(Math.sin(angle - along)) < 0.35) continue;
    const car = ram(HALL.x, HALL.z, headingOf(Math.cos(angle), Math.sin(angle)));
    const out = Math.hypot(car.x - HALL.x, car.z - HALL.z);
    assert.ok(
      out < HALL.radius + 6,
      `the hall's wall at ${((angle * 180) / Math.PI).toFixed(0)} degrees: ${out.toFixed(1)} m out`,
    );
  }
});

test('the floor is level and dry from portal to portal, and nothing falls on it', () => {
  for (let s = south + 1; s <= north - 1; s += 1) {
    for (const u of [-BORE.half + 1, 0, BORE.half - 1]) {
      const p = MINE_PATH.offset(s, u);
      assert.ok(Math.abs(drivingHeight(p.x, p.z) - F) < 0.05, `the floor at ${s.toFixed(0)} m, ${u} m out`);
      assert.equal(surfaceUnder(p.x, p.z), 'gravel', `gravel underfoot at ${s.toFixed(0)} m`);
      assert.ok(insideMountainMine(p.x, p.z) !== null, `inside the mine at ${s.toFixed(0)} m`);
      assert.ok(insideTunnel(p.x, p.z), `the horn echoes at ${s.toFixed(0)} m`);
    }
    // A few metres in from either portal it is fully under cover: no rain nor snow, and the lamps light the car.
    if (s > south + 6.5 && s < north - 6.5) {
      const p = MINE_PATH.at(s);
      assert.ok(tunnelLight(p.x, p.z).cover > 0.99, `under cover at ${s.toFixed(0)} m`);
    }
  }
});

test('the train keeps to its rails round the edge of the hall, well off the way, and fills its wagons under the chute', () => {
  const { path } = TRAIN_LOOP;
  for (let s = 0; s < path.length; s += 0.5) {
    const p = path.at(s);
    const near = MINE_PATH.nearest(p.x, p.z);
    assert.ok(near.distance > 9, `the train's rails come ${near.distance.toFixed(1)} m from the way`);
  }
  let poured = 0;
  let last = -1;
  for (let i = 0; i < 60 * 400; i++) {
    mine.update(STEP);
    const { pouring } = mine.getState();
    if (pouring >= 0 && last < 0) poured++;
    last = pouring;
  }
  assert.ok(poured >= 3, `${poured} wagons filled`);
});

test('the hall is big enough to turn round in: the off-roader and the lorry go round on full lock', () => {
  // Level and clear for 12 m round its middle, the drill rig parked beyond.
  for (let r = 0; r <= 12; r += 1.5) {
    for (let k = 0; k < 24; k++) {
      const [x, z] = [HALL.x + Math.cos((k * Math.PI) / 12) * r, HALL.z + Math.sin((k * Math.PI) / 12) * r];
      assert.ok(Math.abs(drivingHeight(x, z) - F) < 0.05, `level ${r} m out`);
      for (const o of solid.near(x, z, 1)) assert.equal(penetration(x, z, 0.5, o), null, `clear ${r} m out`);
    }
  }
  // From near the middle, a little to the far side from the way it turns, round on full lock.
  const middle = MINE_PATH.at(MINE_S.hall);
  for (const name of ['offroader', 'lorry']) {
    for (const turn of [-1, 1]) {
      const trial = standing(name, { x: middle.x, z: middle.z, heading: headingOf(middle.dx, middle.dz) });
      for (let i = 0; i < 60; i++)
        stepRide(trial.ride, { cruise: true, cruiseSpeed: 3, steer: turn }, STEP, trial.world);
      // Turning left the heading grows; it starts that much to the right of the middle, and the other way about.
      const right = angleDelta(headingOf(middle.dx, middle.dz), trial.car.heading) > 0 ? 3 : -3;
      const start = { x: middle.x - middle.dz * right, z: middle.z + middle.dx * right };
      const { ride, world, car } = standing(name, { ...start, heading: headingOf(middle.dx, middle.dz) });
      let turned = 0;
      let [heading, still] = [car.heading, 0];
      for (let i = 0; i < 60 * 60 && Math.abs(turned) < Math.PI * 2; i++) {
        stepRide(ride, { cruise: true, cruiseSpeed: 3, steer: turn }, STEP, world);
        turned += angleDelta(heading, car.heading);
        heading = car.heading;
        still = i > 120 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
        assert.ok(still < 60, `the ${name} turning ${right > 0 ? 'left' : 'right'} is held up`);
        assert.ok(Math.hypot(car.x - HALL.x, car.z - HALL.z) < HALL.radius, `the ${name} stays in the hall`);
      }
      assert.ok(
        Math.abs(turned) >= Math.PI * 2,
        `the ${name} turns ${((Math.abs(turned) * 180) / Math.PI).toFixed(0)} degrees`,
      );
    }
  }
});

test("the headframe's two sheaves turn opposite ways as the cage goes down the shaft, and stand still when it has", () => {
  const sheaves = yard.children.filter(child => child.name === 'sheave');
  const cage = yard.getObjectByName('cage');
  assert.equal(sheaves.length, 2);
  const turns = () => sheaves.map(sheave => sheave.rotation.x);
  headframe.update(1);
  assert.ok(
    turns().every(turn => Math.abs(turn) < 1e-6),
    'they are still while the cage waits at the top',
  );
  const top = cage.position.y;
  headframe.update(14);
  const [one, other] = turns();
  const down = top - cage.position.y;
  assert.ok(down > 1, 'the cage is on its way down');
  assert.ok(one < 0, 'the side of the sheave over the shaft goes down with the cage');
  assert.ok(Math.abs(one + other) < 1e-9, 'the other goes the other way');
  assert.ok(Math.abs(Math.abs(one) * 1.5 - down) < 1e-6, 'neither slips on its rope');
  headframe.update(8);
  const resting = turns();
  headframe.update(3);
  assert.deepEqual(turns(), resting, 'they are still while it waits at the bottom');
});
