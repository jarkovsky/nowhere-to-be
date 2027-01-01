// The icebreaker that sails across the frozen sea with a car aboard (it sails as the ferries do, see
// world/ferry.js and core/ferry.js): a broad red hull with a rounded bow sloping away under the water
// to ride up on the ice, an open deck forward for the cars between deep bulwarks, and aft of it, up on
// two legs so that a car drives on under it, a high white superstructure with the bridge on top. A car
// drives on over the stern and off over the bow, at each a length of the bulwark sinks into the hull
// and a steel plate slides out from under the deck. A crane stands on the port side of the deck.
import * as THREE from 'three';
import { ICE_HULL, RAMP } from '../core/ferry.js';
import { smoothstep } from '../core/math.js';
import { triangleGeometry, vertexColorMaterial } from './build.js';
import { laneMarks, modelledShip, railing } from './ships.js';

const ORANGE = '#e2632e';
const { halfLength: L, halfBeam: B, lanes, deck } = ICE_HULL;
/** How high over the deck the top of the bulwarks is. */
const RAIL = 1.25;
/** How far aft of the bow's tip it has reached its full breadth, and how far out past the deck's end the tip is, at the water. */
const FLARE = { from: L - 9, water: L + 1.9, deck: L + 1 };
/** How far the hull reaches out at each end at the water. */
export const REACH = { bow: FLARE.water, stern: L };

/**
 * How far out either side the hull is at the water, `ahead` metres forward of its middle (aft below
 * 0), or -1 where there is none: a rounded bow, straight sides and a square stern with round corners.
 */
export function hullAt(ahead) {
  if (ahead > FLARE.water || ahead < -L) return -1;
  if (ahead > FLARE.from)
    return B * Math.max(0, 1 - ((ahead - FLARE.from) / (FLARE.water - FLARE.from)) ** 2.2) ** (1 / 2.2);
  return ahead < -L + 5 ? B * (1 - 0.1 * ((-L + 5 - ahead) / 5) ** 2) : B;
}

/** The icebreaker from its model (see models/icebreaker.py), with its railings and the marks on its deck. */
function modelledIcebreaker() {
  const top = deck + RAIL;
  const ship = modelledShip('icebreaker', parts => {
    laneMarks(parts, [-lanes / 3, lanes / 3], L, deck);
    const rail = (points, y, rails = 2) =>
      railing(
        parts,
        points.map(([x, z]) => ({ x, y, z })),
        { every: 1.9, rails },
      );
    for (const side of [-1, 1]) {
      const [out, boats, roof] = [side * (B - 0.2), deck + 7.94, deck + 10.2];
      // Along the outside of the bulwarks forward and round the stern, and along the edges of the decks aft.
      rail([[out, 4.2], [out, -17]], top); // prettier-ignore
      rail([[out, 18.2], [out, 22], [side * 7.8, L - 0.3], [side * (lanes + 0.35), L - 0.3]], top); // prettier-ignore
      rail([[side * 7.95, 10.2], [side * 7.95, 17.55], [side * 0.05, 17.55]], boats, 3); // prettier-ignore
      rail([[side * 6.1, 9.6], [side * 6.1, 16.75], [side * 0.05, 16.75]], roof); // prettier-ignore
    }
    for (const [side, z] of [
      [-1, -3.4],
      [1, -2.6],
    ]) {
      // prettier-ignore
      const ring = new THREE.TorusGeometry(0.32, 0.08, 7, 16);
      parts.add(ring, ORANGE, { x: side * (lanes - 0.09), y: deck + 0.78, z, ry: Math.PI / 2 });
    }
  });
  const gates = ['gate.bow', 'gate.stern'].map(name => {
    const gate = ship.part(name);
    gate.position.copy(ship.at(name));
    return gate;
  });
  const plates = [-1, 1].map(end => {
    const plate = ship.part('plate');
    if (end > 0) plate.rotation.y = Math.PI;
    const pivot = new THREE.Group();
    pivot.add(plate);
    return pivot;
  });
  const radar = ship.part('radar');
  radar.position.copy(ship.at('radar'));
  ship.root.add(...gates, ...plates, radar);
  // Clear of the lookout's cabin.
  return { root: ship.root, gates, plates, radar, pennant: [0, 19.7, 8.15], light: ship.light };
}

/**
 * The icebreaker, in its own frame (front to -Z), as ferryModel's in ferry.js: { root, flag, blocks },
 * and `work(ferry, rest, night)`, which moves its gates and plates as its ramps go up and down (`rest`
 * is how far down a plate slopes on to the quay) and lights its windows at night.
 */
export function icebreakerModel() {
  const { root, gates, plates, radar, pennant, light } = modelledIcebreaker();
  // A long pennant flying from the mast.
  const flag = new THREE.Group();
  flag.position.set(...pennant);
  const cloth = triangleGeometry(
    [0, 0.35, 0, 0, -0.35, 0, 2.4, 0, 0, 0, 0.35, 0, 2.4, 0, 0, 0, -0.35, 0],
    Array(6).fill([0.72, 0.16, 0.1]).flat(),
  );
  flag.add(new THREE.Mesh(cloth, vertexColorMaterial));
  root.add(flag);

  const top = deck + RAIL;
  const blocks = [
    ...[-1, 1].flatMap(sx => [
      { x: sx * (lanes + 1.6), z: 0, halfX: 1.6, halfZ: L, top },
      { x: sx * (lanes + 1.6), z: 11, halfX: 1.6, halfZ: 6.9, top: deck + 5.4 },
    ]),
    { x: -(lanes + 1.6), z: -4.4, halfX: 0.8, halfZ: 6, top: top + 3.6 },
    // The superstructure on its legs, which the camera comes in under as a roof.
    { x: 0, z: 11, halfX: B, halfZ: 7.2, under: deck + 5.2, always: true },
  ];

  let turned = 0;
  return {
    root,
    flag,
    blocks,
    /** Its ends are closed by low bulwarks, which a car's lamps shine out over. */
    open: true,
    work({ ramps }, rest, night = 0, dt = 0) {
      ramps.forEach((up, i) => {
        const end = i === 0 ? -1 : 1;
        // Going down: the gate first, then the plate out from under the deck, and last on to the quay.
        gates[i].position.y = deck - 0.02 - (RAIL + 0.06) * (1 - smoothstep(up, 0.6, 0.98));
        const out = 1 - smoothstep(up, 0.12, 0.62);
        const flush = 1 - smoothstep(up, 0, 0.16);
        plates[i].position.set(0, deck - 0.2 + 0.2 * flush, end * (L - RAMP * (1 - out)));
        plates[i].rotation.x = end * rest * flush;
        plates[i].visible = out > 0.01;
      });
      light(night);
      turned = (turned + dt * 0.9) % (Math.PI * 2);
      radar.rotation.y = turned;
    },
  };
}
