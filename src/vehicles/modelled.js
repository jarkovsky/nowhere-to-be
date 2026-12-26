// The vehicles whose shapes are models made in Blender (see models/README.md and
// world/models.js) rather than boxes typed in: which they are, and what the garage and the
// traffic build each of them from. A vehicle with no row in the table here, or whose file could
// not be had, is built in code as before.
import * as THREE from 'three';
import { PartsBuilder, smoothColorMaterial } from '../world/build.js';
import { model } from '../world/models.js';
import { sheenOfSky } from '../world/reflection.js';

/**
 * Each modelled vehicle by its id in the garage: the `file` it is (models/<file>.glb) and the few
 * things a file cannot say. `tent` is how long a roof tent it carries and how far out from its
 * middle the tent's `ladder` hangs, clear of its side; `voice` is its engine and horn, as the
 * builders in car.js give them, and `camera` how many times further back than usual the camera
 * stands, for a big one. Where its wheels, lamps, plates and fittings are, how big it is and its
 * colours all come from the file. How it drives is in core/handling.js, under the same id.
 */
export const MODELLED = {
  offroader: { file: 'offroader', tent: { length: 2, ladder: 1.14 } },
  rv: { file: 'rv', tent: { length: 2, ladder: 1.12 }, voice: { engine: 1.05, diesel: 0.35 } },
};

/** A garage vehicle stands with the ground this far below its origin; a model has it at its origin. */
const STAND = 0.06;
/** Further from the camera than this, in metres, a modelled vehicle is drawn as its far shape. */
export const FAR_SHAPE = 150;

let asked = true;

/**
 * Whether the models are asked for at all. The tests turn them off to build every vehicle in
 * code, as the game does when the file of models could not be fetched.
 */
export function useModels(on) {
  asked = on;
}

/** The model of the vehicle called `id`, or null if it is not one of the modelled ones or its file is missing. */
export function modelOf(id) {
  return asked && Object.hasOwn(MODELLED, id) ? model(MODELLED[id].file) : null;
}

/**
 * Satin paint for a modelled body: lit softly round its curves, with a broad glint of the sun
 * and a little of the sky where it is seen at a low angle, more of both in the rain. Its corners
 * carry the share of `color` each takes, white in the open and darker in the hollows; with `own`
 * they carry its colours instead, and what is all but black among them (bumpers, tyres, arches)
 * stays matt.
 */
export function satinPaint(color = '#ffffff', { own = false } = {}) {
  const paint = new THREE.MeshPhongMaterial({ color, vertexColors: true, shininess: 38, specular: '#3d3a33' });
  return sheenOfSky(paint, { facing: 0.015, glance: 0.2, wet: 0.9, dark: own ? [0.035, 0.14] : [0.45, 0.95] });
}

/** The same paint in the colours of its corners alone: the modelled traffic, and the friends parked at the depot. */
export const satinMaterial = satinPaint('#ffffff', { own: true });

/** Glass: dark, with the sky in it, and a glint of the sun. It stays clean of the mud. */
export const glassMaterial = sheenOfSky(
  new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: '#59626a' }),
  { facing: 0.09, glance: 0.7, wet: 0.25, solid: true },
);

/** The windows of a far shape, which has no glass of its own: about the colour the sky gives the glass near to. */
export const FAR_GLASS = new THREE.Color('#4b5964');

/** Where a node stands on a garage vehicle: as in its model, lifted clear of the ground under the origin. */
const placeOf = node => new THREE.Matrix4().makeTranslation(0, STAND, 0).multiply(node.modelMatrix);

/** A copy of a node's shape where it stands on a garage vehicle, with its own colours, or null if there is no such node. */
function shapeOf(node) {
  return node ? new PartsBuilder().add(node.geometry, null, placeOf(node)).geometry() : null;
}

/** Where the point called `name` is on a garage vehicle, as [x, y, z], or null. */
function pointOf(found, name) {
  const node = found.node(name);
  if (!node) return null;
  const { x, y, z } = node.modelPosition;
  return [x, y + STAND, z];
}

/** The ring is this much smaller than the tyre, so a lug that stands between two of its points still comes down to the ground. */
const RING_SLACK = 0.003;
/** How far round from straight down the ring reaches each way, and the step between its points, in degrees. */
const RING_REACH = 60;
const RING_STEP = 10;

/**
 * What of a modelled tyre can touch the ground, for the suspension (see core/suspension.js): the
 * lower part of its outer ring at both edges of the tread, as points round the middle of the
 * wheel, which do not turn with it. A tyre's own tread has hundreds of corners, and the ground
 * is asked about each point several times a frame.
 */
function contactRing(shape) {
  const at = shape.attributes.position;
  let radius = 0;
  for (let i = 0; i < at.count; i++) radius = Math.max(radius, Math.hypot(at.getY(i), at.getZ(i)));
  let half = 0;
  for (let i = 0; i < at.count; i++) {
    if (Math.hypot(at.getY(i), at.getZ(i)) > radius * 0.985) half = Math.max(half, Math.abs(at.getX(i)));
  }
  const points = [];
  for (let degrees = -RING_REACH; degrees <= RING_REACH; degrees += RING_STEP) {
    const angle = THREE.MathUtils.degToRad(degrees);
    const [y, z] = [-Math.cos(angle) * (radius - RING_SLACK), Math.sin(angle) * (radius - RING_SLACK)];
    points.push(new THREE.Vector3(-half, y, z), new THREE.Vector3(half, y, z));
  }
  return points;
}

/** The ring of each tyre's shape, worked out the first time a wheel is made of it. */
const rings = new WeakMap();

/**
 * A modelled wheel as createWheel in car.js makes one: the file's own, whose axle lies along X,
 * drawn with `material`. Its `contact` hangs from the pivot with the `rim` the suspension
 * rests on the ground (see contactRing), worked out once for each shape.
 */
export function modelledWheel(shape, radius, material = smoothColorMaterial) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  const contact = new THREE.Object3D();
  const tire = new THREE.Mesh(shape, material);
  tire.castShadow = tire.receiveShadow = true;
  spin.add(tire);
  pivot.add(spin, contact);
  if (!rings.has(shape)) rings.set(shape, contactRing(shape));
  return { pivot, spin, tire, radius, contact, rim: rings.get(shape) };
}

/** The wheels a model stands on, the left ones first and each side front to back, as a builder's spec lists them. */
function wheelsOf(found) {
  return found.parts
    .filter(node => node.name.startsWith('wheel.') && node.name !== 'wheel.spare')
    .map(node => {
      const { min, max } = node.geometry.boundingBox;
      const { x, y, z } = node.modelPosition;
      return { x, z, radius: y, width: max.x - min.x, shape: node.geometry };
    })
    .sort((a, b) => Math.sign(a.x) - Math.sign(b.x) || a.z - b.z);
}

/**
 * A pair of lamps as a builder's spec describes one, from the node that holds them: the
 * `shape` of both, and where the right-hand one's middle is, how big it is across and up, and
 * its outer face along the vehicle. Null if the model has no such lamps.
 */
function lampsOf(node) {
  const shape = shapeOf(node);
  if (!shape) return null;
  const at = shape.attributes.position;
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) if (at.getX(i) > 0) box.expandByPoint(corner.fromBufferAttribute(at, i));
  const { min, max } = box;
  return {
    square: true,
    x: (min.x + max.x) / 2,
    y: (min.y + max.y) / 2,
    z: min.z + max.z < 0 ? min.z : max.z,
    size: [max.x - min.x, max.y - min.y],
    shape,
  };
}

/**
 * The lenses in the shape of one bank of blue lamps, as [x, y, z, width, height, depth, bank]
 * each (see lens in car.js): the pieces of it that do not touch one another.
 */
function lensesOf(shape, bank) {
  const at = shape.attributes.position;
  const corner = new THREE.Vector3();
  // Each piece is the box round it, and each corner belongs to the piece that reaches it.
  const pieces = new Set();
  const owner = new Map();
  for (let i = 0; i < at.count; i += 3) {
    const keys = [0, 1, 2].map(k => {
      corner.fromBufferAttribute(at, i + k);
      return `${Math.round(corner.x * 1000)} ${Math.round(corner.y * 1000)} ${Math.round(corner.z * 1000)}`;
    });
    // The pieces this triangle touches become one, with it.
    const touched = [...new Set(keys.map(key => owner.get(key)).filter(Boolean))];
    const box = touched[0] ?? new THREE.Box3();
    for (const other of touched.slice(1)) {
      box.union(other);
      pieces.delete(other);
      for (const [key, piece] of owner) if (piece === other) owner.set(key, box);
    }
    pieces.add(box);
    keys.forEach((key, k) => {
      box.expandByPoint(corner.fromBufferAttribute(at, i + k));
      owner.set(key, box);
    });
  }
  return [...pieces].map(box => {
    const middle = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    return [middle.x, middle.y, middle.z, size.x, size.y, size.z, bank];
  });
}

/**
 * Builds the vehicle called `id` from its model as one of the builders in car.js does from
 * boxes, or returns null if it has none: its body into `painted` (white takes the chosen
 * colour, or `paint` here and now for a copy that no material paints), the rest of it into
 * `trim` and its roof luggage into `cargo`, and its description.
 * Beyond what a builder gives, the description has `model` (the file it is), each wheel's
 * `shape`, the `glass` as a shape of its own, `beam` (where the headlamps' beam starts),
 * `platesAt` (each number plate as [x, y, z, out], `out` -1 facing forward and 1 back), the
 * `seat` among the mounts (the driver's, for a camera inside), `blueShapes` (the lenses of each
 * bank of blue lamps) and `far(paint)`, which makes its far shape as one shape, its body in
 * the colour `paint`.
 */
export function modelled(id, painted, trim, cargo, paint = null) {
  const found = modelOf(id);
  if (!found) return null;
  const row = MODELLED[id];
  const add = (parts, name, color = null) => {
    const node = found.node(name);
    if (node) parts.add(node.geometry, color, placeOf(node));
  };
  add(painted, 'painted', paint);
  add(trim, 'trim');
  add(trim, 'wheel.spare');
  add(cargo, 'cargo');

  const platesAt = ['plate.front', 'plate.rear'].flatMap(name => {
    const node = found.node(name);
    if (!node) return [];
    const facing = new THREE.Vector3(0, 0, -1).applyQuaternion(node.modelQuaternion);
    return [[...pointOf(found, name), facing.z < 0 ? -1 : 1]];
  });
  const banks = ['lamp.blue.a', 'lamp.blue.b'].map(name => shapeOf(found.node(name)));
  const blue = banks.every(Boolean)
    ? { blue: banks.flatMap((shape, bank) => lensesOf(shape, bank)), blueShapes: banks }
    : {};
  const [rackX, rackY, rackZ] = pointOf(found, 'rack');
  const far = found.far.length
    ? color => {
        const whole = new PartsBuilder();
        for (const node of found.far)
          whole.add(node.geometry, node.name === 'far.painted' ? color : null, placeOf(node));
        return whole.geometry();
      }
    : null;

  return {
    model: row.file,
    wheels: wheelsOf(found),
    headlamps: lampsOf(found.node('lamp.head')),
    brakeLights: lampsOf(found.node('lamp.tail')),
    reverseLights: lampsOf(found.node('lamp.reverse')),
    beam: pointOf(found, 'lamp.beam'),
    glass: shapeOf(found.node('glass')),
    mounts: {
      flag: pointOf(found, 'flag'),
      teddy: pointOf(found, 'teddy'),
      winch: pointOf(found, 'winch'),
      hitch: pointOf(found, 'hitch'),
      seat: pointOf(found, 'seat'),
    },
    tent: [rackX, rackY, rackZ, row.tent.length, row.tent.ladder],
    // The file says where its plates go.
    plates: false,
    plateEnds: [],
    platesAt,
    // A body with no panel left white to take the paint wears its own colours.
    livery: painted.isEmpty,
    ...blue,
    ...(row.voice && { voice: row.voice }),
    ...(row.camera && { camera: row.camera }),
    far,
    /** The nodes of the far shape, each with where it stands, for drawing it in the vehicle's own materials. */
    farParts: found.far.map(node => ({
      shape: node.geometry,
      painted: node.name === 'far.painted',
      at: placeOf(node),
    })),
  };
}
