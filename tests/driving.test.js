import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR, createCarState, placeCar } from '../src/core/driving.js';
import { drive, flatWorld } from './helpers.js';

const START = { x: 0, z: 0, heading: 0 };

test('accelerates towards top speed and coasts to a stop when released, further than it takes to brake', () => {
  const car = drive(createCarState(START), { forward: true }, 7);
  assert.ok(car.speed > CAR.topSpeed * 0.9 && car.speed <= CAR.topSpeed + 0.01, `speed ${car.speed}`);
  assert.ok(car.z < -30, 'heading 0 drives towards -Z');
  const braked = drive({ ...car }, { brake: true }, 4);
  assert.equal(braked.speed, 0);
  const from = car.z;
  drive(car, {}, 30);
  assert.equal(car.speed, 0);
  assert.ok(
    from - car.z > 3 * (from - braked.z),
    `coasted ${(from - car.z).toFixed(0)} m, braked in ${(from - braked.z).toFixed(0)} m`,
  );
});

test('left and right steer in opposite directions; reverse goes backwards', () => {
  const left = drive(createCarState(START), { forward: true, left: true }, 1);
  const right = drive(createCarState(START), { forward: true, right: true }, 1);
  assert.ok(left.heading > 0 && right.heading < 0);
  const reversing = drive(createCarState(START), { backward: true }, 2);
  assert.ok(reversing.speed < 0 && reversing.z > 0);
  assert.ok(reversing.speed >= -CAR.reverseSpeed - 0.01);
});

test('turning is tighter at low speed than at high speed', () => {
  const slow = drive(createCarState(START), { cruise: true }, 3);
  const fast = drive(createCarState(START), { forward: true }, 3);
  const slowYaw = drive({ ...slow }, { cruise: true, left: true }, 0.5).heading - slow.heading;
  const fastYaw = drive({ ...fast }, { forward: true, left: true }, 0.5).heading - fast.heading;
  // Radius of the turn = speed / yaw rate.
  assert.ok(slow.speed / slowYaw < fast.speed / fastYaw);
});

test('cruise control holds the speed it is given, and 5.2 m/s when it is not given one', () => {
  for (const speed of [6, 9, 12]) {
    const car = drive(createCarState(START), { cruise: true, cruiseSpeed: speed }, 8);
    assert.ok(Math.abs(car.speed - speed) < 0.3, `${speed} m/s: speed ${car.speed}`);
  }
  assert.equal(CAR.cruiseSpeed, 5.2);
  const plain = drive(createCarState(START), { cruise: true }, 8);
  assert.ok(Math.abs(plain.speed - 5.2) < 0.3, `speed ${plain.speed}`);
});

test('cruise control holds a steady speed and the brake overrides it', () => {
  const car = drive(createCarState(START), { cruise: true }, 4);
  assert.ok(Math.abs(car.speed - CAR.cruiseSpeed) < 0.3, `speed ${car.speed}`);
  drive(car, { cruise: true, brake: true }, 1.5);
  assert.equal(car.speed, 0);
});

/** How far a car on cruise turns in a second of full left lock on `surface`, and how fast it gets up to speed there. */
function bend(surface) {
  const world = flatWorld({ surface });
  const car = drive(createCarState(START), { cruise: true }, 6, world);
  const heading = car.heading;
  drive(car, { cruise: true, left: true }, 1, world);
  return car.heading - heading;
}

test("leaves on the trail and snow on the summit's track let the car slide but keep their pace; grass slows it", () => {
  const road = drive(createCarState(START), { forward: true }, 12);
  const gravel = drive(createCarState(START), { forward: true }, 12, flatWorld({ surface: 'gravel' }));
  const track = drive(createCarState(START), { forward: true }, 12, flatWorld({ surface: 'track' }));
  const snow = drive(createCarState(START), { forward: true }, 12, flatWorld({ surface: 'snow' }));
  const leaves = drive(createCarState(START), { forward: true }, 12, flatWorld({ surface: 'leaves' }));
  const grass = drive(createCarState(START), { forward: true }, 12, flatWorld({ surface: 'grass' }));
  assert.ok(Math.abs(snow.speed - track.speed) < 0.3 && Math.abs(leaves.speed - gravel.speed) < 0.3);
  assert.ok(grass.speed < track.speed - 1 && track.speed <= gravel.speed && gravel.speed <= road.speed);
  // It gets going more slowly on snow, its wheels spinning, and a bend at cruise runs wide.
  const quick = surface => drive(createCarState(START), { forward: true }, 2, flatWorld({ surface })).speed;
  assert.ok(quick('snow') < quick('road') * 0.8, `${quick('snow').toFixed(1)} against ${quick('road').toFixed(1)} m/s`);
  assert.ok(bend('snow') < bend('road') * 0.9, `turned ${bend('snow').toFixed(2)} against ${bend('road').toFixed(2)}`);
  assert.ok(bend('leaves') < bend('road'));
});

test("on the winter's deep snow cruise control still holds its speed, and the car grips better than on icy snow", () => {
  const drift = drive(createCarState(START), { cruise: true }, 8, flatWorld({ surface: 'drift' }));
  assert.ok(Math.abs(drift.speed - CAR.cruiseSpeed) < 0.3, `speed ${drift.speed}`);
  assert.ok(bend('drift') > bend('snow') * 1.1, 'it turns more sharply than on icy snow');
});

test('hills slow the car going up and a parked car stays put', () => {
  const flat = drive(createCarState(START), { forward: true }, 1.5);
  const uphill = drive(createCarState(START), { forward: true }, 1.5, flatWorld({ slope: 0.3 }));
  assert.ok(uphill.speed < flat.speed);
  const parked = drive(createCarState(START), {}, 3, flatWorld({ slope: 0.3 }));
  assert.equal(parked.distance, 0);
});

test('obstacles cannot be driven through, and glancing contact slides past', () => {
  const tree = { x: 0, z: -20, radius: 0.5 };
  const headOn = drive(createCarState(START), { forward: true }, 4, flatWorld({ obstacles: [tree] }));
  assert.ok(headOn.z > tree.z, 'stopped in front of the tree');
  assert.ok(Math.abs(headOn.speed) < 1.5);

  const wall = { ax: 1.6, az: 0, bx: 1.6, bz: -100, radius: 0.2 };
  const sliding = drive(
    { ...createCarState(START), heading: -0.15 },
    { forward: true },
    4,
    flatWorld({ obstacles: [wall] }),
  );
  assert.ok(sliding.x < wall.ax - 1, 'stays on its side of the wall');
  assert.ok(sliding.z < -25, 'keeps moving along it');
});

test('a car caught on two walls in the same place is pushed out of them once, not twice', () => {
  const wall = { ax: -20, az: -1, bx: 20, bz: -1, radius: 0.3 };
  const once = drive(createCarState(START), {}, 0.1, flatWorld({ obstacles: [wall] }));
  const twice = drive(createCarState(START), {}, 0.1, flatWorld({ obstacles: [wall, { ...wall }] }));
  assert.ok(Math.abs(once.z - twice.z) < 1e-6, `${once.z} and ${twice.z}`);
});

test('a step with no time in it leaves the car as it was', async () => {
  const { stepDriving } = await import('../src/core/driving.js');
  for (const dt of [0, -0.01, NaN]) {
    const car = stepDriving(createCarState(START), { brake: true }, dt, flatWorld());
    assert.deepEqual([car.x, car.z, car.heading, car.speed], [0, 0, 0, 0]);
  }
});

test('water and the valley edge stop the car without trapping it', () => {
  const isDriveable = (x, z) => z > -10;
  const car = drive(createCarState(START), { forward: true }, 4, flatWorld({ isDriveable }));
  assert.ok(car.z > -10 + 1.5 && car.z < -6, `the bonnet stops at the edge (z ${car.z})`);
  drive(car, { backward: true }, 2, flatWorld({ isDriveable }));
  assert.ok(car.z > -2, 'reversing away works');
});

test('placing the car resets motion but keeps the trip distance', () => {
  const car = drive(createCarState(START), { forward: true }, 2);
  const distance = car.distance;
  placeCar(car, { x: 5, z: 6, heading: 1 });
  assert.deepEqual([car.x, car.z, car.heading, car.speed, car.vx, car.vz], [5, 6, 1, 0, 0, 0]);
  assert.equal(car.distance, distance);
});

test('tilt steers proportionally and the arrow keys override it', () => {
  const half = drive(createCarState(START), { forward: true, steer: 0.5 }, 1);
  const full = drive(createCarState(START), { forward: true, steer: 1 }, 1);
  const overridden = drive(createCarState(START), { forward: true, steer: 1, right: true }, 1);
  assert.ok(half.heading > 0 && full.heading > half.heading);
  assert.ok(overridden.heading < 0);
  const ignored = drive(createCarState(START), { steer: NaN }, 0.1);
  assert.equal(ignored.steering, 0);
});

test("each vehicle bumps into a wall where its own nose meets it, and a narrow one fits where a wide one doesn't", async () => {
  const { bodyOf } = await import('../src/core/driving.js');
  const wall = { x: 0, z: -10.5, halfX: 20, halfZ: 0.5, rotation: 0, radius: 0 };
  for (const size of [
    { front: 2.13, back: 2.23, half: 1.3 },
    { front: 2.73, back: 3.39, half: 1.59 },
    { front: 2.02, back: 2.05, half: 1 },
  ]) {
    const car = createCarState({ x: 0, z: 0, heading: 0 });
    car.body = bodyOf(size);
    drive(car, { forward: true }, 5, flatWorld({ obstacles: [wall] }));
    const nose = car.z - size.front;
    assert.ok(nose > -10.1 && nose < -9.9 + 0.15, `nose ${size.front} m ahead stopped at ${nose.toFixed(2)}`);
  }
  // Two posts 2.1 m apart: the roadster gets through, the offroader doesn't.
  const posts = [
    { x: -1.55, z: -8, radius: 0.5 },
    { x: 1.55, z: -8, radius: 0.5 },
  ];
  const through = size => {
    const car = createCarState({ x: 0, z: 0, heading: 0 });
    car.body = bodyOf(size);
    drive(car, { forward: true }, 4, flatWorld({ obstacles: posts }));
    return car.z < -12;
  };
  assert.equal(through({ front: 2.02, back: 2.05, half: 1 }), true);
  assert.equal(through({ front: 2.13, back: 2.23, half: 1.3 }), false);
});
