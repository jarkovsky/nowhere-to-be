// The old mine: a timber-framed adit in a stone portal at the foot of a hill, boarded up a metre
// inside, with narrow-gauge rails coming out of it past two ore carts, a spoil heap, a small
// wooden headframe over a shaft, a tin-roofed shed and a lamp on a post. The ground rises behind
// the portal (see MINE.hill in layout.js), so the tunnel goes into the hillside.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { MINE } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { fileOf } from '../../vehicles/modelled.js';
import { PartsBuilder, smoothColorMaterial } from '../build.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { drawModel } from './onemodel.js';

const STONE = '#a29a86';
const STONE_DARK = '#8d8672';
const MOSS = '#7d8148';
const TIMBER = '#8a7050';
const TIMBER_DARK = '#4f3d2a';
const LINING = '#3a2d22';
const PLANK = '#8e7753';
const IRON = '#4a4743';
const RUST = '#8a4b30';
const OLD_PAINT = '#6a645b';
/** Narrow gauge: the rails are this far apart. */
const GAUGE = 0.62;
/** The tops of the rails are this high above the ground, and a cart's axles this far from its middle. */
const RAIL_TOP = 0.165;
const AXLE = 0.31;
/** How high the ore in a cart's tub starts from, above the rails. */
export const ORE_FOOT = 0.38;
/** The portal's wall stands this far in front of the hill, and the boards a metre inside the mouth. */
const MOUTH = -0.6;
const BOARDS = -1.6;

/**
 * The portal: a stone wall let into the hillside with a low opening in it, lined and framed with
 * timber, a dark passage behind, and rough boards nailed across it a metre in. Returns its obstacles.
 */
function portal(parts) {
  const frame = framer(MINE);
  const { at, local, rotation } = frame;
  const [depth, top, floor] = [3.6, 4.5, -1.2];
  const front = MOUTH;
  const centre = front - depth / 2;
  const [open, height] = [2.2, 2.9];
  // The wall either side of the opening, and over it.
  for (const side of [-1, 1]) {
    const x = side * (open / 2 + 1.15);
    parts.box(2.3, top - floor, depth, STONE, at(x, (top + floor) / 2, centre));
    // The wing walls run back into the hillside at an angle, lower than the portal.
    parts.box(
      1.2,
      3.4 - floor,
      3.2,
      STONE_DARK,
      at(side * 4.3, (3.4 + floor) / 2, front - 0.7, { ry: rotation - side * 0.55 }),
    );
  }
  parts.box(open + 4.6, top - (height + 0.35), depth, STONE, at(0, (top + height + 0.35) / 2, centre));
  // Rough boulders along the top and the foot of the wall, so it looks like part of the hill.
  const boulder = new THREE.IcosahedronGeometry(1, 0);
  const rock = createRandom(4559);
  for (let k = 0; k < 9; k++) {
    const x = -3.6 + k * 0.9 + (rock() - 0.5) * 0.4;
    const size = 0.45 + rock() * 0.35;
    parts.add(
      boulder,
      k % 2 ? STONE_DARK : STONE,
      at(x, top + 0.05 + size * 0.2, front - 0.7 - rock() * 2.2, {
        sx: size * 1.3,
        sy: size * 0.7,
        sz: size,
        ry: rock() * 3,
      }),
    );
  }
  // Grass and moss on the top of it.
  parts.box(open + 4.8, 0.14, depth + 0.1, MOSS, at(0, top + 0.07, centre));
  // The passage: timber lined, dark inside, with a black end.
  parts.box(0.08, height, depth - 0.2, LINING, at(-open / 2 + 0.04, height / 2, centre));
  parts.box(0.08, height, depth - 0.2, LINING, at(open / 2 - 0.04, height / 2, centre));
  parts.box(open - 0.16, 0.08, depth - 0.2, LINING, at(0, height - 0.04, centre));
  parts.box(open - 0.16, height - 0.08, 0.06, '#120f0d', at(0, (height - 0.08) / 2, front - depth + 0.25));
  // The frame in the mouth: two posts, a lintel and a cap board over it, a short brace each side.
  for (const side of [-1, 1]) {
    parts.box(0.34, height - 0.1, 0.34, TIMBER, at(side * (open / 2 - 0.1), (height - 0.1) / 2 - 0.0, front - 0.25));
    parts.beam(
      { ...local(side * (open / 2 - 0.3), front - 0.25), y: frame.at(0, 0, 0).y + height - 0.75 },
      { ...local(side * (open / 2 - 0.75), front - 0.25), y: frame.at(0, 0, 0).y + height - 0.12 },
      0.14,
      TIMBER,
    );
  }
  parts.box(open + 0.5, 0.34, 0.4, TIMBER, at(0, height + 0.05, front - 0.2));
  parts.box(open + 0.9, 0.1, 0.5, TIMBER_DARK, at(0, height + 0.27, front - 0.2));
  // Boards across the opening a metre inside it, nailed to the lining, no two the same.
  const random = createRandom(4561);
  for (let k = 0; k < 6; k++) {
    const y = 0.28 + k * 0.45;
    parts.box(open - 0.16, 0.26, 0.07, PLANK, at(0, y, BOARDS, { ry: rotation, rz: (random() - 0.5) * 0.05 }));
  }
  parts.beam(
    { ...local(-0.9, BOARDS - 0.07), y: frame.at(0, 0, 0).y + 0.3 },
    { ...local(0.9, BOARDS - 0.07), y: frame.at(0, 0, 0).y + 2.5 },
    0.12,
    TIMBER_DARK,
    0.1,
  );
  // The stone and the timber and the boards: nothing gets in.
  return [
    { ...local(0, (front + BOARDS) / 2 - 0.3), halfX: open / 2 + 0.6, halfZ: 1.3, rotation, radius: 0 },
    { ...local(0, centre), halfX: open / 2 + 2.3, halfZ: depth / 2, rotation, radius: 0 },
    ...[-1, 1].map(side => ({
      ...local(side * 4.3, front - 0.7),
      halfX: 0.7,
      halfZ: 1.7,
      rotation: rotation - side * 0.55,
      radius: 0,
    })),
  ];
}

/**
 * Ore carts from their model, all in one mesh, each { at, color, loaded }: `at` puts it
 * where it stands, its tub is painted `color`, and only a `loaded` one has its heap of ore.
 */
function modelledCarts(carts) {
  return drawModel(fileOf('orecart'), {
    // Bare iron and flaking paint: nothing on them shines.
    material: smoothColorMaterial,
    each: carts.map(({ at, color, loaded }) => ({
      at,
      skip: node => !loaded && /\bload$/.test(node.name),
      paint: node => (/\bpainted\b/.test(node.name) ? color : null),
    })),
  });
}

/** A lone cart's nodes, as many as there are but for its ore, or its ore alone. */
const cartNodes = (found, ore) => found.parts.filter(node => /\bload$/.test(node.name) === ore);

/**
 * Adds an ore cart from its model to `parts`, to become one mesh with whatever else is there: standing with
 * its wheels on the rails at the place `at`, its tub painted `color`, and heaped with ore if it is `loaded`.
 */
export function addCart(parts, at, { color = RUST, loaded = false } = {}) {
  const found = fileOf('orecart');
  const { x = 0, y = 0, z = 0, ry = 0 } = at;
  const place = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  for (const node of [...cartNodes(found, false), ...(loaded ? cartNodes(found, true) : [])]) {
    const paint = /\bpainted\b/.test(node.name) ? color : null;
    parts.add(node.geometry, paint, place.clone().multiply(node.modelMatrix));
  }
}

/** The ore alone out of the cart's model, added to `parts` with the floor of its tub at height 0. */
export function addOre(parts) {
  const found = fileOf('orecart');
  const down = new THREE.Matrix4().makeTranslation(0, -ORE_FOOT, 0);
  for (const node of cartNodes(found, true)) parts.add(node.geometry, null, down.clone().multiply(node.modelMatrix));
}

/** Where a cart stands `z` metres along the rails: level across, and tipped as the rails run under its two axles. */
function onRails(at, z, rotation) {
  const [behind, ahead] = [at(0, z - AXLE), at(0, z + AXLE)];
  return new THREE.Matrix4().compose(
    new THREE.Vector3((behind.x + ahead.x) / 2, (behind.y + ahead.y) / 2 + RAIL_TOP, (behind.z + ahead.z) / 2),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(behind.y - ahead.y, 2 * AXLE), rotation, 0, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
}

/** The rails out of the mouth, on sleepers, ending at a timber buffer. */
function rails(scene, parts, obstacles) {
  const { local, rotation } = framer(MINE);
  const at = (lx, lz) => {
    const p = local(lx, lz);
    return { ...p, y: terrainHeight(p.x, p.z) };
  };
  const [from, to] = [BOARDS + 0.3, MINE.railLength];
  for (let z = from; z < to - 0.01; z += 1) {
    const next = Math.min(z + 1, to);
    for (const x of [-GAUGE / 2, GAUGE / 2]) {
      const [a, b] = [at(x, z), at(x, next)];
      parts.beam({ ...a, y: a.y + 0.13 }, { ...b, y: b.y + 0.13 }, 0.07, IRON, 0.07);
    }
  }
  for (let z = from + 0.2; z < to; z += 0.75) {
    const p = at(0, z);
    parts.box(1.0, 0.08, 0.16, TIMBER_DARK, { x: p.x, y: p.y + 0.04, z: p.z, ry: rotation });
  }
  // The buffer: a sleeper across the end on two stakes.
  const end = at(0, to + 0.2);
  parts.box(1.3, 0.3, 0.22, TIMBER, { x: end.x, y: end.y + 0.3, z: end.z, ry: rotation });
  for (const side of [-0.5, 0.5]) {
    const p = at(side, to + 0.2);
    parts.box(0.14, 0.5, 0.14, TIMBER_DARK, { x: p.x, y: p.y + 0.25, z: p.z, ry: rotation });
  }
  obstacles.push({ ...local(0, to + 0.2), halfX: 0.7, halfZ: 0.15, rotation, radius: 0 });
  const carts = MINE.carts.map((z, i) => ({ z, color: i ? OLD_PAINT : RUST, loaded: i === 0 }));
  // Its place is where the carts are: by that it is known how far off they are.
  const { x, y, z: middle } = at(0, (MINE.carts[0] + MINE.carts[1]) / 2);
  const nearer = new THREE.Matrix4().makeTranslation(-x, -y, -middle);
  const drawn = modelledCarts(carts.map(cart => ({ ...cart, at: onRails(at, cart.z, rotation).premultiply(nearer) })));
  drawn.position.set(x, y, middle);
  scene.add(drawn);
  for (const { z } of carts) obstacles.push({ ...local(0, z), halfX: 0.62, halfZ: 0.85, rotation, radius: 0 });
}

/** The spoil heap: rubble tipped out of the carts, rough grey stone in a low cone. */
function spoilHeap(parts, obstacles) {
  const random = createRandom(4567);
  const { x, z, radius } = MINE.spoil;
  const rubble = new THREE.IcosahedronGeometry(1, 0);
  const shades = ['#8c877b', '#7b7569', '#9a9283', '#6f6a60', '#a39a86'];
  const ground = terrainHeight(x, z);
  // Three mounds, each smaller than the last and sunk into the one below it, with the foot
  // sunk well into the ground, which slopes under it.
  for (const [across, up, high, shade] of [
    [1, -0.3, 1.7, 1],
    [0.66, 0.5, 1.5, 3],
    [0.38, 1.2, 1.3, 0],
  ]) {
    parts.add(rubble, shades[shade], {
      x,
      y: ground + up,
      z,
      sx: radius * across,
      sy: high,
      sz: radius * across * 0.9,
      ry: 0.4 + up,
    });
  }
  // Lumps of rock half buried in the sides of it.
  for (let k = 0; k < 14; k++) {
    const a = random() * Math.PI * 2;
    const r = (0.25 + random() * 0.55) * radius;
    const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    const size = 0.5 + random() * 0.7;
    // On the surface of the mounds at that distance.
    const surface = Math.max(0.2, 2.3 * Math.sqrt(Math.max(0, 1 - (r / (radius * 0.95)) ** 2)) - 0.8);
    parts.add(rubble, shades[Math.floor(random() * shades.length)], {
      x: px,
      y: ground + surface - size * 0.1,
      z: pz,
      sx: size * 1.2,
      sy: size * 0.65,
      sz: size,
      ry: random() * 3,
      rx: random() * 0.4,
    });
  }
  obstacles.push({ x, z, radius: radius - 0.8 });
}

/** The headframe over the shaft: a four-legged tower with a sheave wheel at its top and a rope down to a boarded collar. */
function headframe(parts, obstacles) {
  const frame = framer(MINE.headframe);
  building('oldmine').add(parts, frame.at(0, 0, 0), ['tower']);
  obstacles.push({ ...frame.local(0, 0), halfX: 1.55, halfZ: 1.4, rotation: frame.rotation, radius: 0 });
}

/** The shed by the rails, and the walls of it. */
function shed(parts, obstacles) {
  const { at, local, rotation } = framer(MINE.shed);
  building('oldmine').add(parts, at(0, 0, 0), ['hut']);
  obstacles.push({ ...local(0, 0), halfX: 1.6, halfZ: 2.2, rotation, radius: 0, tall: 3 });
}

/** A lamp on a post by the rails, with a bracket arm and a lantern hanging from it. */
function lamp(parts, obstacles) {
  const { x, z } = MINE.lamp;
  const y = terrainHeight(x, z);
  parts.box(0.14, 2.7, 0.14, TIMBER, { x, y: y + 1.25, z, ry: MINE.rotation });
  const frame = framer({ x, z, rotation: MINE.rotation }, y);
  // The arm reaches out over the rails, to local -X.
  parts.box(0.8, 0.1, 0.1, TIMBER, frame.at(-0.35, 2.55, 0));
  parts.beam({ ...frame.local(0, 0), y: y + 2.0 }, { ...frame.local(-0.6, 0), y: y + 2.5 }, 0.07, TIMBER_DARK);
  parts.box(0.26, 0.34, 0.26, '#f1d98e', frame.at(-0.65, 2.3, 0));
  parts.box(0.34, 0.07, 0.34, IRON, frame.at(-0.65, 2.52, 0));
  parts.box(0.3, 0.05, 0.3, IRON, frame.at(-0.65, 2.1, 0));
  obstacles.push({ x, z, radius: 0.3 });
}

/** A few barrels and crates by the shed, and a pick leaning on its wall. */
function oddments(parts, obstacles) {
  const { local, rotation } = framer(MINE.shed);
  const at = (lx, lz) => {
    const p = local(lx, lz);
    return { ...p, y: terrainHeight(p.x, p.z) };
  };
  for (const [lx, lz] of [
    [-0.7, 3.0],
    [0.15, 3.15],
  ]) {
    const p = at(lx, lz);
    parts.add(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 10), '#6b5638', { x: p.x, y: p.y + 0.45, z: p.z });
    for (const y of [0.2, 0.7]) {
      parts.add(new THREE.CylinderGeometry(0.355, 0.355, 0.06, 10), IRON, { x: p.x, y: p.y + y, z: p.z });
    }
    obstacles.push({ x: p.x, z: p.z, radius: 0.4 });
  }
  const crate = at(-2.0, 1.4);
  parts.box(0.8, 0.6, 0.8, PLANK, { x: crate.x, y: crate.y + 0.3, z: crate.z, ry: rotation + 0.3 });
  obstacles.push({ x: crate.x, z: crate.z, radius: 0.6 });
  // The pick: a handle leaning against the shed's front wall, its iron head across the top.
  const [foot, top] = [at(1.3, 2.7), at(1.3, 2.09)];
  parts.beam({ ...foot, y: foot.y - 0.02 }, { ...top, y: top.y + 1.5 }, 0.05, TIMBER);
  parts.box(0.55, 0.07, 0.07, IRON, { x: top.x, y: top.y + 1.55, z: top.z, ry: rotation });
}

/** An ore cart on its own at the origin, for the viewer. */
export function oreCartModel(loaded) {
  return modelledCarts([{ color: RUST, loaded }]);
}

export function buildMine(scene, obstacles) {
  const parts = new PartsBuilder();
  obstacles.push(...portal(parts));
  rails(scene, parts, obstacles);
  spoilHeap(parts, obstacles);
  headframe(parts, obstacles);
  shed(parts, obstacles);
  lamp(parts, obstacles);
  oddments(parts, obstacles);
  scene.add(parts.mesh());
}
