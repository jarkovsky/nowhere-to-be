// Haymaking on the meadow behind the goat farm. Rows of cut hay lie across the field. A tractor
// with a round baler drives them one after another, taking each up as it goes and stopping now and
// then to open its back and let a bale roll out. A second tractor with a spike on its front loader
// fetches the bales one at a time and sets them on a flat lorry parked at the edge of the field.
// When the lorry has a load it drives round to the yard and the bales are put on a stack by the
// barn, and it comes back for more. When the last of the hay is stacked everything stands, and once
// nobody is looking the rows are cut again and the stack taken away. The machines stop when the car
// comes near; the bales are solid, round and big enough to go round, and the field can be driven over.
import * as THREE from 'three';
import { angleDelta, clamp, smoothstep } from '../../core/math.js';
import { createCourse, moveAlong, ride, turnWheel, wheelOf } from '../../core/standing.js';
import { createSteering } from '../../core/steering.js';
import { waysTo } from '../../core/ways.js';
import { tractorAtWork } from '../../vehicles/car.js';
import { fileOf, satinMaterial } from '../../vehicles/modelled.js';
import { HAYMAKING } from '../layout.js';
import { drivingHeight, terrainHeight } from '../terrain.js';
import { PartsBuilder, flatMaterial } from '../build.js';
import { drawModel, meshesOf } from './onemodel.js';
import { workMachine } from './workmodels.js';
import { axlesOf } from './workvehicles.js';

const RUBBER = '#2c302e';
const DARK = '#3a3f3a';
const STEEL = '#6b706b';
const GLASS = '#4f6f73';
const HAY = '#d6bc5c';
const HAY_ENDS = '#c4a84c';

const { farm, local: toWorld, rows, spacing, x0, z0, z1, park, stack } = HAYMAKING;
/**
 * A machine's heading in the farm's frame, where it faces (-sin, -cos) of it as in the world, is
 * this much less than in the world. The loader picks up and sets down facing the farm's +x.
 */
const TURNED = farm.rotation;
const EAST = -Math.PI / 2;
/** A bale's yaw if its axis lies along the farm's x (across the rows) or its z. */
const ACROSS = farm.rotation + Math.PI / 2;
const ALONG = farm.rotation;

const LENGTH = z1 - z0;
const HEADLAND = 6;
/** The order the baler takes the rows in: every other one, so that it has room to turn round, and those by the lorry first. */
const ORDER = [4, 2, 0, 3, 1];
/** How tight the baler turns between the rows, and the loader anywhere. */
const BALER_BEND = 6;
const LOADER_BEND = 5.5;
/** How each of them moves off, drives and stops (see moveAlong). */
const BALER = { cruise: 2, pull: 0.8, brake: 1 };
const LOADER = { cruise: 3, pull: 1.2, brake: 1.4 };
const LORRY = { cruise: 3.5, pull: 0.7, brake: 0.9 };
/** For the car they brake harder. */
const braking = (limits, held) => (held ? { ...limits, brake: 2.2 } : limits);
/** The loader goes backwards no faster than this, and as slowly over the last metres to a bale or to the lorry. */
const CAREFUL = 1.5;
/** How far before a bale or the lorry it is lined up, and how far it backs off from the lorry once it has set a bale down. */
const LINED_UP = 5;
const OFF = 2.2;
/** Where else it can go by where it can't go straight there, as metres [to the lorry's side, along the rows] from where it stands. */
const ROUND = [8, 14, 20].flatMap(ahead => [-12, -8, -4, 4, 8, 12].map(aside => [ahead, aside]));
/** How much room the loader's way keeps from the baler, and from bales and the lorry. */
const WIDE = 5.6;
const NARROW = 0.35;
/** Seconds the baler stands to let a bale out. */
const EJECT = 3.5;
/** Where along a row the baler lets a bale out. */
const DROPS = [10, 21];
/** The bale: its radius and how long it is, and how far ahead of the loader's middle its middle is on the spike. */
const BALE = { radius: 0.85, length: 1.2 };
const REACH = 4.1;
/** How far behind the tractor's middle a bale lies inside the baler, and where it comes to rest, and the pickup is. */
const INSIDE = 5.5;
const OUTSIDE = 8;
const PICKUP = 4;
/** How far the middle of a bale on the spike is ahead of the hinge of the frame that holds it. */
const HELD = 0.75;
/** How far the loader's arms turn: down to a bale on the ground, up to carry one, and to set one on the lorry's bed or on the bales already there. */
const LIFT = { down: -0.24, carry: 0.35, bed: 0.5, top: 0.95 };
/** How far behind a tractor's middle its back axle is, and the pin that a baler hangs on, and how far behind that the baler's axle is. */
const REAR = 1.3;
const HITCH = 2.3;
const TRAIL = 3.12;
/** The tractors stand this far above their own origin, and what they pull with them. */
const LIFTED = 0.06;
/** The car nearer than this to a machine stops it. */
const NEAR = 3.5;
/** Beyond this many metres from the car nothing is drawn and the work waits. */
const SIGHT = 330;
const OUT_OF_SIGHT = 300;
/** Where on the lorry's bed the five bales it carries go, in its own frame: [x, y, z] of each bale's middle, which faces -Z. */
const SLOTS = [
  [0, 2.42, -0.4],
  [0, 2.42, 1.3],
  [0, 2.42, 3],
  [0, 3.88, 0.45],
  [0, 3.88, 2.15],
];
/** The places on the stack, each a bale lying along the farm's z: [x, height, z]. */
const STACK = [
  [-0.9, 0, -1.25],
  [-0.9, 0, 0],
  [-0.9, 0, 1.25],
  [0.9, 0, -1.25],
  [0.9, 0, 0],
  [0.9, 0, 1.25],
  [-0.9, 1.45, -0.6],
  [-0.9, 1.45, 0.6],
  [0.9, 1.45, -0.6],
  [0.9, 1.45, 0.6],
].map(([x, h, z]) => ({ x: stack.x + x, z: stack.z + z, h }));
const TOTAL = rows * DROPS.length;

// --- Machines. Each faces local -Z. ------------------------------------------------------------

/** Wheels on one axle that turn together, one at each `x` of `sides`: the `shapes` of a model's, or discs. */
function axle(radius, width, sides, hub, shapes = null) {
  const parts = new PartsBuilder();
  sides.forEach((x, i) => {
    if (shapes) {
      parts.add(shapes[i], null, { x });
      return;
    }
    parts.add(new THREE.CylinderGeometry(radius, radius, width, 12), RUBBER, { x, rz: Math.PI / 2 });
    parts.add(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.02, 10), hub, {
      x,
      rz: Math.PI / 2,
    });
  });
  const mesh = parts.mesh();
  const pivot = new THREE.Group();
  pivot.add(mesh);
  return { pivot, mesh, radius };
}

/** A copy of the garage's tractor in a colour of its own: its back wheels turn together, and its front ones steer. */
function tractor(color) {
  const { root, spec } = tractorAtWork(color);
  const wheels = [...spec.wheels].sort((a, b) => a.z - b.z || a.x - b.x);
  const axles = [...wheels.filter(w => w.z < 0).map(w => [w]), wheels.filter(w => w.z >= 0)].map(group => {
    const [wheel] = group;
    const x = group.length === 1 ? wheel.x : 0;
    const shapes = wheel.shape ? group.map(w => w.shape) : null;
    const sides = group.map(w => w.x - x);
    const turning = axle(wheel.radius, wheel.width ?? 0.4, sides, '#e0c46a', shapes);
    turning.pivot.position.set(x, wheel.radius + LIFTED, wheel.z);
    turning.steers = wheel.z < 0;
    root.add(turning.pivot);
    return turning;
  });
  root.traverse(child => {
    if (child.isMesh) child.castShadow = true;
  });
  return { root, axles };
}

/** The circles round the tractor and the baler behind it, as [right, behind, radius] from the tractor's middle. */
const BALER_HITS = [
  [0, -1.2, 1.2],
  [0, 1.2, 1.2],
  [0, 4.2, 1.3],
  [0, 5.6, 1.3],
];

/**
 * The tractor with a round baler behind: its body, the pickup's `reel` low at its front, the `gate`
 * at its back, hinged along the top, and its own wheels, `towed`, as `axles` has the tractor's.
 */
export function balerRig() {
  const rig = tractor('#3f6f9a');
  // What is behind the pin swings on it as the two go round a bend.
  const trailer = new THREE.Group();
  trailer.name = 'baler';
  trailer.position.z = HITCH;
  const behind = new THREE.Group();
  behind.position.z = -HITCH;
  trailer.add(behind);
  rig.root.add(trailer);
  const found = fileOf('baler');
  if (!found) return { trailer, ...balerInCode(rig, behind) };
  const own = name => {
    const node = found.node(name);
    const mesh = new PartsBuilder().add(node.geometry, null).mesh({ material: satinMaterial });
    mesh.name = name;
    mesh.position.copy(node.modelPosition).y += LIFTED;
    return mesh;
  };
  const [reel, gate] = ['reel', 'gate'].map(own);
  const towed = axlesOf(found, { lift: LIFTED });
  behind.add(
    drawModel(found, {
      at: new THREE.Matrix4().makeTranslation(0, LIFTED, 0),
      without: ['reel', 'gate', 'wheel'],
      also: [reel, gate, ...towed.map(({ pivot }) => pivot)],
      far: 90,
    }),
  );
  return { ...rig, trailer, reel, gate, towed, hits: BALER_HITS };
}

/** The baler in plain boxes, where its model could not be had. */
function balerInCode(rig, behind) {
  const body = new PartsBuilder({ bevel: 0.06 });
  body.beam({ x: 0, y: 0.8, z: 2.4 }, { x: 0, y: 0.9, z: 3.6 }, 0.14, STEEL, 0.14); // the drawbar
  for (const x of [-1.05, 1.05]) body.box(0.1, 1.5, 2.3, '#2f5a80', { x, y: 1.55, z: 4.7 });
  body.add(new THREE.CylinderGeometry(0.95, 0.95, 1.9, 12), '#8a9a6a', { y: 1.6, z: 4.8, rz: Math.PI / 2 });
  body.box(1.9, 0.12, 1.2, '#2f5a80', { y: 2.7, z: 4.3 });
  for (const x of [-1.2, 1.2])
    body.add(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 10), RUBBER, { x, y: 0.55, z: 4.9, rz: Math.PI / 2 });
  behind.add(body.mesh());
  const reel = new THREE.Mesh(
    new PartsBuilder()
      .add(new THREE.CylinderGeometry(0.3, 0.3, 1.8, 8), STEEL, { rz: Math.PI / 2 })
      .box(1.8, 0.05, 0.12, DARK, { y: 0.4 })
      .box(1.8, 0.05, 0.12, DARK, { y: -0.4 })
      .geometry(),
    flatMaterial('#ffffff', { vertexColors: true, name: 'baler reel' }),
  );
  reel.position.set(0, 0.45, 3.2);
  behind.add(reel);
  // The back, hinged along its top edge.
  const gate = new THREE.Group();
  gate.position.set(0, 2.4, 6.0);
  gate.add(new PartsBuilder({ bevel: 0.05 }).box(1.9, 1.7, 0.1, '#2f5a80', { y: -0.85 }).mesh());
  behind.add(gate);
  return {
    ...rig,
    reel,
    gate,
    towed: [],
    hits: BALER_HITS,
  };
}

/**
 * The tractor with a loader on the front: the `arm` that lifts, and at its end the `held` frame
 * with a long spike, which is kept level however high the arm is.
 */
export function loaderRig() {
  const rig = tractor('#b5402f');
  const hits = [
    [0, -1.2, 1.2],
    [0, 1.2, 1.2],
    [0, -3.2, 0.8],
  ];
  const made = workMachine('baleloader', {});
  if (made) {
    made.root.position.y = LIFTED;
    rig.root.add(made.root);
    return { ...rig, arm: made.nodes.arms, held: made.nodes.bucket, hits, made };
  }
  const arm = new THREE.Group();
  arm.position.set(0, 1.5, -0.6);
  const frame = new PartsBuilder({ bevel: 0.05 });
  for (const x of [-0.6, 0.6]) frame.box(0.14, 0.18, 2.75, '#8e3a2a', { x, z: -1.375 });
  arm.add(frame.mesh());
  rig.root.add(arm);
  const held = new THREE.Group();
  held.position.z = -2.75;
  const spike = new PartsBuilder({ bevel: 0.05 }).box(1.4, 0.22, 0.2, '#8e3a2a');
  spike.add(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), STEEL, { z: -0.5, rx: Math.PI / 2 });
  spike.add(new THREE.ConeGeometry(0.05, 0.3, 6), STEEL, { z: -1.15, rx: -Math.PI / 2 });
  held.add(spike.mesh());
  arm.add(held);
  return { ...rig, arm, held, hits };
}

/** The lorry that takes the bales: a long flat bed behind its cab. */
export function lorryRig() {
  const hits = [
    [0, -3.3, 1.3],
    [0, -1.2, 1.3],
    [0, 1, 1.3],
    [0, 3.2, 1.3],
    [0, 4.8, 1.3],
  ];
  const found = fileOf('flatbed');
  if (found) {
    const root = new THREE.Group();
    const axles = axlesOf(found, { steers: true });
    root.add(
      drawModel(found, {
        without: ['wheel'],
        paint: node => (/^(far\.)?painted$/.test(node.name) ? '#d8cfb6' : null),
        also: axles.map(({ pivot }) => pivot),
        far: 90,
      }),
    );
    return { root, axles, radius: axles[0].radius, hits };
  }
  const root = new THREE.Group();
  const parts = new PartsBuilder({ bevel: 0.07 });
  parts.box(1.3, 0.5, 8.4, DARK, { y: 1, z: 2.4 });
  parts.box(2.4, 1.6, 1.9, '#6b8e4e', { y: 2.1, z: -2.6 });
  parts.box(2.3, 0.7, 0.06, GLASS, { y: 2.45, z: -3.57 });
  for (const x of [-1.22, 1.22]) parts.box(0.06, 0.6, 1.1, GLASS, { x, y: 2.45, z: -2.65 });
  parts.box(2.5, 0.3, 0.3, DARK, { y: 0.95, z: -3.6 });
  for (const x of [-0.85, 0.85]) parts.box(0.32, 0.2, 0.06, '#fff3ce', { x, y: 1.45, z: -3.57 });
  // The bed, with a board along each side and a headboard behind the cab.
  parts.box(2.4, 0.2, 6.2, '#a97f4c', { y: 1.55, z: 2.4 });
  for (const x of [-1.15, 1.15]) parts.box(0.08, 0.35, 6.2, '#8d6a3d', { x, y: 1.8, z: 2.4 });
  parts.box(2.4, 1.2, 0.12, '#8d6a3d', { y: 2.2, z: -0.65 });
  root.add(parts.mesh());
  const axles = [-2.6, 3.2, 4.5].map((z, i) => {
    const turning = axle(0.62, 0.46, [-1.05, 1.05], '#e0c46a');
    turning.pivot.position.set(0, 0.62, z);
    turning.steers = i === 0;
    root.add(turning.pivot);
    return turning;
  });
  root.traverse(child => {
    if (child.isMesh) child.castShadow = true;
  });
  return {
    root,
    axles,
    radius: 0.62,
    hits,
  };
}

// --- The field ---------------------------------------------------------------------------------

/** A grid of quads draped on the ground over a rectangle of the field, in `color`. */
function drape(x0f, x1f, z0f, z1f, cell, lift, colors) {
  const positions = [];
  const shades = [];
  const point = (lx, lz) => {
    const p = toWorld(lx, lz);
    return [p.x, terrainHeight(p.x, p.z) + lift, p.z];
  };
  for (let lx = x0f, i = 0; lx < x1f; lx += cell, i++) {
    for (let lz = z0f; lz < z1f; lz += cell) {
      const [a, b, c, d] = [point(lx, lz), point(lx + cell, lz), point(lx + cell, lz + cell), point(lx, lz + cell)];
      for (const corner of [a, b, c, a, c, d]) {
        positions.push(...corner);
        const tone = colors[i % colors.length];
        shades.push(tone.r, tone.g, tone.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    flatMaterial('#ffffff', {
      vertexColors: true,
      name: 'hay field',
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

/** Where something `ahead` metres in front of `at` ({ x, z, heading }) is, and which way it faces. */
const inFront = ({ x, z, heading }, ahead) => ({
  x: x - Math.sin(heading) * ahead,
  z: z - Math.cos(heading) * ahead,
  heading,
});

/**
 * The baler's way, as its back axle takes it in the farm's frame: a `course` along the rows as
 * they are taken, round from the end of each to the next, `total` metres long. `reach(row, t)` is
 * how far along it the tractor's middle is `t` metres into a row.
 */
function balerRoute() {
  const pieces = [];
  const starts = [];
  const long = LENGTH + 2 * HEADLAND;
  let d = 0;
  const add = piece => {
    pieces.push(piece);
    d += piece.ahead ?? Math.abs(piece.turn) * piece.radius;
  };
  const up = i => i % 2 === 0;
  const facing = i => (up(i) ? Math.PI : 0);
  ORDER.forEach((row, i) => {
    starts[row] = d;
    add({ ahead: long });
    if (i === ORDER.length - 1) {
      // Off to the far side of the field when it has done, out of the loader's way.
      add({ turn: angleDelta(facing(i), -EAST), radius: BALER_BEND });
      add({ ahead: 14 });
      return;
    }
    const across = (ORDER[i + 1] - row) * spacing;
    const sideways = across > 0 ? EAST : -EAST;
    add({ turn: angleDelta(facing(i), sideways), radius: BALER_BEND });
    if (Math.abs(across) > 2 * BALER_BEND + 0.01) add({ ahead: Math.abs(across) - 2 * BALER_BEND });
    add({ turn: angleDelta(sideways, facing(i + 1)), radius: BALER_BEND });
  });
  const start = { x: x0 + ORDER[0] * spacing, z: z0 - HEADLAND, heading: facing(0) };
  return {
    course: createCourse(start, pieces),
    total: d,
    reach: (row, t) => starts[row] + HEADLAND + t - REAR,
    /** How far into a row, from its lower end, the baler is `t` metres into it. */
    from: (row, t) => (up(ORDER.indexOf(row)) ? t : LENGTH - t),
  };
}

/** The point `d` metres along a closed list of points `total` metres round that carry their own distance `d`. */
function pointAlong(points, total, d) {
  const within = ((d % total) + total) % total;
  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid].d <= within) lo = mid;
    else hi = mid;
  }
  const [a, b] = [points[lo], points[hi]];
  const k = b.d > a.d ? clamp((within - a.d) / (b.d - a.d), 0, 1) : 0;
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}

/** Where something is `d` metres along such a list, and its heading, which turns smoothly from one point to the next. */
function along({ points, total }, d) {
  const [a, b] = [pointAlong(points, total, d - 1), pointAlong(points, total, d + 1)];
  return { ...pointAlong(points, total, d), heading: Math.atan2(a.x - b.x, a.z - b.z) };
}

/** The lorry's way round, closed: [x, z] in the farm's frame through the stops at its two ends. */
function lorryRoute() {
  const through = [
    [park.x, park.z - 8],
    [park.x, park.z + 1.9],
    [park.x, park.z + 18],
    [park.x - 6, park.z + 28],
    [x0 + 12, z1 + 19],
    [x0 - 18, z1 + 19],
    [70, 30],
    [50, 18],
    [32, 8],
    [stack.x + 6.6, stack.z - 1.9],
    [stack.x + 6.6, stack.z - 14],
    [stack.x + 12, -34],
    [60, -34],
    [96, -36],
    [122, -39],
    [park.x + 4, -32],
    [park.x + 2, -16],
  ];
  const curve = new THREE.CatmullRomCurve3(
    through.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
  );
  const count = Math.ceil(curve.getLength() / 0.5);
  const points = curve.getSpacedPoints(count).map((p, i) => ({ x: p.x, z: p.z, d: 0, i }));
  let d = 0;
  points.forEach((p, i) => {
    if (i) d += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
    p.d = d;
  });
  const nearest = ([x, z]) =>
    points.reduce((best, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(best.x - x, best.z - z) ? p : best)).d;
  return { points, total: d, loading: nearest(through[1]), unloading: nearest(through[9]) };
}

function baleMesh(capacity) {
  const parts = new PartsBuilder();
  // Its shoulders are pressed round by the baler.
  const [r, half, soft] = [BALE.radius, BALE.length / 2, 0.07];
  const outline = [
    [0, -half],
    [r - soft, -half],
    [r, soft - half],
    [r, half - soft],
    [r - soft, half],
    [0, half],
  ].map(([out, y]) => new THREE.Vector2(out, y));
  parts.add(new THREE.LatheGeometry(outline, 20), (x, y) => (Math.abs(y) > half - 0.02 ? HAY_ENDS : HAY));
  const mesh = new THREE.InstancedMesh(
    parts.geometry(),
    flatMaterial('#ffffff', { vertexColors: true, name: 'hay bales' }),
    capacity,
  );
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export function buildHaymaking(scene) {
  const field = drape(x0 - 4, x0 + (rows - 1) * spacing + 4, z0 - 2, z1 + 2, 4, 0.05, [
    new THREE.Color('#c7b46a'),
    new THREE.Color('#bda95f'),
  ]);
  const rowsAt = Array.from({ length: rows }, (_, r) => x0 + r * spacing);
  const route = balerRoute();
  const circuit = lorryRoute();

  // The rows of hay: low ridges in pieces two metres long, in the order the baler comes to them, last first, so that what is left is the start of the list.
  const pieces = [];
  for (let r = 0; r < rows; r++) {
    for (let t = 0; t < LENGTH; t += 2) {
      const at = z0 + route.from(r, t);
      pieces.push({ x: rowsAt[r], from: at, to: z0 + route.from(r, t + 2), d: route.reach(r, t) });
    }
  }
  pieces.sort((a, b) => b.d - a.d);
  const swath = (() => {
    const positions = [];
    const shades = [];
    const top = new THREE.Color('#cdb560');
    const side = new THREE.Color('#a99645');
    const corner = (lx, lz, lift, color) => {
      const p = toWorld(lx, lz);
      positions.push(p.x, terrainHeight(p.x, p.z) + 0.05 + lift, p.z);
      shades.push(color.r, color.g, color.b);
    };
    for (const { x, from, to } of pieces) {
      for (const [a, b, tone] of [
        [-0.6, 0, side],
        [0, 0.6, side],
      ]) {
        const [la, lb] = [a === 0 ? 0.26 : 0.02, b === 0 ? 0.26 : 0.02];
        for (const [lx, lz, lift] of [
          [x + a, from, la],
          [x + b, from, lb],
          [x + b, to, lb],
          [x + a, from, la],
          [x + b, to, lb],
          [x + a, to, la],
        ])
          corner(lx, lz, lift, lift > 0.1 ? top : tone);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      flatMaterial('#ffffff', { vertexColors: true, side: THREE.DoubleSide, name: 'cut hay' }),
    );
    mesh.receiveShadow = true;
    return { mesh, geometry, perPiece: 12 };
  })();

  const baler = balerRig();
  const loader = loaderRig();
  const lorry = lorryRig();
  const bales = baleMesh(TOTAL);
  scene.add(field, swath.mesh, baler.root, loader.root, lorry.root, bales);
  const things = [field, swath.mesh, baler.root, loader.root, lorry.root, bales];
  const centre = toWorld(x0 + ((rows - 1) * spacing) / 2, (z0 + z1) / 2);
  const yard = toWorld(stack.x, stack.z);

  // Where the bales are to be let out along the baler's way.
  const drops = [];
  for (let r = 0; r < rows; r++) {
    for (const t of DROPS) drops.push({ d: route.reach(r, t), row: r });
  }
  drops.sort((a, b) => a.d - b.d);

  /** How far behind its middle each machine's axle is that never slides sideways, and what core/standing.js needs to stand it. */
  const standing = (rig, pivot) => {
    const zs = rig.axles.map(({ pivot: { position } }) => position.z);
    return {
      root: rig.root,
      pivot,
      layout: { track: 1.9, front: Math.min(...zs), rear: Math.max(...zs) },
      wheels: rig.axles.map(({ pivot: node, radius, steers }) => wheelOf(node, radius, steers)),
    };
  };
  const back = lorry.axles.filter(({ steers }) => !steers).map(({ pivot: { position } }) => position.z);
  const stood = {
    baler: standing(baler, REAR),
    loader: standing(loader, REAR),
    lorry: standing(lorry, back.reduce((sum, z) => sum + z, 0) / back.length),
  };

  // The brackets of its arms leave the loader's front wheels less room to turn than the other tractor's have.
  stood.loader.steering = createSteering(2 * REAR, 0.3);

  /** What each of them is doing: how far along its way it has come (`s`) and how fast it goes, and where that way starts from. */
  const driver = { s: 0, speed: 0, wait: 0, drops: 0, gate: 0, done: false, held: false, yaw: 0 };
  const HOME = { x: park.x - 5 - REAR, z: park.z - 15, heading: EAST };
  const fetcher = {
    at: HOME,
    s: 0,
    speed: 0,
    legs: [],
    mode: 'idle',
    t: 0,
    look: 0,
    lift: LIFT.down,
    held: false,
    target: null,
  };
  const hauler = {
    from: circuit.loading,
    s: 0,
    speed: 0,
    mode: 'loading',
    loaded: [],
    held: false,
    unloading: 0,
    t: 0,
  };
  /** Every bale there is so far: { mode, x, y, z (the world), fx, fz (the farm's frame), yaw, roll, age, slot }. */
  const state = [];
  const colliders = [];
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();
  const spot = new THREE.Vector3();
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const rolling = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let phase = 'work';

  /** Where the back axle of each is now, in the farm's frame. */
  const spots = {
    baler: () => route.course.at(driver.s),
    loader: () => fetcher.at,
    lorry: () => along(circuit, hauler.from + hauler.s - stood.lorry.pivot),
  };
  /** Stands each of them there. */
  function placeAll(dt = 0) {
    for (const [name, machine] of Object.entries(stood)) {
      const at = spots[name]();
      const p = toWorld(at.x, at.z);
      ride(machine, { x: p.x, z: p.z, heading: at.heading + TURNED }, drivingHeight, dt);
    }
    // The baler follows its pin, and its wheels the ground.
    const pin = inFront(spots.baler(), REAR - HITCH);
    const own = { x: pin.x + Math.sin(driver.yaw) * TRAIL, z: pin.z + Math.cos(driver.yaw) * TRAIL };
    const { trailer } = baler;
    trailer.rotation.set(0, driver.yaw - pin.heading, 0);
    trailer.updateWorldMatrix(true, false);
    const p = toWorld(own.x, own.z);
    const up = spot.set(0, 0, TRAIL).applyMatrix4(trailer.matrixWorld).y;
    trailer.rotation.x = Math.atan((up - drivingHeight(p.x, p.z)) / TRAIL);
  }

  function resetAll() {
    Object.assign(driver, { s: 0, speed: 0, wait: 0, drops: 0, gate: 0, done: false, yaw: route.course.at(0).heading });
    Object.assign(fetcher, { at: HOME, s: 0, speed: 0, legs: [], mode: 'idle', t: 0, look: 0, target: null });
    Object.assign(hauler, { from: circuit.loading, s: 0, speed: 0, mode: 'loading', loaded: [], unloading: 0, t: 0 });
    state.length = 0;
    phase = 'work';
    swath.geometry.setDrawRange(0, pieces.length * swath.perPiece);
    for (const machine of Object.values(stood)) machine.last = null;
  }
  resetAll();
  placeAll();

  const circles = ({ hits, root, trailer }) => {
    root.updateMatrixWorld();
    return hits.map(([right, z, radius]) => {
      // What is behind the pin goes with the baler.
      if (trailer && z > HITCH) spot.set(right, 0, z - HITCH).applyMatrix4(trailer.matrixWorld);
      else spot.set(right, 0, z).applyMatrix4(root.matrixWorld);
      return { x: spot.x, z: spot.z, radius };
    });
  };
  const near = (player, list) =>
    Boolean(player) && list.some(c => Math.hypot(player.x - c.x, player.z - c.z) < c.radius + NEAR);

  // --- The loader's ways ---

  /** One stretch of a way, driven forwards or in reverse, from `from`: `at(s)` is where it has the loader. */
  function leg(from, parts, reverse = false) {
    const course = createCourse({ ...from, heading: from.heading + (reverse ? Math.PI : 0) }, parts);
    return {
      length: course.length,
      reverse,
      at(s) {
        const { x, z, heading } = course.at(s);
        return { x, z, heading: heading - (reverse ? Math.PI : 0) };
      },
    };
  }

  /** The circles the loader takes up where its back axle is at `at`, with a bale in front of it or without. */
  const takenUp = (at, laden) => {
    const list = loader.hits.map(([, z, radius]) => ({ ...inFront(at, REAR - z), radius }));
    if (laden) list.push({ ...inFront(at, REAR + REACH), radius: BALE.radius });
    return list;
  };

  /** Whether the loader can go this way: clear of the bales on the ground, of the lorry, and of the baler wherever it may have got to by then. */
  function isClear(legs, laden, loading) {
    const fixed = [];
    for (const bale of state) {
      if (bale !== fetcher.target && (bale.mode === 'ground' || bale.mode === 'rolling'))
        fixed.push({ x: bale.fx, z: bale.fz, radius: BALE.radius + NARROW });
    }
    const parked = spots.lorry();
    for (const [, z, radius] of lorry.hits)
      fixed.push({ ...inFront(parked, stood.lorry.pivot - z), radius: radius + NARROW });
    let time = 0;
    for (const [i, stretch] of legs.entries()) {
      for (let s = 0; s <= stretch.length; s += 1) {
        const at = stretch.at(s);
        if (at.x < x0 - 16 || at.z < z0 - 14 || at.z > z1 + 14) return false;
        // Close up to the lorry is where it is going, or where it comes from.
        const docking = loading && i === legs.length - 1 && s > stretch.length - LINED_UP;
        const hits = takenUp(at, laden);
        for (const c of docking ? [] : hits) {
          for (const o of fixed) if (Math.hypot(c.x - o.x, c.z - o.z) < c.radius + o.radius) return false;
        }
        const now = time + s / (stretch.reverse ? CAREFUL : LOADER.cruise);
        const last = driver.done ? driver.s : Math.min(route.total, driver.s + BALER.cruise * now + 6);
        for (let d = driver.done ? driver.s : driver.s + now * 0.8; d <= last; d += 2) {
          for (const behind of [0, 5]) {
            const other = route.course.at(d - behind);
            for (const c of hits) if (Math.hypot(c.x - other.x, c.z - other.z) < WIDE - 1.2 + c.radius) return false;
          }
        }
      }
      time += stretch.length / (stretch.reverse ? CAREFUL : LOADER.cruise) + 2;
    }
    return true;
  }

  /** The shortest clear way for the loader to where its middle is at (x, z) facing the farm's +x, as stretches, or null if there is none yet. */
  function planTo(x, z, laden, loading = false) {
    const from = fetcher.at;
    const to = { x: x - REAR, z, heading: EAST };
    const lined = inFront(to, -LINED_UP);
    const about = at => ({ ...at, heading: at.heading + Math.PI });
    let plans = [];
    const add = legs => {
      const cost = legs.reduce((sum, { length, reverse }) => sum + length * (reverse ? 1.6 : 1) + 4, 0);
      plans.push({ legs, cost });
    };
    for (const back of [0, 3, 6, 9, 12, 16]) {
      const start = inFront(from, -back);
      const first = back ? [leg(from, [{ ahead: back }], true)] : [];
      for (const { pieces: way } of waysTo(start, lined, LOADER_BEND)) {
        add([...first, leg(start, [...way, { ahead: LINED_UP }])]);
      }
    }
    // Or all the way there backwards, but for the last of it.
    for (const { pieces: way } of waysTo(about(from), about(lined), LOADER_BEND)) {
      add([leg(from, way, true), leg(lined, [{ ahead: LINED_UP }])]);
    }
    const best = () => plans.sort((a, b) => a.cost - b.cost).find(({ legs }) => isClear(legs, laden, loading))?.legs;
    const found = best();
    if (found) return found;
    // Or round what lies in the way, to one side of it or the other.
    plans = [];
    for (const back of [0, 6, 12]) {
      const start = inFront(from, -back);
      const first = back ? [leg(from, [{ ahead: back }], true)] : [];
      for (const [ahead, aside] of ROUND) {
        const past = { x: start.x + ahead, z: start.z + aside, heading: EAST };
        const [one] = waysTo(start, past, LOADER_BEND);
        const [two] = waysTo(past, lined, LOADER_BEND);
        add([...first, leg(start, [...one.pieces, ...two.pieces, { ahead: LINED_UP }])]);
      }
    }
    return best() ?? null;
  }

  const setOff = (legs, more) => Object.assign(fetcher, { legs, s: 0, speed: 0, t: 0, ...more });

  /** Moves the loader on along its way, waiting where it is if it must. True once it is at the end of it. */
  function drive(dt, wait) {
    const [now] = fetcher.legs;
    if (!now) return true;
    const slowly = now.reverse || (fetcher.legs.length === 1 && now.length - fetcher.s < LINED_UP);
    const limits = slowly ? { ...LOADER, cruise: CAREFUL } : LOADER;
    const there = moveAlong(fetcher, now.length, braking(limits, wait), dt, wait);
    fetcher.at = now.at(fetcher.s);
    if (there) {
      fetcher.legs.shift();
      Object.assign(fetcher, { s: 0, speed: 0 });
    }
    return !fetcher.legs.length;
  }

  /** Puts the bale that is carried, on the lorry or hopping to the stack at its own place. */
  function putBales(dt) {
    let n = 0;
    for (const bale of state) {
      bale.age += dt;
      if (bale.mode === 'ground' || bale.mode === 'stack') {
        const p = toWorld(bale.fx, bale.fz);
        bale.x = p.x;
        bale.z = p.z;
        bale.y = terrainHeight(p.x, p.z) + (bale.mode === 'stack' ? bale.height : 0) + BALE.radius;
      } else if (bale.mode === 'carried') {
        loader.held.updateWorldMatrix(true, false);
        spot.set(0, 0, -HELD).applyMatrix4(loader.held.matrixWorld);
        [bale.x, bale.y, bale.z] = [spot.x, spot.y, spot.z];
        bale.yaw = loader.root.rotation.y;
      } else if (bale.mode === 'lorry') {
        lorry.root.updateMatrixWorld();
        spot.set(...SLOTS[bale.slot]).applyMatrix4(lorry.root.matrixWorld);
        [bale.x, bale.y, bale.z] = [spot.x, spot.y, spot.z];
        bale.yaw = lorry.root.rotation.y + Math.PI / 2;
      } else if (bale.mode === 'set' || bale.mode === 'hop') {
        // Moving from where it was to where it goes, over a second or so, lifted a little on the way.
        bale.t = Math.min(1, bale.t + dt / bale.time);
        const k = smoothstep(bale.t, 0, 1);
        const to = bale.to();
        bale.x = bale.from.x + (to.x - bale.from.x) * k;
        bale.z = bale.from.z + (to.z - bale.from.z) * k;
        bale.y = bale.from.y + (to.y - bale.from.y) * k + Math.sin(Math.PI * bale.t) * 0.5;
        bale.yaw = bale.fromYaw + angleDelta(bale.fromYaw, to.yaw) * k;
        if (bale.t >= 1) bale.arrive();
      } else if (bale.mode === 'rolling') {
        // Out of the back of the baler, rolling on a little way.
        const was = Math.sin((Math.max(0, bale.t) * Math.PI) / 2);
        bale.t = Math.min(1, bale.t + dt / 1.6);
        const k = Math.sin((Math.max(0, bale.t) * Math.PI) / 2);
        const [fx, fz] = [bale.rollFrom.x + bale.rollBy.x * k, bale.rollFrom.z + bale.rollBy.z * k];
        const p = toWorld(fx, fz);
        bale.fx = fx;
        bale.fz = fz;
        [bale.x, bale.z] = [p.x, p.z];
        // Down from the baler as it comes out, turned by as far as it has rolled.
        bale.y = terrainHeight(p.x, p.z) + BALE.radius + 0.55 * (1 - smoothstep(k, 0, 0.7));
        bale.roll += (Math.hypot(bale.rollBy.x, bale.rollBy.z) * (k - was)) / BALE.radius;
        if (bale.t >= 1) bale.mode = 'ground';
      }
      euler.set(0, bale.yaw, 0, 'YXZ');
      quaternion.setFromEuler(euler).multiply(tilt);
      if (bale.roll) quaternion.multiply(rolling.setFromAxisAngle(up, bale.roll));
      matrix.compose(spot.set(bale.x, bale.y, bale.z), quaternion, scale);
      bales.setMatrixAt(n++, matrix);
    }
    bales.count = n;
    bales.instanceMatrix.needsUpdate = true;
  }

  const slotAt = index => {
    const [, y, z] = SLOTS[index];
    return { fx: park.x, fz: park.z - (z - 1.9), y };
  };

  /** Whether `stretch` of the loader's way comes close to the baler as it stands in the next few metres. */
  function meets(stretch) {
    if (!stretch) return false;
    const others = [0, 5].map(behind => route.course.at(driver.s - behind));
    for (let s = fetcher.s; s < Math.min(stretch.length, fetcher.s + 6); s++) {
      const c = inFront(stretch.at(s), stretch.reverse ? 0 : REAR + 2);
      if (others.some(o => Math.hypot(c.x - o.x, c.z - o.z) < WIDE - 1.5)) return true;
    }
    return false;
  }

  /** Whether the loader is in the baler's way in the next few metres. */
  function inTheWay() {
    const hits = takenUp(fetcher.at, false);
    for (let d = driver.s + 3; d < driver.s + 9; d += 1.5) {
      const at = route.course.at(d);
      if (hits.some(c => Math.hypot(c.x - at.x, c.z - at.z) < c.radius + 1.6)) return true;
    }
    return false;
  }

  function advance(dt, player) {
    const [balerCircles, loaderCircles, lorryCircles] = [baler, loader, lorry].map(circles);
    driver.held = near(player, balerCircles);
    fetcher.held = near(player, loaderCircles);
    hauler.held = near(player, lorryCircles);

    // The baler takes up the rows, one after another, and stops to let each bale out.
    if (!driver.done) {
      if (driver.wait > 0) {
        driver.wait -= dt;
        driver.gate = Math.sin(Math.PI * clamp(1 - driver.wait / EJECT, 0, 1)) * 1.1;
      } else {
        const next = drops[driver.drops];
        const was = driver.s;
        const there = moveAlong(
          driver,
          next?.d ?? route.total,
          braking(BALER, driver.held),
          dt,
          driver.held || inTheWay(),
        );
        const moved = driver.s - was;
        driver.gate = 0;
        baler.reel.rotation.x -= moved * 2;
        // Its axle goes the way the baler points, pulled by the pin.
        const [a, b] = [route.course.at(was), route.course.at(driver.s)].map(at => inFront(at, REAR - HITCH));
        const [tx, tz] = [a.x + Math.sin(driver.yaw) * TRAIL - b.x, a.z + Math.cos(driver.yaw) * TRAIL - b.z];
        driver.yaw = Math.atan2(tx, tz);
        for (const { mesh, radius } of baler.towed) turnWheel(mesh, moved, radius);
        if (there && next) {
          driver.drops++;
          driver.wait = EJECT;
          const middle = inFront(route.course.at(driver.s), REAR);
          const from = inFront(middle, -INSIDE);
          const to = inFront(middle, -OUTSIDE);
          state.push({
            mode: 'rolling',
            // It starts to roll once the back is open.
            t: -0.55,
            age: 0,
            row: next.row,
            fx: from.x,
            fz: from.z,
            rollFrom: from,
            rollBy: { x: to.x - from.x, z: to.z - from.z },
            yaw: ACROSS,
            roll: 0,
            x: 0,
            y: 0,
            z: 0,
          });
        } else if (there) driver.done = true;
      }
    }
    let left = pieces.length;
    while (left > 0 && pieces[left - 1].d <= driver.s - PICKUP) left--;
    swath.geometry.setDrawRange(0, left * swath.perPiece);

    // The loader fetches bales to the lorry while it is waiting to be loaded.
    const free = hauler.loaded.length < SLOTS.length && hauler.mode === 'loading';
    const lowered = LIFT.down;
    let liftTo = lowered;
    const wait = fetcher.held || (!driver.done && driver.speed > 0.05 && meets(fetcher.legs[0]));
    fetcher.look -= dt;
    if (fetcher.mode === 'idle') {
      if (free && !fetcher.held && fetcher.look <= 0) {
        // The nearest it can get to, looked for once a second.
        fetcher.look = 1;
        const lying = state.filter(b => b.mode === 'ground' && b.age > 4);
        const far = b => Math.hypot(b.fx - fetcher.at.x, b.fz - fetcher.at.z);
        for (const bale of lying.sort((a, b) => far(a) - far(b))) {
          fetcher.target = bale;
          const legs = planTo(bale.fx - REACH, bale.fz, false);
          if (!legs) continue;
          setOff(legs, { mode: 'approach' });
          break;
        }
      }
    } else if (fetcher.mode === 'approach') {
      if (drive(dt, wait)) Object.assign(fetcher, { mode: 'lift', t: 0 });
    } else if (fetcher.mode === 'lift') {
      fetcher.t += dt;
      liftTo = lowered + (LIFT.carry - lowered) * smoothstep(fetcher.t, 0.4, 1.8);
      if (fetcher.t > 0.4) fetcher.target.mode = 'carried';
      if (fetcher.t > 1.9) Object.assign(fetcher, { mode: 'carry', look: 0 });
    } else if (fetcher.mode === 'carry') {
      liftTo = LIFT.carry;
      if (fetcher.legs.length) {
        if (drive(dt, wait)) Object.assign(fetcher, { mode: 'set', t: 0 });
      } else if (fetcher.look <= 0) {
        fetcher.look = 1;
        const slot = slotAt(hauler.loaded.length);
        const legs = planTo(slot.fx - REACH, slot.fz, true, true);
        if (legs) setOff(legs);
      }
    } else if (fetcher.mode === 'set') {
      fetcher.t += dt;
      const index = hauler.loaded.length;
      liftTo = SLOTS[index][1] > 3 ? LIFT.top : LIFT.bed;
      if (fetcher.t > 1.4 && fetcher.target.mode === 'carried') {
        const bale = fetcher.target;
        bale.mode = 'set';
        bale.t = 0;
        bale.time = 1.4;
        bale.from = { x: bale.x, y: bale.y, z: bale.z };
        bale.fromYaw = bale.yaw;
        bale.to = () => {
          lorry.root.updateMatrixWorld();
          spot.set(...SLOTS[index]).applyMatrix4(lorry.root.matrixWorld);
          return { x: spot.x, y: spot.y, z: spot.z, yaw: lorry.root.rotation.y + Math.PI / 2 };
        };
        bale.arrive = () => {
          bale.mode = 'lorry';
          bale.slot = index;
          hauler.loaded.push(bale);
          setOff([leg(fetcher.at, [{ ahead: OFF }], true)], { mode: 'back' });
        };
      }
    } else if (fetcher.mode === 'back') {
      // The spike is drawn out of the bale before it comes down.
      liftTo = fetcher.legs.length ? loader.arm.rotation.x : lowered;
      if (drive(dt, wait)) fetcher.t += dt;
      if (fetcher.t > 1.2) Object.assign(fetcher, { mode: 'idle', look: 0 });
    }
    loader.arm.rotation.x += (liftTo - loader.arm.rotation.x) * Math.min(1, dt * 2.5);
    loader.held.rotation.x = -loader.arm.rotation.x;

    // The lorry waits to be loaded, takes its load round to the stack, and is unloaded there.
    const loadedUp = hauler.loaded.length === SLOTS.length;
    const nothingMore =
      driver.done &&
      !state.some(b => b.mode === 'ground' || b.mode === 'rolling' || b.mode === 'carried' || b.mode === 'set');
    if (hauler.mode === 'loading') {
      if ((loadedUp || nothingMore) && hauler.loaded.length > 0 && fetcher.mode === 'idle') {
        Object.assign(hauler, { mode: 'out', from: circuit.loading, s: 0, speed: 0 });
      }
    } else if (hauler.mode === 'out' || hauler.mode === 'home') {
      const [from, to] = hauler.mode === 'out' ? ['loading', 'unloading'] : ['unloading', 'loading'];
      const goal = (circuit[to] - circuit[from] + circuit.total) % circuit.total;
      if (moveAlong(hauler, goal, braking(LORRY, hauler.held), dt, hauler.held)) {
        if (hauler.mode === 'out') Object.assign(hauler, { mode: 'unloading', unloading: 0, t: 0 });
        else if (state.filter(b => b.mode === 'stack').length === TOTAL) {
          hauler.mode = 'loading';
          phase = 'done';
        } else hauler.mode = 'loading';
      }
    } else if (hauler.mode === 'unloading') {
      hauler.t += dt;
      const bale = hauler.loaded[hauler.unloading];
      if (!bale) Object.assign(hauler, { mode: 'home', from: circuit.unloading, s: 0, speed: 0, loaded: [] });
      else if (hauler.t > 0.8 && bale.mode === 'lorry' && !hauler.held) {
        const slot = STACK[state.filter(b => b.mode === 'stack' || b.mode === 'hop').length];
        Object.assign(bale, {
          mode: 'hop',
          t: 0,
          time: 1.5,
          from: { x: bale.x, y: bale.y, z: bale.z },
          fromYaw: bale.yaw,
        });
        bale.to = () => {
          const p = toWorld(slot.x, slot.z);
          return { x: p.x, y: terrainHeight(p.x, p.z) + slot.h + BALE.radius, z: p.z, yaw: ALONG };
        };
        bale.arrive = () => {
          Object.assign(bale, { mode: 'stack', fx: slot.x, fz: slot.z, height: slot.h, yaw: ALONG });
          hauler.unloading++;
          hauler.t = 0;
        };
      }
    }
  }

  return {
    /** What drives here, for the check that machines move as they do (see dev/motion.js). */
    machines: [
      // The baler hangs on the tractor's pin, which goes through both.
      {
        name: 'tractor',
        root: baler.root,
        pivot: REAR,
        speed: 2.1,
        parts: meshesOf(baler.root, [baler.trailer]),
        apart: ['baler'],
      },
      { name: 'baler', root: baler.trailer, pivot: TRAIL, speed: 2.4, parts: meshesOf(baler.trailer) },
      {
        name: 'loader',
        root: loader.root,
        pivot: REAR,
        speed: 3.1,
        parts: [...(loader.made?.parts() ?? []), ...meshesOf(loader.root, [loader.made?.root])],
      },
      { name: 'lorry', root: lorry.root, pivot: stood.lorry.pivot, speed: 3.3, parts: meshesOf(lorry.root) },
    ],
    statics: [],
    /** Circles round the machines and the bales, for the car to bump into. */
    colliders,
    getState: () => ({
      phase,
      baler: driver.s / route.total,
      done: driver.done,
      bales: state.length,
      onGround: state.filter(b => b.mode === 'ground').length,
      stacked: state.filter(b => b.mode === 'stack').length,
      onLorry: hauler.loaded.length,
      loader: fetcher.mode,
      lorry: hauler.mode,
      balerWaiting: driver.wait > 0,
    }),
    /** Where the machines are, in the farm's frame, for tests. */
    where: () => ({
      baler: inFront(spots.baler(), REAR),
      loader: inFront(spots.loader(), REAR),
      lorry: inFront(spots.lorry(), stood.lorry.pivot),
    }),
    update(dt, { player = null } = {}) {
      const distance = player ? Math.hypot(player.x - centre.x, player.z - centre.z) : 0;
      const inSight = distance < SIGHT + 80;
      for (const thing of things) thing.visible = inSight;
      if (!inSight) {
        colliders.length = 0;
        // Everything stacked and nobody anywhere near: the field is cut again and the stack taken away.
        const clearOff =
          !player || [centre, yard].every(q => Math.hypot(player.x - q.x, player.z - q.z) > OUT_OF_SIGHT);
        if (phase === 'done' && clearOff) resetAll();
        return;
      }
      advance(dt, player);
      placeAll(dt);
      baler.gate.rotation.x = -driver.gate;
      putBales(dt);
      colliders.length = 0;
      colliders.push(...circles(baler), ...circles(loader), ...circles(lorry));
      for (const bale of state) {
        if (bale.mode === 'ground' || bale.mode === 'rolling' || (bale.mode === 'stack' && !bale.height)) {
          colliders.push({ x: bale.x, z: bale.z, radius: BALE.radius + 0.05 });
        }
      }
    },
  };
}
