// Other travellers drive the valley trail, the upland ring, the outer road and the foothills'
// way round in both directions, keeping to their side of the road and slowing for the player,
// each other, ducks and anything else that blocks the way. Each drives as a car does (see
// core/roadline.js): it turns towards where it goes, and moves over onto the verge, round the
// roadworks and round the player's car in a gentle curve. Meeting the player's car in its way, it
// eases off and goes round on the verge, or on the other half of the road when nobody is coming,
// and with no room it stops a little way short and waits, with a soft toot now and then. Every few
// minutes a visitor comes along: an ambulance, a fire engine or a police car with its blue lights
// on, while the others pull over to let it pass, or an army off-roader that just drives through.
// With the car standing across the road and no way by, the emergency vehicle goes round it
// slowly on the verge where the ground beside the road is open, firm and dry.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom } from '../core/math.js';
import { madeInSlices, whole } from '../core/slices.js';
import { turnWheel } from '../core/standing.js';
import { penetration } from '../core/collision.js';
import { DEFAULT_BODY } from '../core/driving.js';
import { EASY, HARD, createLine, foresee, lookahead, stepLine } from '../core/roadline.js';
import { createSteering, steer } from '../core/steering.js';
import { chassisPose } from '../core/suspension.js';
import {
  BRIDGE,
  CAMP,
  FOOTHILLS,
  GRAVEL_HALF_WIDTH,
  OUTER_ROAD,
  RING_ROAD,
  ROAD,
  ROAD_HALF_WIDTH,
  SPAWN,
} from '../world/layout.js';
import { inFrames, onceHere } from '../world/latecomers.js';
import { arrivals, ifHere, ifHereInSlices } from '../world/models.js';
import { createPath, headingOf } from '../world/path.js';
import { drivingHeight, finHeight, isDriveable, onDeck, onFin, waterDepth } from '../world/terrain.js';
import { PartsBuilder, letGoOfShades, movingSlices } from '../world/build.js';
import { glowMaterial, lampGlow, setGlow } from '../world/glow.js';
import { shadowOnly } from '../world/shadows.js';
import { BEVEL, createWheel, numberPlates, paintMaterial, vehiclePartsSlices, wipers } from './car.js';
import { FAR_GLASS, FLASHERS, farPanes, glassMaterial, modelOf, modelledWheel, satinMaterial } from './modelled.js';
import { traveller } from './modelledtraveller.js';
import { canoeCamper, convertible, hayPickup, oldCoach, racingTransporter, sidecar } from './outings.js';
import { countryBus, farmPickup, horseBox, postVan, recoveryTruck, timberLorry, tractor } from './travellers.js';

/** How far from the middle of the trail the other travellers drive. */
export const LANE = 2.3;
/** Vehicles further than this from the player aren't drawn. */
const DRAW_DISTANCE = 330;
/** And further than this their wheels, too small by then to be seen turning, are drawn as one with the body. */
export const JOINED = 150;
/**
 * While nobody can see a road or hear it, its traffic is moved on this often, in seconds, rather
 * than every frame: short enough for a driver to stop in good time for whatever is ahead.
 */
const UNSEEN_STEP = 0.1;
/** The player's car this far above a vehicle's wheels, in metres, is up on the rock arch over it and doesn't bump into it. */
const CLEAR_ABOVE = 6;
const GLASS = '#4b6a6c';

export function camperVan() {
  const made = traveller('campervan');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  parts.box(2.05, 1.05, 4.5, '#5c9a96', { y: 1.15 });
  parts.box(2.05, 0.95, 4.3, '#efe6cc', { y: 2.15, z: 0.1 });
  parts.box(2.07, 0.6, 3.1, '#4b6a6c', { y: 2.2, z: 0.55 }); // side windows
  parts.box(1.8, 0.62, 0.08, '#4b6a6c', { y: 2.2, z: -2.11, rx: -0.12 }); // windscreen
  wipers(parts, { width: 1.8, height: 0.62, depth: 0.08, y: 2.2, z: -2.11, rx: -0.12 });
  parts.box(1.9, 0.18, 3.6, '#e2d7b8', { y: 2.72, z: 0.3 }); // pop-top roof
  parts.box(2.12, 0.2, 0.25, '#e7dfc8', { y: 0.72, z: -2.3 });
  parts.box(2.12, 0.2, 0.25, '#e7dfc8', { y: 0.72, z: 2.3 });
  parts.add(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 10), '#efe6cc', { y: 1.45, z: -2.26, rx: Math.PI / 2 }); // badge
  return { parts, wheelX: 0.95, wheelZ: [-1.5, 1.55], wheelRadius: 0.46, length: 4.6 };
}

export function pickup() {
  const made = traveller('pickup', { paint: '#b5533c', bonnet: { y: 1.43, z: -1.2, tilt: 0.05, wide: 1.6 } });
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const paint = '#b5533c';
  const glass = '#4b6a6c';
  parts.box(2.0, 0.7, 4.8, paint, { y: 1.05 });
  // Cab: painted up to the window line, then glass on all four sides between the pillars.
  parts.box(1.9, 0.35, 1.8, paint, { y: 1.57, z: -0.6 });
  parts.box(1.84, 0.62, 1.74, glass, { y: 2.06, z: -0.6 });
  wipers(parts, { width: 1.84, height: 0.62, depth: 1.74, y: 2.06, z: -0.6 });
  for (const x of [-0.93, 0.93]) {
    for (const z of [-1.46, 0.25]) parts.box(0.1, 0.64, 0.12, paint, { x, y: 2.06, z });
  }
  parts.box(1.96, 0.12, 1.86, paint, { y: 2.42, z: -0.6 }); // roof
  parts.box(1.95, 0.45, 0.1, '#8e3f2e', { y: 1.6, z: 0.95 });
  for (const x of [-0.95, 0.95]) parts.box(0.1, 0.45, 2.2, '#8e3f2e', { x, y: 1.625, z: 1.3 }); // bed sides
  parts.box(1.95, 0.5, 0.1, '#8e3f2e', { y: 1.6, z: 2.37 }); // tailgate
  parts.box(2.1, 0.2, 0.25, '#e7dfc8', { y: 0.75, z: -2.45 });
  parts.box(2.1, 0.2, 0.25, '#e7dfc8', { y: 0.75, z: 2.45 });
  // A canoe on a rack that stands on the bed rails, with its bow resting on a bar on the cab roof.
  for (const z of [0.55, 2.25]) {
    for (const x of [-0.92, 0.92]) parts.box(0.08, 0.72, 0.08, '#4a4a40', { x, y: 2.21, z });
    parts.box(1.92, 0.08, 0.08, '#4a4a40', { y: 2.57, z });
  }
  parts.box(1.7, 0.08, 0.08, '#4a4a40', { y: 2.52, z: -1.1 }); // roof bar
  parts.add(new THREE.SphereGeometry(1, 12, 6), '#5f8a52', { y: 2.82, z: 0.5, sx: 0.45, sy: 0.28, sz: 2.6 }); // upside down
  return { parts, wheelX: 1.0, wheelZ: [-1.55, 1.6], wheelRadius: 0.52, length: 4.9 };
}

export function saloon() {
  const made = traveller('saloon', { paint: '#e9e2cf', bonnet: { y: 1.055, z: -1.08, tilt: 0.1, wide: 1.4 } });
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const paint = '#e9e2cf';
  parts.box(1.76, 0.56, 4.1, paint, { y: 0.86 });
  parts.box(1.66, 0.12, 1.1, paint, { y: 1.2, z: -1.45 });
  parts.box(1.66, 0.12, 0.8, paint, { y: 1.2, z: 1.62 });
  parts.box(1.6, 0.52, 1.95, '#4b6a6c', { y: 1.5, z: 0.2 });
  wipers(parts, { width: 1.6, height: 0.52, depth: 1.95, y: 1.5, z: 0.2 });
  for (const x of [-0.8, 0.8]) {
    for (const z of [-0.74, 0.2, 1.14]) parts.box(0.08, 0.54, 0.1, paint, { x, y: 1.5, z });
    parts.box(0.04, 0.04, 3.8, '#b8bcb5', { x: x * 1.105, y: 0.98 });
  }
  parts.box(1.64, 0.08, 2.02, paint, { y: 1.8, z: 0.2 });
  parts.box(1.9, 0.16, 0.16, '#b8bcb5', { y: 0.74, z: -2.08 });
  parts.box(1.9, 0.16, 0.16, '#b8bcb5', { y: 0.74, z: 2.08 });
  return { parts, wheelX: 0.9, wheelZ: [-1.3, 1.28], wheelRadius: 0.42, length: 4.2, lampY: 0.98 };
}

/** A country bus, cream with an orange stripe. */
export function bus() {
  const made = traveller('bus');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const cream = '#efe6cc';
  const stripe = '#d0773b';
  const glass = '#4b6a6c';
  parts.box(2.45, 1.2, 9.4, cream, { y: 1.15 });
  parts.box(2.47, 0.3, 9.42, stripe, { y: 1.3 });
  parts.box(2.45, 1.15, 9.4, cream, { y: 2.35 });
  parts.box(2.47, 0.8, 7.6, glass, { y: 2.4, z: 0.6 }); // side windows
  for (let z = -2.6; z <= 4.2; z += 1.36) parts.box(2.49, 0.82, 0.12, cream, { y: 2.4, z });
  parts.box(2.2, 1.1, 0.08, glass, { y: 2.3, z: -4.71 }); // windscreen
  wipers(parts, { width: 2.2, height: 1.1, depth: 0.08, y: 2.3, z: -4.71 });
  parts.box(2.3, 0.36, 9.2, '#e2d7b8', { y: 3.08 }); // roof
  parts.box(1.2, 0.32, 0.06, '#2f3430', { y: 3.1, z: -4.72 }); // destination board
  parts.box(2.5, 0.22, 0.25, '#8e8b80', { y: 0.62, z: -4.75 });
  parts.box(2.5, 0.22, 0.25, '#8e8b80', { y: 0.62, z: 4.75 });
  return { parts, wheelX: 1.05, wheelZ: [-3, 3], wheelRadius: 0.55, length: 9.6 };
}

/**
 * One of the garage's vehicles as a traveller, a first responder or, in a `paint` of its own, a
 * modelled one: built as the player's is, its paint and the rest in one, its brake and
 * reversing lamps unlit, the fire engine's monitor fixed pointing ahead, and its blue lenses in
 * their two banks (see createVehicle). A modelled one comes with its wheels, its glass and its far
 * shape, and without the luggage on its roof: `load(parts, rack)` puts this one's own there,
 * `rack` being the middle of the floor of its roof rack.
 */
const responder = whole(responderSlices);

/** The same, a slice at a time (see core/slices.js). */
function* responderSlices(name, paint = null, load = null) {
  const { painted, trim, spec } = yield* vehiclePartsSlices(name, paint);
  yield 'car';
  numberPlates([trim, painted], { ends: spec.plateEnds });
  const parts = new PartsBuilder({ bevel: BEVEL });
  parts.parts.push(...painted.parts, ...trim.parts);
  parts.smooth = painted.smooth || trim.smooth;
  for (const [lamps, color] of [
    [spec.brakeLights, '#ad3f28'],
    [spec.reverseLights, '#d9d8cc'],
  ]) {
    // A model's lamps are in their own colours.
    if (lamps.shape) parts.add(lamps.shape, lamps.shape.userData.shade ? null : color);
    else
      for (const side of [-1, 1])
        parts.add(new THREE.BoxGeometry(...lamps.size, 0.06), color, { ...lamps, x: side * lamps.x });
  }
  if (spec.monitor) {
    const { at, base, barrel, pivot } = spec.monitor;
    for (const piece of base.parts) parts.parts.push(piece.clone().translate(...at));
    for (const piece of barrel.parts)
      parts.parts.push(piece.clone().translate(at[0], at[1] + pivot[0], at[2] + pivot[1]));
  }
  yield 'car';
  const reach = new THREE.Box3();
  for (const piece of parts.parts) {
    piece.computeBoundingBox();
    reach.union(piece.boundingBox);
    yield 'car';
  }
  // A traveller is built round the middle of its length, and its wheels are as far below its body
  // as their radius, the player's 6 cm more.
  const middle = (reach.min.z + reach.max.z) / 2;
  for (const piece of parts.parts) {
    yield* movingSlices(piece, 0, -0.06, -middle);
    yield 'car';
  }
  yield 'car';
  const [front, back] = [spec.wheels.find(w => w.z < 0), spec.wheels.find(w => w.z > 0)];
  const { headlamps } = spec;
  /** A copy of a shape of the model's where it is on a traveller. */
  const moved = shape => shape.clone().translate(0, -0.06, -middle);
  // What it carries goes on the whole of it and on its far shape alike, and adds nothing to its length.
  const [rackX, rackY, rackZ] = spec.tent;
  const rack = [rackX, rackY - 0.06, rackZ - middle];
  if (spec.model && load) load(parts, rack);
  const glass = spec.glass && moved(spec.glass);
  /** Its far shape with its windows on it, which the file's may lack, and its load. */
  const farShape = () => {
    const whole = new PartsBuilder({ bevel: BEVEL }).add(spec.far(paint), null, { y: -0.06, z: -middle });
    // Its own colours left off, the windows are in the one they have from there.
    if (glass && !spec.farGlazed) whole.add(farPanes(glass), FAR_GLASS);
    load?.(whole, rack);
    return whole.geometry();
  };
  yield 'car';
  const modelled = spec.model
    ? {
        wheelShapes: spec.wheels.map(wheel => wheel.shape),
        wheelsAt: spec.wheels.map(({ x, z, radius, width }) => ({ x, z: z - middle, radius, width })),
        glass,
        far: spec.far && farShape(),
        beaconShapes: spec.blueShapes?.map(moved),
        flashers: spec.flashers,
        // Its mirrors stand out further than its wheels, but it is its wheels that need the road.
        half: Math.abs(front.x) + front.width / 2,
      }
    : null;
  return {
    parts,
    ...modelled,
    plated: true,
    wheelX: Math.abs(front.x),
    wheelZ: [front.z - middle, back.z - middle],
    wheelRadius: front.radius,
    wheelWidths: [front.width, back.width],
    wheel: { hub: front.hub, holes: front.holes, lugs: front.lugs },
    length: reach.max.z - reach.min.z,
    lampX: headlamps.x,
    lampY: headlamps.y - 0.06,
    lampZ: headlamps.z - middle,
    lampSize: headlamps.square ? headlamps.size : [headlamps.radius * 2, headlamps.radius * 2],
    // Lamps that lie on the body in a shape of their own.
    lampShape: headlamps.shape?.clone().translate(0, -0.06, -middle),
    beacons: spec.blue?.map(([x, y, z, ...rest]) => [x, y - 0.06, z - middle, ...rest]),
  };
}

/**
 * An ambulance of the Czech emergency service, as the garage's: a high-roofed van in lemon
 * yellow with green chequers along its sides.
 */
export const ambulance = () => responder('ambulance');
export const ambulanceSlices = () => responderSlices('ambulance');

/** A Czech fire engine, as the garage's: red, with aluminium shutters along its sides and a ladder on its roof. */
export function fireEngine() {
  return responder('fireengine');
}

/** A Czech police car, as the garage's: a silver SUV with blue and yellow-green blocks along its sides and a light bar. */
export const policeCar = () => responder('police');
export const policeCarSlices = () => responderSlices('police');

/** A rapid-response car of the Czech emergency service, as the garage's: the same SUV in lemon yellow with green chequers. */
export function rapidResponse() {
  return responder('rv');
}

/** A wide, low army off-roader in olive green, with a canvas cover over the back. */
export function armyCar() {
  const made = traveller('armycar');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const olive = '#5d6a45';
  const dark = '#2f3529';
  parts.box(2.3, 0.7, 4.7, olive, { y: 1.05 }); // hull
  parts.box(2.2, 0.36, 1.6, olive, { y: 1.55, z: -1.45, rx: 0.08 }); // bonnet, sloping to the front
  parts.box(1.4, 0.3, 0.06, dark, { y: 1.15, z: -2.37 }); // grille
  parts.box(2.1, 0.62, 1.7, olive, { y: 1.98, z: 0.1 }); // cab
  parts.box(1.9, 0.42, 0.06, GLASS, { y: 2.02, z: -0.77 }); // windscreen
  wipers(parts, { width: 1.9, height: 0.42, depth: 0.06, y: 2.02, z: -0.77 });
  parts.box(0.06, 0.44, 0.06, olive, { y: 2.02, z: -0.79 });
  for (const x of [-1.06, 1.06]) parts.box(0.03, 0.36, 1.2, GLASS, { x, y: 2.05, z: 0.1 });
  parts.box(2.04, 0.8, 1.55, '#7d7652', { y: 1.8, z: 1.75 }); // canvas cover
  for (const z of [1.1, 1.75, 2.4]) parts.box(2.08, 0.06, 0.08, '#6c6646', { y: 2.2, z });
  for (const x of [-1.18, 1.18]) parts.box(0.12, 0.5, 4.6, dark, { x, y: 0.75 }); // running boards
  parts.box(2.4, 0.22, 0.25, dark, { y: 0.78, z: -2.4 }); // bumpers
  parts.box(2.4, 0.22, 0.25, dark, { y: 0.78, z: 2.4 });
  parts.add(new THREE.CylinderGeometry(0.02, 0.03, 2.2, 4), dark, { x: 0.85, y: 3.2, z: 0.8 }); // aerial
  return { parts, wheelX: 1.0, wheelZ: [-1.6, 1.6], wheelRadius: 0.56, length: 4.9, lampY: 1.3 };
}

/**
 * What a modelled off-roader out exploring carries on its roof rack, the middle of whose floor
 * is at `[x, y, z]`: two kayaks lying across its rails, or jerrycans and a rolled-up tent
 * inside them.
 */
function roofLoad(parts, load, [x, y, z]) {
  if (load === 'kayaks') {
    for (const [side, color] of [
      [-0.42, '#e2632e'],
      [0.42, '#3f8fc0'],
    ])
      parts.add(new THREE.SphereGeometry(1, 10, 5), color, {
        x: x + side,
        y: y + 0.27,
        z: z - 0.1,
        sx: 0.3,
        sy: 0.18,
        sz: 2.1,
      });
    return;
  }
  for (const [side, color] of [
    [-0.5, '#4c6b3a'],
    [-0.06, '#b5402f'],
  ])
    parts.box(0.36, 0.5, 0.6, color, { x: x + side, y: y + 0.25, z: z + 0.7 });
  parts.add(new THREE.CylinderGeometry(0.26, 0.26, 1.4, 10), '#6d7d4a', {
    x,
    y: y + 0.26,
    z: z - 0.4,
    rz: Math.PI / 2,
  });
}

/**
 * A boxy four-by-four out exploring, with a roof rack: two kayaks on it, or jerrycans and a
 * rolled-up tent.
 */
export function offRoader(paint, load) {
  return () => {
    // The player's own off-roader in another paint, where there is a model of it.
    if (modelOf('offroader')) return responder('offroader', paint, (rack, at) => roofLoad(rack, load, at));
    const parts = new PartsBuilder({ bevel: BEVEL });
    const dark = '#2f3430';
    parts.box(2, 0.8, 4.4, paint, { y: 1.15 });
    parts.box(1.96, 0.85, 2.8, paint, { y: 1.95, z: 0.55 }); // cabin
    parts.box(1.98, 0.5, 2.5, GLASS, { y: 2.02, z: 0.55 }); // windows all round
    parts.box(1.8, 0.5, 0.06, GLASS, { y: 2.02, z: -0.86 }); // windscreen
    wipers(parts, { width: 1.8, height: 0.5, depth: 0.06, y: 2.02, z: -0.86 });
    parts.box(1.6, 0.3, 0.06, dark, { y: 1.25, z: -2.22 }); // grille
    for (const x of [-1.04, 1.04]) parts.box(0.14, 0.2, 4.2, dark, { x, y: 0.72 }); // sills
    parts.box(2.2, 0.26, 0.3, dark, { y: 0.8, z: -2.3 }); // bumpers
    parts.box(2.1, 0.22, 0.25, dark, { y: 0.8, z: 2.3 });
    parts.add(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 12), dark, { y: 1.4, z: 2.36, rx: Math.PI / 2 }); // spare wheel
    parts.box(1.9, 0.06, 2.6, '#3a3f3c', { y: 2.44, z: 0.55 }); // roof rack
    if (load === 'kayaks') {
      for (const [x, color] of [
        [-0.45, '#e2632e'],
        [0.45, '#3f8fc0'],
      ])
        parts.add(new THREE.SphereGeometry(1, 10, 5), color, { x, y: 2.66, z: 0.4, sx: 0.32, sy: 0.18, sz: 2.4 });
    } else {
      for (const [x, color] of [
        [-0.6, '#4c6b3a'],
        [-0.15, '#b5402f'],
      ])
        parts.box(0.36, 0.5, 0.6, color, { x, y: 2.72, z: 1.4 });
      parts.add(new THREE.CylinderGeometry(0.28, 0.28, 1.5, 10), '#6d7d4a', {
        x: 0.2,
        y: 2.75,
        z: 0.2,
        rz: Math.PI / 2,
      });
    }
    return { parts, wheelX: 1, wheelZ: [-1.45, 1.45], wheelRadius: 0.52, length: 4.6, lampY: 1.3 };
  };
}

/** A fuel tanker for the airfield. */
export function tanker() {
  const made = traveller('tanker');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  parts.box(2.3, 0.4, 8, '#2f3430', { y: 0.85 }); // chassis
  parts.box(2.35, 1.9, 1.9, '#2f6f9a', { y: 1.95, z: -3 }); // cab
  parts.box(2.1, 0.8, 0.08, GLASS, { y: 2.4, z: -3.96 });
  wipers(parts, { width: 2.1, height: 0.8, depth: 0.08, y: 2.4, z: -3.96 });
  parts.box(2.37, 0.6, 1.4, GLASS, { y: 2.4, z: -3.05 });
  parts.add(new THREE.CylinderGeometry(1.1, 1.1, 5.6, 14), '#e6e3d8', { y: 2.2, z: 1.15, rx: Math.PI / 2 });
  parts.add(new THREE.CylinderGeometry(1.12, 1.12, 0.4, 14), '#d0a23a', { y: 2.2, z: 1.15, rx: Math.PI / 2 });
  parts.box(2.4, 0.22, 0.25, '#8e8b80', { y: 0.7, z: -4.05 });
  return { parts, wheelX: 1.06, wheelZ: [-2.9, 1.6, 3], wheelRadius: 0.52, length: 8.1, lampY: 1.3 };
}

/** A little white delivery van. */
export function deliveryVan() {
  const made = traveller('deliveryvan');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const white = '#eeece4';
  parts.box(1.95, 1.9, 3.4, white, { y: 1.55, z: 0.5 }); // box body
  parts.box(1.9, 0.9, 1.1, white, { y: 1.0, z: -1.7 }); // bonnet
  parts.box(1.85, 0.6, 0.6, GLASS, { y: 1.85, z: -1.25, rx: -0.5 }); // windscreen
  wipers(parts, { width: 1.85, height: 0.6, depth: 0.6, y: 1.85, z: -1.25, rx: -0.5 });
  for (const x of [-0.98, 0.98]) parts.box(0.03, 0.55, 0.7, GLASS, { x, y: 1.95, z: -0.75 });
  for (const x of [-0.99, 0.99]) parts.box(0.02, 0.3, 2.6, '#d0773b', { x, y: 1.3, z: 0.8 }); // stripe
  parts.box(2.05, 0.2, 0.25, '#8e8b80', { y: 0.62, z: -2.3 });
  parts.box(2.05, 0.2, 0.25, '#8e8b80', { y: 0.62, z: 2.25 });
  return { parts, wheelX: 0.92, wheelZ: [-1.5, 1.4], wheelRadius: 0.42, length: 4.6, lampY: 1.05 };
}

/**
 * Returns what draws `body` and its `wheels` as one mesh, when called with true, or as the body and
 * each wheel on its own. The one mesh is made when it is first wanted, or is the `far` shape of a
 * model, which also stands in for the `rest` of what is drawn only from near.
 */
function joining(body, wheels, far = null, rest = []) {
  const apart = body.geometry;
  let whole = far;
  let joined = false;
  const swap = join => {
    if (join === joined) return;
    joined = join;
    for (const part of rest) part.visible = !join;
    if (join && !whole) {
      const placed = wheels.map(({ pivot, tire }) => {
        tire.updateMatrix();
        const { x, y, z } = pivot.position;
        return tire.geometry.clone().applyMatrix4(tire.matrix).translate(x, y, z);
      });
      whole = mergeGeometries([apart, ...placed]);
      whole.computeBoundingSphere();
    }
    body.geometry = join ? whole : apart;
    for (const { pivot } of wheels) pivot.visible = !join;
  };
  // Without a far shape of its own, the whole is made of the body's colours when it is first wanted.
  swap.ready = Boolean(far);
  return swap;
}

/** The glow round every traveller's lamps in the dark, ahead and behind (see world/glow.js). */
const LAMP_GLOW = { head: glowMaterial('#ffd088'), tail: glowMaterial('#ff4326') };

/** What a bank of flashing lamps is made of, blue unless it says it is red. */
function flasher(colour = 'blue') {
  const { lens, lit } = FLASHERS[colour];
  return new THREE.MeshLambertMaterial({ color: lens, emissive: lit, emissiveIntensity: 0 });
}

export function createVehicle(model) {
  const root = new THREE.Group();
  if (!model.plated) numberPlates([model.parts]);
  model.plated = true;
  // A body that is a model is lit by its own normals, in satin paint.
  const body = model.parts.mesh({ material: model.parts.smooth ? satinMaterial : paintMaterial });
  root.add(body);
  // Only the front axle steers. Behind it the wheelbase reaches to the back axle, or to the
  // middle of the two at the back of a lorry.
  const [front, ...back] = [...model.wheelZ].sort((a, b) => a - b);
  const wheelbase = back.reduce((sum, z) => sum + z, 0) / back.length - front;
  const wheels = [];
  // A pair on each axle, or each where it is said to be (the motorcycle and its sidecar have three).
  const pairs = () =>
    [-1, 1].flatMap(side =>
      model.wheelZ.map((z, i) => ({
        x: side * (model.wheelXs?.[i] ?? model.wheelX),
        z,
        radius: model.wheelRadii?.[i] ?? model.wheelRadius,
        width: model.wheelWidths?.[i] ?? 0.36,
      })),
    );
  for (const [i, { x, z, radius, width }] of (model.wheelsAt ?? pairs()).entries()) {
    const { hub, holes, lugs } = model.wheel ?? {};
    const shape = model.wheelShapes?.[i];
    const wheel = shape ? modelledWheel(shape, radius) : createWheel(radius, width, hub, holes, lugs);
    wheel.pivot.position.set(x, radius, z);
    root.add(wheel.pivot);
    wheels.push({ ...wheel, front: z === front });
  }
  // The lamps and the blue lights are on the body, so they dip and lean with it.
  const lamps = new THREE.MeshLambertMaterial({ color: '#fff3ce', emissive: '#ffd88e', emissiveIntensity: 0.2 });
  const lampX = model.lampX ?? 0.7;
  const lampY = model.lampY ?? 1.2;
  const lampZ = model.lampZ ?? -model.length / 2 - 0.01;
  const pair = () =>
    [-lampX, lampX].map(x =>
      new THREE.BoxGeometry(...(model.lampSize ?? [0.3, 0.22]), 0.06).translate(x, lampY, lampZ),
    );
  body.add(new THREE.Mesh(model.lampShape ?? mergeGeometries(pair()), lamps));
  // Their glow is drawn only in the dark (see honkBack), and one parked and unlit has none.
  const glows = new THREE.Group();
  glows.add(
    lampGlow({ x: lampX, y: lampY, z: lampZ }, -1, LAMP_GLOW.head),
    lampGlow({ x: lampX, y: lampY, z: model.length / 2 }, 1, LAMP_GLOW.tail, 1.4),
  );
  glows.visible = false;
  body.add(glows);
  // Blue or red lights in two banks that flash in turn, or amber ones that turn slowly.
  const lights = model.beacons ?? model.amber;
  const beacons = lights
    ? [0, 1].map(bank =>
        model.amber
          ? new THREE.MeshLambertMaterial({ color: '#c98a2a', emissive: '#ffb347', emissiveIntensity: 0 })
          : flasher(model.flashers?.[bank]),
      )
    : null;
  // Each is [x, y, z], or with its size and its bank, [x, y, z, width, height, depth, bank]: the
  // lenses of each bank are one mesh.
  beacons?.forEach((material, bank) => {
    const lenses = lights
      .filter((light, i) => (light[6] ?? i % 2) === bank)
      .map(([x, y, z, width = 0.36, height = 0.18, depth = 0.3]) =>
        new THREE.BoxGeometry(width, height, depth).translate(x, y, z),
      );
    if (lenses.length) body.add(new THREE.Mesh(model.beaconShapes?.[bank] ?? mergeGeometries(lenses), material));
  });
  root.traverse(child => {
    if (child.isMesh) child.castShadow = true;
  });
  // What of a model is there only from near: its glass, which far off is part of its far shape,
  // and that far shape drawing nothing and casting the shadow of all of it, which is a tenth of
  // the triangles (see createDistant in car.js).
  const near = [];
  if (model.glass) near.push(new THREE.Mesh(model.glass, glassMaterial));
  if (model.far) {
    root.traverse(child => (child.castShadow = false));
    near.push(new THREE.Mesh(model.far, shadowOnly));
    near.at(-1).castShadow = true;
  }
  for (const part of near) body.add(part);
  // How far its sides reach from its middle, whatever sticks out of them.
  body.geometry.computeBoundingBox();
  const { min, max } = body.geometry.boundingBox;
  return {
    root,
    body,
    wheels,
    lamps,
    glows,
    beacons,
    amber: Boolean(model.amber),
    radius: model.wheelRadius,
    length: model.length,
    half: model.half ?? Math.max(-min.x, max.x),
    wheelbase,
    layout: { track: 2 * model.wheelX, front, rear: Math.max(...back) },
    along: alongBody(model.length),
    steering: createSteering(wheelbase),
    join: joining(body, wheels, model.far, near),
    trailer: model.trailer ? createTrailer(model.trailer, model.hitch) : null,
    bonnet: model.bonnet,
  };
}

/** Points along a body `length` long, for circles round it close enough together to leave no gaps. */
function alongBody(length) {
  const circles = Math.max(2, Math.ceil(length / 2.2));
  return Array.from({ length: circles }, (_, i) => (i / (circles - 1) - 0.5) * (length - 2.2));
}

/** A trailer on one axle, pulled by the vehicle whose hitch is `hitch` metres behind its middle. */
function createTrailer(model, hitch) {
  if (!model.plated) numberPlates([model.parts], { ends: [1] });
  const root = new THREE.Group();
  const body = model.parts.mesh({ material: model.parts.smooth ? satinMaterial : paintMaterial });
  root.add(body);
  const wheels = [];
  const shapes = [...(model.wheelShapes ?? [])];
  for (const x of [-model.wheelX, model.wheelX]) {
    for (const z of model.wheelZ) {
      const shape = shapes.shift();
      const wheel = shape ? modelledWheel(shape, model.wheelRadius) : createWheel(model.wheelRadius, 0.32);
      wheel.pivot.position.set(x, model.wheelRadius, z);
      root.add(wheel.pivot);
      wheels.push(wheel);
    }
  }
  root.traverse(child => {
    if (child.isMesh) child.castShadow = true;
  });
  const length = model.tongue + model.tail;
  return {
    root,
    wheels,
    join: joining(body, wheels, model.far),
    hitch,
    tongue: model.tongue,
    tail: model.tail,
    // Circles from just behind the drawbar to its tail.
    along: alongBody(model.tail + 1.9).map(offset => offset + (model.tail - 1.9) / 2),
    layout: { track: 2 * model.wheelX, front: -model.tongue, rear: 0.5 },
    length,
    /** Where its axle is, or null when it is to be put straight behind the vehicle. */
    axle: null,
    heading: 0,
  };
}

/**
 * `vehicle`, given back once nobody will paint it again: its colours are let go of when they have been
 * drawn, unless its far shape is still to be made of them.
 */
export function finished(vehicle) {
  for (const { root, join } of [vehicle, vehicle.trailer].filter(Boolean)) if (join?.ready) letGoOfShades(root);
  return vehicle;
}

/** A vehicle of the kind `kind()` gives the model of, finished, a slice at a time (see core/slices.js). */
export function* vehicleSlices(kind) {
  const model = yield* madeInSlices(kind);
  yield 'vehicle';
  const vehicle = createVehicle(model);
  yield 'vehicle';
  return finished(vehicle);
}

/** The fire engine that waits at the village fire station. */
export const parkedFireEngine = () => createVehicle(fireEngine());

/** A time between `least` and `most`, drawn from `random`. */
const between = (random, [least, most]) => least + random() * (most - least);

/**
 * Who drives where. Travellers are always about: [model, where they start as a fraction
 * of the way round, direction, cruising speed]. A list of models in place of one takes turns: once
 * the player has seen one of them and it has gone out of sight, the next drives on from there, so
 * there are more kinds to meet and no more of them on the road at once. Visitors come along one at a time,
 * the first after `firstCall` seconds and then every `betweenCalls`; emergency ones
 * have blue lights, and everyone pulls over for them. `narrow(s)` marks stretches with no
 * room to pull over, and `edge(s)` how far from the middle the road's surface reaches, which
 * no traveller's side goes past.
 */
export const VALLEY = {
  road: ROAD,
  narrow: s => Math.min(ROAD.wrap(s - BRIDGE.s), ROAD.wrap(BRIDGE.s - s)) < BRIDGE.length / 2 + 4,
  edge: () => ROAD_HALF_WIDTH,
  travellers: [
    [[camperVan, canoeCamper], 0.3, 1, 7.5],
    [postVan, 0.55, 1, 8],
    [[saloon, convertible], 0.8, 1, 7.5],
    [[pickup, hayPickup], 0.75, -1, 8.5],
    [[bus, oldCoach], 0.2, -1, 8.5],
  ],
  visitors: [
    { model: ambulance, kind: 'ambulance', cruise: 12, emergency: true },
    { model: rapidResponse, kind: 'rv', cruise: 12, emergency: true },
    { model: policeCar, kind: 'police', cruise: 12, emergency: true },
    { model: fireEngine, kind: 'fireengine', cruise: 11, emergency: true },
    { model: armyCar, kind: 'army', cruise: 9 },
  ],
  firstCall: [60, 110],
  betweenCalls: [130, 220],
};

export const RING = {
  road: RING_ROAD,
  narrow: () => false,
  edge: () => ROAD_HALF_WIDTH,
  travellers: [
    [tanker, 0.12, 1, 8.5],
    [[sidecar, deliveryVan], 0.55, -1, 9],
    [[racingTransporter, recoveryTruck], 0.32, -1, 8.5],
    [horseBox, 0.8, 1, 8],
  ],
  visitors: [
    { model: policeCar, kind: 'police', cruise: 13, emergency: true },
    { model: armyCar, kind: 'army', cruise: 10 },
  ],
  firstCall: [40, 80],
  betweenCalls: [100, 180],
};

// A convoy of off-roaders, close behind each other, starting this far round the outer road.
const CONVOY = 0.3;
const convoyGap = 11 / OUTER_ROAD.length;
/** How far the gravel reaches from the middle of a gravel road, as far as the tyres are concerned. */
const GRAVEL_EDGE = GRAVEL_HALF_WIDTH + 0.4;

/**
 * The gravel road round the outlands: a convoy out exploring, another off-roader on its own
 * coming up behind a tractor with a load of hay, and a timber lorry.
 */
export const OUTER = {
  road: OUTER_ROAD,
  narrow: () => false,
  edge: () => GRAVEL_EDGE,
  travellers: [
    [offRoader('#d2a540', 'kayaks'), CONVOY, 1, 8],
    [offRoader('#3f6e5a', 'cans'), CONVOY - convoyGap, 1, 8],
    [offRoader('#b5533c', 'kayaks'), CONVOY - convoyGap * 2, 1, 8],
    [offRoader('#e7e2d4', 'cans'), 0.8, -1, 8.5],
    [tractor, 0.76, -1, 3.4],
    [timberLorry, 0.58, 1, 7.5],
  ],
  visitors: [{ model: armyCar, kind: 'army', cruise: 10 }],
  firstCall: [60, 120],
  betweenCalls: [120, 200],
};

/**
 * The foothills' own way round: from the square along the street and then the gravel loop round
 * the basin back to the square, as one road, with the corners where they meet eased a little for
 * the bus. It is one car wide over the roofed bridge.
 */
const FOOT_ROAD = (() => {
  const { street, loop } = FOOTHILLS;
  const every = (path, from, to) => {
    const points = [];
    for (let s = from; s <= to; s += 6) points.push([path.at(s).x, path.at(s).z]);
    return points;
  };
  return createPath([...every(street, 8, street.length - 7), ...every(loop, 7, loop.length - 8)], { closed: true });
})();
const footStreet = (start => FOOT_ROAD.nearest(start.x, start.z).s)(FOOTHILLS.loop.at(0));
const footBridge = (() => {
  const { from, to, path } = FOOTHILLS.spans.find(span => span.id === 'foot-bridge');
  const [a, b] = [path.at(from), path.at(to)].map(p => FOOT_ROAD.nearest(p.x, p.z).s);
  return { from: Math.min(a, b) - 2, to: Math.max(a, b) + 2, edge: 2.7 };
})();

/** The foothills' road: a little country bus and a farm pickup going round, one behind the other. */
export const FOOT = {
  road: FOOT_ROAD,
  narrow: s => s > footBridge.from - 30 && s < footBridge.to + 30,
  edge: s => {
    const at = FOOT_ROAD.wrap(s);
    if (at > footBridge.from && at < footBridge.to) return footBridge.edge;
    // Round the corner from the street onto the loop it keeps nearer the middle.
    if (Math.abs(at - footStreet) < 25) return 3.2;
    return at < footStreet ? ROAD_HALF_WIDTH : GRAVEL_EDGE;
  },
  travellers: [
    [countryBus, 0.08, 1, 7],
    [farmPickup, 0.55, 1, 7.5],
  ],
  visitors: [],
  firstCall: [Infinity, Infinity],
  betweenCalls: [Infinity, Infinity],
  /**
   * The level crossings on the loop, where the traffic waits while the barriers are down: which of
   * the land's crossings it is, how far along the road, and a point in either lane to wait behind.
   */
  crossings: FOOTHILLS.crossings
    .map((crossing, k) => ({ k, crossing }))
    .filter(({ crossing }) => crossing.path === FOOTHILLS.loop)
    .map(({ k, crossing }) => {
      const p = crossing.path.at(crossing.roadS);
      const { s } = FOOT_ROAD.nearest(p.x, p.z);
      return { k, s, points: [-LANE, LANE].map(side => FOOT_ROAD.offset(s, side)) };
    }),
};

/**
 * Whether the traffic of a road is met at once: some of the road is near enough to where the game starts, at the
 * trailhead or at the camp, for a traveller on it to be drawn from there. The first kind of each of its travellers
 * is made whatever happens, so its model is among those fetched before the game can be played; every other kind
 * comes after (see census.js).
 */
export const metAtOnce = ({ road }) => [SPAWN, CAMP].some(({ x, z }) => road.isNear(x, z, DRAW_DISTANCE));

/** The roads with traffic on them, by name, the one the game starts on first. */
export const ROADS = { valley: VALLEY, ring: RING, outer: OUTER, foot: FOOT };

/** Which turn it is of a traveller that is of none of its own kinds, as their models are still to come. */
const STANDING_IN = -1;
/** The kinds that stand in then: those met first on the valley road, which are here from the start. */
const STAND_INS = VALLEY.travellers.map(([model]) => [model].flat()[0]);

/**
 * How far before the roadworks a vehicle stops to wait its turn, far enough back for those coming
 * out of them to move back onto their own half, and how far before them a vehicle whose half the
 * crew have moves over to the other.
 */
const STOP_BEFORE = 32;
const MOVE_OVER = 40;

/** How much room a traveller leaves between its front and a point it waits behind. */
const POINT_GAP = 5.7;
/** How much room it leaves behind another vehicle standing still, front to back, and how much more for each m/s it goes. */
const FOLLOW = [4.5, 0.9];
/** How far short of the player's car it waits for there to be room to go round it. */
const WAIT = 7;
/** How many metres back a traveller waiting to go round waits for each metre it has to move across. */
const PULL_ROOM = 3.5;
/** How much room it leaves beside the player's car going round it, and the least it ever leaves. */
const CLEARANCE = 1.25;
const NEAR_MISS = 1.0;
/** How much of that it leaves creeping on by, having stopped beside it at an angle. */
const TIGHT = 0.6;
/** How far behind it a traveller looks, before moving over, for someone coming up beside it (and 4 m more for each m/s faster). */
const MIRROR = 10;
/** How long, in seconds, a visitor stands with no way by before it goes, once out of sight. */
const STUCK = 30;
/** How far ahead it notices the player's car in its way: so far, and so many seconds more at its speed. */
const NOTICE = [30, 5];
/**
 * Standing in front of an emergency vehicle that has waited this many seconds with no way by, a
 * traveller coming the other way backs up: at most this fast, in m/s, easing in and out at this
 * rate (m/s²), at most this far, and never nearer than this to anything behind it.
 */
const BACK_UP = { after: 3, speed: 0.9, ease: 0.5, most: 22, room: 4 };
/** How gently it eases off to go round the player's car, in m/s². */
const EASE = 0.7;
/** How fast it goes past the player's car, and a long one. */
const PASSING = [4, 3.5];
/**
 * How far short of the player's car it moves out onto the other half of the road to go round it,
 * and how much further for each m/s the car comes towards it.
 */
const PULL_OUT = [36, 10];
/** Coming the other way within this, for each metre it has yet to go to be past, the other half is not clear. */
const ONCOMING = 3.2;
/** How long it waits before a soft toot, and the least time between toots. */
const TOOT = { after: 4, between: 40 };
/** How fast a traveller has to be, at least, to go round a crawling one, and how far it looks ahead to see the road clear. */
const OVERTAKE = { faster: 2, sight: 300, bend: 0.5 };
/**
 * Where an emergency vehicle drives, how close it lets the others come to its sides, how much
 * room it leaves squeezing by one that has stopped for it, the least it leaves the car (creeping by
 * too, since the car's corners stick out past what the traffic sees of it), how much of the room it
 * leaves the others it still leaves creeping by when there is no other way, and how often, in
 * seconds, it looks again for the best way by them.
 */
const RESPONDER = { line: 0, margin: 0.1, squeeze: 0.45, near: 0.7, tight: 0.6, every: 0.25 };
/**
 * How far ahead (or behind, coming up behind) an emergency vehicle is when the others pull over
 * for it, and how far past; how far short of the player's car they stop, coming towards it, to
 * leave the emergency vehicle room to go round it; and how firmly they brake to.
 */
const YIELD = { ahead: 140, past: 20, short: 25, brake: 2.5 };
/**
 * With the player's blue lamps on, the others pull over for the car as for an emergency vehicle
 * while it comes on, and once it has stood still this many seconds they go on (round it, if they
 * have to), as they do once it is by.
 */
const BLUE_WAIT = 6;
/**
 * With the car alone in its way, standing still for `still` seconds, and no way by on the road
 * after waiting `after` seconds, an emergency vehicle goes round it on the verge: up to `most`
 * metres past the road's edge, where the ground there is open (nothing solid within `clear`
 * metres), dry, and rises or falls no more than `steep` (rise over run) from the road's edge, and
 * never off a bridge or where the road is narrow. Its side keeps `margin` metres inside the
 * open ground and `post` metres from the middle of a post beside the road (one it passes going by
 * the car, or within `swing` metres of that), it looks along the verge every `every` metres, and
 * on it it goes no faster than `speed` m/s.
 */
const VERGE = {
  still: 1.5,
  after: 2.5,
  most: 4,
  clear: 0.6,
  steep: 0.25,
  margin: 0.5,
  post: 0.3,
  swing: 3,
  every: 1,
  speed: 1.5,
};

/**
 * `network.works`, if there is one, is a stretch of the road where the crew has one half of it:
 * { from, to, side() }, where `side()` is which half they are on (1 for the right of the way the
 * road runs, -1 for the left). The traffic going their way keeps to the other half through it,
 * where it is one lane wide, and the traffic in each direction waits at the end for the other to
 * be through.
 */
export function createTraffic(scene, network = VALLEY) {
  const { road, narrow, works = null } = network;
  const edge = network.edge ?? (() => ROAD_HALF_WIDTH);
  // Who comes when, and from which way, the same on every visit, so a drive can be gone over again.
  const random = createRandom(Math.round(road.length));
  /** Distance between two points on the loop, whichever way round is shorter. */
  const apart = (a, b) => Math.min(road.wrap(a - b), road.wrap(b - a));
  /** A distance along the loop, the short way round: negative is behind. */
  const signed = d => (((d % road.length) + road.length * 1.5) % road.length) - road.length / 2;

  /** A vehicle on the road, `offset` right of its middle, going at `speed`. */
  const onRoad = (vehicle, offset, speed) => {
    const trailer = vehicle.trailer;
    // From its middle to its front, and to its back, its trailer's too.
    vehicle.front = vehicle.length / 2;
    vehicle.back = trailer ? trailer.hitch + trailer.tongue + trailer.tail : vehicle.length / 2;
    vehicle.line = createLine({ wheelbase: vehicle.wheelbase, length: vehicle.front + vehicle.back, offset, speed });
    vehicle.pass = null;
    vehicle.waited = 0;
    vehicle.tooted = -Infinity;
    // Leading the way as an emergency vehicle: the line it is making for, the one it waits on for
    // those still coming along that, how long until it chooses again, and whether it is creeping by.
    vehicle.aim = null;
    vehicle.wait = 0;
    vehicle.planned = 0;
    vehicle.tight = false;
    // Going round the car on the verge, until it is by it: how far along the road the stretch of
    // verge it needs ends, and how far its sides may reach out from the road's middle on the left
    // and on the right.
    vehicle.verge = false;
    vehicle.vergeEnd = 0;
    vehicle.reaches = [0, 0];
    // Backing up out of an emergency vehicle's way: how fast, how far it has gone, and for which call.
    vehicle.reverse = 0;
    vehicle.backed = 0;
    vehicle.backedFor = -1;
    return vehicle;
  };
  const show = t => {
    scene.add(t.root);
    if (t.trailer) scene.add(t.trailer.root);
  };
  const hide = t => {
    scene.remove(t.root);
    if (t.trailer) scene.remove(t.trailer.root);
  };
  const travellers = [];
  const visitors = [];
  const everyone = [];
  /** Where each of the travellers is, to be read at any time. */
  const places = [];
  const made = kind => finished(createVehicle(kind()));
  /**
   * A kind drives once its model is here (see world/latecomers.js), and all but the first kinds of a road met at
   * once come after the game has started. Until then the travellers are of the kinds that are here, as many as
   * ever: the first of `kinds` that is, trying the one at `from` first, as [which it is, the vehicle], or null.
   */
  const firstHere = (kinds, from = 0) => {
    for (let k = 0; k < kinds.length; k++) {
      const turn = (from + k) % kinds.length;
      const vehicle = ifHere(() => made(kinds[turn]));
      if (vehicle) return [turn, vehicle];
    }
    return null;
  };
  const atOnce = metAtOnce(network);
  network.travellers.forEach(([model, at, direction, cruise], index) => {
    const kinds = [model].flat();
    // Where none of its own kinds is here, one of those met at the start stands in for them.
    const here = () => {
      const own = firstHere(kinds);
      if (own) return own;
      const other = firstHere(STAND_INS, index % STAND_INS.length);
      return other && [STANDING_IN, other[1]];
    };
    const join = ([turn, first]) => {
      const built = [];
      if (turn !== STANDING_IN) built[turn] = first;
      const t = Object.assign(onRoad({ ...first }, LANE, cruise), {
        // The kinds that take turns here, those of them built so far, whose turn it is, and whether
        // the player has seen it since it came.
        kinds,
        built,
        turn,
        seen: false,
        // One standing in looks for its own kinds whenever more models have come.
        looked: -1,
        // The kind it gives way to next, as [which, the vehicle], once that is made, and whether it is being made.
        next: null,
        making: false,
        s: road.length * at,
        direction,
        cruise,
        honkAt: null,
        flash: 0,
        // A traveller much slower than the rest, which they may go round.
        crawls: cruise < 5,
      });
      travellers.push(t);
      everyone.push(t);
      places.push(t.root.position);
      show(t);
    };
    // On a road met at once the first kind is made outright, so its model is there from the start.
    if (atOnce) join([0, made(kinds[0])]);
    else onceHere(here, join);
  });
  // Visitors wait out of sight until they are called out.
  for (const { model, ...visitor } of network.visitors) {
    onceHere(
      () => made(model),
      vehicle => {
        const v = Object.assign(onRoad(vehicle, LANE, 0), {
          ...visitor,
          emergency: Boolean(visitor.emergency),
          honkAt: null,
          flash: 0,
          active: false,
          s: 0,
          direction: 1,
          driven: 0,
        });
        visitors.push(v);
        everyone.push(v);
      },
      () => vehicleSlices(model),
    );
  }

  /** Whether a traveller out of sight is to give way to another of its kinds: one the player has seen, or one standing in when more models have come. */
  const turnDue = t => (t.turn === STANDING_IN ? t.looked !== arrivals() : t.seen && t.kinds.length > 1);

  /**
   * The next of the kinds that share a traveller's place, as [which, the vehicle], or null if none but the one
   * driving is here: made, if it has not been, a slice at a time. A kind whose model is still to come is passed
   * over, and one standing in gives way to the first that is here.
   */
  function* nextOf(t) {
    for (let k = 1; k <= t.kinds.length; k++) {
      const turn = (t.turn + k) % t.kinds.length;
      if (turn === t.turn) break;
      t.built[turn] ??= yield* ifHereInSlices(vehicleSlices(t.kinds[turn]));
      if (t.built[turn]) return [turn, t.built[turn]];
    }
    return null;
  }

  /**
   * Out of sight, the next of the kinds that share a traveller's place takes over from it, driving
   * on from where it is, unless anyone else on the road is near enough to be in its way. Where frames
   * are drawn the next kind is made in what is left of them (see world/latecomers.js), and takes over
   * once it is made and the traveller is out of sight.
   */
  function takeTurn(t) {
    if (t.making) return;
    if (everyone.some(o => o !== t && (o.active ?? true) && apart(o.s, t.s) < 60)) return;
    if (!t.next) {
      const looked = arrivals();
      t.making = true;
      inFrames(
        () => nextOf(t),
        found => {
          t.making = false;
          t.next = found;
          if (found) return;
          t.seen = false;
          t.looked = looked;
        },
      );
      if (!t.next) return;
    }
    const [turn, next] = t.next;
    t.next = null;
    t.seen = false;
    t.looked = arrivals();
    t.turn = turn;
    next.root.position.copy(t.root.position);
    const { n, speed } = t.line;
    onRoad(Object.assign(t, next), n, speed);
    places[travellers.indexOf(t)] = t.root.position;
  }
  // What is solid beside the road (an obstacle index, see core/collision.js) and the posts along
  // it, for an emergency vehicle going round the car on the verge.
  let solids = null;
  let posts = [];
  let nextCall = between(random, network.firstCall);
  let calls = 0;
  let time = 0;
  let toot = null;
  // How long this step is, in seconds.
  let step = 1 / 60;

  /** Whether `s` metres along the road is in the stretch the crew work, `margin` metres further out. */
  const inWorks = (s, margin = 0) => works && s > works.from - margin && s < works.to + margin;

  /** How sharply the road bends `s` metres along it, for a vehicle going `direction` (1/m, right positive). */
  const bendAt = (s, direction) => {
    const a = road.at(s - 1.5);
    const b = road.at(s + 1.5);
    return (direction * (a.dx * b.dz - a.dz * b.dx)) / 3;
  };

  /** The narrowest the road is from just behind `t` to `ahead` metres in front of it. */
  function roomAlong(t, ahead) {
    let least = Infinity;
    for (let d = -t.back; d <= t.front + ahead; d += 6) least = Math.min(least, edge(road.wrap(t.s + d * t.direction)));
    return least;
  }

  /**
   * Where `t` keeps to the road: its own half, or the other where the crew have its own, once it
   * is not `waiting` its turn to go through, and narrower where the road is.
   */
  function laneOf(t, waiting) {
    let over = false;
    if (works && t.direction === works.side()) {
      const before = ((t.direction > 0 ? works.from : works.to) - t.s) * t.direction;
      const after = (t.s - (t.direction > 0 ? works.to : works.from)) * t.direction;
      // Over from a little way before the works until it is out of them, unless it is waiting its turn.
      over = before < MOVE_OVER && after < t.back + 2 && (!waiting || t.line.n < 0);
    }
    return (over ? -1 : 1) * Math.max(0, Math.min(LANE, roomAlong(t, 30) - t.half - 0.15));
  }

  /** Where `t` pulls over to: as near the edge of the road as its sides allow. */
  const vergeOf = t => Math.max(LANE, roomAlong(t, 30) - t.half - 0.1);

  /**
   * How far ahead of `o`'s middle the line is where it waits its turn to go through the works, and
   * how far past their far end it is through.
   */
  const waitLine = o => ((o.direction > 0 ? works.from : works.to) - o.direction * STOP_BEFORE - o.s) * o.direction;
  const pastWorks = o => (o.s - (o.direction > 0 ? works.to : works.from)) * o.direction;

  /**
   * How far ahead of `t`'s middle the line is where it waits for the road through the works to be
   * clear of the traffic coming the other way, or Infinity if it need not wait: for anyone the
   * other way who has gone past their own line and is not yet through (those on the crew's half
   * are still over on the open one for a while after they have come out), and those on the crew's
   * half also for anyone coming up to their line.
   */
  function worksGap(t) {
    if (!works) return Infinity;
    const ahead = waitLine(t);
    if (ahead < -1 || ahead > 60) return Infinity;
    const giving = t.direction === works.side();
    const busy = everyone.some(other => {
      if (other === t || !(other.active ?? true) || other.direction !== -t.direction) return false;
      const line = waitLine(other);
      const through = pastWorks(other) > (other.direction === works.side() ? MOVE_OVER : other.back + 2);
      return (line < -0.5 && !through) || (giving && line >= -0.5 && line < 30);
    });
    return busy || (player.near && inWorks(player.s)) ? ahead : Infinity;
  }

  /**
   * The player's car as the road sees it, worked out once a step: `near` the road or not, its
   * middle `s` along it, half as long as it reaches along the road (`reach`), its sides `side0` and
   * `side1` right of the road's middle, and how fast it goes along the road. What it tows and
   * anything else close behind or beside it counts as part of it. Up on the rock fin, over the
   * arch, it is not near the road that runs under it. And whether its `blue` lamps are on, which
   * way along the road it last went (`direction`), and `calls`, counting each time the lamps came
   * on or it turned round.
   */
  const player = {
    near: false,
    s: 0,
    reach: 0,
    side0: 0,
    side1: 0,
    along: 0,
    still: 0,
    blue: false,
    direction: 0,
    calls: 0,
  };
  /** Points in the road that the traffic waits behind: { s, side }. */
  const points = [];
  function readPlayer(car, blockers, blue) {
    points.length = 0;
    const above = onFin(car.x, car.z, car.y);
    player.near = !above && road.isNear(car.x, car.z, 14);
    // Each time the car's blue lamps come on, or it turns round, the others pull over for it again.
    if (blue !== player.blue) [player.blue, player.calls] = [blue, player.calls + 1];
    // How long it has stood still, in seconds.
    player.still = Math.abs(car.speed ?? 0) < 0.3 ? player.still + step : 0;
    let s0 = 0;
    let s1 = 0;
    if (player.near) {
      const { radius, offsets } = car.body ?? DEFAULT_BODY;
      const sin = Math.sin(car.heading ?? 0);
      const cos = Math.cos(car.heading ?? 0);
      const ends = [Math.max(...offsets), Math.min(...offsets)].map(o =>
        road.nearest(car.x - sin * o, car.z - cos * o),
      );
      const [head, tail] = ends;
      player.s = head.s;
      s0 = Math.min(0, signed(tail.s - head.s)) - radius;
      s1 = Math.max(0, signed(tail.s - head.s)) + radius;
      player.side0 = Math.min(head.side, tail.side) - radius;
      player.side1 = Math.max(head.side, tail.side) + radius;
      player.along = (car.speed ?? 0) * (-sin * head.sample.dx - cos * head.sample.dz);
      const direction = Math.abs(player.along) > 0.5 ? Math.sign(player.along) : player.direction;
      if (direction !== player.direction) [player.direction, player.calls] = [direction, player.calls + 1];
    }
    for (const blocker of blockers) {
      if (!road.isNear(blocker.x, blocker.z, 9)) continue;
      // What follows it over the arch is up there with it.
      if (above && finHeight(blocker.x, blocker.z) !== null) continue;
      const near = road.nearest(blocker.x, blocker.z);
      if (player.near && Math.hypot(blocker.x - car.x, blocker.z - car.z) < 14) {
        const d = signed(near.s - player.s);
        s0 = Math.min(s0, d - 1.1);
        s1 = Math.max(s1, d + 1.1);
        player.side0 = Math.min(player.side0, near.side - 1.1);
        player.side1 = Math.max(player.side1, near.side + 1.1);
      } else points.push({ s: near.s, side: near.side });
    }
    if (player.near) {
      player.s = road.wrap(player.s + (s0 + s1) / 2);
      player.reach = (s1 - s0) / 2;
    }
  }

  /**
   * Where something is as `t` sees it, into `out`: how far ahead of t's front its near and far
   * ends are (`a0`, `a1`), how far right of the road's middle its sides are, the way t goes (`n0`,
   * `n1`), and how fast it is coming towards t (`u`).
   */
  function relative(t, o, out) {
    const ahead = signed((o.s - t.s) * t.direction);
    const same = o.direction === t.direction;
    const psi = Math.abs(o.line.psi);
    const half = o.half * Math.cos(psi) + Math.max(o.front, o.length / 2) * Math.sin(psi) + 0.1;
    const n = same ? o.line.n : -o.line.n;
    out.a0 = ahead - (same ? o.back : o.front) - t.front;
    out.a1 = ahead + (same ? o.front : o.back) - t.front;
    out.n0 = n - half;
    out.n1 = n + half;
    out.u = same ? -o.line.speed : o.line.speed;
    return out;
  }
  function relativeToPlayer(t, out) {
    const ahead = signed((player.s - t.s) * t.direction);
    out.a0 = ahead - player.reach - t.front;
    out.a1 = ahead + player.reach - t.front;
    out.n0 = t.direction > 0 ? player.side0 : -player.side1;
    out.n1 = t.direction > 0 ? player.side1 : -player.side0;
    out.u = -player.along * t.direction;
    return out;
  }
  const seen = { a0: 0, a1: 0, n0: 0, n1: 0, u: 0 };
  const car = { a0: 0, a1: 0, n0: 0, n1: 0, u: 0 };
  const coming = { a0: 0, a1: 0, n0: 0, n1: 0, u: 0 };
  /** What an emergency vehicle has to get by, and how much room it leaves each, and the lines it might take by them. */
  const nearby = [];
  const options = [];

  /**
   * How far right of the road's middle `t` will be when it is `a` metres further on, as [least,
   * most]: on the line it is steering for, once it has had the room to come onto it, and back in
   * its lane once it is past what it is going round.
   */
  function corridor(t, a, plan) {
    const settle = 2.2 * lookahead(t.line, t.line.speed);
    let lo = plan.to;
    let hi = plan.to;
    if (a < settle) {
      lo = Math.min(lo, t.line.n);
      hi = Math.max(hi, t.line.n);
    }
    if (t.pass && a > plan.past) {
      lo = a > plan.past + settle ? plan.lane : Math.min(lo, plan.lane);
      hi = a > plan.past + settle ? plan.lane : Math.max(hi, plan.lane);
    }
    return [lo, hi];
  }

  /**
   * Slows `t` to stop with its front `stop` metres on, or to keep that far behind something going
   * at `moving`, and as hard as need be within `room`.
   */
  function stopBy(plan, stop, room = stop + 4, moving = 0) {
    plan.target = Math.min(plan.target, Math.sqrt(Math.max(0, moving * moving + 2 * EASY * stop)));
    plan.room = Math.min(plan.room, room);
    if (moving < 0.3) plan.stop = Math.min(plan.stop, stop);
  }

  /** Whether the other half of the road ahead of `t` is clear of anyone coming the other way for `distance` metres. */
  function otherHalfClear(t, distance) {
    for (const o of everyone) {
      if (o === t || !(o.active ?? true) || o.direction === t.direction) continue;
      const r = relative(t, o, coming);
      if (r.a1 > -2 && r.a0 < distance && r.n0 < 0.5) return false;
    }
    return true;
  }

  /** Whether the road ahead of `t` is straight enough for `distance` metres to see that it is clear. */
  function straightAhead(t, distance) {
    const a = road.at(t.s);
    for (const d of [distance / 2, distance]) {
      const b = road.at(t.s + d * t.direction);
      if (Math.acos(Math.min(1, a.dx * b.dx + a.dz * b.dz)) > OVERTAKE.bend) return false;
    }
    return true;
  }

  /**
   * Goes round `r`, the player's car or a crawling traveller, if it is in or near `t`'s line: to
   * the right if there is room, or on the other half of the road if there is room and no one is
   * coming; otherwise it stops short and waits. `what` is what it is going round, `speed` how
   * fast, and `clear` how far ahead the other half must be clear for each metre it has to go; it
   * moves out onto the other half `pullOut` metres before it, and `early` metres sooner for each m/s
   * it closes on it.
   */
  function goRound(t, r, plan, { what, speed, clear, pullOut = PULL_OUT[0], early = PULL_OUT[1] }) {
    const lane = plan.lane;
    const long = t.front + t.back > 6.5;
    const out = Math.min(70, (pullOut + early * Math.max(0, r.u)) * (long ? 1.3 : 1));
    const passing = t.pass?.what === what;
    const notice = NOTICE[0] + NOTICE[1] * t.line.speed;
    if (!passing && (r.a0 > notice || r.a1 < 0)) return false;
    const inLine = r.n1 > lane - t.half - CLEARANCE && r.n0 < lane + t.half + CLEARANCE;
    if (!passing && !inLine) return false;
    // Past it: back into its lane.
    if (r.a1 < -t.back - (what === 'car' ? 2 : 6)) {
      t.pass = null;
      return false;
    }
    const room = Math.min(
      edge(road.wrap(t.s + (t.front + Math.max(0, r.a0)) * t.direction)),
      roomAlong(t, Math.max(0, r.a1)),
    );
    // As much room as it likes beside it, though no further over than its own lane, or as much as
    // there is if that is still enough.
    const right = Math.min(
      Math.max(r.n1 + CLEARANCE + t.half, lane),
      Math.max(r.n1 + NEAR_MISS + 0.1 + t.half, room - t.half - 0.1),
    );
    const left = Math.max(
      Math.min(r.n0 - CLEARANCE - t.half, lane),
      Math.min(r.n0 - NEAR_MISS - 0.1 - t.half, t.half + 0.1 - room),
    );
    const over = Math.abs(t.line.n - lane) > 0.5;
    // Going round on the left takes it onto the other half, which must be clear of anyone coming.
    const fits = side =>
      side > 0
        ? right + t.half <= room - 0.05
        : left - t.half >= 0.05 - room &&
          (left - t.half > 0.3 ||
            (passing && over) ||
            otherHalfClear(t, (Math.max(0, r.a1) + t.front + t.back + 20) * clear));
    let side = passing && fits(t.pass.side) ? t.pass.side : 0;
    if (!side) {
      const order = right - lane <= lane - left ? [1, -1] : [-1, 1];
      side = order.find(fits) ?? 0;
    }
    if (!side) {
      if (passing && over) {
        // Already out beside it: carry on, slowly, and let the others wait.
        plan.to = t.pass.line;
        plan.target = Math.min(plan.target, speed);
        plan.past = r.a1 + t.back + 2;
        return true;
      }
      t.pass = null;
      plan.waiting = true;
      // Waiting for the other half to clear, it stays far enough back to pull out round from a standstill.
      const across = left - t.half >= 0.05 - room ? PULL_ROOM * (lane - left) * (long ? 1.4 : 1) : 0;
      stopBy(plan, r.a0 - Math.max(WAIT, across) - 1.5 * Math.max(0, r.u), r.a0 - 1.5);
      return true;
    }
    const line = side > 0 ? right : left;
    // Eased off to go past by the time it gets there, or by the time it moves out onto the other half.
    const across = side < 0 && left - t.half < 0.3;
    const easy = across ? out : 12 + 4 * Math.max(0, r.u);
    plan.target = Math.min(plan.target, Math.sqrt(speed * speed + 2 * EASE * Math.max(0, r.a0 - easy)));
    // Out onto the other half only when near enough to be past soon.
    if (!passing && across && r.a0 > out) return true;
    const tight = passing && t.pass.tight;
    t.pass = { what, side, line, tight };
    plan.to = line;
    plan.past = r.a1 + t.back + 2;
    // Overtaking, it moves out before it speeds up.
    if (what !== 'car' && Math.abs(t.line.n - line) > 0.8) plan.target = Math.min(plan.target, 1 - r.u);
    // Pulling out from behind the car at a crawl, close to it and still to get across, it steers
    // more sharply, as a driver does.
    if (what === 'car' && t.line.speed < 3 && r.a0 > 0 && Math.abs(line - t.line.n) > 0.3)
      plan.nearer = Math.max(2.5 + 0.9 * t.line.speed, 0.45 * r.a0);
    // How close it comes to the car on the way is seen to once the line it steers for is settled.
    if (what === 'car') plan.round = true;
    else keepClear(t, r, plan, NEAR_MISS);
    return true;
  }

  /**
   * Never so close to `r` on the way round that there is less than `least` between them: if it
   * would be, `t` stops before then. Stopped there a while, at an angle, it creeps on by a little
   * closer rather than stay, though never touching.
   */
  function keepClear(t, r, plan, least) {
    let hit = closeOnWay(t, r, plan.to, t.pass.tight ? TIGHT * least : least, plan.nearer);
    if (
      hit < Infinity &&
      !t.pass.tight &&
      t.waited > 1 &&
      closeOnWay(t, r, plan.to, TIGHT * least, plan.nearer) === Infinity
    ) {
      t.pass.tight = true;
      hit = Infinity;
    }
    if (t.pass.tight) plan.target = Math.min(plan.target, 1.5);
    if (hit < Infinity) {
      stopBy(plan, hit - 2.5, hit - 1);
      plan.waiting = t.line.speed < 0.5;
    }
  }

  /**
   * How far `t` would go, steering for the line `to`, before it came within `margin` of `r`
   * (which comes towards it at `r.u`), or Infinity if it never would.
   */
  function closeOnWay(t, r, to, margin, nearer = Infinity) {
    const v = Math.max(t.line.speed, 1.5);
    return foresee(
      t.line,
      to,
      v,
      x => bendAt(t.s + (x + t.front) * t.direction, t.direction),
      (x, n, psi) => tooClose(t, r, x, n, psi, margin, v),
      Math.max(0, r.a1) + t.front + t.back + 4,
      nearer,
    );
  }

  /**
   * Whether `t`, having gone `x` metres on at `v` to stand `n` right of the road's middle heading
   * `psi` to it, comes within `margin` of `r` (as `relative` gives it), which comes on at `r.u`.
   */
  function tooClose(t, r, x, n, psi, margin, v) {
    // The stretch of its body beside `r`, measured forwards from its middle.
    const rig = t.front + t.back;
    const shift = (r.u * x) / v;
    const from = Math.max(x - rig, r.a0 - shift) - x + t.front;
    const to = Math.min(x, r.a1 - shift) - x + t.front;
    if (from > to) return false;
    const sin = Math.sin(psi);
    const across = t.half * Math.cos(psi);
    const right = n + across + Math.max(from * sin, to * sin);
    const left = n - across + Math.min(from * sin, to * sin);
    return right > r.n0 - margin && left < r.n1 + margin;
  }

  /** Whether something solid stands within VERGE.clear of (x, z). */
  function solidNear(x, z) {
    if (!solids) return false;
    for (const obstacle of solids.near(x, z, VERGE.clear)) if (penetration(x, z, VERGE.clear, obstacle)) return true;
    return false;
  }

  /** Whether the car leaves `t` no way by on the road either side of it, with all the room it leaves the car. */
  function carBlocks(t) {
    const half = edge(player.s);
    const need = 2 * (t.half + RESPONDER.near) + 0.2;
    return car.n0 + half < need && half - car.n1 < need;
  }

  /**
   * How far from the road's middle on `side` of it (1 to the right of the way `t` goes, -1 to the
   * left) `t`'s side may reach all along the road from `from` to `to` metres ahead of its middle:
   * the road's edge, or further out onto the verge where the ground beside it is open all along,
   * and clear of the posts beside the road from `near` to `far` metres ahead.
   */
  function vergeReach(t, side, from, to, [near, far] = [from, to]) {
    let reach = Infinity;
    const way = side * t.direction;
    for (let d = from; d <= to; d += VERGE.every) {
      const s = road.wrap(t.s + d * t.direction);
      const half = edge(s);
      const base = road.offset(s, way * half);
      let open = 0;
      if (!narrow(s) && !onDeck(base.x, base.z)) {
        const height = drivingHeight(base.x, base.z);
        for (let w = 0.5; w <= VERGE.most + 1e-6; w += 0.5) {
          const p = road.offset(s, way * (half + w));
          if (!isDriveable(p.x, p.z) || waterDepth(p.x, p.z) > 0.02 || onDeck(p.x, p.z)) break;
          if (Math.abs(drivingHeight(p.x, p.z) - height) > VERGE.steep * w || solidNear(p.x, p.z)) break;
          open = w;
        }
      }
      reach = Math.min(reach, half + Math.max(0, open - VERGE.margin));
    }
    for (const post of posts) {
      const d = signed((post.s - t.s) * t.direction);
      if (d > near && d < far && post.side * way > 0) reach = Math.min(reach, Math.abs(post.side) - VERGE.post);
    }
    return reach;
  }

  /**
   * Leading the way, an emergency vehicle picks its line across the road afresh each moment: the
   * one that takes it furthest before it would come too close to anything near it, the car (never
   * nearer than RESPONDER.near), those stopped for it (RESPONDER.squeeze) and those still coming.
   * It keeps to the line it has unless another takes it a good way further, eases off going by,
   * and stops short of what it cannot get by, which is how it weaves between them. With the car
   * alone standing across the road it waits a little, then looks out over the verge as well.
   */
  function responderWay(t, plan) {
    const rig = t.front + t.back;
    let count = 0;
    const note = (r, margin, firm = 0) => {
      const slot = nearby[count] ?? (nearby[count] = { a0: 0, a1: 0, n0: 0, n1: 0, u: 0, margin: 0 });
      Object.assign(slot, r).margin = margin;
      slot.firm = firm;
      count++;
    };
    if (player.near && car.a1 > -rig && car.a0 < 90) note(car, RESPONDER.near, RESPONDER.near);
    for (const o of everyone) {
      if (o === t || !(o.active ?? true)) continue;
      const r = relative(t, o, seen);
      if (r.a1 < -rig || r.a0 > 90) continue;
      if (o.line.speed < 0.5) note(r, RESPONDER.squeeze);
      else if (o.direction !== t.direction) note(r, 0.5);
    }
    if (!count) {
      t.aim = null;
      t.tight = false;
      t.verge = false;
      return;
    }
    // The car alone across the road, standing still, with no way by it on the road: once it has
    // waited a while it may go round on the verge, and keeps to that until it is by the car.
    if (!(player.near && car.a1 > -rig && car.a0 < 30)) t.verge = false;
    else if (!t.verge && t.waited > VERGE.after && player.still > VERGE.still && carBlocks(t)) {
      // The stretch of verge it needs, from where it stands to far enough past the car to come
      // back onto the road.
      t.verge = true;
      t.vergeEnd = road.wrap(t.s + (Math.max(0, car.a1) + t.front + rig + 12) * t.direction);
      t.tight = false;
      t.planned = 0;
    }
    // Having waited a while with no way by, it creeps on at a walking pace a little closer, until
    // it is past whatever held it up.
    let close = false;
    let nearest = Infinity;
    for (let i = 0; i < count; i++) {
      if (nearby[i].a0 < 10 && nearby[i].a1 > -rig) close = true;
      if (nearby[i].a0 > 0) nearest = Math.min(nearest, nearby[i].a0);
    }
    if (!close) t.tight = false;
    const scale = t.tight ? RESPONDER.tight : 1;
    // At a crawl, close behind something, it steers more sharply to pull out round it, as a driver does.
    const nearer = t.line.speed < 3 ? Math.max(2.5 + 0.9 * t.line.speed, 0.45 * nearest) : Infinity;
    // How far it gets on a line before it comes too close to those standing still, and to those
    // on the move: one look along the way it would go, at all of them at once.
    let still = Infinity;
    let moving = Infinity;
    let reach = 0;
    for (let i = 0; i < count; i++) reach = Math.max(reach, Math.max(0, nearby[i].a1) + rig + 4);
    const v = Math.max(t.line.speed, 1.5);
    // How far out its corners may go: over the open verge once it has taken to that, and only to
    // the road's edge while the car leaves no way by on it, or it would set off on a line that
    // looks to swing round the car off the road, and stop askew too close behind it to go round.
    const kerb = !t.verge && player.near && car.a1 > -rig && carBlocks(t) ? edge(player.s) : Infinity;
    const look = line => {
      still = Infinity;
      moving = Infinity;
      foresee(
        t.line,
        line,
        v,
        x => bendAt(t.s + (x + t.front) * t.direction, t.direction),
        (x, n, psi) => {
          // Its corners keep inside those limits as if they were walls.
          if ((t.verge || kerb < Infinity) && still === Infinity && x > 1) {
            const [ahead, behind, across] = [t.front * Math.sin(psi), -t.back * Math.sin(psi), t.half * Math.cos(psi)];
            if (
              n + across + Math.max(ahead, behind) > (t.verge ? t.reaches[1] : kerb) ||
              n - across + Math.min(ahead, behind) < -(t.verge ? t.reaches[0] : kerb)
            )
              still = x;
          }
          for (let i = 0; i < count; i++) {
            const r = nearby[i];
            const standing = Math.abs(r.u) < 0.5;
            if (
              (standing ? still : moving) < Infinity ||
              !tooClose(t, r, x, n, psi, Math.max(r.margin * scale, r.firm), v)
            )
              continue;
            if (standing) still = x;
            else moving = x;
          }
          return still < Infinity && moving < Infinity;
        },
        reach,
        nearer,
      );
      // A line that never gets by those standing still is no use waiting on.
      return (still === Infinity ? 200 : 0) + Math.min(still, moving, 100) - 0.4 * Math.abs(line - RESPONDER.line);
    };
    // It chooses its line afresh every so often, and keeps to it in between.
    t.planned -= step;
    if (t.planned <= 0 || t.aim === null) {
      t.planned = RESPONDER.every;
      const aim = t.aim ?? t.line.n;
      let best = aim;
      let bestScore = look(aim) + 3;
      let bestMoving = moving;
      let bestStill = still;
      const edge = roomAlong(t, 60) - t.half - 0.15;
      let [lo, hi] = [-edge, edge];
      if (t.verge) {
        // Out over the verge, either side, from its tail to well past the car.
        // A post beside the road matters only where it is all the way out, going by the car.
        const to = signed((t.vergeEnd - t.s) * t.direction);
        const by = [car.a0 + t.front - rig - VERGE.swing, car.a1 + t.front + rig + VERGE.swing];
        t.reaches[0] = vergeReach(t, -1, -t.back, to, by);
        t.reaches[1] = vergeReach(t, 1, -t.back, to, by);
        lo = Math.min(lo, t.half - t.reaches[0]);
        hi = Math.max(hi, t.reaches[1] - t.half);
      }
      let k = 0;
      for (let line = lo; line <= hi + 1e-6; line += 0.25, k++) {
        const score = look(line);
        const option = options[k] ?? (options[k] = { line: 0, still: 0, moving: 0 });
        [option.line, option.still, option.moving] = [line, still, moving];
        if (score > bestScore) [best, bestScore, bestStill, bestMoving] = [line, score, still, moving];
      }
      t.aim = best;
      // Someone still coming along that line, and soon to meet it: it waits where it leaves them
      // room to come by, on the nearest line to it that does and where it can stop gently.
      t.wait = best;
      const stopping = t.line.speed ** 2 / (2 * EASY) + WAIT;
      if (bestMoving < bestStill && bestMoving < stopping + 30) {
        let closest = Infinity;
        for (let i = 0; i < k; i++) {
          const { line, still, moving } = options[i];
          if (moving === Infinity && still > Math.min(bestStill, stopping) && Math.abs(line - best) < closest)
            [t.wait, closest] = [line, Math.abs(line - best)];
        }
      }
    }
    const best = t.aim;
    const wait = t.wait;
    look(wait);
    plan.to = wait;
    // It steers as it looked, so that it goes where it saw it had room.
    plan.nearer = nearer;
    // Stopping short of what it cannot get by, far enough back to pull out from there onto the line
    // that takes it on once they have come by.
    const far = Math.min(still, wait === best ? moving : Infinity);
    if (far < Infinity) {
      stopBy(plan, far - Math.max(WAIT, PULL_ROOM * Math.abs(best - wait) * (rig > 6.5 ? 1.4 : 1)), far - 1);
      plan.waiting = t.line.speed < 0.5;
      if (t.waited > 1 && far < 2 * WAIT && !t.verge) t.tight = true;
    }
    if (t.tight) plan.target = Math.min(plan.target, 1.5);
    // Slower the closer it goes by them.
    for (let i = 0; i < count; i++) {
      const r = nearby[i];
      if (r.a0 > 30 || r.a1 < -rig) continue;
      const gap = Math.max(r.n0 - wait - t.half, wait - t.half - r.n1);
      if (gap < 2) plan.target = Math.min(plan.target, Math.sqrt((gap < 1 ? 9 : 36) + 2 * EASE * Math.max(0, r.a0)));
    }
  }

  /**
   * Stopped in front of an emergency vehicle coming towards it that has stood a while with no way
   * by, as when the car stands across the road and `t` waits beyond it in the only gap, `t` backs
   * up slowly, straight back, a little way, while there is room behind it; then it stands where it
   * is until the emergency vehicle is by, rather than come forward again into its way.
   */
  function backUp(t, responder, plan) {
    if (t.backedFor !== calls) [t.backed, t.backedFor] = [0, calls];
    const r = relative(responder, t, coming);
    const inWay =
      !t.trailer &&
      responder.direction !== t.direction &&
      responder.waited > BACK_UP.after &&
      r.a0 < 30 &&
      r.a1 > 0 &&
      t.line.speed < 0.3;
    let behind = Infinity;
    const lo = t.line.n - t.half - 0.5;
    const hi = t.line.n + t.half + 0.5;
    const room = o => {
      if (o.a1 >= 0 || o.n1 < lo || o.n0 > hi) return;
      behind = Math.min(behind, -o.a1 - t.front - t.back);
    };
    for (const o of everyone) if (o !== t && (o.active ?? true)) room(relative(t, o, seen));
    if (player.near) room(relativeToPlayer(t, car));
    t.backing = (inWay || t.reverse > 0) && t.backed < BACK_UP.most && behind > BACK_UP.room + t.reverse ** 2;
    if (t.backed > 0) {
      plan.target = 0;
      stopBy(plan, 0, 0.5);
    }
  }

  /** `t` keeps its distance behind `o`, going its way, or stops well short and lets it by, coming the other way. */
  function giveWay(t, r, o, plan) {
    if (o.direction === t.direction)
      stopBy(
        plan,
        r.a0 - FOLLOW[0] - FOLLOW[1] * o.line.speed,
        r.a0 - 1 + o.line.speed ** 2 / (2 * HARD),
        o.line.speed,
      );
    else stopBy(plan, r.a0 - WAIT - 1.5 * Math.max(0, r.u), r.a0 - 2);
  }

  /** What `t` does this step: where it steers for and how fast it goes. */
  function planFor(t, responder) {
    const plan =
      t.plan ??
      (t.plan = {
        to: 0,
        target: 0,
        room: Infinity,
        stop: Infinity,
        nearer: Infinity,
        lane: 0,
        past: 0,
        waiting: false,
        round: false,
      });
    const leading = t === responder;
    const gap = leading ? Infinity : worksGap(t);
    plan.lane = leading ? RESPONDER.line : laneOf(t, gap < Infinity);
    plan.to = plan.lane;
    plan.target = t.cruise;
    plan.room = Infinity;
    plan.stop = Infinity;
    plan.nearer = Infinity;
    plan.past = 0;
    plan.waiting = false;
    plan.round = false;
    const margin = leading ? RESPONDER.margin : 0.3;

    // Pull over onto the verge while an emergency vehicle goes by, though not where it's narrow;
    // and once it has gone by, not again for it, should it catch it up.
    let yielding = false;
    if (responder && !leading) {
      const ahead = signed((responder.s - t.s) * t.direction);
      const towards = responder.direction !== t.direction ? ahead : -ahead;
      // Gone by it, not merely far behind it on a road that comes round again.
      if (towards <= -YIELD.past && towards > -YIELD.ahead) t.yielded = calls;
      yielding = t.yielded !== calls && towards < YIELD.ahead && towards > -YIELD.past;
    }
    // The player's car with its blue lamps on, coming towards it or up behind it, the same, though
    // where the road is too narrow to pull over it keeps going; and an emergency vehicle leading the
    // way goes on. Once the car is far off again, it pulls over for it again when it next comes.
    let forCar = false;
    if (!yielding && !leading && player.near && player.blue && player.direction) {
      const ahead = signed((player.s - t.s) * t.direction);
      const towards = player.direction !== t.direction ? ahead : -ahead;
      if (towards <= -YIELD.past && towards > -YIELD.ahead) t.gaveWay = player.calls;
      else if (towards >= YIELD.ahead) t.gaveWay = null;
      forCar =
        t.gaveWay !== player.calls &&
        player.still < BLUE_WAIT &&
        !narrow(t.s) &&
        towards < YIELD.ahead &&
        towards > -YIELD.past;
      yielding = forCar;
    }
    // Already out going round the car, and close to it, it finishes going round it first.
    if (player.near) relativeToPlayer(t, car);
    if (yielding && player.near && t.pass?.what === 'car' && t.line.n < plan.lane - 0.5 && car.a0 < 15)
      yielding = false;
    if (yielding) {
      t.pass = null;
      if (!narrow(t.s)) plan.to = vergeOf(t);
      plan.target = Math.abs(t.line.n - plan.to) > 0.25 ? 3.5 : 0;
    }

    // The player's car: go round it, or wait for room to.
    if (player.near) {
      const r = car;
      if (-r.u > 2.5 && !t.pass && r.a0 > 0) {
        // Driving on ahead of it in its lane: it follows.
        if (r.n1 > plan.lane - t.half - margin && r.n0 < plan.lane + t.half + margin)
          stopBy(plan, r.a0 - FOLLOW[0] - FOLLOW[1] * -r.u, r.a0 - 1 + r.u ** 2 / (2 * HARD), -r.u);
      } else if (forCar) {
        // Pulled over for the car itself, it waits on the verge; short of the car, if the car is
        // in its way there.
        const inLine = r.n1 > plan.to - t.half - margin && r.n0 < plan.to + t.half + margin;
        if (r.a1 > 0 && inLine) stopBy(plan, r.a0 - WAIT, r.a0 - 1.5);
      } else if (yielding) {
        // It pulls over well short of the car, where it can stop gently in time, or else as far
        // past it, so as not to stand near it where the emergency vehicle has to get by.
        // Behind it, it stops far enough back to pull out round it afterwards.
        const stopping = t.line.speed ** 2 / (2 * YIELD.brake);
        const inLine = r.n1 > plan.to - t.half - margin && r.n0 < plan.to + t.half + margin;
        const across = inLine
          ? PULL_ROOM * (plan.to - r.n0 + CLEARANCE + t.half) * (t.front + t.back > 6.5 ? 1.4 : 1)
          : 0;
        const short = inLine ? Math.max(WAIT, across) : YIELD.short;
        if (r.a1 > 0 && (inLine || r.a0 - short > stopping)) stopBy(plan, r.a0 - short, r.a0 - 1.5);
        else if (r.a1 > -t.front - t.back - YIELD.short) {
          // Too close to stop short of it, it goes on past it, though never nearer than it would
          // creep by it going round it.
          const hit = closeOnWay(t, r, plan.to, TIGHT * NEAR_MISS);
          if (hit === Infinity) plan.target = Math.max(plan.target, 3);
          else stopBy(plan, hit - 2.5, hit - 1);
        }
      } else if (!leading) {
        const long = t.front + t.back > 6.5;
        const speed = Math.max(2.5, PASSING[long ? 1 : 0] - 0.3 * Math.max(0, r.u));
        goRound(t, r, plan, { what: 'car', speed, clear: ONCOMING });
      }
    } else if (t.pass?.what === 'car') t.pass = null;
    if (leading) responderWay(t, plan);
    // Off the edge of the road, on the verge or making for it, it goes slowly.
    if (leading && Math.max(Math.abs(t.line.n), Math.abs(plan.to)) + t.half > edge(t.s) + 0.05)
      plan.target = Math.min(plan.target, VERGE.speed);

    // Everyone else on the road.
    for (const o of everyone) {
      if (o === t || !(o.active ?? true)) continue;
      const r = relative(t, o, seen);
      // Someone coming up beside it from behind, out where it would move over to: it keeps to
      // the line it is on until they are by.
      if (!leading && r.a1 < 0 && o.direction === t.direction && o.line.speed > 1) {
        const behind = MIRROR + 4 * Math.max(0, o.line.speed - t.line.speed);
        const lo = Math.min(t.line.n, plan.to) - t.half - margin;
        const hi = Math.max(t.line.n, plan.to) + t.half + margin;
        const here = r.n1 > t.line.n - t.half - margin && r.n0 < t.line.n + t.half + margin;
        if (r.a1 > -behind && r.n1 > lo && r.n0 < hi && !here) plan.to = t.line.n;
      }
      if (r.a1 < 0 || r.a0 > 150) {
        // Gone by it, or left far behind: that pass is over.
        if (t.pass?.what === o) t.pass = null;
        continue;
      }
      // A crawling traveller ahead in its lane, which it goes round where the road is clear and straight.
      if (
        !yielding &&
        !responder &&
        o.crawls &&
        o.direction === t.direction &&
        (t.pass?.what === o ||
          (t.cruise > o.cruise + OVERTAKE.faster && t.waited === 0 && straightAhead(t, OVERTAKE.sight))) &&
        !inWorks(t.s, MOVE_OVER + OVERTAKE.sight) &&
        !narrow(t.s) &&
        !(
          player.near &&
          signed((player.s - t.s) * t.direction) > -10 &&
          signed((player.s - t.s) * t.direction) < OVERTAKE.sight
        )
      ) {
        // Someone coming before it has drawn level: it stays, or drops back, in behind and waits for another chance.
        if (r.a0 > 2 && !otherHalfClear(t, OVERTAKE.sight)) {
          if (t.pass?.what === o) t.pass = null;
        } else if (
          goRound(t, r, plan, { what: o, speed: t.cruise, clear: 0, pullOut: 20, early: 2 }) &&
          t.pass?.what === o
        )
          continue;
        plan.to = t.pass ? plan.to : plan.lane;
      }
      // Pulled over, it goes on by an emergency vehicle waiting for it as close as it comes itself.
      const room = yielding && o === responder ? RESPONDER.margin : margin;
      const [lo, hi] = corridor(t, Math.max(0, r.a0), plan);
      if (r.n1 < lo - t.half - room || r.n0 > hi + t.half + room) continue;
      // In the way only of where it is now, not of the line it is steering back to: it goes on,
      // steering over, unless it would come too close on the way.
      const clearOfLine = r.n1 < plan.to - t.half - room || r.n0 > plan.to + t.half + room;
      if (r.a0 > 0 && clearOfLine && closeOnWay(t, r, plan.to, room === margin ? margin + 0.3 : room) === Infinity)
        continue;
      // Already beside it and clear of it, it keeps to the line it is on until it is by, rather
      // than steer into it (leading the way, it has already chosen a line clear of everyone).
      if (!leading && r.a0 <= 0 && (r.n1 < t.line.n - t.half - room || r.n0 > t.line.n + t.half + room)) {
        plan.to = t.line.n;
        continue;
      }
      // Leading the way, it picks its own way by those stopped for it.
      if (leading && o.line.speed <= 0.5) continue;
      giveWay(t, r, o, plan);
    }

    // Going round the car, never too close to it on the line it has settled on.
    if (plan.round) keepClear(t, car, plan, NEAR_MISS);

    // Points in the road it waits behind: ducks crossing, the barriers of a level crossing.
    for (const p of points) {
      const a = signed((p.s - t.s) * t.direction) - t.front;
      if (a < 1 || a > 60) continue;
      const [lo, hi] = corridor(t, a, plan);
      const n = p.side * t.direction;
      if (n < lo - t.half - 1.3 || n > hi + t.half + 1.3) continue;
      stopBy(plan, a - POINT_GAP, a - 1.5);
    }
    if (gap < Infinity) stopBy(plan, gap - 1.5, gap + 0.5);
    if (yielding && plan.target > 3.5) plan.target = 3.5;
    if (yielding && !forCar) backUp(t, responder, plan);
    else t.backing = false;

    // Waiting a while for the player's car to make room, it gives a soft toot, now and then.
    if (plan.waiting && t.line.speed < 0.3) {
      t.waited += step;
      if (t.waited > TOOT.after && time - t.tooted > TOOT.between && !leading) {
        t.tooted = time;
        t.flash = 0.8;
        toot?.(t.root.position.x, t.root.position.z);
      }
    } else if (t.line.speed > 1) t.waited = 0;
  }

  /**
   * Sends the next visitor (or the one of a given `kind`) along the road towards the
   * player, starting out of sight behind them.
   */
  function callOut(car, kind) {
    if (!visitors.length || active() || !road.isNear(car.x, car.z, 24)) return false;
    const { s: playerS } = road.nearest(car.x, car.z);
    const visitor = visitors.find(v => v.kind === kind) ?? visitors[calls % visitors.length];
    for (const direction of random() < 0.5 ? [1, -1] : [-1, 1]) {
      const s = road.wrap(playerS - direction * 190);
      const start = road.at(s);
      // Where the road doubles back, the start could be in plain view.
      if (Math.hypot(start.x - car.x, start.z - car.z) < 130) continue;
      if (travellers.some(t => apart(t.s, s) < 40)) continue;
      onRoad(visitor, visitor.emergency ? RESPONDER.line : LANE, visitor.cruise);
      Object.assign(visitor, { active: true, s, direction, driven: 0 });
      calls++;
      return true;
    }
    return false;
  }

  /**
   * Moves a vehicle to its place on the road, spins its wheels and steers round the bends, and
   * pulls its trailer. Out of sight, only where it is matters.
   */
  function place(t, dt) {
    const p = road.offset(t.s, t.direction * t.line.n);
    const trailer = t.trailer;
    if (!t.root.parent) {
      t.root.position.set(p.x, t.root.position.y, p.z);
      t.steering.heading = null;
      if (trailer) trailer.axle = null;
      return;
    }
    const heading = headingOf(p.dx * t.direction, p.dz * t.direction) - t.line.psi;
    const pose = chassisPose(p.x, p.z, heading, drivingHeight, t.layout);
    t.root.position.set(p.x, pose.height + 0.06, p.z);
    t.root.rotation.set(pose.pitch, heading, pose.roll, 'YXZ');
    t.body.rotation.set(t.line.pitch, 0, t.line.roll);
    const speed = t.line.speed;
    const angle = steer(t.steering, heading, speed, dt);
    for (const wheel of t.wheels) {
      if (wheel.front) wheel.pivot.rotation.y = angle;
      turnWheel(wheel.spin, (speed - t.reverse) * dt, wheel.radius);
    }
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const radius = Math.min(1.3, Math.max(1.0, t.half));
    const top = pose.height + CLEAR_ABOVE;
    for (const offset of t.along) colliders.push({ x: p.x - sin * offset, z: p.z - cos * offset, radius, top });
    if (!trailer) return;
    // The trailer's axle follows the hitch, as a trailer's does, its drawbar always as long.
    const hx = p.x + sin * trailer.hitch;
    const hz = p.z + cos * trailer.hitch;
    if (!trailer.axle) trailer.axle = { x: hx + sin * trailer.tongue, z: hz + cos * trailer.tongue };
    const dx = trailer.axle.x - hx;
    const dz = trailer.axle.z - hz;
    const d = Math.hypot(dx, dz) || 1;
    trailer.axle.x = hx + (dx / d) * trailer.tongue;
    trailer.axle.z = hz + (dz / d) * trailer.tongue;
    trailer.heading = Math.atan2(dx, dz);
    const { x, z } = trailer.axle;
    const towed = chassisPose(x, z, trailer.heading, drivingHeight, trailer.layout);
    trailer.root.position.set(x, towed.height + 0.06, z);
    trailer.root.rotation.set(towed.pitch, trailer.heading, towed.roll, 'YXZ');
    for (const wheel of trailer.wheels) turnWheel(wheel.spin, (speed - t.reverse) * dt, wheel.radius);
    const ts = Math.sin(trailer.heading);
    const tc = Math.cos(trailer.heading);
    for (const offset of trailer.along) colliders.push({ x: x - ts * offset, z: z - tc * offset, radius: 1.1, top });
  }

  function honkBack(t, dt, night) {
    if (t.honkAt !== null && (t.honkAt -= dt) <= 0) {
      t.honkAt = null;
      t.flash = 0.8;
      t.onHonk?.(t.root.position.x, t.root.position.z);
    }
    t.flash = Math.max(0, t.flash - dt);
    t.lamps.emissiveIntensity = 0.2 + night * 1.4 + (t.flash > 0 && Math.sin(t.flash * 30) > 0 ? 2 : 0);
    t.glows.visible = night > 0.25;
    setGlow(LAMP_GLOW.head, THREE.MathUtils.smoothstep(night, 0.25, 0.8));
    setGlow(LAMP_GLOW.tail, LAMP_GLOW.head.uniforms.lit.value * 0.6);
  }

  /** One step along the road for `t`, as planned. */
  function drive(t, dt) {
    const along = stepLine(t.line, t.plan, bendAt(t.s, t.direction), dt);
    // Backing up, it eases in and out of it, and slows to a stop before it has gone as far as it may.
    const left = Math.max(0, BACK_UP.most - t.backed);
    const want = t.backing ? Math.min(BACK_UP.speed, Math.sqrt(2 * BACK_UP.ease * left)) : 0;
    if (t.reverse < want) t.reverse = Math.min(want, t.reverse + BACK_UP.ease * dt);
    else t.reverse = Math.max(want, t.reverse - BACK_UP.ease * dt);
    t.backed += t.reverse * dt;
    t.line.n -= t.reverse * Math.sin(t.line.psi) * dt;
    t.s = road.wrap(t.s + (along - t.reverse * Math.cos(t.line.psi) * dt) * t.direction);
    place(t, dt);
  }

  const colliders = [];
  const active = () => visitors.find(v => v.active);
  const moving = [];
  // How long it is since the traffic was last moved on.
  let owed = 0;

  /** Whether nobody can see any of the traffic from where `driver` is, nor meet it soon. */
  function unseen(driver) {
    for (const t of everyone) {
      if (!(t.active ?? true)) continue;
      if (t.root.parent) return false;
      const { x, z } = t.root.position;
      if (Math.hypot(x - driver.x, z - driver.z) < DRAW_DISTANCE + 40) return false;
    }
    return !road.isNear(driver.x, driver.z, 24);
  }

  return {
    /** Circles the player's car collides with. */
    colliders,
    /** Where each of the travellers is ({ x, z }), always up to date. */
    places,
    /** Sends a visitor out now, if the player is by the road. */
    callOut,
    /**
     * What is solid beside the road (an obstacle index) and the posts along it (points), which
     * nobody going round the car on the verge comes near.
     */
    setObstacles(obstacles, marks = []) {
      solids = obstacles;
      posts = marks.filter(mark => road.isNear(mark.x, mark.z, 12)).map(mark => road.nearest(mark.x, mark.z));
    },
    /**
     * Moves everyone on. `player` is the car, `blue` whether its blue lamps are on, `blockers`
     * points the traffic waits behind, `night` how dark it is and `onToot` what plays a
     * traveller's toot. With `rests`, traffic nobody can see is moved on only every UNSEEN_STEP.
     */
    update(frame, { player: driver, blue = false, blockers = [], night, onToot = null, rests = false }) {
      owed += frame;
      if (rests && owed < UNSEEN_STEP && unseen(driver)) return;
      const dt = owed;
      owed = 0;
      time += dt;
      step = dt;
      toot = onToot;
      colliders.length = 0;
      const visitor = active();
      if (!visitor && (nextCall -= dt) <= 0) nextCall = callOut(driver) ? between(random, network.betweenCalls) : 5;
      const responder = visitor?.emergency ? visitor : null;

      // Only those in sight are in the scene: hidden ones would still be updated every frame.
      for (const t of everyone) {
        const { x, z } = t.root.position;
        const away = Math.hypot(x - driver.x, z - driver.z);
        const shown = (t.active ?? true) && away < DRAW_DISTANCE;
        if (shown && !t.root.parent) show(t);
        else if (!shown && t.root.parent) hide(t);
        if (shown) {
          t.join(away > JOINED);
          t.trailer?.join(away > JOINED);
          t.seen = true;
        } else if (t.kinds && turnDue(t)) takeTurn(t);
      }
      readPlayer(driver, blockers, blue);
      moving.length = 0;
      moving.push(...travellers);
      if (visitor) moving.push(visitor);
      for (const t of moving) planFor(t, responder);
      for (const t of moving) {
        drive(t, dt);
        honkBack(t, dt, night);
      }
      if (responder) {
        const flash = Math.sin(time * 17) > 0;
        responder.beacons[0].emissiveIntensity = flash ? 1.6 : 0.05;
        responder.beacons[1].emissiveIntensity = flash ? 0.05 : 1.6;
      }
      // An amber lamp turns slowly, its two halves glowing by turns.
      for (const t of travellers) {
        if (!t.amber || !t.root.parent) continue;
        const glow = Math.sin(time * 4 + t.s) > 0;
        t.beacons[0].emissiveIntensity = glow ? 1.6 : 0.1;
        t.beacons[1].emissiveIntensity = glow ? 0.1 : 1.6;
      }
      if (visitor) {
        visitor.driven += visitor.line.speed * dt;
        // Once it is well past and out of sight, it has gone on its way; and so has one that has
        // stood a long while with no way by, once nobody can see it.
        const distance = Math.hypot(visitor.root.position.x - driver.x, visitor.root.position.z - driver.z);
        if ((visitor.driven > 280 || visitor.waited > STUCK) && distance > 170) visitor.active = false;
      }
    },
    /** The visitor that is out, if any, and where it is on the road. */
    visitor() {
      const v = active();
      return v
        ? {
            kind: v.kind,
            emergency: v.emergency,
            x: v.root.position.x,
            z: v.root.position.z,
            speed: v.line.speed,
            s: v.s,
            direction: v.direction,
            ...shape(v),
          }
        : null;
    },
    /** The emergency vehicle that is out, if any. */
    emergency() {
      const v = this.visitor();
      return v?.emergency ? v : null;
    },
    /** Travellers within earshot answer a honk with one of their own. */
    answerHonk(x, z, respond) {
      for (const t of [...travellers, ...visitors.filter(v => v.active)]) {
        if (t.honkAt === null && Math.hypot(t.root.position.x - x, t.root.position.z - z) < 32) {
          t.honkAt = 0.45 + random() * 0.3;
          t.onHonk = respond;
        }
      }
    },
    getState: () =>
      travellers.map(t => ({
        x: t.root.position.x,
        z: t.root.position.z,
        speed: t.line.speed,
        pulledOver: t.line.n > LANE + 0.6,
        steer: t.steering.angle,
        waiting: Boolean(t.plan?.waiting),
        passing: Boolean(t.pass),
        turn: t.turn,
        ...shape(t),
      })),
  };

  /** Where a vehicle is on the road and how big it is, for tests and probes. */
  function shape(t) {
    const p = road.offset(t.s, t.direction * t.line.n);
    return {
      s: t.s,
      direction: t.direction,
      offset: t.line.n,
      heading: headingOf(p.dx * t.direction, p.dz * t.direction) - t.line.psi,
      yaw: t.line.speed * (t.line.curve + bendAt(t.s, t.direction)),
      accel: t.line.accel,
      half: t.half,
      front: t.front,
      back: t.back,
      length: t.length,
      wheelbase: t.wheelbase,
      // The ground position, worked out even while it is out of sight.
      gx: p.x,
      gz: p.z,
    };
  }
}
