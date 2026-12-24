import test from 'node:test';
import assert from 'node:assert/strict';
import { ICE_HULL } from '../src/core/ferry.js';
import { APART, LEVELS, SWELL, createShipSound, iceShare, shipShares } from '../src/core/shipsound.js';

const STEP = 1 / 60;

/** Just enough of Web Audio to follow what the ship's sounds make, how they swell and what they let go of. */
function fakeAudio() {
  const live = new Set();
  const made = [];
  const param = () => ({
    value: 0,
    calls: [],
    setValueAtTime(value, at) {
      this.calls.push({ value, at, how: 'set' });
    },
    linearRampToValueAtTime(value, at) {
      this.calls.push({ value, at, how: 'ramp' });
    },
    setTargetAtTime(value, at, time) {
      this.calls.push({ value, at, time, how: 'glide' });
    },
    cancelScheduledValues() {},
  });
  const node = kind => {
    const entry = {
      kind,
      into: new Set(),
      gain: param(),
      frequency: param(),
      playbackRate: param(),
      Q: param(),
      connect(to) {
        this.into.add(to);
        return to;
      },
      disconnect() {
        this.into.clear();
      },
      start() {
        live.add(this);
      },
      stop(at) {
        this.end = at;
      },
    };
    made.push(entry);
    return entry;
  };
  const context = {
    currentTime: 0,
    createGain: () => node('gain'),
    createBiquadFilter: () => node('filter'),
    createOscillator: () => node('oscillator'),
    createBufferSource: () => node('source'),
  };
  const out = node('out');
  return {
    context,
    out,
    made,
    live,
    run(seconds, each = () => {}) {
      for (let t = 0; t < seconds; t += STEP) {
        context.currentTime += STEP;
        for (const source of [...live]) {
          if (source.end === undefined || source.end > context.currentTime) continue;
          live.delete(source);
          source.onended?.();
        }
        each();
      }
    },
    heard: () => made.filter(entry => entry.into.has(out)),
  };
}
const setup = () => {
  const audio = fakeAudio();
  return { audio, sound: createShipSound(audio.context, audio.out, { deep: {}, noise: {} }) };
};
/** The ship sailing north from the middle of the world, its bow at z = -27. */
const hull = { x: 0, z: 0, heading: 0, speed: 8 };

test('the hum is heard by the ship and the wash behind it, softer the further off, and nothing from far away', () => {
  assert.equal(ICE_HULL.halfLength, 27);
  assert.equal(ICE_HULL.halfBeam, 8.4);
  const aboard = shipShares(hull, 0, -20);
  assert.equal(aboard.hum, 1);
  assert.ok(aboard.wash > 0.4 && aboard.wash < shipShares(hull, 0, 40).wash, 'the water is loudest astern');
  for (let d = 10; d < 300; d += 10) {
    const [nearer, further] = [shipShares(hull, d, 0), shipShares(hull, d + 10, 0)];
    assert.ok(further.hum <= nearer.hum && further.wash <= nearer.wash);
  }
  assert.deepEqual(shipShares(hull, 300, 0), { way: 1, hum: 0, wash: 0 });
  const moored = shipShares({ ...hull, speed: 0 }, 0, -20);
  assert.ok(moored.hum > 0 && moored.hum < 0.5 && moored.wash === 0, 'at the quay it only idles');
  assert.ok(iceShare(10, 5) > iceShare(60, 5) && iceShare(10, 9) > iceShare(10, 3) && iceShare(150, 9) === 0);
});

test('it swells from silence, costs nothing more while it goes on steadily, and is let go of once the ship is away or it is muted', () => {
  const { audio, sound } = setup();
  audio.run(1, () => sound.update(hull, 900, 900));
  audio.run(1, () => sound.update(null));
  assert.equal(audio.made.length, 1, 'nothing at all from far off');
  audio.run(1, () => sound.update(hull, 0, -20));
  const [hum, wash] = audio.heard();
  for (const { gain } of [hum, wash]) {
    assert.equal(gain.value, 0);
    assert.ok(gain.calls[0].how === 'glide' && gain.calls[0].time >= 0.5, 'gently');
  }
  const [made, calls] = [audio.made.length, hum.gain.calls.length];
  audio.run(60, () => sound.update(hull, 0, -20));
  assert.equal(audio.made.length, made);
  assert.equal(hum.gain.calls.length, calls);
  audio.run(6, () => sound.update(null));
  assert.equal(audio.live.size, 0);
  assert.equal(audio.heard().length, 0);
});

test('the ice sounds the moment a floe breaks, one soft sound at a time, and never without one', () => {
  const { audio, sound } = setup();
  const starts = [];
  // A floe every tenth of a second, as under way.
  let k = 0;
  audio.run(60, () => {
    if (k++ % 6) return;
    if (sound.breaks(12, 5)) starts.push(audio.context.currentTime);
  });
  assert.ok(starts.length > 60 && starts.length < 60 / APART.least, `${starts.length} in a minute`);
  assert.ok(starts.every((t, i) => !i || t - starts[i - 1] >= APART.least));
  for (const { gain } of audio.made.filter(entry => entry.gain.calls.some(call => call.how === 'ramp'))) {
    const [from, to, away] = gain.calls;
    assert.ok(from.value === 0 && to.at - from.at >= SWELL - 1e-9, 'none starts with a snap');
    assert.ok(to.value <= LEVELS.crack && away.value === 0);
  }
  audio.run(3);
  assert.equal(audio.live.size, 0, 'all let go of');
  assert.equal(audio.heard().length, 0);
  const before = audio.made.length;
  assert.equal(sound.breaks(400, 9), false, 'too far off');
  audio.run(20, () => sound.update(null));
  assert.equal(audio.made.length, before, 'no ice breaks, none is heard');
});
