import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { updateShown } from '../src/world/matrices.js';
import { createRandom } from '../src/core/math.js';

/** A tree of `count` objects hung from one another at random, some of them hidden. */
function tree(random, count) {
  const root = new THREE.Scene();
  const all = [root];
  while (all.length < count) {
    const object = random() < 0.5 ? new THREE.Mesh() : new THREE.Group();
    object.position.set(random() * 9, random() * 9, random() * 9);
    object.rotation.set(random() * 6, random() * 6, random() * 6);
    object.visible = random() < 0.8;
    all[Math.floor(random() * all.length)].add(object);
    all.push(object);
  }
  return { root, all };
}

/** Whether every one of `object`'s ancestors, and it, is shown. */
const shown = object => !object || (object.visible && shown(object.parent));

/** Where `object` stands, worked out from scratch. */
function standing(object) {
  const local = new THREE.Matrix4().compose(object.position, object.quaternion, object.scale);
  return object.parent ? standing(object.parent).multiply(local) : local;
}

test('everything shown stands where three.js would put it, however things move, hide and change places', () => {
  const random = createRandom(11);
  const { root, all } = tree(random, 120);
  const point = new THREE.Vector3();
  for (let frame = 0; frame < 200; frame++) {
    for (let k = 0; k < 4; k++) {
      const object = all[1 + Math.floor(random() * (all.length - 1))];
      const act = random();
      if (act < 0.4) object.position.x += random();
      else if (act < 0.6) object.rotation.y += random();
      else if (act < 0.8) object.visible = !object.visible;
      // Asking where something is works out what it hangs from too, but not what else hangs there.
      else if (act < 0.9) object.getWorldPosition(point);
      else {
        const next = all[Math.floor(random() * all.length)];
        let inside = false;
        for (let o = next; o; o = o.parent) if (o === object) inside = true;
        if (!inside) next.add(object);
      }
    }
    updateShown(root);
    for (const object of all) {
      if (!shown(object)) continue;
      const want = standing(object).elements;
      object.matrixWorld.elements.forEach((value, i) =>
        assert.ok(Math.abs(value - want[i]) < 1e-6 * Math.max(1, Math.abs(want[i])), `frame ${frame}`),
      );
    }
  }
});

test('taken off, and put back once what it hung from has moved, it stands where that is now', () => {
  const root = new THREE.Scene();
  const car = new THREE.Group();
  const shell = new THREE.Mesh();
  const lamp = new THREE.Mesh();
  shell.add(lamp);
  car.add(shell);
  root.add(car);
  updateShown(root);
  car.remove(shell);
  car.position.x = 500;
  updateShown(root);
  updateShown(root);
  car.add(shell);
  updateShown(root);
  for (const object of [shell, lamp]) assert.equal(object.matrixWorld.elements[12], 500);
});

test('what is hidden, and what has not moved, is not worked out again', () => {
  const root = new THREE.Scene();
  const still = new THREE.Group();
  const hidden = new THREE.Group();
  hidden.visible = false;
  root.add(still, hidden);
  for (let i = 0; i < 10; i++) {
    still.add(new THREE.Mesh());
    hidden.add(new THREE.Mesh());
  }
  updateShown(root);
  let worked = 0;
  root.traverse(object => {
    const { matrixWorld } = object;
    matrixWorld.multiplyMatrices = function (...args) {
      worked++;
      return THREE.Matrix4.prototype.multiplyMatrices.apply(this, args);
    };
  });
  updateShown(root);
  assert.equal(worked, 0);
  still.position.x = 1;
  updateShown(root);
  assert.equal(worked, 11, 'it and what hangs from it');
});
