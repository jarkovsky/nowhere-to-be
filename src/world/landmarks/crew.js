// A road crew resurfacing a stretch of the outer road, one half at a time. A paver creeps along its
// half at a walking pace, laying a strip of dark new tarmac behind it; a tipper lorry waits at the
// far end, backs all the way up to it, tips its load into the paver's hopper and drives away to
// come back later; and a roller works to and fro on the fresh strip behind. Cones mark the middle
// of the road, and a lamp on a tripod stands at each end. At the end of its half the crew turn
// round, the lorry going back along the roadside to the other end, and come back along the other
// half. When both are done and nobody is looking, the stretch turns back to gravel and they begin
// again. The other half is always open: the traffic keeps to it, one way at a time (see traffic.js),
// and the machines stop when the car comes near.
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/math.js';
import { turnWheel } from '../../core/standing.js';
import { chassisPose } from '../../core/suspension.js';
import { OUTER_ROAD, ROAD_CREW } from '../layout.js';
import { headingOf } from '../path.js';
import { drivingHeight, terrainHeight } from '../terrain.js';
import { PartsBuilder, flatMaterial } from '../build.js';
import { roller } from './roadworks.js';

const YELLOW = '#e3b23c';
const ORANGE = '#d9752e';
const DARK = '#3b3f3c';
const RUBBER = '#2c302e';
const GLASS = '#4f6f73';
const STEEL = '#8e918c';
/** Fresh tarmac, and the tarmac a little after the roller has been over it. */
const FRESH = new THREE.Color('#2a2c2e');
const ROLLED = new THREE.Color('#383b3d');

const { from: A, to: B, zone: ZONE } = ROAD_CREW;
const LENGTH = B - A;
/** Which way across the road the strip lies, as metres from the middle of the road to its inner and outer edges. */
const STRIP = [1.7, 3.7];
/** How far from the middle of the road each of the machines works, and the lorry's way along the roadside. */
const BASE = 2.7;
const SHOULDER = 5.4;
/** How far past each end of the stretch the lorry waits for its turn, and swings round. */
const STAGING = 12;
/** Seconds the paver's hopper lasts, and the speeds of the machines in metres a second. */
const HOPPER_LASTS = 170;
const PAVING = 0.7;
const ROLLING = 1.4;
const REVERSING = 2.2;
const DRIVING = 4;
const BEDS = [5, 5.5, 4];
/** The car nearer than this to any of a machine, and the machine stands still. */
const REACH = 3.5;
/** Beyond this many metres from the car nothing is drawn, and the work waits where it is. */
const SIGHT = 330;
/** The stretch has to be this far from the car, at all of its length, to start over. */
const OUT_OF_SIGHT = 300;
/** The car has to be further than this from the lorry for it to start turning across the road. */
const CLEAR = 60;

const middle = OUTER_ROAD.at((A + B) / 2);
const ends = [OUTER_ROAD.at(A - ZONE), OUTER_ROAD.at(B + ZONE)];

/** The way a pass goes: `side` is the half of the road it works and `dir` which way along it. */
const framing = pass => ({ side: pass === 0 ? ROAD_CREW.side : -ROAD_CREW.side, dir: pass === 0 ? 1 : -1 });
/** The point `lat` metres from the middle of the road on the pass's own half, `p` metres along it from where it begins; and which way is forwards there. */
function at({ side, dir }, p, lat) {
  const s = dir > 0 ? A + p : B - p;
  const q = OUTER_ROAD.offset(s, side * lat);
  return { x: q.x, z: q.z, heading: headingOf(q.dx * dir, q.dz * dir) };
}

function wheelPair(radius, width, x, hub = ORANGE) {
  const parts = new PartsBuilder();
  for (const side of [-1, 1]) {
    parts.add(new THREE.CylinderGeometry(radius, radius, width, 10), RUBBER, { x: side * x, rz: Math.PI / 2 });
    parts.add(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width + 0.02, 8), hub, {
      x: side * x,
      rz: Math.PI / 2,
    });
  }
  return parts.mesh();
}

// --- Machines. Each faces local -Z. ------------------------------------------------------------

/** The paver: crawler tracks, a hopper at the front that the lorry tips into, and a screed behind that lays the strip. */
export function paver() {
  const parts = new PartsBuilder({ bevel: 0.07 });
  for (const x of [-0.8, 0.8]) {
    parts.box(0.65, 0.95, 4.6, RUBBER, { x, y: 0.48, z: -0.1 });
    parts.box(0.5, 0.3, 4, DARK, { x, y: 1, z: -0.1 });
  }
  parts.box(1.6, 0.8, 4.2, YELLOW, { y: 1.35, z: -0.1 });
  // The hopper: two sloping sides and a lip, open at the top.
  for (const side of [-1, 1]) {
    parts.box(0.12, 1.1, 2.1, '#6b706b', { x: side * 1.0, y: 1.95, z: -2.55, rz: side * 0.55 });
  }
  parts.box(2.1, 0.9, 0.12, '#6b706b', { y: 1.8, z: -3.5 });
  parts.box(1.6, 0.12, 2, DARK, { y: 1.45, z: -2.55 });
  // The operator's platform with its seat under a canopy, towards the back.
  parts.box(1.5, 0.18, 1.5, DARK, { y: 1.85, z: 1.5 });
  parts.box(0.5, 0.5, 0.5, DARK, { y: 2.2, z: 1.6 });
  for (const x of [-0.65, 0.65]) {
    for (const z of [0.9, 2.1]) parts.box(0.07, 1.5, 0.07, DARK, { x, y: 2.65, z });
  }
  parts.box(1.6, 0.1, 1.6, YELLOW, { y: 3.4, z: 1.5 });
  parts.add(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), DARK, { x: 0.7, y: 2.2, z: 0.2 }); // exhaust
  // The screed behind, as wide as the strip it lays, with its side plates.
  parts.box(2, 0.22, 1, DARK, { y: 0.35, z: 3.1 });
  parts.box(2, 0.5, 0.2, YELLOW, { y: 0.8, z: 2.6 });
  for (const x of [-1, 1]) parts.box(0.1, 0.5, 1.1, STEEL, { x, y: 0.55, z: 3.1 });
  const root = parts.mesh();
  return {
    root,
    length: 6.6,
    /** Circles for collisions, as [right, z, radius] from the middle (z is negative in front). */
    hits: [
      [0, -2.4, 1.15],
      [0, -0.2, 1.15],
      [0, 2, 1.15],
    ],
  };
}

/** The tipper lorry: its body, the bed that lifts to empty it with a load of hot tarmac in, and the axles that turn. */
export function tipper() {
  const root = new THREE.Group();
  const parts = new PartsBuilder({ bevel: 0.08 });
  parts.box(1.3, 0.5, 7.4, DARK, { y: 1.05, z: 0.3 });
  parts.box(2.45, 1.6, 1.9, ORANGE, { y: 2.1, z: -2.7 }); // cab
  parts.box(2.3, 0.7, 0.06, GLASS, { y: 2.45, z: -3.67 });
  for (const x of [-1.24, 1.24]) parts.box(0.06, 0.6, 1.1, GLASS, { x, y: 2.45, z: -2.75 });
  parts.box(2.5, 0.3, 0.3, DARK, { y: 0.95, z: -3.7 });
  for (const x of [-0.85, 0.85]) parts.box(0.32, 0.2, 0.06, '#fff3ce', { x, y: 1.45, z: -3.67 });
  parts.box(2.2, 0.2, 5, STEEL, { y: 1.45, z: 0.6 }); // the frame the bed sits on
  for (const x of [-1.25, 1.25]) parts.box(0.1, 0.5, 6.2, DARK, { x, y: 0.95, z: 0.2 });
  root.add(parts.mesh());
  // The bed hinges at the back, and its front end lifts.
  const bed = new THREE.Group();
  bed.position.set(0, 1.6, 3.1);
  root.add(bed);
  const tray = new PartsBuilder({ bevel: 0.06 });
  tray.box(2.5, 0.15, 5, '#8e918c', { y: 0.08, z: -2.5 });
  for (const x of [-1.2, 1.2]) tray.box(0.12, 1.1, 5, '#8e918c', { x, y: 0.62, z: -2.5 });
  tray.box(2.5, 1.1, 0.12, '#8e918c', { y: 0.62, z: -4.95 });
  tray.box(2.2, 0.7, 4.6, FRESH, { y: 0.55, z: -2.5 }); // the load
  tray.add(new THREE.ConeGeometry(1.1, 0.5, 7), FRESH, { y: 1.1, z: -2.9, sx: 1, sz: 1.9 });
  bed.add(tray.mesh());
  const axles = [-2.65, 1.2, 2.55].map((z, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.64, z);
    const spin = wheelPair(0.64, 0.46, 1.05);
    pivot.add(spin);
    root.add(pivot);
    return { pivot, spin, steers: i === 0 };
  });
  root.traverse(child => {
    if (child.isMesh) child.castShadow = true;
  });
  return {
    root,
    bed,
    axles,
    radius: 0.64,
    length: 7.6,
    hits: [
      [0, -3, 1.15],
      [0, -0.8, 1.15],
      [0, 1.4, 1.15],
      [0, 3.5, 1.15],
    ],
  };
}

// --- The strip ---------------------------------------------------------------------------------

/**
 * A strip of new tarmac on the half of the road on `side`, laid from one end `from` to the other
 * as `show(laid)` says, `laid` metres of it. The ends of the stretch are those of the roadworks,
 * and the strip is draped on the ground a little above it.
 */
function stripOn(side, dir) {
  const cells = Math.ceil(LENGTH / 2);
  const positions = [];
  const colors = [];
  const cell = (p0, p1) => {
    const corner = (p, lat) => {
      const q = OUTER_ROAD.offset(dir > 0 ? A + p : B - p, side * lat);
      return [q.x, terrainHeight(q.x, q.z) + 0.09, q.z];
    };
    const [a, b, c, d] = [corner(p0, STRIP[0]), corner(p0, STRIP[1]), corner(p1, STRIP[1]), corner(p1, STRIP[0])];
    // Wound to face upwards whichever half of the road it is.
    const order = side * dir > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    for (const point of order) {
      positions.push(...point);
      colors.push(FRESH.r, FRESH.g, FRESH.b);
    }
  };
  for (let i = 0; i < cells; i++) cell(i * 2, Math.min(LENGTH, (i + 1) * 2));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const color = new THREE.BufferAttribute(new Float32Array(colors), 3);
  geometry.setAttribute('color', color);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const material = flatMaterial('#ffffff', {
    vertexColors: true,
    side: THREE.DoubleSide,
    name: 'new tarmac',
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  let rolled = 0;
  const laid = { to: 0 };
  return {
    mesh,
    side,
    dir,
    laid,
    /** Shows the strip as far as `p` metres from the end it is laid from. */
    show(p) {
      laid.to = clamp(p, 0, LENGTH);
      geometry.setDrawRange(0, Math.floor(laid.to / 2) * 6);
    },
    /** Takes the colour off the strip as far as `p` metres, where the roller has been over it. */
    roll(p) {
      const cellsRolled = Math.min(cells, Math.floor(p / 2));
      if (cellsRolled <= rolled) return;
      for (let i = rolled * 6; i < cellsRolled * 6; i++) color.setXYZ(i, ROLLED.r, ROLLED.g, ROLLED.b);
      rolled = cellsRolled;
      color.needsUpdate = true;
    },
    reset() {
      rolled = 0;
      for (let i = 0; i < color.count; i++) color.setXYZ(i, FRESH.r, FRESH.g, FRESH.b);
      color.needsUpdate = true;
      this.show(0);
    },
    /** True if (x, z) is on the strip as laid. */
    covers(x, z) {
      const near = OUTER_ROAD.nearest(x, z);
      const across = near.side * side;
      if (across < STRIP[0] - 0.2 || across > STRIP[1] + 0.2) return false;
      const p = dir > 0 ? near.s - A : B - near.s;
      return p >= 0 && p <= laid.to;
    },
  };
}

// --- The cones and the lamps -------------------------------------------------------------------

/** The cones down the middle of the road, and the lamps on their tripods at each end, moved to the half being worked. */
function markers() {
  const cone = new PartsBuilder();
  cone.add(new THREE.ConeGeometry(0.2, 0.7, 8), '#e2672f', { y: 0.35 });
  cone.add(new THREE.CylinderGeometry(0.14, 0.17, 0.12, 8), '#f1ede2', { y: 0.4 });
  cone.box(0.5, 0.05, 0.5, '#e2672f', { y: 0.03 });
  const spots = [];
  for (let s = A - 6; s <= B + 6; s += 6) spots.push(s);
  const cones = new THREE.InstancedMesh(
    cone.geometry(),
    flatMaterial('#ffffff', { vertexColors: true, name: 'cones' }),
    spots.length,
  );
  cones.castShadow = true;
  cones.frustumCulled = false;

  const lamp = new PartsBuilder();
  for (const k of [0, 1, 2]) {
    const a = (k / 3) * Math.PI * 2;
    lamp.beam({ x: Math.cos(a) * 0.45, y: 0, z: Math.sin(a) * 0.45 }, { x: 0, y: 1.5, z: 0 }, 0.06, DARK);
  }
  lamp.box(0.3, 0.3, 0.3, '#e3b23c', { y: 1.6 });
  const head = new PartsBuilder();
  head.box(0.34, 0.2, 0.34, '#fff3ce', { y: 1.85 });
  const lampSpots = [A - ZONE + 2, B + ZONE - 2];
  const posts = new THREE.InstancedMesh(
    lamp.geometry(),
    flatMaterial('#ffffff', { vertexColors: true, name: 'lamp posts' }),
    2,
  );
  const light = new THREE.MeshLambertMaterial({ color: '#fff3ce', emissive: '#ffd88e', emissiveIntensity: 0.2 });
  const glow = new THREE.InstancedMesh(head.geometry(), light, 2);
  posts.frustumCulled = glow.frustumCulled = false;
  const dummy = new THREE.Object3D();
  return {
    meshes: [cones, posts, glow],
    /** Puts them down the middle of the half being worked. */
    set(side) {
      spots.forEach((s, i) => {
        const q = OUTER_ROAD.offset(s, side * 0.8);
        dummy.position.set(q.x, terrainHeight(q.x, q.z), q.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        cones.setMatrixAt(i, dummy.matrix);
      });
      cones.instanceMatrix.needsUpdate = true;
      lampSpots.forEach((s, i) => {
        const q = OUTER_ROAD.offset(s, side * 1);
        dummy.position.set(q.x, terrainHeight(q.x, q.z), q.z);
        dummy.updateMatrix();
        posts.setMatrixAt(i, dummy.matrix);
        glow.setMatrixAt(i, dummy.matrix);
      });
      posts.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true;
    },
    light,
  };
}

export function buildRoadCrew(scene) {
  const machine = paver();
  const lorry = tipper();
  const rolling = roller();
  const marks = markers();
  const strips = [stripOn(framing(0).side, 1), stripOn(framing(1).side, -1)];
  scene.add(machine.root, lorry.root, rolling.root, strips[0].mesh, strips[1].mesh, ...marks.meshes);
  const things = [machine.root, lorry.root, rolling.root];
  /** Circles for the roller, as for the others: [right, z, radius]. */
  const rollerHits = [
    [0, -1.5, 1.15],
    [0, 0.4, 1.15],
    [0, 2.4, 1.15],
  ];

  // Which half of the road is being worked and which way, and where each machine is along it.
  let pass = 0;
  let frame = framing(0);
  /** Working, turning over to the other half, or finished and waiting to start again. */
  let phase = 'work';
  const paving = { p: 0, hopper: 1, speed: 0, held: false };
  const rolled = { p: -9, way: 1, wait: 0, held: false };
  /** The lorry goes by `mode`: wait, reverse, tip, away, turn or run. In the first four it has a place `p` metres along the half of its own `frame`. */
  const wagon = {
    mode: 'wait',
    pass: 0,
    frame,
    p: LENGTH + STAGING,
    wait: 6,
    bed: 0,
    t: 0,
    held: false,
    speed: 0,
    k: 0,
    r: 0,
    turning: false,
    yielding: false,
  };
  /** The turn at the end of the first half: how long it has gone on, and where the machines were when it began. */
  const swing = { t: 0, from: null };
  const poses = { paver: null, roller: null, tipper: null };
  const colliders = [];

  const pose = (root, { x, z, heading }) => {
    const tilt = chassisPose(x, z, heading, drivingHeight);
    root.position.set(x, tilt.height + 0.06, z);
    root.rotation.set(tilt.pitch, heading, tilt.roll, 'YXZ');
  };
  /** The way between two poses with a half turn on the way, as a tracked machine pivots. */
  function blend(a, b, k) {
    let turn = (((b.heading - a.heading) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (turn < 0.5) turn += Math.PI * 2;
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading: a.heading + turn * k };
  }
  const circles = (hits, { x, z, heading }) =>
    hits.map(([right, along, radius]) => ({
      x: x + Math.cos(heading) * right + Math.sin(heading) * along,
      z: z - Math.sin(heading) * right + Math.cos(heading) * along,
      radius,
    }));
  const near = (player, list) =>
    Boolean(player) && list.some(c => Math.hypot(player.x - c.x, player.z - c.z) < c.radius + REACH);

  /** Puts the crew at the beginning of the half `n`, the lorry (which may be on its way) left alone. */
  function start(n) {
    pass = n;
    frame = framing(n);
    phase = 'work';
    Object.assign(paving, { p: 0, hopper: 1, speed: 0 });
    Object.assign(rolled, { p: -9, way: 1, wait: 0 });
    marks.set(frame.side);
  }

  /** The whole job over again from the beginning, on the first half. */
  function begin() {
    start(0);
    Object.assign(wagon, { mode: 'wait', pass: 0, frame, p: LENGTH + STAGING, wait: 6, bed: 0, t: 0, turning: false });
    for (const strip of strips) strip.reset();
  }

  /** The lorry's place by what it is doing. */
  function wagonPose() {
    if (wagon.mode === 'turn') {
      // Round the end of the stretch and out onto the roadside of the half that is to be worked next.
      const [side0, side1] = [wagon.frame.side * SHOULDER, -wagon.frame.side * SHOULDER];
      const where = k =>
        OUTER_ROAD.offset(
          (wagon.frame.dir > 0 ? B : A) + wagon.frame.dir * (STAGING + 18 * Math.sin(Math.PI * k)),
          side0 + (side1 - side0) * smoothstep(k, 0, 1),
        );
      const q = where(wagon.k);
      const [a, b] = [where(Math.max(0, wagon.k - 0.02)), where(Math.min(1, wagon.k + 0.02))];
      return { x: q.x, z: q.z, heading: headingOf(b.x - a.x, b.z - a.z) };
    }
    if (wagon.mode === 'run') {
      // Along the roadside the length of the stretch, to the other end.
      const [dir, side] = [-wagon.frame.dir, -wagon.frame.side];
      const q = OUTER_ROAD.offset((dir < 0 ? B + STAGING : A - STAGING) + dir * wagon.r, side * SHOULDER);
      return { x: q.x, z: q.z, heading: headingOf(q.dx * dir, q.dz * dir) };
    }
    // Waiting at the end it stands on the roadside, and moves in to its own lane as it backs towards the paver.
    const lat = BASE + (SHOULDER - BASE) * smoothstep(wagon.p, LENGTH - 6, LENGTH + STAGING);
    return at(wagon.frame, wagon.p, lat);
  }

  function place() {
    poses.paver = at(frame, paving.p, BASE);
    poses.roller = at(frame, rolled.p, BASE);
    if (phase === 'swap') {
      const next = framing(1);
      poses.paver = blend(swing.from.paver, at(next, 0, BASE), smoothstep(swing.t, 0, 8));
      poses.roller = blend(swing.from.roller, at(next, -9, BASE), smoothstep(swing.t, 2, 12));
    }
    poses.tipper = wagonPose();
    pose(machine.root, poses.paver);
    pose(rolling.root, poses.roller);
    pose(lorry.root, poses.tipper);
  }
  begin();
  place();

  function advance(dt, player) {
    paving.held = near(player, circles(machine.hits, poses.paver));
    rolled.held = near(player, circles(rollerHits, poses.roller));
    wagon.held = near(player, circles(lorry.hits, poses.tipper));
    const strip = strips[pass];

    // The paver goes on while it has something to lay, and stands while it is being tipped into if the car is by the lorry.
    if (phase === 'work') {
      const wants = paving.hopper > 0 && !paving.held && !(wagon.mode === 'tip' && wagon.held);
      paving.speed = damp(paving.speed, wants ? PAVING : 0, 1.5, dt);
      if (paving.speed < 0.02) paving.speed = 0;
      paving.p = Math.min(LENGTH, paving.p + paving.speed * dt);
      paving.hopper = clamp(paving.hopper - (paving.speed * dt) / (HOPPER_LASTS * PAVING), 0, 1);
      strip.show(paving.p >= LENGTH ? LENGTH : paving.p - 2.4);
      if (paving.p >= LENGTH) {
        paving.speed = 0;
        strip.roll(LENGTH);
        if (pass === 0) {
          phase = 'swap';
          swing.t = 0;
          swing.from = { paver: poses.paver, roller: poses.roller };
          wagon.turning = true;
          if (wagon.mode === 'reverse' || wagon.mode === 'tip') wagon.mode = 'away';
        } else {
          phase = 'rest';
          if (wagon.mode === 'reverse' || wagon.mode === 'tip') wagon.mode = 'away';
        }
      }
    }

    // The roller works to and fro over the strip, a good way behind the paver.
    if (phase === 'work') {
      const low = Math.max(0, paving.p - 34);
      const high = Math.max(0, paving.p - 10);
      if (rolled.wait > 0) rolled.wait -= dt;
      else if (high - low <= 6) rolled.p = damp(rolled.p, low - 3, 1, dt);
      else if (!rolled.held) {
        rolled.p = clamp(rolled.p + rolled.way * ROLLING * dt, low, high);
        for (const each of rolling.wheels) turnWheel(each.node, rolled.way * ROLLING * dt, each.radius);
        if (rolled.p >= high || rolled.p <= low) {
          rolled.way = -rolled.way;
          rolled.wait = 1.5;
        }
        strip.roll(rolled.p - 2);
      }
    }

    // The turn over to the other half.
    if (phase === 'swap') {
      if (!paving.held && !rolled.held) swing.t += dt;
      if (swing.t >= 12) start(1);
    }

    // The lorry.
    let travelled = 0;
    const step = dt * (wagon.held ? 0 : 1);
    if (wagon.mode === 'wait') {
      wagon.wait -= dt;
      if (wagon.wait <= 0) {
        if (wagon.turning) {
          // It turns across the road only with the car well away from it.
          if (!player || Math.hypot(player.x - poses.tipper.x, player.z - poses.tipper.z) > CLEAR) {
            Object.assign(wagon, { mode: 'turn', k: 0, yielding: false });
          }
        } else if (wagon.pass === pass && phase === 'work' && paving.hopper < 0.5 && LENGTH - paving.p > 30) {
          wagon.mode = 'reverse';
        }
      }
    } else if (wagon.mode === 'reverse') {
      travelled = -REVERSING * step;
      wagon.p += travelled;
      if (wagon.p <= paving.p + 6.8) {
        wagon.p = paving.p + 6.8;
        Object.assign(wagon, { mode: 'tip', t: 0 });
      }
    } else if (wagon.mode === 'tip') {
      wagon.t += step;
      const [raise, hold, lower] = BEDS;
      wagon.bed = 0.95 * smoothstep(wagon.t, 0, raise) * (1 - smoothstep(wagon.t, raise + hold, raise + hold + lower));
      if (wagon.t > raise * 0.4)
        paving.hopper = clamp(paving.hopper + step / (raise + hold + lower - raise * 0.4), 0, 1);
      wagon.p = paving.p + 6.8;
      if (wagon.t > raise + hold + lower) wagon.mode = 'away';
    } else if (wagon.mode === 'away') {
      travelled = DRIVING * step;
      wagon.p = Math.min(LENGTH + STAGING, wagon.p + travelled);
      if (wagon.p >= LENGTH + STAGING) Object.assign(wagon, { mode: 'wait', wait: wagon.turning ? 1 : 8 });
    } else if (wagon.mode === 'turn') {
      // Turning across the road, it backs out of the way of the car if it comes near, and goes on once the car is well past.
      if (wagon.held) wagon.yielding = true;
      else if (player && Math.hypot(player.x - poses.tipper.x, player.z - poses.tipper.z) > CLEAR / 2)
        wagon.yielding = false;
      const rate = wagon.yielding ? -2.5 : 1;
      travelled = DRIVING * 0.6 * dt * rate;
      wagon.k = clamp(wagon.k + travelled / 34, 0, 1);
      if (wagon.yielding && wagon.k === 0) Object.assign(wagon, { mode: 'wait', wait: 2 });
      if (wagon.k >= 1) Object.assign(wagon, { mode: 'run', r: 0 });
    } else if (wagon.mode === 'run') {
      travelled = DRIVING * step;
      wagon.r += travelled;
      if (wagon.r >= LENGTH + 2 * STAGING) {
        Object.assign(wagon, {
          mode: 'wait',
          pass: 1,
          frame: framing(1),
          p: LENGTH + STAGING,
          wait: 6,
          turning: false,
        });
      }
    }
    if (wagon.mode !== 'tip') wagon.bed = damp(wagon.bed, 0, 3, dt);
    wagon.speed = dt > 0 ? travelled / dt : 0;
  }

  return {
    /** Circles round the machines, for the car to bump into. */
    colliders,
    /** True where the new tarmac lies. */
    tarmacAt(x, z) {
      if (Math.abs(x - middle.x) > 200 || Math.abs(z - middle.z) > 200) return false;
      return strips.some(strip => strip.covers(x, z));
    },
    /** The stretch of road the crew work, and which half of it they have: 1 on the right of the way the road runs, -1 on the left. */
    works: { from: A - ZONE, to: B + ZONE, side: () => frame.side },
    getState: () => ({
      pass,
      phase,
      paver: paving.p,
      hopper: paving.hopper,
      speed: paving.speed,
      roller: rolled.p,
      tipper: wagon.mode,
      tipperAt: wagon.p,
      bed: wagon.bed,
      laid: strips.map(strip => strip.laid.to),
    }),
    /** The machines' places, for tests. */
    poses,
    update(dt, { player = null, night = 0 } = {}) {
      const distance = player ? Math.hypot(player.x - middle.x, player.z - middle.z) : 0;
      const inSight = distance < SIGHT + LENGTH / 2;
      for (const thing of [...things, ...strips.map(strip => strip.mesh), ...marks.meshes]) thing.visible = inSight;
      marks.light.emissiveIntensity = 0.15 + night * 1.6;
      if (!inSight) {
        colliders.length = 0;
        // Done, and nobody anywhere near: the stretch turns back to gravel and the work starts again.
        const clear =
          !player || ends.concat(middle).every(q => Math.hypot(player.x - q.x, player.z - q.z) > OUT_OF_SIGHT);
        if (phase === 'rest' && clear) {
          begin();
          place();
        }
        return;
      }
      advance(dt, player);
      place();
      lorry.bed.rotation.x = wagon.bed;
      // The wheels turn as far as the lorry has gone.
      for (const axle of lorry.axles) turnWheel(axle.spin, wagon.speed * dt, lorry.radius);
      colliders.length = 0;
      colliders.push(
        ...circles(machine.hits, poses.paver),
        ...circles(rollerHits, poses.roller),
        ...circles(lorry.hits, poses.tipper),
      );
    },
  };
}
