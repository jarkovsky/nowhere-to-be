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
