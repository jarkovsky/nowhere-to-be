// When the places far from the start are built and shown, on a device that is slow to do either: the
// clock is a made-up one, which goes on by what each piece of work is taken to cost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AT_ONCE, createArrivals } from '../src/world/arrivals.js';
import { COMING, THERE } from '../src/world/farbuild.js';
import { NEAR, createLater } from '../src/world/later.js';

/** What there is to do for a place on a laptop, in ms: building it, putting its shapes in short, and sending it. The largest take six times as long. */
const COST = { build: 45, short: 8, send: 3 };
const noLands = { room: () => Infinity, waiting: () => false, near() {}, step() {} };

/** The places along a way of `length` metres, one every `apart`, either side of it. */
const alongTheWay = (length, apart) =>
  Array.from({ length: Math.floor(length / apart) }, (_, i) => ({
    name: `place ${i}`,
    x: (i % 2 ? 1 : -1) * 40,
    z: -900 - i * apart,
    radius: 30,
    heavy: i % 7 === 3,
  }));

/**
 * Drives along the way at `speed` on a device `slower` than the laptop, that takes `spent` ms to work out a frame
 * and draws `fps` of them a second. Gives how far off each place was when it could be bumped into and when it
 * was seen, the longest frame, and the share of the frames that were late.
 */
async function drive({ places, speed, slower, spent, fps, farLands = noLands, sender = {}, shown }) {
  let now = 0;
  const car = { x: 0, z: 0, speed, heading: 0 };
  const [solid, seen] = [{}, {}];
  function* work(ms) {
    for (let left = ms * slower; left > 0; left -= slower) {
      now += slower;
      yield;
    }
  }
  const later = createLater((root, added, away) => {
    solid[root.name] = away(car.x, car.z);
    arrivals.add(root, away);
  });
  const costs = {};
  for (const { heavy, ...place } of places) {
    costs[place.name] = heavy ? 6 : 1;
    const root = {
      name: place.name,
      set visible(on) {
        if (on) seen[place.name] ??= Math.hypot(place.x - car.x, place.z - car.z) - place.radius;
      },
    };
    later.add({
      ...place,
      near: NEAR,
      *build() {
        yield* work(COST.build * costs[place.name]);
        return { root };
      },
    });
  }
  const arrivals = createArrivals({
    later,
    farLands,
    sender: {
      goOn() {},
      full: () => false,
      *meeting() {},
      sending: root => work(COST.send * costs[root.name]),
      ...sender,
    },
    letGo: root => work(COST.short * costs[root.name]),
    compile: async () => {},
    shown,
    clock: () => now,
  });
  const end = Math.min(...places.map(({ z }) => z));
  let [frames, late, longest] = [0, 0, 0];
  for (; car.z > end; frames++) {
    const began = now;
    arrivals.near(car);
    now += spent;
    arrivals.goOn({ car, driving: true, began, settling: frames < 2 * fps });
    const took = now - began;
    if (frames) longest = Math.max(longest, took);
    if (took > 1000 / fps + 1) late++;
    // A late frame waits for the screen to be drawn again.
    const refresh = 1000 / 60;
    const until = Math.max(1000 / fps, Math.ceil(took / refresh - 0.01) * refresh);
    car.z -= (speed * until) / 1000;
    now = began + until;
    await new Promise(resolve => setImmediate(resolve));
  }
  return { solid, seen, longest, late: late / frames };
}

test('nothing is bumped into before it is seen, on a device a quarter as fast as a laptop', async () => {
  const places = alongTheWay(4000, 60);
  for (const speed of [15, 36]) {
    const { solid, seen, late } = await drive({ places, speed, slower: 4, spent: 14, fps: 40 });
    const nearest = Math.min(...places.map(({ name }) => seen[name] ?? -Infinity));
    assert.ok(nearest > 60, `at ${speed} m/s one is seen ${Math.round(nearest)} m off`);
    assert.ok(places.every(({ name }) => solid[name] >= AT_ONCE - 10));
    assert.ok(late < 0.35, `at ${speed} m/s ${Math.round(late * 100)}% of the frames are late`);
  }
});

test('what is built while the frames just fit does not make them all late', async () => {
  // A frame takes 12 of its 16.7 ms: one that is late for what was built in it must not make room for more.
  const { seen, late } = await drive({ places: alongTheWay(4000, 40), speed: 25, slower: 3, spent: 12, fps: 60 });
  assert.ok(Object.values(seen).every(away => away > 300));
  assert.ok(late < 0.04, `${Math.round(late * 100)}% of the frames are late`);
});

test('a frame that has taken longer than the others gets no more built in it', async () => {
  // One in ten draws a wide shadow map again, which takes it just past half of its time.
  for (const usual of [6, 7]) {
    let [now, began] = [0, 0];
    const got = { usual: 0, longer: 0 };
    const farLands = {
      ...noLands,
      room: () => 300,
      waiting: () => true,
      step(x, z, budget) {
        const kind = now - began > usual + 1 ? 'longer' : 'usual';
        got[kind] = Math.max(got[kind], budget);
      },
    };
    const sender = { goOn() {}, full: () => false };
    const arrivals = createArrivals({ later: createLater(), farLands, sender, clock: () => now });
    for (let i = 0; i < 400; i++) {
      began = (i * 1000) / 60;
      now = began + (i % 10 ? usual : 9);
      arrivals.goOn({ car: { x: 0, z: 0, speed: 15, heading: 0 }, driving: true, began });
    }
    assert.ok(got.longer <= got.usual, `${got.longer} ms in a long frame, ${got.usual} in the others`);
    assert.ok(got.longer <= 2, `${got.longer} ms are built after 9 ms of drawing`);
  }
});

test('a place that cannot be sent in time is shown all the same before the car is upon it', async () => {
  const places = alongTheWay(1500, 300);
  const never = {
    *sending() {
      for (;;) yield;
    },
    full: () => true,
  };
  const { seen } = await drive({ places, speed: 20, slower: 1, spent: 4, fps: 60, sender: never });
  for (const { name } of places) assert.ok(seen[name] > AT_ONCE - 20, `${name} is seen ${seen[name]} m off`);
});

test('a far land the car is heading for is built from the point ahead that is near enough to it', async () => {
  // As farbuild.js has it: nothing to do until the point asked about is near enough.
  const [mouth, built] = [-2400, []];
  const far = z => z - mouth;
  const farLands = {
    ...noLands,
    room: (x, z) => (far(z) < COMING ? far(z) - THERE : Infinity),
    waiting: (x, z) => far(z) < COMING,
    step: (x, z) => built.push([far(z), far(here.z)]),
  };
  const here = { x: 0, z: mouth + COMING + 90, speed: 36, heading: 0 };
  const arrivals = createArrivals({ later: createLater(), farLands, sender: { goOn() {}, full: () => false } });
  arrivals.goOn({ car: here, driving: true, began: performance.now() });
  assert.equal(built.length, 1);
  assert.ok(built[0][0] < COMING && built[0][1] > COMING, 'the car itself is still too far off');
});

test('it is told of each place that comes into the picture, once, for the shadows of it to be drawn', async () => {
  const places = alongTheWay(1500, 100);
  let told = 0;
  const { seen } = await drive({ places, speed: 20, slower: 1, spent: 4, fps: 60, shown: () => told++ });
  assert.equal(told, Object.keys(seen).length);
  assert.equal(told, places.length);
});

test('a place whose shaders fail to compile is shown too', async () => {
  const root = { visible: true };
  const sender = { goOn() {}, full: () => false, *meeting() {}, *sending() {} };
  const arrivals = createArrivals({
    later: createLater(),
    farLands: noLands,
    sender,
    *letGo() {
      yield;
    },
    compile: () => Promise.reject(new Error('lost')),
  });
  arrivals.add(root, () => 300);
  assert.equal(root.visible, false);
  for (let i = 0; i < 40 && !root.visible; i++) {
    arrivals.near({ x: 0, z: 0 });
    arrivals.goOn({ car: { x: 0, z: 0, speed: 0, heading: 0 }, driving: true, began: performance.now() });
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.equal(root.visible, true);
  assert.deepEqual(arrivals.hidden(), []);
});

test('a frame is built in for longer when fewer are asked for, and for no longer than before from the first of more', () => {
  const budgets = [];
  // A land that is overdue: only then is a frame given more when there is more of it, and the ordinary share is the same at any pace (see shareOf).
  const farLands = { ...noLands, room: () => -1, waiting: () => true, step: (x, z, budget) => budgets.push(budget) };
  let now = 0;
  const arrivals = createArrivals({
    later: createLater(),
    farLands,
    sender: { goOn() {}, full: () => false },
    clock: () => now,
  });
  /** The most a frame is given of `count` that come `every` ms, each with 11 ms of its own work. */
  const most = (count, every) => {
    budgets.length = 0;
    for (let i = 0; i < count; i++) {
      const began = now;
      now += 11;
      arrivals.goOn({ car: { x: 0, z: 0, speed: 0, heading: 0 }, driving: true, began, every });
      now = began + every;
    }
    return Math.max(...budgets);
  };
  const FULL = 1000 / 60;
  const usual = most(60, FULL);
  assert.ok(usual <= FULL - 11, `${usual} ms`);
  assert.ok(most(3, FULL * 2) > usual * 1.5);
  assert.ok(most(3, FULL) <= usual + 0.01);
});

test('a far land that is let go of before it is in the picture never is, and nothing is done for it any more', async () => {
  const turn = () => new Promise(resolve => setImmediate(resolve));
  const at = { x: 0, z: 0, speed: 0, heading: 0 };
  // Let go of before anything is done for it, while its shaders are compiled, with them half asked after, and half sent.
  for (const stage of ['added', 'compiling', 'meeting', 'sending']) {
    let [compiled, done, shown] = [() => {}, 0, 0];
    const asked = [];
    function* half(root, during) {
      while (root.name === 'left' && stage === during) yield done++;
    }
    const arrivals = createArrivals({
      later: createLater(),
      farLands: noLands,
      sender: {
        goOn() {},
        full: () => done > 0,
        meeting: root => half(root, 'meeting'),
        sending: root => half(root, 'sending'),
      },
      *letGo() {},
      shown: () => shown++,
      compile({ name }) {
        asked.push(name);
        return name === 'left' ? new Promise(resolve => (compiled = resolve)) : Promise.resolve();
      },
    });
    const goOn = async times => {
      for (let i = 0; i < times; i++) {
        arrivals.near(at);
        arrivals.goOn({ car: at, driving: true, began: performance.now() });
        await turn();
      }
    };
    const [left, again] = [{ name: 'left' }, { name: 'again' }];
    // A far land is sent as it is built, and only what doesn't return is sent from here.
    arrivals.add(left, () => 500, stage !== 'sending');
    if (stage !== 'added') await goOn(3);
    if (stage === 'meeting' || stage === 'sending') {
      compiled();
      await goOn(6);
      assert.ok(done > 0);
    }
    arrivals.forget(left);
    arrivals.forget(left);
    assert.deepEqual(arrivals.hidden(), []);
    // The land that comes back is another one, and is shown with nothing of the first in its way.
    done = 0;
    arrivals.add(again, () => 500, true);
    await goOn(4);
    assert.deepEqual([left.visible, again.visible, done], [false, true, 0], stage);
    assert.equal(shown, 1, 'the shadows are drawn again for the one that is shown');
    assert.deepEqual(asked, stage === 'added' ? ['again'] : ['left', 'again'], stage);
    // Nor are its shaders waited for when all must be there.
    const slow = setTimeout(() => assert.fail(`${stage}: waited for`), 1000);
    await arrivals.hurry(at);
    clearTimeout(slow);
    compiled();
    await goOn(4);
    assert.equal(left.visible, false);
  }
});
