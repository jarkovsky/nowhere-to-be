import assert from 'node:assert/strict';
import { HIGHLANDS } from '../src/world/highlands.js';
import { terrainHeight, waterDepth } from '../src/world/terrain.js';
import { buildLand, campWorks, checkGround, costsLittle, everyVehicleDrives, stretch } from './farland.js';
import { testsOf } from './openland.js';

const test = testsOf(HIGHLANDS);
const built = buildLand(HIGHLANDS);
const way = HIGHLANDS.ways.find(one => one.id === 'highlands-loop');
const loop = way.path;

test('the ways of the highlands are gentle, dry and clear, and its fence holds', () => {
  // The loop goes through the river at its fords, which have a test of their own.
  const samples = loop.samples.filter(p => way.ford(p.x, p.z) === 0);
  const dry = { ...way, path: Object.assign(Object.create(loop), { samples }) };
  checkGround({ ...HIGHLANDS, ways: HIGHLANDS.ways.map(one => (one === way ? dry : one)) }, built);
});

test('its fords are shallow and gentle', () => {
  const wet = loop.samples.filter(p => waterDepth(p.x, p.z) > 0.05);
  assert.ok(wet.length * loop.spacing > 40, 'there is water to go through');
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

test('every vehicle drives round the highlands on cruise', () => {
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), built.solid, 'the loop');
});

test('the highlands cost little to draw', () => {
  costsLittle(HIGHLANDS, built);
});

test('whoever stops at the camp in the highlands has it put up, on cruise as well', () => {
  campWorks(HIGHLANDS, built);
});
