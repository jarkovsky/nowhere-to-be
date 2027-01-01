// A mesh made of several parts that move on their own, drawn in one call: people at a camp, a kite
// and its string, the flames of a fire. Each part is built round its own joint, and put where it is
// each frame by a transform. The mesh itself never changes: each corner says which joint it goes
// with, and the shader moves it by that joint's matrix, out of a small texture that is all that is
// sent for a frame (as the animals of a flock are moved, see animals.js). Where a part is a model's
// (a modelled person's limb), which is lit by its own normals, the normals are turned with it too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smoothColorMaterial, vertexColorMaterial } from '../build.js';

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

/** How many dots of the texture a joint takes: the rows of its matrix, but for the last, which is always the same. */
const ROWS = 3;

// The normal is turned by the matrix's inverse transposed, so that a part stretched more one way than
// another, a rope, is still lit rightly.
const JOINTS = /* glsl */ `
  attribute float joint;
  uniform highp sampler2D joints;
  mat4 jointMatrix() {
    int at = int( joint + 0.5 ) * ${ROWS};
    return transpose( mat4(
      texelFetch( joints, ivec2( at, 0 ), 0 ),
      texelFetch( joints, ivec2( at + 1, 0 ), 0 ),
      texelFetch( joints, ivec2( at + 2, 0 ), 0 ),
      vec4( 0.0, 0.0, 0.0, 1.0 )
    ) );
  }
  vec3 turnedByJoint( vec3 normal ) {
    mat3 m = mat3( jointMatrix() );
    mat3 turn = mat3( cross( m[1], m[2] ), cross( m[2], m[0] ), cross( m[0], m[1] ) );
    return turn * normal * sign( dot( m[0], turn[0] ) );
  }
`;

/** A copy of `material` for one rig, which moves each corner by its joint's matrix out of the texture `joints`. */
function jointed(material, joints) {
  const copy = material.clone();
  const own = material.onBeforeCompile;
  const uniform = { value: joints };
  copy.onBeforeCompile = (shader, renderer) => {
    own.call(material, shader, renderer);
    shader.uniforms.joints = uniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${JOINTS}`)
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nobjectNormal = turnedByJoint( objectNormal );',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed = ( jointMatrix() * vec4( transformed, 1.0 ) ).xyz;',
      );
  };
  // The same for every rig of the material, so that all of them are drawn by one program.
  copy.customProgramCacheKey = () => `jointed ${material.customProgramCacheKey()}`;
  return copy;
}
/** What draws their shadows. */
const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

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
 *   asItStands()               its shape with every part where it is, for what looks at corners
 */
export function createRig(geometries, { material, castShadow = true, receiveShadow = false, reach = null } = {}) {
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
  const places = new Float32Array(geometries.length * ROWS * 4);
  // Each where it was built, until it is put somewhere.
  for (let at = 0; at < places.length; at += ROWS * 4) places[at] = places[at + 5] = places[at + 10] = 1;
  const joints = new THREE.DataTexture(places, geometries.length * ROWS, 1, THREE.RGBAFormat, THREE.FloatType);
  joints.needsUpdate = true;
  const mesh = new THREE.Mesh(
    merged,
    jointed(material ?? (smooth ? smoothColorMaterial : vertexColorMaterial), joints),
  );
  mesh.customDepthMaterial = jointed(depth, joints);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  // What looks at the corners on this side of the card, and what lets go of a land, asks for these.
  Object.assign(mesh.userData, { joints, textures: [joints], asItStands });

  /** Which of its shapes each part is drawn as, and what it was before it was hidden. */
  const shown = shapes.map(() => 0);
  const before = shapes.map(() => 0);
  let regrouped = shapes.some(list => list.length > 1);
  let changed = true;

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

  const placed = new THREE.Matrix4();
  /** Where part `part` is now. */
  function placeOf(part) {
    const at = part * ROWS * 4;
    return placed.set(...places.subarray(at, at + ROWS * 4), 0, 0, 0, 1);
  }

  /** Calls `each` with where every corner on show is, its number, and the matrix that put it there. */
  function everyCorner(each) {
    const { position } = merged.attributes;
    spans.forEach((list, part) => {
      if (shown[part] === HIDDEN) return;
      const matrix = placeOf(part);
      const [from, to] = list[shown[part]];
      for (let i = from; i < to; i++) each(point.fromBufferAttribute(position, i).applyMatrix4(matrix), i, matrix);
    });
  }

  function asItStands() {
    const order = [];
    const at = [];
    const turned = [];
    const turn = new THREE.Matrix3();
    let last = null;
    everyCorner((corner, i, matrix) => {
      order.push(i);
      at.push(corner.x, corner.y, corner.z);
      if (!smooth) return;
      const joint = merged.attributes.joint.getX(i);
      if (joint !== last) turn.getNormalMatrix(matrix);
      last = joint;
      turned.push(...corner.fromBufferAttribute(merged.attributes.normal, i).applyMatrix3(turn).normalize());
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    if (smooth) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(turned, 3));
    const { color } = merged.attributes;
    const colors = order.flatMap(i => [color.getX(i), color.getY(i), color.getZ(i)]);
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
  }

  const result = {
    mesh,
    show,
    set(part, matrix, parent) {
      const { elements: m } = parent ? hung.multiplyMatrices(parent, matrix) : matrix;
      if (shown[part] === HIDDEN) show(part, before[part]);
      let at = part * ROWS * 4;
      for (let row = 0; row < ROWS; row++) {
        for (let column = 0; column < 4; column++, at++) {
          const value = Math.fround(m[column * 4 + row]);
          if (places[at] === value) continue;
          places[at] = value;
          changed = true;
        }
      }
    },
    hide: part => show(part, HIDDEN),
    flush() {
      if (regrouped) regroup();
      if (changed) joints.needsUpdate = true;
      changed = false;
    },
    settle() {
      this.flush();
      const box = new THREE.Box3();
      everyCorner(corner => box.expandByPoint(corner));
      if (box.isEmpty()) return;
      merged.boundingBox = box;
      // With a `reach`, { x, y, z, radius }, it is drawn while that sphere is in view, however its parts move.
      merged.boundingSphere = reach
        ? new THREE.Sphere(new THREE.Vector3(reach.x, reach.y, reach.z), reach.radius)
        : box.getBoundingSphere(new THREE.Sphere());
    },
    asItStands,
  };
  return result;
}
