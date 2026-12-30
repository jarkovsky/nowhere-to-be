import test from 'node:test';
import assert from 'node:assert/strict';
import { behindHills, groundBehindHills, hiddenBelow, highestNear, lookOverHills } from '../src/world/hills.js';
import { FAR_LANDS } from '../src/world/farlands.js';
import { terrainHeight } from '../src/world/terrain.js';
import { createRandom } from '../src/core/math.js';

/** How high something at (x, z) must stand for its top to be seen from `eye` over the ground between them. */
function mustReach(eye, x, z) {
  const distance = Math.hypot(x - eye.x, z - eye.z);
  let height = -Infinity;
  for (let along = 6; along < distance - 6; along += 3) {
    const share = along / distance;
    const ground = terrainHeight(eye.x + (x - eye.x) * share, eye.z + (z - eye.z) * share);
    height = Math.max(height, eye.y + (ground - eye.y) / share);
  }
  return height;
}

test('nothing that can be seen over the hills is taken to be hidden by them', () => {
  const random = createRandom(4);
  let hidden = 0;
  let asked = 0;
  for (let view = 0; view < 60; view++) {
    const x = (random() - 0.5) * 2600;
    const z = (random() - 0.5) * 2600;
    const eye = { x, z, y: terrainHeight(x, z) + 1.5 + random() * 8 };
    lookOverHills(eye);
    for (let k = 0; k < 60; k++) {
      const [px, pz] = [(random() - 0.5) * 3400, (random() - 0.5) * 3400];
      const below = hiddenBelow(px, pz);
      asked++;
      if (terrainHeight(px, pz) + 8 < below) hidden++;
      // The camera goes a little further before it is worked out again, and what stands there is still hidden.
      const later = { x: x + (random() - 0.5) * 16, z: z + (random() - 0.5) * 16, y: eye.y + random() * 3 };
      for (const from of [eye, later]) {
        const reach = mustReach(from, px, pz);
        assert.ok(
          below <= reach + 0.01,
          `hidden up to ${below.toFixed(1)} at ${px}, ${pz}, seen from ${reach.toFixed(1)}`,
        );
      }
    }
  }
  // It is of use: a good part of the world is behind a hill from most places.
  assert.ok(hidden > asked * 0.2, `${hidden} of ${asked} hidden`);
});

test('the ground around the camera is never behind a hill, nor anything when the camera is under the ground', () => {
  lookOverHills({ x: 0, y: terrainHeight(0, 0) + 4, z: 0 });
  assert.equal(groundBehindHills(-60, -60, 60, 60), false);
  assert.equal(behindHills(-60, -60, 60, 60, highestNear(0, 0)), false);
  lookOverHills({ x: 0, y: terrainHeight(0, 0) - 4, z: 0 });
  for (let x = -1500; x <= 1500; x += 250) assert.equal(hiddenBelow(x, 900), -Infinity);
});

test('nothing past the edge of the world is taken to be behind a hill', () => {
  lookOverHills({ x: 0, y: terrainHeight(0, 0) + 4, z: 0 });
  assert.equal(behindHills(-2500, -100, -2300, 100, -1000), false);
});

test('from a far land nothing that can be seen is taken to be hidden, neither in the land nor back in the valley', () => {
  const random = createRandom(9);
  for (const land of FAR_LANDS) {
    const { road } = land;
    for (let along = 0; along <= road.length; along += road.length / 8) {
      const { x, z } = road.at(along);
      const eye = { x, z, y: terrainHeight(x, z) + 4 };
      lookOverHills(eye);
      for (let k = 0; k < 40; k++) {
        const near = { x: land.x + (random() - 0.5) * 700, z: land.z + (random() - 0.5) * 700 };
        assert.equal(hiddenBelow(near.x, near.z), -Infinity, `in the ${land.id}`);
        assert.equal(groundBehindHills(near.x, near.z, near.x + 40, near.z + 40), false);
        const [px, pz] = [(random() - 0.5) * 3400, (random() - 0.5) * 3400];
        const reach = mustReach(eye, px, pz);
        assert.ok(hiddenBelow(px, pz) <= reach + 0.01, `from the ${land.id}'s road, ${px}, ${pz}`);
      }
    }
  }
});

test('what is worked out while the camera goes on is as right as what is worked out standing still', () => {
  const random = createRandom(9);
  for (const speed of [0.2, 0.6]) {
    let [x, z, heading] = [(random() - 0.5) * 1200, (random() - 0.5) * 1200, random() * 6];
    let hidden = 0;
    for (let frame = 0; frame < 500; frame++) {
      heading += (random() - 0.5) * 0.05;
      x += Math.cos(heading) * speed;
      z += Math.sin(heading) * speed;
      const eye = { x, z, y: terrainHeight(x, z) + 4 };
      lookOverHills(eye);
      for (let k = 0; k < 4; k++) {
        const [px, pz] = [x + (random() - 0.5) * 2400, z + (random() - 0.5) * 2400];
        const below = hiddenBelow(px, pz);
        if (terrainHeight(px, pz) + 8 < below) hidden++;
        const reach = mustReach(eye, px, pz);
        assert.ok(below <= reach + 0.01, `hidden up to ${below.toFixed(1)}, seen from ${reach.toFixed(1)}`);
      }
    }
    assert.ok(hidden > 200, `${hidden} of 2000 hidden`);
  }
});

test('what there is no time for is taken to be seen, and is worked out once the camera stands still', t => {
  // Every look at the clock finds the whole of a frame's share gone.
  let clock = 0;
  t.mock.method(performance, 'now', () => (clock += 5));
  const random = createRandom(3);
  const squares = Array.from({ length: 400 }, () => [(random() - 0.5) * 2400, (random() - 0.5) * 2400]);
  const eyeAt = x => ({ x, z: 100, y: terrainHeight(x, 100) + 4 });
  const hidden = () => squares.filter(([x, z]) => hiddenBelow(x, z) > -Infinity).length;
  lookOverHills(eyeAt(0));
  const all = hidden();
  let least = all;
  for (let x = 0.4; x <= 60; x += 0.4) {
    const eye = eyeAt(x);
    lookOverHills(eye);
    least = Math.min(least, hidden());
    const [px, pz] = squares[Math.floor(random() * squares.length)];
    assert.ok(hiddenBelow(px, pz) <= mustReach(eye, px, pz) + 0.01, `${px}, ${pz} from ${x}`);
  }
  assert.ok(least < all * 0.5, `${least} of ${all} hidden at the least`);
  for (let frame = 0; frame < 400; frame++) {
    lookOverHills(eyeAt(60));
    hidden();
  }
  assert.ok(hidden() > all * 0.8, `${hidden()} of ${all} hidden in the end`);
});
