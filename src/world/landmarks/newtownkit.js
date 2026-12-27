// What the new town's landmarks share (see NEWTOWN in layout.js): its colours, the solid ground of
// each of its plots, and how to tell whether something more may stand at a spot without leaving a
// gap a car could be caught in.
import * as THREE from 'three';
import { segmentDistance } from '../../core/math.js';
import { bakeModel } from '../../vehicles/modelledtraveller.js';
import { NEWTOWN } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { Faces } from './house.js';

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
export const LAWN = '#86a24f';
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
 * A person facing +Z standing on y = 0, as the footfolk are, in everyday clothes: no hat, hair
 * instead, and without the right arm (`arms: 'left'`) for one of its own, as person's.
 */
export function resident({ jacket, trousers = '#3d4654', hair = '#5a4332', s = 1, arms = 'both' }) {
  const parts = new PartsBuilder({ bevel: 0.05 });
  for (const side of [-1, 1]) parts.box(0.22, 0.8, 0.26, trousers, { x: side * 0.14, y: 0.4 });
  parts.box(0.56, 0.7, 0.32, jacket, { y: 1.15 });
  parts.box(0.3, 0.3, 0.3, '#dcae86', { y: 1.67 });
  parts.box(0.34, 0.12, 0.34, hair, { y: 1.86 });
  parts.box(0.34, 0.2, 0.08, hair, { y: 1.75, z: -0.14 });
  for (const side of arms === 'left' ? [-1] : [-1, 1]) parts.box(0.16, 0.66, 0.16, jacket, { x: side * 0.37, y: 1.12 });
  if (s !== 1) {
    const geometry = parts.geometry().scale(s, s, s);
    const scaled = new PartsBuilder();
    scaled.parts.push(geometry);
    return scaled;
  }
  return parts;
}

/** A unit box's geometry, for the many small things built of boxes. */
export const UNIT = new THREE.BoxGeometry(1, 1, 1);

/** The family cars by kind: a hatchback, an estate and a small off-roader, in metres from the middle, front at -Z. */
const FAMILY = [
  {
    half: 2.02,
    wheels: [-1.28, 1.3],
    radius: 0.32,
    sill: 0.26,
    bonnet: 0.86,
    belt: 0.95,
    roof: 1.47,
    cowl: -0.86,
    screen: -0.12,
    end: 1.44,
    tail: 1.92,
  },
  {
    half: 2.3,
    wheels: [-1.4, 1.38],
    radius: 0.33,
    sill: 0.26,
    bonnet: 0.86,
    belt: 0.95,
    roof: 1.47,
    cowl: -0.92,
    screen: -0.16,
    end: 1.86,
    tail: 2.22,
  },
  {
    half: 2.2,
    wheels: [-1.36, 1.34],
    radius: 0.38,
    sill: 0.36,
    bonnet: 1.02,
    belt: 1.1,
    roof: 1.68,
    cowl: -0.96,
    screen: -0.34,
    end: 1.78,
    tail: 2.12,
  },
];
const [CAR_GLASS, CAR_DARK] = ['#39464d', '#2b2e31'];
/** Half as wide as a family car's body is, at the glass' foot and at its roof. */
const [WIDE, WAIST, ROOF_WIDE] = [0.89, 0.8, 0.62];

/** The body of a family car in `paint`, as one shape with colours of its own: its flanks cut out over the wheels, glass that leans in under the roof. */
function familyBody(paint, { half, wheels, radius, sill, bonnet, belt, roof, cowl, screen, end, tail }) {
  const faces = new Faces();
  const arch = middle => {
    const r = radius + 0.09;
    // From the front of the wheel over it to the back, seen from the car's right.
    return [0, 1, 2, 3, 4].map(k => {
      const a = Math.PI - (k / 4) * Math.PI;
      return [middle + Math.cos(a) * r, k % 4 ? radius + Math.sin(a) * r : sill];
    });
  };
  const outline = [
    [-half + 0.1, sill],
    ...arch(wheels[0]),
    ...arch(wheels[1]),
    [half - 0.08, sill + 0.06],
    [half, sill + 0.3],
    [half - 0.02, belt - 0.12],
    [tail - 0.02, belt],
    [cowl, belt],
    [-half + 0.16, bonnet - 0.1],
    [-half, bonnet - 0.24],
    [-half, sill + 0.18],
  ];
  const dim = y => Math.min(1, 0.72 + (y - sill) * 0.75);
  const vectors = outline.map(([z, y]) => new THREE.Vector2(z, y));
  const flank = THREE.ShapeUtils.triangulateShape(vectors, []);
  // The top of the flanks leans in a little, towards the glass.
  const wide = y => (y > belt - 0.04 ? WAIST + 0.03 : y > belt - 0.2 ? WIDE - 0.03 : WIDE);
  const at = (side, [z, y]) => [side * wide(y), y, z, dim(y)];
  for (const side of [-1, 1])
    for (const t of flank)
      faces.face(
        t.map(i => at(side, outline[i])),
        [side, 0, 0],
        paint,
      );
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    // The outline runs round so that this points out of it.
    const out = [0, -(q[0] - p[0]), q[1] - p[1]];
    faces.face(
      [at(-1, p), at(1, p), at(1, q), at(-1, q)],
      out,
      p[1] < sill + 0.35 && q[1] < sill + 0.35 ? CAR_DARK : paint,
    );
  });
  // The glass all round under the roof, which is the paint again.
  const foot = [
    [-WAIST, cowl],
    [WAIST, cowl],
    [WAIST, tail - 0.04],
    [-WAIST, tail - 0.04],
  ].map(([x, z]) => [x, belt - 0.01, z, 0.85]);
  const ring = (y, w, front, rear) =>
    [
      [-w, front],
      [w, front],
      [w, rear],
      [-w, rear],
    ].map(([x, z]) => [x, y, z]);
  const [eave, lid] = [
    ring(roof - 0.09, ROOF_WIDE + 0.03, screen, end),
    ring(roof, ROOF_WIDE - 0.08, screen + 0.16, end - 0.12),
  ];
  const ways = [
    [0, 0.4, -1],
    [1, 0.3, 0],
    [0, 0.4, 1],
    [-1, 0.3, 0],
  ];
  faces.face(foot, [0, -1, 0], CAR_GLASS);
  ways.forEach((out, i) => {
    const j = (i + 1) % 4;
    faces.face([foot[i], foot[j], eave[j], eave[i]], out, CAR_GLASS);
    faces.face([eave[i], eave[j], lid[j], lid[i]], [out[0], 1, out[2]], paint);
  });
  faces.face(lid, [0, 1, 0], paint);
  // Laid on it, just clear: the pillars, the lamps, the grille, the plates.
  const lay = (corners, out, color) => faces.face(corners, out, color);
  const side = (s, t, z) => {
    // A point on the glass of a side, `t` of the way up it.
    const x = WAIST + (ROOF_WIDE + 0.03 - WAIST) * t + 0.014;
    return [s * x, belt + (roof - 0.09 - belt) * t, z];
  };
  for (const s of [-1, 1]) {
    for (const [low, high, w] of [
      [(cowl + tail) / 2 - 0.05, (screen + end) / 2 - 0.08, 0.1],
      [tail - 0.42, end - 0.3, 0.22],
    ])
      lay([side(s, 0, low), side(s, 0, low + w), side(s, 1, high + w), side(s, 1, high)], [s, 0.3, 0], paint);
    const [a, b] = [s * 0.42, s * 0.84];
    const nose = -half - 0.012;
    lay(
      [
        [a, bonnet - 0.4, nose],
        [b, bonnet - 0.4, nose],
        [b, bonnet - 0.26, nose],
        [a, bonnet - 0.26, nose],
      ],
      [0, 0, -1],
      '#e6e4da',
    );
    const back = half + 0.012;
    lay(
      [
        [s * 0.56, belt - 0.34, back],
        [b, belt - 0.34, back],
        [b, belt - 0.15, back - 0.012],
        [s * 0.56, belt - 0.15, back - 0.012],
      ],
      [0, 0, 1],
      '#a02a22',
    );
  }
  lay(
    [
      [-0.36, bonnet - 0.4, -half - 0.012],
      [0.36, bonnet - 0.4, -half - 0.012],
      [0.36, bonnet - 0.27, -half - 0.012],
      [-0.36, bonnet - 0.27, -half - 0.012],
    ],
    [0, 0, -1],
    CAR_DARK,
  );
  return faces.geometry();
}

const bodies = new Map();

/**
 * A family car parked in a drive, facing -Z as the traffic's models do: a hatchback, an estate or a
 * small off-roader (`kind` 0, 1 or 2), in `paint`. As a model ({ parts, wheelX, wheelZ, wheelRadius }).
 */
export function familyCar(paint, kind = 0) {
  const key = `${paint} ${kind}`;
  const { wheels, radius } = FAMILY[kind];
  if (!bodies.has(key)) bodies.set(key, new PartsBuilder().add(familyBody(paint, FAMILY[kind]), null));
  return { parts: bodies.get(key), wheelX: 0.77, wheelZ: wheels, wheelRadius: radius, plain: true };
}

/** A wheel one unit across its half and one wide, its axle along X, and the face of its rim on both sides. */
const WHEEL = new THREE.CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2);
const RIM = new THREE.CylinderGeometry(1, 1, 1, 8, 1).rotateZ(Math.PI / 2);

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
  if (model.wheelShapes) return bakeModel(parts, model, matrix);
  for (const part of model.parts.parts) parts.parts.push(part.clone().applyMatrix4(matrix));
  const pairs = () =>
    [-1, 1].flatMap(side =>
      model.wheelZ.map((z, i) => ({
        x: side * (model.wheelXs?.[i] ?? model.wheelX),
        z,
        radius: model.wheelRadii?.[i] ?? model.wheelRadius,
        width: model.wheelWidths?.[i] ?? 0.3,
      })),
    );
  for (const { x: wx, z: wz, radius: r, width } of model.wheelsAt ?? pairs()) {
    const at = new THREE.Matrix4().compose(
      new THREE.Vector3(wx, r, wz),
      new THREE.Quaternion(),
      new THREE.Vector3(width, r, r),
    );
    parts.add(WHEEL, '#26282a', matrix.clone().multiply(at));
    const hub = new THREE.Matrix4().compose(
      new THREE.Vector3(wx + Math.sign(wx) * 0.03, r, wz),
      new THREE.Quaternion(),
      new THREE.Vector3(width - 0.02, r * 0.55, r * 0.55),
    );
    parts.add(model.plain ? RIM : WHEEL, model.wheel?.hub ?? '#9a9d9f', matrix.clone().multiply(hub));
  }
}
