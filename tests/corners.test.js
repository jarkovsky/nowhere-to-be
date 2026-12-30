import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { gathered } from '../src/world/corners.js';

test('the corners of a shape are gathered just as three.js gathers them', () => {
  const round = new THREE.IcosahedronGeometry(1.7, 4);
  const bare = round.clone();
  bare.deleteAttribute('normal');
  bare.deleteAttribute('uv');
  const box = new THREE.BoxGeometry(1, 2, 3, 4, 4, 4);
  for (const [name, geometry] of Object.entries({ round, bare, box, loose: box.toNonIndexed() })) {
    for (const tolerance of [1e-4, 1e-2]) {
      const [ours, theirs] = [gathered(geometry, tolerance), mergeVertices(geometry, tolerance)];
      assert.deepEqual([...ours.index.array], [...theirs.index.array], name);
      for (const key in theirs.attributes)
        assert.deepEqual(ours.attributes[key].array, theirs.attributes[key].array, `${name} ${key}`);
    }
  }
  assert.ok(gathered(bare).attributes.position.count < bare.attributes.position.count / 5);
});
