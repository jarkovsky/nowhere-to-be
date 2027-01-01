// The packs of the places built after the start, as a page has them: this file is given the page's own packs,
// made as the build makes them, and a fetch that hands them over, late or not at all, and the game's code then
// loads as it does in a page. The vehicles' packs, which come the same way, are in vehiclepacks.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import * as THREE from 'three';
import './dom.js';
import { SHARED, keptModels, packedModels, placeOwn, usedOutside, whoNames } from '../scripts/modelpack.mjs';
import { placePack, placePackIds, placePacks as placePacksPlugin, stampedPlacePack } from '../scripts/placepacks.mjs';
import { compiledWorldFile } from '../scripts/world.mjs';
import { modelApart, modelsApart, namesApart, packModels, unpackModels } from '../src/world/modelpack.js';
import { pack, unpack } from '../src/world/pack.js';

/**
 * The most the models fetched before the game can be played may come to, in bytes: a little over what they are
 * (2.52 MB) with the places built after the start in packs of their own, and the vehicles nobody sees or drives
 * at the very start in theirs. A model that only such places ask for doesn't belong there (see laterModels in
 * scripts/modelpack.mjs), so giving one of them a model doesn't move this: what is built before the start does.
 */
const START = 2.77e6;

const root = fileURLToPath(new URL('..', import.meta.url));
const world = unpack(gunzipSync(await readFile(await compiledWorldFile(root))));
const census = world.landmarks;
const start = await packedModels(root);
const { later: packedIn, places: held } = await keptModels(root);
const ids = await placePackIds(root);
/** The packs of vehicles (see src/vehicles/census.js), and the rest, which are the places'. */
const ofVehicles = new Set(Object.values(world.late));
const placeIds = ids.filter(id => !ofVehicles.has(id));
const files = { 'models.bin': start };
for (const id of ids) files[`pack-${id}.bin`] = await placePack(root, id);

const fetched = [];
/** Whether what is fetched arrives, or the network is gone. */
let online = true;
/** While set, nothing that is fetched arrives until it is called. */
let hold = null;
/** How many are on their way at once, and the most that ever were. */
const flying = { now: 0, most: 0 };
globalThis.fetch = async address => {
  const name = String(address).split('/').at(-1).split('?')[0];
  fetched.push(name);
  flying.most = Math.max(flying.most, ++flying.now);
  try {
    // Nothing comes back at once, so what is sent for together is on its way together.
    await new Promise(resolve => setImmediate(resolve));
    if (hold) await hold;
    if (!online) throw new Error('offline');
    const bytes = files[name];
    return {
      ok: Boolean(bytes),
      status: bytes ? 200 : 404,
      statusText: '',
      // The file's own bytes and no more: a small one's lie in a larger buffer.
      arrayBuffer: async () => new Uint8Array(bytes).buffer,
    };
  } finally {
    flying.now--;
  }
};
document.baseURI = 'http://localhost/';
globalThis.__MODEL_PACK__ = 'models.bin';
globalThis.__PLACE_PACKS__ = 'pack-*.bin';
// Whatever asks for a model that isn't here says so on the console.
const wrong = [];
console.error = (...what) => wrong.push(what.join(' '));
console.warn = (...what) => wrong.push(what.join(' '));

const { letGoOfModels, model, laterPacks, packsOf, takeModels } = await import('../src/world/models.js');
const { buildLandmarks, modelsThatWait, waitsForPlay } = await import('../src/world/landmarks/index.js');
const { FAR, createLater } = await import('../src/world/later.js');
const { createPlacePacks } = await import('../src/world/placepacks.js');
const { SPAWN } = await import('../src/world/layout.js');

/** Lets whatever was sent for arrive, or fail. */
const settle = async () => {
  for (let k = 0; k < 40; k++) await new Promise(resolve => setTimeout(resolve, 0));
};

test('a model waits with a place only if nothing but places that wait asks for it, and only their own files name it', () => {
  const far = { x: 2000, z: 0, radius: 50, returns: false };
  const near = { x: SPAWN.x + 100, z: SPAWN.z, radius: 50, returns: false };
  // What is heard as the world is built: a landmark far from the start waits, one near it or one whose building
  // gives something back that the game uses at once doesn't, and neither does whatever is asked for as the code loads.
  const made = {
    quay: { ...far, models: ['crane', 'bollard', 'lamp', 'lorry', 'gull'] },
    wharf: { ...far, models: ['bollard', 'lamp', 'tug'] },
    camp: { ...near, models: ['lamp', 'tent'] },
    gate: { ...far, returns: true, models: ['tug'] },
    field: { ...far },
  };
  assert.ok(waitsForPlay('quay', made.quay) && !waitsForPlay('camp', made.camp) && !waitsForPlay('gate', made.gate));
  assert.ok(Math.hypot(far.x - SPAWN.x, far.z - SPAWN.z) - far.radius > FAR);
  const waiting = modelsThatWait(made, new Set(['gull']));
  assert.deepEqual(waiting, { bollard: ['quay', 'wharf'], crane: ['quay'], lorry: ['quay'] });

  // And where each name is written: only in the files that build places, which nothing else uses.
  const named = new Map(
    Object.entries({
      crane: ['src/world/landmarks/quay.js'],
      bollard: ['src/world/landmarks/quay.js', 'src/world/landmarks/wharf.js'],
      lorry: ['src/world/landmarks/quay.js', 'src/vehicles/modelled.js'],
      winch: ['src/world/landmarks/quaykit.js'],
      barge: ['src/world/landmarks/quay.js'],
      ghost: [],
    }).map(([name, others]) => [name, { lands: [], others }]),
  );
  named.set('raft', { lands: ['swamp'], others: ['src/world/landmarks/quay.js'] });
  const outside = new Map([['src/world/landmarks/quaykit.js', 'src/world/ferry.js']]);
  const heard = { ...waiting, winch: ['quay'], raft: ['quay'], ghost: ['quay'], unknown: ['quay'] };
  assert.deepEqual(placeOwn({ waiting: heard, named, outside }), { bollard: SHARED, crane: 'quay' });
  // The lorry is a vehicle too, the winch's file is used by the ferry, the raft is in a far land's file, the
  // ghost's name is made up as the game runs, and nobody was heard asking for the barge.
  assert.throws(() => placeOwn({ waiting: { crane: [SHARED] }, named, outside }), /called shared/);
});

test('what is fetched before the game can be played holds no model of a place that waits, and giving such a place a model does not add to it', async t => {
  const kept = unpackModels(gunzipSync(start));
  const size = Object.values(files).reduce((sum, file) => sum + file.length, 0) - start.length;
  t.diagnostic(
    `the models fetched before the start are ${start.length} bytes; ${ids.length} packs come after, ${size} bytes`,
  );
  assert.ok(Object.keys(packedIn).length >= 20, 'some models wait');
  for (const name in packedIn) assert.ok(!(name in kept), `${name} waits with ${packedIn[name]}`);
  assert.ok(start.length < START, `${start.length} bytes`);

  const [named, outside] = [await whoNames(root), await usedOutside(root)];
  const own = placeOwn({ waiting: world.waiting, named, outside });
  assert.deepEqual(
    Object.fromEntries(Object.entries(packedIn).map(([name, [id]]) => [name, id])),
    { ...own, ...world.late },
    'the packs are made by the rule',
  );
  assert.deepEqual(
    Object.values(own).filter(id => ofVehicles.has(id)),
    [],
    'no place has the name of a pack of vehicles',
  );
  // A model made for a place that waits, and named in the file that builds it, goes in that place's pack.
  const [place] = Object.keys(census).filter(name => waitsForPlay(name, census[name]) && !ids.includes(name));
  const more = placeOwn({
    waiting: { ...world.waiting, madeup: [place] },
    named: new Map([...named, ['madeup', { lands: [], others: ['src/world/landmarks/hamlet.js'] }]]),
    outside,
  });
  assert.deepEqual(more, { ...own, madeup: place });

  // Those that only places which wait were heard asking for, and are there from the start all the same.
  for (const [name, places] of Object.entries(world.waiting)) {
    if (own[name]) continue;
    const { lands, others } = named.get(name) ?? { lands: [], others: [] };
    const why = others.filter(file => !file.startsWith('src/world/landmarks/') || outside.has(file));
    t.diagnostic(
      `${name} (${places}) is there from the start: ${[...lands, ...why].join(', ') || 'not named in quotes'}`,
    );
  }
});

test('every pack holds the models that only its place asks for, each in one pack, as the page keeps them', t => {
  assert.deepEqual(laterPacks(), ids);
  const seen = new Set();
  for (const id of ids) {
    const bytes = files[`pack-${id}.bin`];
    const { stamp, models } = unpack(gunzipSync(bytes));
    const names = namesApart(models);
    t.diagnostic(`${id} is ${bytes.length} bytes, with ${names.join(', ')}`);
    assert.match(stamp, /^[0-9a-f]{12}$/);
    assert.deepEqual(names, Object.keys(held[id]).sort());
    const whole = unpackModels(packModels(held[id]));
    names.forEach((name, k) => {
      assert.ok(!seen.has(name), `${name} is in two packs`);
      seen.add(name);
      assert.deepEqual(packsOf(name), [id]);
      assert.deepEqual(modelApart(models, k), whole[name], `${name} is read as it would be from one file`);
      // Whichever place asks for it waits, and waits for this pack: its own, or the one that several share.
      const askers = Object.keys(census).filter(place => census[place].models?.includes(name));
      assert.ok(
        askers.every(place => waitsForPlay(place, census[place])),
        `${name}: ${askers}`,
      );
      if (ofVehicles.has(id)) return;
      assert.ok(askers.length > 0, `nobody asks for ${name}`);
      assert.equal(id, askers.length > 1 ? SHARED : askers[0]);
    });
  }
  assert.throws(() => namesApart({ ...modelsApart({}), version: 1 }), /version 1/);
});

test('a build ships each pack at an address that is still there when the game is published again', async () => {
  const plugin = placePacksPlugin();
  const served = await plugin.config({ root }, { command: 'serve' });
  assert.equal(served.define.__PLACE_PACKS__, '"__pack-*.bin"');
  const built = await plugin.config({ root }, { command: 'build' });
  const addresses = JSON.parse(built.define.__PLACE_PACKS__);
  const emitted = [];
  plugin.generateBundle.call({ emitFile: file => emitted.push(file.fileName) });
  assert.deepEqual(Object.keys(addresses), ids);
  for (const id of ids) {
    assert.match(addresses[id], /^assets\/pack-[A-Za-z0-9-]+\.bin\?[0-9a-f]{12}$/);
    assert.ok(emitted.includes(addresses[id].split('?')[0]));
  }
  await assert.rejects(stampedPlacePack(root, 'nowhere'), /No place is called nowhere/);
});

test('a place is not built before its models are here: with no connection, with its pack late, and then all of them are', async t => {
  let time = 0;
  const packs = createPlacePacks('pack-*.bin', { now: () => time });
  const scene = new THREE.Scene();
  const later = createLater();
  const landmarks = buildLandmarks(scene, [], later, census, packs);
  // The world round the start is built from the first file alone.
  assert.deepEqual(fetched, ['models.bin']);
  assert.deepEqual(wrong, []);
  // Those that wait for a pack: every place that asks for a model that comes in one, a shared one or a vehicle's too.
  const own = Object.keys(census)
    .filter(name => census[name].models?.some(asked => packedIn[asked]))
    .sort();
  for (const name of own) assert.ok(waitsForPlay(name, census[name]), `${name} is built before the start`);
  assert.ok(own.length >= placeIds.length - 1);
  /** The packs those places wait for, which are all that is sent for here. */
  const needed = [...new Set(own.flatMap(name => census[name].models.flatMap(asked => packedIn[asked] ?? [])))];
  assert.ok(placeIds.every(id => needed.includes(id)));
  const unready = () => later.unready(SPAWN.x, SPAWN.z).map(place => place.name);
  const wanted = () => [
    ...new Set(later.unready(SPAWN.x, SPAWN.z).flatMap(place => place.needs.map(pack => `pack-${pack.id}.bin`))),
  ];
  assert.deepEqual(unready().sort(), own);
  assert.equal(packs.missing(), needed.length);
  const waiting = later.count();
  const want = () => packs.want(() => later.unready(SPAWN.x, SPAWN.z));

  // The network is gone: the places that need no pack are built, the rest wait, and the game goes on.
  online = false;
  want();
  want();
  await settle();
  assert.deepEqual(fetched.slice(1), wanted().slice(0, 3), 'the soonest wanted first');
  assert.equal(flying.most, 3, 'three at a time');
  assert.match(wrong.splice(0).join(), /could not be loaded, and is tried again/);
  later.all(SPAWN.x, SPAWN.z);
  assert.equal(later.count(), own.length);
  assert.equal(waiting - own.length > 70, true, `${waiting - own.length} places need no pack`);
  for (const name of own) assert.equal(landmarks.places[name].group, null, `${name} is built`);
  assert.equal(later.next(SPAWN.x, SPAWN.z), false);
  assert.equal(later.buildable(SPAWN.x, SPAWN.z), false);
  assert.equal(later.room(SPAWN.x, SPAWN.z), Infinity);
  later.step(SPAWN.x, SPAWN.z, 5);
  later.near(census[own[0]].x, census[own[0]].z);
  assert.equal(later.count(), own.length, 'not even for a camera that is put there');
  assert.deepEqual(wrong, [], 'and nothing asks for a model that is not here');
  // They are not sent for again at once, but after a while.
  const before = fetched.length;
  for (let k = 0; k < Math.ceil(needed.length / 3); k++) {
    want();
    await settle();
  }
  assert.equal(fetched.length, before + needed.length - 3, 'the others are tried once each');
  assert.equal(flying.most, 3);
  wrong.length = 0;

  // The connection is back, but slow: what is on its way is waited for, and nothing is built from it meanwhile.
  online = true;
  let arrive;
  hold = new Promise(resolve => (arrive = resolve));
  packs.afresh();
  const [first] = unready();
  const needs = [
    ...new Set(later.unready(census[first].x, census[first].z, { near: true }).flatMap(place => place.needs)),
  ];
  assert.ok(needs.length > 0 && needs.length < needed.length, 'a jump there waits for the places round it only');
  const [one] = Object.keys(held[needs[0].id]);
  const coming = packs.fetch(needs);
  for (let k = 0; k < 20; k++) want();
  await settle();
  assert.equal(later.next(SPAWN.x, SPAWN.z), false);
  assert.equal(model(one), null);
  assert.match(wrong.splice(0).join(), /was asked for before the pack it comes in/);
  hold = null;
  arrive();
  assert.equal(await coming, true);
  assert.equal(packs.fetch(needs), null, 'nothing more is missing there');
  assert.ok(model(one));
  assert.ok(!unready().includes(first));
  // And the rest come as they are wanted.
  for (let round = 0; round < 20 && packs.missing(); round++) {
    time += 60000;
    want();
    await settle();
  }
  assert.equal(packs.missing(), 0);
  assert.deepEqual(unready(), []);
  for (const id of ids)
    assert.equal(fetched.filter(name => name === `pack-${id}.bin`).length <= 3, true, `${id} was sent for too often`);
  later.all(SPAWN.x, SPAWN.z);
  assert.equal(later.count(), 0);
  assert.ok(Object.values(landmarks.places).every(place => place.group));
  for (const name in packedIn) if (needed.includes(packedIn[name][0])) assert.ok(model(name), name);
  assert.deepEqual(wrong, []);
  t.diagnostic(`${waiting} places waited, ${own.length} of them for their models, in ${needed.length} packs`);
});

test('a pack that can not be read is not asked for again, one from another publish is taken, and one that hangs is sent for again', async () => {
  const [id] = ids;
  const { source, stamp } = await stampedPlacePack(root, id);
  const [name] = Object.keys(held[id]);
  const made = (addresses, options) => {
    const packs = createPlacePacks(addresses, { packsFor: () => [id], every: () => [id], ...options });
    return { packs, needs: packs.needs([name]) };
  };

  // Made for another page: none of it is taken, and it is left alone from then on.
  files['other.bin'] = gzipSync(pack({ stamp, models: { ...modelsApart(held[id]), version: 1 } }));
  const unread = made({ [id]: `other.bin?${stamp}` });
  assert.equal(await unread.packs.fetch(unread.needs), false);
  assert.ok(!unread.packs.ready(unread.needs));
  assert.match(wrong.splice(0).join(), /can't be used/);
  const before = fetched.length;
  for (let k = 0; k < 20; k++) {
    unread.packs.want(() => [{ needs: unread.needs }]);
    unread.packs.afresh();
    await settle();
  }
  assert.equal(await unread.packs.fetch(unread.needs), false);
  assert.equal(await unread.packs.all(), false);
  assert.equal(fetched.length, before);

  // Published again since the page was loaded: its models are taken as they are now.
  files['other.bin'] = source;
  const newer = made({ [id]: 'other.bin?0123456789ab' });
  assert.equal(await newer.packs.fetch(newer.needs), true);
  assert.ok(newer.packs.ready(newer.needs));
  assert.match(wrong.splice(0).join(), /has changed since this page was loaded/);

  // Nothing comes of it: whoever can't go on without it has it sent for again, and so does the connection coming back.
  let asked = 0;
  const hangs = made(`pack-*.bin`, {
    load: async () => (++asked < 3 ? new Promise(() => {}) : unpack(gunzipSync(source))),
  });
  let here = null;
  hangs.packs.fetch(hangs.needs).then(came => (here = came));
  await settle();
  assert.deepEqual([asked, here], [1, null]);
  hangs.packs.afresh();
  await settle();
  assert.deepEqual([asked, here], [2, null]);
  assert.equal(await hangs.packs.fetch(hangs.needs, 0), true);
  assert.equal(asked, 3);
  assert.equal(await hangs.packs.all(), true);
  delete files['other.bin'];
  assert.deepEqual(wrong, []);
});

test('a place whose model no longer comes in its pack, published again since, is told of and left out, and the rest are built', async () => {
  // A page loaded before the game was published again: the pack that comes now has one model fewer.
  const id = placeIds.find(pack => pack !== SHARED && Object.keys(held[pack]).length > 1);
  const [gone, ...rest] = Object.keys(held[id]);
  const places = Object.keys(census).filter(name => census[name].models?.includes(gone));
  assert.ok(places.length > 0 && places.every(name => waitsForPlay(name, census[name])));
  const now = Object.fromEntries(rest.map(name => [name, held[id][name]]));
  files['again.bin'] = gzipSync(pack({ stamp: 'fedcba987654', models: modelsApart(now) }));
  letGoOfModels(id);
  const packs = createPlacePacks(
    { [id]: 'again.bin?0123456789ab' },
    { packsFor: name => (name in held[id] ? [id] : []), every: () => [id] },
  );
  const lost = [];
  const later = createLater(undefined, (name, error) => lost.push(`${name}: ${error.message}`));
  const landmarks = buildLandmarks(new THREE.Scene(), [], later, census, packs);
  const waiting = later.count();
  wrong.length = 0;
  // Until its pack is here it waits, as ever.
  later.all(SPAWN.x, SPAWN.z);
  const askers = Object.keys(census).filter(name => census[name].models?.some(asked => asked in held[id]));
  assert.equal(later.count(), askers.length);
  assert.deepEqual(lost, []);
  // The pack comes, as it is now.
  const needs = packs.needs(Object.keys(held[id]));
  assert.equal(await packs.fetch(needs), true);
  assert.match(wrong.splice(0).join(), /has changed since this page was loaded/);
  later.look();
  later.all(SPAWN.x, SPAWN.z);
  assert.deepEqual(lost.sort(), places.map(name => `${name}: its pack came without ${gone}`).sort());
  assert.equal(later.count(), 0, 'nothing waits behind it');
  for (const name of places) assert.equal(landmarks.places[name].group, null, `${name} is not built in code`);
  const built = Object.values(landmarks.places).filter(place => place.group).length;
  assert.equal(built, Object.keys(landmarks.places).length - places.length, 'every other place is built');
  assert.ok(waiting > places.length);
  assert.deepEqual(wrong, [], 'and nobody asked for the model that is gone');
  // As it was, for what follows.
  letGoOfModels(id);
  takeModels(id, held[id]);
});

test('a pack is read a model at a time, and handed over whole', async t => {
  const id = ids.reduce((most, other) =>
    files[`pack-${other}.bin`].length > files[`pack-${most}.bin`].length ? other : most,
  );
  const names = Object.keys(held[id]);
  const read = unpack(gunzipSync(files[`pack-${id}.bin`]));
  let [rests, early] = [0, 0];
  const told = [];
  const packs = createPlacePacks('pack-*.bin', {
    packsFor: () => [`${id}-again`],
    load: async () => read,
    // As slow a device as there is: every model is a go of its own.
    atAGo: 0,
    rest: async () => {
      rests++;
      // None of it is in hand until all of it is.
      if (packs.ready(needs)) early++;
    },
  });
  packs.whenHere(which => told.push(which));
  const needs = packs.needs(names);
  assert.equal(await packs.fetch(needs), true);
  assert.deepEqual([rests, early], [names.length - 1, 0]);
  assert.ok(packs.ready(needs));
  assert.deepEqual(told, [`${id}-again`]);

  // What reading it costs the page, a model at a time and in all.
  const goes = [];
  const from = performance.now();
  for (let k = 0; k < names.length; k++) {
    const began = performance.now();
    modelApart(read.models, k);
    goes.push(performance.now() - began);
  }
  const all = performance.now() - from;
  t.diagnostic(
    `${id}, the largest pack (${files[`pack-${id}.bin`].length} bytes, ${names.length} models), is read in ${all.toFixed(1)} ms, ${Math.max(...goes).toFixed(1)} ms at the most for one model`,
  );
});

test('a place wanted before all others has the line to itself, and holds nobody up if its pack can not be had', async () => {
  const read = unpack(gunzipSync(files[`pack-${ids[0]}.bin`]));
  let time = 0;
  const coming = {};
  const packs = createPlacePacks('*', {
    packsFor: name => [name],
    now: () => time,
    load: id => new Promise((come, fail) => (coming[id] = { come: () => come(read), fail })),
  });
  const [first, second, third] = ['first', 'second', 'third'].map(name => ({ needs: packs.needs([name]) }));
  const want = async () => {
    packs.want(() => [{ ...first, alone: true }, second, third]);
    await settle();
    return Object.keys(coming);
  };
  assert.deepEqual(await want(), ['first']);
  assert.deepEqual(await want(), ['first'], 'nothing is sent for beside it');
  coming.first.fail(new Error('no connection'));
  await settle();
  assert.match(wrong.splice(0).join(), /could not be loaded/);
  assert.deepEqual(await want(), ['first', 'second', 'third'], 'the others come while it can not be had');
  coming.second.come();
  await settle();
  time = 5000;
  delete coming.first;
  assert.deepEqual(await want(), ['second', 'third', 'first'], 'and it is tried again beside them');
});

test('in Node there are no packs, and every place is always ready', () => {
  const packs = createPlacePacks(null);
  assert.deepEqual(packs.needs(Object.keys(packedIn)), []);
  assert.ok(packs.ready([]));
  assert.equal(packs.fetch([]), null);
  assert.equal(packs.missing(), 0);
  packs.want(() => assert.fail('nothing is asked'));
});
