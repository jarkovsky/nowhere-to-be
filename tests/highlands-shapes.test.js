// The highlands' shapes built in code: basalt columns, moss lava, the glacier's ice, the geyser and the stone fold.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { runToEnd } from '../src/core/slices.js';
import {
  COLUMN,
  columnsOf,
  fallenColumns,
  fallenGeometry,
  layColumns,
} from '../src/world/landmarks/highlands-columns.js';
import { Faces } from '../src/world/landmarks/highlands-faces.js';
import {
  WALL_HIGH,
  foldWalls,
  layStoneWalls,
  stakeGeometry,
  winchPostGeometry,
} from '../src/world/landmarks/highlands-fold.js';
import {
  RISING,
  SPOUT,
  THROW,
  domeGeometry,
  geyserAt,
  poolGeometry,
  spoutGeometry,
} from '../src/world/landmarks/highlands-geyser.js';
import { layCave, laySnout, scooped } from '../src/world/landmarks/highlands-ice.js';
import { CUSHIONS, mossField, mossGeometry } from '../src/world/landmarks/highlands-moss.js';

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
  hang: s => (Math.abs(s - 30) < 14 ? 0.5 : 0),
  seed: 3,
};

test('basalt columns stand in rows that do not run through each other, and are the same every time', () => {
  const columns = columnsOf(horseshoe);
  assert.deepEqual(columns, columnsOf(horseshoe));
  assert.ok(columns.length > 150 && columns.length < 400, `${columns.length} columns`);
  for (const { low, high, hangs } of columns) {
    assert.ok(high > low && high < 20.5);
    assert.ok(hangs ? low > 1.5 : low < 0, hangs ? 'a hanging one touches the ground' : 'one stands on nothing');
  }
  assert.ok(columns.some(column => column.hangs));
  // Side by side in a row: never closer than a column is wide between its flats, less the little each is out of line.
  for (let i = 1; i < columns.length; i++) {
    const [a, b] = [columns[i - 1], columns[i]];
    if (a.row === b.row && b.s - a.s < 1.2) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > COLUMN * 1.3);
  }
});

test('a wall of columns stays within its budget and in its place, and its broken pieces keep off the way', () => {
  const faces = new Faces();
  runToEnd(layColumns(horseshoe, faces));
  assert.ok(faces.count < 12000, `${faces.count} triangles`);
  for (const [x, y, z] of cornersOf(faces.geometry())) {
    assert.ok(y > -0.8 && y < 21);
    assert.ok(Math.hypot(x, z) > 15.5 && Math.hypot(x, z) < 26, 'out of its place');
  }
  const fallen = fallenColumns(horseshoe, { count: 40, clear: x => Math.abs(x) < 3 });
  assert.equal(fallen.length, 40);
  for (const { x, z } of fallen) assert.ok(Math.abs(x) >= 3 && Math.hypot(x, z) < 19);
  assert.ok(fallenGeometry().attributes.position.count / 3 <= 20);
});

test('every cushion of moss stands on the ground, and a field keeps its whole width off the way through it', () => {
  for (let kind = 0; kind < CUSHIONS; kind++) {
    const [fine, plain] = [mossGeometry(kind), mossGeometry(kind, true)];
    assert.ok(plain.attributes.position.count * 3 < fine.attributes.position.count);
    const tops = cornersOf(fine).map(([, y]) => y);
    assert.ok(Math.min(...tops) < -0.3 && Math.max(...tops) > 0.5 && Math.max(...tops) < 1.1);
    assert.ok(cornersOf(fine).every(([x, , z]) => Math.hypot(x, z) < 1.25));
  }
  const way = 4;
  const spots = mossField({ x0: -30, z0: -30, x1: 30, z1: 30, rough: x => (Math.abs(x) < way ? 0 : 1) });
  assert.ok(spots.length > 500);
  for (const { x, size, kind } of spots) {
    assert.ok(Math.abs(x) - size * 1.25 > way - 1e-6);
    assert.ok(Number.isInteger(kind) && kind >= 0 && kind < CUSHIONS);
  }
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

test('the front of the glacier stands on its ground, as high as it is told, and is not a comb of spikes', () => {
  const front = {
    length: 120,
    at: s => ({ x: s, z: 0, nx: 0, nz: 1 }),
    foot: () => 2,
    tall: () => 24,
    seed: 4,
  };
  const faces = new Faces();
  runToEnd(laySnout(front, faces));
  assert.ok(faces.count < 3000);
  const corners = cornersOf(faces.geometry());
  const heights = corners.map(([, y]) => y);
  assert.ok(Math.min(...heights) < 2 && Math.max(...heights) > 22 && Math.max(...heights) < 32);
  for (const [, , z] of corners) assert.ok(z < 6 && z > -15.5);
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
  for (const geometry of [domeGeometry(), spoutGeometry()]) {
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
  const ground = (x, z) => 0.05 * x - 0.03 * z;
  const faces = new Faces();
  runToEnd(layStoneWalls(walls, faces, { ground }));
  assert.ok(faces.count < 16000, `${faces.count} triangles`);
  for (const [x, y, z] of cornersOf(faces.geometry())) {
    assert.ok(y - ground(x, z) > -0.4 && y - ground(x, z) < WALL_HIGH + 0.35);
  }
  for (const [geometry, high] of [
    [stakeGeometry(), 1.9],
    [winchPostGeometry(), 1.26],
  ]) {
    const tops = cornersOf(geometry).map(([, y]) => y);
    assert.ok(Math.abs(Math.max(...tops) - high) < 1e-6 && Math.min(...tops) < -0.8);
  }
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
