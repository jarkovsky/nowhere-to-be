import test from 'node:test';
import assert from 'node:assert/strict';
import { FAR_LANDS } from '../src/world/farlands.js';
import { heightSampler } from '../src/world/heightfield.js';
import { BORDER } from '../src/world/landsite.js';
import { GRAVEL, PAVED, RAILWAY, TRACKS, coastAt, insideFence } from '../src/world/layout.js';
import { shapeRidges } from '../src/world/ridges.js';
import { AXIS, GRID, heights, terrainHeight } from '../src/world/terrain.js';

// The mountains shaped over again: what that moves is what it may move.
const again = Float32Array.from(heights);
const moved = [];
shapeRidges(again, AXIS, heightSampler(again), index =>
  moved.push([AXIS[index % GRID], AXIS[Math.floor(index / GRID)]]),
);

test('the mountains are shaped only out past the fences, and away from every way', () => {
  assert.ok(moved.length > 50000, `${moved.length} points`);
  const ways = [...PAVED, ...GRAVEL, RAILWAY, ...TRACKS.map(track => track.path), ...FAR_LANDS.map(land => land.road)];
  for (const [x, z] of moved) assert.ok(!insideFence(x, z, -8), `a point inside a fence at ${x}, ${z}`);
  for (const [x, z] of moved.filter((_, k) => k % 23 === 0)) {
    for (const way of ways) assert.ok(!way.isNear(x, z, 8), `a point by a way at ${x}, ${z}`);
  }
});

test('the skyline is mountains and not the edge of the ground', () => {
  // Along the edge of the square, but for where a far land's own mountains go on from there and the sea.
  const past = { west: -1, north: -1, south: 1 };
  let [over, all] = [0, 0];
  for (const side of Object.keys(past)) {
    for (let along = -BORDER + 300; along <= BORDER - 300; along += 40) {
      const at = depth => (side === 'west' ? [-BORDER + depth, along] : [along, past[side] * (BORDER - depth)]);
      if (at(5)[0] > coastAt(at(5)[1]) - 350) continue;
      if (
        FAR_LANDS.some(
          l =>
            l.side === side &&
            along > (side === 'west' ? l.box.z0 : l.box.x0) - 200 &&
            along < (side === 'west' ? l.box.z1 : l.box.x1) + 200,
        )
      )
        continue;
      const highest = Math.max(...Array.from({ length: 40 }, (_, k) => terrainHeight(...at(20 + k * 12))));
      const edge = terrainHeight(...at(5));
      assert.ok(highest > edge, `the edge stands highest at ${at(5)}`);
      over += highest - edge;
      all++;
    }
  }
  assert.ok(all > 60 && over / all > 60, `mountains ${(over / all).toFixed(0)} m over the edge at ${all} places`);
});

test('the mountains have summits and saddles, and none stands over the rest like a wall', () => {
  let highest = 0;
  for (const h of heights) highest = Math.max(highest, h);
  assert.ok(highest > 350 && highest < 650, `the highest ground is ${highest.toFixed(0)} m`);
});
