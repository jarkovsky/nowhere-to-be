import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { useModels } from '../src/vehicles/modelled.js';
import { rollingStock } from '../src/vehicles/rollingstock.js';
import { createSteamTrain, STOP_AT } from '../src/vehicles/steamtrain.js';
import { createTrain, railbus } from '../src/vehicles/train.js';
import { asItStands } from '../src/world/landmarks/workmodels.js';

const NOBODY = { x: 9999, z: 9999 };

/** Where a part's own point is in the world. */
const spot = (object, x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(object.matrixWorld);

/** An engine standing at the origin, its front to +Z, rolled so far. */
function engineAfter(metres, stock = rollingStock([{ file: 'steamengine' }], { radius: 6 })) {
  stock.place(0, new THREE.Matrix4());
  stock.roll(0, metres);
  stock.settle(new THREE.Vector3());
  return stock.vehicles[0].nodes;
}

test('the rods of the engine stay as long as they are and keep hold of each other all the way round', () => {
  const stock = rollingStock([{ file: 'steamengine' }], { radius: 6 });
  const { file } = stock.vehicles[0];
  const at = name => file.node(name).modelPosition;
  const long = at('rod.main.r').distanceTo(at('crosshead.r').clone().setX(at('rod.main.r').x));
  const thrust = at('rod.link.r').distanceTo(at('link.foot').clone().setX(at('rod.link.r').x));
  let [low, high] = [Infinity, -Infinity];
  for (let metres = 0; metres < 3; metres += 0.05) {
    const nodes = engineAfter(metres, stock);
    for (const side of ['r', 'l']) {
      // The rod's own -Z runs from the pin to the crosshead, which only slides.
      const [end, cross] = [spot(nodes[`rod.main.${side}`], 0, 0, -long), spot(nodes[`crosshead.${side}`])];
      assert.ok(
        end.distanceTo(cross) < 0.005,
        `${side}: the main rod is ${end.distanceTo(cross).toFixed(3)} m off the crosshead`,
      );
      assert.ok(Math.abs(cross.y - at('crosshead.r').y) < 1e-6, 'the crosshead left its bars');
      // The wheels carry the pin the rods are on.
      const pin = at('rod.main.r').y - at('wheel.mr').y;
      const held = spot(nodes[`wheel.m${side}`], 0, pin, 0);
      const rod = spot(nodes[`rod.coupling.${side}`]);
      assert.ok(Math.hypot(held.y - rod.y, held.z - rod.z) < 0.005, `${side}: the coupling rod is off its pin`);
    }
    const foot = spot(nodes['link.foot']);
    const reach = spot(nodes['rod.link.r'], 0, 0, -thrust);
    assert.ok(Math.hypot(foot.y - reach.y, foot.z - reach.z) < 0.005, 'the link is off its rod');
    low = Math.min(low, foot.z);
    high = Math.max(high, foot.z);
  }
  assert.ok(high - low > 0.15 && high - low < 0.5, `the link's foot swings ${(high - low).toFixed(2)} m`);
});

test('a wheel that rolls forward turns the way it goes, and the two sides are a quarter turn apart', () => {
  const pins = metres => {
    const nodes = engineAfter(metres);
    return ['r', 'l'].map(side => spot(nodes[`rod.coupling.${side}`]));
  };
  const [before, after] = [pins(0), pins(0.05)];
  // The left one starts at the top, and goes ahead, to +Z, as the engine does.
  assert.ok(after[1].z - before[1].z > 0.02, 'the left crank turned backwards');
  assert.ok(before[0].y < before[1].y - 0.2, 'the right crank is not a quarter turn from the left');
  assert.ok(after[0].y < before[0].y, 'the right crank, out in front, did not go down');
});

test('the trains are drawn in two calls near and one far off, all inside the ball they are looked for in', () => {
  for (const make of [scene => createSteamTrain(scene), scene => createTrain(scene)]) {
    const scene = new THREE.Scene();
    const train = make(scene);
    assert.ok(train.mesh.isSkinnedMesh);
    const lod = train.mesh.parent.parent;
    assert.deepEqual(
      lod.levels.map(({ object }) => (object.isMesh ? 1 : object.children.length)),
      [2, 1],
    );
    // All of it is within the ball it is looked for in.
    const { boundingSphere, matrixWorld } = train.mesh;
    const ball = boundingSphere.clone().applyMatrix4(matrixWorld);
    const { position } = asItStands(train.mesh).attributes;
    const point = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 7) assert.ok(ball.containsPoint(point.fromBufferAttribute(position, i)));
  }
});

test('the lamps of the steam train are brighter at night, near and far, and nothing else is', () => {
  const train = createSteamTrain(new THREE.Scene());
  const [near, far] = [train.mesh, train.mesh.parent.parent.levels[1].object];
  const before = [near, far].map(mesh => mesh.geometry.attributes.color.array.slice());
  train.update(0.01, { night: 1 });
  [near, far].forEach((mesh, i) => {
    const { array } = mesh.geometry.attributes.color;
    const changed = array.reduce((sum, value, k) => sum + (value !== before[i][k] ? 1 : 0), 0);
    assert.ok(changed > 100 && changed < array.length * 0.1, `${changed} of ${array.length} changed`);
  });
  train.update(0.01, { night: 0 });
  assert.deepEqual(near.geometry.attributes.color.array, before[0]);
});

test('without the models both trains are built in code and run as before', () => {
  useModels(false);
  try {
    const steam = createSteamTrain(new THREE.Scene());
    const local = createTrain(new THREE.Scene());
    assert.ok(!steam.mesh.isSkinnedMesh);
    assert.equal(local.mesh, null);
    assert.ok(railbus().isMesh);
    steam.moveTo(STOP_AT - 60, 6);
    for (let t = 0; t < 30; t += 0.1) {
      steam.update(0.1, { player: NOBODY });
      local.update(0.1, { player: NOBODY });
    }
    assert.equal(steam.getState().phase, 'run');
    assert.ok(local.colliders.length > 5);
  } finally {
    useModels(true);
  }
});
