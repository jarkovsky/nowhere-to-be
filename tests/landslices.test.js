// A far land is put together while the car drives, a slice of a few milliseconds a frame (see farbuild.js), so
// nothing in it may be made whole that takes longer. Of all that is made there the leafy crowns of trees take by far
// the longest: for every tuft of leaves the whole crown is gone through to find where it sits.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { createFarLands } from '../src/world/farbuild.js';
import { FAR_LANDS } from '../src/world/farlands.js';
import { Shape, birchGeometry, broadleafGeometry, bushGeometry, pineGeometry } from '../src/world/trees.js';
import { terrainHeight } from '../src/world/terrain.js';
import { whyClosed } from './openland.js';

/** The most tufts of leaves hung on crowns in one slice: a couple of milliseconds' worth on a laptop. */
const MOST = 200;

test('no far land hangs so many leaves on a tree in one go that a frame is held up while it is put together', t => {
  // These grow all over the world, and are there long before any far land is.
  for (const tree of [pineGeometry, birchGeometry, broadleafGeometry])
    for (const distance of ['near', 'mid', 'far']) tree(distance);
  bushGeometry();
  let tufts = 0;
  const { reach } = Shape.prototype;
  t.mock.method(Shape.prototype, 'reach', function (...ray) {
    tufts++;
    return reach.apply(this, ray);
  });
  for (const land of FAR_LANDS) {
    if (whyClosed(land)) continue;
    const lands = createFarLands(new THREE.Scene());
    const { x, z } = land.road.at(land.border);
    let most = 0;
    while (lands.getState()[land.id] !== 'awake') {
      tufts = 0;
      lands.step(x, z, 0);
      most = Math.max(most, tufts);
    }
    t.diagnostic(`${land.id}: ${most}`);
    assert.ok(most <= MOST, `${land.id} hangs ${most} tufts in one slice`);
  }
});

test('a land put together while the car drives does not spring up over the border while its gap is looked at', () => {
  const land = FAR_LANDS.find(({ id }) => id === 'canyonlands');
  const { mouth } = land;
  /** The land as it is seen from `away` metres short of its gap, looking along its road or `back` from it, for `seconds`. */
  const seen = (away, back, seconds) => {
    const scene = new THREE.Scene();
    const lands = createFarLands(scene);
    const { x, z } = land.road.at(land.border);
    while (lands.getState()[land.id] !== 'awake') lands.step(x, z, 50);
    const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 3000);
    camera.position.set(mouth.x - mouth.dx * away, 0, mouth.z - mouth.dz * away);
    camera.position.y = terrainHeight(camera.position.x, camera.position.z) + 40;
    camera.lookAt(mouth.x, camera.position.y, mouth.z);
    if (back) camera.rotateY(Math.PI);
    for (let k = 0; k <= seconds; k++) lands.update(k && 1, camera, null, {});
    return scene.children.some(({ name }) => name === `far ${land.id}`);
  };
  assert.equal(seen(600, false, 3), false, 'it is kept back');
  assert.equal(seen(600, false, 30), true, 'but not for ever');
  assert.equal(seen(600, true, 0), true, 'nor while nobody looks');
  assert.equal(seen(300, false, 0), true, 'nor once the car is close to it');
});
