import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { RING } from '../src/core/wheellift.js';
import { JOB_MARKS } from '../src/ui/mapart.js';
import { camperVan, deliveryVan, offRoader, pickup, saloon } from '../src/vehicles/traffic.js';
import { nearestWay } from '../src/world/arrival.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { buildScenery } from '../src/world/scenery.js';
import { BETWEEN, TOW_TRUCK_PACE } from '../src/world/stranded.js';
import { createTowJobs } from '../src/world/towjobs.js';
import { SCRAPYARD, TOW_JOBS, TOW_WORKSHOPS } from '../src/world/towspots.js';
import { drivingHeight, onDeck, waterDepth } from '../src/world/terrain.js';

const STEP = 1 / 60;
const LENGTHS = {
  saloon: saloon().length,
  pickup: pickup().length,
  camper: camperVan().length,
  van: deliveryVan().length,
  offroader: offRoader('#8f8a66')().length,
};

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

/** The circles a vehicle standing at its spot is solid in, as the game has them. */
function circlesOf(spot) {
  const length = LENGTHS[spot.model];
  const reach = length / 2 - 1.1;
  const f = { x: -Math.sin(spot.heading), z: -Math.cos(spot.heading) };
  return [-reach, 0, reach].map(along => ({ x: spot.x + f.x * along, z: spot.z + f.z * along, radius: 1.1 }));
}

test('the vehicles for the tow truck stand on level, dry ground, clear of everything and well off the roads and tracks', () => {
  assert.ok(TOW_JOBS.length >= 6 && TOW_JOBS.length <= 10, `${TOW_JOBS.length} of them`);
  assert.equal(new Set(TOW_JOBS.map(spot => spot.id)).size, TOW_JOBS.length, 'each its own name');
  const faults = [];
  for (const spot of TOW_JOBS) {
    const { id } = spot;
    for (const { x, z, radius } of circlesOf(spot)) {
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
  }
  assert.deepEqual(faults, []);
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

test('set down in the ring of each workshop, a car is mended and drives off by itself onto the road, through nothing', () => {
  for (const bay of TOW_WORKSHOPS) {
    const jobs = createTowJobs(new THREE.Scene(), { marks: [] });
    const car = carOf(true);
    const state = stateAt(bay.x - Math.sin(bay.heading) * 2.5, bay.z - Math.cos(bay.heading) * 2.5, bay.heading);
    jobs.update(STEP, state, car, { obstacles: solid });
    assert.ok(jobs.force('farm', 'lifted'));
    const job = jobs.set.jobs.find(entry => entry.id === 'farm');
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
      if (job.status === 'leaving') {
        left = true;
        for (const circle of circlesOf({ ...job, model: 'saloon' })) {
          for (const obstacle of solid.near(circle.x, circle.z, 4)) {
            if (obstacle.climb !== undefined) continue;
            deepest = Math.max(deepest, penetration(circle.x, circle.z, circle.radius - 0.15, obstacle)?.depth ?? 0);
          }
        }
      }
    }
    assert.equal(toots, 1, `${bay.id}: it toots once it is mended`);
    assert.ok(left, `${bay.id}: it drives off`);
    assert.equal(job.status, 'away', `${bay.id}: and is gone`);
    assert.ok(deepest < 0.3, `${bay.id}: ${deepest.toFixed(2)} m into something on its way`);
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
