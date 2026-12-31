import assert from 'node:assert/strict';
import { CANYONLANDS, CANYONLANDS_LIE } from '../src/world/canyonlands.js';
import { terrainHeight } from '../src/world/terrain.js';
import { buildLand, campWorks, checkGround, costsLittle, everyVehicleDrives, stretch } from './farland.js';
import { testsOf } from './openland.js';

const test = testsOf(CANYONLANDS);
const built = buildLand(CANYONLANDS);
const way = id => CANYONLANDS.ways.find(one => one.id === `canyonlands-${id}`).path;

test('the ways of the canyonlands are gentle, dry and clear, and its fence holds', () => {
  checkGround(CANYONLANDS, built);
});

test('the road comes out on the rim, with the basin open before it far below', () => {
  const end = CANYONLANDS.road.at(CANYONLANDS.road.length - 4);
  const { rim, floor } = CANYONLANDS_LIE;
  assert.ok(Math.abs(terrainHeight(end.x, end.z) - rim) < 3);
  // From the driver's eyes over the edge to the far side of the loop, nothing of the ground stands in the way.
  const eye = terrainHeight(end.x, end.z) + 3;
  for (const x of [-800, -600, -400]) {
    const z = 2800;
    assert.ok(Math.abs(terrainHeight(x, z) - floor) < 8);
    for (let t = 0.05; t < 1; t += 0.01) {
      const [px, pz] = [end.x + (x - end.x) * t, end.z + (z - end.z) * t];
      const line = eye + (floor + 14 - eye) * t;
      assert.ok(terrainHeight(px, pz) < line, `hidden ${(t * 100).toFixed(0)} % of the way to ${x}`);
    }
  }
});

test('every vehicle drives round the canyonlands on cruise', () => {
  const loop = way('loop');
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), built.solid, 'the loop');
});

test('every vehicle drives down the shelf road and up it again', () => {
  everyVehicleDrives(way('shelf'), built.solid, 'the shelf road', { both: true });
});

test('the canyonlands cost little to draw', () => {
  costsLittle(CANYONLANDS, built);
});

test('whoever stops at the camp in the canyonlands has it put up, on cruise as well', () => {
  campWorks(CANYONLANDS, built);
});
