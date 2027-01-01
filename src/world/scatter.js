// Scattered scenery (trees, rocks, bushes, flowers, fence posts) as instanced meshes,
// arranged so that the cost of drawing it depends on what the camera sees rather than on
// how big the world is:
// - Within `near` metres of the camera each kind is drawn in full, from one mesh per shape.
// - Beyond that, a `far` shape is drawn instead (or nothing, for small things), from one mesh
//   too, out to `range`, and a plainer one still, `furthest`, beyond FURTHEST metres. A `mid` shape
//   can stand between the near one and the far one.
// - Nothing is seen to change shape: over a stretch before each of those distances both shapes are
//   drawn, from a mesh that has the two of them in it: the leaves of the plainer one grow and then those of
//   the other dwindle, each where it is, and slowly, so that no leaf can be seen to change. Nor is anything
//   seen to start: what is drawn no further than some distance grows out of the ground on its way in from
//   there. Both go by how far off each thing is as the frame is drawn (see changing), so they are smooth
//   however seldom the meshes are filled.
// - The meshes hold only what is in the camera's view, with room to spare all round, and are
//   filled again once the camera has used up some of that room by moving or turning. Whatever
//   the camera does, a mesh is never drawn past the room it was filled with, so nothing is
//   missing at the edge of the picture. What stays in a mesh stays where it is in it, so only what
//   has come into it is sent to the graphics card. What is too far off to be seen at all, or lost in the
//   haze, or behind a hill is left out too.
// - Shadows come from separate meshes, some for each of the sun's shadow maps (see shadows.js),
//   holding only what stands in it, and the meshes that are seen cast none. A kind's shadows can
//   come from a plainer shape than it is drawn with, and it is the same one however far off it is
//   until long after the change could be seen, so a tree's shadow doesn't change when the tree does.
//   What grows as the camera comes nearer has a shadow that grows with it.
// - A kind there is a great deal of, and which is only drawn near the camera, can be added
//   as patches instead: the items of each are only worked out when the camera comes near it
//   and are let go of when it has gone, so it costs nothing to have more of them far away.
import * as THREE from 'three';
import { runToEnd } from '../core/slices.js';
import { vertexColorMaterial } from './build.js';
import { hiddenBelow, lookOverHills } from './hills.js';
import { SIGHT, haze, lostInHaze } from './sight.js';

/**
 * The shadow-only meshes are on layers of their own, from this one on, one for each of the sun's shadow
 * maps, which the main camera doesn't see. Three.js asks the main camera about the shadows too, so the
 * camera is shown a map's layer while it is drawn (see castShadows in shadows.js).
 */
export const SHADOW_LAYER = 1;

/** How far the camera moves before the meshes around it are due to be refilled. */
const STEP = 5;
/** What is drawn only close by is refilled sooner: once the camera has moved this share of how far off it is drawn. */
const NEAR_ROOM = 0.08;
/** What casts shadows is refilled, when it is due, until this many items have been filled in in one frame, the near map's first. */
const SHADOW_SHARE = 400;
/** Without a view to keep to, kinds are refilled at once when the camera has jumped this far. */
const JUMP = 4 * STEP;
/**
 * The room round the view that the meshes are filled with: what would come into it if the camera
 * moved this far, in metres, or turned this far, in radians. Half way there a kind is due to be
 * refilled, when its turn comes; past it, it is refilled at once.
 */
export const ROOM = 2 * STEP;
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
/** And is worked out this far before it is, a few at a time: for so many milliseconds a frame, and one at least. */
const AHEAD = 12;
const GROWING = 1;
/**
 * One shape gives way to the next over this share of how far off that is, within these bounds in metres. It is
 * long because a plain shape has few leaves and each of them is large: over a short stretch one can be seen to
 * grow. And it costs little, as the nearer shape would be drawn there anyway.
 */
const CROSSING = { share: 0.45, least: 5, most: 32 };
/** What is drawn no further than some distance starts to dwindle at this share of it. */
const DWINDLES = { near: 0.7, far: 0.8 };

/** How many corners of a shape are gone through in one slice, while it is made ready to be drawn. */
const CORNERS = 3000;

/** The shapes shareCorners has worked out, by the shape each is of: those that keep which way corners face, and those that don't. */
const sharing = [new WeakMap(), new WeakMap()];

/** True if `material` goes by the slope of each face instead of which way its corners face (see shading.js). */
const bySlope = material => Boolean(material?.flatShading && 'MANY_CORNERS' in (material.defines ?? {}));

/**
 * `geometry` with the corners its triangles have in common kept once, so the graphics chip works each
 * of them out once for each tree or stone rather than for every triangle that meets there. Which way a
 * corner faces is let go of when `material` goes by the slope of each face instead (see shading.js).
 * Worked out a slice at a time (see core/slices.js).
 */
export function* shareCorners(geometry, material) {
  const flat = bySlope(material);
  const worked = sharing[Number(flat)];
  if (!worked.has(geometry)) worked.set(geometry, yield* withSharedCorners(geometry, flat));
  return worked.get(geometry);
}

function* withSharedCorners(geometry, flat) {
  if (geometry.index || geometry.groups.length) return geometry;
  const attributes = Object.entries(geometry.attributes).filter(([name]) => !(flat && name === 'normal'));
  const { count } = geometry.attributes.position;
  const kept = [];
  const index = new Uint16Array(count);
  // The corners kept so far, by a number made from where each is: those with the same one are a chain.
  const at = geometry.attributes.position.array;
  const chains = new Map();
  const next = [];
  const alike = (i, j) => {
    for (const [, { array, itemSize }] of attributes)
      for (let k = 0; k < itemSize; k++) if (array[i * itemSize + k] !== array[j * itemSize + k]) return false;
    return true;
  };
  for (let i = 0; i < count; i++) {
    if (i % CORNERS === CORNERS - 1) yield 'corners';
    const [x, y, z] = [at[i * 3] * 8192, at[i * 3 + 1] * 8192, at[i * 3 + 2] * 8192];
    const key = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
    let place = chains.get(key) ?? -1;
    while (place !== -1 && !alike(i, kept[place])) place = next[place];
    if (place === -1) {
      place = kept.length;
      kept.push(i);
      next.push(chains.get(key) ?? -1);
      chains.set(key, place);
    }
    index[i] = place;
  }
  yield 'corners';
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

/** The shapes outlineOf has made, by the shape each is of. */
const outlines = new WeakMap();

/** `geometry` with nothing but where its corners are, all that a shadow takes: so many more triangles share theirs. Worked out a slice at a time. */
function* outlineOf(geometry) {
  if (!outlines.has(geometry)) {
    const bare = new THREE.BufferGeometry();
    bare.setAttribute('position', geometry.attributes.position);
    bare.setIndex(geometry.index);
    bare.boundingSphere = geometry.boundingSphere;
    outlines.set(geometry, yield* shareCorners(bare));
  }
  return outlines.get(geometry);
}

/** Where the camera is, for every material that changes by how far off things are: one of them, as there is one camera. */
const EYE = { value: new THREE.Vector2() };
const changingOnes = new WeakMap();

/**
 * `material` for things that change between `from` and `to` metres from the camera: they dwindle to
 * nothing, or, if they are `crossing`, one shape gives way to another, face by face, of the two that the
 * geometry then has in it (see bothShapes). No dot of the picture is left out for it, which would show as
 * grain and keep the graphics chip from telling what is hidden behind what. Given back as it is if it makes things dwindle already (see foliageMaterial in detail.js) or places its own points.
 */
function changing(material, from, to, crossing = false) {
  if (!crossing && ('GRASS_RANGE' in (material.defines ?? {}) || material.isShaderMaterial)) return material;
  if (!changingOnes.has(material)) changingOnes.set(material, new Map());
  const made = changingOnes.get(material);
  const key = `${from}|${to}|${crossing}`;
  if (made.has(key)) return made.get(key);
  const copy = material.clone();
  // Which material it is of tells its shader apart from those of others, and is shared by all its copies.
  copy.defines = { ...material.defines, [crossing ? 'CROSSING' : 'DWINDLING']: material.id };
  const span = { value: new THREE.Vector2(from, to) };
  copy.onBeforeCompile = (shader, renderer) => {
    material.onBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, { scatterEye: EYE, scatterSpan: span });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CHANGING_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${CHANGING_VERTEX}`);
  };
  made.set(key, copy);
  return copy;
}

const CHANGING_PARS = /* glsl */ `
  uniform vec2 scatterEye;
  uniform vec2 scatterSpan;
  #ifdef CROSSING
    // What a corner shrinks towards, and when it has its turn: from 0 to 1 for a leaf, 1 for wood, and 2 more for the next shape's.
    attribute vec4 face;
  #endif
`;

const CHANGING_VERTEX = /* glsl */ `
  #ifdef USE_INSTANCING
    float away = distance( instanceMatrix[ 3 ].xz, scatterEye );
    #ifdef CROSSING
      float changed = clamp( ( away - scatterSpan.x ) / ( scatterSpan.y - scatterSpan.x ), 0.0, 1.0 );
      // The next shape is whole before the last faces of this one have gone, so there is never a hole to see through.
      float comes = step( 1.5, face.w );
      float own = face.w - 2.0 * comes;
      float wood = step( 0.99, own );
      // Each takes half of the stretch, so that it changes slowly, and all but together.
      float turn = mix( 0.45, 0.5, wood ) * ( 1.0 - comes ) + 0.05 * own * ( 1.0 - wood );
      float turned = clamp( ( changed - turn ) / 0.5, 0.0, 1.0 );
      float left = mix( 1.0 - turned, turned, comes );
      // It goes by how much of the picture it takes up, which then changes by nearly as much in each metre: a leaf gets
      // smaller both ways at once, and wood only thinner. The last of a leaf goes a little slower, or it winks out.
      transformed = mix( face.xyz, transformed, mix( pow( left, 0.7 ), left, wood ) );
    #else
      transformed *= sqrt( clamp( ( scatterSpan.y - away ) / ( scatterSpan.y - scatterSpan.x ), 0.0, 1.0 ) );
    #endif
  #endif
`;

/** What the scenery's shadows are drawn with: how far off things are is all that is kept of them. */
const casting = new THREE.MeshDepthMaterial();

/** What is known of the corners `whose` of `geometry` (see Shape in trees.js), for a shape made of them. */
function userDataOf({ userData }, whose) {
  const { loose, hearts } = userData;
  return {
    ...userData,
    ...(loose && { loose: Uint8Array.from(whose, i => loose[i]) }),
    ...(hearts && {
      hearts: Float32Array.from({ length: whose.length * 3 }, (_, n) => hearts[whose[Math.floor(n / 3)] * 3 + (n % 3)]),
    }),
  };
}

/** The shapes bothShapes has made, by the nearer of the two and then by the further one: with which way corners face, and without. Each is forgotten with either of them. */
const pairs = [new WeakMap(), new WeakMap()];

/**
 * Two shapes in one, for what is changing from `geometry` to `next`: each corner knows its `face` (see
 * changing). `flat` leaves out which way corners face. No corners are shared in it (see shareCorners):
 * next to none could be, as each leaf has a `face` of its own, and looking for them takes long.
 * Made a slice at a time.
 */
function* bothShapes(geometry, next, flat = false) {
  const known = pairs[Number(flat)];
  if (!known.has(geometry)) known.set(geometry, new WeakMap());
  const made = known.get(geometry);
  if (made.has(next)) return made.get(next);
  const both = [geometry, next].map(shape => (shape.index ? shape.toNonIndexed() : shape));
  const counts = both.map(shape => shape.attributes.position.count);
  const pair = new THREE.BufferGeometry();
  for (const [name, { itemSize }] of Object.entries(both[0].attributes)) {
    if (flat && name === 'normal') continue;
    const values = new Float32Array((counts[0] + counts[1]) * itemSize);
    for (const [k, { attributes }] of both.entries()) {
      const from = attributes[name];
      for (let i = 0; from && i < from.count; i++) {
        if (i % CORNERS === CORNERS - 1) yield 'both shapes';
        for (let c = 0; c < itemSize; c++) values[(k * counts[0] + i) * itemSize + c] = from.getComponent(i, c);
      }
    }
    yield 'both shapes';
    pair.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
  }
  const at = pair.attributes.position.array;
  const faces = new Float32Array((counts[0] + counts[1]) * 4);
  const { tinted } = pair.attributes;
  for (let i = 0; i < counts[0] + counts[1]; i++) {
    if (i % CORNERS === CORNERS - 1) yield 'both shapes';
    const first = i - (i % 3);
    const second = Number(i >= counts[0]);
    const k = i - second * counts[0];
    // The wood of a tree thins to nothing, each stem and bough along its own middle, or bits of it would hang in
    // the air: whatever takes no tint, but for the leaves that are painted (see Shape in trees.js).
    const { loose, hearts } = both[second].userData;
    const wood = tinted?.array[i] === 0 && !loose?.[k];
    for (let c = 0; c < 3; c++) {
      if (!wood) faces[i * 4 + c] = (at[first * 3 + c] + at[first * 3 + 3 + c] + at[first * 3 + 6 + c]) / 3;
      else faces[i * 4 + c] = hearts ? hearts[k * 3 + c] : c === 1 ? at[i * 3 + 1] : 0;
    }
    // Leaves have their turns in no order, so that a crown changes all over at once.
    faces[i * 4 + 3] = (wood ? 1 : ((first / 3) * 0.618034) % 0.98) + second * 2;
  }
  pair.setAttribute('face', new THREE.BufferAttribute(faces, 4));
  pair.computeBoundingSphere();
  made.set(next, pair);
  return pair;
}

/** An instanced mesh with room for `capacity` instances, starting empty. */
function emptyMesh(geometry, material, capacity, colors) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity));
  if (colors) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, capacity) * 3), 3);
  mesh.count = 0;
  mesh.visible = false;
  return mesh;
}

/** Called for an attribute once it is on the graphics card: nothing of it waits to be sent any longer. */
function sentWhole() {
  this.clearUpdateRanges();
}

/** Gives what casts shadows room for `count` instances, and as many again, if it has too little. */
function makeRoom(caster, count) {
  const { mesh, places } = caster;
  if (count <= places.length) return;
  // Lets go of the old ones on the graphics card.
  mesh.dispose();
  const room = count * 2;
  mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(room * 16), 16);
  // The first time all of it is sent, and three.js would send again what was put in it before that.
  mesh.instanceMatrix.onUpload(sentWhole);
  mesh.count = 0;
  caster.places = new Int32Array(room);
}

const box = new THREE.Box3();
const corner = new THREE.Vector3();
const unpacked = new THREE.Matrix4();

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

/** Room to work in while a mesh is filled, shared by all of them: which items are wanted, and which places in it are spare or have changed. */
const work = { turn: 0, wanted: new Int32Array(0), spare: new Int32Array(0), changed: new Int32Array(0) };
function roomFor(count) {
  if (work.wanted.length >= count) return;
  Object.assign(work, { turn: 0, wanted: new Int32Array(count) });
  Object.assign(work, { spare: new Int32Array(count), changed: new Int32Array(count) });
}
/**
 * Changed places this close together are sent to the graphics card in one go, as each go costs as much as sending
 * a good many places does, and no more than this many goes wait to be sent.
 */
const TOGETHER = 128;
const WAITING = 24;

/**
 * Fills a mesh with the items listed in `filling.list`: those it holds already stay in the places they
 * have, the new ones take the places of those that have gone, and only the places that changed are sent.
 */
function keepUp(filling, kind) {
  const { mesh, list, places } = filling;
  const count = Math.min(filling.count, places.length);
  mesh.visible = count > 0;
  if (count === 0 && mesh.count === 0) return;
  const { matrices, colors } = kind;
  const [intoMatrices, intoColors] = [mesh.instanceMatrix.array, mesh.instanceColor?.array];
  const { wanted, spare, changed } = work;
  const turn = ++work.turn;
  let [x0, y0, z0, x1, y1, z1] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let n = 0; n < count; n++) {
    const i = list[n];
    wanted[i] = turn;
    const [x, y, z] = [matrices[i * 16 + 12], matrices[i * 16 + 13], matrices[i * 16 + 14]];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  let [free, taken, end, moved] = [0, 0, mesh.count, 0];
  const put = (place, i) => {
    places[place] = i;
    for (let k = 0; k < 16; k++) intoMatrices[place * 16 + k] = matrices[i * 16 + k];
    if (intoColors) for (let k = 0; k < 3; k++) intoColors[place * 3 + k] = colors[i * 3 + k];
    changed[moved++] = place;
  };
  for (let place = 0; place < mesh.count; place++) {
    if (wanted[places[place]] === turn) wanted[places[place]] = 0;
    else {
      places[place] = -1;
      spare[free++] = place;
    }
  }
  for (let n = 0; n < count; n++) {
    if (wanted[list[n]] === turn) put(taken < free ? spare[taken++] : end++, list[n]);
  }
  // Fewer have come than gone: the last ones move into the places left empty.
  for (; taken < free && spare[taken] < count; taken++) {
    do end--;
    while (places[end] < 0);
    put(spare[taken], places[end]);
  }
  mesh.count = count;
  mesh.boundingSphere ??= new THREE.Sphere();
  box.min.set(x0, y0, z0);
  box.max.set(x1, y1, z1);
  box.getBoundingSphere(mesh.boundingSphere).radius += kind.reach;
  if (!moved) return;
  const { instanceMatrix, instanceColor } = mesh;
  changed.subarray(0, moved).sort();
  const send = (first, last) => {
    // What waits is kept until it is sent, as a mesh that isn't in the picture may be filled again before it is drawn.
    for (const attribute of [instanceMatrix, instanceColor]) {
      if (!attribute) continue;
      if (attribute.updateRanges.length >= WAITING) {
        attribute.clearUpdateRanges();
        [first, last] = [0, places.length - 1];
      }
      attribute.addUpdateRange(first * attribute.itemSize, (last - first + 1) * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  };
  const gap = Math.max(TOGETHER, count >> 2);
  let first = changed[0];
  for (let k = 1; k < moved; k++) {
    if (changed[k] - changed[k - 1] <= gap) continue;
    send(first, changed[k - 1]);
    first = changed[k];
  }
  send(first, changed[moved - 1]);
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
 * The most items of one shape (or of them all, without one) that can be within `radius` of the camera,
 * wherever it is: the most in any block of lookup cells as wide as that circle, plus a cell on each side.
 */
function capacityWithin(kind, radius, shape = null) {
  const { columns, rows, starts, order } = kind.lookup;
  // Running totals over the grid, so any block of cells can be summed at once.
  const total = new Int32Array((columns + 1) * (rows + 1));
  const at = (c, r) => r * (columns + 1) + c;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const cell = r * columns + c;
      let here = 0;
      for (let k = starts[cell]; k < starts[cell + 1]; k++)
        if (shape === null || (kind.shapes?.[order[k]] ?? 0) === shape) here++;
      total[at(c + 1, r + 1)] = here + total[at(c, r + 1)] + total[at(c + 1, r)] - total[at(c, r)];
    }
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
const neverFilled = () => ({
  x: Infinity,
  y: 0,
  z: Infinity,
  facing: new THREE.Quaternion(),
  width: 0,
  density: 0,
  gone: 0,
  spun: 0,
});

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
  plain.userData = userDataOf(
    geometry,
    kept.flatMap(({ i }) => [i, i + 1, i + 2]),
  );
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
  // What goes only into the maps after the near one, which aren't drawn every frame, is kept out of the scene, or every frame would look through it.
  const offstage = [new THREE.Group(), new THREE.Group()];
  // The kind whose turn to be refilled comes next.
  let turn = 0;
  // Where the camera is, and its view: which way is right, up and back, and half its width and
  // height a metre ahead. Without a view, everything around the camera is filled in.
  const eye = { x: Infinity, y: 0, z: Infinity };
  // How far the camera has gone in all, and turned, which says at a glance that a kind can't be due yet.
  const way = { gone: 0, spun: 0, x: 0, y: 0, z: 0, facing: new THREE.Quaternion() };
  const view = { on: false, width: 1, height: 1, facing: new THREE.Quaternion() };
  const [right, above, back] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const basis = new THREE.Matrix4();

  /** True if any of what lies within `radius` of (x, y, z) is in the camera's view or the room round it, `spare` metres of it. */
  function inView(x, y, z, radius, spare = ROOM) {
    if (!view.on) return true;
    const [dx, dy, dz] = [x - eye.x, y - eye.y, z - eye.z];
    const room = radius + spare + Math.sqrt(dx * dx + dy * dy + dz * dz) * TURN_ROOM;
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

  /** Lists what is within `near` metres in the meshes of its own shape, or in those of what is changing from it. */
  function listNear(kind) {
    const { near, room, matrices, shapes, tiers, crossings } = kind;
    const near2 = near * near;
    const whole = crossings.length ? crossings[0].from - room : near;
    const whole2 = whole * whole;
    const [plain, crossing] = [tiers[0].fillings, crossings[0]?.fillings];
    forEachNear(kind, eye.x, eye.z, near, i => {
      const dx = kind.xz[i * 2] - eye.x;
      const dz = kind.xz[i * 2 + 1] - eye.z;
      const away2 = dx * dx + dz * dz;
      if (away2 > near2) return;
      if (!inView(matrices[i * 16 + 12], matrices[i * 16 + 13], matrices[i * 16 + 14], kind.reach, room)) return;
      const filling = (away2 <= whole2 ? plain : crossing)[shapes ? shapes[i] : 0];
      filling.list[filling.count++] = i;
    });
  }

  /**
   * Lists what is in the view beyond the near circle in the meshes of the plainer shapes, leaving
   * out the cells out of range and those lost in the haze (see lostInHaze in sight.js) and what the
   * hills hide (see hills.js), wherever in its room the camera goes.
   */
  function listFar(kind) {
    const { near, room, matrices, tiers, crossings } = kind;
    const near2 = near * near;
    const first = near > 0 ? 1 : 0;
    const range = Math.min(kind.range, SIGHT);
    // By the circle and not by whole cells, where there is one: past it things have dwindled to nothing.
    const range2 = range < SIGHT ? range * range : Infinity;
    for (const cell of kind.cells) {
      if (cellDistance(cell, eye.x, eye.z) >= range || cellReach(cell, eye.x, eye.z) < near) continue;
      const { center, radius } = cell.sphere;
      if (!inView(center.x, center.y, center.z, radius, room)) continue;
      const away = Math.hypot(center.x - eye.x, center.y - eye.y, center.z - eye.z);
      if (lostInHaze(cell.sphere, view.on ? room + away * TURN_ROOM : 0)) continue;
      for (const i of cell.items) {
        const [x, y, z] = [matrices[i * 16 + 12], matrices[i * 16 + 13], matrices[i * 16 + 14]];
        const away2 = (x - eye.x) ** 2 + (z - eye.z) ** 2;
        if ((near > 0 && away2 <= near2) || away2 > range2) continue;
        if (view.on && y + kind.reach < hills.hiddenBelow(x, z)) continue;
        if (!inView(x, y, z, kind.reach, room)) continue;
        let tier = first;
        while (tier < crossings.length && away2 > crossings[tier].until2) tier++;
        const crossing = tier < crossings.length && away2 > crossings[tier].whole2;
        const [filling] = (crossing ? crossings : tiers)[tier].fillings;
        filling.list[filling.count++] = i;
      }
    }
  }

  /**
   * Refills a kind that comes in patches with the items within `near` of the camera, working out
   * the patches that have come into reach and letting go of those left well behind.
   */
  function refillPatches(kind) {
    const { mesh, near, room, patches, grown, reach } = kind;
    const near2 = near * near;
    const matrices = mesh.instanceMatrix.array;
    const colors = mesh.instanceColor.array;
    const capacity = mesh.instanceMatrix.count;
    let count = 0;
    box.makeEmpty();
    kind.awaited.length = 0;
    for (const patch of patches.near(eye.x, eye.z, near + AHEAD)) {
      // Only what is drawn already is worked out here and now: the rest comes a little at a time (see growAhead).
      if (!grown.has(patch)) {
        if (!patches.within(patch, eye.x, eye.z, near)) {
          kind.awaited.push(patch);
          continue;
        }
        grown.set(patch, kind.grow(patch));
      }
      const items = grown.get(patch);
      for (let i = 0; i < items.matrices.length / 16 && count < capacity; i++) {
        const dx = items.matrices[i * 16 + 12] - eye.x;
        const dz = items.matrices[i * 16 + 14] - eye.z;
        if (dx * dx + dz * dz > near2) continue;
        if (!inView(items.matrices[i * 16 + 12], items.matrices[i * 16 + 13], items.matrices[i * 16 + 14], reach, room))
          continue;
        for (let k = 0; k < 16; k++) matrices[count * 16 + k] = items.matrices[i * 16 + k];
        for (let k = 0; k < 3; k++) colors[count * 3 + k] = items.colors[i * 3 + k];
        box.expandByPoint(corner.fromArray(items.matrices, i * 16 + 12));
        count++;
      }
    }
    for (const patch of grown.keys()) if (!patches.within(patch, eye.x, eye.z, near + KEEP)) grown.delete(patch);
    show(mesh, count, reach);
    return count;
  }

  /** Works out the next of the patches the camera is coming near, before any of them is drawn. */
  function growAhead() {
    const from = performance.now();
    for (const kind of kinds) {
      while (kind.awaited?.length) {
        const patch = kind.awaited.pop();
        if (!kind.grown.has(patch)) kind.grown.set(patch, kind.grow(patch));
        if (performance.now() - from > GROWING) return;
      }
    }
  }

  /** Refills a kind around the camera. All its meshes are filled for the same spot, so each thing is in one of them. */
  function refillAround(kind) {
    const { filledAt } = kind;
    Object.assign(filledAt, eye);
    filledAt.facing.copy(view.facing);
    filledAt.width = view.width;
    filledAt.density = haze.density;
    filledAt.gone = way.gone;
    filledAt.spun = way.spun;
    if (kind.patches) return refillPatches(kind);
    roomFor(kind.xz.length / 2);
    for (const filling of kind.fillings) filling.count = 0;
    if (kind.near > 0) listNear(kind);
    if (kind.cells.length) listFar(kind);
    let filled = 0;
    for (const filling of kind.fillings) {
      keepUp(filling, kind);
      filled += filling.count;
    }
    return filled;
  }

  /** How much a kind needs refilling: 0 not at all, 1 when its turn comes, 2 before the next frame is drawn. */
  function staleness({ filledAt, room }) {
    // The haze thins as the weather clears, and more is seen through it.
    const cleared = haze.density < filledAt.density * 0.97 || haze.density > filledAt.density * 1.2 ? 1 : 0;
    // The camera can't be further from where it was than all the way it has gone since.
    if (view.on && way.gone - filledAt.gone <= room / 2 && way.spun - filledAt.spun <= TURN / 2) {
      if (view.width === filledAt.width) return cleared;
    }
    // Going up or down brings what the hills hide into view sooner than going along.
    const moved = Math.max(Math.hypot(eye.x - filledAt.x, eye.z - filledAt.z), Math.abs(eye.y - filledAt.y) * 3.4);
    if (!view.on) return moved > JUMP ? 2 : moved > STEP ? 1 : 0;
    // The cosine of half the angle turned through.
    const turned = Math.abs(view.facing.dot(filledAt.facing));
    if (!(moved < room) || turned < COS_TURNED || view.width !== filledAt.width) return 2;
    if (moved > room / 2 || turned < COS_DUE) return 1;
    return cleared;
  }

  /**
   * Fills what a kind casts into one of the sun's shadow maps (see shadows.js) with whatever of it
   * stands in the map, were it `tall`, give or take the room there is, and is near enough to the camera
   * to be drawn itself, or will be before the map has used up its room: by then it is there, dwindled to
   * nothing, and its shadow grows with it. Returns how many that is.
   */
  function refillShadows(kind, map, tall) {
    const { middle, x: across, y: up, half, reach } = map;
    const casters = kind.casting[map.level];
    const range2 = (kind.casts + map.room) ** 2;
    const reach2 = (reach + map.room) ** 2;
    const margin = map.room + kind.reach;
    for (const caster of casters) caster.count = 0;
    // One plain shape casts for every shape of the kind, or each shape for itself.
    const each = kind.shapes && casters.length > 1;
    forEachNear(kind, middle.x, middle.z, reach + map.room, i => {
      const dx = kind.matrices[i * 16 + 12] - middle.x;
      const dy = kind.matrices[i * 16 + 13] - middle.y;
      const dz = kind.matrices[i * 16 + 14] - middle.z;
      if (dx * dx + dz * dz > reach2) return;
      if (Math.abs(dx * across.x + dy * across.y + dz * across.z) > half + margin) return;
      if (Math.abs(dx * up.x + dy * up.y + dz * up.z) > tall + margin) return;
      if ((kind.xz[i * 2] - eye.x) ** 2 + (kind.xz[i * 2 + 1] - eye.z) ** 2 > range2) return;
      const caster = casters[each ? kind.shapes[i] : 0];
      caster.list[caster.count++] = i;
    });
    roomFor(kind.xz.length / 2);
    let filled = 0;
    for (const caster of casters) {
      makeRoom(caster, caster.count);
      keepUp(caster, kind);
      filled += caster.count;
    }
    return filled;
  }

  /** How much of its room `map` has used up since it was at `middle` with the sun at `z`, in metres: by moving, and by how far the sun's turning has moved what stands at its edge. */
  const usedUp = (map, { middle, z }) =>
    middle.distanceTo(map.middle) + Math.acos(Math.min(1, z.dot(map.z))) * map.reach;

  /**
   * Keeps what casts into `map` filled in as the map moves and turns: once it has used up half of the
   * room it was filled with its kinds are refilled in turn, a share of them a frame, and all that are
   * left at once if it is about to get to the end of it. They are filled for a map a notch taller than it
   * is, as a rising sun makes it. `filled` is how many items have been filled in this frame; returns how
   * many have been now.
   */
  function shade(map, filled) {
    const nowhere = () => ({ middle: new THREE.Vector3(Infinity, 0, 0), z: new THREE.Vector3() });
    // Where the map was when what is filled was, and what is still waiting; and how tall it was taken to be.
    const from = (shading[map.level] ??= { filled: nowhere(), before: nowhere(), tall: 0, waiting: [] });
    const { waiting } = from;
    const roomy = Math.min(map.half, map.tall + map.notch);
    const used = usedUp(map, from.filled);
    let gone = !(used < map.room) || map.tall > from.tall;
    if (gone || used > map.room / 2 || roomy > from.tall) {
      // Those left over from the last time are filled for where the map was before that.
      while (waiting.length && !gone) filled += refillShadows(waiting.pop(), map, from.tall) + 20;
      waiting.length = 0;
      for (const kind of kinds) if (kind.casting[map.level]) waiting.push(kind);
      from.before.middle.copy(from.filled.middle);
      from.before.z.copy(from.filled.z);
      from.filled.middle.copy(map.middle);
      from.filled.z.copy(map.z);
      from.tall = roomy;
    }
    if (!waiting.length) return filled;
    // It goes on by a step at a time, and may be drawn as soon as it has.
    gone ||= !(usedUp(map, from.before) + map.step < map.room);
    while (waiting.length && (gone || filled < SHADOW_SHARE))
      filled += refillShadows(waiting.pop(), map, from.tall) + 20;
    // It has all there is to be in it now.
    if (!waiting.length) map.due = true;
    return filled;
  }

  return {
    /**
     * Adds a kind of scenery. `items` are { matrix, color?, shape? }; `geometry` is one
     * shape, or a list of them that `shape` picks from. Items of one shape can come packed
     * instead, as `matrices`, 16 numbers to an item, and `colors`, 3 to an item (if any).
     * `far` is the shape drawn beyond `near` metres from the camera (none: nothing is), with
     * `furthest` in its place beyond FURTHEST metres if it is given, and `mid` in its place as far
     * as `midway`, and nothing is drawn beyond `range`. `material` is for the near and far meshes. The kind casts shadows if it is given a
     * `shadow`, a plain shape that casts for every one of its shapes, or if `shadows` is set, when
     * each shape casts its own. Without `plainly` it is not drawn plainer still far off (see `plain`
     * above), which is not worth a mesh of its own where there are few of them.
     */
    add(kind) {
      runToEnd(this.addSlices(kind));
    },

    /** The same, a slice at a time (see core/slices.js): a kind may have thousands of items, and shapes of thousands of corners. */
    *addSlices({
      geometry,
      items,
      matrices = null,
      colors: packedColors = null,
      near = 0,
      mid = null,
      midway = 0,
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
      yield 'scatter';
      const kind = {
        near,
        range,
        matrices: matrices ?? new Float32Array(count * 16),
        colors: items ? (items[0].color ? new Float32Array(count * 3) : null) : packedColors,
        shapes: items && shapes.length > 1 ? Uint8Array.from(items, item => item.shape) : null,
        xz: new Float32Array(count * 2),
        // How far the camera can go before the meshes must be filled again.
        room: near > 0 ? Math.min(ROOM, near * NEAR_ROOM) : ROOM,
        // Its shapes from the nearest to the plainest, each with the meshes it is drawn with, and what is changing from
        // each to the next. All of those meshes: each with its places, what is in them and what is to be.
        tiers: [],
        crossings: [],
        fillings: [],
        // What is drawn far off, in squares, each with the items in it.
        cells: [],
        // What casts its shadows: the meshes for each of the sun's maps, room to list what goes into them, and how far from the camera they still do.
        casting: [],
        casts: 0,
        reach: 0,
        filledAt: neverFilled(),
      };
      yield 'scatter';
      let maxScale = 0;
      for (let i = 0; items && i < count; i++) {
        if (i % 3000 === 2999) yield 'scatter';
        const item = items[i];
        item.matrix.toArray(kind.matrices, i * 16);
        item.color?.toArray(kind.colors, i * 3);
        kind.xz[i * 2] = item.matrix.elements[12];
        kind.xz[i * 2 + 1] = item.matrix.elements[14];
        maxScale = Math.max(maxScale, item.matrix.getMaxScaleOnAxis());
      }
      yield 'scatter';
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
      yield 'scatter';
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
      yield 'scatter';
      for (let i = 0; i < count; i++) order[next[cellOf(i)]++] = i;
      kind.lookup = { x: minX, z: minZ, columns, rows, starts, order };

      const colors = Boolean(kind.colors);
      if (far) {
        const cells = new Map();
        for (let i = 0; i < count; i++) {
          const key = `${Math.floor(kind.xz[i * 2] / cell)},${Math.floor(kind.xz[i * 2 + 1] / cell)}`;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(i);
        }
        yield 'scatter';
        for (const [key, list] of cells) {
          const [cx, cz] = key.split(',').map(Number);
          const bounds = { x0: cx * cell, x1: (cx + 1) * cell, z0: cz * cell, z1: (cz + 1) * cell };
          box.makeEmpty();
          for (const i of list) box.expandByPoint(corner.fromArray(kind.matrices, i * 16 + 12));
          const sphere = box.getBoundingSphere(new THREE.Sphere());
          sphere.radius += kind.reach;
          kind.cells.push({ ...bounds, items: Int32Array.from(list), sphere });
        }
      }
      // The shapes, and how far each is drawn.
      let furthestFrom = FURTHEST;
      yield 'scatter';
      if (far && !furthest && plainly && range > plain) {
        furthest = plainer(far);
        yield 'scatter';
        furthestFrom = plain;
      }
      const looks = [];
      if (near > 0) looks.push({ shapes, until: near });
      if (far && mid && midway > near) looks.push({ shapes: [mid], until: midway });
      if (far) looks.push({ shapes: [far], until: furthest ? furthestFrom : range });
      if (furthest && far) looks.push({ shapes: [furthest], until: range });
      const end = looks.at(-1)?.until;
      // One shader for what will dwindle further off and what never does, whose stretch is out of sight.
      const whole = changing(material, SIGHT * 2, SIGHT * 3);
      const dwindling = end < SIGHT ? changing(material, end * DWINDLES[far ? 'far' : 'near'], end - kind.room) : whole;
      function* filled(made, look, until) {
        const fillings = [];
        for (const [index, shape] of made.entries()) {
          const capacity = until < SIGHT ? capacityWithin(kind, until, made.length > 1 ? index : null) : count;
          yield 'scatter';
          const mesh = emptyMesh(shape, look, capacity, colors);
          mesh.receiveShadow = true;
          parent.add(mesh);
          fillings.push({ mesh, count: 0, list: new Int32Array(capacity), places: new Int32Array(capacity) });
          yield 'scatter';
        }
        kind.fillings.push(...fillings);
        return fillings;
      }
      for (const [k, { shapes: made, until }] of looks.entries()) {
        const next = looks[k + 1];
        const shared = [];
        for (const shape of made) shared.push(yield* shareCorners(shape, material));
        kind.tiers.push({ fillings: yield* filled(shared, next ? whole : dwindling, until) });
        if (!next) continue;
        const to = until - kind.room;
        const over = Math.min(CROSSING.most, Math.max(CROSSING.least, until * CROSSING.share));
        const from = Math.max(0, to - over);
        const both = [];
        for (const shape of made) both.push(yield* bothShapes(shape, next.shapes[0], bySlope(material)));
        kind.crossings.push({
          from,
          until2: until ** 2,
          whole2: Math.max(0, from - kind.room) ** 2,
          fillings: yield* filled(both, changing(material, from, to, true), until),
        });
      }
      if (shadow || shadows) {
        // Room to list what casts in, for whichever map is being filled.
        const lists = shadow ? [new Int32Array(count)] : perShape.map(n => new Int32Array(n));
        const own = shadow ? [shadow] : shapes;
        const plainest = furthest ?? shadow ?? far;
        // What is only there to cast, and is never drawn itself, casts however far off it is.
        kind.casts = end ?? Infinity;
        const growing =
          end < SIGHT ? changing(casting, end * DWINDLES[far ? 'far' : 'near'], end - kind.room) : undefined;
        for (const [level, made] of [own, own, far ? [plainest] : null].entries()) {
          const casters = made && [];
          for (const [k, shape] of (made ?? []).entries()) {
            const mesh = emptyMesh(yield* outlineOf(shape), vertexColorMaterial, 0, false);
            mesh.customDepthMaterial = growing;
            mesh.castShadow = true;
            mesh.layers.set(SHADOW_LAYER + level);
            (level ? offstage[level - 1] : parent).add(mesh);
            casters.push({ mesh, count: 0, list: lists[k], places: new Int32Array(0) });
          }
          kind.casting.push(casters);
          yield 'scatter';
        }
      }
      kinds.push(kind);
      yield 'scatter';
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
      material ??= vertexColorMaterial;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const { center, radius } = geometry.boundingSphere;
      const room = Math.min(ROOM, near * NEAR_ROOM);
      const look = changing(material, near * DWINDLES.near, near - room);
      const mesh = emptyMesh(runToEnd(shareCorners(geometry, material)), look, most, true);
      mesh.receiveShadow = true;
      parent.add(mesh);
      kinds.push({
        near,
        range: Infinity,
        patches: patchLookup(count, where),
        grow,
        grown: new Map(),
        // Those the camera is coming near, still to be worked out.
        awaited: [],
        mesh,
        room,
        reach: (center.length() + radius) * scale,
        casting: [],
        filledAt: neverFilled(),
      });
    },

    /** What casts into the sun's shadow maps after the near one, which isn't in the scene: for each of them, and for `map`. */
    offstage,
    casters: map => offstage[map.level - 1],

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
        way.gone += Math.max(Math.hypot(eye.x - way.x, eye.z - way.z), Math.abs(eye.y - way.y) * 3.4);
        way.spun += 2.1 * Math.sqrt(Math.max(0, 1 - view.facing.dot(way.facing) ** 2));
        Object.assign(way, eye).facing.copy(view.facing);
      }
      EYE.value.set(eye.x, eye.z);
      const count = kinds.length;
      for (const kind of kinds) if (staleness(kind) === 2) refillAround(kind);
      // Those that are due take turns, starting after the last one refilled.
      for (let n = 0, filled = 0, first = turn; n < count && filled < SHARE; n++) {
        const index = (first + n) % count;
        if (staleness(kinds[index]) === 0) continue;
        filled += refillAround(kinds[index]);
        turn = index + 1;
      }
      growAhead();
      let shaded = 0;
      if (maps) for (const map of maps) shaded = shade(map, shaded);
    },
  };
}
