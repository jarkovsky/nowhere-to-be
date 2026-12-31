// The highlands, far out past the snowy mountains to the north: a high plain of black sand and moss,
// with a glacier's river running over it in many branches, and hills of ochre, rose and slate behind.
// The road comes to it over a snowy shoulder. This file is its site, its ways, how its ground lies and
// what colour it is; what stands and grows there is in landmarks/highlands.js.
import * as THREE from 'three';
import { fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { layLand, mountainsRound } from './landsite.js';
import { createPath } from './path.js';

/** Roughly how high the plain lies. The land lies high, so its snow begins higher up than anywhere else. */
const PLAIN = 158;
const SNOWLINE = 204;

const TONES = {
  sand: new THREE.Color('#4a474a'),
  ash: new THREE.Color('#5f5a5a'),
  moss: new THREE.Color('#7f8a45'),
  deep: new THREE.Color('#5c6b3b'),
  gravel: new THREE.Color('#7b7a7b'),
  silt: new THREE.Color('#8d9294'),
  ice: new THREE.Color('#cfe4ec'),
  ochre: new THREE.Color('#c08a4c'),
  rose: new THREE.Color('#b57866'),
  slate: new THREE.Color('#6f7a80'),
  cream: new THREE.Color('#d3bd94'),
};

/** The river's wide bed, from under the glacier across the plain to the east. */
const RIVER = createPath([
  [-1000, -2830],
  [-930, -2770],
  [-850, -2680],
  [-745, -2600],
  [-600, -2545],
  [-450, -2520],
  [-320, -2535],
  [-190, -2575],
  [-60, -2600],
]);
/** Whether a point is within `reach` metres of the river, however far that is (a path's own isNear is only for short ones). */
const near = (x, z, reach) => {
  const { x0, x1, z0, z1 } = RIVER.box;
  if (x < x0 - reach || x > x1 + reach || z < z0 - reach || z > z1 + reach) return false;
  return RIVER.nearest(x, z).distance < reach;
};
/** How far the bed reaches either side of its middle, and the water's level `s` metres down it. */
const BED = 30;
const riverLevel = s => PLAIN - 2 - 2.6 * smoothstep(s, 0, RIVER.length);
/** The branches: how far to the side of the middle each runs `s` metres down, and how wide it is, half of it. */
const BRANCHES = [
  { side: s => -17 + 7 * Math.sin(s / 47), half: 4.5 },
  { side: s => 1 + 8 * Math.sin(s / 61 + 2), half: 6.5 },
  { side: s => 18 + 6 * Math.sin(s / 39 + 4), half: 4 },
];

/** The glacier's snout, where the river comes from. */
const GLACIER = { x: -1016, z: -2900, radius: 150 };
const iceAt = (x, z) =>
  1 - smoothstep(Math.hypot(x - GLACIER.x, z - GLACIER.z) + (valueNoise(x / 26, z / 26, 7801) - 0.5) * 22, 92, 128);

/** How far up into the coloured hills along the north a point is, from 0 to 1. */
const hillsAt = (x, z) =>
  smoothstep(-z + (fractalNoise(x / 95 + 2.2, 4.4, 2, 7803) - 0.5) * 40, 2792, 2896) * smoothstep(x, -900, -800);

function ground(x, z) {
  let h =
    PLAIN +
    (fractalNoise(x / 180 + 7.1, z / 180 + 3.9, 3, 7811) - 0.5) * 12 +
    (fractalNoise(x / 40 + 1.7, z / 40 + 9.3, 2, 7813) - 0.5) * 1.8;
  const hills = hillsAt(x, z);
  if (hills > 0) {
    const ridges = 1 - Math.abs(2 * fractalNoise(x / 78 + 3.1, z / 110 + 6.2, 2, 7817) - 1);
    h += hills * (16 + 38 * ridges);
  }
  h += iceAt(x, z) * 26;
  if (near(x, z, BED + 66)) {
    const { s, side, distance } = RIVER.nearest(x, z);
    const level = riverLevel(s);
    let bed = level + 0.22 + valueNoise(x / 13, z / 13, 7819) * 0.25;
    for (const branch of BRANCHES)
      bed = lerp(level - 0.4, bed, smoothstep(Math.abs(side - branch.side(s)), branch.half - 3, branch.half + 5));
    // Beside its bed the plain stays above the water, or the hollows in it would fill.
    h = lerp(bed, Math.max(h, level + 0.7), smoothstep(distance, BED, BED + 66));
  }
  return h;
}

const LOOP = [
  [-560, -2322],
  [-680, -2318],
  [-790, -2362],
  [-866, -2450],
  [-886, -2550],
  [-846, -2646],
  [-764, -2716],
  [-660, -2744],
  [-540, -2742],
  [-420, -2712],
  [-324, -2640],
  [-286, -2540],
  [-312, -2436],
  [-386, -2362],
  [-470, -2326],
];
const LOOP_PATH = createPath(LOOP, { closed: true });
const LOOP_START = (({ sample }) => [sample.x, sample.z])(LOOP_PATH.nearest(-500, -2322));
const BLACK = { worn: '#6d6866' };
const ROAD = { strip: '#77716e', worn: '#625d5b' };

/** How far into the river's bed a point on the loop is: it goes down into each branch and up over the bars between. */
const ford = (x, z) => (near(x, z, 80) ? 1 - smoothstep(RIVER.nearest(x, z).distance, BED + 4, BED + 36) : 0);

export const HIGHLANDS = layLand({
  id: 'highlands',
  side: 'north',
  x: -600,
  z: -2560,
  half: { x: 400, z: 380 },
  level: PLAIN + 30,
  snowy: true,
  snowline: SNOWLINE,
  box: { x0: -1310, x1: 220, z0: -3190, z1: -1800 },
  lies: 8,
  // The way up to where it starts is long, and not to be seen from the roads below.
  winds: 170,
  // From the track up to the weather station, north over the snowfield and its fence, through a gap in
  // the highest of the mountains, and down in a long bend to the plain.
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
    [-296, -2070],
    [-372, -2118],
    [-436, -2180],
    [-482, -2252],
    LOOP_START,
  ],
  keys: [
    [-54, -1480, 197],
    [-32, -1610, 212],
    [-14, -1750, 214],
    [-28, -1880, 208],
    [-372, -2118, 172],
    [-482, -2252, PLAIN + 2],
  ],
  ways: [{ id: 'highlands-loop', kind: 'track', closed: true, points: LOOP, tones: BLACK, ford }],
  // Beside the track at the foot of the coloured hills, over the river.
  campsite: { x: -653, z: -2735, heading: -1.46 },
  ground,
  ring: mountainsRound({ height: 150, reach: 230, seed: 7821 }),
  water(x, z) {
    if (!near(x, z, BED + 66)) return -Infinity;
    return riverLevel(RIVER.nearest(x, z).s);
  },
  waterColor: '#8fa3a8',
  surface: (x, z) => (near(x, z, BED) ? 'gravel' : null),
  /** The hills lie in broad bands of ochre, rose, cream and slate, and the rest of its rock is dark. */
  stone(x, z, h, out) {
    const band = fractalNoise(x / 60 + 4.8, z / 60 + 2.1 + h / 34, 2, 7831);
    out
      .copy(TONES.slate)
      .lerp(TONES.ochre, smoothstep(band, 0.36, 0.46))
      .lerp(TONES.rose, smoothstep(band, 0.48, 0.56))
      .lerp(TONES.cream, smoothstep(band, 0.6, 0.68));
    return out.lerp(TONES.ash, 1 - Math.max(0.25, hillsAt(x, z)));
  },
  color(x, z, h, up, out) {
    const mossy = smoothstep(fractalNoise(x / 58 + 5.6, z / 58 + 8.8, 2, 7841), 0.46, 0.6);
    const broad = fractalNoise(x / 90 + 1.4, z / 90 + 3.3, 2, 7843);
    out
      .copy(TONES.sand)
      .lerp(TONES.ash, smoothstep(broad, 0.4, 0.65) * 0.7)
      .lerp(TONES.moss, mossy * 0.9)
      .lerp(TONES.deep, mossy * smoothstep(broad, 0.5, 0.7) * 0.6);
    let grass = mossy * 0.25;
    const hills = hillsAt(x, z);
    if (hills > 0) {
      HIGHLANDS.stone(x, z, h, tone);
      out.lerp(tone, hills * (1 - mossy * 0.35));
      grass *= 1 - hills;
    }
    if (near(x, z, BED + 30)) {
      const { s, distance } = RIVER.nearest(x, z);
      const stony = 1 - smoothstep(distance, BED - 2, BED + 20);
      out.lerp(TONES.gravel, stony * 0.9);
      out.lerp(TONES.silt, stony * (1 - smoothstep(h - riverLevel(s), 0, 0.3)));
      grass *= 1 - stony;
    }
    const ice = iceAt(x, z);
    out.lerp(TONES.ice, ice);
    out.multiplyScalar(0.92 + 0.16 * valueNoise(x / 10, z / 10, 7847));
    return grass * (1 - ice);
  },
  nature(x, z) {
    const river = near(x, z, 110) ? 1 - smoothstep(RIVER.nearest(x, z).distance, 25, 110) : 0;
    return { high: 1, river: river * 0.7 };
  },
});
const tone = new THREE.Color();
HIGHLANDS.ways[0].tones = ROAD;

/** What the things that stand there are placed by. */
export const HIGHLANDS_LIE = {
  plain: PLAIN,
  river: RIVER,
  bed: BED,
  branches: BRANCHES,
  riverLevel,
  glacier: GLACIER,
  iceAt,
  hillsAt,
};
