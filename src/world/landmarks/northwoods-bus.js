// The old bus in its clearing across the river: green and cream once, faded and rusting now, sunk on
// its flat tyres among the birches, with its windows gone dusky and a stove pipe through its roof. A
// chair and a cold hearth stand before it. If a car lingers by the hearth, or only goes by it slowly,
// the fire is lit: it burns up, smoke rises from the stove, and there is a light in the windows.
import * as THREE from 'three';
import { createRandom, damp } from '../../core/math.js';
import { PartsBuilder, createSmoke, localFrame } from '../build.js';
import { terrainHeight } from '../terrain.js';
import { BARK, CUT, logBetween } from './forestkit.js';
import { IRON, RUST, WOOD, addFire, setDown } from './northwoods-kit.js';

/** Where the bus stands, along the lane through the clearing, its door and the hearth towards it. */
export const BUS = { x: 656, z: -2674, ry: 0.07 };
const local = localFrame(BUS.x, BUS.z, BUS.ry);
export const HEARTH = local(1.1, 6.2);

/** How near the car must come to the hearth for it to be lit, for how long, and how long it burns after the car has gone, in seconds. */
const NEAR = 13;
const LINGER = 1.2;
const BURNS = 150;

const GREEN = '#83a07d';
const GREEN_DIM = '#73906c';
const CREAM = '#e3ddc9';
const CREAM_DIM = '#cdc7b2';
const DUSK = '#37424a';
const DARK = '#26282a';

function busParts() {
  const random = createRandom(7801);
  const p = new PartsBuilder({ bevel: 0.09 });
  // The body: the skirt, the band of windows behind its pillars, and the rounded roof.
  p.box(9.4, 1.06, 2.5, GREEN, { y: 0.96 })
    .box(9.5, 0.09, 2.56, CREAM, { y: 1.5 })
    .box(9.24, 0.8, 2.34, DUSK, { y: 1.93 })
    .box(9.42, 0.34, 2.5, CREAM, { y: 2.46 })
    .box(9.1, 0.26, 2.16, CREAM_DIM, { y: 2.72 })
    .box(8.6, 0.14, 1.5, CREAM_DIM, { y: 2.88 });
  for (let k = 0; k <= 8; k++) p.box(k % 8 ? 0.12 : 0.24, 0.82, 2.48, CREAM, { x: -4.56 + k * 1.14, y: 1.93 });
  // The nose, its two panes leaning back with a post between, a grille and round lamps, one of them gone.
  p.box(0.34, 1.0, 2.3, GREEN, { x: 4.8, y: 0.98 }).box(0.1, 0.86, 0.1, CREAM, { x: 4.76, y: 1.93, rz: 0.12 });
  for (const side of [-1, 1]) {
    p.box(0.06, 0.72, 0.98, '#4a5860', { x: 4.72, y: 1.93, z: side * 0.56, rz: 0.12 });
    p.add(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10), side > 0 ? '#c8c4b0' : DARK, {
      x: 4.99,
      y: 1.05,
      z: side * 0.82,
      rz: Math.PI / 2,
    });
    p.box(0.1, 0.1, 0.16, '#a8763f', { x: 4.95, y: 1.36, z: side * 1.0 });
    p.box(0.08, 0.16, 0.12, '#7c3a30', { x: -4.72, y: 1.12, z: side * 1.02 });
  }
  for (let k = 0; k < 5; k++) p.box(0.06, 0.05, 0.9, k % 2 ? CREAM_DIM : IRON, { x: 4.99, y: 0.78 + k * 0.12 });
  p.box(0.16, 0.18, 2.5, '#8f8c80', { x: 5.02, y: 0.52, rz: 0.03, rx: 0.02 })
    .box(0.14, 0.16, 2.4, RUST, { x: -4.8, y: 0.5 })
    .box(0.04, 0.6, 1.3, DUSK, { x: -4.72, y: 1.93 })
    .box(0.08, 0.26, 1.5, CREAM_DIM, { x: 4.72, y: 2.47 });
  // Its wheels, down on their rims.
  for (const x of [-2.85, 3.0]) {
    p.box(1.24, 0.62, 2.53, DARK, { x, y: 0.66 });
    for (const side of [-1, 1]) {
      p.add(new THREE.CylinderGeometry(0.47, 0.47, 0.3, 12), '#383734', {
        x,
        y: 0.36,
        z: side * 1.12,
        rx: Math.PI / 2,
        sz: 1,
      });
      p.add(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 8), RUST, { x, y: 0.38, z: side * 1.12, rx: Math.PI / 2 });
    }
  }
  // The doorway, with one leaf folded back and a plank for a step.
  p.box(0.92, 1.78, 0.06, DARK, { x: 3.98, y: 1.36, z: 1.25 })
    .box(0.44, 1.72, 0.06, GREEN_DIM, { x: 3.4, y: 1.36, z: 1.44, ry: 1.0 })
    .box(0.26, 0.6, 0.08, DUSK, { x: 3.4, y: 1.86, z: 1.45, ry: 1.0 })
    .box(1.1, 0.1, 0.5, WOOD.old, { x: 3.95, y: 0.28, z: 1.66 })
    .box(0.9, 0.22, 0.4, WOOD.older, { x: 3.95, y: 0.12, z: 1.62 });
  // A window boarded up, another with a cloth in it.
  p.box(1.16, 0.26, 0.06, WOOD.pale, { x: -2.85, y: 1.78, z: 1.27, rz: 0.05 })
    .box(1.16, 0.26, 0.06, WOOD.old, { x: -2.85, y: 2.08, z: 1.27, rz: -0.03 })
    .box(0.52, 0.7, 0.04, '#a5937c', { x: 0.3, y: 1.94, z: 1.18 })
    .box(1.16, 0.3, 0.06, WOOD.old, { x: -1.7, y: 1.95, z: -1.27, rz: 0.04 });
  // Rust, creeping up from the sills and down from the gutters; and moss and leaves on the roof.
  for (const [x, y, w, h, side] of [
    [-4.1, 0.6, 0.7, 0.24, 1],
    [-1.6, 0.56, 1.1, 0.16, 1],
    [0.7, 0.62, 0.8, 0.28, 1],
    [1.7, 1.3, 0.26, 0.3, 1],
    [-3.6, 1.22, 0.22, 0.42, 1],
    [2.2, 2.34, 0.5, 0.12, 1],
    [-0.5, 2.36, 0.9, 0.1, 1],
    [-3.9, 0.6, 1.0, 0.26, -1],
    [0.2, 0.58, 1.6, 0.2, -1],
    [4.1, 0.7, 0.5, 0.4, -1],
    [1.3, 1.26, 0.3, 0.36, -1],
    [-1.4, 2.35, 1.1, 0.12, -1],
  ])
    p.add(new THREE.BoxGeometry(w, h, 0.03), y > 2 ? '#a08468' : RUST, { x, y, z: side * 1.255, rz: (x % 1) * 0.12 });
  for (let k = 0; k < 16; k++) {
    const [x, z] = [(random() - 0.5) * 8.2, (random() - 0.5) * 1.7];
    p.add(
      new THREE.CylinderGeometry(0.16 + random() * 0.3, 0.3 + random() * 0.3, 0.06, 6),
      random() < 0.45 ? '#c29a3e' : '#7f8052',
      {
        x,
        y: (Math.abs(z) < 0.7 ? 2.95 : 2.85) + 0.02,
        z,
        ry: random() * 3,
        sx: 1.4,
      },
    );
  }
  // The stove pipe, a little crooked, under its hat.
  p.add(new THREE.CylinderGeometry(0.24, 0.28, 0.1, 8), RUST, { x: -1.7, y: 2.97, z: -0.35 })
    .add(new THREE.CylinderGeometry(0.085, 0.085, 1.0, 8), IRON, { x: -1.72, y: 3.42, z: -0.35, rz: 0.05 })
    .add(new THREE.CylinderGeometry(0.02, 0.24, 0.14, 8), RUST, { x: -1.75, y: 4.0, z: -0.35, rz: 0.12 });
  return p;
}

/** What stands about before the bus: the hearth, a chair, somewhere else to sit, and firewood along the wall. */
function yardParts(parts) {
  const random = createRandom(7807);
  const put = (lx, lz) => {
    const { x, z } = local(lx, lz);
    return { x, z, y: terrainHeight(x, z) };
  };
  const hearth = { ...HEARTH, y: terrainHeight(HEARTH.x, HEARTH.z) };
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2;
    parts.add(new THREE.IcosahedronGeometry(0.2 + random() * 0.06, 0), k % 3 ? '#8d8b83' : '#75746e', {
      x: hearth.x + Math.cos(a) * 0.72,
      y: hearth.y + 0.08,
      z: hearth.z + Math.sin(a) * 0.72,
      sy: 0.75,
      ry: a * 2,
    });
  }
  parts.add(new THREE.CylinderGeometry(0.6, 0.66, 0.05, 10), '#3d3a36', { ...hearth, y: hearth.y + 0.04 });
  for (const a of [0.2, 1.3, 2.4]) {
    const [dx, dz] = [Math.cos(a) * 0.45, Math.sin(a) * 0.45];
    logBetween(
      parts,
      { x: hearth.x - dx, y: hearth.y + 0.09, z: hearth.z - dz },
      { x: hearth.x + dx, y: hearth.y + 0.24, z: hearth.z + dz },
      0.06,
      '#3a332d',
      '#5a4a3a',
      6,
    );
  }
  // An iron rod on two forked sticks over it, with a sooty kettle.
  const [left, right] = [-0.95, 0.95].map(d => ({ x: hearth.x + d, z: hearth.z + d * 0.25 }));
  for (const end of [left, right])
    parts.beam({ ...end, y: hearth.y - 0.1 }, { ...end, y: hearth.y + 1.12 }, 0.06, WOOD.older);
  parts.beam({ ...left, y: hearth.y + 1.1 }, { ...right, y: hearth.y + 1.1 }, 0.035, IRON);
  parts
    .add(new THREE.CylinderGeometry(0.13, 0.17, 0.2, 9), '#33332f', {
      x: hearth.x + 0.16,
      y: hearth.y + 0.74,
      z: hearth.z + 0.04,
    })
    .beam(
      { x: hearth.x + 0.16, y: hearth.y + 0.84, z: hearth.z + 0.04 },
      { x: hearth.x + 0.16, y: hearth.y + 1.1, z: hearth.z + 0.04 },
      0.02,
      IRON,
    );

  // The chair, a little turned to the fire, looking out past it over the river.
  const chair = put(-1.0, 5.0);
  const turn = BUS.ry + 0.5;
  const on = localFrame(chair.x, chair.z, turn);
  const seat = (w, h, d, color, lx, y, lz, rx = 0) =>
    parts.box(w, h, d, color, { ...on(lx, lz), y: chair.y + y, ry: turn, rx });
  for (const lx of [-0.23, 0.23]) {
    seat(0.05, 0.46, 0.05, WOOD.old, lx, 0.22, 0.2);
    seat(0.05, 1.0, 0.05, WOOD.old, lx, 0.48, -0.22, -0.1);
    seat(0.05, 0.04, 0.5, WOOD.old, lx, 0.66, 0.02);
    seat(0.04, 0.24, 0.04, WOOD.old, lx, 0.56, 0.22);
  }
  seat(0.52, 0.04, 0.5, WOOD.pale, 0, 0.46, 0);
  for (const y of [0.68, 0.82, 0.94]) seat(0.48, 0.08, 0.03, WOOD.pale, 0, y, -0.25 - y * 0.05, -0.1);

  // A log to sit on across from it, and a stump with a tin mug.
  const [a, b] = [put(2.5, 7.2), put(3.0, 5.4)];
  logBetween(parts, { ...a, y: a.y + 0.2 }, { ...b, y: b.y + 0.2 }, 0.22, BARK[1], CUT[1], 8);
  const stump = put(-1.75, 5.5);
  parts
    .add(new THREE.CylinderGeometry(0.2, 0.25, 0.42, 8), BARK[2], { ...stump, y: stump.y + 0.2 })
    .add(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 8), CUT[0], { ...stump, y: stump.y + 0.42 })
    .add(new THREE.CylinderGeometry(0.05, 0.045, 0.1, 7), '#c9d0cf', { ...stump, y: stump.y + 0.48 });
  // Split wood in three rows under the windows, and an oil drum gone to rust.
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 9 - row; k++) {
      const at = put(-2.6 + k * 0.24 + row * 0.12, 1.62);
      const y = at.y + 0.12 + row * 0.2;
      const far = put(-2.6 + k * 0.24 + row * 0.12, 2.04 + ((k * 3 + row) % 4) * 0.03);
      logBetween(
        parts,
        { x: at.x, y, z: at.z },
        { x: far.x, y, z: far.z },
        0.1,
        BARK[(k + row) % 4],
        CUT[(k * 2 + row) % 3],
        6,
      );
    }
  }
  const drum = put(-5.6, 1.4);
  parts
    .add(new THREE.CylinderGeometry(0.29, 0.29, 0.86, 10), '#7a5a48', { ...drum, y: drum.y + 0.42 })
    .add(new THREE.CylinderGeometry(0.305, 0.305, 0.05, 10), RUST, { ...drum, y: drum.y + 0.6 })
    .add(new THREE.CylinderGeometry(0.305, 0.305, 0.05, 10), RUST, { ...drum, y: drum.y + 0.28 });
}

/** The bus and its yard; `obstacles` gets the bus, the hearth and the chair. */
export function* buildBus(group, obstacles) {
  const y = terrainHeight(BUS.x, BUS.z) - 0.1;
  setDown(group, busParts(), { ...BUS, y, ry: BUS.ry }).rotation.x = 0.018;
  yield 'bus';
  const yard = new PartsBuilder();
  yardParts(yard);
  group.add(yard.mesh());
  yield 'bus';

  // The windows with a light behind them, and the light through the door.
  const panes = new PartsBuilder();
  for (const k of [1, 3, 4, 5, 6])
    for (const side of [-1, 1])
      if (side > 0 || k !== 3)
        panes.add(new THREE.BoxGeometry(1.02, 0.72, 0.02), k === 4 ? '#e59a4e' : '#f0b25f', {
          x: -4.56 + (k + 0.5) * 1.14,
          y: 1.93,
          z: side * 1.195,
        });
  panes.add(new THREE.BoxGeometry(0.86, 1.6, 0.02), '#b87a42', { x: 3.98, y: 1.36, z: 1.285 });
  const lamplight = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const lit = setDown(group, panes, {
    ...BUS,
    y,
    ry: BUS.ry,
    material: lamplight,
    castShadow: false,
    receiveShadow: false,
  });
  lit.rotation.x = 0.018;

  const hy = terrainHeight(HEARTH.x, HEARTH.z);
  const burn = addFire(group, HEARTH.x, hy + 0.12, HEARTH.z);
  const pipe = local(-1.75, -0.35);
  const smoke = createSmoke(group, new THREE.Vector3(pipe.x, y + 4.2, pipe.z), {
    count: 5,
    rate: 0.08,
    rise: 7,
    size: 0.26,
  });
  smoke.update(0);
  smoke.puffs.visible = false;

  const at = localFrame(BUS.x, BUS.z, BUS.ry);
  obstacles.push(
    { x: BUS.x, z: BUS.z, halfX: 4.7, halfZ: 1.15, rotation: BUS.ry, radius: 0.15, tall: 2.9 },
    { ...HEARTH, radius: 0.95 },
    { ...at(-1.2, 5.2), radius: 0.75 },
    { ...at(2.75, 6.3), radius: 0.95 },
    { ...at(-5.6, 1.4), radius: 0.35 },
  );

  let [time, lingered, left, size, glow] = [0, 0, 0, 0, 0];
  return {
    update(dt, night, player) {
      time += dt;
      const from = player ? Math.hypot(player.x - HEARTH.x, player.z - HEARTH.z) : Infinity;
      lingered = from < NEAR ? lingered + dt : 0;
      if (lingered > LINGER) left = BURNS;
      else left = Math.max(0, left - dt);
      // It catches slowly, and blazes for whoever stops by it.
      const stopped = from < NEAR && Math.abs(player.speed ?? 0) < 1;
      size = damp(size, left > 0 ? (stopped ? 1.25 : 0.85) : 0, left > 0 ? 0.7 : 0.25, dt);
      burn(dt, size < 0.03 ? 0 : size, night);
      glow = damp(glow, left > 0 ? 1 : 0, 0.5, dt);
      lit.visible = glow > 0.02;
      lamplight.opacity = glow * (0.3 + 0.62 * night);
      smoke.puffs.visible = glow > 0.4;
      if (smoke.puffs.visible) smoke.update(time);
    },
    getState: () => ({ lit: left > 0, size }),
  };
}
