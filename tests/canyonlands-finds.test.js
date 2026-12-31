import './dom.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CANYONLANDS, CANYONLANDS_LIE } from '../src/world/canyonlands.js';
import { WETNESS } from '../src/world/detail.js';
import { buildEcho, buildTumbleweed } from '../src/world/landmarks/canyonlands-finds.js';
import { rainSlices } from '../src/world/landmarks/canyonlands-rain.js';
import { terrainHeight } from '../src/world/terrain.js';
import { testsOf } from './openland.js';

const test = testsOf(CANYONLANDS);

const { middle, bowl } = CANYONLANDS_LIE;
const [x, z] = [bowl[0] + middle.x, bowl[1] + middle.z];

/** Sounds the horn at each of `horns` ([seconds, x, z]) and gives what came back, moved on by `step` seconds at a time. */
function heard(horns, step = 1 / 60) {
  const echo = buildEcho();
  const back = [];
  const left = [...horns];
  let [time, said] = [0, 0];
  for (; time < 12; time += step) {
    said = 0;
    while (left.length && left[0][0] <= time) {
      const [, px, pz] = left.shift();
      echo.hearHorn(px, pz, (ex, ez) => {
        said++;
        back.push({ time, away: Math.hypot(ex - px, ez - pz) });
      });
    }
    echo.update(step);
    assert.ok(said <= 1);
  }
  return back;
}

test('the bowl at the end of the slot gives a horn back three times, each later and from further off', () => {
  for (const step of [1 / 60, 0.25, 0.4]) {
    const back = heard([[0, x + 3, z - 4]], step);
    assert.equal(back.length, 3);
    for (const [k, { time, away }] of back.entries()) {
      assert.ok(away >= 30 && away <= 70);
      if (k) assert.ok(time - back[k - 1].time >= 0.79 && away > back[k - 1].away + 10);
    }
  }
});

test('a second horn in the bowl starts the echoes over, and none comes back outside it', () => {
  const back = heard([
    [0, x, z],
    [1.5, x, z],
  ]);
  assert.equal(back.length, 4);
  assert.ok(back[1].time > 2.4);
  assert.equal(heard([[0, x + 60, z]]).length, 0);
  assert.equal(heard([[0, middle.x, middle.z]]).length, 0);
});

test('rain sets the water running and brings the flowers out after it, and both go again', () => {
  const slices = rainSlices(new THREE.Group(), new THREE.Group());
  let made = slices.next();
  while (!made.done) made = slices.next();
  const { update, waters, flowers, pools } = made.value;
  const seen = shapes => shapes.every(({ visible }) => visible);
  const pass = seconds => {
    for (let t = 0; t < seconds; t += 0.25) update(0.25);
  };
  try {
    pass(5);
    assert.ok(!seen(waters) && !seen(flowers));
    assert.ok(pools.length > 6);
    WETNESS.value = 1;
    pass(40);
    assert.ok(seen(waters));
    WETNESS.value = 0;
    pass(40);
    assert.ok(!waters.some(({ visible }) => visible) && seen(flowers));
    pass(400);
    assert.ok(!flowers.some(({ visible }) => visible));
  } finally {
    WETNESS.value = 0;
  }
});

test('the tumbleweed goes over the flat with the wind, stops for a car, and stays on the ground', () => {
  const { weed, update } = buildTumbleweed(new THREE.Group());
  const start = [weed.x, weed.z];
  const lost = { x: weed.x + 400, z: weed.z };
  for (let t = 0; t < 40; t += 1 / 30) {
    const [px, pz] = [weed.x, weed.z];
    update(1 / 30, 0, lost);
    assert.ok(Math.hypot(weed.x - px, weed.z - pz) < 0.25);
    const over = weed.y - terrainHeight(weed.x, weed.z);
    assert.ok(over > 0.4 && over < 1);
  }
  assert.ok(Math.hypot(weed.x - start[0], weed.z - start[1]) > 20);
  assert.ok(CANYONLANDS.outside(weed.x, weed.z) < 0);
  const car = { x: weed.x + 2, z: weed.z - 2 };
  for (let t = 0; t < 3; t += 1 / 30) update(1 / 30, 0, car);
  const held = [weed.x, weed.z];
  for (let t = 0; t < 10; t += 1 / 30) update(1 / 30, 0, car);
  assert.ok(Math.hypot(weed.x - held[0], weed.z - held[1]) < 0.3);
});
