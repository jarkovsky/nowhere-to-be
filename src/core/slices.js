// Building the world in slices. A long piece of building is written as a generator that yields at the
// seams between its parts: the tests and the tools run it to the end at once, and the game runs it
// a slice at a time with a turn of the browser between, so the page doesn't freeze while it is built.

/** True for what a build in slices gives: a generator, to be run to the end or a slice at a time. */
export const inSlices = made => typeof made?.next === 'function' && typeof made[Symbol.iterator] === 'function';

/** Runs `slices` to the end at once and gives what it returns. */
export function runToEnd(slices) {
  let step = slices.next();
  while (!step.done) step = slices.next();
  return step.value;
}

/** What a builder in slices throws at a maker that is only being asked what it makes (see madeInSlices): nothing else is ever caught as it. */
const ASKED = new Error('A builder in slices was asked for by a maker that was only being asked what it makes');
/** While a maker is asked what it makes: the slices it asked for first, which builder's they are, and of what. */
let asking = null;
/** While a maker is run again: what those slices built, to be given to it. */
let given = null;

/**
 * What `slices` builds, run to the end: how a builder written in slices is a plain function too, for whoever
 * builds at once (the tests, the tools, and the game as it starts), as in
 *
 *   const wall = name => whole(wallSlices(name), name);
 *
 * `key` says which thing of the builder's it is. Whoever makes something of it later, between the game's frames,
 * gets it a slice at a time with `madeInSlices`.
 */
export function whole(slices, key) {
  const builder = Object.getPrototypeOf(slices);
  if (given?.builder === builder && given.key === key) {
    const { made } = given;
    given = null;
    return made;
  }
  if (asking && !asking.slices) {
    Object.assign(asking, { slices, builder, key });
    throw ASKED;
  }
  return runToEnd(slices);
}

/**
 * What `make()` gives, a slice at a time, where the long part of `make` is one builder in slices that it asks for
 * as a plain function (see `whole`): `make` is run until it asks for the builder, that is built in slices, and
 * `make` is run again from the start and given what was built. So whatever `make` does before it asks it does
 * twice, and it is to do nothing that lasts there. A `make` that asks for no such builder is run once, at once.
 */
export function* madeInSlices(make) {
  const asked = {};
  asking = asked;
  try {
    return make();
  } catch (error) {
    if (error !== ASKED) throw error;
  } finally {
    asking = null;
  }
  const made = yield* asked.slices;
  given = { builder: asked.builder, key: asked.key, made };
  try {
    return make();
  } finally {
    given = null;
  }
}

/** Runs `slices` to the end, calling and waiting for `between(name)` at each seam, and gives what it returns. */
export async function runInSlices(slices, between) {
  let step = slices.next();
  while (!step.done) {
    await between(step.value);
    step = slices.next();
  }
  return step.value;
}

/** The ones of `list` that `keeps(item)` is true for, looked at a few hundred at a time. */
export function* keeping(list, keeps) {
  const kept = [];
  for (let i = 0; i < list.length; i++) {
    if (i % 400 === 399) yield 'keeping';
    if (keeps(list[i])) kept.push(list[i]);
  }
  return kept;
}
