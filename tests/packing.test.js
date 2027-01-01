// What a shape is kept in once it is let go of (src/world/packing.js and src/world/shades.js): where its corners lie, their
// colours and the light of its panes come out of the shader as they were, and its mesh is where it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { PartsBuilder, flatMaterial, letGoOfShades } from '../src/world/build.js';
import { cornerOf, gridOf, isReady } from '../src/world/packing.js';
import { GLOW_PARS, colourOf } from '../src/world/shades.js';
import { glowOf, windowMaterial } from '../src/world/windowlight.js';

/** A street `long` metres from end to end, with panes that come on in turn. */
const street = (long, options) => {
  const parts = new PartsBuilder({ bevel: 0.05 });
  for (let i = 0; i <= 20; i++) {
    const house = new THREE.BoxGeometry(4, 5 + (i % 3), 4, 2, 2, 2);
    const glow = new Float32Array(house.attributes.position.count).fill(glowOf((i % 5) / 5, i % 4));
    house.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
    parts.add(house, ['#8a5b3c', '#120e0c', '#ffffff'][i % 3], { x: 300 + (long - 4) * (i / 20), ry: i, z: -80 });
  }
  return parts.mesh(options);
};
/** Where each corner of each triangle is, and what it says by `name`, in the order they are drawn. */
const drawn = ({ index, attributes }) =>
  Array.from({ length: (index ?? attributes.position).count }, (_, i) => (index ? index.getX(i) : i));
const spot = new THREE.Vector3();
const spots = geometry => drawn(geometry).map(i => cornerOf(geometry, i, spot).toArray());

test('the corners of a packed shape are where they were, to a millimetre, and those that meet still do', () => {
  const [was, mesh] = [street(100).geometry, street(100)];
  const { boundingSphere } = was;
  letGoOfShades(mesh);
  const { geometry } = mesh;
  const { step } = gridOf(geometry);
  assert.ok(geometry.attributes.position.array instanceof Int16Array && step <= 1 / 512);
  assert.ok(geometry.boundingSphere.center.distanceTo(boundingSphere.center) < 1e-3);
  const [now, before] = [spots(geometry), spots(was)];
  assert.equal(now.length, before.length);
  now.forEach((at, i) => at.forEach((value, k) => assert.ok(Math.abs(value - before[i][k]) <= step / 2 + 1e-4)));
  // On one grid with any other shape's: a corner both of them have is in the same place in both.
  const wider = street(60);
  letGoOfShades(wider);
  const [fine, wide] = [gridOf(wider.geometry), gridOf(geometry)].sort((a, b) => a.step - b.step);
  for (const { step: own, x, y, z } of [fine, wide])
    for (const from of [x, y, z]) assert.ok(Number.isInteger(from / own));
  assert.ok(Number.isInteger(wide.step / fine.step));
});

test('a packed shape is drawn where it stood, in the picture and into a shadow map, and its mesh is moved by neither', () => {
  const [was, mesh] = [street(100), street(100)];
  letGoOfShades(mesh);
  assert.ok(isReady(mesh));
  for (const one of [was, mesh]) {
    one.position.set(5, 2, -7);
    one.rotation.y = 0.7;
    one.updateMatrixWorld();
  }
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 3, 20);
  camera.updateMatrixWorld();
  const [stood, seen] = [mesh.matrixWorld.clone(), new THREE.Matrix4()];
  seen.multiplyMatrices(camera.matrixWorldInverse, stood);
  const [from, to] = [new THREE.Vector3(), new THREE.Vector3()];
  const same = (matrix, whole) => {
    for (let i = 0; i < drawn(mesh.geometry).length; i += 97) {
      from.fromBufferAttribute(mesh.geometry.attributes.position, drawn(mesh.geometry)[i]).applyMatrix4(matrix);
      to.fromBufferAttribute(was.geometry.attributes.position, i).applyMatrix4(whole);
      assert.ok(from.distanceTo(to) < 2e-3);
    }
  };
  mesh.onBeforeRender(null, null, camera, mesh.geometry, mesh.material, null);
  same(mesh.matrixWorld, was.matrixWorld);
  mesh.onAfterRender(null, null, camera, mesh.geometry, mesh.material, null);
  assert.deepEqual(mesh.matrixWorld.elements, stood.elements);
  // The renderer works out the other matrix once for all the parts of a shape, each of which is told of.
  mesh.modelViewMatrix.copy(seen);
  for (let part = 0; part < 2; part++) {
    mesh.onBeforeShadow(null, mesh, camera, camera, mesh.geometry, null, null);
    same(mesh.modelViewMatrix, seen);
    mesh.onAfterShadow(null, mesh, camera, camera, mesh.geometry, null, null);
    assert.deepEqual(mesh.modelViewMatrix.elements, seen.elements);
  }
});

test('a shape is not packed that is too wide for the grid, or whose shader has a use of its own for a corner', () => {
  const own = flatMaterial('#ffffff', { vertexColors: true, name: 'own' });
  own.onBeforeCompile = () => {};
  for (const mesh of [street(400), street(100, { material: own })]) {
    letGoOfShades(mesh);
    assert.ok(mesh.geometry.attributes.position.array instanceof Float32Array);
    assert.equal(mesh.geometry.userData.grid, undefined);
  }
});

test('colours kept in a byte are those they were as far as a screen can show, and so is the light of the panes', () => {
  const [was, mesh] = [street(100), street(100)];
  assert.equal(mesh.material, windowMaterial);
  letGoOfShades(mesh);
  const { color, glow } = mesh.geometry.attributes;
  assert.ok(color.data.array instanceof Uint8Array && glow.data === color.data);
  const shown = value => new THREE.Color(value, value, value).convertLinearToSRGB().r * 255;
  // As the shader has it.
  assert.match(GLOW_PARS, /\+ 0\.5 \) \/ 63\.0/);
  const lit = w => {
    if (w === 0) return 0;
    const turn = Math.floor((w - 2 + 0.5) / 63);
    return turn + (w - 2 - turn * 63) / 62;
  };
  drawn(mesh.geometry).forEach((i, k) => {
    for (let c = 0; c < 3; c++) {
      const value = was.geometry.attributes.color.getComponent(k, c);
      assert.ok(Math.abs(shown(colourOf(color.getComponent(i, c))) - shown(value)) < 0.7, `${value}`);
    }
    const [now, before] = [lit(glow.getW(i)), was.geometry.attributes.glow.getX(k)];
    assert.ok(Math.floor(now) === Math.floor(before) && Math.abs(now - before) < 0.009, `${now} and not ${before}`);
  });
});
