// What the new town's landmarks share (see NEWTOWN in layout.js): its colours, the solid ground of
// each of its plots, and how to tell whether something more may stand at a spot without leaving a
// gap a car could be caught in.
import * as THREE from 'three';
import { segmentDistance } from '../../core/math.js';
import { bakeModel } from '../../vehicles/modelledtraveller.js';
import { NEWTOWN } from '../layout.js';

/** Fresh white render, a warmer white, pale grey render, and the dark grey of window frames and flat roofs' edges. */
export const RENDER = '#eeebe2';
export const RENDER_WARM = '#ebe2cf';
export const RENDER_GREY = '#c9c8c2';
export const FRAME = '#4a4f55';
export const ROOF = '#53585c';
/** Orange clay tiles, and larch boards, as the new houses have here and there. */
export const TILES = '#c2643c';
export const LARCH = '#b98b5c';
/** The red clay blocks the new walls are laid in, and their mortar. */
export const BLOCK = '#b8583c';
export const BLOCK_DARK = '#9e4a33';
export const CONCRETE = '#b9b6ad';
export const HEDGE = '#4f6b38';
export const HI_VIS = '#d6e04a';
export const HI_VIS_ORANGE = '#e5893a';
/** The grey of new paving and of kerbs. */
export const PAVING = '#bdb8ac';
export const KERB = '#d3d0c6';

/** The level the town is built at. */
export const LEVEL = NEWTOWN.level;

/** The plots taken up wholly by what is on them: houses and their gardens, flats, and the building sites. */
const WHOLE = new Set([
  'house',
  'flats',
  'terrace',
  'render',
  'shell',
  'walls',
  'slab',
  'yard',
  'dig',
  'pegged',
  'rising',
]);

/** A plot's solid ground as an obstacle: its whole box, from the edge of the pavement to its back. */
export function plotSolid(plot) {
  const centre = NEWTOWN.plotFrame(plot)(0, -plot.depth / 2);
  return { ...centre, halfX: plot.width / 2, halfZ: plot.depth / 2, rotation: plot.rotation, radius: 0 };
}

/** A box { x0, x1, z0, z1 } in the world's frame as an obstacle. */
export const boxSolid = ({ x0, x1, z0, z1 }) => ({
  x: (x0 + x1) / 2,
  z: (z0 + z1) / 2,
  halfX: (x1 - x0) / 2,
  halfZ: (z1 - z0) / 2,
  rotation: 0,
  radius: 0,
});

/** The plots taken up wholly, each with its obstacle. */
export const WHOLE_PLOTS = NEWTOWN.plots
  .filter(plot => WHOLE.has(plot.kind))
  .map(plot => ({ plot, solid: plotSolid(plot) }));

/**
 * Groups of parked cars in a row, nose to a wall: `count` of them `spacing` apart from (x0, z0)
 * along (dx, dz), each `length` long and `width` wide, turned by `rotation` (a frame's), split into
 * groups of `group` with two spaces between groups, so that no gap between them is narrow enough
 * to catch a car, and none where `skip(k)`. Each car is { x, z, rotation }; each group's solid box
 * is in `solids`.
 */
export function parkedRow({
  x0,
  z0,
  dx,
  dz,
  count,
  spacing,
  length,
  width = spacing - 0.6,
  rotation,
  group = count,
  skip = () => false,
}) {
  const cars = [];
  const solids = [];
  let run = [];
  const close = () => {
    if (!run.length) return;
    const [a, b] = [run[0], run.at(-1)];
    const along = Math.hypot(b.x - a.x, b.z - a.z) + width;
    solids.push({
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      halfX: Math.abs(dx) > 0.5 ? along / 2 : length / 2,
      halfZ: Math.abs(dx) > 0.5 ? length / 2 : along / 2,
      rotation: 0,
      radius: 0,
    });
    run = [];
  };
  for (let k = 0; k < count; k++) {
    if (skip(k)) {
      close();
      continue;
    }
    const car = { x: x0 + dx * spacing * (k + 0.5), z: z0 + dz * spacing * (k + 0.5), rotation, k };
    cars.push(car);
    run.push(car);
    if (run.length === group) {
      close();
      k += 2;
    }
  }
  close();
  return { cars, solids };
}

/** How far (x, z) is outside the solid `o`, edge to point: negative inside it. */
export function gapTo(o, x, z) {
  if ('halfX' in o) {
    const [cos, sin] = [Math.cos(o.rotation), Math.sin(o.rotation)];
    const [dx, dz] = [x - o.x, z - o.z];
    const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos];
    const [qx, qz] = [Math.abs(lx) - o.halfX, Math.abs(lz) - o.halfZ];
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - o.radius;
  }
  if ('ax' in o) return segmentDistance(x, z, o.ax, o.az, o.bx, o.bz).distance - o.radius;
  return Math.hypot(x - o.x, z - o.z) - o.radius;
}

/**
 * True if a round solid `radius` across at (x, z) leaves no gap between itself and any of `solids`
 * that a car could be caught in: it touches each, or stands well clear of it.
 */
export function roomy(x, z, radius, solids) {
  for (const o of solids) {
    const gap = gapTo(o, x, z) - radius;
    if (gap >= 1 && gap <= 5.6) return false;
  }
  return true;
}

/**
 * Bakes a vehicle's model (see traffic.js) standing still into `parts`: its body and its wheels,
 * at (x, y, z) turned to `heading` (as createVehicle's root is), so a car parked for good costs no
 * mesh of its own.
 */
export function bakeCar(parts, model, { x, y, z, heading }) {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading),
    new THREE.Vector3(1, 1, 1),
  );
  bakeModel(parts, model, matrix);
}
