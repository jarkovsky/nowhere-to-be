// Whether the machines at work move as machines do. A scene is built on its own and stepped through
// one whole round of its work, and at every step each machine is looked at as it stands: no part of
// it may pass through anything that stands still, through another machine or through another part
// of itself, nor sink into the ground it isn't digging; every wheel stands on the ground; the
// machine goes the way it faces, its wheels turned by as far as they rolled; and neither it nor
// any of its joints moves further in a step than it could. tests/motion.test.js runs every scene in
// MOTION, at the foot of this file, and proves the check on a machine with each fault built into it.
//
// A scene says what it has in it:
//   root      everything it draws
//   ground    (x, z) => the height its wheels stand on
//   statics   [{ name, object }], what stands still
//   machines  [{ name, root, ... }], each with any of
//     wheels    [{ node, radius }]: a wheel's `node` has its origin at the wheel's middle, its X
//               axis along the axle, and turns about it as the wheel rolls. One built into the body
//               is given as `at`, [x, y, z] from the machine's root, and can't be seen to turn.
//     joints    [{ name, node, axis, limit }]: a hinge, turning about `axis` no faster than `limit`
//               radians a second
//     parts     [{ name, node, geometry }]: for a machine drawn in one piece, the parts that move
//               on their own, each a mesh of the machine as it was built or the node that carries
//               one, or a function that gives them; otherwise each group under the root that holds
//               a mesh is one
//     speed, turn, pull   the most it moves (m/s), turns (rad/s) and gains or loses speed (m/s²)
//     pivot     how far behind its root (along Z) the point is that never slides sideways: the
//               middle of an axle that doesn't steer
//     digs      [{ x, z, radius, heap }]: ground its parts may reach into, and any heap standing in the
//               middle of it: one whose own middle is within `heap` metres of there, or half the radius
//     apart     the names of the machines it never comes near enough to touch
import * as THREE from 'three';
import { buildRoadCrew } from '../world/landmarks/crew.js';
import { buildFields } from '../world/landmarks/fields.js';
import { buildHaymaking } from '../world/landmarks/hay.js';
import { buildSnowPlough } from '../world/landmarks/plough.js';
import { buildPort } from '../world/landmarks/port.js';
import { buildQuarry } from '../world/landmarks/quarry.js';
import { buildRoadworks } from '../world/landmarks/roadworks.js';
import { buildSandPit } from '../world/landmarks/sandpit.js';
import { buildSawmill } from '../world/landmarks/sawmill.js';
import { FIELDS } from '../world/layout.js';
import { moveVertices } from '../world/posed.js';
import { drivingHeight } from '../world/terrain.js';
import { partsOf, triangleAt, trianglesIn, trianglesMeet } from './inspect.js';

/** How long each step is, in seconds, unless the test says otherwise. */
export const STEP = 1 / 20;
/** How far a wheel may stand clear of the ground, and how far into it, in metres. */
const CLEAR = 0.025;
const SUNK = 0.01;
/** How far into the ground a part may reach before it counts as buried. */
const BURIED = 0.04;
/** Round the lower part of a wheel, where it can touch the ground: the angles from straight down. */
const RIM = [-1.2, -0.9, -0.6, -0.4, -0.2, -0.1, 0, 0.1, 0.2, 0.4, 0.6, 0.9, 1.2];
/** What a machine can do unless it says otherwise. */
const USUAL = { speed: 8, turn: 1.2, pull: 3 };

const point = new THREE.Vector3();
const axle = new THREE.Vector3();
const ahead = new THREE.Vector3();
const down = new THREE.Vector3();
const upNow = new THREE.Vector3();
const region = new THREE.Box3();
const triA = new THREE.Triangle();
const triB = new THREE.Triangle();

/** The shape of `mesh`, or of a part that is only a `geometry`: as its joints have it now, where it has any (see landmarks/rig.js). */
const shapeOf = (mesh, geometry) => mesh?.userData.asItStands?.() ?? geometry;

/** The corners of a geometry's triangles, nine numbers each. */
function trianglesOf(geometry) {
  const { position } = geometry.attributes;
  const { index } = geometry;
  const count = Math.min(index ? index.count : position.count, geometry.drawRange.count);
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const v = index ? index.getX(i) : i;
    out[i * 3] = position.getX(v);
    out[i * 3 + 1] = position.getY(v);
    out[i * 3 + 2] = position.getZ(v);
  }
  return out;
}

/** What carries `node` in a machine: itself, or whatever holds the groups it lies in that only keep things together. */
function carrierOf(node, root) {
  let at = node;
  while (
    at !== root &&
    at.parent &&
    !at.name &&
    !at.isMesh &&
    !at.position.lengthSq() &&
    Math.abs(at.quaternion.w) === 1
  )
    at = at.parent;
  return at;
}

/** The parts of a machine that move on their own, each with its triangles where it was built. */
function bodiesOf(machine) {
  const bodies = [];
  const add = (name, node, matrixOf, geometry, mesh) => {
    const fixed = !mesh?.userData.asItStands && geometry.attributes.position.usage !== THREE.DynamicDrawUsage;
    bodies.push({
      machine,
      name,
      node: carrierOf(node, machine.root),
      matrixOf,
      geometry,
      mesh,
      fixed,
      local: trianglesOf(shapeOf(mesh, geometry)),
      positions: null,
      box: new THREE.Box3(),
      last: new Float64Array(16).fill(NaN),
      shown: true,
      triangleBoxes: null,
    });
  };
  if (machine.parts) {
    const parts = typeof machine.parts === 'function' ? machine.parts() : machine.parts;
    // A part given by its mesh hangs from the hinge above it, as one found under the root does.
    for (const { name, node, geometry } of parts) {
      const hung = node.isMesh && node !== machine.root;
      add(name, hung ? node.parent : node, node, geometry, hung ? node : null);
    }
    return bodies;
  }
  machine.root.traverse(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.geometry.attributes.position) return;
    const node = mesh === machine.root ? mesh : mesh.parent;
    add(mesh.name || node.name || (node === machine.root ? 'body' : 'part'), node, mesh, mesh.geometry, mesh);
  });
  return bodies;
}

/** Whether a body is drawn: nothing from it up to its machine is hidden. */
function shown(body) {
  for (let node = body.mesh ?? body.node; node; node = node.parent) {
    if (!node.visible) return false;
    if (node === body.machine.root) break;
  }
  return true;
}

/** Puts a body's triangles where it stands now. True if it has moved since it was last looked at. */
function place(body) {
  body.shown = shown(body);
  if (!body.shown) return false;
  const { elements } = body.matrixOf.matrixWorld;
  let moved = !body.fixed || !body.positions;
  for (let k = 0; k < 16; k++) {
    if (Math.abs(elements[k] - body.last[k]) > 1e-9) moved = true;
    body.last[k] = elements[k];
  }
  if (!moved) return false;
  if (!body.fixed) body.local = trianglesOf(shapeOf(body.mesh, body.geometry));
  if (body.positions?.length !== body.local.length) body.positions = new Float32Array(body.local.length);
  moveVertices(body.local, body.positions, 0, body.local.length / 3, elements);
  const { box, positions } = body;
  box.makeEmpty();
  for (let k = 0; k < positions.length; k += 3) box.expandByPoint(point.fromArray(positions, k));
  body.triangleBoxes = null;
  return true;
}

/** Whether two triangles' boxes, six numbers each as trianglesIn lays them out, reach into each other. */
const boxesMeet = (a, i, b, j) =>
  a[i] <= b[j + 3] &&
  a[i + 3] >= b[j] &&
  a[i + 1] <= b[j + 4] &&
  a[i + 4] >= b[j + 1] &&
  a[i + 2] <= b[j + 5] &&
  a[i + 5] >= b[j + 2];

/** Whether the surfaces of two things, each with `positions` and a `box`, pass through each other. */
function crossing(a, b) {
  if (!a.box.intersectsBox(b.box)) return false;
  region.copy(a.box).intersect(b.box);
  const near = trianglesIn(b, region);
  if (!near.length) return false;
  for (const i of trianglesIn(a, region)) {
    triangleAt(triA, a.positions, i * 9);
    for (const j of near)
      if (
        boxesMeet(a.triangleBoxes, i * 6, b.triangleBoxes, j * 6) &&
        trianglesMeet(triA, triangleAt(triB, b.positions, j * 9), 0)
      )
        return true;
  }
  return false;
}

/** Whether two parts of one machine are hinged together, so that they always touch. */
function joined(a, b) {
  const on = ({ node, machine }) => (node === machine.root ? null : carrierOf(node.parent, machine.root));
  return a.node === b.node || on(a) === b.node || on(b) === a.node;
}

/** How far below the ground the lowest corner of a body is, outside the ground its machine digs. */
function sunk(body, ground) {
  const { box, positions } = body;
  let top = -Infinity;
  for (let i = 0; i <= 2; i++) {
    for (let k = 0; k <= 2; k++) {
      top = Math.max(
        top,
        ground(box.min.x + ((box.max.x - box.min.x) * i) / 2, box.min.z + ((box.max.z - box.min.z) * k) / 2),
      );
    }
  }
  if (box.min.y > top + 0.8) return 0;
  const digs = body.machine.digs ?? [];
  let deepest = 0;
  for (let k = 0; k < positions.length; k += 3) {
    const [x, y, z] = [positions[k], positions[k + 1], positions[k + 2]];
    if (y > top + 0.8) continue;
    const depth = ground(x, z) - y;
    if (depth <= deepest) continue;
    if (digs.some(dig => Math.hypot(x - dig.x, z - dig.z) < dig.radius)) continue;
    deepest = depth;
  }
  return deepest;
}

/** A wheel's middle, the way its axle points and the way it rolls, in the world. */
function wheelNow(machine, wheel, out) {
  const node = wheel.node ?? machine.root;
  const { elements } = node.matrixWorld;
  if (wheel.node) out.middle.setFromMatrixPosition(node.matrixWorld);
  else out.middle.fromArray(wheel.at).applyMatrix4(node.matrixWorld);
  axle.set(elements[0], elements[1], elements[2]).normalize();
  out.rolls.set(0, 1, 0).cross(axle).normalize();
  // Straight down in the plane the wheel turns in.
  down.set(0, -1, 0).addScaledVector(axle, axle.y).normalize();
  let clear = Infinity;
  for (const angle of RIM) {
    point
      .copy(out.middle)
      .addScaledVector(down, wheel.radius * Math.cos(angle))
      .addScaledVector(out.rolls, wheel.radius * Math.sin(angle));
    clear = Math.min(clear, point.y - out.ground(point.x, point.z));
  }
  out.clear = clear;
  out.turned = wheel.node ? wheel.node.rotation.x : null;
  return out;
}

const angleBetween = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * Steps `scene` on by `step(scene, dt, time)` for `seconds`, `dt` at a time, and gives back what
 * was wrong as lines of text: each fault once, with when it was first seen, how often and how bad.
 */
export function watch(scene, step, seconds, dt = STEP) {
  const found = new Map();
  const fault = (text, time, worst = 0, unit = '') => {
    const known = found.get(text);
    if (known) {
      known.count++;
      known.worst = Math.max(known.worst, worst);
    } else found.set(text, { time, count: 1, worst, unit });
  };
  const { ground } = scene;
  const statics = (scene.statics ?? []).flatMap(({ name, object }) => {
    object.updateWorldMatrix(true, true);
    return partsOf(object).map(part => ({ name, positions: part.positions, box: part.box }));
  });
  /** Whether a thing that stands still is a heap `machine` digs: its middle lies in the ground the machine may reach into. */
  const dug = (machine, part) =>
    (machine.digs ?? []).some(
      dig =>
        Math.hypot((part.box.min.x + part.box.max.x) / 2 - dig.x, (part.box.min.z + part.box.max.z) / 2 - dig.z) <
        (dig.heap ?? dig.radius / 2),
    );
  const machines = scene.machines.map(machine => ({
    machine,
    limits: { ...USUAL, ...machine },
    bodies: bodiesOf(machine),
    wheels: (machine.wheels ?? []).map(wheel => ({
      wheel,
      now: { middle: new THREE.Vector3(), rolls: new THREE.Vector3(), clear: 0, turned: null, ground },
      last: null,
      rolled: 0,
      spun: 0,
    })),
    joints: (machine.joints ?? []).map(joint => ({ joint, value: null, rate: 0 })),
    at: null,
    up: new THREE.Vector3(),
    heading: 0,
    speed: null,
    gone: 0,
  }));

  const look = (time, first) => {
    scene.root.updateMatrixWorld(true);
    for (const state of machines) {
      const { machine, limits } = state;
      const { name, root } = machine;
      const { elements } = root.matrixWorld;

      // Where it is and which way it faces: it may only have gone the way it faces, and not too far.
      const at = point
        .set(0, 0, machine.pivot ?? 0)
        .applyMatrix4(root.matrixWorld)
        .clone();
      const heading = Math.atan2(elements[8], elements[10]);
      upNow.set(elements[4], elements[5], elements[6]).normalize();
      if (!first) {
        const turned = angleBetween(state.heading, heading);
        const mean = state.heading + turned / 2;
        const [dx, dz] = [at.x - state.at.x, at.z - state.at.z];
        const along = -dx * Math.sin(mean) - dz * Math.cos(mean);
        const aside = dx * Math.cos(mean) - dz * Math.sin(mean);
        const went = at.distanceTo(state.at);
        state.gone += went;
        if (Math.abs(aside) > 0.004 + 0.03 * Math.abs(along)) {
          fault(`${name} slides sideways`, time, Math.abs(aside) / dt, ' m/s');
        }
        if (went > limits.speed * dt * 1.05 + 0.004) fault(`${name} moves faster than it can`, time, went / dt, ' m/s');
        const tilted = upNow.angleTo(state.up);
        if (Math.max(Math.abs(turned), tilted) > limits.turn * dt * 1.05 + 0.004) {
          fault(`${name} turns faster than it can`, time, Math.max(Math.abs(turned), tilted) / dt, ' rad/s');
        }
        const speed = along / dt;
        if (state.speed !== null && Math.abs(speed - state.speed) > limits.pull * dt * 1.2 + 0.06) {
          fault(`${name} changes speed in an instant`, time, Math.abs(speed - state.speed), ' m/s in a step');
        }
        state.speed = speed;
      }
      state.at = at;
      state.heading = heading;
      state.up.copy(upNow);

      // Its wheels: on the ground, and turned by as far as they rolled.
      state.wheels.forEach((held, i) => {
        const { wheel, now } = held;
        wheelNow(machine, wheel, now);
        const label = `${name}'s wheel ${wheel.name ?? i + 1}`;
        if (now.clear > CLEAR) fault(`${label} is off the ground`, time, now.clear, ' m');
        if (now.clear < -SUNK) fault(`${label} is in the ground`, time, -now.clear, ' m');
        if (held.last) {
          const rolled = ahead.subVectors(now.middle, held.last).dot(now.rolls);
          held.rolled += Math.abs(rolled);
          if (now.turned === null) {
            if (held.rolled > 0.5) fault(`${label} rolls without turning`, time, held.rolled, ' m');
          } else {
            // A wheel rolling forwards, towards -Z, turns backwards about its X axis.
            const slip = rolled + (now.turned - held.turnedLast) * wheel.radius;
            held.spun += slip;
            if (Math.abs(slip) > 0.01 + 0.06 * Math.abs(rolled)) {
              fault(`${label} doesn't turn as far as it rolls`, time, Math.abs(slip) / dt, ' m/s');
            }
          }
        }
        held.last = (held.last ?? new THREE.Vector3()).copy(now.middle);
        held.turnedLast = now.turned;
      });

      // Its joints: no faster than each can turn, and not from still to full speed at once.
      for (const held of state.joints) {
        const { joint } = held;
        const value = joint.node.rotation[joint.axis];
        if (held.value !== null) {
          const rate = angleBetween(held.value, value) / dt;
          if (Math.abs(rate) > joint.limit * 1.05 + 0.004 / dt) {
            fault(`${name}'s ${joint.name} turns faster than it can`, time, Math.abs(rate), ' rad/s');
          }
          held.rate = rate;
        }
        held.value = value;
      }

      for (const body of state.bodies) body.moved = place(body);
    }

    // Nothing passes through anything else, or into the ground.
    machines.forEach((state, m) => {
      for (const body of state.bodies) {
        if (!body.shown) continue;
        const label = `${state.machine.name}'s ${body.name}`;
        if (body.moved || first) {
          body.hits = statics.filter(part => !dug(state.machine, part) && crossing(body, part)).map(part => part.name);
          body.depth = sunk(body, ground);
        }
        for (const hit of new Set(body.hits)) fault(`${label} passes through the ${hit}`, time);
        if (body.depth > BURIED) fault(`${label} is in the ground`, time, body.depth, ' m');
        for (const other of state.bodies) {
          if (other === body || !other.shown || joined(body, other)) continue;
          if (state.bodies.indexOf(other) < state.bodies.indexOf(body)) continue;
          if (!body.moved && !other.moved && !first) continue;
          if (crossing(body, other)) fault(`${label} passes through its own ${other.name}`, time);
        }
        for (let n = m + 1; n < machines.length; n++) {
          const next = machines[n];
          if (state.machine.apart?.includes(next.machine.name)) continue;
          for (const other of next.bodies) {
            if (!other.shown || (!body.moved && !other.moved && !first)) continue;
            if (crossing(body, other)) {
              fault(`${label} passes through the ${next.machine.name}'s ${other.name}`, time);
            }
          }
        }
      }
    });
  };

  look(0, true);
  const steps = Math.round(seconds / dt);
  for (let i = 1; i <= steps; i++) {
    step(scene, dt, i * dt);
    look(i * dt, false);
  }
  return [...found].map(([text, { time, count, worst, unit }]) => {
    const much = worst > 0 ? `, at worst ${worst.toFixed(2)}${unit}` : '';
    return `${text} (first after ${time.toFixed(2)} s, at ${count} of ${steps + 1} looks${much})`;
  });
}

/**
 * What moves in a scene that doesn't say: each thing directly under its root that is somewhere else
 * after ten seconds of `moveOn(dt)` is a machine, with nothing known of its wheels or its joints,
 * and the rest stands still.
 */
function moversIn(root, moveOn) {
  root.updateMatrixWorld(true);
  const before = new Map(root.children.map(child => [child, child.matrixWorld.clone()]));
  const moved = new Set();
  for (let i = 0; i < 10 / STEP; i++) {
    moveOn(STEP);
    root.updateMatrixWorld(true);
    for (const child of root.children) if (!before.get(child)?.equals(child.matrixWorld)) moved.add(child);
  }
  const solid = child => !child.isInstancedMesh && child.visible;
  return {
    machines: [...moved].filter(solid).map((child, i) => ({ name: child.name || `machine ${i + 1}`, root: child })),
    statics: root.children
      .filter(child => !moved.has(child) && solid(child))
      .map(object => ({ name: 'scene', object })),
  };
}

/**
 * A landmark built on its own by `build(group, obstacles)` and moved on by `update(site, dt)`, with
 * what it says moves in it (its `machines` and `statics`, as at the top of this file): or, where it
 * doesn't say, whatever is found to move. One that stands its machines only as it moves on is moved on `settled`
 * seconds first.
 */
function alone(name, build, update, seconds, settled = 0) {
  return {
    name,
    seconds,
    build() {
      const root = new THREE.Group();
      const site = build(root, []);
      if (settled) update(site, settled);
      const told = site.machines
        ? { machines: site.machines, statics: site.statics }
        : moversIn(root, dt => update(site, dt));
      return { root, site, ground: drivingHeight, ...told };
    },
    step: (scene, dt) => update(scene.site, dt),
  };
}

/** Somebody for the fields to be seen by: with nobody in sight of them their machines are not drawn. */
const WATCHER = { x: FIELDS.x + 200, z: FIELDS.z, speed: 0, heading: 0 };

/**
 * The scenes that are checked, each with its `name`: `build()` makes one, `step(scene, dt, time)`
 * moves it on, and `seconds` is how long one whole round of its work takes.
 */
export const MOTION = [
  alone('roadworks', buildRoadworks, (site, dt) => site.update(dt, null), 200),
  alone('quarry', buildQuarry, (site, dt) => site.update(dt, 0, null), 180),
  alone('sand pit', buildSandPit, (site, dt) => site.update(dt, 0), 120),
  alone('sawmill', buildSawmill, (site, dt) => site.update(dt, 0, null), 120),
  alone('road crew', buildRoadCrew, (site, dt) => site.update(dt, { player: null, night: 0 }), 240),
  alone('fields', buildFields, (site, dt) => site.update(dt, WATCHER), 120, STEP),
];

/**
 * The other places where machines work, which tests/motion.test.js leaves out: what is left there is
 * known and can't be told from a fault. In the hay the front wheels of the tractor with the loader
 * brush the brackets of its arms as they steer; the snow plough's wheels sink a few centimetres into the
 * rough of the verge, where there is no road; and the port's trolleys run along their booms, which is
 * sideways to a machine that has wheels, with the spreader on the box it holds.
 */
export const UNPROVEN = [
  alone('haymaking', buildHaymaking, (site, dt) => site.update(dt, { player: null }), 240),
  alone('snow plough', buildSnowPlough, (site, dt) => site.update(dt, { player: null, others: [] }), 240),
  alone('port', buildPort, (site, dt) => site.update?.(dt, 0), 120),
];
