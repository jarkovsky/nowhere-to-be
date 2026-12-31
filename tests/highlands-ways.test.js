// Every vehicle driven along the ways of the highlands on cruise (what else is asked of them is in highlands.test.js).
import { HIGHLANDS } from '../src/world/highlands.js';
import { buildLand, everyVehicleDrives, stretch } from './farland.js';
import { testsOf } from './openland.js';

const test = testsOf(HIGHLANDS);

const built = buildLand(HIGHLANDS);
const [road, loop, ridge, fall, cave, shore] = HIGHLANDS.ways.map(way => way.path);

test('every vehicle drives round the highlands on cruise', () => {
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), built.solid, 'the loop');
});

test('every vehicle comes over the shoulder and goes back up to it', () => {
  everyVehicleDrives(stretch(road, HIGHLANDS.entry - 60), built.solid, 'the road', { both: true });
});

test('every vehicle drives round behind the fall, and along the shore of the lagoon', () => {
  everyVehicleDrives(fall, built.solid, 'behind the fall', { both: true });
  everyVehicleDrives(shore, built.solid, 'the shore', { both: true });
});

test('every vehicle drives in under the ice and out of it', () => {
  everyVehicleDrives(cave, built.solid, 'the cave', { both: true });
});

test('every vehicle drives the hard trail up to what holds it up, and on from there', () => {
  const zones = (HIGHLANDS.stalls ?? []).toSorted((a, b) => a.from - b.from);
  let from = 0;
  for (const zone of [...zones, { id: 'its end', from: ridge.length + 3, to: 0 }]) {
    everyVehicleDrives(stretch(ridge, from, zone.from - 3), built.solid, `the hard trail up to ${zone.id}`);
    from = zone.to + 7;
  }
});
