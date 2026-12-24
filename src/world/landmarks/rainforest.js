// What stands and grows in the rainforest (see rainforest.js for its site and its ground). It is
// built only as the camera comes near the land, a slice at a time, and is given the tools to do it
// with (see kitFor in farbuild.js).
import * as THREE from 'three';
import { foliageMaterial } from '../detail.js';
import { roundTreeGeometry } from '../scenery.js';

/** Builds what is in the rainforest, a slice at a time: yield between its parts, every few milliseconds. */
export function* rainforestSlices(kit) {
  // Broad green trees, tall and well apart.
  const tree = roundTreeGeometry();
  kit.strew({
    every: 1100,
    geometry: tree,
    far: tree,
    material: foliageMaterial('crowns'),
    scale: random => 1.3 + random() * 0.8,
    color: (x, z, random) => new THREE.Color().setHSL(0.27 + random() * 0.05, 0.42, 0.24 + random() * 0.08),
    solid: 0.3,
  });
  yield 'trees';
}
