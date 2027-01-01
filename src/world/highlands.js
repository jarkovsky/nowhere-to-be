// The highlands, far out past the snowy mountains to the north: a high plain of black sand that a
// glacier's river runs over in many branches, with moss-grown lava in the west, hills of ochre, rose and
// slate in the north-east, hot springs at their foot and a horseshoe of basalt with a waterfall in the
// east. The road comes over a snowy shoulder with all of it in view. This file is its site, its ways,
// how its ground lies and what colour it is; what stands and grows there is in landmarks/highlands.js.
import * as THREE from 'three';
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { layLand } from './landsite.js';
import { createPath } from './path.js';

/** The middle of the land. Every place in this file is written as so many metres east and south of it. */
const MIDDLE = { x: -600, z: -2560 };
const place = ([x, z]) => [x + MIDDLE.x, z + MIDDLE.z];
const places = points => points.map(place);
const spot = ({ x, z, ...rest }) => ({ x: x + MIDDLE.x, z: z + MIDDLE.z, ...rest });

/** Roughly how high the plain lies. The land lies high, so its snow begins higher up than anywhere else. */
const PLAIN = 158;
const SNOWLINE = 330;

/** Whether a point is within `reach` metres of a path's box, before its nearest place is asked for. */
const about = ({ box }, x, z, reach) =>
  x > box.x0 - reach && x < box.x1 + reach && z > box.z0 - reach && z < box.z1 + reach;

// --- The ice ------------------------------------------------------------------------------

/** Where the front of the glacier stands, from the mountains in the west, round over the cave and along the lagoon, to those in the north. */
const FRONT = createPath(
  places([
    [-440, -84],
    [-398, -104],
    [-362, -118],
    [-334, -132],
    [-316, -158],
    [-314, -198],
    [-294, -236],
    [-246, -260],
    [-192, -280],
    [-156, -312],
    [-130, -356],
    [-112, -412],
    [-104, -470],
  ]),
  { spacing: 2 },
);
/** How far behind the front of the ice a point is, negative before it. */
function behindFront(x, z) {
  if (x > MIDDLE.x - 60 || z > MIDDLE.z - 40) return -400;
  const { side, distance } = FRONT.nearest(x, z);
  return side < 0 ? distance : -distance;
}
/** How high the front stands above the plain, and the ice `behind` metres back from it. */
const BRINK = 25;
const iceTop = (x, z, behind) =>
  PLAIN +
  BRINK +
  92 * (1 - Math.exp(-Math.max(0, behind) / 210)) +
  (fractalNoise(x / 62 + 3.3, z / 62 + 1.9, 2, 7801) - 0.5) * 9 * smoothstep(behind, 6, 60);
const iceAt = (x, z) => smoothstep(behindFront(x, z), 1, 7);

// --- The water ----------------------------------------------------------------------------

/** The lagoon at the glacier's foot: roughly an oval, with bays. */
const LAGOON = spot({ x: -232, z: -206, rx: 82, rz: 58, level: PLAIN - 0.5 });
/** How far out from its shore a point is, negative over its water: about right within a few tens of metres. */
function outOfLagoon(x, z) {
  const [dx, dz] = [(x - LAGOON.x) / LAGOON.rx, (z - LAGOON.z) / LAGOON.rz];
  const from = Math.hypot(dx, dz);
  if (from > 3) return 200;
  const bays = (fractalNoise(x / 37 + 1.7, z / 37 + 4.2, 2, 7805) - 0.5) * 38;
  const { rx, rz } = LAGOON;
  return ((from - 1) * from * rx * rz) / Math.max(1, Math.hypot(dx * rz, dz * rx)) + bays;
}

/** The river, from out of the lagoon, through its gut and over the plain to the gap in the mountains in the east. */
const RIVER = createPath(
  places([
    [-184, -172],
    [-160, -148],
    [-128, -112],
    [-104, -88],
    [-74, -66],
    [-34, -48],
    [30, -26],
    [96, -8],
    [168, 6],
    [236, 8],
    [320, -2],
    [420, -14],
    [560, -30],
  ]),
  { spacing: 2 },
);
/** Where along it the shallow sheet out of the lagoon ends, the gut begins and ends, and it has spread out over the plain. */
const [SHEET, GUT, WIDENS, SPREAD] = [
  [-140, -126],
  [-120, -103],
  [-74, -66],
  [44, -22],
].map(at => RIVER.nearest(...place(at)).s);
/** How far the river has spread over its bars `s` metres down it: 0 in one bed, 1 in three. */
const spread = s => smoothstep(s, WIDENS - 6, SPREAD);
/** Whether it is in its gut, from 0 to 1: a deep narrow cut with walls of basalt. */
const inGut = s => smoothstep(s, SHEET + 6, GUT + 4) * (1 - smoothstep(s, WIDENS - 4, WIDENS + 34));
const RIVER_LEVEL = { high: LAGOON.level, low: PLAIN - 2.7, end: PLAIN - 4.4 };
const riverLevel = s =>
  s < WIDENS
    ? lerp(RIVER_LEVEL.high, RIVER_LEVEL.low, smoothstep(s, SHEET - 4, GUT + 8))
    : lerp(RIVER_LEVEL.low, RIVER_LEVEL.end, clamp((s - WIDENS) / (RIVER.length - WIDENS), 0, 1));
/** Half the width of its stony floor, bars and all. */
const floorHalf = s => (s < WIDENS ? lerp(30, 9.5, smoothstep(s, SHEET - 14, GUT + 2)) : lerp(9.5, 58, spread(s)));
/** Its three beds, as metres to the side of its middle where it is widest, and half as wide as each is there. */
const BEDS = [
  { at: s => -37 + 8 * Math.sin(s / 41), half: 9 },
  { at: s => 1 + 9 * Math.sin(s / 33 + 1.4), half: 10 },
  { at: s => 37 + 8 * Math.sin(s / 47 + 2.6), half: 8.5 },
];

/** The river beside a point: how far down it, to which side and how far off, how high it stands there and how its floor lies. */
function riverAt(x, z) {
  const { s, side, distance } = RIVER.nearest(x, z);
  const wide = spread(s);
  const level = riverLevel(s);
  // In the nearest bed `within` is above 0: 1 in its middle and 0 at its edge.
  let within = -Infinity;
  const one = s < WIDENS ? floorHalf(s) : 11;
  for (const { at, half } of BEDS) {
    const off = (side - at(s) * wide) / lerp(one, half, wide);
    within = Math.max(within, 1 - off * off);
  }
  const deep = lerp(0.34, 1.9, inGut(s)) * lerp(1, 1.25, wide);
  const stones = fractalNoise(x / 23 + 2.2, z / 23 + 7.1, 2, 7819);
  const floor =
    within > 0 ? level - deep * Math.min(1, within * 1.6) : level + (0.2 + 0.5 * stones) * (1 - Math.exp(within * 0.9));
  return { s, side, distance, wide, level, within, floor };
}
const nearRiver = (x, z, reach) => about(RIVER, x, z, reach);

/** The beck in the coloured hills, which the hard trail goes through, down to the river. */
const BECK = createPath(
  places([
    [420, -330],
    [380, -302],
    [346, -276],
    [319, -262],
    [290, -240],
    [286, -204],
    [312, -168],
    [328, -124],
    [318, -84],
    [300, -52],
  ]),
  { spacing: 2 },
);
const DIP = BECK.nearest(...place([325, -265])).s;
/** How high the beck's water stands `s` metres down it: level in the pool the trail goes through, and quick above and below. */
const beckLevel = s => {
  const past = Math.max(0, s - DIP - 12) / (BECK.length - DIP - 12);
  return PLAIN + (s < DIP - 14 ? 16.65 + (DIP - 14 - s) * 0.13 : 16.65 - 20.2 * past);
};
const BECK_HALF = 4.6;

/** The horseshoe of basalt: how the wall runs, from north to south, round a hollow open to the west. */
const HOLLOW = spot({ x: 300, z: 130 });
const CLIFF = createPath(
  places([
    [430, 30],
    [388, 48],
    [352, 66],
    [326, 88],
    [340, 104],
    [347, 120],
    [348, 136],
    [342, 153],
    [330, 169],
    [346, 194],
    [380, 214],
    [430, 232],
  ]),
);
/** How far in over the plateau from the wall's edge a point is, negative before it. */
function overCliff(x, z) {
  if (!about(CLIFF, x, z, 70)) return x > HOLLOW.x + 40 && Math.abs(z - HOLLOW.z) < 60 ? 200 : -200;
  const { side, distance } = CLIFF.nearest(x, z);
  return side < 0 ? distance : -distance;
}
/** How high the plateau lies over the plain, and the pool under its fall. */
const PLATEAU = 21;
const plateauAt = (x, z) => PLAIN + PLATEAU + (valueNoise(x / 31, z / 31, 7833) - 0.5) * 2;
const POOL = spot({ x: 322, z: 124, radius: 11.5, level: PLAIN + 0.9 });
/** The stream from that pool over the track to the river. */
const RILL = createPath(
  places([
    [312, 124],
    [290, 122],
    [268, 116],
    [246, 112],
    [226, 98],
    [216, 74],
    [212, 46],
  ]),
);
const rillLevel = s => POOL.level - 0.3 * smoothstep(s, 4, 70) - 4.2 * smoothstep(s, 58, RILL.length);

/** The geyser and the hot springs round it, on a low white rise of what their water leaves behind. */
const MUD = spot({ x: 118, z: -231 });
const GEYSER = spot({ x: 178, z: -215 });

// --- The ways -----------------------------------------------------------------------------

// The track round it all goes where the ground lets it: between the gravel fans, over the bars of the river
// from one branch to the next, over a rise before the hot springs and another before the lagoon, and through the lava.
const LOOP = places([
  [40, 250],
  [86, 238],
  [120, 208],
  [150, 182],
  [186, 186],
  [212, 208],
  [240, 196],
  [250, 162],
  [240, 128],
  [252, 92],
  [250, 62],
  [232, 38],
  [204, 24],
  [196, 0],
  [214, -26],
  [242, -44],
  [254, -76],
  [240, -108],
  [226, -142],
  [194, -160],
  [158, -164],
  [130, -188],
  [96, -190],
  [62, -198],
  [30, -186],
  [-2, -202],
  [-36, -196],
  [-64, -206],
  [-94, -190],
  [-116, -160],
  [-146, -130],
  [-184, -106],
  [-206, -74],
  [-236, -58],
  [-262, -30],
  [-266, 2],
  [-290, 26],
  [-308, 52],
  [-294, 84],
  [-306, 116],
  [-288, 148],
  [-252, 160],
  [-232, 190],
  [-204, 214],
  [-164, 212],
  [-128, 232],
  [-88, 236],
  [-52, 222],
  [-12, 232],
]);
const loop = createPath(LOOP, { closed: true });
/** The place on the loop nearest to one, for a way that leaves it there. */
const onLoop = (x, z) => {
  const { sample } = loop.nearest(...place([x, z]));
  return [sample.x, sample.z];
};

/** The hard trail over the coloured hills: up through the scree, the beck, old snow and wet clay to the crest, and down in bends. */
const HARD = [
  onLoop(236, -118),
  ...places([
    [264, -144],
    [302, -152],
    [334, -176],
    [345, -212],
    [334, -246],
    [318, -278],
    [290, -311],
    [254, -326],
    [216, -337],
    [180, -342],
    [140, -338],
    [100, -344],
    [62, -330],
    [44, -298],
    [62, -268],
    [86, -248],
    [84, -220],
  ]),
  onLoop(64, -198),
];
const hard = createPath(HARD);
const LOOKOUT = spot({ x: 180, z: -342 });
/** Where it holds a car up: in the beck, whose bed is soft, and in the wet clay under the crest. Each has a post to winch to at either end. */
const HELD = [
  { id: 'highlands-beck', from: 203, to: 217 },
  { id: 'highlands-clay', from: 336, to: 350 },
];

const BLACK = { worn: '#5d5857', ownRock: true, inward: true };
const ROAD = { strip: '#6f6967', worn: '#5a5553', ownRock: true, inward: true };

/** How far into the river's bed or the rill a point on the loop is: there it goes down into each branch and up over the bars between. */
function ford(x, z) {
  let into = 0;
  if (nearRiver(x, z, 60)) {
    const { s, distance } = RIVER.nearest(x, z);
    into = 1 - smoothstep(distance, floorHalf(s) + 2, floorHalf(s) + 40);
  }
  if (RILL.isNear(x, z, 16)) into = Math.max(into, 1 - smoothstep(RILL.nearest(x, z).distance, 7, 15));
  return into;
}

// --- The ground ---------------------------------------------------------------------------

/** A long low rise: `h` high along its middle, `long` metres either way along it at `angle` and `wide` across. */
function rise({ x, z, angle, long, wide, h }, px, pz) {
  const [dx, dz] = [px - x, pz - z];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [u, v] = [(dx * c + dz * s) / long, (dz * c - dx * s) / wide];
  const from = u * u + v * v;
  return from < 1 ? h * (1 - from) ** 2 * (1 + 0.5 * from) : 0;
}
/** The gravel fans the track winds between, and the rises that keep what comes next out of sight: before the springs, the lagoon, and the ice. */
const RISES = [
  { x: 146, z: 250, angle: 0.3, long: 78, wide: 62, h: 5.4 },
  { x: 206, z: 150, angle: -0.5, long: 46, wide: 38, h: 4 },
  { x: 262, z: 236, angle: 0.2, long: 60, wide: 46, h: 5 },
  { x: 240, z: -138, angle: -0.35, long: 92, wide: 38, h: 4.2 },
  { x: 2, z: -196, angle: 1.35, long: 96, wide: 44, h: 7.2 },
  { x: -226, z: -62, angle: 0.8, long: 64, wide: 40, h: 3 },
  { x: -248, z: 176, angle: -0.9, long: 66, wide: 44, h: 2.4 },
  { x: -96, z: 262, angle: 0.1, long: 90, wide: 44, h: 4.6 },
].map(spot);

/** The coloured hills, each a smooth cone cut by gullies: its height and how far its foot reaches. */
const HILLS = [
  { x: 178, z: -352, h: 41, reach: 104, turn: 0.4 },
  { x: 262, z: -352, h: 53, reach: 114, turn: 2.1 },
  { x: 352, z: -300, h: 56, reach: 114, turn: 4.4 },
  { x: 386, z: -196, h: 42, reach: 96, turn: 1.2 },
  { x: 100, z: -366, h: 43, reach: 86, turn: 3.3 },
  { x: 30, z: -352, h: 30, reach: 80, turn: 5.2 },
  { x: 318, z: -204, h: 17, reach: 60, turn: 0.9 },
].map(spot);
/** The side of a heap of loose stone, 1 at its middle and 0 at its foot: as steep all the way down, and round at its top and its foot. */
function heapSide(from) {
  const round = 0.2;
  const t = Math.max(0, Math.min(1, from));
  const k = 1 / (1 - round);
  if (t < round) return 1 - (k * t * t) / (2 * round);
  if (t > 1 - round) return (k * (1 - t) ** 2) / (2 * round);
  return 1 - k * (t - round / 2);
}
/** How high the coloured hills stand at a point. They are of loose stone, so nowhere as steep as rock is. */
function hillsAt(x, z) {
  if (z > MIDDLE.z - 90 || x < MIDDLE.x - 70) return 0;
  let sum = 0;
  for (const { x: hx, z: hz, h, reach, turn } of HILLS) {
    const [dx, dz] = [x - hx, z - hz];
    const from = Math.hypot(dx, dz) / reach;
    if (from >= 1) continue;
    const gully = Math.cos(Math.atan2(dz, dx) * 7 + turn + 1.4 * valueNoise(x / 30, z / 30, 7817)) * 0.5 + 0.5;
    const up = h * heapSide(from + gully * 0.06 * smoothstep(from, 0.15, 0.6));
    sum += up ** 3;
  }
  return Math.cbrt(sum);
}

/** How far into the moss-grown lava of the west a point is, from 0 to 1. */
const lavaAt = (x, z) => {
  const [u, v] = [x - MIDDLE.x, z - MIDDLE.z];
  const edge = (fractalNoise(x / 58 + 2.6, z / 58 + 8.1, 3, 7823) - 0.5) * 120;
  return (
    smoothstep(-u + edge, 230, 272) * smoothstep(v + edge * 0.6, -66, -34) * (1 - smoothstep(v + edge * 0.7, 190, 252))
  );
};
/** The blocks of it: how high one stands over the cracks round it, 0 in a crack and 1 on top, from the two nearest middles of a loose lattice. */
function blocksAt(x, z, size = 11, seed = 7829) {
  // The lattice is bent out of true, so that some of them are long and some small.
  const [px, pz] = [x, z];
  x += (fractalNoise(px / 29 + 1.1, pz / 29 + 6.4, 2, seed + 2) - 0.5) * 34;
  z += (fractalNoise(px / 29 + 7.9, pz / 29 + 3.2, 2, seed + 3) - 0.5) * 34;
  const [cx, cz] = [Math.floor(x / size), Math.floor(z / size)];
  let [first, second] = [Infinity, Infinity];
  for (let i = cx - 1; i <= cx + 1; i++) {
    for (let j = cz - 1; j <= cz + 1; j++) {
      const mx = (i + 0.5 + (valueNoise(i * 3.7, j * 5.3, seed) - 0.5) * 0.9) * size;
      const mz = (j + 0.5 + (valueNoise(i * 6.1, j * 2.9, seed + 1) - 0.5) * 0.9) * size;
      const d = Math.hypot(x - mx, z - mz);
      if (d < first) [first, second] = [d, first];
      else if (d < second) second = d;
    }
  }
  // In places one skin has grown over several, and there is no crack to be seen.
  const grown = smoothstep(valueNoise(px / 24, pz / 24, seed + 4), 0.5, 0.75) * 0.75;
  return Math.max(grown, smoothstep((second - first) / size, 0.02, 0.5));
}

/** The floor under the ice cave: along its way in, and round its end where the last chamber is. How far out from it a point is. */
const CAVE = [
  [-298, -62],
  [-326, -96],
  [-339, -128],
  [-344, -160],
  [-346, -192],
];
const CAVE_FLOOR = createPath(places(CAVE));
function outOfCave(x, z) {
  if (!CAVE_FLOOR.isNear(x, z, 40)) return 40;
  const [ex, ez] = place(CAVE.at(-1));
  return Math.min(CAVE_FLOOR.nearest(x, z).distance - 6.5, Math.hypot(x - ex, z - ez) - 15);
}

function ground(x, z) {
  const [u, v] = [x - MIDDLE.x, z - MIDDLE.z];
  // The plain: long low swells and ripples in the black sand.
  let h =
    PLAIN +
    1.7 +
    (fractalNoise(x / 170 + 7.1, z / 170 + 3.9, 2, 7811) - 0.5) * 4 +
    (fractalNoise(x / 44 + 1.7, z / 34 + 9.3, 2, 7813) - 0.5) * 1.5;
  for (const one of RISES) h += rise(one, x, z);
  // Up to the south, highest where the road comes over: a long slope with nothing in the way of the view from it.
  const over = Math.exp(-(((u - 90) / 120) ** 2));
  h +=
    (8 + 8.5 * over + 5 * smoothstep(u, 112, 165) + 8 * (1 - over) * valueNoise(x / 70, z / 70, 7815)) *
    smoothstep(v, 262, 398 + 24 * (1 - over));
  // Level where the road comes out onto the track.
  h = lerp(PLAIN + 1.6, h, smoothstep(Math.hypot(u - 40, v - 250), 26, 62));
  const lava = lavaAt(x, z);
  if (lava > 0) {
    const swell = fractalNoise(x / 48 + 4.7, z / 48 + 0.6, 2, 7827);
    h += lava * (1.8 + 4 * swell + 1.5 * blocksAt(x, z));
  }
  h += hillsAt(x, z);
  // The springs have built themselves a low dome.
  h += 2.6 * (1 - smoothstep(Math.hypot(x - GEYSER.x, z - GEYSER.z), 10, 46));
  const plateau = overCliff(x, z);
  if (plateau > 0) h = lerp(h, plateauAt(x, z), smoothstep(plateau, 1, 15));
  if (nearRiver(x, z, 150)) {
    const river = riverAt(x, z);
    const half = floorHalf(river.s);
    const back = lerp(36 + 36 * river.wide, 5, inGut(river.s)) + 14 * river.wide * valueNoise(x / 38, z / 38, 7821);
    if (river.distance < half + back)
      h = lerp(river.floor, Math.max(h, river.level + 1.1), smoothstep(river.distance, half - 2, half + back));
  }
  if (about(BECK, x, z, 26)) {
    const { s, distance } = BECK.nearest(x, z);
    const level = beckLevel(s);
    const deep = lerp(0.35, 0.8, 1 - smoothstep(Math.abs(s - DIP), 12, 20));
    if (distance < 24 && s < BECK.length - 4)
      h = Math.min(
        h,
        lerp(level - deep, Math.max(h, level + 0.5), smoothstep(distance, BECK_HALF - 2, BECK_HALF + 13)),
      );
  }
  if (about(RILL, x, z, 26)) {
    const { s, distance } = RILL.nearest(x, z);
    const level = rillLevel(s);
    if (distance < 22) h = Math.min(h, lerp(level - 0.3, Math.max(h, level + 0.4), smoothstep(distance, 2.5, 13)));
  }
  const pool = Math.hypot(x - POOL.x, z - POOL.z) - POOL.radius;
  if (pool < 16)
    h = lerp(POOL.level - 1.5 * smoothstep(-pool, 0, 7) + 0.35 * smoothstep(pool, 0, 4), h, smoothstep(pool, 3, 16));
  const lagoon = outOfLagoon(x, z);
  if (lagoon < 40) {
    const shore = lagoon > 0 ? lagoon * 0.075 : Math.max(-4.5, lagoon * 0.13);
    h = lerp(LAGOON.level + shore, h, smoothstep(lagoon, 4, 38));
  }
  // The ice lies over all of that. Its front is laid as a mesh (see landmarks/highlands-ice.js), which stands before where the ground comes up.
  const behind = behindFront(x, z);
  if (behind > 0) {
    h = lerp(h, iceTop(x, z, behind), smoothstep(behind, 7, 17));
    // It is hollow over the cave, whose own ice is a mesh as well: the ground stays well outside its walls.
    if (behind > 4) h = lerp(PLAIN + 3.5, h, smoothstep(outOfCave(x, z), 1.5, 11));
  }
  return h;
}

/** How far to the side of a ravine in the mountains round it a point is, 0 in the bottom of one and 1 between two. */
function ravineAt(x, z) {
  const [u, v] = [x - MIDDLE.x, z - MIDDLE.z];
  const round = Math.atan2(v, u) * 460;
  return Math.abs(fractalNoise(round / 62 + 3.3, Math.hypot(u, v) / 520 + 1.9, 2, 7859) - 0.5) * 6;
}

/** How far into the tables a point `out` metres past the fence is: 0 at their foot, and their walls stand from 72 to 116. */
const intoTables = (x, z, out) =>
  // Their edges wander, and ravines run down through them, none as far from the next as the one before. At the fence they all begin level.
  out +
  smoothstep(out, 0, 95) *
    ((fractalNoise(x / 118 + 5.1, z / 118 + 2.4, 2, 7821) - 0.5) * 116 - 15 * smoothstep(ravineAt(x, z), 0.35, 0));

/**
 * The mountains round it: long flat tops with walls of dark rock under their edges and slopes of scree below, open to
 * the east where the river goes out and low in the south, before the road's shoulder. The ice comes down between them in the north-west.
 */
function ring(x, z, out) {
  const [u, v] = [x - MIDDLE.x, z - MIDDLE.z];
  const from = intoTables(x, z, out);
  const top = 96 + 52 * valueNoise(x / 210 + 0.7, z / 210 + 5.9, 7823);
  const table =
    top * (0.44 * smoothstep(from, 0, 82) + 0.42 * smoothstep(from, 72, 116) + 0.14 * smoothstep(from, 124, 210));
  // Between one table and the next the ground is low and shows what is behind.
  const gap = smoothstep(Math.abs(fractalNoise(x / 190 + 8.8, z / 190 + 1.1, 2, 7837) - 0.5), 0.015, 0.075);
  // Behind the fall that would leave a table's bare end and a needle of rock: there it is a notch in the edge of one long table instead.
  const [notch, needle] = [
    Math.exp(-(((u - 545) / 62) ** 2) - ((v - 158) / 62) ** 2),
    Math.exp(-(((u - 511) / 15) ** 2) - ((v - 187) / 15) ** 2),
  ];
  const river = smoothstep(Math.abs(v + 30), 60, 170);
  const east = lerp(1, 0.12 + 0.88 * river, smoothstep(u, 330, 420));
  const shoulder = 1 - 0.94 * Math.exp(-(((u - 20) / 150) ** 2)) * smoothstep(v, 300, 380);
  const ice = smoothstep(behindFront(x, z), -150, 6);
  return table * lerp(0.42 + 0.44 * notch, 1, gap) * (1 - 0.2 * needle) * east * shoulder * (1 - ice);
}

function water(x, z) {
  if (outOfLagoon(x, z) < 9 && behindFront(x, z) < 8) return LAGOON.level;
  if (nearRiver(x, z, 74)) {
    const { s, distance } = RIVER.nearest(x, z);
    if (distance < floorHalf(s) + 6) return riverLevel(s);
  }
  if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.radius + 3) return POOL.level;
  if (RILL.isNear(x, z, 5)) return rillLevel(RILL.nearest(x, z).s);
  if (BECK.isNear(x, z, BECK_HALF + 3)) return beckLevel(BECK.nearest(x, z).s);
  return -Infinity;
}

// --- Its colours --------------------------------------------------------------------------

const TONES = {
  sand: new THREE.Color('#37353a'),
  ash: new THREE.Color('#54504f'),
  damp: new THREE.Color('#2a2a2f'),
  moss: new THREE.Color('#7c8a3a'),
  lush: new THREE.Color('#8c9942'),
  deep: new THREE.Color('#54622d'),
  lava: new THREE.Color('#252326'),
  heath: new THREE.Color('#7d7a49'),
  gravel: new THREE.Color('#77777b'),
  silt: new THREE.Color('#5c6166'),
  snow: new THREE.Color('#eaf0f5'),
  ice: new THREE.Color('#d9e9f0'),
  thin: new THREE.Color('#a9d3e2'),
  basalt: new THREE.Color('#4a4540'),
  scree: new THREE.Color('#625a51'),
  ochre: new THREE.Color('#b98b52'),
  rose: new THREE.Color('#ab7463'),
  slate: new THREE.Color('#70726f'),
  cream: new THREE.Color('#d2c09a'),
  mint: new THREE.Color('#93ab8e'),
  crust: new THREE.Color('#c9c0ae'),
  verge: new THREE.Color('#7a7160'),
  rust: new THREE.Color('#b0703a'),
};
const band = new THREE.Color();

/** The hills' own colours, into `out`: broad bands that run aslant through all of them, soft at their edges. */
function hillColor(x, z, h, out) {
  const t =
    fractalNoise(x / 74 + 4.8 + h / 96, z / 88 + 2.1 - h / 120, 2, 7831) +
    (valueNoise(x / 19, z / 19, 7835) - 0.5) * 0.07;
  return out
    .copy(TONES.slate)
    .lerp(TONES.mint, smoothstep(t, 0.29, 0.35))
    .lerp(TONES.ochre, smoothstep(t, 0.38, 0.43))
    .lerp(TONES.cream, smoothstep(t, 0.5, 0.53))
    .lerp(TONES.rose, smoothstep(t, 0.55, 0.59))
    .lerp(TONES.ochre, smoothstep(t, 0.66, 0.71));
}

/** Snow on the mountains: whole on their tops, and what is left of the winter in long tongues down their ravines, more of it higher up. */
function streaks(x, z, h) {
  const up = smoothstep(h, PLAIN + 34, PLAIN + 100);
  const out = HIGHLANDS.outside(x, z);
  if (up <= 0 || out < 0) return 0;
  const edge = (valueNoise(x / 23, z / 23, 7865) - 0.5) * 14;
  const lid = smoothstep(intoTables(x, z, out) + edge, 104, 120) * smoothstep(h, PLAIN + 62, PLAIN + 84);
  const lies = fractalNoise(x / 31 + 8.2, z / 31 + 1.6, 2, 7861) - 0.5;
  return Math.max(
    lid,
    smoothstep(ravineAt(x, z) + lies * 0.9, 0.06 + 0.4 * up, 0.02 + up * 0.36) * smoothstep(up, 0.3, 0.42),
  );
}

/** How deep in one of the drifts of the southern slope a place is, below 0 outside them. They lie aslant, more of them further up, and none far past the fence. */
function driftAt(x, z) {
  const v = z - MIDDLE.z;
  const [a, b] = [x * 0.86 + z * 0.51, z * 0.86 - x * 0.51];
  // Two runs of it, each on a slant of its own, so that nothing of the squares it is made in shows in the edges.
  const lies =
    (fractalNoise(a / 44 + 1.2, b / 27 + 6.8, 2, 7839) + valueNoise(x / 37 - z / 61, z / 29 + x / 48, 7863)) / 2;
  // The traffic has packed it hard along the road over the top, and there it lies whole on both sides.
  const way = HIGHLANDS.road;
  const packed = way.isNear(x, z, 26) ? 1 - smoothstep(way.nearest(x, z).distance, 9, 26) : 0;
  return (
    lies -
    lerp(1.1, 0.5, smoothstep(v, 318, 385)) +
    0.3 * packed * smoothstep(v, 352, 372) -
    0.6 * smoothstep(HIGHLANDS.outside(x, z), -4, 14)
  );
}
/** The same in metres from the edge, so that the edge is as soft wherever it runs: of how steeply that rises there. */
function intoDrift(x, z) {
  const here = driftAt(x, z);
  if (here < -0.35 || here > 0.35) return Math.sign(here) * 9;
  const steep = Math.hypot(driftAt(x + 3, z) - here, driftAt(x, z + 3) - here) / 3;
  return here / Math.max(steep, 0.004);
}

/** Old snow that never quite goes: in the hollows of the southern slope, and in the gullies of the hills. */
function oldSnow(x, z, h) {
  const [u, v] = [x - MIDDLE.x, z - MIDDLE.z];
  const drift = fractalNoise(x / 34 + 1.2, z / 20 + 6.8, 2, 7839);
  const south = v > 296 ? smoothstep(intoDrift(x, z), -2.6, 2.6) : 0;
  const field = smoothstep(Math.hypot(u - 292, (v + 312) * 1.25) + (drift - 0.5) * 24, 32, 30);
  const high = smoothstep(h, PLAIN + 26, PLAIN + 44) * smoothstep(drift, 0.615, 0.63);
  return Math.max(south, v < -90 && HIGHLANDS.outside(x, z) < 0 ? Math.max(field, high) : 0, streaks(x, z, h));
}

function color(x, z, h, up, out) {
  const broad = fractalNoise(x / 90 + 1.4, z / 90 + 3.3, 2, 7843);
  const patch = fractalNoise(x / 40 + 5.6, z / 40 + 8.8, 2, 7841);
  out
    .copy(TONES.sand)
    .lerp(TONES.ash, smoothstep(broad, 0.46, 0.66) * 0.75)
    .lerp(TONES.damp, smoothstep(broad, 0.42, 0.3) * 0.7);
  let grass = 0;
  // Moss wherever water seeps, thin on the plain and thick towards the mountains' feet and up them.
  const outside = Math.max(0, HIGHLANDS.outside(x, z) + 46);
  const foot = smoothstep(outside, 0, 60) * (1 - smoothstep(h, PLAIN + 52, PLAIN + 92));
  const seep = fractalNoise(x / 88 + z / 260 + 3.1, z / 26 - x / 90 + 5.2, 2, 7855);
  // Its edges are ragged, with tongues of it out over the sand.
  const torn = (valueNoise(x / 11, z / 11, 7867) - 0.5) * 0.09 + (valueNoise(x / 4.7, z / 4.7, 7869) - 0.5) * 0.05;
  const mossy = Math.max(
    smoothstep(seep + torn, 0.67, 0.71) * 0.8,
    smoothstep(patch + torn + foot * 0.4 + smoothstep(outside, 44, 62) * 0.25, 0.58, 0.63) * foot,
  );
  band
    .copy(TONES.moss)
    .lerp(TONES.lush, smoothstep(broad, 0.4, 0.62))
    .lerp(TONES.deep, smoothstep(patch, 0.5, 0.36) * 0.6);
  out.lerp(band, mossy);
  grass = mossy * 0.2;
  const lava = lavaAt(x, z);
  if (lava > 0) {
    // One thick skin over the blocks, with the black rock showing in the cracks.
    const block = blocksAt(x, z);
    band.copy(TONES.moss).lerp(TONES.lush, smoothstep(patch, 0.42, 0.62) * 0.8);
    band.lerp(TONES.deep, (1 - smoothstep(block, 0.2, 0.7)) * 0.8).lerp(TONES.lava, 1 - smoothstep(block, 0.08, 0.42));
    // The track through it is of its black gravel, and so is the verge.
    const track = loop.isNear(x, z, 7) ? 1 - smoothstep(loop.nearest(x, z).distance, 3.4, 7) : 0;
    out.lerp(band, smoothstep(lava, 0.05, 0.4) * (1 - track * 0.85));
    grass *= 1 - lava;
  }
  const hills = smoothstep(hillsAt(x, z), 1.5, 9);
  if (hills > 0) {
    out.lerp(hillColor(x, z, h, band), hills);
    grass *= 1 - hills;
  }
  if (hard.isNear(x, z, 12)) {
    const { s, distance } = hard.nearest(x, z);
    const clay = smoothstep(s, 322, 334) * (1 - smoothstep(s, 354, 366)) * (1 - smoothstep(distance, 5, 11));
    out.lerp(band.copy(TONES.rose).multiplyScalar(0.62), clay);
  }
  const spring = 1 - smoothstep(Math.hypot(x - GEYSER.x, z - GEYSER.z) + (patch - 0.5) * 40, 22, 46);
  if (spring > 0) {
    band.copy(TONES.crust).lerp(TONES.rust, smoothstep(valueNoise(x / 9, z / 21, 7845), 0.6, 0.8) * 0.8);
    out.lerp(band, spring);
    grass *= 1 - spring;
  }
  // Grey clay round the mud pots.
  const clay = 1 - smoothstep(Math.hypot(x - MUD.x, z - MUD.z) + (patch - 0.5) * 24, 9, 17);
  if (clay > 0) {
    out.lerp(band.copy(TONES.crust).multiplyScalar(0.62), clay);
    grass *= 1 - clay;
  }
  if (nearRiver(x, z, 96)) {
    const { s, distance, level } = riverAt(x, z);
    const half = floorHalf(s);
    const stony = 1 - smoothstep(distance, half - 2, half + 22);
    band.copy(TONES.gravel).lerp(TONES.silt, 1 - smoothstep(h - level, 0.08, 0.5));
    out.lerp(band, stony);
    grass *= 1 - stony;
  }
  const lagoon = outOfLagoon(x, z);
  if (lagoon < 30) out.lerp(TONES.silt, (1 - smoothstep(lagoon, 2, 26)) * 0.85);
  for (const [path, half] of [
    [BECK, BECK_HALF],
    [RILL, 3],
  ])
    if (path.isNear(x, z, 16)) {
      const wet = 1 - smoothstep(path.nearest(x, z).distance, half, half + 9);
      out.lerp(TONES.silt, wet * 0.7);
      grass *= 1 - wet;
    }
  if (overCliff(x, z) > 3) out.lerp(band.copy(TONES.moss).lerp(TONES.heath, smoothstep(patch, 0.4, 0.6)), 0.85);
  // Beside the road over the shoulder lies what its traffic has thrown out: pale grit, which shows where the snow is thin.
  if (z > MIDDLE.z + 280 && HIGHLANDS.road.isNear(x, z, 14))
    out.lerp(
      TONES.verge,
      0.75 * smoothstep(z - MIDDLE.z, 280, 330) * (1 - smoothstep(HIGHLANDS.road.nearest(x, z).distance, 5, 13)),
    );
  const snow = oldSnow(x, z, h) * smoothstep(up, 0.6, 0.8);
  out.lerp(TONES.snow, snow);
  grass *= 1 - snow;
  out.multiplyScalar(0.93 + 0.14 * valueNoise(x / 10, z / 10, 7847));
  const ice = iceAt(x, z);
  // The floor of the cave is the river's stones, with a skin of ice over them here and there.
  const inCave = ice > 0 ? 1 - smoothstep(outOfCave(x, z), 1, 6) : 0;
  if (inCave > 0) {
    band.copy(TONES.gravel).lerp(TONES.thin, smoothstep(valueNoise(x / 5, z / 8, 7853), 0.45, 0.75) * 0.6);
    out.lerp(band, inCave);
  }
  if (ice > 0) {
    // White on top, with long blue cracks across the way it moves and the grey of old ash.
    const behind = behindFront(x, z);
    const crack = Math.abs(fractalNoise(x / 46 + behind / 30, z / 46 + 3.7, 2, 7849) - 0.5);
    band
      .copy(TONES.snow)
      .lerp(TONES.ice, 0.5)
      .lerp(TONES.thin, (1 - smoothstep(crack, 0.01, 0.05)) * 0.75)
      .lerp(
        TONES.gravel,
        smoothstep(valueNoise(behind / 26, broad * 3, 7851), 0.68, 0.86) * (1 - smoothstep(behind, 60, 170)) * 0.35,
      );
    out.lerp(band, ice * (1 - inCave));
  }
  return grass * (1 - ice);
}

/** Bare rock: the hills' own colours where they are steep, ice where the glacier is, and dark basalt, with scree under it, elsewhere. */
function stone(x, z, h, out) {
  out.copy(TONES.basalt).lerp(TONES.scree, valueNoise(x / 27, z / 27 + h / 9, 7853));
  // The walls of the tables lie in beds, one over the other.
  out.multiplyScalar(0.86 + 0.3 * valueNoise(h / 7.5, x / 160 + z / 160, 7857));
  const hills = smoothstep(hillsAt(x, z), 1.5, 9);
  if (hills > 0) out.lerp(hillColor(x, z, h, band), hills);
  else out.lerp(TONES.snow, streaks(x, z, h));
  return out.lerp(TONES.ice, iceAt(x, z));
}

export const HIGHLANDS = layLand({
  id: 'highlands',
  side: 'north',
  ...MIDDLE,
  half: { x: 400, z: 420 },
  level: PLAIN + 50,
  snowy: true,
  snowline: SNOWLINE,
  box: { x0: -1310, x1: 220, z0: -3190, z1: -1800 },
  lies: 8,
  // The way up to where it starts is long, and not to be seen from the roads below.
  winds: 170,
  // From the track up to the weather station, north over the snowfield and its fence, through a gap in the highest
  // of the mountains, up to the shoulder where all of the land lies before it, and down in two bends to the plain.
  road: [
    [-61.8, -1427.6],
    [-60, -1444],
    [-54, -1480],
    [-44, -1540],
    [-32, -1610],
    [-20, -1690],
    [-14, -1750],
    [-14, -1800],
    [-28, -1880],
    [-70, -1950],
    [-138, -2000],
    [-216, -2034],
    [-296, -2066],
    ...places([
      [226, 462],
      [156, 443],
      [112, 417],
      [87, 381],
      [66, 346],
      [78, 306],
      [70, 272],
    ]),
    onLoop(40, 250),
  ],
  keys: [
    [-54, -1480, 197],
    [-32, -1610, 212],
    [-14, -1750, 214],
    [-28, -1880, 208],
    [-216, -2034, 184],
    [-374, -2098, 177],
    [-478, -2140, PLAIN + 19],
    [-508, -2166, PLAIN + 19],
    [-541, -2298, PLAIN + 1.9],
  ],
  ways: [
    { id: 'highlands-loop', kind: 'track', closed: true, points: LOOP, tones: BLACK, ford },
    {
      id: 'highlands-ridge',
      kind: 'track',
      points: HARD,
      tones: { worn: '#6d5f52', ownRock: true, inward: true },
      keys: [
        [...HARD[0], PLAIN + 3],
        [...place([302, -152]), PLAIN + 9.5],
        [...place([345, -212]), PLAIN + 16.8],
        [...place([334, -240]), PLAIN + 18],
        [...place([325, -264]), PLAIN + 14],
        [...place([312, -286]), PLAIN + 18.4],
        [...place([290, -311]), PLAIN + 20.2],
        [...place([180, -342]), PLAIN + 30.5],
        [...place([152, -340]), PLAIN + 30.5],
        [...place([84, -220]), PLAIN + 4.2],
        [...HARD.at(-1), PLAIN + 2.5],
      ],
    },
    // Off the loop round the inside of the horseshoe, behind the fall, and back to it.
    {
      id: 'highlands-fall',
      kind: 'track',
      tones: BLACK,
      points: [
        onLoop(246, 180),
        ...places([
          [272, 181],
          [306, 171],
          [328, 160],
          [340, 143],
          [342, 126],
          [337, 108],
          [322, 94],
          [300, 88],
          [274, 86],
        ]),
        onLoop(252, 84),
      ],
    },
    // In under the ice, to where the cave is wide enough to turn in.
    {
      id: 'highlands-cave',
      kind: 'track',
      tones: BLACK,
      points: [onLoop(-262, -34), ...places(CAVE)],
      keys: [
        [...onLoop(-262, -34), PLAIN + 8],
        [...place([-326, -96]), PLAIN + 4],
        [...place([-346, -192]), PLAIN + 3.4],
      ],
    },
    // Along the lagoon's shore, past the camp.
    {
      id: 'highlands-shore',
      kind: 'track',
      tones: BLACK,
      points: [
        onLoop(-56, -204),
        ...places([
          [-74, -240],
          [-104, -262],
          [-131, -250],
          [-137, -222],
          [-130, -190],
        ]),
        onLoop(-116, -160),
      ],
    },
  ],
  // On the shore of the lagoon, with the ice across the water.
  campsite: { ...spot({ x: -125, z: -222 }), heading: 0.06 },
  stalls: HELD.map(zone => ({ ...zone, kind: 'bog', track: 'highlands-ridge' })),
  anchors: HELD.flatMap(({ id, from, to }) =>
    [from - 10.5, to + 10.5].map(s => {
      const { x, z } = hard.offset(s, 6);
      return { x, z, pitch: id, own: true };
    }),
  ),
  lookouts: [
    {
      id: 'highlands-crest',
      ...LOOKOUT,
      radius: 11,
      // As far round as the slope behind leaves the camera room.
      bearing: Math.atan2(-222, 260),
      zoom: 1.7,
      pitch: 0.1,
    },
  ],
  ownWater: true,
  ground,
  ring,
  water,
  waterColor: '#7f9aa4',
  // The black sand is packed firm: anybody may leave the track and drive over it.
  surface(x, z) {
    if (nearRiver(x, z, 60)) {
      const { s, distance } = RIVER.nearest(x, z);
      if (distance < floorHalf(s)) return 'gravel';
    }
    if (oldSnow(x, z, PLAIN) > 0.5) return 'packed';
    return lavaAt(x, z) > 0.3 || hillsAt(x, z) > 6 ? null : 'wetsand';
  },
  stone,
  color,
  nature(x, z) {
    const fall = 1 - smoothstep(Math.hypot(x - POOL.x, z - POOL.z), 14, 150);
    let river = 0;
    if (nearRiver(x, z, 110)) river = (1 - smoothstep(RIVER.nearest(x, z).distance, 25, 110)) * 0.6;
    return { high: 1, river: Math.max(river, fall) };
  },
});
HIGHLANDS.ways[0].tones = ROAD;

/** What the things that stand there are placed by. */
export const HIGHLANDS_LIE = {
  middle: MIDDLE,
  place,
  plain: PLAIN,
  river: RIVER,
  riverAt,
  riverLevel,
  floorHalf,
  gut: { from: GUT, to: WIDENS },
  beck: { path: BECK, level: beckLevel, half: BECK_HALF, dip: DIP },
  rill: { path: RILL, level: rillLevel },
  pool: POOL,
  cliff: CLIFF,
  hollow: HOLLOW,
  plateauAt,
  overCliff,
  lagoon: LAGOON,
  outOfLagoon,
  front: FRONT,
  behindFront,
  snowAt: oldSnow,
  brink: BRINK,
  iceTop,
  iceAt,
  geyser: GEYSER,
  mud: MUD,
  hillsAt,
  lavaAt,
  blocksAt,
  lookout: LOOKOUT,
};
