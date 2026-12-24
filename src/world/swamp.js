// The swamp, far out past the lakeland to the south: warm, wet, level country, more water than land,
// shallow enough to drive through, with a causeway round it. This file is its site, its ways, how its
// ground lies and what colour it is; what stands and grows there is in landmarks/swamp.js.
import * as THREE from 'three';
import { fractalNoise, smoothstep } from '../core/math.js';
import { layLand, mountainsRound } from './landsite.js';

/** How high the swamp's water stands. */
const WATER = 13.6;

const TONES = {
  grass: new THREE.Color('#8d8a4e'),
  sedge: new THREE.Color('#a59a5a'),
  mud: new THREE.Color('#5b5038'),
  silt: new THREE.Color('#4a4a34'),
};

/** How high the ground stands above the water: low banks and islands, and wide shallows no deeper than a wheel. */
function above(x, z) {
  const banks = fractalNoise(x / 118 + 3.7, z / 104 + 8.2, 3, 7103);
  const hummocks = fractalNoise(x / 26 + 1.1, z / 26 + 5.6, 2, 7109) - 0.5;
  return Math.max(-0.5, (banks - 0.49) * 7 + hummocks * 0.7);
}

export const SWAMP = layLand({
  id: 'swamp',
  side: 'south',
  x: 800,
  z: 2560,
  half: { x: 360, z: 320 },
  level: WATER + 1,
  waterColor: '#71805f',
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
      lift: 1,
      points: [
        [800, 2320],
        [900, 2330],
        [1000, 2380],
        [1050, 2480],
        [1040, 2600],
        [980, 2710],
        [860, 2770],
        [720, 2760],
        [610, 2700],
        [560, 2590],
        [570, 2470],
        [620, 2380],
        [700, 2330],
      ],
    },
  ],
  ground: (x, z) => WATER + above(x, z),
  ring: mountainsRound({ height: 95, seed: 7121 }),
  water: () => WATER,
  surface: (x, z) => (above(x, z) < 0.25 ? 'mud' : null),
  color(x, z, h, up, out) {
    const wet = 1 - smoothstep(h - WATER, 0.05, 0.9);
    const sedge = smoothstep(fractalNoise(x / 33 + 6.1, z / 33 + 2.4, 2, 7127), 0.42, 0.66);
    out
      .copy(TONES.grass)
      .lerp(TONES.sedge, sedge)
      .lerp(TONES.mud, wet * 0.85);
    out.lerp(TONES.silt, 1 - smoothstep(h - WATER, -0.35, 0));
    return 1 - wet;
  },
  /** What the place sounds like, in place of what the rest of the world would make of it (see samplePlace in nature.js). */
  nature: () => ({ woods: 0.35, sea: 0.3, high: 0 }),
});
