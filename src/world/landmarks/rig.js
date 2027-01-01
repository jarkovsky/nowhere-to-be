// A mesh made of several parts that move on their own, drawn in one call: people at a camp, a kite
// and its string, the flames of a fire. Each part is built round its own joint, and put where it is
// each frame by a transform; the vertices are moved in the mesh's own buffer, so the lot is a single
// draw however many parts there are. Where a part is a model's (a modelled person's limb), which is
// lit by its own normals, the normals of every part are turned with it too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smoothColorMaterial, vertexColorMaterial } from '../build.js';
import { moveVertices } from '../posed.js';

const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const quaternion = new THREE.Quaternion();
const point = new THREE.Vector3();
const size = new THREE.Vector3();
const hung = new THREE.Matrix4();

/** A matrix from a position, turns about the vertical, the lean and the roll (in that order of use), and a scale. */
export function pose(
  { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {},
  out = new THREE.Matrix4(),
) {
  quaternion.setFromEuler(euler.set(rx, ry, rz));
  return out.compose(point.set(x, y, z), quaternion, size.set(sx, sy, sz));
}

/**
 * Writes the normals `from` to `to` of `base` into `out`, turned as the matrix whose elements are
 * `m` turns the faces they stand on: by its inverse transposed, so that a part stretched more one
 * way than another is still lit rightly. A part squashed to nothing keeps the normals it had.
 */
function turnNormals(base, out, from, to, m) {
  const [a, b, c, d, e, f, g, h, i] = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]];
  const [xx, xy, xz] = [e * i - f * h, f * g - d * i, d * h - e * g];
  const [yx, yy, yz] = [c * h - b * i, a * i - c * g, b * g - a * h];
  const [zx, zy, zz] = [b * f - c * e, c * d - a * f, a * e - b * d];
  const way = Math.sign(a * xx + b * xy + c * xz);
  if (!way) return;
  for (let k = from * 3; k < to * 3; k += 3) {
    const x = base[k];
    const y = base[k + 1];
    const z = base[k + 2];
    const nx = xx * x + xy * y + xz * z;
    const ny = yx * x + yy * y + yz * z;
    const nz = zx * x + zy * y + zz * z;
    const shorten = way / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    out[k] = nx * shorten;
    out[k + 1] = ny * shorten;
    out[k + 2] = nz * shorten;
  }
}

/** The matrix that squashes a part to nothing, to leave it out of the picture. */
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Makes a rig of `geometries` (merged, vertex-coloured, each round its own joint at the origin). The
 * result has the `mesh` (drawn while `reach`, the sphere its parts move about in, is in view), and `set(part, matrix, parent)` to put a part at `parent × matrix` and
 * `hide(part)` to leave it out; `flush()` writes whatever changed into the mesh.
 */
export function createRig(geometries, { material, castShadow = true, receiveShadow = false, reach = null } = {}) {
  // With a model's part among them the mesh is lit by normals: the parts built in code are given
  // those of their faces, so they look as flat as they did.
  const smooth = geometries.some(geometry => geometry.userData.shade);
  const parts = geometries.map(geometry => {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!smooth || geometry.userData.shade) return part;
    const faceted = part === geometry ? part.clone() : part;
    faceted.computeVertexNormals();
    return faceted;
  });
  const counts = parts.map(part => part.attributes.position.count);
  const starts = counts.map((_, i) => counts.slice(0, i).reduce((sum, n) => sum + n, 0));
  const merged = mergeGeometries(parts);
  const base = Float32Array.from(merged.attributes.position.array);
  const positions = merged.attributes.position;
  positions.setUsage(THREE.DynamicDrawUsage);
  const normals = smooth ? merged.attributes.normal : null;
  const baseNormals = smooth ? Float32Array.from(normals.array) : null;
  normals?.setUsage(THREE.DynamicDrawUsage);
  const matrices = parts.map(() => new THREE.Matrix4());
  const changed = new Set(parts.map((_, i) => i));
  const mesh = new THREE.Mesh(merged, material ?? (smooth ? smoothColorMaterial : vertexColorMaterial));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  const result = {
    mesh,
    set(part, matrix, parent) {
      const next = parent ? hung.multiplyMatrices(parent, matrix) : matrix;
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
        moveVertices(base, positions.array, starts[part], starts[part] + counts[part], matrices[part].elements);
        if (normals) {
          turnNormals(baseNormals, normals.array, starts[part], starts[part] + counts[part], matrices[part].elements);
        }
      }
      changed.clear();
      positions.needsUpdate = true;
      if (normals) normals.needsUpdate = true;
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
