// The island's harbour town (see ISLAND in layout.js): eleven houses clad in corrugated iron in bright
// colours on their plots along the street and the road, some with a garden in a picket fence behind them
// and washing on the line, a white church with a red roof at the top
// of the street, a fish factory on the quay at the head of the inlet with its crates and racks of
// fish drying beside it, fishing boats tied up along both sides of the inlet clear of the ferry's
// way in, a few people about, and lamps along the street and the quay that light up at night. All of it is
// made in Blender; the town is one mesh and the factory another, each thing drawn from its simple shape from far off
// (see farshapes.js), and the windows and the lamps light up at night.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { ISLAND, SEA } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { fishingBoat } from '../ships.js';
import { POSES } from '../people.js';
import { laidUp, stand } from './fjord.js';
import { person, place } from './footfolk.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { rack } from './lofoten.js';
import { piece } from './portgardens.js';
import { quayShed } from './quayhalls.js';
import { fence } from './villageyards.js';

const { houses, church } = ISLAND.town;
/**
 * The fish factory, on the quay round the head of the inlet: set back towards the slope behind it
 * from the site the land left for it, so the way off the ferry's ramp runs clear past its end.
 */
export const FACTORY = { ...ISLAND.town.factory, z: 376, halfX: 13, halfZ: 8 };

/**
 * The houses, each traced from one that stands (see models/<its name>.py), in the house's own frame: x to the right as
 * you face its front, z out of that front. `walls` are the oblongs it takes up on the ground, each [x, z, half its
 * length, half its depth, how tall], and `back` is how far its back wall is behind its middle.
 *
 * ironhouse      a gable on the eaves in the middle of its long side, the door in its right end up a landing
 * ironwing       steeper, with a wing at its left end and the door in the corner between the two
 * nordlandshus   the plain one, of boards, as along the coast to the north
 */
const HOUSES = {
  ironhouse: {
    walls: [
      [0, 0, 3.9, 3.2, 6.85],
      [4.4, -1.45, 0.6, 1.25, 1.7],
    ],
    back: 3.15,
  },
  ironwing: {
    walls: [
      [1.3, 0, 3.2, 2.8, 7],
      // The wing, out to the foot of the steps in the corner before it.
      [-3.1, -0.48, 1.35, 2.18, 5.35],
    ],
    back: 2.75,
  },
  nordlandshus: {
    walls: [
      [0, 0, 3.7, 2.8, 5.55],
      [-2.1, 3.3, 1.25, 0.4],
    ],
    back: 2.75,
  },
};

/**
 * Which house stands on each of the town's plots and the paint on its iron, no two neighbours alike; the third plot is the
 * churchyard's. `garden` is the stain of the fence round the one behind it; `by` is what stands against its walls,
 * each [what, to the right, to the front, turned by], in the frame of the house as it is, mirrored or not.
 */
const TOWN = [
  {
    model: 'ironhouse',
    walls: '#b5402f',
    roof: '#5a6064',
    garden: '#e9e4d8',
    by: [
      ['bush', -3.1, 3.75],
      ['bush', 1.25, 3.7, 2],
      ['pot', 4.75, -0.95],
    ],
  },
  {
    model: 'ironwing',
    mirrored: true,
    walls: '#dcae3f',
    roof: '#9d3a2c',
    by: [
      ['pot', -3.5, 0.95],
      ['parkbench', 4.75, 0.3, Math.PI / 2],
      ['bush', 1.65, 3.2],
    ],
  },
  null,
  {
    model: 'ironhouse',
    walls: '#7aa577',
    roof: '#d5d6d0',
    by: [
      ['pot', 4.75, -0.95],
      ['bush', -1.25, 3.7, 1],
      ['bush', 3.2, 3.75, 4],
    ],
  },
  {
    model: 'ironwing',
    walls: '#6c9ab8',
    roof: '#9d3a2c',
    garden: '#e9e4d8',
    by: [
      ['pot', -3.5, 0.95],
      ['pot', -3.5, 1.35],
      ['bush', 4, 3.25, 3],
    ],
  },
  {
    model: 'nordlandshus',
    mirrored: true,
    walls: '#e9e4d8',
    roof: '#35566e',
    by: [
      ['bush', 1.65, 3.25],
      ['bush', 3.3, 3.2, 2],
    ],
  },
  {
    model: 'ironhouse',
    walls: '#e2ddcf',
    roof: '#4f7a55',
    boat: '#3f6f8f',
    by: [
      ['bush', 3.1, 3.75, 5],
      ['pot', 4.75, -0.95],
    ],
  },
  {
    model: 'ironwing',
    mirrored: true,
    walls: '#8f4a3c',
    roof: '#c9ccc8',
    garden: '#a8a294',
    by: [
      ['pot', -3.5, 0.95],
      ['bush', 1.65, 3.2, 1],
      ['bush', 4, 3.2, 4],
    ],
  },
  {
    model: 'ironwing',
    walls: '#e9e4d8',
    roof: '#4f7a55',
    garden: '#e9e4d8',
    by: [
      ['pot', -3.5, 0.95],
      ['bush', 1.65, 3.2, 2],
    ],
  },
  {
    model: 'ironhouse',
    mirrored: true,
    walls: '#6a93b5',
    roof: '#a5342c',
    boat: '#d8a43f',
    by: [
      ['bush', -1.25, 3.7, 2],
      ['bush', 1.25, 3.75, 3],
      ['pot', 4.75, -0.95],
    ],
  },
  {
    model: 'nordlandshus',
    walls: '#7fa890',
    roof: '#4a4f52',
    garden: '#a8a294',
    by: [
      ['bush', 1.65, 3.25, 1],
      ['pot', -0.6, 3.05],
    ],
  },
  {
    model: 'ironwing',
    walls: '#b5402f',
    roof: '#d5d6d0',
    by: [
      ['parkbench', 4.75, 0.3, Math.PI / 2],
      ['bush', 1.65, 3.2, 5],
      ['pot', -3.5, 0.95],
    ],
  },
];

/** A garden's half width and how deep it is: whole bays of its fence (see models/picketfence.py), its corners a post's width on. */
const GARDEN = { half: 3.6, deep: 4.8, corner: 0.1 };

/**
 * The garden behind a house, `back` from the middle of its spot: a picket fence on three sides, washing on the line, firewood by
 * the wall and a bush in the corner. It is solid as one, so no car comes in between.
 */
function garden(parts, obstacles, frame, back, stain, side) {
  const { half, deep, corner } = GARDEN;
  const { at, local, ground, rotation } = frame;
  const end = back + deep + corner;
  const run = (x, z, turn, reach) =>
    fence(
      parts,
      [],
      { ...local(x, z), rotation: rotation + turn, x0: -reach, x1: reach, z1: 0 },
      { fence: stain, gate: null },
    );
  run(0, -end, Math.PI, half);
  for (const way of [-1, 1]) run(way * half, -back - deep / 2, (way * Math.PI) / 2, deep / 2);
  const set = (model, names, x, z, turn = 0) =>
    building(model).add(parts, { ...at(x, 0, z), y: ground(x, z), ry: rotation + turn }, names);
  set('washline', undefined, side * 0.3, -back - 2.9, 0.06);
  set('logpile', undefined, side * -2, -back - 0.6);
  set('gardenbush', ['bush'], side * 2.8, -end + 0.8, 1);
  set('gardenbush', ['bush'], side * -2.9, -end + 0.9, 4);
  obstacles.push({
    ...local(0, -back - (deep + corner) / 2),
    halfX: half + 0.1,
    halfZ: (deep + corner) / 2 + 0.05,
    rotation,
    radius: 0,
    tall: 1.2,
  });
}

/** How much of a bench by a wall stops a car (see models/parkbench.py). */
const BENCH = { halfX: 1, halfZ: 0.27 };

/** A house on its plot `site` as TOWN has it, with what stands round it. */
function house(parts, obstacles, site, { model, mirrored = false, walls, roof, garden: stain, boat, by }) {
  const frame = framer(site);
  const side = mirrored ? -1 : 1;
  stand(parts, obstacles, site, building(model), HOUSES[model], { mirrored, paint: { walls, roof } });
  for (const [kind, x, z, turn = 0] of by) {
    const spot = { ...frame.at(side * x, 0, z), y: frame.ground(side * x, z), ry: site.rotation + side * turn };
    if (kind === 'parkbench') {
      building(kind).add(parts, spot);
      obstacles.push({ x: spot.x, z: spot.z, ...BENCH, rotation: spot.ry, radius: 0 });
    } else building('gardenbush').add(parts, spot, [kind]);
  }
  if (stain) garden(parts, obstacles, frame, HOUSES[model].back, stain, side);
  if (boat) laidUp(parts, obstacles, site, side * -5.05, -0.4, side * 0.05, boat);
}

/**
 * The white church at the top of the street, its tower to it: the same as on the shore of the far north (see
 * models/whitechurch.py and church in lofoten.js), each part of another width solid by itself, and the steps to its door.
 */
function buildChurch(parts, obstacles) {
  const { at, local, rotation } = framer(church);
  building('whitechurch').add(parts, at(0, 0, 0));
  for (const [z, halfX, halfZ, tall] of [
    [1.4, 4.15, 5.9, 6],
    [-6.4, 3.1, 2.1, 5],
    [7.9, 1.05, 0.7, 0.5],
  ])
    obstacles.push({ ...local(0, z), halfX, halfZ, rotation, radius: 0, tall });
}

/**
 * The fish factory: a shed of corrugated iron in three spans with their gates to the quay (see quayhalls.js), an iron flue
 * through its roof, and stacks of fish boxes by the wall.
 */
function* buildFactory(obstacles) {
  const halls = new PartsBuilder();
  yield* quayShed(halls, obstacles, FACTORY, { spans: 3, paint: { walls: '#d3d7d1', roof: '#9d3a2c' } });
  const [x, z] = [FACTORY.x, FACTORY.z];
  const set = (kit, name, dx, y, dz, turn = 0, paint = null) =>
    piece(halls, kit, name, new THREE.Matrix4().makeRotationY(turn).setPosition(x + dx, SEA.quay + y, z + dz), paint);
  set('quayshed', 'flue', 10.2, 5.9, -3);
  const front = FACTORY.halfZ + 0.15;
  for (let k = 0; k < 4; k++)
    for (let tier = 0; tier < [2, 3, 1, 2][k]; tier++)
      set(
        'quaygoods',
        'boxes',
        3 + k * 0.9,
        tier * 0.645,
        front,
        (k - 1.5) * 0.03,
        ['#4f86b5', '#f2f2ee'][(k + tier) % 2],
      );
  obstacles.push({ x: x + 4.35, z: z + front, halfX: 1.9, halfZ: 0.5, rotation: 0, radius: 0.1 });
  return halls;
}

/** A small fishing boat tied up, its bow to -Z of its frame. */
function boat(parts, { x, z, rotation, roof }, hull) {
  fishingBoat(parts, { x, y: SEA.level, z, ry: rotation }, { hull, roof });
}

/** A lamp on its post (models/streetlamp.py), lit at night. */
function lamp(parts, obstacles, x, z) {
  building('streetlamp').add(parts, { x, y: terrainHeight(x, z), z });
  obstacles.push({ x, z, radius: 0.25 });
}

/** The lamps: along the town street and the road up from the quay, beside the road, and along the quay. */
export const LAMPS = (() => {
  const list = [];
  const { townStreet, quayRoad, inlet } = ISLAND;
  for (let s = 10; s < townStreet.length; s += 22) {
    const p = townStreet.offset(s, s % 44 < 22 ? 5.6 : -5.6);
    list.push([p.x, p.z]);
  }
  const q = quayRoad.offset(quayRoad.length * 0.6, 5.6);
  list.push([q.x, q.z]);
  for (const x of [1572, 1592]) list.push([x, inlet.z + inlet.half + 0.7]);
  list.push([1612, inlet.z - inlet.half - 10]);
  return list;
})();

/** The racks of fish drying (see rack in lofoten.js), each so long: on the quay beside the factory and on the slope below the church. */
export const RACKS = [
  { x: FACTORY.x - FACTORY.halfX - 1.6, z: FACTORY.z - 2, rotation: Math.PI / 2, length: 6 },
  { x: 1652, z: 427, rotation: 0, length: 6 },
];

/** The boats tied up along the inlet's sides, out of the ferry's way. */
export const BOATS = (() => {
  const { inlet } = ISLAND;
  return [
    { x: 1572, z: inlet.z + inlet.half - 3.4, rotation: Math.PI / 2, hull: '#2f5f86' },
    { x: 1588, z: inlet.z + inlet.half - 3.4, rotation: Math.PI / 2, hull: '#c79a5a', roof: '#c2412f' },
    { x: 1580, z: inlet.z - inlet.half + 3.4, rotation: -Math.PI / 2, hull: '#3f6b4a' },
  ];
})();

export const buildIslandTown = (group, obstacles) => runToEnd(islandTownSlices(group, obstacles));

/** Builds the island's town as buildIslandTown does, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* islandTownSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  for (const [k, site] of houses.entries()) {
    if (TOWN[k]) house(parts, obstacles, site, TOWN[k]);
    yield 'houses';
  }
  buildChurch(parts, obstacles);
  yield 'church';
  const factory = yield* buildFactory(obstacles);
  yield 'factory';
  for (const spot of RACKS) rack(parts, obstacles, spot);
  yield 'factory';
  for (const spot of BOATS) boat(parts, spot, spot.hull);
  yield 'factory';
  for (const [x, z] of LAMPS) lamp(parts, obstacles, x, z);
  // A few people: by the factory's door, and on the quay looking at the boats.
  // The one at the door is from the factory floor, in oilskins, an apron and boots; the two on the quay are out for a walk.
  const folk = [
    {
      at: { x: FACTORY.x - 8, z: FACTORY.z + FACTORY.halfZ + 0.9 },
      ry: 0.4,
      dress: {
        jacket: '#e0a030',
        trousers: '#e0a030',
        apron: '#f1ece0',
        boots: '#2f3a3a',
        headgear: 'beanie',
        hat: '#3a3f3a',
        pose: POSES.hips,
      },
    },
    {
      at: { x: 1580, z: ISLAND.inlet.z + ISLAND.inlet.half + 0.8 },
      ry: Math.PI,
      dress: {
        build: 'woman',
        jacket: '#c2412f',
        trousers: '#4a4f58',
        headgear: 'beanie',
        hat: '#e8e4d8',
        hairstyle: 'long',
        pose: POSES.gaze,
      },
    },
    {
      at: { x: 1582, z: ISLAND.inlet.z + ISLAND.inlet.half + 0.8 },
      ry: Math.PI - 0.5,
      dress: { jacket: '#2f5f86', trousers: '#5a5246', hat: '#3a3f3a', beard: true },
    },
  ];
  for (const { at, ry, dress } of folk) {
    place(parts, person(dress), { ...at, y: terrainHeight(at.x, at.z), ry });
    obstacles.push({ ...at, radius: 0.5 });
  }
  yield 'folk';
  group.add(yield* parts.meshSlices());
  yield 'meshes';
  group.add(yield* factory.meshSlices());
  // Nothing of it moves, and its lights come on with all the others (see windowlight.js).
  return {};
}
