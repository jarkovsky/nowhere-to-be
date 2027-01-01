import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { circlesOf, createTrailerSet, easeDown, loaded, ringAt, stepTrailers } from '../src/core/hitch.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { createHerds } from '../src/world/herds.js';
import { createCritters } from '../src/world/critters.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { buildRockCamp } from '../src/world/landmarks/rockcamp.js';
import {
  GRAVEL_HALF_WIDTH,
  HERDS,
  OUTER_ROAD,
  ROCKCAMP,
  ROCKTOWN,
  TRACKS,
  TRAILERS,
  WATERFALL,
} from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { ROCK_RAILS, rocktownTakes } from '../src/world/rocktown.js';
import { MIN_GAP, ROCK_PIECES, SLIT, nearestBetween, trapsBetween } from '../src/world/rockplan.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { createModel } from '../src/world/trailers.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const { beach, pit } = ROCKCAMP;
const road = ROCKTOWN.road;
const loop = ROCKTOWN.paths.loop;
const crawl = ROCKTOWN.paths.crawl;
const tracks = TRACKS.filter(track => track.laid === 'rocktown');
const square = ROCKTOWN.square;

/** What each of the camp's, the beach's and the sand pit's landmarks made solid. */
const mine = ['rockcamp', 'rockbeach', 'sandpit'].flatMap(name => landmarks.places[name].group.userData.obstacles);
const ends = o =>
  o.ax === undefined
    ? [[o.x, o.z]]
    : [
        [o.ax, o.az],
        [(o.ax + o.bx) / 2, (o.az + o.bz) / 2],
        [o.bx, o.bz],
      ];
/** The land's own trees and rocks, its sandstone and the rail's posts. */
const natural = [
  ...scenery.obstacles.filter(o => o.x !== undefined && rocktownTakes(o.x, o.z)),
  ...ROCK_PIECES.map(piece => piece.solid),
  ...ROCK_RAILS.flat().map(p => ({ x: p.x, z: p.z, radius: 0.3, rail: true })),
];
const wayNear = (x, z) => Math.min(...tracks.map(t => t.path.nearest(x, z).distance));

test('everything the camp, the beach and the sand pit make solid is off the ways, dry, and in the land', () => {
  assert.ok(mine.length >= 20, `${mine.length} solids`);
  for (const o of mine) {
    for (const [x, z] of ends(o)) {
      const where = `at ${x.toFixed(0)}, ${z.toFixed(0)}`;
      assert.ok(wayNear(x, z) - o.radius >= 3, `${where} is ${(wayNear(x, z) - o.radius).toFixed(1)} m from a track`);
      assert.ok(road.nearest(x, z).distance - o.radius >= 4.5, `${where} is by the road`);
      assert.ok(OUTER_ROAD.nearest(x, z).distance > 50, `${where} is by the outer road`);
    }
  }
  // Dry but for the boat moored at the jetty, solid along its length.
  const [moored] = beach.boats;
  const afloat = mine.filter(o => Math.hypot((o.ax + o.bx) / 2 - moored.x, (o.az + o.bz) / 2 - moored.z) < 0.1);
  assert.equal(afloat.length, 1, 'the moored boat is solid');
  for (const o of mine.filter(o => !afloat.includes(o))) {
    for (const [x, z] of ends(o)) assert.equal(waterDepth(x, z), 0, `wet ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
});

/** Whether a solid is within the sand pit's rail, where the rail itself keeps a car out. */
const insideRail = o => {
  const [x, z] = ends(o)[0];
  const [dx, dz] = [x - pit.x, z - pit.z];
  const [sin, cos] = [Math.sin(pit.rotation), Math.cos(pit.rotation)];
  const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos];
  return lx > -11.4 && lx < 4.4 && lz > -6.4 && lz < 4.4;
};

test('no gap of 1 to 5.7 m is left between two solid things that a car could drive into, but inside the sand pit rail', () => {
  const everything = [...mine, ...natural];
  const index = createObstacleIndex(everything);
  const faults = [];
  for (const o of mine) {
    const [x0, z0, x1, z1] = o.ax === undefined ? [o.x, o.z, o.x, o.z] : [o.ax, o.az, o.bx, o.bz];
    const near = [...index.near((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + o.radius + 12)];
    for (const other of near) {
      if (other === o) continue;
      // The rail round the sand pit is closed, and what is inside it can't be got at.
      if (insideRail(o) !== insideRail(other) && !(other.rail || o.rail)) continue;
      if (insideRail(o) && insideRail(other)) continue;
      const between = nearestBetween(o, other);
      if (!(between.gap > SLIT && between.gap < MIN_GAP)) continue;
      if (
        trapsBetween(
          between,
          near.filter(c => c !== o && c !== other),
        )
      )
        faults.push(`a gap of ${between.gap.toFixed(1)} m at ${x0.toFixed(0)}, ${z0.toFixed(0)}`);
    }
  }
  assert.deepEqual([...new Set(faults)], []);
});

test("the square's middle is clear to eleven metres, and the road and the tracks are open nine metres wide through it", () => {
  for (const o of mine) {
    for (const [x, z] of ends(o)) {
      assert.ok(
        Math.hypot(x - square.x, z - square.z) - o.radius > 11,
        `a solid ${(Math.hypot(x - square.x, z - square.z) - o.radius).toFixed(1)} m from the middle`,
      );
    }
  }
  for (const [name, way] of [
    ['the road', road],
    ['the loop', loop],
    ['the hard trail', crawl],
  ]) {
    const here = name === 'the road' ? way.length - 45 : 0;
    for (let s = here; s < here + 45; s += 3) {
      const p = way.at(s);
      for (const o of [...mine, ...natural]) {
        if (Math.hypot(p.x - square.x, p.z - square.z) > 40) continue;
        for (const [x, z] of ends(o)) {
          assert.ok(Math.hypot(x - p.x, z - p.z) - o.radius > 4.4, `${name}'s way is narrowed at ${s.toFixed(0)}`);
        }
      }
    }
  }
  // A circle 11 m across the middle: nothing solid anywhere on it for the lorry and its trailer to turn.
  for (let k = 0; k < 72; k++) {
    const x = square.x + Math.cos((k / 72) * Math.PI * 2) * 11;
    const z = square.z + Math.sin((k / 72) * Math.PI * 2) * 11;
    assert.ok(![...solid.near(x, z, 1.5)].some(o => penetration(x, z, 1.4, o)), `solid at ${k * 5} degrees`);
  }
});

test('nothing solid stands on the sand between the track and the water along the stretch left open for a car', () => {
  for (let u = beach.open.from; u <= beach.open.to; u += 1) {
    const from = beach.at(u, -13);
    const to = beach.at(u, -2);
    for (let t = 0; t <= 1; t += 0.05) {
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      const hit = [...solid.near(x, z, 1.5)].find(o => !o.climb && penetration(x, z, 1.4, o));
      assert.ok(!hit, `something stands ${(t * 11).toFixed(0)} m down the line at u = ${u}`);
    }
  }
  // The jetty has posts at its landward end, so no car can go out on the planks.
  const bar = beach.jettyBar;
  const mid = { x: (bar.a.x + bar.b.x) / 2, z: (bar.a.z + bar.b.z) / 2 };
  assert.ok([...solid.near(mid.x, mid.z, 1)].some(o => penetration(mid.x, mid.z, 0.3, o)));
  assert.ok(waterDepth(...Object.values(beach.at(-10, 6))) > 0, 'the jetty stands out over water');
});

// --- Driving -----------------------------------------------------------------------------------

const model = createCar();

/** A vehicle from the garage, in the world and driven through `path` on cruise with the game's own step. */
function driver(name, at) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(at), name, wheels, { ...model.size });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles: solid, cropAt: landmarks.cropAt });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  return { ride, car, world, held: {} };
}

/** The nearest point of `path` a little behind or ahead of `from` metres along it. */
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

/**
 * Drives `name` along `path` at cruise, `bias` metres to one side and swinging `zigzag` metres either way. The lorry
 * pulls its trailer. Reports how far it got, the longest it stood still and how far the trailer went into anything.
 */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0, seconds = 900, tow = null } = {}) {
  const start = path.at(2);
  const { ride, car, world, held } = driver(name, { x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) });
  const hitched = model.spec.trailer;
  const trailer = hitched ? createTrailerState() : null;
  const length = path.length - 5;
  let [reached, still, stopped, scraped, along] = [2, 0, 0, 0, 2];
  const towed = tow ? { state: createTrailerState(), spec: createModel(tow).spec } : null;
  if (towed) car.handling = loaded(car.handling);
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
      for (const at of [2.6, 4.25, 5.9, 7.55]) {
        const [x, z] = [trailer.x + Math.sin(trailer.heading) * at, trailer.z + Math.cos(trailer.heading) * at];
        for (const obstacle of solid.near(x, z, 3.5, car.y)) {
          if (obstacle.climb !== undefined && obstacle.climb <= car.handling.climb) continue;
          scraped = Math.max(scraped, penetration(x, z, 1.25, obstacle)?.depth ?? 0);
        }
      }
    }
    if (towed) {
      const back = model.mounts.hitch[2];
      const hitch = { x: car.x + Math.sin(car.heading) * back, z: car.z + Math.cos(car.heading) * back };
      stepTrailer(towed.state, hitch, car.heading, towed.spec.axle);
      swingClear(towed.state, car.heading, solid, car.y, car.handling.climb, towed.spec.sides);
      for (const along of towed.spec.sides.along) {
        const [x, z] = [
          towed.state.x + Math.sin(towed.state.heading) * along,
          towed.state.z + Math.cos(towed.state.heading) * along,
        ];
        for (const obstacle of solid.near(x, z, towed.spec.sides.radius + 2)) {
          if (obstacle.climb !== undefined) continue;
          scraped = Math.max(scraped, penetration(x, z, towed.spec.sides.radius, obstacle)?.depth ?? 0);
        }
      }
    }
    still = i > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 8) return { problem: `held up ${reached.toFixed(0)} m along`, reached, stopped, scraped };
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    reached,
    stopped,
    scraped,
  };
}

const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());

/** A way in along the road, turning in a smooth curve across the square on to `way` and out along it. */
function through(way, exit = 70) {
  const points = [];
  for (let s = road.length - 160; s < road.length - 30; s += 4) points.push([road.at(s).x, road.at(s).z]);
  // A Hermite curve from the road, as it heads for the middle, to the way, as it leaves it.
  const [p0, p1] = [road.at(road.length - 30), way.at(30)];
  const [t0, t1] = [
    { x: p0.dx * 36, z: p0.dz * 36 },
    { x: p1.dx * 36, z: p1.dz * 36 },
  ];
  for (let k = 0; k <= 16; k++) {
    const t = k / 16;
    const [h00, h10, h01, h11] = [
      2 * t ** 3 - 3 * t ** 2 + 1,
      t ** 3 - 2 * t ** 2 + t,
      -2 * t ** 3 + 3 * t ** 2,
      t ** 3 - t ** 2,
    ];
    points.push([h00 * p0.x + h10 * t0.x + h01 * p1.x + h11 * t1.x, h00 * p0.z + h10 * t0.z + h01 * p1.z + h11 * t1.z]);
  }
  for (let s = 34; s < exit; s += 4) points.push([way.at(s).x, way.at(s).z]);
  return createPath(points);
}

test('the lorry with its trailer drives the road in, round the square and out by each way', () => {
  for (const [name, way] of [
    ['the loop', loop],
    ['the hard trail', crawl],
    ['the loop the other way', back(loop)],
  ]) {
    const run = drive(through(way), { name: 'lorry', seconds: 400 });
    assert.equal(run.problem, null, `${name}: ${run.problem}`);
    assert.ok(run.scraped < 0.3, `${name}: the trailer goes ${run.scraped.toFixed(2)} m into something`);
  }
});

test('the off-roader on cruise, careless, drives across the beach to the water and back, and along the track past it', () => {
  for (const u of [5, 10, 15]) {
    const toWater = createPath([-14, -12, -9, -6, -3.5].map(v => Object.values(beach.at(u, v))));
    for (const [way, route] of [
      ['down', toWater],
      ['back', back(toWater)],
    ]) {
      for (const options of [{}, { bias: 1.2 }, { bias: -1.2 }, { zigzag: 1.5 }]) {
        const run = drive(route, options);
        assert.equal(run.problem, null, `${way} at ${u} ${JSON.stringify(options)}: ${run.problem}`);
      }
    }
  }
  const past = createPath([-40, -20, 0, 20, 40].map(u => Object.values(beach.at(u, -14))));
  assert.equal(drive(past, { zigzag: 2 }).problem, null);
});

test("the off-roader and the camper van tow the firewood from the logging camp along the outer road and the land's road to the square, on cruise, without touching anything", () => {
  const logging = TRACKS.find(entry => entry.id === 'logging').path;
  const bay = TRAILERS.find(entry => entry.id === 'logs').bay;
  const junction = OUTER_ROAD.nearest(logging.at(0).x, logging.at(0).z);
  const turnOff = OUTER_ROAD.nearest(road.at(0).x, road.at(0).z);
  // Along the outer road the shorter way round from the logging track to the land's road.
  const forward = (((turnOff.s - junction.s) % OUTER_ROAD.length) + OUTER_ROAD.length) % OUTER_ROAD.length;
  const way = forward < OUTER_ROAD.length / 2 ? 1 : -1;
  const distance = way === 1 ? forward : OUTER_ROAD.length - forward;
  const points = [];
  // From the bay, out along the logging track, then the outer road, then the land's road to the square.
  for (let s = logging.nearest(bay.x, bay.z).s; s >= 0; s -= 4) points.push([logging.at(s).x, logging.at(s).z]);
  for (let d = 4; d < distance; d += 4) {
    const p = OUTER_ROAD.at((((junction.s + way * d) % OUTER_ROAD.length) + OUTER_ROAD.length) % OUTER_ROAD.length);
    points.push([p.x, p.z]);
  }
  for (let s = 0; s < road.length - 40; s += 4) points.push([road.at(s).x, road.at(s).z]);
  const route = createPath(points);
  for (const name of ['offroader', 'van']) {
    const run = drive(route, { name, tow: 'logs', seconds: 1800, bias: 1.5, zigzag: 1 });
    assert.equal(run.problem, null, `the ${name}: ${run.problem}`);
    assert.ok(run.scraped < 0.5, `the ${name}'s trailer goes ${run.scraped.toFixed(2)} m into something`);
  }
});

test('the firewood trailer is hitched in its bay, taken to the square, delivered at the first ring, then the second, and the camp is fed', () => {
  const set = createTrailerSet(TRAILERS);
  const spec = TRAILERS.find(entry => entry.id === 'logs');
  const entities = set.entities.filter(entity => entity.spec === spec);
  assert.equal(entities.length, 2);
  assert.equal(entities[0].status, 'standing');
  const events = [];
  const back2 = model.mounts?.hitch?.[2] ?? 2.38;
  for (const [round, entity] of entities.entries()) {
    const stop = spec.delivery.stops[round];
    Object.assign(entity, { status: 'hitched', link: 1, home: false });
    set.towing = entity;
    const start = road.at(road.length - 60);
    Object.assign(entity.state, { x: start.x, z: start.z, heading: headingOf(start.dx, start.dz), ready: true });
    const { ride, car, world, held } = driver('offroader', {
      x: start.x,
      z: start.z,
      heading: headingOf(start.dx, start.dz),
    });
    for (let t = 0; t < 90 && entity.status !== 'delivered'; t += STEP) {
      const near = road.nearest(car.x, car.z);
      const close = Math.hypot(car.x - stop.x, car.z - stop.z) < 22;
      const aim = close || near.s > road.length - 8 ? stop : road.offset(near.s + 7, 0);
      const desired = Math.atan2(-(aim.x - car.x), -(aim.z - car.z));
      stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
      stepTrailers(set, STEP, { x: car.x, z: car.z, heading: car.heading, speed: car.speed, back: back2 });
      easeDown(car, set.cap, STEP);
      for (const event of set.events) events.push(event.type);
    }
    assert.equal(entity.status, 'delivered', `round ${round}`);
    // The trailer rests in its slot, which is clear of the camp.
    for (let t = 0; t < 4; t += STEP)
      stepTrailers(set, STEP, { x: stop.x + 30, z: stop.z + 30, heading: 0, speed: 0, back: back2 });
    const slot = spec.delivery.slots[round];
    assert.ok(Math.hypot(entity.state.x - slot.x, entity.state.z - slot.z) < 0.05, 'in its slot');
    const circles = circlesOf(entity, createModel('logs').spec.sides.along, 1.1);
    for (const c of circles)
      assert.ok(![...solid.near(c.x, c.z, 1.1)].some(o => penetration(c.x, c.z, c.radius, o)), 'in the clear');
    assert.ok(Math.hypot(ringAt(slot, back2).x - stop.x, ringAt(slot, back2).z - stop.z) < 6);
  }
  assert.equal(events.filter(type => type === 'delivered').length, 2);
});

// --- The camp ----------------------------------------------------------------------------------

test('the camp burns low and thin until firewood is brought; then it blazes, the people sit round it and the tents light after dark', () => {
  const group = new THREE.Group();
  const camp = buildRockCamp(group, []);
  const smokes = group.children.filter(child => child.isInstancedMesh && child.name !== 'flames');
  assert.equal(smokes.length, 2);
  assert.equal(
    group.children.filter(child => child.isMesh && !child.isInstancedMesh).length,
    3,
    'camp, folk and lights',
  );
  for (let i = 0; i < 60 * 20; i++) camp.update(STEP, 0, false);
  const low = camp.getState();
  assert.ok(low.blaze < 0.05 && low.gathered === 0, JSON.stringify(low));
  assert.equal(smokes[1].visible, false, 'only the thin smoke by day, unfed');
  for (let i = 0; i < 60 * 30; i++) camp.update(STEP, 0.9, true);
  const fed = camp.getState();
  assert.ok(fed.blaze > 0.95 && fed.gathered === 1 && fed.lit > 0.95, JSON.stringify(fed));
  assert.equal(smokes[1].visible, true, 'more smoke once fed');
  for (let i = 0; i < 60 * 30; i++) camp.update(STEP, 0, true);
  assert.ok(camp.getState().lit < 0.1, 'the lamp goes out by day');
});

test('the camp, the beach and the sand pit are a few draw calls and few triangles, and drop out of sight with distance', () => {
  const stats = (name, sight) => {
    const place = landmarks.places[name];
    let [calls, triangles] = [0, 0];
    place.group.traverse(o => {
      if (!o.isMesh) return;
      calls++;
      const { index, attributes, drawRange } = o.geometry;
      // What it draws now: one with a far shape too holds both, and draws one of them.
      triangles += Math.min(index ? index.count : attributes.position.count, drawRange.count) / 3;
    });
    assert.equal(place.sight, sight, `${name} is drawn from ${sight} m`);
    assert.ok(
      Number.isFinite(place.sphere.radius) && place.sphere.radius < 120,
      `${name}'s reach is ${place.sphere.radius}`,
    );
    return { calls, triangles };
  };
  const camped = stats('rockcamp', 900);
  const shore = stats('rockbeach', 450);
  const pitted = stats('sandpit', 450);
  assert.ok(
    // The pit and its machine's body, glass and bucketful, and the simple shape it has from further off.
    camped.calls <= 6 && shore.calls <= 2 && pitted.calls <= 5,
    `${camped.calls}, ${shore.calls} and ${pitted.calls} calls`,
  );
  // Nine thousand of them are the machine's, drawn only from near by, and most of the rest the models' of the camp and the
  // beach, which from further off are drawn as their far shapes.
  const triangles = camped.triangles + shore.triangles + pitted.triangles;
  assert.ok(triangles < 57000, `${Math.round(triangles)} triangles`);
  for (const name of ['critter-lizards', 'critter-falcons'])
    assert.equal(landmarks.places[name].group.children.length, 1, `${name} is one mesh`);
});

test('from the square the camp is five calls by day, and across the heath the beach two and the pit three', () => {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.5, 2500);
  const p = road.at(road.length - 40);
  camera.position.set(p.x, terrainHeight(p.x, p.z) + 3, p.z);
  camera.lookAt(p.x + p.dx * 40, terrainHeight(p.x, p.z), p.z + p.dz * 40);
  camera.updateMatrixWorld();
  landmarks.show(camera);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  const drawn = {};
  for (const name of ['rockcamp', 'rockbeach', 'sandpit', 'critter-lizards', 'critter-falcons']) {
    const place = landmarks.places[name];
    if (!place.shown) continue;
    place.group.updateMatrixWorld(true);
    place.group.traverse(o => {
      if (o.isMesh && o.visible && (!o.frustumCulled || frustum.intersectsObject(o)))
        drawn[name] = (drawn[name] ?? 0) + 1;
    });
  }
  assert.deepEqual(drawn, { rockcamp: 5, rockbeach: 2, sandpit: 3 }, JSON.stringify(drawn));
});

// --- The animals ----------------------------------------------------------------------------------

test('the mouflon herd, the swans, the falcons and the lizards are where they are said to be', () => {
  const herd = HERDS.find(h => h.kind === 'mouflon' && h.manner);
  assert.equal(herd.count, 7);
  for (let dx = -herd.radius; dx <= herd.radius; dx += 3) {
    for (let dz = -herd.radius; dz <= herd.radius; dz += 3) {
      if (Math.hypot(dx, dz) > herd.radius) continue;
      const [x, z] = [herd.x + dx, herd.z + dz];
      assert.equal(waterDepth(x, z), 0, 'dry');
      const rise = Math.hypot(
        terrainHeight(x + 2, z) - terrainHeight(x, z),
        terrainHeight(x, z + 2) - terrainHeight(x, z),
      );
      assert.ok(rise / 2 < 0.3, 'gentle');
      for (const t of tracks) assert.ok(!t.path.isNear(x, z, 6), `within 6 m of ${t.id}`);
      assert.ok(!road.isNear(x, z, 6 + GRAVEL_HALF_WIDTH));
    }
  }
  // Between the square and the town of towers.
  const town = ROCK_PIECES.filter(piece => piece.district === 'town');
  const cx = town.reduce((sum, p) => sum + p.x, 0) / town.length;
  const cz = town.reduce((sum, p) => sum + p.z, 0) / town.length;
  const toSquare = Math.hypot(herd.x - square.x, herd.z - square.z);
  const toTown = Math.hypot(herd.x - cx, herd.z - cz);
  assert.ok(toSquare > 40 && toTown > 40 && toSquare + toTown < Math.hypot(square.x - cx, square.z - cz) * 1.6);
  // The lake's swans keep twelve metres from the jetty and out of the line across the water.
  const { x, z, rx, rz, keepOff } = ROCKCAMP.swans;
  const jetty = [beach.at(-10, -1.6), beach.at(-10, beach.jetty.length - 1.6)];
  const far = {
    x: beach.at(0, 0).x + (ROCKTOWN.spot(ROCKTOWN.lake.a, ROCKTOWN.lake.c).x - beach.at(0, 0).x) * 2,
    z: beach.at(0, 0).z + (ROCKTOWN.spot(ROCKTOWN.lake.a, ROCKTOWN.lake.c).z - beach.at(0, 0).z) * 2,
  };
  const view = createPath(
    [
      [beach.at(0, 0).x, beach.at(0, 0).z],
      [far.x, far.z],
    ],
    { spacing: 1 },
  );
  for (let k = 0; k < 90; k++) {
    const a = (k / 90) * Math.PI * 2;
    const [sx, sz] = [x + Math.cos(a) * (rx + 2), z + Math.sin(a) * (rz + 2)];
    assert.ok(waterDepth(sx, sz) > 1, 'the swans keep to deep water');
    for (let t = 0; t <= 1; t += 0.1) {
      const [jx, jz] = [jetty[0].x + (jetty[1].x - jetty[0].x) * t, jetty[0].z + (jetty[1].z - jetty[0].z) * t];
      assert.ok(Math.hypot(sx - jx, sz - jz) > keepOff, 'twelve metres from the jetty');
    }
    assert.ok(view.nearest(sx, sz).distance > 15, 'out of the line across the water');
  }
  // The falcons circle over the scarp by the falls, high over the ground.
  const { falcons } = ROCKCAMP;
  assert.ok(Math.hypot(falcons.x - ROCKTOWN.falls.x, falcons.z - ROCKTOWN.falls.z) < 120);
  for (const circle of falcons.circles) {
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      const ground = terrainHeight(falcons.x + Math.cos(a) * circle.radius, falcons.z + Math.sin(a) * circle.radius);
      assert.ok(circle.height - ground > 20, `a falcon ${(circle.height - ground).toFixed(0)} m over the ground`);
    }
  }
  assert.ok(Math.hypot(falcons.nest.x - ROCKTOWN.falls.x, falcons.nest.z - ROCKTOWN.falls.z) < 60);
  // The lizards' stones are beside the lookout's track.
  const top = ROCKTOWN.paths.top;
  for (const { back, off } of ROCKCAMP.lizards) {
    assert.ok(back > 5 && back < 40 && Math.abs(off) > 3 && Math.abs(off) < 6);
    assert.ok(top.length - back > top.length - 60);
  }
  void WATERFALL;
});

test('the mouflon never come within three metres of a track, and walk, never run, from a car', () => {
  const herds = createHerds(new THREE.Scene());
  const mouflon = () => herds.getState().find((h, i) => HERDS[i].manner).animals;
  const keep = [];
  const player = { x: 0, z: 0, speed: 0 };
  const herd = HERDS.find(h => h.manner);
  // Out of reach of the car at first, then a car driven straight at them at speed.
  [player.x, player.z] = [herd.x + 120, herd.z];
  let fastest = 0;
  for (let t = 0; t < 400; t += 0.1) {
    if (t > 150) {
      player.speed = 6;
      player.x = Math.max(herd.x + 1, player.x - 0.6);
      player.z += (herd.z - player.z) * 0.02;
    }
    herds.update(0.1, player);
    for (const animal of mouflon()) {
      keep.push(animal);
      fastest = Math.max(fastest, animal.speed);
    }
  }
  assert.ok(keep.length > 1000);
  for (const animal of keep) {
    for (const t of tracks) assert.ok(t.path.nearest(animal.x, animal.z).distance > 3, `a mouflon by ${t.id}`);
    assert.ok(waterDepth(animal.x, animal.z) === 0);
  }
  assert.ok(fastest < 1.2, `a mouflon went at ${fastest.toFixed(1)} m/s`);
});

test('the lizards slip off their stone when a car comes within eight metres, and are back on it when it has gone', () => {
  const critters = createCritters(new THREE.Scene());
  const stone = ROCKCAMP.lizards.map(() => null);
  void stone;
  const first = critters.getState().lizards;
  assert.deepEqual(
    first.map(l => l.off),
    [0, 0],
  );
  const top = ROCKTOWN.paths.top;
  const p = top.at(top.length - 26);
  const player = { x: p.x, z: p.z, speed: 5 };
  for (let t = 0; t < 4; t += 0.1) critters.update(0.1, player);
  assert.ok(critters.getState().lizards[0].off > 0.5, 'slipped off');
  player.x += 60;
  player.speed = 0;
  for (let t = 0; t < 40; t += 0.1) critters.update(0.1, player);
  assert.equal(critters.getState().lizards[0].off, 0, 'back on its stone');
});
