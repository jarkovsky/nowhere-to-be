// The canyonlands, far out past the foothills to the south: a basin of red rock desert sunk between
// walls whose beds of rock run level and at the same height all over the land. The road comes straight out
// on the rim, turns along it and goes down the wall on a shelf with two hairpins to the floor, where a
// gravel road goes round three buttes. A dry wash winds across from a slot in the north-west to a gap in
// the south-east, and west of the road bare rock climbs in benches to an arch on the skyline. This file is its
// site, its ways, how its ground lies and what colour it is; what stands and grows there is in landmarks/canyonlands.js.
//
// Places in it are given as [x, z] from its middle, x east and z south, and heights above its floor, as
// the beds of rock have them (see landmarks/canyonlands-beds.js).
import * as THREE from 'three';
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { layLand } from './landsite.js';
import { BEDS } from './landmarks/canyonlands-beds.js';
import { createPath } from './path.js';

const MIDDLE = { x: -600, z: 2560 };
/** How high the basin's floor lies, and the rim over it. */
const FLOOR = 40;
const RIM = 52;

/** Something given from the land's middle and floor, where it is in the world. */
const placed = ([x, z, ...heights]) => [x + MIDDLE.x, z + MIDDLE.z, ...heights.map(h => h + FLOOR)];
const plan = points => points.map(p => placed(p));

// --- The ways ---------------------------------------------------------------------------------------

/** Each as [x, z, height]. The loop begins on a level stretch, and lies level through the wash, where it fords it. */
const LOOP = [
  [10, -158, 3],
  [110, -152, 3],
  [180, -150, 2.2],
  [232, -124, 2],
  [264, -76, 3],
  [285, 0, 3.6],
  [268, 85, 2.2],
  [240, 130, -1.6],
  [206, 167, -1.6],
  [150, 215, 2],
  [75, 248, 3],
  [-15, 258, 4],
  [-95, 248, 4],
  [-175, 205, 3.4],
  [-240, 130, 4],
  [-262, 40, 5],
  [-248, -50, 4],
  [-224, -100, -1],
  [-184, -139, -1],
  [-110, -168, 3],
  [-40, -164, 3],
];
/** The road's last stretch, out onto the rim, straight at the view. */
const ROAD_END = [
  [-94, -430, 53.4],
  [-84, -376, 52],
  [-78, -334, 52],
];
const SHELF = [
  ROAD_END.at(-1),
  [-60, -302, 52],
  [-28, -287, 52],
  [12, -285, 52],
  [50, -286, 50.6],
  [140, -280, 42.6],
  [204, -269, 36.8],
  [231, -252, 33.8],
  [214, -236, 31.4],
  [140, -228, 24.2],
  [82, -222, 18.4],
  [62, -206, 16],
  [82, -192, 13.4],
  [150, -184, 7],
  [195, -172, 3.4],
  [222, -150, 2.1],
  [232, -124, 2],
];
/** The bed of the wash from the bowl it rises in, through the slot and across the floor, to where it leaves the land. */
const WASH = [
  [-338, -298, 4],
  [-318, -264, 4],
  [-282, -252, 3],
  [-256, -228, 2],
  [-262, -196, 1],
  [-238, -165, 0],
  [-205, -121, -1],
  [-130, -92, -1.1],
  [-40, -82, -1.2],
  [50, -66, -1.3],
  [120, -30, -1.4],
  [160, 30, -1.5],
  [180, 85, -1.5],
  [222, 150, -1.6],
  [265, 190, -2.2],
  [300, 222, -2.6],
  [345, 250, -3],
  [420, 270, -3.4],
  [520, 300, -4],
  [720, 340, -5],
];
const [SLOT_END, SLOT_MOUTH, FORD, CROSSING, FOOT] = [0, 6, 6, 13, 15];
/** The hard trail over the slickrock, from the loop to the arch, and the easy way up to it from the south. */
const SLICKROCK = [
  [-248, -50, 4],
  [-272, -60, 4.2],
  [-300, -62, 7.4],
  [-336, -40, 12],
  [-322, 0, 15],
  [-360, 28, 17],
  [-346, 66, 15.4],
  [-316, 92, 15.4],
  [-330, 126, 18],
  [-366, 148, 22],
  [-352, 188, 25],
  [-368, 220, 28],
  [-338, 250, 31.4],
  [-314, 262, 34],
  [-292, 270, 34],
];
const LOOKOUT = [
  [-95, 248, 4],
  [-102, 270, 4.4],
  [-120, 300, 7.4],
  [-165, 326, 13],
  [-222, 341, 19.8],
  [-272, 336, 25.8],
  [-304, 312, 30.6],
  [-309, 286, 33.8],
  [-292, 270, 34],
];
const HOODOOS = [
  [150, 215, 2],
  [156, 238, 2.4],
  [158, 270, 4.4],
  [120, 322, 6],
  [50, 328, 6],
  [8, 300, 5],
  [-10, 278, 4.2],
  [-15, 258, 4],
];
/** Off the loop to the camp and back to it. It goes by where a car stands there a little askew, so that one steered only roughly at it is not taken to be driving past. */
const PULL_OFF = [
  [-240, 130, 4],
  [-210, 128, 4],
  [-186, 116, 4],
  [-180, 100, 4],
  [-186.2, 80, 4],
  [-192.4, 60, 4],
  [-198.6, 40, 4],
  [-212, 26, 4.4],
  [-234, 26, 4.8],
  [-262, 40, 5],
];

const line = points => points.map(([x, z]) => placed([x, z]));
const loop = createPath(line(LOOP), { closed: true });
/** The point of the loop nearest a place, for a way that begins or ends there. */
const onLoop = ([x, z, h]) => {
  const { sample } = loop.nearest(...placed([x, z]));
  return [sample.x - MIDDLE.x, sample.z - MIDDLE.z, h];
};
const joined = (points, first = true, last = false) =>
  points.map((p, i) => ((i === 0 && first) || (i === points.length - 1 && last) ? onLoop(p) : p));
const way = points => ({ points: line(points), keys: plan(points) });

/** Points of a way with how high it lies along it, straight between them: `{ path, level(s) }`, above the floor. */
function graded(points) {
  const path = createPath(line(points));
  const at = points.map(p => [path.nearest(...placed([p[0], p[1]])).s, p[2]]);
  return {
    path,
    level(s) {
      const next = at.findIndex(([along]) => along > s);
      if (next < 1) return next ? at.at(-1)[1] : at[0][1];
      const [a, b] = [at[next - 1], at[next]];
      return lerp(a[1], b[1], (s - a[0]) / (b[0] - a[0]));
    },
  };
}
const wash = graded(WASH);
/** The two upper legs of the shelf road, for the terraces under them. */
const upper = graded(SHELF.slice(0, 7));
const lower = graded(SHELF.slice(8, 11));

// --- The rock ----------------------------------------------------------------------------------------

/**
 * The edges of the walls, as [x, z] with the rock on the left of the way they run (see wallSlices in
 * landmarks/canyonlands-rock.js, which builds them).
 */
const EDGES = {
  west: [
    [-470, -110],
    [-400, -112],
    [-300, -122],
    [-256, -148],
    [-247, -160],
  ],
  rim: [
    [-227, -172],
    [-214, -204],
    [-176, -228],
    [-128, -246],
    [-70, -247],
    [-10, -244],
    [30, -247],
    [62, -243],
  ],
  // Along the inside of the middle leg of the shelf road, under the upper one.
  shelf: [
    [58, -244],
    [92, -231.5],
    [140, -236.5],
    [204, -245],
  ],
  east: [
    [240, -260],
    [241, -244],
    [246, -212],
    [254, -188],
    [300, -164],
    [332, -150],
    [334, -66],
    [312, -28],
    [310, 10],
    [334, 44],
    [332, 120],
    [326, 168],
    [326, 204],
    [346, 222],
    [420, 234],
    [560, 262],
  ],
  terrace: [
    [80, -205],
    [110, -198],
    [150, -192.5],
    [200, -180.5],
    [218, -166],
    [244, -164],
    [262, -178],
  ],
  south: [
    [560, 338],
    [430, 300],
    [345, 280],
    [300, 300],
    [240, 320],
    [130, 364],
    [40, 354],
    [-50, 348],
    [-92, 372],
    [-104, 430],
  ],
};
/** The three buttes, and how high each is. */
const BUTTES = [
  {
    top: 58,
    line: [
      [-108, 2],
      [-84, -22],
      [-48, -18],
      [-34, 6],
      [-42, 32],
      [-78, 40],
      [-104, 26],
    ],
  },
  {
    top: 50,
    line: [
      [44, 40],
      [66, 28],
      [84, 44],
      [78, 68],
      [54, 72],
    ],
  },
  {
    top: 46,
    line: [
      [-2, 112],
      [14, 106],
      [22, 122],
      [8, 132],
      [-4, 126],
    ],
  },
];

/** A stretch of rock inside `points`: `{ into(x, z) }`, how far in from its edge a point is, in metres, up to `most`: negative outside. */
function rock(points, most = 34) {
  const [xs, zs] = [points.map(p => p[0]), points.map(p => p[1])];
  const box = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...zs) - 1, Math.max(...zs) + 1];
  return (x, z) => {
    if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) return -1;
    let [inside, near] = [false, most * most];
    for (let i = 0, k = points.length - 1; i < points.length; k = i++) {
      const [ax, az] = points[i];
      const [bx, bz] = points[k];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
      const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      near = Math.min(near, (x - ax - (bx - ax) * t) ** 2 + (z - az - (bz - az) * t) ** 2);
    }
    return inside ? Math.sqrt(near) : -1;
  };
}
/** Off the land's edge, as far as its rock goes. */
const FAR = 1400;
const ROCKS = {
  north: rock([
    [-FAR, -110],
    ...EDGES.west,
    ...EDGES.rim,
    ...EDGES.shelf,
    ...EDGES.east,
    [FAR, 300],
    [FAR, -FAR],
    [-FAR, -FAR],
  ]),
  terrace: rock([...EDGES.terrace, [240, -222], [204, -231], [140, -222], [92, -217], [80, -212]]),
  south: rock([[FAR, 360], ...EDGES.south, [-120, FAR], [FAR, FAR]]),
};
const BUTTE_ROCKS = BUTTES.map(({ line: edge, top }) => ({ into: rock(edge), top }));

/** How high the ground lies under a wall's face and behind it, `d` metres in from its edge: always a little under what is built there. */
const PROFILE = [
  [2, -4],
  [5, 20],
  [9, 36.5],
  [13, 48],
  [17, 52],
];
function under(d) {
  if (d <= PROFILE[0][0]) return -Infinity;
  const next = PROFILE.findIndex(([at]) => at > d);
  if (next < 0) return RIM;
  const [a, b] = [PROFILE[next - 1], PROFILE[next]];
  return lerp(a[1], b[1], (d - a[0]) / (b[0] - a[0]));
}

/** What the benches of bare rock in the west are laid through: both ways up them and a few places more. */
const BENCHES = [
  ...SLICKROCK,
  ...LOOKOUT,
  ...LOOP.slice(12, 17),
  [-400, -70, 16],
  [-430, 30, 22],
  [-410, 110, 25],
  [-430, 200, 33],
  [-420, 290, 35],
  [-350, 330, 35],
  [-270, 400, 34],
  [-180, 400, 27],
  [-110, 340, 9],
  [-292, -96, 8],
];
/** How high the benches lie at a point: each place's own height near it, and between them one runs into the next. */
function bench(x, z) {
  let [sum, weight] = [0, 0];
  for (const [px, pz, h] of BENCHES) {
    const w = 1 / ((x - px) ** 2 + (z - pz) ** 2 + 60) ** 1.6;
    sum += h * w;
    weight += w;
  }
  return sum / weight;
}

/** How far from the wash's middle a point is, up to `reach` metres, and how far along it. */
const NOT_NEAR = { distance: Infinity, s: 0 };
function besideWash(wx, wz, reach) {
  const { x0, x1, z0, z1 } = wash.path.box;
  if (wx < x0 - reach || wx > x1 + reach || wz < z0 - reach || wz > z1 + reach) return NOT_NEAR;
  return wash.path.nearest(wx, wz);
}
/** Half the breadth of the wash's bed: narrow in the slot, broad out on the floor. */
const slotEnds = wash.path.nearest(...placed(WASH[SLOT_MOUTH - 1])).s;
const washHalf = s => lerp(4.2, 7.5, smoothstep(s, slotEnds - 10, slotEnds + 50));

/** The dry side washes that come down to it across the floor, each from where it begins to where it runs into the bed. */
const GULLIES = [
  [
    [230, -96],
    [207, -68],
    [192, -36],
    [171, -10],
    [150, 14],
  ],
  [
    [116, 182],
    [131, 150],
    [150, 118],
    [180, 90],
  ],
  [
    [-130, 26],
    [-152, -10],
    [-145, -50],
    [-133, -90],
  ],
].map(points => createPath(line(points)));
/** How much of a side wash is at a point, 0 to 1 in the middle of its bed: nothing at its head, broader the further down. */
function inGully(wx, wz) {
  let most = 0;
  for (const path of GULLIES) {
    const { x0, x1, z0, z1 } = path.box;
    if (wx < x0 - 9 || wx > x1 + 9 || wz < z0 - 9 || wz > z1 + 9) continue;
    const { s, distance } = path.nearest(wx, wz);
    const share = s / path.length;
    most = Math.max(most, smoothstep(share, 0, 0.35) * (1 - smoothstep(distance, 0.8 + share * 1.6, 4.6 + share * 3)));
  }
  return most;
}

/** How much of the ground at a point is bare benches, from 0 to 1. */
const onBenches = (x, z) => smoothstep(Math.hypot(x / 262, z / 250), 1.02, 1.17) * smoothstep(-x, 40, 95);

/** The floor and the benches, before any wall stands on them, [x, z] from the land's middle. */
function floor(x, z) {
  const sand =
    3 +
    (fractalNoise(x / 130 + 2.6, z / 130 + 7.4, 3, 7603) - 0.5) * 3.4 +
    (fractalNoise(x / 34 + 6.1, z / 34 + 1.8, 2, 7605) - 0.5) * 1.5;
  const bare = onBenches(x, z);
  if (!bare) return sand;
  // Swells of old dunes turned to stone.
  const swell = (fractalNoise(x / 26 + 3.7, z / 26 + 8.2, 2, 7607) - 0.5) * 4.6;
  return lerp(sand, bench(x, z) + swell, bare);
}

/** How high each of the treads lies that the bare rock goes down in from the view on the rim to the edge. */
const TREADS = [37.4, 42.1, 46.9, 51.6];
/** How far up from one tread to the next the rock lies where its face begins and where it is up, 0 to 1. */
const RISER = [0.42, 0.86];
/** A slope `h` high at a point, broken into those treads: nearly level, and then a steep step that a face of rock is built before. */
function stepped(h) {
  const k = TREADS.findIndex((low, i) => h > low && h <= TREADS[i + 1]);
  if (k < 0) return h;
  const [low, high] = [TREADS[k], TREADS[k + 1]];
  const t = (h - low) / (high - low);
  return low + (high - low) * (0.14 * t + 0.86 * smoothstep(t, ...RISER));
}
/** The slope before the view as it would lie without its treads: its height, coming out in noses here and drawn back in coves there. */
function slopeBefore(x, z) {
  const { s, distance, sample } = upper.path.nearest(x + MIDDLE.x, z + MIDDLE.z);
  const deep = lerp(14.6, 6.5, smoothstep(x, 50, 110));
  const west = 1 - smoothstep(x, 40, 78);
  const coves =
    (valueNoise((x + MIDDLE.x) / 21 + 3.4, (z + MIDDLE.z) / 30 + 6.9, 7615) - 0.62) *
    11 *
    west *
    smoothstep(distance, 8, 16);
  const dip = upper.level(s) - clamp((distance - 6) * 0.52 - coves, 0, deep);
  const before = smoothstep(z - sample.z + MIDDLE.z, 0, 9 + distance * 0.8) * smoothstep(x, -146, -104);
  return { dip, before, west };
}

/** How high the rock stands behind the edges of the north and the east at [x, z] from the land's middle. */
function brow(x, z) {
  const [wx, wz] = [x + MIDDLE.x, z + MIDDLE.z];
  let top = RIM + (fractalNoise(wx / 60 + 1.9, wz / 60 + 4.2, 2, 7611) - 0.5) * 2;
  // The rock over the slot stands lower than the rim, and rises to it.
  if (x < -190 && z > -390) {
    const { distance } = wash.path.nearest(wx, wz);
    top = Math.min(top, 29 + Math.max(0, distance - 24) * 0.8);
  }
  // Before the view, and under the upper leg of the shelf road, it dips to the edge.
  if (x > -150 && x < 236 && z > -344) {
    const { dip, before, west } = slopeBefore(x, z);
    const lies = lerp(top, dip, before);
    top = Math.min(
      top,
      west > 0 && before > 0.5 ? lerp(lies, stepped(lies), west * smoothstep(before, 0.5, 0.8)) : lies,
    );
  }
  return top;
}
/** How high the terrace stands between the two lower legs of the shelf road. */
function terrace(x, z) {
  const { s, distance } = lower.path.nearest(x + MIDDLE.x, z + MIDDLE.z);
  return lower.level(s) - clamp((distance - 6) * 0.52, 0, 6);
}
const southern = (x, z) => RIM + (fractalNoise((x + MIDDLE.x) / 60, (z + MIDDLE.z) / 60, 2, 7613) - 0.5) * 2;

/** Where the rim has a hollow with a village in it (see landmarks/canyonlands-walls.js). */
const HOLLOW = [-151, -238];
/** How high the ground lies above the floor at [x, z] from the land's middle. */
function lie(x, z) {
  const [wx, wz] = [x + MIDDLE.x, z + MIDDLE.z];
  let h = floor(x, z);
  const walls = [
    [ROCKS.north, brow],
    [ROCKS.terrace, terrace],
    [ROCKS.south, southern],
  ];
  // Behind the hollow with the village in it the ground stands further back.
  const back = 11 * (1 - smoothstep(Math.hypot(x - HOLLOW[0], z - HOLLOW[1]), 22, 32));
  for (const [into, top] of walls) {
    const d = into(x, z) - back;
    if (d > 0) h = Math.max(h, Math.min(under(d), top(x, z)));
  }
  for (const { into, top } of BUTTE_ROCKS) h = Math.max(h, Math.min(under(into(x, z)), top - 4));
  h -= 1.1 * inGully(wx, wz);
  // The wash is worn into all of it, and the bowl at its head.
  const { s, distance } = besideWash(wx, wz, 40);
  if (distance < 40) {
    const half = washHalf(s);
    const bed = wash.level(s);
    const bank = s < slotEnds ? smoothstep(distance, half + 1, half + 7) : smoothstep(distance, half, half + 9);
    h = lerp(bed, Math.max(h, bed), bank);
  }
  const bowl = Math.hypot(x - BOWL[0], z - BOWL[1]);
  if (bowl < BOWL[2] + 14) h = lerp(BOWL[3], h, smoothstep(bowl, BOWL[2] + 7, BOWL[2] + 14));
  return h;
}
/** The round bowl at the end of the slot: [x, z, how far it reaches, its floor]. */
const BOWL = [-340, -303, 17, 4];

const ground = (wx, wz) => FLOOR + lie(wx - MIDDLE.x, wz - MIDDLE.z);

/**
 * The land past its fence: the same walls run on, with mesas standing on them, but in the south-west,
 * where the benches end against the sky and the great arch stands alone.
 */
function ring(wx, wz, out) {
  const [x, z] = [wx - MIDDLE.x, wz - MIDDLE.z];
  const here = lie(x, z);
  // Up onto the rim's height behind the benches.
  const westerly = fractalNoise(wx / 120 + 8.3, wz / 120 + 2.9, 2, 7621);
  const arch = 1 - smoothstep(Math.abs(Math.atan2(-x - 60, z + 40) - 0.72), 0.2, 0.34);
  const wall = Math.max(0, under(out - 34 - 90 * smoothstep(westerly, 0.44, 0.7))) * (1 - arch);
  const lies = Math.max(here, x < 0 && z > -120 ? wall : 0);
  // Whole mesas with gaps between them.
  const mesa = smoothstep(fractalNoise(wx / 150 + 4.4, wz / 150 + 6.6, 2, 7627), 0.47, 0.51);
  const higher = smoothstep(fractalNoise(wx / 110 + 1.1, wz / 110 + 9.6, 2, 7629), 0.5, 0.53);
  const top = smoothstep(out, 86, 96) * mesa * (17 + 19 * higher) * smoothstep(here, 38, 46) * (1 - arch);
  return Math.max(0, lies - here) + top;
}

// --- What it looks like -----------------------------------------------------------------------------

const STONE = BEDS.map(([to, tone]) => ({ to: to + FLOOR, tone: new THREE.Color(tone) }));
/**
 * The colour of the bed of rock at a height, into `out`: its edges waver a little, and no bed is quite of one colour.
 * Out on the mesas past the fence it is as the walls are. Where one drives it is only a bank between those, with sand
 * run down over it: near to the colour of the ground, as the dark beds look violet in the shade.
 */
function stone(x, z, h, out) {
  const at = h + (valueNoise(x / 23, z / 23, 7631) - 0.5) * 0.7;
  out.copy(STONE.find(({ to }) => at < to).tone);
  const far = Math.max(Math.abs(x - MIDDLE.x) / 400, Math.abs(z - MIDDLE.z) / 380);
  const near = 1 - smoothstep(far, 1, 1.12);
  if (near > 0)
    out.lerp(h < FLOOR + 20 ? TONES.sand : TONES.slab, near * lerp(0.62, 0.86, smoothstep(h, FLOOR + 14, FLOOR + 9)));
  return out.multiplyScalar(0.94 + 0.12 * valueNoise(x / 9, z / 9, 7633));
}

const TONES = Object.fromEntries(
  Object.entries({
    sand: '#cf8a5c',
    pale: '#dda878',
    crust: '#a85f42',
    sage: '#a19a6e',
    wash: '#e5c49a',
    slab: '#d3885a',
    bleached: '#e4b186',
    streak: '#b5694a',
  }).map(([name, tone]) => [name, new THREE.Color(tone)]),
);

/** The treads before the view, from the lowest up. */
const BANDS = ['#b0603d', '#d9a070', '#c0714a'].map(tone => new THREE.Color(tone));

function color(wx, wz, h, up, out) {
  const [x, z] = [wx - MIDDLE.x, wz - MIDDLE.z];
  const broad = fractalNoise(wx / 84 + 3.3, wz / 84 + 9.1, 2, 7641);
  const sage = smoothstep(fractalNoise(wx / 27 + 7.2, wz / 27 + 2.4, 2, 7643), 0.5, 0.72);
  out
    .copy(TONES.sand)
    .lerp(TONES.pale, smoothstep(broad, 0.42, 0.66) * 0.7)
    .lerp(TONES.crust, smoothstep(broad, 0.5, 0.3) * 0.6)
    .lerp(TONES.sage, sage * 0.4);
  // Bare rock on the benches and up on the rim, with sand lying in its hollows.
  const high = Math.max(onBenches(x, z), smoothstep(h, FLOOR + 30, FLOOR + 38));
  const drift = smoothstep(fractalNoise(wx / 31 + 1.2, wz / 31 + 5.8, 2, 7647), 0.56, 0.68);
  const bare = high * (1 - drift);
  if (bare > 0) {
    // The sweep of the old dunes in the stone.
    const sweep = Math.sin(h * 2.3 + (wx + wz * 0.6) * 0.16 + valueNoise(wx / 19, wz / 19, 7651) * 7);
    const tone = TONES.slab.clone().lerp(TONES.bleached, 0.5 + 0.38 * sweep);
    tone.lerp(TONES.streak, smoothstep(valueNoise(wx / 13, wz / 13, 7653), 0.62, 0.86) * 0.5);
    out.lerp(tone, bare);
  }
  // Each of the treads before the view is of another bed, from red at the edge to pale up by the road, darker under the face behind it.
  if (z > -330 && z < -238 && x > -140 && x < 84 && h > FLOOR + 36) {
    const k = TREADS.findIndex((low, i) => h <= FLOOR + (TREADS[i + 1] ?? 99));
    const share = (h - FLOOR - TREADS[k]) / (TREADS[k + 1] - TREADS[k]);
    const there = smoothstep(x, -140, -110) * (1 - smoothstep(x, 50, 84)) * smoothstep(z, -322, -306);
    if (k < TREADS.length - 1) {
      out.lerp(BANDS[k], there * (0.45 + 0.35 * valueNoise(wx / 7, wz / 7, 7655)));
      out.multiplyScalar(1 - 0.3 * there * smoothstep(share, 0.03, 0.12) * (1 - smoothstep(share, 0.86, 0.95)));
    }
  }
  const { s, distance } = besideWash(wx, wz, 24);
  if (distance < 24) {
    const half = washHalf(s);
    out.lerp(TONES.wash, (1 - smoothstep(distance, half - 1, half + 6)) * 0.9);
  }
  out.lerp(TONES.wash, inGully(wx, wz) * 0.75);
  out.multiplyScalar(0.94 + 0.12 * valueNoise(wx / 11, wz / 11, 7649));
  return sage * 0.35 * (1 - bare);
}

/** Bare earth, and the wheel marks in it. */
const DIRT = { strip: '#c98a60', worn: '#a96a48' };
const SAND = { worn: '#c49468' };
const SLAB = { strip: '#d3936a', worn: '#a5735a' };

const slickrock = createPath(line(joined(SLICKROCK)));
/** The pocket of deep sand between two swells of the hard trail that holds a car until it is winched out. */
const POCKET = (() => {
  const { s } = slickrock.nearest(...placed([-331, 79]));
  return { from: s - 5, to: s + 5 };
})();

const placeOf = (id, [x, z], more) => ({ id, x: x + MIDDLE.x, z: z + MIDDLE.z, ...more });

export const CANYONLANDS = layLand({
  id: 'canyonlands',
  side: 'south',
  ...MIDDLE,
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
    ...line(ROAD_END),
  ],
  keys: [[-842, 1560, 76], [-840, 1660, 88], [-852, 1800, 97], [-782, 2010, 96], ...plan(ROAD_END)],
  ways: [
    { id: 'canyonlands-loop', kind: 'gravel', closed: true, tones: DIRT, ...way(LOOP) },
    // Down the wall on a shelf.
    { id: 'canyonlands-shelf', kind: 'gravel', tones: DIRT, ...way(joined(SHELF, false, true)) },
    // Along the bed of the wash, down from the loop and back up to it, and on to its foot.
    { id: 'canyonlands-wash', kind: 'track', tones: SAND, ...way(joined(WASH.slice(FORD, CROSSING + 1), true, true)) },
    { id: 'canyonlands-foot', kind: 'track', tones: SAND, ...way(joined(WASH.slice(CROSSING, FOOT + 1))) },
    // And up it into the slot.
    { id: 'canyonlands-slot', kind: 'track', tones: SAND, ...way(joined(WASH.slice(SLOT_END, FORD + 1).reverse())) },
    { id: 'canyonlands-slickrock', kind: 'track', tones: SLAB, ...way(joined(SLICKROCK)) },
    { id: 'canyonlands-lookout', kind: 'track', tones: SLAB, ...way(joined(LOOKOUT)) },
    { id: 'canyonlands-sitters', kind: 'track', tones: DIRT, ...way(joined(HOODOOS, true, true)) },
    { id: 'canyonlands-camp', kind: 'track', tones: DIRT, ...way(joined(PULL_OFF, true, true)) },
  ],
  stalls: [{ id: 'canyonlands-sand', kind: 'bog', track: 'canyonlands-slickrock', ...POCKET }],
  anchors: [POCKET.from - 10.5, POCKET.to + 10.5].map(s => {
    const { x, z } = slickrock.offset(s, 6);
    return { x, z, pitch: 'canyonlands-sand', own: true };
  }),
  lookouts: [
    placeOf('canyonlands-rim', [-44, -294], { radius: 12, bearing: Math.atan2(-26, 330), zoom: 1.2, pitch: 0.02 }),
    placeOf('canyonlands-arch', [-294, 271], { radius: 10, bearing: Math.atan2(260, -240), zoom: 1.5, pitch: 0.05 }),
  ],
  campsite: { x: MIDDLE.x - 179.3, z: MIDDLE.z + 69.1, y: FLOOR + 3.6, heading: 0.3 },
  ground,
  ring,
  stone,
  water: () => -Infinity,
  surface(wx, wz) {
    const { s, distance } = besideWash(wx, wz, 10);
    if (distance < washHalf(s)) return 'sand';
    return onBenches(wx - MIDDLE.x, wz - MIDDLE.z) > 0.6 ? 'track' : null;
  },
  color,
  nature: () => ({ desert: 1, high: 0.25 }),
});

// The road is of the red dirt of the land it leads to.
CANYONLANDS.ways[0].tones = DIRT;

/** What the things that stand there are placed by. */
export const CANYONLANDS_LIE = {
  middle: MIDDLE,
  tops: { north: brow, terrace, south: southern },
  shelf: { path: createPath(line(SHELF)), upper },
  floor: FLOOR,
  rim: RIM,
  edges: EDGES,
  buttes: BUTTES,
  wash,
  washHalf,
  bowl: BOWL,
  slotEnds,
  treads: { heights: TREADS, riser: RISER, slope: slopeBefore },
  ways: { LOOP, SLICKROCK, LOOKOUT },
  pocket: POCKET,
  onBenches,
};
