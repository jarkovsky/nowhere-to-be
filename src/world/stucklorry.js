// Big lorries stuck nose first in deep snow beside a road, with their hazard lights blinking and
// their drivers waiting by them with a shovel, and the player's car pulling them out. What
// happens is worked out in core/stucklorry.js; this builds the lorry, its driver, the drift and
// the rope, and moves them. Each spot in STUCK_LORRIES (layout.js) has a lorry of its own, there
// from the start, apart from the travellers who need help now and then (see stranded.js).
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  LORRY,
  createStuckLorry,
  driftDepth,
  lorryCircles,
  stepStuckLorry,
  strandAgain,
  towEye,
  waiting,
} from '../core/stucklorry.js';
import { createRandom, smoothstep } from '../core/math.js';
import { createSteering, steer } from '../core/steering.js';
import { chassisPose } from '../core/suspension.js';
import { fileOf, satinMaterial } from '../vehicles/modelled.js';
import { PartsBuilder } from './build.js';
import { createCrowd, striding, waving } from './landmarks/crowd.js';
import { drawModel } from './landmarks/onemodel.js';
import { axlesOf } from './landmarks/workvehicles.js';
import { STUCK_LORRIES } from './layout.js';
import { bodyOf, createRope } from './mudhole.js';
import { createPath } from './path.js';
import { lookFrom } from './people.js';
import { glowTexture } from './stranded.js';
import { drivingHeight, terrainHeight } from './terrain.js';

const RED = '#b5493b';
const CANVAS = '#6f7b5c';
const STRAP = '#4a5240';
const SNOW = '#eef5ff';
const SNOW_SHADE = '#d6e2f4';
const HOLLOW = '#b3c6e8';
const ORANGE = '#ff9a1f';
/** How far it is sunk in the drift, and tipped nose down and over towards it, at the deepest. */
const SINK = 0.36;
const NOSE = 0.035;
const LEAN = 0.05;
/** How high the hook on the car is. */
const HOOK_HEIGHT = 0.55;
/** How fast the hazard lights blink, per second, as the other travellers' do. */
const BLINK = 0.7;
/** Further than this from the player, it isn't drawn. */
const DRAW_DISTANCE = 480;
/** How far behind the car the friends keep while it pulls, beyond the car itself. */
const KEEP_BACK = 24;
/** The lane it drives off in. */
const LANE = 2.3;

const facing = heading => ({ x: -Math.sin(heading), z: -Math.cos(heading) });

/** How far back the model is moved to stand with the hook on its tail at the lorry's tow eye. */
const BACK = 0.42;
/** From how far off the lorry is drawn as its far shape. */
const FAR = 90;

/** `geometry`, coloured by its corners, with one normal at each point of it, so that it is lit as round. */
function rounded(geometry) {
  for (const name of ['normal', 'uv']) geometry.deleteAttribute(name);
  const smooth = mergeVertices(geometry, 1e-3);
  smooth.computeVertexNormals();
  const out = smooth.toNonIndexed();
  // It keeps those normals when it is added to others, as the parts of a model do.
  out.userData.shade = new Float32Array(out.attributes.position.count).fill(1);
  return out;
}

/**
 * A rounded lump `w` wide, `h` high and `l` long with its middle at the origin, its edges rounded
 * by `round`, uneven by up to `rough` and lower at its edges by the share `thin`: a load under a tarpaulin, or snow lying on something.
 */
function lump(w, h, l, round, rough = 0, thin = 0) {
  const across = side => Math.max(3, Math.min(12, Math.round(side / 0.35)));
  const geometry = new THREE.BoxGeometry(w, h, l, across(w), 3, across(l));
  const { position } = geometry.attributes;
  const inner = new THREE.Vector3(w / 2 - round, h / 2 - round, l / 2 - round);
  const [p, core] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    core.copy(p).clamp(inner.clone().negate(), inner);
    const out = p.clone().sub(core).normalize();
    const swell = rough * (Math.sin(p.x * 3.1 + p.z * 1.3) + Math.sin(p.z * 2.3 - p.x * 1.1 + 1)) * 0.5;
    p.copy(core).addScaledVector(out, round);
    p.y += swell * Math.max(0, p.y / (h / 2));
    // Snow is thickest in the middle and thins away to its edges.
    if (p.y > 0) p.y *= 1 - thin * Math.min(1, Math.abs(p.x / (w / 2)) ** 4 + Math.abs(p.z / (l / 2)) ** 6);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(position.count * 3).fill(1), 3));
  return rounded(geometry);
}

/** What is on the lorry, in its own frame: its load under a tarpaulin, strapped down, and the snow lying on it. */
function burden() {
  const load = new PartsBuilder();
  load.add(lump(2.36, 1.5, 4.86, 0.22, 0.05), CANVAS, { y: 2.42, z: 1.28 });
  const straps = new PartsBuilder();
  for (const z of [-0.5, 1.28, 3.06]) straps.add(lump(2.44, 1.56, 0.07, 0.03), STRAP, { y: 2.42, z });
  const snow = new PartsBuilder();
  snow.add(lump(2.4, 0.62, 4.9, 0.24, 0.1, 0.7), SNOW, { y: 3.08, z: 1.28 });
  snow.add(lump(2.3, 0.54, 1.42, 0.2, 0.07, 0.75), SNOW, { y: 2.84, z: -2.74 });
  // On the shelf of the bumper, and on the boards round the load.
  snow.add(lump(2.2, 0.14, 0.24, 0.06, 0.02), SNOW, { y: 1.4, z: -4.08 });
  return { load, straps, snow };
}

/**
 * The lorry, facing -Z with its middle at the origin and its wheels on y = 0: the three-axle lorry
 * in red with its load under a green tarpaulin on its bed, and snow on its roof and on the load.
 * Its `body`, `wheels`, headlamps (`lamps`), `hazard` lamps and the snow round its wheels (`clods`)
 * are parts of their own; `eye` is how high its tow eye is, and `layout` where its wheels are.
 */
export function buildStuckLorry() {
  const found = fileOf('sixwheeler');
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.z = BACK;
  root.add(body);
  const { load, straps, snow } = burden();
  // Drawn with the model, near to and far off, as nodes of its own.
  const own = (name, parts) => ({ name, geometry: parts.geometry(), modelMatrix: new THREE.Matrix4() });
  const laid = [own('load', load), own('snow', snow)];
  const all = {
    parts: [
      ...found.parts.filter(
        ({ name }) => name !== 'lamp.head' && (!name.startsWith('wheel') || name === 'wheel.spare'),
      ),
      ...laid,
      own('straps', straps),
    ],
    far: [...found.far, ...laid],
  };
  const lamps = new THREE.MeshLambertMaterial({ color: '#fff3ce', emissive: '#ffd88e', emissiveIntensity: 0 });
  const head = found.node('lamp.head');
  const glass = new THREE.Mesh(head.geometry, lamps);
  glass.applyMatrix4(head.modelMatrix);
  const axles = axlesOf(found, { steers: true });
  for (const { pivot } of axles) pivot.position.z += BACK;
  body.add(
    drawModel(all, {
      paint: ({ name }) => (/^(far\.)?painted$/.test(name) ? RED : null),
      also: [glass],
      far: FAR,
    }),
  );
  // The hazard lamps: at the corners, along the cab's sides, and high on the load, where they show over a drift.
  const hazard = new THREE.MeshLambertMaterial({ color: '#c9761a', emissive: ORANGE, emissiveIntensity: 0 });
  const amber = new PartsBuilder({ bevel: 0.02 });
  for (const side of [-1, 1]) {
    amber.box(0.24, 0.13, 0.08, ORANGE, { x: side * 0.94, y: 1.2, z: -4.2 });
    amber.box(0.2, 0.13, 0.08, ORANGE, { x: side * 1.0, y: 1.32, z: 3.88 });
    amber.box(0.05, 0.13, 0.2, ORANGE, { x: side * 1.24, y: 2.74, z: -2.5 });
    amber.box(0.2, 0.15, 0.06, ORANGE, { x: side * 0.86, y: 2.86, z: 3.72 });
  }
  for (const x of [-0.75, -0.25, 0.25, 0.75]) amber.box(0.16, 0.08, 0.08, ORANGE, { x, y: 2.79, z: -3.6 });
  body.add(amber.mesh({ material: hazard }));
  root.add(...axles.map(({ pivot }) => pivot));
  // Snow heaped against its wheels, which falls away as it comes out of the drift.
  const heaps = new PartsBuilder();
  for (const side of [-1, 1]) {
    for (const { pivot } of axles.filter(axle => !axle.steers || Math.sign(axle.pivot.position.x) === side)) {
      const { z } = pivot.position;
      heaps.add(lump(0.7, 0.62, 1.4, 0.28, 0.08), SNOW, { x: side * 1.2, y: 0.24, z: z - 0.15 });
      heaps.add(lump(0.6, 0.42, 0.8, 0.2, 0.05), SNOW_SHADE, { x: side * 1.3, y: 0.16, z: z - 0.9, ry: 0.4 * side });
    }
  }
  const clods = heaps.mesh({ material: satinMaterial });
  root.add(clods);
  const wheels = axles.map(({ pivot, mesh, steers }) => ({ pivot, spin: mesh, front: steers }));
  const at = axles.map(({ pivot }) => pivot.position.z);
  const [front, rear] = [at[0], (at.at(-1) + at.at(-2)) / 2];
  const { x: track } = axles[0].pivot.position;
  return {
    root,
    body,
    wheels,
    lamps,
    hazard,
    clods,
    steering: createSteering(rear - front),
    radius: axles[0].radius,
    eye: found.node('hitch').modelPosition.y,
    layout: { track: Math.abs(track) * 2, front, rear },
  };
}

/** How the driver holds the shovel stood in the snow before him: the turns of the arm it is in. */
const ON_SHOVEL = { armL: { rx: -0.62, rz: -0.2 }, foreL: { rx: -1.02, rz: 0.1, twist: -0.6 } };

/**
 * The lorry's driver in a warm coat, a woolly hat, gloves and boots: a crowd of one (see
 * landmarks/crowd.js), who walks on his own legs and waves, and the shovel he holds, its handle at
 * the origin, which goes where his hand is.
 */
function buildDriver() {
  const shovel = new PartsBuilder({ bevel: 0.02 })
    .box(0.05, 1.05, 0.05, '#8a6a44', { y: -0.52 })
    .box(0.18, 0.05, 0.05, '#8a6a44', { y: 0.01 })
    .box(0.3, 0.36, 0.04, '#7d8a8e', { y: -0.98, z: 0.02, rx: -0.15 })
    .box(0.3, 0.05, 0.12, SNOW, { y: -0.79, z: 0.04 });
  const crowd = createCrowd(
    [
      lookFrom({
        jacket: '#c7832f',
        trousers: '#3a4250',
        headgear: 'beanie',
        hat: '#2f5a8a',
        gloves: '#3a3632',
        boots: '#3a3027',
        beard: true,
      }),
    ],
    { others: [shovel.geometry()] },
  );
  // He walks about the lorry: drawn whenever he is shown, wherever that is.
  crowd.mesh.frustumCulled = false;
  return { root: crowd.mesh, crowd, wave: 0 };
}

/**
 * A drift of snow round the front of the lorry where it is stuck, and up against its sides: a
 * lumpy mound laid on the ground, white on top and blue in its hollows. Built where it stands.
 */
function buildDrift(spot, seed) {
  const random = createRandom(seed);
  const parts = new PartsBuilder();
  const f = facing(spot.heading);
  const right = { x: -f.z, z: f.x };
  const top = new THREE.Color(SNOW);
  const low = new THREE.Color(HOLLOW);
  const mounds = [
    // [along (ahead of the middle), across, half length, half width, height]
    [3.2, 0, 2.4, 2.1, 1.2],
    [1.0, -0.2, 1.8, 1.95, 0.75],
    [-2.3, 0.1, 1.3, 1.75, 0.45],
  ];
  const positions = [];
  const colors = [];
  for (const [along, across, length, width, height] of mounds) {
    const dome = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed();
    const corners = dome.attributes.position;
    const bumps = Array.from({ length: 6 }, () => random() * Math.PI * 2);
    for (let i = 0; i < corners.count; i++) {
      const [lx, ly, lz] = [corners.getX(i), corners.getY(i), corners.getZ(i)];
      const turn = Math.atan2(lz, lx);
      const swell = 1 + 0.12 * Math.sin(3 * turn + bumps[0]) + 0.07 * Math.sin(5 * turn + bumps[1]);
      const a = along - lz * length * swell;
      const c = across + lx * width * swell;
      const x = spot.x + f.x * a + right.x * c;
      const z = spot.z + f.z * a + right.z * c;
      const y = terrainHeight(x, z) - 0.12 + ly * height * (0.92 + 0.08 * Math.sin(2 * turn + bumps[2]));
      positions.push(x, y, z);
      const tint = low.clone().lerp(top, smoothstep(ly, 0.15, 0.75));
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  parts.add(rounded(geometry), null);
  return parts.mesh({ castShadow: false });
}

/** The distance from (x, z) to the lorry standing at `pose`, outside its body. */
function clearOf(pose, x, z) {
  const f = facing(pose.heading);
  const dx = x - pose.x;
  const dz = z - pose.z;
  const along = Math.max(-LORRY.half, Math.min(LORRY.half, dx * f.x + dz * f.z));
  return Math.hypot(dx - f.x * along, dz - f.z * along) - LORRY.side;
}

/**
 * Where the driver stands while the lorry waits: beside the cab on its left, by the door,
 * turned a little towards the road. Returns { x, z, heading } with the heading as a turn of a
 * figure that faces +Z.
 */
function standOf(spot, path) {
  const f = facing(spot.heading);
  const left = { x: f.z, z: -f.x };
  const x = spot.x + f.x * 1.4 + left.x * (LORRY.side + 0.8);
  const z = spot.z + f.z * 1.4 + left.z * (LORRY.side + 0.8);
  const road = path.nearest(x, z).sample;
  const toward = Math.hypot(road.x - x, road.z - z) || 1;
  const [lx, lz] = [((road.x - x) / toward) * 0.6 + left.x * 0.4, ((road.z - z) / toward) * 0.6 + left.z * 0.4];
  return { x, z, heading: Math.atan2(lx, lz) };
}

/**
 * Where the driver steps to while the lorry is pulled out along `way`: the nearest spot to where
 * he stands that is well clear of every pose the lorry takes on the way, and of the road, and
 * that he can walk to without going round the lorry.
 */
function asideOf(spot, path, stand, way) {
  let best = null;
  for (let a = -12; a <= 12; a += 1) {
    for (let c = -12; c <= 12; c += 1) {
      const x = stand.x + a;
      const z = stand.z + c;
      const distance = Math.hypot(a, c);
      if (best && distance >= best.distance) continue;
      if (path.nearest(x, z).distance < 9) continue;
      if (way.poses.some(pose => clearOf(pose, x, z) < 2.2)) continue;
      // The walk there keeps clear of the lorry as it starts to come out.
      let clear = true;
      for (let t = 0; t <= 1 && clear; t += 0.1) {
        const [wx, wz] = [stand.x + a * t, stand.z + c * t];
        const early = way.poses.slice(0, Math.ceil(way.poses.length * 0.25));
        if (early.some(pose => clearOf(pose, wx, wz) < 0.4)) clear = false;
      }
      if (clear) best = { x, z, distance };
    }
  }
  return best ?? { x: stand.x, z: stand.z };
}

/** The way a lorry out on the road drives off: on along it the way it faces, in the lane for that way. */
function routeOff(path, lorry) {
  const near = path.nearest(lorry.x, lorry.z);
  const f = facing(lorry.heading);
  const way = Math.sign(f.x * near.sample.dx + f.z * near.sample.dz) || 1;
  const points = [];
  for (let k = 0; k <= 400; k++) {
    const s = near.s + way * k * 3;
    if (!path.closed && (s < 0 || s > path.length)) break;
    const side = near.side + (way * LANE - near.side) * Math.min(1, k / 6);
    const p = path.offset(s, side);
    points.push([p.x, p.z]);
  }
  return createPath(points);
}

/** Where the rope goes on the car: the middle of its back, or the end of its trailer. */
function hookOf(state, body) {
  const { trailer } = body;
  if (trailer) {
    const back = facing(trailer.heading);
    return { x: trailer.x - back.x * trailer.length, z: trailer.z - back.z * trailer.length };
  }
  const f = facing(state.heading);
  return { x: state.x - f.x * body.rear, z: state.z - f.z * body.rear };
}

/**
 * `onToot(x, z)` plays the lorry's air horn. The car's rope point and size come from
 * `update`'s arguments, as the stranded travellers' do.
 */
export function createStuckLorries(scene, { onToot, spots = STUCK_LORRIES } = {}) {
  const texture = glowTexture();
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const colliders = [];
  const points = [];

  const lorries = spots.map((spot, index) => {
    const stand = standOf(spot, spot.path);
    const asides = {};
    const logic = createStuckLorry({
      spot,
      path: spot.path,
      driver: stand,
      aside: (way, sign) => (asides[sign] ??= asideOf(spot, spot.path, stand, way)),
      route: lorry => routeOff(spot.path, lorry),
    });
    const model = buildStuckLorry();
    const driver = buildDriver();
    const drift = buildDrift(spot, 4100 + index * 17);
    drift.receiveShadow = true;
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        transparent: true,
        opacity: 0,
      }),
    );
    const rope = createRope(scene, '#f2b233', 0.15);
    scene.add(model.root, driver.root, drift, glow);
    const mark = { shown: true, x: spot.x, z: spot.z };
    return { spot, logic, model, driver, drift, glow, rope, mark, clock: index * 0.37, near: false, sunk: 1 };
  });

  /** Puts the lorry where it is: sunk in the drift and leaning while it is stuck, rocking while it is pulled. */
  function place(entry, dt, player, night) {
    const { logic: l, model, spot } = entry;
    const distance = Math.hypot(l.x - player.x, l.z - player.z);
    const shown = l.phase !== 'gone' && distance < DRAW_DISTANCE;
    entry.near = shown;
    model.root.visible = shown;
    entry.driver.root.visible = shown && !l.driver.aboard;
    // The drift stays where it is stuck, and sinks away once it has gone.
    entry.sunk = l.phase === 'gone' ? Math.max(0.02, entry.sunk - dt / 25) : Math.min(1, entry.sunk + dt / 2);
    entry.drift.visible = Math.hypot(spot.x - player.x, spot.z - player.z) < DRAW_DISTANCE && entry.sunk > 0.03;
    entry.drift.position.y = -(1 - entry.sunk) * 1.4;
    if (!shown) return distance;
    const depth = driftDepth(l);
    const pose = chassisPose(l.x, l.z, l.heading, drivingHeight, model.layout);
    // It rocks at the rope: hard while it is still held fast, gently once it creeps.
    const rock =
      l.phase === 'hooked' ? l.effort * (l.free ? 0.012 : 0.03) * Math.sin(entry.clock * (l.free ? 4.5 : 7)) : 0;
    // Leaning over to the side away from the road, the way it slid in.
    const f = facing(l.heading);
    const road = spot.path.nearest(l.x, l.z).sample;
    const away = Math.sign((l.x - road.x) * -f.z + (l.z - road.z) * f.x) || 1;
    const lean = -away * LEAN * depth;
    model.root.position.set(l.x, pose.height + 0.06 - SINK * depth, l.z);
    model.root.rotation.set(pose.pitch - NOSE * depth + rock, l.heading, pose.roll + lean, 'YXZ');
    model.clods.visible = depth > 0.02;
    model.clods.scale.y = Math.max(0.02, depth);
    const angle = l.phase === 'leaving' || l.phase === 'hooked' ? steer(model.steering, l.heading, l.speed, dt) : 0;
    for (const wheel of model.wheels) {
      if (wheel.front) wheel.pivot.rotation.y = angle;
      wheel.spin.rotation.x -= (l.speed * dt) / model.radius;
    }
    // Its headlamps are on after dark once it drives.
    const driving = l.phase === 'leaving';
    model.lamps.emissiveIntensity = driving ? 0.2 + night * 1.4 : 0;
    return distance;
  }

  const stood = new THREE.Matrix4();
  const turned = new THREE.Quaternion();
  const where = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const ONE = new THREE.Vector3(1, 1, 1);

  function placeDriver(entry, dt, player = null) {
    const { logic: l, driver } = entry;
    const d = l.driver;
    if (!driver.root.visible) return;
    const { crowd } = driver;
    // He waves now and then while he waits, the more often as the car comes near, and to say
    // thank you once it is out.
    const cheer = l.phase === 'out';
    const now = entry.clock % (entry.close ? 4 : 9) < 2.2;
    const hailing = cheer || (l.phase === 'stuck' && !d.walking && now);
    driver.wave += ((hailing ? 1 : 0) - driver.wave) * Math.min(1, dt * 4);
    turned.setFromAxisAngle(UP, d.heading);
    stood.compose(where.set(d.x, terrainHeight(d.x, d.z) + d.climb * 0.55, d.z), turned, ONE);
    // Walking, he carries the shovel; standing, it is stood in the snow before him with a hand on it.
    crowd.put(
      0,
      stood,
      () =>
        d.walking ? striding(crowd.people[0], entry.clock * 7) : { ...waving(driver.wave, entry.clock), ...ON_SHOVEL },
      player,
    );
    if (crowd.people[0].measures) {
      where.fromArray(crowd.people[0].hands.foreL).applyMatrix4(crowd.limb(0, 'foreL'));
      crowd.rig.set(crowd.first, stood.compose(where, turned, ONE));
    } else crowd.rig.hide(crowd.first);
    crowd.flush();
  }

  function placeLights(entry, distance) {
    const { logic: l, model, glow } = entry;
    glow.visible = false;
    if (!entry.near) return;
    // The hazard lights blink slowly while it waits, and flash twice to say thank you.
    const phase = (entry.clock * BLINK) % 1;
    const slow = THREE.MathUtils.smoothstep(Math.sin(phase * Math.PI * 2), -0.25, 0.4);
    const flash = l.phase === 'out' ? (l.wait % 1 < 0.5 ? 1 : 0) : 0;
    const level = waiting(l) ? slow : l.phase === 'out' ? flash : 0;
    model.hazard.emissiveIntensity = 0.1 + level * 2.2;
    if (waiting(l) || l.phase === 'out') {
      // A soft glow over them shows from afar; close by, the lamps themselves are enough.
      glow.visible = true;
      glow.position.set(l.x, model.root.position.y + 3.7, l.z);
      glow.scale.setScalar(THREE.MathUtils.clamp(distance * 0.035, 2.5, 16));
      glow.material.opacity = (0.15 + level * 0.65) * THREE.MathUtils.smoothstep(distance, 25, 90);
    }
  }

  /** Lays the rope from the car's hook to the lorry's tow eye. */
  function placeRope(entry) {
    const { logic: l, rope, model } = entry;
    const state = l.rope;
    rope.mesh.visible = state.shown;
    if (!state.shown) return;
    const eye = state.attached ? towEye(l) : state.end;
    const { hook } = state;
    const hookY = state.attached ? drivingHeight(hook.x, hook.z) + HOOK_HEIGHT : terrainHeight(hook.x, hook.z) + 0.04;
    const endY = state.attached ? model.root.position.y + model.eye : terrainHeight(eye.x, eye.z) + 0.04;
    const k = state.fall;
    from.set(hook.x, hookY + (terrainHeight(hook.x, hook.z) + 0.04 - hookY) * k, hook.z);
    to.set(eye.x, endY + (terrainHeight(eye.x, eye.z) + 0.04 - endY) * k, eye.z);
    rope.lay(from, to, state.length);
  }

  /** Circles round the lorries near the player, and points along those out on the road, for the traffic to wait behind. */
  function gather() {
    colliders.length = 0;
    points.length = 0;
    for (const { logic: l, near } of lorries) {
      if (!near) continue;
      colliders.push(...lorryCircles(l.x, l.z, l.heading));
      if (l.phase === 'stuck' || (l.phase === 'hooked' && l.p < 0.02)) continue;
      const f = facing(l.heading);
      for (const along of [-2.6, 0, 2.6]) points.push({ x: l.x + f.x * along, z: l.z + f.z * along });
    }
  }

  // Each is in its drift from the start, before the car first drives.
  for (const entry of lorries) {
    placeLights(entry, place(entry, 0, entry.spot, 0));
    placeDriver(entry, 0);
    placeRope(entry);
  }

  const roped = () => lorries.some(entry => entry.logic.rope.attached);

  return {
    /** Circles round the lorries, for collisions. */
    colliders,
    /** Points along a lorry out on the road, for the traffic and the plough to wait behind. */
    points,
    /** Each lorry's place for the maps, while it waits: { shown, x, z }. */
    marks: lorries.map(entry => entry.mark),
    /** True while a rope is on the car. */
    roped,
    /** How much faster than the car its wheels spin while it strains at the rope, m/s. */
    get slip() {
      return Math.max(0, ...lorries.map(entry => entry.logic.slip));
    },
    /** How far behind the car the friends following it keep, while a lorry comes out behind it and drives off. */
    keepBack(state) {
      const behind = ({ logic: l }) =>
        l.rope.attached ||
        l.phase === 'out' ||
        l.phase === 'boarding' ||
        (l.phase === 'leaving' && Math.hypot(l.x - state.x, l.z - state.z) < 60);
      return lorries.some(behind) ? KEEP_BACK : 0;
    },
    /**
     * For the camera: the lorry to look round at while the car pulls it out, and while the car
     * stands to watch it say thank you and drive off, or null.
     */
    watch(state) {
      for (const { logic: l } of lorries) {
        const slow = Math.abs(state.speed) < (l.phase === 'hooked' ? 2.5 : 1.2);
        const pulling = l.phase === 'hooked' && l.held > 0.6;
        const going = l.phase === 'leaving' && Math.hypot(l.x - state.x, l.z - state.z) < 70;
        if (slow && (pulling || going || l.phase === 'out' || l.phase === 'boarding')) {
          return { x: l.x, z: l.z, zoom: 1.2, pitch: 0.14, toward: 0.4, turn: 1.25, ease: 0.6 };
        }
      }
      return null;
    },
    /** Puts the lorry at spot `index` stuck there again now (for the screenshots and the browser tests). */
    force(index = 0) {
      strandAgain(lorries[index].logic);
      lorries[index].sunk = 1;
    },
    getState: () =>
      lorries.map(({ spot, logic: l, glow }) => ({
        id: spot.id,
        phase: l.phase,
        x: l.x,
        z: l.z,
        heading: l.heading,
        speed: l.speed,
        p: +l.p.toFixed(3),
        sign: l.sign,
        free: l.free,
        cap: l.cap,
        rope: l.rope.attached,
        taut: +l.taut.toFixed(2),
        slip: +l.slip.toFixed(2),
        depth: driftDepth(l),
        driver: { x: l.driver.x, z: l.driver.z, aboard: l.driver.aboard },
        away: +l.away.toFixed(1),
        glow: glow.visible ? +glow.material.opacity.toFixed(2) : 0,
      })),
    /**
     * Moves things on after the car has been driven for the step. `state` is the car's driving
     * state, which it may slow while it pulls; `car` the car (for its size) and `trailer` its
     * trailer's state. `ahead` are what a lorry driving off waits behind (the plough), `others`
     * what it goes round (the friends and the traffic), `busy` is true while something else has
     * hold of the car, and `night` how dark it is.
     */
    update(dt, state, car, trailer, { ahead = [], others = [], busy = false, night = 0 } = {}) {
      const hook = hookOf(state, bodyOf(car, trailer));
      for (const entry of lorries) {
        const l = entry.logic;
        entry.clock += dt;
        const other = lorries.some(e => e !== entry && e.logic.rope.attached);
        stepStuckLorry(l, state, hook, dt, { handling: state.handling, ahead, others, busy: busy || other });
        // Pulling, the car is held to a crawl, and the engine labours as its wheels spin.
        if (l.cap !== null && Math.abs(state.speed) > l.cap) {
          const k = l.cap / Math.abs(state.speed);
          state.speed *= k;
          state.vx *= k;
          state.vz *= k;
        }
        if (l.slip > 0 && state.rpm !== undefined) state.rpm += l.slip * 220;
        for (const event of l.events) if (event === 'toot') onToot?.(l.x, l.z);
        entry.mark.shown = waiting(l);
        // The driver waves the more as the car comes near.
        entry.close = Math.hypot(state.x - l.x, state.z - l.z) < 45;
        const distance = place(entry, dt, state, night);
        placeDriver(entry, dt, state);
        placeLights(entry, distance);
        placeRope(entry);
      }
      gather();
    },
  };
}
