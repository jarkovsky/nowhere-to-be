import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { penetration } from '../src/core/collision.js';
import { createCarState, stepDriving } from '../src/core/driving.js';
import { handlingOf } from '../src/core/handling.js';
import { easeDown } from '../src/core/hitch.js';
import { angleDelta } from '../src/core/math.js';
import { holdsBack } from '../src/core/trailer.js';
import { HEAVY_PACE, bring, createJobs, endOf, guided, letDown, sidesOf, stepJobs } from '../src/core/wheellift.js';
import { createPath } from '../src/world/path.js';
import { flatWorld, steerTowards } from './helpers.js';

const STEP = 1 / 60;
/** The tow truck's wheel-lift and boom hook, as far behind its middle as the garage's model has them. */
const CRADLE = 5.04;
const HOOK = 2.94;
/** A saloon, as the traffic's: its nose and tail, and its axles, from its middle. */
const SALOON = { front: 2.1, back: 2.1, frontAxle: 1.3, backAxle: 1.28, half: 0.9 };

/** A bus, as the traffic's, with the lift slid out a metre further for its long nose. */
const BUS = { front: 4.8, back: 4.8, frontAxle: 3, backAxle: 3, half: 1.25, reach: 1.09 };
/** How far behind the tow truck's middle its back is. */
const TRUCK_BACK = 3;

function spec(id, x, z, heading, kind = 'mend') {
  return { id, kind, x, z, heading, size: SALOON, bonnet: kind === 'mend' };
}

const busAt = (id, x, z, heading) => ({ id, kind: 'mend', x, z, heading, size: BUS, heavy: true });

function truckAt(x, z, heading) {
  return Object.assign(createCarState({ x, z, heading }), { handling: handlingOf('towtruck') });
}

/**
 * Drives the truck for `seconds` as the game does: the jobs stepped after the driving, the truck
 * held while the lift works, eased down to the jobs' cap (its pedals guided as the game guides them), and held back by the car on the lift when
 * backing into something. `input(truck, t)` gives the driver's input.
 */
function run(set, truck, seconds, input, { world = flatWorld(), options = {}, each } = {}) {
  for (let t = 0; t < seconds; t += STEP) {
    const from = { x: truck.x, z: truck.z, heading: truck.heading };
    if (!set.held) {
      stepDriving(truck, guided(set, input(truck, t), truck), STEP, world);
      const job = set.busy;
      if (job?.status === 'carried' && liftHolds(job, from, truck, world)) {
        Object.assign(truck, from, { vx: 0, vz: 0, speed: 0 });
      }
    }
    stepJobs(set, STEP, truck, { cradle: CRADLE, hook: HOOK, obstacles: world.obstacles, level: 0, ...options });
    easeDown(truck, set.cap, STEP);
    each?.(t);
  }
}

const liftHolds = (job, from, to, world) =>
  holdsBack(job.hitch, from, to, {
    back: CRADLE + (job.size.reach ?? 0),
    length: job.size.frontAxle + job.size.backAxle,
    obstacles: world.obstacles,
    level: 0,
    sides: sidesOf(job),
  });

test('backing the tow truck up to a car’s nose lets the lift down and takes its front wheels up, the truck standing still meanwhile', () => {
  // The car faces north; the truck stands 14 m ahead of it, facing north too, and backs.
  const set = createJobs([spec('a', 0, 0, 0)]);
  const truck = truckAt(0, -14, 0);
  let heldMoved = 0;
  let wasHeld = null;
  let lifted = null;
  run(set, truck, 14, () => ({ backward: true }), {
    each() {
      const job = set.jobs[0];
      if (set.held && wasHeld) heldMoved = Math.max(heldMoved, Math.hypot(truck.x - wasHeld.x, truck.z - wasHeld.z));
      wasHeld = set.held ? (wasHeld ?? { x: truck.x, z: truck.z }) : null;
      if (job.status === 'carried' && !lifted) lifted = { ...job.hitch };
    },
  });
  const job = set.jobs[0];
  assert.equal(job.end, 1, 'its front is on the lift');
  assert.ok(lifted, `not taken up: ${job.status}`);
  assert.equal(set.raise, 1);
  assert.equal(set.deploy, 1);
  assert.ok(heldMoved < 0.01, `the truck moved ${heldMoved.toFixed(2)} m while the lift worked`);
  // Its front axle is in the cradle, straight behind the truck, and it faces the way the truck does.
  const cradle = { x: truck.x + Math.sin(truck.heading) * CRADLE, z: truck.z + Math.cos(truck.heading) * CRADLE };
  const axle = endOf(job, 1).axle;
  assert.ok(Math.hypot(axle.x - cradle.x, axle.z - cradle.z) < 0.15);
  assert.ok(Math.abs(angleDelta(job.heading, truck.heading)) < 0.1);
});

test('backing up to a car’s tail takes its back wheels up instead, and it rides facing backwards', () => {
  // The car faces south, so its tail is to the north, where the truck backs from.
  const set = createJobs([spec('a', 0, 0, Math.PI)]);
  const truck = truckAt(0.4, -14, 0);
  run(set, truck, 14, () => ({ backward: true }));
  const job = set.jobs[0];
  assert.equal(job.status, 'carried');
  assert.equal(job.end, -1);
  assert.ok(Math.abs(angleDelta(job.heading, truck.heading + Math.PI)) < 0.15);
});

test('backing up to a car from the side, or turned well away from its line, takes nothing up', () => {
  const set = createJobs([spec('a', 0, 0, 0)]);
  const truck = truckAt(-9, 0, Math.PI / 2);
  run(set, truck, 6, () => ({ backward: true }));
  assert.equal(set.jobs[0].status, 'standing');
  assert.equal(set.busy, null);
});

test('driving past close by a car’s nose on cruise, the rope winds it in to the lift, which takes it up while the truck stands', () => {
  // The car faces east, its nose 5 m west of the line the truck drives north along.
  const set = createJobs([spec('a', -8, 0, -Math.PI / 2)]);
  const truck = truckAt(-3, 20, 0);
  const memory = {};
  let hooked = false;
  run(set, truck, 30, t => ({ cruise: true, steer: steerTowards(truck, 0, memory) * (t > 0 ? 1 : 0) }), {
    each() {
      if (set.events.includes('hook')) hooked = true;
    },
  });
  const job = set.jobs[0];
  assert.ok(hooked, 'the rope never hooked on');
  assert.equal(job.status, 'carried');
  assert.equal(job.end, 1);
  // And it is close behind the truck, nose to it.
  assert.ok(Math.abs(angleDelta(job.heading, truck.heading)) < 0.35);
  assert.ok(truck.z < -20, 'the truck drove on with it');
});

/** A road 9 m wide between walls of rock, straight north and then round a bend to the east. */
function walledRoad() {
  const points = [];
  for (let z = 0; z >= -60; z -= 2) points.push([0, z]);
  for (let a = 0.05; a <= Math.PI / 2; a += 0.05) points.push([24 - 24 * Math.cos(a), -60 - 24 * Math.sin(a)]);
  for (let x = 26; x <= 80; x += 2) points.push([x, -84]);
  const road = createPath(points);
  const obstacles = [];
  for (let s = 0; s <= road.length; s += 2.5) {
    for (const side of [-1, 1]) {
      const p = road.offset(s, side * 6.2);
      obstacles.push({ x: p.x, z: p.z, radius: 1.2 });
    }
  }
  return { road, world: flatWorld({ obstacles }) };
}

test('towed along a walled road and round a bend, the car on the lift never goes into the walls', () => {
  const { road, world } = walledRoad();
  // The car stands short of the road's start facing north, nose to the truck, which backs onto it.
  const set = createJobs([spec('a', 0, 8, 0)]);
  const truck = truckAt(0, -4, 0);
  run(set, truck, 10, () => ({ backward: true }), { world });
  assert.equal(set.jobs[0].status, 'carried');
  // Then north along the road and round the bend at the truck's pace, steering along the road.
  const job = set.jobs[0];
  let deepest = 0;
  const memory = {};
  run(
    set,
    truck,
    40,
    () => {
      const near = road.nearest(truck.x, truck.z);
      const ahead = road.at(Math.min(road.length, near.s + 8));
      return {
        forward: true,
        steer: steerTowards(truck, Math.atan2(-(ahead.x - truck.x), -(ahead.z - truck.z)), memory),
      };
    },
    {
      world,
      each() {
        if (job.status !== 'carried') return;
        const { along, radius } = sidesOf(job);
        for (const a of along) {
          const x = job.hitch.x + Math.sin(job.hitch.heading) * a;
          const z = job.hitch.z + Math.cos(job.hitch.heading) * a;
          for (const obstacle of world.obstacles.near(x, z, radius + 2, 0)) {
            deepest = Math.max(deepest, penetration(x, z, radius, obstacle)?.depth ?? 0);
          }
        }
      },
    },
  );
  assert.ok(truck.x > 40, `the truck got round the bend: ${truck.x.toFixed(1)}, ${truck.z.toFixed(1)}`);
  assert.equal(job.status, 'carried');
  assert.ok(deepest < 0.08, `it went ${deepest.toFixed(2)} m into a wall`);
});

test('backing towards a wall with a car on the lift, the truck is held back before the car goes into it', () => {
  const wall = { ax: -10, az: 9, bx: 10, bz: 9, radius: 0.5 };
  const world = flatWorld({ obstacles: [wall] });
  const set = createJobs([spec('a', 0, -2, 0)]);
  const truck = truckAt(0, -16, 0);
  run(set, truck, 10, () => ({ backward: true }), { world });
  assert.equal(set.jobs[0].status, 'carried');
  // Backing on goes south, the car first, towards the wall.
  run(set, truck, 12, () => ({ backward: true }), { world });
  const job = set.jobs[0];
  const { along, radius } = sidesOf(job);
  let deepest = 0;
  for (const a of along) {
    const x = job.hitch.x + Math.sin(job.hitch.heading) * a;
    const z = job.hitch.z + Math.cos(job.hitch.heading) * a;
    deepest = Math.max(deepest, penetration(x, z, radius, wall)?.depth ?? 0);
  }
  assert.ok(deepest < 0.1, `it was backed ${deepest.toFixed(2)} m into the wall`);
});

test('asked to, the truck eases down and the lift sets the car down where it stands; it can be taken up again once the truck has gone off', () => {
  const set = createJobs([spec('a', 0, 0, 0)]);
  const truck = truckAt(0, -14, 0);
  run(set, truck, 12, () => ({ backward: true }));
  assert.equal(set.jobs[0].status, 'carried');
  run(set, truck, 4, () => ({ forward: true }));
  assert.ok(truck.speed > 2);
  assert.ok(letDown(set));
  let down = null;
  run(set, truck, 6, () => ({ cruise: true }), {
    each() {
      if (set.events.includes('down')) down = { speed: truck.speed, free: set.jobs[0].free };
    },
  });
  const job = set.jobs[0];
  assert.ok(down);
  assert.ok(Math.abs(down.speed) < 0.3, 'the truck stood while it was set down');
  assert.equal(down.free, false, 'not taken straight back up');
  assert.equal(job.status, 'standing');
  assert.equal(set.busy, null);
  // The truck drives on once it is down, the lift folding away.
  run(set, truck, 8, () => ({ cruise: true }));
  assert.equal(set.deploy, 0);
  assert.ok(job.free, 'it can be taken up again');
});

test('stopped in a workshop’s ring the car is set down there, shuts its bonnet, toots and drives off, and a while later another stands somewhere out of sight', () => {
  const far = spec('b', 2000, 0, 0);
  const near = spec('a', 0, 0, 0);
  const set = createJobs([near, far], { standing: 1, random: () => 0 });
  assert.equal(set.jobs.filter(job => job.status === 'standing').length, 1);
  const first = set.jobs.find(job => job.status === 'standing');
  assert.equal(first.id, 'a');
  const truck = truckAt(0, -14, 0);
  run(set, truck, 12, () => ({ backward: true }));
  assert.equal(first.status, 'carried');
  const workshop = { x: 0, z: -60, heading: 0 };
  // It drives off north-west, a long way.
  const exit = job => createPath(Array.from({ length: 50 }, (_, k) => [job.x - k * 3, job.z - k * 4]));
  const options = { workshops: [workshop], exit, random: () => 0.5 };
  // On cruise, the truck is eased down into the ring and stops there.
  const events = [];
  run(set, truck, 30, () => ({ cruise: true }), {
    options,
    each() {
      events.push(...set.events);
    },
  });
  assert.ok(events.includes('down'), `never set down: ${first.status}`);
  assert.ok(events.includes('toot'));
  assert.equal(first.bonnet, 0);
  assert.ok(['leaving', 'away'].includes(first.status), first.status);
  // Away and far off, it is gone, and a few minutes later the other one stands at its spot.
  run(set, truck, 60, () => ({}), { options });
  assert.equal(first.status, 'away');
  assert.ok(set.timer < 300);
  const other = set.jobs.find(job => job !== first);
  if (other.status !== 'standing') run(set, truck, 300, () => ({}), { options });
  assert.equal(other.status, 'standing');
  assert.equal(first.status, 'away', 'not put back where it was just taken from');
});

test('a wreck goes to the scrapyard, not a workshop, and is set down there by the stack', () => {
  const set = createJobs([spec('w', 0, 0, 0, 'scrap')]);
  const truck = truckAt(0, -14, 0);
  run(set, truck, 12, () => ({ backward: true }));
  const workshop = { x: 0, z: -40 };
  const scrapyard = { x: 0, z: -90, scrap: true };
  const options = { workshops: [workshop], scrapyards: [scrapyard] };
  run(set, truck, 20, () => ({ cruise: true }), { options });
  assert.equal(set.jobs[0].status, 'carried', 'not left at the workshop');
  run(set, truck, 30, () => ({ cruise: true }), { options });
  const wreck = set.jobs[0];
  assert.equal(wreck.status, 'scrapped');
  assert.ok(Math.hypot(wreck.x - scrapyard.x, wreck.z - scrapyard.z) < 12);
});

test('a truck put somewhere else without it, or changed for another vehicle, leaves the car where it was', () => {
  const set = createJobs([spec('a', 0, 0, 0)]);
  const truck = truckAt(0, -14, 0);
  run(set, truck, 12, () => ({ backward: true }));
  assert.equal(set.jobs[0].status, 'carried');
  const at = { x: set.jobs[0].x, z: set.jobs[0].z };
  stepJobs(set, STEP, { ...truck, x: truck.x + 300 }, { cradle: CRADLE, hook: HOOK });
  assert.equal(set.jobs[0].status, 'standing');
  assert.deepEqual({ x: set.jobs[0].x, z: set.jobs[0].z }, at);
  assert.equal(set.deploy, 0);
  // Any other vehicle takes nothing up.
  const other = truckAt(0, -14, 0);
  const again = createJobs([spec('a', 0, 0, 0)]);
  run(again, other, 12, () => ({ backward: true }), { options: { cradle: undefined, hook: undefined } });
  assert.equal(again.jobs[0].status, 'standing');
});

test('a truck taken to a place on the map brings the car on its lift along, by the end it was taken up by, and drives on with it', () => {
  // Backed up to its nose, and to its tail.
  for (const [heading, end] of [
    [0, 1],
    [Math.PI, -1],
  ]) {
    const set = createJobs([spec('a', 0, 0, heading)]);
    const truck = truckAt(0, -14, 0);
    run(set, truck, 12, () => ({ backward: true }));
    const [job] = set.jobs;
    assert.equal(job.status, 'carried');
    assert.equal(job.end, end);
    Object.assign(truck, { x: 700, z: -400, heading: 1.2, vx: 0, vz: 0, speed: 0 });
    bring(set, truck, CRADLE);
    run(set, truck, 3, () => ({ forward: true }));
    assert.equal(set.busy, job);
    assert.equal(job.status, 'carried');
    assert.equal(job.end, end);
    assert.equal(set.raise, 1);
    const { axle } = endOf(job, end);
    const cradle = { x: truck.x + Math.sin(truck.heading) * CRADLE, z: truck.z + Math.cos(truck.heading) * CRADLE };
    assert.ok(Math.hypot(axle.x - cradle.x, axle.z - cradle.z) < 0.05, 'its wheels are not on the lift');
    assert.ok(Math.hypot(truck.x - 700, truck.z + 400) > 2, 'the truck does not drive on');
  }
});

test('a car still being wound in comes along too, and one being set down is left where it was', () => {
  const winding = createJobs([spec('a', 0, 0, 0)]);
  const truck = truckAt(5, 6, 0);
  run(winding, truck, 1.5, () => ({ forward: true }));
  assert.equal(winding.busy?.status, 'winding');
  Object.assign(truck, { x: 700, z: -400, vx: 0, vz: 0, speed: 0 });
  bring(winding, truck, CRADLE);
  stepJobs(winding, STEP, truck, { cradle: CRADLE, hook: HOOK });
  assert.equal(winding.jobs[0].status, 'carried');
  assert.equal(winding.rope.shown, false);
  assert.ok(Math.hypot(winding.jobs[0].x - truck.x, winding.jobs[0].z - truck.z) < 8);

  const lowering = createJobs([spec('a', 0, 0, 0)]);
  const other = truckAt(0, -14, 0);
  run(lowering, other, 12, () => ({ backward: true }));
  run(lowering, other, 3, () => ({ brake: true }));
  letDown(lowering);
  run(lowering, other, 0.5, () => ({ brake: true }));
  const [job] = lowering.jobs;
  assert.equal(job.status, 'lowering');
  const at = { x: job.x, z: job.z };
  Object.assign(other, { x: 300, z: 0 });
  bring(lowering, other, CRADLE);
  stepJobs(lowering, STEP, other, { cradle: CRADLE, hook: HOOK });
  assert.equal(job.status, 'standing');
  assert.deepEqual({ x: job.x, z: job.z }, at);
});

test('a bus is taken up by its front wheels only, the lift sliding further out for its long nose, and the truck goes a little slower with it on', () => {
  // Backing up to its tail takes nothing up.
  const tail = createJobs([busAt('b', 0, 0, Math.PI)]);
  const away = truckAt(0, -22, 0);
  run(tail, away, 16, () => ({ backward: true }));
  assert.equal(tail.jobs[0].status, 'standing', 'not by its back wheels');
  // Backing up to its nose takes its front wheels up, out where the lift reaches for it.
  const set = createJobs([busAt('b', 0, 0, 0)]);
  const truck = truckAt(0, -22, 0);
  run(set, truck, 16, () => ({ backward: true }));
  const job = set.jobs[0];
  assert.equal(job.status, 'carried');
  assert.equal(job.end, 1);
  assert.ok(Math.abs(set.reach - BUS.reach) < 1e-6, `the slide is ${set.reach.toFixed(2)} m further out`);
  const behind = Math.hypot(job.hitch.x - truck.x, job.hitch.z - truck.z);
  assert.ok(Math.abs(behind - (CRADLE + BUS.reach)) < 0.1, `its front axle is ${behind.toFixed(2)} m behind the truck`);
  // Driven on with the pedal held, the truck keeps to a calm pace, not a crawl.
  let fastest = 0;
  run(set, truck, 25, () => ({ forward: true }), { each: () => (fastest = Math.max(fastest, truck.speed)) });
  assert.ok(fastest < HEAVY_PACE + 0.4, `it went ${fastest.toFixed(1)} m/s`);
  assert.ok(fastest > HEAVY_PACE - 1, `it only went ${fastest.toFixed(1)} m/s`);
  assert.equal(job.status, 'carried');
});

test('towed along a walled road and round a bend, a bus never goes into the walls nor swings its nose into the truck', () => {
  const { road, world } = walledRoad();
  const set = createJobs([busAt('b', 0, 14, 0)]);
  const truck = truckAt(0, 2, 0);
  run(set, truck, 12, () => ({ backward: true }), { world });
  const job = set.jobs[0];
  assert.equal(job.status, 'carried');
  let deepest = 0;
  let nearest = Infinity;
  const memory = {};
  run(
    set,
    truck,
    50,
    () => {
      const near = road.nearest(truck.x, truck.z);
      const ahead = road.at(Math.min(road.length, near.s + 8));
      return {
        forward: true,
        steer: steerTowards(truck, Math.atan2(-(ahead.x - truck.x), -(ahead.z - truck.z)), memory),
      };
    },
    {
      world,
      each() {
        const { along, radius } = sidesOf(job);
        const [hs, hc] = [Math.sin(job.hitch.heading), Math.cos(job.hitch.heading)];
        for (const a of along) {
          for (const obstacle of world.obstacles.near(job.hitch.x + hs * a, job.hitch.z + hc * a, radius + 2, 0)) {
            deepest = Math.max(
              deepest,
              penetration(job.hitch.x + hs * a, job.hitch.z + hc * a, radius, obstacle)?.depth ?? 0,
            );
          }
        }
        // The corners of its nose, in the truck's own frame: never up against the truck's back.
        const [ts, tc] = [Math.sin(truck.heading), Math.cos(truck.heading)];
        const nose = BUS.front - BUS.frontAxle;
        for (const side of [-BUS.half, BUS.half]) {
          const x = job.hitch.x - hs * nose + hc * side - truck.x;
          const z = job.hitch.z - hc * nose - hs * side - truck.z;
          const back = x * ts + z * tc;
          if (Math.abs(x * tc - z * ts) < 1.2) nearest = Math.min(nearest, back - TRUCK_BACK);
        }
      },
    },
  );
  assert.ok(truck.x > 40, `the truck got round the bend: ${truck.x.toFixed(1)}, ${truck.z.toFixed(1)}`);
  assert.equal(job.status, 'carried');
  assert.ok(deepest < 0.08, `it went ${deepest.toFixed(2)} m into a wall`);
  assert.ok(nearest > 0.5, `its nose came within ${nearest.toFixed(2)} m of the truck's back`);
});

test('a bus is taken to a workshop with room for it, not the nearest', () => {
  const set = createJobs([busAt('b', 0, 0, 0)]);
  const truck = truckAt(0, -22, 0);
  run(set, truck, 16, () => ({ backward: true }));
  assert.equal(set.jobs[0].status, 'carried');
  const small = { x: 0, z: -60, id: 'small' };
  const big = { x: 0, z: -140, id: 'big', big: true };
  const options = {
    workshops: [small, big],
    exit: job =>
      createPath([
        [job.x, job.z],
        [job.x - 200, job.z],
      ]),
  };
  run(set, truck, 20, () => ({ cruise: true }), { options });
  assert.equal(set.bay?.id, 'big');
  assert.equal(set.jobs[0].status, 'carried', 'not set down at the small one');
  let mended = null;
  run(set, truck, 40, () => ({ cruise: true }), {
    options,
    each() {
      if (!mended && set.jobs[0].status === 'mending') mended = { x: set.jobs[0].x, z: set.jobs[0].z };
    },
  });
  assert.ok(mended, `never set down: ${set.jobs[0].status}`);
  assert.ok(Math.hypot(mended.x - big.x, mended.z - big.z) < 20);
});

test('backing towards a wall with a bus on the lift, the truck is held back before the bus goes into it', () => {
  const wall = { ax: -10, az: 18, bx: 10, bz: 18, radius: 0.5 };
  const world = flatWorld({ obstacles: [wall] });
  const set = createJobs([busAt('b', 0, -6, 0)]);
  const truck = truckAt(0, -26, 0);
  run(set, truck, 14, () => ({ backward: true }), { world });
  const job = set.jobs[0];
  assert.equal(job.status, 'carried');
  // Backing on goes south, the bus first, towards the wall.
  run(set, truck, 20, () => ({ backward: true }), { world });
  const { along, radius } = sidesOf(job);
  let deepest = 0;
  for (const a of along) {
    const x = job.hitch.x + Math.sin(job.hitch.heading) * a;
    const z = job.hitch.z + Math.cos(job.hitch.heading) * a;
    deepest = Math.max(deepest, penetration(x, z, radius, wall)?.depth ?? 0);
  }
  assert.ok(deepest < 0.1, `it was backed ${deepest.toFixed(2)} m into the wall`);
  assert.ok(truck.z < 18 - 14, `the truck stopped short: ${truck.z.toFixed(1)}`);
});
