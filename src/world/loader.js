// The excavators that load a car at the sites with a heap of something loose (see core/cargo.js):
// each stands by its heap with its bucket resting on the ground before it, and while a load is put
// on from its site it reaches into the heap, swings round over the carrier, tips its bucket there
// and swings back for the next, a bucketful at a time, and then settles back to rest. The roadworks'
// own model, drawn in one call, its arm put where it must be by working back from where its bucket
// is to go.
import * as THREE from 'three';
import { MACHINE } from '../core/cargo.js';
import { angleDelta, clamp, damp, lerp, smoothstep } from '../core/math.js';
import { excavator } from './landmarks/roadworks.js';
import { createRig } from './landmarks/rig.js';

/** How big it is beside the model at the roadworks. */
export const SCALE = 0.85;
/** Where the boom is hinged, in the model's own frame (forwards is -Z), and how long the boom and the stick are. */
const HINGE = { y: 2.15, z: -1 };
const BOOM = 4.6;
const STICK = 3;
/** How high over the top of what it loads the stick's end is when it tips, in metres. */
const OVER = 1.5;
/**
 * The bucket's lean, measured against the level (its teeth forward and down at 0): resting flat on
 * the ground, opened to dig, curled shut to carry and turned out to tip.
 */
const BUCKET = { rest: -0.3, open: 0.1, carry: -1.7, tip: 0.75 };
/** How the moves of a bucketful take up its cycle: to the carrier, tipping, and back to the heap. */
const SWING_OVER = 0.42;
const TIPPED = 0.62;
/** The circles it stands in, for the car to bump into: its tracks and the swing of its body. */
const CIRCLES = [
  { along: -1.0, radius: 1.5 },
  { along: 0, radius: 1.9 },
  { along: 1.0, radius: 1.5 },
];

const point = new THREE.Vector3();

/** The angles of the boom and the stick (against the level, and against the boom) that put the stick's end `forward` and `up` from the hinge. */
function reachFor(forward, up) {
  const distance = clamp(Math.hypot(forward, up), BOOM - STICK + 0.3, BOOM + STICK - 0.05);
  const bend = -Math.acos(clamp((distance * distance - BOOM * BOOM - STICK * STICK) / (2 * BOOM * STICK), -1, 1));
  const boom = Math.atan2(up, forward) - Math.atan2(STICK * Math.sin(bend), BOOM + STICK * Math.cos(bend));
  return { boom, stick: bend };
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
  digger.root.position.set(x, ground, z);
  digger.root.rotation.y = heading;
  const meshes = [];
  digger.root.traverse(part => part.isMesh && meshes.push(part));
  const rig = createRig(
    meshes.map(mesh => mesh.geometry),
    { reach: { x, y: ground + 3, z, radius: 10 } },
  );
  scene.add(rig.mesh);

  /** The pose that puts the stick's end at the world point `at`, with the bucket leaning `lean`. */
  function aim(at, lean) {
    const yaw = Math.atan2(-(at.x - x), -(at.z - z));
    const away = Math.hypot(at.x - x, at.z - z) / SCALE;
    const { boom, stick } = reachFor(away + HINGE.z, (at.y - ground) / SCALE - HINGE.y);
    return { swing: angleDelta(heading, yaw), boom, stick, lean };
  }

  const heap = site.stock;
  const heapY = sample(heap.x, heap.z);
  // The bucket rests on the ground between it and the heap, and digs into the heap's near side.
  const towards = { x: heap.x - x, z: heap.z - z };
  const apart = Math.hypot(towards.x, towards.z);
  const near = (d, y) => ({ x: x + (towards.x / apart) * d, y, z: z + (towards.z / apart) * d });
  const rest = aim(near(Math.min(apart - 1, 5.2), ground + 0.55), BUCKET.rest);
  const dig = (lean, deep = 0) => aim(near(apart - 0.6, heapY + top * (0.55 - deep) + 0.5), lean);

  /** Where it is just now, the load it was last putting on and the pose it was in as it began. */
  const now = { ...rest };
  const carrier = new THREE.Vector3();
  let dropping = false;
  // Whether it stands settled at rest, with nothing left to move.
  let resting = true;
  let loading = null;
  let start = rest;

  function put(pose) {
    Object.assign(now, pose);
    digger.upper.rotation.y = pose.swing;
    digger.boom.rotation.x = pose.boom;
    digger.stick.rotation.x = pose.stick;
    // The bucket's lean is against the level: take off what the boom and the stick lean.
    digger.bucket.rotation.x = pose.lean - pose.boom - pose.stick;
    digger.root.updateMatrixWorld(true);
    meshes.forEach((mesh, i) => rig.set(i, mesh.matrixWorld));
    rig.flush();
  }
  const blend = (a, b, u) => ({
    swing: a.swing + angleDelta(a.swing, b.swing) * u,
    boom: lerp(a.boom, b.boom, u),
    stick: lerp(a.stick, b.stick, u),
    lean: lerp(a.lean, b.lean, u),
  });
  put(rest);

  return {
    site,
    mesh: rig.mesh,
    /** The circles it stands in, in the world, for the car to bump into. */
    circles: CIRCLES.map(({ along, radius }) => ({
      x: x + Math.sin(heading) * along,
      z: z + Math.cos(heading) * along,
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
      if (transfer !== loading) {
        loading = transfer;
        start = { ...now };
      }
      if (!transfer) {
        dropping = false;
        if (resting) return;
        // Back to rest from wherever it was, as a driver would.
        const rate = 2.2;
        put({
          swing: now.swing + angleDelta(now.swing, rest.swing) * (1 - Math.exp(-rate * dt)),
          boom: damp(now.boom, rest.boom, rate, dt),
          stick: damp(now.stick, rest.stick, rate, dt),
          lean: damp(now.lean, rest.lean, rate, dt),
        });
        resting = ['swing', 'boom', 'stick', 'lean'].every(part => Math.abs(now[part] - rest[part]) < 1e-4);
        return;
      }
      carrier.set(over.x, over.y + OVER - 0.6, over.z);
      dropping = true;
      resting = false;
      const above = aim({ x: over.x, y: over.y + OVER, z: over.z }, BUCKET.carry);
      const tipped = { ...above, lean: BUCKET.tip };
      const { time, cycle, scoops } = transfer;
      const { reach } = MACHINE;
      if (time < reach) {
        // From rest into the heap, opened, and curled shut through it.
        const u = smoothstep(time, 0, reach * 0.7);
        const into = blend(start, dig(BUCKET.open, 0.25), u);
        put(blend(into, dig(BUCKET.carry), smoothstep(time, reach * 0.65, reach)));
        return;
      }
      const since = time - reach;
      const round = Math.min(Math.floor(since / cycle), scoops - 1);
      const t = since - round * cycle;
      if (t < cycle * SWING_OVER) {
        // Up out of the heap and round over the carrier.
        put(blend(dig(BUCKET.carry), above, smoothstep(t, 0, cycle * SWING_OVER)));
      } else if (t < cycle * TIPPED) {
        put(blend(above, tipped, smoothstep(t, cycle * SWING_OVER, cycle * (MACHINE.tip + 0.04))));
      } else if (round < scoops - 1) {
        // Back round into the heap, opened, and curled shut through it for the next.
        const u = smoothstep(t, cycle * TIPPED, cycle * 0.9);
        const into = blend(tipped, dig(BUCKET.open, 0.25), u);
        put(blend(into, dig(BUCKET.carry), smoothstep(t, cycle * 0.86, cycle)));
      } else {
        // The last tipped: back to rest.
        put(blend(tipped, rest, smoothstep(t, cycle * TIPPED, cycle * 1.2)));
      }
    },
    getState: () => ({ ...now }),
  };
}
