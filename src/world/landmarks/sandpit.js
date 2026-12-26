// The sand pit's machine, across the lake from the beach: a small excavator on a low bank of sand that
// digs, swings and tips its load into a hopper, which feeds a short conveyor to a cone of sand. It works
// slowly, one load in a long while, and stops for the night. A low timber rail runs right round the
// working ground, so a car is kept off the machine, the hopper and the heap.
import * as THREE from 'three';
import { RATES, createArm, createDigging } from '../../core/arm.js';
import { PartsBuilder } from '../build.js';
import { ROCKCAMP } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { createRig } from './rig.js';
import { excavator, showBucketful } from './roadworks.js';

const { pit } = ROCKCAMP;
const BEVEL = 0.03;
const SAND = '#dcc690';
const SAND_DARK = '#c9b27a';
const STEEL = '#8a8f8a';
const DARK = '#3b3f3c';
const YELLOW = '#d9a62e';
const TIMBER = '#8a6540';
const OLD_WOOD = '#6f4a33';

/** The rail's rectangle in the pit's own frame (metres along its X and Z), round everything. */
const FENCE = { x0: -11.5, x1: 4.5, z0: -6.5, z1: 4.5 };
/** How long the excavator rests after it has dug and tipped a load, and how much slower than it could it works. */
const REST = 55;
const SLOW = 1.3;
/** The heap it digs from, in the pit's frame: where, how wide and how high. */
const HEAP = { x: 0.2, z: -2.9, radius: 1.8, height: 0.8 };
/** Its bucket against the level (see core/arm.js): set down, its teeth in, curled up to carry, and turned out. */
const BUCKET = { rest: -0.7, dig: -1, carry: -2.5, tip: -0.3 };

const NONE = new THREE.Vector3(0, 0, 0);

const [sin, cos] = [Math.sin(pit.rotation), Math.cos(pit.rotation)];
/** A point of the pit's frame, in the world. */
const local = (lx, lz) => ({ x: pit.x + lx * cos + lz * sin, z: pit.z - lx * sin + lz * cos });

export function buildSandPit(group, obstacles) {
  const parts = new PartsBuilder({ bevel: BEVEL });
  const put = (w, h, d, color, lx, ly, lz, turn = {}) => {
    const p = local(lx, lz);
    parts.box(w, h, d, color, { x: p.x, y: ly, z: p.z, ry: pit.rotation, ...turn });
  };
  const base = terrainHeight(pit.x, pit.z);
  const heap = (r, h, lx, lz, color = SAND) => {
    const p = local(lx, lz);
    const y = terrainHeight(p.x, p.z);
    parts.add(new THREE.ConeGeometry(r, h, 9), color, { x: p.x, y: y + h / 2 - 0.05, z: p.z, ry: lx });
  };
  // The bank the excavator stands on, and the heap it digs from in front of it.
  const bank = local(0, 0);
  parts.add(new THREE.CylinderGeometry(2.4, 3.0, 0.6, 10), SAND, { x: bank.x, y: base + 0.25, z: bank.z });
  heap(HEAP.radius, HEAP.height, HEAP.x, HEAP.z, SAND_DARK);
  heap(1.2, 0.5, 1.4, -2.4);

  // The hopper: a square funnel on four legs, with a stripe, where the bucket tips its load.
  const hopper = { x: -4.4, z: 0.6 };
  const h = local(hopper.x, hopper.z);
  const hy = terrainHeight(h.x, h.z);
  for (const sx of [-0.55, 0.55]) {
    for (const sz of [-0.55, 0.55]) put(0.12, 1.3, 0.12, DARK, hopper.x + sx, hy + 0.65, hopper.z + sz);
  }
  parts.add(new THREE.CylinderGeometry(0.95, 0.4, 0.95, 4), STEEL, {
    x: h.x,
    y: hy + 1.75,
    z: h.z,
    ry: pit.rotation + Math.PI / 4,
  });
  put(1.35, 0.1, 1.35, YELLOW, hopper.x, hy + 2.18, hopper.z);
  // The conveyor: a belt on a frame, rising from under the hopper to over the cone, on two trestles.
  const from = { ...local(hopper.x - 0.6, hopper.z), y: hy + 1.0 };
  const to = { ...local(hopper.x - 4.2, hopper.z), y: hy + 2.6 };
  parts.beam(from, to, 0.5, DARK, 0.12);
  for (const side of [-0.3, 0.3]) {
    const [a, b] = [local(hopper.x - 0.6, hopper.z + side), local(hopper.x - 4.2, hopper.z + side)];
    parts.beam({ x: a.x, y: from.y + 0.12, z: a.z }, { x: b.x, y: to.y + 0.12, z: b.z }, 0.05, YELLOW, 0.14);
  }
  for (const t of [0.35, 0.85]) {
    const p = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
    const top = from.y + (to.y - from.y) * t;
    const ground = terrainHeight(p.x, p.z);
    for (const side of [-0.3, 0.3]) {
      parts.box(0.1, top - ground, 0.1, STEEL, { x: p.x + side * sin, y: (top + ground) / 2, z: p.z + side * cos });
    }
  }
  const cone = local(hopper.x - 4.8, hopper.z);
  const cy = terrainHeight(cone.x, cone.z);
  parts.add(new THREE.ConeGeometry(1.9, 1.9, 10), SAND, { x: cone.x, y: cy + 0.9, z: cone.z });
  parts.add(new THREE.ConeGeometry(1.1, 1.1, 8), SAND_DARK, { x: cone.x + 0.5, y: cy + 0.5, z: cone.z + 0.4 });

  // The rail round the working ground: posts and two rails, in a rectangle.
  const corners = [
    [FENCE.x0, FENCE.z0],
    [FENCE.x1, FENCE.z0],
    [FENCE.x1, FENCE.z1],
    [FENCE.x0, FENCE.z1],
  ];
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % corners.length];
    const [a, b] = [local(ax, az), local(bx, bz)];
    const count = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.8);
    const point = k => {
      const p = { x: a.x + ((b.x - a.x) * k) / count, z: a.z + ((b.z - a.z) * k) / count };
      return { ...p, y: terrainHeight(p.x, p.z) };
    };
    for (let k = 0; k <= count; k++) {
      const p = point(k);
      parts.box(0.14, 1.0, 0.14, OLD_WOOD, { x: p.x, y: p.y + 0.45, z: p.z });
      if (k === count) continue;
      const q = point(k + 1);
      for (const up of [0.55, 0.9]) {
        parts.beam({ x: p.x, y: p.y + up, z: p.z }, { x: q.x, y: q.y + up, z: q.z }, 0.07, TIMBER, 0.12);
      }
    }
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.2 });
  });
  const statics = parts.mesh();
  group.add(statics);

  // What is solid inside it: the excavator, the hopper, the conveyor and the cone.
  const e = local(0, 0.1);
  obstacles.push({ x: e.x, z: e.z, radius: 1.6 });
  obstacles.push({ x: h.x, z: h.z, radius: 1.2 });
  const [c0, c1] = [local(hopper.x - 1.2, hopper.z), local(hopper.x - 3.8, hopper.z)];
  obstacles.push({ ax: c0.x, az: c0.z, bx: c1.x, bz: c1.z, radius: 0.5 });
  obstacles.push({ x: cone.x, z: cone.z, radius: 1.9 });

  // --- The excavator itself, the roadworks' own model, small, on the bank. --------------------------
  const digger = excavator({ fill: SAND_DARK });
  digger.root.scale.setScalar(pit.scale);
  digger.root.position.set(bank.x, base + 0.56, bank.z);
  digger.root.rotation.y = pit.rotation;
  digger.root.updateMatrixWorld(true);
  // Its parts are drawn together in one call: each is put where its hinges have it every time it moves.
  const meshes = [];
  digger.root.traverse(o => o.isMesh && meshes.push(o));
  const bounds = { x: bank.x, y: base + 2, z: bank.z, radius: 16 };
  const rig = createRig(
    meshes.map(mesh => mesh.geometry),
    { reach: bounds },
  );
  group.add(rig.mesh);
  // What isn't to be seen, the bucketful before it is dug, is drawn as nothing, where it would be.
  const nothing = new THREE.Matrix4();
  const pose = () => {
    digger.root.updateMatrixWorld(true);
    meshes.forEach((mesh, i) =>
      rig.set(i, mesh.visible ? mesh.matrixWorld : nothing.copy(mesh.matrixWorld).scale(NONE)),
    );
    rig.flush();
  };

  // Where its bucket goes: down on the heap before it, into the heap and up through it, and round to
  // its left over the hopper. The heap, the hopper and its own tracks are what the bucket goes over.
  const arm = createArm(digger);
  const dug = local(HEAP.x, HEAP.z);
  const heapTop = (x, z) =>
    terrainHeight(x, z) + HEAP.height * Math.max(0, 1 - Math.hypot(x - dug.x, z - dug.z) / HEAP.radius);
  /** A point of the pit's frame, `y` over the heap there. */
  const onHeap = (lx, lz, y) => {
    const p = local(lx, lz);
    return { x: p.x, y: heapTop(p.x, p.z) + y, z: p.z };
  };
  const things = [
    { x: dug.x, z: dug.z, radius: HEAP.radius, top: heapTop },
    { x: h.x, z: h.z, halfX: 0.7, halfZ: 0.7, rotation: pit.rotation, top: hy + 2.25 },
    { x: bank.x, z: bank.z, halfX: 1.63 * pit.scale, halfZ: 2.1 * pit.scale, rotation: pit.rotation, top: base + 1.2 },
  ];
  const rest = arm.aim(onHeap(HEAP.x, HEAP.z - 0.5, 0.04), BUCKET.rest);
  const over = arm.aim({ x: h.x, y: hy + 2.25 + (arm.sweep + 0.4) * pit.scale, z: h.z }, BUCKET.carry, 1.6, true);
  const digging = createDigging(arm, {
    rest,
    digs: [-0.35, 0.3].map(aside => ({
      into: arm.aim(onHeap(HEAP.x + aside, HEAP.z - 0.9, -0.3), BUCKET.dig),
      full: arm.aim(onHeap(HEAP.x + aside, HEAP.z + 0.1, 0.2), BUCKET.carry),
    })),
    over,
    tipped: { ...over, lean: BUCKET.tip },
    things,
    heap: things[0],
    slow: SLOW,
  });
  digger.load.visible = false;
  pose();
  rig.settle();
  let working = false;
  let time = REST - 6;
  const hinges = [
    ['swing', digger.upper, 'y'],
    ['boom', digger.boom, 'x'],
    ['stick', digger.stick, 'x'],
    ['bucket', digger.bucket, 'x'],
  ];
  return {
    /** Moves the excavator on. It starts a load only by day, finishes the one it has begun, and rests between. */
    update(dt, night = 0) {
      if (!working) {
        time += dt;
        if (night >= 0.35 || time <= REST) return;
        working = true;
      }
      // One bucketful, and home.
      digging.step(dt, false, digging.task === 'resting');
      showBucketful(digger.load, digging.full);
      pose();
      if (digging.task !== 'resting') return;
      working = false;
      time = 0;
    },
    getState: () => ({ working, task: digging.task }),
    /** What moves here and what it may do, for the check that it moves as machines do (see dev/motion.js). */
    statics: [{ name: 'pit', object: statics }],
    machines: [
      {
        name: 'excavator',
        root: digger.root,
        parts: meshes.map(mesh => ({
          name: mesh.name || mesh.parent.name || 'tracks',
          node: mesh,
          geometry: mesh.geometry,
        })),
        joints: hinges.map(([name, node, axis]) => ({ name, node, axis, limit: RATES[name] })),
        digs: [{ x: dug.x, z: dug.z, radius: HEAP.radius + 0.9 }],
      },
    ],
  };
}
