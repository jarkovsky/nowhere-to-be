// Where the scenery may be placed: the circles kept clear round every building and place, the
// tracks kept clear, and how steep the land is. Shared by the trees, rocks and flowers placed on
// the page (see scenery.js) and the long grass, which is placed in a worker (see longgrass.js).
import { farTakes } from './farlands.js';
import {
  inCrop,
  inOrchard,
  inDiscovery,
  LAKE,
  ROAD,
  ROAD_HALF_WIDTH,
  CREEK,
  BROOK,
  SPRING,
  OXBOW,
  CAMP_TRAIL,
  VALLEY_TRACKS,
  VALLEY_GRAVEL,
  VALLEY_PAVED,
  VALLAVIK,
  insideVallavik,
  VALLEY_RIVERS,
  DRIVEWAYS,
  clearForFireStation,
  onDriveway,
  RAILWAY,
  HALT,
  BRIDGES,
  FISHING,
  TUNNEL,
  WATERFALL,
  CAMP,
  CABIN,
  FARM,
  TOWER,
  WINDMILL,
  JETTY,
  ROADWORKS,
  HELIPAD,
  CHAPEL,
  SUMMIT,
  FIELDS,
  FARMSTEAD,
  SPAWN,
  DEPOT,
  VALLEY_RADIUS,
  HABITATS,
  SURFACES,
  TRACKS,
  GLADES,
  STRANDED,
  STRANDED_SPOTS,
  AIRFIELD,
  ROCK_GATE,
  ROCK_FIN,
  FJORD_VILLAGE,
  FARMS,
  HAYMAKING,
  VILLAGE,
  PONDS,
  DESERT,
  inFjord,
  onPaved,
  onGravel,
  nearRiver,
  lakeDistance,
} from './layout.js';
import { rescueTakes } from './rescuespots.js';
import { cutForFarRoad, terrainHeight, placementHeight } from './terrain.js';
import { desertTakes } from './sand.js';
import { lakelandTakes } from './lakeland.js';
import { critterTakes } from './critterplaces.js';
import { rocktownTakes } from './rocktown.js';
import { foothillsTakes } from './foothills.js';
import { mountainsTakes } from './mountains.js';
import { forestTakes } from './forest.js';
import { gorgeTakes } from './gorge.js';
import { newtownTakes } from './newtown.js';
import { beachTakes } from './beachground.js';
import { eastTook } from './island.js';

/** Circles kept clear of trees and rocks. */
export const CLEARINGS = [
  { x: SPAWN.x, z: SPAWN.z, r: 16 },
  { x: DEPOT.x, z: DEPOT.z, r: 26 },
  { x: CAMP.x, z: CAMP.z, r: 24 },
  { x: CABIN.x, z: CABIN.z, r: 14 },
  { x: TUNNEL.x, z: TUNNEL.z, r: 34 },
  ...BRIDGES.map(({ x, z, length }) => ({ x, z, r: length / 2 + 8 })),
  { x: WATERFALL.x, z: WATERFALL.z, r: 26 },
  { x: FARM.x, z: FARM.z, r: 40 },
  { x: TOWER.x, z: TOWER.z, r: 14 },
  { x: WINDMILL.x, z: WINDMILL.z, r: 20 },
  { x: JETTY.x - 4, z: JETTY.z, r: 16 },
  { x: HABITATS.sheep.x, z: HABITATS.sheep.z, r: 18 },
  { x: HABITATS.burrow.x, z: HABITATS.burrow.z, r: 10 },
  // Where the yeti hid: the glade stays, so no tree moves.
  { x: -78, z: -146, r: 10 },
  { ...RAILWAY.at((HALT.from + HALT.to) / 2), r: 24 },
  { ...ROADWORKS.path.at(0), r: 20 },
  { ...ROADWORKS.path.at(ROADWORKS.gravel), r: 40 },
  { x: HELIPAD.x, z: HELIPAD.z, r: 20 },
  { x: CHAPEL.x, z: CHAPEL.z, r: 9 },
  { x: SUMMIT.x, z: SUMMIT.z, r: 16 },
  { x: FISHING.x, z: FISHING.z, r: 15 },
  { x: FARMSTEAD.x, z: FARMSTEAD.z, r: 22 },
  { x: FIELDS.x, z: FIELDS.z, r: FIELDS.radius },
  { ...AIRFIELD.hangar, r: 22 },
  { ...AIRFIELD.tower, r: 12 },
  { x: ROCK_GATE.x, z: ROCK_GATE.z, r: ROCK_GATE.span },
  // Along the fin of rock out to the arch: its sides lean out a long way where it stands tall.
  ...ROCK_FIN.path.samples.filter((_, i) => i % 6 === 0).map(({ x, z }) => ({ x, z, r: 13 })),
  ...[...FJORD_VILLAGE.houses, ...FJORD_VILLAGE.boathouses].map(({ x, z }) => ({ x, z, r: 9 })),
  { x: FJORD_VILLAGE.church.x, z: FJORD_VILLAGE.church.z, r: 14 },
  ...FARMS.flatMap(farm => [
    { x: farm.x, z: farm.z, r: 28 },
    { x: farm.paddock.x, z: farm.paddock.z, r: farm.paddock.radius + 4 },
    ...(farm.sty ? [{ x: farm.sty.x, z: farm.sty.z, r: farm.sty.radius + 3 }] : []),
  ]),
  // By the middles of their plots, which stay where they are whatever stands on them.
  ...VILLAGE.houses.map(({ plot }) => ({ x: plot.x, z: plot.z, r: 10 })),
  { x: VILLAGE.clearing.x, z: VILLAGE.clearing.z, r: 14 },
  ...PONDS.filter(pond => pond !== DESERT.oasis).map(({ x, z, radius }) => ({ x, z, r: radius + 6 })),
  ...GLADES.map(glade => ({ ...glade, r: 4 })),
  ...STRANDED_SPOTS.map(({ x, z }) => ({ x, z, r: STRANDED.radius })),
  // The mud lies on the tracks, which are kept clear anyway.
  ...SURFACES.filter(p => p.id !== 'mud').map(p => ({ x: p.x, z: p.z, r: Math.max(p.rx, p.rz) + 4 })),
];

/**
 * The tracks that the trees, rocks and grass are kept off. The desert's track and its oasis are
 * left out of these and of the clearings: everything is tried in turn from the same run of random
 * numbers, so keeping something off them would move everything placed after it. The desert
 * clears its own ground instead (see desertTakes). The lakeland's road, tracks and beck are left
 * out in the same way, and it clears its own ground too (see lakelandTakes).
 */
export const PLACED_TRACKS = VALLEY_TRACKS.filter(track => !track.desert);

/** True near the middle of one of the gravel roads the scenery is kept off: the valley's own. */
export const onPlacedGravel = (x, z, distance) => onGravel(x, z, distance, VALLEY_GRAVEL);

/** The driveways the scenery is kept off, and those laid once it was placed (see DRIVEWAYS). */
const [PLACED_DRIVES, LATER_DRIVES] = [false, true].map(later =>
  DRIVEWAYS.filter(drive => Boolean(drive.later) === later),
);

/** The river the scenery is kept off at a point, if one of the valley's own is within `distance` (see nearRiver). */
export const nearPlacedRiver = (x, z, distance) => nearRiver(x, z, distance, VALLEY_RIVERS);

/** True in or just around a patch of mud. */
export const inMud = (x, z) =>
  SURFACES.some(p => p.id === 'mud' && ((x - p.x) / p.rx) ** 2 + ((z - p.z) / p.rz) ** 2 < 1.15 ** 2);

function nearWalkway({ start, end }, x, z, clearance) {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const t = Math.max(0, Math.min(1, ((x - start.x) * dx + (z - start.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - start.x - dx * t, z - start.z - dz * t) < clearance;
}

export function isClearGround(x, z, { road = 9 } = {}) {
  const r = Math.hypot(x, z);
  if (Math.abs(r - VALLEY_RADIUS - 1.8) < 4) return false;
  if (lakeDistance(x, z) < 2.2 && terrainHeight(x, z) < LAKE.level + 0.8) return false;
  if (CLEARINGS.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r)) return false;
  if (nearWalkway(HABITATS.deer, x, z, 5) || nearWalkway(HABITATS.ducks, x, z, 5)) return false;
  if (ROAD.isNear(x, z, road) || CAMP_TRAIL.isNear(x, z, 6) || RAILWAY.isNear(x, z, 9)) return false;
  if (PLACED_TRACKS.some(track => track.path.isNear(x, z, 5))) return false;
  if (onPaved(x, z, road, VALLEY_PAVED) || onPlacedGravel(x, z, road - 1) || onDriveway(x, z, 4, PLACED_DRIVES))
    return false;
  // The airfield's levelled ground is kept as open, mown grass.
  const { ground } = AIRFIELD;
  if (x > ground.x0 - 6 && x < ground.x1 + 6 && z > ground.z0 - 6 && z < ground.z1 + 6) return false;
  if (CREEK.isNear(x, z, 10)) return false;
  if (BROOK.isNear(x, z, 7) || Math.hypot(x - SPRING.x, z - SPRING.z) < SPRING.radius + 6) return false;
  if (OXBOW.path.isNear(x, z, 14)) return false;
  return !nearPlacedRiver(x, z, 11) && !inFjord(x, z, 3);
}

const [HAY_NEAR, HAY_FAR] = [20, 150].map(x => HAYMAKING.local(x, 8));

/**
 * True on the ground the haymaking works over, from the stack by the barn to the far side of its
 * field.
 */
export function inHayfield(x, z) {
  const [dx, dz] = [HAY_FAR.x - HAY_NEAR.x, HAY_FAR.z - HAY_NEAR.z];
  const along = Math.min(1, Math.max(0, ((x - HAY_NEAR.x) * dx + (z - HAY_NEAR.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - HAY_NEAR.x - along * dx, z - HAY_NEAR.z - along * dz) < 34;
}

/** The copper-coloured trees that ring the patch of fallen leaves, never on the road or a track. */
export function groveRing() {
  const grove = SURFACES.find(patch => patch.id === 'leaves');
  const found = [];
  for (let i = 0; i < 16 && found.length < 8; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.3;
    const x = grove.x + Math.cos(angle) * (grove.rx + 3);
    const z = grove.z + Math.sin(angle) * (grove.rz + 3);
    if (ROAD.nearest(x, z).distance < ROAD_HALF_WIDTH + 7) continue;
    if (TRACKS.some(track => track.path.nearest(x, z).distance < 6)) continue;
    found.push({ x, z, scale: 1.25 + (found.length % 3) * 0.1, rotation: angle * 3 });
  }
  return found;
}

/** Rise over run of the land at a point, as it was before the desert and the lakeland (see placementHeight). */
export function steepness(x, z) {
  const h = placementHeight(x, z);
  return Math.hypot(placementHeight(x + 1, z) - h, placementHeight(x, z + 1) - h);
}

/**
 * False where nothing grows that is placed out in the country: in the crop fields and a couple of
 * metres round them, in the desert, the orchard and the clearings round the places to discover,
 * round the village's fire station and on its driveways.
 */
export function growsAnywhere(x, z) {
  return (
    !farTakes(x, z) &&
    !cutForFarRoad(x, z) &&
    !inCrop(x, z, 2) &&
    !desertTakes(x, z) &&
    !inOrchard(x, z) &&
    !inDiscovery(x, z) &&
    !clearForFireStation(x, z) &&
    !onDriveway(x, z, 4, LATER_DRIVES)
  );
}

/**
 * True where the mountain tunnel takes the place of whatever the valley's scenery would put there:
 * under the mountain and a little way out from its foot, and along the roads into it. As in the
 * desert and the lakeland, what would stand there is still tried, from the same run of random
 * numbers as ever, and then left out.
 */
export function tunnelTakes(x, z) {
  if (Math.abs(x - VALLAVIK.x) > VALLAVIK.reach + 60 || Math.abs(z - VALLAVIK.z) > VALLAVIK.reach + 60) return false;
  // Wide enough round the foot that a tree fallen towards the mountain doesn't reach it.
  return insideVallavik(x, z) > -9 || VALLAVIK.roads.some(road => road.isNear(x, z, 10));
}

/**
 * The same for what the valley places: it doesn't grow in the lakeland, the rock town, the
 * foothills, the mountains, the forest, the harbour or the island either, which have their own (see
 * lakelandTakes, rocktownTakes, foothillsTakes, mountainsTakes, forestTakes, gorgeTakes, newtownTakes, beachTakes and
 * eastTook), nor on
 * the ground cut away for the harbour's road, under the tunnel's mountain, where someone waits to
 * be helped (see rescueTakes) or round an
 * animal's home (see critterTakes).
 */
export function grows(x, z) {
  return (
    growsAnywhere(x, z) &&
    !lakelandTakes(x, z) &&
    !rocktownTakes(x, z) &&
    !foothillsTakes(x, z) &&
    !mountainsTakes(x, z) &&
    !forestTakes(x, z) &&
    !gorgeTakes(x, z) &&
    !newtownTakes(x, z) &&
    !beachTakes(x, z) &&
    !eastTook(x, z) &&
    !tunnelTakes(x, z) &&
    !rescueTakes(x, z) &&
    !critterTakes(x, z)
  );
}
