// The light that windows, lamps and fires throw round them in the dark: the nearest few are lit, only
// at night, and none goes out or comes on at once as the car drives by.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HEARTHS, HEARTH_LIGHT, addHearths, updateHearths, windowHearths } from '../src/world/hearths.js';

const pane = (x, y, z, facing = [0, 0, 1]) => ({
  at: new THREE.Vector3(x, y, z),
  facing: new THREE.Vector3(...facing),
});

test('panes close together on a wall shine as one, in front of it, and those above others not at all', () => {
  const [spot, ...others] = windowHearths([pane(0, 1.5, 0), pane(2, 1.5, 0), pane(0, 4.5, 0), pane(2, 4.5, 0)]);
  assert.equal(others.length, 0);
  assert.ok(spot.at[2] > 1 && Math.abs(spot.at[1] - 1.5) < 0.01, spot.at.join());
  assert.equal(
    windowHearths([pane(0, 1.5, 0), pane(0, 1.5, -6, [0, 0, -1])]).length,
    2,
    'one for each side of a house',
  );
});

test('the nearest lights are lit at night, and change over without a jump as the car goes by', () => {
  const scene = new THREE.Scene();
  const street = new THREE.Group();
  street.position.set(5000, 10, 5000);
  scene.add(street);
  addHearths(
    street,
    Array.from({ length: 30 }, (_, i) => ({ at: [i * 9, 2, 0], bright: 1 })),
  );
  const hidden = new THREE.Group();
  hidden.position.copy(street.position);
  hidden.visible = false;
  scene.add(hidden);
  addHearths(hidden, [{ at: [0, 50, 0], bright: 1 }]);
  scene.updateMatrixWorld(true);
  const { places, light } = HEARTH_LIGHT;
  updateHearths(0.1, 0, 5000, 5004);
  assert.equal(light[3], 0, 'none by day');
  let before = null;
  for (let x = 5000; x < 5200; x += 0.5) {
    updateHearths(0.05, 1, x, 5004);
    const lit = new Map();
    for (let i = 0; i < HEARTHS; i++) lit.set(Math.round(places[i * 4]), places[i * 4 + 3]);
    for (const y of [1, 5, 9, 13].map(i => places[i])) assert.equal(y, 12, 'only those that are shown');
    if (before) {
      for (const at of new Set([...lit.keys(), ...before.keys()])) {
        const step = Math.abs((lit.get(at) ?? 0) - (before.get(at) ?? 0));
        assert.ok(step < 0.2, `the light at ${at} changes by ${step.toFixed(2)} in half a metre`);
      }
    }
    before = lit;
  }
});
