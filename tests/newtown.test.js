import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { VEHICLES } from '../src/core/journal.js';
import { baseOf, createParkUp, stepParkUp } from '../src/core/parkup.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { buildNewtownSites } from '../src/world/landmarks/newtownsites.js';
import { buildNewtownStation } from '../src/world/landmarks/newtownstation.js';
import { BASES } from '../src/world/bases.js';
import { BASE_MARKS, baseAt } from '../src/ui/mapart.js';
import {
  NEWTOWN,
  OUTER_ROAD,
  PLACES,
  VALLEY_RADIUS,
  inBeach,
  inNewtown,
  insideFence,
  onForecourt,
} from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, isDriveable } from '../src/world/terrain.js';
import { between, distanceTo } from './footgaps.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);
const NAMES = ['newtownstreets', 'newtownhouses', 'newtownsites', 'newtownstation'];

const STEP = 1 / 60;
const { road, ring, streets, policeBay, ambulanceBay } = NEWTOWN;
/** The road in and every street, by name. */
const ways = [['road', road], ['ring', ring], ...Object.entries(streets)];

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());

/** In through each bay forwards and out of it forwards, from the street and back to it. */
const BAY_WAYS = [
  [
    'police bay',
    createPath([
      [1056, 471],
      [1064, 457],
      [policeBay.x - 6, policeBay.z],
      [policeBay.x + 7, policeBay.z],
      [1091, 457],
      [1092, 471],
    ]),
  ],
  [
    'ambulance bay',
    createPath([
      [1022, 642],
      [1006, 634],
      [ambulanceBay.x, ambulanceBay.z + 6],
      [ambulanceBay.x, ambulanceBay.z - 7],
      [1006, 600],
      [1022, 592],
    ]),
  ],
];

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
 * Drives a vehicle along `path` at cruise with the game's own step, in the world as it is (see
 * gorge.test.js), swinging `zigzag` metres either way. Reports how far it got and the longest it
 * stood still.
 */
function drive(path, { name = 'offroader', zigzag = 0, seconds = 600, slow = false } = {}) {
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
  const held = {};
  const length = path.length - 5;
  let [reached, still, stopped, along] = [2, 0, 0, 2];
  for (let i = 0; i < 60 * seconds && reached < length; i++) {
    const near = follow(path, car.x, car.z, along);
    along = near.s;
    if (near.distance > 7) return { problem: `left the way ${reached.toFixed(0)} m along`, stopped };
    reached = Math.max(reached, near.s);
    const ahead = path.offset(near.s + 7, zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6)));
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    // Through a yard, slowly, as anyone would.
    const control = { cruise: true, steer: steerTowards(car, desired, held) };
    if (slow) control.cruiseSpeed = 3;
    stepRide(ride, control, STEP, world);
    still = i > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 8) return { problem: `held up ${reached.toFixed(0)} m along`, stopped };
  }
  return { problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null, stopped };
}

/** The town's own solid things: its landmarks' and the scenery's inside its fence and up its neck. */
const mine = obstacles.filter(o => {
  const [x, z] = 'ax' in o ? [(o.ax + o.bx) / 2, (o.az + o.bz) / 2] : [o.x, o.z];
  return inNewtown(x, z, -3);
});

test('the new town lies east of the valley, its road leaving the outer road up a valley, and its fence is closed but for the road', () => {
  const nearest = Math.min(...NEWTOWN.outline(0).map(([x, z]) => Math.hypot(x, z)));
  assert.ok(nearest > VALLEY_RADIUS + 40, `out past the valley, ${nearest.toFixed(0)} m from its middle`);
  const start = road.at(0);
  assert.ok(OUTER_ROAD.nearest(start.x, start.z).distance < 1, 'its road leaves the outer road');
  for (const [name, path] of ways) {
    for (const p of path.samples) assert.ok(insideFence(p.x, p.z, 4), `${name} at ${p.s.toFixed(0)} m`);
  }
  const round = NEWTOWN.outline(3);
  let closed = 0;
  for (const [x, z] of round) {
    const { s, distance } = road.nearest(x, z);
    if (Math.hypot(x, z) < VALLEY_RADIUS + 2 || (s < NEWTOWN.neck.to && distance < NEWTOWN.neck.width + 1)) continue;
    // The road to the beach leaves by the far corner, through a cleft of its own.
    if (inBeach(x, z, -1)) continue;
    assert.equal(isDriveable(x, z), false, `out past the fence at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    closed++;
  }
  assert.ok(closed > round.length * 0.9, 'the fence goes almost all the way round');
  const { neck } = NEWTOWN;
  for (let s = neck.from; s < neck.to; s += 2) {
    for (const side of [-1, 1]) {
      const { x, z } = road.offset(s, side * (neck.width + 3));
      if (Math.hypot(x, z) < VALLEY_RADIUS + 2 || NEWTOWN.outside(x, z) < 0) continue;
      assert.equal(isDriveable(x, z), false, `out past the neck's side at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
  }
  for (const id of ['newtown', 'newtown-police', 'newtown-hospital']) {
    const place = PLACES.find(p => p.id === id);
    assert.ok(place && inNewtown(place.x, place.z, 2), id);
    assert.ok(isDriveable(place.arrive.x, place.arrive.z), `${id} is arrived at on driveable ground`);
  }
});

test('its road climbs gently, its streets lie level, and both lie level from side to side', () => {
  for (const [name, path] of ways) {
    for (let s = 3; s < path.length - 9; s += 1) {
      const [a, b] = [path.at(s), path.at(s + 6)];
      const grade = Math.abs(drivingHeight(b.x, b.z) - drivingHeight(a.x, a.z)) / 6;
      assert.ok(grade < (name === 'road' ? 0.12 : 0.02), `${name} climbs ${grade.toFixed(2)} at ${s} m`);
      const lean =
        Math.abs(
          drivingHeight(a.x - a.dz * 1.2, a.z + a.dx * 1.2) - drivingHeight(a.x + a.dz * 1.2, a.z - a.dx * 1.2),
        ) / 2.4;
      assert.ok(lean < 0.1, `${name} leans ${lean.toFixed(2)} at ${s} m`);
    }
  }
});

test('nothing solid stands within 4.5 m of the middle of the road in or of a street', () => {
  for (const [name, path] of ways) {
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      for (const obstacle of solid.near(p.x, p.z, 6.5)) {
        if (obstacle.climb) continue;
        assert.equal(penetration(p.x, p.z, 4.5, obstacle), null, `${name}: blocked ${s} m along`);
      }
    }
  }
});

test('no gap of 1 to 5.5 m is left between two solid things in the town, or between one and its fence', () => {
  const faults = [];
  const where = o => ('ax' in o ? [(o.ax + o.bx) / 2, (o.az + o.bz) / 2] : [o.x, o.z]);
  // Its fence, every half metre round, but where the road comes in.
  const fence = [];
  const round = NEWTOWN.outline(0);
  round.forEach(([ax, az], k) => {
    const [bx, bz] = round[(k + 1) % round.length];
    for (let t = 0; t < 1; t += 0.1) fence.push([ax + (bx - ax) * t, az + (bz - az) * t]);
  });
  const open = fence.filter(([x, z]) => !road.isNear(x, z, NEWTOWN.neck.width + 4));
  for (const o of mine) {
    const reach =
      'ax' in o ? Math.hypot(o.bx - o.ax, o.bz - o.az) / 2 : 'halfX' in o ? Math.hypot(o.halfX, o.halfZ) : o.radius;
    const [x, z] = where(o);
    const near = [...solid.near(x, z, reach + 14)];
    for (const other of near) {
      if (other === o) continue;
      const gap = between(o, other);
      if (!(gap.gap > 1 && gap.gap < 5.5)) continue;
      // Not where something else, touching either, fills the gap between them.
      const filled = near.some(c => {
        if (c === o || c === other) return false;
        for (let k = 0; k <= 12; k++) {
          const [px, pz] = [gap.p[0] + ((gap.q[0] - gap.p[0]) * k) / 12, gap.p[1] + ((gap.q[1] - gap.p[1]) * k) / 12];
          if (distanceTo(c, px, pz) < 0.05) return true;
        }
        return false;
      });
      if (filled) continue;
      const [ox, oz] = where(other);
      faults.push(
        `a gap of ${gap.gap.toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)} to ${ox.toFixed(0)}, ${oz.toFixed(0)}`,
      );
    }
    // And to the fence.
    const fenced = Math.min(...open.map(([fx, fz]) => distanceTo(o, fx, fz)));
    if (fenced > 1 && fenced < 5.5)
      faults.push(`a gap of ${fenced.toFixed(1)} m to the fence at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
  assert.deepEqual([...new Set(faults)], []);
});

test('the police yard and the hospital forecourt each have a clear paved bay, big enough for a fire engine and with room to turn', () => {
  for (const [name, bay] of [
    ['police', policeBay],
    ['ambulance', ambulanceBay],
  ]) {
    const [fx, fz] = [-Math.sin(bay.heading), -Math.cos(bay.heading)];
    // Ten metres by four, and a metre round it, clear and paved.
    for (let along = -5.5; along <= 5.5; along += 0.5) {
      for (let across = -2.5; across <= 2.5; across += 0.5) {
        const [x, z] = [bay.x + fx * along - fz * across, bay.z + fz * along + fx * across];
        assert.ok(onForecourt(x, z), `${name} bay paved at ${along}, ${across}`);
        for (const o of solid.near(x, z, 2))
          assert.ok(distanceTo(o, x, z) > 0, `${name} bay clear at ${along}, ${across}`);
      }
    }
    assert.ok(
      Math.abs(drivingHeight(bay.x + fx * 5, bay.z + fz * 5) - drivingHeight(bay.x - fx * 5, bay.z - fz * 5)) < 0.05,
    );
    // Nothing within four metres of the way in through it and out of it, for a long vehicle's swing.
    const way = BAY_WAYS.find(([label]) => label.startsWith(name))[1];
    for (let s = 0; s <= way.length; s += 0.5) {
      const p = way.at(s);
      for (const o of solid.near(p.x, p.z, 6)) {
        if (o.climb) continue;
        assert.ok(
          distanceTo(o, p.x, p.z) > 2.6,
          `${name}: ${distanceTo(o, p.x, p.z).toFixed(1)} m from something ${s} m along`,
        );
      }
    }
  }
});

test('a police car, an ambulance and a rapid-response car stopped in their bays park up there, and the police station and the hospital answer them', () => {
  for (const [vehicle, bay, place] of [
    ['police', policeBay, 'newtown-police'],
    ['ambulance', ambulanceBay, 'newtown-hospital'],
    ['rv', ambulanceBay, 'newtown-hospital'],
  ]) {
    const { arrow, door, ...base } = baseOf(BASES, vehicle);
    const vehicles = vehicle === 'police' ? ['police'] : ['ambulance', 'rv'];
    assert.deepEqual(base, { vehicles, place, ...bay });
    assert.ok(Math.hypot(door.x - bay.x, door.z - bay.z) < 15, 'it answers from close by');
    // Under the canopy, the arrow bobs clear over it.
    if (vehicle !== 'police') assert.ok(arrow - 0.45 - 0.75 > NEWTOWN.hospital.canopy.height + 0.5);
    const park = createParkUp(BASES);
    const events = [];
    for (let t = 0; t < 2; t += STEP) events.push(stepParkUp(park, vehicle, { x: bay.x, z: bay.z, speed: 0 }, STEP));
    assert.ok(events.includes('parked'), `${vehicle} parks up in its bay`);
    // While it is driven, its base's picture stands in for the place's on the maps.
    const mark = BASE_MARKS.find(m => m.vehicles.includes(vehicle));
    assert.equal(baseAt(place), null);
    mark.shown = true;
    assert.equal(baseAt(place), mark);
    mark.shown = false;
  }
  const station = buildNewtownStation(new THREE.Group(), []);
  const run = seconds => {
    const seen = [];
    for (let t = 0; t < seconds; t += STEP) {
      station.update(STEP, 0);
      seen.push(station.getState());
    }
    return seen;
  };
  const still = { lamps: { police: 0, ambulance: 0 }, waves: { police: 0, ambulance: 0 }, out: 0 };
  const quiet = ({ lamps, waves, out }) => ({ lamps, waves, out });
  assert.deepEqual(quiet(run(1).at(-1)), still);
  // The police car parked: the lamp over the door comes on, and the officer waves a while and stops.
  station.setResponder('police');
  let seen = run(12);
  assert.ok(
    seen.some(state => state.waves.police > 0.9),
    'the officer waves',
  );
  assert.ok(seen.at(-1).waves.police < 0.01, 'and stops after a while');
  assert.equal(seen.at(-1).lamps.police, 1);
  assert.ok(
    seen.every(state => state.lamps.ambulance === 0 && state.out === 0),
    'and the hospital does nothing',
  );
  // The ambulance parked instead: the canopy's lamps come on, and a paramedic comes out and waves.
  station.setResponder('ambulance');
  seen = run(14);
  assert.equal(seen.at(-1).lamps.police, 0);
  assert.equal(seen.at(-1).lamps.ambulance, 1);
  assert.equal(seen.at(-1).out, 1, 'the paramedic comes out');
  assert.ok(
    seen.some(state => state.waves.ambulance > 0.9),
    'and waves',
  );
  // Out there the paramedic stands well clear of the bay, big enough for a fire engine.
  const { paramedic } = seen.at(-1);
  const [fx, fz] = [-Math.sin(ambulanceBay.heading), -Math.cos(ambulanceBay.heading)];
  const [dx, dz] = [paramedic.x - ambulanceBay.x, paramedic.z - ambulanceBay.z];
  assert.ok(Math.abs(dx * fz - dz * fx) > 1.75 + 2, 'clear of the bay');
  // The rapid-response car in the same bay is answered just the same.
  station.setResponder(baseOf(BASES, 'rv').vehicles[0]);
  seen = run(1);
  assert.equal(seen.at(-1).out, 1);
  assert.equal(seen.at(-1).lamps.ambulance, 1);
  // Gone again, the paramedic goes back in and the lamps go out.
  station.setResponder(null);
  seen = run(8);
  assert.deepEqual(quiet(seen.at(-1)), still);
});

test('every vehicle drives the road in and out again, round the streets, and in and out of both bays', () => {
  const lap = [
    ['loop', streets.loop],
    ['south loop', back(streets.loopSouth)],
    ['avenue', streets.avenue],
    ['lanes', streets.laneNorth],
    ['gravel lane', streets.laneSouth],
  ];
  for (const name of VEHICLES) {
    const routes = [['in', road], ['out', back(road)], ...BAY_WAYS];
    if (name === 'offroader' || name === 'lorry' || name === 'mountaintruck') routes.push(...lap);
    for (const [label, route] of routes) {
      const slow = label.includes('bay');
      const run = drive(route, { name, zigzag: slow ? 0 : 0.6, slow });
      assert.equal(run.problem, null, `${name} ${label}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `${name} ${label}: stood still for ${run.stopped.toFixed(1)} s`);
    }
  }
});

test('the cranes slew slowly and work: the jib turns, stops a while, and the hook goes down and up', () => {
  const sites = landmarks.places.newtownsites.group;
  const jibs = [];
  sites.traverse(o => o.userData.crane && jibs.push(o));
  assert.equal(jibs.length, NEWTOWN.cranes.length);
  // Seen from over the town, so that only what is near enough to be made out there is kept moving.
  const camera = new THREE.PerspectiveCamera(60, 1.5, 1, 3000);
  camera.position.set(NEWTOWN.x, NEWTOWN.level + 80, NEWTOWN.z + 200);
  camera.lookAt(NEWTOWN.x, NEWTOWN.level, NEWTOWN.z);
  landmarks.show(camera);
  const update = dt => landmarks.update(dt, 0.2, { player: { x: NEWTOWN.x, z: NEWTOWN.z } });
  const turns = jibs.map(() => ({ last: null, fastest: 0, moved: 0, paused: 0 }));
  for (let i = 0; i < 1200; i++) {
    update(0.1);
    jibs.forEach((jib, k) => {
      const t = turns[k];
      const angle = jib.rotation.y;
      if (t.last !== null) {
        const rate = Math.abs(angle - t.last) / 0.1;
        t.fastest = Math.max(t.fastest, rate);
        t.moved += Math.abs(angle - t.last);
        if (rate < 1e-4) t.paused++;
      }
      t.last = angle;
    });
  }
  for (const t of turns) {
    assert.ok(t.fastest < 0.2, `slews at ${t.fastest.toFixed(2)} rad/s`);
    assert.ok(t.moved > 1, `turned ${t.moved.toFixed(1)} rad in two minutes`);
    assert.ok(t.paused > 100, 'and stood still a while');
  }
});

test('the town is a few draw calls and its buildings are left for after the start', () => {
  let [calls, triangles, machines] = [0, 0, 0];
  for (const name of NAMES) {
    const place = landmarks.places[name];
    assert.ok(place.sight <= 1200, `${name} is drawn from ${place.sight} m`);
    place.group.traverse(o => {
      // What only shows while a base answers a first responder is hidden, and is not drawn.
      if (!o.isMesh || !o.visible || !o.parent.visible) return;
      calls++;
      const per = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      // A machine on a building plot is only whole near the camera.
      if (o.isSkinnedMesh) machines += per;
      else triangles += per * (o.isInstancedMesh ? o.count : 1);
    });
  }
  // The police station's and the hospital's lamps and the officer with an arm are four of the
  // meshes; two each of the garage's own police cars and ambulances, parked there, are two more,
  // some 94,000 of the triangles while they are near and 6,000 from further off; and the open car,
  // the sidecar and the hay pickup are among those parked at the shop, some 8,000 each.
  const parked = landmarks.places.newtownstation.group.children.filter(object => object.isLOD);
  const per = level =>
    parked.reduce((sum, { levels }) => {
      const { geometry, count } = levels[level].object;
      return sum + (count * (geometry.index ?? geometry.attributes.position).count) / 3;
    }, 0);
  assert.equal(parked.length, 2);
  assert.ok(per(0) < 95000, `${per(0)} triangles of responders near`);
  assert.ok(per(1) < 6500, `${per(1)} triangles of responders far off`);
  // The machines on the building plots are the works' own, two meshes each and not drawn unless in view:
  // the diggers and the two mixer lorries.
  // The residents' cars are one more in each part of the town: 48 of them in their far shapes, some
  // 60,000 of the triangles, until the camera is near.
  // The lamps, the benches, the bins, the young trees' guards and the mats of the police's fence are each one shape
  // kept once and drawn for all of its kind: four more.
  assert.ok(calls <= 54, `${calls} meshes`);
  assert.ok(machines < 135000, `${machines} triangles of machines on the plots, were they all near`);
  // 268,000 with people of plain boxes. The modelled ones add 49,326, near and far shapes counted
  // together though only one of them is drawn: 48 builders, buyers and gardeners are in the meshes of
  // their place and take 29,500 fewer from 90 m, and the children and whoever walks about are the rest.
  // The building sites modelled on real ones are another 95,000, near and far shapes together: every panel of
  // their fences, every pallet and every bay of scaffold is counted in both.
  // The police station, the hospital and what stands about them are some 19,000 more than they were as boxes, the
  // far shapes of the vehicles parked at the shop among them, and the streets' lamps, benches and bins 3,000.
  assert.ok(triangles - per(0) + per(1) < 440000, `${Math.round(triangles - per(0) + per(1))} triangles`);
  // A roof over the emergency entrance's bay, for the camera.
  const { canopy } = NEWTOWN.hospital;
  const under = landmarks.roofs.some(roof => {
    const out = {};
    if (Math.hypot(ambulanceBay.x - roof.x, ambulanceBay.z - roof.z) > roof.reach + 2) return false;
    roof.read(ambulanceBay.x, (canopy.z0 + canopy.z1) / 2, out);
    return out.outside < 1;
  });
  assert.ok(under, 'a roof over the bay under the canopy');
});

test('each crane is as high and reaches as far as the plan of its site says', () => {
  const cranes = [];
  landmarks.places.newtownsites.group.traverse(object => object.userData.crane && cranes.push(object));
  assert.equal(cranes.length, NEWTOWN.cranes.length);
  for (const [k, { height, jib: reach }] of NEWTOWN.cranes.entries()) {
    const [mast] = cranes[k].children;
    cranes[k].updateMatrixWorld(true);
    // The jib points along +X as it is made, and is turned by the group.
    mast.geometry.computeBoundingBox();
    const jib = mast.geometry.boundingBox.max.x;
    const top = new THREE.Box3().setFromObject(mast).max.y - NEWTOWN.level;
    assert.ok(Math.abs(jib - reach) < 1.2, `crane ${k} reaches ${jib.toFixed(1)} m, not ${reach}`);
    assert.ok(top > height && top < height + 6, `crane ${k} is ${top.toFixed(1)} m high`);
  }
});

test('nothing of another mesh lies flat just over the asphalt and the pavements, which would hide it from further off', () => {
  // The asphalt is drawn a little nearer than it is (see RIBBON in scenery.js), and what lies in it is of its mesh.
  const laid = { asphalt: [], others: [] };
  const [a, b, c, normal] = Array.from({ length: 4 }, () => new THREE.Vector3());
  landmarks.places.newtownstreets.group.traverse(object => {
    if (!object.isMesh) return;
    const { index, attributes } = object.geometry;
    const list = object.material.polygonOffset ? laid.asphalt : laid.others;
    // Of what stands there many times the first will do: they all stand on the same level ground.
    const place = new THREE.Matrix4();
    // Those further off than that are another mesh of the same shape, or of a plainer one.
    if (object.isInstancedMesh)
      (object.count ? object : object.parent.children.find(o => o.count)).getMatrixAt(0, place);
    for (let i = 0; i < (index ?? attributes.position).count; i += 3) {
      [a, b, c].forEach((corner, k) =>
        corner.fromBufferAttribute(attributes.position, index ? index.getX(i + k) : i + k).applyMatrix4(place),
      );
      normal.crossVectors(b.clone().sub(a), c.clone().sub(a));
      const twice = normal.length();
      const height = Math.max(a.y, b.y, c.y) - NEWTOWN.level;
      if (twice < 0.02 || normal.y < twice * 0.9 || height > 0.2) continue;
      const color = new THREE.Color().fromBufferAttribute(attributes.color, index ? index.getX(i) : i).getHexString();
      list.push({ x: Math.round(a.x), z: Math.round(a.z), height, color });
    }
  });
  assert.deepEqual(laid.others, []);
  // The squares of bark round the young trees, two triangles each, over the slabs of the pavement; and the bays' lines.
  const bark = laid.asphalt.filter(({ color }) => color === '846c55');
  assert.ok(bark.length > 10, `${bark.length / 2} squares of bark`);
  assert.ok(laid.asphalt.filter(({ color }) => color === 'ecebe4').length > 100, 'white lines');
  const paving = laid.asphalt.filter(({ color, height }) => !['846c55', 'ecebe4'].includes(color) && height < 0.2);
  const highest = Math.max(...paving.map(({ height }) => height));
  for (const { height } of bark)
    assert.ok(height > highest + 0.002, `bark at ${height}, the pavement up to ${highest}`);
});
