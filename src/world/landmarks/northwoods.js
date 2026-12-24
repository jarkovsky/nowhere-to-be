// What stands and grows in the northwoods (see northwoods.js for its site and its ground). It is
// built only as the camera comes near the land, a slice at a time, and is given the tools to do it
// with (see kitFor in farbuild.js).
import * as THREE from 'three';
import { fractalNoise } from '../../core/math.js';
import { foliageMaterial } from '../detail.js';
import { pineGeometry } from '../scenery.js';

/** Builds what is in the northwoods, a slice at a time: yield between its parts, every few milliseconds. */
export function* northwoodsSlices(kit) {
  // Thin dark spruces in loose stands, with open ground between.
  kit.strew({
    every: 520,
    geometry: pineGeometry(true),
    far: pineGeometry(false),
    near: 150,
    material: foliageMaterial('crowns'),
    keeps: (x, z, random) => fractalNoise(x / 120 + 4.4, z / 120 + 1.7, 2, 7363) > 0.4 + random() * 0.2,
    scale: random => 0.6 + random() * 0.6,
    color: (x, z, random) => new THREE.Color().setHSL(0.33 + random() * 0.03, 0.28, 0.17 + random() * 0.05),
    solid: 0.3,
  });
  yield 'spruces';
}
