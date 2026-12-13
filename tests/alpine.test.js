import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { ALPINE_WILD, HOTEL, LIFT, chamoisLedge } from '../src/world/alpine.js';
import { buildAlpineWild } from '../src/world/landmarks/alpinewild.js';
import { buildChairlift } from '../src/world/landmarks/chairlift.js';
import { buildFrozenLake } from '../src/world/landmarks/frozenlake.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { MOUNTAINS, TRACKS, inMountains, insideFence } from '../src/world/layout.js';
import { buildScenery } from '../src/world/scenery.js';
import { terrainHeight } from '../src/world/terrain.js';
import { between } from './footgaps.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const obstacles = [...buildScenery(scene).obstacles];
buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const M = MOUNTAINS;
const tracks = TRACKS.filter(track => track.laid === 'mountains');
/** The road and every track, each with how far from its middle line nothing solid may stand. */
const ways = [['road', M.road, 4.5], ...tracks.map(t => [t.id, t.path, 3])];
/** The life in the mountains, as built into the world: each landmark's own solid things. */
const OURS = ['mtnhut', 'mtnrefuge', 'mtnlift', 'mtnsummit', 'mtnclimb', 'mtnlake', 'mtnway', 'mtnwild'];
const ours = OURS.flatMap(name => {
  const group = scene.getObjectByName(name);
  assert.ok(group, `${name} is built`);
  return group.userData.obstacles;
});

/** How far (x, z) is from the nearest point of `path`. */
const distanceFrom = (path, x, z) => Math.min(...path.samples.map(p => Math.hypot(p.x - x, p.z - z)));

test('everything built in the mountains stands clear of the road and every track, with no gap to be caught in', () => {
  assert.ok(ours.length > 20, `${ours.length} solid things`);
  const index = createObstacleIndex(ours);
  for (const [name, path, half] of ways) {
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      for (const o of index.near(p.x, p.z, half + 2)) {
        assert.equal(penetration(p.x, p.z, half, o), null, `${name}: blocked ${s.toFixed(0)} m along`);
      }
    }
  }
  // Between each and anything else solid, room to drive through or none to get into.
  for (const o of ours) {
    const [x, z] = o.x !== undefined ? [o.x, o.z] : [(o.ax + o.bx) / 2, (o.az + o.bz) / 2];
    assert.ok(inMountains(x, z, 4), `inside the fence at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    for (const other of solid.near(x, z, 14)) {
      if (other === o || other.climb) continue;
      const { gap } = between(o, other);
      assert.ok(gap > 5.5 || gap < 1, `a gap of ${gap.toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
});

test("the hut's yard is level and open, with the road's end in it, for a lorry to turn in", () => {
  const { yard } = HOTEL;
  const end = M.road.at(M.road.length);
  assert.ok(Math.hypot(end.x - yard.x, end.z - yard.z) < yard.radius, "the road's end is in the yard");
  const middle = terrainHeight(yard.x, yard.z);
  for (let r = 0; r <= yard.radius; r += 1) {
    for (let k = 0; k < 24; k++) {
      const angle = (k * Math.PI) / 12;
      const [x, z] = [yard.x + Math.cos(angle) * r, yard.z + Math.sin(angle) * r];
      assert.ok(Math.abs(terrainHeight(x, z) - middle) < 0.15, `level ${r} m out`);
      for (const o of solid.near(x, z, 1.5)) assert.equal(penetration(x, z, 0.5, o), null, `open ${r} m out`);
    }
  }
});

test("the chair lift's chairs hang from the cable, clear of the ground, and go round by day", () => {
  const lift = buildChairlift(new THREE.Group(), []);
  const along = c => (c.x - LIFT.bottom.x) * LIFT.along.x + (c.z - LIFT.bottom.z) * LIFT.along.z;
  const across = c => (c.x - LIFT.bottom.x) * LIFT.side.x + (c.z - LIFT.bottom.z) * LIFT.side.z;
  assert.ok(lift.chairs().length >= 30, `${lift.chairs().length} chairs`);
  for (let step = 0; step < 120; step++) {
    lift.update(1, 0);
    for (const chair of lift.chairs()) {
      const d = along(chair);
      if (chair.line !== 'up' && chair.line !== 'down') continue;
      // On one rope or the other, at its height there, the seat well over the snow between the stations.
      assert.ok(Math.abs(Math.abs(across(chair)) - LIFT.gauge / 2) < 0.05, `on the rope, ${d.toFixed(0)} m up`);
      assert.ok(Math.abs(chair.y - LIFT.cableY(d)) < 0.01, `at the cable's height, ${d.toFixed(0)} m up`);
      if (d > LIFT.reach.bottom && d < LIFT.length - LIFT.reach.top) {
        const seat = chair.y - LIFT.drop - terrainHeight(chair.x, chair.z);
        assert.ok(seat > 2.5, `the seat ${seat.toFixed(1)} m over the snow, ${d.toFixed(0)} m up`);
      }
    }
  }
  // Calmly: each a little over 2 m a second.
  const was = lift.chairs();
  for (let t = 0; t < 40; t++) lift.update(0.1, 0);
  const moved = lift.chairs().map((c, i) => Math.hypot(c.x - was[i].x, c.z - was[i].z));
  assert.ok(Math.min(...moved) > 6 && Math.max(...moved) < 10, `the chairs moved ${Math.min(...moved).toFixed(1)} m`);
  assert.ok(lift.riding() > 0, 'skiers are riding up');
});

test('the lift stops at night once its last skiers are off, and its chairs hang still', () => {
  const lift = buildChairlift(new THREE.Group(), []);
  lift.update(10, 0);
  for (let t = 0; t < 400; t++) lift.update(1, 1);
  assert.equal(lift.riding(), 0, 'nobody left on it');
  const still = lift.chairs();
  for (let t = 0; t < 60; t++) lift.update(1, 1);
  lift.chairs().forEach((c, i) => assert.ok(Math.hypot(c.x - still[i].x, c.z - still[i].z) < 1e-6, 'still'));
  // And it starts again in the morning.
  for (let t = 0; t < 10; t++) lift.update(1, 0);
  assert.ok(Math.hypot(lift.chairs()[0].x - still[0].x, lift.chairs()[0].z - still[0].z) > 5, 'running again');
});

test('the animals keep to their own ground, inside the fence and off every way, and run from a car', () => {
  const wild = buildAlpineWild(new THREE.Group());
  const start = wild.animals();
  const kinds = Object.keys(start);
  assert.deepEqual(kinds.sort(), ['chamois', 'eagle', 'fox', 'hares', 'ibex', 'ptarmigan']);
  const check = animals => {
    for (const [kind, list] of Object.entries(animals)) {
      for (const { x, z } of list) {
        assert.ok(insideFence(x, z, 5) && inMountains(x, z, 5), `${kind} inside the fence`);
        if (kind === 'eagle') continue;
        for (const [name, path, half] of ways) {
          assert.ok(distanceFrom(path, x, z) > half + 2, `${kind} by ${name} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
        }
      }
    }
  };
  check(start);
  // A car driven slowly past each of them, from the nearest point of the nearest way.
  const homes = [ALPINE_WILD.ibex, chamoisLedge(), ...ALPINE_WILD.hares, ALPINE_WILD.ptarmigan, ALPINE_WILD.fox];
  for (const home of homes) {
    const [, path] = ways.reduce((best, way) =>
      distanceFrom(way[1], home.x, home.z) < distanceFrom(best[1], home.x, home.z) ? way : best,
    );
    const nearest = path.samples.reduce((best, p) =>
      Math.hypot(p.x - home.x, p.z - home.z) < Math.hypot(best.x - home.x, best.z - home.z) ? p : best,
    );
    for (let t = 0; t < 60; t += 0.1) {
      const p = path.at(Math.max(0, Math.min(path.length, nearest.s - 30 + t)));
      wild.update(0.1, { x: p.x, z: p.z, speed: 3, heading: 0 });
      check(wild.animals());
    }
  }
  // Left to themselves for a long while, they wander but stay put.
  for (let t = 0; t < 600; t++) wild.update(0.5, { x: ALPINE_WILD.ibex.x + 80, z: ALPINE_WILD.ibex.z, speed: 0 });
  check(wild.animals());
  // The ibex bound off up the slope from a car coming up below them.
  const ibex = ALPINE_WILD.ibex;
  const height = () => wild.animals().ibex.reduce((sum, { x, z }) => sum + terrainHeight(x, z), 0) / ibex.count;
  const low = height();
  const below = { x: ibex.x + 30, z: ibex.z, speed: 4 };
  for (let t = 0; t < 8; t += 0.1) wild.update(0.1, { ...below, x: below.x - t * 2 });
  assert.ok(height() > low + 1, `the ibex went up from ${low.toFixed(1)} to ${height().toFixed(1)}`);
  // The chamois stay on their ledge.
  const ledge = chamoisLedge();
  for (const { x, z } of wild.animals().chamois) {
    assert.ok(Math.hypot(x - ledge.x, z - ledge.z) <= ledge.length / 2, 'on the ledge');
  }
});

test("the lake's ice cracks under a car's wheels, and the cracks fade again", () => {
  const lake = buildFrozenLake(new THREE.Group(), []);
  assert.equal(lake.cracking(), 0);
  // Driven across the ice.
  for (let t = 0; t < 10; t += 0.05) {
    const x = M.lake.x - 25 + t * 5;
    lake.update(0.05, { x, z: M.lake.z, speed: 5, heading: -Math.PI / 2 });
  }
  assert.ok(lake.cracking() >= 5, `${lake.cracking()} cracks`);
  // Not on the shore, nor standing still.
  for (let t = 0; t < 60; t++) lake.update(1, { x: M.lake.x, z: M.lake.z, speed: 0, heading: 0 });
  assert.equal(lake.cracking(), 0, 'they have faded');
  for (let t = 0; t < 10; t += 0.05)
    lake.update(0.05, { x: M.hut.x + t * 5, z: M.hut.z, speed: 5, heading: -Math.PI / 2 });
  assert.equal(lake.cracking(), 0, 'no cracks on the snow');
});
