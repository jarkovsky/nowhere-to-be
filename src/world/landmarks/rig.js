// A mesh made of several parts that move on their own, drawn in one call: people at a camp, a kite
// and its string, the flames of a fire. Each part is built round its own joint, and put where it is
// each frame by a transform; the vertices are moved in the mesh's own buffer, so the lot is a single
// draw however many parts there are.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { vertexColorMaterial } from '../build.js';

const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const quaternion = new THREE.Quaternion();
const point = new THREE.Vector3();

/** A matrix from a position, turns about the vertical, the lean and the roll (in that order of use), and a scale. */
export function pose(
  { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {},
  out = new THREE.Matrix4(),
) {
  quaternion.setFromEuler(euler.set(rx, ry, rz));
  return out.compose(point.set(x, y, z), quaternion, new THREE.Vector3(sx, sy, sz));
}

/** The matrix that squashes a part to nothing, to leave it out of the picture. */
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Makes a rig of `geometries` (merged, vertex-coloured, each round its own joint at the origin). The
 * result has the `mesh` (drawn while `reach`, the sphere its parts move about in, is in view), and `set(part, matrix, parent)` to put a part at `parent × matrix` and
 * `hide(part)` to leave it out; `flush()` writes whatever changed into the mesh.
 */
export function createRig(
  geometries,
  { material = vertexColorMaterial, castShadow = true, receiveShadow = false, reach = null } = {},
) {
  const parts = geometries.map(geometry => (geometry.index ? geometry.toNonIndexed() : geometry));
  const counts = parts.map(part => part.attributes.position.count);
  const starts = counts.map((_, i) => counts.slice(0, i).reduce((sum, n) => sum + n, 0));
  const merged = mergeGeometries(parts);
  const base = Float32Array.from(merged.attributes.position.array);
  const positions = merged.attributes.position;
  positions.setUsage(THREE.DynamicDrawUsage);
  const matrices = parts.map(() => new THREE.Matrix4());
  const changed = new Set(parts.map((_, i) => i));
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  const result = {
    mesh,
    set(part, matrix, parent) {
      const next = parent ? new THREE.Matrix4().multiplyMatrices(parent, matrix) : matrix;
      if (matrices[part].equals(next) && !changed.has(part)) return;
      matrices[part].copy(next);
      changed.add(part);
    },
    hide(part) {
      this.set(part, NOTHING);
    },
    flush() {
      if (!changed.size) return;
      for (const part of changed) {
        const matrix = matrices[part];
        for (let k = 0; k < counts[part]; k++) {
          const at = (starts[part] + k) * 3;
          point.set(base[at], base[at + 1], base[at + 2]).applyMatrix4(matrix);
          positions.setXYZ(starts[part] + k, point.x, point.y, point.z);
        }
      }
      changed.clear();
      positions.needsUpdate = true;
    },
    /** Writes the parts as they stand and measures the mesh from there, for the landmark's reach. */
    settle() {
      this.flush();
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      // With a `reach`, { x, y, z, radius }, it is drawn while that sphere is in view, however its parts move.
      if (reach) merged.boundingSphere = new THREE.Sphere(new THREE.Vector3(reach.x, reach.y, reach.z), reach.radius);
    },
  };
  return result;
}
