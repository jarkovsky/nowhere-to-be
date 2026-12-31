// The canyonlands, far out past the foothills to the south: a basin of red rock desert sunk between
// flat-topped mesas, whose beds of rock run level and at the same height all over the land. The road
// comes out on its rim and goes down the wall on a shelf to the floor. This file is its site, its ways,
// how its ground lies and what colour it is; what stands and grows there is in landmarks/canyonlands.js.
import * as THREE from 'three';
import { fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { layLand } from './landsite.js';
import { createPath } from './path.js';

/** How high the basin's floor lies, and the rim the road comes out on. */
const FLOOR = 40;
const RIM = 92;

/**
 * The beds the rock lies in, from the lowest up: how high each ends, and its colour. They are the same
 * all over the land, so that a wall near by and a mesa far off agree.
 */
export const BEDS = [
  [46, '#8f4a35'],
  [54, '#b4593c'],
  [57, '#d8b08a'],
  [70, '#a84e36'],
  [74, '#c98a63'],
  [88, '#bb5f40'],
  [94, '#e0c29c'],
  [108, '#b0543a'],
  [112, '#d6a67e'],
  [134, '#c4714c'],
  [140, '#e4cba8'],
  [Infinity, '#a9553c'],
].map(([to, tone]) => ({ to, tone: new THREE.Color(tone) }));

const TONES = {
  sand: new THREE.Color('#cf9468'),
  pale: new THREE.Color('#dfb78c'),
  crust: new THREE.Color('#b06c4c'),
  sage: new THREE.Color('#a19a6e'),
  wash: new THREE.Color('#e3c7a0'),
  slab: new THREE.Color('#c67f58'),
};

/** The dry wash that crosses the floor from west to east. */
const WASH = createPath([
  [-1040, 2450],
  [-930, 2486],
  [-830, 2540],
  [-730, 2592],
  [-620, 2600],
  [-520, 2566],
  [-420, 2574],
  [-320, 2620],
  [-150, 2650],
]);
/** Whether a point is within `reach` metres of the wash, however far that is (a path's own isNear is only for short ones). */
const near = (x, z, reach) => {
  const { x0, x1, z0, z1 } = WASH.box;
  if (x < x0 - reach || x > x1 + reach || z < z0 - reach || z > z1 + reach) return false;
  return WASH.nearest(x, z).distance < reach;
};
const WASH_HALF = 7;

/** How far south of the rim's edge a point is, in metres: negative up on the rim. The edge runs in bays and noses. */
const pastRim = (x, z) => z - 2262 - (fractalNoise(x / 88 + 5.2, 3.1, 2, 7607) - 0.5) * 34;

/** How far down the wall it is `d` metres out from its top, from 0 to 1: a cliff, a bench, a cliff, and the scree at its foot. */
const fallen = d =>
  0.44 * smoothstep(d, 0, 15) +
  0.08 * smoothstep(d, 15, 33) +
  0.41 * smoothstep(d, 33, 49) +
  0.07 * smoothstep(d, 49, 76);

/** The floor: sand, gently rolling, with the wash cut into it. */
function floor(x, z) {
  const rolls =
    (fractalNoise(x / 130 + 2.6, z / 130 + 7.4, 3, 7603) - 0.5) * 9 +
    (fractalNoise(x / 38 + 6.1, z / 38 + 1.8, 2, 7605) - 0.5) * 1.6;
  const banks = near(x, z, 40) ? 1 - smoothstep(WASH.nearest(x, z).distance, WASH_HALF, WASH_HALF + 9) : 0;
  return FLOOR + rolls * (1 - banks * 0.6) - banks * 2.4;
}

function ground(x, z) {
  const d = pastRim(x, z);
  const top = RIM + (fractalNoise(x / 70 + 1.9, z / 70 + 4.2, 2, 7611) - 0.5) * 3;
  if (d <= 0) return top;
  return lerp(top, floor(x, z), fallen(d));
}

/** The mesas round it: up from the floor to the height of the rim in one wall, further back in some places than in others, and to their tops in another. */
function ring(x, z, out) {
  const bays = fractalNoise(x / 120 + 8.3, z / 120 + 2.9, 2, 7621);
  const back = out - 6 - 90 * smoothstep(bays, 0.46, 0.72) * smoothstep(out, 0, 50);
  const wall = FLOOR + fallen(back) * (RIM - FLOOR);
  // Whole mesas with gaps between them.
  const mesa = smoothstep(fractalNoise(x / 170 + 4.4, z / 170 + 6.6, 2, 7627), 0.4, 0.5);
  const higher = smoothstep(fractalNoise(x / 130 + 1.1, z / 130 + 9.6, 2, 7629), 0.46, 0.56);
  const top = smoothstep(back, 100, 116) * mesa * (26 + 24 * higher);
  return Math.max(0, wall - ground(x, z)) + top;
}

/** The colour of the bed of rock at a height, into `out`: its edges waver a little, and no bed is quite of one colour. */
function stone(x, z, h, out) {
  const at = h + (valueNoise(x / 23, z / 23, 7631) - 0.5) * 1.6;
  return out.copy(BEDS.find(({ to }) => at < to).tone).multiplyScalar(0.93 + 0.14 * valueNoise(x / 9, z / 9, 7633));
}

const LOOP = [
  [-640, 2374],
  [-530, 2382],
  [-420, 2398],
  [-336, 2450],
  [-292, 2546],
  [-312, 2660],
  [-390, 2762],
  [-500, 2826],
  [-620, 2846],
  [-740, 2818],
  [-840, 2748],
  [-900, 2640],
  [-906, 2540],
  [-866, 2450],
  [-764, 2388],
];
const LOOP_PATH = createPath(LOOP, { closed: true });
const onLoop = (x, z) => {
  const { sample } = LOOP_PATH.nearest(x, z);
  return [sample.x, sample.z];
};
/** Where the road from the border ends, up on the rim, and the shelf road down begins. */
const RIM_END = [-652, 2232];
const SAND = { worn: '#b98660' };
const ROAD = { strip: '#cf9a70', worn: '#b97f5a' };

export const CANYONLANDS = layLand({
  id: 'canyonlands',
  side: 'south',
  x: -600,
  z: 2560,
  half: { x: 400, z: 380 },
  level: FLOOR + 60,
  box: { x0: -1310, x1: 110, z0: 1800, z1: 3190 },
  fine: 130,
  lies: 6,
  // From the southernmost stretch of the foothills' road, over their fence, through the mountains and
  // round a bend out onto the rim.
  road: [
    [-868.4, 1499.1],
    [-857, 1519],
    [-842, 1560],
    [-838, 1620],
    [-845, 1690],
    [-852, 1750],
    [-852, 1800],
    [-846, 1880],
    [-826, 1950],
    [-782, 2010],
    [-728, 2066],
    [-694, 2130],
    [-676, 2186],
    RIM_END,
  ],
  keys: [
    [-842, 1560, 76],
    [-840, 1660, 88],
    [-852, 1800, 97],
    [-782, 2010, 96],
    [-676, 2186, RIM],
    [...RIM_END, RIM],
  ],
  ways: [
    { id: 'canyonlands-loop', kind: 'track', closed: true, points: LOOP, tones: SAND },
    // Down the wall on a shelf, with one hairpin halfway.
    {
      id: 'canyonlands-shelf',
      kind: 'gravel',
      tones: ROAD,
      points: [
        RIM_END,
        [-634, 2246],
        [-600, 2258],
        [-540, 2268],
        [-480, 2275],
        [-430, 2279],
        [-404, 2286],
        [-394, 2302],
        [-404, 2318],
        [-430, 2325],
        [-480, 2323],
        [-540, 2319],
        [-600, 2320],
        [-660, 2322],
        [-712, 2330],
        [-748, 2346],
        onLoop(-778, 2392),
      ],
      keys: [
        [...RIM_END, RIM],
        [-634, 2246, RIM - 1],
        [-404, 2286, 66.5],
        [-404, 2318, 63],
        [-660, 2322, 43.5],
        [-748, 2346, 40.2],
        [...onLoop(-778, 2392), 39.5],
      ],
    },
  ],
  // Beside the track at the far side of the basin, looking back over it.
  campsite: { x: -417, z: 2794, heading: -0.98 },
  ground,
  ring,
  stone,
  water: () => -Infinity,
  surface(x, z) {
    return near(x, z, WASH_HALF) ? 'sand' : null;
  },
  color(x, z, h, up, out) {
    const broad = fractalNoise(x / 84 + 3.3, z / 84 + 9.1, 2, 7641);
    const sage = smoothstep(fractalNoise(x / 27 + 7.2, z / 27 + 2.4, 2, 7643), 0.5, 0.72);
    const slab = smoothstep(fractalNoise(x / 46 + 1.2, z / 46 + 5.8, 2, 7647), 0.58, 0.7);
    out
      .copy(TONES.sand)
      .lerp(TONES.pale, smoothstep(broad, 0.42, 0.66) * 0.7)
      .lerp(TONES.crust, smoothstep(broad, 0.5, 0.3) * 0.6)
      .lerp(TONES.sage, sage * 0.5)
      .lerp(TONES.slab, slab * 0.8);
    if (near(x, z, 24)) {
      const { distance } = WASH.nearest(x, z);
      out.lerp(TONES.wash, (1 - smoothstep(distance, WASH_HALF - 1, WASH_HALF + 7)) * 0.9);
    }
    out.multiplyScalar(0.94 + 0.12 * valueNoise(x / 11, z / 11, 7649));
    return sage * 0.35 * (1 - slab);
  },
  nature: () => ({ desert: 1, high: 0.25 }),
});
CANYONLANDS.ways[0].tones = ROAD;

/** What the things that stand there are placed by. */
export const CANYONLANDS_LIE = { floor: FLOOR, rim: RIM, wash: WASH, washHalf: WASH_HALF, pastRim };
