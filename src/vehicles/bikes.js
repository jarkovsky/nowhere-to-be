// The bikes the garage can put on the car: a grown-up's and a child's, strapped into the wheel
// trays of a carrier on the tow ball, as most cars carry them on holiday, with a lamp board and a
// plate of its own at the back. While something else needs the ball or the back of the car (a
// trailer, or a rope) they hop up onto bars on the roof, and back down once it is clear; with no
// roof to go to (the roof tent is on it, or the car has none) they step aside until then. Work
// vehicles, the racing cars and the fire engine carry none.
import * as THREE from 'three';
import { PartsBuilder } from '../world/build.js';
import { penetration } from '../core/collision.js';
import { roomAhead } from '../core/trailer.js';

/** The vehicles that carry no bikes: the ones that work for a living, and the racing cars. */
export const WITHOUT_BIKES = [
  'tractor',
  'lorry',
  'mercedes',
  'flatbed',
  'towtruck',
  'fireengine',
  'formula',
  'gt',
  'classic',
];

/** Whether `vehicle` carries the bikes when they are chosen. */
export const carriesBikes = vehicle => !WITHOUT_BIKES.includes(vehicle);

const TYRE = '#2b302d';
const RIM = '#aab1aa';
const SPOKE = '#c9cdc6';
const HUB = '#8e968f';
const GRIP = '#3a3f3b';
const SADDLE = '#4a3a2c';
const GUARD = '#9aa39e';
const WICKER = '#d2b47a';
const WICKER_DARK = '#a98a55';
const BELL = '#dfbb57';
const RACK = '#2f3436';
const RACK_LIGHT = '#8f9892';
const JAW = '#c9782f';
const AMBER = '#d48a35';

/**
 * How far apart the two wheel trays on the carrier are, and how far the child's bike stands to the
 * car's right of the middle in its own, so the grown-up's handlebar clears its back wheel as it is
 * lifted past it; and how far apart the bikes are on the roof. In metres.
 */
const TRAY_GAP = 0.38;
const CHILD_X = 0.1;
/** How far ahead of the grown-up's bike the child's stands on the roof, its handlebar clear of the grown-up's pedals. */
const CHILD_AHEAD = 0.12;
const ROOF_GAP = 0.4;
/** How far from the teddy the grown-up's bike stands on the roof: its pedals clear of the teddy's arms. */
const TEDDY_GAP = 0.64;
/** How high over the roof the bikes' tyres stand in their rails, and how far along it they may be moved to stand clear. */
const ROOF_RISE = 0.11;
const ROOF_SHIFT = 0.2;
/** How far the grown-up's handlebar reaches out either side of its frame, which keeps it off the car. */
const BAR_REACH = 0.32;

/**
 * One bike's wheel, its axle along X, its middle at (0, y, z): a tyre and a rim round eight
 * spokes and a hub, the spokes thick enough to be seen from the car's camera without shimmering.
 */
function wheel(parts, radius, tube, y, z, color) {
  parts.add(new THREE.TorusGeometry(radius - tube, tube, 4, 16), TYRE, { y, z, ry: Math.PI / 2 });
  const rim = radius - tube * 2 - 0.008;
  parts.add(new THREE.TorusGeometry(rim, 0.011, 3, 16), RIM, { y, z, ry: Math.PI / 2 });
  for (let k = 0; k < 4; k++) parts.box(0.012, rim * 2, 0.012, SPOKE, { y, z, rx: (k * Math.PI) / 4 + 0.2 });
  parts.add(new THREE.CylinderGeometry(0.026, 0.026, 0.07, 6), color ?? HUB, { y, z, rz: Math.PI / 2 });
}

const point = (y, z, x = 0) => ({ x, y, z });

/**
 * A bike facing -Z with the bottoms of its tyres on y = 0, its origin halfway between its axles.
 * `geometry` gives its sizes: the wheels' `radius` and `tube`, the `axle` distance from the middle,
 * and the frame's corners as [y, z] (`crank` the bottom bracket, `head` the bottom and top of the
 * head tube, `seat` the top of the seat tube), the saddle and the handlebar as [y, z] and the
 * handlebar's half width; `cranks` is how long they are. Built in `color`, with `extra(parts)`
 * adding what it has of its own.
 */
function bike({ radius, tube, axle, crank, head, seat, saddle, bar, barHalf, cranks }, color, extra) {
  const parts = new PartsBuilder();
  for (const z of [-axle, axle]) wheel(parts, radius, tube, radius, z);
  const at = ([y, z], x = 0) => point(y, z, x);
  const [headLow, headHigh] = head;
  const thick = radius * 0.11;
  parts.beam(at(headHigh), at(seat), thick, color); // top tube
  parts.beam(at(crank), at(headLow), thick * 1.15, color); // down tube
  parts.beam(at(crank), at(seat), thick, color); // seat tube
  parts.beam(at(headLow), at(headHigh), thick * 1.3, color); // head tube
  const stay = thick * 0.6;
  const back = [radius, axle];
  for (const side of [-1, 1]) {
    const x = side * 0.05;
    parts.beam(at(crank, x * 0.7), at(back, x), stay, color); // chain stays
    // Seat stays, from the rear axle up to the seat tube a little below its top.
    const joint = [seat[0] - (seat[0] - crank[0]) * 0.07, seat[1] - (seat[1] - crank[1]) * 0.07];
    parts.beam(at(back, x), at(joint, x * 0.4), stay, color);
    // The fork's blades, from the bottom of the head tube down to the front axle.
    parts.beam(at(headLow, side * 0.04), at([radius, -axle], side * 0.045), stay * 1.1, color);
  }
  // The seat post and the saddle, with its narrower nose.
  const post = [saddle[0] - 0.03, saddle[1] - 0.012];
  parts.beam(at(seat), at(post), thick * 0.65, RIM);
  parts.box(0.13 * (radius / 0.34) + 0.03, 0.045, 0.16, SADDLE, { y: saddle[0], z: saddle[1] + 0.03 });
  parts.box(0.06, 0.035, 0.1, SADDLE, { y: saddle[0] + 0.004, z: saddle[1] - 0.09 });
  // The stem up from the head tube and the handlebar across it, with its grips.
  parts.beam(at(headHigh), at([bar[0], bar[1] - 0.03]), thick * 0.8, RIM);
  parts.box(barHalf * 2, 0.024, 0.024, RIM, { y: bar[0], z: bar[1] });
  for (const side of [-1, 1])
    parts.box(0.09, 0.034, 0.034, GRIP, { x: side * (barHalf - 0.045), y: bar[0], z: bar[1] });
  // The cranks, one forward and down and the other back and up, with their pedals, and the bottom bracket.
  parts.add(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 6), RIM, { y: crank[0], z: crank[1], rz: Math.PI / 2 });
  for (const side of [-1, 1]) {
    const dy = -side * cranks * 0.5;
    const dz = -side * cranks * 0.86;
    const end = at([crank[0] + dy, crank[1] + dz], side * 0.08);
    parts.beam(at(crank, side * 0.08), end, 0.022, RIM, 0.03);
    parts.box(0.08, 0.02, 0.055, GRIP, { x: side * 0.13, y: end.y, z: end.z });
  }
  // The chainring on the right, and the chain guard over it and along the chain, inside the crank.
  const ring = cranks * 0.52;
  parts.add(new THREE.CylinderGeometry(ring, ring, 0.01, 10), RIM, {
    x: 0.045,
    y: crank[0],
    z: crank[1],
    rz: Math.PI / 2,
  });
  parts.add(new THREE.CylinderGeometry(ring + 0.02, ring + 0.02, 0.012, 10), GUARD, {
    x: 0.058,
    y: crank[0],
    z: crank[1],
    rz: Math.PI / 2,
  });
  parts.beam(at([crank[0] + 0.01, crank[1]], 0.058), at([radius + 0.01, axle - 0.08], 0.058), 0.012, GUARD, ring * 1.3);
  extra?.(parts, at);
  return parts;
}

/** The grown-up's bike: a tall frame on big wheels, with a rack over the back wheel. */
const GROWN_UP = {
  radius: 0.34,
  tube: 0.028,
  axle: 0.53,
  crank: [0.3, 0.07],
  head: [
    [0.735, -0.39],
    [0.885, -0.335],
  ],
  seat: [0.83, 0.24],
  saddle: [0.965, 0.29],
  bar: [1.0, -0.31],
  barHalf: 0.29,
  cranks: 0.17,
};

/** The child's bike: small wheels, a low top tube and a high handlebar, with a basket and a bell. */
const CHILD = {
  radius: 0.205,
  tube: 0.026,
  axle: 0.32,
  crank: [0.17, 0.04],
  head: [
    [0.44, -0.235],
    [0.54, -0.205],
  ],
  seat: [0.43, 0.12],
  saddle: [0.56, 0.155],
  bar: [0.68, -0.17],
  barHalf: 0.21,
  cranks: 0.1,
};

function grownUpBike() {
  return bike(GROWN_UP, '#3f6272', (parts, at) => {
    // The rack over the back wheel, on struts down to the axle.
    parts.box(0.12, 0.016, 0.38, RACK_LIGHT, { y: 0.745, z: 0.43 });
    for (const side of [-1, 1])
      parts.beam(at([0.745, 0.6], side * 0.055), at([0.34, 0.53], side * 0.055), 0.014, RACK_LIGHT);
    parts.beam(at([0.745, 0.25]), at([0.79, 0.215]), 0.014, RACK_LIGHT);
  });
}

function childBike() {
  return bike(CHILD, '#c05b50', (parts, at) => {
    // A wicker basket on the front of the handlebar: a floor and four walls, so it is open at the top.
    const [y, z] = [0.6, -0.35];
    parts.box(0.22, 0.014, 0.14, WICKER_DARK, { y: y - 0.06, z });
    for (const side of [-1, 1]) {
      parts.box(0.016, 0.15, 0.16, WICKER, { x: side * 0.112, y, z });
      parts.box(0.24, 0.15, 0.016, WICKER, { y, z: z + side * 0.072 });
    }
    parts.beam(at([0.58, -0.27]), at([0.47, -0.23]), 0.016, RIM); // the basket's bracket to the head tube
    // A bell on the left of the handlebar.
    parts.add(new THREE.CylinderGeometry(0.026, 0.03, 0.026, 8), BELL, { x: -0.11, y: 0.705, z: -0.17 });
  });
}

/**
 * The carrier on the tow ball, from the top of the ball (its origin) back: a clamp on the ball,
 * a beam out to a lamp board at `board` metres behind it, two wheel trays across it at `trays`
 * [near, far], all `rise` metres up from the ball, and an arch at `arch` with a clamp arm out to
 * each bike's frame, the grown-up's in the near tray and the child's in the far one. The lamps are
 * meshes of their own (`lamps`), for the car's brake and reversing lamps to light.
 */
function carrierParts({ rise, trays, arch, board }) {
  const frame = new PartsBuilder();
  const [near, far] = trays;
  frame.box(0.09, 0.07, 0.15, RACK, { y: 0.0, z: 0 }); // the clamp over the ball
  frame.box(0.03, 0.1, 0.025, JAW, { y: 0.07, z: -0.06, rx: 0.4 }); // its lever
  // Up from the clamp to the beam, if the trays stand higher than the ball.
  if (rise > 0.09) frame.box(0.05, rise, 0.05, RACK, { y: rise / 2, z: 0.03 });
  frame.box(0.06, 0.05, board + 0.02, RACK, { y: rise, z: board / 2 });
  const tray = rise + 0.03;
  for (const z of [near, far]) {
    frame.box(1.32, 0.014, 0.075, RACK, { y: tray, z });
    for (const side of [-1, 1]) frame.box(1.32, 0.035, 0.012, RACK, { y: tray + 0.018, z: z + side * 0.034 });
    frame.box(0.05, 0.03, 0.08, RACK, { y: rise + 0.01, z }); // where it sits on the beam
  }
  // The arch, with the grown-up's clamp arm reaching back to its top tube and the child's past it to its frame.
  const top = tray + 0.8;
  for (const side of [-1, 1])
    frame.beam(point(rise, arch, side * 0.14), point(top, arch, side * 0.14), 0.036, RACK_LIGHT);
  frame.box(0.316, 0.036, 0.036, RACK_LIGHT, { y: top, z: arch });
  frame.beam(point(top - 0.02, arch, -0.06), point(tray + 0.85, near, -0.06), 0.03, RACK);
  frame.box(0.05, 0.06, 0.06, JAW, { x: -0.06, y: tray + 0.85, z: near });
  frame.beam(point(top - 0.12, arch, 0.1), point(tray + 0.47, far, CHILD_X - 0.01), 0.03, RACK);
  frame.box(0.05, 0.06, 0.06, JAW, { x: CHILD_X - 0.01, y: tray + 0.47, z: far });
  // Straps over the bottom of each tyre, where it sits in its tray.
  for (const [z, middle, x] of [
    [near, 0, GROWN_UP.axle],
    [far, CHILD_X, CHILD.axle],
  ]) {
    for (const side of [-1, 1]) frame.box(0.05, 0.07, 0.08, RACK, { x: middle + side * x, y: tray + 0.03, z });
  }
  // The lamp board across the back, on a bracket from the beam, with a plate in the middle (no number on it).
  const y = tray + 0.02;
  frame.box(1.38, 0.17, 0.04, RACK, { y, z: board });
  frame.box(0.55, 0.145, 0.01, '#33383a', { y, z: board + 0.024 });
  frame.box(0.52, 0.12, 0.01, '#f4f2ea', { y, z: board + 0.031 });
  frame.box(0.07, 0.11, 0.01, '#2f58a6', { x: -0.225, y, z: board + 0.038 });
  for (const side of [-1, 1]) frame.box(0.09, 0.08, 0.012, AMBER, { x: side * 0.635, y, z: board + 0.025 });
  const brake = new PartsBuilder();
  for (const side of [-1, 1]) brake.box(0.2, 0.09, 0.012, '#ffffff', { x: side * 0.47, y, z: board + 0.025 });
  const reverse = new PartsBuilder().box(0.07, 0.07, 0.012, '#ffffff', { x: 0.315, y, z: board + 0.025 });
  return { frame, brake, reverse };
}

/**
 * The bars on the roof and a holder on them for each bike, from the roof's middle at `length`
 * long: two bars across it on feet, and on them a rail along it for each bike's wheels at
 * `xs` [grown-up, child], with a clamp arm up to the bike's down tube.
 */
function roofParts({ length, xs, rise }) {
  const parts = new PartsBuilder();
  const reach = Math.min(0.6, length / 2 - 0.12);
  // How much higher than usual the rails stand, on taller feet.
  const lift = rise - ROOF_RISE;
  // The bars reach out past the rails, even where those stand a little out over the side.
  const width = 2 * Math.max(0.7, ...xs.map(x => Math.abs(x) + 0.07));
  for (const z of [-reach, reach]) {
    parts.box(width, 0.03, 0.05, RACK, { y: 0.06 + lift, z });
    for (const side of [-1, 1]) parts.box(0.07, 0.06 + lift, 0.08, RACK, { x: side * 0.66, y: (0.06 + lift) / 2, z });
  }
  for (const [x, spec, z] of [
    [xs[0], GROWN_UP, 0],
    [xs[1], CHILD, -CHILD_AHEAD],
  ]) {
    // Each rail runs under both wheels of its bike and over both bars.
    const half = spec.axle + spec.radius + 0.06;
    const [front, back] = [Math.min(z - half, -reach - 0.05), Math.max(z + half, reach + 0.05)];
    const [rail, middle] = [back - front, (front + back) / 2];
    parts.box(0.075, 0.014, rail, RACK, { x, y: 0.082 + lift, z: middle });
    for (const side of [-1, 1]) parts.box(0.012, 0.035, rail, RACK, { x: x + side * 0.034, y: 0.1 + lift, z: middle });
    // The arm up to the down tube, halfway along it.
    const [[cy, cz], [hy, hz]] = [spec.crank, spec.head[0]];
    const [ty, tz] = [(cy + hy) / 2 + 0.1 + lift, z + (cz + hz) / 2];
    parts.beam(point(0.09 + lift, tz + 0.12, x + 0.05), point(ty, tz, x + 0.05), 0.03, RACK);
    parts.box(0.05, 0.06, 0.06, JAW, { x: x + 0.035, y: ty, z: tz });
  }
  return parts;
}

/**
 * Calls `visit` with points over the faces of `shell`'s meshes, in its own frame (the car's), a few
 * centimetres apart, so a big panel counts all over and not only at its corners: those of every
 * face `keep` (given its three corners) lets through, of whatever is shown but what is in `skip`.
 */
function eachPoint(shell, skip, keep, visit) {
  const [a, b, c, p] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  shell.updateMatrixWorld(true);
  const toShell = shell.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  const meshes = [];
  const gather = object => {
    if (!object.visible || skip.includes(object)) return;
    if (object.isMesh) meshes.push(object);
    object.children.forEach(gather);
  };
  gather(shell);
  for (const mesh of meshes) {
    matrix.multiplyMatrices(toShell, mesh.matrixWorld);
    const position = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const corner = (i, v) => v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      corner(i, a);
      corner(i + 1, b);
      corner(i + 2, c);
      if (!keep(a, b, c)) continue;
      const steps = Math.min(40, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.04));
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; v <= steps - u; v++) {
          p.set(0, 0, 0)
            .addScaledVector(a, u / steps)
            .addScaledVector(b, v / steps)
            .addScaledVector(c, (steps - u - v) / steps);
          visit(p);
        }
      }
    }
  }
}

/** Whether a face with corners `a`, `b` and `c` reaches into heights `low` to `high` and across from `left` to `right`. */
const within = (a, b, c, low, high, left, right) =>
  Math.min(a.y, b.y, c.y) <= high &&
  Math.max(a.y, b.y, c.y) >= low &&
  Math.min(a.x, b.x, c.x) <= right &&
  Math.max(a.x, b.x, c.x) >= left;

/**
 * How far back the body reaches (the greatest z of `shell`'s meshes, in the car's own frame) at
 * heights from `low` to `high` and within `half` of its middle: where the bikes on the carrier
 * have to stay behind, whatever is shown but what is in `skip` and what is on it.
 */
export function backReach(shell, low, high, half, skip = []) {
  let reach = -Infinity;
  eachPoint(
    shell,
    skip,
    (a, b, c) => Math.max(a.z, b.z, c.z) > reach && within(a, b, c, low, high, -half, half),
    p => {
      if (p.y >= low && p.y <= high && Math.abs(p.x) <= half) reach = Math.max(reach, p.z);
    },
  );
  return reach;
}

/**
 * Where along the roof of `shell` (at height `ty`, its middle at `tz`) the bikes stand, at `xs`, clear
 * of anything standing up from it, such as a roll bar behind a pickup's cab: as near the middle as
 * that lets them, and never more than a little way from it, so their rails stay on the bars; and
 * how high over the roof their tyres stand, higher than usual over anything low there that they
 * can't be moved clear of (a pair of air horns, say). { z, rise }.
 */
function alongRoof(shell, skip, ty, tz, xs) {
  const [low, high] = [ty + 0.03, ty + ROOF_RISE + GROWN_UP.bar[0] + 0.05];
  const [left, right] = [Math.min(...xs) - GROWN_UP.barHalf - 0.05, Math.max(...xs) + GROWN_UP.barHalf + 0.05];
  const standing = [];
  eachPoint(
    shell,
    skip,
    (a, b, c) => within(a, b, c, low, high, left, right),
    p => {
      if (p.y >= low && p.y <= high && p.x >= left && p.x <= right) standing.push(p.clone());
    },
  );
  const reach = GROWN_UP.axle + GROWN_UP.radius + 0.05;
  const clear = z => standing.every(at => at.y < ty + ROOF_RISE - 0.03 || Math.abs(at.z - z) > reach);
  let z = tz;
  for (let shift = 0; shift <= ROOF_SHIFT + 1e-6 && !clear(z); shift += 0.02) {
    z = [tz - shift, tz + shift].find(clear) ?? tz;
  }
  // Under each bike's wheels and pedals, the tyres stand a few centimetres over whatever is there.
  let rise = ROOF_RISE;
  xs.forEach((x, i) => {
    const middle = z - (i === 0 ? 0 : CHILD_AHEAD);
    const spec = i === 0 ? GROWN_UP : CHILD;
    for (const at of standing) {
      if (Math.abs(at.x - x) < 0.2 && Math.abs(at.z - middle) < spec.axle + spec.radius + 0.05) {
        rise = Math.max(rise, at.y - ty + 0.05);
      }
    }
  });
  return { z, rise };
}

/**
 * Where the bikes go on a vehicle from its `spec` and its body (`shell`, as built): the carrier on
 * its tow ball, behind anything at the back (a spare wheel, say), and the roof, from where its roof
 * tent goes, unless it has none (an open car), away from the teddy's place. Null for a vehicle that
 * carries none. `spec.bikes`, if given, is false for none. `skip` lists what isn't measured (the
 * tent, and the luggage that makes way for it).
 */
export function bikeLayout(name, spec, shell, skip = []) {
  if (!carriesBikes(name) || spec.bikes === false || spec.trailer) return null;
  const [hx, hy, hz] = spec.mounts.hitch;
  const tray = Math.max(hy + 0.08, 0.5);
  const body = backReach(shell, tray - 0.02, tray + GROWN_UP.bar[0] + 0.05, GROWN_UP.axle + GROWN_UP.radius, skip);
  let wheels = -Infinity;
  for (const { z, radius, width = 0.4 } of spec.wheels) wheels = Math.max(wheels, z + radius + width * 0.35);
  // The grown-up's bike is lifted a little away from the flag's side, clear of its pennant.
  const [flagX] = spec.mounts.flag ?? [0];
  const span = GROWN_UP.axle + GROWN_UP.radius + 0.12;
  const away = flagX >= 0 ? Math.min(0, flagX - span) : Math.max(0, flagX + span);
  // Its handlebar stays clear of the body as it is lifted up past it towards the roof, too.
  const [, ty] = spec.tent ?? [0, 0];
  const tall = spec.openTop
    ? -Infinity
    : backReach(shell, tray, ty + OVER + GROWN_UP.bar[0] + 0.1, 0.45 + Math.abs(away), skip);
  const near = Math.max(hz + 0.32, body + BAR_REACH, tall + BAR_REACH + 0.03, wheels + 0.1);
  const far = near + TRAY_GAP;
  const board = far + 0.2;
  const carrier = {
    at: [hx, hy, hz],
    rise: tray - hy - 0.03,
    trays: [near - hz, far - hz],
    arch: near - hz - 0.14,
    away,
    board: board - hz,
    // How far behind the middle it reaches, and to either side, for the collisions to hold the car back by.
    back: Math.max(board + 0.03, far + CHILD.barHalf + 0.02),
    half: GROWN_UP.axle + GROWN_UP.radius,
  };
  let roof = null;
  if (!spec.openTop) {
    const [tx, ty, tz, length] = spec.tent;
    const [teddyX, teddyY] = spec.mounts.teddy;
    // Beside the teddy, if it sits on the roof; otherwise either side of the middle.
    const onRoof = teddyY >= ty - 0.1;
    const side = teddyX <= 0 ? 1 : -1;
    const first = onRoof ? teddyX + side * TEDDY_GAP : -side * ROOF_GAP * 0.5;
    const xs = [first, first + side * ROOF_GAP];
    const { z, rise } = alongRoof(shell, skip, ty, tz, xs);
    roof = { at: [tx, ty, z], rise, length, xs };
  }
  return { carrier, roof };
}

/** How near a trailer's drawbar the tow ball has to be for the bikes to make room for it, in metres. */
const NEAR_TRAILER = 6;

/**
 * Whether the car's tow ball or its back is in use, or about to be, so that the bikes make room: a
 * trailer on the ball (`towing`) or a rope on the back (`roped`), or the ball (`ball`, { x, z }, the
 * car facing `heading`) near the drawbar of one of the `trailers` standing about (as core/hitch.js
 * has them) and not out ahead of it, as the car comes in to hitch it or has only just left it. That
 * gives them time to be out of the way before a drawbar comes onto the ball.
 */
export function backInUse({ ball, heading = 0, towing = false, roped = false, trailers = [] }) {
  if (towing || roped) return true;
  const [ahead, along] = [-Math.sin(heading), -Math.cos(heading)];
  return trailers.some(({ status, state }) => {
    if (status === 'unused' || status === 'hitched') return false;
    const [dx, dz] = [state.x - ball.x, state.z - ball.z];
    return Math.hypot(dx, dz) < NEAR_TRAILER && dx * ahead + dz * along < 1;
  });
}

/** Eases from 0 to 1 and back, gently at both ends. */
const ease = t => (1 - Math.cos(Math.PI * THREE.MathUtils.clamp(t, 0, 1))) / 2;

/**
 * How long each part of the move takes, in seconds: a bike's hop (longer the higher the roof), the
 * carrier folding, the roof bars, a bike stepping aside.
 */
const hopTime = rise => THREE.MathUtils.clamp(1 + 0.28 * rise, 1.4, 2.3);
const LIFTING = 0.2;
const FOLD = 0.3;
const BARS = 0.35;
const ASIDE = 0.35;
/**
 * How far through its hop the child's bike is before the grown-up's sets off after it, and the
 * grown-up's ahead of the child's coming down: enough for the child's to be well forward over the
 * roof by the time the grown-up's handlebar comes up under it, even on a short car.
 */
const LEAD = 0.35;
/** How high both bikes are lifted off their trays before the carrier folds away, and over the roof a bike is carried, from its tyres, in metres. */
const LIFT = 0.15;
const OVER = 1.1;

/**
 * Whether a car backing from `from` to `to` ({ x, z, heading, speed, body }, its body as driving.js
 * has it) would push the bikes on its carrier (`rack`, { back, half } as the car gives it, or null)
 * further into anything solid: then it holds the car where it was, as a wall does, as a trailer
 * does. Pulled forwards it never holds it, nor backing with something just ahead of it, so a car
 * is never caught between the two.
 */
export function rackHolds(rack, from, to, { obstacles, level, climb = 0 }) {
  if (!rack) return false;
  const moved = (to.x - from.x) * Math.sin(from.heading) + (to.z - from.z) * Math.cos(from.heading);
  if (moved <= 0 || to.speed >= 0) return false;
  if (to.body && !roomAhead(to, obstacles, level, climb)) return false;
  const deeper = depthOf(rack, to, obstacles, level, climb);
  return deeper > 0.03 && deeper > depthOf(rack, from, obstacles, level, climb) + 1e-5;
}

/** How deep the bikes on a car at `car` ({ x, z, heading }) are in anything solid. */
function depthOf(rack, { x, z, heading }, obstacles, level, climb) {
  const radius = 0.3;
  const along = rack.back - radius;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  let deepest = 0;
  for (const side of [-rack.half + radius, 0, rack.half - radius]) {
    const px = x + cos * side + sin * along;
    const pz = z - sin * side + cos * along;
    for (const obstacle of obstacles.near(px, pz, radius + 2, level)) {
      if (obstacle.climb !== undefined && obstacle.climb <= climb) continue;
      deepest = Math.max(deepest, penetration(px, pz, radius, obstacle)?.depth ?? 0);
    }
  }
  return deepest;
}

/**
 * The bikes for the player's car, which `car.js` puts on its body. `lamps` are its brake and
 * reversing lamp materials, for the carrier's lamp board to light with the car's, and `muddy(mesh)`
 * lets a mesh show the mud. Everything is built the first time it is shown.
 */
export function createBikes({ lamps, muddy = () => {} }) {
  const root = new THREE.Group();
  root.visible = false;
  let built = null;
  /** Each vehicle's layout, worked out once. */
  const layouts = new Map();
  let layout = null;
  let shown = false;
  let roofFree = true;
  let busy = false;
  // How far each part has moved: both bikes lifted off their trays together (1), then each from
  // there to the roof (1), or how far they have stepped aside (1 gone); the carrier from folded
  // (0) to out (1); the roof bars out.
  let lift = 0;
  const hop = [0, 0];
  const aside = [0, 0];
  let fold = 1;
  let bars = 0;
  // The sway on their springs: fore and aft and side to side, and how fast each is going.
  const sway = { pitch: 0, pitchSpeed: 0, roll: 0, rollSpeed: 0, speed: 0, accel: 0, impact: 0, ready: false };

  function build() {
    const bikes = [grownUpBike(), childBike()].map(parts => {
      const base = new THREE.Group();
      const turn = new THREE.Group();
      const mesh = parts.mesh();
      muddy(mesh);
      turn.add(mesh);
      base.add(turn);
      root.add(base);
      return { base, turn, mesh };
    });
    const carrier = new THREE.Group();
    const roof = new THREE.Group();
    root.add(carrier, roof);
    built = { bikes, carrier, roof, carriers: new Map(), roofs: new Map() };
  }

  /** The carrier's and the roof holders' meshes for the vehicle's layout, built once for each. */
  function fitParts(name) {
    const { carrier, roof, carriers, roofs } = built;
    carrier.clear();
    roof.clear();
    if (!layout) return;
    if (!carriers.has(name)) {
      const { frame, brake, reverse } = carrierParts(layout.carrier);
      const group = new THREE.Group();
      const body = frame.mesh();
      muddy(body);
      group.add(
        body,
        brake.mesh({ material: lamps.brake, castShadow: false }),
        reverse.mesh({ material: lamps.reverse, castShadow: false }),
      );
      carriers.set(name, group);
    }
    carrier.add(carriers.get(name));
    carrier.position.set(...layout.carrier.at);
    if (layout.roof) {
      if (!roofs.has(name)) roofs.set(name, roofParts(layout.roof).mesh());
      roof.add(roofs.get(name));
      roof.position.set(...layout.roof.at);
    }
  }

  /** Where bike `i` stands on the carrier and on the roof, in the car's frame, and which way it faces. */
  function places(i) {
    const { carrier, roof } = layout;
    const [hx, hy, hz] = carrier.at;
    const onCarrier = {
      x: hx + (i === 0 ? 0 : CHILD_X),
      y: hy + carrier.rise + 0.04,
      z: hz + carrier.trays[i],
      // The grown-up's faces the car's left and the child's its right, so their handlebars miss.
      yaw: i === 0 ? Math.PI / 2 : -Math.PI / 2,
    };
    const onRoof = roof
      ? { x: roof.at[0] + roof.xs[i], y: roof.at[1] + roof.rise, z: roof.at[2] - (i === 0 ? 0 : CHILD_AHEAD), yaw: 0 }
      : onCarrier;
    return { onCarrier, onRoof };
  }

  const from = new THREE.Vector3();
  const to = new THREE.Vector3();

  /** Puts each part where its move has got to. */
  function pose() {
    const { bikes, carrier, roof } = built;
    const top = layout.roof ? layout.roof.at[1] + OVER : 0;
    bikes.forEach(({ base, turn }, i) => {
      const { onCarrier, onRoof } = places(i);
      const t = hop[i];
      from.set(onCarrier.x, onCarrier.y, onCarrier.z);
      to.set(onRoof.x, onRoof.y, onRoof.z);
      // Each part of the hop is eased on its own: up off the carrier, the grown-up's bike a little
      // away from the flag's side, clear of its pennant; turning from across the car to along it
      // while still out behind; forwards over the middle of the roof, clear of a flag at a back
      // corner; out to its own side, still above the teddy; and down onto its rail.
      const rise = ease(t / 0.45);
      const along = ease((t - 0.32) / 0.4);
      const across = ease((t - 0.62) / 0.26);
      const fall = ease((t - 0.75) / 0.25);
      const away = i === 0 ? layout.carrier.away * ease(t / 0.3) * (1 - across) : 0;
      from.y += LIFT * ease(lift);
      base.position.set(
        from.x + away + (to.x - from.x) * across,
        from.y + (top - from.y) * rise + (to.y - top) * fall,
        from.z + (to.z - from.z) * along,
      );
      turn.rotation.y = onCarrier.yaw + (onRoof.yaw - onCarrier.yaw) * ease((t - 0.28) / 0.22);
      const scale = Math.max(0.001, 1 - ease(aside[i]));
      turn.scale.setScalar(scale);
      base.visible = scale > 0.002;
      // The sway, a little more on the carrier, out at the back, than on the roof.
      const loose = t < 0.01 ? 1 : t > 0.99 ? 0.6 : 0;
      base.rotation.set(sway.pitch * loose, 0, sway.roll * loose);
    });
    carrier.visible = fold > 0.001;
    carrier.scale.set(1, Math.max(0.001, ease(fold) ** 0.5), Math.max(0.001, ease(fold)));
    roof.visible = bars > 0.001;
    roof.scale.set(Math.max(0.001, ease(bars)), 1, 1);
  }

  /** Moves `value` towards `target` at `rate` a second, for `dt` seconds. */
  const toward = (value, target, rate, dt) => value + THREE.MathUtils.clamp(target - value, -rate * dt, rate * dt);

  /** Moves the parts on by `dt` seconds towards where they are to be; with no `dt`, puts them there at once. */
  function step(dt) {
    const up = busy && layout.roof && roofFree;
    const away = busy && !up;
    if (dt === undefined) {
      lift = up ? 1 : 0;
      hop.fill(up ? 1 : 0);
      aside.fill(away ? 1 : 0);
      fold = busy ? 0 : 1;
      bars = up ? 1 : 0;
      return;
    }
    const [grown, child] = [0, 1];
    const hopping = hopTime(layout.roof ? layout.roof.at[1] + OVER - places(child).onCarrier.y : 0);
    if (up) {
      // Both bikes are lifted off their trays and the carrier folds away under them at once, out
      // of the way of what comes onto the ball; the bars come out, and the child's bike goes up
      // onto the roof first and the grown-up's after it.
      bars = toward(bars, 1, 1 / BARS, dt);
      aside.forEach((a, i) => (aside[i] = toward(a, 0, 1 / ASIDE, dt)));
      lift = toward(lift, 1, 1 / LIFTING, dt);
      if (lift > 0.6) fold = toward(fold, 0, 1 / FOLD, dt);
      if (lift >= 1) {
        hop[child] = toward(hop[child], 1, 1 / hopping, dt);
        if (hop[child] > LEAD) hop[grown] = toward(hop[grown], 1, 1 / hopping, dt);
      }
    } else if (away) {
      // With nowhere to go, they step aside where they are, the child's first, and the carrier folds away.
      aside[child] = toward(aside[child], 1, 1 / ASIDE, dt);
      if (aside[child] > 0.15) aside[grown] = toward(aside[grown], 1, 1 / ASIDE, dt);
      if (Math.min(...aside) > 0.5) fold = toward(fold, 0, 1 / FOLD, dt);
      if (Math.min(...aside) >= 1) bars = toward(bars, 0, 1 / BARS, dt);
    } else {
      // The carrier unfolds first, then the grown-up's bike comes down and the child's after it,
      // or they step back, and they settle into their trays; the bars go once both are off them.
      fold = toward(fold, 1, 1 / FOLD, dt);
      if (fold > 0.9) {
        hop[grown] = toward(hop[grown], 0, 1 / hopping, dt);
        if (hop[grown] < 1 - LEAD) hop[child] = toward(hop[child], 0, 1 / hopping, dt);
        aside[grown] = toward(aside[grown], 0, 1 / ASIDE, dt);
        if (aside[grown] < 0.85) aside[child] = toward(aside[child], 0, 1 / ASIDE, dt);
      }
      if (Math.max(...hop) <= 0) lift = toward(lift, 0, 1 / LIFTING, dt);
      if (Math.max(...hop) < 0.6) bars = toward(bars, 0, 1 / BARS, dt);
    }
  }

  /** The sway: a damped spring each way, pushed by the car speeding up, braking, turning and bumps. */
  function swing(dt, { speed = 0, yawRate = 0, impact = 0 } = {}) {
    const pushed = sway.ready ? (speed - sway.speed) / dt : 0;
    sway.ready = true;
    sway.speed = speed;
    const struck = sway.impact;
    sway.impact = impact;
    sway.accel += (THREE.MathUtils.clamp(pushed, -8, 8) - sway.accel) * (1 - Math.exp(-5 * dt));
    if (impact > 0.6 && impact > struck) sway.pitchSpeed += Math.min(impact, 5) * 0.025;
    const pitchTo = THREE.MathUtils.clamp(0.0018 * sway.accel, -0.012, 0.012);
    const rollTo = THREE.MathUtils.clamp(-0.0015 * THREE.MathUtils.clamp(yawRate, -1, 1) * speed, -0.012, 0.012);
    const steps = Math.ceil(dt / 0.01);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      sway.pitchSpeed += (-160 * (sway.pitch - pitchTo) - 14 * sway.pitchSpeed) * h;
      sway.pitch += sway.pitchSpeed * h;
      sway.rollSpeed += (-160 * (sway.roll - rollTo) - 14 * sway.rollSpeed) * h;
      sway.roll += sway.rollSpeed * h;
    }
    const most = 0.02;
    sway.pitch = THREE.MathUtils.clamp(sway.pitch, -most, most);
    sway.roll = THREE.MathUtils.clamp(sway.roll, -most, most);
  }

  return {
    root,
    /**
     * Fits them to the vehicle called `name`, with its `spec` and its body (`shell`, as built), and
     * shows them if `on`. `roof` says whether its roof is free for them (not with the roof tent on it),
     * and `skip` lists what of the body isn't measured (the tent and the luggage). They go straight
     * to where they are to be.
     */
    fit(name, spec, shell, { on, roof, skip = [] }) {
      if (!layouts.has(name)) layouts.set(name, bikeLayout(name, spec, shell, skip));
      layout = layouts.get(name);
      shown = on && Boolean(layout);
      roofFree = roof;
      root.visible = shown;
      if (!shown) return;
      if (!built) build();
      fitParts(name);
      step();
      pose();
    },
    /** Whether something is on the car's tow ball or its back, or about to be, which they make room for. */
    clear(now) {
      busy = now;
    },
    /** Moves them on by `dt` seconds, swaying with `motion` ({ speed, yawRate, impact }, see createFlag). */
    update(dt, motion) {
      if (!shown || dt <= 0) return;
      step(dt);
      swing(dt, motion);
      pose();
    },
    /** Whether the roof bars are out (any part of the way), so what else rides on the roof makes way. */
    get onRoof() {
      return shown && bars > 0;
    },
    /** How far behind the car's middle the carrier reaches, and half its width, while it is out; null otherwise. */
    get rack() {
      return shown && fold > 0.5 ? { back: layout.carrier.back, half: layout.carrier.half } : null;
    },
    /** Where they are, for the tests: the carrier out (0 to 1), the roof bars out, each bike's hop to the roof and step aside. */
    get state() {
      return { shown, fold, bars, hop: [...hop], aside: [...aside], layout };
    },
    /** The bikes' and the carrier's meshes, for the tests. */
    get parts() {
      return built ? { bikes: built.bikes.map(bike => bike.mesh), carrier: built.carrier, roof: built.roof } : null;
    },
  };
}
