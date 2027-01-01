import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { runToEnd } from '../src/core/slices.js';
import { PartsBuilder } from '../src/world/build.js';
import {
  castRun,
  castingInto,
  drawBlocks,
  drawWhole,
  makePlainer,
  plainerIndex,
  plainerShape,
} from '../src/world/casting.js';

/** A house with a roof, and more on it than can be made out from afar: sills, tiles, a gutter and a mast. */
function house() {
  const parts = new PartsBuilder();
  parts.box(12, 6, 8, '#fff', { y: 3 });
  const roof = new THREE.CylinderGeometry(0.01, 6, 4, 4, 1);
  roof.rotateY(Math.PI / 4);
  parts.add(roof, '#a33', { y: 8 });
  for (let i = 0; i < 40; i++)
    parts.box(0.12, 0.08, 0.1, '#ccc', { x: -5.5 + (i % 10) * 1.2, y: 1 + (i % 4) * 1.4, z: 4.03 });
  for (let i = 0; i < 60; i++) parts.box(0.1, 0.05, 0.16, '#933', { x: -5.9 + i * 0.2, y: 6.05, z: 4.1 });
  parts.box(0.12, 9, 0.12, '#333', { x: 5, y: 10 });
  return parts.mesh();
}

/** How far from a sun low in the south-west each dot of a map is shaded, the dots `dot` across: the triangles of `geometry` filled in one by one. */
function mapOf(geometry, list, dot) {
  const SIZE = 80;
  const depths = new Float32Array(SIZE * SIZE).fill(Infinity);
  const at = geometry.attributes.position;
  const turn = new THREE.Matrix4()
    .lookAt(new THREE.Vector3(1, 0.7, 0.8), new THREE.Vector3(), new THREE.Vector3(0, 1, 0))
    .invert();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const count = list ? list.length : at.count;
  for (let t = 0; t < count; t += 3) {
    [a, b, c].forEach((p, k) => p.fromBufferAttribute(at, list ? list[t + k] : t + k).applyMatrix4(turn));
    for (const p of [a, b, c]) p.set(p.x / dot + SIZE / 2, p.y / dot + SIZE / 2, p.z);
    const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    if (Math.abs(area) < 1e-9) continue;
    const [x0, x1] = [
      Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
      Math.min(SIZE - 1, Math.ceil(Math.max(a.x, b.x, c.x))),
    ];
    const [y0, y1] = [
      Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
      Math.min(SIZE - 1, Math.ceil(Math.max(a.y, b.y, c.y))),
    ];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const v = ((x + 0.5 - a.x) * (c.y - a.y) - (c.x - a.x) * (y + 0.5 - a.y)) / area;
        const w = ((b.x - a.x) * (y + 0.5 - a.y) - (x + 0.5 - a.x) * (b.y - a.y)) / area;
        if (v < 0 || w < 0 || v + w > 1) continue;
        const depth = -(a.z + (b.z - a.z) * v + (c.z - a.z) * w);
        depths[y * SIZE + x] = Math.min(depths[y * SIZE + x], depth);
      }
    }
  }
  return { depths, SIZE };
}

test('a plainer shape casts the same shadow to within a dot, from a fraction of the triangles', () => {
  const { geometry } = house();
  const dot = 0.4;
  const list = runToEnd(plainerIndex(geometry, dot));
  const whole = geometry.attributes.position.count;
  assert.ok(list.length < whole / 5, `${list.length / 3} of ${whole / 3} triangles`);
  const [real, plain] = [mapOf(geometry, null, dot), mapOf(geometry, list, dot)];
  const { SIZE } = real;
  let shaded = 0;
  const shades = ({ depths }, x, y) => depths[y * SIZE + x] < Infinity;
  /** Whether `map` is shaded as `(x, y)` of the other is, there or a dot away. */
  const about = (map, x, y, is) => {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if (shades(map, x + dx, y + dy) === is) return true;
    return false;
  };
  for (let y = 1; y < SIZE - 1; y++) {
    for (let x = 1; x < SIZE - 1; x++) {
      const [one, other] = [shades(real, x, y), shades(plain, x, y)];
      if (one) shaded++;
      assert.ok(
        about(plain, x, y, one) && about(real, x, y, other),
        `the outline is more than a dot off at ${x}, ${y}`,
      );
    }
  }
  assert.ok(shaded > 300);
});

test('masts and beams narrower than a dot are not left out', () => {
  const mast = new PartsBuilder().box(0.1, 20, 0.1, '#333', { y: 10 }).mesh().geometry;
  const list = runToEnd(plainerIndex(mast, 1));
  const heights = Array.from(list ?? mast.attributes.position.array.keys(), i => mast.attributes.position.getY(i));
  assert.ok(Math.max(...heights) === 20 && Math.min(...heights) === 0);
});

test('a mesh casts with its own shape until the plainer one is made, which goes when its own does', () => {
  const mesh = house();
  mesh.updateMatrixWorld();
  const { geometry } = mesh;
  assert.equal(plainerShape(mesh, 0.4), geometry);
  let steps = 0;
  while (plainerShape(mesh, 0.4) === geometry && steps++ < 100) makePlainer(0);
  const plain = plainerShape(mesh, 0.4);
  assert.notEqual(plain, geometry);
  assert.equal(plain.attributes.position, geometry.attributes.position, 'it shares the corners');
  // A copy half the size has corners twice as close together, so that it takes a coarser grid.
  const small = new THREE.Mesh(geometry);
  small.scale.setScalar(0.5);
  small.updateMatrixWorld();
  for (const one of [mesh, small]) plainerShape(one, 0.1);
  makePlainer(Infinity);
  assert.ok(plainerShape(small, 0.1).index.count < plainerShape(mesh, 0.1).index.count);
  let disposed = 0;
  plain.addEventListener('dispose', () => disposed++);
  geometry.dispose();
  assert.equal(disposed, 1);
  assert.equal(plainerShape(mesh, 0.4), geometry, 'and is made anew if it is wanted again');
  makePlainer(Infinity);
});

test('of a street in one mesh only the blocks that are asked for are drawn, and all of it again afterwards', () => {
  const parts = new PartsBuilder();
  for (let i = 0; i < 100; i++) parts.add(new THREE.SphereGeometry(3, 16, 12), '#fff', { x: i * 10 });
  const street = parts.mesh();
  street.updateMatrixWorld();
  const { geometry, material } = street;
  geometry.computeBoundingSphere();
  const total = geometry.attributes.position.count / 3;
  const near = ({ center, radius }) => center.x - radius < 200;
  assert.equal(drawBlocks(street, near), null, 'whole until they have been told apart');
  makePlainer(Infinity);
  const drawn = drawBlocks(street, near);
  assert.ok(drawn > total * 0.2 && drawn < total * 0.3, `${drawn} of ${total} triangles`);
  assert.deepEqual(geometry.groups, [{ start: 0, count: drawn * 3, materialIndex: 0 }]);
  assert.deepEqual(street.material, [material]);
  drawWhole();
  assert.ok(street.material === material && geometry.groups.length === 0);
  assert.equal(
    drawBlocks(street, () => true),
    total,
  );
  drawWhole();
  assert.equal(
    drawBlocks(street, () => false),
    0,
  );
  drawWhole();
});

test('a street whose houses cast with their far shapes has those and not the near ones in its blocks', () => {
  const parts = new PartsBuilder();
  for (let i = 0; i < 100; i++) parts.add(new THREE.SphereGeometry(3, 16, 12), '#fff', { x: i * 10 });
  const each = parts.geometry().attributes.position.count / 100;
  for (let i = 0; i < 30; i++) parts.box(6, 6, 6, '#fff', { x: i * 10 });
  const street = parts.mesh();
  street.updateMatrixWorld();
  const { geometry } = street;
  const all = geometry.attributes.position.count;
  const own = each * 100;
  const far = (all - own) / 30;
  // The first thirty have a far shape, at the end, which will do for a map whose dots are as wide as its outline is off.
  Object.assign(geometry.userData, {
    near: own,
    far: Array.from({ length: 30 }, () => ({ near: each, far, outline: 0.1, apart: 0.2 })),
  });
  geometry.computeBoundingSphere();
  const everywhere = () => true;
  const drawn = (dot, isSeen) => {
    castingInto(dot);
    const triangles = drawBlocks(street, isSeen);
    const runs = geometry.groups.map(({ start, count }) => [start, start + count]);
    drawWhole();
    const corners = runs.reduce((sum, [from, to]) => sum + to - from, 0);
    assert.equal(triangles * 3, corners);
    return runs;
  };
  assert.equal(drawBlocks(street, everywhere), null);
  makePlainer(Infinity);
  assert.deepEqual(drawn(0.05, everywhere), [[0, own]], 'with the near shapes into a fine map');
  const [start, count] = castRun(geometry, 0.2);
  assert.deepEqual([start, count], [each * 30, all - each * 30]);
  assert.deepEqual(drawn(0.2, everywhere), [[start, start + count]]);
  // Of the near end only the far shapes, and of the far end only what has no other.
  const [[from, to]] = drawn(0.2, ({ center, radius }) => center.x - radius < 200);
  assert.ok(from >= own - 3072 && to === all, `${from} to ${to}`);
  const [[first, last]] = drawn(0.2, ({ center }) => center.x > 900);
  assert.ok(first > start && last <= own + 3072, `${first} to ${last}`);
  castingInto(0);
});

test('signs strewn over the world are only drawn as far as the last one that may be seen', () => {
  const signs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), undefined, 40);
  for (let i = 0; i < 40; i++) signs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 50, 0, 0));
  signs.computeBoundingSphere();
  signs.updateMatrixWorld();
  const each = signs.geometry.index.count / 3;
  assert.equal(
    drawBlocks(signs, ({ center }) => center.x === 150),
    4 * each,
  );
  assert.equal(signs.count, 4);
  drawWhole();
  assert.equal(signs.count, 40);
  assert.equal(
    drawBlocks(signs, () => false),
    0,
  );
  drawWhole();
});
