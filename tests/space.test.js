import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITER,
  LIMITER_TRIM,
  PLACES,
  REACH,
  createLimiter,
  createSpace,
  echoPlace,
  echoSend,
  impulse,
  placeSound,
} from '../src/core/space.js';
import { createRandom } from '../src/core/math.js';
import { fakeAudio } from './fakeaudio.js';

test('a sound in the world is quieter and duller the further off it is, and gone at the edge', () => {
  const listener = { x: 10, z: -20, yaw: 0.7 };
  let last = placeSound(listener, 10, -20);
  assert.ok(last.gain > 0.99 && Math.abs(last.pan) < 1e-9, 'right here it is as loud as it gets, in the middle');
  for (let distance = 2; distance <= REACH; distance += 2) {
    const where = placeSound(listener, 10 + distance * 0.6, -20 + distance * 0.8);
    assert.ok(Math.abs(where.distance - distance) < 1e-9);
    assert.ok(where.gain < last.gain && where.gain >= 0, `gain at ${distance}`);
    assert.ok(where.cutoff < last.cutoff && where.cutoff > 800, `cutoff at ${distance}`);
    last = where;
  }
  assert.equal(placeSound(listener, 10, -20 - REACH).gain, 0, 'nothing at the edge');
  assert.equal(placeSound(listener, 10, -20 - REACH * 3).gain, 0, 'nor beyond it');
  // Twice as far to be heard from, twice the distances.
  assert.ok(placeSound(listener, 10, 40, REACH * 2).gain > placeSound(listener, 10, 40).gain);
});

test('a sound sits to the side it is on for the way the camera looks', () => {
  for (let yaw = -Math.PI; yaw < Math.PI; yaw += 0.37) {
    const listener = { x: -3, z: 8, yaw };
    // The way the camera looks (a heading of 0 is along -z), and to its right.
    const ahead = [-Math.sin(yaw), -Math.cos(yaw)];
    const right = [Math.cos(yaw), -Math.sin(yaw)];
    const at = (forward, side) =>
      placeSound(listener, -3 + ahead[0] * forward + right[0] * side, 8 + ahead[1] * forward + right[1] * side);
    assert.ok(Math.abs(at(30, 0).pan) < 1e-9, 'dead ahead is in the middle');
    assert.ok(Math.abs(at(-30, 0).pan) < 1e-9, 'and so is right behind');
    assert.ok(at(0, 30).pan > 0.8 && at(0, 30).pan <= 1, 'to the right');
    assert.ok(Math.abs(at(0, -30).pan + at(0, 30).pan) < 1e-9, 'and as far to the left');
    assert.ok(at(30, 10).pan > 0 && at(30, 10).pan < at(30, 30).pan, 'more the further round');
    assert.ok(at(0, 1).pan < 0.2, 'something right beside is nearly in the middle');
    assert.ok(Math.abs(at(20, 12).gain - at(-20, -12).gain) < 1e-9, 'the side makes it no louder');
  }
  const here = { x: 0, z: 0, yaw: 0 };
  const [low, high] = [placeSound(here, 10, 0, REACH, 0), placeSound(here, 10, 0, REACH, 60)];
  assert.ok(high.pan < low.pan / 3, 'something flying nearly overhead is nearly in the middle');
  assert.ok(high.gain < low.gain && high.cutoff < low.cutoff, 'and is as far off as it is high');
});

test('the echo of each place is made in code: it rings for its length, dies away and differs in each ear', () => {
  for (const [name, place] of Object.entries(PLACES)) {
    const [left, right] = impulse(name, 24000, createRandom(7));
    assert.equal(left.length, Math.round(place.length * 24000));
    const energy = data => data.reduce((sum, v) => sum + v * v, 0);
    assert.ok(
      Math.abs(Math.sqrt((energy(left) + energy(right)) / 2) - place.level) < 1e-3,
      `${name} is as loud as it says`,
    );
    const half = left.length >> 1;
    assert.ok(energy(left.subarray(half)) < energy(left.subarray(0, half)) * 0.2, `${name} dies away`);
    assert.ok(Math.abs(left.at(-1)) === 0, `${name} ends on nothing`);
    assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite));
    assert.notDeepEqual(left.subarray(1000, 1040), right.subarray(1000, 1040), `${name} is not the same in both ears`);
    // The same again for the same dice.
    assert.deepEqual(impulse(name, 24000, createRandom(7))[0].subarray(0, 500), left.subarray(0, 500));
  }
  assert.ok(PLACES.tunnel.length > PLACES.wood.length * 3, 'a tunnel rings far longer than a wood');
  // A valley gives nothing back at first: its return comes from the far slope.
  const [valley] = impulse('valley', 24000, createRandom(7));
  assert.ok(valley.subarray(0, 24000 * 0.3).every(v => v === 0));
});

test('the place is the tunnel, the wood or the open valley, and each takes its share of a sound', () => {
  assert.equal(echoPlace(true, { woods: 1 }), 'tunnel');
  assert.equal(echoPlace(false, { woods: 0.8 }), 'wood');
  assert.equal(echoPlace(false, { woods: 0.2 }), 'valley');
  assert.equal(echoPlace(false, null), 'valley');
  for (const kind of ['engine', 'horn', 'call']) {
    assert.ok(echoSend('tunnel', kind) > echoSend('wood', kind), `${kind} rings most in a tunnel`);
    assert.ok(echoSend('tunnel', kind) <= 1 && echoSend('valley', kind) >= 0);
  }
  assert.equal(echoSend('valley', 'engine'), 0, 'the engine has no echo in the open');
  assert.equal(echoSend('nowhere', 'horn'), 0);
  assert.ok(
    echoSend('tunnel', 'engine') <= 0.15,
    'a steady engine note is coloured by an echo, so it is sent sparingly',
  );
});

test('a place rings the same on every visit', () => {
  const ring = () => {
    const audio = fakeAudio();
    const space = createSpace(audio.context, audio.out);
    space.set('tunnel', 0);
    space.touch(0);
    return audio.of('convolver')[0].buffer.getChannelData(0);
  };
  const [first, second] = [ring(), ring()];
  assert.deepEqual(first.subarray(0, 4000), second.subarray(0, 4000));
  // And each place has dice of its own, whichever is made first.
  const audio = fakeAudio();
  const space = createSpace(audio.context, audio.out);
  space.set('wood', 0);
  space.touch(0);
  space.set('tunnel', 1);
  space.touch(1);
  assert.deepEqual(audio.of('convolver')[1].buffer.getChannelData(0).subarray(0, 4000), first.subarray(0, 4000));
});

test('an echo exists only while something sounds in it, and is taken down after', () => {
  const audio = fakeAudio();
  const space = createSpace(audio.context, audio.out, { random: createRandom(3) });
  space.prepare();
  audio.run(5, now => space.update(now));
  assert.equal(audio.of('convolver').length, 0, 'none while nothing has sounded');
  assert.equal(space.live, 0);

  space.set('tunnel', audio.context.currentTime);
  audio.run(2, now => space.update(now));
  assert.equal(audio.of('convolver').length, 0, 'being in a tunnel makes none either');

  space.touch(audio.context.currentTime);
  const [convolver] = audio.of('convolver');
  assert.equal(convolver.normalize, false);
  assert.equal(convolver.buffer.length, Math.round(PLACES.tunnel.length * audio.context.sampleRate));
  assert.ok(space.bus.into.has(convolver), 'what is sent goes into it');
  assert.ok(audio.reaching().includes(convolver), 'and it is heard');
  audio.run(30, now => {
    space.touch(now);
    space.update(now);
  });
  assert.equal(audio.of('convolver').length, 1, 'half a minute of sound costs no more');

  // Out of the tunnel, with a horn in the open: the tunnel's rings out, the valley's begins.
  space.set('valley', audio.context.currentTime);
  assert.ok(!space.bus.into.has(convolver), 'nothing more goes into the tunnel');
  space.touch(audio.context.currentTime);
  assert.equal(audio.of('convolver').length, 2);
  assert.equal(space.live, 2);
  audio.run(PLACES.tunnel.length + 1.5, now => space.update(now));
  assert.equal(space.live, 1, 'the tunnel has rung out');
  assert.ok(!audio.reaching().includes(convolver));

  audio.run(8, now => space.update(now));
  assert.equal(space.live, 0, 'and after a while of quiet, so has the valley');
  assert.equal(space.bus.into.size, 0);
  assert.equal(audio.reaching().filter(entry => entry.kind === 'convolver').length, 0);
});

test('everything leaves through a limiter that holds the peaks and leaves quiet play alone', () => {
  const audio = fakeAudio();
  const limiter = createLimiter(audio.context, audio.out);
  const [compressor] = audio.of('compressor');
  assert.equal(limiter.input, compressor);
  for (const [name, value] of Object.entries(LIMITER)) assert.equal(compressor[name].value, value, name);
  assert.ok(LIMITER.threshold < -3 && LIMITER.threshold > -20, 'well above ordinary play, under full scale');
  assert.ok(LIMITER.ratio >= 10 && LIMITER.attack <= 0.01);
  assert.equal(limiter.trim.gain.value, LIMITER_TRIM);
  assert.ok(LIMITER_TRIM < 1 && LIMITER_TRIM > 0.5, 'the make-up gain is taken off again');
  assert.ok(compressor.into.has(limiter.trim) && limiter.trim.into.has(audio.out));
});
