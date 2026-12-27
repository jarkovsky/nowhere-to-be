// The swamp, far out past the lakeland to the south: warm, wet, level country, more water than land,
// shallow enough to drive through. A gravel causeway goes round it, a wet track winds through the
// middle, wheels in the water, a dry one through a hammock of palms, and one more over an old mound of
// shells, the only high ground there is. This file is its site, its ways, how its ground lies and what
// colour it is; what stands and grows there is in landmarks/swamp.js.
import * as THREE from 'three';
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { layLand, mountainsRound } from './landsite.js';
import { createPath } from './path.js';

/** How high the swamp's water stands. */
export const WATER = 13.6;

const TONES = {
  grass: new THREE.Color('#646f3d'),
  fresh: new THREE.Color('#7a8446'),
  sedge: new THREE.Color('#978452'),
  moss: new THREE.Color('#586334'),
  leaves: new THREE.Color('#735434'),
  earth: new THREE.Color('#5d4a31'),
  mud: new THREE.Color('#3f3324'),
  silt: new THREE.Color('#2a281d'),
  sand: new THREE.Color('#c9b98f'),
  woods: new THREE.Color('#4f5a34'),
};
const tone = new THREE.Color();

/** The causeway, the wet track through the middle, and the two dry ones off to the sides. */
const POINTS = {
  loop: [
    [800, 2320],
    [880, 2320],
    [960, 2346],
    [1030, 2392],
    [1070, 2470],
    [1050, 2556],
    [1076, 2640],
    [1036, 2724],
    [950, 2764],
    [872, 2750],
    [790, 2790],
    [700, 2804],
    [612, 2766],
    [562, 2690],
    [582, 2604],
    [538, 2516],
    [554, 2424],
    [628, 2362],
    [716, 2338],
  ],
  ford: [
    [716, 2338],
    [722, 2388],
    [700, 2446],
    [702, 2512],
    [748, 2570],
    [752, 2640],
    [700, 2690],
    [680, 2744],
    [700, 2804],
  ],
  hammock: [
    [1076, 2640],
    [1108, 2676],
    [1118, 2734],
    [1078, 2794],
    [1010, 2822],
    [930, 2812],
    [872, 2750],
  ],
  mound: [
    [562, 2690],
    [530, 2684],
    [500, 2650],
    [490, 2602],
    [494, 2552],
    [512, 2520],
    [538, 2516],
  ],
};
const LOOP = createPath(POINTS.loop, { closed: true });
const FORD = createPath(POINTS.ford);
const DRY = [POINTS.hammock, POINTS.mound].map(points => createPath(points));

/**
 * The dry places, each an oval `rx` by `rz` metres from its middle to its edge and `height` metres
 * above the water: the glade of the giant cypress, the rise the boat lies over, the palms' hammock,
 * and a few with no more on them than trees.
 */
export const HAMMOCKS = {
  glade: { x: 660, z: 2540, rx: 40, rz: 36, height: 0.5 },
  boat: { x: 744, z: 2436, rx: 26, rz: 24, height: 0.55 },
  palms: { x: 1088, z: 2748, rx: 58, rz: 92, height: 0.85 },
  north: { x: 900, z: 2274, rx: 40, rz: 22, height: 0.6 },
  west: { x: 512, z: 2380, rx: 40, rz: 46, height: 0.6 },
  south: { x: 640, z: 2830, rx: 52, rz: 24, height: 0.6 },
};

/** The lagoon, too deep to drive into, and the strand of cypresses standing in the middle of it. */
export const LAGOON = { x: 905, z: 2545, rx: 92, rz: 116, depth: 1.7 };
export const STRAND = { x: 894, z: 2540, rx: 22, rz: 46 };
/** The spring the manatees come to, clear and blue over white sand. */
export const SPRING = { x: 648, z: 2706, radius: 17, depth: 1.9 };
/** The mound of shells the track goes over. */
export const MOUND = { x: 490, z: 2602, rx: 34, rz: 78, height: 7.6 };
/** The sloughs that run out of the lagoon, north and south, each under a bridge on the causeway. */
export const SLOUGHS = [
  [
    [930, 2440],
    [976, 2398],
    [997, 2367],
    [1016, 2318],
    [1064, 2284],
  ],
  [
    [892, 2650],
    [856, 2708],
    [832, 2771],
    [806, 2826],
    [750, 2850],
  ],
].map(points => createPath(points));

/** The bank the rail at the end of the south bridge comes down to. */
const FOOT = { x: 853, z: 2761.5 };

/** How far out from the middle of an oval a point is: 1 at its edge, which `ragged` pushes in and out. */
export function outOf({ x, z, rx, rz }, px, pz, ragged = 0) {
  const d = Math.hypot((px - x) / rx, (pz - z) / rz);
  return d + (valueNoise(px / 17 + 9.3, pz / 17 + 2.7, 7177) - 0.5) * ragged;
}

/** How high the ground stands above the water: low banks and islands, and wide shallows no deeper than a wheel. */
export function above(x, z) {
  const banks = fractalNoise(x / 118 + 3.7, z / 104 + 8.2, 3, 7103);
  const hummocks = fractalNoise(x / 26 + 1.1, z / 26 + 5.6, 2, 7109) - 0.5;
  let h = Math.max(-0.4, Math.min(0.5, (banks - 0.515) * 6 + hummocks * 0.7));
  // The wet track's own bed, hub-deep, with water to both sides of it.
  const ford = FORD.nearest(x, z).distance;
  if (ford < 22) h = lerp(h, -0.36, 1 - smoothstep(ford, 7, 22));
  for (const slough of SLOUGHS) {
    const { distance } = slough.nearest(x, z);
    if (distance < 20) h = lerp(h, -0.55, 1 - smoothstep(distance, 7, 20));
  }
  for (const oval of Object.values(HAMMOCKS)) {
    const out = outOf(oval, x, z, 0.35);
    if (out < 1.3) h = lerp(h, oval.height + hummocks * 0.5, 1 - smoothstep(out, 0.62, 1.2));
  }
  const lagoon = outOf(LAGOON, x, z, 0.16);
  if (lagoon < 1.2) {
    h = lerp(h, -0.32, 1 - smoothstep(lagoon, 1, 1.2));
    h = lerp(h, -LAGOON.depth, 1 - smoothstep(lagoon, 0.8, 1));
    h = lerp(h, -0.25, 1 - smoothstep(outOf(STRAND, x, z, 0.3), 0.6, 1.15));
  }
  const spring = Math.hypot(x - SPRING.x, z - SPRING.z) / SPRING.radius;
  if (spring < 1.7) {
    h = lerp(h, 0.28, 1 - smoothstep(spring, 1.25, 1.7));
    h = lerp(h, -SPRING.depth, 1 - smoothstep(spring, 0.62, 1.12));
  }
  const foot = Math.hypot(x - FOOT.x, z - FOOT.z);
  if (foot < 4) h = Math.max(h, lerp(h, 0.6, 1 - smoothstep(foot, 1, 4)));
  // A little of a bank for the two dry tracks wherever they cross a low place.
  for (const track of DRY) {
    const { distance } = track.nearest(x, z);
    if (distance < 14 && h < 0.35) h = lerp(h, 0.35, 1 - smoothstep(distance, 4, 14));
  }
  const mound = outOf(MOUND, x, z, 0.1);
  if (mound < 1.15) h = lerp(h, 0.5, 1 - smoothstep(mound, 0.9, 1.15)) + MOUND.height * (1 - smoothstep(mound, 0, 1));
  return h;
}

/** A bridge of the causeway's over a slough, from `before` metres short of the middle of it to `after` past it, where the banks are level. */
function bridge(id, slough, before, after) {
  const { s } = slough.samples.reduce(
    (best, p) => {
      const near = LOOP.nearest(p.x, p.z);
      return near.distance < best.distance ? near : best;
    },
    { distance: Infinity },
  );
  return { id, style: 'pier', way: 'swamp-loop', from: s - before, to: s + after, width: 6.4 };
}

/** Low hills all round. */
const HILLS = mountainsRound({ height: 56, reach: 230, seed: 7121 });

/** How high the shoulder is at its crest, by z: down from the lakeland's mountains to the hills. */
const SHOULDER = [
  [1800, 520],
  [1950, 490],
  [2100, 400],
  [2250, 370],
  [2350, 310],
  [2450, 215],
  [2560, 180],
  [2780, 0],
];

/**
 * The long shoulder the lakeland's mountains come down by along the west side of the land. Beyond it
 * they have no ground on this side, and would be seen through from the causeway.
 */
function shoulder(x, z) {
  if (x > 440 || z > SHOULDER.at(-1)[0]) return 0;
  const i = Math.max(
    1,
    SHOULDER.findIndex(([to]) => z <= to),
  );
  const [[z0, h0], [z1, h1]] = [SHOULDER[i - 1], SHOULDER[i]];
  const crest = lerp(h0, h1, clamp((z - z0) / (z1 - z0), 0, 1));
  const ridges = 0.92 + 0.2 * valueNoise(x / 60, z / 60, 7127);
  return crest * ridges * (1 - smoothstep(x, 205, 440)) ** 1.2;
}

const DIRT = { worn: '#8d7c58' };

export const SWAMP = layLand({
  id: 'swamp',
  side: 'south',
  x: 800,
  z: 2560,
  half: { x: 360, z: 320 },
  level: WATER + 1,
  // The colour of tea, from all the leaves that have steeped in it.
  waterColor: '#2e2115',
  // Dark, still water, which shows more of the sky than a lake with the wind on it, only softer, and the
  // woods along the far shore as a dark band.
  mirror: { strength: 0.86, saturation: 0.72, dark: 0.9, band: 0.62 },
  box: { x0: 180, x1: 1420, z0: 1800, z1: 3130 },
  // From the southernmost bend of the lakeland's shore, up to the gap in its mountains, and down
  // the winding valley beyond to the water.
  road: [
    [845.4, 1353.9],
    [843, 1374],
    [834, 1412],
    [810, 1470],
    [793, 1530],
    [792, 1600],
    [812, 1680],
    [826, 1750],
    [820, 1830],
    [796, 1920],
    [780, 2010],
    [796, 2100],
    [820, 2180],
    [815, 2260],
    [800, 2318],
  ],
  // Not before it is clear of the lakeland's gorge, whose walls would be too steep for it.
  opens: 205,
  keys: [
    [792, 1600, 46],
    [826, 1750, 48],
    [820, 1830, 46],
    [815, 2240, WATER + 1.3],
  ],
  ways: [
    {
      id: 'swamp-loop',
      kind: 'gravel',
      closed: true,
      lift: 0.95,
      points: POINTS.loop,
      // Grey-brown marl, dug up out of the swamp itself.
      tones: { strip: '#b3a384', worn: '#998769' },
    },
    { id: 'swamp-ford', kind: 'track', lift: 0, points: POINTS.ford, tones: DIRT, wet: true },
    { id: 'swamp-hammock', kind: 'track', lift: 0.15, points: POINTS.hammock, tones: DIRT },
    { id: 'swamp-mound', kind: 'track', lift: 0.1, points: POINTS.mound, tones: { worn: '#cfc4a4' } },
  ],
  spans: [bridge('swamp-north', SLOUGHS[0], 22, 20), bridge('swamp-south', SLOUGHS[1], 20, 20)],
  // The top of the mound, looking out over all of it.
  lookouts: [{ id: 'swamp-mound', x: MOUND.x, z: MOUND.z, radius: 9, bearing: 1.72, pitch: 0.1 }],
  ground: (x, z) => WATER + above(x, z),
  ring: (x, z, out) => Math.max(HILLS(x, z, out), shoulder(x, z)),
  water: () => WATER,
  surface(x, z) {
    const h = above(x, z);
    return h < 0.1 && h > -0.2 ? 'mud' : null;
  },
  color(x, z, h, up, out) {
    const over = h - WATER;
    // Green, going over to straw where the sedge on it has dried, with paler and darker drifts in both.
    const sedge = smoothstep(fractalNoise(x / 33 + 6.1, z / 33 + 2.4, 2, 7127), 0.44, 0.68);
    const drift = smoothstep(fractalNoise(x / 15 + 1.6, z / 15 + 8.8, 2, 7157), 0.34, 0.66);
    out
      .copy(TONES.grass)
      .lerp(TONES.fresh, drift * 0.7)
      .lerp(TONES.sedge, sedge * (0.5 + 0.4 * drift));
    // Dead leaves and moss under the trees, and the shells of the mound showing through its grass.
    let shade = 0;
    for (const oval of Object.values(HAMMOCKS)) {
      const d = outOf(oval, x, z, 0.35);
      if (d < 1.2) shade = Math.max(shade, 1 - smoothstep(d, 0.7, 1.15));
    }
    const litter = smoothstep(fractalNoise(x / 13 + 2.2, z / 13 + 4.9, 2, 7151), 0.36, 0.62);
    out.lerp(TONES.moss, shade * 0.85).lerp(TONES.leaves, shade * litter * 0.7);
    const mound = outOf(MOUND, x, z, 0.1);
    if (mound < 1) {
      const bare = smoothstep(valueNoise(x / 8, z / 8, 7163), 0.45, 0.75);
      out.lerp(TONES.sand, (1 - smoothstep(mound, 0.6, 1)) * bare * 0.5);
    }
    // Woods on the hills round it, dark from down here.
    out.lerp(TONES.woods, smoothstep(over, 1.5, 9) * smoothstep(outsideOf(x, z), 0, 30));
    // Bare damp earth in patches further up the banks, wet and dark by the water, and nearly black under it.
    const damp = 1 - smoothstep(over + (litter - 0.5) * 0.4, 0.15, 0.75);
    const wet = 1 - smoothstep(over + (drift - 0.5) * 0.14, 0.04, 0.32);
    tone.copy(TONES.earth).lerp(TONES.mud, wet);
    out.lerp(tone, Math.max(damp * 0.5, wet * 0.95)).lerp(TONES.silt, 1 - smoothstep(over, -0.3, 0.02));
    // White sand all round the spring.
    const spring = Math.hypot(x - SPRING.x, z - SPRING.z) / SPRING.radius;
    if (spring < 1.6) out.lerp(TONES.sand, 0.8 * (1 - smoothstep(spring, 1.15, 1.55)));
    return (1 - Math.max(wet, damp * 0.5)) * (1 - shade * litter);
  },
  /** What the place sounds like, in place of what the rest of the world would make of it (see samplePlace in nature.js). */
  nature: () => ({ woods: 0.35, sea: 0.25, high: 0 }),
});

function outsideOf(x, z) {
  return SWAMP.outside(x, z);
}
