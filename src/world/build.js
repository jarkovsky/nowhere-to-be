// Helpers for assembling low-poly props. Static props are merged into a single
// vertex-coloured mesh, which keeps the draw-call count low.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { runToEnd } from '../core/slices.js';
import { pulled } from './dots.js';
import { drawnFarOff, isFarOff } from './farshapes.js';
import { PUFF_APART, PUFF_SWELL, THICK, farPuffGeometry, layPuff, puffGeometry, smokeMaterial } from './flames.js';
import { windowGlow } from './glow.js';
import { indexing } from './indexing.js';
import { canPack, drawnPacked, packing } from './packing.js';
import { shortColours, shortGlow } from './shades.js';
import { smoothWindowMaterial, windowMaterial } from './windowlight.js';

const materials = new Map();

/** Shared flat-shaded material. Lambert is much cheaper than PBR and suits the style. */
export function flatMaterial(color = '#ffffff', options = {}) {
  const key = `${color}|${JSON.stringify(options)}`;
  if (!materials.has(key)) {
    const material = new THREE.MeshLambertMaterial({ color, flatShading: true, ...options });
    if (options.polygonOffset) pulled(material);
    materials.set(key, material);
  }
  return materials.get(key);
}

export const vertexColorMaterial = flatMaterial('#ffffff', { vertexColors: true });

/**
 * The same, lit by the normals a shape carries rather than flat across each triangle: for the
 * models made in Blender (see models.js), whose panels are round where they are meant to be and
 * crisp along their creases. A mesh that holds parts of a model beside parts built in code is
 * drawn with it as well, and its code-built parts look as they always did (see PartsBuilder).
 */
export const smoothColorMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'models' });

// The renderer builds a different shader for plain meshes, instanced meshes and instanced
// meshes with colours of their own. When meshes of different kinds share a material, it has
// to look the shader up again every time it switches between them, which costs more than
// the drawing itself. So each kind gets its own copy of a shared material, and its own
// material for drawing the sun's shadows.
const depthMaterials = {
  instanced: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
  tinted: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
};
const sharedDepth = new Set(Object.values(depthMaterials));
const meshKind = mesh => (!mesh.isInstancedMesh ? 'plain' : mesh.instanceColor ? 'tinted' : 'instanced');

/**
 * For each material (see above): the kinds of mesh it is drawn as, its instanced meshes that haven't been given a
 * copy of it, as there was no need so far, and its copy for each kind. It is forgotten with the material.
 */
const sharing = new WeakMap();
/** The material each copy was made from. */
const originals = new WeakMap();

/**
 * Gives the instanced meshes under `root` materials of their own kind (see above). Call it
 * once everything is built, and again for whatever is built later: a material that a later
 * part of the world shares with meshes of another kind gets its copies then. Copies don't
 * follow changes made to the original later, so a material that changes while the game runs
 * mustn't be shared by meshes of different kinds.
 */
export function separateMeshKinds(root) {
  const touched = new Set();
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const material = originals.get(mesh.material) ?? mesh.material;
    if (!sharing.has(material)) sharing.set(material, { kinds: new Set(), instanced: new Set(), copies: {} });
    const entry = sharing.get(material);
    entry.kinds.add(meshKind(mesh));
    touched.add(material);
    if (!mesh.isInstancedMesh) return;
    // One that moves its points in a way of its own brings the material that draws its shadow, and keeps it.
    if (!mesh.customDepthMaterial || sharedDepth.has(mesh.customDepthMaterial)) {
      mesh.customDepthMaterial = depthMaterials[meshKind(mesh)];
    }
    entry.instanced.add(mesh);
  });
  for (const material of touched) {
    const { kinds, instanced, copies } = sharing.get(material);
    if (kinds.size < 2 || !instanced.size) continue;
    for (const mesh of instanced) {
      const kind = meshKind(mesh);
      if (!copies[kind]) {
        const copy = material.clone();
        // Not copied by clone(), and the defines tell the copies' shaders apart.
        copy.onBeforeCompile = material.onBeforeCompile;
        if (material.defines) copy.defines = { ...material.defines };
        copies[kind] = copy;
        originals.set(copy, material);
      }
      mesh.material = copies[kind];
    }
    // They have theirs now, for good.
    instanced.clear();
  }
}

/** Forgets the instanced meshes under `root` that separateMeshKinds may still have to give a copy to: they are let go of. */
export function forgetMeshKinds(root) {
  root.traverse(mesh => {
    if (mesh.isInstancedMesh) sharing.get(originals.get(mesh.material) ?? mesh.material)?.instanced.delete(mesh);
  });
}

/** How many corners are looked at in one slice (see boundingSlices). */
const CORNERS = 12000;

/**
 * Works out the box and the sphere that `geometry` lies in, just as its computeBoundingBox and
 * computeBoundingSphere do, but a slice at a time (see core/slices.js): a street is a hundred thousand corners.
 */
export function* boundingSlices(geometry) {
  const { array, count } = geometry.attributes.position;
  const [min, max] = [
    new THREE.Vector3(Infinity, Infinity, Infinity),
    new THREE.Vector3(-Infinity, -Infinity, -Infinity),
  ];
  for (let i = 0; i < count; i++) {
    if (i % CORNERS === CORNERS - 1) yield 'bounds';
    const [x, y, z] = [array[i * 3], array[i * 3 + 1], array[i * 3 + 2]];
    if (x < min.x) min.x = x;
    if (y < min.y) min.y = y;
    if (z < min.z) min.z = z;
    if (x > max.x) max.x = x;
    if (y > max.y) max.y = y;
    if (z > max.z) max.z = z;
  }
  yield 'bounds';
  const box = new THREE.Box3(min, max);
  const center = box.getCenter(new THREE.Vector3());
  let most = 0;
  for (let i = 0; i < count; i++) {
    if (i % CORNERS === CORNERS - 1) yield 'bounds';
    const [dx, dy, dz] = [center.x - array[i * 3], center.y - array[i * 3 + 1], center.z - array[i * 3 + 2]];
    const away = dx * dx + dy * dy + dz * dz;
    if (away > most) most = away;
  }
  geometry.boundingBox = box;
  geometry.boundingSphere = new THREE.Sphere(center, Math.sqrt(most));
}

/**
 * Moves `geometry`, whose box and sphere are worked out already, by (x, y, z), a slice at a time (see
 * core/slices.js). Its translate would turn every normal as well, by nothing, and work out both of those anew.
 */
export function* movingSlices(geometry, x, y, z) {
  const { array, count } = geometry.attributes.position;
  for (let i = 0; i < count; i++) {
    if (i % CORNERS === CORNERS - 1) yield 'moving';
    array[i * 3] += x;
    array[i * 3 + 1] += y;
    array[i * 3 + 2] += z;
  }
  const by = new THREE.Vector3(x, y, z);
  geometry.boundingBox?.translate(by);
  geometry.boundingSphere?.translate(by);
}

/** Lets go of an attribute's numbers once they are on the graphics card. Out here, it holds on to nothing else. */
function letGo() {
  this.array = null;
}

/** The short form of each attribute that has one, so that shapes that share an attribute go on sharing it. */
const shortened = new WeakMap();

/** What writes three numbers, `most` standing for 1, for each corner from `from` to `to` in `array` into `short`, four to a corner; false for one that is out of bounds. */
const upTo = (most, least) => (array, short, from, to) => {
  for (let i = from; i < to; i++) {
    for (let k = 0; k < 3; k++) {
      const value = array[i * 3 + k];
      if (!(value >= least && value <= 1.001)) return false;
      short[i * 4 + k] = Math.round(Math.min(value, 1) * most);
    }
  }
  return true;
};
const shortNormals = upTo(127, -1.001);

/**
 * Three numbers a corner, from -1 to 1, kept in short: in `Kind`, as `write` writes them, a byte each. The graphics
 * chip wants each corner to start on a multiple of four bytes, so each has a number to spare, which the shader never
 * sees. Given back as it is if there is a number that doesn't fit. In slices.
 */
function* inShort(attribute, Kind, write) {
  if (!attribute?.isBufferAttribute || attribute.itemSize !== 3 || !(attribute.array instanceof Float32Array)) {
    return attribute;
  }
  if (shortened.has(attribute)) return shortened.get(attribute);
  const { array, count } = attribute;
  const short = new Kind(count * 4);
  for (let i = 0; i < count; i += CORNERS) {
    if (i) yield 'short';
    if (!write(array, short, i, Math.min(count, i + CORNERS))) return attribute;
  }
  // A colour is not a share of the most there is, but what shades.js makes of it.
  const share = write !== shortColours;
  const made = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(short, 4), 3, 0, share);
  shortened.set(attribute, made);
  return made;
}

/** The light of a shape's panes, `glow`, in the byte its colours, `color`, have to spare; or as it is if it can't be. In slices. */
function* inSpare(glow, color) {
  const { data } = color;
  if (!(glow.array instanceof Float32Array) || glow.itemSize !== 1 || glow.count !== color.count) return glow;
  for (let i = 0; i < glow.count; i += CORNERS) {
    yield 'short';
    if (!shortGlow(glow.array, data.array, i, Math.min(glow.count, i + CORNERS))) return glow;
  }
  return new THREE.InterleavedBufferAttribute(data, 4, 0, false);
}

/** Four numbers a corner, such as a colour and how much of it there is, in two bytes each that say how large it is as well: some are below nothing. In slices. */
function* inHalves(attribute) {
  const { array, itemSize } = attribute;
  if (!(array instanceof Float32Array) || itemSize !== 4) return attribute;
  const halves = new Uint16Array(array.length);
  for (let i = 0; i < array.length; i++) {
    if (i % CORNERS === CORNERS - 1) yield 'short';
    halves[i] = THREE.DataUtils.toHalfFloat(array[i]);
  }
  return new THREE.Float16BufferAttribute(halves, 4);
}

/**
 * The colours and the normals under `root` are kept in short (see inShort), corners that are the same are kept
 * once (see indexing.js), and the shades only until they are on the graphics card, which has a copy of its own: they
 * are half of what the world's shapes take up, and nothing looks at them again. For what is built once and stays as
 * it is, before it is first drawn: not for what has points that move, which is told by its usage, or where they
 * seldom do by `moves` in its userData, and left alone, nor for shapes that others are made from. A model's shapes are
 * shared by everything that draws them and copied from by whatever builds with them later (see models.js): they say
 * so, and keep their numbers.
 * Where its corners lie is kept in short as well (see packing.js), but not with `pack` false, for a shape that is
 * given to other meshes later.
 * In slices, one or more for each shape, for what is built while the car is driving.
 */
export function* lettingGoOfShades(root, { pack = true } = {}) {
  const meshes = [];
  // The shapes drawn with a shader that asks for more than the colours and the place of a corner, or has its own way with them.
  const [unpackable, unshaded] = [new Set(), new Set()];
  root.traverse(object => {
    if (!object.isMesh) return;
    if (!object.isInstancedMesh) meshes.push(object);
    if (!canPack(object)) unpackable.add(object.geometry);
    if ([object.material].flat().some(material => material.isShaderMaterial)) unshaded.add(object.geometry);
  });
  for (const mesh of meshes) {
    const { geometry } = mesh;
    if (geometry.userData.shared || geometry.userData.moves) continue;
    const { normal, color, ...rest } = geometry.attributes;
    const still = attribute => !attribute || (attribute.data ?? attribute).usage === THREE.StaticDrawUsage;
    if (![normal, color, ...Object.values(rest)].every(still)) continue;
    // The shade of each corner is only of use beside the colours.
    delete geometry.userData.shade;
    if (normal) geometry.setAttribute('normal', yield* inShort(normal, Int8Array, shortNormals));
    if (color && !unshaded.has(geometry)) {
      const alone = !shortened.has(color);
      const short = yield* color.itemSize === 4 ? inHalves(color) : inShort(color, Uint8Array, shortColours);
      const { glow } = rest;
      if (glow && alone && short.data && !unpackable.has(geometry)) {
        geometry.setAttribute('glow', yield* inSpare(glow, short));
      }
      geometry.setAttribute('color', short);
    }
    yield* indexing(geometry);
    if (pack && !unpackable.has(geometry)) yield* packing(geometry);
    if (geometry.userData.grid) drawnPacked(mesh);
    for (const attribute of [geometry.attributes.normal, geometry.attributes.color, geometry.attributes.glow]) {
      if (attribute) (attribute.data ?? attribute).onUpload(letGo);
    }
    yield;
  }
}

/** The same, all at once. */
export const letGoOfShades = (root, options) => runToEnd(lettingGoOfShades(root, options));

/**
 * Merges the meshes among `group`'s children that are drawn with `material` into one mesh for
 * each square `size` metres across, each triangle going to the square its middle lies in. A view
 * over much of the world then draws a few meshes rather than every one, and squares out of view
 * are still skipped. Only indexed meshes left where they were built, with the same attributes
 * as the first, are merged.
 */
export function mergeByArea(group, material, size) {
  const meshes = group.children.filter(o => {
    if (!o.isMesh || o.isInstancedMesh || o.material !== material || !o.geometry.index) return false;
    o.updateMatrix();
    return o.matrix.equals(IDENTITY);
  });
  const names = Object.keys(meshes[0]?.geometry.attributes ?? {})
    .sort()
    .join();
  const merging = meshes.filter(mesh => Object.keys(mesh.geometry.attributes).sort().join() === names);
  if (merging.length < 2) return;
  // Each square's corners, as which mesh each is from and which of its points it is, and its triangles.
  const cells = new Map();
  const cellAt = (x, z) => {
    const key = `${Math.floor(x / size)},${Math.floor(z / size)}`;
    if (!cells.has(key)) cells.set(key, { from: [], points: [], indices: [], placed: new Map() });
    return cells.get(key);
  };
  merging.forEach((mesh, m) => {
    const { index, attributes } = mesh.geometry;
    const at = attributes.position.array;
    const corners = index.array;
    let cell = null;
    let [cx, cz] = [NaN, NaN];
    const used = new Set();
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [corners[t], corners[t + 1], corners[t + 2]];
      const x = (at[a * 3] + at[b * 3] + at[c * 3]) / 3;
      const z = (at[a * 3 + 2] + at[b * 3 + 2] + at[c * 3 + 2]) / 3;
      // Most triangles lie in the same square as the one before.
      if (Math.floor(x / size) !== cx || Math.floor(z / size) !== cz) {
        [cx, cz] = [Math.floor(x / size), Math.floor(z / size)];
        cell = cellAt(x, z);
        used.add(cell);
      }
      // Each corner is copied into a cell once, however many of its triangles go there.
      for (let k = t; k < t + 3; k++) {
        const i = corners[k];
        let place = cell.placed.get(i);
        if (place === undefined) {
          place = cell.points.length;
          cell.placed.set(i, place);
          cell.from.push(m);
          cell.points.push(i);
        }
        cell.indices.push(place);
      }
    }
    for (const { placed } of used) placed.clear();
  });
  const { castShadow, receiveShadow, renderOrder } = merging[0];
  for (const { from, points, indices } of cells.values()) {
    const geometry = new THREE.BufferGeometry();
    for (const [name, { array, itemSize, normalized }] of Object.entries(merging[0].geometry.attributes)) {
      const values = new array.constructor(points.length * itemSize);
      const sources = merging.map(mesh => mesh.geometry.attributes[name].array);
      for (let i = 0; i < points.length; i++) {
        const source = sources[from[i]];
        for (let k = 0; k < itemSize; k++) values[i * itemSize + k] = source[points[i] * itemSize + k];
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(values, itemSize, normalized));
    }
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    Object.assign(mesh, { castShadow, receiveShadow, renderOrder });
    group.add(mesh);
  }
  for (const mesh of merging) {
    group.remove(mesh);
    mesh.geometry.dispose();
  }
}

const IDENTITY = new THREE.Matrix4();

/**
 * Marks everything under `root` as fixed in place, so the renderer doesn't work out again
 * where it is every frame. Only for things that never move: moving one afterwards has no effect,
 * and nor has adding anything to `root` that isn't where it was built.
 */
export function freeze(root) {
  root.traverse(object => {
    object.updateMatrix();
    object.matrixAutoUpdate = false;
  });
  // The renderer would still walk through all of it every frame to see whether anything had
  // moved. Each part is told where it is once, here, and after that the walk stops at `root`.
  root.updateMatrixWorld(true);
  root.updateMatrixWorld = () => {};
}

const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const euler = new THREE.Euler();
const position = new THREE.Vector3();
const scale = new THREE.Vector3();
const tint = new THREE.Color();

const normalMatrix = new THREE.Matrix3();

/** How much of its blue a colour keeps where it is shaded (see PartsBuilder.add): shade is a little blue, never grey. */
export const SHADE_BLUE = 0.3;

/**
 * A copy of `geometry` moved by `matrix`, every triangle with corners of its own, and with only their
 * positions and normals. The world is made of tens of thousands of these before it can be played.
 */
function triangles(geometry, matrix) {
  const { index, attributes } = geometry;
  const count = index ? index.count : attributes.position.count;
  const part = new THREE.BufferGeometry();
  const m = matrix.elements;
  const n = normalMatrix.getNormalMatrix(matrix).elements;
  for (const name of Object.keys(attributes)) {
    if (name !== 'position' && name !== 'normal') continue;
    const from = attributes[name].array;
    const to = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const at = (index ? index.array[i] : i) * 3;
      const [x, y, z] = [from[at], from[at + 1], from[at + 2]];
      if (name === 'position') {
        to[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
        to[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
        to[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      } else {
        const nx = n[0] * x + n[3] * y + n[6] * z;
        const ny = n[1] * x + n[4] * y + n[7] * z;
        const nz = n[2] * x + n[5] * y + n[8] * z;
        const shorten = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        to[i * 3] = nx * shorten;
        to[i * 3 + 1] = ny * shorten;
        to[i * 3 + 2] = nz * shorten;
      }
    }
    part.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  return part;
}

/**
 * Gives every corner of `part` the normal of its own triangle's face, so that a material that
 * lights by normals lights it flat, exactly as a flat-shaded one does whatever normals it has.
 */
function facet(part) {
  const at = part.attributes.position.array;
  const normals = part.attributes.normal?.array ?? new Float32Array(at.length);
  for (let i = 0; i < at.length; i += 9) {
    const [ux, uy, uz] = [at[i + 3] - at[i], at[i + 4] - at[i + 1], at[i + 5] - at[i + 2]];
    const [vx, vy, vz] = [at[i + 6] - at[i], at[i + 7] - at[i + 1], at[i + 8] - at[i + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(nx, ny, nz);
    // A triangle with no area has no face: it keeps what it had.
    if (length < 1e-12) continue;
    for (let k = i; k < i + 9; k += 3) {
      normals[k] = nx / length;
      normals[k + 1] = ny / length;
      normals[k + 2] = nz / length;
    }
  }
  if (!part.attributes.normal) part.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
}

/** Turns every triangle of `part` to face the other way, as a shape that has been mirrored needs. */
function turnOver(part) {
  for (const { array, itemSize } of Object.values(part.attributes)) {
    for (let i = 0; i < array.length; i += itemSize * 3) {
      for (let k = 0; k < itemSize; k++) {
        const [second, third] = [i + itemSize + k, i + itemSize * 2 + k];
        [array[second], array[third]] = [array[third], array[second]];
      }
    }
  }
  const { shade } = part.userData;
  if (shade) part.userData.shade = shade.map((_, i) => shade[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]);
}

const corner = new THREE.Vector3();

/** The planes of the faces of a closed, convex geometry, or null for one that is neither. */
function facesOf(geometry) {
  const { position } = geometry.attributes;
  const faces = [];
  // The faces of a closed shape, each as large as it is, turn every way alike.
  const sum = new THREE.Vector3();
  let area = 0;
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(position, i + k));
    const across = b.clone().sub(a).cross(c.clone().sub(a));
    if (across.length() < 1e-9) continue;
    area += across.length();
    sum.add(across);
    faces.push(new THREE.Plane().setFromNormalAndCoplanarPoint(across.normalize(), a));
  }
  if (sum.length() > area * 1e-3) return null;
  for (let i = 0; i < position.count; i++) {
    corner.fromBufferAttribute(position, i);
    if (faces.some(face => face.distanceToPoint(corner) > 1e-4)) return null;
  }
  return faces;
}

/** As mergeGeometries does, a slice at a time, for parts that are plain triangles with the same attributes; any others it is left to. */
function* mergingParts(parts) {
  const names = Object.keys(parts[0]?.attributes ?? {});
  const plain = parts.every(
    ({ index, attributes, morphAttributes }) =>
      !index &&
      Object.keys(attributes).length === names.length &&
      Object.keys(morphAttributes).length === 0 &&
      names.every(name => {
        const [own, first] = [attributes[name], parts[0].attributes[name]];
        return (
          own?.isBufferAttribute &&
          own.array.constructor === first.array.constructor &&
          own.itemSize === first.itemSize &&
          own.normalized === first.normalized &&
          own.gpuType === first.gpuType
        );
      }),
  );
  if (!plain || !names.length) return mergeGeometries(parts);
  const merged = new THREE.BufferGeometry();
  for (const name of names) {
    const { array: first, itemSize, normalized, gpuType } = parts[0].attributes[name];
    const array = new first.constructor(parts.reduce((sum, part) => sum + part.attributes[name].array.length, 0));
    let from = 0;
    let rested = 0;
    for (const part of parts) {
      const own = part.attributes[name].array;
      array.set(own, from);
      from += own.length;
      // Many small parts take as long as a few big ones.
      if ((rested += own.length + 300) < 300000) continue;
      rested = 0;
      yield 'merging';
      yield 'merging';
    }
    merged.setAttribute(name, Object.assign(new THREE.BufferAttribute(array, itemSize, normalized), { gpuType }));
    yield 'merging';
  }
  return merged;
}

/** Collects coloured geometry pieces and merges them into one mesh. */
export class PartsBuilder {
  /** With `bevel`, its boxes have their edges and corners cut off that far, or a third of their thinnest side. */
  constructor({ bevel = 0 } = {}) {
    this.parts = [];
    this.bevel = bevel;
    /**
     * Whether any of the parts is a model's, which is lit by its own normals. Every other part
     * then carries its faces' normals, so the whole can be one mesh on smoothColorMaterial.
     */
    this.smooth = false;
    /** The far shapes of the things that have one, in a builder of their own, and what is known about each thing (see addNearAndFar). */
    this.afar = null;
    this.things = [];
  }

  /**
   * Adds a copy of `geometry`, transformed and painted with a single colour, or
   * with `color(x, y, z)` called for the middle of each triangle (for patterns).
   * Transform: { x, y, z, rx, ry, rz, sx, sy, sz } (all optional), or a Matrix4.
   *
   * A geometry may carry a `shade` for each corner (1 in the open, less in a crease or under an
   * eave), which darkens the colour there, and a `glow` (see windowlight.js) for the panes that
   * are lit at night. With `null` for a colour, its own colours are used, a corner at a time.
   *
   * A part of a model made in Blender (the `geometry` of one of its nodes, see models.js) keeps
   * its own normals and colours: `color` then tints them, as paint does a white panel, and can
   * be left out. It may be given a `glow` too (see landmarks/homes.js).
   */
  add(geometry, color, transform = {}) {
    let placed = transform;
    if (!transform.isMatrix4) {
      const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = transform;
      rotation.setFromEuler(euler.set(rx, ry, rz, 'YXZ'));
      placed = matrix.compose(position.set(x, y, z), rotation, scale.set(sx, sy, sz));
    }
    const part = triangles(geometry, placed);
    if (geometry.userData.shade) {
      const colors = Float32Array.from(geometry.attributes.color.array);
      if (color !== undefined && color !== null) {
        tint.set(color);
        for (let i = 0; i < colors.length; i += 3) {
          colors[i] *= tint.r;
          colors[i + 1] *= tint.g;
          colors[i + 2] *= tint.b;
        }
      }
      part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      // The shade baked into each corner's colour, for whatever repaints the part (see baseColorAt).
      part.userData.shade = geometry.userData.shade;
      const { glow } = geometry.attributes;
      if (glow) part.setAttribute('glow', new THREE.BufferAttribute(Float32Array.from(glow.array), 1));
      if (placed.determinant() < 0) turnOver(part);
      if (!this.smooth) this.parts.forEach(facet);
      this.smooth = true;
      this.parts.push(part);
      return this;
    }
    const corners = part.attributes.position;
    const count = corners.count;
    const colors = new Float32Array(count * 3);
    const patterned = typeof color === 'function';
    const { shade, glow } = geometry.attributes;
    const own = color === null ? geometry.attributes.color : null;
    if (!patterned && !own) tint.set(color);
    const at = corners.array;
    const mid = k => (at[k] + at[k + 3] + at[k + 6]) / 3;
    const order = geometry.index?.array;
    for (let i = 0; i < count * 3; i += 9) {
      if (patterned) tint.set(color(mid(i), mid(i + 1), mid(i + 2)));
      for (let k = i; k < i + 9; k += 3) {
        const from = order ? order[k / 3] : k / 3;
        if (own) tint.fromBufferAttribute(own, from);
        const open = shade ? shade.array[from] : 1;
        colors[k] = tint.r * open;
        colors[k + 1] = tint.g * open;
        colors[k + 2] = tint.b * (open + (1 - open) * SHADE_BLUE);
      }
    }
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (glow) {
      const lit = new Float32Array(count);
      for (let i = 0; i < count; i++) lit[i] = glow.array[order ? order[i] : i];
      part.setAttribute('glow', new THREE.BufferAttribute(lit, 1));
    }
    if (this.smooth) facet(part);
    this.parts.push(part);
    return this;
  }

  /**
   * Adds a thing that has a plainer shape for far off as well as its own. `near` and `far` are lists of what `add`
   * takes, each [geometry, color, transform], and `about` is where its middle is in the builder's frame, with how far
   * its far shape is from it at the most, and how far its outline is, in metres: { x, y, z, apart, outline }. The
   * mesh made of the parts draws the far shape in place of the near one once the thing is far enough off for that
   * (see farshapes.js). Whatever else is asked of the builder, its `geometry` or its `parts`, has the near shapes
   * alone, as if they had been added one by one.
   */
  addNearAndFar(near, far, about) {
    this.afar ??= new PartsBuilder();
    for (const [builder, shapes] of [
      [this, near],
      [this.afar, far],
    ]) {
      const first = builder.parts.length;
      for (const [geometry, color, transform] of shapes) builder.add(geometry, color, transform);
      for (let k = first; k < builder.parts.length; k++) builder.parts[k].userData.thing = about;
    }
    this.things.push(about);
    return this;
  }

  /**
   * Adds everything in `other`, a builder, where the Matrix4 `matrix` has it. The things in it that have a far
   * shape bring that along.
   */
  addBuilder(other, matrix) {
    const placing = part => [part, null, matrix];
    const times = matrix.getMaxScaleOnAxis();
    for (const part of other.parts) if (!part.userData.thing) this.add(...placing(part));
    for (const thing of other.things) {
      const of = builder => builder.parts.filter(part => part.userData.thing === thing).map(placing);
      const { x, y, z } = corner.set(thing.x, thing.y, thing.z).applyMatrix4(matrix);
      const [apart, outline] = [thing.apart * times, thing.outline * times];
      this.addNearAndFar(of(other), of(other.afar), { ...thing, x, y, z, apart, outline });
    }
    return this;
  }

  box(width, height, depth, color, transform) {
    const cut = Math.min(this.bevel, Math.min(width, height, depth) / 3);
    const geometry = cut > 0.004 ? bevelledBox(width, height, depth, cut) : new THREE.BoxGeometry(width, height, depth);
    return this.add(geometry, color, transform);
  }

  /** A box stretched between two points, e.g. a beam or a rail. */
  beam(from, to, thickness, color, height = thickness) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dy, dz);
    const yaw = Math.atan2(dx, dz);
    const pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    return this.box(thickness, height, length, color, {
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
      z: (from.z + to.z) / 2,
      ry: yaw,
      rx: pitch,
    });
  }

  get isEmpty() {
    return this.parts.length === 0;
  }

  /**
   * Leaves out the triangles that lie wholly inside another of the parts, which are never seen: a
   * crown of clumps grown into each other loses a good part of its faces. Only the closed, convex
   * parts hide anything.
   */
  dropBuried() {
    const planes = this.parts.map(facesOf);
    this.parts = this.parts.map((part, own) => {
      const { position, ...rest } = part.attributes;
      const kept = [];
      for (let i = 0; i < position.count; i += 3) {
        const buried = planes.some(
          (faces, other) =>
            other !== own &&
            faces &&
            [0, 1, 2].every(k => {
              corner.fromBufferAttribute(position, i + k);
              return faces.every(face => face.distanceToPoint(corner) < -1e-4);
            }),
        );
        if (!buried) kept.push(i, i + 1, i + 2);
      }
      const left = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries({ position, ...rest })) {
        const { array, itemSize } = attribute;
        const values = kept.flatMap(i => Array.from(array.subarray(i * itemSize, (i + 1) * itemSize)));
        left.setAttribute(name, new THREE.Float32BufferAttribute(values, itemSize));
      }
      const { shade, thing } = part.userData;
      if (shade) left.userData.shade = Float32Array.from(kept, i => shade[i]);
      if (thing) left.userData.thing = thing;
      return left;
    });
    return this;
  }

  geometry() {
    return runToEnd(this.geometrySlices());
  }

  /**
   * The same, a slice at a time (see core/slices.js), for a whole street or a town. `withFar` is for the builder's
   * own mesh: the near shapes of the things that have a far one then come first and their far shapes last, thing
   * by thing in the same order, the one whose far shape has the closest outline first. The shape is set to draw
   * all but the far ones, and says how many corners each thing has in either lot (see farshapes.js).
   */
  *geometrySlices(withFar = false) {
    const things =
      withFar && this.afar ? [...this.things].sort((a, b) => a.outline - b.outline || a.apart - b.apart) : [];
    const of = (builder, thing) => builder.parts.filter(part => part.userData.thing === thing);
    const [near, far] = [this, this.afar].map(builder => things.map(thing => of(builder, thing)));
    const parts = things.length
      ? [...near.flat(), ...this.parts.filter(part => !part.userData.thing), ...far.flat()]
      : this.parts;
    // Where some parts have panes that light up, the rest are given none, so that all can be merged.
    if (parts.some(part => part.attributes.glow)) {
      for (const part of parts) {
        if (part.attributes.glow) continue;
        part.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(part.attributes.position.count), 1));
      }
    }
    // Parts put straight in among a model's, not through add, have their faces' normals too.
    if (this.smooth) for (const part of parts) if (!part.attributes.normal) facet(part);
    yield 'parts';
    const merged = yield* mergingParts(parts);
    yield 'parts';
    yield* boundingSlices(merged);
    if (this.smooth) {
      yield 'parts';
      // The shade baked into each corner's colour, 1 for the parts built in code: for whatever
      // repaints the whole by its colours (see baseColorAt), and for the checks of its faces.
      const shade = new Float32Array(merged.attributes.position.count).fill(1);
      let from = 0;
      for (const part of parts) {
        if (part.userData.shade) shade.set(part.userData.shade, from);
        from += part.attributes.position.count;
      }
      merged.userData.shade = shade;
    }
    if (things.length) {
      const corners = list => list.reduce((sum, part) => sum + part.attributes.position.count, 0);
      merged.userData.near = merged.attributes.position.count - corners(far.flat());
      merged.userData.far = things.map((thing, k) => ({ ...thing, near: corners(near[k]), far: corners(far[k]) }));
      merged.setDrawRange(0, merged.userData.near);
    }
    return merged;
  }

  /**
   * One mesh of all the parts, on the flat material, or on the smooth one once a model's part is
   * among them (either way the one that lights the panes, if there are any). A material of the caller's own
   * must then be one that lights by normals (`flatShading: !parts.smooth`): a flat-shaded one
   * would draw the model in facets.
   */
  mesh(options) {
    return runToEnd(this.meshSlices(options));
  }

  /** The same, a slice at a time (see core/slices.js). */
  *meshSlices({ material, castShadow = true, receiveShadow = true } = {}) {
    const geometry = yield* this.geometrySlices(true);
    const [flat, smooth] = geometry.attributes.glow
      ? [windowMaterial, smoothWindowMaterial]
      : [vertexColorMaterial, smoothColorMaterial];
    const chosen = material ?? (this.smooth ? smooth : flat);
    if (this.smooth && chosen.flatShading) {
      throw new Error("A mesh holding a model's part needs a material that is not flat-shaded");
    }
    const mesh = new THREE.Mesh(geometry, chosen);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    if (chosen === windowMaterial || chosen === smoothWindowMaterial) mesh.add(windowGlow(geometry));
    if (geometry.userData.far) drawnFarOff(mesh);
    return mesh;
  }
}

/**
 * The base colour of corner `i` of one of a builder's parts, or of the geometry it makes of
 * them: the colour it was painted, without the shade that is baked into the colours of a
 * model's part (see models.js). For a part built in code the two are the same. What repaints a
 * vehicle by its colours matches against this.
 */
export function baseColorAt(part, i, target = new THREE.Color()) {
  const dim = part.userData.shade?.[i] ?? 1;
  target.fromArray(part.attributes.color.array, i * 3);
  return dim > 0 ? target.multiplyScalar(1 / dim) : target;
}

/** Paints corner `i` of a builder's part, or of its geometry, in the base colour `color`, under the shade it had. */
export function paintBaseAt(part, i, color) {
  const dim = part.userData.shade?.[i] ?? 1;
  const colors = part.attributes.color.array;
  colors[i * 3] = color.r * dim;
  colors[i * 3 + 1] = color.g * dim;
  colors[i * 3 + 2] = color.b * dim;
}

/**
 * Marks which vertices of `geometry` take the tint of each instance (see foliageMaterial):
 * all of them, except those painted one of the `untinted` colours, such as the trunks.
 */
export function tintable(geometry, untinted = []) {
  const colors = geometry.attributes.color;
  const kept = untinted.map(color => new THREE.Color(color));
  const tinted = new Float32Array(colors.count);
  for (let i = 0; i < colors.count; i++) {
    // By the colour it was painted, whatever shade a model's part has baked in on top.
    const { r, g, b } = baseColorAt(geometry, i, tint);
    const plain = kept.some(c => Math.abs(c.r - r) + Math.abs(c.g - g) + Math.abs(c.b - b) < 1e-4);
    tinted[i] = plain ? 0 : 1;
  }
  geometry.setAttribute('tinted', new THREE.BufferAttribute(tinted, 1));
  return geometry;
}

/** Builds a non-indexed, vertex-coloured mesh from raw triangles. */
export function triangleGeometry(positions, colors) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

const bevelled = new Map();

/**
 * The corners of every bevelled box's triangles, three to a triangle, each as which way it lies along
 * x, y and z (1 or -1) and the axis its own face lies across. They are the same whatever its size.
 */
let bevelledCorners = null;

function layBevelledCorners() {
  const corners = [];
  // Each corner of the box has three points, one on each face that meets there: on the face across
  // `axis`, pulled in along the other two. How far in makes no difference here.
  const point = (signs, axis) => ({ signs, axis, at: signs.map((sign, k) => sign * (k === axis ? 1 : 0.7)) });
  const triangle = (a, b, c) => {
    // Wound to face away from the middle, whichever order the points come in.
    const ab = a.at.map((v, k) => b.at[k] - v);
    const ac = a.at.map((v, k) => c.at[k] - v);
    const normal = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    const out = normal.reduce((sum, n, k) => sum + n * (a.at[k] + b.at[k] + c.at[k]), 0);
    corners.push(a, ...(out >= 0 ? [b, c] : [c, b]));
  };
  const quad = (a, b, c, d) => {
    triangle(a, b, c);
    triangle(a, c, d);
  };
  const round = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];
  const signsOf = (axis, sign, [u, v]) => {
    const signs = [0, 0, 0];
    signs[axis] = sign;
    signs[(axis + 1) % 3] = u;
    signs[(axis + 2) % 3] = v;
    return signs;
  };
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      // The face itself.
      quad(...round.map(uv => point(signsOf(axis, sign, uv), axis)));
      // The strip along each of its edges towards the next axis round, which with every
      // axis and sign covers all twelve edges once.
      const next = (axis + 1) % 3;
      for (const other of [-1, 1]) {
        const ends = [-1, 1].map(w => signsOf(axis, sign, [other, w]));
        quad(point(ends[0], axis), point(ends[1], axis), point(ends[1], next), point(ends[0], next));
      }
    }
  }
  for (const x of [-1, 1])
    for (const y of [-1, 1]) for (const z of [-1, 1]) triangle(...[0, 1, 2].map(axis => point([x, y, z], axis)));
  return corners;
}

/**
 * A box `width` by `height` by `depth` with its edges and corners cut off `cut` in: a flat
 * strip along each edge and a small triangle at each corner, which catch the light the way the
 * pressed edges of a car's panels do. Shared between boxes of the same size.
 */
export function bevelledBox(width, height, depth, cut) {
  const key = `${width},${height},${depth},${cut}`;
  if (bevelled.has(key)) return bevelled.get(key);
  const half = [width / 2, height / 2, depth / 2];
  bevelledCorners ??= layBevelledCorners();
  const positions = new Float32Array(bevelledCorners.length * 3);
  bevelledCorners.forEach(({ signs, axis }, i) => {
    for (let k = 0; k < 3; k++) positions[i * 3 + k] = signs[k] * (k === axis ? half[k] : half[k] - cut);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  bevelled.set(key, geometry);
  return geometry;
}

/** Converts a point in a prop's local frame (rotated by `rotation` about Y) to world coordinates. */
export function localFrame(x, z, rotation) {
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos });
}

/** How far the edges of the blocks animals are built from are bevelled, so they look softer. */
export const ANIMAL_BEVEL = 0.1;

/** A leg or a head of an animal on its own pivot at (x, y, z) on `parent`, built as its own small mesh, for animating. */
export function limb(parent, x, y, z, build) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.add(build(new PartsBuilder({ bevel: ANIMAL_BEVEL })).mesh({ receiveShadow: false }));
  parent.add(pivot);
  return pivot;
}

/**
 * A copy of `geometry` with every triangle also facing the other way, so a thin open surface
 * (a band of slats, a railing) can be seen from behind as well as in front.
 */
export function bothSides(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const corners = flat.attributes.position.array;
  const points = [];
  for (let i = 0; i < corners.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map(k => [corners[i + k], corners[i + k + 1], corners[i + k + 2]]);
    points.push(a, b, c, a, c, b);
  }
  return prism(points);
}

/** A side view, given as [z, y] corners in order round it, made solid `width` across (along X). */
export function profile(points, width) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false })
    .translate(0, 0, -width / 2)
    .rotateY(Math.PI / 2);
}

/** Geometry from a flat list of triangle corners. */
export function prism(points) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A gable roof over a `width` x `depth` box whose walls reach `eave`: two slopes rising to
 * `ridge`, as a closed slab `thickness` thick. Its underside meets the tops of the walls, so
 * there is no gap between them, and the slopes carry on down past the walls by `overhang`.
 */
export function gableRoof(width, depth, eave, ridge, overhang = 0.35, thickness = 0.15) {
  const half = width / 2;
  const w = half + overhang;
  const d = depth / 2 + overhang;
  const tip = eave - ((ridge - eave) / half) * overhang;
  const triangles = [];
  /** A four-sided face, wound so that it faces `outward`. */
  const face = (corners, outward) => {
    const [a, b, c] = corners.map(p => new THREE.Vector3(...p));
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    const ordered = normal.dot(new THREE.Vector3(...outward)) >= 0 ? corners : [...corners].reverse();
    triangles.push(ordered[0], ordered[1], ordered[2], ordered[0], ordered[2], ordered[3]);
  };
  for (const side of [-1, 1]) {
    const x = side * w;
    // The top of the slope, its underside and the board along the eave.
    face(
      [
        [x, tip + thickness, d],
        [x, tip + thickness, -d],
        [0, ridge + thickness, -d],
        [0, ridge + thickness, d],
      ],
      [side, 1, 0],
    );
    face(
      [
        [x, tip, d],
        [x, tip, -d],
        [0, ridge, -d],
        [0, ridge, d],
      ],
      [-side, -1, 0],
    );
    face(
      [
        [x, tip, d],
        [x, tip, -d],
        [x, tip + thickness, -d],
        [x, tip + thickness, d],
      ],
      [side, 0, 0],
    );
    // The ends of the slab over the gables.
    for (const end of [-1, 1]) {
      const z = end * d;
      face(
        [
          [x, tip, z],
          [x, tip + thickness, z],
          [0, ridge + thickness, z],
          [0, ridge, z],
        ],
        [0, 0, end],
      );
    }
  }
  return prism(triangles);
}

/**
 * Four sloping sides from a `w0` x `d0` rectangle at height `y0` up to a smaller
 * `w1` x `d1` one at `y1`: a hipped roof when the top shrinks to a ridge, or a
 * skirt roof round a building when it doesn't. Open at the top and bottom, and
 * painted on both faces so the eaves still show from underneath.
 */
export function hipRoof(w0, d0, y0, w1, d1, y1) {
  const ring = (w, d, y) => [
    [-w / 2, y, d / 2],
    [w / 2, y, d / 2],
    [w / 2, y, -d / 2],
    [-w / 2, y, -d / 2],
  ];
  const bottom = ring(w0, d0, y0);
  const top = ring(w1, d1, y1);
  const triangles = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    triangles.push([bottom[i], bottom[j], top[j]]);
    // Where the top has shrunk to a point, the second triangle would be empty.
    if (top[i].some((v, k) => v !== top[j][k])) triangles.push([bottom[i], top[j], top[i]]);
  }
  const both = triangles.flatMap(([a, b, c]) => [a, b, c, a, c, b]);
  return prism(both);
}

/**
 * The gables at the front (+Z) and back (-Z) of a box `width` x `depth` whose walls reach
 * `eave`, rising to `ridge`, and the closed attic between them: a triangular prism whose
 * sloping sides lie under a gableRoof built with the same numbers, so the two meet exactly.
 */
export function gableEnds(width, depth, eave, ridge) {
  const w = width / 2;
  const d = depth / 2;
  const [left, right, top] = [
    [-w, eave],
    [w, eave],
    [0, ridge],
  ];
  const at = ([x, y], z) => [x, y, z];
  const quad = (a, b, c, e) => [a, b, c, a, c, e];
  return prism([
    // The gables, facing out.
    at(left, d),
    at(right, d),
    at(top, d),
    at(right, -d),
    at(left, -d),
    at(top, -d),
    // The two slopes and the floor, closing it.
    ...quad(at(right, d), at(right, -d), at(top, -d), at(top, d)),
    ...quad(at(left, -d), at(left, d), at(top, d), at(top, -d)),
    ...quad(at(left, d), at(left, -d), at(right, -d), at(right, d)),
  ]);
}

/**
 * Wood smoke rising from a chimney at `origin`, drifting with the wind. One
 * instanced mesh; puffs swell as they rise and shrink away at the top. From far off each puff is a square with
 * the same ball drawn on it, a fortieth of the triangles, from where the two can't be told apart.
 */
export function createSmoke(scene, origin, { count = 6, rate = 0.11, rise = 8, size = 0.55 } = {}) {
  const [round, drawn] = [
    [puffGeometry(size), smokeMaterial()],
    [farPuffGeometry(size), smokeMaterial(undefined, undefined, true)],
  ];
  const puffs = new THREE.InstancedMesh(...round, count * THICK);
  // Both are on the graphics card once each has been on show: a land that is let go of takes off the two of them.
  puffs.userData.shapes = [round[0], drawn[0]];
  // Everywhere the puffs go, so the smoke isn't drawn while the chimney is out of view.
  const drift = new THREE.Vector3(1.4, rise / 2, -0.7);
  puffs.boundingSphere = new THREE.Sphere(drift.clone().add(origin), drift.length() + size * 3);
  let afar = false;
  puffs.onBeforeRender = (renderer, scene, camera) => {
    if (isFarOff(puffs.boundingSphere.center, size * PUFF_SWELL * PUFF_APART, camera, afar) === afar) return;
    afar = !afar;
    const [geometry, material] = afar ? drawn : round;
    // What a place has made of its smoke's colour since goes over with it.
    material.color.copy(puffs.material.color);
    material.emissive.copy(puffs.material.emissive);
    material.opacity = puffs.material.opacity;
    [puffs.geometry, puffs.material] = [geometry, material];
  };
  scene.add(puffs);
  const dummy = new THREE.Object3D();
  return {
    puffs,
    update(time) {
      for (let i = 0; i < puffs.count; i++) {
        layPuff(dummy, origin, (time * rate + i / puffs.count) % 1, rise, i);
        puffs.setMatrixAt(i, dummy.matrix);
      }
      puffs.instanceMatrix.needsUpdate = true;
    },
  };
}
