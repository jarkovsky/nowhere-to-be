import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCarState, stepDriving } from '../src/core/driving.js';
import { handlingOf } from '../src/core/handling.js';
import { easeDown } from '../src/core/hitch.js';
import { createRandom } from '../src/core/math.js';
import {
  BETWEEN,
  BURNING,
  REACH,
  RING,
  TIMES,
  createFires,
  douse,
  guided,
  outOfSight,
  stepFires,
} from '../src/core/fires.js';
import { FIRE_MARKS } from '../src/ui/mapart.js';
import { createFireWorld } from '../src/world/fires.js';
import { FIRE_SPOTS } from '../src/world/firespots.js';
import { terrainHeight } from '../src/world/terrain.js';
import { createCar } from '../src/vehicles/car.js';
import { flatWorld, steerTowards } from './helpers.js';

const STEP = 1 / 60;

/** Ten places along a line north, a kilometre apart, each with its ring 12 m to the west of it. */
const SPOTS = Array.from({ length: 10 }, (_, k) => ({
  id: `p${k}`,
  kind: 'grass',
  x: 0,
  z: -k * 1000,
  size: 3,
  ring: { x: -12, z: -k * 1000 },
}));

/** The fire engine, heavy and slow to stop. */
const truckAt = (x, z, heading) =>
  Object.assign(createCarState({ x, z, heading }), { handling: handlingOf('fireengine') });

/**
 * Drives the fire engine for `seconds` as the game does: held still while the water is on, its
 * pedals guided and eased down to the fires' cap, the fires stepped after the driving.
 */
function run(set, truck, seconds, input, { duty = true, free = true, random = createRandom(4), each } = {}) {
  for (let t = 0; t < seconds; t += STEP) {
    if (set.held) Object.assign(truck, { vx: 0, vz: 0, speed: 0 });
    else stepDriving(truck, guided(set, input(truck, t), truck), STEP, flatWorld());
    stepFires(set, STEP, truck, { duty, free, random });
    easeDown(truck, set.cap, STEP);
    each?.(t);
  }
}

/** A set with only the place `id` burning. */
function burningOnly(id) {
  const set = createFires(SPOTS, { random: createRandom(1) });
  for (const fire of set.fires) fire.status = fire.id === id ? 'burning' : 'away';
  return set;
}

test('as many fires as BURNING burn at once, at places chosen apart', () => {
  const set = createFires(SPOTS, { random: createRandom(2) });
  assert.equal(set.fires.filter(fire => fire.status === 'burning').length, BURNING);
  assert.ok(BURNING >= 3 && BURNING <= 5);
  assert.ok(FIRE_SPOTS.length >= 15 && FIRE_SPOTS.length <= 20);
});

for (const [pace, gentle] of [
  ['medium', 4.5],
  ['fast', 7.5],
]) {
  test(`driving into a fire’s ring at ${pace} cruise, the fire engine is eased to a stop in it and held while the water puts the fire out, then let go`, () => {
    const set = burningOnly('p0');
    // From 60 m south of the ring, heading north up to it.
    const truck = truckAt(-12, 60, 0);
    const memory = {};
    const seen = [];
    let heldAt = null;
    let outAt = null;
    let goneAt = null;
    let hardest = 0;
    let last = 0;
    let movedWhileHeld = 0;
    let from = null;
    run(
      set,
      truck,
      50,
      () => ({ cruise: true, cruiseSpeed: pace === 'fast' ? 12 : 9, steer: steerTowards(truck, 0, memory) }),
      {
        each(t) {
          if (!seen.includes(set.phase)) seen.push(set.phase);
          // How hard it is braked on the way in, until it is held where it stands.
          if (!set.held) hardest = Math.max(hardest, (last - truck.speed) / STEP);
          last = truck.speed;
          if (set.events.includes('held')) [heldAt, from] = [t, { x: truck.x, z: truck.z }];
          if (set.events.includes('out')) outAt = t;
          if (set.events.includes('let go')) goneAt = t;
          if (set.held) movedWhileHeld = Math.max(movedWhileHeld, Math.hypot(truck.x - from.x, truck.z - from.z));
        },
      },
    );
    assert.ok(heldAt !== null, 'it was never held');
    assert.ok(
      Math.hypot(from.x + 12, from.z) < RING * 0.6,
      `held ${Math.hypot(from.x + 12, from.z).toFixed(1)} m from the middle`,
    );
    assert.ok(hardest < gentle, `it braked at ${hardest.toFixed(1)} m/s²`);
    assert.equal(movedWhileHeld, 0);
    assert.deepEqual(seen, ['idle', 'aiming', 'spraying', 'returning', 'idle'].slice(0, seen.length));
    // A quarter of a minute or so of water, the monitor turning to it first.
    assert.ok(
      outAt - heldAt > TIMES.aim + 10 && outAt - heldAt < TIMES.aim + 20,
      `out after ${(outAt - heldAt).toFixed(1)} s`,
    );
    assert.equal(set.fires[0].status, 'out');
    assert.ok(set.fires[0].wet > 0.8, 'left wet');
    // And the monitor swings back before it is let go.
    assert.ok(goneAt > outAt + TIMES.back, 'let go before the monitor was back');
    assert.equal(set.aim, 0);
    assert.equal(set.held, false);
    assert.equal(set.cap, Infinity);
  });
}

test('driving past a ring, or into it from the side, the fire engine isn’t slowed', () => {
  const set = burningOnly('p0');
  // North along x = 0, 12 m east of the ring, past the fire itself.
  const truck = truckAt(10, 40, 0);
  const memory = {};
  let slowest = Infinity;
  run(set, truck, 10, () => ({ cruise: true, cruiseSpeed: 9, steer: steerTowards(truck, 0, memory) }), {
    each(t) {
      if (t > 4) slowest = Math.min(slowest, truck.speed);
    },
  });
  assert.ok(slowest > 8, `slowed to ${slowest.toFixed(1)} m/s`);
  assert.equal(set.phase, 'idle');
});

test('a tap on a fire from near enough slows the fire engine to a stop where it is and puts it out; from too far, nothing', () => {
  const far = burningOnly('p0');
  assert.equal(douse(far, far.fires[0], { x: 0, z: REACH + 5 }), false, 'before it is on duty');
  stepFires(far, STEP, truckAt(0, REACH + 5, 0));
  assert.equal(douse(far, far.fires[0], { x: 0, z: REACH + 5 }), false, 'from too far');
  assert.equal(far.phase, 'idle');

  const set = burningOnly('p0');
  const truck = truckAt(20, 30, 0);
  truck.speed = 8;
  truck.vz = -8;
  stepFires(set, STEP, truck);
  assert.ok(douse(set, set.fires[0], truck));
  assert.equal(set.phase, 'stopping');
  // Another tap meanwhile does nothing.
  assert.equal(douse(set, set.fires[0], truck), false);
  let heldAt = null;
  let hardest = 0;
  const speeds = [];
  run(set, truck, 30, () => ({ forward: true }), {
    each() {
      if (set.events.includes('held')) heldAt = { x: truck.x, z: truck.z };
      // Slowed steadily, not braked hard, though the pedal is held down: over each quarter of a second.
      speeds.push(truck.speed);
      if (!set.held && speeds.length > 15) hardest = Math.max(hardest, (speeds.at(-16) - truck.speed) * 4);
    },
  });
  assert.ok(heldAt, 'never held');
  assert.ok(heldAt.z > 10, 'it stopped near where it was tapped');
  assert.ok(hardest < 4.5, `it braked at ${hardest.toFixed(1)} m/s²`);
  assert.equal(set.fires[0].status, 'out');
  assert.equal(set.phase, 'idle');
});

test('a while after one is put out another starts out of sight, never where the last was, until as many burn as before', () => {
  const set = createFires(SPOTS, { random: createRandom(5) });
  const truck = truckAt(0, 200, 0);
  // Two put out one after another.
  const lit = set.fires.filter(fire => fire.status === 'burning');
  for (const fire of lit.slice(0, 2)) {
    set.busy = fire;
    set.phase = 'spraying';
    set.time = 5;
    fire.heat = 0.001;
    stepFires(set, STEP, truck);
    assert.equal(fire.status, 'out');
    set.phase = 'idle';
    set.busy = null;
  }
  assert.ok(set.timer >= BETWEEN[0] && set.timer <= BETWEEN[1], `next in ${set.timer.toFixed(0)} s`);
  const started = [];
  let t = 0;
  for (; t < 600 && set.fires.filter(fire => fire.status === 'burning').length < BURNING; t += 1) {
    const before = new Set(set.fires.filter(fire => fire.status === 'burning'));
    stepFires(set, 1, truck);
    for (const fire of set.fires) if (fire.status === 'burning' && !before.has(fire)) started.push([t, fire]);
  }
  assert.equal(set.fires.filter(fire => fire.status === 'burning').length, BURNING);
  assert.equal(started.length, 2);
  assert.ok(started[0][0] >= BETWEEN[0] - 1, 'the first started too soon');
  assert.ok(started[1][0] - started[0][0] >= BETWEEN[0] - 1, 'the second started too soon after the first');
  for (const [, fire] of started) {
    assert.ok(outOfSight(fire.spec, truck), `${fire.id} started in sight`);
    assert.notEqual(fire.spec, lit[1].spec, 'started where the last was put out');
  }
  // No more than BURNING once they are all back.
  for (let k = 0; k < 400; k++) stepFires(set, 1, truck);
  assert.equal(set.fires.filter(fire => fire.status === 'burning').length, BURNING);
});

test('nothing burns down or starts, and nothing is held, while another vehicle is driven; changed for another vehicle while spraying, it lets go at once', () => {
  const set = burningOnly('p0');
  const truck = truckAt(-12, 0, 0);
  run(set, truck, 3, () => ({}), { duty: false });
  assert.equal(set.phase, 'idle', 'not held off duty');
  run(set, truck, 4, () => ({}));
  assert.equal(set.phase, 'spraying');
  run(set, truck, 3, () => ({}));
  const heat = set.fires[0].heat;
  assert.ok(heat < 1);
  run(set, truck, 30, () => ({}), { duty: false });
  assert.equal(set.held, false);
  assert.equal(set.busy, null);
  assert.equal(set.fires[0].heat, heat, 'it burned up again off duty');
  assert.equal(set.fires.filter(fire => fire.status === 'burning').length, 1);
});

test('put somewhere else, or carried off, while held, the fire engine lets go', () => {
  const set = burningOnly('p0');
  const truck = truckAt(-12, 0, 0);
  run(set, truck, 4, () => ({}));
  assert.equal(set.held, true);
  Object.assign(truck, { x: 400, z: 400 });
  stepFires(set, STEP, truck);
  assert.equal(set.held, false);
  assert.equal(set.phase, 'idle');
});

// --- As the game draws them -------------------------------------------------------------------

/** A stand-in for the fire engine: a body, and on its roof a monitor that turns and lifts, or none. */
function standIn(spot, heading, { monitor = true } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.position.set(spot.ring.x, terrainHeight(spot.ring.x, spot.ring.z), spot.ring.z);
  root.rotation.y = heading;
  const car = { root, body, spec: { tent: [0, 2.6, 0] }, size: { front: 4.2, back: 4.2, half: 1.2 } };
  if (monitor) {
    const yaw = new THREE.Object3D();
    yaw.position.set(0, 3, -1.5);
    const pitch = new THREE.Object3D();
    pitch.position.set(0, 0.3, 0);
    const nozzle = new THREE.Object3D();
    nozzle.position.set(0, 0, -1);
    body.add(yaw);
    yaw.add(pitch);
    pitch.add(nozzle);
    car.monitor = { yaw, pitch, nozzle };
  }
  return car;
}

/** A world of fires with only the place `id` burning, and its view. */
function worldWith(id, marks = FIRE_MARKS.map(mark => ({ ...mark }))) {
  const scene = new THREE.Scene();
  const fires = createFireWorld(scene, { marks });
  for (const fire of fires.set.fires) fire.status = 'away';
  fires.force(id);
  return { fires, scene, marks, spot: FIRE_SPOTS.find(spot => spot.id === id) };
}

test('nothing of the fires is drawn nor shown on the maps at first or off duty, and only the burning ones on duty', () => {
  const { fires, scene, marks, spot } = worldWith('desert-meadow');
  const root = scene.getObjectByName('fires');
  assert.equal(root.visible, false, 'drawn at first');
  const state = { x: spot.ring.x, z: spot.ring.z, heading: 0, speed: 5 };
  const car = standIn(spot, 0);
  fires.update(1 / 30, state, car, { duty: false, eye: state });
  assert.equal(root.visible, false);
  assert.equal(marks.filter(mark => mark.shown).length, 0);
  assert.equal(fires.colliders.length, 0);
  assert.equal(fires.cap(), Infinity);
  fires.update(1 / 30, state, car, { duty: true, eye: state });
  assert.equal(root.visible, true);
  assert.deepEqual(
    marks.filter(mark => mark.shown).map(mark => [mark.x, mark.z]),
    [[spot.x, spot.z]],
  );
  const drawn = fires.getState();
  assert.ok(drawn.flames > 5, 'no flames');
  assert.ok(drawn.puffs > 10, 'no smoke');
  // And off duty again, all of it goes.
  fires.update(1 / 30, state, car, { duty: false, eye: state });
  assert.equal(root.visible, false);
  assert.equal(marks.filter(mark => mark.shown).length, 0);
});

test('the smoke of a fire far off is drawn, and its flames only near', () => {
  const { fires, spot } = worldWith('rocktown-heath');
  const state = { x: spot.x, z: spot.z + 1500, heading: 0, speed: 0 };
  fires.update(1 / 30, state, standIn(spot, 0), { duty: true, eye: state });
  const far = fires.getState();
  assert.equal(far.flames, 0);
  assert.ok(far.puffs > 10, 'its smoke isn’t seen from far off');
});

for (const [id, monitor] of [
  ['desert-meadow', true],
  ['outer-car', true],
  ['lake-cottage', true],
  ['foothills-meadow', false],
]) {
  test(`stopped in the ring at ${id}, ${monitor ? 'the monitor turns towards it and lifts' : 'without a monitor the water leaves from over the cab'}, the water lands on the fire and puts it out, and the fire engine is let go`, () => {
    const { fires, spot } = worldWith(id);
    // Stopped in the ring facing across the way to the fire, so the monitor must turn to it.
    const toward = Math.atan2(-(spot.x - spot.ring.x), -(spot.z - spot.ring.z));
    const heading = toward + 1.1;
    const car = standIn(spot, heading, { monitor });
    const state = { x: spot.ring.x, z: spot.ring.z, heading, speed: 0 };
    const extent = spot.kind === 'building' ? Math.max(spot.wall, 4) + 2 : spot.kind === 'car' ? 3.5 : spot.size + 0.5;
    let sprayed = 0;
    let landedOn = 0;
    let yawSeen = 0;
    let pitchSeen = 0;
    let outAt = null;
    let goneAt = null;
    for (let t = 0; t < 30; t += 1 / 30) {
      fires.update(1 / 30, state, car, { duty: true, eye: state });
      const now = fires.getState();
      if (now.jet.landing && now.phase === 'spraying' && now.jet.drops > 10) {
        sprayed++;
        const [x, , z] = now.jet.landing;
        if (Math.hypot(x - spot.x, z - spot.z) < extent) landedOn++;
        // Never a jet from the ground, nor further than a fire engine's monitor sends one.
        assert.ok(now.jet.flight > 0.6 && now.jet.flight < 4, `in the air ${now.jet.flight} s`);
      }
      if (monitor && now.phase === 'spraying') {
        yawSeen = car.monitor.yaw.rotation.y;
        pitchSeen = car.monitor.pitch.rotation.x;
      }
      if (now.held) assert.equal(fires.holding(), true);
      if (outAt === null && now.fires.find(fire => fire.id === id).status === 'out') outAt = t;
      if (goneAt === null && outAt !== null && !now.held) goneAt = t;
    }
    assert.ok(sprayed > 100, 'the water was hardly on');
    assert.ok(landedOn > sprayed * 0.95, `it landed on the fire ${landedOn} times of ${sprayed}`);
    assert.ok(outAt !== null && outAt > 12 && outAt < 22, `out after ${outAt?.toFixed(1)} s`);
    assert.ok(goneAt > outAt, 'let go before it was out');
    assert.equal(fires.holding(), false);
    if (monitor) {
      // Turned the way the fire is from the fire engine (to its right), and lifted.
      assert.ok(Math.abs(yawSeen + 1.1) < 0.35, `turned to ${yawSeen.toFixed(2)}`);
      assert.ok(pitchSeen > 0.1 && pitchSeen < 1, `lifted to ${pitchSeen.toFixed(2)}`);
      assert.equal(car.monitor.yaw.rotation.y, 0, 'not back at rest');
      assert.equal(car.monitor.pitch.rotation.x, 0, 'not back at rest');
    } else {
      // Over the middle of the front of the cab.
      const nozzle = new THREE.Vector3(...fires.getState().nozzle);
      car.root.worldToLocal(nozzle);
      assert.ok(Math.abs(nozzle.x) < 0.01 && nozzle.y > 2.6 && nozzle.z < 0, 'not over the front of the cab');
    }
    // What burned is left wet, and the people watching wave.
    assert.ok(fires.getState().fires.find(fire => fire.id === id).wet > 0.85);
  });
}

test('the fire engine itself, driven into a ring on cruise from beside the fire, turns its monitor to it and lifts it, the water leaving the mouth of the barrel the way it points and landing on the fire, and the monitor is back at rest before it is let go', () => {
  const { fires, spot } = worldWith('desert-meadow');
  const car = createCar({ mud: false, headlight: false });
  car.customize('red', [], 'fireengine');
  // From 45 m west of the ring, heading east into it, so the fire is off to its right.
  const heading = -Math.PI / 2;
  const truck = truckAt(spot.ring.x - 45, spot.ring.z, heading);
  const memory = {};
  const mouth = new THREE.Vector3();
  const barrel = new THREE.Vector3();
  let sprayed = 0;
  let aimed = 0;
  let landedOn = 0;
  let heldAt = null;
  let turned = 0;
  let outAt = null;
  let goneAt = null;
  let rested = null;
  for (let t = 0; t < 50; t += STEP) {
    const input = fires.guide({ cruise: true, cruiseSpeed: 9, steer: steerTowards(truck, heading, memory) }, truck);
    if (fires.holding()) Object.assign(truck, { vx: 0, vz: 0, speed: 0 });
    else stepDriving(truck, input, STEP, flatWorld());
    car.root.position.set(truck.x, terrainHeight(truck.x, truck.z), truck.z);
    car.root.rotation.y = truck.heading;
    car.root.updateMatrixWorld(true);
    fires.update(STEP, truck, car, { duty: true, eye: truck });
    easeDown(truck, fires.cap(), STEP);
    const now = fires.getState();
    if (now.held && !heldAt) heldAt = { x: truck.x, z: truck.z };
    if (now.phase === 'spraying' && now.jet.drops > 10) {
      sprayed++;
      turned = car.monitor.yaw.rotation.y;
      car.monitor.nozzle.getWorldPosition(mouth);
      barrel.set(0, 0, -1).transformDirection(car.monitor.nozzle.matrixWorld);
      const [x, , z] = now.jet.landing;
      // Seen from above, the barrel points straight at where the water comes down.
      const way = Math.atan2(x - mouth.x, z - mouth.z) - Math.atan2(barrel.x, barrel.z);
      const off = Math.abs(Math.atan2(Math.sin(way), Math.cos(way)));
      const leaves = Math.hypot(...now.nozzle.map((v, k) => v - mouth.getComponent(k)));
      if (off < 0.03 && barrel.y > 0.15 && leaves < 0.02) aimed++;
      if (Math.hypot(x - spot.x, z - spot.z) < spot.size + 0.5) landedOn++;
    }
    if (outAt === null && now.fires.find(fire => fire.id === spot.id).status === 'out') outAt = t;
    if (goneAt === null && outAt !== null && !now.held) {
      goneAt = t;
      rested = { yaw: car.monitor.yaw.rotation.y, pitch: car.monitor.pitch.rotation.x };
    }
  }
  assert.ok(sprayed > 300, `the water was on for only ${(sprayed * STEP).toFixed(1)} s`);
  assert.ok(aimed === sprayed, `the barrel pointed along the water ${aimed} times of ${sprayed}`);
  assert.ok(landedOn > sprayed * 0.95, `it landed on the fire ${landedOn} times of ${sprayed}`);
  // It stopped in the ring, the fire on its right, and turned the monitor that way.
  assert.ok(heldAt && Math.hypot(heldAt.x - spot.ring.x, heldAt.z - spot.ring.z) < RING * 0.6, 'not held in the ring');
  assert.ok(turned < -1.3 && turned > -1.85, `turned to ${turned.toFixed(2)}`);
  assert.ok(outAt !== null && goneAt > outAt, 'never let go');
  assert.deepEqual(rested, { yaw: 0, pitch: 0 }, 'let go before the monitor was back at rest');
});

test('a tap on a fire near enough to the fire engine puts it out; a tap beside it, or from too far, does nothing', () => {
  const { fires, spot } = worldWith('desert-meadow');
  const ground = terrainHeight(spot.x, spot.z);
  const near = { x: spot.ring.x, z: spot.ring.z + 6, heading: 0, speed: 0 };
  const car = standIn(spot, 0);
  fires.update(1 / 30, near, car, { duty: true, eye: near });
  // The camera behind and above the fire engine.
  const eye = new THREE.Vector3(near.x, ground + 8, near.z + 12);
  const ray = (x, y, z) => new THREE.Ray(eye.clone(), new THREE.Vector3(x, y, z).sub(eye).normalize());
  assert.equal(fires.tap(ray(spot.x + 30, ground, spot.z), near), false, 'a tap well beside it');
  const far = { ...near, z: spot.z + REACH + 20 };
  assert.equal(fires.tap(ray(spot.x, ground + 0.5, spot.z), far), false, 'a tap from too far');
  assert.equal(fires.getState().phase, 'idle');
  assert.equal(fires.tap(ray(spot.x, ground + 0.5, spot.z), near), true, 'a tap on it');
  assert.equal(fires.getState().phase, 'stopping');
  for (let t = 0; t < 25; t += 1 / 30) fires.update(1 / 30, near, car, { duty: true, eye: near });
  assert.equal(fires.getState().fires.find(fire => fire.id === spot.id).status, 'out');
  assert.equal(fires.holding(), false);
});

test('a burning car and the people watching it are solid near the player; flames, smoke and a burning patch of grass are not', () => {
  const car = worldWith('outer-car');
  const near = { x: car.spot.ring.x, z: car.spot.ring.z, heading: 0, speed: 0 };
  car.fires.update(1 / 30, near, standIn(car.spot, 0), { duty: true, eye: near });
  assert.ok(car.fires.colliders.length >= 3, 'the car isn’t solid');
  const grass = worldWith('desert-meadow');
  const by = { x: grass.spot.x, z: grass.spot.z, heading: 0, speed: 0 };
  grass.fires.update(1 / 30, by, standIn(grass.spot, 0), { duty: true, eye: by });
  assert.equal(grass.fires.colliders.length, 0);
});
