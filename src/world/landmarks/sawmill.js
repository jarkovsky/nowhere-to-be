// The sawmill in the foothills, facing the old line: an open-sided shed with a saw bench along its
// back, where a carriage runs a log past a spinning blade, which takes a slab off its near side,
// and back; stacks of planks under a lean-to beside it, a pile of logs and a heap of sawdust. A
// forklift sets a bundle of planks down on a low pile before the stacks, comes back for it later and
// takes it away again, and a sawyer by the bench waves to a car that stops near.
import * as THREE from 'three';
import { clamp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { ride, wheelOf } from '../../core/standing.js';
import { FOOTHILLS } from '../layout.js';
import { PartsBuilder, gableRoof, vertexColorMaterial } from '../build.js';
import { roofOverBox } from '../roofs.js';
import { drivingHeight } from '../terrain.js';
import { framer } from './frame.js';
import { arm, person, place, shoulderOf } from './footfolk.js';
import { workMachine } from './workmodels.js';

const TIMBER = '#8a6540';
const PLANK = ['#c9a46a', '#b98f55', '#d3b27a'];
const END = '#d8bd8a';
const DARK = '#3b3f3c';
const STEEL = '#8e918c';
const BEAM = '#7a5836';
const TIN = '#8b7566';
const RIB = '#9a8474';
const ORANGE = '#d9752e';

/** The saw bench: how long its bed is, and where it lies in the mill's frame (x along it, +z the front). */
const BENCH = 9.6;
const BENCH_Z = -5.4;
/** The blade: its radius, the height of its shaft, and where it stands, just in front of the bed. */
const BLADE = 0.95;
const ARBOR = 1;
const BLADE_Z = BENCH_Z + 0.62;
/** The log on the carriage, its middle this far in front of the middle of the bed, and the carriage's deck. */
const LOG = 3.4;
const LOG_Z = 0.4;
const DECK = 3.8;
/** How far the carriage goes either way from the blade: until the log's end is clear of it. */
const RUN = LOG / 2 + BLADE;
/** The forklift's way, along the mill's z at `x`: where it waits, where it stops to lift, and where it stands to set its bundle down. */
const YARD = { x: 9.1, wait: 5.5, stop: 1.75, pile: 0.45 };
/** How high its forks are as it drives loaded, over the pile with a bundle on them, and under one that lies there. */
const FORKS = { drive: 0.12, over: 1.25, under: 0.86 };
/** The low pile the bundle is set down on: how high it is; and how far ahead of the forklift the bundle is on its forks. */
const PILE = 0.88;
const AHEAD = -2.06;
/** The top of the forks when they are down, and the height of the bearers under the bundle that they go in between. */
const [FORK_TOP, BEARERS] = [0.075, 0.1];

/**
 * The disc of a circular saw, standing across Z about the middle of its shaft: a ring of `count` teeth raked
 * the way they cut, clockwise from in front.
 */
export function sawDisc(radius, count = 24, thick = 0.04) {
  const outline = new THREE.Shape();
  for (let i = 0; i < count; i++) {
    // Each tooth rises slowly behind its point and drops steeply in front of it.
    for (const [part, out] of [
      [0, 1.03],
      [0.16, 0.93],
      [0.32, 0.92],
    ]) {
      const turn = ((i + part) / count) * Math.PI * 2;
      const at = [Math.cos(turn) * radius * out, Math.sin(turn) * radius * out];
      if (i || part) outline.lineTo(...at);
      else outline.moveTo(...at);
    }
  }
  const disc = new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: false });
  disc.translate(0, 0, -thick / 2);
  return disc;
}

/** Sheets of corrugated iron over a gable roof from gableRoof(), as ribs down its two slopes and a cap along its ridge. */
function ribs(parts, frame, { x = 0, z = 0, turn = 0 }, [width, depth, eave, ridge, overhang], color, cap) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const at = (lx, y, lz) => frame.at(x + lx * cos + lz * sin, y, z - lx * sin + lz * cos);
  const half = width / 2;
  const reach = half + overhang;
  const tip = eave - ((ridge - eave) / half) * overhang;
  const long = depth / 2 + overhang;
  const { bevel } = parts;
  parts.bevel = 0;
  const count = Math.round((2 * long) / 0.45);
  for (let k = 0; k < count; k++) {
    const lz = -long + ((k + 0.5) / count) * 2 * long;
    for (const side of [-1, 1])
      parts.beam(at(side * reach, tip + 0.16, lz), at(side * 0.1, ridge + 0.15, lz), 0.12, color, 0.05);
  }
  for (const side of [-1, 1])
    parts.beam(
      at(side * 0.09, ridge + 0.17, -long - 0.02),
      at(side * 0.09, ridge + 0.17, long + 0.02),
      0.26,
      cap,
      0.06,
    );
  parts.bevel = bevel;
}

/** A stack of planks `width` by `depth` and `height` tall, as layers with a gap between, standing at (x, z) in a frame. */
function planks(parts, frame, x, z, width, depth, height) {
  const layers = Math.round(height / 0.22);
  for (let k = 0; k < layers; k++) {
    parts.box(
      width,
      0.2,
      depth,
      PLANK[k % 3],
      frame.at(x, 0.1 + k * 0.22, z, { ry: frame.rotation + ((k % 2) - 0.5) * 0.02 }),
    );
  }
  // Short sticks between the layers at each end.
  for (const end of [-1, 1])
    parts.box(0.12, height, 0.12, TIMBER, frame.at(x + end * (width / 2 - 0.2), height / 2, z));
}

/** The forklift, facing -Z: `forks` is what slides up its mast, and `wheels` turn. */
function forkliftTruck() {
  const model = workMachine('forklift', { painted: ORANGE });
  if (model) {
    const { root, nodes, parts } = model;
    const wheels = Object.entries(nodes)
      .filter(([name]) => name.startsWith('wheel.'))
      .map(([, node]) => wheelOf(node, node.position.y));
    return { root, parts, wheels, forks: nodes.forks, low: nodes.forks.position.y };
  }
  // An orange body with its counterweight behind, a seat under a cage of bars, a mast with forks,
  // and four wheels, the ones it steers by smaller.
  const forklift = new THREE.Group();
  const lorry = new PartsBuilder({ bevel: 0.07 })
    .box(1.12, 0.44, 1.9, ORANGE, { y: 0.6, z: 0.3 })
    .box(1.26, 0.12, 0.62, ORANGE, { y: 0.84, z: -0.36 })
    .box(0.96, 0.44, 0.86, ORANGE, { y: 1.02, z: 0.72 })
    .box(1.2, 0.86, 0.42, '#454b49', { y: 0.86, z: 1.28 })
    .box(0.9, 0.62, 0.2, ORANGE, { y: 1.08, z: -0.48 })
    .box(0.54, 0.14, 0.54, DARK, { y: 1.29, z: 0.62 })
    .box(0.52, 0.6, 0.14, DARK, { y: 1.6, z: 0.92, rx: 0.12 });
  lorry.bevel = 0;
  lorry
    .add(new THREE.TorusGeometry(0.17, 0.025, 5, 12), DARK, { y: 1.62, z: -0.2, rx: -1.0 })
    .box(0.32, 0.03, 0.04, DARK, { y: 1.62, z: -0.2, rx: -1.0 })
    .beam({ x: 0, y: 1.62, z: -0.2 }, { x: 0, y: 1.3, z: -0.42 }, 0.05, DARK);
  for (const x of [-0.5, 0.5]) {
    lorry
      .beam({ x, y: 1.1, z: -0.5 }, { x: x * 0.94, y: 2.86, z: -0.24 }, 0.075, DARK)
      .beam({ x, y: 1.2, z: 1.2 }, { x: x * 0.94, y: 2.86, z: 0.98 }, 0.075, DARK)
      .box(0.09, 0.09, 1.36, DARK, { x: x * 0.94, y: 2.88, z: 0.37 })
      // The mast: a pair of channels, joined over the top and across the middle, the foot of each on the axle.
      .box(0.1, 2.5, 0.14, STEEL, { x: x * 0.92, y: 1.36, z: -0.86 })
      .box(0.09, 0.12, 0.3, DARK, { x: x * 0.92, y: 0.5, z: -0.72 });
  }
  for (let k = 0; k < 6; k++) lorry.box(0.98, 0.05, 0.07, DARK, { y: 2.91, z: -0.24 + k * 0.243 });
  for (const y of [0.3, 1.5, 2.54]) lorry.box(0.96, 0.1, 0.08, DARK, { y, z: -0.82 });
  lorry.add(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 8), '#c9cdc6', { y: 1.4, z: -0.83 });
  for (const [x, z, r] of [
    [-0.72, -0.3, 0.38],
    [0.72, -0.3, 0.38],
    [-0.66, 1.0, 0.3],
    [0.66, 1.0, 0.3],
  ]) {
    const turned = { x, y: r, z, rz: Math.PI / 2 };
    lorry.add(new THREE.CylinderGeometry(r, r, 0.26, 14), '#2c302e', turned);
    lorry.add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.29, 10), '#e4dcc4', turned);
  }
  forklift.add(lorry.mesh());
  const forks = new THREE.Group();
  forks.add(
    new PartsBuilder({ bevel: 0.025 })
      .box(1.16, 0.1, 0.07, DARK, { y: 0.14, z: -0.985 })
      .box(1.16, 0.1, 0.07, DARK, { y: 0.52, z: -0.985 })
      .box(0.07, 0.9, 0.05, DARK, { x: -0.5, y: 0.55, z: -0.985 })
      .box(0.07, 0.9, 0.05, DARK, { x: 0.5, y: 0.55, z: -0.985 })
      .box(1.07, 0.07, 0.05, DARK, { y: 0.98, z: -0.985 })
      .box(0.14, 0.56, 0.06, STEEL, { x: -0.35, y: 0.32, z: -1.04 })
      .box(0.14, 0.56, 0.06, STEEL, { x: 0.35, y: 0.32, z: -1.04 })
      .box(0.14, 0.06, 1.2, STEEL, { x: -0.35, y: 0.07, z: -1.6 })
      .box(0.14, 0.06, 1.2, STEEL, { x: 0.35, y: 0.07, z: -1.6 })
      .mesh(),
  );
  // The model's forks reach further out than these did.
  forks.position.z = -0.45;
  forklift.add(forks);
  const root = forklift;
  const layout = { track: 1.4, front: -0.3, rear: 1 };
  return { root, wheels: [], layout, forks, low: 0 };
}

/** The bundle of planks it carries: four layers strapped together on two bearers, its foot at 0. */
function plankBundle() {
  const parts = new PartsBuilder({ bevel: 0.02 });
  for (const x of [-0.08, 0.5, -0.5]) parts.box(0.09, BEARERS, 1, TIMBER, { x, y: BEARERS / 2 });
  for (let k = 0; k < 4; k++)
    parts.box(1.1 - (k % 2) * 0.05, 0.11, 1.05, PLANK[k % 3], { y: BEARERS + 0.06 + k * 0.13 });
  for (const x of [-0.42, 0.42]) parts.box(0.05, 0.53, 1.07, '#5b6b72', { x, y: BEARERS + 0.256 });
  return parts.mesh();
}

/** Builds it all at once (see sawmillSlices). */
export const buildSawmill = (group, obstacles) => runToEnd(sawmillSlices(group, obstacles));

/** Builds the sawmill, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* sawmillSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.05 });
  const mill = framer(FOOTHILLS.sawmill);
  const { rotation, local } = mill;
  const box = (lx, lz, halfX, halfZ) => ({ ...local(lx, lz), halfX, halfZ, rotation, radius: 0 });

  // The shed: four posts and a gable roof, open all round.
  for (const x of [-5, 5]) for (const z of [-6.2, 0.2]) parts.box(0.32, 3.5, 0.32, TIMBER, mill.at(x, 1.65, z));
  // A car stops at the edge of it, as at a house: everything under the roof is one solid.
  obstacles.push(box(0, -3, 5.4, 3.5));
  const roof = [10.8, 7.2, 3.4, 4.7, 0.4];
  parts.add(gableRoof(...roof), TIN, mill.at(0, 0, -3, { ry: rotation }));
  yield 'shed';
  ribs(parts, mill, { z: -3 }, roof, RIB, TIN);
  yield 'shed';
  // Beams across the posts, and the saw bench along the back: the bed the carriage runs along on
  // two rails, with a stop at each end.
  for (const z of [-6.2, 0.2]) parts.box(10.4, 0.25, 0.25, TIMBER, mill.at(0, 3.35, z));
  // Ties across from side to side with a post up to the ridge and struts from its foot, and a brace from each
  // post to the beam and the tie over it.
  for (const x of [-5, 0, 5]) {
    parts.box(0.2, 0.24, 6.4, BEAM, mill.at(x, 3.36, -3));
    if (x) continue;
    parts.box(0.2, 1.2, 0.2, BEAM, mill.at(x, 3.98, -3));
  }
  parts.box(0.2, 0.22, 7.6, BEAM, mill.at(0, 4.56, -3));
  for (const z of [-6.2, -3, 0.2]) {
    for (const side of [-1, 1]) parts.beam(mill.at(side * 4.9, 3.5, z), mill.at(side * 0.1, 4.62, z), 0.12, BEAM, 0.18);
  }
  for (const x of [-1, 1]) {
    for (const z of [-6.2, 0.2]) {
      const inward = z < -3 ? 1 : -1;
      parts.beam(mill.at(x * 5, 2.45, z), mill.at(x * 4.1, 3.3, z), 0.14, BEAM);
      parts.beam(mill.at(x * 5, 2.45, z), mill.at(x * 5, 3.3, z + inward * 0.9), 0.14, BEAM);
    }
  }
  parts.box(BENCH, 0.8, 1, TIMBER, mill.at(0, 0.4, BENCH_Z));
  parts.box(BENCH, 0.1, 1.1, '#6f5238', mill.at(0, 0.85, BENCH_Z));
  for (const end of [-1, 1]) parts.box(0.1, 0.12, 1.3, STEEL, mill.at((end * (BENCH - 0.2)) / 2, 0.92, BENCH_Z));
  for (const z of [-0.35, 0.35]) parts.box(BENCH, 0.06, 0.08, STEEL, mill.at(0, 0.93, BENCH_Z + z));
  // The saw's stand in front of the bed, with the bearing the blade's shaft turns in and a switch box.
  parts.box(0.6, 0.85, 0.5, DARK, mill.at(0, 0.425, BLADE_Z + 0.38));
  parts.box(0.28, 0.3, 0.5, STEEL, mill.at(0, ARBOR, BLADE_Z + 0.38));
  parts.add(
    new THREE.CylinderGeometry(0.07, 0.07, 0.4, 8),
    STEEL,
    mill.at(0, ARBOR, BLADE_Z + 0.2, { rx: Math.PI / 2 }),
  );
  parts.box(0.22, 0.3, 0.3, '#c4912e', mill.at(0.41, 0.6, BLADE_Z + 0.38));
  yield 'shed';

  // The open roof over the plank stacks against the shed's east side, and a pallet of planks in front of it.
  planks(parts, mill, 7.3, -4, 3.3, 3.5, 1.9);
  planks(parts, mill, 10.9, -4, 3.3, 3.5, 1.9);
  // Its roof runs along the two of them, on posts before and behind, with a way in between those for the forks.
  const lean = [4.6, 7.6, 2.5, 3, 0.2];
  parts.add(gableRoof(...lean), TIN, mill.at(9.1, 0, -4, { ry: rotation + Math.PI / 2 }));
  ribs(parts, mill, { x: 9.1, z: -4, turn: Math.PI / 2 }, lean, RIB, TIN);
  for (const z of [-5.95, -2.05]) {
    for (const x of [5.5, 7.6, 10.6, 12.7]) parts.box(0.16, 2.5, 0.16, TIMBER, mill.at(x, 1.2, z));
    parts.box(7.5, 0.16, 0.18, BEAM, mill.at(9.1, 2.5, z));
  }
  for (const x of [5.5, 12.7]) {
    parts.box(0.14, 0.16, 4, BEAM, mill.at(x, 2.48, -4));
    parts.box(0.14, 0.5, 0.14, BEAM, mill.at(x, 2.78, -4));
  }
  parts.box(7.5, 0.14, 0.14, BEAM, mill.at(9.1, 2.94, -4));
  obstacles.push(box(9.1, -4, 3.55, 1.85));
  // The low pile before them, where the forklift sets its bundle down.
  planks(parts, mill, YARD.x, YARD.pile + AHEAD, 1.2, 1.05, PILE);
  obstacles.push(box(YARD.x, YARD.pile + AHEAD, 0.6, 0.55));
  // Another beside it, in the corner by the shed, where a car could otherwise get its nose stuck.
  planks(parts, mill, 6.95, YARD.pile + AHEAD, 2, 1.05, 0.52);
  obstacles.push(box(6.95, YARD.pile + AHEAD, 1, 0.55));
  yield 'stacks';

  // The pile of logs by the shed's west end, lying side by side with their ends to the shed, each
  // row in the dips of the one below; and the heap of sawdust behind the saw.
  const logs = [
    [-5.3, 0.42, 0.42],
    [-4.45, 0.42, 0.42],
    [-3.6, 0.42, 0.42],
    [-2.75, 0.42, 0.42],
    [-4.85, 1.12, 0.4],
    [-4, 1.12, 0.4],
    [-3.15, 1.12, 0.4],
    [-4.4, 1.8, 0.38],
    [-3.55, 1.8, 0.38],
  ];
  for (const [k, [z, y, r]] of logs.entries()) {
    parts.add(
      new THREE.CylinderGeometry(r, r, 3.8, 10),
      k % 2 ? '#7d5a3c' : '#8a6747',
      mill.at(-7.4, y, z, { rz: Math.PI / 2 }),
    );
    parts.add(new THREE.CylinderGeometry(r * 0.84, r * 0.84, 3.84, 10), END, mill.at(-7.4, y, z, { rz: Math.PI / 2 }));
    parts.add(
      new THREE.CylinderGeometry(r * 0.4, r * 0.4, 3.86, 8),
      '#c79c62',
      mill.at(-7.4, y, z, { rz: Math.PI / 2 }),
    );
  }
  // A stake at each side keeps the bottom row from rolling.
  for (const x of [-8.6, -6.2]) for (const z of [-5.82, -2.23]) parts.box(0.14, 1, 0.14, TIMBER, mill.at(x, 0.5, z));
  obstacles.push(box(-7.4, -4, 1.95, 1.95));
  const dust = mill.local(0.4, -7.7);
  parts.add(new THREE.ConeGeometry(1.8, 1.3, 8), '#d9c08a', { ...dust, y: mill.ground(0.4, -7.7) + 0.65 });
  obstacles.push({ ...dust, radius: 1.5 });
  yield 'sawyer';

  // The sawyer by the bench, whose right arm is a mesh of its own, so it can wave.
  const jacket = '#b5402f';
  const sawyer = local(-2.7, -1.9);
  const base = mill.ground(-2.7, -1.9);
  const who = {
    jacket,
    shirt: true,
    trousers: '#4d4a40',
    hat: '#c9a23c',
    apron: '#7a5a3a',
    gloves: '#8a6a48',
    beard: true,
  };
  place(parts, person({ ...who, arms: 'left' }).geometry(), {
    ...sawyer,
    y: base,
    ry: rotation,
  });
  const wave = arm(who).mesh();
  const waving = new THREE.Group();
  waving.add(wave);
  const hung = shoulderOf(who);
  const shoulder = local(-2.7 + hung.x, -1.9);
  waving.position.set(shoulder.x, base + hung.y, shoulder.z);
  waving.rotation.y = rotation;
  group.add(waving);
  yield 'mesh';
  const standing = parts.mesh();
  group.add(standing);
  yield 'blade';

  // The blade: a toothed disc standing along the bed, just in front of it, on a shaft a little above the
  // bed, so it reaches from below the log to over its top. Its teeth and the slots in it show it turning.
  const disc = new PartsBuilder()
    .add(sawDisc(BLADE), '#b8beb7')
    .add(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 12), DARK, { rx: Math.PI / 2 })
    .add(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 6), STEEL, { rx: Math.PI / 2 });
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * Math.PI * 2;
    disc.box(0.24, 0.05, 0.052, '#7d827f', { x: Math.cos(a) * BLADE * 0.7, y: Math.sin(a) * BLADE * 0.7, rz: a });
  }
  const blade = disc.mesh();
  const spinner = new THREE.Group();
  spinner.add(blade);
  const bladeAt = local(0, BLADE_Z);
  spinner.position.set(bladeAt.x, mill.ground(0, BLADE_Z) + ARBOR, bladeAt.z);
  spinner.rotation.y = rotation;
  group.add(spinner);
  // The carriage: a deck on the rails, with the log lying along its front edge against two knees
  // and standing out over the edge, where the blade passes through it.
  const carriage = new THREE.Group();
  carriage.add(
    new PartsBuilder({ bevel: 0.04 })
      .box(DECK, 0.12, 1, DARK, { y: 0.03 })
      .box(DECK - 0.1, 0.05, 0.86, '#7a5836', { y: 0.11 })
      .add(new THREE.CylinderGeometry(0.4, 0.37, LOG, 10), '#7d5a3c', { y: 0.51, z: LOG_Z, rz: Math.PI / 2 })
      .add(new THREE.CylinderGeometry(0.33, 0.33, LOG + 0.04, 10), END, { y: 0.51, z: LOG_Z, rz: Math.PI / 2 })
      .add(new THREE.CylinderGeometry(0.16, 0.16, LOG + 0.06, 8), '#c79c62', { y: 0.51, z: LOG_Z, rz: Math.PI / 2 })
      .box(0.15, 0.8, 0.15, STEEL, { x: -1.1, y: 0.45, z: LOG_Z - 0.48 })
      .box(0.15, 0.8, 0.15, STEEL, { x: 1.1, y: 0.45, z: LOG_Z - 0.48 })
      .beam({ x: -1.1, y: 0.75, z: LOG_Z - 0.5 }, { x: -1.1, y: 0.1, z: LOG_Z - 0.85 }, 0.08, STEEL)
      .beam({ x: 1.1, y: 0.75, z: LOG_Z - 0.5 }, { x: 1.1, y: 0.1, z: LOG_Z - 0.85 }, 0.08, STEEL)
      .mesh(),
  );
  group.add(carriage);
  carriage.rotation.y = rotation;
  yield 'forklift';

  const truck = forkliftTruck();
  const bundle = plankBundle();
  group.add(truck.root, bundle);

  const forkAt = z => local(YARD.x, z);
  /** Where the bundle lies on the pile. */
  const laid = mill.at(YARD.x, PILE, YARD.pile + AHEAD);
  const held = new THREE.Vector3();
  const state = {
    time: 0,
    saw: 0,
    lorryStep: 0,
    lorryTime: 0,
    lorryZ: YARD.wait,
    lift: FORKS.drive,
    loaded: true,
    wave: 0,
  };
  /** Its round, gone through twice: once with the bundle, to set it down, and once without, to fetch it. */
  const LORRY = [
    ['wait', 3],
    ['forward', 5.5],
    ['raise', 2.5],
    ['place', 4.5],
    ['clear', 2.5],
    ['back', 5.5],
    ['rest', 2],
  ];
  const colliders = [];

  function update(dt, night = 0, player = null) {
    const working = night <= 0.5;
    state.time += dt;
    colliders.length = 0;
    // The carriage takes the log forward past the blade slowly and comes back quicker, and rests
    // at each end, where the log is clear of the blade.
    let x = -RUN;
    if (working) {
      state.saw += dt;
      const round = state.saw % 16;
      if (round < 8) x = -RUN + (2 * RUN * round) / 8;
      else if (round < 11) x = RUN - (2 * RUN * (round - 8)) / 3;
    }
    const cutting = working && state.saw % 16 < 8;
    const spot = local(x, BENCH_Z);
    carriage.position.set(spot.x, mill.ground(0, BENCH_Z) + 0.97, spot.z);
    // The blade turns down into the log as it comes, fast in the cut and idling between.
    blade.rotation.z -= dt * (cutting ? 20 : working ? 3 : 0);

    // The forklift's round, stopping while a car is in its way.
    const front = forkAt(state.lorryZ - 2.5);
    const blocked = player && Math.hypot(player.x - front.x, player.z - front.z) < 5.5;
    if (working && !blocked) {
      state.lorryTime += dt;
      const [name, length] = LORRY[state.lorryStep];
      const k = clamp(state.lorryTime / length, 0, 1);
      const between = (from, to, since = 0, until = 1) => from + (to - from) * smoothstep(k, since, until);
      const { wait, stop, pile } = YARD;
      const carries = state.loaded;
      if (name === 'forward') state.lorryZ = between(wait, stop);
      if (name === 'raise') state.lift = carries ? between(FORKS.drive, FORKS.over) : between(0, FORKS.under);
      if (name === 'place') {
        // In over the pile and down on it; or in under the bundle and up with it.
        state.lorryZ = between(stop, pile, 0, 0.55);
        const [from, to] = carries ? [FORKS.over, FORKS.under] : [FORKS.under, FORKS.over];
        state.lift = between(from, to, 0.6, 1);
      }
      if (name === 'clear') state.lorryZ = between(pile, stop);
      if (name === 'back') {
        state.lorryZ = between(stop, wait);
        state.lift = carries ? between(FORKS.over, FORKS.drive, 0, 0.6) : between(FORKS.under, 0, 0, 0.6);
      }
      if (state.lorryTime >= length) {
        state.lorryTime = 0;
        state.lorryStep = (state.lorryStep + 1) % LORRY.length;
        if (name === 'place') state.loaded = !carries;
      }
    }
    const at = forkAt(state.lorryZ);
    ride(truck, { ...at, heading: rotation }, drivingHeight, dt);
    truck.forks.position.y = truck.low + state.lift;
    // The bundle lies on the pile until the forks have it off it, and then goes with them.
    const onForks = state.loaded || LORRY[state.lorryStep][0] === 'place';
    truck.root.updateMatrixWorld(true);
    held.set(0, state.lift + FORK_TOP - BEARERS, AHEAD).applyMatrix4(truck.root.matrixWorld);
    const off = onForks ? clamp((held.y - laid.y) / 0.06, 0, 1) : 0;
    bundle.position.lerpVectors(laid, held, off);
    bundle.rotation.y = rotation;
    for (const z of [-0.2, 0.6, 1.4]) {
      const dz = z - 0.6;
      colliders.push({
        x: at.x + Math.sin(rotation) * dz,
        z: at.z + Math.cos(rotation) * dz,
        radius: 0.9,
        kind: 'forklift',
      });
    }

    // The sawyer waves to a car that has stopped near him, and puts his arm down when it drives on.
    const stopped =
      player && Math.hypot(player.x - sawyer.x, player.z - sawyer.z) < 18 && Math.abs(player.speed ?? 0) < 1.5;
    state.wave += ((stopped ? 1 : 0) - state.wave) * Math.min(1, dt * 3);
    waving.rotation.z = state.wave * (2.5 + Math.sin(state.time * 7) * 0.35);
  }

  update(0.001, 0, null);
  // The shed's roof and the lean-to's keep the rain off the bench and the stacks (see world/roofs.js).
  const floor = mill.at(0, 0, 0).y;
  const under = (lx, lz, halfX, halfZ, height) =>
    roofOverBox({ ...local(lx, lz), halfX, halfZ, rotation, floor, height: () => floor + height });
  const shelters = [under(0, -3, 5.8, 4.0, 3.3), under(9.1, -4, 4.0, 2.5, 2.4)];
  return {
    colliders,
    shelters,
    update,
    getState: () => ({ ...state }),
    /** What drives here, and what stands still, for the check that machines move as they do (see dev/motion.js). */
    machines: [{ name: 'forklift', root: truck.root, parts: truck.parts, wheels: truck.wheels, speed: 1.5, pull: 1.5 }],
    statics: [
      { name: 'sawmill', object: standing },
      { name: 'bench', object: carriage },
    ],
  };
}
