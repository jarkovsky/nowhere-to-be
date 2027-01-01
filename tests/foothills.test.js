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
import { besideFarRoad } from '../src/world/farlands.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  FOOTHILLS,
  GRAVEL_HALF_WIDTH,
  LOOKOUTS,
  OUTER_ROAD,
  PADS,
  PLACES,
  RIVERS,
  SPANS,
  TRACKS,
  VALLEY_RADIUS,
  inFoothills,
  insideFence,
  winterness,
} from '../src/world/layout.js';
import { FOOT_RAIL_GRADE } from '../src/world/heightfield.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { FOOT_RAILS, LINESIDE, foothillsTakes } from '../src/world/foothills.js';
import {
  FORDS,
  drivingHeight,
  footRailLevel,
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
const { railway, station, crossings, tunnels, viaduct, dam } = FOOTHILLS;
const tracks = TRACKS.filter(track => track.laid === 'foothills');
const bridge = SPANS.find(span => span.id === 'foot-bridge');
/** The roads and every track, by name. */
const ways = [
  ['road', FOOTHILLS.road],
  ['street', FOOTHILLS.street],
  ['foot-loop', FOOTHILLS.loop],
  ...tracks.map(t => [t.id, t.path]),
];
const roads = ['road', 'street', 'foot-loop'];

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());
/** The stretch of a path from `from` to `to` metres along it, as a path of its own. */
function stretch(path, from, to) {
  const points = [];
  for (let s = Math.max(0, from); s <= Math.min(path.length, to); s += 2) points.push([path.at(s).x, path.at(s).z]);
  return createPath(points);
}
/** The height of a way at a point: the bridge's deck on the loop, the ground elsewhere. */
const wayHeight = (name, x, z) => {
  const deck = spanHeight(x, z);
  return deck !== null && name === 'foot-loop' ? deck : drivingHeight(x, z, -Infinity);
};
/** How far a point is from the segment from `a` to `b`. */
function segmentDistance(p, a, b) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}
/** Whether the segment from `p` to `q` crosses the one from `a` to `b`. */
function segmentsCross(p, q, a, b) {
  const side = (o, u, v) => Math.sign((u.x - o.x) * (v.z - o.z) - (u.z - o.z) * (v.x - o.x));
  return side(p, q, a) !== side(p, q, b) && side(a, b, p) !== side(a, b, q);
}
/** How far along the line two points on it are, the short way round. */
const apart = (s, t) => railway.apart(s, t);
const inTunnelOrViaduct = s => s > tunnels[0].from - 1 && s < tunnels[1].to + 1;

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
 * game. Reports how far it got, the longest it stood still and how far the trailer went into anything.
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

test('the foothills lie beyond the valley in the south-west, joined to it only where the road goes in', () => {
  const apartFrom = Math.hypot(FOOTHILLS.x, FOOTHILLS.z);
  assert.ok(apartFrom > VALLEY_RADIUS + 100 && apartFrom < VALLEY_RADIUS + FOOTHILLS.radius - 20);
  assert.ok(FOOTHILLS.x - FOOTHILLS.radius > -1480 && FOOTHILLS.z + FOOTHILLS.radius < 1578, 'on the fine grid');
  const start = FOOTHILLS.road.at(0);
  assert.ok(OUTER_ROAD.nearest(start.x, start.z).distance < 1, 'its road leaves the outer road');
  const bearing = ((Math.atan2(start.z, start.x) * 180) / Math.PI + 360) % 360;
  assert.ok(bearing > 128 && bearing < 138, `its road leaves the outer road at ${bearing.toFixed(0)}°`);
  for (const [name, path] of ways) {
    for (const p of path.samples) assert.ok(insideFence(p.x, p.z, 8), `${name} at ${p.s.toFixed(0)} m`);
  }
  for (const p of railway.samples) assert.ok(inFoothills(p.x, p.z, 60), `the line at ${p.s.toFixed(0)} m`);
  // The only way between the valley and the land is where their fences overlap, which the road goes through,
  // and the only other way out of it is the road to the rainforest (see farlands.test.js).
  let closed = 0;
  for (let k = 0; k < 720; k++) {
    const angle = (k / 720) * Math.PI * 2;
    const [x, z] = [
      FOOTHILLS.x + Math.cos(angle) * (FOOTHILLS.radius + 3),
      FOOTHILLS.z + Math.sin(angle) * (FOOTHILLS.radius + 3),
    ];
    if (Math.hypot(x, z) < VALLEY_RADIUS || besideFarRoad(x, z, 14)) continue;
    assert.equal(isDriveable(x, z), false, `out past the fence at ${((angle * 180) / Math.PI).toFixed(1)}°`);
    closed++;
  }
  assert.ok(closed > 600, 'the fence goes almost all the way round');
  for (const place of ['foothills', 'foot-dam', 'foot-station', 'foot-chateau', 'foot-mill', 'foot-quarry']) {
    const at = PLACES.find(p => p.id === place);
    assert.ok(at && inFoothills(at.x, at.z, 20), place);
  }
  assert.ok(LOOKOUTS.some(lookout => lookout.id === 'foot-view'));
  // It is autumn there: the winter stops at the valley fence.
  for (let a = 0; a < Math.PI * 2; a += 0.3) {
    for (const d of [0, 200, 400]) {
      const [x, z] = [FOOTHILLS.x + Math.cos(a) * d, FOOTHILLS.z + Math.sin(a) * d];
      if (Math.hypot(x, z) > VALLEY_RADIUS + 40) assert.equal(winterness(x, z), 0);
    }
  }
});

test('the railway is a closed loop of 2 to 2.6 km, never steeper than the train can climb and never sharper than 70 m', () => {
  assert.ok(railway.closed && railway.length > 2000 && railway.length < 2600, `${railway.length.toFixed(0)} m`);
  assert.ok(FOOTHILLS.railTightest >= 70, `its tightest curve is ${FOOTHILLS.railTightest.toFixed(0)} m round`);
  assert.ok(FOOT_RAIL_GRADE <= 0.025);
  for (let s = 0; s < railway.length; s += 2) {
    const grade = Math.abs(footRailLevel(s + 10) - footRailLevel(s)) / 10;
    assert.ok(grade <= 0.025, `the line climbs ${grade.toFixed(3)} at ${s} m`);
  }
  // Its bed lies level across and at the rails' height, but under the viaduct and in the tunnels.
  for (let s = 0; s < railway.length; s += 3) {
    if (inTunnelOrViaduct(s)) continue;
    const level = footRailLevel(s);
    for (const side of [-1.6, 0, 1.6]) {
      const p = railway.offset(s, side);
      assert.ok(Math.abs(terrainHeight(p.x, p.z) - level) < 0.25, `the bed at ${s} m, ${side} m out`);
    }
  }
  // The station: a straight, level stretch 70 m long.
  assert.ok(station.to - station.from >= 70);
  const first = railway.at(station.from);
  for (let s = station.from; s <= station.to; s += 1) {
    const p = railway.at(s);
    assert.ok(p.dx * first.dx + p.dz * first.dz > 0.9999, `the station is straight at ${s.toFixed(0)} m`);
    assert.ok(Math.abs(footRailLevel(s) - footRailLevel(station.from)) < 0.05, 'and level');
  }
});

test('the line goes through two spurs in tunnels and over the gorge between them on a viaduct', () => {
  assert.equal(tunnels.length, 2);
  for (const { from, to } of tunnels) {
    assert.ok(to - from >= 45 && to - from <= 70, `a tunnel ${(to - from).toFixed(0)} m long`);
    // The hill is whole between the portals, well over the rails.
    for (let s = from + 4; s <= to - 4; s += 2) {
      const p = railway.at(s);
      for (const side of [-3, 0, 3]) {
        const q = railway.offset(s, side);
        assert.ok(terrainHeight(q.x, q.z) - footRailLevel(s) > 7, `over the tunnel at ${s.toFixed(0)} m`);
      }
      assert.ok(p);
    }
    // The line runs straight and level into each portal.
    const a = railway.at(from - 20);
    for (let s = from - 20; s <= to + 20; s += 2) {
      const p = railway.at(s);
      assert.ok(p.dx * a.dx + p.dz * a.dz > 0.9999, `straight to the portals at ${s.toFixed(0)} m`);
    }
  }
  assert.ok(viaduct.to - viaduct.from >= 90, `the viaduct is ${(viaduct.to - viaduct.from).toFixed(0)} m long`);
  // Its deck leaves each portal clear of the ground beneath it.
  for (let s = viaduct.from; s <= viaduct.to; s += 1) {
    for (const side of [-3, 0, 3]) {
      const q = railway.offset(s, side);
      assert.ok(footRailLevel(s) - terrainHeight(q.x, q.z) > 1.2, `the ground under the viaduct at ${s.toFixed(0)} m`);
    }
  }
  // It crosses the stream well above it.
  const stream = RIVERS.find(river => river.id === 'foot-stream').path;
  let over = null;
  for (let s = viaduct.from; s <= viaduct.to; s += 0.5) {
    const p = railway.at(s);
    const d = stream.nearest(p.x, p.z).distance;
    if (!over || d < over.d) over = { d, s, p };
  }
  assert.ok(over.d < 3, 'the stream runs under the viaduct');
  const water = waterLevel(over.p.x, over.p.z);
  assert.ok(footRailLevel(over.s) - water >= 9, `${(footRailLevel(over.s) - water).toFixed(1)} m over the stream`);
  // Nowhere else does the stream come near the line.
  for (const p of stream.samples) {
    const { s, distance } = railway.nearest(p.x, p.z);
    if (!(s > viaduct.from && s < viaduct.to)) assert.ok(distance > 20, `the stream by the line at ${s.toFixed(0)} m`);
  }
});

test('the roads cross the line at three level crossings, square on, with straight level road either side', () => {
  assert.equal(crossings.length, 3);
  for (const crossing of crossings) {
    const { s, roadS, path } = crossing;
    const rail = railway.at(s);
    const road = path.at(roadS);
    assert.ok(Math.hypot(rail.x - road.x, rail.z - road.z) < 1, `${crossing.road} meets the line`);
    assert.ok(Math.abs(rail.dx * road.dx + rail.dz * road.dz) < 0.2, `${crossing.road} crosses square on`);
    const level = footRailLevel(s);
    for (let along = -25; along <= 25; along += 1) {
      const p = path.at(roadS + along);
      assert.ok(p.dx * road.dx + p.dz * road.dz > 0.999, `${crossing.road} is straight ${along} m from the line`);
      assert.ok(Math.abs(drivingHeight(p.x, p.z) - level) < 0.2, `${crossing.road} is level ${along} m from the line`);
    }
  }
});

test('the dam stands across the valley, its crest level and 9 m wide with the road along it, the reservoir behind', () => {
  const { from, to, crest, width } = dam;
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  assert.ok(length >= 100 && length <= 120, `the dam is ${length.toFixed(0)} m long`);
  assert.equal(width, 9);
  for (let c = dam.c0; c <= dam.c1; c += 2) {
    for (const off of [-4, 0, 4]) {
      if (Math.abs(c) > dam.c1 - 10 && off) continue;
      const [x, z] = FOOTHILLS.at(dam.a + off, c);
      assert.ok(Math.abs(terrainHeight(x, z) - crest) < 0.15, `the crest at ${c} m, ${off} m across`);
    }
    // In front of it the gorge 11 to 13 m down, but at its ends, where it meets the spurs; behind it
    // the water 1.5 m down.
    const below = terrainHeight(...FOOTHILLS.at(dam.a - dam.flat / 2 - 10, c));
    if (Math.abs(c) < dam.c1 - 10)
      assert.ok(crest - below > 10, `${(crest - below).toFixed(1)} m down on the dry side`);
    assert.equal(waterLevel(...FOOTHILLS.at(dam.a + 16, c)), FOOTHILLS.level);
  }
  assert.ok(Math.abs(crest - FOOTHILLS.level - 1.5) < 0.01);
  const foot = terrainHeight(...FOOTHILLS.at(dam.a - dam.flat / 2 - 12, 0));
  assert.ok(crest - foot >= 11 && crest - foot <= 13.5, `the dam is ${(crest - foot).toFixed(1)} m high`);
  // The road runs along the middle of the crest from end to end.
  for (let c = dam.c0; c <= dam.c1; c += 2) {
    const [x, z] = FOOTHILLS.at(dam.a, c);
    assert.ok(FOOTHILLS.loop.nearest(x, z).distance < 0.5, `the road on the crest at ${c} m`);
  }
  // Water only behind the dam.
  for (let c = dam.c0; c <= dam.c1; c += 4) {
    const [x, z] = FOOTHILLS.at(dam.a - 20, c);
    assert.ok(waterLevel(x, z) < FOOTHILLS.level - 5, `water in front of the dam at ${c} m`);
  }
  const middle = FOOTHILLS.spot(FOOTHILLS.lake.a, FOOTHILLS.lake.c);
  assert.ok(FOOTHILLS.level - terrainHeight(middle.x, middle.z) > 3, 'the reservoir is deep in the middle');
});

test('the stream fords are shallow, and the roofed bridge carries the road over it, shut at its ends', () => {
  const own = FORDS.filter(ford => ford.river.id.startsWith('foot'));
  assert.ok(own.length >= 1, `${own.length} fords`);
  for (const ford of own) {
    assert.ok(wadingDepth(ford.x, ford.z) < 0.45, `${wadingDepth(ford.x, ford.z).toFixed(2)} m deep at the ford`);
  }
  assert.equal(bridge.style, 'covered');
  assert.ok(bridge.length >= 24, `the bridge is ${bridge.length.toFixed(0)} m long`);
  assert.equal(bridge.width, 5.5);
  const middle = bridge.deck.at(bridge.length / 2);
  const deck = spanHeight(middle.x, middle.z);
  for (let s = 0; s <= bridge.length; s += 1) {
    const p = bridge.deck.at(s);
    assert.ok(onDeck(p.x, p.z, deck + 1), `on the deck at ${s} m`);
  }
  for (const end of [0, bridge.length]) {
    const p = bridge.deck.at(end);
    assert.ok(
      Math.abs(spanHeight(p.x, p.z) - terrainHeight(p.x, p.z)) < 0.3,
      `the bridge meets the ground at ${end} m`,
    );
  }
  // Nothing solid over the deck below 4.6 m.
  for (let s = 0; s <= bridge.length; s += 1) {
    const p = bridge.deck.at(s);
    for (const obstacle of solid.near(p.x, p.z, 3, deck + 2)) {
      if (obstacle.ax === undefined) assert.ok(obstacle.base === undefined || obstacle.base > deck + 4.6);
    }
  }
  for (const name of VEHICLES) {
    const route = stretch(FOOTHILLS.loop, bridge.from - 30, bridge.to + 30);
    for (const way of [route, back(route)]) {
      const run = drive(way, { name });
      assert.equal(run.problem, null, `${name} over the bridge: ${run.problem}`);
    }
  }
});

test('every site is level, and every field clear of the roads, the tracks, the water and the line', () => {
  for (const pad of PADS.filter(p => p.laid === 'foothills')) {
    const middle = terrainHeight(pad.x, pad.z);
    for (let k = 0; k < 8; k++) {
      const t = (k * Math.PI) / 4;
      // As far out as a site in a box is by its own width and depth, and the way it is turned.
      const { halfX, halfZ, rotation } = pad.box ?? { halfX: pad.radius, halfZ: pad.radius, rotation: 0 };
      const [across, out] = [Math.cos(t) * halfX * 0.8, Math.sin(t) * halfZ * 0.8];
      const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
      const [x, z] = [pad.x + across * cos + out * sin, pad.z - across * sin + out * cos];
      assert.ok(Math.abs(terrainHeight(x, z) - middle) < 0.3, `the site at ${pad.x.toFixed(0)}, ${pad.z.toFixed(0)}`);
    }
  }
  // The chateau's knoll: its top level, 60 by 40 m, 8 m above the square.
  const knoll = FOOTHILLS.chateau;
  const top = terrainHeight(knoll.x, knoll.z);
  assert.ok(Math.abs(top - terrainHeight(FOOTHILLS.square.x, FOOTHILLS.square.z) - 8) < 1.5, 'the knoll is 8 m up');
  for (const [lx, lz] of [
    [-26, -16],
    [26, -16],
    [-26, 16],
    [26, 16],
  ]) {
    const [cos, sin] = [Math.cos(knoll.rotation), Math.sin(knoll.rotation)];
    const [x, z] = [knoll.x + lx * cos + lz * sin, knoll.z - lx * sin + lz * cos];
    assert.ok(Math.abs(terrainHeight(x, z) - top) < 0.4, `the knoll's top at ${lx}, ${lz}`);
  }
  // The quarry: a level yard and floor, a ramp up to the upper terrace 7 m higher.
  const { quarry } = FOOTHILLS;
  const at = (u, v) => terrainHeight(...FOOTHILLS.at(...quarry.point(u, v)));
  const floor = at(-20, 0);
  for (const [u, v] of [
    [-34, -18],
    [-4, 18],
    [4, -20],
    [20, 0],
    [36, 20],
  ])
    assert.ok(Math.abs(at(u, v) - floor) < 0.3, `the quarry floor at ${u}, ${v}`);
  for (const [u, v] of [
    [45, -28],
    [55, 0],
    [61, 25],
  ])
    assert.ok(Math.abs(at(u, v) - floor - 7) < 0.3, `the upper terrace at ${u}, ${v}`);
  // The fields.
  assert.ok(FOOTHILLS.plots.length >= 6 && FOOTHILLS.plots.length <= 8);
  for (const kind of ['hay', 'grain', 'rape', 'orchard'])
    assert.ok(
      FOOTHILLS.plots.some(plot => plot.kind === kind),
      kind,
    );
  for (const plot of FOOTHILLS.plots) {
    const [w, l] = [plot.c1 - plot.c0, plot.a1 - plot.a0];
    assert.ok(Math.min(w, l) >= 55 && Math.max(w, l) <= 110, `${plot.id} is ${w} by ${l} m`);
    for (let lx = plot.x0; lx <= plot.x1; lx += 3) {
      for (let lz = plot.z0; lz <= plot.z1; lz += 3) {
        const { x, z } = FOOTHILLS.fieldPoint(lx, lz);
        for (const [name, path] of ways) assert.ok(!path.isNear(x, z, 6), `${name} crosses ${plot.id}`);
        assert.ok(!railway.isNear(x, z, 8), `the line crosses ${plot.id}`);
        assert.ok(waterLevel(x, z) < terrainHeight(x, z), `water in ${plot.id}`);
      }
    }
  }
});

test('nothing solid stands within 3 m of a track or 4.5 m of a road', () => {
  for (const [name, path] of ways) {
    const road = roads.includes(name);
    const half = road ? GRAVEL_HALF_WIDTH + 1.5 : 3;
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      const level = wayHeight(name, p.x, p.z);
      // The dam's rails stand at the edges of its crest, as parapets do.
      const { a, c } = FOOTHILLS.local(p.x, p.z);
      const onDam = Math.abs(a - dam.a) < 2 && c > dam.c0 - 16 && c < dam.c1 + 16;
      for (const obstacle of solid.near(p.x, p.z, half + 2)) {
        if (obstacle.base !== undefined && level + 1 <= obstacle.base) continue;
        if (obstacle.top !== undefined && level >= obstacle.top) continue;
        if (obstacle.climb) continue;
        const byBridge = SPANS.some(span => {
          const { s: along, distance } = span.deck.nearest(p.x, p.z);
          return distance < 6 && along > -1 && along < span.length + 1;
        });
        if ((byBridge || onDam) && obstacle.ax !== undefined) continue;
        assert.equal(penetration(p.x, p.z, road ? 4.5 : half, obstacle), null, `${name}: blocked ${s} m along`);
      }
    }
  }
});

test('its roads and tracks climb gently and lie level from side to side', () => {
  for (const [name, path] of ways) {
    for (let s = 3; s < path.length - 9; s += 1) {
      const [a, b] = [path.at(s), path.at(s + 6)];
      const grade = Math.abs(wayHeight(name, b.x, b.z) - wayHeight(name, a.x, a.z)) / 6;
      assert.ok(grade < 0.2, `${name} climbs ${grade.toFixed(2)} at ${s} m`);
      const lean =
        Math.abs(
          wayHeight(name, a.x - a.dz * 1.2, a.z + a.dx * 1.2) - wayHeight(name, a.x + a.dz * 1.2, a.z - a.dx * 1.2),
        ) / 2.4;
      assert.ok(lean < 0.2, `${name} leans ${lean.toFixed(2)} at ${s} m`);
    }
  }
  const loop = FOOTHILLS.loop.length;
  assert.ok(loop > 2200 && loop < 2800, `the road round the basin is ${loop.toFixed(0)} m`);
  const old = FOOTHILLS.oldLine.length;
  assert.ok(old > 350 && old < 450, `the old line is ${old.toFixed(0)} m`);
});

test('the off-roader drives the roads and every track both ways, even steered carelessly', () => {
  for (const [name, path] of ways) {
    for (const [way, route] of [
      ['out', path],
      ['back', back(path)],
    ]) {
      const careless = roads.includes(name) ? [{ bias: way === 'out' ? 2 : -2 }, { zigzag: 2 }] : [{ zigzag: 1 }];
      for (const options of careless) {
        const run = drive(route, options);
        const label = `${name} ${way} ${JSON.stringify(options)}`;
        assert.equal(run.problem, null, `${label}: ${run.problem}`);
        assert.ok(run.stopped < 1.5, `${label}: stood still for ${run.stopped.toFixed(1)} s`);
      }
    }
  }
});

test('the lorry pulls its trailer along the road in, the street and round the basin both ways, and up into the quarry', () => {
  for (const name of [...roads, 'foot-quarry']) {
    const path = ways.find(([id]) => id === name)[1];
    for (const route of [path, back(path)]) {
      const run = drive(route, { name: 'lorry', seconds: 1200 });
      assert.equal(run.problem, null, `${name}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `${name}: stood still for ${run.stopped.toFixed(1)} s`);
      assert.ok(run.scraped < 0.3, `${name}: the trailer goes ${run.scraped.toFixed(2)} m into something`);
    }
  }
});

test('no car gets on to the line but at a crossing: driven at it from either side all the way round, it is stopped', () => {
  let tried = 0;
  for (let s = 0; s < railway.length; s += 10) {
    if (inTunnelOrViaduct(s) || crossings.some(crossing => apart(s, crossing.s) < 20)) continue;
    for (const side of [-1, 1]) {
      const p = railway.at(s);
      const out = railway.offset(s, side * 16);
      if (!isDriveable(out.x, out.z) || waterLevel(out.x, out.z) > terrainHeight(out.x, out.z)) continue;
      const spawn = { x: out.x, z: out.z, heading: headingOf(p.x - out.x, p.z - out.z) };
      const { ride, drive: go } = standing('offroader', spawn);
      let nearest = Infinity;
      go({ forward: true }, 10, ({ state }) => {
        nearest = Math.min(nearest, railway.nearest(state.x, state.z).distance);
      });
      assert.ok(nearest > 3.5, `on to the line at ${s} m from the ${side < 0 ? 'left' : 'right'}`);
      assert.ok(ride);
      tried++;
    }
  }
  assert.ok(tried > 250, `${tried} tries`);
  // The fences either side leave the line open only at the crossings.
  for (const line of LINESIDE) {
    for (let k = 1; k < line.length; k++)
      assert.ok(Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z) < 3.3, 'posts close together');
  }
  // Driven along the bed towards an outer portal, or beside the fence, a car stops at the fence
  // across the cutting, short of the portal's face.
  for (const [face, toward] of [
    [tunnels[0].from, 1],
    [tunnels[1].to, -1],
  ]) {
    for (const side of [0, 3.5, 8.5, -8.5]) {
      const start = railway.offset(face - toward * 30, side);
      const ahead = railway.at(face);
      const { ride, drive: go } = standing('offroader', {
        ...start,
        heading: headingOf(ahead.x - start.x, ahead.z - start.z),
      });
      let air = 0;
      go({ forward: true }, 12, ({ chassis }) => (air = Math.max(air, chassis.air)));
      const { s } = railway.nearest(ride.state.x, ride.state.z);
      assert.ok((face - s) * toward > 1.5, `at the portal at ${face.toFixed(0)} m, ${side} m out: ${s.toFixed(1)}`);
      assert.ok(air < 0.3, `in the air by the portal at ${face.toFixed(0)} m`);
    }
  }
});

test('a rail stops a car driven at an edge from the high side, at cruise and flat out', () => {
  assert.ok(FOOT_RAILS.length >= 2);
  for (const line of FOOT_RAILS) {
    for (let k = 1; k < line.length; k++) {
      assert.ok(Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z) < 3.3, 'posts close together');
    }
  }
  const [left, right] = FOOT_RAILS;
  // Across the dam's crest at either rail.
  for (let c = dam.c0 + 6; c <= dam.c1 - 6; c += 20) {
    for (const [side, rail] of [
      [-1, left],
      [1, right],
    ]) {
      const middle = FOOTHILLS.spot(dam.a, c);
      const [dx, dz] = FOOTHILLS.along(side, 0);
      for (const input of [{ cruise: true }, { forward: true }]) {
        const { ride, drive: go } = standing('offroader', { ...middle, heading: headingOf(dx, dz) });
        go(input, 10);
        const { a } = FOOTHILLS.local(ride.state.x, ride.state.z);
        assert.ok(Math.abs(a - dam.a) < dam.width / 2, `off the crest at ${c} m`);
        assert.ok(Math.abs(ride.state.y - dam.crest) < 1.5, `down off the crest at ${c} m`);
      }
      assert.ok(rail.length > 30);
    }
  }
  // Everywhere else: from 15 m back on the high side, straight at it.
  for (const line of FOOT_RAILS.slice(2)) {
    for (let k = 4; k < line.length - 4; k += 9) {
      const [p, q] = [line[k - 1], line[k + 1]];
      const length = Math.hypot(q.x - p.x, q.z - p.z);
      const [nx, nz] = [-(q.z - p.z) / length, (q.x - p.x) / length];
      const at = line[k];
      const high = terrainHeight(at.x + nx * 6, at.z + nz * 6) > terrainHeight(at.x - nx * 6, at.z - nz * 6) ? 1 : -1;
      const spawn = { x: at.x + nx * 15 * high, z: at.z + nz * 15 * high, heading: headingOf(-nx * high, -nz * high) };
      // Only from ground a car could have stopped on.
      const ground = terrainHeight(spawn.x, spawn.z);
      const rough = [0, 1, 2, 3, 4, 5, 6, 7].some(k => {
        const [x, z] = [spawn.x + Math.cos((k * Math.PI) / 4) * 3, spawn.z + Math.sin((k * Math.PI) / 4) * 3];
        return Math.abs(terrainHeight(x, z) - ground) > 1.5;
      });
      const touching = [...solid.near(spawn.x, spawn.z, 5)].some(o => penetration(spawn.x, spawn.z, 3, o));
      if (!isDriveable(spawn.x, spawn.z) || rough || touching) continue;
      for (const input of [{ cruise: true }, { forward: true }]) {
        const { drive: go } = standing('offroader', spawn);
        let [nearest, through, round, air] = [Infinity, false, false, 0];
        let last = { x: spawn.x, z: spawn.z };
        /** Which side of the rail a point is, by the way the rail runs about its nearest post. */
        const sideOf = point => {
          let [distance, nearest] = [Infinity, 0];
          for (let j = 1; j < line.length; j++) {
            const apart = segmentDistance(point, line[j - 1], line[j]);
            if (apart < distance) [distance, nearest] = [apart, j];
          }
          const [a, b] = [line[Math.max(0, nearest - 4)], line[Math.min(line.length - 1, nearest + 3)]];
          const side = Math.sign((b.x - a.x) * (point.z - line[nearest].z) - (b.z - a.z) * (point.x - line[nearest].x));
          return { distance, side };
        };
        const start = sideOf(spawn).side;
        // Pushed along the rail it may run on beside it, downhill as well, but it never crosses it,
        // goes round its end or comes up against it closer than half the car's width, and is never
        // thrown.
        go(input, 10, ({ state, chassis }) => {
          const { distance, side } = sideOf(state);
          nearest = Math.min(nearest, distance);
          if (distance < 6 && side !== start) round = true;
          for (let j = 1; j < line.length; j++) through ||= segmentsCross(last, state, line[j - 1], line[j]);
          last = { x: state.x, z: state.z };
          air = Math.max(air, chassis.air);
        });
        const where = `at (${at.x.toFixed(0)}, ${at.z.toFixed(0)})`;
        assert.ok(!through && !round && nearest > 0.5, `${where}: through the rail`);
        assert.ok(air < 0.5, `${where}: ${air.toFixed(1)} s in the air`);
      }
    }
  }
});

test('a car driven at the dam, the quarry faces or the spurs from below is stopped, not thrown, and can back away', () => {
  const spawns = [];
  // At the dam's dry face from the gorge.
  for (let c = dam.c0 + 10; c <= dam.c1 - 10; c += 25) {
    const at = FOOTHILLS.spot(dam.a - 30, c);
    spawns.push({ where: `the dam at ${c} m`, ...at, heading: headingOf(...FOOTHILLS.along(1, 0)) });
  }
  // At the quarry's faces from its floor and its upper terrace.
  const { quarry } = FOOTHILLS;
  const toward = (u, v, du, dv) => {
    const [a, c] = quarry.point(u, v);
    const [b, d] = quarry.point(u + du, v + dv);
    return { ...FOOTHILLS.spot(a, c), heading: headingOf(...FOOTHILLS.along(b - a, d - c)) };
  };
  spawns.push({ where: 'the quarry face to the left', ...toward(20, 12, 0, 1) });
  spawns.push({ where: 'the quarry face to the right', ...toward(20, -12, 0, -1) });
  spawns.push({ where: 'the upper terrace from below', ...toward(28, 5, 1, 0) });
  spawns.push({ where: 'the quarry back face', ...toward(55, 0, 1, 0) });
  // At the spurs' walls from the floor of the gorge.
  for (const [c, way] of [
    [30, 1],
    [-28, -1],
  ]) {
    const at = FOOTHILLS.spot(200, c);
    spawns.push({ where: `the spur at ${c} m`, ...at, heading: headingOf(...FOOTHILLS.along(0, way)) });
  }
  for (const name of ['offroader', 'tractor']) {
    for (const spawn of spawns) {
      const { ride, drive: go } = standing(name, spawn);
      let air = 0;
      go({ forward: true }, 10, ({ chassis }) => (air = Math.max(air, chassis.air)));
      assert.ok(air < 0.5, `the ${name} at ${spawn.where}: ${air.toFixed(1)} s in the air`);
      const from = { x: ride.state.x, z: ride.state.z };
      go({ backward: true }, 6);
      assert.ok(Math.hypot(ride.state.x - from.x, ride.state.z - from.z) > 3, `the ${name} at ${spawn.where}: stuck`);
    }
  }
});

test('the chateau knoll is driven at harmlessly from every side: the car is not thrown, and is stopped by the balustrade round the chateau', () => {
  const { chateau } = FOOTHILLS;
  for (let k = 0; k < 8; k++) {
    const turn = (k * Math.PI) / 4;
    const spawn = { x: chateau.x + Math.cos(turn) * 60, z: chateau.z + Math.sin(turn) * 60 };
    if (!isDriveable(spawn.x, spawn.z) || waterLevel(spawn.x, spawn.z) > terrainHeight(spawn.x, spawn.z)) continue;
    const { ride, drive: go } = standing('offroader', {
      ...spawn,
      heading: headingOf(-Math.cos(turn), -Math.sin(turn)),
    });
    let air = 0;
    go({ cruise: true }, 10, ({ chassis }) => (air = Math.max(air, chassis.air)));
    assert.ok(air < 0.5, `from ${k}: ${air.toFixed(1)} s in the air`);
    // The chateau stands on the top, inside its balustrade, so a car driven at it stops short of it.
    assert.ok(Math.hypot(ride.state.x - spawn.x, ride.state.z - spawn.z) > 5, `from ${k}: held up`);
  }
});

test('the foothills have trees, hedges and rocks of their own, none on a way, a field or a site, nor by the fence', () => {
  const own = scenery.obstacles.filter(
    o => o.x !== undefined && foothillsTakes(o.x, o.z) && inFoothills(o.x, o.z) && !o.climb,
  );
  assert.ok(own.length > 250, `${own.length} trees and rocks`);
  for (const o of own) {
    const beyond = Math.hypot(o.x - FOOTHILLS.x, o.z - FOOTHILLS.z) - FOOTHILLS.radius;
    if (Math.hypot(o.x, o.z) > VALLEY_RADIUS + 30) assert.ok(beyond + o.radius < -5.5, 'clear of the fence');
    for (const t of tracks) assert.ok(!t.path.isNear(o.x, o.z, 5), `on ${t.id}`);
    for (const path of [FOOTHILLS.road, FOOTHILLS.street, FOOTHILLS.loop])
      assert.ok(!path.isNear(o.x, o.z, 7), 'on a road');
    assert.ok(!railway.isNear(o.x, o.z, 10), 'by the line');
    assert.equal(FOOTHILLS.plotAt(o.x, o.z), null, 'in a field');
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
  const near = createObstacleIndex(own);
  for (const o of own) {
    for (const other of near.near(o.x, o.z, 8)) {
      if (other === o || other.x === undefined) continue;
      const gap = Math.hypot(other.x - o.x, other.z - o.z) - o.radius - other.radius;
      assert.ok(gap > 5.5 || gap < 1, `a gap of ${gap.toFixed(1)} m at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
    }
  }
  // Hedgerows between the fields that lie side by side.
  const hedges = scenery.obstacles.filter(o => o.ax !== undefined && inFoothills(o.ax, o.az) && o.radius === 0.9);
  assert.ok(hedges.length >= 2, `${hedges.length} hedgerows`);
});

test('the foothills sound as they should: water at the reservoir and the stream, none up on the hill', () => {
  const shore = FOOTHILLS.spot(FOOTHILLS.dam.a + 6, 0);
  assert.ok(samplePlace(shore.x, shore.z).sea > 0.3, 'on the dam');
  const stream = RIVERS.find(river => river.id === 'foot-stream').path.at(200);
  assert.ok(samplePlace(stream.x, stream.z).river > 0.5, 'by the stream');
  const top = samplePlace(FOOTHILLS.lookout.x, FOOTHILLS.lookout.z);
  assert.ok(top.sea === 0 && top.winter === 0, 'on the hill');
});
