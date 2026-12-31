// The savanna, far out past the spruce forest to the west: a wide golden plain under a long
// escarpment, which the road comes through at a gap, with a slow brown river winding over it. This file
// is its site, its ways, how its ground lies and what colour it is; what stands and grows there is in
// landmarks/savanna.js.
import * as THREE from 'three';
import { fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { layLand, mountainsRound } from './landsite.js';
import { createPath } from './path.js';

/** Roughly how high the plain lies, how high the top of the escarpment stands, and the river, one level all the way. */
const PLAIN = 70;
const SCARP = 106;
const RIVER_LEVEL = 66.4;

const TONES = {
  gold: new THREE.Color('#c9a24e'),
  straw: new THREE.Color('#dcc27a'),
  russet: new THREE.Color('#b07f42'),
  green: new THREE.Color('#8f9350'),
  earth: new THREE.Color('#a5623f'),
  sand: new THREE.Color('#d9bd8c'),
  mud: new THREE.Color('#7d6246'),
  pan: new THREE.Color('#e6decb'),
};

/** The river, from the hills in the west round to the south, and how wide its bed is either side of its middle. */
const RIVER = createPath([
  [-3060, -470],
  [-2960, -440],
  [-2870, -410],
  [-2790, -350],
  [-2740, -270],
  [-2660, -230],
  [-2580, -196],
  [-2530, -130],
  [-2510, -40],
  [-2520, 60],
]);
/** Whether a point is within `reach` metres of the river, however far that is (a path's own isNear is only for short ones). */
const near = (x, z, reach) => {
  const { x0, x1, z0, z1 } = RIVER.box;
  if (x < x0 - reach || x > x1 + reach || z < z0 - reach || z > z1 + reach) return false;
  return RIVER.nearest(x, z).distance < reach;
};
const BED = 11;
/** And how far its banks go up from there to the plain. */
const BANK = 76;

const LOOP = [
  [-2424, -568],
  [-2408, -470],
  [-2400, -360],
  [-2430, -256],
  [-2510, -196],
  [-2600, -172],
  [-2700, -178],
  [-2800, -220],
  [-2872, -310],
  [-2892, -420],
  [-2886, -530],
  [-2850, -640],
  [-2800, -740],
  [-2720, -810],
  [-2620, -820],
  [-2520, -760],
  [-2456, -668],
];
const LOOP_PATH = createPath(LOOP, { closed: true });
const LOOP_START = (({ sample }) => [sample.x, sample.z])(LOOP_PATH.nearest(-2424, -568));
/** Where the loop fords the river, by how far down it: there it is shallow, with firm sand under it. */
const FORDS = LOOP_PATH.samples
  .filter(p => RIVER.isNear(p.x, p.z, 2))
  .map(p => RIVER.nearest(p.x, p.z).s)
  .filter((s, i, all) => i === 0 || Math.abs(s - all[i - 1]) > 30);
const atFord = s => Math.max(0, ...FORDS.map(at => 1 - smoothstep(Math.abs(s - at), 14, 34)));

/** The dry pan: level white mud. */
const PAN = { x: -2700, z: -690, radius: 78, level: PLAIN - 1.5 };
const panOut = (x, z) => Math.hypot(x - PAN.x, z - PAN.z) - PAN.radius - (valueNoise(x / 40, z / 40, 7703) - 0.5) * 26;

/** How far west of the escarpment's edge a point is, in metres: negative up on it. */
const pastScarp = (x, z) => -2254 - x + (fractalNoise(3.7, z / 104 + 1.4, 2, 7707) - 0.5) * 72;

function ground(x, z) {
  let h =
    PLAIN +
    (fractalNoise(x / 210 + 4.1, z / 210 + 8.2, 3, 7711) - 0.5) * 13 +
    (fractalNoise(x / 52 + 2.2, z / 52 + 6.3, 2, 7713) - 0.5) * 1.6;
  const pan = panOut(x, z);
  if (pan < 40) h = lerp(PAN.level, h, smoothstep(pan, 0, 40));
  if (near(x, z, BED + BANK)) {
    const { s, distance } = RIVER.nearest(x, z);
    // Pools, with shallows of sand between them.
    const deep = lerp(0.45 + 0.5 * smoothstep(valueNoise(s / 46, 5.5, 7717), 0.4, 0.7), 0.35, atFord(s));
    const bed = RIVER_LEVEL + 0.3 - (deep + 0.3) * (1 - smoothstep(distance, 3, BED + 3));
    h = lerp(bed, h, smoothstep(distance, BED, BED + BANK));
  }
  // Up in two steps: a long slope, and the rocks along its top.
  const up = 1 - smoothstep(pastScarp(x, z), 0, 74);
  const edge = 1 - smoothstep(pastScarp(x, z), -8, 12);
  return lerp(h, SCARP + (h - PLAIN) * 0.4, up * 0.66 + edge * 0.34);
}

const RED = { worn: '#b98755' };
const ROAD = { strip: '#b9795a', worn: '#a26446' };

/** How far into a ford a point on the loop is: it lies just as the river's bed does from bank to bank. */
const ford = (x, z) => (near(x, z, 60) ? 1 - smoothstep(RIVER.nearest(x, z).distance, BED + 8, BED + 40) : 0);

export const SAVANNA = layLand({
  id: 'savanna',
  side: 'west',
  x: -2560,
  z: -500,
  half: { x: 400, z: 390 },
  level: PLAIN + 40,
  box: { x0: -3190, x1: -1800, z0: -1190, z1: 190 },
  lies: 4,
  winds: 100,
  // From the far side of the forest's loop, over its fence, straight up through the mountains and round
  // a long bend beyond them to a gap in the escarpment.
  road: [
    [-1403.9, -330.6],
    [-1424, -334],
    [-1470, -346],
    [-1540, -362],
    [-1620, -378],
    [-1710, -394],
    [-1800, -412],
    [-1880, -440],
    [-1950, -490],
    [-2010, -548],
    [-2080, -596],
    [-2160, -612],
    [-2250, -600],
    [-2340, -588],
    LOOP_START,
  ],
  keys: [
    [-1424, -334, 103],
    [-1470, -346, 107],
    [-1620, -378, 122],
    [-1800, -412, 122],
    [-2010, -548, 110],
    [-2160, -612, 96],
    [-2370, -582, PLAIN + 2],
  ],
  ways: [{ id: 'savanna-loop', kind: 'track', closed: true, points: LOOP, tones: RED, ford }],
  // Beside the track, with the dry pan and the evening behind it.
  campsite: { x: -2839, z: -641, heading: -0.39 },
  ground,
  ring: mountainsRound({ height: 120, reach: 240, seed: 7721 }),
  water: (x, z) => (near(x, z, 62) ? RIVER_LEVEL : -Infinity),
  waterColor: '#9a8258',
  surface: (x, z) => (near(x, z, BED + 8) ? 'sand' : null),
  rock: new THREE.Color('#a8775a'),
  color(x, z, h, up, out) {
    const broad = fractalNoise(x / 96 + 2.8, z / 96 + 5.5, 2, 7731);
    const small = fractalNoise(x / 29 + 6.6, z / 29 + 1.1, 2, 7733);
    const bare = smoothstep(fractalNoise(x / 41 + 9.4, z / 41 + 3.7, 2, 7737), 0.6, 0.74);
    out
      .copy(TONES.gold)
      .lerp(TONES.straw, smoothstep(broad, 0.42, 0.64) * 0.8)
      .lerp(TONES.russet, smoothstep(small, 0.5, 0.7) * 0.5)
      .lerp(TONES.earth, bare * 0.6);
    let grass = 1 - bare * 0.7;
    const wet = h - RIVER_LEVEL;
    if (near(x, z, 60)) {
      const { distance } = RIVER.nearest(x, z);
      out.lerp(TONES.green, (1 - smoothstep(distance, BED + 6, BED + 44)) * 0.6);
      const sandy = 1 - smoothstep(wet, 0.5, 1.6);
      out.lerp(TONES.sand, sandy * 0.9).lerp(TONES.mud, 1 - smoothstep(wet, -0.5, 0.1));
      grass *= 1 - sandy;
    }
    const pan = 1 - smoothstep(panOut(x, z), -8, 10);
    out.lerp(TONES.pan, pan * 0.95);
    out.multiplyScalar(0.94 + 0.12 * valueNoise(x / 12, z / 12, 7739));
    return grass * (1 - pan);
  },
  nature(x, z) {
    const river = near(x, z, 60) ? 1 - smoothstep(RIVER.nearest(x, z).distance, 8, 60) : 0;
    return { high: 0.35, desert: 0.35, river: river * 0.35 };
  },
});
SAVANNA.ways[0].tones = ROAD;

/** What the things that stand there are placed by. */
export const SAVANNA_LIE = {
  plain: PLAIN,
  scarp: SCARP,
  river: RIVER,
  bed: BED,
  level: RIVER_LEVEL,
  pan: PAN,
  panOut,
  pastScarp,
};
