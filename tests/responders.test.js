import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { RESPONDERS, SAVE_KEY, VEHICLES, createJournal } from '../src/core/journal.js';
import { BASE_RING, baseOf, createParkUp, stepParkUp } from '../src/core/parkup.js';
import { BASES, FIRE_STATION_BAY, FIRE_STATION_HALL } from '../src/world/bases.js';
import { buildVillage } from '../src/world/landmarks/village.js';
import { ROAD } from '../src/world/layout.js';
import { headingOf } from '../src/world/path.js';
import { createCar } from '../src/vehicles/car.js';
import { FLASHERS } from '../src/vehicles/modelled.js';
import { LANE, VALLEY, createTraffic } from '../src/vehicles/traffic.js';
import { BASE_MARKS } from '../src/ui/mapart.js';

/** The valley's traffic with none of its own emergency vehicles called out, so only the car's lamps count. */
const CALM = { ...VALLEY, firstCall: [Infinity, Infinity], betweenCalls: [Infinity, Infinity] };

/** What the lamps flash with, blue or red. */
const FLASHING = Object.values(FLASHERS).map(({ lit }) => new THREE.Color(lit).getHex());

function memoryStorage() {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}

test('the police car, the ambulance, the fire engine and the rapid-response car are in the garage, together, and can be chosen', () => {
  const first = VEHICLES.indexOf('police');
  assert.deepEqual(VEHICLES.slice(first, first + 4), ['police', 'ambulance', 'fireengine', 'rv']);
  assert.deepEqual(RESPONDERS, ['police', 'ambulance', 'fireengine', 'rv']);
  const storage = memoryStorage();
  const journal = createJournal(storage);
  journal.save({ color: 'berry' });
  for (const vehicle of RESPONDERS) {
    journal.save({ vehicle });
    assert.equal(journal.get().vehicle, vehicle);
    assert.equal(journal.get().color, 'berry', 'the paint chosen for the others is kept');
  }
  journal.save({ vehicle: 'offroader' });
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).color, 'berry');
});

test('they wear their own colours whatever the paint, and the paint comes back on the others', () => {
  const car = createCar({ mud: false, headlight: false });
  // What tints the body: the colour of each material that draws shapes carrying colours of their own.
  const tints = () => {
    const found = new Set();
    car.body.traverseVisible(
      object => object.isMesh && object.material.vertexColors && found.add(object.material.color.getHexString()),
    );
    return [...found];
  };
  for (const vehicle of RESPONDERS) {
    car.customize('berry', [], vehicle);
    assert.deepEqual(tints(), ['ffffff'], `${vehicle} keeps its livery`);
    car.customize('rainbow', [], vehicle);
    car.animate(1);
    assert.deepEqual(tints(), ['ffffff'], `${vehicle} is not painted in rainbow colours`);
  }
  car.customize('berry', [], 'offroader');
  assert.ok(tints().includes('ac6075'), 'the off-roader is berry again');
});

test('only the fire engine has a water monitor, parked pointing ahead and level, and it turns and tilts', () => {
  const car = createCar({ mud: false, headlight: false });
  for (const vehicle of VEHICLES) {
    car.customize('orange', [], vehicle);
    if (vehicle !== 'fireengine') {
      assert.equal(car.monitor, null, `${vehicle} has none`);
      continue;
    }
    const { yaw, pitch, nozzle } = car.monitor;
    for (const part of [yaw, pitch, nozzle]) assert.ok(part instanceof THREE.Object3D);
    assert.equal(pitch.parent, yaw);
    let above = yaw.parent;
    while (above && above !== car.body) above = above.parent;
    assert.equal(above, car.body, 'it is on the body');
    car.root.updateMatrixWorld(true);
    const way = () => {
      const tip = nozzle.getWorldPosition(new THREE.Vector3());
      const out = new THREE.Vector3(0, 0, -1).transformDirection(nozzle.matrixWorld);
      return { tip, out };
    };
    const parked = way();
    assert.ok(parked.out.z < -0.999, 'it points straight ahead');
    assert.ok(parked.tip.y > 3, 'up on the roof');
    // Turned to the right and raised, the barrel follows.
    yaw.rotation.y = -Math.PI / 2;
    pitch.rotation.x = 0.5;
    car.root.updateMatrixWorld(true);
    const aimed = way();
    assert.ok(aimed.out.x > 0.8, `turned to the right (${aimed.out.x.toFixed(2)})`);
    assert.ok(aimed.out.y > 0.4, `and raised (${aimed.out.y.toFixed(2)})`);
    yaw.rotation.y = 0;
    pitch.rotation.x = 0;
  }
});

/** The materials of the flashing lenses, blue or red, on what `car` is now, one for each bank, and those of the glows round them. */
function blueLamps(car) {
  const lenses = new Set();
  const halos = new Set();
  car.body.traverse(object => {
    if (object.isMesh && FLASHING.includes(object.material.emissive?.getHex())) lenses.add(object.material);
    // The glows round the head and tail lamps are points too, drawn by a shader of their own (see world/glow.js).
    if (object.isPoints && object.material.isPointsMaterial) halos.add(object.material);
  });
  return { lenses: [...lenses], halos: [...halos] };
}

test('their flashing lamps are off to start with, flash in two banks once on, and no other vehicle has any', () => {
  const car = createCar({ mud: false, headlight: false });
  for (const vehicle of RESPONDERS) {
    car.customize('orange', [], vehicle);
    assert.equal(car.blue, false);
    const { lenses: banks, halos } = blueLamps(car);
    assert.equal(banks.length, 2, `${vehicle} has two banks`);
    assert.equal(halos.length, 2, `${vehicle} has a glow for each`);
    car.setLights(1, false);
    car.setBlue(true);
    assert.equal(car.blue, true);
    const glows = [];
    for (let time = 0; time < 2; time += 0.05) {
      car.animate(time);
      glows.push(banks.map(bank => bank.emissiveIntensity));
      // The glow round a lens is there only while it is lit.
      for (const halo of halos) assert.equal(halo.visible, halo.opacity > 0.002);
    }
    assert.ok(
      glows.some(([a, b]) => a > 1 && b < 0.2),
      `${vehicle}: one bank lit while the other is out`,
    );
    assert.ok(
      glows.some(([a, b]) => b > 1 && a < 0.2),
      `${vehicle}: and the other way about`,
    );
    let night = 0;
    for (let time = 2; time < 3; time += 0.05) {
      car.animate(time);
      night = Math.max(night, ...halos.map(halo => halo.opacity));
    }
    car.setLights(0, false);
    let day = 0;
    for (let time = 3; time < 4; time += 0.05) {
      car.animate(time);
      day = Math.max(day, ...halos.map(halo => halo.opacity));
    }
    assert.ok(
      night > 0.9 && day > 0.1 && day < 0.5,
      `${vehicle}: the glows bright at night (${night}), faint by day (${day})`,
    );
    car.setBlue(false);
    for (let time = 4; time < 6; time += 0.05) car.animate(time);
    assert.ok(
      banks.every(bank => bank.emissiveIntensity === 0),
      `${vehicle}: and they go out`,
    );
    assert.ok(
      halos.every(halo => !halo.visible),
      `${vehicle}: glows and all`,
    );
    let lights = 0;
    car.root.traverse(object => object.isLight && lights++);
    assert.equal(lights, 0, `${vehicle}: and nothing of them lights the scene`);
  }
  car.customize('orange', [], 'police');
  car.setBlue(true);
  car.customize('orange', [], 'offroader');
  assert.equal(car.blue, false, 'another vehicle has none to leave on');
  car.setBlue(true);
  assert.equal(car.blue, false);
});

test('from behind, where the camera follows and closer, lamps of both banks are in sight on each of them', () => {
  const car = createCar({ mud: false, headlight: false });
  const raycaster = new THREE.Raycaster();
  for (const vehicle of RESPONDERS) {
    car.customize('orange', [], vehicle);
    car.root.updateMatrixWorld(true);
    const { lenses } = blueLamps(car);
    const meshes = [];
    car.body.traverse(object => object.isMesh && lenses.includes(object.material) && meshes.push(object));
    const scale = car.spec.camera ?? 1;
    // As the camera follows on open ground, and from 8 m behind a little over the roof; straight
    // behind and swung a little to either side.
    for (const [back, up] of [
      [14 * scale, 6 * scale ** 1.8],
      [8, 3.5 * scale],
    ]) {
      for (const swing of [-0.4, 0, 0.4]) {
        const eye = new THREE.Vector3(Math.sin(swing) * back, up, car.size.back + Math.cos(swing) * back);
        for (const bank of [0, 1]) {
          const seen = car.spec.blue.filter(([x, y, z, , , , b]) => {
            if (b !== bank) return false;
            const lens = car.body.localToWorld(new THREE.Vector3(x, y, z));
            raycaster.set(eye, lens.clone().sub(eye).normalize());
            const first = raycaster.intersectObject(car.root, true).find(hit => hit.object.isMesh);
            return first && meshes.includes(first.object);
          });
          assert.ok(
            seen.length > 0,
            `${vehicle}: a lamp of bank ${bank} in sight from ${back.toFixed(0)} m behind, turned ${swing}`,
          );
        }
      }
    }
  }
});

/**
 * Drives the player's car `metres` along the valley road at 9 m/s in its lane, its blue lamps on
 * (`blue`) or off, through the valley's traffic, which it passes through, then parks it far away
 * for `after` seconds. Records how each traveller it met was going as the car came by, how long
 * the longest of them stood still, and how many stood or were pulled over at the end.
 */
function drive(blue, metres = 1200, after = 30) {
  const traffic = createTraffic(new THREE.Scene(), CALM);
  const speed = 9;
  // Starting clear of everyone, as the car comes onto the road.
  let s = ROAD.length * 0.42;
  const seen = { met: [], longest: 0, endStill: 0, endPulledOver: 0 };
  const still = new Map();
  const last = new Map();
  const player = { x: 0, z: 0, heading: 0, speed };
  for (let gone = 0, time = 0; gone < metres; gone += speed / 30, time += 1 / 30) {
    s = ROAD.wrap(s + speed / 30);
    const p = ROAD.offset(s, LANE);
    Object.assign(player, { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz) });
    traffic.update(1 / 30, { player, blue, night: 0 });
    traffic.getState().forEach((t, i) => {
      const stood = Math.abs(t.speed) < 0.3 ? (still.get(i) ?? 0) + 1 / 30 : 0;
      still.set(i, stood);
      seen.longest = Math.max(seen.longest, stood);
      // Each time the car comes within 12 m of it, after the first second.
      const near = Math.hypot(t.x - player.x, t.z - player.z) < 12;
      if (near && time > 1 && !(time - last.get(i) < 5))
        seen.met.push({ speed: t.speed, offset: t.offset, direction: t.direction });
      if (near) last.set(i, time);
    });
  }
  Object.assign(player, { x: 1e5, z: 1e5, speed: 0 });
  for (let time = 0; time < after; time += 1 / 30) traffic.update(1 / 30, { player, blue, night: 0 });
  const end = traffic.getState();
  seen.endStill = end.filter(t => Math.abs(t.speed) < 0.3).length;
  seen.endPulledOver = end.filter(t => t.pulledOver).length;
  return seen;
}

test('with its blue lamps on, the traffic pulls over for the car, coming or going, waits, and then drives on', () => {
  const plain = drive(false);
  const lit = drive(true);
  assert.ok(plain.met.length >= 3, `the car met ${plain.met.length} on the way`);
  assert.ok(
    plain.met.every(t => t.speed > 5 && t.offset < LANE + 0.3),
    'with the lamps off they all kept going in their lanes',
  );
  assert.ok(lit.met.length >= 3, `the car met ${lit.met.length} on the way`);
  // The car goes the way of the road, so those going the other way came towards it.
  assert.deepEqual([...new Set(lit.met.map(t => t.direction))].sort(), [-1, 1], 'coming and going');
  for (const t of lit.met) {
    assert.ok(t.speed < 1, `with them on, each was stopped as the car came by (${t.speed.toFixed(1)} m/s)`);
    assert.ok(t.offset > LANE + 0.4, `pulled over onto the verge (${t.offset.toFixed(2)} m out)`);
  }
  assert.ok(lit.longest < 25, `nobody stood longer than ${lit.longest.toFixed(1)} s`);
  assert.equal(lit.endStill, 0, 'once it has gone, everyone drives on');
  assert.equal(lit.endPulledOver, 0, 'back in their lanes');
});

test('standing still with its blue lamps on, the car is not waited for for long', () => {
  const traffic = createTraffic(new THREE.Scene(), CALM);
  const s = ROAD.length * 0.3;
  const p = ROAD.offset(s, LANE);
  const player = { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz), speed: 9 };
  // It drives up to there, then stops in its lane.
  for (let time = 0; time < 1; time += 1 / 30) traffic.update(1 / 30, { player, blue: true, night: 0 });
  player.speed = 0;
  const still = new Map();
  let longest = 0;
  for (let time = 0; time < 150; time += 1 / 30) {
    traffic.update(1 / 30, { player, blue: true, night: 0 });
    traffic.getState().forEach((t, i) => {
      const was = Math.abs(t.speed) < 0.3 ? (still.get(i) ?? 0) + 1 / 30 : 0;
      still.set(i, was);
      longest = Math.max(longest, was);
    });
  }
  assert.ok(longest < 40, `nobody waited for it longer than ${longest.toFixed(1)} s`);
});

test('the bases are one line each, for a first responder, and the fire engine parks at the village fire station', () => {
  assert.ok(BASES.length >= 1);
  for (const base of BASES) {
    assert.ok(base.vehicles.length > 0);
    for (const vehicle of base.vehicles) assert.ok(RESPONDERS.includes(vehicle), vehicle);
    for (const key of ['x', 'z', 'heading']) assert.ok(Number.isFinite(base[key]), `${base.vehicles}: ${key}`);
  }
  const { door, ...station } = baseOf(BASES, 'fireengine');
  assert.deepEqual(station, { vehicles: ['fireengine'], ...FIRE_STATION_BAY, inside: FIRE_STATION_HALL });
  assert.ok(Math.hypot(door.x - station.x, door.z - station.z) < 8, 'it answers from its doors');
  // A base may have several vehicles.
  const shared = [{ vehicles: ['ambulance', 'pickup'], x: 0, z: 0, heading: 0 }];
  assert.equal(baseOf(shared, 'pickup'), shared[0]);
  assert.equal(baseOf(shared, 'police'), null);
  assert.equal(baseOf(BASES, 'offroader'), null);
  // Only bases away from the places on the map have pictures of their own.
  assert.ok(BASE_MARKS.every(mark => !mark.vehicles.includes('fireengine') && mark.shown === false));
});

/** Steps the parking `seconds` long with the car at (x, z) going at `speed`. */
function hold(park, vehicle, at, seconds, input = {}) {
  const events = [];
  for (let time = 0; time < seconds; time += 1 / 30) {
    const event = stepParkUp(park, vehicle, at, 1 / 30, input);
    if (event) events.push(event);
  }
  return events;
}

test('stopped in the ring at its base, a first responder parks up, and driving off undoes it', () => {
  // A police station's bay, as one line adds one.
  const bays = [
    { vehicles: ['police'], x: 120, z: -40, heading: 0.5 },
    { vehicles: ['ambulance'], x: -300, z: 80, heading: 2 },
  ];
  for (const vehicle of RESPONDERS) {
    const park = createParkUp([...BASES, ...bays]);
    const base = baseOf(park.bases, vehicle);
    // Driven through the ring, it does not park.
    assert.deepEqual(hold(park, vehicle, { x: base.x, z: base.z, speed: 6 }, 3), [], `${vehicle} drives through`);
    // Another vehicle stopped in the ring does not park either.
    assert.deepEqual(hold(park, 'offroader', { x: base.x, z: base.z, speed: 0 }, 3), []);
    // Some other responder's base is not its own; the ambulance and the rapid-response car share the hospital.
    const other = RESPONDERS.find(name => {
      const theirs = baseOf(park.bases, name);
      return Math.hypot(theirs.x - base.x, theirs.z - base.z) > BASE_RING;
    });
    assert.deepEqual(hold(park, other, { x: base.x, z: base.z, speed: 0 }, 3), []);
    // Rolling to a stop near the edge of the ring, it parks.
    const at = { x: base.x + BASE_RING - 0.5, z: base.z, speed: 0.4 };
    assert.deepEqual(hold(park, vehicle, at, 0.3), [], 'not straight away');
    assert.deepEqual(hold(park, vehicle, at, 1), ['parked'], `${vehicle} parks`);
    assert.equal(park.parked, base);
    assert.deepEqual(hold(park, vehicle, { ...at, speed: 0 }, 5), [], 'and stays parked');
    // A pedal down, it leaves.
    assert.deepEqual(
      hold(park, vehicle, { ...at, speed: 0 }, 0.1, { forward: true }),
      ['left'],
      'a pedal down, it goes',
    );
    assert.equal(park.parked, null);
    // Let go, it does not park again until it has been out of the ring.
    assert.deepEqual(hold(park, vehicle, { ...at, speed: 0 }, 3), [], 'not caught again');
    // At one it is driven into, it parks inside next (see firestation.test.js).
    if (base.inside) continue;
    const outside = { ...at, x: base.x + BASE_RING + 1 };
    hold(park, vehicle, outside, 0.1);
    // Parked again, it leaves as it drives out of the ring or another vehicle is chosen.
    hold(park, vehicle, at, 1);
    assert.deepEqual(hold(park, vehicle, outside, 0.1), ['left']);
    hold(park, vehicle, at, 1);
    assert.deepEqual(hold(park, 'offroader', at, 0.1), ['left']);
  }
});

test("while the fire engine is driven, the village's own is out and nothing of it is in the way; parked in its bay, the door rolls up", () => {
  const scene = new THREE.Scene();
  const obstacles = [];
  const village = buildVillage(scene, obstacles);
  const index = createObstacleIndex(obstacles);
  const { x, z } = FIRE_STATION_BAY;
  const near = () => [...index.near(x, z, 0.5)].filter(obstacle => penetration(x, z, 0.5, obstacle)).length;
  const state = () => {
    const { engine, door, answer } = village.getState();
    return { engine, door, out: answer.out };
  };
  assert.deepEqual(state(), { engine: true, door: 0, out: 0 });
  assert.ok(near() > 0, 'its engine stands in the bay');
  village.setResponder(true, false);
  assert.equal(village.getState().engine, false, 'out while the player drives one');
  assert.equal(near(), 0, 'and nothing of it is in the way');
  village.setResponder(true, true);
  for (let time = 0; time < 4; time += 1 / 30) village.update(1 / 30);
  assert.equal(village.getState().door, 1, 'the door rolls up for the player parked there');
  assert.ok(village.getState().answer.wave > 0.5, 'and a firefighter comes out waving');
  village.setResponder(false, false);
  for (let time = 0; time < 8; time += 1 / 30) village.update(1 / 30);
  assert.deepEqual(state(), { engine: true, door: 0, out: 0 }, 'back again after');
  assert.ok(near() > 0);
});
