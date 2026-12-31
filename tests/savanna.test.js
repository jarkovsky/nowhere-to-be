import assert from 'node:assert/strict';
import { SAVANNA } from '../src/world/savanna.js';
import { terrainHeight, waterDepth } from '../src/world/terrain.js';
import { buildLand, campWorks, checkGround, costsLittle } from './farland.js';
import { testsOf } from './openland.js';

const test = testsOf(SAVANNA);
const built = buildLand(SAVANNA);
const way = SAVANNA.ways.find(one => one.id === 'savanna-loop');
const loop = way.path;

const trail = SAVANNA.ways.find(one => one.id === 'savanna-trail').path;

test('the ways of the savanna are gentle, dry and clear, and its fence holds', () => {
  // The loop goes through the river at its fords, and the hard trail over the rocks: they have tests of their own.
  const samples = loop.samples.filter(p => way.ford(p.x, p.z) === 0);
  const dry = { ...way, path: Object.assign(Object.create(loop), { samples }) };
  const ways = SAVANNA.ways.filter(one => one.path !== trail).map(one => (one === way ? dry : one));
  checkGround({ ...SAVANNA, ways }, built);
});

test('the hard trail is steep, but no steeper than a car can climb, and dry', () => {
  for (const p of trail.samples) {
    const q = trail.at(Math.min(trail.length, p.s + 8));
    const grade = Math.abs(terrainHeight(q.x, q.z) - terrainHeight(p.x, p.z)) / 8;
    assert.ok(grade < 0.26, `steep at ${p.s.toFixed(0)}: ${grade.toFixed(3)}`);
    assert.ok(waterDepth(p.x, p.z) < 0.05, `wet at ${p.s.toFixed(0)}`);
  }
});

test('its fords are shallow and gentle', () => {
  const wet = loop.samples.filter(p => waterDepth(p.x, p.z) > 0.05);
  assert.ok(wet.length * loop.spacing > 25, 'there is water to go through');
  for (const p of loop.samples.filter(({ x, z }) => way.ford(x, z) > 0)) {
    for (const side of [-3.5, 0, 3.5]) {
      const at = loop.offset(p.s, side);
      assert.ok(waterDepth(at.x, at.z) < 0.6, `deep ${side} m to the side at ${p.s.toFixed(0)}`);
    }
    const q = loop.at(p.s + 8);
    const grade = Math.abs(terrainHeight(q.x, q.z) - terrainHeight(p.x, p.z)) / 8;
    assert.ok(grade < 0.15, `steep at ${p.s.toFixed(0)}: ${grade.toFixed(3)}`);
  }
});

test('the savanna costs little to draw', () => {
  costsLittle(SAVANNA, built, 480_000);
});

test('whoever stops at the camp in the savanna has it put up, on cruise as well', () => {
  campWorks(SAVANNA, built);
});
