// What the swamp's animals look like: each is built facing +X on flat ground, or on the water, from
// blocks with their edges bevelled off as the game's others are (see critterparts.js).
import * as THREE from 'three';
import { ANIMAL_BEVEL, PartsBuilder } from '../build.js';
import { heronFlying, heronStanding, heronWing } from '../critterparts.js';

const DARK = '#2f2b26';
const animalParts = () => new PartsBuilder({ bevel: ANIMAL_BEVEL });

// --- Alligators ---------------------------------------------------------------------------------

const GATOR = '#5d6149';
const RIDGE = '#474a38';
const BELLY = '#a8a07c';

/** An alligator lying down, without its tail: three and a half metres of it with that, and all of it low. */
export function gatorBody() {
  const p = animalParts()
    .box(1.6, 0.3, 0.72, GATOR, { y: 0.27 })
    .box(1.1, 0.12, 0.56, '#545841', { y: 0.42 })
    .box(1.5, 0.1, 0.6, BELLY, { y: 0.1 })
    .box(0.42, 0.24, 0.5, GATOR, { x: 0.95, y: 0.26 })
    .box(0.5, 0.2, 0.46, GATOR, { x: 1.28, y: 0.27 })
    .box(0.62, 0.1, 0.32, GATOR, { x: 1.76, y: 0.25 })
    .box(1.0, 0.08, 0.34, BELLY, { x: 1.5, y: 0.15 })
    .box(0.14, 0.07, 0.2, RIDGE, { x: 2.0, y: 0.31 });
  for (const side of [-1, 1]) {
    p.box(0.17, 0.12, 0.12, RIDGE, { x: 1.24, y: 0.4, z: side * 0.14 });
    p.box(0.07, 0.06, 0.03, '#c8a94a', { x: 1.27, y: 0.41, z: side * 0.205 });
    for (const [x, out] of [
      [0.58, 0.2],
      [-0.58, -0.25],
    ]) {
      p.box(0.24, 0.2, 0.34, GATOR, { x, y: 0.2, z: side * 0.46, rx: side * 0.35 });
      p.box(0.34, 0.09, 0.2, RIDGE, { x: x + out * 0.5, y: 0.05, z: side * 0.62, ry: side * -0.5 });
    }
    for (let k = 0; k < 6; k++) p.box(0.16, 0.07, 0.09, RIDGE, { x: 0.62 - k * 0.25, y: 0.49, z: side * 0.15 });
  }
  return p.geometry();
}

/** Its tail, back from its root at the origin along -X. */
export function gatorTail() {
  const p = animalParts()
    .box(0.75, 0.27, 0.42, GATOR, { x: -0.3, y: 0.24 })
    .box(0.75, 0.21, 0.27, GATOR, { x: -0.9, y: 0.2 })
    .box(0.75, 0.16, 0.14, GATOR, { x: -1.5, y: 0.17 });
  for (let k = 0; k < 7; k++) p.box(0.13, 0.12, 0.05, RIDGE, { x: -0.15 - k * 0.24, y: 0.39 - k * 0.022 });
  return p.geometry();
}

// --- Birds --------------------------------------------------------------------------------------

const PINK = '#efb6bb';
const ROSE = '#e08a99';
const WHITE = '#f4f2ea';

/** A wading bird standing: its body, a long neck in an S, a bill (a long one, or a spoon) and thin legs. */
function wader({ body, back = body, neck, bill, leg, spoon = false }) {
  const p = animalParts()
    .box(0.68, 0.36, 0.3, body, { y: 0.98, rz: 0.35 })
    .box(0.52, 0.2, 0.34, back, { x: -0.1, y: 1.04, rz: 0.35 })
    .box(0.26, 0.09, 0.2, back, { x: -0.44, y: 0.86, rz: 0.4 })
    .box(0.13, 0.34, 0.12, neck, { x: 0.36, y: 1.24, rz: -0.55 })
    .box(0.1, 0.4, 0.1, neck, { x: 0.38, y: 1.5, rz: 0.25 })
    .box(0.26, 0.12, 0.11, neck, { x: 0.43, y: 1.72 })
    .box(0.05, 0.05, 0.13, DARK, { x: 0.45, y: 1.75 });
  if (spoon) {
    p.box(0.4, 0.05, 0.07, bill, { x: 0.72, y: 1.66, rz: -0.22 });
    p.box(0.17, 0.045, 0.19, bill, { x: 0.95, y: 1.61, rz: -0.22 });
  } else p.box(0.44, 0.05, 0.06, bill, { x: 0.75, y: 1.69, rz: -0.08 });
  for (const z of [-0.07, 0.07]) {
    p.box(0.045, 0.78, 0.045, leg, { x: 0.02, y: 0.39, z });
    p.box(0.2, 0.04, 0.07, leg, { x: 0.09, y: 0.02, z });
  }
  return p.geometry();
}

/** The same bird in flight, without its wings: its legs trailing, its neck drawn in, or held out for a spoonbill. */
function waderFlying({ body, neck, bill, leg, spoon = false }) {
  const p = animalParts().box(0.78, 0.28, 0.27, body).box(0.3, 0.08, 0.24, body, { x: -0.48 });
  if (spoon) {
    p.box(0.55, 0.11, 0.11, neck, { x: 0.6, y: 0.04 });
    p.box(0.2, 0.13, 0.12, neck, { x: 0.94, y: 0.05 });
    p.box(0.34, 0.045, 0.07, bill, { x: 1.18, y: 0.03 });
    p.box(0.16, 0.04, 0.18, bill, { x: 1.38, y: 0.02 });
  } else {
    p.box(0.22, 0.2, 0.13, neck, { x: 0.46, y: 0.08, rz: -0.5 });
    p.box(0.24, 0.12, 0.11, neck, { x: 0.63, y: 0.04 });
    p.box(0.38, 0.05, 0.06, bill, { x: 0.93, y: 0.03 });
  }
  for (const z of [-0.05, 0.05]) p.box(0.8, 0.04, 0.04, leg, { x: -0.85, y: -0.03, z });
  return p.geometry();
}

/** One wing, out along +Z from its hinge, with the feathers of its tip in `tip`. */
function wing(color, tip, { wide = 0.56, long = 1.3 } = {}) {
  return animalParts()
    .box(wide, 0.04, long * 0.62, color, { z: long * 0.31 })
    .box(wide * 0.8, 0.035, long * 0.42, tip, { x: -0.04, z: long * 0.79 })
    .geometry();
}

const EGRET = { body: WHITE, neck: WHITE, bill: '#e0aa3c', leg: '#33302c' };
const SPOONBILL = { body: PINK, back: ROSE, neck: '#f3e3dd', bill: '#b8b2a0', leg: '#b0545a', spoon: true };

/** A brown pelican sitting on a post: its long bill laid down on its breast. */
function pelicanSitting() {
  const p = animalParts()
    .box(0.72, 0.44, 0.44, '#857b70', { y: 0.36, rz: 0.35 })
    .box(0.62, 0.2, 0.5, '#6f665d', { x: -0.1, y: 0.44, rz: 0.35 })
    .box(0.28, 0.1, 0.24, '#5c544d', { x: -0.46, y: 0.2, rz: 0.4 })
    .box(0.17, 0.42, 0.17, '#6b4433', { x: 0.3, y: 0.72, rz: -0.12 })
    .box(0.08, 0.4, 0.13, WHITE, { x: 0.39, y: 0.72, rz: -0.12 })
    .box(0.27, 0.17, 0.17, '#f0e3b8', { x: 0.36, y: 0.99 })
    .box(0.6, 0.06, 0.1, '#c9a468', { x: 0.7, y: 0.83, rz: -0.75 })
    .box(0.46, 0.13, 0.08, '#7d6650', { x: 0.62, y: 0.78, rz: -0.75 })
    .box(0.05, 0.05, 0.18, DARK, { x: 0.42, y: 1.02 });
  for (const z of [-0.09, 0.09]) p.box(0.12, 0.14, 0.09, '#4b4640', { x: 0.04, y: 0.08, z });
  return p.geometry();
}

function pelicanFlying() {
  return animalParts()
    .box(0.95, 0.34, 0.36, '#857b70')
    .box(0.34, 0.08, 0.3, '#5c544d', { x: -0.6 })
    .box(0.26, 0.24, 0.18, '#6b4433', { x: 0.52, y: 0.1, rz: -0.4 })
    .box(0.26, 0.17, 0.17, '#f0e3b8', { x: 0.62, y: 0.2 })
    .box(0.62, 0.06, 0.1, '#c9a468', { x: 1.02, y: 0.14, rz: -0.08 })
    .box(0.48, 0.11, 0.07, '#7d6650', { x: 0.95, y: 0.08, rz: -0.08 })
    .geometry();
}

/** A swallow-tailed kite soaring: white under, black over the ends of its wings, and a long forked tail. */
function kiteFlying() {
  const p = animalParts()
    .box(0.55, 0.15, 0.17, WHITE)
    .box(0.17, 0.14, 0.14, WHITE, { x: 0.33, y: 0.02 })
    .box(0.09, 0.05, 0.05, DARK, { x: 0.44, y: 0 });
  for (const side of [-1, 1]) p.box(0.7, 0.025, 0.09, DARK, { x: -0.58, z: side * 0.15, ry: side * 0.28 });
  return p.geometry();
}

/**
 * The birds by kind: how each looks standing, flying and in one wing; where the wing is hinged, out from
 * its middle and up; how fast it beats them; how far it tips to feed; and how big it is.
 */
export const BIRDS = {
  heron: {
    standing: heronStanding,
    flying: heronFlying,
    wing: heronWing,
    hinge: 0.12,
    up: 0.1,
    beat: 7,
    dip: 0.6,
    scale: 1.3,
  },
  egret: {
    standing: () => wader(EGRET),
    flying: () => waderFlying(EGRET),
    wing: () => wing(WHITE, '#eceae2'),
    hinge: 0.1,
    up: 0.09,
    beat: 8,
    dip: 0.6,
    scale: 1.1,
  },
  spoonbill: {
    standing: () => wader(SPOONBILL),
    flying: () => waderFlying(SPOONBILL),
    wing: () => wing(PINK, ROSE),
    hinge: 0.1,
    up: 0.09,
    beat: 9,
    dip: 0.75,
    scale: 1.05,
  },
  pelican: {
    standing: pelicanSitting,
    flying: pelicanFlying,
    wing: () => wing('#857b70', '#4d4741', { wide: 0.6, long: 1.6 }),
    hinge: 0.14,
    up: 0.12,
    beat: 6,
    dip: 0.12,
    scale: 1.15,
  },
  kite: {
    flying: kiteFlying,
    wing: () => wing(WHITE, DARK, { wide: 0.32, long: 1.25 }),
    hinge: 0.06,
    up: 0.05,
    beat: 5,
    scale: 1.4,
  },
};

// --- Turtles, the otter and the panther ---------------------------------------------------------

/** A pond turtle basking: a dark domed shell, and its striped neck stretched up into the sun. */
export function turtle() {
  const p = animalParts()
    .add(new THREE.IcosahedronGeometry(0.27, 1), '#4a4b35', { y: 0.15, sx: 1.15, sy: 0.55, sz: 0.9 })
    .box(0.5, 0.05, 0.42, '#a9914d', { y: 0.09 })
    .box(0.2, 0.09, 0.1, '#5d6b3d', { x: 0.36, y: 0.19, rz: 0.55 })
    .box(0.13, 0.1, 0.11, '#6b7843', { x: 0.45, y: 0.27 })
    .box(0.1, 0.025, 0.12, '#d6b443', { x: 0.46, y: 0.26 });
  for (const x of [-0.2, 0.2])
    for (const side of [-1, 1]) p.box(0.13, 0.05, 0.13, '#5d6b3d', { x, y: 0.05, z: side * 0.25 });
  return p.geometry();
}

const OTTER = '#6a4c36';

/** An otter swimming: a sleek back, a round head with a pale chin, and a thick tail. */
export function otter() {
  const p = animalParts()
    .box(0.8, 0.22, 0.28, OTTER, { y: 0.03 })
    .box(0.24, 0.2, 0.22, OTTER, { x: 0.52, y: 0.12 })
    .box(0.13, 0.12, 0.19, '#c3a884', { x: 0.65, y: 0.08 })
    .box(0.05, 0.05, 0.08, DARK, { x: 0.72, y: 0.12 })
    .box(0.45, 0.13, 0.16, OTTER, { x: -0.58, y: 0.0 })
    .box(0.4, 0.08, 0.1, '#5a402d', { x: -0.94, y: -0.02 });
  for (const z of [-0.09, 0.09]) {
    p.box(0.05, 0.06, 0.05, '#5a402d', { x: 0.46, y: 0.24, z });
    p.box(0.035, 0.035, 0.03, DARK, { x: 0.62, y: 0.17, z: z * 0.8 });
  }
  return p.geometry();
}

const TAWNY = '#b28a5c';
const CREAM = '#e3d3b2';

/** A panther walking, without its legs: a long low back, a small round head and a long tail that hangs and curls up at its end. */
export function pantherBody() {
  const p = animalParts()
    .box(1.15, 0.38, 0.36, TAWNY, { y: 0.72 })
    .box(0.42, 0.42, 0.38, TAWNY, { x: 0.4, y: 0.72 })
    .box(0.44, 0.42, 0.38, TAWNY, { x: -0.4, y: 0.72 })
    .box(0.9, 0.1, 0.28, CREAM, { y: 0.52 })
    .box(0.36, 0.26, 0.24, TAWNY, { x: 0.72, y: 0.86, rz: 0.35 })
    .box(0.3, 0.27, 0.28, TAWNY, { x: 0.95, y: 0.96 })
    .box(0.15, 0.14, 0.18, CREAM, { x: 1.12, y: 0.9 })
    .box(0.05, 0.05, 0.08, DARK, { x: 1.2, y: 0.95 })
    .box(0.45, 0.1, 0.1, TAWNY, { x: -0.78, y: 0.7, rz: 0.75 })
    .box(0.5, 0.09, 0.09, TAWNY, { x: -1.08, y: 0.42, rz: 0.45 })
    .box(0.3, 0.09, 0.09, '#6d4f34', { x: -1.42, y: 0.38, rz: -0.35 });
  for (const z of [-0.1, 0.1]) {
    p.box(0.07, 0.1, 0.09, '#7d5c3d', { x: 0.9, y: 1.12, z });
    p.box(0.04, 0.04, 0.03, DARK, { x: 1.08, y: 1.02, z: z * 0.95 });
  }
  return p.geometry();
}

/** One of its legs, hanging from its hip at the origin. */
export function pantherLeg() {
  return animalParts()
    .box(0.17, 0.36, 0.14, TAWNY, { y: -0.12 })
    .box(0.12, 0.4, 0.11, TAWNY, { y: -0.4, x: 0.02 })
    .box(0.2, 0.09, 0.13, CREAM, { y: -0.6, x: 0.06 })
    .geometry();
}
