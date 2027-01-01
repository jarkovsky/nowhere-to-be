// The files a page can't begin without: what is asked for here is asked for until it is here. A connection that is
// gone or has gone quiet is tried again by itself, after a little while and then less often, and at once when the
// browser says it is back or somebody presses the button. Once it has taken a few tries, whoever listens is told, so
// the title can say so (see stillWaiting in ui/title.js). No Three.js here, so it can be tested on its own.

/** How long after each try that came to nothing the next is made, in ms: the last of them from then on. */
const AGAIN = [2000, 5000, 10000, 20000];
/** After this many tries the player is told. */
const TOLD = 3;
/** A try nothing has come of for this long, in ms, is given up: a connection can go quiet without ever saying so. One that is only slow is let come. */
const QUIET = 15000;

export function createInsisting({ again = AGAIN, told = TOLD, quiet = QUIET } = {}) {
  /** What is still to come: how often each was tried, whether the server answered and hadn't got it, and what ends the pause it is in. */
  const coming = new Set();
  let listener = () => {};
  let telling = null;

  /** Tells the listener whenever there is something else to tell. */
  function tell() {
    const late = [...coming].filter(one => one.tries >= told);
    const now = late.length ? (late.some(one => one.answered) ? 'answered' : 'late') : null;
    if (now === telling) return;
    telling = now;
    listener(now && { answered: now === 'answered' });
  }

  /** One try, given up once it has gone quiet. */
  function attempt(load) {
    return new Promise((done, fail) => {
      const stop = new AbortController();
      let timer;
      const heard = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          fail(new Error(`nothing came for ${quiet / 1000} s`));
          stop.abort();
        }, quiet);
      };
      heard();
      load({ signal: stop.signal, heard })
        .then(done, fail)
        .finally(() => clearTimeout(timer));
    });
  }

  return {
    /** What `load({ signal, heard })` gives in the end, however many tries that takes. `heard` is to be called whenever something has come. */
    async get(load) {
      const one = { tries: 0, answered: false, go: null };
      coming.add(one);
      for (;;) {
        try {
          const got = await attempt(load);
          coming.delete(one);
          tell();
          return got;
        } catch (error) {
          one.tries++;
          one.answered = Boolean(error.status);
          console.warn('A file the game starts from has not come, and is asked for again:', error);
          tell();
          await new Promise(resolve => {
            const timer = setTimeout(resolve, again[Math.min(one.tries, again.length) - 1]);
            one.go = () => {
              clearTimeout(timer);
              resolve();
            };
          });
          one.go = null;
        }
      }
    },
    /** Has whatever is waiting for its next try tried now. */
    now() {
      for (const one of coming) one.go?.();
    },
    /**
     * Has `tell(news)` called once something has taken a few tries, and with null when all of it has come. `answered`
     * is set when the server was reached and hadn't got it: the page is of a game published before, and is to be loaded again.
     */
    listen(tell) {
      listener = tell;
      if (telling) listener({ answered: telling === 'answered' });
    },
  };
}

/** The page's own. */
export const firstFiles = createInsisting();
if (typeof window !== 'undefined') window.addEventListener?.('online', () => firstFiles.now());
