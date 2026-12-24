// The northwoods, far out past the rock town to the north, on the other side of a snowy pass: a wide
// valley of spruce, birch and open tundra in its autumn colours, under a far white range. The road
// comes down to it past a chain of still lakes. A wide gravel river runs across the middle from the
// east, in one bed over its rapids and then in three over the open bars, where the track fords them one
// after another; on the far side are a clearing by the water, a long low ridge and a beavers' pond, and
// a trestle bridge brings the track back over. This file is its site, its ways, how its ground lies
// and what colour it is; what stands and grows there is in landmarks/northwoods.js.
import * as THREE from 'three';
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { layLand, mountainsRound } from './landsite.js';
import { createPath } from './path.js';

/** Roughly how high the ground lies where the road comes in; it falls away to the river from there. */
const FLOOR = 88;

// --- The river ----------------------------------------------------------------------------

/** The middle of the river's valley, from where it comes round a spur in the east to where it goes round another in the west. */
const VALLEY = createPath(
  [
    [1376, -2925],
    [1318, -2850],
    [1235, -2745],
    [1155, -2668],
    [1060, -2632],
    [985, -2603],
    [905, -2566],
    [820, -2548],
    [740, -2560],
    [660, -2572],
    [590, -2560],
    [510, -2540],
    [440, -2545],
    [380, -2590],
    [325, -2670],
    [285, -2760],
  ],
  { spacing: 2 },
);
/**
 * The place along the valley nearest a point, `{ s, distance, across, x }`: `across` is how far to the
 * side of its middle the point is, and `x` where that place lies, which says how the river is there. The
 * whole length of it is looked along, as its floor reaches further out than a path's own lookup is exact.
 */
function besideRiver(x, z) {
  const { samples } = VALLEY;
  const off = i => (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2;
  let best = 0;
  let least = Infinity;
  const look = (from, to, step) => {
    for (let i = Math.max(0, from); i < Math.min(samples.length, to); i += step) {
      const d = off(i);
      if (d < least) [least, best] = [d, i];
    }
  };
  look(0, samples.length, 12);
  look(best - 11, best + 12, 1);
  const at = samples[best];
  const side = (x - at.x) * -at.dz + (z - at.z) * at.dx;
  const distance = Math.sqrt(least);
  return { s: at.s, distance, across: Math.sign(side) * distance, x: at.x };
}

/** How high the river stands above its rapids and below them, and where along it, by x, they are. */
const RAPIDS = { high: 76.4, low: 75, from: 962, to: 924 };

/** How far the river has spread over its bars at a point along it: 0 in one bed, 1 in three. */
const spread = x => smoothstep(x, 440, 515) * (1 - smoothstep(x, 850, 920));
const riverLevel = x => lerp(RAPIDS.low, RAPIDS.high, clamp((x - RAPIDS.to) / (RAPIDS.from - RAPIDS.to), 0, 1));
/** Half the width of the river's stony floor, bars and all. */
const floorHalf = x => lerp(17, 62, spread(x));
/** Where the three beds lie, as metres to the side of the valley's middle, and half as wide as each is. */
const BEDS = [
  { at: x => -39 + 9 * Math.sin(x / 43), half: 9.5 },
  { at: x => 2 + 10 * Math.sin(x / 34 + 1.2), half: 10 },
  { at: x => 40 + 8 * Math.sin(x / 51 + 2.4), half: 9.5 },
];

/**
 * The river at a point: how far to the side of its middle that is, how far along it, how high the
 * water stands, and how high its floor lies under and between the beds.
 */
function riverAt(x, z) {
  const { s, distance, across, x: down } = besideRiver(x, z);
  const wide = spread(down);
  const level = riverLevel(down);
  // In the nearest bed `within` is above 0: 1 in its middle and 0 at its edge.
  let within = -Infinity;
  for (const { at, half } of BEDS) {
    const off = (across - at(down) * wide) / lerp(12, half, wide);
    within = Math.max(within, 1 - off * off);
  }
  const deep = lerp(1.7, 0.42, wide);
  const stones = fractalNoise(x / 21 + 2.2, z / 21 + 7.1, 2, 7411);
  const floor =
    within > 0
      ? level - deep * Math.min(1, within * 1.5)
      : level + (0.24 + 0.62 * stones) * (1 - Math.exp(within * 0.9));
  return { s, across, distance, x: down, wide, level, within, floor };
}

// --- The still water ----------------------------------------------------------------------

/** The chain of lakes below the road, the pond behind the beavers' dam and the one the dredge dug itself into. */
const LAKES = [
  { id: 'mirror', x: 668, z: -2398, rx: 78, rz: 38, level: 80.2, seed: 1.3 },
  { id: 'middle', x: 797, z: -2424, rx: 41, rz: 28, level: 79.8, seed: 4.1 },
  { id: 'far', x: 584, z: -2453, rx: 29, rz: 15, level: 79, seed: 7.7 },
  { id: 'beavers', x: 957, z: -2692, rx: 45, rz: 27, level: 79.4, seed: 2.9 },
  { id: 'dredge', x: 1006, z: -2452, rx: 37, rz: 27, level: 78.8, seed: 9.4 },
];

/** How far a point is out from a lake's shore, negative over its water: about right within a few tens of metres. */
function outOf({ x: cx, z: cz, rx, rz, seed }, x, z) {
  const [dx, dz] = [(x - cx) / rx, (z - cz) / rz];
  const from = Math.hypot(dx, dz);
  if (from > 4) return 200;
  const bays = (valueNoise(x / 19 + seed, z / 19 + seed, 7417) - 0.5) * 13;
  return ((from - 1) * from * Math.min(rx, rz) * Math.max(rx, rz)) / Math.max(1, Math.hypot(dx * rz, dz * rx)) + bays;
}

/** The lake nearest a point and how far out from its shore that is. */
function lakeAt(x, z) {
  let near = { lake: null, out: 200 };
  for (const lake of LAKES) {
    if (Math.abs(x - lake.x) > lake.rx + 75 || Math.abs(z - lake.z) > lake.rz + 75) continue;
    const out = outOf(lake, x, z);
    if (out < near.out) near = { lake, out };
  }
  return near;
}

// --- The ground ---------------------------------------------------------------------------

/** The long low ridge along the north, which the fire lookout stands on: along it from its middle, and how steeply it falls. */
const RIDGE = { x: 800, z: -2826, height: 23, reach: 215 };
const ridgeAt = (x, z) => {
  const along = Math.abs(x - RIDGE.x);
  const crest = Math.max(0, 1 - Math.max(0, along - 14) / RIDGE.reach);
  const off = z - RIDGE.z;
  return RIDGE.height * crest * (off > 0 ? 1 - smoothstep(off, 9, 100) : 1 - smoothstep(-off, 16, 110) * 0.6);
};

/** The heaps of washed stones the dredge left behind it: long curved rows round its pond, to the north and the west. */
function tailingsAt(x, z) {
  const [dx, dz] = [x - 1006, z + 2452];
  const r = Math.hypot(dx * 0.86, dz);
  if (r < 38 || r > 92) return 0;
  const angle = Math.atan2(-dz, dx);
  const turned = smoothstep(angle, 0.75, 1.15) * (1 - smoothstep(angle, 2.75, 3.1));
  const rows = Math.sin(((r - 40) / 16) * Math.PI) ** 2;
  return (
    rows *
    turned *
    (0.55 + 0.6 * valueNoise(x / 13, z / 13, 7433)) *
    smoothstep(r, 38, 46) *
    (1 - smoothstep(r, 80, 92))
  );
}

/** The brook out of the beavers' pond to the river, and how far along it their dam stands. */
const BROOK = createPath(
  [
    [925, -2686],
    [912, -2675],
    [900, -2656],
    [893, -2634],
    [891, -2612],
    [894, -2590],
  ],
  { spacing: 2 },
);
const DAM = 15;
/** How high the brook's bed lies `s` metres along it, and how high its water stands over that. */
const brookBed = s => lerp(78.3, 74.75, smoothstep(s, 4, BROOK.length - 6));
const BROOK_DEEP = 0.24;
/** The nearest place along the brook below the dam to a point within `reach` of it, or null. */
function brookAt(x, z, reach = 13) {
  if (!BROOK.isNear(x, z, reach)) return null;
  const { s, distance } = BROOK.nearest(x, z);
  return { s, distance };
}

/** Ground trodden or dug level for what stands on it: `{ x, z, h, r }`, flat within `r` metres and eased in over as far again. */
const LEVELLED = [
  { x: 656, z: -2673, h: 78.55, r: 9 },
  { x: 1087, z: -2723, h: 81, r: 8 },
  { x: 800, z: -2846, h: 103.2, r: 7 },
  { x: 890, z: -2446, h: 80.1, r: 8 },
];

function ground(x, z) {
  const rolling = (fractalNoise(x / 150 + 6.1, z / 150 + 2.7, 2, 7307) - 0.5) * 7;
  const hummocks = (fractalNoise(x / 33 + 1.3, z / 33 + 8.8, 2, 7309) - 0.5) * 1.6;
  let h =
    78.6 +
    (FLOOR - 78.6) * smoothstep(z, -2462, -2262) +
    2.4 * smoothstep(z, -2640, -2760) +
    (rolling + hummocks) * smoothstep(z, -2235, -2290) +
    ridgeAt(x, z) +
    tailingsAt(x, z) * 3.4;
  // The lakes, each in a shallow bowl with a gentle shore.
  const { lake, out } = lakeAt(x, z);
  if (lake) {
    const shore = out > 0 ? out * 0.07 : Math.max(-2.4, out * 0.13);
    h = lerp(lake.level + shore, h, smoothstep(out, 6, 46));
  }
  // And the river's floor, with its banks up from it.
  const river = riverAt(x, z);
  const half = floorHalf(river.x);
  if (river.distance < half + 62) {
    // Its banks lie back further where the track goes down to the ford.
    const back = 24 + 14 * valueNoise(x / 40, z / 40, 7437) + 20 * (1 - smoothstep(Math.abs(x - 530), 18, 60));
    const bank = smoothstep(river.distance, half - 2, half + back);
    h = lerp(river.floor, h, bank);
  }
  const brook = brookAt(x, z);
  if (brook) h = Math.min(h, lerp(brookBed(brook.s), h, smoothstep(brook.distance, 3, 12.5)));
  for (const at of LEVELLED) {
    const from = Math.hypot(x - at.x, z - at.z);
    if (from < at.r * 2.2) h = lerp(at.h, h, smoothstep(from, at.r, at.r * 2.2));
  }
  return h;
}

/** The mountains at its back, towards the pass, and the low fells everywhere else, with the river's way through them. */
const behind = mountainsRound({ height: 165, reach: 270, seed: 7321 });
function ring(x, z, out) {
  const south = smoothstep(z, -2370, -2190);
  const swell = fractalNoise(x / 175 + 3.1, z / 175 + 5.5, 2, 7323);
  const fells = 56 * smoothstep(out, 0, 190) * (0.42 + 0.95 * swell);
  const river = besideRiver(x, z).distance;
  return lerp(fells * smoothstep(river, 14, 95), behind(x, z, out), south);
}

function water(x, z) {
  // Below the dam there is only the brook.
  const brook = brookAt(x, z, 5);
  if (brook && brook.s > DAM && brook.s < BROOK.length - 12) return brookBed(brook.s) + BROOK_DEEP;
  const { lake, out } = lakeAt(x, z);
  if (lake && out < 9) return lake.level;
  // The river's own sheet stops short of the lakes, whose water stands higher.
  const river = besideRiver(x, z);
  return river.distance < floorHalf(river.x) + 6 ? riverLevel(river.x) : -Infinity;
}

// --- The ways -----------------------------------------------------------------------------

const LOOP = [
  [800, -2331],
  [735, -2322],
  [662, -2319],
  [588, -2334],
  [532, -2375],
  [508, -2430],
  [518, -2486],
  [534, -2545],
  [548, -2606],
  [582, -2664],
  [645, -2698],
  [720, -2703],
  [790, -2712],
  [862, -2738],
  [930, -2762],
  [1000, -2758],
  [1052, -2718],
  [1062, -2668],
  [1050, -2620],
  [1041, -2572],
  [1062, -2515],
  [1090, -2452],
  [1064, -2390],
  [1006, -2347],
  [936, -2333],
  [866, -2329],
];
const loop = createPath(LOOP, { closed: true });
const along = (x, z) => loop.nearest(x, z).s;

const DIRT = { worn: '#746b5b' };

const TONES = {
  moss: new THREE.Color('#5e6a43'),
  straw: new THREE.Color('#878160'),
  rust: new THREE.Color('#85583d'),
  crimson: new THREE.Color('#733b31'),
  lichen: new THREE.Color('#a3a58f'),
  needles: new THREE.Color('#514f33'),
  sedge: new THREE.Color('#7d7a60'),
  gravel: new THREE.Color('#a3a29a'),
  sand: new THREE.Color('#b5ae9b'),
  wet: new THREE.Color('#666a63'),
  peat: new THREE.Color('#4f3f2e'),
};

/** How thick the spruces stand, from 0 on the open tundra in the west to 1 in the north-east. */
export function spruces(x, z) {
  const lie = smoothstep(x, 560, 1000) * 0.17 + smoothstep(z, -2600, -2700) * 0.12;
  const stands = fractalNoise(x / 95 + 4.4, z / 95 + 1.7, 2, 7363);
  return smoothstep(stands + lie, 0.56, 0.74);
}

/** And the birches: in groves along the river's far bank, about the clearing, and here and there by the lakes. */
export function birches(x, z) {
  const groves = fractalNoise(x / 70 + 9.2, z / 70 + 3.3, 2, 7367);
  const bank = 1 - smoothstep(Math.abs(z + 2668), 18, 62);
  return smoothstep(groves + bank * 0.24, 0.6, 0.76);
}

export const NORTHWOODS = layLand({
  id: 'northwoods',
  side: 'north',
  x: 800,
  z: -2560,
  half: { x: 350, z: 320 },
  level: 82,
  snowy: true,
  box: { x0: 260, x1: 1380, z0: -3130, z1: -1800 },
  lies: 290,
  // From the track along the top of the rock town's scarp, north over the heath and its fence, through
  // a canyon in the mountains and down on the far side.
  road: [
    [1022, -1040.6],
    [1022, -1064],
    [1025, -1130],
    [1024, -1220],
    [1016, -1298],
    [1002, -1370],
    [992, -1440],
    [986, -1520],
    [982, -1620],
    [978, -1720],
    [970, -1800],
    [950, -1890],
    [920, -1970],
    [890, -2050],
    [890, -2130],
    [880, -2210],
    [852, -2272],
    [812, -2326],
  ],
  keys: [
    [986, -1520, 122],
    [974, -1760, 124],
    [950, -1890, 120],
    [880, -2210, FLOOR + 2],
  ],
  ways: [
    // Round the whole of it: along the lakes, over the open tundra and through the river, under the
    // ridge, over the bridge and back past the dredge.
    {
      id: 'northwoods-loop',
      kind: 'track',
      closed: true,
      points: LOOP,
      tones: DIRT,
      ford: (x, z) => {
        const river = besideRiver(x, z);
        return x < 700 ? 1 - smoothstep(river.distance, floorHalf(river.x) + 2, floorHalf(river.x) + 30) : 0;
      },
    },
    // Off it through the clearing with the old bus.
    {
      id: 'northwoods-clearing',
      kind: 'track',
      tones: DIRT,
      points: [
        [loop.at(along(590, -2670)).x, loop.at(along(590, -2670)).z],
        [618, -2668],
        [650, -2657],
        [688, -2662],
        [712, -2682],
        [loop.at(along(742, -2706)).x, loop.at(along(742, -2706)).z],
      ],
    },
    // Up one end of the ridge, along the top past the fire lookout and down the other.
    {
      id: 'northwoods-ridge',
      kind: 'track',
      tones: DIRT,
      points: [
        [loop.at(along(612, -2683)).x, loop.at(along(612, -2683)).z],
        [592, -2720],
        [588, -2768],
        [618, -2810],
        [680, -2824],
        [740, -2822],
        [800, -2829],
        [860, -2822],
        [925, -2828],
        [985, -2816],
        [1010, -2786],
        [loop.at(along(1012, -2752)).x, loop.at(along(1012, -2752)).z],
      ],
    },
    // And from the bridge down the near bank past the rapids, and back to the road by the hot spring.
    {
      id: 'northwoods-rapids',
      kind: 'track',
      tones: DIRT,
      points: [
        [loop.at(along(1042, -2562)).x, loop.at(along(1042, -2562)).z],
        [1010, -2557],
        [968, -2558],
        [932, -2540],
        [898, -2508],
        [872, -2468],
        [862, -2420],
        [868, -2370],
        [loop.at(along(852, -2329)).x, loop.at(along(852, -2329)).z],
      ],
    },
  ],
  spans: [
    {
      id: 'northwoods-trestle',
      style: 'trestle',
      way: 'northwoods-loop',
      from: along(1057, -2652),
      to: along(1043, -2592),
      width: 4.6,
      arch: 0.5,
      under: true,
    },
  ],
  lookouts: [{ id: 'northwoods-ridge', x: 800, z: -2827, radius: 10, bearing: 0, zoom: 1.6 }],
  ownWater: true,
  ground,
  ring,
  water,
  waterColor: '#6f9aa0',
  surface(x, z) {
    const { lake, out } = lakeAt(x, z);
    if (lake?.id === 'beavers' && out < 7) return 'mud';
    const river = besideRiver(x, z);
    if (river.distance < floorHalf(river.x)) return 'gravel';
    return tailingsAt(x, z) > 0.2 ? 'gravel' : null;
  },
  color(x, z, h, up, out) {
    const broad = fractalNoise(x / 72, z / 72, 2, 7351);
    const lichen = smoothstep(fractalNoise(x / 30 + 3.3, z / 30 + 6.6, 2, 7331), 0.5, 0.72);
    const berry = smoothstep(fractalNoise(x / 21 + 8.1, z / 21 + 0.9, 2, 7333), 0.5, 0.68);
    const trees = Math.max(spruces(x, z), birches(x, z) * 0.5);
    out
      .copy(TONES.moss)
      .lerp(TONES.straw, smoothstep(broad, 0.36, 0.62) * 0.75)
      .lerp(TONES.rust, berry * 0.75 * (1 - trees * 0.7))
      .lerp(TONES.crimson, berry * smoothstep(broad, 0.42, 0.6) * 0.65 * (1 - trees))
      .lerp(TONES.lichen, lichen * 0.55)
      .lerp(TONES.needles, trees * 0.6);
    // Higher up there is more lichen and bare stone than anything else.
    out.lerp(TONES.lichen, smoothstep(h, 92, 108) * 0.6);
    // Mottled all over, darker in the hollows between the hummocks.
    out.multiplyScalar(0.84 + 0.32 * valueNoise(x / 10.5 + 5.7, z / 10.5 + 2.3, 7347));
    let grass = (1 - lichen * 0.6) * (1 - smoothstep(h, 96, 112) * 0.7);
    const bare = (tone, amount) => {
      out.lerp(tone, amount);
      grass *= 1 - amount;
    };
    const heaps = smoothstep(tailingsAt(x, z), 0.05, 0.3);
    if (heaps > 0) bare(TONES.gravel, heaps * 0.95);
    const { lake, out: ashore } = lakeAt(x, z);
    if (lake) {
      out.lerp(TONES.sedge, (1 - smoothstep(ashore, 5, 18)) * 0.8);
      bare(lake.id === 'beavers' ? TONES.peat : TONES.wet, 1 - smoothstep(ashore, 0, 5));
    }
    const river = riverAt(x, z);
    const half = floorHalf(river.x);
    if (river.distance < half + 16) {
      const stony = 1 - smoothstep(river.distance, half - 3, half + 11);
      const dry = smoothstep(h, river.level + 0.12, river.level + 0.5);
      out.lerp(TONES.wet, stony * (1 - dry));
      grass *= 1 - stony;
      out.lerp(TONES.gravel, stony * dry * 0.95);
      out.lerp(TONES.sand, stony * dry * smoothstep(valueNoise(x / 17, z / 17, 7441), 0.5, 0.85) * 0.7);
    }
    return grass;
  },
  nature(x, z) {
    const river = besideRiver(x, z).distance;
    const rapids = Math.hypot(x - 943, z + 2583);
    const { out } = lakeAt(x, z);
    return {
      woods: 0.25 + 0.45 * spruces(x, z),
      high: 0.25 + 0.4 * smoothstep(ridgeAt(x, z), 8, 20),
      river: Math.max(0.7 * (1 - smoothstep(river, 25, 110)), 0.95 * (1 - smoothstep(rapids, 15, 90))),
      falls: 0.35 * (1 - smoothstep(rapids, 10, 70)),
      sea: 0.18 * (1 - smoothstep(out, 4, 30)),
    };
  },
});

/** What the things that stand there are placed by. */
export const NORTHWOODS_LIE = {
  valley: VALLEY,
  rapids: RAPIDS,
  lakes: Object.fromEntries(LAKES.map(lake => [lake.id, lake])),
  ridge: RIDGE,
  besideRiver,
  riverAt,
  lakeAt,
  floorHalf,
  tailingsAt,
  brook: { path: BROOK, dam: DAM, level: s => brookBed(s) + BROOK_DEEP },
};
