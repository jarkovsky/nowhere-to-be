import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_SWING, createTrailerState, stepTrailer, swingOf } from '../src/core/trailer.js';

const LENGTH = 6.85;

/** Drives a hitch along at `speed` m/s while turning at `turn` rad/s, for `seconds`. */
function drive(trailer, start, { speed, turn, seconds }) {
  const lorry = { ...start };
  let widest = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    lorry.heading += (turn * Math.abs(speed)) / 60;
    lorry.x -= (Math.sin(lorry.heading) * speed) / 60;
    lorry.z -= (Math.cos(lorry.heading) * speed) / 60;
    stepTrailer(trailer, lorry, lorry.heading, LENGTH);
    widest = Math.max(widest, Math.abs(swingOf(trailer, lorry.heading)));
  }
  return { lorry, widest };
}

test('the trailer starts straight behind the lorry and stays there on a straight road', () => {
  const trailer = createTrailerState();
  const { lorry } = drive(trailer, { x: 0, z: 0, heading: 0.4 }, { speed: 7, turn: 0, seconds: 5 });
  assert.ok(Math.abs(swingOf(trailer, lorry.heading)) < 1e-9);
});

test('on a bend it swings out a little, and comes back into line once the road straightens', () => {
  const trailer = createTrailerState();
  let { lorry, widest } = drive(trailer, { x: 0, z: 0, heading: 0 }, { speed: 7, turn: 0.08, seconds: 6 });
  assert.ok(widest > 0.2 && widest < MAX_SWING, `swung out by ${widest.toFixed(2)}`);
  ({ lorry } = drive(trailer, lorry, { speed: 7, turn: 0, seconds: 8 }));
  assert.ok(Math.abs(swingOf(trailer, lorry.heading)) < 0.02);
});

test('turning on the spot it never folds up against the lorry', () => {
  const trailer = createTrailerState();
  const { widest } = drive(trailer, { x: 0, z: 0, heading: 0 }, { speed: 3, turn: 0.4, seconds: 30 });
  assert.ok(widest <= MAX_SWING + 1e-9);
});

test('reversing straight back, it comes into line rather than jack-knifing', () => {
  const trailer = createTrailerState();
  let { lorry } = drive(trailer, { x: 0, z: 0, heading: 0 }, { speed: 6, turn: 0.15, seconds: 3 });
  const before = Math.abs(swingOf(trailer, lorry.heading));
  ({ lorry } = drive(trailer, lorry, { speed: -3, turn: 0, seconds: 6 }));
  assert.ok(Math.abs(swingOf(trailer, lorry.heading)) < before / 4);
});

/**
 * A car that turns about its middle, as the game's does, with its tow ball `back` metres behind
 * that, pulling a trailer: straight for a second, then turning at `turn` rad/s. Returns the angle at
 * the hitch `after` seconds into the turn, where it settles, and how far the trailer's axle slid
 * sideways while it turned.
 */
function pull({ back = 2.38, length = 3, speed = 6, turn = 0.45, after = 0.4 }) {
  const car = { x: 0, z: 0, heading: 0 };
  const trailer = createTrailerState();
  let early = 0;
  let slid = 0;
  let axle = null;
  for (let i = 0; i < 60 * 8; i++) {
    const turning = i >= 60;
    if (turning) car.heading += turn / 60;
    car.x -= (Math.sin(car.heading) * speed) / 60;
    car.z -= (Math.cos(car.heading) * speed) / 60;
    const ball = { x: car.x + Math.sin(car.heading) * back, z: car.z + Math.cos(car.heading) * back };
    stepTrailer(trailer, ball, car.heading, length);
    const at = {
      x: trailer.x + Math.sin(trailer.heading) * length,
      z: trailer.z + Math.cos(trailer.heading) * length,
    };
    if (axle && turning)
      slid += Math.abs((at.x - axle.x) * Math.cos(trailer.heading) - (at.z - axle.z) * Math.sin(trailer.heading));
    axle = at;
    if (i === 60 + Math.round(after * 60)) early = Math.abs(swingOf(trailer, car.heading));
  }
  return { early, settled: Math.abs(swingOf(trailer, car.heading)), slid };
}

test('pulled round a bend, its wheels roll the way they point and never slide sideways', () => {
  const { slid } = pull({});
  assert.ok(slid < 1e-6, `the axle slid ${slid.toFixed(3)} m sideways`);
});

test('as the car turns, its tow ball swings out and the trailer turns with it at once, to where a real one would', () => {
  const { early, settled } = pull({});
  // Where a real one settles: the car's middle on a circle of radius R, its ball further out, and the
  // axle on a smaller circle round the same middle, the drawbar at right angles to the axle's radius.
  const R = 6 / 0.45;
  const ballRadius = Math.hypot(R, 2.38);
  const expected = Math.PI / 2 - Math.acos(3 / ballRadius) + Math.atan(2.38 / R);
  assert.ok(
    Math.abs(settled - expected) < 0.01,
    `settles at ${settled.toFixed(3)} rad, a real one at ${expected.toFixed(3)}`,
  );
  assert.ok(early > settled * 0.5, `0.4 s into the turn it is already at ${((early / settled) * 100).toFixed(0)}%`);
});

test('a jump (a new vehicle or a teleport) puts it straight behind again', () => {
  const trailer = createTrailerState();
  const { lorry } = drive(trailer, { x: 0, z: 0, heading: 0 }, { speed: 6, turn: 0.2, seconds: 3 });
  stepTrailer(trailer, { x: lorry.x + 40, z: lorry.z }, lorry.heading, LENGTH);
  assert.equal(swingOf(trailer, lorry.heading), 0);
});

test('a trailer whose side would go into a wall swings clear of it, as far as it can swing, and never holds the lorry back', async () => {
  const { createObstacleIndex } = await import('../src/core/collision.js');
  const { swingClear } = await import('../src/core/trailer.js');
  // The lorry facing -Z at the origin, its trailer straight out behind along +Z, and a wall along
  // the trailer's left (-X) side, 0.9 m from its middle where the trailer is 1.25 m wide each side.
  const wall = createObstacleIndex([{ x: -1.4, z: 6, halfX: 0.5, halfZ: 5, rotation: 0, radius: 0 }]);
  const trailer = { x: 0, z: 0, heading: 0, ready: true };
  swingClear(trailer, 0, wall);
  assert.ok(trailer.heading > 0.05, `swung ${trailer.heading.toFixed(2)}, towards the wall or not at all`);
  for (const along of [2.6, 4.25, 5.9, 7.55]) {
    const x = Math.sin(trailer.heading) * along;
    assert.ok(x - 1.25 > -0.9 - 0.05, `its side ${along} m back is still in the wall`);
  }
  // Pressed hard into it, it goes no further than it can swing.
  const tight = createObstacleIndex([{ x: -0.2, z: 6, halfX: 0.5, halfZ: 5, rotation: 0, radius: 0 }]);
  const pressed = { x: 0, z: 0, heading: 0, ready: true };
  swingClear(pressed, 0, tight);
  assert.ok(swingOf(pressed, 0) > 0.3 && swingOf(pressed, 0) <= MAX_SWING + 1e-9, `swung ${swingOf(pressed, 0)}`);
  // Its hitch stays where the lorry has it.
  assert.equal(pressed.x, 0);
  assert.equal(pressed.z, 0);
});

/**
 * The off-roader on level ground among `solids`, pulling a farm trailer hung from it as the game
 * hangs it, held back by it as the game's step is: `drive(input, seconds)` drives it, `depth()` is
 * how far the trailer is in anything solid, and `axle()` where its wheels are.
 */
async function towing(solids, height = () => 0) {
  const { createObstacleIndex } = await import('../src/core/collision.js');
  const { createRide, fitRide, stepRide } = await import('../src/core/ride.js');
  const { depthIn, holdsBack, swingClear } = await import('../src/core/trailer.js');
  const obstacles = createObstacleIndex(solids);
  const world = {
    obstacles,
    dynamic: [],
    surface: () => 'road',
    slope: () => 0,
    isDriveable: () => true,
    waterDepth: () => 0,
    height,
  };
  const ride = createRide({ x: 0, z: 0, heading: 0 });
  // The off-roader's wheels and size, so it bumps into things as it does in the game.
  const wheels = [-1.08, 1.08].flatMap(x => [-1.2, 1.24].map(z => ({ x, z, radius: 0.59 })));
  fitRide(ride, 'offroader', wheels, { front: 2.2, back: 2.2, half: 1.05 });
  const car = ride.state;
  const spec = { back: 2.4, length: 2.95, sides: { along: [1.75, 2.85, 3.85], radius: 1.05 } };
  const trailer = createTrailerState();
  const options = () => ({ ...spec, obstacles, level: car.y, climb: car.handling.climb, sample: height });
  const hang = () => {
    const hitch = { x: car.x + Math.sin(car.heading) * spec.back, z: car.z + Math.cos(car.heading) * spec.back };
    stepTrailer(trailer, hitch, car.heading, spec.length);
    swingClear(trailer, car.heading, obstacles, car.y, car.handling.climb, spec.sides);
  };
  const holds = (from, to) => holdsBack(trailer, from, to, options());
  hang();
  let widest = 0;
  return {
    car,
    drive(input, seconds) {
      for (let t = 0; t < seconds; t += 1 / 60) {
        stepRide(ride, input, 1 / 60, world, { holds });
        hang();
        widest = Math.max(widest, depthIn(trailer, obstacles, car.y, car.handling.climb, spec.sides));
      }
      return car;
    },
    deepest: () => widest,
    axle: () => trailer.z + Math.cos(trailer.heading) * spec.length,
  };
}

test('wherever along the lorry trailer a trunk stands, the side as drawn swings clear of it', async () => {
  const { createObstacleIndex } = await import('../src/core/collision.js');
  const { swingClear } = await import('../src/core/trailer.js');
  // Its boards are 1.27 m out from its middle, and it hangs from the hitch at 0, 0.
  const [half, trunk] = [1.27, 0.3];
  for (let back = 2.6; back <= 7.5; back += 0.1) {
    const trailer = { ...createTrailerState(), ready: true };
    const obstacles = createObstacleIndex([{ x: half + trunk - 0.4, z: back, radius: trunk }]);
    swingClear(trailer, 0, obstacles);
    // How far out from the trailer's middle line the trunk stands now, square to it.
    const out = (half + trunk - 0.4) * Math.cos(trailer.heading) - back * Math.sin(trailer.heading);
    const sunk = half + trunk - out;
    assert.ok(sunk < 0.12, `a trunk ${back.toFixed(1)} m back is ${sunk.toFixed(2)} m into the side`);
  }
});

test('backing a trailer into a wall stops the car with the trailer no more than a few centimetres in, and it pulls away forwards', async () => {
  // A wall across the way behind, 1.7 m beyond the back of the trailer.
  const rig = await towing([{ x: 0, z: 9.5, halfX: 6, halfZ: 0.5, rotation: 0, radius: 0 }]);
  const car = rig.drive({ backward: true }, 6);
  assert.ok(rig.deepest() < 0.05, `the trailer went ${rig.deepest().toFixed(2)} m into the wall`);
  assert.ok(Math.abs(car.speed) < 0.05, `still going ${car.speed.toFixed(2)} m/s`);
  assert.ok(car.z > 1.2, `it backed only ${car.z.toFixed(2)} m`);
  // Held there, steering one way and the other while it backs, it goes no further in.
  rig.drive({ backward: true, steer: 1 }, 2);
  rig.drive({ backward: true, steer: -1 }, 2);
  assert.ok(rig.deepest() < 0.05, `the trailer went ${rig.deepest().toFixed(2)} m into the wall`);
  // Forwards it is always free.
  const held = car.z;
  rig.drive({ forward: true }, 3);
  assert.ok(held - car.z > 3, `it pulled away only ${(held - car.z).toFixed(2)} m`);
});

test('backing along a wall beside the trailer is not held up, nor is driving on forwards into a bend by it', async () => {
  const rig = await towing([{ x: -2.2, z: 15, halfX: 0.5, halfZ: 15, rotation: 0, radius: 0 }]);
  const car = rig.drive({ backward: true }, 4);
  assert.ok(car.z > 5, `it backed only ${car.z.toFixed(2)} m`);
  const back = car.z;
  rig.drive({ forward: true, steer: 1 }, 3);
  assert.ok(Math.hypot(car.x, car.z - back) > 4, 'it drove on forwards');
});

test('a trailer is not backed out over a drop: the car is held with its wheels still on the edge', async () => {
  // A quay edge across the way behind, the ground four metres lower beyond it.
  const rig = await towing([], (x, z) => (z < 8 ? 0 : -4));
  rig.drive({ backward: true }, 6);
  assert.ok(rig.axle() < 8.2, `its wheels went out to ${rig.axle().toFixed(2)} m, past the edge at 8 m`);
  assert.ok(rig.axle() > 6.5, `it was held ${(8 - rig.axle()).toFixed(2)} m short of the edge`);
});

test('a car with something just ahead of it is never caught between that and its trailer: it backs out, trailer and all', async () => {
  // A wall just ahead of the car's nose, and another just behind the back of the trailer.
  const rig = await towing([
    { x: 0, z: -2.7, halfX: 6, halfZ: 0.5, rotation: 0, radius: 0 },
    { x: 0, z: 8, halfX: 6, halfZ: 0.5, rotation: 0, radius: 0 },
  ]);
  rig.drive({ forward: true }, 2);
  const car = rig.drive({ backward: true }, 3);
  assert.ok(car.z > 0.5, `it backed only ${car.z.toFixed(2)} m`);
});
