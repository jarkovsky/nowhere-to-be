import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { HULL, RAMP } from '../src/core/ferry.js';
import { VEHICLES } from '../src/core/journal.js';
import { angleDelta } from '../src/core/math.js';
import { samplePlace } from '../src/core/nature.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld, surfaceUnder } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  HARBOUR,
  HARBOUR_LANE,
  HARBOUR_QUAY,
  ISLAND,
  ISLAND_QUAY,
  LOOKOUTS,
  OUTER_ROAD,
  PLACES,
  SEA,
  SPAWN,
  TRACKS,
  VALLEY_RADIUS,
  inHarbour,
  inRocktown,
  insideFence,
  onIsland,
  winterness,
} from '../src/world/layout.js';
import { ISLAND_RAILS } from '../src/world/island.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, isDriveable, quayHeight, terrainHeight, waterDepth, waterLevel } from '../src/world/terrain.js';
import { between, trapsBetween } from './footgaps.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const tracks = TRACKS.filter(track => track.laid === 'harbour' || track.laid === 'island');
/** The roads and every track, by name. */
const ways = [
  ['road', HARBOUR.road],
  ['street', HARBOUR.street],
  ['quayside', HARBOUR.quayside],
  ['breakwater', HARBOUR.breakwater],
  ['island-loop', ISLAND.loop],
  ['island-street', ISLAND.townStreet],
  ['island-quay', ISLAND.quayRoad],
  ...tracks.map(t => [t.id, t.path]),
];
const roads = ['road', 'street', 'quayside', 'breakwater', 'island-loop', 'island-street', 'island-quay'];
const { dock, mole, front } = HARBOUR;

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());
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
  let [reached, still, stopped, scraped, lowest] = [2, 0, 0, 0, Infinity];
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
    lowest = Math.min(lowest, car.y);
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
    lowest,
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

/** Whether a car could stand at (x, z): on driveable, dry, fairly level ground with nothing solid about it. */
function roomAt(x, z) {
  if (!isDriveable(x, z) || waterLevel(x, z) > terrainHeight(x, z)) return false;
  const ground = terrainHeight(x, z);
  for (let k = 0; k < 8; k++) {
    const [px, pz] = [x + Math.cos((k * Math.PI) / 4) * 3, z + Math.sin((k * Math.PI) / 4) * 3];
    if (Math.abs(terrainHeight(px, pz) - ground) > 1.5) return false;
  }
  return ![...solid.near(x, z, 5)].some(o => penetration(x, z, 3, o));
}

/** Points every `step` metres round the outline `points`, each with the way out of it. */
function aroundOutline(points, step) {
  const area = points.reduce((sum, [x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length];
    return sum + x * nz - nx * z;
  }, 0);
  const outward = Math.sign(area);
  const found = [];
  points.forEach(([x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length];
    const length = Math.hypot(nx - x, nz - z);
    for (let d = 0; d < length; d += step) {
      const t = d / length;
      // Out is to the right of the way round for a shape drawn anticlockwise (with z down), to the left otherwise.
      found.push({
        x: x + (nx - x) * t,
        z: z + (nz - z) * t,
        ox: ((nz - z) / length) * outward,
        oz: (-(nx - x) / length) * outward,
      });
    }
  });
  return found;
}

test('the harbour lies east of the valley, joined to it only where its road goes in, and the island lies out at sea in a fence of its own', () => {
  const start = HARBOUR.road.at(0);
  assert.ok(OUTER_ROAD.nearest(start.x, start.z).distance < 1, 'its road leaves the outer road');
  const bearing = ((Math.atan2(start.z, start.x) * 180) / Math.PI + 360) % 360;
  assert.ok(bearing > 350 || bearing < 20, `its road leaves the outer road at ${bearing.toFixed(0)}°`);
  for (const [name, path] of ways) {
    for (const p of path.samples) {
      const inside = name.startsWith('island')
        ? onIsland(p.x, p.z, 8)
        : inHarbour(p.x, p.z, 4) || insideFence(p.x, p.z, 8);
      assert.ok(inside, `${name} at ${p.s.toFixed(0)} m`);
    }
  }
  // Just outside the harbour's fence nothing can be driven on, but where it lies in the valley's.
  let closed = 0;
  const outline = aroundOutline(HARBOUR.outline, 2);
  for (const { x: ex, z: ez, ox, oz } of outline) {
    const [x, z] = [ex + ox * 3, ez + oz * 3];
    assert.ok(!inHarbour(x, z), `out of the harbour at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    if (Math.hypot(x, z) < VALLEY_RADIUS) continue;
    assert.equal(isDriveable(x, z), false, `out past the fence at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    closed++;
  }
  assert.ok(closed > outline.length * 0.9, 'the fence goes almost all the way round');
  // It keeps well clear of the rock town's fence, and the island's fence stands out over the sea all round.
  for (const { x, z } of outline)
    assert.ok(!inRocktown(x, z, -20), `by the rock town at (${x.toFixed(0)}, ${z.toFixed(0)})`);
  const { fence } = ISLAND;
  for (let k = 0; k < 360; k++) {
    const angle = (k / 360) * Math.PI * 2;
    const [x, z] = [fence.x + Math.cos(angle) * (fence.rx + 3), fence.z + Math.sin(angle) * (fence.rz + 3)];
    assert.equal(isDriveable(x, z), false, `out past the island's fence at ${k}°`);
    const [ix, iz] = [fence.x + Math.cos(angle) * (fence.rx - 2), fence.z + Math.sin(angle) * (fence.rz - 2)];
    assert.ok(waterDepth(ix, iz) > 2, `the island's fence stands in the sea at ${k}°`);
    assert.ok(!inHarbour(x, z) && Math.hypot(x, z) > VALLEY_RADIUS + 200);
  }
  for (const place of ['harbour', 'harbour-quay', 'harbour-shipyard', 'harbour-lighthouse']) {
    const at = PLACES.find(p => p.id === place);
    assert.ok(at && inHarbour(at.x, at.z, 4), place);
  }
  for (const place of ['island', 'island-volcano']) {
    const at = PLACES.find(p => p.id === place);
    assert.ok(at && onIsland(at.x, at.z, 20), place);
  }
  assert.ok(LOOKOUTS.some(lookout => lookout.id === 'harbour'));
  assert.ok(LOOKOUTS.some(lookout => lookout.id === 'island-crater'));
  // It is not winter on the coast.
  for (const [x, z] of [
    [HARBOUR.x, HARBOUR.z],
    [front, -380],
    [ISLAND.x, ISLAND.z],
  ]) {
    assert.equal(winterness(x, z), 0);
  }
});

test('the island is at least 340 m across and its cone rises 60 to 100 m out of the sea, with a crater in its top', () => {
  const xs = ISLAND.outline.map(([x]) => x);
  const zs = ISLAND.outline.map(([, z]) => z);
  assert.ok(
    Math.max(...xs) - Math.min(...xs) >= 340,
    `${(Math.max(...xs) - Math.min(...xs)).toFixed(0)} m east to west`,
  );
  assert.ok(
    Math.max(...zs) - Math.min(...zs) >= 340,
    `${(Math.max(...zs) - Math.min(...zs)).toFixed(0)} m north to south`,
  );
  assert.ok(Math.max(...xs) < 1800, 'inside the edge of the world');
  const { cone, crater } = ISLAND;
  const foot = terrainHeight(cone.x - cone.foot - 10, cone.z);
  let rim = 0;
  for (let k = 0; k < 24; k++) {
    const angle = (k / 24) * Math.PI * 2;
    rim = Math.max(rim, terrainHeight(cone.x + Math.cos(angle) * cone.rim, cone.z + Math.sin(angle) * cone.rim));
  }
  assert.ok(rim - SEA.level >= 60 && rim - SEA.level <= 100, `the rim stands ${(rim - SEA.level).toFixed(0)} m high`);
  assert.ok(rim - foot >= 50, `the rim stands ${(rim - foot).toFixed(0)} m over its foot`);
  assert.ok(terrainHeight(cone.x, cone.z) < rim - 6, 'the crater is a hollow');
  assert.ok(waterLevel(cone.x, cone.z) < terrainHeight(cone.x, cone.z), 'and dry');
  assert.ok(rim - terrainHeight(crater.x, crater.z) < 4, 'the track climbs to the rim');
});

test('its roads and tracks climb gently and lie level from side to side', () => {
  for (const [name, path] of [...ways, ['dock', HARBOUR.dockWay]]) {
    for (let s = 3; s < path.length - 9; s += 1) {
      const [a, b] = [path.at(s), path.at(s + 6)];
      const grade = Math.abs(drivingHeight(b.x, b.z, -Infinity) - drivingHeight(a.x, a.z, -Infinity)) / 6;
      assert.ok(grade < 0.2, `${name} climbs ${grade.toFixed(2)} at ${s} m`);
      const lean =
        Math.abs(
          drivingHeight(a.x - a.dz * 1.2, a.z + a.dx * 1.2, -Infinity) -
            drivingHeight(a.x + a.dz * 1.2, a.z - a.dx * 1.2, -Infinity),
        ) / 2.4;
      assert.ok(lean < 0.2, `${name} leans ${lean.toFixed(2)} at ${s} m`);
      assert.ok(
        waterLevel(a.x, a.z) < terrainHeight(a.x, a.z) || quayHeight(a.x, a.z) !== null,
        `${name} is wet at ${s} m`,
      );
    }
  }
});

test('nothing solid stands within 3 m of a track or 4.5 m of a road', () => {
  for (const [name, path] of ways) {
    const road = roads.includes(name);
    const half = road ? 4.5 : 3;
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      const level = drivingHeight(p.x, p.z, -Infinity);
      for (const obstacle of solid.near(p.x, p.z, half + 2)) {
        if (obstacle.base !== undefined && level + 1 <= obstacle.base) continue;
        if (obstacle.top !== undefined && level >= obstacle.top) continue;
        if (obstacle.climb) continue;
        assert.equal(penetration(p.x, p.z, half, obstacle), null, `${name}: blocked ${s} m along`);
      }
    }
  }
});

test('no gap of 1 to 5.7 m is left between two solid things in the harbour or on the island', () => {
  const here = o => {
    const [x, z] = 'ax' in o ? [(o.ax + o.bx) / 2, (o.az + o.bz) / 2] : [o.x, o.z];
    return inHarbour(x, z, -10) || onIsland(x, z);
  };
  // Things at different heights, as the kerb along the top of the dry dock's steps and the foot of
  // them, leave no gap between them.
  const band = o => [o.base ?? -Infinity, (o.top ?? Infinity) - 0.4];
  const level = (o, other) => band(o)[0] < band(other)[1] && band(other)[0] < band(o)[1];
  const faults = [];
  for (const o of obstacles.filter(here)) {
    const reach =
      'ax' in o ? Math.hypot(o.bx - o.ax, o.bz - o.az) / 2 : 'halfX' in o ? Math.hypot(o.halfX, o.halfZ) : o.radius;
    const [x, z] = 'ax' in o ? [(o.ax + o.bx) / 2, (o.az + o.bz) / 2] : [o.x, o.z];
    const near = [...solid.near(x, z, reach + 14)];
    for (const other of near) {
      if (other === o || !level(o, other)) continue;
      if (
        trapsBetween(
          o,
          other,
          near.filter(c => c !== o && c !== other && level(o, c)),
        )
      )
        faults.push(`a gap of ${between(o, other).gap.toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
  assert.deepEqual([...new Set(faults)], []);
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

test('the lorry pulls its trailer along the road in, through the town and along the quays both ways', () => {
  for (const name of ['road', 'street', 'quayside']) {
    const path = ways.find(([id]) => id === name)[1];
    for (const route of [path, back(path)]) {
      const run = drive(route, { name: 'lorry', seconds: 1200 });
      assert.equal(run.problem, null, `${name}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `${name}: stood still for ${run.stopped.toFixed(1)} s`);
      assert.ok(run.scraped < 0.3, `${name}: the trailer goes ${run.scraped.toFixed(2)} m into something`);
    }
  }
});

test('every vehicle drives down the dry dock’s ramp to its floor and back up, and the floor is dry', () => {
  for (const name of VEHICLES) {
    for (const [way, route] of [
      ['down', HARBOUR.dockWay],
      ['up', back(HARBOUR.dockWay)],
    ]) {
      const run = drive(route, { name, seconds: 300 });
      assert.equal(run.problem, null, `the ${name} ${way}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `the ${name} ${way}: stood still for ${run.stopped.toFixed(1)} s`);
    }
  }
  const end = HARBOUR.dockWay.at(HARBOUR.dockWay.length);
  assert.ok(Math.abs(terrainHeight(end.x, end.z) - dock.floor) < 0.3, 'the way ends on the floor');
  assert.ok(SEA.level - dock.floor >= 8, `the floor is ${(SEA.level - dock.floor).toFixed(1)} m below the sea`);
  for (let x = dock.x0 + 6; x < front - 3; x += 4) {
    for (let z = dock.floorZ0 + 1; z < dock.floorZ1 - 1; z += 3) {
      assert.ok(waterLevel(x, z) < terrainHeight(x, z), `water in the dock at (${x}, ${z})`);
      assert.ok(isDriveable(x, z), `the floor at (${x}, ${z})`);
    }
  }
});

test('a car on the floor of the dry dock driven at its gates or its sides is stopped, not thrown, and can back away', () => {
  const middle = (dock.floorZ0 + dock.floorZ1) / 2;
  const spawns = [
    { where: 'the gates', x: front - 30, z: middle, heading: headingOf(1, 0) },
    { where: 'the gates, slantwise', x: front - 30, z: middle - 4, heading: headingOf(1, 0.4) },
    { where: 'the steps', x: (dock.x0 + front) / 2, z: middle, heading: headingOf(0, -1) },
    { where: 'the head', x: dock.x0 + 30, z: middle, heading: headingOf(-1, 0) },
    { where: 'the parapet', x: (dock.x0 + dock.rampTo) / 2, z: middle, heading: headingOf(0, 1) },
  ];
  for (const name of ['offroader', 'tractor']) {
    for (const spawn of spawns) {
      const { ride, drive: go } = standing(name, spawn);
      let air = 0;
      go({ forward: true }, 10, ({ chassis }) => (air = Math.max(air, chassis.air)));
      assert.ok(air < 0.5, `the ${name} at ${spawn.where}: ${air.toFixed(1)} s in the air`);
      assert.ok(ride.state.x < front - 0.5, `the ${name} through ${spawn.where}`);
      assert.ok(Math.abs(ride.state.y - dock.floor) < 1, `the ${name} up ${spawn.where}`);
      const from = { x: ride.state.x, z: ride.state.z };
      go({ backward: true }, 6);
      assert.ok(Math.hypot(ride.state.x - from.x, ride.state.z - from.z) > 3, `the ${name} at ${spawn.where}: stuck`);
    }
  }
});

test('no quay edge, dry dock edge or breakwater edge can be driven off, at cruise or flat out', () => {
  let tried = 0;
  for (const { a, b, kind } of [...HARBOUR.edges, ...ISLAND.edges]) {
    if (kind === 'ramp') continue;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
    for (let d = 5; d < length - 5; d += 12) {
      const at = { x: a.x + ux * d, z: a.z + uz * d };
      // The quay is on the high side.
      const high = terrainHeight(at.x - uz * 4, at.z + ux * 4) > terrainHeight(at.x + uz * 4, at.z - ux * 4) ? 1 : -1;
      const [nx, nz] = [-uz * high, ux * high];
      const drop = terrainHeight(at.x + nx * 4, at.z + nz * 4) - terrainHeight(at.x - nx * 4, at.z - nz * 4);
      if (drop < 0.8) continue;
      const spawn = { x: at.x + nx * 14, z: at.z + nz * 14, heading: headingOf(-nx, -nz) };
      const top = terrainHeight(at.x + nx * 1.5, at.z + nz * 1.5);
      // Only from the quay, or ground above it.
      if (!roomAt(spawn.x, spawn.z) || terrainHeight(spawn.x, spawn.z) < top - 0.3) continue;
      for (const input of [{ cruise: true }, { forward: true }]) {
        const { ride, drive: go } = standing('offroader', spawn);
        let [beyond, air] = [Infinity, 0];
        go(input, 8, ({ state, chassis }) => {
          beyond = Math.min(beyond, (state.x - at.x) * nx + (state.z - at.z) * nz);
          air = Math.max(air, chassis.air);
        });
        const where = `${kind} edge at (${at.x.toFixed(0)}, ${at.z.toFixed(0)})`;
        assert.ok(beyond > 0.6, `${where}: over the edge`);
        assert.ok(ride.state.y > top - 1, `${where}: down off the quay`);
        assert.ok(air < 0.5, `${where}: thrown`);
        tried++;
      }
    }
  }
  assert.ok(tried > 80, `${tried} tries`);
  // Off the breakwater's road to either side, at its walls.
  for (let s = mole.from + 12; s < HARBOUR.breakwater.length - 6; s += 18) {
    const p = HARBOUR.breakwater.at(s);
    for (const side of [-1, 1]) {
      for (const input of [{ cruise: true }, { forward: true }]) {
        const { ride, drive: go } = standing('offroader', {
          x: p.x,
          z: p.z,
          heading: headingOf(-p.dz * side, p.dx * side),
        });
        go(input, 8);
        const { distance } = HARBOUR.breakwater.nearest(ride.state.x, ride.state.z);
        assert.ok(distance < mole.half - 0.3, `off the breakwater ${s} m along`);
        assert.ok(ride.state.y > mole.level - 1, `down off the breakwater ${s} m along`);
      }
    }
  }
});

test('a rail stops a car driven at a cliff on the island from the high side, at cruise and flat out', () => {
  assert.ok(ISLAND_RAILS.length >= 2);
  for (const line of ISLAND_RAILS) {
    for (let k = 1; k < line.length; k++) {
      assert.ok(Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z) < 3.3, 'posts close together');
    }
  }
  let tried = 0;
  for (const line of ISLAND_RAILS) {
    for (let k = 4; k < line.length - 4; k += 9) {
      const [p, q] = [line[k - 1], line[k + 1]];
      const length = Math.hypot(q.x - p.x, q.z - p.z);
      const [nx, nz] = [-(q.z - p.z) / length, (q.x - p.x) / length];
      const at = line[k];
      const high = terrainHeight(at.x + nx * 6, at.z + nz * 6) > terrainHeight(at.x - nx * 6, at.z - nz * 6) ? 1 : -1;
      const spawn = { x: at.x + nx * 15 * high, z: at.z + nz * 15 * high, heading: headingOf(-nx * high, -nz * high) };
      if (!roomAt(spawn.x, spawn.z)) continue;
      for (const input of [{ cruise: true }, { forward: true }]) {
        const { drive: go } = standing('offroader', spawn);
        let [nearest, through, air] = [Infinity, false, 0];
        let last = { x: spawn.x, z: spawn.z };
        go(input, 10, ({ state, chassis }) => {
          for (let j = 1; j < line.length; j++) {
            nearest = Math.min(nearest, segmentDistance(state, line[j - 1], line[j]));
            through ||= segmentsCross(last, state, line[j - 1], line[j]);
          }
          last = { x: state.x, z: state.z };
          air = Math.max(air, chassis.air);
        });
        const where = `at (${at.x.toFixed(0)}, ${at.z.toFixed(0)})`;
        assert.ok(!through && nearest > 0.5, `${where}: through the rail`);
        assert.ok(air < 0.5, `${where}: ${air.toFixed(1)} s in the air`);
        tried++;
      }
    }
  }
  assert.ok(tried > 40, `${tried} tries`);
});

test('a car driven off the island’s road towards the sea anywhere stays on the island', () => {
  const loop = ISLAND.loop;
  for (let s = 0; s < loop.length; s += 40) {
    const p = loop.at(s);
    const [dx, dz] = [p.x - ISLAND.x, p.z - ISLAND.z];
    const length = Math.hypot(dx, dz);
    const { ride, drive: go } = standing('offroader', { x: p.x, z: p.z, heading: headingOf(dx / length, dz / length) });
    go({ cruise: true }, 15);
    const { x, z } = ride.state;
    assert.ok(onIsland(x, z, 4), `off the island from ${s} m along the road`);
    assert.ok(waterDepth(x, z) < 1, `into the sea from ${s} m along the road`);
  }
});

test('the ferry lane runs from the harbour’s quay out past the breakwater to the island’s, smooth, deep and clear of the quays', () => {
  const [from, to] = [HARBOUR_LANE.at(0), HARBOUR_LANE.at(HARBOUR_LANE.length)];
  assert.ok(Math.hypot(from.x - HARBOUR_QUAY.dock.x, from.z - HARBOUR_QUAY.dock.z) < 0.01);
  assert.ok(Math.hypot(to.x - ISLAND_QUAY.dock.x, to.z - ISLAND_QUAY.dock.z) < 0.01);
  // A crossing of a minute or two at the ferry's 9 m/s.
  assert.ok(HARBOUR_LANE.length / 9 > 25 && HARBOUR_LANE.length / 9 < 120, `${HARBOUR_LANE.length.toFixed(0)} m`);
  const step = 4;
  let tightest = Infinity;
  for (let s = 0; s + 2 * step <= HARBOUR_LANE.length; s += 2) {
    const [a, b, c] = [HARBOUR_LANE.at(s), HARBOUR_LANE.at(s + step), HARBOUR_LANE.at(s + 2 * step)];
    const turn = Math.abs(angleDelta(Math.atan2(b.z - a.z, b.x - a.x), Math.atan2(c.z - b.z, c.x - b.x)));
    if (turn > 1e-9) tightest = Math.min(tightest, step / turn);
  }
  assert.ok(tightest > 70, `${tightest.toFixed(0)} m round`);
  for (let s = 0; s <= HARBOUR_LANE.length; s += 3) {
    for (const side of [-12, -6, 0, 6, 12]) {
      const p = HARBOUR_LANE.offset(s, side);
      if (quayHeight(p.x, p.z) !== null) continue;
      assert.equal(waterLevel(p.x, p.z), SEA.level, `dry at ${s.toFixed(0)} m, ${side} m aside`);
      assert.ok(
        waterDepth(p.x, p.z) >= 4,
        `${waterDepth(p.x, p.z).toFixed(1)} m at ${s.toFixed(0)} m, ${side} m aside`,
      );
    }
    // Well clear of the breakwater, and of the berths along the container quay and in the fish basin.
    const p = HARBOUR_LANE.at(s);
    const { distance } = HARBOUR.breakwater.nearest(p.x, p.z);
    assert.ok(distance > mole.half + 20, `${distance.toFixed(0)} m from the breakwater at ${s.toFixed(0)} m`);
    assert.ok(p.z > HARBOUR.fish.z1 || p.x > front + 80, `by the ships' berths at ${s.toFixed(0)} m`);
  }
  // The ferry at either dock lies in deep water from end to end.
  for (const quay of [HARBOUR_QUAY, ISLAND_QUAY]) {
    const out = { x: -Math.sin(quay.dock.heading), z: -Math.cos(quay.dock.heading) };
    const side = { x: out.z, z: -out.x };
    let shallowest = Infinity;
    for (let along = -HULL.halfLength - RAMP; along <= HULL.halfLength + RAMP; along += 1.5) {
      for (let across = -HULL.halfBeam; across <= HULL.halfBeam; across += 1.65) {
        const [x, z] = [quay.dock.x + out.x * along + side.x * across, quay.dock.z + out.z * along + side.z * across];
        if (quayHeight(x, z) !== null) continue;
        shallowest = Math.min(shallowest, waterDepth(x, z));
      }
    }
    assert.ok(shallowest >= 2.5, `${shallowest.toFixed(2)} m under the ferry`);
  }
  // The quays the ships lie at have 6 to 8 m of water along them.
  for (let z = dock.z1 + 10; z < HARBOUR.containers.z1 - 10; z += 20) {
    const depth = waterDepth(front + 6, z);
    assert.ok(depth >= 6 && depth <= 16, `${depth.toFixed(1)} m along the container quay at ${z}`);
  }
});

test('the cone’s cinders and the black sand slow a car, the lava is crawled over as rock, and the roads across them are gravel', () => {
  const cone = TRACKS.find(track => track.id === 'island-cone').path;
  for (let s = 60; s < cone.length - 10; s += 40) {
    const p = cone.at(s);
    if (ISLAND.lava.reach(p.x, p.z) < 1.05) assert.equal(surfaceUnder(p.x, p.z), 'track', `over the lava at ${s} m`);
    else if (Math.hypot(p.x - ISLAND.cone.x, p.z - ISLAND.cone.z) < ISLAND.cone.foot - 10)
      assert.equal(surfaceUnder(p.x, p.z), 'cinders', `the cone track at ${s} m`);
  }
  const { lava, beach } = ISLAND;
  assert.equal(surfaceUnder(lava.x, lava.z), 'rock');
  const sand = ISLAND.beachWay.at(ISLAND.beachWay.length);
  assert.equal(surfaceUnder(sand.x, sand.z), 'cinders', 'the black sand where the track reaches the beach');
  assert.ok(Math.hypot(sand.x - beach.x, sand.z - beach.z) < beach.reach);
  for (let s = 0; s < ISLAND.loop.length; s += 5) {
    const p = ISLAND.loop.at(s);
    assert.equal(surfaceUnder(p.x, p.z), 'gravel', `the road round the island at ${s} m`);
  }
});

test('the sea is heard along the quays and round the island, and not back in the valley', () => {
  for (const [x, z] of [
    [front - 10, -100],
    [HARBOUR.lighthouse.x, HARBOUR.lighthouse.z],
    [ISLAND.quay.x, ISLAND.quay.z],
    [ISLAND.beach.x, ISLAND.beach.z - 10],
  ]) {
    const place = samplePlace(x, z);
    assert.ok(place.coast > 0.6 && place.sea > 0.6, `at (${x}, ${z})`);
  }
  assert.equal(samplePlace(300, 0).coast, 0);
});

test('the harbour and the island have their own landmarks, and the sea stretches out past the edge of the world', () => {
  for (const name of ['harbour', 'island', 'sea']) {
    let meshes = 0;
    landmarks.places[name].group.traverse(m => m.isMesh && meshes++);
    assert.ok(meshes > 0 && meshes < 40, `${name}: ${meshes} meshes`);
  }
  const box = new THREE.Box3().setFromObject(landmarks.places.sea.group);
  assert.ok(box.max.x > 4000 && box.min.z < -4000 && box.max.z > 4000, 'out to the haze');
});

test('the harbour and the island are left out of the picture at the start, where mountains hide them, and drawn from the rock town above them', () => {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.5, 1900);
  const look = (x, z, at) => {
    camera.position.set(x, terrainHeight(x, z) + 4, z);
    camera.lookAt(at.x, SEA.quay, at.z);
    camera.updateMatrixWorld();
    landmarks.show(camera);
    return ['harbour', 'island'].filter(name => landmarks.places[name].shown);
  };
  // Looking east from where the car starts; from the rock town's far edge, which sees down through
  // the gap to the harbour; and from its western heights, which see out to the island's cone.
  assert.deepEqual(look(SPAWN.x, SPAWN.z, { x: 1200, z: 0 }), []);
  assert.deepEqual(look(960, -1420, { x: 1200, z: 0 }), ['harbour']);
  assert.deepEqual(look(640, -1080, ISLAND.crater), ['harbour', 'island']);
  // The sea is drawn from anywhere, so the world's edge never shows.
  assert.equal(landmarks.places.sea.shown, true);
});
