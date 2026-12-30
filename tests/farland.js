// What the tests of the far lands share: a land put together as the game does it, but all at once,
// and the vehicles from the garage driven along its ways (see farlands.test.js and the lands' own).
import './dom.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex } from '../src/core/collision.js';
import { VEHICLES } from '../src/core/journal.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { createFarLands } from '../src/world/farbuild.js';
import { SHADOW_LAYER } from '../src/world/scatter.js';
import { createPath, headingOf } from '../src/world/path.js';
import { drivingHeight, isDriveable, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

/** The game's own step. */
const STEP = 1 / 60;

/** Puts `land` together: its scene, the lands' manager and everything solid in it. `more` is for what else createFarLands takes. */
export function buildLand(land, more = {}) {
  const scene = new THREE.Scene();
  const obstacles = [];
  const lands = createFarLands(scene, { ...more, built: (_root, added) => obstacles.push(...added) });
  const { x, z } = land.road.at(land.border);
  lands.near(x, z);
  assert.equal(lands.getState()[land.id], 'awake');
  return { scene, lands, obstacles, solid: createObstacleIndex(obstacles) };
}

/**
 * The triangles of every mesh there is in `scene` for a frame, each once however often it is drawn. Left out
 * are the copies a tree changing from one shape to the next is drawn from, in place of either (see scatter.js),
 * and what goes only into the wide shadow maps, which are drawn now and then.
 */
export function trianglesOf(scene) {
  let triangles = 0;
  scene.traverse(object => {
    if (object.isMesh && !object.geometry.attributes.face && object.layers.mask < 2 << SHADOW_LAYER)
      triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
  });
  return triangles;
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
