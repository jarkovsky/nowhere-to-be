// What the loads look like (see core/cargo.js for what they do): one piece of each kind, built
// standing on its own bottom in the middle, across along X and lengthways along Z, and a load laid
// out as one instanced mesh of its pieces, of which as many are shown as there are. A loose load is
// a heap instead, as high as it is full, flat-topped between the sides of what carries it and a
// round mound on the ground, and its pieces are the clumps a shovelful flies as.
import * as THREE from 'three';
import { CROWN, KINDS, arrange } from '../core/cargo.js';
import { valueNoise } from '../core/math.js';
import { fileOf } from './modelled.js';
import { PartsBuilder, profile, vertexColorMaterial } from '../world/build.js';

const RUBBER = '#303a35';
const GLASS = '#4f6f73';
const DARK = '#2a2e33';

/**
 * A compact tracked digger, its boom and arm folded and the bucket resting on the ground ahead of
 * it, yellow whatever it stands on. `trim` takes the chunky parts and `flat` the small fittings;
 * `at` is the middle of its tracks.
 */
function compactDigger(trim, flat, at) {
  const yellow = '#e0a82c';
  const worn = '#b98621';
  const steel = '#5f6661';
  /** A box of the digger, `y` up from the ground and `z` along it from the middle of the tracks. */
  const box = (parts, width, height, depth, color, { x = 0, y = 0, z = 0, ...turn } = {}) =>
    parts.box(width, height, depth, color, { x: at.x + x, y: at.y + y, z: at.z + z, ...turn });
  const at3 = (x, y, z) => ({ x: at.x + x, y: at.y + y, z: at.z + z });

  // The tracks, with the sprockets and rollers on their outer faces, and the lugs of the rubber.
  const track = profile(
    [
      [-0.95, -0.02],
      [0.95, -0.02],
      [1.25, 0.2],
      [1.25, 0.32],
      [1.0, 0.5],
      [-1.0, 0.5],
      [-1.25, 0.32],
      [-1.25, 0.2],
    ],
    0.42,
  );
  for (const side of [-1, 1]) {
    trim.add(track, RUBBER, { ...at3(side * 0.8, 0, 0) });
    for (let k = 0; k < 8; k++)
      box(flat, 0.03, 0.4, 0.06, '#232a27', { x: side * 1.01, y: 0.26, z: -0.875 + k * 0.25 });
    for (const z of [-1.0, 1.0]) {
      flat.add(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 8), steel, {
        ...at3(side * 1.02, 0.26, z),
        rz: Math.PI / 2,
      });
    }
    for (const z of [-0.45, 0.45]) {
      flat.add(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 8), steel, {
        ...at3(side * 1.02, 0.1, z),
        rz: Math.PI / 2,
      });
    }
  }

  // The undercarriage between them and the dozer blade on its arms at the front.
  box(trim, 1.2, 0.3, 2.0, worn, { y: 0.4 });
  for (const side of [-1, 1]) box(trim, 0.12, 0.14, 0.7, worn, { x: side * 0.42, y: 0.3, z: -1.25 });
  box(trim, 2.04, 0.34, 0.1, yellow, { y: 0.24, z: -1.58, rx: 0.12 });
  box(flat, 2.04, 0.06, 0.14, steel, { y: 0.06, z: -1.6 });

  // The turntable and the body on it: the platform, the engine under its cover at the back and
  // the tank and valves at the side.
  flat.add(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 14), steel, { ...at3(0, 0.61, 0) });
  box(trim, 1.7, 0.24, 2.0, yellow, { y: 0.8, z: 0.1 });
  box(trim, 1.7, 0.7, 0.9, yellow, { y: 1.27, z: 0.7 });
  box(trim, 1.74, 0.12, 0.94, worn, { y: 1.68, z: 0.7 });
  box(trim, 0.6, 0.5, 0.8, yellow, { x: 0.55, y: 1.17, z: -0.15 });

  // The cab on the right, glass all round between its pillars, with the seat inside.
  box(trim, 0.86, 0.95, 0.94, GLASS, { x: 0.2, y: 1.6, z: -0.15 });
  box(trim, 0.4, 0.4, 0.4, DARK, { x: 0.2, y: 1.28, z: 0.1 });
  for (const x of [-0.2, 0.6]) {
    for (const z of [-0.6, 0.3]) box(trim, 0.07, 1.2, 0.07, yellow, { x, y: 1.55, z });
  }
  box(trim, 1.02, 0.07, 1.1, yellow, { x: 0.2, y: 2.17, z: -0.15 });

  // The boom folded back on itself at the left of the cab, the arm hanging from its end, and the
  // bucket resting on the ground with its teeth to the front.
  const pivot = at3(-0.5, 1.0, -0.8);
  const knee = at3(-0.5, 1.5, -1.7);
  const elbow = at3(-0.5, 1.22, -2.4);
  const wrist = at3(-0.5, 0.4, -2.55);
  trim.beam(pivot, knee, 0.22, yellow, 0.28);
  trim.beam(knee, elbow, 0.22, yellow, 0.28);
  trim.beam(elbow, wrist, 0.16, yellow, 0.2);
  box(trim, 0.6, 0.36, 0.55, worn, { x: -0.5, y: 0.19, z: -2.7 });
  for (const x of [-0.7, -0.57, -0.43, -0.3]) box(flat, 0.06, 0.1, 0.1, steel, { x, y: 0.07, z: -3.0 });
  for (const [a, b] of [
    [at3(-0.35, 0.8, -0.9), at3(-0.35, 1.5, -1.6)],
    [at3(-0.35, 1.62, -1.7), at3(-0.35, 1.25, -2.35)],
  ]) {
    flat.beam(a, b, 0.08, steel, 0.08);
  }
}

/** The colours of each loose load: its own, a darker one for its hollows, and how rough its heap is. */
const LOOSE = {
  sand: { color: '#dcc48c', dark: '#c3a76c', rough: 0.025 },
  gravel: { color: '#aaa598', dark: '#85806f', rough: 0.04 },
  rocks: { color: '#97918a', dark: '#69655f', rough: 0.09 },
  snow: { color: '#f4f7fa', dark: '#cfdbe6', rough: 0.02 },
  earth: { color: '#7d5f43', dark: '#5f4632', rough: 0.05 },
};

/** A lump `radius` across, its corners pushed in and out a little: a stone, a clod or a clump of snow. */
function lump(radius, seed, angular = false) {
  const geometry = angular ? new THREE.DodecahedronGeometry(radius, 0) : new THREE.IcosahedronGeometry(radius, 0);
  const corners = geometry.attributes.position;
  const at = new THREE.Vector3();
  for (let i = 0; i < corners.count; i++) {
    at.fromBufferAttribute(corners, i);
    // The same corner, wherever it is repeated, moves the same way.
    const push = 0.8 + 0.4 * valueNoise(at.x * 9 + seed, at.z * 9 - at.y * 7, 41);
    corners.setXYZ(i, at.x * push, at.y * push * 0.8, at.z * push);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A shovelful of a loose load in the air: a few lumps of it together. */
function clump(kind) {
  const { color, dark } = LOOSE[kind];
  const parts = new PartsBuilder();
  const angular = kind === 'rocks';
  const size = angular ? 1.25 : 1;
  [
    [0, 0.17, 0, 0.2],
    [0.17, 0.13, 0.08, 0.14],
    [-0.15, 0.12, -0.09, 0.15],
    [0.05, 0.11, -0.18, 0.12],
  ].forEach(([x, y, z, radius], i) => {
    parts.add(lump(radius * size, i * 3.1, angular), i % 2 ? dark : color, { x: x * size, y: y * size, z: z * size });
  });
  return parts;
}

/**
 * A heap of a loose load, one metre across, along and high, to be stretched to the room it lies in:
 * in a carrier (`ground` false) level with its sides from wall to wall and rising to a crown in the
 * middle, with walls of its own down to the floor; on the ground a round mound.
 */
function heapGeometry(kind, ground) {
  const { color, dark, rough } = LOOSE[kind];
  const [light, deep] = [new THREE.Color(color), new THREE.Color(dark)];
  const positions = [];
  const colors = [];
  const shade = new THREE.Color();
  const corner = (x, y, z) => {
    positions.push(x, y, z);
    // Lighter on top, darker in the hollows and low down; snow is bluer in the shade.
    const k = THREE.MathUtils.clamp(0.35 + 0.5 * valueNoise(x * 7 + 3, z * 7, 57) + 0.3 * y, 0, 1);
    shade.copy(deep).lerp(light, k);
    colors.push(shade.r, shade.g, shade.b);
  };
  const quad = (a, b, c, d) => {
    for (const p of [a, b, c, a, c, d]) corner(...p);
  };
  const bumps = (x, z) => rough * 6 * (valueNoise(x * 6 + 11, z * 6 - 4, 23) - 0.5);
  if (ground) {
    // Rings out from the top to the foot, the height falling as a heap of it settles.
    const [rings, segments] = [7, 18];
    const point = (ring, segment) => {
      const r = ring / rings;
      const angle = (segment / segments) * Math.PI * 2;
      const [x, z] = [Math.cos(angle) * r * 0.5, Math.sin(angle) * r * 0.5];
      const lumpy = ring > 0 && ring < rings ? bumps(x, z) : 0;
      const y = Math.max(0, Math.cos((r * Math.PI) / 2) ** 1.25 + lumpy) - 0.02;
      return [x * (1 + lumpy * 0.4), y, z * (1 + lumpy * 0.4)];
    };
    for (let ring = 0; ring < rings; ring++) {
      for (let segment = 0; segment < segments; segment++) {
        quad(point(ring, segment), point(ring, segment + 1), point(ring + 1, segment + 1), point(ring + 1, segment));
      }
    }
  } else {
    // A grid from wall to wall, level at three quarters of the way up and rising to the crown.
    const n = 10;
    const height = (i, j) => {
      const [u, v] = [i / n - 0.5, j / n - 0.5];
      const crown = (1 - 4 * u * u) * (1 - 4 * v * v);
      const inner = i > 0 && i < n && j > 0 && j < n;
      return Math.min(1, 0.72 + 0.28 * crown + (inner ? bumps(u, v) : 0));
    };
    const point = (i, j) => [i / n - 0.5, height(i, j), j / n - 0.5];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) quad(point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j));
    }
    // Its walls, down to the floor, behind the sides that hold it.
    for (let k = 0; k < n; k++) {
      const down = ([x, , z]) => [x, 0, z];
      for (const [a, b] of [
        [point(k + 1, 0), point(k, 0)],
        [point(k, n), point(k + 1, n)],
        [point(0, k), point(0, k + 1)],
        [point(n, k + 1), point(n, k)],
      ]) {
        quad(a, b, down(b), down(a));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

const heaps = new Map();
/** The heap of `kind`, for a carrier or the ground, built the first time it is wanted. */
function heapOf(kind, ground) {
  const key = `${kind}-${ground ? 'ground' : 'carrier'}`;
  if (!heaps.has(key)) heaps.set(key, heapGeometry(kind, ground));
  return heaps.get(key);
}

/** How high a loose load is heaped in `area` when it is full: its sides and the crown above them. */
export const heapTop = ({ width, sides }) => sides + Math.min(CROWN, width * 0.15);

/** One piece of each kind, built the first time it is wanted. */
const PIECES = {
  sand: () => clump('sand'),
  gravel: () => clump('gravel'),
  rocks: () => clump('rocks'),
  snow: () => clump('snow'),
  earth: () => clump('earth'),
  hay() {
    // A small square bale, with two strings of twine round it.
    const parts = new PartsBuilder({ bevel: 0.05 });
    parts.box(0.88, 0.46, 0.7, '#d8b85a', { y: 0.23 });
    const twine = new PartsBuilder();
    for (const x of [-0.22, 0.22]) twine.box(0.025, 0.47, 0.71, '#8f7a44', { x, y: 0.23 });
    parts.parts.push(...twine.parts);
    return parts;
  },
  logs() {
    // A round log with its bark on (models/shortlog.py).
    const parts = new PartsBuilder();
    const { geometry, modelMatrix } = fileOf(MADE_OF.logs).node('body');
    parts.add(geometry, null, modelMatrix);
    return parts;
  },
  stone() {
    // A block of cut stone, a little rough, with a chip off one top edge.
    const parts = new PartsBuilder({ bevel: 0.06 });
    parts.box(0.7, 0.45, 0.6, '#b3ada1', { y: 0.225 });
    parts.box(0.3, 0.1, 0.62, '#9d978b', { x: 0.22, y: 0.43, ry: 0.04 });
    return parts;
  },
  planks() {
    // A bundle of sawn boards, its ends showing the boards and two bands round it.
    const parts = new PartsBuilder({ bevel: 0.02 });
    parts.box(0.56, 0.28, 1.8, '#d9b47c', { y: 0.14 });
    const lines = new PartsBuilder();
    for (const end of [-1, 1]) {
      lines.box(0.56, 0.012, 0.012, '#a17a49', { y: 0.14, z: end * 0.901 });
      for (const x of [-0.14, 0, 0.14]) lines.box(0.012, 0.28, 0.012, '#a17a49', { x, y: 0.14, z: end * 0.901 });
    }
    for (const z of [-0.55, 0.55]) lines.box(0.575, 0.295, 0.05, '#3e4b45', { y: 0.145, z });
    parts.parts.push(...lines.parts);
    return parts;
  },
  sacks() {
    // A builder's bag of gravel: white, bulging a little, a heap of grey stone showing at its top
    // and a loop at each corner.
    const parts = new PartsBuilder({ bevel: 0.12 });
    parts.box(0.84, 0.62, 0.84, '#e9e6dc', { y: 0.31 });
    const top = new PartsBuilder();
    top.add(new THREE.ConeGeometry(0.45, 0.2, 6), '#8f8c84', { y: 0.7 });
    for (const x of [-0.36, 0.36]) {
      for (const z of [-0.36, 0.36]) top.box(0.05, 0.16, 0.05, '#d8d3c4', { x, y: 0.68, z, ry: Math.PI / 4 });
    }
    parts.parts.push(...top.parts);
    return parts;
  },
  apples() {
    // A wooden crate of red apples, its slats showing on the sides.
    const parts = new PartsBuilder({ bevel: 0.02 });
    parts.box(0.6, 0.3, 0.5, '#c79a62', { y: 0.15 });
    const fruit = new PartsBuilder();
    for (const side of [-1, 1]) {
      fruit.box(0.61, 0.02, 0.51, '#8a6640', { y: 0.1 + (side + 1) * 0.05 });
      fruit.box(0.04, 0.32, 0.52, '#b0844f', { x: side * 0.29, y: 0.16 });
    }
    const apple = new THREE.IcosahedronGeometry(0.075, 0);
    for (const [x, z, red] of [
      [-0.19, -0.13, '#b8322a'],
      [0, -0.14, '#c9452c'],
      [0.19, -0.12, '#a92e28'],
      [-0.2, 0.12, '#c9452c'],
      [0.01, 0.13, '#b8322a'],
      [0.18, 0.13, '#9fae3a'],
      [-0.09, 0, '#c13a2a'],
      [0.1, 0.01, '#b8322a'],
    ]) {
      fruit.add(apple, red, { x, y: 0.33, z });
    }
    parts.parts.push(...fruit.parts);
    return parts;
  },
  digger() {
    const trim = new PartsBuilder({ bevel: 0.05 });
    const flat = new PartsBuilder();
    // Its footprint, from the bucket's teeth to the back of the engine cover, is in the middle.
    compactDigger(trim, flat, { x: 0, y: 0, z: 0.95 });
    trim.parts.push(...flat.parts);
    return trim;
  },
};

const built = new Map();

/** The model each kind of piece is made of, for those that have one. */
const MADE_OF = { logs: 'shortlog' };

/** The geometry of one piece of `kind`, its bottom on the origin. */
export function pieceGeometry(kind) {
  // Asked for every time, kept or not: whoever listens for what is wanted at the start must hear it (see census.js).
  if (MADE_OF[kind]) fileOf(MADE_OF[kind]);
  if (!built.has(kind)) built.set(kind, PIECES[kind]().geometry());
  return built.get(kind);
}

/** A slightly different shade for each piece of a load, so a stack doesn't look printed. */
const SHADES = { hay: 0.08, logs: 0.14, stone: 0.12, planks: 0.07, sacks: 0.03, apples: 0.06, digger: 0, rocks: 0.1 };
export function shadeOf(kind, i) {
  const swing = SHADES[kind] ?? 0;
  return 1 - swing / 2 + swing * (0.5 + 0.5 * Math.sin(i * 7.31 + 1.7));
}

const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const position = new THREE.Vector3();
const scale = new THREE.Vector3(1, 1, 1);
const up = new THREE.Vector3(0, 1, 0);
const shade = new THREE.Color();

/** The matrix that puts a piece in `slot` ({ x, y, z, ry }) of a load's frame. */
export function slotMatrix(slot, out = matrix) {
  return out.compose(position.set(slot.x, slot.y, slot.z), quaternion.setFromAxisAngle(up, slot.ry), scale);
}

/** A load of `kind` laid out in `slots` as one instanced mesh, all of them in place: set its `count` to show fewer. */
export function createLoadMesh(kind, slots) {
  const mesh = new THREE.InstancedMesh(pieceGeometry(kind), vertexColorMaterial, Math.max(1, slots.length));
  slots.forEach((slot, i) => {
    mesh.setMatrixAt(i, slotMatrix(slot));
    mesh.setColorAt(i, shade.setScalar(shadeOf(kind, i)));
  });
  mesh.computeBoundingSphere();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.count = slots.length;
  return mesh;
}

/**
 * The place a load lies on something (a bed, a trailer's deck, the ground): a group at `at` in
 * `parent`, holding an instanced mesh for each kind it has carried, of which the one for what it
 * carries now shows as many pieces as it has, or a heap as full as it is of a loose load. `area` is
 * the room it has ({ width, length, height, sides }); on the `ground`, a loose load is a mound.
 */
export function createLoadSpot(parent, area, at = [0, 0, 0], { ground = false } = {}) {
  const group = new THREE.Group();
  group.position.set(...at);
  parent.add(group);
  const meshes = new Map();
  const slots = new Map();
  const spot = {
    group,
    area,
    kind: null,
    count: 0,
    /** Where each piece of `kind` lies, in the spot's own frame. */
    slotsOf(kind) {
      if (!slots.has(kind)) slots.set(kind, arrange(kind, area));
      return slots.get(kind);
    },
    /** Shows `count` pieces of `kind`, or nothing for a null kind. */
    show(kind, count = 0) {
      if (kind === spot.kind && count === spot.count) return;
      spot.kind = count > 0 ? kind : null;
      spot.count = count > 0 ? count : 0;
      for (const [other, mesh] of meshes) mesh.visible = other === spot.kind;
      if (!spot.kind) return;
      const loose = KINDS[kind].bulk;
      if (!meshes.has(kind)) {
        const mesh = loose
          ? new THREE.Mesh(heapOf(kind, ground), vertexColorMaterial)
          : createLoadMesh(kind, spot.slotsOf(kind));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        meshes.set(kind, mesh);
        group.add(mesh);
      }
      const mesh = meshes.get(kind);
      mesh.visible = true;
      const full = spot.slotsOf(kind).length;
      if (loose) {
        // As high as it is full in a carrier; on the ground, a smaller heap of the same shape.
        const fill = Math.min(1, count / Math.max(1, full));
        const top = heapTop(area);
        const s = ground ? Math.cbrt(fill) : 1;
        mesh.scale.set(area.width * s, top * (ground ? s : fill), area.length * s);
      } else mesh.count = Math.min(count, full);
    },
    /** The world matrix of piece `i` of `kind` lying here: for a loose load, on its heap as it is with `i + 1` in it. */
    pieceMatrix(kind, i, out) {
      group.updateWorldMatrix(true, false);
      const all = spot.slotsOf(kind);
      const slot = all[Math.min(i, all.length - 1)];
      if (ground && KINDS[kind].bulk) {
        const s = Math.cbrt(Math.min(1, (i + 1) / Math.max(1, all.length)));
        return out.multiplyMatrices(
          group.matrixWorld,
          slotMatrix({ ...slot, x: slot.x * s, y: slot.y * s, z: slot.z * s }, matrix),
        );
      }
      return out.multiplyMatrices(group.matrixWorld, slotMatrix(slot, matrix));
    },
    /** The meshes it shows, to be picked by a tap. */
    meshes: () => [...meshes.values()].filter(mesh => mesh.visible),
    /** Lets go of what its meshes hold, shown or not, once it is taken away. */
    dispose() {
      group.removeFromParent();
      for (const mesh of meshes.values()) if (mesh.isInstancedMesh) mesh.dispose();
    },
  };
  return spot;
}
