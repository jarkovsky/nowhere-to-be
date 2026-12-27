// The island's car ferry, from the harbour to the island (it sails as the fjord's does, see
// world/ferry.js): shorter and taller than the fjord's, with high white sides round an open car
// deck, a bow visor at its front end that lifts clear before the ramp under it comes down, a ramp
// at its back, a wheelhouse up on one side and a funnel on the other.
import * as THREE from 'three';
import { ISLAND_HULL, LANES, RAMP } from '../core/ferry.js';
import { PartsBuilder } from './build.js';
import { canvasTexture } from './landmarks/signs.js';
import { laneMarks, modelledShip, railing } from './ships.js';

const WHITE = '#f1ede2';
const HULL_PAINT = '#a8402f';
const BAND = '#2d4f6e';
const GLASS = '#3d5459';
const DECK = '#6f746f';
const STEEL = '#5e676b';
const YELLOW = '#e0b43a';
const BLACK = '#24282a';

/**
 * The ferry, in its own frame (front to -Z), as ferryModel's: { root, ramps, flag, visor, blocks },
 * the bow visor's block (`visor`) only there while it is shut; lifted, it lies over the bow like a
 * roof, and the block with `under` (the height of its underside) is that roof. `work`,
 * where it has one, lights its windows at night.
 */
export function islandFerryModel() {
  const { halfLength: L, halfBeam: B, lanes, deck } = ISLAND_HULL;
  const side = (lanes + B) / 2;
  const wide = B - lanes;
  const casing = 2 * L - 4;
  /** Where the wheelhouse stands, out from the middle. */
  const wx = side + 0.3;
  const { root, ramps, visor, mast, work } = modelledFerry() ?? codeBuiltFerry(wx);
  // A flag on the wheelhouse mast: blue with a red cross edged in white.
  const flag = new THREE.Group();
  flag.position.set(...mast);
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.65),
    new THREE.MeshLambertMaterial({ map: flagTexture(), side: THREE.DoubleSide }),
  );
  cloth.position.x = 0.45;
  flag.add(cloth);
  root.add(flag);
  const blocks = [
    ...[-1, 1].flatMap(sx => [
      { x: sx * side, z: 0, halfX: wide / 2, halfZ: L, top: deck + 1.1 },
      { x: sx * side, z: 0, halfX: wide / 2, halfZ: casing / 2, top: deck + 4.55 },
      { x: sx * 5.6, z: -L + 1.6, halfX: 0.6, halfZ: 1.6, top: deck + 5.2 },
    ]),
    { x: wx, z: -2, halfX: 1.7, halfZ: 4, top: deck + 7.8 },
    { x: -side, z: 3, halfX: 0.7, halfZ: 1.25, top: deck + 7.05 },
    { x: 0, z: -L - 0.85, halfX: 5.3, halfZ: 0.85, top: deck + 5.1, visor: true },
    { x: 0, z: -L - 3, halfX: 5.4, halfZ: 3, under: deck + 4.4 },
    ...[-1, 1].map((end, ramp) => ({ x: 0, z: end * (L + 0.4), halfX: lanes, halfZ: 0.45, top: deck + 2.5, ramp })),
  ];
  return { root, ramps, flag, visor, blocks, work };
}

/** The ferry from its model (see models/islandferry.py), with its railings and the marks on its deck, or null if there is none. */
function modelledFerry() {
  const { halfLength: L, halfBeam: B, lanes, deck } = ISLAND_HULL;
  const ship = modelledShip('islandferry', parts => {
    laneMarks(parts, [(LANES[0] + LANES[1]) / 2, (LANES[1] + LANES[2]) / 2], L, deck);
    // Along both edges of the decks on top of the sides, round the lifeboat and up to the cabins under the bridge.
    const rail = points => railing(parts, points.map(([x, z]) => ({ x, y: deck + 3.58, z })), { height: 0.95 }); // prettier-ignore
    const [inner, outer] = [lanes + 0.1, B - 0.12];
    rail([[inner, 2], [inner, 13], [outer, 12.8], [outer, 2]]); // prettier-ignore
    rail([[inner, -5.9], [inner, -10.3]]); // prettier-ignore
    rail([[outer - 0.05, -5.9], [outer - 0.2, -10.3]]); // prettier-ignore
    rail([[-inner, -10.3], [-inner, 13], [-outer, 12.8], [-outer, 11.4]]); // prettier-ignore
    rail([[-outer, 6.4], [-outer, -5.9], [0.2 - outer, -10.3]]); // prettier-ignore
    for (const x of [-1, 1]) {
      const ring = new THREE.TorusGeometry(0.32, 0.08, 7, 16);
      parts.add(ring, '#e2632e', { x: x * (lanes - 0.06), y: deck + 1.2, z: -0.7, ry: Math.PI / 2 });
    }
  });
  if (!ship) return null;
  const ramps = [-1, 1].map(end => {
    const pivot = new THREE.Group();
    pivot.position.set(0, deck, end * L);
    const plate = ship.part('ramp');
    if (end > 0) plate.rotation.y = Math.PI;
    pivot.add(plate);
    return pivot;
  });
  const visor = new THREE.Group();
  visor.position.copy(ship.at('visor'));
  visor.add(ship.part('visor'));
  ship.root.add(...ramps, visor);
  return { root: ship.root, ramps, visor, mast: [6.13, 10.0, 0.05], work: (ferry, rest, night) => ship.light(night) };
}

/** The same built from boxes, for when the file of models could not be had: `wx` is how far out its wheelhouse stands. */
function codeBuiltFerry(wx) {
  const root = new THREE.Group();
  const parts = new PartsBuilder();
  const { halfLength: L, halfBeam: B, lanes, deck } = ISLAND_HULL;
  // The hull, its bow carried on under the visor, a dark band along the waterline.
  parts.box(2 * B, 1.7, 2 * L, HULL_PAINT, { y: -0.3 });
  parts.box(2 * B - 1.2, 1.2, 1.7, HULL_PAINT, { y: -0.2, z: -L - 0.7 });
  parts.box(2 * B + 0.04, 0.22, 2 * L + 0.04, BLACK, { y: -0.95 });
  parts.box(2 * B + 0.04, 0.14, 2 * L + 0.04, WHITE, { y: 0.62 });
  parts.box(2 * lanes, 0.06, 2 * L, DECK, { y: deck - 0.03 });
  for (const x of [(LANES[0] + LANES[1]) / 2, (LANES[1] + LANES[2]) / 2]) {
    for (let z = -L + 1.5; z < L - 1; z += 3) parts.box(0.14, 0.02, 1.6, WHITE, { x, y: deck + 0.005, z });
  }
  const side = (lanes + B) / 2;
  const wide = B - lanes;
  const casing = 2 * L - 4;
  for (const sx of [-1, 1]) {
    // High sides along the deck, two rows of round windows out, a blue band and a rail on top.
    parts.box(wide, 3.6, casing, WHITE, { x: sx * side, y: deck + 1.8 });
    parts.box(wide + 0.04, 0.3, casing + 0.04, BAND, { x: sx * side, y: deck + 0.5 });
    for (const y of [deck + 1.5, deck + 2.7]) {
      for (let z = -casing / 2 + 2; z <= casing / 2 - 2; z += 2.2) {
        parts.add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 8), GLASS, {
          x: sx * (B + 0.02),
          y,
          z,
          rz: Math.PI / 2,
        });
      }
    }
    for (const ez of [-1, 1]) parts.box(wide, 1.1, 2, WHITE, { x: sx * side, y: deck + 0.55, z: ez * (L - 1) });
    for (const x of [lanes + 0.05, B - 0.05]) parts.box(0.06, 0.06, casing, WHITE, { x: sx * x, y: deck + 4.5 });
    for (let z = -casing / 2 + 1.5; z <= casing / 2 - 1.5; z += 2.5) {
      for (const x of [lanes + 0.05, B - 0.05]) parts.box(0.06, 0.9, 0.06, WHITE, { x: sx * x, y: deck + 4.05, z });
    }
    for (const z of [-8, 4]) {
      parts.add(new THREE.TorusGeometry(0.32, 0.09, 6, 12), '#e2632e', {
        x: sx * (B + 0.1),
        y: deck + 0.95,
        z,
        ry: Math.PI / 2,
      });
    }
    // The visor's hinges: a post on the end of each side, and an arm out from it over the bow.
    parts.box(0.5, 1.6, 0.5, WHITE, { x: sx * side, y: deck + 4.4, z: -L + 2.3 });
    parts.box(0.8, 0.4, 2.9, WHITE, { x: sx * 5.5, y: deck + 5, z: -L + 1.05 });
    // A liferaft canister on each side, up on the deck over the casing.
    parts.add(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 10), WHITE, {
      x: sx * side,
      y: deck + 3.95,
      z: 9,
      rx: Math.PI / 2,
    });
  }
  // The wheelhouse, two storeys up on one side, its windows all round and wings out over the side.
  parts.box(2.2, 2.2, 8, WHITE, { x: wx, y: deck + 4.7, z: -2 });
  parts.box(2.4, 1.8, 6, WHITE, { x: wx, y: deck + 6.7, z: -2 });
  parts.box(2.44, 0.75, 6.04, GLASS, { x: wx, y: deck + 7.0, z: -2 });
  parts.box(3.4, 0.16, 6.6, BAND, { x: wx, y: deck + 7.68 });
  parts.box(0.12, 2.2, 0.12, WHITE, { x: wx, y: deck + 8.8, z: -2 });
  parts.box(1, 0.08, 0.08, WHITE, { x: wx, y: deck + 9.4, z: -2 });
  // The funnel on the other side: yellow with a black top.
  parts.box(1.3, 3, 2.4, YELLOW, { x: -side, y: deck + 5.1, z: 3 });
  parts.box(1.34, 0.5, 2.44, BLACK, { x: -side, y: deck + 6.8, z: 3 });
  root.add(parts.mesh());

  // The ramps, as the fjord's ferry's: the front one under the visor, the back one at the stern.
  const ramps = [-1, 1].map(end => {
    const plate = new PartsBuilder();
    plate.box(2 * lanes, 0.22, RAMP, STEEL, { y: -0.11, z: (end * RAMP) / 2 });
    for (const x of [-lanes + 0.1, lanes - 0.1])
      plate.box(0.2, 0.24, RAMP, YELLOW, { x, y: -0.1, z: (end * RAMP) / 2 });
    for (let k = 1; k < 5; k++) plate.box(2 * lanes - 0.4, 0.04, 0.08, '#4f575b', { y: 0.01, z: (end * RAMP * k) / 5 });
    const pivot = new THREE.Group();
    pivot.position.set(0, deck, end * L);
    pivot.add(plate.mesh());
    root.add(pivot);
    return pivot;
  });

  // The bow visor: a shell over the front ramp, hinged at its top, lifting forward and up.
  // It reaches down to the bow under it when shut.
  const shell = new PartsBuilder();
  const span = 10.6;
  const drop = deck + 5 - 0.4;
  shell.box(span, drop, 0.24, HULL_PAINT, { y: -drop / 2, z: -1.5 });
  shell.box(span - 0.1, 1.16, 0.3, WHITE, { y: -0.62, z: -1.55 });
  shell.box(span - 0.2, 0.24, 1.4, WHITE, { y: -0.14, z: -0.8 });
  for (const sx of [-1, 1])
    shell.box(0.16, drop, 1.5, HULL_PAINT, { x: sx * (span / 2 - 0.08), y: -drop / 2, z: -0.8 });
  const visor = new THREE.Group();
  visor.position.set(0, deck + 5, -L);
  visor.add(shell.mesh());
  root.add(visor);

  return { root, ramps, visor, mast: [wx + 0.06, deck + 9.55, -2] };
}

/** A blue field with a red cross edged in white. */
function flagTexture() {
  return canvasTexture(72, 52, ctx => {
    ctx.fillStyle = '#02529c';
    ctx.fillRect(0, 0, 72, 52);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, 0, 14, 52);
    ctx.fillRect(0, 19, 72, 14);
    ctx.fillStyle = '#dc1e35';
    ctx.fillRect(21, 0, 8, 52);
    ctx.fillRect(0, 22, 72, 8);
  });
}
