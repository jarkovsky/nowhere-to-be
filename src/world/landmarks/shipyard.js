// The shipyard (see HARBOUR.slipway, HARBOUR.dock and HARBOUR.workshops in layout.js): a ship in
// the dry dock standing on tall blocks over the dock's floor, its whole hull out of the water,
// red below the waterline, with its propeller and rudder at the stern, high enough for any car
// driven down the ramp to go underneath it in its shadow; a ship being built on the slipway, its
// stern plated and its bow still bare ribs, with scaffolding along its sides; a portal crane
// striding the slipway at its seaward end, whose trolley slowly carries a block of hull from the
// quay beside the slipway up and over to the ship and back; and the yard's workshops with their
// big doors. The ships, the crane and what they stand among are models made in Blender.
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { HARBOUR, SEA } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { roofOverBox } from '../roofs.js';
import { fileOf } from '../../vehicles/modelled.js';
import { copiesSlices } from './copies.js';
import { drawCraft, lightsOf } from './craft.js';
import { piece } from './portgardens.js';
import { yardHall } from './quayhalls.js';
import { layYardGoods } from './quaystores.js';
import { raise } from './raised.js';

/** Further from the camera than this, in metres, a ship and the crane are drawn plainer. */
const SHIP_FAR = 220;
const CRANE_FAR = 220;

/** A matrix that puts a thing with its front along +Z at (x, y, z), turned by `ry`. */
const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

/**
 * The ship in the dry dock: its middle, the height of its keel, and its size. It lies along the
 * dock with its bow, to the west, at the dock's head and its stern to the gates.
 */
export const DOCKED = (() => {
  const { dock } = HARBOUR;
  return {
    x: 1184,
    z: (dock.floorZ0 + dock.floorZ1) / 2,
    keel: dock.floor + 7.5,
    beam: 22.2,
  };
})();

/** The blocks the docked ship stands on: two rows under the flat of its bottom, leaving the way under its keel open. */
export const DOCK_BLOCKS = [1140, 1154, 1168, 1196, 1208, 1220].flatMap(x =>
  [-5, 5].map(side => ({ x, z: DOCKED.z + side, half: 1 })),
);

/** How far the flat of its bottom is from its side, and how high up the round of the bilge between them goes: as models/kit/port/hulls.py draws it. */
const BILGE = { wide: 2.6, high: 3.2 };

/** How high the underside of the docked ship's hull is `across` metres out from its middle line. */
export const hullBottom = across => {
  const flat = DOCKED.beam / 2 - BILGE.wide;
  const t = Math.min(1, Math.max(0, (Math.abs(across) - flat) / BILGE.wide));
  return DOCKED.keel + BILGE.high * (1 - Math.sqrt(1 - t * t));
};

/** One of the two ships, a model whose keel is at the height `keel` at (x, z), its bow to the west. */
function shipAt(group, lit, name, { x, z, keel }) {
  const found = fileOf(name);
  const ship = drawCraft(found, { glazed: false, far: SHIP_FAR });
  ship.position.set(x, keel, z);
  ship.rotation.y = Math.PI / 2;
  group.add(ship);
  lightsOf(found, ship, lit);
}

/** How long a shore of the model is. */
const SHORE = 8.3;

/** The ship in the dry dock, its blocks, the shores from the steps to its side, and the roof under it for the camera. */
function* dockedShip(group, parts, lit, obstacles) {
  const { dock } = HARBOUR;
  const { x, z, keel } = DOCKED;
  shipAt(group, lit, 'dockship', DOCKED);
  yield 'docked';
  group.add(
    yield* copiesSlices(
      'yardwork',
      'block',
      DOCK_BLOCKS.map(block => at(block.x, dock.floor, block.z)),
    ),
  );
  for (const { x, z, half } of DOCK_BLOCKS)
    obstacles.push({ x, z, halfX: half, halfZ: half, rotation: 0, radius: 0.1 });
  // Timber shores from the steps on the north side to the hull, high over the floor, clear of the painters' stage.
  const foot = { y: dock.top - 4.4, z: dock.z0 + 4.2 };
  const [rise, run] = [keel + 5 - foot.y, z - 11 - foot.z];
  const shore = new THREE.Matrix4().makeRotationX(-Math.atan2(rise, run));
  shore.multiply(new THREE.Matrix4().makeScale(1, 1, Math.hypot(rise, run) / SHORE));
  for (const sx of [1158, 1174, 1200, 1212]) piece(parts, 'yardwork', 'shore', at(sx, foot.y, foot.z).multiply(shore));
  yield 'docked';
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
    keel: slipway.top + 1,
    length: 110,
    beam: 19,
  };
})();

/** The staging beside it: how far from the ship's middle line its floors are, where it ends towards the bow and how long a bay and the stairs at that end are. */
const STAGING = { out: 10.15, end: 28, bay: 8, stairs: 4, bays: 9, floor: 9.58 };

/** The ship being built on the slipway: plated aft, frames forward, on piles of timber, with staging along both sides. */
function* buildingShip(group, parts, lit, obstacles) {
  const { x, z, keel, length } = BUILDING;
  shipAt(group, lit, 'slipship', BUILDING);
  yield 'building';
  // So far towards the bow and to the south of its middle, each from the slipway up to its bottom.
  const under = [];
  for (let k = -40; k <= 44; k += 7) under.push([k, 0]);
  for (const side of [-5.6, 5.6]) for (const k of [-26, -12, 2, 16, 30]) under.push([k, side]);
  group.add(
    yield* copiesSlices(
      'yardwork',
      'crib',
      under.map(([k, side]) => at(x - k, keel, z + side)),
    ),
  );
  yield 'cribs';
  const { out, end, bay, stairs, bays, floor } = STAGING;
  const places = [];
  for (const side of [-1, 1]) {
    const turn = side > 0 ? 0 : Math.PI;
    piece(parts, 'yardwork', 'stairs', at(x - end + stairs / 2, keel, z + side * out, turn));
    for (let k = 0; k < bays; k++) {
      const middle = x - end + stairs + bay * (k + 0.5);
      places.push(at(middle, keel, z + side * out, turn));
      if (k % 2 === 0) piece(parts, 'yardwork', 'lamp', at(middle, keel + floor, z + side * (out + 0.55), turn));
    }
  }
  group.add(yield* copiesSlices('yardwork', 'bay', places));
  yield 'staging';
  // The whole of it is solid, scaffolding and all.
  obstacles.push({ x, z, halfX: length / 2 + 0.5, halfZ: out + 0.95, rotation: 0, radius: 0.1 });
}

/** The portal crane over the slipway: where its middle stands along the slipway, and the height of its girder. */
export const PORTAL = (() => {
  const { slipway, front } = HARBOUR;
  const [north, south] = slipway.rails.map(rail => rail.from.z);
  return { x: 1236, north, south, girder: SEA.quay + 56, plinth: { x0: 1225, x1: front - 0.65 } };
})();

/** The portal crane: its legs on plinths either side of the slipway, which are solid, and the girder across. */
function portalCrane(group, lit, obstacles) {
  const { slipway, dock } = HARBOUR;
  const { north, south, plinth } = PORTAL;
  // The plinths go from the kerb along the slipway out to the kerb along the dock on the south side, and to the edge of
  // the yard on the north, so no slot is left either side.
  for (const [z0, z1] of [
    [-416.5, slipway.z0 - 0.75],
    [slipway.z1 + 0.75, dock.z0 - 0.75],
  ]) {
    obstacles.push({
      x: (plinth.x0 + plinth.x1) / 2,
      z: (z0 + z1) / 2,
      halfX: (plinth.x1 - plinth.x0) / 2,
      halfZ: (z1 - z0) / 2,
      rotation: 0,
      radius: 0.05,
    });
  }
  const found = fileOf('portalcrane');
  const still = { leave: ({ name }) => /^(trolley|block|glow\.cab)$/.test(name) };
  const crane = drawCraft(found, { ...still, far: CRANE_FAR });
  crane.position.set(PORTAL.x, SEA.quay, (north + south) / 2);
  group.add(crane);
  lightsOf(found, crane, lit, still);
}

/** What moves of it: the trolley with its cab, on the girder; the ropes, `ROPES` to both sides of its middle and along it; and the block. */
const ROPES = [3.95, 0.75];
function portalMovers(group) {
  const found = fileOf('portalcrane');
  const [trolley, block] = [['trolley', 'glow.cab'], ['block']].map(only => {
    const parts = new PartsBuilder();
    raise(found, { parts }, { x: 0, y: 0, z: 0, ry: Math.PI }, { only });
    return parts.mesh();
  });
  const ropes = new PartsBuilder();
  for (const dx of [-ROPES[0], ROPES[0]])
    for (const dz of [-ROPES[1], ROPES[1]]) ropes.box(0.1, 1, 0.1, '#2e3133', { x: dx, y: -0.5, z: dz });
  const rope = ropes.mesh({ castShadow: false });
  for (const mesh of [trolley, rope, block]) group.add(mesh);
  return { trolley, rope, block, rail: SEA.quay + found.node('trolley').modelPosition.y };
}

/** How high the sheaves of the trolley are over the rail it runs on, and how high the block it carries is, which hangs a metre under the ropes' end. */
const SHEAVES = 1.9;
const BLOCK = 5;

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
  const parts = new PartsBuilder();
  const lit = new PartsBuilder();
  const roof = yield* dockedShip(group, parts, lit, obstacles);
  yield 'docked';
  yield* buildingShip(group, parts, lit, obstacles);
  yield 'building';
  portalCrane(group, lit, obstacles);
  yield 'portal';
  // The workshops: the plate shop of two spans, and the fitting shop and the stores, each with its gates to the yard.
  for (const [k, spot] of HARBOUR.workshops.entries())
    yield* yardHall(parts, obstacles, spot, {
      spans: k ? 1 : 2,
      turned: k === 2,
      doors: ['#b7852f', '#4c6a7c', '#3f6688'][k],
      gates: [
        [1, 2, 4],
        [1, 2],
        [2, 4],
      ][k],
    });
  layYardGoods(parts, obstacles);
  group.add(yield* parts.meshSlices());
  yield 'workshops';
  const lamps = new THREE.MeshLambertMaterial({ color: '#4a5660', emissive: '#ffd890', emissiveIntensity: 0 });
  group.add(lit.mesh({ material: lamps, castShadow: false }));
  yield 'meshes';

  const { trolley, rope, block, rail } = portalMovers(group);
  const shipDeck = BUILDING.keel + 11.2;
  const rest = { z: PORTAL.north - 4.6, y: SEA.quay + 1.2 + BLOCK + 1 };
  const set = { z: BUILDING.z, y: shipDeck + BLOCK + 1 };
  const high = PORTAL.girder - 4;
  let time = 0;
  const place = () => {
    const { along, down } = portalAt(time);
    const z = rest.z + (set.z - rest.z) * along;
    const low = along > 0.5 ? set.y : rest.y;
    const y = high + (low - high) * down;
    trolley.position.set(PORTAL.x, rail, z);
    rope.position.set(PORTAL.x, rail + SHEAVES, z);
    rope.scale.y = rail + SHEAVES - y;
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
