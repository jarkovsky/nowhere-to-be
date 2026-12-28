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
import { ride } from '../../core/standing.js';
import { chassisPose } from '../../core/suspension.js';
import { OUTER_ROAD, ROAD_CREW } from '../layout.js';
import { headingOf } from '../path.js';
import { drivingHeight, terrainHeight } from '../terrain.js';
import { PartsBuilder, flatMaterial } from '../build.js';
import { dumpTruck, roller } from './roadworks.js';
import { workMachine } from './workmodels.js';

const YELLOW = '#e3b23c';
/** What the paver is painted, under its yellow roof. */
const GREEN = '#2f8577';
const ORANGE = '#d9752e';
const DARK = '#3b3f3c';
const RUBBER = '#2c302e';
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
/** The same as they turn round at the end of a half: the paver, the roller, and the lorry going forwards and backing off. */
const [PAVER_TURNS, ROLLER_TURNS, TURNING, YIELDING] = [1.05, 2.6, 2.4, 5];
/** How quickly each picks up speed and loses it, in metres a second each second. */
const [CREEPS, PULLS] = [0.9, 1.3];
/** How far the lorry stands ahead of the paver to tip into it: the gate at its tail hangs over the front of the hopper. */
const TIPS_AT = 6.8;
/** How far behind the end of the half the roller waits for the paver to get going. */
const BEHIND = 9;
/** The lorry's way round the end of the stretch, from one roadside to the other: on, half a circle, and back. */
const [ON, ROUND] = [12.6, Math.PI * SHOULDER];
/** How far behind its middle the point between the lorry's back axles is, which never slides sideways. */
const REAR = 1.7;
/** The ground of the road as it is drawn, a little under which the wheels would roll. */
const onRoad = (x, z) => drivingHeight(x, z) + 0.03;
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

// --- Machines. Each faces local -Z. ------------------------------------------------------------

/** The paver: crawler tracks, a hopper at the front that the lorry tips into, and a screed behind that lays the strip. */
export function paver() {
  const model = workMachine('paver', { painted: GREEN });
  if (model) {
    const { root, nodes, parts } = model;
    return { root, parts, load: nodes.load, length: 5.3, hits: [-1.75, 0, 1.75].map(z => [0, z, 1.15]) };
  }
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

/**
 * The tipper lorry, the roadworks' own three-axle one in `paint`: its body, the bed that lifts to
 * empty it, by up to `tip`, with a load of `fill` in, and the wheels that turn.
 */
export function tipper({ paint = ORANGE, fill = FRESH } = {}) {
  const { root, bed, wheels, parts } = dumpTruck({ paint, fill });
  return {
    root,
    bed,
    parts,
    wheels,
    pivot: REAR,
    tip: 0.87,
    // Each wheel steers and rolls about its own middle.
    axles: wheels.map(({ node, steers }) => ({ pivot: node, spin: node, steers })),
    radius: wheels[0].radius,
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
  // The roller changes it as it goes, so it is not let go of once it is drawn (see letGoOfShades in build.js).
  color.setUsage(THREE.DynamicDrawUsage);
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
  /** The cell that ends at the paver, whose far edge is drawn in to where the strip has got to. */
  let short = -1;
  const whole = positions.slice();
  const { position } = geometry.attributes;
  position.setUsage(THREE.DynamicDrawUsage);
  /** Which corners of a cell are its far ones, and which near one each lies beyond. */
  const ends = side * dir > 0 ? { 2: 1, 4: 1, 5: 0 } : { 1: 2, 4: 0, 5: 2 };
  const endAt = (i, k) => {
    for (const [far, near] of Object.entries(ends)) {
      const [f, n] = [(i * 6 + Number(far)) * 3, (i * 6 + near) * 3];
      position.setXYZ(i * 6 + Number(far), ...[0, 1, 2].map(c => whole[n + c] + (whole[f + c] - whole[n + c]) * k));
    }
    position.needsUpdate = true;
  };
  return {
    mesh,
    side,
    dir,
    laid,
    /** Shows the strip as far as `p` metres from the end it is laid from. */
    show(p) {
      laid.to = clamp(p, 0, LENGTH);
      const last = Math.floor(laid.to / 2);
      if (short >= 0 && short !== last) endAt(short, 1);
      short = last < cells ? last : -1;
      const part = laid.to / 2 - last;
      if (short >= 0) endAt(short, part);
      geometry.setDrawRange(0, (last + (part > 0.01 ? 1 : 0)) * 6);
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
  // Out past where the lorry turns round.
  const lampSpots = [A - ZONE - 3, B + ZONE + 3];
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
  const rolled = { p: -BEHIND, way: 1, wait: 0, speed: 0, held: false };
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
  /** The turn at the end of the first half: how far each has gone on its way round, and how far it has to go. */
  const swing = { paver: { at: 0, speed: 0 }, roller: { at: 0, speed: 0, from: 0 } };
  const poses = { paver: null, roller: null, tipper: null };
  const colliders = [];

  const pose = (root, { x, z, heading }) => {
    const tilt = chassisPose(x, z, heading, drivingHeight);
    root.position.set(x, tilt.height + 0.06, z);
    root.rotation.set(tilt.pitch, heading, tilt.roll, 'YXZ');
  };
  /** A place on a way that is given as `along(p)`, facing the way it goes there. */
  const faced = (along, p) => {
    const [q, a, b] = [along(p), along(p - 0.25), along(p + 0.25)];
    return { x: q.x, z: q.z, heading: headingOf(b.x - a.x, b.z - a.z) };
  };
  /**
   * On the half of `frame` past `turn` metres along it: half a circle over the middle of the road, and
   * then back along the other half. A machine on tracks, or on two axles that steer, follows its middle.
   */
  const about = (frame, turn) => p => {
    const a = (p - turn) / BASE;
    if (a <= 0) return at(frame, p, BASE);
    if (a >= Math.PI) return at(frame, turn - (p - turn - Math.PI * BASE), -BASE);
    return at(frame, turn + BASE * Math.sin(a), BASE * Math.cos(a));
  };
  /** The lorry's way `k` metres round the end of the stretch from where it waits, on the roadside. */
  const round = frame => k => {
    const end = LENGTH + STAGING + ON;
    if (k <= ON) return at(frame, LENGTH + STAGING + k, SHOULDER);
    if (k >= ON + ROUND) return at(frame, end - (k - ON - ROUND), -SHOULDER);
    const a = (k - ON) / SHOULDER;
    return at(frame, end + SHOULDER * Math.sin(a), SHOULDER * Math.cos(a));
  };
  /** The speed of something with `left` metres to go before it has to stop, `dt` after it went at `speed`. */
  const glide = (speed, left, most, pull, dt) => {
    const wanted = Math.min(most, Math.max(0.04, Math.sqrt(2 * pull * Math.max(0, left))));
    return speed > wanted ? Math.max(wanted, speed - pull * 1.6 * dt) : Math.min(wanted, speed + pull * dt);
  };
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
    Object.assign(rolled, { p: -BEHIND, way: 1, wait: 0, speed: 0 });
    marks.set(frame.side);
  }

  /** The whole job over again from the beginning, on the first half. */
  function begin() {
    start(0);
    Object.assign(wagon, {
      mode: 'wait',
      pass: 0,
      frame,
      p: LENGTH + STAGING,
      wait: 6,
      bed: 0,
      t: 0,
      speed: 0,
      turning: false,
    });
    for (const strip of strips) strip.reset();
  }

  /** Where the lorry's back axles are and which way they face, by what it is doing. */
  function wagonAxles() {
    // Round the end of the stretch and out onto the roadside of the half that is to be worked next.
    if (wagon.mode === 'turn') return faced(round(wagon.frame), wagon.k - REAR);
    // Along the roadside the length of the stretch, to the other end.
    if (wagon.mode === 'run') return faced(r => at(wagon.frame, LENGTH + STAGING - r, -SHOULDER), wagon.r - REAR);
    // Waiting at the end it stands on the roadside, and moves in to its own lane as it backs towards the paver.
    const lane = p => at(wagon.frame, p, BASE + (SHOULDER - BASE) * smoothstep(p, LENGTH - 14, LENGTH + STAGING - 2));
    return faced(lane, wagon.p - REAR);
  }

  function place(dt) {
    poses.paver = at(frame, paving.p, BASE);
    poses.roller = at(frame, rolled.p, BASE);
    if (phase === 'swap') {
      poses.paver = faced(about(frame, LENGTH), LENGTH + swing.paver.at);
      poses.roller = faced(about(frame, LENGTH + BEHIND), swing.roller.from + swing.roller.at);
    }
    const axles = wagonAxles();
    const [sin, cos] = [Math.sin(axles.heading), Math.cos(axles.heading)];
    poses.tipper = { x: axles.x - sin * REAR, z: axles.z - cos * REAR, heading: axles.heading };
    pose(machine.root, poses.paver);
    ride(rolling, poses.roller, onRoad, dt);
    ride(lorry, axles, onRoad, dt);
    if (machine.load) machine.load.scale.y = 0.3 + 0.7 * paving.hopper;
  }
  begin();
  place(0);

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
        const pace = paving.speed;
        paving.speed = 0;
        strip.roll(LENGTH);
        if (pass === 0) {
          phase = 'swap';
          swing.paver = { at: 0, speed: pace };
          swing.roller = { at: 0, speed: rolled.speed * rolled.way, from: rolled.p };
          wagon.turning = true;
          if (wagon.mode === 'reverse' || wagon.mode === 'tip') wagon.mode = 'away';
        } else {
          phase = 'rest';
          if (wagon.mode === 'reverse' || wagon.mode === 'tip') wagon.mode = 'away';
        }
      }
    }

    // The roller works to and fro over the strip, a good way behind the paver, and is close behind it by the end of the half.
    if (phase === 'work') {
      const low = Math.max(-BEHIND, paving.p - 34);
      const high = Math.max(-BEHIND, paving.p - 10);
      const nearly = LENGTH - paving.p < 24;
      if (rolled.held) rolled.speed = Math.max(0, rolled.speed - 3 * dt);
      else if (rolled.wait > 0) rolled.wait -= dt;
      else if (rolled.speed > 0 || high - low > 6) {
        const left = rolled.way > 0 ? high - rolled.p : rolled.p - low;
        rolled.speed = glide(rolled.speed, left, ROLLING, CREEPS, dt);
        if (left < 0.05) {
          rolled.speed = 0;
          rolled.wait = 1.5;
          if (rolled.way < 0 || !nearly) rolled.way = -rolled.way;
        }
      }
      rolled.p += rolled.way * rolled.speed * dt;
      strip.roll(rolled.p - 2);
    }

    // The turn over to the other half: the paver round the middle of the road, and the roller after it.
    if (phase === 'swap') {
      const [first, second] = [swing.paver, swing.roller];
      const [one, two] = [Math.PI * BASE, LENGTH + BEHIND + Math.PI * BASE - second.from];
      first.speed = paving.held ? 0 : glide(first.speed, one - first.at, PAVER_TURNS, CREEPS, dt);
      first.at = Math.min(one, first.at + first.speed * dt);
      // It waits until the paver is out of its lane.
      const waits = rolled.held || (first.at < one * 0.4 && second.from + second.at > LENGTH - 9);
      second.speed = waits
        ? Math.max(0, second.speed - 3 * dt)
        : glide(second.speed, two - second.at, ROLLER_TURNS, CREEPS, dt);
      second.at = Math.min(two, second.at + second.speed * dt);
      if (one - first.at < 0.002 && two - second.at < 0.002) start(1);
    }
    // The lorry. It is held while the car is near, and stops within a metre or so.
    /** Goes on towards a place `left` metres off, at up to `most`, forwards or (`way` -1) backwards. */
    const go = (left, most, way = 1) => {
      const speed = wagon.speed * way;
      wagon.speed = way * (wagon.held ? Math.max(0, speed - 3 * dt) : glide(speed, left, most, PULLS, dt));
      return wagon.speed * dt;
    };
    if (wagon.mode === 'wait') {
      wagon.speed = 0;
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
      // It comes to a stand a little ahead of the paver, which then pushes it along.
      const left = wagon.p - (paving.p + TIPS_AT + 0.6);
      wagon.p += go(left, REVERSING, -1);
      if (left < 0.06) Object.assign(wagon, { mode: 'tip', t: 0 });
    } else if (wagon.mode === 'tip') {
      if (!wagon.held) wagon.t += dt;
      const [raise, hold, lower] = BEDS;
      wagon.bed =
        lorry.tip * smoothstep(wagon.t, 0, raise) * (1 - smoothstep(wagon.t, raise + hold, raise + hold + lower));
      if (wagon.t > raise * 0.4 && !wagon.held)
        paving.hopper = clamp(paving.hopper + dt / (raise + hold + lower - raise * 0.4), 0, 1);
      const pushed = wagon.p - paving.p < TIPS_AT + 0.55 ? paving.speed : 0;
      wagon.speed = clamp(pushed, wagon.speed - PULLS * dt, wagon.speed + PULLS * dt);
      wagon.p = Math.max(wagon.p + wagon.speed * dt, paving.p + TIPS_AT);
      if (wagon.t > raise + hold + lower) wagon.mode = 'away';
    } else if (wagon.mode === 'away') {
      // It lets its bed down first, if it was called away with it up.
      if (wagon.bed > 0.05) wagon.speed = Math.max(0, wagon.speed - PULLS * dt);
      wagon.p += wagon.bed > 0.05 ? wagon.speed * dt : go(LENGTH + STAGING - wagon.p, DRIVING);
      if (LENGTH + STAGING - wagon.p < 0.01)
        Object.assign(wagon, { mode: 'wait', p: LENGTH + STAGING, wait: wagon.turning ? 1 : 8 });
    } else if (wagon.mode === 'turn') {
      // Turning across the road, it backs out of the way of the car if it comes near, and goes on once the car is well past.
      if (wagon.held) wagon.yielding = true;
      else if (player && Math.hypot(player.x - poses.tipper.x, player.z - poses.tipper.z) > CLEAR / 2)
        wagon.yielding = false;
      const wanted = wagon.yielding ? -Math.min(YIELDING, Math.sqrt(6 * wagon.k)) : TURNING;
      const pull = (wagon.yielding ? 5 : PULLS) * dt;
      wagon.speed = clamp(wanted, wagon.speed - pull, wagon.speed + pull);
      wagon.k = Math.max(0, wagon.k + wagon.speed * dt);
      if (wagon.yielding && wagon.k < 0.02) Object.assign(wagon, { mode: 'wait', wait: 2 });
      if (wagon.k >= 2 * ON + ROUND) Object.assign(wagon, { mode: 'run', r: wagon.k - 2 * ON - ROUND });
    } else if (wagon.mode === 'run') {
      const far = LENGTH + 2 * STAGING;
      wagon.r += go(far - wagon.r, DRIVING);
      if (far - wagon.r < 0.01) {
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
    if (wagon.mode !== 'tip') wagon.bed = Math.max(0, wagon.bed - 0.3 * dt);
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
    /** What moves here, and what stands still, for the check that machines move as they do (see dev/motion.js). */
    machines: [
      { name: 'paver', root: machine.root, parts: machine.parts, speed: 1.2, turn: 0.6, pull: 1.5 },
      { name: 'roller', root: rolling.root, parts: rolling.parts, speed: 2.8, turn: 1.1, pull: 3.2 },
      { name: 'lorry', root: lorry.root, parts: lorry.parts, pivot: REAR, speed: 5, turn: 1, pull: 5 },
    ],
    statics: marks.meshes.map(object => ({ name: 'cones and lamps', object })),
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
          place(0);
        }
        return;
      }
      advance(dt, player);
      place(dt);
      lorry.bed.rotation.x = wagon.bed;
      colliders.length = 0;
      colliders.push(
        ...circles(machine.hits, poses.paver),
        ...circles(rollerHits, poses.roller),
        ...circles(lorry.hits, poses.tipper),
      );
    },
  };
}
