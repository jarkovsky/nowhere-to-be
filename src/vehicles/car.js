// The player's vehicles, built from boxes: the little off-roader and the others
// in the garage, among them a lorry with a trailer, a rally car and a racing car.
// They all drive the same way. Paint is a separate material so the colour can
// change; everything else on each vehicle is one merged mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PartsBuilder, flatMaterial, prism, profile, smoothColorMaterial } from '../world/build.js';
import { detailMap } from '../world/detail.js';
import { glowMaterial, lampGlow, setGlow } from '../world/glow.js';
import { shadowOnly } from '../world/shadows.js';
import { createLoadSpot } from './loads.js';
import { createBikes } from './bikes.js';
import { classic, dunebuggy, formula, gt, racingWheel } from './racers.js';
import {
  FLASHERS,
  cradleOf,
  glassMaterial,
  modelOf,
  modelled,
  modelledWheel,
  satinMaterial,
  satinPaint,
} from './modelled.js';
import { planOf } from './plan.js';
import { LAYER } from './shell.js';
import { SUV_WHEELS, buildSuv, onSuv } from './suv.js';

export const CAR_COLORS = {
  orange: '#d16b38',
  sage: '#72947d',
  blue: '#5f97ab',
  berry: '#ac6075',
  yellow: '#dfbb57',
  // Not in the garage: the two lorries waiting at the depot have paints of their own.
  navy: '#2f6cb3',
  red: '#c43b2e',
};

const CREAM = '#eee4c8';
const RUBBER = '#303a35';
const METAL = '#737e73';
const GLASS = '#4f6f73';
const CHROME = '#c9cdc6';
const DARK = '#2a2e33';

const WHEEL_RADIUS = 0.59;
/** How bright the brake and reversing lamps glow when on, and how long they take to come on or go out, in seconds. */
const BRAKE_GLOW = 1.4;
const REVERSE_GLOW = 1.2;
const LAMP_FADE = 0.1;
/** How far the headlamps' beam reaches, in metres, unless something closed stands just ahead. */
const LAMP_REACH = 70;
/** How far the edges of a vehicle's panels are bevelled. */
export const BEVEL = 0.05;
/** Paint with a soft sheen where it catches the sun, coloured by its corners, for the traffic. */
export const paintMaterial = new THREE.MeshPhongMaterial({
  vertexColors: true,
  flatShading: true,
  shininess: 28,
  specular: '#2a2722',
});

/** The parts of a wheel with a plain hub, an alloy one or a chunky tread (see createWheel), along Y. */
function plainWheel(parts, radius, width, hub, holes, lugs) {
  const rim = holes ? 0.62 : 0.5;
  if (lugs) {
    // A chunky tread: each half of the tyre is a polygon of `lugs` sides, one turned half a side
    // from the other, so the edges zig-zag across it like blocks.
    for (const side of [-1, 1]) {
      parts.add(new THREE.CylinderGeometry(radius, radius, width / 2, lugs), RUBBER, {
        y: (side * width) / 4,
        ry: side > 0 ? Math.PI / lugs : 0,
      });
    }
  } else parts.add(new THREE.CylinderGeometry(radius, radius, width, 12), RUBBER);
  parts
    .add(new THREE.CylinderGeometry(radius * rim, radius * rim, width + 0.02, 10), hub)
    .add(new THREE.CylinderGeometry(radius * 0.19, radius * 0.19, width + 0.04, 8), METAL);
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2;
    parts.add(new THREE.CylinderGeometry(radius * 0.09, radius * 0.09, width + 0.044, 6), DARK, {
      x: Math.cos(a) * radius * 0.4,
      z: Math.sin(a) * radius * 0.4,
    });
  }
}

/**
 * A wheel with a plain hub, or with `holes` an alloy one: a wider rim with a ring of holes round
 * it, or with `lugs` a tyre with a chunky tread, or with a `face` a racing car's (see racingWheel).
 * The tyre and the hub are one mesh, built along its own Y axis and turned on its side.
 */
export function createWheel(radius = WHEEL_RADIUS, width = 0.4, hub = CREAM, holes = 0, lugs = 0, face = null) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);
  const parts = new PartsBuilder();
  if (face) racingWheel(parts, radius, width, face);
  else plainWheel(parts, radius, width, hub, holes, lugs);
  const tire = parts.mesh();
  tire.rotation.z = Math.PI / 2;
  spin.add(tire);
  return { pivot, spin, tire, radius };
}

/** Flared arches over the wheels, standing well clear of the tyre so the suspension can move. */
function arches(painted, wheels) {
  for (const { x, z, radius } of wheels) {
    const flare = x * 0.945;
    const top = radius * 2 + 0.32;
    painted.box(0.44, 0.12, radius * 1.8, '#ffffff', { x: flare, y: top, z });
    for (const end of [-1, 1]) {
      painted.beam(
        { x: flare, y: top, z: z + end * radius * 0.85 },
        { x: flare, y: top - 0.48, z: z + end * (radius + 0.27) },
        0.44,
        '#ffffff',
        0.12,
      );
    }
  }
}

/** A top view, given as [x, z] corners in order round it, made solid from `bottom` up to `top`. */
export function plan(points, bottom, top) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  return new THREE.ExtrudeGeometry(shape, { depth: top - bottom, bevelEnabled: false })
    .rotateX(-Math.PI / 2)
    .translate(0, bottom, 0);
}

/**
 * A wheel arch cut up into the bottom edge of a side view, from behind the wheel to in front
 * of it: half a circle of `radius` round the middle of the wheel at rest, down to the `sill`.
 */
function archCut(wheel, radius, sill, steps = 6) {
  const { z } = wheel;
  const y = wheel.radius + 0.06;
  // Where the sill is above the wheel's middle, the arch starts where the circle meets it.
  const start = Math.asin(THREE.MathUtils.clamp((sill - y) / radius, 0, 1));
  const points = [];
  if (start === 0) points.push([z + radius, sill]);
  for (let i = 0; i <= steps; i++) {
    const a = start + (i / steps) * (Math.PI - 2 * start);
    points.push([z + Math.cos(a) * radius, y + Math.sin(a) * radius]);
  }
  if (start === 0) points.push([z - radius, sill]);
  return points;
}

/** A band round a wheel arch, from `inner` to `outer` out from the wheel's middle, down to `bottom`. */
function archBand(wheel, inner, outer, bottom) {
  return [...archCut(wheel, outer, bottom), ...archCut(wheel, inner, bottom).reverse()];
}

/**
 * A solid lofted through slices along it, front to back: each is [z, corners], the corners
 * [x, y] in order anticlockwise round it, as many in every slice. Corners that meet (where a
 * slice has no room for a rounded edge, say) leave out the faces that would have no size. The
 * sides that start at the corners numbered in `inside` are left out too: those against another
 * solid of another colour, where two faces in one place would flicker.
 */
export function loft(slices, inside = []) {
  const points = [];
  const add = (a, b, c) => {
    const apart = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 1e-6;
    if (apart(a, b) && apart(b, c) && apart(c, a)) points.push(a, b, c);
  };
  for (let s = 1; s < slices.length; s++) {
    const [z0, front] = slices[s - 1];
    const [z1, back] = slices[s];
    front.forEach(([x, y], i) => {
      if (inside.includes(i)) return;
      const j = (i + 1) % front.length;
      const a = [x, y, z0];
      const b = [front[j][0], front[j][1], z0];
      const c = [back[j][0], back[j][1], z1];
      add(a, b, c);
      add(a, c, [back[i][0], back[i][1], z1]);
    });
  }
  // The two ends, facing forward and back.
  for (const [z, corners, facing] of [
    [...slices[0], -1],
    [...slices.at(-1), 1],
  ]) {
    const outline = corners.filter(([x, y], i) => {
      const [px, py] = corners.at(i - 1);
      return Math.abs(x - px) + Math.abs(y - py) > 1e-6;
    });
    const faces = THREE.ShapeUtils.triangulateShape(
      outline.map(([x, y]) => new THREE.Vector2(x, y)),
      [],
    );
    for (const face of faces) {
      const [a, b, c] = face.map(i => [outline[i][0], outline[i][1], z]);
      if (facing > 0) add(a, b, c);
      else add(a, c, b);
    }
  }
  return prism(points);
}

/** Where a line through [z, value] points, in order along z, is at `z`. */
function along(points, z) {
  const i = points.findIndex(([pz]) => pz >= z);
  if (i <= 0) return points[i < 0 ? points.length - 1 : 0][1];
  const [[z0, v0], [z1, v1]] = [points[i - 1], points[i]];
  return v0 + ((v1 - v0) * (z - z0)) / (z1 - z0);
}

/**
 * A section across a body or a bonnet, `width` wide from `low` up to `high`, with its top corners
 * rounded off by `round` and its bottom ones cut a little: corners [x, y] for loft.
 */
function rounded(width, low, high, round) {
  const half = width / 2;
  const k = 1 - Math.SQRT1_2;
  const right = [
    [half - 0.1, low],
    [half, low + 0.1],
    [half, high - round],
    [half - k * round, high - k * round],
    [half - round, high],
  ];
  return [...right, ...right.map(([x, y]) => [-x, y]).reverse()];
}

/**
 * A side view given as [z, y] corners, made solid `width` across X and centred on it, as profile
 * makes it, but with its edges bevelled by `bevel` all round like the boxes.
 */
function bevelledProfile(points, width, bevel = BEVEL) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y)));
  return new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
  })
    .translate(0, 0, bevel - width / 2)
    .rotateY(Math.PI / 2);
}

/** Dark walls `x` out from the middle inside each arch, so the far side doesn't show through. */
function wheelWells(parts, wheels, radius, sill, x) {
  for (const wheel of wheels) {
    parts.add(profile(archCut(wheel, radius, sill), 0.02), DARK, { x: Math.sign(wheel.x) * x });
  }
}

/** A darker (or lighter) version of a colour. */
const shade = (color, amount) => `#${new THREE.Color(color).multiplyScalar(amount).getHexString()}`;

/**
 * Two wipers resting at the foot of a windscreen `width` by `height` and `depth` thick, facing
 * -Z with its middle at (0, y, z) and tipped back by `rx`, as the pane itself is built.
 */
export function wipers(parts, { width, height, depth, y, z, rx = 0 }) {
  const [ly, lz] = [-height / 2 + 0.07, -depth / 2 - 0.015];
  const at = { y: y + ly * Math.cos(rx) - lz * Math.sin(rx), z: z + ly * Math.sin(rx) + lz * Math.cos(rx) };
  for (const side of [-1, 1]) {
    parts.box(width * 0.34, 0.03, 0.03, RUBBER, { ...at, x: side * width * 0.22, rx, rz: side * 0.12 });
  }
  return parts;
}

/** A number plate's half width and half height. */
const PLATE = [0.275, 0.0725];

/**
 * A number plate at height `y` with its back against `z`, facing out at the front (`out` -1)
 * or the back (1), `x` across from the middle: white in a dark rim, with the blue strip of a
 * European plate at its left end, and no number on it.
 */
export function plate(parts, y, z, out, x = 0) {
  parts.box(PLATE[0] * 2, PLATE[1] * 2, 0.02, '#33383a', { x, y, z: z + out * 0.008 });
  parts.box(0.52, 0.12, 0.02, '#f4f2ea', { x, y, z: z + out * 0.016 });
  // The left end as you face it: the car's right at the front, its left at the back.
  parts.box(0.07, 0.11, 0.02, '#2f58a6', { x: x - out * 0.225, y, z: z + out * 0.022 });
}

/**
 * Where a number plate goes at one end of a vehicle built from `builders` (front to -Z) facing
 * `out` (-1 the front, 1 the back): on the lowest stretch from `low` to `high` up that is flat
 * and upright across the middle for a plate's width and height, as a bumper is, and further out
 * than anything in front of it there. Null if there is no such stretch.
 */
function plateSpot(builders, out, low, high) {
  // The faces turned out that way, as triangles across X and Y with the plane each lies in.
  const faces = [];
  for (const { parts } of builders) {
    for (const part of parts) {
      const p = part.attributes.position.array;
      for (let i = 0; i < p.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.subarray(i, i + 9);
        const [ux, uy, uz, vx, vy, vz] = [bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az];
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        const length = Math.hypot(...n);
        if (length < 1e-9 || (n[2] * out) / length < 0.95) continue;
        faces.push({ ax, ay, bx, by, cx, cy, n, d: n[0] * ax + n[1] * ay + n[2] * az });
      }
    }
  }
  /** How far out the outermost of those faces lies over (x, y), or -Infinity. */
  const outermost = (x, y) => {
    let best = -Infinity;
    for (const f of faces) {
      const d1 = (x - f.bx) * (f.ay - f.by) - (f.ax - f.bx) * (y - f.by);
      const d2 = (x - f.cx) * (f.by - f.cy) - (f.bx - f.cx) * (y - f.cy);
      const d3 = (x - f.ax) * (f.cy - f.ay) - (f.cx - f.ax) * (y - f.ay);
      if ((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) continue;
      best = Math.max(best, ((f.d - f.n[0] * x - f.n[1] * y) / f.n[2]) * out);
    }
    return best;
  };
  for (let y = low; y <= high; y += 0.02) {
    const reach = [];
    for (const dx of [-1, -0.35, 0.35, 1]) {
      // A bumper a little thinner than the plate will do.
      for (const dy of [-0.55, 0, 0.55]) reach.push(outermost(dx * PLATE[0], y + dy * PLATE[1]));
    }
    const [near, far] = [Math.min(...reach), Math.max(...reach)];
    if (near > -Infinity && far - near < 0.006) return { y, z: far * out };
  }
  return null;
}

/**
 * Puts number plates on a vehicle built from `builders` (front to -Z), in the first of them, at
 * the `ends` it has (-1 the front, 1 the back), from `low` to `high` up (see plateSpot).
 */
export function numberPlates(builders, { ends = [-1, 1], low = 0.35, high = 1.6 } = {}) {
  for (const out of ends) {
    const spot = plateSpot(builders, out, low, high);
    if (spot) plate(builders[0], spot.y, spot.z, out);
  }
}

/** A box without bevelled edges, for small parts. */
function plainBox(parts, width, height, depth, color, transform) {
  return parts.add(new THREE.BoxGeometry(width, height, depth), color, transform);
}

/** Small fittings are plain boxes: bevelled ones cost four times as many triangles, and their edges would be lost at that size. */
function plainParts(trim, make) {
  const flat = new PartsBuilder();
  make(flat);
  trim.parts.push(...flat.parts);
}

const HEMP = '#d8c08a';
const STEEL = '#4a504b';

/**
 * A small winch about 0.35 m wide, built round `at`, the point where its rope leaves the fairlead
 * (x across, y up, z back, as the vehicle's other mounts are): a hook on the rope's end, a roller in
 * a frame, the drum with its rope wound on and the motor beside it, on a plate that reaches back
 * under the bumper.
 */
export function winchParts(parts, [x, y, z]) {
  parts.box(0.34, 0.03, 0.5, STEEL, { x: x + 0.03, y: y - 0.1, z: z + 0.28 });
  for (const side of [-1, 1]) parts.box(0.03, 0.11, 0.1, DARK, { x: x + side * 0.1, y: y - 0.02, z: z + 0.07 });
  parts.box(0.17, 0.05, 0.05, METAL, { x, y: y - 0.03, z: z + 0.07 });
  parts.add(new THREE.CylinderGeometry(0.065, 0.065, 0.18, 6), HEMP, { x, y, z: z + 0.33, rz: Math.PI / 2 });
  for (const side of [-1, 1]) parts.box(0.025, 0.2, 0.2, DARK, { x: x + side * 0.1, y, z: z + 0.33 });
  parts.box(0.1, 0.14, 0.14, DARK, { x: x + 0.17, y, z: z + 0.33 });
  parts.beam({ x, y: y + 0.07, z: z + 0.33 }, { x, y: y - 0.005, z: z + 0.02 }, 0.03, HEMP);
  parts.box(0.045, 0.1, 0.04, METAL, { x, y: y - 0.06, z: z + 0.02 });
}

/**
 * A tow ball on a short bar that reaches forward under the bumper, `at` the top of the ball
 * (x across, y up, z back, as the vehicle's other mounts are).
 */
export function hitchParts(parts, [x, y, z]) {
  parts.box(0.1, 0.06, 0.38, DARK, { x, y: y - 0.11, z: z - 0.17 });
  parts.add(new THREE.IcosahedronGeometry(0.05, 0), CHROME, { x, y: y - 0.05, z });
}

/** A plain roundel on the car's left (side -1) or right (side 1) flank: a white disc with a red ring round a white centre. */
function roundel(parts, side, { x, y, z }) {
  for (const [radius, color, out] of [
    [0.21, '#f4f1e8', 0.01],
    [0.16, '#c43b2e', 0.02],
    [0.095, '#f4f1e8', 0.03],
  ]) {
    parts.add(new THREE.CylinderGeometry(radius, radius, 0.02, 14), color, {
      x: x + side * out,
      y,
      z,
      rz: Math.PI / 2,
    });
  }
}

/**
 * The cab of a European lorry, shared by the lorry and the flatbed: flat-fronted and sitting over
 * the front wheels (`frontWheel`, one of them), with its front corners cut off, a raised roof and an
 * opening over each front wheel lined with a black mudguard. It reaches back to z = -0.05.
 */
function lorryCab(painted, trim, frontWheel) {
  const line = shade('#ffffff', 0.78); // seams, a little darker than the paint
  // The cab sits over the front wheels, with its front corners cut off, a raised roof
  // and an opening over each front wheel lined with a black mudguard.
  const cab = back => [
    [-1.22, back],
    [-1.22, -2.17],
    [-1.06, -2.35],
    [1.06, -2.35],
    [1.22, -2.17],
    [1.22, back],
  ];
  painted.add(plan(cab(-0.05), 1.26, 3.4), '#ffffff');
  painted.add(plan(cab(-2.06), 1.0, 1.26), '#ffffff');
  painted.box(2.44, 0.26, 0.89, '#ffffff', { y: 1.13, z: -0.495 });
  painted.add(
    profile(
      [
        [-2.22, 3.39],
        [-1.98, 3.82],
        [-0.05, 3.88],
        [-0.05, 3.39],
      ],
      2.3,
    ),
    '#ffffff',
  );
  const mudguard = profile(archBand(frontWheel, 0.6, 0.68, 0.75), 0.42); // over the front wheels
  // The front: a big windscreen in a black surround with its wipers, a sun visor with marker
  // lamps, the grille with its bright bars and the bumper with the lamps.
  trim.box(2.1, 1.1, 0.03, DARK, { y: 2.7, z: -2.355 });
  trim.box(2.0, 1.0, 0.04, GLASS, { y: 2.72, z: -2.365 });
  for (const x of [-0.5, 0.45]) {
    trim.beam({ x: x - 0.38, y: 2.27, z: -2.39 }, { x: x + 0.38, y: 2.33, z: -2.39 }, 0.03, DARK);
  }
  trim.box(2.12, 0.14, 0.42, DARK, { y: 3.27, z: -2.5 });
  for (let i = -2; i <= 2; i++) trim.box(0.14, 0.06, 0.03, '#f2c14e', { x: i * 0.42, y: 3.27, z: -2.72 });
  trim.box(1.76, 0.74, 0.03, DARK, { y: 1.7, z: -2.36 });
  for (let i = 0; i < 4; i++) trim.box(1.76, 0.06, 0.03, CHROME, { y: 1.43 + i * 0.18, z: -2.375 });
  painted.add(
    plan(
      [
        [-1.2, -2.05],
        [-1.2, -2.27],
        [-1.04, -2.46],
        [1.04, -2.46],
        [1.2, -2.27],
        [1.2, -2.05],
      ],
      0.6,
      1.0,
    ),
    '#ffffff',
  );
  trim.add(
    plan(
      [
        [-1.14, -2.1],
        [-1.14, -2.27],
        [-1.0, -2.43],
        [1.0, -2.43],
        [1.14, -2.27],
        [1.14, -2.1],
      ],
      0.47,
      0.6,
    ),
    DARK,
  );
  for (const side of [-1, 1]) {
    trim.box(0.16, 0.12, 0.03, '#e39a3b', { x: side * 1.13, y: 0.82, z: -2.375, ry: -side * 0.87 });
    trim.add(mudguard, DARK, { x: side * 1.05 });
    trim.box(0.02, 0.26, 1.12, DARK, { x: side * 0.82, y: 1.13, z: -1.5 });
    trim.box(0.04, 0.72, 0.92, GLASS, { x: side * 1.225, y: 2.72, z: -1.66 });
    painted.box(0.03, 2.25, 0.03, line, { x: side * 1.225, y: 2.125, z: -0.5 }); // back of the door
    trim.box(0.04, 0.06, 0.24, CHROME, { x: side * 1.235, y: 2.15, z: -0.72 });
    // Big mirrors on arms, and steps up to the door.
    trim.beam({ x: side * 1.15, y: 3.0, z: -2.27 }, { x: side * 1.5, y: 2.95, z: -2.36 }, 0.06, DARK);
    painted.box(0.13, 0.62, 0.26, '#ffffff', { x: side * 1.52, y: 2.7, z: -2.36 });
    trim.box(0.09, 0.52, 0.02, '#b9cfd0', { x: side * 1.52, y: 2.7, z: -2.22 });
    for (const y of [0.45, 0.78]) trim.box(0.34, 0.06, 0.34, DARK, { x: side * 1.08, y, z: -0.62 });
    trim.box(0.04, 0.6, 0.34, DARK, { x: side * 1.235, y: 0.7, z: -0.62 }); // the steps hang from it
    // A flap behind each front wheel, a cream stripe down the side of the cab, and an air horn on the roof.
    trim.box(0.04, 0.42, 0.4, RUBBER, { x: side * 1.05, y: 0.5, z: -0.95 });
    trim.box(0.02, 0.16, 1.7, CREAM, { x: side * 1.23, y: 1.7, z: -1.15 });
    trim.add(new THREE.CylinderGeometry(0.1, 0.04, 0.5, 8), CHROME, {
      x: side * 0.25,
      y: 4.0,
      z: -1.2,
      rx: Math.PI / 2,
    });
    trim.add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), DARK, {
      x: side * 0.25,
      y: 3.94,
      z: -0.82,
      rx: Math.PI / 2,
    });
  }
  // The stripe carries on across the front under the windscreen.
  trim.box(2.1, 0.12, 0.03, CREAM, { y: 2.12, z: -2.36 });
}

/** The colours of the first responders' liveries, which the garage's paints don't change. */
const LIVERY = {
  silver: '#c6cacb',
  police: '#1f5fae',
  fluo: '#dcea2a',
  sulphur: '#f3ea22',
  green: '#08875a',
  lime: '#d2ea3c',
  signal: '#d8301f',
  life: '#1d57a8',
  red: '#c0281f',
  white: '#f1f0ea',
  alloy: '#bdc1c0',
};

/**
 * A polygon of [u, v] corners (a side view's [z, y], or a face's [x, y]) cut down to what lies
 * inside the box from [u0, v0] to [u1, v1].
 */
function clipToBox(points, [u0, v0], [u1, v1]) {
  const cross = (a, b, k, value) => {
    const t = (value - a[k]) / (b[k] - a[k]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  let out = points;
  for (const [k, value, keep] of [
    [0, u0, 1],
    [0, u1, -1],
    [1, v0, 1],
    [1, v1, -1],
  ]) {
    const inside = p => (p[k] - value) * keep >= 0;
    const input = out;
    out = [];
    input.forEach((p, i) => {
      const before = input.at(i - 1);
      if (inside(p) !== inside(before)) out.push(cross(before, p, k, value));
      if (inside(p)) out.push(p);
    });
    if (!out.length) break;
  }
  return out;
}

/**
 * A livery panel on the flat side of a body, given as a side view of the [z, y] corners of a
 * shape with no hollows in it: kept below `under(z)`, the top of the flat side there, and clear of
 * the `wheels`' arches (circles of `clear` round each wheel's middle), as side views. An arch
 * that cuts right across it leaves a piece either side; none where nothing of it is left.
 */
function sidePanels(points, under, wheels = [], clear = 0) {
  const zs = points.map(([z]) => z);
  const [from, to] = [Math.min(...zs), Math.max(...zs)];
  /** How far up the shape reaches at `z`, as [bottom, top], its foot lifted over the arches. */
  const span = z => {
    let [low, high] = [Infinity, -Infinity];
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length];
      if ((p[0] - z) * (q[0] - z) > 0) return;
      const ys = p[0] === q[0] ? [p[1], q[1]] : [p[1] + ((q[1] - p[1]) * (z - p[0])) / (q[0] - p[0])];
      for (const y of ys) [low, high] = [Math.min(low, y), Math.max(high, y)];
    });
    for (const wheel of wheels) {
      const dz = z - wheel.z;
      if (Math.abs(dz) < clear) low = Math.max(low, wheel.radius + 0.06 + Math.sqrt(clear * clear - dz * dz));
    }
    return [low, Math.min(high, under(z))];
  };
  const open = z => {
    const [low, high] = span(z);
    return high - low > 0.004;
  };
  const steps = new Set(zs);
  for (let z = from; z < to; z += 0.04) steps.add(z);
  for (const wheel of wheels) for (const end of [-1, 1]) steps.add(wheel.z + end * clear);
  const samples = [...steps].filter(z => z >= from && z <= to).sort((a, b) => a - b);
  // Where a piece starts or stops between two samples, the edge is found between them.
  const edge = (shut, opened) => {
    for (let i = 0; i < 12; i++) {
      const middle = (shut + opened) / 2;
      if (open(middle)) opened = middle;
      else shut = middle;
    }
    return opened;
  };
  const pieces = [];
  let piece = null;
  samples.forEach((z, i) => {
    if (open(z)) {
      if (!piece) {
        piece = [];
        if (i > 0) piece.push(edge(samples[i - 1], z));
      }
      piece.push(z);
    } else if (piece) {
      piece.push(edge(z, piece.at(-1)));
      pieces.push(piece);
      piece = null;
    }
  });
  if (piece) pieces.push(piece);
  return pieces.map(run => {
    const tops = run.map(z => [z, span(z)[1]]);
    const bottoms = run.map(z => [z, Math.min(span(z)[0], span(z)[1])]).reverse();
    const corners = [...tops, ...bottoms].filter((p, i, all) => {
      const q = all.at(i - 1);
      return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-4;
    });
    // The samples along a straight edge add nothing to it but faces: only the corners are kept.
    return corners.filter((p, i) => {
      const [a, b] = [corners.at(i - 1), corners[(i + 1) % corners.length]];
      const cross = (p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]);
      return Math.abs(cross) / Math.hypot(b[0] - a[0], b[1] - a[1]) > 2e-4;
    });
  });
}

/** A flat piece facing along Z, given as [x, y] corners, `depth` thick and centred on z = 0. */
function facePanel(points, depth) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

/** A slanted block from `from` to `to` along u at the height `low`, leaning `lean` along u for each metre up to `high`. */
const slanted = (from, to, low, high, lean) => [
  [from, low],
  [to, low],
  [to + lean * (high - low), high],
  [from + lean * (high - low), high],
];

/**
 * The star of life, flat on a face, `size` across: three blue bars crossing at its middle, and the
 * staff up the middle in white. `place(geometry, out)` puts a piece facing out of the face, `out`
 * metres proud of it.
 */
function starOfLife(parts, size, place) {
  for (let k = 0; k < 3; k++) {
    parts.add(place(new THREE.BoxGeometry(size * 0.32, size, 0.01), 0.008, (k * Math.PI) / 3), LIVERY.life);
  }
  parts.add(place(new THREE.BoxGeometry(size * 0.07, size * 0.72, 0.01), 0.014, 0), LIVERY.white);
}

/** A star of `points` points round `at`, reaching `out`, with its hollows `inner` out; the same for both, a round. */
const starPoints = ([u, v], points, out, inner) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const [a, r] = [(i * Math.PI) / points, i % 2 ? inner : out];
    return [u + Math.sin(a) * r, v + Math.cos(a) * r];
  });

/** The star of life round `at` as one outline, `size` across: three bars crossing at its middle. */
const lifePoints = ([u, v], size) =>
  Array.from({ length: 6 }, (_, k) => {
    const half = size * 0.15;
    // Each arm's end, and the corner between it and the next.
    return [
      [-half, size / 2],
      [half, size / 2],
      [half, half * Math.sqrt(3)],
    ].map(([x, y]) => {
      const a = (k * Math.PI) / 3;
      return [u + x * Math.cos(a) + y * Math.sin(a), v - x * Math.sin(a) + y * Math.cos(a)];
    });
  }).flat();

/** The low light bar across the roof of the police car and the rapid-response car: a dark foot and ends, and a box in the middle. */
function lightBar(trim, flat, middle) {
  trim.box(1.24, 0.045, 0.3, DARK, { y: 1.8, z: 0.12 });
  flat.box(0.16, 0.09, 0.25, middle, { y: 1.866, z: 0.12 });
  for (const side of [-1, 1]) trim.box(0.05, 0.1, 0.28, DARK, { x: side * 0.6, y: 1.87, z: 0.12 });
}

/** What the police car and the rapid-response car have in common in their descriptions, with the `lamps` of the body. */
const suvSpec = lamps => ({
  wheels: SUV_WHEELS.map(wheel => ({ ...wheel, hub: '#b9bdbc', holes: 5 })),
  headlamps: { square: true, size: [0.3, 0.1], x: 0.78, y: 0.98, z: -2.28, shape: lamps.head },
  brakeLights: { x: 0.8, y: 1.06, z: 2.33, size: [0.3, 0.1], shape: lamps.tail },
  reverseLights: { x: 0.68, y: 1.03, z: 2.33, size: [0.2, 0.06], shape: lamps.reverse },
  tent: [0, 1.82, 0.95, 2.0, 1.12],
  plateEnds: [],
  livery: true,
  voice: { engine: 1.05, diesel: 0.35 },
});

/**
 * Blue lenses in two banks that flash by turns (see createBlueLights): each [x, y, z, width,
 * height, depth, bank].
 */
const lens = (x, y, z, width, height, depth, bank) => [x, y, z, width, height, depth, bank];
/** The lenses of the light bar on the police car and the rapid-response car (see lightBar). */
const BAR_LENSES = [lens(-0.327, 1.868, 0.12, 0.49, 0.1, 0.27, 0), lens(0.327, 1.868, 0.12, 0.49, 0.1, 0.27, 1)];

/**
 * Each builder paints into `painted` (takes the chosen colour: white for the colour itself,
 * grey for a darker shade of it), `trim`, and `cargo` (luggage that makes way for the roof
 * tent), and describes its wheels, lamps and where things go: `mounts` for the decorations
 * (`flag`, `teddy`) and the fixed fittings (`winch`, `hitch`, see `car.mounts`),
 * and `tent` as [x, y, z, length, ladder] for the roof tent, where `ladder` is how far out to
 * the side its ladder hangs, clear of the body and wheels. Some also have a `voice` for the
 * engine and horn, a `camera` that stands further back for the big one, and the lorry a `trailer`.
 * The pickup and the flatbed have a `bed` that carries a load (see core/cargo.js): the middle of
 * its floor `at`, the room it has (`width`, `length` and how high a load may be piled, `height`),
 * how high its `sides` are, if it has sides to hold a loose load, and the `load` it starts with, as
 * full as it will go. The roadster's lamps are `popups`: a lid, a box and a lamp, built standing up from their
 * `hinge` like the trailer from its hitch, which turn `down` to fold away. As an `openTop` it
 * carries the tent packed on a rack at `tent`, given as [x, y, z, length]. The silver racing cars'
 * bodies are in a `coat` of a colour of its own, whatever the paint.
 */
const VEHICLE_BUILDERS = {
  offroader(painted, trim, cargo) {
    painted.box(2.05, 0.62, 3.8, '#ffffff', { y: 1.03 });
    painted.box(1.9, 0.32, 1.15, '#ffffff', { y: 1.48, z: -1.25 }); // bonnet
    // Cabin: painted up to the window line, glass all round above it, and
    // pillars standing just proud of the glass.
    painted.box(1.92, 0.44, 2.3, '#ffffff', { y: 1.48, z: 0.35 });
    trim.box(1.86, 0.74, 2.26, GLASS, { y: 2.06, z: 0.35 });
    for (const x of [-0.95, 0.95]) {
      for (const z of [-0.77, 0.22, 1.45]) painted.box(0.1, 0.76, 0.13, '#ffffff', { x, y: 2.06, z });
      painted.box(0.1, 0.1, 2.3, '#ffffff', { x, y: 2.43, z: 0.35 }); // roof rail above the windows
      trim.box(0.05, 0.06, 0.27, CREAM, { x: x * 1.02, y: 1.52, z: -0.2 }); // door handles
      trim.box(0.04, 0.42, 0.04, RUBBER, { x: x * 1.015, y: 1.47, z: 0.22 }); // door seam
      // Mirrors on short arms, with the glass facing back.
      const side = Math.sign(x);
      painted.box(0.26, 0.06, 0.07, '#ffffff', { x: side * 1.08, y: 1.74, z: -0.66 });
      painted.box(0.12, 0.26, 0.38, '#ffffff', { x: side * 1.24, y: 1.8, z: -0.66 });
      trim.box(0.09, 0.2, 0.02, '#b9cfd0', { x: side * 1.24, y: 1.8, z: -0.46 });
    }
    for (const z of [-0.78, 1.47]) painted.box(1.92, 0.08, 0.1, '#ffffff', { y: 2.43, z }); // window frames, front and back
    trim.box(2.06, 0.14, 2.48, CREAM, { y: 2.5, z: 0.35 }); // roof
    trim.box(2.26, 0.21, 0.23, CREAM, { y: 0.86, z: -2.02 }); // bumpers
    trim.box(2.26, 0.21, 0.23, CREAM, { y: 0.86, z: 1.98 });
    // Amber indicators on the ends of the bumper, wipers resting at the foot of the windscreen, an
    // exhaust under the back and mud flaps behind the back wheels.
    for (const x of [-0.94, 0.94]) trim.box(0.16, 0.07, 0.09, '#e39a3b', { x, y: 1.0, z: -2.05 });
    wipers(trim, { width: 1.86, height: 0.74, depth: 2.26, y: 2.06, z: 0.35 });
    trim.add(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), METAL, { x: 0.62, y: 0.69, z: 1.92, rx: Math.PI / 2 });
    for (const x of [-1.0, 1.0]) trim.box(0.36, 0.38, 0.03, RUBBER, { x, y: 0.53, z: 1.86 });
    // The grille, with the lamps either side of it, inside the arches.
    trim.box(0.72, 0.3, 0.05, RUBBER, { y: 1.18, z: -1.94 });
    for (let i = -2; i <= 2; i++) trim.box(0.055, 0.24, 0.025, METAL, { x: i * 0.13, y: 1.18, z: -1.98 });
    // Roof rack with a duffel bag and a cooler.
    for (const x of [-0.76, 0.76]) trim.box(0.06, 0.13, 2, RUBBER, { x, y: 2.64, z: 0.35 });
    for (const z of [-0.55, 1.22]) trim.box(1.58, 0.13, 0.06, RUBBER, { y: 2.64, z });
    cargo.box(1.15, 0.4, 0.8, '#758676', { x: -0.12, y: 2.85, z: 0.65 });
    cargo.box(1.19, 0.045, 0.1, CREAM, { x: -0.12, y: 2.9, z: 0.65 });
    cargo.box(0.6, 0.25, 0.7, CREAM, { x: 0.35, y: 2.78, z: -0.22 });
    // Spare wheel on the tailgate.
    trim.add(new THREE.CylinderGeometry(0.54, 0.54, 0.3, 12), RUBBER, { y: 1.58, z: 2.07, rx: Math.PI / 2 });
    trim.add(new THREE.CylinderGeometry(0.29, 0.29, 0.32, 10), CREAM, { y: 1.58, z: 2.07, rx: Math.PI / 2 });
    // A jerry can and a spade on the back beside the spare, a snorkel up the windscreen pillar, and mud flaps at the front.
    trim.box(0.3, 0.42, 0.16, '#5f6e4a', { x: 0.78, y: 1.62, z: 2.0 });
    plainParts(trim, flat => {
      flat.box(0.12, 0.05, 0.1, '#5f6e4a', { x: 0.78, y: 1.87, z: 2.0 });
      flat.box(0.17, 0.03, 0.03, DARK, { x: 0.78, y: 1.62, z: 2.09 });
      flat.box(0.045, 0.8, 0.05, '#8a6446', { x: -0.8, y: 1.62, z: 2.03 });
      flat.box(0.22, 0.26, 0.03, METAL, { x: -0.8, y: 1.08, z: 2.03 });
      flat.box(0.14, 0.04, 0.06, '#8a6446', { x: -0.8, y: 2.04, z: 2.03 });
      // The snorkel's tube and its intake, bent forward at the top.
      flat.add(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8), RUBBER, { x: 1.05, y: 2.2, z: -0.86 });
      flat.box(0.11, 0.13, 0.2, RUBBER, { x: 1.05, y: 2.84, z: -0.93 });
      flat.box(0.04, 0.08, 0.04, METAL, { x: 1.05, y: 2.84, z: -1.04 });
      for (const side of [-1, 1]) {
        flat.box(0.36, 0.38, 0.03, RUBBER, { x: side * 1.0, y: 0.53, z: -0.56 });
        // The bull bar's hoop, its stays to the bonnet and the two round spot lamps on top.
        flat.box(0.07, 0.56, 0.07, METAL, { x: side * 0.82, y: 1.2, z: -2.13 });
        flat.box(0.07, 0.07, 0.3, METAL, { x: side * 0.82, y: 1.46, z: -2.0 });
        flat.add(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 10), '#fff3ce', {
          x: side * 0.36,
          y: 1.6,
          z: -2.11,
          rx: Math.PI / 2,
        });
        flat.add(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 10), DARK, {
          x: side * 0.36,
          y: 1.6,
          z: -2.06,
          rx: Math.PI / 2,
        });
        flat.box(0.05, 0.12, 0.05, METAL, { x: side * 0.36, y: 1.5, z: -2.11 });
        flat.box(0.05, 0.05, 0.32, METAL, { x: side * 0.36, y: 1.58, z: -1.97 });
      }
      flat.box(1.7, 0.07, 0.07, METAL, { y: 1.46, z: -2.13 });
    });

    const wheels = [-1.08, 1.08].flatMap(x => [-1.2, 1.24].map(z => ({ x, z, radius: WHEEL_RADIUS })));
    arches(painted, wheels);
    plainParts(trim, flat => {
      // Housings round the tail lamps, a handle on the tailgate, and the catches at the front of the bonnet.
      for (const x of [-0.66, 0.66]) flat.box(0.26, 0.36, 0.03, DARK, { x, y: 1.2, z: 1.925 });
      flat.box(0.22, 0.05, 0.05, METAL, { x: 0.78, y: 1.4, z: 1.93 });
      flat.box(1.8, 0.03, 0.03, RUBBER, { y: 1.3, z: 1.915 }); // the line of the tailgate
      for (const x of [-0.5, 0.5]) flat.box(0.09, 0.07, 0.04, METAL, { x, y: 1.57, z: -1.84 });
      // Marker lamps on the wings, and the lamps' rims.
      for (const side of [-1, 1]) flat.box(0.03, 0.05, 0.08, '#e39a3b', { x: side * 1.0, y: 1.68, z: -1.5 });
    });

    return {
      wheels,
      headlamps: { x: 0.58, y: 1.19, z: -1.96, radius: 0.16 },
      brakeLights: { x: 0.66, y: 1.2, z: 1.94, size: [0.18, 0.26] },
      reverseLights: { x: 1.0, y: 0.87, z: 2.1, size: [0.12, 0.1] },
      mounts: {
        flag: [0.7, 2.71, 1.22],
        teddy: [-0.38, 2.66, -0.38],
        winch: [0, 0.63, -2.235],
        hitch: [0, 0.84, 2.38],
      },
      tent: [0, 2.71, 0.3, 2.2, 1.14],
    };
  },

  pickup(painted, trim) {
    painted.box(2, 0.62, 4.6, '#ffffff', { y: 1.02 });
    painted.box(1.9, 0.3, 1.4, '#ffffff', { y: 1.47, z: -1.55 }); // bonnet
    // The cab, with glass all round between the pillars.
    painted.box(1.92, 0.4, 1.6, '#ffffff', { y: 1.52, z: -0.1 });
    trim.box(1.86, 0.66, 1.56, GLASS, { y: 2.05, z: -0.1 });
    wipers(trim, { width: 1.86, height: 0.66, depth: 1.56, y: 2.05, z: -0.1 });
    for (const x of [-0.95, 0.95]) {
      for (const z of [-0.88, 0.68]) painted.box(0.1, 0.68, 0.13, '#ffffff', { x, y: 2.05, z });
      trim.box(0.05, 0.06, 0.27, CREAM, { x: x * 1.02, y: 1.55, z: -0.2 });
    }
    painted.box(1.96, 0.12, 1.66, '#ffffff', { y: 2.42, z: -0.1 }); // roof
    // The open bed, which carries a load (see `bed`).
    for (const x of [-0.95, 0.95]) painted.box(0.1, 0.42, 1.95, '#ffffff', { x, y: 1.52, z: 1.6 });
    painted.box(1.9, 0.42, 0.1, '#ffffff', { y: 1.52, z: 2.53 });
    trim.box(1.8, 0.05, 1.9, '#5c5148', { y: 1.34, z: 1.6 });
    trim.box(2.2, 0.21, 0.23, CREAM, { y: 0.84, z: -2.36 }); // bumpers
    trim.box(2.2, 0.21, 0.23, CREAM, { y: 0.84, z: 2.36 });
    // The grille, with the lamps either side of it, inside the arches.
    trim.box(0.72, 0.28, 0.05, RUBBER, { y: 1.16, z: -2.31 });
    for (let i = -2; i <= 2; i++) trim.box(0.055, 0.22, 0.025, METAL, { x: i * 0.13, y: 1.16, z: -2.35 });

    const wheels = [-1.04, 1.04].flatMap(x => [-1.45, 1.5].map(z => ({ x, z, radius: 0.56 })));
    arches(painted, wheels);
    plainParts(trim, flat => {
      for (const side of [-1, 1]) {
        // Mirrors on short arms, and a handle on each side of the tailgate.
        flat.box(0.2, 0.04, 0.04, METAL, { x: side * 1.04, y: 1.9, z: -0.85 });
        flat.box(0.08, 0.17, 0.02, '#b9cfd0', { x: side * 1.15, y: 1.92, z: -0.69 });
        flat.box(0.03, 0.06, 0.16, METAL, { x: side * 0.96, y: 1.7, z: 2.53 });
        flat.box(0.26, 0.38, 0.03, DARK, { x: side * 0.84, y: 1.52, z: 2.595 }); // the tail lamps' housings
        flat.box(0.03, 0.4, 0.03, RUBBER, { x: side * 0.965, y: 1.52, z: 0.45 }); // the door's seam
      }
      flat.box(1.2, 0.04, 0.04, METAL, { y: 1.62, z: 2.6 }); // the tailgate's catch
    });
    // A roll bar behind the cab with a row of lamps.
    for (const side of [-1, 1]) {
      trim.beam({ x: side * 0.8, y: 1.76, z: 0.88 }, { x: side * 0.8, y: 2.8, z: 0.88 }, 0.08, METAL);
      trim.beam({ x: side * 0.8, y: 2.8, z: 0.88 }, { x: side * 0.8, y: 1.9, z: 1.45 }, 0.06, METAL);
    }
    trim.box(1.68, 0.08, 0.08, METAL, { y: 2.8, z: 0.88 });
    plainParts(trim, flat => {
      for (const x of [-0.54, -0.18, 0.18, 0.54]) {
        flat.add(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 10), '#fff3ce', { x, y: 2.84, z: 0.8, rx: Math.PI / 2 });
        flat.add(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 10), DARK, { x, y: 2.84, z: 0.85, rx: Math.PI / 2 });
      }
      // A proper handle on the tailgate, and rims round the tail lamps.
      flat.box(0.5, 0.06, 0.05, CHROME, { y: 1.68, z: 2.605 });
      for (const side of [-1, 1]) flat.box(0.3, 0.02, 0.03, CHROME, { x: side * 0.84, y: 1.72, z: 2.6 });
    });
    // Mirrors, and rails along the top of the bed.
    for (const side of [-1, 1]) plainBox(painted, 0.1, 0.22, 0.28, '#ffffff', { x: side * 1.15, y: 1.92, z: -0.85 });
    for (const x of [-0.95, 0.95]) plainBox(painted, 0.12, 0.06, 1.95, '#ffffff', { x, y: 1.76, z: 1.6 });

    return {
      wheels,
      headlamps: { x: 0.56, y: 1.17, z: -2.32, radius: 0.16 },
      brakeLights: { x: 0.84, y: 1.52, z: 2.6, size: [0.18, 0.3] },
      reverseLights: { x: 0.56, y: 1.5, z: 2.6, size: [0.12, 0.2] },
      mounts: {
        flag: [0.82, 1.73, 2.4],
        teddy: [-0.35, 2.48, -0.4],
        winch: [0, 0.615, -2.575],
        hitch: [0, 0.815, 2.755],
      },
      tent: [0, 2.48, -0.1, 1.8, 1.1],
      bed: { at: [0, 1.365, 1.6], width: 1.8, length: 1.85, height: 1.0, sides: 0.37, load: 'logs' },
    };
  },

  van(painted, trim) {
    // A camper of the sixties: a rounded nose with a V of cream paint, a windscreen in two panes,
    // sliding doors, and a pop-top with a canvas skirt, painted below the waistline and cream above.
    const wheels = [-0.98, 0.98].flatMap(x => [-1.45, 1.45].map(z => ({ x, z, radius: 0.5, hub: CHROME })));
    const [front, back] = wheels;
    const sill = 0.62;
    const arch = 0.62;
    const nose = -1.95;
    // The front arch stops where the nose begins, and the nose is lofted in front of it.
    const archTop = front.radius + 0.06 + Math.sqrt(arch ** 2 - (nose - front.z) ** 2);
    painted.add(
      profile(
        [
          [nose, 1.62],
          [2.15, 1.62],
          [2.15, sill],
          ...archCut(back, arch, sill),
          ...archCut(front, arch, sill).filter(([z]) => z > nose),
          [nose, archTop],
        ],
        2.05,
      ),
      '#ffffff',
    );
    // Each slice of the nose, as the painted part below the V and the cream part above it, which
    // run from the waistline at the sides down to a point in the middle of the face.
    const stations = [
      [-2.15, 0.9, 0.1, 0.24, 1.5, 1.26, 0.98],
      [-2.07, 1.0, 0.04, 0.12, 1.59, 1.46, 1.3],
      [nose, 1.025, 0, 0, 1.62, 1.6, 1.58],
    ];
    const below = [];
    const above = [];
    for (const [z, half, cutLow, cutHigh, top, edge, tip] of stations) {
      const right = [
        [half - cutLow, sill],
        [half, sill + cutLow],
        [half, edge],
      ];
      below.push([z, [...right, [0, tip], ...right.map(([x, y]) => [-x, y]).reverse()]]);
      const high = [
        [half, edge],
        [half, top - cutHigh],
        [half - cutHigh, top],
      ];
      above.push([z, [...high, ...high.map(([x, y]) => [-x, y]).reverse(), [0, tip]]]);
    }
    // The two meet along the V, where neither has a face.
    painted.add(loft(below, [2, 3]), '#ffffff');
    trim.add(loft(above, [5, 6]), CREAM);
    wheelWells(trim, wheels, arch, sill, 0.76);
    // The front of the nose, seen from inside the front arches.
    trim.box(2, archTop - sill, 0.02, DARK, { y: (archTop + sill) / 2, z: nose + 0.015 });

    // The cream upper body, with a rounded course round the roof's edge.
    trim.box(2.05, 0.94, 4.1, CREAM, { y: 2.09, z: 0.1 });
    trim.box(1.95, 0.07, 4, '#e6dcc0', { y: 2.585, z: 0.1 });
    painted.box(2.06, 0.08, 4.12, '#ffffff', { y: 1.66, z: 0.1 }); // waist stripe
    // The pop-top: a canvas skirt, and the lid standing a hand's breadth clear of the roof.
    trim.box(1.74, 0.34, 3.2, '#c3b184', { y: 2.78, z: 0.3 });
    for (const x of [-0.89, 0.89]) trim.box(0.05, 0.3, 3.0, '#a8976c', { x, y: 2.78, z: 0.3 });
    trim.box(1.92, 0.1, 3.4, '#e2d7b8', { y: 2.97, z: 0.3 });
    trim.box(1.7, 0.05, 3.1, CREAM, { y: 3.035, z: 0.3 });

    // The windscreen in two panes with a bar between, leaning back a little, in a dark surround.
    trim.box(1.92, 0.68, 0.06, RUBBER, { y: 2.12, z: -1.95, rx: -0.1 });
    for (const x of [-0.45, 0.45]) trim.box(0.86, 0.58, 0.08, GLASS, { x, y: 2.12, z: -1.97, rx: -0.1 });
    trim.box(0.07, 0.64, 0.1, CREAM, { y: 2.12, z: -1.98, rx: -0.1 });
    wipers(trim, { width: 1.8, height: 0.6, depth: 0.08, y: 2.12, z: -1.97, rx: -0.1 });

    // The face: slots for the fresh air in the cream, a bumper with over-riders, and round indicators.
    for (const y of [1.36, 1.44]) trim.box(0.7, 0.04, 0.03, DARK, { y, z: -2.172 });
    for (const end of [-1, 1]) {
      trim.box(2.12, 0.2, 0.25, CREAM, { y: 0.72, z: end * 2.2 });
      for (const x of [-0.6, 0.6]) trim.box(0.1, 0.24, 0.14, CHROME, { x, y: 0.74, z: end * 2.285 });
    }
    // The doors: a handle on each cab door, shut lines, the sliding door's rail and a scoop for air at the back.
    plainParts(trim, flat => {
      // The back: a wide window in the tailgate with a rubber frame, round tail lamps in chrome
      // rims either side, and an engine lid below with its louvres.
      flat.box(1.72, 0.66, 0.03, RUBBER, { y: 2.12, z: 2.165 });
      flat.box(1.58, 0.52, 0.03, GLASS, { y: 2.12, z: 2.185 });
      flat.box(1.9, 0.03, 0.03, RUBBER, { y: 1.58, z: 2.165 });
      flat.box(0.2, 0.05, 0.04, CHROME, { y: 1.64, z: 2.175 });
      for (const x of [-0.5, 0.5]) flat.box(0.03, 0.6, 0.03, RUBBER, { x, y: 1.12, z: 2.16 });
      for (let i = 0; i < 5; i++) flat.box(0.8, 0.03, 0.03, DARK, { y: 1.5 - i * 0.075, z: 2.165 });
      for (const side of [-1, 1]) {
        flat.add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 12), CHROME, {
          x: side * 0.85,
          y: 1.3,
          z: 2.16,
          rx: Math.PI / 2,
        });
        // Rims round the headlamps, and indicators under them.
        flat.add(new THREE.CylinderGeometry(0.235, 0.235, 0.05, 12), CHROME, {
          x: side * 0.68,
          y: 1.1,
          z: -2.15,
          rx: Math.PI / 2,
        });
        flat.add(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8), '#e39a3b', {
          x: side * 0.68,
          y: 0.875,
          z: -2.16,
          rx: Math.PI / 2,
        });
        // Mirrors on arms, the doors' lines and handles, the rail, and the scoop.
        flat.box(0.1, 0.04, 0.04, METAL, { x: side * 1.06, y: 1.85, z: -1.55 });
        for (const z of [-1.02, -0.74, 0.98]) flat.box(0.02, 1.3, 0.02, RUBBER, { x: side * 1.026, y: 1.85, z });
        flat.box(0.04, 0.06, 0.25, METAL, { x: side * 1.03, y: 1.5, z: -1.2 });
        flat.box(0.04, 0.06, 0.25, METAL, { x: side * 1.03, y: 1.5, z: 0.8 });
        flat.box(0.04, 0.05, 1.0, METAL, { x: side * 1.03, y: 1.33, z: 1.5 });
        flat.box(0.1, 0.2, 0.16, CREAM, { x: side * 1.06, y: 2.2, z: 2.03 });
        flat.box(0.11, 0.12, 0.04, DARK, { x: side * 1.06, y: 2.2, z: 1.955 });
      }
    });
    // The side windows with cut corners and pale curtains in the back ones.
    for (const side of [-1, 1]) {
      for (const [from, to, curtain] of [
        [-1.82, -1.12, false],
        [-0.6, 0.8, false],
        [1.12, 1.55, true],
        [1.68, 1.9, true],
      ]) {
        const pane = [
          [from + 0.08, 1.84],
          [to - 0.08, 1.84],
          [to, 1.92],
          [to, 2.36],
          [to - 0.08, 2.44],
          [from + 0.08, 2.44],
          [from, 2.36],
          [from, 1.92],
        ];
        trim.add(profile(pane, 0.04), GLASS, { x: side * 1.03 });
        // A pale curtain drawn across the top of each of the back ones.
        if (curtain) {
          trim.add(
            profile(
              [
                [from + 0.04, 2.14],
                [to - 0.04, 2.14],
                [to - 0.04, 2.4],
                [from + 0.04, 2.4],
              ],
              0.05,
            ),
            '#e8dcc0',
            { x: side * 1.03 },
          );
        }
      }
    }
    for (const side of [-1, 1]) plainBox(painted, 0.1, 0.26, 0.14, '#ffffff', { x: side * 1.12, y: 1.88, z: -1.55 });

    return {
      wheels,
      headlamps: { x: 0.68, y: 1.1, z: -2.16, radius: 0.19 },
      brakeLights: { x: 0.85, y: 1.3, z: 2.18, radius: 0.15 },
      reverseLights: { x: 0.85, y: 1.0, z: 2.18, radius: 0.07 },
      mounts: {
        flag: [0.7, 3.06, 1.7],
        teddy: [-0.35, 3.06, -0.7],
        winch: [0, 0.5, -2.425],
        hitch: [0, 0.7, 2.6],
      },
      tent: [0, 3.06, 0.35, 2.4, 1.12],
    };
  },

  saloon(painted, trim) {
    // A family saloon from the late seventies: a flat bonnet and boot either side of an
    // upright glasshouse with thin pillars, chrome bumpers and square lamps.
    const wheels = [-0.9, 0.9].flatMap(x => [-1.3, 1.28].map(z => ({ x, z, radius: 0.42, hub: CHROME })));
    const [front, back] = wheels;
    const sill = 0.4;
    const arch = 0.55;
    painted.add(
      profile(
        [
          [-2.02, sill],
          [-2.07, 0.62],
          [-2.07, 0.98],
          [-2.02, 1.07],
          [-0.78, 1.15],
          [1.32, 1.16],
          [2.0, 1.12],
          [2.06, 1.04],
          [2.06, 0.62],
          [2.02, sill],
          ...archCut(back, arch, sill),
          ...archCut(front, arch, sill),
        ],
        2.0,
      ),
      '#ffffff',
    );
    wheelWells(trim, wheels, arch, sill, 0.68);
    trim.add(
      profile(
        [
          [-0.78, 1.15],
          [-0.36, 1.78],
          [0.98, 1.78],
          [1.32, 1.16],
        ],
        1.72,
      ),
      GLASS,
    );
    // Wipers on the windscreen, which slopes back from 1.15 m up at the front to 1.78 m.
    wipers(trim, {
      width: 1.72,
      height: Math.hypot(0.42, 0.63),
      depth: 0,
      y: 1.465,
      z: -0.57,
      rx: Math.atan2(0.42, 0.63),
    });
    painted.box(1.76, 0.06, 1.42, '#ffffff', { y: 1.79, z: 0.31 }); // roof
    for (const side of [-1, 1]) {
      const x = side * 0.865;
      // Thin pillars, and a bright strip along the bottom of the windows.
      painted.beam({ x, y: 1.15, z: -0.78 }, { x, y: 1.78, z: -0.36 }, 0.025, '#ffffff', 0.07);
      painted.box(0.025, 0.62, 0.09, '#ffffff', { x, y: 1.47, z: 0.12 });
      painted.add(
        profile(
          [
            [0.86, 1.16],
            [0.86, 1.78],
            [0.98, 1.78],
            [1.32, 1.16],
          ],
          0.025,
        ),
        '#ffffff',
        { x },
      );
      trim.box(0.02, 0.025, 2.1, CHROME, { x: side * 0.87, y: 1.17, z: 0.27 });
      // Down the sides: a bright strip broken by the arches, the door seams and handles, and a mirror.
      for (const [from, to] of [
        [-2.06, -1.75],
        [-0.85, 0.83],
        [1.73, 2.05],
      ])
        trim.box(0.03, 0.05, to - from, CHROME, { x: side * 1.005, y: 0.8, z: (from + to) / 2 });
      for (const [z, bottom] of [
        [-0.76, sill],
        [0.13, sill],
        [0.86, 0.84],
      ])
        trim.box(0.02, 1.15 - bottom, 0.02, RUBBER, { x: side * 1.003, y: (1.15 + bottom) / 2, z });
      for (const z of [-0.06, 0.72]) trim.box(0.04, 0.035, 0.16, CHROME, { x: side * 1.01, y: 1.06, z });
      painted.box(0.12, 0.09, 0.15, '#ffffff', { x: side * 1.05, y: 1.22, z: -0.64 });
      trim.box(0.09, 0.06, 0.02, '#b9cfd0', { x: side * 1.06, y: 1.22, z: -0.56 });
      // Amber indicators below the front bumper and beside the tail lamps.
      trim.box(0.16, 0.08, 0.03, '#e39a3b', { x: side * 0.72, y: 0.49, z: -2.045 });
    }
    // The grille between the headlamps, and chrome bumpers with a rubber strip.
    trim.box(0.5, 0.18, 0.03, DARK, { y: 0.86, z: -2.08 });
    for (const y of [0.82, 0.9]) trim.box(0.46, 0.02, 0.02, CHROME, { y, z: -2.096 });
    // A round lamp either side of the grille, in a chrome rim, inside the square ones.
    for (const side of [-1, 1]) {
      trim.add(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 12), CHROME, {
        x: side * 0.28,
        y: 0.86,
        z: -2.085,
        rx: Math.PI / 2,
      });
      trim.add(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 12), '#fff3ce', {
        x: side * 0.28,
        y: 0.86,
        z: -2.095,
        rx: Math.PI / 2,
      });
      // A rocker strip along each sill between the arches, and a roof with a rounded edge.
      trim.box(0.04, 0.09, 1.4, RUBBER, { x: side * 1.0, y: 0.48, z: 0 });
      trim.box(0.045, 0.025, 1.4, CHROME, { x: side * 1.005, y: 0.54, z: 0 });
    }
    painted.box(1.7, 0.05, 1.36, '#ffffff', { y: 1.835, z: 0.31 });
    // The seams of the bonnet and the boot lid across the top.
    trim.box(1.5, 0.01, 0.03, RUBBER, { y: 1.168, z: 1.36 });
    trim.box(1.5, 0.01, 0.03, RUBBER, { y: 1.165, z: -1.2 });
    for (const end of [-1, 1]) {
      trim.box(2.04, 0.13, 0.14, CHROME, { y: 0.63, z: end * 2.11 });
      trim.box(2.06, 0.04, 0.15, RUBBER, { y: 0.63, z: end * 2.115 });
    }

    plainParts(trim, flat => {
      // Chrome rims round the lamps, housings behind the tail lamps and the lock on the boot.
      for (const x of [-0.64, 0.64]) {
        flat.box(0.4, 0.26, 0.03, CHROME, { x, y: 0.86, z: -2.075 });
        flat.box(0.38, 0.26, 0.03, DARK, { x: x * 1.06, y: 0.88, z: 2.055 });
      }
      flat.box(0.14, 0.05, 0.04, METAL, { y: 1.0, z: 2.08 });
      flat.box(1.6, 0.03, 0.03, RUBBER, { y: 1.1, z: 2.065 }); // the boot lid's edge
    });

    return {
      wheels,
      headlamps: { x: 0.64, y: 0.86, z: -2.08, square: true, size: [0.34, 0.2] },
      brakeLights: { x: 0.69, y: 0.88, z: 2.07, size: [0.34, 0.2] },
      reverseLights: { x: 0.4, y: 0.88, z: 2.07, size: [0.12, 0.2] },
      mounts: {
        flag: [0.6, 1.82, 0.9],
        teddy: [-0.3, 1.82, -0.1],
        winch: [0, 0.445, -2.28],
        hitch: [0, 0.645, 2.46],
      },
      tent: [0, 1.82, 0.24, 2, 0.98],
      voice: { engine: 1, set: 'petrol' },
    };
  },

  tractor(painted, trim) {
    // A long bonnet over a narrow chassis, big wheels at the back and a glass cab over them.
    trim.box(0.7, 0.45, 3.4, '#3a3f3a', { y: 0.78, z: -0.3 }); // chassis
    painted.box(0.9, 0.82, 2, '#ffffff', { y: 1.38, z: -1.05 }); // bonnet
    painted.box(0.94, 0.12, 2.04, '#ffffff', { y: 1.84, z: -1.05 });
    trim.box(0.86, 0.66, 0.06, '#40463f', { y: 1.36, z: -2.07 }); // grille
    for (let i = 0; i < 3; i++) trim.box(0.8, 0.04, 0.03, METAL, { y: 1.14 + i * 0.15, z: -2.1 });
    trim.add(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), '#2f3430', { x: 0.28, y: 2.2, z: -1.35 }); // exhaust
    trim.add(new THREE.CylinderGeometry(0.08, 0.06, 0.12, 6), '#2f3430', { x: 0.28, y: 2.82, z: -1.35 });
    // Cab: corner posts, glass on every side and a painted roof.
    trim.box(1.5, 0.12, 1.5, '#3a3f3a', { y: 1.35, z: 0.85 }); // floor
    trim.box(0.7, 0.32, 1.3, '#3a3f3a', { y: 1.14, z: 0.75 }); // the gearbox under it, on the chassis
    for (const x of [-0.74, 0.74]) {
      for (const z of [0.12, 1.58]) trim.box(0.08, 1.45, 0.08, '#3a3f3a', { x, y: 2.08, z });
      // Half a door below an open window, and glass in the header, so the seat and the wheel show.
      trim.box(0.04, 0.5, 1.4, '#3a3f3a', { x: x * 1.02, y: 1.7, z: 0.85 });
      trim.box(0.04, 0.45, 1.4, GLASS, { x, y: 2.525, z: 0.85 });
    }
    // The seat's back and a steering wheel on its column, seen through the windows.
    trim.box(0.64, 0.6, 0.12, '#2f3430', { y: 2.05, z: 1.3, rx: -0.12 });
    trim.add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10), '#2f3430', { y: 2.03, z: 0.3, rx: 1.0 });
    trim.beam({ x: 0, y: 1.6, z: 0.05 }, { x: 0, y: 2.0, z: 0.28 }, 0.06, '#2f3430');
    for (const z of [0.12, 1.58]) trim.box(1.4, 1.3, 0.04, GLASS, { y: 2.1, z });
    trim.box(0.7, 0.5, 0.6, '#2f3430', { y: 1.65, z: 1.05 }); // seat
    painted.box(1.76, 0.12, 1.76, '#ffffff', { y: 2.84, z: 0.85 }); // roof
    // Mudguards over the big rear wheels.
    for (const x of [-0.98, 0.98]) {
      painted.box(0.6, 0.1, 1.2, '#ffffff', { x, y: 1.86, z: 0.85 });
      for (const end of [-1, 1]) {
        painted.beam({ x, y: 1.86, z: 0.85 + end * 0.6 }, { x, y: 1.2, z: 0.85 + end * 1.05 }, 0.6, '#ffffff', 0.1);
      }
    }
    trim.box(1.3, 0.18, 0.2, METAL, { y: 0.8, z: -2.15 }); // front weight
    // Weights in a stack either side of the grille on a frame, with a handle each.
    for (const side of [-1, 1]) {
      trim.box(0.34, 0.2, 0.16, '#555d56', { x: side * 0.6, y: 1.0, z: -2.17 });
      trim.box(0.34, 0.2, 0.16, '#4a514b', { x: side * 0.6, y: 1.2, z: -2.17 });
      trim.box(0.34, 0.2, 0.16, '#555d56', { x: side * 0.6, y: 1.4, z: -2.17 });
      trim.box(0.08, 0.62, 0.1, METAL, { x: side * 0.6, y: 1.2, z: -2.15 });
    }
    // A flap on the exhaust against the rain, and a beacon on the cab roof, not lit.
    trim.box(0.16, 0.03, 0.16, '#2f3430', { x: 0.28, y: 2.96, z: -1.4, rx: 0.5 });
    trim.add(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 8), DARK, { x: 0, y: 2.93, z: 1.5 });
    trim.add(new THREE.SphereGeometry(0.1, 8, 4), '#e8a02c', { x: 0, y: 2.96, z: 1.5, sy: 0.9 });
    trim.box(1.3, 0.12, 0.14, '#2f3430', { y: 0.52, z: -1.55 }); // the front axle, under the chassis
    trim.box(0.6, 0.1, 0.5, METAL, { y: 0.7, z: 2 }); // hitch
    trim.box(0.2, 0.12, 0.5, METAL, { y: 0.7, z: 1.6 }); // and the drawbar out to it from the chassis

    const wheels = [
      ...[-0.98, 0.98].map(x => ({ x, z: 0.85, radius: 0.86, width: 0.52 })),
      ...[-0.72, 0.72].map(x => ({ x, z: -1.55, radius: 0.46, width: 0.26 })),
    ];
    plainParts(trim, flat => {
      for (const side of [-1, 1]) {
        // A mirror on an arm off each cab post, a handle on each door, and lamps on the roof.
        flat.box(0.3, 0.04, 0.04, METAL, { x: side * 0.9, y: 2.4, z: 0.12 });
        flat.box(0.06, 0.34, 0.24, DARK, { x: side * 1.06, y: 2.4, z: 0.12 });
        flat.box(0.03, 0.05, 0.24, METAL, { x: side * 0.78, y: 1.9, z: 0.4 });
        flat.box(0.3, 0.12, 0.08, '#fff3ce', { x: side * 0.5, y: 2.94, z: 0.0 });
        // A lamp on top of each mudguard, and a flap behind each big wheel.
        flat.box(0.16, 0.1, 0.12, '#fff3ce', { x: side * 0.98, y: 1.97, z: 0.22 });
        flat.box(0.2, 0.34, 0.03, RUBBER, { x: side * 0.98, y: 1.04, z: 1.9 });
        // Steps up to the cab, inside the big wheels.
        flat.box(0.24, 0.05, 0.4, DARK, { x: side * 0.62, y: 0.98, z: 0.2 });
      }
    });

    return {
      wheels,
      headlamps: { x: 0.3, y: 1.62, z: -2.09, radius: 0.12 },
      brakeLights: { x: 0.98, y: 1.62, z: 1.7, size: [0.22, 0.14] },
      reverseLights: { x: 0.76, y: 1.62, z: 1.72, size: [0.1, 0.14] },
      mounts: {
        flag: [0.6, 2.9, 1.5],
        teddy: [-0.35, 2.9, 0.6],
        winch: [0, 0.59, -2.35],
        hitch: [0, 0.86, 2.1],
      },
      tent: [0, 2.9, 0.85, 1.8, 1.2],
      voice: { engine: 1, set: 'tractor' },
    };
  },

  lorry(painted, trim) {
    // A European lorry with a flat-fronted cab, pulling a box trailer in the same colour.
    const line = shade('#ffffff', 0.78); // seams, a little darker than the paint
    const wheels = [
      ...[-1.02, 1.02].map(x => ({ x, z: -1.5, radius: 0.52, width: 0.36, hub: CHROME })),
      ...[-0.98, 0.98].map(x => ({ x, z: 2.1, radius: 0.52, width: 0.56, hub: CHROME })),
    ];
    lorryCab(painted, trim, wheels[0]);
    for (const side of [-1, 1]) {
      // The chassis behind the cab: fuel tanks, mudguards over the back wheels and the frame.
      trim.add(new THREE.CylinderGeometry(0.3, 0.3, 1.0, 10), CHROME, {
        x: side * 0.98,
        y: 0.72,
        z: 0.5,
        rx: Math.PI / 2,
      });
      trim.box(0.62, 0.05, 1.2, DARK, { x: side * 0.98, y: 1.135, z: 2.1 });
      trim.box(0.6, 0.5, 0.03, DARK, { x: side * 0.98, y: 0.55, z: 2.75 });
      trim.box(0.18, 0.28, 5.6, DARK, { x: side * 0.5, y: 0.82, z: 0.55 });
    }
    trim.box(2.1, 0.32, 0.06, DARK, { y: 0.9, z: 3.31 }); // the panel the brake lights sit on
    trim.box(1.3, 0.14, 1.1, '#3b3f3c', { y: 1.07, z: 1.9 }); // the hitch

    // The trailer, built from its hitch point, which rests on the lorry's hitch, and painted like it.
    const trailerPaint = new PartsBuilder({ bevel: BEVEL });
    const trailer = new PartsBuilder({ bevel: BEVEL });
    trailerPaint.box(2.5, 2.74, 10, '#ffffff', { y: 1.43, z: 3.75 });
    trailer.box(2.54, 0.16, 10.04, DARK, { y: 0.1, z: 3.75 });
    for (const side of [-1, 1]) {
      for (let z = -0.75; z < 8.5; z += 1) trailerPaint.box(0.04, 2.56, 0.07, line, { x: side * 1.26, y: 1.5, z });
      // The frame, the legs it stands on when unhitched and the side guards all start behind
      // the lorry, so they stay clear of its back wheels however far the trailer swings.
      trailer.box(0.2, 0.3, 6.7, DARK, { x: side * 0.5, y: -0.13, z: 5.35 });
      trailer.box(0.12, 0.85, 0.12, DARK, { x: side * 0.9, y: -0.42, z: 2.4 });
      trailer.box(0.24, 0.05, 0.3, DARK, { x: side * 0.9, y: -0.86, z: 2.4 });
      for (const y of [-0.22, -0.45]) trailer.box(0.04, 0.08, 2.6, METAL, { x: side * 1.2, y, z: 3.9 });
      for (const z of [2.7, 3.9, 5.1]) trailer.box(0.05, 0.52, 0.06, METAL, { x: side * 1.2, y: -0.23, z }); // brackets
    }
    // The back: two doors with their lock bars, and a bumper with the lamps.
    trailerPaint.box(0.03, 2.56, 0.02, line, { y: 1.5, z: 8.76 });
    for (const x of [-0.95, -0.35, 0.35, 0.95]) trailer.box(0.05, 2.4, 0.04, METAL, { x, y: 1.5, z: 8.78 });
    trailer.box(2.3, 0.16, 0.14, DARK, { y: -0.42, z: 8.62 });
    // Red and white blocks along the under-run bar.
    for (let i = -3; i <= 3; i += 2)
      trailer.box(0.28, 0.1, 0.02, i % 4 ? '#b8452f' : '#eee4c8', { x: i * 0.2, y: -0.42, z: 8.7 });
    numberPlates([trailer, trailerPaint], { ends: [1], low: -0.6, high: 0.6 }); // on the trailer's bumper
    hitchParts(trailer, [0, -0.42, 8.9]); // for what is towed behind it
    plainParts(trailer, flat => {
      // Amber marker lamps along the sides, red ones at the back, and a flap behind each back wheel.
      for (const side of [-1, 1]) {
        for (const z of [1.2, 3.7, 6.2]) flat.box(0.04, 0.08, 0.3, '#e39a3b', { x: side * 1.27, y: 0.33, z });
        flat.box(0.04, 0.08, 0.3, '#b8452f', { x: side * 1.27, y: 0.33, z: 8.5 });
        flat.box(0.5, 0.45, 0.03, RUBBER, { x: side * 0.98, y: -0.7, z: 8.5 });
      }
    });

    return {
      wheels,
      headlamps: { x: 0.8, y: 0.82, z: -2.47, square: true, size: [0.42, 0.2] },
      brakeLights: { x: 0.9, y: 0.9, z: 3.36 },
      mounts: {
        flag: [0.95, 3.88, -0.3],
        teddy: [-0.45, 3.86, -1.75],
        winch: [0, 0.35, -2.56],
        // On the back of the trailer, with the trailer straight behind.
        hitch: [0, 0.72, 10.8],
      },
      tent: [0, 3.88, -1.05, 1.9, 1.42],
      plateEnds: [-1], // the rear plate is fixed to the panel by hand, as the front bumper's back face would take it
      voice: { engine: 1, set: 'heavy', horn: 'air' },
      camera: 1.6,
      trailer: {
        painted: trailerPaint,
        parts: trailer,
        wheel: { radius: 0.5, width: 0.46, hub: CHROME },
        axles: [5.8, 6.85, 7.9],
        lamps: [
          [-0.85, -0.42, 8.7],
          [0.85, -0.42, 8.7],
        ],
        reverseLamps: [
          [-0.4, -0.42, 8.7],
          [0.4, -0.42, 8.7],
        ],
        // Where the wheels hang below the hitch, from the hitch to the middle axle, and across.
        rest: -0.56,
        hitch: [0, 1.14, 1.9],
        axle: 6.85,
        track: 1.96,
      },
    };
  },

  flatbed(painted, trim) {
    // A rigid lorry with the lorry's cab and a long flat bed of boards on a steel frame, which
    // carries a load (see `bed`): a compact digger to begin with. Small fittings are plain boxes: bevelled ones cost four
    // times as many triangles, and their edges would be lost at that size.
    const flat = new PartsBuilder();
    const wheels = [
      ...[-1.02, 1.02].map(x => ({ x, z: -1.5, radius: 0.52, width: 0.36, hub: CHROME })),
      ...[3.9, 5.2].flatMap(z => [-0.98, 0.98].map(x => ({ x, z, radius: 0.52, width: 0.56, hub: CHROME }))),
    ];
    lorryCab(painted, trim, wheels[0]);

    // The chassis behind the cab: the frame, a fuel tank and a battery box, and guards over the
    // back wheels hung from the bed, with a flap behind each.
    const [from, to] = [0.05, 7.05];
    const middle = (from + to) / 2;
    const deck = 1.62;
    trim.box(2.1, 0.4, 0.12, DARK, { y: 0.95, z: 7.3 }); // the panel the brake lights sit on
    plate(trim, 0.95, 7.36, 1);
    for (const side of [-1, 1]) {
      trim.box(0.18, 0.28, 9.45, DARK, { x: side * 0.5, y: 0.82, z: 2.52 });
      trim.box(0.62, 0.05, 2.3, DARK, { x: side * 0.98, y: 1.14, z: 4.55 });
      for (const z of [3.7, 5.4]) trim.box(0.12, 0.2, 0.12, DARK, { x: side * 1.16, y: 1.22, z });
      trim.box(0.6, 0.5, 0.03, DARK, { x: side * 0.98, y: 0.55, z: 5.92 });
      trim.box(0.12, 0.2, 0.12, DARK, { x: side * 0.98, y: 0.98, z: 5.92 });
    }
    trim.add(new THREE.CylinderGeometry(0.3, 0.3, 1.0, 10), CHROME, { x: -0.98, y: 0.72, z: 1.2, rx: Math.PI / 2 });
    trim.box(0.5, 0.5, 0.9, DARK, { x: 0.98, y: 0.72, z: 1.2 });
    for (const side of [-1, 1]) trim.box(0.3, 0.12, 0.5, DARK, { x: side * 0.66, y: 0.82, z: 1.2 }); // what they hang from

    // The bed: two steel side beams on cross members, which stand on the frame, boards laid
    // lengthways across the top, and rings along the edges to strap the load to.
    for (const side of [-1, 1]) trim.box(0.16, 0.24, to - from, DARK, { x: side * 1.18, y: 1.4, z: middle });
    for (let z = 0.5; z < to; z += 1.2) {
      trim.box(2.3, 0.22, 0.12, DARK, { y: 1.4, z });
      for (const side of [-1, 1]) trim.box(0.2, 0.33, 0.2, DARK, { x: side * 0.5, y: 1.125, z });
    }
    for (let i = 0; i < 8; i++) {
      trim.box(0.3, 0.1, to - from, i % 2 ? '#a97f4c' : '#b58a56', {
        x: (i - 3.5) * 0.3125,
        y: deck - 0.05,
        z: middle,
      });
    }
    for (const side of [-1, 1]) {
      for (const z of [1.6, 2.8, 4.0, 5.2, 6.4]) flat.box(0.1, 0.06, 0.12, METAL, { x: side * 1.29, y: deck - 0.1, z });
    }

    // The headboard behind the cab: a frame of steel tubes to stop the load sliding forward.
    for (const x of [-1.1, -0.55, 0, 0.55, 1.1]) trim.box(0.1, 1.5, 0.1, METAL, { x, y: deck + 0.72, z: 0.17 });
    for (const y of [0.3, 0.75, 1.2, 1.46]) trim.box(2.3, 0.1, 0.1, METAL, { y: deck + y, z: 0.17 });

    // The ramps folded up at the back, one each side, leaning a little forward against the load.
    const lean = 0.12;
    const at = (x, height) => ({ x, y: deck + height * Math.cos(lean), z: 6.95 - height * Math.sin(lean) });
    for (const x of [-0.4, 0.4]) {
      for (const side of [-1, 1]) flat.beam(at(x + side * 0.3, 0), at(x + side * 0.3, 2.2), 0.09, METAL, 0.14);
      for (let k = 0; k <= 6; k++) {
        const { y, z } = at(x, 0.1 + k * 0.35);
        flat.box(0.6, 0.06, 0.07, '#8b948c', { x, y, z, rx: lean });
      }
    }
    trim.box(2.1, 0.2, 0.2, DARK, { y: deck - 0.18, z: to + 0.06 }); // the rear cross member they rest on
    // An under-run bar below the back, in red and white blocks.
    trim.box(2.1, 0.14, 0.12, DARK, { y: 0.55, z: 7.28 });
    for (let i = -4; i <= 4; i += 2)
      trim.box(0.3, 0.1, 0.02, i % 4 ? '#b8452f' : '#eee4c8', { x: i * 0.22, y: 0.55, z: 7.355 });

    // The beacon on the cab roof.
    trim.add(new THREE.CylinderGeometry(0.15, 0.17, 0.06, 10), DARK, { x: -0.95, y: 3.9, z: -0.35 });
    trim.add(new THREE.CylinderGeometry(0.1, 0.13, 0.17, 10), '#f0a43a', { x: -0.95, y: 4.0, z: -0.35 });

    trim.parts.push(...flat.parts);

    plainParts(trim, flat => {
      // Amber marker lamps along the bed, and red ones at the back.
      for (const side of [-1, 1]) {
        for (const z of [1.2, 3.2, 5.2]) flat.box(0.04, 0.08, 0.3, '#e39a3b', { x: side * 1.27, y: 1.4, z });
        flat.box(0.04, 0.08, 0.3, '#b8452f', { x: side * 1.27, y: 1.4, z: 6.85 });
      }
    });

    // Built from the front of its cab, but standing with its middle halfway between the front
    // axle and the middle of the back ones, as the others do, so it turns about the right place.
    const back = (wheels[0].z + (wheels[2].z + wheels[4].z) / 2) / 2;
    for (const builder of [painted, trim]) for (const part of builder.parts) part.translate(0, 0, -back);
    const shift = ([x, y, z, ...rest]) => [x, y, z - back, ...rest];
    for (const wheel of wheels) wheel.z -= back;

    return {
      wheels,
      headlamps: { x: 0.8, y: 0.82, z: -2.47 - back, square: true, size: [0.42, 0.2] },
      brakeLights: { x: 0.9, y: 0.95, z: 7.36 - back },
      reverseLights: { x: 0.5, y: 0.95, z: 7.36 - back, size: [0.14, 0.12] },
      mounts: {
        flag: shift([0.95, 3.88, -0.3]),
        teddy: shift([-0.45, 3.86, -1.75]),
        winch: shift([0, 0.35, -2.56]),
        hitch: shift([0, 0.83, 7.64]),
      },
      tent: shift([0, 3.88, -1.05, 1.9, 1.42]),
      // The deck between the headboard and the ramps, which carries the digger to begin with.
      bed: { at: shift([0, deck, 3.45]), width: 2.3, length: 6.3, height: 2.3, load: 'digger' },
      voice: { engine: 1, set: 'heavy', horn: 'air' },
      camera: 1.6,
    };
  },

  expedition(painted, trim, cargo) {
    // An expedition truck on a 1960s Unimog 406: a short rounded bonnet and a narrow upright cab
    // with a flat windscreen on portal axles, which lift the axles well clear of the ground, and
    // a cream habitation box behind the cab. The cab takes the paint; the box stays cream.
    const flat = new PartsBuilder();
    const wheels = [-1.03, 1.03].flatMap(x =>
      [-1.7, 1.45].map(z => ({ x, z, radius: 0.72, width: 0.5, hub: '#c8c0a4', lugs: 14 })),
    );
    const sand = '#9aa39c';
    const hull = '#d9ccaa';

    // The bonnet, lofted through rounded sections: narrow at the grille and wider at the cab.
    const section = (width, low, high, round) => {
      const half = width / 2;
      const k = 1 - Math.SQRT1_2;
      const right = [
        [half - 0.1, low],
        [half, low + 0.1],
        [half, high - round],
        [half - k * round, high - k * round],
        [half - round, high],
      ];
      return [...right, ...right.map(([x, y]) => [-x, y]).reverse()];
    };
    painted.add(
      loft([
        [-2.4, section(1.3, 1.42, 1.86, 0.2)],
        [-2.3, section(1.52, 1.36, 1.94, 0.22)],
        [-1.1, section(1.68, 1.34, 2.02, 0.22)],
      ]),
      '#ffffff',
    );
    arches(
      painted,
      wheels.filter(wheel => wheel.z < 0),
    );
    trim.box(0.7, 0.36, 0.05, RUBBER, { y: 1.62, z: -2.41 }); // the grille, with its bars
    for (let i = -2; i <= 2; i++) trim.box(0.05, 0.3, 0.025, METAL, { x: i * 0.12, y: 1.62, z: -2.44 });

    // The cab: a lower body in paint and glass all round above it between the pillars, a flat
    // windscreen with its wipers, a roof that reaches forward a little, and a light bar on top.
    painted.box(1.84, 0.62, 1.6, '#ffffff', { y: 1.82, z: -0.3 });
    trim.box(1.78, 0.72, 1.56, GLASS, { y: 2.5, z: -0.3 });
    wipers(trim, { width: 1.78, height: 0.72, depth: 1.56, y: 2.5, z: -0.3 });
    painted.box(1.9, 0.1, 1.72, '#ffffff', { y: 2.91, z: -0.3 });
    for (const side of [-1, 1]) {
      for (const z of [-1.04, -0.35, 0.44]) painted.box(0.1, 0.74, 0.13, '#ffffff', { x: side * 0.92, y: 2.5, z });
      trim.box(0.05, 0.06, 0.27, CREAM, { x: side * 0.95, y: 1.9, z: -0.62 }); // door handles
      trim.box(0.04, 0.62, 0.04, RUBBER, { x: side * 0.93, y: 1.82, z: -0.35 }); // door seams
      // Big square mirrors on arms, and a step under each door.
      trim.beam({ x: side * 0.95, y: 2.5, z: -1.05 }, { x: side * 1.2, y: 2.5, z: -1.12 }, 0.05, DARK);
      painted.box(0.1, 0.5, 0.28, '#ffffff', { x: side * 1.27, y: 2.5, z: -1.12 });
      trim.box(0.08, 0.4, 0.02, '#b9cfd0', { x: side * 1.27, y: 2.5, z: -0.97 });
      trim.box(0.34, 0.06, 0.45, DARK, { x: side * 1.0, y: 1.22, z: -0.3 });
      trim.box(0.1, 0.3, 0.1, DARK, { x: side * 0.86, y: 1.4, z: -0.3 });
    }
    trim.box(1.7, 0.2, 1.6, DARK, { y: 1.42, z: -0.3 }); // the floor of the cab
    trim.box(1.3, 0.08, 0.1, DARK, { y: 3.04, z: -1.0 }); // the light bar
    for (const x of [-0.5, 0.5]) trim.box(0.06, 0.06, 0.06, DARK, { x, y: 2.99, z: -1.0 });
    for (const x of [-0.5, -0.17, 0.17, 0.5]) flat.box(0.22, 0.12, 0.05, '#fff3ce', { x, y: 3.04, z: -1.06 });

    // The snorkel up the right-hand pillar, with its head facing forward over the roof.
    trim.add(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 8), DARK, { x: 1.03, y: 2.52, z: -1.16 });
    trim.add(new THREE.CylinderGeometry(0.1, 0.09, 0.28, 8), DARK, { x: 1.03, y: 3.34, z: -1.24, rx: Math.PI / 2 });
    trim.box(0.06, 0.06, 0.18, DARK, { x: 1.03, y: 3.27, z: -1.16 });

    // The chassis: a ladder frame, bumpers at both ends, the axles with their portals (the gear
    // boxes that carry each wheel's hub below the axle tube) and the differentials.
    for (const side of [-1, 1]) {
      trim.box(0.2, 0.26, 6.0, DARK, { x: side * 0.55, y: 1.18, z: 0.55 });
      trim.box(0.24, 0.5, 0.3, DARK, { x: side * 0.55, y: 1.5, z: 0.85 }); // what carries the box
      trim.box(0.24, 0.5, 0.3, DARK, { x: side * 0.55, y: 1.5, z: 3.0 });
    }
    trim.box(1.9, 0.3, 0.22, DARK, { y: 1.1, z: -2.52 });
    trim.box(1.9, 0.34, 0.22, DARK, { y: 1.0, z: 3.3 });
    for (const z of [-1.7, 1.45]) {
      trim.box(1.32, 0.14, 0.16, DARK, { y: 0.98, z });
      trim.box(0.42, 0.34, 0.46, METAL, { y: 0.84, z });
      for (const side of [-1, 1]) trim.box(0.2, 0.46, 0.28, '#4a504b', { x: side * 0.66, y: 0.88, z });
    }

    // The habitation box: cream, with rounded edges, two small windows each side, a roof hatch
    // and the rack above, a door at the back with its ladder folded up against it, the spare wheel beside
    // it and sand ladders along both sides.
    const crate = (inset, front) => {
      const [low, high] = [1.74 + inset, 3.58 - inset];
      return [front, section(2.16 - inset * 2, low, high, 0.22)];
    };
    trim.add(loft([crate(0.1, 0.62), crate(0, 0.74), crate(0, 3.5), crate(0.1, 3.62)]), CREAM);
    trim.box(1.8, 0.4, 0.14, DARK, { y: 1.9, z: 0.5 }); // the bellows between cab and box
    for (const side of [-1, 1]) {
      for (const z of [1.5, 2.7]) {
        flat.box(0.03, 0.46, 0.62, '#b9ad8c', { x: side * 1.095, y: 2.75, z });
        flat.box(0.03, 0.34, 0.5, GLASS, { x: side * 1.11, y: 2.75, z });
      }
      // A sand ladder: a perforated plate on three brackets.
      flat.box(0.025, 0.34, 2.6, sand, { x: side * 1.14, y: 3.2, z: 2.1 });
      for (let k = 0; k < 7; k++) flat.box(0.03, 0.14, 0.2, DARK, { x: side * 1.15, y: 3.2, z: 0.95 + k * 0.37 });
      for (const z of [0.9, 2.1, 3.3]) flat.box(0.08, 0.06, 0.08, DARK, { x: side * 1.1, y: 3.2, z });
    }
    // The door, in a frame, with its handle, hinges and the ladder.
    flat.box(0.82, 1.54, 0.03, '#b9ad8c', { x: 0.64, y: 2.62, z: 3.63 });
    flat.box(0.74, 1.46, 0.03, hull, { x: 0.64, y: 2.62, z: 3.65 });
    flat.box(0.05, 0.22, 0.05, DARK, { x: 0.38, y: 2.62, z: 3.69 });
    for (const y of [2.1, 2.62, 3.14]) flat.box(0.06, 0.1, 0.05, DARK, { x: 0.99, y, z: 3.68 });
    flat.box(0.76, 0.06, 0.12, DARK, { x: 0.64, y: 1.9, z: 3.68 });
    // The ladder is stowed folded up flat against the door.
    for (const x of [0.5, 0.86]) flat.beam({ x, y: 1.98, z: 3.7 }, { x, y: 3.28, z: 3.7 }, 0.06, METAL, 0.04);
    for (let k = 0; k <= 6; k++) flat.box(0.4, 0.04, 0.05, METAL, { x: 0.68, y: 2.05 + k * 0.19, z: 3.7 });
    // The spare wheel on a bracket at the left of the door.
    trim.add(new THREE.CylinderGeometry(0.66, 0.66, 0.3, 14), RUBBER, { x: -0.38, y: 2.7, z: 3.8, rx: Math.PI / 2 });
    trim.add(new THREE.CylinderGeometry(0.36, 0.36, 0.32, 10), '#c8c0a4', {
      x: -0.38,
      y: 2.7,
      z: 3.8,
      rx: Math.PI / 2,
    });
    trim.box(0.24, 0.24, 0.2, DARK, { x: -0.38, y: 2.7, z: 3.7 });

    // The hatch on the roof, and the rack: rails on legs with cross bars, where the roof tent
    // goes and the jerry cans ride when it isn't up.
    trim.box(0.64, 0.08, 0.64, hull, { y: 3.62, z: 1.0 });
    flat.box(0.4, 0.03, 0.4, GLASS, { y: 3.675, z: 1.0 });
    for (const side of [-1, 1]) {
      trim.box(0.06, 0.06, 2.9, METAL, { x: side * 0.8, y: 3.68, z: 2.05 });
      for (const z of [0.62, 1.45, 2.4, 3.4]) flat.box(0.06, 0.12, 0.06, METAL, { x: side * 0.8, y: 3.64, z });
    }
    for (const z of [0.62, 1.45, 2.4, 3.4]) trim.box(1.66, 0.05, 0.06, METAL, { y: 3.7, z });
    const can = (parts, x, y, z, color) => {
      parts.box(0.36, 0.5, 0.17, color, { x, y, z });
      parts.box(0.12, 0.05, 0.05, DARK, { x: x - 0.1, y: y + 0.27, z }); // the handle
      parts.box(0.08, 0.06, 0.08, '#b9bdb3', { x: x + 0.12, y: y + 0.27, z }); // the cap
    };
    for (const [x, z] of [
      [-0.45, 2.4],
      [0, 2.4],
      [0.45, 2.4],
    ]) {
      can(cargo, x, 3.98, z, '#667744');
    }
    cargo.box(1.3, 0.18, 0.5, '#8a6446', { y: 3.83, z: 3.3 }); // a bundle of canvas
    // Two more at the back, on the bumper, where they stay whatever is on the roof.
    for (const x of [-0.85, -0.4]) can(flat, x, 1.42, 3.3, '#667744');

    // The rear mudguards, hung from the box high enough for the wheels to rise into them, with a flap behind each wheel.
    for (const side of [-1, 1]) {
      trim.box(0.7, 0.14, 1.7, DARK, { x: side * 1.03, y: 1.78, z: 1.45 });
      trim.box(0.6, 0.64, 0.03, DARK, { x: side * 1.03, y: 1.3, z: 2.32 });
    }

    trim.parts.push(...flat.parts);

    plainParts(trim, flat => {
      for (const side of [-1, 1]) {
        // Amber indicators on the bumper, and clearance lamps on the top corners of the box.
        flat.box(0.2, 0.1, 0.04, '#e39a3b', { x: side * 0.78, y: 1.1, z: -2.65 });
        flat.box(0.2, 0.08, 0.05, '#e39a3b', { x: side * 0.7, y: 3.5, z: 0.68 });
        flat.box(0.2, 0.08, 0.05, '#b8452f', { x: side * 1.0, y: 3.5, z: 3.65 });
      }
    });

    return {
      wheels,
      headlamps: { x: 0.52, y: 1.62, z: -2.41, radius: 0.15 },
      brakeLights: { x: 0.8, y: 1.0, z: 3.43, size: [0.2, 0.14] },
      reverseLights: { x: 0.52, y: 1.0, z: 3.43, size: [0.12, 0.14] },
      mounts: {
        flag: [0.8, 3.7, 3.3],
        teddy: [-0.45, 2.96, -0.3],
        winch: [0, 0.83, -2.73],
        hitch: [0, 0.91, 3.69],
      },
      tent: [0, 3.7, 2.5, 1.9, 1.2],
      voice: { engine: 0.94, set: 'heavy', diesel: 0.3 },
      camera: 1.25,
    };
  },

  hyundai(painted, trim, cargo) {
    // A rally car: a short hatchback on very wide arches, with a big wing, painted with dark
    // blue arches, roof and wing, and red stripes.
    const navy = '#1f2b4b';
    const red = '#d0392f';
    const wheels = [-0.86, 0.86].flatMap(x =>
      [-1.3, 1.3].map(z => ({ x, z, radius: 0.42, width: 0.34, hub: '#d6a537' })),
    );
    const [front, back] = wheels;
    const sill = 0.3;
    const arch = 0.54;
    // The middle of the body, and the sides with the arches cut out of them, standing on wide
    // flared arches, with the glass on top. The line under the windows kicks up at the back.
    // A wall inside each side closes off the arches above the bonnet.
    const nose = [
      [-2.02, sill],
      [-2.08, 0.38],
      [-2.08, 0.66],
      [-2.05, 0.8],
    ];
    const tail = [
      [1.86, 1.13],
      [2.0, 0.98],
      [2.04, 0.9],
      [2.07, 0.62],
      [2.03, sill],
    ];
    painted.add(profile([...nose, [-1.94, 0.86], [-0.86, 0.99], [1.0, 1.06], ...tail], 1.32), '#ffffff');
    const outline = [...nose, [-1.9, 0.92], [-1.62, 1.05], [-0.9, 1.03], [-0.8, 0.995], [1.0, 1.06], ...tail];
    const wall = profile(outline, 0.04);
    const flank = profile([...outline, ...archCut(back, arch, sill), ...archCut(front, arch, sill)], 0.24);
    const flares = [profile(archBand(front, arch, 0.61, sill), 0.36), profile(archBand(back, arch, 0.6, sill), 0.36)];
    wheelWells(trim, wheels, arch, sill, 0.695);
    trim.add(
      profile(
        [
          [-0.86, 0.99],
          [-0.1, 1.44],
          [1.4, 1.46],
          [1.86, 1.13],
          [1.0, 1.06],
        ],
        1.5,
      ),
      GLASS,
    );
    trim.box(1.56, 0.06, 1.54, navy, { y: 1.47, z: 0.65 }); // roof
    for (const side of [-1, 1]) {
      painted.add(wall, '#ffffff', { x: side * 0.66 });
      painted.add(flank, '#ffffff', { x: side * 0.8 });
      for (const flare of flares) trim.add(flare, navy, { x: side * 0.86 });
      // Dark pillars, and a painted one at the back.
      trim.beam({ x: side * 0.755, y: 0.99, z: -0.86 }, { x: side * 0.755, y: 1.44, z: -0.1 }, 0.03, navy, 0.07);
      trim.box(0.03, 0.44, 0.1, navy, { x: side * 0.755, y: 1.22, z: 0.32 });
      painted.add(
        profile(
          [
            [1.0, 1.06],
            [1.0, 1.455],
            [1.4, 1.46],
            [1.86, 1.13],
          ],
          0.03,
        ),
        '#ffffff',
        { x: side * 0.755 },
      );
      trim.box(0.2, 0.12, 0.16, navy, { x: side * 0.86, y: 1.06, z: -0.66 }); // mirrors
      trim.box(0.04, 0.08, 0.02, '#b9cfd0', { x: side * 0.86, y: 1.06, z: -0.575 });
      // Side skirts, red and orange stripes sweeping back along the doors, and the race number.
      trim.box(0.08, 0.1, 1.48, DARK, { x: side * 0.95, y: 0.35 });
      trim.box(0.02, 0.22, 1.5, navy, { x: side * 0.925, y: 0.44 });
      trim.box(0.02, 0.07, 1.48, red, { x: side * 0.928, y: 0.62, rx: -0.12 });
      trim.box(0.02, 0.04, 0.8, '#e58a3a', { x: side * 0.925, y: 0.7, z: -0.3, rx: -0.12 });
      roundel(trim, side, { x: side * 0.935, y: 0.82, z: 0.36 });
      // Mud flaps behind the wheels, and two little wings on each corner of the front bumper.
      for (const z of [-0.77, 1.85]) trim.box(0.34, 0.26, 0.025, DARK, { x: side * 0.86, y: 0.27, z });
      for (const y of [0.44, 0.58]) {
        trim.box(0.14, 0.025, 0.16, DARK, { x: side * 0.99, y, z: -1.98, rz: side * 0.25 });
      }
      // The brake ducts in the bumper, and vents in the bonnet either side of the stripe.
      trim.box(0.18, 0.16, 0.03, DARK, { x: side * 0.8, y: 0.47, z: -2.09 });
      trim.box(0.36, 0.02, 0.34, DARK, { x: side * 0.36, y: 0.955, z: -1.2, rx: -0.12 });
      trim.box(0.05, 0.02, 1.05, red, { x: side * 0.13, y: 0.926, z: -1.43, rx: -0.12 });
      // Big end plates for the wing.
      trim.add(
        profile(
          [
            [1.58, 1.63],
            [2.1, 1.66],
            [2.08, 1.34],
            [1.72, 1.4],
          ],
          0.03,
        ),
        navy,
        { x: side * 0.92 },
      );
      trim.box(0.04, 0.3, 0.14, DARK, { x: side * 0.3, y: 1.39, z: 1.72 }); // the wing's posts
    }
    // The bonnet stripe, the grilles in a dark blue bumper, the splitter with a red edge, and the wing.
    trim.box(0.18, 0.02, 1.05, navy, { y: 0.927, z: -1.43, rx: -0.12 });
    trim.box(0.9, 0.07, 0.03, DARK, { y: 0.74, z: -2.065 });
    trim.box(1.86, 0.3, 0.02, navy, { y: 0.47, z: -2.083 });
    trim.box(1.28, 0.22, 0.03, DARK, { y: 0.47, z: -2.09 });
    trim.box(2.0, 0.04, 0.3, DARK, { y: 0.29, z: -2.0 });
    trim.box(2.0, 0.025, 0.03, red, { y: 0.3, z: -2.15 });
    trim.box(1.86, 0.04, 0.44, navy, { y: 1.57, z: 1.84, rx: -0.12 });
    // At the back: a dark strip between the lamps, and the diffuser with its fins and the exhaust.
    trim.box(0.98, 0.06, 0.03, DARK, { y: 0.94, z: 2.03 });
    trim.box(1.5, 0.14, 0.26, DARK, { y: 0.37, z: 1.98 });
    for (const x of [-0.4, 0, 0.4]) trim.box(0.03, 0.14, 0.24, navy, { x, y: 0.3, z: 2.0 });
    trim.add(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10), METAL, { x: 0.55, y: 0.37, z: 2.1, rx: Math.PI / 2 });
    // The air scoop on the roof makes way for the roof tent.
    cargo.box(0.32, 0.12, 0.42, red, { y: 1.53, z: 0.2 });
    cargo.box(0.24, 0.07, 0.02, DARK, { y: 1.54, z: -0.015 });

    plainParts(trim, flat => {
      for (const side of [-1, 1]) flat.box(0.03, 0.04, 0.2, CHROME, { x: side * 0.94, y: 0.93, z: -0.2 }); // door handles
      flat.box(0.4, 0.02, 0.02, DARK, { y: 1.05, z: 1.99 }); // the wiper on the back window
    });

    return {
      wheels,
      headlamps: { x: 0.66, y: 0.72, z: -2.07, square: true, size: [0.34, 0.11] },
      brakeLights: { x: 0.64, y: 0.94, z: 2.04, size: [0.3, 0.1] },
      reverseLights: { x: 0.32, y: 0.94, z: 2.04, size: [0.08, 0.08] },
      mounts: {
        flag: [0.65, 1.61, 1.95],
        teddy: [-0.3, 1.5, 0.7],
        winch: [0, 0.37, -2.17],
        hitch: [0, 0.33, 2.3],
      },
      tent: [0, 1.5, 0.6, 1.8, 0.98],
      voice: { engine: 1, set: 'sports' },
    };
  },

  mercedes(painted, trim) {
    // A racing car: low and wide, with a long bonnet, the cabin set far back under a fastback
    // roof, a grille of upright bars and a big wing on curved posts.
    const wheels = [-0.9, 0.9].flatMap(x =>
      [-1.45, 1.35].map(z => ({ x, z, radius: 0.4, width: 0.34, hub: '#45494e' })),
    );
    const [front, back] = wheels;
    const sill = 0.26;
    const arch = 0.51;
    // The middle of the body, the sides with the arches cut out of them, rising over the front
    // wheels and into the haunches at the back, the flared arches and the glass on top. A wall
    // inside each side closes off the arches above the bonnet.
    const nose = [
      [-2.26, sill],
      [-2.33, 0.32],
      [-2.33, 0.6],
      [-2.27, 0.7],
    ];
    const tail = [
      [2.16, 1.01],
      [2.24, 1.03],
      [2.28, 0.9],
      [2.3, 0.56],
      [2.24, sill],
    ];
    painted.add(profile([...nose, [-2.14, 0.75], [-1.5, 0.82], [-0.5, 0.9], [1.52, 0.98], ...tail], 1.36), '#ffffff');
    const outline = [
      ...nose,
      [-2.12, 0.79],
      [-1.88, 0.93],
      [-1.6, 1.01],
      [-1.2, 1.0],
      [-0.86, 0.93],
      [-0.5, 0.905],
      [0.6, 0.95],
      [1.0, 1.04],
      [1.7, 1.06],
      ...tail,
    ];
    const wall = profile(outline, 0.04);
    const flank = profile([...outline, ...archCut(back, arch, sill), ...archCut(front, arch, sill)], 0.26);
    const flares = [profile(archBand(front, arch, 0.57, sill), 0.37), profile(archBand(back, arch, 0.58, sill), 0.37)];
    wheelWells(trim, wheels, arch, sill, 0.715);
    trim.add(
      profile(
        [
          [-0.5, 0.9],
          [0.18, 1.3],
          [0.6, 1.31],
          [1.52, 0.98],
        ],
        1.42,
      ),
      GLASS,
    );
    painted.box(1.44, 0.04, 0.48, '#ffffff', { y: 1.322, z: 0.39 }); // roof
    for (const side of [-1, 1]) {
      painted.add(wall, '#ffffff', { x: side * 0.68 });
      painted.add(flank, '#ffffff', { x: side * 0.83 });
      for (const flare of flares) painted.add(flare, '#ffffff', { x: side * 0.885 });
      // The pillars, and the panel behind the side window.
      painted.beam({ x: side * 0.715, y: 0.9, z: -0.5 }, { x: side * 0.715, y: 1.3, z: 0.18 }, 0.03, '#ffffff', 0.07);
      painted.add(
        profile(
          [
            [0.7, 0.945],
            [0.7, 1.274],
            [1.52, 0.98],
          ],
          0.03,
        ),
        '#ffffff',
        { x: side * 0.715 },
      );
      painted.box(0.2, 0.1, 0.16, '#ffffff', { x: side * 0.84, y: 0.97, z: -0.3 }); // mirrors
      trim.box(0.04, 0.06, 0.02, '#b9cfd0', { x: side * 0.84, y: 0.97, z: -0.215 });
      roundel(trim, side, { x: side * 0.975, y: 0.62, z: 0.1 });
      // Side skirts with the exhausts coming out of them in front of the back wheels.
      trim.box(0.08, 0.1, 1.64, DARK, { x: side * 0.98, y: 0.31, z: -0.04 });
      for (const z of [0.62, 0.75]) {
        trim.add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 6), METAL, { x: side, y: 0.32, z, rz: Math.PI / 2 });
        trim.add(new THREE.CylinderGeometry(0.032, 0.032, 0.002, 6), DARK, {
          x: side * 1.061,
          y: 0.32,
          z,
          rz: Math.PI / 2,
        });
      }
      // Vents: behind the front wheels, on top of the front wings and in the bonnet.
      trim.box(0.02, 0.24, 0.24, DARK, { x: side * 0.965, y: 0.66, z: -0.8 });
      trim.box(0.26, 0.02, 0.5, DARK, { x: side * 0.8, y: 1.016, z: -1.4 });
      for (const z of [-1.55, -1.4, -1.25]) painted.box(0.26, 0.02, 0.03, '#ffffff', { x: side * 0.8, y: 1.03, z });
      trim.box(0.34, 0.02, 0.42, DARK, { x: side * 0.3, y: 0.866, z: -1.0, rx: -0.08 });
      // Air intakes at the corners of the bumper, with two little wings outside each.
      trim.box(0.3, 0.18, 0.03, DARK, { x: side * 0.72, y: 0.42, z: -2.34 });
      for (const y of [0.38, 0.5]) {
        trim.box(0.16, 0.02, 0.2, DARK, { x: side * 0.98, y, z: -2.16, rz: side * 0.2 });
      }
      // The wing's end plates, and its posts curving up from the boot and over onto it.
      trim.box(0.03, 0.3, 0.5, DARK, { x: side * 0.98, y: 1.3, z: 2.1 });
      trim.beam({ x: side * 0.45, y: 0.99, z: 1.84 }, { x: side * 0.45, y: 1.44, z: 1.94 }, 0.04, DARK, 0.1);
      trim.beam({ x: side * 0.45, y: 1.44, z: 1.94 }, { x: side * 0.45, y: 1.37, z: 2.06 }, 0.04, DARK, 0.1);
    }
    // The grille's upright bars, the deep splitter, the wing, a dark strip between the tail
    // lamps and the diffuser.
    trim.box(0.8, 0.26, 0.03, DARK, { y: 0.46, z: -2.34 });
    for (let i = -4; i <= 4; i++) trim.box(0.024, 0.22, 0.02, CHROME, { x: i * 0.085, y: 0.46, z: -2.355 });
    trim.box(2.08, 0.04, 0.4, DARK, { y: 0.22, z: -2.22 });
    trim.box(1.96, 0.04, 0.42, DARK, { y: 1.34, z: 2.08, rx: -0.1 });
    trim.box(0.8, 0.05, 0.03, DARK, { y: 0.86, z: 2.29 });
    trim.box(1.6, 0.16, 0.3, DARK, { y: 0.33, z: 2.2 });
    for (const x of [-0.5, -0.17, 0.17, 0.5]) trim.box(0.03, 0.18, 0.3, DARK, { x, y: 0.28, z: 2.22 });

    plainParts(trim, flat => {
      for (const side of [-1, 1]) flat.box(0.03, 0.04, 0.2, CHROME, { x: side * 0.985, y: 0.78, z: -0.35 }); // door handles
    });

    return {
      plates: false,
      wheels,
      headlamps: { x: 0.7, y: 0.645, z: -2.3, square: true, size: [0.36, 0.09] },
      brakeLights: { x: 0.62, y: 0.86, z: 2.29, size: [0.42, 0.08] },
      reverseLights: { x: 0.26, y: 0.86, z: 2.29, size: [0.08, 0.08] },
      mounts: {
        flag: [0.8, 1.37, 2.15],
        teddy: [-0.3, 1.34, 0.4],
        winch: [0, 0.33, -2.44],
        hitch: [0, 0.3, 2.55],
      },
      tent: [0, 1.34, 0.3, 1.6, 1.0],
      voice: { engine: 1.06, set: 'sports' },
    };
  },

  miata(painted, trim) {
    // A little roadster from 1989: low and rounded, with an oval mouth, lamps that pop up out of
    // the bonnet, the hood folded away behind the seats and small alloy wheels.
    const wheels = [-0.72, 0.72].flatMap(x =>
      [-1.16, 1.1].map(z => ({ x, z, radius: 0.31, width: 0.24, hub: CHROME, holes: 8 })),
    );
    const [front, back] = wheels;
    const sill = 0.24;
    const arch = 0.4;
    // The body is lofted through slices along it, rounded along the top and the bottom and over
    // the nose and the tail, with the arches cut up into it and the cockpit down into it between
    // the doors. The lines along it: the top (the doors' tops beside the cockpit), the bottom,
    // and how far out the sides are.
    const top = [
      [-2.0, 0.53],
      [-1.985, 0.6],
      [-1.955, 0.67],
      [-1.9, 0.73],
      [-1.82, 0.77],
      [-1.74, 0.79],
      [-1.42, 0.835],
      [-1.16, 0.86],
      [-0.56, 0.905],
      [0.75, 0.935],
      [1.3, 0.945],
      [1.7, 0.94],
      [1.86, 0.932],
      [1.93, 0.912],
      [1.97, 0.88],
      [1.993, 0.84],
      [2.0, 0.82],
    ];
    const bottom = [
      [-2.0, 0.34],
      [-1.985, 0.3],
      [-1.955, 0.27],
      [-1.9, 0.25],
      [-1.82, sill],
    ];
    for (const { z, radius } of [front, back]) {
      // Each arch: straight up from the sill to the height of the axle, then round over the wheel.
      const y = radius + 0.06;
      bottom.push([z - arch - 0.004, sill]);
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI - (i / 8) * Math.PI;
        bottom.push([z + Math.cos(a) * arch, y + Math.sin(a) * arch]);
      }
      bottom.push([z + arch + 0.004, sill]);
    }
    bottom.push([1.82, sill], [1.9, 0.25], [1.955, 0.27], [1.985, 0.3], [2.0, 0.34]);
    const sides = [
      [-2.0, 0.6],
      [-1.985, 0.7],
      [-1.955, 0.78],
      [-1.9, 0.825],
      [-1.82, 0.84],
      [1.84, 0.84],
      [1.91, 0.825],
      [1.96, 0.8],
      [1.99, 0.775],
      [2.0, 0.76],
    ];
    const cockpit = [-0.378, 0.684];
    const floor = 0.44;
    const door = 0.72; // the inside of the doors
    const slice = z => {
      const [low, high, half] = [along(bottom, z), along(top, z), along(sides, z)];
      const dip = z >= cockpit[0] && z <= cockpit[1] ? floor : high;
      // Rolled along the sill but not round the arches, and along the top, in two facets.
      const under = low < sill + 0.11 ? 0.035 : 0;
      const round = Math.min(0.07, high - low - under);
      const k = 1 - Math.SQRT1_2;
      const right = [
        [half - under, low],
        [half, low + under],
        [half, high - round],
        [half - k * round, high - k * round],
        [half - round, high],
        [Math.min(door, half - round), high],
        [Math.min(door, half - round), dip],
      ];
      const left = right.map(([x, y]) => [-x, y]).reverse();
      return [z, [...right, ...left]];
    };
    const stations = [...top, ...bottom, ...sides].map(([z]) => z);
    stations.push(cockpit[0] - 0.003, cockpit[0], cockpit[1], cockpit[1] + 0.003);
    const slices = [...new Set(stations.map(z => Math.round(z * 1e4) / 1e4))].sort((a, b) => a - b).map(slice);
    painted.add(loft(slices), '#ffffff');
    wheelWells(trim, wheels, arch, sill, 0.58);

    // The cockpit: carpet, a dashboard with the dials' hood and the steering wheel, a console
    // between the seats, the doors lined inside, and the hood folded away behind the seats.
    const seat = '#3d4247';
    trim.box(door * 2 - 0.01, 0.02, 1.04, DARK, { y: floor + 0.01, z: 0.152 });
    trim.box(door * 2 - 0.01, 0.47, 0.03, DARK, { y: 0.68, z: -0.37 });
    trim.box(0.34, 0.08, 0.14, DARK, { x: -0.34, y: 0.94, z: -0.31 });
    trim.beam({ x: -0.34, y: 0.72, z: -0.36 }, { x: -0.34, y: 0.79, z: -0.2 }, 0.05, DARK);
    trim.add(new THREE.TorusGeometry(0.15, 0.02, 4, 12), DARK, { x: -0.34, y: 0.8, z: -0.18, rx: -0.42 });
    trim.box(0.16, 0.14, 0.7, DARK, { y: floor + 0.09, z: 0.0 });
    trim.box(door * 2 - 0.01, 0.46, 0.015, DARK, { y: 0.69, z: 0.666 });
    for (const side of [-1, 1]) {
      trim.box(0.012, 0.42, 1.03, DARK, { x: side * (door - 0.012), y: 0.67, z: 0.152 });
      // A seat: the cushion, the back leaning a little and the headrest.
      const x = side * 0.34;
      trim.box(0.44, 0.1, 0.46, seat, { x, y: 0.51, z: 0.3 });
      trim.box(0.44, 0.5, 0.1, seat, { x, y: 0.805, z: 0.56, rx: 0.22 });
      trim.box(0.3, 0.14, 0.1, seat, { x, y: 1.12, z: 0.63, rx: 0.22 });
    }
    trim.add(
      profile(
        [
          [0.69, 0.93],
          [0.7, 0.99],
          [0.75, 1.03],
          [0.92, 1.03],
          [0.99, 0.99],
          [1.01, 0.94],
        ],
        1.32,
      ),
      '#2b2f33',
    );

    // The windscreen in its black frame, with the wipers lying along the bottom of the glass.
    const rake = Math.atan2(0.36, 0.44);
    const glass = (s, out) => ({
      y: 0.905 + Math.sin(rake) * s + Math.cos(rake) * out,
      z: -0.56 + Math.cos(rake) * s - Math.sin(rake) * out,
    });
    trim.box(1.34, 0.012, 0.57, GLASS, { ...glass(0.285, 0.008), rx: -rake });
    trim.box(1.38, 0.05, 0.06, DARK, { ...glass(0.57, 0.012), rx: -rake });
    for (const side of [-1, 1]) {
      trim.beam({ x: side * 0.69, ...glass(0, 0.012) }, { x: side * 0.68, ...glass(0.57, 0.012) }, 0.05, DARK, 0.06);
      trim.box(0.46, 0.015, 0.02, DARK, { x: side * 0.27 - 0.06, ...glass(0.07, 0.032), rx: -rake });
    }

    for (const side of [-1, 1]) {
      // Black mirrors on short arms at the front of the doors, the door's seams and its handle.
      trim.beam({ x: side * 0.8, y: 0.9, z: -0.47 }, { x: side * 0.9, y: 0.97, z: -0.46 }, 0.03, DARK);
      trim.box(0.12, 0.09, 0.14, DARK, { x: side * 0.94, y: 0.98, z: -0.46 });
      trim.box(0.09, 0.065, 0.02, '#b9cfd0', { x: side * 0.94, y: 0.98, z: -0.385 });
      for (const z of [-0.72, 0.44]) trim.box(0.012, 0.52, 0.012, RUBBER, { x: side * 0.846, y: 0.56, z });
      trim.box(0.02, 0.035, 0.12, DARK, { x: side * 0.846, y: 0.8, z: 0.34 });
      // Little marker lamps on the wings, the indicators in the bumper beside the mouth, and
      // the tail lamps in rounded black surrounds, with the indicator outside and the reversing
      // lamp inside the red one.
      trim.box(0.02, 0.05, 0.11, '#e39a3b', { x: side * 0.846, y: 0.6, z: -1.72 });
      trim.box(0.02, 0.05, 0.11, '#b8452f', { x: side * 0.846, y: 0.62, z: 1.72 });
      trim.box(0.13, 0.06, 0.03, '#e39a3b', { x: side * 0.46, y: 0.43, z: -2.0 });
      trim.add(roundedPanel(0.46, 0.16, 0.04, 0.025), DARK, { x: side * 0.51, y: 0.665, z: 1.995 });
      trim.box(0.1, 0.12, 0.06, '#e39a3b', { x: side * 0.675, y: 0.665, z: 2.0 });
    }
    // The oval mouth in the nose, and the exhaust.
    trim.add(new THREE.CylinderGeometry(1, 1, 0.03, 16), DARK, {
      y: 0.42,
      z: -2.0,
      rx: Math.PI / 2,
      sx: 0.24,
      sz: 0.055,
    });
    trim.add(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), CHROME, { x: 0.42, y: 0.3, z: 1.97, rx: Math.PI / 2 });
    // A roll hoop behind the seats, on a chrome tube either side.
    for (const side of [-1, 1])
      trim.beam({ x: side * 0.34, y: 0.7, z: 0.86 }, { x: side * 0.34, y: 1.26, z: 0.86 }, 0.05, CHROME);
    trim.box(0.74, 0.05, 0.05, CHROME, { y: 1.26, z: 0.86 });

    // The pop-up lamps, each built standing up, turning on a hinge at the back of its lid: a
    // black box with the lamp in its front and a painted lid on top, which lies in the bonnet
    // when it is folded down, in a black recess that shows once it stands up. `lift` is how far
    // the lid tips up when it stands, and `reach` where its front edge gets to then.
    const lift = 0.62;
    const bonnet = along(top, -1.42);
    const slope = Math.atan2(bonnet - along(top, -1.74), 0.32);
    const hinge = [0.52, bonnet - 0.008, -1.42];
    const lid = new PartsBuilder({ bevel: BEVEL });
    const housing = new PartsBuilder({ bevel: BEVEL });
    const lens = new PartsBuilder();
    const reach = [-Math.cos(lift) * 0.32, Math.sin(lift) * 0.32];
    housing.add(profile([[0, 0], reach, [reach[0], -0.03], [0, -0.06]], 0.36), DARK);
    lid.box(0.38, 0.03, 0.33, '#ffffff', {
      y: Math.sin(lift) * 0.165 + Math.cos(lift) * 0.015,
      z: -Math.cos(lift) * 0.165 + Math.sin(lift) * 0.015,
      rx: lift,
    });
    lens.add(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12), '#ffffff', {
      y: reach[1] - 0.1,
      z: reach[0] - 0.005,
      rx: Math.PI / 2,
    });
    for (const side of [-1, 1]) {
      trim.box(0.4, 0.03, 0.35, DARK, {
        x: side * hinge[0],
        y: bonnet - Math.sin(slope) * 0.165 - Math.cos(slope) * 0.004,
        z: hinge[2] - Math.cos(slope) * 0.165 + Math.sin(slope) * 0.004,
        rx: -slope,
      });
    }

    return {
      wheels,
      // The lamps are in the pop-ups: the beam shines from just in front of the nose, clear of the bonnet.
      headlamps: { x: hinge[0], y: 0.9, z: -2.08 },
      popups: { painted: lid, parts: housing, lenses: lens, hinge, down: -(lift + slope) },
      brakeLights: { x: 0.51, y: 0.665, z: 2.0, size: [0.2, 0.12] },
      reverseLights: { x: 0.355, y: 0.665, z: 2.0, size: [0.07, 0.12] },
      mounts: {
        flag: [0.6, 0.935, 1.72],
        teddy: [0.34, 0.56, 0.28],
        winch: [0, 0.29, -2.07],
        hitch: [0, 0.42, 2.2],
      },
      tent: [0, 1.0, 1.38, 0.62],
      openTop: true,
      voice: { engine: 1.12, set: 'petrol' },
    };
  },
  towtruck(painted, trim) {
    // A recovery truck from the 1950s: a rounded bonnet between separate wings, a short cab with a
    // split windscreen and a bar of two amber beacons on its roof, tool boxes either side of a
    // short deck, a boom with a winch at its foot and a hook hanging from its head, and a wheel-lift
    // folded up at the back (see `lift`), which takes up a broken-down car by its front wheels.
    const flat = new PartsBuilder();
    const wheels = [-0.95, 0.95].flatMap(x => [
      { x, z: -1.6, radius: 0.5, width: 0.34 },
      { x, z: 1.6, radius: 0.5, width: 0.44 },
    ]);
    const fronts = wheels.filter(wheel => wheel.z < 0);
    const backs = wheels.filter(wheel => wheel.z > 0);

    // The chassis: a ladder frame, a push bumper at the front and a cross member at the back,
    // which the wheel-lift hangs from and the tow ball sits under.
    for (const side of [-1, 1]) trim.box(0.14, 0.24, 5.66, DARK, { x: side * 0.42, y: 0.74, z: 0.15 });
    trim.box(2.0, 0.24, 0.2, DARK, { y: 0.74, z: -2.72 });
    for (const side of [-1, 1]) trim.box(0.2, 0.34, 0.08, RUBBER, { x: side * 0.62, y: 0.76, z: -2.84 });
    trim.box(1.3, 0.26, 0.16, DARK, { y: 0.8, z: 2.92 });

    // The bonnet, lofted through rounded sections, narrow at the grille, with louvres down its
    // sides, and the grille in a chrome surround.
    painted.add(
      loft([
        [-2.5, rounded(1.02, 0.9, 1.44, 0.16)],
        [-2.42, rounded(1.14, 0.88, 1.52, 0.2)],
        [-0.96, rounded(1.22, 0.88, 1.6, 0.22)],
      ]),
      '#ffffff',
    );
    trim.box(0.84, 0.46, 0.04, CHROME, { y: 1.15, z: -2.515 });
    trim.box(0.74, 0.38, 0.03, DARK, { y: 1.15, z: -2.535 });
    for (let i = -3; i <= 3; i++) trim.box(0.035, 0.36, 0.02, CHROME, { x: i * 0.1, y: 1.15, z: -2.55 });

    // The wings: each a curved guard over the front wheel, reaching back to the running board
    // under the door, with a round lamp in a pod on top of it.
    const [cz, cy] = [fronts[0].z, fronts[0].radius + 0.06];
    const arc = (radius, from, to, steps = 8) =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const a = from + ((to - from) * i) / steps;
        return [cz + Math.cos(a) * radius, cy + Math.sin(a) * radius];
      });
    const wing = [...arc(0.8, 0.12, Math.PI - 0.05), ...arc(0.7, Math.PI - 0.05, 0.12)];
    for (const side of [-1, 1]) {
      painted.add(profile(wing, 0.57), '#ffffff', { x: side * 0.845 });
      trim.box(0.5, 0.06, 1.55, RUBBER, { x: side * 0.87, y: 0.68, z: -0.25 }); // the running board
      for (const z of [-0.6, 0.2]) trim.box(0.24, 0.06, 0.1, DARK, { x: side * 0.56, y: 0.69, z });
      painted.add(new THREE.CylinderGeometry(0.17, 0.15, 0.24, 12), '#ffffff', {
        x: side * 0.86,
        y: 1.3,
        z: -2.03,
        rx: Math.PI / 2,
      });
      trim.box(0.12, 0.16, 0.16, DARK, { x: side * 0.86, y: 1.16, z: -1.98 });
      for (const y of [1.28, 1.36, 1.44]) flat.box(0.02, 0.035, 0.32, DARK, { x: side * 0.6, y, z: -1.7 });
    }
    wheelWells(trim, fronts, 0.7, 0.88, 0.58);

    // The cab: painted up to the window line, a split windscreen with its wipers, glass all round
    // above between the pillars, a rounded roof and big mirrors on arms.
    painted.box(1.84, 0.8, 1.42, '#ffffff', { y: 1.24, z: -0.3 });
    trim.box(1.78, 0.6, 1.36, GLASS, { y: 1.92, z: -0.3 });
    wipers(trim, { width: 1.78, height: 0.6, depth: 1.36, y: 1.92, z: -0.3 });
    painted.box(0.08, 0.6, 0.06, '#ffffff', { y: 1.92, z: -0.99 });
    painted.add(
      loft([
        [-1.05, rounded(1.9, 2.18, 2.42, 0.12)],
        [0.45, rounded(1.9, 2.18, 2.42, 0.12)],
      ]),
      '#ffffff',
    );
    for (const side of [-1, 1]) {
      for (const z of [-0.96, 0.12, 0.36]) painted.box(0.1, 0.62, 0.12, '#ffffff', { x: side * 0.91, y: 1.92, z });
      for (const z of [-0.94, 0.13]) trim.box(0.03, 0.74, 0.03, RUBBER, { x: side * 0.925, y: 1.25, z }); // door seams
      trim.box(0.05, 0.05, 0.2, CHROME, { x: side * 0.94, y: 1.5, z: -0.05 }); // door handles
      trim.beam({ x: side * 0.92, y: 1.72, z: -0.9 }, { x: side * 1.2, y: 1.78, z: -0.95 }, 0.04, DARK);
      trim.beam({ x: side * 0.92, y: 2.12, z: -0.9 }, { x: side * 1.2, y: 2.06, z: -0.95 }, 0.04, DARK);
      trim.box(0.07, 0.4, 0.18, DARK, { x: side * 1.22, y: 1.92, z: -0.95 });
      trim.box(0.05, 0.34, 0.02, '#b9cfd0', { x: side * 1.22, y: 1.92, z: -0.855 });
    }

    // The light bar across the front of the roof: the two beacons turn on it (see `beacons`),
    // with small amber lamps between them.
    trim.box(1.24, 0.07, 0.2, DARK, { y: 2.43, z: -0.78 });

    // The tool boxes either side of the deck, standing over the back wheels with an arch cut up
    // into each, with two doors along the outside and a chrome handle on each.
    const toolbox = [[0.5, 0.92], [0.5, 1.78], [2.62, 1.78], [2.62, 0.92], ...archCut(backs[0], 0.7, 0.92)];
    for (const side of [-1, 1]) {
      painted.add(profile(toolbox, 0.66), '#ffffff', { x: side * 0.83 });
      flat.box(0.02, 0.03, 2.1, DARK, { x: side * 1.165, y: 1.3, z: 1.56 });
      flat.box(0.02, 0.42, 0.03, DARK, { x: side * 1.165, y: 1.53, z: 1.56 });
      for (const z of [1.05, 2.07]) flat.box(0.03, 0.04, 0.14, CHROME, { x: side * 1.17, y: 1.56, z });
      // A flap behind each back wheel.
      trim.box(0.5, 0.49, 0.03, DARK, { x: side * 0.95, y: 0.695, z: 2.3 });
    }
    wheelWells(trim, backs, 0.7, 0.92, 0.52);
    trim.box(1.04, 0.06, 2.5, STEEL, { y: 0.96, z: 1.7 }); // the deck

    // The boom: a box section rising from a pivot on the deck to a sheave at its head, raised by a
    // ram, with the winch at its foot, the cable over the sheave and the hook hanging down.
    const foot = { x: 0, y: 1.25, z: 1.0 };
    const head = { x: 0, y: 2.72, z: 2.72 };
    for (const x of [-0.17, 0.17]) trim.box(0.06, 0.42, 0.5, DARK, { x, y: 1.16, z: 1.0 });
    trim.add(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), METAL, { ...foot, rz: Math.PI / 2 });
    trim.beam(foot, head, 0.2, CREAM, 0.24);
    trim.beam(head, { x: 0, y: 2.82, z: 2.84 }, 0.14, CREAM, 0.18);
    for (const x of [-0.1, 0.1]) trim.box(0.03, 0.26, 0.26, DARK, { x, y: 2.78, z: 2.82 });
    trim.add(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10), METAL, { y: 2.78, z: 2.84, rz: Math.PI / 2 });
    trim.beam({ x: 0, y: 0.98, z: 2.06 }, { x: 0, y: 1.66, z: 2.08 }, 0.13, DARK);
    trim.beam({ x: 0, y: 1.6, z: 2.075 }, { x: 0, y: 2.08, z: 2.09 }, 0.06, CHROME);
    trim.box(0.24, 0.08, 0.2, DARK, { y: 1.01, z: 2.06 });
    // The winch drum between two plates, with the cable wound on.
    for (const x of [-0.27, 0.27]) trim.box(0.04, 0.36, 0.38, DARK, { x, y: 1.16, z: 0.72 });
    trim.add(new THREE.CylinderGeometry(0.15, 0.15, 0.5, 10), '#6d726b', { y: 1.18, z: 0.72, rz: Math.PI / 2 });
    for (const x of [-0.23, 0.23]) {
      trim.add(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 10), DARK, { x, y: 1.18, z: 0.72, rz: Math.PI / 2 });
    }
    flat.beam({ x: 0, y: 1.32, z: 0.74 }, { x: 0, y: 2.88, z: 2.8 }, 0.025, '#5a5f5a');
    flat.beam({ x: 0, y: 2.78, z: 2.94 }, { x: 0, y: 2.06, z: 2.94 }, 0.025, '#5a5f5a');
    flat.box(0.1, 0.12, 0.08, DARK, { y: 2.02, z: 2.94 });
    flat.box(0.03, 0.12, 0.03, METAL, { y: 1.91, z: 2.94 });
    flat.box(0.1, 0.03, 0.03, METAL, { x: 0.035, y: 1.86, z: 2.94 });
    flat.box(0.03, 0.06, 0.03, METAL, { x: 0.07, y: 1.89, z: 2.94 });

    // The exhaust stack up behind the cab, with a cap on top.
    trim.add(new THREE.CylinderGeometry(0.05, 0.05, 1.72, 8), CHROME, { x: 0.76, y: 1.74, z: 0.46 });
    trim.box(0.13, 0.03, 0.13, DARK, { x: 0.76, y: 2.62, z: 0.46 });

    trim.parts.push(...flat.parts);

    plainParts(trim, flat => {
      for (const side of [-1, 1]) {
        // Amber indicators on the wings and the backs of the tool boxes, and lamps on the light bar.
        flat.box(0.12, 0.08, 0.05, '#e39a3b', { x: side * 0.86, y: 1.0, z: -2.38 });
        flat.box(0.12, 0.1, 0.04, '#e39a3b', { x: side * 1.04, y: 1.6, z: 2.635 });
        flat.box(0.16, 0.07, 0.04, '#e39a3b', { x: side * 0.13, y: 2.43, z: -0.895 });
      }
    });
    plate(trim, 1.12, 2.62, 1, -0.83);

    // The wheel-lift: an arm hinged at the back of the frame, with a slide inside it that carries
    // the crossbar and a fork at each end, which a car's front tyre sits in. It stands folded up
    // behind the deck, and swings down and slides out to take up a car (see setLift).
    const lift = {
      painted: new PartsBuilder({ bevel: BEVEL }),
      parts: new PartsBuilder({ bevel: BEVEL }),
      slide: new PartsBuilder({ bevel: BEVEL }),
      hinge: [0, 0.82, 2.98],
      // How far it turns up out of the way, down to the ground when it is out and up again with a
      // car on it, and how far the slide comes out.
      folded: -1.4,
      down: 0.36,
      up: 0.12,
      reach: 0.75,
    };
    lift.painted.box(0.24, 0.18, 0.95, '#ffffff', { z: 0.475 });
    lift.parts.add(new THREE.CylinderGeometry(0.1, 0.1, 0.32, 10), DARK, { rz: Math.PI / 2 });
    const yellow = '#c9a24a';
    lift.slide.box(0.16, 0.12, 1.0, STEEL, { z: 0.45 });
    lift.slide.box(2.24, 0.1, 0.12, yellow, { z: 1.0 });
    for (const side of [-1, 1]) {
      lift.slide.box(0.08, 0.08, 0.62, yellow, { x: side * 0.66, y: -0.01, z: 1.31 });
      lift.slide.box(0.5, 0.08, 0.08, yellow, { x: side * 0.9, y: -0.01, z: 1.62 });
    }
    // Where a tyre sits, between the crossbar and the feet of the forks: [y, z] of the middle of the
    // tops of the two in the slide's own frame, and how far apart they are; and the same in the
    // truck's frame with the lift out and up.
    lift.fork = [0.04, 1.32, Math.hypot(0.02, 0.52)];
    lift.cradle = cradleOf(lift);

    return {
      wheels,
      headlamps: { x: 0.86, y: 1.3, z: -2.16, radius: 0.14 },
      brakeLights: { x: 0.83, y: 1.6, z: 2.63, radius: 0.08 },
      reverseLights: { x: 0.62, y: 1.6, z: 2.63, size: [0.1, 0.1] },
      mounts: {
        flag: [0.98, 1.78, 2.48],
        teddy: [-0.42, 2.42, -0.15],
        winch: [0, 0.56, -2.92],
        hitch: [0, 0.66, 3.1],
      },
      tent: [0, 2.39, 0.05, 1.3, 1.1],
      plateEnds: [-1],
      lift,
      // The beacons on the light bar, which turn while the truck has a car in tow, and the hook
      // on the boom, where a rescue's rope is tied.
      beacons: [-0.4, 0.4].map(x => [x, 2.465, -0.78]),
      boom: { hook: [0, 1.88, 2.94] },
      voice: { engine: 0.82, diesel: 0.5 },
      camera: 1.2,
    };
  },
  shorty(painted, trim, cargo) {
    // A little trail car: two doors, short and boxy, on big tyres under dark flared arches, with
    // round lamps either side of a slotted grille, a cream hard top with a rack on it, a snorkel up
    // the windscreen pillar and the spare wheel in a cover on its side-hinged back door.
    const flat = new PartsBuilder();
    const wheels = [-0.76, 0.76].flatMap(x =>
      [-1.05, 1.05].map(z => ({ x, z, radius: 0.46, width: 0.32, hub: CREAM, lugs: 10 })),
    );
    const [front, back] = wheels;
    const sill = 0.72;

    // The body, as a side view with the arches cut up into it, the bonnet rising a little to the
    // windscreen; dark flares round the arches, and walls inside them.
    painted.add(
      bevelledProfile(
        [
          [-1.8, sill],
          [-1.82, 1.2],
          [-1.74, 1.28],
          [-0.62, 1.36],
          [1.74, 1.36],
          [1.8, 1.3],
          [1.8, sill],
          ...archCut(back, 0.66, sill),
          ...archCut(front, 0.66, sill),
        ],
        1.58,
      ),
      '#ffffff',
    );
    for (const wheel of wheels)
      trim.add(profile(archBand(wheel, 0.66, 0.76, sill), 0.2), RUBBER, { x: Math.sign(wheel.x) * 0.84 });
    wheelWells(trim, wheels, 0.66, sill, 0.56);

    // The glass, between the pillars, under the cream hard top.
    trim.add(
      profile(
        [
          [-0.6, 1.34],
          [-0.38, 2.0],
          [1.7, 2.0],
          [1.74, 1.34],
        ],
        1.5,
      ),
      GLASS,
    );
    wipers(trim, { width: 1.4, height: 0.7, depth: 0, y: 1.67, z: -0.49, rx: 0.32 });
    trim.box(1.64, 0.12, 2.2, CREAM, { y: 2.05, z: 0.64 });
    for (const side of [-1, 1]) {
      const x = side * 0.75;
      painted.beam({ x, y: 1.34, z: -0.61 }, { x, y: 2.02, z: -0.38 }, 0.08, '#ffffff');
      painted.box(0.08, 0.66, 0.12, '#ffffff', { x, y: 1.67, z: 0.55 });
      painted.box(0.08, 0.66, 0.1, '#ffffff', { x, y: 1.67, z: 1.69 });
      // The door: its seams, its handle, and a mirror on a short arm at its front corner.
      for (const z of [-0.41, 0.55]) trim.box(0.03, 0.6, 0.03, RUBBER, { x: side * 0.795, y: 1.04, z });
      trim.box(0.04, 0.04, 0.14, CHROME, { x: side * 0.8, y: 1.24, z: 0.4 });
      trim.beam({ x: side * 0.79, y: 1.4, z: -0.45 }, { x: side * 0.92, y: 1.47, z: -0.5 }, 0.035, DARK);
      painted.box(0.07, 0.15, 0.2, '#ffffff', { x: side * 0.95, y: 1.5, z: -0.5 });
      trim.box(0.05, 0.11, 0.02, '#b9cfd0', { x: side * 0.95, y: 1.5, z: -0.395 });
    }

    // The front: round lamps in chrome rings either side of five slots, indicators under them,
    // and a vent on the bonnet.
    for (const side of [-1, 1]) {
      trim.add(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12), CHROME, {
        x: side * 0.55,
        y: 1.05,
        z: -1.83,
        rx: Math.PI / 2,
      });
    }
    for (let i = -2; i <= 2; i++) trim.box(0.07, 0.26, 0.03, DARK, { x: i * 0.14, y: 1.05, z: -1.83 });
    for (const z of [-1.36, -1.25, -1.14]) {
      flat.box(0.4, 0.02, 0.05, DARK, { y: 1.28 + (0.08 * (z + 1.74)) / 1.12 + 0.006, z, rx: -0.071 });
    }

    // The chassis: the frame, bumpers at both ends, a plate under the front, and the exhaust.
    for (const side of [-1, 1]) trim.box(0.12, 0.14, 3.5, DARK, { x: side * 0.42, y: 0.66 });
    for (const end of [-1, 1]) trim.box(1.7, 0.2, 0.16, DARK, { y: 0.7, z: end * 1.87 });
    trim.box(0.9, 0.04, 0.5, DARK, { y: 0.6, z: -1.55 });
    trim.add(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8), METAL, { x: 0.5, y: 0.6, z: 1.86, rx: Math.PI / 2 });
    for (const side of [-1, 1]) trim.box(0.3, 0.35, 0.03, RUBBER, { x: side * 0.76, y: 0.72, z: 1.6 });

    // The back door, hinged on the right, with the spare wheel in a cover on a bracket.
    for (const side of [-1, 1]) trim.box(0.03, 0.62, 0.03, RUBBER, { x: side * 0.74, y: 1.04, z: 1.805 });
    trim.box(0.14, 0.04, 0.03, CHROME, { x: -0.55, y: 1.2, z: 1.81 });
    for (const y of [0.9, 1.2]) trim.box(0.05, 0.08, 0.03, DARK, { x: 0.7, y, z: 1.81 });
    trim.box(0.2, 0.2, 0.06, DARK, { y: 1.4, z: 1.82 });
    trim.add(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 14), '#d6cdb1', { y: 1.4, z: 1.97, rx: Math.PI / 2 });
    trim.add(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 14), '#b8ad92', { y: 1.4, z: 2.1, rx: Math.PI / 2 });

    // The snorkel up the right-hand pillar, its head facing forward, and the roof rack, where the
    // tent goes and a bag and a cool box ride when it isn't up.
    trim.add(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8), RUBBER, { x: 0.84, y: 1.62, z: -0.62 });
    trim.box(0.1, 0.12, 0.18, RUBBER, { x: 0.84, y: 2.12, z: -0.66 });
    for (const side of [-1, 1]) {
      trim.box(0.05, 0.06, 1.9, METAL, { x: side * 0.66, y: 2.16, z: 0.64 });
      for (const z of [-0.25, 1.55]) flat.box(0.05, 0.05, 0.05, METAL, { x: side * 0.66, y: 2.12, z });
    }
    for (const z of [-0.2, 0.64, 1.48]) trim.box(1.36, 0.05, 0.05, METAL, { y: 2.17, z });
    cargo.box(0.8, 0.28, 0.55, '#758676', { x: -0.2, y: 2.33, z: 0.9 });
    cargo.box(0.84, 0.045, 0.08, CREAM, { x: -0.2, y: 2.39, z: 0.9 });
    cargo.box(0.5, 0.26, 0.4, CREAM, { x: 0.35, y: 2.32, z: 0.05 });

    trim.parts.push(...flat.parts);

    plainParts(trim, flat => {
      for (const side of [-1, 1]) {
        // Amber indicators under the lamps and on the wings.
        flat.box(0.14, 0.07, 0.03, '#e39a3b', { x: side * 0.55, y: 0.85, z: -1.815 });
        flat.box(0.03, 0.05, 0.1, '#e39a3b', { x: side * 0.8, y: 1.22, z: -1.2 });
      }
    });

    return {
      wheels,
      headlamps: { x: 0.55, y: 1.05, z: -1.84, radius: 0.12 },
      brakeLights: { x: 0.62, y: 1.1, z: 1.81, size: [0.14, 0.2] },
      reverseLights: { x: 0.62, y: 0.92, z: 1.81, size: [0.14, 0.08] },
      mounts: {
        flag: [0.62, 2.19, 1.45],
        teddy: [-0.35, 2.19, -0.2],
        winch: [0, 0.58, -2.02],
        hitch: [0, 0.74, 2.12],
      },
      tent: [0, 2.19, 0.64, 1.8, 1.0],
      voice: { engine: 1.04, set: 'petrol' },
    };
  },

  sixwheeler(painted, trim) {
    // A big six-wheeled off-road truck: a rounded bonnet behind a bull bar, a crew cab with four
    // doors, three axles of huge tyres and a long bed with sides that carries a load (see `bed`).
    const flat = new PartsBuilder();
    const wheels = [-1.05, 1.05].flatMap(x =>
      [-2.2, 1.45, 2.95].map(z => ({ x, z, radius: 0.66, width: 0.46, hub: '#c8c0a4', lugs: 14 })),
    );
    const fronts = wheels.filter(wheel => wheel.z < 0);

    // The chassis: a ladder frame, a bumper at the front and a cross member at the back.
    for (const side of [-1, 1]) trim.box(0.2, 0.28, 7.2, DARK, { x: side * 0.55, y: 1.14, z: 0.25 });
    trim.box(2.24, 0.3, 0.24, DARK, { y: 1.08, z: -3.38 });
    trim.box(2.2, 0.4, 0.2, DARK, { y: 1.15, z: 3.95 });
    for (const z of [-2.2, 1.45, 2.95]) {
      trim.box(1.5, 0.16, 0.18, DARK, { y: 0.84, z });
      trim.box(0.46, 0.36, 0.46, METAL, { y: 0.78, z });
    }

    // The bonnet, lofted through rounded sections, with the grille and the lamps in its front, and
    // arches over the front wheels.
    painted.add(
      loft([
        [-3.25, rounded(1.4, 1.3, 1.9, 0.2)],
        [-3.17, rounded(1.6, 1.28, 2.0, 0.22)],
        [-1.58, rounded(1.76, 1.28, 2.1, 0.24)],
      ]),
      '#ffffff',
    );
    arches(painted, fronts);
    trim.box(0.8, 0.42, 0.04, DARK, { y: 1.6, z: -3.265 });
    for (const y of [1.48, 1.6, 1.72]) trim.box(0.74, 0.04, 0.02, METAL, { y, z: -3.29 });
    for (const side of [-1, 1]) {
      trim.add(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12), DARK, {
        x: side * 0.56,
        y: 1.58,
        z: -3.265,
        rx: Math.PI / 2,
      });
    }
    // The bull bar: two uprights, a top rail and stays back to the bonnet.
    for (const side of [-1, 1]) {
      trim.box(0.08, 0.8, 0.08, METAL, { x: side * 0.55, y: 1.6, z: -3.44 });
      trim.box(0.08, 0.08, 0.3, METAL, { x: side * 0.55, y: 1.92, z: -3.3 });
    }
    trim.box(1.18, 0.08, 0.08, METAL, { y: 1.96, z: -3.44 });

    // The cab: painted up to the window line, glass all round above it between the pillars, a
    // rounded roof with marker lamps along its front, a step under the doors and big mirrors.
    painted.box(2.1, 0.82, 2.24, '#ffffff', { y: 1.7, z: -0.48 });
    trim.box(2.04, 0.62, 2.2, GLASS, { y: 2.4, z: -0.48 });
    wipers(trim, { width: 2.04, height: 0.62, depth: 2.2, y: 2.4, z: -0.48 });
    painted.add(
      loft([
        [-1.66, rounded(2.16, 2.64, 2.88, 0.12)],
        [0.7, rounded(2.16, 2.64, 2.88, 0.12)],
      ]),
      '#ffffff',
    );
    for (const side of [-1, 1]) {
      for (const z of [-1.56, -0.5, 0.6]) painted.box(0.1, 0.64, 0.12, '#ffffff', { x: side * 1.02, y: 2.4, z });
      for (const z of [-1.5, -0.5, 0.55]) trim.box(0.03, 0.76, 0.03, RUBBER, { x: side * 1.055, y: 1.7, z });
      for (const z of [-0.72, 0.32]) trim.box(0.05, 0.05, 0.22, CREAM, { x: side * 1.06, y: 1.95, z });
      trim.box(0.36, 0.06, 1.9, DARK, { x: side * 1.0, y: 1.12, z: -0.48 });
      for (const z of [-1.0, 0.1]) trim.box(0.3, 0.1, 0.1, DARK, { x: side * 0.8, y: 1.14, z });
      trim.beam({ x: side * 1.05, y: 2.4, z: -1.55 }, { x: side * 1.3, y: 2.4, z: -1.62 }, 0.05, DARK);
      painted.box(0.1, 0.5, 0.28, '#ffffff', { x: side * 1.37, y: 2.4, z: -1.62 });
      trim.box(0.08, 0.4, 0.02, '#b9cfd0', { x: side * 1.37, y: 2.4, z: -1.47 });
    }
    // The snorkel up the right-hand pillar, with its head facing forward over the roof, the
    // exhaust stack behind the cab and two air horns on the roof.
    trim.add(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 8), DARK, { x: 1.12, y: 2.45, z: -1.6 });
    trim.add(new THREE.CylinderGeometry(0.1, 0.09, 0.28, 8), DARK, { x: 1.12, y: 3.27, z: -1.68, rx: Math.PI / 2 });
    trim.box(0.06, 0.06, 0.18, DARK, { x: 1.12, y: 3.2, z: -1.6 });
    trim.add(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 8), CHROME, { x: -0.85, y: 2.15, z: 0.72 });
    trim.box(0.16, 0.04, 0.16, DARK, { x: -0.85, y: 3.0, z: 0.72 });
    for (const x of [0.35, 0.6]) {
      trim.add(new THREE.CylinderGeometry(0.03, 0.07, 0.5, 8), CHROME, { x, y: 2.93, z: -0.9, rx: Math.PI / 2 });
    }
    trim.box(0.4, 0.05, 0.14, DARK, { x: 0.47, y: 2.88, z: -0.8 });

    // The bed: a wooden floor on cross members on a subframe, with sides, a headboard and a
    // tailgate in paint, darker rails along their tops and stakes down their sides.
    const [bedFrom, bedTo] = [0.78, 3.94];
    const bedMiddle = (bedFrom + bedTo) / 2;
    const bedLength = bedTo - bedFrom;
    const floor = 1.72;
    for (const side of [-1, 1]) trim.box(0.18, 0.34, bedLength - 0.06, DARK, { x: side * 0.55, y: 1.45, z: bedMiddle });
    for (const z of [0.95, 1.9, 2.85, 3.8]) trim.box(1.3, 0.1, 0.14, DARK, { y: 1.57, z });
    trim.box(2.24, 0.1, bedLength - 0.04, '#7a6450', { y: floor - 0.05, z: bedMiddle });
    for (const side of [-1, 1]) {
      painted.box(0.08, 0.56, bedLength, '#ffffff', { x: side * 1.12, y: floor + 0.22, z: bedMiddle });
      plainBox(painted, 0.12, 0.06, bedLength - 0.04, '#bbbbbb', { x: side * 1.12, y: floor + 0.5, z: bedMiddle });
      for (const z of [1.3, 2.36, 3.4]) flat.box(0.04, 0.56, 0.08, DARK, { x: side * 1.17, y: floor + 0.22, z });
      // A flap behind each back wheel.
      trim.box(0.56, 0.6, 0.03, DARK, { x: side * 1.05, y: 1.32, z: 3.72 });
    }
    painted.box(2.32, 0.86, 0.08, '#ffffff', { y: floor + 0.4, z: bedFrom + 0.04 });
    painted.box(2.32, 0.56, 0.08, '#ffffff', { y: floor + 0.22, z: bedTo - 0.04 });
    for (const side of [-1, 1]) flat.box(0.18, 0.06, 0.04, DARK, { x: side * 0.8, y: floor + 0.1, z: bedTo + 0.01 });

    trim.parts.push(...flat.parts);

    plainParts(trim, flat => {
      for (const side of [-1, 1]) {
        // Amber indicators on the bumper, and red marker lamps at the back of the bed.
        flat.box(0.2, 0.1, 0.04, '#e39a3b', { x: side * 0.85, y: 1.12, z: -3.51 });
        flat.box(0.04, 0.08, 0.2, '#b8452f', { x: side * 1.17, y: floor + 0.42, z: 3.75 });
      }
      for (const x of [-0.4, 0, 0.4]) flat.box(0.12, 0.06, 0.04, '#e39a3b', { x, y: 2.84, z: -1.68 });
    });

    return {
      wheels,
      headlamps: { x: 0.56, y: 1.58, z: -3.3, radius: 0.12 },
      brakeLights: { x: 0.85, y: 1.2, z: 4.06, size: [0.22, 0.14] },
      reverseLights: { x: 0.58, y: 1.2, z: 4.06, size: [0.14, 0.12] },
      mounts: {
        flag: [1.05, floor + 0.53, 3.8],
        teddy: [-0.5, 2.88, -1.2],
        winch: [0, 0.92, -3.58],
        hitch: [0, 1.02, 4.25],
      },
      tent: [0, 2.87, -0.48, 2.0, 1.3],
      bed: { at: [0, floor, bedMiddle], width: 2.16, length: bedLength - 0.16, height: 1.3, sides: 0.5 },
      voice: { engine: 1.05, set: 'heavy', diesel: 0.3, horn: 'air' },
      camera: 1.4,
    };
  },

  crawler(painted, trim) {
    // A rock crawler: a cage of painted tubes over two seats, the engine out in the open between
    // the front wheels, little wings over huge soft tyres, a spare standing up behind the seats
    // and a flat windscreen. Its back wheels steer too, the other way, when it goes slowly.
    const flat = new PartsBuilder();
    const wheels = [-0.95, 0.95].flatMap(x =>
      [-1.25, 1.25].map(z => ({ x, z, radius: 0.62, width: 0.5, hub: '#9aa39c', lugs: 12 })),
    );
    const tube = 0.07;
    const cage = (from, to) => painted.beam(from, to, tube, '#ffffff');

    // The chassis: rails, a belly plate, the floor and low sides of the tub, and bumpers.
    for (const side of [-1, 1]) trim.box(0.08, 0.08, 3.5, DARK, { x: side * 0.5, y: 0.76, z: 0.02 });
    trim.box(1.0, 0.04, 1.4, DARK, { y: 0.7, z: 0.15 });
    trim.box(1.3, 0.04, 1.2, STEEL, { y: 0.8, z: 0.25 });
    for (const side of [-1, 1]) painted.box(0.05, 0.36, 1.25, '#ffffff', { x: side * 0.7, y: 0.98, z: 0.25 });
    trim.box(1.3, 0.12, 0.12, DARK, { y: 0.8, z: -1.8 });
    trim.box(1.2, 0.12, 0.12, DARK, { y: 0.82, z: 1.82 });
    for (const side of [-1, 1]) trim.box(0.08, 0.08, 1.55, DARK, { x: side * 0.72, y: 0.78, z: 0.08 }); // rock sliders

    // The cage: a hoop behind the seats, pillars up from the front of the tub, rails over the top
    // and braces down to both ends, with a diagonal across the hoop.
    for (const side of [-1, 1]) {
      cage({ x: side * 0.66, y: 0.8, z: 0.78 }, { x: side * 0.6, y: 1.9, z: 0.78 });
      cage({ x: side * 0.66, y: 0.95, z: -0.78 }, { x: side * 0.6, y: 1.9, z: -0.22 });
      cage({ x: side * 0.6, y: 1.9, z: -0.22 }, { x: side * 0.6, y: 1.9, z: 0.78 });
      cage({ x: side * 0.6, y: 1.9, z: 0.78 }, { x: side * 0.5, y: 0.82, z: 1.75 });
      cage({ x: side * 0.66, y: 0.95, z: -0.78 }, { x: side * 0.5, y: 0.82, z: -1.72 });
    }
    cage({ x: -0.6, y: 1.9, z: 0.78 }, { x: 0.6, y: 1.9, z: 0.78 });
    cage({ x: -0.6, y: 1.9, z: -0.22 }, { x: 0.6, y: 1.9, z: -0.22 });
    cage({ x: -0.66, y: 0.95, z: -0.78 }, { x: 0.66, y: 0.95, z: -0.78 });
    cage({ x: -0.6, y: 1.86, z: 0.78 }, { x: 0.64, y: 0.86, z: 0.78 });
    cage({ x: -0.557, y: 1.43, z: 1.2 }, { x: 0.557, y: 1.43, z: 1.2 });

    // The flat windscreen in the front of the cage, tipped back as the pillars are, with its
    // wiper, and the panel under it.
    const rake = Math.atan2(0.56, 0.95);
    const pane = { y: 1.54, z: -0.43 };
    trim.box(1.16, 0.75, 0.02, GLASS, { ...pane, rx: rake });
    wipers(trim, { width: 1.16, height: 0.75, depth: 0.02, ...pane, rx: rake });
    painted.box(1.24, 0.34, 0.04, '#ffffff', { y: 1.1, z: -0.69, rx: rake });

    // A little curved wing over the top of each wheel, high enough for the wheel to rise right up
    // into it, on a stay to the cage.
    for (const wheel of wheels) {
      const cy = wheel.radius + 0.06;
      const arc = (radius, from, to) =>
        Array.from({ length: 5 }, (_, i) => {
          const a = from + ((to - from) * i) / 4;
          return [wheel.z + Math.cos(a) * radius, cy + Math.sin(a) * radius];
        });
      const [from, to] = [0.85, Math.PI - 0.85];
      painted.add(profile([...arc(0.94, from, to), ...arc(0.88, to, from)], 0.46), '#ffffff', { x: wheel.x });
      const side = Math.sign(wheel.x);
      const foot = wheel.z < 0 ? { y: 0.89, x: 0.58 } : { y: 1.38, x: 0.55 };
      trim.beam({ x: side * 0.74, y: cy + 0.9, z: wheel.z }, { x: side * foot.x, y: foot.y, z: wheel.z }, 0.05, DARK);
    }

    // The seats, side by side, with their harnesses.
    for (const side of [-1, 1]) {
      const x = side * 0.36;
      trim.box(0.46, 0.14, 0.5, '#4b4038', { x, y: 0.89, z: 0.35 });
      trim.box(0.46, 0.72, 0.12, '#4b4038', { x, y: 1.25, z: 0.64, rx: -0.15 });
      for (const dx of [-0.1, 0.1]) flat.box(0.05, 0.5, 0.02, '#c9a24a', { x: x + dx, y: 1.3, z: 0.57, rx: -0.15 });
    }

    // The engine, out in the open: its block, the rocker covers, the air filter on top, the
    // radiator in front of it and the exhaust along the side.
    trim.box(0.5, 0.4, 0.6, DARK, { y: 1.0, z: -1.1 });
    for (const side of [-1, 1]) trim.box(0.14, 0.08, 0.56, CHROME, { x: side * 0.2, y: 1.22, z: -1.1, rz: side * 0.4 });
    trim.add(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8), DARK, { y: 1.25, z: -1.1 });
    trim.add(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 12), CHROME, { y: 1.33, z: -1.1 });
    trim.box(0.7, 0.45, 0.08, DARK, { y: 1.05, z: -1.5 });
    for (const y of [0.92, 1.05, 1.18]) flat.box(0.62, 0.03, 0.02, METAL, { y, z: -1.55 });
    trim.beam({ x: 0.3, y: 0.9, z: -0.85 }, { x: 0.6, y: 0.86, z: 0.6 }, 0.06, METAL);

    // The lamps on a bar over the front bumper, a row of spot lamps on the cage and small round
    // mirrors on the pillars.
    for (const side of [-1, 1]) trim.box(0.05, 0.36, 0.05, DARK, { x: side * 0.5, y: 0.97, z: -1.66 });
    trim.box(1.24, 0.06, 0.06, DARK, { y: 1.12, z: -1.62 });
    for (const side of [-1, 1]) {
      trim.add(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), DARK, {
        x: side * 0.45,
        y: 1.12,
        z: -1.62,
        rx: Math.PI / 2,
      });
      trim.beam({ x: side * 0.63, y: 1.5, z: -0.5 }, { x: side * 0.78, y: 1.55, z: -0.5 }, 0.03, DARK);
      painted.add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), '#ffffff', {
        x: side * 0.82,
        y: 1.56,
        z: -0.5,
        rx: Math.PI / 2,
      });
      trim.add(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 10), '#b9cfd0', {
        x: side * 0.82,
        y: 1.56,
        z: -0.47,
        rx: Math.PI / 2,
      });
    }
    plainParts(trim, flat => {
      for (const x of [-0.36, -0.12, 0.12, 0.36]) {
        flat.add(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), '#fff3ce', {
          x,
          y: 1.97,
          z: -0.29,
          rx: Math.PI / 2,
        });
        flat.add(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), DARK, { x, y: 1.97, z: -0.24, rx: Math.PI / 2 });
      }
    });

    // The spare standing up behind the seats, on the bar between the braces, and the fuel tank under it.
    trim.add(new THREE.CylinderGeometry(0.5, 0.5, 0.34, 14), RUBBER, { y: 1.3, z: 1.4, rx: Math.PI / 2 });
    trim.add(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 10), '#9aa39c', { y: 1.3, z: 1.4, rx: Math.PI / 2 });
    trim.box(0.4, 0.3, 0.3, DARK, { y: 0.95, z: 1.0 });

    // The lamps and number plates on bars at each end.
    for (const side of [-1, 1]) trim.box(0.05, 0.36, 0.05, DARK, { x: side * 0.5, y: 1.0, z: 1.8 });
    trim.box(1.05, 0.06, 0.06, DARK, { y: 1.14, z: 1.8 });
    for (const end of [-1, 1]) {
      trim.box(0.6, 0.18, 0.03, DARK, { y: 0.96, z: end * 1.8 });
      plate(trim, 0.96, end * 1.815, end);
    }

    trim.parts.push(...flat.parts);

    return {
      wheels,
      headlamps: { x: 0.45, y: 1.12, z: -1.7, radius: 0.1 },
      brakeLights: { x: 0.42, y: 1.14, z: 1.84, radius: 0.06 },
      reverseLights: { x: 0.22, y: 1.14, z: 1.84, size: [0.08, 0.06] },
      mounts: {
        flag: [-0.6, 1.94, 0.78],
        teddy: [0.36, 0.97, 0.35],
        winch: [0, 0.62, -1.98],
        hitch: [0, 0.86, 2.05],
      },
      // Its own plates are on the bars.
      plateEnds: [],
      tent: [0, 1.97, 0.28, 1.08],
      openTop: true,
      voice: { engine: 0.92 },
    };
  },

  mountaintruck(painted, trim) {
    // A small mountain utility truck: a short cab sitting over the front wheels, narrow, and very
    // high off the ground on portal axles, which carry each wheel's hub below the axle tube, with a
    // tipping bed with low sides behind (see `bed`).
    const flat = new PartsBuilder();
    const wheels = [-0.72, 0.72].flatMap(x =>
      [-1.25, 1.25].map(z => ({ x, z, radius: 0.5, width: 0.36, hub: '#c8c0a4', lugs: 12 })),
    );
    const fronts = wheels.filter(wheel => wheel.z < 0);
    const [front] = fronts;
    const sill = 0.9;

    // The chassis: a backbone, the axles with their portals and differentials, and a cross
    // member at the back.
    trim.box(0.34, 0.26, 4.0, DARK, { y: 1.15, z: 0.15 });
    for (const z of [-1.25, 1.25]) {
      trim.box(1.0, 0.14, 0.16, DARK, { y: 0.95, z });
      trim.box(0.32, 0.3, 0.36, METAL, { y: 0.86, z });
      for (const side of [-1, 1]) {
        trim.box(0.14, 0.5, 0.26, STEEL, { x: side * 0.48, y: 0.78, z });
        trim.add(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 8), DARK, { x: side * 0.34, y: 1.1, z });
      }
    }
    trim.box(1.5, 0.3, 0.14, DARK, { y: 1.0, z: 2.2 });

    // The cab: its lower part a side view with the arch cut up into it, glass above under a
    // cream roof, dark flares round the arches, and a bumper across the front.
    painted.add(
      bevelledProfile([[-1.97, sill], [-2.0, 1.75], [-0.55, 1.75], [-0.55, sill], ...archCut(front, 0.66, sill)], 1.6),
      '#ffffff',
    );
    for (const wheel of fronts)
      trim.add(profile(archBand(wheel, 0.66, 0.76, sill), 0.18), RUBBER, { x: Math.sign(wheel.x) * 0.84 });
    wheelWells(trim, fronts, 0.66, sill, 0.5);
    trim.add(
      profile(
        [
          [-2.0, 1.73],
          [-1.9, 2.4],
          [-0.6, 2.4],
          [-0.57, 1.73],
        ],
        1.5,
      ),
      GLASS,
    );
    wipers(trim, { width: 1.4, height: 0.67, depth: 0, y: 2.07, z: -1.95, rx: 0.148 });
    trim.box(1.66, 0.14, 1.52, CREAM, { y: 2.45, z: -1.25 });
    trim.box(1.7, 0.2, 0.16, DARK, { y: 0.84, z: -2.02 });
    for (const side of [-1, 1]) {
      const x = side * 0.76;
      painted.beam({ x, y: 1.74, z: -1.99 }, { x, y: 2.4, z: -1.9 }, 0.08, '#ffffff');
      painted.box(0.08, 0.66, 0.1, '#ffffff', { x, y: 2.07, z: -0.6 });
      // The door: its seams and handle, a step under it and a big mirror on an arm.
      trim.box(0.03, 0.82, 0.03, RUBBER, { x: side * 0.805, y: 1.33, z: -0.68 });
      trim.box(0.03, 0.44, 0.03, RUBBER, { x: side * 0.805, y: 1.52, z: -1.86 });
      trim.box(0.04, 0.04, 0.14, CHROME, { x: side * 0.81, y: 1.55, z: -0.85 });
      trim.box(0.24, 0.05, 0.2, DARK, { x: side * 0.8, y: 0.84, z: -0.62 });
      trim.beam({ x: side * 0.8, y: 2.1, z: -1.9 }, { x: side * 1.02, y: 2.1, z: -1.95 }, 0.04, DARK);
      painted.box(0.08, 0.36, 0.2, '#ffffff', { x: side * 1.06, y: 2.08, z: -1.95 });
      trim.box(0.06, 0.3, 0.02, '#b9cfd0', { x: side * 1.06, y: 2.08, z: -1.845 });
      // A round lamp in a chrome ring.
      trim.add(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12), CHROME, {
        x: side * 0.56,
        y: 1.12,
        z: -1.99,
        rx: Math.PI / 2,
      });
    }
    for (const y of [1.35, 1.45, 1.55]) trim.box(0.6, 0.04, 0.03, DARK, { y, z: -1.995 });
    // The beacon on the roof and the exhaust up behind the cab.
    trim.add(new THREE.CylinderGeometry(0.12, 0.14, 0.05, 10), DARK, { x: -0.5, y: 2.54, z: -1.25 });
    trim.add(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 10), '#f0a43a', { x: -0.5, y: 2.63, z: -1.25 });
    trim.add(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 8), METAL, { x: 0.6, y: 1.95, z: -0.5 });

    // The bed: a floor with low sides, a headboard and a tailgate, all in paint with darker ribs,
    // on a subframe that turns on a hinge at the back, with the ram that tips it at the front.
    const [bedFrom, bedTo] = [-0.38, 2.14];
    const bedMiddle = (bedFrom + bedTo) / 2;
    const bedLength = bedTo - bedFrom;
    const floor = 1.48;
    for (const side of [-1, 1]) trim.box(0.12, 0.12, bedLength - 0.04, DARK, { x: side * 0.4, y: 1.34, z: bedMiddle });
    painted.box(1.86, 0.08, bedLength, '#bbbbbb', { y: floor - 0.04, z: bedMiddle });
    for (const side of [-1, 1]) {
      painted.box(0.05, 0.34, bedLength, '#ffffff', { x: side * 0.905, y: floor + 0.14, z: bedMiddle });
      for (const z of [-0.1, 0.5, 1.1, 1.7]) flat.box(0.02, 0.34, 0.05, DARK, { x: side * 0.94, y: floor + 0.14, z });
      // A flap behind each back wheel.
      trim.box(0.36, 0.42, 0.03, RUBBER, { x: side * 0.72, y: 1.2, z: 1.85 });
    }
    painted.box(1.86, 0.62, 0.06, '#ffffff', { y: floor + 0.28, z: bedFrom + 0.03 });
    painted.box(1.86, 0.34, 0.05, '#ffffff', { y: floor + 0.14, z: bedTo - 0.025 });
    trim.add(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), DARK, { y: 1.34, z: 2.05, rz: Math.PI / 2 });
    trim.beam({ x: 0, y: 1.22, z: 0.4 }, { x: 0, y: 1.38, z: 0.0 }, 0.12, DARK);
    trim.beam({ x: 0, y: 1.3, z: 0.2 }, { x: 0, y: 1.38, z: 0.0 }, 0.06, CHROME);

    trim.parts.push(...flat.parts);

    plainParts(trim, flat => {
      for (const side of [-1, 1]) {
        // Amber indicators under the lamps, and red marker lamps at the back of the bed.
        flat.box(0.12, 0.08, 0.03, '#e39a3b', { x: side * 0.56, y: 0.96, z: -1.985 });
        flat.box(0.03, 0.08, 0.16, '#b8452f', { x: side * 0.935, y: floor + 0.2, z: 2.0 });
      }
    });

    return {
      wheels,
      headlamps: { x: 0.56, y: 1.12, z: -2.01, radius: 0.12 },
      brakeLights: { x: 0.58, y: 1.0, z: 2.28, size: [0.16, 0.12] },
      reverseLights: { x: 0.36, y: 1.0, z: 2.28, size: [0.1, 0.1] },
      mounts: {
        flag: [0.82, floor + 0.31, 2.0],
        teddy: [-0.35, 2.52, -1.5],
        winch: [0, 0.7, -2.22],
        hitch: [0, 0.92, 2.48],
      },
      tent: [0, 2.51, -1.25, 1.4, 1.0],
      bed: { at: [0, floor, bedMiddle], width: 1.76, length: bedLength - 0.11, height: 1.0, sides: 0.31 },
      voice: { engine: 0.95, diesel: 0.45 },
      camera: 1.05,
    };
  },

  police(painted, trim) {
    // A patrol car of the Czech police, the big family SUV (see suv.js): silver, with a blue band
    // along each side at the shoulder that breaks up into slanted blocks of blue and fluorescent
    // yellow-green on the front wings and at the back, the same blocks standing tall on the back
    // doors, a black push bar across the front, roof rails, a low light bar with blue lenses and
    // the police star on the bonnet. Its paint is its own (`livery`): the garage's colours leave it be.
    const { silver, police: blue, fluo } = LIVERY;
    const flat = new PartsBuilder();
    const lamps = buildSuv({ painted, trim, flat }, { paint: silver });

    // The livery on each side: over the front wing slanted blocks, blue and yellow-green by turns,
    // the band along the doors and blocks again to the tail lamps; and tall stripes on the back doors.
    const lay = (color, ...pieces) => painted.add(onSuv(...pieces), color);
    /** A piece of the band from `from` to `to`, leaning back at the top, `low` to `high` of the way from its foot to the waist. */
    const band = (from, to, low = 0, high = 1) => {
      const foot = z => 1.045 + 0.018 * (z + 1.42);
      const head = z => 1.142 + 0.02 * (z + 1.42);
      const at = (z, k) => [z + k * 0.1, foot(z) + (head(z) - foot(z)) * k];
      return ['side', [at(from, low), at(to, low), at(to, high), at(from, high)]];
    };
    lay(
      blue,
      ['side', slanted(-2.09, -1.92, 0.72, 0.93, 0.35)],
      band(-1.62, -1.4),
      band(-1.16, 1.26),
      band(1.44, 1.62),
    );
    lay(
      fluo,
      ['side', slanted(-1.99, -1.86, 0.965, 1.05, 0.9)],
      band(-1.84, -1.62),
      band(-1.4, -1.16),
      band(1.26, 1.44),
      band(1.62, 1.8),
    );
    const door = { low: 0.6, high: 1.035, lean: 0.42 };
    [
      [0.28, 0.42, blue],
      [0.42, 0.53, fluo],
      [0.53, 0.65, blue],
      [0.65, 0.76, fluo],
      [0.76, 0.86, blue],
    ].forEach(([from, to, color]) => {
      const stripe = clipToBox(
        slanted(from - 0.05, to - 0.05, door.low, door.high, door.lean),
        [0.2, door.low],
        [0.95, door.high],
      );
      // Kept clear of the arch behind it.
      lay(color, ['side', stripe.map(([z, y]) => [Math.min(z, y < 0.8 ? 0.845 : 0.95), y])]);
    });

    // The back: the same blocks across the tailgate, leaning out from the middle, under the lamps.
    [blue, fluo, blue, fluo].forEach((color, k) => {
      const shape = clipToBox(
        slanted(k * 0.19 - 0.02, (k + 1) * 0.19 - 0.02, 0.745, 0.93, 0.4),
        [0, 0.745],
        [0.69, 0.93],
      );
      if (shape.length > 2) lay(color, ['tail', shape]);
    });

    // The police star on the bonnet: a white star of eight points round a blue middle.
    const star = [0, -1.5];
    painted.add(onSuv(['bonnet', starPoints(star, 8, 0.2, 0.145)]), LIVERY.white);
    painted.add(onSuv(['bonnet', starPoints(star, 12, 0.1, 0.1), LAYER * 2]), blue);

    plate(trim, 0.695, -2.405, -1);
    plate(trim, 0.83, 2.385, 1);
    // The push bar: two padded uprights, a bar across under the plate and wings back to the arches.
    plainParts(trim, bar => {
      for (const side of [-1, 1]) {
        bar.box(0.08, 0.42, 0.08, DARK, { x: side * 0.37, y: 0.66, z: -2.51 });
        bar.box(0.05, 0.3, 0.02, RUBBER, { x: side * 0.37, y: 0.7, z: -2.56 });
        bar.box(0.06, 0.06, 0.16, DARK, { x: side * 0.37, y: 0.58, z: -2.44 });
        bar.beam({ x: side * 0.72, y: 0.5, z: -2.51 }, { x: side * 0.95, y: 0.53, z: -2.16 }, 0.06, DARK);
      }
      bar.box(1.5, 0.06, 0.06, DARK, { y: 0.5, z: -2.51 });
    });
    lightBar(trim, flat, '#e4e8e6');
    // A blue lamp under each end of the spoiler, and an aerial.
    flat.box(0.012, 0.42, 0.012, DARK, { x: -0.3, y: 1.94, z: 1.86, rx: 0.25 });
    trim.parts.push(...flat.parts);

    return {
      ...suvSpec(lamps),
      mounts: {
        flag: [0.655, 1.8, 1.45],
        teddy: [-0.35, 1.755, 0.75],
        winch: [0, 0.4, -2.58],
        hitch: [0, 0.5, 2.55],
      },
      voice: { engine: 1.05, set: 'petrol' },
      blue: [
        ...BAR_LENSES,
        lens(-0.52, 0.695, -2.395, 0.14, 0.05, 0.03, 1),
        lens(0.52, 0.695, -2.395, 0.14, 0.05, 0.03, 0),
        lens(-0.36, 1.668, 2.115, 0.3, 0.04, 0.04, 0),
        lens(0.36, 1.668, 2.115, 0.3, 0.04, 0.04, 1),
      ],
    };
  },

  rv(painted, trim) {
    // The rapid-response car of the Czech emergency service, which brings the doctor to meet the
    // ambulance: the same SUV as the police car's (see suv.js), in lemon yellow with green
    // chequers along its sides and across its back, a red-orange line over them, green chevrons
    // on the bonnet and the blue star of life on the front doors, the bonnet and the back, under a
    // light bar with blue lenses all the way across. Its paint is its own (`livery`) too.
    const { sulphur, green, signal, life, white } = LIVERY;
    const flat = new PartsBuilder();
    const lamps = buildSuv({ painted, trim, flat }, { paint: sulphur });
    const lay = (color, ...pieces) => painted.add(onSuv(...pieces), color);

    // The chequers: two rows along the doors and round behind the back wheels, and one over the front arch.
    const chequers = [];
    const rows = [
      [0.575, 0.82],
      [0.82, 1.055],
    ];
    rows.forEach(([low, high], row) => {
      for (let i = 0; i < 9; i++) {
        const from = -0.885 + i * 0.355;
        const to = from + 0.355;
        if ((i + row) % 2) continue;
        for (const panel of sidePanels(
          [
            [from, low],
            [to, low],
            [to, high],
            [from, high],
          ],
          () => 1.2,
          SUV_WHEELS,
          0.625,
        ))
          chequers.push(['side', panel]);
      }
    });
    for (const [from, to] of [
      [-1.76, -1.5],
      [-1.24, -0.98],
    ]) {
      chequers.push([
        'side',
        [
          [from, 1.065],
          [to, 1.065],
          [to, 1.135],
          [from, 1.12],
        ],
      ]);
    }
    lay(green, ...chequers);
    lay(signal, [
      'side',
      [
        [-0.88, 1.13],
        [1.83, 1.17],
        [1.83, 1.21],
        [-0.88, 1.17],
      ],
    ]);
    // Green on the back corners of the cabin, as on the doors.
    lay(green, [
      'cabin',
      [
        [1.9, 1.34],
        [2.2, 1.34],
        [2.2, 1.6],
        [1.72, 1.6],
      ],
    ]);
    // The bonnet: chevrons pointing ahead.
    const chevron = (tip, width) => [
      'bonnet',
      [
        [-1, tip + 0.62],
        [0, tip],
        [1, tip + 0.62],
        [1, tip + 0.62 + width],
        [0, tip + width],
        [-1, tip + 0.62 + width],
      ],
    ];
    lay(green, chevron(-2.24, 0.24), chevron(-1.78, 0.24));
    // The red-orange line across the front of the roof, over the windscreen.
    lay(signal, [
      'roof',
      [
        [-1, -0.27],
        [1, -0.27],
        [1, -0.16],
        [-1, -0.16],
      ],
    ]);
    // The back: chequers across the tailgate under the lamps.
    lay(
      green,
      ...[
        [0, 0, 0.115],
        [0, 0.345, 0.575],
        [1, 0.115, 0.345],
        [1, 0.575, 0.665],
      ].map(([row, from, to]) => [
        'tail',
        row
          ? [
              [from, 0.735],
              [to, 0.735],
              [to, 0.835],
              [from, 0.835],
            ]
          : [
              [from, 0.835],
              [to, 0.835],
              [to, 0.935],
              [from, 0.935],
            ],
      ]),
    );
    // The star of life, on a white round on the doors and the bonnet, and high on the tailgate.
    const badge = (patch, at, size) => {
      lay(white, [patch, starPoints(at, 14, size * 0.62, size * 0.62), LAYER * 3]);
      lay(life, [patch, lifePoints(at, size), LAYER * 4]);
    };
    badge('side', [-0.36, 0.86], 0.3);
    badge('bonnet', [0, -1.27], 0.24);
    badge('tail', [0, 1.05], 0.15);

    plate(trim, 0.695, -2.405, -1);
    plate(trim, 0.83, 2.385, 1);
    lightBar(trim, flat, DARK);
    flat.box(0.012, 0.6, 0.012, DARK, { x: 0.3, y: 2.02, z: 1.8, rx: 0.2 });
    trim.parts.push(...flat.parts);

    return {
      ...suvSpec(lamps),
      mounts: {
        flag: [0.655, 1.8, 1.45],
        teddy: [-0.35, 1.755, 0.75],
        winch: [0, 0.4, -2.46],
        hitch: [0, 0.5, 2.55],
      },
      blue: [
        ...BAR_LENSES,
        lens(-0.39, 0.695, -2.405, 0.16, 0.05, 0.03, 1),
        lens(0.39, 0.695, -2.405, 0.16, 0.05, 0.03, 0),
        lens(-0.36, 1.668, 2.115, 0.3, 0.04, 0.04, 0),
        lens(0.36, 1.668, 2.115, 0.3, 0.04, 0.04, 1),
      ],
    };
  },

  ambulance(painted, trim) {
    // An ambulance of the Czech emergency service, a high-roofed van of today in lemon yellow:
    // two rows of green and fluorescent yellow-green chequers along its lower sides and across its
    // back, red-orange chevrons on the back doors and on the front of the bonnet, a red-orange band
    // round the edge of the roof, the blue star of life on the sides and the back, black bumpers
    // and sills, a sliding door on the right and two doors at the back. A light bar along the front
    // of the roof, lamps high at the back corners and two in the grille flash blue (`blue`).
    const { sulphur, green, lime, signal } = LIVERY;
    const flat = new PartsBuilder();
    const wheels = [-0.92, 0.92].flatMap(x =>
      [-1.62, 1.86].map(z => ({ x, z, radius: 0.4, width: 0.28, hub: '#c9ccca', holes: 6 })),
    );
    const sill = 0.52;
    const arch = 0.53;
    const half = 1.02;
    const bevel = 0.07;
    const back = 3.0;
    const roof = 2.74;
    const top = [
      [-2.54, 1.12],
      [-1.78, 1.34],
      [-1.18, 2.16],
      [-0.92, 2.56],
      [-0.62, roof],
      [back - 0.06, roof],
      [back, roof - 0.06],
    ];
    const under = z => along(top, z) - bevel - 0.01;
    painted.add(
      bevelledProfile(
        [
          ...top,
          [back, 0.62],
          [back - 0.06, sill],
          ...archCut(wheels[1], arch, sill),
          ...archCut(wheels[0], arch, sill),
          [-2.5, sill],
          [-2.62, 0.62],
          [-2.63, 0.98],
        ],
        half * 2,
        bevel,
      ),
      sulphur,
    );
    wheelWells(trim, wheels, arch, sill, 0.74);
    // Black plastic: the bumpers, the sills and round the arches.
    trim.box(2.08, 0.26, 0.16, DARK, { y: 0.6, z: -2.62 });
    trim.box(2.08, 0.22, 0.2, DARK, { y: 0.6, z: back + 0.02 });
    for (const side of [-1, 1]) {
      trim.box(0.05, 0.14, 2.38, DARK, { x: side * (half - 0.005), y: sill + 0.07, z: 0.12 });
      trim.box(0.05, 0.14, 0.56, DARK, { x: side * (half - 0.005), y: sill + 0.07, z: 2.68 });
    }
    for (const wheel of wheels) {
      trim.add(profile(archBand(wheel, 0.52, 0.6, sill), 0.04), DARK, { x: Math.sign(wheel.x) * (half + 0.012) });
    }

    // The windscreen and its wipers, the cab's door windows and frosted ones in the sliding door
    // and opposite it, all lying on the body.
    const screen = Math.atan2(0.6, 0.82);
    const screenAt = { y: 1.75 + Math.sin(screen) * 0.012, z: -1.48 - Math.cos(screen) * 0.012 };
    trim.box(1.86, 0.92, 0.02, GLASS, { ...screenAt, rx: screen });
    wipers(trim, { width: 1.8, height: 0.92, depth: 0.02, ...screenAt, rx: screen });
    for (const side of [-1, 1]) {
      const x = side * (half + 0.008);
      trim.add(
        profile(
          [
            [-1.62, 1.52],
            [-0.76, 1.52],
            [-0.76, 2.14],
            [-1.18, 2.14],
          ],
          0.016,
        ),
        GLASS,
        { x },
      );
      trim.add(
        profile(
          [
            [-0.42, 1.56],
            [0.42, 1.56],
            [0.42, 2.14],
            [-0.42, 2.14],
          ],
          0.016,
        ),
        '#c3cfcc',
        { x },
      );
    }

    // The livery along each side: the chequers in two rows, the band round the roof's edge and the star of life.
    const out = half + 0.008;
    const livery = (points, color) => {
      for (const panel of sidePanels(points, under, wheels, arch + 0.07)) {
        for (const side of [-1, 1]) painted.add(profile(panel, 0.012), color, { x: side * out });
      }
    };
    const square = 0.34;
    [0.74, 1.08].forEach((low, row) => {
      for (let i = 0; -2.62 + i * square < back - 0.08; i++) {
        const from = -2.62 + i * square;
        livery(
          [
            [from, low],
            [Math.min(from + square, back - 0.08), low],
            [Math.min(from + square, back - 0.08), low + 0.34],
            [from, low + 0.34],
          ],
          (i + row) % 2 ? green : lime,
        );
      }
    });
    livery(
      [
        [-1.1, 2.46],
        [back - 0.08, 2.46],
        [back - 0.08, 2.58],
        [-1.1, 2.58],
      ],
      signal,
    );
    for (const side of [-1, 1]) {
      starOfLife(painted, 0.62, (geometry, raised, turn) =>
        geometry
          .rotateZ(turn)
          .rotateY((side * Math.PI) / 2)
          .translate(side * (half + raised), 1.98, 2.2),
      );
    }

    // The back: the chequers and the chevrons across the doors, the star of life high on the left
    // one, frosted windows, the band round the roof and the split between the doors.
    const rear = back + 0.008;
    const across = 1.9 / 6;
    [1.08, 1.4].forEach((low, row) => {
      for (let i = 0; i < 6; i++) {
        const x = -0.95 + i * across;
        painted.add(
          facePanel(
            [
              [x, low],
              [x + across, low],
              [x + across, low + 0.32],
              [x, low + 0.32],
            ],
            0.012,
          ),
          (i + row) % 2 ? lime : green,
          { z: rear },
        );
      }
    });
    for (const side of [-1, 1]) {
      for (let u = -0.1; u < 0.8; u += 0.2) {
        const stripe = clipToBox(
          slanted(u, u + 0.1, 0.76, 1.04, -1).map(([x, y]) => [x * side, y]),
          side < 0 ? [-0.78, 0.76] : [0.02, 0.76],
          side < 0 ? [-0.02, 1.04] : [0.78, 1.04],
        );
        if (stripe.length < 3) continue;
        const shape = side < 0 ? stripe.reverse() : stripe;
        painted.add(facePanel(shape, 0.012), signal, { z: rear });
      }
    }
    painted.add(
      facePanel(
        [
          [-0.95, 2.46],
          [0.95, 2.46],
          [0.95, 2.58],
          [-0.95, 2.58],
        ],
        0.012,
      ),
      signal,
      { z: rear },
    );
    starOfLife(painted, 0.26, (geometry, raised, turn) => geometry.rotateZ(turn).translate(-0.48, 2.3, back + raised));
    for (const x of [-0.48, 0.48]) {
      trim.add(roundedPanel(0.66, 0.36, 0.016, 0.05), '#c3cfcc', { x, y: 1.96, z: back + 0.008 });
    }
    flat.box(0.02, 1.98, 0.014, RUBBER, { y: 1.62, z: back + 0.012 });
    flat.box(0.05, 0.22, 0.03, RUBBER, { x: 0.1, y: 1.5, z: back + 0.02 });
    // The tread of the step on the bumper under the back doors.
    flat.box(1.3, 0.012, 0.1, '#3d4247', { y: 0.716, z: back + 0.02 });

    // The face: a wide grille in black with bars across, the lamps either side of it, the bumper
    // with the plate on it, and the chevrons along the front of the bonnet.
    trim.box(1.06, 0.3, 0.03, DARK, { y: 0.84, z: -2.635 });
    for (const y of [0.76, 0.84, 0.92]) flat.box(0.98, 0.025, 0.02, '#646a6c', { y, z: -2.655 });
    plate(trim, 0.6, -2.7, -1);
    for (const side of [-1, 1]) flat.box(0.12, 0.05, 0.03, '#e39a3b', { x: side * 0.78, y: 0.82, z: -2.63 });
    const slope = Math.atan2(0.22, 0.76);
    const bonnet = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, -Math.sin(slope), -Math.cos(slope)),
      new THREE.Vector3(0, Math.cos(slope), -Math.sin(slope)),
    );
    bonnet.setPosition(
      new THREE.Vector3(0, 1.12, -2.54).addScaledVector(new THREE.Vector3(0, Math.cos(slope), -Math.sin(slope)), 0.008),
    );
    for (const side of [-1, 1]) {
      for (let u = 0.1; u < 1.2; u += 0.2) {
        const stripe = clipToBox(
          slanted(u, u + 0.09, -0.36, -0.06, -0.9).map(([x, y]) => [x * side, y]),
          side < 0 ? [-0.9, -0.36] : [0.02, -0.36],
          side < 0 ? [-0.02, -0.06] : [0.9, -0.06],
        );
        if (stripe.length < 3) continue;
        painted.add(facePanel(side < 0 ? stripe.reverse() : stripe, 0.012), signal, bonnet);
      }
    }

    // The doors: the cab doors' seams and handles, the sliding door on the right with its rail,
    // and mirrors on arms with the glass facing back.
    for (const side of [-1, 1]) {
      const x = side * (half + 0.016);
      flat.box(0.012, 0.82, 0.014, RUBBER, { x, y: 1.0, z: -1.74 });
      flat.box(0.012, 1.58, 0.014, RUBBER, { x, y: 1.4, z: -0.72 });
      flat.box(0.02, 0.035, 0.16, '#3a3f42', { x: side * (half + 0.024), y: 1.52, z: -0.88 });
      painted.beam({ x: side * 0.98, y: 1.72, z: -1.5 }, { x: side * 1.16, y: 1.74, z: -1.52 }, 0.05, DARK, 0.05);
      trim.box(0.08, 0.36, 0.2, DARK, { x: side * 1.2, y: 1.8, z: -1.52 });
      flat.box(0.06, 0.3, 0.01, '#b9cfd0', { x: side * 1.2, y: 1.8, z: -1.415 });
      // Mud flaps behind each wheel.
      for (const wheel of wheels.filter(w => w.x > 0)) {
        flat.box(0.26, 0.24, 0.02, RUBBER, { x: side * 0.92, y: 0.4, z: wheel.z + 0.55 });
      }
    }
    for (const z of [-0.58, 0.58]) flat.box(0.012, 1.7, 0.014, RUBBER, { x: half + 0.016, y: 1.42, z });
    flat.box(0.02, 0.18, 0.04, '#3a3f42', { x: half + 0.024, y: 1.5, z: -0.48 });
    flat.box(0.03, 0.04, 2.0, '#3a3f42', { x: half + 0.02, y: 2.3, z: 1.4 });
    for (const side of [-1, 1]) trim.box(0.6, 0.05, 0.28, DARK, { x: side * 0.34, y: 0.42, z: -0.0 });

    // The roof: the light bar along its front, a cooling box and an aerial further back, and
    // marker lamps at the back corners.
    trim.box(1.7, 0.08, 0.3, DARK, { y: roof + 0.04, z: -0.42 });
    trim.box(0.5, 0.12, 0.24, '#e4e8e6', { y: roof + 0.1, z: -0.42 });
    trim.box(0.9, 0.16, 0.8, '#e8e6dc', { y: roof + 0.08, z: 1.5 });
    trim.box(0.06, 0.08, 0.1, DARK, { x: -0.5, y: roof + 0.04, z: 0.5 });
    for (const side of [-1, 1]) trim.box(0.28, 0.17, 0.08, DARK, { x: side * 0.82, y: roof - 0.11, z: back + 0.03 });

    trim.parts.push(...flat.parts);

    return {
      wheels,
      headlamps: { square: true, size: [0.34, 0.14], x: 0.74, y: 0.97, z: -2.605 },
      brakeLights: { x: 0.9, y: 0.95, z: back + 0.02, size: [0.13, 0.17] },
      reverseLights: { x: 0.9, y: 0.79, z: back + 0.02, size: [0.13, 0.1] },
      mounts: {
        flag: [0.8, roof, 2.7],
        teddy: [-0.45, roof, 0.3],
        winch: [0, 0.5, -2.72],
        hitch: [0, 0.56, back + 0.16],
      },
      tent: [0, roof, 1.2, 2.6, 1.14],
      plateEnds: [1],
      livery: true,
      blue: [
        lens(-0.55, roof + 0.13, -0.42, 0.56, 0.1, 0.22, 0),
        lens(0.55, roof + 0.13, -0.42, 0.56, 0.1, 0.22, 1),
        lens(-0.82, roof - 0.11, back + 0.09, 0.24, 0.13, 0.04, 1),
        lens(0.82, roof - 0.11, back + 0.09, 0.24, 0.13, 0.04, 0),
        lens(-0.38, 0.84, -2.66, 0.12, 0.05, 0.03, 0),
        lens(0.38, 0.84, -2.66, 0.12, 0.05, 0.03, 1),
      ],
      voice: { engine: 0.92, diesel: 0.6 },
    };
  },

  fireengine(painted, trim) {
    // A water tender of the Czech fire service on a heavy lorry with all four wheels driven: a red
    // crew cab with four doors over the front wheels, a red body behind it with three aluminium
    // roller shutters each side and one at the back, a white band along the lower sides and white
    // round the arches, an aluminium deck on the roof with a ladder on its rack, a ladder up the
    // back, orange and yellow strips on the back corners and big tyres for rough ground. Its water
    // monitor stands on the deck behind the cab (`monitor`), and blue lamps flash on the front of
    // the cab's roof, in the grille and at the back corners of the deck (`blue`).
    const { red, white, alloy } = LIVERY;
    const flat = new PartsBuilder();
    const wheels = [-1.0, 1.0].flatMap(x =>
      [-2.45, 1.65].map(z => ({ x, z, radius: 0.62, width: 0.44, hub: '#a9aeab', lugs: 14 })),
    );
    const fronts = wheels.filter(wheel => wheel.z < 0);
    const rears = wheels.filter(wheel => wheel.z > 0);
    const half = 1.18;
    const arch = 0.78;
    const edge = 0.88;
    const cabSill = 1.05;
    const bodySill = 1.12;
    const bevel = 0.08;
    const cabBack = -0.9;
    const bodyFront = -0.8;
    const back = 3.85;
    const deck = 2.98;
    const cabTop = [
      [-3.52, 2.02],
      [-3.36, 2.98],
      [-3.22, 3.12],
      [cabBack - 0.05, 3.12],
      [cabBack, 3.06],
    ];
    painted.add(
      bevelledProfile(
        [...cabTop, [cabBack, cabSill], ...archCut(fronts[0], arch, cabSill), [-3.5, cabSill], [-3.54, 1.2]],
        half * 2,
        bevel,
      ),
      red,
    );
    painted.add(
      bevelledProfile(
        [
          [bodyFront, deck],
          [back, deck],
          [back, bodySill],
          ...archCut(rears[0], arch, bodySill),
          [bodyFront, bodySill],
        ],
        half * 2,
        bevel,
      ),
      red,
    );
    wheelWells(trim, fronts, arch, cabSill, 0.74);
    wheelWells(trim, rears, arch, bodySill, 0.74);

    // The chassis: the backbone tube down the middle with the axles swinging from it, a frame on
    // top of it under the cab and the body, the fuel tank, the bumper and the bar under the back.
    trim.add(new THREE.CylinderGeometry(0.16, 0.16, 6.6, 10), DARK, { y: 0.72, z: 0.15, rx: Math.PI / 2 });
    for (const { z } of fronts.concat(rears).filter(wheel => wheel.x > 0)) {
      trim.box(1.6, 0.2, 0.24, DARK, { y: 0.68, z });
      trim.box(0.44, 0.36, 0.44, METAL, { y: 0.72, z });
    }
    for (const side of [-1, 1]) trim.box(0.2, 0.26, 6.9, DARK, { x: side * 0.5, y: 0.98, z: 0.25 });
    trim.box(0.42, 0.36, 0.9, '#3a3f42', { x: 0.8, y: 0.92, z: -0.35 });
    trim.box(2.36, 0.46, 0.26, '#d6d8d3', { y: 1.0, z: -3.59 });
    trim.box(2.0, 0.14, 0.1, DARK, { y: 0.82, z: back + 0.08 });
    for (const side of [-1, 1]) trim.box(0.08, 0.34, 0.1, DARK, { x: side * 0.7, y: 0.96, z: back + 0.04 });

    // The cab: the windscreen in two halves with wipers, the grille, the doors with their windows,
    // seams and handles, steps up behind the front wheels, big mirrors on arms, and the band.
    const rake = Math.atan2(0.16, 0.96);
    const screenAt = { y: 2.5 + Math.sin(rake) * 0.012, z: -3.44 - Math.cos(rake) * 0.012 };
    trim.box(2.1, 0.8, 0.02, GLASS, { ...screenAt, rx: rake });
    trim.box(0.06, 0.8, 0.03, RUBBER, { ...screenAt, rx: rake });
    wipers(trim, { width: 2.0, height: 0.8, depth: 0.02, ...screenAt, rx: rake });
    trim.box(1.7, 0.34, 0.03, DARK, { y: 1.74, z: -3.545 });
    for (const y of [1.64, 1.74, 1.84]) flat.box(1.62, 0.03, 0.02, '#5d6366', { y, z: -3.565 });
    for (const side of [-1, 1]) {
      const x = side * (half + 0.008);
      for (const pane of [
        [
          [-3.28, 2.1],
          [-2.3, 2.1],
          [-2.3, 2.86],
          [-3.16, 2.86],
        ],
        [
          [-2.08, 2.1],
          [-1.2, 2.1],
          [-1.2, 2.86],
          [-2.08, 2.86],
        ],
      ])
        trim.add(profile(pane, 0.016), GLASS, { x });
      for (const z of [-2.19, -1.08]) flat.box(0.012, 1.88, 0.014, RUBBER, { x: side * (half + 0.016), y: 2.04, z });
      for (const z of [-2.42, -1.3]) flat.box(0.02, 0.04, 0.18, '#3a3f42', { x: side * (half + 0.024), y: 1.95, z });
      // Two steps up behind the front wheel, hung from the cab.
      trim.box(0.04, 0.56, 0.5, DARK, { x: side * (half - 0.04), y: 0.8, z: -1.42 });
      for (const y of [0.56, 0.84]) trim.box(0.32, 0.04, 0.5, DARK, { x: side * (half - 0.18), y, z: -1.42 });
      trim.beam({ x: side * 1.14, y: 2.52, z: -3.28 }, { x: side * 1.42, y: 2.56, z: -3.34 }, 0.05, DARK);
      trim.box(0.1, 0.52, 0.28, DARK, { x: side * 1.44, y: 2.5, z: -3.34 });
      flat.box(0.08, 0.44, 0.01, '#b9cfd0', { x: side * 1.44, y: 2.5, z: -3.195 });
      flat.box(0.14, 0.08, 0.03, '#e39a3b', { x: side * 1.0, y: 1.0, z: -3.735 });
    }
    painted.add(facePanel(slanted(-1.08, 1.08, 1.3, 1.5, 0), 0.012), white, {
      z: -3.536 - 0.014,
      rx: Math.atan2(0.02, 0.82),
    });
    plate(trim, 1.0, -3.72, -1);

    // The cab's roof: the light bar across its front, marker lamps and an aerial.
    trim.box(1.9, 0.08, 0.32, DARK, { y: 3.16, z: -2.98 });
    trim.box(0.5, 0.12, 0.26, '#3a3f42', { y: 3.24, z: -2.98 });
    for (const x of [-0.3, 0, 0.3]) flat.box(0.12, 0.05, 0.04, '#e39a3b', { x, y: 3.06, z: -3.255 });
    trim.box(0.06, 0.08, 0.1, DARK, { x: 0.7, y: 3.16, z: -1.3 });

    // The body: three roller shutters each side above the band, white round the arches, and mud
    // flaps behind the back wheels.
    const shutter = (parts, width, height, at, facing) => {
      // A shutter `width` across and `height` high, its middle `at`, facing along `facing` (x or z).
      const across = facing === 'x' ? { rx: 0 } : { ry: Math.PI / 2 };
      const along = (offset, extra = {}) => ({ ...at, ...extra, [facing]: at[facing] + offset });
      const sign = Math.sign(at[facing]);
      parts.add(new THREE.BoxGeometry(0.02, height, width), alloy, { ...along(0), ...across });
      for (let y = -height / 2 + 0.16; y < height / 2 - 0.04; y += 0.1) {
        parts.add(new THREE.BoxGeometry(0.008, 0.012, width - 0.04), '#8f9593', {
          ...along(sign * 0.014, { y: at.y + y }),
          ...across,
        });
      }
      parts.add(new THREE.BoxGeometry(0.03, 0.06, width - 0.12), '#7d8381', {
        ...along(sign * 0.02, { y: at.y - height / 2 + 0.07 }),
        ...across,
      });
    };
    plainParts(trim, alloyParts => {
      for (const side of [-1, 1]) {
        const x = side * (half + 0.01);
        for (const [from, to, low] of [
          [bodyFront + 0.14, 0.86, 1.44],
          [1.02, 2.28, 1.62],
          [2.44, back - 0.14, 1.44],
        ])
          shutter(alloyParts, to - from, 2.84 - low, { x, y: (2.84 + low) / 2, z: (from + to) / 2 }, 'x');
      }
      shutter(alloyParts, 1.4, 1.4, { x: 0, y: 2.14, z: back + 0.01 }, 'z');
    });
    const out = half + 0.008;
    const band = (from, to, top) => {
      const under = z => along(top, z) - bevel - 0.01;
      const outline = [
        [from, 1.12],
        [to, 1.12],
        [to, 1.36],
        [from, 1.36],
      ];
      for (const panel of sidePanels(outline, under, wheels, edge)) {
        for (const side of [-1, 1]) painted.add(profile(panel, 0.012), white, { x: side * out });
      }
    };
    band(-3.46, cabBack - 0.05, cabTop);
    band(bodyFront + 0.05, back - 0.05, [
      [bodyFront, deck],
      [back, deck],
    ]);
    for (const wheel of wheels) {
      painted.add(profile(archBand(wheel, arch, edge, wheel.z < 0 ? cabSill : bodySill), 0.04), white, {
        x: Math.sign(wheel.x) * (half + 0.012),
      });
    }
    for (const side of [-1, 1]) trim.box(0.5, 0.56, 0.03, DARK, { x: side * 1.0, y: 0.84, z: rears[0].z + 0.78 });

    // The back: the white band across it, orange and yellow strips slanting down the corners, a
    // ladder up the left of it and the plate.
    painted.add(facePanel(slanted(-1.08, 1.08, 1.12, 1.36, 0), 0.012), white, { z: back + 0.008 });
    for (const side of [-1, 1]) {
      for (let k = 0; k < 16; k++) {
        const u = -1.2 + k * 0.16;
        const stripe = clipToBox(
          slanted(u, u + 0.08, 1.44, 2.84, side * 0.5).map(([x, y]) => [x + side * 0.92, y]),
          [side * 0.92 - 0.15, 1.44],
          [side * 0.92 + 0.15, 2.84],
        );
        if (stripe.length < 3) continue;
        painted.add(facePanel(stripe, 0.012), k % 2 ? '#e86a28' : '#f0d13a', { z: back + 0.008 });
      }
    }
    plainParts(trim, ladder => {
      for (const x of [-1.04, -0.72]) {
        ladder.box(0.04, deck + 0.3 - 1.2, 0.04, alloy, { x, y: (deck + 0.3 + 1.2) / 2, z: back + 0.12 });
        for (const y of [1.5, 2.5]) ladder.box(0.04, 0.04, 0.12, alloy, { x, y, z: back + 0.06 });
      }
      for (let y = 1.32; y < deck + 0.25; y += 0.28)
        ladder.box(0.32, 0.03, 0.03, alloy, { x: -0.88, y, z: back + 0.12 });
    });
    plate(trim, 1.24, back + 0.014, 1, 0.2);

    // The deck on the roof: an aluminium floor with a rail round it, the ladder on its rack along
    // the left, a locker on the right, and the water monitor at the front.
    trim.box(half * 2 - 0.1, 0.05, back - bodyFront - 0.06, '#9da2a0', { y: deck + 0.025, z: (back + bodyFront) / 2 });
    plainParts(trim, rail => {
      const length = back - bodyFront - 0.2;
      for (const side of [-1, 1]) {
        rail.box(0.04, 0.04, length, alloy, { x: side * 1.1, y: deck + 0.32, z: (back + bodyFront) / 2 });
        for (let i = 0; i <= 4; i++) {
          rail.box(0.04, 0.28, 0.04, alloy, { x: side * 1.1, y: deck + 0.17, z: bodyFront + 0.1 + (i * length) / 4 });
        }
      }
      rail.box(2.24, 0.04, 0.04, alloy, { y: deck + 0.32, z: back - 0.1 });
      for (const z of [0.4, 3.3]) {
        for (const x of [-0.64, -0.2]) rail.box(0.05, 0.3, 0.05, DARK, { x, y: deck + 0.2, z });
        rail.box(0.56, 0.05, 0.08, DARK, { x: -0.42, y: deck + 0.37, z });
      }
      for (const x of [-0.66, -0.18]) rail.box(0.06, 0.07, 3.4, '#d9dcda', { x, y: deck + 0.43, z: 1.85 });
      for (let z = 0.3; z < 3.5; z += 0.28) rail.box(0.42, 0.035, 0.035, '#d9dcda', { x: -0.42, y: deck + 0.43, z });
    });
    trim.box(0.9, 0.36, 2.0, alloy, { x: 0.55, y: deck + 0.23, z: 1.7 });
    // The posts the blue lamps at the back stand on, so they show over the rail and the ladder.
    for (const side of [-1, 1]) trim.box(0.08, 0.27, 0.08, DARK, { x: side * 0.96, y: deck + 0.165, z: back - 0.3 });
    for (const z of [1.03, 2.37]) flat.box(0.6, 0.02, 0.02, '#8f9593', { x: 0.55, y: deck + 0.42, z });

    // The water monitor: a riser with the turning head on it, and the barrel on its trunnion.
    const base = new PartsBuilder({ bevel: BEVEL });
    base
      .add(new THREE.CylinderGeometry(0.17, 0.19, 0.08, 12), DARK, { y: 0.04 })
      .add(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 10), alloy, { y: 0.2 })
      .box(0.26, 0.14, 0.18, red, { y: 0.37 });
    const barrel = new PartsBuilder();
    barrel
      .add(new THREE.CylinderGeometry(0.065, 0.065, 0.3, 10), DARK, { rz: Math.PI / 2 })
      .add(new THREE.CylinderGeometry(0.06, 0.045, 0.78, 10), alloy, { z: -0.43, rx: Math.PI / 2 })
      .add(new THREE.CylinderGeometry(0.045, 0.06, 0.16, 10), DARK, { z: -0.88, rx: Math.PI / 2 })
      .add(new THREE.BoxGeometry(0.03, 0.03, 0.26), DARK, { y: 0.07, z: 0.1 });

    trim.parts.push(...flat.parts);

    return {
      wheels,
      headlamps: { x: 0.8, y: 1.02, z: -3.74, radius: 0.11 },
      brakeLights: { x: 0.9, y: 1.24, z: back + 0.03, size: [0.22, 0.14] },
      reverseLights: { x: 0.62, y: 1.24, z: back + 0.03, size: [0.14, 0.12] },
      mounts: {
        flag: [1.0, deck + 0.05, 3.3],
        teddy: [-0.5, 3.12, -1.6],
        winch: [0, 0.92, -3.76],
        hitch: [0, 0.98, back + 0.24],
      },
      tent: [0, 3.12, -1.9, 1.8, 1.3],
      plateEnds: [],
      livery: true,
      blue: [
        lens(-0.66, 3.26, -2.98, 0.6, 0.12, 0.28, 0),
        lens(0.66, 3.26, -2.98, 0.6, 0.12, 0.28, 1),
        lens(-0.96, deck + 0.39, back - 0.3, 0.24, 0.18, 0.2, 1),
        lens(0.96, deck + 0.39, back - 0.3, 0.24, 0.18, 0.2, 0),
        lens(-0.62, 1.69, -3.58, 0.14, 0.05, 0.03, 1),
        lens(0.62, 1.69, -3.58, 0.14, 0.05, 0.03, 0),
      ],
      monitor: { at: [0, deck + 0.05, -0.42], base, barrel, pivot: [0.37, 0], tip: [0, -0.96] },
      voice: { engine: 0.96, set: 'heavy', diesel: 0.35, horn: 'air' },
      camera: 1.4,
    };
  },

  // See racers.js.
  formula,
  gt,
  classic,
  dunebuggy,
};

/** A flat panel `width` by `height` with rounded corners, `depth` thick, facing along Z. */
function roundedPanel(width, height, depth, radius) {
  const [w, h] = [width / 2 - radius, height / 2 - radius];
  const shape = new THREE.Shape();
  shape.absarc(w, h, radius, 0, Math.PI / 2);
  shape.absarc(-w, h, radius, Math.PI / 2, Math.PI);
  shape.absarc(-w, -h, radius, Math.PI, Math.PI * 1.5);
  shape.absarc(w, -h, radius, Math.PI * 1.5, Math.PI * 2);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 2 }).translate(0, 0, -depth / 2);
}

/**
 * The parts of one of the garage's vehicles, for building it here or a copy of it elsewhere (the
 * farm's tractors, the traffic): from its model if it has one (see modelled.js), whose number
 * plates go where the file says, and from its boxes if it has none. A copy of a modelled one
 * that no material paints has its body in the colour `paint`.
 */
export function vehicleParts(name, paint = null) {
  const painted = new PartsBuilder({ bevel: BEVEL });
  const trim = new PartsBuilder({ bevel: BEVEL });
  const cargo = new PartsBuilder({ bevel: BEVEL });
  // A vehicle that is only a model has no boxes to fall back on: it is the off-roader's, then.
  const build = VEHICLE_BUILDERS[name] ?? VEHICLE_BUILDERS.offroader;
  const spec = modelled(name, painted, trim, cargo, paint) ?? build(painted, trim, cargo);
  for (const [x, y, z, out] of spec.platesAt ?? []) plate(trim, y, z, out, x);
  if (spec.trailer?.platesAt) {
    for (const [x, y, z, out] of spec.trailer.platesAt) plate(spec.trailer.parts, y, z, out, x);
    hitchParts(spec.trailer.parts, spec.trailer.tow);
  }
  return { painted, trim, cargo, spec };
}

/**
 * The garage's tractor at work on a farm, in the paint `color`: its body as `root`, without its
 * wheels, and its description. `fit(trim)` may add to its fittings. Its lamps are never lit.
 */
export function tractorAtWork(color, fit = null) {
  const { painted, trim, spec } = vehicleParts('tractor', color);
  fit?.(trim);
  // A model has room left in it for its lamps, which the one built in code does not.
  if (spec.model) for (const { shape } of [spec.headlamps, spec.brakeLights, spec.reverseLights]) trim.add(shape, null);
  const root = new THREE.Group();
  root.add(painted.mesh({ material: painted.smooth ? satinMaterial : flatMaterial(color) }), trim.mesh());
  if (spec.glass) root.add(new THREE.Mesh(spec.glass, glassMaterial));
  return { root, spec };
}

/**
 * Mud thrown up over the car from below: `amount` (0 clean to 1 caked) sets how high it
 * reaches, and `space` turns world positions into the car's own, where y is the height
 * above the ground under it, so the splashes stay put on the car as it moves.
 */
const MUD = {
  amount: { value: 0 },
  color: { value: new THREE.Color('#5e4a33') },
  space: { value: new THREE.Matrix4() },
};

const MUD_FRAGMENT = /* glsl */ `
  {
    float splash = texture2D( mudDetail, vMud.xz * 0.8 + vMud.y * 0.5 ).a;
    float spots = texture2D( mudDetail, vec2( vMud.x * 1.3 + vMud.z * 0.7, vMud.y * 1.1 ) ).r;
    // A ragged line up to where it reaches, and spots flicked up above it.
    float reach = mudAmount * 1.4 + ( splash - 0.5 ) * 0.4;
    float mud = 1.0 - smoothstep( reach - 0.15, reach + 0.05, vMud.y );
    mud = max( mud, smoothstep( 0.58, 0.66, spots ) * ( 1.0 - smoothstep( reach, reach + 0.6, vMud.y ) ) );
    mud *= smoothstep( 0.0, 0.08, mudAmount );
    diffuseColor.rgb = mix( diffuseColor.rgb, mudColor * ( 0.8 + 0.4 * splash ), mud * 0.85 );
    mudCover = mud;
  }
`;

/**
 * Lets `material` show the mud. What the material already does to its shader goes on after the
 * mud, and can tell how much of it there is at each point (`mudCover`, where `MUDDY` is defined).
 */
function addMud(material) {
  const rest = material.onBeforeCompile;
  material.defines = { ...material.defines, MUDDY: '' };
  material.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, {
      mudAmount: MUD.amount,
      mudColor: MUD.color,
      mudSpace: MUD.space,
      mudDetail: detailMap(),
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 mudSpace;\nvarying vec3 vMud;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMud = ( mudSpace * modelMatrix * vec4( transformed, 1.0 ) ).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float mudAmount;\nuniform vec3 mudColor;\nuniform sampler2D mudDetail;\nvarying vec3 vMud;',
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat mudCover = 0.0;\n${MUD_FRAGMENT}`);
    rest.call(material, shader, renderer);
  };
  return material;
}

/**
 * Pop-up lamps come up once it is this dark, and turn at this rate (all the way in 1 / POP_SPEED
 * seconds). A wink flips them for WINK seconds, lamps flashed on hold them up for LATCH seconds,
 * and a car parked for WINK_AFTER seconds winks.
 */
const POP_ON = 0.25;
const POP_SPEED = 2.2;
const WINK = 1.1;
const LATCH = 0.6;
const WINK_AFTER = 4;

/**
 * A pair of pop-up lamps from their spec, each turning on its own hinge: both built alike, or, for
 * a model, each from its own shapes (`pods`), whose lids are in the paint `satin`.
 */
function createPopups({ pods, painted, parts, lenses, hinge }, paint, satin, glow) {
  if (pods) {
    return pods.map(({ hinge, painted, parts, lens }) => {
      const pod = new THREE.Group();
      pod.position.set(...hinge);
      pod.add(painted.mesh({ material: satin }), parts.mesh(), new THREE.Mesh(lens, glow));
      return pod;
    });
  }
  const [x, y, z] = hinge;
  return [-1, 1].map(side => {
    const pod = new THREE.Group();
    pod.position.set(side * x, y, z);
    pod.add(painted.mesh({ material: paint }), parts.mesh(), lenses.mesh({ material: glow, castShadow: false }));
    return pod;
  });
}

/** How fast the tow truck's beacons turn while they are on, in radians a second, and how fast they light up. */
const BEACON_TURN = 4.4;
const BEACON_FADE = 3;

/**
 * How often the first responders' blue lamps flash, in flashes a second for each bank (the two
 * banks take turns), how bright a lens glows at the top of a flash, and how fast they come on.
 * A lit lens has a soft round glow about it, faint by day and bright at night (`BLUE_HALO_DAY`
 * of the way there in full daylight), so that the lamps show from behind and from far off without
 * lighting anything round them. `BLUE_HALO` is the size of the points that draw it, which with
 * the game's camera comes to a glow a little under half as many metres across.
 */
const BLUE_RATE = 1.6;
const BLUE_GLOW = 1.4;
const BLUE_FADE = 4;
const BLUE_HALO = 3.6;
const BLUE_HALO_DAY = 0.35;
/** The glow is held to lie this much nearer the camera than its lamp, in metres, so that the panel a lamp is set in doesn't cut it in half. */
const BLUE_HALO_AHEAD = 0.6;

/** A soft round spot, white and fading out from its middle, for the glow round a lit lamp. */
let haloTexture = null;
function haloSpot() {
  if (haloTexture) return haloTexture;
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const out = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      data.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - out) ** 1.6)], (y * size + x) * 4);
    }
  }
  haloTexture = new THREE.DataTexture(data, size, size);
  haloTexture.magFilter = haloTexture.minFilter = THREE.LinearFilter;
  haloTexture.needsUpdate = true;
  return haloTexture;
}

/** Has points drawn as big and where they are, but hidden only by what is `BLUE_HALO_AHEAD` in front of them. */
function drawnAhead(material) {
  material.onBeforeCompile = shader => {
    shader.uniforms.haloAhead = { value: BLUE_HALO_AHEAD };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float haloAhead;')
      .replace(
        '#include <project_vertex>',
        /* glsl */ `#include <project_vertex>
        vec4 nearer = projectionMatrix * vec4( mvPosition.xy, min( mvPosition.z + haloAhead, -0.2 ), 1.0 );
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;`,
      );
  };
  return material;
}

/**
 * The blue lenses of a first responder (see lens), as one mesh for each bank, and for each bank
 * the glows round its lenses, as points drawn in `halos`. A model's lenses have `shapes` of their
 * own, one for each bank.
 */
function createBlueLights(lenses, materials, halos, shapes) {
  return materials.flatMap((material, bank) => {
    const own = lenses.filter(l => l[6] === bank);
    const pieces = own.map(([x, y, z, width, height, depth]) =>
      new THREE.BoxGeometry(width, height, depth).translate(x, y, z),
    );
    const mesh = new THREE.Mesh(shapes?.[bank] ?? mergeGeometries(pieces), material);
    mesh.castShadow = false;
    const spots = new THREE.BufferGeometry().setFromPoints(own.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return [mesh, new THREE.Points(spots, halos[bank])];
  });
}

/**
 * The fire engine's water monitor from its spec: the base turning about its own Y on top of the
 * engine (`yaw`), the barrel tipping up about X on it (`pitch`), and an empty point at the
 * barrel's mouth (`nozzle`) whose -Z points out along it. Straight ahead and level as built.
 */
function createMonitor({ at, base, barrel, pivot, tip }) {
  const yaw = new THREE.Group();
  yaw.position.set(...at);
  const pitch = new THREE.Group();
  pitch.position.set(0, ...pivot);
  const nozzle = new THREE.Object3D();
  nozzle.position.set(0, ...tip);
  yaw.add(base.mesh());
  pitch.add(barrel.mesh(), nozzle);
  yaw.add(pitch);
  return { yaw, pitch, nozzle };
}

/**
 * The tow truck's wheel-lift from its spec: the arm on its hinge, folded up, and the slide in it.
 * `meshes` are all of its meshes, for the mud.
 */
function createLift({ painted, parts, slide, hinge, folded }, paint, satin) {
  const root = new THREE.Group();
  root.position.set(...hinge);
  root.rotation.x = folded;
  const arm = [painted.mesh({ material: painted.smooth ? satin : paint }), parts.mesh()];
  const sliding = new THREE.Group();
  const inner = slide.mesh();
  sliding.add(inner);
  // A second, inner stage of the slide, a metre long, stretched to fill the arm and the slide
  // between them while the slide is out further than usual for a bus or a lorry (see setLift).
  const stage = new PartsBuilder().box(0.15, 0.11, 1, STEEL, { z: 0.5 }).mesh();
  stage.visible = false;
  root.add(...arm, sliding, stage);
  return { root, slide: sliding, stage, meshes: [...arm, inner, stage] };
}

/**
 * A beacon standing `at` [x, y, z]: an amber lens on a dark base with a cap, and two reflectors
 * just proud of the lens on opposite sides, which glow and sweep round as the lens turns.
 * A model's lens has a `shape` of its own, and stands on the model's own base.
 */
function createBeacon(at, lens, glow, shape) {
  const root = new THREE.Group();
  root.position.set(...at);
  if (shape) {
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox;
    const [height, middle] = [(max.y - min.y) * 0.8, (max.y + min.y) / 2];
    const reflectors = new PartsBuilder();
    for (const end of [-1, 1])
      reflectors.box(max.x * 0.7, height, 0.012, '#ffffff', { y: middle, z: end * (max.z + 0.002) });
    const spin = new THREE.Group();
    spin.add(new THREE.Mesh(shape, lens), reflectors.mesh({ material: glow, castShadow: false }));
    root.add(spin);
    return { root, spin };
  }
  root.add(
    new PartsBuilder()
      .add(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10), DARK, { y: 0.02 })
      .add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8), DARK, { y: 0.205 })
      .mesh(),
  );
  const spin = new THREE.Group();
  // Eight sides, turned so that one faces each way along Z, where the reflectors sit.
  spin.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.15, 8, 1, false, -Math.PI / 8).translate(0, 0.115, 0), lens),
  );
  const reflectors = new PartsBuilder();
  const face = 0.1 * Math.cos(Math.PI / 8);
  for (const end of [-1, 1]) reflectors.box(0.07, 0.12, 0.012, '#ffffff', { y: 0.115, z: end * (face + 0.002) });
  spin.add(reflectors.mesh({ material: glow, castShadow: false }));
  root.add(spin);
  return { root, spin };
}

/**
 * The player's car, able to be any of the garage's vehicles. Without `mud` it stays clean and
 * shares its materials with the rest of the world; without `headlight` its lamps glow but cast
 * no beam, as another spotlight would change the shaders of everything lit.
 */
export function createCar({ mud = true, headlight: beam = true } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Parts painted grey rather than white come out a darker shade of the paint, which has a soft
  // sheen where it catches the sun.
  const paint = new THREE.MeshPhongMaterial({
    color: CAR_COLORS.orange,
    flatShading: true,
    vertexColors: true,
    shininess: 28,
    specular: '#2a2722',
  });
  // A body that is a model is round where the boxes are flat, and has satin paint in the same colour.
  const satin = satinPaint();
  satin.color = paint.color;
  // A modelled one that wears its own colours has them in the same paint, its black trim matt.
  const livery = satinPaint('#ffffff', { own: true });
  // Lamps glow brighter at night; brake lights glow when braking.
  const headlampMaterial = new THREE.MeshLambertMaterial({
    color: '#fff3ce',
    emissive: '#ffd88e',
    emissiveIntensity: 0.3,
  });
  const brakeMaterial = new THREE.MeshLambertMaterial({ color: '#ad3f28', emissive: '#ff3a1c', emissiveIntensity: 0 });
  // The white lamps that light up in reverse.
  const reverseMaterial = new THREE.MeshLambertMaterial({
    color: '#d9d8cc',
    emissive: '#ffffff',
    emissiveIntensity: 0,
  });

  // The tow truck's beacons: the lens glows a little while they turn, and the reflectors in it brightly.
  const beaconLens = new THREE.MeshLambertMaterial({ color: '#d58a32', emissive: '#ffae42', emissiveIntensity: 0 });
  const beaconGlow = new THREE.MeshLambertMaterial({ color: '#d58a32', emissive: '#ffb84d', emissiveIntensity: 0 });

  // The first responders' flashing lamps, in two banks that take turns, each blue or red (see
  // `tintFlashers`), and the glow round each lit one.
  const blueMaterials = [0, 1].map(() => new THREE.MeshLambertMaterial({ emissiveIntensity: 0 }));
  const blueHalos = [0, 1].map(() =>
    drawnAhead(
      new THREE.PointsMaterial({
        map: haloSpot(),
        size: BLUE_HALO,
        transparent: true,
        opacity: 0,
        visible: false,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  /** Gives the two banks the colours of the vehicle that is out, blue unless it says otherwise. */
  function tintFlashers(colours = ['blue', 'blue']) {
    colours.forEach((colour, bank) => {
      const { lens, lit, halo } = FLASHERS[colour];
      blueMaterials[bank].color.set(lens);
      blueMaterials[bank].emissive.set(lit);
      blueHalos[bank].color.set(halo);
    });
  }

  // The lamps, and the glass with them, as what stays clean of the mud.
  const lampMaterials = [
    headlampMaterial,
    brakeMaterial,
    reverseMaterial,
    beaconLens,
    beaconGlow,
    ...blueMaterials,
    glassMaterial,
  ];
  // The soft glow round the lit lamps in the dark, ahead and behind (see world/glow.js).
  const headGlow = glowMaterial('#ffd088');
  const tailGlow = glowMaterial('#ff4326');

  // The lorry's trailer isn't fixed to the lorry, so it lives beside it in the scene.
  const towed = new THREE.Group();

  // The mud goes on the body, the wheels and the trailers, but not on the lamps or what rides
  // on the roof. Materials shared with the rest of the world get copies of their own.
  const muddied = new Map([paint, satin, livery].map(material => [material, mud ? addMud(material) : material]));
  const muddy = mesh => {
    if (!mud) return;
    if (!muddied.has(mesh.material)) muddied.set(mesh.material, addMud(mesh.material.clone()));
    mesh.material = muddied.get(mesh.material);
  };

  /**
   * What a modelled vehicle is from far off, and to the sun: its far shape, twice. One copy draws
   * nothing and only casts the vehicle's shadow, in place of its body and wheels, which then cast
   * none: the shadows are too coarse to show the difference, and it is a tenth of the triangles.
   * The other, in the body's own paint, is drawn in place of the body and wheels while it is far
   * away (see setFar).
   */
  function createDistant(spec) {
    const root = new THREE.Group();
    const shadow = new THREE.Mesh(spec.far(), shadowOnly);
    shadow.castShadow = true;
    const shape = new THREE.Group();
    for (const { shape: geometry, painted, at } of spec.farParts) {
      const part = new THREE.Mesh(geometry, painted ? satin : spec.livery ? livery : smoothColorMaterial);
      part.applyMatrix4(at);
      part.receiveShadow = true;
      shape.add(part);
    }
    shape.visible = false;
    root.add(shadow, shape);
    return { root, shape };
  }

  /** Each vehicle is built the first time it is chosen. */
  const vehicles = {};
  function build(name) {
    const { painted, trim, cargo: cargoParts, spec } = vehicleParts(name);
    // A race car has none, and the flatbed fits its own at the back (`plateEnds` are the ends left to this).
    if (spec.plates !== false) numberPlates([trim, painted], { ends: spec.plateEnds });
    const shell = new THREE.Group();
    if (!painted.isEmpty) shell.add(painted.mesh({ material: painted.smooth ? satin : paint }));
    shell.add(trim.mesh(trim.smooth && spec.livery ? { material: livery } : {}));
    if (spec.coat) shell.add(spec.coat.mesh({ material: spec.coat.smooth ? satinMaterial : paintMaterial }));
    // What a far shape stands in for: the body, and the wheels and the fittings further down.
    const bodywork = [...shell.children];
    if (spec.glass) {
      const glass = new THREE.Mesh(spec.glass, glassMaterial);
      glass.receiveShadow = true;
      shell.add(glass);
    }
    const cargo = cargoParts.isEmpty ? null : cargoParts.mesh();
    if (cargo) shell.add(cargo);
    const [tx, ty, tz, length, ladder] = spec.tent;
    // An open car has no roof to put the tent up on, so it carries it packed.
    const tent = spec.openTop ? createPackedTent(length) : createRoofTent(length, ty, ladder);
    tent.root.position.set(tx, ty, tz);
    tent.root.visible = false;
    shell.add(tent.root);
    // Pop-up lamps have the lamps in them.
    const popups = spec.popups ? createPopups(spec.popups, paint, satin, headlampMaterial) : [];
    for (const pod of popups) shell.add(pod);
    // Each pair of lamps is one mesh: two boxes or discs, or its own `shape` lying on the body.
    const pair = (geometry, { x, y, z, shape }) =>
      new THREE.Mesh(shape ?? mergeGeometries([-1, 1].map(side => geometry.clone().translate(side * x, y, z))));
    const { square, radius = 0.19, size = [0.34, 0.18] } = spec.headlamps;
    const lamp = square
      ? new THREE.BoxGeometry(...size, 0.06)
      : new THREE.CylinderGeometry(radius, radius, 0.08, 12).rotateX(Math.PI / 2);
    const lamps = pair(lamp, spec.headlamps);
    lamps.material = headlampMaterial;
    // A lamp at the back is a box, or a disc where it has a `radius`.
    const tailLamp = ({ radius, size = [0.23, 0.28] }) =>
      radius
        ? new THREE.CylinderGeometry(radius, radius, 0.06, 12).rotateX(Math.PI / 2)
        : new THREE.BoxGeometry(...size, 0.06);
    const brakes = pair(tailLamp(spec.brakeLights), spec.brakeLights);
    brakes.material = brakeMaterial;
    shell.add(brakes);
    // The lorry's reversing lamps are on its trailer.
    if (spec.reverseLights) {
      const reversing = pair(tailLamp(spec.reverseLights), spec.reverseLights);
      reversing.material = reverseMaterial;
      shell.add(reversing);
    }
    if (!spec.popups) shell.add(lamps);
    // The tow truck's wheel-lift, folded up, and the beacons on its roof, the second turned a
    // quarter of the way round from the first.
    const lift = spec.lift ? createLift(spec.lift, paint, satin) : null;
    if (lift) shell.add(lift.root);
    const beacons = (spec.beacons ?? []).map((at, i) => {
      const beacon = createBeacon(at, beaconLens, beaconGlow, spec.beaconShapes?.[i]);
      beacon.spin.rotation.y = (i * Math.PI) / 2;
      shell.add(beacon.root);
      return beacon;
    });
    const blue = spec.blue ? createBlueLights(spec.blue, blueMaterials, blueHalos, spec.blueShapes) : [];
    if (blue.length) shell.add(...blue);
    const monitor = spec.monitor ? createMonitor(spec.monitor) : null;
    if (monitor) shell.add(monitor.yaw);
    // Measured before it goes on the car, so where the car is doesn't come into it.
    const reach = sizeOf(shell, spec);
    const drawn = planOf(shell, spec.wheels, reach);
    // Nor do the glows round the lamps come into it.
    shell.add(lampGlow(spec.headlamps, -1, headGlow), lampGlow(spec.brakeLights, 1, tailGlow, 1.4));
    // The winch and the tow ball are fixed to every vehicle but stay out of its size, which the
    // collisions use. The lorry's ball is on the back of its trailer.
    const fittings = new PartsBuilder();
    winchParts(fittings, spec.mounts.winch);
    if (!spec.trailer) hitchParts(fittings, spec.mounts.hitch);
    bodywork.push(fittings.mesh());
    shell.add(bodywork.at(-1));
    body.add(shell);
    // What the bed carries rides on it, clean of the mud and out of the size, like the fittings.
    const load = spec.bed ? createLoadSpot(shell, spec.bed, spec.bed.at) : null;
    if (load && spec.bed.load) load.show(spec.bed.load, load.slotsOf(spec.bed.load).length);
    const trailer = spec.trailer ? createTrailer(spec.trailer, paint, satin, brakeMaterial, reverseMaterial) : null;
    if (trailer) towed.add(trailer.root);

    // Wheels hang from the root rather than the body, so they don't lean with it.
    const wheels = spec.wheels.map(({ x, z, radius, width, hub, holes, lugs, face, shape }) => {
      const wheel = shape ? modelledWheel(shape, radius) : createWheel(radius, width, hub, holes, lugs, face);
      // At rest each wheel sits a little above its own radius, leaving room to droop.
      wheel.rest = radius + 0.06;
      wheel.pivot.position.set(x, wheel.rest, z);
      root.add(wheel.pivot);
      return { ...wheel, front: z < 0 };
    });

    for (const part of [...shell.children, ...popups.flatMap(pod => pod.children), ...(lift?.meshes ?? [])]) {
      if (part.isMesh && !lampMaterials.includes(part.material)) muddy(part);
    }
    for (const wheel of wheels) wheel.spin.children.forEach(muddy);
    trailer?.root.traverse(part => part.isMesh && !lampMaterials.includes(part.material) && muddy(part));
    // The far shape casts the shadow of a modelled vehicle's body and wheels. What it carries casts its own.
    const distant = spec.far ? createDistant(spec) : null;
    if (distant) {
      for (const part of bodywork) part.castShadow = false;
      for (const wheel of wheels) wheel.tire.castShadow = false;
    }
    return (vehicles[name] = {
      shell,
      bodywork,
      distant,
      wheels,
      spec,
      cargo,
      tent,
      trailer,
      popups,
      lift,
      beacons,
      blue,
      monitor,
      load,
      size: reach,
      plan: drawn,
    });
  }

  // One spotlight between the headlamps keeps the light count (and cost) down.
  const headlight = beam ? new THREE.SpotLight('#fff0bd', 0, LAMP_REACH, Math.PI * 0.24, 0.6, 1.2) : null;
  if (headlight) body.add(headlight, headlight.target);

  const decorations = {
    flag: createFlag(),
    teddy: createTeddy(),
  };
  for (const decoration of Object.values(decorations)) {
    decoration.visible = false;
    body.add(decoration);
  }
  // The bikes, on their carrier on the tow ball or up on the roof (see bikes.js).
  const bikes = createBikes({ lamps: { brake: brakeMaterial, reverse: reverseMaterial }, muddy });
  body.add(bikes.root);

  let current = build('offroader');
  let rainbow = false;
  let tentOpen = 0;
  let tentChosen = false;

  // Pop-up lamps stand up while the lamps are on (`lamps`, how dark it is), and flip the other
  // way for a moment as a wink. `lifts` is how far up each one is, from 0 down to 1 up.
  let lamps = 0;
  let latch = 0;
  const lifts = [0, 0];
  const flips = [0, 0];
  let lastTime = 0;
  const parkedAt = new THREE.Vector3();
  let parkedFor = 0;
  let winks = 0;
  // The tow truck's beacons light up and turn while they are on, and stop where they are once off.
  let beaconOn = false;
  let beaconLight = 0;
  // The first responders' blue lamps flash while they are on, coming on and going out softly.
  let blueOn = false;
  let blueLight = 0;

  // The brake and reversing lamps ease to where they are going rather than switching.
  const glow = { eased: false, brake: { at: 0, to: 0 }, reverse: { at: 0, to: 0 } };
  const lampMaterial = { brake: brakeMaterial, reverse: reverseMaterial };
  /** Moves each of them `part` of the way from off to fully on. */
  function fadeLamps(part) {
    for (const name of ['brake', 'reverse']) {
      const lamp = glow[name];
      const full = name === 'brake' ? BRAKE_GLOW : REVERSE_GLOW;
      lamp.at += THREE.MathUtils.clamp(lamp.to - lamp.at, -part * full, part * full);
      lampMaterial[name].emissiveIntensity = lamp.at;
    }
    // The lamps behind glow a little in the dark, and brightly under braking.
    setGlow(tailGlow, Math.min(1, (glow.brake.at / BRAKE_GLOW) * (0.3 + 0.7 * Math.min(1, lamps)) * 1.6));
  }

  /** Turns the pop-up lamps as far up as they have got, easing in and out like a motor, and the beam with them. */
  function poseLamps() {
    const ease = lift => (1 - Math.cos(lift * Math.PI)) / 2;
    current.popups.forEach((pod, i) => {
      const { down, up = 0 } = current.spec.popups;
      pod.rotation.x = THREE.MathUtils.lerp(down, up, ease(lifts[i]));
    });
    const up = current.popups.length ? ease(Math.min(...lifts)) : 1;
    if (headlight) headlight.intensity = lamps * 55 * up;
    setGlow(headGlow, THREE.MathUtils.smoothstep(lamps, 0.25, 0.8) * up);
  }

  /** Moves the pop-up lamps on by `dt` seconds, towards standing up or lying down. */
  function popUp(dt) {
    // Parked for a while, the car winks: with one lamp, and with the other the next time.
    if (root.position.distanceToSquared(parkedAt) > 0.01) {
      parkedAt.copy(root.position);
      parkedFor = 0;
    } else if (parkedFor < WINK_AFTER && (parkedFor += dt) >= WINK_AFTER) car.wink(winks++ % 2);
    latch = Math.max(0, latch - dt);
    for (let i = 0; i < 2; i++) {
      flips[i] = Math.max(0, flips[i] - dt);
      const up = (lamps >= POP_ON || latch > 0) !== flips[i] > 0;
      lifts[i] = THREE.MathUtils.clamp(lifts[i] + (up ? dt : -dt) * POP_SPEED, 0, 1);
    }
    poseLamps();
  }

  const car = {
    root,
    body,
    towed,
    wheels: current.wheels,
    /** The current vehicle's description, and its trailer ({ root, wheels, spec }) if it has one. */
    spec: current.spec,
    /**
     * Where the current vehicle's fixed fittings are, in its own frame (x right, y up, z back):
     * `winch`, where the rope leaves the fairlead at the front, and `hitch`, the top of the tow
     * ball at the back (the lorry's, on the back of its trailer when that is straight behind).
     * `flag` and `teddy` are the roof item mounts. A modelled vehicle also has `seat`, where its
     * driver sits, for a camera inside.
     */
    mounts: current.spec.mounts,
    /** How far it reaches ahead of its middle and behind (its trailer left out), and half its width. */
    size: current.size,
    trailer: null,
    /** Where the current vehicle's bed carries its load (see createLoadSpot), if it has one. */
    load: current.load,
    /**
     * The fire engine's water monitor, { yaw, pitch, nozzle } (see createMonitor), to turn it and
     * aim the water from its nozzle; null on every other vehicle.
     */
    monitor: current.monitor,
    headlight,
    /**
     * `chosen` lists the roof items to show, and `bikes` for the bikes on their rack; they all fit at
     * once. With the tent, the roof ones ride on it.
     */
    customize(color, chosen = [], vehicle = 'offroader') {
      const name = VEHICLE_BUILDERS[vehicle] || modelOf(vehicle) ? vehicle : 'offroader';
      // Whatever it was is whole again by the time it is next chosen.
      car.setFar(false);
      current = vehicles[name] ?? build(name);
      car.wheels = current.wheels;
      car.spec = current.spec;
      car.mounts = current.spec.mounts;
      car.size = current.size;
      car.plan = current.plan;
      car.trailer = current.trailer;
      car.load = current.load;
      car.monitor = current.monitor;
      // Only the chosen vehicle is in the scene: hidden ones would still be updated every frame.
      for (const v of Object.values(vehicles)) {
        const attach = (parent, object) => (v === current ? parent.add(object) : parent.remove(object));
        attach(body, v.shell);
        if (v.distant) attach(body, v.distant.root);
        for (const wheel of v.wheels) attach(root, wheel.pivot);
        if (v.trailer) attach(towed, v.trailer.root);
      }
      const { headlamps, mounts } = current.spec;
      // The beam starts between the lamps, or where a model says it does.
      const [beamX, beamY, beamZ] = current.spec.beam ?? [0, headlamps.y + 0.07, headlamps.z + 0.07];
      headlight?.position.set(beamX, beamY, beamZ);
      headlight?.target.position.set(beamX, -1, headlamps.z - 20);
      // A first responder wears its own colours whatever paint is chosen: they are in its corners.
      rainbow = color === 'rainbow' && !current.spec.livery;
      if (current.spec.livery) paint.color.set('#ffffff');
      else if (!rainbow) paint.color.set(CAR_COLORS[color] ?? CAR_COLORS.orange);
      if (current.blue.length) tintFlashers(current.spec.flashers);
      else car.setBlue(false);
      const withTent = chosen.includes('tent');
      for (const v of Object.values(vehicles)) {
        v.tent.root.visible = withTent && v === current;
        if (v.cargo) v.cargo.visible = !withTent;
      }
      tentChosen = withTent;
      bikes.fit(name, current.spec, current.shell, {
        on: chosen.includes('bikes'),
        roof: !withTent,
        skip: [current.tent.root, current.cargo],
      });
      if (current.cargo) current.cargo.visible = !withTent && !bikes.onRoof;
      for (const [name, object] of Object.entries(decorations)) {
        object.visible = chosen.includes(name);
        const onRoof = mounts[name][1] >= current.spec.tent[1] - 0.1;
        if (withTent && onRoof) current.tent.carry(name, object);
        else {
          body.add(object);
          object.position.set(...mounts[name]);
        }
      }
      car.setTent(tentOpen, 0);
      // Pop-up lamps stand as the lamps are straight away, and wink again once parked.
      lifts.fill(lamps >= POP_ON ? 1 : 0);
      flips.fill(0);
      latch = 0;
      parkedFor = 0;
      poseLamps();
    },
    /**
     * Whether something is on the tow ball or the back of the car, or about to be (a trailer, a rope):
     * the bikes leave their carrier for the roof, or step aside, until it is clear again.
     */
    clearBack(busy) {
      bikes.clear(busy);
    },
    /** How far behind its middle the bikes' carrier reaches while it is out, and half its width ({ back, half }); null otherwise. */
    get rack() {
      return bikes.rack;
    },
    /** The bikes (see createBikes), for the tests. */
    bikes,
    /** Opens the roof tent by `amount` (0 folded, 1 open); `night` lights the lantern inside. */
    setTent(amount, night) {
      tentOpen = amount;
      current.tent.open(amount, night);
    },
    /** `night` is how dark it is, `braking` whether the brake lamps are on and `reversing` whether the white ones are. */
    setLights(night, braking, reversing = false) {
      // Lamps flashed on hold pop-up lamps up long enough for them to stand right up.
      if (night >= POP_ON && lamps < POP_ON) latch = LATCH;
      lamps = night;
      headlampMaterial.emissiveIntensity = 0.3 + night * 1.6;
      glow.brake.to = braking ? BRAKE_GLOW : night * 0.35;
      glow.reverse.to = reversing ? REVERSE_GLOW : 0;
      // Before the first frame has been drawn there is no time to ease in.
      if (!glow.eased) fadeLamps(1);
      poseLamps();
    },
    /**
     * Draws a modelled vehicle's body and wheels as its far shape (`far` true) or whole. Far away
     * the two look the same, and the far shape is a tenth of the triangles. Its glass, its lamps
     * and what it carries are drawn either way. A vehicle built in code has no far shape.
     */
    setFar(far) {
      const { distant } = current;
      if (!distant || distant.shape.visible === far) return;
      distant.shape.visible = far;
      for (const part of current.bodywork) part.visible = !far;
      for (const wheel of current.wheels) wheel.pivot.visible = !far;
      if (current.trailer?.far) {
        current.trailer.far.visible = far;
        for (const part of current.trailer.near) part.visible = !far;
      }
    },
    /** Stops the headlamps' beam `reach` metres out, as at a ferry's closed bow just ahead; Infinity for all of it. */
    setLampReach(reach = Infinity) {
      if (headlight) headlight.distance = Math.min(LAMP_REACH, reach);
    },
    /**
     * Swings the tow truck's wheel-lift from folded up (0) down to the ground and out (1): it turns
     * down over the first part of the way and slides out over the rest. `raise` takes it up from
     * the ground (0) to carry a car (1). `further` slides it that many metres further out, for the
     * long nose of a bus or a lorry, turned down and up a little less so its forks still come to
     * the ground and lift the wheels as high. Other vehicles have none.
     */
    setLift(amount, raise = 0, further = 0) {
      if (!current.lift) return;
      const { folded, fork, reach } = current.spec.lift;
      let { down, up } = current.spec.lift;
      if (further > 0) {
        const span = fork[1] + reach;
        down = Math.asin((Math.sin(down) * span) / (span + further));
        up = Math.asin((Math.sin(up) * span) / (span + further));
      }
      const ease = t => (1 - Math.cos(Math.PI * THREE.MathUtils.clamp(t, 0, 1))) / 2;
      current.lift.root.rotation.x = folded + (down - folded) * ease(amount / 0.6) + (up - down) * ease(raise);
      const out = (reach + further) * ease((amount - 0.5) / 0.5);
      current.lift.slide.position.z = out;
      // The inner stage shows once the slide is out further than the arm holds it.
      const { stage } = current.lift;
      stage.visible = out > reach + 0.05;
      stage.position.z = 0.6;
      stage.scale.z = Math.max(0.01, out - 0.5);
    },
    /**
     * Where the middle of a tyre of `radius` sits in the tow truck's wheel-lift as it is drawn, in
     * the world, written into `out`; null for a vehicle without one.
     */
    liftSeat(radius, out) {
      if (!current.lift) return null;
      const [y, z, gap] = current.spec.lift.fork;
      out.set(0, y + Math.sqrt(Math.max(0, radius ** 2 - (gap / 2) ** 2)), z);
      current.lift.slide.updateWorldMatrix(true, false);
      return current.lift.slide.localToWorld(out);
    },
    /** Sets the tow truck's beacons turning (`on`) or stops them. Other vehicles have none. */
    setBeacon(on) {
      beaconOn = on;
    },
    /** Sets a first responder's blue lamps flashing (`on`) or puts them out. Other vehicles have none. */
    setBlue(on) {
      blueOn = on && current.blue.length > 0;
    },
    /** Whether the blue lamps are flashing. */
    get blue() {
      return blueOn;
    },
    /** Flips pop-up lamps the other way for a moment: both for the horn, or one (0 or 1) as a wink. */
    wink(side) {
      for (let i = 0; i < 2; i++) if (side === undefined || side === i) flips[i] = WINK;
    },
    /**
     * Moves what moves by itself: the rainbow paint, the pop-up lamps, the beacons, the flag and the bikes. `motion` is how
     * the car is driving, { speed, yawRate, impact } (see createFlag); left out, the car is standing still.
     */
    animate(time, motion) {
      if (rainbow) paint.color.setHSL((time * 0.08) % 1, 0.55, 0.55);
      const dt = THREE.MathUtils.clamp(time - lastTime, 0, 0.1);
      lastTime = time;
      if (decorations.flag.visible) decorations.flag.userData.wave(dt, time, motion);
      bikes.update(dt, motion);
      // What rides on the roof makes way for the bikes' bars there, as it does for the tent.
      if (current.cargo) current.cargo.visible = !tentChosen && !bikes.onRoof;
      if (current.popups.length) popUp(dt);
      if (current.beacons.length) {
        beaconLight = THREE.MathUtils.clamp(beaconLight + (beaconOn ? dt : -dt) * BEACON_FADE, 0, 1);
        beaconLens.emissiveIntensity = beaconLight * 0.35;
        beaconGlow.emissiveIntensity = beaconLight * 1.8;
        for (const beacon of current.beacons) beacon.spin.rotation.y += dt * BEACON_TURN * beaconLight;
      }
      if (current.blue.length) {
        blueLight = THREE.MathUtils.clamp(blueLight + (blueOn ? dt : -dt) * BLUE_FADE, 0, 1);
        // Each bank flashes for a little under half of its turn, softened at the edges, and its
        // glow with it, brighter the darker it is.
        blueMaterials.forEach((material, bank) => {
          const wave = Math.sin((time * BLUE_RATE + bank / 2) * Math.PI * 2);
          const flash = blueLight * THREE.MathUtils.smoothstep(wave, 0.1, 0.45);
          material.emissiveIntensity = flash * BLUE_GLOW;
          blueHalos[bank].opacity = flash * THREE.MathUtils.lerp(BLUE_HALO_DAY, 1, Math.min(1, lamps));
          blueHalos[bank].visible = blueHalos[bank].opacity > 0.002;
        });
      }
      glow.eased = true;
      fadeLamps(dt / LAMP_FADE);
    },
    /** How dirty the car is, from 0 (clean) to 1. Call it once the car has been moved for the frame. */
    setMud(amount) {
      MUD.amount.value = amount;
      root.updateWorldMatrix(false, false);
      MUD.space.value.copy(root.matrixWorld).invert();
    },
  };
  car.customize('orange');
  return car;
}

/**
 * How far a vehicle's body (`shell`, as built) and wheels reach ahead of its middle and behind it,
 * and half its width: what of it can bump into things. Hidden parts, like the packed tent, don't count.
 */
function sizeOf(shell, spec) {
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  shell.updateMatrixWorld(true);
  shell.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
    box.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
  });
  for (const { x, z, radius, width = 0.4 } of spec.wheels) {
    box.expandByPoint(part.min.set(Math.abs(x) + width / 2, 0, z - radius));
    box.expandByPoint(part.min.set(-Math.abs(x) - width / 2, 0, z + radius));
  }
  return { front: -box.min.z, back: box.max.z, half: Math.max(-box.min.x, box.max.x) };
}

/** A trailer built from its spec, with its own wheels and brake lamps. Its origin is the hitch point. */
function createTrailer(spec, paint, satin, brakeMaterial, reverseMaterial) {
  const root = new THREE.Group();
  root.add(spec.painted.mesh({ material: spec.painted.smooth ? satin : paint }), spec.parts.mesh());
  if (spec.pair) {
    // A model's lamps and wheels are its own, and its far shape casts the shadow of the whole.
    for (const [shape, material] of [
      [spec.lampShape, brakeMaterial],
      [spec.reverseShape, reverseMaterial],
    ])
      root.add(new THREE.Mesh(shape, material));
    const axles = trailerAxles(root, spec, spec.pair);
    root.traverse(part => (part.castShadow = false));
    const near = [...root.children];
    const shadow = new THREE.Mesh(spec.far, shadowOnly);
    shadow.castShadow = true;
    // Far away it is drawn as that shape, as the lorry is (see setFar).
    const far = new THREE.Group();
    for (const { shape, painted } of spec.farParts)
      far.add(new THREE.Mesh(shape, painted ? satin : smoothColorMaterial));
    far.visible = false;
    root.add(shadow, far);
    return { root, axles, spec, near, far };
  }
  const lamps = new PartsBuilder();
  for (const [x, y, z] of spec.lamps) lamps.box(0.3, 0.14, 0.05, '#ffffff', { x, y, z });
  root.add(lamps.mesh({ material: brakeMaterial, castShadow: false }));
  if (spec.reverseLamps) {
    const white = new PartsBuilder();
    for (const [x, y, z] of spec.reverseLamps) white.box(0.2, 0.12, 0.05, '#ffffff', { x, y, z });
    root.add(white.mesh({ material: reverseMaterial, castShadow: false }));
  }
  // Each axle's pair of wheels turns as one.
  const { radius, width, hub } = spec.wheel;
  const pair = new PartsBuilder();
  for (const side of [-1, 1]) {
    const x = (side * spec.track) / 2;
    pair.add(new THREE.CylinderGeometry(radius, radius, width, 12), RUBBER, { x, rz: Math.PI / 2 });
    pair.add(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width + 0.02, 10), hub, { x, rz: Math.PI / 2 });
  }
  return { root, axles: trailerAxles(root, spec, pair), spec };
}

/** The axles of a trailer built from `spec`, each turning the `pair` of wheels it has. */
function trailerAxles(root, spec, pair) {
  return spec.axles.map(z => {
    const pivot = new THREE.Group();
    const spin = pair.mesh();
    pivot.add(spin);
    pivot.position.set(0, spec.rest, z);
    root.add(pivot);
    return { pivot, spin, z };
  });
}

const TENT_WIDTH = 1.5;
const TENT_SHELL = '#3f4541';
const CANVAS = '#d9893b';

/** A triangular prism, `width` across and one metre tall, running `length` along Z, with its ends open. */
function ridgeGeometry(width, length) {
  const w = width / 2;
  const d = length / 2;
  return prism([
    [-w, 0, d],
    [0, 1, -d],
    [-w, 0, -d],
    [-w, 0, d],
    [0, 1, d],
    [0, 1, -d],
    [w, 0, d],
    [w, 0, -d],
    [0, 1, -d],
    [w, 0, d],
    [0, 1, -d],
    [0, 1, d],
  ]);
}

/**
 * A roof tent: a low box on the roof that opens into a little ridge tent. The lid
 * flips right over to lie flat beside it as an awning, two poles slide down to hold
 * it up, the canvas rises and a ladder slides down on the other side, hooked onto
 * the base on brackets so it hangs `ladderOut` metres from the middle, clear of the
 * vehicle. There is room at the front for the teddy. The origin is the middle of the
 * base, which sits `roof` metres above the ground.
 */
function createRoofTent(length, roof, ladderOut) {
  const half = length / 2;
  const w = TENT_WIDTH / 2;
  const porch = 0.45;
  const tentLength = length - porch;
  const middle = porch / 2; // the tent's centre, behind the porch
  const root = new THREE.Group();
  root.add(
    new PartsBuilder()
      .box(TENT_WIDTH, 0.2, length, TENT_SHELL, { y: 0.1 })
      .box(TENT_WIDTH + 0.02, 0.04, length + 0.02, '#c9c3b0', { y: 0.2 })
      .mesh(),
  );

  // The lid turns about its right-hand edge. Its pale lining faces up once it is open.
  const lid = new THREE.Group();
  lid.position.set(w, 0.22, middle);
  root.add(lid);
  lid.add(
    new PartsBuilder()
      .box(TENT_WIDTH, 0.2, tentLength, TENT_SHELL, { x: -w, y: 0.1 })
      .box(TENT_WIDTH - 0.1, 0.012, tentLength - 0.1, '#d8d2c0', { x: -w, y: -0.004 })
      .mesh(),
  );

  // Poles under the open lid's outer corners, down to the ground, and a canvas flap along its edge.
  const valance = new PartsBuilder()
    .box(0.03, 1, tentLength - 0.04, CANVAS, { x: 3 * w - 0.02, y: -0.5, z: middle })
    .mesh();
  valance.position.y = 0.02;
  root.add(valance);
  const poleParts = new PartsBuilder();
  for (const end of [-1, 1]) {
    poleParts.box(0.06, 1, 0.06, '#b8beb7', { x: 3 * w - 0.08, y: -0.5, z: middle + end * (tentLength / 2 - 0.1) });
  }
  const poles = poleParts.mesh({ receiveShadow: false });
  poles.position.y = 0.02;
  root.add(poles);

  // The canvas, with a doorway at the back that is lit from inside after dark.
  const tent = new THREE.Group();
  tent.position.set(0, 0.22, middle);
  root.add(tent);
  const canvas = new THREE.Mesh(
    ridgeGeometry(TENT_WIDTH - 0.04, tentLength),
    flatMaterial(CANVAS, { side: THREE.DoubleSide }),
  );
  canvas.castShadow = true;
  const ends = new PartsBuilder();
  for (const end of [-1, 1]) {
    ends.add(
      prism([
        [-w + 0.02, 0, 0],
        [w - 0.02, 0, 0],
        [0, 1, 0],
      ]),
      '#c97a33',
      { z: (end * tentLength) / 2 },
    );
  }
  const glow = new THREE.MeshLambertMaterial({ color: '#4b3b2c', emissive: '#ffbf5e', emissiveIntensity: 0 });
  const doorway = new THREE.Mesh(
    prism([
      [-0.3, 0, 0],
      [0.3, 0, 0],
      [0, 0.78, 0],
    ]),
    glow,
  );
  doorway.position.z = tentLength / 2 + 0.01;
  tent.add(
    canvas,
    ends.mesh({ material: flatMaterial('#ffffff', { vertexColors: true, side: THREE.DoubleSide }) }),
    doorway,
  );
  tent.add(new PartsBuilder().box(0.06, 0.06, tentLength + 0.1, '#6b5a45', { y: 1 }).mesh({ castShadow: false })); // ridge pole

  // A ladder at the side, leaning out a little, down to the ground.
  const ladderParts = new PartsBuilder();
  for (const z of [-0.22, 0.22]) ladderParts.box(0.05, 1, 0.05, '#b8beb7', { y: -0.5, z });
  for (let k = 1; k <= 5; k++) ladderParts.box(0.04, 0.035, 0.44, '#b8beb7', { y: -k / 6 });
  const ladder = ladderParts.mesh({ receiveShadow: false });
  ladder.position.set(-ladderOut, 0.18, middle);
  ladder.rotation.z = -0.2;
  root.add(ladder);
  const reach = (roof + 0.18) / Math.cos(0.2);
  // The brackets it hangs from, out from the edge of the base.
  const bracketParts = new PartsBuilder();
  for (const z of [-0.22, 0.22]) {
    bracketParts.box(ladderOut - w + 0.04, 0.05, 0.05, '#b8beb7', { x: -(w + ladderOut) / 2, y: 0.17, z: middle + z });
  }
  const brackets = bracketParts.mesh({ receiveShadow: false });
  root.add(brackets);

  const spots = {
    flag: { parent: root, at: [-w - 0.05, 0.05, half - 0.12] },
    teddy: { parent: root, at: [-0.3, 0.22, -half + 0.24] },
  };

  return {
    root,
    carry(name, object) {
      const spot = spots[name];
      spot.parent.add(object);
      object.position.set(...spot.at);
    },
    open(amount, night) {
      // The lid flips over first, then the tent rises, then the poles and the ladder slide out.
      const swing = Math.min(1, amount / 0.5);
      const rise = Math.min(1, Math.max(0, (amount - 0.3) / 0.5));
      const slide = Math.max(0, (amount - 0.65) / 0.35);
      lid.rotation.z = -((1 - Math.cos(swing * Math.PI)) / 2) * Math.PI;
      tent.visible = rise > 0;
      tent.scale.y = Math.max(0.001, rise * 1.05);
      glow.emissiveIntensity = night * rise * 1.5;
      ladder.visible = brackets.visible = poles.visible = valance.visible = slide > 0;
      ladder.scale.y = Math.max(0.001, slide * reach);
      poles.scale.y = Math.max(0.001, slide * (roof + 0.02));
      valance.scale.y = Math.max(0.001, slide * 0.24);
    },
  };
}

/**
 * The roof tent rolled up and strapped on a rack, for an open car with no roof to put it up on,
 * so it stays packed. The origin is the middle of the rack's rails, `length` long.
 */
function createPackedTent(length) {
  const half = length / 2;
  const parts = new PartsBuilder();
  for (const x of [-0.42, 0.42]) {
    parts.box(0.03, 0.03, length, CHROME, { x });
    for (const z of [-half + 0.04, half - 0.04]) parts.box(0.03, 0.07, 0.03, CHROME, { x, y: -0.035, z });
  }
  for (const z of [-half + 0.06, 0, half - 0.06]) parts.box(0.84, 0.025, 0.025, CHROME, { z });
  parts.add(new THREE.CylinderGeometry(0.13, 0.13, 0.92, 10), CANVAS, { y: 0.145, rz: Math.PI / 2 });
  for (const x of [-0.26, 0.26]) {
    parts.add(new THREE.CylinderGeometry(0.142, 0.142, 0.05, 10), TENT_SHELL, { x, y: 0.145, rz: Math.PI / 2 });
  }
  const root = new THREE.Group();
  root.add(parts.mesh());
  const spots = { flag: [0.42, 0.015, half - 0.03], teddy: [-0.2, 0.27, 0] };
  return {
    root,
    carry(name, object) {
      root.add(object);
      object.position.set(...spots[name]);
    },
    open() {},
  };
}

/** How many strips the pennant is cut into, so a wave can travel along it. */
const PENNANT_STRIPS = 6;
const PENNANT_LENGTH = 0.8;
const PENNANT_HEIGHT = 0.5;

/**
 * A pennant on a pole. The group's origin is the foot of the pole. `userData.wave(dt, time, motion)`
 * moves it as cloth in the wind the driving makes: `motion` is { speed, yawRate, impact }, the
 * speed along the car (negative backing), the turn in radians a second (positive to the left) and
 * how hard the car has just landed or bumped. It hangs nearly limp standing still, streams out
 * behind going forwards and ripples faster with speed, swings out to the outside of a bend and
 * flies forwards when reversing. The pole leans back with speed and whips a little as the car
 * speeds up, brakes, turns or bumps. Everything is damped, and does not depend on the frame rate.
 */
function createFlag() {
  const flag = new THREE.Group();
  // The pole stands in a tilting group, so it leans from its foot.
  const lean = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), flatMaterial(METAL));
  pole.position.y = 0.75;
  // The pennant is a strip of triangles, its length along +Z (back), narrowing to a point.
  const strips = PENNANT_STRIPS;
  const slice = i => {
    const along = i / strips;
    const half = (PENNANT_HEIGHT * (1 - along)) / 2;
    return { along, top: PENNANT_HEIGHT / 2 + half, bottom: PENNANT_HEIGHT / 2 - half };
  };
  const shape = new THREE.BufferGeometry();
  const corners = new Float32Array((strips * 2 - 1) * 9);
  shape.setAttribute('position', new THREE.BufferAttribute(corners, 3));
  const pennant = new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ color: '#e5bb56', side: THREE.DoubleSide }));
  // It is redrawn every frame, so its bounds are never the ones it started with.
  pennant.frustumCulled = false;
  // The cloth turns about the top of the pole to lie along the wind.
  const cloth = new THREE.Group();
  cloth.position.y = 1;
  cloth.add(pennant);
  lean.add(pole, cloth);
  flag.add(lean);
  flag.userData.pennant = pennant;

  const state = {
    wind: 0,
    // The way the air goes past the car, as a vector across (+X) and back (+Z), eased.
    airX: 0,
    airZ: 0.1,
    phase: 0,
    sway: 0,
    // The pole's lean back and out to the right, as springs: angle and how fast it is going.
    back: 0,
    backSpeed: 0,
    side: 0,
    sideSpeed: 0,
    speed: 0,
    accel: 0,
    impact: 0,
    ready: false,
  };
  const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

  flag.userData.wave = (dt, time, { speed = 0, yawRate = 0, impact = 0 } = {}) => {
    if (dt <= 0) return;
    // Acceleration along the car from how the speed changes, smoothed so a stepped physics doesn't jitter it.
    const pushed = state.ready ? (speed - state.speed) / dt : 0;
    state.ready = true;
    state.speed = speed;
    const struck = state.impact;
    state.impact = impact;
    state.accel = damp(state.accel, THREE.MathUtils.clamp(pushed, -9, 9), 6, dt);
    const turn = THREE.MathUtils.clamp(yawRate, -1.2, 1.2) * speed;

    state.wind = damp(state.wind, 1 - Math.exp(-Math.abs(speed) / 4.5), 5, dt);
    state.airX = damp(state.airX, turn * 1.2, 3.5, dt);
    state.airZ = damp(state.airZ, speed, 3.5, dt);
    // Barely moving, it keeps the way it was pointing.
    if (Math.hypot(state.airX, state.airZ) > 0.25) {
      const turnBy = Math.atan2(state.airX, state.airZ) - cloth.rotation.y;
      cloth.rotation.y += Math.atan2(Math.sin(turnBy), Math.cos(turnBy)) * (1 - Math.exp(-7 * dt));
    }

    // The pole: leaning back with speed, pushed back as the car speeds up, forward as it brakes, out in a bend.
    const wind = state.wind;
    const targetBack = THREE.MathUtils.clamp(0.1 * wind * Math.sign(speed || 1) + 0.014 * state.accel, -0.2, 0.2);
    const targetSide = THREE.MathUtils.clamp(-0.009 * turn, -0.14, 0.14);
    // A bump kicks the pole back and over a little.
    if (impact > 0.6 && impact > struck) {
      state.backSpeed += Math.min(impact, 5) * 0.14;
      state.sideSpeed += Math.min(impact, 5) * 0.05 * Math.sin(time * 37);
    }
    // A spring with a little less damping than critical, in small steps so it stays steady.
    const steps = Math.ceil(dt / 0.01);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      state.backSpeed += (-110 * (state.back - targetBack) - 9 * state.backSpeed) * h;
      state.back += state.backSpeed * h;
      state.sideSpeed += (-110 * (state.side - targetSide) - 9 * state.sideSpeed) * h;
      state.side += state.sideSpeed * h;
    }
    lean.rotation.x = state.back;
    lean.rotation.z = state.side;

    // The cloth: a wave runs down it from the pole, faster and bigger with the wind, and it hangs down when there is none.
    state.phase += dt * (1.1 + 9.5 * wind);
    const slow = (time * 0.7) % (Math.PI * 2);
    state.sway = Math.sin(slow);
    const amplitude = 0.03 + 0.17 * wind;
    const droop = 0.5 * (1 - wind) ** 1.4;
    const out = [];
    for (let i = 0; i <= strips; i++) {
      const { along: s, top, bottom } = slice(i);
      const wave = amplitude * s ** 1.4;
      const sideways = edge => wave * Math.sin(state.phase - 3.4 * s + edge * 0.8) + 0.04 * (1 - wind) * s * state.sway;
      const down = -droop * s * s + 0.05 * wind * s * Math.sin(state.phase * 0.8 - 2.6 * s);
      const z = PENNANT_LENGTH * s * (1 - 0.35 * droop * s);
      out.push({ z, top: [sideways(0), top + down, z], bottom: [sideways(1), bottom + down, z] });
    }
    let n = 0;
    const put = (...points) => points.forEach(p => corners.set(p, 3 * n++));
    for (let i = 0; i < strips - 1; i++) {
      const [a, b] = [out[i], out[i + 1]];
      put(a.top, a.bottom, b.bottom, a.top, b.bottom, b.top);
    }
    const [last, tip] = [out[strips - 1], out[strips]];
    put(last.top, last.bottom, tip.top);
    shape.attributes.position.needsUpdate = true;
    shape.computeVertexNormals();
  };
  flag.userData.wave(0.016, 0);
  return flag;
}

/** A teddy bear sitting with its feet on the roof. */
function createTeddy() {
  const parts = new PartsBuilder();
  const fur = '#bd9368';
  const bead = '#343c32';
  const ball = (r, x, y, z, color = fur) => parts.add(new THREE.IcosahedronGeometry(r, 1), color, { x, y, z });
  ball(0.33, 0, 0.28, 0);
  ball(0.28, 0, 0.76, 0);
  for (const side of [-1, 1]) {
    ball(0.12, side * 0.23, 0.98, 0);
    ball(0.14, side * 0.32, 0.4, 0);
    ball(0.16, side * 0.19, 0.06, -0.19);
    ball(0.035, side * 0.1, 0.8, -0.25, bead);
  }
  ball(0.07, 0, 0.7, -0.28, bead);
  const teddy = parts.mesh({ castShadow: false });
  teddy.scale.setScalar(0.85);
  return teddy;
}
