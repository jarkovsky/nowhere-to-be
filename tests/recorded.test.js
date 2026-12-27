import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import {
  ANIMAL_FILES,
  RECORDED_FILES,
  SURFACE_TYRES,
  TYRE_FILES,
  createRecordings,
  pickVariant,
  EARLY_FILES,
  ENGINE_BODY,
  ENGINE_EASE,
  ENGINE_LIFT,
  ENGINE_SET,
  ENGINE_SETS,
  PROMPT_FILES,
  engineBody,
  engineCutoff,
  engineFiles,
  engineLine,
  engineLoad,
  engineLoudness,
  engineMix,
  engineSet,
  engineVolume,
  rotorRate,
  tyreBed,
} from '../src/core/recorded.js';
import { IDLE as DRIVING_IDLE, REDLINE as DRIVING_REDLINE } from '../src/core/driving.js';
import { createRandom } from '../src/core/math.js';
import { fakeAudio, fakeLibrary } from './fakeaudio.js';

// The revs the driving gives, which the engine sets are laid along.
const IDLE = 850;
const REDLINE = 4000;

const credits = readFileSync(new URL('../public/sounds/CREDITS.md', import.meta.url), 'utf8');

test('every recorded sound is there, credited, and small', () => {
  let bytes = 0;
  for (const file of RECORDED_FILES) {
    const url = new URL(`../public/sounds/${file}.mp3`, import.meta.url);
    assert.ok(existsSync(url), `${file} is missing`);
    assert.ok(credits.includes(`\`${file}.mp3\``), `${file} is not credited`);
    bytes += statSync(url).size;
  }
  assert.ok(bytes < 5e6, `${bytes} bytes`);
});

test('every credit names its source page and a CC0 recording', () => {
  const section = credits.slice(credits.indexOf('## Recorded in place'));
  assert.match(section, /CC0 1\.0/);
  for (const file of RECORDED_FILES.filter(name => name !== 'owl')) {
    const row = section.split('\n').find(line => line.includes(`\`${file}.mp3\``));
    assert.ok(row, `${file} has no row`);
    assert.match(row, /https:\/\/freesound\.org\/people\/\S+\/sounds\/\d+\//, file);
  }
});

test('each animal has at least two variants and its calls never repeat', () => {
  assert.deepEqual(Object.keys(ANIMAL_FILES).sort(), [
    'baa',
    'cluck',
    'honk',
    'hoot',
    'howl',
    'moo',
    'neigh',
    'oink',
    'quack',
  ]);
  const random = createRandom(5);
  for (const [kind, files] of Object.entries(ANIMAL_FILES)) {
    assert.ok(files.length >= 2, kind);
    const last = {};
    let previous = null;
    const seen = new Set();
    for (let i = 0; i < 100; i++) {
      const file = pickVariant(files, kind, last, random);
      assert.notEqual(file, previous, `${kind} repeated ${file}`);
      previous = file;
      seen.add(file);
    }
    assert.equal(seen.size, files.length, `${kind} never plays some variant`);
  }
});

test('every kind of ground the tyres can be on maps to a loop', () => {
  // The kinds `effectAt` in src/world/surfaces.js can return.
  const source = readFileSync(new URL('../src/world/surfaces.js', import.meta.url), 'utf8');
  const body = source.slice(source.indexOf('function effectAt'), source.indexOf('const UP'));
  const kinds = new Set([...body.matchAll(/return '(\w+)'/g)].map(match => match[1]));
  // The patches from the layout (`id: 'mud'`, 'leaves', 'puddle') and the sand come back through `surfaceAt`.
  for (const kind of ['mud', 'leaves', 'puddle', 'sand', 'grass']) kinds.add(kind);
  for (const kind of kinds) assert.ok(kind in SURFACE_TYRES, `${kind} has no entry`);
  for (const kind of ['water', 'puddle', 'mud', 'snow', 'leaves', 'sand', 'crop']) assert.equal(tyreBed(kind), kind);
  assert.equal(tyreBed('grass', 'tarmac'), 'tarmac');
  assert.equal(tyreBed('grass', 'gravel'), 'gravel');
  assert.equal(tyreBed('grass', 'grass'), 'grass');
  assert.equal(tyreBed('grass'), 'grass');
  // Every loop it can pick has a file.
  for (const kind of kinds) {
    for (const ground of ['grass', 'gravel', 'tarmac']) {
      assert.ok(TYRE_FILES[tyreBed(kind, ground)], `${kind} on ${ground}`);
    }
  }
});

test('the rotor recordings play faster as the blades beat faster, within bounds', () => {
  for (const plane of [false, true]) {
    const [low, high] = plane ? [18, 44] : [4, 18];
    assert.ok(rotorRate(plane, high) > rotorRate(plane, low));
    assert.ok(rotorRate(plane, low) >= 0.5 && rotorRate(plane, high) <= 1.3);
  }
});

test('every engine set shares the sound by the revs, keeping its loudness steady at every load', () => {
  assert.deepEqual(Object.keys(ENGINE_SETS).sort(), ['diesel', 'heavy', 'petrol', 'sports', 'tractor']);
  for (const [name, set] of Object.entries(ENGINE_SETS)) {
    const lines = set.layers.map(layer => layer.hz);
    assert.ok(set.layers.length >= 3, `${name} has three speeds or more`);
    assert.deepEqual(
      lines,
      [...lines].sort((a, b) => a - b),
      `${name} is recorded from the slowest up`,
    );
    // No layer is ever asked to play at more than half as fast again as its neighbour was recorded.
    for (let i = 1; i < lines.length; i++) assert.ok(lines[i] / lines[i - 1] < 2.3, `${name} has a gap`);
    assert.ok(set.span[0] >= lines[0] * 0.75 && set.span[1] <= lines.at(-1) * 1.4, `${name} is stretched`);
    let previousHigh = 0;
    for (let rpm = 600; rpm <= 4300; rpm += 10) {
      const mix = engineMix(rpm, 1, name);
      const power = mix.reduce((sum, layer) => sum + layer.share ** 2, 0);
      assert.ok(Math.abs(power - 1) < 1e-9, `${name}: loudness at ${rpm}`);
      assert.ok(mix.filter(layer => layer.share > 0).length <= 2, `${name}: more than two at ${rpm}`);
      mix.forEach((layer, i) => assert.equal(layer.gain, layer.share * set.layers[i].level));
      // One that is more than faint is never slowed or sped up out of its character.
      for (const layer of mix.filter(one => one.share > 0.25))
        assert.ok(layer.rate >= 0.5 && layer.rate <= 2, `${name}: rate at ${rpm}`);
      // Heard or not, every loop turns at the one firing line, so that they stay in step.
      mix.forEach((layer, i) => assert.ok(Math.abs(layer.rate * lines[i] - engineLine(rpm, 1, name)) < 1e-9));
      // Whichever is heard most is never far from the speed it was recorded at.
      for (const layer of mix.filter(one => one.share > 0.71)) {
        if (rpm >= IDLE && rpm <= REDLINE)
          assert.ok(layer.rate > 0.62 && layer.rate < 1.6, `${name}: ${layer.rate} at ${rpm}`);
      }
      // The faster recordings take over as the revs rise.
      const high = mix.at(-1).share;
      assert.ok(high >= previousHigh - 1e-9, `${name}: the fastest drops back at ${rpm}`);
      previousHigh = high;
    }
    // Each layer sounds alone, and as recorded, where the firing line is its own.
    set.layers.forEach((layer, i) => {
      const rpm = IDLE + ((layer.hz - set.span[0]) / (set.span[1] - set.span[0])) * (REDLINE - IDLE);
      assert.ok(Math.abs(engineLine(rpm, 1, name) - layer.hz) < 1e-9);
      const mix = engineMix(rpm, 1, name);
      assert.ok(Math.abs(mix[i].share - 1) < 1e-6, `${layer.file} alone at its own revs`);
      assert.ok(Math.abs(mix[i].rate - 1) < 1e-9, `${layer.file} at its own speed`);
    });
    // A bigger engine of the kind plays the same recordings slower.
    assert.ok(engineMix(IDLE, 0.7, name)[0].rate < engineMix(IDLE, 1, name)[0].rate);
  }
  // The start car's is the recording it always was, at the revs it was recorded at.
  assert.equal(ENGINE_SET, 'diesel');
  assert.ok(Math.abs(engineLine(2010) - 67) < 1e-9 && Math.abs(engineLine(2940) - 98) < 1e-9);
  assert.equal(engineSet('nothing of the kind'), 'diesel');
});

test('the loops of an engine start together, in step, and hold whole strokes', () => {
  const { context, out, of } = fakeAudio();
  const library = fakeLibrary(context);
  const recordings = createRecordings(context, out, library, { random: createRandom(5) });
  for (const [name, set] of Object.entries(ENGINE_SETS)) {
    const engine = recordings.engine(name);
    const before = of('source').length;
    engine.ready();
    assert.ok(engine.ready(), `${name} plays once its files are there`);
    const sources = of('source').slice(before);
    assert.equal(sources.length, set.layers.length);
    assert.equal(new Set(sources.map(source => source.startedAt)).size, 1, `${name} starts at one moment`);
    assert.ok(sources[0].startedAt > 0, 'said in so many words, not as soon as may be');
    set.layers.forEach(({ hz, at }, i) => {
      const source = sources[i];
      const [from, to] = [source.loopStart ?? 0, source.loopEnd ?? source.buffer.duration];
      const strokes = value => Math.abs(value - Math.round(value));
      assert.ok(strokes((to - from) * hz) < 1e-6, `${name} ${i} holds whole strokes`);
      assert.ok(strokes((source.startedFrom - from) * hz - at) < 1e-6, `${name} ${i} starts where it says`);
      assert.ok(source.startedFrom < to);
      assert.ok(Math.abs(source.playbackRate.value * hz - set.span[0]) < 1e-9, `${name} ${i} at the one firing line`);
    });
    engine.stop();
  }
});

test('load is the throttle, lifted for a gear change, and fills the engine out without a jump', () => {
  assert.equal(engineLoad(0.6), 0.6);
  assert.ok(Math.abs(engineLoad(0.6, 0.2) - 0.6 * ENGINE_EASE) < 1e-9, 'eased through a gear change');
  assert.ok(ENGINE_EASE > 0 && ENGINE_EASE < 0.6);
  assert.equal(engineLoad(3), 1);
  assert.equal(engineLoad(-1), 0);
  let last = { loud: 0, bright: 0, body: -Infinity };
  for (let load = 0; load <= 1.0001; load += 0.05) {
    const now = { loud: engineLoudness(2500, load), bright: engineCutoff(2500, load), body: engineBody(load) };
    assert.ok(now.loud > last.loud && now.bright > last.bright && now.body > last.body, `at ${load}`);
    assert.ok(Math.abs(now.body) <= ENGINE_BODY + 1e-9);
    last = now;
  }
  assert.ok(Math.abs(engineBody(0.3)) < 1e-9, 'as recorded at a steady cruise');
  // A recording that is nearly all firing line has its low end turned down, and never up.
  for (const [name, set] of Object.entries(ENGINE_SETS)) {
    assert.ok(set.body <= 0 && set.body >= -9, `${name} has its low end at ${set.body} dB`);
    assert.ok(Math.abs(engineBody(0.3, name) - set.body) < 1e-9);
    assert.ok(Math.abs(engineBody(1, name) - engineBody(0, name) - ENGINE_BODY / 0.7) < 1e-9);
  }
  // The lift is soft: the engine keeps most of its loudness, and no more than it had.
  assert.ok(ENGINE_LIFT > 0.7 && ENGINE_LIFT < 1);
  // At full throttle the whole of it is a dip of a few decibels, never a gap.
  const dip = (engineLoudness(3000, engineLoad(1, 0.2)) * ENGINE_LIFT) / engineLoudness(3000, engineLoad(1));
  assert.ok(dip > 0.6 && dip < 0.8, `the loudness falls to ${dip}`);
  assert.ok(engineVolume(1, 'heavy') > 0 && engineVolume(1) === engineVolume(1, 'diesel'));
});

test("every vehicle names an engine set there is, and the revs it is given are the driving's", () => {
  assert.equal(IDLE, DRIVING_IDLE);
  assert.equal(REDLINE, DRIVING_REDLINE);
  const source = ['car', 'racers'].map(name =>
    readFileSync(new URL(`../src/vehicles/${name}.js`, import.meta.url), 'utf8'),
  );
  const named = source.flatMap(text => [...text.matchAll(/voice: \{[^}]*set: '(\w+)'/g)].map(match => match[1]));
  assert.ok(named.length >= 12, `${named.length} vehicles name a set`);
  for (const name of named) assert.ok(ENGINE_SETS[name], `${name} is no set`);
  // Every set is some vehicle's, bar the start car's, which is everyone's who names none.
  for (const name of Object.keys(ENGINE_SETS))
    assert.ok(name === ENGINE_SET || named.includes(name), `${name} is nobody's`);
});

test('the files fetched as the game starts are few and small', () => {
  const size = file => statSync(new URL(`../public/sounds/${file}.mp3`, import.meta.url)).size;
  const prompt = PROMPT_FILES.reduce((sum, file) => sum + size(file), 0) + size('breeze');
  for (const name of Object.keys(ENGINE_SETS)) {
    const bytes = prompt + engineFiles(name).reduce((sum, file) => sum + size(file), 0);
    assert.ok(bytes < 300e3, `${name}: ${bytes} bytes at the start`);
  }
  // What follows comes one file at a time, and none of it twice.
  assert.equal(new Set(EARLY_FILES).size, EARLY_FILES.length);
  for (const file of EARLY_FILES) assert.ok(RECORDED_FILES.includes(file) && !PROMPT_FILES.includes(file), file);
});
