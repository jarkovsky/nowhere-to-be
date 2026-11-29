import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress } from '../src/ui/loadprogress.js';
import { STAGES } from '../src/ui/loading.js';
import { runInSlices, runToEnd } from '../src/core/slices.js';

const TOY = [
  { name: 'a', weight: 100 },
  { name: 'b', weight: 300 },
  { name: 'c', weight: 600 },
];

test('the stages are named once each and have weights that count', () => {
  const names = STAGES.map(stage => stage.name);
  assert.equal(new Set(names).size, names.length);
  for (const stage of STAGES) assert.ok(stage.weight > 0, stage.name);
  const progress = createProgress(STAGES);
  const ends = progress.ends();
  assert.ok(Math.abs(ends[ends.length - 1] - 1) < 1e-9, 'the last stage ends at the end of the trail');
  for (let i = 1; i < ends.length; i++) assert.ok(ends[i] > ends[i - 1]);
});

test('the car glides towards the end of the stage being built, and stops short of it', () => {
  const progress = createProgress(TOY);
  const first = progress.start(0);
  assert.ok(first.target > 0 && first.target < 0.1, `${first.target}`);
  assert.ok(first.duration > 0);
  const second = progress.done('a', 100);
  assert.ok(second.target > 0.1 && second.target < 0.4);
});

test('the car never goes back, however early or late the stages are finished', () => {
  for (const [name, speed] of [
    ['on time', () => 1],
    ['quick', () => 0.2],
    ['slow', () => 9],
    [
      'wildly uneven',
      (() => {
        let n = 0;
        return () => [0.1, 7, 0.3][n++ % 3];
      })(),
    ],
  ]) {
    const progress = createProgress(STAGES);
    let now = 0;
    let last = 0;
    const seen = plan => {
      assert.ok(plan.target >= last - 1e-9, `${name}: ${plan.target} after ${last}`);
      last = plan.target;
      // And the position at every moment between is forward as well.
      let before = progress.position(now);
      for (let t = 0; t <= 4000; t += 250) {
        const at = progress.position(now + t);
        assert.ok(at >= before - 1e-9, `${name}: position went back`);
        before = at;
      }
    };
    seen(progress.start(now));
    for (const stage of STAGES) {
      now += stage.weight * speed();
      seen(progress.done(stage.name, now));
    }
    now += 10;
    const end = progress.finish(now);
    assert.equal(end.target, 1);
    assert.ok(progress.position(now + end.duration) > 0.999);
  }
});

test('a stage that is skipped or reported twice does no harm', () => {
  const progress = createProgress(TOY);
  progress.start(0);
  const skipped = progress.done('b', 400);
  assert.ok(skipped.target > 0.4);
  const again = progress.done('a', 450);
  assert.ok(again.target >= skipped.target - 1e-9);
  assert.equal(progress.expectedNext() > 0, true);
});

test('on a slow device the stages are expected to take longer, so the car goes slower', () => {
  const fast = createProgress(STAGES);
  const slow = createProgress(STAGES);
  fast.start(0);
  slow.start(0);
  const [first, second] = STAGES;
  fast.done(first.name, 10);
  slow.done(first.name, 10);
  fast.done(second.name, 10 + second.weight);
  slow.done(second.name, 10 + second.weight * 4);
  assert.ok(slow.expectedNext() > fast.expectedNext() * 3);
});

test('slices run to the end at once, or with a wait between each', async () => {
  function* build() {
    const made = [];
    made.push(1);
    yield 'one';
    made.push(2);
    yield 'two';
    made.push(3);
    return made;
  }
  assert.deepEqual(runToEnd(build()), [1, 2, 3]);
  const waits = [];
  const made = await runInSlices(build(), async name => {
    await Promise.resolve();
    waits.push(name);
  });
  assert.deepEqual(made, [1, 2, 3]);
  assert.deepEqual(waits, ['one', 'two']);
});
