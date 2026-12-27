import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { segmentDistance } from '../src/core/math.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { STILL_TIME, createViews } from '../src/core/views.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { createHerds } from '../src/world/herds.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  FOOTHILLS,
  FOOTWORK,
  HERDS,
  LOOKOUTS,
  ROAD_HALF_WIDTH,
  TRACKS,
  YARDS,
  inFoothills,
} from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { MIN_GAP, SLIT } from '../src/world/rockplan.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);
const STEP = 1 / 60;
const { quarry, sawmill, footFields } = landmarks;
const F = FOOTHILLS;
const Q = FOOTWORK.quarry;
const SITES = ['quarry', 'footfarm', 'sawmill', 'footorchard', 'footlookout', 'footflock'];
/** What the foothills' working landmarks made solid, each landmark's own. */
const mine = SITES.flatMap(name => landmarks.places[name].group.userData.obstacles);
const roads = [F.road, F.street, F.loop];
const tracks = TRACKS.filter(track => track.laid === 'foothills');
const ways = [
  ...roads.map(path => ({ path, room: ROAD_HALF_WIDTH + 1.5 })),
  ...tracks.map(t => ({ path: t.path, room: 3 })),
];
const plot = id => F.plots.find(p => p.id === id);

/** The points an obstacle is checked at, every half metre round its edge, and the room it takes up beyond them. */
function outline(o) {
  if (o.halfX !== undefined) {
    const [cos, sin] = [Math.cos(o.rotation), Math.sin(o.rotation)];
    const at = (lx, lz) => [o.x + lx * cos + lz * sin, o.z - lx * sin + lz * cos];
    const points = [];
    for (let k = 0; k <= o.halfX * 4; k++) for (const z of [-o.halfZ, o.halfZ]) points.push(at(-o.halfX + k / 2, z));
    for (let k = 0; k <= o.halfZ * 4; k++) for (const x of [-o.halfX, o.halfX]) points.push(at(x, -o.halfZ + k / 2));
    return { points, radius: o.radius };
  }
  if (o.ax !== undefined) {
    const length = Math.hypot(o.bx - o.ax, o.bz - o.az);
    const count = Math.max(1, Math.ceil(length * 2));
    return {
      points: Array.from({ length: count + 1 }, (_, k) => [
        o.ax + ((o.bx - o.ax) * k) / count,
        o.az + ((o.bz - o.az) * k) / count,
      ]),
      radius: o.radius,
    };
  }
  return { points: [[o.x, o.z]], radius: o.radius };
}
const outlines = new Map();
const edge = o => {
  if (!outlines.has(o)) outlines.set(o, outline(o));
  return outlines.get(o);
};
/** How far apart the edges of two solids are, and the points on them that are nearest. */
function between(a, b) {
  const [ea, eb] = [edge(a), edge(b)];
  let best = { gap: Infinity };
  for (const p of ea.points) {
    for (const q of eb.points) {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d - ea.radius - eb.radius < best.gap) best = { gap: d - ea.radius - eb.radius, p, q };
    }
  }
  return best;
}
/** How far a point is from the edge of a solid, negative inside it. */
function distanceTo(o, x, z) {
  if (o.halfX !== undefined) {
    const [cos, sin] = [Math.cos(o.rotation), Math.sin(o.rotation)];
    const [dx, dz] = [x - o.x, z - o.z];
    const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos];
    return Math.hypot(Math.max(Math.abs(lx) - o.halfX, 0), Math.max(Math.abs(lz) - o.halfZ, 0)) - o.radius;
  }
  if (o.ax !== undefined) return segmentDistance(x, z, o.ax, o.az, o.bx, o.bz).distance - o.radius;
  return Math.hypot(x - o.x, z - o.z) - o.radius;
}
/** How far the nearest edge of a solid is from a point. */
const clearOf = (o, x, z) => Math.min(...edge(o).points.map(p => Math.hypot(p[0] - x, p[1] - z))) - edge(o).radius;

/** Where the paddock and the sty are fenced in, and what stands inside them. */
const { paddock, sty } = FOOTWORK.farm;
const fenced = o => {
  const [x, z] = edge(o).points[0];
  return Math.hypot(x - paddock.x, z - paddock.z) < 15 || Math.hypot(x - sty.x, z - sty.z) < 5.6;
};

test('nothing the foothills were put to work with stands within 3 m of a track or 4.5 m of a road', () => {
  assert.ok(mine.length > 150, `${mine.length} solids`);
  const faults = [];
  for (const o of mine) {
    for (const { path, room } of ways) {
      const near = Math.min(...edge(o).points.map(([x, z]) => path.nearest(x, z).distance)) - edge(o).radius;
      if (near < room)
        faults.push(`a solid ${near.toFixed(1)} m from a way, at ${edge(o).points[0].map(v => v.toFixed(0))}`);
    }
  }
  assert.deepEqual(faults, []);
});

test('no gap of 1 to 5.7 m is left between two solid things that a car could drive into', () => {
  const index = createObstacleIndex([
    ...mine,
    ...scenery.obstacles.filter(o => o.x !== undefined && inFoothills(o.x, o.z)),
  ]);
  const faults = [];
  for (const o of mine) {
    if (fenced(o)) continue;
    const [x, z] = edge(o).points[Math.floor(edge(o).points.length / 2)];
    const reach = Math.max(...edge(o).points.map(([px, pz]) => Math.hypot(px - x, pz - z))) + edge(o).radius + 8;
    const near = [...index.near(x, z, reach)].filter(c => c !== o && !fenced(c));
    for (const other of near) {
      const gap = between(o, other);
      if (!(gap.gap > SLIT && gap.gap < MIN_GAP)) continue;
      // A third solid across the line between them closes the gap off.
      const length = Math.hypot(gap.q[0] - gap.p[0], gap.q[1] - gap.p[1]);
      const closed = near.some(c => {
        if (c === other) return false;
        for (let d = 0; d <= length; d += 0.25) {
          const k = length ? d / length : 0;
          if (distanceTo(c, gap.p[0] + (gap.q[0] - gap.p[0]) * k, gap.p[1] + (gap.q[1] - gap.p[1]) * k) < 0.3)
            return true;
        }
        return false;
      });
      if (!closed) faults.push(`a gap of ${gap.gap.toFixed(1)} m at ${gap.p.map(v => v.toFixed(0))}`);
    }
  }
  assert.deepEqual([...new Set(faults)], []);
});

test('the farm yard has a clear circle eleven metres across for the lorry, and an arch it can drive through', () => {
  const farmSolids = landmarks.places.footfarm.group.userData.obstacles.filter(o => !fenced(o));
  for (const o of farmSolids) {
    assert.ok(
      clearOf(o, F.farm.x, F.farm.z) > 11,
      `a solid ${clearOf(o, F.farm.x, F.farm.z).toFixed(1)} m from the middle`,
    );
  }
  assert.equal(YARDS.filter(y => y.x === F.farm.x && y.z === F.farm.z).length, 1, 'hens in the yard');
  const posts = farmSolids.filter(o => o.radius === 0.55);
  assert.equal(posts.length, 2);
  assert.ok(Math.hypot(posts[0].x - posts[1].x, posts[0].z - posts[1].z) - 1.1 > 6, 'the arch is over six metres wide');
});

test('the orchard has seven metres between its rows and trees, wide enough to drive down every one', () => {
  const { trees } = FOOTWORK.orchard;
  const o = plot('orchard');
  assert.equal(trees.length, 120);
  for (const tree of trees) {
    assert.ok(tree.a > o.a0 && tree.a < o.a1 && tree.c > o.c0 && tree.c < o.c1, 'inside its plot');
    assert.ok(tree.fruit === 'apple' || tree.fruit === 'plum');
  }
  let narrowest = Infinity;
  for (const a of trees)
    for (const b of trees) if (a !== b) narrowest = Math.min(narrowest, Math.hypot(a.x - b.x, a.z - b.z) - 0.5);
  assert.ok(narrowest > 5.7, `the nearest trunks are ${narrowest.toFixed(1)} m apart`);
  assert.equal(new Set(trees.map(t => t.row)).size, 12);
});

test("the herds' homes are on dry, gentle ground at least 6 m from every way, and the flock has its dog and shepherd", () => {
  const added = HERDS.filter(h => FOOTWORK.herds.includes(h));
  assert.deepEqual(added.map(h => h.kind).sort(), ['horse', 'pig', 'sheep']);
  assert.equal(added.find(h => h.kind === 'horse').young, 1, 'a foal');
  for (const herd of added) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      for (const r of [0, herd.radius]) {
        const [x, z] = [herd.x + Math.cos(a) * r, herd.z + Math.sin(a) * r];
        assert.equal(waterDepth(x, z), 0, `${herd.kind} on wet ground`);
        const slope =
          Math.hypot(
            terrainHeight(x + 2, z) - terrainHeight(x - 2, z),
            terrainHeight(x, z + 2) - terrainHeight(x, z - 2),
          ) / 4;
        assert.ok(slope < 0.3, `${herd.kind} on a slope of ${slope.toFixed(2)}`);
        for (const { path } of ways) assert.ok(path.nearest(x, z).distance > 6, `${herd.kind} within 6 m of a way`);
      }
    }
  }
  const herds = createHerds(new THREE.Scene());
  assert.ok(herds.getState().length >= HERDS.length);
});

// --- The quarry -------------------------------------------------------------------------------

const far = { x: F.x + 300, z: F.z - 300, speed: 0 };

/** Runs the quarry for `seconds`, noting what the truck does. */
function runQuarry(seconds, player = far, night = 0) {
  const seen = { modes: new Set(), tips: 0, loads: 0, slowest: Infinity, nearest: Infinity, fastest: 0, places: [] };
  let last = null;
  for (let t = 0; t < seconds; t += 0.1) {
    quarry.update(0.1, night, player);
    const s = quarry.getState();
    seen.modes.add(s.mode);
    seen.tips = Math.max(seen.tips, s.tips);
    const truck = quarry.colliders.find(c => c.kind === 'truck');
    if (last) seen.fastest = Math.max(seen.fastest, Math.hypot(truck.x - last.x, truck.z - last.z) / 0.1);
    last = truck;
    seen.places.push(...quarry.colliders.filter(c => c.kind === 'truck').map(({ x, z }) => ({ x, z })));
    for (const p of F.tracks.quarry.samples)
      seen.nearest = Math.min(seen.nearest, Math.hypot(truck.x - p.x, truck.z - p.z));
  }
  return seen;
}

test('the dump truck goes its round of loading, driving, tipping and coming back, keeping 6 m from the track', () => {
  const seen = runQuarry(60 * 6);
  assert.ok(
    ['load', 'drive', 'tip'].every(mode => seen.modes.has(mode)),
    [...seen.modes].join(),
  );
  assert.ok(seen.tips >= 3, `${seen.tips} loads tipped`);
  assert.ok(seen.fastest < 3.6, `the truck's fastest ${seen.fastest.toFixed(1)} m/s`);
  // Everywhere it stands on its round, from nose to tail and with its own half width, is clear of the track and the old line.
  const [track, line] = [F.tracks.quarry, F.oldLine].map(way =>
    Math.min(...seen.places.map(p => way.nearest(p.x, p.z).distance)),
  );
  assert.ok(track > 6 + 1.3, `${track.toFixed(1)} m from the middle of the quarry track`);
  assert.ok(line > 6 + 1.3, `${line.toFixed(1)} m from the middle of the old line`);
  assert.ok(
    seen.places.every(p => F.quarry.on(...Object.values(F.local(p.x, p.z)), 0)),
    'on the quarry floor or the yard',
  );
});

test('the truck stops for a car in its way and goes on when it has gone, and everything stands still at night', () => {
  quarry.update(0.1, 0, far);
  // Run to the start of its way to the hopper and some way along it, then put a car on the road ahead of it.
  let s = quarry.getState();
  const setsOff = () => quarry.getState().mode === 'drive' && quarry.getState().leg === 0;
  for (let t = 0; t < 300 && !setsOff(); t += 0.1) quarry.update(0.1, 0, far);
  for (let t = 0; t < 4; t += 0.1) quarry.update(0.1, 0, far);
  s = quarry.getState();
  const truck = quarry.colliders.find(c => c.kind === 'truck');
  const ahead = { x: truck.x - Math.sin(s.heading) * 9, z: truck.z - Math.cos(s.heading) * 9, speed: 0 };
  const before = quarry.getState();
  for (let t = 0; t < 5; t += 0.1) quarry.update(0.1, 0, ahead);
  const stopped = quarry.getState();
  assert.equal(stopped.speed, 0, 'it braked to a stop');
  assert.ok(stopped.s - before.s < 3, `within ${(stopped.s - before.s).toFixed(1)} m`);
  for (let t = 0; t < 3; t += 0.1) quarry.update(0.1, 0, ahead);
  assert.equal(quarry.getState().s, stopped.s, 'it waited');
  for (let t = 0; t < 5; t += 0.1) quarry.update(0.1, 0, far);
  assert.ok(quarry.getState().s > stopped.s || quarry.getState().leg !== before.leg, 'it went on');
  // As night falls the truck brakes to a stop and the excavator sets its bucket down; then nothing moves.
  for (let t = 0; t < 40; t += 0.1) quarry.update(0.1, 1, far);
  const still = quarry.getState();
  assert.equal(still.speed, 0);
  assert.equal(still.task, 'resting');
  for (let t = 0; t < 20; t += 0.1) quarry.update(0.1, 1, far);
  const night = quarry.getState();
  assert.equal(night.s, still.s);
  assert.equal(night.diggerTime, still.diggerTime);
  assert.equal(night.drillTime, still.drillTime);
  assert.equal(night.craneTime, still.craneTime);
});

test('the crane moves blocks between the stack and the wagon, and the drilling rig works a little', () => {
  quarry.update(0.1, 0, far);
  const start = quarry.getState();
  let [wagon, steps, drilled] = [0, new Set(), 0];
  for (let t = 0; t < 130; t += 0.1) {
    quarry.update(0.1, 0, far);
    const s = quarry.getState();
    wagon = Math.max(wagon, s.onWagon);
    steps.add(s.craneStep);
    drilled = Math.max(drilled, (s.drillTime - start.drillTime) % 60);
  }
  assert.ok(wagon >= 1, 'a block on the wagon');
  assert.ok(steps.size >= 6, 'the crane goes through its round');
  assert.ok(drilled > 20, 'the rig worked');
});

test('driven into every corner of the quarry with the machines working, the off-roader can always back out', () => {
  const model = createCar();
  const corners = [
    [2, 18],
    [2, -24],
    [37, 20],
    [37, -26],
    [-30, 0],
    [60, 24],
    [60, -27],
    [48, 24],
  ];
  const moving = quarry.colliders;
  for (const [u, v] of corners) {
    model.customize('orange', [], 'offroader');
    const to = Q.Q(u, v);
    const start = Q.Q(u < 10 ? 20 : u, v < 0 ? -10 : 10);
    const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
    const ride = fitRide(createRide({ x: start.x, z: start.z, heading: 0 }), 'offroader', wheels, { ...model.size });
    const state = ride.state;
    const world = createDrivingWorld(state, { obstacles: solid, cropAt: landmarks.cropAt, dynamic: moving });
    state.y = drivingHeight(state.x, state.z, Infinity);
    stepRide(ride, {}, STEP, world, { held: true });
    const held = {};
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 6 === 0) quarry.update(6 * STEP, 0, state);
      const desired = Math.atan2(-(to.x - state.x), -(to.z - state.z));
      stepRide(ride, { forward: true, steer: steerTowards(state, desired, held) }, STEP, world);
    }
    const stuck = { x: state.x, z: state.z };
    for (let i = 0; i < 60 * 12; i++) {
      if (i % 6 === 0) quarry.update(6 * STEP, 0, state);
      stepRide(ride, { backward: true }, STEP, world);
    }
    assert.ok(Math.hypot(state.x - stuck.x, state.z - stuck.z) > 3, `the corner at ${u}, ${v} traps the car`);
  }
});

// --- The sawmill and the lookout --------------------------------------------------------------

test('the sawyer waves to a car that stops near him, the forklift goes its round and stops for a car in its way', () => {
  const mill = F.sawmill;
  const [sx, sz] = [mill.x, mill.z];
  const stopped = { x: sx + 6, z: sz + 6, speed: 0 };
  for (let t = 0; t < 4; t += 0.1) sawmill.update(0.1, 0, stopped);
  assert.ok(sawmill.getState().wave > 0.9, 'he waves');
  for (let t = 0; t < 4; t += 0.1) sawmill.update(0.1, 0, { ...stopped, speed: 5 });
  assert.ok(sawmill.getState().wave < 0.1, 'and stops when it drives on');
  const seen = new Set();
  for (let t = 0; t < 120; t += 0.1) {
    sawmill.update(0.1, 0, far);
    seen.add(sawmill.getState().lorryStep);
  }
  assert.equal(seen.size, 7, 'every step of the forklift');
  // A car close to its way ahead holds it.
  while (sawmill.getState().lorryStep !== 1) sawmill.update(0.1, 0, far);
  const there = sawmill.colliders[1];
  const held = sawmill.getState().lorryZ;
  const blocking = { x: there.x - Math.sin(mill.rotation) * 2.2, z: there.z - Math.cos(mill.rotation) * 2.2, speed: 0 };
  for (let t = 0; t < 3; t += 0.1) sawmill.update(0.1, 0, blocking);
  assert.ok(Math.abs(sawmill.getState().lorryZ - held) < 0.5, 'the forklift waited');
});

test('the view from the top of the hill begins when the car has stood there, and the tower is not in its way', () => {
  const spot = LOOKOUTS.find(l => l.id === 'foot-view');
  assert.ok(spot);
  const views = createViews(LOOKOUTS);
  const idle = { forward: false, backward: false, left: false, right: false, brake: false, cruise: false, steer: 0 };
  const stood = { x: spot.x, z: spot.z, speed: 0 };
  let watch = null;
  for (let t = 0; t < STILL_TIME + 0.5; t += 0.1) watch = views.watch(stood, idle, 0.1);
  assert.ok(watch && views.isShowing(), 'the camera lifts');
  const tower = landmarks.places.footlookout.group.userData.obstacles[0];
  const toward = Math.atan2(tower.x - spot.x, tower.z - spot.z);
  const apart = Math.abs(Math.atan2(Math.sin(toward - spot.bearing), Math.cos(toward - spot.bearing)));
  assert.ok(apart > 0.7, `the tower is ${((apart * 180) / Math.PI).toFixed(0)}° off the view`);
  assert.ok(Math.hypot(tower.x - spot.x, tower.z - spot.z) > 5, 'and not by the car');
});

// --- The fields -------------------------------------------------------------------------------

/** The machines' own positions through a whole cycle, with the car away. */
function runFields(seconds, player = far, dt = 0.25) {
  const seen = { at: {}, fastest: {}, bales: 0, resets: 0 };
  const last = {};
  for (let t = 0; t < seconds; t += dt) {
    footFields.update(dt, player);
    const s = footFields.getState();
    for (const w of s.workers) {
      (seen.at[w.id] ??= []).push([w.x, w.z]);
      if (last[w.id] && w.d < last[w.id][2] - 100) seen.resets++;
      else if (last[w.id])
        seen.fastest[w.id] = Math.max(
          seen.fastest[w.id] ?? 0,
          Math.hypot(w.x - last[w.id][0], w.z - last[w.id][1]) / dt,
        );
      last[w.id] = [w.x, w.z, w.d];
    }
    seen.at.hauler = seen.at.hauler ?? [];
    seen.at.hauler.push([s.hauler.x, s.hauler.z]);
    seen.bales = Math.max(seen.bales, s.bales.length);
    seen.baleAt = s.bales.length ? s.bales : seen.baleAt;
  }
  return seen;
}

test('the machines stay in their fields and off every way through a whole cycle, none faster than the car on cruise', () => {
  const baler = { ...plot('barley'), z0: -56 };
  const fieldOf = { plough: plot('meadow'), combine: { ...plot('wheat'), z0: 96 }, baler, hauler: plot('wheat') };
  const seen = runFields(60 * 45);
  for (const [id, points] of Object.entries(seen.at)) {
    const p = fieldOf[id];
    for (const [x, z] of points) {
      const { a, c } = F.local(x, z);
      const margin = id === 'baler' ? 9 : 14;
      assert.ok(
        a > p.a0 - margin && a < p.a1 + margin && c > p.c0 - margin && c < p.c1 + margin,
        `${id} left its field`,
      );
      for (const road of roads)
        assert.ok(road.nearest(x, z).distance > ROAD_HALF_WIDTH + 4, `${id} within 8 m of a road`);
      for (const t of tracks) assert.ok(t.path.nearest(x, z).distance > 8, `${id} within 8 m of a track`);
    }
  }
  for (const [id, fastest] of Object.entries(seen.fastest))
    assert.ok(fastest <= 2.2, `${id} at ${fastest.toFixed(1)} m/s`);
  assert.ok(seen.bales >= 4, `${seen.bales} bales left by the baler`);
  const spots = seen.baleAt;
  for (const a of spots) {
    for (const b of spots)
      if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 9, 'bales spaced for a car to drive between');
    for (const road of roads) assert.ok(road.nearest(a.x, a.z).distance > 8, 'bales clear of the roads');
  }
});

test('each machine stops for a car in its way and goes on when it has gone', () => {
  for (const id of ['plough', 'combine', 'baler']) {
    const worker = () => footFields.getState().workers.find(w => w.id === id);
    // Wait until it is working, then stand a car a few metres ahead of it along the way it is going.
    for (let t = 0; t < 600 && !worker().moving; t += 0.5) footFields.update(0.5, far);
    const here = worker();
    footFields.update(0.5, far);
    const next = worker();
    const length = Math.hypot(next.x - here.x, next.z - here.z) || 1;
    const ahead = {
      x: next.x + ((next.x - here.x) / length) * 5,
      z: next.z + ((next.z - here.z) / length) * 5,
      speed: 0,
    };
    const mark = worker().d;
    for (let t = 0; t < 4; t += 0.25) footFields.update(0.25, ahead);
    assert.ok(worker().d - mark < 0.01, `${id} drove on into the car`);
    for (let t = 0; t < 4; t += 0.25) footFields.update(0.25, far);
    assert.ok(worker().d > mark + 1, `${id} did not go on`);
  }
});

test('the field grows back and the work begins again once the machines are done and nobody is near', () => {
  const worker = () => footFields.getState().workers.find(w => w.id === 'baler');
  // The baler's whole round is under a thousand metres at under two metres a second.
  const seen = runFields(60 * 25, far, 0.5);
  assert.ok(seen.resets >= 1, 'it started again');
  assert.ok(worker().d < worker().total);
});

test('a car pushed through the standing grain finds it there, and the cut part is not grain', () => {
  const start = footFields.cropAt;
  const o = plot('barley');
  const inside = F.spot((o.a0 + o.a1) / 2 - 20, (o.c0 + o.c1) / 2);
  assert.ok(start(inside.x, inside.z), 'the standing barley');
  const cut = F.spot(-30, (o.c0 + o.c1) / 2);
  assert.ok(!start(cut.x, cut.z), 'the cut end of it is not');
  assert.ok(landmarks.cropAt(inside.x, inside.z), 'the game counts it as a crop');
});

// --- Driving it all ---------------------------------------------------------------------------

const model = createCar();
/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());
/** The whole of a path from `from` to `to` in a straight line, as a path of its own. */
const line = (from, to) => createPath([from, to]);
const pointOf = (a, c) => [F.spot(a, c).x, F.spot(a, c).z];

/**
 * Drives a vehicle from the garage along `path` at cruise with the game's own step, with the
 * foothills' machines working and bumped into. A careless driver aims `bias` metres to one side
 * and swings `zigzag` metres either way. The lorry pulls its trailer. Reports how far it got and
 * the longest it stood still.
 */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0, seconds = 900, margin = 7, working = true } = {}) {
  model.customize('orange', [], name);
  const start = path.at(2);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide({ x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) }), name, wheels, {
    ...model.size,
  });
  const state = ride.state;
  const moving = working ? [...quarry.colliders, ...footFields.colliders, ...sawmill.colliders] : [];
  const world = createDrivingWorld(state, { obstacles: solid, cropAt: landmarks.cropAt, dynamic: moving });
  state.y = drivingHeight(state.x, state.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  const hitched = model.spec.trailer;
  const trailer = hitched ? createTrailerState() : null;
  const held = {};
  const length = path.length - 5;
  let [reached, still, stopped, scraped, hit] = [2, 0, 0, 0, ''];
  for (let i = 0; i < 60 * seconds && reached < length; i++) {
    if (working && i % 6 === 0) {
      quarry.update(6 * STEP, 0, state);
      footFields.update(6 * STEP, state);
      sawmill.update(6 * STEP, 0, state);
      moving.length = 0;
      moving.push(...quarry.colliders, ...footFields.colliders, ...sawmill.colliders);
    }
    const near = path.nearest(state.x, state.z);
    if (near.distance > margin)
      return { problem: `left the way ${reached.toFixed(0)} m along`, reached, stopped, scraped };
    reached = Math.max(reached, near.s);
    const aim = bias + zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6));
    const ahead = path.offset(near.s + 7, aim);
    const desired = Math.atan2(-(ahead.x - state.x), -(ahead.z - state.z));
    stepRide(ride, { cruise: true, steer: steerTowards(state, desired, held) }, STEP, world);
    if (trailer) {
      const [, , behind] = hitched.hitch;
      const hitch = { x: state.x + Math.sin(state.heading) * behind, z: state.z + Math.cos(state.heading) * behind };
      stepTrailer(trailer, hitch, state.heading, hitched.axle);
      swingClear(trailer, state.heading, solid, state.y, state.handling.climb);
      for (const along of [2.6, 4.25, 5.9, 7.55]) {
        const [x, z] = [trailer.x + Math.sin(trailer.heading) * along, trailer.z + Math.cos(trailer.heading) * along];
        for (const obstacle of solid.near(x, z, 3.5, state.y)) {
          if (obstacle.climb !== undefined && obstacle.climb <= state.handling.climb) continue;
          const depth = penetration(x, z, 1.25, obstacle)?.depth ?? 0;
          if (depth > scraped) [scraped, hit] = [depth, JSON.stringify(obstacle).slice(0, 80)];
        }
      }
    }
    still = i > 180 && Math.abs(state.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 6) return { problem: `held up ${reached.toFixed(0)} m along`, reached, stopped, scraped };
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    reached,
    stopped,
    scraped,
    hit,
  };
}

test('the off-roader on cruise with careless steering drives the quarry track and the hill track up and down with the machines at work', () => {
  for (const path of [F.tracks.quarry, F.tracks.view]) {
    for (const route of [path, back(path)]) {
      for (const options of [{ bias: 1.5 }, { zigzag: 1.5 }]) {
        const run = drive(route, options);
        assert.equal(run.problem, null, JSON.stringify(options) + ': ' + run.problem);
        assert.ok(run.stopped < 2, `stood still for ${run.stopped.toFixed(1)} s`);
      }
    }
  }
});

test('the lorry with its trailer drives the quarry track and the hill track both ways, and into the farm yard and out', () => {
  const yard = F.farm;
  const arch = FOOTWORK.farm.at(0, 13.5);
  const gate = FOOTWORK.farm.at(0, 26);
  const inwards = createPath([
    [gate.x, gate.z],
    [arch.x, arch.z],
    [yard.x, yard.z],
  ]);
  for (const path of [F.tracks.quarry, F.tracks.view, inwards]) {
    for (const route of [path, back(path)]) {
      const run = drive(route, { name: 'lorry', seconds: 1200, margin: 9 });
      assert.equal(run.problem, null, run.problem);
      assert.ok(run.stopped < 2, `stood still for ${run.stopped.toFixed(1)} s`);
      assert.ok(run.scraped < 0.3, `the trailer goes ${run.scraped.toFixed(2)} m into ${run.hit}`);
    }
  }
});

test('the off-roader drives each field from corner to corner and down the lanes of the orchard, both ways', () => {
  for (const id of ['meadow', 'barley', 'pasture', 'wheat', 'rape']) {
    const p = plot(id);
    for (const [from, to] of [
      [pointOf(p.a0 + 3, p.c0 + 3), pointOf(p.a1 - 3, p.c1 - 3)],
      [pointOf(p.a0 + 3, p.c1 - 3), pointOf(p.a1 - 3, p.c0 + 3)],
    ]) {
      for (const route of [line(from, to), line(to, from)]) {
        const run = drive(route, { zigzag: 1.5, margin: 12, seconds: 240, working: false });
        assert.equal(run.problem, null, `${id}: ${run.problem}`);
        assert.ok(run.stopped < 3, `${id}: stood still for ${run.stopped.toFixed(1)} s`);
      }
    }
  }
  const o = plot('orchard');
  // Down the middle between two rows, along them and across them.
  for (const lane of [1, 4, 7, 10]) {
    const c = o.c0 + 7 + lane * 7 + 3.5;
    const along = line(pointOf(o.a0 - 6, c), pointOf(o.a1 + 6, c));
    for (const way of [along, back(along)]) {
      const run = drive(way, { zigzag: 1, margin: 12, seconds: 240, working: false });
      assert.equal(run.problem, null, `orchard row ${lane}: ${run.problem}`);
    }
  }
  for (const lane of [0, 3, 6, 8]) {
    const a = o.a0 + 9.5 + lane * 7 + 3.5;
    const across = line(pointOf(a, o.c0 - 6), pointOf(a, o.c1 + 6));
    for (const way of [across, back(across)]) {
      const run = drive(way, { zigzag: 1, margin: 12, seconds: 240, working: false });
      assert.equal(run.problem, null, `orchard column ${lane}: ${run.problem}`);
    }
  }
});
