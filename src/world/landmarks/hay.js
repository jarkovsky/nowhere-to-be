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
import { turnWheel } from '../../core/standing.js';
import { chassisPose } from '../../core/suspension.js';
import { tractorAtWork } from '../../vehicles/car.js';
import { fileOf, satinMaterial } from '../../vehicles/modelled.js';
import { HAYMAKING } from '../layout.js';
import { headingOf } from '../path.js';
import { drivingHeight, terrainHeight } from '../terrain.js';
import { PartsBuilder, flatMaterial } from '../build.js';
import { drawModel } from './onemodel.js';
import { workMachine } from './workmodels.js';
import { axlesOf } from './workvehicles.js';

const RUBBER = '#2c302e';
const DARK = '#3a3f3a';
const STEEL = '#6b706b';
const GLASS = '#4f6f73';
const HAY = '#d6bc5c';
const HAY_ENDS = '#c4a84c';

const { farm, local: toWorld, rows, spacing, x0, z0, z1, park, stack } = HAYMAKING;
const [cos, sin] = [Math.cos(farm.rotation), Math.sin(farm.rotation)];
/** A direction in the farm's frame as one in the world. */
const worldDir = (dx, dz) => ({ x: dx * cos + dz * sin, z: -dx * sin + dz * cos });
/** The way a machine faces in the world if it faces `angle` (from +x towards +z) in the farm's frame. */
const headingAt = angle => {
  const d = worldDir(Math.cos(angle), Math.sin(angle));
  return headingOf(d.x, d.z);
};
/** A bale's yaw if its axis lies along the farm's x (across the rows) or its z. */
const ACROSS = Math.atan2(cos, -sin);
const ALONG = farm.rotation;

const LENGTH = z1 - z0;
const HEADLAND = 6;
const BALER_SPEED = 2;
const LOADER_SPEED = 2.6;
const LORRY_SPEED = 3.2;
/** Seconds the baler stands to let a bale out. */
const EJECT = 3.5;
/** Where along a row the baler lets a bale out. */
const DROPS = [10, 21];
/** The bale: its radius and how long it is, and how far ahead of the loader's middle its middle is on the spike. */
const BALE = { radius: 0.85, length: 1.2 };
const REACH = 4.1;
/** How far the middle of a bale on the spike is ahead of the hinge of the frame that holds it. */
const HELD = 0.75;
/** How far the loader's arms turn: down to a bale on the ground, up to carry one, and to set one on the lorry's bed or on the bales already there. */
const LIFT = { down: -0.24, carry: 0.35, bed: 0.5, top: 0.95 };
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

/** A pair of wheels on one axle, `x` out on each side: the `shapes` of a model's, left and right, or discs. */
function axle(radius, width, x, hub, shapes = null) {
  const parts = new PartsBuilder();
  for (const side of [-1, 1]) {
    if (shapes) {
      parts.add(shapes[side < 0 ? 0 : 1], null, { x: side * x });
      continue;
    }
    parts.add(new THREE.CylinderGeometry(radius, radius, width, 12), RUBBER, { x: side * x, rz: Math.PI / 2 });
    parts.add(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.02, 10), hub, {
      x: side * x,
      rz: Math.PI / 2,
    });
  }
  const mesh = parts.mesh();
  const pivot = new THREE.Group();
  pivot.add(mesh);
  return { pivot, mesh, radius };
}

/** A copy of the garage's tractor in a colour of its own, its wheels turning on two axles. */
function tractor(color) {
  const { root, spec } = tractorAtWork(color);
  const axles = [...new Set(spec.wheels.map(w => w.z))].map(z => {
    const pair = spec.wheels.filter(w => w.z === z).sort((a, b) => a.x - b.x);
    const [wheel] = pair;
    const shapes = wheel.shape ? pair.map(w => w.shape) : null;
    const turning = axle(wheel.radius, wheel.width ?? 0.4, Math.abs(wheel.x), '#e0c46a', shapes);
    turning.pivot.position.set(0, wheel.radius + LIFTED, z);
    turning.steers = z < 0;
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
  const found = fileOf('baler');
  if (!found) return balerInCode(rig);
  const own = name => {
    const node = found.node(name);
    const mesh = new PartsBuilder().add(node.geometry, null).mesh({ material: satinMaterial });
    mesh.name = name;
    mesh.position.copy(node.modelPosition).y += LIFTED;
    return mesh;
  };
  const [reel, gate] = ['reel', 'gate'].map(own);
  const towed = axlesOf(found, { lift: LIFTED });
  rig.root.add(
    drawModel(found, {
      at: new THREE.Matrix4().makeTranslation(0, LIFTED, 0),
      without: ['reel', 'gate', 'wheel'],
      also: [reel, gate, ...towed.map(({ pivot }) => pivot)],
      far: 90,
    }),
  );
  return { ...rig, reel, gate, towed, hits: BALER_HITS };
}

/** The baler in plain boxes, where its model could not be had. */
function balerInCode(rig) {
  const body = new PartsBuilder({ bevel: 0.06 });
  body.beam({ x: 0, y: 0.8, z: 2.4 }, { x: 0, y: 0.9, z: 3.6 }, 0.14, STEEL, 0.14); // the drawbar
  for (const x of [-1.05, 1.05]) body.box(0.1, 1.5, 2.3, '#2f5a80', { x, y: 1.55, z: 4.7 });
  body.add(new THREE.CylinderGeometry(0.95, 0.95, 1.9, 12), '#8a9a6a', { y: 1.6, z: 4.8, rz: Math.PI / 2 });
  body.box(1.9, 0.12, 1.2, '#2f5a80', { y: 2.7, z: 4.3 });
  for (const x of [-1.2, 1.2])
    body.add(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 10), RUBBER, { x, y: 0.55, z: 4.9, rz: Math.PI / 2 });
  rig.root.add(body.mesh());
  const reel = new THREE.Mesh(
    new PartsBuilder()
      .add(new THREE.CylinderGeometry(0.3, 0.3, 1.8, 8), STEEL, { rz: Math.PI / 2 })
      .box(1.8, 0.05, 0.12, DARK, { y: 0.4 })
      .box(1.8, 0.05, 0.12, DARK, { y: -0.4 })
      .geometry(),
    flatMaterial('#ffffff', { vertexColors: true, name: 'baler reel' }),
  );
  reel.position.set(0, 0.45, 3.2);
  rig.root.add(reel);
  // The back, hinged along its top edge.
  const gate = new THREE.Group();
  gate.position.set(0, 2.4, 6.0);
  gate.add(new PartsBuilder({ bevel: 0.05 }).box(1.9, 1.7, 0.1, '#2f5a80', { y: -0.85 }).mesh());
  rig.root.add(gate);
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
    return { ...rig, arm: made.nodes.arms, held: made.nodes.bucket, hits };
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
    const turning = axle(0.62, 0.46, 1.05, '#e0c46a');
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

/** The baler's way: along each row and round the ends to the next, as points [x, z, along the row or null, row] in the farm's frame. */
function balerRoute() {
  const points = [];
  const step = 0.5;
  for (let r = 0; r < rows; r++) {
    const x = x0 + r * spacing;
    const up = r % 2 === 0;
    const [from, to] = up ? [z0 - HEADLAND, z1 + HEADLAND] : [z1 + HEADLAND, z0 - HEADLAND];
    const way = Math.sign(to - from);
    for (let z = from; (to - z) * way > 0; z += way * step) {
      const along = up ? z - z0 : z1 - z;
      points.push({ x, z, along, row: r });
    }
    if (r < rows - 1) {
      // Round the end in a half circle to the next row.
      const centre = { x: x + spacing / 2, z: to };
      for (let a = 0; a < Math.PI; a += step / (spacing / 2)) {
        points.push({
          x: centre.x - Math.cos(a) * (spacing / 2),
          z: centre.z + way * Math.sin(a) * (spacing / 2),
          along: null,
          row: r,
        });
      }
    }
  }
  let d = 0;
  points.forEach((p, i) => {
    if (i) d += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
    p.d = d;
  });
  return { points, total: d };
}

/** The point `d` metres along a list of points that carry their own distance `d`, with the way it is going as an angle. */
function along(points, d) {
  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid].d <= d) lo = mid;
    else hi = mid;
  }
  const [a, b] = [points[lo], points[hi]];
  const k = b.d > a.d ? clamp((d - a.d) / (b.d - a.d), 0, 1) : 0;
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, angle: Math.atan2(b.z - a.z, b.x - a.x), row: a.row };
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
      const point = route.points.find(p => p.row === r && p.along !== null && p.along >= t);
      pieces.push({ x: rowsAt[r], from: z0 + t, to: z0 + t + 2, d: point.d });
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
    for (const t of DROPS)
      drops.push({ d: route.points.find(p => p.row === r && p.along !== null && p.along >= t).d, row: r });
  }

  const driver = { d: 0, speed: 0, wait: 0, drops: 0, gate: 0, done: false, held: false };
  const fetcher = {
    x: park.x - 8,
    z: park.z - 7,
    angle: 0,
    mode: 'idle',
    leg: 0,
    t: 0,
    lift: LIFT.down,
    held: false,
    target: null,
    speed: 0,
    hold: 0,
  };
  const hauler = {
    d: circuit.loading,
    speed: 0,
    mode: 'loading',
    loaded: [],
    held: false,
    unloading: 0,
    t: 0,
    travel: 0,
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

  const place = (rig, { x, z, angle }) => {
    const p = toWorld(x, z);
    const heading = headingAt(angle);
    const lean = chassisPose(p.x, p.z, heading, drivingHeight);
    rig.root.position.set(p.x, lean.height + 0.06, p.z);
    rig.root.rotation.set(lean.pitch, heading, lean.roll, 'YXZ');
  };

  function resetAll() {
    Object.assign(driver, { d: 0, speed: 0, wait: 0, drops: 0, gate: 0, done: false });
    Object.assign(fetcher, {
      x: park.x - 8,
      z: park.z - 7,
      angle: 0,
      mode: 'idle',
      leg: 0,
      t: 0,
      lift: LIFT.down,
      target: null,
      speed: 0,
    });
    Object.assign(hauler, { d: circuit.loading, speed: 0, mode: 'loading', loaded: [], unloading: 0, t: 0, travel: 0 });
    state.length = 0;
    phase = 'work';
    swath.geometry.setDrawRange(0, pieces.length * swath.perPiece);
  }
  resetAll();
  place(baler, along(route.points, 0));
  place(loader, { x: fetcher.x, z: fetcher.z, angle: fetcher.angle });
  place(lorry, along(circuit.points, hauler.d));

  const circles = (hits, root) => {
    root.updateMatrixWorld();
    return hits.map(([right, z, radius]) => {
      spot.set(right, 0, z).applyMatrix4(root.matrixWorld);
      return { x: spot.x, z: spot.z, radius };
    });
  };
  const near = (player, list) =>
    Boolean(player) && list.some(c => Math.hypot(player.x - c.x, player.z - c.z) < c.radius + NEAR);

  /** Moves the loader towards a point in the farm's frame, turning no faster than a tractor does. Returns how far it has still to go. */
  function steerTo(tx, tz, speed, dt, finish = null) {
    const [dx, dz] = [tx - fetcher.x, tz - fetcher.z];
    const distance = Math.hypot(dx, dz);
    // Close in, it straightens up to face the way it will pick up or set down, so it does not circle the spot.
    const want = finish !== null && distance < 6 ? finish : Math.atan2(dz, dx);
    const off = angleDelta(fetcher.angle, want);
    fetcher.angle += clamp(off, -0.8 * dt, 0.8 * dt);
    const move = Math.min(distance, speed * dt) * (Math.abs(off) < 1.1 ? 1 : 0.3);
    const [mx, mz] = [dx / (distance || 1), dz / (distance || 1)];
    // It moves along its heading, or straight at the spot once it is near and lined up.
    const [ux, uz] = distance < 6 && finish !== null ? [mx, mz] : [Math.cos(fetcher.angle), Math.sin(fetcher.angle)];
    fetcher.x += ux * move;
    fetcher.z += uz * move;
    fetcher.speed = move / dt;
    return distance - move;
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
        bale.yaw = headingAt(fetcher.angle);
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
        bale.t = Math.min(1, bale.t + dt / 1.6);
        const k = Math.sin((bale.t * Math.PI) / 2);
        const [fx, fz] = [bale.rollFrom.x + bale.rollBy.x * k, bale.rollFrom.z + bale.rollBy.z * k];
        const p = toWorld(fx, fz);
        bale.fx = fx;
        bale.fz = fz;
        [bale.x, bale.z] = [p.x, p.z];
        bale.y = terrainHeight(p.x, p.z) + BALE.radius;
        bale.roll =
          (bale.roll ?? 0) +
          ((Math.hypot(bale.rollBy.x, bale.rollBy.z) * (Math.cos((bale.t * Math.PI) / 2) * Math.PI)) /
            2 /
            BALE.radius) *
            (dt / 1.6);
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

  function advance(dt, player) {
    const balerCircles = circles(baler.hits, baler.root);
    const loaderCircles = circles(loader.hits, loader.root);
    const lorryCircles = circles(lorry.hits, lorry.root);
    driver.held = near(player, balerCircles);
    fetcher.held = near(player, loaderCircles);
    hauler.held = near(player, lorryCircles);

    // The baler takes up the rows, one after another, and stops to let each bale out.
    if (!driver.done) {
      if (driver.wait > 0) {
        driver.wait -= dt;
        driver.speed = 0;
        driver.gate = Math.sin(Math.PI * clamp(1 - driver.wait / EJECT, 0, 1)) * 1.1;
      } else if (!driver.held) {
        driver.speed = Math.min(BALER_SPEED, driver.speed + dt);
        driver.d += driver.speed * dt;
        driver.gate = 0;
        baler.reel.rotation.x -= dt * 4;
        const next = drops[driver.drops];
        if (next && driver.d >= next.d) {
          driver.drops++;
          driver.wait = EJECT;
          const back = along(route.points, driver.d - 7.6);
          const behind = { x: -Math.cos(back.angle), z: -Math.sin(back.angle) };
          state.push({
            mode: 'rolling',
            t: 0,
            age: 0,
            row: next.row,
            fx: back.x,
            fz: back.z,
            rollFrom: { x: back.x, z: back.z },
            rollBy: { x: behind.x * -1.2, z: behind.z * -1.2 },
            yaw: ACROSS,
            roll: 0,
            x: 0,
            y: 0,
            z: 0,
          });
        }
        if (driver.d >= route.total) {
          driver.d = route.total;
          driver.done = true;
        }
      } else driver.speed = 0;
    }
    let left = pieces.length;
    while (left > 0 && pieces[left - 1].d <= driver.d - 4) left--;
    swath.geometry.setDrawRange(0, left * swath.perPiece);

    // The loader fetches bales to the lorry while it is waiting to be loaded.
    const here = along(route.points, driver.d);
    const baler2 = { x: here.x, z: here.z };
    const ready = state.find(
      b =>
        b.mode === 'ground' &&
        b.age > 4 &&
        !b.claimed &&
        (driver.done || Math.hypot(b.fx - baler2.x, b.fz - baler2.z) > 18),
    );
    const free = hauler.loaded.length < SLOTS.length && hauler.mode === 'loading';
    const clear = driver.done || Math.hypot(fetcher.x - baler2.x, fetcher.z - baler2.z) > 12;
    const lowered = LIFT.down;
    let liftTo = lowered;
    const go = !fetcher.held && clear;
    if (fetcher.mode === 'idle') {
      if (go && ready && free) {
        ready.claimed = true;
        Object.assign(fetcher, { mode: 'approach', target: ready, leg: 0 });
      } else if (go) steerTo(park.x - 8, park.z - 7, LOADER_SPEED, dt);
      else fetcher.speed = 0;
    } else if (fetcher.mode === 'approach') {
      const b = fetcher.target;
      const to = fetcher.leg === 0 ? [b.fx - REACH - 6, b.fz] : [b.fx - REACH, b.fz];
      if (go) {
        const remaining = steerTo(to[0], to[1], LOADER_SPEED * (fetcher.leg ? 0.6 : 1), dt, fetcher.leg ? 0 : null);
        if (remaining < (fetcher.leg ? 0.15 : 0.8)) {
          if (fetcher.leg === 0) fetcher.leg = 1;
          else Object.assign(fetcher, { mode: 'lift', t: 0 });
        }
      } else fetcher.speed = 0;
    } else if (fetcher.mode === 'lift') {
      fetcher.speed = 0;
      fetcher.t += dt;
      liftTo = lowered + (LIFT.carry - lowered) * smoothstep(fetcher.t, 0.4, 1.8);
      if (fetcher.t > 1.9) {
        fetcher.target.mode = 'carried';
        Object.assign(fetcher, { mode: 'carry', leg: 0 });
      }
    } else if (fetcher.mode === 'carry') {
      liftTo = LIFT.carry;
      const slot = slotAt(hauler.loaded.length);
      const to = fetcher.leg === 0 ? [slot.fx - REACH - 5, slot.fz] : [slot.fx - REACH, slot.fz];
      if (go) {
        const remaining = steerTo(to[0], to[1], LOADER_SPEED, dt, fetcher.leg ? 0 : null);
        if (remaining < (fetcher.leg ? 0.15 : 0.8)) {
          if (fetcher.leg === 0) fetcher.leg = 1;
          else Object.assign(fetcher, { mode: 'set', t: 0 });
        }
      } else fetcher.speed = 0;
    } else if (fetcher.mode === 'set') {
      fetcher.speed = 0;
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
          Object.assign(fetcher, { mode: 'back', t: 0 });
        };
      }
    } else if (fetcher.mode === 'back') {
      // The spike is drawn out of the bale before it comes down.
      liftTo = fetcher.t < 1.4 ? loader.arm.rotation.x : lowered;
      fetcher.t += dt;
      // Backs off a little before it goes for the next.
      if (go) steerTo(fetcher.x - 1, fetcher.z, 1.2, dt);
      if (fetcher.t > 2) fetcher.mode = 'idle';
    }
    loader.arm.rotation.x += (liftTo - loader.arm.rotation.x) * Math.min(1, dt * 2.5);
    loader.held.rotation.x = -loader.arm.rotation.x;

    // The lorry waits to be loaded, takes its load round to the stack, and is unloaded there.
    const loadedUp = hauler.loaded.length === SLOTS.length;
    const nothingMore =
      driver.done &&
      !state.some(b => b.mode === 'ground' || b.mode === 'rolling' || b.mode === 'carried' || b.mode === 'set');
    if (hauler.mode === 'loading') {
      hauler.speed = 0;
      if ((loadedUp || nothingMore) && hauler.loaded.length > 0 && fetcher.mode === 'idle') {
        Object.assign(hauler, { mode: 'out', travel: 0 });
      }
    } else if (hauler.mode === 'out' || hauler.mode === 'home') {
      const goal =
        hauler.mode === 'out'
          ? (circuit.unloading - circuit.loading + circuit.total) % circuit.total
          : (circuit.loading - circuit.unloading + circuit.total) % circuit.total;
      const left = goal - hauler.travel;
      const target = hauler.held ? 0 : clamp(left * 0.5, 0.6, LORRY_SPEED);
      hauler.speed += (target - hauler.speed) * Math.min(1, dt * 1.2);
      hauler.travel += hauler.speed * dt;
      hauler.d = (hauler.d + hauler.speed * dt) % circuit.total;
      if (left < 0.3) {
        hauler.speed = 0;
        hauler.travel = 0;
        if (hauler.mode === 'out') Object.assign(hauler, { mode: 'unloading', unloading: 0, t: 0 });
        else if (state.filter(b => b.mode === 'stack').length === TOTAL) {
          hauler.mode = 'loading';
          phase = 'done';
        } else hauler.mode = 'loading';
      }
    } else if (hauler.mode === 'unloading') {
      hauler.speed = 0;
      hauler.t += dt;
      const bale = hauler.loaded[hauler.unloading];
      if (!bale) Object.assign(hauler, { mode: 'home', travel: 0, loaded: [] });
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
    /** Circles round the machines and the bales, for the car to bump into. */
    colliders,
    getState: () => ({
      phase,
      baler: driver.d / route.total,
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
      baler: along(route.points, driver.d),
      loader: { x: fetcher.x, z: fetcher.z },
      lorry: along(circuit.points, hauler.d),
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
      // The machines are put where they are first, so the car's nearness is judged by where they stand.
      place(baler, along(route.points, driver.d));
      place(loader, { x: fetcher.x, z: fetcher.z, angle: fetcher.angle });
      place(lorry, along(circuit.points, hauler.d));
      advance(dt, player);
      place(baler, along(route.points, driver.d));
      place(loader, { x: fetcher.x, z: fetcher.z, angle: fetcher.angle });
      place(lorry, along(circuit.points, hauler.d));
      baler.gate.rotation.x = -driver.gate;
      for (const wheel of [...baler.axles, ...baler.towed]) turnWheel(wheel.mesh, driver.speed * dt, wheel.radius);
      for (const wheel of loader.axles) turnWheel(wheel.mesh, fetcher.speed * dt, wheel.radius);
      for (const wheel of lorry.axles) turnWheel(wheel.mesh, hauler.speed * dt, lorry.radius);
      putBales(dt);
      colliders.length = 0;
      colliders.push(
        ...circles(baler.hits, baler.root),
        ...circles(loader.hits, loader.root),
        ...circles(lorry.hits, lorry.root),
      );
      for (const bale of state) {
        if (bale.mode === 'ground' || bale.mode === 'rolling' || (bale.mode === 'stack' && !bale.height)) {
          colliders.push({ x: bale.x, z: bale.z, radius: BALE.radius + 0.05 });
        }
      }
    },
  };
}
