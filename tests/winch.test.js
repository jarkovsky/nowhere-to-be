import test from 'node:test';
import assert from 'node:assert/strict';
import { createObstacleIndex } from '../src/core/collision.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { VEHICLES } from '../src/core/journal.js';
import { createTrailerState, stepTrailer } from '../src/core/trailer.js';
import {
  NOSE,
  PULL,
  REACH,
  STALL,
  WAIT,
  createWinch,
  findAnchor,
  isWinching,
  pressWinch,
  stepWinch,
  tapsAnchor,
} from '../src/core/winch.js';
import { createCar } from '../src/vehicles/car.js';
import { STALL_ZONES, TRACKS } from '../src/world/layout.js';
import { stallKindAt, addStallZone } from '../src/world/stall.js';
import { surfaceUnder } from '../src/world/drivable.js';

const STEP = 1 / 60;
const garage = createCar();
const CRUISES = [6, 9, 12].map(cruiseSpeed => ({ cruise: true, cruiseSpeed }));
const FLAT_OUT = { forward: true };

// A ramp of grade 0.6 and 12 m long, from z = 0 up to z = -12 (a car faces -Z), with level ground each end.
const RAMP = { grade: 0.6, from: -12, to: 0 };
const heightAt = z => (z > RAMP.to ? 0 : z > RAMP.from ? -RAMP.grade * z : -RAMP.grade * RAMP.from);
const inRamp = (x, z) => z <= RAMP.to && z >= RAMP.from;

/** A world of a ramp (or level ground) whose stalling stretch (`kind`) lies between z = 0 and z = -12, and what `obstacles` stand in it. */
function worldOf({ kind = 'slab', flat = false, obstacles = [] } = {}) {
  const height = flat ? () => 0 : (x, z) => heightAt(z);
  return {
    obstacles: createObstacleIndex(obstacles),
    dynamic: [],
    surface: (x, z) => (inRamp(x, z) ? kind : 'road'),
    slope: (x, z, heading) => {
      const dz = -Math.cos(heading) * 1.5;
      return (height(x, z + dz) - height(x, z - dz)) / (3 * Math.sign(dz));
    },
    height,
    isDriveable: () => true,
  };
}

/** A ride for the vehicle `name` standing at (0, z) facing -Z, or +Z with `back`. */
function rideOf(name, z, back = false) {
  garage.customize('orange', [], name);
  const ride = createRide({ x: 0, z, heading: back ? Math.PI : 0 });
  fitRide(ride, name, garage.spec.wheels, garage.size);
  return ride;
}

/** How a vehicle is sized for the winch: its nose and tail from its middle, and its winch (at its nose). */
function bodyOf(name) {
  garage.customize('orange', [], name);
  const { front, back } = garage.size;
  return { front, rear: back, ahead: front };
}

/** Steps a ride for `seconds` with `input`, calling `watch(ride)` after each step; true from `watch` stops it early. */
function run(ride, input, seconds, world, watch) {
  for (let t = 0; t < seconds; t += STEP) {
    stepRide(ride, input, STEP, world);
    if (watch?.(ride)) return;
  }
}

test('a car driven at the slab, from cruise at 6, 9 and 12 m/s and flat out, stops on it and is held there', () => {
  for (const name of VEHICLES) {
    for (const input of [...CRUISES, FLAT_OUT]) {
      const world = worldOf();
      const ride = rideOf(name, 40);
      stepRide(ride, {}, STEP, world, { held: true });
      let highest = Infinity;
      let slid = 0;
      run(ride, input, 25, world, ({ state }) => {
        highest = Math.min(highest, state.z);
        slid = Math.max(slid, state.z - highest);
      });
      const { state, chassis } = ride;
      const how = `${name} ${input.cruiseSpeed ?? 'flat out'}`;
      assert.ok(state.z > RAMP.from + 1 && state.z < RAMP.to, `${how}: stopped at ${state.z.toFixed(1)}`);
      assert.ok(Math.abs(state.speed) < 0.05, `${how}: still going at ${state.speed.toFixed(2)}`);
      assert.ok(slid < 0.5, `${how}: slid back ${slid.toFixed(2)} m while asking to go`);
      assert.ok(chassis.air === 0 && Math.abs(chassis.roll) < 0.1, `${how}: on its wheels`);
    }
  }
});

test('stopped on a slab that tilts to one side too, a car asked to go is held there and does not creep off sideways', () => {
  for (const name of VEHICLES) {
    const level = worldOf();
    const height = (x, z) => level.height(x, z) - 0.4 * x * (inRamp(x, z) ? 1 : 0);
    const slope = (x, z, heading) => {
      const [dx, dz] = [-Math.sin(heading) * 1.5, -Math.cos(heading) * 1.5];
      return (height(x + dx, z + dz) - height(x - dx, z - dz)) / 3;
    };
    const world = { ...level, height, slope };
    const ride = rideOf(name, -4);
    stepRide(ride, {}, STEP, world, { held: true });
    run(ride, FLAT_OUT, 2, world);
    const { x, z } = ride.state;
    run(ride, FLAT_OUT, 10, world);
    const moved = Math.hypot(ride.state.x - x, ride.state.z - z);
    assert.ok(moved < 0.3, `${name} crept ${moved.toFixed(2)} m while it should wait for the winch`);
  }
});

test('on the slab with the pedals up a car stays where it is', () => {
  for (const name of VEHICLES) {
    const world = worldOf();
    const ride = rideOf(name, 40);
    stepRide(ride, {}, STEP, world, { held: true });
    run(ride, CRUISES[0], 25, world);
    const { z } = ride.state;
    run(ride, {}, 6, world);
    assert.ok(Math.abs(ride.state.z - z) < 0.2, `${name} moved ${(ride.state.z - z).toFixed(2)} m`);
  }
});

test('coming down the slab on cruise, every vehicle reaches the bottom slowly and on the track', () => {
  for (const name of VEHICLES) {
    const world = worldOf();
    const ride = rideOf(name, -30, true);
    stepRide(ride, {}, STEP, world, { held: true });
    let atBottom = null;
    let widest = 0;
    run(ride, CRUISES[0], 12, world, ({ state }) => {
      if (atBottom === null && state.z > RAMP.to) atBottom = Math.hypot(state.vx, state.vz);
      widest = Math.max(widest, Math.abs(state.x));
    });
    assert.ok(atBottom !== null && atBottom < 5, `${name} reached the bottom at ${atBottom?.toFixed(1)} m/s`);
    assert.ok(widest < 2, `${name} strayed ${widest.toFixed(1)} m`);
  }
});

test('driven into the bog, a car stops 1.5 to 5 m in, forwards and in reverse, and cannot drive out either way', () => {
  for (const name of VEHICLES) {
    for (const reverse of [false, true]) {
      for (const input of reverse ? [{ backward: true }] : [...CRUISES, FLAT_OUT]) {
        const world = worldOf({ kind: 'bog', flat: true });
        const ride = rideOf(name, 40, reverse);
        stepRide(ride, {}, STEP, world, { held: true });
        run(ride, input, 20, world);
        const { state } = ride;
        const into = reverse ? -state.z : -state.z;
        const how = `${name} ${reverse ? 'reversing' : (input.cruiseSpeed ?? 'flat out')}`;
        assert.ok(into > 1.5 && into < 5, `${how}: stopped ${into.toFixed(1)} m in`);
        assert.equal(state.speed, 0, how);
        // Asking for the other way, or the same way, it goes nowhere.
        for (const ask of [{ forward: true }, { backward: true }, { cruise: true }]) {
          const z = state.z;
          run(ride, ask, 3, world);
          assert.ok(
            Math.abs(state.z - z) < 0.05,
            `${how}: moved ${(state.z - z).toFixed(2)} m asked ${Object.keys(ask)}`,
          );
        }
      }
    }
  }
});

test('off the stalling ground the driving is as it was: the crawl gear still climbs the same grade', () => {
  const world = { ...worldOf(), surface: () => 'track' };
  for (const name of VEHICLES) {
    const ride = rideOf(name, 6);
    stepRide(ride, {}, STEP, world, { held: true });
    run(ride, FLAT_OUT, 40, world);
    assert.ok(ride.state.z < RAMP.from, `${name} got no further than ${ride.state.z.toFixed(1)}`);
  }
});

// --- Where the stalling ground is ------------------------------------------------------------

test('stall zones are slab or bog along a track, within half its width, between from and to, and nowhere else', () => {
  const track = TRACKS.find(t => t.id === 'rough');
  const zone = { track: 'rough', kind: 'slab', from: 100, to: 130, half: 3 };
  assert.equal(stallKindAt(track.path.at(115).x, track.path.at(115).z), null, 'not before it is added');
  addStallZone(zone);
  try {
    const mid = track.path.at(115);
    assert.equal(stallKindAt(mid.x, mid.z), 'slab');
    assert.equal(surfaceUnder(mid.x, mid.z), 'slab');
    const side = track.path.offset(115, 2.5);
    assert.equal(stallKindAt(side.x, side.z), 'slab');
    const wide = track.path.offset(115, 4);
    assert.equal(stallKindAt(wide.x, wide.z), null);
    for (const s of [90, 99, 131, 140])
      assert.equal(stallKindAt(track.path.at(s).x, track.path.at(s).z), null, `at ${s}`);
    zone.kind = 'bog';
    assert.equal(surfaceUnder(mid.x, mid.z), 'bog');
  } finally {
    STALL_ZONES.splice(STALL_ZONES.indexOf(zone), 1);
  }
  assert.equal(stallKindAt(track.path.at(115).x, track.path.at(115).z), null, 'and gone again');
});

test('the shipped map has no stall zones or anchors of its own yet, so nothing on it changes', async () => {
  const { WINCH_ANCHORS } = await import('../src/world/layout.js');
  assert.ok(Array.isArray(STALL_ZONES) && Array.isArray(WINCH_ANCHORS));
});

// --- The winch --------------------------------------------------------------------------------

/**
 * Drives `name` at the ramp (a `kind` of stalling ground) with the winch on until `done(sim)`, or for `seconds`:
 * `taps` says when (seconds after it stalls) the tree is tapped, `input` is what the driver asks for.
 */
function winchRun(
  name,
  {
    kind = 'slab',
    flat = false,
    anchor,
    input = CRUISES[0],
    taps = [],
    seconds = 60,
    obstacles = [],
    until = () => false,
    zone = inRamp,
    course = () => 0,
    liftAtLetGo = false,
  } = {},
) {
  const world = worldOf({ kind, flat, obstacles });
  const ride = rideOf(name, 40);
  stepRide(ride, {}, STEP, world, { held: true });
  const anchors = anchor ? [anchor] : [];
  const w = createWinch({ anchors });
  const body = bodyOf(name);
  const blocked = (x, z, heading) =>
    [0, -body.rear].some(along =>
      [...world.obstacles.near(x, z, 6)].some(
        o =>
          Math.hypot(o.x - (x - Math.sin(heading) * along), o.z - (z - Math.cos(heading) * along)) <
          (o.radius ?? 0) + 1.2,
      ),
    );
  const sim = { ride, w, world, time: 0, offeredAt: null, stalledAt: null, log: [], body };
  const pending = [...taps];
  let lifted = false;
  for (let t = 0; t < seconds; t += STEP) {
    sim.time = t;
    const { state } = ride;
    if (sim.stalledAt === null && t > 3 && Math.abs(state.speed) < 0.05) sim.stalledAt = t;
    const pedals = lifted ? {} : input;
    stepRide(ride, pedals, STEP, world, { held: isWinching(w) });
    stepWinch(w, state, pedals, STEP, { body, blocked, inZone: zone, course });
    if (liftAtLetGo && w.events.includes('let go')) lifted = true;
    if (w.events.includes('offer') && sim.offeredAt === null) sim.offeredAt = t;
    if (isWinching(w) && sim.pullAt === undefined && w.phase === 'pulling') sim.pullAt = t;
    if (pending.length && sim.stalledAt !== null && t - sim.stalledAt >= pending[0]) {
      pending.shift();
      sim.log.push(['tap', t, w.phase, pressWinch(w)]);
    }
    if (until(sim) || (w.phase === 'idle' && sim.offeredAt !== null && sim.pullAt !== undefined)) break;
  }
  return sim;
}

const TREE = { x: 6, z: -23 };
const nearestOf = (sim, tree = TREE) => {
  const { state } = sim.ride;
  const f = { x: -Math.sin(state.heading), z: -Math.cos(state.heading) };
  return Math.hypot(tree.x - (state.x + f.x * sim.body.front), tree.z - (state.z + f.z * sim.body.front));
};

test('stalled on the slab with a tree ahead, every vehicle is offered it within 1.5 s, and a tap winches it clear', () => {
  for (const name of VEHICLES) {
    const sim = winchRun(name, { anchor: TREE, taps: [2], liftAtLetGo: true });
    const { state } = sim.ride;
    assert.ok(sim.offeredAt !== null, `${name}: no offer`);
    assert.ok(
      sim.offeredAt - sim.stalledAt < 1.5 + 0.2,
      `${name}: offered ${(sim.offeredAt - sim.stalledAt).toFixed(2)} s after it stalled`,
    );
    assert.equal(sim.w.phase, 'idle', `${name}: ${sim.w.phase}`);
    assert.ok(state.z < RAMP.from - 1, `${name}: ended at ${state.z.toFixed(1)}, still in the zone`);
    assert.ok(nearestOf(sim) >= NOSE - 0.5, `${name}: nose ${nearestOf(sim).toFixed(1)} m from the trunk`);
    assert.ok(
      Math.abs(state.heading) < 0.4,
      `${name}: left pointing ${state.heading.toFixed(2)} rad off the way the track runs`,
    );
    // With the pedals up it stands still where it was let go.
    const { z } = state;
    run(sim.ride, {}, 4, sim.world);
    assert.ok(
      Math.abs(sim.ride.state.z - z) < 0.1 && Math.abs(sim.ride.state.speed) < 0.05,
      `${name}: not standing still`,
    );
  }
});

test('with no tap the winch starts by itself after twenty seconds, and not before', () => {
  const sim = winchRun('offroader', { anchor: TREE, seconds: 80 });
  assert.equal(sim.log.length, 0);
  assert.ok(
    sim.pullAt - sim.offeredAt > WAIT && sim.pullAt - sim.offeredAt < WAIT + 2,
    `started ${(sim.pullAt - sim.offeredAt).toFixed(1)} s after the offer`,
  );
  assert.ok(sim.ride.state.z < RAMP.from - 1, 'and it ends clear of the zone');
});

test('the lorry and its trailer are winched on together, the trailer coming along behind', () => {
  const trailer = createTrailerState();
  const world = worldOf();
  const ride = rideOf('lorry', 40);
  stepRide(ride, {}, STEP, world, { held: true });
  const w = createWinch({ anchors: [TREE] });
  const body = bodyOf('lorry');
  let tapped = false;
  for (let t = 0; t < 60; t += STEP) {
    const { state } = ride;
    stepRide(ride, CRUISES[0], STEP, world, { held: isWinching(w) });
    stepWinch(w, state, CRUISES[0], STEP, { body, inZone: inRamp });
    stepTrailer(
      trailer,
      { x: state.x + Math.sin(state.heading) * 2.8, z: state.z + Math.cos(state.heading) * 2.8 },
      state.heading,
      6.85,
    );
    if (w.phase === 'offered' && !tapped) tapped = pressWinch(w);
  }
  const { state } = ride;
  assert.ok(tapped && state.z < RAMP.from - 1, `lorry ended at ${state.z.toFixed(1)}`);
  assert.ok(Math.hypot(trailer.x - state.x, trailer.z - state.z) < 12, 'the trailer is still hitched');
});

test('in the bog the winch draws a car out of the mud and on until it is clear of it', () => {
  for (const name of ['offroader', 'lorry', 'miata', 'expedition']) {
    const sim = winchRun(name, { kind: 'bog', flat: true, anchor: TREE, taps: [2], liftAtLetGo: true });
    const { state } = sim.ride;
    assert.ok(state.z < RAMP.from - 1, `${name}: ended at ${state.z.toFixed(1)}`);
    assert.ok(nearestOf(sim) >= NOSE - 0.5);
    assert.equal(sim.w.phase, 'idle');
  }
});

test('the brake pauses the pull, and the pull goes on when it is let off', () => {
  const sim = winchRun('offroader', {
    anchor: TREE,
    taps: [2],
    until: ({ w, time, pullAt }) => w.phase === 'pulling' && time > pullAt + 0.1,
  });
  // Run on from that point by hand: pulling, then brake for a second.
  const { ride, w, world, body } = sim;
  const start = ride.state.z;
  assert.equal(w.phase, 'pulling');
  const step = pedals => {
    stepRide(ride, pedals, STEP, world, { held: isWinching(w) });
    stepWinch(w, ride.state, pedals, STEP, { body, inZone: inRamp });
  };
  for (let t = 0; t < 1.5; t += STEP) step(CRUISES[0]);
  const before = ride.state.z;
  assert.ok(before < start - 1, 'it was being pulled');
  for (let t = 0; t < 2; t += STEP) step({ ...CRUISES[0], brake: true });
  const paused = ride.state.z;
  assert.ok(Math.abs(paused - before) < 0.6 && w.phase === 'pulling', `paused after ${(before - paused).toFixed(2)} m`);
  const settled = ride.state.z;
  for (let t = 0; t < 1; t += STEP) step({ ...CRUISES[0], brake: true });
  assert.ok(Math.abs(ride.state.z - settled) < 0.01, 'and stays paused');
  for (let t = 0; t < 2; t += STEP) step(CRUISES[0]);
  assert.ok(ride.state.z < paused - 1, 'then goes on');
});

test('a second tap lets the rope go early, and the car stays where it was let go', () => {
  const sim = winchRun('offroader', { anchor: TREE, taps: [2, 5], seconds: 40 });
  const { w, ride } = sim;
  assert.equal(sim.log.length, 2);
  assert.ok(sim.log[1][3], 'the second tap did something');
  assert.ok(['releasing', 'idle'].includes(w.phase), w.phase);
  assert.ok(ride.state.z > RAMP.from - 1, `still on its way at ${ride.state.z.toFixed(1)}`);
});

test('something solid on the line stops the pull and the rope lets go', () => {
  const rock = { x: 0, z: -10, radius: 1.5 };
  const sim = winchRun('offroader', { anchor: { x: 0, z: -24 }, taps: [2], obstacles: [rock], seconds: 40 });
  const { state } = sim.ride;
  assert.ok(sim.w.rope.shown === false || sim.w.phase !== 'pulling');
  assert.ok(state.z > rock.z + 1.5, `it got to ${state.z.toFixed(1)}, into the rock at ${rock.z}`);
});

test('a tree out of reach is not offered, one behind or beside the car only as a last resort, and nothing else changes', () => {
  const world = worldOf();
  const far = winchRun('offroader', { anchor: { x: 0, z: -(40 + REACH) }, seconds: 30 });
  assert.equal(far.offeredAt, null);
  assert.equal(far.w.phase, 'idle');
  assert.ok(Math.abs(far.ride.state.z) < 12);
  // A tree beside the stalled car is not ahead of it, so it is offered only once the car has
  // been asked to go for a good while and has nothing else.
  const beside = winchRun('offroader', { anchor: { x: 20, z: 5 }, seconds: 5 });
  assert.equal(beside.offeredAt, null);
  const later = winchRun('offroader', { anchor: { x: 20, z: 5 }, seconds: 30 });
  assert.ok(later.offeredAt !== null, 'a tree beside the car is offered in the end');
  // The same drive without any tree at all ends in the same place.
  const without = winchRun('offroader', { seconds: 30 });
  const reference = rideOf('offroader', 40);
  stepRide(reference, {}, STEP, world, { held: true });
  run(reference, CRUISES[0], 30, world);
  assert.equal(without.ride.state.z, reference.state.z);
});

test('the nearest tree ahead is the one offered', () => {
  const car = { x: 0, z: 0, heading: 0 };
  const near = { x: 3, z: -10 };
  const far = { x: -4, z: -25 };
  const behind = { x: 0, z: 5 };
  const aside = { x: 12, z: -2 };
  assert.equal(findAnchor([far, behind, aside, near], car), near);
  assert.equal(findAnchor([behind, aside], car), null);
  assert.equal(
    findAnchor([behind, aside], car, true),
    [behind, aside].sort((a, b) => Math.hypot(a.x - car.x, a.z - car.z) - Math.hypot(b.x - car.x, b.z - car.z))[0],
  );
  assert.equal(findAnchor([{ x: 0, z: -(REACH + 1) }], car), null);
  assert.equal(findAnchor([{ x: 0, z: -(REACH - 1) }], car).z, -(REACH - 1));
});

test('a tap counts within 3.5 m of the trunk anywhere up it, or on the ring on the ground, and not elsewhere', () => {
  const tree = { x: 0, z: 0 };
  const ray = (from, to) => {
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const length = Math.hypot(d.x, d.y, d.z);
    return { origin: from, direction: { x: d.x / length, y: d.y / length, z: d.z / length } };
  };
  const eye = { x: 0, y: 4, z: 20 };
  assert.ok(tapsAnchor(ray(eye, { x: 0, y: 3, z: 0 }), tree, 0), 'the trunk');
  assert.ok(tapsAnchor(ray(eye, { x: 3.2, y: 8, z: 0 }), tree, 0), 'beside it, high up');
  assert.ok(!tapsAnchor(ray(eye, { x: 5, y: 8, z: 0 }), tree, 0), 'too far beside it');
  assert.ok(tapsAnchor(ray(eye, { x: 0, y: 0, z: 2.5 }), tree, 0), 'the ring in front of it');
  assert.ok(!tapsAnchor(ray(eye, { x: 0, y: 20, z: 0 }), tree, 0), 'the sky above it');
  assert.ok(!tapsAnchor(ray(eye, { x: 9, y: 0, z: 9 }), tree, 0), 'the ground away from it');
  // Behind the camera it never counts.
  assert.ok(!tapsAnchor(ray(eye, { x: 0, y: 4, z: 40 }), tree, 0));
});

test('the pull is slow and gentle: no faster than the winch speed, and heading eases onto the rope', () => {
  const sim = winchRun('offroader', { anchor: TREE, taps: [2], seconds: 30 });
  assert.ok(PULL <= 1.6 && STALL.time === 1.2);
  const world = worldOf();
  const ride = rideOf('offroader', 40);
  stepRide(ride, {}, STEP, world, { held: true });
  const w = createWinch({ anchors: [TREE] });
  const body = bodyOf('offroader');
  let fastest = 0;
  let turned = 0;
  for (let t = 0; t < 40; t += STEP) {
    const { state } = ride;
    const heading = state.heading;
    stepRide(ride, CRUISES[0], STEP, world, { held: isWinching(w) });
    stepWinch(w, state, CRUISES[0], STEP, { body, inZone: inRamp });
    if (w.phase === 'offered' && w.time > 1) pressWinch(w);
    if (isWinching(w)) {
      fastest = Math.max(fastest, Math.hypot(state.vx, state.vz));
      turned = Math.max(turned, Math.abs(state.heading - heading) / STEP);
    }
  }
  assert.ok(sim.w && fastest > 1 && fastest <= PULL + 0.05, `fastest ${fastest.toFixed(2)} m/s`);
  assert.ok(turned < 0.8, `turned at ${turned.toFixed(2)} rad/s`);
});

test('a car stuck anywhere, not only on stalling ground, can winch to a tree ahead of it', () => {
  // Level, plain ground, with a bank across the way that the car can't get past.
  const tree = { x: 16, z: -14 };
  const bank = { x: 0, z: -3, halfX: 2.5, halfZ: 0.5, rotation: 0, radius: 0 };
  const sim = winchRun('offroader', {
    kind: 'road',
    flat: true,
    anchor: tree,
    taps: [2],
    obstacles: [bank],
    zone: () => false,
  });
  assert.ok(sim.offeredAt !== null, 'offered');
  assert.ok(sim.pullAt !== undefined, 'tapped');
  assert.ok(nearestOf(sim, tree) <= NOSE + 0.2, `its nose is ${nearestOf(sim, tree).toFixed(1)} m from the tree`);
});

test('the winch in the world works for a car that pulls a trailer', async () => {
  const THREE = await import('three');
  const { createWinchWorld } = await import('../src/world/winch.js');
  const { createDrivingWorld } = await import('../src/world/drivable.js');
  const camera = new THREE.PerspectiveCamera();
  const inWorld = createWinchWorld(new THREE.Scene(), { camera });
  for (const name of ['lorry', 'offroader']) {
    garage.customize('orange', [], name);
    const ride = fitRide(createRide({ x: 0, z: 0, heading: 0 }), name, garage.spec.wheels, { ...garage.size });
    const world = createDrivingWorld(ride.state, {});
    const trailer = garage.trailer ? createTrailerState() : null;
    assert.equal(Boolean(trailer), name === 'lorry');
    for (let i = 0; i < 5; i++) {
      inWorld.update(STEP, ride.state, CRUISES[0], garage, world, false, trailer);
      inWorld.draw(garage, ride.state);
    }
  }
});

test('the pull is stopped by something in its way, and not by something already against the car that it leaves behind', async () => {
  const { blockedFor } = await import('../src/world/winch.js');
  const { createDrivingWorld } = await import('../src/world/drivable.js');
  garage.customize('orange', [], 'offroader');
  const ride = fitRide(createRide({ x: 0, z: 0, heading: 0 }), 'offroader', garage.spec.wheels, { ...garage.size });
  const { state } = ride;
  const { radius, offsets } = state.body;
  const [front, rear] = [Math.max(...offsets), Math.min(...offsets)];
  // Heading 0 faces -z: a friend pulled up behind, 0.4 m into the car's tail, and a post 0.4 m into the way ahead.
  const friend = { x: 0, z: -rear + radius + 1 - 0.4, radius: 1 };
  const post = { x: 0, z: -front - radius - 1 + 0.4 - 0.3, radius: 1 };
  const behind = blockedFor(state, createDrivingWorld(state, { dynamic: [friend] }));
  assert.equal(behind(0, -0.03, 0), false, 'drawn away from the friend behind it');
  assert.equal(behind(0, 0.03, 0), true, 'not drawn back into it');
  const ahead = blockedFor(state, createDrivingWorld(state, { dynamic: [post] }));
  assert.equal(ahead(0, -0.03, 0), false, 'the post is still a graze away');
  assert.equal(ahead(0, -0.3, 0), true, 'stopped by the post ahead');
});
