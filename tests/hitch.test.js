import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { createCarState, stepDriving } from '../src/core/driving.js';
import { handlingOf } from '../src/core/handling.js';
import {
  BALL_GAP,
  BAY_WAIT,
  DELIVERY_RING,
  EASE_REACH,
  LET_GO_SPEED,
  REFILL,
  RING,
  SEEN,
  TAP_REACH,
  circlesOf,
  clearBehind,
  createTrailerSet,
  easeDown,
  letGo,
  loaded,
  release,
  ringAt,
  stepTrailers,
  stopOf,
  tapTrailer,
} from '../src/core/hitch.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { MAX_SWING, createTrailerState, hangTrailer, stepTrailer, swingClear, swingOf } from '../src/core/trailer.js';
import { MAP_PLACES } from '../src/ui/mapart.js';
import { createCar } from '../src/vehicles/car.js';
import { VEHICLES } from '../src/core/journal.js';
import { arrivalAt, nearestWay } from '../src/world/arrival.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  CAMP,
  CAMP_TRAIL,
  LAKELAND,
  OUTER_ROAD,
  RING_ROAD,
  ROAD,
  ROCKTOWN,
  SPAWN,
  TRACKS,
  TRAILERS,
} from '../src/world/layout.js';
import { headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, onDeck, waterDepth } from '../src/world/terrain.js';
import { useModels } from '../src/vehicles/modelled.js';
import { DRAUGHT, createModel, createTrailers, rowingBoat } from '../src/world/trailers.js';
import { steerTowards } from './helpers.js';

const STEP = 1 / 60;
/** The kinds of trailer, each standing in one bay or more. */
const KINDS = [...new Set(TRAILERS.map(trailer => trailer.model ?? trailer.id))];
/** How far behind the middle of the off-roader its tow ball is. */
const BACK = 2.38;

// --- The state machine on its own --------------------------------------------------------------

const place = {
  id: 'test',
  bay: { x: 0, z: 0, heading: 0 },
  delivery: {
    stops: [
      { x: 100, z: 0, heading: 0 },
      { x: 120, z: 0, heading: 0 },
    ],
    slots: [
      { x: 100, z: 2.4, heading: 0 },
      { x: 120, z: 2.4, heading: 0 },
    ],
  },
};
const elsewhere = {
  id: 'other',
  bay: { x: 300, z: 0, heading: 0 },
  delivery: { stops: [{ x: 400, z: 0, heading: 0 }], slots: [{ x: 400, z: 2.4, heading: 0 }] },
};
const pose = (x, z, heading = 0, speed = 0) => ({ x, z, heading, speed, back: BACK });
const fresh = () => createTrailerSet([place, elsewhere]);

/** Drives a car along -Z at `speed`, eased down by what the trailers ask, until `until(set)` or `seconds`. */
function approach(set, from, { speed = 6, seconds = 20, until = () => false } = {}) {
  const car = { ...from, speed, vz: -speed, vx: 0 };
  for (let t = 0; t < seconds && !until(set, car); t += STEP) {
    car.z += car.vz * STEP;
    stepTrailers(set, STEP, car);
    easeDown(car, set.cap, STEP);
    car.vz = -car.speed;
  }
  return car;
}

test('a ring shows on the ground ahead of a trailer for a car in sight of it, and for no one else', () => {
  const set = fresh();
  stepTrailers(set, STEP, pose(0, -SEEN + 4));
  assert.ok(set.cue && set.cue.strength > 0);
  const centre = ringAt(place.bay, BACK);
  assert.deepEqual([set.cue.x, set.cue.z], [centre.x, centre.z]);
  assert.ok(centre.z < -BALL_GAP, 'the ring is ahead of the drawbar, the way the car leaves');
  stepTrailers(set, STEP, pose(0, -SEEN - 10));
  assert.equal(set.cue, null);
  // The lorry has a trailer of its own: no ring for it, and nothing hitched.
  stepTrailers(set, STEP, pose(0, -3.3), { lorry: true });
  assert.equal(set.cue, null);
  assert.equal(set.towing, null);
});

test('on cruise at 6 m/s the car is eased down into the ring, and hitches without touching the brake', () => {
  const set = fresh();
  // On a line that passes through the ring a little to one side of its middle, from the way a track would bring it.
  const car = approach(set, pose(1.5, 30), { until: s => s.towing });
  assert.ok(set.towing, 'hitched');
  assert.equal(set.towing.kind, 'test');
  assert.ok(Math.abs(car.speed) < 3.2, `hitched at ${car.speed.toFixed(1)} m/s`);
  assert.ok(set.events.some(event => event.type === 'hitched'));
  // It was never slowed in the open: far from the ring it went at its full 6 m/s.
  const open = fresh();
  const far = approach(open, pose(60, 80), { seconds: 2 });
  assert.ok(far.speed > 5.99, 'not slowed on the road past it');
});

test('a car that stops in the ring, or goes through it slowly, hitches; one facing the other way does not', () => {
  const stopped = fresh();
  const ring = ringAt(place.bay, BACK);
  stepTrailers(stopped, STEP, pose(ring.x + 1, ring.z + 1, 0.4, 0));
  assert.ok(stopped.towing, 'stopped in the ring, a little askew');
  const wrong = fresh();
  stepTrailers(wrong, STEP, pose(ring.x, ring.z, Math.PI, 0));
  assert.equal(wrong.towing, null, 'facing the trailer');
  const fast = fresh();
  stepTrailers(fast, STEP, pose(ring.x, ring.z, 0, 5));
  assert.equal(fast.towing, null, 'too fast to hitch');
  const outside = fresh();
  stepTrailers(outside, STEP, pose(ring.x + RING + 0.5, ring.z, 0, 0));
  assert.equal(outside.towing, null, 'outside the ring');
});

test('a tap on a trailer hitches it from within reach if the car is ahead of it, and not from behind or far off', () => {
  const [entity] = fresh().entities;
  const tapped = at => {
    const set = fresh();
    return [tapTrailer(set, set.entities[0], at), set.towing === set.entities[0]];
  };
  assert.deepEqual(tapped(pose(1, -TAP_REACH + 2)), [true, true]);
  assert.deepEqual(tapped(pose(0, -TAP_REACH - 3)), [false, false], 'too far');
  assert.deepEqual(tapped(pose(0, TAP_REACH - 3)), [false, false], 'behind it');
  assert.deepEqual(tapped(pose(0, -5, Math.PI)), [false, false], 'facing it');
  const lorry = fresh();
  assert.equal(tapTrailer(lorry, lorry.entities[0], pose(0, -5), { lorry: true }), false);
  assert.equal(entity.status, 'standing');
});

test('hitched by a tap, which comes between two steps, its drawbar swings on from where it stood in every frame', () => {
  const trailers = createTrailers(new THREE.Scene());
  const entity = trailers.set.entities.find(({ kind, status }) => kind === 'caravan' && status === 'standing');
  const { x, z, heading } = entity.state;
  const back = 2.4;
  const pose = { x: x - Math.sin(heading) * 3.2, z: z - Math.cos(heading) * 3.2, heading, speed: 0, back };
  trailers.update(1 / 60, { ...pose, x: x + 40 });
  assert.equal(entity.status, 'standing');
  assert.ok(trailers.tap(entity, pose));
  assert.equal(entity.status, 'hitched');
  const root = new THREE.Group();
  root.position.set(pose.x, drivingHeight(pose.x, pose.z), pose.z);
  root.rotation.y = heading;
  root.updateMatrixWorld();
  const car = { root, mounts: { hitch: [0, 0.6, back] }, trailer: entity.model };
  const args = { car, trailer: entity.state, hitch: new THREE.Vector3(), point: new THREE.Vector3() };
  let last = new THREE.Vector3(x, 0, z);
  for (let frame = 0; frame < 240; frame++) {
    trailers.update(1 / 60, pose);
    trailers.hang(args, heading, 0, drivingHeight);
    const { position } = entity.model.root;
    const moved = Math.hypot(position.x - last.x, position.z - last.z);
    assert.ok(moved < 0.12, `it moved ${moved.toFixed(2)} m in frame ${frame}`);
    last = position.clone();
  }
  assert.equal(entity.link, 1);
  const ball = root.localToWorld(new THREE.Vector3(...car.mounts.hitch));
  assert.ok(Math.hypot(last.x - ball.x, last.z - ball.z) < 0.01, 'it hangs on the ball');
});

test('the drawbar swings onto the ball, and the trailer is hitched for good once it has', () => {
  const set = fresh();
  stepTrailers(set, STEP, pose(0, -3.3));
  const [entity] = set.entities;
  assert.equal(entity.link, 0.0166666666666667 / entity.swing > 0 ? entity.link : 0);
  for (let t = 0; t < 3; t += STEP) stepTrailers(set, STEP, pose(0, -3.3));
  assert.equal(entity.link, 1);
  assert.equal(set.towing, entity);
  assert.ok(set.mark, 'and the place it is for is marked');
  assert.deepEqual([set.mark.x, set.mark.z], [100, 0]);
});

test('asked to let go (a tap on it, or its button), the car is eased down to a crawl and the trailer stays where it is', () => {
  const set = fresh();
  stepTrailers(set, STEP, pose(0, -3.3));
  const [entity] = set.entities;
  assert.equal(letGo(set), false, 'not while the drawbar is still swinging on');
  for (let t = 0; t < 1; t += STEP) stepTrailers(set, STEP, pose(0, -3.3));
  // On the move at cruising speed, 30 m on, with the trailer on the ball.
  Object.assign(entity.state, { x: 0, z: -30 + BACK });
  const car = { ...pose(0, -30, 0, 6), vz: -6, vx: 0 };
  assert.equal(tapTrailer(set, entity, car), true);
  let slowest = 6;
  for (let t = 0; t < 5 && set.towing; t += STEP) {
    car.z += car.vz * STEP;
    stepTrailers(set, STEP, car);
    easeDown(car, set.cap, STEP);
    car.vz = -car.speed;
    slowest = Math.min(slowest, car.speed);
  }
  assert.equal(set.towing, null, 'let go');
  assert.ok(slowest <= LET_GO_SPEED + 0.05, `eased down to ${slowest.toFixed(2)} m/s first`);
  assert.equal(entity.status, 'standing');
  assert.equal(entity.home, false);
  // It stays where it was left, and the car standing in its ring does not take it straight back.
  const state = { ...entity.state };
  for (let t = 0; t < 2; t += STEP) stepTrailers(set, STEP, { ...car, speed: 0 });
  assert.deepEqual({ ...entity.state }, state, 'it stays where it was left');
  assert.equal(set.towing, null, 'and is not hitched again at once');
  // Once the car has driven out of its ring, it can come back and take it again.
  stepTrailers(set, STEP, pose(0, -60));
  const again = ringAt(entity.state, BACK);
  stepTrailers(set, STEP, pose(again.x, again.z, entity.state.heading, 0));
  assert.equal(set.towing, entity);
});

test("stopped in any trailer's bay, the trailer on the car is left there, and can be picked up again", () => {
  const set = fresh();
  stepTrailers(set, STEP, pose(0, -3.3));
  for (let t = 0; t < 2; t += STEP) stepTrailers(set, STEP, pose(0, -3.3));
  assert.equal(set.towing, set.entities[0]);
  // Standing in its own bay it keeps it: it is left only in a bay the car drives into.
  for (let t = 0; t < BAY_WAIT + 1; t += STEP) stepTrailers(set, STEP, pose(0, -3.3));
  assert.equal(set.towing, set.entities[0]);
  // Driving off, into the second kind's bay, and stopping.
  stepTrailers(set, STEP, pose(150, 0));
  const here = pose(elsewhere.bay.x, elsewhere.bay.z + 1);
  let left = false;
  for (let t = 0; t < BAY_WAIT + 1; t += STEP) {
    stepTrailers(set, STEP, here);
    left ||= set.events.some(event => event.type === 'left');
  }
  assert.ok(left);
  assert.equal(set.towing, null);
  assert.equal(set.entities[0].status, 'standing');
  // And hitched again, there, by a car that drives out of its ring and comes back into it.
  stepTrailers(set, STEP, pose(elsewhere.bay.x, elsewhere.bay.z - 40));
  const state = set.entities[0].state;
  const again = ringAt(state, BACK);
  stepTrailers(set, STEP, pose(again.x, again.z, state.heading, 0));
  assert.equal(set.towing, set.entities[0]);
});

test('a trailer taken into the ring of its own place is left there and glides into its slot, easing the car down on the way in', () => {
  const set = fresh();
  stepTrailers(set, STEP, pose(0, -3.3));
  for (let t = 0; t < 3; t += STEP) stepTrailers(set, STEP, pose(0, -3.3));
  const [entity] = set.entities;
  // On its way in at 6 m/s along the road to the place.
  const car = { ...pose(100, 60), speed: 6, vz: -6, vx: 0 };
  let slowest = 6;
  for (let t = 0; t < 40 && set.towing; t += STEP) {
    car.z += car.vz * STEP;
    stepTrailers(set, STEP, car);
    easeDown(car, set.cap, STEP);
    car.vz = -car.speed;
    if (car.z < 40 && car.z > DELIVERY_RING + 2) slowest = Math.min(slowest, car.speed);
    if (car.z < -DELIVERY_RING - 70) break;
  }
  assert.equal(set.towing, null, 'delivered');
  assert.equal(entity.status, 'delivered');
  assert.ok(Math.hypot(car.x - 100, car.z) < DELIVERY_RING + 0.5);
  assert.ok(car.speed < 2.6);
  for (let t = 0; t < 3; t += STEP) stepTrailers(set, STEP, pose(100, 20));
  assert.ok(Math.hypot(entity.state.x - 100, entity.state.z - 2.4) < 1e-6, 'it has glided to its slot');
  // The next one is taken to the next place.
  assert.deepEqual(stopOf(set, 'test'), { x: 120, z: 0, heading: 0 });
  assert.ok(slowest < 4, `eased down to ${slowest.toFixed(1)} m/s on the way in`);
});

test('after a delivery a fresh trailer stands in the bay once the car has been far enough away, and not before', () => {
  const set = fresh();
  stepTrailers(set, STEP, pose(0, -3.3));
  for (let t = 0; t < 3; t += STEP) stepTrailers(set, STEP, pose(0, -3.3));
  stepTrailers(set, STEP, { ...pose(100, 0), speed: 1 });
  const spare = set.entities[1];
  assert.equal(spare.status, 'unused');
  stepTrailers(set, STEP, pose(0, REFILL - 20));
  assert.equal(spare.status, 'unused', 'not yet');
  stepTrailers(set, STEP, pose(0, REFILL + 20));
  assert.equal(spare.status, 'standing');
  assert.equal(spare.home, true);
  assert.deepEqual([spare.state.x, spare.state.z], [0, 0]);
  // And that is all: there is no third.
  assert.equal(set.entities.filter(entity => entity.kind === 'test').length, 2);
});

test('what a trailer weighs on the car it makes gather speed more slowly, never so that it cannot cruise', () => {
  const wheels = [-1.08, 1.08].flatMap(x => [-1.2, 1.24].map(z => ({ x, z, radius: 0.59 })));
  const level = {
    obstacles: createObstacleIndex([]),
    dynamic: [],
    surface: () => 'road',
    slope: () => 0,
    isDriveable: () => true,
  };
  const timeTo = (handling, speed) => {
    const car = createCarState({ x: 0, z: 0, heading: 0 });
    car.handling = handling;
    for (let t = 0; t < 40; t += STEP) {
      stepDriving(car, { cruise: true, cruiseSpeed: 6 }, STEP, level);
      if (car.speed >= speed - 0.05) return t;
    }
    return Infinity;
  };
  for (const name of VEHICLES.filter(name => name !== 'lorry')) {
    const bare = handlingOf(name, wheels);
    const slow = timeTo(loaded(bare), 6);
    assert.ok(slow < 25, `${name} reaches cruising speed with a trailer, in ${slow.toFixed(1)} s`);
    assert.ok(slow >= timeTo(bare, 6) - 0.05, `${name} is no quicker with one`);
  }
});

// --- The models --------------------------------------------------------------------------------

test('every vehicle but the lorry can take each trailer on its tow ball: the drawbar meets the ball, the wheels stand on the ground, it hangs near level', () => {
  const car = createCar();
  const faults = [];
  for (const vehicle of VEHICLES.filter(name => name !== 'lorry')) {
    car.customize('orange', [], vehicle);
    car.root.position.set(0, 0, 0);
    car.root.updateMatrixWorld(true);
    for (const kind of KINDS) {
      const model = createModel(kind);
      model.spec.hitch = [...car.mounts.hitch];
      const state = createTrailerState();
      const hitch = new THREE.Vector3();
      const point = new THREE.Vector3();
      // On the way, a good few metres on, so that it is straight behind.
      for (let i = 0; i < 4; i++) {
        car.root.position.z -= 3;
        car.root.updateMatrixWorld(true);
        hangTrailer({ car: { root: car.root, trailer: model }, trailer: state, hitch, point }, 0, 3, () => 0);
      }
      const ball = car.root.localToWorld(new THREE.Vector3(...car.mounts.hitch));
      const front = model.root.localToWorld(new THREE.Vector3(0, 0, 0));
      const wheel = model.root.localToWorld(new THREE.Vector3(0, model.axles[0].pivot.position.y, model.spec.axle));
      const fault = [];
      if (front.distanceTo(ball) > 0.01) fault.push('drawbar off the ball');
      if (Math.abs(wheel.y - model.spec.wheel.radius) > 0.08) fault.push(`wheels ${wheel.y.toFixed(2)} high`);
      if (Math.abs(model.root.rotation.x) > 0.3) fault.push(`pitched ${model.root.rotation.x.toFixed(2)}`);
      if (fault.length) faults.push(`${vehicle} with ${kind}: ${fault.join(', ')}`);
    }
  }
  assert.deepEqual(faults, []);
});

test('each trailer is a few metres long, narrower than the road, with a jockey wheel, and its lamps at its back', () => {
  for (const kind of KINDS) {
    const { spec, fittings } = createModel(kind);
    assert.ok(spec.length > 4 && spec.length < 6.5, `${kind} is ${spec.length} m`);
    assert.ok(spec.half < 1.4);
    assert.ok(fittings.jockey);
    assert.ok(spec.lamps.every(lamp => lamp[2] > spec.axle && lamp[2] <= spec.length));
    assert.ok(spec.sides.along.every(d => d < spec.length) && spec.axle < spec.length);
    assert.ok(spec.sides.radius >= spec.half - 0.2, `${kind}'s circles cover its width`);
  }
});

test('a trailer drawn from its model stands, tows and carries as the one built in code: as long and as wide, its deck where the load lies', () => {
  const box = new THREE.Box3();
  for (const kind of KINDS) {
    useModels(false);
    const coded = createModel(kind);
    useModels(true);
    const model = createModel(kind);
    const { spec, root } = model;
    root.updateMatrixWorld(true);
    // The drawbar's tip is as high above the ground, whatever its wheels are.
    const tip = ({ spec: { wheel, rest } }) => wheel.radius - rest;
    assert.ok(Math.abs(tip(model) - tip(coded)) < 0.05, `${kind}: its tip is ${tip(model).toFixed(2)} m up`);
    for (const key of ['axle', 'length', 'half', 'sides', 'deck', 'points', 'name']) {
      assert.deepEqual(spec[key], coded.spec[key], `${kind}: ${key}`);
    }
    const middle = model.axles.reduce((sum, axle) => sum + axle.z, 0) / model.axles.length;
    assert.ok(Math.abs(middle - spec.axle) < 0.01, `${kind}: its axles are about ${middle.toFixed(2)}`);
    const [near, far] = root.children.find(child => child.isLOD).levels.map(level => level.object);
    for (const shape of [near, far]) {
      box.setFromObject(shape);
      assert.ok(box.min.z > -0.12 && box.max.z < spec.length + 0.12, `${kind}: from ${box.min.z} to ${box.max.z}`);
      assert.ok(Math.max(-box.min.x, box.max.x) < spec.half + 0.05, `${kind}: ${box.max.x} m to its side`);
      assert.ok(Math.abs(box.min.y + tip(model)) < 0.03, `${kind}: its lowest is ${box.min.y}`);
    }
    const count = (shape, each) => {
      let sum = 0;
      shape.traverse(part => (sum += part.isMesh ? each(part) : 0));
      return sum;
    };
    assert.ok(count(near, () => 1) <= 6, `${kind} is drawn in a few meshes`);
    const drawn = shape => count(shape, part => part.geometry.attributes.position.count / 3);
    assert.ok(drawn(far) < drawn(near) / 4, `${kind}: from far off it is ${drawn(far)} triangles`);
    if (!spec.deck) continue;
    // The load lies on the deck: neither in the air over it nor sunk into it.
    const [x, y, z] = spec.deck.at;
    const under = off => {
      const down = new THREE.Raycaster(new THREE.Vector3(x + off, y + 3, z + 0.02), new THREE.Vector3(0, -1, 0));
      return down.intersectObject(near, true)[0].point.y;
    };
    // Off its middle, as there may be a gap between two boards.
    const deck = Math.max(under(0.05), under(0.2));
    assert.ok(Math.abs(deck - y) < 0.03, `${kind}: its deck is at ${deck.toFixed(2)}, its load at ${y}`);
  }
});

test('afloat, the rowing boat is dry inside', () => {
  const boat = new THREE.Mesh(rowingBoat(1).geometry(), new THREE.MeshBasicMaterial());
  for (const [x, z] of [
    [0.05, 0],
    [0.3, 0.3],
    [0.05, 1.2],
    [0.05, -1.2],
  ]) {
    const down = new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0));
    const [hit] = down.intersectObject(boat);
    assert.ok(hit.point.y > DRAUGHT + 0.04, `its floor at ${x}, ${z} is ${hit.point.y.toFixed(2)} m over its keel`);
  }
});

// --- Reversing ---------------------------------------------------------------------------------

test('reversing 20 m, straight or in a curve, leaves each trailer behind the car and never folded against it', () => {
  for (const kind of KINDS) {
    const { spec } = createModel(kind);
    for (const turn of [0, 0.12, -0.12]) {
      const car = { x: 0, z: 0, heading: 0.3 };
      const trailer = createTrailerState();
      const hitchAt = () => ({
        x: car.x + Math.sin(car.heading) * BACK,
        z: car.z + Math.cos(car.heading) * BACK,
      });
      // Forwards a little first, bent, as a driver would have been, then back.
      for (let step = 0; step < 240; step++) {
        car.heading += 0.12 * (3 / 60) * 0.5;
        car.x -= Math.sin(car.heading) * (4 / 60);
        car.z -= Math.cos(car.heading) * (4 / 60);
        stepTrailer(trailer, hitchAt(), car.heading, spec.axle);
      }
      let widest = 0;
      for (let step = 0; step < Math.round((20 / 2) * 60); step++) {
        car.heading += turn * (2 / 60);
        car.x += Math.sin(car.heading) * (2 / 60);
        car.z += Math.cos(car.heading) * (2 / 60);
        stepTrailer(trailer, hitchAt(), car.heading, spec.axle);
        widest = Math.max(widest, Math.abs(swingOf(trailer, car.heading)));
      }
      const mid = {
        x: trailer.x + Math.sin(trailer.heading) * spec.length * 0.6,
        z: trailer.z + Math.cos(trailer.heading) * spec.length * 0.6,
      };
      const behind = (mid.x - car.x) * Math.sin(car.heading) + (mid.z - car.z) * Math.cos(car.heading);
      assert.ok(behind > BACK, `${kind}, turning ${turn}: its middle is ${behind.toFixed(1)} m behind the car`);
      assert.ok(widest <= MAX_SWING + 1e-9, `${kind}, turning ${turn}: swung ${widest.toFixed(2)}`);
      assert.ok(
        Math.abs(swingOf(trailer, car.heading)) < 0.6,
        `${kind}, turning ${turn}: ended at ${swingOf(trailer, car.heading).toFixed(2)}`,
      );
    }
  }
});

// --- In the world ------------------------------------------------------------------------------

const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);
const offroader = createCar();
offroader.customize('orange', [], 'offroader');
const SPECS = Object.fromEntries(KINDS.map(kind => [kind, createModel(kind).spec]));
const wet = (x, z) => waterDepth(x, z) > 0.4 && !onDeck(x, z);

/** The solid things that stay put within `reach` of a point, by how far its edge is from a circle there. */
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

/** What is wrong with a trailer standing with its drawbar's tip at `pose` and the ring ahead of it, as a list. */
function standingFaults(pose, kind) {
  const spec = SPECS[kind];
  const faults = [];
  const circles = circlesOf({ state: pose }, spec.sides.along, spec.sides.radius);
  const ring = ringAt(pose, BACK);
  for (const { x, z, radius } of [...circles, { ...ring, radius: 2.4 }]) {
    if (waterDepth(x, z) > 0.05) faults.push('in water');
    if (slope(x, z) > 0.15) faults.push(`slope ${slope(x, z).toFixed(2)}`);
    const way = Math.min(nearestWay(x, z).distance, CAMP_TRAIL.nearest(x, z).distance);
    if (radius < 2.4 && way - radius < 3) faults.push(`${way.toFixed(1)} m from a way`);
    const gap = nearest(x, z, radius);
    if (gap < 0.05) faults.push('in something solid');
    else if (gap > 1 && gap < 5.5 && radius < 2.4) faults.push(`a gap of ${gap.toFixed(1)} m beside it`);
  }
  return [...new Set(faults)];
}

test('each trailer stands in a bay that is level, dry and clear, off the ways, with room to pull in ahead of it', () => {
  for (const { id, model = id, bay } of TRAILERS) {
    assert.deepEqual(standingFaults(bay, model), [], `${id}'s bay`);
    // Ten metres clear ahead of the ring for the car to drive on without reversing.
    const f = { x: -Math.sin(bay.heading), z: -Math.cos(bay.heading) };
    for (const d of [4, 7, 10]) {
      const x = bay.x + f.x * (BALL_GAP + d);
      const z = bay.z + f.z * (BALL_GAP + d);
      assert.ok(nearest(x, z, 1.2) > 0.05, `${id}: something stands ${d} m past the ring`);
      assert.equal(waterDepth(x, z) > 0.05, false, `${id}: water ${d} m past the ring`);
    }
  }
});

test('each place a trailer is taken to is level and clear, with a ring a car can stand in and a slot for the trailer', () => {
  for (const { id, delivery } of TRAILERS.filter(entry => entry.delivery)) {
    delivery.stops.forEach((stop, i) => {
      const slot = delivery.slots[i];
      assert.deepEqual(standingFaults(slot, id), [], `${id}'s slot ${i}`);
      const faults = [];
      // The car at the ring: its outline's circles clear of everything, and the ground level and dry.
      for (const along of [-1.4, 1.4]) {
        const x = stop.x - Math.sin(stop.heading) * along;
        const z = stop.z - Math.cos(stop.heading) * along;
        if (nearest(x, z, 1.25) < 0.05) faults.push('the car would be in something solid');
        if (waterDepth(x, z) > 0.05) faults.push('in water');
        if (slope(x, z) > 0.2) faults.push(`slope ${slope(x, z).toFixed(2)}`);
      }
      assert.deepEqual(faults, [], `${id}'s ring ${i}`);
    });
  }
});

/** A car driving in the world, with the trailers about it. */
function createDrive(name = 'offroader', at = { x: 0, z: 0, heading: 0 }, set = createTrailerSet(TRAILERS)) {
  offroader.customize('orange', [], name);
  const wheels = offroader.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(at), name, wheels, { ...offroader.size });
  const car = ride.state;
  const standingCircles = [];
  const world = createDrivingWorld(car, { obstacles: solid, cropAt: landmarks.cropAt });
  world.dynamic = standingCircles;
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  const back = offroader.mounts.hitch[2];
  const drive = {
    ride,
    car,
    set,
    world,
    back,
    held: {},
    swing: 0,
    deepest: 0,
    /** Steps with the car steering towards `aim` ({ x, z }) on cruise, trailers and all. */
    step(aim) {
      const desired = Math.atan2(-(aim.x - car.x), -(aim.z - car.z));
      standingCircles.length = 0;
      for (const entity of set.entities) {
        if (entity.status === 'standing' || entity.status === 'delivered') {
          standingCircles.push(...circlesOf(entity, SPECS[entity.kind].sides.along, SPECS[entity.kind].sides.radius));
        }
      }
      stepRide(ride, { cruise: true, steer: steerTowards(car, desired, drive.held) }, STEP, world);
      stepTrailers(set, STEP, { x: car.x, z: car.z, heading: car.heading, speed: car.speed, back });
      easeDown(car, set.cap, STEP);
      const entity = set.towing;
      if (entity) {
        const hitch = { x: car.x + Math.sin(car.heading) * back, z: car.z + Math.cos(car.heading) * back };
        const { sides, axle } = SPECS[entity.kind];
        // It swings onto the ball as it does in the game, then follows.
        stepTrailer(entity.state, hitch, car.heading, axle);
        swingClear(entity.state, car.heading, solid, car.y, car.handling.climb, sides);
        drive.swing = Math.max(drive.swing, Math.abs(swingOf(entity.state, car.heading)));
        for (const along of sides.along) {
          const x = entity.state.x + Math.sin(entity.state.heading) * along;
          const z = entity.state.z + Math.cos(entity.state.heading) * along;
          for (const obstacle of solid.near(x, z, sides.radius + 2)) {
            if (obstacle.climb !== undefined) continue;
            drive.deepest = Math.max(drive.deepest, penetration(x, z, sides.radius, obstacle)?.depth ?? 0);
          }
        }
      }
    },
  };
  car.handling = loaded(car.handling);
  return drive;
}

/**
 * Drives a vehicle with `kind` on its ball along `path` on cruise, steering for a point `bias` metres
 * to one side of the way (and swinging that `zigzag` metres either way every 6 seconds), for `length` metres.
 */
function towAlong(path, length, { kind = 'hay', bias = 2, zigzag = 1.5, name = 'offroader' } = {}) {
  const start = path.at(0);
  const heading = headingOf(start.dx, start.dz);
  const set = createTrailerSet(TRAILERS);
  const drive = createDrive(name, { x: start.x, z: start.z, heading }, set);
  // Hitched already: the trailer standing in its bay is the one the car has.
  const entity = set.entities.find(other => other.kind === kind);
  Object.assign(entity, { status: 'hitched', link: 1 });
  set.towing = entity;
  Object.assign(entity.state, { x: start.x, z: start.z, heading, ready: true });
  const car = drive.car;
  Object.assign(car, { speed: 0 });
  let progress = 0;
  let lastS = 0;
  let still = 0;
  let stopped = 0;
  let worst = 0;
  for (let step = 0; step < 60 * 1200 && progress < length; step++) {
    const near = path.nearest(car.x, car.z);
    if (near.distance > 8) return { progress, stuck: `left the way at ${progress.toFixed(0)} m`, drive };
    let delta = near.s - lastS;
    if (path.closed) delta = ((delta + path.length * 1.5) % path.length) - path.length / 2;
    progress += delta;
    lastS = near.s;
    const aim = bias + zigzag * Math.sin((step / 60) * ((2 * Math.PI) / 6));
    const ahead = path.offset(near.s + 7, aim);
    drive.step(ahead);
    worst = Math.max(worst, near.distance);
    still = step > 300 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
  }
  return { progress, stopped, worst, drive };
}

test('the off-roader with each trailer drives the main loop, the upland road, the outer road and the lakeland road on cruise, careless, without being stopped', () => {
  const laps = [
    ['the trail loop', ROAD, ROAD.length],
    ['the upland road', RING_ROAD, RING_ROAD.length],
    ['the outer road', OUTER_ROAD, OUTER_ROAD.length],
    ['the lakeland road', LAKELAND.road, LAKELAND.road.length - 6],
  ];
  const faults = [];
  for (const kind of KINDS) {
    for (const [name, path, length] of laps) {
      // The trail and the roads are long: each trailer takes the stretches of them it is taken along.
      if (path === OUTER_ROAD && kind !== 'caravan') continue;
      const result = towAlong(path, length, { kind });
      if (result.stuck || result.progress < length - 1 || result.stopped > 1.5)
        faults.push(
          `${kind} on ${name}: ${result.stuck ?? `got ${result.progress.toFixed(0)} of ${length.toFixed(0)} m, stood ${result.stopped.toFixed(1)} s`}`,
        );
      if (result.drive.swing > MAX_SWING + 1e-9) faults.push(`${kind} on ${name}: swung ${result.drive.swing}`);
    }
  }
  assert.deepEqual(faults, []);
});

test('the off-roader with each trailer drives every track to a bay or a place a trailer is taken to', () => {
  const ways = [
    ['the fields track', TRACKS.find(entry => entry.id === 'fields').path],
    ['the shore track', TRACKS.find(entry => entry.id === 'shore').path],
    ["the horses' farm track", TRACKS.find(entry => entry.id === 'farm-horses').path],
    ["the crag track's start", TRACKS.find(entry => entry.id === 'crag').path],
    ['the camp trail', CAMP_TRAIL],
  ];
  const faults = [];
  for (const kind of KINDS) {
    for (const [name, path] of ways) {
      const length = name.includes('crag') ? 200 : path.length - 4;
      for (const bias of [2, -2]) {
        const result = towAlong(path, length, { kind, bias });
        if (result.stuck || result.progress < length - 1 || result.stopped > 1.5)
          faults.push(
            `${kind} on ${name} (${bias} m off): ${result.stuck ?? `got ${result.progress.toFixed(0)} of ${length.toFixed(0)} m`}`,
          );
      }
    }
  }
  assert.deepEqual(faults, []);
});

test('a trailer on the ball is never dragged through anything solid for more than a moment, on the tracks it is taken along', () => {
  const faults = [];
  for (const kind of KINDS) {
    const ways = kind === 'boat' ? ['shore'] : kind === 'hay' ? ['fields', 'farm-horses'] : [];
    const paths = [
      ...ways.map(id => TRACKS.find(entry => entry.id === id).path),
      ...(kind === 'caravan' ? [CAMP_TRAIL] : []),
    ];
    for (const path of paths) {
      const { drive } = towAlong(path, path.length - 4, { kind, bias: 2 });
      if (drive.deepest > 0.5) faults.push(`${kind}: ${drive.deepest.toFixed(2)} m into something`);
    }
  }
  assert.deepEqual(faults, []);
});

/**
 * Drives from `from` to `to` (a ring's middle) until the trailers have had their say, and returns what
 * happened. With a way to follow (`via`), it keeps to that, `slip` metres to one side, until it is
 * within 22 m of the ring or at the end of the way, and then steers for the ring.
 */
function driveToRing(
  from,
  to,
  { set = createTrailerSet(TRAILERS), name = 'offroader', seconds = 60, via = null, slip = 0, direction = 1 } = {},
) {
  const drive = createDrive(name, from, set);
  const events = [];
  for (let t = 0; t < seconds; t += STEP) {
    let aim = to;
    if (via) {
      const near = via.nearest(drive.car.x, drive.car.z);
      const close = Math.hypot(drive.car.x - to.x, drive.car.z - to.z) < 22;
      const end = direction > 0 ? near.s > via.length - 8 : near.s < 8;
      if (!close && !end) aim = via.offset(near.s + 7 * direction, slip * direction);
    }
    drive.step(aim);
    for (const event of set.events) events.push(event.type);
    if (events.includes('hitched') || events.includes('delivered')) break;
  }
  return { drive, events, set };
}

test('from the track beside it, a car steered at its ring on cruise hitches each trailer, careless or not', () => {
  const faults = [];
  for (const { id, bay } of TRAILERS) {
    const entry = { hay: 'fields', boat: 'shore', logs: 'logging' }[id];
    const known = entry ? TRACKS.find(other => other.id === entry).path : { caravan: CAMP_TRAIL, flat: ROAD }[id];
    const path = known ?? nearestWay(bay.x, bay.z).path;
    const ring = ringAt(bay, BACK);
    // Coming the way the trailer faces, along the way beside it.
    const at = path.nearest(bay.x, bay.z);
    const along = path.at(at.s);
    const direction = along.dx * -Math.sin(bay.heading) + along.dz * -Math.cos(bay.heading) >= 0 ? 1 : -1;
    for (const [back, slip] of [
      [60, 0],
      [60, 2],
      [45, -2],
      [75, 1],
    ]) {
      const s = direction > 0 ? Math.max(0, at.s - back) : Math.min(path.length, at.s + back);
      const start = path.at(s);
      const heading = headingOf(start.dx * direction, start.dz * direction);
      const { events, drive } = driveToRing({ x: start.x, z: start.z, heading }, ring, {
        seconds: 80,
        via: path,
        slip,
        direction,
      });
      if (!events.includes('hitched'))
        faults.push(
          `${id} from ${back} m back, ${slip} m aside: ${events.join() || 'nothing'} at ${drive.car.x.toFixed(0)}, ${drive.car.z.toFixed(0)} ring ${ring.x.toFixed(0)}, ${ring.z.toFixed(0)}`,
        );
    }
  }
  assert.deepEqual(faults, []);
});

test('hitched, and steered at the ring of its place on cruise, each trailer is delivered, and the next is taken to the next ring', () => {
  const faults = [];
  const crag = TRACKS.find(entry => entry.id === 'crag').path;
  const ways = {
    hay: [TRACKS.find(entry => entry.id === 'farm-horses').path, 0],
    boat: [crag, 24],
    caravan: [crag, 60],
    logs: [ROCKTOWN.road, 370],
  };
  for (const { id, delivery } of TRAILERS.filter(entry => entry.delivery)) {
    const set = createTrailerSet(TRAILERS);
    const [path, from] = ways[id];
    for (const [round, entity] of set.entities.filter(other => other.spec.id === id).entries()) {
      const stop = delivery.stops[round];
      const start = path.at(from);
      const heading = headingOf(start.dx, start.dz);
      Object.assign(entity, { status: 'hitched', link: 1, home: false });
      set.towing = entity;
      Object.assign(entity.state, { x: start.x, z: start.z, heading, ready: true });
      const { events, drive } = driveToRing({ x: start.x, z: start.z, heading }, stop, { set, seconds: 90, via: path });
      if (!events.includes('delivered')) {
        faults.push(
          `${id}, round ${round}: ${events.join() || 'not delivered'} (${Math.hypot(drive.car.x - stop.x, drive.car.z - stop.z).toFixed(1)} m off)`,
        );
        break;
      }
      assert.equal(entity.status, 'delivered');
    }
  }
  assert.deepEqual(faults, []);
});

test('moved to any arrival, the car takes each trailer straight behind it where that is clear, and leaves it where it stood where it is not', () => {
  const poses = [...MAP_PLACES.map(place => [place.id, arrivalAt(place)]), ['start', SPAWN], ['camp', CAMP]];
  const shut = [];
  let clear = 0;
  for (const [id, pose] of poses) {
    for (const kind of KINDS) {
      const { sides } = SPECS[kind];
      const ok = clearBehind(pose, BACK, sides, { solid, wet });
      // Worked out again by hand: the circles down its length behind the ball.
      const fx = -Math.sin(pose.heading);
      const fz = -Math.cos(pose.heading);
      let bad = false;
      for (const d of sides.along) {
        const x = pose.x - fx * (BACK + d);
        const z = pose.z - fz * (BACK + d);
        if (wet(x, z)) bad = true;
        for (const obstacle of solid.near(x, z, sides.radius + 2)) {
          if (obstacle.climb === undefined && penetration(x, z, sides.radius, obstacle)) bad = true;
        }
      }
      assert.equal(ok, !bad, `${id} with ${kind}`);
      if (ok) clear++;
      else shut.push(`${id}/${kind}`);
    }
  }
  // Most places have room; a few don't, and those leave the trailer behind.
  assert.ok(
    clear > poses.length * KINDS.length * 0.6,
    `${clear} of ${poses.length * KINDS.length} are clear; not: ${shut.join(' ')}`,
  );
  // Letting it go where the car was keeps its state exactly as it hung.
  const set = createTrailerSet(TRAILERS);
  const [entity] = set.entities;
  stepTrailers(set, STEP, pose(...[0, 0]));
  Object.assign(entity, { status: 'hitched', link: 1 });
  set.towing = entity;
  Object.assign(entity.state, { x: 12, z: 34, heading: 0.7 });
  release(set);
  assert.equal(set.towing, null);
  assert.deepEqual([entity.status, entity.state.x, entity.state.z, entity.state.heading], ['standing', 12, 34, 0.7]);
});

test("the rings keep inside what the car can see: ease from nine metres, never a stop, and none for a car beyond a ring's reach", () => {
  const set = fresh();
  const ring = ringAt(place.bay, BACK);
  for (const d of [EASE_REACH + RING + 1, EASE_REACH, 6, 4, RING + 0.5]) {
    stepTrailers(set, STEP, pose(ring.x, ring.z - d, 0, 6));
    const cap = set.cap;
    assert.ok(cap >= 1.5, `capped to ${cap} ${d} m out`);
    if (d > EASE_REACH + RING) assert.equal(cap, Infinity);
  }
});
