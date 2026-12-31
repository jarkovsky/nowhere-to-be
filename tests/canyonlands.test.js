import assert from 'node:assert/strict';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { VEHICLES } from '../src/core/journal.js';
import { createCar } from '../src/vehicles/car.js';
import { CANYONLANDS, CANYONLANDS_LIE } from '../src/world/canyonlands.js';
import { createDrivingWorld, surfaceUnder } from '../src/world/drivable.js';
import { ROUND } from '../src/world/landmarks/canyonlands-animals.js';
import { edgeLines } from '../src/world/landmarks/canyonlands-edge.js';
import { wallLine } from '../src/world/landmarks/canyonlands-rock.js';
import { STALL_ZONES } from '../src/world/layout.js';
import { headingOf } from '../src/world/path.js';
import { drivingHeight, terrainHeight } from '../src/world/terrain.js';
import { buildLand, campWorks, checkGround, costsLittle, everyVehicleDrives, stretch } from './farland.js';
import { testsOf } from './openland.js';

const test = testsOf(CANYONLANDS);
const built = buildLand(CANYONLANDS);
const way = id => CANYONLANDS.ways.find(one => one.id === `canyonlands-${id}`).path;
const { middle, floor, rim } = CANYONLANDS_LIE;
/** How high the ground lies above the basin's floor at a place given from the land's middle. */
const lies = (x, z) => terrainHeight(x + middle.x, z + middle.z) - floor;

/** Whether [x, z] is still on the side of a line it began on: the nearest stretch of it tells. */
function inside(line, x, z, side) {
  let best = null;
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
    const [vx, vz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    const d = Math.hypot(ax + vx * t - x, az + vz * t - z);
    const over = (side * (vx * (z - az) - vz * (x - ax))) / Math.hypot(vx, vz);
    // Out from a corner both stretches are as near: the one it lies more to the side of tells.
    if (!best || d < best.d - 1e-6 || (d < best.d + 1e-6 && Math.abs(over) > Math.abs(best.over))) best = { d, over };
  }
  return best.over < 0;
}

test('the ways of the canyonlands are gentle, dry and clear, and its fence holds', () => {
  checkGround(CANYONLANDS, built);
});

test('the coyote goes round clear of the trees and the blocks', () => {
  const near = built.obstacles.filter(o => o.x !== undefined);
  assert.ok(near.length > 200, 'nothing stands in the canyonlands');
  for (let s = 0; s < ROUND.length; s += 1) {
    const { x, z } = ROUND.at(s);
    const gap = Math.min(...near.map(o => Math.hypot(o.x - x, o.z - z) - o.radius));
    assert.ok(gap > 3, `only ${gap.toFixed(1)} m free ${s} m round`);
  }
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
  ['sitters', 'the track by the hoodoos'],
  ['camp', 'the track to the camp'],
])
  test(`every vehicle drives ${name}, both ways`, () => {
    everyVehicleDrives(way(id), built.solid, name, { both: true });
  });

test('nothing drives off the rim or the shelf road, however hard it is driven at the edge', () => {
  const model = createCar();
  // Which side of each line the cars are on: 1 on the left of the way it runs, -1 on the right.
  const sides = [1, -1, 1, 1];
  let tried = 0;
  for (const [k, line] of edgeLines().entries()) {
    const way = wallLine(line);
    const side = sides[k];
    for (let s = 14; s < way.length - 10; s += k < 2 ? 17 : 34) {
      const [x, z, ox, oz] = way.at(s);
      // Straight at it, and from either side along it.
      const slant = ((tried % 3) - 1) * 0.8;
      const [dx, dz] = [
        side * (ox * Math.cos(slant) - oz * Math.sin(slant)),
        side * (oz * Math.cos(slant) + ox * Math.sin(slant)),
      ];
      const back = k < 2 ? 5 : 19;
      const pose = { x: x + middle.x - dx * back, z: z + middle.z - dz * back, heading: headingOf(dx, dz) };
      const name = VEHICLES[tried++ % VEHICLES.length];
      model.customize('orange', [], name);
      const ride = fitRide(
        createRide(pose),
        name,
        model.spec.wheels.map(wheel => ({ ...wheel })),
        { ...model.size },
      );
      const car = ride.state;
      const world = createDrivingWorld(car, { obstacles: built.solid });
      car.y = drivingHeight(car.x, car.z, Infinity);
      stepRide(ride, {}, 1 / 60, world, { held: true });
      for (let step = 0; step < 240; step++) stepRide(ride, { forward: true }, 1 / 60, world);
      const label = `${name} at line ${k}, ${s} m along (${x.toFixed(0)}, ${z.toFixed(0)})`;
      const [cx, cz] = [car.x - middle.x, car.z - middle.z];
      assert.ok(inside(line, cx, cz, side), `${label}: over the edge`);
    }
  }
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
  // The walls are all there twice, near and plain; of either only what is looked at is drawn.
  costsLittle(CANYONLANDS, built, 720_000);
});

test('whoever stops at the camp in the canyonlands has it put up, on cruise as well', () => {
  campWorks(CANYONLANDS, built);
});
