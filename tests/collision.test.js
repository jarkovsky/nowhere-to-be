import test from 'node:test';
import assert from 'node:assert/strict';
import { createObstacleIndex, mayTouch, penetration } from '../src/core/collision.js';

test('the obstacle index only returns nearby obstacles', () => {
  const near = { x: 3, z: 4, radius: 1 };
  const far = { x: 300, z: -200, radius: 1 };
  const wall = { ax: -50, az: 10, bx: 50, bz: 10, radius: 0.5 };
  const index = createObstacleIndex([near, far, wall]);
  const found = [...index.near(0, 0, 3)];
  assert.ok(found.includes(near));
  assert.ok(!found.includes(far));
  assert.ok([...index.near(40, 9, 2)].includes(wall), 'long capsules are indexed along their length');
});

test('the obstacle index gives nothing from far away, wherever in a big world it is asked', () => {
  // Things 40 m apart all over 6 km by 6 km, a far bigger world than the valley.
  const obstacles = [];
  for (let x = -3000; x <= 3000; x += 40) for (let z = -3000; z <= 3000; z += 40) obstacles.push({ x, z, radius: 1 });
  const index = createObstacleIndex(obstacles);
  let most = 0;
  for (let i = 0; i < 400; i++) {
    const x = Math.sin(i * 12.9898) * 2900;
    const z = Math.cos(i * 78.233) * 2900;
    const found = [...index.near(x, z, 3)];
    most = Math.max(most, found.length);
    for (const obstacle of found) {
      // A cell is 16 m across, so nothing found is further off than a cell and a bit.
      assert.ok(
        Math.abs(obstacle.x - x) < 40 && Math.abs(obstacle.z - z) < 40,
        `(${obstacle.x}, ${obstacle.z}) for (${x}, ${z})`,
      );
    }
    const nearest = obstacles.find(o => Math.hypot(o.x - x, o.z - z) < 3);
    if (nearest) assert.ok(found.includes(nearest));
  }
  assert.ok(most <= 4, `as many as ${most} at once`);
});

test('penetration pushes a circle out of circles and capsules', () => {
  const hit = penetration(1, 0, 1, { x: 0, z: 0, radius: 0.5 });
  assert.deepEqual([hit.nx, hit.nz], [1, 0]);
  assert.ok(Math.abs(hit.depth - 0.5) < 1e-9);
  assert.equal(penetration(5, 0, 1, { x: 0, z: 0, radius: 0.5 }), null);
  const side = penetration(0, 0.8, 1, { ax: -10, az: 0, bx: 10, bz: 0, radius: 0.2 });
  assert.ok(side.nz === 1 && Math.abs(side.depth - 0.4) < 1e-9);
});

test("penetration pushes a circle on a capsule's middle line out to one side, not along it", () => {
  const hit = penetration(0, 0, 1.15, { ax: -10, az: 0, bx: 10, bz: 0, radius: 0.25 });
  assert.ok(Math.abs(hit.nx) < 1e-12);
  assert.equal(Math.abs(hit.nz), 1);
  assert.ok(Math.abs(hit.depth - 1.4) < 1e-9);
});

test('a box pushes a circle out of the side it is nearest, turned however the box is', () => {
  const box = { x: 10, z: 5, halfX: 4, halfZ: 2, rotation: 0, radius: 0 };
  // Beside the long side, the end and a corner.
  const side = penetration(10, 7.5, 1, box);
  assert.ok(Math.abs(side.nz - 1) < 1e-9 && Math.abs(side.depth - 0.5) < 1e-9);
  const end = penetration(14.5, 5, 1, box);
  assert.ok(Math.abs(end.nx - 1) < 1e-9 && Math.abs(end.depth - 0.5) < 1e-9);
  const corner = penetration(14.5, 7.5, 1, box);
  assert.ok(Math.abs(corner.nx - Math.SQRT1_2) < 1e-9 && Math.abs(corner.depth - (1 - Math.SQRT1_2)) < 1e-9);
  assert.equal(penetration(16, 5, 1, box), null);
  // Inside it, out through the nearest side.
  const inside = penetration(10, 6.5, 1, box);
  assert.ok(Math.abs(inside.nz - 1) < 1e-9 && Math.abs(inside.depth - 1.5) < 1e-9);
  // Turned a quarter, its long side runs along Z, like a localFrame turned the same way.
  const turned = { ...box, rotation: Math.PI / 2 };
  const along = penetration(10, 9.5, 1, turned);
  assert.ok(along && Math.abs(along.nz - 1) < 1e-9 && Math.abs(along.depth - 0.5) < 1e-9);
  assert.equal(penetration(13.5, 5, 1, turned), null);
  // Rounded edges reach further.
  assert.ok(penetration(16, 5, 1, { ...box, radius: 1.2 }));
});

test('the obstacle index finds boxes along their whole length', () => {
  const box = { x: 0, z: 0, halfX: 30, halfZ: 1, rotation: Math.PI / 4, radius: 0 };
  const index = createObstacleIndex([box]);
  assert.ok([...index.near(20, -20, 1)].includes(box));
  assert.ok(![...index.near(60, 60, 1)].includes(box));
});

test('a circle that touches an obstacle is always within reach of its bounds', () => {
  const obstacles = [
    { x: 2, z: -1, radius: 1.15 },
    { ax: -3, az: 4, bx: 6, bz: -2, radius: 0.6 },
    { x: 1, z: 0, halfX: 3, halfZ: 1.5, rotation: 0.6, radius: 0.3 },
  ];
  for (const obstacle of obstacles) {
    let touching = 0;
    for (let x = -8; x <= 10; x += 0.25) {
      for (let z = -8; z <= 8; z += 0.25) {
        if (!penetration(x, z, 1.5, obstacle)) continue;
        touching++;
        assert.ok(mayTouch(obstacle, x, z, 1.5), `(${x}, ${z})`);
      }
    }
    assert.ok(touching > 0);
    assert.ok(!mayTouch(obstacle, 30, 30, 1.5));
  }
});

test('obstacles with a top or a base only stop things at the right level', async () => {
  const { atLevel } = await import('../src/core/collision.js');
  const wall = { x: 0, z: 0, radius: 1, top: 20 };
  const rim = { x: 0, z: 0, radius: 1, base: 18 };
  assert.ok(atLevel(wall, -Infinity) && atLevel(wall, 5) && !atLevel(wall, 20));
  assert.ok(!atLevel(rim, -Infinity) && !atLevel(rim, 5) && atLevel(rim, 20));
  const index = createObstacleIndex([wall, rim]);
  assert.deepEqual([...index.near(0, 0, 1)], [wall]);
  assert.deepEqual([...index.near(0, 0, 1, 20)], [rim]);
});

test('what is taken out of the obstacle index is gone, and the rest is found as before', () => {
  const kept = Array.from({ length: 300 }, (_, i) => ({ x: (i * 37) % 200, z: (i * 53) % 200, radius: 1 + (i % 4) }));
  const place = [
    { x: 60, z: 70, radius: 5 },
    { ax: -30, az: 20, bx: 90, bz: 140, radius: 0.5 },
    { x: 100, z: 100, halfX: 20, halfZ: 8, rotation: 0.7, radius: 0.3 },
    { x: 900, z: 900, radius: 2 },
  ];
  const index = createObstacleIndex(kept);
  const all = () =>
    Array.from({ length: 900 }, (_, k) => [...index.near((k % 30) * 8 - 20, Math.floor(k / 30) * 8, 9)]);
  const [before, cells] = [all(), index.size()];
  index.add(place);
  assert.notDeepEqual(all(), before);
  assert.ok(index.near(900, 900, 1).has(place[3]));
  index.remove(place);
  // In the same order too: it says which of two things touched at once pushes first.
  assert.deepEqual(all(), before);
  assert.equal(index.size(), cells);
  index.remove(place);
  assert.deepEqual(all(), before, 'and taking it out again does nothing');
});

test('an obstacle that lacks a number is refused, and not left out for the car to go through', () => {
  const index = createObstacleIndex([]);
  for (const lacking of [
    { x: 0, z: 0, halfX: 1, halfZ: 2, rotation: 0 },
    { x: 0, z: 0, halfX: 1, halfZ: 2, radius: 0 },
    { ax: 0, az: 0, bx: 4, bz: 4 },
    { x: 0, z: NaN, radius: 1 },
  ])
    assert.throws(() => index.add([lacking]), /must say where it is and how large/);
  assert.equal(index.size(), 0);
});
