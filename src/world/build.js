// Helpers for assembling low-poly props. Static props are merged into a single
// vertex-coloured mesh, which keeps the draw-call count low.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const materials = new Map();

/** Shared flat-shaded material. Lambert is much cheaper than PBR and suits the style. */
export function flatMaterial(color = '#ffffff', options = {}) {
  const key = `${color}|${JSON.stringify(options)}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, ...options }));
  }
  return materials.get(key);
}

export const vertexColorMaterial = flatMaterial('#ffffff', { vertexColors: true });

// The renderer builds a different shader for plain meshes, instanced meshes and instanced
// meshes with colours of their own. When meshes of different kinds share a material, it has
// to look the shader up again every time it switches between them, which costs more than
// the drawing itself. So each kind gets its own copy of a shared material, and its own
// material for drawing the sun's shadows.
const depthMaterials = {
  instanced: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
  tinted: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
};
const meshKind = mesh => (!mesh.isInstancedMesh ? 'plain' : mesh.instanceColor ? 'tinted' : 'instanced');

/** For each material shared by meshes of different kinds (see above): the kinds it is drawn as, and its instanced meshes. */
const sharing = new Map();
/** The material each copy was made from, and each material's copy for each kind. */
const originals = new Map();
const copies = new Map();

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
    if (!sharing.has(material)) sharing.set(material, { kinds: new Set(), instanced: new Set() });
    const entry = sharing.get(material);
    entry.kinds.add(meshKind(mesh));
    touched.add(material);
    if (!mesh.isInstancedMesh) return;
    mesh.customDepthMaterial = depthMaterials[meshKind(mesh)];
    entry.instanced.add(mesh);
  });
  for (const material of touched) {
    const { kinds, instanced } = sharing.get(material);
    if (kinds.size < 2 || !instanced.size) continue;
    for (const mesh of instanced) {
      const key = `${material.uuid}|${meshKind(mesh)}`;
      if (!copies.has(key)) {
        const copy = material.clone();
        // Not copied by clone(), and the defines tell the copies' shaders apart.
        copy.onBeforeCompile = material.onBeforeCompile;
        copies.set(key, copy);
        originals.set(copy, material);
      }
      mesh.material = copies.get(key);
    }
  }
}

/** Lets go of an attribute's numbers once they are on the graphics card. Out here, it holds on to nothing else. */
function letGo() {
  this.array = null;
}

/**
 * The colours and the normals under `root` are kept only until they are on the graphics card, which
 * has a copy of its own: they are two thirds of what the world's shapes take up, and nothing looks at
 * them again. For what is built once and stays as it is, before it is first drawn: not for what has
 * points that move, which is told by its usage and left alone, nor for shapes that others are made from.
 */
export function letGoOfShades(root) {
  root.traverse(({ isMesh, isInstancedMesh, geometry }) => {
    if (!isMesh || isInstancedMesh) return;
    const { normal, color, ...rest } = geometry.attributes;
    const still = attribute => !attribute || attribute.usage === THREE.StaticDrawUsage;
    if (![normal, color, ...Object.values(rest)].every(still)) return;
    for (const attribute of [normal, color]) if (attribute?.isBufferAttribute) attribute.onUpload(letGo);
  });
}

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

/** Collects coloured geometry pieces and merges them into one mesh. */
export class PartsBuilder {
  /** With `bevel`, its boxes have their edges and corners cut off that far, or a third of their thinnest side. */
  constructor({ bevel = 0 } = {}) {
    this.parts = [];
    this.bevel = bevel;
  }

  /**
   * Adds a copy of `geometry`, transformed and painted with a single colour, or
   * with `color(x, y, z)` called for the middle of each triangle (for patterns).
   * Transform: { x, y, z, rx, ry, rz, sx, sy, sz } (all optional), or a Matrix4.
   */
  add(geometry, color, transform = {}) {
    let placed = transform;
    if (!transform.isMatrix4) {
      const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = transform;
      rotation.setFromEuler(euler.set(rx, ry, rz, 'YXZ'));
      placed = matrix.compose(position.set(x, y, z), rotation, scale.set(sx, sy, sz));
    }
    const part = triangles(geometry, placed);
    const corners = part.attributes.position;
    const count = corners.count;
    const colors = new Float32Array(count * 3);
    const patterned = typeof color === 'function';
    if (!patterned) tint.set(color);
    const at = corners.array;
    const mid = k => (at[k] + at[k + 3] + at[k + 6]) / 3;
    for (let i = 0; i < count * 3; i += 9) {
      if (patterned) tint.set(color(mid(i), mid(i + 1), mid(i + 2)));
      for (let k = i; k < i + 9; k += 3) {
        colors[k] = tint.r;
        colors[k + 1] = tint.g;
        colors[k + 2] = tint.b;
      }
    }
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(part);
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
      return left;
    });
    return this;
  }

  geometry() {
    const merged = mergeGeometries(this.parts);
    merged.computeBoundingSphere();
    return merged;
  }

  mesh({ material = vertexColorMaterial, castShadow = true, receiveShadow = true } = {}) {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }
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
    const [r, g, b] = [colors.getX(i), colors.getY(i), colors.getZ(i)];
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
 * instanced mesh; puffs swell as they rise and shrink away at the top.
 */
export function createSmoke(scene, origin, { count = 6, rate = 0.11, rise = 8, size = 0.55 } = {}) {
  const material = new THREE.MeshLambertMaterial({
    color: '#e7e8e1',
    transparent: true,
    opacity: 0.4,
    flatShading: true,
    depthWrite: false,
  });
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size, 0), material, count);
  // Everywhere the puffs go, so the smoke isn't drawn while the chimney is out of view.
  const drift = new THREE.Vector3(1.4, rise / 2, -0.7);
  puffs.boundingSphere = new THREE.Sphere(drift.clone().add(origin), drift.length() + size * 3);
  scene.add(puffs);
  const dummy = new THREE.Object3D();
  return {
    puffs,
    update(time) {
      for (let i = 0; i < count; i++) {
        const t = (time * rate + i / count) % 1;
        dummy.position.set(origin.x + t * 2.8, origin.y + t * rise, origin.z - t * 1.4);
        dummy.scale.setScalar((0.5 + t * 2.2) * Math.min(1, (1 - t) * 3.5));
        dummy.updateMatrix();
        puffs.setMatrixAt(i, dummy.matrix);
      }
      puffs.instanceMatrix.needsUpdate = true;
    },
  };
}
