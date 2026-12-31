// Every sound is a recording: the music, the nature sounds under it (nature.js), the engines,
// horns, animal calls, rain, tyres, splashes, bumps, rotors and wind (recorded.js), and what works
// or passes in the world (placed.js). One whose file has not loaded yet waits for it in silence.
// Only the first responders' sirens (siren.js) and the icebreaker (shipsound.js) are synthesised.
// Everything is heard in the place the car is in and leaves through a limiter (space.js).
import { createMusic } from './music.js';
import { createLibrary, createNature } from './nature.js';
import { createPlaced } from './placed.js';
import { createShipSound } from './shipsound.js';
import { createSiren, passingShare } from './siren.js';
import { createLimiter, createSpace, echoPlace, echoSend, placeSound } from './space.js';
import {
  EARLY_FILES,
  ENGINE_LIFT,
  ENGINE_SET,
  PROMPT_FILES,
  RAIN_FILE,
  ROTOR_FILES,
  TYRE_FILES,
  WIND_FILES,
  createRecordings,
  engineBody,
  engineCutoff,
  engineFiles,
  engineLoad,
  engineLoudness,
  engineMix,
  engineSet,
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

/** How long after the game starts the first of the `EARLY_FILES` is fetched, and how long after each the next, in seconds. */
const EARLY_AFTER = 1.5;
const EARLY_EVERY = 0.9;
/** How far off, and to which side, a call or a toot is heard when nobody says where it came from. */
const SOMEWHERE = { gain: 1, cutoff: Infinity };
/** How far off the other travellers' toots and the animals' calls can be heard, in metres. */
const CALL_REACH = 160;
/** The distance their loudness was set to be heard from, and how much louder they may be from nearer. */
const CALL_FROM = 25;
const CLOSER = 1.3;
/** How bright a rotor is with nothing said of where it is, as a low-pass cutoff in hertz. */
const SKY_BRIGHT = 9900;
const HERE = { x: 0, z: 0, yaw: 0 };

/** How far off a pitch or a loudness may be, as a part of it, without being heard: a few hundredths of a semitone. */
const UNHEARD = 0.002;

/**
 * `woken` is the browser's sound, woken already while the game loaded (see main.js), or null.
 * `heard` and `onHeard` are the music already played, and who to tell of more (see music.js).
 */
export function createAudio(woken = null, { heard, onHeard } = {}) {
  let context;
  let master;
  let space;
  let placed;
  let library;
  let music;
  let nature;
  let siren;
  let farSiren;
  let ship;
  let recorded;
  // The engine that is sounding, and the one that was, fading out.
  let recordedEngine = null;
  let oldEngine = null;
  let engineSend;
  let rainLoop;
  let tyreLoops;
  let rotorLoops;
  // The rotor's way out, which places it in the sky.
  let rotorTone;
  let rotorPan = null;
  let breezeLoop;
  let blizzardLoop;
  let tyreName = null;
  let enabled = true;
  // The music can be turned off on its own, leaving every other sound on.
  let musicOn = true;
  let enginePitch = 1;
  let engineDiesel = 0;
  let engineKind = ENGINE_SET;
  let surface = 'grass';
  let surfacePace = 0;
  // Where the world's sounds are heard from, the last the game said: the camera.
  let listener = null;
  // The files still to fetch ahead, and when the next goes.
  let early = [];
  let earlyAt = Infinity;
  // Where each parameter was last sent gliding to, and with what time constant.
  const gliding = new WeakMap();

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

  function initialise() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error('Web Audio is not available');
    context = woken ?? new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    // Everything leaves through the limiter: the loudest moment never clips.
    master.connect(createLimiter(context, context.destination).input);
    // The echo of the place: the tunnel's ring, a wood's soft scatter, the valley's faint return.
    space = createSpace(context, master);
    space.prepare();
    siren = createSiren(context, master, space.bus);
    farSiren = createSiren(context, master);

    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // Brown noise: deep and soft, the raw material for the ice and the hull.
    const rumble = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const deep = rumble.getChannelData(0);
    let last = 0;
    for (let i = 0; i < deep.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      deep[i] = last * 3.5;
    }
    ship = createShipSound(context, master, { deep: rumble, noise });

    music = createMusic(context, master, { heard, onHeard });
    library = createLibrary(context);
    nature = createNature(context, master, { library });
    recorded = createRecordings(context, master, library);
    placed = createPlaced(context, master, library);
    for (const name of PROMPT_FILES) library.want(name);
    // The engine's part in the echo of the place.
    engineSend = context.createGain();
    engineSend.gain.value = 0;
    engineSend.connect(space.bus);
    startEngine();
    breezeLoop = recorded.loop(WIND_FILES.breeze);
    blizzardLoop = recorded.loop(WIND_FILES.blizzard);
    rainLoop = recorded.loop(RAIN_FILE);
    tyreLoops = Object.fromEntries(Object.entries(TYRE_FILES).map(([name, file]) => [name, recorded.loop(file)]));
    rotorTone = context.createBiquadFilter();
    rotorTone.type = 'lowpass';
    rotorTone.Q.value = 0.5;
    rotorTone.frequency.value = SKY_BRIGHT;
    if (context.createStereoPanner) {
      rotorPan = context.createStereoPanner();
      rotorTone.connect(rotorPan).connect(master);
    } else rotorTone.connect(master);
    rotorLoops = Object.fromEntries(
      Object.entries(ROTOR_FILES).map(([name, file]) => [name, recorded.loop(file, rotorTone)]),
    );
  }

  /** The engine of the vehicle chosen, in place of the one that was: that one fades and lets its recordings go. */
  function startEngine() {
    if (recordedEngine?.set === engineKind) return;
    if (recordedEngine) {
      oldEngine?.engine.stop(engineFiles(engineKind));
      oldEngine = { engine: recordedEngine, until: context.currentTime + 0.6 };
      glide(recordedEngine.volume, 0, context.currentTime, 0.12);
    }
    recordedEngine = recorded.engine(engineKind);
    recordedEngine.out.connect(engineSend);
  }

  /**
   * How a sound at (x, z) sits for the listener, or somewhere off to one side if nobody knows
   * where it is. With `from`, its loudness is against the distance it was set to be heard from:
   * as loud as ever from there, a little louder from nearer and quieter from further.
   */
  function whereabouts(x, z, reach, from = 0) {
    if (!listener || !Number.isFinite(x) || !Number.isFinite(z))
      return { ...SOMEWHERE, pan: (Math.random() - 0.5) * 0.9 };
    const where = placeSound(listener, x, z, reach);
    if (from > 0) where.gain = Math.min(CLOSER, where.gain / placeSound(HERE, 0, from, reach).gain);
    return where;
  }

  /** The echo of the place for a `kind` of sound that is about to play: { node, level }, or null where there is none. */
  function echo(kind, place = space.place) {
    const level = echoSend(place, kind);
    if (level <= 0) return null;
    space.touch(context.currentTime, 4);
    return { node: space.bus, level };
  }

  async function ready() {
    if (!context) initialise();
    if (context.state !== 'running') await context.resume();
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
        early = [...EARLY_FILES];
        earlyAt = context.currentTime + EARLY_AFTER;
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

    /**
     * A friendly two-note beep, or the lorry's deep air horn, ringing in the tunnel. Another's horn
     * is heard from where it is, (x, z); the car's own, with no place given, from the middle.
     */
    horn(inTunnel = false, kind = 'beep', x = null, z = null) {
      if (!playable()) return false;
      const own = x === null;
      const send = echo('horn', inTunnel ? 'tunnel' : space.place);
      recorded.horn(
        kind === 'air' ? 'air' : 'beep',
        1,
        send,
        context.currentTime,
        own ? null : whereabouts(x, z, CALL_REACH),
      );
      return true;
    },

    /** The horn while the car's siren sounds changes the siren for a few seconds. False if it is silent. */
    sirenHorn: () => Boolean(playable() && siren.press()),

    /**
     * The engine of the vehicle chosen: `set` names its recordings (see `ENGINE_SETS`), `pitch` is
     * lower for a bigger engine of the kind and higher for a smaller, and a `diesel` from 0 to 1
     * damps it further and makes it a little quieter.
     */
    setEngine(pitch = 1, diesel = 0, set = ENGINE_SET) {
      enginePitch = pitch;
      engineDiesel = diesel;
      engineKind = engineSet(set);
      if (context) startEngine();
    },

    /** The other travellers' reply: another car's horn, a little way off, from (x, z) if given. */
    otherHorn(x, z) {
      if (playable()) recorded.toot(context.currentTime, whereabouts(x, z, CALL_REACH, CALL_FROM), echo('horn'));
    },

    /** A ringing rock at (x, z) answers, `after` seconds from now. Its notes are fetched the first time it is asked to. */
    rockRings(x, z, after = 0) {
      if (playable())
        recorded.stone(context.currentTime + after, whereabouts(x, z, CALL_REACH, CALL_FROM), echo('call'));
    },

    /** The railbus's two-note horn, quieter the further away it is, from (x, z) if given. */
    trainHorn(distance, x, z) {
      const level = Math.max(0, 1 - distance / 260);
      if (!playable() || level <= 0) return;
      // How loud it is has been said: only the side and the dullness come from where it is.
      const where = Number.isFinite(x) ? { ...whereabouts(x, z, 400), gain: 1 } : null;
      recorded.horn('rail', level, echo('horn'), context.currentTime, where);
    },

    /** The ferry's deep horn: `blasts` long low notes, quieter the further away it is, from (x, z) if given. */
    shipHorn(distance, blasts = 1, x, z) {
      const level = Math.max(0, 1 - distance / 400);
      if (!playable() || level <= 0) return;
      const now = context.currentTime;
      const where = Number.isFinite(x) ? { ...whereabouts(x, z, 400), gain: 1 } : null;
      // The recording is one long blast; a second one follows it.
      for (let k = 0; k < blasts; k++) recorded.horn('ship', level, echo('horn'), now + k * 6, where);
    },

    /** A floe `size` metres across breaks under the icebreaker's bow, `distance` metres off. */
    iceBreaks(distance, size) {
      if (playable()) ship.breaks(distance, size);
    },

    /**
     * The rotor of a helicopter, or the engine of the plane if `plane`: `level` 0 to 1 for how
     * loud, `rate` for how fast the blades beat. The recording plays faster as the blades do. `at`, { x, y, z },
     * is where it is in the sky: duller far off, and to the side it is on.
     */
    rotor(level, rate, plane = false, at = null) {
      if (!context) return;
      const now = context.currentTime;
      const kind = plane ? 'plane' : 'helicopter';
      const loop = rotorLoops[kind];
      const live = level > 0.01 && loop.ready();
      for (const [name, other] of Object.entries(rotorLoops)) {
        const sounding = name === kind && live;
        glide(other.gain, sounding ? rotorGain(plane, level) : 0, now, 0.2);
        if (!sounding) other.rest(now);
      }
      if (!live) return;
      glide(loop.rate, rotorRate(plane, rate), now, 0.3);
      if (!at || !listener) return;
      const { cutoff, pan } = placeSound(listener, at.x, at.z, 400, at.y - (listener.y ?? at.y));
      glide(rotorTone.frequency, cutoff, now, 0.3);
      if (rotorPan) glide(rotorPan.pan, pan, now, 0.3);
    },

    /** An animal's call, a moment after what set it off, from (x, z) if given. */
    animal(kind, x, z) {
      if (!playable()) return;
      recorded.animal(kind, context.currentTime + 0.25, whereabouts(x, z, CALL_REACH, CALL_FROM), echo('call'));
    },

    bump(strength) {
      if (playable()) recorded.bump(Math.min(1, strength / 5.6));
    },

    /** What the tyres are on and how fast they're turning, every frame while driving. */
    surface(kind, speed, ground = 'grass') {
      const entering = kind !== surface;
      surface = kind;
      tyreName = tyreBed(kind, ground);
      surfacePace = Math.min(1, speed / 8);
      if (!playable() || speed < 0.6) return;
      if (entering && (kind === 'water' || kind === 'puddle' || kind === 'mud') && speed > 2.5) {
        recorded.splash(surfacePace, kind === 'mud');
      }
    },

    /**
     * Called every frame. `throttle` is 0 to 1; `rpm`, the engine's revs, if the driving knows
     * them, or else they follow the speed; `engineOn` is false when the car is parked (paused, or
     * the night at camp), which lets the engine fall silent. `siren` is the vehicle whose siren the
     * car sounds, if it does, and `echoing` whether that is in a tunnel; `passing` is another one
     * about on the road with its siren on, { kind, distance, x, z }. `icebreaker` is the icebreaker's hull,
     * where it is and how fast it goes. `changing` is the seconds left of a gear change, through
     * which the engine eases off; `tunnel` whether the car is in one; `listener` where the world is
     * heard from, { x, y, z, yaw } of the camera; and `others` what is working or passing near, as
     * [{ id, kind, x, z }] (see placed.js).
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
      changing = 0,
      tunnel = false,
      listener: from = null,
      others = [],
    }) {
      if (!context) return;
      listener = from;
      const heard = enabled && active && context.state === 'running';
      siren.update(heard ? sounding : null, { echoing });
      if (heard && sounding && echoing) space.touch(context.currentTime);
      // One passing is faint and dull, and only near; the car's own drowns it.
      const near = heard && !sounding && passing ? passingShare(passing.distance) : 0;
      if (near > 0) {
        const { pan = 0 } = listener && Number.isFinite(passing.x) ? placeSound(listener, passing.x, passing.z) : {};
        farSiren.update(passing.kind, { share: near, bright: 700 + 1600 * near, pan });
      } else farSiren.update(null);
      ship.update(heard ? icebreaker : null, x, z);
      const now = context.currentTime;
      glide(master.gain, enabled && active ? 0.6 : 0, now, 0.15);
      music.update(enabled && active && musicOn);
      nature.update({ x, z, day, rain, on: enabled && active });

      space.set(echoPlace(tunnel, nature.place()), now);
      space.update(now);
      placed.update(listener, others, now, heard);
      // The files fetched ahead, one at a time, so none is late when it is wanted.
      if (now > earlyAt && early.length) {
        library.keep(early.shift());
        earlyAt = now + EARLY_EVERY;
      }

      const rpm = revs ?? engineRpm(speed, throttle);
      const load = engineLoad(throttle, changing);
      const loudness = engineLoudness(rpm, load, engineDiesel) * (changing > 0 ? ENGINE_LIFT : 1);
      const fade = engineOn ? 0.15 : 0.4;
      // The engine plays once its files have loaded; until then there is none.
      const recordedOn = recordedEngine.ready();
      if (recordedOn) {
        // Through a gear change the revs fall to the next gear's rather than jump there.
        const slide = changing > 0 ? 0.14 : 0.08;
        engineMix(rpm, enginePitch, recordedEngine.set).forEach(({ gain, rate }, i) => {
          const layer = recordedEngine.layers[i];
          glide(layer.gain, gain, now, slide);
          glide(layer.rate, rate, now, slide);
        });
        glide(recordedEngine.tone, engineCutoff(rpm, load, engineDiesel), now, 0.1);
        glide(recordedEngine.body, engineBody(load, recordedEngine.set), now, 0.12);
      }
      const engineHeard = engineOn && recordedOn;
      glide(
        recordedEngine.volume,
        engineHeard ? engineVolume(loudness, recordedEngine.set) : 0,
        now,
        changing > 0 ? 0.08 : fade,
      );
      const ring = engineHeard && heard ? echoSend(space.place, 'engine') : 0;
      glide(engineSend.gain, ring, now, 0.3);
      if (ring > 0) space.touch(now);
      if (oldEngine && now > oldEngine.until) {
        oldEngine.engine.stop(engineFiles(recordedEngine.set));
        oldEngine = null;
      }

      const pace = engineOn ? surfacePace : 0;
      // The recorded loop of the ground under the tyres, once it has loaded.
      for (const [name, loop] of Object.entries(tyreLoops)) {
        const wanted = name === tyreName && pace > 0.01;
        const live = wanted && loop.ready();
        glide(loop.gain, live ? tyreGain(name, pace) : 0, now, 0.25);
        if (live) glide(loop.rate, tyreRate(pace), now, 0.2);
        else loop.rest(now);
      }
      // A breeze that comes and goes on its own, rather than a rush that follows the speed.
      const gust = (0.5 + 0.5 * Math.sin(now * 0.11) * Math.sin(now * 0.047 + 1.3)) ** 2;
      const breeze = 0.003 + gust * 0.007 + Math.min(8, Math.abs(speed)) * 0.0003;
      glide(breezeLoop.gain, breezeLoop.ready() ? windVolume('breeze', breeze) : 0, now, 0.8);
      const rainFalls = rain > 0.01 && rainLoop.ready();
      glide(rainLoop.gain, rainFalls ? rainVolume(rain) : 0, now, 0.8);
      if (!rainFalls) rainLoop.rest(now, 6);
      // The wind of a blizzard: a soft, low rush that swells and eases off, never loud.
      const squall = 0.5 + 0.5 * Math.sin(now * 0.31) * Math.sin(now * 0.13 + 0.7);
      const storm = blizzard * (0.008 + squall * 0.014);
      const stormOn = blizzard > 0.01 && blizzardLoop.ready();
      glide(blizzardLoop.gain, stormOn ? windVolume('blizzard', storm) : 0, now, 1.2);
      if (!stormOn) blizzardLoop.rest(now, 8);
    },
  };
}
