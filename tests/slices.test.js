import assert from 'node:assert/strict';
import { test } from 'node:test';
import { madeInSlices, runToEnd, whole } from '../src/core/slices.js';

/** A wall, a brick a slice. */
function* wallSlices(name, bricks = 3) {
  const laid = [];
  for (let i = 0; i < bricks; i++) {
    laid.push(`${name} ${i}`);
    yield 'brick';
  }
  return laid;
}
const wall = (name, bricks) => whole(wallSlices(name, bricks), name);

test('a builder in slices asked for as a plain function is built to the end', () => {
  assert.deepEqual(wall('north', 2), ['north 0', 'north 1']);
  assert.deepEqual(wall('north'), runToEnd(wallSlices('north')));
});

test('what a maker asks such a builder for is built a slice at a time, and the maker is given it', () => {
  let runs = 0;
  const make = () => {
    runs++;
    return { walls: wall('north'), roof: true };
  };
  const slices = madeInSlices(make);
  let seams = 0;
  let step = slices.next();
  while (!step.done) {
    seams++;
    // Whoever else asks for one meanwhile has it built as ever.
    assert.deepEqual(wall('south', 1), ['south 0']);
    step = slices.next();
  }
  assert.equal(seams, 3, 'a seam after every brick');
  assert.deepEqual(step.value, { walls: ['north 0', 'north 1', 'north 2'], roof: true });
  assert.equal(runs, 2, 'run until it asked, and again once that was built');
  assert.deepEqual(runToEnd(madeInSlices(make)), make(), 'and the same as made at once');
});

test('a maker that asks for no builder is run once, and one that asks for another by then has that built', () => {
  let runs = 0;
  const plain = madeInSlices(() => ++runs);
  assert.deepEqual(plain.next(), { done: true, value: 1 });
  assert.equal(runs, 1);

  let which = 'north';
  const changing = madeInSlices(() => wall(which, 2));
  changing.next();
  which = 'east';
  assert.deepEqual(runToEnd(changing), ['east 0', 'east 1']);
});

test("an error in a maker is the maker's, and leaves nothing behind", () => {
  assert.throws(
    () =>
      runToEnd(
        madeInSlices(() => {
          throw new Error('no bricks');
        }),
      ),
    /no bricks/,
  );
  assert.throws(
    () =>
      runToEnd(
        madeInSlices(() => {
          wall('north', 1);
          throw new Error('no roof');
        }),
      ),
    /no roof/,
  );
  assert.deepEqual(wall('west', 1), ['west 0']);
  assert.deepEqual(runToEnd(madeInSlices(() => wall('west', 1))), ['west 0']);
});
