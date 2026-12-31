// Loads the page again when the game has been published anew and the open page can't go on with what is there now
// (see the stamps in world/landpacks.js): once for each such difference and no more, only when another page is really
// there to be had, and with a note of where the player was for the new page to go on from. No Three.js here, so it can be tested on its own.

/** Where the note and what was already tried are kept: for as long as the tab is open, and by no other. */
const KEY = 'nowhere-to-be-renewal';
/** How long the new page is waited for, in ms. */
const PATIENCE = 10000;

/** The page's own script, by its name in the page: another version of the game has another. */
const ownScript = () => document.querySelector('script[type="module"][src]')?.getAttribute('src') ?? '';

/**
 * The page as it is served now, past anything the browser has kept, which has it kept for the reload; or null if what
 * comes isn't this game, but the page some networks answer everything with until one signs in.
 */
async function servedPage() {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), PATIENCE);
  try {
    const response = await fetch(location.href, { cache: 'reload', signal: stop.signal });
    const page = response.ok ? await response.text() : '';
    return page.includes('id="world"') ? page : null;
  } finally {
    clearTimeout(timer);
  }
}

/** `storage` is the tab's own (sessionStorage), or null where there is none: then the page is never loaded again. */
export function createRenewal({
  storage,
  script = ownScript,
  served = servedPage,
  reload = () => location.reload(),
} = {}) {
  const read = () => {
    try {
      const { tried = [], back = null } = JSON.parse(storage?.getItem(KEY) ?? '{}');
      return { tried: Array.isArray(tried) ? tried : [], back };
    } catch {
      return { tried: [], back: null };
    }
  };
  const write = kept => {
    try {
      storage.setItem(KEY, JSON.stringify(kept));
      return true;
    } catch {
      return false;
    }
  };

  // Taken once: loaded again by hand, the game starts as it always does.
  const { tried, back } = read();
  if (back) write({ tried, back: null });

  return {
    /** The note the page before this one left, or null. */
    back,
    /**
     * Whether loading the page again would help with the difference called `why`: not if it was tried, nor while the
     * very same page is served. Null if that can't be told just now, as when the connection is gone.
     */
    async ready(why) {
      if (!storage || read().tried.includes(why)) return false;
      try {
        const page = await served();
        const own = script();
        return page ? Boolean(own) && !page.includes(own) : null;
      } catch {
        return null;
      }
    },
    /** Loads the page again for `why`, leaving it the note `note`. False if that can't be written down, as it could then go on for ever. */
    go(why, note) {
      if (!storage || !write({ tried: [...read().tried, why], back: note })) return false;
      reload();
      return true;
    },
  };
}
