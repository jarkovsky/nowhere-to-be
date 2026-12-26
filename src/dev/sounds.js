// The sound board: every sound that a recording replaced, with the old synthesised version beside
// the new one, for judging by ear, and every engine by kind beside the one engine there was
// before. Open sounds.html while developing (npm run dev). The old versions live in oldsounds.js;
// the new ones are played by the same code the game uses.
import './sounds.css';
import { createLibrary } from '../core/nature.js';
import { EMITTERS, emitterLoop } from '../core/placed.js';
import { PLACES, createSpace, echoSend, placeSound } from '../core/space.js';
import {
  ANIMAL_FILES,
  ENGINE_SETS,
  RAIN_FILE,
  RECORDED_FILES,
  ROTOR_FILES,
  TYRE_FILES,
  WIND_FILES,
  createRecordings,
  engineBody,
  engineCutoff,
  engineLoudness,
  engineMix,
  engineVolume,
  rainVolume,
  rotorGain,
  rotorRate,
  tyreGain,
  tyreRate,
  windVolume,
} from '../core/recorded.js';
import {
  OLD_ANIMALS,
  OLD_HORNS,
  OLD_LOOPS,
  OLD_SHOTS,
  OLD_TYRES,
  OLD_WET,
  kit,
  oldBreeze,
  oldStorm,
} from './oldsounds.js';

/**
 * The pitch the one engine there was had for a vehicle of each kind, and its mix: the first three
 * loops of the start car's, the fastest sped up past its own speed.
 */
const FORMER_PITCH = { diesel: 1, petrol: 1.12, heavy: 0.7, tractor: 1, sports: 1.25 };
function formerMix(rpm, pitch) {
  const layers = ENGINE_SETS.diesel.layers;
  const top = layers[2].hz;
  const line = (rpm / 30) * pitch;
  const mix = engineMix(Math.min(line, top) * 30, 1, 'diesel');
  // Past its fastest recording the old engine only played that one faster.
  if (line > top) mix[2].rate = Math.min(2, line / top);
  return mix;
}

/** A looping recording whose gain and speed follow `value` through the game's own formulas. */
function recordedLoop(rec, file, follow) {
  const loop = rec.loop(file);
  return {
    set(value) {
      if (!loop.ready()) return;
      const { gain, rate } = follow(value);
      loop.gain.value = gain;
      if (rate !== undefined) loop.rate.value = rate;
    },
    stop: () => (loop.gain.value = 0),
  };
}

/**
 * Every row. A `shot` has `old(kit, now)` and `new(rec, now)`; a `loop` has `old(kit, context)` and
 * `new(rec)`, each giving `{ set(value), stop() }`, and a `slider` for the value (`measure` is the
 * value the loudness is measured at).
 */
export function rows() {
  const list = [];
  // Each kind of engine at three loads, through the game's own mix. The old one beside it is the
  // one recording there was, at the pitch a vehicle of the kind had it at, deaf to the load but
  // for its loudness and brightness.
  for (const [set, pitch] of Object.entries(FORMER_PITCH)) {
    for (const [load, label] of [
      [0, 'foot off'],
      [0.3, 'cruising'],
      [1, 'pulling hard'],
    ]) {
      list.push({
        group: `Engine: ${set}`,
        id: `engine-${set}-${load}`,
        label,
        type: 'loop',
        slider: { label: 'revs (idle 850; cruise about 2700)', min: 850, max: 4000, value: 2700, measure: 2700 },
        old: (k, context, rec) => {
          const engine = rec.engine('diesel');
          return {
            set(rpm) {
              if (!engine.ready()) return;
              formerMix(rpm, pitch).forEach(({ gain, rate }, i) => {
                engine.layers[i].gain.value = gain;
                engine.layers[i].rate.value = rate;
              });
              engine.tone.value = engineCutoff(rpm, load);
              engine.volume.value = engineVolume(engineLoudness(rpm, load));
            },
            stop: () => (engine.volume.value = 0),
          };
        },
        new: rec => {
          const engine = rec.engine(set);
          return {
            set(rpm) {
              if (!engine.ready()) return;
              engineMix(rpm, 1, set).forEach(({ gain, rate }, i) => {
                engine.layers[i].gain.value = gain;
                engine.layers[i].rate.value = rate;
              });
              engine.tone.value = engineCutoff(rpm, load);
              engine.body.value = engineBody(load, set);
              engine.volume.value = engineVolume(engineLoudness(rpm, load), set);
            },
            stop: () => (engine.volume.value = 0),
          };
        },
      });
    }
  }
  // What works or passes in the world, as loud and as fast as from so far off (not placed to a side).
  for (const [kind, emitter] of Object.entries(EMITTERS)) {
    list.push({
      group: 'In the world',
      id: `world-${kind}`,
      label: `${kind}, passing at 12 m/s`,
      type: 'loop',
      slider: { label: 'metres away', min: 2, max: emitter.reach, value: 10, measure: 10 },
      old: null,
      new: rec => {
        const loops = emitter.loops.map(loop => rec.loop(loop.file));
        return {
          set(distance) {
            const where = placeSound({ x: 0, z: 0, yaw: 0 }, 0, -distance, emitter.reach);
            emitter.loops.forEach((loop, i) => {
              if (!loops[i].ready()) return;
              const { gain, rate } = emitterLoop(loop, where, 12);
              loops[i].gain.value = gain;
              loops[i].rate.value = rate;
            });
          },
          stop: () => loops.forEach(loop => (loop.gain.value = 0)),
        };
      },
    });
  }
  // The car's beep in the echo of each place.
  for (const place of Object.keys(PLACES)) {
    list.push({
      group: 'Echoes',
      id: `echo-${place}`,
      label: `the car's beep: ${place}`,
      type: 'shot',
      old: null,
      new: (rec, now, space) => {
        space.update(now);
        space.set(place, now);
        space.touch(now, 4);
        return rec.horn('beep', 1, { node: space.bus, level: echoSend(place, 'horn') }, now);
      },
    });
  }
  for (const kind of Object.keys(ANIMAL_FILES)) {
    list.push({
      group: 'Animal calls',
      id: kind,
      label: kind,
      type: 'shot',
      old: (k, now) => OLD_ANIMALS[kind](k, now),
      new: (rec, now) => rec.animal(kind, now),
    });
  }
  list.push({
    group: 'Rain',
    id: 'rain',
    label: 'rain',
    type: 'loop',
    slider: { label: 'rain', min: 0, max: 1, value: 1, measure: 1 },
    old: k => OLD_LOOPS.rain(k),
    new: rec => recordedLoop(rec, RAIN_FILE, v => ({ gain: rainVolume(v) })),
  });
  for (const kind of Object.keys(TYRE_FILES)) {
    list.push({
      group: 'Tyres rolling',
      id: `tyres-${kind}`,
      label: kind,
      type: 'loop',
      slider: { label: 'pace (8 m/s is 1; cruise is 0.75)', min: 0, max: 1, value: 0.75, measure: 0.75 },
      old: OLD_TYRES[kind]
        ? (k, context) => OLD_LOOPS.tyres(k, context, kind)
        : OLD_WET[kind]
          ? (k, context) => OLD_LOOPS.wet(k, context, kind)
          : null,
      new: rec => recordedLoop(rec, TYRE_FILES[kind], v => ({ gain: tyreGain(kind, v), rate: tyreRate(v) })),
    });
  }
  for (const [kind, label] of [
    ['rail', 'railbus horn'],
    ['ship', 'ferry horn'],
    ['air', "lorry's air horn"],
    ['beep', "the car's beep"],
  ]) {
    list.push({
      group: 'Horns',
      id: `horn-${kind}`,
      label,
      type: 'shot',
      old: (k, now) => OLD_HORNS[kind](k, now, 1),
      new: (rec, now) => rec.horn(kind, 1, null, now),
    });
  }
  list.push({
    group: 'Horns',
    id: 'toot',
    label: "the other travellers' toot",
    type: 'shot',
    old: (k, now) => OLD_HORNS.toot(k, now, 1),
    new: (rec, now) => rec.toot(now),
  });
  list.push({
    group: 'Knocks and splashes',
    id: 'bump',
    label: 'a hard knock',
    type: 'shot',
    old: (k, now) => OLD_SHOTS.bump(k, now, 1),
    new: (rec, now) => rec.bump(1, now),
  });
  list.push({
    group: 'Knocks and splashes',
    id: 'splash',
    label: 'into water at cruise',
    type: 'shot',
    old: (k, now) => OLD_SHOTS.splash(k, now, 0.75),
    new: (rec, now) => rec.splash(0.75, false, now),
  });
  list.push({
    group: 'Knocks and splashes',
    id: 'splash-mud',
    label: 'into mud at cruise',
    type: 'shot',
    old: (k, now) => OLD_SHOTS.splash(k, now, 0.75),
    new: (rec, now) => rec.splash(0.75, true, now),
  });
  for (const [name, label, old, slider] of [
    ['breeze', 'the breeze, at cruise', oldBreeze, 'gust'],
    ['blizzard', "a full blizzard's wind", oldStorm, 'squall'],
  ]) {
    list.push({
      group: 'Wind',
      id: name,
      label,
      type: 'loop',
      slider: { label: slider, min: 0, max: 1, value: 0.5, measure: 0.5 },
      old: k => OLD_LOOPS[name](k),
      new: rec => recordedLoop(rec, WIND_FILES[name], v => ({ gain: windVolume(name, old(v)) })),
    });
  }
  for (const plane of [false, true]) {
    const [low, high] = plane ? [18, 44] : [4, 18];
    list.push({
      group: 'Rotors',
      id: plane ? 'rotor-plane' : 'rotor-heli',
      label: plane ? 'plane engine' : 'helicopter',
      type: 'loop',
      slider: { label: 'blade rate', min: low, max: high, value: high, measure: high },
      // The old sound was one for both; it beat at the rate it was given.
      old: (k, context) => OLD_LOOPS.rotor(k, context),
      new: rec =>
        recordedLoop(rec, ROTOR_FILES[plane ? 'plane' : 'helicopter'], v => ({
          gain: rotorGain(plane, 1),
          rate: rotorRate(plane, v),
        })),
    });
  }
  return list;
}

/** Decodes every recording up front, so that a button never plays nothing. */
export async function loadAll(context, library) {
  for (const name of RECORDED_FILES) library.want(name);
  while (RECORDED_FILES.some(name => !library.get(name))) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

function build() {
  let context = null;
  let master = null;
  let rec = null;
  let space = null;
  let k = null;
  const library = { current: null };

  function start() {
    if (context) return;
    context = new (window.AudioContext || window.webkitAudioContext)();
    master = context.createGain();
    master.gain.value = Number(document.getElementById('volume').value);
    master.connect(context.destination);
    library.current = createLibrary(context);
    rec = createRecordings(context, master, library.current);
    space = createSpace(context, master);
    k = kit(context, master);
    for (const name of RECORDED_FILES) library.current.want(name);
  }

  document.getElementById('volume').addEventListener('input', event => {
    if (master) master.gain.value = Number(event.target.value);
  });

  const container = document.getElementById('rows');
  let group = null;
  for (const row of rows()) {
    if (row.group !== group) {
      group = row.group;
      const heading = document.createElement('h2');
      heading.textContent = group;
      container.append(heading);
    }
    const element = document.createElement('div');
    element.className = 'row';
    const name = document.createElement('span');
    name.textContent = row.label;
    element.append(name);
    const slider = row.slider ? document.createElement('input') : null;
    const live = { old: null, new: null };

    for (const version of ['old', 'new']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = version === 'old' ? 'Old' : 'New';
      if (!row[version]) button.disabled = true;
      button.addEventListener('click', () => {
        start();
        if (row.type === 'shot') {
          const now = context.currentTime + 0.05;
          if (version === 'old') row.old(k, now);
          else if (!row.new(rec, now, space)) button.textContent = 'New (loading, press again)';
          else button.textContent = 'New';
          return;
        }
        if (live[version]) {
          live[version].stop();
          live[version] = null;
          button.setAttribute('aria-pressed', 'false');
          return;
        }
        live[version] = version === 'old' ? row.old(k, context, rec) : row.new(rec, context);
        live[version].set(slider ? Number(slider.value) : 0);
        button.setAttribute('aria-pressed', 'true');
      });
      element.append(button);
    }

    if (slider) {
      const label = document.createElement('label');
      label.className = 'slider';
      slider.type = 'range';
      slider.min = row.slider.min;
      slider.max = row.slider.max;
      slider.step = (row.slider.max - row.slider.min) / 100;
      slider.value = row.slider.value;
      slider.addEventListener('input', () => {
        for (const version of ['old', 'new']) live[version]?.set(Number(slider.value));
      });
      label.append(row.slider.label, slider);
      element.append(label);
    }
    container.append(element);
  }
}

// The loudness measurements (.probe/out/sounds2) use the rows and a library of their own.
if (document.getElementById('rows')) build();
