// Things made of models that come after the first file (see models.js and placepacks.js): a kind of traffic, a
// lorry waiting at the depot, a car standing broken down. Each is made at once where its models are here, as
// they all are in Node, and otherwise once they have come: one in a frame, so that nothing comes with a hitch.
// Until then it is not there, and nobody builds it in code instead.
import { arrivals, ifHere } from './models.js';

/** Those still waited for, in the order they were asked for: what makes each, and who is given it. */
const waiting = [];
/** What `arrivals()` was when they were last gone through, and which of them is tried next. */
let seen = -1;
let next = 0;

/**
 * Makes `make()` now if every model it asks for is here, and hands what it made to `then`; if not, once they
 * have come (see stepLatecomers). `make` asks for its models before it does anything that lasts, and gives back
 * what it made: null is taken for a model that is not here.
 */
export function onceHere(make, then) {
  const made = ifHere(make);
  if (made === null) waiting.push({ make, then });
  else then(made);
}

/**
 * Asked every frame: makes the first of those waited for whose models have come, one at the most, and they are
 * only gone through again once more models have. True if one was made.
 */
export function stepLatecomers() {
  if (!waiting.length) return false;
  if (seen !== arrivals()) {
    seen = arrivals();
    next = 0;
  }
  while (next < waiting.length) {
    const made = ifHere(waiting[next].make);
    if (made === null) {
      next++;
      continue;
    }
    const [{ then }] = waiting.splice(next, 1);
    then(made);
    return true;
  }
  return false;
}

/** Has them gone through again: what one of them is made of has changed, and may be here already. */
export function lookAgain() {
  seen = -1;
}

/** How many are still waited for. */
export const latecomers = () => waiting.length;

/** Forgets them all, for a test that makes the game's things more than once. */
export function forgetLatecomers() {
  waiting.length = 0;
}
