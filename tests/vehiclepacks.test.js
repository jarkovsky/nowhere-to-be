// The vehicles that come after the first file, as a page has them: this file is given the page's own packs, made
// as the build makes them, and a fetch that hands them over, late or not at all, and the game's code then loads as
// it does in a page. With the first file alone the game has the car it starts in and the traffic met at once;
// every other vehicle is not there until its pack is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import './dom.js';
import { keptModels, packedModels } from '../scripts/modelpack.mjs';
import { placePack, placePackIds } from '../scripts/placepacks.mjs';
import { compiledWorldFile } from '../scripts/world.mjs';
import { unpackModels } from '../src/world/modelpack.js';
import { unpack } from '../src/world/pack.js';

/** The most the models fetched before the game can be played may come to, in bytes: a little over what they are (see placepacks.test.js). */
const START = 2.77e6;

const root = fileURLToPath(new URL('..', import.meta.url));
const world = unpack(gunzipSync(await readFile(await compiledWorldFile(root))));
const start = await packedModels(root);
const { later: packedIn, places: held } = await keptModels(root);
const ids = await placePackIds(root);
const files = { 'models.bin': start };
for (const id of ids) files[`pack-${id}.bin`] = await placePack(root, id);

const fetched = [];
/** Whether what is fetched arrives, or the network is gone. */
let online = true;
globalThis.fetch = async address => {
  const name = String(address).split('/').at(-1).split('?')[0];
  fetched.push(name);
  await new Promise(resolve => setImmediate(resolve));
  if (!online) throw new Error('offline');
  const bytes = files[name];
  // The file's own bytes and no more: a small one's lie in a larger buffer.
  return {
    ok: Boolean(bytes),
    status: bytes ? 200 : 404,
    statusText: '',
    arrayBuffer: async () => new Uint8Array(bytes).buffer,
  };
};
document.baseURI = 'http://localhost/';
globalThis.__MODEL_PACK__ = 'models.bin';
globalThis.__PLACE_PACKS__ = 'pack-*.bin';
// Whatever asks outright for a model that isn't here says so on the console.
const wrong = [];
console.error = (...what) => wrong.push(what.join(' '));
console.warn = (...what) => wrong.push(what.join(' '));

const { DEFAULTS, VEHICLES } = await import('../src/core/journal.js');
const { hearModels, ifHere, model, stillToCome } = await import('../src/world/models.js');
const { forgetLatecomers, latecomers, onceHere, stepLatecomers } = await import('../src/world/latecomers.js');
const { carPack, createPlacePacks, roadPack } = await import('../src/world/placepacks.js');
const { createCar } = await import('../src/vehicles/car.js');
const { vehicleCensus, vehiclesThatWait } = await import('../src/vehicles/census.js');
const { createFriends } = await import('../src/vehicles/friends.js');
const { filesOf, vehicleAwaited } = await import('../src/vehicles/modelled.js');
const { ROADS, createTraffic, metAtOnce } = await import('../src/vehicles/traffic.js');
const { createFerry } = await import('../src/world/ferry.js');
const { createTowJobs } = await import('../src/world/towjobs.js');
const { standingOut, stepJobs } = await import('../src/core/wheellift.js');
const { createVehiclePictures } = await import('../src/ui/pictures.js');
const { createObstacleIndex } = await import('../src/core/collision.js');
const { DEPOT } = await import('../src/world/layout.js');

const packs = createPlacePacks('pack-*.bin');
/** Sends for the packs called `wanted` and has whatever was waiting for them made, a slice a frame as the game does. */
async function arrive(wanted) {
  const came = await packs.fetch(packs.named(wanted));
  for (let frames = 0; frames < 20000 && stepLatecomers(); frames++);
  return came;
}
/** What `make()` asks for, by name, each with whether every asking could do without it. */
function heardIn(make) {
  const heard = new Map();
  const before = hearModels((name, spared) => heard.set(name, (heard.get(name) ?? true) && spared));
  try {
    make();
  } finally {
    hearModels(before);
  }
  return heard;
}
const far = { x: 1e5, z: 1e5, heading: 0, speed: 0 };
const nothing = () => {};
const cars = VEHICLES.filter(id => id !== DEFAULTS.vehicle);
const late = cars.filter(id => filesOf(id).some(name => packedIn[name]));

test('the first file holds, of the vehicles, the one the game starts in and what is met or built at once, under 2.77 MB', t => {
  const kept = unpackModels(gunzipSync(start));
  assert.ok(start.length < START, `${start.length} bytes`);
  const sizes = Object.fromEntries(ids.map(id => [id, files[`pack-${id}.bin`].length]));
  // The wild animals' packs are heard of in the same way (see wildpacks.test.js).
  const ofVehicles = [...new Set(Object.values(world.late))].filter(id => !id.startsWith('wild-'));
  const after = ofVehicles.reduce((sum, id) => sum + sizes[id], 0);
  t.diagnostic(
    `the first file is ${start.length} bytes; ${ofVehicles.length} packs of vehicles follow it, ${after} bytes`,
  );
  for (const id of ofVehicles) t.diagnostic(`${id} is ${sizes[id]} bytes: ${Object.keys(held[id]).join(', ')}`);
  // By kind, what is still there from the start.
  const byKind = {};
  for (const [name, { kind }] of Object.entries(kept)) (byKind[kind] ??= []).push(name);
  for (const [kind, names] of Object.entries(byKind))
    t.diagnostic(`${kind} at the start (${names.length}): ${names.join(', ')}`);

  // The rule: what was heard as the world was built is what the packs are made by.
  for (const [name, id] of Object.entries(world.late)) {
    assert.deepEqual(packedIn[name], [id]);
    assert.ok(!(name in kept), `${name} comes in ${id}`);
  }
  // The car the game starts in, and the first kind of each traveller on a road in sight of the start, are there.
  for (const name of filesOf(DEFAULTS.vehicle)) assert.ok(name in kept, name);
  const met = Object.entries(ROADS).filter(([, road]) => metAtOnce(road));
  assert.deepEqual(
    met.map(([name]) => name),
    ['valley'],
    'the valley road runs past the start, the others out of sight of it',
  );
  for (const [, road] of met) {
    for (const [kinds] of road.travellers) {
      const asked = heardIn(() => [kinds].flat()[0]());
      for (const name of asked.keys()) assert.ok(name in kept, `${name} is met at once`);
    }
  }
  // Every other garage vehicle that nothing needs at the start has a pack of its own, called after it.
  assert.ok(late.length >= 10, `${late.length} of the garage's vehicles come later`);
  for (const id of late)
    assert.ok(
      filesOf(id).every(name => packedIn[name]?.[0] === carPack(id)),
      id,
    );
  for (const name of Object.keys(ROADS)) if (name !== 'valley') assert.ok(ids.includes(roadPack(name)), name);
  assert.ok(ofVehicles.length <= 20, 'not dozens of them');
  // What the game goes by in a page to know a vehicle is here is what the vehicle asks for, but for what is there from
  // the start anyway, as the logs the pickup carries.
  for (const id of VEHICLES) {
    for (const name of world.vehicles.cars[id])
      assert.ok(filesOf(id).includes(name) || name in kept, `${id} asks for ${name}`);
  }
});

test('which vehicles wait follows from who was heard asking, and whether they could do without', () => {
  const far = { x: 5000, z: 0, radius: 20, returns: false };
  const near = { x: 0, z: 0, radius: 20, returns: false };
  const vehicles = {
    cars: { jeep: ['jeep'], lorry: ['lorry', 'lorrytrailer'], racer: ['racer'], digger: ['digger'] },
    roads: { valley: ['saloon', 'coach', 'racer'], ring: ['tanker', 'coach', 'lorry'] },
  };
  const census = { depot: { ...near, models: ['digger'] }, quay: { ...far, models: ['tanker'] } };
  // The jeep is the car the game starts in, and the saloon is met at once: both were asked for outright.
  assert.deepEqual(vehiclesThatWait(vehicles, census, new Set(['jeep', 'saloon'])), {
    lorry: 'car-lorry',
    lorrytrailer: 'car-lorry',
    racer: 'car-racer',
    coach: 'road-valley',
    tanker: 'road-ring',
  });
  // Whatever makes a tanker outright as the game starts has it there from the start.
  assert.equal(vehiclesThatWait(vehicles, census, new Set(['jeep', 'saloon', 'tanker'])).tanker, undefined);
  // In a page what is asked for with ifHere is heard as spared, and is not made.
  const heard = heardIn(() =>
    assert.equal(
      ifHere(() => model(filesOf(late[0])[0])),
      null,
    ),
  );
  assert.deepEqual([...heard], [[filesOf(late[0])[0], true]]);
  assert.deepEqual(wrong, []);
});

test('with the first file alone the game makes all it makes of vehicles at the start, and asks outright for nothing that is still to come', () => {
  assert.deepEqual(fetched, ['models.bin']);
  // As the build hears it: the car, every garage vehicle, the traffic of every road and the rest (see census.js).
  const heard = vehicleCensus();
  assert.deepEqual(wrong, [], 'nothing was asked for before its pack');
  assert.deepEqual(fetched, ['models.bin'], 'and nothing was sent for');
  // A garage vehicle that is not here was not begun: nothing of it was asked for.
  for (const id of late) assert.deepEqual(heard.cars[id], [], id);
  // What it made is let go of: the tests below make their own.
  assert.ok(latecomers() > 0, 'some of it waits for its models');
  forgetLatecomers();
});

test('the traffic is drawn from the kinds that are here, as many as ever, and a kind drives once its model has come', async () => {
  const made = Object.entries(ROADS).map(([name, road]) => [name, road, createTraffic(new THREE.Scene(), road)]);
  assert.deepEqual(wrong, []);
  for (const [name, road, traffic] of made) {
    const travellers = traffic.getState();
    assert.equal(travellers.length, road.travellers.length, `${name}: as many on the road as ever`);
    // On the road in sight of the start each is of its own first kind; elsewhere one whose kinds are still to come is stood in for.
    if (metAtOnce(road)) assert.ok(travellers.every(t => t.turn === 0));
    const waits = road.travellers.map(([kinds]) => [kinds].flat().every(kind => ifHere(() => kind()) === null));
    assert.deepEqual(
      travellers.map(t => t.turn === -1),
      waits,
      `${name}: who is stood in for`,
    );
    for (let k = 0; k < 30; k++) {
      traffic.update(1 / 30, { player: far, night: 0 });
      stepLatecomers();
    }
    assert.deepEqual(
      traffic.getState().map(t => t.turn === -1),
      waits,
      'and stays so while nothing comes',
    );
  }
  assert.ok(
    made.some(([, , traffic]) => traffic.getState().some(t => t.turn === -1)),
    'some are stood in for',
  );
  assert.ok(latecomers() > 0, 'the visitors whose models are still to come wait');
  // A visitor that is not here is not called out: the ring road has none yet.
  const [, , ring] = made.find(([name]) => name === 'ring');
  assert.equal(ring.callOut(ROADS.ring.road.at(0)), false);

  // The packs come: out of sight, each gives way to one of its own kinds, and the visitors are there to be called.
  assert.equal(await arrive(ids.filter(id => Object.values(world.late).includes(id))), true);
  for (const [name, road, traffic] of made) {
    // Its own kind is made in what is left of the frames, a slice in each, and takes over once it is made.
    let [slices, turns] = [0, 0];
    for (let k = 0; k < 3000; k++) {
      const before = traffic.getState().filter(t => t.turn === -1).length;
      traffic.update(1 / 30, { player: far, night: 0 });
      turns += before - traffic.getState().filter(t => t.turn === -1).length;
      if (stepLatecomers()) slices++;
    }
    const travellers = traffic.getState();
    assert.equal(travellers.length, road.travellers.length);
    assert.ok(
      travellers.every(t => t.turn >= 0),
      `${name}: every traveller is of its own kind`,
    );
    assert.ok(slices >= turns * 5, `${name}: none of them made in one frame (${slices} slices for ${turns})`);
  }
  assert.deepEqual(wrong, []);
  assert.equal(latecomers(), 0);
});

test('a garage vehicle that is not here can not be chosen and is not drawn, and is put on once its pack has come', async () => {
  assert.ok(model(filesOf(late[0])[0]), 'here by now');
  assert.equal(vehicleAwaited(late[0]), false);
  assert.equal(stillToCome('offroader'), false);
  // What "still to come" is: listed in the first file as coming later, and in no pack that is here.
  const { takeModels, letGoOfModels } = await import('../src/world/models.js');
  const kept = held[carPack(late[0])];
  letGoOfModels(carPack(late[0]));
  assert.equal(vehicleAwaited(late[0]), true);
  const car = createCar();
  const shell = () => car.root.children.length + car.body.children.length;
  const [was, drawn] = [car.spec, shell()];
  assert.equal(car.customize('blue', [], late[0]), false, 'it is not put on');
  assert.equal(car.spec, was, 'the car stays the one it is');
  assert.equal(shell(), drawn, 'and nothing of the other is drawn');
  assert.equal(
    ifHere(() => car.customize('blue', [], late[0])),
    null,
  );
  // Its picture is not drawn either: the picker has a ring on its tile and the tile can't be pressed (see ui/ui.js).
  const pictures = createVehiclePictures(null, { onReady: nothing });
  assert.equal(pictures.coming(late[0]), true);
  pictures.prepare([late[0]], ['blue']);
  assert.equal(pictures.drawNext(), false);
  assert.equal(pictures.drawNext(), false);
  assert.equal(pictures.get(late[0], 'blue'), null);
  assert.deepEqual(wrong, [], 'and nothing asked for its model');
  // It comes.
  takeModels(carPack(late[0]), kept);
  assert.equal(pictures.coming(late[0]), false);
  assert.equal(car.customize('blue', [], late[0]), true);
  assert.equal(car.spec.model, filesOf(late[0])[0]);
  assert.deepEqual(wrong, []);
});

test('the vehicle a page goes on in is one request beside the rest, and without a connection it can not be had', async () => {
  const id = late.find(vehicle => filesOf(vehicle).length > 1) ?? late.at(-1);
  const pack = carPack(id);
  const { letGoOfModels } = await import('../src/world/models.js');
  const fresh = createPlacePacks('pack-*.bin');
  letGoOfModels(pack);
  assert.equal(vehicleAwaited(id), true);
  const needs = fresh.needs(filesOf(id));
  assert.deepEqual(
    needs.map(need => need.id),
    [pack],
    "one pack, the vehicle's own",
  );
  fetched.length = 0;
  online = false;
  assert.equal(await fresh.fetch(needs), false, 'it can not be had');
  assert.equal(vehicleAwaited(id), true);
  wrong.length = 0;
  online = true;
  fetched.length = 0;
  fresh.afresh();
  assert.equal(await fresh.fetch(needs), true);
  assert.deepEqual([...new Set(fetched)], [`pack-${pack}.bin`], 'and nothing else is waited for');
  assert.equal(vehicleAwaited(id), false);
  assert.equal(fresh.fetch(needs), null, 'nothing is missing then');
  const car = createCar();
  assert.equal(car.customize('navy', [], id), true);
  assert.deepEqual(wrong, []);
});

test('a friend, a car to tow and a car on the ferry are each there once its model is, made a slice in a frame and one after another', async () => {
  const { letGoOfModels, takeModels } = await import('../src/world/models.js');
  // As a page starts: none of the packs that follow the first file is here.
  const all = [...new Set(Object.values(world.late))];
  const taken = Object.fromEntries(all.map(id => [id, held[id]]));
  for (const id of all) letGoOfModels(id);
  assert.equal(latecomers(), 0);
  const scene = new THREE.Scene();
  const friends = createFriends(scene, {
    obstacles: createObstacleIndex([]),
    vehicle: DEFAULTS.vehicle,
    color: DEFAULTS.color,
    onHorn: nothing,
  });
  const jobs = createTowJobs(scene, { onToot: nothing, onDown: nothing, marks: [] });
  const ferry = createFerry(scene, { onHorn: nothing });
  assert.deepEqual(wrong, [], 'nothing asked outright for a model that is still to come');
  const waitingFor = id => filesOf(id).some(stillToCome);
  // The friends whose vehicles are here wait at the depot; the others are not there, and nothing stands in their bays.
  const there = () => friends.getState().map(friend => friend.vehicle);
  assert.ok(there().length < DEPOT.bays.length + 1 && there().every(id => !waitingFor(id)), `${there()}`);
  // So do the cars to be towed whose models are here: which of them all stand is settled at once.
  const standing = () => jobs.set.jobs.filter(standingOut).map(job => job.id);
  const to = jobs.set.jobs.filter(job => standingOut(job) || job.due).map(job => job.id);
  assert.ok(standing().includes('farm'), 'the one in the farmyard is in view of the start');
  assert.ok(
    standing().length < to.length && jobs.set.jobs.every(job => !job.size === job.due || job.status === 'away'),
  );
  const aboard = () => ferry.getState().passengers.length;
  const [fewer, drawn, waited] = [aboard(), scene.children.length, latecomers()];
  assert.ok(waited > 0);
  assert.equal(stepLatecomers(), false, 'nothing is made while nothing has come');
  assert.equal(scene.children.length, drawn);

  // The packs come, in any order: each thing is made over several frames, and no two in one.
  for (const id of all.reverse()) takeModels(id, taken[id]);
  let frames = 0;
  for (let left = latecomers(); stepLatecomers(); left = latecomers()) {
    frames++;
    assert.ok(frames < 20000);
    assert.ok(left - latecomers() <= 1, 'one at a time');
  }
  assert.equal(latecomers(), 0);
  assert.ok(frames >= waited * 5, `none of them made in one frame (${frames} frames for ${waited})`);
  assert.equal(there().length, DEPOT.bays.length + 1, 'every friend is at the depot');
  assert.equal(
    new Set(friends.getState().map(friend => friend.bay)).size,
    DEPOT.bays.length + 1,
    'each in the bay kept for it',
  );
  // The rest of the cars to be towed stand once the player can't see them come: not while it is beside one.
  assert.ok(jobs.set.jobs.every(job => job.size));
  const waits = jobs.set.jobs.find(job => job.due);
  const truck = { x: waits.x + 20, z: waits.z, y: 0, heading: 0, speed: 0 };
  stepJobs(jobs.set, 0.1, truck);
  assert.ok(waits.due && !standingOut(waits), `${waits.id} appears in front of the player`);
  stepJobs(jobs.set, 0.1, { ...truck, x: waits.x + 2000 });
  stepJobs(jobs.set, 0.1, { ...truck, x: waits.x - 2000 });
  assert.deepEqual(standing(), to);
  assert.ok(aboard() > fewer, 'and the ferry brings the rest of its cars');
  assert.deepEqual(wrong, []);

  // Made where its models are here already, a thing is there at once and nothing waits.
  let made = null;
  onceHere(
    () => model(filesOf(late[0])[0]),
    found => (made = found),
  );
  assert.ok(made);
  assert.equal(latecomers(), 0);
});
