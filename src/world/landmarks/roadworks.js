// Roadworks on a new road off the upland road. The first stretch is finished asphalt, like the
// road it joins; a road roller and a grader work the gravel base after it, and a skid steer loader
// carries gravel from a pile to the head of it; at the far end an excavator digs and loads a
// lorry, which takes each load down the road, backs up to the spoil heap, tips and comes back
// empty. A site cabin, piles, pipes and cones lie around.
//
// The machines are told where to go, not how to hold themselves: the excavator's arm is aimed at
// the ground it digs and at the middle of the lorry's bed (see core/arm.js), and everything on
// wheels stands on the ground under them and drives along a course (see core/standing.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RATES, createArm, createDigging } from '../../core/arm.js';
import { angleDelta, clamp, lerp, smoothstep } from '../../core/math.js';
import { createCourse, moveAlong, ride, stand, wheelOf } from '../../core/standing.js';
import { ROADWORKS, ROAD_HALF_WIDTH } from '../layout.js';
import { headingOf } from '../path.js';
import { heapHeight, terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { WINDOWS, addDoor, addWindow, blockGeometry } from './house.js';
import { heaped, workMachine } from './workmodels.js';
import { ASPHALT, ribbonGeometry, ribbonMesh, unverged } from '../scenery.js';

const YELLOW = '#e3b23c';
const DARK = '#3b3f3c';
const RUBBER = '#2c302e';
const GLASS = '#4f6f73';
const ORANGE = '#d9752e';
const EARTH = '#8c7457';
const CREAM = '#ece7da';
const HALF_WIDTH = ROAD_HALF_WIDTH;

const { path, asphalt, gravel, heaps } = ROADWORKS;
const heapOf = id => heaps.find(heap => heap.id === id);

/** What the machines stand on: nothing lies on the site but the land and the heaps on it. */
const ground = (x, z) => terrainHeight(x, z) + heapHeight(x, z);

/** A point beside the new road: `along` metres along it and `side` metres to its right, on the ground. Past the end it runs straight on. */
function roadside(along, side = 0) {
  const p = path.offset(along, side);
  const over = Math.max(0, along - path.length);
  const x = p.x + p.dx * over;
  const z = p.z + p.dz * over;
  return { x, y: terrainHeight(x, z), z, heading: headingOf(p.dx, p.dz) };
}

// --- Machines. Each faces local -Z. ------------------------------------------

/**
 * The shape every wheel here has: a metre across the half and a metre wide with its axle along X,
 * drawn as big as each wheel is. The bar across its hub shows it turning. Each machine has its own,
 * as nothing drawn once is looked at again (see build.js).
 */
function wheelShape() {
  return new PartsBuilder()
    .add(new THREE.CylinderGeometry(1, 1, 1, 12), RUBBER, { rz: Math.PI / 2 })
    .add(new THREE.CylinderGeometry(0.5, 0.5, 1.04, 6), YELLOW, { rz: Math.PI / 2 })
    .box(1.08, 0.16, 0.74, DARK)
    .geometry();
}

/** A wheel of `shape` hung from `root` at (x, z), a part of its own that turns. */
function wheel(root, shape, x, z, radius, width, steers = false) {
  const node = new THREE.Mesh(shape, vertexColorMaterial);
  node.name = 'wheel';
  node.castShadow = true;
  node.scale.set(width, radius, radius);
  node.position.set(x, radius, z);
  root.add(node);
  return wheelOf(node, radius, steers);
}

/**
 * The excavator: its upper body swings on its tracks, and the boom, the stick and the bucket hang
 * one from the next, each from its own hinge (see core/arm.js for how they are moved). With `fill`,
 * a colour, it has a bucketful of that to show in its bucket. It is a model made in Blender (see
 * workmodels.js), or the same machine in plain boxes where the models could not be had.
 */
export function excavator({ fill = null } = {}) {
  const model = workMachine('excavator', { painted: YELLOW });
  if (model) return modelledExcavator(model, fill);
  const root = new THREE.Group();
  const base = new PartsBuilder();
  for (const x of [-1.25, 1.25]) {
    base.box(0.75, 0.85, 4.2, RUBBER, { x, y: 0.42 });
    base.box(0.6, 0.3, 3.6, DARK, { x, y: 0.9 });
  }
  base.box(1.6, 0.5, 2.6, DARK, { y: 0.85 });
  root.add(base.mesh());

  const upper = new THREE.Group();
  upper.name = 'upper';
  upper.position.y = 1.15;
  root.add(upper);
  const body = new PartsBuilder();
  body.box(2.7, 1.1, 3, YELLOW, { y: 0.55, z: 0.4 });
  body.box(2.7, 0.9, 0.45, '#c99a2e', { y: 0.65, z: 2.125 }); // counterweight, on the back
  body.box(1, 1.6, 1.3, YELLOW, { x: -0.8, y: 1.85, z: -0.55 }); // cab
  body.box(1.02, 1, 1.1, GLASS, { x: -0.8, y: 1.95, z: -0.55 });
  body.box(0.9, 0.95, 0.06, GLASS, { x: -0.8, y: 1.95, z: -1.22 });
  body.add(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6), DARK, { x: 0.8, y: 1.5, z: 1.2 }); // exhaust
  upper.add(body.mesh());

  // The arm: boom, stick and bucket, each on its own hinge.
  const boom = new THREE.Group();
  boom.name = 'boom';
  boom.position.set(0.35, 1, -1);
  upper.add(boom);
  boom.add(new PartsBuilder().box(0.45, 0.55, 4.6, YELLOW, { z: -2.3 }).mesh());
  const stick = new THREE.Group();
  stick.name = 'stick';
  stick.position.z = -4.6;
  boom.add(stick);
  stick.add(new PartsBuilder().box(0.36, 0.45, 3, YELLOW, { z: -1.5 }).mesh());
  const bucket = new THREE.Group();
  bucket.name = 'bucket';
  bucket.position.z = -3;
  stick.add(bucket);
  const scoop = new PartsBuilder().box(1, 0.7, 0.8, '#c99a2e', { y: -0.2, z: -0.35 });
  for (let i = -2; i <= 2; i++) scoop.box(0.1, 0.12, 0.25, DARK, { x: i * 0.2, y: -0.5, z: -0.8 });
  bucket.add(scoop.mesh());
  // What it has dug stands proud of the bucket's open side, which is underneath until it is curled up.
  let load = null;
  if (fill) {
    load = new PartsBuilder().box(0.86, 0.3, 0.62, fill, { y: -0.5, z: -0.35 }).mesh();
    load.name = 'bucketful';
    load.visible = false;
    /** How high in the bucket's frame its open side is, near enough. */
    load.userData.brim = -0.36;
    bucket.add(load);
  }
  // As it stands when nothing moves it: its arm held out, half folded.
  boom.rotation.x = 0.5;
  stick.rotation.x = -1.2;
  bucket.rotation.x = 0.7;
  return {
    root,
    upper,
    boom,
    stick,
    bucket,
    load,
    /** Where the bucket's teeth are, in the bucket's frame. */
    tip: [0, -0.5, -0.92],
    /**
     * Its bucket against the level (see core/arm.js): flat on the ground at rest, its teeth down to
     * dig, curled up to carry, and turned out over what it loads.
     */
    leans: { rest: -1.4, dig: -1, carry: -2.5, tip: -0.3 },
    /** The corners of its tracks, which it stands on. */
    layout: { track: 2.5, front: -2.1, rear: 2.1 },
    /** How far from its middle its tracks and the back of its body reach, as the body swings. */
    sweep: 2.75,
  };
}

/** The excavator of workmodels.js, as `excavator` gives it. */
function modelledExcavator({ root, nodes, parts, follow }, fill) {
  const { upper, boom, stick, bucket } = nodes;
  let load = null;
  if (fill) {
    // Heaped in the bucket, which is open towards the machine: it lies with its mouth up when it is curled.
    load = heaped(
      [
        [-0.22, 0.44, 0.13, -0.12],
        [0.04, 0.46, 0.26, -0.06],
        [0.22, 0.47, 0.3, 0],
        [0.36, 0.3, 0.18, 0],
      ],
      fill,
    );
    load.name = 'bucketful';
    load.visible = false;
    load.userData.brim = -0.22;
    nodes['bucket.inside'].add(load);
  }
  return {
    root,
    upper,
    boom,
    stick,
    bucket,
    load,
    tip: nodes['bucket.tip'],
    // A real bucket: it stands on its teeth with its back up, and only lies mouth up when curled right in.
    leans: { rest: -0.45, dig: 0.1, carry: -2.3, tip: 0.25 },
    curl: [-1.5, 1.55],
    parts,
    follow,
    layout: { track: 2.44, front: -2.1, rear: 2.1 },
    sweep: 2.75,
  };
}

/** Shows the bucketful `load` of an excavator or a skid steer as `full` as it is, from 0 to 1: it rises out of the bucket and sinks back into it. */
export function showBucketful(load, full) {
  load.visible = full > 0.02;
  load.scale.y = Math.max(full, 0.02);
  load.position.y = load.userData.brim * (1 - load.scale.y);
}

/**
 * Shows a lorry's `load` as high as `amount` of a full one, from 0 to 1: the first of its `buckets`
 * covers the bed, `least` of a full load high beyond its share, and each one after raises it.
 */
export function showLoad(load, amount, buckets, least) {
  load.visible = amount > 0.02;
  load.scale.y = (1 - least) * amount + least * Math.min(1, amount * buckets);
}

/**
 * The lorry: its bed hinges over the back axle and its front rises to tip, and its load lies on
 * top, `load.scale.y` of a full one, in the colour `fill`. Its cab is in `paint`.
 */
export function dumpTruck({ fill = EARTH, paint = ORANGE } = {}) {
  const model = workMachine('dumper', { painted: paint });
  if (model) return modelledTruck(model, fill);
  const root = new THREE.Group();
  const parts = new PartsBuilder();
  parts.box(1.2, 0.45, 7.2, DARK, { y: 0.95 }); // chassis
  parts.box(2.45, 1.5, 1.8, paint, { y: 2, z: -2.9 }); // cab
  parts.box(2.3, 0.7, 0.06, GLASS, { y: 2.35, z: -3.82 });
  for (const x of [-1.23, 1.23]) parts.box(0.06, 0.6, 1.1, GLASS, { x, y: 2.35, z: -2.95 });
  parts.box(2.5, 0.3, 0.3, DARK, { y: 0.9, z: -3.75 }); // bumper, on the end of the chassis
  for (const x of [-0.85, 0.85]) parts.box(0.32, 0.2, 0.06, '#fff3ce', { x, y: 1.4, z: -3.82 });
  for (const z of [-2.6, 1, 2.4]) parts.box(2.1, 0.16, 0.16, DARK, { y: 0.62, z }); // the axles
  root.add(parts.mesh());
  const bed = new THREE.Group();
  bed.name = 'bed';
  bed.position.set(0, 1.25, 3.3);
  bed.add(new PartsBuilder().box(2.5, 1.3, 4.6, '#8e918c', { y: 0.65, z: -2.3 }).mesh());
  // A load of earth, heaped up, standing a little way into the top of the bed.
  const load = new PartsBuilder()
    .box(2.3, 0.35, 4.3, fill, { y: 0.175 })
    .add(new THREE.ConeGeometry(1.3, 0.7, 7), fill, { y: 0.625, z: 0.3, sx: 0.9, sz: 1.6 })
    .mesh();
  load.name = 'load';
  load.position.set(0, 1.275, -2.3);
  bed.add(load);
  root.add(bed);
  const shape = wheelShape();
  const wheels = [-2.6, 1, 2.4].flatMap(z => [-1.05, 1.05].map(x => wheel(root, shape, x, z, 0.62, 0.45, z < 0)));
  return {
    root,
    bed,
    load,
    wheels,
    /** The middle of its back axles, which don't steer. */
    pivot: 1.7,
    /** Its nose and its tail, along Z, and half its width. */
    front: -3.9,
    rear: 3.6,
    half: 1.25,
    /** How high a full load and its cab stand off the ground. */
    top: 3.5,
    cab: 2.75,
  };
}

/** The lorry of workmodels.js, as `dumpTruck` gives it: its bed is hollow, and is filled from the floor up. */
function modelledTruck({ root, nodes, parts, follow }, fill) {
  const load = heaped(
    [
      [0.01, 1.14, 2.18],
      [1.02, 1.14, 2.2],
      [1.36, 0.8, 1.6, 0.05],
      [1.58, 0.35, 0.8, 0.1],
    ],
    fill,
  );
  load.name = 'load';
  nodes['bed.middle'].add(load);
  return {
    root,
    bed: nodes.bed,
    load,
    parts,
    follow,
    wheels: wheelsOf(nodes, name => name.startsWith('wheel.f')),
    pivot: 1.7,
    front: -3.95,
    rear: 3.6,
    half: 1.3,
    top: 3.1,
    cab: 3.05,
  };
}

/** The wheels among a model's parts, those whose name `steers` says yes to turning with the way it goes. */
const wheelsOf = (nodes, steers = () => false) =>
  Object.entries(nodes)
    .filter(([name]) => name.startsWith('wheel.'))
    .map(([name, node]) => wheelOf(node, node.position.y, steers(name)));

export function roller() {
  const model = workMachine('roller', { painted: YELLOW });
  if (model) {
    const { root, nodes, parts } = model;
    // The drum is a wheel like the two at the back.
    return { root, drum: nodes.drum, parts, wheels: [wheelOf(nodes.drum, 0.75), ...wheelsOf(nodes)], length: 4.85 };
  }
  const root = new THREE.Group();
  const parts = new PartsBuilder();
  for (const x of [-1.15, 1.15]) parts.box(0.15, 1, 1.7, YELLOW, { x, y: 0.95, z: -1.5 }); // drum frame
  parts.box(2.45, 0.2, 1.7, YELLOW, { y: 1.55, z: -1.5 });
  parts.box(0.6, 0.45, 0.9, DARK, { y: 1.1, z: -0.3 }); // articulation
  parts.box(1.9, 1.1, 2.3, YELLOW, { y: 1.35, z: 0.95 });
  // Seat under a canopy.
  parts.box(0.6, 0.5, 0.6, DARK, { y: 2.1, z: 0.7 });
  for (const x of [-0.85, 0.85]) {
    for (const z of [0.1, 1.6]) parts.box(0.08, 1.5, 0.08, DARK, { x, y: 2.65, z });
  }
  parts.box(1.9, 0.1, 1.7, YELLOW, { y: 3.42, z: 0.85 });
  root.add(parts.mesh());
  const drum = new PartsBuilder()
    .add(new THREE.CylinderGeometry(0.75, 0.75, 2.1, 12), '#6a6f6b', { rz: Math.PI / 2 })
    .box(2.12, 0.1, 0.12, '#565b57', { y: 0.7 })
    .mesh();
  drum.name = 'drum';
  drum.position.set(0, 0.75, -1.5);
  root.add(drum);
  // The drum is a wheel like the two at the back.
  const shape = wheelShape();
  const wheels = [wheelOf(drum, 0.75), ...[-0.78, 0.78].map(x => wheel(root, shape, x, 1.25, 0.62, 0.5))];
  return { root, drum, wheels, length: 4.6 };
}

export function grader() {
  const model = workMachine('grader', { painted: YELLOW });
  if (model) {
    const { root, nodes, parts } = model;
    return { root, parts, wheels: wheelsOf(nodes, name => name.startsWith('wheel.f')), pivot: 2.6, length: 8.98 };
  }
  const root = new THREE.Group();
  const parts = new PartsBuilder();
  // A long arched frame from the front axle back to the cab, with the blade slung under it.
  parts.box(0.5, 0.55, 4.6, YELLOW, { y: 1.75, z: -1.6 });
  parts.beam({ x: 0, y: 1.75, z: -3.9 }, { x: 0, y: 1, z: -4.2 }, 0.5, YELLOW, 0.5);
  parts.box(2, 0.3, 0.4, DARK, { y: 0.8, z: -4.1 }); // front axle
  parts.box(1.5, 0.15, 1.5, DARK, { y: 1.1, z: -1.2 }); // blade circle
  parts.box(0.3, 0.34, 0.3, DARK, { y: 1.31, z: -1.2 }); // hung from the frame
  parts.box(3.6, 0.65, 0.14, '#55585a', { y: 0.45, z: -1, ry: 0.45 }); // blade
  // Two arms down from the circle to the blade, where it crosses under them.
  for (const x of [-0.5, 0.5]) parts.box(0.12, 0.32, 0.12, DARK, { x, y: 0.92, z: -1 - x * Math.tan(0.45) });
  parts.box(1.7, 1.7, 1.6, YELLOW, { y: 2.45, z: 1 }); // cab
  parts.box(1.72, 1, 1.4, GLASS, { y: 2.65, z: 1 });
  parts.box(1.5, 1, 0.06, GLASS, { y: 2.65, z: 0.19 });
  parts.box(1.9, 0.12, 1.9, YELLOW, { y: 3.35, z: 1 });
  parts.box(1.8, 1.2, 2.1, YELLOW, { y: 1.6, z: 2.95 }); // engine
  parts.add(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 6), DARK, { x: 0.6, y: 2.5, z: 3.4 });
  root.add(parts.mesh());
  const shape = wheelShape();
  const wheels = [-0.95, 0.95].flatMap(x => [
    wheel(root, shape, x, -4.1, 0.55, 0.4, true),
    wheel(root, shape, x, 1.9, 0.6, 0.45),
    wheel(root, shape, x, 3.3, 0.6, 0.45),
  ]);
  /** The middle of its four back wheels, which don't steer. */
  return { root, wheels, pivot: 2.6, length: 8.4 };
}

/**
 * The skid steer loader: its lifting arms pivot at the back, and the bucket tilts on their front
 * ends. With `fill`, a colour, it has a bucketful of that to show.
 */
export function skidSteer({ fill = null } = {}) {
  const model = workMachine('skidsteer', { painted: CREAM, 'painted.arms': ORANGE });
  if (model) return modelledSkidSteer(model, fill);
  const root = new THREE.Group();
  const parts = new PartsBuilder();
  parts.box(1.4, 0.9, 2.2, CREAM, { y: 0.85 });
  parts.box(1.1, 1, 1.2, '#2f3430', { y: 1.75, z: -0.1 }); // cab cage
  parts.box(0.9, 0.8, 0.06, GLASS, { y: 1.75, z: -0.72 });
  parts.box(1.2, 0.1, 1.3, CREAM, { y: 2.3, z: -0.1 });
  root.add(parts.mesh());
  // Lifting arms along the sides, pivoting at the back, with the bucket on the front.
  const arms = new THREE.Group();
  arms.name = 'arms';
  arms.position.set(0, 1.9, 0.9);
  root.add(arms);
  const lift = new PartsBuilder();
  for (const x of [-0.82, 0.82]) lift.beam({ x, y: 0, z: 0 }, { x, y: -1.25, z: -2.3 }, 0.14, ORANGE, 0.26);
  arms.add(lift.mesh());
  const bucket = new THREE.Group();
  bucket.name = 'bucket';
  bucket.position.set(0, -1.25, -2.3);
  arms.add(bucket);
  bucket.add(new PartsBuilder().box(1.75, 0.55, 0.6, '#55585a', { y: -0.1, z: -0.25 }).mesh());
  let load = null;
  if (fill) {
    load = new PartsBuilder().box(1.55, 0.2, 0.42, fill, { y: 0.24, z: -0.25 }).mesh();
    load.name = 'bucketful';
    load.visible = false;
    load.userData.brim = 0.15;
    bucket.add(load);
  }
  const shape = wheelShape();
  const wheels = [-0.85, 0.85].flatMap(x => [-0.72, 0.72].map(z => wheel(root, shape, x, z, 0.38, 0.3)));
  return {
    root,
    arms,
    bucket,
    load,
    wheels,
    length: 3.4,
    /** How far ahead of its middle the edge of its bucket is. */
    reach: 1.95,
    /** Its arms, and its bucket against the level: carrying, carrying a load, flat on the ground, and tipping. */
    poses: {
      carry: { arms: 0.1, bucket: 0.1 },
      loaded: { arms: 0.1, bucket: 0.5 },
      down: { arms: -0.115, bucket: 0 },
      tipping: { arms: 0.22, bucket: -0.8 },
    },
  };
}

/** The skid steer of workmodels.js, as `skidSteer` gives it. */
function modelledSkidSteer({ root, nodes, parts, follow }, fill) {
  let load = null;
  if (fill) {
    load = heaped(
      [
        [-0.13, 0.83, 0.2, 0.02],
        [0.12, 0.84, 0.3, -0.02],
        [0.32, 0.82, 0.22, 0.06],
        [0.46, 0.5, 0.1, 0.1],
      ],
      fill,
    );
    load.name = 'bucketful';
    load.visible = false;
    load.userData.brim = -0.13;
    nodes['bucket.inside'].add(load);
  }
  return {
    root,
    arms: nodes.arms,
    bucket: nodes.bucket,
    load,
    parts,
    follow,
    wheels: wheelsOf(nodes),
    length: 3.41,
    reach: 2.21,
    // It lifts well clear of the heap before it tips, as its bucket's edge swings down below its hinge.
    poses: {
      carry: { arms: 0.1, bucket: 0.1 },
      loaded: { arms: 0.12, bucket: 0.45 },
      down: { arms: 0, bucket: 0 },
      tipping: { arms: 0.42, bucket: -0.8 },
    },
  };
}

// --- The site ---------------------------------------------------------------

function buildSurfaces(scene) {
  const end = path.length;
  const stretch = (from, to) => s => s < from || s > to;
  // The asphalt is laid just like the upland road's, with the same dashed line down the middle.
  // It tucks under the edge of the ring where it joins it, and stops square across.
  const dashes = s => s % 9 > 4.5;
  const line = stretch(HALF_WIDTH + 1, asphalt - 2);
  const surfaces = [
    ribbonGeometry(path, HALF_WIDTH, ASPHALT, { lift: 0.06, verge: 0.6, skip: stretch(HALF_WIDTH - 1.5, asphalt) }),
    ribbonGeometry(path, 0.1, '#eeece2', { lift: 0.1, across: 1, skip: s => line(s) || dashes(s) }),
    ribbonGeometry(path, HALF_WIDTH, '#a9a395', { lift: 0.05, verge: 0.8, skip: stretch(asphalt - 1, gravel) }),
    ribbonGeometry(path, HALF_WIDTH + 0.8, '#9c8466', { lift: 0.04, verge: 1, skip: stretch(gravel - 1, end) }),
    junctionCorners(7),
  ];
  scene.add(ribbonMesh(mergeGeometries(surfaces)));
}

/**
 * Asphalt that rounds off the two corners where the new road meets the ring, so it opens out
 * into the junction like a real side road instead of butting square against the ring. Each
 * fills its corner out to a quarter circle `radius` across, from a point tucked under both
 * roads, in small pieces draped over the ground.
 */
function junctionCorners(radius) {
  // `u` across the new road and `v` along it, from the middle of the ring, so the corners meet
  // the road's edges exactly. They reach a little under the ring's edge, which doesn't run
  // quite square to the road in this frame.
  const at = (u, v) => path.offset(v, u);
  const under = 0.3;
  // With a fourth number that is none, as the ribbons' colours have (see ribbonGeometry).
  const color = [...new THREE.Color(ASPHALT).toArray(), 0];
  const positions = [];
  const normals = [];
  const colors = [];
  const triangle = (a, b, c) => {
    const up = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
    if (Math.abs(up) < 1e-6) return;
    for (const { x, z } of up > 0 ? [a, b, c] : [a, c, b]) {
      positions.push(x, terrainHeight(x, z) + 0.05, z);
      const normal = new THREE.Vector3(
        terrainHeight(x - 1, z) - terrainHeight(x + 1, z),
        2,
        terrainHeight(x, z - 1) - terrainHeight(x, z + 1),
      ).normalize();
      normals.push(normal.x, normal.y, normal.z);
      colors.push(...color);
    }
  };
  const around = 8;
  const outward = 4;
  for (const side of [-1, 1]) {
    const corner = { u: side * (HALF_WIDTH - 0.8), v: HALF_WIDTH - 0.8 };
    const arc = Array.from({ length: around + 1 }, (_, i) => {
      const a = (i / around) * (Math.PI / 2);
      return {
        u: side * (HALF_WIDTH + radius * (1 - Math.cos(a))),
        v: HALF_WIDTH - under + radius * (1 - Math.sin(a)),
      };
    });
    const point = (i, k) => at(lerp(corner.u, arc[i].u, k / outward), lerp(corner.v, arc[i].v, k / outward));
    for (let i = 0; i < around; i++) {
      for (let k = 0; k < outward; k++) {
        triangle(point(i, k), point(i + 1, k), point(i + 1, k + 1));
        triangle(point(i, k), point(i + 1, k + 1), point(i, k + 1));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setAttribute('verge', unverged(positions.length / 3));
  // Indexed like the ribbons it is merged with.
  geometry.setIndex(Array.from({ length: positions.length / 3 }, (_, i) => i));
  return geometry;
}

/** The cabin, the pipes, the cones and the boards. `inTheWay(x, z)` is true where a machine drives or a heap lies, and no cone stands. */
function buildClutter(parts, obstacles, inTheWay) {
  const add = (geometry, color, spot, extra = {}) =>
    parts.add(geometry, color, {
      x: spot.x,
      y: spot.y + (extra.y ?? 0),
      z: spot.z,
      ry: extra.ry ?? spot.heading,
      ...extra.t,
    });

  // The site cabin and a portable toilet, near the end of the asphalt.
  const cabin = roadside(asphalt - 4, -10);
  const turn = cabin.heading;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const near = (lx, lz) => ({ x: cabin.x + lx * cos + lz * sin, y: cabin.y, z: cabin.z - lx * sin + lz * cos });
  add(blockGeometry(2.4, 6, 0, 2.6, { ground: false, under: 0.35 }), '#4e7fa8', cabin, { y: 0.3 });
  add(new THREE.BoxGeometry(2.5, 0.12, 6.1), '#e8e4da', cabin, { y: 2.95 });
  // Steel posts up its corners and a rail along the foot of each long side.
  for (const lx of [-1.18, 1.18]) {
    for (const lz of [-2.98, 2.98])
      add(new THREE.BoxGeometry(0.14, 2.62, 0.14), '#e8e4da', near(lx, lz), { y: 1.59, ry: turn });
    add(new THREE.BoxGeometry(0.1, 0.16, 5.86), '#e8e4da', near(lx, 0), { y: 0.37, ry: turn });
  }
  // Its window, lit after dark, and its door up two steps, in the side that faces the road.
  const side = (lz, up) => ({ ...near(1.2, lz), y: cabin.y + up, ry: turn + Math.PI / 2 });
  const plain = { ...WINDOWS.shed, frame: '#e8e4da', bars: [1, 0] };
  addWindow(parts, side(-1.2, 1.9), { width: 1.3, height: 0.8, style: plain, lit: true });
  // And two in the side that faces the fields, one of them lit.
  for (const lz of [-1.4, 1.4]) {
    const back = { ...near(-1.2, lz), y: cabin.y + 1.9, ry: turn - Math.PI / 2 };
    addWindow(parts, back, { width: 1.3, height: 0.8, style: plain, lit: lz < 0 });
  }
  addDoor(parts, side(1.4, 0.33), { width: 0.85, height: 1.9, color: '#e8e4da', frame: '#3f6a8e', rise: 0.33 });
  for (const lz of [-2.6, 2.6])
    add(new THREE.BoxGeometry(2.2, 0.3, 0.4), '#8e8b80', near(0, lz), { y: 0.15, ry: turn });
  const toilet = { ...near(0, 4.2), heading: turn };
  add(new THREE.BoxGeometry(1.1, 2.2, 1.1), '#3d6fa8', toilet, { y: 1.1 });
  add(new THREE.BoxGeometry(1.2, 0.1, 1.2), '#e8e4da', toilet, { y: 2.25 });
  obstacles.push({ ...near(0, -0.5), radius: 2.4 }, { ...near(0, 2), radius: 2 }, { ...toilet, radius: 0.8 });

  // Concrete pipes, stacked, a little into the ground so they lie on it along the slope.
  const pipes = roadside((asphalt + gravel) / 2, -8);
  for (const [lx, ly] of [
    [-0.6, 0.45],
    [0.6, 0.45],
    [0, 1.4],
  ]) {
    const spot = { ...pipes, x: pipes.x + lx * Math.cos(pipes.heading), z: pipes.z - lx * Math.sin(pipes.heading) };
    add(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 10), '#b9b6ad', spot, { y: ly, t: { rx: Math.PI / 2 } });
    for (const end of [-1, 1]) {
      const cap = {
        ...spot,
        x: spot.x - Math.sin(pipes.heading) * end * 1.11,
        z: spot.z - Math.cos(pipes.heading) * end * 1.11,
      };
      add(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 10), '#4a4b45', cap, { y: ly, t: { rx: Math.PI / 2 } });
    }
  }
  obstacles.push({ x: pipes.x, z: pipes.z, radius: 1.6 });

  // Cones along both edges of the unfinished stretch, with gaps where the machines come and go or a heap lies.
  for (let s = asphalt + 2; s < path.length; s += 6) {
    for (const side of [-1, 1]) {
      const spot = roadside(s, side * (HALF_WIDTH + 0.5));
      if (inTheWay(spot.x, spot.z)) continue;
      add(new THREE.ConeGeometry(0.25, 0.75, 8), '#e2672f', spot, { y: 0.37 });
      add(new THREE.CylinderGeometry(0.16, 0.19, 0.12, 8), '#f1ede2', spot, { y: 0.42 });
    }
  }
  // Striped barrier boards where the asphalt ends, leaving the middle open.
  for (const side of [-1, 1]) {
    const spot = roadside(asphalt, side * (HALF_WIDTH - 0.6));
    for (let i = 0; i < 4; i++) {
      const lx = (i - 1.5) * 0.4;
      const piece = { ...spot, x: spot.x + lx * Math.cos(spot.heading), z: spot.z - lx * Math.sin(spot.heading) };
      add(new THREE.BoxGeometry(0.4, 0.28, 0.05), i % 2 ? '#f2efe6' : '#c8302a', piece, { y: 0.95 });
    }
    for (const lx of [-0.7, 0.7]) {
      add(
        new THREE.BoxGeometry(0.06, 1, 0.3),
        DARK,
        { ...spot, x: spot.x + lx * Math.cos(spot.heading), z: spot.z - lx * Math.sin(spot.heading) },
        { y: 0.5 },
      );
    }
  }
}

/** How the lorry drives: forwards down the road and back from the tip, and in reverse. */
const LORRY = {
  forward: { cruise: 3.2, pull: 0.6, brake: 0.8 },
  reverse: { cruise: 1.5, pull: 0.5, brake: 0.8 },
};
/** How many bucketfuls fill the lorry, and how fast its load is seen to rise under one, in lorryfuls a second. */
const BUCKETS = 5;
const RISE = 0.16;
/** How far the lorry's bed tips, how long it takes to go up, stays up and comes down, in seconds. */
const TIP = { angle: 0.85, up: 4, held: 3, down: 4 };
/** How the roller, the grader and the skid steer drive. */
const SHUTTLE = { pull: 0.5, brake: 0.6 };
const SKID = {
  forward: { cruise: 1.6, pull: 1.1, brake: 1.3 },
  reverse: { cruise: 1.2, pull: 0.9, brake: 1.3 },
  creep: { cruise: 0.45, pull: 0.6, brake: 1.3 },
  /** How far from the heap's middle the edge of its bucket stops, how far it creeps in with it down, and how tightly it turns. */
  stop: 3.3,
  push: 1.2,
  turn: 1.9,
  /** How fast its arms and its bucket turn, in radians a second. */
  arms: 0.6,
  bucket: 1.2,
};
/** How long a machine stands between going one way and going the other, in seconds. */
const PAUSE = 0.8;
/** How near the car is to a machine's way for the machine to wait for it, in metres. */
const WAIT = 4.5;

const ease = u => smoothstep(u, 0, 1);

/** A turning part eased from where it is to an angle: `send` it somewhere, and `move` it on until it is there. */
function hinge(node) {
  return { node, from: 0, to: 0, time: 0, length: 0 };
}
function send(part, to, rate) {
  part.from = part.node.rotation.x;
  part.to = to;
  part.time = 0;
  part.length = (1.5 * Math.abs(to - part.from)) / rate;
}
function move(part, dt) {
  if (part.time >= part.length) return true;
  part.time = Math.min(part.length, part.time + dt);
  part.node.rotation.x = lerp(part.from, part.to, ease(part.time / part.length));
  return part.time >= part.length;
}

/** Where a point (lx across, lz back) of something at `at` ({ x, z, heading }) is on the ground. */
function beside(at, lx, lz) {
  const sin = Math.sin(at.heading);
  const cos = Math.cos(at.heading);
  return { x: at.x + lx * cos + lz * sin, z: at.z - lx * sin + lz * cos };
}

export function buildRoadworks(scene, obstacles) {
  buildSurfaces(scene);

  // --- The lorry's way: down the road from beside the excavator, and backwards round to the tip. ---
  const truck = dumpTruck();
  const loading = roadside(path.length, -2.6);
  const turning = roadside(path.length - 19.2, -2.6);
  const down = headingOf(turning.x - loading.x, turning.z - loading.z);
  const road = createCourse({ x: loading.x, z: loading.z, heading: down }, [
    { ahead: Math.hypot(turning.x - loading.x, turning.z - loading.z) },
  ]);
  // It backs out of the road to its left as it faces, tail first, a quarter of the way round.
  const bay = createCourse({ ...road.at(road.length), heading: down + Math.PI }, [{ turn: Math.PI / 2, radius: 8 }]);
  /** Each stretch of its round: the course, which way along it, which way it faces on it and how it drives. */
  const legs = {
    away: { course: road, back: false, faces: 0, drive: LORRY.forward, next: 'backing' },
    backing: { course: bay, back: false, faces: Math.PI, drive: LORRY.reverse, next: 'tipping' },
    returning: { course: bay, back: true, faces: Math.PI, drive: LORRY.forward, next: 'reversing' },
    reversing: { course: road, back: true, faces: 0, drive: LORRY.reverse, next: 'loading' },
  };
  const spot = { x: 0, z: 0, heading: 0 };
  /** Where the lorry's back axles are, `s` metres along a leg. */
  const onLeg = (leg, s) => {
    leg.course.at(leg.back ? leg.course.length - s : s, spot);
    spot.heading += leg.faces;
    return spot;
  };
  /** Where the lorry stands to be loaded: its middle, the middle of its bed and of its cab. */
  const parked = {
    x: loading.x - Math.sin(down) * truck.pivot,
    z: loading.z - Math.cos(down) * truck.pivot,
    heading: down,
  };
  const bedAt = beside(parked, 0, 1);
  const cabAt = beside(parked, 0, -2.9);

  // --- The skid steer's way: into the gravel heap, back out, across to where it tips, and back. ---
  const pile = heapOf('gravel');
  const loader = skidSteer({ fill: pile.color });
  const stop = SKID.stop + loader.reach;
  const near = path.nearest(pile.x, pile.z).sample;
  const far = Math.hypot(near.x - pile.x, near.z - pile.z);
  /** From the heap towards the road, and square to that the way the road runs on, as headings. */
  const inward = headingOf(near.x - pile.x, near.z - pile.z);
  const onward = inward - Math.PI / 2;
  const foot = { x: pile.x + ((near.x - pile.x) / far) * stop, z: pile.z + ((near.z - pile.z) / far) * stop };
  const span = 2 * SKID.turn;
  const outOfHeap = createCourse({ ...foot, heading: inward }, [{ turn: Math.PI / 2, radius: SKID.turn }]);
  const toTip = createCourse({ ...outOfHeap.at(outOfHeap.length), heading: onward }, [{ ahead: span }]);
  const awayFromTip = createCourse({ ...toTip.at(span), heading: onward + Math.PI }, [
    { turn: -Math.PI / 2, radius: SKID.turn },
  ]);
  const toHeap = createCourse({ ...awayFromTip.at(awayFromTip.length), heading: inward + Math.PI }, [{ ahead: span }]);

  // Cones stand clear of where the lorry and the skid steer go.
  const swept = [];
  for (const leg of [legs.away, legs.backing]) {
    for (let s = 0; s <= leg.course.length; s += 0.5) {
      const at = onLeg(leg, s);
      swept.push({
        x: at.x,
        z: at.z,
        heading: at.heading,
        back: truck.pivot,
        front: truck.front,
        rear: truck.rear,
        half: truck.half,
      });
    }
  }
  for (const course of [outOfHeap, toTip, awayFromTip, toHeap]) {
    for (let s = 0; s <= course.length; s += 0.5)
      swept.push({ ...course.at(s), back: 0, front: -loader.reach, rear: 1.2, half: 0.95 });
  }
  const inTheWay = (x, z) =>
    heaps.some(heap => Math.hypot(x - heap.x, z - heap.z) < heap.radius + 0.4) ||
    swept.some(at => {
      const dx = x - at.x;
      const dz = z - at.z;
      const across = dx * Math.cos(at.heading) - dz * Math.sin(at.heading);
      const behind = dx * Math.sin(at.heading) + dz * Math.cos(at.heading) + at.back;
      return Math.abs(across) < at.half + 0.9 && behind > at.front - 0.9 && behind < at.rear + 0.9;
    });
  const parts = new PartsBuilder();
  buildClutter(parts, obstacles, inTheWay);
  const clutter = parts.mesh();
  scene.add(clutter);

  // --- The excavator, just past the end of the road, with the ground it has broken out on its right. ---
  const end = roadside(path.length + 5);
  const digger = excavator({ fill: EARTH });
  stand(digger, end.x, end.z, end.heading, ground);
  scene.add(digger.root);
  obstacles.push({ x: end.x, z: end.z, radius: digger.sweep });
  const { leans } = digger;
  const arm = createArm({ near: 3.2, ...digger });
  const cut = heapOf('cut');
  const towards = headingOf(cut.x - end.x, cut.z - end.z);
  const apart = Math.hypot(cut.x - end.x, cut.z - end.z);
  /** A point `out` metres from the excavator towards the heap, `aside` radians round, `y` above the ground there. */
  const reachTo = (out, aside, y) => {
    const x = end.x - Math.sin(towards + aside) * out;
    const z = end.z - Math.cos(towards + aside) * out;
    return { x, y: ground(x, z) + y, z };
  };
  const swing = angleDelta(end.heading, towards);
  const rest = arm.aim(reachTo(apart - cut.radius - 0.2, 0, 0.08), leans.rest, swing);
  // What stands in the bucket's way: the lorry where it is loaded, the heap, and its own tracks.
  const level = ground(parked.x, parked.z);
  const bed = { x: bedAt.x, z: bedAt.z, halfX: truck.half, halfZ: 2.3, rotation: down, top: level + truck.top };
  const cab = { x: cabAt.x, z: cabAt.z, halfX: truck.half, halfZ: 0.95, rotation: down, top: level + truck.cab };
  const heap = { x: cut.x, z: cut.z, radius: cut.radius, top: ground };
  const tracks = { x: end.x, z: end.z, halfX: 1.63, halfZ: 2.1, rotation: end.heading, top: end.y + 1.05 };
  const things = [bed, cab, heap, tracks];
  // Over the middle of the bed, as low as clears a full load, curled to carry and then turned out.
  const over = arm.aim({ x: bedAt.x, y: bed.top + arm.sweep + 0.36, z: bedAt.z }, leans.carry, swing - 2, true);
  const tipped = { ...over, lean: leans.tip };
  // Three places to dig, side by side: into the heap with the teeth down, and curled up through it.
  const digs = [-0.15, 0, 0.15].map(aside => ({
    into: arm.aim(reachTo(apart - cut.radius * 0.55, aside, -0.15), leans.dig, swing),
    full: arm.aim(reachTo(apart - cut.radius * 1.02, aside, 0.45), leans.carry, swing),
  }));
  // Held up while the car is under it: clear of the car's roof, and drawn in.
  const digging = createDigging(arm, { rest, digs, over, tipped, things, heap, hold: { up: 5.2, out: 6 } });
  const { work } = digging;
  const sector = { middle: (over.swing + swing) / 2, half: Math.abs(over.swing - swing) / 2 + 0.6, far: apart + 2.6 };
  /** Whether the car is where the arm goes: near the machine, or further out between the heap and the lorry. */
  const inReach = player => {
    if (!player) return false;
    const off = Math.hypot(player.x - end.x, player.z - end.z);
    if (off < 5) return true;
    const round = angleDelta(end.heading + sector.middle, headingOf(player.x - end.x, player.z - end.z));
    return off < sector.far && Math.abs(round) < sector.half;
  };

  // --- The machines that go to and fro. ---
  const roll = roller();
  const grade = grader();
  for (const machine of [truck, roll, grade, loader]) scene.add(machine.root);
  const shuttles = [
    { machine: roll, side: 1.1, from: asphalt + 3, to: gravel - 11.5, cruise: 1.5, wait: 1.5, way: 1 },
    { machine: grade, side: -2.4, from: asphalt + 2.4, to: gravel - 7.1, cruise: 1.1, wait: 3, way: -1 },
  ];
  for (const each of shuttles) {
    Object.assign(each, { run: { s: 0, speed: 0 }, pause: 0, drive: { ...SHUTTLE, cruise: each.cruise } });
  }
  const lifting = { arms: hinge(loader.arms), bucket: hinge(loader.bucket) };
  /** Sends the skid steer's arms and bucket to a pose: the bucket's angle is against the level. */
  const pose = ({ arms, bucket }) => {
    send(lifting.arms, arms, SKID.arms);
    send(lifting.bucket, bucket - arms, SKID.bucket);
  };
  /**
   * The skid steer's round, a step at a time: a stretch to drive (a course, the way it faces on it,
   * how it drives and how far along it stops) or a pose for its arms and bucket, or both.
   */
  const { poses } = loader;
  const round = [
    { course: toHeap, faces: 0, drive: SKID.forward, to: span - SKID.push },
    { pose: poses.down },
    { course: toHeap, faces: 0, drive: SKID.creep, to: span, from: span - SKID.push },
    { pose: poses.loaded, load: true },
    { course: outOfHeap, faces: Math.PI, drive: SKID.reverse, to: outOfHeap.length },
    { course: toTip, faces: 0, drive: SKID.forward, to: span },
    { pose: poses.tipping, load: false },
    { pose: poses.carry },
    { course: awayFromTip, faces: Math.PI, drive: SKID.reverse, to: awayFromTip.length },
  ];
  loader.arms.rotation.x = poses.carry.arms;
  loader.bucket.rotation.x = poses.carry.bucket - poses.carry.arms;

  // Every wheel built in code is drawn in one call: each machine's own are hidden, and copied into
  // this as they stand. A modelled machine's wheels are drawn with the rest of it.
  const machines = [truck, roll, grade, loader];
  const wheels = machines.flatMap(machine => machine.wheels.filter(each => each.node.name === 'wheel'));
  for (const each of wheels) each.node.visible = false;
  const rolling = wheels.length ? new THREE.InstancedMesh(wheelShape(), vertexColorMaterial, wheels.length) : null;
  if (rolling) {
    rolling.castShadow = true;
    rolling.userData.whole = true;
    rolling.frustumCulled = false;
    scene.add(rolling);
  }
  const drawn = [digger.root, ...machines.map(machine => machine.root), rolling].filter(Boolean);

  const state = {
    /** What the lorry is doing, how far along that stretch, how full it is and how long it has been tipping. */
    lorry: 'loading',
    run: { s: 0, speed: 0 },
    fill: 2 / BUCKETS,
    /** How full it looks: a bucketful takes a moment to settle in. */
    heaped: 2 / BUCKETS,
    tipping: 0,
    pause: 0,
    /** The skid steer's step, and how far along its stretch. */
    step: 0,
    on: 0,
    still: 0,
    drive: { s: 0, speed: 0 },
    /** Whether the skid steer has a bucketful, and how full its bucket looks. */
    scooped: false,
    scoop: 0,
  };
  const colliders = [];
  /** The circles the machines stand in, made once and put where each machine is. */
  const rows = {
    lorry: [-2.7, -0.9, 0.9, 2.7].map(along => ({ x: 0, z: 0, radius: 1.35, along })),
    roller: [-1.5, 0.2, 1.6].map(along => ({ x: 0, z: 0, radius: 1.25, along })),
    grader: [-3.6, -1.2, 1.2, 3.2].map(along => ({ x: 0, z: 0, radius: 1.25, along })),
    loader: [-1.2, 0.3].map(along => ({ x: 0, z: 0, radius: 1.05, along })),
    arm: [
      { x: 0, z: 0, radius: 1 },
      { x: 0, z: 0, radius: 1 },
    ],
  };
  const hingeAt = new THREE.Vector3();
  /** Puts a machine's circles along its length and counts them in. */
  const solid = (list, root) => {
    const sin = Math.sin(root.rotation.y);
    const cos = Math.cos(root.rotation.y);
    for (const row of list) {
      row.x = root.position.x + sin * row.along;
      row.z = root.position.z + cos * row.along;
      colliders.push(row);
    }
  };
  /** Whether the car is in a machine's way: within `reach` of a point `ahead` metres along the way it is going. */
  const blocked = (player, at, ahead, reach = WAIT) => {
    if (!player) return false;
    const x = at.x - Math.sin(at.heading) * ahead;
    const z = at.z - Math.cos(at.heading) * ahead;
    return Math.hypot(player.x - x, player.z - z) < reach;
  };

  /** The excavator: a bucketful after another into the lorry while it stands there, then to rest. */
  function dig(dt, player) {
    const more = state.lorry === 'loading' && state.fill < 1 - 1e-6;
    if (digging.step(dt, inReach(player), more)) state.fill = Math.min(1, state.fill + 1 / BUCKETS);
    showBucketful(digger.load, digging.full);
  }

  /** The lorry: loaded, down the road, backwards to the tip, tipped, and back the way it came. */
  function haul(dt, player) {
    const leg = legs[state.lorry];
    if (leg) {
      // It waits for the car in front of its nose, or behind its tail when it is backing.
      const at = onLeg(leg, state.run.s);
      const reversing = leg.drive === LORRY.reverse;
      const ahead = reversing ? -(truck.rear - truck.pivot + 3) : truck.pivot - truck.front + 3;
      if (state.pause > 0) state.pause -= dt;
      else if (moveAlong(state.run, leg.course.length, leg.drive, dt, blocked(player, at, ahead))) {
        state.lorry = leg.next;
        state.run.s = 0;
        state.tipping = 0;
        state.pause = PAUSE;
      }
    } else if (state.lorry === 'tipping') {
      state.tipping += dt;
      const { up, held, down: lowering } = TIP;
      const raised = ease(state.tipping / up) * (1 - ease((state.tipping - up - held) / lowering));
      truck.bed.rotation.x = TIP.angle * raised;
      // The load slides out once the bed is most of the way up.
      state.fill = Math.min(state.fill, clamp(1 - (state.tipping - up * 0.7) / (held + up * 0.3), 0, 1));
      if (state.tipping >= up + held + lowering) {
        state.lorry = 'returning';
        state.pause = PAUSE;
      }
    } else if (
      state.fill >= 1 - 1e-6 &&
      (digging.task === 'resting' || (digging.task === 'homing' && work.progress > 0.5))
    ) {
      // Full, and the bucket out of the way.
      state.lorry = 'away';
      state.pause = PAUSE;
    }
    const now = legs[state.lorry];
    const at = now
      ? onLeg(now, state.run.s)
      : state.lorry === 'tipping'
        ? onLeg(legs.backing, bay.length)
        : onLeg(legs.away, 0);
    ride(truck, at, ground, dt);
    state.heaped = Math.min(state.fill, state.heaped + RISE * dt);
    showLoad(truck.load, state.heaped, BUCKETS, 0.2);
  }

  /** The roller and the grader: forwards to the far end of their stretch and backwards to the near one. */
  function shuttle(each, dt, player) {
    const { machine, run } = each;
    /** Where it is on the road, facing the far end whichever way it goes. */
    const here = () => {
      const p = path.offset(each.way > 0 ? each.from + run.s : each.to - run.s, each.side);
      spot.x = p.x;
      spot.z = p.z;
      spot.heading = headingOf(p.dx, p.dz);
      return spot;
    };
    const waits = blocked(player, here(), each.way * (machine.length / 2 + 2));
    if (each.pause > 0) each.pause -= dt;
    else if (moveAlong(run, each.to - each.from, each.drive, dt, waits)) {
      each.way = -each.way;
      run.s = 0;
      each.pause = each.wait;
    }
    ride(machine, here(), ground, dt);
  }

  /** The skid steer: one step of its round after another. */
  function fetch(dt, player) {
    const step = round[state.step];
    let done = true;
    if (step.pose) {
      if (step !== lifting.step) {
        lifting.step = step;
        pose(step.pose);
      }
      const arms = move(lifting.arms, dt);
      const bucket = move(lifting.bucket, dt);
      done = arms && bucket;
      const through = lifting.bucket.length > 0 ? lifting.bucket.time / lifting.bucket.length : 1;
      if (step.load !== undefined && through > 0.55) state.scooped = step.load;
    }
    if (step.course) {
      const at = step.course.at(state.drive.s, spot);
      at.heading += step.faces;
      const ahead = step.drive === SKID.reverse ? -2.5 : 3;
      if (state.still > 0) {
        state.still -= dt;
        done = false;
      } else done = moveAlong(state.drive, step.to, step.drive, dt, blocked(player, at, ahead, 3.5));
    }
    if (done) {
      state.step = (state.step + 1) % round.length;
      const next = round[state.step];
      if (next.course) {
        state.on = state.step;
        state.drive.s = next.from ?? 0;
        state.still = PAUSE / 2;
      }
    }
    state.scoop = clamp(state.scoop + (state.scooped ? 1 : -1) * 2.5 * dt, 0, 1);
    showBucketful(loader.load, state.scoop);
    // It stands on the stretch it last drove, as far along it as it got.
    const on = round[state.on];
    const at = on.course.at(state.drive.s, spot);
    at.heading += on.faces;
    ride(loader, at, ground, dt);
  }

  const update = (dt, player) => {
    // From further off the machines are specks; skip drawing them.
    const inSight = !player || Math.hypot(player.x - ROADWORKS.site.x, player.z - ROADWORKS.site.z) < 330;
    for (const each of drawn) each.visible = inSight;
    dig(dt, player);
    haul(dt, player);
    for (const each of shuttles) shuttle(each, dt, player);
    fetch(dt, player);
    wheels.forEach((each, i) => {
      each.node.updateMatrixWorld();
      rolling.setMatrixAt(i, each.node.matrixWorld);
    });
    if (rolling) rolling.instanceMatrix.needsUpdate = true;
    colliders.length = 0;
    solid(rows.lorry, truck.root);
    solid(rows.roller, roll.root);
    solid(rows.grader, grade.root);
    solid(rows.loader, loader.root);
    // The bucket is solid too while it is low enough to be driven into, and so is the way under the arm to it.
    arm.hingeAt(work.pose, hingeAt);
    if (hingeAt.y - end.y < 3.4) {
      const [bucket, under] = rows.arm;
      bucket.x = hingeAt.x;
      bucket.z = hingeAt.z;
      under.x = (hingeAt.x + end.x) / 2;
      under.z = (hingeAt.z + end.z) / 2;
      colliders.push(bucket, under);
    }
  };
  // Everything is put in its place now, so the landmark's reach is where it stands and not the world's origin.
  update(0, null);

  const hinges = (...list) => list.map(([name, node, axis, limit]) => ({ name, node, axis, limit }));
  return {
    /** Circles round the moving machines, for collisions. */
    colliders,
    update,
    getState: () => ({
      ...state,
      /** What the excavator is doing, whether it is held up for the car, and where its bucket's hinge is. */
      task: digging.task,
      held: work.held,
      bucket: arm.hingeAt(work.pose, new THREE.Vector3()),
    }),
    /** What moves here and what it may do, for the check that it moves as machines do (see dev/motion.js). */
    statics: [{ name: 'cabin, pipes and cones', object: clutter }],
    machines: [
      {
        name: 'excavator',
        root: digger.root,
        parts: digger.parts,
        joints: hinges(
          ['swing', digger.upper, 'y', RATES.swing],
          ['boom', digger.boom, 'x', RATES.boom],
          ['stick', digger.stick, 'x', RATES.stick],
          ['bucket', digger.bucket, 'x', RATES.bucket],
        ),
        digs: [{ x: cut.x, z: cut.z, radius: cut.radius + 0.8 }],
      },
      {
        name: 'lorry',
        root: truck.root,
        parts: truck.parts,
        wheels: truck.wheels,
        pivot: truck.pivot,
        joints: hinges(['bed', truck.bed, 'x', 0.4]),
        speed: 3.5,
        turn: 0.6,
        pull: 1.8,
      },
      { name: 'roller', root: roll.root, parts: roll.parts, wheels: roll.wheels, speed: 1.8, turn: 0.3, pull: 1.4 },
      {
        name: 'grader',
        root: grade.root,
        parts: grade.parts,
        wheels: grade.wheels,
        pivot: grade.pivot,
        speed: 1.4,
        turn: 0.3,
        pull: 1.4,
      },
      {
        name: 'skid steer',
        root: loader.root,
        parts: loader.parts,
        wheels: loader.wheels,
        joints: hinges(['arms', loader.arms, 'x', SKID.arms], ['bucket', loader.bucket, 'x', SKID.bucket + SKID.arms]),
        speed: 1.9,
        turn: 1,
        pull: 2.8,
        digs: [pile, heapOf('laid')].map(each => ({ x: each.x, z: each.z, radius: each.radius + 0.6 })),
      },
    ],
  };
}
