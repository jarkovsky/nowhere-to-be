// How the car meets what it runs into, takes rough ground and is filmed doing it: the proving
// ground's cases (drivecases.js), held to what a player would notice. The limits are a little over
// what was measured when each was put right, and well under what it was before.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyOf } from '../src/core/driving.js';
import { footprintFor, footprintOf, touching } from '../src/core/footprint.js';
import { VEHICLES } from '../src/core/journal.js';
import { stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { CASES } from './drivecases.js';
import { STEP, drive, labWorld, wall } from './drivelab.js';

/** The longest, the widest, the narrowest and two between. */
const FLEET = ['offroader', 'flatbed', 'fireengine', 'miata', 'tractor'];
const WALLS = ['along a wall', 'into a wall aslant', 'into a wall', 'into a wall fast', 'fence'];
const ROUND = ['tree', 'tree at the corner', 'narrow gap', 'gap', 'parked vehicle', 'moving vehicle'];
const GROUND = ['kerb', 'kerb aslant', 'small boulder', 'ford', 'across a slope'];

test('a wall, a fence or a rail is met by the body as it is drawn, in every vehicle', () => {
  // A car slid along a wall, or stopped by one at an angle, stood up to 0.25 m into it: its
  // corners were round to bump with however square they were drawn, and no car was wider than 2.3 m.
  for (const name of VEHICLES) {
    for (const title of WALLS) {
      const { sink } = CASES[title](name).worst;
      assert.ok(sink <= 0.05, `${name}, ${title}: ${sink.toFixed(3)} m into it`);
    }
  }
});

test('glancing off anything, a car is turned along it steadily, and nothing throws it back', () => {
  // It was turned a fifth of the way along in a single step, up to 0.18 radians, and bounced off
  // what it hit with a tenth of its speed.
  for (const name of FLEET) {
    for (const title of [...WALLS, ...ROUND]) {
      const { turn, back, pitchStep, rollStep } = CASES[title](name).worst;
      assert.ok(turn <= 0.045, `${name}, ${title}: turned ${turn.toFixed(3)} radians in a step`);
      assert.ok(back <= 0.05, `${name}, ${title}: thrown back at ${back.toFixed(2)} m/s`);
      assert.ok(pitchStep <= 0.01 && rollStep <= 0.01, `${name}, ${title}: its body jerks`);
    }
  }
});

test('what a car runs into rocks it on its springs, a little', () => {
  // Stopped by a wall its nose dips as under hard braking, and knocked aside it leans away; before,
  // it stopped as stiff as a board.
  for (const name of FLEET) {
    const square = CASES['into a wall'](name).worst;
    assert.ok(square.pitch > 0.022 && square.pitch < 0.08, `${name}: its nose dips ${square.pitch.toFixed(3)}`);
    assert.ok(square.roll < 0.01, `${name}: it leans ${square.roll.toFixed(3)} stopped square`);
    const aslant = CASES['into a wall aslant'](name).worst;
    assert.ok(aslant.roll > 0.028 && aslant.roll < 0.12, `${name}: it leans ${aslant.roll.toFixed(3)}`);
  }
});

test('a trunk or a post met with a corner is slid round, and the car goes on its way', () => {
  for (const name of FLEET) {
    for (const title of ['tree at the corner', 'gap']) {
      const lab = CASES[title](name);
      assert.ok(lab.state.z < -22, `${name}, ${title}: held at ${lab.state.z.toFixed(1)} m`);
      assert.ok(lab.state.speed > 4, `${name}, ${title}: left going ${lab.state.speed.toFixed(1)} m/s`);
      // Its corner brushes through the edge of the trunk on the way, no deeper than it ever did.
      assert.ok(lab.worst.sink <= 0.36, `${name}, ${title}: ${lab.worst.sink.toFixed(3)} m into it`);
    }
    // Met square on its middle, it is stopped where its nose is drawn.
    const stopped = CASES.tree(name);
    assert.ok(Math.abs(stopped.state.speed) < 0.2 && stopped.worst.sink <= 0.02, `${name}: ${stopped.worst.sink} m in`);
  }
});

test('over kerbs, stones and banks the tyres stay on the ground and the body moves smoothly', () => {
  for (const name of FLEET) {
    for (const title of GROUND) {
      const { float, dig, pitchStep, rollStep } = CASES[title](name).worst;
      assert.ok(dig <= 0.022, `${name}, ${title}: a tyre ${dig.toFixed(3)} m in the ground`);
      assert.ok(float <= 0.11, `${name}, ${title}: a tyre ${float.toFixed(3)} m off the ground`);
      assert.ok(pitchStep <= 0.02 && rollStep <= 0.02, `${name}, ${title}: its body jerks`);
    }
  }
});

test('the camera stays over the ground with the car in sight, and does not lurch when the car is stopped', () => {
  // The camera stands closer to a slow car than to a fast one, and took the speed as it was that
  // instant: a car stopped dead by a wall brought it in by up to half a metre in one step.
  for (const name of ['offroader', 'flatbed']) {
    for (const title of Object.keys(CASES)) {
      if (title === 'trailer') continue;
      const { cameraLow, hidden, cameraJump } = CASES[title](name).worst;
      assert.ok(cameraLow > 1, `${name}, ${title}: the camera ${cameraLow.toFixed(2)} m over the ground`);
      assert.equal(hidden, 0, `${name}, ${title}: the car out of sight`);
      if (WALLS.includes(title) || ROUND.includes(title)) {
        assert.ok(cameraJump <= 0.06, `${name}, ${title}: the camera jumps ${cameraJump.toFixed(3)} m in a step`);
      }
    }
  }
});

test('driving along a wall and on past its end, the camera follows on behind and does not swoop in', () => {
  // Beside the wall it was looked at along it; a car's length past its end the wall stood in the way
  // of a camera that keeps two metres off, which came in from 15 m to 3 m in a quarter of a second.
  for (const [title, heading, x, thick] of [
    ['along it', 0, 0, 0.5],
    ['aslant', 0.3, 2, 0.5],
    ['along a barn', 0, 0, 9],
    ['aslant to a barn', 0.3, 2, 9],
  ]) {
    // A small screen's camera stands as high as the roof.
    for (const compact of [false, true]) {
      const long = wall(-1.1 - thick / 2, -20, 0, 30, thick, 8.3);
      const lab = drive('offroader', labWorld({ obstacles: [long] }), { x, z: 0, heading, compact });
      let nearest = Infinity;
      lab.run(11, { forward: true }, ({ x: carX, z: carZ }) => {
        nearest = Math.min(nearest, Math.hypot(lab.camera.position.x - carX, lab.camera.position.z - carZ));
      });
      const which = `${title}${compact ? ', small screen' : ''}`;
      assert.ok(lab.state.z < -60, `${which}: past the end of it, at ${lab.state.z.toFixed(1)} m`);
      assert.ok(nearest > 12, `${which}: the camera came in to ${nearest.toFixed(1)} m`);
      assert.ok(lab.worst.cameraJump <= 0.1, `${which}: it jumps ${lab.worst.cameraJump.toFixed(3)} m in a step`);
      assert.equal(lab.worst.hidden, 0, `${which}: the car out of sight`);
    }
  }
});

test('round the corner of a house, and stopped dead just past one, the camera comes in smoothly', () => {
  // It came in as fast as the line to the car met the house: up to 0.8 m in a step, 1.2 m behind a lorry.
  const house = { x: -7, z: -14, halfX: 4, halfZ: 5, rotation: 0, radius: 0, tall: 6 };
  for (const name of ['offroader', 'flatbed']) {
    for (const [title, input] of [
      ['cruising', { cruise: true }],
      ['flat out', { forward: true }],
      ['backing', { backward: true }],
    ]) {
      for (const lock of [0.4, 0.7, 1]) {
        for (const x of [0, 3]) {
          const back = title === 'backing';
          const lab = drive(name, labWorld({ obstacles: [house] }), { x, z: back ? -30 : 4, heading: 0 });
          lab.run(1.6, input);
          lab.run(9, { ...input, steer: lock });
          const which = `${name}, ${title}, ${lock} of the way over, from ${x}`;
          assert.ok(lab.worst.cameraJump <= 0.23, `${which}: it jumps ${lab.worst.cameraJump.toFixed(3)} m in a step`);
          assert.equal(lab.worst.hidden, 0, `${which}: the car out of sight`);
        }
      }
    }
    // A wall across the way a little past the end of a barn, which stops the car dead.
    const barn = wall(-5.6, -20, 0, 30, 9, 8.3);
    const lab = drive(name, labWorld({ obstacles: [barn, wall(0, -52, Math.PI / 2, 40)] }), { x: 0, z: 0, heading: 0 });
    lab.run(9, { forward: true });
    assert.ok(lab.worst.cameraJump <= 0.1, `${name}, stopped: it jumps ${lab.worst.cameraJump.toFixed(3)} m in a step`);
  }
});

test('a vehicle bumps into things with the shape it is drawn with', () => {
  const car = createCar({ mud: false, headlight: false });
  for (const name of VEHICLES) {
    car.customize('orange', [], name);
    const footprint = footprintOf(car.size, car.plan);
    assert.equal(footprint.front, car.size.front);
    assert.equal(footprint.back, car.size.back);
    // As wide as its body, not as its mirrors; no narrower than 1.8 m or wider than 2.6 m.
    assert.ok(
      footprint.half <= Math.max(car.size.half, 0.9) + 1e-9 && footprint.half >= 0.9,
      `${name}: ${footprint.half}`,
    );
    assert.ok(footprint.half <= 1.3, `${name}: ${footprint.half}`);
    assert.ok(footprint.corner >= 0.2 && footprint.corner <= footprint.half, `${name}: corners of ${footprint.corner}`);
    // The circles other things look at are as they were.
    const { radius, offsets } = bodyOf(car.size);
    assert.equal(radius, Math.min(1.15, Math.max(0.9, car.size.half)));
    assert.ok(Math.abs(offsets[0] + radius - car.size.front) < 1e-9, `${name}: its circles reach its nose`);
  }
  // The flatbed lorry is wider over its mirrors than over its body.
  car.customize('orange', [], 'flatbed');
  const over = footprintOf(car.size, car.plan).half;
  assert.ok(over < car.size.half - 0.1, `${over} of ${car.size.half}`);
  // Without a plan it is as wide as it is said to be, and a car given only circles is as they are.
  assert.equal(footprintOf({ front: 2, back: 2, half: 1.1 }).half, 1.1);
  const circles = bodyOf({ front: 2.4, back: 2.1, half: 1 });
  assert.deepEqual(footprintFor(circles), { front: 2.4, back: 2.1, half: 1, corner: 1, reach: 2.4 });
});

test('its corner is square against the body of a wall, and round against a post or the end of one', () => {
  const footprint = footprintOf({ front: 2, back: 2, half: 1.2 }, { half: 1.2, corner: 0.2 });
  const hit = {};
  const at = (x, z, heading, obstacle) =>
    touching(footprint, x, z, Math.sin(heading), Math.cos(heading), obstacle, hit);
  // Nose on to a wall across its way, 0.1 m in: straight back out, by as much.
  const across = wall(0, -10, Math.PI / 2, 40, 0.5);
  assert.equal(at(0, -7.5, 0, across), false);
  assert.ok(at(0, -7.85, 0, across));
  assert.ok(Math.abs(hit.depth - 0.1) < 1e-6 && Math.abs(hit.nz - 1) < 1e-6 && Math.abs(hit.nx) < 1e-6);
  assert.equal(hit.round, 0);
  assert.ok(Math.abs(hit.sdepth - 0.1) < 1e-6, 'a car with a round nose is as far in');
  // At 45 degrees its corner is the first of it in the wall, long before a round nose would be.
  const reach = (2 - 0.2) * Math.SQRT1_2 + (1.2 - 0.2) * Math.SQRT1_2 + 0.2;
  assert.equal(at(0, -9.75 + reach + 0.01, Math.PI / 4, across), false);
  assert.ok(at(0, -9.75 + reach - 0.05, Math.PI / 4, across));
  assert.ok(Math.abs(hit.depth - 0.05) < 1e-6 && Math.abs(hit.nz - 1) < 1e-6);
  assert.equal(hit.round, 0);
  assert.ok(hit.sdepth < -0.2, 'which is still clear of it');
  // A post where the corner is: the square corner is in it, the round nose is not, and it is one to slide round.
  const post = { x: 1, z: -1.95, radius: 0.15 };
  assert.ok(at(0, 0, 0, post));
  assert.equal(hit.round, 1);
  assert.ok(hit.depth > 0.1 && hit.sdepth < 0);
  // The end of a wall counts as a post does, and more than half a metre along it as the body of the wall.
  const beside = wall(1.25, -11.95, 0, 20, 0.5);
  assert.ok(at(0, 0, 0, beside));
  assert.equal(hit.round, 1);
  const further = wall(1.35, -11.1, 0, 20, 0.5);
  assert.ok(at(0, 0, 0, further));
  assert.equal(hit.round, 0);
  // A boulder as big as a house is a wall to it.
  assert.ok(at(0, 0, 0, { x: 1.2, z: -6.9, radius: 5 }));
  assert.equal(hit.round, 0);
});

test('a car looks for what is about it once a step, however long it is', () => {
  // Each of its circles looked for itself, on each pass: eight circles and up to four passes for the flatbed.
  for (const name of ['offroader', 'flatbed']) {
    const world = labWorld({ obstacles: [wall(-6, -30, 0, 80)] });
    const near = world.obstacles.near.bind(world.obstacles);
    let looks = 0;
    world.obstacles.near = (...where) => {
      looks++;
      return near(...where);
    };
    const lab = drive(name, world, { x: 0, z: 0, heading: 0.26 });
    looks = 0;
    const steps = 420;
    let bumps = 0;
    for (let i = 0; i < steps; i++) {
      stepRide(lab.ride, { cruise: true }, STEP, world);
      if (lab.state.impact > 0) bumps++;
    }
    assert.ok(bumps > 10, `${name} met the wall`);
    assert.equal(looks, steps, `${name}: ${looks} looks in ${steps} steps`);
  }
});
