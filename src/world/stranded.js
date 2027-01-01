// A traveller stranded in a muddy ditch beside a side track, with its hazard lights blinking,
// and the player's car pulling it out. What happens is worked out in core/rescue.js; this
// builds the traveller, the ditch and the rope, and moves them. Only one is stranded at a time,
// and rarely: the first a few minutes into the drive, the next some minutes after each rescue.
// A tow truck ties the rope to the hook on its boom, and takes a broken-down car up on its
// wheel-lift (see core/towhome.js): drawn after the truck, the car sits in the lift's forks
// wherever they are drawn.
import * as THREE from 'three';
import { OUT, createRescue, ditchDepth, pickSpot, stepRescue, towEye, waiting } from '../core/rescue.js';
import { createRandom } from '../core/math.js';
import { steer } from '../core/steering.js';
import { chassisPose } from '../core/suspension.js';
import { camperVan, createVehicle, pickup, saloon } from '../vehicles/traffic.js';
import { PartsBuilder } from './build.js';
import { OUTER_ROAD, RING_ROAD, ROAD, STRANDED, STRANDED_SPOTS, TRACKS, onRoughGround } from './layout.js';
import { bodyOf, createRope, mudGeometry, wet } from './mudhole.js';
import { createPath } from './path.js';
import { bringTow, createTow, needsHelp, noseOf, RING, stepTow, towSpeed } from '../core/towhome.js';
import { addBonnet, buildBayMarks, buildTriangle, openBonnet } from './breakdown.js';
import { buildLog, layLog, logCircles } from './fallentree.js';
import { RESCUE_KINDS, RESCUE_SPOTS, SNOW, WORKSHOPS, treePose, wayOf } from './rescuespots.js';
import { drivingHeight, terrainHeight, waterDepth, waterLevel } from './terrain.js';

/** The vehicles that get stranded, a different one each time round: a camper van, a hatchback and a pickup with a canoe. */
const KINDS = [camperVan, saloon, pickup];
/** The same, for whoever must know which models a traveller in a ditch may be built from (see vehicles/census.js). */
export const STRANDED_KINDS = KINDS;
const DITCH_SPOTS = STRANDED_SPOTS.map(spot => ({ ...spot, kind: 'ditch' }));
/** What the ground round a stuck vehicle is made of, in the ditch and in the snow. */
const LOOKS = {
  ditch: { clods: '#4a3828', patch: { water: '#2f2a24' }, radius: 3, lift: 0.07, heap: 1, sink: 0.32, nose: 0.16 },
  snow: {
    clods: '#f1f5f8',
    patch: { mud: '#e4ecf3', dark: '#cfdbe6', churned: '#c3d0dc', water: '#f7fafc' },
    radius: 3.6,
    lift: 0.12,
    heap: 1.9,
    sink: 0.32,
    nose: 0.16,
  },
  // The forester's pickup waits beside a fallen tree, with nothing on its wheels.
  tree: { heap: 0, sink: 0, nose: 0 },
  // The broken-down car has nothing on its wheels.
  breakdown: { heap: 0, sink: 0, nose: 0 },
  // In a ford the water is round its wheels, with a ring of foam on it, and the car stands level.
  ford: { clods: '#d3e8ee', heap: 0.8, sink: 0.08, nose: 0.03 },
};
/** How long after the start the first appears, and how long after each rescue the next, in seconds. */
export const FIRST = 180;
export const BETWEEN = [300, 600];
/**
 * How much sooner the next one comes after a rescue while the tow truck is driven, which is made
 * for it: two to four minutes after.
 */
export const TOW_TRUCK_PACE = 2.5;
/** Further than this from the player, it isn't drawn. */
const DRAW_DISTANCE = 450;
/** And further than this it is drawn as its far shape. */
const FAR = 90;
/** How far it lies below the ground in the ditch and nose-down, with the colour of the hazard lights and the mud. */
const ORANGE = '#ff9a1f';
/** Where the rope goes on it, and on the car. */
const EYE_HEIGHT = 0.55;
const HOOK_HEIGHT = 0.55;
/** How fast the hazard lights blink, per second. */
const BLINK = 0.7;
/** The lane the road's traffic drives in, which it joins when it drives off. */
const LANE = 2.3;

/**
 * The way a traveller beside a road drives off: on along the road, the way it faces (or the
 * way with more road, if the road ends), in the lane for that direction.
 */
function routeAlong(spot, r) {
  const road = wayOf(spot);
  const near = road.nearest(r?.x ?? spot.x, r?.z ?? spot.z);
  const f = { x: -Math.sin(r?.heading ?? spot.heading), z: -Math.cos(r?.heading ?? spot.heading) };
  let way = Math.sign(f.x * near.sample.dx + f.z * near.sample.dz) || 1;
  if (!road.closed && (way > 0 ? road.length - near.s : near.s) < 80) way = -way;
  const points = [];
  for (let k = 0; k <= 60; k++) {
    const s = near.s + way * k * 3;
    if (!road.closed && (s < 0 || s > road.length)) break;
    const side = near.side + (way * LANE - near.side) * Math.min(1, k / 5);
    const p = road.offset(s, side);
    points.push([p.x, p.z]);
  }
  return createPath(points);
}

/**
 * How far a point is from being out of the way it was stuck: how far from the middle of the road
 * or track, and for a car in a ford, how far from being out of the water along it.
 */
export function lateralOf(spot) {
  const path = wayOf(spot);
  if (spot.kind !== 'ford') return (x, z) => path.nearest(x, z).distance;
  return (x, z) => {
    const near = path.nearest(x, z);
    return Math.max(near.distance, OUT - 0.01 + Math.max(0, spot.reach - Math.abs(near.s - spot.crossS)));
  };
}

/**
 * The spot for the next traveller who needs help: a different kind from the last, and a spot that
 * is not the last of its kind, far from the player and out of their sight (see pickSpot). The
 * kinds are tried in a random order. Returns null if there is none.
 */
export function nextSpot(player, { lastKind = null, lastSpot = {}, random = Math.random } = {}) {
  return RESCUE_KINDS.filter(kind => kind !== lastKind)
    .map(kind => ({ kind, order: random() }))
    .sort((a, b) => a.order - b.order)
    .reduce((found, { kind }) => found ?? pickSpot(spotsOf(kind), player, { last: lastSpot[kind], random }), null);
}

/** The spots a kind of traveller waits at. */
const spotsOf = kind => (kind === 'ditch' ? DITCH_SPOTS : RESCUE_SPOTS[kind]);

/** The way it drives off: along the side track to the nearer end, which is on a road, and on along that road. */
export function routeOff(spot, r) {
  if (spot.way) return routeAlong(spot, r);
  const { path } = TRACKS.find(track => track.id === spot.track);
  const toStart = spot.s < path.length - spot.s;
  const points = [];
  for (let s = 0; s <= path.length; s += 3) {
    const p = path.at(toStart ? path.length - s : s);
    points.push([p.x, p.z]);
  }
  const end = path.at(toStart ? 0 : path.length);
  points.push([end.x, end.z]);
  // Out onto the nearest road, in its lane, in the direction it was already heading.
  const [back, here] = points.slice(-2);
  const travel = { x: here[0] - back[0], z: here[1] - back[1] };
  const road = [ROAD, RING_ROAD, OUTER_ROAD].reduce((best, r) =>
    r.nearest(end.x, end.z).distance < best.nearest(end.x, end.z).distance ? r : best,
  );
  const near = road.nearest(end.x, end.z);
  const way = Math.sign(travel.x * near.sample.dx + travel.z * near.sample.dz) || 1;
  for (let k = 1; k <= 30; k++) {
    const s = near.s + way * k * 3;
    if (!road.closed && (s < 0 || s > road.length)) break;
    const side = near.side + (way * LANE - near.side) * Math.min(1, k / 5);
    const p = road.offset(s, side);
    points.push([p.x, p.z]);
  }
  return createPath(points);
}

/** The circles round a vehicle's body for collisions, `along` being how far from its middle each stands. Only as big as it is. */
export function circlesOf(x, z, heading, along) {
  return along.map(offset => ({ x: x - Math.sin(heading) * offset, z: z - Math.cos(heading) * offset, radius: 1.05 }));
}

/** The glow round the hazard lights, so that they show from far off: a soft round spot of light. */
export function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 170, 60, 1)');
  gradient.addColorStop(0.35, 'rgba(255, 140, 30, 0.45)');
  gradient.addColorStop(1, 'rgba(255, 120, 20, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * `onToot(x, z)` plays the traveller's horn. The car's rope point and size come from `update`'s
 * arguments, as the mud hole's do.
 */
export function createStranded(scene, { onToot, random = createRandom(5151) } = {}) {
  const hazard = new THREE.MeshLambertMaterial({ color: '#c9761a', emissive: ORANGE, emissiveIntensity: 0 });
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      transparent: true,
      opacity: 0,
    }),
  );
  glow.visible = false;
  scene.add(glow);
  const rope = createRope(scene);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const seat = new THREE.Vector3();
  const reach = new THREE.Vector3();
  /** How far a broken-down car's front wheels were last taken up on a wheel-lift, to set them down from. */
  let raised = 0;
  /** What the car's tow truck fittings are doing (see `rig`). */
  const rigging = { lift: 0, raise: 0, beacon: false };

  const kinds = new Map();
  const patches = new Map();
  /** The traveller's vehicle: built the first time it is needed, with its hazard lights and the mud (or snow) up its wheels. */
  function vehicleOf(index, look) {
    const key = `${look}${index}`;
    if (!kinds.has(key)) {
      const model = KINDS[index]();
      const vehicle = createVehicle(model);
      const lights = new PartsBuilder();
      const mud = new PartsBuilder();
      const y = model.lampY ?? 1.0;
      const { heap, clods } = LOOKS[look];
      for (const z of [-1, 1]) {
        for (const x of [-0.78, 0.78]) {
          lights.box(0.26, 0.17, 0.07, ORANGE, { x, y: y - 0.02, z: z * (model.length / 2 + 0.02) });
        }
      }
      for (const wheel of vehicle.wheels) {
        const { x, z } = wheel.pivot.position;
        const side = Math.sign(x);
        if (!heap) continue;
        mud.box(0.5 + (heap - 1) * 0.25, model.wheelRadius * 0.5 * heap, model.wheelRadius * 1.5 * heap, clods, {
          x: x + side * (0.04 + (heap - 1) * 0.12),
          y: model.wheelRadius * 0.22 * heap,
          z,
        });
      }
      vehicle.clods = heap ? mud.mesh() : new THREE.Group();
      vehicle.root.add(lights.mesh({ material: hazard }), vehicle.clods);
      kinds.set(key, vehicle);
    }
    return kinds.get(key);
  }

  /** The ditch's mud: a ragged patch of it round the traveller, made the first time it is needed. In a ford, a ring of foam that goes with it. */
  function patchOf(spot) {
    const key = `${spot.kind}${spot.index}`;
    if (!patches.has(key)) {
      const look = LOOKS[spot.kind];
      const mesh =
        spot.kind === 'ford'
          ? foamRing()
          : new THREE.Mesh(
              mudGeometry({
                x: spot.x,
                z: spot.z,
                radius: look.radius,
                seed: 60 + spot.index,
                lift: look.lift,
                sides: 56,
                rough: 0.14,
                colors: look.patch,
              }),
              wet,
            );
      mesh.receiveShadow = true;
      patches.set(key, mesh);
    }
    return patches.get(key);
  }

  /** The fallen tree, made the first time it is needed. */
  function logOf(spot) {
    const key = `tree${spot.index}`;
    if (!patches.has(key)) patches.set(key, buildLog(spot.length));
    return patches.get(key);
  }

  /** A flat oval ring of foam on the water round a car standing in a ford, a metre or so out from its sides. */
  function foamRing() {
    const geometry = new THREE.RingGeometry(0.8, 1, 40);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color: '#f4fbfd', transparent: true, opacity: 0, depthWrite: false, fog: true }),
    );
    mesh.scale.set(2.5, 1, 3.6);
    mesh.renderOrder = 2;
    return mesh;
  }

  const colliders = [];
  /** The towed car as points, for the traffic and the train to keep clear of, as of a trailer. */
  const points = [];
  const mark = { shown: false, kind: 'ditch', x: 0, z: 0 };
  const workshop = { shown: false, x: 0, z: 0 };
  /** The traveller out now: { spot, rescue, vehicle, patch }. */
  let active = null;
  /** The last spot used of each kind, and the kind that was last. */
  const lastSpot = {};
  let lastKind = null;
  let count = 0;
  let timer = FIRST;
  /** Whether anyone has been helped yet: the tow truck brings the next one sooner only after the first. */
  let helped = false;
  let clock = 0;
  /** How much of the mud is still on its wheels, 1 to 0: it falls away once it is out of the ditch. */
  let clods = 1;

  /** Where a car on a rope can't follow: in deep water, and on the rough trails. */
  const unfit = (x, z) => waterDepth(x, z) > 0.45 || onRoughGround(x, z, 1.5);
  /** The warning triangle and the ring and arrow at the workshop, made the first time they are needed. */
  let triangle = null;
  let bayMarks = null;

  function beginTow(spot) {
    const vehicle = vehicleOf(1, 'breakdown');
    if (!vehicle.lid) addBonnet(vehicle);
    const tow = createTow({
      spot,
      front: vehicle.length / 2,
      wheelbase: vehicle.wheelbase,
      axle: -Math.min(...vehicle.wheels.map(wheel => wheel.pivot.position.z)),
      unfit,
      workshops: WORKSHOPS,
    });
    triangle ??= buildTriangle();
    bayMarks ??= buildBayMarks(RING);
    triangle.position.set(spot.triangle.x, terrainHeight(spot.triangle.x, spot.triangle.z), spot.triangle.z);
    triangle.rotation.y = spot.heading;
    triangle.visible = true;
    bayMarks.group.visible = false;
    vehicle.steering.heading = null;
    scene.add(vehicle.root, triangle, bayMarks.group);
    active = { spot, tow, vehicle, patch: triangle };
    lastSpot[spot.kind] = spot.index;
    lastKind = spot.kind;
  }

  function begin(spot) {
    if (spot.kind === 'breakdown') return beginTow(spot);
    // A hatchback stands in the ford and a pickup waits by the fallen tree; the other vehicles take turns.
    const [ford, tree] = [spot.kind === 'ford', spot.kind === 'tree'];
    const vehicle = vehicleOf(tree ? 2 : ford ? 1 : count++ % KINDS.length, spot.kind);
    const rescue = createRescue({
      spot,
      length: tree ? spot.length : vehicle.length,
      lateral: tree ? () => 99 : lateralOf(spot),
      route: r => routeOff(spot, r),
      aside: spot.kind === 'snow' ? SNOW.aside : STRANDED.aside,
      limit: ford ? 26 : undefined,
      drag: tree ? (sign, p) => treePose(spot, sign, p) : null,
    });
    // The pickup is the one that thanks the car and drives off, so it is a traveller of its own.
    const helper = tree
      ? createRescue({ spot: spot.pickup, length: vehicle.length, lateral: () => 10, route: r => routeOff(spot, r) })
      : null;
    const patch = tree ? logOf(spot) : patchOf(spot);
    vehicle.steering.heading = null;
    vehicle.clods.visible = true;
    clods = 1;
    scene.add(vehicle.root, patch);
    active = { spot, rescue, helper, vehicle, patch, after: 0 };
    lastSpot[spot.kind] = spot.index;
    lastKind = spot.kind;
  }

  function end() {
    const { vehicle, patch, tow } = active;
    scene.remove(vehicle.root, patch);
    if (tow) scene.remove(bayMarks.group);
    glow.visible = rope.mesh.visible = false;
    active = null;
    colliders.length = 0;
    points.length = 0;
    workshop.shown = false;
    timer = BETWEEN[0] + random() * (BETWEEN[1] - BETWEEN[0]);
    helped = true;
  }

  /** Where the rope goes on the car: the middle of its back, the end of its trailer, or a tow truck's hook on its boom. */
  function hookOf(state, body, car) {
    const f = { x: -Math.sin(state.heading), z: -Math.cos(state.heading) };
    const { trailer } = body;
    if (trailer) {
      const back = { x: -Math.sin(trailer.heading), z: -Math.cos(trailer.heading) };
      return { x: trailer.x - back.x * trailer.length, z: trailer.z - back.z * trailer.length };
    }
    const behind = car.spec.boom?.hook[2] ?? body.rear;
    return { x: state.x - f.x * behind, z: state.z - f.z * behind };
  }

  /** How high above the ground the rope is tied on the car: on a tow truck, at the hook on its boom. */
  const hookHeight = car => (car.spec.boom && !car.trailer ? car.spec.boom.hook[1] : HOOK_HEIGHT);

  /** Where a tow truck's wheel-lift takes up a car's front wheels, when it is out; null for any other car, or one with a trailer. */
  function liftOf(state, car) {
    if (!car.spec.lift || car.trailer) return null;
    const behind = car.spec.lift.cradle[1];
    return { x: state.x + Math.sin(state.heading) * behind, z: state.z + Math.cos(state.heading) * behind };
  }

  function place(dt, player) {
    const { rescue, helper, vehicle, spot } = active;
    // The one that drives off is the tree's pickup, and otherwise the traveller itself.
    const r = helper ?? rescue;
    const distance = Math.hypot(r.x - player.x, r.z - player.z);
    const near = distance < DRAW_DISTANCE;
    vehicle.root.visible = near;
    vehicle.join(distance > FAR);
    active.patch.visible = near;
    const depth = helper ? 0 : ditchDepth(r);
    const pose = chassisPose(r.x, r.z, r.heading, drivingHeight);
    const { sink, nose } = LOOKS[spot.kind];
    vehicle.root.position.set(r.x, pose.height + 0.06 - sink * depth, r.z);
    vehicle.root.rotation.set(pose.pitch - nose * depth, r.heading, pose.roll - 0.06 * depth * spot.side, 'YXZ');
    if (spot.kind === 'ford') {
      const foam = active.patch;
      foam.position.set(r.x, Math.max(waterLevel(r.x, r.z), pose.height) + 0.03, r.z);
      foam.rotation.y = r.heading;
      foam.material.opacity = 0.6 * depth * (0.8 + 0.2 * Math.sin(clock * 2.2));
    }
    clods = r.phase === 'leaving' || r.phase === 'out' ? Math.max(0, clods - dt * 0.35) : 1;
    vehicle.clods.visible = clods > 0.02;
    vehicle.clods.scale.y = clods;
    const angle = r.phase === 'leaving' ? steer(vehicle.steering, r.heading, r.speed, dt) : 0;
    for (const wheel of vehicle.wheels) {
      if (wheel.front) wheel.pivot.rotation.y = angle;
      wheel.spin.rotation.x -= (r.speed * dt) / vehicle.radius;
    }
    // Round the body, only as big as it is.
    colliders.length = 0;
    glow.visible = false;
    if (helper) layLog(active.patch, rescue.x, rescue.z, rescue.heading, spot.length);
    if (!near) return;
    colliders.push(...circlesOf(r.x, r.z, r.heading, vehicle.along));
    if (helper) colliders.push(...logCircles(rescue.x, rescue.z, rescue.heading, spot.length));

    // The hazard lights blink slowly while it waits, and flash twice to say thank you.
    const phase = (clock * BLINK) % 1;
    const slow = THREE.MathUtils.smoothstep(Math.sin(phase * Math.PI * 2), -0.25, 0.4);
    const flash = r.phase === 'out' ? (r.wait % 1 < 0.5 ? 1 : 0) : 0;
    const level = r.phase === 'leaving' ? 0 : r.phase === 'out' ? flash : slow;
    hazard.emissiveIntensity = 0.1 + level * 2.2;
    // A soft glow over them shows from afar.
    if (r.phase !== 'leaving') {
      glow.visible = true;
      glow.position.set(r.x, vehicle.root.position.y + 2.7, r.z);
      glow.scale.setScalar(THREE.MathUtils.clamp(distance * 0.035, 2.5, 16));
      // Close by, the lamps themselves are enough.
      glow.material.opacity = (0.15 + level * 0.65) * THREE.MathUtils.smoothstep(distance, 25, 90);
    }
  }

  /**
   * Lays the rope from the car's hook to the eye on the traveller: `eyeY` is how high that is, and
   * `height` how high the hook is above the ground, while it is on.
   */
  function layRope(state, eye, eyeY, height = HOOK_HEIGHT) {
    rope.mesh.visible = state.shown;
    if (!state.shown) return;
    const { hook } = state;
    const hookY = state.attached ? drivingHeight(hook.x, hook.z) + height : terrainHeight(hook.x, hook.z) + 0.04;
    const endY = state.attached ? eyeY : terrainHeight(eye.x, eye.z) + 0.04;
    // Falling, both ends come down to the ground.
    const k = state.fall;
    from.set(hook.x, hookY + (terrainHeight(hook.x, hook.z) + 0.04 - hookY) * k, hook.z);
    to.set(eye.x, endY + (terrainHeight(eye.x, eye.z) + 0.04 - endY) * k, eye.z);
    rope.lay(from, to, state.length);
  }

  function placeRope(car) {
    const { rescue: r } = active;
    const bodyY = (active.helper ? active.patch : active.vehicle.root).position.y;
    layRope(r.rope, r.rope.attached ? towEye(r) : r.rope.end, bodyY + EYE_HEIGHT, hookHeight(car));
  }

  /** Stands the broken-down car on the ground where it is. */
  function standTow() {
    const { tow, vehicle } = active;
    const pose = chassisPose(tow.x, tow.z, tow.heading, drivingHeight);
    vehicle.root.position.set(tow.x, pose.height + 0.06, tow.z);
    vehicle.root.rotation.set(pose.pitch, tow.heading, pose.roll, 'YXZ');
  }

  /** Lays the rope from the car to the broken-down one's nose. */
  function layTowRope(car) {
    const { tow, vehicle } = active;
    const end = tow.rope.attached ? noseOf(tow) : tow.rope.end;
    layRope(tow.rope, end, vehicle.root.position.y + EYE_HEIGHT, hookHeight(car));
  }

  /** Moves the broken-down car on, and what goes with it, after the car has been driven for the step. */
  function updateTow(dt, state, car, trailer, busy) {
    const { tow, vehicle } = active;
    const body = bodyOf(car, trailer);
    // A tow truck takes it up on its wheel-lift, winding it in on the rope from its boom.
    const lift = liftOf(state, car);
    const hook = hookOf(state, body, car);
    stepTow(tow, state, lift ?? hook, dt, { busy, lift: Boolean(lift) });
    if (tow.mode === 'lift') tow.rope.hook = hook;
    // A car on tow goes no faster than it can pull, a weaker one more slowly.
    if (tow.phase === 'towed' && state.speed > towSpeed(state.handling)) {
      const k = towSpeed(state.handling) / state.speed;
      state.speed *= k;
      state.vx *= k;
      state.vz *= k;
    }
    for (const event of tow.events) {
      if (event === 'toot') onToot?.(tow.x, tow.z);
      if (event === 'hook') triangle.visible = false;
    }
    const towing = tow.phase === 'towed' || tow.phase === 'arriving';
    mark.shown = needsHelp(tow);
    mark.kind = 'breakdown';
    mark.x = tow.x;
    mark.z = tow.z;
    workshop.shown = towing && tow.bay !== null;
    if (tow.bay) Object.assign(workshop, { x: tow.bay.x, z: tow.bay.z });
    if (tow.phase === 'parked' && Math.hypot(tow.x - state.x, tow.z - state.z) > 120) {
      end();
      return;
    }

    const distance = Math.hypot(tow.x - state.x, tow.z - state.z);
    const near = distance < DRAW_DISTANCE;
    vehicle.root.visible = near;
    vehicle.join(distance > FAR);
    standTow();
    openBonnet(vehicle, tow.bonnet);
    // Up on a wheel-lift its front wheels stand still, straight ahead.
    const up = tow.seated && tow.lifted > 0;
    const angle = Math.abs(tow.speed) > 0.2 && !up ? steer(vehicle.steering, tow.heading, tow.speed, dt) : 0;
    for (const wheel of vehicle.wheels) {
      if (wheel.front) wheel.pivot.rotation.y = angle;
      if (!(wheel.front && up)) wheel.spin.rotation.x -= (tow.speed * dt) / vehicle.radius;
    }
    // The ring and the arrow over the bay it is to be taken to.
    bayMarks.group.visible = workshop.shown;
    if (workshop.shown) {
      const { ring, arrow } = bayMarks;
      ring.position.set(workshop.x, terrainHeight(workshop.x, workshop.z) + 0.2, workshop.z);
      arrow.position.set(
        workshop.x,
        terrainHeight(workshop.x, workshop.z) + 4.6 + Math.sin(clock * 2.4) * 0.45,
        workshop.z,
      );
    }
    // Round the body: not into the player's car while it rolls in beside it, nor while it is
    // wound in to a wheel-lift or carried on one, right behind the truck.
    colliders.length = 0;
    points.length = 0;
    glow.visible = false;
    const lifting = tow.mode === 'lift' && (tow.phase === 'towed' || tow.lifted > 0);
    if (near && !lifting && !(tow.phase === 'arriving' && Math.hypot(state.x - tow.x, state.z - tow.z) < 6)) {
      colliders.push(...circlesOf(tow.x, tow.z, tow.heading, vehicle.along));
    }
    if (tow.phase === 'towed' || tow.phase === 'arriving') {
      const f = { x: -Math.sin(tow.heading), z: -Math.cos(tow.heading) };
      for (const along of [-1.2, 1.2]) points.push({ x: tow.x + f.x * along, z: tow.z + f.z * along });
    }
    // The hazard lights blink slowly while it waits and while it is towed.
    const slow = THREE.MathUtils.smoothstep(Math.sin(((clock * BLINK) % 1) * Math.PI * 2), -0.25, 0.4);
    const level = tow.blinking ? slow : 0;
    hazard.emissiveIntensity = 0.1 + level * 2.2;
    if (tow.blinking && near) {
      glow.visible = true;
      glow.position.set(tow.x, vehicle.root.position.y + 2.7, tow.z);
      glow.scale.setScalar(THREE.MathUtils.clamp(distance * 0.035, 2.5, 16));
      glow.material.opacity = (0.15 + level * 0.65) * THREE.MathUtils.smoothstep(distance, 25, 90);
    }
    layTowRope(car);
  }

  /**
   * Puts a broken-down car up on a tow truck's wheel-lift where the truck is drawn (`car`, once it
   * has been moved for the frame): its front wheels in the forks as they are drawn, and its back
   * wheels on the ground a wheelbase behind, along the way it faces. Let go of before the lift is
   * down, its front comes down where it is as the lift does.
   */
  function drawLifted(car) {
    const { tow, vehicle } = active;
    if (!vehicle.root.visible || !(tow.lifted > 0)) return;
    const zs = vehicle.wheels.map(wheel => wheel.pivot.position.z);
    const [frontZ, backZ] = [Math.min(...zs), Math.max(...zs)];
    const wheelbase = backZ - frontZ;
    const { radius } = vehicle;
    const h = tow.heading;
    const [sin, cos] = [Math.sin(h), Math.cos(h)];
    let x = tow.x - sin * frontZ;
    let z = tow.z - cos * frontZ;
    let frontY;
    if (tow.seated && car.liftSeat(radius, seat)) {
      x = seat.x + tow.offset.x;
      z = seat.z + tow.offset.z;
      frontY = Math.max(seat.y, drivingHeight(x, z) + 0.06 + radius);
      raised = frontY - (drivingHeight(x, z) + 0.06 + radius);
    } else frontY = drivingHeight(x, z) + 0.06 + radius + raised * (1 - Math.cos(Math.PI * tow.lifted)) * 0.5;
    // The back wheels a wheelbase behind, nearer as the front rises, resting on the ground.
    let pitch = 0;
    let backY = 0;
    for (let pass = 0; pass < 2; pass++) {
      const run = wheelbase * Math.cos(pitch);
      reach.set(x + sin * run, 0, z + cos * run);
      backY = drivingHeight(reach.x, reach.z) + 0.06 + radius;
      pitch = Math.asin(THREE.MathUtils.clamp((frontY - backY) / wheelbase, -0.6, 0.6));
    }
    const { roll } = chassisPose(tow.x, tow.z, h, drivingHeight);
    vehicle.root.rotation.set(pitch, h, roll, 'YXZ');
    // The root is where the back axle's middle, turned with the car, puts it.
    from.set(0, radius, backZ).applyEuler(vehicle.root.rotation);
    vehicle.root.position.set(reach.x - from.x, backY - from.y, reach.z - from.z);
  }

  return {
    /** Circles round the traveller, for collisions. */
    colliders,
    /** The traveller's place for the maps, while it waits in the ditch: { shown, x, z }. */
    mark,
    /** The car on tow, as points, for the traffic and the train to keep clear of. */
    points,
    /** The workshop a car on tow is taken to, for the maps, while it is: { shown, x, z }. */
    workshop,
    /** True while a car is on the rope behind the player's, for the camera to make room for. */
    towing: () => active?.tow?.phase === 'towed',
    /** True while the car has a broken-down car in tow, on the rope or a tow truck's wheel-lift, or its lift sets one down. */
    inTow: () => active?.tow?.phase === 'towed' || active?.tow?.lifted > 0,
    /**
     * Brings a broken-down car in tow along with a car that has just been put where `state` says,
     * its model and its trailer's state there already, and draws it there.
     */
    bring(state, car, trailer) {
      if (!active?.tow) return;
      const { tow, vehicle } = active;
      bringTow(tow, state, liftOf(state, car) ?? hookOf(state, bodyOf(car, trailer), car));
      if (tow.phase !== 'towed') return;
      vehicle.root.visible = true;
      glow.visible = false;
      standTow();
      layTowRope(car);
    },
    /**
     * What a tow truck's fittings do: how far its wheel-lift is out (`lift`, 0 folded to 1 out) and
     * up (`raise`, 0 on the ground to 1 carrying a car), and whether its beacons turn (`beacon`),
     * while it has a car in tow or a traveller on its rope.
     */
    rig() {
      const tow = active?.tow;
      rigging.lift = tow?.deploy ?? 0;
      rigging.raise = tow?.lifted ?? 0;
      rigging.beacon = Boolean(tow ? tow.phase === 'towed' || tow.lifted > 0 : active?.rescue.rope.attached);
      return rigging;
    },
    /** Draws a broken-down car up on the wheel-lift where the truck now is: call it once the car has been drawn. */
    draw(car) {
      if (active?.tow) drawLifted(car);
    },
    /**
     * Brings a traveller out now, whatever the clock says (for the screenshots and the browser
     * tests): `index` in the list of spots of `kind`, which is the ditches' by default.
     */
    force(index, kind = 'ditch') {
      if (active) end();
      begin(spotsOf(kind)[index]);
    },
    getState: () =>
      active?.tow
        ? {
            kind: 'breakdown',
            phase: active.tow.phase,
            spot: active.spot.index,
            track: active.spot.way,
            x: active.tow.x,
            z: active.tow.z,
            heading: active.tow.heading,
            speed: active.tow.speed,
            rope: active.tow.rope.attached,
            mode: active.tow.mode,
            seated: active.tow.seated,
            lifted: +active.tow.lifted.toFixed(2),
            deploy: +active.tow.deploy.toFixed(2),
            bay: active.tow.bay?.id ?? null,
            bonnet: +active.tow.bonnet.toFixed(2),
            colliders: colliders.length,
            workshop: workshop.shown,
          }
        : active
          ? {
              phase: active.rescue.phase,
              kind: active.spot.kind,
              spot: active.spot.index,
              track: active.spot.track ?? active.spot.way,
              x: active.rescue.x,
              z: active.rescue.z,
              heading: active.rescue.heading,
              speed: active.rescue.speed,
              cap: active.rescue.cap,
              rope: active.rescue.rope.attached,
              taut: +active.rescue.taut.toFixed(2),
              idle: +active.rescue.idle.toFixed(2),
              ropeLength: +active.rescue.rope.length.toFixed(1),
              hook: active.rescue.rope.hook,
              depth: ditchDepth(active.rescue),
              colliders: colliders.length,
              glow: glow.visible ? +glow.material.opacity.toFixed(2) : 0,
            }
          : { phase: 'none', timer },
    /**
     * Moves things on after the car has been driven for the step. `state` is the car's driving
     * state, which it may slow while it pulls; `car` the car (for its size) and `trailer` its
     * trailer's state. `others` are the friends' circles and `busy` is true while something else
     * has hold of the car.
     */
    update(dt, state, car, trailer, { others = [], busy = false } = {}) {
      clock += dt;
      if (!active) {
        mark.shown = false;
        timer -= dt * (helped && car.spec.lift ? TOW_TRUCK_PACE : 1);
        if (timer > 0) return;
        const spot = nextSpot(state, { lastKind, lastSpot, random });
        if (!spot) return;
        begin(spot);
      }
      if (active.tow) {
        updateTow(dt, state, car, trailer, busy);
        return;
      }
      const body = bodyOf(car, trailer);
      const hook = hookOf(state, body, car);
      const { rescue: r } = active;
      stepRescue(r, state, hook, dt, { handling: state.handling, others, busy });
      // Pulling, the car is held to a crawl.
      if (r.cap !== null && Math.abs(state.speed) > r.cap) {
        const k = r.cap / Math.abs(state.speed);
        state.speed *= k;
        state.vx *= k;
        state.vz *= k;
      }
      const { helper } = active;
      if (helper) {
        // With the tree dragged clear the pickup flashes its lights, toots and drives off along the track.
        if (helper.phase === 'stuck' && (r.phase === 'out' || r.phase === 'leaving')) {
          Object.assign(helper, { phase: 'out', wait: 0 });
        }
        stepRescue(helper, state, hook, dt, { others, busy: true });
      }
      for (const event of (helper ?? r).events) if (event === 'toot') onToot?.((helper ?? r).x, (helper ?? r).z);
      // The tree stays on the verge till the player has gone well away from it.
      const gone = helper ? helper.phase === 'gone' : r.phase === 'gone';
      if (gone && helper) active.after += dt;
      const away = Math.hypot(r.x - state.x, r.z - state.z);
      if (gone && (!helper || away > 70 || (active.after > 120 && away > 25))) {
        end();
        return;
      }
      mark.shown = waiting(r);
      mark.kind = r.spot.kind;
      mark.x = r.spot.x;
      mark.z = r.spot.z;
      place(dt, state);
      placeRope(car);
    },
  };
}
