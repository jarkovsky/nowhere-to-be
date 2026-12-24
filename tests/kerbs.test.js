import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex } from '../src/core/collision.js';
import { VEHICLES } from '../src/core/journal.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { BoulderField } from '../src/world/boulderfield.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { quayEdges } from '../src/world/landmarks/harbour.js';
import { MARMOTS } from '../src/world/critterplaces.js';
import { HARBOUR, ISLAND, SEA, TRACKS } from '../src/world/layout.js';
import { buildScenery } from '../src/world/scenery.js';
import { PartsBuilder } from '../src/world/build.js';
import { terrainHeight } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const obstacles = [...buildScenery(scene).obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const model = createCar();

/** A vehicle from the garage, fitted out, standing at `spawn` ({ x, z, heading }) in `world` (made from its state). */
function standing(name, spawn, makeWorld) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(spawn), name, wheels, { ...model.size });
  const world = makeWorld(ride.state);
  ride.state.y = world.height(spawn.x, spawn.z);
  stepRide(ride, {}, STEP, world, { held: true });
  return { ride, world };
}

/** Drives `ride` in `world` towards (x, z) on cruise, or flat out, for up to `seconds`, calling `watch` each step. */
function driveTo(ride, world, { x, z }, seconds, watch, input = { cruise: true }) {
  const held = {};
  for (let i = 0; i < 60 * seconds; i++) {
    const desired = Math.atan2(-(x - ride.state.x), -(z - ride.state.z));
    stepRide(ride, { ...input, steer: steerTowards(ride.state, desired, held) }, STEP, world);
    if (watch?.(ride) === false) return;
  }
}

/**
 * A world of flat ground with a kerb across the way, `height` high, its faces sloped as a kerb a car
 * mounts is, half a metre across its foot and ten metres long, square across the Z axis at z = 0,
 * set in a height field of its own as the world's boulders are, and solid for anything that can't
 * climb it.
 */
function kerbWorld(height) {
  const field = new BoulderField(() => 0, 1, 100);
  const profile = [
    [-0.28, 0],
    [-0.1, height],
    [0.1, height],
    [0.28, 0],
  ].map(([z, y]) => new THREE.Vector2(z, y));
  const kerb = new THREE.ExtrudeGeometry(new THREE.Shape(profile), { depth: 10, bevelEnabled: false })
    .rotateY(Math.PI / 2)
    .translate(-5, 0, 0);
  kerb.setIndex(Array.from({ length: kerb.attributes.position.count }, (_, i) => i));
  const climb = field.add(kerb, new THREE.Matrix4().elements);
  const top = (x, z) => Math.max(0, field.topAt(x, z));
  return {
    climb,
    world: () => ({
      obstacles: createObstacleIndex([{ x: 0, z: 0, halfX: 5, halfZ: 0.2, rotation: 0, radius: 0, climb }]),
      dynamic: [],
      surface: () => 'road',
      slope: () => 0,
      height: top,
      boulderLift: top,
      isDriveable: () => true,
    }),
  };
}

test('every vehicle in the garage mounts a kerb as high as a passenger car does, its wheels riding up onto it and down off it', () => {
  const { climb, world } = kerbWorld(0.15);
  assert.ok(Math.abs(climb - 0.15) < 0.01, `a kerb ${climb.toFixed(2)} m high`);
  for (const name of VEHICLES) {
    const { ride, world: flat } = standing(name, { x: 0, z: 12, heading: 0 }, world);
    // How far its body, and the ground under its wheels, rise above where they rest on the flat.
    const [resting, flatGround] = [ride.chassis.height, ride.chassis.ground.height];
    let [rose, lifted, air, slowest] = [0, 0, 0, Infinity];
    driveTo(ride, flat, { x: 0, z: -40 }, 20, ({ state, chassis }) => {
      if (Math.abs(state.z) < 4) {
        rose = Math.max(rose, chassis.height - resting);
        lifted = Math.max(lifted, chassis.ground.height - flatGround);
        slowest = Math.min(slowest, state.speed);
      }
      air = Math.max(air, chassis.air);
      return state.z > -12;
    });
    assert.ok(ride.state.z < -12, `the ${name} was stopped by the kerb at ${ride.state.z.toFixed(1)}`);
    assert.ok(lifted > 0.05, `the ${name}'s wheels went through the kerb, rising ${lifted.toFixed(2)} m`);
    assert.ok(rose > 0.01 && rose < 0.12, `the ${name}'s body rose ${rose.toFixed(2)} m over the kerb`);
    assert.ok(air < 0.05, `the ${name} hopped over the kerb, ${air.toFixed(2)} s in the air`);
    assert.ok(slowest > 0.5, `the ${name} all but stopped at the kerb`);
  }
});

test('a kerb too high for a vehicle to climb holds it, and the rock crawler gets over it', () => {
  const { world } = kerbWorld(0.6);
  for (const [name, over] of [
    ['saloon', false],
    ['mercedes', false],
    ['formula', false],
    ['crawler', true],
  ]) {
    const { ride, world: flat } = standing(name, { x: 0, z: 12, heading: 0 }, world);
    driveTo(ride, flat, { x: 0, z: -40 }, 15, ({ state }) => state.z > -12);
    assert.equal(ride.state.z < -12, over, `the ${name} at ${ride.state.z.toFixed(1)}`);
  }
});

/** A vehicle standing at `spawn` in the real world, with everything solid in it. */
const inWorld = (name, spawn) =>
  standing(name, spawn, state => createDrivingWorld(state, { obstacles: solid, cropAt: landmarks.cropAt }));

test('the off-roader drives over the marmots’ rocks and the stepping stones at the mill’s ford, its wheels riding up over them', () => {
  // The stepping stones in a row across the shallows beside the track through the ford.
  const track = TRACKS.find(entry => entry.id === 'foot-mill').path;
  const { s } = track.nearest(-921.4, 1126.3);
  const ford = track.at(s);
  const right = { x: -ford.dz, z: ford.dx };
  const row = along => ({ x: ford.x + ford.dx * along + right.x * 4.6, z: ford.z + ford.dz * along + right.z * 4.6 });
  const rocks = [
    // Its left wheels along the row, from before the first stone to beyond the last.
    { what: 'the stepping stones', from: row(-14), to: row(14), over: row(0), aside: 0.75 },
    ...MARMOTS.map(({ x, z }) => ({ what: `the marmots' rock at (${x}, ${z})`, over: { x, z }, aside: 0.75 })),
  ];
  for (const rock of rocks) {
    // The stones from along their row; the marmots' rocks along the slope of their bench.
    const { x, z } = rock.over;
    const way = rock.from
      ? { x: rock.to.x - rock.from.x, z: rock.to.z - rock.from.z }
      : { x: terrainHeight(x, z - 1) - terrainHeight(x, z + 1), z: terrainHeight(x + 1, z) - terrainHeight(x - 1, z) };
    const length = Math.hypot(way.x, way.z);
    const [ux, uz] = [way.x / length, way.z / length];
    // Offset to its right, so the left wheels run over the rock.
    const [ox, oz] = [-uz * rock.aside, ux * rock.aside];
    const from = rock.from ?? { x: rock.over.x - ux * 12, z: rock.over.z - uz * 12 };
    const to = rock.to ?? { x: rock.over.x + ux * 12, z: rock.over.z + uz * 12 };
    const start = { x: from.x + ox, z: from.z + oz, heading: Math.atan2(-ux, -uz) };
    const end = { x: to.x + ox, z: to.z + oz };
    const { ride, world } = inWorld('offroader', start);
    let [lifted, air] = [0, 0];
    driveTo(ride, world, end, 25, ({ state, chassis }) => {
      lifted = Math.max(
        lifted,
        world.boulderLift(state.x - Math.cos(state.heading) * 0.8, state.z + Math.sin(state.heading) * 0.8),
      );
      air = Math.max(air, chassis.air);
      return (state.x - end.x) * ux + (state.z - end.z) * uz < -1;
    });
    const short = (end.x - ride.state.x) * ux + (end.z - ride.state.z) * uz;
    assert.ok(short < 1.5, `the off-roader was held ${short.toFixed(1)} m short going over ${rock.what}`);
    assert.ok(lifted > 0.15, `its wheels rose only ${lifted.toFixed(2)} m going over ${rock.what}`);
    assert.ok(air < 0.15, `it hopped going over ${rock.what}`);
  }
});

test('a rock taller than a little car can climb still stops it', () => {
  const tallest = MARMOTS.reduce((a, b) => (b.size[1] > a.size[1] ? b : a));
  const { ride, world } = inWorld('mercedes', { x: tallest.x - 12, z: tallest.z, heading: -Math.PI / 2 });
  driveTo(ride, world, { x: tallest.x + 12, z: tallest.z }, 15);
  assert.ok(ride.state.x < tallest.x, `the racing car drove over the marmots' rock to ${ride.state.x.toFixed(1)}`);
});

test('along every quay edge something that looks as if it holds a car stands at bumper height: a timber rail, or posts and a chain', () => {
  for (const [edges, guard] of [
    [HARBOUR.edges, 'rail'],
    [ISLAND.edges, 'chain'],
  ]) {
    const parts = new PartsBuilder();
    quayEdges(parts, [], edges, { guard });
    const mesh = parts.mesh();
    const caster = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    for (const { a, b, kind } of edges) {
      if (kind === 'ramp') continue;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
      // Which side the water is, as the quay's edge has it: the side the ground falls away to.
      const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const water =
        terrainHeight(mid.x + uz * 3, mid.z - ux * 3) < terrainHeight(mid.x - uz * 3, mid.z + ux * 3) ? 1 : -1;
      const [nx, nz] = [uz * water, -ux * water];
      for (let d = 1; d < length - 1; d += 1.5) {
        const p = { x: a.x + ux * d - nx * 0.4, z: a.z + uz * d - nz * 0.4 };
        caster.set(new THREE.Vector3(p.x, SEA.quay + 5, p.z), down);
        const hit = caster.intersectObject(mesh)[0];
        const top = hit ? hit.point.y - SEA.quay : 0;
        assert.ok(
          top > 0.45 && top < 1,
          `the ${guard} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) stands ${top.toFixed(2)} m`,
        );
      }
    }
  }
});

test('no vehicle, low or tall, goes over a quay’s rail or chain into the water, flat out', () => {
  const tries = [
    // The container quay, the fish quay, the corner between them and both sides of the island's inlet.
    { x: HARBOUR.front, z: -200, out: { x: 1, z: 0 } },
    { x: HARBOUR.fishFront, z: 150, out: { x: 1, z: 0 } },
    { x: (HARBOUR.front + HARBOUR.fishFront) / 2, z: HARBOUR.containers.z1, out: { x: 0, z: 1 } },
    { x: 1566, z: 423.5, out: { x: 0, z: -1 } },
    { x: 1585, z: 378, out: { x: 0, z: 1 } },
  ];
  for (const name of ['mercedes', 'formula', 'saloon', 'offroader', 'lorry', 'crawler']) {
    for (const edge of tries) {
      const start = {
        x: edge.x - edge.out.x * 16,
        z: edge.z - edge.out.z * 16,
        heading: Math.atan2(-edge.out.x, -edge.out.z),
      };
      const { ride, world } = inWorld(name, start);
      let beyond = -Infinity;
      driveTo(
        ride,
        world,
        { x: edge.x + edge.out.x * 20, z: edge.z + edge.out.z * 20 },
        8,
        ({ state }) => {
          beyond = Math.max(beyond, (state.x - edge.x) * edge.out.x + (state.z - edge.z) * edge.out.z);
        },
        { forward: true },
      );
      const where = `the ${name} at the edge at (${edge.x.toFixed(0)}, ${edge.z.toFixed(0)})`;
      assert.ok(beyond < -0.6, `${where} went ${beyond.toFixed(2)} m over it`);
      assert.ok(ride.state.y > SEA.quay - 0.5, `${where} went down off the quay`);
    }
  }
});
