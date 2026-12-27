// The excavators that load a car at the sites with a heap of something loose (see core/cargo.js):
// each stands by its heap with its bucket resting on the ground before it, and while a load is put
// on from its site it reaches into the heap, lifts clear, swings round over the carrier, tips its
// bucket there and swings back for the next, a bucketful at a time, and then settles back to rest.
// The roadworks' own model, its bucket aimed at the heap and at the carrier (see
// core/arm.js): it works to the load's clock, faster than the roadworks' own as the car waits for it.
import * as THREE from 'three';
import { createArm } from '../core/arm.js';
import { MACHINE } from '../core/cargo.js';
import { clamp } from '../core/math.js';
import { stand } from '../core/standing.js';
import { excavator } from './landmarks/roadworks.js';

/** How big it is beside the model at the roadworks. */
export const SCALE = 0.85;
/**
 * How high over the sides of what it loads the bucket's hinge is when it tips, in metres: high
 * enough to clear a pickup's cab, close by its bed.
 */
const OVER = 2;
/** How the moves of a bucketful take up its cycle: over the carrier, turned out there, and back at the heap. */
const SWING_OVER = 0.4;
const TIPPED = 0.54;
const BACK = 0.87;
/** How much of the time it takes to reach into the heap is spent getting there. */
const THERE = 0.75;
/**
 * How fast its joints move beside each other (see core/arm.js): the swing is the slowest, so it takes
 * up nearly all of each move and goes round no faster than it must.
 */
const PACE = { swing: 1, boom: 2, stick: 2.5, bucket: 5, reach: 4, lift: 4, curl: 5 };
/** The longest it takes to settle back to rest once a load is on, in seconds. */
const SETTLE = 3.8;
/** The circles it stands in, for the car to bump into: its tracks, and as far as the back of its body swings out. */
const CIRCLES = [
  { along: -1.0, radius: 1.5 },
  { along: 0, radius: 2.3 },
  { along: 1.0, radius: 1.5 },
];

const point = new THREE.Vector3();

/** Lifts a machine that stands by the corners of its tracks onto the highest ground there is under them: sand and earth hump up between. */
function settle({ root, layout }, sample) {
  root.updateMatrixWorld(true);
  let deepest = 0;
  for (const side of [-0.6, -0.5, -0.4, 0.4, 0.5, 0.6]) {
    for (let along = 0; along <= 1; along += 0.125) {
      point.set(side * layout.track, 0, layout.front + (layout.rear - layout.front) * along);
      point.applyMatrix4(root.matrixWorld);
      deepest = Math.max(deepest, sample(point.x, point.z) - point.y);
    }
  }
  // They sink in a little, as they would.
  root.position.y += Math.max(0, deepest - 0.02);
}

/**
 * An excavator for `site` ({ machine: { x, z, heading }, stock }) in `scene`, standing on the
 * ground `sample` gives, by a heap whose top is `top` metres high.
 */
export function createLoader(scene, site, { sample, top }) {
  const { x, z, heading } = site.machine;
  const ground = sample(x, z);
  const digger = excavator();
  digger.root.scale.setScalar(SCALE);
  stand(digger, x, z, heading, sample);
  settle(digger, sample);
  scene.add(digger.root);
  /** Its bucket's leans against the level (see core/arm.js). */
  const { leans } = digger;
  const arm = createArm({ ...digger, rates: PACE });

  const heap = site.stock;
  const heapY = sample(heap.x, heap.z);
  // The bucket rests on the ground between it and the heap, and digs into the heap's near side.
  const towards = { x: heap.x - x, z: heap.z - z };
  const apart = Math.hypot(towards.x, towards.z);
  const near = (d, y) => ({ x: x + (towards.x / apart) * d, y, z: z + (towards.z / apart) * d });
  const set = near(Math.min(apart - 1.6, 4.6), 0);
  const rest = arm.aim({ ...set, y: sample(set.x, set.z) + 0.08 }, leans.rest);
  const into = arm.aim(near(apart - 0.3, heapY + top * 0.3), leans.dig);
  const full = arm.aim(near(apart - 1.2, heapY + top * 0.55 + 0.3), leans.carry);
  // What stands in the bucket's way: the heap, its own tracks, and whatever it loads.
  const pile = { x: heap.x, z: heap.z, radius: 2.4, top: heapY + top };
  const tracks = { x, z, halfX: 1.63 * SCALE, halfZ: 2.1 * SCALE, rotation: heading, top: ground + 1.05 * SCALE };
  const carried = { x: 0, z: 0, radius: 2.8, top: 0 };
  const things = [pile, tracks, carried];
  if (site.beside) things.push({ ...site.beside, top: sample(site.beside.x, site.beside.z) + site.beside.height });
  const clear = { things, enter: pile };

  /** Where it is just now and the angles of its joints, and the moves of the load it is putting on. */
  const now = { ...rest };
  const joints = { swing: 0, boom: 0, stick: 0, bucket: 0 };
  const carrier = new THREE.Vector3();
  const planned = new THREE.Vector3(Infinity, 0, 0);
  let dropping = false;
  // Whether it stands settled at rest, with nothing left to move.
  let resting = true;
  let loading = null;
  let moves = null;
  let home = null;
  let homing = 0;

  function put(pose) {
    Object.assign(now, pose);
    Object.assign(joints, arm.put(pose));
  }
  /** Puts it as far through `move` as `time` is from `from` to `to`. */
  const along = (move, time, from, to) => put(move.at(clamp((time - from) / (to - from), 0, 1) * move.duration, now));
  put(rest);

  return {
    site,
    mesh: digger.root,
    /** Its parts that move, for the check that it moves as machines do (see dev/motion.js). */
    parts: digger.parts,
    leans,
    /** The circles it stands in, in the world, for the car to bump into. */
    circles: CIRCLES.map(({ along: back, radius }) => ({
      x: x + Math.sin(heading) * back,
      z: z + Math.cos(heading) * back,
      radius,
    })),
    /** Where a bucketful leaves the bucket over the carrier it loads, in the world. */
    drop(out) {
      return out.copy(dropping ? carrier : point.set(x, ground + 3, z));
    },
    /**
     * Moves it on: `transfer` is the load it puts on just now (see core/cargo.js), or null, and `over`
     * the top of the middle of what it is put on, in the world.
     */
    update(dt, transfer, over) {
      if (!transfer) {
        dropping = false;
        loading = null;
        if (resting) return;
        // Back to rest from wherever it was, clear of everything on the way.
        home ??= arm.plan({ ...now }, rest, clear);
        homing += dt;
        along(home, homing, 0, Math.min(home.duration, SETTLE));
        resting = homing >= Math.min(home.duration, SETTLE);
        return;
      }
      carrier.set(over.x, over.y + OVER - 0.6, over.z);
      dropping = true;
      resting = false;
      home = null;
      homing = 0;
      if (transfer !== loading || planned.distanceTo(over) > 0.2) {
        // Over the middle of the carrier, as low as clears its sides; the way there and back is
        // planned once for the load, from wherever the bucket is as it begins.
        const begins = transfer !== loading;
        loading = transfer;
        planned.copy(over);
        Object.assign(carried, { x: over.x, z: over.z, top: over.y + 1 });
        const above = arm.aim({ x: over.x, y: over.y + OVER, z: over.z }, leans.carry, now.swing, true);
        const tipped = { ...above, lean: leans.tip };
        moves = {
          reach: begins ? arm.plan({ ...now }, into, clear) : moves.reach,
          stroke: arm.plan(into, full, { straight: true }),
          carry: arm.plan(full, above, clear),
          tip: arm.plan(above, tipped, { straight: true }),
          back: arm.plan(tipped, into, clear),
        };
      }
      const { time, cycle, scoops } = transfer;
      const { reach } = MACHINE;
      // From rest into the heap, its teeth down, and curled up through it.
      if (time < reach * THERE) return along(moves.reach, time, 0, reach * THERE);
      if (time < reach) return along(moves.stroke, time, reach * THERE, reach);
      const since = time - reach;
      const round = Math.min(Math.floor(since / cycle), scoops - 1);
      const t = (since - round * cycle) / cycle;
      // Up out of the heap and round over the carrier, turned out there, and back for the next. The last
      // time it stays there until the load is on, and settles back to rest from there (above).
      if (t < SWING_OVER) return along(moves.carry, t, 0, SWING_OVER);
      if (t < TIPPED || round === scoops - 1) return along(moves.tip, t, SWING_OVER, TIPPED);
      if (t < BACK) return along(moves.back, t, TIPPED, BACK);
      return along(moves.stroke, t, BACK, 1);
    },
    getState: () => ({ swing: now.swing, boom: joints.boom, stick: joints.stick, lean: now.lean }),
  };
}
