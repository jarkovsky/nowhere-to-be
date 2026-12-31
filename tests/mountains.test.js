import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { footprintFor, touching } from '../src/core/footprint.js';
import { VEHICLES } from '../src/core/journal.js';
import { samplePlace } from '../src/core/nature.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld, surfaceUnder } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { inFarLand } from '../src/world/farlands.js';
import {
  GRAVEL_HALF_WIDTH,
  LOOKOUTS,
  MOUNTAINS,
  OUTER_ROAD,
  PADS,
  PLACES,
  TRACKS,
  VALLEY_RADIUS,
  inMountains,
  insideFence,
  winterness,
} from '../src/world/layout.js';
import { MOUNTAIN_RAILS, mountainsTakes } from '../src/world/mountains.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, isDriveable, terrainHeight } from '../src/world/terrain.js';
import { between } from './footgaps.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const M = MOUNTAINS;
const { road, neck, lake, mine, snowWalls, layBy, stuckLorry, lift, summit } = M;
const tracks = TRACKS.filter(track => track.laid === 'mountains');
/** The road and every track, by name. */
const ways = [['road', road], ...tracks.map(t => [t.id, t.path])];

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());
/** Whether the segment from `p` to `q` crosses the one from `a` to `b`. */
function segmentsCross(p, q, a, b) {
  const side = (o, u, v) => Math.sign((u.x - o.x) * (v.z - o.z) - (u.z - o.z) * (v.x - o.x));
  return side(p, q, a) !== side(p, q, b) && side(a, b, p) !== side(a, b, q);
}
/** Everything that stops a car going over an edge: the rails along the edges and the walls of snow. */
const guards = [
  ...MOUNTAIN_RAILS.flatMap(line => line.slice(1).map((p, k) => [line[k], p])),
  ...snowWalls.solids.map(o => [
    { x: o.ax, z: o.az },
    { x: o.bx, z: o.bz },
  ]),
];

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

test('the mountains lie north beyond the valley, fenced all round but where their road comes in', () => {
  assert.ok(M.z + M.radius < -VALLEY_RADIUS, 'beyond the valley');
  const start = road.at(0);
  assert.ok(OUTER_ROAD.nearest(start.x, start.z).distance < 1, 'its road leaves the outer road');
  for (const [name, path] of ways) {
    for (const p of path.samples) {
      assert.ok(insideFence(p.x, p.z, 8), `${name} at ${p.s.toFixed(0)} m is inside the fence`);
      if (Math.hypot(p.x, p.z) > VALLEY_RADIUS + 30)
        assert.ok(inMountains(p.x, p.z, 8), `${name} at ${p.s.toFixed(0)} m`);
    }
  }
  // All round the capsule, 3 m out from the fence, but where the road comes in through the neck and
  // where the road to a far land goes on out.
  const ring = [];
  const out = M.radius + 3;
  for (let c = -M.half; c <= M.half; c += 2) ring.push([out, c], [-out, c]);
  for (let t = 0; t <= Math.PI; t += 2 / out) {
    ring.push([Math.cos(t) * out, M.half + Math.sin(t) * out], [Math.cos(t) * out, -M.half - Math.sin(t) * out]);
  }
  let closed = 0;
  let leads = 0;
  for (const [a, c] of ring) {
    assert.ok(Math.abs(M.outside(a, c) - 3) < 0.1);
    const { x, z } = M.spot(a, c);
    const near = road.nearest(x, z);
    if (near.s < neck.to + 30 && near.distance < neck.width + 4) continue;
    if (inFarLand(x, z)) {
      leads++;
      continue;
    }
    assert.equal(isDriveable(x, z), false, `out past the fence at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    closed++;
  }
  assert.ok(closed + leads > ring.length - 40, `the fence is closed all round but for ${ring.length - closed} points`);
  assert.ok(leads < 16, `the road to the far land takes ${leads} points`);
  // Along the neck, either side of the road.
  for (let s = neck.from; s <= neck.to; s += 2) {
    for (const side of [-1, 1]) {
      const p = road.offset(s, side * (neck.width + 4));
      const { a, c } = M.local(p.x, p.z);
      if (Math.hypot(p.x, p.z) < VALLEY_RADIUS + 2 || M.outside(a, c) < 0) continue;
      assert.equal(isDriveable(p.x, p.z), false, `beside the neck at ${s.toFixed(0)} m`);
    }
  }
  for (const place of ['mountains', 'mountains-summit', 'mountains-lake', 'mountains-mine']) {
    const at = PLACES.find(p => p.id === place);
    assert.ok(at && inMountains(at.x, at.z, 10), place);
  }
  for (const id of ['mtn-summit', 'mtn-cirque'])
    assert.ok(
      LOOKOUTS.some(lookout => lookout.id === id),
      id,
    );
  // It is winter all over them, and the valley stays as it was.
  for (let a = -M.radius + 10; a < M.radius; a += 40) {
    for (let c = -M.half - M.radius + 10; c < M.half + M.radius; c += 40) {
      if (M.outside(a, c) > -5) continue;
      const { x, z } = M.spot(a, c);
      assert.equal(winterness(x, z), 1, `winter at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
  }
  const toward = Math.hypot(M.x, M.z);
  for (let r = 300; r <= VALLEY_RADIUS - 30; r += 30) {
    for (const turn of [-0.08, 0, 0.08]) {
      const t = Math.atan2(M.z, M.x) + turn;
      const [x, z] = [Math.cos(t) * r, Math.sin(t) * r];
      assert.equal(winterness(x, z), 0, `the valley at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
  }
  assert.ok(toward > VALLEY_RADIUS);
  // They sound of a cold wind, with no water to be heard, the lake being frozen.
  for (const at of [M.hut, lake, M.mineYard, summit]) {
    const place = samplePlace(at.x, at.z);
    assert.equal(place.winter, 1);
    assert.equal(place.sea, 0);
    assert.ok(place.river < 0.05);
  }
});

test('the road climbs gently round its hairpins to the pass, and every track no more steeply than it was laid', () => {
  assert.ok(M.bends.length >= 3, `${M.bends.length} hairpins`);
  for (const [name, path] of ways) {
    const track = tracks.find(t => t.id === name);
    const steepest = name === 'road' ? 0.15 : track.grade + 0.06;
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
  // The road climbs from the valley to the pass, and on to the hut, which is higher still.
  const [bottom, pass, hut] = [road.at(0), M.pass, M.hut].map(p => terrainHeight(p.x, p.z));
  assert.ok(pass - bottom > 80, `the pass is ${(pass - bottom).toFixed(0)} m above the valley`);
  assert.ok(hut > pass, 'the hut is above the pass');
  // The walls of snow stand on ground level with the road beside them.
  for (const run of snowWalls.runs) {
    for (const p of run.points) {
      const r = road.at(p.s);
      assert.ok(Math.abs(terrainHeight(p.x, p.z) - terrainHeight(r.x, r.z)) < 1, `a wall at ${p.s.toFixed(0)} m`);
    }
  }
});

test('nothing solid stands within 3 m of a track or 4.5 m of the road, nor leaves a gap a car could be caught in', () => {
  for (const [name, path] of ways) {
    const isRoad = name === 'road';
    const half = isRoad ? 4.5 : 3;
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      for (const obstacle of solid.near(p.x, p.z, half + 2)) {
        if (obstacle.climb) continue;
        assert.equal(penetration(p.x, p.z, half, obstacle), null, `${name}: blocked ${s} m along`);
      }
    }
  }
  // Between any two solid things in the mountains, there is room to drive or none to get into.
  const own = obstacles.filter(o => {
    const [x, z] = o.x !== undefined ? [o.x, o.z] : [o.ax, o.az];
    return !o.climb && x !== undefined && inMountains(x, z, -2);
  });
  assert.ok(own.length > 500, `${own.length} solid things`);
  // Pieces that meet end to end are one wall or one fence: there is no gap between two parts of one.
  const chain = new Map(own.map(o => [o, o]));
  const root = o => (chain.get(o) === o ? o : root(chain.get(o)));
  const ends = new Map();
  for (const o of own.filter(o => o.ax !== undefined)) {
    for (const key of [`${o.ax.toFixed(2)},${o.az.toFixed(2)}`, `${o.bx.toFixed(2)},${o.bz.toFixed(2)}`]) {
      if (ends.has(key)) chain.set(root(o), root(ends.get(key)));
      else ends.set(key, o);
    }
  }
  const index = createObstacleIndex(own);
  for (const o of own) {
    const [x, z] = o.x !== undefined ? [o.x, o.z] : [(o.ax + o.bx) / 2, (o.az + o.bz) / 2];
    for (const other of index.near(x, z, 12)) {
      if (other === o || root(other) === root(o)) continue;
      const { gap } = between(o, other);
      assert.ok(gap > 5.5 || gap < 1, `a gap of ${gap.toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
});

test('the walls of snow stop a car driven at them, without throwing it, and it can always back away', () => {
  let tried = 0;
  for (const run of snowWalls.runs) {
    for (let k = 4; k < run.points.length - 4; k += 12) {
      const wall = run.points[k];
      const r = road.at(wall.s);
      const [ox, oz] = [wall.x - r.x, wall.z - r.z];
      const out = Math.hypot(ox, oz);
      for (const slant of [0, 0.6]) {
        // From the middle of the road, square on and slanting up the road.
        const turn = slant * (run.side > 0 ? 1 : -1);
        const [dx, dz] = [
          (ox / out) * Math.cos(turn) - (oz / out) * Math.sin(turn),
          (ox / out) * Math.sin(turn) + (oz / out) * Math.cos(turn),
        ];
        const spawn = { x: r.x - (dx * 1) / 2, z: r.z - (dz * 1) / 2, heading: headingOf(dx, dz) };
        for (const input of [{ cruise: true }, { forward: true }]) {
          const { ride, drive: go } = standing('offroader', spawn);
          let [air, beyond] = [0, 0];
          // How far beyond the wall it goes, alongside it: driven along to its end it may go round it.
          const [first, last] = [run.points[0].s + 3, run.points.at(-1).s - 3];
          go(input, 6, ({ state, chassis }) => {
            air = Math.max(air, chassis.air);
            const near = road.nearest(state.x, state.z);
            if (near.s < first || near.s > last) return;
            const by = run.points.reduce((p, q) => (Math.abs(q.s - near.s) < Math.abs(p.s - near.s) ? q : p));
            const wallOut = road.nearest(by.x, by.z).distance;
            beyond = Math.max(beyond, near.distance - wallOut);
          });
          const where = `the wall ${wall.s.toFixed(0)} m up the road on the ${run.side > 0 ? 'right' : 'left'}, ${slant ? 'slanting' : 'square on'}${input.cruise ? ' on cruise' : ''}`;
          assert.ok(beyond < snowWalls.thick, `${where}: over it, ${beyond.toFixed(1)} m beyond`);
          assert.ok(air < 0.5, `${where}: ${air.toFixed(1)} s in the air`);
          // A car sliding along the wall brakes first, then backs away from wherever it stopped.
          for (let i = 0; i < 6 * 60 && ride.state.speed > 0; i++) go({ backward: true }, 1 / 60);
          const from = { x: ride.state.x, z: ride.state.z };
          go({ backward: true }, 3);
          const moved = Math.hypot(ride.state.x - from.x, ride.state.z - from.z);
          assert.ok(moved > 2, `${where}: stuck against it, ${moved.toFixed(1)} m back`);
          tried++;
        }
      }
    }
  }
  assert.ok(tried > 40, `${tried} tries`);
});

test('the mine: a level floor at the mine floor from portal to portal, with room for a hall, and its yard and sites level', () => {
  const path = M.tracks.mine;
  const [from, to] = mine.portals.map(p => path.nearest(p.x, p.z).s).sort((p, q) => p - q);
  assert.ok(to - from > 80 && to - from < 160, `the way through is ${(to - from).toFixed(0)} m long`);
  for (let s = from - 6; s <= to + 6; s += 1) {
    for (let side = -7; side <= 7; side += 1) {
      const p = path.offset(s, side);
      assert.ok(Math.abs(terrainHeight(p.x, p.z) - mine.floor) < 0.05, `the floor at ${s.toFixed(0)} m, ${side} m out`);
    }
  }
  // Either side of the way through, the ridge stands well above it, for the rock to stand on.
  let high = 0;
  for (let s = from + 8; s <= to - 8; s += 4) {
    const p = path.at(s);
    if (Math.hypot(p.x - mine.hall.x, p.z - mine.hall.z) < mine.hall.radius + 8) continue;
    for (const side of [-1, 1]) {
      const q = path.offset(s, side * 30);
      assert.ok(terrainHeight(q.x, q.z) > mine.floor + 12, `the ridge beside the way at ${s.toFixed(0)} m`);
      high++;
    }
  }
  assert.ok(high > 6, `${high} points`);
  // The hall, 40 m and more across, level at the floor.
  assert.ok(mine.hall.radius * 2 >= 40);
  for (let r = 0; r <= mine.hall.radius; r += 4) {
    for (let k = 0; k < 12; k++) {
      const [x, z] = [mine.hall.x + Math.cos((k * Math.PI) / 6) * r, mine.hall.z + Math.sin((k * Math.PI) / 6) * r];
      assert.ok(Math.abs(terrainHeight(x, z) - mine.floor) < 0.05, `the hall's floor ${r} m out`);
    }
  }
  // Both portals at the floor, the yard in front of the south one level, 60 by 40 m, and the rail bed on it.
  for (const portal of mine.portals) assert.ok(Math.abs(terrainHeight(portal.x, portal.z) - mine.floor) < 0.05);
  const yard = M.mineYard;
  assert.ok(Math.min(yard.halfX, yard.halfZ) * 2 >= 40 && Math.max(yard.halfX, yard.halfZ) * 2 >= 60);
  const [cos, sin] = [Math.cos(yard.rotation), Math.sin(yard.rotation)];
  // The yard was left level for the mine, which builds its headframe, sheds and heap on it.
  const yardOwn = new Set(scene.getObjectByName('mtnyard').userData.obstacles);
  for (let lx = -yard.halfX; lx <= yard.halfX; lx += 4) {
    for (let lz = -yard.halfZ; lz <= yard.halfZ; lz += 4) {
      const [x, z] = [yard.x + lx * cos + lz * sin, yard.z - lx * sin + lz * cos];
      assert.ok(Math.abs(terrainHeight(x, z) - mine.floor) < 0.1, `the yard at ${lx}, ${lz}`);
      for (const o of solid.near(x, z, 1)) {
        if (!yardOwn.has(o)) assert.equal(penetration(x, z, 0.5, o), null, `in the yard at ${lx}, ${lz}`);
      }
    }
  }
  for (const p of M.railBed.samples) assert.ok(Math.abs(terrainHeight(p.x, p.z) - mine.floor) < 0.1, 'the rail bed');
});

test('every site is level with nothing solid on it: the huts, the lift, the lookout, the summit and the north portal', () => {
  // But for what is built on them: the hut on its site, and the lift's stations and pylons.
  const built = new Set(['mtnhut', 'mtnlift'].flatMap(name => scene.getObjectByName(name)?.userData.obstacles ?? []));
  const solid = createObstacleIndex(obstacles.filter(o => !built.has(o)));
  const pads = PADS.filter(p => p.laid === 'mountains');
  assert.equal(pads.length, M.pads.length);
  for (const pad of pads) {
    const middle = terrainHeight(pad.x, pad.z);
    // As far out as the ground is level between the points of the height field.
    for (let r = 0; r <= pad.radius - 2; r += (pad.radius - 2) / 3) {
      for (let k = 0; k < 8; k++) {
        const t = (k * Math.PI) / 4;
        const [x, z] = [pad.x + Math.cos(t) * r, pad.z + Math.sin(t) * r];
        assert.ok(
          Math.abs(terrainHeight(x, z) - middle) < 0.15,
          `the site at ${pad.x.toFixed(0)}, ${pad.z.toFixed(0)}`,
        );
        for (const o of solid.near(x, z, 1)) {
          assert.equal(penetration(x, z, 0.5, o), null, `on the site at ${pad.x.toFixed(0)}, ${pad.z.toFixed(0)}`);
        }
      }
    }
  }
  for (let r = 0; r <= summit.radius; r += 3) {
    for (let k = 0; k < 8; k++) {
      const [x, z] = [summit.x + Math.cos((k * Math.PI) / 4) * r, summit.z + Math.sin((k * Math.PI) / 4) * r];
      assert.ok(Math.abs(terrainHeight(x, z) - summit.top) < 0.1, `the summit's top ${r} m out`);
    }
  }
  // The lift: 250 to 400 m from its bottom to its top, and nothing solid near the line between.
  const length = Math.hypot(lift.top.x - lift.bottom.x, lift.top.z - lift.bottom.z);
  assert.ok(length >= 250 && length <= 400, `the lift is ${length.toFixed(0)} m long`);
  for (let t = 0; t <= 1; t += 2 / length) {
    const [x, z] = [lift.bottom.x + (lift.top.x - lift.bottom.x) * t, lift.bottom.z + (lift.top.z - lift.bottom.z) * t];
    for (const o of solid.near(x, z, 8))
      assert.equal(penetration(x, z, 6, o), null, `by the lift ${(t * length).toFixed(0)} m up`);
  }
  assert.ok(
    terrainHeight(lift.top.x, lift.top.z) - terrainHeight(lift.bottom.x, lift.bottom.z) > 30,
    'the lift climbs',
  );
});

test('the lay-by lies beside the road and clear of it, level with it, with room for a lorry stuck in it', () => {
  assert.ok(layBy.to - layBy.from >= 30, 'long enough for a lorry and a car behind it');
  // From the road's edge out to the lorry and beyond it, level with the road and open.
  for (let s = layBy.from + 6; s <= layBy.to - 6; s += 2) {
    const r = road.at(s);
    const level = terrainHeight(r.x, r.z);
    for (let out = GRAVEL_HALF_WIDTH; out <= GRAVEL_HALF_WIDTH + layBy.depth - 3; out += 1) {
      const p = road.offset(s, layBy.side * out);
      assert.ok(Math.abs(terrainHeight(p.x, p.z) - level) < 0.5, `the lay-by at ${s.toFixed(0)} m, ${out} m out`);
      for (const o of solid.near(p.x, p.z, 1))
        assert.equal(penetration(p.x, p.z, 0.5, o), null, `in the lay-by at ${s.toFixed(0)} m`);
    }
  }
  // The lorry stands clear of the road: a lorry 2.6 m wide, with a car's width to spare by it.
  const lorry = road.nearest(stuckLorry.x, stuckLorry.z);
  assert.ok(lorry.distance - 1.3 > GRAVEL_HALF_WIDTH + 2, `the lorry stands ${lorry.distance.toFixed(1)} m out`);
  for (const o of solid.near(stuckLorry.x, stuckLorry.z, 8)) {
    assert.equal(penetration(stuckLorry.x, stuckLorry.z, 4.5, o), null, 'something solid by the stuck lorry');
  }
});

test('the frozen lake is level ice, driven on as snow, and a car on it can drive off it every way', () => {
  for (let t = 0; t < 1; t += 0.2) {
    for (let k = 0; k < 16; k++) {
      const angle = (k * Math.PI) / 8;
      const { x, z } = M.spot(lake.a + Math.sin(angle) * lake.across * t, lake.c + Math.cos(angle) * lake.along * t);
      assert.ok(Math.abs(terrainHeight(x, z) - lake.level) < 0.05, 'the ice is level');
      assert.equal(surfaceUnder(x, z), 'snow');
      assert.ok(isDriveable(x, z));
    }
  }
  // From the middle, the car drives out to the shore all round, and off the ice there.
  let off = 0;
  for (let k = 0; k < 8; k++) {
    const angle = (k * Math.PI) / 4;
    const toward = M.spot(lake.a + Math.sin(angle), lake.c + Math.cos(angle));
    const { drive: go } = standing('offroader', {
      x: lake.x,
      z: lake.z,
      heading: headingOf(toward.x - lake.x, toward.z - lake.z),
    });
    let [air, left] = [0, false];
    go({ cruise: true }, 30, ({ state, chassis }) => {
      air = Math.max(air, chassis.air);
      const { a, c } = M.local(state.x, state.z);
      left ||= M.offLake(a, c) > 3;
    });
    assert.ok(air < 0.5, `towards ${k}: ${air.toFixed(1)} s in the air`);
    if (left) off++;
  }
  assert.ok(off >= 6, `off the ice ${off} ways of 8`);
  // And the track round the lake leads off it.
  const run = drive(M.tracks.cirque);
  assert.equal(run.problem, null, run.problem);
});

test('no car is caught between the heap of ice under the frozen waterfall and the wall above it', () => {
  // Facing up the wall behind the heap, a car could neither climb on nor back down past the heap,
  // nor turn between them. Wherever it can stand round the heap now, some pedal takes it away.
  const { icefall } = M;
  const [ux, uz] = [-Math.sin(icefall.rotation), -Math.cos(icefall.rotation)];
  // Where a careless driver left the flatbed, and where the glitch hunt first found it.
  const spots = [
    [-556.8, -1336.5, 3.67],
    [-555.7, -1337.3],
  ];
  for (const [across, back] of [
    [0, 3],
    [0, 4.5],
    [-7, 1],
    [7, 1],
    [-10, -3],
    [10, -3],
  ]) {
    spots.push([icefall.x + ux * back - uz * across, icefall.z + uz * back + ux * across]);
  }
  const escapes = [{ forward: true }, { backward: true }, { forward: true, steer: 1 }, { backward: true, steer: -1 }];
  let stood = 0;
  for (const name of ['flatbed', 'sixwheeler', 'offroader']) {
    for (const [x, z, facing] of spots) {
      for (let k = 0; k < 9; k++) {
        const spawn = { x, z, heading: k < 8 ? (k * Math.PI) / 4 : (facing ?? 0) };
        const { ride } = standing(name, spawn);
        // Only where the car can stand: nowhere its footprint, the shape it bumps into things
        // with, is already in something.
        const footprint = footprintFor(ride.state.body);
        const [sin, cos] = [Math.sin(spawn.heading), Math.cos(spawn.heading)];
        const blocked = [...solid.near(x, z, footprint.reach + 2, ride.state.y)].some(o =>
          touching(footprint, x, z, sin, cos, o, {}),
        );
        if (blocked) continue;
        stood++;
        const away = escapes.some(input => {
          const { ride: again, drive: go } = standing(name, spawn);
          go(input, 5);
          return Math.hypot(again.state.x - x, again.state.z - z) > 1.5;
        });
        assert.ok(away, `${name} at (${x.toFixed(1)}, ${z.toFixed(1)}) facing ${k}: stuck`);
      }
    }
  }
  assert.ok(stood > 10, `${stood} places to stand`);
});

test('wherever the ground falls away beside a way, a rail or a wall stands between the way and the drop', () => {
  for (const [name, path] of ways) {
    const half = name === 'road' ? 3.5 : (tracks.find(t => t.id === name).width ?? 3) / 2 + 0.3;
    for (let s = 2; s < path.length - 2; s += 3) {
      for (const side of [-1, 1]) {
        const edge = path.offset(s, side * half);
        const heights = [];
        for (let d = half; d <= half + 14; d += 1) {
          const q = path.offset(s, side * d);
          heights.push({ d, h: terrainHeight(q.x, q.z), q });
        }
        // A drop of over 2 m, steeper on the whole than a car could climb back up.
        let drop = null;
        for (let i = 0; i < heights.length; i++) {
          for (let j = i + 1; j < heights.length; j++) {
            const fall = heights[i].h - heights[j].h;
            if (fall > 2 && fall / (heights[j].d - heights[i].d) > 0.75 && (!drop || fall > drop.fall)) {
              drop = { fall, at: heights[j].q };
            }
          }
        }
        if (!drop) continue;
        const guarded = guards.some(([a, b]) => segmentsCross(edge, drop.at, a, b));
        assert.ok(guarded, `${name} ${s} m along: a drop of ${drop.fall.toFixed(1)} m with nothing to stop a car`);
      }
    }
  }
});

test('a rail stops a car driven at an edge from the high side', () => {
  assert.ok(MOUNTAIN_RAILS.length >= 6, `${MOUNTAIN_RAILS.length} rails`);
  let tried = 0;
  for (const line of MOUNTAIN_RAILS) {
    for (let k = 1; k < line.length; k++) {
      assert.ok(Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z) < 3.3, 'posts close together');
    }
    for (let k = 4; k < line.length - 4; k += 25) {
      const [p, q] = [line[k - 1], line[k + 1]];
      const length = Math.hypot(q.x - p.x, q.z - p.z);
      const [nx, nz] = [-(q.z - p.z) / length, (q.x - p.x) / length];
      const at = line[k];
      const high = terrainHeight(at.x + nx * 6, at.z + nz * 6) > terrainHeight(at.x - nx * 6, at.z - nz * 6) ? 1 : -1;
      const spawn = { x: at.x + nx * 12 * high, z: at.z + nz * 12 * high, heading: headingOf(-nx * high, -nz * high) };
      // Only from ground a car could have stopped on.
      const ground = terrainHeight(spawn.x, spawn.z);
      const rough = [0, 1, 2, 3, 4, 5, 6, 7].some(j => {
        const [x, z] = [spawn.x + Math.cos((j * Math.PI) / 4) * 3, spawn.z + Math.sin((j * Math.PI) / 4) * 3];
        return Math.abs(terrainHeight(x, z) - ground) > 1.5;
      });
      const touching = [...solid.near(spawn.x, spawn.z, 5)].some(o => penetration(spawn.x, spawn.z, 3, o));
      if (!isDriveable(spawn.x, spawn.z) || rough || touching) continue;
      const { drive: go } = standing('offroader', spawn);
      let [through, air] = [false, 0];
      let last = { x: spawn.x, z: spawn.z };
      go({ forward: true }, 8, ({ state, chassis }) => {
        for (let j = 1; j < line.length; j++) through ||= segmentsCross(last, state, line[j - 1], line[j]);
        last = { x: state.x, z: state.z };
        air = Math.max(air, chassis.air);
      });
      const where = `at (${at.x.toFixed(0)}, ${at.z.toFixed(0)})`;
      assert.ok(!through, `${where}: through the rail`);
      assert.ok(air < 0.5, `${where}: ${air.toFixed(1)} s in the air`);
      tried++;
    }
  }
  assert.ok(tried > 20, `${tried} tries`);
});

test('the off-roader drives the road and every track both ways, even steered carelessly', () => {
  for (const [name, path] of ways) {
    for (const [way, route] of [
      ['up', path],
      ['down', back(path)],
    ]) {
      const careless = name === 'road' ? [{ bias: way === 'up' ? 2 : -2 }, { zigzag: 2 }] : [{ zigzag: 1 }];
      for (const options of careless) {
        const run = drive(route, options);
        const label = `${name} ${way} ${JSON.stringify(options)}`;
        assert.equal(run.problem, null, `${label}: ${run.problem}`);
        assert.ok(run.stopped < 1.5, `${label}: stood still for ${run.stopped.toFixed(1)} s`);
      }
    }
  }
});

test('the lorry pulls its trailer up the road round every hairpin and back down', () => {
  for (const route of [road, back(road)]) {
    const run = drive(route, { name: 'lorry', seconds: 1500 });
    assert.equal(run.problem, null, run.problem);
    assert.ok(run.stopped < 1.5, `stood still for ${run.stopped.toFixed(1)} s`);
    assert.ok(run.scraped < 0.3, `the trailer goes ${run.scraped.toFixed(2)} m into something`);
  }
});

test('every vehicle in the garage drives up the road and up the track to the summit', () => {
  for (const name of VEHICLES) {
    for (const [label, path] of [
      ['the road', road],
      ['the summit track', M.tracks.summit],
    ]) {
      const run = drive(path, { name, seconds: 1500 });
      assert.equal(run.problem, null, `the ${name} up ${label}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `the ${name} up ${label}: stood still for ${run.stopped.toFixed(1)} s`);
    }
  }
});

test('the mountains have trees and rocks of their own, none on a way, a site, the lake or by the fence', () => {
  const own = scenery.obstacles.filter(
    o => o.x !== undefined && mountainsTakes(o.x, o.z) && inMountains(o.x, o.z) && !o.climb,
  );
  assert.ok(own.length > 15, `${own.length} trees and rocks`);
  for (const o of own) {
    const { a, c } = M.local(o.x, o.z);
    // In the capsule, or in the neck, between the fences either side of the road.
    const beyond = M.outside(a, c) < 0 ? M.outside(a, c) : road.nearest(o.x, o.z).distance - neck.width - 1.8;
    assert.ok(beyond + o.radius < -5.5, `by the fence at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
    for (const t of tracks) assert.ok(!t.path.isNear(o.x, o.z, 5), `on ${t.id}`);
    assert.ok(!road.isNear(o.x, o.z, 7), 'on the road');
    assert.ok(M.offLake(a, c) > 4, 'on the lake');
    for (const pad of M.pads) assert.ok(Math.hypot(o.x - pad.x, o.z - pad.z) > pad.radius + 2, 'on a site');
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
});

test('the walls of snow are lit smoothly along their length and round their bends, and keep their edges across', () => {
  const mesh = landmarks.places.mtnwalls.group.getObjectByName('mountains-snow-walls');
  const { position, normal, wallNormal } = mesh.geometry.attributes;
  assert.ok(wallNormal, 'the way the faces look before they are tipped, for the sun');
  // The normals that meet at each corner: away from a wall's rounded ends, only those of the two
  // faces across the wall either side of the corner (the cut face and the rounded top keep their
  // edges), as the faces along the wall either side of it share theirs.
  const corners = new Map();
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map(v => Math.round(v * 1000)).join();
    const seen = corners.get(key) ?? new Set();
    seen.add([normal.getX(i), normal.getY(i), normal.getZ(i)].map(v => Math.round(v * 200)).join());
    corners.set(key, seen);
  }
  const creased = [...corners.values()].filter(seen => seen.size > 2).length;
  assert.ok(creased <= snowWalls.runs.length * 2 * 18, `${creased} corners where faces along a wall meet in a crease`);
  // The way each corner looks before it is tipped to the sky is a whole normal, for the sun to be measured against.
  for (let i = 0; i < normal.count; i++) {
    assert.ok(Math.abs(Math.hypot(wallNormal.getX(i), wallNormal.getY(i), wallNormal.getZ(i)) - 1) < 1e-3);
  }
});

test('tall poles mark both edges of the track round the cirque and of the road up the hanging valley, all in one mesh', () => {
  const cirque = M.tracks.cirque;
  const near = (p, reach) => M.poles.filter(pole => Math.hypot(pole.x - p.x, pole.z - p.z) < reach);
  let marked = 0;
  let stations = 0;
  for (let s = 20; s < cirque.length - 4; s += 25) {
    stations++;
    if (near(cirque.at(s), 6).length >= 1) marked++;
  }
  assert.ok(marked >= stations * 0.85, `poles at ${marked} of ${stations} places round the cirque`);
  for (let s = neck.to; s < M.climb.from - 6; s += 25) {
    assert.equal(near(road.at(s), 7).length, 2, `a pole either side of the road ${Math.round(s)} m along it`);
  }
  for (const pole of M.poles) {
    const { a, c } = M.local(pole.x, pole.z);
    assert.ok(M.offLake(a, c) > 1, 'none on the ice');
    for (const [name, path] of ways) {
      const { distance } = path.nearest(pole.x, pole.z);
      assert.ok(distance > 3.4, `a pole ${distance.toFixed(1)} m from the middle of the ${name}`);
    }
  }
  const meshes = [];
  landmarks.places.mtnpoles.group.traverse(o => o.isMesh && o.name === 'mountains-poles' && meshes.push(o));
  assert.equal(meshes.length, 1);
  assert.equal(meshes[0].count, M.poles.length);
});
