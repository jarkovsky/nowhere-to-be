// The Lofoten coast at the far end of the fjord, under snow: a quay where the ferry ties up, a
// small fishing village of red and ochre cabins on stilts along the water's edge, a white
// church, racks of stockfish hung out to dry, boats at a jetty, a lighthouse on the knoll at
// the end of the shore, and roads of packed snow through it all and round the flats behind.
// The mountains, the snow and the animals are made elsewhere (see terrain.js, scenery.js and
// herds.js).
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FJORD, LOFOTEN, LOFOTEN_QUAY } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { ribbonMesh, ribbonSlices } from '../scenery.js';
import { fishingBoat } from '../ships.js';
import { snowOver } from '../snow.js';
import { ferryQuay, laidUp, stand } from './fjord.js';
import { building } from './homes.js';
import { framer } from './frame.js';
import { moved, setDown, stretched } from './setdown.js';

/**
 * The two cabins, each traced from one that stands (see models/<its name>.py), in the cabin's own frame: x to the
 * right as you face its front, z out of that front, to the water. `walls` are the oblongs it takes up on the ground,
 * each [x, z, half its length, half its depth, how tall], and `smoke` is where its flue ends.
 *
 * rorbu        long and low, a deck along its long side with steps down at the left end
 * gablerorbu   narrow and tall, its gable to the water; the door round the right side, off a landing with steps
 */
const CABINS = {
  rorbu: {
    walls: [
      [0, 0, 3.7, 2.4, 5.05],
      [0, 3.25, 3.7, 0.95],
      [-4.5, 3.35, 0.9, 0.6],
    ],
    smoke: { x: 2.3, y: 5.75, z: -0.75 },
  },
  gablerorbu: {
    walls: [
      [0, 0, 2.45, 3.1, 6.5],
      [0.625, 3.8, 3, 0.8],
      [2.98, -0.05, 0.63, 3.05],
    ],
    smoke: { x: 0.75, y: 7.1, z: -1.7 },
  },
};

/**
 * Which cabin stands on each spot of LOFOTEN.cabins, and whether as its mirror image: no two neighbours are alike,
 * and there is a red and an ochre one of each.
 */
const STANDING = [
  { model: 'rorbu' },
  { model: 'gablerorbu' },
  { model: 'rorbu', mirrored: true },
  { model: 'gablerorbu', mirrored: true },
  { model: 'gablerorbu' },
  { model: 'rorbu', mirrored: true },
  { model: 'rorbu' },
  { model: 'gablerorbu', mirrored: true },
];

/** A fisherman's cabin on poles at the water's edge, painted the red or the ochre of its spot. Returns where its smoke rises. */
const cabin = (parts, obstacles, spot, { model, mirrored }) =>
  stand(parts, obstacles, spot, building(model), CABINS[model], { mirrored, paint: { walls: spot.paint } });

/**
 * The house that stands behind the cabins (see models/nordlandshus.py), as CABINS has them: the oblongs it and its
 * steps take up, and where its chimney ends.
 */
const HOUSE = {
  walls: [
    [0, 0, 3.7, 2.8, 5.55],
    [-2.1, 3.2, 1.25, 0.5],
  ],
  smoke: { x: 2, y: 6.6, z: -0.6 },
};

/** A wooden house on a footing of field stones, its long side to the road, its boards and its roof painted as its spot says. */
const house = (parts, obstacles, spot, mirrored) =>
  stand(parts, obstacles, spot, building('nordlandshus'), HOUSE, {
    mirrored,
    paint: { walls: spot.paint, roof: spot.roof },
  });

/**
 * The white wooden church (see models/whitechurch.py): its tower and its door to the quay, its chancel to the
 * mountains. Each part of it that is another width is solid by itself, and so are the steps up to the door.
 */
function church(parts, obstacles, spot) {
  const { at, local, rotation } = framer(spot);
  building('whitechurch')?.add(parts, at(0, 0, 0));
  const solid = (z, halfX, halfZ, tall) =>
    obstacles.push({ ...local(0, z), halfX, halfZ, rotation, radius: 0, ...(tall && { tall }) });
  solid(1.4, 4.15, 5.9, 6);
  solid(-6.4, 3.1, 2.1, 5);
  solid(7.9, 1.05, 0.7);
}

/** How long a bay of a rack is, and how far from its middle the poles of a frame stand (see models/hjell.py). */
const RACK = { bay: 2.75, foot: 1.35 };

/**
 * A rack for drying fish (hjell): frames of poles leant together, with rails along both slopes that the cod hang over
 * in pairs. As many bays as its spot is long, each lying along the ground from its own frame to the next one's.
 */
function rack(parts, obstacles, spot) {
  const model = building('hjell');
  const { local, ground, rotation } = framer(spot);
  const bays = Math.round((spot.length - 0.5) / RACK.bay);
  const half = (bays * RACK.bay) / 2;
  // The ground under a frame, from its lower foot: the poles go on down into it.
  const foot = lx => Math.min(ground(lx, -RACK.foot), ground(lx, RACK.foot));
  const set = (name, lx, next) => {
    const at = new THREE.Vector3(local(lx, 0).x, foot(lx), local(lx, 0).z);
    const slope = Math.atan2(foot(next) - foot(Math.min(lx, next - RACK.bay)), RACK.bay);
    const turn = new THREE.Euler(0, rotation, slope, 'YXZ');
    const frame = new THREE.Matrix4().compose(
      at,
      new THREE.Quaternion().setFromEuler(turn),
      new THREE.Vector3(1, 1, 1),
    );
    if (model) setDown(parts, model, frame, [name]);
  };
  for (let k = 0; k < bays; k++) set('bay', k * RACK.bay - half, (k + 1) * RACK.bay - half);
  set('end', half, half);
  obstacles.push({ ...local(0, 0), halfX: half + 0.3, halfZ: RACK.foot, rotation, radius: 0, tall: 4.3 });
}

/**
 * The jetty is the plank landing stage of models/landingstage.py, whose numbers these are: how long a bay is, how far
 * to the side its piles and its bollards stand and how far in from an edge, how deep under the planks they end, and
 * how far its ramp reaches back and drops.
 */
const STAGE = { bay: 2.2, pile: 0.8, bollard: 1.085, in: 0.18, deep: 3.6, ramp: 1.2, drop: 0.42 };
/** How high the jetty's planks are over the water, and how far back onto the beach its ramp reaches. */
const JETTY = { deck: 0.9, ramp: 1.2 };

/** What lies at the jetty: how far to its side and how far along it, and the paint of its hull. Bows to the shore but one. */
const MOORED = [
  { lx: -2.9, along: 13, hull: '#a5382b' },
  { lx: 2.9, along: 22, hull: '#3f6f8f', out: true },
  { lx: -2.9, along: 24, hull: '#4f7a5a' },
];
const ROWING = [
  { lx: 2.05, along: 14.2, hull: '#d8a43f' },
  { lx: 2.05, along: 29.7, hull: '#e7e2d3', out: true },
];
/** How deep a rowing boat with nobody in it lies in the water. */
const DRAUGHT = 0.12;

/** The jetty: planks on piles that stand in the bed, out from the beach, with fishing boats and rowing boats along it. */
function* jetty(parts, obstacles) {
  const [root, tip] = [LOFOTEN.shore(-31, 153.5), LOFOTEN.jetty.to];
  const heading = Math.atan2(tip.x - root.x, tip.z - root.z);
  const spot = { x: root.x, z: root.z, rotation: heading };
  const { at, local, rotation } = framer(spot, FJORD.level);
  const bays = Math.round(Math.hypot(tip.x - root.x, tip.z - root.z) / STAGE.bay) - 1;
  const end = bays * STAGE.bay;
  const stage = building('landingstage');
  const set = (names, along, mirrored = false) => stage?.add(parts, at(0, JETTY.deck, along), names, mirrored);
  // A pile and a bollard are the left ones of a pair: their mirror images are the right ones. Where the bed lies deeper
  // than one reaches, a pile is set down once more under it, drawn out as far as it takes.
  const pair = (name, along) => {
    for (const mirrored of [false, true]) {
      set([name], along, mirrored);
      const lx = (mirrored ? 1 : -1) * (name === 'pile' ? STAGE.pile : STAGE.bollard);
      const lz = along + (name === 'pile' ? STAGE.in : -STAGE.in);
      const p = local(lx, lz);
      const bed = FJORD.level + JETTY.deck - terrainHeight(p.x, p.z) + 0.5;
      if (!stage || bed < STAGE.deep) continue;
      // The pile's own middle goes to where this one stands, and its head up into the foot of the one above.
      const head = STAGE.deep - 0.4;
      const low = new THREE.Matrix4().makeRotationY(rotation).setPosition(p.x, FJORD.level + JETTY.deck - head, p.z);
      // A little thinner than that, so that the two never share a face.
      low.multiply(stretched(0.94, (bed - head) / STAGE.deep, 0.94)).multiply(moved(STAGE.pile, 0, -STAGE.in));
      setDown(parts, stage, low, ['pile']);
    }
  };
  if (stage) {
    const fall = JETTY.deck - (terrainHeight(local(0, -JETTY.ramp).x, local(0, -JETTY.ramp).z) - FJORD.level);
    const up = new THREE.Matrix4()
      .makeRotationY(rotation)
      .setPosition(local(0, 0).x, FJORD.level + JETTY.deck, local(0, 0).z);
    setDown(parts, stage, up.multiply(stretched(1, fall / STAGE.drop, JETTY.ramp / STAGE.ramp)), ['ramp']);
  }
  for (let k = 0; k < bays; k++) {
    set(['bay'], k * STAGE.bay);
    pair('pile', k * STAGE.bay);
    if (k % 4 === 3) yield 'lofoten';
  }
  set(['end', 'line'], end);
  pair('bollard', end);
  // The last pair stands as far in from the end as the others do from the near edge of their bays.
  pair('pile', end - 2 * STAGE.in);
  obstacles.push({
    ...local(0, (end - JETTY.ramp) / 2),
    halfX: 1.1,
    halfZ: (end + JETTY.ramp) / 2,
    rotation,
    radius: 0,
  });
  // Each boat is solid from its stern to its stem, which reaches further out from its middle: a car can wade out in the
  // shallows as far as the first of them.
  for (const { lx, along, hull, out } of MOORED) {
    fishingBoat(parts, { ...local(lx, along), y: FJORD.level, ry: heading + (out ? Math.PI : 0) }, { hull });
    const middle = along + (out ? 0.62 : -0.62);
    obstacles.push({ ...local(lx, middle), halfX: 1.5, halfZ: 5.25, rotation, radius: 0 });
    yield 'lofoten';
  }
  for (const { lx, along, hull, out } of ROWING) {
    const place = { ...local(lx, along), y: FJORD.level - DRAUGHT, ry: heading + (out ? 0 : Math.PI) };
    building('rowingboat')?.add(parts, place, null, false, { painted: hull });
    obstacles.push({ ...local(lx, along), halfX: 0.85, halfZ: 2.25, rotation, radius: 0 });
  }
}

/** Two rowing boats drawn up on the beach, their bows inland: how far round the shore each lies, and the paint of its hull. */
const ASHORE = [
  { bearing: 9, hull: '#3f6f8f' },
  { bearing: -11, hull: '#a5382b' },
];

/** The small iron light on the knoll at the end of the shore (see models/ironlight.py), its ladder up its left side. */
function light(parts, obstacles) {
  const { x, z } = LOFOTEN.lighthouse;
  building('ironlight')?.add(parts, framer(LOFOTEN.lighthouse).at(0, 0, 0));
  obstacles.push({ x, z, radius: 1.6 });
}

/** The roads of packed snow: two pale ruts either side of a trodden middle, in one mesh. */
function* roads() {
  const geometries = [];
  for (const path of Object.values(LOFOTEN.roads)) {
    geometries.push(yield* ribbonSlices(path, 2.9, '#c6d2e8', { lift: 0.05 }));
    for (const offset of [-0.9, 0.9])
      geometries.push(yield* ribbonSlices(path, 0.38, '#aab8d3', { lift: 0.07, offset, across: 1 }));
  }
  return ribbonMesh(mergeGeometries(geometries));
}

export const buildLofoten = (scene, obstacles) => runToEnd(lofotenSlices(scene, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* lofotenSlices(scene, obstacles) {
  const parts = new PartsBuilder();
  ferryQuay(parts, obstacles, LOFOTEN_QUAY);
  yield 'lofoten';
  const chimneys = [];
  for (const [i, spot] of LOFOTEN.cabins.entries()) {
    chimneys.push(cabin(parts, obstacles, spot, STANDING[i]));
    yield 'cabins';
  }
  yield 'lofoten';
  const smoking = [];
  for (const [i, spot] of LOFOTEN.houses.entries()) {
    smoking.push(house(parts, obstacles, spot, i === 1));
    yield 'houses';
  }
  yield 'lofoten';
  church(parts, obstacles, LOFOTEN.church);
  yield 'lofoten';
  for (const spot of LOFOTEN.racks) {
    rack(parts, obstacles, spot);
    yield 'racks';
  }
  yield 'lofoten';
  yield* jetty(parts, obstacles);
  yield 'lofoten';
  for (const { bearing, hull } of ASHORE) laidUp(parts, obstacles, LOFOTEN.shore(bearing, 156), 0, 0, 0.2, hull);
  yield 'lofoten';
  light(parts, obstacles);
  yield 'lofoten';
  snowOver(parts);
  yield 'lofoten';
  scene.add(yield* parts.meshSlices());
  yield 'lofoten';
  scene.add(yield* roads());
  // Smoke from a cabin and a house.
  const smokes = [chimneys[2], smoking[0]].map(origin => createSmoke(scene, origin, { rise: 6, size: 0.4 }));
  let time = 0;
  return {
    update(dt) {
      time += dt;
      for (const smoke of smokes) smoke.update(time);
    },
  };
}
