// The chase camera under the roofs a car drives under: driven through each roofed place both ways
// with the real camera, it keeps under the roof, keeps the car in sight, looks along the way ahead
// and moves smoothly; out in the open it stands where it always has.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex } from '../src/core/collision.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { carriedHeight } from '../src/core/chassis.js';
import { createChaseCamera } from '../src/core/camera.js';
import { createCar } from '../src/vehicles/car.js';
import { createPath } from '../src/world/path.js';
import { AIRFIELD, FOOTHILLS, FOOT_TOWN, ROAD, ROCKTOWN, SPANS, TUNNEL, VALLAVIK } from '../src/world/layout.js';
import { ROOFED, TUNNEL_AT } from '../src/world/rockplan.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { drivingHeight, terrainHeight, waterLevel } from '../src/world/terrain.js';
import { createRoofs, roofOverDisc } from '../src/world/roofs.js';
import { buildTunnel } from '../src/world/landmarks/tunnel.js';
import { buildVallavik } from '../src/world/landmarks/vallavik.js';
import { buildOldTunnel } from '../src/world/landmarks/oldtunnel.js';
import { buildRockTunnel } from '../src/world/landmarks/rocktunnel.js';
import { buildSpan } from '../src/world/landmarks/spans.js';
import { buildAirfield } from '../src/world/landmarks/airfield.js';
import { VIADUCT_SPANS, buildFootViaduct } from '../src/world/landmarks/footline.js';
import { buildFootChateau } from '../src/world/landmarks/footchateau.js';
import { buildMountainMine } from '../src/world/landmarks/mtnmine.js';
import { MINE_PATH, MINE_S } from '../src/world/mineplan.js';
import { framer } from '../src/world/landmarks/frame.js';
import { angleDelta } from '../src/core/math.js';
import { steerTowards } from './helpers.js';

const STEP = 1 / 60;
const model = createCar();

/** Along `path` from `from` to `to` (either way round), `side` metres to the right of the way travelled. */
function along(path, from, to, side = 0) {
  const points = [];
  const step = from < to ? 4 : -4;
  for (let s = from; step > 0 ? s <= to : s >= to; s += step) {
    const p = path.at(s);
    const right = step > 0 ? side : -side;
    points.push([p.x - p.dz * right, p.z + p.dx * right]);
  }
  return createPath(points);
}

/** In by one arm of the mountain at Vallavik, round the island in the hall `turn` ways, and out by another. */
function throughVallavik(from, to, turn) {
  const { x, z, hall } = VALLAVIK;
  const lane = (hall.island + hall.radius) / 2;
  const points = [];
  for (let d = from.portal + 40; d > hall.radius + 4; d -= 6) points.push([x + from.dx * d, z + from.dz * d]);
  let sweep = ((((to.angle - from.angle) * turn) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (sweep < 0.2) sweep += Math.PI * 2;
  const steps = Math.ceil((sweep - 0.9) / 0.3);
  for (let i = 0; i <= steps; i++) {
    const angle = from.angle + turn * (0.45 + ((sweep - 0.9) * i) / steps);
    points.push([x + Math.cos(angle) * lane, z + Math.sin(angle) * lane]);
  }
  for (let d = hall.radius + 4; d < to.portal + 40; d += 6) points.push([x + to.dx * d, z + to.dz * d]);
  return createPath(points);
}

/** A point (u along, c across) of the line the foothills' viaduct stands on. */
function underViaduct(u, c) {
  const { railway, viaduct } = FOOTHILLS;
  const [a, b] = [railway.at(viaduct.from), railway.at(viaduct.to)];
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const [dx, dz] = [(b.x - a.x) / length, (b.z - a.z) / length];
  return [a.x + dx * u - dz * c, a.z + dz * u + dx * c];
}

/** A way in the chateau's frame (metres across and out from the middle of its courtyard) as points on the ground. */
function atChateau(points) {
  const middle = framer(FOOTHILLS.chateau).local(0, FOOT_TOWN.chateau.centre);
  const { local } = framer({ ...middle, rotation: FOOTHILLS.chateau.rotation });
  return createPath(
    points.map(([x, z]) => {
      const p = local(x, z);
      return [p.x, p.z];
    }),
  );
}

const covered = SPANS.find(span => span.style === 'covered');
const { oldLine, oldTunnel } = FOOTHILLS;
const loop = ROCKTOWN.paths.loop;
const [fjord, west] = VALLAVIK.arms;
const hangar = AIRFIELD.hangar;
const arch = VIADUCT_SPANS.spans[2];

/** Every roofed place, with the ways through it: each way both ways round, and backing through some. */
const PLACES = [
  {
    name: 'the tunnel on the road',
    build: buildTunnel,
    routes: [
      ['in at the near end', along(ROAD, TUNNEL.s - 60, TUNNEL.s + 50, 1.8)],
      ['in at the far end', along(ROAD, TUNNEL.s + 60, TUNNEL.s - 50, 1.8)],
      ['backing in', along(ROAD, TUNNEL.s - 50, TUNNEL.s + 40, 1.8), { backing: true }],
    ],
  },
  {
    name: 'the mountain at Vallavik',
    build: buildVallavik,
    routes: [
      ['from the fjord to the west', throughVallavik(fjord, west, 1)],
      ['from the west to the fjord', throughVallavik(west, fjord, -1)],
      ['from the fjord to the west in the lorry', throughVallavik(fjord, west, 1), { vehicle: 'lorry', speed: 8 }],
    ],
  },
  {
    name: 'the mine in the mountains',
    build: buildMountainMine,
    routes: [
      ['from the yard', along(MINE_PATH, MINE_S.south - 40, MINE_S.north + 30)],
      ['from the far valley', along(MINE_PATH, MINE_S.north + 40, MINE_S.south - 30)],
      [
        'from the yard in the lorry',
        along(MINE_PATH, MINE_S.south - 40, MINE_S.north + 30),
        { vehicle: 'lorry', speed: 8 },
      ],
    ],
  },
  {
    name: 'the old railway tunnel',
    build: buildOldTunnel,
    routes: [
      ['one way', along(oldLine, oldTunnel.s - 60, oldTunnel.s + 50)],
      ['the other way', along(oldLine, oldTunnel.s + 60, oldTunnel.s - 50)],
      ['one way fast', along(oldLine, oldTunnel.s - 60, oldTunnel.s + 50), { speed: 14 }],
      ['backing in', along(oldLine, oldTunnel.s + 50, oldTunnel.s - 40), { backing: true }],
    ],
  },
  {
    name: 'the roofed cutting by the rock town',
    build: buildRockTunnel,
    routes: [
      ['one way', along(loop, TUNNEL_AT - ROOFED - 50, TUNNEL_AT + ROOFED + 40)],
      ['the other way', along(loop, TUNNEL_AT + ROOFED + 50, TUNNEL_AT - ROOFED - 40)],
    ],
  },
  {
    name: 'the roofed bridge',
    build: (group, obstacles) => buildSpan(covered, group, obstacles),
    routes: [
      ['one way', along(covered.path, covered.from - 50, covered.to + 40)],
      ['the other way', along(covered.path, covered.to + 50, covered.from - 40)],
      [
        'the other way in the lorry',
        along(covered.path, covered.to + 50, covered.from - 40),
        { vehicle: 'lorry', speed: 8 },
      ],
    ],
  },
  {
    name: 'the hangar',
    build: buildAirfield,
    routes: [
      [
        'in',
        createPath([
          [hangar.x + 60, hangar.z],
          [hangar.x + 30, hangar.z],
          [hangar.x - 6, hangar.z],
        ]),
      ],
      [
        'out, backing',
        createPath([
          [hangar.x - 6, hangar.z],
          [hangar.x + 30, hangar.z],
          [hangar.x + 60, hangar.z],
        ]),
        { backing: true },
      ],
    ],
  },
  {
    name: 'an arch of the viaduct',
    build: buildFootViaduct,
    routes: [
      [
        'one way',
        createPath([underViaduct(arch.middle, -45), underViaduct(arch.middle, 0), underViaduct(arch.middle, 22)]),
      ],
      [
        'the other way',
        createPath([underViaduct(arch.middle, 22), underViaduct(arch.middle, 0), underViaduct(arch.middle, -45)]),
      ],
    ],
  },
  {
    name: 'the gateway into the chateau',
    build: buildFootChateau,
    routes: [
      // In under the tower and past the fountain, and out from in front of it.
      [
        'in',
        atChateau([
          [0, 45],
          [0, 30],
          [0, 18],
          [0, 10],
          [-2.5, 5],
          [-4, 0],
          [-4, -6],
        ]),
      ],
      [
        'out',
        atChateau([
          [0, 3],
          [0, 10],
          [0, 18],
          [0, 30],
          [0, 45],
        ]),
      ],
    ],
  },
];

/** The triangles of the meshes of a place, each with its bounds, filed by the squares of ground they stand over, for testing lines against. */
function solidOf(group) {
  const cells = new Map();
  const v = new THREE.Vector3();
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh) return;
    const { index, attributes } = mesh.geometry;
    const count = index ? index.count : attributes.position.count;
    for (let i = 0; i < count; i += 3) {
      const t = [];
      for (let k = i; k < i + 3; k++) {
        v.fromBufferAttribute(attributes.position, index ? index.getX(k) : k).applyMatrix4(mesh.matrixWorld);
        t.push(v.x, v.y, v.z);
      }
      const min = [0, 1, 2].map(axis => Math.min(t[axis], t[axis + 3], t[axis + 6]));
      const max = [0, 1, 2].map(axis => Math.max(t[axis], t[axis + 3], t[axis + 6]));
      const triangle = { t, min, max, seen: 0 };
      for (let ix = Math.floor(min[0] / CELL); ix <= Math.floor(max[0] / CELL); ix++) {
        for (let iz = Math.floor(min[2] / CELL); iz <= Math.floor(max[2] / CELL); iz++) {
          const key = `${ix},${iz}`;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(triangle);
        }
      }
    }
  });
  return { cells, count: 0 };
}

const CELL = 8;

/** True if the line from a to b passes through any of the triangles of `solid`, leaving out a few centimetres at either end. */
function crosses(solid, a, b) {
  const lo = [0, 1, 2].map(axis => Math.min(a[axis], b[axis]));
  const hi = [0, 1, 2].map(axis => Math.max(a[axis], b[axis]));
  const near = [];
  const stamp = ++solid.count;
  for (let ix = Math.floor(lo[0] / CELL); ix <= Math.floor(hi[0] / CELL); ix++) {
    for (let iz = Math.floor(lo[2] / CELL); iz <= Math.floor(hi[2] / CELL); iz++) {
      for (const triangle of solid.cells.get(`${ix},${iz}`) ?? []) {
        if (triangle.seen === stamp) continue;
        triangle.seen = stamp;
        near.push(triangle);
      }
    }
  }
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  for (const { t, min, max } of near) {
    if (max[0] < lo[0] || min[0] > hi[0] || max[1] < lo[1] || min[1] > hi[1] || max[2] < lo[2] || min[2] > hi[2])
      continue;
    const e1 = [t[3] - t[0], t[4] - t[1], t[5] - t[2]];
    const e2 = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
    const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
    const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
    if (Math.abs(det) < 1e-12) continue;
    const s = [a[0] - t[0], a[1] - t[1], a[2] - t[2]];
    const u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
    if (u < 0 || u > 1) continue;
    const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
    const w = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
    if (w < 0 || u + w > 1) continue;
    const r = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
    if (r > 0.02 && r < 0.98) return true;
  }
  return false;
}

/**
 * Drives `path` on cruise at `speed` (or backs along it) with the real camera following, and
 * calls `check(seen)` at every step with what the camera and the car are doing.
 */
function drive(place, path, { vehicle = 'offroader', speed = 7, backing = false } = {}, check) {
  model.customize('orange', [], vehicle);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const start = path.at(0);
  const heading = Math.atan2(-start.dx, -start.dz) + (backing ? Math.PI : 0);
  const ride = fitRide(createRide({ x: start.x, z: start.z, heading }), vehicle, wheels, { ...model.size });
  const world = createDrivingWorld(ride.state, { obstacles: place.index });
  const car = ride.state;
  car.y = drivingHeight(car.x, car.z);
  stepRide(ride, {}, STEP, world, { held: true });
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.5, 3000);
  const chase = createChaseCamera(camera, {
    occluders: place.occluders,
    groundHeight: (x, z) => Math.max(terrainHeight(x, z), waterLevel(x, z)),
    roofs: place.roofs,
  });
  const scale = model.spec.camera ?? 1;
  const view = () => {
    const reach = 12 * scale;
    const ahead = world.height(car.x - Math.sin(car.heading) * reach, car.z - Math.cos(car.heading) * reach);
    const grade = (ahead - world.height(car.x, car.z)) / reach;
    const y = carriedHeight(ride.chassis, car.handling);
    return {
      x: car.x,
      y,
      z: car.z,
      heading: car.heading,
      speed: car.speed,
      grade: Math.max(-0.8, Math.min(0.9, grade)),
      scale,
      turn: 0,
    };
  };
  chase.setMode('chase');
  chase.snap(view(), {});
  const held = {};
  const last = camera.position.clone();
  const move = new THREE.Vector3();
  const lastMove = new THREE.Vector3();
  const facing = new THREE.Vector3();
  let s = 0;
  for (let step = 0; step < 60 * 90; step++) {
    let best = { s, d: Infinity };
    for (let t = s; t < s + 12; t += 0.5) {
      const p = path.at(Math.min(t, path.length));
      const d = Math.hypot(p.x - car.x, p.z - car.z);
      if (d < best.d) best = { s: t, d };
    }
    s = best.s;
    if (s > path.length - 4) return step;
    const next = path.at(Math.min(s + 6, path.length));
    const towards = Math.atan2(-(next.x - car.x), -(next.z - car.z));
    const input = backing
      ? {
          backward: Math.abs(car.speed) < 2.2,
          steer: Math.max(-1, Math.min(1, -angleDelta(car.heading, towards + Math.PI) * 2.5)),
        }
      : { cruise: true, cruiseSpeed: speed, steer: steerTowards(car, towards, held) };
    stepRide(ride, input, STEP, world);
    const shown = view();
    chase.update(STEP, shown, {});
    move.subVectors(camera.position, last);
    camera.getWorldDirection(facing);
    check({
      step,
      car: shown,
      camera: camera.position,
      facing,
      move,
      change: move.distanceTo(lastMove),
      cover: chase.getCover(),
    });
    last.copy(camera.position);
    lastMove.copy(move);
  }
  return Infinity;
}

const built = PLACES.map(place => {
  const group = new THREE.Group();
  const obstacles = [];
  const { occluders = [], roofs } = place.build(group, obstacles);
  return {
    ...place,
    occluders,
    roofs: createRoofs(roofs),
    index: createObstacleIndex(obstacles),
    solid: solidOf(group),
  };
});

for (const place of built) {
  test(`through ${place.name} the camera keeps under the roof, keeps the car in sight, looks ahead and never jumps`, () => {
    assert.ok(place.roofs.list.length > 0, 'it has a roof');
    for (const [name, path, options = {}] of place.routes) {
      const seen = { under: 0, margin: Infinity, move: 0, change: 0, off: 0, hidden: 0 };
      const steps = drive(place, path, options, ({ step, car, camera, facing, move, change, cover }) => {
        const roof = place.roofs.at(camera.x, camera.z);
        if (roof < Infinity) {
          seen.under++;
          seen.margin = Math.min(seen.margin, roof - camera.y);
        }
        // Once it has settled after the start, it never jumps nor turns in a jerk.
        if (step > 30) {
          seen.move = Math.max(seen.move, move.length());
          seen.change = Math.max(seen.change, change);
        }
        // It looks along the way the car faces wherever there is a roof about.
        if (cover > 0.5) {
          const off = Math.abs(angleDelta(Math.atan2(-facing.x, -facing.z), car.heading));
          seen.off = Math.max(seen.off, off);
        }
        if (step % 3 === 0 && crosses(place.solid, camera.toArray(), [car.x, car.y + 1.6, car.z])) seen.hidden++;
      });
      const label = `${place.name}, ${name}`;
      assert.ok(Number.isFinite(steps), `${label}: the car gets through`);
      assert.ok(seen.under > 10, `${label}: the camera goes under the roof (${seen.under} steps)`);
      assert.ok(seen.margin >= 0.5, `${label}: the camera comes within ${seen.margin.toFixed(2)} m of the roof`);
      assert.equal(
        seen.hidden,
        0,
        `${label}: something solid stands between the camera and the car ${seen.hidden} times`,
      );
      assert.ok(
        seen.off < 0.25,
        `${label}: it looks ${((seen.off * 180) / Math.PI).toFixed(1)} degrees off the way the car faces`,
      );
      const most = (options.speed ?? 7) / 60 + 0.12;
      assert.ok(seen.move < most, `${label}: the camera moves ${seen.move.toFixed(3)} m in a step`);
      assert.ok(
        seen.change < 0.03,
        `${label}: the camera's step changes by ${seen.change.toFixed(3)} m from one to the next`,
      );
    }
  });
}

test('in a tunnel a drag swings the camera no higher than fits under the roof, and not into the rock', () => {
  const place = built[0];
  const middle = ROAD.at(TUNNEL.s);
  const car = {
    x: middle.x,
    y: drivingHeight(middle.x, middle.z),
    z: middle.z,
    heading: Math.atan2(-middle.dx, -middle.dz),
    speed: 0,
    grade: 0,
  };
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.5, 3000);
  const chase = createChaseCamera(camera, {
    occluders: place.occluders,
    groundHeight: terrainHeight,
    roofs: place.roofs,
  });
  chase.setMode('chase');
  chase.snap(car, {});
  const last = camera.position.clone();
  let most = 0;
  for (let step = 0; step < 240; step++) {
    // Up and over, then round to the side, as a player drags.
    chase.drag(step < 120 ? 0 : 12, step < 120 ? 8 : 0);
    chase.update(STEP, car, {});
    const roof = place.roofs.at(camera.position.x, camera.position.z);
    assert.ok(
      roof - camera.position.y >= 0.5,
      `the camera comes within ${(roof - camera.position.y).toFixed(2)} m of the roof`,
    );
    assert.ok(
      !crosses(place.solid, camera.position.toArray(), [car.x, car.y + 1.6, car.z]),
      'the rock stands between it and the car',
    );
    most = Math.max(most, camera.position.distanceTo(last));
    last.copy(camera.position);
  }
  chase.release();
  assert.ok(most < 0.5, `it jumps ${most.toFixed(2)} m`);
});

test('roofs a car drives over or far from make no difference to the camera', () => {
  // Out in the open, on a drive over rolling ground (with a drag along the way), the camera stands
  // where it stood before there were roofs, with none about or one far away.
  const ground = (x, z) => 3 * Math.sin(x / 40) + 2 * Math.cos(z / 55);
  const far = createRoofs([roofOverDisc({ x: 900, z: 900, radius: 20, floor: 0, height: () => 6 })]);
  for (const roofs of [null, far]) {
    const seen = [];
    for (const [compact, scale] of [
      [false, 1],
      [true, 1],
      [false, 1.6],
    ]) {
      const camera = new THREE.PerspectiveCamera(50, 1.6, 0.5, 3000);
      const chase = createChaseCamera(camera, { occluders: [], groundHeight: ground, roofs });
      const car = { x: 10, z: 20, heading: 0.4, speed: 0 };
      const view = () => {
        const y = ground(car.x, car.z);
        const ahead = ground(car.x - Math.sin(car.heading) * 12, car.z - Math.cos(car.heading) * 12);
        return { ...car, y, grade: (ahead - y) / 12, scale, turn: 0 };
      };
      chase.setMode('chase');
      chase.snap(view(), { compact });
      const facing = new THREE.Vector3();
      for (let step = 1; step <= 720; step++) {
        const t = step / 60;
        car.speed = t < 8 ? Math.min(12, t * 3) : -3;
        car.heading += (0.3 * Math.sin(t / 2)) / 60;
        car.x -= (Math.sin(car.heading) * car.speed) / 60;
        car.z -= (Math.cos(car.heading) * car.speed) / 60;
        if (step === 300) chase.drag(80, -30);
        if (step === 330) chase.release();
        chase.update(1 / 60, view(), { compact });
        if (step % 90 === 0) seen.push([...camera.position.toArray(), ...camera.getWorldDirection(facing).toArray()]);
      }
    }
    // Where the camera stood, and the way it looked, before roofs.
    const before = [
      [15.5172, 8.9611, 30.2032, -0.4662, -0.2461, -0.8498],
      [13.282, 8.9536, 20.5372, -0.7252, -0.2609, -0.6372],
      [2.1858, 8.1872, 8.7217, -0.9218, -0.2703, -0.2779],
      [-17.5924, 4.5001, 12.9404, -0.784, -0.1517, -0.6019],
      [-32.8269, 5.5784, 5.0682, -0.9636, -0.231, -0.1342],
      [-39.12, 5.2921, 7.3724, -0.9144, -0.2352, -0.3294],
      [-38.7452, 5.4007, 15.3172, -0.6949, -0.2378, -0.6787],
      [-40.2184, 5.4358, 22.0479, -0.4441, -0.2368, -0.8641],
      [16.9251, 10.4968, 32.8316, -0.4606, -0.2798, -0.8424],
      [15.4733, 10.52, 22.5348, -0.7167, -0.2926, -0.633],
      [5.0001, 9.7733, 9.6216, -0.9126, -0.3005, -0.2773],
      [-15.0921, 5.6097, 14.881, -0.7795, -0.1814, -0.5995],
      [-29.8352, 7.0252, 5.518, -0.9558, -0.2614, -0.1346],
      [-36.2845, 6.7984, 8.3405, -0.9067, -0.2698, -0.3241],
      [-36.5666, 6.9149, 17.368, -0.6902, -0.2723, -0.6705],
      [-38.8252, 6.9481, 24.6976, -0.4411, -0.2714, -0.8554],
      [19.6526, 17.3731, 37.9229, -0.4533, -0.3551, -0.8176],
      [20.0391, 17.8081, 26.6965, -0.7026, -0.3706, -0.6075],
      [11.1603, 17.3576, 11.5915, -0.8875, -0.3801, -0.2605],
      [-9.1161, 12.1014, 19.5191, -0.7531, -0.3092, -0.5807],
      [-23.0975, 14.3001, 6.5315, -0.9286, -0.3495, -0.125],
      [-30.8844, 13.5203, 10.1843, -0.8809, -0.3442, -0.325],
      [-32.4251, 13.652, 21.2668, -0.6655, -0.3465, -0.6611],
      [-36.1756, 13.6815, 29.7369, -0.4254, -0.3454, -0.8365],
    ];
    assert.equal(seen.length, before.length);
    seen.forEach((now, i) =>
      now.forEach((value, k) => assert.ok(Math.abs(value - before[i][k]) < 1e-3, `${i}: ${now} against ${before[i]}`)),
    );
  }
});

test("a roof over a road the car drives on top of, far above the roof's own floor, does not hold the camera down", () => {
  // A disc of roof 6 m over a floor 20 m below the car, as the bore of a tunnel under a hill the car drives over.
  const roofs = createRoofs([roofOverDisc({ x: 0, z: 0, radius: 30, floor: -20, height: () => -14 })]);
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.5, 3000);
  const chase = createChaseCamera(camera, { occluders: [], groundHeight: () => 0, roofs });
  const car = { x: 0, y: 0, z: 0, heading: 0, speed: 0, grade: 0 };
  chase.setMode('chase');
  chase.snap(car, {});
  for (let step = 0; step < 120; step++) chase.update(STEP, car, {});
  assert.equal(chase.getCover(), 0);
  assert.ok(camera.position.y > 5, `the camera is ${camera.position.y.toFixed(2)} m up`);
});
