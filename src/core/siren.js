// The first responders' sirens, synthesised: one soft-edged horn tone whose pitch is swept up and
// down by a slow oscillator, so once it is sounding the page has nothing to do for it, and while it
// is silent there is nothing of it at all. Three patterns, as on the road: the wail, a long rise
// and fall; the yelp, the same but quick; and the two-tone, two notes by turns.

/** The pitch the patterns are written round, in hertz: each gives cents above or below it. */
const MIDDLE = 720;

const cents = hertz => 1200 * Math.log2(hertz / MIDDLE);
/** Up from 0 to 1 over the first `rise` of the pattern and back down over the rest, easing at both ends. */
const swell = (t, rise) => (1 - Math.cos(Math.PI * (t < rise ? t / rise : 1 + (t - rise) / (1 - rise)))) / 2;

/** Each pattern: how long it takes to come round, in seconds, and its pitch in cents at `t`, from 0 to 1 through it. */
export const PATTERNS = {
  wail: { period: 4.4, pitch: t => cents(500) + (cents(1040) - cents(500)) * swell(t, 0.42) },
  yelp: { period: 0.44, pitch: t => cents(590) + (cents(1010) - cents(590)) * swell(t, 0.6) },
  twotone: { period: 1.5, pitch: t => (t < 0.5 ? cents(450) : cents(600)) },
};

/**
 * Each vehicle's own voice: the pattern it drives with, the one its horn changes it to for a
 * moment, how much higher or lower it is than the others and how much quicker its pattern comes round.
 */
export const VOICES = {
  police: { pattern: 'wail', horn: 'yelp', pitch: 1, pace: 1.1 },
  ambulance: { pattern: 'wail', horn: 'twotone', pitch: 0.93, pace: 0.92 },
  fireengine: { pattern: 'twotone', horn: 'wail', pitch: 0.97, pace: 1 },
  rv: { pattern: 'wail', horn: 'yelp', pitch: 1.06, pace: 1 },
};

/** How loud each harmonic of the horn is: a round voice, enough above the first to be known, and almost nothing up high. */
const HARMONICS = [0, 1, 0.3, 0.14, 0.05, 0.02];
/** How loud a siren is before the master volume, and the level it settles to once it has been noticed. */
const LEVEL = 0.065;
const SETTLED = 0.62;
/** It holds its first level for so long, in seconds, then settles slowly. */
const HOLD = 5;
/** How gently it comes on and goes off: the time constants, in seconds. */
const FADE_IN = 0.3;
const FADE_OUT = 0.35;
/** How long the horn changes its pattern for, in seconds, and how long the change takes. */
const HORN_TIME = 3.6;
const CHANGE = 0.09;
/** The top of what it plays, in hertz, close by. */
const BRIGHT = 1700;

/** How far off the siren of another first responder passing on the road is heard, in metres, and how loud it is at its nearest. */
const HEARD = 170;
const PASSING = 0.4;
/** How much of a siren's full level reaches the car from `distance` metres off: soft even close by, and nothing from far away. */
export const passingShare = distance => PASSING * Math.max(0, 1 - distance / HEARD) ** 2;

/**
 * A pattern as an oscillator's wave, in cents either side of its `mean`: the harmonics of its
 * curve, eased off towards the highest so that the two notes of the two-tone meet without ringing.
 */
export function patternWave({ pitch }, count = 24, samples = 512) {
  const curve = Array.from({ length: samples }, (_, i) => pitch(i / samples));
  const mean = curve.reduce((sum, v) => sum + v, 0) / samples;
  const [real, imag] = [new Float32Array(count + 1), new Float32Array(count + 1)];
  for (let k = 1; k <= count; k++) {
    const ease = Math.sin((Math.PI * k) / (count + 1)) / ((Math.PI * k) / (count + 1));
    for (let i = 0; i < samples; i++) {
      const a = (2 * Math.PI * k * i) / samples;
      real[k] += ((2 * curve[i]) / samples) * Math.cos(a) * ease;
      imag[k] += ((2 * curve[i]) / samples) * Math.sin(a) * ease;
    }
  }
  return { real, imag, mean };
}

/**
 * A siren that plays into `out`, with an `echo` input (or null) for its echo in a tunnel. Everything
 * it plays with is made as it starts and let go once it has faded out.
 */
export function createSiren(context, out, echo = null) {
  let playing = null;
  let tone = null;
  const waves = new Map();
  const waveOf = name => {
    if (!waves.has(name)) {
      const { real, imag, mean } = patternWave(PATTERNS[name]);
      waves.set(name, { mean, wave: context.createPeriodicWave(real, imag, { disableNormalization: true }) });
    }
    return waves.get(name);
  };

  /** The oscillator that sweeps the pitch in the pattern called `name`, from the start of it, and the gain that brings it in. */
  function sweep(name, { pace }, at) {
    const { wave } = waveOf(name);
    const oscillator = context.createOscillator();
    oscillator.setPeriodicWave(wave);
    oscillator.frequency.value = pace / PATTERNS[name].period;
    const depth = context.createGain();
    oscillator.connect(depth);
    oscillator.start(at);
    oscillator.onended = () => depth.disconnect();
    return { name, oscillator, depth };
  }

  /** Changes what sweeps the pitch to the pattern called `name` over a moment from `at`. */
  function change(name, at) {
    const { voice, horn } = playing;
    const next = sweep(name, voice, at);
    const last = playing.sweep;
    next.depth.gain.value = 0;
    next.depth.gain.setTargetAtTime(1, at, CHANGE / 3);
    next.depth.connect(horn.detune);
    last.depth.gain.setTargetAtTime(0, at, CHANGE / 3);
    last.oscillator.stop(at + CHANGE * 4);
    horn.detune.setTargetAtTime(waveOf(name).mean, at, CHANGE / 3);
    playing.sweep = next;
  }

  function start(kind, level, bright, pan) {
    const now = context.currentTime;
    const voice = VOICES[kind];
    tone ??= context.createPeriodicWave(new Float32Array(HARMONICS.length), Float32Array.from(HARMONICS));
    const horn = context.createOscillator();
    horn.setPeriodicWave(tone);
    horn.frequency.value = MIDDLE * voice.pitch;
    horn.detune.value = waveOf(voice.pattern).mean;
    const first = sweep(voice.pattern, voice, now);
    first.depth.connect(horn.detune);
    // A horn on a roof: no deep notes, and the top taken off.
    const low = context.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = 340;
    low.Q.value = 0.5;
    const high = context.createBiquadFilter();
    high.type = 'lowpass';
    high.frequency.value = bright;
    high.Q.value = 0.4;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(level, now, FADE_IN);
    const wet = context.createGain();
    wet.gain.value = 0;
    horn.connect(low).connect(high).connect(gain);
    // Another's is heard from the side it is on.
    const side = pan !== null && context.createStereoPanner ? context.createStereoPanner() : null;
    if (side) side.pan.value = pan;
    const last = side ? gain.connect(side) : gain;
    last.connect(out);
    if (echo) gain.connect(wet).connect(echo);
    horn.start(now);
    playing = {
      kind,
      voice,
      horn,
      sweep: first,
      high,
      gain,
      wet,
      side,
      pan,
      level,
      since: now,
      settled: false,
      back: 0,
      echoing: false,
    };
  }

  function stop() {
    const now = context.currentTime;
    const { horn, sweep: last, gain, wet, side } = playing;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, FADE_OUT);
    // By then it is a thousandth as loud, so stopping it can't be heard.
    const end = now + FADE_OUT * 7;
    horn.stop(end);
    last.oscillator.stop(end);
    horn.onended = () => {
      gain.disconnect();
      wet.disconnect();
      side?.disconnect();
    };
    playing = null;
  }

  return {
    /** The vehicle whose siren it is sounding as, or null. */
    get kind() {
      return playing?.kind ?? null;
    },
    /**
     * Called every frame: sounds as the vehicle called `kind`'s, or fades out with null. `share`, from
     * 0 to 1, is how much of its full level it has, less for one far off, which is duller too
     * (`bright`, the top of what is heard of it in hertz); `echoing` is whether it is in a tunnel, and
     * `pan`, -1 to 1, the side it is on, or null for the car's own.
     */
    update(kind, { share = 1, bright = BRIGHT, echoing = false, pan = null } = {}) {
      if (playing && playing.kind !== kind) stop();
      if (!kind) return;
      const now = context.currentTime;
      if (!playing) start(kind, LEVEL * share, bright, pan);
      const p = playing;
      p.settled ||= now - p.since > HOLD;
      // In a tunnel its own sound makes room for the echo.
      const level = LEVEL * share * (p.settled ? SETTLED : 1) * (echoing ? 0.7 : 1);
      if (Math.abs(level - p.level) > LEVEL * 0.01) {
        p.gain.gain.setTargetAtTime(level, now, p.settled ? 1.2 : 0.3);
        p.high.frequency.setTargetAtTime(bright, now, 0.5);
        p.level = level;
      }
      if (p.side && pan !== null && Math.abs(pan - p.pan) > 0.02) {
        p.side.pan.setTargetAtTime(pan, now, 0.3);
        p.pan = pan;
      }
      if (echoing !== p.echoing) {
        p.wet.gain.setTargetAtTime(echoing ? 0.45 : 0, now, 0.3);
        p.echoing = echoing;
      }
      if (p.back && now > p.back) {
        p.back = 0;
        change(p.voice.pattern, now);
      }
    },
    /** The horn while it sounds: another pattern for a few seconds. False if it is silent. */
    press() {
      if (!playing) return false;
      const now = context.currentTime;
      if (!playing.back) change(playing.voice.horn, now);
      playing.back = now + HORN_TIME;
      return true;
    },
  };
}
