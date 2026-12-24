// Every sound is a recording: the music, the nature sounds under it (nature.js), and the engine,
// horns, animal calls, rain, tyres, splashes, bumps, rotors and wind (recorded.js). Each of the
// last plays a synthesised stand-in, made here with Web Audio, until its file has loaded. Only the
// first responders' sirens (siren.js) and the icebreaker (shipsound.js) are always synthesised.
import { createMusic } from './music.js';
import { createLibrary, createNature } from './nature.js';
import { createShipSound } from './shipsound.js';
import { createSiren, passingShare } from './siren.js';
import {
  PROMPT_FILES,
  RAIN_FILE,
  ROTOR_FILES,
  TYRE_FILES,
  WIND_FILES,
  createRecordings,
  engineCutoff,
  engineLoudness,
  engineMix,
  engineVolume,
  rainVolume,
  rotorGain,
  rotorRate,
  tyreBed,
  tyreGain,
  tyreRate,
  windVolume,
} from './recorded.js';

/**
 * Engine speed for a road speed in m/s: a four-speed gearbox that shifts up
 * at the end of each band, so the revs climb and drop like a real car's.
 */
export function engineRpm(speed, throttle) {
  const v = Math.abs(speed);
  const shifts = [0, 3.6, 7.2, 10.6, 16];
  if (v < 0.4) return 850 + throttle * 700; // idling, or blipping the throttle while stopped
  const gear = Math.max(0, shifts.findIndex(top => v < top) - 1);
  const t = Math.min(1, (v - shifts[gear]) / (shifts[gear + 1] - shifts[gear]));
  return (gear === 0 ? 1000 : 1500) + t * 2300 + throttle * 250;
}

/**
 * The soft sound under the tyres on each surface until its recorded loop has loaded: muffled noise,
 * plus bubbles in water and an occasional crunch on leaves. Snow only hushes: it lies over the whole
 * of the winter, and a crunch every moment there would never let up.
 */
const SURFACE_BEDS = {
  water: { cutoff: 700, gain: 0.035, bubbles: 1 },
  puddle: { cutoff: 900, gain: 0.02, bubbles: 0.5 },
  mud: { cutoff: 420, gain: 0.03, bubbles: 0.8 },
  snow: { cutoff: 1200, gain: 0.005, bubbles: 0 },
  leaves: { cutoff: 2400, gain: 0.004, bubbles: 0 },
  sand: { cutoff: 1400, gain: 0.005, bubbles: 0 },
  // Stalks brushing along the car, a soft hush.
  crop: { cutoff: 2600, gain: 0.008, bubbles: 0 },
};

/** How far off a pitch or a loudness may be, as a part of it, without being heard: a few hundredths of a semitone. */
const UNHEARD = 0.002;

/** `woken` is the browser's sound, woken already while the game loaded (see main.js), or null. */
export function createAudio(woken = null) {
  let context;
  let master;
  let echoSend;
  let engine;
  let windGain;
  let rainGain;
  let stormGain;
  let bed;
  let rotor;
  let music;
  let nature;
  let siren;
  let farSiren;
  let ship;
  let recorded;
  let recordedEngine;
  let rainLoop;
  let tyreLoops;
  let rotorLoops;
  let breezeLoop;
  let blizzardLoop;
  let tyreName = null;
  // Whether the recorded loop under the tyres was playing last frame, which silences the bubbles and crackles.
  let rolling = false;
  let noise;
  let enabled = true;
  // The music can be turned off on its own, leaving every other sound on.
  let musicOn = true;
  let enginePitch = 1;
  let engineDiesel = 0;
  let surface = 'grass';
  let surfacePace = 0;
  let nextCrackle = 0;
  let nextBubble = 0;
  // Where each parameter was last sent gliding to, and with what time constant.
  const gliding = new Map();

  /**
   * Glides a parameter towards `value` from `start`, as setTargetAtTime does, unless it is already
   * gliding there, or so near there that nobody could hear the difference, with the same time constant.
   * Every new glide is one more thing for the browser's sound to work through, sixty times a second.
   */
  function glide(param, value, start, timeConstant) {
    let last = gliding.get(param);
    if (!last) gliding.set(param, (last = { value: NaN, timeConstant: NaN }));
    const same = Math.abs(value - last.value) <= Math.abs(value) * UNHEARD;
    if (same && last.timeConstant === timeConstant) return;
    last.value = value;
    last.timeConstant = timeConstant;
    param.setTargetAtTime(value, start, timeConstant);
  }

  function noiseSource(filterType, frequency, gainValue) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.value = gainValue;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return gain;
  }

  function initialise() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error('Web Audio is not available');
    context = woken ?? new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);

    // A feedback delay gives the horn its echo inside the tunnel.
    const delay = context.createDelay(1);
    delay.delayTime.value = 0.23;
    const feedback = context.createGain();
    feedback.gain.value = 0.42;
    echoSend = context.createGain();
    echoSend.gain.value = 0;
    echoSend.connect(delay).connect(feedback).connect(delay);
    delay.connect(master);
    siren = createSiren(context, master, delay);
    farSiren = createSiren(context, master);

    noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // Brown noise: deep and soft, the raw material for the engine and the water.
    const rumble = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const deep = rumble.getChannelData(0);
    let last = 0;
    for (let i = 0; i < deep.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      deep[i] = last * 3.5;
    }
    ship = createShipSound(context, master, { deep: rumble, noise });
    const loop = buffer => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.start(0, Math.random() * 2);
      return source;
    };

    // The engine. Combustion is a train of noisy thumps, so deep noise is
    // pulsed at the firing frequency and muffled by the exhaust, with a soft
    // low tone underneath for body. Nothing in it is a bright, steady pitch.
    const pulses = context.createOscillator();
    const thump = Float32Array.from([0, 1, 0.8, 0.55, 0.35, 0.2, 0.1]);
    pulses.setPeriodicWave(context.createPeriodicWave(thump, new Float32Array(thump.length)));
    const combustion = context.createGain();
    combustion.gain.value = 0.45;
    const pulseDepth = context.createGain();
    pulseDepth.gain.value = 0.16;
    pulses.connect(pulseDepth).connect(combustion.gain);
    const exhaust = context.createBiquadFilter();
    exhaust.type = 'lowpass';
    exhaust.Q.value = 0.5;
    const muffler = context.createBiquadFilter();
    muffler.type = 'lowpass';
    muffler.frequency.value = 1000;
    muffler.Q.value = 0.3;
    // Laptop and phone speakers can't play the deepest rumble; cutting it keeps the growl audible without a boom.
    const trim = context.createBiquadFilter();
    trim.type = 'highpass';
    trim.frequency.value = 75;
    loop(rumble).connect(combustion).connect(exhaust).connect(muffler).connect(trim);
    const body = context.createOscillator();
    body.type = 'triangle';
    const bodyGain = context.createGain();
    bodyGain.gain.value = 0.22;
    body.connect(bodyGain).connect(muffler);
    const volume = context.createGain();
    volume.gain.value = 0;
    trim.connect(volume).connect(master);
    pulses.start();
    body.start();
    engine = { pulses, body, exhaust, muffler, pulseDepth, volume };

    // The tyres in water, snow and leaves: muffled noise whose level and tone follow the surface.
    const bedFilter = context.createBiquadFilter();
    bedFilter.type = 'lowpass';
    bedFilter.Q.value = 0.4;
    const bedTrim = context.createBiquadFilter();
    bedTrim.type = 'highpass';
    bedTrim.frequency.value = 120;
    const bedGain = context.createGain();
    bedGain.gain.value = 0;
    loop(rumble).connect(bedFilter).connect(bedTrim).connect(bedGain).connect(master);
    bed = { filter: bedFilter, gain: bedGain };

    // The helicopter: deep noise chopped into thumps at the blade rate.
    const beat = context.createOscillator();
    beat.setPeriodicWave(context.createPeriodicWave(thump, new Float32Array(thump.length)));
    const chop = context.createGain();
    chop.gain.value = 0;
    const chopDepth = context.createGain();
    chopDepth.gain.value = 0.5;
    beat.connect(chopDepth).connect(chop.gain);
    const rotorFilter = context.createBiquadFilter();
    rotorFilter.type = 'lowpass';
    rotorFilter.frequency.value = 420;
    const rotorTrim = context.createBiquadFilter();
    rotorTrim.type = 'highpass';
    rotorTrim.frequency.value = 70;
    const rotorGain = context.createGain();
    rotorGain.gain.value = 0;
    loop(rumble).connect(chop).connect(rotorFilter).connect(rotorTrim).connect(rotorGain).connect(master);
    beat.start();
    rotor = { beat, gain: rotorGain };

    windGain = noiseSource('lowpass', 260, 0);
    rainGain = noiseSource('highpass', 2400, 0);
    stormGain = noiseSource('lowpass', 520, 0);
    music = createMusic(context, master);
    const library = createLibrary(context);
    nature = createNature(context, master, { library });
    recorded = createRecordings(context, master, library);
    for (const name of PROMPT_FILES) library.want(name);
    recordedEngine = recorded.engine();
    breezeLoop = recorded.loop(WIND_FILES.breeze);
    blizzardLoop = recorded.loop(WIND_FILES.blizzard);
    rainLoop = recorded.loop(RAIN_FILE);
    tyreLoops = Object.fromEntries(Object.entries(TYRE_FILES).map(([name, file]) => [name, recorded.loop(file)]));
    rotorLoops = Object.fromEntries(Object.entries(ROTOR_FILES).map(([name, file]) => [name, recorded.loop(file)]));
  }

  async function ready() {
    if (!context) initialise();
    if (context.state !== 'running') await context.resume();
  }

  /** A short enveloped tone. `end` slides the pitch. */
  function tone(frequency, start, duration, { type = 'sine', end = frequency, volume = 0.11, echo = 0 } = {}) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(end, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(master);
    if (echo) gain.connect(echoSend);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
    oscillator.onended = () => gain.disconnect();
  }

  function burst(filterType, frequency, duration, volume) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noise;
    filter.type = filterType;
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(0, Math.random());
    source.stop(context.currentTime + duration + 0.02);
    source.onended = () => gain.disconnect();
  }

  /** A single bubble: a quiet sine that rises quickly in pitch, the way water does. */
  function bubble(volume) {
    const start = context.currentTime;
    const from = 260 + Math.random() * 420;
    tone(from, start, 0.05 + Math.random() * 0.06, { end: from * (1.8 + Math.random()), volume });
  }

  /** A long rising and falling wolf howl, with a slight waver. */
  function howl(start, pitch, volume) {
    const oscillator = context.createOscillator();
    const wobble = context.createOscillator();
    const depth = context.createGain();
    const gain = context.createGain();
    oscillator.frequency.setValueAtTime(300 * pitch, start);
    oscillator.frequency.linearRampToValueAtTime(560 * pitch, start + 0.7);
    oscillator.frequency.linearRampToValueAtTime(500 * pitch, start + 2);
    oscillator.frequency.linearRampToValueAtTime(380 * pitch, start + 2.7);
    wobble.frequency.value = 5;
    depth.gain.value = 6;
    wobble.connect(depth).connect(oscillator.frequency);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.35);
    gain.gain.setValueAtTime(volume, start + 2);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 2.8);
    oscillator.connect(gain).connect(master);
    for (const node of [oscillator, wobble]) {
      node.start(start);
      node.stop(start + 2.9);
    }
    oscillator.onended = () => gain.disconnect();
  }

  const playable = () => enabled && context && context.state === 'running';

  return {
    /**
     * Builds the sounds ahead of the first click, which takes a moment, so playing doesn't wait for
     * them. They stay silent until start() is called from the click, which lets the browser play them.
     */
    prepare() {
      try {
        if (!context) initialise();
      } catch {
        enabled = false;
      }
    },
    /** Call from a user gesture (the Play button) so the browser allows audio. */
    async start() {
      try {
        // Before waiting for anything, while the click still counts: the music element only
        // gets leave to play from a click.
        if (!context) initialise();
        if (musicOn) music.start();
        nature.start();
        await ready();
      } catch {
        enabled = false;
      }
    },
    isEnabled: () => enabled,
    isMusicOn: () => musicOn,
    /** Turn the music on or off without touching the other sounds. Turned on from a click, it starts at once. */
    setMusic(value) {
      musicOn = value;
      if (value && music && enabled) music.start();
    },
    /** Mute or unmute. Audio itself only starts after start() is called from a click. */
    setEnabled(value) {
      enabled = value;
      if (value && context) ready().catch(() => {});
    },

    /** A friendly two-note beep, or the lorry's deep air horn, echoing in the tunnel. */
    horn(inTunnel = false, kind = 'beep') {
      if (!playable()) return false;
      const now = context.currentTime;
      echoSend.gain.setValueAtTime(inTunnel ? 0.6 : 0, now);
      if (recorded.horn(kind === 'air' ? 'air' : 'beep', 1, echoSend)) return true;
      if (kind === 'air') {
        tone(185, now, 0.75, { type: 'sawtooth', volume: 0.05, echo: 1 });
        tone(233, now, 0.75, { type: 'sawtooth', volume: 0.05, echo: 1 });
        return true;
      }
      tone(523, now, 0.24, { type: 'triangle', echo: 1 });
      tone(659, now, 0.24, { type: 'triangle', echo: 1 });
      return true;
    },

    /** The horn while the car's siren sounds changes the siren for a few seconds. False if it is silent. */
    sirenHorn: () => Boolean(playable() && siren.press()),

    /**
     * Lower for the lorry's big engine, higher for the racing cars'. 1 is the little off-roader.
     * A `diesel` from 0 to 1 gives it a slow, muffled chug: its thumps stand out more, the
     * exhaust is damped further and it is a little quieter.
     */
    setEngine(pitch = 1, diesel = 0) {
      enginePitch = pitch;
      engineDiesel = diesel;
    },

    /** The other travellers' reply: another car's horn, a little way off. */
    otherHorn() {
      if (!playable() || recorded.toot()) return;
      const now = context.currentTime;
      tone(330, now, 0.18, { type: 'square', volume: 0.04 });
      tone(294, now + 0.22, 0.26, { type: 'square', volume: 0.04 });
    },

    /** The railbus's two-note horn, quieter the further away it is. */
    trainHorn(distance) {
      const level = Math.max(0, 1 - distance / 260);
      if (!playable() || level <= 0) return;
      if (recorded.horn('rail', level)) return;
      const now = context.currentTime;
      for (const [start, length] of [
        [0, 0.55],
        [0.7, 0.9],
      ]) {
        tone(311, now + start, length, { type: 'sawtooth', volume: 0.035 * level });
        tone(370, now + start, length, { type: 'sawtooth', volume: 0.03 * level });
      }
    },

    /** The ferry's deep horn: `blasts` long low notes, quieter the further away it is. */
    shipHorn(distance, blasts = 1) {
      const level = Math.max(0, 1 - distance / 400);
      if (!playable() || level <= 0) return;
      const now = context.currentTime;
      // The recording is one long blast; a second one follows it.
      if (recorded.horn('ship', level, null, now)) {
        for (let k = 1; k < blasts; k++) recorded.horn('ship', level, null, now + k * 6);
        return;
      }
      for (let k = 0; k < blasts; k++) {
        tone(110, now + k * 1.6, 1.2, { type: 'sawtooth', volume: 0.05 * level });
        tone(165, now + k * 1.6, 1.2, { type: 'sawtooth', volume: 0.025 * level });
      }
    },

    /** A floe `size` metres across breaks under the icebreaker's bow, `distance` metres off. */
    iceBreaks(distance, size) {
      if (playable()) ship.breaks(distance, size);
    },

    /**
     * The rotor of a helicopter, or the engine of the plane if `plane`: `level` 0 to 1 for how
     * loud, `rate` for how fast the blades beat. The recording plays faster as the blades do.
     */
    rotor(level, rate, plane = false) {
      if (!context) return;
      const now = context.currentTime;
      const kind = plane ? 'plane' : 'helicopter';
      const loop = rotorLoops[kind];
      const live = level > 0.01 && loop.ready();
      for (const [name, other] of Object.entries(rotorLoops)) {
        glide(other.gain, name === kind && live ? rotorGain(plane, level) : 0, now, 0.2);
      }
      if (live) glide(loop.rate, rotorRate(plane, rate), now, 0.3);
      glide(rotor.beat.frequency, rate, now, 0.3);
      glide(rotor.gain.gain, live ? 0 : level * 0.32, now, 0.2);
    },

    animal(kind) {
      if (!playable()) return;
      const now = context.currentTime + 0.25;
      if (recorded.animal(kind, now)) return;
      if (kind === 'quack') {
        [0, 0.24, 0.42].forEach(t => tone(480, now + t, 0.14, { type: 'sawtooth', end: 260, volume: 0.05 }));
      } else if (kind === 'baa') {
        for (let i = 0; i < 6; i++) tone(310 + (i % 2) * 18, now + i * 0.07, 0.09, { type: 'sawtooth', volume: 0.035 });
      } else if (kind === 'moo') {
        tone(118, now, 0.35, { type: 'sawtooth', end: 150, volume: 0.06 });
        tone(150, now + 0.35, 0.75, { type: 'sawtooth', end: 104, volume: 0.06 });
      } else if (kind === 'neigh') {
        // A whinny: a high call that shakes as it falls away.
        for (let i = 0; i < 8; i++)
          tone(860 - i * 60, now + i * 0.07, 0.09, { type: 'sawtooth', end: 800 - i * 60, volume: 0.03 });
      } else if (kind === 'oink') {
        [0, 0.22].forEach(t => tone(180, now + t, 0.14, { type: 'sawtooth', end: 120, volume: 0.06 }));
      } else if (kind === 'hoot') {
        tone(392, now, 0.35, { end: 330, volume: 0.05 });
        tone(392, now + 0.5, 0.6, { end: 311, volume: 0.05 });
      } else if (kind === 'honk') {
        [0, 0.3].forEach(t => tone(560, now + t, 0.16, { type: 'square', end: 470, volume: 0.03 }));
      } else if (kind === 'cluck') {
        [0, 0.13, 0.26].forEach(t => tone(620, now + t, 0.07, { type: 'triangle', end: 480, volume: 0.05 }));
        tone(520, now + 0.42, 0.22, { type: 'triangle', end: 900, volume: 0.05 });
      } else if (kind === 'howl') {
        // Two wolves, the second joining in a little later and a little higher.
        howl(now, 1, 0.045);
        howl(now + 0.9, 1.12, 0.03);
      }
    },

    bump(strength) {
      if (!playable()) return;
      const level = Math.min(1, strength / 5.6);
      if (recorded.bump(level)) return;
      tone(90, context.currentTime, 0.18, { end: 45, volume: 0.14 * level });
    },

    /** What the tyres are on and how fast they're turning, every frame while driving. */
    surface(kind, speed, ground = 'grass') {
      const entering = kind !== surface;
      surface = kind;
      tyreName = tyreBed(kind, ground);
      surfacePace = Math.min(1, speed / 8);
      if (!playable() || speed < 0.6) return;
      const now = context.currentTime;
      const profile = SURFACE_BEDS[kind];
      if (entering && (kind === 'water' || kind === 'puddle' || kind === 'mud') && speed > 2.5) {
        if (!recorded.splash(surfacePace, kind === 'mud')) burst('lowpass', 500, 0.5, 0.05 * surfacePace);
      }
      // The recorded loops have their own splashes and crackles.
      if (rolling) return;
      if (profile?.bubbles && now > nextBubble) {
        bubble(0.012 + 0.012 * surfacePace);
        nextBubble = now + (0.05 + Math.random() * 0.2) / (profile.bubbles * (0.4 + surfacePace));
      }
      if (kind === 'leaves' && now > nextCrackle) {
        burst('highpass', 3200, 0.04, 0.02 * surfacePace);
        nextCrackle = now + (0.14 + Math.random() * 0.25) / (0.4 + surfacePace);
      }
    },

    /**
     * Called every frame. `throttle` is 0 to 1; `rpm`, the engine's revs, if the driving knows
     * them, or else they follow the speed; `engineOn` is false when the car is parked (paused, or
     * the night at camp), which lets the engine fall silent. `siren` is the vehicle whose siren the
     * car sounds, if it does, and `echoing` whether that is in a tunnel; `passing` is another one
     * about on the road with its siren on, { kind, distance }. `icebreaker` is the icebreaker's hull,
     * where it is and how fast it goes.
     */
    update({
      speed,
      throttle = 0,
      rpm: revs,
      engineOn = true,
      active,
      rain,
      blizzard = 0,
      x = 0,
      z = 0,
      day = 1,
      siren: sounding = null,
      echoing = false,
      passing = null,
      icebreaker = null,
    }) {
      if (!context) return;
      const heard = enabled && active && context.state === 'running';
      siren.update(heard ? sounding : null, { echoing });
      // One passing is faint and dull, and only near; the car's own drowns it.
      const near = heard && !sounding && passing ? passingShare(passing.distance) : 0;
      if (near > 0) farSiren.update(passing.kind, { share: near, bright: 700 + 1600 * near });
      else farSiren.update(null);
      ship.update(heard ? icebreaker : null, x, z);
      const now = context.currentTime;
      glide(master.gain, enabled && active ? 0.6 : 0, now, 0.15);
      music.update(enabled && active && musicOn);
      nature.update({ x, z, day, rain, on: enabled && active });

      const rpm = revs ?? engineRpm(speed, throttle);
      const loudness = engineLoudness(rpm, throttle, engineDiesel);
      const fade = engineOn ? 0.15 : 0.4;
      // The recorded engine once its files have loaded, and the synthesised one until then.
      const recordedOn = recordedEngine.ready();
      if (recordedOn) {
        engineMix(rpm, enginePitch).forEach(({ gain, rate }, i) => {
          const layer = recordedEngine.layers[i];
          glide(layer.gain, gain, now, 0.08);
          glide(layer.rate, rate, now, 0.08);
        });
        glide(recordedEngine.tone, engineCutoff(rpm, throttle, engineDiesel), now, 0.1);
      }
      glide(recordedEngine.volume, engineOn && recordedOn ? engineVolume(loudness) : 0, now, fade);
      const firing = (rpm / 30) * enginePitch; // four cylinders, two firings per turn
      glide(engine.pulses.frequency, firing, now, 0.08);
      glide(engine.body.frequency, firing, now, 0.08);
      glide(engine.exhaust.frequency, (220 + rpm * 0.09 + throttle * 200) * enginePitch, now, 0.1);
      glide(engine.muffler.frequency, 1000 - engineDiesel * 380, now, 0.3);
      glide(engine.pulseDepth.gain, 0.16 + engineDiesel * 0.1, now, 0.3);
      glide(engine.volume.gain, engineOn && !recordedOn ? loudness : 0, now, fade);

      const profile = SURFACE_BEDS[surface];
      const pace = engineOn ? surfacePace : 0;
      // The recorded loop of the ground under the tyres, once it has loaded; until then the noise.
      rolling = false;
      for (const [name, loop] of Object.entries(tyreLoops)) {
        const wanted = name === tyreName && pace > 0.01;
        const live = wanted && loop.ready();
        if (live) rolling = true;
        glide(loop.gain, live ? tyreGain(name, pace) : 0, now, 0.25);
        if (live) glide(loop.rate, tyreRate(pace), now, 0.2);
      }
      glide(bed.gain.gain, profile && !rolling ? profile.gain * pace : 0, now, 0.2);
      if (profile) glide(bed.filter.frequency, profile.cutoff, now, 0.1);
      // A breeze that comes and goes on its own, rather than a rush that follows the speed.
      const gust = (0.5 + 0.5 * Math.sin(now * 0.11) * Math.sin(now * 0.047 + 1.3)) ** 2;
      const breeze = 0.003 + gust * 0.007 + Math.min(8, Math.abs(speed)) * 0.0003;
      const breezeOn = breezeLoop.ready();
      glide(breezeLoop.gain, breezeOn ? windVolume('breeze', breeze) : 0, now, 0.8);
      glide(windGain.gain, breezeOn ? 0 : breeze, now, 0.8);
      const rainFalls = rain > 0.01 && rainLoop.ready();
      glide(rainLoop.gain, rainFalls ? rainVolume(rain) : 0, now, 0.8);
      glide(rainGain.gain, rainFalls ? 0 : rain * 0.028, now, 0.5);
      // The wind of a blizzard: a soft, low rush that swells and eases off, never loud.
      const squall = 0.5 + 0.5 * Math.sin(now * 0.31) * Math.sin(now * 0.13 + 0.7);
      const storm = blizzard * (0.008 + squall * 0.014);
      const stormOn = blizzard > 0.01 && blizzardLoop.ready();
      glide(blizzardLoop.gain, stormOn ? windVolume('blizzard', storm) : 0, now, 1.2);
      glide(stormGain.gain, stormOn ? 0 : storm, now, 1.2);
    },
  };
}
