import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  EASE_REACH,
  KINDS,
  LOAD_SPEED,
  MACHINE,
  MAX_PILES,
  RING,
  SEEN,
  SETTLE_SPEED,
  TAP_REACH,
  UNIT,
  arrange,
  capacity,
  createCargo,
  departs,
  guided,
  loose,
  progress,
  requestUnload,
  spotFor,
  stepCargo,
  tapSource,
  timing,
} from '../src/core/cargo.js';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { bound, createTrailerSet } from '../src/core/hitch.js';
import { easeDown } from '../src/core/hitch.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { nearestWay } from '../src/world/arrival.js';
import { STOCK, createCargoWorld } from '../src/world/cargo.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { CARGO_SITES, DEPOT, SPAWN, TRAILERS } from '../src/world/layout.js';
import { headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, onDeck, waterDepth } from '../src/world/terrain.js';
import { excavator } from '../src/world/landmarks/roadworks.js';
import { SCALE } from '../src/world/loader.js';
import { createModel } from '../src/world/trailers.js';
import { createLoadSpot } from '../src/vehicles/loads.js';
import { steerTowards } from './helpers.js';

const STEP = 1 / 60;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// --- How a load lies ----------------------------------------------------------------------------

test('a load lies inside the room it has, its pieces never in one another, the bottom layer filled first', () => {
  const areas = [
    { width: 1.8, length: 1.85, height: 1 },
    { width: 2.3, length: 6.3, height: 2.3 },
    { width: 1.84, length: 4.4, height: 1.6 },
    { width: 1.9, length: 2.9, height: 1.3 },
  ];
  for (const area of areas) {
    for (const [kind, { size, single }] of Object.entries(KINDS)) {
      const slots = arrange(kind, area);
      const [sx, sy, sz] = size;
      if (single) {
        assert.ok(slots.length <= 1, `${kind}: one at most`);
        continue;
      }
      for (const slot of slots) {
        assert.ok(Math.abs(slot.x) + sx / 2 <= area.width / 2 + 0.06, `${kind} sticks out of the side`);
        assert.ok(Math.abs(slot.z) + sz / 2 <= area.length / 2 + 0.06, `${kind} sticks out of the end`);
        assert.ok(slot.y >= 0 && slot.y + sy <= area.height + sy, `${kind} is piled too high`);
      }
      for (let i = 0; i < slots.length; i++) {
        for (let j = i + 1; j < slots.length; j++) {
          const [a, b] = [slots[i], slots[j]];
          const apart =
            Math.abs(a.x - b.x) > sx * 0.9 ||
            Math.abs(a.z - b.z) > sz * 0.9 ||
            Math.abs(a.y - b.y) > sy * 0.8 ||
            KINDS[kind].pyramid;
          assert.ok(apart, `${kind}: pieces ${i} and ${j} are in one another`);
        }
      }
      const heights = slots.map(slot => slot.y);
      assert.deepEqual(
        heights,
        [...heights].sort((a, b) => a - b),
        `${kind}: a piece above before the layer below is full`,
      );
    }
  }
});

/** The kinds of trailer, each standing in one bay or more. */
const MODELS = [...new Set(TRAILERS.map(({ id, model = id }) => model))];

test('a loose load is heaped inside its sides, a little higher with each shovelful, and needs sides to be carried at all', () => {
  const tipper = createModel('tipper').spec.deck;
  for (const kind of Object.keys(KINDS).filter(loose)) {
    assert.equal(capacity(kind, { width: 2.3, length: 6.3, height: 2.3 }), 0, `${kind}: none on a deck with no sides`);
    const slots = arrange(kind, tipper);
    const volume = tipper.width * tipper.length * tipper.sides;
    assert.ok(slots.length * UNIT >= volume * 0.95, `${kind}: the tipper takes ${slots.length} shovelfuls`);
    for (const [i, slot] of slots.entries()) {
      assert.ok(Math.abs(slot.x) < tipper.width / 2 && Math.abs(slot.z) < tipper.length / 2, `${kind}: ${i} outside`);
      if (i > 0) assert.ok(slot.y >= slots[i - 1].y, `${kind}: ${i} lower than the one before`);
    }
    assert.ok(slots.at(-1).y < tipper.sides + 0.3, `${kind}: heaped too high`);
  }
});

test('the pickup carries logs and the flatbed the digger, the six-wheeled and mountain trucks start empty, and every bed and deck has room for some of each load but the digger', () => {
  const car = createCar();
  for (const name of ['pickup', 'flatbed']) {
    car.customize('orange', [], name);
    assert.ok(car.spec.bed, `${name} has a bed`);
    assert.equal(car.load.kind, car.spec.bed.load, `${name} carries its own load`);
    assert.equal(car.load.count, capacity(car.spec.bed.load, car.spec.bed), `${name}'s bed is full`);
  }
  assert.equal(
    capacity('logs', createCar().spec.bed ?? { width: 0, length: 0, height: 0 }),
    0,
    'the off-roader has no bed',
  );
  car.customize('orange', [], 'pickup');
  assert.equal(car.load.count, 7);
  assert.equal(capacity('digger', car.spec.bed), 0, 'no digger in a pickup');
  car.customize('orange', [], 'flatbed');
  assert.equal(car.load.count, 1);
  for (const name of ['sixwheeler', 'mountaintruck']) {
    car.customize('orange', [], name);
    assert.ok(car.spec.bed?.sides > 0, `${name} has a bed with sides`);
    assert.equal(car.load.kind, null, `${name} starts empty`);
  }
  const decks = [
    ...['pickup', 'flatbed', 'sixwheeler', 'mountaintruck'].map(
      name => (car.customize('orange', [], name), [name, car.spec.bed]),
    ),
    ...MODELS.map(model => [model, createModel(model).spec.deck]).filter(([, deck]) => deck),
  ];
  assert.ok(decks.length >= 8, 'four beds and four decks');
  for (const [name, deck] of decks) {
    for (const kind of Object.keys(KINDS)) {
      if (kind === 'digger' || (loose(kind) && !deck.sides)) continue;
      assert.ok(capacity(kind, deck) >= 4, `${name}, ${kind}: room for a few`);
    }
  }
  // Loose loads go in the beds of the pickup and the two trucks and in every trailer with sides: all
  // but the firewood trailer's stakes.
  const sided = decks.filter(([, deck]) => deck.sides).map(([name]) => name);
  assert.deepEqual(sided.sort(), ['flat', 'hay', 'mountaintruck', 'pickup', 'sixwheeler', 'tipper']);
  for (const model of MODELS) {
    const { deck } = createModel(model).spec;
    if (deck) assert.equal(capacity('digger', deck), 0, `${model} cannot take the digger`);
  }
});

test('the hay wagon and the firewood trailer start full, the farm trailer empty, and each is for its place only while it carries its own load', () => {
  const set = createTrailerSet(TRAILERS);
  const hay = set.entities.find(entity => entity.kind === 'hay');
  const logs = set.entities.find(entity => entity.kind === 'logs');
  const flat = set.entities.find(entity => entity.kind === 'flat');
  assert.ok(flat, 'a farm trailer stands about');
  assert.equal(bound(flat), false, 'the farm trailer is for nowhere');
  for (const entity of [hay, logs]) {
    entity.load = { kind: entity.spec.cargo, count: 10 };
    assert.equal(bound(entity), true, `${entity.kind} full`);
    entity.load = null;
    assert.equal(bound(entity), false, `${entity.kind} empty`);
    entity.load = { kind: 'apples', count: 10 };
    assert.equal(bound(entity), false, `${entity.kind} with apples`);
  }
  for (const kind of ['boat', 'caravan']) {
    assert.equal(bound(set.entities.find(entity => entity.kind === kind)), true, `${kind} needs no load`);
  }
  // The trailers in the other bays go anywhere: the sawmill's firewood trailer full of logs, the rest empty.
  for (const entity of set.entities.filter(other => other.spec.model)) {
    assert.equal(bound(entity), false, `${entity.id} is for nowhere`);
    const full = entity.spec.id === 'logs-sawmill';
    assert.equal(entity.load?.kind ?? null, full ? 'logs' : null, `${entity.id} carries ${entity.load?.kind}`);
  }
});

test('there are plenty more trailers about than the five there were: farm trailers, tipping trailers, and another for firewood', () => {
  assert.ok(TRAILERS.length >= 12, `${TRAILERS.length} bays`);
  const count = model => TRAILERS.filter(({ id, model: kind = id }) => kind === model).length;
  assert.ok(count('flat') >= 3, 'farm trailers');
  assert.ok(count('tipper') >= 4, 'tipping trailers');
  assert.equal(new Set(TRAILERS.map(({ id }) => id)).size, TRAILERS.length, 'each bay its own name');
});

// --- The state machine on its own ---------------------------------------------------------------

const AREA = { width: 1.8, length: 1.85, height: 1 };
const site = { id: 'test', kind: 'hay', stop: { x: 0, z: 0 }, stock: { x: 3, z: 0, heading: 0 } };
const far = { id: 'far', kind: 'stone', stop: { x: 500, z: 0 }, stock: { x: 503, z: 0, heading: 0 } };

/** A carrier, as on the car at `car`, carrying `load` or nothing. */
function carrier(load = null, area = AREA) {
  return { id: 'bed', load, area, place: null };
}
const placeOn = (car, ...carriers) => {
  for (const one of carriers) one.place = { x: car.x, z: car.z, heading: car.heading, half: 1 };
};

/** Steps the loads with the car going along -Z at its speed, eased down as they ask, for `seconds` or `until`. */
function run(cargo, car, carriers, { seconds = 20, clear = () => true, until = () => false, drive = true } = {}) {
  const events = [];
  for (let t = 0; t < seconds && !until(cargo, car); t += STEP) {
    if (drive) car.z -= car.speed * STEP;
    placeOn(car, ...carriers);
    stepCargo(cargo, STEP, car, carriers, { clear });
    easeDown(car, cargo.cap, STEP);
    // Held while a load moves: the brakes stop it.
    if (guided(cargo, { forward: true }).brake) car.speed = Math.max(0, car.speed - 8 * STEP);
    events.push(...cargo.events.map(event => event.type));
  }
  return events;
}

test('asked to put the load down, the car is eased down to a crawl, held, and the load ends up in a pile beside it', () => {
  const cargo = createCargo([]);
  const bed = carrier({ kind: 'logs', count: 7 });
  const car = { x: 0, z: 100, heading: 0, speed: 8 };
  placeOn(car, bed);
  assert.equal(requestUnload(cargo, [bed]), true);
  const events = run(cargo, car, [bed], { until: c => c.transfer });
  assert.ok(car.speed <= SETTLE_SPEED + 0.06, `down to a crawl, not ${car.speed.toFixed(2)}`);
  assert.ok(events.includes('unloaded'));
  assert.deepEqual(guided(cargo, { forward: true, cruise: true }), {
    forward: false,
    backward: false,
    cruise: false,
    brake: true,
  });
  run(cargo, car, [bed], { until: c => !c.transfer, drive: false });
  assert.equal(bed.load, null);
  assert.equal(cargo.piles.length, 1);
  const [pile] = cargo.piles;
  assert.equal(pile.count, 7);
  assert.equal(pile.kind, 'logs');
  // On the right of the car, clear of its side.
  const right = (pile.x - car.x) * Math.cos(car.heading) - (pile.z - car.z) * Math.sin(car.heading);
  assert.ok(right > 1 + AREA.width / 2, `${right.toFixed(2)} m to the right`);
  assert.deepEqual(guided(cargo, { forward: true }), { forward: true });
});

test("a load put down from the trailer, well behind the car, isn't taken straight back on as the car backs up, only once it has driven off", () => {
  const cargo = createCargo([]);
  const deck = carrier({ kind: 'stone', count: 6 }, { width: 1.9, length: 2.9, height: 1.3 });
  const car = { x: 0, z: 0, heading: 0, speed: 0 };
  /** The trailer's deck, five metres behind the car's middle. */
  const behind = () => {
    deck.place = { x: car.x, z: car.z + 5.2, heading: 0, half: 1.05 };
  };
  const step = seconds => {
    const events = [];
    for (let t = 0; t < seconds; t += STEP) {
      behind();
      stepCargo(cargo, STEP, car, [deck]);
      events.push(...cargo.events.map(event => event.type));
    }
    return events;
  };
  behind();
  assert.equal(requestUnload(cargo, [deck]), true);
  step(4);
  assert.equal(deck.load, null);
  assert.equal(cargo.piles.length, 1);
  // Backing up three metres, and stopping.
  car.z += 3;
  assert.equal(step(3).includes('loaded'), false, 'not taken back on');
  // Off, and back to where it was put down.
  car.z = -30;
  step(0.5);
  car.z = 0;
  assert.ok(step(4).includes('loaded'), 'taken up again');
  assert.equal(deck.load.count, 6);
});

test('a tap on one load on the car puts that one down, whichever comes first', () => {
  const cargo = createCargo([]);
  const bed = carrier({ kind: 'logs', count: 7 });
  const deck = { id: 'hay', load: { kind: 'hay', count: 20 }, area: { width: 1.84, length: 4.4, height: 1.6 } };
  const car = { x: 0, z: 0, heading: 0, speed: 0 };
  placeOn(car, bed, deck);
  assert.equal(requestUnload(cargo, [bed, deck], deck), true);
  run(cargo, car, [bed, deck], { seconds: 5, drive: false });
  assert.equal(deck.load, null, 'the hay is put down');
  assert.deepEqual(bed.load, { kind: 'logs', count: 7 }, 'the logs stay on');
  assert.equal(cargo.piles[0].kind, 'hay');
  assert.equal(requestUnload(cargo, [bed], deck), false, 'nothing to put down from a carrier the car does not have');
});

test('at a heap with a machine the load goes on a bucketful at a time, the car held until the last has landed', () => {
  const heap = { ...site, id: 'heap', kind: 'gravel', machine: { x: 5, z: 0, heading: 0 } };
  const cargo = createCargo([heap]);
  const bed = carrier(null, { width: 1.8, length: 1.85, height: 1, sides: 0.37 });
  const deck = { id: 'tipper', load: null, area: createModel('tipper').spec.deck, place: null };
  const car = { x: 0, z: 0, heading: 0, speed: 0 };
  placeOn(car, bed, deck);
  stepCargo(cargo, STEP, car, [bed, deck]);
  const { transfer } = cargo;
  assert.ok(transfer && transfer.machine === cargo.sites[0], 'the machine loads it');
  const count = capacity('gravel', bed.area);
  assert.equal(transfer.count, count);
  assert.ok(transfer.scoops >= 2 && transfer.per * UNIT <= MACHINE.bucket + UNIT, `${transfer.scoops} bucketfuls`);
  // Each bucketful leaves together, a cycle after the last, and nothing before the machine has reached into the heap.
  assert.ok(departs(transfer, 0) >= MACHINE.reach);
  assert.ok(departs(transfer, transfer.per) - departs(transfer, 0) >= MACHINE.cycle - 1e-9);
  assert.equal(progress(transfer, MACHINE.reach).started, 0);
  assert.equal(progress(transfer, transfer.duration).landed, count);
  // The tipper's load, much bigger, takes few more bucketfuls than the bed's.
  const big = timing('gravel', capacity('gravel', deck.area), { machine: true });
  assert.ok(big.scoops <= 5 && big.duration < 20, `${big.scoops} bucketfuls in ${big.duration.toFixed(1)} s`);
  // Held until it is in, then the tipper is filled next.
  const events = run(cargo, car, [bed, deck], { seconds: transfer.duration - 0.1, drive: false });
  assert.equal(events.includes('settled'), false);
  assert.ok(guided(cargo, { forward: true }).brake);
  run(cargo, car, [bed, deck], { seconds: 0.3, drive: false });
  assert.deepEqual(bed.load, { kind: 'gravel', count });
  assert.ok(cargo.transfer?.carrier === deck && cargo.transfer.machine, 'the tipper next, by the machine');
});

test('with no room on the right the pile goes on the left, further off where it must, and with room nowhere the load stays on', () => {
  const bed = carrier({ kind: 'hay', count: 8 });
  bed.place = { x: 0, z: 0, heading: 0, half: 1 };
  const leftOnly = spotFor(bed, x => x < 0);
  assert.ok(leftOnly && leftOnly.x < 0, 'on the left');
  const further = spotFor(bed, x => x > 3);
  assert.ok(further && further.x > 3, 'further off on the right');
  assert.equal(
    spotFor(bed, () => false),
    null,
  );
  const cargo = createCargo([]);
  const car = { x: 0, z: 0, heading: 0, speed: 0 };
  requestUnload(cargo, [bed]);
  const events = run(cargo, car, [bed], { seconds: 1, clear: () => false });
  assert.ok(events.includes('blocked'));
  assert.equal(bed.load.count, 8);
  assert.equal(cargo.piles.length, 0);
});

test('on cruise towards a stack it has room for, the car is eased into the ring and loaded, and not again until it has driven out', () => {
  const cargo = createCargo([site, far]);
  const bed = carrier();
  const car = { x: 0, z: SEEN - 2, heading: 0, speed: 6 };
  let cued = false;
  const events = run(cargo, car, [bed], {
    seconds: 30,
    until: c => {
      cued ||= Boolean(c.cue);
      return c.transfer;
    },
  });
  assert.ok(cued, 'the ring showed');
  assert.ok(events.includes('loaded'), `loaded: ${events.join()}`);
  assert.ok(Math.abs(car.z) < RING, `in the ring, ${car.z.toFixed(2)} m off`);
  assert.ok(car.speed < LOAD_SPEED);
  assert.deepEqual(bed.load, { kind: 'hay', count: capacity('hay', AREA) });
  run(cargo, car, [bed], { until: c => !c.transfer, drive: false });
  // Put down again where it stands, it isn't taken straight back on.
  requestUnload(cargo, [bed]);
  run(cargo, car, [bed], { seconds: 6, drive: false });
  assert.equal(bed.load, null);
  assert.equal(cargo.piles.length, 1);
  const again = run(cargo, car, [bed], { seconds: 3, drive: false });
  assert.equal(again.includes('loaded'), false, 'not straight back on');
  // Away and back: the pile is taken up again, all of it, and is gone.
  car.z = 30;
  run(cargo, car, [bed], { seconds: 0.5, drive: false });
  const pile = cargo.piles[0];
  car.z = pile.stop.z;
  car.x = pile.stop.x;
  car.speed = 0;
  const back = run(cargo, car, [bed], { seconds: 6, drive: false });
  assert.ok(back.includes('loaded'), 'taken up again');
  assert.equal(cargo.piles.length, 0);
  assert.equal(bed.load.count, capacity('hay', AREA));
});

test('nothing is offered to a car with no room: a full bed passes a stack by, and a bed too small for the digger its pile', () => {
  const cargo = createCargo([site]);
  const full = carrier({ kind: 'logs', count: 7 });
  const car = { x: 0, z: 25, heading: 0, speed: 6 };
  const events = run(cargo, car, [full], { seconds: 8 });
  assert.equal(events.includes('loaded'), false);
  assert.ok(car.speed > 5, 'never eased down');
  const digger = {
    type: 'pile',
    id: 'd',
    kind: 'digger',
    count: 1,
    x: 0,
    z: -40,
    stop: { x: 0, z: -40 },
    area: {},
    blocked: false,
  };
  cargo.piles.push(digger);
  const pickup = carrier();
  const by = { x: 0, z: -20, heading: 0, speed: 6 };
  run(cargo, by, [pickup], { seconds: 8 });
  assert.equal(pickup.load, null, 'no digger in a pickup');
});

test('with an empty bed and an empty trailer, the car at a stack fills one after the other', () => {
  const cargo = createCargo([site]);
  const bed = carrier();
  const deck = { id: 'flat', load: null, area: { width: 1.9, length: 2.9, height: 1.3 }, place: null };
  const car = { x: 0, z: 0, heading: 0, speed: 0 };
  const events = run(cargo, car, [bed, deck], { seconds: 12, drive: false });
  assert.equal(events.filter(type => type === 'loaded').length, 2, events.join());
  assert.equal(bed.load.kind, 'hay');
  assert.equal(deck.load.kind, 'hay');
});

test('a tap on a pile within reach takes it up; one from far off, or on a kind there is no room for, does nothing', () => {
  const cargo = createCargo([]);
  const pile = {
    type: 'pile',
    id: 'p',
    kind: 'stone',
    count: 5,
    x: 2,
    z: 0,
    stop: { x: 0, z: 0 },
    area: AREA,
    blocked: true,
  };
  cargo.piles.push(pile);
  const bed = carrier();
  assert.equal(tapSource(cargo, pile, { x: 0, z: TAP_REACH + 5, heading: 0, speed: 0 }, [bed]), false, 'too far');
  assert.equal(
    tapSource(cargo, pile, { x: 0, z: 0, heading: 0, speed: 0 }, [carrier({ kind: 'hay', count: 2 })]),
    false,
  );
  const car = { x: 0, z: 4, heading: 0, speed: 0 };
  assert.equal(tapSource(cargo, pile, car, [bed]), true);
  const events = run(cargo, car, [bed], { seconds: 4, drive: false });
  assert.ok(events.includes('loaded'));
  assert.deepEqual(bed.load, { kind: 'stone', count: 5 });
  assert.equal(cargo.piles.length, 0);
});

test('past the most piles the map keeps, the oldest one far off goes, and never the digger', () => {
  const cargo = createCargo([]);
  const car = { x: 0, z: 0, heading: 0, speed: 0 };
  const digger = {
    type: 'pile',
    id: 'dig',
    kind: 'digger',
    count: 1,
    x: 300,
    z: 0,
    stop: { x: 300, z: 0 },
    area: {},
    blocked: false,
  };
  cargo.piles.push(digger);
  for (let i = 0; i < MAX_PILES + 3; i++) {
    const bed = carrier({ kind: 'sacks', count: 3 });
    requestUnload(cargo, [bed]);
    car.x = i * 10;
    run(cargo, car, [bed], { seconds: 4, drive: false });
    assert.ok(cargo.piles.length <= MAX_PILES);
  }
  assert.ok(cargo.piles.includes(digger), 'the digger stays');
  assert.ok(
    cargo.piles.some(pile => pile.x === (MAX_PILES + 2) * 10 + 2.35 || pile.x > (MAX_PILES - 2) * 10),
    'the newest stay',
  );
});

test("the rings keep inside what the car can see: eased from nine metres, never stopped dead, none beyond a ring's sight", () => {
  const cargo = createCargo([site]);
  const bed = carrier();
  stepCargo(cargo, STEP, { x: 0, z: SEEN + 1, heading: 0, speed: 6 }, [bed]);
  assert.equal(cargo.cue, null);
  stepCargo(cargo, STEP, { x: 0, z: EASE_REACH + RING + 1, heading: 0, speed: 6 }, [bed]);
  assert.ok(cargo.cue);
  assert.equal(cargo.cap, Infinity);
  stepCargo(cargo, STEP, { x: 0, z: RING + 0.5, heading: 0, speed: 6 }, [bed]);
  assert.ok(cargo.cap >= 1.5 && cargo.cap < 6);
  // Going away from it, it doesn't hold the car back.
  stepCargo(cargo, STEP, { x: 0, z: RING + 3, heading: Math.PI, speed: 6 }, [bed]);
  assert.equal(cargo.cap, Infinity);
});

// --- In the world -------------------------------------------------------------------------------

const scene = new THREE.Scene();
const obstacles = [...buildScenery(scene).obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

/** How far the edge of a circle at (x, z) is from the nearest solid thing that stays put, up to 12 m. */
function nearest(x, z, radius) {
  let gap = Infinity;
  for (const obstacle of solid.near(x, z, radius + 12)) {
    if (obstacle.climb !== undefined) continue;
    for (let g = 0; g <= 12; g += 0.25) {
      if (penetration(x, z, radius + g, obstacle)) {
        gap = Math.min(gap, g);
        break;
      }
    }
  }
  return gap;
}

const slope = (x, z) =>
  Math.hypot(
    (drivingHeight(x + 1, z) - drivingHeight(x - 1, z)) / 2,
    (drivingHeight(x, z + 1) - drivingHeight(x, z - 1)) / 2,
  );

/** The circles a stack of `kind` at `stock` stands in. */
function stackCircles({ kind, stock }) {
  const area = STOCK[kind];
  const radius = Math.min(area.width, area.length) / 2;
  const reach = Math.max(0, area.length / 2 - radius);
  const back = { x: Math.sin(stock.heading), z: Math.cos(stock.heading) };
  return [-1, 0, 1].map(k => ({ x: stock.x + back.x * k * reach, z: stock.z + back.z * k * reach, radius }));
}

test('there are loads of each kind to be had about the map, at farms, the logging camps, sawmills, quarries, the mine and the orchards', () => {
  assert.ok(CARGO_SITES.length >= 12, `${CARGO_SITES.length} places`);
  for (const kind of Object.keys(KINDS)) {
    if (kind === 'digger') continue;
    assert.ok(
      CARGO_SITES.some(entry => entry.kind === kind),
      `somewhere to have ${kind}`,
    );
  }
  assert.equal(new Set(CARGO_SITES.map(entry => entry.id)).size, CARGO_SITES.length, 'each its own name');
});

test('each stack stands on level, dry ground, clear of everything, with a ring beside it a car can stand in near a way', () => {
  const faults = [];
  for (const entry of CARGO_SITES) {
    const { id, stop } = entry;
    for (const { x, z, radius } of stackCircles(entry)) {
      if (waterDepth(x, z) > 0.05 || onDeck(x, z)) faults.push(`${id}: the stack is in water`);
      if (slope(x, z) > 0.2) faults.push(`${id}: the stack is on a slope of ${slope(x, z).toFixed(2)}`);
      if (nearest(x, z, radius) < 0.05) faults.push(`${id}: the stack is in something solid`);
      if (distance({ x, z }, stop) - radius < 1.4) faults.push(`${id}: the stack is in the ring`);
      if (nearestWay(x, z).distance - radius < 2.4) faults.push(`${id}: the stack is on a way`);
    }
    if (nearest(stop.x, stop.z, 1.4) < 0.05) faults.push(`${id}: the ring is in something solid`);
    if (waterDepth(stop.x, stop.z) > 0.05) faults.push(`${id}: the ring is in water`);
    if (slope(stop.x, stop.z) > 0.2)
      faults.push(`${id}: the ring is on a slope of ${slope(stop.x, stop.z).toFixed(2)}`);
    if (nearestWay(stop.x, stop.z).distance > 12) faults.push(`${id}: the ring is far from a way`);
    for (const other of CARGO_SITES) {
      if (other !== entry && distance(other.stop, stop) < 2 * RING + 2)
        faults.push(`${id}: its ring is in ${other.id}'s`);
    }
    for (const trailer of TRAILERS) {
      for (const spot of [trailer.bay, ...(trailer.delivery?.slots ?? []), ...(trailer.delivery?.stops ?? [])]) {
        if (distance(spot, stop) < 9) faults.push(`${id}: in the way of the ${trailer.id} trailer`);
      }
    }
  }
  assert.deepEqual(faults, []);
});

test('by each heap an excavator stands between the ring and the heap, on level ground clear of everything, within reach of both', () => {
  const heaps = CARGO_SITES.filter(entry => loose(entry.kind));
  for (const kind of Object.keys(KINDS).filter(loose))
    assert.ok(
      heaps.some(entry => entry.kind === kind),
      kind,
    );
  const faults = [];
  // The boom and the stick reach this far from the boom's hinge, a little ahead of the machine's middle.
  const reach = (4.6 + 3) * SCALE;
  for (const { id, kind, stop, stock, machine } of heaps) {
    if (!machine) {
      faults.push(`${id}: no machine`);
      continue;
    }
    if (nearest(machine.x, machine.z, 1.9) < 0.05) faults.push(`${id}: the machine is in something solid`);
    if (slope(machine.x, machine.z) > 0.2) faults.push(`${id}: the machine is on a slope`);
    if (waterDepth(machine.x, machine.z) > 0.05) faults.push(`${id}: the machine is in water`);
    if (nearestWay(machine.x, machine.z).distance - 1.9 < 2.4) faults.push(`${id}: the machine is on a way`);
    const toStop = distance(machine, stop);
    if (toStop - 1.9 < 2.2) faults.push(`${id}: the machine is in the ring`);
    // A bed or a trailer's deck, a couple of metres either side of the ring, within reach.
    if (Math.hypot(toStop, 5.2) > reach + SCALE + 1) faults.push(`${id}: a trailer at the ring is out of reach`);
    const toHeap = distance(machine, stock);
    if (toHeap - Math.min(STOCK[kind].width, STOCK[kind].length) / 2 < 1.9)
      faults.push(`${id}: the machine is in its heap`);
    if (toHeap > reach) faults.push(`${id}: the heap is out of reach`);
    const facing = Math.atan2(-(stock.x - machine.x), -(stock.z - machine.z));
    if (Math.abs(Math.atan2(Math.sin(facing - machine.heading), Math.cos(facing - machine.heading))) > 0.2)
      faults.push(`${id}: the machine doesn't face its heap`);
  }
  assert.deepEqual(faults, []);
});

test('loading from a heap, the excavator swings over the car and tips its bucket above it, then comes back to rest', () => {
  const heap = CARGO_SITES.find(entry => entry.id === 'farm-earth');
  const scene = new THREE.Scene();
  const loads = createCargoWorld(scene, { sites: [heap] });
  const area = { width: 1.8, length: 1.85, height: 1, sides: 0.37 };
  const car = { x: heap.stop.x, z: heap.stop.z, heading: 0, speed: 0 };
  const spot = createLoadSpot(scene, area, [car.x, drivingHeight(car.x, car.z) + 1.3, car.z + 1.6]);
  const bed = { id: 'bed', load: null, area, spot, place: { x: car.x, z: car.z + 1.6, heading: 0, half: 1 } };
  const [rest] = loads.getState().machines;
  loads.update(STEP, car, [bed], {});
  const { duration } = loads.transfer;
  let widest = 0;
  let quickest = 0;
  let last = rest;
  let tipped = -Infinity;
  for (let t = 0; t < duration + 4; t += STEP) {
    loads.update(STEP, car, [bed], {});
    const [now] = loads.getState().machines;
    const turned = now.swing - last.swing;
    quickest = Math.max(quickest, Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) / STEP);
    last = now;
    widest = Math.max(widest, Math.abs(Math.atan2(Math.sin(now.swing - rest.swing), Math.cos(now.swing - rest.swing))));
    if (loads.transfer) tipped = Math.max(tipped, now.lean);
  }
  assert.ok(widest > 1, `it swung ${widest.toFixed(2)} rad round to the car`);
  assert.ok(quickest < 3.6, `calmly: ${quickest.toFixed(1)} rad/s at the most`);
  assert.equal(bed.load.kind, 'earth');
  const [after] = loads.getState().machines;
  assert.ok(Math.abs(after.swing - rest.swing) < 0.05 && Math.abs(after.boom - rest.boom) < 0.05, 'back at rest');
  assert.ok(Math.abs(tipped - excavator().leans.tip) < 0.05, 'its bucket turned out over the car');
});

test('the farm trailer stands near the depot, not far from where the car starts', () => {
  const flat = TRAILERS.find(entry => entry.id === 'flat');
  assert.ok(flat, 'there is a farm trailer');
  assert.ok(distance(flat.bay, DEPOT) < 40, 'beside the depot');
  assert.ok(distance(flat.bay, SPAWN) < 80, 'a short drive from the start');
});

/** The pickup, its bed empty, driving in the world on cruise with the stacks to bump into. */
function createPickupDrive(at) {
  const car = createCar();
  car.customize('orange', [], 'pickup');
  const wheels = car.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(at), 'pickup', wheels, { ...car.size });
  const state = ride.state;
  const loads = createCargoWorld(new THREE.Scene());
  const world = createDrivingWorld(state, { obstacles: solid, cropAt: landmarks.cropAt });
  world.dynamic = loads.colliders;
  state.y = drivingHeight(state.x, state.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  const bed = loads.bedFor('pickup', car.spec.bed);
  bed.load = null;
  bed.spot = car.load;
  const held = {};
  return {
    state,
    bed,
    loads,
    step(aim) {
      const desired = Math.atan2(-(aim.x - state.x), -(aim.z - state.z));
      const back = { x: Math.sin(state.heading), z: Math.cos(state.heading) };
      bed.place = {
        x: state.x + back.x * car.spec.bed.at[2],
        z: state.z + back.z * car.spec.bed.at[2],
        heading: state.heading,
        half: car.size.half,
      };
      const input = loads.guide({ cruise: true, steer: steerTowards(state, desired, held) });
      stepRide(ride, input, STEP, world);
      const events = loads.update(STEP, state, [bed], {});
      easeDown(state, loads.cap, STEP);
      return events;
    },
  };
}

test('from the way beside it, the pickup steered at the ring of each stack on cruise is eased in and loaded', () => {
  const faults = [];
  for (const entry of CARGO_SITES) {
    const { path, s } = nearestWay(entry.stop.x, entry.stop.z);
    const back = 45;
    const direction = s >= back || path.closed ? 1 : -1;
    const start = path.at(s - direction * back);
    const drive = createPickupDrive({
      x: start.x,
      z: start.z,
      heading: headingOf(start.dx * direction, start.dz * direction),
    });
    let loaded = false;
    for (let t = 0; t < 60 && !loaded; t += STEP) {
      const near = path.nearest(drive.state.x, drive.state.z);
      const close = distance(drive.state, entry.stop) < 16;
      const aim = close ? entry.stop : path.at(near.s + direction * 7);
      loaded = drive.step(aim).some(event => event.type === 'loaded');
    }
    if (!loaded) {
      faults.push(
        `${entry.id}: not loaded, ${distance(drive.state, entry.stop).toFixed(1)} m off at ${drive.state.x.toFixed(0)}, ${drive.state.z.toFixed(0)}`,
      );
    } else if (drive.bed.load?.kind !== entry.kind) faults.push(`${entry.id}: loaded with ${drive.bed.load?.kind}`);
  }
  assert.deepEqual(faults, []);
});
