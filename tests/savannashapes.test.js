import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.js';
import * as THREE from 'three';
import {
  ACACIAS,
  acaciaGeometry,
  acaciaShelves,
  weaverNestGeometry,
  weaverNests,
} from '../src/world/landmarks/savanna-trees.js';
import {
  RINGING_ROCK,
  graniteDomeGeometry,
  kopjeBoulderGeometry,
  ringingRockGeometry,
  termiteMoundGeometry,
} from '../src/world/landmarks/savanna-rocks.js';
import { GRASSES, savannaGrassGeometry } from '../src/world/landmarks/savanna-grass.js';

const trianglesOf = geometry => (geometry.index ?? geometry.attributes.position).count / 3;
const sizeOf = geometry => new THREE.Box3().setFromBufferAttribute(geometry.attributes.position);
const sound = geometry =>
  Object.values(geometry.attributes).every(({ array }) => array.every(value => Number.isFinite(value)));

/** How much of the outside of a closed shape faces inward: triangles that look towards the point `middle`. */
function inward(geometry, middle) {
  const { position } = geometry.attributes;
  const [a, b, c] = [0, 0, 0].map(() => new THREE.Vector3());
  const at = i => geometry.index?.getX(i) ?? i;
  let wrong = 0;
  for (let i = 0; i < trianglesOf(geometry) * 3; i += 3) {
    a.fromBufferAttribute(position, at(i));
    b.fromBufferAttribute(position, at(i + 1));
    c.fromBufferAttribute(position, at(i + 2));
    const out = a.clone().add(b).add(c).divideScalar(3).sub(middle);
    if (b.sub(a).cross(c.sub(a)).dot(out) < 0) wrong++;
  }
  return wrong / trianglesOf(geometry);
}

test('every acacia is as tall and as wide as it says, and plainer the further off it is', () => {
  for (const [name, { top, reach, lean }] of Object.entries(ACACIAS)) {
    const [near, mid, far] = ['near', 'mid', 'far'].map(distance => acaciaGeometry(name, distance));
    for (const geometry of [near, mid, far]) {
      assert.ok(sound(geometry), name);
      const { min, max } = sizeOf(geometry);
      assert.ok(Math.abs(max.y - top) < top * 0.16, `${name}: ${max.y.toFixed(1)} m high, not ${top}`);
      assert.ok(max.x - lean < reach * 1.45 && lean - min.x < reach * 1.45, `${name} reaches too far`);
      assert.ok(max.x - min.x > reach * 1.3, `${name} is too narrow`);
      assert.ok(min.y < 0, `${name} stands above the ground`);
    }
    assert.ok(trianglesOf(near) < 2600 && trianglesOf(mid) < 900 && trianglesOf(far) < 200, name);
  }
});

test('a car goes under the camp acacia: no leaf hangs lower than its trunk forks', () => {
  const { position } = acaciaGeometry('camp').attributes;
  const { fork, trunk } = ACACIAS.camp;
  for (let i = 0; i < position.count; i++) {
    const out = Math.hypot(position.getX(i), position.getZ(i));
    if (out > trunk * 3) assert.ok(position.getY(i) > fork, `${position.getY(i)} m up, ${out} m out`);
  }
});

test('weaver nests hang by the hundred just under the shelves of their tree', () => {
  const nests = weaverNests('umbrella', 200);
  const shelves = acaciaShelves('umbrella');
  assert.equal(nests.length, 200);
  for (const { x, y, z } of nests)
    assert.ok(
      shelves.some(s => Math.hypot(x - s.x, z - s.z) < s.r && Math.abs(y - s.y) < s.r * s.tall + 0.2),
      `nothing to hang from at ${x}, ${y}, ${z}`,
    );
  for (const far of [false, true]) {
    const nest = weaverNestGeometry(far);
    assert.ok(sizeOf(nest).max.y <= 0.001, 'a nest hangs from its origin');
    assert.ok(inward(nest, new THREE.Vector3(0, -0.24, 0)) < 0.05);
  }
});

test('domes and boulders are closed, face outward and reach into the ground', () => {
  const dome = { wide: 30, long: 24, high: 16 };
  for (const seed of [1, 2, 3]) {
    for (const distance of ['near', 'mid', 'far']) {
      const geometry = graniteDomeGeometry(seed, { ...dome, distance });
      const { min, max } = sizeOf(geometry);
      assert.ok(sound(geometry));
      assert.ok(min.y < -3 && max.y > 12 && max.y < 19, `${max.y} m high`);
      assert.ok(max.x - min.x > 24 && max.x - min.x < 36, `${max.x - min.x} m wide`);
      assert.ok(inward(geometry, new THREE.Vector3(0, 4, 0)) < 0.02);
      const boulder = kopjeBoulderGeometry(seed, distance);
      assert.ok(sizeOf(boulder).min.y < -0.2 && sizeOf(boulder).max.y > 0.8);
      assert.ok(inward(boulder, new THREE.Vector3(0, 0.4, 0)) < 0.03);
    }
  }
});

test('the balanced rock stands on a foot far narrower than itself, over the middle of its seat', () => {
  const { seat, rock } = ringingRockGeometry();
  const stands = [];
  const { position } = rock.attributes;
  for (let i = 0; i < position.count; i++) if (position.getY(i) < 0.12) stands.push(position.getX(i));
  const foot = Math.max(...stands) - Math.min(...stands);
  const { min, max } = sizeOf(rock);
  assert.ok(foot < (max.x - min.x) * 0.45, `${foot} m of ${max.x - min.x}`);
  assert.ok(Math.abs(max.y - RINGING_ROCK.high) < 0.3 && min.y > -0.05);
  assert.ok(sizeOf(seat).max.y >= RINGING_ROCK.seat * 0.9);
});

test('no two termite mounds are alike, and each is as high as asked', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 8; seed++) {
    for (const distance of ['near', 'far']) {
      const geometry = termiteMoundGeometry(seed, { high: 3, distance });
      assert.ok(sound(geometry));
      assert.ok(Math.abs(sizeOf(geometry).max.y - 3.1) < 0.1);
      assert.ok(inward(geometry, new THREE.Vector3(0, 0.6, 0)) < 0.1, `mound ${seed}`);
      const { min, max } = sizeOf(geometry);
      seen.add([distance, ...min, ...max].map(value => value.toFixed?.(3) ?? value).join(' '));
    }
  }
  assert.equal(seen.size, 16);
});

test('grass is cheap, faces both ways and is lit as level ground is', () => {
  for (const [name, { high }] of Object.entries(GRASSES)) {
    const [near, far] = [false, true].map(far => savannaGrassGeometry(name, { far }));
    assert.ok(trianglesOf(near) <= 100 && trianglesOf(far) <= 10, `${name}: ${trianglesOf(near)}, ${trianglesOf(far)}`);
    assert.ok(sizeOf(near).max.y < high * 1.5);
    const { normal } = savannaGrassGeometry(name, { level: 1 }).attributes;
    for (let i = 0; i < normal.count; i++) assert.ok(normal.getY(i) > 0.999);
  }
});
