import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { VEHICLES } from '../src/core/journal.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { BOX } from '../src/world/landmarks/containers.js';
import { CRANES, LANDING_X, SHIP, buildPort, craneAt } from '../src/world/landmarks/port.js';
import { DOCKED, DOCK_BLOCKS, PORTAL, buildShipyard, hullBottom, portalAt } from '../src/world/landmarks/shipyard.js';
import { HARBOUR, SEA, TRACKS } from '../src/world/layout.js';
import { headingOf } from '../src/world/path.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, terrainHeight } from '../src/world/terrain.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);
const STEP = 1 / 60;
const { dock, front } = HARBOUR;
const own = name => landmarks.places[name].group.userData.obstacles;

test('the port, the shipyard and the town are landmarks of their own, each a handful of meshes', () => {
  // What is drawn at once: of a thing that has a plainer shape for far off, one or the other.
  const drawn = node => {
    const shown = node.isLOD ? node.levels.slice(0, 1).map(level => level.object) : node.children;
    return shown.reduce((sum, child) => sum + drawn(child), node.isMesh ? 1 : 0);
  };
  // The town has two quarters of houses, whose windows light, and the shapes that cast their shadows.
  // And the forklift on its quay, which is drawn by itself. What stands in numbers has a mesh for the whole shape and one for the
  // far one, and the containers' walls have nine between them, which are empty unless the camera is among the stacks.
  for (const [name, most] of Object.entries({ port: 32, shipyard: 14, porttown: 20 })) {
    const meshes = drawn(landmarks.places[name].group);
    assert.ok(meshes > 0 && meshes <= most, `${name}: ${meshes} meshes`);
  }
});

test('nothing of the port stands within 4.5 m of a road or 3 m of a track, nor in the way down into the dry dock', () => {
  const ways = [
    ['road', HARBOUR.road, 4.5],
    ['street', HARBOUR.street, 4.5],
    ['quayside', HARBOUR.quayside, 4.5],
    ['breakwater', HARBOUR.breakwater, 4.5],
    ['dock', HARBOUR.dockWay, 3],
    ...TRACKS.filter(t => t.laid === 'harbour').map(t => [t.id, t.path, 3]),
  ];
  const mine = [...own('port'), ...own('shipyard'), ...own('porttown')];
  const index = createObstacleIndex(mine);
  for (const [name, path, half] of ways) {
    for (let s = 0; s <= path.length; s += 1) {
      const p = path.at(s);
      for (const obstacle of index.near(p.x, p.z, half + 2)) {
        assert.equal(penetration(p.x, p.z, half, obstacle), null, `${name}: blocked ${s} m along`);
      }
    }
  }
});

test('the lanes between the cranes’ feet, the waiting containers and the stacks are wide enough to drive', () => {
  const feet = own('port').filter(o => o.halfX && Math.abs(o.halfZ - 3) < 0.01);
  assert.equal(feet.length, CRANES.length * 4);
  for (const foot of feet) {
    for (const stack of HARBOUR.containers.stacks) {
      const gapX = Math.abs(foot.x - stack.x) - foot.halfX - stack.halfX;
      const gapZ = Math.abs(foot.z - stack.z) - foot.halfZ - stack.halfZ;
      assert.ok(Math.max(gapX, gapZ) >= 5.7, `a foot ${Math.max(gapX, gapZ).toFixed(1)} m from a stack`);
    }
  }
  // Under each working crane the way along the apron between its legs is open either side of the waiting container.
  const landRail = HARBOUR.containers.rails[1].from.x;
  assert.ok(LANDING_X - BOX.width / 2 - (landRail + 1.2) >= 7, 'room on the land side');
  assert.ok(front - 3.95 - (LANDING_X + BOX.width / 2) >= 7, 'room on the sea side');
});

test('a crane’s container is only ever over the ship, high up, or on the container waiting under it, never in a car’s way', () => {
  const group = new THREE.Group();
  const port = buildPort(group, []);
  const working = CRANES.filter(c => c.working).length;
  const [spreaders, boxes] = ['spreader', 'carried'].map(name => group.children.filter(child => child.name === name));
  assert.ok(spreaders.length === working && boxes.length === working);
  for (let t = 0; t < 140; t += 0.25) {
    port.update(0.25, 0);
    for (let k = 0; k < working; k++) {
      const [spreader, carried] = [spreaders[k], boxes[k]];
      for (const mesh of [spreader, carried]) {
        const { x, y } = mesh.position;
        const bottom = mesh === carried ? y - BOX.height : y;
        if (x < front) {
          // Over the quay: no lower than the top of the container waiting there, and over it when that low.
          assert.ok(
            bottom >= SEA.quay + BOX.height - 0.01,
            `down to ${(bottom - SEA.quay).toFixed(1)} m over the quay`,
          );
          if (bottom < SEA.quay + 8) assert.ok(Math.abs(x - LANDING_X) < 0.5, 'low only over the waiting container');
        } else {
          assert.ok(bottom >= SEA.level + SHIP.freeboard, 'over the ship it stays above the deck');
        }
      }
    }
  }
  // The round goes from the ship to the apron and back.
  const along = Array.from({ length: 140 }, (_, t) => craneAt(t).along);
  assert.ok(Math.min(...along) === 0 && Math.max(...along) === 1);
});

test('the portal crane’s block is set down only on the plinth by the slipway or on the ship being built', () => {
  const group = new THREE.Group();
  const yard = buildShipyard(group, []);
  const meshes = [];
  group.traverse(m => m.isMesh && meshes.push(m));
  const block = meshes[meshes.length - 1];
  for (let t = 0; t < 170; t += 0.25) {
    yard.update(0.25, 0);
    const { y, z } = block.position;
    const bottom = y - 6;
    const overPlinth = z < HARBOUR.slipway.z0 - 3;
    const overShip = Math.abs(z - (HARBOUR.slipway.z0 + HARBOUR.slipway.z1) / 2) < 12;
    assert.ok(
      overPlinth || overShip || bottom > SEA.quay + 20,
      `the block ${bottom.toFixed(1)} m high at z ${z.toFixed(0)}`,
    );
    assert.ok(bottom >= SEA.quay + 1.19, 'never below the plinth');
  }
  assert.ok(portalAt(40).along === 1 && portalAt(0).along === 0);
  assert.ok(PORTAL.girder > SEA.quay + 40, 'tall enough to be seen from everywhere');
});

test('the ships float at the waterline in deep water, clear of the quay', () => {
  assert.ok(SHIP.length >= 120 && SHIP.length <= 180, `the container ship is ${SHIP.length} m long`);
  const keel = SEA.level - SHIP.draught;
  for (let lz = -SHIP.length / 2; lz <= SHIP.length / 2; lz += 10) {
    for (const across of [-SHIP.beam / 2, 0, SHIP.beam / 2]) {
      const [x, z] = [SHIP.x + across, SHIP.z - lz];
      assert.ok(terrainHeight(x, z) < keel - 1, `the sea floor under the ship at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
  }
  assert.ok(SHIP.x - SHIP.beam / 2 > front + 2, 'off the quay wall');
  assert.ok(SEA.level + SHIP.freeboard > SEA.quay + 5, 'its deck stands well above the quay');
});

test('the ship in the dry dock stands high enough for every vehicle to drive under it, on blocks clear of the way', () => {
  const model = createCar();
  let tallest = 0;
  for (const name of VEHICLES) {
    model.customize('orange', [], name);
    model.root.position.set(0, 0, 0);
    model.root.updateMatrixWorld(true);
    tallest = Math.max(tallest, new THREE.Box3().setFromObject(model.root).max.y);
  }
  const clear = DOCKED.keel - dock.floor;
  assert.ok(clear > tallest + 1.5, `${clear.toFixed(1)} m under the keel for a vehicle ${tallest.toFixed(1)} m tall`);
  assert.ok(hullBottom(0) === DOCKED.keel && hullBottom(11) > DOCKED.keel);
  // The blocks stand under the flat of the bottom, clear of the way down the ramp and along the floor.
  for (const block of DOCK_BLOCKS) {
    assert.ok(Math.abs(block.z - DOCKED.z) + block.half <= 6.1, 'under the flat of the bottom');
    for (let s = 0; s <= HARBOUR.dockWay.length; s += 1) {
      const p = HARBOUR.dockWay.at(s);
      assert.ok(Math.hypot(p.x - block.x, p.z - block.z) > 4.5, `a block by the way ${s} m along`);
    }
  }
  // The camera's roof under the hull.
  const roof = landmarks.roofs.find(r => Math.hypot(r.x - DOCKED.x, r.z - DOCKED.z) < 1);
  assert.ok(roof, 'a roof over the dock floor');
  const out = roof.read(DOCKED.x, DOCKED.z, {});
  assert.ok(Math.abs(out.height - DOCKED.keel) < 0.01 && out.outside === 0);
});

test('every vehicle drives along the dock’s floor under the ship, from by the gates to the head', () => {
  const model = createCar();
  for (const name of VEHICLES) {
    model.customize('orange', [], name);
    const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
    const spawn = { x: front - 14, z: DOCKED.z, heading: headingOf(-1, 0) };
    const ride = fitRide(createRide(spawn), name, wheels, { ...model.size });
    const world = createDrivingWorld(ride.state, { obstacles: solid, cropAt: landmarks.cropAt });
    ride.state.y = drivingHeight(spawn.x, spawn.z);
    stepRide(ride, {}, STEP, world, { held: true });
    let lowest = Infinity;
    for (let i = 0; i < 60 * 21 && ride.state.x > dock.x0 + 30; i++) {
      stepRide(ride, { cruise: true }, STEP, world);
      lowest = Math.min(lowest, ride.state.y);
    }
    assert.ok(ride.state.x < dock.x0 + 31, `the ${name} only got to x ${ride.state.x.toFixed(0)} under the ship`);
    assert.ok(Math.abs(ride.state.z - DOCKED.z) < 2.5, `the ${name} kept to the way under the keel`);
    assert.ok(Math.abs(lowest - dock.floor) < 1, `the ${name} on the floor`);
  }
});
