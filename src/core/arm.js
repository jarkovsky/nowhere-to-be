// A digging arm told where its bucket is to go, not what angles to hold. An excavator hands over
// its own nodes, the upper body that swings on the tracks and the boom, the stick and the bucket
// hinged one from the next, each with its origin at its hinge, and the arm reads its lengths and
// hinge positions off them: the roadworks' model, the same one bigger or smaller, or one made in
// Blender to the same names. From then on the arm is aimed at points in the world, and goes from one
// to the next along a way that clears whatever is named as standing between them: up to a height
// clear of it all, round, and down, the three run together as far as there is room. Every move
// starts and ends at rest, no joint turns faster than it can, and where the arm is depends only on
// how long the move has run, so a frame a quarter of a second long leaves it where sixty short ones
// would.
//
// A pose says where the bucket's hinge is, as the driver sees it: `swing` round from straight ahead
// (left positive), `out` ahead of the swing's axis and `up` above the machine's feet, both in the
// machine's own metres, and `lean`, how the bucket is turned against the level. At a lean of 0 its
// teeth point ahead and its open side down; turned back (negative) the teeth point down to dig,
// and further back the open side comes up to carry.
import * as THREE from 'three';
import { clamp } from './math.js';

/**
 * How fast the roadworks' excavator works: its joints in radians a second, and the bucket's hinge
 * through the air in the machine's own metres a second.
 */
export const RATES = { swing: 0.5, boom: 0.4, stick: 0.55, bucket: 1.1, reach: 1.5, lift: 1.4, curl: 1.1 };
/** How far clear of anything the bucket passes over it, in the machine's own metres. */
const MARGIN = 0.35;
/** How much of the move before it the next may run alongside, tried from the most. */
const TOGETHER = [0.75, 0.5, 0.3, 0.15, 0];
/** Moves are looked at this often when their clearance and their joints' speeds are checked, in seconds. */
const LOOK = 0.1;

const local = new THREE.Vector3();
const inverse = new THREE.Matrix4();

const ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** A bone from a hinge to the point (y, z) in its frame: how long, and how far above the frame's own forward it points. */
const bone = (y, z) => ({ length: Math.hypot(y, z), angle: Math.atan2(y, -z) });

/** How high the top of a thing is at (x, z), or -Infinity where it isn't within `reach` of it. */
function topAt(thing, x, z, reach) {
  if (thing.halfX !== undefined) {
    const cos = Math.cos(thing.rotation ?? 0);
    const sin = Math.sin(thing.rotation ?? 0);
    const [dx, dz] = [x - thing.x, z - thing.z];
    if (Math.abs(dx * cos - dz * sin) > thing.halfX + reach || Math.abs(dx * sin + dz * cos) > thing.halfZ + reach) {
      return -Infinity;
    }
  } else if (Math.hypot(x - thing.x, z - thing.z) > thing.radius + reach) return -Infinity;
  if (typeof thing.top !== 'function') return thing.top;
  // A heap is as high as it is under the bucket, not as high as its top.
  const k = reach * 0.7;
  return Math.max(thing.top(x, z), thing.top(x + k, z), thing.top(x - k, z), thing.top(x, z + k), thing.top(x, z - k));
}

/**
 * An arm made of the nodes `upper`, `boom`, `stick` and `bucket` of the machine whose feet are at
 * `root`. `tip` is where the bucket's teeth are, [x, y, z] in the bucket's frame or a node there;
 * `near` is the closest the bucket's hinge comes to the swing's axis, so the bucket stays out of the
 * machine's own cab and tracks; `curl` is how far the bucket turns on the stick, either way.
 */
export function createArm({ root, upper, boom, stick, bucket, tip, near = null, curl = [-2.3, 0.6], rates = RATES }) {
  const teeth = tip.isObject3D ? tip.position : new THREE.Vector3(...tip);
  const hinge = { x: boom.position.x, y: upper.position.y + boom.position.y, z: boom.position.z };
  const first = bone(stick.position.y, stick.position.z);
  const second = bone(bucket.position.y, bucket.position.z);
  const third = bone(teeth.y, teeth.z);
  const longest = first.length + second.length;
  const closest = near ?? 0.42 * longest;
  /** The bucket turns within this far of its hinge: nothing may be nearer the hinge than that. */
  const sweep = third.length * 1.04 + 0.12;
  const joints = { swing: 0, boom: 0, stick: 0, bucket: 0 };

  /** The angles that put the bucket's hinge where `pose` says, elbow up. */
  function solve(pose, out = joints) {
    const forward = pose.out + hinge.z;
    const up = pose.up - hinge.y;
    const far = clamp(Math.hypot(forward, up), Math.abs(first.length - second.length) + 0.3, longest - 0.05);
    const towards = Math.atan2(up, forward);
    const open = Math.acos(
      clamp((first.length ** 2 + far ** 2 - second.length ** 2) / (2 * first.length * far), -1, 1),
    );
    const lifted = towards + open;
    const [ex, ey] = [first.length * Math.cos(lifted), first.length * Math.sin(lifted)];
    const hung = Math.atan2(far * Math.sin(towards) - ey, far * Math.cos(towards) - ex);
    out.swing = pose.swing;
    out.boom = lifted - first.angle;
    out.stick = hung - second.angle - out.boom;
    out.bucket = clamp(pose.lean - out.boom - out.stick, curl[0], curl[1]);
    return out;
  }

  /** Where the bucket's hinge is in the world in `pose`. */
  function hingeAt(pose, out) {
    const cos = Math.cos(pose.swing);
    const sin = Math.sin(pose.swing);
    out.set(
      upper.position.x + hinge.x * cos - pose.out * sin,
      pose.up,
      upper.position.z - hinge.x * sin - pose.out * cos,
    );
    return out.applyMatrix4(root.matrixWorld);
  }

  /** How high the bucket's hinge must be, in the machine's own metres, to pass over `things` where `pose` has it. */
  function clearOver(pose, things, enter) {
    hingeAt(pose, local);
    const { x, z } = local;
    const reach = sweep * root.matrixWorld.getMaxScaleOnAxis();
    let top = -Infinity;
    for (const thing of things) if (thing !== enter) top = Math.max(top, topAt(thing, x, z, reach));
    if (top === -Infinity) return -Infinity;
    return local.set(x, top, z).applyMatrix4(inverse).y + sweep + MARGIN;
  }

  const arm = {
    root,
    /** The furthest the bucket's hinge reaches from the boom's, and how far round its own hinge the bucket sweeps. */
    reach: longest,
    sweep,
    /**
     * The pose that puts the bucket's teeth at the world point `at` with the bucket leaning `lean`.
     * The swing is the one nearest `towards`, so a move goes round the way that is meant. With
     * `byHinge`, it is the bucket's hinge that is put at the point, as over a lorry it tips into.
     */
    aim(at, lean, towards = 0, byHinge = false) {
      root.updateWorldMatrix(true, false);
      local.set(at.x, at.y, at.z).applyMatrix4(inverse.copy(root.matrixWorld).invert());
      const [x, z] = [local.x - upper.position.x, local.z - upper.position.z];
      const ahead = Math.sqrt(Math.max(x * x + z * z - hinge.x ** 2, 0.01));
      const swing = Math.atan2(-x, -z) + Math.atan2(hinge.x, ahead);
      const turned = lean + third.angle;
      return {
        swing: towards + Math.atan2(Math.sin(swing - towards), Math.cos(swing - towards)),
        out: Math.max(closest, ahead - (byHinge ? 0 : third.length * Math.cos(turned))),
        up: local.y - (byHinge ? 0 : third.length * Math.sin(turned)),
        lean,
      };
    },
    /** Puts the machine's parts where `pose` has them, and gives back the angles of its joints. */
    put(pose) {
      solve(pose);
      upper.rotation.y = joints.swing;
      boom.rotation.x = joints.boom;
      stick.rotation.x = joints.stick;
      bucket.rotation.x = joints.bucket;
      return joints;
    },
    solve,
    /** Where the bucket's hinge is in the world in `pose`. */
    hingeAt,
    /**
     * A move from the pose `from` to the pose `to`: `duration` seconds long, with `at(time, out)`
     * the pose that far into it. `things` are what stands in the way, in the world: circles
     * ({ x, z, radius }) or boxes ({ x, z, halfX, halfZ, rotation }), each with its `top`, a height
     * or a function of (x, z); the arm lifts clear of them before it swings and comes down after,
     * except into `enter`, the one it is reaching into. `straight` goes directly, everything at
     * once, as a bucket is drawn through a heap or turned out. `slow` stretches it.
     */
    plan(from, to, { things = [], enter = null, straight = false, slow = 1 } = {}) {
      root.updateWorldMatrix(true, false);
      inverse.copy(root.matrixWorld).invert();
      const change = {
        swing: to.swing - from.swing,
        out: to.out - from.out,
        up: to.up - from.up,
        lean: to.lean - from.lean,
      };
      // How long a part of the move takes: as long as the slowest of what it changes, eased in and out.
      const taking = part =>
        1.5 *
        Math.max(
          Math.abs(part.swing ?? 0) / rates.swing,
          Math.abs(part.out ?? 0) / rates.reach,
          Math.abs(part.up ?? 0) / rates.lift,
          Math.abs(part.lean ?? 0) / rates.curl,
        );
      const pose = { swing: 0, out: 0, up: 0, lean: 0 };
      const poseAt = (parts, time, out = pose) => {
        Object.assign(out, from);
        for (const { start, length, ...part } of parts) {
          const done = length > 0 ? ease((time - start) / length) : time >= start ? 1 : 0;
          for (const key in part) out[key] += part[key] * done;
        }
        return out;
      };
      let parts = [{ ...change, start: 0, length: taking(change) }];
      if (!straight && Math.abs(change.swing) > 0.02) {
        // The height to swing at: over everything the bucket passes above on the way round.
        const looks = Math.ceil(Math.abs(change.swing) / 0.06);
        let over = Math.max(from.up, to.up);
        for (let i = 0; i <= looks; i++) {
          const u = i / looks;
          pose.swing = from.swing + change.swing * u;
          pose.out = from.out + change.out * u;
          over = Math.max(over, clearOver(pose, things, enter));
        }
        const lift = { up: over - from.up };
        const round = { swing: change.swing, out: change.out, lean: change.lean };
        const lower = { up: to.up - over };
        const lengths = [lift, round, lower].map(taking);
        const clear = list => {
          const end = Math.max(...list.map(part => part.start + part.length));
          for (let time = 0; time <= end; time += LOOK) {
            poseAt(list, time);
            if (pose.up < clearOver(pose, things, enter) - 0.02) return false;
          }
          return true;
        };
        for (const together of TOGETHER) {
          const turning = lengths[0] * (1 - together);
          const lowering = Math.max(turning, turning + lengths[1] - lengths[2] * together);
          parts = [
            { ...lift, start: 0, length: lengths[0] },
            { ...round, start: turning, length: lengths[1] },
            { ...lower, start: lowering, length: lengths[2] },
          ];
          if (clear(parts)) break;
        }
      }
      const length = Math.max(...parts.map(part => part.start + part.length));
      // No joint faster than it can turn: the whole move takes longer if one would be.
      let stretch = slow;
      if (length > 0) {
        const last = { ...solve(poseAt(parts, 0)) };
        let most = 0;
        for (let time = LOOK; time < length + LOOK; time += LOOK) {
          const now = solve(poseAt(parts, time));
          for (const key in now) most = Math.max(most, Math.abs(now[key] - last[key]) / LOOK / rates[key]);
          Object.assign(last, now);
        }
        stretch = Math.max(slow, most * 1.03);
      }
      return {
        from: { ...from },
        to: { ...to },
        duration: length * stretch,
        at: (time, out = {}) => poseAt(parts, time / stretch, out),
      };
    },
  };
  return arm;
}

/**
 * Works an arm through the moves it is given, one at a time, and holds it up out of the way while
 * it is told to: it slows to a stop where it is, lifts its bucket to `up` (and draws it in to `out`
 * if it is further out), waits, and when let go comes back down to where it stopped and carries
 * on. `begin(move)` starts a move from where the arm is; `step(dt, hold)` moves it on and is true
 * once the move is done.
 */
export function createWork(arm, start, { up, out = Infinity, brake = 0.6 } = {}) {
  const pose = { ...start };
  /** The move being worked, how far into it, and the one that lifts the arm out of the way or brings it back. */
  let move = null;
  let time = 0;
  let aside = null;
  let asideTime = 0;
  let lifted = false;
  /** How fast time runs for the arm, from 0 (stopped) to 1, eased. */
  let pace = 1;
  arm.put(pose);

  /** One short step: slows down or picks up, and goes on with whichever move is running. */
  function advance(dt, hold) {
    // What is running goes on unless the other is wanted: the way up while it works, or the way back while it is held.
    const wrong = aside ? hold !== lifted : hold;
    pace = clamp(pace + (wrong ? -dt : dt) / brake, 0, 1);
    const rate = ease(pace);
    if (aside) {
      asideTime = Math.min(aside.duration, asideTime + dt * rate);
      aside.at(asideTime, pose);
      if (asideTime >= aside.duration && !lifted) {
        // Back where it stopped: on with the work.
        aside = null;
        pace = 0;
      }
    } else if (move) {
      time = Math.min(move.duration, time + dt * rate);
      move.at(time, pose);
    }
    if (pace > 0 || !wrong) return;
    // Stopped: now up out of the way, or back to where the work stopped.
    const stopped = move ? move.at(time) : { ...start };
    const held = { ...stopped, up: Math.max(stopped.up, up), out: Math.min(stopped.out, out) };
    lifted = hold;
    aside = arm.plan({ ...pose }, hold ? held : stopped, { straight: true });
    asideTime = 0;
  }

  return {
    pose,
    /** Starts `move`, which begins where the arm is. */
    begin(next) {
      move = next;
      time = 0;
    },
    /** Whether it is up out of the way, or on its way there or back. */
    get held() {
      return aside !== null;
    },
    get busy() {
      return move !== null && (time < move.duration || aside !== null);
    },
    /** How far through its move it is, from 0 to 1. */
    get progress() {
      return move && move.duration > 0 ? time / move.duration : 1;
    },
    step(dt, hold = false) {
      // In short steps, so a long frame goes through the same stops and starts as short ones.
      for (let left = dt; left > 1e-9; left -= 0.1) advance(Math.min(left, 0.1), hold);
      arm.put(pose);
      return !this.busy;
    },
  };
}

/**
 * An excavator's round of work with `arm`, bucketful after bucketful: from `rest` it reaches into
 * the heap at one of `digs` ([{ into, full }], the poses with its teeth in and its bucket drawn
 * through and curled up), carries that round to `over`, turns it out to `tipped`, and goes back
 * for the next, or home to rest. `things` stand in its way (see plan), `heap` is the one of them it
 * digs; `slow` stretches every move, and `hold` ({ up, out }) is where it waits when held (see
 * createWork).
 */
export function createDigging(arm, { rest, digs, over, tipped, things = [], heap = null, slow = 1, hold = {} }) {
  const clear = { things, enter: heap, slow };
  const rounds = digs.map(({ into, full }) => ({
    reach: arm.plan(rest, into, clear),
    stroke: arm.plan(into, full, { straight: true, slow: slow * 1.3 }),
    carry: arm.plan(full, over, clear),
    back: arm.plan(tipped, into, clear),
  }));
  const tip = arm.plan(over, tipped, { straight: true, slow });
  const home = arm.plan(tipped, rest, clear);
  const work = createWork(arm, rest, hold);
  const digging = {
    work,
    /** What it is doing: resting, reaching, digging, carrying, tipping or homing; and at which of its places to dig. */
    task: 'resting',
    dig: 0,
    /** Whether there is a bucketful in the bucket, and how full the bucket looks, from 0 to 1, as it fills and empties. */
    loaded: false,
    get full() {
      if (digging.task === 'digging') return clamp((work.progress - 0.3) / 0.6, 0, 1);
      if (digging.task === 'tipping') return 1 - clamp((work.progress - 0.3) / 0.45, 0, 1);
      return digging.loaded ? 1 : 0;
    },
    /**
     * Moves it on by `dt` seconds, held up out of the way while `hold`. `more` says whether another
     * bucketful is wanted: asked at rest, and each time one has been tipped. True in the step in
     * which a bucketful leaves the bucket.
     */
    step(dt, hold = false, more = false) {
      const done = work.step(dt, hold);
      const { task } = digging;
      let tipped = false;
      if (task === 'digging' && work.progress > 0.6) digging.loaded = true;
      if (task === 'tipping' && work.progress > 0.5 && digging.loaded) {
        digging.loaded = false;
        tipped = true;
      }
      if (!done) return tipped;
      const next = (name, move) => {
        digging.task = name;
        work.begin(move);
      };
      if (task === 'resting') {
        if (more) next('reaching', rounds[digging.dig].reach);
      } else if (task === 'reaching') next('digging', rounds[digging.dig].stroke);
      else if (task === 'digging') next('carrying', rounds[digging.dig].carry);
      else if (task === 'carrying') next('tipping', tip);
      else if (task === 'tipping') {
        digging.dig = (digging.dig + 1) % rounds.length;
        if (more) next('reaching', rounds[digging.dig].back);
        else next('homing', home);
      } else digging.task = 'resting';
      return tipped;
    },
  };
  return digging;
}
