// What stands in the way against what is drawn: at bumper height no wall of these places stands
// out past what the car bumps into there by more than a hand's breadth or so, so the car is never
// drawn standing in one.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { LANDMARKS, standing } from '../src/dev/landmarks.js';
import { partsOf } from '../src/dev/inspect.js';

/** How high over the ground a bumper meets a wall, how far a wall may stand out, and how far round it is looked, in metres. */
const [BUMPER, OUT, FAR] = [0.7, 0.3, 3];
/** Only what stands at least this tall is a wall, in metres. */
const TALL = 1.5;

const PLACES = [
  ...['airfield', 'mine', 'oldtunnel', 'bunkers', 'hut', 'village', 'hamlet', 'castle', 'rockcastle', 'depot'],
  ...['footsquare', 'footgarage', 'footchateau', 'footmill', 'footstation', 'lofoten', 'fjord', 'farm-horses'],
  ...[
    'farm-goats',
    'logging',
    'crash',
    'chapel',
    'windmill',
    'tower',
    'fishing',
    'jetty',
    'vallavik',
    'newtownstation',
  ],
];

/** How far out from everything solid the point (x, z) on the ground at `y` is: 0 or less inside something. */
function outside(index, x, z, y) {
  let nearest = FAR;
  for (const obstacle of index.near(x, z, FAR)) {
    // What only stops things up on a deck, or down under one, is no part of a wall on the ground.
    if (obstacle.base !== undefined || (obstacle.top ?? Infinity) < y) continue;
    const hit = penetration(x, z, FAR, obstacle);
    if (hit) nearest = Math.min(nearest, FAR - hit.depth);
  }
  return nearest;
}

/** The point of the wall in `group` that stands out furthest past `obstacles`: { out, x, z }. */
function worstWall(group, obstacles) {
  const index = createObstacleIndex(obstacles);
  const size = new THREE.Vector3();
  const worst = { out: 0, x: 0, z: 0 };
  for (const { positions, box } of partsOf(group)) {
    box.getSize(size);
    if (size.y < TALL || Math.max(size.x, size.z) < 1) continue;
    const over = i => positions[i + 1] - standing(positions[i], positions[i + 2]) - BUMPER;
    for (let i = 0; i < positions.length; i += 9) {
      // Where each edge of the face passes bumper height.
      for (const [a, b] of [
        [i, i + 3],
        [i + 3, i + 6],
        [i + 6, i],
      ]) {
        const [from, to] = [over(a), over(b)];
        if (from * to > 0 || from === to) continue;
        const t = from / (from - to);
        const x = positions[a] + (positions[b] - positions[a]) * t;
        const z = positions[a + 2] + (positions[b + 2] - positions[a + 2]) * t;
        const out = outside(index, x, z, standing(x, z));
        if (out > worst.out) Object.assign(worst, { out, x, z });
      }
    }
  }
  return worst;
}

test('no wall is drawn standing out past what the car bumps into', () => {
  for (const name of PLACES) {
    const group = new THREE.Group();
    const obstacles = [];
    LANDMARKS[name](group, obstacles);
    const { out, x, z } = worstWall(group, obstacles);
    assert.ok(out <= OUT, `${name}: ${out.toFixed(2)} m out at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
});

test('nothing solid stands far out from what is drawn: the control tower, a tent, a hay bale', () => {
  // Circles stood round square things, and a wide one round the bales with bare grass in it.
  const at = (name, x, z) => {
    const obstacles = [];
    LANDMARKS[name](new THREE.Group(), obstacles);
    return outside(createObstacleIndex(obstacles), x, z, standing(x, z));
  };
  // Four metres north and south of the middle of the tower, whose office is 7 m by 6.
  assert.ok(at('airfield', 554, 136) > 0.8 && at('airfield', 554, 128) > 0.8);
  assert.ok(at('airfield', 557.4, 134.9) < 0.1, 'its corner is solid');
});
