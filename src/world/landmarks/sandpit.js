// The sand pit's machine, across the lake from the beach: a small excavator on a low bank of sand that
// digs, swings and tips its load into a hopper, which feeds a short conveyor to a cone of sand. It works
// slowly, one load in a long while, and stops for the night. A low timber rail runs right round the
// working ground, so a car is kept off the machine, the hopper and the heap.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { RATES, createArm, createDigging } from '../../core/arm.js';
import { PartsBuilder } from '../build.js';
import { ROCKCAMP } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { building } from './homes.js';
import { excavator, showBucketful } from './roadworks.js';
import { addHeap } from './siteground.js';

const { pit } = ROCKCAMP;
const BEVEL = 0.03;
const SAND = '#dcc690';
const SAND_DARK = '#c9b27a';

/** The rail's rectangle in the pit's own frame (metres along its X and Z), round everything. */
const FENCE = { x0: -11.5, x1: 4.5, z0: -6.5, z1: 4.5 };
/** How long the excavator rests after it has dug and tipped a load, and how much slower than it could it works. */
const REST = 55;
const SLOW = 1.3;
/** The heap it digs from, in the pit's frame: where, how wide and how high. */
const HEAP = { x: 0.2, z: -2.9, radius: 1.8, height: 0.8 };

const [sin, cos] = [Math.sin(pit.rotation), Math.cos(pit.rotation)];
/** A point of the pit's frame, in the world. */
const local = (lx, lz) => ({ x: pit.x + lx * cos + lz * sin, z: pit.z - lx * sin + lz * cos });

/** Where a metre of something modelled along +Z is to lie to reach from `p` to `q`, `up` over each. */
function between(p, q, up) {
  const along = new THREE.Vector3(q.x - p.x, q.y - p.y, q.z - p.z);
  const side = new THREE.Vector3(along.z, 0, -along.x).normalize();
  const over = new THREE.Vector3().crossVectors(along, side).normalize();
  return new THREE.Matrix4().makeBasis(side, over, along).setPosition(p.x, p.y + up, p.z);
}

export const buildSandPit = (group, obstacles) => runToEnd(sandPitSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* sandPitSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: BEVEL });
  const base = terrainHeight(pit.x, pit.z);
  const heap = (lx, lz, color, shape) => {
    const { x, z } = local(lx, lz);
    addHeap(parts, { x, y: terrainHeight(x, z), z }, color, shape);
  };
  // The bank the excavator stands on, and the heap it digs from in front of it.
  heap(0, 0, SAND, { radius: 3.3, height: 0.55, slid: null });
  heap(HEAP.x, HEAP.z, SAND_DARK, {
    radius: HEAP.radius,
    height: HEAP.height,
    steep: HEAP.height / HEAP.radius,
    slid: null,
    seed: 2,
  });
  heap(1.4, -2.4, SAND, { radius: 0.9, seed: 5 });

  // The hopper the bucket tips its load into, and the belt that carries it from there to over the cone.
  const hopper = { x: -4.4, z: 0.6 };
  const h = local(hopper.x, hopper.z);
  const hy = terrainHeight(h.x, h.z);
  const model = building('sandfeeder');
  model.add(parts, { x: h.x, y: hy, z: h.z, ry: pit.rotation + Math.PI }, ['hopper', 'belt']);
  // Under the belt's end the sand lies as it falls, and some of it has slid down towards the bank.
  const fallen = [hopper.x - 4.8, hopper.z];
  const cone = local(...fallen);
  heap(...fallen, SAND, { radius: 2.3, height: 1.42, slid: 0.9, seed: 3 });

  // The rail round the working ground: posts and two rails, in a rectangle.
  const corners = [
    [FENCE.x0, FENCE.z0],
    [FENCE.x1, FENCE.z0],
    [FENCE.x1, FENCE.z1],
    [FENCE.x0, FENCE.z1],
  ];
  yield 'sandpit';
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % corners.length];
    const [a, b] = [local(ax, az), local(bx, bz)];
    const count = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.8);
    const point = k => {
      const p = { x: a.x + ((b.x - a.x) * k) / count, z: a.z + ((b.z - a.z) * k) / count };
      return { ...p, y: terrainHeight(p.x, p.z) };
    };
    // A post stands where each length of rail begins; the next side has the one at its end.
    for (let k = 0; k < count; k++) {
      const [p, q] = [point(k), point(k + 1)];
      model.add(parts, { ...p, ry: k * 2.1 }, ['post']);
      for (const up of [0.52, 0.84]) model.addIn(parts, between(p, q, up), ['rail']);
    }
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.2 });
  });
  yield 'sandpit';
  const statics = parts.mesh();
  group.add(statics);

  // What is solid inside it: the excavator and the bank it stands on, the hopper, the conveyor and the cone.
  const e = local(0, 0.1);
  obstacles.push({ x: e.x, z: e.z, radius: 2.9 });
  obstacles.push({ x: h.x, z: h.z, radius: 1.2 });
  const [c0, c1] = [local(hopper.x - 1.2, hopper.z), local(hopper.x - 3.8, hopper.z)];
  obstacles.push({ ax: c0.x, az: c0.z, bx: c1.x, bz: c1.z, radius: 0.5 });
  obstacles.push({ x: cone.x, z: cone.z, radius: 1.9 });

  const bank = local(0, 0);

  // --- The excavator itself, the roadworks' own model, small, on the bank. --------------------------
  const digger = excavator({ fill: SAND_DARK });
  digger.root.scale.setScalar(pit.scale);
  digger.root.position.set(bank.x, base + 0.56, bank.z);
  digger.root.rotation.y = pit.rotation;
  digger.root.updateMatrixWorld(true);
  group.add(digger.root);
  yield 'sandpit';

  // Where its bucket goes: down on the heap before it, into the heap and up through it, and round to
  // its left over the hopper. The heap, the hopper and its own tracks are what the bucket goes over.
  const arm = createArm(digger);
  const { leans } = digger;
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
  const rest = arm.aim(onHeap(HEAP.x, HEAP.z - 0.5, 0.04), leans.rest);
  const over = arm.aim({ x: h.x, y: hy + 2.25 + (arm.sweep + 0.4) * pit.scale, z: h.z }, leans.carry, 1.6, true);
  const digging = createDigging(arm, {
    rest,
    digs: [-0.35, 0.3].map(aside => ({
      // No deeper: the foot of the bank runs on under the heap there.
      into: arm.aim(onHeap(HEAP.x + aside, HEAP.z - 0.9, -0.26), leans.dig),
      full: arm.aim(onHeap(HEAP.x + aside, HEAP.z + 0.1, 0.2), leans.carry),
    })),
    over,
    tipped: { ...over, lean: leans.tip },
    things,
    heap: things[0],
    slow: SLOW,
  });
  digger.load.visible = false;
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
        parts: digger.parts,
        joints: hinges.map(([name, node, axis]) => ({ name, node, axis, limit: RATES[name] })),
        digs: [{ x: dug.x, z: dug.z, radius: HEAP.radius + 0.9 }],
      },
    ],
  };
}
