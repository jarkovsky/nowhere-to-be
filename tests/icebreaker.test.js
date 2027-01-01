import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { CRUISE_SPEEDS } from '../src/core/driving.js';
import {
  ICE_HULL,
  allAboard,
  createFerry,
  deckHeight,
  isCarrying,
  quayEnd,
  stepFerry,
  toWorld,
  walls,
} from '../src/core/ferry.js';
import { VEHICLES } from '../src/core/journal.js';
import { easeDown } from '../src/core/hitch.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { runToEnd } from '../src/core/slices.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld, surfaceUnder } from '../src/world/drivable.js';
import { createFerry as createFerries, ferryRoutes } from '../src/world/ferry.js';
import { hullAt, icebreakerModel } from '../src/world/icebreaker.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { FROZENSEA, GRAVEL_HALF_WIDTH, ROCKTOWN, TRACKS, insideFence, winterness } from '../src/world/layout.js';
import { lookOverHills } from '../src/world/hills.js';
import { findLostInHaze, lookThroughHaze } from '../src/world/sight.js';
import { createStops } from '../src/world/stops.js';
import { createPath, headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { FREEBOARD, placePlate, seaIceSlices } from '../src/world/seaice.js';
import {
  addFloatingDeck,
  drivingHeight,
  isDriveable,
  quayHeight,
  terrainHeight,
  waterLevel,
} from '../src/world/terrain.js';
import { between, trapsBetween } from './footgaps.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const { south, north, lane, level } = FROZENSEA;
/** The road to the ice harbour and every track on the northern shore, by name. */
const ways = [
  ['ice-road', south.road],
  ...TRACKS.filter(track => track.laid === 'frozensea').map(track => [track.id, track.path]),
];

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse(), { closed: path.closed });

const model = createCar();
/** A trailer as long and as wide as the longest there is, for any vehicle: its hitch is just behind the car's back. */
const TRAILER = { length: 8.8, half: 1.27, axle: 6 };

/** A vehicle standing at (x, z) with its own way of driving, and with a trailer behind it if `towing`. */
function vehicleAt(name, x, z, heading, towing = false) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const size = { ...model.size };
  const ride = fitRide(createRide({ x, z, heading }), name, wheels, { ...size });
  const { state } = ride;
  const dynamic = [];
  const world = createDrivingWorld(state, { obstacles: solid, dynamic, cropAt: landmarks.cropAt });
  state.y = drivingHeight(x, z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  const trailer = towing ? createTrailerState() : null;
  const behind = model.spec.trailer?.hitch[2] ?? size.back + 0.2;
  const hang = () => {
    if (!trailer) return;
    const hitch = {
      x: state.x + Math.sin(state.heading) * behind,
      z: state.z + Math.cos(state.heading) * behind,
    };
    stepTrailer(trailer, hitch, state.heading, TRAILER.axle);
  };
  hang();
  return {
    ride,
    state,
    world,
    dynamic,
    trailer,
    hang,
    /** The corners of its outline, and of its trailer's back, as the game gives them to the ferry. */
    corners() {
      const list = [];
      const put = (p, along, side) => {
        const [sin, cos] = [Math.sin(p.heading), Math.cos(p.heading)];
        list.push({ x: p.x - sin * along + cos * side, z: p.z - cos * along - sin * side });
      };
      for (const along of [size.front, -size.back]) for (const side of [-size.half, size.half]) put(state, along, side);
      if (trailer) for (const side of [-TRAILER.half, TRAILER.half]) put(trailer, -TRAILER.length, side);
      return list;
    },
  };
}

/** Drives a vehicle along `path` on cruise, `zigzag` metres either way of its middle, and says what held it up, if anything. */
function drive(path, { name = 'offroader', zigzag = 0, towing = false, seconds = 600 } = {}) {
  const start = path.at(2);
  const car = vehicleAt(name, start.x, start.z, headingOf(start.dx, start.dz), towing);
  const { state } = car;
  const held = {};
  const goal = path.length - (towing ? 8 : 5);
  let [along, still, stopped, scraped] = [2, 0, 0, 0];
  for (let i = 0; i < 60 * seconds && along < goal; i++) {
    let near = null;
    for (let s = Math.max(0, along - 4); s <= Math.min(path.length, along + 8); s += 0.5) {
      const p = path.at(s);
      const distance = Math.hypot(p.x - state.x, p.z - state.z);
      if (!near || distance < near.distance) near = { s, distance };
    }
    if (near.distance > 7) return { problem: `left the way ${along.toFixed(0)} m along`, stopped, scraped };
    along = Math.max(along, near.s);
    const ahead = path.offset(Math.min(path.length, near.s + 7), zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6)));
    const desired = Math.atan2(-(ahead.x - state.x), -(ahead.z - state.z));
    stepRide(car.ride, { cruise: true, steer: steerTowards(state, desired, held) }, STEP, car.world);
    if (car.trailer) {
      car.hang();
      swingClear(car.trailer, state.heading, solid, state.y, state.handling.climb);
      const { x, z, heading } = car.trailer;
      for (const d of [2.6, 5, 7.5]) {
        const [px, pz] = [x + Math.sin(heading) * d, z + Math.cos(heading) * d];
        for (const obstacle of solid.near(px, pz, 3.5, state.y)) {
          if (obstacle.climb !== undefined && obstacle.climb <= state.handling.climb) continue;
          scraped = Math.max(scraped, penetration(px, pz, 1.2, obstacle)?.depth ?? 0);
        }
      }
    }
    still = i > 180 && Math.abs(state.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 8) return { problem: `held up ${along.toFixed(0)} m along`, stopped, scraped };
  }
  return { problem: along < goal ? `only got ${along.toFixed(0)} m along` : null, stopped, scraped };
}

/** The icebreaker as the game has it, at the ice harbour, without its model. */
function icebreaker() {
  const { docks, route, level: water, hull, speed, bowFirst } = ferryRoutes().find(route => route.hull === ICE_HULL);
  return createFerry({ docks, route, level: water, hull, speed, bowFirst });
}

/** Runs the ship, and a vehicle on cruise with it if there is one, until `done()`. Returns the seconds it took. */
function sail(ship, { car = null, done = () => false, seconds = 300, cruise = true, watch = () => {} } = {}) {
  for (let t = 0; t < seconds; t += STEP) {
    if (done()) return t;
    stepFerry(ship, STEP, { car: car?.state ?? null, corners: car?.corners() ?? [] });
    if (car) {
      if (!isCarrying(ship)) {
        car.dynamic.length = 0;
        car.dynamic.push(...walls(ship));
        stepRide(car.ride, { cruise }, STEP, car.world);
      }
      car.hang();
    }
    watch(t);
  }
  return seconds;
}

const lying = (ship, at) => ship.phase === 'docked' && ship.at === at && !isCarrying(ship);
/** A point `d` metres back on to the land from the seaward end of a quay. */
const inland = (quay, d) => ({
  x: quay.x + Math.sin(quay.dock.heading) * d,
  z: quay.z + Math.cos(quay.dock.heading) * d,
});

test('the ice harbour and the northern shore are fenced, and joined to the rest only by the road and the icebreaker', () => {
  for (const [name, path] of ways) {
    for (let s = name === 'ice-road' ? 0 : 1; s <= path.length - 1; s += 2) {
      const p = path.at(s);
      assert.ok(insideFence(p.x, p.z), `${name} is inside the fence ${s} m along`);
    }
  }
  const begins = south.road.at(0);
  assert.ok(ROCKTOWN.paths.loop.nearest(begins.x, begins.z).distance < 1, 'the road leaves the rock town’s loop');
  // Out on the open ice, up on the glacier and along the cliffs nobody drives.
  for (const [x, z] of [
    [1762, -900],
    [1740, -1560],
    [1600, -1000],
  ])
    assert.ok(!insideFence(x, z), `${x}, ${z}`);
  assert.ok(winterness(north.x, north.z) > 0.9, 'deep winter on the northern shore');
  assert.ok(winterness(south.x - 20, south.z) > 0.9, 'and at the ice harbour');
});

test('its road and tracks climb gently, lie level from side to side and are dry', () => {
  for (const [name, path] of ways) {
    for (let s = 3; s < path.length - 9; s += 1) {
      const [a, b] = [path.at(s), path.at(s + 6)];
      const grade = Math.abs(drivingHeight(b.x, b.z) - drivingHeight(a.x, a.z)) / 6;
      assert.ok(grade < 0.2, `${name} climbs ${grade.toFixed(2)} at ${s} m`);
      const lean =
        Math.abs(
          drivingHeight(a.x - a.dz * 1.2, a.z + a.dx * 1.2) - drivingHeight(a.x + a.dz * 1.2, a.z - a.dx * 1.2),
        ) / 2.4;
      assert.ok(lean < 0.2, `${name} leans ${lean.toFixed(2)} at ${s} m`);
      assert.ok(drivingHeight(a.x, a.z) > waterLevel(a.x, a.z), `${name} is wet at ${s} m`);
    }
  }
});

test('nothing solid stands within 3 m of a track or 4.5 m of the road', () => {
  for (const [name, path] of ways) {
    const half = name === 'ice-road' ? 4.5 : 3;
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      const height = drivingHeight(p.x, p.z);
      for (const obstacle of solid.near(p.x, p.z, half + 2)) {
        if (obstacle.base !== undefined && height + 1 <= obstacle.base) continue;
        if (obstacle.top !== undefined && height >= obstacle.top) continue;
        if (obstacle.climb) continue;
        assert.equal(penetration(p.x, p.z, half, obstacle), null, `${name}: blocked ${s} m along`);
      }
    }
  }
  assert.ok(GRAVEL_HALF_WIDTH < 4.5);
});

test('no gap of 1 to 5.7 m is left between two solid things by the ice harbour or on the northern shore', () => {
  const middle = o => ('ax' in o ? [(o.ax + o.bx) / 2, (o.az + o.bz) / 2] : [o.x, o.z]);
  const faults = [];
  for (const o of obstacles.filter(o => FROZENSEA.outside(...middle(o)) < 6)) {
    const reach =
      'ax' in o ? Math.hypot(o.bx - o.ax, o.bz - o.az) / 2 : 'halfX' in o ? Math.hypot(o.halfX, o.halfZ) : o.radius;
    const [x, z] = middle(o);
    const near = [...solid.near(x, z, reach + 14)].filter(other => other !== o);
    for (const other of near) {
      if (
        trapsBetween(
          o,
          other,
          near.filter(c => c !== other),
        )
      )
        faults.push(`a gap of ${between(o, other).gap.toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
  assert.deepEqual([...new Set(faults)], []);
});

test('every vehicle drives the road down to the quay and back, and round the northern shore, up to the lookout and out over the ice', () => {
  for (const name of VEHICLES) {
    const faults = [];
    for (const [way, path] of ways) {
      const routes = way === 'ice-road' || name === 'offroader' ? [path, back(path)] : [path];
      for (const route of routes) {
        const run = drive(route, { name, zigzag: 0.6 });
        if (run.problem || run.stopped > 1.5) faults.push(`${way}: ${run.problem}, stood ${run.stopped.toFixed(1)} s`);
      }
    }
    assert.deepEqual(faults, [], name);
  }
});

test('the lorry pulls its trailer along the road both ways, up from the northern quay and round the loop', () => {
  const loop = ways.find(([name]) => name === 'ice-loop')[1];
  for (const route of [south.road, back(south.road), loop]) {
    const run = drive(route, { name: 'lorry', towing: true });
    assert.equal(run.problem, null, run.problem);
    assert.ok(run.scraped < 0.3, `the trailer goes ${run.scraped.toFixed(2)} m into something`);
  }
});

test('the thick ice is slippery, lies level just over the water, and a car driven at its edge anywhere stays on it', () => {
  const out = [...ways.find(([name]) => name === 'ice-way')[1].samples].filter(
    p => FROZENSEA.offIce(p.x, p.z) < -4 && p.x > FROZENSEA.shoreX(p.z) + 12,
  );
  assert.ok(out.length > 40, 'a good way out on the ice');
  for (const p of out) {
    assert.equal(surfaceUnder(p.x, p.z), 'snow');
    assert.ok(
      Math.abs(drivingHeight(p.x, p.z) - FROZENSEA.ice) < 0.25,
      `the ice at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`,
    );
  }
  const p = out[Math.floor(out.length / 2)];
  for (let k = 0; k < 24; k++) {
    for (const name of ['offroader', 'racer']) {
      if (!VEHICLES.includes(name)) continue;
      const car = vehicleAt(name, p.x, p.z, (k / 24) * Math.PI * 2);
      for (let t = 0; t < 25; t += STEP) stepRide(car.ride, { cruise: true, forward: k % 2 === 1 }, STEP, car.world);
      const { x, z, y } = car.state;
      assert.ok(insideFence(x, z), `${name}, ${k * 15} degrees: at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      assert.ok(
        drivingHeight(x, z, y) > level + 0.2,
        `${name}, ${k * 15} degrees: in the water at ${x.toFixed(0)}, ${z.toFixed(0)}`,
      );
      // And it can back away and drive on.
      const from = { x, z };
      for (let t = 0; t < 5; t += STEP) stepRide(car.ride, { backward: true }, STEP, car.world);
      assert.ok(Math.hypot(car.state.x - from.x, car.state.z - from.z) > 1.5, `${name}, ${k * 15} degrees: held fast`);
    }
  }
});

test('a car driven off either quay’s sides, at cruise, is stopped at the edge', () => {
  for (const quay of [south.quay, north.quay]) {
    for (const side of [-1, 1]) {
      const p = inland(quay, 14);
      const car = vehicleAt('offroader', p.x, p.z, quay.dock.heading + (side * Math.PI) / 2);
      for (let t = 0; t < 15; t += STEP) stepRide(car.ride, { cruise: true }, STEP, car.world);
      const { x, z, y } = car.state;
      assert.ok(isDriveable(x, z) && drivingHeight(x, z, y) > level + 0.3, `at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
});

test('the icebreaker lies with its stern to the quay by the car, its deck meeting the quay’s, over deep water all the way across', () => {
  const ship = icebreaker();
  assert.ok(lying(ship, 0), 'at the ice harbour');
  assert.equal(quayEnd(ship), 1, 'its stern to the quay');
  for (const [at, end] of [
    [0, 1],
    [1, -1],
  ]) {
    const { dock, quay } = ship.docks[at];
    Object.assign(ship, { dock, quay, at, x: dock.x, z: dock.z, phase: 'docked' });
    ship.heading = dock.heading + (end > 0 ? 0 : Math.PI);
    ship.ramps[end < 0 ? 0 : 1] = 0;
    const o = { x: -Math.sin(dock.heading), z: -Math.cos(dock.heading) };
    const reach = ICE_HULL.halfLength + 2.4;
    const tip = [dock.x - o.x * reach, dock.z - o.z * reach];
    const onRamp = deckHeight(ship, ...tip);
    assert.ok(Math.abs(onRamp - quayHeight(...tip)) < 0.08, `${at}: ${onRamp} against ${quayHeight(...tip)}`);
  }
  for (let s = 0; s <= lane.length; s += 2) {
    for (const side of [-ICE_HULL.halfBeam, 0, ICE_HULL.halfBeam]) {
      const p = lane.offset(s, side);
      const depth = level - terrainHeight(p.x, p.z);
      assert.ok(depth > (s < 6 || s > lane.length - 6 ? 1 : 3), `${depth.toFixed(1)} m deep ${s} m across`);
    }
  }
});

test('every vehicle, with a trailer and without, drives aboard on cruise, is taken across, drives off and comes back the same way', () => {
  for (const name of VEHICLES) {
    for (const towing of [false, true]) {
      const label = `${name}${towing ? ' with a trailer' : ''}`;
      const ship = icebreaker();
      const remove = addFloatingDeck({ height: (x, z) => deckHeight(ship, x, z) });
      try {
        const from = inland(south.quay, 30);
        const car = vehicleAt(name, from.x, from.z, south.quay.dock.heading, towing);
        for (const [there, quay] of [
          [1, north.quay],
          [0, south.quay],
        ]) {
          const boarded = sail(ship, { car, done: () => isCarrying(ship), seconds: 90 });
          assert.ok(boarded < 60, `${label}: aboard after ${boarded.toFixed(0)} s`);
          assert.ok(allAboard(ship, car.corners()), `${label}: all of it on the deck`);
          const sailed = sail(ship, { car, done: () => !isCarrying(ship), seconds: 260 });
          assert.ok(sailed > 80 && sailed < 175, `${label}: across after ${sailed.toFixed(0)} s`);
          assert.ok(ship.at === there && quayEnd(ship) === -1, `${label}: its bow to the quay there`);
          const [far, clear] = [inland(quay, 24), inland(quay, 0)];
          const off = sail(ship, {
            car,
            done: () =>
              Math.hypot(car.state.x - clear.x, car.state.z - clear.z) > 22 &&
              quayHeight(car.state.x, car.state.z) === null,
            seconds: 60,
          });
          assert.ok(off < 45, `${label}: off the ship after ${off.toFixed(0)} s`);
          assert.ok(Math.hypot(car.state.x - far.x, car.state.z - far.z) < 12, `${label}: straight up from the quay`);
          if (there === 0) break;
          // It goes for a drive, and the ship has swung round and backed in again when it comes back.
          const away = { state: { x: north.loop.at(150).x, z: north.loop.at(150).z, heading: 0, speed: 0 } };
          Object.assign(away, { corners: () => [away.state], hang() {} });
          const swung = sailWithout(ship, away, () => lying(ship, 1) && quayEnd(ship) === 1);
          assert.ok(swung > 20 && swung < 110, `${label}: turned round after ${swung.toFixed(0)} s`);
          const again = inland(quay, 30);
          Object.assign(car, vehicleAt(name, again.x, again.z, quay.dock.heading, towing));
        }
      } finally {
        remove();
      }
    }
  }
});

/** Runs the ship with a car standing somewhere else, until `done()`. */
function sailWithout(ship, { state }, done, seconds = 200) {
  for (let t = 0; t < seconds; t += STEP) {
    if (done()) return t;
    stepFerry(ship, STEP, { car: state, corners: [state] });
  }
  return seconds;
}

test('the icebreaker gives its deck as the other ferries do, with a place to stand in the open before its upperworks', () => {
  const ferries = createFerries(new THREE.Scene(), { onHorn: () => {} });
  const deckBy = quay => {
    const p = inland(quay, 12);
    const car = { ...p, heading: quay.dock.heading, speed: 0 };
    ferries.update(STEP, { player: car, corners: [car], listener: car });
    return ferries.deck();
  };
  ferries.dock(2);
  const other = deckBy(ferryRoutes()[1].docks[0].quay);
  for (const [at, quay] of [
    [6, south.quay],
    [7, north.quay],
  ]) {
    ferries.dock(at);
    const deck = deckBy(quay);
    assert.deepEqual(
      Object.keys(deck).filter(key => key !== 'stand'),
      Object.keys(other),
    );
    assert.ok(deck.at === at && deck.end === 1 && deck.hull === ICE_HULL && !deck.aboard);
    // A car there is all aboard, with a long trailer behind it, and nothing is over it.
    for (const back of [2.2, 14]) {
      const corners = [2.6, -back].flatMap(a => [-1.3, 1.3].map(x => toWorld(deck, x, deck.end * deck.stand - a)));
      assert.ok(allAboard({ ...deck, shown: true }, corners), `${back} m behind it`);
    }
    const roofs = icebreakerModel().blocks.filter(block => block.under !== undefined);
    for (const roof of roofs) assert.ok(roof.z - roof.halfZ > deck.stand + 2.2 + 8.8, 'out from under the upperworks');
  }
});

test('on cruise with no pedal, every vehicle, with a trailer and without, comes to rest on the open foredeck by itself', () => {
  const ferries = createFerries(new THREE.Scene(), { onHorn: () => {} });
  for (const [at, quay] of [
    [6, south.quay],
    [7, north.quay],
  ]) {
    for (const name of VEHICLES) {
      for (const towing of [false, true]) {
        for (const speed of [CRUISE_SPEEDS[0], CRUISE_SPEEDS.at(-1)]) {
          ferries.dock(at);
          const p = inland(quay, 24);
          const car = vehicleAt(name, p.x, p.z, quay.dock.heading, towing);
          const stops = createStops(solid);
          const { state } = car;
          const size = { ...model.size };
          const said = `${name} at ${speed} m/s${towing ? ' with a trailer' : ''} at ${at}`;
          let [t, hit] = [0, 0];
          for (; t < 40 && !ferries.holding(); t += STEP) {
            car.dynamic.splice(0, car.dynamic.length, ...ferries.colliders);
            const input = stops.guide({ cruise: true, cruiseSpeed: speed, steer: 0 }, state, STEP, {
              deck: ferries.deck(),
              length: towing ? TRAILER.length : 0,
              size,
              solids: ferries.colliders,
              tows: towing,
            });
            stepRide(car.ride, input, STEP, car.world);
            hit = Math.max(hit, state.impact);
            easeDown(state, stops.cap(), STEP);
            car.hang();
            ferries.update(STEP, { player: state, corners: car.corners(), listener: state });
          }
          const { x, z, heading } = ferries.icebreaker;
          const ahead = -((state.x - x) * Math.sin(heading) + (state.z - z) * Math.cos(heading));
          assert.ok(ferries.holding(), `${said}: ${ahead.toFixed(1)} m ahead of the middle after ${t.toFixed(0)} s`);
          assert.ok(Math.abs(ahead - 20) < 2.5, `${said}: stood ${ahead.toFixed(1)} m ahead of the middle`);
          assert.ok(hit < 0.5, `${said}: ran into something at ${hit.toFixed(1)} m/s`);
          assert.ok(ahead + size.front < ICE_HULL.halfLength, `${said}: its nose is inside the bow`);
        }
      }
    }
  }
});

test('the icebreaker sails bow first, turning only by the quays, and slowly enough to be gentle', () => {
  const ship = icebreaker();
  const from = inland(south.quay, 30);
  const remove = addFloatingDeck({ height: (x, z) => deckHeight(ship, x, z) });
  try {
    const car = vehicleAt('offroader', from.x, from.z, south.quay.dock.heading);
    const across = cruise =>
      sail(ship, {
        car,
        done: () => ship.phase === 'docked' && !isCarrying(ship) && ship.time > 0 && ship.at === ship.to && started,
        seconds: 300,
        cruise,
        watch: () => {
          started ||= isCarrying(ship);
          if (ship.phase !== 'sailing') return;
          const p = lane.at(ship.s);
          const bow = -Math.sin(ship.heading) * p.dx - Math.cos(ship.heading) * p.dz;
          const on = Math.min(ship.s, lane.length - ship.s);
          if (on > 172) assert.ok(bow * Math.sign(ship.speed) > 0.99, `its bow ahead ${ship.s.toFixed(0)} m along`);
          const turned = Math.abs(Math.atan2(Math.sin(ship.heading - before), Math.cos(ship.heading - before))) / STEP;
          before = ship.heading;
          turning = Math.max(turning, turned);
        },
      });
    let [started, before, turning] = [false, ship.heading, 0];
    across(true);
    assert.equal(ship.at, 1);
    // Still aboard, it is taken back.
    started = false;
    across(false);
    assert.equal(ship.at, 0);
    assert.ok(turning < 0.18, `never turning faster than ${turning.toFixed(2)} rad a second`);
  } finally {
    remove();
  }
});

test('the icebreaker never leaves without the car, and is on the car’s side of the water wherever the car turns up', () => {
  const ship = icebreaker();
  const quayside = inland(south.quay, 12);
  sailWithout(ship, { state: { ...quayside, heading: 0, speed: 0 } }, () => false, 150);
  assert.ok(lying(ship, 0), 'waiting while a car stands on the quay');
  sailWithout(ship, { state: { x: 0, z: 0, heading: 0, speed: 0 } }, () => false, 200);
  assert.ok(lying(ship, 0), 'waiting while the car is far away');
  // Put down on the northern shore from the map, the car finds it there.
  const shore = north.loop.at(180);
  const came = sailWithout(ship, { state: { x: shore.x, z: shore.z, heading: 0, speed: 0 } }, () => lying(ship, 1));
  assert.ok(came < 2 && quayEnd(ship) === 1, 'at the northern quay at once, its stern to it');
});

test('cracks run ahead of the bow, the plates break loose, tip and are pushed aside, never into the hull, and freeze over again behind it', () => {
  const group = new THREE.Group();
  const ice = runToEnd(seaIceSlices(group));
  const hull = { s: 0, speed: 0 };
  const at = (s, speed, seconds) => {
    const p = lane.at(s);
    Object.assign(hull, { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz), s, speed });
    for (let t = 0; t < seconds; t += STEP) ice.update(STEP, hull, hull);
  };
  at(0, 0, 200);
  const calm = ice.getState();
  assert.ok(calm.plates > 1000 && calm.live > 500);
  let s = 0;
  let tipped = 0;
  const out = new Float32Array(400);
  for (let frame = 0; s < 420; frame++) {
    s += 8 * STEP;
    at(s, 8, STEP / 2);
    if (frame % 90 || s < 60) continue;
    const ship = { x: hull.x, z: hull.z, sin: Math.sin(hull.heading), cos: Math.cos(hull.heading) };
    let ahead = 0;
    for (const plate of ice.plates) {
      const [dx, dz] = [plate.x - ship.x, plate.z - ship.z];
      const fore = -(dx * ship.sin + dz * ship.cos);
      if (Math.abs(fore) > 75 || Math.abs(dx) + Math.abs(dz) > 110) continue;
      if (fore > ICE_HULL.halfLength + 6 && plate.edges.some(edge => edge.open > 0.03)) ahead++;
      tipped = Math.max(tipped, Math.hypot(plate.tx, plate.tz));
      placePlate(plate, out, 0, ship);
      // Its rim, corner by corner and half way between them, wherever it shows by the ship's side.
      const n = plate.outline.length;
      const rim = k => [0, 1, 2].map(axis => out[(1 + (k % n)) * 3 + axis]);
      for (let k = 0; k < n; k++) {
        const [a, b] = [rim(k), rim(k + 1)];
        for (const t of [0, 0.5]) {
          const [x, y, z] = [0, 1, 2].map(axis => a[axis] + (b[axis] - a[axis]) * t);
          if (y < -0.3) continue;
          const along = -((x - ship.x) * ship.sin + (z - ship.z) * ship.cos);
          const across = Math.abs((x - ship.x) * ship.cos - (z - ship.z) * ship.sin);
          const inside = hullAt(along) - across;
          // Under the bow the stem goes over them, and they never come up through the deck there.
          if (along > 22) assert.ok(inside <= 0 || y < ICE_HULL.deck - 0.4, `${y.toFixed(2)} up at the bow`);
          else
            assert.ok(inside < 0.2, `${inside.toFixed(2)} m into the hull, ${along.toFixed(1)} m ahead of its middle`);
        }
      }
    }
    assert.ok(ahead > 5, `cracks ahead of the bow ${s.toFixed(0)} m along`);
  }
  assert.ok(tipped > 0.2, 'some of them tip well up');
  assert.ok(ice.getState().loose > 150, 'a channel of broken ice behind it');
  // The ship gone, it freezes over within a minute and a half or so.
  at(lane.length, 0, 170);
  const early = ice.plates.filter(plate => plate.s > 60 && plate.s < 420);
  assert.equal(early.filter(plate => plate.loose || !plate.still).length, 0, 'whole again');
  assert.ok(FREEBOARD < ICE_HULL.deck - 0.5, 'the deck well over the ice');
});

const looking = new THREE.Frustum();
const placed = new THREE.Matrix4();
/** What of `objects` and the landmarks is drawn from `eye` looking at `at`, as the game leaves out what can't be seen. */
function drawnFrom(eye, at, objects = []) {
  const camera = new THREE.PerspectiveCamera(58, 1180 / 820, 0.5, 6000);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(at.x, at.y, at.z);
  camera.updateMatrixWorld();
  lookOverHills(eye);
  lookThroughHaze(0.0012, camera);
  landmarks.show(camera);
  const lost = [];
  for (const group of objects) if (group.isGroup && group.visible) findLostInHaze(group, lost);
  landmarks.findLostInHaze(lost);
  looking.setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  return object => object.visible && !lost.includes(object) && looking.intersectsObject(object);
}

const ICY = ['seaice', 'farice', 'iceharbour', 'iceshore', 'glacier', 'arcticwild'];
/** The ferries in a world of their own, with the model of the icebreaker as `ship`. */
function shipInView(at) {
  const world = new THREE.Group();
  const ferries = createFerries(world, { onHorn: () => {} });
  ferries.dock(at);
  ferries.update(STEP, { listener: south.quay });
  const hull = ferries.icebreaker;
  return { ferries, hull, ship: world.children.find(o => o.position.x === hull.x && o.position.z === hull.z) };
}
/** Every mesh of the frozen sea and of the ship that may be in the picture, each with its name. */
function* icyMeshes(ship) {
  const meshes = [];
  for (const name of ICY) landmarks.places[name].group.traverseVisible(o => o.isMesh && meshes.push([name, o]));
  ship.traverseVisible(o => o.isMesh && meshes.push(['ship', o]));
  yield* meshes;
}

test('nothing of the frozen sea is in the picture where the game starts', () => {
  for (const at of [6, 7]) {
    const { ship } = shipInView(at);
    ship.updateMatrixWorld(true);
    const eye = { x: 0, y: drivingHeight(0, 0) + 6, z: 0 };
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      const drawn = drawnFrom(eye, { x: Math.sin(angle) * 100, y: eye.y - 4, z: Math.cos(angle) * 100 }, [ship]);
      const seen = [...icyMeshes(ship)].filter(
        ([name, mesh]) => (landmarks.places[name]?.shown ?? true) && drawn(mesh),
      );
      assert.deepEqual(
        seen.map(([name]) => name),
        [],
        `way ${k}, the ship at ${at}`,
      );
    }
  }
});

test('nothing of the ice, the ship or the animals is left out of the picture while it can be seen, from the deck or from up in the air', () => {
  const point = new THREE.Vector3();
  const up = (x, z, height) => ({ x, y: Math.max(drivingHeight(x, z), level) + height, z });
  const middle = lane.at(lane.length / 2);
  for (const [at, eyes] of [
    [6, [up(south.quay.x, south.quay.z, 14), up(1210, -360, 9), up(1210, -360, 40), up(1180, 420, 40)]],
    [7, [up(north.quay.x, north.quay.z, 14), up(north.lookout.x, north.lookout.z, 7), up(middle.x, middle.z, 30)]],
    [7, [up(middle.x - 300, middle.z, 120), up(ROCKTOWN.square.x, ROCKTOWN.square.z, 25)]],
  ]) {
    const { ship } = shipInView(at);
    ship.updateMatrixWorld(true);
    for (const eye of eyes) {
      let seen = 0;
      for (let k = 0; k < 8; k++) {
        const angle = (k / 8) * Math.PI * 2;
        const drawn = drawnFrom(
          eye,
          { x: eye.x + Math.sin(angle) * 100, y: eye.y - 12, z: eye.z + Math.cos(angle) * 100 },
          [ship],
        );
        for (const [name, mesh] of icyMeshes(ship)) {
          // The animals are too small to be made out from as far as the rest.
          const far = name === 'arcticwild' ? 380 : 850;
          const place = landmarks.places[name];
          if ((place?.shown ?? true) && drawn(mesh)) continue;
          const { position } = mesh.geometry.attributes;
          for (let i = 0; i < position.count; i += Math.ceil(position.count / 40)) {
            if (mesh.isInstancedMesh) (mesh.getMatrixAt(i % mesh.count, placed), point.setFromMatrixPosition(placed));
            else point.fromBufferAttribute(position, i);
            point.applyMatrix4(mesh.matrixWorld);
            const distance = point.distanceTo(eye);
            if (distance > far || !looking.containsPoint(point)) continue;
            let hidden = false;
            for (let d = 4; d < distance - 4 && !hidden; d += 4) {
              const t = d / distance;
              const [x, z] = [eye.x + (point.x - eye.x) * t, eye.z + (point.z - eye.z) * t];
              hidden = terrainHeight(x, z) > eye.y + (point.y - eye.y) * t;
            }
            assert.ok(
              hidden,
              `${name} left out from ${eye.x.toFixed(0)}, ${eye.z.toFixed(0)}, ${distance.toFixed(0)} m off`,
            );
          }
        }
        for (const [name, mesh] of icyMeshes(ship)) if ((landmarks.places[name]?.shown ?? true) && drawn(mesh)) seen++;
      }
      assert.ok(seen > 0, `some of it is seen from ${eye.x.toFixed(0)}, ${eye.z.toFixed(0)}`);
    }
  }
});

test('while they can be seen from the deck or from far off, the ship, the ice round her and the animals move every frame', () => {
  const { ferries, hull, ship } = shipInView(6);
  const car = { x: 0, z: 0, heading: 0, speed: 0 };
  // The car goes along, standing on the foredeck.
  const aboard = () => Object.assign(car, toWorld(hull, 0, -20), { heading: hull.heading });
  const camera = new THREE.PerspectiveCamera(58, 1180 / 820, 0.5, 6000);
  const ice = () =>
    landmarks.places.seaice.group.children
      .filter(o => o.name === 'ice')
      .map(o => o.geometry.attributes.position.version);
  const heads = () => {
    const list = [];
    landmarks.places.arcticwild.group.traverse(o => {
      if (o.isInstancedMesh) list.push(o.instanceMatrix.array);
      // The seals and the walruses lie still but for their heads, which are in the shape itself.
      else if (o.geometry?.attributes.position.usage === THREE.DynamicDrawUsage)
        list.push(o.geometry.attributes.position.array);
    });
    return list.flatMap(array => [...array]);
  };
  const broken = [];
  let gone = 0;
  let clock = 0;
  const step = () => {
    aboard();
    clock += STEP;
    ferries.update(STEP, { player: car, corners: [car], listener: camera.position });
    landmarks.update(STEP, 0, {
      player: car,
      icebreaker: hull,
      onIceBreak: (distance, size) => broken.push({ clock, distance, size }),
    });
  };
  const looks = {
    deck: () => [toWorld(hull, 0, 6), 16, toWorld(hull, 0, -60)],
    air: () => [{ x: hull.x - 380, z: hull.z + 60 }, 70, hull],
  };
  while (hull.s < 150 && clock < 120) {
    camera.position.set(hull.x, level + 20, hull.z);
    landmarks.show(camera);
    step();
  }
  assert.ok(hull.speed > 5, 'she is on her way');
  for (const [name, look] of Object.entries(looks)) {
    let [still, idle, asleep] = [0, 0, 0];
    for (let k = 0; k < 120; k++) {
      const [eye, height, at] = look();
      camera.position.set(eye.x, level + height, eye.z);
      camera.lookAt(at.x, level, at.z);
      lookOverHills(camera.position);
      landmarks.show(camera);
      const [was, x, z, before] = [ice(), hull.x, hull.z, k % 10 ? null : heads()];
      step();
      if (Math.hypot(hull.x - x, hull.z - z) < 0.01 || ship.position.x !== hull.x) still++;
      if (ice().every((version, i) => version === was[i])) idle++;
      if (!landmarks.places.seaice.shown) gone++;
      const { shown, awake } = landmarks.places.arcticwild;
      if (before && shown && awake && heads().every((v, i) => v === before[i])) asleep++;
    }
    assert.deepEqual([name, still, idle, asleep], [name, 0, 0, 0]);
  }
  assert.equal(gone, 0);
  // What is heard breaking is what broke by the bow just then.
  assert.ok(broken.length > 20, `${broken.length} floes broke`);
  // Turning by the quay, her sides break a few as well.
  for (const { distance, size } of broken) assert.ok(distance < 52 && size > 1 && size < 16, `${distance}, ${size}`);
  assert.ok(broken.filter(({ distance }) => distance < 25).length > broken.length * 0.8);
});
