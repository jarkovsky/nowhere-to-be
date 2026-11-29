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
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  GRAVEL_HALF_WIDTH,
  LOOKOUTS,
  OUTER_ROAD,
  PLACES,
  RIVERS,
  ROCKTOWN,
  SPANS,
  STALL_ZONES,
  TRACKS,
  VALLEY_RADIUS,
  WINCH_ANCHORS,
  inRocktown,
  insideFence,
  winterness,
} from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { ROCK_RAILS, rocktownIsClear, rocktownTakes } from '../src/world/rocktown.js';
import {
  AXIS,
  drivingHeight,
  isDriveable,
  onDeck,
  spanHeight,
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
const tracks = TRACKS.filter(track => track.laid === 'rocktown');
const track = id => tracks.find(t => t.id === id).path;
const crawl = track('crawl');
const [trestle, causeway] = ['rock-trestle', 'rock-causeway'].map(id => SPANS.find(span => span.id === id));
/** The road in and every track, by name. */
const ways = [['road', ROCKTOWN.road], ...tracks.map(t => [t.id, t.path])];

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());
/** The stretch of a path from `from` to `to` metres along it, as a path of its own. */
function stretch(path, from, to) {
  const points = [];
  for (let s = Math.max(0, from); s <= Math.min(path.length, to); s += 2) points.push([path.at(s).x, path.at(s).z]);
  return createPath(points);
}
/** The height of the way at a point: the deck where a way is on a bridge, the ground under one where it isn't. */
const wayHeight = (name, x, z) => {
  const deck = spanHeight(x, z);
  const on = deck !== null && (name === 'rock-loop' || name === 'road');
  return on ? deck : drivingHeight(x, z, -Infinity);
};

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
 * game. Reports how far it got, the longest it stood still, how far the trailer went into anything,
 * and `watch(car, s)` is called every step.
 */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0, seconds = 600, watch = null } = {}) {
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
  let steps = 0;
  for (let i = 0; i < 60 * seconds && reached < length; i++, steps++) {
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
    watch?.(car, near.s);
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    reached,
    stopped,
    scraped,
    seconds: steps / 60,
  };
}

test('the rock town lies beyond the valley in the north-east, joined to it where the two fences overlap, with all of it inside the fence', () => {
  const apart = Math.hypot(ROCKTOWN.x, ROCKTOWN.z);
  assert.ok(apart > VALLEY_RADIUS + 100 && apart < VALLEY_RADIUS + ROCKTOWN.radius - 20);
  assert.ok(
    ROCKTOWN.x + ROCKTOWN.radius < 1578 && ROCKTOWN.z - ROCKTOWN.radius > -1480,
    'its fence is on the fine grid',
  );
  const start = ROCKTOWN.road.at(0);
  assert.ok(OUTER_ROAD.nearest(start.x, start.z).distance < 1, 'its road leaves the outer road');
  const bearing = ((Math.atan2(start.z, start.x) * 180) / Math.PI + 360) % 360;
  assert.ok(bearing > 330 && bearing < 340, `its road leaves the outer road at ${bearing.toFixed(0)}°`);
  for (const [name, path] of ways) {
    for (const p of path.samples) assert.ok(insideFence(p.x, p.z, 8), `${name} at ${p.s.toFixed(0)} m`);
  }
  // The only way between the valley and the land is where their fences overlap, which the road goes through.
  let closed = 0;
  for (let k = 0; k < 720; k++) {
    const angle = (k / 720) * Math.PI * 2;
    const [x, z] = [
      ROCKTOWN.x + Math.cos(angle) * (ROCKTOWN.radius + 3),
      ROCKTOWN.z + Math.sin(angle) * (ROCKTOWN.radius + 3),
    ];
    if (Math.hypot(x, z) < VALLEY_RADIUS) continue;
    assert.equal(isDriveable(x, z), false, `out past the fence at ${((angle * 180) / Math.PI).toFixed(1)}°`);
    closed++;
  }
  assert.ok(closed > 600, 'the fence goes almost all the way round');
  const into = ROCKTOWN.road.samples.find(p => Math.hypot(p.x, p.z) > VALLEY_RADIUS);
  assert.ok(inRocktown(into.x, into.z, 20), 'the road leaves the valley inside the land');
  for (const place of [ROCKTOWN.square, ROCKTOWN.castle, ROCKTOWN.falls, ROCKTOWN.lookout, ROCKTOWN.beach]) {
    assert.ok(inRocktown(place.x, place.z, 60), `${place.x.toFixed(0)}, ${place.z.toFixed(0)}`);
  }
  assert.ok(Math.hypot(ROCKTOWN.square.x - ROCKTOWN.x, ROCKTOWN.square.z - ROCKTOWN.z) > ROCKTOWN.radius - 140);
});

test('it is autumn there: the winter stops at the valley fence', () => {
  for (let a = 0; a < Math.PI * 2; a += 0.2) {
    for (const d of [0, 150, 300, 450]) {
      const [x, z] = [ROCKTOWN.x + Math.cos(a) * d, ROCKTOWN.z + Math.sin(a) * d];
      if (Math.hypot(x, z) > VALLEY_RADIUS + 40)
        assert.equal(winterness(x, z), 0, `snow at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
});

test('the lie of the land: a lake with a beach near the square, a scarp with clefts, a plateau, the castle rock and the spur', () => {
  const { square, castle, spur, level, marsh } = ROCKTOWN;
  const lake = ROCKTOWN.spot(ROCKTOWN.lake.a, ROCKTOWN.lake.c);
  const fromSquare = Math.hypot(lake.x - square.x, lake.z - square.z);
  assert.ok(fromSquare > 150 && fromSquare < 250, `the lake is ${fromSquare.toFixed(0)} m from the square`);
  assert.equal(waterLevel(lake.x, lake.z), level);
  assert.ok(level - terrainHeight(lake.x, lake.z) > 1.5, 'the lake is deep in the middle');
  const pond = ROCKTOWN.spot(marsh.a, marsh.c);
  assert.equal(waterLevel(pond.x, pond.z), marsh.level);
  // The plateau stands 30 to 40 m above the heath.
  const heath = terrainHeight(...ROCKTOWN.at(-200, 0));
  const plateau = terrainHeight(...ROCKTOWN.at(120, -10));
  assert.ok(plateau - heath > 30 && plateau - heath < 45, `the plateau is ${(plateau - heath).toFixed(1)} m up`);
  // The castle rock: high, with a level top.
  const top = terrainHeight(castle.x, castle.z);
  const around = terrainHeight(...ROCKTOWN.at(castle.a - 60, castle.c));
  assert.ok(top - around > 13 && top - around < 17, `the castle rock is ${(top - around).toFixed(1)} m high`);
  for (const [dx, dz] of [
    [10, 0],
    [-10, 0],
    [0, 10],
    [0, -10],
  ]) {
    assert.ok(Math.abs(terrainHeight(castle.x + dx, castle.z + dz) - top) < 1.2, 'its top is level');
  }
  // The spur: a rib of rock either side of a level cutting the loop runs through.
  const loop = track('rock-loop');
  const { s } = loop.nearest(spur.x, spur.z);
  const floor = drivingHeight(spur.x, spur.z);
  for (let along = -spur.length / 2; along <= spur.length / 2; along += 4) {
    const p = loop.at(s + along);
    assert.ok(Math.abs(drivingHeight(p.x, p.z) - floor) < 0.8, `the cutting is level ${along} m along`);
    assert.ok(Math.abs(p.dx * loop.at(s).dx + p.dz * loop.at(s).dz) > 0.999, 'and straight');
  }
  for (const side of [-1, 1]) {
    // The rib is 9 to 11 m high, and the walls of the cutting are as steep as the ground's grid lets them be.
    let sum = 0;
    for (let along = -5; along <= 5; along += 1) {
      const p = loop.offset(s + along, side * 16);
      assert.ok(terrainHeight(p.x, p.z) - floor > 7, 'with rock high either side');
      sum += terrainHeight(p.x, p.z) - floor;
    }
    assert.ok(sum / 11 > 8.5 && sum / 11 < 11, `the spur is ${(sum / 11).toFixed(1)} m high`);
    for (let along = -spur.length / 2; along <= spur.length / 2; along += 1) {
      const q = loop.offset(s + along, side * 4.5);
      assert.ok(Math.abs(terrainHeight(q.x, q.z) - floor) < 0.6, 'and a floor 9 m wide');
    }
  }
});

test('the scarp is steep and high, with three clefts through it, and the beck falls over it into a ravine', () => {
  const { scarp, clefts, ravine } = ROCKTOWN;
  // The scarp rises 25 m or more, at a slope of 1.5 or more, along most of its foot.
  let steep = 0;
  for (let s = 0; s < scarp.length; s += 5) {
    const p = scarp.at(s);
    const [nx, nz] = [p.dz, -p.dx];
    let slope = 0;
    for (let k = -10; k <= 40; k += 2) {
      const [a, b] = [terrainHeight(p.x + nx * k, p.z + nz * k), terrainHeight(p.x + nx * (k + 6), p.z + nz * (k + 6))];
      slope = Math.max(slope, Math.abs(b - a) / 6);
    }
    const gain = Math.abs(terrainHeight(p.x + nx * 45, p.z + nz * 45) - terrainHeight(p.x - nx * 10, p.z - nz * 10));
    if (slope > 1.5 && gain > 25) steep += 5;
  }
  assert.ok(steep > 700, `${steep} m of the scarp is steep and high`);
  // Each cleft has a floor of sand 25 to 35 m wide, near enough level across, between walls of rock.
  assert.deepEqual(
    clefts.map(cleft => cleft.id),
    ['wide', 'narrow', 'third'],
  );
  for (const cleft of clefts) {
    assert.ok(cleft.half * 2 >= 25 && cleft.half * 2 <= 35);
    const s = cleft.path.length / 2;
    const floor = terrainHeight(cleft.path.at(s).x, cleft.path.at(s).z);
    for (const side of [-1, 1]) {
      const inside = cleft.path.offset(s, side * (cleft.half - 4));
      assert.ok(Math.abs(terrainHeight(inside.x, inside.z) - floor) < 2.5, `the ${cleft.id} cleft's floor`);
      const wall = cleft.path.offset(s, side * (cleft.half + 15));
      assert.ok(terrainHeight(wall.x, wall.z) - floor > 12, `the ${cleft.id} cleft's walls`);
    }
  }
  // The beck falls 10 m or more from the lip into the pool, then runs in a ravine 6 to 9 m deep.
  const beck = RIVERS.find(river => river.id === 'rockbeck').path;
  const [lip, pool] = [beck.at(ROCKTOWN.lip), beck.at(ROCKTOWN.pool)];
  assert.ok(terrainHeight(lip.x, lip.z) - terrainHeight(pool.x, pool.z) > 10, 'the falls');
  for (let s = 40; s < ravine.length - 40; s += 10) {
    const bed = terrainHeight(ravine.at(s).x, ravine.at(s).z);
    const sides = [-1, 1].map(side => {
      let high = -Infinity;
      for (let off = 10; off <= 24; off += 2) {
        const p = ravine.offset(s, side * off);
        high = Math.max(high, terrainHeight(p.x, p.z) - bed);
      }
      return high;
    });
    assert.ok(
      Math.min(...sides) > 5 && Math.max(...sides) < 11.5,
      `the ravine is ${sides.map(d => d.toFixed(1))} m deep ${s} m down`,
    );
  }
  // The lake is about 110 by 70 m.
  const { lake } = ROCKTOWN;
  for (const [turn, size] of [
    [0, 110],
    [Math.PI / 2, 70],
  ]) {
    let width = 0;
    for (const way of [-1, 1]) {
      let k = 0;
      const [da, dc] = [Math.cos(lake.turn + turn) * way, Math.sin(lake.turn + turn) * way];
      while (
        waterLevel(...ROCKTOWN.at(lake.a + da * k, lake.c + dc * k)) >
        terrainHeight(...ROCKTOWN.at(lake.a + da * k, lake.c + dc * k))
      )
        k += 0.5;
      width += k;
    }
    assert.ok(Math.abs(width - size) < 10, `the lake is ${width.toFixed(0)} m across where it should be ${size}`);
  }
});

test('its road and tracks climb gently and lie level from side to side, but for the hard trail', () => {
  for (const [name, path] of ways.filter(([name]) => name !== 'crawl')) {
    for (let s = 3; s < path.length - 9; s += 1) {
      const [a, b] = [path.at(s), path.at(s + 6)];
      const grade = Math.abs(wayHeight(name, b.x, b.z) - wayHeight(name, a.x, a.z)) / 6;
      assert.ok(grade < 0.22, `${name} climbs ${grade.toFixed(2)} at ${s} m`);
      const lean =
        Math.abs(
          wayHeight(name, a.x - a.dz * 1.2, a.z + a.dx * 1.2) - wayHeight(name, a.x + a.dz * 1.2, a.z - a.dx * 1.2),
        ) / 2.4;
      assert.ok(lean < 0.26, `${name} leans ${lean.toFixed(2)} at ${s} m`);
    }
  }
});

test('the hard trail twists, climbs no steeper than 0.35 between its pitches and meets the easy tracks at least three times', () => {
  const inPitch = s => ROCKTOWN.pitches.some(p => s > p.from - 3 && s < p.to + 3);
  for (let s = 3; s < crawl.length - 9; s += 1) {
    if (inPitch(s) || inPitch(s + 6)) continue;
    const [a, b] = [crawl.at(s), crawl.at(s + 6)];
    const grade = Math.abs(drivingHeight(b.x, b.z) - drivingHeight(a.x, a.z)) / 6;
    assert.ok(grade < 0.37, `the crawl climbs ${grade.toFixed(2)} at ${s} m`);
  }
  assert.ok(crawl.length > 2000 && crawl.length < 2600, `the crawl is ${crawl.length.toFixed(0)} m long`);
  assert.ok(ROCKTOWN.crawlTightest > 11, `its tightest bend is ${ROCKTOWN.crawlTightest.toFixed(1)} m round`);
  // It turns one way and then the other all along.
  let turns = 0;
  let last = 0;
  for (let s = 0; s < crawl.length - 20; s += 20) {
    const [a, b] = [crawl.at(s), crawl.at(s + 20)];
    const turn = Math.sign(a.dx * b.dz - a.dz * b.dx);
    if (turn && turn !== last) turns++;
    last = turn || last;
  }
  assert.ok(turns > 40, `it changes the way it turns ${turns} times`);
  // Where it meets the loop or the way up, the two are level with each other.
  let meets = 0;
  for (const id of ['rock-loop', 'rock-top']) {
    const other = track(id);
    let near = false;
    for (let s = 0; s < crawl.length; s += 1) {
      const p = crawl.at(s);
      const d = other.nearest(p.x, p.z).distance;
      if (d < 2 && !near) {
        meets++;
        const q = other.nearest(p.x, p.z).sample;
        assert.ok(Math.abs(drivingHeight(p.x, p.z) - drivingHeight(q.x, q.z)) < 0.3, `level where it meets ${id}`);
      }
      near = d < 2 ? true : d > 10 ? false : near;
    }
  }
  assert.ok(meets >= 3, `it meets the easy tracks ${meets} times`);
});

test('the hard trail has six slabs and three bogs, as the winch is built for', () => {
  const { pitches } = ROCKTOWN;
  assert.equal(pitches.filter(p => p.kind === 'slab').length, 6);
  assert.equal(pitches.filter(p => p.kind === 'bog').length, 3);
  assert.deepEqual(
    STALL_ZONES.map(zone => zone.id),
    pitches.map(p => p.id),
  );
  assert.ok(STALL_ZONES.every(zone => zone.half === 4.5 && zone.track === 'crawl'));
  assert.ok(pitches[0].from > 150, 'none in the first 150 m');
  for (let i = 1; i < pitches.length; i++) {
    assert.ok(pitches[i].from - pitches[i - 1].to > 120, `${pitches[i].id} is well clear of ${pitches[i - 1].id}`);
  }
  const height = s => drivingHeight(crawl.at(s).x, crawl.at(s).z);
  const straight = (from, to) => {
    const [a, b] = [crawl.at(from), crawl.at(to)];
    for (let s = from; s <= to; s += 1) {
      const p = crawl.at(s);
      assert.ok(p.dx * a.dx + p.dz * a.dz > 0.9995, `straight at ${s.toFixed(0)} m`);
      assert.ok(Math.abs((p.x - a.x) * -a.dz + (p.z - a.z) * a.dx) < 0.05);
    }
    return b;
  };
  for (const pitch of pitches) {
    const length = pitch.to - pitch.from;
    if (pitch.kind === 'slab') {
      assert.ok(length >= 5 && length <= 8, `${pitch.id} is ${length.toFixed(1)} m long`);
      const rise = height(pitch.to) - height(pitch.from);
      assert.ok(Math.abs(rise) >= 2.5 && Math.abs(rise) <= 5, `${pitch.id} rises ${rise.toFixed(2)} m`);
      assert.ok(Math.sign(rise) === Math.sign(pitch.rise), `${pitch.id} rises the way it says`);
      assert.ok(
        Math.abs(rise) / length >= 0.55 && Math.abs(rise) / length <= 0.75,
        `${pitch.id} at ${(rise / length).toFixed(2)}`,
      );
      straight(pitch.from - 12, pitch.to + 16);
      // The approach and the run-out are gentle, and the slab is one even face across the trail.
      for (const [from, to] of [
        [pitch.from - 12, pitch.from - 1],
        [pitch.to + 1, pitch.to + 16],
      ]) {
        assert.ok(Math.abs(height(to) - height(from)) / (to - from) < 0.12, `${pitch.id} is gentle either side`);
      }
      for (let s = pitch.from + 0.5; s < pitch.to; s += 1) {
        const p = crawl.at(s);
        const lean =
          Math.abs(
            drivingHeight(p.x - p.dz * 1.5, p.z + p.dx * 1.5) - drivingHeight(p.x + p.dz * 1.5, p.z - p.dx * 1.5),
          ) / 3;
        assert.ok(lean < 0.08, `${pitch.id} leans ${lean.toFixed(2)}`);
      }
    } else {
      assert.ok(length >= 10 && length <= 14, `${pitch.id} is ${length.toFixed(1)} m long`);
      straight(pitch.from - 16, pitch.to + 16);
      const floor = height(pitch.from + length / 2);
      for (let s = pitch.from; s <= pitch.to; s += 1)
        assert.ok(Math.abs(height(s) - floor) < 0.15, `${pitch.id} is level`);
      // In a hollow: the ground either side of it stands higher.
      for (const side of [-1, 1]) {
        const p = crawl.offset(pitch.from + length / 2, side * 12);
        assert.ok(terrainHeight(p.x, p.z) > floor + 0.4, `${pitch.id} lies in a hollow`);
      }
    }
  }
});

test('every winch anchor is beside the trail just beyond a pitch, with a clear line to it', () => {
  const ends = ROCKTOWN.pitches.flatMap(p =>
    p.kind === 'bog'
      ? [
          { pitch: p, end: p.from, way: -1 },
          { pitch: p, end: p.to, way: 1 },
        ]
      : [{ pitch: p, end: p.rise > 0 ? p.to : p.from, way: p.rise > 0 ? 1 : -1 }],
  );
  assert.equal(WINCH_ANCHORS.length, ends.length);
  ends.forEach(({ pitch, end, way }, i) => {
    const anchor = WINCH_ANCHORS[i];
    assert.equal(anchor.pitch, pitch.id);
    const { s, distance } = crawl.nearest(anchor.x, anchor.z);
    assert.ok(distance >= 5 && distance <= 7, `${pitch.id}'s anchor is ${distance.toFixed(1)} m from the trail`);
    const beyond = (s - end) * way;
    assert.ok(beyond >= 9 && beyond <= 12, `${pitch.id}'s anchor is ${beyond.toFixed(1)} m past its end`);
    // From anywhere on the pitch to 4 m short of the anchor nothing solid is in the way.
    for (let along = pitch.from; along <= pitch.to; along += 1) {
      const from = crawl.at(along);
      const length = Math.hypot(anchor.x - from.x, anchor.z - from.z) - 4;
      for (let t = 0; t <= length; t += 0.5) {
        const k = t / (length + 4);
        const [x, z] = [from.x + (anchor.x - from.x) * k, from.z + (anchor.z - from.z) * k];
        for (const obstacle of solid.near(x, z, 2, drivingHeight(x, z))) {
          assert.equal(penetration(x, z, 0.2, obstacle), null, `something stands across ${pitch.id}'s line`);
        }
      }
    }
    // And the land's own trees and rocks keep 4 m from it.
    for (const obstacle of solid.near(anchor.x, anchor.z, 6)) {
      if (obstacle.x === undefined) continue;
      assert.ok(
        Math.hypot(obstacle.x - anchor.x, obstacle.z - anchor.z) - obstacle.radius > 4,
        `a tree by ${pitch.id}'s anchor`,
      );
    }
    assert.equal(rocktownIsClear(anchor.x, anchor.z, 0), false, 'nothing of the land is put by an anchor');
  });
});

test('nothing solid stands within 3 m of a track or 4.5 m of the road', () => {
  for (const [name, path] of ways) {
    const half = name === 'road' ? GRAVEL_HALF_WIDTH + 1.5 : 3;
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      const level = wayHeight(name, p.x, p.z);
      for (const obstacle of solid.near(p.x, p.z, half + 2)) {
        // What stands above or below the way is not on it, and boulders in a stream bed are driven over.
        if (obstacle.base !== undefined && level + 1 <= obstacle.base) continue;
        if (obstacle.top !== undefined && level >= obstacle.top) continue;
        if (obstacle.climb) continue;
        // A bridge's own kerbs and rails, and their splayed ends, are where its deck ends.
        const byBridge = SPANS.some(span => {
          const { s: along, distance } = span.deck.nearest(p.x, p.z);
          return distance < 6 && along > -1 && along < span.length + 1;
        });
        if (byBridge && obstacle.ax !== undefined) continue;
        assert.equal(
          penetration(p.x, p.z, name === 'road' ? 4.5 : half, obstacle),
          null,
          `${name}: blocked ${s} m along`,
        );
      }
    }
  }
});

test('the beach is a gentle slope of sand into shallow water, and the lake is where the map shows it', () => {
  const lake = ROCKTOWN.spot(ROCKTOWN.lake.a, ROCKTOWN.lake.c);
  const toward = Math.atan2(ROCKTOWN.beach.z - lake.z, ROCKTOWN.beach.x - lake.x);
  for (let turn = -0.4; turn <= 0.4; turn += 0.05) {
    const [dx, dz] = [Math.cos(toward + turn), Math.sin(toward + turn)];
    let edge = 0;
    while (
      waterLevel(lake.x + dx * edge, lake.z + dz * edge) - terrainHeight(lake.x + dx * edge, lake.z + dz * edge) >
      0
    )
      edge += 0.25;
    const at = k => [lake.x + dx * (edge + k), lake.z + dz * (edge + k)];
    const depth = ROCKTOWN.level - terrainHeight(...at(-4));
    assert.ok(depth < 0.2, `${depth.toFixed(2)} m deep 4 m out from the beach`);
    for (let k = -6; k <= 12; k += 2) {
      assert.ok(isDriveable(...at(k)), 'the beach and its shallows can be driven on');
      assert.ok(wadingDepth(...at(k)) < 0.4);
      const [x, z] = at(k);
      const slope = Math.abs(terrainHeight(x + dx * 2, z + dz * 2) - terrainHeight(x, z)) / 2;
      assert.ok(slope < 0.16, `the beach slopes ${slope.toFixed(2)}`);
    }
  }
  // The place on the map is on the beach, at the water's edge.
  const place = PLACES.find(p => p.id === 'rock-lake');
  assert.ok(Math.abs(terrainHeight(place.x, place.z) - ROCKTOWN.level) < 0.5);
  assert.ok(
    PLACES.some(p => p.id === 'rocktown') &&
      PLACES.some(p => p.id === 'rock-castle') &&
      PLACES.some(p => p.id === 'rock-falls'),
  );
  assert.ok(LOOKOUTS.some(lookout => lookout.id === 'rocktop'));
});

test('the off-roader drives the road and the easy tracks both ways, even steered carelessly', () => {
  for (const name of ['road', 'rock-loop', 'rock-top', 'rock-castle']) {
    const path = ways.find(([id]) => id === name)[1];
    for (const [way, route] of [
      ['out', path],
      ['back', back(path)],
    ]) {
      for (const options of [{ bias: way === 'out' ? 2 : -2 }, { zigzag: 2 }]) {
        const run = drive(route, options);
        const label = `${name} ${way} ${JSON.stringify(options)}`;
        assert.equal(run.problem, null, `${label}: ${run.problem}`);
        assert.ok(run.stopped < 1.5, `${label}: stood still for ${run.stopped.toFixed(1)} s`);
      }
    }
  }
});

test('the lorry pulls its trailer along the road and round the loop both ways', () => {
  for (const name of ['road', 'rock-loop']) {
    const path = ways.find(([id]) => id === name)[1];
    for (const route of [path, back(path)]) {
      const run = drive(route, { name: 'lorry', seconds: 900 });
      assert.equal(run.problem, null, `${name}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `${name}: stood still for ${run.stopped.toFixed(1)} s`);
      assert.ok(run.scraped < 0.3, `${name}: the trailer goes ${run.scraped.toFixed(2)} m into something`);
    }
  }
});

test('the off-roader, the tractor and the expedition truck drive the whole hard trail both ways, and the camper van one way', () => {
  for (const [name, routes] of [
    ['offroader', [crawl, back(crawl)]],
    ['tractor', [crawl, back(crawl)]],
    ['expedition', [crawl, back(crawl)]],
    ['van', [crawl]],
  ]) {
    for (const route of routes) {
      const run = drive(route, { name, seconds: 1200 });
      assert.equal(run.problem, null, `${name}: ${run.problem}`);
      // It drove all the way, no faster than cruising speed.
      assert.ok(run.seconds > crawl.length / 7, `${name} took ${run.seconds.toFixed(0)} s`);
    }
  }
});

test('every vehicle in the garage crosses the trestle and the causeway, which are shut at their ends', () => {
  const loop = track('rock-loop');
  for (const span of [trestle, causeway]) {
    const middle = span.deck.at(span.length / 2);
    const deck = spanHeight(middle.x, middle.z);
    assert.ok(span.length >= 60, `${span.id} is ${span.length.toFixed(0)} m long`);
    for (let s = 0; s <= span.length; s += 1) {
      const p = span.deck.at(s);
      assert.ok(onDeck(p.x, p.z, deck + 1), `${span.id} at ${s} m`);
    }
    for (const end of [0, span.length]) {
      const p = span.deck.at(end);
      assert.ok(
        Math.abs(spanHeight(p.x, p.z) - terrainHeight(p.x, p.z)) < 0.3,
        `${span.id} meets the ground at ${end} m`,
      );
    }
  }
  // The trestle stands high over the beck, the causeway low over the marsh pond.
  const over = trestle.deck.at(trestle.length / 2);
  const beck = ROCKTOWN.ravine.nearest(over.x, over.z).sample;
  assert.ok(spanHeight(over.x, over.z) - waterLevel(beck.x, beck.z) > 6, 'the trestle is high over the beck');
  const out = causeway.deck.at(causeway.length / 2);
  assert.equal(waterLevel(out.x, out.z), ROCKTOWN.marsh.level);
  assert.ok(spanHeight(out.x, out.z) - ROCKTOWN.marsh.level < 1, 'the causeway is low over the water');
  assert.ok(causeway.length > 110, `the causeway is ${causeway.length.toFixed(0)} m long`);
  // Where the ravine's bank comes up close under the trestle, it is solid from the ground up.
  let covered = 0;
  for (let s = 0; s <= trestle.length; s += 0.5) {
    for (const side of [-trestle.width / 2, 0, trestle.width / 2]) {
      const at = trestle.deck.at(s);
      const [x, z] = [at.x - at.dz * side, at.z + at.dx * side];
      const ground = terrainHeight(x, z);
      const top = spanHeight(x, z);
      if (top === null || top - ground > 3 || top - ground < 1.6) continue;
      const blocked = [...solid.near(x, z, 1, ground)].some(o => o.base === undefined && penetration(x, z, 0.5, o));
      assert.ok(blocked, `nothing stops a car on the bank under the trestle ${s.toFixed(1)} m along`);
      covered++;
    }
  }
  assert.ok(covered > 4, 'the banks come up under both ends of the trestle');
  for (const name of VEHICLES) {
    for (const span of [trestle, causeway]) {
      const route = stretch(loop, span.from - 30, span.to + 30);
      const run = drive(route, { name });
      assert.equal(run.problem, null, `${name} over ${span.id}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `${name} over ${span.id}: stood still for ${run.stopped.toFixed(1)} s`);
    }
  }
});

test('the rock town has trees and rocks of its own, none on a way, in a cleft, on the beach or by its fence', () => {
  // What the land put there itself, where it has taken the valley's away.
  const own = scenery.obstacles.filter(
    o => o.x !== undefined && rocktownTakes(o.x, o.z) && inRocktown(o.x, o.z) && !o.climb,
  );
  assert.ok(own.length > 150, `${own.length} trees and rocks`);
  for (const o of own) {
    const beyond = Math.hypot(o.x - ROCKTOWN.x, o.z - ROCKTOWN.z) - ROCKTOWN.radius;
    if (Math.hypot(o.x, o.z) > VALLEY_RADIUS + 30) assert.ok(beyond + o.radius < -5.5, 'clear of the fence');
    for (const t of tracks) assert.ok(!t.path.isNear(o.x, o.z, 5), `on ${t.id}`);
    assert.ok(!ROCKTOWN.road.isNear(o.x, o.z, 7), 'on the road');
    assert.ok(!ROCKTOWN.clefts.some(cleft => cleft.path.isNear(o.x, o.z, cleft.half)), 'in a cleft');
    assert.ok(Math.hypot(o.x - ROCKTOWN.beach.x, o.z - ROCKTOWN.beach.z) > 25, 'on the beach');
    assert.ok(Math.hypot(o.x - ROCKTOWN.castle.x, o.z - ROCKTOWN.castle.z) > ROCKTOWN.castle.top, 'on the castle rock');
    // Nor at the foot of a bank too steep to drive, where a car could be caught between the two.
    const h = terrainHeight(o.x, o.z);
    for (const reach of [3, 6, 9]) {
      for (let k = 0; k < 8; k++) {
        const [x, z] = [o.x + Math.cos((k * Math.PI) / 4) * reach, o.z + Math.sin((k * Math.PI) / 4) * reach];
        assert.ok(
          terrainHeight(x, z) <= h + 0.75 * reach + 0.5,
          `at the foot of a bank at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`,
        );
      }
    }
  }
  // No two stand so close that a car could be wedged between them.
  const near = createObstacleIndex(own);
  for (const o of own) {
    for (const other of near.near(o.x, o.z, 8)) {
      if (other === o || other.x === undefined) continue;
      const gap = Math.hypot(other.x - o.x, other.z - o.z) - o.radius - other.radius;
      assert.ok(gap > 5.5 || gap < 1, `a gap of ${gap.toFixed(1)} m at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
    }
  }
  assert.ok(AXIS.length > 0);
});

test('the rock town sounds as it should: water lapping at the beach and out on the causeway, the falls, no water up on the plateau', () => {
  assert.ok(samplePlace(ROCKTOWN.beach.x, ROCKTOWN.beach.z).sea > 0.3, 'the beach');
  assert.ok(samplePlace(causeway.x, causeway.z).sea > 0.3, 'out on the causeway');
  assert.ok(samplePlace(ROCKTOWN.falls.x, ROCKTOWN.falls.z).falls > 0.6, 'the falls');
  const plateau = samplePlace(...ROCKTOWN.at(100, 0));
  assert.ok(plateau.sea === 0 && plateau.falls === 0 && plateau.winter === 0, 'the plateau');
});

/** A vehicle from the garage standing at `spawn` ({ x, z, heading }), and a way to drive it for a while. */
function standing(name, spawn) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(spawn), name, wheels, { ...model.size });
  const world = createDrivingWorld(ride.state, { obstacles: solid, cropAt: landmarks.cropAt });
  ride.state.y = drivingHeight(spawn.x, spawn.z);
  stepRide(ride, {}, STEP, world, { held: true });
  return {
    ride,
    drive(input, seconds, watch) {
      for (let i = 0; i < 60 * seconds; i++) {
        stepRide(ride, input, STEP, world);
        watch?.(ride);
      }
    },
  };
}

test('a rail along the edge of the plateau stops a car driven at the top of the scarp or of a cleft, from end to end', () => {
  // It runs along the top of the scarp out to the land's fence at both ends, and in along the
  // rims of the clefts to where their walls are low.
  const posts = ROCK_RAILS.flat();
  assert.ok(posts.length > 900, `${posts.length} posts`);
  const atFence = ROCK_RAILS.flatMap(line => [line[0], line.at(-1)]).filter(
    p => Math.hypot(p.x - ROCKTOWN.x, p.z - ROCKTOWN.z) > ROCKTOWN.radius - 1,
  );
  assert.equal(atFence.length, 2, 'the rail meets the fence at both ends of the scarp');
  for (const line of ROCK_RAILS) {
    for (let k = 1; k < line.length; k++) {
      assert.ok(Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z) < 3.3, 'its posts are close together');
    }
  }
  // Nothing of the land's own stands within a car's width of it.
  for (const o of scenery.obstacles.filter(o => o.x !== undefined && inRocktown(o.x, o.z) && rocktownTakes(o.x, o.z))) {
    for (const p of posts)
      assert.ok(Math.hypot(o.x - p.x, o.z - p.z) - o.radius > 5.5 || Math.hypot(o.x - p.x, o.z - p.z) - o.radius < 1);
  }
  // From the plateau, straight at the edge, at cruising speed and flat out: it stops at the rail.
  for (const line of ROCK_RAILS) {
    for (let k = 6; k < line.length - 6; k += 37) {
      const [p, q] = [line[k - 1], line[k + 1]];
      const length = Math.hypot(q.x - p.x, q.z - p.z);
      const [nx, nz] = [-(q.z - p.z) / length, (q.x - p.x) / length];
      const at = line[k];
      const high =
        terrainHeight(at.x + nx * 15, at.z + nz * 15) > terrainHeight(at.x - nx * 15, at.z - nz * 15) ? 1 : -1;
      const spawn = { x: at.x + nx * 15 * high, z: at.z + nz * 15 * high, heading: headingOf(-nx * high, -nz * high) };
      for (const input of [{ cruise: true }, { forward: true }]) {
        const { ride, drive } = standing('offroader', spawn);
        const top = ride.state.y;
        let [lowest, furthest] = [top, Infinity];
        drive(input, 8, ({ state }) => {
          lowest = Math.min(lowest, state.y);
          furthest = Math.min(furthest, ((state.x - at.x) * nx + (state.z - at.z) * nz) * high);
        });
        const where = `at (${at.x.toFixed(0)}, ${at.z.toFixed(0)})`;
        assert.ok(furthest > 0.5, `${where}: through the rail`);
        assert.ok(top - lowest < 6, `${where}: ${(top - lowest).toFixed(1)} m down`);
      }
    }
  }
});

test('a car driven at the walls of a cleft from its floor is stopped, not thrown, and can back away', () => {
  for (const name of ['offroader', 'tractor']) {
    for (const cleft of ROCKTOWN.clefts) {
      for (let s = 30; s < cleft.path.length - 40; s += 50) {
        const p = cleft.path.at(s);
        for (const side of [-1, 1]) {
          const to = { x: -p.dz * side, z: p.dx * side };
          const spawn = {
            x: p.x + to.x * (cleft.half - 8),
            z: p.z + to.z * (cleft.half - 8),
            heading: headingOf(to.x, to.z),
          };
          const { ride, drive } = standing(name, spawn);
          let air = 0;
          drive({ forward: true }, 6, ({ chassis }) => (air = Math.max(air, chassis.air)));
          const where = `the ${name} at the ${cleft.id} cleft's wall ${s} m up`;
          assert.ok(air < 0.5, `${where}: ${air.toFixed(1)} s in the air`);
          const from = { x: ride.state.x, z: ride.state.z };
          drive({ backward: true }, 5);
          assert.ok(Math.hypot(ride.state.x - from.x, ride.state.z - from.z) > 3, `${where}: can't back away`);
        }
      }
    }
  }
});
