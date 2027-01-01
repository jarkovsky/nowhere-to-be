// A mesh made of several parts that move on their own, drawn in one call: people at a camp, a kite
// and its string, the flames of a fire. Each part is built round its own joint, and put where it is
// each frame by a transform, which is all that is sent for it (see ../joints.js). Where a part is a
// model's (a modelled person's limb), which is lit by its own normals, the normals are turned with it too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smoothColorMaterial, vertexColorMaterial } from '../build.js';
import { createJoints } from '../joints.js';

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

const HIDDEN = -1;

/**
 * Makes a rig of `geometries` (merged, vertex-coloured, each round its own joint at the origin); one
 * that has several shapes, a near and a far one, is a list of them, and the first is on show. The
 * result has:
 *
 *   mesh                       drawn while `reach`, the sphere its parts move about in, is in view
 *   set(part, matrix, parent)  puts a part at `parent × matrix`, on show again if it was hidden
 *   show(part, k)              has it drawn as the `k`th of its shapes
 *   hide(part)                 leaves it out, which then costs nothing to draw
 *   flush()                    has whatever changed sent when the mesh is next drawn
 *   settle()                   measures the mesh as its parts stand
 *
 * `turn()` is called before the mesh is drawn or measured, if it has been flushed, for what is set only then.
 */
export function createRig(geometries, { material, castShadow = true, receiveShadow = false, reach = null, turn } = {}) {
  const shapes = geometries.map(geometry => [geometry].flat());
  // With a model's part among them the mesh is lit by normals: the parts built in code are given
  // those of their faces, so they look as flat as they did.
  const smooth = shapes.flat().some(geometry => geometry.userData.shade);
  const pieces = [];
  let corners = 0;
  /** For each part, where each of its shapes is among the corners: from, to. */
  const spans = shapes.map((list, part) =>
    list.map(geometry => {
      const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      if (smooth && !geometry.userData.shade) piece.computeVertexNormals();
      const { count } = piece.attributes.position;
      piece.setAttribute('joint', new THREE.BufferAttribute(new Float32Array(count).fill(part), 1));
      pieces.push(piece);
      return [corners, (corners += count)];
    }),
  );
  const merged = mergeGeometries(pieces);
  const joints = createJoints(
    merged,
    geometries.length,
    material ?? (smooth ? smoothColorMaterial : vertexColorMaterial),
    turn,
  );
  const { mesh } = joints;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  /** Which of its shapes each part is drawn as, and what it was before it was hidden. */
  const shown = shapes.map(() => 0);
  const before = shapes.map(() => 0);
  let regrouped = shapes.some(list => list.length > 1);

  /** Has only what is on show drawn, by an index that is made once not all of it is. */
  function regroup() {
    regrouped = false;
    if (!merged.index) {
      const Numbers = corners > 65535 ? Uint32Array : Uint16Array;
      merged.setIndex(new THREE.BufferAttribute(new Numbers(corners), 1));
    }
    const { array } = merged.index;
    let n = 0;
    let first = Infinity;
    spans.forEach((list, part) => {
      if (shown[part] === HIDDEN) return;
      const [from, to] = list[shown[part]];
      for (let k = from; k < to; k++, n++) {
        if (array[n] !== k) first = Math.min(first, n);
        array[n] = k;
      }
    });
    merged.setDrawRange(0, n);
    if (first >= n) return;
    merged.index.addUpdateRange(first, n - first);
    merged.index.needsUpdate = true;
  }

  function show(part, k) {
    if (shown[part] === k) return;
    if (k === HIDDEN) before[part] = shown[part];
    shown[part] = k;
    regrouped = true;
  }

  return {
    mesh,
    show,
    set(part, matrix, parent) {
      if (shown[part] === HIDDEN) show(part, before[part]);
      joints.put(part, parent ? hung.multiplyMatrices(parent, matrix) : matrix);
    },
    hide: part => show(part, HIDDEN),
    flush() {
      if (regrouped) regroup();
      joints.flush();
    },
    settle() {
      this.flush();
      turn?.();
      const box = new THREE.Box3();
      const { position } = merged.attributes;
      spans.forEach((list, part) => {
        if (shown[part] === HIDDEN) return;
        const matrix = joints.placeOf(part);
        const [from, to] = list[shown[part]];
        for (let i = from; i < to; i++) box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
      });
      if (box.isEmpty()) return;
      merged.boundingBox = box;
      // With a `reach`, { x, y, z, radius }, it is drawn while that sphere is in view, however its parts move.
      merged.boundingSphere = reach
        ? new THREE.Sphere(new THREE.Vector3(reach.x, reach.y, reach.z), reach.radius)
        : box.getBoundingSphere(new THREE.Sphere());
    },
  };
}
