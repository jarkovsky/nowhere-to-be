// The files a page can't begin without are asked for until they are here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInsisting } from '../src/core/insist.js';

const settle = async () => {
  for (let k = 0; k < 20; k++) await Promise.resolve();
};

/** Something to fetch whose every try is answered by hand. */
function asked() {
  const tries = [];
  return { tries, load: options => new Promise((come, fail) => tries.push({ come, fail, ...options })) };
}

test('a file is asked for again after 2, 5, 10 and then every 20 seconds, and the player is told after the third try', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const warned = t.mock.method(console, 'warn', () => {});
  const insisting = createInsisting();
  const news = [];
  insisting.listen(what => news.push(what));
  const { tries, load } = asked();
  const got = insisting.get(load);
  for (const [count, pause] of [2000, 5000, 10000, 20000, 20000].entries()) {
    assert.equal(tries.length, count + 1);
    tries[count].fail(new TypeError('Failed to fetch'));
    await settle();
    assert.deepEqual(news, count < 2 ? [] : [{ answered: false }], `after ${count + 1} tries`);
    t.mock.timers.tick(pause - 1);
    await settle();
    assert.equal(tries.length, count + 1, `not before ${pause} ms`);
    t.mock.timers.tick(1);
    await settle();
  }
  tries.at(-1).come('the world');
  assert.equal(await got, 'the world');
  assert.deepEqual(news, [{ answered: false }, null], 'and it is taken back once the file is here');
  assert.equal(warned.mock.callCount(), 5);
});

test('a try that goes quiet is given up, one that is only slow is not, and the button has the next made at once', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(console, 'warn', () => {});
  const insisting = createInsisting();
  const { tries, load } = asked();
  const got = insisting.get(load);
  for (let k = 0; k < 5; k++) {
    t.mock.timers.tick(14000);
    tries[0].heard();
  }
  await settle();
  assert.ok(!tries[0].signal.aborted);
  t.mock.timers.tick(15000);
  await settle();
  assert.ok(tries[0].signal.aborted);
  assert.equal(tries.length, 1);
  insisting.now();
  await settle();
  assert.equal(tries.length, 2);
  // While a try is on its way the button changes nothing.
  insisting.now();
  await settle();
  assert.equal(tries.length, 2);
  tries[1].come(1);
  assert.equal(await got, 1);
});

test('where the server answers that it has no such file, the page is told so: another game has been published', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(console, 'warn', () => {});
  const insisting = createInsisting();
  const { tries, load } = asked();
  insisting.get(load);
  for (let k = 0; k < 3; k++) {
    tries[k].fail(Object.assign(new Error('404'), { status: 404 }));
    await settle();
    insisting.now();
    await settle();
  }
  const news = [];
  insisting.listen(what => news.push(what));
  assert.deepEqual(news, [{ answered: true }], 'whoever listens late is told as well');
});
