import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createAudio, engineRpm } from '../src/core/audio.js';
import { TRACKS, nextTrack } from '../src/core/music.js';
import { sanitise } from '../src/core/journal.js';
import { createRandom } from '../src/core/math.js';
import { ANIMAL_FILES, EARLY_FILES, PROMPT_FILES, STONE_FILES, engineFiles } from '../src/core/recorded.js';
import { fakeAudio } from './fakeaudio.js';

/**
 * The game's sound on a fake Web Audio, with every file it fetches noted in `fetched`. With `late`
 * no file ever arrives. `drive(seconds, more)` lets time go by with the car driving, and
 * `settle()` lets what was fetched be decoded.
 */
async function fakeGame({ late = false } = {}) {
  const audio = fakeAudio();
  const fetched = [];
  globalThis.window = { AudioContext: class {} };
  globalThis.Audio = class {
    addEventListener() {}
    play() {
      return Promise.resolve();
    }
    pause() {}
  };
  globalThis.fetch = url => {
    const of = url.replace('sounds/', '').replace('.mp3', '');
    fetched.push(of);
    const arrayBuffer = async () => Object.assign(new ArrayBuffer(8), { of });
    return late ? new Promise(() => {}) : Promise.resolve({ ok: true, arrayBuffer });
  };
  const settle = async () => {
    for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve));
  };
  const sound = createAudio(audio.context);
  await sound.start();
  const frame = { speed: 9, throttle: 0.4, rpm: 2600, active: true, rain: 0, listener: { x: 0, y: 2, z: 0, yaw: 0 } };
  const drive = async (seconds, more = {}) => {
    for (let second = 0; second < seconds; second += 0.5) {
      audio.run(0.5, () => {
        sound.surface('grass', 9, 'gravel');
        sound.update({ ...frame, ...more });
      });
      await settle();
    }
  };
  return { audio, sound, fetched, drive, settle };
}

/** Everything in play that could make a sound that has a file. */
function everySound(sound) {
  sound.horn(false, 'beep');
  sound.horn(true, 'air');
  sound.horn(false, 'air', 30, -40);
  sound.otherHorn();
  sound.otherHorn(-20, 10);
  sound.trainHorn(80);
  sound.trainHorn(80, 60, -50);
  sound.shipHorn(120, 2);
  for (const kind of Object.keys(ANIMAL_FILES)) sound.animal(kind, 15, -25);
  sound.animal('moo');
  sound.rockRings(12, -20, 0.4);
  sound.bump(4);
  sound.surface('water', 6, 'grass');
  sound.surface('mud', 6, 'grass');
  sound.rotor(0.6, 12, false);
  sound.rotor(0.6, 30, true);
}

test('the engine idles, revs through the gears and drops at each shift', () => {
  assert.equal(engineRpm(0, 0), 850);
  assert.ok(engineRpm(0, 1) > engineRpm(0, 0), 'blipping the throttle while stopped');
  let previous = engineRpm(0.5, 1);
  let shifts = 0;
  for (let speed = 0.6; speed <= 14; speed += 0.1) {
    const rpm = engineRpm(speed, 1);
    if (rpm < previous - 500) shifts++;
    assert.ok(rpm <= 4200, `over-revving at ${speed.toFixed(1)} m/s`);
    previous = rpm;
  }
  assert.equal(shifts, 3, 'four gears, three up-shifts');
  assert.equal(engineRpm(-3, 1), engineRpm(3, 1), 'reverse sounds like first gear');
});

test('the music plays every track before any comes back, and then not for half of the music', () => {
  const random = createRandom(12);
  const half = Math.floor(TRACKS.length / 2);
  const played = [];
  let heard = [];
  for (let i = 0; i < TRACKS.length * 20; i++) {
    const next = nextTrack(heard, random);
    // Saved and read again each time, as if every track were a new visit.
    heard = sanitise(JSON.parse(JSON.stringify({ heard: next.heard }))).heard;
    assert.ok(!played.slice(-half).includes(next.track), `${next.track} back too soon`);
    played.push(next.track);
    assert.ok(heard.length <= TRACKS.length, 'what is remembered does not grow');
  }
  assert.deepEqual(played.slice(0, TRACKS.length).sort(), [...TRACKS].sort(), 'all of them in the first round');
  assert.ok(TRACKS.includes(nextTrack(['a track since taken out', ...TRACKS], random).track));
});

test('every music track has its file and its credit, and there is no other file', () => {
  const folder = new URL('../public/music/', import.meta.url);
  const files = readdirSync(folder).filter(file => file.endsWith('.mp3'));
  assert.deepEqual(files.sort(), TRACKS.map(track => `${track}.mp3`).sort());
  const credits = readFileSync(new URL('CREDITS.md', folder), 'utf8');
  for (const file of files) assert.ok(credits.includes(`\`${file}\``), `${file} has no credit`);
});

test('no oscillator is ever started for a sound that has a file, loaded or not', async () => {
  for (const late of [true, false]) {
    const { audio, sound, drive } = await fakeGame({ late });
    await drive(2);
    for (let round = 0; round < 3; round++) {
      everySound(sound);
      await drive(1, { rain: 0.8, blizzard: 0.6, tunnel: round === 1, changing: round === 2 ? 0.2 : 0 });
    }
    const others = [
      { id: 1, kind: 'car', x: 5, z: -30 },
      { id: 'saw', kind: 'saw', x: -20, z: 10 },
      { id: 'steam', kind: 'steam', x: 40, z: 40 },
    ];
    await drive(3, { others });
    assert.equal(audio.of('oscillator').length, 0, late ? 'while the files are on their way' : 'with the files there');
    if (late) assert.equal(audio.live.size, 0, 'what has no file yet waits in silence');
    else assert.ok(audio.live.size > 4, 'the recordings play');
    // Only a siren is synthesised.
    await drive(1, { siren: 'police' });
    assert.ok(audio.of('oscillator').length > 0);
  }
});

test('a call or a horn before the game has said where it is listened from still sounds', async () => {
  const { audio, sound, drive } = await fakeGame();
  await drive(3, { listener: null });
  const before = audio.of('source').length;
  sound.horn(false, 'air', 30, -40);
  sound.otherHorn(30, -40);
  await drive(1, { listener: null });
  assert.ok(audio.of('source').length >= before + 2);
  for (const filter of audio.of('filter')) assert.ok(Number.isFinite(filter.frequency.value));
});

test('a horn, a rotor and a passing siren are heard from the side they are on', async () => {
  const { audio, sound, drive } = await fakeGame();
  await drive(40);
  sound.shipHorn(90, 1, 1, 1);
  sound.trainHorn(90, 1, 1);
  sound.rotor(0.6, 12);
  await drive(8);
  for (const side of [-1, 1]) {
    // Each makes its own way out as it starts; the listener looks along -z, so x is to the right.
    const newest = make => {
      const before = audio.of('panner').length;
      make();
      return audio.of('panner').slice(before);
    };
    const ship = newest(() => sound.shipHorn(90, 1, side * 60, -60));
    const train = newest(() => sound.trainHorn(90, side * 60, -60));
    const toot = newest(() => sound.otherHorn(side * 20, -20));
    for (const made of [ship, train, toot]) {
      assert.equal(made.length, 1);
      assert.ok(made[0].pan.value * side > 0.3, 'to its side');
    }
    const passing = { kind: 'police', distance: 50, x: side * 40, z: -30 };
    const before = audio.of('panner').length;
    await drive(2, { passing });
    const [siren] = audio.of('panner').slice(before);
    assert.ok(siren.pan.value * side > 0.3, 'the siren too');
    await drive(1, { passing: { ...passing, x: -passing.x } });
    assert.ok(siren.pan.value * side < -0.3, 'and it follows as it goes by');
    await drive(6);
    assert.equal(audio.of('oscillator').filter(source => audio.live.has(source)).length, 0);

    // The rotor's one way out is there from the start, and moves.
    const [sky] = audio.of('panner');
    const at = { x: side * 80, y: 30, z: 0 };
    sound.rotor(0.6, 12, false, at);
    assert.ok(sky.pan.value * side > 0.5, 'and the helicopter');
    sound.rotor(0.6, 12, false, { x: side * 2, y: 60, z: 0 });
    assert.ok(Math.abs(sky.pan.value) < 0.1, 'which is in the middle overhead');
    sound.rotor(0, 0);
  }
});

test('a ringing rock gives its three notes one after another, softer each time and from where it is, and none with the sound off', async () => {
  const { audio, sound, fetched, drive } = await fakeGame();
  await drive(2);
  assert.ok(!STONE_FILES.some(file => fetched.includes(file)), 'fetched before there is a rock to hear');
  const strikes = () => {
    const [sources, sides, before] = [audio.of('source').length, audio.of('panner').length, audio.context.currentTime];
    sound.rockRings(20, -20, 0.4);
    return { sources, sides, before };
  };
  // The first time, its notes come a moment after they are asked for, which is soon enough.
  const { sources, sides, before } = strikes();
  await drive(1);
  assert.ok(STONE_FILES.every(file => fetched.includes(file)));
  // A bird may call meanwhile.
  const struck = audio
    .of('source')
    .slice(sources)
    .filter(source => STONE_FILES.includes(source.buffer?.of));
  assert.equal(struck.length, 3);
  const when = struck.map(source => source.startedAt - before);
  assert.ok(when[0] >= 0.4 && when[0] < 1 && when[1] > when[0] + 0.2 && when[2] > when[1] + 1, `at ${when}`);
  const theirs = audio
    .of('panner')
    .slice(sides)
    .filter(side => audio.reaching(side).some(source => struck.includes(source)));
  assert.ok(theirs.length > 0);
  for (const side of theirs) assert.ok(side.pan.value > 0.3, 'to its side');
  await drive(6);
  assert.ok(!struck.some(source => audio.live.has(source)), 'they die away');
  sound.setEnabled(false);
  const off = strikes().sources;
  await drive(1);
  assert.equal(audio.of('source').length, off);
});

test('an engine set is loaded when its vehicle is chosen and let go when it is left', async () => {
  const { audio, sound, fetched, drive } = await fakeGame();
  await drive(2);
  const count = file => fetched.filter(name => name === file).length;
  for (const file of engineFiles('diesel')) assert.equal(count(file), 1, `${file} is the start car's`);
  for (const file of engineFiles('tractor')) assert.equal(count(file), 0, `${file} is not wanted yet`);
  // The loops alone: a bird may be calling as well.
  const loops = () => [...audio.live].filter(source => source.loop).length;
  const idling = loops();

  sound.setEngine(1, 0, 'tractor');
  await drive(3);
  for (const file of engineFiles('tractor')) assert.equal(count(file), 1);
  assert.equal(loops(), idling, 'the old loops have stopped: as many play as before');
  // Back in the start car, its recordings have to be fetched again: they were let go.
  sound.setEngine(1, 0, 'diesel');
  await drive(3);
  for (const file of engineFiles('diesel')) assert.equal(count(file), 2, `${file} was let go`);
  assert.equal(loops(), idling);
  // A set that is no set is the start car's, and choosing the same again changes nothing.
  sound.setEngine(1, 0, 'nothing of the kind');
  sound.setEngine(0.9, 0.3, 'diesel');
  await drive(1);
  for (const file of engineFiles('diesel')) assert.equal(count(file), 2);
});

test('the game starts with a few small files, fetches the rest one at a time, and nothing new runs when silent', async () => {
  const { audio, sound, fetched, drive } = await fakeGame();
  await drive(1);
  for (const file of [...PROMPT_FILES, ...engineFiles('diesel'), 'breeze']) assert.ok(fetched.includes(file), file);
  assert.ok(!fetched.some(file => EARLY_FILES.includes(file)), 'nothing else in the first second');
  await drive(60);
  for (const file of EARLY_FILES) assert.equal(fetched.filter(name => name === file).length, 1, file);
  assert.equal(audio.of('convolver').length, 0, 'no echo was made: nothing called out');
  assert.equal(audio.of('compressor').length, 1, 'one limiter');

  // Rolling on gravel, then standing: the loop under the tyres stops once it has faded.
  const loops = () => [...audio.live].filter(source => source.loop).length;
  const rolling = loops();
  for (let second = 0; second < 8; second += 0.5) {
    audio.run(0.5, () => {
      sound.surface('grass', 0, 'gravel');
      sound.update({ speed: 0, engineOn: true, active: true, rain: 0 });
    });
  }
  assert.equal(loops(), rolling - 1, "the tyres' loop has stopped");
  assert.equal(audio.of('oscillator').length + audio.of('convolver').length, 0, 'and standing still starts nothing');
});
