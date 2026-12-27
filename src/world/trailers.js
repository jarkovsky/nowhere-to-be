// The trailers that stand about the map: a boat trailer by the jetty, a hay wagon in the upland
// farm's yard, a caravan at the campsite, a small trailer of firewood at the logging camp, empty farm
// trailers by the depot and at farms, and tipping trailers at the sand pits, quarries, roadworks and
// in the snow, each hitched by driving into the ring on the ground ahead of its drawbar. The first
// four are taken to the place they are for (see core/hitch.js for what decides it); the rest go
// wherever they are taken. This is what is seen: the six trailers, the rings and arrows, and what
// happens at each place a trailer is left: the boat slides into the water, the horses come to the
// wagon, the caravan puts out its awning, lights its lamp and smokes, and the firewood is unloaded
// at the climbers' camp. All but the boat trailer and the caravan carry loads on their decks (see
// core/cargo.js), which world/cargo.js puts on and takes off.
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math.js';
import { capacity } from '../core/cargo.js';
import { RING, DELIVERY_RING, circlesOf, createTrailerSet, stepTrailers, tapTrailer } from '../core/hitch.js';
import { hangTrailer } from '../core/trailer.js';
import { PartsBuilder, createSmoke, vertexColorMaterial } from './build.js';
import { createLoadSpot } from '../vehicles/loads.js';
import { fileOf, satinMaterial } from '../vehicles/modelled.js';
import { sheenOfSky } from './reflection.js';
import { TRAILERS } from './layout.js';
import { drivingHeight, waterLevel } from './terrain.js';

const BEVEL = 0.05;
const DARK = '#2a2e33';
const RUBBER = '#303a35';
const GALVANISED = '#9aa39e';
const PLANK = '#b98355';
const OLD_WOOD = '#6f4a33';
const BARN_RED = '#a5503c';
const CREAM = '#eee4c8';
const RED = '#c4352a';
/** How far trailers are drawn and moved from the car, in metres. */
const NEAR = 260;
/** How high the drawbar's tip stands above the ground, standing on its jockey wheel, for each kind. */
const COUPLING = { hay: 0.63, boat: 0.5, caravan: 0.55, logs: 0.55, flat: 0.5, tipper: 0.55 };
/** The model each kind is drawn from (models/<file>.glb). Without it, it is built in code, by `KINDS`. */
const FILES = {
  hay: 'hayflat',
  boat: 'boattrailer',
  caravan: 'caravan',
  logs: 'logtrailer',
  flat: 'planttrailer',
  tipper: 'tippertrailer',
};
/** Further from the camera than this, in metres, a modelled trailer is drawn as its far shape. */
const FAR = 110;
/** How large the boat on its trailer is, beside the ones at the beach. */
const BOAT = 0.88;
/** How far below the water a boat's keel is: its floor is higher than that inside, so no water shows in it. */
export const DRAUGHT = 0.09;

// --- Models ------------------------------------------------------------------------------------
// Each is built from its hitch point, which is the tip of its drawbar, back along +Z, the way the
// lorry's trailer is, with the ground below it by `COUPLING`.

/** A pair of wheels that turn as one, for an axle. */
function wheelPair({ radius, width, tyre = RUBBER, hub, track }) {
  const pair = new PartsBuilder();
  for (const side of [-1, 1]) {
    const x = (side * track) / 2;
    pair.add(new THREE.CylinderGeometry(radius, radius, width, 12), tyre, { x, rz: Math.PI / 2 });
    pair.add(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.02, 10), hub, { x, rz: Math.PI / 2 });
  }
  return pair;
}

/** The jockey wheel under the drawbar: a post and a small wheel, with its top at the origin. */
function jockeyWheel(height) {
  const parts = new PartsBuilder();
  parts.box(0.08, height - 0.1, 0.08, GALVANISED, { y: -(height - 0.1) / 2 });
  parts.box(0.14, 0.05, 0.14, DARK, { y: -0.03 });
  parts.add(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 10), RUBBER, { y: -(height - 0.1), rz: Math.PI / 2 });
  return parts;
}

/** A small rowing boat, its bow towards -Z, with its keel on the origin: the one from the boat trailer. */
export function rowingBoat(scale = 1) {
  const boat = fileOf(FILES.boat)?.node('boat');
  if (boat) {
    const size = scale / BOAT;
    return new PartsBuilder().add(boat.geometry, null, { sx: size, sy: size, sz: size });
  }
  const parts = new PartsBuilder({ bevel: BEVEL });
  const put = (w, h, d, color, transform) =>
    parts.box(w * scale, h * scale, d * scale, color, {
      ...transform,
      x: (transform.x ?? 0) * scale,
      y: (transform.y ?? 0) * scale,
      z: (transform.z ?? 0) * scale,
    });
  put(1.3, 0.45, 3.4, '#c86338', { y: 0.2 });
  put(0.92, 0.45, 0.92, '#c86338', { y: 0.2, z: -1.7, ry: Math.PI / 4 });
  put(1.1, 0.1, 3.2, '#a8875f', { y: 0.36 });
  put(1.2, 0.08, 0.35, '#8a6a49', { y: 0.5, z: 0.2 });
  put(1.42, 0.1, 3.5, CREAM, { y: 0.45 });
  for (const side of [-1, 1]) put(2.4, 0.06, 0.08, '#8a6a49', { x: side * 0.95, y: 0.55, z: 0.2, ry: side * 0.35 });
  return parts;
}

/** What each kind is made of and how it hangs: its body, its spec for the tow, its fittings. */
const KINDS = {
  hay() {
    const body = new PartsBuilder({ bevel: BEVEL });
    const lamps = [];
    for (const side of [-1, 1]) {
      body.box(0.16, 0.16, 4.4, OLD_WOOD, { x: side * 0.62, y: -0.02, z: 2.85 });
      body.beam({ x: side * 0.62, y: -0.02, z: 0.8 }, { x: 0, y: 0, z: 0.14 }, 0.14, OLD_WOOD, 0.14);
      body.box(0.1, 0.46, 4.4, BARN_RED, { x: side * 0.97, y: 0.4, z: 2.85 });
      body.box(0.14, 0.06, 4.4, PLANK, { x: side * 0.97, y: 0.66, z: 2.85 });
    }
    for (const z of [1.0, 3.0, 4.9]) body.box(1.5, 0.14, 0.14, OLD_WOOD, { y: -0.02, z });
    body.box(0.3, 0.12, 0.3, DARK, { y: 0, z: 0.1 });
    body.box(2.04, 0.12, 4.5, PLANK, { y: 0.12, z: 2.85 });
    body.box(2.04, 0.58, 0.1, BARN_RED, { y: 0.44, z: 0.6 });
    body.box(2.04, 0.36, 0.1, BARN_RED, { y: 0.33, z: 5.1 });
    body.box(2.0, 0.08, 0.08, DARK, { y: -0.13, z: 3.0 });
    for (const side of [-1, 1]) lamps.push([side * 0.8, 0.3, 5.16]);
    for (const [x, y, z] of lamps) body.box(0.2, 0.1, 0.04, RED, { x, y, z });
    return {
      body,
      spec: {
        name: 'Hay wagon',
        wheel: { radius: 0.5, width: 0.2, tyre: '#5a4636', hub: PLANK },
        axle: 3.0,
        track: 2.3,
        rest: -0.13,
        lamps,
        length: 5.2,
        half: 1.2,
        sides: { along: [1.6, 3.1, 4.6], radius: 1.25 },
        points: [2.4, 4.6],
        // Between the boards, for bales of hay to begin with, and as high as them for a loose load.
        deck: { at: [0, 0.18, 2.85], width: 1.84, length: 4.4, height: 1.6, sides: 0.44 },
      },
      jockey: [0, -0.1, 0.62],
    };
  },

  boat() {
    const body = new PartsBuilder({ bevel: BEVEL });
    const lamps = [];
    for (const side of [-1, 1]) {
      body.box(0.1, 0.12, 3.4, GALVANISED, { x: side * 0.5, y: 0, z: 2.95 });
      body.beam({ x: side * 0.5, y: 0, z: 1.3 }, { x: 0, y: 0, z: 0.12 }, 0.09, GALVANISED, 0.09);
      body.box(0.2, 0.1, 3.0, PLANK, { x: side * 0.4, y: 0.12, z: 3.0 });
      for (const z of [1.8, 3.0, 4.2]) body.box(0.12, 0.18, 0.12, GALVANISED, { x: side * 0.4, y: 0.04, z });
      body.box(0.36, 0.05, 1.0, '#4a504b', { x: side * 1.0, y: 0.26, z: 2.6 });
      body.box(0.05, 0.22, 1.0, '#4a504b', { x: side * 1.17, y: 0.16, z: 2.6 });
    }
    for (const z of [1.5, 2.6, 3.7, 4.55]) body.box(1.3, 0.08, 0.1, GALVANISED, { y: 0, z });
    body.box(2.0, 0.07, 0.07, DARK, { y: -0.14, z: 2.6 });
    body.box(0.1, 0.5, 0.1, GALVANISED, { y: 0.25, z: 1.35 });
    body.box(0.2, 0.14, 0.2, DARK, { y: 0.4, z: 1.35 });
    body.box(0.3, 0.1, 0.1, DARK, { y: 0, z: 0.14 });
    for (const side of [-1, 1]) lamps.push([side * 0.6, 0.06, 4.64]);
    for (const [x, y, z] of lamps) body.box(0.18, 0.1, 0.04, RED, { x, y, z });
    return {
      body,
      spec: {
        name: 'Boat trailer',
        wheel: { radius: 0.36, width: 0.24, hub: GALVANISED },
        axle: 2.6,
        track: 2.0,
        rest: -0.14,
        lamps,
        length: 4.7,
        half: 1.2,
        sides: { along: [1.8, 3.1, 4.3], radius: 1.1 },
        points: [2.2, 4.0],
      },
      jockey: [0, -0.06, 0.8],
      boat: { parts: rowingBoat(BOAT), at: [0, 0.17, 3.0] },
    };
  },

  logs() {
    const body = new PartsBuilder({ bevel: BEVEL });
    const lamps = [];
    for (const side of [-1, 1]) {
      body.box(0.12, 0.12, 4.0, OLD_WOOD, { x: side * 0.5, y: -0.02, z: 2.3 });
      body.beam({ x: side * 0.5, y: -0.02, z: 0.6 }, { x: 0, y: 0, z: 0.14 }, 0.12, OLD_WOOD, 0.12);
      // Stakes at the four corners and the middle of the deck, to hold the logs.
      for (const z of [1.0, 2.3, 3.6]) body.box(0.08, 0.95, 0.08, GALVANISED, { x: side * 0.94, y: 0.55, z });
    }
    for (const z of [0.9, 2.3, 3.7]) body.box(1.5, 0.12, 0.12, OLD_WOOD, { y: -0.02, z });
    body.box(0.3, 0.12, 0.3, DARK, { y: 0, z: 0.1 });
    body.box(1.96, 0.1, 3.4, PLANK, { y: 0.1, z: 2.3 });
    body.box(1.9, 0.07, 0.07, DARK, { y: -0.13, z: 2.5 });
    for (const side of [-1, 1]) lamps.push([side * 0.8, 0.2, 4.05]);
    for (const [x, y, z] of lamps) body.box(0.2, 0.1, 0.04, RED, { x, y, z });
    return {
      body,
      spec: {
        name: 'Firewood trailer',
        wheel: { radius: 0.38, width: 0.2, hub: GALVANISED },
        axle: 2.5,
        track: 1.9,
        rest: -0.13,
        lamps,
        length: 4.3,
        half: 1.15,
        sides: { along: [1.6, 2.9, 4.0], radius: 1.1 },
        points: [2.1, 3.9],
        // Between the stakes, for logs to begin with.
        deck: { at: [0, 0.15, 2.3], width: 1.8, length: 3.3, height: 0.95 },
      },
      jockey: [0, -0.08, 0.7],
    };
  },

  flat() {
    // A small farm trailer with low sides that let down, on two small wheels under its deck: it
    // stands empty, for any load.
    const body = new PartsBuilder({ bevel: BEVEL });
    const lamps = [];
    const green = '#5d7f52';
    for (const side of [-1, 1]) {
      body.box(0.12, 0.12, 3.1, DARK, { x: side * 0.55, y: 0.04, z: 2.8 });
      body.beam({ x: side * 0.55, y: 0.04, z: 1.3 }, { x: 0, y: 0, z: 0.14 }, 0.1, DARK, 0.1);
      // The sides, on hinges along the bottom, with a catch at each end.
      body.box(0.07, 0.3, 3.0, green, { x: side * 0.98, y: 0.37, z: 2.75 });
      for (const z of [1.35, 4.15]) body.box(0.1, 0.08, 0.06, GALVANISED, { x: side * 1.02, y: 0.45, z });
    }
    for (const z of [1.35, 2.75, 4.15]) body.box(1.7, 0.1, 0.1, DARK, { y: 0.04, z });
    body.box(0.3, 0.12, 0.3, DARK, { y: 0, z: 0.1 });
    body.box(2.0, 0.08, 3.0, PLANK, { y: 0.16, z: 2.75 });
    body.box(2.0, 0.5, 0.07, green, { y: 0.45, z: 1.28 });
    body.box(2.0, 0.3, 0.07, green, { y: 0.37, z: 4.22 });
    body.box(1.4, 0.06, 0.06, DARK, { y: -0.17, z: 2.95 });
    for (const side of [-1, 1]) lamps.push([side * 0.75, 0.28, 4.27]);
    for (const [x, y, z] of lamps) body.box(0.2, 0.1, 0.04, RED, { x, y, z });
    return {
      body,
      spec: {
        name: 'Farm trailer',
        wheel: { radius: 0.3, width: 0.2, hub: GALVANISED },
        axle: 2.95,
        track: 1.5,
        rest: -0.2,
        lamps,
        length: 4.3,
        half: 1.05,
        sides: { along: [1.75, 2.85, 3.85], radius: 1.05 },
        points: [2.35, 4.15],
        deck: { at: [0, 0.2, 2.75], width: 1.9, length: 2.9, height: 1.3, sides: 0.3 },
      },
      jockey: [0, -0.06, 0.55],
    };
  },

  tipper() {
    // A tipping trailer for loose loads: a steel body with tall sides and a tailgate, on a frame
    // with the ram that tips it under its front, and a drawbar of two beams to the eye.
    const body = new PartsBuilder({ bevel: BEVEL });
    const lamps = [];
    const paint = '#c9572f';
    const shade = '#a8462a';
    for (const side of [-1, 1]) {
      body.box(0.14, 0.16, 3.4, DARK, { x: side * 0.5, y: 0.06, z: 2.9 });
      body.beam({ x: side * 0.5, y: 0.06, z: 1.25 }, { x: 0, y: 0, z: 0.14 }, 0.12, DARK, 0.12);
      // The sides, ribbed with three posts each, and a lip along the top.
      body.box(0.07, 0.72, 3.4, paint, { x: side * 0.98, y: 0.62, z: 2.95 });
      body.box(0.12, 0.07, 3.44, shade, { x: side * 1.0, y: 0.99, z: 2.95 });
      for (const z of [1.75, 2.95, 4.15]) body.box(0.1, 0.72, 0.1, shade, { x: side * 1.03, y: 0.62, z });
    }
    for (const z of [1.5, 2.9, 4.3]) body.box(1.2, 0.12, 0.12, DARK, { y: 0.06, z });
    body.box(0.3, 0.12, 0.3, DARK, { y: 0, z: 0.1 });
    body.box(2.02, 0.1, 3.4, '#8f938e', { y: 0.27, z: 2.95 });
    // The headboard, high to the front, and the tailgate with its two catches.
    body.box(2.02, 0.9, 0.08, paint, { y: 0.7, z: 1.25 });
    body.box(2.02, 0.12, 0.12, shade, { y: 1.15, z: 1.25 });
    body.box(2.02, 0.68, 0.08, paint, { y: 0.6, z: 4.66 });
    for (const side of [-1, 1]) body.box(0.1, 0.1, 0.08, GALVANISED, { x: side * 0.85, y: 0.92, z: 4.72 });
    // The ram, slanting up under the front of the body.
    body.beam({ x: 0, y: -0.05, z: 1.6 }, { x: 0, y: 0.22, z: 1.95 }, 0.14, GALVANISED);
    body.box(1.6, 0.07, 0.07, DARK, { y: -0.15, z: 3.05 });
    for (const side of [-1, 1]) lamps.push([side * 0.8, 0.12, 4.72]);
    for (const [x, y, z] of lamps) body.box(0.2, 0.1, 0.04, RED, { x, y, z });
    return {
      body,
      spec: {
        name: 'Tipping trailer',
        wheel: { radius: 0.38, width: 0.24, hub: GALVANISED },
        axle: 3.05,
        track: 1.6,
        rest: -0.17,
        lamps,
        length: 4.75,
        half: 1.08,
        sides: { along: [1.8, 2.95, 4.1], radius: 1.08 },
        points: [2.4, 4.4],
        // Inside its sides, for a loose load above all.
        deck: { at: [0, 0.32, 2.95], width: 1.86, length: 3.3, height: 1.2, sides: 0.68 },
      },
      jockey: [0, -0.06, 0.6],
    };
  },

  caravan() {
    const body = new PartsBuilder({ bevel: BEVEL });
    const shell = new PartsBuilder({ bevel: 0.14 });
    const glass = new PartsBuilder();
    const lamps = [];
    for (const side of [-1, 1])
      body.beam({ x: side * 0.6, y: 0.02, z: 1.2 }, { x: 0, y: 0, z: 0.12 }, 0.1, GALVANISED, 0.1);
    body.box(0.3, 0.12, 0.3, DARK, { y: 0, z: 0.1 });
    body.box(1.4, 0.1, 4.3, GALVANISED, { y: 0.0, z: 3.2 }).box(2.0, 0.08, 0.08, DARK, { y: -0.13, z: 3.1 });
    shell.box(2.04, 0.55, 4.3, '#4f8f8a', { y: 0.37, z: 3.2 });
    shell.box(2.04, 1.35, 4.3, '#efe5c8', { y: 1.32, z: 3.2 });
    shell.box(1.9, 0.14, 4.1, '#d8d2c0', { y: 2.05, z: 3.2 });
    // The door and its handle, on the right, the awning's roll above it, a roof vent and the stovepipe.
    body.box(0.05, 1.25, 0.72, '#e2d6b6', { x: 1.04, y: 1.15, z: 3.4 });
    body.box(0.07, 0.05, 0.12, DARK, { x: 1.07, y: 1.15, z: 3.15 });
    body.box(0.16, 0.16, 3.3, '#d9893b', { x: 1.12, y: 1.93, z: 3.2 });
    body.box(0.55, 0.12, 0.55, '#c9c3b0', { y: 2.18, z: 2.4 });
    body.box(0.13, 0.4, 0.13, '#3b3f3c', { x: -0.6, y: 2.3, z: 4.5 });
    for (const side of [-1, 1]) lamps.push([side * 0.88, 0.85, 5.37]);
    for (const [x, y, z] of lamps) body.box(0.14, 0.3, 0.05, RED, { x, y, z });
    for (const side of [-1, 1])
      glass.box(0.05, 0.56, 1.0, '#46596b', { x: side * 1.04, y: 1.45, z: side > 0 ? 2.1 : 2.6 });
    glass.box(0.05, 0.56, 1.0, '#46596b', { x: -1.04, y: 1.45, z: 4.2 });
    glass.box(1.1, 0.5, 0.05, '#46596b', { y: 1.5, z: 1.03 });
    return {
      body,
      shell,
      glass,
      spec: {
        name: 'Caravan',
        wheel: { radius: 0.42, width: 0.22, hub: GALVANISED },
        axle: 3.1,
        track: 2.2,
        rest: -0.13,
        lamps,
        length: 5.4,
        half: 1.2,
        sides: { along: [1.8, 3.4, 5.0], radius: 1.3 },
        points: [2.6, 4.8],
      },
      jockey: [0, -0.08, 0.8],
    };
  },
};

const LIT = { emissive: '#ffcf7a', emissiveIntensity: 0 };
const materials = {
  glass: color => new THREE.MeshLambertMaterial({ color, flatShading: true, ...LIT }),
  // As the cars' glass (see vehicles/modelled.js), but with a lamp behind it in the evening.
  panes: () =>
    sheenOfSky(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: '#59626a', ...LIT }), {
      facing: 0.09,
      glance: 0.7,
      wet: 0.25,
      solid: true,
    }),
  glow: new THREE.MeshBasicMaterial({ color: '#4a4338' }),
};

/**
 * What a kind's model gives, all about its ball: each of its shapes in the place it has, one pair of
 * wheels for all its axles (they are alike), and its axles' places, or null if it has no model.
 * The ball is as high as `COUPLING` says and as far ahead of the wheels as the kind's `spec`, so a
 * trailer hangs the same whichever way it is made; only the wheels are the model's own size.
 */
function modelledKind(kind, spec) {
  const found = fileOf(FILES[kind]);
  if (!found) return null;
  const ball = found.node('ball').modelPosition;
  const at = node => new THREE.Matrix4().makeTranslation(-ball.x, -ball.y, -ball.z).multiply(node.modelMatrix);
  const place = node => new THREE.Vector3().setFromMatrixPosition(at(node));
  const shape = nodes => nodes.reduce((parts, node) => parts.add(node.geometry, null, at(node)), new PartsBuilder());
  const wheels = found.parts.filter(node => node.name.startsWith('wheel.'));
  const axles = [...new Set(wheels.map(node => place(node).z))].sort((a, b) => a - b);
  const pair = new PartsBuilder();
  for (const node of wheels.filter(node => place(node).z === axles[0])) {
    pair.add(node.geometry, null, new THREE.Matrix4().setPosition(0, -place(node).y, -axles[0]).multiply(at(node)));
  }
  const jockey = found.node('jockey');
  const glass = found.node('glass');
  return {
    geometries: {
      body: shape([found.node('trim'), found.node('lamp.tail')]).geometry(),
      glass: glass && shape([glass]).geometry(),
      wheels: pair.geometry(),
      jockey: jockey.geometry,
      far: shape(found.far).geometry(),
    },
    axles,
    jockey: place(jockey).toArray(),
    spec: {
      ...spec,
      wheel: { ...spec.wheel, radius: wheels[0].modelPosition.y },
      rest: place(wheels[0]).y,
      track: 2 * Math.abs(place(wheels[0]).x),
    },
  };
}

/** One kind's geometry, built the first time it is wanted, shared by all its trailers. */
const built = new Map();
function kindOf(kind) {
  // A page's models are there or not from the start; the tests want both.
  const key = fileOf(FILES[kind]) ? kind : `${kind} in code`;
  if (!built.has(key)) {
    const made = KINDS[kind]();
    const modelled = modelledKind(kind, made.spec);
    const geometries = modelled?.geometries ?? {
      body: made.body.geometry(),
      shell: made.shell?.geometry(),
      glass: made.glass?.geometry(),
      wheels: wheelPair({ ...made.spec.wheel, track: made.spec.track }).geometry(),
      jockey: jockeyWheel(COUPLING[kind] - 0.05).geometry(),
    };
    geometries.boat = made.boat?.parts.geometry();
    built.set(key, { ...made, axles: [made.spec.axle], ...modelled, geometries });
  }
  return built.get(key);
}

/** A mesh of one of a kind's shapes: a model's, which is lit by its own normals, in the cars' satin. */
const mesh = geometry => {
  const part = new THREE.Mesh(geometry, geometry.userData.shade ? satinMaterial : vertexColorMaterial);
  part.castShadow = true;
  part.receiveShadow = true;
  return part;
};

/** A trailer model of `kind`, ready to hang: { root, axles, spec } as the lorry's trailer is, and its fittings. */
export function createModel(kind) {
  const made = kindOf(kind);
  const { geometries } = made;
  const spec = { ...made.spec, hitch: [0, 0, 0], kind };
  const root = new THREE.Group();
  const model = { root, spec, kind, axles: [], fittings: {} };
  // Near to, all of it; from far off a model is one simple shape, and only its windows are the same.
  const near = new THREE.Group();
  near.add(mesh(geometries.body));
  if (geometries.shell) near.add(mesh(geometries.shell));
  const simple = geometries.far ? new THREE.Group() : null;
  simple?.add(mesh(geometries.far));
  if (geometries.glass) {
    const glass = new THREE.Mesh(geometries.glass, simple ? materials.panes() : materials.glass('#46596b'));
    model.fittings.glass = glass;
    near.add(glass);
    simple?.add(new THREE.Mesh(geometries.glass, glass.material));
  }
  for (const z of made.axles) {
    const wheels = mesh(geometries.wheels);
    const pivot = new THREE.Group();
    pivot.add(wheels);
    pivot.position.set(0, spec.rest, z);
    near.add(pivot);
    model.axles.push({ pivot, spin: wheels, z });
  }
  const jockey = new THREE.Group();
  jockey.add(mesh(geometries.jockey));
  jockey.position.set(...made.jockey);
  near.add(jockey);
  model.fittings.jockey = jockey;
  root.add(simple ? new THREE.LOD().addLevel(near, 0).addLevel(simple, FAR, 0.05) : near);
  // What it carries lies on its deck (see vehicles/loads.js), as the pickup's in its bed.
  if (spec.deck) model.load = createLoadSpot(root, spec.deck, spec.deck.at);
  if (geometries.boat) {
    const boat = mesh(geometries.boat);
    boat.position.set(...made.boat.at);
    root.add(boat);
    model.fittings.boat = boat;
  }
  if (kind === 'caravan') {
    const awning = new THREE.Group();
    awning.position.set(1.12, 1.93, 3.2);
    const panelParts = new PartsBuilder();
    panelParts.box(1, 0.04, 3.2, '#d9893b', { x: 0.5 });
    const panel = mesh(panelParts.geometry());
    const poleParts = new PartsBuilder();
    for (const z of [-1.5, 1.5]) poleParts.box(0.05, 1, 0.05, '#b8beb7', { y: -0.5, z });
    const poles = mesh(poleParts.geometry());
    awning.add(panel, poles);
    awning.visible = false;
    root.add(awning);
    Object.assign(model.fittings, { awning, panel, poles });
    // Beside the awning's case, on the wall: the model's wall is a little further in.
    const lamp = new THREE.Mesh(
      simple ? new THREE.BoxGeometry(0.09, 0.2, 0.12) : new THREE.BoxGeometry(0.16, 0.22, 0.16),
      materials.glow.clone(),
    );
    lamp.position.set(simple ? 1.06 : 1.2, 1.66, 4.4);
    root.add(lamp);
    const halo = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 2),
      new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false }),
    );
    halo.position.copy(lamp.position);
    root.add(halo);
    Object.assign(model.fittings, { lamp, halo });
  }
  root.visible = false;
  return model;
}

// --- The marks -----------------------------------------------------------------------------------

/** An arrow pointing down, a cone on a short shaft, as the ferry's. */
function arrowGeometry() {
  return mergeBuffers([
    new THREE.ConeGeometry(0.62, 0.85, 4).rotateX(Math.PI).translate(0, 0.42, 0).toNonIndexed(),
    new THREE.BoxGeometry(0.42, 0.7, 0.42).translate(0, 1.15, 0).toNonIndexed(),
  ]);
}

function mergeBuffers(geometries) {
  const positions = geometries.flatMap(geometry => Array.from(geometry.attributes.position.array));
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.computeVertexNormals();
  return merged;
}

/** A ring on the ground with an arrow bobbing over it. */
export function createMark(scene, { ring, arrow, glow }) {
  const arrowMesh = new THREE.Mesh(arrowGeometry(), new THREE.MeshBasicMaterial({ color: arrow }));
  const material = new THREE.MeshBasicMaterial({ color: ring, transparent: true, opacity: 0.7, depthWrite: false });
  const circle = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 56).rotateX(-Math.PI / 2), material);
  const fillMaterial = new THREE.MeshBasicMaterial({
    color: glow,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const fill = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40).rotateX(-Math.PI / 2), fillMaterial);
  for (const part of [arrowMesh, circle, fill]) {
    part.visible = false;
    part.frustumCulled = false;
    scene.add(part);
  }
  return {
    /** Puts it at (x, z) with the ground at `y`, `radius` wide, `strength` from 0 to 1, at `time`. */
    show(x, z, y, radius, strength, time, lift = 3.4) {
      const on = strength > 0.02;
      for (const part of [arrowMesh, circle, fill]) part.visible = on;
      if (!on) return;
      const pulse = (time / 2.2) % 1;
      circle.position.set(x, y + 0.3, z);
      circle.scale.set(radius, 1, radius);
      fill.position.set(x, y + 0.28, z);
      fill.scale.set(radius * (0.92 + 0.08 * Math.sin(time * 2)), 1, radius * (0.92 + 0.08 * Math.sin(time * 2)));
      material.opacity = 0.9 * strength * (0.75 + 0.25 * Math.sin(time * 2.6));
      fillMaterial.opacity = 0.3 * strength * (1 - pulse * 0.5);
      arrowMesh.position.set(x, y + lift + Math.sin(time * 2.6) * 0.3, z);
      arrowMesh.rotation.y = time * 1.1;
      arrowMesh.scale.setScalar(1.5 * strength);
    },
    hide() {
      for (const part of [arrowMesh, circle, fill]) part.visible = false;
    },
  };
}

// --- The trailers -------------------------------------------------------------------------------

const hitchPoint = new THREE.Vector3();
const spare = new THREE.Vector3();
const tip = new THREE.Vector3();
const ball = new THREE.Vector3();

/**
 * The trailers in the scene. `callAnimals(kind, point)` calls a farm's animals to a point, and
 * `inTunnel` is unused. Each frame: `update(dt, { car, ...})`, then the game hangs the one on
 * the car's ball through `hang`.
 */
export function createTrailers(scene, { callAnimals = () => {}, sample = drivingHeight } = {}) {
  // A trailer with a deck carries a load, as full as it goes of what it starts with, or none.
  const set = createTrailerSet(TRAILERS, {
    full: spec => capacity(spec.load ?? spec.cargo, kindOf(spec.model ?? spec.id).spec.deck),
  });
  for (const entity of set.entities) {
    entity.model = createModel(entity.kind);
    scene.add(entity.model.root);
    entity.fx = { awning: 0, lamp: 0, boat: null, smoke: null };
    entity.area = entity.model.spec.deck ?? null;
    entity.model.load?.show(entity.load?.kind, entity.load?.count);
  }
  const hitchMark = createMark(scene, { ring: '#ffd37a', arrow: '#f08a3c', glow: '#ffe3a0' });
  const deliveryMark = createMark(scene, { ring: '#c8ec9a', arrow: '#5aa65a', glow: '#d8f5b0' });
  const colliders = [];
  let time = 0;

  /** A stand-in for the car that has the hitch point wherever the trailer's drawbar is to be. */
  const stand = { root: { localToWorld: v => v.copy(tip) }, trailer: null };

  /** Where the ground is under a trailer's axle, for it to rest its wheels on. */
  function axleGround(state, spec) {
    const sin = Math.sin(state.heading);
    const cos = Math.cos(state.heading);
    const at = side =>
      sample(
        state.x + cos * ((side * spec.track) / 2) + sin * spec.axle,
        state.z - sin * ((side * spec.track) / 2) + cos * spec.axle,
      );
    return (at(-1) + at(1)) / 2;
  }

  /** Puts a trailer that isn't on the car where its state says, standing on its wheels and its jockey wheel. */
  function place(entity) {
    const { model, state } = entity;
    const { spec } = model;
    tip.set(state.x, axleGround(state, spec) + spec.wheel.radius + 0.01 - spec.rest, state.z);
    stand.trailer = model;
    spec.hitch = [0, 0, 0];
    hangTrailer({ car: stand, trailer: state, hitch: hitchPoint, point: spare }, state.heading, 1, sample);
    model.fittings.jockey.rotation.x = 0;
  }

  /** The caravan's awning, lamp and windows; the boat's float; the horses; all that a delivery does. */
  function perform(entity, dt, night, far) {
    const { fx, model } = entity;
    const { fittings } = model;
    if (!entity.delivered) return;
    const after = entity.since;
    if (entity.kind === 'caravan') {
      fx.awning = damp(fx.awning, after > 1.8 ? 1 : 0, 1.4, dt);
      fittings.awning.visible = fx.awning > 0.01;
      const open = smoothstep(fx.awning, 0, 1);
      fittings.panel.scale.set(2.2 * open + 0.001, 1, 1);
      fittings.panel.rotation.z = -0.2 * open;
      fittings.poles.position.set(2.2 * open * Math.cos(0.2 * open), -2.2 * open * Math.sin(0.2 * open), 0);
      fittings.poles.scale.y = 2.35 + 0.2 * open;
      fittings.poles.visible = open > 0.7;
      // The lamp comes on at dusk, and the windows glow.
      fx.lamp = damp(fx.lamp, night > 0.35 ? 1 : 0, 1.2, dt);
      fittings.lamp.material.color.set(fx.lamp > 0.5 ? '#ffd27a' : '#4a4338');
      fittings.halo.material.opacity = 0.32 * fx.lamp;
      fittings.glass.material.emissiveIntensity = 0.9 * fx.lamp;
      fx.smoke?.update(time);
    }
    if (entity.kind === 'boat' && fx.boat) {
      const { boat, group } = fx.boat;
      const run = clamp((after - 1.4) / 3.2, 0, 1);
      const e = smoothstep(run, 0, 1);
      const water = waterLevel(fx.boat.to.x, fx.boat.to.z);
      if (run < 1) {
        group.position.x = lerp(fx.boat.from.x, fx.boat.to.x, e);
        group.position.z = lerp(fx.boat.from.z, fx.boat.to.z, e);
        const ground = sample(group.position.x, group.position.z);
        const level = Math.max(ground + 0.05, lerp(fx.boat.from.y, water - DRAUGHT, e));
        group.position.y = lerp(level, water - DRAUGHT, e * e);
        group.rotation.y = lerp(fx.boat.yaw0, fx.boat.yaw1, e);
        group.rotation.x = 0.1 * Math.sin(e * Math.PI);
      } else {
        group.position.y = water - DRAUGHT + Math.sin(time * 1.3) * 0.035;
        group.rotation.z = Math.sin(time * 1.0 + 1) * 0.045;
        group.rotation.x = Math.sin(time * 0.8) * 0.025;
        group.rotation.y = fx.boat.yaw1 + Math.sin(time * 0.3) * 0.12;
      }
      boat.visible = !far;
    }
  }

  /** What a trailer does when it is delivered. */
  function delivered(entity) {
    const { spec } = entity;
    const slot = spec.delivery.slots[Math.min(entity.slot, spec.delivery.slots.length - 1)];
    const { fx, model } = entity;
    if (entity.kind === 'hay') {
      const { herd } = spec.delivery;
      const dx = slot.x - herd.x;
      const dz = slot.z - herd.z;
      const out = Math.hypot(dx, dz) || 1;
      callAnimals('horse', { x: herd.x + (dx / out) * (herd.radius - 1), z: herd.z + (dz / out) * (herd.radius - 1) });
    } else if (entity.kind === 'boat') {
      const water = spec.delivery.water[Math.min(entity.slot, spec.delivery.water.length - 1)];
      const group = model.fittings.boat;
      const world = new THREE.Vector3();
      model.root.updateMatrixWorld(true);
      group.getWorldPosition(world);
      const yaw0 = model.root.rotation.y;
      scene.attach(group);
      fx.boat = {
        boat: group,
        group,
        from: world,
        to: water,
        yaw0: group.rotation.y || yaw0,
        yaw1: Math.atan2(water.x - world.x, water.z - world.z) + Math.PI / 2,
      };
    } else if (entity.kind === 'logs') {
      // The logs are unloaded and stacked by the fire (see landmarks/rockcamp.js), so the trailer stands empty.
      entity.load = null;
    } else if (entity.kind === 'caravan') {
      const sin = Math.sin(slot.heading);
      const cos = Math.cos(slot.heading);
      const origin = new THREE.Vector3(
        slot.x + sin * 4.5 + cos * -0.6,
        sample(slot.x + sin * 4.5, slot.z + cos * 4.5) + 3.2,
        slot.z + cos * 4.5 - sin * -0.6,
      );
      fx.smoke = createSmoke(scene, origin, { rise: 5, size: 0.3, count: 5 });
    }
  }

  /** Has the drawbar of a trailer that has just been hitched swing onto the ball from where it stands. */
  function swingOn(entity) {
    const { root } = entity.model;
    entity.tip0 = { x: entity.state.x, y: root.position.y, z: entity.state.z };
    root.visible = true;
  }

  return {
    set,
    colliders,
    get towing() {
      return set.towing;
    },
    /** A tap's ray: the trailer it points at, if any, and how far along the ray it is ({ entity, distance }). */
    pick(ray) {
      let best = null;
      for (const entity of set.entities) {
        if (entity.status === 'unused' || !entity.model.root.visible) continue;
        const hit = ray.intersectObject(entity.model.root, true)[0];
        if (hit && (!best || hit.distance < best.distance)) best = { entity, distance: hit.distance };
      }
      return best;
    },
    /** A tap on a trailer, with the car's pose: hitches it or lets it go. True if it did either. */
    tap(entity, car, options) {
      const took = tapTrailer(set, entity, car, options);
      // A tap comes between two steps, and the next one is drawn before anyone hears of it.
      if (set.towing === entity && entity.link === 0) swingOn(entity);
      return took;
    },
    /**
     * Hangs the trailer on the car's ball as it swings onto it, then as it follows. Takes what
     * `hangTrailer` does, and the car's own `root` through `args.car`.
     */
    hang(args, heading, speed, sample) {
      const entity = set.towing;
      const model = entity.model;
      model.spec.hitch = args.car.mounts?.hitch ?? model.spec.hitch;
      if (entity.link < 1) {
        const real = args.car.root.localToWorld(ball.set(...model.spec.hitch));
        const e = smoothstep(entity.link, 0, 1);
        tip.set(lerp(entity.tip0.x, real.x, e), lerp(entity.tip0.y, real.y, e), lerp(entity.tip0.z, real.z, e));
        stand.trailer = model;
        hangTrailer({ ...args, car: stand }, heading, speed, sample);
      } else hangTrailer(args, heading, speed, sample);
      // The jockey wheel lifts and tucks away as the drawbar swings on; the drawbar settles on the ball.
      const lift = smoothstep(entity.link, 0, 0.7);
      model.fittings.jockey.rotation.x = -lift * 1.45;
      const since = entity.since - entity.swing;
      if (since > 0) {
        model.root.rotation.x += Math.exp(-since * 3.5) * Math.sin(since * 14) * 0.03;
        model.root.updateMatrixWorld();
      }
      model.root.visible = true;
    },
    /**
     * Moves everything on. `car` is { x, z, heading, speed, back } (back: how far behind its
     * middle its tow ball is), `ground` how high the ground is under it, and `night` how dark
     * it is. `eased` is as for stepTrailers. Returns the events there were.
     */
    update(dt, car, { active = true, lorry = false, night = 0, eased = true } = {}) {
      time += dt;
      stepTrailers(set, dt, car, { active, lorry, eased });
      for (const event of set.events) {
        const { entity } = event;
        if (event.type === 'hitched') swingOn(entity);
        if (event.type === 'delivered') delivered(entity);
        if (event.type === 'left') entity.placed = false;
      }
      colliders.length = 0;
      for (const entity of set.entities) {
        const { model, state } = entity;
        const far = Math.hypot(state.x - car.x, state.z - car.z) > NEAR;
        const standing = entity.status === 'standing' || entity.status === 'delivered';
        if (entity.status === 'unused') {
          model.root.visible = false;
          continue;
        }
        if (entity.status === 'hitched') continue;
        model.root.visible = !far;
        if (far) {
          if (entity.fx.boat) entity.fx.boat.boat.visible = false;
          continue;
        }
        if (standing) {
          // Where it stands, until it is moved: only a gliding trailer needs placing again.
          if (entity.glide || !entity.placed) {
            place(entity);
            entity.placed = !entity.glide;
          }
          const circles = circlesOf(entity, model.spec.sides.along, model.spec.sides.radius, entity.circles ?? []);
          entity.circles = circles;
          colliders.push(...circles);
          perform(entity, dt, night, false);
        }
      }
      // The ring of the trailer the car is near, and the ring of the place the one it pulls is for.
      const { cue, mark } = set;
      if (cue) hitchMark.show(cue.x, cue.z, sample(cue.x, cue.z), cue.radius, cue.strength, time, 3.0);
      else hitchMark.hide();
      if (mark) {
        const near = Math.hypot(car.x - mark.x, car.z - mark.z);
        const strength = 0.6 + 0.4 * smoothstep(near, 150, 20);
        deliveryMark.show(mark.x, mark.z, sample(mark.x, mark.z), DELIVERY_RING, strength, time, 4.8);
      } else deliveryMark.hide();
      return set.events;
    },
    /** For the map: where the car's trailer is to go, or null. */
    destination: () => (set.towing ? { kind: set.towing.kind, x: set.mark?.x, z: set.mark?.z } : null),
    ringRadius: RING,
  };
}
