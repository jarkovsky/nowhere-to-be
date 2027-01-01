// The island's car ferry, from the harbour to the island (it sails as the fjord's does, see
// world/ferry.js): shorter and taller than the fjord's, with high white sides round an open car
// deck, a bow visor at its front end that lifts clear before the ramp under it comes down, a ramp
// at its back, a wheelhouse up on one side and a funnel on the other.
import * as THREE from 'three';
import { ISLAND_HULL, LANES } from '../core/ferry.js';
import { canvasTexture } from './landmarks/signs.js';
import { laneMarks, modelledShip, railing } from './ships.js';

/**
 * The ferry, in its own frame (front to -Z), as ferryModel's: { root, ramps, flag, visor, blocks },
 * the bow visor's block (`visor`) only there while it is shut; lifted, it lies over the bow like a
 * roof, and the block with `under` (the height of its underside) is that roof. `work`
 * lights its windows at night.
 */
export function islandFerryModel() {
  const { halfLength: L, halfBeam: B, lanes, deck } = ISLAND_HULL;
  const side = (lanes + B) / 2;
  const wide = B - lanes;
  const casing = 2 * L - 4;
  /** Where the wheelhouse stands, out from the middle. */
  const wx = side + 0.3;
  const { root, ramps, visor, mast, work } = modelledFerry();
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

/** The ferry from its model (see models/islandferry.py), with its railings and the marks on its deck. */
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
