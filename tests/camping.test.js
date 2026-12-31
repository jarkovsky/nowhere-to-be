import assert from 'node:assert/strict';
import test from 'node:test';
import { FORGOTTEN, GONE, PARTS, STAYS, WHOLE, createCamp, lampOf, partOf, stepCamp } from '../src/core/camping.js';
import { createStops, guideToStop } from '../src/core/stops.js';

const STEP = 1 / 60;
/** Has the car `away` metres from the camp at `speed` for so many `seconds`. */
const pass = (camp, seconds, away, speed = 0) => {
  for (let step = 0; step < seconds * 60; step++) stepCamp(camp, STEP, away, speed);
};
const UP = Object.keys(PARTS);

test('a camp is put up for a car that stands by it, and for no other', () => {
  const camp = createCamp();
  pass(camp, 5, 8, 9);
  assert.equal(camp.time, 0, 'not for one that drives by');
  pass(camp, 5, 20);
  assert.equal(camp.time, 0, 'nor for one that stands further off');
  pass(camp, 0.3, 4);
  pass(camp, 1, 4, 3);
  assert.equal(camp.time, 0, 'nor for one that only just stopped');
  pass(camp, 1 + WHOLE, 4);
  for (const part of UP) assert.equal(partOf(camp, part), 1, `${part} is up`);
  assert.ok(STAYS > WHOLE + 5, 'the help has the car stay to see it all');
});

test('a part of a camp never goes before what it stands on', () => {
  const camp = createCamp();
  let before = UP.map(() => 0);
  for (let step = 0; step < (WHOLE + 1) * 60; step++) {
    stepCamp(camp, STEP, 3, 0);
    const now = UP.map(part => partOf(camp, part));
    now.forEach((up, k) => assert.ok(up >= before[k] && up - before[k] < 0.03, `${UP[k]} goes up smoothly`));
    if (partOf(camp, 'legs') > 0) assert.ok(partOf(camp, 'awning') > 0.8, 'the legs come down once the awning is out');
    if (partOf(camp, 'fire') > 0) assert.ok(partOf(camp, 'chairs') === 1, 'the fire is lit once there is a seat');
    before = now;
  }
});

test('the lamps on the line come on one after another', () => {
  const camp = createCamp();
  const lit = Array(6).fill(0);
  for (let time = 0; time < WHOLE + 1; time += STEP) {
    stepCamp(camp, STEP, 3, 0);
    lit.forEach((at, k) => {
      if (!at && lampOf(camp, k, 6) > 0.5) lit[k] = time;
    });
  }
  lit.forEach((at, k) => assert.ok(at > (lit[k - 1] ?? 0) + 0.2, `lamp ${k + 1} comes after the one before`));
  assert.ok([0, 5].every(k => lampOf(camp, k, 6) === 1));
});

test('a camp stays while the car is about, and is put away once it has gone', () => {
  const camp = createCamp();
  pass(camp, WHOLE + 1, 3);
  pass(camp, 10, GONE - 5, 6);
  assert.equal(camp.time, WHOLE, 'driving round it changes nothing');
  pass(camp, 1, GONE + 5, 9);
  assert.ok(partOf(camp, 'lamps') < 1 && partOf(camp, 'awning') === 1, 'the last goes first');
  pass(camp, WHOLE, GONE + 5, 9);
  for (const part of UP) assert.equal(partOf(camp, part), 0, `${part} is away`);
  pass(camp, WHOLE + 1, 3);
  pass(camp, STEP, FORGOTTEN + 1, 9);
  assert.equal(camp.time, 0, 'far from anyone it is away at once');
});

test('the car stays at a camp as long as it says, and goes at once for a driver who steers', () => {
  const places = [{ id: 'camp', x: 0, z: 0, radius: 5, stays: STAYS }];
  const car = { x: 0, z: 0.2, heading: 0, speed: 0, size: { front: 2, back: 2, half: 1 } };
  const waits = steer => {
    const stops = createStops();
    // It comes from a little way off, then stands.
    const coming = { ...car, z: 12, speed: 5 };
    guideToStop(stops, { cruise: true }, coming, STEP, { places, clear: () => true });
    let time = 0;
    for (; time < 40; time += STEP) {
      const input = guideToStop(stops, { cruise: true, steer }, car, STEP, { places, clear: () => true });
      if (!stops.place) return time;
      assert.ok(input.brake && !input.cruise, 'it is held there');
    }
    return time;
  };
  const [left, steered] = [waits(0), waits(1)];
  assert.ok(Math.abs(left - STAYS) < 1.5, `it stood for ${left.toFixed(1)} s`);
  assert.ok(steered < 3, `steering is off again after ${steered.toFixed(1)} s`);
});
