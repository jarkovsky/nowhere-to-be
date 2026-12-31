// How small things are laid on the canyonlands' big rock, whose faces are only known once they are built, and kept
// out of its ways.
import * as THREE from 'three';
import { CANYONLANDS, CANYONLANDS_LIE } from '../canyonlands.js';

const { middle } = CANYONLANDS_LIE;

/** Whether nothing of the land's ways is within `r` metres of the edge of a strip, at [x, z] from the land's middle. */
export function offWays(x, z, r) {
  return CANYONLANDS.ways.every(({ path, kind }) => {
    const half = kind === 'track' ? 1.7 : 3.4;
    return !path.isNear(x + middle.x, z + middle.z, half + r);
  });
}

/**
 * The rock of `group` within `reach` metres of `about`, to shine a ray on: gives `hit(from, way, far)`, how far
 * along `way`, of length 1, from `from` it meets the rock, or null. All of it is given from the land's middle and floor.
 */
export function rayOnto(group, about, reach) {
  const faces = [];
  const centre = new THREE.Vector3(...about);
  group.updateMatrixWorld(true);
  const home = new THREE.Matrix4().makeTranslation(-middle.x, -CANYONLANDS_LIE.floor, -middle.z);
  const place = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  const take = mesh => {
    place.multiplyMatrices(home, mesh.matrixWorld);
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(place);
    if (sphere.center.distanceTo(centre) > sphere.radius + reach) return;
    const { position } = mesh.geometry.attributes;
    const index = mesh.geometry.index?.array;
    const count = index ? index.length : position.count;
    const [a, b, c] = [0, 0, 0].map(() => new THREE.Vector3());
    for (let i = 0; i < count; i += 3) {
      [a, b, c].forEach((corner, k) =>
        corner.fromBufferAttribute(position, index ? index[i + k] : i + k).applyMatrix4(place),
      );
      if (Math.min(a.distanceTo(centre), b.distanceTo(centre), c.distanceTo(centre)) < reach)
        faces.push([a.clone(), b.clone(), c.clone()]);
    }
  };
  group.traverse(object => {
    // Of what is drawn plainly from further off, only the near shape.
    if (object.isLOD) take(object.levels[0].object);
  });
  const ray = new THREE.Ray();
  const met = new THREE.Vector3();
  return (from, way, far = Infinity) => {
    ray.origin.fromArray(from);
    ray.direction.fromArray(way);
    let best = null;
    for (const [a, b, c] of faces) {
      if (!ray.intersectTriangle(a, b, c, false, met)) continue;
      const away = met.distanceTo(ray.origin);
      if (away < far && (best === null || away < best)) best = away;
    }
    return best;
  };
}
