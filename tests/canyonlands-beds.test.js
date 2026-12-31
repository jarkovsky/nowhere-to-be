// The canyonlands' beds of rock lie at the same heights in what is built in code and in what is modelled.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CANYONLANDS } from '../src/world/canyonlands.js';
import { BEDS, DUST, LEDGE, LINES, SLICKROCK, VARNISH, WALL, bedAt } from '../src/world/landmarks/canyonlands-beds.js';
import { testsOf } from './openland.js';

const test = testsOf(CANYONLANDS);

const kit = fs.readFileSync(new URL('../models/kit/canyonlands/__init__.py', import.meta.url), 'utf8');

test('the models and the code have one table of beds', () => {
  const table = kit.slice(kit.indexOf('BEDS = ['), kit.indexOf('LINES ='));
  const beds = [...table.matchAll(/\(([\d.]+), '(#[0-9a-f]{6})', (True|False)\)/g)].map(([, top, color, groove]) => [
    Number(top),
    color,
    groove === 'True',
  ]);
  assert.deepEqual(beds, BEDS);
  const lines = kit
    .match(/^LINES = \(([^)]*)\)/m)[1]
    .split(',')
    .map(Number);
  assert.deepEqual(lines, LINES);
  assert.equal(kit.match(/^VARNISH = '(#\w+)'/m)[1], VARNISH);
  assert.equal(kit.match(/^DUST = '(#\w+)'/m)[1], DUST);
});

test('the beds go up in order, and the parts of a wall begin and end where one does', () => {
  const tops = BEDS.map(([top]) => top);
  assert.deepEqual(
    tops,
    [...tops].sort((a, b) => a - b),
  );
  for (const height of [...LEDGE, ...WALL, ...SLICKROCK]) assert.ok(tops.includes(height), `no bed ends at ${height}`);
  assert.equal(bedAt(-5), 0);
  assert.equal(BEDS[bedAt(10)][1], '#e8cfa8', 'the white ledge');
  assert.equal(bedAt(2000), BEDS.length - 1);
});
