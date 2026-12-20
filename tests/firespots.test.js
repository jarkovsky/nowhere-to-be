import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { RING } from '../src/core/fires.js';
import { FIRE_MARKS } from '../src/ui/mapart.js';
import { nearestWay } from '../src/world/arrival.js';
import { FIRE_SPOTS } from '../src/world/firespots.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  CARGO_SITES,
  NEWTOWN,
  PLACES,
  PUMPS,
  SPAWN,
  STRANDED_SPOTS,
  STUCK_LORRIES,
  TRAILERS,
} from '../src/world/layout.js';
import { buildScenery } from '../src/world/scenery.js';
import { SCRAPYARD, TOW_JOBS, TOW_WORKSHOPS } from '../src/world/towspots.js';
import { drivingHeight, onDeck, snowCover, waterDepth } from '../src/world/terrain.js';

const scene = new THREE.Scene();
const obstacles = [...buildScenery(scene).obstacles];
buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

/** How far the edge of a circle at (x, z) is from the nearest solid thing that stays put, up to 12 m; `also` adds more solids. */
function nearest(x, z, radius, also = []) {
  let gap = Infinity;
  for (const obstacle of [...solid.near(x, z, radius + 12), ...also]) {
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
/** The steepest ground across a circle `r` round (x, z). */
function steepest(x, z, r) {
  let worst = slope(x, z);
  for (let a = 0; a < 8; a++) {
    for (const k of [0.5, 1]) worst = Math.max(worst, slope(x + Math.cos(a) * r * k, z + Math.sin(a) * r * k));
  }
  return worst;
}
const wet = (x, z) => waterDepth(x, z) > 0.05 || onDeck(x, z);

/** Whether a fire engine's width of ground at (x, z) is somewhere it can drive: dry, not steep and clear of anything solid. */
function roomFor(x, z) {
  if (waterDepth(x, z) > 0.05 || slope(x, z) > 0.25) return false;
  for (const obstacle of solid.near(x, z, 4)) {
    if (obstacle.climb === undefined && penetration(x, z, 2.1, obstacle)) return false;
  }
  return true;
}

/** Whether the fire engine can drive from (x, z) to a road or track, over ground it can drive on, by any way round. */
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

/** Things the fires keep well away from: what the tow truck and other cars come for, the trailers, loads, pumps and rings. */
const KEEP_CLEAR = [
  ...STRANDED_SPOTS.map(({ x, z }) => ({ x, z, id: 'a stranded traveller', distance: 30 })),
  ...STUCK_LORRIES.map(({ x, z }) => ({ x, z, id: 'a stuck lorry', distance: 30 })),
  ...TRAILERS.map(({ bay }) => ({ ...bay, id: 'a trailer', distance: 22 })),
  ...CARGO_SITES.map(({ stop }) => ({ ...stop, id: 'a load', distance: 22 })),
  ...PUMPS.map(({ x, z }) => ({ x, z, id: 'a pump', distance: 25 })),
  ...[...TOW_WORKSHOPS, SCRAPYARD.ring].map(({ x, z, id }) => ({ x, z, id, distance: 25 })),
  ...TOW_JOBS.map(({ x, z, id }) => ({ x, z, id: `the tow truck's ${id}`, distance: 40 })),
];

const isPatch = spot => ['grass', 'heather', 'scrub'].includes(spot.kind);

test('there are fires of every kind across the lands, each its own place well apart from the others', () => {
  assert.ok(FIRE_SPOTS.length >= 15 && FIRE_SPOTS.length <= 20, `${FIRE_SPOTS.length} places`);
  assert.equal(new Set(FIRE_SPOTS.map(spot => spot.id)).size, FIRE_SPOTS.length, 'each its own name');
  assert.ok(FIRE_SPOTS.filter(isPatch).length >= 5, 'fires in nature');
  assert.ok(FIRE_SPOTS.filter(spot => spot.kind === 'car').length >= 3, 'cars and vans');
  assert.ok(FIRE_SPOTS.filter(spot => spot.kind === 'building').length >= 3, 'buildings');
  const faults = [];
  for (const spot of FIRE_SPOTS) {
    for (const other of FIRE_SPOTS) {
      if (other !== spot && Math.hypot(other.x - spot.x, other.z - spot.z) < 60)
        faults.push(`${spot.id}: by ${other.id}`);
    }
    for (const thing of KEEP_CLEAR) {
      if (Math.hypot(thing.x - spot.x, thing.z - spot.z) < thing.distance) faults.push(`${spot.id}: by ${thing.id}`);
    }
    // Far from the start, so nothing of them is ever near the first view.
    if (Math.hypot(spot.x - SPAWN.x, spot.z - SPAWN.z) < 450) faults.push(`${spot.id}: near the start`);
    // Well away from the new town, still being built, and the road up to it, the ring and the
    // people watching too.
    for (const { x, z } of [spot, spot.ring, ...(spot.watchers ?? [])]) {
      if (NEWTOWN.outside(x, z) < 150) faults.push(`${spot.id}: by the new town`);
      for (let d = 0; d <= NEWTOWN.road.length; d += 4) {
        const on = NEWTOWN.road.at(d);
        if (Math.hypot(on.x - x, on.z - z) < 60) {
          faults.push(`${spot.id}: by the road to the new town`);
          break;
        }
      }
    }
  }
  assert.deepEqual(faults, []);
  // In many lands, not all in one.
  const lands = new Set(
    FIRE_SPOTS.map(spot => {
      let best = null;
      for (const place of PLACES) {
        const d = Math.hypot(place.x - spot.x, place.z - spot.z);
        if (!best || d < best.d) best = { id: place.id.split('-')[0], d };
      }
      return best.id;
    }),
  );
  assert.ok(lands.size >= 8, `${lands.size} lands: ${[...lands].join(', ')}`);
});

test('every fire in nature is on dry ground off the roads and tracks, clear of trees and rocks, and not in the snow', () => {
  const faults = [];
  for (const spot of FIRE_SPOTS.filter(isPatch)) {
    const { id, x, z, size } = spot;
    for (let a = 0; a < 12; a++) {
      const [px, pz] = [x + Math.cos(a) * (size + 1.5), z + Math.sin(a) * (size + 1.5)];
      if (wet(px, pz)) faults.push(`${id}: by water`);
    }
    if (steepest(x, z, size) > 0.25) faults.push(`${id}: on a slope of ${steepest(x, z, size).toFixed(2)}`);
    if (snowCover(x, z) > 0.1) faults.push(`${id}: in the snow`);
    const gap = nearest(x, z, size);
    if (gap < 2.5) faults.push(`${id}: its flames ${gap.toFixed(2)} m from something solid`);
    const way = nearestWay(x, z).distance - size;
    if (way < 6) faults.push(`${id}: ${way.toFixed(2)} m from the middle of a way`);
  }
  assert.deepEqual(faults, []);
});

test('the burning cars stand on level, dry ground clear of everything and off the roads, as the tow truck’s do', () => {
  const faults = [];
  for (const spot of FIRE_SPOTS.filter(entry => entry.kind === 'car')) {
    const f = { x: -Math.sin(spot.heading), z: -Math.cos(spot.heading) };
    for (const along of [-2.2, -1.1, 0, 1.1, 2.2]) {
      const [x, z] = [spot.x + f.x * along, spot.z + f.z * along];
      if (wet(x, z)) faults.push(`${spot.id}: in water`);
      if (slope(x, z) > 0.2) faults.push(`${spot.id}: on a slope of ${slope(x, z).toFixed(2)}`);
      const gap = nearest(x, z, 1.1);
      if (gap < 5.5) faults.push(`${spot.id}: ${gap.toFixed(2)} m from something solid`);
      const way = nearestWay(x, z).distance - 1.1;
      if (way < 4.5) faults.push(`${spot.id}: ${way.toFixed(2)} m from the middle of a way`);
    }
  }
  assert.deepEqual(faults, []);
});

test('each ring is level, dry ground clear of everything, a little way off the road, that the fire engine can drive to', () => {
  const faults = [];
  for (const spot of FIRE_SPOTS) {
    const { id, ring } = spot;
    const { x, z } = ring;
    if (wet(x, z)) faults.push(`${id}: the ring is in water`);
    if (steepest(x, z, RING) > 0.13) faults.push(`${id}: the ring is on a slope of ${steepest(x, z, RING).toFixed(2)}`);
    // Room for the fire engine, nine metres long, to stand in it however it came in.
    const gap = nearest(x, z, 2);
    if (gap < 6) faults.push(`${id}: the ring ${gap.toFixed(2)} m from something solid`);
    const way = nearestWay(x, z).distance;
    if (way < 7) faults.push(`${id}: the ring ${way.toFixed(1)} m from the middle of a way`);
    if (way > 40) faults.push(`${id}: the ring ${way.toFixed(1)} m from a way`);
    if (!reachable(x, z)) faults.push(`${id}: no way to the ring`);
    // Near enough for the water to reach, not so near the fire engine is in the flames.
    const reach = Math.hypot(spot.x - x, spot.z - z) - (spot.kind === 'building' ? spot.wall : (spot.size ?? 2.5));
    if (reach < 8 || reach > 22) faults.push(`${id}: the ring ${reach.toFixed(1)} m from the fire`);
  }
  assert.deepEqual(faults, []);
});

test('the people watching stand well back from the fire, the ring and anything solid, off the roads', () => {
  const faults = [];
  for (const spot of FIRE_SPOTS) {
    for (const { x, z } of spot.watchers ?? []) {
      const others = (spot.watchers ?? []).filter(other => other.x !== x || other.z !== z);
      // Beside each other, or far enough apart for a car to pass between.
      for (const other of others) {
        const apart = Math.hypot(other.x - x, other.z - z);
        if (apart > 2.6 && apart < 7) faults.push(`${spot.id}: its watchers ${apart.toFixed(1)} m apart`);
      }
      const car =
        spot.kind === 'car'
          ? [-2.2, 0, 2.2].map(along => ({
              x: spot.x + Math.sin(spot.heading) * along,
              z: spot.z + Math.cos(spot.heading) * along,
              radius: 1.05,
            }))
          : [];
      const gap = nearest(x, z, 0.45, car);
      if (gap < 5.5) faults.push(`${spot.id}: a watcher ${gap.toFixed(2)} m from something solid`);
      const fire = Math.hypot(spot.x - x, spot.z - z);
      if (fire < (spot.kind === 'building' ? spot.wall + 9 : 8))
        faults.push(`${spot.id}: a watcher ${fire.toFixed(1)} m from it`);
      const ring = Math.hypot(spot.ring.x - x, spot.ring.z - z);
      if (ring < RING + 4) faults.push(`${spot.id}: a watcher ${ring.toFixed(1)} m from the ring`);
      if (nearestWay(x, z).distance < 4) faults.push(`${spot.id}: a watcher on a way`);
      if (wet(x, z) || slope(x, z) > 0.3) faults.push(`${spot.id}: a watcher on wet or steep ground`);
    }
  }
  assert.deepEqual(faults, []);
});

test('each fire has a picture for the maps', () => {
  assert.equal(FIRE_MARKS.length, FIRE_SPOTS.length);
  for (const [index, mark] of FIRE_MARKS.entries()) {
    assert.equal(mark.x, FIRE_SPOTS[index].x);
    assert.equal(mark.shown, false);
  }
});
