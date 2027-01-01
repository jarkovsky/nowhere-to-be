// Meshes of parts that turn on joints, a place's people, its birds, a kite and its string, drawn in one
// call each. The mesh itself never changes: each corner says which joint it goes with, and the shader
// moves it by that joint's matrix, out of a small texture that is all that is sent when something has
// moved (as the animals of a flock are, see animals.js). landmarks/rig.js and
// landmarks/rainforest-troupe.js are built on it.
import * as THREE from 'three';

/** How many dots of the texture a joint takes: the rows of its matrix, but for the last, which is always the same. */
const ROWS = 3;
/** How many numbers that is. */
const EACH = ROWS * 4;
/** How many joints there are in a row of the texture. */
const ACROSS = 256;

// The normal is turned by the matrix's inverse transposed, so that a part stretched more one way than
// another, a rope, is still lit rightly.
const JOINTS = /* glsl */ `
  attribute float joint;
  uniform highp sampler2D joints;
  mat4 jointMatrix() {
    int which = int( joint + 0.5 );
    ivec2 at = ivec2( which % ${ACROSS} * ${ROWS}, which / ${ACROSS} );
    return transpose( mat4(
      texelFetch( joints, at, 0 ),
      texelFetch( joints, at + ivec2( 1, 0 ), 0 ),
      texelFetch( joints, at + ivec2( 2, 0 ), 0 ),
      vec4( 0.0, 0.0, 0.0, 1.0 )
    ) );
  }
  vec3 turnedByJoint( vec3 normal ) {
    mat3 m = mat3( jointMatrix() );
    mat3 turn = mat3( cross( m[1], m[2] ), cross( m[2], m[0] ), cross( m[0], m[1] ) );
    return turn * normal * sign( dot( m[0], turn[0] ) );
  }
`;

/** A copy of `material` that moves each corner by its joint's matrix out of the texture `joints`. */
export function jointed(material, joints) {
  const copy = material.clone();
  const own = material.onBeforeCompile;
  const uniform = { value: joints };
  // Which a clone leaves behind.
  if (material.defines) copy.defines = { ...material.defines };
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
  // The same for every mesh of the material, so that all of them are drawn by one program.
  copy.customProgramCacheKey = () => `jointed ${material.customProgramCacheKey()}`;
  return copy;
}
/** What draws their shadows. */
const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

/** The picture is taken to be this many dots high where nobody says. */
const HIGH = 1080;
const center = new THREE.Vector3();
const point = new THREE.Vector3();
const matrix = new THREE.Matrix4();

/** How wide a dot of the picture is, in metres, at the nearest that anything in `mesh` can be to `camera`. */
function dotAt(mesh, camera, high) {
  const { boundingSphere } = mesh.geometry;
  if (!boundingSphere) return 0;
  const away =
    center
      .copy(boundingSphere.center)
      .applyMatrix4(mesh.matrixWorld)
      .distanceTo(point.setFromMatrixPosition(camera.matrixWorld)) -
    boundingSphere.radius * mesh.matrixWorld.getMaxScaleOnAxis();
  return (2 * Math.max(0, away)) / (camera.projectionMatrix.elements[5] * high);
}

/**
 * The mesh of `geometry`, whose corners say by their attribute `joint` which of `count` joints each goes
 * with, drawn with `material`. `turn()` is called before it is drawn, if it has been flushed since it last
 * was, to put the joints where they are to be. Gives back:
 *
 *   mesh                  the mesh; its `userData` has `asItStands()`, its shape with every corner where it is
 *   put(joint, matrix)    puts a joint where `matrix` has it
 *   placeOf(joint)        where that is, in a matrix that is used again by the next call
 *   flush()               has what has changed sent when the mesh is next drawn. What is so far off that
 *                         nothing in it has moved by a dot of the picture is left as it was sent before
 */
export function createJoints(geometry, count, material, turn = () => {}) {
  // One at the least: a texture of nothing can't be sent.
  const wide = Math.max(1, Math.min(count, ACROSS));
  const tall = Math.max(1, Math.ceil(count / ACROSS));
  const places = new Float32Array(wide * tall * EACH);
  // Each where it was built, until it is put somewhere.
  for (let at = 0; at < places.length; at += EACH) places[at] = places[at + 5] = places[at + 10] = 1;
  const joints = new THREE.DataTexture(places, wide * ROWS, tall, THREE.RGBAFormat, THREE.FloatType);
  joints.needsUpdate = true;
  /** What the graphics card has, once it has been sent something. */
  let sent = null;
  let due = true;

  /** How far from its joint the furthest corner that goes with it is, for each of them. */
  const reaches = new Float32Array(count);
  const { position, joint } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const which = joint.getX(i);
    reaches[which] = Math.max(reaches[which], point.fromBufferAttribute(position, i).length());
  }

  /** Whether any corner may have moved by as much as `far` since the joints were last sent. */
  function movedBy(far) {
    for (let which = 0, at = 0; which < count; which++, at += EACH) {
      let [turned, gone] = [0, 0];
      for (let k = 0; k < EACH; k++) {
        const by = places[at + k] - sent[at + k];
        if (k % 4 === 3) gone += by * by;
        else turned += by * by;
      }
      const by = Math.sqrt(gone) + Math.sqrt(turned) * reaches[which];
      if (by > 0 && by >= far) return true;
    }
    return false;
  }

  const mesh = new THREE.Mesh(geometry, jointed(material, joints));
  mesh.customDepthMaterial = jointed(depth, joints);
  mesh.onBeforeRender = mesh.onBeforeShadow = (renderer, _, camera) => {
    if (!due) return;
    turn();
    const dot = camera ? dotAt(mesh, camera, renderer?.domElement.height ?? HIGH) : 0;
    if (sent && !movedBy(dot / mesh.matrixWorld.getMaxScaleOnAxis())) return;
    due = false;
    sent ??= new Float32Array(places.length);
    sent.set(places);
    joints.needsUpdate = true;
  };

  const placeOf = which => matrix.set(...places.subarray(which * EACH, (which + 1) * EACH), 0, 0, 0, 1);
  function asItStands() {
    turn();
    const shape = geometry.clone();
    const { position, normal, joint } = shape.attributes;
    const turning = new THREE.Matrix3();
    let last = null;
    for (let i = 0; i < position.count; i++) {
      if (joint.getX(i) !== last) turning.getNormalMatrix(placeOf((last = joint.getX(i))));
      point.fromBufferAttribute(position, i).applyMatrix4(matrix);
      position.setXYZ(i, point.x, point.y, point.z);
      if (!normal) continue;
      // Which may be kept in short (see build.js).
      point.fromBufferAttribute(normal, i).applyMatrix3(turning).normalize();
      normal.setXYZ(i, point.x, point.y, point.z);
    }
    return shape;
  }
  // `joints` and `textures` are for what looks for meshes that move like this, and for what lets go of a land.
  Object.assign(mesh.userData, { joints, textures: [joints], asItStands });

  return {
    mesh,
    put(which, { elements: m }) {
      for (let row = 0, at = which * EACH; row < ROWS; row++)
        for (let column = 0; column < 4; column++) places[at++] = m[column * 4 + row];
    },
    placeOf,
    flush: () => (due = true),
  };
}
