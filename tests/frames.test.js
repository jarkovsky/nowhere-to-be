import test from 'node:test';
import assert from 'node:assert/strict';
import { createEvenTime, createPace } from '../src/core/frames.js';

// How the game goes on when frames come late: the time each is given, and how much is asked for.

const FULL = 1000 / 60;
const sum = list => list.reduce((total, value) => total + value, 0);

/** The times given for frames that came `gaps` ms after one another. */
function evened(gaps, every = FULL) {
  const even = createEvenTime();
  return gaps.map(ms => even(ms, every));
}
const frames = (count, ms) => Array.from({ length: count }, (_, i) => (typeof ms === 'function' ? ms(i) : ms));

test('with time to spare, a frame moves the world on by just the time that has gone by', () => {
  for (const ms of evened(frames(300, FULL))) assert.ok(Math.abs(ms - FULL) < 1e-9);
  // Safari gives the time in whole milliseconds.
  for (const ms of evened(frames(300, i => (i % 3 ? 17 : 16))).slice(30)) assert.ok(Math.abs(ms - FULL) < 0.2, `${ms}`);
});

test('a late frame makes no leap, and its time is made up a little at a time', () => {
  const gaps = frames(120, i => (i === 40 ? FULL * 2 : FULL));
  const given = evened(gaps);
  assert.ok(Math.max(...given) < FULL * 1.1, `the longest is ${Math.max(...given)}`);
  assert.ok(Math.abs(sum(given) - sum(gaps)) < 0.1);
});

test('what a stall takes is let go but for a twentieth of a second, and that is not made up in a rush', () => {
  const given = evened(frames(120, i => (i === 40 ? 400 : FULL)));
  assert.ok(Math.max(...given) < FULL * 1.15);
  assert.ok(sum(given) < 122.1 * FULL);
});

test('frames of up to a twentieth of a second lose no time, however often they come', () => {
  for (const each of [3, 5, 10, 20, 60]) {
    const gaps = frames(6000, i => (i % each ? FULL : 50));
    const given = evened(gaps);
    assert.ok(Math.abs(sum(given) / sum(gaps) - 1) < 0.005, `one in ${each}: ${sum(given) / sum(gaps)}`);
    given.slice(1).forEach((ms, i) => assert.ok(Math.abs(ms / given[i] - 1) < 0.12, `one in ${each}`));
  }
});

test('asked for more often, frames that come no sooner than before are given no less', () => {
  const even = createEvenTime();
  for (let i = 0; i < 60; i++) even(FULL * 2, FULL * 2);
  for (let i = 0; i < 60; i++) assert.ok(Math.abs(even(FULL * 2, FULL) - FULL * 2) < 1e-9);
});

test('frames that come early and late by turns are all given the same, and lose no time', () => {
  const gaps = frames(600, i => (i % 2 ? FULL : FULL * 2));
  const given = evened(gaps);
  const settled = given.slice(60);
  assert.ok(Math.max(...settled) - Math.min(...settled) < 1);
  assert.ok(Math.abs(sum(given) / sum(gaps) - 1) < 0.01);
});

test('a slower pace is kept up with, down to twenty frames a second', () => {
  assert.ok(Math.abs(evened(frames(120, 50)).at(-1) - 50) < 0.5);
  assert.ok(evened(frames(120, 90)).at(-1) <= 50);
});

test('asked for half as often, a frame is given twice the time at once', () => {
  const even = createEvenTime();
  for (let i = 0; i < 60; i++) even(FULL, FULL);
  assert.ok(Math.abs(even(FULL * 2, FULL * 2) - FULL * 2) < 1e-9);
});

/**
 * Plays for `seconds` on a device whose screen turns every `turn` ms, whose script takes `script` ms a
 * frame, that is given nothing to do for the first `idle` seconds, that tells the time in whole
 * milliseconds if it is `coarse`, and whose graphics chip takes `chip` ms for the full picture, each of them a number or worked out
 * from the time in seconds. The chip's time is told to the pace if it can be `timed`. Gives what was asked
 * for, second by second.
 */
function played(pace, seconds, { turn = FULL, script = 3, chip = 4, timed = true, idle = 0, coarse = false }) {
  const at = (value, now) => (typeof value === 'function' ? value(now / 1000) : value);
  const asked = [];
  let [last, lastTurn] = [0, 0];
  let free = 0;
  let length = 0;
  for (let time = 0; time < seconds * 1000; time += length) {
    length = at(turn, time);
    if (!time) continue;
    const now = coarse ? Math.round(time) : time;
    if (now >= asked.length * 1000) asked.push({ sharpness: pace.sharpness, every: pace.every });
    if (now < free - 0.01) continue;
    pace.turn(now - lastTurn);
    lastTurn = now;
    if (now < idle * 1000 || !pace.isDue(now - last, pace.every)) continue;
    const drawing = at(chip, now) * pace.sharpness ** 2;
    const working = at(script, now);
    pace.frame(now - last, working, timed ? drawing : null);
    last = now;
    free = now + Math.max(working, drawing);
  }
  asked.push({ sharpness: pace.sharpness, every: pace.every });
  return asked;
}

test('with time to spare the picture stays as sharp as it can be, on any screen', () => {
  for (const turn of [FULL, FULL / 2]) {
    for (const timed of [true, false]) {
      for (const asked of played(createPace(), 120, { turn, timed })) {
        assert.deepEqual(asked, { sharpness: 1, every: FULL });
      }
    }
  }
});

test('a graphics chip that takes its time while the frames come is left alone', () => {
  const asked = played(createPace(), 60, { chip: 15.5 });
  assert.ok(asked.every(({ sharpness, every }) => sharpness === 1 && every === FULL));
});

test('a moment of loading changes nothing', () => {
  const asked = played(createPace(), 30, { script: s => (s > 10 && s < 11.2 ? 30 : 3), timed: false });
  assert.ok(asked.every(({ sharpness, every }) => sharpness === 1 && every === FULL));
});

test('a graphics chip that takes too long is given fewer dots, a few at a time, and settles', () => {
  for (const timed of [true, false]) {
    const asked = played(createPace(), 240, { chip: 24, timed });
    const settled = asked.slice(60);
    assert.ok(settled.every(({ every }) => every === FULL));
    for (const { sharpness } of settled) {
      assert.ok(sharpness < 0.89 && sharpness > 0.68, `${sharpness}`);
    }
    asked.slice(1).forEach((now, i) => assert.ok(Math.abs(now.sharpness - asked[i].sharpness) < 0.061));
    const changes = settled.slice(1).filter((now, i) => now.sharpness !== settled[i].sharpness).length;
    assert.ok(changes <= 8, `it changed ${changes} times in three minutes`);
  }
});

test('where it is not the chip that is short of time, the picture stays sharp and the frames come evenly, half as often', () => {
  for (const timed of [true, false]) {
    const asked = played(createPace(), 200, { script: 21, timed });
    const settled = asked.slice(30);
    assert.ok(settled.every(({ every }) => every === FULL * 2));
    assert.ok(settled.every(({ sharpness }) => sharpness === 1));
  }
});

test('on a screen that turns twice as fast there is a pace in between', () => {
  const asked = played(createPace(), 60, { turn: FULL / 2, script: s => (s < 2 ? 3 : 21) });
  assert.equal(asked.at(-1).every, FULL * 1.5);
});

test('when the trouble is over, all of it is asked for again', () => {
  for (const timed of [true, false]) {
    const heavy = played(createPace(), 200, { chip: s => (s < 30 ? 40 : 4), timed });
    assert.deepEqual(heavy.at(-1), { sharpness: 1, every: FULL });
    const busy = played(createPace(), 200, { script: s => (s < 30 ? 22 : 4), timed });
    assert.deepEqual(busy.at(-1), { sharpness: 1, every: FULL });
  }
});

const RATES = [30, 40, 48, 50, 60, 72, 75, 85, 90, 100, 120, 144, 165, 240];

test('whatever the screen, frames that come in time are never taken for late ones, and trouble is got over', () => {
  for (const rate of RATES) {
    for (const timed of [true, false]) {
      for (const coarse of [false, true]) {
        const on = { turn: 1000 / rate, timed, coarse, idle: 2 };
        const which = `${rate} Hz${timed ? ', timed' : ''}${coarse ? ', coarse' : ''}`;
        for (const asked of played(createPace(), 120, on))
          assert.deepEqual(asked, { sharpness: 1, every: FULL }, which);
        for (const seconds of [3, 5, 10]) {
          const busy = played(createPace(), 120, { ...on, script: s => (s > 20 && s < 20 + seconds ? 40 : 3) });
          assert.deepEqual(busy.at(-1), { sharpness: 1, every: FULL }, `${which}, after ${seconds} s`);
        }
      }
    }
  }
});

test('the turns to draw in are the same ones whether or not the screen keeps time to the millisecond', () => {
  for (const rate of RATES) {
    const pace = createPace();
    const turn = 1000 / rate;
    for (let i = 0; i < 40; i++) pace.turn(turn);
    for (const every of [FULL, FULL * 1.5, FULL * 2]) {
      // As many turns as come nearest to what is asked for, and no fewer frames than that but for a hair.
      const turns = [1, 2, 3, 4, 5, 6, 7, 8].find(count => pace.isDue(count * turn, every));
      assert.equal(turns, Math.ceil((every - 4) / turn - 0.01), `${rate} Hz, every ${every} ms`);
      assert.ok(pace.isDue(turns * turn - 1, every), `${rate} Hz, every ${every} ms, a little early`);
      assert.ok(!pace.isDue((turns - 1) * turn + 1, every), `${rate} Hz, every ${every} ms, one turn early`);
    }
  }
});

test('a browser that gives thirty turns a second and no more is left at that, with a sharp picture', () => {
  // Seen before anything is drawn, as while the game loads, it is never taken for slowness.
  for (const timed of [true, false]) {
    for (const asked of played(createPace(), 600, { turn: FULL * 2, timed, idle: 1 })) {
      assert.deepEqual(asked, { sharpness: 1, every: FULL });
    }
  }
  // Not seen before, or begun while driving, fewer dots are tried once at the most where the chip can't be timed.
  for (const turn of [FULL * 2, s => (s > 60 ? FULL * 2 : FULL)]) {
    for (const timed of [true, false]) {
      const asked = played(createPace(), 1800, { turn, timed });
      assert.ok(asked.filter(({ sharpness }) => sharpness < 1).length < 25);
      assert.ok(asked.slice(100).every(({ sharpness, every }) => sharpness === 1 && every === FULL));
    }
  }
  // Once it gives more again, they are drawn, and a slow chip is seen for what it is.
  const over = { turn: s => (s < 60 ? FULL * 2 : FULL), chip: s => (s < 90 ? 4 : 24), timed: false };
  const settled = played(createPace(), 240, over).slice(120);
  assert.ok(settled.every(({ sharpness, every }) => sharpness < 0.89 && sharpness > 0.68 && every === FULL));
});

test('a slow graphics chip gets its frames back with fewer dots once the script is quick again', () => {
  for (const timed of [true, false]) {
    const asked = played(createPace(), 600, { chip: 20, script: s => (s > 60 && s < 90 ? 25 : 4), timed });
    assert.ok(asked.slice(65, 90).every(({ every }) => every === FULL * 2));
    assert.ok(asked.slice(120).every(({ sharpness, every }) => every === FULL && sharpness > 0.7 && sharpness < 1));
  }
  // One too slow for it with the fewest dots there may be isn't asked to try.
  const pace = createPace({ least: 0.9 });
  pace.every = FULL * 2;
  assert.ok(played(pace, 300, { chip: 24 }).every(({ every }) => every === FULL * 2));
});

test('sharpness given up for nothing comes back though frames are late, and goes again if it was not for nothing', () => {
  // Two frames in five are held up by something else, too few for a slower pace.
  const held = createPace();
  let fewer = 0;
  for (let i = 0; i < 30000; i++) {
    held.frame(i % 5 < 2 ? FULL * 2 : FULL, 3);
    if (held.sharpness < 1) fewer++;
  }
  assert.ok(fewer < 30000 * 0.15, `${fewer} frames with fewer dots`);
  // Even with the fewest dots this chip takes a little too long for sixty a second, and far too long with them all.
  const heavy = played(createPace(), 600, { chip: 70, timed: false }).slice(300);
  assert.ok(heavy.filter(({ sharpness }) => sharpness < 0.7).length > 250);
});

test('the picture is never less sharp than it may be, though that changes', () => {
  const pace = createPace({ least: 0.5 });
  played(pace, 60, { chip: 200 });
  assert.equal(pace.sharpness, 0.5);
  pace.keepAbove(0.75);
  assert.equal(pace.sharpness, 0.75);
  assert.ok(played(pace, 60, { chip: 200 }).every(({ sharpness }) => sharpness >= 0.75));
});

test('places built in the time left over neither hold the pace down nor count against the graphics chip', () => {
  // Drawn half as often, each frame has another ten milliseconds to build in, and takes them.
  const slowed = createPace();
  slowed.every = FULL * 2;
  for (let i = 0; i < 600; i++) slowed.frame(slowed.every, 8, 4, slowed.every > 20 ? 18 : 5);
  assert.equal(slowed.every, FULL);
  // Building that makes the frames late is not cured by a picture of fewer dots.
  const building = createPace();
  for (let i = 0; i < 600; i++) building.frame(i % 2 ? FULL : FULL * 2, 4, null, 14);
  assert.equal(building.sharpness, 1);
  // Nor by asking for fewer: it is over soon, and there would be no more frames for it.
  assert.equal(building.every, FULL);
  // Frames that would have been late without it are late.
  const slow = createPace();
  for (let i = 0; i < 600; i++) slow.frame(FULL * 2, 20, 4, 6);
  assert.equal(slow.every, FULL * 2);
});

test('a pace that proves too much again and again is tried less and less often', () => {
  // The script says it is quick, and the frames come late all the same when more of them are asked for.
  const pace = createPace();
  let tries = 0;
  let last = pace.every;
  for (let now = 0; now < 600e3; ) {
    const late = pace.every < 20;
    const ms = late ? 33.4 : pace.every;
    now += ms;
    pace.frame(ms, 3, 3);
    if (pace.every < last) tries++;
    last = pace.every;
  }
  assert.ok(tries >= 3 && tries <= 7, `it was tried ${tries} times in ten minutes`);
});
