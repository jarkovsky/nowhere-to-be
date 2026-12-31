// What the tests of the far lands share: a land put together as the game does it, but all at once,
// and the vehicles from the garage driven along its ways (see farlands.test.js and the lands' own).
import './dom.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STAYS, WHOLE } from '../src/core/camping.js';
import { createObstacleIndex } from '../src/core/collision.js';
import { easeDown } from '../src/core/hitch.js';
import { VEHICLES } from '../src/core/journal.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { createFarLands } from '../src/world/farbuild.js';
import { createPath, headingOf } from '../src/world/path.js';
import { createShadowMaps } from '../src/world/shadows.js';
import { createStops } from '../src/world/stops.js';
import { drivingHeight, isDriveable, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';
import { whyClosed } from './openland.js';

/** The game's own step. */
const STEP = 1 / 60;

/**
 * Puts `land` together: its scene, the lands' manager and everything solid in it, or of a closed one, whose tests are
 * all skipped, nothing. `more` is for what else createFarLands takes.
 */
export function buildLand(land, more = {}) {
  const scene = new THREE.Scene();
  const obstacles = [];
  if (whyClosed(land)) return { scene, lands: null, obstacles, solid: createObstacleIndex(obstacles) };
  const lands = createFarLands(scene, { ...more, built: (_root, added) => obstacles.push(...added) });
  const { x, z } = land.road.at(land.border);
  lands.near(x, z);
  assert.equal(lands.getState()[land.id], 'awake');
  return { scene, lands, obstacles, solid: createObstacleIndex(obstacles) };
}

/**
 * The triangles of every mesh there is in `scene`, each once however often it is drawn. Left out are the copies
 * a tree changing from one shape to the next is drawn from, in place of either (see scatter.js).
 */
export function trianglesOf(scene) {
  let triangles = 0;
  scene.traverse(object => {
    if (object.isMesh && !object.geometry.attributes.face)
      triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
  });
  return triangles;
}

/** Has the land drawn as from the middle of it, `up` metres over its ground: only what the camera can see is in the scene. */
export function lookOver(land, { lands }, up = 40) {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 3000);
  camera.position.set(land.x, terrainHeight(land.x, land.z) + up, land.z);
  camera.updateMatrixWorld();
  lands.update(1 / 60, camera, createShadowMaps(new THREE.DirectionalLight()).maps);
}

/** All there is in the land is there to be drawn, and no more than `most` triangles of it. */
export function costsLittle(land, built, most = 400_000) {
  lookOver(land, built);
  const triangles = trianglesOf(built.scene);
  assert.ok(triangles > 50_000, `all of it is there: ${triangles} triangles`);
  assert.ok(triangles < most, `${triangles} triangles before anything is drawn many times over`);
}

/** A path the other way round. */
export const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());

/** The stretch of a path from `from` to `to` metres along it, as a path of its own; round a closed one, on past where it closes. */
export function stretch(path, from = 0, to = path.length) {
  const points = [];
  for (let s = from; s <= to; s += 2) points.push([path.at(s).x, path.at(s).z]);
  return createPath(points);
}

const model = createCar();

/**
 * Drives the vehicle called `name` along `path` on cruise, aiming `bias` metres to one side of its
 * middle, with its trailer behind it if it has one. Gives what went wrong, or null, and how long it took.
 */
export function drive(path, solid, { name = 'offroader', bias = 0 } = {}) {
  model.customize('orange', [], name);
  const start = path.at(2);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const pose = { x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) };
  const ride = fitRide(createRide(pose), name, wheels, { ...model.size });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles: solid });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  const hitched = model.spec.trailer;
  const trailer = hitched ? createTrailerState() : null;
  const held = {};
  let [along, still, steps] = [2, 0, 0];
  const longest = (path.length / 2) * 60;
  while (along < path.length - 5) {
    // The nearest point of the path a little behind or ahead, so one that comes back to where it began is followed round.
    let best = null;
    for (const p of path.samples.slice(
      Math.max(0, Math.floor((along - 20) / path.spacing)),
      Math.ceil((along + 40) / path.spacing),
    )) {
      const d = Math.hypot(p.x - car.x, p.z - car.z);
      if (!best || d < best.d) best = { d, s: p.s };
    }
    along = best.s;
    const where = `${name} ${along.toFixed(0)} m along`;
    if (best.d > 7) return { problem: `${where}: left the way` };
    const ahead = path.offset(Math.min(along + 7, path.length), bias);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    if (trailer) {
      const [, , behind] = hitched.hitch;
      const hitch = { x: car.x + Math.sin(car.heading) * behind, z: car.z + Math.cos(car.heading) * behind };
      stepTrailer(trailer, hitch, car.heading, hitched.axle);
      swingClear(trailer, car.heading, solid, car.y, car.handling.climb);
    }
    still = steps > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    if (still > 300) return { problem: `${where}: held up` };
    if (++steps > longest) return { problem: `${where}: too slow` };
  }
  return { problem: null, seconds: steps / 60 };
}

/** Drives every vehicle from the garage along `path`, `both` ways, or every other one of them the other way. */
export function everyVehicleDrives(path, solid, label, { both = false } = {}) {
  const other = back(path);
  for (const [k, name] of VEHICLES.entries()) {
    for (const [way, bias] of [
      [path, 1.2],
      [other, -0.6],
    ]) {
      if (!both && (way === other) !== (k % 2 === 1)) continue;
      const { problem } = drive(way, solid, { name, bias });
      assert.equal(problem, null, `${label}${way === other ? ', the other way' : ''}`);
    }
  }
}

/** What every land's own test asks of it, whatever is built there: `built` is what buildLand gives. */
export function checkGround(land, { solid }) {
  // Its ways are gentle along and level across, dry, and clear of anything solid.
  for (const way of land.ways) {
    const { path, id } = way;
    for (const p of path.samples) {
      if (way === land.ways[0] && p.s < land.border) continue;
      const at = `${id} at ${p.s.toFixed(0)}`;
      const q = path.at(Math.min(p.s + 8, path.length));
      const grade = Math.abs(terrainHeight(q.x, q.z) - terrainHeight(p.x, p.z)) / 8;
      assert.ok(grade < 0.13, `${at}: steep, ${grade.toFixed(3)}`);
      const [l, r] = [path.offset(p.s, -1.6), path.offset(p.s, 1.6)];
      assert.ok(Math.abs(terrainHeight(l.x, l.z) - terrainHeight(r.x, r.z)) < 0.32, `${at}: slants`);
      assert.ok(waterDepth(p.x, p.z) < 0.1, `${at}: under water`);
      assert.ok(isDriveable(p.x, p.z), `${at}: outside the fence`);
      for (const o of solid.near(p.x, p.z, 8)) {
        const t =
          o.x !== undefined
            ? 0
            : Math.max(
                0,
                Math.min(
                  1,
                  ((p.x - o.ax) * (o.bx - o.ax) + (p.z - o.az) * (o.bz - o.az)) /
                    ((o.bx - o.ax) ** 2 + (o.bz - o.az) ** 2 || 1),
                ),
              );
        const [ox, oz] = o.x !== undefined ? [o.x, o.z] : [o.ax + (o.bx - o.ax) * t, o.az + (o.bz - o.az) * t];
        const gap = Math.hypot(ox - p.x, oz - p.z) - o.radius;
        assert.ok(gap > way.half + 1, `${at}: something solid ${gap.toFixed(1)} m from its middle`);
      }
    }
  }
  // Its fence holds, all the way round and either side of its road, and there is ground of its own under all of it.
  for (const [x, z] of land.outline(3)) {
    if (!land.road.isNear(x, z, land.neck.width + 1))
      assert.ok(!isDriveable(x, z), `out at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    assert.ok(land.has(x, z), 'the fence lies in its box of ground');
  }
  for (const side of [-1, 1]) {
    for (let s = land.border; s < land.entry - 30; s += 5) {
      const p = land.road.offset(s, side * (land.neck.width + 1));
      assert.ok(!isDriveable(p.x, p.z), `out of the neck ${s.toFixed(0)} m along`);
    }
  }
}

/**
 * What every land's camp must do, for each vehicle on cruise that is steered only roughly at it from the way beside it:
 * have the car stop, put itself up, let the car go on by itself, and be put away behind it.
 */
export function campWorks(land, built) {
  const { scene, lands, solid, obstacles } = built;
  lookOver(land, built);
  const { x, z, heading } = land.campsite;
  const camp = scene.getObjectByName('camp');
  const flames = camp.getObjectByName('flames');
  // The lamps hang over people's heads, between the awning and their pole.
  const bulbs = camp.getObjectByName('bulbs');
  bulbs.updateWorldMatrix(true, false);
  for (let k = 0; k < bulbs.count; k++) {
    const matrix = new THREE.Matrix4();
    bulbs.getMatrixAt(k, matrix);
    const lamp = new THREE.Vector3().setFromMatrixPosition(matrix.premultiply(bulbs.matrixWorld));
    const up = lamp.y - terrainHeight(lamp.x, lamp.z);
    assert.ok(up > 1.8 && up < 2.8, `lamp ${k + 1} hangs ${up.toFixed(2)} m up`);
  }
  const camera = new THREE.PerspectiveCamera(50, 1.5, 0.5, 1900);
  const { maps } = createShadowMaps(new THREE.DirectionalLight());
  // None of it stands where a car would be caught between it and the next thing.
  const near = obstacles.filter(one => Math.hypot(one.x - x, one.z - z) < 14);
  assert.ok(near.length >= 7, 'it can be bumped into');
  const lies = Array.from({ length: 16 }, (_, k) => {
    const [out, a] = [k % 2 ? 6 : 11, k * 0.8];
    return terrainHeight(x + Math.cos(a) * out * 0.5, z + Math.sin(a) * out * 0.5);
  });
  assert.ok(Math.max(...lies) - Math.min(...lies) < 0.6, 'the ground is level round the car');
  for (const [k, name] of VEHICLES.entries()) {
    model.customize('orange', [], name);
    // From behind or from ahead, off to one side and not quite facing it.
    const from = heading + (k % 3 === 2 ? Math.PI : 0);
    const aside = ((k % 5) - 2) * 1.6;
    const pose = {
      x: x + Math.sin(from) * 30 + Math.cos(from) * aside,
      z: z + Math.cos(from) * 30 - Math.sin(from) * aside,
      heading: from + ((k % 3) - 1) * 0.06,
    };
    const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
    const ride = fitRide(createRide(pose), name, wheels, { ...model.size });
    const car = ride.state;
    const world = createDrivingWorld(car, { obstacles: solid });
    car.y = drivingHeight(car.x, car.z, Infinity);
    stepRide(ride, {}, STEP, world, { held: true });
    const help = createStops(solid);
    const { front, back: rear, halfWidth: half = 1 } = model.size;
    const size = { front, back: rear, half };
    let [stood, closest, lit] = [0, Infinity, false];
    const go = (seconds, done) => {
      for (let step = 0; step < seconds * 60 && !done?.(); step++) {
        const input = help.guide({ cruise: true, cruiseSpeed: 7, steer: 0 }, car, STEP, { size, camps: lands.stops });
        stepRide(ride, input, STEP, world);
        easeDown(car, help.cap(), STEP);
        camera.position.set(car.x, car.y + 4, car.z);
        lands.update(STEP, camera, maps, { player: car, night: 1 });
        const off = Math.hypot(car.x - x, car.z - z);
        closest = Math.min(closest, off);
        if (Math.abs(car.speed) < 0.1 && off < 7) stood += STEP;
        lit ||= flames.visible && stood > WHOLE;
      }
    };
    go(14, () => stood > 1);
    assert.ok(stood > 1, `${name} stops at the camp: it came within ${closest.toFixed(1)} m`);
    go(STAYS + 3);
    assert.ok(lit, `${name} has the fire lit`);
    assert.ok(stood > STAYS - 2 && stood < STAYS + 3, `${name} stood for ${stood.toFixed(1)} s`);
    assert.ok(car.speed > 1, `${name} goes on by itself`);
    // It has gone: the car is put far enough off, and a moment later nothing is left standing.
    const gone = { x: x + 60, z, speed: 9 };
    for (let step = 0; step < 8 * 60; step++) lands.update(STEP, camera, maps, { player: gone, night: 1 });
    assert.ok(!flames.visible, 'the fire is out once the car has gone');
  }
  // Driven right into it from anywhere, a car can always back out again.
  for (const name of ['dunebuggy', 'offroader', 'lorry'])
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12;
      const middle = {
        x: x + 7.5 * Math.cos(heading) - 3 * Math.sin(heading),
        z: z - 7.5 * Math.sin(heading) - 3 * Math.cos(heading),
      };
      model.customize('orange', [], name);
      const pose = { x: middle.x + Math.sin(a) * 16, z: middle.z + Math.cos(a) * 16, heading: a };
      const ride = fitRide(
        createRide(pose),
        name,
        model.spec.wheels.map(wheel => ({ ...wheel })),
        { ...model.size },
      );
      const car = ride.state;
      const world = createDrivingWorld(car, { obstacles: solid });
      car.y = drivingHeight(car.x, car.z, Infinity);
      stepRide(ride, {}, STEP, world, { held: true });
      for (let step = 0; step < 5 * 60; step++) stepRide(ride, { forward: true }, STEP, world);
      const stuck = { x: car.x, z: car.z };
      for (let step = 0; step < 4 * 60; step++) stepRide(ride, { backward: true }, STEP, world);
      const backed = Math.hypot(car.x - stuck.x, car.z - stuck.z);
      assert.ok(backed > 3, `${name} from ${k * 15} degrees only backs out ${backed.toFixed(1)} m`);
    }
}
