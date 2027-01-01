import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { VEHICLES } from '../src/core/journal.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld, surfaceUnder } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { beachSand, firmTo } from '../src/world/beachground.js';
import { BEACH, NEWTOWN, PLACES, SEA, inBeach, polygonDistance } from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { surfReach } from '../src/world/surf.js';
import { drivingHeight, isDriveable, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { between, distanceTo } from './footgaps.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);
const NAMES = ['beachshore', 'beachlight', 'beachrocks', 'beachcamp', 'beachwild'];

const STEP = 1 / 60;
const { road, tracks, finds, onShore, widthAt, shoreAt } = BEACH;
const ways = [['road', road], ...Object.entries(tracks)];

const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());
/** A way along the sand from z to z, `d(z)` metres in from the water. */
const along = (from, to, d, every = 25) => {
  const points = [];
  const way = Math.sign(to - from);
  for (let z = from; way * (to - z) > 0; z += way * every) points.push(z);
  return createPath([...points, to].map(z => onShore(z, d(z))).map(({ x, z }) => [x, z]));
};

function follow(path, x, z, from) {
  const { samples, spacing } = path;
  let best = null;
  const first = Math.max(0, Math.floor((from - 20) / spacing));
  const last = Math.min(samples.length - 1, Math.ceil((from + 40) / spacing));
  for (let i = first; i <= last; i++) {
    const d = (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2;
    if (!best || d < best.d) best = { d, s: samples[i].s };
  }
  return { s: best.s, distance: Math.sqrt(best.d) };
}

const model = createCar();
/** A vehicle put down at (x, z), and `step(control)`, the game's own. */
function putDown(name, x, z, heading) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide({ x, z, heading }), name, wheels, { ...model.size });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles: solid, cropAt: landmarks.cropAt });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  return { car, step: control => stepRide(ride, control, STEP, world) };
}

/** Drives a vehicle along `path` at cruise, as in newtown.test.js. */
function drive(path, { name = 'offroader', zigzag = 0, seconds = 600 } = {}) {
  const start = path.at(2);
  const { car, step } = putDown(name, start.x, start.z, headingOf(start.dx, start.dz));
  const held = {};
  const length = path.length - 6;
  let [reached, still, stopped, s] = [2, 0, 0, 2];
  for (let i = 0; i < 60 * seconds && reached < length; i++) {
    const near = follow(path, car.x, car.z, s);
    s = near.s;
    if (near.distance > 8) return { problem: `left the way ${reached.toFixed(0)} m along`, stopped };
    reached = Math.max(reached, near.s);
    const ahead = path.offset(near.s + 7, zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6)));
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    step({ cruise: true, steer: steerTowards(car, desired, held) });
    still = i > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 8) return { problem: `held up ${reached.toFixed(0)} m along`, stopped };
  }
  return { problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null, stopped };
}

const where = o => ('ax' in o ? [(o.ax + o.bx) / 2, (o.az + o.bz) / 2] : [o.x, o.z]);
const mine = obstacles.filter(o => inBeach(...where(o), 3));

test('the beach is long and very wide, open sand from the dunes to the water, falling gently into the sea', () => {
  assert.ok(BEACH.south - BEACH.north > 800, `${BEACH.south - BEACH.north} m long`);
  for (let z = 965; z < 1750; z += 5) {
    const wide = widthAt(z) - 3;
    assert.ok(wide > 58 && wide < 135, `${wide.toFixed(0)} m wide at ${z}`);
    let last = null;
    for (let d = wide; d > -40; d -= 2) {
      const { x } = onShore(z, d);
      const h = terrainHeight(x, z);
      if (last !== null)
        assert.ok(Math.abs(h - last) < 1.2, `a step of ${(h - last).toFixed(2)} m at ${x.toFixed(0)}, ${z}`);
      last = h;
    }
    // Waded into for a good way, and too deep for the car well short of the fence.
    const at = d => onShore(z, d).x;
    assert.ok(isDriveable(at(-12), z), `into the water at ${z}`);
    if (Math.abs(z - BEACH.bank.z) > 75) assert.ok(!isDriveable(at(-50), z), `but not out to sea at ${z}`);
  }
});

test('its fence is closed but for the cleft its road comes in by, and the place on the map is arrived at on the way in', () => {
  const { outline, neck } = BEACH;
  for (let k = 0; k < outline.length; k++) {
    const [[ax, az], [bx, bz]] = [outline[k], outline[(k + 1) % outline.length]];
    const length = Math.hypot(bx - ax, bz - az);
    for (let t = 0; t < 1; t += 1 / length) {
      const [mx, mz] = [ax + (bx - ax) * t, az + (bz - az) * t];
      let [nx, nz] = [(bz - az) / length, -(bx - ax) / length];
      if (polygonDistance(outline, mx + nx, mz + nz) < 0) [nx, nz] = [-nx, -nz];
      const [x, z] = [mx + nx * 3, mz + nz * 3];
      if (polygonDistance(outline, x, z) < 1 || road.isNear(x, z, neck.width + 1)) continue;
      assert.equal(isDriveable(x, z), false, `out past the fence at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
  }
  assert.ok(NEWTOWN.streets.loopSouth.nearest(road.at(0).x, road.at(0).z).distance < 8, 'the road leaves the town');
  for (const [name, path] of ways) {
    for (const p of path.samples) assert.ok(isDriveable(p.x, p.z), `${name} at ${p.s.toFixed(0)} m`);
  }
  const place = PLACES.find(p => p.id === 'beach');
  assert.ok(inBeach(place.x, place.z) && isDriveable(place.arrive.x, place.arrive.z));
});

test('the road climbs gently, and nothing solid stands near its middle or a track’s', () => {
  for (let s = 3; s < road.length - 9; s += 1) {
    const [a, b] = [road.at(s), road.at(s + 6)];
    const grade = Math.abs(drivingHeight(b.x, b.z) - drivingHeight(a.x, a.z)) / 6;
    assert.ok(grade < 0.12, `climbs ${grade.toFixed(2)} at ${s} m`);
  }
  for (const [name, path] of ways) {
    const room = name === 'road' ? 4.5 : 3;
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      for (const obstacle of solid.near(p.x, p.z, room + 2)) {
        if (obstacle.climb) continue;
        assert.equal(penetration(p.x, p.z, room, obstacle), null, `${name}: blocked ${s} m along`);
      }
    }
  }
});

test('no gap of 1 to 5.5 m is left between two solid things on the beach', () => {
  const faults = [];
  for (const o of mine) {
    const reach =
      'ax' in o ? Math.hypot(o.bx - o.ax, o.bz - o.az) / 2 : 'halfX' in o ? Math.hypot(o.halfX, o.halfZ) : o.radius;
    const [x, z] = where(o);
    const near = [...solid.near(x, z, reach + 14)];
    for (const other of near) {
      if (other === o) continue;
      const gap = between(o, other);
      if (!(gap.gap > 1 && gap.gap < 5.5)) continue;
      // Not where something else fills it, or where it is out of any car's reach.
      const points = Array.from({ length: 13 }, (_, k) => [
        gap.p[0] + ((gap.q[0] - gap.p[0]) * k) / 12,
        gap.p[1] + ((gap.q[1] - gap.p[1]) * k) / 12,
      ]);
      if (near.some(c => c !== o && c !== other && points.some(([px, pz]) => distanceTo(c, px, pz) < 0.05))) continue;
      if (points.some(([px, pz]) => !isDriveable(px, pz) || BEACH.inland(px, pz) < -40)) continue;
      const [ox, oz] = where(other);
      faults.push(`${gap.gap.toFixed(1)} m: ${x.toFixed(0)}, ${z.toFixed(0)} to ${ox.toFixed(0)}, ${oz.toFixed(0)}`);
    }
  }
  assert.deepEqual([...new Set(faults)], []);
});

test('every vehicle drives in and out, the length of the beach on the wet sand and the dry, and behind the dunes', () => {
  // Past the wreck and the trunks the way a driver would go, and under the arch.
  const wet = along(930, 1700, () => 9);
  const dry = along(1720, 960, z => 53 + 5 * Math.sin(z / 60));
  for (const name of VEHICLES) {
    const routes = [
      ['in', road],
      ['through the gap', tracks.gap],
      ['along the wet sand', wet],
      ['back up the dry', dry],
      ['behind the dunes', tracks.dunes],
      ['out', back(road)],
    ];
    if (['offroader', 'lorry', 'racer', 'mountaintruck'].includes(name)) {
      routes.push(['up to the lighthouse', tracks.lighthouse], ['behind the dunes, back', back(tracks.dunes)]);
    }
    for (const [label, route] of routes) {
      const run = drive(route, { name, zigzag: 0.6 });
      assert.equal(run.problem, null, `${name} ${label}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `${name} ${label}: stood still for ${run.stopped.toFixed(1)} s`);
    }
  }
});

test('the sea turns the car back without trapping it: every vehicle driven straight in on cruise comes out by itself', () => {
  for (const name of VEHICLES) {
    for (const [z, heading] of [
      [965, -Math.PI / 2],
      [1130, -Math.PI / 2 - 0.5],
      [1330, -Math.PI / 2],
      [1580, -Math.PI / 2 + 0.6],
    ]) {
      const start = onShore(z, 14);
      const { car, step } = putDown(name, start.x, start.z, heading);
      let [deepest, seconds, still] = [0, 0, 0];
      while ((seconds < 6 || BEACH.inland(car.x, car.z) < 4) && seconds < 60) {
        step({ cruise: true, steer: 0 });
        seconds += STEP;
        deepest = Math.max(deepest, waterDepth(car.x, car.z));
        if (seconds > 2 && Math.abs(car.speed) < 0.3) still += STEP;
      }
      assert.ok(deepest > 0.35, `${name} waded in at ${z}, ${deepest.toFixed(2)} m deep`);
      assert.ok(deepest < 1, `${name} went ${deepest.toFixed(2)} m deep at ${z}`);
      assert.ok(seconds < 60, `${name} came out of the sea at ${z}: (${car.x.toFixed(0)}, ${car.z.toFixed(0)})`);
      assert.ok(still < 4, `${name} stood ${still.toFixed(1)} s in the sea at ${z}`);
    }
  }
});

test('the dunes are there to climb and roll down: the great one from the beach, and in and out of the bowl', () => {
  const { great, bowl } = BEACH;
  const over = createPath([
    [great.x + 105, great.z - 10],
    [great.x + 60, great.z - 6],
    [great.x, great.z],
    [great.x - 14, great.z + 30],
    [great.x + 20, great.z + 62],
    [great.x + 90, great.z + 70],
  ]);
  const round = createPath([
    [bowl.x + 60, bowl.z],
    [bowl.x + 12, bowl.z + 4],
    [bowl.x - 8, bowl.z + 9],
    [bowl.x - 13, bowl.z - 2],
    [bowl.x - 2, bowl.z - 10],
    [bowl.x + 20, bowl.z - 2],
    [bowl.x + 60, bowl.z - 2],
  ]);
  assert.ok(terrainHeight(great.x, great.z) - terrainHeight(great.x + 80, great.z) > 18, 'a great dune');
  for (const name of ['offroader', 'pickup', 'mountaintruck', 'crawler'].filter(n => VEHICLES.includes(n))) {
    for (const [label, route] of [
      ['over the great dune', over],
      ['round the bowl', round],
    ]) {
      const run = drive(route, { name });
      assert.equal(run.problem, null, `${name} ${label}: ${run.problem}`);
    }
  }
});

test('the sand is soft where it is dry and firm by the water, and both keep a track', () => {
  const spot = { road: 0, x: 0, z: 0 };
  for (const z of [960, 1130, 1500, 1700]) {
    const [dry, wet] = [onShore(z, 60), onShore(z, firmTo(z) - 6)];
    assert.equal(beachSand(dry.x, dry.z), 'sand');
    assert.equal(beachSand(wet.x, wet.z), 'wetsand');
    Object.assign(spot, dry);
    assert.equal(surfaceUnder(dry.x, dry.z, terrainHeight(dry.x, dry.z)), 'sand');
    assert.equal(surfaceUnder(wet.x, wet.z, terrainHeight(wet.x, wet.z)), 'wetsand');
  }
  assert.equal(beachSand(road.at(road.length / 2).x, road.at(road.length / 2).z), null);
});

test('nobody is in the sea who should not be: the people and everything they brought are up on dry sand', () => {
  for (const spot of [finds.castle, finds.hut, finds.camper, finds.fire, finds.boat, ...finds.parasols]) {
    const inland = BEACH.inland(spot.x, spot.z);
    assert.ok(inland > firmTo(spot.z) + 6, `${inland.toFixed(0)} m from the water`);
    assert.ok(terrainHeight(spot.x, spot.z) > SEA.level + 0.8);
  }
  // The seals have a bank of their own, out of the car's reach.
  const { bank } = BEACH;
  assert.ok(terrainHeight(bank.x, bank.z) > SEA.level + 0.4);
  // Nowhere the car can wade to touches it: spread out over the shallows from the water's edge.
  const reached = new Set();
  const open = [[Math.round(onShore(bank.z, -4).x), bank.z]];
  while (open.length > 0) {
    const [x, z] = open.pop();
    const key = `${x},${z}`;
    if (reached.has(key) || Math.abs(z - bank.z) > 90 || BEACH.inland(x, z) > 0 || !isDriveable(x, z)) continue;
    reached.add(key);
    open.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
  }
  assert.ok(reached.size > 1000 && !reached.has(`${Math.round(bank.x)},${bank.z}`));
});

test('the animals live by the sea: waders keep ahead of the water and fly from a car, and the turtle is solid but never in the way for long', () => {
  const group = landmarks.places.beachwild.group;
  // The waders are one mesh, a bird's corners after another's.
  const waders = group.getObjectByName('sanderling').children[0];
  const COUNT = 24;
  const camera = new THREE.PerspectiveCamera(60, 1.5, 1, 3000);
  camera.position.set(1400, 60, 1128);
  camera.lookAt(1486, 44, 1128);
  landmarks.show(camera);
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  /** All of them as they stand, looked at once for each time they are moved. */
  let stood = null;
  /** Where the feet of the `i`th of them are. */
  const at = i => {
    stood ??= waders.userData.asItStands();
    const { position } = stood.attributes;
    const each = position.count / COUNT;
    box.makeEmpty();
    waders.updateWorldMatrix(true, false);
    for (let k = i * each; k < (i + 1) * each; k++)
      box.expandByPoint(corner.fromBufferAttribute(position, k).applyMatrix4(waders.matrixWorld));
    return box.getCenter(new THREE.Vector3()).setY(box.min.y);
  };
  const update = player => {
    landmarks.update(1 / 30, 0, { player });
    stood = null;
  };
  for (let i = 0; i < 30 * 40; i++) {
    update({ x: 1400, z: 1128, speed: 0 });
    if (i < 300) continue;
    for (let k = 0; k < 11; k++) {
      const p = at(k);
      const d = shoreAt(p.z) - p.x;
      assert.ok(d > surfReach(p.z) - 1.2, `a wader ${(surfReach(p.z) - d).toFixed(1)} m into the wave`);
      assert.ok(Math.abs(p.y - Math.max(terrainHeight(p.x, p.z), SEA.level)) < 0.1, 'on the sand');
    }
  }
  const before = at(0).z;
  let highest = 0;
  for (let i = 0; i < 30 * 8; i++) {
    update({ x: shoreAt(1120) - 6, z: 1120, speed: 6 });
    highest = Math.max(highest, at(0).y - terrainHeight(at(0).x, at(0).z));
  }
  assert.ok(highest > 1 && Math.abs(at(0).z - before) > 20, 'they fly on along the shore');
});

test('nothing that moves is ever missing or still while it is in view', () => {
  // Whether a place is drawn, and moved on every frame, goes by the reach it was built with, and each
  // mesh is drawn while the place it keeps to is in view, so nothing may ever stray out of either.
  const { group, sphere } = landmarks.places.beachwild;
  const camera = new THREE.PerspectiveCamera(50, 1.44, 0.5, 1900);
  const matrix = new THREE.Matrix4();
  const part = new THREE.Sphere();
  const corner = new THREE.Vector3();
  const look = (at, to) => {
    camera.position.set(at.x, terrainHeight(at.x, at.z) + 5, at.z);
    camera.lookAt(to.x, SEA.level + 2, to.z);
    landmarks.show(camera);
  };
  look(onShore(1200, 40), onShore(1330, 0));
  let leapt = false;
  for (let k = 0; k < 3000; k++) {
    const car = onShore(1330 + 300 * Math.sin(k * 0.004), 20);
    landmarks.update(0.2, 0, { player: { ...car, speed: 6, heading: 0 } });
    if (k % 4) continue;
    group.traverse(mesh => {
      if (!mesh.isMesh || !mesh.visible) return;
      leapt ||= mesh.parent.name === 'dolphin';
      if (!mesh.isInstancedMesh) {
        // One whose pieces turn on each other: every corner of them.
        const { boundingSphere } = mesh.geometry;
        const { attributes } = mesh.userData.asItStands();
        mesh.updateWorldMatrix(true, false);
        for (let i = 0; i < attributes.position.count; i++) {
          corner.fromBufferAttribute(attributes.position, i);
          const own = corner.distanceTo(boundingSphere.center);
          assert.ok(own < boundingSphere.radius, `${mesh.parent.name}: ${own} m of ${boundingSphere.radius}`);
          corner.applyMatrix4(mesh.matrixWorld);
          const off = Math.hypot(corner.x - sphere.center.x, corner.z - sphere.center.z);
          assert.ok(off < sphere.radius && corner.y < sphere.top, `${mesh.parent.name}: ${off} m of ${sphere.radius}`);
        }
        return;
      }
      mesh.geometry.boundingSphere ?? mesh.geometry.computeBoundingSphere();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        if (!matrix.determinant()) continue;
        part.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix);
        const off = Math.hypot(part.center.x - sphere.center.x, part.center.z - sphere.center.z) + part.radius;
        assert.ok(off < sphere.radius && part.center.y + part.radius < sphere.top, `${off} m of ${sphere.radius}`);
        const own = part.center.distanceTo(mesh.boundingSphere.center) + part.radius;
        assert.ok(own < mesh.boundingSphere.radius, `${own} m of ${mesh.boundingSphere.radius}`);
      }
    });
  }
  assert.ok(leapt, 'the dolphins never came by');
  // From one end of the beach to the other, looking either way along it, or out to sea, the waves
  // and the animals go on in every single frame.
  for (let z = 960; z <= 1660; z += 100) {
    for (const [dx, dz] of [
      [0, 1],
      [0, -1],
      [1, 0],
    ]) {
      const from = onShore(z, 30);
      look(from, { x: from.x + dx * 50, z: from.z + dz * 50 });
      for (const name of ['beachshore', 'beachwild']) {
        const place = landmarks.places[name];
        assert.ok(place.shown && place.awake, `${name} is still, looking (${dx}, ${dz}) from z = ${z}`);
      }
      const reach = surfReach(z);
      landmarks.update(STEP, 0, { player: { ...from, speed: 0, heading: 0 } });
      assert.notEqual(surfReach(z), reach);
    }
  }
});

test('it is all cheap: few draw calls, seen no further than it can be made out, and left for after the start', () => {
  let [calls, triangles] = [0, 0];
  for (const name of NAMES) {
    const place = landmarks.places[name];
    assert.ok(place.sight <= 1100, `${name} is drawn from ${place.sight} m`);
    place.group.traverse(o => {
      if (!o.isMesh) return;
      calls++;
      const { index, attributes, drawRange } = o.geometry;
      // What it draws now: one with a far shape too holds both, and draws one of them.
      const per = Math.min(index ? index.count : attributes.position.count, drawRange.count) / 3;
      triangles += per * (o.isInstancedMesh ? o.count : 1);
    });
  }
  assert.ok(calls <= 30, `${calls} meshes`);
  // 112,500 without its people and animals. The animals come to 7,850 more as models than they did built of blocks, and the
  // people to 4,776: each counts twice, near and in the far shape, of which only one is ever drawn. The wreck, the boat and
  // the driftwood are models as well, and come to 2,400 more.
  assert.ok(triangles < 127550, `${Math.round(triangles)} triangles`);
});
