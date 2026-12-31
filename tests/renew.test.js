// Loading the page again for a newer game: once for each difference, and only when there is another page to be had.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRenewal } from '../src/core/renew.js';

/** A tab: what it keeps, the page it is served, and the page it has open. */
function tab(page = 'main-1.js') {
  const kept = new Map();
  const it = { page, served: async () => `<script type="module" src="${it.now}"></script>`, now: page, loads: 0 };
  const storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  it.storage = storage;
  /** The page as it is once loaded. */
  it.open = () => {
    const own = it.now;
    return createRenewal({
      storage: it.storage,
      script: () => own,
      served: () => it.served(),
      reload: () => it.loads++,
    });
  };
  return it;
}

test('a page is loaded again for a newer game, and goes on from the note, once', async () => {
  const it = tab();
  const old = it.open();
  assert.equal(old.back, null);
  assert.equal(await old.ready('swamp a b'), false, 'the very same page is served: loading it would change nothing');
  it.now = 'main-2.js';
  assert.equal(await old.ready('swamp a b'), true);
  assert.equal(old.go('swamp a b', { at: { x: 1 } }), true);
  assert.equal(it.loads, 1);
  const next = it.open();
  assert.deepEqual(next.back, { at: { x: 1 } });
  assert.equal(it.open().back, null, 'loaded again by hand it starts as ever');
});

test('a page that meets the same difference again is not loaded again', async () => {
  const it = tab();
  const old = it.open();
  it.now = 'main-2.js';
  assert.ok((await old.ready('swamp a b')) && old.go('swamp a b', {}));
  const next = it.open();
  it.now = 'main-3.js';
  assert.equal(await next.ready('swamp a b'), false);
  // Another difference, after another publish, is another matter.
  assert.equal(await next.ready('swamp b c'), true);
});

test('a page is not loaded again when the new one can not be had, or it could go on for ever', async () => {
  const it = tab();
  const old = it.open();
  it.now = 'main-2.js';
  it.served = async () => null;
  assert.equal(await old.ready('swamp a b'), null);
  it.served = async () => {
    throw new Error('offline');
  };
  assert.equal(await old.ready('swamp a b'), null, 'it may be had later');
  it.served = async () => '<html></html>';
  it.storage = null;
  assert.equal(await it.open().ready('swamp a b'), false);
  it.storage = {
    getItem: () => 'nonsense',
    setItem() {
      throw new Error('full');
    },
  };
  const full = it.open();
  assert.equal(full.go('swamp a b', {}), false);
  assert.equal(it.loads, 0);
});
