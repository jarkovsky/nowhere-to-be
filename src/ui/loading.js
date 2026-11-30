// The little car on the title screen that drives along its trail as the game is built (the markup is
// in index.html, so it is on the screen before any script has run). Everything that moves is a CSS
// animation or transition, which the browser keeps going while the page's script is busy: the wheels
// and the dust turn and puff, and the car glides along the trail towards the end of the stage that is
// being built (see loadprogress.js).
import { createProgress } from './loadprogress.js';

/**
 * The stages the build is told in, with their weights: about how many milliseconds each takes on a
 * laptop (measured in a production build; see the loading probe). A stage that takes longer or
 * shorter on a device only makes the car go slower or quicker there.
 */
export const STAGES = [
  { name: 'files', weight: 150 },
  { name: 'start', weight: 20 },
  { name: 'ground', weight: 35 },
  { name: 'paved', weight: 25 },
  { name: 'tracks', weight: 105 },
  { name: 'roads', weight: 20 },
  { name: 'trees', weight: 65 },
  { name: 'rocks', weight: 60 },
  { name: 'litter', weight: 110 },
  { name: 'cover', weight: 5 },
  { name: 'lands', weight: 45 },
  { name: 'meadows', weight: 145 },
  { name: 'fences', weight: 35 },
  { name: 'scenery', weight: 130 },
  { name: 'valley', weight: 60 },
  { name: 'works', weight: 55 },
  { name: 'chapel', weight: 15 },
  { name: 'fields', weight: 145 },
  { name: 'airfield', weight: 30 },
  { name: 'lofoten', weight: 30 },
  { name: 'villages', weight: 25 },
  { name: 'rough', weight: 35 },
  { name: 'vallavik', weight: 30 },
  { name: 'lakeland', weight: 40 },
  { name: 'landmarks', weight: 40 },
  { name: 'traffic', weight: 70 },
  { name: 'interface', weight: 5 },
  { name: 'animals', weight: 45 },
  { name: 'friends', weight: 70 },
  { name: 'shaders', weight: 150 },
];

/** Lets the browser draw and run its own work: after the next frame has been drawn, or soon if none is. */
function nextFrame() {
  return new Promise(resolve => {
    const timer = setTimeout(resolve, 60);
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(timer);
        resolve();
      }, 0),
    );
  });
}

/** A turn of the browser's main thread, with no wait for a frame. */
const nextTurn = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise(r => setTimeout(r)));

/** A stage that is expected to take longer than this is given a frame first, so the car is on its way before it. */
const LONG_STAGE_MS = 80;

export function createLoading(root = document.getElementById('loading'), stages = STAGES) {
  const progress = createProgress(stages);
  const runner = root?.querySelector('.trail-run');

  function glide({ target, duration }) {
    if (!runner) return;
    runner.style.transitionDuration = `${Math.round(duration)}ms`;
    runner.style.transform = `translateX(calc((var(--trail) - var(--car)) * ${target.toFixed(4)}))`;
  }

  return {
    /** Sends the car on its way. */
    start() {
      glide(progress.start(performance.now()));
    },
    /** Stage `name` is built: sends the car on through the next, and gives the browser a turn first. */
    async stage(name) {
      performance.mark(`loading:${name}`);
      glide(progress.done(name, performance.now()));
      await (progress.expectedNext() > LONG_STAGE_MS ? nextFrame() : nextTurn());
    },
    /** Something went wrong: the trail is put away. */
    fail() {
      root?.setAttribute('data-state', 'done');
    },
    /** The game is built: the car arrives, and the trail is put away once it has. */
    finish() {
      glide(progress.finish(performance.now()));
      root?.setAttribute('data-state', 'done');
    },
  };
}
