// The small people and animals that stand about the foothills' sites: a farmer, a sawyer who waves,
// pickers in the orchard, a shepherd, and a dog, a cat and a goat. Blocky, with bevelled edges, as
// the game's others are.
import * as THREE from 'three';
import { animalKit, standingShape } from '../animals.js';
import { PartsBuilder, smoothColorMaterial } from '../build.js';
import { KINDS } from '../herds.js';

const SKIN = '#dcae86';

/** Adds `geometry` (already coloured) to `parts` placed by `{ x, y, z, ry, s }`. */
export function place(parts, geometry, { x = 0, y = 0, z = 0, ry = 0, s = 1 } = {}) {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
    new THREE.Vector3(s, s, s),
  );
  parts.parts.push(geometry.clone().applyMatrix4(matrix));
  return parts;
}

/**
 * A person standing on y = 0 facing +Z, as a builder: `jacket`, `trousers` and `hat` colours,
 * with both arms hanging, or without the right one (`arms: 'left'`) for a mesh of its own, or
 * without either (`arms: 'none'`). `bevel` is how much of its edges is cut off: none for its far shape.
 */
export function person({ jacket, trousers = '#38465a', hat = '#6b4f35', arms = 'both', bevel = 0.05 }) {
  const parts = new PartsBuilder({ bevel });
  for (const side of [-1, 1]) parts.box(0.22, 0.8, 0.26, trousers, { x: side * 0.14, y: 0.4 });
  parts.box(0.56, 0.7, 0.32, jacket, { y: 1.15 });
  parts.box(0.3, 0.3, 0.3, SKIN, { y: 1.67 });
  parts.box(0.38, 0.14, 0.38, hat, { y: 1.88 });
  parts.box(0.5, 0.05, 0.5, hat, { y: 1.8 });
  if (arms !== 'none') parts.box(0.16, 0.66, 0.16, jacket, { x: -0.37, y: 1.12 });
  if (arms === 'both') parts.box(0.16, 0.66, 0.16, jacket, { x: 0.37, y: 1.12 });
  return parts;
}

/** A person's raised right arm on its own, with its shoulder at the origin, hanging down along -Y. */
export function arm(jacket) {
  return new PartsBuilder({ bevel: 0.05 })
    .box(0.16, 0.66, 0.16, jacket, { y: -0.3 })
    .box(0.14, 0.14, 0.14, SKIN, { y: -0.68 });
}

/** A cat sitting up, facing +Z. */
export function catSitting(parts, at) {
  const fur = '#c98a4b';
  const cat = new PartsBuilder({ bevel: 0.04 })
    .box(0.26, 0.34, 0.3, fur, { y: 0.3, z: -0.02 })
    .box(0.3, 0.14, 0.34, '#b87a3d', { y: 0.08, z: -0.04 })
    .box(0.2, 0.2, 0.2, fur, { y: 0.55, z: 0.07 })
    .box(0.05, 0.08, 0.04, fur, { x: -0.07, y: 0.7, z: 0.06 })
    .box(0.05, 0.08, 0.04, fur, { x: 0.07, y: 0.7, z: 0.06 })
    .box(0.12, 0.1, 0.06, '#f1ece0', { y: 0.5, z: 0.17 })
    .box(0.07, 0.07, 0.4, fur, { x: 0.13, y: 0.07, z: 0.18, ry: -0.5 })
    .box(0.07, 0.34, 0.07, '#f1ece0', { x: 0, y: 0.17, z: 0.13 });
  return place(parts, cat.geometry(), at);
}

/**
 * An animal of the kind called `kind` in herds.js, standing at (x, z) with its feet at `y` and facing along `facing`
 * ([x, z]), its coat painted `coat`: a mesh of its own, drawn from its model (see animals.js).
 */
export function standingAnimal(kind, coat, { x, y, z, facing = [0, 1], s = 1 }) {
  const kit = animalKit(kind);
  const heading = Math.atan2(-facing[1], facing[0]);
  const shape = standingShape(kit, { coat, x, z, heading, scale: (s * KINDS[kind].hip) / kit.reach });
  const mesh = new THREE.Mesh(shape.translate(0, y, 0), smoothColorMaterial);
  mesh.castShadow = true;
  return mesh;
}
