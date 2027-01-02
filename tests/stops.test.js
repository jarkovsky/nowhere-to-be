import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STAYS, createCamp, stepCamp } from '../src/core/camping.js';
import * as cargoing from '../src/core/cargo.js';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { CRUISE_SPEEDS } from '../src/core/driving.js';
import * as fighting from '../src/core/fires.js';
import * as hitching from '../src/core/hitch.js';
import { angleDelta, clamp, createRandom } from '../src/core/math.js';
import { ANSWER, createParkUp, guided as parkedInput, stepParkUp } from '../src/core/parkup.js';
import * as filling from '../src/core/refuel.js';
import { createRide, fitRide, placeRide, stepRide } from '../src/core/ride.js';
import { clearAhead, createStops as createHelp, guideToStop, routeTo, wayOut } from '../src/core/stops.js';
import * as towing from '../src/core/towhome.js';
import * as lifting from '../src/core/wheellift.js';
import { createCar } from '../src/vehicles/car.js';
import { FIRE_MARKS } from '../src/ui/mapart.js';
import { arrivalAt, nearestWay } from '../src/world/arrival.js';
import { BASES } from '../src/world/bases.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { createFerry } from '../src/world/ferry.js';
import { FAR_LANDS } from '../src/world/farlands.js';
import { FIRE_SPOTS } from '../src/world/firespots.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { CARGO_SITES, PUMPS, TRAILERS } from '../src/world/layout.js';
import { headingOf } from '../src/world/path.js';
import { bayOf } from '../src/world/pumps.js';
import { WORKSHOPS } from '../src/world/rescuespots.js';
import { buildScenery } from '../src/world/scenery.js';
import { createStops } from '../src/world/stops.js';
import { isDriveable, onDeck, waterDepth } from '../src/world/terrain.js';
import { SCRAPYARD, TOW_JOBS, TOW_WORKSHOPS } from '../src/world/towspots.js';

const STEP = 1 / 60;
const facing = heading => ({ x: -Math.sin(heading), z: -Math.cos(heading) });
/** What a touch player's controls give: always on cruise, steering by tilt. */
const touch = (cruiseSpeed, steer = 0) => ({
  forward: false,
  backward: false,
  left: false,
  right: false,
  brake: false,
  cruise: true,
  cruiseSpeed,
  steer,
});
const SIZE = { front: 2.1, back: 2.1, half: 1 };

// --- The help on its own, on open ground ----------------------------------------------------

const open = () => true;
/** Drives a simple car over open ground, helped towards `places`, for `seconds`. */
function roll(places, car, inputAt, { seconds = 12, clear = open, passing } = {}) {
  const help = createHelp();
  const seen = [];
  car = { speed: 6, size: SIZE, ...car };
  for (let t = 0; t < seconds; t += STEP) {
    const input = guideToStop(help, inputAt(t, car), car, STEP, { places, clear, passing });
    const wanted = input.brake ? 0 : input.backward ? -3 : input.cruise ? input.cruiseSpeed : input.forward ? 15 : 0;
    car.speed += clamp(wanted - car.speed, -4 * STEP, 3 * STEP);
    hitching.easeDown(car, help.cap, STEP);
    car.heading += (car.speed * Math.tan(0.5 * clamp(input.steer, -1, 1)) * STEP) / 2.5;
    const f = facing(car.heading);
    car.x += f.x * car.speed * STEP;
    car.z += f.z * car.speed * STEP;
    seen.push({ t, x: car.x, z: car.z, speed: car.speed, place: help.place?.id ?? null, arrived: help.arrived });
  }
  return seen;
}
const ring = { id: 'ring', x: 0, z: 0, radius: 4 };

test('heading only roughly for a place, on cruise or with the pedal held, the car is drawn in to it and stops', () => {
  for (const speed of CRUISE_SPEEDS)
    for (const x of [-6, -2, 3, 6]) {
      const seen = roll([ring], { x, z: 45, heading: 0, speed }, () => touch(speed));
      const stopped = seen.find(at => at.arrived && at.speed < 0.1);
      assert.ok(stopped, `${speed} m/s, ${x} m off`);
      assert.ok(Math.hypot(stopped.x, stopped.z) < 1.5, `near its middle from ${x} m off`);
    }
  const held = roll([ring], { x: 4, z: 45, heading: 0, speed: 10 }, () => ({
    ...touch(6),
    cruise: false,
    forward: true,
  }));
  assert.ok(held.some(at => at.arrived && at.speed < 0.1));
});

test('heading well past a place, or away from it, the car is left alone', () => {
  for (const car of [
    { x: 9, z: 40, heading: 0 },
    { x: 0, z: 30, heading: Math.PI },
  ])
    assert.ok(roll([ring], car, () => touch(6)).every(at => at.place === null));
  // Going by on a road, it is left alone too.
  const by = roll([ring], { x: 3, z: 40, heading: 0 }, () => touch(6), { passing: () => true });
  assert.ok(by.every(at => at.place === null && at.speed > 5.9));
});

test('a gentle place only slows a car whose own way goes through it, never steers it, and lets go at once', () => {
  const soft = { ...ring, id: 'soft', heading: 0, creep: 1.4, gentle: true };
  for (const speed of CRUISE_SPEEDS) {
    // Going through it, it is slowed over the last metres and rolls on, straight as it was going.
    const seen = roll([soft], { x: 2.5, z: 45, heading: 0, speed }, () => touch(speed));
    assert.ok(seen.every(at => Math.abs(at.x - 2.5) < 1e-6));
    const taken = seen.find(at => at.place);
    assert.ok(taken && Math.hypot(taken.x, taken.z) < 15.5, `${speed} m/s: from no further off than that`);
    assert.ok(
      seen.some(at => Math.hypot(at.x, at.z) < 4 && at.speed < 2.5),
      `${speed} m/s: slow in the ring`,
    );
    // Aimed beside it, or across it, it drives by as if nothing were there.
    for (const car of [
      { x: 4, z: 45, heading: 0 },
      { x: 45 * Math.sin(0.7), z: 45 * Math.cos(0.7), heading: 0.7 },
    ])
      assert.ok(
        roll([soft], { ...car, speed }, () => touch(speed)).every(at => at.place === null && at.speed > speed - 0.1),
        `${speed} m/s, ${car.x.toFixed(1)} m aside`,
      );
  }
  // A turn of the wheel the other way is enough to be let go.
  const off = roll([soft], { x: 1.5, z: 30, heading: 0 }, (t, car) => touch(6, car.z < 9 ? -0.4 : 0), { seconds: 7 });
  const from = off.findIndex(at => at.z < 9);
  assert.ok(off.slice(from + 30).every(at => at.place === null));
});

test('steering clearly away, the brake pedal held or the pedal pressed again calls the help off, for good until it has been away', () => {
  const start = { x: 3, z: 26, heading: 0 };
  const calls = {
    'steering away': t => touch(6, t > 2 ? -1 : 0),
    'the pedal pressed': t => ({ ...touch(6), forward: t > 2 && t < 4 }),
  };
  for (const [name, inputAt] of Object.entries(calls)) {
    const seen = roll([ring], { ...start }, inputAt, { seconds: 6 });
    assert.ok(
      seen.some(at => at.place),
      `${name}: drawn in at first`,
    );
    const off = seen.findIndex((at, k) => k > 0 && seen[k - 1].place && !at.place);
    assert.ok(off > 0 && seen[off].t < 3.2, `${name}: let go soon`);
    assert.ok(
      seen.slice(off).every(at => !at.place),
      `${name}: and not caught again`,
    );
  }
  // Braking is the driver's own: the car stops where it is.
  const braked = roll([ring], { ...start }, t => (t > 2 ? { ...touch(6), cruise: false, brake: true } : touch(6)));
  assert.ok(Math.abs(braked.at(-1).speed) < 0.01 && braked.at(-1).z > 7);
});

test('something in the way is driven round, and where there is no way the car is left alone', () => {
  const post = { x: 0, z: 9, radius: 1.4 };
  const clear = (a, b, half) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5);
    for (let k = 0; k <= steps; k++) {
      const [x, z] = [a.x + ((b.x - a.x) * k) / steps, a.z + ((b.z - a.z) * k) / steps];
      if (penetration(x, z, half, post)) return false;
    }
    return true;
  };
  const car = { x: 0, z: 30, heading: 0, speed: 6, size: SIZE };
  assert.equal(routeTo(ring, car, clear).length, 2);
  assert.equal(
    routeTo(ring, car, () => false),
    null,
  );
  const seen = roll([ring], { x: 0, z: 34, heading: 0 }, () => touch(6), { clear });
  assert.ok(seen.some(at => at.arrived));
  assert.ok(seen.every(at => Math.hypot(at.x - post.x, at.z - post.z) > post.radius + 0.7));
});

test('stood with its nose to a wall, the car can back out to where the way ahead is clear', () => {
  const wall = { x: 0, z: -4, halfX: 30, halfZ: 1, rotation: 0, radius: 0 };
  const clear = (a, b, half) => {
    for (let k = 0; k <= 30; k++) {
      const [x, z] = [a.x + ((b.x - a.x) * k) / 30, a.z + ((b.z - a.z) * k) / 30];
      if (penetration(x, z, half, wall)) return false;
    }
    return true;
  };
  const car = { x: 0, z: 0, heading: 0.3, speed: 0, size: SIZE };
  assert.equal(clearAhead(car, clear), false);
  const way = wayOut(car, clear);
  assert.ok(way && way.left <= 15, 'there is a way out');
  assert.ok(clearAhead({ ...car, heading: Math.PI }, clear));
});

// --- Every place there is, in the world as it is ----------------------------------------------

const scene = new THREE.Scene();
const obstacles = [...buildScenery(scene).obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);
// The fire engine is the player's, so the village's own is out.
landmarks.setResponder('fireengine', null);
const car = createCar({ mud: false, headlight: false });
const ferry = createFerry(scene, { onHorn() {} });
const back = () => car.mounts.hitch[2];
const pose = s => ({ x: s.x, z: s.z, heading: s.heading, speed: s.speed, back: back() });
const nothing = () => [];
const SOFT = { eased: false };

/**
 * One kind of place each: `vehicle` that wants it, and `spots`, each { id, x, z, heading } with
 * `make(state)` giving what is there afresh: `sets` for the help, `step(state, input)`, whether it
 * is `done`, and what the car is held or slowed by.
 */
const KINDS = {
  trailer: {
    vehicle: 'offroader',
    aimed: { aside: 3, turn: 0.2 },
    spots: TRAILERS.map(spec => ({
      id: spec.id,
      ...hitching.ringAt(spec.bay, 2.2),
      heading: spec.bay.heading,
      make() {
        const set = hitching.createTrailerSet([spec]);
        return {
          sets: () => ({ trailers: set }),
          solids: () => hitching.standing(set).flatMap(e => hitching.circlesOf(e, [1.8, 3.1, 4.4], 1.15)),
          step: s => hitching.stepTrailers(set, STEP, pose(s), SOFT),
          done: () => set.towing !== null,
        };
      },
    })),
  },
  delivery: {
    vehicle: 'offroader',
    aimed: { aside: 3, turn: 0.2 },
    spots: TRAILERS.filter(spec => spec.delivery).map(spec => ({
      id: spec.id,
      x: spec.delivery.stops[0].x,
      z: spec.delivery.stops[0].z,
      make() {
        const set = hitching.createTrailerSet(TRAILERS);
        const entity = set.entities.find(e => e.spec === spec);
        Object.assign(entity, { status: 'hitched', link: 1, home: false });
        set.towing = entity;
        return {
          sets: () => ({ trailers: set }),
          step: s => hitching.stepTrailers(set, STEP, pose(s), SOFT),
          done: () => entity.delivered,
        };
      },
    })),
  },
  load: {
    vehicle: 'pickup',
    spots: CARGO_SITES.filter(site => site.kind !== 'digger').map(site => ({
      id: site.id,
      x: site.stop.x,
      z: site.stop.z,
      make() {
        const cargo = cargoing.createCargo(CARGO_SITES);
        const bed = { load: null, area: { width: 1.7, length: 2.6, height: 1.2, sides: 0.5 }, place: null };
        const about = [{ x: site.stock.x, z: site.stock.z, radius: 1.2 }];
        if (site.machine) about.push({ x: site.machine.x, z: site.machine.z, radius: 1.6 });
        return {
          sets: () => ({ cargo, carriers: [bed] }),
          solids: () => about,
          step: s => cargoing.stepCargo(cargo, STEP, s, [bed], SOFT),
          done: () => cargoing.holding(cargo),
        };
      },
    })),
  },
  'workshop with a tow truck': {
    vehicle: 'towtruck',
    spots: [...TOW_WORKSHOPS, SCRAPYARD.ring].map(bay => ({
      id: bay.id,
      x: bay.x,
      z: bay.z,
      make(state) {
        const size = { front: 2.2, back: 2.1, frontAxle: 1.3, backAxle: 1.3, half: 0.95 };
        const set = lifting.createJobs(TOW_JOBS.map(job => ({ ...job, size })));
        const job = set.jobs.find(j => (bay.scrap ? j.kind === 'scrap' : j.kind === 'mend' && !j.spec.heavy));
        const cradle = car.spec.lift.cradle[1];
        lifting.putOnLift(set, job, state, cradle);
        const options = { cradle, hook: car.spec.boom.hook[2], workshops: TOW_WORKSHOPS, scrapyards: [SCRAPYARD.ring] };
        return {
          sets: () => ({ jobs: set }),
          step: s => lifting.stepJobs(set, STEP, s, { ...options, ...SOFT }),
          done: () => Boolean(job.delivered),
        };
      },
    })),
  },
  'workshop with a rope': {
    vehicle: 'offroader',
    spots: WORKSHOPS.map(bay => ({
      id: bay.id,
      x: bay.x,
      z: bay.z,
      make(state) {
        const f = facing(state.heading);
        const spot = { x: state.x - f.x * 9, z: state.z - f.z * 9, heading: state.heading };
        const tow = towing.createTow({ spot, front: 2.2, wheelbase: 2.6, workshops: WORKSHOPS });
        return {
          sets: () => ({ tow: tow.phase === 'towed' ? tow.bay : null }),
          step: s => towing.stepTow(tow, s, hitching.ballOf(s, back()), STEP),
          done: () => tow.phase === 'arriving' || tow.phase === 'parked',
        };
      },
    })),
  },
  fire: {
    vehicle: 'fireengine',
    spots: FIRE_SPOTS.map(spot => ({
      id: spot.id,
      x: spot.ring.x,
      z: spot.ring.z,
      make() {
        const set = fighting.createFires(FIRE_SPOTS, { burning: 99 });
        return {
          sets: () => ({ fires: set }),
          solids: () => [{ x: spot.x, z: spot.z, radius: 1.6 }],
          step: s => fighting.stepFires(set, STEP, s, SOFT),
          done: () => set.held,
        };
      },
    })),
  },
  pump: {
    vehicle: 'shorty',
    spots: PUMPS.map(entry => {
      const bay = bayOf(entry);
      return {
        id: entry.id,
        x: bay.x,
        z: bay.z,
        make() {
          const refuel = filling.createRefuel();
          return {
            sets: () => ({ pumps: [{ bay, refuel }] }),
            step: s => filling.stepRefuel(refuel, STEP, { car: s, bay }),
            done: () => filling.holding(refuel),
          };
        },
      };
    }),
  },
  // What stands at one is only there with its land: the lands' own tests drive in among it (campWorks in farland.js).
  camp: {
    vehicle: 'offroader',
    spots: FAR_LANDS.filter(land => land.campsite).map(({ id, campsite: { x, z, heading } }) => ({
      id: `camp ${id}`,
      x,
      z,
      heading,
      make() {
        const camp = createCamp();
        return {
          sets: () => ({ camps: [{ id, x, z, radius: 5, stays: STAYS }] }),
          step: s => stepCamp(camp, STEP, Math.hypot(s.x - x, s.z - z), s.speed),
          done: () => camp.wanted,
        };
      },
    })),
  },
  base: {
    vehicle: null,
    spots: BASES.map(base => ({
      id: base.vehicles[0],
      vehicle: base.vehicles[0],
      x: base.x,
      z: base.z,
      make() {
        const park = createParkUp(BASES);
        return {
          park,
          sets: () => ({ park, vehicle: base.vehicles[0] }),
          step: (s, input) => stepParkUp(park, base.vehicles[0], s, STEP, input),
          guide: input => parkedInput(park, input),
          held: () => park.parked !== null,
          done: () => park.parked !== null,
        };
      },
    })),
  },
  ferry: {
    vehicle: 'offroader',
    spots: [0, 1, 2, 3, 4, 5].map(at => {
      ferry.dock(at);
      const state = ferry.getState();
      const { x, z, heading, quayEnd } = at < 2 ? state : at < 4 ? state.island : state.gorge;
      // Where the quay begins, before the ramp.
      const out = quayEnd * ((at < 2 ? 22 : at < 4 ? 16 : 9) + 13);
      return {
        id: `quay ${at}`,
        x: x + Math.sin(heading) * out,
        z: z + Math.cos(heading) * out,
        heading: heading + (quayEnd > 0 ? 0 : Math.PI),
        make() {
          ferry.dock(at);
          return {
            sets: () => ({ deck: ferry.deck() }),
            solids: () => ferry.colliders,
            step(s) {
              const { front, back: rear, half } = car.size;
              const f = facing(s.heading);
              const corners = [front, -rear].flatMap(along =>
                [half, -half].map(side => ({ x: s.x + f.x * along - f.z * side, z: s.z + f.z * along + f.x * side })),
              );
              ferry.update(STEP, { player: s, corners, listener: s });
            },
            done: () => ferry.holding(),
          };
        },
      };
    }),
  },
};

/** Drives from `start` at `speed` on cruise with `steer(state, t)`, until the place has what it wants. */
function drive(kind, spot, start, speed, steer, seconds = 30) {
  const vehicle = spot.vehicle ?? kind.vehicle;
  car.customize('orange', [], vehicle);
  const ride = placeRide(fitRide(createRide(start), vehicle, car.spec.wheels, car.size), start);
  const { state } = ride;
  const f = facing(start.heading);
  Object.assign(state, { vx: f.x * speed, vz: f.z * speed, speed });
  const made = spot.make(state);
  const solids = made.solids ?? nothing;
  const dynamic = [];
  const world = createDrivingWorld(state, {
    obstacles: solid,
    dynamic,
    cropAt: landmarks.cropAt,
    paved: landmarks.tarmacAt,
  });
  const stops = createStops(solid);
  const step = t => {
    const raw = touch(speed, steer(state, t));
    dynamic.splice(0, dynamic.length, ...solids());
    const held = made.held?.() ?? false;
    const input = stops.guide(made.guide?.(raw) ?? raw, state, STEP, {
      ...made.sets(),
      back: back(),
      size: car.size,
      solids: solids(),
      held,
    });
    stepRide(ride, input, STEP, world);
    made.step(state, raw);
    hitching.easeDown(state, Math.min(stops.cap(), held ? 0 : Infinity), STEP);
  };
  let t = 0;
  while (t < seconds && !made.done()) step((t += STEP));
  return { done: made.done(), state, made, step, stops };
}

/** Whether a circle at (x, z) is on dry ground clear of everything. */
function free(x, z, about) {
  if (!isDriveable(x, z) || (waterDepth(x, z) > 0.3 && !onDeck(x, z))) return false;
  const solids = [...solid.near(x, z, 2), ...about];
  return solids.every(obstacle => obstacle.climb !== undefined || !penetration(x, z, 1.4, obstacle));
}
const alongWay = ({ x, z }, heading) => {
  const way = nearestWay(x, z);
  const turned = Math.abs(angleDelta(heading, headingOf(way.sample.dx, way.sample.dz)));
  return way.distance < 3.2 && Math.min(turned, Math.PI - turned) < 0.25;
};

test('a clumsy driver on cruise, metres off and up to forty degrees out, makes it happen at every kind of place, and one who aims for a trailer hitches it', () => {
  const random = createRandom(4021);
  for (const [name, kind] of Object.entries(KINDS)) {
    // How far aside and how far out in heading: little for a trailer, which the driver has to steer to.
    const most = kind.aimed ?? { aside: 6.5, turn: 0.7 };
    for (const speed of CRUISE_SPEEDS) {
      let runs = 0;
      const missed = [];
      for (const spot of kind.spots) {
        car.customize('orange', [], spot.vehicle ?? kind.vehicle);
        const about = spot.make({ x: spot.x, z: spot.z, heading: 0, speed: 0 }).solids?.() ?? [];
        for (let found = 0, tries = 0; found < 3 && tries < 200; tries++) {
          // Where a place has a heading, up to 40 degrees off it, and any other from any side.
          const heading = (spot.heading ?? random() * Math.PI * 2) + (random() * 2 - 1) * most.turn;
          const aside = (random() * 2 - 1) * most.aside;
          const from = 20 + speed * 1.6;
          const f = facing(heading);
          const at = d => ({ x: spot.x - f.x * d - f.z * aside, z: spot.z - f.z * d + f.x * aside });
          let room = !alongWay(at(12), heading) && !alongWay(at(from * 0.6), heading);
          for (let d = from; d > 5 && room; d--) room = free(at(d).x, at(d).z, d > 9 ? [] : about);
          if (!room) continue;
          found++;
          runs++;
          const wobble = 0.05 + random() * 0.1;
          const steer = (s, t) => clamp(angleDelta(s.heading, heading), -0.4, 0.4) + wobble * Math.sin(t * 2);
          const result = drive(kind, spot, { ...at(from), heading }, speed, steer);
          if (!result.done) missed.push(`${spot.id} from ${aside.toFixed(1)} m aside`);
        }
      }
      assert.ok(runs >= kind.spots.length, `${name}: ${runs} drives`);
      assert.ok(missed.length <= Math.max(1, runs * 0.07), `${name} at ${speed} m/s, of ${runs}: ${missed.join(', ')}`);
    }
  }
});

test('tapped on the map, each fire has the fire engine near it and facing it, and on cruise it goes and puts it out', () => {
  car.customize('orange', [], KINDS.fire.vehicle);
  const missed = [];
  for (const [index, spot] of KINDS.fire.spots.entries()) {
    const start = arrivalAt(FIRE_MARKS[index]);
    assert.ok(nearestWay(start.x, start.z).distance < 1, `${spot.id}: on a road or track`);
    const far = Math.hypot(start.x - spot.x, start.z - spot.z);
    assert.ok(far < 45, `${spot.id}: ${far.toFixed(0)} m from its ring`);
    for (const speed of CRUISE_SPEEDS) {
      const { done, state } = drive(KINDS.fire, spot, start, speed, () => 0, 20);
      const off = Math.hypot(state.x - spot.x, state.z - spot.z);
      if (!done || off > fighting.RING) missed.push(`${spot.id} at ${speed} m/s: ${off.toFixed(1)} m from its ring`);
    }
  }
  assert.deepEqual(missed, []);
});

test('driving by on the road or track beside a place never sets it off, nor slows the car', () => {
  const caught = [];
  for (const [name, kind] of Object.entries(KINDS)) {
    if (name === 'ferry') continue;
    for (const spot of kind.spots) {
      const { path, s: beside, distance } = nearestWay(spot.x, spot.z);
      if (distance > 30) continue;
      for (const way of [1, -1])
        for (const aside of [0, 1, -1]) {
          const from = beside - way * 45;
          const to = beside + way * 25;
          if (!path.closed && (Math.min(from, to) < 0 || Math.max(from, to) > path.length)) continue;
          const p = path.offset(from, aside);
          const start = { x: p.x, z: p.z, heading: headingOf(p.dx * way, p.dz * way) };
          const steer = s => {
            const ahead = path.offset(path.nearest(s.x, s.z).s + way * (4 + s.speed * 0.7), aside);
            return clamp(angleDelta(s.heading, headingOf(ahead.x - s.x, ahead.z - s.z)) * 2.5, -1, 1);
          };
          const { done, stops } = drive(kind, spot, start, CRUISE_SPEEDS[1], steer, 8);
          // Past this one, where the way ends at another, that one may well have it.
          if (done || stops.getState().place === spot.id)
            caught.push(`${name} ${spot.id} ${way} from ${aside} m to the side`);
        }
    }
  }
  assert.deepEqual(caught, []);
});

test('a first responder driven in on cruise parks, is held while the base answers, and drives on by itself', () => {
  for (const spot of KINDS.base.spots) {
    // In from wherever there is room.
    let start = null;
    for (let k = 0; k < 32 && !start; k++) {
      const heading = (k * Math.PI) / 16;
      const f = facing(heading);
      const at = d => ({ x: spot.x - f.x * d - f.z * 3, z: spot.z - f.z * d + f.x * 3, heading });
      let room = !alongWay(at(18), heading);
      for (let d = 26; d > 3 && room; d--) room = free(at(d).x, at(d).z, []);
      if (room) start = at(26);
    }
    assert.ok(start, `a way in to the ${spot.id}`);
    const { done, state, made, step } = drive(KINDS.base, spot, start, 6, () => 0);
    assert.ok(done, `${spot.id} parks`);
    const at = { x: state.x, z: state.z };
    let held = 0;
    while (made.park.parked && held < 20) step((held += STEP));
    assert.ok(Math.abs(held - ANSWER) < 0.2, `${spot.id} held ${held.toFixed(1)} s`);
    assert.ok(Math.hypot(state.x - at.x, state.z - at.z) < 0.5, 'standing still');
    // One that is driven into is gone on into from there (see firestation.test.js).
    if (BASES.find(base => base.vehicles[0] === spot.id).inside) continue;
    // Away again without touching anything, and not caught again on the way.
    let away = 0;
    for (let t = 0; t < 25 && away < 14; t += STEP) {
      step(t);
      assert.equal(made.park.parked, null, `${spot.id} caught again`);
      away = Math.hypot(state.x - spot.x, state.z - spot.z);
    }
    assert.ok(away >= 14, `${spot.id} got ${away.toFixed(1)} m away`);
  }
});
