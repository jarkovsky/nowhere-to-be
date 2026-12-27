// Whether the machines at work move as machines do: every scene in MOTION is stepped through a
// whole round of its work and looked at as it stands at each step (see src/dev/motion.js). The
// check itself is proved first, on a small machine with each fault built into it in turn.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MACHINE } from '../src/core/cargo.js';
import { MOTION, STEP, watch } from '../src/dev/motion.js';
import { createCar } from '../src/vehicles/car.js';
import { CARGO_SITES, ROADWORKS } from '../src/world/layout.js';
import { createLoader } from '../src/world/loader.js';
import { headingOf } from '../src/world/path.js';
import { drivingHeight } from '../src/world/terrain.js';

/** As seldom as a place that isn't being watched is moved on. */
const RESTING = 0.25;

/**
 * A machine on four wheels with an arm on a hinge, driving at a wall it stops short of, on level
 * ground. Each of `faults` builds in one thing a machine mustn't do.
 */
function trial(faults = {}) {
  const root = new THREE.Group();
  const block = (w, h, d) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  const wall = block(3, 2, 0.4);
  wall.position.set(0, 1, -12);
  root.add(wall);
  const machine = new THREE.Group();
  root.add(machine);
  const body = block(1.6, 0.8, 3);
  body.position.y = 0.9;
  machine.add(body);
  const wheels = [-0.95, 0.95].flatMap(x =>
    [-1, 1].map(z => {
      const node = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12).rotateZ(Math.PI / 2));
      node.name = 'wheel';
      node.position.set(x, 0.4, z);
      machine.add(node);
      return { node, radius: 0.4 };
    }),
  );
  const arm = new THREE.Group();
  arm.name = 'arm';
  arm.position.set(0, 1.5, -1.5);
  machine.add(arm);
  const beam = block(0.2, 0.2, 2.4);
  beam.position.z = -1.2;
  arm.add(beam);
  const run = { s: 0, speed: 0 };
  return {
    root,
    ground: () => 0,
    statics: [{ name: 'wall', object: wall }],
    machines: [
      {
        name: 'machine',
        root: machine,
        wheels,
        joints: [{ name: 'arm', node: arm, axis: 'x', limit: 0.5 }],
        speed: 2,
        turn: 0.5,
        pull: 1,
      },
    ],
    /** Six metres forward and a stop, a metre or so short of the wall: or, with `through`, on into it. */
    step(dt, time) {
      const far = faults.through ? 9.5 : 6;
      const want = Math.min(1.5, Math.sqrt(Math.max(0, far - run.s)));
      const before = run.speed;
      run.speed += Math.max(-dt, Math.min(dt, want - run.speed));
      if (faults.jolt && Math.abs(time - 2) < dt / 2) run.speed = before + 0.8;
      const moved = run.speed * dt;
      run.s += moved;
      machine.position.z = -run.s;
      if (faults.slide) machine.position.x += moved * 0.2;
      if (faults.floats) machine.position.y = 0.15;
      if (faults.sunk) machine.position.y = -0.1;
      for (const { node, radius } of wheels) node.rotation.x -= (faults.skids ? 0.5 : 1) * (moved / radius);
      // The arm lifts as it goes: or all at once.
      arm.rotation.x = faults.snaps ? (time > 3 ? 0.6 : 0) : Math.min(0.6, time * 0.2);
    },
  };
}

/** What the check finds wrong with the trial machine, given a fault, as one piece of text. */
function found(faults, dt = STEP) {
  const scene = trial(faults);
  return watch(scene, (each, step, time) => each.step(step, time), 12, dt).join('\n');
}

test('the check passes a machine that moves properly and finds each fault built into one', () => {
  for (const dt of [STEP, RESTING]) assert.equal(found({}, dt), '', `a machine without a fault, stepped ${dt} s`);
  const each = [
    ['through', /machine's arm passes through the wall/],
    ['slide', /machine slides sideways/],
    ['floats', /machine's wheel 1 is off the ground/],
    ['sunk', /machine's wheel 1 is in the ground/],
    ['skids', /machine's wheel 1 doesn't turn as far as it rolls/],
    ['jolt', /machine changes speed in an instant/],
    ['snaps', /machine's arm turns faster than it can/],
  ];
  for (const [fault, expected] of each) assert.match(found({ [fault]: true }), expected, fault);
  // And nothing else is reported with each than what was built in: a fault doesn't hide behind another.
  assert.doesNotMatch(found({ slide: true }), /passes through|off the ground|turns faster/);
});

for (const scene of MOTION) {
  test(`${scene.name}: the machines move as machines do, through a whole round of their work`, () => {
    assert.deepEqual(watch(scene.build(), scene.step, scene.seconds), []);
  });
  test(`${scene.name}: and when nobody is looking, moved on four times a second`, () => {
    assert.deepEqual(watch(scene.build(), scene.step, scene.seconds, RESTING), []);
  });
}

const roadworks = MOTION.find(scene => scene.name === 'roadworks');
const { path } = ROADWORKS;
/** A car standing `along` metres along the new road, `side` metres to the right of its middle. */
function carAt(along, side = 0) {
  const p = path.offset(Math.min(along, path.length), side);
  const over = Math.max(0, along - path.length);
  return { x: p.x + p.dx * over, z: p.z + p.dz * over, heading: headingOf(p.dx, p.dz), speed: 0 };
}

test('the excavator holds its arm up while a car stands in its reach, and goes on when it has gone', () => {
  const scene = roadworks.build();
  const { site } = scene;
  const car = carAt(path.length - 1);
  const floor = site.getState().bucket.y;
  let lowest = Infinity;
  let moved = 0;
  let last = null;
  // The car comes ten seconds in, into the way from the heap to the lorry, and stays a minute.
  const lines = watch(
    scene,
    (each, dt, time) => {
      const here = time > 10 && time <= 70;
      site.update(dt, here ? car : null);
      const state = site.getState();
      // Once it has had time to lift, the bucket stays up and still.
      if (time > 22 && time <= 70) {
        assert.ok(state.held, `held after ${time.toFixed(1)} s`);
        lowest = Math.min(lowest, state.bucket.y - floor);
        if (last) moved = Math.max(moved, state.bucket.distanceTo(last));
        last = state.bucket.clone();
      }
    },
    130,
  );
  assert.deepEqual(lines, []);
  assert.ok(lowest > 3.4, `the bucket's hinge is ${lowest.toFixed(2)} m above where it rests`);
  assert.ok(moved < 1e-6, `the bucket moves ${moved.toFixed(3)} m while it is held`);
  // And with the car gone it is at work again: the lorry has more in it than when the car came.
  const state = site.getState();
  assert.equal(state.held, false);
  assert.ok(state.fill > 0.59 || state.lorry !== 'loading', `the lorry is ${state.fill} full`);
});

test('the lorry waits for a car stopped in its way, and the car is never inside a machine', () => {
  const scene = roadworks.build();
  const { site } = scene;
  // In the lorry's lane, a little way down the road from where it is loaded.
  const car = carAt(path.length - 22, -2.6);
  let nearest = Infinity;
  const lines = watch(
    scene,
    (each, dt) => {
      site.update(dt, car);
      for (const row of site.colliders) {
        nearest = Math.min(nearest, Math.hypot(row.x - car.x, row.z - car.z) - row.radius);
      }
    },
    200,
  );
  assert.deepEqual(lines, []);
  const state = site.getState();
  assert.equal(state.lorry, 'away', 'the lorry has set off and not got by');
  assert.equal(state.run.speed, 0, 'and stands');
  assert.ok(nearest > 1.2, `the lorry stops ${nearest.toFixed(2)} m from the car's middle`);
});

test('the excavator by a heap loads a car without touching it, whichever way it stands in the ring', () => {
  const car = createCar({ mud: false, headlight: false });
  // A pickup: its cab stands close by its short bed, in the way of the arm.
  car.customize('orange', [], 'pickup');
  const { sides } = car.spec.bed;
  const faults = [];
  let stood = 0;
  for (const site of CARGO_SITES.filter(each => each.machine)) {
    for (let way = 0; way < 8; way++) {
      const root = new THREE.Group();
      const heading = (way * Math.PI) / 4;
      const { x, z } = site.stop;
      car.root.position.set(x, drivingHeight(x, z), z);
      car.root.rotation.set(0, heading, 0);
      root.add(car.root);
      const loader = createLoader(root, site, { sample: drivingHeight, top: 1.2 });
      // Nose or tail on to the machine there may be no room: the car stops short of there.
      const { front, back, half } = car.size;
      const corners = [-half, 0, half].flatMap(across => [-front, back].map(along => [across, along]));
      const inside = corners.some(([across, along]) => {
        const cx = x + across * Math.cos(heading) + along * Math.sin(heading);
        const cz = z - across * Math.sin(heading) + along * Math.cos(heading);
        return loader.circles.some(circle => Math.hypot(cx - circle.x, cz - circle.z) < circle.radius);
      });
      if (inside) continue;
      stood++;
      const over = car.load.group.getWorldPosition(new THREE.Vector3());
      over.y += sides;
      const transfer = { time: 0, cycle: MACHINE.cycle, scoops: 2 };
      const loading = MACHINE.reach + 2 * MACHINE.cycle;
      const lines = watch(
        {
          root,
          ground: drivingHeight,
          statics: [{ name: 'car', object: car.root }],
          machines: [
            {
              name: 'excavator',
              root: loader.mesh,
              parts: loader.parts,
              digs: [{ x: site.stock.x, z: site.stock.z, radius: 3.2 }],
            },
          ],
        },
        (scene, dt, time) => {
          transfer.time = time;
          loader.update(dt, time < loading ? transfer : null, over);
        },
        loading + 4,
        0.1,
      );
      faults.push(...lines.map(line => `${site.id}, ${way * 45}°: ${line}`));
    }
  }
  assert.deepEqual(faults, []);
  assert.ok(stood > 24, `the car stood ${stood} ways`);
});
