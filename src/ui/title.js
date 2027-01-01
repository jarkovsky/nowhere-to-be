// The title screen while the game is built. index.html puts a picture of the world on the screen
// before any script has run (made by scripts/titleview.mjs from the title's own view), on a stage
// that drifts very slowly towards it as a CSS animation, which the browser keeps going while the
// page's script is busy, with a ring going round where the play button will be. Once the world is built, it is drawn on the stage at the same view and
// fades in over the picture, and the play button comes in (see style.css).

/** After the next frame has been drawn, or soon if none is. */
function nextFrame() {
  return new Promise(resolve => {
    const timer = setTimeout(resolve, 100);
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(timer);
        resolve();
      }),
    );
  });
}

/** A turn of the browser's main thread, with no wait for a frame. */
const nextTurn = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise(r => setTimeout(r)));

/**
 * Waits until the picture is on the screen, or for `limit` milliseconds at most where it is slow to
 * come, so building the world doesn't keep it off the screen.
 */
export async function pictureShown(limit = 1000) {
  const picture = document.querySelector('.view img');
  if (picture && !picture.complete) {
    await new Promise(resolve => {
      picture.addEventListener('load', resolve, { once: true });
      picture.addEventListener('error', resolve, { once: true });
      setTimeout(resolve, limit);
    });
  }
  await nextFrame();
}

/** How much of what is still to go of the disc each stage of the building grows it by, and how far it has grown. */
const SHARE = 0.075;
let grown = 0.3;

/**
 * Marks stage `name` of the building as done (see the performance panel), grows the disc in the
 * ring where the play button will be, and gives the browser a turn. The stages aren't counted
 * ahead: each takes a share of what is left, so the disc always grows and is never full too soon.
 */
export function stage(name) {
  performance.mark(`loading:${name}`);
  grown += (1 - grown) * SHARE;
  const disc = document.querySelector('.loading .grown');
  if (disc) {
    disc.style.transitionDuration = '0.9s';
    disc.style.transform = `scale(${grown.toFixed(3)})`;
  }
  return nextTurn();
}

/**
 * Says under the ring, in place of the hint, that the world is still on its way, with a button that asks for it
 * again (`again`); with no `news`, puts the hint back. The ring goes on turning all the while.
 */
export function stillWaiting(news, again) {
  const late = document.getElementById('still-waiting');
  if (!late) return;
  late.hidden = !news;
  document.getElementById('title-hint').hidden = Boolean(news);
  if (news) late.querySelector('button').onclick = again;
}

/** The world is built and its first frame drawn: it fades in over the picture, which goes once it has. */
export function showWorld() {
  document.body.classList.add('live');
  const canvas = document.getElementById('world');
  const disc = document.querySelector('.loading .grown');
  if (disc) disc.style.transform = 'scale(1)';
  const done = () => {
    document.querySelector('.view')?.remove();
    // Taken away rather than left unseen, so nothing goes on turning behind the game.
    document.getElementById('loading')?.remove();
  };
  canvas.addEventListener('transitionend', done, { once: true });
  // Where the fade is not drawn at all, or the page is hidden, the picture goes all the same.
  setTimeout(done, 2000);
}

/** The game is played: the drift finishes within a second, so the world stands square on the screen. */
export function leaveTitle() {
  const drift = document.querySelector('.stage')?.getAnimations()[0];
  if (!drift || drift.playState === 'finished') return;
  const left = drift.effect.getComputedTiming().endTime - Number(drift.currentTime ?? 0);
  drift.updatePlaybackRate(Math.max(1, left / 900));
}
