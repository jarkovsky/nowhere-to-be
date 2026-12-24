// What stands and grows in the swamp (see swamp.js for its site and its ground). It is built only as
// the camera comes near the land, a slice at a time, and is given the tools to do it with (see kitFor
// in farbuild.js).
import * as THREE from 'three';
import { foliageMaterial } from '../detail.js';
import { bushGeometry } from '../scenery.js';

/** Builds what is in the swamp, a slice at a time: yield between its parts, every few milliseconds. */
export function* swampSlices(kit) {
  // Low scrub on the banks, thicker here and there.
  kit.strew({
    every: 900,
    geometry: bushGeometry(),
    near: 260,
    shadows: false,
    material: foliageMaterial('crowns'),
    scale: random => 0.8 + random() * 0.9,
    color: (x, z, random) => new THREE.Color().setHSL(0.17 + random() * 0.05, 0.34, 0.27 + random() * 0.08),
  });
  yield 'scrub';
}
