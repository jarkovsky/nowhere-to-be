// How small things are laid on the canyonlands' big rock, whose faces are only known once they are built, and kept
// out of its ways.
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';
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
    if (object.isLOD && object.levels[0].object.isMesh) take(object.levels[0].object);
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

/**
 * Where something is gathered on the open floor, between the track and the walls: a low ledge that comes out of the sand, `long` metres of it and
 * `high`, with its blocks, sage and grass about it. `at` is the middle of its edge and `to` what it looks towards, [x, z] from the land's middle.
 */
export const GATHERED = [
  { at: [250, 42], to: [279, 50], long: 21, high: 2.1 },
  { at: [136, 197], to: [148, 216], long: 24, high: 1.9 },
  { at: [49, 229], to: [55, 252], long: 16, high: 1.5 },
  { at: [-12, -51], to: [-9, -78], long: 25, high: 2.3 },
  { at: [5, -131], to: [8, -158], long: 18, high: 1.6 },
  { at: [-195, 151], to: [-214, 168], long: 20, high: 2 },
  { at: [-200, -77], to: [-228, -94], long: 17, high: 1.7 },
  { at: [129, 39], to: [158, 25], long: 19, high: 1.8 },
].map(({ at, to, ...more }) => {
  const away = Math.hypot(to[0] - at[0], to[1] - at[1]);
  return { ...more, at, out: [(to[0] - at[0]) / away, (to[1] - at[1]) / away] };
});
/** How near [x, z] from the land's middle is to one of them, 1 beside it to 0 from 20 m; -1 on its rock. */
export function gathered(x, z) {
  let most = 0;
  for (const { at, out, long } of GATHERED) {
    const [dx, dz] = [x - at[0], z - at[1]];
    const near = 1 - smoothstep(Math.hypot(dx, dz), long * 0.45, long * 0.5 + 11);
    if (near <= 0) continue;
    const [ahead, aside] = [dx * out[0] + dz * out[1], dz * out[0] - dx * out[1]];
    if (Math.abs(aside) < long / 2 + 0.6 && ahead < 1.6 && ahead > -8) return -1;
    most = Math.max(most, near);
  }
  return most;
}
