import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { createCarState, stepDriving } from '../src/core/driving.js';
import {
  GORGE_HULL,
  allAboard,
  createFerry,
  deckHeight,
  isCarrying,
  quayEnd,
  stepFerry,
  walls,
} from '../src/core/ferry.js';
import { VEHICLES } from '../src/core/journal.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { GORGE_RAILS, gorgeTakes } from '../src/world/gorge.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  GORGE,
  GRAVEL_HALF_WIDTH,
  OUTER_ROAD,
  PADS,
  PLACES,
  RIVERS,
  TRACKS,
  VALLEY_RADIUS,
  inGorge,
  insideFence,
} from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import {
  FORDS,
  addFloatingDeck,
  drivingHeight,
  isDriveable,
  quayHeight,
  terrainHeight,
  wadingDepth,
  waterLevel,
} from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const tracks = TRACKS.filter(track => track.laid === 'gorge');
/** The road in and every track, by name. */
const ways = [['gorge-road', GORGE.road], ...tracks.map(t => [t.id, t.path])];
const RIVER = RIVERS.find(river => river.id === 'gorge-river');

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());

/** True in the neck the road comes in by, out to `margin` metres past its sides. */
function inNeck(x, z, margin = 0) {
  const { s, distance } = GORGE.road.nearest(x, z);
  return s > GORGE.neck.from && s < GORGE.neck.to && distance < GORGE.neck.width + margin;
}

/** The nearest point of `path` to (x, z) a little behind or ahead of `from` metres along it. */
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
 * Drives a vehicle along `path` at cruise with the game's own step, in the world as it is, as the
 * forest's tests do (see forest.test.js): aiming `bias` metres to one side and swinging `zigzag`
 * metres either way. Reports how far it got, the longest it stood still and how far a trailer went
 * into anything.
 */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0, seconds = 900 } = {}) {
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
    if (trailer) {
      const [, , behind] = hitched.hitch;
      const hitch = { x: car.x + Math.sin(car.heading) * behind, z: car.z + Math.cos(car.heading) * behind };
      stepTrailer(trailer, hitch, car.heading, hitched.axle);
      swingClear(trailer, car.heading, solid, car.y, car.handling.climb);
      for (const along of [2.6, 4.25, 5.9, 7.55]) {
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

test('the gorge lies south of the valley, its road leaving the outer road over a pass, and its fence is closed but for the road', () => {
  assert.ok(GORGE.z - GORGE.radius > VALLEY_RADIUS + 60, 'out past the valley in the south');
  const start = GORGE.road.at(0);
  assert.ok(OUTER_ROAD.nearest(start.x, start.z).distance < 1, 'its road leaves the outer road');
  const bearing = ((Math.atan2(start.z, start.x) * 180) / Math.PI + 360) % 360;
  assert.ok(bearing > 75 && bearing < 105, `its road leaves the outer road at ${bearing.toFixed(0)}°`);
  assert.ok(terrainHeight(GORGE.pass.x, GORGE.pass.z) > GORGE.crest + 20, 'over a pass, high above the water');
  for (const [name, path] of ways) {
    for (const p of path.samples) assert.ok(insideFence(p.x, p.z, 8), `${name} at ${p.s.toFixed(0)} m`);
  }
  // All the way round its fence, a little out, nothing can be driven on, but where it meets the valley.
  const round = GORGE.fenceLength(3);
  let closed = 0;
  for (let d = 0; d < round; d += 2) {
    const { x, z } = GORGE.fenceAt(d / round, 3);
    if (Math.hypot(x, z) < VALLEY_RADIUS + 2 || inNeck(x, z, 1)) continue;
    assert.equal(isDriveable(x, z), false, `out past the fence at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    closed++;
  }
  assert.ok(closed * 2 > round * 0.8, 'the fence goes almost all the way round');
  // And up both sides of the neck the road comes in by, out of the valley.
  const { neck, road } = GORGE;
  for (let s = neck.from; s < neck.to; s += 2) {
    for (const side of [-1, 1]) {
      const { x, z } = road.offset(s, side * (neck.width + 3));
      if (Math.hypot(x, z) < VALLEY_RADIUS + 2 || GORGE.outside(x, z) < 0) continue;
      assert.equal(isDriveable(x, z), false, `out past the neck's side at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
  }
  for (const id of ['gorge', 'gorge-castle', 'gorge-ferry']) {
    const place = PLACES.find(p => p.id === id);
    assert.ok(place && inGorge(place.x, place.z, 5), id);
  }
});

test('its road and tracks climb gently and lie level from side to side, the hard trail a little steeper', () => {
  for (const [name, path] of ways) {
    const steepest = name === 'gorge-trail' ? 0.3 : 0.2;
    for (let s = 3; s < path.length - 9; s += 1) {
      const [a, b] = [path.at(s), path.at(s + 6)];
      const grade = Math.abs(drivingHeight(b.x, b.z) - drivingHeight(a.x, a.z)) / 6;
      assert.ok(grade < steepest, `${name} climbs ${grade.toFixed(2)} at ${s} m`);
      const lean =
        Math.abs(
          drivingHeight(a.x - a.dz * 1.2, a.z + a.dx * 1.2) - drivingHeight(a.x + a.dz * 1.2, a.z - a.dx * 1.2),
        ) / 2.4;
      assert.ok(lean < 0.22, `${name} leans ${lean.toFixed(2)} at ${s} m`);
    }
  }
});

test('nothing solid stands within 3 m of a track or 4.5 m of the road', () => {
  for (const [name, path] of ways) {
    const road = name === 'gorge-road';
    const half = road ? GRAVEL_HALF_WIDTH + 1.5 : 3;
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      const level = drivingHeight(p.x, p.z);
      for (const obstacle of solid.near(p.x, p.z, half + 2)) {
        if (obstacle.base !== undefined && level + 1 <= obstacle.base) continue;
        if (obstacle.top !== undefined && level >= obstacle.top) continue;
        if (obstacle.climb) continue;
        assert.equal(penetration(p.x, p.z, road ? 4.5 : half, obstacle), null, `${name}: blocked ${s} m along`);
      }
    }
  }
});

test('the road runs level along the crest of the dam between a railing on either side, the reservoir on one side and the river far below on the other', () => {
  const { dam, road, level, crest } = GORGE;
  for (let s = dam.road.from + 4; s < dam.road.to - 4; s += 2) {
    const p = road.at(s);
    assert.ok(Math.abs(drivingHeight(p.x, p.z) - crest) < 0.15, `the crest at ${s.toFixed(0)} m`);
    for (const side of [-1, 1]) {
      // Wherever the ground or the water beside it lies lower than the crest: not by the gatehouse.
      const beside = road.offset(s, side * 8);
      if (Math.max(terrainHeight(beside.x, beside.z), waterLevel(beside.x, beside.z)) > crest - 1) continue;
      const q = road.offset(s, side * 4.8);
      const railed = [...solid.near(q.x, q.z, 1.5)].some(o => penetration(q.x, q.z, 0.3, o));
      assert.ok(railed, `a railing on the ${side > 0 ? 'right' : 'left'} at ${s.toFixed(0)} m`);
    }
  }
  const middle = dam.at(0, 0);
  const up = dam.at(0, -dam.half - 20);
  const down = dam.at(0, dam.toe + 10);
  assert.equal(waterLevel(up.x, up.z), level, 'the reservoir behind it');
  assert.ok(terrainHeight(down.x, down.z) < level - 18, 'the river far below it');
  assert.ok(Math.abs(terrainHeight(middle.x, middle.z) - crest) < 0.2);
});

test('the castle track climbs the ridge, is cobbled up to the gate, and drives through it into the courtyard under a roof for the camera', () => {
  const { castle, cobbles, tracks: own } = GORGE;
  const way = own.castle;
  const end = way.at(way.length);
  assert.ok(Math.hypot(end.x - castle.x, end.z - castle.z) < 1, 'it ends in the courtyard');
  assert.ok(Math.abs(drivingHeight(end.x, end.z) - castle.height) < 0.3, 'the courtyard is level');
  assert.ok(cobbles.from < way.length - 30, 'cobbled for the last stretch');
  // Through the gate, under a roof, and nothing solid within 3 m of the way.
  const gate = castle.gate;
  const under = landmarks.roofs.some(roof => {
    const out = {};
    if (Math.hypot(gate.x - roof.x, gate.z - roof.z) > roof.reach + 2) return false;
    roof.read(gate.x, gate.z, out);
    return out.outside < 1 && out.height > castle.height + 4;
  });
  assert.ok(under, 'a roof over the gateway');
});

test('the river below the dam is crossed at a shallow ford on the hard trail, over its gravel bar', () => {
  const own = FORDS.filter(ford => ford.river === RIVER);
  assert.ok(own.length >= 1, 'a ford');
  for (const ford of own) {
    const depth = wadingDepth(ford.x, ford.z);
    assert.ok(depth < 0.31, `${depth.toFixed(2)} m deep at the ford`);
  }
});

test('the off-roader drives the road and every track both ways, the hard trail too, even steered carelessly', () => {
  for (const [name, path] of ways) {
    for (const [way, route] of [
      ['out', path],
      ['back', back(path)],
    ]) {
      const careless = name === 'gorge-road' ? [{ bias: way === 'out' ? 2 : -2 }, { zigzag: 2 }] : [{ zigzag: 1 }];
      for (const options of careless) {
        const run = drive(route, options);
        const label = `${name} ${way} ${JSON.stringify(options)}`;
        assert.equal(run.problem, null, `${label}: ${run.problem}`);
        assert.ok(run.stopped < 1.5, `${label}: stood still for ${run.stopped.toFixed(1)} s`);
      }
    }
  }
});

test('every vehicle drives the road in and out again, and up to the castle', () => {
  for (const name of VEHICLES) {
    for (const [label, route] of [
      ['in', GORGE.road],
      ['out', back(GORGE.road)],
      ['castle', GORGE.tracks.castle],
    ]) {
      const run = drive(route, { name, zigzag: 0.6 });
      assert.equal(run.problem, null, `${name} ${label}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `${name} ${label}: stood still for ${run.stopped.toFixed(1)} s`);
    }
  }
});

test('the lorry pulls its trailer along the road in and out again', () => {
  for (const route of [GORGE.road, back(GORGE.road)]) {
    const run = drive(route, { name: 'lorry', seconds: 600 });
    assert.equal(run.problem, null, run.problem);
    assert.ok(run.scraped < 0.3, `the trailer goes ${run.scraped.toFixed(2)} m into something`);
  }
});

test('wherever the ground beside a way falls away more steeply than a car can climb back, a rail stands in the way', () => {
  for (const line of GORGE_RAILS) {
    for (let k = 1; k < line.length; k++) {
      assert.ok(Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z) < 3.2, 'posts close together');
    }
  }
  const ground = (x, z) => Math.max(terrainHeight(x, z), waterLevel(x, z) - 0.6);
  const { dam } = GORGE;
  for (const [name, path] of ways) {
    for (let s = 2; s < path.length - 2; s += 2) {
      const p = path.at(s);
      const { out, turn } = dam.local(p.x, p.z);
      if (Math.abs(turn) < dam.to + 0.08 && out > -dam.half - 8 && out < dam.toe + 2) continue;
      for (const side of [-1, 1]) {
        const at = d => {
          const q = path.offset(s, side * d);
          return ground(q.x, q.z);
        };
        let slope = 0;
        for (let d = 3; d <= 12; d += 1) slope = Math.max(slope, (at(d) - at(d + 3)) / 3);
        const fall = at(3) - Math.min(at(6), at(9), at(12), at(15));
        if (slope < 0.75 || fall < 3.5) continue;
        // Where a way opens out into a yard or a lookout, its edge is out at the yard's.
        const pad = PADS.find(pad => pad.laid === 'gorge' && Math.hypot(p.x - pad.x, p.z - pad.z) < pad.radius);
        const reach = pad ? 6.5 + pad.radius : 6.5;
        let guarded = false;
        for (let d = 3; d <= reach && !guarded; d += 0.25) {
          const q = path.offset(s, side * d);
          guarded = [...solid.near(q.x, q.z, 1)].some(o => !o.climb && penetration(q.x, q.z, 0.15, o));
        }
        assert.ok(guarded, `${name} falls ${fall.toFixed(1)} m away on its ${side > 0 ? 'right' : 'left'} at ${s} m`);
      }
    }
  }
});

test('the gorge has its own woods and stones, none on a way, by the fence or too close together', () => {
  const own = scenery.obstacles.filter(o => o.x !== undefined && gorgeTakes(o.x, o.z) && inGorge(o.x, o.z) && !o.climb);
  assert.ok(own.length > 300, `${own.length} trees and stones`);
  for (const o of own) {
    const { s, distance } = GORGE.road.nearest(o.x, o.z);
    const neck = s > GORGE.neck.from && s < GORGE.neck.to + 30 ? distance - GORGE.neck.width : Infinity;
    const beyond = Math.min(GORGE.outside(o.x, o.z), neck);
    assert.ok(beyond + o.radius < -5.5, `by the fence at (${o.x.toFixed(0)}, ${o.z.toFixed(0)})`);
    for (const [name, path] of ways) assert.ok(!path.isNear(o.x, o.z, name === 'gorge-road' ? 7 : 5), `on ${name}`);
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

/** The chain ferry on its own, on its real way across (see world/ferry.js). */
async function chainFerry() {
  const { ferryRoutes } = await import('../src/world/ferry.js');
  const { docks, route, level, hull } = ferryRoutes()[2];
  return createFerry({ docks, route, level, hull });
}

/** The corners of a car 4.4 m long and 2 m wide. */
function cornersOf(car) {
  const sin = Math.sin(car.heading);
  const cos = Math.cos(car.heading);
  return [2.2, -2.2].flatMap(a => [-1, 1].map(s => ({ x: car.x - sin * a + cos * s, z: car.z - cos * a - sin * s })));
}

/** Runs the ferry on, with the car driven where it isn't carried, until `done()`. Returns how long that took. */
function run(ferry, { car = null, input = {}, world = null, seconds = 300, done = () => false }) {
  for (let t = 0; t < seconds; t += STEP) {
    if (done()) return t;
    stepFerry(ferry, STEP, { car, corners: car ? cornersOf(car) : [], others: [], ready: true });
    if (car && world && !isCarrying(ferry)) stepDriving(car, input, STEP, world);
  }
  return Infinity;
}

/** The driving's view of the world round the ferry, the ferry's walls among it. */
function worldWith(ferry) {
  const world = {
    obstacles: createObstacleIndex([]),
    surface: () => 'road',
    slope: (x, z, heading) => {
      const dx = -Math.sin(heading) * 1.5;
      const dz = -Math.cos(heading) * 1.5;
      return (drivingHeight(x + dx, z + dz) - drivingHeight(x - dx, z - dz)) / 3;
    },
    isDriveable,
    waterDepth: () => 0,
  };
  Object.defineProperty(world, 'dynamic', { get: () => walls(ferry) });
  return world;
}

test('the chain ferry is a pontoon for one car, tied up with its flap on each landing’s ramp, over deep water all the way across', async () => {
  const ferry = await chainFerry();
  assert.equal(ferry.hull, GORGE_HULL);
  for (const at of [0, 1]) {
    const { dock: spot, quay } = ferry.docks[at];
    Object.assign(ferry, { dock: spot, quay, x: spot.x, z: spot.z, phase: 'docked' });
    ferry.heading = spot.heading + (at === 0 ? 0 : Math.PI);
    ferry.ramps[quayEnd(ferry) < 0 ? 0 : 1] = 0;
    const o = { x: -Math.sin(spot.heading), z: -Math.cos(spot.heading) };
    const tip = [spot.x - o.x * (GORGE_HULL.halfLength + 2.4), spot.z - o.z * (GORGE_HULL.halfLength + 2.4)];
    const onRamp = deckHeight(ferry, ...tip);
    assert.ok(Math.abs(onRamp - quayHeight(...tip)) < 0.06, `${at}: ${onRamp} against ${quayHeight(...tip)}`);
  }
  for (let s = 0; s <= ferry.route.length; s += 2) {
    const p = ferry.route.at(s);
    assert.ok(GORGE.level - terrainHeight(p.x, p.z) > 2, `deep water ${s} m across`);
  }
});

test('a car driven down to the north landing and aboard the chain ferry is taken across and drives off at the far landing', async () => {
  const ferry = await chainFerry();
  const remove = addFloatingDeck({ height: (x, z) => deckHeight(ferry, x, z) });
  try {
    run(ferry, { done: () => ferry.phase === 'docked' && ferry.at === 0 });
    const [north, south] = GORGE.ferry.quays;
    const way = GORGE.tracks.ferry;
    const start = way.at(way.length - 6);
    const car = createCarState({ x: start.x, z: start.z, heading: north.dock.heading });
    const world = worldWith(ferry);
    const cruise = { cruise: true };
    const boarded = run(ferry, { car, input: cruise, world, done: () => isCarrying(ferry), seconds: 40 });
    assert.ok(boarded < 30, 'it drives aboard and the ferry takes it');
    assert.ok(allAboard(ferry, cornersOf(car)), 'all of it on the deck');
    const crossed = run(ferry, { car, input: cruise, world, done: () => !isCarrying(ferry), seconds: 200 });
    assert.ok(crossed > 8 && crossed < 90, `across and the flap down after ${crossed.toFixed(1)} s`);
    assert.equal(ferry.at, 1, 'at the south landing');
    run(ferry, {
      car,
      input: cruise,
      world,
      done: () => Math.hypot(car.x - south.x, car.z - south.z) < 2,
      seconds: 30,
    });
    assert.ok(Math.hypot(car.x - south.x, car.z - south.z) < 3, 'off the ferry and up the landing');
  } finally {
    remove();
  }
});
