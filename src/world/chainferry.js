// The gorge's chain ferry across the west arm of the reservoir (it crosses as the fjord's ferry
// sails, see world/ferry.js): a flat steel pontoon with room for one car between low rails, a
// hinged flap at each end that comes down onto the landing's ramp, and the ferryman's little
// cabin on one rail. It hauls itself along a cable laid across the water between the landings,
// which runs over a pulley at each end of the pontoon.
import * as THREE from 'three';
import { GORGE_HULL, RAMP } from '../core/ferry.js';
import { PartsBuilder } from './build.js';

const PONTOON = '#3b4a52';
const RUST = '#7a4a34';
const DECK = '#6c706b';
const RAIL = '#d9d3c3';
const STEEL = '#5e676b';
const CABIN = '#2f5a4a';
const ROOF = '#7c3328';
const GLASS = '#3d5459';
const CABLE = '#262a2c';
const YELLOW = '#d8b23c';

/** The pontoon, in its own frame (front to -Z), as ferryModel's: { root, ramps, flag, blocks }. */
export function chainFerryModel() {
  const root = new THREE.Group();
  const parts = new PartsBuilder();
  const { halfLength: L, halfBeam: B, lanes, deck } = GORGE_HULL;
  // The pontoon: a low steel box, rusty along the waterline, its ends raked up a little.
  parts.box(2 * B, 0.9, 2 * L, PONTOON, { y: deck - 0.5 });
  parts.box(2 * B + 0.04, 0.16, 2 * L + 0.04, RUST, { y: 0.02 });
  for (const end of [-1, 1])
    parts.box(2 * B - 0.4, 0.5, 0.8, PONTOON, { y: deck - 0.55, z: end * (L + 0.3), rx: end * -0.5 });
  parts.box(2 * lanes, 0.05, 2 * L, DECK, { y: deck - 0.02 });
  // A rail along each side, on stanchions, with a kick plate along the deck; the cabin on one.
  const side = (lanes + B) / 2;
  for (const sx of [-1, 1]) {
    parts.box(B - lanes, 0.25, 2 * L, PONTOON, { x: sx * side, y: deck + 0.1 });
    parts.box(0.08, 0.08, 2 * L - 0.4, RAIL, { x: sx * side, y: deck + 1.05 });
    parts.box(0.06, 0.06, 2 * L - 0.4, RAIL, { x: sx * side, y: deck + 0.6 });
    for (let z = -L + 0.3; z <= L - 0.3; z += (2 * L - 0.6) / 6) {
      parts.box(0.07, 1.05, 0.07, RAIL, { x: sx * side, y: deck + 0.55, z });
    }
  }
  parts.box(B - lanes, 1.9, 1.8, CABIN, { x: -side, y: deck + 0.95 });
  parts.box(B - lanes + 0.04, 0.55, 1.4, GLASS, { x: -side, y: deck + 1.45 });
  parts.box(B - lanes + 0.3, 0.12, 2.1, ROOF, { x: -side, y: deck + 1.96 });
  parts.box(0.06, 0.9, 0.06, STEEL, { x: -side, y: deck + 2.45, z: 0.6 });
  // A pulley at each end on the side away from the cabin, high enough to keep the cable over
  // the deck clear of the car.
  for (const end of [-1, 1]) {
    parts.box(0.18, 0.9, 0.18, STEEL, { x: side, y: deck + 0.65, z: end * (L - 0.6) });
    parts.add(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 12), YELLOW, {
      x: side,
      y: deck + 1.2,
      z: end * (L - 0.6),
      rz: Math.PI / 2,
    });
  }
  parts.box(0.05, 0.05, 2 * L - 1.2, CABLE, { x: side + 0.09, y: deck + 1.2 });
  root.add(parts.mesh());

  // The flaps: a steel plate with yellow edges, hinged on the end of the deck.
  const ramps = [-1, 1].map(end => {
    const plate = new PartsBuilder();
    plate.box(2 * lanes, 0.18, RAMP, STEEL, { y: -0.09, z: (end * RAMP) / 2 });
    for (const x of [-lanes + 0.1, lanes - 0.1])
      plate.box(0.18, 0.2, RAMP, YELLOW, { x, y: -0.08, z: (end * RAMP) / 2 });
    for (let k = 1; k < 5; k++) plate.box(2 * lanes - 0.4, 0.04, 0.08, '#4f575b', { y: 0.01, z: (end * RAMP * k) / 5 });
    const pivot = new THREE.Group();
    pivot.position.set(0, deck, end * L);
    pivot.add(plate.mesh());
    root.add(pivot);
    return pivot;
  });
  // It flies no flag; the cabin's mast stands bare.
  const flag = new THREE.Group();
  root.add(flag);
  // What the camera keeps out of (see world/ferry.js): the rails along the sides and the cabin on one.
  const blocks = [
    ...[-1, 1].map(sx => ({ x: sx * side, z: 0, halfX: (B - lanes) / 2, halfZ: L, top: deck + 1.1 })),
    { x: -side, z: 0, halfX: (B - lanes) / 2 + 0.15, halfZ: 1.05, top: deck + 2.05 },
  ];
  return { root, ramps, flag, blocks };
}
