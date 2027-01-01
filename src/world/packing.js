// Where a corner lies, in two bytes a number rather than four: in steps of a grid, a millimetre or
// two, counted from the middle of the shape. Nothing else has to know. The shape keeps its box and its sphere in metres,
// and its mesh stands where it stood: only while it is being drawn does the mesh's matrix have the grid in it, so that the
// graphics card, which is only ever given the matrix times the corner, comes to the same place.
//
// That does for a shader that puts a corner through the matrix and asks nothing else of it, as three.js's own do. One
// that reads `position` as metres would be wrong, so a material with a shader of its own says that it may be drawn so,
// with `packs` in its userData (see windowlight.js). Whatever reads a shape's corners once it is packed does it by
// gridOf or cornerOf.
import * as THREE from 'three';

/** The widest grid, in metres: nothing is moved by more than half of it, which is a dot of the picture from two metres off. */
const WIDEST = 1 / 512;
/** How far from the middle two bytes reach, in steps. */
const REACH = 32767;
/** How many corners are gone through in one slice (see core/slices.js). */
const AT_A_TIME = 12000;
/** A shape with fewer corners than this is left as it is. */
const FEW = 200;

const plain = THREE.Material.prototype.onBeforeCompile;
/** Whether a shader made of `material` asks nothing of a corner but where the matrix puts it. */
const isPlain = material =>
  !material.isShaderMaterial && (material.onBeforeCompile === plain || material.userData.packs);

/** Whether `mesh` can be drawn with a packed shape. */
export const canPack = mesh =>
  mesh.isMesh &&
  !mesh.isInstancedMesh &&
  !mesh.isSkinnedMesh &&
  !mesh.customDepthMaterial &&
  [mesh.material].flat().every(isPlain);

/** The box round the corners from `from` to `to`, added to `box`, six numbers. */
function stretch(array, box, from, to) {
  for (let i = from * 3; i < to * 3; i += 3) {
    for (let k = 0; k < 3; k++) {
      const value = array[i + k];
      if (value < box[k]) box[k] = value;
      if (value > box[k + 3]) box[k + 3] = value;
    }
  }
}

/** Writes the corners from `from` to `to` in steps of the grid. */
function count(array, steps, { step, x, y, z }, from, to) {
  for (let i = from; i < to; i++) {
    steps[i * 4] = Math.round((array[i * 3] - x) / step);
    steps[i * 4 + 1] = Math.round((array[i * 3 + 1] - y) / step);
    steps[i * 4 + 2] = Math.round((array[i * 3 + 2] - z) / step);
  }
}

/**
 * Packs the corners of `geometry`, in slices (see core/slices.js), unless they move, are few, or lie so far apart that the
 * grid would be too wide. Every mesh it is drawn by is then to be given to drawnPacked.
 */
export function* packing(geometry) {
  const { position } = geometry.attributes;
  if (!(position?.array instanceof Float32Array) || position.isInterleavedBufferAttribute) return;
  if (position.itemSize !== 3 || position.count < FEW || position.usage !== THREE.StaticDrawUsage) return;
  if (Object.keys(geometry.morphAttributes).length) return;
  const { array, count: corners } = position;
  const slices = function* (work) {
    for (let from = 0; from < corners; from += AT_A_TIME) {
      yield 'packing';
      work(from, Math.min(corners, from + AT_A_TIME));
    }
  };
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  yield* slices((from, to) => stretch(array, box, from, to));
  const half = Math.max(box[3] - box[0], box[4] - box[1], box[5] - box[2]) / 2;
  if (!Number.isFinite(half)) return;
  // The grids of all shapes lie in one another, so that two of them that meet go on meeting.
  const step = 2 ** Math.ceil(Math.log2(Math.max(half, 0.5) / (REACH - 1)));
  if (step > WIDEST) return;
  const [x, y, z] = [0, 1, 2].map(k => Math.round((box[k] + box[k + 3]) / 2 / step) * step);
  const grid = { step, x, y, z };
  const steps = new Int16Array(corners * 4);
  yield* slices((from, to) => count(array, steps, grid, from, to));
  yield 'packing';
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  geometry.setAttribute('position', new THREE.BufferAttribute(steps, 4));
  geometry.userData.grid = grid;
}

const METRES = { step: 1, x: 0, y: 0, z: 0 };
/** The grid the corners of `geometry` are counted on: a step, and where it is counted from. One metre from the origin for a shape that isn't packed. */
export const gridOf = geometry => geometry.userData.grid ?? METRES;

/** Where the corner `i` of `geometry` is in the shape's own frame, packed or not, put into the Vector3 `target`. */
export function cornerOf(geometry, i, target) {
  const { step, x, y, z } = gridOf(geometry);
  target.fromBufferAttribute(geometry.attributes.position, i);
  return target.set(target.x * step + x, target.y * step + y, target.z * step + z);
}

/** Has the matrix `of` take corners counted on `grid` to where it took them in metres. */
function onGrid(of, { step, x, y, z }) {
  const e = of.elements;
  for (let k = 0; k < 4; k++) e[12 + k] += e[k] * x + e[4 + k] * y + e[8 + k] * z;
  for (let k = 0; k < 12; k++) e[k] *= step;
}

/** The matrices of the mesh that is being drawn, as they are the rest of the time. */
const [own, seen] = [new THREE.Matrix4(), new THREE.Matrix4()];
function before(mesh, { userData: { grid } }, forShadow) {
  if (!grid) return;
  own.copy(mesh.matrixWorld);
  onGrid(mesh.matrixWorld, grid);
  // For a shadow the renderer has worked this one out already, once for all the parts of a shape.
  if (!forShadow) return;
  seen.copy(mesh.modelViewMatrix);
  onGrid(mesh.modelViewMatrix, grid);
}
function after(mesh, { userData: { grid } }, forShadow) {
  if (!grid) return;
  mesh.matrixWorld.copy(own);
  if (forShadow) mesh.modelViewMatrix.copy(seen);
}

/** The meshes that are ready for it. */
const ready = new WeakSet();
/** Whether `mesh` is drawn rightly with a packed shape. */
export const isReady = mesh => ready.has(mesh);

/** Has `mesh` drawn rightly with a packed shape, and with any other as before. Once it has all its own ways of being drawn. */
export function drawnPacked(mesh) {
  if (ready.has(mesh)) return;
  ready.add(mesh);
  const { onBeforeRender, onAfterRender, onBeforeShadow, onAfterShadow } = mesh;
  mesh.onBeforeRender = function (renderer, scene, camera, geometry, ...rest) {
    onBeforeRender.call(this, renderer, scene, camera, geometry, ...rest);
    before(this, geometry, false);
  };
  mesh.onAfterRender = function (renderer, scene, camera, geometry, ...rest) {
    after(this, geometry, false);
    onAfterRender.call(this, renderer, scene, camera, geometry, ...rest);
  };
  mesh.onBeforeShadow = function (renderer, object, camera, light, geometry, ...rest) {
    onBeforeShadow.call(this, renderer, object, camera, light, geometry, ...rest);
    before(this, geometry, true);
  };
  mesh.onAfterShadow = function (renderer, object, camera, light, geometry, ...rest) {
    after(this, geometry, true);
    onAfterShadow.call(this, renderer, object, camera, light, geometry, ...rest);
  };
}
