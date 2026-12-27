// The rainforest, far out past the foothills to the west: hot, steep-sided green country on red
// earth, with a brown river winding through it from a high waterfall in its far corner. This file is
// its site, its ways, how its ground lies and what colour it is; what stands and grows there is in
// landmarks/rainforest.js and the files beside it.
import * as THREE from 'three';
import { fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { layLand, mountainsRound } from './landsite.js';
import { createPath } from './path.js';

/** Roughly how high the forest's floor lies, and how high the river stands, one level all the way. */
const FLOOR = 43;
const RIVER_LEVEL = 38.6;

const TONES = {
  // The floor under the trees: brown earth with fallen leaves over it, and moss and low green in patches.
  earth: new THREE.Color('#6c5c48'),
  litter: new THREE.Color('#7b654b'),
  moss: new THREE.Color('#5f7340'),
  fern: new THREE.Color('#4d6238'),
  // The ways: a worn, reddish earth, and its paler dust where it is driest.
  clay: new THREE.Color('#8f705a'),
  dust: new THREE.Color('#a38a70'),
  silt: new THREE.Color('#776249'),
  sand: new THREE.Color('#b9996e'),
  mud: new THREE.Color('#614834'),
};
const tone = new THREE.Color();

// --- The loop, and the waterfall it goes behind ----------------------------------------------

const LOOP_POINTS = [
  [-2788, 1060],
  [-2806, 1150],
  [-2784, 1252],
  [-2716, 1320],
  [-2620, 1348],
  [-2510, 1338],
  [-2416, 1352],
  [-2356, 1326],
  [-2325, 1295],
  [-2296, 1263],
  [-2278, 1190],
  [-2294, 1100],
  [-2308, 1010],
  [-2302, 915],
  [-2355, 832],
  [-2450, 794],
  [-2540, 804],
  [-2610, 830],
  [-2680, 852],
  [-2740, 908],
  [-2770, 980],
];
const LOOP = createPath(LOOP_POINTS, { closed: true });

/** Where the road from the border comes to the loop. */
const JUNCTION = (() => {
  const { sample } = LOOP.nearest(-2303, 1060);
  return [sample.x, sample.z];
})();

/**
 * The waterfall: where the loop goes behind it (`s` along the loop, `x`, `z`), which way the loop
 * runs there, `along`, and which way the cliff lies from it, `out`. The cliff stands `height` metres
 * over the river, and the pool the water falls into is `pool`, on the other side of the loop.
 */
const FALLS = (() => {
  const { s } = LOOP.nearest(-2325, 1295);
  const { x, z, dx, dz } = LOOP.at(s);
  // To the right of the way the loop runs: away from the middle of the land.
  const out = { x: -dz, z: dx };
  const at = (u, v) => ({ x: x + dx * u + out.x * v, z: z + dz * u + out.z * v });
  return { s, x, z, along: { x: dx, z: dz }, out, at, height: 31, pool: { ...at(0, -19), radius: 14 } };
})();

/** Metres along the loop from the falls, `u`, and out from it towards the cliff, `v`. */
function fromFalls(x, z) {
  const [dx, dz] = [x - FALLS.x, z - FALLS.z];
  return { u: dx * FALLS.along.x + dz * FALLS.along.z, v: dx * FALLS.out.x + dz * FALLS.out.z };
}

// --- The river -------------------------------------------------------------------------------

const RIVER = createPath([
  [FALLS.pool.x, FALLS.pool.z],
  [-2368, 1252],
  [-2414, 1232],
  [-2446, 1184],
  [-2450, 1124],
  [-2484, 1072],
  [-2526, 1024],
  [-2540, 964],
  [-2574, 914],
  [-2606, 858],
  [-2608, 790],
  [-2624, 710],
  [-2670, 640],
  [-2688, 560],
  [-2654, 480],
  [-2630, 420],
]);

/** Where the middle track fords the river, and how far either way along the river it is shallow. */
const FORD = (() => {
  const { sample } = RIVER.nearest(-2526, 1024);
  return { x: sample.x, z: sample.z, s: sample.s, reach: 38 };
})();
/** From here on the river runs in a gorge of its own, under the log bridge and out of the land. */
const GORGE = { from: RIVER.nearest(-2560, 934).s, to: RIVER.nearest(-2606, 858).s };

// --- The hill --------------------------------------------------------------------------------

/** A steep little hill that stands out of the trees, its top level for `flat` metres round its middle. */
const HILL = { x: -2668, z: 1188, height: 35, flat: 17, foot: 116 };

const hillRise = r => HILL.height * (1 - smoothstep(r, HILL.flat, HILL.foot)) ** 1.12;

/** The track up the hill: off the loop, then round the hill once as it climbs, as steep all the way. */
const CLIMB = (() => {
  const start = LOOP.at(LOOP.nearest(-2797, 1102).s);
  const points = [];
  // Worked out from the top down: how far in from the hill's foot it is for how high it has come.
  const steep = 0.082;
  let angle = 2.39;
  let r = 11;
  while (r < HILL.foot - 14) {
    points.push([HILL.x + Math.cos(angle) * r, HILL.z + Math.sin(angle) * r]);
    const step = 6;
    let out = 0;
    while (out < step && hillRise(r) - hillRise(r + out) < step * steep) out += 0.1;
    out = Math.min(out, step * 0.96);
    r += out;
    angle += Math.sqrt(step * step - out * out) / r;
  }
  return [[start.x, start.z], ...points.reverse()];
})();
const CLIMB_PATH = createPath(CLIMB);

/** The ruins' court, which the middle track runs through: its middle, the way the track runs there and how big it is. */
const COURT = { x: -2410, z: 968, dx: Math.cos(-0.42), dz: Math.sin(-0.42), halfAlong: 24, halfAcross: 21 };
/** The middle track, from the loop to the loop: over the ford and through the court. */
const MIDDLE = (() => {
  const [first, last] = [LOOP.nearest(-2774, 992).s, LOOP.nearest(-2305, 928).s].map(s => LOOP.at(s));
  const court = along => [COURT.x + COURT.dx * along, COURT.z + COURT.dz * along];
  return [
    [first.x, first.z],
    [-2728, 998],
    [-2670, 1022],
    [-2600, 1040],
    [FORD.x, FORD.z],
    [-2482, 1008],
    court(-34),
    court(0),
    court(34),
    [-2338, 934],
    [last.x, last.z],
  ];
})();

const MIDDLE_PATH = createPath(MIDDLE);

/** The muddy track through the wet hollow, from the middle track to the loop. */
const MUDDY = (() => {
  const [from, to] = [MIDDLE_PATH.at(MIDDLE_PATH.nearest(-2662, 1025).s), LOOP.at(LOOP.nearest(-2696, 862).s)];
  return [
    [from.x, from.z],
    [-2648, 998],
    [-2638, 968],
    [-2638, 938],
    [-2644, 906],
    [-2666, 880],
    [to.x, to.z],
  ];
})();
const MUDDY_PATH = createPath(MUDDY);
/** The bog in it: a straight, level stretch, and how far either way of it the hollow is flat. */
const BOG = (() => {
  const { s } = MUDDY_PATH.nearest(-2637, 953);
  return { ...MUDDY_PATH.at(s), from: s - 5.5, to: s + 5.5 };
})();

/** The log bridge, where the loop crosses the gorge. */
const BRIDGE = (() => {
  const { s } = LOOP.nearest(RIVER.at(GORGE.to + 40).x, RIVER.at(GORGE.to + 40).z);
  let best = null;
  for (let at = s - 60; at < s + 60; at += 1) {
    const p = LOOP.at(at);
    const { distance } = RIVER.nearest(p.x, p.z);
    if (!best || distance < best.distance) best = { at, distance };
  }
  return { s: best.at, from: best.at - 27, to: best.at + 26 };
})();

/** The clearing where the camp stands, beside the loop. */
const CAMP = { ...LOOP.offset(1350, 19), s: 1350 };

// --- The ground ------------------------------------------------------------------------------

/** How high the ground lies above the river's water, with none of the ways laid. */
function above(x, z) {
  // Rolling floor, never lower than a metre and a half over the water but by the river itself.
  let h =
    FLOOR -
    RIVER_LEVEL +
    (fractalNoise(x / 130 + 2.9, z / 130 + 7.3, 3, 7207) - 0.5) * 9 +
    (fractalNoise(x / 34 + 5.5, z / 34 + 1.9, 2, 7211) - 0.5) * 2;
  h = Math.max(h, 1.7 + (h - 1.7) * 0.25);

  // The cliff the water falls from, highest over the pool and drawing back to either side of it.
  const { u, v } = fromFalls(x, z);
  if (v > 0) {
    const edge = 9 + 34 * smoothstep(Math.abs(u), 34, 120);
    h += (FALLS.height - 3) * smoothstep(v, edge, edge + 17) * (1 - smoothstep(Math.abs(u), 80, 170));
  }

  const { distance, s } = RIVER.nearest(x, z);
  // The banks: low along its upper reaches, and high where it runs in its gorge.
  const deep = smoothstep(s, GORGE.from, GORGE.to);
  const bank = lerp(1.6, 6.2, deep) + (valueNoise(x / 17, z / 17, 7243) - 0.5) * 0.7;
  h = lerp(bank, h, smoothstep(distance, 13 + deep * 8, 62 + deep * 14));
  // Its bed, wider in some reaches than others, up to the banks by a slope a car can get up again.
  const wide = 0.85 + 0.45 * valueNoise(s / 46, 3.1, 7247);
  const bed = lerp(-1.9, bank, smoothstep(distance / wide, 2.5, lerp(17, 23, deep)));
  h = Math.min(h, bed + Math.max(0, distance - 24) * 0.6);
  // The pool under the falls.
  const pool = Math.hypot(x - FALLS.pool.x, z - FALLS.pool.z);
  h = Math.min(h, lerp(-2.4, 1.5, smoothstep(pool, 6, FALLS.pool.radius + 5)) + Math.max(0, pool - 19));

  // The ford: the bed comes up to a wide shoal of stones, and the banks down to it.
  const ford = Math.hypot(x - FORD.x, z - FORD.z);
  if (ford < 62) {
    const shoal = -0.76 + Math.min(3.1, (ford / FORD.reach) ** 2 * 1.95);
    h = lerp(shoal, h, smoothstep(ford, 22, 60));
  }

  // Earth packed under either end of the log bridge, out past the edges of its planks.
  if (LOOP.isNear(x, z, 9)) {
    const { s: along, distance: off } = LOOP.nearest(x, z);
    const on = Math.min(along - BRIDGE.from, BRIDGE.to - along);
    if (on > -8) h = Math.max(h, 5.65 - Math.max(0, on - 3.5) * 0.9 - Math.max(0, off - 4) * 0.8);
  }

  // The hill, the ruins' level court, the wet hollow with the bog in it, and the camp's clearing.
  const hill = Math.hypot(x - HILL.x, z - HILL.z);
  h = lerp(4.8, h, smoothstep(hill, 70, 150)) + hillRise(hill);
  // A bench cut in its side for the track up it.
  if (hill > HILL.flat && CLIMB_PATH.isNear(x, z, 12)) {
    const { sample, distance: off } = CLIMB_PATH.nearest(x, z);
    const bench = 4.8 + hillRise(Math.hypot(sample.x - HILL.x, sample.z - HILL.z));
    if (bench > 5.6) h = lerp(bench, h, smoothstep(off, 6.5, 12));
  }
  const [cx, cz] = [x - COURT.x, z - COURT.z];
  const court = Math.max(
    Math.abs(cx * COURT.dx + cz * COURT.dz) - COURT.halfAlong,
    Math.abs(-cx * COURT.dz + cz * COURT.dx) - COURT.halfAcross - 10,
  );
  h = lerp(3.4, h, smoothstep(court, 4, 34));
  const bog = Math.hypot(x - BOG.x, z - BOG.z);
  h = lerp(2.1, h, smoothstep(bog, 24, 62));
  return h;
}

/** The mountains round it stand clear of the river where it runs out of the land, and close behind its bend. */
const mountains = mountainsRound({ height: 118, reach: 270, seed: 7219 });
function ring(x, z, out) {
  const high = mountains(x, z, out);
  const { distance, s } = RIVER.nearest(x, z);
  if (s < RIVER.length * 0.6) return high;
  const gap = (1 - smoothstep(distance, 16, 120)) * (1 - smoothstep(-z, -545, -460));
  return high * (1 - gap);
}

export const RAINFOREST = layLand({
  id: 'rainforest',
  side: 'west',
  x: -2550,
  z: 1060,
  half: { x: 340, z: 350 },
  // Its mountains are green nearly to their tops.
  level: FLOOR + 60,
  waterColor: '#8d6a42',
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
    [-2262, 1060],
    JUNCTION,
  ],
  keys: [
    [-1560, 1028, 84],
    [-1720, 1034, 84],
    [-1800, 1026, 78],
    [-2210, 1062, FLOOR + 1],
  ],
  ways: [
    { id: 'rainforest-loop', kind: 'track', tones: { worn: '#a5846b' }, closed: true, points: LOOP_POINTS },
    { id: 'rainforest-middle', kind: 'track', tones: { worn: '#a2816a' }, points: MIDDLE },
    {
      id: 'rainforest-climb',
      kind: 'track',
      tones: { worn: '#a2816a' },
      points: CLIMB,
    },
    { id: 'rainforest-mud', kind: 'track', tones: { worn: '#745a47' }, points: MUDDY },
  ],
  ground: (x, z) => RIVER_LEVEL + above(x, z),
  ring,
  // There is none but the river, and saying so away from it saves looking for it there.
  water: (x, z) => (RIVER.isNear(x, z, 62) ? RIVER_LEVEL : -Infinity),
  surface: () => null,
  color,
  // Stained green and brown by all that grows over it and the damp that runs down it.
  rock: new THREE.Color('#74724f'),
  nature,
  spans: [
    {
      id: 'rainforest-logs',
      style: 'pier',
      way: 'rainforest-loop',
      from: BRIDGE.from,
      to: BRIDGE.to,
      width: 5.4,
      arch: 0.5,
    },
  ],
  stalls: [{ id: 'rainforest-bog', kind: 'bog', track: 'rainforest-mud', from: BOG.from, to: BOG.to }],
  anchors: [BOG.from - 10.5, BOG.to + 10.5].map(s => {
    const { x, z } = MUDDY_PATH.offset(s, 6);
    return { x, z, pitch: 'rainforest-bog', own: true };
  }),
  // The top of the hill, looking out over the trees to the falls.
  lookouts: [
    {
      id: 'rainforest-hill',
      x: HILL.x,
      z: HILL.z,
      radius: 15,
      bearing: Math.atan2(FALLS.x - HILL.x, FALLS.z - HILL.z),
      zoom: 2,
      pitch: 0.1,
    },
  ],
  // What the rest of the land is built round (see landmarks/rainforest.js).
  river: RIVER,
  riverLevel: RIVER_LEVEL,
  falls: FALLS,
  ford: FORD,
  hill: HILL,
  court: COURT,
  bog: BOG,
  bridge: BRIDGE,
  camp: CAMP,
});

// Its road is of the same red earth as its tracks, only paler, from the border on.
RAINFOREST.ways[0].tones = { strip: '#a9937a', worn: '#937865' };

function color(x, z, h, up, out) {
  const litter = smoothstep(fractalNoise(x / 19 + 7.7, z / 19 + 3.2, 2, 7229), 0.36, 0.62);
  const mossy = smoothstep(fractalNoise(x / 31 + 4.4, z / 31 + 9.1, 2, 7223), 0.44, 0.62);
  // The way nearest by, and how far off it is: worn bare along its middle, and green at its edges, where the light comes in.
  let worn = 0;
  let verge = 0;
  for (const [path, reach] of [
    [LOOP, 5],
    [MIDDLE_PATH, 4.8],
    [CLIMB_PATH, 4.4],
    [MUDDY_PATH, 6.2],
  ]) {
    if (!path.isNear(x, z, 14)) continue;
    const { distance } = path.nearest(x, z);
    worn = Math.max(worn, 1 - smoothstep(distance + (mossy - 0.5) * 1.4, 1.8, reach));
    verge = Math.max(verge, smoothstep(distance, 3, 6) * (1 - smoothstep(distance, 8, 14)));
  }
  const green = Math.max(0.3, mossy, verge * 0.75);
  out
    .copy(TONES.earth)
    .lerp(TONES.litter, litter * 0.7)
    .lerp(
      tone.copy(TONES.moss).lerp(TONES.fern, smoothstep(fractalNoise(x / 57, z / 57, 2, 7237), 0.4, 0.65)),
      green * 0.8,
    );
  // The top of the hill is open and green, and so is the ground up the mountains.
  const top = 1 - smoothstep(Math.hypot(x - HILL.x, z - HILL.z), 18, 40);
  out.lerp(TONES.moss, Math.max(top * 0.8, smoothstep(h, FLOOR + 14, FLOOR + 40) * 0.7));
  // And trodden about the camp, from the loop to the tent.
  const trodden = Math.hypot(x - CAMP.x, z - CAMP.z);
  worn = Math.max(worn, (1 - smoothstep(trodden + mossy * 4 + litter * 3, 7, 17)) * 0.75);
  // Darker down in the muddy hollow, and paler in patches, where the sun gets at it.
  tone
    .copy(TONES.clay)
    .lerp(TONES.dust, litter * 0.5)
    .lerp(TONES.mud, 1 - smoothstep(Math.hypot(x - BOG.x, z - BOG.z), 16, 50));
  out.lerp(tone, worn * 0.94);
  // Silt along the river, and the brown of its bed.
  const wet = h - RIVER_LEVEL;
  const silty = 1 - smoothstep(wet, 0.25, 1.1);
  out.lerp(TONES.sand, silty * 0.8).lerp(TONES.silt, 1 - smoothstep(wet, -0.7, 0.05));
  return green * (1 - worn) * (1 - silty) * 0.8;
}

function nature(x, z) {
  const river = 1 - smoothstep(RIVER.nearest(x, z).distance, 8, 70);
  const falls = 1 - smoothstep(Math.hypot(x - FALLS.pool.x, z - FALLS.pool.z), 14, 120);
  return { woods: 0.8, high: 0, river: Math.max(river * 0.7, falls * 0.8), falls };
}

/**
 * How far into the rainforest's own air a point is, from 0 at the gap its road comes in by to 1 under
 * its trees: warm and damp, so that the trees behind one another fade away one by one. It is thinner
 * up on the hill, `h` being how high the point lies, for the view over the trees.
 */
export function jungleAir(x, z, h) {
  if (x > -1880 || !RAINFOREST.has(x, z)) return 0;
  return smoothstep(-x, 1880, 2240) * (1 - 0.6 * smoothstep(h, FLOOR + 14, FLOOR + 32));
}
