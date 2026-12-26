// What is heard working or passing in the world, quietly: a car coming the other way, a machine
// beside the road, a train rolling by. Each is one or two loops placed where the thing is (see
// placeSound in space.js). Only the nearest few sound at once, each exists only while it is near
// enough to hear, and all of them sit well under the car's own engine.
import { loopWindow } from './nature.js';
import { REACH, placeSound } from './space.js';

/** How many things in the world sound at once. */
export const VOICES = 3;
/** How much nearer a thing must be than one that is sounding to take its place. */
const KEEP = 1.25;
/** The quietest a thing is worth a voice for. */
const FAINT = 0.004;
/** A pace of 1 for the loops that follow the speed, in m/s. */
const PACE = 14;
/** How often the voices are moved to where their things have got to, in seconds. */
const STEP = 1 / 15;

/**
 * The kinds of thing, each with the loops it plays (files of recorded.js): `level` is how loud
 * right beside the listener, before the master volume; `rate` how fast it plays; with `rolls` its
 * loudness follows how fast the thing moves (none standing still) and its `rate` rises a little
 * with it. `reach` is how far off it can be heard, in metres.
 */
export const EMITTERS = {
  car: {
    reach: REACH,
    loops: [
      { file: 'engine-low', level: 0.032, rate: 0.9, revs: 0.3 },
      { file: 'tyres-tarmac', level: 0.028, rate: 0.9, rolls: true },
    ],
  },
  machine: { reach: 70, loops: [{ file: 'engine-idle', level: 0.036, rate: 1.15 }] },
  tractor: { reach: 80, loops: [{ file: 'tractor-mid', level: 0.055, rate: 1 }] },
  saw: { reach: 80, loops: [{ file: 'saw', level: 0.04, rate: 1 }] },
  railbus: {
    reach: REACH,
    loops: [
      { file: 'rail', level: 0.07, rate: 0.85, rolls: true },
      { file: 'heavy-idle', level: 0.03, rate: 1.25 },
    ],
  },
  steam: {
    reach: REACH,
    loops: [
      { file: 'steam', level: 0.07, rate: 0.9, rolls: true },
      { file: 'rail', level: 0.045, rate: 0.8, rolls: true },
    ],
  },
};

/** Every file the things of the world play, without the extension. */
export const EMITTER_FILES = [...new Set(Object.values(EMITTERS).flatMap(kind => kind.loops.map(loop => loop.file)))];

/**
 * Which of `emitters` ({ id, kind, x, z }) sound for a `listener`: the `count` that are loudest
 * where it is, and nothing too far or too faint to hear. One of `held` (the ids sounding now)
 * keeps its voice unless another is clearly louder, so two at much the same distance don't swap
 * back and forth. Returns [{ emitter, where }], `where` from `placeSound`.
 */
export function chooseVoices(listener, emitters, held = [], count = VOICES) {
  const heard = [];
  for (const emitter of emitters) {
    const kind = EMITTERS[emitter.kind];
    if (!kind) continue;
    const where = placeSound(listener, emitter.x, emitter.z, kind.reach);
    if (where.gain < FAINT) continue;
    heard.push({ emitter, where, weight: where.gain * (held.includes(emitter.id) ? KEEP : 1) });
  }
  heard.sort((a, b) => b.weight - a.weight);
  return heard.slice(0, count);
}

/** How loud and how fast a loop of a kind plays for a thing `where` it is, moving at `speed` m/s. */
export function emitterLoop(loop, where, speed) {
  const pace = Math.min(1, Math.abs(speed) / PACE);
  return {
    gain: loop.level * where.gain * (loop.rolls ? pace : 1),
    rate: loop.rate * (1 + (loop.rolls ? 0.25 : (loop.revs ?? 0)) * pace),
  };
}

/**
 * Plays the things of the world into `destination` from the `library` of nature.js. `update`
 * every frame with the listener, the things about and the time; with `on` false, or nothing
 * near, it holds no nodes at all.
 */
export function createPlaced(context, destination, library, { random = Math.random } = {}) {
  // The voices sounding, by the id of what they sound for.
  const voices = new Map();
  const stopping = [];
  let last = -Infinity;

  function start(emitter, now) {
    const kind = EMITTERS[emitter.kind];
    const buffers = kind.loops.map(loop => library.get(loop.file));
    if (buffers.some(buffer => !buffer)) {
      for (const loop of kind.loops) library.want(loop.file);
      return null;
    }
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.5;
    const out = context.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.setTargetAtTime(1, now, 0.4);
    let tail = tone.connect(out);
    let pan = null;
    if (context.createStereoPanner) {
      pan = context.createStereoPanner();
      tail = tail.connect(pan);
    }
    tail.connect(destination);
    const loops = kind.loops.map((loop, i) => {
      const source = context.createBufferSource();
      source.buffer = buffers[i];
      source.loop = true;
      const { start: from, end } = loopWindow(buffers[i]);
      if (from > 0 || end < buffers[i].duration) {
        source.loopStart = from;
        source.loopEnd = end;
      }
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(tone);
      source.start(0, from + random() * (end - from));
      return { source, gain };
    });
    return { kind, tone, out, pan, tail, loops, x: emitter.x, z: emitter.z, speed: 0 };
  }

  function stop(voice, now) {
    voice.out.gain.setTargetAtTime(0, now, 0.25);
    stopping.push({ voice, until: now + 1.2 });
  }

  function end(voice) {
    for (const loop of voice.loops) {
      loop.source.stop();
      loop.source.disconnect();
    }
    voice.tail.disconnect();
  }

  return {
    /** How many voices exist at the moment, counting those fading out. */
    get live() {
      return voices.size + stopping.length;
    },
    update(listener, emitters, now, on = true) {
      // A few times a second is as often as anything out there needs moving.
      if (on && now - last < STEP) return;
      const dt = Math.min(0.25, Math.max(0.001, now - last));
      last = now;
      const chosen = on && listener ? chooseVoices(listener, emitters, [...voices.keys()]) : [];
      for (const [id, voice] of voices) {
        if (chosen.some(({ emitter }) => emitter.id === id)) continue;
        stop(voice, now);
        voices.delete(id);
      }
      for (const { emitter, where } of chosen) {
        let voice = voices.get(emitter.id);
        if (!voice) {
          voice = start(emitter, now);
          if (!voice) continue;
          voices.set(emitter.id, voice);
        }
        // How fast it moves, from where it was a moment ago, smoothed.
        const moved = Math.hypot(emitter.x - voice.x, emitter.z - voice.z) / dt;
        voice.speed += (Math.min(40, moved) - voice.speed) * Math.min(1, dt * 3);
        voice.x = emitter.x;
        voice.z = emitter.z;
        voice.kind.loops.forEach((loop, i) => {
          const { gain, rate } = emitterLoop(loop, where, voice.speed);
          voice.loops[i].gain.gain.setTargetAtTime(gain, now, 0.2);
          voice.loops[i].source.playbackRate.setTargetAtTime(rate, now, 0.3);
        });
        voice.tone.frequency.setTargetAtTime(where.cutoff, now, 0.2);
        voice.pan?.pan.setTargetAtTime(where.pan, now, 0.15);
      }
      for (let i = stopping.length - 1; i >= 0; i--) {
        if (now < stopping[i].until) continue;
        end(stopping[i].voice);
        stopping.splice(i, 1);
      }
    },
  };
}
