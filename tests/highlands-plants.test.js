// What lies and grows on the highlands' ground close to the camera (src/world/landmarks/highlands-plants.js).
import './dom.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { runToEnd } from '../src/core/slices.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../src/world/highlands.js';
import {
  angelicaGeometry,
  bladesGeometry,
  campionGeometry,
  plantSlices,
  rubbleGeometry,
  willowGeometry,
} from '../src/world/landmarks/highlands-plants.js';
import { terrainHeight } from '../src/world/terrain.js';
import { testsOf } from './openland.js';

const test = testsOf(HIGHLANDS);

test('the small plants and stones are light and stand on the ground', () => {
  for (const [name, geometry, most, high] of [
    ['rubble', rubbleGeometry(7931), 150, 0.5],
    ['campion', campionGeometry(), 100, 0.6],
    ['lyme grass', bladesGeometry(15), 40, 1.2],
    ['cotton grass', bladesGeometry(11, { heads: 6 }), 110, 1.6],
    ['angelica', angelicaGeometry(), 260, 1.6],
    ['willow', willowGeometry(), 100, 0.4],
  ]) {
    const { position } = geometry.attributes;
    assert.ok(position.array.every(Number.isFinite), `${name}: not a number`);
    assert.ok((geometry.index?.count ?? position.count) / 3 <= most, `${name} is too heavy`);
    geometry.computeBoundingBox();
    assert.ok(geometry.boundingBox.min.y < 0 && geometry.boundingBox.min.y > -0.2, `${name} floats or is sunk`);
    assert.ok(geometry.boundingBox.max.y < high, `${name} is too tall`);
  }
});

test('nothing lies on the ways, in the water or under the ice, and there is something beside every way', () => {
  const kinds = [];
  const stood = [];
  const scatter = { addPatches: kind => kinds.push(kind), addSlices: ({ items }) => [stood.push(...items)] };
  runToEnd(plantSlices({ scatter }));
  assert.ok(kinds.length >= 6 && stood.length > 15);
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const check = () => {
    at.setFromMatrixPosition(matrix);
    assert.ok(!HIGHLANDS.wayAt(at.x, at.z, 0.2), `on a way at ${at.x}, ${at.z}`);
    assert.ok(terrainHeight(at.x, at.z) > HIGHLANDS.water(at.x, at.z), 'in the water');
    assert.ok(HIGHLANDS_LIE.iceAt(at.x, at.z) < 0.05, 'under the ice');
  };
  for (const one of stood) {
    matrix.copy(one.matrix);
    check();
  }
  /** How many of any kind there are in each patch, all kinds having the same patches. */
  const lies = new Uint16Array(kinds[0].count);
  for (const { count, most, grow } of kinds) {
    assert.ok(most > 0);
    for (let index = 0; index < count; index += 3) {
      const { matrices, colors } = grow(index);
      assert.equal(matrices.length / 16, colors.length / 3);
      lies[index] += matrices.length / 16;
      for (let k = 0; k < matrices.length; k += 16 * 5) {
        matrix.fromArray(matrices, k);
        check();
      }
    }
  }
  const within = Array.from(lies.keys()).filter(index => {
    if (index % 3) return false;
    const { x, z } = kinds[0].where(index);
    return HIGHLANDS.outside(x, z) < -20 && HIGHLANDS_LIE.iceAt(x, z) === 0 && !HIGHLANDS_LIE.river.isNear(x, z, 60);
  });
  const some = within.filter(index => lies[index] > 3).length;
  assert.ok(some > within.length * 0.7, `only ${some} of ${within.length} squares of the land have anything in them`);
});
