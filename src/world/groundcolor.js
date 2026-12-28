// The colour of the ground at every grid point, and which way it faces there, worked out from the
// height field and the layout alone, so it can be worked out ahead of time (see compile.js) and
// drawn on the page (see ground.js).
import * as THREE from 'three';
import { beachColor } from './beachground.js';
import { compiled } from './compiled.js';
import { createRandom, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import {
  LAKE,
  CREEK,
  BROOK,
  OXBOW,
  FJORD,
  VALLEY_RADIUS,
  LAKELAND,
  inLakeland,
  ROCKTOWN,
  TRACKS,
  inRocktown,
  FOOTHILLS,
  inFoothills,
  FOREST,
  FROZENSEA,
  inForest,
  GORGE,
  inGorge,
  NEWTOWN,
  GRAVEL_HALF_WIDTH,
  ROUGH_GROUND,
  SURFACES,
  WORN_GROUND,
  STRANDED_SPOTS,
  inFjord,
  insideVallavik,
  nearRiver,
  rockiness,
  ruggedness,
  gullyDepth,
  lakeDistance,
  desertness,
  winterness,
  HARBOUR,
  inHarbour,
  inNewtown,
  ISLAND,
  SEA,
} from './layout.js';
import { AXIS, GRID, heights, highSnow, terrainHeight, waterLevel } from './terrain.js';
import {
  addedLine,
  foothillsHold,
  forestHold,
  gorgeHold,
  gridCoordinate,
  harbourHold,
  lakelandHold,
  rocktownHold,
} from './heightfield.js';
import { desertGround } from './sand.js';
import { coastRock, winterGround } from './snow.js';
import { inMountains } from './layout.js';
import { BORDER } from './landsite.js';
import { passAt, passGround } from './passes.js';
import { BUILDING, LAWNS, portLawn, townPlotAt } from './townground.js';

/** The ground's colours have random numbers of their own, for the specks of variation in them. */
const GROUND_SEED = 5339;

// Autumn: golden meadows with broad patches of green and of amber, paler straw high up, and warm
// grey rock. The colours are few and clear, and the patches large, so that where two of them meet
// there is little of the dull tone between them.
const GROUND = {
  meadow: new THREE.Color('#cda656'),
  lush: new THREE.Color('#7b9a4a'),
  dry: new THREE.Color('#dfbb6e'),
  russet: new THREE.Color('#bd9052'),
  high: new THREE.Color('#bb9d58'),
  rock: new THREE.Color('#9c958b'),
  alpine: new THREE.Color('#aca69c'),
  shore: new THREE.Color('#e0d09c'),
  bank: new THREE.Color('#b9ad8c'),
  snow: new THREE.Color('#eef1ea'),
  leaves: new THREE.Color('#bd8d4e'),
  mud: new THREE.Color('#7a6446'),
  stone: new THREE.Color('#b3a891'),
  gravel: new THREE.Color('#c3b9a0'),
  // The rock town: pale sand under thin pale grass, heather and bilberry gone brown and purple,
  // ochre-grey sandstone, a sandy beach and dark peat round the marsh pond and in the bogs.
  sand: new THREE.Color('#d6c28e'),
  thin: new THREE.Color('#a59f58'),
  litter: new THREE.Color('#6e6542'),
  heather: new THREE.Color('#93727a'),
  bilberry: new THREE.Color('#a05a3a'),
  lichen: new THREE.Color('#9c9a7c'),
  sandstone: new THREE.Color('#a99d86'),
  ochre: new THREE.Color('#9e8160'),
  beach: new THREE.Color('#e2d2a0'),
  peat: new THREE.Color('#5f4c36'),
  // The forest: moss and fallen needles under the spruces, dark peat and pale sphagnum on the bog
  // with heather, granite where it is steep, and the dark silt under the canal's water.
  moss: new THREE.Color('#4d6b33'),
  needles: new THREE.Color('#6b5638'),
  bogMoss: new THREE.Color('#8d8a4c'),
  silt: new THREE.Color('#3b3627'),
  granite: new THREE.Color('#8a8a86'),
  // The foothills' pale beds, and the brown-grey gneiss of the lakeland's mountains.
  limestone: new THREE.Color('#bfb49c'),
  gneiss: new THREE.Color('#928778'),
};
/** The hard trail's pitches in the rock town: where each starts, which way it runs and how long it is. */
const PITCHES = ROCKTOWN.pitches.map(pitch => {
  const trail = TRACKS.find(track => track.id === pitch.track).path;
  const [from, to] = [trail.at(pitch.from), trail.at(pitch.to)];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  return { ...pitch, x: from.x, z: from.z, dx: (to.x - from.x) / length, dz: (to.z - from.z) / length, length };
});
const rockTone = new THREE.Color();
const forestTone = new THREE.Color();
/** The forest's road and tracks, how far out from the middle of each nothing grows, and its rough stretches. */
const FOREST_WAYS = [
  { path: FOREST.road, half: GRAVEL_HALF_WIDTH + 0.4 },
  ...TRACKS.filter(track => track.id.startsWith('forest')).map(track => ({ path: track.path, half: track.width / 2 })),
];
const FOREST_ROUGH = ROUGH_GROUND.filter(entry => entry.laid === 'forest');
const gorgeTone = new THREE.Color();
/** The gorge's road and tracks, how far out from the middle of each nothing grows. */
const GORGE_WAYS = [
  { path: GORGE.road, half: GRAVEL_HALF_WIDTH + 0.4 },
  ...TRACKS.filter(track => track.laid === 'gorge').map(track => ({ path: track.path, half: track.width / 2 })),
];
/** Ground worn bare or covered over (see WORN_GROUND), and the mud in the stranded travellers' ditches. */
export const BARE_GROUND = [
  ...WORN_GROUND,
  ...STRANDED_SPOTS.map(({ x, z }) => ({ x, z, r: 3, soft: 2.5, color: '#5f4a33' })),
];
/** The same with its colours made. */
const WORN = BARE_GROUND.map(patch => ({ ...patch, color: new THREE.Color(patch.color) }));

/**
 * The colour of the rock town's ground at a point inside its fence, into `out`, and how grassy it
 * is: the heath and the plateau are thin pale grass with sand showing through, pine needles under
 * the woods and patches of heather and bilberry, the plateau is barer, and the hard trail's slabs
 * are bare sandstone and its bogs dark peat. No random
 * numbers are drawn, so the rest of the ground keeps its own.
 */
function rocktownGround(x, z, h, out) {
  // Thin pale grass, with bare sand showing through in patches, and pine needles under the woods.
  out
    .copy(GROUND.thin)
    .lerp(GROUND.sand, 0.12 + 0.6 * smoothstep(fractalNoise(x / 62 + 2.2, z / 62 + 5.1, 2, 557), 0.52, 0.66));
  const woods = smoothstep(fractalNoise(x / 130 + 4.1, z / 130 + 8.6, 2, 547), 0.4, 0.66);
  out.lerp(GROUND.litter, woods * 0.55);
  const heather = smoothstep(fractalNoise(x / 78 + 6.3, z / 78 + 1.9, 2, 559), 0.56, 0.67);
  out.lerp(GROUND.heather, heather * 0.55);
  const bilberry = smoothstep(fractalNoise(x / 46 + 0.4, z / 46 + 7.7, 2, 563), 0.62, 0.72);
  out.lerp(GROUND.bilberry, bilberry * 0.35);
  // The plateau is barer than the heath below it, with lichen on the sand.
  const high = smoothstep(h, ROCKTOWN.heath + 12, ROCKTOWN.heath + 30);
  out.lerp(GROUND.lichen, high * 0.3);
  let grass = (0.6 - 0.2 * high) * (1 - heather * 0.5);
  for (const pitch of PITCHES) {
    if (Math.abs(x - pitch.x) > 40 || Math.abs(z - pitch.z) > 40) continue;
    const u = (x - pitch.x) * pitch.dx + (z - pitch.z) * pitch.dz;
    const v = Math.abs(-(x - pitch.x) * pitch.dz + (z - pitch.z) * pitch.dx);
    const on = (1 - smoothstep(Math.max(-u, u - pitch.length, 0), 1, 4)) * (1 - smoothstep(v, 9, 14));
    out.lerp(pitch.kind === 'slab' ? GROUND.sandstone : GROUND.peat, on * 0.85);
    grass *= 1 - on;
  }
  return grass;
}

/**
 * The forest's ground, into `out`: moss and fallen needles under the trees, darker where they stand
 * thick and greener in the glades, the yards' and the clearings' grass, peat with pale sphagnum and
 * heather out on the bog, and dark silt under the canal's water and the pool's. Returns how grassy it
 * is. No random numbers are drawn, so the rest of the ground keeps its own.
 */
function forestColor(x, z, h, out) {
  const glade = smoothstep(fractalNoise(x / 90 + 1.7, z / 90 + 5.3, 2, 6333), 0.62, 0.74);
  const needles = smoothstep(fractalNoise(x / 37 + 4.4, z / 37 + 0.6, 2, 6341), 0.42, 0.62);
  out.copy(GROUND.moss).lerp(GROUND.needles, needles * 0.8);
  // Darker under the trees, as little light gets down to the floor of the woods.
  out.multiplyScalar(0.7 + 0.3 * glade);
  out.lerp(GROUND.lush, glade * 0.3);
  // Low grass stands on the green ground between the trees, and in patches where needles lie.
  const patch = smoothstep(fractalNoise(x / 27 + 8.2, z / 27 + 3.9, 2, 6349), 0.5, 0.64);
  out.lerp(GROUND.lush, patch * needles * 0.22);
  let grass = Math.max((1 - needles) * 0.34, patch * 0.36, glade * 0.6);
  const open = FOREST.clearings.reduce(
    (most, c) => Math.max(most, 1 - smoothstep(Math.hypot(x - c.x, z - c.z), c.r * 0.6, c.r)),
    0,
  );
  if (open > 0) {
    out.lerp(GROUND.lush, open * 0.6).lerp(GROUND.meadow, open * 0.18);
    grass = Math.max(grass, open * 0.9);
  }
  const bog = FOREST.bogOut(x, z);
  if (bog < 12) {
    const wet = 1 - smoothstep(bog, 0, 12);
    out.lerp(GROUND.peat, wet * 0.8);
    out.lerp(GROUND.bogMoss, wet * 0.5 * smoothstep(fractalNoise(x / 9 + 2.1, z / 9 + 7.3, 2, 6343), 0.45, 0.65));
    out.lerp(GROUND.heather, wet * 0.6 * smoothstep(fractalNoise(x / 14 + 5.5, z / 14 + 1.2, 2, 6347), 0.55, 0.7));
    grass *= 1 - wet;
  }
  // Nothing grows on the road and the tracks, worn to bare earth, nor on the rough stretches.
  // The grass has a finer mask of the ways of its own (see clearedGround in scenery.js), but none of
  // the rough stretches: the ground's grid is coarse out here, its cells about 4.5 m across, so none
  // is left within a cell's width of those, or it would show between the cells on them.
  for (const { path, half } of FOREST_WAYS) {
    if (path.isNear(x, z, half + 2)) grass *= smoothstep(path.nearest(x, z).distance, half, half + 2);
  }
  for (const { path, half, from, to } of FOREST_ROUGH) {
    if (!path.isNear(x, z, half + 6)) continue;
    const { s, side } = path.nearest(x, z);
    if (s > from - 7 && s < to + 7) grass *= smoothstep(Math.abs(side), half + 5.5, half + 6);
  }
  const { canal } = FOREST;
  if (canal.path.isNear(x, z, 6) || FOREST.poolOut(x, z) < 4) {
    const near = Math.min(canal.path.nearest(x, z).distance - 1.5, FOREST.poolOut(x, z));
    const under = 1 - smoothstep(near, 0, 2.5);
    out.lerp(GROUND.silt, under);
    grass *= 1 - under;
  }
  return grass;
}

/**
 * The gorge's ground, into `out`: fallen leaves and needles under the autumn woods, darker where they
 * stand thick and mossy here and there, and grass in the clearings round the castle, the yard, the
 * landings and the campers' meadow. Returns how grassy it is. No random numbers are drawn, so the
 * rest of the ground keeps its own.
 */
function gorgeColor(x, z, h, out) {
  const glade = smoothstep(fractalNoise(x / 80 + 3.3, z / 80 + 6.1, 2, 6461), 0.6, 0.74);
  out
    .copy(GROUND.leaves)
    .lerp(GROUND.needles, smoothstep(fractalNoise(x / 33 + 1.2, z / 33 + 4.8, 2, 6463), 0.4, 0.62) * 0.7);
  const moss = smoothstep(fractalNoise(x / 19 + 7.4, z / 19 + 2.6, 2, 6467), 0.52, 0.68);
  out.lerp(GROUND.moss, moss * 0.45);
  // Darker under the trees, as little light gets down to the floor of the woods.
  out.multiplyScalar(0.74 + 0.26 * glade);
  out.lerp(GROUND.meadow, glade * 0.35);
  // Grass stands on the greener patches between the trees, and here and there where leaves lie.
  const patch = smoothstep(fractalNoise(x / 25 + 2.7, z / 25 + 8.8, 2, 6473), 0.5, 0.64);
  out.lerp(GROUND.meadow, patch * 0.2);
  let grass = Math.max(moss * 0.4, patch * 0.38, glade * 0.48);
  const open = GORGE.clearings.reduce(
    (most, c) => Math.max(most, 1 - smoothstep(Math.hypot(x - c.x, z - c.z), c.r * 0.5, c.r)),
    0,
  );
  if (open > 0) {
    out.lerp(GROUND.meadow, open * 0.6).lerp(GROUND.lush, open * 0.2);
    grass = Math.max(grass, open * 0.8);
  }
  // The castle's courtyard is paved with grey stone.
  const { castle } = GORGE;
  const court = 1 - smoothstep(Math.hypot(x - castle.x, z - castle.z), castle.walls - 2, castle.walls - 1);
  if (court > 0) {
    out.lerp(GROUND.stone, court * 0.85).lerp(GROUND.granite, court * 0.3 * valueNoise(x / 1.6, z / 1.6, 6469));
    grass *= 1 - court;
  }
  // Nothing grows on the road and the tracks (see clearedGround in scenery.js, whose mask is finer).
  for (const { path, half } of GORGE_WAYS) {
    if (path.isNear(x, z, half + 2)) grass *= smoothstep(path.nearest(x, z).distance, half, half + 2);
  }
  return grass;
}

/**
 * The new town's ground: new lawns in its gardens, some greener and some yellowed by the summer, trodden earth
 * with hollows still wet from the rain on its building plots, and rough grass between.
 */
const TOWN = {
  lawn: new THREE.Color('#7f9a4b'),
  fresh: new THREE.Color('#93a552'),
  rough: new THREE.Color('#a39d56'),
  earth: new THREE.Color('#94795a'),
  dug: new THREE.Color('#6d5741'),
  dusty: new THREE.Color('#b09a78'),
};

/** The colour of the new town's ground inside its fence, into `out`. Returns how much grass there is: little where it is mown. */
function newtownColor(x, z, out) {
  out
    .copy(TOWN.rough)
    .lerp(TOWN.lawn, smoothstep(valueNoise(x / 16, z / 16, 6541), 0.3, 0.7) * 0.6)
    .lerp(GROUND.dry, smoothstep(valueNoise(x / 9, z / 9, 6551), 0.55, 0.85) * 0.4);
  let grass = 0.45 + 0.25 * valueNoise(x / 12, z / 12, 6552);
  const on = townPlotAt(x, z);
  const { circus } = NEWTOWN;
  if (on && LAWNS.has(on.plot.kind)) {
    // Each garden's lawn is of an age of its own.
    out
      .copy(TOWN.lawn)
      .lerp(TOWN.fresh, valueNoise(on.plot.id * 1.7, 3.3, 6545))
      .lerp(GROUND.lush, valueNoise(x / 6, z / 6, 6543) * 0.45)
      .lerp(GROUND.dry, smoothstep(valueNoise(x / 7, z / 7, 6546), 0.55, 0.85) * 0.35);
    grass = 0.2 + 0.05 * valueNoise(x / 5, z / 5, 6544);
  } else if (Math.hypot(x - circus.x, z - circus.z) < circus.radius) {
    // The roundabout's island.
    out.copy(TOWN.lawn).lerp(GROUND.lush, valueNoise(x / 4, z / 4, 6550) * 0.6);
    grass = 0.25;
  } else if (on && BUILDING.has(on.plot.kind)) {
    const { plot, lx, lz } = on;
    out
      .copy(TOWN.earth)
      .lerp(TOWN.dusty, smoothstep(valueNoise(x / 8, z / 8, 6547), 0.45, 0.8) * 0.7)
      .lerp(TOWN.dug, smoothstep(valueNoise(x / 7, z / 7, 6548), 0.55, 0.8) * 0.75);
    if (plot.kind === 'dig') out.lerp(TOWN.dug, 0.4);
    // It is greening over again along its edges, where nobody drives.
    const edge = Math.min(plot.width / 2 - Math.abs(lx), plot.depth + lz, 1.5 - lz);
    const green = (1 - smoothstep(edge, 1, 6)) * smoothstep(valueNoise(x / 6, z / 6, 6549), 0.38, 0.62);
    out.lerp(TOWN.rough, green * 0.7);
    grass = green * 0.42;
  }
  const { playground } = NEWTOWN;
  if (x > playground.x0 && x < playground.x1 && z > playground.z0 && z < playground.z1) out.copy(TOWN.lawn);
  // Beside the gravel streets, where the pavements are still to be laid, the ground is bare.
  for (const path of NEWTOWN.gravel) {
    if (!path.isNear(x, z, 7.5)) continue;
    const bare = 1 - smoothstep(path.nearest(x, z).distance, 5, 7.5);
    out.lerp(TOWN.earth, bare);
    grass *= 1 - bare;
  }
  return grass;
}

/** Up the neck to the new town the valley's meadow goes on, greener in the shade of the mountains, over what `out` has. */
function neckColor(x, z, out) {
  out.lerp(TOWN.rough, 0.55 + 0.35 * valueNoise(x / 21, z / 21, 6553));
  return 0.6 + 0.3 * valueNoise(x / 15, z / 15, 6554);
}

/**
 * The slope the harbour's town stands on, over the meadow in `out`: short coast grass that the wind has bleached, greener in the
 * hollows, and mown lawns round the houses. North of the town, where there is only rock and quay, it
 * thins out.
 */
function portColor(x, z, out) {
  out
    .lerp(EAST.bent, 0.9)
    .lerp(EAST.pasture, smoothstep(valueNoise(x / 34, z / 34, 921), 0.25, 0.7) * 0.6)
    .lerp(GROUND.russet, smoothstep(valueNoise(x / 19, z / 19, 922), 0.6, 0.85) * 0.3);
  const lawn = portLawn(x, z);
  eastTone.copy(TOWN.lawn).lerp(TOWN.fresh, valueNoise(x / 7, z / 7, 923));
  out.lerp(eastTone, lawn * 0.9);
  const wild = 0.5 + 0.3 * valueNoise(x / 13, z / 13, 924);
  return lerp(wild, 0.23, lawn) * smoothstep(z, -30, -4);
}

/** The foothills' fields: mown hay, stubble where the grain was cut, rape in flower and the orchard's grass. */
const FIELD_COLORS = {
  hay: [new THREE.Color('#b3a466'), new THREE.Color('#c3b375')],
  grain: [new THREE.Color('#dccb90'), new THREE.Color('#cfbc7e')],
  rape: [new THREE.Color('#e8ce4b'), new THREE.Color('#dcc23f')],
  orchard: [new THREE.Color('#7b8946'), new THREE.Color('#8b9450')],
};

/**
 * The foothills' ground, into `out`, which holds the meadow's colour: the valley's autumn grass,
 * browner only high up in the mountains round them, the fields in the colours of the valley's, and
 * bare stone in the quarry. Returns how grassy it is.
 */
function footColor(x, z, h, out) {
  if (h > 80) out.lerp(GROUND.high, Math.min(1, (h - 80) / 60));
  const plot = FOOTHILLS.plotAt(x, z, 2);
  if (plot) {
    const { a, c } = FOOTHILLS.local(x, z);
    // In stripes a few metres wide along the rows, and softly at the edges.
    const [first, second] = FIELD_COLORS[plot.kind];
    const edge = Math.min(a - plot.a0, plot.a1 - a, c - plot.c0, plot.c1 - c);
    const stripe = Math.floor((c - plot.c0) / 4.4) % 2;
    out.lerp(stripe ? second : first, 0.85 * smoothstep(edge, -2, 1.5));
    return plot.kind === 'grain' || plot.kind === 'rape' ? 0 : 0.5;
  }
  const { a, c } = FOOTHILLS.local(x, z);
  if (FOOTHILLS.quarry.on(a, c, 2)) {
    out.lerp(GROUND.gravel, 0.8).lerp(GROUND.stone, 0.4 * valueNoise(x / 5, z / 5, 571));
    return 0;
  }
  return 1;
}

// The mountains' crags: dark rock and paler rock.
const CRAG = { dark: new THREE.Color('#596170'), pale: new THREE.Color('#8b909a') };

/**
 * The mountains' crags, into `out`, as far as it is winter there (`winter`): bare rock where the
 * ground is too steep for snow to lie, in bands that follow the height as layered rock does, so
 * that a cliff isn't streaked from top to bottom, with snow lying along the odd ledge. How steep
 * it is goes by the slope over a few grid points either way, so that the snow fades into the rock
 * at the foot of a cliff rather than ending in a row of teeth. It looks no further than the border,
 * past which a far land's ground would be worked out for it.
 */
function mountainsCrag(x, z, h, winter, out) {
  const reach = 9;
  const dx = (terrainHeight(x + reach, z) - terrainHeight(x - reach, z)) / (2 * reach);
  const [north, south] = [Math.max(z - reach, -BORDER), z + reach];
  const dz = (terrainHeight(x, south) - terrainHeight(x, north)) / (south - north);
  const broad = 1 / Math.sqrt(1 + dx * dx + dz * dz);
  const steep = smoothstep(broad, 0.84, 0.64);
  if (steep <= 0) return;
  const band = valueNoise(h / 5.5 + x / 140, z / 140 + h / 37, 931);
  const ledge = smoothstep(valueNoise(h / 2.6, (x + z) / 70, 937), 0.6, 0.78) * (1 - smoothstep(broad, 0.62, 0.5));
  out.lerp(rockTone.copy(CRAG.dark).lerp(CRAG.pale, smoothstep(band, 0.3, 0.7)), steep * (1 - ledge) * winter * 0.9);
}

/** The colours of the harbour's ground and the island's. */
const EAST = {
  concrete: new THREE.Color('#a4a39c'),
  stain: new THREE.Color('#8b8a83'),
  cliff: new THREE.Color('#6c6a66'),
  blackSand: new THREE.Color('#3b3836'),
  cinders: new THREE.Color('#473732'),
  scoria: new THREE.Color('#614134'),
  lava: new THREE.Color('#38342f'),
  moss: new THREE.Color('#77824c'),
  pasture: new THREE.Color('#7d8f4c'),
  bent: new THREE.Color('#b4a464'),
  basalt: new THREE.Color('#4d4b48'),
  rust: new THREE.Color('#7a4530'),
  sulphur: new THREE.Color('#b9a24a'),
  scorched: new THREE.Color('#2e2421'),
};
const eastTone = new THREE.Color();
const portTone = new THREE.Color();

/**
 * The harbour's and the island's ground, over what groundColor() has made of it, into `out`:
 * concrete over the quays, the dry dock and the slipway; on the island, short green pasture on the
 * old ground, loose dark cinders on the cone, black lava furred with moss, black sand on the beach
 * and dark basalt on the cliffs. Draws no random numbers, so it moves nothing placed after the
 * ground. Returns how much of the grass is left.
 */
function eastGround(x, z, h, up, out) {
  if (x < 1000) return 1;
  const steep = smoothstep(up, 0.86, 0.7);
  const { dock, slipway, breakwater, mole } = HARBOUR;
  const concrete =
    z > -440 &&
    z < 860 &&
    (HARBOUR.onFlat(x, z) ||
      ISLAND.onFlat(x, z) ||
      dock.within(x, z) ||
      (x > slipway.x0 && x < HARBOUR.front + 2 && z > slipway.z0 && z < slipway.z1) ||
      (h > SEA.level + 2 && breakwater.isNear(x, z, mole.half + 0.6)));
  if (concrete) {
    const stained = smoothstep(valueNoise(x / 14, z / 14, 911), 0.55, 0.85) * 0.5;
    out.copy(EAST.concrete).lerp(EAST.stain, stained + (valueNoise(x / 3.1, z / 3.1, 912) - 0.5) * 0.15);
    return 0;
  }
  // The cliffs along the mainland's coast are dark, weathered rock.
  const inland = x > 1400 && z > 200 && z < 920 ? ISLAND.shore(x, z) : -Infinity;
  if (inland < -40) {
    out.lerp(EAST.cliff, steep * (1 - smoothstep(HARBOUR.shoreAt(z) - x, 50, 140)) * 0.75);
    return 1;
  }
  // The old ground: pasture, greener than the mainland's, and basalt where it is steep.
  out.copy(EAST.pasture).lerp(GROUND.lush, valueNoise(x / 40, z / 40, 913) * 0.5);
  let grass = 1;
  // The cone: cinders all over, redder in patches, with the pasture creeping up round its foot.
  const { cone, lava } = ISLAND;
  const onCone = 1 - smoothstep(Math.hypot(x - cone.x, z - cone.z), cone.foot - 14, cone.foot + 8);
  if (onCone > 0) {
    eastTone.copy(EAST.cinders).lerp(EAST.scoria, smoothstep(valueNoise(x / 18, z / 18, 914), 0.45, 0.8) * 0.8);
    out.lerp(eastTone, onCone);
    grass *= 1 - onCone;
  }
  // The lava: black rock, with moss on it here and there in soft patches.
  const onLava = 1 - smoothstep(lava.reach(x, z) + (valueNoise(x / 9, z / 9, 915) - 0.5) * 0.3, 0.9, 1.15);
  if (onLava > 0) {
    eastTone.copy(EAST.lava).lerp(EAST.moss, smoothstep(valueNoise(x / 6, z / 6, 916), 0.6, 0.9) * 0.45);
    out.lerp(eastTone, onLava);
    grass *= 1 - onLava;
  }
  out.lerp(EAST.basalt, steep * 0.9);
  grass *= 1 - steep;
  // Round the crater's rim the cinders are rusty with the heat, and the inner walls streaked with
  // sulphur above the lava lake (see volcano.js), and scorched dark down by it.
  const fromMiddle = Math.hypot(x - cone.x, z - cone.z);
  if (fromMiddle < cone.rim + 8) {
    out.lerp(EAST.rust, (1 - smoothstep(fromMiddle, cone.rim + 1, cone.rim + 8)) * 0.6);
    const streaks = smoothstep(valueNoise(x / 5, z / 8, 917), 0.62, 0.82);
    const walls =
      smoothstep(fromMiddle, cone.rim - 12, cone.rim - 6) * (1 - smoothstep(fromMiddle, cone.rim - 1, cone.rim + 2));
    out.lerp(EAST.sulphur, streaks * walls * 0.45);
    out.lerp(EAST.scorched, (1 - smoothstep(fromMiddle, cone.rim - 15, cone.rim - 9)) * 0.8);
  }
  // Down at the shore, and under the water: black sand where the shore is gentle, dark stones under the cliffs.
  const low = 1 - smoothstep(h, SEA.level + 0.6, SEA.level + 3);
  if (low > 0) {
    eastTone.copy(EAST.blackSand).lerp(EAST.basalt, ISLAND.cliffness(x, z));
    out.lerp(eastTone, low);
    grass *= 1 - low;
  }
  return grass;
}

/** The colours of the frozen sea's shores: bare thick ice, ice deep inside the glacier, and snow driven hard and swept. */
const POLAR = {
  ice: new THREE.Color('#bcd9e8'),
  glacier: new THREE.Color('#a9cfe3'),
  packed: new THREE.Color('#d3dde3'),
};

/**
 * The ground of the frozen sea's shores (see FROZENSEA in layout.js), over the snow already in `out`:
 * dark crags along the cliffs, the snow trodden hard behind the ice harbour's quay, blue ice showing
 * through where the wind keeps the thick ice clear, and the glacier with blue in its hollows.
 * Returns how much of the grass is left.
 */
function polarGround(x, z, h, winter, out) {
  const { south, north, level } = FROZENSEA;
  if (h > level + 3 && FROZENSEA.glacierOut(x, z) > 0) mountainsCrag(x, z, h, winter, out);
  const { x0, x1, z0, z1 } = south.flat;
  if (x > x0 - 2 && x < x1 + 1 && z > z0 && z < z1) {
    out.lerp(POLAR.packed, 0.45 + 0.35 * valueNoise(x / 7, z / 7, 7331));
    return 0;
  }
  if (z > -1250) return 1;
  if (FROZENSEA.glacierOut(x, z) < 0) {
    out.lerp(POLAR.glacier, 0.25 + 0.5 * smoothstep(fractalNoise(x / 26, z / 40, 3, 7332), 0.45, 0.7));
    return 0;
  }
  const shore = x - FROZENSEA.shoreX(z);
  if (shore > -6 && FROZENSEA.offIce(x, z) < 8 && z < north.quayZ - 20) {
    const swept = 0.25 + 0.75 * smoothstep(fractalNoise(x / 24, z / 40, 3, 7333), 0.4, 0.62);
    out.lerp(POLAR.ice, swept * smoothstep(shore, -6, 5));
    return 0;
  }
  return 1;
}

/** How far a point lies under the roof of the old line's tunnel, where the sun can't reach: 1 inside it, falling to 0 at the mouths. */
export function inOldTunnel(x, z) {
  const { oldTunnel } = FOOTHILLS;
  const [dx, dz] = [x - oldTunnel.x, z - oldTunnel.z];
  if (Math.abs(dx) > 34 || Math.abs(dz) > 34) return 0;
  const [sin, cos] = [Math.sin(oldTunnel.heading), Math.cos(oldTunnel.heading)];
  const [along, across] = [Math.abs(dx * sin + dz * cos), Math.abs(dx * cos - dz * sin)];
  // Its walls are 3 m from the middle; the ground is coloured a few metres at a time, so it is taken a little wider.
  return (1 - smoothstep(along, 21.5, 24.5)) * (1 - smoothstep(across, 5, 7));
}

/**
 * Colour of the ground at a grid point, into `out`. `up` is the Y of its normal: 1 on flat
 * ground. Returns how grassy it is there, from 0 to 1, for the grass (see grass.js). Draws its
 * random numbers from `random`.
 */
function groundColor(x, z, h, up, out, random, standing = false) {
  const lakeland = inLakeland(x, z, 3);
  const foothills = inFoothills(x, z, 3);
  let grass = lakeland || foothills || Math.hypot(x, z) < VALLEY_RADIUS - 3 ? 1 : 0;
  // Nothing grows on the floor of the mountain tunnel (`standing` is for the mountain over it).
  if (!standing && insideVallavik(x, z) > 0) grass = 0;
  const port = inHarbour(x, z);
  if (port) grass = 1;
  const sunless = !standing && foothills ? inOldTunnel(x, z) : 0;
  out
    .copy(GROUND.meadow)
    .lerp(GROUND.dry, Math.min(1, 0.22 + 0.2 * Math.sin(x * 0.009 + z * 0.017) + Math.max(0, h - 15) * 0.006));
  // Broad sweeps of paler grass, bleached by the sun, and large patches of grass still green and of
  // grass gone amber, so the meadows aren't one flat colour. Each has a short edge, so little of
  // the ground is a tone between two of them.
  out.lerp(GROUND.dry, smoothstep(fractalNoise(x / 190 + 0.3, z / 190 + 2.6, 2, 53), 0.5, 0.64) * 0.6);
  out.lerp(GROUND.lush, smoothstep(fractalNoise(x / 125 + 4.1, z / 125 + 1.7, 2, 31), 0.51, 0.6) * 0.88);
  out.lerp(GROUND.russet, smoothstep(fractalNoise(x / 90 + 9.2, z / 90 + 3.4, 2, 47), 0.6, 0.72) * 0.5);
  // The rock town's ground, and its mountains', which are sandstone like its rocks.
  const rocktown = inRocktown(x, z, 3);
  // The harbour's ground is the coast's, where the rock town's mountains come down to it.
  const sandstone = rocktown ? 1 : rocktownHold(x, z) * (1 - harbourHold(x, z));
  // The forest's own ground, inside its fence, and blending into the mountains round it.
  const wooded = inForest(x, z, 3) ? 1 : forestHold(x, z) * (1 - smoothstep(h, 110, 140));
  // The gorge's woods, inside its fence and up its slopes over the fence a little way.
  const gorge = inGorge(x, z, 3) ? 1 : gorgeHold(x, z) * (1 - smoothstep(h, 95, 120));
  // The new town's own ground, inside its fence.
  const town = NEWTOWN.outside(x, z) < -1;
  if (town) grass = newtownColor(x, z, out);
  else if (port) grass = portColor(x, z, out);
  else if (inNewtown(x, z, 1)) grass = neckColor(x, z, out);
  else if (rocktown) grass = rocktownGround(x, z, h, out);
  else if (foothills) grass = footColor(x, z, h, out);
  else if (wooded >= 1) grass = forestColor(x, z, h, out);
  else if (gorge >= 1) grass = gorgeColor(x, z, h, out);
  else {
    if (h > 45) out.lerp(GROUND.high, Math.min(1, (h - 45) / 80));
    // The harbour's grass goes on over its fence and up into the mountains a little way.
    const coast = harbourHold(x, z);
    if (coast > 0) {
      portColor(x, z, portTone.copy(out));
      out.lerp(portTone, coast);
    }
  }
  if (wooded > 0 && wooded < 1) {
    const own = forestTone.copy(out);
    const g = forestColor(x, z, h, own);
    out.lerp(own, wooded);
    grass = lerp(grass, g, wooded);
  }
  if (gorge > 0 && gorge < 1) {
    const own = gorgeTone.copy(out);
    const g = gorgeColor(x, z, h, own);
    out.lerp(own, gorge);
    grass = lerp(grass, g, gorge);
  }
  // Bare rock and scree where the ground is steep.
  const steep = smoothstep(up, 0.86, 0.7);
  const stone = rockTone.copy(GROUND.rock).lerp(GROUND.sandstone, sandstone).lerp(GROUND.granite, wooded);
  if (steep > 0) stone.lerp(GROUND.limestone, foothillsHold(x, z) * 0.85).lerp(GROUND.gneiss, lakelandHold(x, z) * 0.8);
  if (sandstone > 0) stone.lerp(GROUND.ochre, sandstone * valueNoise(x / 7, z / 11, 553) * 0.7);
  out.lerp(stone, steep * 0.85);
  grass *= 1 - steep;
  // High up, the grass gives way to stony ground and then snow, which doesn't settle on cliffs.
  // Not in the forest, whose woods climb higher, and only high up the mountains round it.
  if (!rocktown && wooded < 1 && gorge < 1) {
    const [from, to] = wooded > 0 || gorge > 0 ? [125, 150] : [86, 108];
    out.lerp(GROUND.alpine, smoothstep(h, from, to) * 0.75);
    grass *= 1 - smoothstep(h, from - 2, to - 8);
  }
  if (h > 90 && wooded < 0.5 && gorge < 0.5) out.lerp(GROUND.snow, highSnow(x, z, h) * smoothstep(up, 0.6, 0.78));
  // Along the water: sand, gravel and stones, then nothing under the water itself.
  const shore = amount => {
    out.lerp(GROUND.bank, amount);
    grass *= 1 - Math.min(1, amount * 1.3);
  };
  if (lakeDistance(x, z) < 2.2) {
    const sand = 1 - smoothstep(h, LAKE.level + 0.35, LAKE.level + 0.9);
    out.lerp(GROUND.shore, sand);
    grass *= 1 - sand;
    // Darker where the sand is wet, just above the water.
    out.multiplyScalar(1 - 0.16 * (1 - smoothstep(h, LAKE.level + 0.08, LAKE.level + 0.5)));
  }
  if (lakeland && h < LAKELAND.level + 1) {
    // Pale shingle round the lakeland's lake and tarn, and under their water.
    const shingle = 1 - smoothstep(h, LAKELAND.level + 0.3, LAKELAND.level + 1);
    out.lerp(GROUND.shore, shingle * 0.6).lerp(GROUND.gravel, shingle * 0.5 * valueNoise(x / 2.3, z / 2.3, 87));
    grass *= 1 - shingle;
  }
  if (rocktown && ROCKTOWN.wet(x, z) < 40) {
    // Sand on the beach and under the shallows of the rock town's lake, and peat round the marsh pond.
    const pond = ROCKTOWN.waterAt(x, z);
    const near = pond > -Infinity ? 1 - smoothstep(h, pond + 0.4, pond + 1.6) : 0;
    if (pond === ROCKTOWN.level) out.lerp(GROUND.beach, near * 0.9);
    else out.lerp(GROUND.peat, near * 0.7);
    grass *= 1 - near;
  }
  if (h < FJORD.level + 1.5 && inFjord(x, z, 6)) shore(1 - smoothstep(h, FJORD.level + 0.4, FJORD.level + 1.5));
  // The pale band of stones round the gorge's reservoir that the water leaves bare, and its bed.
  if (gorge > 0 && h < GORGE.level + 1.5) shore(gorge * (1 - smoothstep(h, GORGE.level + 0.5, GORGE.level + 1.5)));
  if (CREEK.isNear(x, z, 9)) shore(1 - smoothstep(CREEK.nearest(x, z).distance, 5, 9));
  if (BROOK.isNear(x, z, 6)) shore(1 - smoothstep(BROOK.nearest(x, z).distance, 2.5, 6));
  const river = nearRiver(x, z, 14);
  if (river) {
    const halfWidth = river.river.halfWidth(river.s);
    shore(1 - smoothstep(river.distance, halfWidth + 1, halfWidth + 7));
    // Gravel bars and the shallows are pale stones, with the odd darker one.
    const near = 1 - smoothstep(h - waterLevel(x, z), 0.08, 0.5);
    if (near > 0) out.lerp(GROUND.gravel, near * (0.7 + 0.3 * valueNoise(x / 1.7, z / 1.7, 83)));
  }
  // Gravel on the oxbow's shore and over its bed, where it shows through the shallows.
  if (OXBOW.path.isNear(x, z, 16)) {
    const { s, distance } = OXBOW.path.nearest(x, z);
    shore(1 - smoothstep(distance - OXBOW.halfWidth(s), 0.5, 2.5));
  }
  if (grass > 0 && waterLevel(x, z) > h - 0.3) grass = 0;
  // Bare rock, paler in places and darker in others.
  const rocky = rockiness(x, z);
  if (rocky > 0) out.lerp(rockTone.copy(GROUND.stone).lerp(GROUND.rock, valueNoise(x / 9, z / 9, 61)), rocky * 0.9);
  grass *= 1 - Math.min(1, rocky * 1.6);
  // The rugged country is stonier and its grass thinner, and the dry gully is gravel.
  const rugged = ruggedness(x, z);
  if (rugged > 0) {
    out.lerp(rockTone.copy(GROUND.stone).lerp(GROUND.rock, valueNoise(x / 9, z / 9, 61)), rugged * 0.3);
    grass *= 1 - rugged * 0.45;
  }
  const gully = gullyDepth(x, z);
  if (gully > 0) {
    out.lerp(GROUND.bank, smoothstep(gully, 0.3, 2) * 0.9);
    grass *= 1 - smoothstep(gully, 0.1, 0.9);
  }
  for (const patch of SURFACES) {
    // Mud's ragged edge comes from noise rather than the shared random numbers, so that
    // adding a patch of it doesn't move every tree placed after the ground.
    const ragged = patch.id === 'mud' ? (valueNoise(x / 2.5, z / 2.5, 9) - 0.5) * 0.5 : (random() - 0.5) * 0.12;
    const ux = (x - patch.x) / patch.rx;
    const uz = (z - patch.z) / patch.rz;
    const d = Math.sqrt(ux * ux + uz * uz) + ragged;
    if (d < 1 && patch.id === 'leaves') out.lerp(GROUND.leaves, 0.75);
    if (d < 1.2 && patch.id === 'mud') out.lerp(GROUND.mud, 0.85 * (1 - smoothstep(d, 0.8, 1.2)));
    // The mud's colour reaches out past its edge, so the grass starts a little further out.
    if (patch.id === 'mud') grass *= smoothstep(d, 1.15, 1.45);
    else if (d < 1) grass *= 0.4;
  }
  // Earth trodden bare in the logging camp's glade, and rubble round the mine. Their ragged edges come from
  // noise, not the shared random numbers, so that they don't move anything placed after the ground.
  for (const patch of WORN) {
    const reach = Math.hypot(x - patch.x, z - patch.z) + (valueNoise(x / 3, z / 3, 17) - 0.5) * 4;
    const worn = 1 - smoothstep(reach, patch.r, patch.r + patch.soft);
    if (worn > 0) {
      out.lerp(patch.color, worn * 0.85);
      grass *= 1 - worn;
    }
  }
  // Nor on that of the old line's tunnel, which is ballast from wall to wall.
  if (sunless > 0) {
    out.lerp(GROUND.gravel, sunless * 0.8);
    grass *= 1 - sunless;
  }
  desertGround(x, z, up, out);
  if (grass > 0) grass *= 1 - smoothstep(desertness(x, z), 0.05, 0.45);
  grass *= eastGround(x, z, h, up, out);
  grass *= 1 - beachColor(x, z, h, up, out);
  const winter = winterness(x, z);
  if (winter > 0) {
    grass = winterGround(x, z, up, winter, out, grass);
    coastRock(x, z, up, out);
    if (inMountains(x, z, -200)) mountainsCrag(x, z, h, winter, out);
    if (x > 1330 && z < -430) grass *= polarGround(x, z, h, winter, out);
  }
  // The passes the roads to the far lands go through are grown over as far as their slopes would hold it.
  const pass = passAt(x, z);
  if (pass) grass = passGround(pass, x, z, up, Math.max(winter, highSnow(x, z, h)), out, grass);
  // A speck of its own at each point, too faint to mottle the ground.
  out.multiplyScalar(0.985 + random() * 0.03);
  return grass;
}

/**
 * The colour the ground would have at (x, z) if it stood `h` high there and faced `up` (1 is
 * level), into `out`: for rock that stands on the ground and should look like part of it, such
 * as the mountain the tunnel runs through. Draws its random numbers from `random`.
 */
export function colorAsGround(x, z, h, up, out, random) {
  groundColor(x, z, h, up, out, random, true);
  return out;
}

const CELLS = GRID - 1;
const height = (ix, iz) => heights[iz * GRID + ix];

/** Which way the ground faces at grid point (ix, iz), into `out`: from the slope between its neighbours. */
export function gridNormal(ix, iz, out) {
  const [x0, x1] = [Math.max(0, ix - 1), Math.min(CELLS, ix + 1)];
  const [z0, z1] = [Math.max(0, iz - 1), Math.min(CELLS, iz + 1)];
  const dx = (height(x1, iz) - height(x0, iz)) / (AXIS[x1] - AXIS[x0]);
  const dz = (height(ix, z1) - height(ix, z0)) / (AXIS[z1] - AXIS[z0]);
  return out.set(-dx, 1, -dz).normalize();
}

/**
 * About how far across the faces of steep rock are, how far out of true each may stand, and over
 * how far one turns into the next: the ground's grid is too coarse for a sharper edge, which would
 * run in steps.
 */
const FACET = 34;
const TILT = 0.55;
const EDGE = 6;
/** The faces lie one to each square of a plan, this many squares out from the middle of the world. */
const FACETS = Math.ceil(BORDER / FACET) + 2;
const FACET_ROW = 2 * FACETS + 1;
/** Of each face, where its middle is (x, z) and which way it faces (x, y, z), worked out when it is first wanted. */
const facets = new Float32Array(FACET_ROW ** 2 * 5);
/** The grid line nearest to `value`. */
const lineAt = value => Math.max(0, Math.min(CELLS, Math.round(gridCoordinate(value))));

/** Works out the face in square (i, j) of the plan, kept from `at` on in `facets`: it faces as the ground at its middle does, a little out of true. */
function makeFacet(i, j, at) {
  const chance = createRandom((i + FACETS) * FACET_ROW + j + FACETS + 7001);
  const [x, z] = [(i + 0.1 + chance() * 0.8) * FACET, (j + 0.1 + chance() * 0.8) * FACET];
  const facing = gridNormal(lineAt(x), lineAt(z), new THREE.Vector3());
  // One with its middle on level ground, at the foot or the top of a cliff, has no way of its own to face.
  const own = 1 - smoothstep(facing.y, 0.82, 0.95);
  facing.x += (chance() - 0.5) * TILT;
  facing.y += (chance() - 0.4) * TILT;
  facing.z += (chance() - 0.5) * TILT;
  facing.normalize().multiplyScalar(own);
  facets.set([x, z, facing.x, facing.y, facing.z], at);
}

/**
 * Which way the ground is drawn as facing at a grid point: as gridNormal has it, but steep rock is
 * drawn as large flat faces with the light turning over the edges between them, so that a
 * mountainside breaks up into buttresses and slabs rather than being one smooth sheet. Only how it
 * takes the light changes: the ground itself stays as it is.
 */
export function drawnNormal(ix, iz, out) {
  gridNormal(ix, iz, out);
  const steep = 1 - smoothstep(out.y, 0.66, 0.84);
  if (steep <= 0) return out;
  const [x, z] = [AXIS[ix], AXIS[iz]];
  const [ci, cj] = [Math.floor(x / FACET), Math.floor(z / FACET)];
  // Each of the faces round the point counts for less the further its middle is, most of all the nearest.
  let [fx, fy, fz, all] = [0, 0, 0, 0];
  for (let j = cj - 1; j <= cj + 1; j++) {
    for (let i = ci - 1; i <= ci + 1; i++) {
      const at = ((j + FACETS) * FACET_ROW + i + FACETS) * 5;
      if (facets[at] === 0) makeFacet(i, j, at);
      const weight = Math.exp(-Math.sqrt((facets[at] - x) ** 2 + (facets[at + 1] - z) ** 2) / EDGE);
      fx += facets[at + 2] * weight;
      fy += facets[at + 3] * weight;
      fz += facets[at + 4] * weight;
      all += weight;
    }
  }
  // What the faces leave, where they are on level ground, is the point's own.
  const own = 1 - (steep * Math.hypot(fx, fy, fz)) / all;
  const share = steep / all;
  return out.set(out.x * own + fx * share, out.y * own + fy * share, out.z * own + fz * share).normalize();
}

/**
 * The colour of every grid point, as RGBA bytes, from `colorAt(x, z, height, up, out)`, where `up`
 * is 1 on level ground. What `colorAt` returns, how grassy the ground is from 0 to 1, goes in the
 * colour's alpha.
 */
export function gridColors(colorAt) {
  const colors = new Uint8Array(GRID * GRID * 4);
  const normal = new THREE.Vector3();
  const color = new THREE.Color();
  for (let iz = 0; iz < GRID; iz++) {
    for (let ix = 0; ix < GRID; ix++) {
      const i = iz * GRID + ix;
      const grass = colorAt(AXIS[ix], AXIS[iz], height(ix, iz), gridNormal(ix, iz, normal).y, color);
      colors[i * 4] = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
      colors[i * 4 + 1] = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
      colors[i * 4 + 2] = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);
      colors[i * 4 + 3] = Math.round(THREE.MathUtils.clamp(grass, 0, 1) * 255);
    }
  }
  return colors;
}

/**
 * The ground's colours as gridColors() gives them, coloured by groundColor(). The points on the
 * grid's lines added for the harbour's island draw their numbers from a run of their own, so every
 * other point keeps the colour it had.
 */
export function shadeGround(random = createRandom(GROUND_SEED)) {
  const added = createRandom(GROUND_SEED + 1);
  return gridColors((x, z, h, up, out) => groundColor(x, z, h, up, out, addedLine(x) || addedLine(z) ? added : random));
}

let shaded = null;

/**
 * The ground's colours: loaded on a page, where they were worked out ahead of time (see
 * compiled.js), or worked out here, once.
 */
export function groundColors() {
  shaded ??= compiled?.ground.colors ?? shadeGround();
  return shaded;
}

/**
 * The ground's colour at any point of the world's own grid, into `out`, from `colors` (see
 * groundColors): between the grid points just as the ground's triangles are drawn, so that what
 * takes it lies on the ground unseen. Returns how grassy the ground is there, from 0 to 1.
 */
export function groundColorAt(colors, x, z, out) {
  const [gx, gz] = [gridCoordinate(x), gridCoordinate(z)];
  const [ix, iz] = [gx, gz].map(g => Math.max(0, Math.min(GRID - 2, Math.floor(g))));
  const [u, v] = [gx - ix, gz - iz];
  // The same split of each cell into two triangles as the ground's (see heightSampler in heightfield.js).
  const lower = u + v <= 1;
  const corner = (lower ? iz * GRID + ix : (iz + 1) * GRID + ix + 1) * 4;
  const [east, south] = [(iz * GRID + ix + 1) * 4, ((iz + 1) * GRID + ix) * 4];
  const [a, b] = lower ? [u, v] : [1 - v, 1 - u];
  const at = k => (colors[corner + k] * (1 - a - b) + colors[east + k] * a + colors[south + k] * b) / 255;
  out.setRGB(at(0), at(1), at(2));
  return at(3);
}
