// Machines that stand on the ground they are on and go where they face. A machine is its `root`
// and its `wheels`, each a part of its own with its radius, and it is put somewhere by where the
// point of it that never slides sideways is (the middle of an axle that doesn't steer, or of a
// machine that steers by its tracks or by braking one side): its height, pitch and roll come from
// the ground under its own wheels, each wheel is then let down onto the ground beneath it, and
// each turns by as far as it has rolled since the machine was last put anywhere, the inside wheels
// of a bend less than the outside ones. It gets from place to place along a course of straights
// and arcs, picking up speed and slowing to a stop at the end of each, so it can only reverse or
// turn about from rest. A machine made in Blender drops in by its wheels' nodes (see wheelsOf).
import { angleDelta, clamp } from './math.js';
import { createSteering, steer } from './steering.js';
import { chassisPose, layoutOf } from './suspension.js';

/** Round the lower part of a wheel, where it can touch the ground: the angles from straight down. */
const RIM = [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8];
/** How far a wheel moves up or down from where it was built to stay on the ground, in metres. */
const TRAVEL = 0.3;
/** Further than this in one go, a machine has been put somewhere else and its wheels haven't rolled there. */
const JUMP = 3;

/** Turns a wheel that has rolled `distance` metres forwards: its node faces -Z and turns about its X axis. */
export function turnWheel(node, distance, radius) {
  node.rotation.x -= distance / radius;
}

/**
 * A machine's wheel from its node, a child of the machine's root with its origin at the wheel's
 * middle: it steers about Y and turns about X. `radius` is in the machine's own metres.
 */
export function wheelOf(node, radius, steers = false) {
  node.rotation.order = 'YXZ';
  const { x, y, z } = node.position;
  return { node, x, z, radius, steers, rest: y };
}

/**
 * The wheels of a machine made elsewhere, from its wheels' own nodes. Each one's radius is taken
 * from its shape unless `radius` gives it; `steers(node)` says which ones steer.
 */
export function wheelsOf(nodes, { radius = null, steers = () => false } = {}) {
  return nodes.map(node => {
    let half = radius;
    if (half === null) {
      node.geometry.boundingBox ?? node.geometry.computeBoundingBox();
      half = ((node.geometry.boundingBox.max.y - node.geometry.boundingBox.min.y) / 2) * node.scale.y;
    }
    return wheelOf(node, half, steers(node));
  });
}

/**
 * Stands `machine` ({ root, wheels, pivot }) with its pivot at (x, z), facing `heading`, on the
 * ground `sample(x, z)`. `pivot` is how far behind the root (along Z) the point is that never
 * slides sideways. A machine on tracks has no wheels and gives its `layout` ({ track, front, rear },
 * the corners of its tracks) instead. Its measures are its own: one made bigger or smaller by its
 * root's scale stands as wide as it is drawn.
 */
export function stand(machine, x, z, heading, sample) {
  const { root, wheels = [] } = machine;
  const size = root.scale.x;
  const own = machine.layout ?? layoutOf(wheels);
  const layout = size === 1 ? own : { track: own.track * size, front: own.front * size, rear: own.rear * size };
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const back = (machine.pivot ?? 0) * size;
  const [ox, oz] = [x - sin * back, z - cos * back];
  const pose = chassisPose(ox, oz, heading, sample, layout);
  // chassisPose gives the height of a car sunk on its springs at the middle of its wheels: this is a
  // machine with none, and its root may be ahead of that middle or behind it.
  const middle = (layout.front + layout.rear) / 2;
  root.position.set(ox, pose.height + 0.06 + Math.tan(pose.pitch) * middle, oz);
  root.rotation.set(pose.pitch, heading, pose.roll, 'YXZ');
  if (!wheels.length) return pose;
  root.updateMatrixWorld(true);
  const e = root.matrixWorld.elements;
  const scale = Math.hypot(e[0], e[1], e[2]);
  // The way the axles point and straight up, in the world; the wheels roll square to both.
  const [ax, ay, az] = [e[0] / scale, e[1] / scale, e[2] / scale];
  const lean = Math.sqrt(1 - ay * ay) || 1;
  const [dx, dy, dz] = [(ax * ay) / lean, (ay * ay - 1) / lean, (az * ay) / lean];
  const [rx, rz] = [az / lean, -ax / lean];
  for (const wheel of wheels) {
    const radius = wheel.radius * scale;
    const cx = e[12] + e[0] * wheel.x + e[4] * wheel.rest + e[8] * wheel.z;
    const cy = e[13] + e[1] * wheel.x + e[5] * wheel.rest + e[9] * wheel.z;
    const cz = e[14] + e[2] * wheel.x + e[6] * wheel.rest + e[10] * wheel.z;
    let clear = Infinity;
    for (const angle of RIM) {
      const [down, along] = [radius * Math.cos(angle), radius * Math.sin(angle)];
      clear = Math.min(clear, cy + dy * down - sample(cx + dx * down + rx * along, cz + dz * down + rz * along));
    }
    wheel.node.position.y = wheel.rest - clamp(clear / e[5], -TRAVEL, TRAVEL);
  }
  return pose;
}

/**
 * Turns the wheels of `machine` for having gone `ahead` metres forwards at its pivot and turned
 * `turned` radians to the left: one further out in a bend rolls further, and one that steers rolls
 * the way it points.
 */
export function rollWheels(machine, ahead, turned) {
  const size = machine.root.scale.x;
  const back = machine.pivot ?? 0;
  for (const wheel of machine.wheels) {
    const forwards = ahead + turned * wheel.x * size;
    const sideways = turned * (wheel.z - back) * size;
    const angle = wheel.node.rotation.y;
    turnWheel(wheel.node, forwards * Math.cos(angle) - sideways * Math.sin(angle), wheel.radius * size);
  }
}

/**
 * Puts `machine` where `at` ({ x, z, heading }) has its pivot, standing on the ground `sample`, its
 * wheels turned by as far as it has come since it was last put anywhere and its steered wheels
 * turned to the bend it is taking. `dt` is how long that took.
 */
export function ride(machine, at, sample, dt) {
  const last = machine.last;
  // One that stands where it stood has nothing to do.
  if (last && last.x === at.x && last.z === at.z && last.heading === at.heading) return null;
  if (last && dt > 0) {
    const turned = angleDelta(last.heading, at.heading);
    const mean = last.heading + turned / 2;
    const ahead = -(at.x - last.x) * Math.sin(mean) - (at.z - last.z) * Math.cos(mean);
    if (Math.abs(ahead) < JUMP) {
      if (machine.wheels.some(wheel => wheel.steers)) {
        machine.steering ??= createSteering(
          ((machine.pivot ?? 0) - Math.min(...machine.wheels.filter(wheel => wheel.steers).map(wheel => wheel.z))) *
            machine.root.scale.x,
        );
        const angle = steer(machine.steering, at.heading, ahead / dt, dt);
        for (const wheel of machine.wheels) if (wheel.steers) wheel.node.rotation.y = angle;
      }
      rollWheels(machine, ahead, turned);
    }
  }
  machine.last = { x: at.x, z: at.z, heading: at.heading };
  return stand(machine, at.x, at.z, at.heading, sample);
}

/**
 * A course from `start` ({ x, z, heading }) made of `pieces` in turn: { ahead: metres } straight
 * on, or { turn: radians, radius } round an arc, to the left when `turn` is positive. `at(s, out)`
 * is the place and the heading `s` metres along it. A machine reversing along it faces the other way.
 */
export function createCourse(start, pieces) {
  const legs = [];
  let { x, z, heading } = start;
  let length = 0;
  for (const piece of pieces) {
    const long = piece.turn ? Math.abs(piece.turn) * piece.radius : piece.ahead;
    legs.push({ from: length, long, x, z, heading, ...piece });
    const end = along(legs.at(-1), long, {});
    ({ x, z, heading } = end);
    length += long;
  }
  return {
    length,
    at(s, out = {}) {
      const within = clamp(s, 0, length);
      const leg = legs.findLast(each => each.from <= within) ?? legs[0];
      return along(leg, within - leg.from, out);
    },
  };
}

/** Where `far` metres along one piece of a course is. */
function along(leg, far, out) {
  if (!leg.turn) {
    out.x = leg.x - Math.sin(leg.heading) * far;
    out.z = leg.z - Math.cos(leg.heading) * far;
    out.heading = leg.heading;
    return out;
  }
  // Round the arc's middle, which lies `radius` to the left of where it starts, or to the right.
  const side = Math.sign(leg.turn);
  const heading = leg.heading + (side * far) / leg.radius;
  const [cx, cz] = [
    leg.x - side * leg.radius * Math.cos(leg.heading),
    leg.z + side * leg.radius * Math.sin(leg.heading),
  ];
  out.x = cx + side * leg.radius * Math.cos(heading);
  out.z = cz - side * leg.radius * Math.sin(heading);
  out.heading = heading;
  return out;
}

/**
 * Moves `run` ({ s, speed }) on along a stretch `length` metres long for `dt` seconds: it picks up
 * speed at `pull` m/s² up to `cruise`, and slows at `brake` so as to stop at the end, or where it
 * is if it must `wait`. True once it stands at the end.
 */
export function moveAlong(run, length, { cruise, pull, brake }, dt, wait = false) {
  const left = Math.max(0, length - run.s);
  // The speed from which it can still stop at the end once this step is made, braking a little
  // less hard than it could: so it runs out of speed as it runs out of road, however long the step.
  const slowing = 0.8 * brake;
  const stopping = Math.sqrt(slowing * slowing * dt * dt + 2 * slowing * left) - slowing * dt;
  const want = wait ? 0 : Math.min(cruise, stopping);
  run.speed += clamp(want - run.speed, -(wait ? 2 : 1) * brake * dt, pull * dt);
  run.s += run.speed * dt;
  if (run.s >= length - 0.002) {
    run.s = length;
    run.speed = 0;
    return true;
  }
  return false;
}
