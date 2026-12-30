import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { RING, sidesOf } from '../src/core/wheellift.js';
import { JOB_MARKS, MAP_PLACES } from '../src/ui/mapart.js';
import { createCar } from '../src/vehicles/car.js';
import { arrivalAt, nearestWay } from '../src/world/arrival.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  CAMP,
  CARGO_SITES,
  PLACES,
  PUMPS,
  SPAWN,
  STRANDED_SPOTS,
  STUCK_LORRIES,
  TRAILERS,
} from '../src/world/layout.js';
import { buildScenery } from '../src/world/scenery.js';
import { BETWEEN, TOW_TRUCK_PACE } from '../src/world/stranded.js';
import { createTowJobs } from '../src/world/towjobs.js';
import { SCRAPYARD, TOW_JOBS, TOW_WORKSHOPS } from '../src/world/towspots.js';
import { drivingHeight, onDeck, waterDepth } from '../src/world/terrain.js';
import { clearBehind } from './helpers.js';

const STEP = 1 / 60;
/** Each vehicle's size as the game has it, by its spot's name. */
const SIZES = Object.fromEntries(
  createTowJobs(new THREE.Scene(), { marks: [] }).set.jobs.map(job => [job.id, job.size]),
);

const scene = new THREE.Scene();
const obstacles = [...buildScenery(scene).obstacles];
buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

/** How far the edge of a circle at (x, z) is from the nearest solid thing that stays put, up to 12 m. */
function nearest(x, z, radius) {
  let gap = Infinity;
  for (const obstacle of solid.near(x, z, radius + 12)) {
    if (obstacle.climb !== undefined) continue;
    for (let g = 0; g <= 12; g += 0.25) {
      if (penetration(x, z, radius + g, obstacle)) {
        gap = Math.min(gap, g);
        break;
      }
    }
  }
  return gap;
}

const slope = (x, z) =>
  Math.hypot(
    (drivingHeight(x + 1, z) - drivingHeight(x - 1, z)) / 2,
    (drivingHeight(x, z + 1) - drivingHeight(x, z - 1)) / 2,
  );

/** Circles down a vehicle `size` big at (x, z) facing `heading`, close enough together to leave no gaps. */
function circlesOf({ x, z, heading }, size) {
  const radius = Math.max(1.1, size.half);
  const reach = (size.front + size.back) / 2 - radius;
  const middle = (size.back - size.front) / 2;
  const count = Math.max(3, Math.ceil((2 * reach) / radius) + 1);
  const f = { x: -Math.sin(heading), z: -Math.cos(heading) };
  return Array.from({ length: count }, (_, i) => {
    const along = -reach + (2 * reach * i) / (count - 1) - middle;
    return { x: x + f.x * along, z: z + f.z * along, radius };
  });
}

/** Whether a tow truck's width of ground at (x, z) is somewhere it can drive: dry, not steep and clear of anything solid. */
function roomFor(x, z) {
  if (waterDepth(x, z) > 0.05 || slope(x, z) > 0.25) return false;
  for (const obstacle of solid.near(x, z, 4)) {
    if (obstacle.climb === undefined && penetration(x, z, 2.1, obstacle)) return false;
  }
  return true;
}

/** Whether the tow truck can drive from (x, z) to a road or track, over ground it can drive on, by any way round. */
function reachable(x, z) {
  const key = (i, j) => `${i},${j}`;
  const seen = new Set([key(0, 0)]);
  const queue = [[0, 0]];
  while (queue.length) {
    const [i, j] = queue.shift();
    if (nearestWay(x + i, z + j).distance < 3) return true;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [a, b] = [i + di, j + dj];
      if (Math.abs(a) > 60 || Math.abs(b) > 60 || seen.has(key(a, b))) continue;
      seen.add(key(a, b));
      if (roomFor(x + a, z + b)) queue.push([a, b]);
    }
  }
  return false;
}

/** Things the vehicles keep well away from: where travellers get stuck, the lorries in the snow, the trailers, loads, pumps and rings. */
const KEEP_CLEAR = [
  ...STRANDED_SPOTS.map(({ x, z }) => ({ x, z, id: 'a stranded traveller', distance: 30 })),
  ...STUCK_LORRIES.map(({ x, z }) => ({ x, z, id: 'a stuck lorry', distance: 30 })),
  ...TRAILERS.map(({ bay }) => ({ ...bay, id: 'a trailer', distance: 22 })),
  ...CARGO_SITES.map(({ stop }) => ({ ...stop, id: 'a load', distance: 22 })),
  ...PUMPS.map(({ x, z }) => ({ x, z, id: 'a pump', distance: 22 })),
  ...[...TOW_WORKSHOPS, SCRAPYARD.ring].map(({ x, z, id }) => ({ x, z, id, distance: 25 })),
];

test('the vehicles for the tow truck stand on level, dry ground, clear of everything and well off the roads and tracks', () => {
  assert.ok(TOW_JOBS.length >= 18 && TOW_JOBS.length <= 24, `${TOW_JOBS.length} of them`);
  assert.equal(new Set(TOW_JOBS.map(spot => spot.id)).size, TOW_JOBS.length, 'each its own name');
  const faults = [];
  for (const spot of TOW_JOBS) {
    const { id } = spot;
    for (const { x, z, radius } of circlesOf(spot, SIZES[id])) {
      if (waterDepth(x, z) > 0.05 || onDeck(x, z)) faults.push(`${id}: in water`);
      if (slope(x, z) > 0.2) faults.push(`${id}: on a slope of ${slope(x, z).toFixed(2)}`);
      // Nothing solid near enough for a car to be caught between the two.
      const gap = nearest(x, z, radius);
      if (gap < 5.5) faults.push(`${id}: ${gap.toFixed(2)} m from something solid`);
      const way = nearestWay(x, z).distance - radius;
      if (way < 4.5) faults.push(`${id}: ${way.toFixed(2)} m from the middle of a way`);
    }
    for (const other of TOW_JOBS) {
      if (other !== spot && Math.hypot(other.x - spot.x, other.z - spot.z) < 60) faults.push(`${id}: by ${other.id}`);
    }
    for (const thing of KEEP_CLEAR) {
      if (Math.hypot(thing.x - spot.x, thing.z - spot.z) < thing.distance) faults.push(`${id}: by ${thing.id}`);
    }
  }
  assert.deepEqual(faults, []);
});

test('the tow truck can drive to every one and back up to each end its lift takes', () => {
  const faults = [];
  for (const spot of TOW_JOBS) {
    const { id } = spot;
    const size = SIZES[id];
    const f = { x: -Math.sin(spot.heading), z: -Math.cos(spot.heading) };
    // Room to back up to it in line with it: the truck's and its lift's length and a little more beyond the end.
    for (const e of spot.heavy ? [1] : [1, -1]) {
      const tip = e > 0 ? size.front : size.back;
      for (let d = 1; d <= 11; d += 1) {
        const [x, z] = [spot.x + f.x * e * (tip + d), spot.z + f.z * e * (tip + d)];
        if (!roomFor(x, z)) faults.push(`${id}: no room to back up to its ${e > 0 ? 'front' : 'back'} ${d} m out`);
      }
      // And from there, a way round to a road or track.
      const [x, z] = [spot.x + f.x * e * (tip + 11), spot.z + f.z * e * (tip + 11)];
      if (roomFor(x, z) && !reachable(x, z)) faults.push(`${id}: no way to its ${e > 0 ? 'front' : 'back'}`);
    }
  }
  assert.deepEqual(faults, []);
});

test('there is something to tow in every land, a few big ones among them, and none is drawn from the start', () => {
  const lands = {
    valley: 'farm',
    lakeland: 'lakes',
    'rock town': 'rocktown',
    desert: 'desert',
    coast: 'lofoten',
    foothills: 'foothills',
    mountains: 'mountains',
    forest: 'forest',
    harbour: 'harbour',
    port: 'harbour-quay',
    island: 'island',
    gorge: 'gorge',
  };
  for (const [land, place] of Object.entries(lands)) {
    const { x, z } = PLACES.find(entry => entry.id === place);
    const nearest = Math.min(...TOW_JOBS.map(spot => Math.hypot(spot.x - x, spot.z - z)));
    assert.ok(nearest < 300, `${land}: the nearest is ${nearest.toFixed(0)} m off`);
  }
  const heavy = TOW_JOBS.filter(spot => spot.heavy);
  assert.ok(heavy.length >= 4, `${heavy.length} big ones`);
  for (const model of ['bus', 'tanker', 'tipper', 'tractor']) {
    assert.ok(
      heavy.some(spot => spot.model === model),
      `a ${model} among them`,
    );
  }
  const scrap = TOW_JOBS.filter(spot => spot.kind === 'scrap');
  assert.ok(scrap.length >= 2 && scrap.length < TOW_JOBS.length / 4, `${scrap.length} wrecks`);
  // Only those standing about at the start before there were more, near enough to be drawn there.
  const drawn = TOW_JOBS.filter(spot => Math.hypot(spot.x - SPAWN.x, spot.z - SPAWN.z) < 350).map(spot => spot.id);
  assert.deepEqual(drawn, ['farm']);
});

test('the rings of the workshops and the scrapyard are clear, level ground a truck with a car on its lift drives into', () => {
  const faults = [];
  for (const bay of [...TOW_WORKSHOPS, SCRAPYARD.ring]) {
    const { id, x, z } = bay;
    if (waterDepth(x, z) > 0.05) faults.push(`${id}: the ring is in water`);
    if (slope(x, z) > 0.12) faults.push(`${id}: the ring is on a slope of ${slope(x, z).toFixed(2)}`);
    if (nearest(x, z, 2) < 0.05) faults.push(`${id}: the ring is in something solid`);
    if (nearestWay(x, z).distance > 30) faults.push(`${id}: the ring is far from a way`);
  }
  // The scrapyard's stack stands back from the ring, and from the road.
  if (nearest(SCRAPYARD.ring.x, SCRAPYARD.ring.z, RING) < 0.05) faults.push('scrapyard: its stack is in the ring');
  for (const { x, z } of [SCRAPYARD.ring, SCRAPYARD]) {
    if (nearestWay(x, z).distance < 8) faults.push('scrapyard: too near the road');
  }
  assert.deepEqual(faults, []);
});

test('there is room behind the tow truck for whatever is on its lift wherever the map takes it, and at the start and the camp', () => {
  const { jobs } = createTowJobs(new THREE.Scene(), { marks: [] }).set;
  const truck = createCar();
  truck.customize('orange', [], 'towtruck');
  const cradle = truck.spec.lift.cradle[1];
  const wet = (x, z) => waterDepth(x, z) > 0.4 && !onDeck(x, z);
  const poses = [...MAP_PLACES.map(place => [place.id, arrivalAt(place)]), ['start', SPAWN], ['camp', CAMP]];
  const faults = [];
  for (const [id, pose] of poses) {
    for (const job of jobs) {
      for (const end of job.spec.heavy ? [1] : [1, -1]) {
        if (!clearBehind(pose, cradle + job.size.reach, sidesOf(job, end), { solid, wet }))
          faults.push(`${job.id} at ${id}`);
      }
    }
  }
  assert.deepEqual(faults, []);
});

test('rescues come two to four minutes apart while the tow truck is driven', () => {
  assert.ok(BETWEEN[0] / TOW_TRUCK_PACE >= 120 && BETWEEN[0] / TOW_TRUCK_PACE <= 150);
  assert.ok(BETWEEN[1] / TOW_TRUCK_PACE >= 210 && BETWEEN[1] / TOW_TRUCK_PACE <= 240);
});

// --- In the game ---------------------------------------------------------------------------------

/** A car as the game has it: the tow truck with its lift and boom, or another without. */
function carOf(towTruck) {
  const spec = towTruck ? { lift: { cradle: [0.6, 5.04, 0.3] }, boom: { hook: [0, 1.88, 2.94] } } : {};
  return { spec, trailer: null };
}

const stateAt = (x, z, heading, speed = 0) => ({
  x,
  z,
  heading,
  speed,
  y: drivingHeight(x, z),
  handling: { climb: 0 },
});

test("the vehicles' pictures are on the maps only while the tow truck is driven", () => {
  const jobs = createTowJobs(new THREE.Scene(), { marks: JOB_MARKS });
  const state = stateAt(0, 0, 0);
  jobs.update(STEP, state, carOf(false), { obstacles: solid });
  assert.equal(JOB_MARKS.filter(mark => mark.shown).length, 0, 'none in another car');
  jobs.update(STEP, state, carOf(true), { obstacles: solid });
  const shown = JOB_MARKS.filter(mark => mark.shown);
  assert.ok(shown.length >= 4, `${shown.length} shown in the tow truck`);
  for (const mark of shown) {
    const job = jobs.set.jobs[JOB_MARKS.indexOf(mark)];
    assert.equal(job.status, 'standing');
    assert.deepEqual([mark.x, mark.z], [job.x, job.z]);
  }
  jobs.update(STEP, state, carOf(false), { obstacles: solid });
  assert.equal(JOB_MARKS.filter(mark => mark.shown).length, 0, 'gone again in another car');
});

test('set down in the ring of each workshop, a car is mended and drives off by itself onto the road, through nothing, and a bus or a lorry at those with room for one', () => {
  const runs = TOW_WORKSHOPS.flatMap(bay =>
    (bay.big ? ['farm', 'bus', 'timber', 'tipper'] : ['farm']).map(id => [bay, id]),
  );
  assert.ok(
    TOW_WORKSHOPS.some(bay => bay.big),
    'a workshop with room for a bus or a lorry',
  );
  for (const [bay, id] of runs) {
    const jobs = createTowJobs(new THREE.Scene(), { marks: [] });
    const car = carOf(true);
    const state = stateAt(bay.x - Math.sin(bay.heading) * 2.5, bay.z - Math.cos(bay.heading) * 2.5, bay.heading);
    jobs.update(STEP, state, car, { obstacles: solid });
    assert.ok(jobs.force(id, 'lifted'));
    const job = jobs.set.jobs.find(entry => entry.id === id);
    let toots = 0;
    let deepest = 0;
    let left = false;
    for (let t = 0; t < 90 && job.status !== 'away'; t += STEP) {
      // Once it is mended, the truck drives off out of its way.
      if (job.status === 'mending' && job.time > 3) {
        state.x = bay.x + 40;
        state.z = bay.z + 40;
      }
      jobs.update(STEP, state, car, { obstacles: solid });
      if (jobs.set.events.includes('toot')) toots++;
      // Set down, it is clear of everything round the ring.
      if (jobs.set.events.includes('down')) {
        for (const circle of circlesOf(job, job.size)) {
          for (const obstacle of solid.near(circle.x, circle.z, 4)) {
            if (obstacle.climb !== undefined) continue;
            const depth = penetration(circle.x, circle.z, circle.radius - 0.15, obstacle)?.depth ?? 0;
            assert.ok(depth < 0.3, `${bay.id}, ${id}: set down ${depth.toFixed(2)} m into something`);
          }
        }
      }
      if (job.status === 'leaving') {
        left = true;
        for (const circle of circlesOf(job, job.size)) {
          for (const obstacle of solid.near(circle.x, circle.z, 4)) {
            if (obstacle.climb !== undefined) continue;
            deepest = Math.max(deepest, penetration(circle.x, circle.z, circle.radius - 0.15, obstacle)?.depth ?? 0);
          }
        }
      }
    }
    assert.equal(toots, 1, `${bay.id}, ${id}: it toots once it is mended`);
    assert.ok(left, `${bay.id}, ${id}: it drives off`);
    assert.equal(job.status, 'away', `${bay.id}, ${id}: and is gone`);
    assert.ok(deepest < 0.3, `${bay.id}, ${id}: ${deepest.toFixed(2)} m into something on its way`);
  }
});

test('a tap on the car on the lift sets it down where the truck stands, and a tap beside it does nothing', () => {
  const scene = new THREE.Scene();
  const jobs = createTowJobs(scene, { marks: [] });
  const car = { ...carOf(true), liftSeat: () => false };
  const state = stateAt(-40, 60, 0.4);
  jobs.update(STEP, state, car, {});
  assert.ok(jobs.force('farm', 'lifted'));
  jobs.update(STEP, state, car, {});
  jobs.draw(car, state, STEP);
  scene.updateMatrixWorld(true);
  const job = jobs.set.jobs.find(entry => entry.id === 'farm');
  const down = new THREE.Vector3(0, -1, 0);
  assert.equal(jobs.pick(new THREE.Ray(new THREE.Vector3(job.x + 6, 500, job.z), down)), false, 'beside it');
  assert.equal(jobs.pick(new THREE.Ray(new THREE.Vector3(job.x, 500, job.z), down)), true, 'on it');
  assert.ok(jobs.letDown());
  for (let t = 0; t < 5; t += STEP) jobs.update(STEP, state, car, {});
  assert.equal(job.status, 'standing');
  assert.equal(jobs.set.busy, null);
});
