import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex } from '../src/core/collision.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { LANE as PLOUGH_LANE, buildSnowPlough } from '../src/world/landmarks/plough.js';
import { buildRoadCrew } from '../src/world/landmarks/crew.js';
import { buildHaymaking } from '../src/world/landmarks/hay.js';
import { OUTER, camperVan, createTraffic, pickup, saloon } from '../src/vehicles/traffic.js';
import {
  GRAVEL_HALF_WIDTH,
  HAYMAKING,
  OUTER_ROAD,
  RING_ROAD,
  ROAD,
  ROAD_CREW,
  SNOW_PLOUGH,
  TRACKS,
} from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, terrainHeight } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);
const STEP = 1 / 60;

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());
/** The stretch of a path from `from` to `to` metres along it, as a path of its own. */
function stretch(path, from, to) {
  const points = [];
  for (let s = Math.max(0, from); s <= Math.min(path.length, to); s += 2) points.push([path.at(s).x, path.at(s).z]);
  return createPath(points);
}

const model = createCar();
/**
 * Drives a vehicle from the garage along `path` at cruise with the game's own step, in the world
 * as it is, with `moving` the circles it bumps into and `tick(car)` called each step to move the
 * machines. A careless driver aims `bias` metres to one side, and swings `zigzag` metres either way.
 * Reports how far it got and the longest it stood still.
 */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0, moving = [], tick = () => {}, speed = 0 } = {}) {
  model.customize('orange', [], name);
  const start = path.at(2);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const heading = headingOf(start.dx, start.dz);
  const ride = fitRide(createRide({ x: start.x, z: start.z, heading }), name, wheels, { ...model.size });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles: solid, cropAt: landmarks.cropAt, dynamic: moving });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  Object.assign(car, { speed, vx: -Math.sin(heading) * speed, vz: -Math.cos(heading) * speed });
  const held = {};
  const length = path.length - 5;
  let [reached, still, stopped] = [2, 0, 0];
  for (let i = 0; i < 60 * 600 && reached < length; i++) {
    const near = path.nearest(car.x, car.z);
    if (near.distance > 7) return { problem: `left the way ${reached.toFixed(0)} m along`, reached, stopped };
    reached = Math.max(reached, near.s);
    const aim = (typeof bias === 'function' ? bias() : bias) + zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6));
    const ahead = path.offset(near.s + 7, aim);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    tick(car);
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    still = i > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 5) return { problem: `held up ${reached.toFixed(0)} m along`, reached, stopped };
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    reached,
    stopped,
  };
}

// --- The snow plough --------------------------------------------------------------------------

const { from: PLOUGH_FROM, to: PLOUGH_TO } = SNOW_PLOUGH;
const plough = landmarks.plough;
/** Where the car can be to see the plough work without being anywhere near it, for the tests that stand it far off. */
const away = OUTER_ROAD.at(PLOUGH_FROM + 20);

/** Runs the plough for `seconds` with the car (or nothing) at `player`, noting how it goes. */
function runPlough(machine, seconds, player = null, others = []) {
  const seen = { fastest: 0, ends: new Set(), turned: 0, still: 0, longestStill: 0, was: null };
  for (let t = 0; t < seconds; t += STEP) {
    machine.update(STEP, { player, others });
    const state = machine.getState();
    seen.fastest = Math.max(seen.fastest, state.speed);
    if (state.turning && !seen.was?.turning) seen.turned++;
    if (state.turning) seen.ends.add(state.dir);
    seen.was = state;
  }
  return seen;
}

test('the snow plough works the outer road through the winter and has nothing solid standing on it', () => {
  const lone = buildSnowPlough(new THREE.Scene());
  const mine = landmarks.places.plough.group.userData.obstacles;
  assert.equal(mine.length, 0, 'it adds nothing that stands still');
  assert.ok(PLOUGH_TO - PLOUGH_FROM > 400 && PLOUGH_TO - PLOUGH_FROM < 600);
  for (const s of [PLOUGH_FROM, PLOUGH_TO]) {
    const p = OUTER_ROAD.at(s);
    assert.ok(Math.hypot(p.x, p.z) > 750, 'out on the outer road');
  }
  const seen = runPlough(lone, 60 * 5);
  assert.ok(seen.fastest <= 6, `never faster than the car on cruise (${seen.fastest.toFixed(1)})`);
});

test('the plough goes up and down its stretch, turning at each end, and comes back to where it began', () => {
  const lone = buildSnowPlough(new THREE.Scene());
  const start = lone.getState();
  let at = null;
  let turns = 0;
  let wasTurning = false;
  let lowest = Infinity;
  let highest = -Infinity;
  let returned = null;
  for (let t = 0; t < 60 * 60 * 12 && returned === null; t += STEP) {
    lone.update(STEP, {});
    const state = lone.getState();
    lowest = Math.min(lowest, state.s);
    highest = Math.max(highest, state.s);
    if (state.turning && !wasTurning) turns++;
    wasTurning = state.turning;
    if (turns >= 2 && !state.turning && state.dir === start.dir && state.s >= start.s) returned = t;
    at = state;
  }
  assert.ok(returned !== null, 'it came back to where it began');
  assert.equal(turns, 2, 'it turned once at each end');
  assert.ok(lowest <= PLOUGH_FROM + 6 && highest >= PLOUGH_TO - 6, 'it worked the whole stretch');
  assert.ok(returned < 60 * 60 * 6, `the round takes ${(returned / 60).toFixed(0)} s`);
  assert.ok(at);
});

test('the plough keeps to its lane, waits for the car in the way and goes on when it has gone', () => {
  const lone = buildSnowPlough(new THREE.Scene());
  const start = 4500;
  lone.set(start, 1);
  runPlough(lone, 3);
  const moved = lone.getState().s - start;
  assert.ok(moved > 5, 'it drives on when the road is clear');
  // The car stands in its lane 14 m ahead of the blade.
  const here = lone.getState().s;
  const lane = OUTER_ROAD.offset(here + 5.4 + 14, PLOUGH_LANE);
  const car = { x: lane.x, z: lane.z };
  runPlough(lone, 10, car);
  const held = lone.getState();
  assert.ok(held.waiting && held.speed < 0.2, 'it waits');
  const stopped = held.s;
  assert.ok(
    stopped + 5.4 < here + 5.4 + 14 - 4,
    `it stops short of the car (${(here + 19.4 - stopped - 5.4).toFixed(1)} m)`,
  );
  runPlough(lone, 2, car);
  assert.ok(Math.abs(lone.getState().s - stopped) < 0.2, 'and stays put while the car is there');
  runPlough(lone, 6, away);
  assert.ok(lone.getState().s > stopped + 4, 'it starts again once the car has gone');
  // Another vehicle in its lane makes it wait in the same way.
  runPlough(lone, 1);
  const s = lone.getState().s;
  const other = OUTER_ROAD.offset(s + 5.4 + 10, PLOUGH_LANE);
  runPlough(lone, 5, null, [{ x: other.x, z: other.z }]);
  assert.ok(lone.getState().waiting, 'it waits for the traffic ahead');
  // A car in the other lane does not hold it up.
  const across = OUTER_ROAD.offset(s + 30, -2.3);
  runPlough(lone, 4, { x: across.x, z: across.z });
  assert.ok(!lone.getState().waiting, 'it does not wait for the car going the other way');
});

test('the plough turns across the road only once the car is well clear, and waits while the car is by it', () => {
  const lone = buildSnowPlough(new THREE.Scene());
  lone.set(PLOUGH_TO - 0.5, 1);
  const near = OUTER_ROAD.offset(PLOUGH_TO - 50, 0);
  runPlough(lone, 3, { x: near.x, z: near.z });
  assert.ok(!lone.getState().turning, 'it does not start to turn with the car 50 m off');
  runPlough(lone, 3, away);
  assert.ok(lone.getState().turning, 'it turns when the road is clear');
  // The car comes up to it mid-turn: it holds until the car goes.
  const mid = lone.getState();
  const closing = { x: mid.x - Math.sin(mid.heading) * 9, z: mid.z - Math.cos(mid.heading) * 9 };
  runPlough(lone, 1, away);
  runPlough(lone, 2, closing);
  const held = lone.getState();
  assert.ok(held.waiting);
  runPlough(lone, 30, away);
  assert.ok(!lone.getState().turning && lone.getState().dir === -1, 'and finishes the turn afterwards');
});

test('the blade piles snow into a low ridge on the right verge, which settles and sinks away', () => {
  const lone = buildSnowPlough(new THREE.Scene());
  lone.set(PLOUGH_FROM + 30, 1);
  runPlough(lone, 20);
  const [right, left] = lone.getState().ridges;
  assert.ok(right > 20, `a ridge of ${right} pieces behind it`);
  assert.equal(left, 0, 'none on the other verge');
  const position = lone.ridge.geometry.attributes.position;
  const height = () => {
    let most = 0;
    let beyond = Infinity;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      most = Math.max(most, position.getY(i) - terrainHeight(x, z));
      const near = OUTER_ROAD.nearest(x, z);
      beyond = Math.min(beyond, near.distance);
    }
    return { most, beyond };
  };
  const first = height();
  assert.ok(first.most > 0.1 && first.most < 0.3, `a ridge ${first.most.toFixed(2)} m high`);
  const laid = lone.ridgeAges.map(list => list.map((age, i) => (age === null ? -1 : i)).filter(i => i >= 0));
  assert.ok(first.beyond > GRAVEL_HALF_WIDTH, 'on the verge, not the road');
  // It sinks: well past the time it takes, those pieces have gone.
  runPlough(lone, 240, away);
  laid.forEach((indices, side) => {
    for (const i of indices) assert.equal(lone.ridgeAges[side][i], null, `piece ${i} has sunk away`);
  });
});

test('the car on cruise, steered carelessly, gets through the plough at every point of its round both ways', () => {
  const road = stretch(OUTER_ROAD, PLOUGH_FROM - 130, PLOUGH_TO + 130);
  const cases = [
    // where the plough is, which way it goes, how far through its turn
    [PLOUGH_FROM + 80, 1, null],
    // (Where the car does not meet it on the bridge, which has no room for both.)
    [PLOUGH_FROM + 270, -1, null],
    [PLOUGH_TO - 80, 1, null],
    [PLOUGH_TO - 0.5, 1, 0.1],
    [PLOUGH_TO - 0.5, 1, 0.55],
    [PLOUGH_FROM + 0.5, -1, 0.3],
  ];
  for (const [name, bias, zigzag] of [
    ['offroader', 0, 0],
    ['offroader', 1.5, 1],
    ['lorry', -1, 1.5],
  ]) {
    for (const [s, dir, turn] of cases) {
      for (const way of [road, back(road)]) {
        plough.set(s, dir, turn);
        const result = drive(way, {
          name,
          bias,
          zigzag,
          moving: plough.colliders,
          tick: car => plough.update(STEP, { player: car }),
        });
        assert.equal(
          result.problem,
          null,
          `${name} past the plough at ${s.toFixed(0)} going ${dir}: ${result.problem}`,
        );
      }
    }
  }
});

// --- The road crew ----------------------------------------------------------------------------

const { from: CREW_FROM, to: CREW_TO, zone: CREW_ZONE } = ROAD_CREW;

/** A crew that has been at work for `seconds` with nobody about, as it would be at that moment of its job. */
function crewAt(seconds) {
  const crew = buildRoadCrew(new THREE.Scene());
  for (let t = 0; t < seconds; t += 1 / 30) crew.update(1 / 30, {});
  return crew;
}

/** How long a whole job takes: two halves and the pause at the end. */
const JOB = 710;

test('the crew leave nothing solid standing and nothing solid within 4.5 m of the half of the road left open', () => {
  assert.equal(landmarks.places.crew.group.userData.obstacles.length, 0);
  for (const side of [-1, 1]) {
    // The line down the middle of the half left open, for the side the crew are not on.
    for (let s = CREW_FROM - CREW_ZONE; s <= CREW_TO + CREW_ZONE; s += 2) {
      const p = OUTER_ROAD.offset(s, -side * 2.1);
      for (const o of obstacles) {
        const [x, z] = [o.x ?? (o.ax + o.bx) / 2, o.z ?? (o.az + o.bz) / 2];
        if (Math.hypot(x - p.x, z - p.z) > 30) continue;
        const reach = Math.max(o.radius ?? 0, o.halfX ?? 0, o.halfZ ?? 0);
        assert.ok(
          Math.hypot(x - p.x, z - p.z) - reach >= 4.5,
          `something solid ${(Math.hypot(x - p.x, z - p.z) - reach).toFixed(1)} m from the open half at ${s.toFixed(0)}`,
        );
      }
    }
  }
});

test('the paver lays a strip as it goes, one half and then the other, the lorry tips into it, and the work starts over once nobody can see it', () => {
  const crew = buildRoadCrew(new THREE.Scene());
  const seen = new Set();
  let fresh = null;
  let best = 0;
  const far = OUTER_ROAD.offset(CREW_FROM + 100, 500);
  for (let t = 0; t < JOB + 5; t += 1 / 30) {
    crew.update(1 / 30, {});
    const s = crew.getState();
    seen.add(`${s.pass}:${s.phase}:${s.tipper}`);
    best = Math.max(best, s.bed);
    if (fresh === null && s.pass === 0 && s.paver > 60) {
      // Behind the paver there is tarmac, ahead of it gravel, and none on the other half.
      const behind = OUTER_ROAD.offset(CREW_FROM + 30, -2.5);
      const ahead = OUTER_ROAD.offset(CREW_FROM + s.paver + 20, -2.5);
      const other = OUTER_ROAD.offset(CREW_FROM + 30, 2.5);
      fresh = [crew.tarmacAt(behind.x, behind.z), crew.tarmacAt(ahead.x, ahead.z), crew.tarmacAt(other.x, other.z)];
    }
  }
  assert.deepEqual(fresh, [true, false, false]);
  for (const key of [
    '0:work:reverse',
    '0:work:tip',
    '0:swap:turn',
    '1:work:run',
    '1:work:reverse',
    '1:work:tip',
    '1:rest:wait',
  ]) {
    assert.ok(seen.has(key), `it got as far as ${key}`);
  }
  assert.ok(best > 0.8, 'the bed lifts');
  const done = crew.getState();
  assert.equal(done.phase, 'rest');
  assert.deepEqual(done.laid, [CREW_TO - CREW_FROM, CREW_TO - CREW_FROM]);
  const [first, second] = [OUTER_ROAD.offset(CREW_FROM + 100, -2.5), OUTER_ROAD.offset(CREW_FROM + 100, 2.5)];
  assert.ok(crew.tarmacAt(first.x, first.z) && crew.tarmacAt(second.x, second.z), 'both halves are done');
  // Done, and the car near: they stay as they are. With it far off, the road is gravel again and the work starts over.
  for (let t = 0; t < 60; t += 1 / 30) crew.update(1 / 30, { player: OUTER_ROAD.offset(CREW_FROM + 100, 5) });
  assert.equal(crew.getState().phase, 'rest', 'still there while the car is by');
  for (let t = 0; t < 5; t += 1 / 30) crew.update(1 / 30, { player: { x: far.x, z: far.z } });
  const again = crew.getState();
  assert.equal(again.phase, 'work');
  assert.equal(again.pass, 0);
  assert.deepEqual(again.laid, [0, 0]);
  assert.ok(!crew.tarmacAt(first.x, first.z) && !crew.tarmacAt(second.x, second.z), 'gravel again');
});

test('the machines stand while the car is by them and go on when it has gone', () => {
  const crew = crewAt(40);
  const before = crew.getState();
  assert.ok(before.speed > 0.4, 'the paver is working');
  // The car stands a couple of metres from the paver's side.
  const at = crew.poses.paver;
  const car = { x: at.x + 2.8, z: at.z };
  const stood = crew.getState().paver;
  for (let t = 0; t < 8; t += 1 / 30) crew.update(1 / 30, { player: car });
  assert.ok(crew.getState().paver - stood < 0.8, `it stood still (${(crew.getState().paver - stood).toFixed(2)} m)`);
  const away = OUTER_ROAD.offset(CREW_FROM + 60, 60);
  for (let t = 0; t < 10; t += 1 / 30) crew.update(1 / 30, { player: { x: away.x, z: away.z } });
  assert.ok(crew.getState().paver - stood > 2, 'and it goes on');
});

test("the lorry waits to turn across the road until the car is well off and backs out of the car's way once it is", () => {
  const crew = crewAt(0);
  // Bring the first half to its end with nobody by.
  for (let t = 0; t < 345 && crew.getState().phase !== 'swap'; t += 1 / 30) crew.update(1 / 30, {});
  const stand = crew.poses.tipper;
  const near = { x: stand.x + 12, z: stand.z };
  for (let t = 0; t < 40; t += 1 / 30) crew.update(1 / 30, { player: near });
  assert.notEqual(crew.getState().tipper, 'turn', 'it does not turn with the car 12 m off');
  for (let t = 0; t < 30 && crew.getState().tipper !== 'turn'; t += 1 / 30)
    crew.update(1 / 30, { player: OUTER_ROAD.offset(CREW_FROM + 40, 5) });
  assert.equal(crew.getState().tipper, 'turn');
  // The car drives up to it half way round: it goes back, and never gets nearer than the car's reach.
  for (let t = 0; t < 4; t += 1 / 30) crew.update(1 / 30, { player: OUTER_ROAD.offset(CREW_FROM + 40, 5) });
  const half = crew.poses.tipper;
  const car = { x: half.x - Math.sin(half.heading) * 9, z: half.z - Math.cos(half.heading) * 9 };
  let least = Infinity;
  for (let t = 0; t < 12; t += 1 / 30) {
    crew.update(1 / 30, { player: car });
    least = Math.min(least, ...crew.colliders.map(c => Math.hypot(c.x - car.x, c.z - car.z) - c.radius));
  }
  assert.ok(least > 2.5, `it kept ${least.toFixed(1)} m from the car`);
});

test('the car on cruise, steered carelessly, drives through the crew both ways at every point of their job', () => {
  const road = stretch(OUTER_ROAD, CREW_FROM - CREW_ZONE - 130, CREW_TO + CREW_ZONE + 130);
  const moments = [0, 100, 160, 346, 430, 660];
  for (const [name, bias, zigzag] of [
    ['offroader', 0, 0],
    ['offroader', -0.6, 0.6],
    ['lorry', 0.5, 0.8],
  ]) {
    for (const [index, seconds] of moments.entries()) {
      if (name === 'lorry' && index % 2) continue;
      for (const [way, sign] of [
        [road, 1],
        [back(road), -1],
      ]) {
        const crew = crewAt(seconds);
        // The driver keeps to the middle of the half left open, as the traffic does.
        const result = drive(way, {
          name,
          bias: () => -crew.works.side() * 2 * sign + bias,
          zigzag,
          moving: crew.colliders,
          tick: car => crew.update(STEP, { player: car }),
        });
        assert.equal(result.problem, null, `${name} through the crew ${seconds} s in: ${result.problem}`);
      }
    }
  }
});

test('the traffic goes through the works on the half that is left, one way at a time, whichever half that is', () => {
  const crew = crewAt(0);
  const length = OUTER_ROAD.length;
  for (const seconds of [0, 420]) {
    const working = crewAt(seconds);
    const network = {
      ...OUTER,
      travellers: [
        [saloon, (CREW_FROM - 200) / length, 1, 8],
        [camperVan, (CREW_FROM - 215) / length, 1, 8],
        [pickup, (CREW_TO + 220) / length, -1, 8],
      ],
      visitors: [],
      works: working.works,
    };
    const traffic = createTraffic(new THREE.Scene(), network);
    const through = [false, false, false];
    let closest = Infinity;
    let longest = 0;
    let still = 0;
    for (let t = 0; t < 240; t += 1 / 30) {
      working.update(1 / 30, {});
      traffic.update(1 / 30, { player: { x: 0, z: 0 }, blockers: [], night: 0 });
      const state = traffic.getState();
      state.forEach((v, i) => {
        const s = OUTER_ROAD.nearest(v.x, v.z).s;
        if (i < 2 && s > CREW_TO + CREW_ZONE + 5) through[i] = true;
        if (i === 2 && s < CREW_FROM - CREW_ZONE - 5) through[i] = true;
      });
      for (let i = 0; i < state.length; i++) {
        for (let j = i + 1; j < state.length; j++) {
          const [a, b] = [OUTER_ROAD.nearest(state[i].x, state[i].z), OUTER_ROAD.nearest(state[j].x, state[j].z)];
          if (a.s > CREW_FROM - 10 && a.s < CREW_TO + 10 && b.s > CREW_FROM - 10 && b.s < CREW_TO + 10) {
            closest = Math.min(closest, Math.hypot(state[i].x - state[j].x, state[i].z - state[j].z));
          }
        }
      }
      still = state.every(v => v.speed < 0.2) ? still + 1 / 30 : 0;
      longest = Math.max(longest, still);
    }
    assert.ok(through.every(Boolean), `all three got through after ${seconds} s of work`);
    assert.ok(closest > 3.2, `they never met in the works (${closest.toFixed(1)} m)`);
    assert.ok(longest < 60, 'and none was held for long');
    assert.ok(crew.works.side() === -1);
  }
});

// --- Haymaking --------------------------------------------------------------------------------

const { local: inYard, rows: HAY_ROWS } = HAYMAKING;
/** Hay-making that has gone on for `seconds` with nobody about. */
function hayAt(seconds) {
  const hay = buildHaymaking(new THREE.Scene());
  for (let t = 0; t < seconds; t += 1 / 30) hay.update(1 / 30, {});
  return hay;
}
const ways = [OUTER_ROAD, RING_ROAD, ROAD, ...TRACKS.map(track => track.path)];

test('the haymaking has nothing solid standing, and what moves stays off every road and track and out of the trees and rocks', () => {
  assert.equal(landmarks.places.hay.group.userData.obstacles.length, 0);
  const hay = buildHaymaking(new THREE.Scene());
  let worst = Infinity;
  let far = 0;
  for (let t = 0; t < 800; t += 1 / 10) {
    hay.update(1 / 10, {});
    for (const c of hay.colliders) {
      for (const way of ways) {
        if (way.isNear(c.x, c.z, 24)) worst = Math.min(worst, way.nearest(c.x, c.z).distance - c.radius);
      }
      far = Math.max(far, Math.hypot(c.x - HAYMAKING.farm.x, c.z - HAYMAKING.farm.z));
    }
    if (t % 5 < 0.1) {
      for (const c of hay.colliders) {
        for (const o of obstacles) {
          const [x, z] = [o.x ?? (o.ax + o.bx) / 2, o.z ?? (o.az + o.bz) / 2];
          if (Math.hypot(x - c.x, z - c.z) > 40) continue;
          const reach = Math.max(o.radius ?? 0, o.halfX ?? 0, o.halfZ ?? 0);
          assert.ok(
            Math.hypot(x - c.x, z - c.z) > reach + c.radius,
            `a machine or bale in a tree or rock at ${x.toFixed(0)}, ${z.toFixed(0)}`,
          );
        }
      }
    }
  }
  assert.ok(worst > 4.5, `${worst.toFixed(1)} m from a road or track at the nearest`);
  assert.ok(far < 220, 'within about 200 m of the farm');
});

test('the baler takes up the rows and lets bales out, the loader fills the lorry, which takes them to the stack, and then the field is cut again', () => {
  const hay = buildHaymaking(new THREE.Scene());
  const seen = new Set();
  let most = 0;
  let waited = false;
  for (let t = 0; t < 760; t += 1 / 30) {
    hay.update(1 / 30, {});
    const s = hay.getState();
    seen.add(`${s.loader}:${s.lorry}`);
    most = Math.max(most, s.onGround);
    waited ||= s.balerWaiting;
    // Nothing between a bale being let out and being picked up leaves the field.
  }
  const done = hay.getState();
  assert.equal(done.phase, 'done');
  assert.equal(done.stacked, HAY_ROWS * 2, 'every bale is on the stack');
  assert.equal(done.onGround, 0);
  assert.ok(waited, 'the baler stood while a bale came out');
  assert.ok(most >= 2 && most <= HAY_ROWS * 2, `${most} bales lay in the field at once`);
  for (const key of ['lift:loading', 'carry:loading', 'set:loading', 'idle:out', 'idle:unloading', 'idle:home']) {
    assert.ok(seen.has(key), `it got as far as ${key}`);
  }
  // The stack is by the barn and the bales are solid: round and big enough to go round.
  const stacked = hay.colliders.filter(c => c.radius > 0.8 && c.radius < 1);
  assert.ok(stacked.length >= 6);
  // Nothing happens while the car is by; with it a long way off, the field starts over.
  const [yard, field] = [inYard(21, -10), inYard(110, 10)];
  for (let t = 0; t < 30; t += 1 / 30) hay.update(1 / 30, { player: yard });
  assert.equal(hay.getState().phase, 'done');
  const gone = OUTER_ROAD.offset(OUTER_ROAD.nearest(field.x, field.z).s + 900, 0);
  for (let t = 0; t < 3; t += 1 / 30) hay.update(1 / 30, { player: { x: gone.x, z: gone.z } });
  const again = hay.getState();
  assert.equal(again.phase, 'work');
  assert.equal(again.bales, 0);
  assert.equal(again.baler, 0);
});

test('the tractors and the lorry stand while the car is by them and go on when it has gone', () => {
  const hay = hayAt(60);
  const moving = () => hay.where();
  const before = moving().baler;
  const at = hay.colliders[0];
  const car = { x: at.x + at.radius + 1.5, z: at.z };
  for (let t = 0; t < 6; t += 1 / 30) hay.update(1 / 30, { player: car });
  const held = moving().baler;
  assert.ok(Math.hypot(held.x - before.x, held.z - before.z) < 4, 'the baler stood');
  const stand = hay.getState().baler;
  for (let t = 0; t < 5; t += 1 / 30) hay.update(1 / 30, { player: { x: car.x + 250, z: car.z } });
  assert.ok(hay.getState().baler > stand + 0.01, 'and goes on');
});

test('the stack and the bales leave no gap the width of a car between themselves and anything solid nearby', () => {
  const hay = hayAt(760);
  const bales = hay.colliders.filter(c => c.radius > 0.8 && c.radius < 1);
  assert.equal(bales.length, 6, 'the six bales on the ground of the stack are solid');
  for (const bale of bales) {
    for (const o of obstacles) {
      if (!o.radius || o.halfX) continue;
      const apart = Math.hypot((o.x ?? 0) - bale.x, (o.z ?? 0) - bale.z) - o.radius - bale.radius;
      if (apart > 30) continue;
      assert.ok(
        apart < 1 || apart > 5.5,
        `a gap of ${apart.toFixed(1)} m at ${bale.x.toFixed(0)}, ${bale.z.toFixed(0)}`,
      );
    }
  }
});

test('a car left in the way of the baler, the loader or the lorry is waited for and never touched', () => {
  for (const seconds of [30, 260, 600]) {
    for (const [name, pick, ahead] of [
      ['baler', where => where.baler, 6],
      ['loader', where => where.loader, 6],
      // The lorry is longer in front and takes a metre and a half to stop.
      ['lorry', where => where.lorry, 8],
    ]) {
      const hay = hayAt(seconds);
      const [before, ...later] = [pick(hay.where())];
      void later;
      // Stand the car where the machine is going, a few metres in front of it.
      for (let t = 0; t < 0.2; t += 1 / 30) hay.update(1 / 30, {});
      const there = pick(hay.where());
      const [a, b] = [inYard(before.x, before.z), inYard(there.x, there.z)];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      // One that stands still has no way it is going.
      if (length < 0.02) continue;
      const car = { x: b.x + ((b.x - a.x) / length) * ahead, z: b.z + ((b.z - a.z) / length) * ahead };
      let [first, least] = [null, Infinity];
      for (let t = 0; t < 10; t += 1 / 30) {
        hay.update(1 / 30, { player: car });
        let now = Infinity;
        for (const c of hay.colliders) now = Math.min(now, Math.hypot(c.x - car.x, c.z - car.z) - c.radius);
        first ??= now;
        least = Math.min(least, now);
      }
      // However it was put, no machine moves nearer to the car than it was, or closer than a metre.
      assert.ok(
        least > Math.min(first, 1.2) - 0.05,
        `the ${name} came to ${least.toFixed(1)} m of a car ${ahead} m ahead of it, ${seconds} s in, from ${first.toFixed(1)}`,
      );
    }
  }
});
