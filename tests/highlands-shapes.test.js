// The highlands' shapes built in code: basalt columns, moss lava, the glacier's ice, the geyser and the stone fold.
import './dom.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { runToEnd } from '../src/core/slices.js';
import {
  COLUMN,
  columnsOf,
  fallenColumns,
  fallenGeometry,
  layColumns,
  layFarColumns,
} from '../src/world/landmarks/highlands-columns.js';
import { Faces } from '../src/world/landmarks/highlands-faces.js';
import { foldWalls, wallPieces } from '../src/world/landmarks/highlands-fold.js';
import {
  DOME,
  RISING,
  SPOUT,
  THROW,
  domeGeometry,
  geyserAt,
  jetGeometry,
  poolGeometry,
} from '../src/world/landmarks/highlands-geyser.js';
import { layCave, layFront, scooped } from '../src/world/landmarks/highlands-ice.js';
import { skinAt, skinGeometry } from '../src/world/landmarks/highlands-moss.js';
import { HIGHLANDS } from '../src/world/highlands.js';
import { testsOf } from './openland.js';

const test = testsOf(HIGHLANDS);

/** The corners of a geometry built face by face, and that every number in it is one. */
function cornersOf(geometry) {
  for (const { array } of Object.values(geometry.attributes)) {
    assert.ok(
      array.every(value => Number.isFinite(value)),
      'not a number',
    );
  }
  const { position } = geometry.attributes;
  return Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)]);
}

// A horseshoe 24 m across the mouth, open to the south, 20 m high.
const horseshoe = {
  length: 60,
  at(s) {
    const a = Math.PI + (s / 60) * Math.PI;
    return { x: Math.cos(a) * 19, z: Math.sin(a) * 19, nx: -Math.cos(a), nz: -Math.sin(a) };
  },
  top: () => 20,
  foot: () => 0,
  brink: s => (Math.abs(s - 30) < 9 ? 6 : 0),
  under: () => 7,
  seed: 3,
};

test('basalt columns stand in rows, step up and down in bundles, and are the same every time', () => {
  const columns = columnsOf(horseshoe);
  assert.deepEqual(columns, columnsOf(horseshoe));
  assert.ok(columns.length > 100 && columns.length < 400, `${columns.length} columns`);
  for (const { low, high, hangs } of columns) {
    assert.ok(high > low && high < 20.5);
    assert.ok(
      hangs ? low > 6.5 : low < 0,
      hangs ? 'a hanging one is in the way of what goes under it' : 'one stands on nothing',
    );
  }
  assert.ok(columns.some(column => column.hangs));
  assert.ok(
    columns.some(({ lean }) => Math.hypot(...lean) > 0.8),
    'none of them leans',
  );
  // Side by side in a row: never closer than a column is wide between its flats, less the little each is out of line.
  for (let i = 1; i < columns.length; i++) {
    const [a, b] = [columns[i - 1], columns[i]];
    if (a.row === b.row && b.s - a.s < 1.2) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > COLUMN * 1.3);
  }
  // Their tops are no fence: along the front row they stand metres apart in height.
  const tops = columns.filter(({ row, hangs }) => row === 0 && !hangs).map(({ high }) => high);
  const mean = tops.reduce((sum, y) => sum + y, 0) / tops.length;
  assert.ok(Math.sqrt(tops.reduce((sum, y) => sum + (y - mean) ** 2, 0) / tops.length) > 1.2, 'as level as a fence');
});

test('a wall of columns stays within its budget and in its place, and its broken pieces keep off the way', () => {
  const [faces, plain] = [new Faces(), new Faces()];
  const columns = runToEnd(layColumns(horseshoe, faces));
  assert.ok(faces.count < 6000, `${faces.count} triangles`);
  layFarColumns(horseshoe, columns, plain);
  assert.ok(plain.count < 300 && plain.count > 40, `${plain.count} triangles from afar`);
  for (const [x, y, z] of [...cornersOf(faces.geometry()), ...cornersOf(plain.geometry())]) {
    assert.ok(y > -0.8 && y < 21);
    assert.ok(Math.hypot(x, z) > 9 && Math.hypot(x, z) < 27, 'out of its place');
  }
  const fallen = fallenColumns(horseshoe, { count: 40, clear: x => Math.abs(x) < 3 });
  assert.equal(fallen.length, 40);
  for (const { x, z } of fallen) assert.ok(Math.abs(x) >= 3 && Math.hypot(x, z) < 19);
  assert.ok(fallenGeometry().attributes.position.count / 3 <= 20);
});

test('the moss is one skin over the blocks that goes down under the ground where it ends', () => {
  const blocks = (x, z, size) => Math.abs(Math.sin((x * Math.PI) / size) * Math.sin((z * Math.PI) / size));
  const heights = [];
  for (let x = 0; x < 30; x += 0.7) for (let z = 0; z < 30; z += 0.7) heights.push(skinAt(x, z, blocks).up);
  assert.ok(
    Math.min(...heights) >= 0 &&
      Math.min(...heights) < 0.15 &&
      Math.max(...heights) > 0.7 &&
      Math.max(...heights) < 1.3,
  );
  const field = { size: 38, z0: 0, ground: () => 0, thick: x => Math.max(0, Math.min(1, (x - 6) / 3)), blocks };
  const [one, two] = [runToEnd(skinGeometry({ ...field, x0: 0 })), runToEnd(skinGeometry({ ...field, x0: 38 }))];
  const corners = cornersOf(one);
  assert.ok(Math.min(...corners.map(([x]) => x)) > 4);
  for (const [x, y] of corners) if (x < 6) assert.ok(y < -0.2, 'its edge hangs in the air');
  // Two pieces of it meet without a gap.
  const seam = new Set(
    cornersOf(two)
      .filter(([x]) => x < 0.5)
      .map(([x, y, z]) => [x + 38, y, z].map(v => v.toFixed(3)).join()),
  );
  const other = corners.filter(([x]) => x > 37.5).map(([x, y, z]) => [x, y, z].map(v => v.toFixed(3)).join());
  assert.ok(other.length > 30 && other.filter(key => seam.has(key)).length > 30, 'there is a gap between two pieces');
  assert.equal(runToEnd(skinGeometry({ ...field, x0: -60 })), null);
});

test('the ice cave is never lower or narrower than it says, and its walls look inwards', () => {
  const cave = {
    length: 40,
    at: s => ({ x: 0, y: 0, z: s, dx: 0, dz: 1 }),
    half: () => 4,
    high: () => 4.5,
    thin: s => (s > 20 ? 1 : 0),
  };
  const faces = new Faces();
  runToEnd(layCave(cave, faces));
  assert.ok(faces.count < 4000, `${faces.count} triangles`);
  const corners = cornersOf(faces.geometry());
  for (const [x, y] of corners) {
    // Outside the even curve it is hollowed from.
    if (y > 0.2)
      assert.ok((Math.abs(x) / 4) ** 2 + (y / 4.5) ** 2 > 0.98, `${x.toFixed(2)}, ${y.toFixed(2)} is in the way`);
  }
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i], corners[i + 1], corners[i + 2]];
    const [u, v] = [b.map((value, k) => value - a[k]), c.map((value, k) => value - a[k])];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const middle = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3);
    assert.ok(normal[0] * -middle[0] + normal[1] * (1.6 - middle[1]) >= 0, 'a wall looks out');
  }
  for (let u = 0; u < 9; u += 0.31)
    for (let v = 0; v < 9; v += 0.37) assert.ok(scooped(u, v) >= 0 && scooped(u, v) <= 1);
});

test('the front of the glacier stands on its ground, as high as it is told, and no two towers of it are alike', () => {
  const front = {
    path: { length: 160, at: s => ({ x: s, z: 0, dx: 1, dz: 0 }) },
    foot: () => 2,
    top: () => 26,
    skip: x => x > 70 && x < 84,
    seed: 4,
  };
  const faces = new Faces();
  const fallen = runToEnd(layFront(front, faces));
  assert.ok(faces.count > 1500 && faces.count < 9000, `${faces.count} triangles`);
  const corners = cornersOf(faces.geometry());
  const heights = corners.map(([, y]) => y);
  assert.ok(
    Math.min(...heights) < 2 && Math.max(...heights) > 24 && Math.max(...heights) < 38,
    `${Math.max(...heights)}`,
  );
  // How high its edge is every four metres: in some places half of what it is in others.
  const edge = Array.from({ length: 35 }, (_, k) =>
    Math.max(...corners.filter(([x, , z]) => Math.abs(x - 4 - k * 4) < 2 && z > -5).map(([, y]) => y), 0),
  ).filter(y => y > 0);
  assert.ok(Math.max(...edge) > 1.7 * Math.min(...edge), 'as level as a curtain');
  assert.ok(fallen.length > 15);
  for (const { x, z, radius } of fallen) assert.ok(z > 3 && z < 21 && radius > 0 && !front.skip(x, z));
});

test('the geyser breathes, heaves, throws its water up in about a second and comes to rest again', () => {
  let last = geyserAt(-20);
  let top = 0;
  for (let t = -20; t < 60; t += 1 / 60) {
    const now = geyserAt(t);
    for (const value of Object.values(now)) assert.ok(Number.isFinite(value));
    assert.ok(now.height >= 0 && now.dome >= 0 && now.steam >= 0 && now.steam <= 1);
    assert.ok(Math.abs(now.level - last.level) < 0.05, `the water jumps at ${t.toFixed(2)} s`);
    assert.ok(Math.abs(now.dome - last.dome) < 0.15, `the dome jumps at ${t.toFixed(2)} s`);
    if (now.height > top) top = now.height;
    last = now;
  }
  assert.ok(top > THROW * 0.95 && top <= THROW + 0.01, `${top} m`);
  assert.equal(geyserAt(RISING * 0.5).height, 0);
  // The dome is up for a whole second before it bursts.
  for (let t = RISING - 0.3 - DOME; t <= RISING - 0.3; t += 0.05)
    assert.ok(geyserAt(t).dome > 1.45 && !geyserAt(t).height);
  assert.ok(DOME >= 1);
  assert.ok(geyserAt(RISING + 1.2).height > THROW * 0.8);
  assert.equal(geyserAt(RISING + SPOUT).height, 0);
  assert.ok(geyserAt(RISING + 2, 0).height < THROW * 0.6);
  assert.ok(Math.abs(geyserAt(60).level) < 0.01);
});

test('the pool keeps its water inside its rim', () => {
  for (const [radius, seed] of [
    [2, 1],
    [6, 5],
  ]) {
    const { crust, water } = poolGeometry({ radius, seed, runs: 1 });
    const surface = cornersOf(water)[0][1];
    for (const [, y] of cornersOf(water)) assert.ok(Math.abs(y - surface) < 1e-6);
    assert.ok(Math.max(...cornersOf(crust).map(([, y]) => y)) > surface + 0.04);
    assert.ok(Math.min(...cornersOf(crust).map(([, y]) => y)) < 0, 'the crust ends in the air');
    const outer = Math.max(...cornersOf(water).map(([x, , z]) => Math.hypot(x, z)));
    assert.ok(outer < radius * 1.25);
  }
  for (const geometry of [domeGeometry(), jetGeometry()]) {
    const tops = cornersOf(geometry).map(([, y]) => y);
    assert.ok(Math.min(...tops) > -0.01 && Math.max(...tops) > 0.99 && Math.max(...tops) < 1.01);
  }
});

test('the fold has a way in and out for a car, and its walls stand on the ground', () => {
  const walls = foldWalls({ radius: 15, yard: 5.5, pens: 10, wide: 4.4 });
  // Along the middle of the passage, from outside to outside, nothing within 1.4 m.
  for (let x = -18; x <= 18; x += 0.25) {
    for (const [a, b] of walls) {
      const [ux, uz] = [b.x - a.x, b.z - a.z];
      const t = Math.max(0, Math.min(1, ((x - a.x) * ux - a.z * uz) / (ux * ux + uz * uz)));
      assert.ok(Math.hypot(a.x + ux * t - x, a.z + uz * t) > 1.4, `a wall across the passage at ${x}`);
    }
  }
  // Its pieces follow the ground, upright, and leave no gap along any wall.
  const ground = (x, z) => 0.05 * x - 0.03 * z;
  const items = wallPieces(walls, { ground });
  const at = new THREE.Vector3();
  const place = ({ matrix }, x, y = 0, z = 0) => at.set(x, y, z).applyMatrix4(matrix).clone();
  for (const item of items) {
    for (const x of [-0.65, 0, 0.65]) {
      const foot = place(item, x);
      assert.ok(Math.abs(foot.y - ground(foot.x, foot.z)) < 1e-6, 'a piece is off the ground');
      const top = place(item, x, 1);
      assert.ok(Math.hypot(top.x - foot.x, top.z - foot.z) < 1e-6 && top.y > foot.y, 'a piece leans');
    }
  }
  const pieces = items.filter(item => item.shape < 3);
  for (const [a, b] of walls) {
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    for (let s = 0.05; s < long; s += 0.1) {
      const [x, z] = [a.x + ((b.x - a.x) * s) / long, a.z + ((b.z - a.z) * s) / long];
      const covered = pieces.some(item => {
        const [from, to] = [place(item, -0.65), place(item, 0.65)];
        const [ux, uz] = [to.x - from.x, to.z - from.z];
        const t = ((x - from.x) * ux + (z - from.z) * uz) / (ux * ux + uz * uz);
        return t >= -1e-6 && t <= 1 + 1e-6 && Math.hypot(from.x + ux * t - x, from.z + uz * t - z) < 0.01;
      });
      assert.ok(covered, `a gap in the wall at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
  // Two ends at each of the eight gates into the yard and of the two ways in, and two more at each of the four corners by the passage.
  assert.equal(items.filter(item => item.shape === 3).length, 8 * 2 + 2 * 2 + 4 * 2);
  assert.ok(pieces.length < 200, `${pieces.length} pieces`);
});

test('a shape that is lit smoothly keeps the colour of every corner, in the order they were laid', () => {
  const faces = new Faces();
  const [dark, light] = [new THREE.Color(0.1, 0.1, 0.1), new THREE.Color(0.9, 0.9, 0.9)];
  const at = (x, y, z) => ({ x, y, z });
  faces.quad(at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0), dark);
  faces.quad(at(0, 1, 0), at(1, 1, 0), at(1, 2, -0.1), at(0, 2, -0.1), light);
  const [flat, soft] = [faces.geometry(), faces.geometry(50)];
  assert.deepEqual([...soft.attributes.position.array], [...flat.attributes.position.array]);
  assert.deepEqual([...soft.attributes.color.array], [...flat.attributes.color.array]);
  assert.notDeepEqual([...soft.attributes.normal.array], [...flat.attributes.normal.array]);
});
