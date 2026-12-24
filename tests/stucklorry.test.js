import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CAR, createCarState, stepDriving } from '../src/core/driving.js';
import { handlingOf } from '../src/core/handling.js';
import {
  LORRY,
  LORRY_REACH,
  RETURN,
  createStuckLorry,
  driftDepth,
  eyeOf,
  lorryCircles,
  poseOn,
  stepStuckLorry,
  strengthOf,
  towEye,
  wayOut,
} from '../src/core/stucklorry.js';
import { LANE as PLOUGH_LANE, buildSnowPlough } from '../src/world/landmarks/plough.js';
import { OUTER_ROAD, SNOW_PLOUGH, STUCK_LORRIES, winterness } from '../src/world/layout.js';
import { headingOf } from '../src/world/path.js';
import { rescueTakes } from '../src/world/rescuespots.js';
import { createStuckLorries } from '../src/world/stucklorry.js';
import { waterDepth } from '../src/world/terrain.js';
import { OUTER, createTraffic } from '../src/vehicles/traffic.js';
import { flatWorld, steerTowards } from './helpers.js';

const SPOT = STUCK_LORRIES[0];
const ROAD = SPOT.path;
const GARAGE = [
  'offroader',
  'pickup',
  'van',
  'saloon',
  'tractor',
  'lorry',
  'flatbed',
  'expedition',
  'hyundai',
  'mercedes',
  'miata',
  'formula',
  'gt',
  'classic',
  'dunebuggy',
];
/** The traffic's lanes and the verge it pulls over onto, from the middle of the road, and how wide its cars are. */
const LANE = 2.3;
const VERGE = 4.2;
const TRAVELLER = 1.15;
const STEP = 1 / 60;

/** A lorry stuck at the winter spot, as the game has it, its driver standing by the cab. */
function stuck() {
  const driver = { x: SPOT.x + 3, z: SPOT.z, heading: 0 };
  return createStuckLorry({
    spot: SPOT,
    path: ROAD,
    driver,
    aside: () => ({ x: SPOT.x + 4, z: SPOT.z - 4 }),
    route: () => ROAD,
  });
}

/** The car as circles, for telling whether it is inside anything. */
function carCircles(car) {
  const f = { x: -Math.sin(car.heading), z: -Math.cos(car.heading) };
  return [-1.4, 0, 1.4].map(along => ({ x: car.x + f.x * along, z: car.z + f.z * along, radius: 0.95 }));
}

const overlap = (a, b) => a.some(p => b.some(q => Math.hypot(p.x - q.x, p.z - q.z) < p.radius + q.radius - 0.05));

/**
 * Drives a car of the garage's `vehicle` on cruise along the outer road past the stuck lorry,
 * going `dir` along the road and keeping `side` metres to the right of the middle, from `before`
 * metres before the lorry's tow eye. The rope is put on by itself, as the game does, and while it is
 * tight the car is held to the speed it says. Notes how it goes, for `seconds` at most or until the
 * lorry has been pulled out and the car has driven on a little.
 */
function pullPast(vehicle, dir, side, { before = 12, seconds = 70, busy = false, lorry = stuck() } = {}) {
  const back = eyeOf(SPOT.x, SPOT.z, SPOT.heading);
  const eye = ROAD.nearest(back.x, back.z);
  const start = ROAD.offset(eye.s - dir * before, side);
  const car = createCarState({ x: start.x, z: start.z, heading: headingOf(start.dx * dir, start.dz * dir) });
  car.handling = handlingOf(vehicle);
  Object.assign(car, {
    speed: CAR.cruiseSpeed,
    vx: start.dx * dir * CAR.cruiseSpeed,
    vz: start.dz * dir * CAR.cruiseSpeed,
  });
  const world = flatWorld();
  const held = {};
  const seen = {
    hooked: null,
    out: null,
    events: [],
    offRoad: 0,
    inside: false,
    backwards: false,
    still: 0,
    longestStill: 0,
    slip: 0,
    closest: Infinity,
  };
  for (let step = 0; step < seconds / STEP; step++) {
    const t = step * STEP;
    const near = ROAD.nearest(car.x, car.z);
    const aim = ROAD.offset(near.s + dir * 7, side);
    const desired = Math.atan2(-(aim.x - car.x), -(aim.z - car.z));
    world.dynamic = lorryCircles(lorry.x, lorry.z, lorry.heading);
    stepDriving(car, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    const f = { x: -Math.sin(car.heading), z: -Math.cos(car.heading) };
    const hook = { x: car.x - f.x * 2.1, z: car.z - f.z * 2.1 };
    stepStuckLorry(lorry, car, hook, STEP, { handling: car.handling, busy });
    if (lorry.cap !== null && Math.abs(car.speed) > lorry.cap) {
      const k = lorry.cap / Math.abs(car.speed);
      car.speed *= k;
      car.vx *= k;
      car.vz *= k;
    }
    for (const event of lorry.events) seen.events.push([event, t]);
    if (lorry.phase === 'hooked' && seen.hooked === null) seen.hooked = t;
    if (lorry.phase === 'out' && seen.out === null) seen.out = t;
    seen.offRoad = Math.max(seen.offRoad, ROAD.nearest(car.x, car.z).distance);
    const body = lorryCircles(lorry.x, lorry.z, lorry.heading);
    if (overlap(carCircles(car), body) || car.impact > 0) seen.inside = true;
    for (const c of body) {
      for (const own of carCircles(car))
        seen.closest = Math.min(seen.closest, Math.hypot(c.x - own.x, c.z - own.z) - 2.25);
    }
    if (car.speed < -0.05) seen.backwards = true;
    seen.still = t > 1 && Math.abs(car.speed) < 0.3 ? seen.still + STEP : 0;
    seen.longestStill = Math.max(seen.longestStill, seen.still);
    seen.slip = Math.max(seen.slip, lorry.slip);
    if (seen.out !== null && t > seen.out + 2) break;
  }
  return { ...seen, lorry, car };
}

// --- Where it is ------------------------------------------------------------------------------

test('the lorry is stuck nose first in deep snow beside the outer road in the winter, its back towards the road', () => {
  assert.equal(SPOT.id, 'winter');
  assert.equal(SPOT.path, OUTER_ROAD);
  assert.ok(winterness(SPOT.x, SPOT.z) > 0.9, 'in the snow');
  for (const spot of STUCK_LORRIES) {
    const road = spot.path;
    assert.equal(waterDepth(spot.x, spot.z), 0, spot.id);
    const eye = eyeOf(spot.x, spot.z, spot.heading);
    const back = road.nearest(eye.x, eye.z);
    const middle = road.nearest(spot.x, spot.z);
    assert.ok(
      back.distance > 7.5 && back.distance < 9.5,
      `${spot.id}: its back ${back.distance.toFixed(1)} m from the road`,
    );
    assert.ok(middle.distance > back.distance + 3, `${spot.id}: nose away from the road`);
    assert.ok(road.apart(back.s, spot.s) < 3, `${spot.id}: its back by its place along the road`);
    for (const c of lorryCircles(spot.x, spot.z, spot.heading)) {
      assert.ok(
        road.nearest(c.x, c.z).distance - c.radius > 4.5,
        `${spot.id}: more than 4.5 m from the middle of the road`,
      );
    }
    // The ground is kept clear round it, its drift and its driver, and on the ways it comes out,
    // which end with it out on the road.
    for (const sign of [1, -1]) {
      const way = wayOut(spot, road, sign);
      for (const p of [0, 0.5, 1]) {
        const pose = poseOn(way, p);
        assert.ok(rescueTakes(pose.x, pose.z), `${spot.id} ${sign} ${p}`);
      }
      const out = poseOn(way, 1);
      assert.ok(road.nearest(out.x, out.z).distance < 3.5, `${spot.id} ${sign}: out on the road`);
    }
  }
});

test("nothing of the lorry stands within the traffic's lanes, the verge it pulls over onto or the plough's reach", () => {
  for (const c of lorryCircles(SPOT.x, SPOT.z, SPOT.heading)) {
    const edge = ROAD.nearest(c.x, c.z).distance - c.radius;
    assert.ok(edge > 4.5, `more than 4.5 m from the middle of the road: ${edge.toFixed(2)}`);
    assert.ok(edge > VERGE + TRAVELLER + 1.5, `clear of the verge: ${edge.toFixed(2)}`);
    assert.ok(edge > LANE + TRAVELLER + 3, `clear of the lanes: ${edge.toFixed(2)}`);
    assert.ok(edge > PLOUGH_LANE + 2.5, `clear of the plough's blade and the snow it rolls aside: ${edge.toFixed(2)}`);
  }
  assert.ok(
    SPOT.s > SNOW_PLOUGH.from + 60 && SPOT.s < SNOW_PLOUGH.to - 60,
    "on the plough's round, well inside its ends",
  );
});

test('the snow plough goes by on its round, both ways and turning at the ends, without touching the lorry', () => {
  const plough = buildSnowPlough(new THREE.Scene());
  const lorry = lorryCircles(SPOT.x, SPOT.z, SPOT.heading);
  let closest = Infinity;
  const dirs = new Set();
  for (let t = 0; t < 300; t += 1 / 30) {
    plough.update(1 / 30, { player: null, others: [] });
    const state = plough.getState();
    if (ROAD.apart(state.s, SPOT.s) < 30) dirs.add(state.dir);
    for (const c of plough.colliders) {
      for (const own of lorry)
        closest = Math.min(closest, Math.hypot(c.x - own.x, c.z - own.z) - c.radius - own.radius);
    }
  }
  assert.equal(dirs.size, 2, 'it went by both ways');
  assert.ok(closest > 0.5, `${closest.toFixed(2)} m`);
});

test('the traffic on the outer road goes round and round past the lorry without touching it', () => {
  const traffic = createTraffic(new THREE.Scene(), OUTER);
  const lorry = lorryCircles(SPOT.x, SPOT.z, SPOT.heading);
  // Watched from beside the lorry, so that those going by are in the scene and solid.
  const player = { x: SPOT.x, z: SPOT.z };
  let closest = Infinity;
  let passed = 0;
  let was = traffic.getState().map(t => ROAD.nearest(t.x, t.z).s);
  for (let t = 0; t < 900; t += 1 / 30) {
    traffic.update(1 / 30, { player, blockers: [], night: 0 });
    const now = traffic.getState().map(t => ROAD.nearest(t.x, t.z).s);
    now.forEach((s, i) => {
      if (ROAD.apart(s, SPOT.s) < 20 && ROAD.apart(was[i], SPOT.s) >= 20) passed++;
    });
    was = now;
    for (const c of traffic.colliders) {
      for (const own of lorry)
        closest = Math.min(closest, Math.hypot(c.x - own.x, c.z - own.z) - c.radius - own.radius);
    }
  }
  assert.ok(passed >= 4, `${passed} went by`);
  assert.ok(closest > 1.5, `${closest.toFixed(2)} m`);
});

test('a car going by on cruise on the far side passes without the rope going on and without touching it', () => {
  for (const vehicle of ['offroader', 'miata']) {
    const seen = pullPast(vehicle, 1, LANE, { before: 40, seconds: 12 });
    assert.equal(seen.hooked, null, vehicle);
    assert.ok(!seen.inside && seen.closest > 2, `${vehicle}: ${seen.closest.toFixed(1)} m`);
    // And the other way, in the near lane, while another rope is on the car.
    const busy = pullPast(vehicle, -1, -LANE, { before: 40, seconds: 12, busy: true });
    assert.equal(busy.hooked, null, vehicle);
    assert.ok(!busy.inside && busy.closest > 1, `${vehicle}: ${busy.closest.toFixed(1)} m`);
  }
  assert.ok(LANE + 8.4 > LORRY_REACH + 0.8, "the far lane is out of the rope's reach");
});

// --- The pull ---------------------------------------------------------------------------------

test('every vehicle in the garage pulls it out on cruise, either way along the road, the light ones more slowly', () => {
  const times = {};
  for (const vehicle of GARAGE) {
    // In the near lane, and the other way along the middle of the road.
    for (const [dir, side] of [
      [-1, -LANE],
      [1, -0.3],
    ]) {
      const seen = pullPast(vehicle, dir, side);
      const label = `${vehicle} going ${dir}`;
      assert.ok(seen.hooked !== null && seen.hooked < 4, `${label}: the rope goes on (${seen.hooked})`);
      assert.ok(seen.out !== null, `${label}: it comes out`);
      const light = strengthOf(handlingOf(vehicle)) < 0.7;
      const limit = light ? 42 : 32;
      assert.ok(seen.out < limit, `${label}: out in ${seen.out.toFixed(1)} s`);
      assert.ok(seen.out - seen.hooked > 15, `${label}: a long, heavy pull (${(seen.out - seen.hooked).toFixed(1)} s)`);
      assert.ok(seen.offRoad < 3.6, `${label}: stays on the road (${seen.offRoad.toFixed(1)} m)`);
      assert.ok(!seen.inside, `${label}: never inside the lorry`);
      assert.ok(!seen.backwards, `${label}: never dragged backwards`);
      assert.ok(seen.longestStill < 4, `${label}: never stalls (${seen.longestStill.toFixed(1)} s)`);
      assert.ok(seen.slip > 0.5, `${label}: its wheels spin`);
      // Out, it lies along the road behind the car, on its own side.
      const near = ROAD.nearest(seen.lorry.x, seen.lorry.z);
      assert.ok(near.distance < 3.5 && near.side < 0, `${label}: on the road (${near.side.toFixed(1)})`);
      const ahead =
        (seen.car.x - seen.lorry.x) * near.sample.dx * dir + (seen.car.z - seen.lorry.z) * near.sample.dz * dir;
      assert.ok(ahead > LORRY.half + 6, `${label}: behind the car`);
      assert.deepEqual(
        seen.events.map(([event]) => event).filter(event => event !== 'free'),
        ['hook', 'out', 'toot'],
        label,
      );
      times[vehicle] = Math.max(times[vehicle] ?? 0, seen.out - seen.hooked);
    }
  }
  for (const light of ['miata', 'mercedes']) {
    assert.ok(times[light] > times.offroader + 4, `${light} takes longer`);
  }
  const spin = name => pullPast(name, -1, -LANE).slip;
  assert.ok(spin('miata') > spin('tractor') * 1.4, 'the roadster spins its wheels the more');
});

test('let go part way, the rope comes off and the lorry settles back into the drift', () => {
  const lorry = stuck();
  const seen = pullPast('offroader', -1, -LANE, { seconds: 14, lorry });
  assert.equal(lorry.phase, 'hooked');
  assert.ok(lorry.p > 0.2 && lorry.p < 0.8, `part way (${lorry.p.toFixed(2)})`);
  assert.ok(driftDepth(lorry) < 1);
  // The car stops: the rope hangs slack, and after a while it comes off.
  const car = { ...seen.car, speed: 0 };
  const f = { x: -Math.sin(car.heading), z: -Math.cos(car.heading) };
  const hook = { x: car.x - f.x * 2.1, z: car.z - f.z * 2.1 };
  let off = null;
  for (let t = 0; t < 30; t += STEP) {
    stepStuckLorry(lorry, car, hook, STEP, { handling: car.handling });
    if (off === null && !lorry.rope.attached) off = t;
  }
  assert.ok(off !== null && off < 12, `the rope comes off (${off})`);
  assert.equal(lorry.phase, 'stuck');
  assert.ok(lorry.p < 0.01, 'back in the drift');
  assert.ok(Math.hypot(lorry.x - SPOT.x, lorry.z - SPOT.z) < 0.2);
  assert.equal(driftDepth(lorry), 1);
  // Driving off while it is on takes the rope off at once.
  const again = stuck();
  const first = pullPast('offroader', -1, -LANE, { seconds: 10, lorry: again });
  assert.equal(again.phase, 'hooked');
  const far = { ...first.car, x: first.car.x + 200 };
  stepStuckLorry(again, far, { x: far.x, z: far.z }, STEP, { handling: far.handling });
  assert.equal(again.phase, 'stuck');
  assert.ok(!again.rope.attached);
});

// --- After --------------------------------------------------------------------------------------

test('out, it toots, its driver climbs in, and it drives off along the road clear of the car and is gone', () => {
  const scene = new THREE.Scene();
  let toots = 0;
  const lorries = createStuckLorries(scene, { onToot: () => toots++ });
  const car = { spec: { brakeLights: { z: 2 } }, trailer: null };
  const back = eyeOf(SPOT.x, SPOT.z, SPOT.heading);
  const eye = ROAD.nearest(back.x, back.z);
  const start = ROAD.offset(eye.s + 12, -LANE);
  const state = createCarState({ x: start.x, z: start.z, heading: headingOf(-start.dx, -start.dz) });
  state.handling = handlingOf('pickup');
  Object.assign(state, { speed: CAR.cruiseSpeed, vx: -start.dx * CAR.cruiseSpeed, vz: -start.dz * CAR.cruiseSpeed });
  const world = flatWorld();
  const held = {};
  const phases = [];
  let cruise = true;
  let closest = Infinity;
  let keptBack = false;
  let watched = false;
  assert.equal(lorries.marks[0].shown, true, 'on the maps while it waits');
  for (let t = 0; t < 150; t += STEP) {
    const near = ROAD.nearest(state.x, state.z);
    const aim = ROAD.offset(near.s - 7, -LANE);
    const desired = Math.atan2(-(aim.x - state.x), -(aim.z - state.z));
    world.dynamic = lorries.colliders;
    stepDriving(state, { cruise, brake: !cruise, steer: steerTowards(state, desired, held) }, STEP, world);
    lorries.update(STEP, state, car, null, { night: 0 });
    const now = lorries.getState()[0];
    if (phases.at(-1) !== now.phase) phases.push(now.phase);
    // Once it is out the car stops to watch it go.
    if (now.phase === 'out') cruise = false;
    if (lorries.roped()) keptBack ||= lorries.keepBack(state) > 20;
    if (now.phase === 'leaving') {
      watched ||= lorries.watch(state) !== null;
      for (const c of lorries.colliders) {
        for (const own of carCircles(state)) closest = Math.min(closest, Math.hypot(c.x - own.x, c.z - own.z) - 2.25);
      }
      // It keeps to its lane, the far side of the road from the car.
      const at = ROAD.nearest(now.x, now.z);
      if (ROAD.apart(at.s, eye.s) > 30) assert.ok(Math.abs(at.side - LANE) < 1, `in its lane (${at.side})`);
    }
    if (now.phase === 'gone') break;
  }
  assert.deepEqual(phases, ['stuck', 'hooked', 'out', 'boarding', 'leaving', 'gone']);
  assert.equal(toots, 1, 'one toot on the air horn');
  assert.ok(keptBack, 'the friends keep well back while it is pulled');
  assert.ok(watched, 'the camera watches it go while the car stands');
  assert.ok(closest > 1.5, `it keeps clear of the car (${closest.toFixed(1)} m)`);
  assert.equal(lorries.marks[0].shown, false, 'off the maps once it is out');
  assert.equal(lorries.colliders.length, 0, 'gone');
});

test('another is stuck there only minutes after it has gone, and only while the player is far off or looking away', () => {
  const lorry = stuck();
  const run = (player, seconds) => {
    for (let t = 0; t < seconds; t += 0.1) stepStuckLorry(lorry, { ...player, speed: 0 }, player, 0.1, {});
  };
  const gone = () => Object.assign(lorry, { phase: 'gone', away: 0, x: 0, z: 0 });
  // Close by, it never comes back.
  gone();
  run({ x: SPOT.x + 40, z: SPOT.z, heading: 0 }, RETURN + 60);
  assert.equal(lorry.phase, 'gone');
  // Far off but looking straight at the spot, it waits.
  const looking = (distance, turn = 0) => {
    const along = ROAD.at(SPOT.s);
    const x = SPOT.x - along.dx * distance;
    const z = SPOT.z - along.dz * distance;
    return { x, z, heading: headingOf(along.dx, along.dz) + turn };
  };
  gone();
  run(looking(300), RETURN + 60);
  assert.equal(lorry.phase, 'gone');
  // Far off and facing away: back once the minutes are up, and not before.
  gone();
  run(looking(300, Math.PI), RETURN - 10);
  assert.equal(lorry.phase, 'gone');
  run(looking(300, Math.PI), 20);
  assert.equal(lorry.phase, 'stuck');
  assert.ok(Math.hypot(lorry.x - SPOT.x, lorry.z - SPOT.z) < 0.01);
  assert.equal(driftDepth(lorry), 1);
  const eye = towEye(lorry);
  assert.ok(ROAD.nearest(eye.x, eye.z).distance > 7.8);
  // A long way off, it comes back wherever the player is looking.
  gone();
  run(looking(450), RETURN + 1);
  assert.equal(lorry.phase, 'stuck');
});
