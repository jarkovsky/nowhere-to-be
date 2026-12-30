// A far land that is left is let go of whole (see drop in farbuild.js): the rest of the game holds what it
// held before the land was built, and what is built when the car comes back is the same land.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { createChaseCamera } from '../src/core/camera.js';
import { createObstacleIndex } from '../src/core/collision.js';
import { COMING, GONE, THERE, createFarLands } from '../src/world/farbuild.js';
import { FAR_LANDS, farFrom } from '../src/world/farlands.js';
import { OUTER_ROAD, RING_ROAD, ROAD, WINCH_ANCHORS } from '../src/world/layout.js';
import { BOULDERS, terrainHeight } from '../src/world/terrain.js';
import { createTrailers } from '../src/world/trailers.js';
import { createWinchWorld } from '../src/world/winch.js';
import { drive, stretch } from './farland.js';

// Some of what is filled in goes by the clock, as much as there is time for: here there is always time.
performance.now = () => 0;

/** What stands in the rest of the world, a little of it: two things near each land's road, and a roof, a shelter and a rock elsewhere. */
const others = FAR_LANDS.flatMap(({ road, border }) => [
  { ...road.offset(border - 20, 30), radius: 1 },
  { ...road.offset(border - 40, -40), halfX: 4, halfZ: 6, rotation: 0.4, radius: 0.2, tall: 9 },
]);

/** The parts of the game that are told of a land, as game.js puts them together. */
function world(sender) {
  const scene = new THREE.Scene();
  const solid = createObstacleIndex(others);
  const lists = { occluders: [new THREE.Mesh(new THREE.BoxGeometry())], roofs: [{ id: 'roof' }], shelters: [{}] };
  const camera = new THREE.PerspectiveCamera();
  const chase = createChaseCamera(camera, { ...lists, roofs: null, groundHeight: terrainHeight, obstacles: others });
  const winch = createWinchWorld(scene, { camera });
  const [built, left] = [[], []];
  const lands = createFarLands(scene, {
    ...lists,
    sender,
    built(root, added, land) {
      built.push({ root, added, land });
      solid.add(added);
      chase.addObstacles(added);
      land.anchors?.forEach(winch.addAnchor);
    },
    left(root, added, land) {
      left.push(land);
      solid.remove(added);
      chase.removeObstacles(added);
      land.anchors?.forEach(winch.removeAnchor);
    },
  });
  const eye = new THREE.PerspectiveCamera(50, 1.5, 0.5, 1900);
  const sun = new THREE.DirectionalLight();
  const look = (x, z, options) => {
    eye.position.set(x, terrainHeight(x, z) + 4, z);
    eye.updateMatrixWorld();
    lands.update(1 / 60, eye, sun, options);
  };
  return { scene, solid, lists, camera, chase, winch, lands, built, left, look };
}

/** A print of all that is drawn under `root`: its shapes, and where their copies stand. */
function printOf(root) {
  const hash = createHash('sha1');
  root.traverse(({ name, geometry, count, instanceMatrix, instanceColor }) => {
    hash.update(`${name} ${count}`);
    if (!geometry) return;
    for (const attribute of [...Object.values(geometry.attributes), geometry.index, instanceMatrix, instanceColor]) {
      const array = attribute && (attribute.data ?? attribute).array;
      if (array) hash.update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
    }
  });
  return hash.digest('hex');
}

/** What each of `obstacles` is, but for which object it is. */
const plan = obstacles => JSON.stringify(obstacles);

for (const land of FAR_LANDS) {
  test(`nothing is left of the ${land.id} once it is let go of, and it is the same land when it is built again`, () => {
    const { solid, lists, winch, lands, built, left, look, scene } = world();
    const held = () => ({
      cells: solid.size(),
      stones: [BOULDERS.boulders.length, BOULDERS.cells.size, BOULDERS.reached.reduce((sum, flag) => sum + flag, 0)],
      anchors: [...WINCH_ANCHORS],
      trunks: winch.colliders.map(({ x, z }) => [x, z]),
      ...Object.fromEntries(Object.entries(lists).map(([kind, list]) => [kind, [...list]])),
      drawn: [...scene.children],
    });
    const before = held();
    // From just inside its fence, along its road.
    const way = stretch(land.road, land.border, land.border + 180);
    const visit = () => {
      lands.near(land.x, land.z);
      look(land.x, land.z);
      const { root, added } = built.at(-1);
      return { print: printOf(root), plan: plan(added), driven: drive(way, solid), added, held: held() };
    };
    const first = visit();
    assert.ok(first.added.length > 500 && first.held.cells > before.cells);
    assert.equal(first.driven.problem, null);
    look(0, 0);
    assert.equal(lands.getState()[land.id], 'asleep');
    assert.deepEqual(left, [land]);
    assert.deepEqual(held(), before);
    for (const { x, z, ax = x, az = z } of first.added)
      for (const found of solid.near(ax, az, 1)) assert.ok(others.includes(found), 'nothing solid is left behind');

    const second = visit();
    assert.equal(built.length, 2);
    assert.equal(second.print, first.print, 'the same shapes in the same places');
    assert.equal(second.plan, first.plan, 'and the same things to bump into');
    assert.deepEqual(second.driven, first.driven, 'which are met just as they were');
    assert.equal(second.held.occluders.length, first.held.occluders.length);
    look(0, 0);
    assert.deepEqual(held(), before);
  });
}

test('a land that is left before it is all there is let go of too', async () => {
  const waiting = new Set();
  // Sent to the graphics card in a few slices, once the game was told of it and before it is awake.
  const sender = {
    *sending(root) {
      waiting.add(root);
      yield 'sent';
      yield 'sent';
    },
    forget: root => waiting.delete(root),
    full: () => false,
  };
  const { lands, built, left, look, solid, scene } = world(sender);
  await lands.prepare();
  const cells = solid.size();
  const [land] = FAR_LANDS;
  const standing = scene.children.length;
  // Left at a few stages: with its ground laid, half filled, and handed to the game but not awake.
  for (const slices of [40, 900, Infinity]) {
    const had = built.length;
    for (let k = 0; k < slices && built.length === had; k++) lands.step(land.x, land.z, 0);
    assert.equal(lands.getState()[land.id], 'coming');
    look(0, 0);
    assert.equal(lands.getState()[land.id], 'asleep');
  }
  assert.equal(built.length, 1);
  assert.equal(left.length, 1);
  assert.equal(waiting.size, 0, 'none of it still waits to be sent');
  assert.equal(solid.size(), cells);
  assert.equal(scene.children.length, standing);
});

test('going to and fro at the edge of a land builds it once', async () => {
  const { lands, built, look } = world();
  await lands.prepare();
  const [land] = FAR_LANDS;
  const { x, z } = land.road.at(land.border);
  // Straight in from the border, towards the middle of the world.
  const away = d => [x - (x / Math.hypot(x, z)) * d, z - (z / Math.hypot(x, z)) * d];
  for (let k = 0; k < 6; k++) {
    for (const d of [COMING - 40, GONE - 40]) {
      const at = away(d);
      assert.ok(Math.abs(farFrom(land, ...at) - d) < 1);
      while (lands.waiting(...at)) lands.step(...at, 1000);
      look(...at);
    }
  }
  assert.equal(built.length, 1);
});

test('a land stays while the car is there, wherever it is looked at from', () => {
  const { lands, look } = world();
  const [land] = FAR_LANDS;
  lands.near(land.x, land.z);
  look(0, 0, { car: land });
  assert.equal(lands.getState()[land.id], 'awake');
  look(0, 0, { car: { x: 0, z: 0 } });
  assert.equal(lands.getState()[land.id], 'asleep');
});

test('a trailer left standing in a land stands there still when the car comes back', () => {
  const { lands, look, scene } = world();
  const trailers = createTrailers(scene);
  const entity = trailers.set.entities.find(({ status }) => status === 'standing');
  const [land] = FAR_LANDS;
  const { x, z } = land.road.offset(land.border + 120, 2);
  Object.assign(entity.state, { x, z });
  entity.placed = false;
  const { root } = entity.model;
  const come = at => {
    if (at === land) lands.near(land.x, land.z);
    look(at.x, at.z);
    trailers.update(1 / 60, {
      x: at === land ? x + 8 : at.x,
      z: at === land ? z : at.z,
      heading: 0,
      speed: 0,
      back: 2,
    });
    return [root.visible, entity.status, ...root.position.toArray(), ...root.quaternion.toArray()];
  };
  const left = come(land);
  assert.equal(left[0], true);
  assert.ok(Math.abs(root.position.x - x) < 5 && Math.abs(root.position.z - z) < 5);
  assert.equal(come({ x: 0, z: 0 })[0], false);
  assert.equal(lands.getState()[land.id], 'asleep');
  assert.deepEqual(come(land), left);
  assert.equal(lands.getState()[land.id], 'awake');
});

test('the camera keeps out of the buildings of a land, and of nothing once it is let go of', () => {
  const { lands, built, look, ...own } = world();
  /** Where the camera stands with the car on the far side of a building from it, facing away. */
  const view = ({ camera, chase }, { x, z, halfX, halfZ }) => {
    const car = { x, z: z - Math.max(halfX, halfZ) - 3, heading: 0, speed: 0, grade: 0 };
    car.y = terrainHeight(car.x, car.z);
    chase.setMode('chase');
    chase.snap(car, {});
    return camera.position.toArray();
  };
  let buildings = 0;
  for (const land of FAR_LANDS) {
    lands.near(land.x, land.z);
    const tall = built.at(-1).added.filter(one => one.tall);
    const there = tall.map(one => view(own, one));
    look(0, 0);
    const gone = tall.map(one => view(own, one));
    // As it is with a camera that never knew of them.
    const fresh = world();
    const never = tall.map(one => view(fresh, one));
    assert.deepEqual(gone, never);
    tall.forEach((_, k) => assert.notDeepEqual(there[k], gone[k], `a building in the ${land.id} is kept out of`));
    buildings += tall.length;
  }
  assert.ok(buildings >= 5);
});

test('a lap of the roads round the world starts no land, and one that is driven to is there in time', async () => {
  // The fastest car in the garage. What it comes to is asked for where it is and where it will be in 5 s if it goes
  // straight on, either way round.
  const speed = 15.2;
  for (const land of FAR_LANDS) {
    for (const road of [ROAD, RING_ROAD, OUTER_ROAD]) {
      const nearest = Math.min(
        ...road.samples.flatMap(({ x, z, dx, dz }) =>
          [-5, 0, 5].map(s => farFrom(land, x + dx * speed * s, z + dz * speed * s)),
        ),
      );
      assert.ok(
        nearest > COMING + 10,
        `the ${land.id} begins ${(nearest - COMING).toFixed(0)} m off a road round the world`,
      );
    }
  }
  // Straight for the mouth, on a machine that gets through four slices a frame: a
  // laptop does some seven in the least time a frame has for it (see buildLater in game.js).
  const slices = 4;
  const { lands } = world();
  await lands.prepare();
  for (const land of FAR_LANDS) {
    const { x, z } = land.road.at(land.border);
    const out = Math.hypot(x, z);
    let far = COMING + 20;
    while (lands.getState()[land.id] !== 'awake' && far > 0) {
      far -= speed / 60;
      const at = [x - (x / out) * far, z - (z / out) * far];
      for (let k = 0; k < slices && lands.waiting(...at); k++) lands.step(...at, 0);
    }
    assert.ok(far > THERE, `the ${land.id} is there ${far.toFixed(0)} m off`);
  }
});
