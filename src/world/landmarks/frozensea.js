// What stands on the frozen sea's two shores (see FROZENSEA in layout.js), each a landmark of its own.
// The ice harbour: its road, the quay the icebreaker lies at, a boathouse, a fishing boat laid up for
// the winter and the lamps along the quay. The northern shore: its tracks, the quay, the front of the
// glacier, a trapper's hut with a sledge, a lookout on the hill, an old wooden ship frozen in the ice,
// the poles that mark the way over the ice to her, and the ridge of ice blocks the way ends at.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { FROZENSEA, TRACKS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PartsBuilder, bevelledBox, flatMaterial, triangleGeometry } from '../build.js';
import { gravelRoadSlices, ribbonMesh, trackSlices } from '../scenery.js';
import { snowOver } from '../snow.js';
import { ferryQuay } from './fjord.js';
import { createGlowMaterial, createSmokes, glowParts } from './footkit.js';
import { framer } from './frame.js';
import { quayEdgesSlices, rampKerbs } from './harbour.js';

const SNOW = '#eef4fb';
const PLANK = '#8a5a3a';
const PLANK_DARK = '#5f4231';
const TAR = '#3d352f';
const TIMBER = '#7a6650';
const RED = '#9c3f31';
const STEEL = '#5b6266';
const ROPE = '#b9a67c';

const own = id => TRACKS.find(track => track.id === id);
const soft = (parts, w, h, d, color, transform, cut = 0.12) =>
  parts.add(bevelledBox(w, h, d, Math.min(cut, Math.min(w, h, d) / 3)), color, transform);
/** A solid box in `frame`, `halfX` by `halfZ` about (lx, lz). */
const block = (obstacles, frame, lx, lz, halfX, halfZ) =>
  obstacles.push({ ...frame.local(lx, lz), halfX, halfZ, rotation: frame.rotation, radius: 0 });

/** A lamp on a tall post, its light in `glow`, reaching out along the frame's +Z. */
function lamp(parts, glow, obstacles, frame, lx, lz) {
  parts.box(0.18, 5.2, 0.18, STEEL, frame.at(lx, 2.6, lz));
  parts.box(0.12, 0.12, 1.3, STEEL, frame.at(lx, 5.2, lz + 0.55));
  glow.box(0.34, 0.16, 0.6, '#f2e3bd', frame.at(lx, 5.08, lz + 1.05));
  obstacles.push({ ...frame.local(lx, lz), radius: 0.25 });
}

/** A wooden house `w` by `d`, its ridge along X, under snow: walls, roof, a door and windows on its front (+Z). */
function cabin(parts, glow, frame, { w, d, wall, ridge, color, trim, door = 0, windows = [] }) {
  parts.box(w, wall, d, color, frame.at(0, wall / 2, 0));
  const pitch = Math.atan2(ridge - wall, d / 2);
  const slope = d / 2 / Math.cos(pitch) + 0.45;
  for (const side of [-1, 1]) {
    const [y, z] = [(wall + ridge) / 2 - 0.05, side * (d / 4 + 0.16)];
    parts.box(w + 0.7, 0.14, slope, PLANK_DARK, frame.at(0, y + 0.06, z, { rx: side * pitch }));
    soft(parts, w + 0.6, 0.34, slope - 0.1, SNOW, frame.at(0, y + 0.3, z, { rx: side * pitch }), 0.14);
  }
  // The gables, in steps the roof hides.
  for (let k = 0; k < 4; k++) {
    const t = (k + 0.5) / 4;
    parts.box(w - 0.02, (ridge - wall) / 4 + 0.02, d * (1 - t) - 0.1, color, frame.at(0, lerp(wall, ridge, t), 0));
  }
  parts.box(1.2, 2.1, 0.1, trim, frame.at(door, 1.05, d / 2 + 0.03));
  for (const x of windows) {
    parts.box(1.1, 0.95, 0.08, SNOW, frame.at(x, 1.6, d / 2 + 0.03));
    glow.box(0.86, 0.7, 0.1, '#ffffff', frame.at(x, 1.6, d / 2 + 0.05));
  }
}

/** Snow shovelled up in a heap `r` across. */
const heap = (parts, x, z, r, tall) =>
  parts.add(new THREE.IcosahedronGeometry(1, 1), SNOW, { x, y: terrainHeight(x, z), z, sx: r, sy: tall, sz: r * 0.85 });

/** A mesh of what glows at night, its `material` to be lit in update. */
function glowMesh(group, glow) {
  const material = createGlowMaterial();
  group.add(glow.mesh({ material, castShadow: false }));
  return material;
}

/** The ice harbour on the mainland, a part at a time. `update(night)` lights its lamps. */
export function* iceHarbourSlices(group, obstacles) {
  const { south, quay } = FROZENSEA;
  const road = yield* gravelRoadSlices(south.road);
  group.add(...road);
  const [parts, glow] = [new PartsBuilder({ bevel: 0.05 }), glowParts()];
  const { x0, x1, z0, z1 } = south.flat;
  ferryQuay(parts, obstacles, south.quay);
  const edges = [
    { a: { x: x1, z: z0 }, b: { x: x1, z: south.z - 5.4 }, kind: 'quay' },
    { a: { x: x1, z: south.z + 5.4 }, b: { x: x1, z: z1 }, kind: 'quay' },
  ];
  yield* quayEdgesSlices(parts, obstacles, edges, { top: quay });
  rampKerbs(parts, obstacles, south.quay, { top: quay });
  yield 'quay';

  // The boathouse along the north side, its doors to the quay, with crates and barrels beside it.
  const house = framer({ x: 1487, z: z0 + 4.4, rotation: 0 }, quay);
  cabin(parts, glow, house, {
    w: 13,
    d: 7,
    wall: 3.4,
    ridge: 5.8,
    color: RED,
    trim: '#f1ece0',
    door: -3.6,
    windows: [0.2, 3.6],
  });
  block(obstacles, house, 0, 0, 6.6, 3.7);
  for (const [lx, w, color] of [
    [8, 1.4, PLANK],
    [9.7, 1.2, '#6f8a93'],
  ]) {
    parts.box(w, 0.95, 1.2, color, house.at(lx, 0.48, -2.2, { ry: lx * 0.05 }));
    soft(parts, w - 0.05, 0.16, 1.1, SNOW, house.at(lx, 1.02, -2.2, { ry: lx * 0.05 }), 0.06);
  }
  block(obstacles, house, 8.8, -2.2, 2, 0.8);
  // A fishing boat laid up on a cradle for the winter, across the other side, snow along her deck.
  const cradle = framer({ x: 1486, z: z1 - 5, rotation: Math.PI / 2 }, quay);
  boatHull({ length: 10, beam: 3.1, depth: 1.9, sheer: 0.5 }).forEach((band, k) =>
    parts.add(band, [RED, RED, '#3e6f86', '#f1ece0', '#f1ece0', TIMBER][k], cradle.at(0, 0.7, 0)),
  );
  soft(parts, 2.1, 0.3, 6.4, SNOW, cradle.at(0, 2.35, 0.4), 0.12);
  parts.box(1.7, 1.7, 2, '#f1ece0', cradle.at(0, 3.1, 1.9));
  soft(parts, 1.9, 0.26, 2.2, SNOW, cradle.at(0, 4.05, 1.9), 0.1);
  glow.box(1.4, 0.5, 0.06, '#ffffff', cradle.at(0, 3.45, 0.88));
  yield 'quay';
  parts.box(0.1, 3.4, 0.1, TIMBER, cradle.at(0, 3.9, -0.9));
  for (const lz of [-2.6, 2.2]) {
    parts.box(3.2, 0.24, 0.3, TIMBER, cradle.at(0, 0.66, lz));
    for (const sx of [-1, 1]) parts.box(0.22, 1.9, 0.26, TIMBER, cradle.at(sx * 1.55, 0.95, lz, { rz: sx * 0.12 }));
  }
  block(obstacles, cradle, 0, 0, 1.9, 5.2);
  const lamps = framer({ x: x1 - 1.6, z: south.z, rotation: Math.PI / 2 }, quay);
  for (const lx of [-13, 13]) lamp(parts, glow, obstacles, lamps, lx, 0);
  for (const [x, z, r, tall] of [
    [x0 + 6, z0 + 1.5, 4.2, 1.5],
    [x1 - 5, z0 + 1.8, 3.6, 1.6],
    [x1 - 6, z1 - 3.5, 4, 1.4],
  ])
    heap(parts, x, z, r, tall);
  snowOver(parts);
  yield 'house';
  group.add(parts.mesh());
  const lit = glowMesh(group, glow);
  return {
    update(night) {
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.5;
    },
  };
}

/**
 * A boat's hull about the origin, its bow to -Z and its keel at y 0: `sheer` is how much higher its
 * rail is at the ends than amidships. Closed on top by a deck a little below the rail. In bands from the
 * keel up, each a geometry of its own to be painted: the bottom, the bilge, the side, the rail's top,
 * its inside and the deck.
 */
function boatHull({ length, beam, depth, sheer }) {
  const STEPS = 12;
  const at = (k, level) => {
    const t = (k / STEPS) * 2 - 1;
    // Rounder at the stern (+Z) than at the bow.
    const full = Math.max(0, 1 - Math.abs(t) ** (t < 0 ? 2.1 : 4)) ** 0.8;
    const rail = depth + sheer * t * t;
    const [out, y] = [
      [0, 0],
      [0.62, depth * 0.22],
      [0.94, depth * 0.58],
      [1, rail],
      [0.93, rail],
      [0.93, rail - 0.3],
      [0, rail - 0.26],
    ][level];
    const rake = 1 + (level > 2 ? 0.06 : level * 0.02);
    return { x: (beam / 2) * out * (k % STEPS ? Math.max(0.03, full) : 0), y, z: (t * length * rake) / 2 };
  };
  return Array.from({ length: 6 }, (_, level) => {
    const positions = [];
    for (let k = 0; k < STEPS; k++) {
      const [a, b, c, d] = [at(k, level), at(k + 1, level), at(k + 1, level + 1), at(k, level + 1)];
      for (const p of [a, d, c, a, c, b]) positions.push(p.x, p.y, p.z);
      for (const p of [a, b, c, a, c, d]) positions.push(-p.x, p.y, p.z);
    }
    return triangleGeometry(positions, new Array(positions.length).fill(1));
  });
}

/** The old wooden ship frozen in: heeled a little, her three masts bare, snow on her deck and the ice pushed up round her. */
function* frozenShip(parts, obstacles, random) {
  const { ice } = FROZENSEA;
  const { ship } = FROZENSEA.north;
  const LEAN = 0.09;
  const frame = framer(ship, ice);
  const cos = Math.cos(LEAN);
  const sin = Math.sin(LEAN);
  // A place aboard: heeled over with the ship.
  const aboard = (x, y, z, extra = {}) =>
    frame.at(x * cos - y * sin, x * sin + y * cos - 1.7, z, { rz: LEAN, ...extra });
  yield 'quay';
  boatHull({ length: 34, beam: 8.6, depth: 5.4, sheer: 1.5 }).forEach((band, k) =>
    parts.add(band, [TAR, TAR, '#6d5138', '#c9b98f', '#6d5138', TIMBER][k], aboard(0, 0, 0)),
  );
  soft(parts, 5.6, 0.4, 21, SNOW, aboard(0, 5.45, 0), 0.2);
  // A deckhouse, hatches, the raised deck at the stern and the rail round it.
  parts.box(3, 1.7, 4, '#8a6a48', aboard(0, 6.4, 5));
  soft(parts, 3.3, 0.36, 4.3, SNOW, aboard(0, 7.4, 5), 0.14);
  parts.box(1.8, 0.7, 2.4, '#7a5a3e', aboard(0, 5.9, -4.6));
  soft(parts, 1.9, 0.24, 2.5, SNOW, aboard(0, 6.35, -4.6), 0.1);
  yield 'quay';
  parts.box(5.2, 0.9, 4.6, '#6d5138', aboard(0, 6.3, 12.4));
  soft(parts, 5, 0.3, 4.4, SNOW, aboard(0, 6.88, 12.4), 0.12);
  // The masts with their yards, the sails taken in long ago, a few stays, and the bowsprit.
  const point = (x, y, z) => {
    const p = aboard(x, y, z);
    return { x: p.x, y: p.y, z: p.z };
  };
  for (const [z, tall, yards] of [
    [-8.6, 17, [9, 13.4]],
    [0.6, 19.5, [9.6, 14.6]],
    [9.4, 14, [9]],
  ]) {
    parts.beam(point(0, 5, z), point(0, tall, z), 0.42, TIMBER);
    parts.beam(point(0, tall - 0.6, z), point(0, tall + 2.4, z), 0.22, TIMBER);
    for (const y of yards) {
      parts.beam(point(-4.4 + y * 0.12, y, z - 0.3), point(4.4 - y * 0.12, y, z - 0.3), 0.24, TIMBER);
      yield 'quay';
      parts.beam(point(-3.2 + y * 0.12, y + 0.2, z - 0.3), point(3.2 - y * 0.12, y + 0.2, z - 0.3), 0.26, SNOW);
    }
    for (const sx of [-1, 1]) parts.beam(point(sx * 4, 5.8, z + 1), point(0, tall - 1.6, z), 0.06, '#4a4238');
  }
  parts.beam(point(0, 6.6, -16), point(0, 9.2, -23), 0.32, TIMBER);
  parts.beam(point(0, 9.1, -22.6), point(0, 17, -8.6), 0.06, '#4a4238');
  // Ice pushed up along her sides.
  for (let k = 0; k < 46; k++) {
    const t = random() * 2 - 1;
    const side = k % 2 ? 1 : -1;
    const out = 4.5 * Math.max(0.1, 1 - Math.abs(t) ** 3) ** 0.8 + 0.5 + random() * 0.8;
    yield 'quay';
    soft(
      parts,
      1.4 + random() * 1.8,
      0.4 + random() * 0.4,
      1.2 + random() * 1.4,
      random() < 0.4 ? '#c3dbe7' : SNOW,
      frame.at(side * out, 0.15 + random() * 0.5, t * 17.4, { ry: random() * 6, rz: side * (0.3 + random() * 0.5) }),
    );
  }
  obstacles.push({ x: ship.x, z: ship.z, halfX: 5.6, halfZ: 18.4, rotation: ship.rotation, radius: 0 });
}

/** The colours of glacier ice from its foot up: old blue ice in bands, paler above, and snow on top. */
const GLACIER = ['#6faccb', '#8fc3dc', '#7db6d2', '#a5cfe3', '#b9dae9', '#d3e7f1'];

/**
 * A block of glacier ice `w` by `h` by `d` in `parts`, its foot at height `foot`: split into courses, each
 * pushed in or out a little, so its faces are broken rather than sheer.
 */
function serac(parts, random, w, h, d, place, foot) {
  const COURSES = 6;
  const geometry = new THREE.BoxGeometry(w, h, d, 2, COURSES, 1);
  const { position } = geometry.attributes;
  const seed = random() * 100;
  const push = (a, b, c) => {
    const v = Math.sin(a * 12.99 + b * 78.23 + c * 37.72 + seed) * 43758.5453;
    return v - Math.floor(v) - 0.5;
  };
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [a, b, c] = [Math.sign(Math.round(x * 10)), Math.round((y / h + 0.5) * COURSES), Math.sign(z)];
    const up = b / COURSES;
    position.setXYZ(
      i,
      x * (1 - 0.1 * up) + push(a, b, c) * w * 0.12,
      y + (b === COURSES ? push(c, a, b) * 2.4 : push(b, a, c) * 0.9),
      z * (1 - 0.06 * up) + push(c, b, a) * 1.7,
    );
  }
  const colour = (_x, y) => GLACIER[Math.max(0, Math.min(5, Math.floor(((y - foot) / h) * COURSES)))];
  parts.add(geometry, colour, { ...place, y: foot + h / 2 });
  // Snow on its top.
  soft(parts, w * 0.86, 1.6, d * 0.84, SNOW, { ...place, y: foot + h + 0.1 }, 0.5);
}

/** The front of the glacier: tall blocks of ice side by side, leaning a little, split by gaps, and what fell from them at the foot. */
function* glacierFront(parts, obstacles, random) {
  const { north, level } = FROZENSEA;
  const line = north.glacier;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i], line[i + 1]];
    const length = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
    // Out from the ice: to the right of the way along it, south and then east.
    const [nx, nz] = [-dz, dx];
    const ry = Math.atan2(dx, dz) - Math.PI / 2;
    const far = bz < -1600;
    for (let d = 0; d < length; ) {
      const wide = (far ? 13 : 6.5) + random() * (far ? 9 : 6);
      const [x, z] = [ax + dx * (d + wide / 2), az + dz * (d + wide / 2)];
      yield 'quay';
      const foot = Math.min(terrainHeight(x + nx * 3, z + nz * 3), level + 8) - 2;
      const top = level + 20 + random() * 6;
      const back = -4.2 + (random() - 0.5) * 2.4;
      const place = { ry: ry + (random() - 0.5) * 0.16, rx: 0.03 + random() * 0.05 };
      serac(parts, random, wide + 0.9, top - foot, 10, { ...place, x: x + nx * back, z: z + nz * back }, foot);
      // A shorter one stood in front of it here and there.
      if (random() < 0.4) {
        const tall = 5 + random() * 9;
        const front = { x: x + nx * 0.6, z: z + nz * 0.6, ry: ry + (random() - 0.5) * 0.4, rx: -0.05 };
        serac(parts, random, wide * 0.55, tall, 4, front, foot);
      }
      d += wide;
    }
    if (bz > -1600)
      obstacles.push({ ax: ax + nx, az: az + nz, bx: bx + nx, bz: bz + nz, radius: 2.4, base: level - 5 });
  }
}

/** The ridge of ice blocks round the thick ice, where the way over it ends, solid along its middle. */
function iceRidge(group, obstacles, random) {
  const { north, ice } = FROZENSEA;
  const blocks = [];
  for (let i = 0; i + 1 < north.ridge.length; i++) {
    const [[ax, az], [bx, bz]] = [north.ridge[i], north.ridge[i + 1]];
    const length = Math.hypot(bx - ax, bz - az);
    for (let d = 0; d < length; d += 0.95) {
      const t = d / length;
      const [w, h] = [1.1 + random() * 1.5, 0.35 + random() * 0.45];
      blocks.push({
        x: lerp(ax, bx, t) + (random() - 0.5) * 1.5,
        y: ice + 0.1 + random() * 0.9,
        z: lerp(az, bz, t) + (random() - 0.5) * 1.5,
        size: [w, h, 0.8 + random() * 1.2],
        turn: [(random() - 0.5) * 1.3, random() * 6.3, (random() - 0.5) * 1.3],
        blue: random(),
      });
    }
    obstacles.push({ ax, az, bx, bz, radius: 0.9 });
  }
  const mesh = new THREE.InstancedMesh(bevelledBox(1, 1, 1, 0.12), flatMaterial(), blocks.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const [white, blue] = [new THREE.Color(SNOW), new THREE.Color('#a9d0e2')];
  blocks.forEach((one, i) => {
    dummy.position.set(one.x, one.y, one.z);
    dummy.rotation.set(...one.turn);
    dummy.scale.set(...one.size);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.copy(white).lerp(blue, one.blue ** 2));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

/** The trapper's hut, with its woodpile, a sledge and skis, and skins stretched to dry; gives back where its smoke rises. */
function trapperHut(parts, glow, obstacles) {
  const { hut } = FROZENSEA.north;
  const frame = framer(hut);
  cabin(parts, glow, frame, {
    w: 6.4,
    d: 4.6,
    wall: 2.2,
    ridge: 3.7,
    color: PLANK,
    trim: PLANK_DARK,
    door: -1.4,
    windows: [1.3],
  });
  for (let k = 0; k < 5; k++) parts.box(6.46, 0.07, 4.66, PLANK_DARK, frame.at(0, 0.4 + k * 0.4, 0));
  parts.add(new THREE.CylinderGeometry(0.13, 0.13, 1.5, 8), '#3a3a3c', frame.at(1.6, 3.9, -0.8));
  // Logs stacked along one end, under a ledge of snow.
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 7; k++) {
      parts.add(new THREE.CylinderGeometry(0.15, 0.15, 0.9, 6), row % 2 ? '#a07a52' : '#8f6a46', {
        ...frame.at(-3.75, 0.18 + row * 0.27, -1.5 + k * 0.31 + (row % 2) * 0.12),
        rz: Math.PI / 2,
      });
    }
  }
  soft(parts, 1.1, 0.22, 2.5, SNOW, frame.at(-3.75, 1.32, -0.5), 0.09);
  block(obstacles, frame, -0.4, 0, 4, 2.5);
  // Skis stood against the wall, and the long sledge drawn up beside the hut.
  for (const x of [2.5, 2.72]) parts.box(0.1, 2, 0.04, '#c79a5b', frame.at(x, 1, 2.42, { rx: -0.08 }));
  const sledge = framer({ ...frame.local(4.8, 0.2), rotation: hut.rotation + 0.2 });
  for (const sx of [-1, 1]) {
    parts.box(0.08, 0.1, 2.8, '#c79a5b', sledge.at(sx * 0.36, 0.1, 0));
    parts.box(0.08, 0.1, 0.6, '#c79a5b', sledge.at(sx * 0.36, 0.24, 1.6, { rx: -0.6 }));
    for (const z of [-1, 0, 1]) parts.box(0.06, 0.34, 0.06, '#c79a5b', sledge.at(sx * 0.36, 0.28, z));
  }
  for (let k = 0; k < 6; k++) parts.box(0.86, 0.05, 0.3, '#d9b273', sledge.at(0, 0.46, -1.15 + k * 0.46));
  soft(parts, 0.7, 0.45, 1.3, '#6f7f56', sledge.at(0, 0.7, -0.3), 0.12);
  for (const z of [-0.6, 0.05]) parts.box(0.74, 0.48, 0.05, ROPE, sledge.at(0, 0.7, z));
  block(obstacles, sledge, 0, 0.1, 0.6, 1.9);
  const pipe = frame.at(1.6, 4.7, -0.8);
  return { x: pipe.x, y: pipe.y, z: pipe.z };
}

/** The lookout on the hill: a cairn of flat stones, and a bench looking out over the ice. */
function lookoutTop(parts, obstacles, random) {
  const { lookout } = FROZENSEA.north;
  const spot = framer({ x: lookout.x - 5, z: lookout.z + 3.4, rotation: 0 });
  for (let k = 0; k < 8; k++) {
    const r = 1.05 - k * 0.11;
    soft(
      parts,
      r * 1.5,
      0.3,
      r * 1.3,
      ['#7d7f84', '#8e9095', '#6b6e74'][k % 3],
      spot.at((random() - 0.5) * 0.1, 0.14 + k * 0.28, (random() - 0.5) * 0.1, { ry: random() * 3 }),
    );
  }
  soft(parts, 0.42, 0.14, 0.4, SNOW, spot.at(0, 2.38, 0), 0.06);
  obstacles.push({ ...spot.local(0, 0), radius: 0.95 });
  const bench = framer({ x: lookout.x + 2, z: lookout.z + 7, rotation: 0.35 });
  parts.box(2.2, 0.1, 0.5, PLANK, bench.at(0, 0.5, 0));
  parts.box(2.2, 0.5, 0.08, PLANK, bench.at(0, 0.85, -0.26, { rx: -0.12 }));
  for (const x of [-0.85, 0.85]) parts.box(0.12, 0.5, 0.46, PLANK_DARK, bench.at(x, 0.25, 0));
  block(obstacles, bench, 0, 0, 1.15, 0.4);
}

/** The poles along the way over the ice, first on one side of it and then on the other, each with a red band. */
function icePoles(parts, obstacles) {
  const { path } = own('ice-way');
  for (let k = 0, s = 24; s < path.length - 22; k++, s += 13) {
    const p = path.offset(s, k % 2 ? 4 : -4);
    const y = terrainHeight(p.x, p.z);
    parts.box(0.12, 2.6, 0.12, '#e8d9b0', { x: p.x, y: y + 1.3, z: p.z });
    parts.box(0.15, 0.5, 0.15, '#c8462f', { x: p.x, y: y + 2.2, z: p.z });
    soft(parts, 0.7, 0.24, 0.7, SNOW, { x: p.x, y: y + 0.06, z: p.z, ry: k }, 0.1);
    obstacles.push({ x: p.x, z: p.z, radius: 0.12 });
  }
}

/** The northern shore, a part at a time. `update(time, night)` lights the hut and the quay's lamps and lets the smoke rise. */
export function* iceShoreSlices(group, obstacles) {
  const random = createRandom(7440);
  const { north, quay } = FROZENSEA;
  const tracks = [];
  for (const id of ['ice-quay', 'ice-loop', 'ice-lookout', 'ice-way']) tracks.push(...(yield* trackSlices(own(id))));
  group.add(ribbonMesh(mergeGeometries(tracks)));
  yield 'tracks';
  const [parts, glow] = [new PartsBuilder({ bevel: 0.05 }), glowParts()];
  const { x0, x1, z0, z1 } = north.flat;
  ferryQuay(parts, obstacles, north.quay);
  const edges = [
    { a: { x: x0, z: z1 }, b: { x: north.quayX - 5.4, z: z1 }, kind: 'quay' },
    { a: { x: north.quayX + 5.4, z: z1 }, b: { x: x1, z: z1 }, kind: 'quay' },
    { a: { x: x1, z: z1 }, b: { x: x1, z: z0 + 2 }, kind: 'quay' },
  ];
  yield* quayEdgesSlices(parts, obstacles, edges, { top: quay });
  rampKerbs(parts, obstacles, north.quay, { top: quay });
  // The quay ends a few metres past the block beside the ramp's hinge. The wall's coping between that block and the corner
  // is solid too, so that the two are one thing with no way in between them.
  const block = north.quayX + north.quay.width / 2 + 0.69;
  obstacles.push({ ax: block, az: z1, bx: x1 - 0.4, bz: z1, radius: 0.3 });
  const lamps = framer({ x: north.quayX, z: z1 - 10, rotation: 0 }, quay);
  for (const lx of [-10.6, 11.1]) lamp(parts, glow, obstacles, lamps, lx, 0);
  yield 'quay';
  const pipe = trapperHut(parts, glow, obstacles);
  yield 'quay';
  lookoutTop(parts, obstacles, random);
  icePoles(parts, obstacles);
  yield 'hut';
  snowOver(parts);
  yield* frozenShip(parts, obstacles, random);
  yield 'ship';
  group.add(parts.mesh());
  yield 'ship';
  iceRidge(group, obstacles, random);
  yield 'ridge';
  const lit = glowMesh(group, glow);
  const smoke = createSmokes(group, [pipe], { puffs: 5, rate: 0.07, rise: 7, size: 0.4 });
  return {
    update(time, night) {
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.5;
      smoke.update(time);
    },
  };
}

/** The front of the glacier behind the northern shore, seen from further off than the rest. */
export function* glacierSlices(group, obstacles) {
  const parts = new PartsBuilder();
  yield* glacierFront(parts, obstacles, createRandom(7441));
  yield 'glacier';
  group.add(parts.mesh());
}
