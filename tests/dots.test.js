// What has to be told of how many dots the picture is drawn with (see dots.js).
import './dom.js';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { flatMaterial, separateMeshKinds } from '../src/world/build.js';
import { groundMaterial } from '../src/world/detail.js';
import { pulled, sizeDots } from '../src/world/dots.js';

afterEach(() => sizeDots(1));

const LYING = { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 };
/** How far what is drawn with `material` comes forward in a picture `high` dots high, as against one dot of a picture one high. */
const reach = (material, high) => material.polygonOffsetFactor / high;

test('what lies flat on something else comes as far forward however few dots the picture has', () => {
  for (const material of [
    pulled(new THREE.MeshLambertMaterial(LYING)),
    groundMaterial({ ...LYING, name: 'laid' }),
    flatMaterial('#123456', LYING),
  ]) {
    for (const high of [585, 1230, 1536]) {
      sizeDots(1, high);
      const whole = reach(material, high);
      assert.ok(whole < 0, 'towards the camera');
      for (const share of [0.9, 0.75, 0.5]) {
        sizeDots(share, high);
        assert.ok(Math.abs(reach(material, high * share) / whole - 1) < 1e-9, `${share} of ${high} dots`);
      }
    }
    // On a tablet or anything larger the whole picture is drawn with the pull the material was given, and on a
    // smaller one nothing comes further forward than there.
    sizeDots(1, 1536);
    assert.equal(material.polygonOffsetFactor, -4);
    assert.equal(material.polygonOffsetUnits, -4);
    sizeDots(1, 625);
    assert.equal(material.polygonOffsetFactor, -2);
  }
});

test('a copy of a material that lies flat goes by the dots too, whenever it was made', () => {
  sizeDots(0.5);
  const material = pulled(new THREE.MeshLambertMaterial(LYING));
  const copy = material.clone().clone();
  assert.equal(copy.polygonOffsetFactor, -2);
  sizeDots(1);
  assert.equal(copy.polygonOffsetFactor, -4);
  // And so do those an instanced mesh is given of its own.
  const shape = new THREE.PlaneGeometry();
  const both = new THREE.Group().add(new THREE.Mesh(shape, material), new THREE.InstancedMesh(shape, material, 1));
  separateMeshKinds(both);
  assert.notEqual(both.children[1].material, material);
  sizeDots(0.5);
  assert.equal(both.children[1].material.polygonOffsetFactor, -2);
});

test('no material is pulled towards the camera but by way of what goes by the dots', () => {
  const src = new URL('../src/', import.meta.url);
  let found = 0;
  for (const name of readdirSync(src, { recursive: true }).filter(name => name.endsWith('.js'))) {
    const text = readFileSync(new URL(name, src), 'utf8');
    for (const { index } of text.matchAll(/polygonOffset: /g)) {
      found++;
      // What the options are given to: the last call opened before them and not closed again.
      let open = 0;
      let at = index;
      while (open < 1) open += { '(': 1, ')': -1 }[text[--at]] ?? 0;
      const before = text.slice(0, at);
      assert.match(before, /(pulled\(\s*new THREE\.\w+|groundMaterial|flatMaterial|fadingMaterial)$/, name);
    }
  }
  assert.ok(found > 15, `${found} found`);
});
