// The northwoods, far out past the rock town to the north, on the other side of a snowy pass: taiga
// giving way to open tundra, under a far white range. This file is its site, its ways, how its ground
// lies and what colour it is; what stands and grows there is in landmarks/northwoods.js.
import * as THREE from 'three';
import { fractalNoise, smoothstep } from '../core/math.js';
import { layLand, mountainsRound } from './landsite.js';

/** Roughly how high the ground lies. */
const FLOOR = 88;

const TONES = {
  moss: new THREE.Color('#7f7d4a'),
  lichen: new THREE.Color('#aeab88'),
  birch: new THREE.Color('#a9773a'),
  berry: new THREE.Color('#87483a'),
  gravel: new THREE.Color('#a9a493'),
};

export const NORTHWOODS = layLand({
  id: 'northwoods',
  side: 'north',
  x: 800,
  z: -2560,
  half: { x: 350, z: 320 },
  level: FLOOR,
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
    [850, -2270],
    [810, -2318],
  ],
  keys: [
    [986, -1520, 122],
    [974, -1760, 124],
    [950, -1890, 120],
    [880, -2210, FLOOR + 2],
  ],
  ways: [
    {
      id: 'northwoods-loop',
      kind: 'gravel',
      closed: true,
      points: [
        [808, -2320],
        [700, -2310],
        [600, -2350],
        [530, -2440],
        [520, -2560],
        [560, -2680],
        [650, -2760],
        [780, -2790],
        [910, -2770],
        [1010, -2700],
        [1070, -2590],
        [1060, -2470],
        [1000, -2380],
        [900, -2330],
      ],
    },
  ],
  ground: (x, z) =>
    FLOOR +
    (fractalNoise(x / 190 + 6.1, z / 190 + 2.7, 3, 7307) - 0.5) * 18 +
    (fractalNoise(x / 44 + 1.3, z / 44 + 8.8, 2, 7309) - 0.5) * 2,
  ring: mountainsRound({ height: 230, reach: 230, seed: 7321 }),
  water: () => -Infinity,
  surface: () => null,
  color(x, z, h, up, out) {
    const lichen = smoothstep(fractalNoise(x / 36 + 3.3, z / 36 + 6.6, 2, 7331), 0.46, 0.7);
    const berry = smoothstep(fractalNoise(x / 23 + 8.1, z / 23 + 0.9, 2, 7333), 0.54, 0.74);
    const stones = smoothstep(fractalNoise(x / 61 + 2.2, z / 61 + 4.7, 2, 7349), 0.6, 0.76);
    out
      .copy(TONES.moss)
      .lerp(TONES.birch, smoothstep(fractalNoise(x / 72, z / 72, 2, 7351), 0.48, 0.7) * 0.55)
      .lerp(TONES.lichen, lichen * 0.6)
      .lerp(TONES.berry, berry * 0.6)
      .lerp(TONES.gravel, stones * 0.8);
    return (1 - stones) * (1 - lichen * 0.6);
  },
  nature: () => ({ woods: 0.5, high: 0.3 }),
});
