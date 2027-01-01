// What the big shapes of the world cast their shadows with, so that the sun's shadow maps cost no more to draw
// than can be made out in them (see shadows.js). Neither way changes a shadow by more than about a dot of its map:
// - A map drawn coarsely takes a plainer shape. The corners that lie within a dot of one another are taken
//   for one, and the triangles that leaves nothing of are dropped, window sills and wheel nuts and all. What is long
//   and thin is kept as it is, or masts and cranes would go too. It shares the corners of the real shape and has only
//   a list of triangles of its own. That is made when it is first wanted, in the time left over once a
//   frame is drawn, and until then the real shape casts.
// - The near map takes the real shape, but of one much bigger than the map, such as a street in one mesh, only
//   the blocks of triangles that may throw a shadow into the picture.
import * as THREE from 'three';
import { cornerOf, gridOf } from './packing.js';

/** A shape with fewer triangles than this is left as it is. */
const FEW = 300;
/** A triangle this many dots long is kept, even where it is too narrow for its corners to be told apart. */
const LONG = 8;
/** A plainer shape that would still have more than this share of the triangles isn't worth keeping. */
const WORTH = 0.8;
/** How many corners or triangles are gone through in one slice, a good part of a millisecond's worth on a tablet. */
const AT_A_TIME = 3000;
/** How many triangles there are in a block, and how far round a shape is, in metres, that is looked at in blocks. */
const BLOCK = 1024;
const BIG = 25;
/** Of no more things than this in one mesh each is looked at by itself. */
const STREWN = 100;

/** Whether a shape's corners are in a list of their own, in metres or packed (see packing.js), and stay as they are. */
function hasCorners({ attributes: { position }, userData }) {
  const plain = position?.isBufferAttribute && (position.itemSize === 3 || userData.grid) && !position.normalized;
  return plain && position.usage === THREE.StaticDrawUsage;
}

/**
 * True if all of a shape is drawn, and with one material. One that ends in far shapes (see farshapes.js) counts
 * as whole: what it casts with is the same whichever of the two is on show (see castRun).
 */
const isWhole = ({ groups, drawRange, morphAttributes, userData }) =>
  !groups.length &&
  (userData.near !== undefined || (drawRange.start === 0 && drawRange.count === Infinity)) &&
  !morphAttributes.position;

/** How many corners a shape has to cast with: all of them, or all before its far shapes. */
const countOf = geometry => geometry.userData.near ?? (geometry.index ?? geometry.attributes.position).count;

/** How wide the dots are of the shadow map that is being drawn, in metres. */
let into = 0;
/** Told before a map is drawn, for the shapes that cast into it as they are. */
export function castingInto(dot) {
  into = dot;
}

/**
 * What of `geometry` casts into a map whose dots are `dot` across, in the shape's own measure: the corner it
 * starts at and how many there are. All of a plain shape. Of one that ends in the far shapes of its things (see
 * farshapes.js), a thing casts with its far shape where the outline of that is no further off than a dot of the
 * map, as a plainer shape is, and the map could not show the difference: the first so many things, in the order
 * the shape has them, then everything else, then the far shapes of those first ones. It does not change with
 * what is on show, so no shadow changes when a far shape takes over.
 */
export function castRun(geometry, dot = into) {
  const things = geometry.userData.far;
  if (!things) return [0, (geometry.index ?? geometry.attributes.position).count];
  let [start, count] = [0, geometry.userData.near];
  for (const thing of things) {
    if (!(thing.outline <= dot)) break;
    start += thing.near;
    count += thing.far - thing.near;
  }
  return [start, count];
}

/** Numbers three whole ones by a place in a table of `size`, a power of two. */
const hashOf = (a, b, c, size) => {
  let hash = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791);
  hash ^= hash >>> 15;
  return hash & (size - 1);
};
/** The size of a table for so many things, a power of two with room to spare. */
const tableFor = count => 2 ** Math.ceil(Math.log2(count * 1.5 + 2));

/**
 * The triangles of `geometry` as a plainer list of corners, for a map whose dots are `dot` across: those that lie in the
 * same cell of a grid that wide are one, the one nearest to the middle of them. Null if it would hardly be any shorter.
 * In slices (see core/slices.js).
 */
export function* plainerIndex(geometry, dot) {
  const { array: at, itemSize: each, count } = geometry.attributes.position;
  const { step, ...from } = gridOf(geometry);
  const middle = [from.x, from.y, from.z];
  const own = geometry.index?.array;
  // Which cell each corner lies in, and of each cell where it is, the sum of its corners, how many there are, and the one taken for them all.
  const cellOf = new Int32Array(count);
  const cells = new Int32Array(count * 3);
  const sums = new Float64Array(count * 3);
  const many = new Int32Array(count);
  const taken = new Int32Array(count);
  const size = tableFor(count);
  const table = new Int32Array(size);
  let made = 0;
  yield 'casting';
  for (let i = 0; i < count; i++) {
    if (i % AT_A_TIME === AT_A_TIME - 1) yield 'casting';
    const a = Math.round((at[i * each] * step + middle[0]) / dot);
    const b = Math.round((at[i * each + 1] * step + middle[1]) / dot);
    const c = Math.round((at[i * each + 2] * step + middle[2]) / dot);
    let place = hashOf(a, b, c, size);
    let cell = table[place] - 1;
    while (cell >= 0 && !(cells[cell * 3] === a && cells[cell * 3 + 1] === b && cells[cell * 3 + 2] === c)) {
      place = (place + 1) & (size - 1);
      cell = table[place] - 1;
    }
    if (cell < 0) {
      cell = made++;
      table[place] = made;
      cells[cell * 3] = a;
      cells[cell * 3 + 1] = b;
      cells[cell * 3 + 2] = c;
    }
    cellOf[i] = cell;
    many[cell]++;
    for (let k = 0; k < 3; k++) sums[cell * 3 + k] += at[i * each + k];
  }
  const nearest = new Float64Array(made).fill(Infinity);
  yield 'casting';
  for (let i = 0; i < count; i++) {
    if (i % AT_A_TIME === AT_A_TIME - 1) yield 'casting';
    const cell = cellOf[i];
    let away = 0;
    for (let k = 0; k < 3; k++) away += (at[i * each + k] - sums[cell * 3 + k] / many[cell]) ** 2;
    if (away >= nearest[cell]) continue;
    nearest[cell] = away;
    taken[cell] = i;
  }
  const [first, total] = castRun(geometry, dot);
  const kept = new Int32Array(total);
  let length = 0;
  const long2 = ((LONG * dot) / step) ** 2;
  const apart = (i, j) =>
    (at[i * each] - at[j * each]) ** 2 +
    (at[i * each + 1] - at[j * each + 1]) ** 2 +
    (at[i * each + 2] - at[j * each + 2]) ** 2;
  const seen = new Int32Array(tableFor(total / 3));
  for (let t = first; t < first + total; t += 3) {
    if (t % (AT_A_TIME * 3) === 0) yield 'casting';
    let a = own ? own[t] : t;
    let b = own ? own[t + 1] : t + 1;
    let c = own ? own[t + 2] : t + 2;
    const p = taken[cellOf[a]];
    const q = taken[cellOf[b]];
    const r = taken[cellOf[c]];
    if (p !== q && q !== r && r !== p) {
      // Many of them are now the same. Each is kept once, told by its corners from the lowest on.
      a = Math.min(p, q, r);
      b = a === p ? q : a === q ? r : p;
      c = a === p ? r : a === q ? p : q;
      let place = hashOf(a, b, c, seen.length);
      let same = false;
      while (seen[place] && !same) {
        const k = seen[place] - 1;
        same = kept[k] === a && kept[k + 1] === b && kept[k + 2] === c;
        place = (place + 1) & (seen.length - 1);
      }
      if (same) continue;
      seen[place] = length + 1;
    } else if (Math.max(apart(a, b), apart(b, c), apart(c, a)) < long2) continue;
    kept[length++] = a;
    kept[length++] = b;
    kept[length++] = c;
  }
  if (length > total * WORTH) return null;
  return (count > 65535 ? Uint32Array : Uint16Array).from(kept.subarray(0, length));
}

/** Lets go of the numbers once they are on the graphics card. Out here, it holds on to nothing else. */
function letGo() {
  this.array = null;
}

const instance = new THREE.Matrix4();
/** By how much the things in a mesh are scaled up at the most, itself aside: how often they had been moved then, and that. */
const scales = new WeakMap();
function scaleOfMany({ instanceMatrix, count }) {
  const last = scales.get(instanceMatrix);
  if (last?.version === instanceMatrix.version && last.count >= count) return last.most;
  let most = 0;
  for (let i = 0; i < count; i++)
    most = Math.max(most, instance.fromArray(instanceMatrix.array, i * 16).getMaxScaleOnAxis());
  scales.set(instanceMatrix, { version: instanceMatrix.version, count, most });
  return most;
}

/** By how much the shape of `mesh` is scaled up where it is largest. */
export const scaleOf = mesh => mesh.matrixWorld.getMaxScaleOnAxis() * (mesh.isInstancedMesh ? scaleOfMany(mesh) : 1);

/** The plainer shapes there are of each shape: by how fine they are, null while one is still to be made, and the shape itself where a plainer one isn't worth having. */
const plainer = new WeakMap();
/** What is to be made ready, each in slices, the first of them being gone on with. */
const wanted = [];

/** Lets go of a shape's plainer ones with it, or the graphics card would keep them. */
function forget({ target }) {
  target.removeEventListener('dispose', forget);
  for (const shape of plainer.get(target)?.values() ?? []) if (shape && shape !== target) shape.dispose();
  plainer.delete(target);
}

/** What `mesh` is to cast its shadow with into a map whose dots are `dot` metres across: a plainer shape than its own, once there is one. */
export function plainerShape(mesh, dot) {
  const { geometry } = mesh;
  if (countOf(geometry) < FEW * 3 || !isWhole(geometry) || !hasCorners(geometry)) return geometry;
  // The same shape at much the same size has the same one.
  const own = dot * 2 ** Math.floor(-Math.log2(scaleOf(mesh)) + 1e-6);
  let shapes = plainer.get(geometry);
  if (!shapes) {
    plainer.set(geometry, (shapes = new Map()));
    geometry.addEventListener('dispose', forget);
  }
  const shape = shapes.get(own);
  if (shape === undefined) {
    shapes.set(own, null);
    wanted.push(makingPlainer(geometry, own));
  }
  return shape ?? geometry;
}

function* makingPlainer(geometry, dot) {
  const shapes = plainer.get(geometry);
  if (!shapes) return;
  const list = yield* plainerIndex(geometry, dot);
  // It may have been let go of meanwhile.
  if (plainer.get(geometry) !== shapes) return;
  if (!list) return shapes.set(dot, geometry);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', geometry.attributes.position);
  shape.userData.grid = geometry.userData.grid;
  shape.setIndex(new THREE.BufferAttribute(list, 1).onUpload(letGo));
  shape.boundingSphere = geometry.boundingSphere;
  shapes.set(dot, shape);
}

/** Goes on with what is wanted of all this, for `budget` milliseconds or a slice at least. */
export function makePlainer(budget, clock = () => performance.now()) {
  for (const from = clock(); wanted.length; ) {
    if (wanted[0].next().done) wanted.shift();
    if (clock() - from >= budget) return;
  }
}

const box = new THREE.Box3();
const corner = new THREE.Vector3();
/** The blocks of each big shape: null while they are still to be told apart. */
const blocked = new WeakMap();

/** Tells the blocks of triangles `geometry` is made of, its far shapes too, in the order it has them: what is built one house after another keeps each together. */
function* tellingBlocks(geometry) {
  const own = geometry.index?.array;
  const total = (geometry.index ?? geometry.attributes.position).count;
  const spheres = [];
  for (let from = 0; from < total; from += BLOCK * 3) {
    box.makeEmpty();
    for (let t = from; t < Math.min(total, from + BLOCK * 3); t++)
      box.expandByPoint(cornerOf(geometry, own ? own[t] : t, corner));
    spheres.push(box.getBoundingSphere(new THREE.Sphere()));
    yield 'casting';
  }
  // The runs of them that are drawn, told the way three.js has the parts of a shape that are of different materials.
  const runs = spheres.map(() => ({ start: 0, count: 0, materialIndex: 0 }));
  blocked.set(geometry, { spheres, runs, materials: [null] });
}

const sphere = new THREE.Sphere();
/** The meshes that have only some blocks drawn at the moment, and what each is made of; and those that have only some of their many things drawn, and how many there are. */
const inBlocks = [];
const madeOf = [];
const inPart = [];
const counts = [];

/**
 * The same for a mesh of a few large things strewn over the world, such as its road signs: has none of those after the last one that
 * `isSeen(sphere)` is true for drawn. Most of the time that is all of them.
 */
function drawFirst(mesh, isSeen) {
  const { geometry, matrixWorld, instanceMatrix, count } = mesh;
  const each = countOf(geometry) / 3;
  if (count > STREWN || each * count < BLOCK * 2 || !(mesh.boundingSphere?.radius > BIG) || !isWhole(geometry))
    return null;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  let last = count;
  do {
    if (--last < 0) break;
    sphere.copy(geometry.boundingSphere).applyMatrix4(instance.fromArray(instanceMatrix.array, last * 16));
  } while (!isSeen(sphere.applyMatrix4(matrixWorld)));
  inPart.push(mesh);
  counts.push(count);
  mesh.count = last + 1;
  return each * mesh.count;
}

/**
 * Of what a big `mesh` casts with (see castRun), has only those blocks drawn that `isSeen(sphere)` is true for, until
 * drawWhole is called, and gives how many triangles that is; or null, and nothing done, if it is to be drawn whole.
 */
export function drawBlocks(mesh, isSeen) {
  const { geometry, material, matrixWorld } = mesh;
  if (mesh.isInstancedMesh) return drawFirst(mesh, isSeen);
  if (Array.isArray(material) || !(geometry.boundingSphere?.radius > BIG)) return null;
  if (!isWhole(geometry) || !hasCorners(geometry)) return null;
  const [first, many] = castRun(geometry);
  if (many < BLOCK * 6) return null;
  const blocks = blocked.get(geometry);
  if (!blocks) {
    if (blocks === undefined) {
      blocked.set(geometry, null);
      wanted.push(tellingBlocks(geometry));
    }
    return null;
  }
  const { spheres, runs, materials } = blocks;
  let triangles = 0;
  let last = -2;
  for (let k = Math.floor(first / (BLOCK * 3)); k * BLOCK * 3 < first + many; k++) {
    if (!isSeen(sphere.copy(spheres[k]).applyMatrix4(matrixWorld))) continue;
    // The first and the last may be cast with only in part.
    const start = Math.max(first, k * BLOCK * 3);
    const count = Math.min(first + many, (k + 1) * BLOCK * 3) - start;
    if (last !== k - 1) {
      const run = runs[geometry.groups.length];
      run.start = start;
      run.count = 0;
      geometry.groups.push(run);
    }
    geometry.groups.at(-1).count += count;
    triangles += count / 3;
    last = k;
  }
  materials[0] = material;
  mesh.material = materials;
  inBlocks.push(mesh);
  madeOf.push(material);
  return triangles;
}

/** Has every mesh drawn whole again. */
export function drawWhole() {
  for (let k = 0; k < inBlocks.length; k++) {
    inBlocks[k].material = madeOf[k];
    inBlocks[k].geometry.groups.length = 0;
  }
  for (let k = 0; k < inPart.length; k++) inPart[k].count = counts[k];
  inBlocks.length = madeOf.length = inPart.length = counts.length = 0;
}
