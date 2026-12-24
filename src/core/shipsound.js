// The icebreaker's sounds, synthesised: a low hum from its engines, the wash of the water it leaves
// astern, and the ice cracking and creaking at its bow, one soft sound at a time and only as a floe
// really breaks (see seaice.js). The hum and the wash are made as the ship comes within hearing and
// let go of once it is out of it. All of it is quieter than the car's own engine on the road, and none of it
// starts at once: everything swells from silence.
import { createRandom } from './math.js';

/** From how far off each is heard, in metres: the hum from the hull's side, the wash from its stern, the ice from where it breaks. */
const HEARD = { hum: 240, wash: 220, ice: 150 };
/** Half the hull's length and half its beam, in metres (see ICE_HULL in ferry.js), and its speed out on the ice. */
const HULL = { long: 27, wide: 8.4 };
const FULL = 8;
/**
 * How loud each is at its loudest, before the master volume. Set by measuring them beside the car's
 * recorded engine: on deck under way they come to a little more than it does ticking over, and well
 * under what it does at cruise.
 */
export const LEVELS = { hum: 0.0135, wash: 0.026, crack: 0.075, creak: 0.03 };
/** How much of the hum is left while the ship lies at its quay. */
const IDLING = 0.4;
/** How slowly the hum and the wash follow the ship, and fade out, as time constants in seconds. */
const FOLLOW = 0.8;
const FADE = 0.5;
/** The least time from one sound of the ice to the next, in seconds, and how much longer it may be. */
export const APART = { least: 0.32, more: 0.55 };
/** The quickest any sound of the ice swells to its loudest, in seconds. */
export const SWELL = 0.03;

/** How much of a sound's level is left `distance` metres off, heard from up to `heard`. */
const near = (distance, heard) => Math.max(0, 1 - distance / heard) ** 2;

/** How loud the hum and the wash are at (x, z), from 0 to 1, for the ship's `hull` ({ x, z, heading, speed }). */
export function shipShares(hull, x, z) {
  const [dx, dz] = [x - hull.x, z - hull.z];
  const ahead = -(dx * Math.sin(hull.heading) + dz * Math.cos(hull.heading));
  const across = Math.abs(dx * Math.cos(hull.heading) - dz * Math.sin(hull.heading));
  const beside = Math.hypot(Math.max(across - HULL.wide, 0), Math.max(Math.abs(ahead) - HULL.long, 0));
  const way = Math.min(1, Math.abs(hull.speed) / FULL);
  return {
    way,
    hum: near(beside, HEARD.hum) * (IDLING + (1 - IDLING) * way),
    wash: near(Math.hypot(ahead + HULL.long, across), HEARD.wash) * way,
  };
}

/** How loud ice breaking `distance` metres off is, from 0 to 1, for a floe `size` metres across: a little louder the bigger. */
export const iceShare = (distance, size) => near(distance, HEARD.ice) * Math.min(1, 0.5 + size * 0.07);

/** The ship's sounds, played into `out`. `deep` and `noise` are buffers of brown and white noise that can be looped. */
export function createShipSound(context, out, { deep, noise }) {
  const random = createRandom(7490);
  let playing = null;
  let next = 0;

  const gainOf = value => {
    const gain = context.createGain();
    gain.gain.value = value;
    return gain;
  };
  const filterOf = (type, frequency, q = 0.5) => {
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    return filter;
  };
  const oscillatorOf = (type, frequency) => {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    return oscillator;
  };
  const loopOf = (buffer, rate) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    return source;
  };

  function start() {
    const hum = gainOf(0);
    const wash = gainOf(0);
    // The hum: two low notes a hair apart, which beat slowly, with a soft rumble under them.
    const mellow = filterOf('lowpass', 420);
    const notes = [oscillatorOf('triangle', 62), oscillatorOf('triangle', 124.6)];
    notes.forEach((note, i) => note.connect(gainOf(i ? 0.38 : 0.6)).connect(mellow));
    const rumble = loopOf(deep, 0.8);
    rumble.connect(gainOf(0.5)).connect(mellow);
    mellow.connect(hum).connect(out);
    // The wash: soft noise that swells and sinks, from two loops that never come round together.
    const water = [loopOf(deep, 1), loopOf(deep, 0.77)];
    const swell = gainOf(0.8);
    const slow = oscillatorOf('sine', 0.17);
    slow.connect(gainOf(0.2)).connect(swell.gain);
    const top = filterOf('lowpass', 1100);
    for (const loop of water) loop.connect(top);
    top.connect(filterOf('highpass', 200)).connect(swell).connect(wash).connect(out);
    const sources = [...notes, rumble, ...water, slow];
    for (const source of sources) source.start();
    playing = { hum, wash, notes, sources, sent: { hum: 0, wash: 0, way: 0 } };
  }

  /** Fades it all out and lets it go. */
  function stop() {
    const { hum, wash, sources } = playing;
    const now = context.currentTime;
    playing = null;
    for (const { gain } of [hum, wash]) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(0, now, FADE);
    }
    for (const source of sources) source.stop(now + FADE * 8);
    sources[0].onended = () => {
      hum.disconnect();
      wash.disconnect();
    };
  }

  /** A gain that swells to `level` from `at` and dies away over `length` seconds, let go of once `source` ends. */
  function swelling(source, level, at, rise, length) {
    const gain = gainOf(0);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + rise);
    gain.gain.setTargetAtTime(0, at + rise, (length - rise) / 5);
    source.start(at, source.buffer ? random() : undefined);
    source.stop(at + length + 0.1);
    source.onended = () => gain.disconnect();
    gain.connect(out);
    return gain;
  }

  /** Ice giving way: a dull knock with a few small ones after it. */
  function crack(level, at) {
    const pitch = 380 + random() * 420;
    for (let k = 0, t = at; k < 2 + random() * 2; k++, t += 0.05 + random() * 0.09) {
      const source = loopOf(noise, 1);
      const band = filterOf('bandpass', pitch * (1 + k * 0.25), 1.1);
      source.connect(band).connect(swelling(source, level * 0.55 ** k, t, SWELL, 0.22 + random() * 0.14));
    }
    const knock = oscillatorOf('sine', 105);
    knock.frequency.setTargetAtTime(68, at, 0.12);
    knock.connect(swelling(knock, level * 0.4, at, SWELL * 1.4, 0.45));
  }

  /** Ice pressed against ice: a low creak that slides a little and trembles. */
  function creak(level, at) {
    const pitch = 150 + random() * 110;
    const length = 0.6 + random() * 0.6;
    const voice = oscillatorOf('triangle', pitch);
    voice.frequency.setTargetAtTime(pitch * (0.78 + random() * 0.5), at, length * 0.4);
    const tremble = gainOf(0.65);
    const shake = oscillatorOf('sine', 13 + random() * 8);
    shake.connect(gainOf(0.35)).connect(tremble.gain);
    shake.start(at);
    shake.stop(at + length + 0.1);
    voice
      .connect(tremble)
      .connect(filterOf('lowpass', 700))
      .connect(swelling(voice, level, at, 0.16, length));
  }

  return {
    /** Every frame: the ship's `hull` and where the ear is, or null where it isn't to be heard at all. */
    update(hull, x = 0, z = 0) {
      const { hum, wash, way } = hull ? shipShares(hull, x, z) : { hum: 0, wash: 0, way: 0 };
      if (hum <= 0 && wash <= 0) {
        if (playing) stop();
        return;
      }
      if (!playing) start();
      const now = context.currentTime;
      const { sent } = playing;
      const send = (name, value, params) => {
        if (Math.abs(value - sent[name]) < 0.01 && (value > 0 || sent[name] === 0)) return;
        sent[name] = value;
        for (const [param, to] of params) param.setTargetAtTime(to, now, FOLLOW);
      };
      send('hum', hum, [[playing.hum.gain, hum * LEVELS.hum]]);
      send('wash', wash, [[playing.wash.gain, wash * LEVELS.wash]]);
      // Under way the engines turn a little faster.
      send(
        'way',
        way,
        playing.notes.map((note, i) => [note.frequency, (i ? 124.6 : 62) * (1 + 0.12 * way)]),
      );
    },
    /** A floe `size` metres across breaks, `distance` metres off. False if it breaks unheard, too far off or too soon after the last. */
    breaks(distance, size) {
      const share = iceShare(distance, size);
      const now = context.currentTime;
      if (share < 0.02 || now < next) return false;
      next = now + APART.least + random() * APART.more;
      if (random() < 0.62) crack(LEVELS.crack * share * (0.6 + 0.4 * random()), now);
      else creak(LEVELS.creak * share * (0.6 + 0.4 * random()), now);
      return true;
    },
  };
}
