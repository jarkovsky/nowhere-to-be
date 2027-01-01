// Keeping each corner of a shape once (src/world/indexing.js): the triangles drawn must be the very same ones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { PartsBuilder, letGoOfShades } from '../src/world/build.js';
import { indexing } from '../src/world/indexing.js';

const run = geometry => [...indexing(geometry)].length;
/** What each corner of each triangle says, in the order they are drawn: a list for every attribute. */
const told = ({ index, attributes }) => {
  const count = (index ?? attributes.position).count;
  const corners = Array.from({ length: count }, (_, i) => (index ? index.getX(i) : i));
  return Object.fromEntries(
    Object.entries(attributes).map(([name, attribute]) => [
      name,
      corners.flatMap(i => Array.from({ length: attribute.itemSize }, (_, k) => attribute.getComponent(i, k))),
    ]),
  );
};
/** A row of balls and boxes, some with panes that are lit. */
const row = many => {
  const parts = new PartsBuilder({ bevel: 0.05 });
  for (let i = 0; i < many; i++) {
    const shape = i % 3 ? new THREE.BoxGeometry(1, 2, 1, 2, 2, 2) : new THREE.SphereGeometry(1, 12, 8);
    if (i % 4 === 1)
      shape.setAttribute(
        'glow',
        new THREE.BufferAttribute(new Float32Array(shape.attributes.position.count).fill(i), 1),
      );
    parts.add(shape, ['#8a5b3c', '#d8d2c0', '#44606e'][i % 3], { x: i * 1.5, ry: i });
  }
  return parts;
};

test('a shape whose corners are kept once draws the same triangles, in the same order, in less room', () => {
  const geometry = row(40).geometry();
  const [before, corners] = [told(geometry), geometry.attributes.position.count];
  assert.ok(run(geometry) > 2);
  assert.ok(geometry.attributes.position.count < corners * 0.6, `${geometry.attributes.position.count} of ${corners}`);
  assert.ok(geometry.index.array instanceof Uint16Array);
  assert.deepEqual(told(geometry), before);
  // And again once the shades are kept in short: they are still those of the same corners.
  const [plain, short] = [row(40).geometry(), row(40).geometry()];
  plain.computeVertexNormals();
  short.computeVertexNormals();
  letGoOfShades(new THREE.Mesh(short));
  assert.ok(short.index && short.attributes.normal.isInterleavedBufferAttribute);
  const [is, was] = [told(short), told(plain)];
  assert.deepEqual(is.position, was.position);
  assert.deepEqual(is.glow, was.glow);
  for (const [name, off] of Object.entries({ normal: 0.005, color: 1e-5 }))
    assert.ok(
      is[name].every((value, i) => Math.abs(value - was[name][i]) < off),
      name,
    );
});

test('a shape of more corners than two bytes can number takes four to a number', () => {
  const geometry = new THREE.PlaneGeometry(300, 300, 300, 300).toNonIndexed();
  const before = told(geometry);
  run(geometry);
  // A few are missed, as only so many are remembered.
  assert.ok(geometry.attributes.position.count < 301 * 301 * 1.1, `${geometry.attributes.position.count}`);
  assert.ok(geometry.index.array instanceof Uint32Array);
  const after = told(geometry);
  for (const name in before)
    assert.ok(
      after[name].every((value, i) => value === before[name][i]),
      name,
    );
});

test('what is known of the parts of a shape by the corners of its triangles stays true', () => {
  const parts = new PartsBuilder();
  const near = new THREE.SphereGeometry(1, 16, 12);
  for (let i = 0; i < 6; i++) {
    parts.addNearAndFar(
      [[near, '#8a5b3c', { x: i * 3 }]],
      [[new THREE.BoxGeometry(2, 2, 2), '#8a5b3c', { x: i * 3 }]],
      {
        ...{ x: i * 3, y: 0, z: 0 },
        ...{ apart: 0.1 * (i + 1), outline: 0.1 },
      },
    );
  }
  parts.box(20, 1, 1, '#ffffff');
  const mesh = parts.mesh();
  const { geometry } = mesh;
  const before = told(geometry);
  const { near: first, far } = structuredClone(geometry.userData);
  letGoOfShades(mesh);
  assert.ok(geometry.index);
  assert.deepEqual([geometry.userData.near, geometry.userData.far], [first, far]);
  assert.equal(geometry.index.count, first + far.reduce((sum, thing) => sum + thing.far, 0));
  assert.deepEqual(told(geometry).position, before.position);
});

test('what moves, what has its triangles listed and what is small is left as it is', () => {
  const moving = row(20).geometry();
  moving.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const listed = new THREE.SphereGeometry(1, 40, 40);
  const small = new PartsBuilder().box(1, 1, 1, '#8a5b3c').geometry();
  for (const geometry of [moving, listed, small]) {
    const { index, attributes } = geometry;
    const was = { ...attributes };
    run(geometry);
    assert.equal(geometry.index, index);
    assert.deepEqual(geometry.attributes, was);
  }
  // Nothing in it is said twice.
  const apart = new THREE.PlaneGeometry(30, 30, 30, 30).toNonIndexed();
  apart.setAttribute(
    'glow',
    new THREE.BufferAttribute(
      Float32Array.from({ length: apart.attributes.position.count }, (_, i) => i),
      1,
    ),
  );
  run(apart);
  assert.equal(apart.index, null);
});
