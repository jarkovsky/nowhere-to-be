// What stands and grows in the savanna (see savanna.js for its site and its ground). It is built only
// as the camera comes near the land, a slice at a time, and is given the tools to do it with (see
// kitFor in farbuild.js).
import * as THREE from 'three';
import { fractalNoise } from '../../core/math.js';
import { foliageMaterial } from '../detail.js';
import { SAVANNA_LIE } from '../savanna.js';
import { broadleafGeometry, bushGeometry } from '../trees.js';

/** Builds what is in the savanna, a slice at a time: yield between its parts, every few milliseconds. */
export function* savannaSlices(kit) {
  const { panOut } = SAVANNA_LIE;
  // Trees far apart, low and broad.
  kit.strew({
    every: 5200,
    geometry: broadleafGeometry('near'),
    far: broadleafGeometry('far'),
    near: 70,
    plainly: false,
    material: foliageMaterial('boughs'),
    keeps: (x, z) => panOut(x, z) > 12,
    scale: random => 0.7 + random() * 0.4,
    color: (x, z, random) => new THREE.Color().setHSL(0.19 + random() * 0.04, 0.36, 0.34 + random() * 0.06),
    solid: 0.4,
  });
  yield 'trees';
  // Thorn bushes in thickets.
  kit.strew({
    every: 700,
    geometry: bushGeometry(),
    near: 70,
    range: 340,
    shadows: false,
    material: foliageMaterial('boughs'),
    keeps: (x, z, random) =>
      panOut(x, z) > 6 && fractalNoise(x / 70 + 1.7, z / 70 + 4.9, 2, 7761) > 0.44 + random() * 0.2,
    scale: random => 0.6 + random() * 0.9,
    color: (x, z, random) => new THREE.Color().setHSL(0.15 + random() * 0.06, 0.32, 0.34 + random() * 0.08),
  });
  yield 'thorn';
}
