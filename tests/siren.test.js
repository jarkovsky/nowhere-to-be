import test from 'node:test';
import assert from 'node:assert/strict';
import { PATTERNS, VOICES, createSiren, passingShare, patternWave } from '../src/core/siren.js';
import { RESPONDERS } from '../src/core/journal.js';

const STEP = 1 / 60;

/** Just enough of Web Audio to follow what a siren makes, starts, stops and lets go of. */
function fakeAudio() {
  const live = new Set();
  const made = [];
  const param = () => ({
    value: 0,
    targets: [],
    setTargetAtTime(value, at, time) {
      this.targets.push({ value, at, time });
    },
    cancelScheduledValues() {},
  });
  const node = kind => {
    const entry = {
      kind,
      into: new Set(),
      gain: param(),
      frequency: param(),
      detune: param(),
      Q: param(),
      connect(to) {
        this.into.add(to);
        return to;
      },
      disconnect() {
        this.into.clear();
      },
    };
    made.push(entry);
    return entry;
  };
  const context = {
    currentTime: 0,
    createGain: () => node('gain'),
    createBiquadFilter: () => node('filter'),
    createPeriodicWave: () => ({}),
    createOscillator: () =>
      Object.assign(node('oscillator'), {
        setPeriodicWave() {},
        start() {
          live.add(this);
        },
        stop(at) {
          this.end = at;
        },
      }),
  };
  const out = node('out');
  return {
    context,
    out,
    made,
    live,
    /** Lets `seconds` go by, calling `each` every frame, with the oscillators that end on the way ending. */
    run(seconds, each) {
      for (let t = 0; t < seconds; t += STEP) {
        context.currentTime += STEP;
        for (const oscillator of [...live]) {
          if (oscillator.end > context.currentTime) continue;
          if (oscillator.end === undefined) continue;
          live.delete(oscillator);
          oscillator.onended?.();
        }
        each();
      }
    },
    /** The nodes that still play into the output. */
    heard: () => made.filter(entry => entry.into.has(out)),
  };
}

test('every first responder has a siren of its own, no two alike', () => {
  assert.deepEqual(Object.keys(VOICES).sort(), [...RESPONDERS].sort());
  const voices = Object.values(VOICES).map(voice => JSON.stringify(voice));
  assert.equal(new Set(voices).size, voices.length);
  for (const { pattern, horn } of Object.values(VOICES)) {
    assert.ok(PATTERNS[pattern] && PATTERNS[horn]);
    assert.notEqual(pattern, horn, 'the horn changes the tone');
  }
});

test('the wail, the yelp and the two-tone keep to the pitches of a siren and come round without a jump', () => {
  for (const [name, pattern] of Object.entries(PATTERNS)) {
    const { real, imag, mean } = patternWave(pattern);
    const hertz = Array.from({ length: 400 }, (_, i) => {
      let cents = mean;
      for (let k = 1; k < real.length; k++) {
        const a = (2 * Math.PI * k * i) / 400;
        cents += real[k] * Math.cos(a) + imag[k] * Math.sin(a);
      }
      return 720 * 2 ** (cents / 1200);
    });
    assert.ok(Math.min(...hertz) > 420 && Math.max(...hertz) < 1100, `${name}: ${Math.min(...hertz)}`);
    assert.ok(Math.max(...hertz) / Math.min(...hertz) > 1.25, `${name} is heard to go up and down`);
    // No faster than a slide between two notes, even from the end of the pattern to its start.
    const jump = Math.max(...hertz.map((v, i) => Math.abs(1200 * Math.log2(v / hertz.at(i - 1)))));
    assert.ok(jump < 60, `${name} jumps ${jump.toFixed(0)} cents`);
  }
});

test('a siren makes its sound as it starts, nothing more while it sounds, and lets it all go once it is quiet', () => {
  const audio = fakeAudio();
  const siren = createSiren(audio.context, audio.out);
  audio.run(2, () => siren.update(null));
  assert.equal(audio.made.length, 1, 'nothing at all but the output while it is quiet');
  assert.equal(siren.press(), false, 'the horn is only a horn');

  audio.run(1, () => siren.update('police'));
  const making = audio.made.length;
  assert.equal(audio.live.size, 2);
  assert.equal(audio.heard().length, 1);
  const [volume] = audio.heard();
  assert.equal(volume.gain.value, 0, 'it comes on from silence');
  assert.ok(volume.gain.targets[0].time >= 0.1, 'and gently');
  audio.run(60, () => siren.update('police'));
  assert.equal(audio.made.length, making, 'a minute of it costs nothing more');
  assert.ok(volume.gain.targets.at(-1).value < volume.gain.targets[0].value * 0.7, 'it settles to a softer level');

  siren.update(null);
  assert.equal(volume.gain.targets.at(-1).value, 0);
  assert.ok(volume.gain.targets.at(-1).time >= 0.1, 'it goes off gently too');
  assert.equal(siren.kind, null);
  audio.run(3, () => siren.update(null));
  assert.equal(audio.live.size, 0);
  assert.equal(audio.heard().length, 0);
});

test('the horn changes the siren for a few seconds, however often it is pressed, and then it is itself again', () => {
  const audio = fakeAudio();
  const siren = createSiren(audio.context, audio.out);
  audio.run(1, () => siren.update('ambulance'));
  const before = audio.made.length;
  assert.equal(siren.press(), true);
  assert.equal(siren.press(), true);
  const changed = audio.made.length;
  assert.equal(changed - before, 2, 'one other pattern');
  audio.run(2, () => siren.update('ambulance'));
  assert.equal(audio.live.size, 2, 'the first pattern has gone');
  assert.equal(audio.made.length, changed);
  audio.run(3, () => siren.update('ambulance'));
  assert.equal(audio.made.length - changed, 2, 'and is back');
  assert.equal(audio.live.size, 2);
});

test('another vehicle chosen takes over from the last with its own siren', () => {
  const audio = fakeAudio();
  const siren = createSiren(audio.context, audio.out);
  audio.run(1, () => siren.update('police'));
  audio.run(3, () => siren.update('fireengine'));
  assert.equal(siren.kind, 'fireengine');
  assert.equal(audio.live.size, 2);
  assert.equal(audio.heard().length, 1);
});

test('the siren of one passing on the road is faint, and silent from far off', () => {
  assert.ok(passingShare(0) <= 0.4);
  for (let distance = 5; distance < 170; distance += 5) {
    assert.ok(passingShare(distance) < passingShare(distance - 5));
  }
  assert.equal(passingShare(170), 0);
  assert.equal(passingShare(900), 0);
});
