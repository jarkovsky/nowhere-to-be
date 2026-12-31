import test from 'node:test';
import assert from 'node:assert/strict';
import { CANYONLANDS, CANYONLANDS_LIE } from '../src/world/canyonlands.js';
import { surfaceUnder } from '../src/world/drivable.js';
import { STALL_ZONES } from '../src/world/layout.js';
import { terrainHeight } from '../src/world/terrain.js';
import { buildLand, campWorks, checkGround, costsLittle, everyVehicleDrives, stretch } from './farland.js';

const built = buildLand(CANYONLANDS);
const way = id => CANYONLANDS.ways.find(one => one.id === `canyonlands-${id}`).path;
const { middle, floor, rim } = CANYONLANDS_LIE;
/** How high the ground lies above the basin's floor at a place given from the land's middle. */
const lies = (x, z) => terrainHeight(x + middle.x, z + middle.z) - floor;

test('the ways of the canyonlands are gentle, dry and clear, and its fence holds', () => {
  checkGround(CANYONLANDS, built);
});

test('the road comes out on the rim, with the basin open before it far below', () => {
  const end = CANYONLANDS.road.at(CANYONLANDS.road.length - 4);
  assert.ok(Math.abs(terrainHeight(end.x, end.z) - floor - rim) < 1);
  // From the driver's eyes at the bend, nothing of the ground stands between the car and the loop, near or far.
  const [ex, ez] = [-28, -286];
  const eye = lies(ex, ez) + 3;
  for (const [x, z] of [
    [-180, 205],
    [-120, -120],
    [-30, -75],
    [160, 208],
    [110, -152],
    [210, 160],
  ]) {
    const [low, away] = [lies(x, z), Math.hypot(x - ex, z - ez)];
    assert.ok(Math.abs(low) < 6);
    for (let t = 4 / away; t < 1; t += 2 / away) {
      const height = lies(ex + (x - ex) * t, ez + (z - ez) * t);
      assert.ok(height < eye + (low + 1.5 - eye) * t, `hidden ${(t * 100).toFixed(0)} % of the way to ${x}, ${z}`);
    }
  }
});

test('every vehicle drives round the canyonlands on cruise', () => {
  const loop = way('loop');
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), built.solid, 'the loop');
});

for (const [id, name] of [
  ['shelf', 'the shelf road'],
  ['wash', 'the wash'],
  ['foot', 'the foot of the wash'],
  ['slot', 'the slot'],
  ['lookout', 'the way up to the arch'],
  ['hoodoos', 'the track by the hoodoos'],
  ['camp', 'the track to the camp'],
])
  test(`every vehicle drives ${name}, both ways`, () => {
    everyVehicleDrives(way(id), built.solid, name, { both: true });
  });

test('the slickrock trail is driven up to its pocket of sand and away from it, and there is something to winch to at both ends', () => {
  const zone = STALL_ZONES.find(({ id }) => id === 'canyonlands-sand');
  const trail = way('slickrock');
  const on = trail.at((zone.from + zone.to) / 2);
  assert.equal(surfaceUnder(on.x, on.z), 'bog');
  everyVehicleDrives(stretch(trail, 0, zone.from - 3), built.solid, 'the slickrock up to the sand', { both: true });
  everyVehicleDrives(stretch(trail, zone.to + 7), built.solid, 'the slickrock on from the sand', { both: true });
  assert.equal(CANYONLANDS.anchors.length, 2);
});

test('the canyonlands cost little to draw', () => {
  costsLittle(CANYONLANDS, built);
});

test('whoever stops at the camp in the canyonlands has it put up, on cruise as well', () => {
  campWorks(CANYONLANDS, built);
});
