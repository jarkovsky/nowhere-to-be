// Where the quieter wild animals live (see critters.js for what they do and critterparts.js for
// what they look like), and the ground their homes take from the valley's trees and rocks.
import {
  BROOK,
  CAMP_TRAIL,
  FIELDS,
  FOOTHILLS,
  LOFOTEN,
  OXBOW,
  ROAD,
  ROCKCAMP,
  ROCKTOWN,
  TRACKS,
  TUNNEL,
} from './layout.js';
import { terrainHeight } from './terrain.js';

/** The storks' nest on a pole at the edge of the upland fields, and where their circuit takes them. */
export const STORKS = (() => {
  const nest = { x: 232, z: 393 };
  const meadow = { x: FIELDS.x, z: FIELDS.z };
  const length = Math.hypot(meadow.x - nest.x, meadow.z - nest.z);
  return {
    ...nest,
    /** How high the nest stands on its pole. */
    height: 6.4,
    /** The way the circuit sets out, towards the meadow. */
    dx: (meadow.x - nest.x) / length,
    dz: (meadow.z - nest.z) / length,
    radius: 42,
    period: 70,
  };
})();

/**
 * The squirrels' trees, one beside the main trail not far from where it starts and one beside the
 * spur to the lake: a trunk `radius` metres thick, with the squirrel clinging to it.
 */
export const SQUIRRELS = [
  { path: ROAD, s: 14, side: 1, off: 8.2, seed: 0 },
  { path: CAMP_TRAIL, s: 80, side: -1, off: 6.8, seed: 1 },
].map(({ path, s, side, off, seed }) => {
  const { x, z, dx, dz } = path.at(s);
  return { x: x - dz * side * off, z: z + dx * side * off, seed, radius: 0.4 };
});

/** The marmots' boulders on the bench beside the summit track, each with a marmot on top. */
export const MARMOTS = [
  { x: -262, z: -239, seed: 3, size: [2.8, 1.5, 2.6] },
  { x: -240, z: -251, seed: 6, size: [2.6, 1.4, 2.8] },
];

/** The lynx's rock on the slope of the lakeland's crag, above the track that climbs it. */
export const LYNX = { x: 1040, z: 1029, seed: 4, size: [3.4, 2.2, 3] };

/** The seals' skerry in the Lofoten bay, a little way out from the beach to the right of the quay. */
export const SEALS = { ...LOFOTEN.place(95, 45), seed: 2, size: [7.4, 1.7, 6.4], top: 0.95 };

/** The height a boulder stands at: sunk into the ground on its downhill side, so that nothing of it hangs in the air. */
export function rockBase({ x, z, size }) {
  let low = terrainHeight(x, z);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    low = Math.min(low, terrainHeight(x + Math.cos(a) * size[0] * 0.4, z + Math.sin(a) * size[2] * 0.4));
  }
  return low - 0.15;
}

/** The bats' two flitting grounds, at the mouths of the valley's tunnel. */
export const BATS = [-1, 1].map(end => ({
  x: TUNNEL.x + TUNNEL.dx * end * (TUNNEL.length / 2 + 4),
  z: TUNNEL.z + TUNNEL.dz * end * (TUNNEL.length / 2 + 4),
}));

/** Where the butterflies drift: a drift of wildflowers in the meadow west of the start. */
export const BUTTERFLIES = { x: -92, z: 110, radius: 11 };

/** Circles round the homes where the valley's trees, rocks and grass are left out: { x, z, r }. */

/** True where one of the animals' homes takes the place of what the valley would put there. */
export function critterTakes(x, z) {
  return CRITTER_CLEARINGS.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);
}

/** The grey heron's perches in the shallows of the brook below the spring, from its source down. */
export const HERON = {
  perches: [22, 37, 66].map(s => {
    const { x, z, dx, dz } = BROOK.at(s);
    return { x, z, yaw: Math.atan2(-dz, dx) };
  }),
};

/**
 * The grey heron's perches at the foothills' fish ponds, one on the shore of each, as [a, c] in the
 * land's own frame; it faces the water. The middle pond's is the one it starts on, nearest the track.
 */
export const POND_HERON = {
  perches: [
    [-216, -252.6],
    [-274.1, -203.8],
    [-297.2, -146],
  ].map(([a, c], i) => {
    const { x, z } = FOOTHILLS.spot(a, c);
    const pond = FOOTHILLS.spot(FOOTHILLS.ponds[i].a, FOOTHILLS.ponds[i].c);
    return { x, z, yaw: Math.atan2(-(pond.z - z), pond.x - x) };
  }),
};

/**
 * The swans, a pair and their three cygnets, on the valley's lake: they glide round a slow oval,
 * and drift across to the far station when the car comes close to the one they are at.
 */
export const SWANS = {
  stations: [
    { x: 122, z: -62 },
    { x: 64, z: -70 },
  ],
  rx: 17,
  rz: 8,
  period: 190,
};

/**
 * The beavers' pond at the quiet south-western end of the oxbow: the lodge on the bank beside it, the
 * dam across the water below it, and the beaver's round between them, in metres along the oxbow
 * and across it.
 */
export const BEAVERS = (() => {
  const { path } = OXBOW;
  const at = (s, across) => path.offset(s, across);
  const lodgeAt = at(40, 8.2);
  const water = path.at(40);
  const damWidth = OXBOW.halfWidth(46) + 1.6;
  const damFrom = at(46, -damWidth);
  const damTo = at(46, damWidth);
  return {
    /** The lodge's doorway faces the water. */
    lodge: { x: lodgeAt.x, z: lodgeAt.z, rotation: Math.atan2(-(water.z - lodgeAt.z), water.x - lodgeAt.x) },
    dam: {
      x: (damFrom.x + damTo.x) / 2,
      z: (damFrom.z + damTo.z) / 2,
      length: Math.hypot(damTo.x - damFrom.x, damTo.z - damFrom.z),
      rotation: Math.atan2(damTo.x - damFrom.x, damTo.z - damFrom.z),
      from: damFrom,
      to: damTo,
    },
    /** The beaver's oval: its middle `s` metres along the oxbow, how far along and across it reaches. */
    swim: { s: 42.6, along: 2.2, across: 3.2, period: 26 },
    at,
  };
})();

/** Hares sitting up in the open ground west of the upland farm. */
export const HARES = [
  { x: 172, z: 290 },
  { x: 183, z: 313 },
  { x: 168, z: 333 },
];

/** The hedgehog's crossing of the orchard track: where it crosses, and how far out either side it starts. */
export const HEDGEHOG = (() => {
  const { path } = TRACKS.find(track => track.id === 'orchard');
  const { x, z, dx, dz } = path.at(48);
  return { x, z, dx, dz, reach: 7.5 };
})();

/**
 * The swans on the rock town's lake: a pair and their three cygnets, gliding round a slow oval on the
 * water off the lake's south-east shore, away from the beach, its jetty and the line across the water to
 * the towers on the far shore.
 */
export const ROCK_SWANS = ROCKCAMP.swans;

/** The falcons that circle over the scarp by the falls, and the ledge on a tall tower where one sits. */
export const FALCONS = ROCKCAMP.falcons;

/**
 * The lizards' two flat stones beside the track up to the lookout, each with the lizard that suns
 * itself on it: { x, z, seed, size }.
 */
export const LIZARDS = ROCKCAMP.lizards.map(({ back, off }, i) => {
  const top = ROCKTOWN.paths.top;
  const { x, z, dx, dz } = top.at(top.length - back);
  return { x: x - dz * off, z: z + dx * off, seed: 11 + i, size: [1.5, 0.55, 1.2] };
});

/** Circles round the homes where the valley's trees, rocks and grass are left out: { x, z, r }. */
export const CRITTER_CLEARINGS = [
  { x: STORKS.x, z: STORKS.z, r: 6 },
  { x: BEAVERS.lodge.x, z: BEAVERS.lodge.z, r: 5 },
  { x: BEAVERS.dam.x, z: BEAVERS.dam.z, r: 6 },
  ...SQUIRRELS.map(({ x, z }) => ({ x, z, r: 6 })),
  ...MARMOTS.map(({ x, z }) => ({ x, z, r: 5 })),
];
