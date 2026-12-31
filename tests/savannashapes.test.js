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
  graniteSlabGeometry,
  kopjeBoulderGeometry,
  ringingRockGeometry,
  termiteMoundGeometry,
} from '../src/world/landmarks/savanna-rocks.js';
import { GRASSES, savannaGrassGeometry } from '../src/world/landmarks/savanna-grass.js';
import { RINGING, buildRingingRock, buildScarp } from '../src/world/landmarks/savanna-kopje.js';
import { SAVANNA, SAVANNA_LIE } from '../src/world/savanna.js';
import { terrainHeight } from '../src/world/terrain.js';
import { runToEnd } from '../src/core/slices.js';
import { testsOf } from './openland.js';

const test = testsOf(SAVANNA);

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
      assert.ok(max.x - min.x > reach * 1.25, `${name} is too narrow`);
      assert.ok(min.y < 0, `${name} stands above the ground`);
    }
    // The camp's is one tree, twice as wide as any of the rest.
    const most = name === 'camp' ? [3000, 1350, 450] : [1700, 760, 260];
    [near, mid, far].forEach((shape, i) => assert.ok(trianglesOf(shape) < most[i], `${name}: ${trianglesOf(shape)}`));
  }
});

test('the wood of an acacia thins to nothing as it changes shape, down to its last twig', () => {
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  for (const name of Object.keys(ACACIAS)) {
    for (const distance of ['near', 'mid', 'far']) {
      const { userData, attributes } = acaciaGeometry(name, distance);
      const { array: tinted } = attributes.tinted;
      for (let i = 0; i < tinted.length; i += 3) {
        if (tinted[i] > 0) continue;
        [a, b, c].forEach((corner, k) => corner.fromArray(userData.hearts, (i + k) * 3));
        const left = b.sub(a).cross(c.sub(a)).length() / 2;
        assert.ok(left < 1e-6, `${name}, ${distance}: ${left.toFixed(3)} m² of it stays`);
      }
    }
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

test('boulders and slabs are closed, face outward and reach into the ground', () => {
  for (const seed of [1, 2, 3]) {
    for (const distance of ['near', 'mid', 'far']) {
      const boulder = kopjeBoulderGeometry(seed, distance);
      assert.ok(sound(boulder));
      assert.ok(sizeOf(boulder).min.y < -0.2 && sizeOf(boulder).max.y > 0.8);
      assert.ok(inward(boulder, new THREE.Vector3(0, 0.4, 0)) < 0.03);
    }
    const slab = graniteSlabGeometry(seed);
    assert.ok(sound(slab));
    assert.ok(sizeOf(slab).min.y < 0, 'a slab lies in the ground');
  }
});

test('the red cliff comes up out of the slope on either side of the road, and stands nowhere on edge', () => {
  const group = new THREE.Group();
  runToEnd(buildScarp(group, []));
  const { array: at } = group.children.find(mesh => mesh.name === 'cliff').geometry.attributes.position;
  let near = 0;
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = at.subarray(i, i + 3);
    // What has fallen from it lies on the slope below.
    if (x < SAVANNA_LIE.pastScarp(0, z) - 23) continue;
    // Its last columns by the gap: along the edge of the escarpment they lie across the road's own way.
    if (!SAVANNA.road.isNear(x, z, 24) || SAVANNA.road.nearest(x, z).distance > 17.5) continue;
    near++;
    assert.ok(y < terrainHeight(x, z) + 0.5, `${(y - terrainHeight(x, z)).toFixed(1)} m of it stands up at ${x}, ${z}`);
  }
  assert.ok(near > 10, 'it ends by the road');
});

test('the balanced rock stands on a foot far narrower than itself, over the middle of its seat', () => {
  const { seat, rock } = ringingRockGeometry();
  const stands = [];
  const { position } = rock.attributes;
  for (let i = 0; i < position.count; i++) if (position.getY(i) < 0.03) stands.push(position.getX(i));
  const foot = Math.max(...stands) - Math.min(...stands);
  const { min, max } = sizeOf(rock);
  assert.ok(foot < (max.x - min.x) * 0.45, `${foot} m of ${max.x - min.x}`);
  assert.ok(Math.abs(max.y - RINGING_ROCK.high) < 0.3 && min.y > -0.05);
  assert.ok(sizeOf(seat).max.y >= RINGING_ROCK.seat * 0.9);
});

test('the balanced rock answers a horn blown close by, a moment after it, and only once while it rings', () => {
  const made = buildRingingRock(new THREE.Group(), []);
  const answers = [];
  const say = (x, z, rock) => answers.push({ x, z, ...rock });
  made.hearHorn(RINGING.x + 90, RINGING.z, say);
  made.update(1);
  assert.equal(answers.length, 0, 'it answers a horn far off');
  const blow = () => made.hearHorn(RINGING.x + 20, RINGING.z, say);
  blow();
  blow();
  assert.equal(answers.length, 1);
  assert.deepEqual([answers[0].x, answers[0].z], [RINGING.x, RINGING.z]);
  assert.ok(answers[0].after > 0.3 && answers[0].after < 0.6);
  assert.equal(made.block.rotation.x, 0, 'it trembles before it sounds');
  for (let t = 0; t < 1; t += 0.05) made.update(0.05);
  assert.notEqual(made.block.rotation.x, 0);
  blow();
  assert.equal(answers.length, 1, 'it begins again while it rings');
  for (let t = 0; t < 5; t += 0.05) made.update(0.05);
  blow();
  assert.equal(answers.length, 2);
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
