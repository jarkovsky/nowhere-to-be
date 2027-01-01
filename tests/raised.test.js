// The buildings the player stops at that are models made in Blender: the petrol station, the
// village garage, the hangar, the control tower and the halt. Each has its
// door and its pumps the way the game needs them, and is solid where it is drawn.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AIRFIELD, DESERT, FOOTHILLS, HALT, RAILWAY } from '../src/world/layout.js';
import { model } from '../src/world/models.js';
import { railLevel, terrainHeight } from '../src/world/terrain.js';
import { buildAirfield } from '../src/world/landmarks/airfield.js';
import { buildDesert } from '../src/world/landmarks/desert.js';
import { framer } from '../src/world/landmarks/frame.js';
import { buildFootGarage } from '../src/world/landmarks/footgarage.js';
import { buildRailway } from '../src/world/landmarks/railway.js';
import { LAMPS } from '../src/core/refuel.js';
import { createPumps } from '../src/world/pumps.js';

const BUILDINGS = ['controltower', 'footgarage', 'fuelcanopy', 'fuelpump', 'garageyard', 'halt', 'hangar', 'kiosk'];
const PLACES = {
  desert: buildDesert,
  garage: buildFootGarage,
  airfield: buildAirfield,
  railway: buildRailway,
};

/** Builds a place on its own: what it draws, and what is solid. */
function stand(build) {
  const scene = new THREE.Group();
  const obstacles = [];
  const made = build(scene, obstacles);
  scene.updateMatrixWorld(true);
  return { scene, obstacles, made };
}

/** What is hit first going from one place to another, as how far along, or null. */
function hit({ scene }, from, to) {
  const start = new THREE.Vector3(...from);
  const way = new THREE.Vector3(...to).sub(start);
  const ray = new THREE.Raycaster(start, way.clone().normalize(), 0, way.length());
  const solid = [];
  scene.traverse(node => node.isMesh && !node.material.transparent && solid.push(node));
  return ray.intersectObjects(solid, false)[0]?.distance ?? null;
}

/** How many things are drawn, all told or only those of the place itself, without what stands about in it at a place of its own. */
function drawn(node, { still = false } = {}) {
  if (still && node.position.lengthSq() > 1) return 0;
  return node.children.reduce((sum, child) => sum + drawn(child, { still }), node.isMesh || node.isPoints ? 1 : 0);
}

test('each building is within what a thing that stands once may weigh', () => {
  for (const name of BUILDINGS) {
    const found = model(name);
    assert.equal(found.kind, 'prop', name);
    const triangles = [...found.nodes.values()].reduce((sum, node) => sum + node.triangles, 0);
    assert.ok(triangles <= 3000, `${name} has ${triangles} triangles`);
  }
});

test('each place is drawn in a few calls, one of them for its glass', () => {
  for (const [name, most] of Object.entries({ desert: 9, garage: 3, airfield: 7, railway: 6 })) {
    const count = drawn(stand(PLACES[name]).scene, { still: true });
    assert.ok(count <= most, `${name}: ${count}`);
  }
});

test('the kiosk and the control tower are in the way of a car where they are drawn', () => {
  const tower = AIRFIELD.tower;
  const level = terrainHeight(tower.x, tower.z);
  const airfield = stand(buildAirfield);
  const block = airfield.obstacles.find(({ x, z, halfX }) => halfX && x === tower.x && z === tower.z);
  for (const [dx, dz, half] of [
    [1, 0, block.halfX],
    [-1, 0, block.halfX],
    [0, 1, block.halfZ],
    [0, -1, block.halfZ],
  ]) {
    const from = [tower.x + dx * 12, level + 1, tower.z + dz * 12];
    const wall = 12 - hit(airfield, from, [tower.x, level + 1, tower.z]);
    assert.ok(wall < half + 0.3 && wall > half - 0.5, `the tower's wall is ${wall} out, and it is solid to ${half}`);
  }
  const desert = stand(buildDesert);
  const { at, local } = framer(DESERT.station);
  const shop = desert.obstacles.find(
    ({ x, z, halfX }) => halfX && Math.hypot(x - local(0, -8).x, z - local(0, -8).z) < 0.01,
  );
  for (const side of [-1, 1]) {
    const [from, to] = [at(side * 9, 1.2, -9), at(0, 1.2, -9)];
    const wall = 9 - hit(desert, [from.x, from.y, from.z], [to.x, to.y, to.z]);
    assert.ok(wall < shop.halfX + 0.05 && wall > shop.halfX - 0.6, `the shop's wall is ${wall} out`);
  }
});

test('a car can drive in at the hangar’s door and up to its back wall, and nowhere else', () => {
  const place = stand(buildAirfield);
  const { x, z } = AIRFIELD.hangar;
  const y = terrainHeight(AIRFIELD.x, (AIRFIELD.z0 + AIRFIELD.z1) / 2);
  for (const side of [-5.5, -2.5, 2.5, 5.5]) {
    const inside = hit(place, [x + 16, y + 0.5, z + side], [x - 6, y + 0.5, z + side]);
    assert.equal(inside, null, `the way in at ${side}`);
    const high = hit(place, [x + 16, y + 5, z + side], [x + 6, y + 5, z + side]);
    assert.equal(high, null, `the top of the door at ${side}`);
  }
  assert.ok(hit(place, [x - 5, y + 1.6, z + 1], [x - 12, y + 1.6, z + 1]) > 3, 'the back wall');
  for (const side of [-1, 1]) {
    assert.ok(hit(place, [x, y + 1, z], [x, y + 1, z + side * 12]) > 7.5, 'a side wall');
    assert.ok(hit(place, [x + 14, y + 1, z + side * 8], [x, y + 1, z + side * 8]) < 6, 'the front beside the door');
  }
  // The camera keeps under the roof: what it is told is under what is drawn.
  const [vault] = place.made.roofs;
  for (const side of [-7, -3, 0, 3, 7]) {
    const told = vault.read(x + 2, z + side, {}).height;
    const roof = hit(place, [x + 2, y + 1, z + side], [x + 2, y + 12, z + side]);
    assert.ok(roof + y + 1 > told, `the roof at ${side}: ${roof + 1} over ${told - y}`);
  }
});

test('the shop’s glass looks out at the pumps, and one can see in', () => {
  const place = stand(buildDesert);
  const { at } = framer(DESERT.station);
  const spot = (lx, ly, lz) => {
    const p = at(lx, ly, lz);
    return [p.x, p.y, p.z];
  };
  // From the pumps through the glass to the counter or the back wall, well behind the shop's front.
  for (const lx of [-3, -1, 1]) {
    const seen = hit(place, spot(lx, 1.9, -3), spot(lx, 1.9, -12));
    assert.ok(seen > 2.9 && seen < 6.2, `the room at ${lx}: ${seen}`);
  }
  assert.ok(hit(place, spot(0, 1.9, -14), spot(0, 1.9, -8)) < 3.6, 'the back wall is whole');
  // The canopy is over the cars either side of the island, clear of the tallest.
  for (const lz of [-0.4, 6.4]) {
    const under = hit(place, spot(3, 1, lz), spot(3, 9, lz));
    assert.ok(under > 3.8 && under < 3.95, `the canopy at ${lz}: ${under}`);
  }
});

test('the garage’s door is open on its room, with a car on the lift', () => {
  const place = stand(buildFootGarage);
  const { at } = framer(FOOTHILLS.garage);
  const spot = (lx, ly, lz) => {
    const p = at(lx, ly, lz);
    return [p.x, p.y, p.z];
  };
  assert.equal(hit(place, spot(-1.6, 0.8, -3), spot(-1.6, 0.8, -9)), null, 'under the car');
  const car = hit(place, spot(-1.6, 1.7, -3), spot(-1.6, 1.7, -9));
  assert.ok(car > 2.5 && car < 5, `the car at ${car}`);
});

test('the halt’s shelter is open to the line, and its platform is laid all the way', () => {
  const place = stand(buildRailway);
  const middle = (HALT.from + HALT.to) / 2;
  const level = railLevel(middle);
  const from = RAILWAY.offset(middle - 1, HALT.side * 1);
  const to = RAILWAY.offset(middle - 1, HALT.side * 7);
  const open = hit(place, [from.x, level + 1.9, from.z], [to.x, level + 1.9, to.z]);
  assert.ok(open > 3.5 && open < 4.6, `the back wall at ${open}`);
  // Off the joints between its slabs.
  for (let s = HALT.from + 0.25; s < HALT.to; s += 0.5) {
    const p = RAILWAY.offset(s, HALT.side * 2.4);
    const down = hit(place, [p.x, railLevel(s) + 2, p.z], [p.x, railLevel(s) - 1, p.z]);
    assert.ok(Math.abs(down - 1.25) < 0.05, `the platform at ${s}: ${down}`);
  }
});

test('the pump has its two lamps of a height in one mesh, and the model’s own face', () => {
  const scene = new THREE.Group();
  createPumps(scene);
  const [pump] = scene.children;
  // Its lamps, its wheel, its nozzle and the eight pieces of its hose: the window, the display and the holster are the model's.
  assert.equal(drawn(pump), LAMPS + 1 + 1 + 8);
});
