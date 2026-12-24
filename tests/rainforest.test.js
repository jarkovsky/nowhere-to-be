import test from 'node:test';
import assert from 'node:assert/strict';
import { RAINFOREST } from '../src/world/rainforest.js';
import { buildLand, checkGround, everyVehicleDrives, stretch } from './farland.js';

const built = buildLand(RAINFOREST);

test('the ways of the rainforest are gentle, dry and clear, and its fence holds', () => {
  checkGround(RAINFOREST, built);
});

test('every vehicle drives round the rainforest on cruise', () => {
  const loop = RAINFOREST.ways.find(way => way.id === 'rainforest-loop').path;
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), built.solid, 'the loop');
});

test('the rainforest costs little to draw', () => {
  let triangles = 0;
  built.scene.traverse(object => {
    if (object.isMesh) triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles < 400_000, `${triangles} triangles before anything is drawn many times over`);
});
