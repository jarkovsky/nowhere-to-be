import test from 'node:test';
import assert from 'node:assert/strict';
import { SWAMP } from '../src/world/swamp.js';
import { buildLand, checkGround, everyVehicleDrives, stretch } from './farland.js';

const built = buildLand(SWAMP);

test('the ways of the swamp are gentle, dry and clear, and its fence holds', () => {
  checkGround(SWAMP, built);
});

test('every vehicle drives round the swamp on cruise', () => {
  const loop = SWAMP.ways.find(way => way.id === 'swamp-loop').path;
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), built.solid, 'the loop');
});

test('the swamp costs little to draw', () => {
  let triangles = 0;
  built.scene.traverse(object => {
    if (object.isMesh) triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles < 400_000, `${triangles} triangles before anything is drawn many times over`);
});
