// The wild animals that come after the first file, as a page has them: this file is given the page's own first file and
// their packs, and a fetch that hands them over. An animal that lives out of sight of the start is not there until the
// pack of its kind is, and then it is made, without asking outright for anything that has not come.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import './dom.js';
import { keptModels, packedModels, whoNames } from '../scripts/modelpack.mjs';
import { placePack } from '../scripts/placepacks.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const { start, later, places, lands } = await keptModels(root);
const wild = Object.keys(places).filter(id => id.startsWith('wild-'));
const files = { 'models.bin': await packedModels(root) };
for (const id of wild) files[`pack-${id}.bin`] = await placePack(root, id);
globalThis.fetch = async address => {
  const bytes = files[String(address).split('/').at(-1).split('?')[0]];
  await new Promise(resolve => setImmediate(resolve));
  // The file's own bytes and no more: a small one's lie in a larger buffer.
  return { ok: Boolean(bytes), status: bytes ? 200 : 404, arrayBuffer: async () => new Uint8Array(bytes).buffer };
};
document.baseURI = 'http://localhost/';
globalThis.__MODEL_PACK__ = 'models.bin';
globalThis.__PLACE_PACKS__ = 'pack-*.bin';
// Whatever asks outright for a model that isn't here says so on the console.
const wrong = [];
console.error = (...what) => wrong.push(what.join(' '));

const { createCritters } = await import('../src/world/critters.js');
const { WILD } = await import('../src/world/wildsets.js');
const { STORKS, SQUIRRELS } = await import('../src/world/critterplaces.js');
const { latecomers, stepLatecomers } = await import('../src/world/latecomers.js');
const { placePacks } = await import('../src/world/placepacks.js');
const { metAtOnce, wildPack, wildPacks } = await import('../src/world/wildkinds.js');

test('the animals in sight of the start come with the first file, and the others each in the pack of its kind', async t => {
  for (const id of wild)
    t.diagnostic(`${id} is ${files[`pack-${id}.bin`].length} bytes: ${Object.keys(places[id]).join(', ')}`);
  assert.ok('squirrel' in start, 'a squirrel lives beside the start');
  assert.deepEqual(later.stork, [wildPack('valley', 'storks')]);
  assert.deepEqual(later.hare, [wildPack('valley', 'hares')]);
  // A far land waits for no pack but its own, so what it shares with one of these is in its pack as well.
  const named = await whoNames(root);
  for (const id of wild)
    for (const name in places[id])
      for (const land of named.get(name).lands) assert.ok(name in lands[land], `${name} in ${land}`);
  assert.ok('otter' in places[wildPack('forest', 'otters')] && named.get('otter').lands.length);
  const at = Object.entries(WILD).flatMap(([set, kinds]) =>
    Object.entries(kinds).map(([name, kind]) => [wildPack(set, name), kind]),
  );
  assert.equal(new Set(at.map(([id]) => id)).size, at.length, 'no two kinds have a pack of one name');
  for (const [id, kind] of at) if (metAtOnce(kind)) assert.ok(!wild.includes(id), id);
});

test('an animal is not there until its pack is, the packs near the car come first, and then it is made', async () => {
  const scene = new THREE.Scene();
  const critters = createCritters(scene);
  const player = { x: STORKS.x - 40, z: STORKS.z, vx: 0, vz: 0, speed: 0 };
  assert.deepEqual(wrong, [], 'nothing asked outright for a model that is still to come');
  const before = critters.getState();
  assert.equal(before.storks, null);
  assert.equal(before.squirrels.length, SQUIRRELS.length);
  critters.update(1 / 60, player);
  critters.hearHorn(STORKS.x, STORKS.z);
  const waited = latecomers();
  assert.ok(waited > 0);

  const packs = wildPacks(WILD);
  const ids = list => list.flatMap(({ needs }) => needs.map(need => need.id));
  assert.equal(ids(packs.near(STORKS))[0], wildPack('valley', 'storks'));
  assert.deepEqual(
    [...ids(packs.near(STORKS)), ...ids(packs.rest(STORKS))].sort(),
    [...wild].sort(),
    'each of them once',
  );
  assert.equal(
    await placePacks.fetch([...packs.near(STORKS), ...packs.rest(STORKS)].flatMap(({ needs }) => needs)),
    true,
  );
  for (let frames = 0; frames < 20000 && stepLatecomers(); frames++);
  assert.equal(latecomers(), 0);
  critters.update(1 / 60, player);
  assert.equal(critters.getState().storks.flying, false);
  for (const [name, state] of Object.entries(critters.getState())) assert.ok(state, name);
  assert.deepEqual(wrong, []);
});
