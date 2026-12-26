import test from 'node:test';
import assert from 'node:assert/strict';
import { EMITTERS, EMITTER_FILES, VOICES, chooseVoices, createPlaced, emitterLoop } from '../src/core/placed.js';
import { ENGINE_SETS, RECORDED_FILES, engineLoudness, engineVolume } from '../src/core/recorded.js';
import { REACH, placeSound } from '../src/core/space.js';
import { createSoundscape } from '../src/world/soundscape.js';
import { FOOTHILLS, FOOTWORK, ROADWORKS } from '../src/world/layout.js';
import { createRandom } from '../src/core/math.js';
import { fakeAudio, fakeLibrary } from './fakeaudio.js';

const listener = { x: 0, z: 0, yaw: 0 };
const car = (id, x, z) => ({ id, kind: 'car', x, z });

test("everything in the world plays files there are, and sits well under the car's own engine", () => {
  for (const file of EMITTER_FILES) assert.ok(RECORDED_FILES.includes(file), file);
  // The engine at a steady cruise, on files cut to the same loudness as these.
  const own = engineVolume(engineLoudness(2700, 0.3)) * ENGINE_SETS.diesel.layers[2].level;
  for (const [name, kind] of Object.entries(EMITTERS)) {
    assert.ok(kind.reach <= REACH, `${name} is heard from no further than ${REACH} m`);
    const loudest = kind.loops.reduce((sum, loop) => sum + loop.level ** 2, 0) ** 0.5;
    assert.ok(loudest < own * 0.5, `${name} right beside the car is ${loudest} against ${own}`);
  }
});

test('the nearest few sound, nothing out of earshot does, and two as near as each other do not swap', () => {
  const emitters = [car(1, 0, -100), car(2, 6, -20), car(3, -40, 10), car(4, 0, 60), car(5, 0, -400), car(6, 300, 0)];
  const chosen = chooseVoices(listener, emitters);
  assert.equal(chosen.length, VOICES);
  assert.deepEqual(
    chosen.map(({ emitter }) => emitter.id),
    [2, 3, 4],
  );
  assert.ok(chosen[0].where.pan > 0 && chosen[1].where.pan < 0, 'each is placed where it is');
  assert.deepEqual(
    chooseVoices(listener, [car(5, 0, -400), car(6, 300, 0)]).map(({ emitter }) => emitter.id),
    [],
  );
  assert.deepEqual(chooseVoices(listener, [{ id: 9, kind: 'nothing', x: 1, z: 1 }]), []);
  // One a little nearer does not take the voice of one that is sounding; one much nearer does.
  const pair = [car(1, 0, -30), car(2, 0, 28)];
  assert.equal(chooseVoices(listener, pair, [], 1)[0].emitter.id, 2);
  assert.equal(chooseVoices(listener, pair, [1], 1)[0].emitter.id, 1);
  assert.equal(chooseVoices(listener, [car(1, 0, -30), car(2, 0, 12)], [1], 1)[0].emitter.id, 2);
});

test('what rolls is silent standing still, and swells as it comes near', () => {
  const [engine, tyres] = EMITTERS.car.loops;
  const near = placeSound(listener, 4, -6);
  const far = placeSound(listener, 4, -90);
  assert.equal(emitterLoop(tyres, near, 0).gain, 0, 'no tyres on a parked car');
  assert.ok(emitterLoop(engine, near, 0).gain > 0, 'but its engine ticks over');
  assert.ok(emitterLoop(tyres, near, 12).gain > emitterLoop(tyres, far, 12).gain * 4);
  assert.ok(emitterLoop(engine, near, 12).rate > emitterLoop(engine, near, 0).rate, 'it revs higher on the move');
  for (const speed of [0, 5, 40]) {
    for (const loop of Object.values(EMITTERS).flatMap(kind => kind.loops)) {
      const { rate } = emitterLoop(loop, near, speed);
      assert.ok(rate > 0.6 && rate < 1.7, `${loop.file} at ${speed}`);
    }
  }
});

test('a voice exists only while its thing is near enough to hear, and nothing runs when the world is silent', () => {
  const audio = fakeAudio();
  const library = fakeLibrary(audio.context);
  for (const file of EMITTER_FILES) library.want(file);
  const before = audio.made.length;
  const placed = createPlaced(audio.context, audio.out, library, { random: createRandom(2) });
  audio.run(10, now => placed.update(listener, [], now));
  audio.run(5, now => placed.update(listener, [car(1, 0, -500)], now));
  assert.equal(audio.made.length, before, 'nothing is made with nothing near');
  assert.equal(audio.live.size, 0);

  // A car comes down the road, passes close by and goes on.
  const passing = car(1, -3.5, -200);
  let loudest = 0;
  let most = 0;
  audio.run(30, now => {
    passing.z += 14 / 60;
    placed.update(listener, [passing], now);
    most = Math.max(most, audio.live.size);
    for (const source of audio.live) {
      // One just stopped has let go already.
      const [gain] = source.into;
      if (gain) loudest = Math.max(loudest, gain.gain.value);
    }
  });
  assert.equal(most, EMITTERS.car.loops.length, 'one voice: its loops and no more');
  assert.ok(loudest > 0.005 && loudest < 0.05, `it swells to ${loudest}`);
  assert.equal(audio.of('oscillator').length, 0);
  assert.equal(audio.live.size, 0, 'and is gone once it has passed out of earshot');
  assert.equal(placed.live, 0);
  assert.equal(audio.reaching().length, 0, 'with nothing left playing into the output');

  // A crowd: only the nearest few have a voice, and going quiet lets them all go.
  const crowd = Array.from({ length: 12 }, (_, i) => car(i, 5 + i * 6, -10));
  audio.run(3, now => placed.update(listener, crowd, now));
  assert.equal(audio.live.size, VOICES * EMITTERS.car.loops.length);
  audio.run(3, now => placed.update(listener, crowd, now, false));
  assert.equal(audio.live.size, 0, 'muted or paused, nothing plays');
});

test('a thing whose file has not loaded waits for it in silence', () => {
  const audio = fakeAudio();
  const library = fakeLibrary(audio.context, { late: true });
  const placed = createPlaced(audio.context, audio.out, library);
  audio.run(2, now => placed.update(listener, [{ id: 'saw', kind: 'saw', x: 10, z: 0 }], now));
  assert.ok(library.asked.includes('saw'));
  assert.equal(audio.live.size, 0);
  assert.equal(audio.of('oscillator').length, 0);
});

test('the world passes on what is within earshot: traffic, the nearest part of a train, one machine in the fields, one of a road crew', () => {
  const road = {
    places: [
      { x: 20, z: 0 },
      { x: 900, z: 0 },
      { x: -60, z: 40 },
    ],
  };
  const train = {
    colliders: [
      { x: 100, z: 0 },
      { x: 80, z: 0 },
      { x: 60, z: 0 },
    ],
  };
  const away = { colliders: [] };
  const upland = [
    { x: 50, z: 50, kind: 'trailer' },
    { x: 70, z: 70, kind: 'plough' },
    { x: 72, z: 70, kind: 'plough' },
  ];
  const foothills = [
    { x: 30, z: 30, kind: 'bale' },
    { x: 40, z: 60, kind: 'combine' },
  ];
  const crew = [];
  const soundscape = createSoundscape({
    roads: [road],
    trains: [
      { kind: 'railbus', train },
      { kind: 'steam', train: away },
    ],
    fields: [() => upland, () => foothills],
    crews: [() => crew],
  });
  const heard = soundscape.near(0, 0);
  assert.deepEqual(
    heard.map(({ kind, x, z }) => [kind, x, z]),
    [
      ['car', 20, 0],
      ['car', -60, 40],
      ['railbus', 60, 0],
      ['tractor', 40, 60],
    ],
  );
  assert.equal(new Set(heard.map(({ id }) => id)).size, heard.length, 'each with a name of its own');
  for (const { kind } of heard) assert.ok(EMITTERS[kind], kind);
  // The same things keep their names as they move, so each keeps its voice.
  road.places[0].x = 24;
  const again = soundscape.near(0, 0);
  assert.equal(again, heard, 'the same list, filled again');
  assert.equal(again[0].x, 24);
  // A road crew is heard once it is at work near by: the nearest of its machines.
  crew.push({ x: -30, z: 5, radius: 1 }, { x: -12, z: 5, radius: 1 });
  assert.deepEqual(
    soundscape
      .near(0, 0)
      .filter(({ id }) => id === 'crew0')
      .map(({ kind, x }) => [kind, x]),
    [['machine', -12]],
  );
  // A visitor out on the road is one more car, and is gone with it.
  let out = { x: 10, z: -30 };
  const visited = createSoundscape({ roads: [{ places: road.places, visitor: () => out }] });
  const cars = () => visited.near(0, 0).map(({ id, kind, x }) => [id, kind, x]);
  assert.deepEqual(cars().at(-1), [999, 'car', 10]);
  assert.equal(cars().length, 3);
  out = null;
  assert.equal(cars().length, 2);
  assert.deepEqual(soundscape.near(5000, 5000), []);
});

test('the machines that stand at work are where they are in the world, and those of the day are still at night', () => {
  const soundscape = createSoundscape();
  const names = (x, z, night) => soundscape.near(x, z, night).map(({ id, kind }) => `${id}:${kind}`);
  const { site } = ROADWORKS;
  const { sawmill } = FOOTHILLS;
  const { digger } = FOOTWORK.quarry;
  assert.deepEqual(names(site.x + 10, site.z - 10, 0), ['roadworks:machine']);
  assert.deepEqual(names(site.x + 10, site.z - 10, 1), ['roadworks:machine'], 'the roadworks go on through the night');
  assert.ok(names(sawmill.x, sawmill.z + 20, 0).includes('sawmill:saw'));
  assert.ok(!names(sawmill.x, sawmill.z + 20, 1).includes('sawmill:saw'), 'the saw is still at night');
  assert.ok(names(digger.x - 15, digger.z, 0).includes('quarry:machine'));
  assert.ok(!names(digger.x - 15, digger.z, 0.9).includes('quarry:machine'));
});
