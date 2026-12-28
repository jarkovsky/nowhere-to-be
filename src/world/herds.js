// Herds out in the outlands: horses, goats and pigs at the farms, sheep above the fjord, camels
// in the desert, and moose, wild boar, red deer and mouflon out in the wild; reindeer, polar bears,
// arctic foxes and snow leopards in the snowy places; hinds, piglets and a brown bear in the forest. Each animal
// wanders round its herd's patch of ground, stopping to graze, and now and then breaks into a
// run just for the fun of it. When a car comes close, or honks, they all run off and settle again further away.
// A herd is drawn only when the player is near enough to see it. Each kind is drawn from a model made
// in Blender (see MODELLED and animals.js); where that can't be had, it is built here from blocks,
// with one instanced mesh each for bodies, heads and legs.
import * as THREE from 'three';
import { angleDelta, createRandom } from '../core/math.js';
import { HERDS } from './layout.js';
import { terrainHeight, waterDepth } from './terrain.js';
import { ANIMAL_BEVEL, PartsBuilder, vertexColorMaterial } from './build.js';
import { animalKit, createFlock, giveWay } from './animals.js';

const DARK = '#2f2b26';
const CREAM = '#eee4c9';
const BEAR = '#f3e8cb';
const FOX_WHITE = '#f6f4ee';
const LEOPARD = '#c9ccd1';
const ROSETTE = '#50535b';
/** Herds further than this from the player aren't drawn or moved. */
const DRAW_DISTANCE = 260;

/**
 * What each kind looks like and how it moves. Bodies face +X; `hip` is how high the legs
 * hang from, at each of `feet`, and `neck` where the head turns, nodding down by `graze` to
 * eat. Speeds are in metres a second, `shy` how close a car may come before they run, and
 * `frisky` how often one runs for the fun of it. `call` is the sound a honk gets back, and `size`
 * (if it isn't 1) how much larger than modelled each one is drawn.
 */
export const KINDS = {
  horse: {
    body: p => p.box(2, 0.85, 0.72, '#8a5532', { y: 1.6 }).box(0.16, 0.9, 0.18, DARK, { x: -1.08, y: 1.35, rz: -0.25 }),
    head: p =>
      p
        .box(0.45, 1, 0.4, '#8a5532', { x: 0.2, y: 0.35, rz: -0.45 })
        .box(0.12, 0.95, 0.12, DARK, { x: 0.02, y: 0.45, rz: -0.45 })
        .box(0.78, 0.34, 0.34, '#8a5532', { x: 0.62, y: 0.74, rz: 0.4 })
        .box(0.5, 0.06, 0.1, '#f1ece0', { x: 0.66, y: 0.92, rz: 0.4 })
        .box(0.08, 0.2, 0.08, DARK, { x: 0.38, y: 1.02, z: 0.1 })
        .box(0.08, 0.2, 0.08, DARK, { x: 0.38, y: 1.02, z: -0.1 }),
    leg: p => p.box(0.18, 1.2, 0.18, '#7a4a2c', { y: -0.6 }).box(0.22, 0.2, 0.22, DARK, { y: -1.12 }),
    hip: 1.28,
    feet: [0.75, 0.25],
    neck: [0.88, 1.85],
    graze: 1.1,
    walk: 1.1,
    run: 6.5,
    shy: 16,
    frisky: 0.35,
    call: 'neigh',
  },
  // The island's horses: small and stocky, with thick shaggy manes, forelocks and tails.
  pony: {
    body: p =>
      p
        .box(1.6, 0.8, 0.72, '#9a7a52', { y: 1.15 })
        .box(0.26, 0.9, 0.3, '#3a2e24', { x: -0.88, y: 0.92, rz: -0.2 })
        .box(1.2, 0.16, 0.74, '#a88a62', { x: 0.1, y: 1.5 }),
    head: p =>
      p
        .box(0.5, 0.82, 0.44, '#9a7a52', { x: 0.18, y: 0.28, rz: -0.45 })
        .box(0.24, 0.9, 0.34, '#3a2e24', { x: -0.02, y: 0.4, rz: -0.45 })
        .box(0.62, 0.34, 0.36, '#9a7a52', { x: 0.52, y: 0.62, rz: 0.4 })
        .box(0.2, 0.22, 0.38, '#3a2e24', { x: 0.36, y: 0.86, rz: 0.4 })
        .box(0.08, 0.16, 0.08, DARK, { x: 0.32, y: 0.98, z: 0.11 })
        .box(0.08, 0.16, 0.08, DARK, { x: 0.32, y: 0.98, z: -0.11 }),
    leg: p => p.box(0.2, 0.86, 0.2, '#8a6a46', { y: -0.43 }).box(0.25, 0.2, 0.25, '#3a2e24', { y: -0.8 }),
    hip: 0.9,
    feet: [0.6, 0.22],
    neck: [0.72, 1.4],
    graze: 0.95,
    walk: 1,
    run: 5,
    shy: 14,
    frisky: 0.3,
    call: 'neigh',
  },
  goat: {
    body: p =>
      p.box(1, 0.5, 0.42, '#e8e2d4', { y: 0.85 }).box(0.08, 0.2, 0.08, '#e8e2d4', { x: -0.52, y: 1.12, rz: 0.4 }),
    head: p =>
      p
        .box(0.42, 0.26, 0.24, '#e8e2d4', { x: 0.16, y: 0.16, rz: -0.3 })
        .box(0.06, 0.36, 0.06, '#7b6d58', { x: -0.02, y: 0.42, z: 0.07, rz: 0.6 })
        .box(0.06, 0.36, 0.06, '#7b6d58', { x: -0.02, y: 0.42, z: -0.07, rz: 0.6 })
        .box(0.06, 0.16, 0.06, '#cfc8b6', { x: 0.3, y: -0.04 })
        .box(0.08, 0.05, 0.36, '#e8e2d4', { x: 0.02, y: 0.26 }),
    leg: p => p.box(0.1, 0.62, 0.1, '#d9d2c3', { y: -0.31 }).box(0.11, 0.1, 0.11, DARK, { y: -0.58 }),
    hip: 0.62,
    feet: [0.36, 0.13],
    neck: [0.5, 1.02],
    graze: 0.9,
    walk: 0.8,
    run: 3.6,
    shy: 12,
    frisky: 0.3,
    call: 'baa',
  },
  pig: {
    body: p => p.box(1.15, 0.62, 0.62, '#e9aaa0', { y: 0.66 }).box(0.08, 0.14, 0.08, '#e9aaa0', { x: -0.6, y: 0.86 }),
    head: p =>
      p
        .box(0.4, 0.42, 0.48, '#e9aaa0', { x: 0.14 })
        .box(0.12, 0.22, 0.26, '#d98f86', { x: 0.39, y: -0.06 })
        .box(0.06, 0.18, 0.14, '#e29a90', { x: 0.1, y: 0.28, z: 0.16, rx: 0.4 })
        .box(0.06, 0.18, 0.14, '#e29a90', { x: 0.1, y: 0.28, z: -0.16, rx: -0.4 }),
    leg: p => p.box(0.14, 0.36, 0.14, '#e29a90', { y: -0.18 }),
    hip: 0.38,
    feet: [0.38, 0.2],
    neck: [0.56, 0.68],
    graze: 0.6,
    walk: 0.6,
    run: 2.6,
    shy: 10,
    frisky: 0.12,
    call: 'oink',
  },
  sheep: {
    body: p => p.add(new THREE.IcosahedronGeometry(0.8, 1), CREAM, { y: 0.95, sx: 1.3, sy: 0.8, sz: 0.85 }),
    head: p =>
      p
        .box(0.5, 0.38, 0.36, DARK, { x: 0.18 })
        .box(0.24, 0.08, 0.14, DARK, { x: 0.02, y: 0.12, z: 0.24 })
        .box(0.24, 0.08, 0.14, DARK, { x: 0.02, y: 0.12, z: -0.24 }),
    leg: p => p.box(0.13, 0.62, 0.13, DARK, { y: -0.31 }),
    hip: 0.62,
    feet: [0.55, 0.28],
    neck: [0.9, 1.05],
    graze: 0.7,
    walk: 0.7,
    run: 3.2,
    shy: 12,
    frisky: 0.1,
    call: 'baa',
  },
  moose: {
    body: p => p.box(2.3, 1.1, 0.85, '#4a3829', { y: 1.95 }).box(0.9, 0.35, 0.7, '#4a3829', { x: 0.6, y: 2.6 }),
    head: p => {
      p.box(0.6, 0.6, 0.5, '#4a3829', { x: 0.2, y: 0.05, rz: -0.3 })
        .box(0.95, 0.45, 0.38, '#4a3829', { x: 0.72, y: -0.15, rz: -0.35 })
        .box(0.32, 0.32, 0.36, '#3d2e22', { x: 1.15, y: -0.38 })
        .box(0.12, 0.4, 0.1, '#3d2e22', { x: 0.6, y: -0.5 });
      // Broad, flat antlers with points along their edges, on a short beam out of the head.
      for (const side of [-1, 1]) {
        p.box(0.12, 0.1, 0.32, '#cdbb98', { x: 0.3, y: 0.38, z: side * 0.32 });
        p.box(0.7, 0.08, 0.5, '#cdbb98', { x: 0.3, y: 0.42, z: side * 0.55, rx: side * 0.35 });
        for (let k = 0; k < 3; k++) p.box(0.08, 0.22, 0.08, '#cdbb98', { x: 0.1 + k * 0.22, y: 0.47, z: side * 0.8 });
      }
      return p;
    },
    leg: p => p.box(0.2, 1.5, 0.2, '#b8a68a', { y: -0.75 }),
    hip: 1.5,
    feet: [0.8, 0.28],
    neck: [1.1, 2.3],
    graze: 0.8,
    walk: 1,
    run: 5,
    shy: 22,
    frisky: 0.05,
    call: 'moo',
  },
  boar: {
    body: p => p.box(1.25, 0.7, 0.55, '#4b3b2e', { y: 0.8 }).box(1, 0.18, 0.2, '#2f251d', { x: 0.1, y: 1.2 }),
    head: p =>
      p
        .box(0.55, 0.45, 0.42, '#4b3b2e', { x: 0.2, y: -0.05, rz: -0.25 })
        .box(0.14, 0.2, 0.22, '#2f251d', { x: 0.5, y: -0.2 })
        .box(0.04, 0.14, 0.04, CREAM, { x: 0.45, y: -0.16, z: 0.13 })
        .box(0.04, 0.14, 0.04, CREAM, { x: 0.45, y: -0.16, z: -0.13 }),
    leg: p => p.box(0.13, 0.48, 0.13, '#2f251d', { y: -0.24 }),
    hip: 0.48,
    feet: [0.42, 0.17],
    neck: [0.6, 0.85],
    graze: 0.5,
    walk: 0.8,
    run: 4.5,
    shy: 20,
    frisky: 0.08,
    call: 'oink',
  },
  deer: {
    body: p => p.box(1.9, 0.8, 0.6, '#8a5a3a', { y: 1.45 }).box(0.3, 0.5, 0.62, '#d8c3a0', { x: -0.85, y: 1.45 }),
    head: p => {
      p.box(0.4, 0.8, 0.38, '#8a5a3a', { x: 0.12, y: 0.25, rz: -0.35 })
        .box(0.6, 0.3, 0.3, '#8a5a3a', { x: 0.42, y: 0.62, rz: 0.3 })
        .box(0.12, 0.12, 0.32, DARK, { x: 0.72, y: 0.52 });
      // Antlers: a beam up, back and out on each side, with tines off it.
      for (const side of [-1, 1]) {
        p.box(0.07, 0.95, 0.07, '#d9c9a6', { x: 0.2, y: 1.2, z: side * 0.2, rz: 0.3, rx: side * 0.35 });
        p.box(0.06, 0.4, 0.06, '#d9c9a6', { x: 0.3, y: 1.05, z: side * 0.3, rz: -0.6 });
        p.box(0.06, 0.35, 0.06, '#d9c9a6', { x: 0.12, y: 1.5, z: side * 0.36, rz: -0.4 });
      }
      return p;
    },
    leg: p => p.box(0.15, 1.1, 0.15, '#7a4e32', { y: -0.55 }),
    hip: 1.12,
    feet: [0.68, 0.2],
    neck: [0.85, 1.75],
    graze: 1,
    walk: 1,
    run: 6,
    shy: 26,
    frisky: 0.1,
  },
  // The forest's red deer: hinds, without antlers, and their calves.
  hind: {
    body: p => p.box(1.8, 0.75, 0.56, '#8f6142', { y: 1.38 }).box(0.3, 0.46, 0.58, '#d8c3a0', { x: -0.8, y: 1.38 }),
    head: p =>
      p
        .box(0.38, 0.75, 0.36, '#8f6142', { x: 0.12, y: 0.24, rz: -0.35 })
        .box(0.56, 0.28, 0.28, '#8f6142', { x: 0.4, y: 0.6, rz: 0.3 })
        .box(0.11, 0.11, 0.3, DARK, { x: 0.68, y: 0.5 })
        .box(0.08, 0.22, 0.12, '#7f553a', { x: 0.2, y: 0.82, z: 0.15, rx: 0.4 })
        .box(0.08, 0.22, 0.12, '#7f553a', { x: 0.2, y: 0.82, z: -0.15, rx: -0.4 }),
    leg: p => p.box(0.14, 1.05, 0.14, '#7a4e32', { y: -0.52 }),
    hip: 1.06,
    feet: [0.64, 0.19],
    neck: [0.8, 1.66],
    graze: 1,
    walk: 0.9,
    run: 4.5,
    shy: 30,
    frisky: 0.03,
  },
  // The wild boar's piglets, striped along their sides, which keep close to the sows.
  piglet: {
    body: p => {
      p.box(0.62, 0.34, 0.3, '#8a6a4a', { y: 0.42 });
      for (const z of [-0.152, 0.152]) {
        for (const y of [0.36, 0.48]) p.box(0.56, 0.05, 0.01, '#d2b98e', { y, z });
      }
      return p;
    },
    head: p =>
      p
        .box(0.3, 0.24, 0.22, '#8a6a4a', { x: 0.1, y: -0.04, rz: -0.25 })
        .box(0.08, 0.11, 0.12, '#3a2c20', { x: 0.27, y: -0.12 }),
    leg: p => p.box(0.07, 0.26, 0.07, '#3a2c20', { y: -0.13 }),
    hip: 0.26,
    feet: [0.2, 0.09],
    neck: [0.3, 0.46],
    graze: 0.4,
    walk: 0.7,
    run: 3.2,
    shy: 20,
    frisky: 0.06,
  },
  mouflon: {
    body: p => p.box(1.05, 0.55, 0.45, '#8b5a36', { y: 0.88 }).box(0.4, 0.3, 0.47, '#d8c7a6', { x: -0.05, y: 0.92 }),
    head: p => {
      p.box(0.42, 0.28, 0.26, '#8b5a36', { x: 0.16, y: 0.08 }).box(0.14, 0.14, 0.2, '#e8dfcc', { x: 0.36, y: 0.02 });
      // Horns curling round in a ring beside each ear.
      for (const side of [-1, 1])
        p.add(new THREE.TorusGeometry(0.17, 0.05, 4, 8), '#a08e6e', { x: 0, y: 0.18, z: side * 0.17 });
      return p;
    },
    leg: p => p.box(0.1, 0.62, 0.1, '#e8dfcc', { y: -0.31 }),
    hip: 0.62,
    feet: [0.36, 0.14],
    neck: [0.5, 1.05],
    graze: 0.9,
    walk: 0.9,
    run: 5,
    shy: 20,
    frisky: 0.15,
    call: 'baa',
  },
  camel: {
    // A dromedary: one hump, a long neck reaching forward and up, and long legs on broad pads.
    body: p =>
      p
        .box(1.8, 0.75, 0.7, '#c8a06a', { y: 1.75 })
        .box(0.55, 0.62, 0.64, '#c8a06a', { x: 0.72, y: 1.66 })
        .add(new THREE.SphereGeometry(0.5, 10, 7), '#c29a63', { x: -0.1, y: 2.16, sx: 1.2, sy: 1, sz: 0.82 })
        .box(0.08, 0.6, 0.08, '#c8a06a', { x: -0.93, y: 1.55, rz: -0.2 })
        .box(0.12, 0.22, 0.1, '#6f5439', { x: -0.99, y: 1.2, rz: -0.2 }),
    head: p =>
      p
        .box(0.34, 1.25, 0.3, '#c8a06a', { x: 0.36, y: 0.38, rz: -0.75 })
        .box(0.64, 0.3, 0.3, '#c8a06a', { x: 0.94, y: 0.9, rz: 0.15 })
        .box(0.2, 0.22, 0.26, '#a8845a', { x: 1.22, y: 0.82, rz: 0.15 })
        .box(0.08, 0.14, 0.06, '#a8845a', { x: 0.74, y: 1.1, z: 0.1 })
        .box(0.08, 0.14, 0.06, '#a8845a', { x: 0.74, y: 1.1, z: -0.1 }),
    leg: p =>
      p
        .box(0.17, 1.36, 0.17, '#bf9762', { y: -0.68 })
        .box(0.22, 0.17, 0.22, '#b38a58', { y: -0.74 })
        .box(0.26, 0.1, 0.26, '#6f5439', { y: -1.37 }),
    hip: 1.42,
    feet: [0.62, 0.22],
    neck: [0.86, 1.95],
    graze: 0.9,
    walk: 0.9,
    run: 4.2,
    shy: 16,
    frisky: 0.06,
  },
  polarBear: {
    // A polar bear: a big, warm-white body, a long head with a dark nose, and broad paws. It
    // ambles, and lopes off a little way when the car comes close, never faster than a jog.
    body: p =>
      p
        .box(2.5, 1.15, 1.1, BEAR, { y: 1.5 })
        .box(1, 0.4, 0.95, '#f7efd9', { x: 0.5, y: 2.15 })
        .box(0.9, 0.95, 1.04, '#ece0c0', { x: -1, y: 1.5 })
        .box(0.28, 0.28, 0.3, '#e9dcbc', { x: -1.42, y: 1.9 }),
    head: p =>
      p
        .box(0.85, 0.72, 0.72, BEAR, { x: 0.35, y: 0.05, rz: -0.12 })
        .box(0.55, 0.36, 0.42, '#efe2c2', { x: 0.85, y: -0.12 })
        .box(0.16, 0.14, 0.22, '#25272b', { x: 1.14, y: -0.02 })
        .box(0.14, 0.14, 0.14, '#e9dcbc', { x: 0.1, y: 0.46, z: 0.3 })
        .box(0.14, 0.14, 0.14, '#e9dcbc', { x: 0.1, y: 0.46, z: -0.3 })
        .box(0.07, 0.07, 0.07, '#25272b', { x: 0.74, y: 0.13, z: 0.26 })
        .box(0.07, 0.07, 0.07, '#25272b', { x: 0.74, y: 0.13, z: -0.26 }),
    leg: p => p.box(0.46, 0.95, 0.46, BEAR, { y: -0.475 }).box(0.54, 0.14, 0.62, '#e3d3ae', { x: 0.04, y: -0.9 }),
    hip: 0.95,
    feet: [0.85, 0.36],
    neck: [1.2, 1.55],
    // A little larger than life, so a bear shows up from far across the snow.
    size: 1.25,
    graze: 0.8,
    walk: 0.9,
    run: 3.4,
    shy: 12,
    frisky: 0.04,
  },
  brownBear: {
    // The forest's brown bear: the polar bear's build in a dark brown coat. It ambles about the
    // edge of the bog and moves off slowly, well before a car comes near.
    body: p =>
      p
        .box(2.4, 1.1, 1.05, '#5b3f2a', { y: 1.45 })
        .box(1, 0.45, 0.95, '#654630', { x: 0.55, y: 2.12 })
        .box(0.9, 0.92, 1, '#553a27', { x: -0.95, y: 1.45 })
        .box(0.24, 0.24, 0.26, '#4f3624', { x: -1.36, y: 1.85 }),
    head: p =>
      p
        .box(0.8, 0.7, 0.72, '#5b3f2a', { x: 0.33, y: 0.05, rz: -0.12 })
        .box(0.46, 0.34, 0.4, '#7a5a3e', { x: 0.8, y: -0.1 })
        .box(0.15, 0.13, 0.2, '#211a15', { x: 1.04, y: -0.02 })
        .box(0.16, 0.16, 0.14, '#4f3624', { x: 0.1, y: 0.46, z: 0.3 })
        .box(0.16, 0.16, 0.14, '#4f3624', { x: 0.1, y: 0.46, z: -0.3 })
        .box(0.07, 0.07, 0.07, '#211a15', { x: 0.7, y: 0.14, z: 0.25 })
        .box(0.07, 0.07, 0.07, '#211a15', { x: 0.7, y: 0.14, z: -0.25 }),
    leg: p => p.box(0.44, 0.92, 0.44, '#4f3624', { y: -0.46 }).box(0.5, 0.13, 0.58, '#3f2b1d', { x: 0.04, y: -0.86 }),
    hip: 0.92,
    feet: [0.82, 0.34],
    neck: [1.15, 1.5],
    size: 1.15,
    graze: 0.8,
    walk: 0.7,
    run: 2.2,
    shy: 70,
    frisky: 0,
  },
  arcticFox: {
    body: p =>
      p.box(0.95, 0.4, 0.38, FOX_WHITE, { y: 0.58 }).box(0.6, 0.24, 0.26, FOX_WHITE, { x: -0.75, y: 0.68, rz: 0.3 }),
    head: p =>
      p
        .box(0.38, 0.32, 0.34, FOX_WHITE, { x: 0.14, y: 0.08 })
        .box(0.2, 0.14, 0.17, '#efece4', { x: 0.38, y: -0.02 })
        .box(0.07, 0.07, 0.08, '#2a2c30', { x: 0.5 })
        .box(0.08, 0.14, 0.08, '#e8e4da', { x: 0.08, y: 0.32, z: 0.1 })
        .box(0.08, 0.14, 0.08, '#e8e4da', { x: 0.08, y: 0.32, z: -0.1 }),
    leg: p => p.box(0.09, 0.44, 0.09, '#e0dcd2', { y: -0.22 }),
    hip: 0.46,
    feet: [0.36, 0.12],
    neck: [0.5, 0.72],
    graze: 0.5,
    walk: 0.8,
    run: 4.2,
    shy: 11,
    frisky: 0.2,
  },
  snowLeopard: {
    // A snow leopard: a low, long, pale grey cat with a smoky belly, dark rosettes along its back and
    // sides, and a tail nearly as long as its body, thick and ringed. It pads quietly about the rocks
    // and slips away from a car without a sound.
    body: p => {
      p.box(1.55, 0.5, 0.52, LEOPARD, { y: 0.68 })
        .box(0.95, 0.12, 0.46, '#e7e9ec', { x: 0.05, y: 0.46 })
        .box(0.7, 0.4, 0.5, '#bfc3c9', { x: 0.55, y: 0.76 })
        // The thick tail, trailing out behind and rising a little towards its dark tip.
        .box(1, 0.21, 0.21, '#c2c6cc', { x: -1.3, y: 0.76, rz: 0.06 })
        .box(1, 0.2, 0.2, LEOPARD, { x: -2.25, y: 0.84, rz: 0.1 })
        .box(0.34, 0.22, 0.22, ROSETTE, { x: -2.88, y: 0.9, rz: 0.12 })
        .box(0.08, 0.24, 0.24, ROSETTE, { x: -1.35, y: 0.77 })
        .box(0.08, 0.23, 0.23, ROSETTE, { x: -1.85, y: 0.81, rz: 0.08 })
        .box(0.08, 0.22, 0.22, ROSETTE, { x: -2.45, y: 0.87, rz: 0.1 });
      // Rosettes: low dark patches in the coat, a few along the back and scattered down each flank.
      for (let k = 0; k < 4; k++) {
        const x = -0.55 + k * 0.4;
        p.box(0.15, 0.04, 0.15, ROSETTE, { x, y: 0.93, z: (k % 2) * 0.08 - 0.04 });
        for (const side of [-1, 1]) {
          p.box(0.13, 0.11, 0.03, ROSETTE, { x: x + 0.05 * side, y: 0.76 + (k % 2) * 0.1, z: side * 0.26 });
          if (k % 2 === 0) p.box(0.1, 0.09, 0.03, ROSETTE, { x: x + 0.2, y: 0.6, z: side * 0.26 });
        }
      }
      return p;
    },
    head: p =>
      p
        .box(0.5, 0.4, 0.42, LEOPARD, { x: 0.2, y: 0.05 })
        .box(0.24, 0.2, 0.3, '#e7e9ec', { x: 0.52, y: -0.04 })
        .box(0.07, 0.07, 0.1, '#2a2c30', { x: 0.65, y: 0.02 })
        .box(0.12, 0.14, 0.12, '#aeb2b8', { x: 0.08, y: 0.3, z: 0.16 })
        .box(0.12, 0.14, 0.12, '#aeb2b8', { x: 0.08, y: 0.3, z: -0.16 })
        .box(0.05, 0.05, 0.05, '#2a2c30', { x: 0.45, y: 0.12, z: 0.14 })
        .box(0.05, 0.05, 0.05, '#2a2c30', { x: 0.45, y: 0.12, z: -0.14 }),
    leg: p => p.box(0.2, 0.5, 0.2, '#bcc0c6', { y: -0.25 }).box(0.24, 0.1, 0.3, '#e7e9ec', { x: 0.04, y: -0.46 }),
    hip: 0.5,
    feet: [0.55, 0.19],
    neck: [0.8, 0.85],
    graze: 0.4,
    walk: 0.9,
    run: 5.5,
    shy: 15,
    frisky: 0.12,
  },
  reindeer: {
    body: p => p.box(1.9, 0.8, 0.62, '#9a8b7a', { y: 1.4 }).box(0.9, 0.5, 0.64, '#e8e0d2', { x: 0.42, y: 1.3 }),
    head: p => {
      p.box(0.4, 0.8, 0.38, '#9a8b7a', { x: 0.12, y: 0.25, rz: -0.35 })
        .box(0.6, 0.3, 0.3, '#a89a89', { x: 0.42, y: 0.62, rz: 0.3 })
        .box(0.12, 0.12, 0.32, '#3a3633', { x: 0.72, y: 0.52 });
      // Antlers: a beam up and back on each side with tines off it, paler than the coat.
      for (const side of [-1, 1]) {
        p.box(0.07, 0.95, 0.07, '#e2d6b8', { x: 0.2, y: 1.2, z: side * 0.2, rz: 0.3, rx: side * 0.35 });
        p.box(0.06, 0.4, 0.06, '#e2d6b8', { x: 0.3, y: 1.05, z: side * 0.3, rz: -0.6 });
        p.box(0.06, 0.35, 0.06, '#e2d6b8', { x: 0.12, y: 1.5, z: side * 0.36, rz: -0.4 });
      }
      return p;
    },
    leg: p => p.box(0.14, 1, 0.14, '#85776a', { y: -0.5 }),
    hip: 1,
    feet: [0.62, 0.2],
    neck: [0.8, 1.55],
    graze: 1,
    walk: 0.9,
    run: 4.5,
    shy: 14,
    frisky: 0.08,
  },
  // The mountains' own, which keep to their rocks rather than to a herd's patch (see alpinewild.js).
  ibex: {
    // A stocky wild goat, grey-brown with a paler belly, and long ridged horns sweeping back.
    body: p =>
      p
        .box(1.2, 0.58, 0.5, '#7d6c58', { y: 0.95 })
        .box(0.86, 0.16, 0.46, '#a8987f', { x: 0.05, y: 0.66 })
        .box(0.12, 0.16, 0.12, '#5a4c3e', { x: -0.64, y: 1.1, rz: 0.5 }),
    head: p => {
      p.box(0.36, 0.42, 0.28, '#7d6c58', { x: 0.1, y: 0.12, rz: -0.4 })
        .box(0.42, 0.24, 0.24, '#6e5e4b', { x: 0.34, y: 0.3, rz: -0.3 })
        .box(0.07, 0.16, 0.08, '#3e352c', { x: 0.42, y: 0.12 })
        .box(0.05, 0.05, 0.05, '#2a2420', { x: 0.42, y: 0.38, z: 0.12 })
        .box(0.05, 0.05, 0.05, '#2a2420', { x: 0.42, y: 0.38, z: -0.12 });
      for (const side of [-1, 1]) {
        p.box(0.09, 0.3, 0.09, '#8f7f66', { x: 0.24, y: 0.52, z: side * 0.07, rz: 0.25 })
          .box(0.08, 0.3, 0.08, '#8f7f66', { x: 0.12, y: 0.74, z: side * 0.09, rz: 0.85 })
          .box(0.07, 0.26, 0.07, '#8f7f66', { x: -0.08, y: 0.84, z: side * 0.11, rz: 1.5 });
      }
      return p;
    },
    leg: p => p.box(0.12, 0.62, 0.12, '#5a4c3e', { y: -0.31 }).box(0.14, 0.08, 0.16, '#2f2b26', { y: -0.6 }),
    hip: 0.66,
    feet: [0.44, 0.16],
    neck: [0.58, 1.1],
    graze: 0.9,
    walk: 0.8,
    run: 5,
    shy: 20,
    frisky: 0.04,
  },
  chamois: {
    // Slighter, dark brown in its winter coat, with a white face striped dark and short hooked horns.
    body: p =>
      p
        .box(0.95, 0.46, 0.36, '#4e3b2c', { y: 0.8 })
        .box(0.6, 0.12, 0.32, '#6a5444', { x: 0.05, y: 0.56 })
        .box(0.1, 0.12, 0.1, '#2a221c', { x: -0.5, y: 0.92, rz: 0.5 }),
    head: p => {
      p.box(0.26, 0.4, 0.22, '#4e3b2c', { x: 0.08, y: 0.12, rz: -0.35 })
        .box(0.34, 0.2, 0.2, '#e8e0d0', { x: 0.28, y: 0.3, rz: -0.25 })
        .box(0.3, 0.06, 0.205, '#2a221c', { x: 0.29, y: 0.3, rz: -0.25 });
      for (const side of [-1, 1]) {
        p.box(0.05, 0.2, 0.05, '#1f1a16', { x: 0.24, y: 0.48, z: side * 0.06 })
          .box(0.05, 0.1, 0.05, '#1f1a16', { x: 0.2, y: 0.6, z: side * 0.06, rz: 1.1 })
          .box(0.06, 0.12, 0.04, '#4e3b2c', { x: 0.14, y: 0.44, z: side * 0.11, rz: -0.3 });
      }
      return p;
    },
    leg: p => p.box(0.1, 0.56, 0.1, '#3a2c22', { y: -0.28 }).box(0.12, 0.07, 0.14, '#1f1a16', { y: -0.54 }),
    hip: 0.6,
    feet: [0.34, 0.12],
    neck: [0.46, 0.95],
    graze: 0.8,
    walk: 0.7,
    run: 4,
    shy: 18,
    frisky: 0.04,
  },
};

const BOAR_COATS = ['#7b6554', '#7b6554', '#6a5748', '#8c745d'];
const PIGLET_COATS = ['#b98f62', '#b98f62', '#a98055', '#c79f72'];

/**
 * The model of each kind: the file it is in, what of the model a kind goes `without`, and the
 * `coats` its animals come in, the commoner ones more than once. The `young` in a herd may have coats of
 * their own and go without more: a calf has no antlers yet. A kind's `hip` still says how tall
 * its animals stand; `tall` is how much taller than that, for a model shorter in the leg than the blocks.
 */
const MODELLED = {
  horse: { model: 'horse', coats: ['#8a5532', '#8a5532', '#6b4129', '#a5693c', '#3f2e24', '#b8ada0', '#c79a5e'] },
  pony: { model: 'horse', coats: ['#9a7a52', '#9a7a52', '#86643f', '#b39468'] },
  goat: { model: 'goat', coats: ['#e8e2d4', '#e8e2d4', '#d8c7a8', '#b79f80', '#8f8a82'] },
  pig: { model: 'pig', coats: ['#e9aaa0', '#e9aaa0', '#e2a094', '#edb9ad'] },
  sheep: { model: 'sheep', coats: [CREAM, CREAM, '#e6dcc2', '#f2ead4', '#d9cdb2'] },
  deer: { model: 'deer', young: { without: ['antlers'] } },
  hind: { model: 'deer', without: ['antlers'] },
  moose: { model: 'moose', tall: 1.04, young: { without: ['antlers'] } },
  reindeer: { model: 'caribou', tall: 1.1, young: { without: ['antlers'] } },
  boar: {
    model: 'boar',
    without: ['stripes'],
    coats: BOAR_COATS,
    young: { without: ['bristles', 'tusks'], coats: PIGLET_COATS },
  },
  piglet: { model: 'boar', without: ['bristles', 'tusks'], coats: PIGLET_COATS },
  mouflon: { model: 'mouflon', young: { without: ['horns'] } },
  ibex: { model: 'ibex', young: { without: ['horns'] } },
  chamois: { model: 'chamois' },
  camel: { model: 'camel', coats: ['#d0a873', '#d0a873', '#bd9160', '#dfc294'] },
  polarBear: { model: 'polarbear', tall: 1.1 },
  brownBear: { model: 'bear', tall: 1.14 },
  arcticFox: { model: 'arcticfox' },
  snowLeopard: { model: 'snowleopard' },
};

/**
 * `count` animals of the kind called `name` drawn from its model, the first `young` of them young, or null if there
 * is no model: its `kit` and `flock` (see animals.js), what the flock is to be told of each animal, in `drawn`, and
 * `size(scale)`, how much larger than its model an animal of that scale is.
 */
export function modelledHerd(scene, name, { count, young = 0, seed }) {
  const { model, tall = 1, without = [], coats, young: calf = {} } = MODELLED[name];
  // What only the grown ones or only the young go without is a spare part, which each of them has or hides.
  const lacking = [without, calf.without ?? without];
  const spare = young ? [...new Set(lacking.flat())].filter(part => !lacking.every(list => list.includes(part))) : [];
  const kit = animalKit(model, { without: without.filter(part => !spare.includes(part)), spare });
  if (!kit) return null;
  // Numbers of the herd's own for how its animals look and stand, which change nothing of where they go.
  const looks = createRandom(seed);
  const flock = createFlock(scene, kit, count, { seed: looks.state() });
  const drawn = Array.from({ length: count }, (_, i) => {
    const colours = i < young ? (calf.coats ?? coats) : coats;
    return {
      x: 0,
      z: 0,
      heading: 0,
      nod: 0,
      scale: 1,
      coat: colours && new THREE.Color(colours[Math.floor(looks() * colours.length)]),
      hide: lacking[i < young ? 1 : 0],
    };
  });
  return { kit, flock, drawn, size: scale => (scale * KINDS[name].hip * tall) / kit.reach };
}

/** Builds a herd's three instanced meshes from its kind's parts. */
function herdMeshes(scene, kind, herd) {
  // The whole of the herd's patch, up and down its slopes, so it isn't drawn while the patch is out of view.
  const patch = new THREE.Sphere(
    new THREE.Vector3(herd.x, terrainHeight(herd.x, herd.z), herd.z),
    herd.radius * 1.5 + 6,
  );
  const mesh = (build, n) => {
    const instanced = new THREE.InstancedMesh(
      build(new PartsBuilder({ bevel: ANIMAL_BEVEL })).geometry(),
      vertexColorMaterial,
      n,
    );
    instanced.castShadow = true;
    instanced.boundingSphere = patch;
    scene.add(instanced);
    return instanced;
  };
  return {
    bodies: mesh(kind.body, herd.count),
    heads: mesh(kind.head, herd.count),
    legs: mesh(kind.leg, herd.count * 4),
  };
}

function createHerd(scene, herd, random) {
  // A herd may have its own manner: how shy it is, how fast it goes.
  const kind = { ...KINDS[herd.kind], ...herd.manner };
  const seed = Math.round(herd.x * 7 + herd.z * 13) + herd.count;
  const modelled = modelledHerd(scene, herd.kind, { count: herd.count, young: herd.young, seed });
  const { kit, flock, drawn } = modelled ?? {};
  const meshes = flock ? {} : herdMeshes(scene, kind, herd);
  /** A random spot in the herd's patch, on dry ground. */
  const pasture = () => {
    for (let tries = 0; ; tries++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * herd.radius;
      const x = herd.x + Math.cos(a) * r;
      const z = herd.z + Math.sin(a) * r;
      if (tries > 20 || waterDepth(x, z) === 0) return { x, z };
    }
  };
  const animals = Array.from({ length: herd.count }, (_, i) => ({
    ...pasture(),
    heading: random() * Math.PI * 2,
    target: null,
    speed: 0,
    pace: 0,
    rest: random() * 8,
    stride: random() * 10,
    nod: kind.graze,
    scale: (i < (herd.young ?? 0) ? 0.6 : 0.9 + random() * 0.2) * (kind.size ?? 1),
  }));
  // How much larger than its model each one is: a model stands as tall as the kind does.
  if (modelled)
    animals.forEach((animal, i) => {
      Object.assign(animal, { size: modelled.size(animal.scale), held: 0 });
      drawn[i].scale = animal.size;
    });

  // One animal's pose is built on these, then copied into the instanced meshes.
  const root = new THREE.Object3D();
  const neck = new THREE.Object3D();
  neck.position.set(kind.neck[0], kind.neck[1], 0);
  const hips = [-1, 1].flatMap(x =>
    [-1, 1].map(z => {
      const hip = new THREE.Object3D();
      hip.position.set(x * kind.feet[0], kind.hip, z * kind.feet[1]);
      return hip;
    }),
  );
  root.add(neck, ...hips);

  /** A spot in the patch with room to stand, for the kinds that know how much they take up. */
  const clearSpot = animal => {
    let spot = pasture();
    if (!kit) return spot;
    for (let tries = 0; tries < 8; tries++) {
      const taken = animals.some(
        other =>
          other !== animal &&
          Math.hypot(other.x - spot.x, other.z - spot.z) < kit.span.fore * other.size + kit.span.side * animal.size,
      );
      if (!taken) break;
      spot = pasture();
    }
    return spot;
  };

  /** Sends an animal off towards a spot in its patch, walking or running. */
  function goTo(animal, spot, running) {
    animal.target = spot;
    animal.pace = running ? kind.run : kind.walk;
  }

  /** Runs from a point, as far as the patch allows. */
  function flee(animal, x, z) {
    const away = Math.atan2(animal.z - z, animal.x - x);
    const spot = { x: animal.x + Math.cos(away) * 18, z: animal.z + Math.sin(away) * 18 };
    const out = Math.hypot(spot.x - herd.x, spot.z - herd.z);
    if (out > herd.radius) {
      spot.x = herd.x + ((spot.x - herd.x) * herd.radius) / out;
      spot.z = herd.z + ((spot.z - herd.z) * herd.radius) / out;
    }
    goTo(animal, spot, true);
    animal.rest = 0;
  }

  /** Where the animals have been called to, if anywhere: they gather there to graze. */
  let lure = null;
  const luredSpot = () => {
    const a = random() * Math.PI * 2;
    const r = 1 + random() * 2.2;
    const x = lure.x + Math.cos(a) * r;
    const z = lure.z + Math.sin(a) * r;
    const out = Math.hypot(x - herd.x, z - herd.z);
    return out > herd.radius
      ? { x: herd.x + ((x - herd.x) * herd.radius) / out, z: herd.z + ((z - herd.z) * herd.radius) / out }
      : { x, z };
  };

  let time = 0;
  return {
    herd,
    kind,
    /** Calls the animals to a point (or lets them go back to wandering, with null). */
    callTo(point) {
      lure = point;
      if (!point) return;
      for (const animal of animals) {
        goTo(animal, luredSpot(), false);
        animal.rest = 0;
      }
    },
    hearHorn(x, z) {
      if (Math.hypot(herd.x - x, herd.z - z) > herd.radius + 40) return null;
      for (const animal of animals) flee(animal, x, z);
      return animals[0];
    },
    update(dt, player) {
      const near = Math.hypot(player.x - herd.x, player.z - herd.z) < DRAW_DISTANCE + herd.radius;
      for (const mesh of Object.values(meshes)) mesh.visible = near;
      if (!near) return flock?.hide();
      flock?.begin(player);
      time += dt;
      const moving = Math.abs(player.speed ?? 0) > 1;
      animals.forEach((animal, i) => {
        const car = Math.hypot(animal.x - player.x, animal.z - player.z);
        if (moving && car < kind.shy * animal.scale + 4 && animal.pace !== kind.run) flee(animal, player.x, player.z);
        if (animal.target) {
          const dx = animal.target.x - animal.x;
          const dz = animal.target.z - animal.z;
          const left = Math.hypot(dx, dz);
          if (left < 0.5) {
            animal.target = null;
            animal.rest = 4 + random() * 10;
          } else {
            const turn = angleDelta(animal.heading, Math.atan2(-dz, dx));
            animal.heading += turn * Math.min(1, dt * 3);
            const pace = Math.abs(turn) < 0.8 ? animal.pace * animal.scale ** 0.3 : 0;
            animal.speed += (Math.min(pace, left * 2) - animal.speed) * Math.min(1, dt * 3);
          }
        } else {
          animal.speed = Math.max(0, animal.speed - dt * 4);
          if ((animal.rest -= dt) <= 0)
            goTo(animal, lure ? luredSpot() : clearSpot(animal), !lure && random() < kind.frisky);
        }
        animal.x += Math.cos(animal.heading) * animal.speed * dt;
        animal.z -= Math.sin(animal.heading) * animal.speed * dt;
        // Keep a little apart from each other.
        for (let j = i + 1; j < animals.length; j++) {
          const other = animals[j];
          if (kit) {
            if (!giveWay(kit, animal, other, dt)) continue;
            animal.held += dt;
            other.held += dt;
            continue;
          }
          const dx = other.x - animal.x;
          const dz = other.z - animal.z;
          const gap = Math.hypot(dx, dz);
          const room = (animal.scale + other.scale) * kind.feet[0] * 1.4;
          if (gap > 0.01 && gap < room) {
            // Each steps back half the overlap, so the pair stay centred where they were.
            const push = ((room - gap) / gap) * 0.5;
            animal.x -= dx * push;
            animal.z -= dz * push;
            other.x += dx * push;
            other.z += dz * push;
          }
        }
        // And within their patch: for farm animals, that is inside the fence.
        const out = Math.hypot(animal.x - herd.x, animal.z - herd.z);
        if (out > herd.radius) {
          animal.x = herd.x + ((animal.x - herd.x) * herd.radius) / out;
          animal.z = herd.z + ((animal.z - herd.z) * herd.radius) / out;
        }

        // One that others have kept from getting where it was going stops where it is.
        if (animal.held > 1.5 && animal.target && animal.pace !== kind.run) {
          animal.target = null;
          animal.rest = 3 + (i % 4);
        }
        if (animal.held > 0) animal.held = Math.max(0, animal.target ? animal.held - dt * 0.4 : 0);

        // Grazing nods down to the grass; moving, or with a car close by, the head comes up.
        const watching = car < kind.shy * 2;
        const graze = kit ? kit.graze : kind.graze;
        const nod = animal.speed > 0.2 || watching ? -0.1 : graze + Math.sin(time * 0.9 + i) * 0.08;
        animal.nod += (nod - animal.nod) * Math.min(1, dt * 4);
        if (flock) {
          // The model takes its stride from the ground it covers and stands on its own feet.
          const { x, z, heading } = animal;
          flock.place(i, Object.assign(drawn[i], { x, z, heading, nod: animal.nod }), dt);
          return;
        }
        animal.stride += (animal.speed / (animal.scale * kind.hip)) * dt * 2.4;
        const swing = Math.min(0.6, animal.speed * 0.15);
        const bounce = animal.pace === kind.run ? Math.abs(Math.sin(animal.stride)) * 0.12 * animal.scale : 0;

        root.position.set(animal.x, terrainHeight(animal.x, animal.z) + bounce, animal.z);
        root.rotation.set(0, animal.heading, 0);
        root.scale.setScalar(animal.scale);
        neck.rotation.z = -animal.nod;
        hips.forEach(
          (hip, k) => (hip.rotation.z = Math.sin(animal.stride + (k === 0 || k === 3 ? 0 : Math.PI)) * swing),
        );
        root.updateMatrixWorld(true);
        meshes.bodies.setMatrixAt(i, root.matrixWorld);
        meshes.heads.setMatrixAt(i, neck.matrixWorld);
        hips.forEach((hip, k) => meshes.legs.setMatrixAt(i * 4 + k, hip.matrixWorld));
      });
      for (const mesh of Object.values(meshes)) mesh.instanceMatrix.needsUpdate = true;
      flock?.end();
    },
    getState: () => animals.map(({ x, z, speed, heading }) => ({ x, z, speed, heading })),
  };
}

export function createHerds(scene) {
  const random = createRandom(6113);
  const herds = HERDS.map(herd => createHerd(scene, herd, random));
  return {
    /** Herds near a honk run from it. Returns the sounds they make back, as { call, x, z } of one that made it. */
    hearHorn(x, z) {
      return herds.flatMap(herd => {
        const caller = herd.hearHorn(x, z);
        return caller && herd.kind.call ? [{ call: herd.kind.call, x: caller.x, z: caller.z }] : [];
      });
    },
    /** Calls the herds of `kind` that live within reach of a point to it, or sends them back to wandering with null. */
    callTo(kind, point, reach = 60) {
      for (const herd of herds) {
        if (herd.herd.kind !== kind) continue;
        if (!point) herd.callTo(null);
        else if (Math.hypot(herd.herd.x - point.x, herd.herd.z - point.z) < herd.herd.radius + reach)
          herd.callTo(point);
      }
    },
    update(dt, player) {
      for (const herd of herds) herd.update(dt, player);
    },
    getState: () => herds.map(herd => ({ kind: herd.herd.kind, animals: herd.getState() })),
  };
}
