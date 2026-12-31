// The vehicles whose shapes are models made in Blender (see models/README.md and
// world/models.js) rather than boxes typed in: which they are, and what the garage and the
// traffic build each of them from. A vehicle with no row in the table here, or whose file could
// not be had, is built in code as before.
import * as THREE from 'three';
import { PartsBuilder, smoothColorMaterial } from '../world/build.js';
import { awaited, model } from '../world/models.js';
import { sheenOfSky } from '../world/reflection.js';

/**
 * Each modelled vehicle by its id in the garage: the `file` it is (models/<file>.glb) and the few
 * things a file cannot say. `tent` is how long a roof tent it carries and how far out from its
 * middle the tent's `ladder` hangs, clear of its side, or no ladder for an open car, which carries
 * its tent packed (`at` where the file has no rack for it); `voice` is its engine and horn, as the
 * builders in car.js give them, and `camera` how many times further back than usual the camera
 * stands, for a big one. `bed` is the room on its bed and what rides there, `trailer` the file of
 * the trailer it draws, `popups` how far its pop-up lamps turn to stand up, in radians, and `lift`
 * how its wheel-lift turns and slides (see setLift in car.js). `reverse` is a pair of reversing
 * lamps the file has not got, as a builder describes one. Where its wheels, lamps, plates
 * and fittings are, how big it is and its colours all come from the file. How it drives is in
 * core/handling.js, under the same id.
 */
export const MODELLED = {
  offroader: { file: 'offroader', tent: { length: 2, ladder: 1.04 } },
  pickup: {
    file: 'pickup',
    tent: { length: 1.5, ladder: 1.1 },
    bed: { width: 1.8, length: 1.85, height: 1, sides: 0.36, load: 'logs' },
  },
  van: { file: 'van', tent: { length: 2, ladder: 1 } },
  tractor: { file: 'tractor', tent: { length: 1.8, ladder: 1.2 }, voice: { engine: 1, set: 'tractor' } },
  lorry: {
    file: 'lorry',
    tent: { length: 1.9, ladder: 1.42 },
    trailer: 'lorrytrailer',
    voice: { engine: 1, set: 'heavy', horn: 'air' },
    camera: 1.6,
  },
  hyundai: { file: 'rallycar', tent: { length: 1.5, ladder: 0.98 }, voice: { engine: 1, set: 'sports' } },
  mercedes: { file: 'gt', tent: { length: 1.5, ladder: 1.04 }, voice: { engine: 0.98, set: 'sports' } },
  miata: {
    file: 'roadster',
    tent: { length: 0.62 },
    popups: THREE.MathUtils.degToRad(41.5),
    voice: { engine: 1.12, set: 'petrol' },
  },
  flatbed: {
    file: 'flatbed',
    tent: { length: 1.9, ladder: 1.42 },
    bed: { width: 2.3, length: 6.3, height: 2.3, load: 'digger' },
    voice: { engine: 1, set: 'heavy', horn: 'air' },
    camera: 1.6,
  },
  expedition: {
    file: 'expedition',
    tent: { length: 1.9, ladder: 1.2 },
    voice: { engine: 0.94, set: 'heavy', diesel: 0.3 },
    camera: 1.25,
  },
  towtruck: {
    file: 'towtruck',
    tent: { length: 1.15, ladder: 1.08 },
    lift: { folded: -1.4, down: 0.33, up: 0.12, reach: 0.75, gap: 0.52 },
    voice: { engine: 0.82, diesel: 0.5 },
    camera: 1.2,
  },
  shorty: { file: 'shorty', tent: { length: 1.6, ladder: 0.92 }, voice: { engine: 1.04, set: 'petrol' } },
  sixwheeler: {
    file: 'sixwheeler',
    tent: { length: 1.6, ladder: 1.36 },
    bed: { width: 2.3, length: 4.9, height: 1.3, sides: 0.58 },
    voice: { engine: 1.05, set: 'heavy', diesel: 0.3, horn: 'air' },
    camera: 1.5,
  },
  crawler: { file: 'crawler', tent: { length: 1.08 }, voice: { engine: 0.92 } },
  mountaintruck: {
    file: 'mountaintruck',
    tent: { length: 1.4, ladder: 1 },
    bed: { width: 1.76, length: 2.41, height: 1, sides: 0.31 },
    voice: { engine: 0.95, diesel: 0.45 },
    camera: 1.05,
  },
  police: { file: 'police', tent: { length: 2, ladder: 1.12 }, voice: { engine: 1.05, set: 'petrol' } },
  ambulance: { file: 'ambulance', tent: { length: 2.6, ladder: 1.14 }, voice: { engine: 0.92, diesel: 0.6 } },
  fireengine: {
    file: 'fireengine',
    tent: { length: 1.8, ladder: 1.3 },
    voice: { engine: 0.96, set: 'heavy', diesel: 0.35, horn: 'air' },
    camera: 1.4,
  },
  rv: { file: 'rv', tent: { length: 2, ladder: 1.12 }, voice: { engine: 1.05, diesel: 0.35 } },
  dunebuggy: { file: 'dunebuggy', tent: { length: 0.66 }, voice: { engine: 1.14, set: 'petrol' } },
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

/** The model in the file called `file`, or null if it is missing or models are not asked for. */
export const fileOf = file => (asked ? model(file) : null);

/** The model of the vehicle called `id`, or null if it is not one of the modelled ones or its file is missing. */
export function modelOf(id) {
  return asked && Object.hasOwn(MODELLED, id) ? model(MODELLED[id].file) : null;
}

/** The files the vehicle called `id` is built from: its own and its trailer's. None for one that is not modelled. */
export function filesOf(id) {
  const row = asked && Object.hasOwn(MODELLED, id) ? MODELLED[id] : null;
  return row ? [row.file, row.trailer].filter(Boolean) : [];
}

/**
 * Whether the vehicle called `id` can't be built yet: a model of its comes in a pack after the first file (see
 * world/placepacks.js) and is not here. It is not built in code meanwhile: it can't be chosen, and nothing of it
 * is drawn. Asked inside `ifHere`, the making stops there (see world/models.js).
 */
export const vehicleAwaited = id => filesOf(id).some(awaited);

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

/**
 * The panes of `glass` as they go on a far shape, only their positions, to be painted FAR_GLASS:
 * a little proud of where they are, as the far shape's cab, thinned down, comes out flush with
 * them in places and would flicker through.
 */
export function farPanes(glass) {
  const { position, normal } = glass.attributes;
  const out = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    out[i * 3] = position.getX(i) + normal.getX(i) * 0.03;
    out[i * 3 + 1] = position.getY(i) + normal.getY(i) * 0.03;
    out[i * 3 + 2] = position.getZ(i) + normal.getZ(i) * 0.03;
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(out, 3));
}

const glazed = new WeakMap();

/** Whether the far shape of a file has windows of its own already, painted FAR_GLASS, and needs no panes laid on it. */
export function hasFarPanes(file) {
  if (!glazed.has(file)) {
    const { r, g, b } = FAR_GLASS;
    const isPane = (value, i, base) =>
      i % 3 === 0 && Math.abs(value - r) + Math.abs(base[i + 1] - g) + Math.abs(base[i + 2] - b) < 1e-4;
    glazed.set(
      file,
      file.far.some(node => node.base.some(isPane)),
    );
  }
  return glazed.get(file);
}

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

/** The nodes of the wheels a model stands on, the left ones first and each side front to back. */
export const wheelNodesOf = found =>
  found.parts
    .filter(node => node.name.startsWith('wheel.') && node.name !== 'wheel.spare')
    .sort(({ modelPosition: a }, { modelPosition: b }) => Math.sign(a.x) - Math.sign(b.x) || a.z - b.z);

/** The wheels a model stands on, as a builder's spec lists them. */
const wheelsOf = found =>
  wheelNodesOf(found).map(node => {
    const { min, max } = node.geometry.boundingBox;
    const { x, y, z } = node.modelPosition;
    return { x, z, radius: y, width: max.x - min.x, shape: node.geometry };
  });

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
 * The two colours a first responder's flashing lamps come in: the lens while it is out, what it
 * glows with at the top of a flash, and the soft glow round it.
 */
export const FLASHERS = {
  blue: { lens: '#28449a', lit: '#2563ff', halo: '#4a7dff' },
  red: { lens: '#a3261f', lit: '#ff2414', halo: '#ff5b46' },
};

/** Which of the two colours a bank of flashing lamps has in the file: that of its first corner. */
function flasherOf(shape) {
  const color = shape.attributes.color;
  return color && color.getX(0) > color.getZ(0) ? 'red' : 'blue';
}

/**
 * The lenses in the shape of one bank of flashing lamps, as [x, y, z, width, height, depth, bank]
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

/** A copy of a node's shape about its own origin, with its own colours: a part that turns or slides. */
const partOf = node => new PartsBuilder().add(node.geometry, null);

/**
 * The seat of a wheel-lift (`hinge`, `up`, `reach` and `fork`, see createLift in car.js) in the
 * truck's own frame with the lift out and up: how high and how far back a tyre sits, and how far
 * apart the bars are that hold it.
 */
export function cradleOf({ hinge: [, hy, hz], up, reach, fork: [y, z, gap] }) {
  const [c, s] = [Math.cos(up), Math.sin(up)];
  return [hy + y * c - (z + reach) * s, hz + y * s + (z + reach) * c, gap];
}

/** The tow truck's wheel-lift, the hook on its boom and its two beacons, for a model that has them. */
function recoveryOf(found, row) {
  const at = found.node('lift.fork').position;
  const lift = {
    painted: partOf(found.node('lift.painted')),
    parts: partOf(found.node('lift')),
    slide: partOf(found.node('lift.slide')),
    hinge: pointOf(found, 'lift'),
    ...row.lift,
    fork: [at.y, at.z, row.lift.gap],
  };
  lift.cradle = cradleOf(lift);
  const beacons = ['lamp.amber.a', 'lamp.amber.b'];
  return {
    lift,
    boom: { hook: pointOf(found, 'boom.hook') },
    beacons: beacons.map(name => pointOf(found, name)),
    beaconShapes: beacons.map(name => found.node(name).geometry),
  };
}

/** A fire engine's water monitor (see createMonitor in car.js), for a model that has one. */
function monitorOf(found) {
  const [pivot, tip] = ['monitor.barrel', 'monitor.nozzle'].map(name => found.node(name).position);
  return {
    at: pointOf(found, 'monitor'),
    base: partOf(found.node('monitor')),
    barrel: partOf(found.node('monitor.barrel')),
    pivot: [pivot.y, pivot.z],
    tip: [tip.y, tip.z],
  };
}

/**
 * Pop-up lamps (see createPopups in car.js), for a model that has them: each side's own shapes,
 * lying down as the file has them and standing `up` radians further round. With them, where the
 * lenses are once up, as a pair of headlamps.
 */
function popupsOf(found, up) {
  const pods = ['left', 'right'].map(side => ({
    hinge: pointOf(found, `popup.${side}`),
    painted: partOf(found.node(`popup.${side}.painted`)),
    parts: partOf(found.node(`popup.${side}`)),
    lens: found.node(`lamp.head.${side}`).geometry,
  }));
  const { hinge, lens } = pods[1];
  const box = new THREE.Box3().setFromBufferAttribute(lens.attributes.position);
  const at = box
    .getCenter(new THREE.Vector3())
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), up)
    .add(new THREE.Vector3(...hinge));
  return { popups: { pods, down: 0, up }, headlamps: { x: at.x, y: at.y, z: at.z } };
}

/**
 * The trailer in the file called `name` as createTrailer in car.js wants one, coupled at `hitch`.
 * Its shapes are moved so that its kingpin is their origin.
 */
function trailerOf(name, hitch) {
  const found = model(name);
  const pin = found.node('kingpin').modelPosition;
  const at = node => new THREE.Matrix4().makeTranslation(-pin.x, -pin.y, -pin.z).multiply(node.modelMatrix);
  const shape = node => new PartsBuilder().add(node.geometry, null, at(node));
  const place = node => new THREE.Vector3().setFromMatrixPosition(at(node));
  const wheels = found.parts.filter(node => node.name.startsWith('wheel.'));
  const axles = [...new Set(wheels.map(node => place(node).z))].sort((a, b) => a - b);
  // Each axle's pair of wheels turns as one, and they are all alike.
  const pair = new PartsBuilder();
  for (const node of wheels.filter(node => place(node).z === axles[0]))
    pair.add(node.geometry, null, { x: place(node).x });
  const [first] = wheels;
  const lamps = shape(found.node('lamp.tail')).geometry();
  lamps.computeBoundingBox();
  const { min, max } = lamps.boundingBox;
  const tow = place(found.node('hitch'));
  const plate = place(found.node('plate.rear'));
  const far = new PartsBuilder();
  for (const node of found.far) far.add(node.geometry, null, at(node));
  return {
    painted: shape(found.node('painted')),
    parts: shape(found.node('trim')),
    pair,
    wheel: {
      radius: first.modelPosition.y,
      width: first.geometry.boundingBox.max.x - first.geometry.boundingBox.min.x,
    },
    axles,
    lamps: [-1, 1].map(side => [side * max.x, (min.y + max.y) / 2, max.z]),
    lampShape: lamps,
    reverseShape: shape(found.node('lamp.reverse')).geometry(),
    far: far.geometry(),
    farParts: found.far.map(node => ({ shape: shape(node).geometry(), painted: node.name === 'far.painted' })),
    tow: [tow.x, tow.y, tow.z],
    platesAt: [[plate.x, plate.y, plate.z, 1]],
    // Where the wheels hang below the hitch, with the same room to droop as the lorry's own.
    rest: place(first).y + STAND,
    hitch,
    axle: axles[Math.floor(axles.length / 2)],
    track: 2 * Math.abs(place(first).x),
  };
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
 * bank of flashing lamps), `flashers` (the colour of each bank, see FLASHERS) and `far(paint)`, which makes its far shape as one shape, its body in
 * the colour `paint`. A `coat` is bodywork in a colour of its own whatever the paint.
 * It is made a slice at a time (see core/slices.js).
 */
export function* modelled(id, painted, trim, cargo, paint = null) {
  const found = modelOf(id);
  if (!found) return null;
  yield 'modelled';
  const row = MODELLED[id];
  const add = (parts, name, color = null) => {
    const node = found.node(name);
    if (node) parts.add(node.geometry, color, placeOf(node));
  };
  add(painted, 'painted', paint);
  add(painted, 'driver.painted', paint);
  // Amber lamps that never light, and a boom that never moves, are part of the rest.
  yield 'modelled';
  for (const name of ['trim', 'wheel.spare', 'lamp.amber', 'driver', 'boom']) {
    add(trim, name);
    yield 'modelled';
  }
  add(cargo, 'cargo');

  const platesAt = ['plate.front', 'plate.rear'].flatMap(name => {
    const node = found.node(name);
    if (!node) return [];
    const facing = new THREE.Vector3(0, 0, -1).applyQuaternion(node.modelQuaternion);
    return [[...pointOf(found, name), facing.z < 0 ? -1 : 1]];
  });
  const banks = ['lamp.blue.a', 'lamp.blue.b'].map(name => shapeOf(found.node(name)));
  const blue = banks.every(Boolean)
    ? {
        blue: banks.flatMap((shape, bank) => lensesOf(shape, bank)),
        blueShapes: banks,
        flashers: banks.map(flasherOf),
      }
    : {};
  yield 'modelled';
  const [rackX, rackY, rackZ] = row.tent.at ?? pointOf(found, 'rack');
  const coat =
    found.node('coat') && new PartsBuilder().add(found.node('coat').geometry, null, placeOf(found.node('coat')));
  const hitch = pointOf(found, 'hitch');
  // A lorry's own hitch is the plate its trailer sits on; what follows it is towed by the trailer.
  const trailer = row.trailer ? trailerOf(row.trailer, hitch) : null;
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
    reverseLights: lampsOf(found.node('lamp.reverse')) ?? row.reverse ?? null,
    beam: pointOf(found, 'lamp.beam'),
    glass: shapeOf(found.node('glass')),
    /** Whether its far shape has its windows painted on already. */
    farGlazed: hasFarPanes(found),
    mounts: {
      flag: pointOf(found, 'flag'),
      teddy: pointOf(found, 'teddy'),
      winch: pointOf(found, 'winch'),
      hitch: trailer ? hitch.map((value, k) => value + trailer.tow[k]) : hitch,
      seat: pointOf(found, 'seat'),
    },
    tent: [rackX, rackY, rackZ, row.tent.length, row.tent.ladder],
    openTop: !row.tent.ladder,
    ...(coat && { coat }),
    ...(trailer && { trailer }),
    ...(row.bed && { bed: { at: pointOf(found, 'bed.middle'), ...row.bed } }),
    ...(row.lift && recoveryOf(found, row)),
    ...(row.popups && popupsOf(found, row.popups)),
    ...(found.node('monitor') && { monitor: monitorOf(found) }),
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
