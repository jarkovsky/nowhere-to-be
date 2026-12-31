// The tests of a far land that can be closed (see OPEN in src/world/farlands.js): they run where it is open, and
// where it is closed each is skipped, and says why.
import test from 'node:test';
import { OPEN } from '../src/world/farlands.js';

/** Why the tests of `land` are skipped, or false if it is open. */
export const whyClosed = ({ id }) =>
  OPEN[id] === false && `${id} is closed for now (see OPEN in src/world/farlands.js)`;

/** What the tests of `land` are to use in place of node:test's own `test`. */
export function testsOf(land) {
  const skip = whyClosed(land);
  return skip ? name => test(name, { skip }) : test;
}
