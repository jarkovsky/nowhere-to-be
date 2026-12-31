// A far land whose pack doesn't come: the car waits for it short of the border and goes on by itself
// once it is there, whatever the land (see landwait.js).
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { penetration } from '../src/core/collision.js';
import { easeDown } from '../src/core/hitch.js';
import { VEHICLES } from '../src/core/journal.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { AT_ONCE } from '../src/world/arrivals.js';
import { createFarLands } from '../src/world/farbuild.js';
import { FAR_LANDS } from '../src/world/farlands.js';
import { createLandPacks } from '../src/world/landpacks.js';
import { CLOSED, SHORT } from '../src/world/landwait.js';
import { headingOf } from '../src/world/path.js';
import { drivingHeight, isDriveable } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

const STEP = 1 / 60;
const model = createCar();
console.warn = () => {};
// Nobody waits here for a fetch to be given up, but where it is asked for.
mock.timers.enable({ apis: ['setTimeout'] });

/** The game as far as it matters here: a car on the road to `land`, `before` metres short of its border, and the lands with the packs `load` gives. */
function onTheWay(
  land,
  load,
  { before = 330, name = 'offroader', speed = 0, taken = () => {}, address = '*', built = () => {}, newer } = {},
) {
  const game = { time: 0, solid: 0, tries: [], hardest: 0, failed: 0 };
  const packs = createLandPacks(address, {
    now: () => game.time * 1000,
    // Another land may be near enough to be sent for as well: only this one's is any business of the test's.
    load: at => (at.startsWith(land.id) ? (game.tries.push(game.time), load()) : new Promise(() => {})),
    taken,
    left: () => {},
  });
  const scene = new THREE.Scene();
  const obstacles = [];
  const lands = createFarLands(scene, {
    packs,
    newer,
    failed: () => game.failed++,
    built(root, added) {
      game.solid += added.length;
      obstacles.push(...added);
      built(root);
    },
    left(_root, added) {
      game.solid -= added.length;
      for (const one of added) obstacles.splice(obstacles.indexOf(one), 1);
    },
  });
  model.customize('orange', [], name);
  const { road } = land;
  const at = road.at(Math.max(2, land.border - before));
  const heading = headingOf(at.dx, at.dz);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide({ x: at.x, z: at.z, heading }), name, wheels, { ...model.size });
  const car = ride.state;
  const world = createDrivingWorld(car, {
    // Few enough to be gone through one by one.
    obstacles: { near: () => (obstacles.length < 100 ? obstacles : []) },
  });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  Object.assign(car, { speed, vx: -Math.sin(heading) * speed, vz: -Math.cos(heading) * speed });
  const steering = {};
  /** How far the car is from the border along the road, in metres: less than 0 past it. */
  const short = () => {
    const { s, sample } = road.nearest(car.x, car.z);
    return land.border - s - (car.x - sample.x) * sample.dx - (car.z - sample.z) * sample.dz;
  };
  /** Drives on for `seconds`, or until `done()`, keeping to the road. */
  async function drive(seconds, input, done = () => false) {
    for (let k = 0; k < seconds * 60 && !done(); k++) {
      const ahead = road.at(land.border - short() + 8);
      const steer = steerTowards(car, Math.atan2(car.x - ahead.x, car.z - ahead.z), steering);
      lands.near(car.x, car.z, AT_ONCE);
      if (lands.waiting(car.x, car.z)) lands.step(car.x, car.z, 4);
      const was = car.speed;
      game.input = lands.wait.guide({ steer, ...input }, car);
      stepRide(ride, game.input, STEP, world, { holds: lands.wait.holds });
      easeDown(car, lands.wait.cap(), STEP);
      // The last of it, at less than a walk, is nothing anyone feels.
      if (was > 0.5) game.hardest = Math.max(game.hardest, (was - car.speed) / STEP);
      game.time += STEP;
      if (k % 10 === 0) await new Promise(setImmediate);
    }
  }
  const nothingOfIt = () => {
    assert.equal(lands.getState()[land.id], 'asleep');
    assert.equal(scene.children.length, 0, 'nothing of it is drawn');
    assert.equal(game.solid, 0, 'nothing of it is solid');
  };
  return Object.assign(game, { car, lands, scene, obstacles, short, drive, nothingOfIt });
}

const never = () => new Promise(() => {});

for (const land of FAR_LANDS) {
  test(`the way to the ${land.id} has room for a car to wait, with no way round`, () => {
    assert.ok(SHORT > AT_ONCE + 20, 'a land that comes while the car waits is not built in one go');
    for (let before = SHORT + 6; before > 0; before -= 2) {
      const s = land.border - before;
      assert.ok(s > 0 && land.road.at(s), `${before} m of road`);
      for (const side of [-1, 1]) {
        const { x, z } = land.road.offset(s, side * (land.neck.width + 1));
        assert.ok(!isDriveable(x, z), `open ${before} m short of the border`);
      }
    }
  });

  test(`a car waits for the ${land.id} until its pack can be had, and then goes on`, async t => {
    let failing = 4;
    const game = onTheWay(land, async () => {
      if (failing-- > 0) throw new Error('offline');
      return {};
    });
    const { car, lands, short, drive, nothingOfIt } = game;
    await drive(60, { cruise: true, cruiseSpeed: 10.4 }, lands.wait.holding);
    assert.ok(lands.wait.holding() && lands.wait.showing());
    const stood = short();
    assert.ok(stood > SHORT && stood < SHORT + 3, `it stands ${stood.toFixed(1)} m short`);
    assert.ok(game.hardest < 2.5, `slowed at ${game.hardest.toFixed(1)} m/s²`);
    nothingOfIt();
    const waited = game.time;
    await drive(90, { cruise: true, cruiseSpeed: 10.4 }, () => lands.getState()[land.id] === 'awake');
    assert.ok(Math.abs(short() - stood) < 0.5, 'it stood still meanwhile');
    assert.equal(game.tries.length, 5);
    await drive(1, { cruise: true, cruiseSpeed: 10.4 });
    assert.ok(car.speed > 1 && !lands.wait.showing(), 'it goes on by itself');
    await drive(60, { cruise: true, cruiseSpeed: 10.4 }, () => short() < -20);
    assert.ok(short() < -20);
    assert.ok(game.solid > 0);
    t.diagnostic(
      `stood ${stood.toFixed(1)} m short from ${waited.toFixed(0)} s, slowed at ${game.hardest.toFixed(1)} m/s²`,
    );
  });

  test(`a car never gets to the ${land.id} while its pack doesn't come, and can turn back`, async () => {
    for (const input of [{ forward: true }, { cruise: true, cruiseSpeed: 5.2 }]) {
      const { car, lands, short, drive, nothingOfIt } = onTheWay(land, never, { speed: 15 });
      await drive(120, input);
      assert.ok(short() > SHORT - 0.5, `${short().toFixed(1)} m short`);
      assert.ok(lands.wait.holding() && Math.abs(car.speed) < 0.1);
      nothingOfIt();
      await drive(4, { backward: true, cruise: input.cruise });
      assert.ok(short() > SHORT + 5, 'it can back away');
      assert.ok(!lands.wait.holding() && !lands.wait.showing());
      // Whatever takes it on, it is held at the same place.
      const from = land.road.at(land.border - SHORT - 1);
      assert.ok(lands.wait.holds(from, land.road.at(land.border - SHORT + 1)));
      assert.ok(!lands.wait.holds(land.road.at(land.border - SHORT + 1), from));
    }
  });
}

test('every vehicle is eased down with its pedal held, and none is stopped as by a wall', async t => {
  const [land] = FAR_LANDS;
  let hardest = 0;
  for (const name of VEHICLES) {
    const game = onTheWay(land, never, { name, speed: 12 });
    await game.drive(120, { forward: true }, game.lands.wait.holding);
    assert.ok(game.lands.wait.holding(), `${name} is held`);
    assert.ok(game.short() > SHORT && game.short() < SHORT + 3, `${name} stands ${game.short().toFixed(1)} m short`);
    assert.ok(game.hardest < 6, `${name} is slowed at ${game.hardest.toFixed(1)} m/s²`);
    hardest = Math.max(hardest, game.hardest);
  }
  t.diagnostic(`slowed at ${hardest.toFixed(1)} m/s² at the most`);
});

test('nothing of the kind happens when the pack comes in time', async () => {
  const [land] = FAR_LANDS;
  const game = onTheWay(land, async () => ({}), { speed: 12 });
  await game.lands.fetch(game.car.x, game.car.z);
  // Not even while the land is still being built, as on a slow device.
  const input = { cruise: true, cruiseSpeed: 10.4 };
  assert.equal(game.lands.wait.guide(input, game.car), input);
  await game.drive(60, input, () => {
    assert.ok(!game.lands.wait.showing() && game.lands.wait.cap() === Infinity);
    return game.short() < -20;
  });
  assert.ok(game.short() < -20);
});

test('a pack that never answers is given up and sent for again', async () => {
  const signals = [];
  let time = 0;
  const packs = createLandPacks('*', {
    now: () => time,
    load: (_id, { signal }) => (signals.push(signal), signals.length < 3 ? never() : {}),
    taken: () => {},
    left: () => {},
  });
  const land = { id: 'somewhere' };
  for (; time < 200000 && !packs.ready(land); time += 1000) {
    packs.want(land);
    for (let k = 0; k < 4; k++) await new Promise(setImmediate);
    mock.timers.tick(1000);
    for (let k = 0; k < 4; k++) await new Promise(setImmediate);
  }
  assert.ok(packs.ready(land));
  assert.deepEqual(
    signals.map(signal => signal.aborted),
    [true, true, false],
    'the one given up is stopped',
  );
});

test('a pack that hangs is sent for again at once when somebody waits for it or the connection is back, and one that comes slowly is let come', async () => {
  const [land] = FAR_LANDS;
  const tries = [];
  let time = 0;
  let load = never;
  const packs = createLandPacks('*', {
    now: () => time,
    load: (_id, hand) => (tries.push(time), load(hand)),
    taken: () => {},
    left: () => {},
  });
  const lands = createFarLands(new THREE.Scene(), { packs });
  const pass = async ms => {
    for (const end = time + ms; time < end; time += 500) {
      mock.timers.tick(500);
      await new Promise(setImmediate);
    }
  };
  const first = packs.send(land);
  await pass(5000);
  // A jump on the map finds it hanging, and whoever waited for it before goes on waiting.
  load = async () => ({});
  const jump = lands.fetch(land.x, land.z);
  await pass(500);
  assert.deepEqual(await Promise.all([jump, first]), [true, true]);
  assert.deepEqual(tries, [0, 5000]);

  // The same when the connection is back, however lately it was sent for.
  packs.letGo(land);
  load = never;
  const second = packs.send(land);
  await pass(1000);
  load = async () => ({});
  lands.online();
  await pass(500);
  assert.equal(await second, true);
  assert.equal(tries.length, 4);

  // One of which a little comes now and then takes as long as it takes, and a jump doesn't begin it again.
  packs.letGo(land);
  let done;
  let hand;
  load = one => ((hand = one), new Promise(resolve => (done = resolve)));
  const slow = packs.send(land);
  await new Promise(setImmediate);
  for (let k = 0; k < 30; k++) {
    await pass(2000);
    hand.heard();
  }
  lands.fetch(land.x, land.z);
  await pass(500);
  assert.equal(tries.length, 5);
  done({});
  assert.equal(await slow, true);
});

/** Drives up to a land that is given up, on cruise and with the pedal down, and sees what is met there. */
async function comesToBoards(game, land) {
  const { car, lands, scene, short, drive } = game;
  await drive(40, { cruise: true, cruiseSpeed: 10.4 });
  assert.ok(!lands.wait.holding() && !lands.wait.showing(), 'nothing is waited for');
  assert.equal(lands.getState()[land.id], 'asleep');
  assert.ok(
    scene.children.some(child => child.name === `closed ${land.id}`),
    'the road is seen to be closed',
  );
  await drive(20, { forward: true });
  assert.ok(short() > CLOSED && short() < CLOSED + 8, `it came to ${short().toFixed(1)} m short`);
  await drive(3, { backward: true });
  assert.ok(car.speed < -0.5, 'and can turn back');
}

for (const land of FAR_LANDS) {
  test(`the road to the ${land.id} is closed from fence to fence when the land is given up`, async () => {
    const game = onTheWay(land, async () => ({}), {
      built: root => {
        if (!root.name.startsWith('closed')) throw new Error('a model is missing');
      },
    });
    await comesToBoards(game, land);
    assert.equal(game.failed, 2);
    assert.equal(game.tries.length, 1);
    // Not a gap in it, nor beside it.
    const reach = land.neck.width;
    for (let side = -reach; side <= reach; side += 0.25) {
      const { x, z } = land.road.offset(land.border - CLOSED, side);
      assert.ok(
        game.obstacles.some(one => penetration(x, z, 0.8, one)),
        `open ${side} m from the middle`,
      );
    }
    // Far off it is forgotten, and there is another go at it.
    const { lands, scene } = game;
    const camera = new THREE.PerspectiveCamera();
    lands.near(0, 0);
    lands.update(STEP, camera, null);
    assert.equal(game.solid, 0);
    assert.equal(scene.children.length, 0);
    assert.notEqual(await lands.fetch(land.x, land.z), false, 'the car may be taken there again');
  });
}

test('a pack that is refused is not sent for again and again, nor held for', async () => {
  const [land] = FAR_LANDS;
  const refused = onTheWay(land, async () => ({}), {
    taken: () => {
      throw new Error('Not the ground of the swamp');
    },
  });
  await comesToBoards(refused, land);
  assert.equal(refused.tries.length, 1);
  assert.equal(await refused.lands.fetch(land.x, land.z), false, 'nor is the car taken there');
  // One made for another version of the game, when no newer one is to be had.
  const asked = [];
  const other = onTheWay(land, async () => ({ stamp: 'new' }), {
    address: '*?old',
    newer: async why => (asked.push(why), false),
    taken: () => assert.fail('a pack made for another page was taken'),
  });
  await comesToBoards(other, land);
  assert.deepEqual([other.tries.length, asked], [1, [`${land.id} old new`]]);
});

test('the car waits where a newer game is loaded for it, and its road is closed if that fails', async () => {
  const [land] = FAR_LANDS;
  const game = onTheWay(land, async () => ({ stamp: 'new' }), { address: '*?old', newer: async () => true });
  const { car, lands, short, drive, nothingOfIt } = game;
  await drive(
    20,
    { cruise: true, cruiseSpeed: 10.4 },
    () => (assert.ok(!lands.wait.renewable()), short() < SHORT + 20),
  );
  await drive(30, { cruise: true, cruiseSpeed: 10.4 }, lands.wait.holding);
  assert.ok(lands.wait.renewable() && lands.wait.showing());
  assert.equal(lands.refused(car.x, car.z), `${land.id} old new`);
  nothingOfIt();
  lands.giveUp();
  await drive(10, { cruise: true, cruiseSpeed: 10.4 });
  assert.ok(!lands.wait.holding() && game.solid > 0);
  assert.ok(short() > CLOSED);
});
