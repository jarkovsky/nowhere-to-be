// The rainforest, far out past the foothills to the west: hot, steep-sided green country on red
// earth. This file is its site, its ways, how its ground lies and what colour it is; what stands and
// grows there is in landmarks/rainforest.js.
import * as THREE from 'three';
import { fractalNoise, smoothstep } from '../core/math.js';
import { layLand, mountainsRound } from './landsite.js';

/** Roughly how high the forest's floor lies. */
const FLOOR = 40;

const TONES = {
  moss: new THREE.Color('#5f7a37'),
  fern: new THREE.Color('#4b6a34'),
  litter: new THREE.Color('#6d5233'),
  red: new THREE.Color('#9a5434'),
};

export const RAINFOREST = layLand({
  id: 'rainforest',
  side: 'west',
  x: -2550,
  z: 1060,
  half: { x: 340, z: 350 },
  level: FLOOR,
  box: { x0: -3120, x1: -1800, z0: 440, z1: 1680 },
  lies: 4,
  // From the westernmost bend of the foothills' road, over their fence and through the gap in the
  // mountains, and down the winding valley beyond under the trees.
  road: [
    [-1403, 1001],
    [-1424, 1003],
    [-1470, 1012],
    [-1530, 1024],
    [-1600, 1032],
    [-1700, 1034],
    [-1800, 1026],
    [-1890, 1000],
    [-1970, 984],
    [-2050, 1002],
    [-2120, 1040],
    [-2200, 1062],
    [-2270, 1060],
    [-2310, 1060],
  ],
  keys: [
    [-1560, 1028, 84],
    [-1720, 1034, 84],
    [-1800, 1026, 78],
    [-2210, 1062, FLOOR + 1],
  ],
  ways: [
    {
      id: 'rainforest-loop',
      kind: 'track',
      tones: { worn: '#a8683f' },
      closed: true,
      points: [
        [-2312, 1060],
        [-2330, 960],
        [-2390, 860],
        [-2490, 800],
        [-2610, 800],
        [-2720, 860],
        [-2790, 970],
        [-2800, 1100],
        [-2740, 1220],
        [-2640, 1300],
        [-2510, 1310],
        [-2400, 1250],
        [-2330, 1160],
      ],
    },
  ],
  ground: (x, z) =>
    FLOOR +
    (fractalNoise(x / 150 + 2.9, z / 150 + 7.3, 3, 7207) - 0.5) * 16 +
    (fractalNoise(x / 38 + 5.5, z / 38 + 1.9, 2, 7211) - 0.5) * 2.4,
  ring: mountainsRound({ height: 170, seed: 7219 }),
  water: () => -Infinity,
  surface: () => null,
  color(x, z, h, up, out) {
    const bare = smoothstep(fractalNoise(x / 41 + 4.4, z / 41 + 9.1, 2, 7223), 0.55, 0.72);
    const litter = smoothstep(fractalNoise(x / 19 + 7.7, z / 19 + 3.2, 2, 7229), 0.45, 0.7);
    out
      .copy(TONES.moss)
      .lerp(TONES.fern, smoothstep(fractalNoise(x / 57, z / 57, 2, 7237), 0.4, 0.65))
      .lerp(TONES.litter, litter * 0.6)
      .lerp(TONES.red, bare * 0.85);
    return (1 - bare) * (1 - litter * 0.5);
  },
  nature: () => ({ woods: 1, high: 0 }),
});
