// The savanna, far out past the spruce forest to the west: a wide golden plain under a long red
// escarpment, which the road comes through at a gap. Below the gap is a waterhole the animals come down to;
// behind it granite domes stand out of the grass, a brown river of pools and sand goes round
// under them, and a dry white pan shines beyond. This file is its site, its ways, how its ground lies and
// what colour it is; what stands and grows there is in landmarks/savanna.js.
import * as THREE from 'three';
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { layLand, mountainsRound } from './landsite.js';
import { createPath } from './path.js';

/** Roughly how high the plain lies, how high the top of the escarpment stands, and the river, one level all the way. */
const PLAIN = 70;
const SCARP = 106;
const RIVER_LEVEL = 66.4;

const TONES = {
  gold: new THREE.Color('#c4aa6a'),
  straw: new THREE.Color('#d9ca96'),
  russet: new THREE.Color('#b1925b'),
  green: new THREE.Color('#8d9558'),
  fresh: new THREE.Color('#86a04a'),
  earth: new THREE.Color('#a87352'),
  dust: new THREE.Color('#bf9c78'),
  sand: new THREE.Color('#d9bd8c'),
  mud: new THREE.Color('#7d6246'),
  black: new THREE.Color('#544a40'),
  ash: new THREE.Color('#6d6654'),
  pan: new THREE.Color('#e6decb'),
  cracked: new THREE.Color('#cfc4ab'),
};
/** Granite, grey-buff, with what the rain and the lichen have made of it. */
const GRANITE = {
  bare: new THREE.Color('#b0a89c'),
  pale: new THREE.Color('#c6beb1'),
  streak: new THREE.Color('#736a60'),
  rust: new THREE.Color('#a5744a'),
  lichen: new THREE.Color('#8f957c'),
};
const REDROCK = {
  bare: new THREE.Color('#a8694a'),
  pale: new THREE.Color('#c08a62'),
  dark: new THREE.Color('#7f4a38'),
};

// --- The river ----------------------------------------------------------------------------

/** From the hills in the west round to the south, and how wide its bed is either side of its middle. */
const RIVER = createPath([
  [-3060, -480],
  [-2970, -436],
  [-2890, -398],
  [-2812, -374],
  [-2760, -318],
  [-2704, -266],
  [-2642, -230],
  [-2584, -190],
  [-2540, -128],
  [-2514, -40],
  [-2520, 60],
]);
/** Whether a point is within `reach` metres of the box round a path. */
const boxed = (x, z, reach, { box: { x0, x1, z0, z1 } }) =>
  x > x0 - reach && x < x1 + reach && z > z0 - reach && z < z1 + reach;
/**
 * The place along a path nearest a point within `reach` metres of it, `{ s, distance, side }`, or null. A path's own
 * nearest() is exact only close to it; here the whole length is looked along, roughly and then closely.
 */
function beside(x, z, reach, path = RIVER) {
  if (!boxed(x, z, reach, path)) return null;
  const { samples } = path;
  let [best, least] = [0, Infinity];
  const look = (from, to, step) => {
    for (let i = Math.max(0, from); i < Math.min(samples.length, to); i += step) {
      const d = (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2;
      if (d < least) [least, best] = [d, i];
    }
  };
  look(0, samples.length, 10);
  if (least > (reach + 10) ** 2) return null;
  look(best - 9, best + 10, 1);
  if (least > reach * reach) return null;
  const at = samples[best];
  return { s: at.s, distance: Math.sqrt(least), side: (x - at.x) * -at.dz + (z - at.z) * at.dx };
}
const BED = 13;
/** And how far its banks go up from there to the plain. */
const BANK = 58;

// --- The ways -----------------------------------------------------------------------------

/**
 * Round the whole of it, winding, so that what comes next is behind a thicket or a rise until it is nearly
 * there: from the foot of the road south, through the old baobab and over the
 * river, through the termites' city, back over the river below the lions' rocks, by the pan and the airstrip.
 */
const LOOP = [
  [-2411, -562],
  [-2402, -520],
  [-2412, -470],
  [-2411, -404],
  [-2411, -372],
  [-2424, -326],
  [-2404, -278],
  [-2428, -228],
  [-2478, -222],
  [-2520, -246],
  [-2560, -216],
  [-2604, -160],
  [-2660, -146],
  [-2708, -172],
  [-2764, -164],
  [-2796, -206],
  [-2788, -256],
  [-2838, -280],
  [-2888, -318],
  [-2872, -380],
  [-2872, -424],
  [-2842, -474],
  [-2864, -530],
  [-2846, -588],
  [-2864, -640],
  [-2834, -704],
  [-2832, -756],
  [-2782, -796],
  [-2718, -790],
  [-2660, -810],
  [-2606, -782],
  [-2548, -790],
  [-2496, -762],
  [-2492, -712],
  [-2468, -690],
  [-2458, -642],
  [-2432, -602],
];
const LOOP_PATH = createPath(LOOP, { closed: true });
const onLoop = (x, z) => (({ sample }) => [sample.x, sample.z])(LOOP_PATH.nearest(x, z));
const LOOP_START = onLoop(-2411, -562);
/** Where the loop fords the river, by how far down it: there it is shallow, with firm sand under it. */
const FORDS = LOOP_PATH.samples
  .filter(p => RIVER.isNear(p.x, p.z, 2))
  .map(p => RIVER.nearest(p.x, p.z).s)
  .filter((s, i, all) => i === 0 || Math.abs(s - all[i - 1]) > 30);
const atFord = s => Math.max(0, ...FORDS.map(at => 1 - smoothstep(Math.abs(s - at), 14, 34)));

/** Across the middle, from the loop near the old baobab over the open plain, where the herds are, and out to the loop again. */
const MIDDLE = [
  onLoop(-2411, -436),
  [-2440, -446],
  [-2484, -462],
  [-2516, -500],
  [-2534, -548],
  [-2530, -596],
  [-2516, -634],
  [-2522, -676],
  [-2508, -706],
  onLoop(-2492, -722),
];
const MIDDLE_PATH = createPath(MIDDLE);
const onMiddle = (x, z) => (({ sample }) => [sample.x, sample.z])(MIDDLE_PATH.nearest(x, z));

/** The hard trail: up the river's bed, where the sand is deep, over black mud and up through the domes. */
const TRAIL = [
  onLoop(-2566, -210),
  [-2590, -208],
  [-2622, -228],
  [-2662, -252],
  [-2690, -276],
  [-2694, -302],
  [-2676, -324],
  [-2652, -342],
  [-2626, -358],
  [-2602, -380],
  [-2592, -410],
  [-2602, -438],
  [-2622, -458],
  [-2642, -476],
  [-2644, -502],
  [-2622, -524],
  [-2588, -532],
  [-2558, -530],
  onMiddle(-2530, -534),
];
const TRAIL_PATH = createPath(TRAIL);
/** Its two bogs, the deep sand and the black mud, by where their middles are. */
const bogAt = (x, z, half) => {
  const { s } = TRAIL_PATH.nearest(x, z);
  return { ...TRAIL_PATH.at(s), from: s - half, to: s + half };
};
const SANDY = bogAt(-2642, -240, 6);
const COTTON = bogAt(-2664, -333, 6);
/** How high it lies along the way up the rocks, as [x, z, height]: up to there it lies as the ground does. */
const CLIMB = [
  [-2602, -380, PLAIN + 1.6],
  [-2593, -400, PLAIN + 3.4],
  [-2598, -430, PLAIN + 9.6],
  [-2606, -443, PLAIN + 11.4],
  [-2624, -460, PLAIN + 16.4],
  [-2636, -470, PLAIN + 17.4],
  [-2643, -480, PLAIN + 15.6],
  [-2643, -504, PLAIN + 8.4],
  [-2622, -524, PLAIN + 3.4],
  [-2588, -532, PLAIN + 0.6],
];

// --- The places ---------------------------------------------------------------------------

/** The waterhole below the gap: an oval, `level` its water. */
const HOLE = { x: -2396, z: -654, rx: 26, rz: 18, level: PLAIN - 1.6 };
/** How far out from its shore a point is, negative over its water, about right within a few tens of metres. */
function holeOut(x, z) {
  const [dx, dz] = [(x - HOLE.x) / HOLE.rx, (z - HOLE.z) / HOLE.rz];
  const from = Math.hypot(dx, dz);
  if (from > 5) return 90;
  const bays = (valueNoise(x / 13 + 3.1, z / 13 + 7.7, 7751) - 0.5) * 9;
  return ((from - 1) * from * HOLE.rx * HOLE.rz) / Math.max(1, Math.hypot(dx * HOLE.rz, dz * HOLE.rx)) + bays;
}

/** Where a car stands at the hide, off the loop. */
const HIDE = { x: -2447, z: -668 };

/** The dry pan: level white mud, with a hand's breadth of water left at its far side. */
const PAN = { x: -2742, z: -698, radius: 78, level: PLAIN - 1.5 };
const panOut = (x, z) => Math.hypot(x - PAN.x, z - PAN.z) - PAN.radius - (valueNoise(x / 40, z / 40, 7703) - 0.5) * 26;
const SHALLOW = { x: -2700, z: -730, radius: 30 };
const shallowOut = (x, z) =>
  Math.hypot(x - SHALLOW.x, (z - SHALLOW.z) * 1.35) - SHALLOW.radius - (valueNoise(x / 17, z / 17, 7753) - 0.5) * 16;
const PAN_WATER = PAN.level - 0.09;

/** Domes of granite: a middle, how far each reaches, how high it stands over the plain, how it is turned, and how square its shoulders are. */
const DOMES = [
  // One long whaleback under all of them.
  { x: -2652, z: -440, rx: 74, rz: 46, high: 9.5, turn: 0.42, full: 0.9, gentle: 0.3 },
  { x: -2670, z: -452, rx: 40, rz: 29, high: 33, turn: 0.5, full: 0.7 },
  { x: -2610, z: -486, rx: 28, rz: 21, high: 22, turn: -0.4, full: 0.66 },
  { x: -2704, z: -420, rx: 30, rz: 22, high: 17, turn: 0.2, full: 0.7 },
  { x: -2638, z: -410, rx: 27, rz: 22, high: 16, turn: 0.9, full: 0.66 },
  // The lions' rocks.
  { x: -2904, z: -530, rx: 19, rz: 26, high: 8.5, turn: 0.15, full: 0.6 },
];
const KOPJE = { x: -2652, z: -446, reach: 92 };
const LIONS = { x: -2904, z: -530, reach: 44 };
/** How high the granite stands at a point over the plain: 0 off it. With `wider` every dome reaches that much further out, in metres. */
function graniteAt(x, z, wider = 0) {
  if (Math.abs(x - KOPJE.x) > 110 || Math.abs(z - KOPJE.z) > 100) {
    if (Math.abs(x - LIONS.x) > 40 || Math.abs(z - LIONS.z) > 40) return 0;
  }
  let most = 0;
  for (const { x: cx, z: cz, rx, rz, high, turn, full, gentle = 1 } of DOMES) {
    const [dx, dz] = [x - cx, z - cz];
    const more = wider * gentle;
    const [u, v] = [
      (dx * Math.cos(turn) + dz * Math.sin(turn)) / (rx + more),
      (-dx * Math.sin(turn) + dz * Math.cos(turn)) / (rz + more),
    ];
    const q = u * u + v * v + (valueNoise(x / 16, z / 16, 7757) - 0.5) * 0.22;
    if (q < 1) most = Math.max(most, high * (1 - Math.max(0, q)) ** full);
  }
  return most;
}
/** The ground heaped up round the foot of the rocks. */
const heapAt = ({ x: cx, z: cz, reach }, high, x, z) =>
  high * (1 - smoothstep(Math.hypot(x - cx, z - cz), reach * 0.35, reach));

/** The bush airstrip, along the north, mown short: from one end to the other and half as wide as it is. */
const STRIP = { x0: -2690, x1: -2420, z: -850, half: 11, level: PLAIN + 0.6 };
const stripOut = (x, z) =>
  Math.max(Math.max(STRIP.x0 - x, x - STRIP.x1, 0), Math.max(0, Math.abs(z - STRIP.z) - STRIP.half));

/** Where the grass burned and has come up green again. */
const BURNT = { x: -2492, z: -326, radius: 44 };
const burntOut = (x, z) =>
  Math.hypot(x - BURNT.x, (z - BURNT.z) * 1.2) - BURNT.radius - (fractalNoise(x / 34, z / 34, 2, 7759) - 0.5) * 60;

/** The termites' city, either side of the loop. */
const CITY = { x: -2800, z: -226, radius: 44 };

/** The elephants' path, from the grove under the escarpment over the foot of the road to the water: worn bare and red. */
const ELEPHANTS = createPath([
  [-2318, -462],
  [-2334, -494],
  [-2352, -534],
  [-2364, -572],
  [-2374, -604],
  [-2384, -626],
]);
/** Other paths to the water, worn by hooves. */
const HOOVES = [
  [
    [-2424, -650],
    [-2466, -636],
    [-2520, -622],
    [-2590, -620],
  ],
  [
    [-2402, -634],
    [-2428, -612],
    [-2470, -580],
    [-2510, -520],
    [-2530, -450],
  ],
  [
    [-2394, -674],
    [-2402, -706],
    [-2440, -740],
  ],
].map(points => createPath(points));

/** How far west of the escarpment's edge a point is, in metres: negative up on it. */
const pastScarp = (x, z) => -2254 - x + (fractalNoise(3.7, z / 104 + 1.4, 2, 7707) - 0.5) * 72;

/** Trodden or dug level for what stands on it: `{ x, z, h, r }`, flat within `r` metres and eased in over as far again. */
const LEVELLED = [
  // The old baobab.
  { x: -2411, z: -388, h: PLAIN + 0.4, r: 15 },
  // The lookout.
  { x: -2243, z: -448, h: SCARP + 3.4, r: 11 },
];

// --- The ground ---------------------------------------------------------------------------

/** The plain before anything is dug into it or stood on it, in long low waves. */
const plainAt = (x, z) =>
  PLAIN +
  (fractalNoise(x / 210 + 4.1, z / 210 + 8.2, 3, 7711) - 0.5) * 11 +
  (fractalNoise(x / 74 + 2.2, z / 74 + 6.3, 2, 7713) - 0.5) * 3.4;

/** How the river's floor lies at a point: pools, with sand between them. */
function riverFloor({ s, distance, side }) {
  const ford = atFord(s);
  // The water winds from one side of its bed to the other.
  const off = Math.abs(side - 5.5 * Math.sin(s / 37 + 1) * (1 - ford));
  const pool = lerp(smoothstep(valueNoise(s / 38, 5.5, 7717), 0.36, 0.62), 0.42, ford);
  const deep = lerp(0.12, 0.92, pool);
  const wide = lerp(3.5, lerp(9.5, 21, ford), pool);
  const bar = 0.36 + 0.26 * valueNoise(s / 9, side / 5, 7719);
  return (
    lerp(RIVER_LEVEL - deep, RIVER_LEVEL + bar * (1 - ford * 0.25), smoothstep(off, wide * 0.35, wide)) +
    distance * 0.002
  );
}

/** The ground as it would lie if no rock stood out of it. */
function soil(x, z) {
  // Nowhere as low as the river's water but in its bed.
  let h = Math.max(plainAt(x, z), RIVER_LEVEL + 1.7);
  const pan = panOut(x, z);
  if (pan < 46) {
    const floor = PAN.level - 0.26 * (1 - smoothstep(shallowOut(x, z), -6, 4));
    h = lerp(floor, h, smoothstep(pan, 0, 46));
  }
  const strip = stripOut(x, z);
  if (strip < 40) h = lerp(STRIP.level, h, smoothstep(strip, 3, 40));
  const hole = holeOut(x, z);
  if (hole < 60) {
    const shore = hole > 0 ? hole * 0.075 : Math.max(-1.1, hole * 0.13);
    h = lerp(HOLE.level + shore, h, smoothstep(hole, 8, 60));
  }
  const at = beside(x, z, BED + BANK);
  if (at) {
    // Up a step of sand at its edge, and gently on from there; nowhere beside it is as low as the water.
    const { distance } = at;
    const bank = lerp(RIVER_LEVEL + 1.1, h, smoothstep(distance, BED + 5, BED + BANK));
    h = lerp(riverFloor(at), bank, smoothstep(distance, BED - 1, BED + 8));
  }
  return h + heapAt(KOPJE, 7, x, z) + heapAt(LIONS, 2.2, x, z);
}

/** How much further out the granite is drawn than the ground has it: a steep dome begins that far before its foot in the ground's own large faces. */
const FOOT = 5.2;
const nearRock = (x, z) =>
  (Math.abs(x - KOPJE.x) < 116 && Math.abs(z - KOPJE.z) < 106) ||
  (Math.abs(x - LIONS.x) < 44 && Math.abs(z - LIONS.z) < 44);
/** How far the granite, drawn `wider`, stands out of the soil at a point: below 0 off it. */
const rockOut = (x, z, wider = FOOT) => (nearRock(x, z) ? PLAIN - 2 + graniteAt(x, z, wider) - soil(x, z) : -9);

/** The pool under the painted rock, beside the hard trail as it comes down from the domes. */
const POOL = TRAIL_PATH.offset(500, 9.5);

function ground(x, z) {
  let h = soil(x, z);
  const granite = graniteAt(x, z);
  if (granite > 0) h = Math.max(h, PLAIN - 2 + granite);
  // Up in two steps: a long slope, and the rocks along its top.
  const past = pastScarp(x, z);
  if (past < 80) {
    const up = 1 - smoothstep(past, 0, 74);
    const edge = 1 - smoothstep(past, -7, 11);
    h = lerp(h, SCARP + (h - PLAIN) * 0.4, up * 0.55 + edge * 0.45);
  }
  for (const { x: cx, z: cz, h: level, r } of LEVELLED) {
    const from = Math.hypot(x - cx, z - cz);
    if (from < r * 2.2) h = lerp(level, h, smoothstep(from, r, r * 2.2));
  }
  return h;
}

/** Mountains behind the escarpment, where the road comes from, and low blue hills all round the plain. */
const behind = mountainsRound({ height: 120, reach: 240, seed: 7721 });
function ring(x, z, out) {
  const east = smoothstep(x, -2330, -2190);
  const swell = fractalNoise(x / 190 + 3.1, z / 190 + 5.5, 2, 7723);
  const hills = 74 * smoothstep(out, 30, 220) * (0.25 + 1.25 * swell);
  return lerp(hills * smoothstep(beside(x, z, 130)?.distance ?? 130, 20, 120), behind(x, z, out), east);
}

/** The hard trail's keys: as the ground lies along the river and over the mud, and then up over the rocks. */
const TRAIL_KEYS = (() => {
  const { samples, length } = TRAIL_PATH;
  const lie = s => {
    let sum = 0;
    for (let k = -2; k <= 2; k++) {
      const p = TRAIL_PATH.at(s + k * 6);
      sum += ground(p.x, p.z);
    }
    return sum / 5;
  };
  const keys = [];
  const to = TRAIL_PATH.nearest(CLIMB[0][0], CLIMB[0][1]).s;
  for (const p of samples) if (p.s < to - 10 && Math.round(p.s) % 9 === 0) keys.push([p.x, p.z, lie(p.s)]);
  const end = TRAIL_PATH.at(length);
  return [...keys, ...CLIMB, [end.x, end.z, middleLevel(end.x, end.z)]];
})();
/** How high the way over the middle lies there: as the ground does over sixty metres of it. */
function middleLevel(x, z) {
  const { s } = MIDDLE_PATH.nearest(x, z);
  let sum = 0;
  for (let k = -30; k <= 30; k++) {
    const p = MIDDLE_PATH.at(s + k);
    sum += ground(p.x, p.z);
  }
  return sum / 61;
}

const EARTH = { worn: '#a9805f', strip: '#b7967a' };
/** The trail's, that goes over bare granite and is only a little dusty. */
const GRIT = { worn: '#a08b72', strip: '#b09d84' };
const ROAD = { strip: '#b88a6b', worn: '#a37556' };

/** How far into a ford a point on the loop is: it lies just as the river's bed does from bank to bank. */
const ford = (x, z) => 1 - smoothstep(beside(x, z, 60)?.distance ?? 60, BED + 8, BED + 40);

/** How far onto bare granite a point is, from 0 to 1. */
const graniteCover = (x, z) => smoothstep(graniteAt(x, z), 0.9, 3.2);

const tone = new THREE.Color();

/** Granite's colour: grey-buff, paler on its crown, with dark streaks down it where the rain runs and lichen in rust and grey-green. */
function graniteTone(x, z, h, out) {
  const blotch = fractalNoise(x / 13 + 1.7, z / 13 + 3.3, 2, 7741);
  out.copy(GRANITE.bare).lerp(GRANITE.pale, smoothstep(blotch, 0.42, 0.66) * 0.8);
  // The streaks run down from the crown, so they are laid out by the way round it.
  let nearest = DOMES[0];
  let least = Infinity;
  for (const dome of DOMES) {
    const d = ((x - dome.x) / dome.rx) ** 2 + ((z - dome.z) / dome.rz) ** 2;
    if (d < least) [least, nearest] = [d, dome];
  }
  const round = Math.atan2(z - nearest.z, x - nearest.x);
  const runs = valueNoise(round * 5.5 + 20, h / 60, 7743);
  out.lerp(GRANITE.streak, smoothstep(runs, 0.6, 0.74) * smoothstep(least, 0.16, 0.42) * 0.62);
  out.lerp(GRANITE.rust, smoothstep(valueNoise(x / 6 + 8.8, z / 6 + 2.2, 7747), 0.72, 0.86) * 0.5);
  out.lerp(GRANITE.lichen, smoothstep(fractalNoise(x / 9 + 4.4, z / 9 + 9.1, 2, 7749), 0.56, 0.7) * 0.6);
  return out;
}

const along = (path, x, z) => path.nearest(x, z).s;

export const SAVANNA = layLand({
  id: 'savanna',
  side: 'west',
  x: -2560,
  z: -500,
  half: { x: 400, z: 390 },
  level: PLAIN + 40,
  snowy: false,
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
    [-2330, -589],
    [-2374, -576],
    LOOP_START,
  ],
  keys: [
    [-1424, -334, 103],
    // It stays under where the snow begins on the mountains either side.
    [-1470, -346, 100.5],
    [-1620, -378, 95],
    [-1800, -412, 95],
    [-2010, -548, 98],
    [-2160, -612, 96],
    [-2262, -599, 85.8],
    [-2378, -575, PLAIN + 1.6],
  ],
  ways: [
    { id: 'savanna-loop', kind: 'track', closed: true, points: LOOP, tones: EARTH, ford },
    { id: 'savanna-middle', kind: 'track', points: MIDDLE, tones: EARTH },
    { id: 'savanna-trail', kind: 'track', points: TRAIL, tones: GRIT, keys: TRAIL_KEYS },
    {
      id: 'savanna-lookout',
      kind: 'track',
      tones: EARTH,
      points: [
        // It forks off gently, as it would lie aslant going straight across the road.
        [-2148, -610.8],
        [-2164, -608],
        [-2180, -594],
        [-2194, -562],
        [-2212, -522],
        [-2226, -484],
        [-2240, -450],
      ],
      // Out of the road's cutting and evenly up to the top of the escarpment.
      keys: [
        [-2148, -610.8, 96],
        [-2164, -608, 95.2],
        [-2176, -599, 94.9],
        [-2190, -571, 97.2],
        [-2226, -484, SCARP + 1.4],
        [-2240, -450, SCARP + 3.4],
      ],
    },
    {
      id: 'savanna-strip',
      kind: 'track',
      tones: EARTH,
      points: [onLoop(-2572, -786), [-2566, -806], [-2556, -828], [-2548, -846]],
    },
  ],
  stalls: [
    { id: 'savanna-sand', kind: 'bog', track: 'savanna-trail', from: SANDY.from, to: SANDY.to },
    { id: 'savanna-mud', kind: 'bog', track: 'savanna-trail', from: COTTON.from, to: COTTON.to },
  ],
  anchors: [
    [SANDY, 'savanna-sand'],
    [COTTON, 'savanna-mud'],
  ].flatMap(([{ from, to }, pitch]) =>
    [from - 10.5, to + 10.5].map(s => {
      const { x, z } = TRAIL_PATH.offset(s, 6);
      return { x, z, pitch, own: true };
    }),
  ),
  lookouts: [
    {
      id: 'savanna-scarp',
      x: -2240,
      z: -450,
      radius: 10,
      bearing: Math.atan2(-2600 + 2240, -500 + 450),
      zoom: 1.6,
      pitch: 0.06,
    },
    // In the hide, looking over the water with the evening behind it.
    {
      id: 'savanna-hide',
      // From a little before it, on the way in from the loop.
      x: HIDE.x - 4.2,
      z: HIDE.z + 0.4,
      radius: 7,
      bearing: Math.atan2(HOLE.x - HIDE.x, HOLE.z - HIDE.z),
      zoom: 1.7,
      pitch: 0.1,
    },
  ],
  // Under one big acacia, looking over the loop at the waterhole and the escarpment, which glows in the evening.
  campsite: { x: -2453, z: -608, heading: -2.52 },
  ground,
  ring,
  water(x, z) {
    // It reaches further than there is any: the ground there stands over it.
    if (holeOut(x, z) < 38) return HOLE.level;
    if (shallowOut(x, z) < 36) return PAN_WATER;
    return beside(x, z, BED + 36) ? RIVER_LEVEL : -Infinity;
  },
  ownWater: true,
  surface(x, z) {
    if (graniteAt(x, z) > 4) return 'rock';
    if (panOut(x, z) < -2) return 'gravel';
    if (holeOut(x, z) < 9) return 'mud';
    return beside(x, z, BED + 8) ? 'sand' : null;
  },
  rock: new THREE.Color('#a8694a'),
  stone(x, z, h, out) {
    if (graniteAt(x, z) > 0) return graniteTone(x, z, h, out);
    // The escarpment's red rock, in beds.
    const bed = valueNoise(h / 3.1, valueNoise(x / 60, z / 60, 7761) * 3, 7763);
    out
      .copy(REDROCK.bare)
      .lerp(REDROCK.pale, smoothstep(bed, 0.5, 0.75))
      .lerp(REDROCK.dark, smoothstep(bed, 0.42, 0.2) * 0.6);
    return out;
  },
  color(x, z, h, up, out) {
    const broad = fractalNoise(x / 96 + 2.8, z / 96 + 5.5, 2, 7731);
    const small = fractalNoise(x / 29 + 6.6, z / 29 + 1.1, 2, 7733);
    const bare = smoothstep(fractalNoise(x / 41 + 9.4, z / 41 + 3.7, 2, 7737), 0.64, 0.76);
    out
      .copy(TONES.gold)
      .lerp(TONES.straw, smoothstep(broad, 0.42, 0.62) * 0.85)
      .lerp(TONES.russet, smoothstep(small, 0.5, 0.7) * 0.42)
      .lerp(TONES.dust, bare * 0.5);
    let grass = 1 - bare * 0.55;
    const lay = (other, amount) => {
      if (amount <= 0) return;
      out.lerp(other, amount);
      grass *= 1 - amount;
    };
    // The burnt patch, come up green.
    const burnt = 1 - smoothstep(burntOut(x, z), -7, 7);
    if (burnt > 0) {
      out.lerp(TONES.fresh, burnt * 0.85).lerp(TONES.ash, burnt * smoothstep(small, 0.56, 0.68) * 0.6);
      grass *= 1 - burnt * 0.45;
    }
    const wet = h - RIVER_LEVEL;
    const river = beside(x, z, 72);
    if (river) {
      const { distance } = river;
      out.lerp(TONES.green, (1 - smoothstep(distance, BED + 8, BED + 52)) * 0.75);
      const sandy = (1 - smoothstep(distance, BED + 2, BED + 9)) * (1 - smoothstep(wet, 0.8, 1.5));
      lay(TONES.sand, sandy * 0.95);
      // Wet, and darker, a little way up from the water, so that it has no hard edge.
      out.lerp(TONES.mud, sandy * 0.6 * (1 - smoothstep(wet, -0.05, 0.24)));
    }
    const hole = holeOut(x, z);
    if (hole < 40) {
      // Trodden mud at its edge, dust further out.
      out.lerp(TONES.green, (1 - smoothstep(hole, 14, 38)) * 0.35);
      lay(TONES.dust, (1 - smoothstep(hole, 7, 24)) * (0.5 + 0.5 * small));
      lay(TONES.mud, 1 - smoothstep(hole, 1.5, 7));
    }
    // Worn by feet: the elephants' path, and the others' to the water.
    if (ELEPHANTS.isNear(x, z, 9)) {
      const { distance } = ELEPHANTS.nearest(x, z);
      lay(TONES.earth, (1 - smoothstep(distance, 1.6, 5.5)) * 0.85);
    }
    for (const path of HOOVES)
      if (path.isNear(x, z, 5)) lay(TONES.dust, (1 - smoothstep(path.nearest(x, z).distance, 0.8, 4.6)) * 0.8);
    const cotton = Math.hypot(x - COTTON.x, z - COTTON.z);
    if (cotton < 34) lay(TONES.black, 1 - smoothstep(cotton + (small - 0.5) * 18, 13, 25));
    const city = Math.hypot(x - CITY.x, z - CITY.z);
    if (city < 60) lay(TONES.earth, (1 - smoothstep(city + (small - 0.5) * 40, 26, 54)) * 0.55);
    if (stripOut(x, z) < 8) {
      out.lerp(TONES.straw, (1 - smoothstep(stripOut(x, z), 0, 4)) * 0.6);
      grass *= 0.25 + 0.75 * smoothstep(stripOut(x, z), 0, 6);
    }
    const pan = 1 - smoothstep(panOut(x, z), -8, 8);
    if (pan > 0) {
      lay(TONES.pan, pan * 0.96);
      out.lerp(TONES.cracked, pan * smoothstep(small, 0.45, 0.65) * 0.5);
      out.lerp(TONES.mud, pan * (1 - smoothstep(shallowOut(x, z), 0, 9)) * 0.45);
    }
    const past = pastScarp(x, z);
    if (past < 70 && past > -14) lay(TONES.earth, (1 - smoothstep(past, 26, 66)) * smoothstep(small, 0.4, 0.62) * 0.6);
    const rock = graniteCover(x, z);
    out.multiplyScalar(0.93 + 0.14 * valueNoise(x / 12, z / 12, 7739));
    if (rock > 0) {
      lay(graniteTone(x, z, h, tone), rock);
    }
    // Damp earth round the rock pool, and no grass coming up through its water.
    const pool = Math.hypot(x - POOL.x, z - POOL.z);
    if (pool < 10) {
      lay(TONES.mud, 0.55 * (1 - smoothstep(pool, 2, 7)));
      grass *= smoothstep(pool, 6, 10);
    }
    // No blade stands under the granite's edge, to come up through it: bare earth there, as wide as the ground's faces are.
    if (nearRock(x, z) && rockOut(x, z, FOOT + 4) > 0) {
      out.lerp(TONES.dust, 0.35 * (1 - rock));
      grass = 0;
    }
    return clamp(grass, 0, 1);
  },
  nature(x, z) {
    const river = 1 - smoothstep(beside(x, z, 60)?.distance ?? 60, 8, 60);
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
  hole: HOLE,
  holeOut,
  pan: PAN,
  panOut,
  hide: HIDE,
  shallow: SHALLOW,
  shallowOut,
  pastScarp,
  domes: DOMES,
  kopje: KOPJE,
  lions: LIONS,
  graniteAt,
  graniteTone,
  foot: FOOT,
  rockOut,
  soil,
  pool: { x: POOL.x, z: POOL.z },
  redrock: REDROCK,
  strip: STRIP,
  stripOut,
  burnt: BURNT,
  burntOut,
  city: CITY,
  elephants: ELEPHANTS,
  bogs: { sand: SANDY, mud: COTTON },
};

/** Where each of its places is, and roughly how far round it takes up. */
export const SAVANNA_PLACES = {
  // The hollow tree the loop goes through, and the one with a leopard on its limb.
  hollow: { x: -2411, z: -388, r: 14 },
  hide: { ...HIDE, r: 5 },
  giraffes: { x: -2382, z: -466, r: 12 },
  // The deep pool below the ford.
  hippos: { x: -2909, z: -407, r: 10 },
  weavers: { x: -2853, z: -407, r: 8 },
  bones: { x: -2766, z: -152, r: 9 },
  limb: { x: -2633, z: -165, r: 6 },
  plane: { x: -2436, z: -828, r: 9 },
  meerkats: { x: -2835, z: -562, r: 7 },
  rhinos: { x: -2382, z: -297, r: 12 },
  cranes: { x: -2796, z: -770, r: 9 },
  herd: { x: -2560, z: -620, r: 55 },
};
