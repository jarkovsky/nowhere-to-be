import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { VEHICLES } from '../src/core/journal.js';
import { samplePlace } from '../src/core/nature.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { createForestCritters } from '../src/world/forestcritters.js';
import { inFarLand } from '../src/world/farlands.js';
import { FOREST_RAILS, forestTakes } from '../src/world/forest.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { CANAL_ROOM, canalLogs } from '../src/world/landmarks/forestcanal.js';
import {
  BRIDGES,
  FOREST,
  GRAVEL_HALF_WIDTH,
  HERDS,
  LOOKOUTS,
  OUTER_ROAD,
  PLACES,
  RIVERS,
  TRACKS,
  VALLEY_RADIUS,
  inForest,
  insideFence,
} from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { FORDS, drivingHeight, isDriveable, terrainHeight, wadingDepth, waterLevel } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const tracks = TRACKS.filter(track => track.laid === 'forest');
/** The road in and every track, by name. */
const ways = [['forest-road', FOREST.road], ...tracks.map(t => [t.id, t.path])];
const RIVER = RIVERS.find(river => river.id === 'forest-river');
const OWN_BRIDGES = BRIDGES.filter(bridge => tracks.some(track => track.path === bridge.path));

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());

/**
 * The nearest point of `path` to (x, z) a little behind or ahead of `from` metres along it, so a
 * way that comes back to where it began, or near it, is followed round rather than jumped along.
 */
function follow(path, x, z, from) {
  const { samples, spacing } = path;
  let best = null;
  const [first, last] = [
    Math.max(0, Math.floor((from - 20) / spacing)),
    Math.min(samples.length - 1, Math.ceil((from + 40) / spacing)),
  ];
  for (let i = first; i <= last; i++) {
    const d = (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2;
    if (!best || d < best.d) best = { d, s: samples[i].s };
  }
  return { s: best.s, distance: Math.sqrt(best.d) };
}

const model = createCar();
/**
 * Drives a vehicle from the garage along `path` at cruise with the game's own step, in the world
 * as it is. A careless driver aims `bias` metres to one side, and swings `zigzag` metres either
 * way. The lorry pulls its trailer, which swings clear of what it would go into as it does in the
 * game. Reports how far it got, the longest it stood still, the slowest it went once under way
 * and how far the trailer went into anything; `watch(state, s)` sees it every step.
 */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0, seconds = 900, watch } = {}) {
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
  const length = path.length - 5;
  let [reached, still, stopped, scraped] = [2, 0, 0, 0];
  let along = 2;
  for (let i = 0; i < 60 * seconds && reached < length; i++) {
    const near = follow(path, car.x, car.z, along);
    along = near.s;
    if (near.distance > 7) return { problem: `left the way ${reached.toFixed(0)} m along`, reached, stopped, scraped };
    reached = Math.max(reached, near.s);
    const aim = bias + zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6));
    const ahead = path.offset(near.s + 7, aim);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    watch?.(car, near.s);
    if (trailer) {
      const [, , behind] = hitched.hitch;
      const hitch = { x: car.x + Math.sin(car.heading) * behind, z: car.z + Math.cos(car.heading) * behind };
      stepTrailer(trailer, hitch, car.heading, hitched.axle);
      swingClear(trailer, car.heading, solid, car.y, car.handling.climb);
      // It is set down straight behind the lorry, out over the road the way leaves, among whatever stands beside that:
      // only once it has come onto the way itself does it count what it touches.
      const drawnOut = reached > 2 + behind + 9;
      for (const along of drawnOut ? [2.6, 4.25, 5.9, 7.55] : []) {
        const [x, z] = [trailer.x + Math.sin(trailer.heading) * along, trailer.z + Math.cos(trailer.heading) * along];
        for (const obstacle of solid.near(x, z, 3.5, car.y)) {
          if (obstacle.climb !== undefined && obstacle.climb <= car.handling.climb) continue;
          scraped = Math.max(scraped, penetration(x, z, 1.25, obstacle)?.depth ?? 0);
        }
      }
    }
    still = i > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 8) return { problem: `held up ${reached.toFixed(0)} m along`, reached, stopped, scraped };
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    stopped,
    scraped,
  };
}

test('the forest lies west of the valley, its road leaving the outer road due west, and its fence is closed but for the road', () => {
  assert.ok(
    FOREST.x + FOREST.half[0] < -960 && FOREST.x - FOREST.half[0] > -1480,
    'on the fine grid, west of the valley',
  );
  const start = FOREST.road.at(0);
  assert.ok(OUTER_ROAD.nearest(start.x, start.z).distance < 1, 'its road leaves the outer road');
  const bearing = ((Math.atan2(start.z, start.x) * 180) / Math.PI + 360) % 360;
  assert.ok(bearing > 165 && bearing < 195, `its road leaves the outer road at ${bearing.toFixed(0)}°`);
  for (const [name, path] of ways) {
    for (const p of path.samples) assert.ok(insideFence(p.x, p.z, 8), `${name} at ${p.s.toFixed(0)} m`);
  }
  // All the way round its fence, a little out, nothing can be driven on, but where it meets the valley
  // and where the road to a far land goes on out.
  const round = FOREST.fenceLength(3);
  let closed = 0;
  let leads = 0;
  for (let d = 0; d < round; d += 2) {
    const { x, z } = FOREST.fenceAt(d / round, 3);
    if (Math.hypot(x, z) < VALLEY_RADIUS + 2) continue;
    if (inFarLand(x, z)) {
      leads++;
      continue;
    }
    assert.equal(isDriveable(x, z), false, `out past the fence at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    closed++;
  }
  assert.ok(closed > (round / 2) * 0.8, 'the fence goes almost all the way round');
  assert.ok(leads < 16, `the road to the far land takes ${leads} points`);
  for (const id of ['forest', 'forest-gorge', 'forest-lake', 'forest-canal', 'forest-bog', 'forest-tower']) {
    const place = PLACES.find(p => p.id === id);
    assert.ok(place && inForest(place.x, place.z, 5), id);
  }
  assert.ok(LOOKOUTS.some(lookout => lookout.id === 'forest-lake'));
});

test('its tracks join up: every end of one meets another, or the yard, or the turning place by the pool', () => {
  const yard = FOREST.lodge;
  for (const [name, path] of ways) {
    for (const end of [0, path.length]) {
      const p = path.at(end);
      const meets =
        Math.hypot(p.x - yard.x, p.z - yard.z) < yard.radius + 1 ||
        Math.hypot(p.x - FOREST.turning.x, p.z - FOREST.turning.z) < 1 ||
        OUTER_ROAD.nearest(p.x, p.z).distance < 1 ||
        ways.some(([other, way]) => other !== name && way.nearest(p.x, p.z).distance < 1);
      assert.ok(meets, `${name} ends on its own at ${end.toFixed(0)} m`);
    }
  }
  const trail = FOREST.tracks.trail.length;
  assert.ok(trail >= 1500 && trail <= 2500, `the hard trail is ${trail.toFixed(0)} m round`);
});

test('its roads and tracks climb gently and lie level from side to side, the hard trail a little steeper', () => {
  for (const [name, path] of ways) {
    const steepest = name === 'forest-trail' ? 0.27 : 0.2;
    for (let s = 3; s < path.length - 9; s += 1) {
      const [a, b] = [path.at(s), path.at(s + 6)];
      const grade = Math.abs(drivingHeight(b.x, b.z) - drivingHeight(a.x, a.z)) / 6;
      assert.ok(grade < steepest, `${name} climbs ${grade.toFixed(2)} at ${s} m`);
      const lean =
        Math.abs(
          drivingHeight(a.x - a.dz * 1.2, a.z + a.dx * 1.2) - drivingHeight(a.x + a.dz * 1.2, a.z - a.dx * 1.2),
        ) / 2.4;
      assert.ok(lean < 0.2, `${name} leans ${lean.toFixed(2)} at ${s} m`);
    }
  }
});

test('nothing solid stands within 3 m of a track or 4.5 m of the road', () => {
  for (const [name, path] of ways) {
    const road = name === 'forest-road';
    const half = road ? GRAVEL_HALF_WIDTH + 1.5 : 3;
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      const level = drivingHeight(p.x, p.z);
      const byBridge = OWN_BRIDGES.some(bridge => Math.hypot(p.x - bridge.x, p.z - bridge.z) < bridge.length / 2 + 7);
      for (const obstacle of solid.near(p.x, p.z, half + 2)) {
        if (obstacle.base !== undefined && level + 1 <= obstacle.base) continue;
        if (obstacle.top !== undefined && level >= obstacle.top) continue;
        if (obstacle.climb) continue;
        if (byBridge && obstacle.ax !== undefined) continue;
        assert.equal(penetration(p.x, p.z, road ? 4.5 : half, obstacle), null, `${name}: blocked ${s} m along`);
      }
    }
  }
});

test("the river's fords are shallow but for the last down the gorge, which is as deep as any ford may be", () => {
  const own = FORDS.filter(ford => ford.river === RIVER);
  assert.ok(
    own.filter(ford => ford.path === FOREST.tracks.gorge && ford.river === RIVER).length >= 3,
    'three fords down the gorge',
  );
  const near = ford => Math.hypot(ford.x - FOREST.deepFord.x, ford.z - FOREST.deepFord.z) < 20;
  const deep = own.find(near);
  assert.ok(deep, 'the deep ford');
  const deepest = wadingDepth(deep.x, deep.z);
  assert.ok(deepest > 0.26 && deepest < 0.31, `${deepest.toFixed(2)} m deep at the deep ford`);
  for (const ford of own.filter(ford => !near(ford))) {
    const depth = wadingDepth(ford.x, ford.z);
    assert.ok(
      depth < deepest - 0.08,
      `${depth.toFixed(2)} m deep at the ford at (${ford.x.toFixed(0)}, ${ford.z.toFixed(0)})`,
    );
  }
  // The off-roader goes on through it at a cruise, as through any ford.
  const { s } = FOREST.tracks.gorge.nearest(deep.x, deep.z);
  let slowest = Infinity;
  const result = drive(FOREST.tracks.gorge, {
    watch: (car, at) => {
      if (Math.abs(at - s) < 3) slowest = Math.min(slowest, Math.abs(car.speed));
    },
  });
  assert.ok(!result.problem, result.problem);
  assert.ok(slowest > 4.8, `through the deep ford at ${slowest.toFixed(1)} m/s`);
});

test('the off-roader drives the road and every track both ways, the hard trail too, even steered carelessly', () => {
  for (const [name, path] of ways) {
    for (const [way, route] of [
      ['out', path],
      ['back', back(path)],
    ]) {
      const careless = name === 'forest-road' ? [{ bias: way === 'out' ? 2 : -2 }, { zigzag: 2 }] : [{ zigzag: 1 }];
      for (const options of careless) {
        const run = drive(route, options);
        const label = `${name} ${way} ${JSON.stringify(options)}`;
        assert.equal(run.problem, null, `${label}: ${run.problem}`);
        assert.ok(run.stopped < 1.5, `${label}: stood still for ${run.stopped.toFixed(1)} s`);
      }
    }
  }
});

test('every vehicle drives the road in and round the easy track', () => {
  for (const name of VEHICLES) {
    for (const [label, route] of [
      ['in', FOREST.road],
      ['out', back(FOREST.road)],
      ['round', FOREST.loop],
    ]) {
      const run = drive(route, { name, zigzag: 0.6 });
      assert.equal(run.problem, null, `${name} ${label}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `${name} ${label}: stood still for ${run.stopped.toFixed(1)} s`);
    }
  }
});

test('the lorry pulls its trailer along the road in and out again', () => {
  for (const route of [FOREST.road, back(FOREST.road)]) {
    const run = drive(route, { name: 'lorry', seconds: 600 });
    assert.equal(run.problem, null, run.problem);
    assert.ok(run.scraped < 0.3, `the trailer goes ${run.scraped.toFixed(2)} m into something`);
  }
});

test('wherever the ground beside a way falls away more steeply than a car can climb back, a rail stands in the way', () => {
  assert.ok(FOREST_RAILS.length >= 2, `${FOREST_RAILS.length} rails`);
  for (const line of FOREST_RAILS) {
    for (let k = 1; k < line.length; k++) {
      assert.ok(Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z) < 3.2, 'posts close together');
    }
  }
  const ground = (x, z) => Math.max(terrainHeight(x, z), waterLevel(x, z) - 0.6);
  for (const [name, path] of ways) {
    for (let s = 2; s < path.length - 2; s += 2) {
      const p = path.at(s);
      if (OWN_BRIDGES.some(bridge => Math.hypot(p.x - bridge.x, p.z - bridge.z) < bridge.length / 2 + 6)) continue;
      for (const side of [-1, 1]) {
        const at = out => {
          const q = path.offset(s, side * out);
          return ground(q.x, q.z);
        };
        let slope = 0;
        for (let out = 3; out <= 12; out += 1) slope = Math.max(slope, (at(out) - at(out + 3)) / 3);
        const fall = at(3) - Math.min(at(6), at(9), at(12), at(15));
        if (slope < 0.75 || fall < 3.5) continue;
        // Something solid between the way's edge and the top of the bank: a rail, or the canal's wall.
        let guarded = false;
        for (let out = 3; out <= 6.5 && !guarded; out += 0.25) {
          const q = path.offset(s, side * out);
          guarded = [...solid.near(q.x, q.z, 1)].some(o => !o.climb && penetration(q.x, q.z, 0.15, o));
        }
        assert.ok(guarded, `${name} falls ${fall.toFixed(1)} m away on its ${side > 0 ? 'right' : 'left'} at ${s} m`);
      }
    }
  }
});

test('under the wall of the corrie a ledge runs along the lake, and no car on it is caught between the wall and the water', () => {
  const { lake } = FOREST;
  const ashore = (dx, dz, out) => {
    let r = lake.radius * 0.6;
    while (FOREST.lakeOut(lake.x + dx * r, lake.z + dz * r) < out) r += 0.25;
    return [lake.x + dx * r, lake.z + dz * r];
  };
  // Where the glitch hunt found the six-wheeler, and along the shore under the steepest of the wall.
  const spots = [[-1389.1, -536.7]];
  for (let k = 0; k < 24; k++) {
    const [dx, dz] = [Math.cos((k * Math.PI) / 12), Math.sin((k * Math.PI) / 12)];
    if (-(dx * 0.7 + dz * 0.72) < 0.8) continue;
    const [x, z] = ashore(dx, dz, 2);
    const [fx, fz] = ashore(dx, dz, 6);
    assert.ok(
      Math.abs(terrainHeight(fx, fz) - terrainHeight(x, z)) < 2.5,
      `the ledge is gentle at (${x.toFixed(0)}, ${z.toFixed(0)})`,
    );
    spots.push([x, z]);
  }
  const escapes = [{ forward: true }, { backward: true }, { forward: true, steer: 1 }, { backward: true, steer: -1 }];
  let stood = 0;
  for (const name of ['sixwheeler', 'flatbed', 'offroader']) {
    model.customize('orange', [], name);
    for (const [x, z] of spots) {
      if (!isDriveable(x, z)) continue;
      for (let k = 0; k < 8; k++) {
        const spawn = { x, z, heading: (k * Math.PI) / 4 };
        stood++;
        const away = escapes.some(input => {
          const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
          const ride = fitRide(createRide(spawn), name, wheels, { ...model.size });
          const world = createDrivingWorld(ride.state, { obstacles: solid, cropAt: landmarks.cropAt });
          ride.state.y = drivingHeight(x, z);
          stepRide(ride, {}, STEP, world, { held: true });
          for (let i = 0; i < 300; i++) stepRide(ride, input, STEP, world);
          return Math.hypot(ride.state.x - x, ride.state.z - z) > 1.5;
        });
        assert.ok(away, `${name} at (${x.toFixed(1)}, ${z.toFixed(1)}) facing ${k}: stuck`);
      }
    }
  }
  assert.ok(stood > 20, `${stood} places to stand`);
});

test('the canal runs 3 m wide and a metre deep along the hillside, falling gently, and its logs stay in it', () => {
  const { canal, pool } = FOREST;
  assert.equal(canal.halfWidth * 2, 3);
  assert.equal(canal.depth, 1);
  assert.ok(canal.path.length >= 500, `${canal.path.length.toFixed(0)} m long`);
  assert.ok(canal.top > canal.bottom && (canal.top - canal.bottom) / canal.path.length < 0.004, 'a gentle fall');
  assert.ok(canal.tunnel.to - canal.tunnel.from > 20, 'a tunnel through the spur');
  // Its walls are solid on both sides, outside the tunnel and the pool.
  for (let s = 20; s < canal.path.length - 20; s += 10) {
    if (s > canal.tunnel.from - 12 && s < canal.tunnel.to + 12) continue;
    for (const side of [-1, 1]) {
      const p = canal.path.offset(s, side * 1.8);
      if (FOREST.poolOut(p.x, p.z) < 1) continue;
      const blocked = [...solid.near(p.x, p.z, 1)].some(o => penetration(p.x, p.z, 0.2, o));
      assert.ok(blocked, `the canal's wall at ${s} m, on its ${side > 0 ? 'right' : 'left'}`);
    }
  }
  // The towpath runs beside it, never more than 15 m from it but over the spur.
  const towpath = FOREST.tracks.towpath;
  for (let s = 80; s < canal.path.length - 30; s += 10) {
    const p = canal.path.at(s);
    assert.ok(towpath.nearest(p.x, p.z).distance < 16, `the towpath by the canal at ${s} m`);
  }
  // Each log afloat lies wholly in the water: in the canal, between its walls, or in the pool.
  for (let time = 0; time < 4000; time += 7) {
    for (const log of canalLogs(time)) {
      if (!log.shown) continue;
      for (const end of [-1, 1]) {
        const x = log.x + Math.cos(log.yaw) * end * (log.length / 2);
        const z = log.z - Math.sin(log.yaw) * end * (log.length / 2);
        const { s, distance } = canal.path.nearest(x, z);
        const inCanal = distance < CANAL_ROOM - log.radius && s < canal.path.length;
        const inPool = FOREST.poolOut(x, z) < -log.radius;
        const underCover =
          (s < 4.4 && distance < CANAL_ROOM) || Math.hypot(x - pool.x, z - pool.z - pool.along - 3) < 3.5;
        assert.ok(
          inCanal || inPool || underCover,
          `a log out of the water at ${time} s, (${x.toFixed(1)}, ${z.toFixed(1)})`,
        );
      }
    }
  }
});

test('the animals keep inside the fence and off the ways, and move off before a car could reach them', () => {
  const nearestWay = (x, z) => Math.min(...ways.map(([, path]) => path.nearest(x, z).distance));
  for (const herd of HERDS.filter(h => inForest(h.x, h.z))) {
    assert.ok(inForest(herd.x, herd.z, herd.radius + 5), `the ${herd.kind} inside the fence`);
    assert.ok(nearestWay(herd.x, herd.z) > herd.radius + 4, `the ${herd.kind} off the ways`);
  }
  const { lynx, capercaillie, snags, owl, boar } = FOREST.wild;
  for (const spot of [lynx, capercaillie, ...snags, owl, boar]) {
    assert.ok(inForest(spot.x, spot.z, 10), 'inside the fence');
    const d = nearestWay(spot.x, spot.z);
    assert.ok(d > 6 && d < 30, `${d.toFixed(0)} m from a way`);
  }
  // Driven past them along their tracks, each moves off, and none comes on to a way or out of the land.
  const critters = createForestCritters(new THREE.Scene());
  const moved = { lynx: false, capercaillie: false, stork: false };
  for (const [path, s0, s1] of [
    [FOREST.tracks.gorge, 0, FOREST.tracks.gorge.length],
    [FOREST.loop, 700, 900],
  ]) {
    for (let s = s0; s < s1; s += 0.1) {
      const p = path.at(s);
      critters.update(1 / 60, { x: p.x, z: p.z, speed: 6 }, 0);
      const { lynx, capercaillie, stork } = critters.getState();
      moved.lynx ||= lynx.mode !== 'sit';
      moved.capercaillie ||= capercaillie.mode !== 'display';
      moved.stork ||= stork.flying;
      for (const position of [lynx.position, capercaillie.position, stork.position]) {
        if (!position.x) continue;
        assert.ok(inForest(position.x, position.z, 5), 'an animal out of the land');
        assert.ok(
          nearestWay(position.x, position.z) > 3 || position.y > terrainHeight(position.x, position.z) + 2,
          'an animal on a way',
        );
      }
    }
  }
  assert.ok(moved.lynx, 'the lynx slipped away');
  assert.ok(moved.capercaillie, 'the capercaillie flew off');
  assert.ok(moved.stork, 'the stork flew on');
});

test('the forest has its own trees and stones, none on a way, by the fence or too close together', () => {
  const own = scenery.obstacles.filter(
    o => o.x !== undefined && forestTakes(o.x, o.z) && inForest(o.x, o.z) && !o.climb,
  );
  assert.ok(own.length > 1500, `${own.length} trees and stones`);
  for (const o of own) {
    assert.ok(FOREST.outside(o.x, o.z) + o.radius < -5.5, `by the fence at (${o.x.toFixed(0)}, ${o.z.toFixed(0)})`);
    for (const [name, path] of ways) assert.ok(!path.isNear(o.x, o.z, name === 'forest-road' ? 7 : 5), `on ${name}`);
  }
  const near = createObstacleIndex(own);
  for (const o of own) {
    for (const other of near.near(o.x, o.z, 8)) {
      if (other === o || other.x === undefined) continue;
      const gap = Math.hypot(other.x - o.x, other.z - o.z) - o.radius - other.radius;
      assert.ok(gap > 5.5 || gap < 1, `a gap of ${gap.toFixed(1)} m at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
    }
  }
});

test('the forest sounds as it should: woods all over it, the river in the gorge', () => {
  const lodge = samplePlace(FOREST.lodge.x, FOREST.lodge.z);
  assert.ok(lodge.woods > 0.7 && lodge.winter === 0 && lodge.desert === 0, 'in the woods');
  const gorge = RIVER.path.at(500);
  assert.ok(samplePlace(gorge.x, gorge.z).river > 0.5, 'by the river');
});
