// More of the other travellers, built as the first ones in traffic.js are: a recovery truck
// carrying a car on its flat bed with an amber lamp on the cab, a timber lorry with logs on its
// bunks, a tractor that pulls a trailer of hay bales, a small yellow post van, a horse box with a
// horse looking out of a hatch on either side, and for the foothills a little country bus and a
// farm pickup with milk churns and a sheepdog in the back.
import * as THREE from 'three';
import { PartsBuilder } from '../world/build.js';
import { BEVEL, wipers } from './car.js';
import { trailerModel, traveller } from './modelledtraveller.js';

const GLASS = '#4b6a6c';
const DARK = '#2f3430';
const STEEL = '#8e9490';
const CREAM = '#efe6cc';

/** A small car standing on a deck whose top is `deck` high, its middle `z` along: a hatchback, with a pale body unless `paint` says otherwise. */
export function carriedCar(parts, deck, z, paint = '#8fb3c9') {
  for (const x of [-0.72, 0.72]) {
    for (const end of [-1, 1]) {
      parts.add(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10), '#2a2b2a', {
        x,
        y: deck + 0.3,
        z: z + end * 1.05,
        rz: Math.PI / 2,
      });
      // A strap over each tyre, down to the deck.
      parts.box(0.22, 0.04, 0.5, '#d07a2c', { x, y: deck + 0.6, z: z + end * 1.05 });
    }
  }
  parts.box(1.62, 0.5, 3.3, paint, { y: deck + 0.55, z });
  parts.box(1.5, 0.48, 1.8, GLASS, { y: deck + 1.04, z: z + 0.25 });
  for (const x of [-0.74, 0.74]) {
    for (const dz of [-0.85, 0.2, 1.1]) parts.box(0.06, 0.5, 0.1, paint, { x, y: deck + 1.04, z: z + dz });
  }
  parts.box(1.54, 0.08, 1.86, paint, { y: deck + 1.32, z: z + 0.25 });
  parts.box(1.66, 0.14, 0.14, '#b8bcb5', { y: deck + 0.42, z: z - 1.68 });
  parts.box(1.66, 0.14, 0.14, '#b8bcb5', { y: deck + 0.42, z: z + 1.68 });
}

/** A recovery truck: a cab-over in mustard with an amber lamp on its roof, carrying a car on its flat steel bed. */
export function recoveryTruck() {
  const made = traveller('recoverytruck', { amber: true });
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const paint = '#d9a63a';
  parts.box(1.2, 0.35, 7.8, DARK, { y: 0.88, z: 0.15 }); // chassis
  parts.box(2.3, 1.85, 2.1, paint, { y: 1.95, z: -2.95 }); // cab
  parts.box(2.05, 0.8, 0.08, GLASS, { y: 2.4, z: -4.02 }); // windscreen
  wipers(parts, { width: 2.05, height: 0.8, depth: 0.08, y: 2.4, z: -4.02 });
  parts.box(2.32, 0.6, 1.2, GLASS, { y: 2.4, z: -3.2 }); // cab windows
  parts.box(1.4, 0.4, 0.05, DARK, { y: 1.45, z: -4.02 }); // grille
  parts.box(2.4, 0.3, 0.3, DARK, { y: 0.85, z: -4.05 }); // bumper
  parts.box(1.4, 0.14, 0.3, '#3a3f3c', { y: 2.94, z: -3.3 }); // lamp bar
  // The bed: a steel deck behind a headboard, its end sloping down to the road for loading.
  parts.box(2.3, 0.9, 0.12, STEEL, { y: 1.85, z: -1.8 });
  parts.box(2.36, 0.18, 5.6, STEEL, { y: 1.15, z: 1.04 });
  for (const x of [-1.15, 1.15]) parts.box(0.08, 0.14, 5.6, '#5c615e', { x, y: 1.3, z: 1.04 });
  parts.box(2.36, 0.14, 0.9, STEEL, { y: 0.98, z: 4.2, rx: 0.36 });
  parts.add(new THREE.CylinderGeometry(0.16, 0.16, 0.7, 10), DARK, { y: 1.42, z: -1.5, rz: Math.PI / 2 }); // winch
  carriedCar(parts, 1.24, 1.3);
  parts.box(2.36, 0.2, 0.22, '#5c615e', { y: 0.7, z: 3.6 }); // rear bar
  return {
    parts,
    wheelX: 1.0,
    wheelZ: [-2.75, 2.1],
    wheelRadius: 0.52,
    length: 8.2,
    lampY: 1.3,
    amber: [
      [-0.45, 3.06, -3.3],
      [0.45, 3.06, -3.3],
    ],
  };
}

/** A log with its bark on and its cut ends showing pale, `length` long and `radius` thick, lying along Z. */
function log(parts, x, y, z, length, radius, bark) {
  parts.add(new THREE.CylinderGeometry(radius, radius, length, 9), bark, { x, y, z, rx: Math.PI / 2 });
  parts.add(new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, length + 0.08, 9), '#dcc596', {
    x,
    y,
    z,
    rx: Math.PI / 2,
  });
}

/** A timber lorry in forest green: three axles, a folded crane behind the cab and a stack of logs between the stakes of its bunks. */
export function timberLorry() {
  const made = traveller('timberlorry');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const paint = '#3f6b4a';
  const red = '#8e3a2e';
  parts.box(1.2, 0.4, 9.6, DARK, { y: 0.9, z: 0.1 }); // chassis
  parts.box(2.4, 1.9, 2.1, paint, { y: 2.0, z: -3.85 }); // cab
  parts.box(2.15, 0.8, 0.08, GLASS, { y: 2.45, z: -4.92 }); // windscreen
  wipers(parts, { width: 2.15, height: 0.8, depth: 0.08, y: 2.45, z: -4.92 });
  parts.box(2.42, 0.6, 1.2, GLASS, { y: 2.45, z: -4.1 }); // cab windows
  parts.box(1.5, 0.4, 0.05, DARK, { y: 1.5, z: -4.92 }); // grille
  parts.box(2.5, 0.3, 0.3, DARK, { y: 0.88, z: -4.95 }); // bumper
  // The crane, folded down behind the cab: its post and its boom lying back over the logs.
  parts.box(0.5, 1.9, 0.5, red, { y: 1.95, z: -2.45 });
  parts.box(0.32, 0.32, 3.6, red, { y: 3.06, z: -0.95 });
  parts.box(0.22, 0.22, 1.2, red, { y: 2.76, z: 0.55, rx: 0.5 });
  // Three bunks: a beam across and a stake at either end.
  const bunks = [-1.0, 1.5, 4.0];
  for (const z of bunks) {
    parts.box(2.3, 0.22, 0.24, red, { y: 1.21, z });
    for (const x of [-1.08, 1.08]) parts.box(0.14, 1.5, 0.14, red, { x, y: 2.07, z });
  }
  // The logs: three, then two, then one on top, ends showing at the back.
  const bark = ['#6a4c35', '#5d4330', '#735440'];
  const rows = [[-0.68, 0, 0.68], [-0.34, 0.34], [0]];
  rows.forEach((row, level) =>
    row.forEach((x, i) =>
      log(parts, x, 1.64 + level * 0.59, 1.55 + ((i + level) % 2) * 0.1, 6.0, 0.32, bark[(i + level) % 3]),
    ),
  );
  parts.box(2.4, 0.2, 0.22, '#5c615e', { y: 0.72, z: 4.85 }); // rear bar
  return { parts, wheelX: 1.06, wheelZ: [-3.6, 2.3, 3.6], wheelRadius: 0.55, length: 9.9, lampY: 1.4 };
}

/** The tractor's hitch, how far behind its middle and how high. */
const HITCH = { z: 2.1, y: 0.75 };

/**
 * A tractor in red with a glass cab, small wheels in front and big ones at the back, which pulls
 * the hay trailer (see hayTrailer) on its hitch.
 */
export function tractor() {
  const made = traveller('tractor', { paint: '#b8452f', trailer: trailerModel('haytrailer') });
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const paint = '#b8452f';
  parts.box(0.62, 0.36, 2.9, DARK, { y: 0.72, z: -0.4 }); // frame
  parts.box(0.9, 0.75, 1.9, paint, { y: 1.27, z: -0.88 }); // bonnet
  parts.box(0.7, 0.55, 0.05, DARK, { y: 1.25, z: -1.84 }); // grille
  parts.box(1.5, 0.15, 1.42, DARK, { y: 1.52, z: 0.75 }); // cab floor
  parts.box(1.4, 1.28, 1.3, GLASS, { y: 2.24, z: 0.75 }); // cab glass
  for (const x of [-0.7, 0.7]) {
    for (const z of [0.12, 1.38]) parts.box(0.08, 1.3, 0.08, paint, { x, y: 2.24, z });
    parts.box(0.5, 0.1, 1.5, paint, { x: x * 1.23, y: 1.77, z: 0.85 }); // mudguards
  }
  parts.box(1.56, 0.12, 1.46, paint, { y: 2.94, z: 0.75 }); // roof
  parts.add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), DARK, { x: 0.28, y: 2.08, z: -1.3 }); // exhaust
  parts.box(0.2, 0.16, 0.9, DARK, { y: HITCH.y, z: HITCH.z - 0.4 }); // drawbar
  parts.box(0.3, 0.12, 0.1, '#6b706b', { y: 1.6, z: -1.87 }); // lamp bracket
  return {
    parts,
    wheelX: 0.86,
    wheelXs: [0.78, 0.86],
    wheelWidths: [0.3, 0.48],
    wheelZ: [-1.15, 0.85],
    wheelRadii: [0.48, 0.82],
    wheelRadius: 0.48,
    length: 3.9,
    lampY: 1.6,
    lampX: 0.15,
    lampZ: -1.94,
    half: 1.15,
    trailer: hayTrailer(),
    hitch: HITCH.z,
  };
}

/** How far the trailer's hitch eye is ahead of its axle, and how far its tail is behind it. */
const TONGUE = 3.2;

/** A flat farm trailer of hay bales on one axle, with a drawbar forward to the tractor's hitch. */
export function hayTrailer() {
  const parts = new PartsBuilder({ bevel: 0.03 });
  const wood = '#9a7a52';
  parts.box(2.1, 0.15, 4.6, wood, { y: 1.02, z: 0.3 }); // deck
  for (const x of [-1.02, 1.02]) parts.box(0.06, 0.28, 4.6, '#86683f', { x, y: 1.235, z: 0.3 });
  parts.box(0.5, 0.2, 1.0, DARK, { y: 0.84, z: 0 }); // axle mount
  parts.beam({ x: 0, y: 0.95, z: -1.9 }, { x: 0, y: HITCH.y, z: -TONGUE }, 0.16, DARK, 0.14); // drawbar
  // Bales two deep, each a little apart from the next.
  const colours = ['#e0c46a', '#d6b85c', '#e8cf7a'];
  for (let level = 0; level < 2; level++) {
    for (const x of [-0.51, 0.51]) {
      for (let k = 0; k < 8; k++) {
        const z = -1.6 + k * 0.54 + (level ? 0.1 : 0);
        if (level && k === 7) continue;
        parts.box(1.0, 0.44, 0.52, colours[(k + level * 2 + (x > 0 ? 1 : 0)) % 3], { x, y: 1.32 + level * 0.46, z });
      }
    }
  }
  return { parts, wheelX: 0.86, wheelZ: [0], wheelRadius: 0.46, tongue: TONGUE, tail: 2.6, half: 1.1 };
}

/** A small post van in yellow with a dark blue band along its sides. */
export function postVan() {
  const made = traveller('postvan');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const yellow = '#e8c547';
  parts.box(1.85, 0.7, 4.2, yellow, { y: 0.85 });
  parts.box(1.75, 0.3, 1.0, yellow, { y: 1.3, z: -1.6, rx: 0.1 }); // bonnet
  parts.box(1.85, 1.0, 2.9, yellow, { y: 1.7, z: 0.6 }); // the load space
  parts.box(1.65, 0.62, 0.5, GLASS, { y: 1.55, z: -1.03, rx: -0.6 }); // windscreen
  wipers(parts, { width: 1.65, height: 0.62, depth: 0.5, y: 1.55, z: -1.03, rx: -0.6 });
  parts.box(1.8, 0.1, 0.62, yellow, { y: 1.85, z: -0.62 }); // roof over the seats
  for (const x of [-0.93, 0.93]) parts.box(0.03, 0.42, 0.55, GLASS, { x, y: 1.6, z: -0.6 });
  parts.box(1.87, 0.18, 4.0, '#2f4f8f', { y: 1.02 }); // band
  parts.box(1.9, 0.18, 0.2, '#8e8b80', { y: 0.62, z: -2.1 });
  parts.box(1.9, 0.18, 0.2, '#8e8b80', { y: 0.62, z: 2.1 });
  return { parts, wheelX: 0.82, wheelZ: [-1.35, 1.35], wheelRadius: 0.38, length: 4.3, lampY: 1.0 };
}

/** A horse's head and neck looking out of a hatch on side `side` (-1 left, 1 right) of a box `wall` out from the middle. */
function horseHead(parts, side, wall, y, z, coat) {
  const out = side * wall;
  parts.box(0.06, 0.62, 0.86, '#2a2522', { x: out, y, z }); // the open hatch
  parts.box(0.4, 0.42, 0.34, coat, { x: out + side * 0.12, y: y + 0.02, z, rz: side * -0.25 }); // neck
  parts.box(0.5, 0.3, 0.28, coat, { x: out + side * 0.4, y: y - 0.06, z, rz: side * -0.45 }); // head
  parts.box(0.12, 0.18, 0.06, '#f2efe6', { x: out + side * 0.55, y: y - 0.1, z: z - 0.15, rz: side * -0.45 }); // blaze
  for (const dz of [-0.08, 0.08]) parts.box(0.06, 0.14, 0.06, coat, { x: out + side * 0.24, y: y + 0.26, z: z + dz });
  parts.box(0.1, 0.36, 0.08, '#3a2a20', { x: out + side * 0.1, y: y + 0.12, z: z + 0.16 }); // mane
}

/** A horse box: a small lorry with a cream cab and a maroon box, a horse looking out of a hatch on either side. */
export function horseBox() {
  const made = traveller('horsebox');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const maroon = '#6e3b33';
  parts.box(1.1, 0.35, 6.9, DARK, { y: 0.82, z: 0.2 }); // chassis
  parts.box(2.3, 1.45, 1.8, CREAM, { y: 1.72, z: -2.6 }); // cab
  parts.box(2.05, 0.66, 0.08, GLASS, { y: 2.05, z: -3.51 }); // windscreen
  wipers(parts, { width: 2.05, height: 0.66, depth: 0.08, y: 2.05, z: -3.51 });
  parts.box(2.32, 0.5, 1.0, GLASS, { y: 2.1, z: -2.85 }); // cab windows
  parts.box(2.4, 0.26, 0.3, '#8e8b80', { y: 0.82, z: -3.55 }); // bumper
  parts.box(2.35, 2.3, 4.95, maroon, { y: 2.15, z: 0.95 }); // the box
  parts.box(2.37, 0.14, 4.99, CREAM, { y: 1.35, z: 0.95 }); // stripe
  parts.box(2.0, 0.3, 0.6, CREAM, { y: 2.6, z: -1.8 }); // over the cab
  parts.box(2.0, 1.9, 0.06, '#5c302a', { y: 2.05, z: 3.44 }); // ramp door
  horseHead(parts, -1, 1.175, 2.7, -0.55, '#7a4f2e');
  horseHead(parts, 1, 1.175, 2.7, -0.55, '#3d2a1f');
  return { parts, wheelX: 1.0, wheelZ: [-2.35, 2.3], wheelRadius: 0.5, length: 7.1, lampY: 1.15, half: 1.2 };
}

/** A little country bus for the foothills, red below and cream above. */
export function countryBus() {
  const made = traveller('countrybus');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const red = '#a8442f';
  parts.box(2.2, 1.0, 7.0, red, { y: 1.05 });
  parts.box(2.2, 1.1, 7.0, CREAM, { y: 2.1 });
  parts.box(2.22, 0.7, 5.4, GLASS, { y: 2.15, z: 0.5 }); // side windows
  for (let z = -1.9; z <= 3.0; z += 1.22) parts.box(2.24, 0.72, 0.1, CREAM, { y: 2.15, z });
  parts.box(1.96, 0.9, 0.08, GLASS, { y: 2.05, z: -3.51 }); // windscreen
  wipers(parts, { width: 1.96, height: 0.9, depth: 0.08, y: 2.05, z: -3.51 });
  parts.box(2.06, 0.26, 6.8, '#e2d7b8', { y: 2.78 }); // roof
  parts.box(0.9, 0.24, 0.06, '#2f3430', { y: 2.72, z: -3.52 }); // board
  parts.box(2.26, 0.2, 0.25, '#8e8b80', { y: 0.6, z: -3.55 });
  parts.box(2.26, 0.2, 0.25, '#8e8b80', { y: 0.6, z: 3.55 });
  return { parts, wheelX: 0.95, wheelZ: [-2.25, 2.2], wheelRadius: 0.48, length: 7.2, lampY: 1.0 };
}

/** A sheepdog sitting up, black and white, its middle at (x, y, z) facing -Z. */
function sheepdog(parts, x, y, z) {
  parts.box(0.26, 0.3, 0.5, '#26272a', { x, y, z: z + 0.05 });
  parts.box(0.2, 0.22, 0.12, '#f2efe6', { x, y: y + 0.02, z: z - 0.22 }); // chest
  parts.box(0.22, 0.2, 0.24, '#26272a', { x, y: y + 0.26, z: z - 0.2 }); // head
  parts.box(0.12, 0.1, 0.14, '#f2efe6', { x, y: y + 0.22, z: z - 0.36 }); // muzzle
  for (const dx of [-0.07, 0.07]) parts.box(0.05, 0.1, 0.04, '#26272a', { x: x + dx, y: y + 0.41, z: z - 0.18 });
  parts.box(0.06, 0.06, 0.3, '#26272a', { x, y: y - 0.05, z: z + 0.42, rx: 0.5 }); // tail
}

/** An old farm pickup in muted green, with milk churns and a sheepdog in the back. */
export function farmPickup() {
  const made = traveller('farmpickup');
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const paint = '#6b8a5a';
  const bed = '#566f48';
  parts.box(1.95, 0.7, 4.6, paint, { y: 1.0 });
  parts.box(1.86, 0.32, 1.7, paint, { y: 1.51, z: -0.55 });
  parts.box(1.8, 0.6, 1.64, GLASS, { y: 1.97, z: -0.55 });
  wipers(parts, { width: 1.8, height: 0.6, depth: 1.64, y: 1.97, z: -0.55 });
  for (const x of [-0.91, 0.91]) {
    for (const z of [-1.36, 0.25]) parts.box(0.1, 0.62, 0.12, paint, { x, y: 1.97, z });
  }
  parts.box(1.92, 0.12, 1.76, paint, { y: 2.32, z: -0.55 }); // roof
  parts.box(1.9, 0.45, 0.1, bed, { y: 1.57, z: 0.92 });
  for (const x of [-0.93, 0.93]) parts.box(0.1, 0.45, 2.1, bed, { x, y: 1.575, z: 1.25 }); // bed sides
  parts.box(1.9, 0.5, 0.1, bed, { y: 1.57, z: 2.27 }); // tailgate
  parts.box(2.05, 0.2, 0.25, '#b8bcb5', { y: 0.72, z: -2.35 });
  parts.box(2.05, 0.2, 0.25, '#b8bcb5', { y: 0.72, z: 2.35 });
  // Three churns by the tailgate and the dog sitting up behind the cab.
  for (const [x, z] of [
    [-0.5, 1.95],
    [0, 1.95],
    [0.5, 1.95],
  ]) {
    parts.add(new THREE.CylinderGeometry(0.17, 0.2, 0.55, 10), '#c9cdc6', { x, y: 1.63, z });
    parts.add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), '#c9cdc6', { x, y: 1.94, z });
  }
  sheepdog(parts, 0.3, 1.5, 1.25);
  return { parts, wheelX: 0.95, wheelZ: [-1.5, 1.5], wheelRadius: 0.48, length: 4.7, lampY: 1.05 };
}
