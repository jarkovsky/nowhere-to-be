// The yards of the village's houses: a picket fence along the road side of each plot, with a gate before the
// door, a hand pump or a stone well, and a bench by the wall of a house that has none of its own. All of it is
// made in Blender (models/picketfence.py, handpump.py, stonewell.py and parkbench.py) and set down here, plot by
// plot, as each yard is given where the houses are laid out (VILLAGE.houses in layout.js): no two neighbours have
// the same stain on the fence, the same thing over the well or the bench in the same place.
import * as THREE from 'three';
import { framer } from './frame.js';
import { building } from './homes.js';

/** A bay of the fence is this long; a short bay and the gate are half of it (see models/picketfence.py). */
const BAY = 2.4;
const UNIT = BAY / 2;
/** Where the ground under a bay lies further than this from the straight line between its ends, two short bays follow it instead. */
const BENDS = 0.07;
/** A gate hangs where the ground along the fence rises or falls no more steeply than this, within `GATE_REACH` of where it is wanted. */
const GATE_SLOPE = 0.2;
const GATE_REACH = 5;
/** What stops a car at the fence, the pump's slab, the well's ring and the bench. */
const FENCE_THICK = 0.12;
const ROUND = { handpump: 0.76, stonewell: 0.82 };
const BENCH = { halfX: 1.0, halfZ: 0.27, back: -0.03 };
/** Where the bench's four feet stand, across and out from its middle (see models/parkbench.py). */
const BENCH_FEET = [-0.84, 0.84].flatMap(x => [-0.2, 0.14].map(z => [x, z]));

/** A model's own front is its back as the game's frames have it. */
const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);
const placed = new THREE.Matrix4();
const lean = new THREE.Matrix4();
const turned = new THREE.Quaternion();
const spot = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const WHOLE = new THREE.Vector3(1, 1, 1);

/**
 * The fence along the road side of `plot` (its `z1`), from end to end of it in bays that follow the ground: each
 * leans along the slope under it, so that its rails run with the ground and its palings stay upright. The gate is
 * the half bay nearest `gate` along the plot where the ground is level enough for a leaf, and a post stands
 * wherever two pieces meet; there is none where `gate` is null. `stain` is the colour of its timber.
 */
export function fence(parts, obstacles, plot, { fence: stain, gate: wanted = 0 }) {
  const model = building('picketfence');
  if (!model) return;
  const { local, ground, rotation } = framer(plot);
  const units = Math.floor((plot.x1 - plot.x0) / UNIT + 1e-6);
  const start = (plot.x0 + plot.x1 - units * UNIT) / 2;
  const along = k => start + k * UNIT;
  const height = k => ground(along(k), plot.z1);
  const paint = { bay: stain, short: stain, gate: stain, post: stain };
  /** Sets the pieces called `names` down with their left end at the `k`th half bay, leaning to reach the ground `length` on. */
  const set = (names, k, length = 0) => {
    const { x, z } = local(along(k), plot.z1);
    const slope = length ? (height(k + length / UNIT) - height(k)) / length : 0;
    lean.set(1, 0, 0, 0, slope, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    placed
      .compose(spot.set(x, height(k), z), turned.setFromAxisAngle(UP, rotation), WHOLE)
      .multiply(lean)
      .multiply(HALF_TURN);
    for (const name of names) parts.add(model.shape(name), paint[name] ?? null, placed);
  };
  const slope = k => Math.abs(height(k + 1) - height(k)) / UNIT;
  const off = k => Math.abs(along(k) + UNIT / 2 - wanted);
  const nearest = [...Array(units).keys()].sort((a, b) => off(a) - off(b));
  const gate =
    wanted === null ? null : (nearest.find(k => slope(k) <= GATE_SLOPE && off(k) <= GATE_REACH) ?? nearest[0]);
  /** True where the ground under the bay from `k` is as good as straight. */
  const straight = k =>
    Math.abs(ground(along(k) + UNIT, plot.z1) - (height(k) + height(k + 2)) / 2) <= BENDS && k + 1 !== gate;
  for (let k = 0; k < units; ) {
    set(['post'], k);
    if (k === gate) {
      set(['gate', 'latch'], k, UNIT);
      k += 1;
    } else if (k + 1 < units && straight(k)) {
      set(['bay'], k, BAY);
      k += 2;
    } else {
      set(['short'], k, UNIT);
      k += 1;
    }
  }
  set(['post'], units);
  const [a, b] = [local(along(0), plot.z1), local(along(units), plot.z1)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: FENCE_THICK });
}

/** The pump or the well, `[which model, across the plot, out towards the road, turned by]`, on the ground there. */
function water(parts, obstacles, plot, [kind, x, z, turn = 0]) {
  const model = building(kind);
  if (!model) return;
  const { local, ground, rotation } = framer(plot);
  const at = local(x, z);
  model.add(parts, { ...at, y: ground(x, z), ry: rotation + turn });
  obstacles.push({ ...at, radius: ROUND[kind] });
}

/**
 * A bench by the house's wall, `[across the house, out of its front, turned by]` in the house's own frame. It
 * stands on the lowest of the ground under its feet, so that none of them is left in the air.
 */
function bench(parts, obstacles, house, [x, z, turn = 0]) {
  const model = building('parkbench');
  if (!model) return;
  const { local, ground, rotation } = framer(house);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const at = local(x, z);
  const y = Math.min(...BENCH_FEET.map(([fx, fz]) => ground(x + fx * cos + fz * sin, z - fx * sin + fz * cos)));
  model.add(parts, { ...at, y, ry: rotation + turn });
  const middle = local(x + sin * BENCH.back, z + cos * BENCH.back);
  obstacles.push({ ...middle, halfX: BENCH.halfX, halfZ: BENCH.halfZ, rotation: rotation + turn, radius: 0 });
}

/** The yard of one of the village's houses (see `yard` in VILLAGE.houses). Where a model can't be had, that thing is not there. */
export function villageYard(parts, obstacles, house) {
  const { plot, yard } = house;
  if (!yard) return;
  fence(parts, obstacles, plot, yard);
  if (yard.water) water(parts, obstacles, plot, yard.water);
  if (yard.bench) bench(parts, obstacles, house, yard.bench);
}
