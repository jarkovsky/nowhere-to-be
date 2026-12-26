// The space the sounds are heard in: where a sound in the world sits for the listener (how loud,
// how dull and to which side), the echo of the place the car is in (a tunnel, a wood, the open
// valley), made here as impulse responses, and the limiter the whole of the sound leaves through.
import { createRandom } from './math.js';

/** How far off anything in the world can be heard, in metres. */
export const REACH = 120;
/** The distance at which a sound is half as loud as right beside the listener, in metres. */
const NEAR = 12;
/** How far to one side a sound can sit, of all the way. */
const WIDTH = 0.85;

/**
 * Where a sound at (x, z) sits for a `listener` at { x, z, yaw }, `yaw` being the way the camera
 * looks as a heading (0 looks along -z, as the car's heading does): `gain` 0 to 1, falling away
 * with distance to nothing at `reach`; `cutoff`, a low-pass in hertz that dulls it with distance;
 * `pan`, -1 (left) to 1 (right), which a sound right beside the listener has little of; and the
 * `distance` itself. `up` is how far above the listener it is, for what flies: overhead is in the
 * middle.
 */
export function placeSound(listener, x, z, reach = REACH, up = 0) {
  const dx = x - listener.x;
  const dz = z - listener.z;
  const distance = Math.hypot(dx, dz, up);
  const right = dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw);
  const edge = Math.max(0, 1 - (distance / reach) ** 2);
  return {
    gain: (NEAR / (NEAR + distance)) * edge,
    cutoff: 900 + 9000 * Math.exp(-distance / 55),
    pan: Math.max(-1, Math.min(1, (right / Math.hypot(distance, 6)) * WIDTH)),
    distance,
  };
}

/**
 * The places that have an echo, each with how long it rings in seconds (`length`), how fast it
 * dies away (`decay`, the seconds to fall to about a third), how dull it is (`dull`, 0 to 1), the
 * first reflections as [seconds, level] and how loud the whole is (`level`). The sends are how
 * much of each kind of sound goes into it. The engine's is small: an echo lifts some steady notes
 * and takes from others, by a quarter of a note's loudness at most at the tunnel's send.
 *  - tunnel: hard walls close by, a long bright ring.
 *  - wood: a short, soft, dull scatter off the trunks.
 *  - valley: almost nothing, then a faint return off the far slope.
 */
export const PLACES = {
  tunnel: {
    length: 2.4,
    decay: 0.45,
    dull: 0.35,
    level: 1.3,
    early: [
      [0.019, 0.7],
      [0.033, 0.55],
      [0.052, 0.5],
      [0.078, 0.36],
      [0.11, 0.3],
    ],
    send: { engine: 0.14, horn: 0.9, call: 0.7 },
  },
  wood: {
    length: 0.5,
    decay: 0.09,
    dull: 0.75,
    level: 0.6,
    early: [],
    // An engine among the trees is left as it is: the scatter is for what calls out.
    send: { engine: 0, horn: 0.5, call: 0.45 },
  },
  valley: {
    length: 1.5,
    decay: 0.22,
    dull: 0.85,
    level: 0.3,
    early: [
      [0.42, 0.5],
      [0.47, 0.35],
      [0.88, 0.22],
    ],
    // Too faint a return for an engine's steady sound.
    send: { engine: 0, horn: 0.6, call: 0.5 },
  },
};

/** The place whose echo is heard: in a tunnel, among trees (`place` from nature's `samplePlace`), or in the open. */
export const echoPlace = (tunnel, place) => (tunnel ? 'tunnel' : place && place.woods > 0.5 ? 'wood' : 'valley');

/** How much of a `kind` of sound ('engine', 'horn' or 'call') goes into the echo of `place`. */
export const echoSend = (place, kind) => PLACES[place]?.send[kind] ?? 0;

/**
 * The impulse response of a place, as two channels of `rate` samples a second: its first
 * reflections, then noise that dies away and dulls as it goes, different in each ear. Its energy
 * is the place's `level`, so one place is no louder than another for being longer.
 */
export function impulse(name, rate, random = Math.random) {
  const place = PLACES[name];
  const length = Math.round(place.length * rate);
  const channels = [new Float32Array(length), new Float32Array(length)];
  channels.forEach((data, ear) => {
    // The noise is smoothed more as time goes on: the high sounds die first.
    let smooth = 0;
    const onset = 0.012 * rate;
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      const keep = Math.min(0.98, place.dull * (0.6 + (0.4 * t) / place.length));
      smooth = smooth * keep + (random() * 2 - 1) * (1 - keep);
      // A valley's tail only comes with its first return.
      const from = name === 'valley' ? Math.max(0, Math.min(1, (t - 0.38) / 0.05)) : Math.min(1, i / onset);
      const since = name === 'valley' ? Math.max(0, t - 0.38) : t;
      data[i] = smooth * from * Math.exp(-since / place.decay);
    }
    for (const [at, level] of place.early) {
      // Each reflection a little apart in the two ears, and a few samples wide.
      const index = Math.round((at + ear * 0.0007 * (1 + at * 20)) * rate);
      for (let k = 0; k < 6 && index + k < length; k++) data[index + k] += level * 0.4 * (1 - k / 6) * (k % 2 ? -1 : 1);
    }
  });
  let energy = 0;
  for (const data of channels) for (const v of data) energy += v * v;
  const scale = place.level / Math.sqrt(energy / 2);
  // The last twentieth fades to nothing, so the ring never ends on a step.
  const fade = Math.round(length / 20);
  for (const data of channels) {
    for (let i = 0; i < length; i++) data[i] *= scale * Math.min(1, (length - 1 - i) / fade);
  }
  return channels;
}

/** Where the dice that make the echoes start: each place's are its own. */
const ECHO_SEED = 2;

/**
 * The echo of the place the car is in. Whatever is to echo is connected to `bus`, at its own
 * level; `set(place, now)` says where the car is. The echo itself is only made while there is
 * something to hear in it: every sender calls `touch(now)` as it sends, and a while after the
 * last of them the echo is taken down again. `update(now)` every frame.
 */
export function createSpace(context, destination, { random = null } = {}) {
  const bus = context.createGain();
  bus.gain.value = 1;
  const responses = new Map();
  let place = 'valley';
  let current = null;
  const fading = [];
  let heardUntil = -Infinity;

  function response(name) {
    if (!responses.has(name)) {
      // The same dice for a place every time, so that it rings the same on every visit.
      const dice = random ?? createRandom(ECHO_SEED + Object.keys(PLACES).indexOf(name));
      const [left, right] = impulse(name, context.sampleRate, dice);
      const buffer = context.createBuffer(2, left.length, context.sampleRate);
      buffer.getChannelData(0).set(left);
      buffer.getChannelData(1).set(right);
      responses.set(name, buffer);
    }
    return responses.get(name);
  }

  function build(name, now) {
    const convolver = context.createConvolver();
    // Left as made: the levels are set in `PLACES`.
    convolver.normalize = false;
    convolver.buffer = response(name);
    const wet = context.createGain();
    wet.gain.setValueAtTime(0, now);
    wet.gain.setTargetAtTime(1, now, 0.05);
    bus.connect(convolver);
    convolver.connect(wet).connect(destination);
    return { name, convolver, wet, until: Infinity };
  }

  function retire(slot, now) {
    slot.wet.gain.setTargetAtTime(0, now, 0.25);
    // Until its ring has died away.
    slot.until = now + PLACES[slot.name].length + 1;
    bus.disconnect(slot.convolver);
    fading.push(slot);
  }

  return {
    bus,
    /** Works out how every place rings, which takes a moment, so that the first horn does not wait for it. */
    prepare() {
      for (const name of Object.keys(PLACES)) response(name);
    },
    get place() {
      return place;
    },
    /** How many echoes exist at the moment: none when nothing has sounded for a while. */
    get live() {
      return (current ? 1 : 0) + fading.length;
    },
    set(name, now) {
      if (name === place) return;
      place = name;
      if (current) {
        retire(current, now);
        current = null;
      }
    },
    /** Something is sending into the echo now, and will be heard in it for `seconds` more. */
    touch(now, seconds = 0.5) {
      heardUntil = Math.max(heardUntil, now + seconds);
      current ??= build(place, now);
    },
    update(now) {
      if (current && now > heardUntil + PLACES[current.name].length + 0.5) {
        retire(current, now);
        current = null;
      }
      for (let i = fading.length - 1; i >= 0; i--) {
        if (now < fading[i].until) continue;
        fading[i].convolver.disconnect();
        fading[i].wet.disconnect();
        fading.splice(i, 1);
      }
    },
  };
}

/**
 * The limiter everything leaves through: it holds the loudest moments under full scale and leaves
 * quiet play as it is. `LIMITER` are its settings. A browser's compressor makes up for what it
 * holds back by turning everything up, by 3.8 dB at these settings (measured: a quiet tone through
 * it, in and out); `LIMITER_TRIM` takes that off again, and has to be measured again if the
 * settings change.
 */
export const LIMITER = { threshold: -9, knee: 6, ratio: 12, attack: 0.003, release: 0.25 };
export const LIMITER_TRIM = 0.645;

/** Builds the limiter: connect to `input`; it plays into `destination`. */
export function createLimiter(context, destination, settings = LIMITER) {
  const compressor = context.createDynamicsCompressor();
  for (const name of Object.keys(settings)) compressor[name].value = settings[name];
  const trim = context.createGain();
  trim.gain.value = LIMITER_TRIM;
  compressor.connect(trim).connect(destination);
  return { input: compressor, trim };
}
