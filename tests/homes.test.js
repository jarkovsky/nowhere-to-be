import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PartsBuilder } from '../src/world/build.js';
import { WINDOW_TURNS, smoothWindowMaterial } from '../src/world/windowlight.js';
import { useModels } from '../src/vehicles/modelled.js';
import { building } from '../src/world/landmarks/homes.js';
import { buildCampsites } from '../src/world/landmarks/camp.js';
import { buildFarm } from '../src/world/landmarks/farm.js';
import { buildWindmill } from '../src/world/landmarks/windmill.js';
import { buildDepot } from '../src/world/landmarks/depot.js';
import { buildVillage } from '../src/world/landmarks/village.js';

const HOMES = ['cabin', 'farmhouse', 'barn', 'silo', 'windmill', 'firestation', 'hosetower', 'depot'];
const WITH_WINDOWS = HOMES.filter(name => name !== 'silo');

const inCode = run => {
  useModels(false);
  try {
    return run();
  } finally {
    useModels(true);
  }
};

const builtBy = build => {
  const scene = new THREE.Group();
  const obstacles = [];
  const made = build(scene, obstacles);
  const meshes = [];
  scene.traverse(object => object.isMesh && meshes.push(object));
  return { made, meshes, obstacles };
};

test('a building from its model is one mesh, its panes lit at night in their turns and the rest of it dark', () => {
  for (const name of WITH_WINDOWS) {
    const parts = new PartsBuilder();
    building(name).add(parts, { x: 5, y: 2, z: -3, ry: 0.7 });
    const { geometry, material, children } = parts.mesh();
    assert.equal(material, smoothWindowMaterial, name);
    assert.equal(children.length, 1, `${name}: the glow round its windows`);
    const { glow, position } = geometry.attributes;
    assert.equal(glow.count, position.count);
    const lit = [...glow.array].filter(Boolean);
    assert.ok(lit.length && lit.length < glow.count * 0.2, `${name}: ${lit.length} of ${glow.count} corners are lit`);
    assert.ok(lit.every(value => value > 0.1 && value < WINDOW_TURNS));
    // A triangle is lit in one turn all over.
    for (let i = 0; i < glow.count; i += 3) {
      const turns = [0, 1, 2].map(k => (glow.getX(i + k) ? Math.floor(glow.getX(i + k)) : -1));
      assert.ok(
        turns.every(turn => turn === turns[0]),
        name,
      );
    }
  }
});

test('each lit window of a model has one glow round it, however its pane is cut into triangles', () => {
  const parts = new PartsBuilder();
  building('depot').add(parts, {}, ['end']);
  const [points] = parts.mesh().children;
  // Of the three windows in the end wall two are lit.
  assert.equal(points.geometry.attributes.position.count, 2);
});

test('the front of a model is the front of the place it is put in, and its mirror image is the right way out', () => {
  for (const mirrored of [false, true]) {
    const parts = new PartsBuilder();
    building('depot').add(parts, {}, ['end'], mirrored);
    const { position, normal } = parts.geometry().attributes;
    const [a, b, c, n] = [0, 0, 0, 0].map(() => new THREE.Vector3());
    let [middle, wrong] = [0, 0];
    for (let i = 0; i < position.count; i += 3) {
      [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, i + k));
      middle += (a.x + b.x + c.x) / position.count;
      n.fromBufferAttribute(normal, i);
      if (b.sub(a).cross(c.sub(a)).dot(n) < 0) wrong++;
    }
    assert.ok(mirrored ? middle < -11 : middle > 11, `the end stands at ${middle}`);
    assert.equal(wrong, 0);
  }
});

test('where the models cannot be had the buildings are built in code, with as many meshes', () => {
  assert.equal(
    inCode(() => building('cabin')),
    null,
  );
  for (const build of [buildCampsites, buildFarm, buildWindmill, buildDepot, buildVillage]) {
    const modelled = builtBy(build);
    const coded = inCode(() => builtBy(build));
    // The fire engine outside its station is drawn in more pieces from its model than in code. The camp's tent,
    // its seats and its firewood come only as models: without them the cabin and the fire are all there is.
    const missing = build === buildCampsites ? 1 : 0;
    if (build !== buildVillage) assert.equal(modelled.meshes.length, coded.meshes.length + missing, build.name);
    assert.ok(modelled.obstacles.length >= coded.obstacles.length, build.name);
    assert.deepEqual(Object.keys(modelled.made ?? {}), Object.keys(coded.made ?? {}), build.name);
  }
});

test('the sails of the windmill turn about its hub, clear of the ground', () => {
  const scene = new THREE.Group();
  const mill = buildWindmill(scene, []);
  const sails = [];
  scene.traverse(object => object.isMesh && object.parent !== scene.children[0] && sails.push(object));
  assert.equal(sails.length, 1);
  const before = sails[0].rotation.z;
  mill.update(1);
  assert.ok(sails[0].rotation.z < before);
  const { position } = sails[0].geometry.attributes;
  const { min, max } = new THREE.Box3().setFromBufferAttribute(position);
  const reach = Math.max(
    ...Array.from({ length: position.count }, (_, i) => Math.hypot(position.getX(i), position.getY(i))),
  );
  assert.ok(Math.abs(min.x + max.x) < 0.1 && Math.abs(min.y + max.y) < 0.1, 'they are built round the hub');
  assert.ok(sails[0].parent.position.y - reach > 1.8, 'their tips pass over whoever stands under them');
});
