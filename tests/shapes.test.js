import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRandom } from '../src/core/math.js';
import { PartsBuilder } from '../src/world/build.js';
import { birchGeometry, pineGeometry, roundTreeGeometry } from '../src/world/scenery.js';
import '../src/world/shadows.js';

const triangles = geometry => geometry.attributes.position.count / 3;
const sizeOf = geometry => {
  geometry.computeBoundingBox();
  return geometry.boundingBox.getSize(new THREE.Vector3());
};

test('trees far off are plainer, and about as tall and as wide as they are near by', () => {
  for (const shape of [pineGeometry, roundTreeGeometry, birchGeometry]) {
    const [near, mid, far, furthest] = ['near', 'mid', 'far', 'furthest'].map(distance => shape(distance));
    assert.ok(triangles(mid) < triangles(near) / 2, `${shape.name}: ${triangles(mid)} of ${triangles(near)}`);
    assert.ok(triangles(far) < triangles(mid), `${shape.name}: ${triangles(far)} of ${triangles(mid)}`);
    assert.ok(triangles(far) < triangles(near) / 2, `${shape.name}: ${triangles(far)} of ${triangles(near)}`);
    assert.ok(triangles(furthest) < triangles(far), `${shape.name}: ${triangles(furthest)} of ${triangles(far)}`);
    const size = sizeOf(near);
    for (const plain of [mid, far, furthest]) {
      const its = sizeOf(plain);
      for (const axis of ['x', 'y', 'z']) {
        const ratio = its[axis] / size[axis];
        assert.ok(ratio > 0.8 && ratio < 1.25, `${shape.name} is ${ratio.toFixed(2)} times its size along ${axis}`);
      }
    }
  }
});

test('faces buried inside other parts are left out, and nothing that can be seen is', () => {
  const build = () => {
    const parts = new PartsBuilder();
    parts.add(new THREE.IcosahedronGeometry(2, 0), '#6b8a45', { y: 4 });
    parts.add(new THREE.IcosahedronGeometry(1.4, 0), '#6b8a45', { x: 0.9, y: 5, z: 0.4, ry: 1 });
    parts.add(new THREE.IcosahedronGeometry(1.3, 0), '#6b8a45', { x: -1.1, y: 3.6, z: -0.5, ry: 2 });
    // An open tube hides nothing.
    parts.add(new THREE.CylinderGeometry(0.2, 0.3, 4, 5, 1, true), '#7a6d52', { y: 2 });
    return parts;
  };
  const whole = new THREE.Mesh(build().geometry());
  const left = new THREE.Mesh(build().dropBuried().geometry());
  assert.ok(triangles(left.geometry) < triangles(whole.geometry) - 5, `${triangles(left.geometry)} left`);
  const random = createRandom(3);
  const ray = new THREE.Raycaster();
  const middle = new THREE.Vector3(0, 4, 0);
  let hits = 0;
  for (let k = 0; k < 600; k++) {
    const from = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).setLength(12).add(middle);
    const to = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(6).add(middle);
    ray.set(from, to.sub(from).normalize());
    const [seen, now] = [whole, left].map(mesh => ray.intersectObject(mesh)[0]?.distance ?? null);
    if (seen !== null) hits++;
    assert.ok(seen === null ? now === null : Math.abs(seen - now) < 1e-6, `${seen} became ${now}`);
  }
  assert.ok(hits > 200, `${hits} rays hit`);
});

test('the shadow shaders are the ones that compare depths', () => {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  assert.match(chunk, /uniform sampler2DArrayShadow directionalShadowMap/);
  assert.match(chunk, /float getShadow\( sampler2DArrayShadow shadowMap/);
  // How many readings an edge takes is only what it is because Three.js calls it by this name.
  assert.match(THREE.ShaderChunk.lights_fragment_begin, /getShadow\( directionalShadowMap\[ i \]/);
});
