import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { BRIDGE, OUTER_ROAD, RING_ROAD, ROAD } from '../src/world/layout.js';
import { buildScenery, trailPostSpots } from '../src/world/scenery.js';
import { waterDepth } from '../src/world/terrain.js';
import { OUTER, RING, VALLEY, ambulance, createTraffic, LANE } from '../src/vehicles/traffic.js';

/** Runs the traffic with the player parked at `player`, recording what happens. */
function watch(traffic, player, seconds) {
  const seen = { closest: Infinity, pulledOver: false, gone: false };
  for (let t = 0; t < seconds && !seen.gone; t += 1 / 30) {
    traffic.update(1 / 30, { player, night: 0 });
    const emergency = traffic.emergency();
    if (!emergency) {
      seen.gone = true;
      break;
    }
    seen.closest = Math.min(seen.closest, Math.hypot(emergency.x - player.x, emergency.z - player.z));
    if (traffic.getState().some(traveller => traveller.pulledOver)) seen.pulledOver = true;
  }
  return seen;
}

test('an emergency vehicle comes past the player, the others pull over, and then it goes on its way', () => {
  const traffic = createTraffic(new THREE.Scene());
  // Parked on the verge, out of everyone's way.
  const player = ROAD.offset(ROAD.length * 0.55, 8);
  assert.equal(traffic.callOut(player), true);
  const start = traffic.emergency();
  assert.ok(Math.hypot(start.x - player.x, start.z - player.z) > 120, 'it starts out of sight');
  const seen = watch(traffic, player, 180);
  assert.ok(seen.closest < 14, `it drove past (closest ${seen.closest.toFixed(0)} m)`);
  assert.ok(seen.pulledOver, 'other travellers pulled over');
  assert.ok(seen.gone, 'and it left again');
});

test('an emergency vehicle goes round a car stopped in its lane', () => {
  const traffic = createTraffic(new THREE.Scene());
  const s = ROAD.length * 0.55;
  traffic.callOut(ROAD.offset(s, 0));
  // Wherever it was sent from, stand in the lane it drives in.
  const { x, z } = traffic.emergency();
  const direction = ROAD.wrap(ROAD.nearest(x, z).s - s) > ROAD.length / 2 ? 1 : -1;
  const player = ROAD.offset(s, direction * LANE);
  const seen = watch(traffic, player, 180);
  assert.ok(seen.closest < 9 && seen.gone, `it got past (closest ${seen.closest.toFixed(0)} m)`);
});

test('police cars and the army off-roader come along the upland ring too', () => {
  const traffic = createTraffic(new THREE.Scene(), RING);
  const player = RING_ROAD.offset(RING_ROAD.length * 0.3, 8);
  assert.equal(traffic.callOut(player), true);
  assert.equal(traffic.emergency().kind, 'police');
  assert.ok(watch(traffic, player, 180).gone, 'the police car came past and went on its way');
  assert.equal(traffic.callOut(player), true);
  assert.equal(traffic.visitor().kind, 'army');
  assert.equal(traffic.emergency(), null, 'the army has no blue lights, so nobody pulls over');
});

/** Everything solid in the world, built once for the tests that need it. */
let solids = null;
function solidIndex() {
  if (solids) return solids;
  const scene = new THREE.Scene();
  const obstacles = [...buildScenery(scene).obstacles];
  buildLandmarks(scene, obstacles);
  solids = createObstacleIndex(obstacles);
  return solids;
}

/** The corners of a body facing `heading` round (x, z), `ahead` metres before it and `behind` after it, `half` either side. */
function corners(x, z, heading, ahead, behind, half) {
  const [fx, fz] = [-Math.sin(heading), -Math.cos(heading)];
  return [
    [ahead, half],
    [ahead, -half],
    [-behind, -half],
    [-behind, half],
  ].map(([a, b]) => [x + fx * a - fz * b, z + fz * a + fx * b]);
}

function segmentDistance([px, pz], [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az];
  const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - u * dx, pz - az - u * dz);
}

/** How far apart two four-sided bodies are, or 0 where they overlap. */
function apart(a, b) {
  const separated = [a, b].some(shape =>
    shape.some(([ax, az], i) => {
      const [bx, bz] = shape[(i + 1) % 4];
      const [nx, nz] = [az - bz, bx - ax];
      const pa = a.map(([x, z]) => x * nx + z * nz);
      const pb = b.map(([x, z]) => x * nx + z * nz);
      return Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa);
    }),
  );
  if (!separated) return 0;
  let least = Infinity;
  for (const [p, q] of [
    [a, b],
    [b, a],
  ])
    for (const point of p)
      for (let i = 0; i < 4; i++) least = Math.min(least, segmentDistance(point, q[i], q[(i + 1) % 4]));
  return least;
}

/** The player's car, 4.7 m long and 2.2 m wide, as the traffic sees it. */
const BODY = { radius: 1.1, offsets: [1.25, -1.25], reach: 1.25 };

/**
 * The player's car standing across the middle of `road` at `s`, and an ambulance called out along
 * it on `network`, with nobody else about. `moving(time)` says how fast the car is going (it stays
 * where it is), and `away(time)` whether it has driven off. Records whether and when the ambulance
 * got by, how far its side went past the road's edge and how fast it went out there, how close it
 * came to the car, and whether it put a corner over water off the road or into anything solid.
 */
function across(network, road, s, { seconds = 90, moving = () => 0, away = () => false } = {}) {
  const traffic = createTraffic(new THREE.Scene(), { ...network, travellers: [] });
  traffic.setObstacles(solidIndex(), trailPostSpots());
  const p = road.offset(s, 0);
  const at = { x: p.x, z: p.z, heading: Math.atan2(-p.dx, -p.dz) + Math.PI / 2, body: BODY };
  const player = { ...at, speed: 0 };
  assert.ok(traffic.callOut(player, 'ambulance'), 'it was called out');
  const car = corners(at.x, at.z, at.heading, 2.35, 2.35, 1.1);
  const seen = { by: null, off: 0, fastOff: 0, closest: Infinity, wet: false, solid: false, offWhileMoving: 0 };
  for (let time = 0; time < seconds; time += 1 / 30) {
    Object.assign(player, away(time) ? { x: 1e5, z: 1e5 } : at, { speed: moving(time) });
    traffic.update(1 / 30, { player, night: 0 });
    const e = traffic.emergency();
    if (!e) break;
    const off = Math.abs(e.offset) + e.half - network.edge(e.s);
    seen.off = Math.max(seen.off, off);
    if (off > 0.05) seen.fastOff = Math.max(seen.fastOff, e.speed);
    if (moving(time) > 0) seen.offWhileMoving = Math.max(seen.offWhileMoving, off);
    const body = corners(e.gx, e.gz, e.heading, e.front, e.back, e.half);
    if (!away(time)) seen.closest = Math.min(seen.closest, apart(body, car));
    for (const [x, z] of body) {
      if (waterDepth(x, z) > 0.02 && road.nearest(x, z).distance > network.edge(e.s) + 0.05) seen.wet = true;
      for (const obstacle of solidIndex().near(x, z, 0.1)) if (penetration(x, z, 0.05, obstacle)) seen.solid = true;
    }
    for (const post of trailPostSpots()) {
      const square = corners(post.x, post.z, e.heading, 0.11, 0.11, 0.11);
      if (Math.hypot(post.x - e.gx, post.z - e.gz) < 8 && apart(body, square) === 0) seen.solid = true;
    }
    const ahead = (((((s - e.s) * e.direction) % road.length) + road.length * 1.5) % road.length) - road.length / 2;
    if (ahead < -8) {
      seen.by = time;
      break;
    }
  }
  return seen;
}

/** An ambulance that comes along the outer road, which only the army drives otherwise. */
const OUTER_CALLS = { ...OUTER, visitors: [{ model: ambulance, kind: 'ambulance', cruise: 12, emergency: true }] };

test('with the car standing across the road, an ambulance waits a moment and then goes round it slowly on the verge, clear of the car, the water and everything solid', () => {
  for (const [network, road, s] of [
    [VALLEY, ROAD, 20],
    [VALLEY, ROAD, 168],
    [VALLEY, ROAD, 612],
    [VALLEY, ROAD, 834],
    [RING, RING_ROAD, 970],
    [RING, RING_ROAD, 2500],
    [OUTER_CALLS, OUTER_ROAD, 1286],
    [OUTER_CALLS, OUTER_ROAD, 3607],
  ]) {
    const where = `${road === ROAD ? 'the trail' : road === RING_ROAD ? 'the ring' : 'the outer road'} at ${s}`;
    const seen = across(network, road, s);
    assert.ok(seen.by !== null && seen.by < 60, `on ${where} it got by after ${seen.by?.toFixed(0)} s`);
    assert.ok(seen.off > 0.3, `on ${where} it went ${seen.off.toFixed(2)} m out onto the verge`);
    assert.ok(seen.off < 4, `on ${where} it went ${seen.off.toFixed(2)} m past the road's edge`);
    assert.ok(seen.fastOff < 1.6, `on ${where} it went ${seen.fastOff.toFixed(2)} m/s on the verge`);
    assert.ok(seen.closest >= 0.5, `on ${where} it came within ${seen.closest.toFixed(2)} m of the car`);
    assert.ok(
      !seen.wet && !seen.solid,
      `on ${where} it went into water (${seen.wet}) or something solid (${seen.solid})`,
    );
  }
});

test('on the bridge and between fences, where there is no verge, the ambulance waits behind the car and goes on once the car has gone', () => {
  for (const s of [BRIDGE.s, 649]) {
    const seen = across(VALLEY, ROAD, s, { away: time => time > 50 });
    assert.ok(seen.off < 0.05, `at ${s} it went ${seen.off.toFixed(2)} m past the road's edge`);
    assert.ok(seen.by > 50 && seen.by < 85, `at ${s} it got by after ${seen.by?.toFixed(0)} s`);
    assert.ok(seen.closest >= 0.5, `at ${s} it came within ${seen.closest.toFixed(2)} m of the car`);
  }
});

test('while the car across the road is moving the ambulance waits, and goes round once the car stands', () => {
  const seen = across(VALLEY, ROAD, 168, { moving: time => (time < 45 ? 0.8 : 0) });
  assert.ok(seen.offWhileMoving < 0.05, `it went ${seen.offWhileMoving.toFixed(2)} m out while the car moved`);
  assert.ok(seen.by > 45 && seen.by < 80, `it got by after ${seen.by?.toFixed(0)} s`);
  assert.ok(seen.closest >= 0.5, `it came within ${seen.closest.toFixed(2)} m of the car`);
  assert.ok(!seen.wet && !seen.solid, 'it kept clear of the water and everything solid');
});
