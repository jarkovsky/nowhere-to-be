// The harbour on the east coast and the sea round it (see HARBOUR, SEA and coastAt in layout.js):
// the sea itself, out past the edge of the world to the haze; the quays' concrete walls with a
// timber rail at bumper height along every edge; the dry dock's stepped sides, the parapet along
// its ramp and its gates; the slipway with its rails; the breakwater's rock and the low walls along
// its road; the rails the cranes run on; the container stacks; the ferry quay; the petrol station's
// pump; and what lies flat on the quays (see quayground.js). The ships, the cranes, most of what
// stands about on the quays (see quaystores.js), the buildings and the ferry that sails to the island are not built here.
import * as THREE from 'three';
import { createRandom, lerp } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { HARBOUR, HARBOUR_QUAY, PUMPS, SEA, coastAt } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, flatMaterial } from '../build.js';
import { WATER_MIRROR, reflectSky } from '../reflection.js';
import { harbourRoadSlices } from '../scenery.js';
import { standPump } from '../pumps.js';
import { BOX, CONTAINERS, containerBlockSlices, hideInner } from './containers.js';
import { framer } from './frame.js';
import { ferryQuay } from './fjord.js';
import { quayGroundSlices } from './quayground.js';
import { hangOnWall, layChain, layRail } from './quayline.js';
import { standMasts } from './quaystores.js';

const CONCRETE = '#a9a69c';
const COPING = '#bdb9ae';
const STEEL = '#5b6266';
const RUST = '#7a5a46';
const ROCK = ['#5f6061', '#6b6b68', '#56585a', '#74716b'];
/** Further from the camera than this, in metres, a block of containers is drawn with plain walls. */
const BLOCK_FAR = 75;

/** How far in from a quay's edge the line that holds a car runs, with whatever stands along it. */
const KERB_IN = 0.4;
/** How wide the timber rail along the harbour's quays is. */
const RAIL_WIDE = 0.3;

/**
 * The sea: one flat sheet at its level from the shore out far beyond the edge of the world, so the
 * haze closes over it before its edge or the ground's could show. Along the harbour it starts at
 * the quays' faces; elsewhere well up under the cliffs, which hide its edge. The dry dock is kept
 * out of it by its gates.
 */
export function buildSea(group) {
  const FAR = 9000;
  const edge = z => {
    if (z > -416.5 && z < 352) return HARBOUR.shoreAt(z) + (HARBOUR.dock.within(HARBOUR.front, z) ? 0.3 : 0.05);
    return coastAt(z) - 30;
  };
  const zs = [];
  for (let z = -2600; z <= 2600; z += z > -440 && z < 380 ? 2 : 10) zs.push(z);
  // The corners of the quays exactly, so the sheet starts square at each.
  for (const z of [-416.5, HARBOUR.dock.z0, HARBOUR.dock.z1, HARBOUR.containers.z1, HARBOUR.fish.z1, 352]) {
    zs.push(z - 0.01, z + 0.01);
  }
  zs.sort((a, b) => a - b);
  // From the far north-east corner west to the shore, down the shore to the far south and back
  // east. The shape is drawn in X and -Z, as it is turned to lie flat.
  const outline = new THREE.Shape();
  outline.moveTo(FAR, FAR);
  outline.lineTo(edge(-FAR), FAR);
  for (const z of zs) outline.lineTo(edge(z), -z);
  outline.lineTo(edge(FAR), -FAR);
  outline.lineTo(FAR, -FAR);
  const geometry = new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2);
  const material = reflectSky(flatMaterial('#3f8ea6', { emissive: '#1d5560', emissiveIntensity: 0.22 }), WATER_MIRROR);
  const sea = new THREE.Mesh(geometry, material);
  sea.position.y = SEA.level;
  sea.receiveShadow = true;
  group.add(sea);
}

/** Which way is out to the water from the edge `a` to `b`: the side the ground falls away to. */
function waterSide({ a, b }) {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const [dx, dz] = [(b.x - a.x) / length, (b.z - a.z) / length];
  const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  const side = terrainHeight(mid.x + dz * 3, mid.z - dx * 3) < terrainHeight(mid.x - dz * 3, mid.z + dx * 3) ? 1 : -1;
  return { x: dz * side, z: -dx * side };
}

/**
 * Where the line `inset` in from an edge on the quay (`n` its way out to the water) meets the line
 * as far in from another edge (`others`, each with its own `n`) that ends where it does, at `end`,
 * and turns away from it there; null if none does.
 */
function meeting(end, n, others, inset) {
  for (const other of others) {
    const m = other.n;
    if (
      Math.hypot(other.a.x - end.x, other.a.z - end.z) > 0.5 &&
      Math.hypot(other.b.x - end.x, other.b.z - end.z) > 0.5
    )
      continue;
    // From the end of this line, along it, to where it crosses the other.
    const [dx, dz] = [-n.z, n.x];
    const across = dx * m.x + dz * m.z;
    if (Math.abs(across) < 0.1) continue;
    const t = (inset * (n.x * m.x + n.z * m.z - 1)) / across;
    return { x: end.x - n.x * inset + dx * t, z: end.z - n.z * inset + dz * t };
  }
  return null;
}

/**
 * The walls along quay edges (HARBOUR.edges or ISLAND.edges): along each a concrete face from below
 * the water, or from the floor of the dock, up to the quay, and a coping along its top. A little in
 * from it the car is held by a solid line, and something that looks as if it would hold a car stands
 * along it: on the harbour's working quays a heavy timber rail on concrete blocks at bumper height
 * (`guard` 'rail'), on the island's quays stout posts with a chain hung between them ('chain'). The
 * side the ground falls away to is the water's. Where `ships` tie up, tyres and ladders hang on the wall.
 */
export const quayEdges = (...args) => runToEnd(quayEdgesSlices(...args));

/** The same, a slice at a time (see core/slices.js). */
export function* quayEdgesSlices(parts, obstacles, edges, { top = SEA.quay, guard = 'rail', ships = false } = {}) {
  const posts = new Set();
  // The dry dock's ramp has a wall of its own (see dryDock).
  const along = edges.filter(({ kind }) => kind !== 'ramp').map(edge => ({ ...edge, n: waterSide(edge) }));
  for (const edge of along) {
    const { a, b, n } = edge;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const [dx, dz] = [(b.x - a.x) / length, (b.z - a.z) / length];
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    // Which side is the water's, and how far down the wall goes there.
    const [nx, nz] = [n.x, n.z];
    let low = top;
    for (let t = 0; t <= 1; t += 0.1) {
      low = Math.min(low, terrainHeight(lerp(a.x, b.x, t) + nx * 3, lerp(a.z, b.z, t) + nz * 3));
      yield 'breakwater';
    }
    const bottom = low - 1.5;
    const ry = Math.atan2(dx, dz);
    // The wall: a metre thick, out over the foot of the bank under it.
    const wall = { x: mid.x + nx * 0.2, z: mid.z + nz * 0.2 };
    parts.box(1, top + 0.02 - bottom, length, CONCRETE, { x: wall.x, y: (top + 0.02 + bottom) / 2, z: wall.z, ry });
    parts.box(1.1, 0.12, length, COPING, { x: wall.x, y: top + 0.06, z: wall.z, ry });
    // The line that holds the car.
    obstacles.push({
      ax: a.x - nx * KERB_IN,
      az: a.z - nz * KERB_IN,
      bx: b.x - nx * KERB_IN,
      bz: b.z - nz * KERB_IN,
      radius: 0.3,
      base: top - 2,
    });
    // What stands along it runs on round a corner to meet what stands along the next edge.
    const others = along.filter(other => other !== edge);
    const from = meeting(a, n, others, KERB_IN) ?? { x: a.x - nx * KERB_IN, z: a.z - nz * KERB_IN };
    const to = meeting(b, n, others, KERB_IN) ?? { x: b.x - nx * KERB_IN, z: b.z - nz * KERB_IN };
    if (guard === 'chain') layChain(parts, { ...from, y: top }, { ...to, y: top }, posts);
    else railAlong(parts, from, to, top);
    if (ships && edge.kind === 'quay' && length > 30) hangOnWall(parts, edge, top);
  }
}

/** The timber rail from `from` to `to` at the height `top`, its ends a little past both. */
function railAlong(parts, from, to, top, ends = [true, true]) {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const [ux, uz] = [(to.x - from.x) / length, (to.z - from.z) / length];
  // Past each end by half its width, so two rails meeting at a corner close it.
  const [back, on] = ends.map(end => (end ? RAIL_WIDE / 2 : 0));
  layRail(
    parts,
    { x: from.x - ux * back, y: top, z: from.z - uz * back },
    { x: to.x + ux * on, y: top, z: to.z + uz * on },
  );
}

/**
 * Either side of a ferry quay's ramp the line along the quay's edge runs on down to the ramp's
 * girder, so no slot is left between them, with the rail or the chain along it.
 */
export function rampKerbs(parts, obstacles, spec, { top = SEA.quay, guard = 'rail' } = {}) {
  const { local } = framer(spec, top);
  for (const side of [-1, 1]) {
    const [a, b] = [local(side * 5.4, -KERB_IN), local(side * (spec.width / 2 + 0.15), spec.from - 0.4)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.3, base: top - 2 });
    // Down to the abutment the ramp rests on, a little below the quay, beside the girder.
    const foot = Math.max(spec.low - 0.12, Math.min(top, terrainHeight(b.x, b.z)));
    const [head, end] = [
      { ...a, y: top },
      { ...b, y: foot },
    ];
    if (guard === 'chain') layChain(parts, head, end);
    else layRail(parts, head, end);
  }
}

/** Keeps the car out of everything between two places along X and two along Z, and 0.3 m round it. */
function solid(obstacles, [xa, xb], [za, zb]) {
  const [halfX, halfZ] = [(xb - xa) / 2, (zb - za) / 2];
  obstacles.push({ x: xa + halfX, z: za + halfZ, halfX, halfZ, rotation: 0, radius: 0.3 });
}

/** The dry dock: steps down its north side and its head, the parapet along its ramp, the wall on the ramp's far side with the rail on the quay behind it, and the gates. */
function dryDock(parts, obstacles) {
  const { dock, front } = HARBOUR;
  const { x0, x1, z0, z1, floorZ0, floorZ1, rampZ0, rampZ1, rampTo, floor, top } = dock;
  const STEPS = 5;
  const rise = (top - floor) / STEPS;
  // The north side, stepping down from the coping to the floor.
  const deep = (floorZ0 - z0) / STEPS;
  for (let k = 0; k < STEPS; k++) {
    const y = top - rise * (k + 1);
    const zFrom = z0 + deep * k;
    parts.box(x1 - x0, y - floor + 0.02, floorZ0 - zFrom, CONCRETE, {
      x: (x0 + x1) / 2,
      y: (y + floor) / 2 + 0.01,
      z: (zFrom + floorZ0) / 2,
    });
  }
  // The head, stepping down the same way across the end of the floor.
  const head = 4.9;
  for (let k = 0; k < STEPS; k++) {
    const y = top - rise * (k + 1);
    const xFrom = x0 + 0.01 + (head / STEPS) * k;
    parts.box(x0 + head - xFrom, y - floor + 0.03, rampZ0 - 0.3 - z0, CONCRETE, {
      x: (xFrom + x0 + head) / 2,
      y: (y + floor) / 2 + 0.015,
      z: (z0 + rampZ0 - 0.3) / 2,
    });
  }
  // The floor's two lines of keel blocks are the ship's (not built here); the floor itself is the
  // ground. The steps are solid, from the quay to their foot: a car is never on them.
  solid(obstacles, [x0 + 0.3, x1 - 0.4], [z0 + 0.3, floorZ0 + 0.3]);
  solid(obstacles, [x0 + 0.3, x0 + head], [z0 + 0.3, floorZ1 - 0.6]);
  // The parapet between the ramp and the floor: a solid wall standing on the floor, its top a metre
  // above the ramp beside it, ending in a square post where the ramp reaches the floor.
  const parapet = { z0: floorZ1 - 0.3, z1: rampZ0 - 0.32 };
  const pieces = 24;
  for (let k = 0; k < pieces; k++) {
    const [xa, xb] = [lerp(x0, rampTo, k / pieces), lerp(x0, rampTo, (k + 1) / pieces)];
    const y = dock.rampHeight((xa + xb) / 2) + 1;
    parts.box(xb - xa + 0.02, y - floor, parapet.z1 - parapet.z0, CONCRETE, {
      x: (xa + xb) / 2,
      y: (y + floor) / 2,
      z: (parapet.z0 + parapet.z1) / 2,
    });
  }
  parts.box(0.6, 1.2, parapet.z1 - parapet.z0 + 0.2, COPING, {
    x: rampTo,
    y: floor + 0.6,
    z: (parapet.z0 + parapet.z1) / 2,
  });
  obstacles.push({
    x: (x0 + rampTo) / 2,
    z: (parapet.z0 + parapet.z1) / 2,
    halfX: (rampTo - x0) / 2,
    halfZ: (parapet.z1 - parapet.z0) / 2,
    rotation: 0,
    radius: 0.05,
  });
  // The wall on the ramp's south side, holding up the quay, and the rail along its top.
  const southFace = rampZ1 + 0.2;
  for (let k = 0; k < pieces; k++) {
    const [xa, xb] = [lerp(x0, x1, k / pieces), lerp(x0, x1, (k + 1) / pieces)];
    const y = dock.rampHeight((xa + xb) / 2);
    parts.box(xb - xa + 0.02, top + 0.02 - y + 0.5, z1 - southFace, CONCRETE, {
      x: (xa + xb) / 2,
      y: (top + 0.02 + y - 0.5) / 2,
      z: (southFace + z1) / 2,
    });
  }
  // The quay ends at `z1`, where the ground under the wall falls away: the rail stands there, up to the gates, and round
  // the head of the ramp. The wall is solid from there to its face.
  const [head0, face, edge] = [x0 - KERB_IN, southFace + 0.25, z1 + 0.05];
  railAlong(parts, { x: head0, z: edge }, { x: x1 - 2, z: edge }, top, [true, false]);
  railAlong(parts, { x: head0, z: face }, { x: head0, z: edge - RAIL_WIDE / 2 }, top, [true, false]);
  solid(obstacles, [head0, x1], [face, edge]);
  // The gates at the sea end: a steel caisson, its top level with the quays, which keeps the sea out.
  // It stands a hair out of the walls and clear of them, so that no two faces lie in one plane.
  parts.box(1.6, top + 0.3 - (floor - 1), z1 - z0 - 0.02, STEEL, {
    x: front - 0.77,
    y: (top + 0.3 + floor - 1) / 2,
    z: (z0 + z1) / 2,
  });
  parts.box(1.8, 0.25, z1 - z0 + 0.4, RUST, { x: front - 0.8, y: top + 0.42, z: (z0 + z1) / 2 });
  obstacles.push({ ax: front - 0.8, az: z0 - 0.4, bx: front - 0.8, bz: z1 + 0.4, radius: 0.85 });
}

/** The slipway: concrete between its walls, with two rails down it for the cradle, and the gantry crane's rails either side. */
function slipway(parts) {
  const { slipway: way, front } = HARBOUR;
  const steps = 30;
  for (const z of [way.z0 + 12, way.z1 - 12]) {
    for (let k = 0; k < steps; k++) {
      const [xa, xb] = [lerp(way.x0 + 4, front, k / steps), lerp(way.x0 + 4, front, (k + 1) / steps)];
      parts.beam({ x: xa, y: way.height(xa), z }, { x: xb, y: way.height(xb), z }, 0.3, STEEL, 0.16);
    }
  }
  for (const { from, to } of way.rails) craneRail(parts, from, to);
}

/** A crane's rail: a steel rail on a concrete strip, flush with the quay. */
function craneRail(parts, from, to) {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const ry = Math.atan2(to.x - from.x, to.z - from.z);
  const mid = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
  parts.box(1.2, 0.08, length, COPING, { ...mid, y: SEA.quay + 0.04, ry });
  parts.box(0.16, 0.12, length, STEEL, { ...mid, y: SEA.quay + 0.08, ry });
}

/**
 * The breakwater: rough rock down both its sides into the sea and round its head, and a low wall
 * along each side of its road out to the head and round it.
 */
function* breakwater(parts, obstacles) {
  const { breakwater: path, mole } = HARBOUR;
  const random = createRandom(7311);
  const rock = new THREE.DodecahedronGeometry(1, 0);
  const end = path.at(path.length);
  const from = mole.from + 2;
  let laid = 0;
  // The rock, tipped along the waterline either side and round the head.
  for (let s = from; s < path.length; s += 2.6) {
    for (const side of [-1, 1]) {
      const p = path.offset(s, side * (mole.half + 3.4 + random() * 1.2));
      const size = 1.3 + random() * 0.9;
      parts.add(rock, ROCK[Math.floor(random() * ROCK.length)], {
        x: p.x,
        y: SEA.level + 0.4 + random() * 0.6,
        z: p.z,
        sx: size * 1.3,
        sy: size * 0.8,
        sz: size,
        ry: random() * Math.PI,
        rx: random() * 0.5,
      });
    }
    if (++laid % 20 === 0) yield 'breakwater';
  }
  yield 'breakwater';
  for (let a = 0; a < Math.PI * 2; a += 0.22) {
    const r = mole.head + 3.4 + random() * 1.2;
    const size = 1.4 + random() * 0.9;
    parts.add(rock, ROCK[Math.floor(random() * ROCK.length)], {
      x: end.x + Math.cos(a) * r,
      y: SEA.level + 0.4 + random() * 0.6,
      z: end.z + Math.sin(a) * r,
      sx: size * 1.3,
      sy: size * 0.8,
      sz: size,
      ry: random() * Math.PI,
    });
  }
  yield 'breakwater';
  // The walls along the road, from the rails along the quay's edge, where it leaves the quay, to
  // the head, and round the head but for the way on to it.
  const wall = mole.half - 0.4;
  const height = 0.8;
  // Its foot goes down into the bank, which falls away under its outer edge.
  const sunk = { side: 0.5, head: 1.6 };
  for (const side of [-1, 1]) {
    let previous = null;
    const stops = [];
    const last = path.length - mole.head + 2;
    for (let s = mole.from - 0.4; s < last - 1; s += 4) stops.push(s);
    stops.push(last);
    for (const s of stops) {
      const p = path.offset(s, side * wall);
      p.y = terrainHeight(p.x, p.z);
      if (previous) {
        parts.beam(
          { x: previous.x, y: previous.y + (height - sunk.side) / 2, z: previous.z },
          { x: p.x, y: p.y + (height - sunk.side) / 2, z: p.z },
          0.5,
          COPING,
          height + sunk.side,
        );
        obstacles.push({ ax: previous.x, az: previous.z, bx: p.x, bz: p.z, radius: 0.3 });
      }
      previous = p;
    }
    yield 'breakwater';
  }
  // Round the head, from one side's wall to the other's.
  const into = Math.atan2(-end.dz, -end.dx);
  const gap = Math.asin(Math.min(1, wall / (mole.head - 0.4)));
  let last = null;
  const arc = Math.PI * 2 - gap * 2;
  const pieces = 26;
  for (let k = 0; k <= pieces; k++) {
    const a = into + gap + (arc * k) / pieces;
    const p = { x: end.x + Math.cos(a) * (mole.head - 0.4), z: end.z + Math.sin(a) * (mole.head - 0.4) };
    if (last) {
      const y = mole.level + (height - sunk.head) / 2;
      parts.beam({ ...last, y }, { ...p, y }, 0.5, COPING, height + sunk.head);
      obstacles.push({ ax: last.x, az: last.z, bx: p.x, bz: p.z, radius: 0.3 });
    }
    last = p;
  }
}

/**
 * The container stacks: rows of boxes four long and ten across in each block, stacked one to four
 * high, each block solid.
 */
function* containers(group, obstacles) {
  const random = createRandom(9047);
  const [{ width, height }, length] = [BOX, 11.6];
  for (const stack of HARBOUR.containers.stacks) {
    const across = Math.round((stack.halfX * 2) / (width + 0.06));
    const along = Math.round((stack.halfZ * 2) / (length + 0.4));
    const boxes = [];
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < along; j++) {
        const tiers = 1 + Math.floor(random() * 4);
        const x = stack.x - stack.halfX + (i + 0.5) * (width + 0.06);
        const z = stack.z - stack.halfZ + (j + 0.5) * (length + 0.4);
        for (let t = 0; t < tiers; t++) {
          const color = CONTAINERS[Math.floor(random() * CONTAINERS.length)];
          boxes.push({
            x,
            y: SEA.quay + height * (t + 0.5),
            z,
            length,
            color,
            doors: (i + j) % 3 ? 1 : -1,
            key: [i, j, t],
          });
        }
      }
    }
    group.add(
      yield* containerBlockSlices(
        hideInner(boxes, box => box.key),
        BLOCK_FAR,
      ),
    );
    yield 'containers';
    obstacles.push({ x: stack.x, z: stack.z, halfX: stack.halfX, halfZ: stack.halfZ, rotation: 0, radius: 0.1 });
  }
}

/** The petrol station's pump on its island, as the other stations have, beside the bay the car stops in. */
function pump(parts, obstacles) {
  const entry = PUMPS.find(({ id }) => id === 'harbour garage');
  const { at, local } = framer(entry.frame);
  const { x, z } = entry.pump;
  parts.box(6.4, 0.2, 1.3, '#cfcabb', at(x + 0.1, 0.1, z));
  standPump(parts, at(x, 0, z));
  const p = local(x, z);
  obstacles.push({ x: p.x, z: p.z, halfX: 3.2, halfZ: 0.65, rotation: entry.frame.rotation, radius: 0.1 });
}

/** Builds it all at once (see harbourSlices). */
export const buildHarbour = (group, obstacles) => runToEnd(harbourSlices(group, obstacles));

/**
 * Everything of the harbour built here (see the top of this file), into `group`, with its solid parts added to `obstacles`.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* harbourSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  yield* quayEdgesSlices(parts, obstacles, HARBOUR.edges, { ships: true });
  yield 'edges';
  rampKerbs(parts, obstacles, HARBOUR_QUAY);
  yield 'ramps';
  dryDock(parts, obstacles);
  yield 'dock';
  slipway(parts);
  yield 'slipway';
  for (const { from, to } of HARBOUR.containers.rails) craneRail(parts, from, to);
  yield 'rails';
  yield* breakwater(parts, obstacles);
  yield 'breakwater';
  yield* containers(group, obstacles);
  yield 'containers';
  pump(parts, obstacles);
  ferryQuay(parts, obstacles, HARBOUR_QUAY);
  standMasts(parts, obstacles);
  yield 'ferry';
  group.add(parts.mesh());
  yield 'quays';
  group.add(yield* harbourRoadSlices());
  yield 'roads';
  group.add(yield* quayGroundSlices());
}
