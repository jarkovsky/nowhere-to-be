// The recorded sounds: the engines, animal calls, rain, the tyres rolling and splashing, bumps,
// horns, rotors and the wind. The files (public/sounds, CC0, see the README) load the first time
// they are wanted, or a little ahead of it, and until one has loaded there is no sound in its place.
import { loopWindow } from './nature.js';

/** The calls of each animal: files that can play for it. A call never plays the file it played last. */
export const ANIMAL_FILES = {
  quack: ['quack1', 'quack2', 'quack3'],
  baa: ['baa1', 'baa2', 'baa3'],
  moo: ['moo1', 'moo2', 'moo3'],
  neigh: ['neigh1', 'neigh2', 'neigh3'],
  oink: ['oink1', 'oink2', 'oink3'],
  // The owl of the nature sounds hoots here too.
  hoot: ['hoot1', 'hoot2', 'owl'],
  honk: ['honk1', 'honk2', 'honk3'],
  cluck: ['cluck1', 'cluck2', 'cluck3'],
  howl: ['howl1', 'howl3'],
};

/** How loud each animal's calls are, before the master volume: soft, as if from across the field. */
const ANIMAL_LEVEL = {
  quack: 0.053,
  baa: 0.039,
  moo: 0.043,
  neigh: 0.03,
  oink: 0.09,
  hoot: 0.049,
  honk: 0.065,
  cluck: 0.055,
  howl: 0.11,
};

/** The horns: the railbus's, the ferry's, the lorry's air horn and the car's own beep. */
export const HORN_FILES = { rail: 'horn-rail', ship: 'horn-ship', air: 'horn-air', beep: 'horn-beep' };
const HORN_LEVEL = { rail: 0.066, ship: 0.078, air: 0.074, beep: 0.064 };

/** The other travellers' toot, one of these at a time, never the same one twice running. */
export const TOOT_FILES = ['horn-toot1', 'horn-toot2'];
const TOOT_LEVEL = 0.037;

/** A knock through the car as it hits something or lands. */
export const BUMP_FILES = ['bump1', 'bump2'];
const BUMP_LEVEL = 0.17;
/** How dull a knock is, as a low-pass cutoff in hertz, and how long it takes to come up, in seconds. */
const BUMP_CUTOFF = 1800;
const BUMP_ATTACK = 0.012;
/** How long a horn takes to come up: long enough that it never begins with a click. */
const HORN_ATTACK = 0.015;

/** A rock that rings when it is struck: three notes of stone on stone, none of them quite in tune with the others. */
export const STONE_FILES = ['stone1', 'stone2', 'stone3'];
const STONE_LEVEL = 0.12;
/** Its strikes: how long after the first each comes, in seconds, and how loud it is. Never quite evenly, and dying away. */
const STRIKES = [
  [0, 1],
  [0.85, 0.72],
  [2.05, 0.45],
];

/** A wheel running into water, a puddle or mud. */
export const SPLASH_FILE = 'splash';
const SPLASH_LEVEL = 0.0225;

/** The breeze that comes and goes everywhere, and the wind of a blizzard. */
export const WIND_FILES = { breeze: 'breeze', blizzard: 'blizzard' };
/** Each recording's gain for a gain of 1 in the noise it replaced, which set its level before. */
const WIND_LEVEL = { breeze: 1.6, blizzard: 2 };
export const windVolume = (name, noiseGain) => noiseGain * WIND_LEVEL[name];

/** The revs the driving gives an engine, ticking over and flat out (see core/driving.js). */
const IDLE = 850;
const REDLINE = 4000;

/**
 * The engines, by kind. Each is a few loops of one engine at steady speeds, cut to one loudness,
 * each with the pitch of its firing line in hertz (`hz`) and a `level` that brings back some of
 * the rise from ticking over to revving. `at` is how far into a stroke the loop starts, as a part
 * of one: the loops start together and stay in step, and where they share the sound their low
 * notes neither cancel nor double. It is measured from the files, and has to be measured again if
 * one of them changes. `span` is where the firing line sits from ticking over to
 * flat out: the game's revs are laid along it, so a lorry turns slowly and a racing engine fast.
 * `level` evens out how loud the kinds are, one against another. `body`, in decibels, turns down
 * what lies below `ENGINE_BODY_HZ` in a recording whose firing line drowns the rest of it, so that
 * the engine is not a hum, and is still heard from a small speaker that cannot play so low.
 *  - diesel: a 4x4 recorded standing still, the start car's. Its top loop is the fastest of the
 *    recording re-laid faster.
 *  - petrol: a small car from under its bonnet, ticking over and on the road.
 *  - heavy: a lorry's six cylinders ticking over, and re-laid at two working speeds.
 *  - tractor: two cylinders at work, at four speeds of their own.
 *  - sports: a flat four on a rolling road, held and pulling hard.
 */
export const ENGINE_SETS = {
  diesel: {
    span: [IDLE / 30, REDLINE / 30],
    level: 1,
    body: 0,
    layers: [
      { file: 'engine-idle', hz: 29.5854, at: 0, level: 0.55 },
      { file: 'engine-low', hz: 67.2039, at: 0.556, level: 0.8 },
      { file: 'engine-high', hz: 98.273, at: 0.194, level: 1 },
      { file: 'engine-top', hz: 123, at: 0.569, level: 1.05 },
    ],
  },
  petrol: {
    span: [28, 112],
    level: 2.05,
    body: -7,
    layers: [
      { file: 'petrol-idle', hz: 30, at: 0, level: 0.5 },
      { file: 'petrol-low', hz: 54, at: 0.361, level: 0.75 },
      { file: 'petrol-mid', hz: 76, at: 0.222, level: 0.9 },
      { file: 'petrol-high', hz: 108, at: 0.333, level: 0.9 },
    ],
  },
  heavy: {
    span: [38, 82],
    level: 2.1,
    body: -6,
    layers: [
      { file: 'heavy-idle', hz: 46, at: 0, level: 0.6 },
      { file: 'heavy-low', hz: 64, at: 0.181, level: 0.85 },
      { file: 'heavy-high', hz: 86, at: 0.208, level: 1 },
    ],
  },
  tractor: {
    span: [13.5, 27],
    level: 1.1,
    body: 0,
    layers: [
      { file: 'tractor-idle', hz: 14, at: 0, level: 0.6 },
      { file: 'tractor-low', hz: 17.3, at: 0.347, level: 0.75 },
      { file: 'tractor-mid', hz: 22.5, at: 0.264, level: 0.9 },
      { file: 'tractor-high', hz: 26, at: 0.778, level: 1 },
    ],
  },
  sports: {
    span: [36, 182],
    level: 0.95,
    body: 0,
    layers: [
      { file: 'sports-idle', hz: 42, at: 0, level: 0.65 },
      { file: 'sports-low', hz: 63.5, at: 0.597, level: 0.65 },
      { file: 'sports-mid', hz: 92, at: 0.083, level: 0.8 },
      { file: 'sports-high', hz: 128, at: 0.514, level: 0.9 },
      { file: 'sports-fast', hz: 176, at: 0.139, level: 1 },
      { file: 'sports-top', hz: 224, at: 0.514, level: 1.05 },
    ],
  },
};
/** The set a vehicle has if its `voice` names none: the start car's. */
export const ENGINE_SET = 'diesel';
/** The set named, or the start car's for a name there is no set of. */
export const engineSet = name => (ENGINE_SETS[name] ? name : ENGINE_SET);
/** The files of a set, without the extension. */
export const engineFiles = name => ENGINE_SETS[engineSet(name)].layers.map(layer => layer.file);

/** The recordings' gain for a gain of 1 in the synthesised engine they replaced, which set the engine's loudness before. */
const ENGINE_LEVEL = 2.8;
/** How much of the throttle is left through a gear change, when the driver's foot eases off it. */
export const ENGINE_EASE = 0.3;
/**
 * How hard the engine is working, 0 to 1: the throttle, eased for the moment of a gear change
 * (`changing`, the seconds of it left).
 */
export const engineLoad = (throttle, changing = 0) =>
  Math.min(1, Math.max(0, throttle)) * (changing > 0 ? ENGINE_EASE : 1);
/**
 * How loud the engine is, before the master volume, at `rpm` revs and a `load` of 0 to 1: a little
 * under the music, and a little quieter for a slow diesel (`diesel` 0 to 1).
 */
export const engineLoudness = (rpm, load, diesel = 0) =>
  (0.045 + load * 0.032 + (rpm / REDLINE) * 0.027) * (1 - diesel * 0.22);
/** The recorded engine's volume for the `loudness` the synthesised one would have had, for a set. */
export const engineVolume = (loudness, set = ENGINE_SET) => loudness * ENGINE_LEVEL * ENGINE_SETS[set].level;
/** How much of its loudness the engine keeps through a gear change: a soft lift, not a gap. */
export const ENGINE_LIFT = 0.85;

/** The pitch of the firing line of a `set` in hertz at `rpm` of the game's revs, `pitch` times as high for a smaller engine. */
export function engineLine(rpm, pitch = 1, set = ENGINE_SET) {
  const [low, high] = ENGINE_SETS[set].span;
  return (low + ((rpm - IDLE) / (REDLINE - IDLE)) * (high - low)) * pitch;
}

/**
 * How loud (0 to 1) and how fast each loop of a `set` plays at `rpm` revs, for an engine `pitch`
 * times as high as the recorded one. The two recorded either side of the firing line share the
 * sound, each sped up or slowed to it, and the silent ones follow it too, to stay in step; their `share`s keep the loudness steady from one to the
 * next, and `gain` is the share at its `level`.
 */
export function engineMix(rpm, pitch = 1, set = ENGINE_SET) {
  const { layers } = ENGINE_SETS[set];
  const line = engineLine(rpm, pitch, set);
  const mix = layers.map(layer => ({ share: 0, gain: 0, rate: line / layer.hz }));
  const above = layers.findIndex(layer => layer.hz > line);
  if (above === 0) mix[0].share = 1;
  else if (above === -1) mix[mix.length - 1].share = 1;
  else {
    const low = layers[above - 1].hz;
    const t = Math.log(line / low) / Math.log(layers[above].hz / low);
    mix[above - 1].share = Math.cos((t * Math.PI) / 2);
    mix[above].share = Math.sin((t * Math.PI) / 2);
  }
  mix.forEach((layer, i) => (layer.gain = layer.share * layers[i].level));
  return mix;
}

/**
 * How far the recorded engine is muffled, as a low-pass cutoff in Hz: brighter with the revs and
 * brighter still under load, and darker for a slow diesel (`diesel` 0 to 1).
 */
export const engineCutoff = (rpm, load, diesel = 0) => (1500 + rpm * 0.35 + load * 1200) * (1 - diesel * 0.35);

/**
 * The body of the engine's sound under load, as the gain in decibels of a shelf below
 * `ENGINE_BODY_HZ`: pulling up a hill fills it out by `ENGINE_BODY`, and with the foot off it
 * thins. At the light load of a steady cruise it is as the `set` has it.
 */
export const ENGINE_BODY = 3;
export const ENGINE_BODY_HZ = 240;
const CRUISING = 0.3;
export const engineBody = (load, set = ENGINE_SET) =>
  ENGINE_SETS[set].body + (ENGINE_BODY * (load - CRUISING)) / (1 - CRUISING);

/** The rotor loops: the helicopters' and the plane's. */
export const ROTOR_FILES = { helicopter: 'rotor-heli', plane: 'rotor-plane' };
const ROTOR_LEVEL = { helicopter: 0.2, plane: 0.21 };

export const RAIN_FILE = 'rain';
const RAIN_LEVEL = 0.22;

/** What is heard working or passing in the world (see placed.js): a train rolling, a steam engine, a sawmill. */
export const WORLD_FILES = { rail: 'rail', steam: 'steam', saw: 'saw' };

/** The tyres rolling, by what they roll on. A puddle is the water's wash, lighter. */
export const TYRE_FILES = {
  gravel: 'tyres-gravel',
  grass: 'tyres-grass',
  tarmac: 'tyres-tarmac',
  snow: 'tyres-snow',
  sand: 'tyres-sand',
  leaves: 'tyres-leaves',
  crop: 'tyres-crop',
  water: 'wade',
  puddle: 'wade',
  mud: 'mud',
};
/** How loud each is at full pace, before the master volume. */
const TYRE_LEVEL = {
  gravel: 0.075,
  grass: 0.037,
  tarmac: 0.027,
  snow: 0.018,
  sand: 0.0102,
  leaves: 0.0102,
  crop: 0.03,
  water: 0.1,
  puddle: 0.06,
  mud: 0.1,
};

/**
 * Every kind of ground the surfaces send to `sound.surface` (see `effectAt` in surfaces.js), and
 * which rolling loop it has.
 */
export const SURFACE_TYRES = {
  grass: 'by-ground',
  water: 'water',
  puddle: 'puddle',
  mud: 'mud',
  snow: 'snow',
  leaves: 'leaves',
  sand: 'sand',
  crop: 'crop',
};

/**
 * Which rolling loop sounds under the tyres: the surface kind says (see `SURFACE_TYRES`), and on
 * plain ground `ground` says whether it is a paved road ('tarmac'), a gravel road or a dirt track
 * ('gravel'), or the open grass.
 */
export function tyreBed(kind, ground = 'grass') {
  const bed = SURFACE_TYRES[kind];
  if (bed === 'by-ground') return ground === 'tarmac' || ground === 'gravel' ? ground : 'grass';
  return bed ?? null;
}

/** How loud and how fast the loop `name` of `TYRE_FILES` plays at a `pace` of 0 to 1 (a speed of 8 m/s is 1). */
export const tyreGain = (name, pace) => TYRE_LEVEL[name] * pace;
export const tyreRate = pace => 0.85 + 0.4 * pace;

/** How loud the rain is for a `rain` of 0 to 1. */
export const rainVolume = rain => rain * RAIN_LEVEL;

/**
 * How loud and how fast the rotor loop plays. `level` is 0 to 1, `rate` how fast the blades beat:
 * 4 to 18 for the helicopters, 18 to 44 for the plane.
 */
export const rotorGain = (plane, level) => level * ROTOR_LEVEL[plane ? 'plane' : 'helicopter'];
export const rotorRate = (plane, rate) => (plane ? 0.85 + (rate - 18) * 0.0135 : 0.6 + (rate - 4) * 0.04);

/** Every file the module plays, without the extension. */
export const RECORDED_FILES = [
  ...new Set([
    ...Object.values(ANIMAL_FILES).flat(),
    ...Object.values(HORN_FILES),
    ...TOOT_FILES,
    ...Object.values(ROTOR_FILES),
    RAIN_FILE,
    ...Object.values(TYRE_FILES),
    ...Object.keys(ENGINE_SETS).flatMap(engineFiles),
    ...Object.values(WORLD_FILES),
    ...BUMP_FILES,
    ...STONE_FILES,
    SPLASH_FILE,
    ...Object.values(WIND_FILES),
  ]),
];

/** The short sounds that play the moment something happens, fetched as the game starts so the first is never late. */
export const PROMPT_FILES = [HORN_FILES.beep, ...TOOT_FILES, ...BUMP_FILES];
/**
 * The sounds fetched one after another once the game is under way, and held as they came until
 * one is wanted: the other horns, the splash and every animal's call, so that none is late.
 */
export const EARLY_FILES = [
  HORN_FILES.air,
  SPLASH_FILE,
  HORN_FILES.rail,
  ...Object.values(ANIMAL_FILES).flat(),
  HORN_FILES.ship,
];
/** How long a sound that had to wait for its file may still begin, in seconds: after that the moment has passed. */
export const LATE = 0.6;
/** How many of the short sounds stay decoded at once: the ones played last. */
const RECENT = 8;

/** Picks one of `files`, never the one picked last under `key` in `last`. */
export function pickVariant(files, key, last, random = Math.random) {
  const choices = files.filter(file => file !== last[key]);
  const file = choices[Math.floor(random() * choices.length)] ?? files[0];
  last[key] = file;
  return file;
}

/**
 * Plays the recordings into `destination`, from the `library` of nature.js. Every call says
 * whether it played or will: one whose file hasn't loaded waits for it in silence, and plays if
 * it comes within `LATE`.
 */
export function createRecordings(context, destination, library, { random = Math.random } = {}) {
  const output = context.createGain();
  output.gain.value = 1;
  output.connect(destination);
  const last = {};
  // The short sounds played last, newest at the end: the rest are let go once decoded.
  const recent = [];

  function play(buffer, { level, rate = 1, start, cutoff = 0, pan = 0, send = null, attack = 0 }) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = context.createGain();
    const at = Math.max(start, context.currentTime);
    if (attack > 0) {
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + attack);
    } else gain.gain.value = level;
    let tail = source;
    if (cutoff && cutoff < Infinity) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      tail = tail.connect(filter);
    }
    tail = tail.connect(gain);
    let wet = null;
    if (send && send.level > 0) {
      wet = context.createGain();
      wet.gain.value = send.level;
      gain.connect(wet).connect(send.node);
    }
    if (pan && context.createStereoPanner) {
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      tail = tail.connect(panner);
    }
    tail.connect(output);
    source.onended = () => {
      tail.disconnect();
      wet?.disconnect();
    };
    source.start(at);
  }

  /**
   * One sound, once, through a gain: duller for a far-off one (`cutoff`), to one side (`pan`, -1
   * to 1), into the place's echo (`send`: { node, level }) and coming up over `attack` seconds.
   */
  function shot(name, options) {
    const start = options.start ?? context.currentTime;
    const index = recent.indexOf(name);
    if (index >= 0) recent.splice(index, 1);
    recent.push(name);
    while (recent.length > RECENT) {
      const old = recent.shift();
      // The prompt ones stay: the horn must never wait.
      if (!PROMPT_FILES.includes(old)) library.forget(old);
    }
    const buffer = library.get(name);
    if (buffer) {
      play(buffer, { ...options, start });
      return true;
    }
    library.want(name, loaded => {
      if (context.currentTime <= start + LATE) play(loaded, { ...options, start });
    });
    return false;
  }

  /**
   * A loop that begins once its file has loaded, at the gain it is given, into `into`. It plays
   * until it is told to `rest`, a while after which it stops; `ready` starts it again. It starts
   * anywhere in the recording, or, for a loop of an engine, as `ready` is told: `at` a part of a
   * stroke, `hz` strokes a second, at the time `when` and the speed `rate`.
   */
  function loop(name, into = output) {
    let source = null;
    let quietSince = null;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(into);
    const halt = () => {
      if (!source) return;
      source.stop();
      source.disconnect();
      source = null;
    };
    return {
      gain: gain.gain,
      get rate() {
        return source?.playbackRate;
      },
      get playing() {
        return Boolean(source);
      },
      /** True once it has loaded; until then fetches it. */
      loaded() {
        if (source || library.get(name)) return true;
        library.want(name);
        return false;
      },
      /** True when it is playing; if it isn't loaded yet, fetches it. */
      ready(engine = null) {
        quietSince = null;
        const buffer = library.get(name);
        if (!buffer) {
          library.want(name);
          return false;
        }
        if (!source) {
          source = context.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          // Inside the sound: a browser may leave the encoder's silence at the ends of the buffer.
          const { start, end } = loopWindow(buffer);
          let length = end - start;
          let from = random() * length;
          if (engine) {
            // Whole strokes, to the last part of a sample, so that it keeps step for as long as it plays.
            const strokes = Math.round(length * engine.hz);
            length = strokes / engine.hz;
            from = (Math.floor(random() * strokes) + engine.at) / engine.hz;
            source.playbackRate.value = engine.rate;
          }
          if (start > 0 || start + length !== buffer.duration) {
            source.loopStart = start;
            source.loopEnd = start + length;
          }
          source.connect(gain);
          source.start(engine?.when ?? 0, start + from);
        }
        return true;
      },
      /** Told every frame it is not wanted: once it has had `after` seconds to fade, it stops playing. */
      rest(now, after = 3) {
        if (!source) return;
        quietSince ??= now;
        if (now - quietSince > after) halt();
      },
      /** Stops for good and lets go of everything. */
      stop() {
        halt();
        gain.disconnect();
      },
    };
  }

  /**
   * The engine of a `set` of `ENGINE_SETS`: its loops sharing the sound by the revs, through a
   * shelf for the body of it under load and one filter that muffles it. `ready` says whether it is
   * playing: false while a file is still loading. `stop` ends it and lets its recordings go.
   */
  function engine(set = ENGINE_SET) {
    const body = context.createBiquadFilter();
    body.type = 'lowshelf';
    body.frequency.value = ENGINE_BODY_HZ;
    body.gain.value = engineBody(CRUISING, engineSet(set));
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.5;
    const volume = context.createGain();
    volume.gain.value = 0;
    body.connect(tone).connect(volume).connect(output);
    const files = engineFiles(set);
    const layers = files.map(file => loop(file, body));
    // All at one moment, a little ahead, and all at the speed of one firing line: in step from then on.
    function begin() {
      const when = context.currentTime + 0.03;
      const { layers: recorded, span } = ENGINE_SETS[engineSet(set)];
      recorded.forEach(({ hz, at }, i) => layers[i].ready({ hz, at, when, rate: span[0] / hz }));
    }
    return {
      set,
      body: body.gain,
      tone: tone.frequency,
      volume: volume.gain,
      /** The engine's sound, to send on elsewhere as well. */
      out: volume,
      layers,
      /** True once every file has loaded; until then fetches them, all at once. */
      ready() {
        if (layers[0].playing) return true;
        if (!layers.map(layer => layer.loaded()).every(Boolean)) return false;
        begin();
        return true;
      },
      /** Ends it. `keep` names the files something else still plays, which stay loaded. */
      stop(keep = []) {
        for (const layer of layers) layer.stop();
        volume.disconnect();
        for (const file of files) if (!keep.includes(file)) library.forget(file);
      },
    };
  }

  return {
    loop,
    engine,

    /**
     * An animal's call from a way off. Two wolves howl, the second a little later and higher, from
     * close by the first.
     * `where` places it: { gain, cutoff, pan } from `placeSound` (see space.js), and `send` is the
     * place's echo.
     */
    animal(kind, start = context.currentTime, where = null, send = null) {
      const name = pickVariant(ANIMAL_FILES[kind], kind, last, random);
      const level = ANIMAL_LEVEL[kind] * (where?.gain ?? 1);
      const rate = 0.95 + random() * 0.1;
      const cutoff = Math.min(kind === 'howl' ? 3200 : 4200, where?.cutoff ?? Infinity);
      const pan = where?.pan ?? 0;
      const played = shot(name, { level, rate, start, cutoff, pan, send });
      if (kind === 'howl') {
        // The other wolf's recording, so the second never echoes the first.
        const second = ANIMAL_FILES.howl.find(file => file !== name) ?? name;
        shot(second, { level: level * 0.65, rate: rate * 1.12, start: start + 0.9, cutoff, pan: pan * 0.7, send });
      }
      return played;
    },

    /**
     * A horn, `level` 0 to 1 for how near it is, also played into `send` if given (the place's
     * echo), and placed by `where` like an animal's call.
     */
    horn(kind, level = 1, send = null, start = context.currentTime, where = null) {
      return shot(HORN_FILES[kind], {
        level: HORN_LEVEL[kind] * level * (where?.gain ?? 1),
        start,
        send,
        attack: HORN_ATTACK,
        cutoff: where?.cutoff ?? 0,
        pan: where?.pan ?? 0,
      });
    },

    /** Another traveller's toot, from a little way off, placed by `where` like an animal's call. */
    toot(start = context.currentTime, where = null, send = null) {
      const name = pickVariant(TOOT_FILES, 'toot', last, random);
      return shot(name, {
        level: TOOT_LEVEL * (where?.gain ?? 1),
        rate: 0.95 + random() * 0.1,
        start,
        cutoff: Math.min(3500, where?.cutoff ?? Infinity),
        pan: where?.pan ?? 0,
        send,
        attack: HORN_ATTACK,
      });
    },

    /** A knock through the car, `level` 0 to 1 for how hard: dull, and never with a sharp edge. */
    bump(level, start = context.currentTime) {
      const name = pickVariant(BUMP_FILES, 'bump', last, random);
      return shot(name, {
        level: BUMP_LEVEL * level,
        rate: 0.85 + random() * 0.3,
        start,
        cutoff: BUMP_CUTOFF,
        attack: BUMP_ATTACK,
      });
    },

    /** A ringing rock: its three notes, one after another from `start` on, placed by `where` like an animal's call. */
    stone(start = context.currentTime, where = null, send = null) {
      STRIKES.forEach(([after, level], i) =>
        shot(STONE_FILES[i], {
          level: STONE_LEVEL * level * (where?.gain ?? 1),
          rate: 0.98 + random() * 0.04,
          start: start + after,
          cutoff: where?.cutoff ?? 0,
          pan: where?.pan ?? 0,
          send,
        }),
      );
    },

    /** A wheel running into water, `level` 0 to 1 for how fast; into mud it is slower and duller. */
    splash(level, muddy = false, start = context.currentTime) {
      const rate = muddy ? 0.7 + random() * 0.1 : 0.9 + random() * 0.2;
      return shot(SPLASH_FILE, { level: SPLASH_LEVEL * level, rate, start, cutoff: muddy ? 1400 : 6000 });
    },
  };
}
