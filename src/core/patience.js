// How long somebody is kept waiting for something that comes over the connection: for as long as anything still
// comes, and not for long once nothing does. Used while the paper is over the picture (see takeTo in game.js).

/** Once nothing has come for this long, in ms, it is waited for no longer; and not for longer than this in all, however it trickles. */
const QUIET = 15000;
const MOST = 60000;

/**
 * What `coming` resolves to, or false once it has been waited for long enough. `heard()` is when something last came
 * over the connection, by the clock of `now()`, in ms.
 */
export function patiently(coming, heard, { quiet = QUIET, most = MOST, now = () => performance.now() } = {}) {
  const from = now();
  let timer;
  const enough = new Promise(resolve => {
    const look = () => {
      const left = Math.min(from + most, Math.max(from, heard()) + quiet) - now();
      if (left <= 0) resolve(false);
      else timer = setTimeout(look, left);
    };
    look();
  });
  return Promise.race([coming, enough]).finally(() => clearTimeout(timer));
}
