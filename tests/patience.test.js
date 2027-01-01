import { test } from 'node:test';
import assert from 'node:assert/strict';
import { patiently } from '../src/core/patience.js';

/** What `patiently` gives for something that comes after `after` ms, when something is heard every `every` ms until `until`, and when it gives it. */
async function waited(t, { after, every = Infinity, until = Infinity }) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let time = 0;
  let heard = 0;
  let given = null;
  const coming = new Promise(resolve => setTimeout(resolve, after, true));
  patiently(coming, () => heard, { now: () => time }).then(what => (given = { what, at: time }));
  while (!given && time < 120000) {
    time += 500;
    if (time % every === 0 && time <= until) heard = time;
    t.mock.timers.tick(500);
    await new Promise(resolve => setImmediate(resolve));
  }
  t.mock.timers.reset();
  return given;
}

test('what comes in time is waited for', async t => {
  assert.deepEqual(await waited(t, { after: 4000 }), { what: true, at: 4000 });
});

test('a connection that is only slow is waited for as long as something still comes', async t => {
  assert.deepEqual(await waited(t, { after: 40000, every: 1000 }), { what: true, at: 40000 });
});

test('nobody is kept waiting for long once nothing comes any more, nor for ever by a trickle', async t => {
  assert.deepEqual(await waited(t, { after: 90000 }), { what: false, at: 15000 });
  assert.deepEqual(await waited(t, { after: 90000, every: 1000, until: 10000 }), { what: false, at: 25000 });
  assert.deepEqual(await waited(t, { after: 90000, every: 1000 }), { what: false, at: 60000 });
});
