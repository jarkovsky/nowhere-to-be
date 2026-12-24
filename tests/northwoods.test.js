import test from 'node:test';
import assert from 'node:assert/strict';
import { NORTHWOODS } from '../src/world/northwoods.js';
import { buildLand, checkGround, everyVehicleDrives, stretch } from './farland.js';

const built = buildLand(NORTHWOODS);

test('the ways of the northwoods are gentle, dry and clear, and its fence holds', () => {
  checkGround(NORTHWOODS, built);
});

test('every vehicle drives round the northwoods on cruise', () => {
  const loop = NORTHWOODS.ways.find(way => way.id === 'northwoods-loop').path;
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), built.solid, 'the loop');
});

test('the northwoods costs little to draw', () => {
  let triangles = 0;
  built.scene.traverse(object => {
    if (object.isMesh) triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles < 400_000, `${triangles} triangles before anything is drawn many times over`);
});
