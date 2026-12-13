import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { segmentDistance } from '../src/core/math.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { ISLAND, TRACKS } from '../src/world/layout.js';
import { drivingHeight, terrainHeight } from '../src/world/terrain.js';
import { buildIsland } from '../src/world/landmarks/island.js';
import { buildIslandTown } from '../src/world/landmarks/islandtown.js';
import { buildIslandWild } from '../src/world/landmarks/islandwild.js';
import { FISSURE, LAVA_LAKE, TONGUE, buildVolcano } from '../src/world/landmarks/volcano.js';
import { distanceTo, trapsBetween } from './footgaps.js';
import { steerTowards } from './helpers.js';

const STEP = 1 / 60;
const { cone } = ISLAND;

function built(build) {
  const group = new THREE.Group();
  const obstacles = [];
  const result = build(group, obstacles);
  return { group, obstacles, result };
}

const volcano = built(buildVolcano);
const island = [buildIsland, buildIslandWild, buildIslandTown].map(built);
const solid = [...volcano.obstacles, ...island.flatMap(place => place.obstacles)];

test('the lava lake lies in the crater’s floor, its edge under the crater’s walls, well below the rim and the lookout', () => {
  const { x, z, level, reach } = LAVA_LAKE;
  for (let k = 0; k < 96; k++) {
    const a = (k / 96) * Math.PI * 2;
    const ground = terrainHeight(x + Math.cos(a) * reach, z + Math.sin(a) * reach);
    assert.ok(ground > level + 0.4, `the lake’s edge shows at ${((a * 180) / Math.PI).toFixed(0)}°`);
  }
  assert.ok(Math.hypot(x - cone.x, z - cone.z) + reach < cone.rim - 6, 'inside the crater');
  assert.ok(terrainHeight(ISLAND.crater.x, ISLAND.crater.z) - level > 6, 'well below the lookout');
});

test('the volcano is drawn with three meshes: the lava with its rocks, the crater’s walls and the plume', () => {
  const meshes = [];
  volcano.group.traverse(mesh => mesh.isMesh && meshes.push(mesh));
  assert.equal(meshes.length, 3);
  for (const mesh of meshes) assert.equal(mesh.castShadow, false);
  const plume = meshes.find(mesh => mesh.isInstancedMesh);
  assert.ok(plume.material.transparent && !plume.material.depthWrite);
  assert.ok(plume.count <= 64, `${plume.count} puffs`);
  for (const mesh of meshes.filter(m => m !== plume)) assert.ok(!mesh.material.transparent);
  // It glows by itself: no light of its own.
  volcano.group.traverse(object => assert.ok(!object.isLight));
});

test('everything solid of the volcano stands clear of the island’s roads and tracks, with no gap a car could be caught in', () => {
  const roads = [ISLAND.loop, ISLAND.townStreet, ISLAND.quayRoad];
  const tracks = TRACKS.filter(track => track.laid === 'island').map(track => track.path);
  for (const o of volcano.obstacles) {
    for (const path of [...roads, ...tracks]) {
      const margin = roads.includes(path) ? 4.5 : 3;
      for (const p of path.samples) {
        const d = distanceTo(o, p.x, p.z);
        assert.ok(d > margin, `${d.toFixed(2)} m from a way at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
      }
    }
  }
  for (const a of volcano.obstacles) {
    for (const b of solid) {
      if (a === b) continue;
      const others = solid.filter(c => c !== a && c !== b);
      assert.ok(!trapsBetween(a, b, others), `a gap between ${JSON.stringify(a)} and ${JSON.stringify(b)}`);
    }
  }
});

const model = createCar();

/** A vehicle from the garage standing at `pose` among the island's solid things and the volcano's. */
function standing(name, pose) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(pose), name, wheels, { ...model.size });
  const world = createDrivingWorld(ride.state, { obstacles: solid });
  ride.state.y = drivingHeight(pose.x, pose.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  return { ride, world, car: ride.state };
}

/** How far the car is from the molten lava of the tongue or the fissure (its middle to their edge). */
function fromFlows(car) {
  let near = Infinity;
  const { points } = TONGUE;
  for (let k = 0; k + 1 < points.length; k++) {
    const [a, b] = [points[k], points[k + 1]];
    const { distance } = segmentDistance(car.x, car.z, a.x, a.z, b.x, b.z);
    near = Math.min(near, distance - Math.max(a.half, b.half));
  }
  for (let k = 0; k + 1 < FISSURE.length; k++) {
    const [a, b] = [FISSURE[k], FISSURE[k + 1]];
    near = Math.min(near, segmentDistance(car.x, car.z, a.x, a.z, b.x, b.z).distance - 0.35);
  }
  return near;
}

test('no car climbing the cone gets over the rim into the crater, nor on to the tongue of lava or the fissure', () => {
  const starts = [];
  for (let bearing = -180; bearing < 180; bearing += 20) {
    for (const r of [44, 62]) {
      const a = (bearing * Math.PI) / 180;
      const [x, z] = [cone.x + Math.cos(a) * r, cone.z + Math.sin(a) * r];
      if (solid.some(o => distanceTo(o, x, z) < 2.5)) continue;
      starts.push({ x, z, heading: Math.atan2(-(cone.x - x), -(cone.z - z)) });
    }
  }
  // From the lookout on the rim, straight at the lava.
  const { crater } = ISLAND;
  starts.push({ x: crater.x, z: crater.z, heading: Math.atan2(-(LAVA_LAKE.x - crater.x), -(LAVA_LAKE.z - crater.z)) });
  assert.ok(starts.length > 25);
  for (const name of ['offroader', 'crawler', 'sixwheeler']) {
    for (const start of starts) {
      const { ride, world, car } = standing(name, start);
      const memory = {};
      let closest = Infinity;
      let flows = Infinity;
      for (let i = 0; i < 60 * 25; i++) {
        const desired = Math.atan2(-(LAVA_LAKE.x - car.x), -(LAVA_LAKE.z - car.z));
        stepRide(ride, { forward: true, steer: steerTowards(car, desired, memory) }, STEP, world);
        closest = Math.min(closest, Math.hypot(car.x - cone.x, car.z - cone.z));
        flows = Math.min(flows, fromFlows(car));
      }
      const from = `${name} from ${start.x.toFixed(0)}, ${start.z.toFixed(0)}`;
      assert.ok(closest > cone.rim - 6, `${from} came ${closest.toFixed(1)} m from the crater’s middle`);
      assert.ok(flows > 0.5, `${from} came within ${flows.toFixed(2)} m of the lava down the flank`);
    }
  }
});
