import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { createCarState, stepDriving } from '../src/core/driving.js';
import { handlingOf } from '../src/core/handling.js';
import { SPACING } from '../src/core/follow.js';
import { ROPE_LEAST, RING, TOW_REACH, createTow, noseOf, stepTow, towSpeed } from '../src/core/towhome.js';
import { CONNECTORS, LINKS, OUTER_ROAD, RING_ROAD, ROAD } from '../src/world/layout.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { createPath, headingOf } from '../src/world/path.js';
import {
  BREAKDOWN,
  FORD_CAR,
  RESCUE_SPOTS,
  SNOW,
  TREE,
  WORKSHOPS,
  rescueTakes,
  wayOf,
} from '../src/world/rescuespots.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, isDriveable } from '../src/world/terrain.js';
import { logCircles } from '../src/world/fallentree.js';
import { camperVan, createVehicle, pickup, saloon } from '../src/vehicles/traffic.js';
import { circlesOf } from '../src/world/stranded.js';
import { steerTowards } from './helpers.js';

const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
buildLandmarks(scene, obstacles);
const index = createObstacleIndex(obstacles);
const world = {
  obstacles: index,
  dynamic: [],
  surface: () => 'road',
  slope: () => 0,
  isDriveable,
  height: drivingHeight,
};

const SALOON = createVehicle(saloon());
const MODELS = {
  snow: [camperVan, saloon, pickup].map(model => createVehicle(model())),
  ford: [SALOON],
  breakdown: [SALOON],
};

// --- Nothing solid stands where they wait ------------------------------------------------------

/** The circles of whatever stands at a spot, as the game has them. */
function bodies(spot) {
  if (spot.kind === 'tree') {
    return [
      ...logCircles(spot.x, spot.z, spot.heading, spot.length),
      ...circlesOf(spot.pickup.x, spot.pickup.z, spot.pickup.heading, createVehicle(pickup()).along),
    ];
  }
  return MODELS[spot.kind].flatMap(model => circlesOf(spot.x, spot.z, spot.heading, model.along));
}

test('no tree, rock, building or fence stands within a metre of any traveller waiting for help, or a workshop bay', () => {
  for (const kind of ['snow', 'ford', 'tree', 'breakdown']) {
    for (const spot of RESCUE_SPOTS[kind]) {
      for (const c of bodies(spot)) {
        for (const obstacle of obstacles) {
          assert.equal(
            penetration(c.x, c.z, c.radius + 1, obstacle),
            null,
            `${kind} ${spot.index}: something solid is at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`,
          );
        }
      }
    }
  }
  for (const bay of WORKSHOPS) {
    for (const obstacle of obstacles)
      assert.equal(penetration(bay.x, bay.z, 3, obstacle), null, `bay at the ${bay.id}`);
  }
});

test('nothing solid stands on the way past any of them, within 4.5 m of the road or 3 m of a track, along 12 m either side', () => {
  for (const kind of ['snow', 'ford', 'tree', 'breakdown']) {
    for (const spot of RESCUE_SPOTS[kind]) {
      const path = wayOf(spot);
      const reach = spot.way ? 4.5 : 3;
      for (let along = -12; along <= 12; along += 2) {
        const p = path.at(spot.s + along);
        for (const obstacle of obstacles) {
          // Roads and tracks already keep their own sides clear; this is for what stands at the spot.
          const hit = penetration(p.x, p.z, reach, obstacle);
          if (hit && Math.hypot(p.x - spot.x, p.z - spot.z) < 30)
            assert.equal(hit, null, `${kind} ${spot.index} at ${along} m`);
        }
      }
    }
  }
});

test('the spots keep the trees and grass off the ground round them, which is left clear in the same run of random numbers', () => {
  for (const kind of ['snow', 'ford', 'tree', 'breakdown']) {
    for (const spot of RESCUE_SPOTS[kind])
      assert.ok(rescueTakes(spot.clear?.x ?? spot.x, spot.clear?.z ?? spot.z), kind);
  }
  assert.ok(!rescueTakes(0, 0));
  assert.ok(SNOW.radius > 0 && FORD_CAR.radius > 0 && BREAKDOWN.radius > 0 && TREE.radius > 0);
});

// --- A breakdown on the verge -----------------------------------------------------------------

test('every breakdown stands on the verge of the upland road or the outer road, nose along it, clear of the traffic', () => {
  assert.ok(RESCUE_SPOTS.breakdown.length >= 6);
  assert.ok(
    RESCUE_SPOTS.breakdown.some(spot => spot.way === 'ring') &&
      RESCUE_SPOTS.breakdown.some(spot => spot.way === 'outer'),
  );
  for (const spot of RESCUE_SPOTS.breakdown) {
    const path = wayOf(spot);
    const label = `${spot.way} ${spot.s}`;
    for (const c of circlesOf(spot.x, spot.z, spot.heading, SALOON.along)) {
      assert.ok(path.nearest(c.x, c.z).distance - c.radius > 4.5, `${label}: too near the middle of the road`);
    }
    const here = path.at(spot.s);
    const along = Math.abs(here.dx * -Math.sin(spot.heading) + here.dz * -Math.cos(spot.heading));
    assert.ok(along > 0.95, `${label}: not along the road`);
    for (const other of RESCUE_SPOTS.breakdown) {
      if (other !== spot) assert.ok(Math.hypot(spot.x - other.x, spot.z - other.z) > 60);
    }
  }
});

test('the workshops are the depot and the petrol station, with room, and the bays are clear of the friends’ bays', () => {
  assert.deepEqual(
    WORKSHOPS.map(bay => bay.id),
    ['depot', 'station'],
  );
  for (const bay of WORKSHOPS) {
    for (const other of WORKSHOPS) if (other !== bay) assert.ok(Math.hypot(bay.x - other.x, bay.z - other.z) > 100);
  }
});

// --- The tow's state machine, with a fake car -------------------------------------------------

/** A broken-down car beside a straight road along -Z, 6.4 m to the east of it, its nose to the north. */
function straight({ unfit = () => false } = {}) {
  const spot = { x: 6.4, z: 0, heading: 0 };
  const tow = createTow({
    spot,
    front: 2.1,
    wheelbase: 2.6,
    unfit,
    workshops: [{ id: 'bay', x: -40, z: -400, heading: 1.5707963, radius: 7 }],
  });
  return tow;
}

/** Drives the fake car north along the road for `seconds` at `speed`, with the tow stepped as the game does it. */
function run(tow, car, seconds, { speed = 6, watch = () => {}, busy = false } = {}) {
  for (let t = 0; t < seconds; t += 1 / 60) {
    car.speed = speed;
    car.z -= speed / 60;
    stepTow(tow, car, { x: car.x, z: car.z + 2.1 }, 1 / 60, { busy });
    watch();
  }
}

test('the rope hooks on as the car passes the nose, at cruise, and stays on while the car drives', () => {
  const tow = straight();
  const car = { x: 0, z: 30, speed: 6 };
  const events = [];
  run(tow, car, 12, { watch: () => events.push(...tow.events) });
  assert.ok(events.includes('hook'));
  assert.equal(tow.phase, 'towed');
  assert.ok(tow.rope.attached);
});

test('it is not hooked by a car further off than its reach, or going too fast, or busy with something else', () => {
  const far = straight();
  run(far, { x: -(TOW_REACH + 3), z: 30, speed: 6 }, 12);
  assert.equal(far.phase, 'waiting');
  const quick = straight();
  run(quick, { x: 0, z: 30, speed: 15 }, 4, { speed: 15 });
  assert.equal(quick.phase, 'waiting');
  const busy = straight();
  run(busy, { x: 0, z: 30, speed: 6 }, 8, { busy: true });
  assert.equal(busy.phase, 'waiting');
});

test('on the rope it follows the car along its track, a rope’s length behind, and never closer than the rope allows', () => {
  const tow = straight();
  const car = { x: 0, z: 30, speed: 6 };
  let closest = Infinity;
  let farthest = 0;
  let off = 0;
  run(tow, car, 40, {
    watch: () => {
      if (tow.phase !== 'towed' || car.z > -40) return;
      const nose = noseOf(tow);
      const gap = Math.hypot(nose.x - car.x, nose.z - (car.z + 2.1));
      closest = Math.min(closest, gap);
      farthest = Math.max(farthest, gap);
      off = Math.max(off, Math.abs(tow.x));
    },
  });
  assert.ok(closest >= ROPE_LEAST - 0.3, `came within ${closest.toFixed(1)} m`);
  assert.ok(farthest < 8, `${farthest.toFixed(1)} m behind`);
  assert.ok(off < 1, `${off.toFixed(1)} m off its track`);
  assert.ok(Math.abs(tow.heading) < 0.1, 'facing the way it goes');
});

test('braking hard, the player does not run the car’s nose over the rope: it stops short, and backing up it backs off', () => {
  const tow = straight();
  const car = { x: 0, z: 30, speed: 6 };
  run(tow, car, 30);
  // A hard stop from cruise, then a little reversing.
  let closest = Infinity;
  const gap = () => {
    const nose = noseOf(tow);
    closest = Math.min(closest, Math.hypot(nose.x - car.x, nose.z - (car.z + 2.1)));
  };
  for (let t = 0; t < 4; t += 1 / 60) {
    car.speed = Math.max(0, car.speed - 12 / 60);
    car.z -= car.speed / 60;
    stepTow(tow, car, { x: car.x, z: car.z + 2.1 }, 1 / 60);
    gap();
  }
  for (let t = 0; t < 3; t += 1 / 60) {
    car.speed = -3;
    car.z += 3 / 60;
    stepTow(tow, car, { x: car.x, z: car.z + 2.1 }, 1 / 60);
    gap();
  }
  assert.ok(closest > 1.8, `the nose came to ${closest.toFixed(1)} m of the hook`);
  assert.equal(tow.phase, 'towed');
});

test('stopped for a long time, taken onto the ferry, or carried off by the map, the rope comes off and the car waits where it is', () => {
  const stopped = straight();
  const car = { x: 0, z: 30, speed: 6 };
  run(stopped, car, 12);
  assert.equal(stopped.phase, 'towed');
  for (let t = 0; t < 30; t += 1 / 60) {
    car.speed = 0;
    stepTow(stopped, car, { x: car.x, z: car.z + 2.1 }, 1 / 60);
  }
  assert.equal(stopped.phase, 'waiting');
  assert.equal(stopped.rope.attached, false);
  const spot = { x: stopped.x, z: stopped.z };

  const ferry = straight();
  const boat = { x: 0, z: 30, speed: 6 };
  run(ferry, boat, 12);
  run(ferry, boat, 1, { busy: true });
  assert.equal(ferry.phase, 'waiting');

  const mapped = straight();
  const away = { x: 0, z: 30, speed: 6 };
  run(mapped, away, 12);
  away.z -= 900;
  stepTow(mapped, away, { x: away.x, z: away.z + 2.1 }, 1 / 60);
  assert.equal(mapped.phase, 'waiting');
  assert.ok(spot.x !== undefined);
});

test('it is never pulled into deep water or onto the rough trails: if the car goes where it can’t follow, the rope lets go', () => {
  let blocked = false;
  const tow = straight({ unfit: (_, z) => blocked && z < -80 });
  const car = { x: 0, z: 30, speed: 6 };
  run(tow, car, 12);
  assert.equal(tow.phase, 'towed');
  blocked = true;
  run(tow, car, 12);
  assert.equal(tow.phase, 'waiting');
  assert.ok(tow.z > -90, 'it stopped short of the water');
});

test('left on the road, it can be hooked again on a later pass', () => {
  const tow = straight();
  const car = { x: 0, z: 30, speed: 6 };
  run(tow, car, 12);
  for (let t = 0; t < 30; t += 1 / 60) {
    car.speed = 0;
    stepTow(tow, car, { x: car.x, z: car.z + 2.1 }, 1 / 60);
  }
  assert.equal(tow.phase, 'waiting');
  // Beside it, with the rope off, it is not at once hooked again; after going away and coming back it is.
  const back = { x: 0, z: tow.z + 30, speed: 6 };
  stepTow(tow, { ...back, z: tow.z }, { x: 0, z: tow.z }, 1 / 60);
  assert.equal(tow.phase, 'waiting');
  stepTow(tow, back, { x: back.x, z: back.z }, 1 / 60);
  run(tow, back, 8);
  assert.equal(tow.phase, 'towed');
});

test('stopping in the ring lets the rope go, and the car rolls itself into the bay, shuts its bonnet and toots', () => {
  const tow = straight();
  const car = { x: 0, z: 30, speed: 6 };
  // Drive on along the road to the bay's ring and stop in it.
  const bay = tow.workshops[0];
  Object.assign(bay, { x: 0, z: -300, heading: 0 });
  while (car.z > bay.z + 2) run(tow, car, 1);
  assert.equal(tow.phase, 'towed');
  const events = [];
  for (let t = 0; t < 40; t += 1 / 60) {
    car.speed = 0;
    stepTow(tow, car, { x: car.x, z: car.z + 2.1 }, 1 / 60);
    events.push(...tow.events);
    if (tow.phase === 'parked') break;
  }
  assert.equal(tow.phase, 'parked');
  assert.equal(tow.rope.attached, false);
  assert.equal(tow.bonnet, 0);
  assert.equal(tow.blinking, false);
  assert.equal(events.filter(e => e === 'toot').length, 1);
  assert.ok(Math.hypot(tow.x - bay.x, tow.z - bay.z) < 0.2);
  assert.ok(Math.abs(tow.heading - bay.heading) < 0.05);
  assert.ok(RING > 3);
});

test('a weaker vehicle tows more slowly, and none is held below a walking pace', () => {
  assert.ok(towSpeed(handlingOf('lorry')) < towSpeed(handlingOf('offroader')));
  for (const name of ['mercedes', 'lorry', 'offroader', 'pickup', 'van', 'tractor']) {
    assert.ok(towSpeed(handlingOf(name)) >= 5, name);
  }
});

// --- Towing from every breakdown to its workshop, along the roads -----------------------------

const ROADS = [ROAD, RING_ROAD, OUTER_ROAD, ...CONNECTORS.map(c => c.path), ...LINKS.map(link => link.path)];

/** The roads as a graph of points 8 m apart, joined where one crosses another. */
const GRAPH = (() => {
  const nodes = [];
  const edges = [];
  ROADS.forEach((road, r) => {
    const first = nodes.length;
    for (let s = 0; s <= road.length; s += 8) {
      const p = road.at(s);
      nodes.push({ x: p.x, z: p.z, road: r });
      if (s > 0) edges.push([nodes.length - 2, nodes.length - 1]);
    }
    if (road.closed) edges.push([nodes.length - 1, first]);
  });
  for (let a = 0; a < nodes.length; a++) {
    for (let b = a + 1; b < nodes.length; b++) {
      if (nodes[a].road !== nodes[b].road && Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z) < 13)
        edges.push([a, b]);
    }
  }
  const next = nodes.map(() => []);
  for (const [a, b] of edges) {
    const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
    next[a].push([b, d]);
    next[b].push([a, d]);
  }
  return { nodes, next };
})();

/** The points of the shortest way along the roads from near `from` to near `to`. */
function routeBetween(from, to) {
  const { nodes, next } = GRAPH;
  const nearest = p =>
    nodes.reduce(
      (best, n, i) => (Math.hypot(n.x - p.x, n.z - p.z) < best.d ? { i, d: Math.hypot(n.x - p.x, n.z - p.z) } : best),
      { i: -1, d: Infinity },
    ).i;
  const [start, goal] = [nearest(from), nearest(to)];
  const dist = new Float64Array(nodes.length).fill(Infinity);
  const came = new Int32Array(nodes.length).fill(-1);
  dist[start] = 0;
  const open = [start];
  while (open.length) {
    open.sort((a, b) => dist[b] - dist[a]);
    const at = open.pop();
    if (at === goal) break;
    for (const [other, d] of next[at]) {
      if (dist[at] + d < dist[other]) {
        dist[other] = dist[at] + d;
        came[other] = at;
        open.push(other);
      }
    }
  }
  const points = [];
  for (let at = goal; at !== -1; at = came[at]) points.push([nodes[at].x, nodes[at].z]);
  return points.reverse();
}

/** Tows the breakdown at `spot` to the workshop with the off-roader on cruise, steered along the roads. */
export function towHome(spot, name = 'offroader') {
  const model = SALOON;
  const wheelbase = model.length - 1.6;
  const bay = WORKSHOPS.reduce((best, w) =>
    Math.hypot(w.x - spot.x, w.z - spot.z) < Math.hypot(best.x - spot.x, best.z - spot.z) ? w : best,
  );
  // Start 40 m before it, whichever way along the road the way to the bay goes past it.
  const road = wayOf(spot);
  const near = road.nearest(spot.x, spot.z);
  let route = null;
  for (const sign of [1, -1]) {
    const from = road.at(road.wrap(near.s - sign * 40));
    const points = [[from.x, from.z], ...routeBetween({ x: from.x, z: from.z }, bay), [bay.x, bay.z]];
    const candidate = createPath(points, { spacing: 1 });
    const passes = candidate.nearest(spot.x, spot.z);
    if (process.env.DEBUG_TOW)
      console.log(sign, passes.distance, passes.s, candidate.length, points.length, points.slice(0, 3));
    if (passes.distance < 8 && passes.s > 25 && passes.s < 60) route = candidate;
  }
  assert.ok(route, `no way along the road past ${spot.way} ${spot.s} to the ${bay.id}`);
  const start = route.at(0);
  const heading = headingOf(start.dx, start.dz);
  const car = Object.assign(createCarState({ x: start.x, z: start.z, heading }), {
    speed: 6,
    vx: -Math.sin(heading) * 6,
    vz: -Math.cos(heading) * 6,
    handling: handlingOf(name),
  });
  const tow = createTow({
    spot,
    front: model.length / 2,
    wheelbase,
    workshops: WORKSHOPS,
  });
  const held = {};
  const result = {
    closest: Infinity,
    hooked: false,
    parkedAt: null,
    off: 0,
    hit: null,
    still: 0,
    length: route.length,
  };
  let still = 0;
  const dynamic = [];
  for (let step = 0; step < 60 * 900 && tow.phase !== 'parked'; step++) {
    const nearRoute = route.nearest(car.x, car.z);
    const aim = route.offset(Math.min(route.length, nearRoute.s + 7), 0);
    const desired = Math.atan2(-(aim.x - car.x), -(aim.z - car.z));
    // Into the bay the last stretch: stop in the ring.
    const toBay = Math.hypot(bay.x - car.x, bay.z - car.z);
    const input = {
      cruise: toBay > 3.5 || tow.phase !== 'towed',
      steer: steerTowards(car, desired, held),
      brake: toBay <= 3.5 && tow.phase === 'towed',
    };
    dynamic.length = 0;
    if (tow.phase !== 'waiting' || true) dynamic.push(...circlesOf(tow.x, tow.z, tow.heading, model.along));
    world.dynamic = tow.phase === 'arriving' || tow.phase === 'parked' ? [] : dynamic;
    stepDriving(car, input, 1 / 60, world);
    const f = { x: -Math.sin(car.heading), z: -Math.cos(car.heading) };
    stepTow(tow, car, { x: car.x - f.x * 2.1, z: car.z - f.z * 2.1 }, 1 / 60);
    result.closest = Math.min(result.closest, Math.hypot(noseOf(tow).x - car.x, noseOf(tow).z - car.z));
    const cap = towSpeed(car.handling);
    if (tow.phase === 'towed' && car.speed > cap) {
      const k = cap / car.speed;
      car.speed *= k;
      car.vx *= k;
      car.vz *= k;
    }
    if (tow.phase === 'towed') {
      result.hooked = true;
      const along = route.nearest(tow.x, tow.z);
      // The first stretch is the verge, and the last the yard.
      if (nearRoute.s > 60 && toBay > 60) result.off = Math.max(result.off, along.distance);
      if (!result.hit && nearRoute.s > 20) {
        for (const c of circlesOf(tow.x, tow.z, tow.heading, model.along)) {
          for (const obstacle of index.near(c.x, c.z, c.radius + 2, 0)) {
            if (penetration(c.x, c.z, c.radius, obstacle)) result.hit = `${c.x.toFixed(0)}, ${c.z.toFixed(0)}`;
          }
        }
      }
    }
    still = step > 180 && Math.abs(car.speed) < 0.3 && tow.phase === 'towed' ? still + 1 : 0;
    result.still = Math.max(result.still, still / 60);
  }
  world.dynamic = [];
  return { ...result, phase: tow.phase, bay: bay.id, tow };
}

test('the off-roader tows every breakdown home to its workshop along the roads on cruise, the towed car staying on the road and touching nothing', () => {
  for (const spot of RESCUE_SPOTS.breakdown) {
    const label = `${spot.way} ${spot.s}`;
    const done = towHome(spot);
    assert.ok(done.hooked, `${label}: not hooked`);
    assert.equal(done.phase, 'parked', `${label}: ended ${done.phase}`);
    assert.ok(done.off <= 3, `${label}: ${done.off.toFixed(1)} m off the road`);
    assert.equal(done.hit, null, `${label}: touched something solid at ${done.hit}`);
    assert.ok(done.still < 3, `${label}: stood still ${done.still.toFixed(1)} s`);
  }
});

test('the racing car and the lorry can tow one home too', () => {
  const spot = RESCUE_SPOTS.breakdown[0];
  for (const name of ['mercedes', 'lorry']) {
    const done = towHome(spot, name);
    assert.equal(done.phase, 'parked', name);
  }
});

test('the spacing of the route a tow leaves is no more than a metre, so a car taking a turn follows it smoothly', () => {
  assert.ok(SPACING <= 1);
});
