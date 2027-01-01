// The old mine: a stone mouth at the foot of a hill, boarded up a metre inside, with narrow-gauge rails
// coming out of it past two ore carts, a spoil heap, a small wooden headframe over a shaft, a tin-roofed
// hut and a lantern on a post. All of it is modelled (see adit.py, oldmine.py and orecart.py in models/):
// where the models can't be had there is nothing of it to see. The ground rises behind the mouth (see
// MINE.hill in layout.js), so the tunnel goes into the hillside.
import * as THREE from 'three';
import { MINE } from '../layout.js';
import { runToEnd } from '../../core/slices.js';
import { terrainHeight } from '../terrain.js';
import { fileOf } from '../../vehicles/modelled.js';
import { PartsBuilder, smoothColorMaterial } from '../build.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { drawModel } from './onemodel.js';
import { setDown } from './setdown.js';

/** What the tubs of the carts are painted: rust, and what is left of an old coat. */
const RUST = '#8a4b30';
const OLD_PAINT = '#6a645b';

/** The tops of the rails are this high above the ground, and a cart's axles this far from its middle. */
const RAIL_TOP = 0.165;
const AXLE = 0.31;
/** How high the ore in a cart's tub starts from, above the rails. */
export const ORE_FOOT = 0.38;
/** A piece of the rails is this long, and they begin this far inside the mouth, just before the boards (see adit.py). */
const PIECE = 16.3 / 11;
const INSIDE = -1.3;

/** The mouth in its wall, with a wing to either side that runs back into the hill. Returns its obstacles. */
function portal(parts, adit) {
  const { at, local, rotation } = framer(MINE);
  adit?.add(parts, at(0, 0, 0), ['mouth']);
  // The stone and the boards: nothing gets in.
  return [
    { ...local(0, -1.4), halfX: 1.7, halfZ: 1.3, rotation, radius: 0 },
    { ...local(0, -2.4), halfX: 3.4, halfZ: 1.8, rotation, radius: 0 },
    // Each wing, and the bank in the corner behind it.
    ...[-1, 1].flatMap(side => [
      {
        ...local(side * 4.17, -2.35),
        halfX: 0.75,
        halfZ: 1.76,
        rotation: rotation - (side * Math.PI) / 4,
        radius: 0,
      },
      { ...local(side * 4.15, -3.2), halfX: 0.8, halfZ: 0.85, rotation, radius: 0 },
    ]),
  ];
}

/**
 * Ore carts from their model, `found`, all in one mesh, each { at, color, loaded }: `at` puts it
 * where it stands, its tub is painted `color`, and only a `loaded` one has its heap of ore.
 */
function modelledCarts(found, carts) {
  return drawModel(found, {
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
 * Says whether there was a model to be had.
 */
export function addCart(parts, at, { color = RUST, loaded = false } = {}) {
  const found = fileOf('orecart');
  if (!found) return false;
  const { x = 0, y = 0, z = 0, ry = 0 } = at;
  const place = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  for (const node of [...cartNodes(found, false), ...(loaded ? cartNodes(found, true) : [])]) {
    const paint = /\bpainted\b/.test(node.name) ? color : null;
    parts.add(node.geometry, paint, place.clone().multiply(node.modelMatrix));
  }
  return true;
}

/** The ore alone out of the cart's model, added to `parts` with the floor of its tub at height 0; or false. */
export function addOre(parts) {
  const found = fileOf('orecart');
  if (!found) return false;
  const down = new THREE.Matrix4().makeTranslation(0, -ORE_FOOT, 0);
  for (const node of cartNodes(found, true)) parts.add(node.geometry, null, down.clone().multiply(node.modelMatrix));
  return true;
}

/** What stands on the rails from `behind` to `ahead`, two places on them: level across, and tipped as they run. */
const tipped = (behind, ahead, rotation) =>
  new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      Math.atan2(behind.y - ahead.y, Math.hypot(ahead.x - behind.x, ahead.z - behind.z)),
      rotation,
      0,
      'YXZ',
    ),
  );

/** Where a cart stands `z` metres along the rails, on its two axles. */
function onRails(at, z, rotation) {
  const [behind, ahead] = [at(0, z - AXLE), at(0, z + AXLE)];
  return new THREE.Matrix4().compose(
    new THREE.Vector3((behind.x + ahead.x) / 2, (behind.y + ahead.y) / 2 + RAIL_TOP, (behind.z + ahead.z) / 2),
    tipped(behind, ahead, rotation),
    new THREE.Vector3(1, 1, 1),
  );
}

/** Where a piece of the rails lies that begins `z` metres along them, from there to where the next begins. */
function along(at, z, rotation) {
  const [from, to] = [at(0, z), at(0, z + PIECE)];
  const reach = Math.hypot(PIECE, to.y - from.y) / PIECE;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(from.x, from.y, from.z),
    tipped(from, to, rotation),
    new THREE.Vector3(1, 1, reach),
  );
}

/** The rails out of the mouth, a piece after another as the ground falls, as far as what stops the carts at their end. */
function rails(scene, parts, obstacles, adit) {
  const { local, rotation } = framer(MINE);
  const at = (lx, lz) => {
    const p = local(lx, lz);
    return { ...p, y: terrainHeight(p.x, p.z) };
  };
  for (let z = INSIDE; adit && z < MINE.railLength - 0.01; z += PIECE)
    setDown(parts, adit, along(at, z, rotation), ['track']);
  const end = at(0, MINE.railLength + 0.32);
  adit?.add(parts, { ...end, ry: rotation }, ['buffer']);
  obstacles.push({ ...local(0, MINE.railLength + 0.25), halfX: 0.75, halfZ: 0.25, rotation, radius: 0 });
  const found = fileOf('orecart');
  const carts = MINE.carts.map((z, i) => ({ z, color: i ? OLD_PAINT : RUST, loaded: i === 0 }));
  if (found) {
    // Its place is where the carts are: by that it is known how far off they are.
    const { x, y, z } = at(0, (MINE.carts[0] + MINE.carts[1]) / 2);
    const nearer = new THREE.Matrix4().makeTranslation(-x, -y, -z);
    const drawn = modelledCarts(
      found,
      carts.map(cart => ({ ...cart, at: onRails(at, cart.z, rotation).premultiply(nearer) })),
    );
    drawn.position.set(x, y, z);
    scene.add(drawn);
  }
  carts.forEach(({ z }) => {
    obstacles.push({ ...local(0, z), halfX: 0.62, halfZ: 0.85, rotation, radius: 0 });
  });
}

/** The spoil heap: rock tipped out of the carts. */
function spoilHeap(parts, obstacles, adit) {
  const { x, z, radius } = MINE.spoil;
  adit?.add(parts, { x, y: terrainHeight(x, z), z, ry: MINE.rotation }, ['spoil']);
  obstacles.push({ x, z, radius: radius - 0.1 });
}

/** The headframe over the shaft: a four-legged tower with a sheave wheel at its top and a rope down to a boarded collar. */
function headframe(parts, obstacles) {
  const frame = framer(MINE.headframe);
  building('oldmine')?.add(parts, frame.at(0, 0, 0), ['tower']);
  obstacles.push({ ...frame.local(0, 0), halfX: 1.55, halfZ: 1.4, rotation: frame.rotation, radius: 0 });
}

/** The hut of boards under a tin roof, a third of a metre to spare round its walls. */
function shed(parts, obstacles) {
  const { at, local, rotation } = framer(MINE.shed);
  building('oldmine')?.add(parts, at(0, 0, 0), ['hut']);
  obstacles.push({ ...local(0, 0), halfX: 1.6, halfZ: 2.2, rotation, radius: 0, tall: 3.0 });
}

/** A lantern on a post by the rails, its arm out over them. */
function lamp(parts, obstacles) {
  const { x, z } = MINE.lamp;
  building('lamppost')?.add(parts, { x, y: terrainHeight(x, z), z, ry: MINE.rotation + Math.PI });
  obstacles.push({ x, z, radius: 0.3 });
}

/** Two barrels and a crate by the hut, and a pick leaning on its front wall. */
function oddments(parts, obstacles, adit) {
  const { local, rotation } = framer(MINE.shed);
  const at = (lx, lz, turned = 0) => {
    const p = local(lx, lz);
    return { ...p, y: terrainHeight(p.x, p.z), ry: rotation + turned };
  };
  for (const [lx, lz, turned] of [
    [-0.7, 3.0, 0.4],
    [0.15, 3.15, 2.1],
  ]) {
    const p = at(lx, lz, turned);
    adit?.add(parts, p, ['barrel']);
    obstacles.push({ x: p.x, z: p.z, radius: 0.4 });
  }
  const crate = at(-2.0, 1.4, 1.3);
  building('packingcrate')?.add(parts, crate);
  obstacles.push({ x: crate.x, z: crate.z, radius: 0.6 });
  adit?.add(parts, at(1.3, 2.14), ['pick']);
}

/** An ore cart on its own at the origin, for the viewer. */
export function oreCartModel(loaded) {
  const found = fileOf('orecart');
  return found ? modelledCarts(found, [{ color: RUST, loaded }]) : new THREE.Group();
}

export const buildMine = (scene, obstacles) => runToEnd(mineSlices(scene, obstacles));

/** Builds the mine, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* mineSlices(scene, obstacles) {
  const parts = new PartsBuilder();
  const adit = building('adit');
  obstacles.push(...portal(parts, adit));
  yield 'mouth';
  rails(scene, parts, obstacles, adit);
  yield 'rails';
  spoilHeap(parts, obstacles, adit);
  yield 'spoil';
  headframe(parts, obstacles);
  shed(parts, obstacles);
  lamp(parts, obstacles);
  oddments(parts, obstacles, adit);
  yield 'hut';
  if (!parts.isEmpty) scene.add(yield* parts.meshSlices());
}
