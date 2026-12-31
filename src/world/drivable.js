// The world as the driving sees it (see stepDriving in core/driving.js): what the tyres are on,
// how high the ground is under them, where the car may go and what it can bump into.
import { createObstacleIndex } from '../core/collision.js';
import { clamp } from '../core/math.js';
import {
  CAMP_TRAIL,
  FROZENSEA,
  GRAVEL_HALF_WIDTH,
  ROAD,
  ROAD_HALF_WIDTH,
  TRACKS,
  onAirfield,
  onDriveway,
  onForecourt,
  onGravel,
  inRocktown,
  inVallavikTunnel,
  onPaved,
  rockiness,
  ruggedness,
  surfaceAt,
  islandSurface,
} from './layout.js';
import { stallKindAt } from './stall.js';
import { farLandAt, farWayAt } from './farlands.js';
import { mountainsSurface } from './mountains.js';
import { beachSand, beachSurf } from './beachground.js';
import { insideMountainMine } from './mineplan.js';
import {
  boulderLift,
  drivingHeight,
  highSnow,
  isDriveable,
  onDeck,
  onFin,
  snowCover,
  wadingDepth,
  waterDepth,
} from './terrain.js';

/**
 * The made way at a point, if any: tarmac (`road`), the valley trail and the gravel roads
 * (`gravel`), or a dirt track (`track`). Tracks over rocky ground are rock.
 */
function wayUnder(x, z) {
  if (onPaved(x, z, ROAD_HALF_WIDTH + 0.6) || onAirfield(x, z)) return 'road';
  if (onDriveway(x, z, 0.4) || onForecourt(x, z)) return 'road';
  if (ROAD.isNear(x, z, ROAD_HALF_WIDTH + 0.6) || CAMP_TRAIL.isNear(x, z, 2.6)) return 'gravel';
  if (onGravel(x, z, GRAVEL_HALF_WIDTH + 0.4)) return 'gravel';
  const far = farWayAt(x, z, 0.4);
  if (far) return far.kind;
  if (rockiness(x, z) > 0.5) return null;
  if (TRACKS.some(track => track.path.isNear(x, z, 2))) return 'track';
  return null;
}

/**
 * What the tyres are on, for grip and speed. A deck (a bridge, a causeway, a jetty) is driven
 * as the way it carries, and snow on a road or a track is packed down.
 */
export function surfaceUnder(x, z, from = Infinity) {
  if (onDeck(x, z, from)) return wayUnder(x, z) ?? 'road';
  // The mountain tunnel is asphalt from wall to wall, and all across the hall.
  if (inVallavikTunnel(x, z)) return 'road';
  // The mine's floor is dry gravel, through the bores and all across the hall.
  if (insideMountainMine(x, z)) return 'gravel';
  if (waterDepth(x, z) > 0.15) return 'water';
  const stall = stallKindAt(x, z);
  if (stall) return stall;
  const patch = surfaceAt(x, z);
  if (patch === 'leaves' || patch === 'mud') return patch;
  // In the mountains the snow is packed on the road and the tracks, and the lake is ice.
  const mountains = mountainsSurface(x, z);
  if (mountains) return mountains === 'drift' && farWayAt(x, z, 0.4) ? 'packed' : mountains;
  // The thick ice by the frozen sea's northern shore is as slippery as a frozen lake.
  if (x > 1660 && FROZENSEA.offIce(x, z) < 0 && x > FROZENSEA.shoreX(z)) return 'snow';
  const way = wayUnder(x, z);
  // The roads to the far lands are kept open over their passes.
  if (snowCover(x, z) > 0.5) return highSnow(x, z) > 0.5 && !farWayAt(x, z, 0.4) ? 'snow' : way ? 'packed' : 'drift';
  if (way && way !== 'track') return way;
  if (rockiness(x, z) > 0.5) return 'rock';
  // The island's cinders slow a car on its tracks as well; its lava is crawled over off them.
  const island = islandSurface(x, z);
  if (island === 'cinders') return island;
  // On the beach's sand its tracks are no firmer than the rest of it.
  const beach = beachSand(x, z);
  if (beach) return beach;
  if (way) return way;
  if (island) return island;
  const far = farLandAt(x, z)?.surface(x, z);
  if (far) return far;
  return patch === 'sand' ? 'sand' : 'grass';
}

/** How bumpy the country is, from 0 to 1: the rugged ground round the rough trail, and the rock town's heath. */
export function bumpsUnder(x, z) {
  return Math.max(ruggedness(x, z), inRocktown(x, z) ? 0.5 : 0);
}

/** Rise over run along `heading` on the surface `height(x, z)`; positive means uphill. */
function slopeAlong(height, x, z, heading) {
  const dx = -Math.sin(heading) * 1.5;
  const dz = -Math.cos(heading) * 1.5;
  return (height(x + dx, z + dz) - height(x - dx, z - dz)) / 3;
}

/** How far apart the points are that the way ahead is followed by (see gradeAhead), in metres. */
const STRIDE = 1.5;

/**
 * How steeply the surface something at (x, z), `y` high, is on climbs over the next `reach` metres
 * along `heading` (negative downhill). It is followed a stride at a time, so that up on the rock fin,
 * or a deck that things pass under, it is the way along the top that counts and not the ground far
 * below; and where that way bends, it is followed as far as the edge.
 */
export function gradeAhead(x, z, y, heading, reach) {
  const raised = (px, pz, from) => onFin(px, pz, from) || onDeck(px, pz, from);
  const start = drivingHeight(x, z, y);
  const up = raised(x, z, start);
  const strides = Math.ceil(reach / STRIDE);
  let level = start;
  let grade = 0;
  for (let i = 1; i <= strides; i++) {
    const along = (reach * i) / strides;
    const [px, pz] = [x - Math.sin(heading) * along, z - Math.cos(heading) * along];
    const next = drivingHeight(px, pz, level);
    if (up && level - next > STRIDE && !raised(px, pz, level)) break;
    level = next;
    grade = (level - start) / along;
  }
  return clamp(grade, -0.8, 0.9);
}

/**
 * The world for the car `state` to drive in. `obstacles` is everything solid that stands still
 * (a list, or an index of one already made), `dynamic` the list of what moves and can be bumped
 * into, `cropAt(x, z)` says where crops stand, `paved(x, z)` where new tarmac has been laid on the ground, and `wetness()` how wet the ground is, from 0 to 1.
 * The surface is the one at the car's own level (`state.y`), where one runs over another.
 */
export function createDrivingWorld(
  state,
  { obstacles = [], dynamic = [], cropAt = () => false, paved = () => false, wetness = () => 0 } = {},
) {
  const height = (x, z) => drivingHeight(x, z, state.y);
  // The surface last worked out. The driving asks where the car is at the start of a step,
  // which is often just where something else asked a moment before.
  const last = { x: NaN, z: NaN, y: NaN, kind: 'grass' };
  return {
    obstacles: Array.isArray(obstacles) ? createObstacleIndex(obstacles) : obstacles,
    dynamic,
    surface(x, z) {
      if (x !== last.x || z !== last.z || state.y !== last.y) {
        last.kind = onFin(x, z, state.y)
          ? 'track'
          : cropAt(x, z)
            ? 'crop'
            : paved(x, z)
              ? 'road'
              : surfaceUnder(x, z, state.y);
        last.x = x;
        last.z = z;
        last.y = state.y;
      }
      return last.kind;
    },
    slope: (x, z, heading) => slopeAlong(height, x, z, heading),
    bumps: bumpsUnder,
    height,
    boulderLift,
    isDriveable,
    waterDepth: (x, z) => wadingDepth(x, z, state.y),
    surf: beachSurf,
    wetness,
  };
}
