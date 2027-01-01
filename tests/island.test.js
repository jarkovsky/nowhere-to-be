import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.js';
import * as THREE from 'three';
import { HERDS, ISLAND, PLACES, TRACKS, onIsland } from '../src/world/layout.js';
import { arrivalAt } from '../src/world/arrival.js';
import { isDriveable } from '../src/world/terrain.js';
import { buildIsland } from '../src/world/landmarks/island.js';
import { FACTORY, buildIslandTown } from '../src/world/landmarks/islandtown.js';
import { BURROWS, HUMPS, PADDOCK, VENTS, buildIslandWild } from '../src/world/landmarks/islandwild.js';

const ROADS = [ISLAND.loop, ISLAND.townStreet, ISLAND.quayRoad];
const OWN_TRACKS = TRACKS.filter(track => track.laid === 'island').map(track => track.path);

/** Points round an obstacle's outline, each with how far round it the obstacle still reaches. */
function outline(o) {
  if (o.ax !== undefined) {
    const steps = Math.max(1, Math.ceil(Math.hypot(o.bx - o.ax, o.bz - o.az) / 0.5));
    return Array.from({ length: steps + 1 }, (_, k) => ({
      x: o.ax + ((o.bx - o.ax) * k) / steps,
      z: o.az + ((o.bz - o.az) * k) / steps,
      r: o.radius,
    }));
  }
  if (o.halfX !== undefined) {
    const [cos, sin] = [Math.cos(o.rotation), Math.sin(o.rotation)];
    const points = [];
    const along = n => Array.from({ length: n + 1 }, (_, k) => -1 + (2 * k) / n);
    for (const u of along(Math.max(2, Math.ceil(o.halfX)))) {
      for (const v of along(Math.max(2, Math.ceil(o.halfZ)))) {
        if (Math.abs(u) < 1 && Math.abs(v) < 1) continue;
        const [lx, lz] = [u * o.halfX, v * o.halfZ];
        points.push({ x: o.x + lx * cos + lz * sin, z: o.z - lx * sin + lz * cos, r: o.radius ?? 0 });
      }
    }
    return points;
  }
  return [{ x: o.x, z: o.z, r: o.radius }];
}

/** How far apart two obstacles are, edge to edge, near enough. */
function gap(a, b) {
  let best = Infinity;
  for (const p of outline(a))
    for (const q of outline(b)) best = Math.min(best, Math.hypot(p.x - q.x, p.z - q.z) - p.r - q.r);
  return best;
}

function built(build) {
  const group = new THREE.Group();
  const obstacles = [];
  const result = build(group, obstacles);
  return { group, obstacles, result };
}

const town = built(buildIslandTown);
const wild = built(buildIslandWild);
const land = built(buildIsland);

test('everything solid in the island’s town and wild places stands clear of its roads and tracks', () => {
  for (const o of [...town.obstacles, ...wild.obstacles]) {
    for (const p of outline(o)) {
      for (const road of ROADS) {
        const d = road.nearest(p.x, p.z).distance - p.r;
        assert.ok(d > 4.5, `${d.toFixed(2)} m from a road at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
      }
      for (const track of OWN_TRACKS) {
        const d = track.nearest(p.x, p.z).distance - p.r;
        assert.ok(d > 3, `${d.toFixed(2)} m from a track at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
      }
    }
  }
});

test('no gap a car could be caught in between the town’s and the wild places’ solid things and the island’s own', () => {
  const mine = [...town.obstacles, ...wild.obstacles];
  const fence = new Set(wild.obstacles.filter(isPaddockFence));
  const all = [...mine, ...land.obstacles];
  for (const a of mine) {
    for (const b of all) {
      if (a === b || (fence.has(a) && fence.has(b))) continue;
      const g = gap(a, b);
      assert.ok(
        !(g > 1 && g < 5.5),
        `a gap of ${g.toFixed(2)} m at ${(a.x ?? a.ax).toFixed(0)}, ${(a.z ?? a.az).toFixed(0)} to ${JSON.stringify(b)}`,
      );
    }
  }
});

/** Whether an obstacle is part of the paddock's fence. */
function isPaddockFence(o) {
  return outline(o).every(p => Math.abs(Math.hypot(p.x - PADDOCK.x, p.z - PADDOCK.z) - (PADDOCK.radius + 1)) < 1.2);
}

test('eleven houses and the church stand on the town’s plots, five of the houses with a garden behind them', () => {
  const { houses, church } = ISLAND.town;
  const on = ({ x, z }, radius) => town.obstacles.filter(o => o.tall > 3 && Math.hypot(o.x - x, o.z - z) < radius);
  for (const [k, site] of houses.entries()) assert.equal(on(site, 4.2).length > 0, k !== 2, `plot ${k}`);
  assert.equal(on(church, 7).length, 2, 'the church’s nave and its chancel');
  const gardens = town.obstacles.filter(o => o.tall === 1.2);
  assert.equal(gardens.length, 5);
  for (const garden of gardens)
    assert.ok(
      houses.some(({ x, z }) => gap(garden, { x, z, radius: 3.2 }) < 1),
      'each garden against its house',
    );
});

test('the fish factory stands on the quay clear of the way off the ferry’s ramp', () => {
  assert.ok(ISLAND.onFlat(FACTORY.x - FACTORY.halfX, FACTORY.z - FACTORY.halfZ));
  assert.ok(ISLAND.onFlat(FACTORY.x + FACTORY.halfX, FACTORY.z + FACTORY.halfZ));
  // Straight off the ramp along the inlet's middle line, there is room either side of the car.
  assert.ok(FACTORY.z + FACTORY.halfZ < ISLAND.inlet.z - 8);
});

test('the horses stay inside their paddock’s fence, and the sheep on the island clear of its roads', () => {
  const ponies = HERDS.find(herd => herd.kind === 'pony');
  assert.ok(Math.hypot(ponies.x - PADDOCK.x, ponies.z - PADDOCK.z) + ponies.radius + 1.2 < PADDOCK.radius);
  const sheep = HERDS.find(herd => herd.kind === 'sheep' && onIsland(herd.x, herd.z));
  assert.ok(sheep, 'a flock on the island');
  for (const road of [...ROADS, ...OWN_TRACKS]) assert.ok(road.nearest(sheep.x, sheep.z).distance > sheep.radius + 2);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    assert.ok(onIsland(sheep.x + Math.cos(a) * sheep.radius, sheep.z + Math.sin(a) * sheep.radius, 30));
  }
  // The paddock's fence is clear of the roads.
  for (const road of [...ROADS, ...OWN_TRACKS])
    assert.ok(road.nearest(PADDOCK.x, PADDOCK.z).distance > PADDOCK.radius + 5);
});

test('the steam from all the vents is one instanced mesh of a few puffs each, drawn without writing depth', () => {
  const steam = [];
  wild.group.traverse(mesh => {
    if (mesh.isInstancedMesh && mesh.material.transparent) steam.push(mesh);
  });
  assert.equal(steam.length, 2, 'the vents’ and the hot spring’s');
  const vents = steam.find(mesh => mesh.count >= VENTS.length * 4);
  assert.ok(vents && vents.count <= VENTS.length * 10);
  for (const mesh of steam) assert.equal(mesh.material.depthWrite, false);
  let meshes = 0;
  wild.group.traverse(mesh => (meshes += mesh.isMesh ? 1 : 0));
  assert.ok(meshes <= 10, `${meshes} meshes`);
});

test('puffins pop in and out of their burrows, and whirr off out to sea when a car stops near, coming back later', () => {
  const { update, getState } = wild.result;
  assert.ok(BURROWS.length >= 12);
  const home = BURROWS[3];
  let time = 0;
  const seen = new Set();
  for (let k = 0; k < 60 * 40; k++) {
    update((time += 1 / 60), 1 / 60, { x: home.x + 200, z: home.z, speed: 0 });
    getState().puffins.forEach((p, i) => p.out > 0.9 && seen.add(i));
    if (k === 60 * 20)
      assert.ok(
        getState().puffins.some(p => p.out < 0.1),
        'some in their burrows',
      );
  }
  assert.ok(seen.size > BURROWS.length / 2, 'and out again');
  assert.ok(!getState().puffins.some(p => p.flying), 'none fly off with nobody near');
  // A car stops beside them.
  for (let k = 0; k < 60 * 2; k++) update((time += 1 / 60), 1 / 60, { x: home.x + 6, z: home.z, speed: 0 });
  assert.ok(
    getState().puffins.some(p => p.flying),
    'off they go',
  );
  for (let k = 0; k < 60 * 30; k++) update((time += 1 / 60), 1 / 60, { x: home.x + 200, z: home.z, speed: 6 });
  assert.ok(!getState().puffins.some(p => p.flying), 'and back home');
});

test('the lava’s humps are on the lava field, apart from each other', () => {
  assert.ok(HUMPS.length >= 10);
  for (const a of HUMPS) {
    assert.ok(ISLAND.lava.reach(a.x, a.z) < 1);
    for (const b of HUMPS) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) - a.radius - b.radius > 5.5);
  }
});

test('the map takes a car to the island, beside its quay, as to the Lofoten coast', () => {
  const place = PLACES.find(p => p.id === 'island');
  assert.ok(place, 'the island is one of the places on the map');
  const at = arrivalAt(place);
  assert.ok(onIsland(at.x, at.z, 20));
  assert.ok(isDriveable(at.x, at.z));
  assert.ok(Math.hypot(at.x - ISLAND.quay.x, at.z - ISLAND.quay.z) < 90, 'near the ferry’s quay');
});
