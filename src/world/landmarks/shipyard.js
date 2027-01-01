// The shipyard (see HARBOUR.slipway, HARBOUR.dock and HARBOUR.workshops in layout.js): a ship in
// the dry dock standing on tall blocks over the dock's floor, its whole hull out of the water,
// red below the waterline, with its propeller and rudder at the stern, high enough for any car
// driven down the ramp to go underneath it in its shadow; a ship being built on the slipway, its
// stern plated and its bow still bare ribs, with scaffolding along its sides; a portal crane
// striding the slipway at its seaward end, whose trolley slowly carries a block of hull from the
// quay beside the slipway up and over to the ship and back; and the yard's workshops with their
// big doors.
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { HARBOUR, SEA } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { roofOverBox } from '../roofs.js';
import { CRANE, inFrame } from './port.js';
import { shadowOnly } from './harbourkit.js';
import { yardHall } from './quayhalls.js';
import { layYardGoods } from './quaystores.js';
import { buildingShipShapes, cribShape, dockedShipShapes, linesOf, stagingShape } from './yardships.js';

const STEEL = '#5b6266';
const TIMBER = '#8a6a48';
const CONCRETE = '#a9a69c';
const PRIMER = '#9a6a52';

/**
 * The ship in the dry dock: its middle, the height of its keel, and its size. It lies along the
 * dock with its bow to the dock's head and its stern to the gates; its frame is turned so its own
 * +z (its bow) points west, and its own +x south.
 */
export const DOCKED = (() => {
  const { dock } = HARBOUR;
  return {
    x: 1184,
    z: (dock.floorZ0 + dock.floorZ1) / 2,
    rotation: -Math.PI / 2,
    keel: dock.floor + 7.5,
    length: 121,
    beam: 22.2,
    depth: 11,
  };
})();

/** The blocks the docked ship stands on: two rows under the flat of its bottom, leaving the way under its keel open. */
export const DOCK_BLOCKS = [1140, 1154, 1168, 1196, 1208, 1220].flatMap(x =>
  [-5, 5].map(side => ({ x, z: DOCKED.z + side, half: 1 })),
);

const DOCKED_LINES = linesOf(DOCKED);

/** How high the underside of the docked ship's hull is `across` metres out from its middle line. */
export const hullBottom = across => {
  const out = Math.abs(across);
  // Up the turn of the bilge, a step at a time.
  let y = 0;
  while (y < 3.2 && DOCKED_LINES.half(y, 0) < out) y += 0.05;
  return DOCKED.keel + y;
};

/** The ship in the dry dock, its blocks, the shores from the steps to its side, and the roof under it for the camera. */
function* dockedShip(parts, solid, obstacles) {
  const { dock } = HARBOUR;
  const { x, z, rotation, keel } = DOCKED;
  const [frame, small] = [solid, parts].map(into => inFrame(into, x, keel, z, rotation));
  for (const [shape, casting] of dockedShipShapes(DOCKED)) {
    (casting ? frame : small).add(shape, null);
    yield 'docked';
  }
  // The blocks: a timber cap on a steel post on a concrete foot, each up to the hull's flat bottom.
  for (const block of DOCK_BLOCKS) {
    const height = keel - dock.floor;
    solid.box(2.2, 0.6, 2.2, CONCRETE, { x: block.x, y: dock.floor + 0.3, z: block.z });
    solid.box(1.4, height - 1.4, 1.4, STEEL, { x: block.x, y: dock.floor + 0.6 + (height - 1.4) / 2, z: block.z });
    yield 'docked';
    solid.box(2, 0.8, 2, TIMBER, { x: block.x, y: keel - 0.4, z: block.z });
    obstacles.push({ x: block.x, z: block.z, halfX: block.half, halfZ: block.half, rotation: 0, radius: 0.1 });
  }
  // Timber shores from the steps on the north side to the hull, high over the floor.
  for (const sx of [1158, 1174, 1190, 1206]) {
    solid.beam({ x: sx, y: dock.top - 4.4, z: dock.z0 + 4.2 }, { x: sx, y: keel + 5, z: z - 11 }, 0.5, TIMBER);
  }
  // The roof the camera keeps under: the hull's underside over the dock's floor.
  return roofOverBox({
    x,
    z,
    halfX: 52,
    halfZ: 11.1,
    floor: dock.floor,
    height: (lx, lz) => hullBottom(lz),
  });
}

/** The ship on the slipway: where it lies (its bow to the head of the slipway), its keel and its size. */
export const BUILDING = (() => {
  const { slipway } = HARBOUR;
  return {
    x: 1190,
    z: (slipway.z0 + slipway.z1) / 2,
    rotation: -Math.PI / 2,
    keel: slipway.top + 1,
    length: 110,
    beam: 19,
  };
})();

/** The ship being built on the slipway: plated aft, frames forward, on blocks, with staging along both sides. */
function* buildingShip(parts, obstacles) {
  const { slipway } = HARBOUR;
  const { x, z, rotation, keel, length, beam } = BUILDING;
  const frame = inFrame(parts, x, keel, z, rotation);
  for (const shape of buildingShipShapes(BUILDING)) {
    frame.add(shape, null);
    yield 'building';
  }
  // How far down the slipway is under it, from its keel.
  const ground = lz => slipway.height(frame.world(0, 0, lz).x) - keel;
  const under = [];
  for (let lz = -40; lz <= 44; lz += 7) under.push([0, lz]);
  for (const side of [-5.6, 5.6]) for (const lz of [-26, -12, 2, 16, 30]) under.push([side, lz]);
  frame.add(cribShape(under, ground), null);
  yield 'cribs';
  const outside = beam / 2 + 1.2;
  frame.add(yield* stagingShape(outside, -52, 28, ground), null);
  yield 'staging';
  // The whole of it is solid, scaffolding and all.
  obstacles.push({ x, z, halfX: length / 2 + 0.5, halfZ: outside + 0.4, rotation: 0, radius: 0.1 });
}

/** The portal crane over the slipway: where its middle stands along the slipway, and the height of its girder. */
export const PORTAL = (() => {
  const { slipway, front } = HARBOUR;
  const [north, south] = slipway.rails.map(rail => rail.from.z);
  return { x: 1236, north, south, girder: SEA.quay + 56, legs: [1228, 1244], plinth: { x0: 1225, x1: front - 0.65 } };
})();

/** The portal crane's frame: its legs on plinths either side of the slipway, the girder across, its cab. */
function portalFrame(parts, lit, obstacles) {
  const { slipway, dock } = HARBOUR;
  const { north, south, girder, legs, plinth } = PORTAL;
  const base = SEA.quay;
  // The plinths the legs stand on: from the kerb along the slipway out to the kerb along the dock
  // on the south side, and to the edge of the yard on the north, so no slot is left either side.
  const plinths = [
    { z0: -416.5, z1: slipway.z0 - 0.75 },
    { z0: slipway.z1 + 0.75, z1: dock.z0 - 0.75 },
  ];
  for (const { z0, z1 } of plinths) {
    const [mx, mz] = [(plinth.x0 + plinth.x1) / 2, (z0 + z1) / 2];
    parts.box(plinth.x1 - plinth.x0, 1.2, z1 - z0, CONCRETE, { x: mx, y: base + 0.6, z: mz });
    obstacles.push({
      x: mx,
      z: mz,
      halfX: (plinth.x1 - plinth.x0) / 2,
      halfZ: (z1 - z0) / 2,
      rotation: 0,
      radius: 0.05,
    });
  }
  const foot = base + 1.2;
  for (const rz of [north, south]) {
    // The bogies on the rail, the sill along it, and two legs leaning in to the girder.
    parts.box(legs[1] - legs[0] + 6, 1.6, 2.2, '#4a4f52', { x: PORTAL.x, y: foot + 0.8, z: rz });
    parts.box(legs[1] - legs[0] + 4, 2.4, 2.6, CRANE, { x: PORTAL.x, y: foot + 2.8, z: rz });
    for (const lx of legs) {
      parts.beam(
        { x: lx, y: foot + 3.5, z: rz },
        { x: PORTAL.x + (lx - PORTAL.x) * 0.75, y: girder, z: rz },
        2.2,
        CRANE,
      );
    }
  }
  // The girder across, with a walkway and rails along its top, and the hoist house at one end.
  const span = south - north + 16;
  parts.box(6, 7, span, CRANE, { x: PORTAL.x, y: girder + 3.5, z: (north + south) / 2 });
  parts.box(6.6, 0.3, span + 0.6, '#9e3b2f', { x: PORTAL.x, y: girder + 7.15, z: (north + south) / 2 });
  parts.box(7, 5, 8, '#d8d3c6', { x: PORTAL.x, y: girder + 9.6, z: south + 1 });
  parts.box(3, 2.8, 3, '#d8d3c6', { x: PORTAL.x + 3.4, y: girder - 1.4, z: north + 6 });
  lit.box(3.04, 1, 2.6, '#3c4a52', { x: PORTAL.x + 3.4, y: girder - 1.1, z: north + 6 });
  for (const lz of [north + 2, (north + south) / 2, south - 2]) {
    lit.box(1.2, 0.3, 1.2, '#fff3d0', { x: PORTAL.x, y: girder - 0.2, z: lz });
  }
}

/** The block the portal crane carries: where it rests on the north plinth and where it is set down on the ship. */
const BLOCK = { width: 7, height: 5, depth: 6 };

/** The portal crane's round: [seconds, where the trolley is from 0 (over the plinth) to 1 (over the ship), how far down from 0 (high) to 1 (set down)]. */
const PORTAL_ROUND = [
  [0, 0, 1],
  [16, 0, 0],
  [40, 1, 0],
  [56, 1, 1],
  [80, 1, 1],
  [96, 1, 0],
  [120, 0, 0],
  [136, 0, 1],
  [160, 0, 1],
];

/** Where the portal crane's round is `time` seconds in: { along, down }. */
export function portalAt(time) {
  const length = PORTAL_ROUND[PORTAL_ROUND.length - 1][0];
  const t = ((time % length) + length) % length;
  let k = 0;
  while (k < PORTAL_ROUND.length - 2 && PORTAL_ROUND[k + 1][0] <= t) k++;
  const [t0, a0, d0] = PORTAL_ROUND[k];
  const [t1, a1, d1] = PORTAL_ROUND[k + 1];
  const f = smoothstep((t - t0) / (t1 - t0), 0, 1);
  return { along: a0 + (a1 - a0) * f, down: d0 + (d1 - d0) * f };
}

/** Builds it all at once (see shipyardSlices). */
export const buildShipyard = (group, obstacles) => runToEnd(shipyardSlices(group, obstacles));

/**
 * Everything of the shipyard (see the top of this file), into `group`, with its solid parts added to `obstacles`.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* shipyardSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.05 });
  // What the shadows are cast by: all but the halls' and the ships' small work, and no edge of it bevelled.
  const casts = new PartsBuilder();
  const solid = Object.fromEntries(
    ['box', 'beam', 'add'].map(what => [
      what,
      (...how) => {
        parts[what](...how);
        casts[what](...how);
      },
    ]),
  );
  const lit = new PartsBuilder();
  const roof = yield* dockedShip(parts, solid, obstacles);
  yield 'docked';
  yield* buildingShip(solid, obstacles);
  yield 'building';
  portalFrame(solid, lit, obstacles);
  yield 'portal';
  // The workshops: the plate shop of two spans, and the fitting shop and the stores, each with its gates to the yard.
  const shops = new PartsBuilder();
  for (const [k, spot] of HARBOUR.workshops.entries())
    yield* yardHall(shops, obstacles, spot, {
      spans: k ? 1 : 2,
      turned: k === 2,
      doors: ['#b7852f', '#4c6a7c', '#3f6688'][k],
      gates: [
        [1, 2, 4],
        [1, 2],
        [2, 4],
      ][k],
    });
  layYardGoods(shops, obstacles);
  group.add(yield* shops.meshSlices());
  yield 'workshops';
  group.add(yield* parts.meshSlices({ castShadow: false }));
  yield 'meshes';
  group.add(shadowOnly(yield* casts.geometrySlices()));
  yield 'meshes';
  const lamps = new THREE.MeshLambertMaterial({ color: '#4a5660', emissive: '#ffd890', emissiveIntensity: 0 });
  group.add(lit.mesh({ material: lamps, castShadow: false }));
  yield 'meshes';

  // The portal crane's trolley, its ropes and the block it carries.
  const trolley = new PartsBuilder({ bevel: 0.05 })
    .box(7, 2.6, 6, '#d8d3c6')
    .box(7.4, 0.4, 6.4, '#4a4f52', { y: 1.4 })
    .mesh();
  const ropes = new PartsBuilder();
  for (const dx of [-2, 2]) for (const dz of [-1.6, 1.6]) ropes.box(0.1, 1, 0.1, '#2e3133', { x: dx, y: -0.5, z: dz });
  const rope = ropes.mesh({ castShadow: false });
  const block = new PartsBuilder({ bevel: 0.05 })
    .box(BLOCK.width, BLOCK.height, BLOCK.depth, PRIMER, { y: -BLOCK.height / 2 - 1 })
    .box(BLOCK.width - 1, 0.3, BLOCK.depth - 1, '#7a8a8e', { y: -0.85 })
    .box(3, 1, 0.4, '#4a4f52', { y: -0.5 })
    .mesh();
  for (const mesh of [trolley, rope, block]) group.add(mesh);
  const shipDeck = BUILDING.keel + 11.2;
  const rest = { z: PORTAL.north - 4.6, y: SEA.quay + 1.2 + BLOCK.height + 1 };
  const set = { z: BUILDING.z, y: shipDeck + BLOCK.height + 1 };
  const high = PORTAL.girder - 4;
  let time = 0;
  const place = () => {
    const { along, down } = portalAt(time);
    const z = rest.z + (set.z - rest.z) * along;
    const low = along > 0.5 ? set.y : rest.y;
    const y = high + (low - high) * down;
    trolley.position.set(PORTAL.x, PORTAL.girder + 8.3, z);
    rope.position.set(PORTAL.x, PORTAL.girder, z);
    rope.scale.y = PORTAL.girder - y;
    block.position.set(PORTAL.x, y, z);
  };
  place();
  return {
    roofs: [roof],
    update(dt, night = 0) {
      time += dt;
      place();
      lamps.emissiveIntensity = night * 1.4;
    },
  };
}
