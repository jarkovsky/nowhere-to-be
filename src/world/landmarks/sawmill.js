// The sawmill in the foothills, facing the old line: an open-sided shed with a saw bench along its
// back, where a carriage runs a log past a spinning blade, which takes a slab off its near side,
// and back; stacks of planks under a lean-to beside it, a pile of logs and a heap of sawdust. A forklift takes a bundle of planks up
// to the stacks and back, and a sawyer by the bench waves to a car that stops near.
import * as THREE from 'three';
import { clamp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS } from '../layout.js';
import { PartsBuilder, gableRoof, vertexColorMaterial } from '../build.js';
import { roofOverBox } from '../roofs.js';
import { framer } from './frame.js';
import { arm, person, place } from './footfolk.js';

const TIMBER = '#8a6540';
const PLANK = ['#c9a46a', '#b98f55', '#d3b27a'];
const END = '#d8bd8a';
const DARK = '#3b3f3c';
const STEEL = '#8e918c';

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
  parts.add(gableRoof(10.8, 7.2, 3.4, 4.7, 0.4), '#6f5a47', mill.at(0, 0, -3, { ry: rotation }));
  // Beams across the posts, and the saw bench along the back: the bed the carriage runs along on
  // two rails, with a stop at each end.
  for (const z of [-6.2, 0.2]) parts.box(10.4, 0.25, 0.25, TIMBER, mill.at(0, 3.35, z));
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

  // The lean-to of plank stacks against the shed's east side, and a pallet of planks in front of it.
  planks(parts, mill, 7.3, -4, 3.3, 3.5, 1.9);
  planks(parts, mill, 10.9, -4, 3.3, 3.5, 1.9);
  parts.add(gableRoof(7.6, 4.6, 2.5, 3, 0.2), '#6f5a47', mill.at(9.1, 0, -4, { ry: rotation + Math.PI / 2 }));
  for (const x of [5.6, 9.1, 12.6]) parts.box(0.16, 2.5, 0.16, TIMBER, mill.at(x, 1.25, -2.15));
  obstacles.push(box(9.1, -4, 3.55, 1.85));
  yield 'stacks';

  // The pile of logs by the shed's west end, lying side by side with their ends to the shed, each
  // row in the dips of the one below; and the heap of sawdust behind the saw.
  for (const [z, y, r] of [
    [-5.3, 0.42, 0.42],
    [-4.45, 0.42, 0.42],
    [-3.6, 0.42, 0.42],
    [-2.75, 0.42, 0.42],
    [-4.85, 1.12, 0.4],
    [-4, 1.12, 0.4],
    [-3.15, 1.12, 0.4],
    [-4.4, 1.8, 0.38],
    [-3.55, 1.8, 0.38],
  ]) {
    parts.add(new THREE.CylinderGeometry(r, r, 3.8, 8), TIMBER, mill.at(-7.4, y, z, { rz: Math.PI / 2 }));
    parts.add(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 3.84, 8), END, mill.at(-7.4, y, z, { rz: Math.PI / 2 }));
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
  place(parts, person({ jacket, trousers: '#4d4a40', hat: '#c9a23c', arms: 'left' }).geometry(), {
    ...sawyer,
    y: base,
    ry: rotation,
  });
  const wave = arm(jacket).mesh();
  const waving = new THREE.Group();
  waving.add(wave);
  const shoulder = local(-2.7 + 0.37, -1.9);
  waving.position.set(shoulder.x, base + 1.42, shoulder.z);
  waving.rotation.y = rotation;
  group.add(waving);
  yield 'mesh';
  group.add(parts.mesh());
  yield 'blade';

  // The blade: a disc standing along the bed, just in front of it, on a shaft a little above the
  // bed, so it reaches from below the log to over its top. Its teeth show it turning.
  const disc = new PartsBuilder()
    .add(new THREE.CylinderGeometry(BLADE, BLADE, 0.05, 20), '#b8beb7', { rx: Math.PI / 2 })
    .add(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 10), DARK, { rx: Math.PI / 2 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    disc.box(0.16, 0.16, 0.05, STEEL, { x: Math.cos(a) * BLADE, y: Math.sin(a) * BLADE, rz: a + 0.5 });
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
      .box(DECK, 0.18, 1, DARK, { y: 0 })
      .add(new THREE.CylinderGeometry(0.4, 0.4, LOG, 8), '#8a6540', { y: 0.49, z: LOG_Z, rz: Math.PI / 2 })
      .add(new THREE.CylinderGeometry(0.34, 0.34, LOG + 0.04, 8), END, { y: 0.49, z: LOG_Z, rz: Math.PI / 2 })
      .box(0.15, 0.8, 0.15, STEEL, { x: -1.1, y: 0.45, z: LOG_Z - 0.48 })
      .box(0.15, 0.8, 0.15, STEEL, { x: 1.1, y: 0.45, z: LOG_Z - 0.48 })
      .mesh(),
  );
  group.add(carriage);
  carriage.rotation.y = rotation;
  yield 'forklift';

  // The forklift: a body, a mast with forks that lift a bundle of planks, and four wheels.
  const forklift = new THREE.Group();
  const lorry = new PartsBuilder({ bevel: 0.06 })
    .box(1.4, 0.8, 2.2, '#d9752e', { y: 0.9, z: 0.4 })
    .box(1.2, 0.5, 0.9, DARK, { y: 1.5, z: 0.9 })
    .box(0.08, 1.4, 0.08, DARK, { x: -0.55, y: 2.2, z: -0.1 })
    .box(0.08, 1.4, 0.08, DARK, { x: 0.55, y: 2.2, z: -0.1 })
    .box(1.3, 0.08, 1.2, DARK, { y: 2.9, z: 0.4 })
    .box(0.12, 2.6, 0.12, STEEL, { x: -0.5, y: 1.3, z: -0.85 })
    .box(0.12, 2.6, 0.12, STEEL, { x: 0.5, y: 1.3, z: -0.85 });
  for (const x of [-0.78, 0.78]) {
    for (const z of [-0.2, 1]) {
      lorry.add(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10), '#2c302e', { x, y: 0.38, z, rz: Math.PI / 2 });
    }
  }
  forklift.add(lorry.mesh());
  const forks = new THREE.Group();
  forks.add(
    new PartsBuilder({ bevel: 0.03 })
      .box(1.2, 0.5, 0.1, STEEL, { y: 0.3, z: -0.95 })
      .box(0.14, 0.08, 1.3, STEEL, { x: -0.35, y: 0.06, z: -1.5 })
      .box(0.14, 0.08, 1.3, STEEL, { x: 0.35, y: 0.06, z: -1.5 })
      .mesh(),
  );
  const bundle = new THREE.Mesh(
    new PartsBuilder({ bevel: 0.04 }).box(1.1, 0.5, 1.2, PLANK[0], { y: 0.35, z: -1.55 }).geometry(),
    vertexColorMaterial,
  );
  bundle.castShadow = true;
  forks.add(bundle);
  forklift.add(forks);
  forklift.rotation.y = rotation;
  group.add(forklift);

  const forkAt = z => ({ ...local(9.1, z), y: mill.ground(9.1, z) });
  const state = { time: 0, saw: 0, lorryStep: 0, lorryTime: 0, lorryZ: 5.5, lift: 0, loaded: true, wave: 0 };
  const LORRY = [
    ['wait', 3],
    ['forward', 5.5],
    ['raise', 2],
    ['place', 1.5],
    ['lower', 2],
    ['back', 5.5],
    ['load', 2],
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
      if (name === 'forward') state.lorryZ = 5.5 - 5.5 * smoothstep(k, 0, 1);
      if (name === 'back') state.lorryZ = 5.5 * smoothstep(k, 0, 1);
      if (name === 'raise') state.lift = 1.6 * smoothstep(k, 0, 1);
      if (name === 'lower') state.lift = 1.6 * (1 - smoothstep(k, 0, 1));
      if (name === 'place') state.loaded = k < 0.5;
      if (name === 'load') {
        state.loaded = true;
        state.lorryZ = 5.5;
      }
      if (state.lorryTime >= length) {
        state.lorryTime = 0;
        state.lorryStep = (state.lorryStep + 1) % LORRY.length;
        if (LORRY[state.lorryStep][0] === 'wait') state.loaded = true;
      }
    }
    const at = forkAt(state.lorryZ);
    forklift.position.set(at.x, at.y - 0.02, at.z);
    forks.position.y = state.lift;
    bundle.visible = state.loaded;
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
  const shelters = [under(0, -3, 5.8, 4.0, 3.3), under(9.1, -4, 2.5, 4.0, 2.4)];
  return { colliders, shelters, update, getState: () => ({ ...state }) };
}
