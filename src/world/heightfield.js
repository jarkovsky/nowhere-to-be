// The height field: the grid the heights live on, the lie of the land before anything is built
// on it, and the building of the heights over the grid. It is worked out from the layout alone,
// so it can be built ahead of time (see compile.js) and loaded by the page as plain data;
// terrain.js answers the questions asked of it.
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import {
  WORLD_SIZE,
  VALLEY_RADIUS,
  LAKE,
  ROAD,
  ROAD_HALF_WIDTH,
  CREEK,
  CREEK_HALF_WIDTH,
  BROOK,
  BROOK_HALF_WIDTH,
  FORD,
  SPRING,
  OXBOW,
  CAMP_TRAIL,
  TRACKS,
  DRIVEWAYS,
  RAILWAY,
  RAIL_GRADE,
  LEVEL_CROSSING,
  WATERFALL,
  BRIDGE,
  BRIDGES,
  isBridged,
  TUNNEL,
  PADS,
  EASED_BANKS,
  KNOLLS,
  SERLICH,
  MESA,
  SUMMIT,
  FIELDS,
  UPLAND_HILLS,
  AIRFIELD,
  LINKS,
  ROADWORKS,
  RING_ROAD,
  OUTER_ROAD,
  CONNECTORS,
  GRAVEL,
  VALLEY_GRAVEL,
  GRAVEL_HALF_WIDTH,
  OUTLAND_HILLS,
  RIVERS,
  VALLEY_RIVERS,
  VALLEY_TRACKS,
  LAKELAND,
  ROCKTOWN,
  FOOTHILLS,
  FOREST,
  HARBOUR,
  HARBOUR_QUAY,
  ISLAND,
  ISLAND_QUAY,
  SEA,
  polygonDistance,
  SPANS,
  VALLAVIK,
  FORD_DEPTH,
  ROCK_HILL,
  MINE,
  FJORD,
  LOFOTEN,
  PONDS,
  DESERT,
  lakeDistance,
  rockiness,
  ruggedness,
  RUGGED_HILLS,
  ROUGH,
  gullyDepth,
  ROUGH_GROUND,
  ringRadius,
  outerRadius,
  FAR_LANDS,
} from './layout.js';
import { SETTLED } from './farlands.js';
import { MOUNTAINS } from './layout.js';
import { GORGE, inGorge } from './layout.js';
import { NEWTOWN, coastAt } from './layout.js';
import { BEACH } from './layout.js';
import { FROZENSEA } from './layout.js';
import { frozenGround } from './frozensea.js';
import { createPath } from './path.js';
import { shapeRidges } from './ridges.js';
import { BEACH_BOX, beachHeight, cleftHeight } from './beachground.js';

const HALF = WORLD_SIZE / 2;
const INNER = 560;
const MIDDLE = 1060;
/** The fine cells continue on the negative side of both axes this far, to cover the Lofoten coast. */
const COAST = 1480;
/**
 * Beyond the fence on the positive side the cells were once all this size, out to the edge. Where
 * they are now finer, to cover the lakeland and the harbour's sea and island, four go into each, so
 * every line of the grid as it was is still a line of it (see legacyLines).
 */
const OUTER_CELL = (HALF - MIDDLE) / 40;
/** The fine cells reached this far on the positive side for the lakeland: 28 of the cells there once were. */
const LAKES = MIDDLE + 28 * OUTER_CELL;

/**
 * The grid along each axis: fine 3.5 m cells across the middle, cells of about
 * 4.5 m out to the far side of the fence (on the negative side, out past the Lofoten coast, and
 * on the positive side out to the edge, over the lakeland and the island off the harbour), then
 * coarse ones under the distant mountains on the negative side. Every band starts on a multiple of
 * four grid lines, so the ground can be drawn far off with every second or fourth line (see ground.js).
 */
const BANDS = [
  { from: -HALF, to: -COAST, cells: 16 },
  { from: -COAST, to: -MIDDLE, cells: 96 },
  { from: -MIDDLE, to: -INNER, cells: 112 },
  { from: -INNER, to: INNER, cells: 320 },
  { from: INNER, to: MIDDLE, cells: 112 },
  { from: MIDDLE, to: LAKES, cells: 112 },
  // Four to each of the 12 coarse cells there were, so the island off the harbour is on fine ones.
  { from: LAKES, to: HALF, cells: 48 },
];
{
  let start = 0;
  for (const band of BANDS) {
    Object.assign(band, { start, size: (band.to - band.from) / band.cells });
    start += band.cells;
  }
}
const FINE = BANDS[3];
/** The bands of the grid, for shaders that look heights up: where each starts, its first grid line and its cell size. */
export const GRID_BANDS = BANDS.map(({ from, to, start, size }) => ({ from, to, start, size }));

/** World coordinate of every grid line, identical for X and Z. */
export const AXIS = Float64Array.from([
  ...BANDS.flatMap(band => Array.from({ length: band.cells }, (_, i) => band.from + i * band.size)),
  HALF,
]);
export const GRID = AXIS.length;

export function gridCoordinate(value) {
  let g;
  if (value >= -INNER && value <= INNER) g = FINE.start + (value + INNER) / FINE.size;
  else {
    const band = BANDS.find(b => value <= b.to) ?? BANDS[BANDS.length - 1];
    g = band.start + (value - band.from) / band.size;
  }
  return clamp(g, 0, GRID - 1.000001);
}

/**
 * The two grid lines either side of `value` as the grid was before the lakeland, and how far
 * between them it lies, as [line, next line, 0 to 1]: beyond the fence on the positive side
 * those were the coarse cells, whose lines are every fourth of the finer ones there now.
 */
export function legacyLines(value) {
  if (value < MIDDLE) {
    const g = gridCoordinate(value);
    const line = Math.floor(g);
    return [line, line + 1, g - line];
  }
  const cell = Math.min(39, Math.floor((value - MIDDLE) / OUTER_CELL));
  const index = k => (k <= 28 ? BANDS[5].start + 4 * k : BANDS[6].start + 4 * (k - 28));
  return [index(cell), index(cell + 1), (value - MIDDLE - cell * OUTER_CELL) / OUTER_CELL];
}

/** True for a line of the grid beyond the lakeland that was added for the harbour's island, which the grid had no line on before. */
export function addedLine(value) {
  const cells = (value - LAKES) / OUTER_CELL;
  return cells > 0 && Math.abs(cells - Math.round(cells)) > 1e-6;
}

const LAKE_BED = -5.5;

/** A rounded hill. Further than three times its radius away it has fallen to nothing. */
function bump(x, z, cx, cz, radius, height) {
  const d2 = ((x - cx) ** 2 + (z - cz) ** 2) / radius ** 2;
  return d2 > 9 ? 0 : height * Math.exp(-d2);
}

const softplus = x => (x > 30 ? x : Math.log1p(Math.exp(x)));

/**
 * How high the rim has risen at a distance from the centre: it climbs steadily out
 * of the valley, levels off onto the uplands past the old fence, and rises into a
 * wall of mountains beyond the new one. Higher in five ragged lobes, lower in the
 * passes between them.
 */
function rimHeight(r, angle) {
  const lobes = 1 + Math.sin(angle * 5 + 0.5);
  const valley = (r0 => Math.max(0, r0 - 180) * 0.2 + Math.max(0, r0 - 245) * 0.12 * lobes)(Math.min(r, 330));
  const climb = 0.2 + 0.12 * lobes;
  const uplands = r > 330 ? climb * 42 * (1 - Math.exp(-(r - 330) / 42)) : 0;
  const wall = softplus((r - VALLEY_RADIUS + 8) / 14) * 14 * (0.45 + 0.12 * lobes);
  return valley + uplands + wall;
}

const HILLS = [...KNOLLS, SERLICH, SUMMIT, ...UPLAND_HILLS, ...OUTLAND_HILLS, ROCK_HILL, ...RUGGED_HILLS, MINE.hill];

/** The landscape before anything is levelled or dug out. */
function wildHeight(x, z) {
  const r = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  // Noise is sampled on rotated axes so no ridge lines up with the grid.
  const u = x * 0.8 - z * 0.6;
  const v = x * 0.6 + z * 0.8;
  // Broad swells, smaller hummocks and a gentle regular roll.
  let h = 4 + (fractalNoise(u / 190 + 7.3, v / 190 + 3.1, 3) - 0.5) * 22;
  h += (valueNoise(u / 48, v / 48, 11) - 0.5) * 4;
  h += Math.sin(x * 0.019) * 2.5 + Math.cos(z * 0.022) * 2.5;
  h += rimHeight(r, angle);

  h += bump(x, z, -125, -95, 110, 18); // the foothills of Echo Mountain
  for (const hill of HILLS) h += bump(x, z, hill.x, hill.z, hill.radius, hill.height);
  h += MESA.height * (1 - smoothstep(Math.hypot(x - MESA.x, z - MESA.z), MESA.top, MESA.edge));
  // Rough, rocky hills to the north (negative Z), smoothing out on the slopes of Šerlich
  // and growing more rugged out in the uplands.
  const crags = smoothstep(-z, 150, 240) * smoothstep(Math.hypot(x - SERLICH.x, z - SERLICH.z), 50, 95);
  if (crags > 0) {
    // Out in the uplands the crags grow taller and further apart.
    const out = smoothstep(r, 345, 430);
    const near = Math.max(0, fractalNoise(v / 52, u / 52, 3, 23) - 0.3) * 34;
    const far = out > 0 ? Math.max(0, fractalNoise(v / 95 + 4.1, u / 95 + 2.7, 3, 29) - 0.32) * 62 : 0;
    // They give way to passes where the upland road and the outer road go through.
    const pass = r > 420 ? 1 - smoothstep(Math.abs(r - ringRadius(angle)), 30, 120) : 0;
    const outerPass = r > 640 ? 1 - smoothstep(Math.abs(r - outerRadius(angle)), 25, 90) : 0;
    h += crags * lerp(near, far, out) * (1 - 0.9 * Math.max(pass, outerPass));
  }
  // Out in the outlands the land rolls in broader swells.
  const outlands = smoothstep(r, 640, 760);
  if (outlands > 0) h += outlands * (fractalNoise(u / 260 + 1.3, v / 260 + 5.7, 3, 71) - 0.5) * 34;
  // Rocky ground is broken up into knobs and ledges.
  const rocky = rockiness(x, z);
  if (rocky > 0) h += rocky * (fractalNoise(u / 24 + 3.7, v / 24 + 1.9, 3, 83) - 0.45) * 9;
  // The rugged country is cut into sharp ridges and knobbly ground.
  const rugged = ruggedness(x, z);
  if (rugged > 0) {
    const ridge = 1 - Math.abs(2 * fractalNoise(u / 62 + 2.9, v / 62 + 8.3, 2, 53) - 1);
    h += rugged * (ridge * ridge * 13 + (valueNoise(u / 17, v / 17, 59) - 0.5) * 4);
  }
  // A shelf behind the waterfall, so the stream drops off real high ground.
  h += 12 * smoothstep(x - WATERFALL.x, 4, 36) * (1 - smoothstep(Math.abs(z - WATERFALL.z), 26, 70));
  // The Lofoten coast and its mountains take over beyond the fence, and nothing in the valley changes.
  const outside = x < -700 && z < -700 ? smoothstep(Math.hypot(x, z), 1060, 1180) : 0;
  return outside > 0 ? lerp(h, lofotenHeight(x, z, h), outside) : h;
}

/** Where the snow is blown into long low drifts on the Lofoten coast: the wind comes from the north-west. */
const COAST_WIND = { x: 0.7, z: 0.71 };

/** The flat land on the Lofoten coast sits this high above the water, give or take its swells and drifts. */
const STRANDFLAT = FJORD.level + 2.4;
/** Inside this far from the coast's middle the land is the strandflat; it rises to the foot of the mountains by the fence. */
const FLATS = LOFOTEN.radius - 90;

/**
 * The Lofoten coast: a low, flat shore (the strandflat) with soft swells and long drifts and a
 * few rounded knolls of rock, rising gently to the foot of the mountains by the fence and then
 * steeply into jagged peaks. `wild` is the landscape there otherwise, a wall of rock.
 */
function lofotenHeight(x, z, wild) {
  const d = Math.hypot(x - LOFOTEN.x, z - LOFOTEN.z);
  // Far from the coast the mountains are only a little more broken up, and not at all near the valley.
  const broken =
    (1 - smoothstep(d, LOFOTEN.radius + 250, LOFOTEN.radius + 450)) * smoothstep(Math.hypot(x, z), 1060, 1200);
  if (d > LOFOTEN.radius + 620) return wild + jaggedPeaks(x, z, broken);
  // Close to the bay the land lies low and level, so the quay's road meets it gently.
  const fromBay = Math.hypot(x - FJORD.bay.x, z - FJORD.bay.z);
  const inland = fromBay > FJORD.bay.reach + 90 ? 1 : smoothstep(fromBay - FJORD.bay.shore(x, z), 0, 90);
  const swell = (fractalNoise(x / 140 + 11.3, z / 140 + 5.1, 3, 301) - 0.5) * 3.2 * (0.35 + 0.65 * inland);
  const ripple = (valueNoise(x / 33, z / 33, 307) - 0.5) * 0.9;
  const across = x * COAST_WIND.x + z * COAST_WIND.z + (fractalNoise(x / 90, z / 90, 2, 311) - 0.5) * 60;
  const drift = Math.sin(across / 11) * 0.28 * (0.5 + valueNoise(x / 70, z / 70, 313));
  let flat = STRANDFLAT + swell + ripple + drift - 1.3 * (1 - inland);
  for (const knoll of LOFOTEN.knolls) flat += bump(x, z, knoll.x, knoll.z, knoll.radius, knoll.height);
  const lowland = flat + smoothstep(d, FLATS, LOFOTEN.radius) * 24;
  if (d <= LOFOTEN.radius) return lowland;
  // Past the fence the ground climbs steeply, at first about as steep as the ground is high, into
  // jagged mountains, which in the end join the wall of rock there is out beyond them.
  const out = d - LOFOTEN.radius;
  const crown = lowland + 340 * (1 - Math.exp(-out / 240)) + jaggedPeaks(x, z, smoothstep(out, 15, 220) * broken);
  return lerp(crown, Math.max(crown, wild + jaggedPeaks(x, z, broken)), smoothstep(out, 380, 620));
}

/** Ridges, crags and spires for the mountains round the Lofoten coast, up to 250 m, `amount` of them. */
function jaggedPeaks(x, z, amount) {
  if (amount <= 0) return 0;
  const u = x * 0.8 - z * 0.6;
  const v = x * 0.6 + z * 0.8;
  const ridge = 1 - Math.abs(2 * fractalNoise(u / 85 + 5.7, v / 85 + 1.3, 3, 321) - 1);
  const crag = 1 - Math.abs(2 * fractalNoise(u / 34 + 1.1, v / 34 + 6.2, 2, 337) - 1);
  const spire = Math.max(0, fractalNoise(u / 40 + 2.2, v / 40 + 9.1, 2, 331) - 0.35);
  return amount * (ridge ** 2.2 * 120 + crag * crag * 30 + spire * 90);
}

// --- The lakeland --------------------------------------------------------------------------

const BECK_RIVER = RIVERS.find(river => river.id === 'beck');
const BECK = BECK_RIVER.path;
const RAVINE = TRACKS.find(track => track.id === 'ravine').path;

/** The sample of `path` nearest a point and how far off it is, or null where none is within `reach`. */
function closest(path, box, x, z, reach) {
  if (x < box.x0 - reach || x > box.x1 + reach || z < box.z0 - reach || z > box.z1 + reach) return null;
  let [best, least] = [null, reach * reach];
  for (const sample of path.samples) {
    const d2 = (x - sample.x) ** 2 + (z - sample.z) ** 2;
    if (d2 < least) [best, least] = [sample, d2];
  }
  return best && { s: best.s, distance: Math.sqrt(least) };
}
const boxOf = ({ samples }) => ({
  x0: Math.min(...samples.map(p => p.x)),
  x1: Math.max(...samples.map(p => p.x)),
  z0: Math.min(...samples.map(p => p.z)),
  z1: Math.max(...samples.map(p => p.z)),
});
const [BECK_BOX, RAVINE_BOX] = [boxOf(BECK), boxOf(RAVINE)];

/**
 * How high the floor of the gorge lies at each of the beck's samples: it falls steeply at first,
 * then gently to the lake, and past the beck's mouth it dips under the lake's water. Like any
 * river's, it lies level where a track fords it.
 */
const BECK_FLOOR = (() => {
  const { level, mouth } = LAKELAND;
  const floor = BECK.samples.map(({ s }) =>
    s > mouth ? level + 0.3 - 0.15 * (s - mouth) : level + 0.3 + 26 * (1 - s / mouth) ** 1.6,
  );
  for (const site of BECK_RIVER.sites.filter(site => site.kind !== 'pool')) {
    const here = floor[Math.round(site.s / BECK.spacing)];
    BECK.samples.forEach(({ s }, i) => {
      floor[i] = lerp(floor[i], here, 1 - smoothstep(Math.abs(s - site.s), 14, 44));
    });
  }
  return floor;
})();

/** How high the floor of the gorge lies, `s` metres down the beck. */
function gorgeFloor(s) {
  const u = clamp(s / BECK.spacing, 0, BECK_FLOOR.length - 1);
  const i = Math.min(Math.floor(u), BECK_FLOOR.length - 2);
  return lerp(BECK_FLOOR[i], BECK_FLOOR[i + 1], u - i);
}

/**
 * How far the level floor of the gorge reaches either side of the beck: a round hollow under the
 * waterfall, wide enough to turn in, a floor that widens and narrows down the gorge, more room
 * where the side ravine comes in, and a fan spreading out to the lake.
 */
function gorgeHalfWidth(s) {
  const { mouth, confluence } = LAKELAND;
  const wandering = 9 + 2 * Math.sin(s / 31 + 0.8) + 1.2 * Math.sin(s / 13 + 2.2);
  return (
    wandering +
    8 * (1 - smoothstep(s, 14, 50)) +
    5 * (1 - smoothstep(Math.abs(s - confluence), 6, 26)) +
    10 * smoothstep(s, mouth - 60, mouth - 10)
  );
}

/**
 * How much of the ground at a point is the lakeland's: all of it inside its fence and in the
 * mountains round it, none of it in the valley, where it reaches only into the gap the road
 * comes through. Its mountains reach further out the further they are from the valley, so they
 * stay clear of the rivers that run into the valley's rim.
 */
export function lakelandHold(x, z) {
  const d = Math.hypot(x - LAKELAND.x, z - LAKELAND.z);
  if (d > LAKELAND.radius + 330) return 0;
  const r = Math.hypot(x, z);
  const inside = 1 - smoothstep(d, LAKELAND.radius - 40, LAKELAND.radius);
  const reach = 105 + 220 * smoothstep(r, 1150, 1400);
  const beyond =
    smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 60) * (1 - smoothstep(d - LAKELAND.radius, 0.55 * reach, reach));
  return Math.max(inside, beyond);
}

/**
 * The lakeland's ground before the gorge is cut into it: the bed of the lake and the tarn,
 * shelving from their edges; a shelf of gentle ground along the shore, a bluff up from it, nearer
 * the water in some places than in others, and a bench of rolling ground above, rising to the
 * pass; the knoll on the island and the crag; low hills towards the edge, and round it all the
 * foot of the mountains, which wanders in and out and climbs steeply beyond the fence, except
 * where the road comes in over the pass.
 */
function lakelandBench(x, z) {
  const { level, radius, crag, shallows } = LAKELAND;
  const ashore = LAKELAND.ashore(x, z);
  if (ashore < 0) {
    const bed = level - 5 * (1 - Math.exp(ashore * 0.05));
    // The bar across the narrows lies just under the water, and falls away either side of it.
    const [bx, bz] = [shallows.to.x - shallows.from.x, shallows.to.z - shallows.from.z];
    const t = clamp(((x - shallows.from.x) * bx + (z - shallows.from.z) * bz) / (bx * bx + bz * bz), 0, 1);
    const off = Math.hypot(x - shallows.from.x - bx * t, z - shallows.from.z - bz * t);
    return Math.max(bed, level - shallows.depth - Math.max(0, off - shallows.half) * 0.2);
  }
  const wander = (fractalNoise(x / 110 + 5.3, z / 110 + 1.9, 2, 433) - 0.5) * 60;
  const bluff = (9 + 7 * valueNoise(x / 160, z / 160, 437)) * smoothstep(ashore + wander, 45, 110);
  const swell = (fractalNoise(x / 95 + 3.1, z / 95 + 8.7, 3, 401) - 0.5) * 8 * smoothstep(ashore, 15, 70);
  const ripple = (valueNoise(x / 27, z / 27, 409) - 0.5) * 1.2 * smoothstep(ashore, 8, 30);
  let h =
    level +
    1.05 * (1 - Math.exp(-ashore / 2.2)) +
    0.05 * Math.max(0, ashore - 4) +
    bluff +
    0.03 * Math.max(0, ashore - 120) +
    swell +
    ripple;
  const isle = LAKELAND.onIsland(x, z);
  if (isle > 0) h += 5 * smoothstep(isle, 16, 32);
  h += bump(x, z, crag.x, crag.z, crag.radius, crag.height) * smoothstep(ashore, 0, 30);

  const d = Math.hypot(x - LAKELAND.x, z - LAKELAND.z);
  if (d < radius - 220) return h;
  const { a, c } = LAKELAND.local(x, z);
  const pass = (1 - smoothstep(Math.abs(c - 26), 55, 120)) * smoothstep(-a, 250, 330);
  if (pass >= 1) return h;
  // The mountains' foot is nearer in some places and further off in others.
  const warp =
    (fractalNoise(x / 150 + 9.1, z / 150 + 4.4, 2, 421) - 0.5) * 70 * smoothstep(d, radius - 200, radius - 60);
  const out = d + warp - radius;
  const turn = Math.atan2(z - LAKELAND.z, x - LAKELAND.x);
  const lobes = 0.5 + 0.3 * Math.sin(turn * 5 + 0.7) + 0.2 * Math.sin(turn * 11 + 2.9);
  const hills = 10 * smoothstep(out, -150, -30) * (0.3 + 1.4 * valueNoise(x / 130, z / 130, 447));
  // The slopes climb about as steeply as the valley's own, so trees stand on them, and steepen
  // into crags further back.
  const foot = softplus((out + 12) / 15) * 15 * (0.42 + 0.12 * lobes);
  const crags = softplus((out - 130) / 40) * 40 * 0.4 + jaggedPeaks(x, z, 0.5 * smoothstep(out, 70, 240));
  return h + (hills + foot + crags) * (1 - pass);
}

/** The height the side ravine's track comes down at, `s` metres along it: from the bench at the road to the floor of the gorge. */
const ravineLevel = (() => {
  const first = RAVINE.samples[0];
  const top = lakelandBench(first.x, first.z);
  const bottom = gorgeFloor(LAKELAND.confluence) + 0.3;
  return s => lerp(top, bottom, 0.35 * smoothstep(s, 8, RAVINE.length - 6) + (0.65 * s) / RAVINE.length);
})();

/**
 * The lakeland's ground: the lie of it (see lakelandBench) with the gorge the beck has cut down
 * through the bench, between ragged walls of rock, and the side ravine a track comes down into it.
 */
function lakelandHeight(x, z) {
  let h = lakelandBench(x, z);
  if (LAKELAND.ashore(x, z) < 0) return h;
  const ragged = 0.75 + 0.5 * valueNoise(x / 19, z / 19, 449);
  const beck = closest(BECK, BECK_BOX, x, z, 120);
  if (beck) {
    // The walls stand steeper the higher they go, so the gorge stays narrow where the mountains are high.
    const off = Math.max(0, beck.distance - gorgeHalfWidth(beck.s));
    h = Math.min(h, gorgeFloor(beck.s) + (off * 1.5 + Math.max(0, off - 22) * 1.8) * ragged);
  }
  const ravine = closest(RAVINE, RAVINE_BOX, x, z, 40);
  if (ravine) h = Math.min(h, ravineLevel(ravine.s) + Math.max(0, ravine.distance - 4.5) * 1.1 * ragged);
  return h;
}

// --- The rock town -------------------------------------------------------------------------

const ROCK_BECK = RIVERS.find(river => river.id === 'rockbeck');
const ROCK_RAVINE = ROCKTOWN.ravine;
const WINTER_RIVER = RIVERS.find(river => river.id === 'winter');
const [ROCK_RAVINE_BOX, WINTER_BOX] = [boxOf(ROCK_RAVINE), boxOf(WINTER_RIVER.path)];
const ROCK_CLEFTS = ROCKTOWN.clefts.map(cleft => ({ ...cleft, box: boxOf(cleft.path) }));
const ROCK_TRAIL = TRACKS.find(track => track.id === 'crawl');

/**
 * The hard trail's pitches on the ground: where each starts, which way it runs and how long it is,
 * with the gentle straight before it (`lead`) and after it (`tail`), and for a slab the point of the
 * grid it starts on (see ROCK_GRID in layout.js).
 */
const ROCK_PITCHES = ROCKTOWN.pitches.map(pitch => {
  const [from, to] = [ROCK_TRAIL.path.at(pitch.from), ROCK_TRAIL.path.at(pitch.to)];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const [dx, dz] = [(to.x - from.x) / length, (to.z - from.z) / length];
  const grid = { gx: Math.round(gridCoordinate(from.x)), gz: Math.round(gridCoordinate(from.z)) };
  // A slab along the grid's lines runs one way only; one across its diagonal runs both.
  const steps = { sx: Math.abs(dx) < 0.2 ? 0 : Math.sign(dx), sz: Math.abs(dz) < 0.2 ? 0 : Math.sign(dz) };
  return {
    ...pitch,
    x: from.x,
    z: from.z,
    dx,
    dz,
    length,
    lead: pitch.kind === 'slab' ? 12 : 16,
    tail: 16,
    ...grid,
    ...steps,
  };
});
/** Where a point lies by a pitch: `u` metres along it from its start, `v` to its side. */
const besidePitch = (pitch, x, z) => ({
  u: (x - pitch.x) * pitch.dx + (z - pitch.z) * pitch.dz,
  v: -(x - pitch.x) * pitch.dz + (z - pitch.z) * pitch.dx,
});
/**
 * How far up a slab a point is, from 0 at its foot to 1 at its top, counted in the grid's own steps
 * so that it is exact at the grid's points: the ramp then lies flat on the triangles between them.
 * A slab spans two of the grid's steps, along one of its lines or one diagonal step across it.
 */
function slabRamp(pitch, x, z) {
  const q = ((gridCoordinate(x) - pitch.gx) * pitch.sx + (gridCoordinate(z) - pitch.gz) * pitch.sz) / 2;
  return clamp(pitch.rise > 0 ? q : 1 - q, 0, 1);
}

/**
 * How much the hard trail's pitches raise or lower the ground: each slab is the face of a band of
 * rock lying across the trail, the ground on its upper side standing that much higher for a stretch
 * and then easing back down to the lie of the land; each bog lies in a hollow along the trail.
 */
function pitchGround(x, z) {
  let change = 0;
  for (const pitch of ROCK_PITCHES) {
    if (Math.abs(x - pitch.x) > 120 || Math.abs(z - pitch.z) > 120) continue;
    const { u, v } = besidePitch(pitch, x, z);
    if (pitch.kind === 'slab') {
      const beyond = pitch.rise > 0 ? u - pitch.length : -u;
      const ragged = (valueNoise(x / 9 + 3.1, z / 9 + 0.7, 541) - 0.5) * 8;
      const across = 1 - smoothstep(Math.abs(v) + ragged, 14, 32);
      change += Math.abs(pitch.rise) * slabRamp(pitch, x, z) * across * (1 - smoothstep(beyond, 22, 80));
    } else {
      const along = Math.max(-u, u - pitch.length, 0);
      change -= 1.4 * (1 - smoothstep(along, 2, 16)) * (1 - smoothstep(Math.abs(v), 6, 20));
    }
  }
  return change;
}

/**
 * How much of the ground at a point is the rock town's: all of it inside its fence and in the
 * mountains round it, none of it in the valley, where it reaches only as far as its own fence.
 * Its mountains stop short of the winter river where that runs out through the valley's rim.
 */
export function rocktownHold(x, z) {
  const d = Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z);
  if (d > ROCKTOWN.radius + 560) return 0;
  const r = Math.hypot(x, z);
  // Where the land's fence runs into the valley, the valley's ground beyond can stand far higher
  // or lower than the heath: the land eases into it over further, so there is no bank too steep
  // to drive.
  const towardValley = 1 - smoothstep(r, 1040, 1140);
  const inside = 1 - smoothstep(d, ROCKTOWN.radius - 40 - 90 * towardValley, ROCKTOWN.radius);
  // Out towards the corner of the world the land's own hills reach further, in place of the
  // great wall of mountains there.
  const reach = 105 + 220 * smoothstep(r, 1150, 1400) + 220 * smoothstep(r, 1700, 2000);
  let beyond =
    smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 60) * (1 - smoothstep(d - ROCKTOWN.radius, 0.55 * reach, reach));
  if (beyond > 0) {
    const river = closest(WINTER_RIVER.path, WINTER_BOX, x, z, 90);
    if (river) beyond *= smoothstep(river.distance, 34, 90);
  }
  return Math.max(inside, beyond);
}

/** How far forward (`a`) the foot of the scarp lies at each metre across (`c`) the land, from -600 to 600. */
const SCARP_FOOT = (() => {
  const points = ROCKTOWN.scarp.samples.map(p => ROCKTOWN.local(p.x, p.z));
  const foot = new Float64Array(1201);
  for (let k = 0; k <= 1200; k++) {
    const c = k - 600;
    const i = Math.max(
      1,
      Math.min(
        points.length - 1,
        points.findIndex(p => p.c >= c),
      ),
    );
    const [p, q] = [points[i - 1], points[i]];
    foot[k] = lerp(p.a, q.a, clamp((c - p.c) / (q.c - p.c || 1), 0, 1));
  }
  return foot;
})();

/** How far into the plateau a point is from the foot of the scarp, in metres: less than nothing on the heath below it. */
function intoPlateau(a, c, x, z) {
  const k = clamp(Math.round(c + 600), 1, 1199);
  const slope = (SCARP_FOOT[k + 1] - SCARP_FOOT[k - 1]) / 2;
  // The foot wanders in and out, so it is no smooth curve.
  const ragged = (fractalNoise(x / 46 + 2.7, z / 46 + 6.1, 2, 521) - 0.5) * 14;
  return (a - SCARP_FOOT[k]) / Math.hypot(1, slope) + ragged;
}

/** The heath: a bench of sand rolling by a metre or two either way, rising a few metres towards the scarp. */
function heathLevel(a, x, z) {
  const roll = (fractalNoise(x / 85 + 1.7, z / 85 + 9.3, 2, 503) - 0.5) * 3.2;
  const ripple = (valueNoise(x / 23, z / 23, 509) - 0.5) * 0.8;
  return ROCKTOWN.heath + 3 * smoothstep(a, -460, -110) + roll + ripple;
}

/**
 * The rock town's ground before the clefts and the ravine are cut into it: the heath, and over
 * the scarp the plateau, rolling and broken into knobs and hollows, rising towards the back; the
 * castle rock and the rib of rock with the cutting through it standing on the heath; the hollows
 * of the lake and the marsh; and round it all the foot of the mountains, climbing steeply beyond
 * the fence except where the land reaches into the valley.
 */
function rocktownGround(x, z) {
  const { a, c } = ROCKTOWN.local(x, z);
  let h = heathLevel(a, x, z);
  // The scarp and the plateau: the face is steeper than anything can climb, its top rounded off.
  const into = intoPlateau(a, c, x, z);
  if (into > -6) {
    const face = clamp(into / 19, 0, 1);
    const roll = (fractalNoise(x / 70 + 4.4, z / 70 + 0.6, 3, 511) - 0.5) * 6;
    const knobs = Math.max(0, fractalNoise(x / 26 + 8.1, z / 26 + 3.3, 2, 517) - 0.46) * 9;
    const top = ROCKTOWN.rise + 6 * smoothstep(a, -40, 330) + (roll + knobs) * smoothstep(into, 20, 45);
    h += top * (face * face * (3 - 2 * face) * 0.25 + face * 0.75);
  }
  // The castle rock, its top level and its sides falling steeply then easing out on to the heath.
  const { castle, spur } = ROCKTOWN;
  const fromCastle = Math.hypot(a - castle.a, c - castle.c);
  if (fromCastle < castle.foot) h += castle.height * (1 - smoothstep(fromCastle, castle.top, castle.foot) ** 0.8);
  // The rib of rock across the easy track, and the cutting through it, level with the heath.
  const rib = spurRib(a, c, x, z);
  if (rib > -Infinity && Math.abs(a - spur.a) > 10.5) h = Math.max(h, rib);
  // The hollows of the lake and the marsh: a gentle beach of sand on the lake's side towards the
  // square, steeper banks round the rest of it, and flat wet ground round the marsh's pond.
  const lake = ROCKTOWN.outside(a, c, ROCKTOWN.lake);
  if (lake < 70) {
    const { lake: oval, level } = ROCKTOWN;
    const turn = oval.turn;
    const facing =
      ((a - oval.a) * -Math.sin(turn) + (c - oval.c) * Math.cos(turn)) / Math.hypot(a - oval.a, c - oval.c);
    const beach = smoothstep(facing, 0.05, 0.55);
    const below = Math.max(0, -lake);
    const shelving = 0.028 * Math.min(below, 6) + 0.12 * Math.max(0, below - 6);
    const bed = level - lerp(Math.min(3.6, 0.32 * below), Math.min(3.6, shelving), beach);
    // The beach shelves on up out of the water as gently as it shelves into it.
    const bank = level + lerp(0.3 + 0.9 * lake, 0.035 * Math.min(lake, 22) + 0.14 * Math.max(0, lake - 22), beach);
    h = Math.min(h, lake < 0 ? bed : bank);
  }
  const marsh = ROCKTOWN.outside(a, c, ROCKTOWN.marsh);
  if (marsh < 50) {
    const { level } = ROCKTOWN.marsh;
    const below = Math.max(0, -marsh);
    const bed = level - 0.12 * Math.min(below, 3) - 0.1 * Math.max(0, below - 3);
    const flat = level + 0.25 + 0.02 * Math.min(marsh, 16) + 0.12 * Math.max(0, marsh - 16);
    h = Math.min(h, marsh < 0 ? bed : flat);
  }

  // The foot of the mountains round the fence, as round the lakeland's, but none where the land
  // runs into the valley, through which its road comes in.
  const d = Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z);
  if (d < ROCKTOWN.radius - 220) return h;
  const open = 1 - smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 30, VALLEY_RADIUS + 25);
  if (open >= 1) return h;
  const warp =
    (fractalNoise(x / 150 + 2.3, z / 150 + 7.7, 2, 523) - 0.5) *
    60 *
    smoothstep(d, ROCKTOWN.radius - 200, ROCKTOWN.radius - 60);
  const out = d + warp - ROCKTOWN.radius;
  const turn = Math.atan2(z - ROCKTOWN.z, x - ROCKTOWN.x);
  const lobes = 0.5 + 0.3 * Math.sin(turn * 5 + 1.9) + 0.2 * Math.sin(turn * 11 + 0.4);
  // Rolling hills along the inside of the fence, though not round the water.
  const shore = smoothstep(ROCKTOWN.wet(x, z), 15, 60);
  const hills = 8 * smoothstep(out, -110, -25) * (0.3 + 1.4 * valueNoise(x / 130, z / 130, 527)) * shore;
  const foot = softplus((out + 12) / 15) * 15 * (0.42 + 0.12 * lobes);
  const crags = softplus((out - 130) / 40) * 40 * 0.4 + jaggedPeaks(x, z, 0.5 * smoothstep(out, 70, 240));
  return h + (hills + foot + crags) * (1 - open);
}

/**
 * How high the floor of the ravine lies at each of its line's samples: from the pool under the
 * falls it falls gently, then more gently to the lake, and past the beck's mouth it dips under the
 * water. Like any river's, it lies level where a track fords it.
 */
const RAVINE_FLOOR = (() => {
  const { level } = ROCKTOWN;
  const mouth = ROCK_RAVINE.length - 8;
  const pool =
    heathLevel(ROCKTOWN.local(ROCKTOWN.falls.x, ROCKTOWN.falls.z).a, ROCKTOWN.falls.x, ROCKTOWN.falls.z) - 7.6;
  const floor = ROCK_RAVINE.samples.map(({ s }) =>
    s > mouth ? level + 0.3 - 0.15 * (s - mouth) : level + 0.3 + (pool - level - 0.3) * (1 - s / mouth) ** 1.4,
  );
  for (const site of ROCK_BECK.sites.filter(site => site.s > ROCKTOWN.pool && site.kind !== 'pool')) {
    const at = ROCK_BECK.path.at(site.s);
    const { s: along } = ROCK_RAVINE.nearest(at.x, at.z);
    const here = floor[Math.round(along / ROCK_RAVINE.spacing)];
    ROCK_RAVINE.samples.forEach(({ s }, i) => {
      floor[i] = lerp(floor[i], here, 1 - smoothstep(Math.abs(s - along), 14, 44));
    });
  }
  return floor;
})();

/** How high the floor of the ravine lies, `s` metres down its line. */
function ravineFloor(s) {
  const u = clamp(s / ROCK_RAVINE.spacing, 0, RAVINE_FLOOR.length - 1);
  const i = Math.min(Math.floor(u), RAVINE_FLOOR.length - 2);
  return lerp(RAVINE_FLOOR[i], RAVINE_FLOOR[i + 1], u - i);
}

/**
 * How high the rib of rock that stands out from the foot of the scarp across the easy track is
 * at (a, c) in the land's own frame, (x, z) in the world's, before the cutting is made through
 * it; -Infinity off it.
 */
function spurRib(a, c, x, z) {
  const { spur } = ROCKTOWN;
  const [near, far] = spur.reach;
  // Its faces are one step of the grid, never eased over several, so none is a slope a car could climb.
  if (a > near || a < far || Math.abs(c - spur.c) > spur.through / 2 - 2) return -Infinity;
  return heathLevel(spur.a, x, z) + spur.height;
}

/**
 * The rock town's ground: the lie of it (see rocktownGround) with the clefts cut through the scarp,
 * their floors climbing evenly from the heath to the plateau between walls of rock, and the
 * ravine the beck has cut from the foot of its falls across the heath to the lake.
 */
function rocktownHeight(x, z) {
  let h = rocktownGround(x, z);
  const ragged = 0.8 + 0.4 * valueNoise(x / 17, z / 17, 529);
  for (const cleft of ROCK_CLEFTS) {
    const near = closest(cleft.path, cleft.box, x, z, 80);
    if (!near) continue;
    const t = near.s / cleft.path.length;
    const floor = lerp(cleft.low, cleft.high, t);
    const wander = 2.2 * Math.sin(near.s / 13 + cleft.half);
    h = Math.min(h, floor + Math.max(0, near.distance - cleft.half - wander) * 1.8 * ragged);
  }
  if (ROCKTOWN.wet(x, z) < 0) return h;
  const beck = closest(ROCK_RAVINE, ROCK_RAVINE_BOX, x, z, 90);
  if (beck) {
    // The ravine's floor is wide enough for a track beside the beck; its walls stand steep, and
    // steeper still round the pool, where the water comes down the face of the scarp.
    const half = 11 + 1.5 * Math.sin(beck.s / 19 + 0.4) + 4 * (1 - smoothstep(beck.s, 4, 22));
    const steep = lerp(2.4, 1.5, smoothstep(beck.s, 10, 30));
    h = Math.min(h, ravineFloor(beck.s) + Math.max(0, beck.distance - half) * steep * ragged);
  }
  return h + pitchGround(x, z);
}
// Each cleft's floor climbs from the ground at its mouth to the ground at its head.
for (const cleft of ROCK_CLEFTS) {
  const [mouth, head] = [cleft.path.samples[0], cleft.path.samples.at(-1)];
  cleft.low = rocktownGround(mouth.x, mouth.z);
  cleft.high = rocktownGround(head.x, head.z);
}

// --- The foothills -------------------------------------------------------------------------

const FOOT_STREAM = RIVERS.find(river => river.id === 'foot-stream');
/** The steepest the foothills' railway climbs: a little under a metre in forty. */
export const FOOT_RAIL_GRADE = 0.024;
/** The foothills' stream drawn coarsely, to find how far a point is from it quickly. */
const FOOT_COARSE = createPath(
  FOOT_STREAM.path.samples.filter((_, i) => i % 3 === 0).map(p => [p.x, p.z]),
  { spacing: 4 },
);
const FOOT_COARSE_BOX = boxOf(FOOT_COARSE);
/**
 * The head of the valley's river, which comes down out of the mountains just beyond the foothills'
 * fence on the north: the foothills' own mountains stay clear of it.
 */
const RIVER_HEAD = (() => {
  const samples = RIVERS.find(river => river.id === 'river').path.samples.filter(p => p.s < 260);
  return { samples, box: boxOf({ samples }) };
})();

/**
 * How much of the ground at a point is the foothills': all of it inside its fence and in the
 * mountains round it, none of it in the valley, where it reaches only as far as its own fence, and
 * none round the head of the valley's river where that comes down beyond its fence.
 */
export function foothillsHold(x, z) {
  const d = Math.hypot(x - FOOTHILLS.x, z - FOOTHILLS.z);
  if (d > FOOTHILLS.radius + 560) return 0;
  const r = Math.hypot(x, z);
  // Where the land's fence runs into the valley it eases into the valley's ground over further.
  const towardValley = 1 - smoothstep(r, 1040, 1140);
  const inside = 1 - smoothstep(d, FOOTHILLS.radius - 40 - 90 * towardValley, FOOTHILLS.radius);
  // Out towards the corner of the world its own mountains reach further, in place of the valley's.
  const reach = 105 + 220 * smoothstep(r, 1150, 1400) + 220 * smoothstep(r, 1700, 2000);
  let beyond =
    smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 60) * (1 - smoothstep(d - FOOTHILLS.radius, 0.55 * reach, reach));
  if (beyond > 0) {
    const river = closest(RIVER_HEAD, RIVER_HEAD.box, x, z, 90);
    if (river) beyond *= smoothstep(river.distance, 34, 90);
  }
  return Math.max(inside, beyond);
}

/**
 * The foothills' basin: rising gently from the village towards the far side, more steeply past the
 * dam towards the mountains, and a little to the right, in broad swells, calmer round the village.
 */
function footBasin(a, c, x, z) {
  const tilt =
    FOOTHILLS.low + 17 * smoothstep(a, -380, 250) + 12 * smoothstep(a, 150, 400) + 3 * smoothstep(c, -330, 330);
  const calm = smoothstep(a, -330, -200);
  const swell = (fractalNoise(x / 150 + 6.2, z / 150 + 2.8, 2, 601) - 0.5) * 7 * (0.3 + 0.7 * calm);
  const ripple = (valueNoise(x / 37, z / 37, 607) - 0.5) * 0.8;
  return tilt + swell + ripple;
}

/**
 * How high the floor of the stream's valley lies at each of its samples: level with the foot of
 * the dam where the spillway lets it out, falling evenly through the gorge, under the viaduct
 * well below the line, on down through the basin a little below the lie of the land, never rising
 * again, and at its end level with the top fish pond, whose water it runs into.
 */
const FOOT_FLOOR = (() => {
  const { path } = FOOT_STREAM;
  const { dam, crest, ponds } = FOOTHILLS;
  const start = crest - dam.height - 1;
  const basin = smoothProfile(
    path.samples.map(p => {
      const { a, c } = FOOTHILLS.local(p.x, p.z);
      return footBasin(a, c, p.x, p.z) - 3;
    }),
    Math.round(40 / path.spacing),
    false,
  );
  const end = ponds[0].level + 0.4;
  let lowest = Infinity;
  const gorge = s => start - 0.032 * Math.min(s, 80) - 0.02 * Math.max(0, s - 80);
  const floor = path.samples.map((p, i) => {
    lowest = Math.min(lowest, gorge(p.s), basin[i]);
    return Math.max(end, lerp(lowest, end, smoothstep(p.s, path.length - 50, path.length)));
  });
  // Level where a track fords it, falling a little more steeply either side, as any river does.
  for (const site of FOOT_STREAM.sites.filter(site => site.kind !== 'pool')) {
    const level = floor[Math.round(site.s / path.spacing)];
    path.samples.forEach(({ s }, i) => {
      floor[i] = lerp(floor[i], level, 1 - smoothstep(Math.abs(s - site.s), 14, 44));
    });
  }
  lowest = Infinity;
  return floor.map(h => (lowest = Math.min(lowest, h)));
})();
/** The floor of the stream's valley `s` metres along it (see FOOT_FLOOR). */
const footFloor = s => FOOT_FLOOR[clamp(Math.round(s / FOOT_STREAM.path.spacing), 0, FOOT_FLOOR.length - 1)];

/** The top of the chateau's knoll: its height, above the square, and its frame, its front facing the square. */
const KNOLL = (() => {
  const { knoll, square } = FOOTHILLS;
  const toward = FOOTHILLS.local(square.x, square.z);
  const [da, dc] = [toward.a - knoll.a, toward.c - knoll.c];
  const length = Math.hypot(da, dc);
  const top = footBasin(toward.a, toward.c, square.x, square.z) + knoll.height;
  return { ...knoll, top, ua: da / length, uc: dc / length };
})();

/** How far a point (a, c) is from the level top of the chateau's knoll, in metres: 0 on it. */
function offKnoll(a, c) {
  const [da, dc] = [a - KNOLL.a, c - KNOLL.c];
  // Its front, 40 m deep, faces the square; it is 60 m across.
  const [u, v] = [da * KNOLL.ua + dc * KNOLL.uc, -da * KNOLL.uc + dc * KNOLL.ua];
  return Math.hypot(Math.max(0, Math.abs(u) - KNOLL.half[1]), Math.max(0, Math.abs(v) - KNOLL.half[0]));
}

/**
 * The height of a spur the railway tunnels through, at (a, c), or -Infinity off it: a ridge running
 * down from beside the dam into the basin, level along its top over the tunnel, falling steeply on
 * the side of the gorge and less so on the other, and down towards the basin at its lower end.
 */
function spurHeight(spur, a, c) {
  const [[a0, c0], [a1, c1]] = [spur.from, spur.to];
  const [da, dc] = [a1 - a0, c1 - c0];
  const t = ((a - a0) * da + (c - c0) * dc) / (da * da + dc * dc);
  if (t < -0.2 || t > 1.3) return -Infinity;
  const ridge = c0 + dc * t;
  const off = Math.max(0, Math.abs(c - ridge) - spur.half);
  // The gorge lies between the two spurs, towards the middle of the land.
  const inner = Math.sign(c - ridge) !== Math.sign(ridge);
  // Level with the dam's crest at its upper end, rising to its top over the tunnel and falling away below it.
  const top = lerp(FOOTHILLS.crest + 1, spur.top, smoothstep(t, -0.05, 0.28)) - 14 * smoothstep(t, 0.78, 1.25);
  return top - off * (inner ? 1.7 : 0.75);
}

/**
 * The dam's crest and faces at (a, c), or -Infinity away from it: level for 6 m either side of its
 * line, falling steeply to the floor of the gorge in front and into the reservoir behind, and
 * reaching on past its ends into the spurs either side.
 */
function damHeight(a, c) {
  const { dam, crest } = FOOTHILLS;
  if (c < dam.c0 - 16 || c > dam.c1 + 16) return -Infinity;
  const out = Math.abs(a - dam.a) - dam.flat / 2;
  if (out <= 0) return crest;
  return crest - out * (a < dam.a ? 1.4 : 1);
}

/** The quarry's floor: its yard is made up a metre above the lie of the land there, with spoil. */
const QUARRY_FLOOR = (() => {
  const { quarry } = FOOTHILLS;
  const [a, c] = quarry.point((quarry.yard.u0 + quarry.yard.u1) / 2, 0);
  const [x, z] = FOOTHILLS.at(a, c);
  return footBasin(a, c, x, z) + 1;
})();

/** Where a point is in the quarry's own frame: `u` in from its mouth and `v` across. */
function quarryFrame(a, c) {
  const { mouth, into, across } = FOOTHILLS.quarry;
  const [da, dc] = [a - mouth[0], c - mouth[1]];
  return { u: da * into[0] + dc * into[1], v: da * across[0] + dc * across[1] };
}

/** How far (u, v) is outside a rectangle of the quarry's frame: 0 inside it. */
const offRect = ({ u0, u1, v0, v1 }, u, v) => Math.hypot(Math.max(0, u0 - u, u - u1), Math.max(0, v0 - v, v - v1));

/** The level of the quarry's yard, its floor, its ramp or its upper terrace at (u, v), or null off them. */
function quarryLevel(u, v) {
  const { yard, lower, upper, ramp } = FOOTHILLS.quarry;
  if (!offRect(upper, u, v)) return QUARRY_FLOOR + upper.rise;
  if (!offRect(ramp, u, v)) return QUARRY_FLOOR + upper.rise * clamp((u - ramp.u0) / (ramp.u1 - ramp.u0), 0, 1);
  if (!offRect(lower, u, v) || !offRect(yard, u, v)) return QUARRY_FLOOR;
  return null;
}

/**
 * The quarry at (a, c), given the ground `h` there as it would be without it: the hill it is cut
 * into, rising behind its mouth, and cut into that the floor, the ramp and the upper terrace with
 * steep faces round them, and the yard in front, which eases into the land round it.
 */
function quarryGround(a, c, h) {
  const { u, v } = quarryFrame(a, c);
  if (u < -90 || u > 160 || Math.abs(v) > 140) return h;
  const { yard, lower, upper, ramp } = FOOTHILLS.quarry;
  // Its top runs on level for 20 m and more past the rim of each face before it falls away, so a
  // car up there meets the rail along the rim; on the side of the old line it falls away sooner.
  // Its front rises steeply from the yard, a little further in beside the old line.
  const across = v < 0 ? smoothstep(-v, 62, 108) : smoothstep(v, 45, 75);
  const front = v < 0 ? smoothstep(u, -12, 0) : smoothstep(u, -6, 2);
  const hill = 22 * front * (1 - across) * (1 - smoothstep(u, 90, 130));
  const ground = Math.max(h, QUARRY_FLOOR + hill);
  const level = quarryLevel(u, v);
  if (level !== null) return level;
  // Round the pit the faces rise steeply from the edge of the cut to the hill.
  const pits = [lower, upper, ramp].map(rect => offRect(rect, u, v));
  const pit = Math.min(...pits);
  if (pit < 30) {
    const k = pits.indexOf(pit);
    const edge = k === 1 ? QUARRY_FLOOR + upper.rise : k === 2 ? QUARRY_FLOOR + upper.rise : QUARRY_FLOOR;
    const cut = Math.min(ground, edge + 2.4 * pit);
    // The yard eases into the land round it.
    const fromYard = offRect(yard, u, v);
    return fromYard < 24 && u < 0 ? lerp(QUARRY_FLOOR, cut, smoothstep(fromYard, 0, 20)) : cut;
  }
  const fromYard = offRect(yard, u, v);
  return fromYard < 24 ? lerp(QUARRY_FLOOR, ground, smoothstep(fromYard, 0, 20)) : ground;
}

/** The middle of the old line's cutting, which way it runs and how long it is. */
const OLD_CUT = (() => {
  const { x, z, heading, length } = FOOTHILLS.oldTunnel;
  return { x, z, dx: -Math.sin(heading), dz: -Math.cos(heading), length };
})();

/**
 * The rib of high ground the old line goes through in its cutting, at (x, z), or 0 off it: 11 m
 * high where the line crosses it, running in from the mountains and dying away towards the line.
 */
function oldRib(a, c, x, z) {
  const [dx, dz] = [x - OLD_CUT.x, z - OLD_CUT.z];
  const along = dx * OLD_CUT.dx + dz * OLD_CUT.dz;
  if (Math.abs(along) > 60 || Math.hypot(dx, dz) > 160) return 0;
  const rib = 11 * (1 - smoothstep(Math.abs(along), OLD_CUT.length / 2 - 6, OLD_CUT.length / 2 + 28));
  return rib * (1 - smoothstep(FOOTHILLS.radius - Math.hypot(a, c), 95, 125));
}

/**
 * The foothills' ground before its railway and its ways are laid: the basin, the hill in the
 * middle, the chateau's knoll, the stream's valley, deep and broad below the dam and gentle through
 * the basin, the spurs either side of it below the dam, the dam itself, the reservoir's hollow up
 * behind it, the shallow valley the fish ponds lie down, the quarry and the hill it is cut into,
 * the rib the old line goes through, and round it all the foot of the mountains, climbing steeply
 * beyond the fence except towards the valley, where the road comes in over a low pass.
 */
function foothillsGround(x, z) {
  const { a, c } = FOOTHILLS.local(x, z);
  let h = footBasin(a, c, x, z);
  const { hill } = FOOTHILLS;
  const fromHill = Math.hypot(a - hill.a, c - hill.c);
  if (fromHill < hill.radius * 3) h += hill.height * Math.exp(-((fromHill / hill.radius) ** 2));
  // The stream's valley: wide and flat-floored in the gorge below the dam, then a broad gentle vale.
  const stream = closest(FOOT_COARSE, FOOT_COARSE_BOX, x, z, 150);
  if (stream) {
    const s = FOOT_STREAM.path.nearest(x, z).s;
    const flat = lerp(40, 7, smoothstep(s, 50, 120));
    // It dies away before the edge of where it is looked for, and there is none above the dam.
    const floor =
      footFloor(s) + 0.4 + 0.12 * Math.max(0, stream.distance - flat) + 40 * smoothstep(stream.distance, 110, 150);
    const below = 1 - smoothstep(a, FOOTHILLS.dam.a + 4, FOOTHILLS.dam.a + 40);
    h = lerp(h, Math.min(h, floor), below);
  }
  for (const spur of FOOTHILLS.spurs) h = Math.max(h, spurHeight(spur, a, c));
  // The reservoir's hollow: its bed shelving from the shore, and the ground round it above the water.
  const wet = FOOTHILLS.outside(a, c);
  if (wet < 60) {
    const { level } = FOOTHILLS;
    const bed = level - Math.min(6, 0.7 + 0.22 * Math.max(0, -wet));
    const bank = level + 0.6 + 0.3 * Math.max(0, wet);
    h = Math.min(h, wet < 0 ? bed : bank);
  }
  h = Math.max(h, damHeight(a, c));
  // The fish ponds lie down a shallow valley, falling a metre from each to the next.
  {
    const [p1, , p3] = FOOTHILLS.ponds;
    const [da, dc] = [p3.a - p1.a, p3.c - p1.c];
    const t = clamp(((a - p1.a) * da + (c - p1.c) * dc) / (da * da + dc * dc), -0.4, 1.4);
    const off = Math.hypot(a - p1.a - da * t, c - p1.c - dc * t);
    const valley = lerp(p1.level, p3.level, t) + 1.4 + 0.07 * Math.max(0, off - 34);
    if (off < 110) h = lerp(h, Math.min(h, valley), 1 - smoothstep(off, 80, 110));
  }
  // The rib the old line goes through, standing whole above the valley the ponds lie down.
  h += oldRib(a, c, x, z);
  // The chateau's knoll, its foot spread wide all round.
  const knoll = offKnoll(a, c);
  if (knoll < KNOLL.foot) h = lerp(h, KNOLL.top, 1 - smoothstep(knoll, 0, KNOLL.foot));
  // The foot of the mountains round the fence, as round the other lands, but none towards the
  // valley; the quarry is cut last, into the hill and the mountains' foot alike.
  const d = Math.hypot(x - FOOTHILLS.x, z - FOOTHILLS.z);
  if (d < FOOTHILLS.radius - 220) return quarryGround(a, c, h);
  const open = 1 - smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 30, VALLEY_RADIUS + 25);
  if (open >= 1) return quarryGround(a, c, h);
  const warp =
    (fractalNoise(x / 150 + 7.3, z / 150 + 3.1, 2, 611) - 0.5) *
    40 *
    smoothstep(d, FOOTHILLS.radius - 200, FOOTHILLS.radius - 60);
  const out = d + warp - FOOTHILLS.radius;
  const turn = Math.atan2(z - FOOTHILLS.z, x - FOOTHILLS.x);
  const lobes = 0.5 + 0.3 * Math.sin(turn * 5 + 0.9) + 0.2 * Math.sin(turn * 11 + 2.4);
  // Low hills along the inside of the fence, though not round the reservoir.
  const shore = smoothstep(wet, 15, 60);
  const hills = 7 * smoothstep(out, -60, -12) * (0.3 + 1.4 * valueNoise(x / 130, z / 130, 613)) * shore;
  const foot = softplus((out + 12) / 15) * 15 * (0.42 + 0.12 * lobes);
  const crags = softplus((out - 130) / 40) * 40 * 0.4 + jaggedPeaks(x, z, 0.5 * smoothstep(out, 70, 240));
  return quarryGround(a, c, h + (hills + foot + crags) * (1 - open));
}

// --- The mountains ---------------------------------------------------------------------------

/**
 * How far past 0 `x` is, with the corner at 0 rounded off over `r` metres, so a wall rises from the
 * floor at its foot in a curve rather than a crease, which the grid would draw as a row of teeth.
 */
const eased = (x, r) => (x <= 0 ? 0 : x < r ? (x * x) / (2 * r) : x - r / 2);

/** How high the mountains' road comes in, at the head of its neck, and how steeply it climbs from the first bend to the pass. */
const MTN_ENTRY = 74;
const MTN_GRADE = 0.11;
/** The level the mountains' road is laid to on its climb, `s` metres along it: an even climb from the first bend to the pass. */
const mtnClimbLevel = s =>
  MTN_ENTRY + MTN_GRADE * clamp(s - MOUNTAINS.climb.from, 0, MOUNTAINS.pass.s - MOUNTAINS.climb.from);

/**
 * The climb in four legs, from the floor of the hanging valley to the pass and on through the
 * notch, each from the middle of one hairpin to the middle of the next: its samples every 3 m in
 * the land's frame, with the level the road is laid to at each.
 */
const MTN_LEGS = (() => {
  const { road, climb, bends, pass, local } = MOUNTAINS;
  const ends = [climb.from - 40, ...bends.map(b => b.s), pass.s + 60];
  return ends.slice(1).map((to, k) => {
    const samples = [];
    for (let s = ends[k]; s <= to + 0.01; s += 3) {
      const p = road.at(s);
      samples.push({ ...local(p.x, p.z), level: mtnClimbLevel(s) });
    }
    return samples;
  });
})();
/** Where the road comes in through the neck, across the land's frame. */
const MTN_NECK_C = (p => MOUNTAINS.local(p.x, p.z).c)(MOUNTAINS.road.at(MOUNTAINS.neck.to));
/** How far east and west the climb's legs reach, in the land's frame. */
const MTN_STACK = (() => {
  const cs = MTN_LEGS.flat().map(p => p.c);
  return { c0: Math.min(...cs) - 9, c1: Math.max(...cs) + 9 };
})();

/** The nearest of a leg's samples to (a, c), how far off it is and whether it is north of it. */
function nearestOnLeg(leg, a, c) {
  let [best, least] = [leg[0], Infinity];
  for (const p of leg) {
    const d2 = (a - p.a) ** 2 + (c - p.c) ** 2;
    if (d2 < least) [best, least] = [p, d2];
  }
  return { p: best, d: Math.sqrt(least), north: a > best.a };
}

/**
 * The head of the hanging valley at (a, c): between two legs of the climb the ground runs from the
 * level of the one to that of the other, lying level for a few metres beside each, so the road is
 * laid on a shelf; below the first leg the valley's floor falls gently and narrows to the neck, and
 * above the last the ground climbs steeply to the ridge, but for the notch the road goes through.
 * Off the ends of the legs it climbs steeply into the valley's sides.
 */
function mtnStack(a, c, x, z) {
  const near = MTN_LEGS.map(leg => nearestOnLeg(leg, a, c));
  let [sum, total] = [0, 0];
  for (const { p, d } of near) {
    const weight = 1 / Math.max(d - 6, 0.3) ** 2.5;
    sum += weight * p.level;
    total += weight;
  }
  const [first, top] = [near[0], near.at(-1)];
  const south = smoothstep(first.p.a - a, 0, 14);
  const north = smoothstep(a - top.p.a, 0, 14);
  const wander = (valueNoise(x / 45, z / 45, 715) - 0.5) * 18;
  const side = 1.25 * eased(Math.max(c - MTN_STACK.c1 + wander, MTN_STACK.c0 - c - wander), 8);
  const funnel = 1.3 * eased(Math.abs(c - MTN_NECK_C) - lerp(24, 110, smoothstep(a, -222, -192)), 8) * south;
  const level = Math.max(MTN_ENTRY - 2, sum / total - 0.18 * Math.max(0, first.d - 8) * south);
  return level + 0.55 * Math.max(0, top.d - 9) * north + Math.max(side, funnel);
}

/**
 * The plateau's lie at (a, c), before the summit, the cirque and the mines' valley: rising gently to
 * the north and more to the north-west, with a low hump on the spur the mines' valley runs round.
 */
function mtnPlateau(a, c, x, z) {
  const north = 22 * smoothstep(a, -30, 190);
  const shoulder = 22 * smoothstep(-c, 40, 260) * smoothstep(a, -40, 130);
  const spur = 6 * Math.exp(-((a / 80) ** 2) - ((c - 312) / 60) ** 2);
  const swell = (fractalNoise(x / 130 + 3.3, z / 130 + 8.1, 2, 701) - 0.5) * 7;
  const ripple = (valueNoise(x / 37, z / 37, 707) - 0.5) * 1.2;
  return 155 + north + shoulder + spur + swell + ripple;
}

/** The frozen peat bogs on the plateau: shallow hollows the snow lies level in. */
const MTN_BOGS = [
  [-10, -40, 24],
  [20, 290, 18],
  [150, -110, 30],
  [150, 200, 20],
].map(([a, c, r]) => ({ a, c, r }));

/** How high the cirque's floor and walls are at (a, c): level with the lake's ice, rising a little across the floor round it, then steeply. */
function mtnBowl(a, c) {
  const { lake, offLake } = MOUNTAINS;
  const d = offLake(a, c);
  if (d <= 0) return lake.level;
  return lake.level + 0.06 * Math.min(d, 24) + 1.45 * eased(d - 24, 12);
}

/**
 * A way down into the ground from the plateau: the level the way is laid to `s` metres along its
 * track, and the track's samples it is cut along, for finding the nearest quickly.
 */
function mtnCut(path, level, from = 0, to = path.length) {
  const samples = path.samples.filter((p, i) => i % 3 === 0 && p.s >= from && p.s <= to);
  return { path, level, samples, box: boxOf({ samples }) };
}

/** The way down from the hut to the cirque's floor: from the hut's level evenly down to the lake's. */
const MTN_CIRQUE = (() => {
  const { tracks, lake, hut } = MOUNTAINS;
  const path = tracks.cirque;
  const loop = MOUNTAINS.cirqueLoop;
  const top = mtnPlateau(hut.a, hut.c, hut.x, hut.z);
  const level = s => lerp(top, lake.level + 0.6, clamp((s - 20) / (loop - 20), 0, 1));
  return mtnCut(path, level, 0, loop);
})();

/**
 * The way through the mines' valley: down from the second hut to the yard, level through the ridge
 * and past the north portal, and back up to the second hut; `through` is where it passes the portals.
 */
const MTN_MINE = (() => {
  const { tracks, mine, mineYard, hut2, spot } = MOUNTAINS;
  const path = tracks.mine;
  const along = (a, c) => (p => path.nearest(p.x, p.z).s)(spot(a, c));
  const top = mtnPlateau(hut2.a, hut2.c, hut2.x, hut2.z);
  const keys = [
    [along(hut2.a, hut2.c), top],
    [along(mineYard.a - 26, mineYard.c), mine.floor],
    [along(mine.portals[1].a + 26, mine.portals[1].c), mine.floor],
    [path.length, top],
  ];
  const level = s => {
    if (s <= keys[0][0]) return top;
    for (let k = 1; k < keys.length; k++) {
      const [[s0, h0], [s1, h1]] = [keys[k - 1], keys[k]];
      if (s <= s1) return lerp(h0, h1, (s - s0) / (s1 - s0));
    }
    return top;
  };
  const through = mine.portals.map(p => along(p.a, p.c));
  return { ...mtnCut(path, level, keys[0][0] + 20), through };
})();

/** The ground cut down to a way's levels at (x, z), its floor `flat` metres either side and its sides as steep as `steep`. */
function mtnCutAt(cut, x, z, h, flat, steep, reach) {
  const near = closest(cut, cut.box, x, z, reach);
  if (!near) return h;
  return Math.min(h, cut.level(near.s) + 0.05 * Math.min(near.distance, flat) + steep * eased(near.distance - flat, 8));
}

/**
 * How much of the ground at a point is the mountains': all of it inside the fence and in the neck,
 * and in its own mountains round it out to `reach` beyond the fence, where they join the valley's
 * wall; none of it in the valley.
 */
export function mountainsHold(x, z) {
  if (z > -960 || z < -1800 || x < -900 || x > 650) return 0;
  const r = Math.hypot(x, z);
  if (r <= VALLEY_RADIUS) return 0;
  const { a, c } = MOUNTAINS.local(x, z);
  const out = MOUNTAINS.outside(a, c);
  const reach = 170;
  const beyond = smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 70) * (1 - smoothstep(out, 0.5 * reach, reach));
  if (z > -1080 && Math.abs(x + 150) < 80) {
    const { distance } = MOUNTAINS.road.nearest(x, z);
    return Math.max(beyond, 1 - smoothstep(distance, MOUNTAINS.neck.width - 4, MOUNTAINS.neck.width + 14));
  }
  return beyond;
}

/**
 * The mountains' ground before their road and tracks are laid: the plateau, with its bogs; the ring
 * of mountains round the fence, high and rounded, and along the south a broad massif instead,
 * rising from the valley's wall; the summit; the cirque, and the way down into it from the hut; the
 * mines' valley round the spur, and the ridge across it; and the hanging valley the road climbs to
 * its pass, with the neck it comes in by.
 */
function mountainsGround(x, z) {
  const M = MOUNTAINS;
  const { a, c } = M.local(x, z);
  const out = M.outside(a, c);
  let h = mtnPlateau(a, c, x, z);
  for (const bog of MTN_BOGS) {
    const d = Math.hypot(a - bog.a, c - bog.c);
    if (d < bog.r * 1.6) h -= 2.2 * (1 - smoothstep(d, bog.r * 0.5, bog.r * 1.6));
  }
  const turn = Math.atan2(a, c);
  const lobes = 0.5 + 0.3 * Math.sin(turn * 4 + 0.7) + 0.2 * Math.sin(turn * 9 + 1.9);
  const knobs = (fractalNoise(x / 90 + 1.7, z / 90 + 4.4, 3, 709) - 0.5) * 36;
  const ring = softplus((out + 42) / 16) * 16 * (0.75 + 0.5 * lobes) + knobs * smoothstep(out, -30, 60);
  const swells = (fractalNoise(x / 170 + 5.1, z / 170 + 2.2, 3, 713) - 0.5) * 70;
  const massif = 90 + 115 * smoothstep(Math.hypot(x, z), VALLEY_RADIUS, VALLEY_RADIUS + 200) + swells + knobs * 0.6;
  h = lerp(h + ring, massif, smoothstep(-a, 30, 85));
  // The summit: a round dome with a level top, its slopes strewn with broken rock.
  {
    const d = Math.hypot((a - M.summit.a) / M.summit.squash, c - M.summit.c);
    if (d < M.summit.foot + 80) {
      const rubble =
        (valueNoise(x / 11, z / 11, 711) - 0.5) * 1.6 * smoothstep(d, M.summit.radius + 2, M.summit.radius + 12);
      const dome = M.summit.top - 0.53 * eased(d - M.summit.radius, 16) + rubble;
      const k = 1 - smoothstep(dome - h, -8, 8);
      h = Math.max(h, dome) - 3 * k * (1 - k);
    }
  }
  // The cirque, sunk into the plateau, and the way down into it from the hut.
  h = Math.min(h, mtnBowl(a, c));
  h = mtnCutAt(MTN_CIRQUE, x, z, h, 9, 0.9, 180);
  // The mines' valley, cut along its way, and the ridge across it, which the way is cut through later.
  h = mtnCutAt(MTN_MINE, x, z, h, 13, 1.25, 200);
  const ridge =
    M.mine.floor + 26 - 0.95 * eased(Math.abs(a) - 28, 10) + knobs * 0.15 - 200 * (1 - smoothstep(c, 300, 330));
  h = Math.max(h, ridge);
  // The hanging valley the road climbs, cut into the massif, and no further north than it reaches:
  // past the pass its cap rises away steeply, so it leaves the plateau and the summit's slopes whole.
  if (a < 60 && c > MTN_STACK.c0 - 220 && c < MTN_STACK.c1 + 220) {
    h = Math.min(h, mtnStack(a, c, x, z) + 2.5 * Math.max(0, a + 10));
  }
  return h;
}

// --- The forest ----------------------------------------------------------------------------

const FOREST_RIVER = RIVERS.find(river => river.id === 'forest-river');
const FOREST_BROOK = RIVERS.find(river => river.id === 'forest-brook');
/** A river drawn coarsely, to find how far a point is from it quickly, and the box it lies in. */
const coarsely = path => {
  const drawn = createPath(
    path.samples.filter((_, i) => i % 3 === 0).map(p => [p.x, p.z]),
    { spacing: 4 },
  );
  return { path: drawn, box: boxOf(drawn) };
};
const FOREST_COARSE = coarsely(FOREST_RIVER.path);
const BROOK_COARSE = coarsely(FOREST_BROOK.path);
const CANAL_COARSE = coarsely(FOREST.canal.path);
/** How far out from the canal's middle its channel is cut down, under its walls and their coping. */
export const FOREST_CANAL_CUT = 3.6;

/**
 * How much of the ground at a point is the forest's: all of it inside its fence and in the
 * mountains round it, none of it in the valley, into whose floor it eases where its fence runs
 * into the valley's about the road in, and none near the Lofoten coast's fence or the foothills'.
 */
export function forestHold(x, z) {
  const out = FOREST.outside(x, z);
  if (out > 440) return 0;
  const r = Math.hypot(x, z);
  const inside = (1 - smoothstep(out, -30, 0)) * smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 25);
  // Out to the west its mountains climb a long way, to meet the high country beyond.
  const west = smoothstep(FOREST.x - FOREST.half[0] - x, -60, 60);
  const fade = lerp(120, 230, west);
  let beyond = smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 50) * (1 - smoothstep(out, fade, fade * 1.85));
  if (beyond > 0) {
    const lofoten = Math.hypot(x - LOFOTEN.x, z - LOFOTEN.z) - LOFOTEN.radius;
    const foothills = Math.hypot(x - FOOTHILLS.x, z - FOOTHILLS.z) - FOOTHILLS.radius;
    beyond *= smoothstep(lofoten, 15, 60) * smoothstep(foothills, 25, 80);
  }
  return Math.max(inside, beyond);
}

/**
 * The lie of the forest's land: low by the valley and rising to the west and, more steeply, to
 * the north, in broad rolling hills with hummocks on them.
 */
function forestLie(x, z) {
  const west = clamp((-990 - x) / 450, 0, 1);
  const north = clamp((-z - 40) / 520, 0, 1);
  const south = clamp((z - 120) / 360, 0, 1);
  const tilt = 57 + 34 * west + north * (28 - 16 * west) + 8 * south * (1 - west);
  const u = x * 0.8 - z * 0.6;
  const v = x * 0.6 + z * 0.8;
  const hills = (fractalNoise(u / 150 + 3.7, v / 150 + 8.2, 2, 6305) - 0.5) * 22;
  const hummocks = (valueNoise(u / 41, v / 41, 6307) - 0.5) * 3;
  // Calmer by the valley, where the road comes in.
  const calm = 0.35 + 0.65 * smoothstep(west, 0.05, 0.3);
  return tilt + (hills + hummocks) * calm;
}

/** The forest's rounded hills: either side of the gap the road comes in by, and the knoll under the tower. */
const FOREST_HILLS = [
  { x: -1040, z: -112, radius: 75, height: 15 },
  { x: -1052, z: 118, radius: 75, height: 14 },
  { x: FOREST.tower.x, z: FOREST.tower.z, radius: 48, height: 14 },
  // The broad hill in the south-east where the brook rises.
  { x: -1085, z: 322, radius: 85, height: 17 },
];
/** The ridge of rounded granite along the east side of the gorge. */
const GORGE_RIDGE = { x: -1262, z0: -20, z1: 440, half: 38, height: 12 };

/**
 * The height of the river's water `s` metres down it: level with the lake where it leaves it,
 * falling gently to the weir, a step down at the weir, then quickly down through the gorge and on
 * out through the mountains. Its floor lies 0.4 m higher.
 */
const FOREST_WATER = (() => {
  const { path } = FOREST_RIVER;
  const { weir, lake } = FOREST;
  const sAt = (px, pz) => path.nearest(px, pz).s;
  const keys = [
    [0, lake.level],
    // Held back by the weir, it lies still and level with the canal's head for a way above it.
    [weir.s - 40, FOREST.canal.top + 0.04],
    [weir.s - 3, FOREST.canal.top],
    [weir.s + 3, FOREST.canal.top - 0.7],
    [sAt(-1318, 0), 82],
    [sAt(-1310, 200), 73.5],
    [sAt(-1312, 400), 64.5],
    [sAt(-1294, 500), 60.5],
    [path.length, 56],
  ];
  const at = s => {
    const k = keys.findIndex(([ks]) => ks >= s);
    if (k <= 0) return keys[Math.max(0, k)][1];
    const [[s0, h0], [s1, h1]] = [keys[k - 1], keys[k]];
    return lerp(h0, h1, (s - s0) / (s1 - s0));
  };
  const water = path.samples.map(p => at(p.s));
  // Level where a track fords it or a bridge crosses it, falling a little more steeply either side.
  for (const site of FOREST_RIVER.sites.filter(site => site.kind !== 'pool')) {
    const level = water[Math.round(site.s / path.spacing)];
    path.samples.forEach(({ s }, i) => {
      if (Math.abs(s - weir.s) > 4) water[i] = lerp(water[i], level, 1 - smoothstep(Math.abs(s - site.s), 10, 30));
    });
  }
  let lowest = Infinity;
  return water.map(h => (lowest = Math.min(lowest, h)));
})();
/** The floor of the river's valley `s` metres down it. */
const forestFloor = s =>
  FOREST_WATER[clamp(Math.round(s / FOREST_RIVER.path.spacing), 0, FOREST_WATER.length - 1)] + 0.4;

/** How far the river is through the gorge `s` metres down it: none above the weir, all of it from a little below. */
const gorgeness = s => smoothstep(s, FOREST.weir.s + 20, FOREST.weir.s + 160);

/**
 * The height of the spur the canal tunnels through, at (x, z), or -Infinity off it: a ridge out
 * from the mountains, its top over the tunnel `rise` metres above the canal's water, climbing to
 * the west and falling away quickly towards the gorge, with steep rocky flanks.
 */
function forestSpur(x, z) {
  const { spur, canal } = FOREST;
  const [[x0, z0], [x1, z1]] = [spur.from, spur.to];
  const [dx, dz] = [x1 - x0, z1 - z0];
  const t = ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz);
  if (t < -0.06 || t > 1.25) return -Infinity;
  // Its flanks wander, and it is broader in places, as rock is.
  const half = spur.half * (0.8 + 0.4 * valueNoise(t * 6, 3.3, 6319)) + 3 * (valueNoise(x / 9, z / 9, 6321) - 0.5);
  const off = Math.max(0, Math.abs(z - (z0 + dz * t)) - half);
  const over = canal.level((canal.tunnel.from + canal.tunnel.to) / 2) + spur.rise;
  // Where along it the canal crosses it.
  const at = (-1396 - x0) / dx;
  // It climbs west into the mountains, and dies away into them beyond the fence.
  const top = over + (at - t) * 20 - 18 * smoothstep(t, at + 0.08, 1.15) - 80 * (1 - smoothstep(t, -0.05, 0.25));
  return top - off * 1.1 - 1.5 * valueNoise(x / 6, z / 6, 6323) * smoothstep(off, 0, 4);
}

/** The lie of the forest's land with its hills on it. */
function forestRise(x, z) {
  let h = forestLie(x, z);
  for (const hill of FOREST_HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius * 3) h += hill.height * Math.exp(-((d / hill.radius) ** 2));
  }
  return h;
}

/**
 * The forest's ground before its ways are laid: the rolling land, its hills, the river's valley,
 * shallow above the weir and a gorge below it, steep on its east side under the ridge and a long
 * slope on its west up to where the canal runs, the brook's little valley, the lake's bowl under
 * the wall of its corrie, the bog's level shelf, round it all the foot of the mountains, climbing
 * steeply beyond the fence except by the gap where the road comes in, then the canal's shelf
 * along the hillside and the spur it tunnels through.
 */

function forestGround(x, z) {
  let h = forestRise(x, z);
  {
    const { x: rx, z0, z1, half, height } = GORGE_RIDGE;
    const along = smoothstep(z, z0 - 40, z0 + 40) * (1 - smoothstep(z, z1 - 30, z1 + 50));
    const across = Math.abs(x - rx);
    if (along > 0 && across < half * 2) h += height * along * Math.exp(-((across / half) ** 2) * 1.6);
  }
  // The river's valley, its far side (from the canal) steep in the gorge.
  const near = closest(FOREST_COARSE.path, FOREST_COARSE.box, x, z, 160);
  const river = near ? FOREST_RIVER.path.nearest(x, z) : null;
  if (river) {
    const { s, side, distance } = river;
    const gorge = gorgeness(s);
    // Its floor: wide enough for the gorge track beside the water, wandering a little.
    const flat = lerp(16, 24, gorge) + 5 * (valueNoise(s / 60, 4.2, 6309) - 0.5);
    const slope = side > 0 ? lerp(0.2, 0.34, gorge) : lerp(0.2, 0.9, gorge);
    const wall = forestFloor(s) + 0.5 + Math.max(0, distance - flat) * slope + 60 * smoothstep(distance, 120, 160);
    h = Math.min(h, wall);
  }
  // The brook's little valley, steep where it drops into the gorge.
  const brook = closest(BROOK_COARSE.path, BROOK_COARSE.box, x, z, 60);
  if (brook)
    h = Math.min(
      h,
      forestBrookFloor(brook.s) +
        0.4 +
        Math.max(0, brook.distance - 5) * 0.28 +
        40 * smoothstep(brook.distance, 40, 60),
    );
  // The lake's bowl: its bed shelving from the shore, a gentle stony shore on the south and east,
  // and the steep wall of its corrie on the north-west, rising behind a stony ledge along the water
  // wide enough for any car to turn on, so none is caught between the wall and the deep water.
  const { lake } = FOREST;
  const ledge = 7;
  const wet = FOREST.lakeOut(x, z);
  if (wet < 120) {
    const toWall = clamp(
      ((lake.x - x) * 0.7 + (lake.z - z) * 0.72) / Math.max(1, Math.hypot(x - lake.x, z - lake.z)),
      0,
      1,
    );
    const steep = smoothstep(toWall, 0.35, 0.9);
    const bed = lake.level - Math.min(9, 0.6 + 0.3 * Math.max(0, -wet));
    const shore = lake.level + 0.45 + Math.max(0, wet) * 0.22;
    const shelf = lake.level + 0.45 + Math.min(Math.max(0, wet), ledge) * 0.22;
    const rise = Math.max(0, wet - ledge) * 1.4;
    const wall = shelf + Math.min(rise, 98);
    // The land standing higher than the wall right by the water is cut back to it.
    const cliff = Math.min(Math.max(h, wall), shelf + rise);
    if (wet < 0) h = Math.min(h, bed);
    else h = lerp(Math.min(h, shore), lerp(cliff, h, smoothstep(wet, 70, 120)), steep);
  }
  // The bog's level shelf, which eases into the land round it.
  const bog = FOREST.bogOut(x, z);
  if (bog < 50) h = lerp(FOREST.bog.level + 0.15 + 0.04 * Math.max(0, bog), h, smoothstep(bog, 0, 45));
  // The foot of the mountains doesn't lift the lake's shore or the ledge under its wall.
  h += forestMountains(x, z) * smoothstep(wet, ledge, ledge + 30);
  // Where the river leaves through the mountains, they open in a valley round it.
  if (river && FOREST.outside(x, z) > -40) {
    const { s, distance } = river;
    h = Math.min(h, forestFloor(s) + 0.5 + Math.max(0, distance - 12) * 0.75);
  }
  // The canal's shelf along the hillside: level with the towpath along the canal and its uphill
  // side, cut into the hill above that and built out where the hill falls away, and below it on
  // the side of the river the ground falls towards the gorge.
  const shelf = closest(CANAL_COARSE.path, CANAL_COARSE.box, x, z, 70);
  if (shelf) {
    const { canal } = FOREST;
    const { s, side, distance } = canal.path.nearest(x, z);
    const bench = canal.level(s) + canal.bank;
    const reach = 1 - smoothstep(distance, 40, 64);
    let cut;
    if (side > 0) {
      const off = Math.max(0, distance - 11);
      cut = clamp(h, bench - off * 0.7, bench + off * 0.6);
    } else {
      // Down to the floor of the river's valley and no further, and not on the river's far bank,
      // where the canal runs close by it below the weir.
      const off = Math.max(0, distance - 6);
      const floor = river ? forestFloor(river.s) + 0.5 : -Infinity;
      const upper = !river || river.side > 0 ? Math.max(floor, bench + 0.1 - off * 0.32) : h;
      cut = clamp(h, bench - off * 0.9, upper);
    }
    h = lerp(h, cut, reach);
  }
  return Math.max(h, forestSpur(x, z));
}

/** How much the foot of the mountains round the fence rises, but none by the gap where the road comes in. */
function forestMountains(x, z) {
  const out = FOREST.outside(x, z);
  if (out < -90) return 0;
  const r = Math.hypot(x, z);
  const open = 1 - smoothstep(r, VALLEY_RADIUS - 20, VALLEY_RADIUS + 70);
  if (open >= 1) return 0;
  const warp = (fractalNoise(x / 150 + 2.3, z / 150 + 6.1, 2, 6313) - 0.5) * 40 * smoothstep(out, -80, 0);
  const far = out + warp;
  const turn = Math.atan2(z - FOREST.z, x - FOREST.x);
  const lobes = 0.5 + 0.3 * Math.sin(turn * 5 + 0.4) + 0.2 * Math.sin(turn * 11 + 1.9);
  const hills = 6 * smoothstep(far, -70, -15) * (0.3 + 1.4 * valueNoise(x / 120, z / 120, 6317));
  const foot = softplus((far + 10) / 15) * 15 * (0.48 + 0.14 * lobes);
  const crags = softplus((far - 120) / 40) * 40 * 0.4 + jaggedPeaks(x, z, 0.45 * smoothstep(far, 70, 230));
  return (hills + foot + crags) * (1 - open);
}

/**
 * How high the brook's floor lies `s` metres down it: the lie of the land along it, smoothed and
 * never rising again, down to the river's floor at its mouth.
 */
const FOREST_BROOK_FLOOR = (() => {
  const { path } = FOREST_BROOK;
  const mouth = forestFloor(FOREST_RIVER.path.nearest(path.samples.at(-1).x, path.samples.at(-1).z).s);
  const lie = smoothProfile(
    path.samples.map(p => forestRise(p.x, p.z) - 0.6 - 0.6 * smoothstep(p.s, 0, 40)),
    Math.round(30 / path.spacing),
    false,
  );
  let lowest = Infinity;
  const floor = lie.map((h, i) => {
    const p = path.samples[i];
    lowest = Math.min(lowest, h);
    // Down over a little run of rapids between where the hard trail and the gorge track ford it,
    // to the river's level, so it runs out level into the river.
    return Math.max(mouth, lerp(lowest, mouth, smoothstep(p.s, path.length - 46, path.length - 29)));
  });
  lowest = Infinity;
  return floor.map(h => (lowest = Math.min(lowest, h)));
})();
function forestBrookFloor(s) {
  return FOREST_BROOK_FLOOR[clamp(Math.round(s / FOREST_BROOK.path.spacing), 0, FOREST_BROOK_FLOOR.length - 1)];
}

// The upland road runs along a broad shelf: near its line the ground eases towards
// a gently graded profile, so the road climbs and dips with the land without cliffs
// or crags in the way.
const RING_STEPS = 720;
const ringProfile = (() => {
  const raw = Array.from({ length: RING_STEPS }, (_, i) => {
    const angle = (i / RING_STEPS) * Math.PI * 2;
    const radius = ringRadius(angle);
    return wildHeight(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });
  const reach = 30; // fifteen degrees either way
  return raw.map((_, i) => {
    let sum = 0;
    for (let k = -reach; k <= reach; k++) sum += raw[(i + k + RING_STEPS) % RING_STEPS];
    return sum / (2 * reach + 1);
  });
})();

// --- The gorge -----------------------------------------------------------------------------

const GORGE_RIVER = RIVERS.find(river => river.id === 'gorge-river');
const GORGE_RIVER_COARSE = coarsely(GORGE_RIVER.path);

/**
 * How much of the ground at a point is the gorge's: all of it inside its fence and in the
 * mountains round it, none of it in the valley, into whose floor it eases where the road comes in
 * through the neck, and none by the foothills' fence or the lakeland's.
 */
export function gorgeHold(x, z) {
  const out = GORGE.outside(x, z);
  if (out > 260) return 0;
  const r = Math.hypot(x, z);
  const inside = (1 - smoothstep(out, -30, 0)) * smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 25);
  let beyond = smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 50) * (1 - smoothstep(out, 150, 250));
  if (beyond > 0) {
    const foothills = Math.hypot(x - FOOTHILLS.x, z - FOOTHILLS.z) - FOOTHILLS.radius;
    const lakeland = Math.hypot(x - LAKELAND.x, z - LAKELAND.z) - LAKELAND.radius;
    beyond *= smoothstep(foothills, 8, 26) * smoothstep(lakeland, 8, 24);
  }
  return Math.max(inside, beyond);
}

/** The lie of the land above the gorge: a rolling plateau, a little higher to the south. */
function gorgeLie(x, z) {
  const hills = (fractalNoise(x / 140 + 4.1, z / 140 + 7.3, 2, 6405) - 0.5) * 16;
  const hummocks = (valueNoise(x / 37, z / 37, 6407) - 0.5) * 3;
  const south = clamp((z - GORGE.z) / 240, -1, 1) * 4;
  return GORGE.rim + south + hills + hummocks;
}

/**
 * How far a point is from the reservoir's water (negative in it), and whether it is on the far,
 * south side of the main valley, where a shelf runs along above the water for the shore's track.
 */
function gorgeShore(x, z) {
  const out = GORGE.waterOut(x, z);
  if (out > 160) return { out, far: 0 };
  let [best, disc] = [Infinity, null];
  for (const d of GORGE.shoreDiscs) {
    const gap = Math.hypot(x - d.x, z - d.z) - d.r;
    if (gap < best) [best, disc] = [gap, d];
  }
  // The main valley and the west arm run west to east; their far shore is the one to the south.
  const along = disc ? (z - disc.z) / Math.max(1, Math.hypot(x - disc.x, z - disc.z)) : 0;
  const far = disc ? smoothstep(along, 0.25, 0.75) * smoothstep(disc.z, 1300, 1340) : 0;
  return { out, far };
}

/**
 * The height of the river's water `s` metres down it below the dam: from the stilling pool at the
 * foot of the spillway, falling gently past the power station and the ford, and more quickly out
 * through the mountains. Level where the trail fords it. Its floor lies 0.4 m higher.
 */
const GORGE_WATER = (() => {
  const { path } = GORGE_RIVER;
  const keys = [
    [0, 36.5],
    [80, 35.8],
    [170, 34.6],
    [250, 32],
    [path.length, 28],
  ];
  const at = s => {
    const k = keys.findIndex(([ks]) => ks >= s);
    if (k <= 0) return keys[Math.max(0, k)][1];
    const [[s0, h0], [s1, h1]] = [keys[k - 1], keys[k]];
    return lerp(h0, h1, (s - s0) / (s1 - s0));
  };
  const water = path.samples.map(p => at(p.s));
  for (const site of GORGE_RIVER.sites.filter(site => site.kind !== 'pool')) {
    const level = water[Math.round(site.s / path.spacing)];
    path.samples.forEach(({ s }, i) => {
      water[i] = lerp(water[i], level, 1 - smoothstep(Math.abs(s - site.s), 8, 24));
    });
  }
  let lowest = Infinity;
  return water.map(h => (lowest = Math.min(lowest, h)));
})();
/** The floor of the river's valley below the dam `s` metres down it. */
const damRiverFloor = s =>
  GORGE_WATER[clamp(Math.round(s / GORGE_RIVER.path.spacing), 0, GORGE_WATER.length - 1)] + 0.4;

/**
 * The ridge between the two arms that the castle's way runs down: from the plateau to the saddle
 * behind the castle's crag, falling away steeply to the water either side.
 */
const CASTLE_RIDGE = { from: [-246, 1226], to: [GORGE.saddle.x, GORGE.saddle.z], top: [90, GORGE.saddle.height] };

/**
 * The gorge's ground before its ways are laid: the rolling plateau; the reservoir's valley cut
 * down into it, its walls steep and rocky but for a shelf along the far shore; the ridge down to
 * the castle's crag; the river's narrow gorge below the dam; the dam itself, its crest level with
 * the road over it and its downstream face falling to the river; the gap the road comes through;
 * and round it all the foot of the mountains, climbing steeply beyond the fence.
 */
function gorgeGround(x, z) {
  let h = gorgeLie(x, z);
  // The ridge to the castle.
  {
    const [[x0, z0], [x1, z1]] = [CASTLE_RIDGE.from, CASTLE_RIDGE.to];
    const [dx, dz] = [x1 - x0, z1 - z0];
    const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1.4);
    const across = Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t));
    if (across < 90) {
      const top = lerp(CASTLE_RIDGE.top[0], CASTLE_RIDGE.top[1], Math.min(1, t));
      h = Math.min(h, top + Math.max(0, across - 8) * 0.45);
    }
  }
  // The reservoir's valley.
  const { out: wet, far } = gorgeShore(x, z);
  if (wet < 160) {
    const { level } = GORGE;
    if (wet < 0) h = Math.min(h, level - Math.min(14, 1.2 + 0.45 * -wet));
    else {
      const shelf = lerp(3, 30, far);
      // Faces of bare rock here and there, steeper than the wooded slopes between them.
      const rock = smoothstep(valueNoise(x / 48, z / 48, 6409), 0.55, 0.75);
      const slope = lerp(0.75, 1.6, rock);
      const wall = level + 0.45 + Math.min(wet, shelf) * 0.16 + Math.max(0, wet - shelf) * slope;
      h = Math.min(h, wall);
    }
  }
  // The castle's crag, standing up out of the water where the arms meet.
  {
    const { castle } = GORGE;
    const d = Math.hypot(x - castle.x, z - castle.z);
    if (d < 60) {
      const knobs = 1.5 * (valueNoise(x / 7, z / 7, 6411) - 0.5);
      h = Math.max(h, castle.height - 0.5 - Math.max(0, d - castle.walls - 2) * 2.2 + knobs * smoothstep(d, 20, 26));
    }
  }
  // The river's gorge below the dam.
  const near = closest(GORGE_RIVER_COARSE.path, GORGE_RIVER_COARSE.box, x, z, 120);
  const river = near ? GORGE_RIVER.path.nearest(x, z) : null;
  if (river) {
    const { s, side, distance } = river;
    // Wide enough on its near side for the trail along the gravel bar, and only below the dam.
    const flat = side > 0 ? 15 : 9;
    const slope = side > 0 ? 0.7 : 0.95;
    const below = smoothstep(GORGE.dam.local(x, z).out, GORGE.dam.half - 2, GORGE.dam.half + 6);
    h = lerp(h, Math.min(h, damRiverFloor(s) + 0.5 + Math.max(0, distance - flat) * slope), below);
  }
  // The dam: its crest level across the valley between the hillsides, and its downstream face.
  {
    const { dam } = GORGE;
    const { out, turn } = dam.local(x, z);
    const span = 1 - smoothstep(Math.abs(turn), dam.to + 0.01, dam.to + 0.06);
    if (span > 0 && out > -dam.half - 6 && out < dam.toe + 4) {
      let wall = -Infinity;
      if (Math.abs(out) <= dam.half + 0.5) wall = dam.crest - 0.05;
      else if (out > dam.half) wall = dam.crest - (out - dam.half) / dam.batter;
      h = lerp(h, Math.max(h, wall), span);
    }
  }
  // The gap the road comes through, down from the valley's floor to the pass and on to the plateau.
  {
    const { road, pass, neck } = GORGE;
    if (z < pass.z + 120 && Math.abs(x - pass.x) < 140) {
      const { s, distance } = road.nearest(x, z);
      if (s < neck.to + 80) {
        const floor = pass.height - Math.max(0, pass.s - s) * 0.1;
        h = Math.min(h, floor + Math.max(0, distance - 14) * 0.45);
      }
    }
  }
  return h + gorgeMountains(x, z) * smoothstep(wet, 6, 30);
}

/** How much the foot of the mountains round the fence rises, but none in the gap where the road comes in. */
function gorgeMountains(x, z) {
  const out = GORGE.outside(x, z);
  if (out < -90) return 0;
  const { road, neck } = GORGE;
  let open = 0;
  if (z < 1200 && Math.abs(x) < 160) {
    const { s, distance } = road.nearest(x, z);
    if (s < neck.to + 40) open = 1 - smoothstep(distance, 30, 80);
  }
  if (open >= 1) return 0;
  const warp = (fractalNoise(x / 150 + 3.3, z / 150 + 1.9, 2, 6413) - 0.5) * 40 * smoothstep(out, -80, 0);
  const far = out + warp;
  const turn = Math.atan2(z - GORGE.z, x - GORGE.x);
  const lobes = 0.5 + 0.3 * Math.sin(turn * 5 + 1.1) + 0.2 * Math.sin(turn * 11 + 0.3);
  const hills = 6 * smoothstep(far, -70, -15) * (0.3 + 1.4 * valueNoise(x / 120, z / 120, 6415));
  const foot = softplus((far + 10) / 15) * 15 * (0.5 + 0.15 * lobes);
  const crags = softplus((far - 110) / 40) * 40 * 0.4 + jaggedPeaks(x, z, 0.45 * smoothstep(far, 70, 220));
  return (hills + foot + crags) * (1 - open);
}

// --- The new town ----------------------------------------------------------------------------

/** The first stretch of the valley's east river, which comes out of the mountains beside the town's neck. */
const EAST_RIVER_START = (() => {
  const { path } = RIVERS.find(river => river.id === 'east');
  return createPath(
    path.samples.filter(p => p.s < 160).map(p => [p.x, p.z]),
    { spacing: 4 },
  );
})();
const EAST_RIVER_START_BOX = boxOf(EAST_RIVER_START);

/**
 * How much of the ground at a point is the new town's: all of it inside its fence and a little way
 * past it, and in the mountains round it, but none in the valley, into whose floor it eases where
 * the road comes in through the neck, none by the harbour's fence or the lakeland's, none round the
 * head of the valley's east river, whose hollow is left as it is, and none down at the sea's cliffs.
 */
export function newtownHold(x, z) {
  const out = NEWTOWN.outside(x, z);
  if (out > 230) return 0;
  const r = Math.hypot(x, z);
  const inside = (1 - smoothstep(out, 4, 24)) * smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 25);
  let beyond = smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 50) * (1 - smoothstep(out, 130, 220));
  if (beyond > 0) {
    const lakeland = Math.hypot(x - LAKELAND.x, z - LAKELAND.z) - LAKELAND.radius;
    const harbour = z < 480 ? polygonDistance(HARBOUR.outline, x, z) : Infinity;
    const river = closest(EAST_RIVER_START, EAST_RIVER_START_BOX, x, z, 80);
    beyond *=
      smoothstep(lakeland, 8, 26) *
      smoothstep(harbour, 20, 64) *
      smoothstep(coastAt(z) - x, 16, 50) *
      (river ? smoothstep(river.distance, 34, 80) : 1);
  }
  return Math.max(inside, beyond);
}

/**
 * The new town's ground before its road is laid: the shelf it stands on, level, and round it the
 * mountains rising from the fence, rounded at first and craggy further up; and the gap the road
 * comes up through from the valley's floor, falling gently from the shelf to the neck's mouth.
 */
function newtownGround(x, z) {
  const { level, road, pass, neck } = NEWTOWN;
  const out = NEWTOWN.outside(x, z);
  let h = level;
  if (out > -2) {
    const warp = (fractalNoise(x / 120 + 1.7, z / 120 + 5.2, 2, 6501) - 0.5) * 36 * smoothstep(out, 0, 40);
    const far = Math.max(0, out + warp);
    const turn = Math.atan2(z - NEWTOWN.z, x - NEWTOWN.x);
    const lobes = 0.5 + 0.3 * Math.sin(turn * 5 + 0.4) + 0.2 * Math.sin(turn * 9 + 2.1);
    const foot = far * smoothstep(far, 0, 26) * (0.32 + 0.14 * lobes);
    const hills = 5 * smoothstep(far, 10, 50) * (valueNoise(x / 60, z / 60, 6503) - 0.3);
    const crags = softplus((far - 90) / 30) * 30 * 0.5 + jaggedPeaks(x, z, 0.4 * smoothstep(far, 80, 200));
    // Open where the road comes up through the neck.
    let open = 0;
    if (x < 1000 && z < 600) {
      const { s, distance } = road.nearest(x, z);
      if (s < neck.to + 30) open = 1 - smoothstep(distance, 26, 74);
    }
    h += (foot + hills + crags) * (1 - open);
  }
  // The gap the road comes through, down from the shelf to the valley's floor.
  if (x < 1000 && z < 600) {
    const { s, distance } = road.nearest(x, z);
    if (s < pass.s + 20) {
      const floor = level - Math.max(0, pass.s - s) * 0.06;
      h = Math.min(h, floor + Math.max(0, distance - 16) * 0.42);
    }
  }
  return h;
}

/** The landscape before the farmland is levelled and the lake dug out. */
function roughHeight(x, z) {
  const h = wildHeight(x, z);
  const r = Math.hypot(x, z);
  if (r < 420) return h;
  const angle = Math.atan2(z, x);
  const shelf = 1 - smoothstep(Math.abs(r - ringRadius(angle)), 18, 100);
  if (shelf <= 0) return h;
  const u = ((((angle / (Math.PI * 2)) * RING_STEPS) % RING_STEPS) + RING_STEPS) % RING_STEPS;
  const i = Math.floor(u);
  const level = lerp(ringProfile[i], ringProfile[(i + 1) % RING_STEPS], u - i);
  return lerp(h, level, shelf);
}

const FIELDS_LEVEL = roughHeight(FIELDS.x, FIELDS.z);
const AIRFIELD_LEVEL = roughHeight(
  (AIRFIELD.ground.x0 + AIRFIELD.ground.x1) / 2,
  (AIRFIELD.ground.z0 + AIRFIELD.ground.z1) / 2,
);

/**
 * The untouched landscape: rolling meadows, a few hills, crags to the north,
 * uplands beyond the valley rim, a broad bowl for the lake and level farmland.
 */
export function naturalHeight(x, z) {
  let h = roughHeight(x, z);
  const farmland = 1 - smoothstep(Math.hypot(x - FIELDS.x, z - FIELDS.z), FIELDS.radius, FIELDS.radius + 60);
  if (farmland > 0) {
    const gentle = FIELDS_LEVEL + Math.sin(x * 0.015) * 1.5 + Math.cos(z * 0.012) * 1.5;
    h = lerp(h, gentle, farmland * 0.9);
  }
  const { ground } = AIRFIELD;
  const outside = Math.hypot(Math.max(0, ground.x0 - x, x - ground.x1), Math.max(0, ground.z0 - z, z - ground.z1));
  if (outside < 50) h = lerp(h, AIRFIELD_LEVEL, 1 - smoothstep(outside, 0, 50));
  const lake = lakeDistance(x, z);
  if (lake < 2.1) h = lerp(LAKE_BED, h, smoothstep(lake, 0.92, 2.1));
  return h;
}

/**
 * Height at any point on `heights`, between its grid points. Cells are split along one diagonal,
 * the same as the ground mesh, so the car follows every facet.
 */
export function heightSampler(heights) {
  return function sampleGrid(x, z) {
    const gx = gridCoordinate(x);
    const gz = gridCoordinate(z);
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const u = gx - ix;
    const v = gz - iz;
    const i = iz * GRID + ix;
    const a = heights[i];
    const b = heights[i + 1];
    const c = heights[i + GRID];
    const d = heights[i + GRID + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
}

/** Calls `visit(index, x, z, distance)` for grid vertices within `radius` of a point. */
function forEachVertexNear(x, z, radius, visit) {
  const x0 = Math.floor(gridCoordinate(x - radius));
  const x1 = Math.ceil(gridCoordinate(x + radius));
  const z0 = Math.floor(gridCoordinate(z - radius));
  const z1 = Math.ceil(gridCoordinate(z + radius));
  const limit = radius * radius;
  for (let iz = z0; iz <= z1; iz++) {
    const dz = AXIS[iz] - z;
    for (let ix = x0; ix <= x1; ix++) {
      const dx = AXIS[ix] - x;
      const d2 = dx * dx + dz * dz;
      if (d2 <= limit) visit(iz * GRID + ix, AXIS[ix], AXIS[iz], Math.sqrt(d2));
    }
  }
}

export function smoothProfile(values, window, closed) {
  const n = values.length;
  // Open paths are extended past their ends by mirroring the slope, so the
  // smoothed profile still starts and finishes at the real ground height.
  const at = j => {
    if (closed) return values[(j + n) % n];
    if (j < 0) return 2 * values[0] - values[Math.min(-j, n - 1)];
    if (j >= n) return 2 * values[n - 1] - values[Math.max(2 * n - 2 - j, 0)];
    return values[j];
  };
  return values.map((_, i) => {
    let sum = 0;
    for (let k = -window; k <= window; k++) sum += at(i + k);
    return sum / (2 * window + 1);
  });
}

/**
 * Keeps a profile from climbing or falling faster than `grade`: halfway between the
 * highest and the lowest profiles that can't, so where the ground is steeper the road
 * cuts into it about as much as it runs on a bank.
 */
function limitGrade(profile, spacing, grade, closed) {
  const n = profile.length;
  const step = grade * spacing;
  const envelope = pick => {
    const out = [...profile];
    for (let pass = 0; pass < (closed ? 2 : 1); pass++) {
      for (let i = 1; i < n + (closed ? 1 : 0); i++)
        out[i % n] = pick(out[i % n], out[i - 1] + step * (pick === Math.min ? 1 : -1));
      for (let i = n - 2; i >= (closed ? -1 : 0); i--)
        out[(i + n) % n] = pick(out[(i + n) % n], out[(i + 1) % n] + step * (pick === Math.min ? 1 : -1));
    }
    return out;
  };
  const upper = envelope(Math.min);
  const lower = envelope(Math.max);
  const out = upper.map((u, i) => (u + lower[i]) / 2);
  if (closed) return out;
  // An open path keeps its ends where they were, so it meets the roads at either end.
  const start = profile[0] - out[0];
  const end = profile[n - 1] - out[n - 1];
  return out.map((h, i) => h + lerp(start, end, i / (n - 1)));
}

const isInTunnel = s => ROAD.apart(s, TUNNEL.s) < TUNNEL.length / 2 + 6;

// --- The desert's dunes ------------------------------------------------------

/** The desert's dunes, track, pads and oasis all lie within this far of its middle, along each axis. */
const DESERT_REACH = 150;

function inDesertBox(x, z) {
  return Math.abs(x - DESERT.x) < DESERT_REACH && Math.abs(z - DESERT.z) < DESERT_REACH;
}

const desertTrack = TRACKS.find(track => track.desert).path;

/** The dunes rise within this distance of the desert's middle. */
const DUNES = 110;
/** The way the wind blows across the desert, from the west-south-west, as the smoke drifts. */
const WIND = { x: 0.89, z: -0.45 };

/**
 * How high the sand dunes stand at a point: long ridges lying across the wind, rising gently on the
 * side it comes from and dropping more steeply on the far side, wandering, swelling and dying away
 * towards the desert's edge. They are kept off the outer road, which runs through on the land as it
 * was, off the ground round the petrol station and the oasis, and low beside the desert's track,
 * so it runs between them and not in a cutting.
 */
function duneHeight(x, z) {
  const dx = x - DESERT.x;
  const dz = z - DESERT.z;
  if (Math.abs(dx) > DUNES || Math.abs(dz) > DUNES) return 0;
  const quiet = (place, from, to) => smoothstep(Math.hypot(x - place.x, z - place.z), from, to);
  const weight =
    (1 - smoothstep(Math.hypot(dx, dz), DUNES * 0.6, DUNES)) *
    smoothstep(Math.abs(Math.hypot(x, z) - outerRadius(Math.atan2(z, x))), 12, 40) *
    quiet(DESERT.station, 24, 44) *
    quiet(DESERT.oasis, 45, 65);
  if (weight <= 0) return 0;
  const beside = smoothstep(desertTrack.nearest(x, z).distance, 4, 24);
  if (beside <= 0) return 0;
  const across = x * WIND.x + z * WIND.z + (fractalNoise(x / 120 + 2.3, z / 120 + 7.1, 2, 61) - 0.5) * 24;
  const t = (((across / 72) % 1) + 1) % 1;
  const ridge = t < 0.65 ? smoothstep(t, 0, 0.65) : 1 - smoothstep(t, 0.65, 1);
  return weight * beside * 3 * ridge * (0.55 + 0.45 * valueNoise(x / 70, z / 70, 63));
}

/** How deep the creek runs. */
export const WATER_DEPTH = 0.55;
/** How deep the brook runs. */
export const BROOK_DEPTH = 0.32;
/** How far out from the oxbow's middle line its water reaches. */
export const OXBOW_REACH = 12;

// --- The harbour, the sea and the island -------------------------------------------------------

/** How far a point lies outside the valley's fence, the lakeland's and the rock town's, in metres: the least of the three. */
function outsideLands(x, z) {
  return Math.min(
    Math.hypot(x, z) - VALLEY_RADIUS,
    Math.hypot(x - LAKELAND.x, z - LAKELAND.z) - LAKELAND.radius,
    Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z) - ROCKTOWN.radius,
  );
}

/** The last stretch of the valley's east river, which runs out of the valley into the mountains by the harbour. */
const EAST_RIVER_END = (() => {
  const { path } = RIVERS.find(river => river.id === 'east');
  return createPath(
    path.samples.filter(p => p.s > path.length - 140).map(p => [p.x, p.z]),
    { spacing: 4 },
  );
})();
const EAST_RIVER_BOX = boxOf(EAST_RIVER_END);

/**
 * How much the harbour holds the ground at a point, from 0 to 1: all of it within its fence, easing
 * off over 60 m outside it into the mountains, but none of it within the valley's fence, the
 * lakeland's or the rock town's, nor round the end of the valley's east river, whose hollow in the
 * mountains is left as it is.
 */
export function harbourHold(x, z) {
  if (x < 930 || x > 1460 || z < -490 || z > 430) return 0;
  const out = polygonDistance(HARBOUR.outline, x, z);
  if (out > 60) return 0;
  const river = closest(EAST_RIVER_END, EAST_RIVER_BOX, x, z, 80);
  return (
    (1 - smoothstep(out, 0, 60)) *
    smoothstep(outsideLands(x, z), 2, 18) *
    (river ? smoothstep(river.distance, 34, 80) : 1)
  );
}

/** How far a point is from the nearest of the harbour's flats, the ground kept at the quays' level. */
function fromFlats(x, z) {
  let least = Infinity;
  for (const { x0, x1, z0, z1 } of HARBOUR.flats) {
    const [dx, dz] = [Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)];
    least = Math.min(least, Math.hypot(dx, dz));
  }
  return least;
}

/**
 * The harbour's ground, cut down from `h`, the ground it was: level at the quays' height over the
 * flats, rising a fifth of a metre for every metre back from them up the slope the town is built on
 * towards the pass, with the hill the lookout stands on north of the pass. Outside the fence it
 * climbs steeply back into the mountains.
 */
export function harbourGround(x, z, h) {
  const back = fromFlats(x, z);
  const { lookout } = HARBOUR;
  const hill = 18 * (1 - smoothstep(Math.hypot(x - lookout.x, z - lookout.z), 12, 80));
  const roll = (valueNoise(x / 38, z / 38, 311) - 0.5) * 4 * smoothstep(back, 6, 30);
  // Outside the fence the mountainside is steeper in some places than others, and furrowed.
  const out = Math.max(0, polygonDistance(HARBOUR.outline, x, z));
  const steep = 0.7 + 0.9 * fractalNoise(x / 70 + 1.3, z / 70 + 5.2, 3, 313);
  const furrows = 6 * (valueNoise(x / 14, z / 14, 314) - 0.5) * smoothstep(out, 2, 12);
  return Math.min(h, SEA.quay + 0.2 * back + hill + roll + out * steep + furrows);
}

/**
 * The sea floor and the coast, from `h`, the ground as it was: out from the shore the ground goes
 * down to the floor, which shelves away to 30 m deep, and is dredged in the harbour to SEA.dredged;
 * just inland the mountains drop to the shore in cliffs.
 */
export function seaShaped(x, z, h) {
  const out = x - HARBOUR.shoreAt(z);
  if (out > 0) {
    const shelf = SEA.level - Math.min(30, 4 + 0.25 * out);
    const harbour = z > -440 && z < 362 && x < 1520;
    return Math.min(h, harbour ? Math.min(shelf, SEA.dredged) : shelf);
  }
  // Inland, cliffs straight up from the water, higher in some places than in others and furrowed,
  // and above them the mountainside going on up less steeply.
  const inland = -out;
  const tall = fractalNoise(x / 80 + 3.1, z / 80 + 9.4, 3, 951);
  const [cliff, steep] = [14 + 46 * smoothstep(tall, 0.3, 0.7), 1.1 + 0.8 * tall];
  const above = Math.max(0, inland - cliff / steep);
  const rough = 7 * (valueNoise(x / 13, z / 17, 952) - 0.5) * smoothstep(inland, 3, 14);
  return Math.min(h, SEA.level + 1.6 + Math.min(cliff, inland * steep) + above * (0.5 + 0.004 * above) + rough);
}

/**
 * The island's ground, or -Infinity far out from it: older ground rolling gently 8 to 16 m above the
 * sea, high on the headland north of the inlet and at the south tip; the cone, steep-sided round its
 * crater; the lava field rough with ridges and hollows; and round the shore either cliffs sheer to
 * the sea or a beach shelving gently into it, and under the water the island's flanks, steep below
 * the cliffs and gentle off the beach, down to the sea floor.
 */
export function islandGround(x, z) {
  const inland = ISLAND.shore(x, z);
  if (inland < -80) return -Infinity;
  const cliff = ISLAND.cliffness(x, z);
  if (inland < 0) return SEA.level - 0.6 - Math.min(28, -inland * lerp(0.1, 1.2, cliff));
  const { cone, lava, headland } = ISLAND;
  let h = 51 + 6 * fractalNoise(x / 90, z / 90, 3, 911) + 3 * valueNoise(x / 33, z / 33, 912);
  h += headland.height * (1 - smoothstep(Math.hypot(x - headland.x, z - headland.z), 8, headland.radius + 26));
  h += 9 * (1 - smoothstep(Math.hypot(x - 1628, z - 786), 10, 60));
  const ground = h;
  // The cone: sides of loose cinders as steep as they lie, easing out at its foot, and a round crater in its top.
  const r = Math.hypot(x - cone.x, z - cone.z);
  const up = cone.foot - r;
  if (up > 0) {
    const rise = up > 10 ? up - 5 : (up * up) / 20;
    const rimRise = cone.foot - cone.rim - 5;
    h += cone.slope * (r > cone.rim ? rise : rimRise - cone.depth * (1 - (r / cone.rim) ** 2) * 1.6);
  }
  // The lava field: a tongue of rough black rock that ran down the cone's east side to the sea and
  // buried its foot, a sheet sloping gently away from the cone with a steep front round its edge,
  // all ridges and hollows a car crawls over.
  const k = lava.reach(x, z);
  if (k < 1.3) {
    const on = 1 - smoothstep(k, 0.8, 1.3);
    const sheet = ground + 3 + 0.12 * Math.max(0, cone.foot + 20 - r);
    const rough = 2.2 * (valueNoise(x / 9, z / 9, 913) - 0.5) + 1.1 * (valueNoise(x / 4.8, z / 4.8, 914) - 0.5);
    h = lerp(h, Math.max(h, sheet) + rough, on);
  }
  // Down to the quays round the head of the inlet, which the town stands above.
  let back = Infinity;
  for (const { x0, x1, z0, z1 } of ISLAND.flats) {
    back = Math.min(back, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
  }
  h = Math.min(h, SEA.quay + 0.25 * back + Math.max(0, back - 40) * 2);
  // Up from the shore: sheer under the cliffs, and gently up a beach for its first 40 metres.
  const beach = inland * 0.1 + Math.max(0, inland - 40);
  return Math.min(h, SEA.level - 0.6 + lerp(beach, inland * 3.2, cliff));
}

/**
 * Builds the height field, step by step: the land as it lies, then every road, track and pad
 * levelled across it, the rivers, the creek, the brook, the ponds and the oxbow dug out, and
 * the desert laid over it last. Returns the heights and what was worked out along the way that
 * the questions asked of the ground need again (see terrain.js), all as plain data.
 */
export function buildHeightField() {
  const heights = new Float32Array(GRID * GRID);
  const sampleGrid = heightSampler(heights);

  // Scratch space for nearestSamples(): the closest sample found so far for each vertex.
  const closestIndex = new Int32Array(GRID * GRID).fill(-1);
  const closestDistance = new Float64Array(GRID * GRID);

  /** For every vertex near a path: the closest sample index and distance to it, as [vertex, { index, distance }]. */
  function nearestSamples(path, radius) {
    const touched = [];
    path.samples.forEach((sample, index) => {
      forEachVertexNear(sample.x, sample.z, radius, (vertex, _x, _z, distance) => {
        if (closestIndex[vertex] < 0) touched.push(vertex);
        else if (distance >= closestDistance[vertex]) return;
        closestIndex[vertex] = index;
        closestDistance[vertex] = distance;
      });
    });
    const nearest = touched.map(vertex => [vertex, { index: closestIndex[vertex], distance: closestDistance[vertex] }]);
    for (const vertex of touched) closestIndex[vertex] = -1;
    return nearest;
  }

  /**
   * Level the ground across a path so the car doesn't lean sideways on it. The profile
   * along it is the ground smoothed over `window` metres either way, and no steeper than
   * `grade`; `banks` widens the sides of deeper cuttings and embankments so they slope gently.
   */
  function levelAlong(
    path,
    flatWidth,
    falloff,
    { window = 14, banks = 0, grade = Infinity, flatEnds = 0, levels } = {},
  ) {
    // Where a long bridge carries it, it runs straight from the ground at one end of the deck to the
    // ground at the other, and the ground under the deck is left as it lies unless it stands higher.
    const decks = SPANS.filter(span => span.path === path).map(span => ({
      first: path.samples.findIndex(p => p.s >= span.from),
      last: path.samples.findLastIndex(p => p.s <= span.to),
    }));
    const straighten = values => {
      for (const { first, last } of decks) {
        for (let i = first + 1; i < last; i++)
          values[i] = lerp(values[first], values[last], (i - first) / (last - first));
      }
      return values;
    };
    const smooth =
      levels ??
      smoothProfile(
        straighten(path.samples.map(p => sampleGrid(p.x, p.z))),
        Math.round(window / path.spacing),
        path.closed,
      );
    const profile = Number.isFinite(grade) ? limitGrade(smooth, path.spacing, grade, path.closed) : smooth;
    // Where it fords a river it dips into the water, and where it crosses one on a bridge it comes
    // down to the valley floor, on ramps no steeper than it may climb.
    const dips = [
      ...FORDS.map(ford => ({ ...ford, flat: ford.river.halfWidth(ford.riverS) + 1 })),
      ...BRIDGES.filter(bridge => bridge.river && bridge.path === path).map(bridge => ({
        ...bridge,
        level: riverLevel(bridge.river, bridge.riverS) + 0.4,
        flat: bridge.length / 2,
      })),
    ];
    for (const dip of dips) {
      if (dip.path !== path) continue;
      const ramp = Number.isFinite(grade) ? grade : 0.15;
      path.samples.forEach(({ s }, i) => {
        const along = path.closed
          ? path.length / 2 - Math.abs(path.wrap(s - dip.s) - path.length / 2)
          : Math.abs(s - dip.s);
        profile[i] = Math.min(profile[i], dip.level + Math.max(0, along - dip.flat) * ramp);
      });
    }
    if (flatEnds) {
      // Level for the first and last few metres, so it meets the roads at its ends square on.
      const last = profile.length - 1;
      const [start, end] = [profile[0], profile[last]];
      path.samples.forEach(({ s }, i) => {
        profile[i] = lerp(start, profile[i], smoothstep(s, flatEnds * 0.4, flatEnds * 1.6));
        profile[i] = lerp(end, profile[i], smoothstep(path.length - s, flatEnds * 0.4, flatEnds * 1.6));
      });
    }
    straighten(profile);
    const reach = s => flatWidth(s) + falloff;
    const maxReach = Math.max(...path.samples.map(p => reach(p.s))) + (banks ? 24 : 0);
    for (const [vertex, { index, distance }] of nearestSamples(path, maxReach)) {
      const s = path.samples[index].s;
      const bank = banks ? Math.min(24, Math.abs(heights[vertex] - profile[index]) * banks) : 0;
      const weight = 1 - smoothstep(distance, flatWidth(s), reach(s) + bank);
      // Under a deck only what stands higher than it is cut away, to a little below it.
      const under = decks.some(({ first, last }) => index > first && index < last);
      const level = under ? Math.min(heights[vertex], profile[index] - 0.2) : profile[index];
      heights[vertex] = lerp(heights[vertex], level, weight);
    }
    return profile;
  }

  /**
   * Tilts the ground across a stretch of a path, rising by `slope` for every metre to the side that
   * is already higher, out to 6 m and easing off by 16, so the path runs along a side slope and the
   * car leans on it. The path's own height is left as it is.
   */
  function tiltAcross(path, { from, to, slope }) {
    const bench = 6;
    const reach = 16;
    const stretch = path.samples.filter(p => p.s >= from && p.s <= to);
    let rise = 0;
    for (const p of stretch)
      rise += sampleGrid(p.x - p.dz * 8, p.z + p.dx * 8) - sampleGrid(p.x + p.dz * 8, p.z - p.dx * 8);
    const uphill = rise >= 0 ? 1 : -1;
    for (const [vertex, { index, distance }] of nearestSamples(path, reach)) {
      const p = path.samples[index];
      const along = smoothstep(p.s, from, from + 10) * (1 - smoothstep(p.s, to - 10, to));
      if (along <= 0) continue;
      const side = (AXIS[vertex % GRID] - p.x) * -p.dz + (AXIS[Math.floor(vertex / GRID)] - p.z) * p.dx;
      heights[vertex] += uphill * slope * clamp(side, -bench, bench) * (1 - smoothstep(distance, bench, reach)) * along;
    }
  }

  // --- Build the height field -------------------------------------------------

  for (let iz = 0; iz < GRID; iz++) {
    for (let ix = 0; ix < GRID; ix++) heights[iz * GRID + ix] = naturalHeight(AXIS[ix], AXIS[iz]);
  }

  function flattenPads(pads) {
    for (const pad of pads) {
      const level = pad.level === 'ground' ? sampleGrid(pad.x, pad.z) : (pad.level ?? naturalHeight(pad.x, pad.z));
      const { box } = pad;
      const [cos, sin] = box ? [Math.cos(box.rotation), Math.sin(box.rotation)] : [];
      /** How far out of the pad's box the point is, in the frame the box is drawn in. */
      const outside = (dx, dz) =>
        Math.hypot(
          Math.max(Math.abs(dx * cos - dz * sin) - box.halfX, 0),
          Math.max(Math.abs(dx * sin + dz * cos) - box.halfZ, 0),
        );
      forEachVertexNear(pad.x, pad.z, pad.radius + pad.falloff, (vertex, x, z, distance) => {
        const beyond = box
          ? smoothstep(outside(x - pad.x, z - pad.z), 0, pad.falloff)
          : smoothstep(distance, pad.radius, pad.radius + pad.falloff);
        heights[vertex] = lerp(heights[vertex], level, 1 - beyond);
      });
    }
  }

  /**
   * The railway bed: an even slope from the halt down to the level crossing, then
   * an even climb, embanked over dips and cut into the hillside up to the tunnel
   * portal. Beyond the portal the hill is left whole.
   */
  function levelRailway() {
    const natural = smoothProfile(
      RAILWAY.samples.map(p => sampleGrid(p.x, p.z)),
      20,
      false,
    );
    const crossing = RAILWAY.samples.findIndex(p => p.s >= LEVEL_CROSSING.s);
    const [start, atCrossing] = [natural[0], natural[crossing]];
    const profile = RAILWAY.samples.map((p, i) =>
      i <= crossing
        ? start + ((atCrossing - start) * p.s) / LEVEL_CROSSING.s
        : atCrossing + (p.s - LEVEL_CROSSING.s) * RAIL_GRADE,
    );
    const last = RAILWAY.samples.length - 1;
    // Wide enough for the halt's platform at the start; deeper cuttings and higher embankments get wider banks.
    const flat = s => (s < 40 ? 8 : 3.2);
    for (const [vertex, { index, distance }] of nearestSamples(RAILWAY, 34)) {
      const p = RAILWAY.samples[index];
      // The cutting runs a few metres past the portal, under its headwall; the hill beyond is left whole.
      const beyond = (AXIS[vertex % GRID] - p.x) * p.dx + (AXIS[Math.floor(vertex / GRID)] - p.z) * p.dz;
      if (index === last && beyond > 9) continue;
      const depth = Math.abs(heights[vertex] - profile[index]);
      const weight = 1 - smoothstep(distance, flat(p.s), flat(p.s) + 5 + depth);
      heights[vertex] = lerp(heights[vertex], profile[index], weight);
    }
    return profile;
  }

  // Each river runs along a valley floor that falls all the way from its source to its mouth:
  // the lie of the land along it, smoothed, never rising again once it has fallen. It lies level
  // where a road crosses it, ford or bridge, and falls a little more steeply either side of that.
  const riverFloors = VALLEY_RIVERS.map(({ path, sites }) => {
    let lowest = Infinity;
    const natural = smoothProfile(
      path.samples.map(p => sampleGrid(p.x, p.z)),
      Math.round(60 / path.spacing),
      false,
    );
    const falling = natural.map(h => (lowest = Math.min(lowest, h)));
    const floor = smoothProfile(falling, Math.round(20 / path.spacing), false);
    for (const site of sites.filter(site => site.kind !== 'pool')) {
      const level = floor[Math.round(site.s / path.spacing)];
      path.samples.forEach(({ s }, i) => {
        floor[i] = lerp(floor[i], level, 1 - smoothstep(Math.abs(s - site.s), 14, 44));
      });
    }
    return floor;
  });

  /** The water surface along each river, a little below its valley floor. */
  const riverWater = riverFloors.map(floor => floor.map(h => h - 0.4));

  /** Water surface height of a river at a distance along it. */
  function riverLevel(river, s) {
    const water = riverWater[RIVERS.indexOf(river)];
    return water[clamp(Math.round(s / river.path.spacing), 0, water.length - 1)];
  }

  /**
   * Where a gravel road or a track crosses a river: `s` along the road, `level` the road's surface
   * in the water. Found where the road comes closest to the river.
   */
  const FORDS = [];
  const GRAVEL_WIDTH = () => GRAVEL_HALF_WIDTH + 1.2;
  const fordable = [
    ...GRAVEL.map(path => ({ path, width: GRAVEL_WIDTH() })),
    ...TRACKS.map(({ path, width = 2 }) => ({ path, width })),
  ];
  function findFords(river) {
    const water = riverWater[RIVERS.indexOf(river)];
    for (const { path, width } of fordable) {
      const n = path.samples.length;
      const apart = path.samples.map(p => (river.path.isNear(p.x, p.z, 3) ? river.path.nearest(p.x, p.z).distance : 9));
      const at = i => apart[path.closed ? (i + n) % n : clamp(i, 0, n - 1)];
      path.samples.forEach((p, i) => {
        if (apart[i] > 2 || apart[i] > at(i - 1) || apart[i] >= at(i + 1) || isBridged(path, p.s)) return;
        const along = river.path.nearest(p.x, p.z).s;
        const level = water[Math.round(along / river.path.spacing)] - FORD_DEPTH;
        FORDS.push({ river, path, width, s: p.s, riverS: along, x: p.x, z: p.z, level });
      });
    }
  }
  /** Levels the floor of a river's valley along it. */
  const levelValley = river =>
    levelAlong(river.path, s => river.halfWidth(s) + river.bank, river.spread, {
      levels: riverFloors[RIVERS.indexOf(river)],
    });
  VALLEY_RIVERS.forEach(findFords);
  VALLEY_RIVERS.forEach(levelValley);

  // The fjord is dug out of the land before any road is laid: deep still water, sheer walls
  // along its sides and a gentle slope round its head that steepens further back to meet the hills.
  // At its far end it opens out into the bay, where the water shelves quickly to its depth and the
  // shore is a gentle beach rising to the flat coast.
  for (const [vertex, { index, distance }] of nearestSamples(FJORD.path, 230)) {
    const { s } = FJORD.path.samples[index];
    const [x, z] = [AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]];
    const halfWidth = FJORD.widthAt(s, x, z);
    const bed = FJORD.level - 0.6;
    const bay = FJORD.bayness(s);
    // The beach takes over from the sheer walls where the land is the Lofoten coast's.
    const coast = 1 - smoothstep(Math.hypot(x - LOFOTEN.x, z - LOFOTEN.z), LOFOTEN.radius - 20, LOFOTEN.radius + 60);
    const slope = lerp(lerp(0.22, 2.4, smoothstep(s, 20, 90)), 0.16, coast);
    // Back from the water the land rises out of the way of the carving: from further off the middle
    // of the fjord, and from further off the water's edge on the coast.
    const wall = lerp(smoothstep(distance, 100, 170) * 70, smoothstep(distance - halfWidth, 20, 60) * 600, coast);
    const offshore = halfWidth - distance;
    const ground =
      distance < halfWidth
        ? bed - FJORD.depth * lerp(1 - (distance / halfWidth) ** 2, smoothstep(offshore, 0, 12), bay)
        : bed + (distance - halfWidth) * slope + wall;
    heights[vertex] = Math.min(heights[vertex], ground);
  }

  levelAlong(CAMP_TRAIL, () => 2.4, 6);
  // The Lofoten coast's roads of packed snow are laid on its flat land, level across and gentle along.
  // The quay's short road is left to the ground raised under it to meet the ramp (see PADS).
  for (const [name, road] of Object.entries(LOFOTEN.roads)) {
    if (name !== 'quay') levelAlong(road, () => 3, 8, { window: 20, grade: 0.08 });
  }
  // Tracks off the gravel roads are laid after the roads, so they leave them where the roads now are.
  const offGravel = ({ path }) => GRAVEL.some(road => road.isNear(path.samples[0].x, path.samples[0].z, 1));
  const levelTrack = track =>
    levelAlong(track.path, () => track.width ?? 2, 8, { grade: track.grade, window: track.window });
  VALLEY_TRACKS.filter(track => !offGravel(track)).forEach(levelTrack);
  const PAVED_WIDTH = () => ROAD_HALF_WIDTH + 1.4;
  const ringLevels = levelAlong(RING_ROAD, PAVED_WIDTH, 10, { window: 30, banks: 1.5, grade: 0.1 });
  // The gravel road round the outlands follows the land a little more closely than the paved ones.
  const GRAVEL_GRADE = { window: 24, banks: 1.2, grade: 0.12 };
  const outerLevels = levelAlong(OUTER_ROAD, GRAVEL_WIDTH, 10, GRAVEL_GRADE);
  const railProfile = levelRailway();
  // The driveways run from their forecourts down to the road; the pads after them level the forecourts.
  for (const { path, halfWidth } of DRIVEWAYS) levelAlong(path, () => halfWidth + 0.6, 6, { grade: 0.12 });
  // Pads come after the side tracks so the tracks run up onto level ground.
  flattenPads(PADS.filter(pad => !pad.land && !pad.laid && !inDesertBox(pad.x, pad.z)));
  // Those laid later then climb evenly from two metres out of their forecourts to the road, cut into the bank behind the pad or raised over it.
  for (const { path, halfWidth, later } of DRIVEWAYS) {
    if (!later) continue;
    const [from, to] = [path.samples[0], path.samples.at(-1)].map(p => sampleGrid(p.x, p.z));
    const levels = path.samples.map(({ s }) => {
      const t = Math.max(0, s - 2) / (path.length - 2);
      return lerp(from, to, lerp(t, smoothstep(t, 0, 1), 0.5));
    });
    levelAlong(path, () => halfWidth + 0.8, 5, { levels, banks: 1 });
  }
  // Behind a yard cut into a hillside the bank is eased back to a slope a car can drive up.
  for (const bank of EASED_BANKS) {
    const level = sampleGrid(bank.x, bank.z);
    forEachVertexNear(bank.x, bank.z, bank.reach, (vertex, _x, _z, distance) => {
      heights[vertex] = Math.min(heights[vertex], level + bank.grade * Math.max(0, distance - bank.radius));
    });
  }

  // The tunnel floor is levelled wider than the bore so no ground pokes inside.
  const trailWidth = s => (isInTunnel(s) ? 9 : ROAD_HALF_WIDTH + 1.4);
  const roadProfile = levelAlong(ROAD, trailWidth, 10);
  // The paved roads up to the ring leave the finished trail and meet the ring on the level,
  // and climb steadily in between, cutting into the hillside or running on low banks. The
  // gravel roads out to the outer road do the same from the ring. The roads they joined are
  // then put back where they were.
  for (const link of LINKS)
    levelAlong(link.path, PAVED_WIDTH, 10, { window: 30, banks: 1.5, grade: link.grade, flatEnds: 10 });
  // The new road being built off the ring does too, and stays gentle all the way to the site.
  levelAlong(ROADWORKS.path, PAVED_WIDTH, 10, { window: 30, banks: 1.5, grade: 0.04, flatEnds: 10 });
  for (const { path } of CONNECTORS) levelAlong(path, GRAVEL_WIDTH, 10, { ...GRAVEL_GRADE, flatEnds: 10 });
  // The rough trail's dry gully is cut before the trail is laid, so the trail dips into it.
  for (const [vertex] of nearestSamples(ROUGH.gully.path, ROUGH.gully.halfWidth)) {
    heights[vertex] -= gullyDepth(AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]);
  }
  VALLEY_TRACKS.filter(track => offGravel(track) && !track.desert).forEach(levelTrack);
  // The washed-out track and the dry stream bed are dug into the ground once their tracks are levelled.
  for (const entry of ROUGH_GROUND.filter(rough => rough.dig)) {
    for (const [vertex] of nearestSamples(entry.path, entry.half + 3)) {
      const { s, side } = entry.path.nearest(AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]);
      heights[vertex] -= entry.dig(s, side);
    }
  }
  tiltAcross(ROUGH.path, ROUGH.lean);
  // The summit beside the trail is levelled off for the lookout once the trail is laid, so as not to
  // pull the trail's cutting about.
  flattenPads([{ ...ROUGH.lookout, level: sampleGrid(ROUGH.lookout.x, ROUGH.lookout.z) }]);
  levelAlong(ROAD, trailWidth, 0.5, { levels: roadProfile });
  levelAlong(RING_ROAD, PAVED_WIDTH, 0.5, { levels: ringLevels });
  levelAlong(OUTER_ROAD, GRAVEL_WIDTH, 0.5, { levels: outerLevels });

  // Ponds lie in shallow bowls dug into the levelled green, their water just below its edge. The
  // oasis is dug with the rest of the desert, last.
  const pondLevels = PONDS.map(({ x, z }) => sampleGrid(x, z) - 0.3);
  function digPond(pond, level) {
    forEachVertexNear(pond.x, pond.z, pond.radius + 3, (vertex, _x, _z, distance) => {
      const bowl = level - 1.1 * (1 - smoothstep(distance, 0, pond.radius)) + Math.max(0, distance - pond.radius) * 0.4;
      heights[vertex] = Math.min(heights[vertex], bowl);
    });
  }
  PONDS.forEach((pond, i) => {
    if (pond !== DESERT.oasis) digPond(pond, pondLevels[i]);
  });

  // --- River channels ------------------------------------------------------------------------

  // Once the river's channel is dug, the road is put back across it. Its surface is taken here,
  // before the digging.
  const roadStretch = (path, width, from, to) => {
    const points = [];
    for (let k = from; k <= to; k += 2) {
      const p = path.at(k);
      // An open road clamps at its ends, so the stretch stops there.
      if (!points.length || Math.hypot(p.x - points.at(-1)[0], p.z - points.at(-1)[1]) > 0.5) points.push([p.x, p.z]);
    }
    const stretch = createPath(points);
    return { stretch, width, levels: stretch.samples.map(p => sampleGrid(p.x, p.z)) };
  };
  const fordStretch = ({ river, riverS, path, s, width }) => {
    const reach = river.halfWidth(riverS) + 8;
    return roadStretch(path, width, s - reach, s + reach);
  };
  const fordCrossings = FORDS.map(fordStretch);
  // Where a bridge carries a road over a river, the road is put back up to the ends of the deck,
  // and on past them, so the banks the channel is cut with don't cut into it: under the deck the
  // channel is left as it is.
  for (const bridge of BRIDGES) {
    if (!bridge.river) continue;
    const width = GRAVEL.includes(bridge.path)
      ? GRAVEL_WIDTH()
      : (TRACKS.find(t => t.path === bridge.path)?.width ?? 2);
    const [near, far] = [bridge.length / 2 - 0.5, bridge.length / 2 + 16];
    fordCrossings.push(
      roadStretch(bridge.path, width, bridge.s - far, bridge.s - near),
      roadStretch(bridge.path, width, bridge.s + near, bridge.s + far),
    );
  }

  // The channel: deepest in the middle, with banks rising gently from the water's edge. Its width
  // and depth change along the river, its banks wander from side to side, and on the inside of
  // the bends the gravel lies in bars just above the water, which narrows the stream there. The
  // banks are cut no further out than the level floor of the river's valley reaches, so in a gorge
  // they leave the walls standing.
  function digChannel(river) {
    const water = riverWater[RIVERS.indexOf(river)];
    const { samples } = river.path;
    // How sharply the river is turning at each sample: positive to the right, so the right bank is
    // the inside of the bend.
    const turning = samples.map((_, i) => {
      const [a, b] = [samples[Math.max(0, i - 12)], samples[Math.min(samples.length - 1, i + 12)]];
      return a.dx * b.dz - a.dz * b.dx;
    });
    for (const [vertex, { index, distance }] of nearestSamples(river.path, river.widest + Math.min(12, river.bank))) {
      const sample = samples[index];
      const [x, z] = [AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]];
      const halfWidth = river.halfWidth(sample.s) * (0.82 + 0.36 * valueNoise(x / 10, z / 10, 71));
      const across = distance / halfWidth;
      const floor = water[index] - 0.05;
      let surface =
        across < 1 ? floor - river.depth(sample.s) * (1 - across * across) : floor + (distance - halfWidth) * 0.35;
      // The bar lies on the inside of a bend, where the current is slow, and comes and goes along it.
      const rightOf = (x - sample.x) * -sample.dz + (z - sample.z) * sample.dx;
      const bar =
        rightOf * turning[index] > 0 && across < 1.3
          ? smoothstep(Math.abs(turning[index]), 0.08, 0.3) *
            smoothstep(valueNoise(sample.s / 26, 3.3, 5), 0.28, 0.55) *
            (1 - river.engineered(sample.s)) *
            smoothstep(across, 0.3, 0.55)
          : 0;
      if (bar > 0) surface = lerp(surface, Math.max(surface, water[index] + 0.1), bar);
      heights[vertex] = Math.min(heights[vertex], surface);
    }
  }
  VALLEY_RIVERS.forEach(digChannel);
  for (const { stretch, width, levels } of fordCrossings) levelAlong(stretch, () => width, 3, { levels });

  /** Height of the trail surface at the bridge, used to dig the creek deep enough. */
  const roadAtBridge = roadProfile[ROAD.samples.findIndex(p => p.s === BRIDGE.s)];

  // The creek bed always runs downhill and stays well below its banks.
  const POOL_DEPTH = 1.1;
  const creekBed = (() => {
    const bank = CREEK.samples.map(p => sampleGrid(p.x, p.z));
    const bridgeS = CREEK.nearest(BRIDGE.x, BRIDGE.z).s;
    // Falls from the pool, a gully deep enough to need the bridge, then the lake.
    const profile = [
      [0, bank[0] - 1.6],
      [bridgeS, roadAtBridge - 3],
      [CREEK.length, LAKE.level - 1.2],
    ];
    let lowest = Infinity;
    return CREEK.samples.map((p, i) => {
      const k = p.s < bridgeS ? 0 : 1;
      const [s0, h0] = profile[k];
      const [s1, h1] = profile[k + 1];
      const bed = Math.min(lerp(h0, h1, (p.s - s0) / (s1 - s0)), bank[i] - 1.5);
      lowest = Math.min(lowest, bed);
      return lowest;
    });
  })();

  for (const [vertex, { index, distance }] of nearestSamples(CREEK, 18)) {
    const bank = creekBed[index] + Math.max(0, distance - CREEK_HALF_WIDTH) * 0.55;
    heights[vertex] = Math.min(heights[vertex], bank);
  }

  const POOL_LEVEL = creekBed[0] + WATER_DEPTH;
  // The pool reaches right under the foot of the cliff, so the falls land in water.
  forEachVertexNear(WATERFALL.x, WATERFALL.z, 30, (vertex, _x, _z, distance) => {
    const bowl = POOL_LEVEL - POOL_DEPTH + Math.max(0, distance - WATERFALL.poolRadius - 0.8) * 1.4;
    heights[vertex] = Math.min(heights[vertex], bowl);
  });

  // The brook runs downhill from the spring, rises to just under the trail at the ford so the
  // water there is shallow, and runs on into the lake. Its banks are gentle where the trail
  // dips through it, and steeper elsewhere.
  const roadAtFord = roadProfile[ROAD.samples.findIndex(p => p.s === FORD.s)];
  const brookBed = (() => {
    const bank = BROOK.samples.map(p => sampleGrid(p.x, p.z));
    const atFord = roadAtFord - 0.5;
    let lowest = Infinity;
    const spring = bank[0] - 0.7;
    return BROOK.samples.map((p, i) => {
      // No steeper than a steady fall from the spring to the ford, and never below the ford.
      const steady = lerp(spring, atFord, Math.min(1, p.s / FORD.brook));
      let bed = Math.max(Math.min(bank[i] - 0.7, steady), atFord);
      if (p.s > FORD.brook) bed = lerp(atFord, LAKE.level - 1, (p.s - FORD.brook) / (BROOK.length - FORD.brook));
      lowest = Math.min(lowest, bed);
      return lowest;
    });
  })();
  for (const [vertex, { index, distance }] of nearestSamples(BROOK, 14)) {
    const sample = BROOK.samples[index];
    const ford = 1 - smoothstep(Math.abs(sample.s - FORD.brook), 3, 8);
    const bank = brookBed[index] + Math.max(0, distance - BROOK_HALF_WIDTH) * lerp(0.45, 0.25, ford);
    heights[vertex] = Math.min(heights[vertex], bank);
    // Where the brook runs across a slope, the low side is banked up a little above the water,
    // except at the ford and where it runs out into the lake.
    const levee = distance > BROOK_HALF_WIDTH + 0.6 && distance < BROOK_HALF_WIDTH + 6 && ford < 0.05;
    if (levee && lakeDistance(sample.x, sample.z) > 1.2)
      heights[vertex] = Math.max(heights[vertex], brookBed[index] + BROOK_DEPTH + 0.12);
  }
  // A small pool where the brook starts, with a rim all round.
  const SPRING_LEVEL = brookBed[0] + BROOK_DEPTH;
  forEachVertexNear(SPRING.x, SPRING.z, SPRING.radius + 8, (vertex, _x, _z, distance) => {
    heights[vertex] = Math.min(heights[vertex], SPRING_LEVEL - 0.6 + Math.max(0, distance - SPRING.radius) * 0.5);
    if (
      distance > SPRING.radius + 0.6 &&
      distance < SPRING.radius + 6 &&
      !BROOK.isNear(AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)], BROOK_HALF_WIDTH + 1)
    )
      heights[vertex] = Math.max(heights[vertex], SPRING_LEVEL + 0.12);
  });

  // The oxbow's water lies just below the lowest ground around it, so it fills the channel dug
  // for it and no more. The channel shelves smoothly down to its deepest along the middle, which
  // keeps the ford's slopes gentle, and its banks rise out of the water, more gently where the
  // track goes down into it and up out again.
  const OXBOW_LEVEL = Math.min(...nearestSamples(OXBOW.path, OXBOW_REACH).map(([vertex]) => heights[vertex])) - 0.05;
  const oxbowTrack = TRACKS.find(track => track.id === 'oxbow').path;
  for (const [vertex, { index, distance }] of nearestSamples(OXBOW.path, OXBOW_REACH + 6)) {
    const { s } = OXBOW.path.samples[index];
    const halfWidth = OXBOW.halfWidth(s);
    const onTrack =
      1 - smoothstep(oxbowTrack.nearest(AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]).distance, 3, 7);
    const bed =
      distance < halfWidth
        ? OXBOW_LEVEL - OXBOW.depth(s) * (0.5 + 0.5 * Math.cos((Math.PI * distance) / halfWidth))
        : OXBOW_LEVEL + (distance - halfWidth) * lerp(0.35, 0.16, onTrack);
    heights[vertex] = Math.min(heights[vertex], bed);
  }

  // --- The desert ----------------------------------------------------------------------------

  // The desert's dunes, its track, its pads and the hollow for its oasis are laid last, in the square
  // round it. The land in the square as it was before is kept, for placing the scenery by (see
  // placementHeight).
  const desertBox = (() => {
    const ix0 = Math.floor(gridCoordinate(DESERT.x - DESERT_REACH));
    const ix1 = Math.ceil(gridCoordinate(DESERT.x + DESERT_REACH));
    const iz0 = Math.floor(gridCoordinate(DESERT.z - DESERT_REACH));
    const iz1 = Math.ceil(gridCoordinate(DESERT.z + DESERT_REACH));
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  // The outer road where it crosses the desert, as it is, to put back once the track has been laid
  // off it and the petrol station beside it.
  const desertRoad = (() => {
    const stretch = createPath(
      OUTER_ROAD.samples
        .filter(p => Math.hypot(p.x - DESERT.x, p.z - DESERT.z) < DESERT_REACH - 20)
        .map(p => [p.x, p.z]),
    );
    return { stretch, levels: stretch.samples.map(p => sampleGrid(p.x, p.z)) };
  })();
  for (let iz = desertBox.iz0; iz <= desertBox.iz1; iz++) {
    for (let ix = desertBox.ix0; ix <= desertBox.ix1; ix++) heights[iz * GRID + ix] += duneHeight(AXIS[ix], AXIS[iz]);
  }
  flattenPads(PADS.filter(pad => inDesertBox(pad.x, pad.z)));
  TRACKS.filter(track => track.desert).forEach(levelTrack);
  const oasis = PONDS.indexOf(DESERT.oasis);
  pondLevels[oasis] = sampleGrid(DESERT.oasis.x, DESERT.oasis.z) - 0.3;
  digPond(DESERT.oasis, pondLevels[oasis]);
  levelAlong(desertRoad.stretch, GRAVEL_WIDTH, 0.5, { levels: desertRoad.levels });

  // --- The lakeland ---------------------------------------------------------------------------

  // The lakeland is laid last of all: its ground, then its beck, its road and its tracks. The land
  // as it was before, wherever the lakeland changes it, is kept for placing the valley's scenery
  // by (see placementHeight).
  const lakelandBox = (() => {
    let [ix0, ix1, iz0, iz1] = [GRID, 0, GRID, 0];
    const reach = LAKELAND.radius + 340;
    const [fromX, toX] = [gridCoordinate(LAKELAND.x - reach), gridCoordinate(LAKELAND.x + reach)].map(Math.round);
    const [fromZ, toZ] = [gridCoordinate(LAKELAND.z - reach), gridCoordinate(LAKELAND.z + reach)].map(Math.round);
    for (let iz = fromZ; iz <= toZ; iz++) {
      for (let ix = fromX; ix <= toX; ix++) {
        if (lakelandHold(AXIS[ix], AXIS[iz]) <= 0) continue;
        [ix0, ix1] = [Math.min(ix0, ix), Math.max(ix1, ix)];
        [iz0, iz1] = [Math.min(iz0, iz), Math.max(iz1, iz)];
      }
    }
    // Its road reaches back into the valley, and the banks it is laid on reach out either side of it.
    for (const { x, z } of LAKELAND.road.samples) {
      [ix0, ix1] = [
        Math.min(ix0, Math.floor(gridCoordinate(x - 60))),
        Math.max(ix1, Math.ceil(gridCoordinate(x + 60))),
      ];
      [iz0, iz1] = [
        Math.min(iz0, Math.floor(gridCoordinate(z - 60))),
        Math.max(iz1, Math.ceil(gridCoordinate(z + 60))),
      ];
    }
    // Out to whole cells of the grid as it was (see legacyLines), which are four of the cells there now.
    [ix0, iz0] = [Math.max(0, ix0 - 4), Math.max(0, iz0 - 4)];
    [ix1, iz1] = [Math.min(GRID - 1, ix1 + 4), Math.min(GRID - 1, iz1 + 4)];
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  for (let iz = lakelandBox.iz0; iz <= lakelandBox.iz1; iz++) {
    for (let ix = lakelandBox.ix0; ix <= lakelandBox.ix1; ix++) {
      const hold = lakelandHold(AXIS[ix], AXIS[iz]);
      if (hold <= 0) continue;
      const i = iz * GRID + ix;
      heights[i] = lerp(heights[i], lakelandHeight(AXIS[ix], AXIS[iz]), hold);
    }
  }
  // The beck runs down the floor of its gorge, which is cut already, and out into the lake.
  const beck = RIVERS.find(river => river.id === 'beck');
  riverFloors[RIVERS.indexOf(beck)] = [...BECK_FLOOR];
  riverWater[RIVERS.indexOf(beck)] = BECK_FLOOR.map(h => h - 0.4);
  findFords(beck);
  // A track that runs beside the beck comes close to it more than once at a crossing: one ford each.
  for (let i = FORDS.length - 1; i > 0; i--) {
    const [ford, earlier] = [FORDS[i], FORDS[i - 1]];
    if (ford.river === beck && earlier.river === beck && earlier.path === ford.path && ford.s - earlier.s < 12)
      FORDS.splice(i, 1);
  }
  levelValley(beck);
  // The outer road where the lakeland's road leaves it, as it is, to put back once that is laid.
  const lakelandJoin = (() => {
    const { s } = OUTER_ROAD.nearest(LAKELAND.road.samples[0].x, LAKELAND.road.samples[0].z);
    return roadStretch(OUTER_ROAD, GRAVEL_WIDTH(), s - 50, s + 50);
  })();
  levelAlong(LAKELAND.road, GRAVEL_WIDTH, 10, { ...GRAVEL_GRADE, flatEnds: 10 });
  const landTracks = TRACKS.filter(track => track.land);
  landTracks.forEach(levelTrack);
  flattenPads(PADS.filter(pad => pad.land));
  levelAlong(lakelandJoin.stretch, GRAVEL_WIDTH, 0.5, { levels: lakelandJoin.levels });
  const beckCrossings = FORDS.filter(ford => ford.river === beck).map(fordStretch);
  digChannel(beck);
  for (const { stretch, width, levels } of beckCrossings) levelAlong(stretch, () => width, 3, { levels });

  // --- The rock town ---------------------------------------------------------------------------

  // The rock town is laid after the lakeland, in the same way: its ground, its becks, its road and
  // its tracks. The land as it was before, wherever the rock town changes it, is kept for placing
  // the valley's scenery by (see placementHeight).
  const rocktownBox = (() => {
    let [ix0, ix1, iz0, iz1] = [GRID, 0, GRID, 0];
    const reach = ROCKTOWN.radius + 350;
    const [fromX, toX] = [gridCoordinate(ROCKTOWN.x - reach), gridCoordinate(ROCKTOWN.x + reach)].map(Math.round);
    const [fromZ, toZ] = [gridCoordinate(ROCKTOWN.z - reach), gridCoordinate(ROCKTOWN.z + reach)].map(Math.round);
    for (let iz = fromZ; iz <= toZ; iz++) {
      for (let ix = fromX; ix <= toX; ix++) {
        if (rocktownHold(AXIS[ix], AXIS[iz]) <= 0) continue;
        [ix0, ix1] = [Math.min(ix0, ix), Math.max(ix1, ix)];
        [iz0, iz1] = [Math.min(iz0, iz), Math.max(iz1, iz)];
      }
    }
    // Its road reaches back into the valley, and the banks it is laid on reach out either side of it.
    for (const { x, z } of ROCKTOWN.road.samples) {
      [ix0, ix1] = [
        Math.min(ix0, Math.floor(gridCoordinate(x - 60))),
        Math.max(ix1, Math.ceil(gridCoordinate(x + 60))),
      ];
      [iz0, iz1] = [
        Math.min(iz0, Math.floor(gridCoordinate(z - 60))),
        Math.max(iz1, Math.ceil(gridCoordinate(z + 60))),
      ];
    }
    // Out to whole cells of the grid as it was (see legacyLines).
    [ix0, iz0] = [Math.max(0, ix0 - 4), Math.max(0, iz0 - 4)];
    [ix1, iz1] = [Math.min(GRID - 1, ix1 + 4), Math.min(GRID - 1, iz1 + 4)];
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  // Inside the land's fence the valley's mountains climb no more steeply from the valley's fence
  // than a car could drive, so where the land's ground eases into them there is no fall off them.
  const winterIndex = RIVERS.indexOf(WINTER_RIVER);
  const fenceLine = (() => {
    const out = new Float32Array(3601);
    for (let k = 0; k <= 3600; k++) {
      const angle = (k / 10) * (Math.PI / 180);
      out[k] = sampleGrid(Math.cos(angle) * VALLEY_RADIUS, Math.sin(angle) * VALLEY_RADIUS);
    }
    return out;
  })();
  for (let iz = rocktownBox.iz0; iz <= rocktownBox.iz1; iz++) {
    for (let ix = rocktownBox.ix0; ix <= rocktownBox.ix1; ix++) {
      const [x, z] = [AXIS[ix], AXIS[iz]];
      const hold = rocktownHold(x, z);
      if (hold <= 0) continue;
      const i = iz * GRID + ix;
      const r = Math.hypot(x, z);
      const meets = r > VALLEY_RADIUS && Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z) < ROCKTOWN.radius + 10;
      const edge = meets ? fenceLine[Math.round(((Math.atan2(z, x) * 180) / Math.PI + 360) * 10) % 3600] : 0;
      if (meets) heights[i] = Math.min(heights[i], edge + 0.3 * (r - VALLEY_RADIUS));
      heights[i] = lerp(heights[i], rocktownHeight(x, z), hold);
      // Where the winter river runs inside the land's fence, the ground comes down to it no more
      // steeply than a car could drive back up.
      const river = meets && closest(WINTER_RIVER.path, WINTER_BOX, x, z, 110);
      if (river) {
        const floor = riverFloors[winterIndex][Math.round(river.s / WINTER_RIVER.path.spacing)];
        const bank = river.distance - WINTER_RIVER.halfWidth(river.s) - 3;
        heights[i] = Math.min(heights[i], floor + 0.6 + 0.4 * Math.max(0, bank));
      }
    }
  }
  // The beck runs down a shallow vale it has worn in the plateau, never rising again, over the
  // edge of the scarp into the pool under the falls, and down the floor of its ravine, which is
  // cut already, out into the lake. Like any river, it lies level where a track fords it.
  const rockBecks = [ROCK_BECK];
  riverFloors[RIVERS.indexOf(ROCK_BECK)] = (() => {
    const { path, sites } = ROCK_BECK;
    const { lip, pool } = ROCKTOWN;
    let lowest = Infinity;
    const vale = smoothProfile(
      path.samples.map(p => sampleGrid(p.x, p.z)),
      Math.round(30 / path.spacing),
      false,
    ).map(h => (lowest = Math.min(lowest, h - 0.9)));
    const top = vale[Math.round(lip / path.spacing)];
    const ravine = p => ravineFloor(ROCK_RAVINE.nearest(p.x, p.z).s);
    const bottom = ravine(path.at(pool));
    const floor = path.samples.map((p, i) =>
      p.s <= lip ? vale[i] : p.s >= pool ? ravine(p) : lerp(top, bottom, (p.s - lip) / (pool - lip)),
    );
    for (const site of sites.filter(site => site.s < lip && site.kind !== 'pool')) {
      const here = floor[Math.round(site.s / path.spacing)];
      path.samples.forEach(({ s }, i) => {
        if (s < lip) floor[i] = lerp(floor[i], here, 1 - smoothstep(Math.abs(s - site.s), 14, 44));
      });
    }
    lowest = Infinity;
    return floor.map(h => (lowest = Math.min(lowest, h)));
  })();
  for (const river of rockBecks) {
    riverWater[RIVERS.indexOf(river)] = riverFloors[RIVERS.indexOf(river)].map(h => h - 0.4);
    const before = FORDS.length;
    findFords(river);
    // A track beside a beck comes close to it more than once at a crossing: one ford each.
    for (let i = FORDS.length - 1; i > before; i--) {
      const [ford, earlier] = [FORDS[i], FORDS[i - 1]];
      if (earlier.river === river && earlier.path === ford.path && ford.s - earlier.s < 12) FORDS.splice(i, 1);
    }
    levelValley(river);
  }
  // The outer road where the rock town's road leaves it, as it is, to put back once that is laid.
  const rocktownJoin = (() => {
    const { s } = OUTER_ROAD.nearest(ROCKTOWN.road.samples[0].x, ROCKTOWN.road.samples[0].z);
    return roadStretch(OUTER_ROAD, GRAVEL_WIDTH(), s - 50, s + 50);
  })();
  /**
   * A way's levels from `target` (one a sample), kept at the `pinned` ones (a map from sample to
   * level) and between them no steeper than `steepest` (a rise a sample) allows of either: each
   * level is clamped into the cones the pins allow, then taken halfway between the highest and the
   * lowest profiles no steeper than that, which leaves the pins as they are.
   */
  const pinnedProfile = (target, pinned, steepest) => {
    const cone = (pick, sign) => {
      const out = target.map((_, i) => pinned.get(i) ?? sign * Infinity);
      for (let i = 1; i < out.length; i++) out[i] = pick(out[i], out[i - 1] + sign * steepest[i]);
      for (let i = out.length - 2; i >= 0; i--) out[i] = pick(out[i], out[i + 1] + sign * steepest[i + 1]);
      return out;
    };
    const [highest, lowest] = [cone(Math.min, 1), cone(Math.max, -1)];
    const held = target.map((h, i) => clamp(h, lowest[i], highest[i]));
    const envelope = (pick, sign) => {
      const out = [...held];
      for (let i = 1; i < out.length; i++) out[i] = pick(out[i], out[i - 1] + sign * steepest[i]);
      for (let i = out.length - 2; i >= 0; i--) out[i] = pick(out[i], out[i + 1] + sign * steepest[i + 1]);
      return out;
    };
    const [upper, lower] = [envelope(Math.min, 1), envelope(Math.max, -1)];
    return upper.map((h, i) => pinned.get(i) ?? (h + lower[i]) / 2);
  };
  /**
   * Levels for a way that ends on a pad: the ground, smoothed over `window` metres, but level with
   * the pad from where the pad begins to ease into the ground round it.
   */
  const ontoPad = ({ path, grade }, pad, window = 8) => {
    const onto = pad.radius + pad.falloff;
    const target = smoothProfile(
      path.samples.map(p => sampleGrid(p.x, p.z)),
      Math.round(window / path.spacing),
      false,
    );
    const level = sampleGrid(pad.x, pad.z);
    const pinned = new Map();
    path.samples.forEach((p, i) => {
      if (p.s > path.length - onto) pinned.set(i, level);
    });
    pinned.set(0, target[0]);
    return pinnedProfile(
      target,
      pinned,
      path.samples.map(() => grade * path.spacing),
    );
  };
  // The square, the lookout and the top of the castle rock are levelled before the road and the
  // tracks to them are laid, so these come up on to them level with them, and again after, to
  // square them off.
  const rocktownPads = PADS.filter(pad => pad.laid === 'rocktown');
  flattenPads(rocktownPads);
  const padAt = ({ x, z }) => rocktownPads.find(pad => Math.hypot(pad.x - x, pad.z - z) < 1);
  levelAlong(ROCKTOWN.road, GRAVEL_WIDTH, 10, {
    banks: GRAVEL_GRADE.banks,
    levels: ontoPad({ path: ROCKTOWN.road, grade: 0.11 }, padAt(ROCKTOWN.square), GRAVEL_GRADE.window),
  });
  for (const track of TRACKS.filter(track => track.laid === 'rocktown' && track !== ROCK_TRAIL)) {
    const end = track.path.samples.at(-1);
    const pad = rocktownPads.find(pad => Math.hypot(pad.x - end.x, pad.z - end.z) < pad.radius);
    if (!pad) levelTrack(track);
    else levelAlong(track.path, () => track.width ?? 2, 8, { levels: ontoPad(track, pad, track.window ?? 14) });
  }
  // Under the first and last few metres of the causeway the bank is made up to just under the
  // deck, so its planks lie on it where it comes off the marsh's edge. (The trestle's ends are as
  // the lakeland's: the bank falls away into the ravine under its first planks.)
  for (const span of SPANS.filter(span => span.laid === 'rocktown' && !span.under)) {
    const { deck, length, width, arch } = span;
    const ends = [deck.samples[0], deck.samples.at(-1)].map(p => sampleGrid(p.x, p.z));
    forEachVertexNear(span.x, span.z, length / 2 + 12, (vertex, x, z) => {
      const { s, side } = deck.nearest(x, z);
      if (Math.abs(side) > width / 2 + 2 || (s > 9 && s < length - 9)) return;
      const t = clamp(s / length, 0, 1);
      const top = lerp(ends[0], ends[1], t) + Math.sin(t * Math.PI) * arch - 0.15;
      heights[vertex] = Math.max(heights[vertex], top - Math.max(0, Math.abs(side) - width / 2) * 0.8);
    });
  }
  // The hard trail follows the ground closely, no steeper than its grade, except at its pitches: a
  // slab climbs its whole rise on its face between a level approach and a level run-out, and a bog
  // lies level along the bottom of its hollow, with gentle straight track either side.
  const trailLevels = (() => {
    const { path, grade } = ROCK_TRAIL;
    const index = s => clamp(Math.round(s / path.spacing), 0, path.samples.length - 1);
    const ground = path.samples.map(p => sampleGrid(p.x, p.z));
    const target = smoothProfile(ground, Math.round(6 / path.spacing), false);
    const pinned = new Map();
    const steepest = path.samples.map(() => grade * path.spacing);
    const mean = (from, to) => {
      let [sum, count] = [0, 0];
      for (let i = index(from); i <= index(to); i++) [sum, count] = [sum + ground[i], count + 1];
      return sum / count;
    };
    for (const pitch of ROCK_PITCHES) {
      const [start, end] = [pitch.from - pitch.lead, pitch.to + pitch.tail];
      if (pitch.kind === 'slab') {
        const rise = Math.abs(pitch.rise);
        const low = pitch.rise > 0 ? mean(start, pitch.from - 2) : mean(pitch.to + 2, end);
        const [atFoot, atTop] = pitch.rise > 0 ? [low, low + rise] : [low + rise, low];
        for (let i = index(start); i <= index(end); i++) {
          const t = clamp((path.samples[i].s - pitch.from) / (pitch.to - pitch.from), 0, 1);
          pinned.set(i, lerp(atFoot, atTop, t));
        }
        Object.assign(pitch, { atFoot, atTop });
      } else {
        let floor = Infinity;
        for (let i = index(pitch.from); i <= index(pitch.to); i++) floor = Math.min(floor, ground[i]);
        for (let i = index(pitch.from); i <= index(pitch.to); i++) pinned.set(i, floor);
        for (let i = index(start); i <= index(end); i++) steepest[i] = 0.08 * path.spacing;
        pitch.floor = floor;
      }
    }
    // Between its pitches it is the ground, but kept within its grade of each pitch, then no steeper
    // than its grade anywhere, which leaves the pitches as they are.
    return pinnedProfile(target, pinned, steepest);
  })();
  levelAlong(ROCK_TRAIL.path, () => ROCK_TRAIL.width ?? 2, 8, { levels: trailLevels });
  // A low bank of peat either side of each bog, so it lies in a hollow even where the heath falls
  // away across the trail.
  for (const pitch of ROCK_PITCHES.filter(p => p.kind === 'bog')) {
    forEachVertexNear(pitch.x, pitch.z, pitch.length + 30, (vertex, x, z) => {
      const { u, v } = besidePitch(pitch, x, z);
      const along = Math.max(0, -u, u - pitch.length);
      const bank =
        smoothstep(Math.abs(v), 5, 9) * (1 - smoothstep(Math.abs(v), 12, 20)) * (1 - smoothstep(along, 2, 10));
      if (bank > 0) heights[vertex] = Math.max(heights[vertex], pitch.floor + 0.9 * bank);
    });
  }
  // The walls of the cutting through the spur stand again where the loop's levelling eased them
  // down, from a little beyond the edge of its floor.
  forEachVertexNear(ROCKTOWN.spur.x, ROCKTOWN.spur.z, ROCKTOWN.spur.through + 30, (vertex, x, z) => {
    const { a, c } = ROCKTOWN.local(x, z);
    if (Math.abs(a - ROCKTOWN.spur.a) < 10.5 || ROCK_TRAIL.path.isNear(x, z, 12)) return;
    heights[vertex] = Math.max(heights[vertex], spurRib(a, c, x, z));
  });
  // The slabs' faces are then laid exactly on the grid's points across the trail's width, so each
  // ramp is one flat face of rock from its foot to its top.
  for (const pitch of ROCK_PITCHES.filter(p => p.kind === 'slab')) {
    forEachVertexNear(pitch.x, pitch.z, pitch.length + 40, (vertex, x, z) => {
      const { u, v } = besidePitch(pitch, x, z);
      if (u < -pitch.lead - 2 || u > pitch.length + pitch.tail + 2 || Math.abs(v) > 14) return;
      const ramp = slabRamp(pitch, x, z);
      const exact = pitch.rise > 0 ? lerp(pitch.atFoot, pitch.atTop, ramp) : lerp(pitch.atTop, pitch.atFoot, ramp);
      heights[vertex] = lerp(heights[vertex], exact, 1 - smoothstep(Math.abs(v), 6, 14));
    });
  }
  flattenPads(rocktownPads);
  levelAlong(rocktownJoin.stretch, GRAVEL_WIDTH, 0.5, { levels: rocktownJoin.levels });
  const rockCrossings = FORDS.filter(ford => rockBecks.includes(ford.river)).map(fordStretch);
  rockBecks.forEach(digChannel);
  for (const { stretch, width, levels } of rockCrossings) levelAlong(stretch, () => width, 3, { levels });

  // --- The foothills ---------------------------------------------------------------------------

  // The foothills are laid after the rock town, in the same way: their ground, their stream, their
  // railway's bed, their roads, their tracks and their sites. The land as it was before, wherever
  // the foothills change it, is kept for placing the valley's scenery by (see placementHeight).
  const foothillsBox = (() => {
    let [ix0, ix1, iz0, iz1] = [GRID, 0, GRID, 0];
    const reach = FOOTHILLS.radius + 350;
    const [fromX, toX] = [gridCoordinate(FOOTHILLS.x - reach), gridCoordinate(FOOTHILLS.x + reach)].map(Math.round);
    const [fromZ, toZ] = [gridCoordinate(FOOTHILLS.z - reach), gridCoordinate(FOOTHILLS.z + reach)].map(Math.round);
    for (let iz = Math.max(0, fromZ); iz <= Math.min(GRID - 1, toZ); iz++) {
      for (let ix = Math.max(0, fromX); ix <= Math.min(GRID - 1, toX); ix++) {
        if (foothillsHold(AXIS[ix], AXIS[iz]) <= 0) continue;
        [ix0, ix1] = [Math.min(ix0, ix), Math.max(ix1, ix)];
        [iz0, iz1] = [Math.min(iz0, iz), Math.max(iz1, iz)];
      }
    }
    // Its road reaches back into the valley, and the banks it is laid on reach out either side of it.
    for (const { x, z } of FOOTHILLS.road.samples) {
      [ix0, ix1] = [
        Math.min(ix0, Math.floor(gridCoordinate(x - 60))),
        Math.max(ix1, Math.ceil(gridCoordinate(x + 60))),
      ];
      [iz0, iz1] = [
        Math.min(iz0, Math.floor(gridCoordinate(z - 60))),
        Math.max(iz1, Math.ceil(gridCoordinate(z + 60))),
      ];
    }
    // Out to whole cells of the grid as it was (see legacyLines).
    [ix0, iz0] = [Math.max(0, ix0 - 4), Math.max(0, iz0 - 4)];
    [ix1, iz1] = [Math.min(GRID - 1, ix1 + 4), Math.min(GRID - 1, iz1 + 4)];
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  for (let iz = foothillsBox.iz0; iz <= foothillsBox.iz1; iz++) {
    for (let ix = foothillsBox.ix0; ix <= foothillsBox.ix1; ix++) {
      const [x, z] = [AXIS[ix], AXIS[iz]];
      const hold = foothillsHold(x, z);
      if (hold <= 0) continue;
      const i = iz * GRID + ix;
      const r = Math.hypot(x, z);
      const meets = r > VALLEY_RADIUS && Math.hypot(x - FOOTHILLS.x, z - FOOTHILLS.z) < FOOTHILLS.radius + 10;
      const edge = meets ? fenceLine[Math.round(((Math.atan2(z, x) * 180) / Math.PI + 360) * 10) % 3600] : 0;
      // Not round the head of the valley's river, where the land holds none of the ground, so the
      // valley's mountains there are not cut down to a cliff.
      const river = meets ? closest(RIVER_HEAD, RIVER_HEAD.box, x, z, 90) : null;
      const cap = river ? smoothstep(river.distance, 34, 90) : 1;
      if (meets) heights[i] = Math.min(heights[i], lerp(heights[i], edge + 0.3 * (r - VALLEY_RADIUS), cap));
      heights[i] = lerp(heights[i], foothillsGround(x, z), hold);
    }
  }
  // The stream runs down the floor of its valley, which is cut already.
  const footStreams = [FOOT_STREAM];
  riverFloors[RIVERS.indexOf(FOOT_STREAM)] = [...FOOT_FLOOR];
  riverWater[RIVERS.indexOf(FOOT_STREAM)] = FOOT_FLOOR.map(h => h - 0.4);
  {
    const before = FORDS.length;
    findFords(FOOT_STREAM);
    for (let i = FORDS.length - 1; i > before; i--) {
      const [ford, earlier] = [FORDS[i], FORDS[i - 1]];
      if (earlier.river === FOOT_STREAM && earlier.path === ford.path && ford.s - earlier.s < 12) FORDS.splice(i, 1);
    }
    levelValley(FOOT_STREAM);
  }
  // The dam stands across the head of the stream's valley, whatever levelling it took.
  {
    const { dam } = FOOTHILLS;
    const middle = FOOTHILLS.spot(dam.a, 0);
    forEachVertexNear(middle.x, middle.z, 100, (vertex, x, z) => {
      const { a, c } = FOOTHILLS.local(x, z);
      heights[vertex] = Math.max(heights[vertex], damHeight(a, c));
    });
  }
  // The outer road where the foothills' road leaves it, as it is, to put back once that is laid.
  const foothillsJoin = (() => {
    const { s } = OUTER_ROAD.nearest(FOOTHILLS.road.samples[0].x, FOOTHILLS.road.samples[0].z);
    return roadStretch(OUTER_ROAD, GRAVEL_WIDTH(), s - 50, s + 50);
  })();
  // The dam as it stands, to put back once the road along its crest is laid.
  const damStands = (() => {
    const { dam } = FOOTHILLS;
    const kept = new Map();
    forEachVertexNear(FOOTHILLS.spot(dam.a, 0).x, FOOTHILLS.spot(dam.a, 0).z, 90, (vertex, x, z) => {
      const { a, c } = FOOTHILLS.local(x, z);
      if (c >= dam.c0 && c <= dam.c1 && Math.abs(a - dam.a) < 24) kept.set(vertex, heights[vertex]);
    });
    return kept;
  })();

  /**
   * Levels for a way from `target` (the ground, smoothed), held at `holds` ({ from, to, level }
   * each, in metres along it) and between them no steeper than `grade`.
   */
  const heldProfile = (path, target, holds, grade, openAt = 0) => {
    // A closed way is opened at `openAt`, which should be held, and closed again after.
    const n = target.length;
    const shift = path.closed ? Math.round(path.wrap(openAt) / path.spacing) % n : 0;
    const turn = values => values.map((_, i) => values[(i + shift) % n]);
    const pinned = new Map();
    for (const { from, to, level } of holds) {
      path.samples.forEach((p, i) => {
        const s = path.closed ? path.wrap(p.s - from) + from : p.s;
        if (s >= from && s <= to) pinned.set((i - shift + n) % n, typeof level === 'function' ? level(s) : level);
      });
    }
    const levels = pinnedProfile(
      turn(target),
      pinned,
      target.map(() => grade * path.spacing),
    );
    return levels.map((_, i) => levels[(i - shift + n) % n]);
  };
  const groundAlong = (path, window) =>
    smoothProfile(
      path.samples.map(p => sampleGrid(p.x, p.z)),
      Math.round(window / path.spacing),
      path.closed,
    );

  // The railway's bed: level along the station, level with the road at each crossing, rising
  // evenly through the cuttings to the tunnels and across the viaduct between them, and elsewhere
  // following the lie of the land, on banks and in cuttings, never steeper than the train can climb.
  const footRail = (() => {
    const { railway, station, crossings, tunnels, railTop } = FOOTHILLS;
    const target = groundAlong(railway, 60);
    const at = s => target[Math.round(railway.wrap(s) / railway.spacing) % target.length];
    let platform = 0;
    for (let s = station.from; s <= station.to; s += 2)
      platform += at(s) / Math.floor((station.to - station.from) / 2 + 1);
    const [from, to] = [tunnels[0].from, tunnels[1].to];
    // The line is closed: it is opened in the middle of the station, which is held level.
    const middle = (station.from + station.to) / 2;
    const holds = [
      { from: station.from - 12, to: station.to + 12, level: platform },
      {
        from: from - 4,
        to: to + 4,
        level: s => lerp(railTop.right, railTop.left, clamp((s - from) / (to - from), 0, 1)),
      },
    ];
    // Each crossing is then held level at the height the line has there, or the station's, near it.
    const first = heldProfile(railway, target, holds, FOOT_RAIL_GRADE, middle);
    const level = s => first[Math.round(railway.wrap(s) / railway.spacing) % first.length];
    const nearStation = s => railway.apart(s, middle) < (station.to - station.from) / 2 + 60;
    const crossingHolds = crossings.map(({ s }) => ({
      from: s - 14,
      to: s + 14,
      level: nearStation(s) ? platform : (level(s - 14) + level(s + 14)) / 2,
    }));
    const profile = heldProfile(railway, target, [...holds, ...crossingHolds], FOOT_RAIL_GRADE, middle);
    return profile;
  })();
  {
    const { railway, station, tunnels } = FOOTHILLS;
    // From just inside the outer portals, through both tunnels and over the viaduct between them,
    // the ground is left as it lies: the hill whole up to the face of each portal. The bed is level
    // out past the fences either side, so whatever drives along it from a crossing stays on level
    // ground; the station's side is levelled wider, for its platform.
    const inside = s => s > tunnels[0].from + 2 && s < tunnels[1].to - 2;
    const atStation = s => s > station.from - 10 && s < station.to + 10;
    for (const [vertex, { index, distance }] of nearestSamples(railway, 40)) {
      const p = railway.samples[index];
      if (inside(p.s)) continue;
      const [x, z] = [AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]];
      const side = (x - p.x) * -p.dz + (z - p.z) * p.dx;
      const flat = atStation(p.s) && Math.sign(side) === station.side ? 10 : 7;
      const depth = Math.abs(heights[vertex] - footRail[index]);
      const weight = 1 - smoothstep(distance, flat, flat + 5 + depth);
      heights[vertex] = lerp(heights[vertex], footRail[index], weight);
    }
  }
  // In front of the portals on the gorge's side the spurs' flanks are cut back from 2 m inside the
  // face, so the viaduct leaves each portal clear of the ground beneath it: a bay 12 m across whose
  // floor rises gently from the gorge's to a short steep step below the portal.
  {
    const { railway, tunnels } = FOOTHILLS;
    const faces = [
      { s: tunnels[0].to, out: 1 },
      { s: tunnels[1].from, out: -1 },
    ].map(face => {
      const p = railway.at(face.s + face.out * 20);
      return { ...face, gorge: sampleGrid(p.x, p.z) };
    });
    for (const [vertex, { index, distance }] of nearestSamples(railway, 10)) {
      const { s } = railway.samples[index];
      for (const face of faces) {
        const past = (s - face.s) * face.out;
        if (past < -2 || past > 20) continue;
        const floor = Math.max(
          footRail[index] - 1.5 - 1.5 * Math.max(0, past),
          face.gorge + 0.15 * (18 - Math.max(0, past)),
        );
        const weight = 1 - smoothstep(distance, 6, 9);
        heights[vertex] = lerp(heights[vertex], Math.min(heights[vertex], floor), weight);
      }
    }
  }
  // The square and the other sites are levelled before the roads and the tracks to them are laid,
  // so these come up on to them level with them, and again after, to square them off.
  const footPads = PADS.filter(pad => pad.laid === 'foothills');
  flattenPads(footPads);
  const square = footPads.find(pad => Math.hypot(pad.x - FOOTHILLS.square.x, pad.z - FOOTHILLS.square.z) < 1);
  const squareLevel = sampleGrid(square.x, square.z);
  const railAt = s => footRail[Math.round(FOOTHILLS.railway.wrap(s) / FOOTHILLS.railway.spacing) % footRail.length];
  // The levels the road in and the street are laid at, for the sites beside them.
  const roadLevels = new Map();
  // Each crossing is level with the line for 25 m either side of it along the road.
  const crossingHolds = id =>
    FOOTHILLS.crossings
      .filter(crossing => crossing.road === id)
      .map(({ s, roadS }) => ({ from: roadS - 25, to: roadS + 25, level: railAt(s) }));
  {
    const { road, street, loop, dam } = FOOTHILLS;
    const onto = square.radius + square.falloff;
    // The road in, from the outer road over the pass, across the line and on to the square.
    roadLevels.set(
      road,
      levelAlong(road, GRAVEL_WIDTH, 10, {
        banks: GRAVEL_GRADE.banks,
        levels: heldProfile(
          road,
          groundAlong(road, GRAVEL_GRADE.window),
          [
            { from: 0, to: 0, level: sampleGrid(road.samples[0].x, road.samples[0].z) },
            ...crossingHolds('foot-road'),
            { from: road.length - onto, to: road.length, level: squareLevel },
          ],
          0.1,
        ),
      }),
    );
    // The village street, paved, from the square to where the road round the basin begins.
    const streetLevels = levelAlong(street, PAVED_WIDTH, 10, {
      banks: 1.5,
      levels: heldProfile(street, groundAlong(street, 30), [{ from: 0, to: onto, level: squareLevel }], 0.08),
    });
    // The road round the basin: on from the street, level across the crossings and along the
    // dam's crest, and back down to the square.
    const crest = (() => {
      const ends = [dam.from, dam.to].map(p => loop.nearest(p.x, p.z).s).sort((p, q) => p - q);
      return { from: ends[0] - 2, to: ends[1] + 2, level: FOOTHILLS.crest };
    })();
    levelAlong(loop, GRAVEL_WIDTH, 10, {
      banks: GRAVEL_GRADE.banks,
      levels: heldProfile(
        loop,
        groundAlong(loop, GRAVEL_GRADE.window),
        [
          { from: 0, to: 6, level: streetLevels.at(-1) },
          ...crossingHolds('foot-loop'),
          crest,
          { from: loop.length - onto, to: loop.length, level: squareLevel },
        ],
        0.11,
      ),
    });
    roadLevels.set(street, streetLevels);
  }
  // The tracks: up to the lookout, round the ponds, to the mill and through the stream, up to the
  // chateau, into the quarry and up its ramp, and along the old line on its low bank and through
  // its cutting.
  const oldCutting = (() => {
    const kept = new Map();
    forEachVertexNear(OLD_CUT.x, OLD_CUT.z, OLD_CUT.length / 2 + 30, vertex => {
      kept.set(vertex, heights[vertex]);
    });
    return kept;
  })();
  for (const track of TRACKS.filter(track => track.laid === 'foothills')) {
    const { path, grade } = track;
    const width = () => track.width ?? 2;
    const end = path.samples.at(-1);
    const pad = footPads.find(pad => Math.hypot(pad.x - end.x, pad.z - end.z) < pad.radius);
    if (track.id === 'foot-quarry') {
      // Down from the road to the yard no steeper than its grade, then up the ramp and on to the
      // upper terrace as they lie.
      const quarryAt = s => {
        const { a, c } = FOOTHILLS.local(path.at(s).x, path.at(s).z);
        const { u, v } = quarryFrame(a, c);
        return quarryLevel(u, v);
      };
      const into = path.samples.find(p => quarryAt(p.s) !== null).s;
      const levels = heldProfile(
        path,
        groundAlong(path, 8),
        [
          { from: 0, to: 0, level: sampleGrid(path.samples[0].x, path.samples[0].z) },
          { from: into, to: path.length, level: quarryAt },
        ],
        grade,
      );
      levelAlong(path, width, 4, { levels });
    } else if (track.id === 'foot-old-line') {
      // A metre up on its own bank, but level through the cutting, which it is cut through.
      const ground = path.samples.map(p => {
        const { a, c } = FOOTHILLS.local(p.x, p.z);
        return sampleGrid(p.x, p.z) - oldRib(a, c, p.x, p.z);
      });
      const bank = path.samples.map(
        ({ s }) => 0.9 * smoothstep(s, 15, 40) * (1 - smoothstep(s, path.length - 40, path.length - 15)),
      );
      const target = smoothProfile(ground, Math.round(30 / path.spacing), false).map((h, i) => h + bank[i]);
      const quarryAt = s => {
        const { a, c } = FOOTHILLS.local(path.at(s).x, path.at(s).z);
        const { u, v } = quarryFrame(a, c);
        return quarryLevel(u, v);
      };
      const into = path.samples.find(p => quarryAt(p.s) !== null)?.s ?? path.length;
      // Through the cutting at one level, the lie of the land's there on average.
      const cut = {
        from: FOOTHILLS.oldTunnel.s - OLD_CUT.length / 2 - 2,
        to: FOOTHILLS.oldTunnel.s + OLD_CUT.length / 2 + 2,
      };
      const inCut = path.samples.flatMap((p, k) => (p.s >= cut.from && p.s <= cut.to ? [target[k]] : []));
      const levels = heldProfile(
        path,
        target,
        [
          { from: 0, to: 0, level: ground[0] },
          { ...cut, level: inCut.reduce((sum, h) => sum + h, 0) / inCut.length },
          { from: into, to: path.length, level: s => quarryAt(s) ?? ground.at(-1) },
        ],
        grade,
      );
      levelAlong(path, s => (Math.abs(s - FOOTHILLS.oldTunnel.s) < OLD_CUT.length / 2 + 10 ? 6.5 : width()), 5, {
        levels,
      });
    } else if (pad) {
      levelAlong(path, width, track.falloff ?? 8, { levels: ontoPad(track, pad, track.window ?? 14) });
    } else {
      levelAlong(path, width, track.falloff ?? 8, { grade, window: track.window });
    }
  }
  // The walls of the old line's cutting stand again where its levelling eased them down.
  for (const [vertex, height] of oldCutting) {
    const [x, z] = [AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]];
    const { s, distance } = FOOTHILLS.oldLine.nearest(x, z);
    if (Math.abs(s - FOOTHILLS.oldTunnel.s) < OLD_CUT.length / 2 + 4 && distance > 9)
      heights[vertex] = Math.max(heights[vertex], height);
  }
  // The dam stands again as it was, its crest level with the road along it.
  for (const [vertex, height] of damStands) heights[vertex] = height;
  // A site beside the road in or the street, which reaches to its edge, is level with it.
  flattenPads(
    footPads.map(pad => {
      for (const [path, levels] of roadLevels) {
        const { s, distance } = path.nearest(pad.x, pad.z);
        if (distance < pad.radius + 4) return { ...pad, level: levels[Math.round(s / path.spacing)] };
      }
      return pad;
    }),
  );
  // The fish ponds, each in a bowl of its own a metre below the one above it, with grassy banks
  // between them.
  // Their banks stop short of the line and of the ways beside them, which keep their levels.
  for (const pond of FOOTHILLS.ponds) {
    const middle = FOOTHILLS.spot(pond.a, pond.c);
    forEachVertexNear(middle.x, middle.z, pond.along + 14, (vertex, x, z) => {
      const { a, c } = FOOTHILLS.local(x, z);
      const out = FOOTHILLS.ovalOut(a, c, pond);
      const bowl = out < 0 ? pond.level - Math.min(1.4, 0.25 + 0.14 * -out) : pond.level + 0.3 + 0.35 * out;
      if (bowl >= heights[vertex]) return;
      const kept =
        out < 0
          ? 0
          : Math.max(
              1 - smoothstep(FOOTHILLS.railway.nearest(x, z).distance, 9, 15),
              1 - smoothstep(FOOTHILLS.tracks.ponds.nearest(x, z).distance, 3, 6),
              1 - smoothstep(FOOTHILLS.loop.nearest(x, z).distance, 6, 10),
            );
      heights[vertex] = lerp(bowl, heights[vertex], kept);
    });
  }
  levelAlong(foothillsJoin.stretch, GRAVEL_WIDTH, 0.5, { levels: foothillsJoin.levels });
  const footCrossings = FORDS.filter(ford => footStreams.includes(ford.river)).map(fordStretch);
  footStreams.forEach(digChannel);
  for (const { stretch, width, levels } of footCrossings) levelAlong(stretch, () => width, 3, { levels });
  // The stream's channel begins at the dam's foot; its banks are not let into the dam's crest.
  for (const [vertex, height] of damStands) {
    const [x, z] = [AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]];
    if (Math.abs(FOOTHILLS.local(x, z).a - FOOTHILLS.dam.a) <= FOOTHILLS.dam.flat / 2 + 3) heights[vertex] = height;
  }
  // The mill's race: a channel with steep sides, its water level with the stream's beside it.
  {
    const { path, halfWidth, depth } = FOOTHILLS.race;
    const water = path.samples.map(p => footFloor(FOOT_STREAM.path.nearest(p.x, p.z).s) - 0.4);
    for (const [vertex, { index, distance }] of nearestSamples(path, halfWidth + 8)) {
      const bed = water[index] - depth * (1 - (Math.min(distance, halfWidth) / halfWidth) ** 4);
      const bank = water[index] + 0.25 + Math.max(0, distance - halfWidth) * 0.9;
      heights[vertex] = Math.min(heights[vertex], distance < halfWidth ? bed : bank);
    }
  }
  // The quarry's yard, floor, ramp and upper terrace lie level again, wherever a road or a track
  // eased them.
  {
    const { quarry } = FOOTHILLS;
    const middle = FOOTHILLS.spot(...quarry.point(20, 0));
    forEachVertexNear(middle.x, middle.z, 110, (vertex, x, z) => {
      const { a, c } = FOOTHILLS.local(x, z);
      const { u, v } = quarryFrame(a, c);
      const level = quarryLevel(u, v);
      if (level !== null) heights[vertex] = level;
    });
  }
  // The bed of the line is laid again where a track or a site came near enough to touch it.
  {
    const { railway, tunnels } = FOOTHILLS;
    const inside = s => s > tunnels[0].from + 2 && s < tunnels[1].to - 2;
    for (const [vertex, { index, distance }] of nearestSamples(railway, 9)) {
      if (inside(railway.samples[index].s)) continue;
      heights[vertex] = lerp(heights[vertex], footRail[index], 1 - smoothstep(distance, 7, 9));
    }
  }

  // --- The mountains ---------------------------------------------------------------------------

  // The mountains are laid after the foothills, in the same way: their ground, their road up its
  // climb, their tracks and their sites. The land as it was before, wherever the mountains change
  // it, is kept for placing the valley's scenery by (see placementHeight).
  const M = MOUNTAINS;
  const mountainsBox = (() => {
    let [ix0, ix1, iz0, iz1] = [GRID, 0, GRID, 0];
    const [fromX, toX] = [gridCoordinate(-900), gridCoordinate(650)].map(Math.round);
    const [fromZ, toZ] = [gridCoordinate(-1800), gridCoordinate(-960)].map(Math.round);
    for (let iz = Math.max(0, fromZ); iz <= Math.min(GRID - 1, toZ); iz++) {
      for (let ix = Math.max(0, fromX); ix <= Math.min(GRID - 1, toX); ix++) {
        if (mountainsHold(AXIS[ix], AXIS[iz]) <= 0) continue;
        [ix0, ix1] = [Math.min(ix0, ix), Math.max(ix1, ix)];
        [iz0, iz1] = [Math.min(iz0, iz), Math.max(iz1, iz)];
      }
    }
    // Its road reaches back into the valley, and the banks it is laid on reach out either side of it.
    for (const { x, z } of M.road.samples) {
      [ix0, ix1] = [
        Math.min(ix0, Math.floor(gridCoordinate(x - 60))),
        Math.max(ix1, Math.ceil(gridCoordinate(x + 60))),
      ];
      [iz0, iz1] = [
        Math.min(iz0, Math.floor(gridCoordinate(z - 60))),
        Math.max(iz1, Math.ceil(gridCoordinate(z + 60))),
      ];
    }
    // Out to whole cells of the grid as it was (see legacyLines).
    [ix0, iz0] = [Math.max(0, ix0 - 4), Math.max(0, iz0 - 4)];
    [ix1, iz1] = [Math.min(GRID - 1, ix1 + 4), Math.min(GRID - 1, iz1 + 4)];
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  for (let iz = mountainsBox.iz0; iz <= mountainsBox.iz1; iz++) {
    for (let ix = mountainsBox.ix0; ix <= mountainsBox.ix1; ix++) {
      const [x, z] = [AXIS[ix], AXIS[iz]];
      const hold = mountainsHold(x, z);
      if (hold > 0) heights[iz * GRID + ix] = lerp(heights[iz * GRID + ix], mountainsGround(x, z), hold);
    }
  }
  // The outer road where the mountains' road leaves it, as it is, to put back once that is laid.
  const mountainsJoin = (() => {
    const { s } = OUTER_ROAD.nearest(M.road.samples[0].x, M.road.samples[0].z);
    return roadStretch(OUTER_ROAD, GRAVEL_WIDTH(), s - 50, s + 50);
  })();
  // The sites are levelled before the road and the tracks to them are laid, so these come up on to
  // them level with them, and again after, to square them off.
  const mtnPads = PADS.filter(pad => pad.laid === 'mountains');
  flattenPads(mtnPads);
  const padNear = ({ x, z }) => mtnPads.find(pad => Math.hypot(pad.x - x, pad.z - z) < pad.radius);
  const levelOn = ({ x, z }) => sampleGrid(x, z);
  // The road: up through the neck to the floor of the hanging valley, up the climb at the levels its
  // head was laid to, through the pass and on to the hut. Along the climb it is levelled wide enough
  // for its walls of snow to stand level with it.
  const mtnRoad = (() => {
    const { road, climb, pass, hut } = M;
    const onto = 25 + 10;
    const levels = heldProfile(
      road,
      groundAlong(road, GRAVEL_GRADE.window),
      [
        { from: 0, to: 0, level: levelOn(road.samples[0]) },
        { from: climb.from, to: pass.s, level: mtnClimbLevel },
        { from: road.length - onto, to: road.length, level: levelOn(hut) },
      ],
      0.12,
    );
    const width = s => (s > climb.from - 12 && s < pass.s + 12 ? 7.4 : GRAVEL_WIDTH());
    return levelAlong(road, width, 8, { banks: GRAVEL_GRADE.banks, levels });
  })();
  // The lay-by beside the climb, levelled a little below the road.
  {
    const { road, layBy } = M;
    for (const [vertex, { index }] of nearestSamples(road, layBy.depth + 12)) {
      const p = road.samples[index];
      if (p.s < layBy.from - 10 || p.s > layBy.to + 10) continue;
      const [x, z] = [AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]];
      const side = ((x - p.x) * -p.dz + (z - p.z) * p.dx) * layBy.side;
      const reach = GRAVEL_HALF_WIDTH + layBy.reach(p.s) + 3;
      if (side < GRAVEL_HALF_WIDTH || reach <= GRAVEL_HALF_WIDTH + 0.5) continue;
      const weight = 1 - smoothstep(side, reach, reach + 4);
      heights[vertex] = lerp(heights[vertex], mtnRoad[index] - 0.35 * smoothstep(side, 4.4, 7), weight);
    }
  }
  /** How far (x, z) is outside the mines' yard. */
  const offYard = (x, z) => {
    const { mineYard } = M;
    const [cos, sin] = [Math.cos(mineYard.rotation), Math.sin(mineYard.rotation)];
    const [dx, dz] = [x - mineYard.x, z - mineYard.z];
    const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos];
    return Math.hypot(Math.max(0, Math.abs(lx) - mineYard.halfX), Math.max(0, Math.abs(lz) - mineYard.halfZ));
  };
  /** The summit's top, level, a grid point wider than it is so it is level right out to its edge. */
  const levelSummit = () => {
    const { summit } = M;
    forEachVertexNear(summit.x, summit.z, summit.radius + 9, (vertex, _x, _z, distance) => {
      heights[vertex] = lerp(summit.top, heights[vertex], smoothstep(distance, summit.radius + 4.5, summit.radius + 9));
    });
  };
  // The level places, before the tracks come on to them: the mines' yard, and the way through the
  // ridge from portal to portal, with the hall in the middle, at the mine's floor; the summit's top;
  // and the lake's ice.
  {
    const { mine, mineYard, lake, offLake, local } = M;
    forEachVertexNear(mineYard.x, mineYard.z, 60, (vertex, x, z) => {
      heights[vertex] = lerp(mine.floor, heights[vertex], smoothstep(offYard(x, z), 4.5, 15));
    });
    const [from, to] = MTN_MINE.through;
    for (const [vertex, { index, distance }] of nearestSamples(MTN_MINE.path, 14)) {
      const { s } = MTN_MINE.path.samples[index];
      if (s < from - 4 || s > to + 4) continue;
      heights[vertex] = lerp(mine.floor, heights[vertex], smoothstep(distance, 10.5, 12.5));
    }
    // Each a grid point wider than it is, so the ground is level right out to its edge; the hall's
    // two grid points wider, for the grotto and the train's galleries that open off it.
    forEachVertexNear(mine.hall.x, mine.hall.z, mine.hall.radius + 12.5, (vertex, _x, _z, distance) => {
      heights[vertex] = lerp(
        mine.floor,
        heights[vertex],
        smoothstep(distance, mine.hall.radius + 10, mine.hall.radius + 12.5),
      );
    });
    levelSummit();
    forEachVertexNear(lake.x, lake.z, lake.along + 4, (vertex, x, z) => {
      const { a, c } = local(x, z);
      if (offLake(a, c) <= 0.5) heights[vertex] = lake.level;
    });
  }
  // The tracks, the summit's first, as the others leave it: each held level with whatever it leaves
  // and with the site it ends on, and between no steeper than its grade.
  const mtnTracks = TRACKS.filter(track => track.laid === 'mountains');
  const mtnLevels = new Map();
  const order = ['mtn-summit', 'mtn-lookout', 'mtn-cirque', 'mtn-mine', 'mtn-trail'];
  mtnTracks.sort((p, q) => order.indexOf(p.id) - order.indexOf(q.id));
  // The road where a track leaves it, as it is, to put back once the tracks are laid.
  const mtnJoins = mtnTracks
    .filter(track => M.road.nearest(track.path.samples[0].x, track.path.samples[0].z).distance < 6)
    .map(({ path }) => {
      const { s } = M.road.nearest(path.samples[0].x, path.samples[0].z);
      return roadStretch(M.road, 7.4, s - 60, s + 60);
    });
  /**
   * The levels of the road or the summit's track beside a way that leaves it at (x, z), as a
   * function of how far along the way, or the ground's there if it leaves neither.
   */
  const leaving = (path, { x, z }) => {
    const from = [
      { path: M.road, levels: mtnRoad },
      { path: M.tracks.summit, levels: mtnLevels.get('mtn-summit') },
    ].find(way => way.levels && way.path.nearest(x, z).distance < 6);
    if (!from) return levelOn({ x, z });
    return s => {
      const p = path.at(s);
      return from.levels[Math.round(from.path.nearest(p.x, p.z).s / from.path.spacing)];
    };
  };
  for (const track of mtnTracks) {
    const { path, grade } = track;
    const width = () => track.width ?? 3;
    const [first, last] = [path.samples[0], path.samples.at(-1)];
    // Off a site it starts level with it, and off another way level with that beside it at first.
    // Across a site, and the ground eased into it, it is level with the site, so that the site
    // levelled again afterwards doesn't leave a step in it.
    const holds = padNear(first) ? [] : [{ from: 0, to: 10, level: leaving(path, first) }];
    for (const pad of mtnPads) {
      let run = null;
      for (const p of path.samples) {
        if (Math.hypot(p.x - pad.x, p.z - pad.z) < pad.radius + pad.falloff) {
          run ??= { from: p.s - 1, level: levelOn(pad) };
          run.to = p.s + 1;
        } else if (run) {
          holds.push(run);
          run = null;
        }
      }
      if (run) holds.push(run);
    }
    if (track.id === 'mtn-summit') {
      // Level with the summit's top from where the top is levelled out to.
      const { summit } = M;
      const below = path.samples.findLastIndex(p => Math.hypot(p.x - summit.x, p.z - summit.z) > summit.radius + 9);
      holds.push({ from: path.samples[below + 1]?.s ?? path.length - 6, to: path.length, level: summit.top });
    } else if (track.id === 'mtn-cirque') {
      // Round the lake back to where it came down to it, level with it there.
      const loop = M.cirqueLoop;
      const level = levelOn(path.at(loop));
      holds.push({ from: loop - 2, to: loop + 2, level });
      holds.push({ from: path.length - 2, to: path.length, level });
    } else if (track.id === 'mtn-mine') {
      const { mine } = M;
      const at = p => path.nearest(p.x, p.z).s;
      // Level with the yard from a few metres short of it, so it doesn't climb across the yard's corner.
      const near = path.samples.find(p => offYard(p.x, p.z) < 8);
      holds.push({ from: near.s, to: at(M.spot(mine.portals[1].a + 20, mine.portals[1].c)), level: mine.floor });
    } else if (track.id === 'mtn-trail') {
      // Level with the yard from well short of it, so it doesn't lift the yard's edge.
      const near = path.samples.find(p => offYard(p.x, p.z) < 16);
      holds.push({ from: near.s, to: path.length, level: M.mine.floor });
    }
    const levels = heldProfile(path, groundAlong(path, track.window ?? 12), holds, grade);
    mtnLevels.set(track.id, levelAlong(path, width, track.falloff ?? 8, { banks: 1, levels }));
  }
  // The summit's track is laid again over the ends of those that leave it, so it climbs evenly past
  // them, and the road is put back where they leave it.
  const trunk = mtnTracks.find(track => track.id === 'mtn-summit');
  levelAlong(trunk.path, () => trunk.width ?? 3, trunk.falloff ?? 8, { levels: mtnLevels.get('mtn-summit') });
  for (const { stretch, width, levels } of mtnJoins) {
    // Narrowing to nothing at its ends, so it meets the road beyond them without a step.
    const narrowing = s => width * Math.min(1, s / 20, (stretch.length - s) / 20);
    levelAlong(stretch, narrowing, 0.5, { levels });
  }
  // A site beside a way, which reaches to its edge, is level with it, as is the summit's top,
  // where its track comes up on to it.
  flattenPads(mtnPads);
  levelSummit();
  levelAlong(mountainsJoin.stretch, GRAVEL_WIDTH, 0.5, { levels: mountainsJoin.levels });

  // --- The forest ------------------------------------------------------------------------------

  // The forest is laid after the foothills, in the same way: its ground, its river and brook, its
  // road, its tracks and its sites, and last the canal's channel, the lake's bed and the pools on
  // the bog. The land as it was before, wherever the forest changes it, is kept for placing the
  // valley's scenery by (see placementHeight).
  const forestBox = (() => {
    let [ix0, ix1, iz0, iz1] = [GRID, 0, GRID, 0];
    const reach = [FOREST.half[0] + 240, FOREST.half[1] + 240];
    const [fromX, toX] = [gridCoordinate(FOREST.x - reach[0]), gridCoordinate(FOREST.x + reach[0])].map(Math.round);
    const [fromZ, toZ] = [gridCoordinate(FOREST.z - reach[1]), gridCoordinate(FOREST.z + reach[1])].map(Math.round);
    for (let iz = Math.max(0, fromZ); iz <= Math.min(GRID - 1, toZ); iz++) {
      for (let ix = Math.max(0, fromX); ix <= Math.min(GRID - 1, toX); ix++) {
        if (forestHold(AXIS[ix], AXIS[iz]) <= 0) continue;
        [ix0, ix1] = [Math.min(ix0, ix), Math.max(ix1, ix)];
        [iz0, iz1] = [Math.min(iz0, iz), Math.max(iz1, iz)];
      }
    }
    // Its road reaches back into the valley, and the banks it is laid on reach out either side of it.
    for (const { x, z } of FOREST.road.samples) {
      [ix0, ix1] = [
        Math.min(ix0, Math.floor(gridCoordinate(x - 60))),
        Math.max(ix1, Math.ceil(gridCoordinate(x + 60))),
      ];
      [iz0, iz1] = [
        Math.min(iz0, Math.floor(gridCoordinate(z - 60))),
        Math.max(iz1, Math.ceil(gridCoordinate(z + 60))),
      ];
    }
    [ix0, iz0] = [Math.max(0, ix0 - 4), Math.max(0, iz0 - 4)];
    [ix1, iz1] = [Math.min(GRID - 1, ix1 + 4), Math.min(GRID - 1, iz1 + 4)];
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  for (let iz = forestBox.iz0; iz <= forestBox.iz1; iz++) {
    for (let ix = forestBox.ix0; ix <= forestBox.ix1; ix++) {
      const [x, z] = [AXIS[ix], AXIS[iz]];
      const hold = forestHold(x, z);
      if (hold > 0) heights[iz * GRID + ix] = lerp(heights[iz * GRID + ix], forestGround(x, z), hold);
    }
  }
  // The river and the brook run down the floors of their valleys, which are cut already.
  const forestStreams = [FOREST_RIVER, FOREST_BROOK];
  riverFloors[RIVERS.indexOf(FOREST_RIVER)] = FOREST_WATER.map(h => h + 0.4);
  riverWater[RIVERS.indexOf(FOREST_RIVER)] = [...FOREST_WATER];
  riverFloors[RIVERS.indexOf(FOREST_BROOK)] = [...FOREST_BROOK_FLOOR];
  riverWater[RIVERS.indexOf(FOREST_BROOK)] = FOREST_BROOK_FLOOR.map(h => h - 0.4);
  for (const river of forestStreams) {
    const before = FORDS.length;
    findFords(river);
    for (let i = FORDS.length - 1; i > before; i--) {
      const [ford, earlier] = [FORDS[i], FORDS[i - 1]];
      if (earlier.river === river && earlier.path === ford.path && ford.s - earlier.s < 12) FORDS.splice(i, 1);
    }
    levelValley(river);
  }
  // The forest river's fords are shallower than most, but for the last down the gorge, which is as
  // deep as a ford may be (see FOREST.deepFord).
  {
    const { deepFord } = FOREST;
    for (const ford of FORDS) {
      if (ford.river !== FOREST_RIVER) continue;
      const deep = Math.hypot(ford.x - deepFord.x, ford.z - deepFord.z) < 20;
      ford.level = riverLevel(FOREST_RIVER, ford.riverS) - (deep ? deepFord.depth : deepFord.shallow);
    }
  }
  // The village's houses by where the forest's road leaves the outer road, as they stand, to put
  // back once that is laid, easing off short of the outer road.
  const villageHeld = PADS.filter(pad => !pad.land && !pad.laid && FOREST.road.isNear(pad.x, pad.z, 40)).map(pad => ({
    ...pad,
    falloff: 3,
    level: sampleGrid(pad.x, pad.z),
  }));
  // The outer road where the forest's road leaves it, as it is, to put back once that is laid.
  const forestJoin = (() => {
    const { s } = OUTER_ROAD.nearest(FOREST.road.samples[0].x, FOREST.road.samples[0].z);
    return roadStretch(OUTER_ROAD, GRAVEL_WIDTH(), s - 50, s + 50);
  })();
  // The yard, the tower's yard and the turning place by the canal's pool are levelled before the
  // ways to them are laid, and again after, to square them off.
  const forestPads = PADS.filter(pad => pad.laid === 'forest');
  flattenPads(forestPads);
  const padLevel = pad => sampleGrid(pad.x, pad.z);
  const [yardPad, towerPad, turningPad] = [FOREST.lodge, FOREST.tower, FOREST.turning].map(place =>
    forestPads.find(pad => Math.hypot(pad.x - place.x, pad.z - place.z) < 1),
  );
  const yardLevel = padLevel(yardPad);
  {
    const { road, loop } = FOREST;
    const onto = yardPad.radius + yardPad.falloff;
    // The road in, from the outer road across the valley's floor and through the gap to the yard.
    levelAlong(road, GRAVEL_WIDTH, 10, {
      banks: GRAVEL_GRADE.banks,
      levels: heldProfile(
        road,
        groundAlong(road, GRAVEL_GRADE.window),
        [
          { from: 0, to: 0, level: sampleGrid(road.samples[0].x, road.samples[0].z) },
          { from: road.length - onto, to: road.length, level: yardLevel },
        ],
        0.1,
      ),
    });
    // The easy track round the north of the land, out of the yard and back into it.
    levelAlong(loop, () => 3.2, 8, {
      banks: 1,
      levels: heldProfile(
        loop,
        groundAlong(loop, 20),
        [
          { from: 0, to: onto - 6, level: yardLevel },
          { from: loop.length - onto + 6, to: loop.length, level: yardLevel },
        ],
        0.1,
      ),
    });
  }
  // The tracks: round the bog, up past the tower, the hard trail, down the gorge and along the
  // canal, each laid after those it leaves or meets, so it meets them as they now are. Where one
  // leaves another, that one is put back as it was once all are laid, so it doesn't lean.
  const forestJunctions = [];
  {
    const track = id => TRACKS.find(t => t.id === id);
    const meets = (id, onto) => {
      const { path, width } = track(onto);
      for (const end of [0, track(id).path.length]) {
        const p = track(id).path.at(end);
        const near = path.nearest(p.x, p.z);
        if (near.distance < 1) forestJunctions.push(roadStretch(path, width + 1, near.s - 16, near.s + 16));
      }
    };
    for (const id of ['forest-bog', 'forest-tower', 'forest-gorge', 'forest-towpath']) meets(id, 'forest-loop');
    // Each end lies on the way or the yard it meets for its first few metres, as that now lies.
    const ends = path => {
      const ground = s => sampleGrid(path.at(s).x, path.at(s).z);
      return [
        { from: 0, to: 5, level: ground },
        { from: path.length - 5, to: path.length + 1, level: ground },
      ];
    };
    const lay = (id, { window = 14, holds = [], falloff = 6 } = {}) => {
      const { path, grade, width } = track(id);
      const levels = heldProfile(path, groundAlong(path, window), [...ends(path), ...holds], grade);
      levelAlong(path, () => width, falloff, { banks: 0.8, levels });
    };
    lay('forest-bog', { window: 16 });
    meets('forest-tower', 'forest-bog');
    {
      const { path } = track('forest-tower');
      const s = path.nearest(towerPad.x, towerPad.z).s;
      lay('forest-tower', { window: 24, holds: [{ from: s - 12, to: s + 12, level: padLevel(towerPad) }] });
    }
    // The hard trail keeps close to the lie of the land, bumps and all.
    lay('forest-trail', { window: 6, falloff: 4 });
    meets('forest-gorge', 'forest-trail');
    lay('forest-gorge', { window: 10 });
    // The towpath runs level with the canal, a little above its water, but up and over the spur.
    {
      const { path, grade, width } = track('forest-towpath');
      const { canal } = FOREST;
      const tunnelAt = s => canal.path.at(s);
      const [over0, over1] = [canal.tunnel.from, canal.tunnel.to].map(
        s => path.nearest(tunnelAt(s).x, tunnelAt(s).z).s,
      );
      const beside = s => canal.level(canal.path.nearest(path.at(s).x, path.at(s).z).s) + canal.bank;
      const turnS = path.nearest(turningPad.x, turningPad.z).s;
      const levels = heldProfile(
        path,
        groundAlong(path, 10),
        [
          ends(path)[0],
          { from: 34, to: over0 - 36, level: beside },
          { from: over1 + 36, to: turnS - 8, level: beside },
          { from: turnS - 2, to: path.length, level: padLevel(turningPad) },
        ],
        grade,
      );
      levelAlong(path, () => width, 6, { banks: 0.8, levels });
    }
    // The hard trail's ruts, dug once it is laid.
    for (const entry of ROUGH_GROUND.filter(rough => rough.laid === 'forest' && rough.dig)) {
      for (const [vertex] of nearestSamples(entry.path, entry.half + 3)) {
        const { s, side } = entry.path.nearest(AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]);
        heights[vertex] -= entry.dig(s, side);
      }
    }
  }
  for (const { stretch, width, levels } of forestJunctions) levelAlong(stretch, () => width, 2, { levels });
  flattenPads(forestPads.map(pad => ({ ...pad, level: padLevel(pad) })));
  levelAlong(forestJoin.stretch, GRAVEL_WIDTH, 0.5, { levels: forestJoin.levels });
  flattenPads(villageHeld);
  // The river's and the brook's channels, and the ways put back across them where they ford them.
  {
    const crossings = FORDS.filter(ford => forestStreams.includes(ford.river)).map(fordStretch);
    forestStreams.forEach(digChannel);
    for (const { stretch, width, levels } of crossings) levelAlong(stretch, () => width, 3, { levels });
  }
  // The lake's bed again, where the river's floor was laid out into it.
  {
    const { lake } = FOREST;
    forEachVertexNear(lake.x, lake.z, lake.radius + 12, (vertex, x, z) => {
      const wet = FOREST.lakeOut(x, z);
      if (wet < 0) heights[vertex] = Math.min(heights[vertex], lake.level - Math.min(9, 0.6 + 0.3 * -wet));
    });
  }
  // The bog's dark pools, dug a little way into the peat.
  for (const pool of FOREST.pools) {
    forEachVertexNear(pool.x, pool.z, pool.radius + 3, (vertex, _x, _z, distance) => {
      const bed = FOREST.bog.level - 0.08 - 0.6 * (1 - (Math.min(distance, pool.radius) / pool.radius) ** 2);
      heights[vertex] = Math.min(
        heights[vertex],
        distance < pool.radius ? bed : lerp(bed, heights[vertex], smoothstep(distance, pool.radius, pool.radius + 3)),
      );
    });
  }
  // The canal's channel and the pool at its lower end: cut down a little below their water out
  // under the walls and the coping either side of it, which hide the cut (see landmarks/canal.js),
  // but not through the spur, which is left whole over the tunnel.
  {
    const { canal, pool } = FOREST;
    const inTunnel = s => s > canal.tunnel.from + 0.5 && s < canal.tunnel.to - 0.5;
    for (const [vertex, { index, distance }] of nearestSamples(canal.path, FOREST_CANAL_CUT)) {
      const { s } = canal.path.samples[index];
      if (inTunnel(s) || distance > FOREST_CANAL_CUT) continue;
      heights[vertex] = Math.min(heights[vertex], canal.level(s) - canal.sunk);
    }
    forEachVertexNear(pool.x, pool.z, pool.along + FOREST_CANAL_CUT, (vertex, x, z) => {
      if (FOREST.poolOut(x, z) < FOREST_CANAL_CUT - canal.halfWidth)
        heights[vertex] = Math.min(heights[vertex], pool.level - canal.sunk);
    });
  }

  // --- The harbour and the island ------------------------------------------------------------

  // The lines of the grid added out to the edge for the island (see BANDS) are first laid flat on
  // the ground as it lay between the lines there were before, so that wherever the harbour doesn't
  // hold the ground it is as it was.
  {
    const added = AXIS.map(addedLine);
    const before = i => {
      if (!added[i]) return [i, i, 0];
      const k = Math.floor((i - BANDS[6].start) / 4);
      const first = BANDS[6].start + 4 * k;
      return [first, first + 4, (i - first) / 4];
    };
    for (let iz = 0; iz < GRID; iz++) {
      for (let ix = 0; ix < GRID; ix++) {
        if (!added[ix] && !added[iz]) continue;
        const [x0, x1, u] = before(ix);
        const [z0, z1, v] = before(iz);
        const [a, b, c, d] = [
          heights[z0 * GRID + x0],
          heights[z0 * GRID + x1],
          heights[z1 * GRID + x0],
          heights[z1 * GRID + x1],
        ];
        heights[iz * GRID + ix] =
          u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
      }
    }
  }

  // The harbour, the sea and the island are laid after the foothills, in the same way: the
  // harbour's ground cut down out of the mountains, the sea floor and the cliffs along the coast, the
  // island out in the sea, then their roads, tracks and sites, the quays, the slipway, the dry dock
  // and the breakwater. The land as it was before is kept for placing the scenery round them by (see
  // placementHeight and heightBeforeEast), from where the harbour's road is cut into the valley's
  // mountains.
  const eastBox = (() => {
    const [ix0, ix1] = [Math.floor(gridCoordinate(700)), GRID - 1];
    const [iz0, iz1] = [0, GRID - 1];
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  for (let iz = eastBox.iz0; iz <= eastBox.iz1; iz++) {
    for (let ix = Math.floor(gridCoordinate(930)); ix <= eastBox.ix1; ix++) {
      const [x, z] = [AXIS[ix], AXIS[iz]];
      const keep = smoothstep(outsideLands(x, z), 10, 40);
      const hold = harbourHold(x, z);
      if (keep <= 0 && hold <= 0) continue;
      const i = iz * GRID + ix;
      let h = heights[i];
      if (hold > 0) h = lerp(h, harbourGround(x, z, h), hold);
      h = lerp(h, seaShaped(x, z, h), keep);
      heights[i] = Math.max(h, islandGround(x, z));
    }
  }
  // The outer road where the harbour's road leaves it, as it is, to put back once that is laid.
  const harbourJoin = (() => {
    const { s } = OUTER_ROAD.nearest(HARBOUR.road.samples[0].x, HARBOUR.road.samples[0].z);
    return roadStretch(OUTER_ROAD, GRAVEL_WIDTH(), s - 50, s + 50);
  })();
  const eastPads = PADS.filter(pad => pad.laid === 'harbour' || pad.laid === 'island');
  flattenPads(eastPads);
  // The breakwater's road: level with the quay where it leaves it, up on to the crest beyond the
  // quay's edge, and level along it.
  const moleLevels = HARBOUR.breakwater.samples.map(({ s }) =>
    lerp(SEA.quay, HARBOUR.mole.level, smoothstep(s, HARBOUR.mole.from + 2, HARBOUR.mole.from + 24)),
  );
  {
    const { road, quayside, street, breakwater, mole } = HARBOUR;
    const { loop, townStreet, quayRoad } = ISLAND;
    const quay = SEA.quay;
    /** Holds at the quays' level along every stretch of `path` over the flats. */
    const onFlats = (path, flat = HARBOUR.onFlat) => {
      const holds = [];
      for (const p of path.samples) {
        if (!flat(p.x, p.z)) continue;
        if (holds.length && p.s - holds.at(-1).to <= path.spacing + 1e-6) holds.at(-1).to = p.s;
        else holds.push({ from: p.s, to: p.s, level: quay });
      }
      return holds;
    };
    const levelAt = (path, levels, x, z) => levels[Math.round(path.nearest(x, z).s / path.spacing) % levels.length];
    // The road in: from the outer road up to the pass, no steeper than a lorry likes, and down
    // through the town on to the quays.
    const roadLevels = levelAlong(road, PAVED_WIDTH, 10, {
      banks: 1.5,
      levels: heldProfile(
        road,
        groundAlong(road, 40),
        [
          { from: 0, to: GRAVEL_WIDTH() + 1, level: sampleGrid(road.samples[0].x, road.samples[0].z) },
          ...onFlats(road),
        ],
        0.085,
      ),
    });
    // Round the island, following the lie of the land no steeper than the gravel roads elsewhere,
    // and low enough where the road up from the quay meets it for that road to climb to it.
    const up = quayRoad.samples.filter(p => !ISLAND.onFlat(p.x, p.z));
    const meets = loop.nearest(up.at(-1).x, up.at(-1).z).s;
    const loopLevels = levelAlong(loop, GRAVEL_WIDTH, 10, {
      banks: GRAVEL_GRADE.banks,
      levels: heldProfile(
        loop,
        groundAlong(loop, GRAVEL_GRADE.window),
        [{ from: meets - 4, to: meets + 4, level: quay + 0.085 * (up.at(-1).s - up[0].s) }],
        0.1,
        meets,
      ),
    });
    // The road in and the road round the island are put back as they are once the streets and
    // tracks that leave them are laid, and each of those starts or ends level with its road.
    const roads = [roadStretch(road, PAVED_WIDTH(), 0, road.length), roadStretch(loop, GRAVEL_WIDTH(), 0, loop.length)];
    const leaving = (path, from, levels, width, atEnd = false) => {
      const { x, z } = path.samples[atEnd ? path.samples.length - 1 : 0];
      const level = levelAt(from, levels, x, z);
      return atEnd ? { from: path.length - width - 1, to: path.length, level } : { from: 0, to: width + 1, level };
    };
    const lay = (path, width, holds, grade, window = 16) =>
      levelAlong(path, width, 8, { banks: 1.2, levels: heldProfile(path, groundAlong(path, window), holds, grade) });
    // Along the back of the quays, from the road down on to them and level along them; the street
    // across the slope, from the road and back to it.
    lay(quayside, PAVED_WIDTH, [leaving(quayside, road, roadLevels, PAVED_WIDTH()), ...onFlats(quayside)], 0.08, 20);
    lay(
      street,
      PAVED_WIDTH,
      [
        leaving(street, road, roadLevels, PAVED_WIDTH()),
        leaving(street, road, roadLevels, PAVED_WIDTH(), true),
        ...onFlats(street),
      ],
      0.1,
      30,
    );
    // On the island, from the quay up to the road, and the town's street off it.
    const fromQuay = onFlats(quayRoad, ISLAND.onFlat);
    lay(quayRoad, GRAVEL_WIDTH, [...fromQuay, leaving(quayRoad, loop, loopLevels, GRAVEL_WIDTH(), true)], 0.1);
    lay(townStreet, GRAVEL_WIDTH, [leaving(townStreet, loop, loopLevels, GRAVEL_WIDTH())], 0.1);
    // The tracks, from the road each leaves to the lookout at its end, if it has one.
    for (const track of TRACKS.filter(track => track.laid === 'harbour' || track.laid === 'island')) {
      const { path, grade } = track;
      const [from, levels, width] =
        track.laid === 'harbour' ? [road, roadLevels, PAVED_WIDTH()] : [loop, loopLevels, GRAVEL_WIDTH()];
      const end = path.samples.at(-1);
      const pad = eastPads.find(pad => Math.hypot(pad.x - end.x, pad.z - end.z) < pad.radius);
      const holds = [leaving(path, from, levels, width)];
      if (pad) holds.push({ from: path.length - pad.radius, to: path.length, level: sampleGrid(pad.x, pad.z) });
      levelAlong(path, () => track.width ?? 2, 6, {
        banks: 0.6,
        levels: heldProfile(path, groundAlong(path, 14), holds, grade),
      });
    }
    for (const { stretch, width, levels } of roads) levelAlong(stretch, () => width, 0.5, { levels });
    levelAlong(breakwater, s => (s > mole.from ? mole.half : PAVED_WIDTH()), 2, { levels: moleLevels });
  }
  levelAlong(harbourJoin.stretch, GRAVEL_WIDTH, 0.5, { levels: harbourJoin.levels });
  // The sites are levelled again where the roads' banks reached them, but never out over a road:
  // only the lookouts at the ends of their tracks, and the petrol station's forecourt, run up to one.
  {
    const ways = [
      ...[HARBOUR.road, HARBOUR.quayside, HARBOUR.street].map(path => [path, PAVED_WIDTH()]),
      ...[ISLAND.loop, ISLAND.townStreet, ISLAND.quayRoad].map(path => [path, GRAVEL_WIDTH()]),
      ...TRACKS.filter(track => track.laid === 'harbour' || track.laid === 'island').map(track => [track.path, 3]),
    ];
    const room = pad => Math.min(...ways.map(([path, width]) => path.nearest(pad.x, pad.z).distance - width - 0.5));
    flattenPads(
      eastPads
        .filter(pad => !pad.forecourt)
        .map(pad => (pad.end ? pad : { ...pad, falloff: Math.min(pad.falloff, room(pad) - pad.radius) }))
        .filter(pad => pad.falloff > 0.5),
    );
  }
  // The quays are level, their walls sheer and the water off them deep: every grid point on a flat is
  // at the quays' height, and every one out in the harbour on the sea floor, but for the slipway, the
  // dry dock and the breakwater, laid after.
  {
    const [ix0, ix1] = [Math.floor(gridCoordinate(1000)), Math.ceil(gridCoordinate(1560))];
    const [iz0, iz1] = [Math.floor(gridCoordinate(-440)), Math.ceil(gridCoordinate(362))];
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const [x, z] = [AXIS[ix], AXIS[iz]];
        const i = iz * GRID + ix;
        if (HARBOUR.onFlat(x, z)) heights[i] = SEA.quay;
        else if (x > HARBOUR.shoreAt(z) + 0.01 && z > -416.5 && z < 352) heights[i] = Math.min(heights[i], SEA.dredged);
      }
    }
    // And the island's quays, with the inlet dredged for the ferry and the fishing boats.
    const { inlet } = ISLAND;
    const [jx0, jx1] = [Math.floor(gridCoordinate(inlet.x0 - 40)), Math.ceil(gridCoordinate(inlet.x1 + 30))];
    const [jz0, jz1] = [Math.floor(gridCoordinate(inlet.z - 70)), Math.ceil(gridCoordinate(inlet.z + 70))];
    for (let iz = jz0; iz <= jz1; iz++) {
      for (let ix = jx0; ix <= jx1; ix++) {
        const [x, z] = [AXIS[ix], AXIS[iz]];
        const i = iz * GRID + ix;
        if (ISLAND.onFlat(x, z)) heights[i] = SEA.quay;
        else if (x < inlet.x1 - 0.01 && Math.abs(z - inlet.z) < inlet.width(x) - 0.01)
          heights[i] = Math.min(heights[i], 36);
      }
    }
  }
  // The breakwater: a bank of rock out from the quay, its crest level with the road along its top
  // and its sides as steep as rock is tipped, down to the harbour's floor.
  {
    const { breakwater, mole } = HARBOUR;
    const end = breakwater.at(breakwater.length);
    for (const [vertex, { index, distance }] of nearestSamples(breakwater, mole.half + 24)) {
      const { s } = breakwater.samples[index];
      if (s < mole.from - 4) continue;
      const off = Math.max(0, distance - mole.half);
      heights[vertex] = Math.max(heights[vertex], moleLevels[index] - off * mole.slope);
    }
    // It ends in a round head, wide enough to turn a car on, with the lighthouse on it.
    forEachVertexNear(end.x, end.z, mole.head + 24, (vertex, _x, _z, distance) => {
      const off = Math.max(0, distance - mole.head);
      heights[vertex] = Math.max(heights[vertex], mole.level - off * mole.slope);
    });
  }
  // The slipway, sloping down from the yard into the sea between its walls.
  {
    const { slipway } = HARBOUR;
    const [ix0, ix1] = [Math.floor(gridCoordinate(slipway.x0)), Math.ceil(gridCoordinate(slipway.x1))];
    const [iz0, iz1] = [Math.round(gridCoordinate(slipway.z0)), Math.round(gridCoordinate(slipway.z1))];
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) heights[iz * GRID + ix] = slipway.height(AXIS[ix]);
    }
  }
  // The dry dock: its floor 11 m down, the steps up its north side and its head, and the ramp down
  // its south side from the head to the floor.
  {
    const { dock } = HARBOUR;
    const [ix0, ix1] = [Math.round(gridCoordinate(dock.x0)), Math.round(gridCoordinate(dock.x1))];
    const [iz0, iz1] = [Math.round(gridCoordinate(dock.z0)), Math.round(gridCoordinate(dock.z1))];
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const [x, z] = [AXIS[ix], AXIS[iz]];
        const i = iz * GRID + ix;
        if (iz === iz0 || iz === iz1 || (ix === ix0 && z < dock.rampZ0 - 0.01)) continue;
        if (z > dock.rampZ0 - 0.01 && z < dock.rampZ1 + 0.01) heights[i] = dock.rampHeight(x);
        else if (z < dock.floorZ0 - 0.01) heights[i] = lerp(dock.top, dock.floor, 0.5);
        else heights[i] = dock.floor;
      }
    }
  }
  // Each ferry quay's land end is let down to the foot of its ramp, a little above the sea, and the
  // quay around eases down to it.
  const letDown = spec => {
    const level = spec.low - 0.03;
    const reach = 18;
    forEachVertexNear(spec.x, spec.z, reach + 8, (vertex, x, z) => {
      const [dx, dz] = [x - spec.x, z - spec.z];
      const [cos, sin] = [Math.cos(spec.rotation), Math.sin(spec.rotation)];
      const along = dx * sin + dz * cos;
      const across = Math.abs(dx * cos - dz * sin);
      // Under the start of the quay's ramp the ground is held up too, so there is no dip between
      // the land end and the ramp.
      if (along > 0.01 && along < 5 && across < 5.5) {
        heights[vertex] = Math.max(heights[vertex], level);
        return;
      }
      if (along > 0.01 || across > 7 + 4) return;
      const back = -along;
      const ramp = lerp(level, SEA.quay, smoothstep(back, 2, reach));
      heights[vertex] = lerp(ramp, heights[vertex], smoothstep(across, 6, 10));
    });
  };
  letDown(HARBOUR_QUAY);
  letDown(ISLAND_QUAY);

  // --- The gorge -------------------------------------------------------------------------------

  // The gorge is laid after the harbour, in the same way as the forest: its ground, the river below
  // the dam, its road, its tracks and its sites, then the river's channel and the reservoir's bed
  // again. The land as it was before, wherever the gorge changes it, is kept for placing the
  // valley's scenery by (see placementHeight).
  const gorgeBox = (() => {
    let [ix0, ix1, iz0, iz1] = [GRID, 0, GRID, 0];
    const reach = [GORGE.half + GORGE.radius + 270, GORGE.radius + 270];
    const [fromX, toX] = [gridCoordinate(GORGE.x - reach[0]), gridCoordinate(GORGE.x + reach[0])].map(Math.round);
    const [fromZ, toZ] = [gridCoordinate(GORGE.z - reach[1]), gridCoordinate(GORGE.z + reach[1])].map(Math.round);
    for (let iz = Math.max(0, fromZ); iz <= Math.min(GRID - 1, toZ); iz++) {
      for (let ix = Math.max(0, fromX); ix <= Math.min(GRID - 1, toX); ix++) {
        if (gorgeHold(AXIS[ix], AXIS[iz]) <= 0) continue;
        [ix0, ix1] = [Math.min(ix0, ix), Math.max(ix1, ix)];
        [iz0, iz1] = [Math.min(iz0, iz), Math.max(iz1, iz)];
      }
    }
    // Its road reaches back into the valley, and the banks it is laid on reach out either side of it.
    for (const { x, z } of GORGE.road.samples) {
      [ix0, ix1] = [
        Math.min(ix0, Math.floor(gridCoordinate(x - 60))),
        Math.max(ix1, Math.ceil(gridCoordinate(x + 60))),
      ];
      [iz0, iz1] = [
        Math.min(iz0, Math.floor(gridCoordinate(z - 60))),
        Math.max(iz1, Math.ceil(gridCoordinate(z + 60))),
      ];
    }
    [ix0, iz0] = [Math.max(0, ix0 - 4), Math.max(0, iz0 - 4)];
    [ix1, iz1] = [Math.min(GRID - 1, ix1 + 4), Math.min(GRID - 1, iz1 + 4)];
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  for (let iz = gorgeBox.iz0; iz <= gorgeBox.iz1; iz++) {
    for (let ix = gorgeBox.ix0; ix <= gorgeBox.ix1; ix++) {
      const [x, z] = [AXIS[ix], AXIS[iz]];
      const hold = gorgeHold(x, z);
      if (hold > 0) heights[iz * GRID + ix] = lerp(heights[iz * GRID + ix], gorgeGround(x, z), hold);
    }
  }
  // The river below the dam runs down the floor of its gorge, which is cut already.
  riverFloors[RIVERS.indexOf(GORGE_RIVER)] = GORGE_WATER.map(h => h + 0.4);
  riverWater[RIVERS.indexOf(GORGE_RIVER)] = [...GORGE_WATER];
  {
    const before = FORDS.length;
    findFords(GORGE_RIVER);
    for (let i = FORDS.length - 1; i > before; i--) {
      const [ford, earlier] = [FORDS[i], FORDS[i - 1]];
      if (earlier.river === GORGE_RIVER && earlier.path === ford.path && ford.s - earlier.s < 12) FORDS.splice(i, 1);
    }
    levelValley(GORGE_RIVER);
  }
  // The outer road where the gorge's road leaves it, as it is, to put back once that is laid.
  const gorgeJoin = (() => {
    const { s } = OUTER_ROAD.nearest(GORGE.road.samples[0].x, GORGE.road.samples[0].z);
    return roadStretch(OUTER_ROAD, GRAVEL_WIDTH(), s - 50, s + 50);
  })();
  const gorgePads = PADS.filter(pad => pad.laid === 'gorge');
  // The dam's downstream face, to put back once the road along its crest and the river's channel
  // at its foot are laid, a little under the face so that the dam is drawn over it: its top all
  // along, and the rest of it under the spillway, where the channel was dug into its foot; but not
  // at its ends, where the hillsides stand higher than the face.
  const gorgeDamFace = (() => {
    const { dam } = GORGE;
    const kept = new Map();
    const middle = dam.at(0, dam.toe / 2);
    forEachVertexNear(middle.x, middle.z, 80, (vertex, x, z) => {
      const { out, turn } = dam.local(x, z);
      if (Math.abs(turn) > dam.to - 0.02 || out < dam.half + 0.6 || out > dam.toe - 0.5) return;
      if (out > dam.half + 4 && Math.abs(turn) * dam.r > 9) return;
      const face = dam.crest - (out - dam.half) / dam.batter;
      if (heights[vertex] < face + 0.05) kept.set(vertex, face - 0.3);
    });
    return kept;
  })();
  flattenPads(gorgePads);
  const gorgeJunctions = [];
  /** The levels each way was laid to, to lay them again over the sites and the junctions once all are laid. */
  const gorgeLaid = { road: null, tracks: [] };
  /**
   * The stretch of the hard trail along the gravel bar beside the river below the dam, from where
   * it comes down to the water to a little short of the ford, held a little above the water.
   */
  const trailBar = (() => {
    const path = TRACKS.find(t => t.id === 'gorge-trail').path;
    const ford = (p => path.nearest(p.x, p.z).s)(GORGE_RIVER.path.at(GORGE.fordAt));
    const water = s => {
      const { x, z } = path.at(s);
      return damRiverFloor(GORGE_RIVER.path.nearest(x, z).s) + 0.5;
    };
    const from = path.nearest(...(p => [p.x, p.z])(GORGE_RIVER.path.offset(GORGE.barFrom, 9))).s;
    return { from, to: ford - 12, level: water };
  })();
  {
    const { road, dam, yard, castle, station, pass, cobbles } = GORGE;
    const track = id => TRACKS.find(t => t.id === id);
    // The road in: from the outer road across the valley's floor, over the pass, down the valley's
    // side and level across the dam's crest to the yard at its far end.
    gorgeLaid.road = levelAlong(road, GRAVEL_WIDTH, 10, {
      banks: GRAVEL_GRADE.banks,
      levels: heldProfile(
        road,
        groundAlong(road, GRAVEL_GRADE.window),
        [
          { from: 0, to: 0, level: sampleGrid(road.samples[0].x, road.samples[0].z) },
          { from: pass.s - 6, to: pass.s + 6, level: pass.height },
          { from: dam.road.from - 4, to: road.length, level: GORGE.crest },
        ],
        0.11,
      ),
    });
    const meets = (id, onto) => {
      const { path, width } = onto === 'road' ? { path: road, width: GRAVEL_WIDTH() } : track(onto);
      for (const end of [0, track(id).path.length]) {
        const p = track(id).path.at(end);
        const near = path.nearest(p.x, p.z);
        if (near.distance < 1) gorgeJunctions.push(roadStretch(path, width + 1, near.s - 30, near.s + 30));
      }
    };
    for (const id of ['gorge-castle', 'gorge-station', 'gorge-lookout']) meets(id, 'road');
    meets('gorge-ferry', 'gorge-castle');
    // Each end lies on the way or the yard it meets for its first few metres, as that now lies.
    const ends = path => {
      const ground = s => sampleGrid(path.at(s).x, path.at(s).z);
      return [
        { from: 0, to: 5, level: ground },
        { from: path.length - 5, to: path.length + 1, level: ground },
      ];
    };
    const lay = (id, { window = 14, holds, falloff = 6 } = {}) => {
      const { path, grade, width } = track(id);
      const levels = heldProfile(path, groundAlong(path, window), holds ?? ends(path), grade);
      levelAlong(path, () => width, falloff, { banks: 0.8, levels });
      gorgeLaid.tracks.push({ path, width, levels });
    };
    const { level } = GORGE;
    {
      const path = track('gorge-castle').path;
      lay('gorge-castle', {
        window: 16,
        holds: [
          ends(path)[0],
          { from: cobbles.from - 4, to: cobbles.from + 4, level: GORGE.saddle.height },
          { from: path.length - castle.radius - 4, to: path.length + 1, level: castle.height },
        ],
      });
    }
    {
      const path = track('gorge-ferry').path;
      lay('gorge-ferry', {
        holds: [ends(path)[0], { from: path.length - 10, to: path.length + 1, level: level + 0.5 }],
      });
    }
    {
      const path = track('gorge-shore').path;
      lay('gorge-shore', {
        window: 18,
        holds: [
          { from: 0, to: 10, level: level + 0.5 },
          { from: path.length - yard.radius, to: path.length + 1, level: GORGE.crest },
        ],
      });
    }
    {
      const path = track('gorge-station').path;
      lay('gorge-station', {
        holds: [ends(path)[0], { from: path.length - station.radius, to: path.length + 1, level: station.height }],
      });
    }
    lay('gorge-lookout');
    // The hard trail keeps close to the lie of the land, bumps and all, and level with the yard
    // and the power station's yard at its ends.
    {
      const path = track('gorge-trail').path;
      lay('gorge-trail', {
        window: 6,
        falloff: 4,
        holds: [
          { from: 0, to: 4, level: GORGE.crest },
          { from: trailBar.from, to: trailBar.to, level: trailBar.level },
          { from: path.length - 6, to: path.length + 1, level: station.height },
        ],
      });
    }
    for (const entry of ROUGH_GROUND.filter(rough => rough.laid === 'gorge' && rough.dig)) {
      for (const [vertex] of nearestSamples(entry.path, entry.half + 3)) {
        const { s, side } = entry.path.nearest(AXIS[vertex % GRID], AXIS[Math.floor(vertex / GRID)]);
        heights[vertex] -= entry.dig(s, side);
      }
    }
  }
  for (const { stretch, width, levels } of gorgeJunctions) levelAlong(stretch, () => width, 2, { levels });
  flattenPads(gorgePads);
  // Each way again as it was laid, so that none is tipped by a site's edge or by a way laid after
  // it where they meet: the last laid first, so that a way others leave is laid after them, and
  // the road last, which every track meets.
  for (const { path, width, levels } of gorgeLaid.tracks.toReversed()) levelAlong(path, () => width, 1.5, { levels });
  levelAlong(GORGE.road, GRAVEL_WIDTH, 1.5, { levels: gorgeLaid.road });
  levelAlong(gorgeJoin.stretch, GRAVEL_WIDTH, 0.5, { levels: gorgeJoin.levels });
  // The river's channel, and the trail put back across it where it fords it and along the bar.
  {
    const crossings = FORDS.filter(ford => ford.river === GORGE_RIVER).map(fordStretch);
    const trail = TRACKS.find(t => t.id === 'gorge-trail');
    crossings.push(roadStretch(trail.path, trail.width, trailBar.from, trailBar.to));
    digChannel(GORGE_RIVER);
    for (const { stretch, width, levels } of crossings) levelAlong(stretch, () => width, 3, { levels });
  }
  // The reservoir's bed again, wherever a way or a bank was laid out over its water; and at the
  // ferry's landings a slipway, falling a metre in four from the end of the way under the quay's
  // steel ramp and into the water, so the ramp lies over it and the pontoon floats off its end.
  {
    const { ferry, level } = GORGE;
    const slip = (x, z) => {
      for (const { x: qx, z: qz, rotation, width } of ferry.quays) {
        const [dx, dz] = [x - qx, z - qz];
        const along = dx * Math.sin(rotation) + dz * Math.cos(rotation);
        const across = dx * Math.cos(rotation) - dz * Math.sin(rotation);
        if (along > -1 && along < 30 && Math.abs(across) < width / 2 + 3)
          return level + 0.5 - Math.max(0, along) * 0.25 - Math.max(0, Math.abs(across) - width / 2) * 0.5;
      }
      return null;
    };
    for (let iz = gorgeBox.iz0; iz <= gorgeBox.iz1; iz++) {
      for (let ix = gorgeBox.ix0; ix <= gorgeBox.ix1; ix++) {
        const [x, z] = [AXIS[ix], AXIS[iz]];
        if (!inGorge(x, z)) continue;
        const wet = GORGE.waterOut(x, z);
        const bed = level - Math.min(14, 1.2 + 0.45 * -wet);
        const slipway = slip(x, z);
        const i = iz * GRID + ix;
        if (slipway !== null) heights[i] = Math.min(heights[i], Math.max(slipway, bed));
        else if (wet < -1) heights[i] = Math.min(heights[i], bed);
      }
    }
  }
  for (const [vertex, height] of gorgeDamFace) heights[vertex] = height;

  // --- The new town ----------------------------------------------------------------------------

  // The new town is laid after the gorge: its shelf and the mountains round it, then its road in,
  // and the shelf level again under its streets and plots. The land as it was before, wherever the
  // town changes it, is kept for placing the valley's scenery by (see placementHeight).
  const newtownBox = (() => {
    let [ix0, ix1, iz0, iz1] = [GRID, 0, GRID, 0];
    const reach = NEWTOWN.half + 240;
    const [fromX, toX] = [gridCoordinate(NEWTOWN.x - reach), gridCoordinate(NEWTOWN.x + reach)].map(Math.round);
    const [fromZ, toZ] = [gridCoordinate(NEWTOWN.z - reach), gridCoordinate(NEWTOWN.z + reach)].map(Math.round);
    for (let iz = Math.max(0, fromZ); iz <= Math.min(GRID - 1, toZ); iz++) {
      for (let ix = Math.max(0, fromX); ix <= Math.min(GRID - 1, toX); ix++) {
        if (newtownHold(AXIS[ix], AXIS[iz]) <= 0) continue;
        [ix0, ix1] = [Math.min(ix0, ix), Math.max(ix1, ix)];
        [iz0, iz1] = [Math.min(iz0, iz), Math.max(iz1, iz)];
      }
    }
    // Its road reaches back into the valley, and the banks it is laid on reach out either side of it.
    for (const { x, z } of NEWTOWN.road.samples) {
      [ix0, ix1] = [
        Math.min(ix0, Math.floor(gridCoordinate(x - 60))),
        Math.max(ix1, Math.ceil(gridCoordinate(x + 60))),
      ];
      [iz0, iz1] = [
        Math.min(iz0, Math.floor(gridCoordinate(z - 60))),
        Math.max(iz1, Math.ceil(gridCoordinate(z + 60))),
      ];
    }
    [ix0, iz0] = [Math.max(0, ix0 - 4), Math.max(0, iz0 - 4)];
    [ix1, iz1] = [Math.min(GRID - 1, ix1 + 4), Math.min(GRID - 1, iz1 + 4)];
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  for (let iz = newtownBox.iz0; iz <= newtownBox.iz1; iz++) {
    for (let ix = newtownBox.ix0; ix <= newtownBox.ix1; ix++) {
      const [x, z] = [AXIS[ix], AXIS[iz]];
      const hold = newtownHold(x, z);
      if (hold > 0) heights[iz * GRID + ix] = lerp(heights[iz * GRID + ix], newtownGround(x, z), hold);
    }
  }
  {
    // The outer road where the town's road leaves it, as it is, to put back once that is laid.
    const { road, pass, level } = NEWTOWN;
    const { s } = OUTER_ROAD.nearest(road.samples[0].x, road.samples[0].z);
    const join = roadStretch(OUTER_ROAD, GRAVEL_WIDTH(), s - 50, s + 50);
    // The road in: from the outer road across the valley's floor and up through the neck to the
    // shelf, never steeper than one in twelve, and level over the shelf to the roundabout.
    levelAlong(road, PAVED_WIDTH, 10, {
      banks: 1.5,
      levels: heldProfile(
        road,
        groundAlong(road, 30),
        [
          { from: 0, to: 0, level: sampleGrid(road.samples[0].x, road.samples[0].z) },
          { from: pass.s - 4, to: road.length + 1, level },
        ],
        0.08,
      ),
    });
    levelAlong(join.stretch, GRAVEL_WIDTH, 0.5, { levels: join.levels });
    // The shelf level again inside the fence, wherever the road's banks reached over it.
    for (let iz = newtownBox.iz0; iz <= newtownBox.iz1; iz++) {
      for (let ix = newtownBox.ix0; ix <= newtownBox.ix1; ix++) {
        if (NEWTOWN.outside(AXIS[ix], AXIS[iz]) < -1) heights[iz * GRID + ix] = level;
      }
    }
  }

  // --- The beach -------------------------------------------------------------------------------

  // The beach is laid after the new town (see beachground.js): the shore with its dunes and the hills
  // cut back behind it, the cleft its road comes down through, then the road and the tracks. All of it
  // is east of x = 700, where the land as it was is kept for placing the scenery by (see eastBox).
  {
    const { road, neck, parking, turning } = BEACH;
    const [ix0, ix1] = [BEACH_BOX[0], BEACH_BOX[1]].map(v => Math.round(gridCoordinate(v)));
    const [iz0, iz1] = [Math.round(gridCoordinate(BEACH_BOX[2])), GRID - 1];
    // Level out of the town, then falling evenly through the cleft to the wood and the parking place.
    const [top, foot] = [58, neck.to + 60];
    const levels = smoothProfile(
      road.samples.map(({ s }) => lerp(BEACH.town, parking.level, clamp((s - top) / (foot - top), 0, 1))),
      Math.round(16 / road.spacing),
    );
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const [x, z] = [AXIS[ix], AXIS[iz]];
        const i = iz * GRID + ix;
        if (z > 780) heights[i] = beachHeight(x, z, heights[i]);
        if (z > 960 || x < 1150 || x > 1420 || NEWTOWN.outside(x, z) < -1) continue;
        const { s, distance } = road.nearest(x, z);
        if (s > 30 && s < neck.to + 30 && distance < 130) {
          const sides = cleftHeight(x, z, distance + Math.max(0, s - neck.to), levels[Math.round(s / road.spacing)]);
          heights[i] = Math.min(heights[i], sides);
        }
      }
    }
    flattenPads([
      { ...parking, radius: parking.radius + 3, falloff: 9 },
      { ...turning, falloff: 5 },
    ]);
    levelAlong(road, GRAVEL_WIDTH, 7, { levels });
    for (const { path, width, grade } of TRACKS.filter(track => track.laid === 'beach')) {
      levelAlong(path, () => width, 6, { window: 14, grade });
    }
  }

  // --- The frozen sea --------------------------------------------------------------------------

  // The frozen sea's two shores are laid after the new town: the ice harbour's cove, cut into the
  // cliffs, and the northern shore under its glacier (see frozensea.js), then the road from the rock
  // town and the tracks. It all lies where the east changed the land, so what the scenery is placed by
  // is kept with that (see placementHeight).
  {
    const { south, north, box, quay, ice, offIce, shoreX } = FROZENSEA;
    const [ix0, iz1] = [Math.floor(gridCoordinate(box.x0)), Math.ceil(gridCoordinate(box.z1))];
    for (let iz = 0; iz <= iz1; iz++) {
      for (let ix = ix0; ix < GRID; ix++) {
        const [x, z] = [AXIS[ix], AXIS[iz]];
        const i = iz * GRID + ix;
        heights[i] = frozenGround(FROZENSEA, x, z, heights[i]);
      }
    }
    // The road: off the rock town's loop, which is put back as it is once the road is laid, over the
    // heath and down through the hills to the quay.
    const { road, descent } = south;
    const { loop, crawl } = ROCKTOWN.paths;
    const join = p => {
      const { s } = p.nearest(road.samples[0].x, road.samples[0].z);
      return roadStretch(p, 3.4, s - 40, s + 40);
    };
    const joined = join(loop);
    const crossed = road.samples.reduce((a, p) =>
      crawl.nearest(p.x, p.z).distance < crawl.nearest(a.x, a.z).distance ? p : a,
    );
    levelAlong(road, GRAVEL_WIDTH, 9, {
      banks: 1.4,
      levels: heldProfile(
        road,
        groundAlong(road, 30),
        [
          { from: 0, to: GRAVEL_WIDTH(), level: sampleGrid(road.samples[0].x, road.samples[0].z) },
          { from: crossed.s - 2, to: crossed.s + 2, level: sampleGrid(crossed.x, crossed.z) },
          { from: descent.to, to: road.length + 1, level: quay },
        ],
        0.11,
      ),
    });
    levelAlong(joined.stretch, () => joined.width, 0.5, { levels: joined.levels });
    // The tracks on the northern shore: the loop first, then those that leave it, each level with it
    // where it does.
    const width = 3.6;
    const loopLevels = levelAlong(north.loop, () => width, 9, {
      banks: 1.2,
      levels: heldProfile(north.loop, groundAlong(north.loop, 26), [], 0.09),
    });
    const levelBy = ({ x, z }) =>
      loopLevels[Math.round(north.loop.nearest(x, z).s / north.loop.spacing) % loopLevels.length];
    const lay = (path, half, holds, grade) =>
      levelAlong(path, () => half, 7, { banks: 1, levels: heldProfile(path, groundAlong(path, 12), holds, grade) });
    const [quayRoad, up, out] = [north.quayRoad, north.lookoutWay, north.iceWay];
    const at = (path, end) => path.samples[end ? path.samples.length - 1 : 0];
    lay(
      quayRoad,
      5,
      [
        { from: 0, to: 14, level: quay },
        { from: quayRoad.length - 4, to: quayRoad.length, level: levelBy(at(quayRoad, 1)) },
      ],
      0.08,
    );
    lay(
      up,
      3.2,
      [
        { from: 0, to: 5, level: levelBy(at(up, 0)) },
        { from: up.length - north.lookout.radius, to: up.length, level: sampleGrid(north.lookout.x, north.lookout.z) },
      ],
      0.13,
    );
    const onIce = out.samples.filter(p => p.x > shoreX(p.z) + 8);
    lay(
      out,
      3.6,
      [
        { from: 0, to: 4.5, level: levelBy(at(out, 0)) },
        { from: onIce[0].s, to: onIce.at(-1).s, level: ice },
        { from: out.length - 4.5, to: out.length, level: levelBy(at(out, 1)) },
      ],
      0.1,
    );
    levelAlong(north.loop, () => width, 0.5, { levels: loopLevels });
    flattenPads([
      { x: north.lookout.x, z: north.lookout.z, radius: north.lookout.radius, falloff: 8, level: 'ground' },
      { x: north.hut.x, z: north.hut.z, radius: 6, falloff: 5, level: 'ground' },
    ]);
    // The thick ice is level again wherever the tracks' banks reached it, and the quays' land ends
    // are let down to their ramps.
    for (let iz = 0; iz <= iz1; iz++) {
      for (let ix = ix0; ix < GRID; ix++) {
        const [x, z] = [AXIS[ix], AXIS[iz]];
        if (offIce(x, z) < 5 && x > shoreX(z) + 6) heights[iz * GRID + ix] = ice;
      }
    }
    letDown(south.quay);
    letDown(north.quay);
  }

  // --- The mountain tunnel ---------------------------------------------------------------------

  // The tunnel's mountain stands on the ground (see landmarks/vallavik.js), so its floor is laid
  // here: the hall level, and each arm's road an even slope from the road it leaves to the hall,
  // in a cutting or on a bank outside and levelled wider than the bore inside, so no ground pokes
  // in. The land as it was is kept for placing the valley's scenery by (see placementHeight).
  const tunnelBox = (() => {
    const reach = VALLAVIK.reach + 60;
    const [ix0, ix1] = [VALLAVIK.x - reach, VALLAVIK.x + reach].map(v => Math.round(gridCoordinate(v)));
    const [iz0, iz1] = [VALLAVIK.z - reach, VALLAVIK.z + reach].map(v => Math.round(gridCoordinate(v)));
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) before[(iz - iz0) * columns + ix - ix0] = heights[iz * GRID + ix];
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  })();
  {
    const { hall, arms, level } = VALLAVIK;
    // The roads the arms leave, as they are, to put back once the arms are laid.
    const joins = arms.map(({ road, join }) =>
      roadStretch(road, road === RING_ROAD ? PAVED_WIDTH() : GRAVEL_WIDTH(), join.s - 50, join.s + 50),
    );
    flattenPads([{ x: VALLAVIK.x, z: VALLAVIK.z, radius: hall.radius + 3, falloff: 10, level }]);
    for (const { path, portalS, hallS } of arms) {
      const start = sampleGrid(path.samples[0].x, path.samples[0].z);
      // Level across the road it leaves, an even slope from there to the hall's wall, and level inside.
      const levels = smoothProfile(
        path.samples.map(({ s }) => lerp(start, level, clamp((s - 8) / (hallS - 12), 0, 1))),
        Math.round(6 / path.spacing),
        false,
      );
      const width = s =>
        lerp(ROAD_HALF_WIDTH + 1.4, VALLAVIK.bore.radius + 2.6, smoothstep(s, portalS - 14, portalS - 4));
      levelAlong(path, width, 10, { banks: 1.5, levels });
    }
    for (const { stretch, width, levels } of joins) levelAlong(stretch, () => width, 0.5, { levels });
  }

  // The rail bed's height along the line. Where the trail was levelled across it
  // at the crossing, it eases onto the finished ground instead.
  const railBed = smoothProfile(
    RAILWAY.samples.map((p, i) => {
      const onRoad = 1 - smoothstep(ROAD.nearest(p.x, p.z).distance, ROAD_HALF_WIDTH, 18);
      return lerp(railProfile[i], sampleGrid(p.x, p.z), onRoad);
    }),
    8,
    false,
  );

  // --- The roads to the far lands ----------------------------------------------------------------

  // Last of all, the way out to each far land is cut through the mountains to the border, where its
  // own ground takes over (see farfields.js). Out from the road or track it leaves it lies as the
  // ground does, smoothed a little, and then as the land's own numbers say. Nothing else of the
  // ground is touched, and what was there is kept for placing scenery by (see placementHeight).
  const cutOut = land => {
    const { road, border } = land;
    const [first] = road.samples;
    const left = [...GRAVEL, ...TRACKS.map(track => track.path)].find(path => path.isNear(first.x, first.z, 3));
    const levels = land.levelsOut(groundAlong(road, 16));
    const near = road.samples.filter(p => p.s <= border + 40);
    const reach = 290;
    const [xs, zs] = [near.map(p => p.x), near.map(p => p.z)];
    const line = (value, round) => clamp(round(gridCoordinate(value)), 0, GRID - 1);
    const [ix0, ix1] = [line(Math.min(...xs) - reach, Math.floor), line(Math.max(...xs) + reach, Math.ceil)];
    const [iz0, iz1] = [line(Math.min(...zs) - reach, Math.floor), line(Math.max(...zs) + reach, Math.ceil)];
    const columns = ix1 - ix0 + 1;
    const before = new Float32Array(columns * (iz1 - iz0 + 1));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const i = iz * GRID + ix;
        const [x, z] = [AXIS[ix], AXIS[iz]];
        before[(iz - iz0) * columns + ix - ix0] = heights[i];
        const { s, distance } = road.nearest(x, z);
        if (distance > reach) continue;
        const laid = land.cutRoad(heights[i], x, z, s, distance, levels[Math.round(s / road.spacing)]);
        // The road or track it leaves keeps its own level right across, and the new one runs onto it.
        const clear = s < 60 ? smoothstep(left.nearest(x, z).distance, 3.5, 9) : 1;
        heights[i] = lerp(heights[i], laid, clear);
      }
    }
    return { ix0, ix1, iz0, iz1, columns, before };
  };
  const farRoadBoxes = SETTLED.map(cutOut);

  // And the mountains between the lands are given their shape (see ridges.js), as they were before
  // the roads to the far lands were cut too, so that where those were cut is still known.
  const shapeBefore = (index, by) => {
    const [ix, iz] = [index % GRID, Math.floor(index / GRID)];
    for (const { ix0, ix1, iz0, iz1, columns, before } of farRoadBoxes) {
      if (ix >= ix0 && ix <= ix1 && iz >= iz0 && iz <= iz1) before[(iz - iz0) * columns + ix - ix0] += by;
    }
  };
  const later = FAR_LANDS.filter(land => !SETTLED.includes(land));
  if (!later.length) shapeRidges(heights, AXIS, sampleGrid, shapeBefore);
  else {
    // A land that came after the woods were sown has the mountains shaped anew for its road, and on either side of
    // where its own go on from the border. What is kept for those is the ground as it would be without any of them.
    const settled = Float32Array.from(heights);
    shapeRidges(settled, AXIS, heightSampler(settled), shapeBefore, SETTLED);
    for (const land of later) cutOut(land);
    shapeRidges(heights, AXIS, sampleGrid);
    farRoadBoxes.push(...changesFor(later, settled, heights));
  }

  return {
    heights,
    fords: FORDS,
    pondLevels,
    riverWater,
    creekBed,
    brookBed,
    oxbowLevel: OXBOW_LEVEL,
    railBed,
    desert: desertBox,
    lakeland: lakelandBox,
    rocktown: rocktownBox,
    foothills: foothillsBox,
    footRail,
    forest: forestBox,
    tunnel: tunnelBox,
    mountains: mountainsBox,
    east: eastBox,
    gorge: gorgeBox,
    newtown: newtownBox,
    farRoads: farRoadBoxes,
  };
}

/**
 * For each of `lands` a box round all the ground that lies otherwise for its road than in `settled`, with what was
 * there `before`. Each point is put down to the land whose road crosses the border nearest to it.
 */
function changesFor(lands, settled, heights) {
  const boxes = lands.map(() => ({ ix0: GRID, ix1: -1, iz0: GRID, iz1: -1 }));
  for (let i = 0; i < heights.length; i++) {
    if (heights[i] === settled[i]) continue;
    const [ix, iz] = [i % GRID, Math.floor(i / GRID)];
    const away = lands.map(({ mouth }) => Math.hypot(AXIS[ix] - mouth.x, AXIS[iz] - mouth.z));
    const box = boxes[away.indexOf(Math.min(...away))];
    Object.assign(box, { ix0: Math.min(box.ix0, ix), ix1: Math.max(box.ix1, ix) });
    Object.assign(box, { iz0: Math.min(box.iz0, iz), iz1: Math.max(box.iz1, iz) });
  }
  return boxes.map(({ ix0, ix1, iz0, iz1 }) => {
    // And a line more all round, as what lies between two lines is made of both.
    const box = {
      ix0: Math.max(0, ix0 - 1),
      ix1: Math.min(GRID - 1, ix1 + 1),
      iz0: Math.max(0, iz0 - 1),
      iz1: Math.min(GRID - 1, iz1 + 1),
    };
    const columns = box.ix1 - box.ix0 + 1;
    const before = new Float32Array(columns * (box.iz1 - box.iz0 + 1));
    for (let i = 0; i < before.length; i++) before[i] = settled[pointIn({ ...box, columns }, i)];
    return { ...box, columns, before };
  });
}

// --- As plain data -------------------------------------------------------------------------

/** The roads and tracks a river can be forded on, so a ford can be sent as where its road is in this list. */
const FORD_PATHS = [...GRAVEL, ...TRACKS.map(track => track.path)];

/** The height field as plain data, to be stored (see pack.js): each ford names its river and its road by number. */
export function packField(field) {
  const fords = field.fords.map(ford => ({
    ...ford,
    river: RIVERS.indexOf(ford.river),
    path: FORD_PATHS.indexOf(ford.path),
  }));
  // The roads to the far lands are cut last, so all that need be kept of what was there is the few points they change.
  const farRoads = field.farRoads.map(({ before, ...box }) => {
    const changed = [...before.keys()].filter(i => before[i] !== field.heights[pointIn(box, i)]);
    return {
      ...box,
      size: before.length,
      at: Uint32Array.from(changed),
      was: Float32Array.from(changed, i => before[i]),
    };
  });
  return { ...field, fords, farRoads };
}

/** The grid point that point `i` of a box is. */
const pointIn = ({ ix0, iz0, columns }, i) => (iz0 + Math.floor(i / columns)) * GRID + ix0 + (i % columns);

/** The height field again from what packField() gave. */
export function unpackField(data) {
  const fords = data.fords.map(ford => ({ ...ford, river: RIVERS[ford.river], path: FORD_PATHS[ford.path] }));
  const farRoads = data.farRoads.map(({ size, at, was, ...box }) => {
    const before = Float32Array.from({ length: size }, (_, i) => data.heights[pointIn(box, i)]);
    at.forEach((i, k) => (before[i] = was[k]));
    return { ...box, before };
  });
  return { ...data, fords, farRoads };
}
