import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PartsBuilder, vertexColorMaterial } from '../src/world/build.js';
import { WINDOW_LIGHT, WINDOW_TURNS, glowOf, setWindowNight, windowMaterial } from '../src/world/windowlight.js';
import { addWindow } from '../src/world/landmarks/house.js';

const place = { x: 3, y: 1.5, z: 2, ry: 0.4 };

test('a building with a lit pane is still one mesh, and only the corners of its panes glow', () => {
  const mesh = new PartsBuilder().box(4, 3, 4, '#ffffff', { y: 1.5 });
  addWindow(mesh, place, { lit: true });
  addWindow(mesh, { ...place, x: 5 }, { lit: false });
  const { geometry, material } = mesh.mesh();
  assert.equal(material, windowMaterial);
  assert.equal(geometry.attributes.glow.count, geometry.attributes.position.count);
  assert.equal(geometry.attributes.glow.array.filter(Boolean).length, 6, 'one pane of two triangles');
});

test('a building with no lit pane keeps the material everything else has', () => {
  const parts = new PartsBuilder();
  addWindow(parts, place, { lit: false });
  const { geometry, material } = parts.mesh();
  assert.equal(material, vertexColorMaterial);
  assert.equal(geometry.attributes.glow, undefined);
});

test('a glow says how bright a pane is and which turn it comes on in, and none is 0', () => {
  assert.equal(glowOf(0, 2), 0);
  for (let turn = 0; turn < WINDOW_TURNS; turn++) {
    for (const bright of [0.05, 0.5, 1]) assert.equal(Math.floor(glowOf(bright, turn)), turn);
    assert.ok(glowOf(0.4, turn) < glowOf(0.8, turn));
  }
});

test('one value says for every building how far the night has come', () => {
  setWindowNight(0.6);
  assert.equal(WINDOW_LIGHT.value.w, 0.6);
  setWindowNight(0);
  assert.equal(WINDOW_LIGHT.value.w, 0);
});
