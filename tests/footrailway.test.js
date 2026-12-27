import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { STOP_AT, TRAIN_LENGTH } from '../src/vehicles/steamtrain.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { asItStands } from '../src/world/landmarks/workmodels.js';
import { MOUTHS, VIADUCT_SPANS, viaductHeight } from '../src/world/landmarks/footline.js';
import { FOOTHILLS, GRAVEL_HALF_WIDTH } from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { RAIL_TOP } from '../src/world/landmarks/railway.js';
import { drivingHeight, footRailLevel, terrainHeight } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);
const { train, colliders } = landmarks.footline;

const { railway, crossings, tunnels, viaduct, station } = FOOTHILLS;
const LOOP = railway.length;
const STEP = 1 / 60;
const model = createCar();
/** The signed distance along the loop from `from` to `to`, the short way round. */
const between = (to, from) => ((((to - from + LOOP / 2) % LOOP) + LOOP) % LOOP) - LOOP / 2;

/** Advances the landmarks, and so the train and the crossings, by `seconds` in steps of a tenth of a second, calling `watch` after each. */
function run(seconds, watch = () => {}, whistle = () => {}) {
  for (let t = 0; t < seconds - 1e-9; t += 0.1) {
    landmarks.update(0.1, 0.5, { player: { x: 0, z: 0 }, onWhistle: whistle });
    watch(t);
  }
}

test('the train runs the whole loop, stops at the station for twenty seconds and comes round again', () => {
  train.moveTo(STOP_AT - 30, 6);
  const stops = [];
  let dwelling = null;
  let distance = 0;
  let last = train.getState().front;
  run(700, () => {
    const state = train.getState();
    distance += Math.abs(between(state.front, last));
    last = state.front;
    if (state.phase === 'dwell' && dwelling === null)
      dwelling = { at: state.front, from: distance, timer: state.timer };
    if (state.phase !== 'dwell' && dwelling !== null) {
      stops.push({ ...dwelling, around: distance - dwelling.from });
      dwelling = null;
    }
  });
  assert.ok(distance > LOOP * 2, `it ran ${distance.toFixed(0)} m, not two laps`);
  assert.ok(stops.length >= 2, `it stopped ${stops.length} times`);
  for (const stop of stops) {
    assert.ok(Math.abs(stop.at - STOP_AT) < 0.6, `it stopped at ${stop.at.toFixed(1)}, not ${STOP_AT.toFixed(1)}`);
    assert.ok(stop.timer > 19, `it waited ${stop.timer} s`);
  }
  // The train alongside the platform: its length is inside it.
  assert.ok(STOP_AT - TRAIN_LENGTH > station.from && STOP_AT < station.to, 'the train fits the platform');
});

test('every wheel stays on the rails and every coach follows the curves, the whole way round', () => {
  train.moveTo(STOP_AT, 6);
  // The modelled train's points follow its vehicles as it is drawn; one built in code has them where they are.
  const standing = () => (train.mesh.isSkinnedMesh ? asItStands(train.mesh) : train.mesh.geometry).attributes.position;
  let worst = 0;
  let checked = 0;
  run(300, t => {
    if (Math.round(t * 10) % 20 !== 0) return;
    const state = train.getState();
    const position = standing();
    for (let i = 0; i < position.count; i += 3) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const near = railway.nearest(x, z);
      if (near.distance > 8) continue;
      // The bottom of a tyre is on the top of the rail, and so within a rail's width of the centre of the line.
      if (y > footRailLevel(near.s) + RAIL_TOP + 0.04 || y < footRailLevel(near.s) + RAIL_TOP - 0.04) continue;
      worst = Math.max(worst, Math.abs(Math.abs(near.side) - 0.8));
      checked++;
    }
    assert.ok(state.speed >= 0);
  });
  assert.ok(checked > 400, `${checked} wheel treads were looked at`);
  assert.ok(worst < 0.2, `a wheel ran ${worst.toFixed(2)} m off the rail`);
});

test('the engine whistles before each tunnel and each crossing, and on setting off', () => {
  train.moveTo(STOP_AT, 0);
  let whistles = 0;
  run(
    300,
    () => {},
    () => whistles++,
  );
  assert.ok(whistles >= 6, `${whistles} whistles in a lap`);
});

test('each crossing closes in good time before the train and opens after it has gone', () => {
  crossings.forEach((crossing, k) => {
    train.moveTo(crossing.s - 400, 0);
    let barrierSeen = false;
    const armsAt = () =>
      colliders().filter(c => c.ax !== undefined && Math.hypot(c.ax - crossing.x, c.az - crossing.z) < 12);
    const late = [];
    const early = [];
    run(120, () => {
      const gap = between(train.getState().front, crossing.s);
      const arms = armsAt().length;
      if (arms) barrierSeen = true;
      // The barriers are down well before the engine arrives and until the last coach is clear.
      if (gap > -40 && gap < TRAIN_LENGTH && !arms) late.push(gap.toFixed(0));
      // And up again once it has gone by.
      if (gap > TRAIN_LENGTH + 20 && arms) early.push(gap.toFixed(0));
      if (gap < -200) assert.equal(train.crossingClosed(k), false, 'closed with the train far off');
    });
    assert.ok(barrierSeen, `crossing ${k} never closed`);
    assert.deepEqual(late, [], `crossing ${k} was open as the train came`);
    assert.deepEqual(early, [], `crossing ${k} stayed shut after the train`);
  });
});

/** A vehicle from the garage standing at `spawn`, and a way to drive it with the train and the barriers in the world. */
function vehicle(name, spawn) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(spawn), name, wheels, { ...model.size });
  const dynamic = [];
  const world = createDrivingWorld(ride.state, { obstacles: solid, cropAt: landmarks.cropAt, dynamic });
  ride.state.y = drivingHeight(spawn.x, spawn.z);
  stepRide(ride, {}, STEP, world, { held: true });
  return { ride, world, dynamic };
}

test('a car on cruise waits at each closed crossing and goes on when the barriers lift', () => {
  for (const crossing of crossings) waitsAtCrossing(crossing);
});

function waitsAtCrossing(crossing) {
  const road = crossing.path;
  const start = road.at(crossing.roadS - 70);
  const { ride, world, dynamic } = vehicle('offroader', {
    x: start.x,
    z: start.z,
    heading: headingOf(start.dx, start.dz),
  });
  const car = ride.state;
  const held = {};
  // The train sets off from rest well back, and the barriers are down by the time the car gets there.
  train.moveTo(crossing.s - 80, 0);
  const label = `crossing at ${crossing.s.toFixed(0)}`;
  let [wait, longest, onTheTrack, across] = [0, 0, false, false];
  const timeline = [];
  for (let i = 0; i < 60 * 90; i++) {
    if (i % 6 === 0) landmarks.update(0.1, 0.5, { player: car });
    dynamic.length = 0;
    dynamic.push(...colliders());
    const along = road.nearest(car.x, car.z);
    const ahead = road.offset(along.s + 6, 0);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    const near = railway.nearest(car.x, car.z);
    const gap = between(train.getState().front, crossing.s);
    // On the track while the train is on or about to be on the crossing would be the fault.
    if (near.distance < 2.2 && gap > -25 && gap < TRAIN_LENGTH + 5) onTheTrack = true;
    wait = Math.abs(car.speed) < 0.3 && i > 300 ? wait + 1 : 0;
    longest = Math.max(longest, wait / 60);
    if (along.s > crossing.roadS + 12) across = true;
    if (i % 600 === 0)
      timeline.push(`${i / 60}s: s=${along.s.toFixed(0)} speed=${car.speed.toFixed(1)} gap=${gap.toFixed(0)}`);
    if (across) break;
  }
  assert.ok(!onTheTrack, `${label}: the car was on the track as the train came: ${timeline.join('; ')}`);
  assert.ok(across, `${label}: the car never got across: ${timeline.join('; ')}`);
  assert.ok(longest > 2, `${label}: the car waited only ${longest.toFixed(1)} s at the barrier`);
}

/** Whether a point is inside an obstacle box. */
function inside(box, x, z, margin = 0) {
  const [dx, dz] = [x - box.x, z - box.z];
  const [cos, sin] = [Math.cos(box.rotation), Math.sin(box.rotation)];
  const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos];
  return Math.abs(lx) < box.halfX + margin && Math.abs(lz) < box.halfZ + margin;
}

/**
 * Drives `name` from `from` straight at `to` for `seconds` at cruise or flat out, and reports where it
 * ended, the least it came from the target and the most it was lifted off the ground.
 */
function runAt(name, from, to, { flat = false, seconds = 12 } = {}) {
  const heading = Math.atan2(-(to.x - from.x), -(to.z - from.z));
  const { ride, world } = vehicle(name, { x: from.x, z: from.z, heading });
  const car = ride.state;
  const held = {};
  let [lifted, closest] = [0, Infinity];
  const track = [];
  for (let i = 0; i < 60 * seconds; i++) {
    stepRide(ride, { forward: flat, cruise: !flat, steer: steerTowards(car, heading, held) }, STEP, world);
    lifted = Math.max(lifted, car.y - drivingHeight(car.x, car.z, car.y));
    closest = Math.min(closest, Math.hypot(car.x - to.x, car.z - to.z));
    if (i % 30 === 0) track.push({ x: car.x, z: car.z });
  }
  return { car, lifted, closest, track };
}

test('a car run at a portal, flat out or on cruise, is stopped at its face, never thrown and never inside it', () => {
  for (const mouth of MOUTHS) {
    // The way along the bed to the face, from the open side: the first and last mouths; the inner ones are reached up the bay.
    const outward = mouth.frame.local(0, -34);
    const face = mouth.frame.local(0, 0);
    const floor = terrainHeight(outward.x, outward.z);
    assert.ok(floor > 50, 'on the ground');
    for (const name of ['offroader', 'roadster']) {
      for (const flat of [false, true]) {
        const { car, lifted, track } = runAt(name, outward, face, { flat });
        const label = `${name} ${flat ? 'flat out' : 'at cruise'} at the mouth ${mouth.s.toFixed(0)}`;
        assert.ok(lifted < 1.2, `${label} was thrown ${lifted.toFixed(1)} m`);
        const [along] = [mouth.frame.local(0, 0)];
        const behind = (car.x - along.x) * Math.sin(mouth.rotation) + (car.z - along.z) * Math.cos(mouth.rotation);
        assert.ok(behind < -1, `${label} got ${behind.toFixed(1)} m into the portal`);
        assert.ok(Math.abs(car.speed) < 3, `${label} did not stop: ${car.speed.toFixed(1)} m/s`);
        const blocks = obstacles.filter(o => o.halfX === 9.3);
        for (const p of track) {
          assert.ok(!blocks.some(block => inside(block, p.x, p.z)), `${label} was inside the stone`);
        }
      }
    }
  }
});

/** Whether a car is up on the viaduct's deck rather than on the ground, or under one of its arches. */
const onDeck = car => {
  const deck = viaductHeight(car.x, car.z);
  return deck !== null && car.y > deck - 2;
};

/** The point `u` metres along the viaduct and `c` to the right of it. */
const onViaduct = (u, c = 0) => {
  const p = railway.offset(viaduct.from + u, c);
  return { x: p.x, z: p.z };
};

test('a car run at each pier of the viaduct, from every side, is stopped by it, never thrown and never on the deck', () => {
  const { pitch } = VIADUCT_SPANS;
  const piers = Array.from({ length: VIADUCT_SPANS.count - 1 }, (_, i) => (i + 1) * pitch);
  for (const [k, u] of piers.entries()) {
    const names = k % 2 ? ['offroader'] : ['offroader', 'roadster'];
    for (const [du, dc] of [
      [-13, 0],
      [13, 0],
      [0, -14],
      [0, 14],
    ]) {
      const from = onViaduct(u + du, dc);
      // Not on a steep bank: the bay and the gorge's sides are for the ends.
      if (Math.abs(terrainHeight(from.x, from.z) - terrainHeight(onViaduct(u).x, onViaduct(u).z)) > 4) continue;
      for (const name of names) {
        for (const flat of [false, true]) {
          const { car, lifted, track } = runAt(name, from, onViaduct(u), { flat, seconds: 8 });
          const label = `${name} ${flat ? 'flat out' : 'at cruise'} at pier ${k + 1} from ${du}, ${dc}`;
          assert.ok(lifted < 1.2, `${label} was thrown ${lifted.toFixed(1)} m`);
          assert.ok(!onDeck(car), `${label} ended on the deck`);
          const piersSolid = obstacles.filter(o => o.halfZ === 1.3 && o.halfX === 3.1);
          for (const p of track) assert.ok(!piersSolid.some(b => inside(b, p.x, p.z)), `${label} went into the pier`);
        }
      }
    }
  }
});

test('a car run at either end of the viaduct from the bay is stopped by the solid span there, not thrown, and never on the deck', () => {
  const length = viaduct.to - viaduct.from;
  for (const [from, to] of [
    [36, 6],
    [length - 36, length - 6],
  ]) {
    for (const name of ['offroader', 'roadster']) {
      for (const flat of [false, true]) {
        const { car, lifted } = runAt(name, onViaduct(from), onViaduct(to), { flat, seconds: 14 });
        const label = `${name} ${flat ? 'flat out' : 'at cruise'} at the end ${from < 10 ? 'first' : 'last'}`;
        assert.ok(lifted < 1.2, `${label} was thrown ${lifted.toFixed(1)} m`);
        assert.ok(!onDeck(car), `${label} ended on the deck`);
        assert.ok(Math.abs(car.speed) < 3, `${label} did not stop`);
      }
    }
  }
});

/**
 * Drives a vehicle along `path` at cruise from its start, with its trailer if it has one, and reports
 * how far it got and how far its trailer went into anything.
 */
function driveAlong(path, name) {
  model.customize('orange', [], name);
  const start = path.at(2);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide({ x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) }), name, wheels, {
    ...model.size,
  });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles: solid, cropAt: landmarks.cropAt });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  const hitched = model.spec.trailer;
  const trailer = hitched ? createTrailerState() : null;
  const held = {};
  let [reached, scraped, still, stopped] = [0, 0, 0, 0];
  const length = path.length - 4;
  for (let i = 0; i < 60 * 120 && reached < length; i++) {
    const near = path.nearest(car.x, car.z);
    if (near.distance > 8) return { problem: 'left the way', reached, scraped, stopped };
    reached = Math.max(reached, near.s);
    const ahead = path.offset(near.s + 7, 0);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    if (trailer) {
      const [, , behind] = hitched.hitch;
      const hitch = { x: car.x + Math.sin(car.heading) * behind, z: car.z + Math.cos(car.heading) * behind };
      stepTrailer(trailer, hitch, car.heading, hitched.axle);
      swingClear(trailer, car.heading, solid, car.y, car.handling.climb);
      for (const along of [2.6, 4.25, 5.9, 7.55]) {
        const [x, z] = [trailer.x + Math.sin(trailer.heading) * along, trailer.z + Math.cos(trailer.heading) * along];
        for (const obstacle of solid.near(x, z, 3.5, car.y)) {
          scraped = Math.max(scraped, penetration(x, z, 1.25, obstacle)?.depth ?? 0);
        }
      }
    }
    still = i > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 8) return { problem: `held up ${reached.toFixed(0)} m along`, reached, scraped, stopped };
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    scraped,
    stopped,
  };
}

test('the lorry and its trailer, and the off-roader, drive under every open arch of the viaduct, both ways, without touching it', () => {
  const failed = [];
  for (const span of VIADUCT_SPANS.spans.filter(span => span.open)) {
    // Straight across the gorge through the middle of the arch, from well out on one side to well out on the
    // other: the foot of the dam's wall is 30 m up the gorge, and the lorry starts with its trailer clear of it.
    const line = [-18, 0, 18].map(c => {
      const p = onViaduct(span.middle, c);
      return [p.x, p.z];
    });
    for (const [way, path] of [
      ['one way', createPath(line)],
      ['the other', createPath([...line].reverse())],
    ]) {
      for (const name of ['lorry', 'offroader']) {
        const result = driveAlong(path, name);
        if (result.problem || result.scraped > 0.4) {
          failed.push(
            `${name} through arch ${span.i} ${way}: ${result.problem ?? `the trailer went ${result.scraped.toFixed(1)} m into something`}`,
          );
        }
      }
    }
  }
  assert.deepEqual(failed, []);
});

test('nothing solid of the line stands within 3 m of a track or 4.5 m of a road, but the barriers when they are shut', () => {
  const tracks = Object.values(FOOTHILLS.tracks);
  const roads = [FOOTHILLS.road, FOOTHILLS.street, FOOTHILLS.loop];
  const mine = Object.entries(landmarks.places).filter(
    ([name]) => name.startsWith('foot') && !name.startsWith('footrails') && !name.startsWith('footcrossing'),
  );
  const crossingPosts = Object.entries(landmarks.places).filter(([name]) => name.startsWith('footcrossing'));
  assert.ok(mine.length > 10);
  const points = obstacle => {
    if (obstacle.ax !== undefined)
      return [
        [obstacle.ax, obstacle.az],
        [obstacle.bx, obstacle.bz],
      ];
    if (obstacle.halfX === undefined) return [[obstacle.x, obstacle.z]];
    const [cos, sin] = [Math.cos(obstacle.rotation), Math.sin(obstacle.rotation)];
    const out = [];
    for (const sx of [-1, 0, 1]) {
      for (const sz of [-1, 0, 1]) {
        const [lx, lz] = [sx * obstacle.halfX, sz * obstacle.halfZ];
        out.push([obstacle.x + lx * cos + lz * sin, obstacle.z - lx * sin + lz * cos]);
      }
    }
    return out;
  };
  for (const [name, place] of [...mine, ...crossingPosts]) {
    for (const obstacle of place.group.userData.obstacles) {
      for (const [x, z] of points(obstacle)) {
        const radius = obstacle.radius ?? 0;
        for (const track of tracks) {
          if (track.isNear(x, z, 3 + radius + 1))
            assert.ok(
              track.nearest(x, z).distance - radius >= 3,
              `${name} at ${x.toFixed(0)}, ${z.toFixed(0)} is on a track`,
            );
        }
        for (const road of roads) {
          if (road.isNear(x, z, 4.5 + radius + 1)) {
            assert.ok(
              road.nearest(x, z).distance - radius >= 4.3,
              `${name} at ${x.toFixed(0)}, ${z.toFixed(0)} is on a road`,
            );
          }
        }
      }
    }
  }
  assert.ok(GRAVEL_HALF_WIDTH < 4.5);
});

test('the viaduct has room under it for a car and a lorry where the ground allows, and is shut where it does not', () => {
  const open = VIADUCT_SPANS.spans.filter(span => span.open);
  const shut = VIADUCT_SPANS.spans.filter(span => !span.open);
  assert.ok(open.length >= 5, `${open.length} open spans`);
  assert.deepEqual(
    shut.map(span => span.i),
    [0, VIADUCT_SPANS.count - 1],
    'only the two end spans, in the banks, are shut',
  );
  for (const span of open) {
    assert.ok(span.u1 - span.u0 > 12, `span ${span.i} is ${(span.u1 - span.u0).toFixed(1)} m wide`);
    assert.ok(
      span.spring + span.radius - span.high >= 4.5,
      `span ${span.i} has ${(span.spring + span.radius - span.high).toFixed(1)} m under its crown`,
    );
  }
  // The stream runs under an open span, not a pier.
  const middle = onViaduct(72);
  const under = VIADUCT_SPANS.spans.find(span => span.u0 < 72 && span.u1 > 72);
  assert.ok(under?.open, 'the stream runs under an open arch');
  assert.ok(terrainHeight(middle.x, middle.z) < 57);
  // Its footings are down on the ground, and its deck is level with the bed the ballast lies on.
  for (let u = 0; u <= viaduct.to - viaduct.from; u += 5) {
    const p = onViaduct(u);
    assert.ok(Math.abs(viaductHeight(p.x, p.z) - footRailLevel(viaduct.from + u)) < 0.05);
  }
  assert.ok(tunnels.length === 2);
});
