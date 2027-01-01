// The new town's building sites (see NEWTOWN in layout.js): its newest plots at every stage, behind
// mesh fences on concrete feet. One pegged out with string lines, one being dug by a small
// excavator, bare slabs with their bars sticking up, red clay block walls rising with pallets of
// blocks beside them, a shell of two storeys in scaffolding under the bare timbers of its roof, a
// house nearly done with its render half on and its windows still taped, and two blocks of flats
// going up. The builders' yards have their offices of stacked containers, a toilet, a skip, heaps
// of sand and gravel and a cement mixer, and a concrete mixer lorry stands by the flats; builders in
// hi-vis are at work everywhere. Three small self-erecting cranes slew slowly between their piles of
// pallets and the walls going up, lowering and lifting their loads with a pause at either end, a
// lamp at each jib's tip at night.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, smoothstep } from '../../core/math.js';
import { NEWTOWN } from '../layout.js';
import { PartsBuilder, freeze, gableEnds } from '../build.js';
import { excavator, skidSteer, dumpTruck } from './roadworks.js';
import { framer } from './frame.js';
import { workMachine } from './workmodels.js';
import { fileOf } from '../../vehicles/modelled.js';
import { glowParts } from './footkit.js';
import { Faces, toned } from './house.js';
import { raise } from './raised.js';
import { addBlockwork, addField, addTiledRoof, addWalls, glazed, paneLight } from './newtownwalls.js';
import { POSES } from '../people.js';
import { person, place } from './footfolk.js';
import {
  BLOCK,
  BLOCK_DARK,
  CONCRETE,
  FRAME,
  HI_VIS,
  HI_VIS_ORANGE,
  LEVEL,
  RENDER,
  ROOF,
  TILES,
  WHOLE_PLOTS,
} from './newtownkit.js';

const TIMBER = '#c9a46a';
const STEEL = '#7b8186';
const SCAFFOLD = '#9aa1a6';
const PLANK = '#b88f55';
const CRANE = '#d9ad3c';
const SAND = '#d8c48e';
const GRAVEL = '#a9a395';
const EARTH = '#8a6e50';
const FILM = '#9fbccb';
/** The dry earth of the plots (as the ground's colours have it), and where wheels have pressed it. */
const EARTH_DRY = '#97795a';
const RUT = '#7c654c';

/**
 * The builders, to be placed: each in a hard hat, hi-vis, gloves and boots, and no two of them
 * the same build, colours or stance. There are three dozen of them on the plots, so only one
 * kind wears the bands over the vest.
 */
const builders = [
  person({
    role: 'builder',
    waistcoat: HI_VIS,
    jacket: '#59636e',
    trousers: '#3b4250',
    hat: '#f2f2ee',
    pose: POSES.hips,
  }),
  person({
    role: 'builder',
    build: 'woman',
    hairstyle: 'bun',
    waistcoat: HI_VIS_ORANGE,
    jacket: '#8a7a66',
    trousers: '#3b4250',
    hat: '#f2f2ee',
  }),
  person({
    role: 'builder',
    vest: HI_VIS,
    jacket: '#8a4a3a',
    sleeves: 'short',
    trousers: '#5a5246',
    hat: '#e8c23a',
    beard: true,
    pose: POSES.talk,
  }),
].map(parts => parts.geometry());

/** A plot's builder, as the houses' is: boxes with their foot at `y` in the plot's own frame. */
function siteKit(plot, parts, fine) {
  const frame = framer(plot, LEVEL);
  const box = (w, h, d, color, lx, y, lz, ry = 0) =>
    (Math.min(w, h, d) < 0.3 ? fine : parts).box(
      w,
      h,
      d,
      color,
      frame.at(lx, y + h / 2, lz, { ry: plot.rotation + ry }),
    );
  const add = (geometry, color, lx, y, lz, extra = {}) =>
    parts.add(geometry, color, frame.at(lx, y, lz, { ...extra, ry: plot.rotation + (extra.ry ?? 0) }));
  /** A beam between two points in the plot's frame, [lx, y, lz] each. */
  const beam = (a, b, t, color) => fine.beam(frame.at(a[0], a[1], a[2]), frame.at(b[0], b[1], b[2]), t, color);
  const builder = (lx, lz, ry, kind = 0) =>
    place(parts, builders[kind % builders.length], { ...frame.local(lx, lz), y: LEVEL, ry: plot.rotation + ry });
  /** Puts in what was built in the plot's frame with the shapes of newtownwalls.js. */
  const lay = faces => parts.add(faces.geometry(), null, frame.at(0, 0, 0));
  return { frame, box, add, beam, builder, lay, local: frame.local };
}

/** A thin rod from `a` to `b`, [x, y, z] each, `r` across from its middle, of three sides; `wire` for one so thin that it may run out to a point at its far end, which takes half as many faces. */
function rod(faces, a, b, r, color, wire = false) {
  const along = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
  const one = new THREE.Vector3(Math.abs(along.y) > 0.8 ? 1 : 0, Math.abs(along.y) > 0.8 ? 0 : 1, 0)
    .cross(along)
    .normalize();
  const two = along.clone().cross(one);
  const ways = [0, 1, 2].map(k => {
    const turn = (k / 3) * Math.PI * 2;
    return one.clone().multiplyScalar(Math.cos(turn)).addScaledVector(two, Math.sin(turn));
  });
  const at = (end, way) => [end[0] + way.x * r, end[1] + way.y * r, end[2] + way.z * r];
  ways.forEach((way, k) => {
    const next = ways[(k + 1) % 3];
    faces.face(
      wire ? [at(a, way), at(a, next), b] : [at(a, way), at(a, next), at(b, next), at(b, way)],
      [way.x + next.x, way.y + next.y, way.z + next.z],
      color,
    );
  });
  const end = (spot, side) =>
    faces.face(
      ways.map(way => at(spot, way)),
      [along.x * side, along.y * side, along.z * side],
      color,
    );
  end(a, -1);
  if (!wire) end(b, 1);
}

/** A temporary mesh fence along the front of a plot, panel by panel on concrete feet, with one panel left open as the gate. */
function meshFence(kit, width) {
  const panel = 3.4;
  const count = Math.floor((width - 0.4) / panel);
  const start = -count * panel * 0.5;
  const faces = new Faces();
  for (let k = 0; k < count; k++) {
    const x0 = start + k * panel;
    const gate = k === Math.floor(count / 2);
    const ry = gate ? 0.9 : 0;
    const [cx, cz] = gate
      ? [x0 + Math.cos(0.9) * panel * 0.5, -0.6 - Math.sin(0.9) * panel * 0.5]
      : [x0 + panel / 2, -0.6];
    const at = (dx, y) => [cx + Math.cos(ry) * dx, y, cz - Math.sin(ry) * dx];
    kit.box(0.6, 0.14, 0.24, CONCRETE, x0, 0, -0.6);
    if (gate) {
      // The gate's free end stands on a foot of its own.
      const [fx, , fz] = at(panel / 2, 0);
      kit.box(0.6, 0.14, 0.24, CONCRETE, fx, 0, fz, ry);
    }
    for (const dx of [-panel / 2, panel / 2]) rod(faces, at(dx, 0.1), at(dx, 2), 0.03, STEEL);
    for (const y of [0.15, 1.95]) rod(faces, at(-panel / 2, y), at(panel / 2, y), 0.025, STEEL);
    for (let w = 1; w < 7; w++)
      rod(
        faces,
        at(-panel / 2 + (w * panel) / 7, 0.15),
        at(-panel / 2 + (w * panel) / 7, 1.95),
        0.014,
        '#b6bcc0',
        true,
      );
    for (const y of [0.75, 1.35]) rod(faces, at(-panel / 2, y), at(panel / 2, y), 0.014, '#b6bcc0', true);
  }
  // Where the lorries come in by the gate: two ruts, and a puddle or two standing in the hollows.
  const gate = start + (Math.floor(count / 2) + 0.5) * panel;
  for (const side of [-0.95, 0.95])
    ground(
      faces,
      [
        [gate + side - 0.2, 1.2],
        [gate + side + 0.2, 1.2],
        [gate + side * 1.3 + 0.24, -5.2],
        [gate + side * 1.3 - 0.2, -5.6],
      ],
      0.028,
      RUT,
    );
  kit.lay(faces);
  kit.box(0.6, 0.14, 0.24, CONCRETE, start + count * panel, 0, -0.6);
}

/** A flat patch with its corners [x, z] in order round it, `y` over the ground of a plot. */
const ground = (faces, corners, y, color) =>
  faces.face(
    corners.map(([x, z]) => [x, y, z]),
    [0, 1, 0],
    color,
  );

/** A puddle in a hollow at (x, z), about `r` across from its middle: wet mud round it that dries out into the ground's own colour, and the sky in the water. */
function puddle(faces, x, z, r, turn) {
  const count = 8;
  const ring = (reach, y, color) =>
    Array.from({ length: count }, (_, k) => {
      const a = turn + (k / count) * Math.PI * 2;
      const own = reach * (1 + 0.2 * Math.sin(a * 2 + turn * 3) + 0.1 * Math.sin(a * 3 + 1));
      return [x + Math.cos(a) * own * 1.35, y, z + Math.sin(a) * own * 0.8, 1, 0, color];
    });
  const [dry, wet, edge] = [ring(r * 2, 0.02, EARTH_DRY), ring(r * 1.12, 0.03, '#6b563f'), ring(r, 0.034, '#7a7a70')];
  const water = [x, 0.036, z, 1, 0, '#a3b4b7'];
  for (let k = 0; k < count; k++) {
    const n = (k + 1) % count;
    faces.face([dry[k], dry[n], wet[n], wet[k]], [0, 1, 0]).face([wet[k], wet[n], edge[n], edge[k]], [0, 1, 0]);
    faces.face([edge[k], edge[n], water], [0, 1, 0]);
  }
}

/**
 * What is stacked along the edges of a plot while it is built on, in the strip between its walls and its side: planks on bearers,
 * drain pipes, a pile of rubble and broken blocks, a roll of sheeting. `edge` is how far its sides are from its middle.
 */
function stacked(kit, plot, edge) {
  const faces = new Faces();
  const { depth, id } = plot;
  // Planks: a few layers, the top one not full, on two bearers.
  const planks = (x, z, long, layers) => {
    for (const dz of [-0.3, 0.3])
      faces.box([x - 0.5, 0, z + dz * long - 0.05], [x + 0.5, 0.1, z + dz * long + 0.05], '#7d6242', {
        open: ['bottom'],
      });
    for (let k = 0; k < layers; k++) {
      const [slip, wide] = [((k * 3 + id) % 3) * 0.07 - 0.07, k + 1 === layers ? 0.3 : 0.48];
      faces.box(
        [x - 0.48, 0.1 + k * 0.15, z - long / 2 + slip],
        [x - 0.48 + wide * 2, 0.24 + k * 0.15, z + long / 2 + slip],
        toned(TIMBER, 0.9 + ((k * 2 + id) % 3) * 0.08),
      );
    }
  };
  // Pipes for the drains, in a heap of three and two, open at the end that is seen.
  const pipes = (x, z, long) => {
    for (const [dx, y] of [
      [-0.32, 0.14],
      [0, 0.14],
      [0.32, 0.14],
      [-0.16, 0.415],
      [0.16, 0.415],
    ]) {
      const ring = at =>
        [0, 1, 2, 3, 4, 5].map(k => [
          x + dx + Math.cos((k * Math.PI) / 3) * 0.16,
          y + Math.sin((k * Math.PI) / 3) * 0.16,
          at,
        ]);
      const [a, b] = [ring(z - long / 2), ring(z + long / 2)];
      a.forEach((p, k) => {
        const n = (k + 1) % 6;
        faces.face([p, a[n], b[n], b[k]], [p[0] + a[n][0] - 2 * (x + dx), p[1] + a[n][1] - 2 * y, 0], '#b8683c');
      });
      faces.face(b, [0, 0, 1], '#4a3428').face(a, [0, 0, -1], '#4a3428');
    }
  };
  const rubble = (x, z) => {
    for (let k = 0; k < 7; k++) {
      const [a, r, s] = [k * 2.4, 0.3 * Math.sqrt(k) + 0.05, 0.16 + ((k * 3) % 4) * 0.04];
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      const top = k ? s * 1.1 : 0.42;
      faces.box([px - s, 0, pz - s * 0.7], [px + s * 0.8, top, pz + s], [BLOCK, '#9b938a', BLOCK_DARK][k % 3], {
        open: ['bottom'],
        shade: y => (y ? 1 : 0.7),
      });
    }
  };
  planks(-edge, -9.5 - (id % 3), 3.6, 3 + (id % 3));
  if (id % 2) pipes(edge, -4.2, 3);
  else rubble(edge, -3.4);
  rubble(-edge + 0.2, -depth + 2.4);
  if (id % 3) pipes(-edge, -4.4, 2.6);
  puddle(faces, (id % 2 ? 1 : -1) * plot.width * 0.24, -3.4 - (id % 3) * 0.6, 0.75 + (id % 4) * 0.12, id);
  if (id % 2) puddle(faces, -plot.width * 0.33, -depth * 0.55, 0.6 + (id % 3) * 0.15, id * 1.7);
  kit.lay(faces);
}

/** A pallet of red clay blocks, wrapped, on its wooden pallet. */
function pallet(kit, lx, lz, ry = 0, layers = 1) {
  kit.box(1.2, 0.14, 0.9, PLANK, lx, 0, lz, ry);
  kit.box(1.1, 0.25 * layers + 0.5, 0.85, BLOCK, lx, 0.14, lz, ry);
  kit.box(1.12, 0.06, 0.87, BLOCK_DARK, lx, 0.38 + 0.25 * layers, lz, ry);
}

/** A heap of sand, gravel or earth. */
function heap(kit, lx, lz, radius, height, color) {
  kit.add(new THREE.IcosahedronGeometry(1, 1), color, lx, 0, lz, { sx: radius, sy: height, sz: radius * 0.8 });
}

/** A cement mixer: an orange drum, tipped, on its stand. */
function cementMixer(kit, lx, lz, ry = 0) {
  kit.box(0.9, 0.7, 0.6, '#55595c', lx, 0, lz, ry);
  kit.add(new THREE.CylinderGeometry(0.35, 0.55, 0.9, 10), '#e07a32', lx, 1.2, lz, { rx: 0.7, ry });
  kit.add(new THREE.CylinderGeometry(0.55, 0.45, 0.4, 10), '#e07a32', lx, 0.85, lz - 0.15, { rx: 0.7, ry });
}

/** Scaffolding round a box of walls (x0..x1 by z1..z0 in the plot's frame, z0 the front), `height` high, but not along `skip` sides. */
function scaffold(kit, { x0, x1, z0, z1 }, height, skip = []) {
  const out = 1.1;
  const levels = Math.max(1, Math.floor(height / 2));
  const sides = [
    ['front', [x0 - out, z0 + out], [x1 + out, z0 + out]],
    ['back', [x0 - out, z1 - out], [x1 + out, z1 - out]],
    ['left', [x0 - out, z0 + out], [x0 - out, z1 - out]],
    ['right', [x1 + out, z0 + out], [x1 + out, z1 - out]],
  ];
  for (const [name, [ax, az], [bx, bz]] of sides) {
    if (skip.includes(name)) continue;
    const length = Math.hypot(bx - ax, bz - az);
    const bays = Math.max(1, Math.round(length / 2.5));
    for (let k = 0; k <= bays; k++) {
      const [x, z] = [ax + ((bx - ax) * k) / bays, az + ((bz - az) * k) / bays];
      const [ix, iz] =
        name === 'front'
          ? [x, z - 0.8]
          : name === 'back'
            ? [x, z + 0.8]
            : name === 'left'
              ? [x + 0.8, z]
              : [x - 0.8, z];
      kit.beam([x, 0, z], [x, height + 1, z], 0.05, SCAFFOLD);
      kit.beam([ix, 0, iz], [ix, height + 1, iz], 0.05, SCAFFOLD);
    }
    for (let l = 1; l <= levels; l++) {
      const y = l * 2;
      kit.beam([ax, y, az], [bx, y, bz], 0.05, SCAFFOLD);
      kit.beam([ax, y + 1, az], [bx, y + 1, bz], 0.04, SCAFFOLD);
      const [nx, nz] =
        name === 'front' ? [0, -0.4] : name === 'back' ? [0, 0.4] : name === 'left' ? [0.4, 0] : [-0.4, 0];
      kit.beam([ax + nx, y + 0.03, az + nz], [bx + nx, y + 0.03, bz + nz], 0.06, PLANK);
      kit.beam([ax + nx * 1.5, y + 0.03, az + nz * 1.5], [bx + nx * 1.5, y + 0.03, bz + nz * 1.5], 0.06, PLANK);
    }
    // A brace across each run.
    kit.beam([ax, 0.2, az], [bx, Math.min(height, 4), bz], 0.04, SCAFFOLD);
  }
}

/** What is laid with, for addBlockwork: the blocks, the mortar in their joints and the lintels. */
const LAID = { color: BLOCK, joint: BLOCK_DARK, beam: CONCRETE };

/** The box of walls (x0..x1 by z1..z0 in the plot's frame, z0 the front) as newtownwalls.js has it. */
const wallsOf = ({ x0, x1, z0, z1 }) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, width: x1 - x0, depth: z0 - z1 });

/** Where a house's windows and doors go, on each floor of 2.9 m that is up: `make(u, v, w, h)` gives one, a wall at a time. */
function houseOpenings({ x0, x1 }, floors, make) {
  const wide = x1 - x0;
  const all = { front: [], back: [], left: [], right: [] };
  for (let f = 0; f < floors; f++) {
    const y = 0.3 + f * 2.9;
    for (const [part, share] of [
      [0.24, 0.17],
      [0.78, 0.17],
    ])
      all.front.push(make((part - 0.5) * wide, y + 0.9, share * wide, 1.4));
    all.front.push(f ? make(0.01 * wide, y + 0.9, 0.1 * wide, 1.4) : make(0.01 * wide, y + 0.04, 0.11 * wide, 2.26));
    all.back.push(f ? make(0, y + 0.9, 0.3 * wide, 1.4) : make(0, y + 0.04, 0.36 * wide, 2.26));
    for (const side of ['left', 'right']) all[side].push(make(0, y + 0.9, 1.7, 1.4));
  }
  return all;
}

/** Walls of red blocks round a house's box, `height` high on its slab, with gaps for the door and windows, their tops stepped where they are still rising. */
function blockWalls(kit, box, height, level = false) {
  const faces = new Faces();
  const openings = houseOpenings(box, Math.ceil(height / 2.9), (u, v, w, h) => ({ u, v, w, h }));
  for (const wall of Object.keys(openings)) openings[wall] = openings[wall].filter(({ v }) => v < 0.3 + height - 0.3);
  addBlockwork(faces, wallsOf(box), { ...LAID, y: 0.3, high: height, openings, level });
  kit.lay(faces);
}

/** A slab of concrete over a house's box, with the bars of its walls sticking up round its edge where `bars`. */
function slab(kit, { x0, x1, z0, z1 }, bars = true) {
  kit.box(x1 - x0 + 0.6, 0.3, z0 - z1 + 0.6, CONCRETE, (x0 + x1) / 2, 0, (z0 + z1) / 2);
  if (!bars) return;
  for (const [ax, az, bx, bz] of [
    [x0, z0, x1, z0],
    [x0, z1, x1, z1],
    [x0, z0, x0, z1],
    [x1, z0, x1, z1],
  ]) {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 1.1);
    for (let k = 0; k <= n; k++) {
      const [x, z] = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
      kit.beam([x, 0.3, z], [x, 1.4, z], 0.03, '#5a4d44');
    }
  }
}

/** The timbers of a gable roof, along the house's length, over walls `eave` high. */
function roofFrame(kit, { x0, x1, z0, z1 }, eave, rise, upTo = 1) {
  const mid = (z0 + z1) / 2;
  const halfDepth = (z0 - z1) / 2 + 0.4;
  const y = eave + 0.3;
  kit.beam([x0 - 0.3, y + rise, mid], [x1 + 0.3, y + rise, mid], 0.18, TIMBER);
  for (const z of [z0, z1]) kit.beam([x0 - 0.3, y, z], [x1 + 0.3, y, z], 0.16, TIMBER);
  const n = Math.round((x1 - x0) / 0.9);
  for (let k = 0; k <= n * upTo; k++) {
    const x = x0 + ((x1 - x0) * k) / n;
    kit.beam([x, y - 0.1, mid + halfDepth], [x, y + rise, mid], 0.1, TIMBER);
    kit.beam([x, y - 0.1, mid - halfDepth], [x, y + rise, mid], 0.1, TIMBER);
    if (k % 3 === 0)
      kit.beam(
        [x, y + rise * 0.45, mid + halfDepth * 0.55],
        [x, y + rise * 0.45, mid - halfDepth * 0.55],
        0.08,
        TIMBER,
      );
  }
}

/** The house's box on a building plot: where its walls go, in the plot's frame. */
function footprint(plot, wide = 11) {
  const bw = Math.min(wide, plot.width - 7.5);
  const x0 = -bw / 2 + (plot.id % 2 ? -1 : 1);
  return { x0, x1: x0 + bw, z0: -7, z1: -16.5 };
}

/** One building plot, at whatever stage it is (see the top of this file). */
function* site(plot, parts, fine, cranes, group) {
  const kit = siteKit(plot, parts, fine);
  const random = createRandom(4200 + plot.id);
  const { box } = kit;
  const box0 = footprint(plot);
  const { x0, x1, z0, z1 } = box0;
  const back = -plot.depth;
  meshFence(kit, plot.width);
  yield 'sites';
  stacked(kit, plot, plot.width / 2 - 1.1);
  const along = (f, at = -plot.depth + 4) => [-plot.width / 2 + 2 + (plot.width - 4) * f, at];
  yield 'sites';
  switch (plot.kind) {
    case 'pegged': {
      // Pegs at the corners and string lines between them, a surveyor at his tripod, a heap of topsoil.
      for (const [x, z] of [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ]) {
        box(0.08, 0.6, 0.08, '#e8d8b0', x, 0, z);
        box(0.06, 0.12, 0.06, '#d8503a', x, 0.6, z);
      }
      kit.beam([x0, 0.45, z0], [x1, 0.45, z0], 0.015, '#f0e0a0');
      kit.beam([x1, 0.45, z0], [x1, 0.45, z1], 0.015, '#f0e0a0');
      kit.beam([x1, 0.45, z1], [x0, 0.45, z1], 0.015, '#f0e0a0');
      kit.beam([x0, 0.45, z1], [x0, 0.45, z0], 0.015, '#f0e0a0');
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        kit.beam([x1 + 3 + Math.cos(a) * 0.4, 0, z0 - 3 + Math.sin(a) * 0.4], [x1 + 3, 1.4, z0 - 3], 0.04, '#d8b23a');
      }
      box(0.25, 0.2, 0.2, '#e8c23a', x1 + 3, 1.4, z0 - 3);
      kit.builder(x1 + 3, z0 - 2.4, Math.PI);
      heap(kit, ...along(0.5, back + 8), 4, 1.6, EARTH);
      break;
    }
    case 'dig': {
      // The excavator at the edge of its hole, the earth heaped beside it, a dumper waiting.
      box(x1 - x0 + 1, 0.04, z0 - z1 + 1, '#6e5640', (x0 + x1) / 2, 0, (z0 + z1) / 2);
      heap(kit, x1 + 3, (z0 + z1) / 2 - 3, 3, 1.8, EARTH);
      yield 'sites';
      setDown(group, parts, posedExcavator(), kit.frame.at(x0 + 1.5, 0, z1 - 4, { ry: plot.rotation + 2.6 }));
      yield 'sites';
      setDown(group, parts, dumpTruck(), kit.frame.at(x1 + 2.5, -0.035, back + 8, { ry: plot.rotation + 0.2 }));
      kit.builder(x0 - 1.5, z0 + 1.5, 2.4, 1);
      break;
    }
    case 'slab': {
      slab(kit, box0);
      pallet(kit, x1 + 2, z0 - 2);
      pallet(kit, x1 + 2, z0 - 3.5);
      pallet(kit, x1 + 3.4, z0 - 2.7);
      heap(kit, ...along(0.3, back + 6), 2.4, 1.2, GRAVEL);
      kit.builder(x0 + 2, z0 - 3, 0.6);
      kit.builder(x0 + 4, z1 + 2, 3.6, 2);
      break;
    }
    case 'walls': {
      slab(kit, box0, false);
      blockWalls(kit, box0, 1.2 + (plot.id % 3) * 0.6);
      for (let k = 0; k < 4; k++) pallet(kit, x1 + 2, z0 - 1.5 - k * 1.3, 0, 1 + (k % 2));
      cementMixer(kit, x0 - 2, z0 - 3);
      heap(kit, x0 - 2.5, z1 + 1, 1.8, 1, SAND);
      kit.builder(x0 + 3, z0 - 1.2, 0.2);
      kit.builder(x1 - 2, z1 + 1.2, Math.PI, 1);
      kit.builder(x0 - 1, z0 - 2.4, 1.9, 2);
      cranes.targets.set(plot.id, { ...kit.local((x0 + x1) / 2, (z0 + z1) / 2), y: LEVEL + 3 });
      break;
    }
    case 'shell': {
      slab(kit, box0, false);
      blockWalls(kit, box0, 5.8, true);
      yield 'sites';
      // The ceilings of both floors, the lower one a band of concrete in the walls.
      kit.box(x1 - x0 + 0.06, 0.24, z0 - z1 + 0.06, CONCRETE, (x0 + x1) / 2, 2.94, (z0 + z1) / 2);
      kit.box(x1 - x0 + 0.3, 0.25, z0 - z1 + 0.3, CONCRETE, (x0 + x1) / 2, 6.1, (z0 + z1) / 2);
      roofFrame(kit, box0, 6.1, 3.4, 0.8);
      // The gable ends, in blocks.
      for (const end of [x0 + 0.15, x1 - 0.15]) {
        parts.add(
          gableEnds(z0 - z1, 0.3, 0, 3.4),
          BLOCK,
          kit.frame.at(end, 6.35, (z0 + z1) / 2, { ry: plot.rotation + Math.PI / 2 }),
        );
      }
      yield 'sites';
      scaffold(kit, box0, 6.2, ['left']);
      for (let k = 0; k < 3; k++) pallet(kit, x0 - 2.4, z0 - 1.5 - k * 1.3, 0.1);
      kit.box(4, 0.4, 1.2, TIMBER, x1 + 3, 0, z1 + 1);
      kit.builder(x1 + 1, z0 + 0.6, 0.3);
      kit.builder(x0 + 3, z1 - 0.7, 3.0, 2);
      kit.builder(x0 + 5, z0 + 1, 0, 1);
      break;
    }
    case 'render': {
      // Nearly done: the walls up, the roof on, the render half on and the scaffolding coming down.
      slab(kit, box0, false);
      const faces = new Faces();
      // Its windows are in, their glass still behind blue film. The render is on, white, along the right side;
      // the front still has its grey coat with the mesh in it, and the other two are bare blocks.
      const film = (u, v, w, h) => glazed(u, v, w, h, { frame: FRAME, pane: FILM, bars: w > 1.4 ? [0.5] : [] });
      const openings = houseOpenings(box0, 2, film);
      const [eave, ridge] = [6.2, 9.4];
      for (const end of ['left', 'right']) openings[end].push(film(0, eave + 0.8, 1.4, 1.3));
      yield 'sites';
      const walls = wallsOf(box0);
      const colors = { front: '#b9b8b1', right: RENDER };
      addWalls(faces, {
        ...walls,
        base: 0.28,
        top: eave,
        color: BLOCK,
        colors,
        openings,
        ridge,
        along: 'x',
        eaves: true,
      });
      yield 'sites';
      addField(faces, 'front', walls, [-walls.width / 2 + 0.02, 0.32, -walls.width * 0.34, eave - 0.02], RENDER);
      const color = plot.id % 2 ? TILES : ROOF;
      addTiledRoof(faces, { ...walls, eave, ridge, along: 'x', color, trim: TIMBER, random });
      yield 'sites';
      kit.lay(faces);
      scaffold(kit, box0, 6.2, ['front', 'right']);
      kit.box(1.4, 1.2, 1.4, '#e8e4dc', x0 - 2.5, 0, z0 - 1);
      kit.builder(x1 + 1.6, z0 - 2, -1.4, 1);
      kit.builder(x0 - 2, z0 + 1, 0.7);
      break;
    }
    case 'rising': {
      // A block of flats going up: its ground floor walls up and the floor over them cast, the next
      // floor's walls rising (two floors done on the larger), scaffolding round three sides.
      const floors = plot.storeys ?? 2;
      const front = plot.id % 2 ? 0 : 2;
      const block = { x0: -15 + front, x1: 15 + front, z0: -8, z1: -20 };
      // Where its crane stands, in the plot's frame, to put its pile and its loads in reach.
      const c = NEWTOWN.cranes.find(one => one.plot === plot.id);
      const [cos, sin] = [Math.cos(plot.rotation), Math.sin(plot.rotation)];
      const [dx, dz] = [c.x - plot.x, c.z - plot.z];
      const [cx, cz] = [dx * cos - dz * sin, dx * sin + dz * cos];
      const towards = cx < (block.x0 + block.x1) / 2 ? 1 : -1;
      slab(kit, block, false);
      for (let f = 0; f < floors; f++) {
        const y = f * 3;
        blockWallsAt(kit, block, y, 2.7);
        yield 'sites';
        kit.box(30.5, 0.3, 12.5, CONCRETE, (block.x0 + block.x1) / 2, y + 3, -14);
      }
      blockWallsAt(kit, block, floors * 3, 1.4);
      yield 'sites';
      scaffold(kit, block, floors * 3 + 1.5, ['left']);
      // Formwork props under the edge, a stack of formwork boards.
      for (let k = 0; k < 6; k++) kit.box(0.12, 2.7, 0.12, '#c9b23a', block.x0 - 2 + k * 0.3, 0, block.z1 - 3);
      kit.box(2.5, 0.8, 1.2, '#a4733f', block.x0 - 3, 0, -26);
      yield 'sites';
      // Concrete mixer lorry by the front.
      const lorry = Math.min(block.x1 + 4.5, plot.width / 2 - 4);
      setDown(group, parts, mixerLorry(), kit.frame.at(lorry, 0, -5.5, { ry: plot.rotation + Math.PI / 2 }));
      kit.builder(block.x1 + 1.6, -9, -1.2, 2);
      kit.builder(block.x0 + 6, -21.5, 3.1);
      kit.builder(block.x0 + 9, -21.8, 2.9, 1);
      const reach = Math.max(block.x0 + 3, Math.min(block.x1 - 3, cx));
      cranes.targets.set(plot.id, { ...kit.local(reach, -17), y: LEVEL + floors * 3 + 1.7 });
      const [px, pz] = [cx + towards * 8, Math.max(cz - 10, -plot.depth + 3)];
      cranes.piles.set(plot.id, { ...kit.local(px, pz), y: LEVEL });
      for (let k = 0; k < 6; k++) pallet(kit, px - 1.4 + (k % 3) * 1.4, pz + 1.2 - Math.floor(k / 3) * 1.1);
      break;
    }
    case 'yard': {
      // The site office: two containers with a third on top, a stair up to it, windows that are
      // lit late; a toilet, a skip, heaps, a mixer, pallets, a small loader.
      const [ox, oz] = [-plot.width / 2 + 4.2, back + 3.2];
      const faces = new Faces();
      [
        [0, 0.12],
        [0, 2.74],
        [2.5, 0.12],
      ].forEach(([dx, y], k) => {
        const color = ['#e8e4d8', '#6f8fa6', '#e8e4d8'][k];
        const cabin = { x: ox + 0.1, z: oz + dx, width: 6, depth: 2.45 };
        const pane = u =>
          glazed(u, y + 1.05, 1.15, 0.95, {
            frame: FRAME,
            deep: 0.06,
            sill: false,
            glow: paneLight(k !== 2, random),
            shade: k ? 0.3 : 0,
          });
        const front = [pane(-1.5), pane(1.2)];
        addWalls(faces, { ...cabin, base: y, top: y + 2.5, color, openings: { front } });
        // The steel of its frame, at its foot, its top and its corners, and a door at the end.
        for (const [low, high] of [
          [y - 0.02, y + 0.14],
          [y + 2.38, y + 2.54],
        ])
          faces.box([ox - 2.93, low, oz + dx - 1.26], [ox + 3.13, high, oz + dx + 1.26], toned(color, 0.72));
        for (const cx of [ox - 2.88, ox + 3.08])
          for (const cz of [-1.21, 1.21])
            faces.box(
              [cx - 0.06, y + 0.14, oz + dx + cz - 0.06],
              [cx + 0.06, y + 2.38, oz + dx + cz + 0.06],
              toned(color, 0.8),
            );
        addField(faces, 'right', cabin, [-0.4, y + 0.16, 0.45, y + 2.2], toned(color, 0.62));
        // It stands on timbers.
        if (y < 1)
          for (const cx of [ox - 2.3, ox + 2.5])
            faces.box([cx - 0.12, 0, oz + dx - 1.2], [cx + 0.12, y - 0.02, oz + dx + 1.2], PLANK);
      });
      yield 'sites';
      kit.lay(faces);
      kit.beam([ox + 3.2, 0, oz + 3.8], [ox + 3.2, 2.6, oz + 1.2], 0.6, '#7b8186');
      box(1.1, 2.3, 1.1, '#3f6ea8', ox + 6, 0, oz + 0.5);
      kit.box(1.2, 0.08, 1.2, '#e8e4dc', ox + 6, 2.3, oz + 0.5);
      skipBin(kit, plot.width / 2 - 3, back + 3.5);
      heap(kit, plot.width / 2 - 3.5, -10, 2.2, 1.4, SAND);
      heap(kit, plot.width / 2 - 3.5, -16, 2, 1.2, GRAVEL);
      cementMixer(kit, 0, -12);
      for (let k = 0; k < 6; k++) pallet(kit, -2.5 + (k % 3) * 1.4, -6 - Math.floor(k / 3) * 1.1);
      yield 'sites';
      setDown(group, parts, posedLoader(), kit.frame.at(-4, 0, -22, { ry: plot.rotation + 2.2 }));
      kit.builder(-1, -9.5, 0.8);
      kit.builder(ox + 3.6, oz + 4.6, 2.8, 1);
      cranes.piles.set(plot.id, { ...kit.local(-1.1, -6.5), y: LEVEL });
      break;
    }
    default:
      break;
  }
}

/** Walls of red blocks round a box, `height` high on the floor `y`, with window gaps, for a block of flats: full height, or still rising. */
function blockWallsAt(kit, box, y, height) {
  const faces = new Faces();
  const walls = wallsOf(box);
  const row = (length, bays) =>
    Array.from({ length: bays }, (_, k) => ({
      u: -length / 2 + (length * (k + 0.5)) / bays,
      v: y + 1.2,
      w: k % 3 === 1 ? 2.1 : 1.6,
      h: 1.4,
    }));
  const [long, short] = [row(walls.width, 9), row(walls.depth, 3)];
  // The way in, in the middle of the front.
  const front = long.map((one, k) => (k === 4 && y === 0 ? { ...one, v: y + 0.34, h: 2.26 } : one));
  addBlockwork(faces, walls, {
    ...LAID,
    y: y + 0.3,
    high: height,
    openings: { front, back: long, left: short, right: short },
    level: height > 2.4,
  });
  kit.lay(faces);
}

/** A skip with rubble in it. */
function skipBin(kit, lx, lz) {
  kit.box(1.9, 1.4, 3.6, '#d9a13a', lx, 0, lz);
  kit.box(1.6, 0.3, 3.2, '#8e8a80', lx, 1.2, lz);
  heap(kit, lx, lz + 0.4, 0.8, 0.5, '#9e968a');
}

/** The roadworks' excavator, posed with its bucket down in its hole. */
function posedExcavator() {
  const machine = excavator();
  machine.upper.rotation.y = 0.2;
  machine.boom.rotation.x = 0.35;
  machine.stick.rotation.x = -1.6;
  machine.bucket.rotation.x = 0.4;
  return machine;
}

/** The roadworks' small loader, its bucket lowered. */
function posedLoader() {
  const machine = skidSteer();
  machine.arms.rotation.x = 0.1;
  machine.bucket.rotation.x = -0.1;
  return machine;
}

/** A concrete mixer lorry: the model or, for want of it, a grey cab and chassis, and the drum, striped, tipped back over it, with its chute. */
function mixerLorry() {
  const model = workMachine('mixerlorry', { painted: '#e9e5da' });
  if (model) return model;
  const parts = new PartsBuilder({ bevel: 0.06 });
  parts.box(1.2, 0.6, 7.4, '#34383b', { y: 0.9 });
  parts.box(2.45, 1.6, 1.9, '#e6e2d8', { y: 2, z: -2.9 });
  parts.box(2.3, 0.7, 0.06, '#45555c', { y: 2.45, z: -3.86 });
  for (const x of [-1.23, 1.23]) parts.box(0.06, 0.6, 1.1, '#45555c', { x, y: 2.45, z: -2.95 });
  parts.add(new THREE.CylinderGeometry(1.15, 0.8, 4.6, 12), '#d8d4ca', { y: 2.6, z: 0.9, rx: Math.PI / 2 - 0.22 });
  parts.add(new THREE.CylinderGeometry(0.8, 0.45, 1, 12), '#d8d4ca', { y: 3.15, z: 3.6, rx: Math.PI / 2 - 0.22 });
  for (const z of [-0.6, 0.6, 1.8])
    parts.add(new THREE.CylinderGeometry(1.17 - z * 0.05, 1.17 - z * 0.05, 0.25, 12), '#d8503a', {
      y: 2.6 + z * 0.22,
      z: 0.9 + z,
      rx: Math.PI / 2 - 0.22,
    });
  parts.box(0.5, 0.15, 1.6, '#8b9097', { y: 2.3, z: 4.5, rx: 0.5 });
  // The drum's stands, front and back, on the chassis.
  parts.box(2.3, 1.2, 0.3, '#34383b', { y: 1.7, z: -1.3 });
  parts.box(1.4, 1.2, 0.4, '#34383b', { y: 1.7, z: 2.6 });
  for (const z of [-2.6, 1.4, 2.8]) {
    for (const x of [-1.05, 1.05])
      parts.add(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10), '#26282a', { x, y: 0.53, z, rz: Math.PI / 2 });
    parts.box(2.1, 0.16, 0.16, '#26282a', { y: 0.53, z });
  }
  const root = new THREE.Group();
  root.add(parts.mesh());
  return { root };
}

/** Sets a machine of the roadworks down at `at`, to stand there: a modelled one as itself, one built in code baked into `parts`. */
function setDown(group, parts, machine, at) {
  if (!machine.parts) return bakeMachine(parts, machine.root, at);
  const { root } = machine;
  root.position.set(at.x, at.y, at.z);
  root.rotation.set(0, at.ry ?? 0, 0);
  root.updateMatrixWorld(true);
  machine.follow();
  freeze(root);
  group.add(root);
}

/** Bakes a machine's group (its meshes as they stand) into `parts`, placed by `at` ({ x, y, z, ry }). */
function bakeMachine(parts, root, at) {
  root.position.set(at.x, at.y, at.z);
  root.rotation.set(0, at.ry ?? 0, 0);
  root.updateMatrixWorld(true);
  root.traverse(child => {
    if (!child.isMesh) return;
    let geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    for (const name of Object.keys(geometry.attributes))
      if (!['position', 'normal', 'color'].includes(name)) geometry.deleteAttribute(name);
    if (!geometry.attributes.color) return;
    geometry = geometry.applyMatrix4(child.matrixWorld);
    parts.parts.push(geometry);
  });
}

/** What the crane's model (see models/towercrane.py) is made to: its height, its reach, and where its mast and its jib begin. */
const MADE = { height: 24, jib: 26, foot: 3.1, root: 0.4 };

/** The crane at (x, z) as a model: as `crane` returns it, or null where there is none. */
function* modelledCrane({ x, z, height, jib }, statics, glowMaterial) {
  const found = fileOf('towercrane');
  if (!found) return null;
  raise(found, { parts: statics }, { x, y: LEVEL, z, ry: 0 }, { only: ['base'] });
  const [turning, tip] = [new PartsBuilder(), new PartsBuilder()];
  const only = ['turning', 'lacing', 'bay', 'glow'];
  // Its jib lies along +X, as it is turned by the crane's round.
  raise(found, { parts: turning, glow: tip }, { x: 0, y: 0, z: 0, ry: Math.PI / 2 }, { only });
  // One of the town's three is as tall as this and reaches as far; the others are drawn out or in to theirs.
  const [up, out] = [(height - MADE.foot) / (MADE.height - MADE.foot), (jib - MADE.root) / (MADE.jib - MADE.root)];
  for (const { attributes } of [...turning.parts, ...tip.parts]) {
    const { position } = attributes;
    for (let i = 0; i < position.count; i++) {
      const [px, py] = [position.getX(i), position.getY(i)];
      if (py > MADE.foot)
        position.setY(i, py < MADE.height ? MADE.foot + (py - MADE.foot) * up : py - MADE.height + height);
      if (px > MADE.root && py > MADE.foot + 6) position.setX(i, MADE.root + (px - MADE.root) * out);
    }
    yield 'sites';
  }
  const group = new THREE.Group();
  group.position.set(x, LEVEL, z);
  group.add(turning.mesh());
  group.add(tip.mesh({ material: glowMaterial, castShadow: false }));
  // The trolley hangs from the chords of the jib, which are a little over its foot.
  return { group, jibY: height + 0.08 };
}

/**
 * A self-erecting tower crane at (x, z): its cross of outriggers and their pads stand still, the
 * rest turns on them: the ballast on the turntable, the lattice mast and the jib out along +X from
 * its top, with the ties from the mast's head. Returns the turning group, the hook's group, and
 * how high the jib is.
 */
function crane({ x, z, height, jib }, statics, glowMaterial) {
  const y = LEVEL;
  // The outriggers and pads, still.
  for (const a of [0, Math.PI / 2]) {
    statics.add(new THREE.BoxGeometry(7, 0.35, 0.45), CRANE, { x, y: y + 0.5, z, ry: a + Math.PI / 4 });
  }
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const [px, pz] = [x + Math.cos(a) * 3.4, z + Math.sin(a) * 3.4];
    statics.box(0.9, 0.3, 0.9, '#6b5a44', { x: px, y: y + 0.15, z: pz });
    statics.box(0.3, 0.4, 0.3, CRANE, { x: px, y: y + 0.45, z: pz });
  }
  const turning = new PartsBuilder();
  // The turntable and its ballast.
  turning.add(new THREE.CylinderGeometry(1.4, 1.4, 0.5, 12), '#4a4f55', { y: 0.95 });
  turning.box(3.2, 0.4, 2.6, CRANE, { x: -1.2, y: 1.4 });
  for (let k = 0; k < 4; k++) turning.box(0.6, 1.4, 2.4, k % 2 ? '#9a9890' : '#8a8880', { x: -2.6 + k * 0.62, y: 2.3 });
  // The mast: four chords and the lattice between them.
  const m = 0.65;
  const [y0, y1] = [1.6, height];
  for (const [cx, cz] of [
    [-m, -m],
    [m, -m],
    [m, m],
    [-m, m],
  ]) {
    turning.box(0.12, y1 - y0, 0.12, CRANE, { x: cx, y: (y0 + y1) / 2, z: cz });
  }
  const step = 1.4;
  for (let yy = y0; yy < y1 - 0.1; yy += step) {
    const faces = [
      [
        [-m, -m],
        [m, -m],
      ],
      [
        [m, -m],
        [m, m],
      ],
      [
        [m, m],
        [-m, m],
      ],
      [
        [-m, m],
        [-m, -m],
      ],
    ];
    faces.forEach(([[ax, az], [bx, bz]], i) => {
      turning.beam({ x: ax, y: yy, z: az }, { x: bx, y: yy, z: bz }, 0.06, CRANE);
      const up = Math.min(yy + step, y1);
      const flip = (Math.round((yy - y0) / step) + i) % 2;
      turning.beam(
        flip ? { x: ax, y: yy, z: az } : { x: bx, y: yy, z: bz },
        flip ? { x: bx, y: up, z: bz } : { x: ax, y: up, z: az },
        0.05,
        CRANE,
      );
    });
  }
  // The head over the mast, and the jib: two chords along the bottom and one along the top, laced.
  turning.box(1.5, 0.3, 1.5, CRANE, { y: y1 + 0.15 });
  turning.beam({ x: 0, y: y1, z: 0 }, { x: 0, y: y1 + 4, z: 0 }, 0.18, CRANE);
  const [jb, jt, jw] = [y1, y1 + 1.2, 0.45];
  for (const side of [-1, 1])
    turning.beam({ x: 0.6, y: jb, z: side * jw }, { x: jib, y: jb, z: side * jw * 0.6 }, 0.08, CRANE);
  turning.beam({ x: 0.6, y: jt, z: 0 }, { x: jib - 0.6, y: jb + 0.3, z: 0 }, 0.08, CRANE);
  const bays = Math.round(jib / 1.6);
  for (let k = 0; k < bays; k++) {
    const [xa, xb] = [0.6 + ((jib - 0.6) * k) / bays, 0.6 + ((jib - 0.6) * (k + 1)) / bays];
    const topAt = xx => jt + ((jb + 0.3 - jt) * (xx - 0.6)) / (jib - 1.2);
    const narrow = xx => jw * (1 - (0.4 * (xx - 0.6)) / (jib - 0.6));
    for (const side of [-1, 1]) {
      turning.beam({ x: xa, y: jb, z: side * narrow(xa) }, { x: xb, y: topAt(xb), z: 0 }, 0.04, CRANE);
    }
    turning.beam({ x: xa, y: jb, z: -narrow(xa) }, { x: xa, y: jb, z: narrow(xa) }, 0.04, CRANE);
  }
  // The ties from the head to the jib, and the short tail behind the mast.
  turning.beam({ x: 0, y: y1 + 4, z: 0 }, { x: jib * 0.62, y: jt - 0.2, z: 0 }, 0.05, '#55595c');
  turning.beam({ x: 0, y: y1 + 4, z: 0 }, { x: -3, y: y1 + 0.6, z: 0 }, 0.05, '#55595c');
  turning.beam({ x: 0, y: y1 + 0.6, z: 0 }, { x: -3, y: y1 + 0.6, z: 0 }, 0.2, CRANE);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const mesh = turning.mesh();
  group.add(mesh);
  const tip = glowParts();
  tip.box(0.25, 0.25, 0.25, '#ffffff', { x: jib - 0.2, y: jb + 0.5 });
  tip.box(0.25, 0.25, 0.25, '#ffffff', { x: 0, y: y1 + 4.2 });
  group.add(tip.mesh({ material: glowMaterial, castShadow: false }));
  return { group, jibY: jb };
}

/**
 * The trolley, its rope, the hook and the load it carries, as one mesh whose rope and hook are moved
 * by shifting its corners (see `set`), so the whole costs one draw call.
 */
function hookGear(kind) {
  const trolley = new PartsBuilder().box(0.9, 0.35, 0.8, '#55595c', { y: -0.2 });
  const rope = new PartsBuilder().box(0.04, 1, 0.04, '#2f3133', { y: -0.9 });
  const hook = new PartsBuilder({ bevel: 0.03 })
    .box(0.35, 0.5, 0.25, '#d8503a', { y: -0.25 })
    .box(0.08, 0.32, 0.08, '#3a3d40', { y: -0.62 })
    .box(0.3, 0.08, 0.08, '#3a3d40', { x: 0.11, y: -0.78 })
    .box(0.08, 0.16, 0.08, '#3a3d40', { x: 0.22, y: -0.7 });
  const load = new PartsBuilder({ bevel: 0.02 });
  // The slings down to the load.
  for (const [sx, sz] of [
    [-0.5, -0.4],
    [0.5, -0.4],
    [0.5, 0.4],
    [-0.5, 0.4],
  ]) {
    load.beam({ x: 0, y: -0.8, z: 0 }, { x: sx, y: -2, z: sz }, 0.03, '#3a3d40');
  }
  if (kind === 'blocks') {
    load.box(1.2, 0.14, 0.9, PLANK, { y: -2.9 });
    load.box(1.1, 0.75, 0.85, BLOCK, { y: -2.45 });
  } else if (kind === 'timber') {
    for (let k = 0; k < 4; k++) load.box(0.22, 0.22, 4.2, TIMBER, { x: -0.36 + k * 0.24, y: -2.15 });
    for (let k = 0; k < 3; k++) load.box(0.22, 0.22, 4.2, TIMBER, { x: -0.24 + k * 0.24, y: -1.93 });
  } else {
    load.add(new THREE.CylinderGeometry(0.6, 0.3, 1, 10), '#7b8186', { y: -2.3 });
    load.box(0.3, 0.12, 0.3, '#3a3d40', { y: -2.9 });
  }
  const pieces = [trolley, rope, hook, load].map(p => p.geometry());
  const ranges = [];
  let start = 0;
  for (const g of pieces) {
    ranges.push([start, start + g.attributes.position.count]);
    start += g.attributes.position.count;
  }
  const merged = new PartsBuilder();
  merged.parts.push(...pieces);
  const mesh = merged.mesh();
  const positions = mesh.geometry.attributes.position;
  const base = Float32Array.from(positions.array);
  mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -12, 0), 16);
  let bottom = 0;
  for (let i = ranges[3][0]; i < ranges[3][1]; i++) bottom = Math.min(bottom, base[i * 3 + 1]);
  return {
    mesh,
    /** How far below the hook the bottom of its load hangs (negative). */
    bottom,
    /** Drops the hook `drop` metres below the trolley, carrying its load or not. */
    set(drop, carrying) {
      const a = positions.array;
      for (let i = ranges[1][0]; i < ranges[1][1]; i++) {
        a[i * 3 + 1] = base[i * 3 + 1] < -0.5 ? -drop : -0.4;
      }
      for (let i = ranges[2][0]; i < ranges[2][1]; i++) a[i * 3 + 1] = base[i * 3 + 1] - drop;
      for (let i = ranges[3][0]; i < ranges[3][1]; i++) {
        a[i * 3] = carrying ? base[i * 3] : 0;
        a[i * 3 + 1] = carrying ? base[i * 3 + 1] - drop : -drop;
        a[i * 3 + 2] = carrying ? base[i * 3 + 2] : 0;
      }
      positions.needsUpdate = true;
    },
  };
}

/**
 * A crane's round: pick a load up off the pile, lift it, slew round to the walls and trolley out,
 * lower it, pause while it is taken off, lift the empty hook, and slew back. Each step eases in and
 * out, and there are pauses between. Returns the pose at `time` along it.
 */
function craneRound(c, pile, target, jibY, bottom) {
  const polar = p => ({ angle: Math.atan2(-(p.z - c.z), p.x - c.x), radius: Math.hypot(p.x - c.x, p.z - c.z) });
  const [from, to] = [polar(pile), polar(target)];
  let turn = to.angle - from.angle;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const high = 3.5;
  const [low0, low1] = [jibY - (pile.y - LEVEL) + bottom, jibY - (target.y - LEVEL) + bottom];
  const slew = Math.abs(turn) / 0.12 + 4;
  // [duration, angle, radius, drop, carrying] at the end of each step.
  const steps = [
    [5, 0, from.radius, low0, false],
    [3, 0, from.radius, low0, true],
    [7, 0, from.radius, high, true],
    [slew, 1, to.radius, high, true],
    [4, 1, to.radius, high, true],
    [7, 1, to.radius, low1, true],
    [5, 1, to.radius, low1, false],
    [6, 1, to.radius, high, false],
    [9, 1, to.radius, high, false],
    [slew, 0, from.radius, high, false],
    [4, 0, from.radius, high, false],
  ];
  const total = steps.reduce((sum, s) => sum + s[0], 0);
  return time => {
    let t = time % total;
    let prev = steps.at(-1);
    for (const step of steps) {
      if (t > step[0]) {
        t -= step[0];
        prev = step;
        continue;
      }
      const e = smoothstep(t / step[0], 0, 1);
      const lerp = (a, b) => a + (b - a) * e;
      return {
        angle: from.angle + turn * lerp(prev[1], step[1]),
        radius: lerp(prev[2], step[2]),
        drop: lerp(prev[3], step[3]),
        carrying:
          step[4] && prev[4]
            ? true
            : step[4] && !prev[4]
              ? t > step[0] * 0.5
              : prev[4] && !step[4]
                ? t < step[0] * 0.5
                : false,
      };
    }
    return { angle: from.angle, radius: from.radius, drop: high, carrying: false };
  };
}

/** Builds the building sites all at once (see newtownSiteSlices). */
export const buildNewtownSites = (group, obstacles) => runToEnd(newtownSiteSlices(group, obstacles));

/** Everything of the building sites (see the top of this file), into `group`, with their solid parts added to `obstacles`. */
export function* newtownSiteSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const fine = new PartsBuilder();
  const cranes = { targets: new Map(), piles: new Map() };
  let count = 0;
  for (const { plot, solid } of WHOLE_PLOTS) {
    if (!['render', 'shell', 'walls', 'slab', 'yard', 'dig', 'pegged', 'rising'].includes(plot.kind)) continue;
    yield* site(plot, parts, fine, cranes, group);
    yield 'sites';
    obstacles.push(solid);
    if (++count % 3 === 0) yield 'sites';
  }
  // Each crane works between a pile in its own plot or the yard beside it and the walls nearest it.
  const lamps = new THREE.MeshLambertMaterial({ color: '#5a2a24', emissive: '#ff5a3a', emissiveIntensity: 0 });
  const working = [];
  for (const [k, c] of NEWTOWN.cranes.entries()) {
    const near = (map, fallback) => {
      let best = fallback;
      for (const p of map.values()) {
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (d < c.jib - 2 && d > 6 && (!best || d < Math.hypot(best.x - c.x, best.z - c.z))) best = p;
      }
      return best;
    };
    const pile = near(cranes.piles, { x: c.x + 8, z: c.z, y: LEVEL });
    const target = near(cranes.targets, { x: c.x, z: c.z - 12, y: LEVEL + 3 });
    const { group: turning, jibY } = (yield* modelledCrane(c, parts, lamps)) ?? crane(c, parts, lamps);
    turning.userData.crane = true;
    const gear = hookGear(['blocks', 'timber', 'bucket'][k % 3]);
    gear.mesh.position.y = jibY;
    turning.add(gear.mesh);
    group.add(turning);
    working.push({ turning, gear, round: craneRound(c, pile, target, jibY, gear.bottom), offset: k * 23 });
    yield 'cranes';
  }
  yield 'cranes';
  parts.parts.push(...fine.parts);
  group.add(yield* parts.meshSlices());
  const pose = time => {
    for (const { turning, gear, round, offset } of working) {
      const { angle, radius, drop, carrying } = round(time + offset);
      turning.rotation.y = angle;
      gear.mesh.position.x = radius;
      gear.set(drop, carrying);
    }
  };
  let time = 0;
  pose(0);
  return {
    update(dt, night) {
      time += dt;
      lamps.emissiveIntensity = night * 1.6;
      pose(time);
    },
  };
}
