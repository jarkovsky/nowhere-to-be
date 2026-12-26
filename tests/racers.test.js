import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { VEHICLES } from '../src/core/journal.js';
import { createCarState, stepDriving } from '../src/core/driving.js';
import { handlingOf } from '../src/core/handling.js';
import { settleWheels } from '../src/core/suspension.js';
import { strengthOf } from '../src/core/stucklorry.js';
import { createCar } from '../src/vehicles/car.js';
import { glassMaterial, satinMaterial } from '../src/vehicles/modelled.js';
import { flatWorld } from './helpers.js';

const RACERS = ['formula', 'gt', 'classic', 'dunebuggy'];
const car = createCar({ mud: false, headlight: false });
const dress = (vehicle, color = 'orange', decorations = []) => {
  car.customize(color, decorations, vehicle);
  return car;
};

/** The meshes of its body that show, with the material of each. */
function bodyMeshes() {
  const found = [];
  // What only casts its shadow is not seen.
  car.body.traverseVisible(object => object.isMesh && object.material.colorWrite && found.push(object));
  return found;
}

test('the racing cars and the dune buggy come last in the garage', () => {
  assert.deepEqual(VEHICLES.slice(-4), RACERS);
});

test('the racing coupe and the racing car from the 1930s stay silver whatever the paint, and wear it in their stripes', () => {
  for (const vehicle of ['gt', 'classic']) {
    const looks = ['orange', 'blue'].map(color => {
      dress(vehicle, color);
      const coat = bodyMeshes().filter(mesh => mesh.material === satinMaterial);
      assert.equal(coat.length, 1, `${vehicle}: one coat`);
      const colors = coat[0].geometry.attributes.color;
      const [r, g, b] = [colors.getX(0), colors.getY(0), colors.getZ(0)];
      assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 0.08, `${vehicle}: silver`);
      return bodyMeshes()
        .filter(
          ({ material }) => material !== satinMaterial && material !== glassMaterial && material.isMeshPhongMaterial,
        )
        .map(mesh => mesh.material.color.getHexString());
    });
    assert.ok(looks[0].length, `${vehicle}: painted parts`);
    assert.notDeepEqual(looks[0], looks[1], `${vehicle}: they take the paint`);
  }
  for (const vehicle of ['formula', 'dunebuggy']) {
    dress(vehicle);
    assert.ok(!bodyMeshes().some(mesh => mesh.material === satinMaterial), `${vehicle}: all in the paint`);
  }
});

test('nothing of them reaches the ground, and wheels out in the open, turned or lifted as far as they go, clear the body', () => {
  const ray = new THREE.Raycaster();
  const across = new THREE.Vector3();
  for (const vehicle of RACERS) {
    dress(vehicle);
    car.root.position.set(0, -0.06, 0);
    car.root.rotation.set(0, 0, 0);
    for (const wheel of car.wheels) wheel.pivot.rotation.y = 0;
    settleWheels(car, () => 0);
    car.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const mesh of bodyMeshes()) box.expandByObject(mesh);
    const { lock, travel } = handlingOf(vehicle, car.spec.wheels);
    assert.ok(box.min.y > 0.07, `${vehicle}: its foot is ${box.min.y.toFixed(3)} m up`);
    // Rays across the tyre of each front wheel out in the open, at full lock and at full travel, meet
    // nothing of the body. (The coupe's turn inside its arches.)
    if (vehicle === 'gt') continue;
    const solid = bodyMeshes();
    for (const wheel of car.wheels.filter(entry => entry.pivot.position.z < 0)) {
      const { x, z } = wheel.pivot.position;
      const { radius } = wheel;
      for (const turn of [-lock, 0, lock])
        for (const lift of [0, travel.up])
          for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
            across.set(Math.cos(turn), 0, -Math.sin(turn));
            const [along, up] = [Math.cos(a) * radius * 0.98, Math.sin(a) * radius * 0.98];
            const from = new THREE.Vector3(x, radius + lift + up, z)
              .add(new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(along))
              .addScaledVector(across, -0.1);
            ray.set(from, across);
            ray.far = 0.2;
            const hits = ray.intersectObjects(solid, false);
            assert.equal(hits.length, 0, `${vehicle}: its wheel turned ${turn} and lifted ${lift} meets the body`);
          }
    }
  }
});

test('every one of them keeps going over open grass, sand and snow on the slowest cruise, uphill too', () => {
  for (const vehicle of RACERS)
    for (const surface of ['grass', 'meadow', 'sand', 'snow'])
      for (const slope of [0, 0.15]) {
        const state = Object.assign(createCarState({ x: 0, z: 0, heading: 0 }), { handling: handlingOf(vehicle) });
        const world = { ...flatWorld({ surface }), height: (x, z) => -z * slope };
        for (let t = 0; t < 12; t += 1 / 60) stepDriving(state, { cruise: 6 }, 1 / 60, world);
        assert.ok(state.speed > 2, `${vehicle} on ${surface} up ${slope}: ${state.speed.toFixed(1)} m/s`);
      }
});

test('on tarmac the single-seater is the quickest of all, and the silver ones and the buggy follow in their order', () => {
  const top = name => handlingOf(name).top;
  for (const name of VEHICLES) if (name !== 'formula') assert.ok(top('formula') > top(name), name);
  assert.ok(top('gt') > top('classic') && top('classic') > top('dunebuggy'));
});

test('light as they are, they pull the stuck lorry out only gently', () => {
  for (const vehicle of RACERS) assert.ok(strengthOf(handlingOf(vehicle)) < strengthOf(handlingOf('van')), vehicle);
});
