// Scattered scenery (trees, rocks, bushes, flowers, fence posts) as instanced meshes,
// arranged so that the cost of drawing it depends on what the camera sees rather than on
// how big the world is:
// - Within `near` metres of the camera each kind is drawn in full, from one mesh per shape.
// - Beyond that, a `far` shape is drawn instead (or nothing, for small things), from one mesh
//   too, out to `range`, and a plainer one still, `furthest`, beyond FURTHEST metres.
// - The meshes hold only what is in the camera's view, with room to spare all round, and are
//   filled again once the camera has used up some of that room by moving or turning. Whatever
//   the camera does, a mesh is never drawn past the room it was filled with, so nothing is
//   missing at the edge of the picture. What is too far off to be seen at all, or lost in the
//   haze, or behind a hill is left out too.
// - Shadows come from separate meshes, some for each of the sun's shadow maps (see shadows.js),
//   holding only what stands in it, and the meshes that are seen cast none. A kind's shadows can
//   come from a plainer shape than it is drawn with, and it is the same one however far off it is
//   until long after the change could be seen, so a tree's shadow doesn't change when the tree does.
// - A kind there is a great deal of, and which is only drawn near the camera, can be added
//   as patches instead: the items of each are only worked out when the camera comes near it
//   and are let go of when it has gone, so it costs nothing to have more of them far away.
import * as THREE from 'three';
import { vertexColorMaterial } from './build.js';
import { hiddenBelow, lookOverHills } from './hills.js';
import { SIGHT, haze, lostInHaze } from './sight.js';

/**
 * The shadow-only meshes are on layers of their own, from this one on, one for each of the sun's shadow maps, which the main camera doesn't see. Three.js asks the
 * main camera about the shadows too, so the camera is shown a map's layer while it is drawn (see
 * castShadows in shadows.js).
 */
export const SHADOW_LAYER = 1;

/** How far the camera moves before the meshes around it are due to be refilled. */
const STEP = 5;
/** What casts shadows is refilled, when it is due, until this many items have been filled in in one frame, the near map's first. */
const SHADOW_SHARE = 400;
/** Without a view to keep to, kinds are refilled at once when the camera has jumped this far. */
const JUMP = 4 * STEP;
/**
 * The room round the view that the meshes are filled with: what would come into it if the camera
 * moved this far, in metres, or turned this far, in radians. Half way there a kind is due to be
 * refilled, when its turn comes; past it, it is refilled at once.
 */
const ROOM = 2 * STEP;
const TURN = 0.2;
const TURN_ROOM = Math.sin(TURN);
/** The cosines of half of all that turn, and of half of half of it, to tell from how far the camera has turned. */
const COS_TURNED = Math.cos(TURN / 2);
const COS_DUE = Math.cos(TURN / 4);
/** Kinds that are due are refilled until this many items have been filled in, so no one frame does it all. */
const SHARE = 1200;
/** Beyond this, a kind with a shape for it is drawn as plainly as it can be. */
const FURTHEST = 800;
/** Side of the cells used to find items near a point. */
const LOOKUP = 32;
/** A patch is kept this far past where it is drawn, so one at the edge isn't worked out over and over. */
const KEEP = 4 * STEP;

/** The shapes shareCorners has worked out, by the shape each is of: those that keep which way corners face, and those that don't. */
const sharing = [new WeakMap(), new WeakMap()];

/**
 * `geometry` with the corners its triangles have in common kept once, so the graphics chip works each
 * of them out once for each tree or stone rather than for every triangle that meets there. Which way a
 * corner faces is let go of when `material` goes by the slope of each face instead (see shading.js).
 */
function shareCorners(geometry, material) {
  const flat = Boolean(material?.flatShading && 'MANY_CORNERS' in (material.defines ?? {}));
  const worked = sharing[Number(flat)];
  if (!worked.has(geometry)) worked.set(geometry, withSharedCorners(geometry, flat));
  return worked.get(geometry);
}

function withSharedCorners(geometry, flat) {
  if (geometry.index || geometry.groups.length) return geometry;
  const attributes = Object.entries(geometry.attributes).filter(([name]) => !(flat && name === 'normal'));
  const { count } = geometry.attributes.position;
  const places = new Map();
  const kept = [];
  const index = new Uint16Array(count);
  for (let i = 0; i < count; i++) {
    const key = attributes.map(([, { array, itemSize }]) => array.slice(i * itemSize, (i + 1) * itemSize)).join();
    if (!places.has(key)) {
      places.set(key, kept.length);
      kept.push(i);
    }
    index[i] = places.get(key);
  }
  if (count > 65535 || kept.length === count) return geometry;
  const shared = new THREE.BufferGeometry();
  for (const [name, { array, itemSize, normalized }] of attributes) {
    const values = new array.constructor(kept.length * itemSize);
    kept.forEach((i, k) => values.set(array.subarray(i * itemSize, (i + 1) * itemSize), k * itemSize));
    shared.setAttribute(name, new THREE.BufferAttribute(values, itemSize, normalized));
  }
  shared.setIndex(new THREE.BufferAttribute(index, 1));
  shared.boundingSphere = geometry.boundingSphere;
  return shared;
}

/** An instanced mesh with room for `capacity` instances, starting empty. */
function emptyMesh(geometry, material, capacity, colors) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity));
  if (colors) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, capacity) * 3), 3);
  mesh.count = 0;
  mesh.visible = false;
  return mesh;
}

/** Gives a mesh that casts shadows room for `count` instances, and as many again, if it has too little. */
function makeRoom(mesh, count) {
  if (count <= mesh.instanceMatrix.count) return;
  // Lets go of the old ones on the graphics card.
  mesh.dispose();
  mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(count * 2 * 16), 16);
}

const box = new THREE.Box3();
const corner = new THREE.Vector3();
const unpacked = new THREE.Matrix4();

/** Copies the listed items into `mesh`, uploads just that part of its buffers and fits its bounds to them. */
function fill(mesh, kind, indices, count) {
  const matrices = mesh.instanceMatrix.array;
  const colors = mesh.instanceColor?.array;
  box.makeEmpty();
  for (let n = 0; n < count; n++) {
    const i = indices[n];
    for (let k = 0; k < 16; k++) matrices[n * 16 + k] = kind.matrices[i * 16 + k];
    if (colors) for (let k = 0; k < 3; k++) colors[n * 3 + k] = kind.colors[i * 3 + k];
    box.expandByPoint(corner.fromArray(kind.matrices, i * 16 + 12));
  }
  show(mesh, count, kind.reach);
}

/**
 * Shows the first `count` items in `mesh`'s buffers: uploads just that part of them and fits its
 * bounds to `box`, which holds where they stand. Every item lies within `reach` of where it stands.
 */
function show(mesh, count, reach) {
  mesh.visible = count > 0;
  if (count === 0 && mesh.count === 0) return;
  mesh.count = count;
  for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
    if (!attribute) continue;
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, count * attribute.itemSize);
    attribute.needsUpdate = true;
  }
  mesh.boundingSphere ??= new THREE.Sphere();
  if (count > 0) box.getBoundingSphere(mesh.boundingSphere).radius += reach;
}

/**
 * Patches by where they are, for finding those near a point: `where(index)` gives the middle
 * and radius of each of `count` patches.
 */
function patchLookup(count, where) {
  const spots = Array.from({ length: count }, (_, index) => where(index));
  const widest = spots.reduce((most, spot) => Math.max(most, spot.radius), 0);
  const cells = new Map();
  const key = (cx, cz) => cx * 65536 + cz;
  spots.forEach(({ x, z }, index) => {
    const k = key(Math.floor(x / LOOKUP), Math.floor(z / LOOKUP));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(index);
  });
  /** True if any of patch `index` lies within `radius` of (x, z). */
  const within = (index, x, z, radius) => {
    const spot = spots[index];
    return (spot.x - x) ** 2 + (spot.z - z) ** 2 < (radius + spot.radius) ** 2;
  };
  return {
    within,
    /** The patches any of which lies within `radius` of (x, z). */
    near(x, z, radius) {
      const found = [];
      const reach = radius + widest;
      for (let cz = Math.floor((z - reach) / LOOKUP); cz <= Math.floor((z + reach) / LOOKUP); cz++) {
        for (let cx = Math.floor((x - reach) / LOOKUP); cx <= Math.floor((x + reach) / LOOKUP); cx++) {
          for (const index of cells.get(key(cx, cz)) ?? []) if (within(index, x, z, radius)) found.push(index);
        }
      }
      return found;
    },
  };
}

/**
 * The most items of one shape that can be within `near` of the camera, wherever it is: the
 * most in any block of lookup cells as wide as the near circle, plus a cell on each side.
 */
function nearCapacity(kind, shape) {
  const { columns, rows, starts, order } = kind.lookup;
  // Running totals over the grid, so any block of cells can be summed at once.
  const total = new Int32Array((columns + 1) * (rows + 1));
  const at = (c, r) => r * (columns + 1) + c;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const cell = r * columns + c;
      let here = 0;
      for (let k = starts[cell]; k < starts[cell + 1]; k++) if ((kind.shapes?.[order[k]] ?? 0) === shape) here++;
      total[at(c + 1, r + 1)] = here + total[at(c, r + 1)] + total[at(c + 1, r)] - total[at(c, r)];
    }
  }
  const reach = Math.ceil(kind.near / LOOKUP) + 1;
  let most = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const [c0, c1] = [Math.max(0, c - reach), Math.min(columns, c + reach + 1)];
      const [r0, r1] = [Math.max(0, r - reach), Math.min(rows, r + reach + 1)];
      most = Math.max(most, total[at(c1, r1)] - total[at(c0, r1)] - total[at(c1, r0)] + total[at(c0, r0)]);
    }
  }
  return most;
}

/**
 * No more than this many of the spots `xz` (pairs of x and z) lie within `radius` of any one
 * point: the most in any block of lookup cells as wide as the circle, plus a cell on each side.
 */
export function mostWithin(xz, radius) {
  const count = xz.length / 2;
  if (!count) return 0;
  let [minX, minZ, maxX, maxZ] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
    minX = Math.min(minX, xz[i * 2]);
    maxX = Math.max(maxX, xz[i * 2]);
    minZ = Math.min(minZ, xz[i * 2 + 1]);
    maxZ = Math.max(maxZ, xz[i * 2 + 1]);
  }
  const columns = Math.floor((maxX - minX) / LOOKUP) + 1;
  const rows = Math.floor((maxZ - minZ) / LOOKUP) + 1;
  const here = new Int32Array(columns * rows);
  for (let i = 0; i < count; i++)
    here[Math.floor((xz[i * 2 + 1] - minZ) / LOOKUP) * columns + Math.floor((xz[i * 2] - minX) / LOOKUP)]++;
  // Running totals over the grid, so any block of cells can be summed at once.
  const total = new Int32Array((columns + 1) * (rows + 1));
  const at = (c, r) => r * (columns + 1) + c;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++)
      total[at(c + 1, r + 1)] = here[r * columns + c] + total[at(c, r + 1)] + total[at(c + 1, r)] - total[at(c, r)];
  }
  const reach = Math.ceil(radius / LOOKUP) + 1;
  let most = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const [c0, c1] = [Math.max(0, c - reach), Math.min(columns, c + reach + 1)];
      const [r0, r1] = [Math.max(0, r - reach), Math.min(rows, r + reach + 1)];
      most = Math.max(most, total[at(c1, r1)] - total[at(c0, r1)] - total[at(c1, r0)] + total[at(c0, r0)]);
    }
  }
  return most;
}

/** Distance from a point to a square cell, 0 inside it. */
function cellDistance(cell, x, z) {
  return Math.hypot(Math.max(0, cell.x0 - x, x - cell.x1), Math.max(0, cell.z0 - z, z - cell.z1));
}

/** Distance from a point to the furthest corner of a square cell. */
function cellReach(cell, x, z) {
  return Math.hypot(Math.max(x - cell.x0, cell.x1 - x), Math.max(z - cell.z0, cell.z1 - z));
}

/** Where a kind was filled for, before it has been. */
const neverFilled = () => ({ x: Infinity, y: 0, z: Infinity, facing: new THREE.Quaternion(), width: 0, density: 0 });

/** What the hills hide of the world's own ground (see hills.js). */
const HILLS = { lookOver: lookOverHills, hiddenBelow };

/**
 * A plainer shape for a leafy one that is far off: everything of `geometry` that hangs together, and one
 * in four of its loose leaves, each as big as the four were, so that from there it is as leafy as it
 * was; or null if that would save little.
 */
export function plainer(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position } = flat.attributes;
  const corner = i => `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`;
  const used = new Map();
  for (let i = 0; i < position.count; i++) used.set(corner(i), (used.get(corner(i)) ?? 0) + 1);
  const kept = [];
  let leaves = 0;
  for (let i = 0; i < position.count; i += 3) {
    const loose = [0, 1, 2].every(k => used.get(corner(i + k)) === 1);
    if (!loose || leaves++ % 4 === 0) kept.push({ i, loose });
  }
  if (kept.length * 3 > position.count * 0.72) return null;
  const plain = new THREE.BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(flat.attributes)) {
    const values = new array.constructor(kept.length * 3 * itemSize);
    kept.forEach(({ i, loose }, n) => {
      for (let c = 0; c < itemSize; c++) {
        const at = k => array[(i + k) * itemSize + c];
        const middle = (at(0) + at(1) + at(2)) / 3;
        const bigger = loose && name === 'position' ? 2 : 1;
        for (let k = 0; k < 3; k++) values[(n * 3 + k) * itemSize + c] = middle * (1 - bigger) + at(k) * bigger;
      }
    });
    plain.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
  }
  Object.assign(plain.userData, geometry.userData);
  plain.computeBoundingSphere();
  return plain;
}

/**
 * `hills` tells what the ground hides from the camera, where it is not the world's own (see outlookOver
 * in hills.js). With `plain`, leafy kinds without a `furthest` shape are drawn plainer beyond that many metres.
 */
export function createScatter(parent, hills = HILLS, plain = Infinity) {
  const kinds = [];
  // For each of the sun's shadow maps, where it was when it was last due, and the kinds still waiting to be refilled for it.
  const shading = [];
  // The kind whose turn to be refilled comes next.
  let turn = 0;
  // Where the camera is, and its view: which way is right, up and back, and half its width and
  // height a metre ahead. Without a view, everything around the camera is filled in.
  const eye = { x: Infinity, y: 0, z: Infinity };
  const view = { on: false, width: 1, height: 1, facing: new THREE.Quaternion() };
  const [right, above, back] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const basis = new THREE.Matrix4();

  /** True if any of what lies within `radius` of (x, y, z) is in the camera's view or the room round it. */
  function inView(x, y, z, radius) {
    if (!view.on) return true;
    const [dx, dy, dz] = [x - eye.x, y - eye.y, z - eye.z];
    const room = radius + ROOM + Math.sqrt(dx * dx + dy * dy + dz * dz) * TURN_ROOM;
    const depth = -(dx * back.x + dy * back.y + dz * back.z);
    // How far it is outside the planes at the sides of the view, and above and below it.
    const { width, height } = view;
    const across = Math.abs(dx * right.x + dy * right.y + dz * right.z) - depth * width;
    if (across > room * Math.sqrt(1 + width * width)) return false;
    const over = Math.abs(dx * above.x + dy * above.y + dz * above.z) - depth * height;
    return over <= room * Math.sqrt(1 + height * height);
  }

  /** Calls `visit(index)` for items of `kind` whose cells lie within `radius` of (x, z). */
  function forEachNear(kind, x, z, radius, visit) {
    const { lookup } = kind;
    const c0 = Math.max(0, Math.floor((x - radius - lookup.x) / LOOKUP));
    const c1 = Math.min(lookup.columns - 1, Math.floor((x + radius - lookup.x) / LOOKUP));
    const r0 = Math.max(0, Math.floor((z - radius - lookup.z) / LOOKUP));
    const r1 = Math.min(lookup.rows - 1, Math.floor((z + radius - lookup.z) / LOOKUP));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const cell = r * lookup.columns + c;
        for (let k = lookup.starts[cell]; k < lookup.starts[cell + 1]; k++) visit(lookup.order[k]);
      }
    }
  }

  function refillNear(kind) {
    const near2 = kind.near * kind.near;
    const counts = kind.nearMeshes.map(() => 0);
    forEachNear(kind, eye.x, eye.z, kind.near, i => {
      const dx = kind.xz[i * 2] - eye.x;
      const dz = kind.xz[i * 2 + 1] - eye.z;
      if (dx * dx + dz * dz > near2) return;
      if (!inView(kind.matrices[i * 16 + 12], kind.matrices[i * 16 + 13], kind.matrices[i * 16 + 14], kind.reach))
        return;
      const shape = kind.shapes ? kind.shapes[i] : 0;
      kind.scratch[shape][counts[shape]++] = i;
    });
    kind.nearMeshes.forEach((mesh, shape) => fill(mesh, kind, kind.scratch[shape], counts[shape]));
    return counts.reduce((sum, count) => sum + count, 0);
  }

  /**
   * Refills the mesh of a kind's far shapes with what is in the view beyond the near circle, leaving
   * out the cells out of range and those lost in the haze (see lostInHaze in sight.js) and what the
   * hills hide (see hills.js), wherever in its room the camera goes.
   */
  function refillFar(kind) {
    const near2 = kind.near * kind.near;
    const furthest2 = kind.furthestMesh ? kind.furthest * kind.furthest : Infinity;
    const range = Math.min(kind.range, SIGHT);
    // The plainest are listed from the end of the list back.
    let count = 0;
    let end = kind.list.length;
    for (const cell of kind.cells) {
      if (cellDistance(cell, eye.x, eye.z) >= range || cellReach(cell, eye.x, eye.z) < kind.near) continue;
      const { center, radius } = cell.sphere;
      if (!inView(center.x, center.y, center.z, radius)) continue;
      const away = Math.hypot(center.x - eye.x, center.y - eye.y, center.z - eye.z);
      if (lostInHaze(cell.sphere, view.on ? ROOM + away * TURN_ROOM : 0)) continue;
      for (const i of cell.items) {
        const [x, y, z] = [kind.matrices[i * 16 + 12], kind.matrices[i * 16 + 13], kind.matrices[i * 16 + 14]];
        const away2 = (x - eye.x) ** 2 + (z - eye.z) ** 2;
        if (kind.near > 0 && away2 <= near2) continue;
        if (view.on && y + kind.reach < hills.hiddenBelow(x, z)) continue;
        if (!inView(x, y, z, kind.reach)) continue;
        if (away2 > furthest2) kind.list[--end] = i;
        else kind.list[count++] = i;
      }
    }
    fill(kind.farMesh, kind, kind.list, count);
    if (!kind.furthestMesh) return count;
    fill(kind.furthestMesh, kind, kind.list.subarray(end), kind.list.length - end);
    return count + kind.list.length - end;
  }

  /**
   * Refills a kind that comes in patches with the items within `near` of the camera, working out
   * the patches that have come into reach and letting go of those left well behind.
   */
  function refillPatches(kind) {
    const { mesh, near, patches, grown } = kind;
    const near2 = near * near;
    const matrices = mesh.instanceMatrix.array;
    const colors = mesh.instanceColor.array;
    const room = mesh.instanceMatrix.count;
    let count = 0;
    box.makeEmpty();
    for (const patch of patches.near(eye.x, eye.z, near)) {
      if (!grown.has(patch)) grown.set(patch, kind.grow(patch));
      const items = grown.get(patch);
      for (let i = 0; i < items.matrices.length / 16 && count < room; i++) {
        const dx = items.matrices[i * 16 + 12] - eye.x;
        const dz = items.matrices[i * 16 + 14] - eye.z;
        if (dx * dx + dz * dz > near2) continue;
        if (!inView(items.matrices[i * 16 + 12], items.matrices[i * 16 + 13], items.matrices[i * 16 + 14], kind.reach))
          continue;
        for (let k = 0; k < 16; k++) matrices[count * 16 + k] = items.matrices[i * 16 + k];
        for (let k = 0; k < 3; k++) colors[count * 3 + k] = items.colors[i * 3 + k];
        box.expandByPoint(corner.fromArray(items.matrices, i * 16 + 12));
        count++;
      }
    }
    for (const patch of grown.keys()) if (!patches.within(patch, eye.x, eye.z, near + KEEP)) grown.delete(patch);
    show(mesh, count, kind.reach);
    return count;
  }

  /** Refills a kind around the camera. Its near and far meshes are always filled for the same spot, so they never overlap. */
  function refillAround(kind) {
    const { filledAt } = kind;
    Object.assign(filledAt, eye);
    filledAt.facing.copy(view.facing);
    filledAt.width = view.width;
    filledAt.density = haze.density;
    let filled = 0;
    if (kind.patches) filled += refillPatches(kind);
    if (kind.nearMeshes.length) filled += refillNear(kind);
    if (kind.farMesh) filled += refillFar(kind);
    return filled;
  }

  /** How much a kind needs refilling: 0 not at all, 1 when its turn comes, 2 before the next frame is drawn. */
  function staleness({ filledAt }) {
    // Going up or down brings what the hills hide into view sooner than going along.
    const moved = Math.max(Math.hypot(eye.x - filledAt.x, eye.z - filledAt.z), Math.abs(eye.y - filledAt.y) * 3.4);
    if (!view.on) return moved > JUMP ? 2 : moved > STEP ? 1 : 0;
    // The cosine of half the angle turned through.
    const turned = Math.abs(view.facing.dot(filledAt.facing));
    if (!(moved < ROOM) || turned < COS_TURNED || view.width !== filledAt.width) return 2;
    if (moved > STEP || turned < COS_DUE) return 1;
    // The haze thins as the weather clears, and more is seen through it.
    return haze.density < filledAt.density * 0.97 || haze.density > filledAt.density * 1.2 ? 1 : 0;
  }

  /**
   * Fills what a kind casts into one of the sun's shadow maps (see shadows.js) with whatever of it
   * stands in the map, give or take the room there is, and is near enough to the camera to be drawn
   * itself. Returns how many that is.
   */
  function refillShadows(kind, map) {
    const { middle, x: across, y: up, half, tall, reach } = map;
    const meshes = kind.casting[map.level];
    const range2 = kind.casts * kind.casts;
    const reach2 = (reach + map.room) ** 2;
    const margin = map.room + kind.reach;
    const counts = meshes.map(() => 0);
    // One plain shape casts for every shape of the kind, or each shape for itself.
    const each = kind.shapes && meshes.length > 1;
    const lists = each ? kind.scratch : [kind.list];
    forEachNear(kind, middle.x, middle.z, reach + map.room, i => {
      const dx = kind.matrices[i * 16 + 12] - middle.x;
      const dy = kind.matrices[i * 16 + 13] - middle.y;
      const dz = kind.matrices[i * 16 + 14] - middle.z;
      if (dx * dx + dz * dz > reach2) return;
      if (Math.abs(dx * across.x + dy * across.y + dz * across.z) > half + margin) return;
      if (Math.abs(dx * up.x + dy * up.y + dz * up.z) > tall + margin) return;
      if ((kind.xz[i * 2] - eye.x) ** 2 + (kind.xz[i * 2 + 1] - eye.z) ** 2 > range2) return;
      const shape = each ? kind.shapes[i] : 0;
      lists[shape][counts[shape]++] = i;
    });
    meshes.forEach((mesh, shape) => {
      makeRoom(mesh, counts[shape]);
      fill(mesh, kind, lists[shape], counts[shape]);
    });
    return counts.reduce((sum, count) => sum + count, 0);
  }

  /**
   * Keeps what casts into `map` filled in as the map moves and turns: once it has used up half of the
   * room it was filled with its kinds are refilled in turn, a share of them a frame, and all that are
   * left at once if it gets to the end of it. `filled` is how many items have been filled in this frame; returns how many have been now.
   */
  function shade(map, filled) {
    const from = (shading[map.level] ??= {
      middle: new THREE.Vector3(Infinity, 0, 0),
      z: new THREE.Vector3(),
      tall: 0,
      waiting: [],
    });
    const { waiting } = from;
    const moved = from.middle.distanceTo(map.middle);
    // How far the sun's turning has moved what stands at the map's edge.
    const turned = Math.acos(Math.min(1, from.z.dot(map.z))) * map.reach;
    const used = moved + turned;
    const gone = !(used < map.room) || from.tall !== map.tall;
    if (gone || used > map.room / 2) {
      while (waiting.length && !gone) refillShadows(waiting.pop(), map);
      waiting.length = 0;
      for (const kind of kinds) if (kind.casting[map.level]) waiting.push(kind);
      from.middle.copy(map.middle);
      from.z.copy(map.z);
      from.tall = map.tall;
    }
    while (waiting.length && (gone || filled < SHADOW_SHARE)) filled += refillShadows(waiting.pop(), map) + 20;
    return filled;
  }

  return {
    /**
     * Adds a kind of scenery. `items` are { matrix, color?, shape? }; `geometry` is one
     * shape, or a list of them that `shape` picks from. Items of one shape can come packed
     * instead, as `matrices`, 16 numbers to an item, and `colors`, 3 to an item (if any).
     * `far` is the shape drawn beyond `near` metres from the camera (none: nothing is), with
     * `furthest` in its place beyond FURTHEST metres if it is given, and nothing is drawn beyond
     * `range`. `material` is for the near and far meshes. The kind casts shadows if it is given a
     * `shadow`, a plain shape that casts for every one of its shapes, or if `shadows` is set, when
     * each shape casts its own. Without `plainly` it is not drawn plainer still far off (see `plain`
     * above), which is not worth a mesh of its own where there are few of them.
     */
    add({
      geometry,
      items,
      matrices = null,
      colors: packedColors = null,
      near = 0,
      far = null,
      furthest = null,
      range = SIGHT,
      cell = 175,
      shadow = null,
      shadows = false,
      plainly = true,
      material,
    }) {
      material ??= vertexColorMaterial;
      const count = items ? items.length : matrices.length / 16;
      if (!count) return;
      const shapes = [geometry].flat();
      const perShape = items
        ? shapes.map((_, shape) => items.filter(item => (item.shape ?? 0) === shape).length)
        : [count];
      const kind = {
        near,
        range,
        matrices: matrices ?? new Float32Array(count * 16),
        colors: items ? (items[0].color ? new Float32Array(count * 3) : null) : packedColors,
        shapes: items && shapes.length > 1 ? Uint8Array.from(items, item => item.shape) : null,
        xz: new Float32Array(count * 2),
        // Room to list the items of each shape, and of all shapes together, while refilling.
        scratch: perShape.map(n => new Int32Array(n)),
        list: new Int32Array(count),
        nearMeshes: [],
        // What is drawn far off: squares of it, each with the items in it, and the meshes they are drawn with.
        cells: [],
        farMesh: null,
        furthestMesh: null,
        furthest: FURTHEST,
        // What casts its shadows: the meshes for each of the sun's maps, and how far from the camera they still do.
        casting: [],
        casts: far ? range : near,
        reach: 0,
        filledAt: neverFilled(),
      };
      let maxScale = 0;
      items?.forEach((item, i) => {
        item.matrix.toArray(kind.matrices, i * 16);
        item.color?.toArray(kind.colors, i * 3);
        kind.xz[i * 2] = item.matrix.elements[12];
        kind.xz[i * 2 + 1] = item.matrix.elements[14];
        maxScale = Math.max(maxScale, item.matrix.getMaxScaleOnAxis());
      });
      for (let i = 0; !items && i < count; i++) {
        unpacked.fromArray(matrices, i * 16);
        kind.xz[i * 2] = matrices[i * 16 + 12];
        kind.xz[i * 2 + 1] = matrices[i * 16 + 14];
        maxScale = Math.max(maxScale, unpacked.getMaxScaleOnAxis());
      }
      for (const shape of shapes) {
        if (!shape.boundingSphere) shape.computeBoundingSphere();
        const { center, radius } = shape.boundingSphere;
        kind.reach = Math.max(kind.reach, (center.length() + radius) * maxScale);
      }

      // Items bucketed by position, for finding those near a point quickly.
      let [minX, minZ, maxX, maxZ] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < count; i++) {
        minX = Math.min(minX, kind.xz[i * 2]);
        maxX = Math.max(maxX, kind.xz[i * 2]);
        minZ = Math.min(minZ, kind.xz[i * 2 + 1]);
        maxZ = Math.max(maxZ, kind.xz[i * 2 + 1]);
      }
      const columns = Math.floor((maxX - minX) / LOOKUP) + 1;
      const rows = Math.floor((maxZ - minZ) / LOOKUP) + 1;
      const cellOf = i =>
        Math.floor((kind.xz[i * 2 + 1] - minZ) / LOOKUP) * columns + Math.floor((kind.xz[i * 2] - minX) / LOOKUP);
      // The items of cell k are order[starts[k]] up to order[starts[k + 1]].
      const starts = new Int32Array(columns * rows + 1);
      for (let i = 0; i < count; i++) starts[cellOf(i) + 1]++;
      for (let k = 0; k < columns * rows; k++) starts[k + 1] += starts[k];
      const order = new Int32Array(count);
      const next = starts.slice(0, -1);
      for (let i = 0; i < count; i++) order[next[cellOf(i)]++] = i;
      kind.lookup = { x: minX, z: minZ, columns, rows, starts, order };

      const colors = Boolean(kind.colors);
      if (near > 0) {
        kind.nearMeshes = shapes.map((shape, index) => {
          const mesh = emptyMesh(shareCorners(shape, material), material, nearCapacity(kind, index), colors);
          mesh.receiveShadow = true;
          parent.add(mesh);
          return mesh;
        });
      }
      if (far) {
        const cells = new Map();
        for (let i = 0; i < count; i++) {
          const key = `${Math.floor(kind.xz[i * 2] / cell)},${Math.floor(kind.xz[i * 2 + 1] / cell)}`;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(i);
        }
        for (const [key, list] of cells) {
          const [cx, cz] = key.split(',').map(Number);
          const bounds = { x0: cx * cell, x1: (cx + 1) * cell, z0: cz * cell, z1: (cz + 1) * cell };
          box.makeEmpty();
          for (const i of list) box.expandByPoint(corner.fromArray(kind.matrices, i * 16 + 12));
          const sphere = box.getBoundingSphere(new THREE.Sphere());
          sphere.radius += kind.reach;
          kind.cells.push({ ...bounds, items: Int32Array.from(list), sphere });
        }
        kind.farMesh = emptyMesh(shareCorners(far, material), material, count, colors);
        kind.farMesh.receiveShadow = true;
        parent.add(kind.farMesh);
        if (!furthest && plainly && range > plain) {
          furthest = plainer(far);
          kind.furthest = plain;
        }
        if (furthest) {
          kind.furthestMesh = emptyMesh(shareCorners(furthest, material), material, count, colors);
          kind.furthestMesh.receiveShadow = true;
          parent.add(kind.furthestMesh);
        }
      }
      if (shadow || shadows) {
        const own = shadow ? [shadow] : shapes;
        const plainest = furthest ?? shadow ?? far;
        kind.casting = [own, own, far ? [plainest] : null].map((casters, level) =>
          casters?.map(shape => {
            const mesh = emptyMesh(shape, vertexColorMaterial, 0, false);
            mesh.castShadow = true;
            mesh.layers.set(SHADOW_LAYER + level);
            parent.add(mesh);
            return mesh;
          }),
        );
      }
      kinds.push(kind);
      // One added once the scenery is in use (see world/later.js) is filled in at the next update.
      shading.forEach(({ waiting }, level) => kind.casting[level] && waiting.push(kind));
    },

    /**
     * Adds a kind that comes in patches, drawn within `near` of the camera and casting no shadows.
     * There are `count` patches; `where(index)` gives the middle and radius of one, and `grow(index)`
     * its items, packed as `matrices` and `colors`, which is only called when the camera comes near
     * it. No more than `most` items lie within `near` of any one point, and none is scaled up by
     * more than `scale`.
     */
    addPatches({ geometry, material, near, count, most, scale, where, grow }) {
      if (!count) return;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const { center, radius } = geometry.boundingSphere;
      const mesh = emptyMesh(shareCorners(geometry, material), material, most, true);
      mesh.receiveShadow = true;
      parent.add(mesh);
      kinds.push({
        near,
        range: Infinity,
        patches: patchLookup(count, where),
        grow,
        grown: new Map(),
        mesh,
        reach: (center.length() + radius) * scale,
        nearMeshes: [],
        cells: [],
        casting: [],
        filledAt: neverFilled(),
      });
    },

    /**
     * `position` is where the view is from and `maps` the sun's shadow maps to be filled (see shadows.js). Given
     * the `camera`, only what is in its view, and in the room round it, is filled in.
     */
    update(position, maps, camera = null) {
      Object.assign(eye, { x: position.x, y: position.y ?? 0, z: position.z });
      view.on = Boolean(camera);
      if (camera) {
        hills.lookOver(eye);
        view.facing.copy(camera.quaternion);
        basis.makeRotationFromQuaternion(view.facing).extractBasis(right, above, back);
        view.width = 1 / camera.projectionMatrix.elements[0];
        view.height = 1 / camera.projectionMatrix.elements[5];
      }
      const count = kinds.length;
      for (const kind of kinds) if (staleness(kind) === 2) refillAround(kind);
      // Those that are due take turns, starting after the last one refilled.
      for (let n = 0, filled = 0, first = turn; n < count && filled < SHARE; n++) {
        const index = (first + n) % count;
        if (staleness(kinds[index]) === 0) continue;
        filled += refillAround(kinds[index]);
        turn = index + 1;
      }
      let shaded = 0;
      if (maps) for (const map of maps) shaded = shade(map, shaded);
    },
  };
}
