import { SAVANNA } from '../src/world/savanna.js';
import { buildLand, everyVehicleDrives, stretch } from './farland.js';
import { testsOf } from './openland.js';

const test = testsOf(SAVANNA);

// Every vehicle from the garage on every way of the savanna, with all that stands there.
const { solid } = buildLand(SAVANNA);
const pathOf = id => SAVANNA.ways.find(way => way.id === `savanna-${id}`).path;

test('every vehicle drives round the savanna on cruise', () => {
  const loop = pathOf('loop');
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), solid, 'the loop');
});

test('every vehicle drives its shorter ways, there and back', () => {
  for (const id of ['middle', 'lookout', 'strip']) everyVehicleDrives(pathOf(id), solid, id, { both: true });
});

test('every vehicle drives the hard trail before, between and after its bogs', () => {
  const trail = pathOf('trail');
  const [sand, mud] = SAVANNA.stalls;
  for (const [from, to] of [
    [0, sand.from - 3],
    [sand.to + 2, mud.from - 3],
    [mud.to + 2, trail.length],
  ]) {
    everyVehicleDrives(stretch(trail, from, to), solid, `the trail from ${from.toFixed(0)} m`, { both: true });
  }
});
