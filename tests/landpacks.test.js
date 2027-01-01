// The far lands' packs, as a page has them: this file is given the page's own packs, made as the build
// makes them, and a fetch that hands them over, and the game's code then loads as it does in a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { gunzipSync, gzipSync } from 'node:zlib';
import * as THREE from 'three';
import './dom.js';
import { landPack, landPacks as packsPlugin, stampedPack } from '../scripts/landpacks.mjs';
import { closedIds, keptModels, landIds, ownModels, packedModels, whoNames } from '../scripts/modelpack.mjs';
import { placePack, placePackIds } from '../scripts/placepacks.mjs';
import { sources } from '../scripts/sources.mjs';
import { compiledWorldFile } from '../scripts/world.mjs';
import { VEHICLES } from '../src/core/journal.js';
import { unpackModels } from '../src/world/modelpack.js';
import { pack, unpack } from '../src/world/pack.js';

/**
 * The most that may be fetched before the game can be played, in bytes: the world and the models as they are (8.14 MB)
 * and a tenth more. A model that only a far land uses doesn't belong there (see ownModels in scripts/modelpack.mjs),
 * nor one that only places built after the start ask for (see placepacks.test.js), nor a vehicle's that nobody sees
 * or drives at the very start (see vehiclepacks.test.js).
 */
const START = 8.96e6;

const root = fileURLToPath(new URL('..', import.meta.url));
const ids = await landIds(root);
const own = await ownModels(root);
const { elsewhere } = await keptModels(root);
const start = { world: await readFile(await compiledWorldFile(root)), models: await packedModels(root) };
const files = { 'models.bin': start.models };
for (const id of ids) files[`land-${id}.bin`] = await landPack(root, id);
// And the packs of the places built after the start, for where everything is built at once (see placepacks.test.js).
for (const id of await placePackIds(root)) files[`pack-${id}.bin`] = await placePack(root, id);

const fetched = [];
/** Whether what is fetched arrives, or the network is gone. */
let online = true;
globalThis.fetch = async address => {
  const name = String(address).split('/').at(-1).split('?')[0];
  fetched.push(name);
  if (!online) throw new Error('offline');
  const bytes = files[name];
  return {
    ok: Boolean(bytes),
    status: bytes ? 200 : 404,
    statusText: '',
    // The file's own bytes and no more: a small one's lie in a larger buffer.
    arrayBuffer: async () => new Uint8Array(bytes).buffer,
  };
};
document.baseURI = 'http://localhost/';
globalThis.__MODEL_PACK__ = 'models.bin';
globalThis.__LAND_PACKS__ = 'land-*.bin';
globalThis.__PLACE_PACKS__ = 'pack-*.bin';
// Whatever asks for a model that isn't here says so on the console.
const wrong = [];
console.error = (...what) => wrong.push(what.join(' '));
console.warn = (...what) => wrong.push(what.join(' '));

const { model } = await import('../src/world/models.js');
const { FAR_LANDS, farFrom } = await import('../src/world/farlands.js');
const { farField } = await import('../src/world/farfields.js');
const { terrainHeight } = await import('../src/world/terrain.js');
const { FETCHED, GONE, COMING, createFarLands } = await import('../src/world/farbuild.js');
const { createLandPacks, landPacks } = await import('../src/world/landpacks.js');
const { placePacks } = await import('../src/world/placepacks.js');
const { createShadowMaps } = await import('../src/world/shadows.js');
const { buildScenery } = await import('../src/world/scenery.js');
const { buildLandmarks } = await import('../src/world/landmarks/index.js');
const { FOOT, OUTER, RING, createTraffic } = await import('../src/vehicles/traffic.js');
const { createTrain } = await import('../src/vehicles/train.js');
const { createCar } = await import('../src/vehicles/car.js');
const { createWildlife } = await import('../src/world/wildlife.js');
const { SPAWN, CAMP, ROAD } = await import('../src/world/layout.js');

test('what is fetched before the game can be played holds nothing of a far land, and stays as small as it was', t => {
  const size = start.world.length + start.models.length;
  const kept = unpackModels(gunzipSync(start.models));
  t.diagnostic(`the start is ${size} bytes: the world ${start.world.length}, the models ${start.models.length}`);
  for (const name in own) assert.ok(!(name in kept), `${name} is the ${own[name]}'s`);
  const world = unpack(gunzipSync(start.world));
  for (const id of ids) assert.ok(!(id in world), `the ground of the ${id}`);
  assert.ok(size < START, `${size} bytes`);
});

test('every land has a pack with its ground and its own models', async t => {
  for (const id of ids) {
    const bytes = files[`land-${id}.bin`];
    const { ground, models } = unpack(gunzipSync(bytes));
    const names = Object.keys(models.models);
    t.diagnostic(`the ${id} is ${bytes.length} bytes, with ${names.join(', ')}`);
    assert.equal(ground.colors.length, ground.heights.length * 4);
    // Its own, and a wild animal of the rest of the game's that it has too.
    assert.deepEqual(
      names.sort(),
      Object.keys(elsewhere)
        .filter(name => elsewhere[name].includes(id))
        .sort(),
    );
  }
  for (const name in own) assert.deepEqual(elsewhere[name], own[name], name);
  assert.deepEqual(own.manatee, ['swamp']);
  // Shared with the rest of the game, or named there by chance: a land's own model listed here is fetched too soon.
  for (const [name, { lands, others }] of await whoNames(root))
    if (lands.length && others.length) t.diagnostic(`${name} (${lands}) is there from the start: ${others.join(', ')}`);
});

test('a build ships a pack for each land at an address that is still there when the game is published again', async () => {
  const plugin = packsPlugin();
  const served = await plugin.config({ root }, { command: 'serve' });
  assert.equal(served.define.__LAND_PACKS__, '"__land-*.bin"');
  const built = await plugin.config({ root }, { command: 'build' });
  const addresses = JSON.parse(built.define.__LAND_PACKS__);
  const emitted = [];
  plugin.generateBundle.call({ emitFile: file => emitted.push(file.fileName) });
  assert.deepEqual(Object.keys(addresses), ids);
  for (const id of ids) {
    assert.match(addresses[id], /^assets\/land-[a-z0-9]+\.bin\?[0-9a-f]{12}$/);
    assert.ok(emitted.includes(addresses[id].split('?')[0]));
  }
});

/** Models that a land uses and the rest of the game names as well, on purpose: there from the start, or in a pack of each. */
const SHARED = [
  'arcticfox',
  'bear',
  'bus',
  'cabin',
  'caribou',
  'farmpickup',
  'lorry',
  'lynx',
  'moose',
  'otter',
  'packingcrate',
  'pickup',
  'wolf',
];
/** Lands' own models whose names are also words in these other files, which ask for no such model. */
const ONLY_WORDS = {
  eagle: ['alpine.js', 'gorgecritters.js', 'landmarks/alpinewild.js', 'layout.js', 'wildlife.js'],
  heron: ['critterparts.js', 'critters.js', 'gorge.js', 'gorgecritters.js', 'layout.js'],
  kite: ['landmarks/footlookout.js', 'landmarks/rockbeach.js', 'layout.js', 'people.js'],
};

test("a land's own models are asked for in its own files, by name, and nowhere else", async () => {
  const shared = [...(await whoNames(root))].filter(([, { lands, others }]) => lands.length && others.length);
  for (const [name, { lands, others }] of shared)
    assert.ok(
      SHARED.includes(name),
      `${name}, of the ${lands}, is fetched for more than that land, as ${others} have the word in quotes`,
    );

  const src = join(root, 'src');
  const code = new Map();
  for (const file of await sources(src)) code.set(relative(root, file), await readFile(file, 'utf8'));
  // A closed land's files are its own as well, though nothing uses them.
  const every = [...ids, ...(await closedIds(root))];
  const ofLand = file => file.startsWith('src/world/landmarks/') && every.some(id => basename(file).startsWith(id));
  // A file in landmarks/ that only the lands' own files or what builds them use is a land's too, and must be named so.
  const users = new Map([...code.keys()].map(file => [file, []]));
  for (const [file, text] of code)
    for (const [, from] of text.matchAll(/from '(\.[^']+)'/g)) users.get(join(dirname(file), from))?.push(file);
  const theirs = file => ofLand(file) || file === 'src/world/farbuild.js';
  const names = [...(await whoNames(root)).keys()];
  for (const [file, by] of users) {
    if (!file.startsWith('src/world/landmarks/') || ofLand(file) || !by.length || !by.every(theirs)) continue;
    for (const name of names)
      assert.ok(
        !new RegExp(`['"\`]${name}['"\`]`).test(code.get(file)),
        `${file} asks for ${name}: begin its name with the id of its land`,
      );
  }
  // Nor is one asked for elsewhere by a name that isn't in quotes, where it wouldn't be there.
  for (const [file, text] of code) {
    if (ofLand(file) || file.startsWith('src/dev/')) continue;
    const plain = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    for (const name in own)
      if (!ONLY_WORDS[name]?.some(one => file === `src/world/${one}`))
        assert.ok(
          !new RegExp(`\\b${name}\\b`).test(plain),
          `${file} has ${name}, a model that is only there with the ${own[name]}: if it is only a word, say so in ONLY_WORDS`,
        );
  }
});

test('the rest of the game is built and stood in with no pack of a land fetched, and asks for no model of a land', async () => {
  // Built all at once, as here, the places that wait in a page have their models fetched first.
  assert.equal(await placePacks.all(), true);
  const before = [...fetched];
  assert.ok(before.every(name => name === 'models.bin' || name.startsWith('pack-')));
  const scene = new THREE.Scene();
  const { obstacles } = buildScenery(scene);
  buildLandmarks(scene, [...obstacles]);
  for (const road of [undefined, RING, OUTER, FOOT]) createTraffic(scene, road);
  createTrain(scene);
  createWildlife(scene);
  const car = createCar();
  for (const vehicle of VEHICLES) car.customize('orange', [], vehicle);
  const lands = createFarLands(scene);
  for (const { x, z } of [SPAWN, CAMP, ...Array.from({ length: 40 }, (_, k) => ROAD.at((k * ROAD.length) / 40))]) {
    lands.near(x, z);
    assert.ok(!lands.waiting(x, z));
  }
  assert.deepEqual(fetched, before);
  assert.deepEqual(wrong, []);
});

for (const land of FAR_LANDS) {
  test(`the ${land.id} is fetched on the way to it, built only once it is here, and let go of again`, async () => {
    const file = `land-${land.id}.bin`;
    const field = farField(land);
    // One that is only this land's if it has any, or one it shares with other lands that are away.
    const names = Object.keys(own).filter(one => own[one].includes(land.id));
    const name = names.find(one => own[one].length === 1) ?? names[0];
    // One that lies beside a land the tests before this went to may have been fetched with that one, and be on its way still.
    await landPacks.send(land);
    landPacks.letGo(land);
    const before = fetched.filter(one => one === file).length;
    const sent = () => fetched.filter(one => one === file).length - before;
    // Asked too soon, the ground is as high as it will be, and only that much of it is worked out.
    const spots = Array.from({ length: 200 }, (_, k) => [
      land.box.x0 + ((k * 7919) % 997) * ((land.box.x1 - land.box.x0) / 997),
      land.box.z0 + ((k * 6101) % 991) * ((land.box.z1 - land.box.z0) / 991),
    ]);
    const early = spots.map(([x, z]) => terrainHeight(x, z));
    assert.equal(field.made, null);
    // The map asks for the same points over and over, and none of them is worked out twice.
    const { lie } = field;
    field.lie = () => assert.fail('worked out again');
    for (const [k, [x, z]] of spots.entries()) assert.equal(terrainHeight(x, z), early[k]);
    field.lie = lie;

    const lands = createFarLands(new THREE.Scene());
    const mouth = land.road.at(land.border);
    /** A place inside the border, `far` metres from the land. */
    const towards = off => {
      const far = off - land.winds;
      const length = Math.hypot(mouth.x, mouth.z);
      return [mouth.x * (1 - far / length), mouth.z * (1 - far / length)];
    };
    lands.near(...towards(FETCHED + 20));
    assert.equal(sent(), 0);
    // The network is gone: the land stays away, and the game goes on.
    online = false;
    lands.near(...towards(FETCHED - 20));
    assert.equal(await lands.fetch(...towards(100)), false);
    assert.equal(sent(), 1, 'one that is on its way is not sent for twice');
    lands.near(...towards(100));
    assert.equal(lands.getState()[land.id], 'asleep');
    assert.ok(!lands.waiting(...towards(100)) && lands.room(...towards(100)) === Infinity);
    assert.match(wrong.splice(0).join(), /could not be loaded/);
    // Back again, and taken there by the map.
    online = true;
    assert.equal(await lands.fetch(...towards(100)), true);
    assert.equal(lands.fetch(...towards(100)), null, 'nothing more is missing');
    assert.ok(lands.waiting(...towards(COMING - 20)));
    assert.equal(field.early, null, 'the pack takes the place of what was asked for early');
    assert.deepEqual(
      spots.map(([x, z]) => terrainHeight(x, z)),
      early,
    );
    assert.ok(model(name));
    lands.near(...towards(100));
    assert.equal(lands.getState()[land.id], 'awake');
    assert.deepEqual(wrong, []);

    const camera = new THREE.PerspectiveCamera();
    const at = far => {
      const [x, z] = towards(far);
      camera.position.set(x, 60, z);
      camera.updateMatrixWorld();
      lands.near(x, z);
      lands.update(1 / 60, camera, maps);
    };
    // Its pack goes with it, but only once the last of it is off the graphics card.
    at(GONE + 20);
    assert.equal(lands.getState()[land.id], 'asleep');
    assert.ok(lands.leaving() > 0);
    const times = sent();
    for (let k = 0; k < 3; k++) at(GONE + 20);
    assert.ok(lands.leaving() > 0 && field.made && model(name), 'the pack is kept while the land is still coming off');
    // Asked for again meanwhile, it is built at once from the same pack, which stays when the last of the old land is off.
    assert.equal(lands.fetch(...towards(100)), null);
    at(100);
    assert.equal(lands.getState()[land.id], 'awake');
    while (lands.leaving()) at(100);
    assert.ok(field.made && model(name));
    // And if it is begun, or only near enough to be wanted, by the time that is.
    at(GONE + 20);
    at(COMING - 20);
    lands.step(...towards(COMING - 20), 0);
    while (lands.leaving()) at(COMING - 20);
    assert.equal(lands.getState()[land.id], 'coming');
    assert.ok(field.made && model(name));
    at(GONE + 20);
    while (lands.leaving()) at(FETCHED - 20);
    assert.ok(field.made && model(name));
    assert.equal(sent(), times, 'and is not fetched again');
    at(100);
    at(GONE + 20);
    while (lands.leaving()) at(GONE + 20);
    assert.equal(lands.getState()[land.id], 'asleep');
    assert.equal(field.made, null, 'its ground is let go of');
    assert.equal(model(name), null, 'and its models');
    assert.match(wrong.splice(0).join(), new RegExp(`${name} was asked for before`));
    at(100);
    assert.equal(await lands.fetch(...towards(100)), true);
    at(100);
    assert.equal(lands.getState()[land.id], 'awake', 'and all of it is there again when the car is back');
    assert.deepEqual(wrong, []);
    assert.ok(farFrom(land, ...towards(100)) < COMING);
    at(GONE + 20);
    while (lands.leaving()) at(GONE + 20);
  });
}

test('a page takes only the packs it was built with, and is not disturbed by a publish that leaves a land as it is', async () => {
  const [land] = FAR_LANDS;
  const { source, stamp } = await stampedPack(root, land.id);
  assert.equal((await stampedPack(root, land.id)).stamp, stamp, 'the same land has the same stamp each time');
  assert.equal(unpack(gunzipSync(source)).stamp, stamp);
  // The same land with its road three metres lower along a stretch, as a later publish might have it.
  const later = unpack(gunzipSync(source));
  const field = farField(land);
  const p = land.road.at((land.border + land.entry) / 2);
  const level = terrainHeight(p.x, p.z);
  for (let iz = 0; iz < field.rows; iz++)
    for (let ix = 0; ix < field.columns; ix++)
      if (Math.hypot(field.xs[ix] - p.x, field.zs[iz] - p.z) < 60) later.ground.heights[iz * field.columns + ix] -= 3;
  const packs = createLandPacks({ [land.id]: `later.bin?${stamp}` });
  for (const changed of [
    { ...later, stamp: '0123456789ab' },
    { ground: later.ground, models: later.models },
  ]) {
    files['later.bin'] = gzipSync(pack(changed));
    assert.equal(await packs.send(land), false);
    assert.ok(!packs.ready(land));
    assert.equal(terrainHeight(p.x, p.z), level, 'none of it is taken');
    assert.match(wrong.splice(0).join(), /has changed since this page was loaded/);
    assert.equal(packs.refused(land).other, `${land.id} ${stamp} ${changed.stamp}`);
    const before = fetched.length;
    for (let k = 0; k < 50; k++) {
      packs.want(land);
      packs.afresh();
      await new Promise(setImmediate);
    }
    assert.equal(await packs.send(land), false);
    assert.equal(fetched.length, before, 'and it is not sent for again');
    packs.letGo(land);
    assert.equal(packs.refused(land), null);
  }
  files['later.bin'] = source;
  assert.equal(await packs.send(land), true);
  packs.letGo(land);
  delete files['later.bin'];
  assert.deepEqual(wrong, []);
});

const { maps } = createShadowMaps(new THREE.DirectionalLight());
const cameraAt = (x, z) => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(x, 60, z);
  camera.updateMatrixWorld();
  return camera;
};

/** Drives the camera round `road` this many times, and gives back which packs were sent for, and what is still in hand. */
async function lapsOf(road, laps) {
  const sent = [];
  const inHand = new Set();
  const packs = createLandPacks('*', {
    load: async id => sent.push(id),
    taken: land => inHand.add(land.id),
    left: land => inHand.delete(land.id),
  });
  const lands = createFarLands(new THREE.Scene(), { packs });
  for (let s = 0; s < road.length * laps; s += 5) {
    const { x, z } = road.at(s % road.length);
    lands.near(x, z);
    await new Promise(setImmediate);
  }
  return { sent, inHand };
}

test('no pack is fetched on the ring road, and a lap of the outer road fetches each at most once', async () => {
  assert.deepEqual((await lapsOf(RING.road, 1)).sent, []);
  // The outer road goes by the lands without going to any: each pack is let go of again on the way round.
  const { sent, inHand } = await lapsOf(OUTER.road, 2);
  for (const id of ids) assert.ok(sent.filter(one => one === id).length <= 2, `${id} was sent for too often`);
  assert.ok(inHand.size <= 1, `${[...inHand]} are still in hand`);
});

test('a car that turns back before a land is built, or half way through it, leaves nothing of its pack', async () => {
  const [land] = FAR_LANDS;
  const file = `land-${land.id}.bin`;
  const mouth = land.road.at(land.border);
  const length = Math.hypot(mouth.x, mouth.z);
  const towards = far => [mouth.x * (1 - far / length), mouth.z * (1 - far / length)];
  const lands = createFarLands(new THREE.Scene());
  const [name] = Object.keys(own).filter(one => own[one].includes(land.id));
  const field = farField(land);
  /** Goes near enough for the pack, and waits until it is in. */
  const come = async () => {
    lands.near(...towards(FETCHED - 20));
    assert.equal((await lands.fetch(...towards(100))) ?? true, true);
    assert.ok(field.made && model(name));
  };
  const gone = () => {
    lands.near(...towards(GONE + 20));
    // One that was begun is let go of first.
    lands.update(1 / 60, cameraAt(...towards(GONE + 20)), maps);
    while (lands.leaving()) lands.update(1 / 60, cameraAt(...towards(GONE + 20)), maps);
    assert.equal(field.made, null, 'its ground is let go of');
    assert.equal(model(name), null, 'and its models');
    assert.match(wrong.splice(0).join(), new RegExp(`${name} was asked for before`));
  };
  const before = fetched.filter(one => one === file).length;
  await come();
  assert.ok(!lands.waiting(...towards(FETCHED - 20)), 'nothing of it is built that far off');
  gone();
  await come();
  for (let k = 0; k < 20; k++) lands.step(...towards(COMING - 20), 0);
  assert.equal(lands.getState()[land.id], 'coming');
  gone();
  // And when the car comes back after all, it is built to the end.
  await come();
  assert.equal(fetched.filter(one => one === file).length, before + 3);
  lands.near(...towards(100));
  assert.equal(lands.getState()[land.id], 'awake');
  assert.deepEqual(wrong, []);
});

test('nothing of a pack stays in memory once its land is left', async t => {
  setFlagsFromString('--expose-gc');
  const collect = runInNewContext('gc');
  /** The numbers held once all that nothing holds on to is gone, in MB. */
  const held = async () => {
    for (let k = 0; k < 4; k++) {
      collect();
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    return process.memoryUsage().arrayBuffers / 1e6;
  };
  const lands = createFarLands(new THREE.Scene());
  const look = (x, z) => {
    lands.near(x, z);
    do lands.update(1 / 60, cameraAt(x, z), maps);
    while (lands.leaving());
  };
  const visit = async land => {
    const before = await held();
    assert.equal(await lands.fetch(land.x, land.z), true);
    const pack = await held();
    look(land.x, land.z);
    assert.equal(lands.getState()[land.id], 'awake');
    const there = await held();
    look(0, 0);
    return [pack - before, there - before, (await held()) - before];
  };
  look(0, 0);
  for (const land of FAR_LANDS) {
    // The first time some shapes are made that others share.
    await visit(land);
    const [pack, there, after] = await visit(land);
    t.diagnostic(`the ${land.id}: ${[pack, there, after].map(size => size.toFixed(2)).join(', ')} MB more`);
    assert.ok(pack > 0.3, 'its pack is in hand');
    assert.ok(Math.abs(after) < 0.1, `${after.toFixed(2)} MB of the ${land.id} stay`);
  }
  // Only that its models are asked for after they are gone is to be said on the console, and nobody does.
  assert.deepEqual(wrong, []);
});

test('a pack that can not be had is tried again, after a longer while each time, and is fetched once', async () => {
  let time = 0;
  let there = false;
  const tries = [];
  const land = { id: 'somewhere' };
  const packs = createLandPacks('land-*.bin', {
    now: () => time,
    load: async address => {
      tries.push(time);
      assert.equal(address, 'land-somewhere.bin');
      if (!there) throw new Error('offline');
      return {};
    },
    taken: () => {},
    left: () => {},
  });
  for (; time < 60000; time += 500) {
    packs.want(land);
    packs.want(land);
    await new Promise(setImmediate);
  }
  wrong.length = 0;
  assert.deepEqual(tries, [0, 2000, 6000, 14000, 30000]);
  assert.ok(!packs.ready(land));
  there = true;
  // Somebody who can't go on without it doesn't wait for that.
  assert.equal(await packs.send(land), true);
  assert.ok(packs.ready(land));
  packs.want(land);
  assert.equal(await packs.send(land), true);
  assert.equal(tries.length, 6);
});
