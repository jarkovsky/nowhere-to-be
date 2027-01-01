// Things made of models that come after the first file (see models.js and placepacks.js): a kind of traffic, a
// lorry waiting at the depot, a car standing broken down. Each is made at once where its models are here, as
// they all are in Node, and otherwise once they have come: a slice at a time in what is left of the game's
// frames, one thing after another, so that nothing comes with a hitch. Until then it is not there, and nobody
// builds it in code instead.
import { madeInSlices, runToEnd } from '../core/slices.js';
import { arrivals, ifHere, ifHereInSlices, inPacks } from './models.js';

/** Those still waited for, in the order they were asked for: what makes each, and who is given it. */
const waiting = [];
/** What `arrivals()` was when they were last gone through, and which of them is tried next. */
let seen = -1;
let next = 0;
/** What is to be made in the frames to come whatever has arrived (see inFrames), first come first made. */
const due = [];
/** The one being made, and its slices. */
let going = null;

/**
 * Makes `make()` now if every model it asks for is here, and hands what it made to `then`; if not, once they
 * have come (see stepLatecomers). `make` asks for its models before it does anything that lasts, and gives back
 * what it made: null is taken for a model that is not here. Made late, it is made a slice at a time: as
 * `slices()` gives it, or else as far as `make` can be (see madeInSlices in core/slices.js).
 */
export function onceHere(make, then, slices = null) {
  const made = ifHere(make);
  if (made === null) waiting.push({ make, then, slices, late: true });
  else then(made);
}

/**
 * Has `slices()` made a slice at a time in the frames to come, where there are frames, and `then` given what it
 * made: null if it asked for a model that is still to come. For what is only wanted by and by, and would hold up
 * the frame it was made in. In Node it is made, and given, at once.
 */
export function inFrames(slices, then) {
  if (inPacks()) due.push({ slices, then, late: false });
  else then(runToEnd(ifHereInSlices(slices())));
}

/** Starts on the next thing there is to make: one that is due, or the next of those waited for, if more models have come since they were gone through. */
function begin() {
  if (due.length) {
    const entry = due.shift();
    return { entry, slices: ifHereInSlices(entry.slices()) };
  }
  if (seen !== arrivals()) {
    seen = arrivals();
    next = 0;
  }
  if (next >= waiting.length) return null;
  const entry = waiting[next];
  return { entry, slices: ifHereInSlices(entry.slices?.() ?? madeInSlices(entry.make)) };
}

/**
 * Asked every frame: goes on for `ms` with making what is due and what was waited for and has come, a slice at
 * least, one thing after another. Those waited for are only gone through again once more models have come.
 * True if it went on with anything.
 */
export function stepLatecomers(ms = 0, clock = () => performance.now()) {
  if (!going && !due.length && (!waiting.length || (seen === arrivals() && next >= waiting.length))) return false;
  const from = clock();
  let went = false;
  do {
    going ??= begin();
    if (!going) break;
    const step = going.slices.next();
    if (!step.done) {
      went = true;
      continue;
    }
    const { entry } = going;
    going = null;
    // One of those waited for whose models are not here stays, and the next is tried.
    if (entry.late && step.value === null) {
      next++;
      continue;
    }
    if (entry.late) waiting.splice(waiting.indexOf(entry), 1);
    entry.then(step.value);
    went = true;
  } while (!went || clock() - from < ms);
  return went;
}

/** Has them gone through again: what one of them is made of has changed, and may be here already. */
export function lookAgain() {
  seen = -1;
}

/** How many are still to be made. */
export const latecomers = () => waiting.length + due.length + (going && !going.entry.late ? 1 : 0);

/** Forgets them all, for a test that makes the game's things more than once. */
export function forgetLatecomers() {
  going?.slices.return();
  going = null;
  waiting.length = due.length = 0;
}
