// The map of the valley, drawn from the heights, the water and the roads: one picture for the
// full-screen map in the menu and the minimap in the corner, the roads and streams again as
// lines for the full map to draw sharp at any zoom, and the pictures that mark the places.
// The picture is in pieces, one for the valley and one for each place out past its fence. The colours
// of their ground and water are worked out when the game is built (see scripts/map.mjs), and a page
// fetches a piece when it is about to be seen, draws the lines on it, and lets go of it afterwards.
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import * as THREE from 'three';
import { FAR_LANDS, farLandAt } from '../world/farlands.js';
import * as layout from '../world/layout.js';
import { beachSand, marramAt, sandness } from '../world/beachground.js';
import { snowCover, terrainHeight, waterLevel } from '../world/terrain.js';
import { ROCK_PIECES } from '../world/rockplan.js';
import { TOW_JOBS } from '../world/towspots.js';
import { FIRE_SPOTS } from '../world/firespots.js';
import { BASES } from '../world/bases.js';
import { unpack } from '../world/pack.js';

/* global __MAP_PICTURES__ */

const {
  AIRFIELD,
  BROOK,
  BROOK_HALF_WIDTH,
  CAMP_TRAIL,
  CREEK,
  CREEK_HALF_WIDTH,
  DESERT,
  FARM,
  FIELDS,
  FIELD_PLOTS,
  FERRY_LANE,
  FJORD,
  FOOT_TOWN,
  FOOTHILLS,
  FOREST,
  FROZENSEA,
  GORGE,
  GRAVEL,
  inFjord,
  inFoothills,
  inForest,
  inGorge,
  inLakeland,
  inRocktown,
  LAKE,
  LAKELAND,
  LOFOTEN,
  OXBOW,
  PAVED,
  PLACES,
  PONDS,
  RAILWAY,
  RIVERS,
  ROAD,
  ROCKTOWN,
  SPRING,
  TOWN_ROW,
  TRACKS,
  VALLAVIK,
  VALLEY_RADIUS,
  WATERFALL,
  desertness,
  winterness,
  lakeDistance,
  rockiness,
  HARBOUR,
  HARBOUR_LANE,
  ISLAND,
  NEWTOWN,
  polygonDistance,
} = layout;
const { BEACH, inBeach } = layout;

// The mountains in the north, whose land is not round: a capsule, with a neck down to the valley.
const { MOUNTAINS } = layout;

/** The picture covers this far from the middle each way, in metres: the fence and a little beyond. */
export const MAP_EXTENT = 1060;
/** Its size in pixels, about a metre each. */
const SIZE = 2048;
/** Pixels per metre in the picture. */
export const MAP_SCALE = SIZE / (2 * MAP_EXTENT);

/**
 * Smaller pictures of places out past the fence, drawn at their real positions: the Lofoten
 * coast, the lakeland, the rock town, the foothills and the forest, each `half` metres each way from its
 * middle and `px` pixels square, so it is a little sharper than the valley. The valley's picture
 * stays as it is.
 */
export const MAP_INSETS = [
  { id: 'lofoten', x: LOFOTEN.x, z: LOFOTEN.z, half: 380, px: 1024 },
  { id: 'lakeland', x: LAKELAND.x, z: LAKELAND.z, half: LAKELAND.radius + 44, px: 1024 },
  { id: 'rocktown', x: ROCKTOWN.x, z: ROCKTOWN.z, half: ROCKTOWN.radius + 44, px: 1024 },
  { id: 'foothills', x: FOOTHILLS.x, z: FOOTHILLS.z, half: FOOTHILLS.radius + 44, px: 1024 },
  { id: 'forest', x: FOREST.x, z: FOREST.z, half: FOREST.half[1] + 44, px: 1024 },
];
/** The mountains', a square round the whole of their capsule, mostly clear but for their land. */
MAP_INSETS.push({
  id: 'mountains',
  x: MOUNTAINS.x,
  z: MOUNTAINS.z,
  half: MOUNTAINS.half + MOUNTAINS.radius + 44,
  px: 1024,
});
/** The gorge's, a square round its capsule. */
MAP_INSETS.push({ id: 'gorge', x: GORGE.x, z: GORGE.z, half: GORGE.half + GORGE.radius + 44, px: 1024 });
/** The new town's, a square round it. */
MAP_INSETS.push({ id: 'newtown', x: NEWTOWN.x, z: NEWTOWN.z, half: NEWTOWN.half + 70, px: 1024 });
/** The beach's, a square round the length of it. */
MAP_INSETS.push({ id: 'beach', x: 1330, z: 1220, half: 610, px: 1024 });
/** The harbour, and the island out across the sea from it. */
MAP_INSETS.push(
  { id: 'harbour', x: HARBOUR.x, z: HARBOUR.z, half: HARBOUR.radius + 44, px: 1024 },
  { id: 'island', x: ISLAND.x, z: ISLAND.z, half: ISLAND.radius + 44, px: 768 },
);

/** The frozen sea's, a square round both its shores. */
MAP_INSETS.push({ id: 'frozensea', x: 1590, z: -1035, half: 510, px: 1024 });

/**
 * The fences on the map, as circles: the valley's, round the Lofoten coast, the lakeland, the rock
 * town and the foothills; and round the forest, a rounded oblong given by its `outline` and
 * `has(x, z)`, as the mountains, the harbour and the island are below.
 */
const FENCES = [
  { x: 0, z: 0, radius: VALLEY_RADIUS },
  { x: LOFOTEN.x, z: LOFOTEN.z, radius: LOFOTEN.radius },
  { x: LAKELAND.x, z: LAKELAND.z, radius: LAKELAND.radius },
  { x: ROCKTOWN.x, z: ROCKTOWN.z, radius: ROCKTOWN.radius },
  { x: FOOTHILLS.x, z: FOOTHILLS.z, radius: FOOTHILLS.radius },
  {
    x: FOREST.x,
    z: FOREST.z,
    outline: Array.from({ length: 480 }, (_, k) => FOREST.fenceAt(k / 480)),
    has: (x, z) => FOREST.outside(x, z) < 0,
  },
];
FENCES.push(...mountainFences(), ...newtownFences(), ...beachFences(), ...FAR_LANDS.flatMap(farFences));
/** The gorge's, round its capsule, but for where its road comes in from the valley. */
FENCES.push({
  x: GORGE.x,
  z: GORGE.z,
  outline: Array.from({ length: 480 }, (_, k) => GORGE.fenceAt(k / 480)),
  has: (x, z) => GORGE.outside(x, z) < 0,
  gorge: true,
});

/**
 * The harbour's fence and the island's, as outlines turned the same way round as the circles, so
 * that where they overlap they make one shape to clip to.
 */
const [HARBOUR_FENCE, ISLAND_FENCE] = [
  HARBOUR.outline,
  Array.from({ length: 96 }, (_, i) => {
    const { x, z, rx, rz } = ISLAND.fence;
    const angle = (i / 96) * Math.PI * 2;
    return [x + Math.cos(angle) * rx, z + Math.sin(angle) * rz];
  }),
].map(points => {
  const area = points.reduce((sum, [x, z], i, all) => {
    const [nx, nz] = all[(i + 1) % all.length];
    return sum + x * nz - nx * z;
  }, 0);
  return {
    outline: (area > 0 ? points : [...points].reverse()).map(([x, z]) => ({ x, z })),
    has: (x, z) => polygonDistance(points, x, z) < 0,
  };
});
FENCES.push(HARBOUR_FENCE, ISLAND_FENCE);

/** The frozen sea's two: round the ice harbour, as far as the rock town's own, and round the northern shore. */
const FROZEN_FENCES = [
  [FROZENSEA.south.outline, FROZENSEA.outSouth],
  [FROZENSEA.north.outline, FROZENSEA.outNorth],
].map(([outline, out]) => ({
  outline: turned(outline.map(([x, z]) => ({ x, z }))),
  has: (x, z) => out(x, z) < 0,
}));
FENCES.push(...FROZEN_FENCES);

/**
 * The mountains' fence, which is no circle: round their capsule and up either side of their
 * road's neck, each as an outline in world metres (turning the same way as the circles, so that
 * clipped to together they add up), with a test for what is inside it.
 */
/** An outline's points turned the same way round as the circles. */
function turned(points) {
  const area = points.reduce((sum, p, k) => {
    const q = points[(k + 1) % points.length];
    return sum + p.x * q.z - q.x * p.z;
  }, 0);
  return (area < 0 ? [...points].reverse() : points).map(({ x, z }) => ({ x, z }));
}

/**
 * The new town's fences, as the mountains' are: round its rounded square, and along either side of
 * the neck its road comes up from the valley by, so that each leaves the other open where they meet.
 */
function newtownFences() {
  const { road, neck, outside } = NEWTOWN;
  const strip = [];
  for (let s = neck.from; s < neck.to; s += 8) strip.push(road.offset(s, -neck.width));
  strip.push(road.offset(neck.to, -neck.width), road.offset(neck.to, neck.width));
  for (let s = neck.to - 8; s > neck.from; s -= 8) strip.push(road.offset(s, neck.width));
  strip.push(road.offset(neck.from, neck.width));
  return [
    {
      newtown: true,
      outline: turned(NEWTOWN.outline(0).map(([x, z]) => ({ x, z }))),
      has: (x, z) => outside(x, z) < 0,
    },
    {
      newtown: true,
      outline: turned(strip),
      has: (x, z) => {
        const { s, distance } = road.nearest(x, z);
        return s > neck.from && s < neck.to && distance < neck.width;
      },
    },
  ];
}

/** The beach's: round the sand and the dunes and out into the sea, and along the cleft its road comes down by. */
function beachFences() {
  const { road, neck, outline } = BEACH;
  const strip = [];
  for (const side of [-1, 1]) {
    const line = [];
    for (let s = neck.from; s <= neck.to + 8; s += 8) line.push(road.offset(s, side * neck.width));
    strip.push(...(side < 0 ? line : line.reverse()));
  }
  return [
    {
      beach: true,
      outline: turned(outline.map(([x, z]) => ({ x, z }))),
      has: (x, z) => polygonDistance(outline, x, z) < 0,
    },
    {
      beach: true,
      outline: turned(strip),
      has: (x, z) => {
        const { s, distance } = road.nearest(x, z);
        return s < neck.to + 8 && distance < neck.width;
      },
    },
  ];
}

/** A far land's fences, in the same way: round the land, and either side of its road from the fence it goes out through. */
function farFences(land) {
  const { road, neck, outside } = land;
  // From just inside the fence the road goes out through, so that the two leave each other open there.
  const from = Math.max(0, road.samples.find(p => !layout.insideNearFence(p.x, p.z)).s - 10);
  const strip = [];
  for (let s = from; s < neck.to; s += 8) strip.push(road.offset(s, -neck.width));
  strip.push(road.offset(neck.to, -neck.width), road.offset(neck.to, neck.width));
  for (let s = neck.to - 8; s > from; s -= 8) strip.push(road.offset(s, neck.width));
  strip.push(road.offset(from, neck.width));
  return [
    {
      far: land.id,
      outline: turned(land.outline(0).map(([x, z]) => ({ x, z }))),
      has: (x, z) => outside(x, z) < 0,
    },
    {
      far: land.id,
      outline: turned(strip),
      has: (x, z) => {
        if (!road.isNear(x, z, neck.width)) return false;
        const { s } = road.nearest(x, z);
        return s > from && s < neck.to;
      },
    },
  ];
}

function mountainFences() {
  const { road, neck, half, radius, spot, local, outside } = MOUNTAINS;
  // Along the north side, round the east end, back along the south side and round the west end.
  const round = [];
  for (let c = -half; c < half; c += 8) round.push(spot(radius, c));
  for (let k = 0; k < 90; k++) {
    const angle = (k / 90) * Math.PI;
    round.push(spot(Math.cos(angle) * radius, half + Math.sin(angle) * radius));
  }
  for (let c = half; c > -half; c -= 8) round.push(spot(-radius, c));
  for (let k = 0; k < 90; k++) {
    const angle = Math.PI + (k / 90) * Math.PI;
    round.push(spot(Math.cos(angle) * radius, -half + Math.sin(angle) * radius));
  }
  const strip = [];
  for (let s = neck.from; s < neck.to; s += 8) strip.push(road.offset(s, -neck.width));
  strip.push(road.offset(neck.to, -neck.width), road.offset(neck.to, neck.width));
  for (let s = neck.to - 8; s > neck.from; s -= 8) strip.push(road.offset(s, neck.width));
  strip.push(road.offset(neck.from, neck.width));
  return [
    {
      mountains: true,
      outline: turned(round),
      has: (x, z) => {
        const { a, c } = local(x, z);
        return outside(a, c) < 0;
      },
    },
    {
      mountains: true,
      outline: turned(strip),
      has: (x, z) => {
        const { s, distance } = road.nearest(x, z);
        return s > neck.from && s < neck.to && distance < neck.width;
      },
    },
  ];
}

/** True if (x, z) is inside `fence`, a circle or an outline. */
const within = (fence, x, z) => (fence.has ? fence.has(x, z) : Math.hypot(x - fence.x, z - fence.z) < fence.radius);

export const PAPER = '#efe9d6';
const WATER = '#86c8d2';

// --- The places ------------------------------------------------------------------------

// The badges' colours: water, buildings, the outdoors, getting about, and the farms and rocks.
const BLUE = '#3b86b5';
const RED = '#c2553a';
const GREEN = '#4a8a4f';
const SLATE = '#4b6274';
const BROWN = '#94693f';

/**
 * A picture for each kind of place, white on a coloured badge, as SVG path data on a 24 by 24
 * grid: `d` is stroked and `solid` filled. `name` is for screen readers and a mouse's tooltip.
 * Places without one aren't marked. They are listed most important first: where badges would crowd each other, the ones further down wait for a
 * closer zoom.
 */
export const PLACE_ICONS = {
  campsite: {
    name: 'Camp',
    color: GREEN,
    d: 'M3 20h18M5 20l7-13 7 13M9.5 20l2.5-5 2.5 5M10.5 4.2 12 7l1.5-2.8',
  },
  waterfall: {
    name: 'Whispering Falls',
    color: BLUE,
    d: 'M5 4.5h14M8.5 4.5V13M12 4.5V15M15.5 4.5V13M3.5 19.5q2.1-1.8 4.2 0t4.3 0 4.3 0 4.2 0',
  },
  farm: {
    name: 'Farm',
    color: RED,
    d: 'M4 20v-9.5L12 5l8 5.5V20ZM9 20v-6h6v6M9 14l6 6M15 14l-6 6',
  },
  tunnel: {
    name: 'Echo Mountain',
    color: SLATE,
    d: 'M2 20h20M3 20 9.5 7.5l3 4.5 2-2.8L21 20M8.5 20v-2.5a3.5 3.5 0 0 1 7 0V20',
  },
  vallavik: {
    name: 'Vallavik Tunnel',
    color: BLUE,
    d: 'M2 20.5h20M4 20.5V12a8 8 0 0 1 16 0v8.5M12 11.5a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
  },
  bridge: {
    name: 'Bridge',
    color: SLATE,
    d: 'M2 8.5h20M4.5 8.5V19M19.5 8.5V19M4.5 19a7.5 7.5 0 0 1 15 0',
  },
  tower: {
    name: 'Fire Tower',
    color: GREEN,
    d: 'M8.5 21 10.3 10M15.5 21 13.7 10M9.4 15.5h5.2M7 10h10M8.5 10V6.5h7V10M7 6.5 12 3l5 3.5',
  },
  windmill: {
    name: 'Windmill',
    color: GREEN,
    d: 'M9.2 21 10.6 13h2.8l1.4 8ZM12 10 6 4M12 10l6-6M12 10l-5 5M12 10l5 5',
  },
  chata: {
    name: 'Masarykova chata',
    color: RED,
    d: 'M1.5 13.5 7 6.5l2.5 3M22.5 13.5 17 6.5l-2.5 3M6 21v-7l6-5 6 5v7ZM10.5 21v-3.5h3V21',
  },
  jetty: {
    name: 'Jetty',
    color: BLUE,
    d: 'M3 15.5h18l-3 4.5H6ZM12 15.5V3M12 4.5l6 9H12M10 6.5 6 13.5h4',
  },
  airfield: {
    name: 'Airfield',
    color: SLATE,
    solid: 'M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5Z',
  },
  summit: {
    name: 'Velká Deštná',
    color: GREEN,
    d: 'M2 20.5 9.5 7l3.5 6 2.5-3.5 6.5 11ZM9.5 7V2.5l4.5 1.6-4.5 1.6',
  },
  fjord: {
    name: 'Fjord',
    color: BLUE,
    d: 'M2 15.5 6 4l3.5 11.5M22 15.5 18 4l-3.5 11.5M3.5 19.5q2.1-1.8 4.2 0t4.3 0 4.3 0 4.2 0',
  },
  lofoten: {
    name: 'Lofoten coast',
    color: '#4e8fb8',
    d: 'M4.8 9.6a2.5 2.5 0 1 1 3.9-2.8M19.2 9.6a2.5 2.5 0 1 0-3.9-2.8M8.7 6.8C9.6 6.3 10.7 6 12 6s2.4.3 3.3.8M4.8 9.6C4.2 10.7 4 11.8 4 13c0 4 3.6 7 8 7s8-3 8-7c0-1.2-.2-2.3-.8-3.4',
    solid: 'M8.2 11.4a1 1 0 1 0 2 0 1 1 0 1 0-2 0ZM13.8 11.4a1 1 0 1 0 2 0 1 1 0 1 0-2 0ZM9.8 14.4h4.4L12 17.2Z',
  },
  desert: {
    name: 'Desert',
    color: '#c4943b',
    d: 'M3 21h18',
    solid:
      'M10 21V5a2 2 0 0 1 4 0v16ZM10 15.5H7.5A2.5 2.5 0 0 1 5 13V9.5a1.5 1.5 0 0 1 3 0V13h2ZM14 12.5h2.5A2.5 2.5 0 0 0 19 10V6.5a1.5 1.5 0 0 0-3 0V10h-2Z',
  },
  village: {
    name: 'Fire station',
    color: RED,
    d: 'M2.5 17V10.5H14V17M14 12.5h4l3.5 3.5v1M2.5 17h1.3M8.2 17h5.6M19.7 17h1.8M3.5 7.5h9.5M5.5 7.5v3M8.2 7.5v3M11 7.5v3',
    solid: 'M4 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15.5 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  },
  chapel: {
    name: 'Chapel',
    color: RED,
    d: 'M6 21v-9l6-5 6 5v9ZM12 7V2M10 4h4M10.5 21v-3a1.5 1.5 0 0 1 3 0v3',
  },
  fishing: {
    name: 'Fishing hut',
    color: BLUE,
    d: 'M2.5 12c2.8-4.2 8-5.6 12.5-3.2 1.5.8 2.8 2.1 4.2 3.2-1.4 1.1-2.7 2.4-4.2 3.2-4.5 2.4-9.7 1-12.5-3.2ZM19.2 12l2.3-3.5v7Z',
    solid: 'M7.4 11a1 1 0 1 0 2 0 1 1 0 0 0-2 0Z',
  },
  orchard: {
    name: 'Orchard',
    color: GREEN,
    d: 'M12 8c-1.5-1.1-3.5-1.5-5.2-.7C4 8.5 3.3 12 4.3 15.1c1 3.2 3.3 5.9 5.4 5.9 1 0 1.4-.5 2.3-.5s1.3.5 2.3.5c2.1 0 4.4-2.7 5.4-5.9 1-3.1.3-6.6-2.5-7.8-1.7-.8-3.7-.4-5.2.7ZM12 8c0-2 .5-3.5 1.8-4.8',
    solid: 'M13.6 5.6c.8-1.9 2.7-2.9 4.9-2.6-.6 2-2.6 3-4.9 2.6Z',
  },
  depot: {
    name: 'Depot',
    color: BROWN,
    d: 'M3 20.5V9.5L12 4l9 5.5v11M7 20.5v-8h10v8M7 15.2h10M7 17.9h10',
  },
  halt: {
    name: 'Railway halt',
    color: SLATE,
    d: 'M7 3.5h10a3 3 0 0 1 3 3V15a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6.5a3 3 0 0 1 3-3ZM4 10.5h16M8 18l-2.5 3.5M16 18l2.5 3.5',
    solid: 'M6.7 14.3a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M14.7 14.3a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0',
  },
  oxbow: {
    name: 'Deep ford',
    color: BLUE,
    d: 'M6.5 11.5 8 7.5h8l1.5 4M4 15.5v-4h16v4M2.5 16.5q2.4-2 4.8 0t4.7 0 4.7 0 4.8 0M4.5 20.5q1.9-1.6 3.8 0t3.7 0 3.7 0 3.8 0',
  },
  helipad: {
    name: 'Helipad',
    color: SLATE,
    d: 'M3.5 4.5h15M11 4.5V8M9 8h5.5a4 4 0 0 1 0 8H9a4 4 0 0 1 0-8ZM18.5 12h3.5M22 10v4M7 20h10M9.5 16v4M14.5 16v4',
  },
  fields: {
    name: 'Upland farm',
    color: BROWN,
    d: 'M12 21.5V6.5',
    solid:
      'M12 10.5c-2.5 0-4-1.7-4-4 2.5 0 4 1.7 4 4ZM12 10.5c2.5 0 4-1.7 4-4-2.5 0-4 1.7-4 4ZM12 14.5c-2.5 0-4-1.7-4-4 2.5 0 4 1.7 4 4ZM12 14.5c2.5 0 4-1.7 4-4-2.5 0-4 1.7-4 4ZM12 18.5c-2.5 0-4-1.7-4-4 2.5 0 4 1.7 4 4ZM12 18.5c2.5 0 4-1.7 4-4-2.5 0-4 1.7-4 4ZM12 6.5c-1.2-1.2-1.2-3.3 0-4.5 1.2 1.2 1.2 3.3 0 4.5Z',
  },
  rockhill: {
    name: 'Rocky hill',
    color: BROWN,
    d: 'M2 20h20M3.2 20c-.6-4.6 1.6-9 5.8-9.2 3.4-.2 5.2 2.6 5.6 5.4M12.8 20c0-3.4 1.9-5.8 4.5-5.8s3.9 2.6 3.9 5.8M7 14.5l1.5 1.5',
  },
  roadworks: {
    name: 'Roadworks',
    color: '#d58a22',
    d: 'M3 20.5h18M6 20.5 10.5 4h3L18 20.5M8.2 12.5h7.6M7.1 16.5h9.8',
  },
  horses: {
    name: 'Horses',
    color: BROWN,
    solid:
      'M14.5 2.5 13 5.8C10.5 7 7.5 10 5 12.7c-1 1-.9 2.7.3 3.4 1.2.7 2.6.4 3.6-.4l2-1.6c.5 2 .2 4.2-.6 6.4h9c.3-5-.6-10-3-13.8l-.8-3.4-.9 1.3Z',
  },
  goats: {
    name: 'Goats',
    color: BROWN,
    d: 'M9 7.5C8.2 4.8 6.2 3.2 3.5 3.5M15 7.5c.8-2.7 2.8-4.3 5.5-4M8.6 9.5 4.5 10.5M15.4 9.5l4.1 1M9 7.5h6l1 4.5-2.5 6.5h-3L8 12ZM11 18.5l1 3 1-3',
  },
  bunker: {
    name: 'Bunkers',
    color: '#6f7448',
    d: 'M3 19.5h18M4.5 19.5l1.5-8h12l1.5 8M8 15.2h8M8.5 11.5 9.5 9M12 11.5V8.5M15.5 11.5 14.5 9',
  },
  lookout: {
    name: 'Lookout',
    color: GREEN,
    d: 'M3.5 21.5v-2a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v2ZM6.5 16.5v-1.8a2.6 2.6 0 0 1 2.6-2.6h5.8a2.6 2.6 0 0 1 2.6 2.6v1.8ZM9.2 12.1v-1.5a2.3 2.3 0 0 1 2.3-2.3h1a2.3 2.3 0 0 1 2.3 2.3v1.5ZM12 8.3V3',
  },
  crash: {
    name: 'Crashed plane',
    color: SLATE,
    d: 'M13.5 3.5c.9 1.3 1 3.6 1 5.8l6.5 4.2v2l-6.5-1.6-.4 3.6 2.4 1.7V20L12 19l-3.1 1V18.2l2.4-1.7-.4-3.6L3 14.5v-2l6.5-4.2c0-2.2.1-4.5 1-5.8Z',
  },
  mine: {
    name: 'Old mine',
    color: BROWN,
    d: 'M3 19.5h18M4.5 19.5v-6.5a7.5 7.5 0 0 1 15 0v6.5M8.5 19.5v-5a3.5 3.5 0 0 1 7 0v5M12 5.5V3M7.5 6.5 6 4.8M16.5 6.5 18 4.8',
  },
  logging: {
    name: 'Logging camp',
    color: GREEN,
    d: 'M2.5 19.5h19M3 15h8M3 15a2 2 0 0 0 0 4M11 15a2 2 0 0 1 0 4M3 19h8M13 11h8M13 11a2 2 0 0 0 0 4M21 11a2 2 0 0 1 0 4M13 15h8M8 7h8M8 7a2 2 0 0 0 0 4M16 7a2 2 0 0 1 0 4',
  },
  // The lakeland: its hamlet by the lake, the castle on the island, the stone bridge over the gorge
  // and the falls at the gorge's head.
  lakes: {
    name: 'Pastviny',
    color: BLUE,
    d: 'M4.5 14.5V9L9.5 5.5l5 3.5v5.5ZM2.5 14.5h14M8 14.5v-3h3v3M17 9.5l4 5M2.5 19.5q2.1-1.8 4.2 0t4.3 0 4.3 0 4.2 0',
  },
  castle: {
    name: 'Litice',
    color: BROWN,
    d: 'M5 20.5V9.5h3V6.5h2.5v3h3v-3H16v3h3v11ZM10 20.5V17a2 2 0 0 1 4 0v3.5M2.5 20.5h19',
  },
  stonebridge: {
    name: 'Zemská brána',
    color: SLATE,
    d: 'M2 7.5h20M2 11h20M4.5 11v9.5M19.5 11v9.5M7.5 20.5V17a4.5 4.5 0 0 1 9 0v3.5',
  },
  beckfalls: {
    name: 'Gorge falls',
    color: BLUE,
    d: 'M5 4.5h14M8.5 4.5V13M12 4.5V15M15.5 4.5V13M3.5 19.5q2.1-1.8 4.2 0t4.3 0 4.3 0 4.2 0',
  },
  // The rock town: three sandstone towers, the lake in the old sand pit with its beach, the castle
  // rock and the falls in the scarp.
  rocktown: {
    name: 'Adršpach',
    color: BROWN,
    d: 'M2.5 20.5h19M4.5 20.5V9.5q0-3 2-3t2 3v11M10 20.5V6q0-3 2-3t2 3v14.5M15.5 20.5V11q0-2.5 2-2.5t2 2.5v9.5',
  },
  'rock-lake': {
    name: 'Pískovna',
    color: BLUE,
    d: 'M3 15.5q4.5-4 9-4t9 4M2.5 19.5q2.1-1.8 4.2 0t4.3 0 4.3 0 4.2 0M7 8.5l2-3 2 3M13 7.5l2-3 2 3',
  },
  'rock-castle': {
    name: 'Střmen',
    color: BROWN,
    d: 'M3 20.5q1-6 4-8.5h10q3 2.5 4 8.5ZM8 12V7.5h2.5v2h3v-2H16V12',
  },
  'rock-falls': {
    name: 'Rock falls',
    color: BLUE,
    d: 'M4.5 3.5v17M19.5 3.5v17M9 4.5V13M12 4.5V15M15 4.5V13M7 19.5q1.2-1.4 2.5 0t2.5 0 2.5 0 2.5 0',
  },
  // The foothills: the village, with its church, the dam with the water behind it, the station
  // with a steam engine, the chateau on its knoll, the mill's wheel and the quarry's terraces.
  foothills: {
    name: 'Rokytnice',
    color: RED,
    d: 'M2.5 20.5h19M4 20.5V11l4-3 4 3v9.5M8 8V3.5M6.5 5h3M12 20.5V13.5h8v7M14.5 20.5v-3h3v3',
  },
  'foot-dam': {
    name: 'Dam',
    color: BLUE,
    d: 'M3 5.5q1.5-1.2 3 0t3 0 3 0 3 0 3 0 3 0M4 8.5h16l-2.5 12h-11ZM9 12.5h6M9.5 16.5h5',
  },
  'foot-station': {
    name: 'Station',
    color: SLATE,
    d: 'M2.5 17.5h19M4.5 17.5v-7h7v7M11.5 13h7.5v4.5M6 10.5V6.5h4v4M15.5 13V9M5.5 20a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M15.5 20a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
  },
  'foot-chateau': {
    name: 'Doudleby',
    color: BROWN,
    d: 'M2.5 20.5h19M4 20.5v-9l2-2.5 2 2.5v9M16 20.5v-9l2-2.5 2 2.5v9M8 20.5v-7h8v7M11 20.5v-3h2v3M8 13.5l4-3 4 3',
  },
  'foot-mill': {
    name: 'Mill',
    color: BLUE,
    d: 'M5.5 12a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0M12 5.5v13M5.5 12h13M7.4 7.4l9.2 9.2M16.6 7.4l-9.2 9.2',
  },
  'foot-tunnel': {
    name: 'Old tunnel',
    color: BROWN,
    d: 'M2.5 20.5h19M4 20.5V11a8 8 0 0 1 16 0v9.5M8.5 20.5v-5a3.5 3.5 0 0 1 7 0v5M10.5 20.5v-4M13.5 20.5v-4',
  },
  'foot-quarry': {
    name: 'Quarry',
    color: SLATE,
    d: 'M2.5 20.5h19M2.5 20.5V7.5h5v4.5h5v4h5v4.5M15 6l2.5-2.5L20 6l-2.5 2.5Z',
  },
  // The farm's barn with its great door, and the sawmill's blade over a log.
  'foot-farm': {
    name: 'Farm',
    color: BROWN,
    d: 'M2.5 20.5h19M4.5 20.5V11l7.5-5 7.5 5v9.5M9 20.5v-6.5h6v6.5M9 14l6 6.5M15 14l-6 6.5',
  },
  'foot-sawmill': {
    name: 'Sawmill',
    color: BROWN,
    d: 'M8 10.5a5 5 0 1 0 10 0 5 5 0 1 0-10 0M13 7.5v6M10 10.5h6M2.5 20.5h19M3.5 16.5h8v4h-8Z',
  },
  // The mountains: the hut under its steep roof, the summit with its cross, the frozen lake under
  // the cirque's walls, and the mine's timbered mouth in the hillside.
  mountains: {
    name: 'Krkonoše',
    color: RED,
    d: 'M2.5 20.5h19M3 13.5l9-8 9 8M5.5 11.3v9.2M18.5 11.3v9.2M10 20.5v-4.5h4v4.5M15.5 8.5v-3',
  },
  'mountains-summit': {
    name: 'Sněžka',
    color: SLATE,
    d: 'M2.5 20.5h19M3 20.5l7-12 3 4 2-2.5 6 10.5M10 8.5v-5M8.3 5h3.4',
  },
  'mountains-lake': {
    name: 'Frozen lake',
    color: BLUE,
    d: 'M2.5 14q2.5-8.5 9.5-8.5t9.5 8.5M4 17.5a8 3 0 1 0 16 0 8 3 0 1 0-16 0M9.5 16.5l1.5 1.2 2-1 1.5 1.3',
  },
  'mountains-mine': {
    name: 'Mine',
    color: BROWN,
    d: 'M2.5 20.5h19M6 20.5 8.5 9h3L14 20.5M7.3 15h5.4M7.5 6a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M12.3 5.5l5.7 6.2M15 20.5v-6l3-2.8 3 2.8v6',
  },
  // The forest: a spruce by the lodge, the gorge's walls over its river, the lake under the wall of
  // its corrie, the canal with a log on it, the bog's dwarf pines over a pool, and the lookout tower.
  forest: {
    name: 'Šumava',
    color: GREEN,
    d: 'M2.5 20.5h19M9 3.5l-5 7h2.5l-4 6h13l-4-6H14ZM9 16.5v4M15 20.5v-5l3-2.5 3 2.5v5',
  },
  'forest-gorge': {
    name: 'Vydra',
    color: BLUE,
    d: 'M2.5 3.5l4.5 9v8M21.5 3.5l-4.5 9v8M9.5 17q1.25-1.2 2.5 0t2.5 0',
  },
  'forest-lake': {
    name: 'Plešné jezero',
    color: BLUE,
    d: 'M2.5 13.5l5-8.5 4 5.5 3-3.5 7 6.5M2.5 17.5q2.1-1.8 4.2 0t4.3 0 4.3 0 4.2 0M6 21h12',
  },
  'forest-canal': {
    name: 'Canal',
    color: BLUE,
    d: 'M2.5 6.5h19M2.5 17.5h19M5.5 12h10M5.5 10.5v3M15.5 10.5v3M18 12h1.5',
  },
  'forest-bog': {
    name: 'Bog',
    color: BROWN,
    d: 'M2.5 18q4.75-2.5 9.5 0t9.5 0M6.5 14V8.5M4.5 11l2-2.5 2 2.5M17.5 14V7.5M15.5 10.5l2-3 2 3M12 14v-3',
  },
  'forest-tower': {
    name: 'Lookout tower',
    color: BROWN,
    d: 'M2.5 20.5h19M8 20.5l2-11.5h4l2 11.5M8.5 9h7L12 4.5ZM9.3 13h5.4M8.6 17h6.8',
  },
  // The gorge: the dam's curved wall with the spillway down its middle, the castle's round tower
  // on its crag, and the chain ferry's pontoon on its cable over the water.
  gorge: {
    name: 'Orlík',
    color: SLATE,
    d: 'M2.5 20.5h19M3.5 6.5q8.5 2 17 0M5 6.5l2.5 14M19 6.5l-2.5 14M10.5 7.5v13M13.5 7.5v13',
  },
  'gorge-castle': {
    name: 'Zvíkov',
    color: BROWN,
    d: 'M2.5 20.5l3-5h13l3 5M7 15.5v-5h10v5M10 10.5V3.5h4v7M10 3.5V2.5M14 3.5V2.5M7 10.5V9M17 10.5V9',
  },
  'gorge-ferry': {
    name: 'Chain ferry',
    color: BLUE,
    d: 'M2.5 9.5h19M5.5 13.5h13l-1.5 2.5h-10ZM9 13.5v-2.5h3v2.5M2.5 19.5q2.4-1.6 4.75 0t4.75 0 4.75 0 4.75 0',
  },
  // The new town: a crane over a house; the police station's shield; the hospital with its cross.
  newtown: {
    name: 'New town',
    color: RED,
    d: 'M2.5 20.5h19M4.5 20.5v-6l4-3.5 4 3.5v6M16.5 20.5V4M9.5 5.5h12M16.5 4l-5.5 1.5M11.5 5.5v4.5M10.5 10h2',
  },
  'newtown-police': {
    name: 'Police station',
    color: BLUE,
    d: 'M12 3.5l7 2.5v5.5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6ZM5.5 11.5h13',
  },
  'newtown-hospital': {
    name: 'Hospital',
    color: RED,
    d: 'M2.5 20.5h19M4.5 20.5v-12h15v12M12 10.5v7M8.5 14h7',
  },
  // The beach: a parasol on the sand, over the waves.
  beach: {
    name: 'Beach',
    color: BLUE,
    d: 'M4.5 10.5a7.5 7 0 0 1 15 0ZM12 3.5v13.5M9 10.5q.4-5 3-7 2.6 2 3 7M2.5 20q2.4-1.6 4.75 0t4.75 0 4.75 0 4.75 0',
  },
  // The frozen sea: the icebreaker with its high bridge in the broken ice, and the old ship frozen in.
  iceharbour: {
    name: 'Icebreaker',
    color: RED,
    d: 'M3.5 12.5h17q-.5 4-3.5 6H6.5q-2.5-2-3-6ZM5.5 12.5V8h6v4.5M6.5 8V5h4v3M8.5 5V3M2 21.5l3-1.5 3 1.5 4-1.5 4 1.5 3-1.5 3 1.5',
  },
  iceshore: {
    name: 'Ice shore',
    color: SLATE,
    d: 'M4 14.5h16l-2.5 4h-11ZM8 14.5v-10M12.5 14.5v-12M17 14.5v-9M6 7.5h4M10 6h5M15 8.5h4M2.5 18.5l2.5 2.5h14l2.5-2.5',
  },
  // The far lands: a tree standing in the swamp's water; a big ribbed leaf; and a spruce before a snowy peak.
  swamp: {
    name: 'Swamp',
    color: GREEN,
    d: 'M10.8 9v5l-2.3 3M13.2 9v5l2.3 3M4.5 9q-1-3 2-3.5Q8 3 12 3.5t5.5 2q3 .5 2 3.5ZM6 9v4M18 9v3M8 9v2.5M2.5 20.5q2.4-1.6 4.75 0t4.75 0 4.75 0 4.75 0',
  },
  rainforest: {
    name: 'Rainforest',
    color: GREEN,
    d: 'M4.5 20C3.5 9.5 9 4 20 4c.5 11-5 16.5-13.5 14M4.5 20l9.5-10M10 13.9V9.5M8 16l5.5.3',
  },
  northwoods: {
    name: 'Northwoods',
    color: SLATE,
    d: 'M2.5 20.5h19M6.5 20.5v-2.5M3 18l3.5-5 3.5 5ZM4 13.5l2.5-4.5 2.5 4.5M10.5 14.5l5-9.5 6 15.5M13.5 9.5l2 1.5 2-1.5',
  },
  // A stone arch with a gap under it; an elephant under a flat-topped tree; and a geyser before a hill.
  canyonlands: {
    name: 'Canyonlands',
    color: BROWN,
    d: 'M2.5 20.5h19M4.5 20.5q-.5-8 2-11.5 2.5-3.5 6-3.5t5 3.5q2 3.5 1.5 11.5M8.5 20.5q-.5-5 .7-7.7 1.3-2.6 3.3-2.6t3 2.6q.9 2.7.5 7.7',
  },
  savanna: {
    name: 'Savanna',
    color: BROWN,
    d: 'M2.5 20.5h19M17.5 20.5V8.5M17.5 12l-3-3.5M11.5 8.5q0-3 5-3t5 3ZM4.5 20.5v-5q0-3.5 3.5-3.5h2q3 0 3 3v5.5M4.5 14.5q-1.7 1-1.7 4M7.5 20.5V18h2.5v2.5',
  },
  highlands: {
    name: 'Highlands',
    color: SLATE,
    d: 'M2.5 20.5h19M12.5 14.5l4.5-6 4.5 12M4 20.5q1.5-1.5 3-1.5t3 1.5M7 19V8.5M7 8.5q-3.5 0-3-3Q6.5 5 7 8.5q.5-4.5 3.5-3.5.5 3.5-3.5 3.5M5 12.5l-1.5 1.5M9 12.5l1.5 1.5',
  },
  // The harbour: a ship on the water for its town, a stack of containers on the quay, a ship on
  // the slipway under its crane, and the lighthouse; the island's town, and its volcano.
  harbour: {
    name: 'Harbour',
    color: BLUE,
    d: 'M2.5 14.5h19l-2.5 4.5H5ZM5.5 14.5v-4h5v4M13 14.5V9.5h4.5v5M15 9.5V6.5M2.5 21.5q2-1.5 4 0t4 0 4 0 4 0 3 0',
  },
  'harbour-quay': {
    name: 'Container quay',
    color: SLATE,
    d: 'M2.5 20.5h19M3.5 20.5v-5h8v5M12.5 20.5v-5h8v5M7.5 15.5v-5h8v5M4 3.5h16M8 3.5v7M17 3.5v12M17 6.5h-3',
  },
  'harbour-shipyard': {
    name: 'Shipyard',
    color: SLATE,
    d: 'M3.5 20.5V4.5h17v16M3.5 7.5h17M11 7.5v3M6 17.5l2-5h8l2 5ZM2.5 20.5h19',
  },
  'harbour-lighthouse': {
    name: 'Lighthouse',
    color: RED,
    d: 'M9.5 20.5l1-12h3l1 12ZM10 5.5h4v3h-4ZM12 3.5v2M10.2 13h3.6M6.5 6.5l-3-1M17.5 6.5l3-1M2.5 20.5h19',
  },
  island: {
    name: 'Island',
    color: RED,
    d: 'M2.5 20.5h19M4 20.5v-7l3.5-3 3.5 3v7M13 20.5v-5.5h7v5.5M15.5 15V9.5M14.5 11h2M6.5 20.5v-3h2v3',
  },
  'island-volcano': {
    name: 'Volcano',
    color: BROWN,
    d: 'M2.5 20.5l6-12h7l6 12ZM8.5 8.5q3.5 2 7 0M10.5 5.5q.5-2 2-2.5M13.5 5.5q1-1.5 2.5-1.5',
  },
};

/** The places to mark on the map, most important first, with their pictures. */
export const MAP_PLACES = Object.keys(PLACE_ICONS).flatMap(id =>
  PLACES.filter(place => place.id === id).map(place => ({ ...place, ...PLACE_ICONS[id] })),
);

/**
 * The pictures for the people who need help, one for each kind: a car in mud, in snow, in a
 * ford, a fallen tree, a car with its bonnet up, and the workshop it is towed to.
 */
export const HELP_PICTURES = {
  ditch: {
    id: 'stranded',
    name: 'Stranded traveller',
    color: '#d9822b',
    d: 'M3 15v-3.5l2.2-3h6.6l2.8 3H20V15ZM7 15a2 2 0 0 0 4 0M13.5 15a2 2 0 0 0 4 0M2.5 20q2.4-1.8 4.8 0t4.9 0 4.8 0 4.5 0',
  },
  snow: {
    id: 'stranded-snow',
    name: 'Car in the snow',
    color: '#5e9cc9',
    d: 'M3 16v-3l2-2.8h5.4l2.4 2.8H16V16ZM6 16a1.8 1.8 0 0 0 3.6 0M11.4 16a1.8 1.8 0 0 0 3.6 0M2.5 20.5q4-3 9.5-1t9.5 1M19 2.5v5.5M16.6 3.9l4.8 2.7M21.4 3.9l-4.8 2.7',
  },
  ford: {
    id: 'stranded-ford',
    name: 'Car in a ford',
    color: '#3f9cc4',
    d: 'M5 13v-3l2-2.8h5.4l2.4 2.8H18V13ZM2.5 16.2q2.4-1.8 4.8 0t4.9 0 4.8 0 4.5 0M2.5 20.2q2.4-1.8 4.8 0t4.9 0 4.8 0 4.5 0',
  },
  tree: {
    id: 'stranded-tree',
    name: 'Fallen tree',
    color: '#6f8f3a',
    d: 'M3 14.5h14.5a2.6 2.6 0 0 1 0 5.2H3ZM17.6 15.9a1.2 1.2 0 0 1 0 2.4M7 14.5l-1.6-4.6M12 14.5l1.8-5M10 14.5l-.4-3.6',
  },
  breakdown: {
    id: 'stranded-breakdown',
    name: 'Broken-down car',
    color: '#c8453a',
    d: 'M2.5 18v-4l2.2-3h6.6l2.6 3H19v4ZM6 18a2 2 0 0 0 4 0M13 18a2 2 0 0 0 4 0M11.3 11l3.2-3.6M17.5 3.5l3 5.4h-6Z',
  },
};
export const WORKSHOP_PICTURE = {
  id: 'workshop',
  name: 'Workshop',
  color: '#4f7ea8',
  d: 'M3 20.5V10l9-6 9 6v10.5ZM7.5 20.5V13.5h9v7M7.5 16.9h9',
};

/**
 * The traveller who needs help, while it waits: a picture like the places', and where it is,
 * which the game keeps up to date, with the picture for its kind. It isn't one of the places,
 * so it can't be picked.
 */
export const STRANDED_MARK = { ...HELP_PICTURES.ditch, shown: false, x: 0, z: 0 };

/** Where a broken-down car being towed is to go, while it is on the rope: the nearest workshop. */
export const WORKSHOP_MARK = { ...WORKSHOP_PICTURE, shown: false, x: 0, z: 0 };

const AMBULANCE_STATION = {
  id: 'base-ambulance',
  name: 'Ambulance station',
  color: '#2b8a48',
  d: 'M3.5 20.5V8.2L12 3.8l8.5 4.4v12.3ZM9.6 20.5v-3.8h4.8v3.8',
  solid: 'M11 9h2v1.9h1.9v2H13v1.9h-2v-1.9H9.1v-2H11Z',
};

/**
 * The pictures for the first responders' bases (see world/bases.js): a police station with the
 * police star over its door, and an ambulance station with a cross, for the ambulance and the
 * rapid-response car. The fire station is one of
 * the places already.
 */
export const BASE_PICTURES = {
  police: {
    id: 'base-police',
    name: 'Police station',
    color: '#2a56a8',
    d: 'M3.5 20.5V8.2L12 3.8l8.5 4.4v12.3ZM9.6 20.5v-3.8h4.8v3.8',
    solid: 'M12 9.3 12.8 11.3 14.9 11.4 13.2 12.8 13.8 14.9 12 13.7 10.2 14.9 10.8 12.8 9.1 11.4 11.2 11.3Z',
  },
  ambulance: AMBULANCE_STATION,
};

/**
 * Each base's place on the maps that has a picture, shown only while its first responder is driven,
 * which the game keeps up to date. A base at a place on the map (`place`, its id) shows in that
 * place's picture's stead.
 */
export const BASE_MARKS = BASES.filter(base => BASE_PICTURES[base.vehicles[0]]).map(base => ({
  ...BASE_PICTURES[base.vehicles[0]],
  vehicles: base.vehicles,
  place: base.place ?? null,
  shown: false,
  x: base.x,
  z: base.z,
}));

/** The base's mark shown in the stead of the place on the map called `id`, or null. */
export const baseAt = id => BASE_MARKS.find(mark => mark.shown && mark.place === id) ?? null;

/**
 * The pictures for the vehicles standing about for the tow truck to take away: a car on a hook, a
 * wreck on a hook, a lorry on a hook for a bus, a lorry or a tractor, and the scrapyard the wrecks
 * go to, a stack of old cars.
 */
export const JOB_PICTURES = {
  mend: {
    id: 'tow-job',
    name: 'Car for the tow truck',
    color: '#c27a2c',
    d: 'M2.5 19v-3.6l2-2.7h6l2.4 2.7H17V19ZM5.6 19a1.8 1.8 0 0 0 3.6 0M12 19a1.8 1.8 0 0 0 3.6 0M19.5 3v6.2a2 2 0 1 1-2.6 1.9',
  },
  scrap: {
    id: 'tow-wreck',
    name: 'Old wreck',
    color: '#8a6450',
    d: 'M2.5 19v-3.2l2.4-2.6h5.4l2.6 2.6h4.6V19ZM5.8 19h3.2M12.4 19h3.2M19.5 3v6.2a2 2 0 1 1-2.6 1.9M6 15.6l2-1.2',
  },
  heavy: {
    id: 'tow-heavy',
    name: 'Lorry for the tow truck',
    color: '#b5813a',
    d: 'M2 18.5v-4h3l1-3.2h3.4v7.2ZM9.4 18.5V9.6h7.2v8.9ZM4 18.5a1.6 1.6 0 0 0 3.2 0M12.6 18.5a1.6 1.6 0 0 0 3.2 0M20.5 3v6.2a2 2 0 1 1-2.6 1.9',
  },
};
export const SCRAPYARD_PICTURE = {
  id: 'scrapyard',
  name: 'Scrapyard',
  color: '#7d6a58',
  d: 'M3 20.5h18M4.5 20.5v-3h15v3M6 17.5v-3h12v3M7.5 14.5v-3h9v3M17 8.5a3 3 0 1 1-4-2.8',
};

/** Each of those vehicles' places on the maps, shown only while the tow truck is driven, which the game keeps up to date. */
export const JOB_MARKS = TOW_JOBS.map(spot => ({
  ...JOB_PICTURES[spot.heavy ? 'heavy' : spot.kind],
  shown: false,
  x: spot.x,
  z: spot.z,
}));

/** A fire for the fire engine to put out: a flame with a smaller one inside it. */
export const FIRE_PICTURE = {
  id: 'fire',
  name: 'Fire',
  color: '#d4532b',
  d: 'M12 2.8c1.5 3 5.6 5.4 5.6 10.4a5.6 5.6 0 0 1-11.2 0c0-2.7 1.4-4.4 2.7-5.6.2 1.9.9 3.1 2 3.7-.3-3.2.3-5.9.9-8.5Z',
  solid: 'M12 20.4a2.3 2.3 0 0 1-2.3-2.3c0-1.5 1.1-2.5 2.3-3.7 1.2 1.2 2.3 2.2 2.3 3.7a2.3 2.3 0 0 1-2.3 2.3Z',
};

/**
 * Each fire's place on the maps, shown only while the fire engine is driven and it burns, which the game keeps up to
 * date, with the ring it is put out from, which a fire engine taken there faces (see arrivalAt in world/arrival.js).
 */
export const FIRE_MARKS = FIRE_SPOTS.map(spot => ({
  ...FIRE_PICTURE,
  shown: false,
  x: spot.x,
  z: spot.z,
  ring: spot.ring,
}));

/** A lorry with a bonnet and a load on its back, stuck in a drift of snow. */
export const LORRY_PICTURE = {
  id: 'stuck-lorry',
  name: 'Lorry in the snow',
  color: '#4f86b8',
  d: 'M2.5 15.5V12h3.3l.9-4.2h3.6v7.7ZM11.6 15.5V6.8h8.6a1.3 1.3 0 0 1 1.3 1.3v7.4ZM4.4 15.5a1.9 1.9 0 0 0 3.8 0M15.8 15.5a1.9 1.9 0 0 0 3.8 0M2.5 20.5q4-3 9.5-1t9.5 1',
};

/** Each stuck lorry's place on the maps, while it waits, which the game keeps up to date. */
export const LORRY_MARKS = layout.STUCK_LORRIES.map(spot => ({ ...LORRY_PICTURE, shown: false, x: spot.x, z: spot.z }));

/**
 * The pictures for the trailers: a boat on its trailer, a hay wagon, a caravan, a pile of logs, a farm
 * trailer and a tipping trailer, each on the button that lets it go while the car has it hitched, and
 * shown at the place it is for, if it has one.
 */
export const TOW_PICTURES = {
  boat: {
    id: 'trailer-boat',
    name: 'Boat trailer',
    color: BLUE,
    d: 'M3 12.5h18l-3 4.2H6ZM12 12.5V5l5.5 7.5M9.3 20.4a1.7 1.7 0 1 0 3.4 0 1.7 1.7 0 1 0-3.4 0',
  },
  hay: {
    id: 'trailer-hay',
    name: 'Hay wagon',
    color: BROWN,
    d: 'M3 15.5h18M4.5 15.5V10h15v5.5M8.5 10V6.5h7V10M6.5 19.3a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0M13.9 19.3a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0',
  },
  caravan: {
    id: 'trailer-caravan',
    name: 'Caravan',
    color: GREEN,
    d: 'M3 17V9.5a2 2 0 0 1 2-2h10.5a4 4 0 0 1 4 4V17ZM6.5 11h4M9 20a2 2 0 1 0 4 0 2 2 0 1 0-4 0M2 17h1',
  },
  logs: {
    id: 'trailer-logs',
    name: 'Firewood trailer',
    color: '#b0702e',
    d: 'M4 16.5h16M5.5 16.5v-3.2h13v3.2M7 13.3v-3h10v3M9.2 10.3V7.2h5.6v3.1M7.2 20.3a1.7 1.7 0 1 0 3.4 0 1.7 1.7 0 1 0-3.4 0M13.6 20.3a1.7 1.7 0 1 0 3.4 0 1.7 1.7 0 1 0-3.4 0',
  },
  flat: {
    id: 'trailer-flat',
    name: 'Farm trailer',
    color: '#5d7f52',
    d: 'M2 13.5h3M5 10.5h15v5H5ZM5 13h15M10.2 18.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  },
  tipper: {
    id: 'trailer-tipper',
    name: 'Tipping trailer',
    color: '#c9572f',
    d: 'M2 14.5h3M5 7.5h15v8H5ZM10 7.5v8M15 7.5v8M10.2 18.8a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  },
};

/**
 * The pictures for the loads (see core/cargo.js), on the button that puts the car's load down: a
 * bale of hay, logs, blocks of stone, a bundle of planks, a bag of gravel, a crate of apples, the
 * digger, and heaps of sand, gravel, rocks, snow and earth.
 */
export const LOAD_PICTURES = {
  hay: {
    id: 'load-hay',
    name: 'Hay',
    color: '#c79a2c',
    d: 'M3 8.5h18v10H3ZM8.5 8.5v10M15.5 8.5v10M5.5 12h1M17.5 15h1M11 14h2',
  },
  logs: {
    id: 'load-logs',
    name: 'Logs',
    color: '#9a6a3c',
    d: 'M3 16.3a4 4 0 1 0 8 0 4 4 0 1 0-8 0M13 16.3a4 4 0 1 0 8 0 4 4 0 1 0-8 0M8 8.4a4 4 0 1 0 8 0 4 4 0 1 0-8 0M6.2 16.3h1.6M16.2 16.3h1.6M11.2 8.4h1.6',
  },
  stone: {
    id: 'load-stone',
    name: 'Stone',
    color: '#7d8389',
    d: 'M2.5 19.5h9v-5.5h-9ZM12.5 19.5h9v-5.5h-9ZM7 14v-5.5h10V14',
  },
  planks: {
    id: 'load-planks',
    name: 'Planks',
    color: '#bd8546',
    d: 'M2.5 7.5h19v3.6h-19ZM2.5 11.1h19v3.6h-19ZM2.5 14.7h19v3.6h-19ZM7.5 6v13.8M16.5 6v13.8',
  },
  sacks: {
    id: 'load-sacks',
    name: 'Bags of gravel',
    color: '#8c8778',
    d: 'M5 9.5h14l-1 10.5H6ZM5 9.5l2-3M19 9.5l-2-3M8 9.5q4-3.4 8 0',
  },
  apples: {
    id: 'load-apples',
    name: 'Apples',
    color: '#c0453a',
    d: 'M3 13h18v7H3ZM3 16.5h18M5 13a3 3 0 0 1 6 0M10.5 13a3 3 0 0 1 6 0M14 9.5l1.5-2',
  },
  digger: {
    id: 'load-digger',
    name: 'Digger',
    color: '#d0921f',
    d: 'M3.5 20h10a2 2 0 0 0 0-4h-10a2 2 0 0 0 0 4ZM4.5 16v-5h6.5v5M11 12.5l5-6 4.5 4-1.5 3.5h-3',
  },
  sand: {
    id: 'load-sand',
    name: 'Sand',
    color: '#c9a75c',
    d: 'M2.5 19.5h19M4 19.5C6.5 13 9 10 12 10s5.5 3 8 9.5M9 16.5h.5M12.5 14h.5M14.5 17.5h.5',
  },
  gravel: {
    id: 'load-gravel',
    name: 'Gravel',
    color: '#8f8a7e',
    d: 'M2.5 19.5h19M4 19.5C6.5 13 9 10 12 10s5.5 3 8 9.5M8 17.5a1 1 0 1 0 2 0 1 1 0 1 0-2 0M11.5 14.5a1 1 0 1 0 2 0 1 1 0 1 0-2 0M14 17.8a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
  },
  rocks: {
    id: 'load-rocks',
    name: 'Rocks',
    color: '#77716a',
    d: 'M2.5 19.5h19M3.5 19.5l1.5-5 4-2 3 3.5.5 3.5M11.5 19.5l2-7 4.5-2.5 3 5 .5 4.5M7.5 9.5l2.5-3.5 3.5 1.5',
  },
  snow: {
    id: 'load-snow',
    name: 'Snow',
    color: '#6f9ac0',
    d: 'M2.5 19.5h19M4 19.5C6.5 14.5 9 12 12 12s5.5 2.5 8 7.5M12 3v6.5M9.2 4.6l5.6 3.3M14.8 4.6 9.2 7.9',
  },
  earth: {
    id: 'load-earth',
    name: 'Earth',
    color: '#7d5a3c',
    d: 'M2.5 19.5h19M4 19.5C6.5 13 9 10 12 10s5.5 3 8 9.5M16 10.5 19 4M17.8 3.3l2.4 1.1',
  },
};

/** The trailer the car has hitched, at the place it is for: its picture and where, kept up to date by the game. */
export const TOW_MARK = { ...TOW_PICTURES.hay, shown: false, x: 0, z: 0 };

/** A place's badge as markup: the coloured circle comes from CSS (`--badge`). */
export function badgeMarkup({ d, solid }) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${d ? `<path d="${d}"/>` : ''}${solid ? `<path class="solid" d="${solid}"/>` : ''}</svg>`;
}

/** The arrow for the car, pointing up the 24 by 24 grid. */
export const ARROW = 'M12 2.6 19.8 20.6 12 16.4 4.2 20.6Z';

export function arrowMarkup() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROW}"/></svg>`;
}

/**
 * A place's badge drawn on a canvas `size` pixels across, for the minimap to stamp: a coloured
 * circle with a white edge and the picture in white.
 */
export function badgeImage(icon, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.ceil(size);
  const ctx = canvas.getContext('2d');
  const r = size / 2;
  ctx.beginPath();
  ctx.arc(r, r, r - size * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = icon.color;
  ctx.fill();
  ctx.lineWidth = size * 0.08;
  ctx.strokeStyle = '#fffdf4';
  ctx.stroke();
  const inner = size * 0.6;
  ctx.translate(r - inner / 2, r - inner / 2);
  ctx.scale(inner / 24, inner / 24);
  ctx.strokeStyle = ctx.fillStyle = '#fffdf4';
  ctx.lineWidth = 2.3;
  ctx.lineCap = ctx.lineJoin = 'round';
  if (icon.d) ctx.stroke(new Path2D(icon.d));
  if (icon.solid) ctx.fill(new Path2D(icon.solid));
  return canvas;
}

// --- The lines: streams, tracks, roads and the railway --------------------------------

/** A path as a Path2D in world metres, with every `step`th of its samples (about a metre apart). */
function pathShape(path, step = 3) {
  const shape = new Path2D();
  const { samples } = path;
  for (let i = 0; i < samples.length; i += step) {
    const p = samples[i];
    if (i === 0) shape.moveTo(p.x, p.z);
    else shape.lineTo(p.x, p.z);
  }
  const last = samples[samples.length - 1];
  if (path.closed) shape.closePath();
  else shape.lineTo(last.x, last.z);
  return shape;
}

function shapeOf(paths, step) {
  const shape = new Path2D();
  for (const path of paths) shape.addPath(pathShape(path, step));
  return shape;
}

/** Rectangles in world metres, as one Path2D. */
function boxes(list) {
  const shape = new Path2D();
  for (const { x0, x1, z0, z1 } of list) shape.rect(x0, z0, x1 - x0, z1 - z0);
  return shape;
}

/** The foothills' village as one Path2D in world metres: its houses, the church, the pub and the chateau's house round its courtyard, as the buildings stand. */
function footBuildings() {
  const shape = new Path2D();
  // A rectangle `x0` to `x1` across and `z0` to `z1` out of the front of a site, turned as the site is.
  const slab = ({ x, z, rotation }, x0, x1, z0, z1) => {
    const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
    const corners = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ].map(([lx, lz]) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos]);
    corners.forEach(([px, pz], i) => (i ? shape.lineTo(px, pz) : shape.moveTo(px, pz)));
    shape.closePath();
  };
  const deep = TOWN_ROW.depth / 2;
  for (const house of FOOTHILLS.village.houses) {
    const half = TOWN_ROW.width[house.kind] / 2;
    slab(house, -half, half, -deep, deep);
  }
  const { church, pub } = FOOTHILLS.village;
  const { chateau } = FOOTHILLS;
  slab(church, -3.3, 3.3, -8.5, 2.8);
  slab(church, -2.3, 2.3, 2.7, 7.3);
  slab(pub, -6.2, 6.2, -7.6, -0.4);
  slab(pub, -6.2, -1.6, -0.5, 2.5);
  // The chateau's four ranges, in a frame whose middle is the courtyard's.
  const { court, front, rear, centre } = FOOT_TOWN.chateau;
  const [cos, sin] = [Math.cos(chateau.rotation), Math.sin(chateau.rotation)];
  const yard = { x: chateau.x + centre * sin, z: chateau.z + centre * cos, rotation: chateau.rotation };
  const [outer, rearOuter] = [court + front, court + rear];
  slab(yard, -outer, outer, court, outer);
  slab(yard, -outer, -court, -court, court);
  slab(yard, court, outer, -court, court);
  slab(yard, -outer, outer, -rearOuter, -court);
  return shape;
}

/** The desert's buttes, as one Path2D in world metres. */
function buttes() {
  const shape = new Path2D();
  for (const { x, z, rx, rz } of DESERT.buttes) {
    shape.moveTo(x + rx, z);
    shape.ellipse(x, z, rx, rz, 0, 0, Math.PI * 2);
  }
  return shape;
}

/** The foot of the mountain the tunnel runs through, as a Path2D in world metres. */
function tunnelMountain() {
  const shape = new Path2D();
  for (let i = 0; i < 96; i++) {
    const angle = (i / 96) * Math.PI * 2;
    const r = VALLAVIK.edge(angle);
    shape[i ? 'lineTo' : 'moveTo'](VALLAVIK.x + Math.cos(angle) * r, VALLAVIK.z + Math.sin(angle) * r);
  }
  shape.closePath();
  return shape;
}

/** The roundabout in the middle of it, and the last of each road in to it, drawn with the paved roads. */
function tunnelRoundabout() {
  const { x, z, hall, arms } = VALLAVIK;
  const lane = (hall.island + hall.radius) / 2;
  const shape = new Path2D();
  shape.moveTo(x + lane, z);
  shape.arc(x, z, lane, 0, Math.PI * 2);
  for (const { dx, dz } of arms) {
    shape.moveTo(x + dx * hall.radius, z + dz * hall.radius);
    shape.lineTo(x + dx * lane, z + dz * lane);
  }
  return shape;
}

/** The mountains' frozen lake, an oval, as a Path2D in world metres. */
function mountainsIce() {
  const { lake, spot } = MOUNTAINS;
  const shape = new Path2D();
  for (let k = 0; k < 64; k++) {
    const angle = (k / 64) * Math.PI * 2;
    const p = spot(lake.a + Math.sin(angle) * lake.across, lake.c + Math.cos(angle) * lake.along);
    shape[k ? 'lineTo' : 'moveTo'](p.x, p.z);
  }
  shape.closePath();
  return shape;
}

/** The ice on the frozen sea, from the coast's waterline out to its ragged edge, with a few leads left open, as a Path2D in world metres. */
function packIce() {
  const shape = new Path2D();
  const dry = (x, z) => waterLevel(x, z) - terrainHeight(x, z) < 0.5;
  const points = [];
  for (let z = -1490; z <= -480; z += 8) {
    let x = 1300;
    // Out from inland to the last dry ground before the open ice.
    for (let k = 1300; k < 1795; k += 4) if (dry(k, z)) x = k;
    points.push([x + 2, z]);
  }
  for (let z = -480; z >= -1490; z -= 30) {
    points.push([1930 + 46 * (valueNoise(z / 70, 3.4, 7461) - 0.5) - 330 * smoothstep(z, -600, -480), z]);
  }
  points.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
  shape.closePath();
  return shape;
}

function segment(x0, z0, x1, z1) {
  const shape = new Path2D();
  shape.moveTo(x0, z0);
  shape.lineTo(x1, z1);
  return shape;
}

/**
 * The lines on the map, bottom to top. Widths are in metres, about as wide as they are in the
 * world, and `min` is the narrowest each is drawn in pixels, so they still show from afar. A
 * `casing` is a darker `edge` either side, in metres. Dashes are in metres, and never shorter
 * than as many pixels. `fill` fills a shape instead, with a thin edge.
 */
let lines = null;
function mapLines() {
  if (lines) return lines;
  const farWays = kind => FAR_LANDS.flatMap(land => land.ways.filter(way => way.kind === kind).map(way => way.path));
  const tracks = [...TRACKS.map(track => track.path), ...farWays('track')];
  const { apron } = AIRFIELD;
  const runway = {
    x0: AIRFIELD.x - AIRFIELD.width / 2,
    x1: AIRFIELD.x + AIRFIELD.width / 2,
    z0: AIRFIELD.z0,
    z1: AIRFIELD.z1,
  };
  const taxiway = { x0: apron.x1 - 1, x1: AIRFIELD.x, z0: AIRFIELD.taxiZ - 5, z1: AIRFIELD.taxiZ + 5 };
  // The paved roads, the roundabout in the mountain tunnel among them.
  const paved = shapeOf(PAVED);
  paved.addPath(tunnelRoundabout());
  // The fjord's water as a polygon (so it shows between the valley and the coast, where there is
  // no picture), and the ferry's route down it, both drawn without the fence's clip.
  const fjord = new Path2D();
  const bank = side =>
    FJORD.path.samples.map(p => {
      const edge = width => [p.x - p.dz * width * side, p.z + p.dx * width * side];
      // Out to the shore, bent round the bay's coves and points.
      return edge(FJORD.widthAt(p.s, ...edge(FJORD.halfWidth(p.s))));
    });
  const [left, right] = [bank(1), bank(-1).reverse()];
  [...left, ...right].forEach(([x, z], i) => (i ? fjord.lineTo(x, z) : fjord.moveTo(x, z)));
  fjord.closePath();
  const roads = Object.values(LOFOTEN.roads);
  lines = [
    { shape: fjord, fill: WATER, edge: '#6aa5b8', open: true },
    { shape: shapeOf([FERRY_LANE], 4), color: '#fdfcf6', width: 3, min: 2, dash: [14, 10], open: true },
    { shape: shapeOf([HARBOUR_LANE], 4), color: '#fdfcf6', width: 3, min: 2, dash: [14, 10], open: true },
    ...RIVERS.map(river => ({ shape: shapeOf([river.path], 4), color: WATER, width: river.typical * 2, min: 2.5 })),
    { shape: shapeOf([CREEK], 4), color: WATER, width: CREEK_HALF_WIDTH * 2, min: 2 },
    { shape: shapeOf([BROOK], 4), color: WATER, width: BROOK_HALF_WIDTH * 2, min: 2 },
    { shape: shapeOf([FOOTHILLS.race.path], 2), color: WATER, width: FOOTHILLS.race.halfWidth * 2, min: 1.5 },
    // The forest's canal, but where it goes through the spur, and the boardwalk out over its bog.
    { shape: forestCanal(), color: WATER, width: FOREST.canal.halfWidth * 2, min: 1.5 },
    { shape: shapeOf([FOREST.boardwalk.path], 1), color: '#9b7a55', width: 1.4, min: 1.2 },
    // The foothills' dam, a wall of stone across the head of the stream's valley.
    {
      shape: segment(FOOTHILLS.dam.from.x, FOOTHILLS.dam.from.z, FOOTHILLS.dam.to.x, FOOTHILLS.dam.to.z),
      color: '#b9b4a1',
      width: 12,
      min: 3.6,
      casing: 1.4,
      edge: '#7e7a6b',
    },
    // The ice on the frozen sea, and the icebreaker's way through it.
    { shape: packIce(), fill: '#e6eff6', edge: '#a9c9da', open: true },
    { shape: shapeOf([FROZENSEA.lane], 4), color: '#5b94b1', width: 3, min: 2, dash: [14, 10], open: true },
    // The mountains' frozen lake, pale ice.
    { shape: mountainsIce(), fill: '#dde9f4', edge: '#8eb2cb' },
    // The tracks: brown dashes on a pale verge, so they show on the woods as well as the meadows.
    { shape: shapeOf(tracks), color: '#f3ead0', width: 4.2, min: 3.4 },
    { shape: shapeOf(tracks), color: '#94704a', width: 2.6, min: 1.8, dash: [6, 4] },
    {
      shape: shapeOf([...GRAVEL, ...farWays('gravel')]),
      color: '#e6d9b4',
      width: 6.8,
      min: 3.2,
      casing: 1.6,
      edge: '#a08d6b',
    },
    // The old line's tunnel, a band of brick over its track where it goes through the hill.
    {
      shape: (() => {
        const [from, to] = [-22, 22].map(d => FOOTHILLS.oldLine.at(FOOTHILLS.oldTunnel.s + d));
        return segment(from.x, from.z, to.x, to.z);
      })(),
      color: '#b0654a',
      width: 6,
      min: 4,
      casing: 1.2,
      edge: '#6e3d2d',
    },
    // The mountains' mine, a band of dark rock over its track where it goes through the ridge.
    {
      shape: segment(...MOUNTAINS.mine.portals.flatMap(({ x, z }) => [x, z])),
      color: '#77736b',
      width: 7,
      min: 4,
      casing: 1.2,
      edge: '#4f4c47',
    },
    { shape: boxes([apron, taxiway]), fill: '#d6d7d0', edge: '#8f918a' },
    // The harbour's quays and the island's, concrete, and the dry dock, dark in the quay.
    { shape: boxes([...HARBOUR.flats, ...ISLAND.flats]), fill: '#d6d7d0', edge: '#8f918a' },
    {
      shape: boxes([{ x0: HARBOUR.dock.x0, x1: HARBOUR.front, z0: HARBOUR.dock.z0, z1: HARBOUR.dock.z1 }]),
      fill: '#a9aba4',
      edge: '#7e807a',
    },
    { shape: buttes(), fill: '#cf9b72', edge: '#a26a46' },
    { shape: boxes([runway]), fill: '#a9aba4', edge: '#7e807a' },
    {
      shape: segment(AIRFIELD.x, AIRFIELD.z0 + 8, AIRFIELD.x, AIRFIELD.z1 - 8),
      color: '#fbfaf5',
      width: 0.8,
      min: 1,
      dash: [6, 6],
    },
    { shape: tunnelMountain(), fill: '#c9c4b6', edge: '#8d877a' },
    { shape: paved, color: '#fdfcf6', width: 8.8, min: 4, casing: 1.6, edge: '#8f918a' },
    { shape: footBuildings(), fill: '#d8bf9c', edge: '#8a6a50' },
    { shape: newtownBuildings(), fill: '#e4ddd0', edge: '#7d7a73' },
    { shape: shapeOf([CAMP_TRAIL]), color: '#f6e7bd', width: 5.2, min: 3, casing: 1.5, edge: '#b0915c' },
    { shape: shapeOf([ROAD]), color: '#f6e7bd', width: 8.8, min: 4.5, casing: 1.6, edge: '#b0915c' },
    { shape: shapeOf(roads), color: '#fdfcf6', width: 6, min: 3.5, casing: 1.4, edge: '#8f9aa8' },
    { shape: shapeOf([RAILWAY, FOOTHILLS.railway]), color: '#55584f', width: 2.8, min: 3 },
    { shape: shapeOf([RAILWAY, FOOTHILLS.railway]), color: '#fbfaf5', width: 1.1, min: 1.2, dash: [5, 5] },
  ];
  return lines;
}

/**
 * The new town's buildings: its houses, the terrace and the flats where they stand on their plots,
 * the police station, the hospital and the supermarket.
 */
function newtownBuildings() {
  const shape = new Path2D();
  const rect = (corners, x0, x1, z0, z1) => {
    [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ]
      .map(([lx, lz]) => corners(lx, lz))
      .forEach(({ x, z }, i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
    shape.closePath();
  };
  const box = ({ x0, x1, z0, z1 }) => rect((x, z) => ({ x, z }), x0, x1, z0, z1);
  for (const plot of NEWTOWN.plots) {
    const at = NEWTOWN.plotFrame(plot);
    const half = plot.width / 2;
    if (plot.kind === 'house') {
      // As the houses are built (see newtownhouses.js), with the garage beside some.
      const side = (plot.id + plot.style) % 2 ? 1 : -1;
      const bw = Math.min(11.5, plot.width - 7.5);
      const bd = plot.style === 1 || plot.style === 4 ? 11 : 9;
      const hx = -side * (half - bw / 2 - 1.6);
      rect(at, hx - bw / 2, hx + bw / 2, -7.75 - bd, -7.75);
      if (plot.style !== 1 && plot.style !== 4) rect(at, side * (half - 2.2) - 1.9, side * (half - 2.2) + 1.9, -14, -8);
    }
    if (plot.kind === 'terrace') rect(at, -half + 1, half - 1, -15.8, -6);
    if (plot.kind === 'flats') for (const x of [-19.5, 19.5]) rect(at, x - 12.5, x + 12.5, -20, -8);
  }
  const { police, hospital, shop } = NEWTOWN;
  box(police.building);
  box({ ...hospital.building, x0: hospital.building.x0 + 5 });
  box({ ...shop.building, x0: shop.building.x0 + 1 });
  return shape;
}

/** The forest's canal as a shape, in two lengths either side of its tunnel. */
function forestCanal() {
  const { path, tunnel } = FOREST.canal;
  const shape = new Path2D();
  for (const [from, to] of [
    [0, tunnel.from],
    [tunnel.to, path.length],
  ]) {
    for (let s = from; s <= to; s += 2) {
      const p = path.at(Math.min(s, to));
      if (s === from) shape.moveTo(p.x, p.z);
      else shape.lineTo(p.x, p.z);
    }
  }
  return shape;
}

/**
 * Draws the lines on a canvas whose transform maps world metres to its pixels, `scale` pixels
 * to a metre. They are clipped to the fences, which are drawn as dashed lines: all of them, or
 * the ones given.
 */
export function drawMapLines(ctx, scale, fences = FENCES) {
  const px = value => value / scale;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  // The fjord and the ferry's route run on past the fence, so they are drawn first, unclipped.
  drawLines(
    ctx,
    px,
    mapLines().filter(line => line.open),
  );
  // Everything else stops at the fences, which are drawn dashed. Where two of the places they
  // go round run into each other, as the lakeland and the valley do at the pass, there is no fence.
  ctx.beginPath();
  for (const fence of fences) {
    const openAt = (x, z) => FENCES.some(other => other !== fence && within(other, x, z));
    if (fence.outline) {
      fence.outline.forEach((p, k) => {
        const q = fence.outline[(k + 1) % fence.outline.length];
        if (openAt(p.x, p.z) || openAt(q.x, q.z)) return;
        ctx.moveTo(p.x, p.z);
        ctx.lineTo(q.x, q.z);
      });
      continue;
    }
    const open = angle => openAt(fence.x + fence.radius * Math.cos(angle), fence.z + fence.radius * Math.sin(angle));
    const steps = 720;
    for (let k = 0; k < steps; k++) {
      const [from, to] = [(k / steps) * Math.PI * 2, ((k + 1) / steps) * Math.PI * 2];
      if (open(from) || open(to)) continue;
      ctx.moveTo(fence.x + fence.radius * Math.cos(from), fence.z + fence.radius * Math.sin(from));
      ctx.arc(fence.x, fence.z, fence.radius, from, to);
    }
  }
  ctx.setLineDash([Math.max(7, px(7)), Math.max(6, px(6))]);
  ctx.lineWidth = Math.max(1.2, px(1.5));
  ctx.strokeStyle = '#a58b62';
  ctx.stroke();
  ctx.beginPath();
  for (const { x, z, radius, outline } of fences) {
    if (outline) {
      // Round the same way as the circles, so where it overlaps one the two add up.
      outline.forEach((p, k) => (k ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z)));
      ctx.closePath();
      continue;
    }
    ctx.moveTo(x + radius, z);
    ctx.arc(x, z, radius, 0, Math.PI * 2);
  }
  ctx.clip();
  drawLines(
    ctx,
    px,
    mapLines().filter(line => !line.open),
  );
  ctx.restore();
}

/** Draws some of the lines, each kind as one shape, its darker edge drawn under all of it before its middle, so where two of them meet they join up cleanly. */
function drawLines(ctx, px, list) {
  for (const line of list) {
    const width = Math.max(line.width ?? 0, px(line.min ?? 0));
    if (line.fill) {
      ctx.setLineDash([]);
      ctx.lineWidth = Math.max(px(1.2), 1.5);
      ctx.strokeStyle = line.edge;
      ctx.stroke(line.shape);
      ctx.fillStyle = line.fill;
      ctx.fill(line.shape);
      continue;
    }
    if (line.casing) {
      ctx.setLineDash([]);
      ctx.lineWidth = width + 2 * Math.max(line.casing, px(1.2));
      ctx.strokeStyle = line.edge;
      ctx.stroke(line.shape);
    }
    ctx.setLineDash(line.dash ? line.dash.map(length => Math.max(px(length), length)) : []);
    ctx.lineWidth = width;
    ctx.strokeStyle = line.color;
    ctx.stroke(line.shape);
  }
}

// --- The picture ---------------------------------------------------------------------------

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const TINT = {
  meadow: rgb('#dfc682'),
  dry: rgb('#e8d190'),
  high: rgb('#cdb987'),
  woods: rgb('#93b07a'),
  rock: rgb('#bab4a6'),
  stone: rgb('#cdc3ab'),
  alpine: rgb('#c9c6b6'),
  snow: rgb('#f7f8f3'),
  winter: rgb('#e4edf9'),
  coastRock: rgb('#838a97'),
  sand: rgb('#e8dcb2'),
  desert: rgb('#eed9a8'),
  heath: rgb('#e5d7ad'),
  heather: rgb('#c9aeae'),
  sandstone: rgb('#cdb08a'),
  paper: rgb(PAPER),
  shallow: rgb('#a9dbdc'),
  deep: rgb(WATER),
};
/** The crop fields in their colours, in the frames inCrop() uses. */
const CROPS = [
  { frame: FARM, plot: FARM.wheat, tint: rgb('#e6cd82') },
  ...Object.entries(FIELD_PLOTS).map(([name, plot]) => ({
    frame: FIELDS,
    plot,
    tint: rgb({ plough: '#bc9a74', mow: '#c4d58f', rapeseed: '#ecd962', wheat: '#e6cd82' }[name] ?? '#c9da9c'),
  })),
].map(crop => ({ ...crop, cos: Math.cos(crop.frame.rotation), sin: Math.sin(crop.frame.rotation) }));

function cropAt(x, z) {
  for (const { frame, plot, tint, cos, sin } of CROPS) {
    const dx = x - frame.x;
    const dz = z - frame.z;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (lx > plot.x0 && lx < plot.x1 && lz > plot.z0 && lz < plot.z1) return tint;
  }
  return null;
}

/** Mixes `tint` into the colour `c` by `t`. */
function mix(c, tint, t) {
  if (t <= 0) return;
  c[0] += (tint[0] - c[0]) * t;
  c[1] += (tint[1] - c[1]) * t;
  c[2] += (tint[2] - c[2]) * t;
}

/**
 * The colour of the ground at a point, much as the ground itself is coloured (see groundColor
 * in groundcolor.js) but paler, like a map: meadows, the woods, bare rock and snow higher up.
 */
function groundTint(x, z, h, slope, c) {
  const far = farLandAt(x, z);
  if (far) return farTint(far, x, z, h, slope, c);
  const r = Math.hypot(x, z);
  c[0] = TINT.meadow[0];
  c[1] = TINT.meadow[1];
  c[2] = TINT.meadow[2];
  // The forest's ground lies high without being bare, so it is coloured as if it lay lower.
  const forest = inForest(x, z, -60);
  if (forest) h -= 70;
  mix(c, TINT.dry, clamp(0.2 + 0.12 * Math.sin(x * 0.009 + z * 0.017) + Math.max(0, h - 15) * 0.004, 0, 1));
  const foothills = inFoothills(x, z);
  if (h > (foothills ? 80 : 45) && !inRocktown(x, z)) mix(c, TINT.high, Math.min(1, (h - (foothills ? 80 : 45)) / 80));
  // The rock town's heath is pale sand with heather on it.
  if (inRocktown(x, z)) {
    mix(c, TINT.heath, 0.8);
    mix(c, TINT.heather, smoothstep(fractalNoise(x / 78 + 6.3, z / 78 + 1.9, 2, 559), 0.56, 0.67) * 0.5);
  }
  // The woods, with a clean edge where the trees grow thick: the same noise that decides where
  // they grow (buildTrees in scenery.js).
  // The lakeland's woods and the rock town's are their own (buildLakelandScenery and
  // buildRocktownScenery in scenery.js), and thinner.
  const rocktown = inRocktown(x, z, -60);
  const woods = inLakeland(x, z, -60)
    ? smoothstep(fractalNoise(x / 140 + 7.7, z / 140 + 2.2, 2, 463), 0.5, 0.56) * 0.7
    : rocktown
      ? smoothstep(fractalNoise(x / 130 + 4.1, z / 130 + 8.6, 2, 547), 0.5, 0.58) * 0.6
      : inFoothills(x, z, -60)
        ? smoothstep(fractalNoise(x / 140 + 2.3, z / 140 + 7.1, 2, 6277), 0.5, 0.6) *
          0.6 *
          (foothillsField(x, z) ? 0 : 1)
        : forest
          ? forestWoods(x, z)
          : smoothstep(fractalNoise(x / 150 + 3.3, z / 150 + 8.1, 2, 5), 0.465, 0.49);
  const rocky = rockiness(x, z);
  // The desert, where the woods give way to sand.
  const sand = desertness(x, z);
  mix(c, TINT.woods, woods * (1 - smoothstep(h, 88, 100)) * (1 - rocky) * (1 - sand) * (1 - smoothstep(slope, 0.8, 1)));
  mix(c, rocktown ? TINT.sandstone : TINT.rock, smoothstep(slope, 0.6, 1.05) * 0.85);
  if (!inRocktown(x, z)) mix(c, TINT.alpine, smoothstep(h, 86, 108) * 0.75);
  if (h > 90) mix(c, TINT.snow, snowCover(x, z, h) * (1 - smoothstep(slope, 0.85, 1.3)));
  if (rocky > 0) mix(c, TINT.stone, rocky * 0.85);
  if (sand > 0) mix(c, TINT.desert, smoothstep(sand, 0.25, 0.75));
  const winter = winterness(x, z);
  mix(c, TINT.winter, winter * 0.9);
  // The mountains round the Lofoten coast show as dark grey rock, streaked with snow.
  if (winter > 0) mix(c, TINT.coastRock, smoothstep(slope, 0.55, 1.1) * winter * 0.8);
  if (lakeDistance(x, z) < 2.2) mix(c, TINT.sand, 1 - smoothstep(h, LAKE.level + 0.35, LAKE.level + 1.2));
  if (inLakeland(x, z)) mix(c, TINT.sand, 1 - smoothstep(h, LAKELAND.level + 0.3, LAKELAND.level + 1));
  const pond = inRocktown(x, z) ? ROCKTOWN.waterAt(x, z) : -Infinity;
  if (pond > -Infinity) mix(c, TINT.sand, 1 - smoothstep(h, pond + 0.3, pond + 1.2));
  const crop = r < 400 ? cropAt(x, z) : foothillsField(x, z);
  if (crop) mix(c, crop, 0.9);
  if (x > 1300 && z > -440) islandTint(x, z, h, c);
  if (x > 1200 && z > 640) beachTint(x, z, h, c);
  if (x > NEWTOWN.x - NEWTOWN.half && x < NEWTOWN.x + NEWTOWN.half && NEWTOWN.outside(x, z) < 0) newtownTint(x, z, c);
}

const BEACH_TINT = { dry: rgb('#f0e2ba'), wet: rgb('#dcc596'), wood: rgb('#b9c48f'), dune: rgb('#dcd8a0') };
/** The beach's ground: pale sand, darker by the water, a little green over the dunes, and the wood it is reached through. */
function beachTint(x, z, h, c) {
  if (!inBeach(x, z, -12)) return;
  mix(c, BEACH_TINT.wood, 0.8);
  mix(c, BEACH_TINT.dry, sandness(x, z));
  mix(c, BEACH_TINT.dune, 0.8 * marramAt(x, z) * sandness(x, z));
  if (beachSand(x, z) === 'wetsand') mix(c, BEACH_TINT.wet, 0.8);
}

const NEWTOWN_TINT = { rough: rgb('#d5cf98'), lawn: rgb('#bfd08c'), earth: rgb('#d6bc94'), paving: rgb('#e4e2da') };
const NEWTOWN_LAWNS = new Set(['house', 'terrace', 'flats']);
const NEWTOWN_BUILDING = new Set(['render', 'shell', 'walls', 'slab', 'yard', 'dig', 'pegged', 'rising']);
/** The new town's ground: rough grass between, lawns in its gardens, bare earth on its building plots and its yards paved. */
function newtownTint(x, z, c) {
  mix(c, NEWTOWN_TINT.rough, 0.9);
  for (const plot of NEWTOWN.plots) {
    const [cos, sin] = [Math.cos(plot.rotation), Math.sin(plot.rotation)];
    const [dx, dz] = [x - plot.x, z - plot.z];
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) > plot.width / 2 || lz > 0 || lz < -plot.depth) continue;
    if (NEWTOWN_LAWNS.has(plot.kind)) mix(c, NEWTOWN_TINT.lawn, 0.9);
    if (NEWTOWN_BUILDING.has(plot.kind)) mix(c, NEWTOWN_TINT.earth, 0.9);
    break;
  }
  if (NEWTOWN.yards.some(yard => NEWTOWN.inBox(yard, x, z))) mix(c, NEWTOWN_TINT.paving, 1);
}

/** A far land's ground on the map: as it is coloured there (see its own file), but paler, with its bare rock and its snow. */
function farTint(land, x, z, h, slope, c) {
  land.color(x, z, h, 1 / Math.hypot(slope, 1), farTone);
  farTone.convertLinearToSRGB().toArray(c);
  for (let k = 0; k < 3; k++) c[k] *= 255;
  mix(c, TINT.paper, 0.42);
  if (land.stone) land.stone(x, z, h, farTone);
  const rock = land.stone
    ? farTone
        .convertLinearToSRGB()
        .toArray()
        .map(v => v * 255)
    : TINT.rock;
  mix(c, rock, smoothstep(slope, 0.6, 1.05) * 0.85);
  mix(c, TINT.snow, snowCover(x, z, h) * (1 - smoothstep(slope, 0.85, 1.3)));
}
const farTone = new THREE.Color();

const ISLAND_TINT = { pasture: rgb('#c9d293'), cinders: rgb('#a8857a'), lava: rgb('#9c9a90'), sand: rgb('#8f8b86') };
/** The island's ground: green pasture, the cone's red-brown cinders, the grey lava and the black sand. */
function islandTint(x, z, h, c) {
  const inland = ISLAND.shore(x, z);
  if (inland < -4) return;
  const { cone, lava } = ISLAND;
  mix(c, ISLAND_TINT.pasture, 0.8);
  mix(c, ISLAND_TINT.cinders, 1 - smoothstep(Math.hypot(x - cone.x, z - cone.z), cone.foot - 20, cone.foot));
  mix(c, ISLAND_TINT.lava, 1 - smoothstep(lava.reach(x, z), 0.9, 1.1));
  mix(c, ISLAND_TINT.sand, (1 - smoothstep(h, 44.6, 46.5)) * (1 - ISLAND.cliffness(x, z)));
}

/**
 * Where the harbour's picture and the island's show: inside their fences, and over the sea between them, fading out up the coast's mountains.
 * The coast's fringe of land narrows away from the harbour, so it ends before the pictures' edges and the open sea's shore runs on from it.
 */
const eastShows = (x, z) => {
  const over =
    smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 8, VALLEY_RADIUS + 2) *
    smoothstep(Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z), ROCKTOWN.radius - 8, ROCKTOWN.radius + 2);
  if (over === 0) return 0;
  const away = 1 + 20 * smoothstep(Math.abs(z - HARBOUR.z), HARBOUR.radius - 80, HARBOUR.radius);
  const inland = (HARBOUR.shoreAt(z) - x) * away;
  // Out at sea it all shows, however far the harbour is.
  if (inland <= 2) return over;
  return over * (1 - smoothstep(Math.min(polygonDistance(HARBOUR.outline, x, z), inland), 2, 40));
};

/**
 * How thick the forest's woods are: thick but in its glades, out on its bog and in the clearings
 * round its lodge and its meadow (see buildForestScenery in scenery.js).
 */
const forestWoods = (x, z) => {
  const glade = smoothstep(fractalNoise(x / 90 + 1.7, z / 90 + 5.3, 2, 6333), 0.62, 0.74);
  const bog = 1 - smoothstep(FOREST.bogOut(x, z), 2, 8);
  const clear = FOREST.clearings.some(c => Math.hypot(x - c.x, z - c.z) < c.r) ? 1 : 0;
  return 0.95 * (1 - glade * 0.7) * (1 - bog) * (1 - clear);
};

/** The foothills' fields in their colours, as the valley's. */
const FOOT_CROPS = { hay: rgb('#c4d58f'), grain: rgb('#e6cd82'), rape: rgb('#ecd962'), orchard: rgb('#a9c486') };
const foothillsField = (x, z) => {
  if (!inFoothills(x, z)) return null;
  const plot = FOOTHILLS.plotAt(x, z);
  return plot ? FOOT_CROPS[plot.kind] : null;
};

/** Beyond the fence the ground fades into the paper, all the way by the picture's edge. */
const fadeBeyond = (x, z) => smoothstep(Math.hypot(x, z), VALLEY_RADIUS + 2, MAP_EXTENT - 2);

/** The same round the Lofoten coast: out past its fence, the ground fades into the paper. */
const fadeBeyondCoast = (x, z) =>
  smoothstep(Math.hypot(x - LOFOTEN.x, z - LOFOTEN.z), LOFOTEN.radius + 2, LOFOTEN.radius + 40);

/**
 * The lakeland's picture lies over the valley's, so rather than fade into the paper it is clear
 * wherever the valley's picture has the ground: inside the valley's fence, and out past its own.
 */
const lakelandShows = (x, z) =>
  smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 8, VALLEY_RADIUS + 2) *
  (1 - smoothstep(Math.hypot(x - LAKELAND.x, z - LAKELAND.z), LAKELAND.radius + 2, LAKELAND.radius + 40));
/** The same for the rock town's. */
const rocktownShows = (x, z) =>
  smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 8, VALLEY_RADIUS + 2) *
  (1 - smoothstep(Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z), ROCKTOWN.radius + 2, ROCKTOWN.radius + 40));
/** And the foothills'. */
const foothillsShows = (x, z) =>
  smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 8, VALLEY_RADIUS + 2) *
  (1 - smoothstep(Math.hypot(x - FOOTHILLS.x, z - FOOTHILLS.z), FOOTHILLS.radius + 2, FOOTHILLS.radius + 40));
/** And the forest's. */
const forestShows = (x, z) =>
  smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 8, VALLEY_RADIUS + 2) * (1 - smoothstep(FOREST.outside(x, z), 2, 40));

/** And the gorge's. */
const gorgeShows = (x, z) =>
  smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 8, VALLEY_RADIUS + 2) * (1 - smoothstep(GORGE.outside(x, z), 2, 40));

/**
 * And the mountains', clear but for their capsule and the neck down to the valley, which is
 * asked about only near the neck.
 */
const mountainsShows = (x, z) => {
  const { road, neck, local, outside } = MOUNTAINS;
  const { a, c } = local(x, z);
  let off = outside(a, c);
  const mouth = road.at((neck.from + neck.to) / 2);
  if (off > 2 && Math.hypot(x - mouth.x, z - mouth.z) < neck.to - neck.from + neck.width + 40) {
    const { s, distance } = road.nearest(x, z);
    if (s > neck.from - 40 && s < neck.to) off = Math.min(off, distance - neck.width);
  }
  return smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 8, VALLEY_RADIUS + 2) * (1 - smoothstep(off, 2, 40));
};

/** And the new town's, clear but for its square and the neck its road comes up by. */
const newtownShows = (x, z) => {
  const { road, neck, outside } = NEWTOWN;
  let off = outside(x, z);
  if (off > 2 && x < 1000 && z < 600) {
    const { s, distance } = road.nearest(x, z);
    if (s > neck.from - 40 && s < neck.to) off = Math.min(off, distance - neck.width);
  }
  return smoothstep(Math.hypot(x, z), VALLEY_RADIUS - 8, VALLEY_RADIUS + 2) * (1 - smoothstep(off, 2, 40));
};

/** And the frozen sea's, clear but for its two shores. */
const frozenShows = (x, z) =>
  smoothstep(Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z), ROCKTOWN.radius - 8, ROCKTOWN.radius + 2) *
  (1 - smoothstep(FROZENSEA.outside(x, z), 2, 40));

/** The frozen sea's picture's place and how it is painted (see regions): its water is under the ice drawn on it. */
function frozenRegion() {
  const inset = MAP_INSETS.find(({ id }) => id === 'frozensea');
  return {
    x0: inset.x - inset.half,
    z0: inset.z - inset.half,
    size: 2 * inset.half,
    px: inset.px,
    fade: () => 0,
    shows: frozenShows,
    fences: FROZEN_FENCES,
    boxes: [],
  };
}

/** The new town's picture's place and how it is painted (see regions): it has no still water. */
function newtownRegion() {
  const inset = MAP_INSETS.find(({ id }) => id === 'newtown');
  return {
    x0: inset.x - inset.half,
    z0: inset.z - inset.half,
    size: 2 * inset.half,
    px: inset.px,
    fade: () => 0,
    shows: newtownShows,
    fences: FENCES.filter(fence => fence.newtown),
    boxes: [],
  };
}

/** The beach's picture's place and how it is painted (see regions): the sea along it is its water. */
function beachRegion() {
  const inset = MAP_INSETS.find(({ id }) => id === 'beach');
  const [x0, z0, size] = [inset.x - inset.half, inset.z - inset.half, 2 * inset.half];
  const fences = FENCES.filter(fence => fence.beach);
  const { road, neck, outline } = BEACH;
  return {
    x0,
    z0,
    size,
    px: inset.px,
    fade: () => 0,
    // Clear but for the land inside its fence, and the sea out to it, and the cleft up to the new town.
    shows: (x, z) => {
      let off = polygonDistance(outline, x, z);
      if (off > 2 && z < 940) {
        const { s, distance } = road.nearest(x, z);
        if (s < neck.to) off = Math.min(off, distance - neck.width);
      }
      // On land it fades into the paper; out at sea it stops short, or the sea's floor would show through as it faded.
      const fade = x > BEACH.shoreAt(z) + 20 ? 4 : 40;
      return (1 - smoothstep(off, 2, fade)) * smoothstep(NEWTOWN.outside(x, z), 0, 2);
    },
    fences,
    boxes: [{ x0, x1: x0 + size, z0, z1: z0 + size, only: (x, z) => x > BEACH.shoreAt(z) - 45 && z > 860 }],
  };
}

/** The gorge's picture's place and how it is painted (see regions): its reservoir is its still water. */
function gorgeRegion() {
  const inset = MAP_INSETS.find(({ id }) => id === 'gorge');
  const box = {
    x0: inset.x - inset.half,
    x1: inset.x + inset.half,
    z0: inset.z - inset.half,
    z1: inset.z + inset.half,
  };
  return {
    x0: box.x0,
    z0: box.z0,
    size: 2 * inset.half,
    px: inset.px,
    fade: () => 0,
    shows: gorgeShows,
    fences: FENCES.filter(fence => fence.gorge),
    boxes: [{ ...box, only: (x, z) => inGorge(x, z, 2) }],
  };
}

/** A far land's picture's place and how it is painted (see regions): a square round the land and the road to it. */
function farRegion(land) {
  const { road, neck, outside, x, z, half } = land;
  const [first] = road.samples;
  const [x0, x1] = [Math.min(first.x, x - half.x) - 44, Math.max(first.x, x + half.x) + 44];
  const [z0, z1] = [Math.min(first.z, z - half.z) - 44, Math.max(first.z, z + half.z) + 44];
  const size = Math.max(x1 - x0, z1 - z0);
  /** The box the road's neck lies in, with its faded edges. */
  const along = {
    x0: Math.min(...road.samples.map(p => p.x)) - neck.width - 40,
    x1: Math.max(...road.samples.map(p => p.x)) + neck.width + 40,
    z0: Math.min(...road.samples.map(p => p.z)) - neck.width - 40,
    z1: Math.max(...road.samples.map(p => p.z)) + neck.width + 40,
  };
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  return {
    x0: cx - size / 2,
    z0: cz - size / 2,
    size,
    px: 1024,
    fade: () => 0,
    // Clear but for the land and its road's neck, and over whatever the pictures on this side of the border show.
    shows(px, pz) {
      if (layout.insideNearFence(px, pz)) return 0;
      let off = outside(px, pz);
      if (off > 2 && Math.min(px - along.x0, along.x1 - px, pz - along.z0, along.z1 - pz) > 0)
        off = Math.min(off, road.nearest(px, pz).distance - neck.width);
      return 1 - smoothstep(off, 2, 40);
    },
    fences: FENCES.filter(fence => fence.far === land.id),
    boxes: [{ x0, x1, z0, z1, only: (px, pz) => outside(px, pz) < 40 }],
  };
}

/** The mountains' picture's place and how it is painted (see regions): it has no still water, only ice. */
function mountainsRegion() {
  const inset = MAP_INSETS.find(({ id }) => id === 'mountains');
  return {
    x0: inset.x - inset.half,
    z0: inset.z - inset.half,
    size: 2 * inset.half,
    px: inset.px,
    fade: () => 0,
    shows: mountainsShows,
    fences: FENCES.filter(fence => fence.mountains),
    boxes: [],
  };
}

/**
 * A picture's place in the world and how it is painted: its square's corner (x0, z0), `size`
 * metres across and `px` pixels, `fade(x, z)` how far the ground has faded into the paper,
 * and the boxes round its still water. With `shows(x, z)` it is clear where that is 0, and its
 * lines are clipped to the `fences` given.
 */
function regions() {
  const [inset, land, rocks, hills, woods] = MAP_INSETS;
  // The harbour's and the island's squares, each asked about its water only out in the sea.
  const east = id => {
    const { x, z, half, px } = MAP_INSETS.find(other => other.id === id);
    const box = { x0: x - half, x1: x + half, z0: z - half, z1: z + half };
    return {
      x0: box.x0,
      z0: box.z0,
      size: 2 * half,
      px,
      fade: () => 0,
      shows: eastShows,
      fences: [HARBOUR_FENCE, ISLAND_FENCE],
      boxes: [{ ...box, only: (x, z) => x > HARBOUR.shoreAt(z) - 4 }],
    };
  };
  const woodSquare = {
    x0: woods.x - woods.half,
    x1: woods.x + woods.half,
    z0: woods.z - woods.half,
    z1: woods.z + woods.half,
  };
  const hillSquare = {
    x0: hills.x - hills.half,
    x1: hills.x + hills.half,
    z0: hills.z - hills.half,
    z1: hills.z + hills.half,
  };
  const square = { x0: land.x - land.half, x1: land.x + land.half, z0: land.z - land.half, z1: land.z + land.half };
  const rockSquare = {
    x0: rocks.x - rocks.half,
    x1: rocks.x + rocks.half,
    z0: rocks.z - rocks.half,
    z1: rocks.z + rocks.half,
  };
  return {
    harbour: east('harbour'),
    island: east('island'),
    forest: {
      x0: woodSquare.x0,
      z0: woodSquare.z0,
      size: 2 * woods.half,
      px: woods.px,
      fade: () => 0,
      shows: forestShows,
      fences: [FENCES[5]],
      boxes: [
        {
          x0: FOREST.x - FOREST.half[0] - 4,
          x1: FOREST.x + FOREST.half[0] + 4,
          z0: FOREST.z - FOREST.half[1] - 4,
          z1: FOREST.z + FOREST.half[1] + 4,
          only: (x, z) => inForest(x, z, 2),
        },
      ],
    },
    foothills: {
      x0: hillSquare.x0,
      z0: hillSquare.z0,
      size: 2 * hills.half,
      px: hills.px,
      fade: () => 0,
      shows: foothillsShows,
      fences: [FENCES[4]],
      boxes: [{ ...hillSquare, only: (x, z) => inFoothills(x, z, 2) }],
    },
    rocktown: {
      x0: rockSquare.x0,
      z0: rockSquare.z0,
      size: 2 * rocks.half,
      px: rocks.px,
      fade: () => 0,
      shows: rocktownShows,
      fences: [FENCES[3]],
      boxes: [{ ...rockSquare, only: (x, z) => inRocktown(x, z, 2) }],
      marks: ROCK_PIECES,
      camp: true,
    },
    lakeland: {
      x0: square.x0,
      z0: square.z0,
      size: 2 * land.half,
      px: land.px,
      fade: () => 0,
      shows: lakelandShows,
      fences: [FENCES[2]],
      boxes: [{ ...square, only: (x, z) => inLakeland(x, z, 2) }],
    },
    valley: { x0: -MAP_EXTENT, z0: -MAP_EXTENT, size: 2 * MAP_EXTENT, px: SIZE, fade: fadeBeyond, boxes: waterBoxes() },
    // The whole inset's square is asked about its water, but only where it is the bay's or the fjord's.
    lofoten: {
      x0: inset.x - inset.half,
      z0: inset.z - inset.half,
      size: 2 * inset.half,
      px: inset.px,
      fade: fadeBeyondCoast,
      boxes: [
        {
          x0: inset.x - inset.half,
          x1: inset.x + inset.half,
          z0: inset.z - inset.half,
          z1: inset.z + inset.half,
          only: (x, z) => inFjord(x, z, 8),
        },
      ],
    },
  };
}

/** World boxes round the still water, the only places worth asking whether a pixel is wet. */
function waterBoxes() {
  const around = (points, margin) => ({
    x0: Math.min(...points.map(p => p.x)) - margin,
    x1: Math.max(...points.map(p => p.x)) + margin,
    z0: Math.min(...points.map(p => p.z)) - margin,
    z1: Math.max(...points.map(p => p.z)) + margin,
  });
  return [
    { x0: LAKE.x - LAKE.rx * 2, x1: LAKE.x + LAKE.rx * 2, z0: LAKE.z - LAKE.rz * 2, z1: LAKE.z + LAKE.rz * 2 },
    around([WATERFALL], WATERFALL.poolRadius + 6),
    around([SPRING], SPRING.radius + 2),
    around(OXBOW.path.samples, 12),
    around(FJORD.path.samples, FJORD.bay.reach + 6),
    ...PONDS.map(pond => around([pond], pond.radius + 2)),
  ];
}

const makeCanvas = (width, height = width) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

/** The ground's height averaged over a few metres, which rounds off the facets of its triangles along the shore. */
const smoothHeight = (x, z) =>
  (terrainHeight(x, z) * 2 +
    terrainHeight(x - 1.8, z - 1.8) +
    terrainHeight(x + 1.8, z - 1.8) +
    terrainHeight(x - 1.8, z + 1.8) +
    terrainHeight(x + 1.8, z + 1.8)) /
  6;

/**
 * The open sea off the east coast, as shapes in world metres: its shore, where the water really
 * starts east of the coast's line every few metres from the world's north edge to its south, and
 * the water east of it, out past the world's edge so it fills the map wherever the harbour's and
 * the island's pictures don't reach.
 */
let openSea = null;
function openSeaShapes() {
  if (openSea) return openSea;
  const half = layout.WORLD_SIZE / 2;
  const far = 4 * half;
  const points = [];
  for (let z = -half; z <= half; z += 4) {
    let x = HARBOUR.shoreAt(z) - 2;
    for (let n = 0; n < 120 && !(waterLevel(x, z) - smoothHeight(x, z) > 0); n++) x += 1;
    points.push([x, z]);
  }
  points.unshift([points[0][0], -far]);
  points.push([points.at(-1)[0], far]);
  const shore = new Path2D();
  points.forEach(([x, z], i) => (i ? shore.lineTo(x, z) : shore.moveTo(x, z)));
  const water = new Path2D(shore);
  water.lineTo(far, far);
  water.lineTo(far, -far);
  water.closePath();
  openSea = { shore, water };
  return openSea;
}

/**
 * Draws the open sea, in the fjord's colours, on a canvas whose transform maps world metres to
 * its pixels, `scale` pixels to a metre, before the pictures, which lie over it.
 */
export function drawOpenSea(ctx, scale) {
  const { shore, water } = openSeaShapes();
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  ctx.lineWidth = Math.max(1.2 / scale, 1.5);
  ctx.strokeStyle = '#6aa5b8';
  ctx.stroke(shore);
  ctx.fillStyle = WATER;
  ctx.fill(water);
  ctx.restore();
}

/**
 * The still water in one world box of the picture of `region`, pixel by pixel, deeper water darker:
 * its pixels and where in the picture their corner lies, or null where the box lies outside it.
 */
function* waterPixels(region, box) {
  const scale = region.px / region.size;
  const i0 = clamp(Math.floor((box.x0 - region.x0) * scale), 0, region.px);
  const i1 = clamp(Math.ceil((box.x1 - region.x0) * scale), 0, region.px);
  const j0 = clamp(Math.floor((box.z0 - region.z0) * scale), 0, region.px);
  const j1 = clamp(Math.ceil((box.z1 - region.z0) * scale), 0, region.px);
  if (i1 <= i0 || j1 <= j0) return null;
  const image = blank(i1 - i0, j1 - j0);
  const c = [0, 0, 0];
  // A couple of thousand pixels at a time.
  const rows = Math.max(1, Math.floor(2000 / (i1 - i0)));
  for (let j = j0; j < j1; j++) {
    if ((j - j0) % rows === rows - 1) yield;
    const z = (j + 0.5) / scale + region.z0;
    for (let i = i0; i < i1; i++) {
      const x = (i + 0.5) / scale + region.x0;
      if (box.only && !box.only(x, z)) continue;
      const level = waterLevel(x, z);
      if (level === -Infinity) continue;
      const depth = level - smoothHeight(x, z);
      if (!(depth > 0)) continue;
      c[0] = TINT.shallow[0];
      c[1] = TINT.shallow[1];
      c[2] = TINT.shallow[2];
      mix(c, TINT.deep, smoothstep(depth, 0.3, 3));
      mix(c, TINT.paper, region.fade(x, z));
      const k = ((j - j0) * (i1 - i0) + (i - i0)) * 4;
      image.data[k] = c[0];
      image.data[k + 1] = c[1];
      image.data[k + 2] = c[2];
      image.data[k + 3] = 255 * smoothstep(depth, 0, 0.3) * (region.shows?.(x, z) ?? 1);
    }
  }
  return { x: i0, y: j0, ...image };
}

const ROCK_MARK = '#d9c9a6';
const ROCK_MARK_EDGE = '#8d7a5a';

/**
 * Small rock marks, a paler fill with a darker edge, one for each tower of sandstone and a longer one
 * along each buttress of the scarp, with the ctx already set to the picture's metres.
 */
function drawRockMarks(ctx, pieces) {
  ctx.lineCap = 'round';
  for (const { kind, solid } of pieces) {
    const [x0, z0, x1, z1] =
      solid.ax === undefined ? [solid.x, solid.z, solid.x, solid.z] : [solid.ax, solid.az, solid.bx, solid.bz];
    const width = kind === 'buttress' ? 4.4 : Math.max(3.4, solid.radius * 1.5);
    ctx.beginPath();
    ctx.moveTo(x0, z0);
    ctx.lineTo(x1, z1);
    ctx.strokeStyle = ROCK_MARK_EDGE;
    ctx.lineWidth = width + 1.4;
    ctx.stroke();
    ctx.strokeStyle = ROCK_MARK;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

const CAMP_COLORS = { tent: '#c2553a', wood: '#7a5a3a', sand: '#d9b46a', edge: '#6b4e2e' };

/**
 * The little marks of the rock town's camp and beach: a tent for each of the camp's tents, the jetty
 * as a line with three squares for the bathing huts beside the track, and a cone of sand at the pit, with
 * the ctx already set to the picture's metres.
 */
function drawCampMarks(ctx) {
  const { camp, beach, pit } = layout.ROCKCAMP;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const fill = (color, edge) => {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  };
  for (const tent of camp.tents) {
    ctx.beginPath();
    ctx.moveTo(tent.x, tent.z - 3.4);
    ctx.lineTo(tent.x + 3.2, tent.z + 2.4);
    ctx.lineTo(tent.x - 3.2, tent.z + 2.4);
    ctx.closePath();
    fill(CAMP_COLORS.tent, CAMP_COLORS.edge);
  }
  const jetty = beach.jetty;
  const tip = beach.at(-10, jetty.length - 1.6);
  const root = beach.at(-10, -1.6);
  ctx.beginPath();
  ctx.moveTo(root.x, root.z);
  ctx.lineTo(tip.x, tip.z);
  ctx.strokeStyle = CAMP_COLORS.edge;
  ctx.lineWidth = 4.4;
  ctx.stroke();
  ctx.strokeStyle = CAMP_COLORS.wood;
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const t of [0, 0.5, 1]) {
    const x = beach.huts.a.x + (beach.huts.b.x - beach.huts.a.x) * t;
    const z = beach.huts.a.z + (beach.huts.b.z - beach.huts.a.z) * t;
    ctx.beginPath();
    ctx.rect(x - 2, z - 2, 4, 4);
    fill('#f1e8cf', CAMP_COLORS.edge);
  }
  // The cone stands 9.2 m along the pit's own -X from the machine, and 0.6 m to one side.
  const [sin, cos] = [Math.sin(pit.rotation), Math.cos(pit.rotation)];
  const cone = { x: pit.x - 9.2 * cos + 0.6 * sin, z: pit.z + 9.2 * sin + 0.6 * cos };
  ctx.beginPath();
  ctx.arc(cone.x, cone.z, 4.2, 0, Math.PI * 2);
  fill(CAMP_COLORS.sand, CAMP_COLORS.edge);
}

/** A picture with nothing on it yet: its size, and four bytes a pixel. */
const blank = (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });

/**
 * Works out the pixels of the picture of one region, yielding every so often so the work can be
 * spread over frames: the `ground` at half the picture's size, shaded by the lie of the land as if
 * lit from the north-west, and the still `water`, a list. Plain data, so it is done in Node when the
 * game is built (see scripts/map.mjs), and on the page only where that isn't to be had.
 */
export function* regionPixels(region) {
  // The ground's colours are worked out at half the pixels and smoothed up: the height grid is 4 m apart anyway.
  const half = region.px / 2;
  const cell = region.size / half;
  const atX = i => region.x0 + (i + 0.5) * cell;
  const atZ = j => region.z0 + (j + 0.5) * cell;
  const heights = new Float32Array(half * half);
  for (let j = 0; j < half; j++) {
    const z = atZ(j);
    for (let i = 0; i < half; i++) heights[j * half + i] = terrainHeight(atX(i), z);
    if (j % 32 === 31) yield;
  }
  const ground = blank(half, half);
  const c = [0, 0, 0];
  // Slopes are taken across a few cells, which smooths over the facets of the ground, and
  // exaggerated a little so the gentle valley floor still shows its shape.
  const relief = 1.5;
  const reach = 2;
  const [lx, ly, lz] = [-0.5, Math.SQRT1_2, -0.5];
  for (let j = 0; j < half; j++) {
    const z = atZ(j);
    const up = Math.max(j - reach, 0) * half;
    const down = Math.min(j + reach, half - 1) * half;
    for (let i = 0; i < half; i++) {
      const x = atX(i);
      const k = j * half + i;
      const h = heights[k];
      const left = heights[j * half + Math.max(i - reach, 0)];
      const sx = (heights[j * half + Math.min(i + reach, half - 1)] - left) / (2 * reach * cell);
      const sz = (heights[down + i] - heights[up + i]) / (2 * reach * cell);
      const shows = region.shows?.(x, z) ?? 1;
      if (shows === 0) continue;
      const fade = region.fade(x, z);
      if (fade < 1) groundTint(x, z, h, Math.hypot(sx, sz), c);
      // Lit from the north-west: 1 on flat ground, darker on slopes facing away.
      const nx = -sx * relief;
      const nz = -sz * relief;
      const light = (nx * lx + ly + nz * lz) / Math.hypot(nx, 1, nz) / ly;
      const shade = clamp(1 + (light - 1) * 0.5, 0.7, 1.12);
      const o = k * 4;
      for (let n = 0; n < 3; n++) ground.data[o + n] = lerp(c[n] * shade, TINT.paper[n], fade);
      ground.data[o + 3] = 255 * shows;
    }
    if (j % 8 === 7) yield;
  }
  yield;
  const water = [];
  for (const box of region.boxes) {
    const tile = yield* waterPixels(region, box);
    if (tile) water.push(tile);
    yield;
  }
  return { ground, water };
}

/** Draws the picture of one region from its ground and water, as images a canvas can draw, with the lines on top. */
function drawRegion(region, { ground, water }) {
  const picture = makeCanvas(region.px);
  const ctx = picture.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // The ground is smoothed up from half the pixels.
  ctx.drawImage(ground, 0, 0, region.px, region.px);
  for (const { x, y, image } of water) ctx.drawImage(image, x, y);
  const scale = region.px / region.size;
  ctx.setTransform(scale, 0, 0, scale, -region.x0 * scale, -region.z0 * scale);
  drawMapLines(ctx, scale, region.fences);
  if (region.marks) drawRockMarks(ctx, region.marks);
  if (region.camp) drawCampMarks(ctx);
  return picture;
}

/**
 * The pieces the map's picture is made of, in the order they are drawn over one another: the
 * valley's, and then those of the places out past its fence, each with its `id` and how it is painted
 * (see regions). A piece costs nothing until it is about to be seen, however many there are.
 */
export function mapPieces() {
  const { valley, lofoten, lakeland, rocktown, foothills, forest, harbour, island } = regions();
  return Object.entries({
    valley,
    lofoten,
    lakeland,
    rocktown,
    foothills,
    forest,
    harbour,
    island,
    gorge: gorgeRegion(),
    newtown: newtownRegion(),
    beach: beachRegion(),
    frozensea: frozenRegion(),
    mountains: mountainsRegion(),
    ...Object.fromEntries(FAR_LANDS.map(land => [land.id, farRegion(land)])),
  }).map(([id, region]) => ({ id, ...region }));
}

/** The ground and the water of a piece as they were painted when the game was built, or null where they weren't. */
async function fetchPixels(id) {
  // The address of the files is set when the page is built or served (see scripts/map.mjs).
  const address = typeof __MAP_PICTURES__ === 'undefined' ? null : __MAP_PICTURES__;
  if (!address) return null;
  try {
    const response = await fetch(new URL(`${address}${id}.bin`, document.baseURI));
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    const { ground, water } = unpack(await response.arrayBuffer());
    const decoded = png => createImageBitmap(new Blob([png], { type: 'image/png' }));
    const tiles = water.map(async ({ x, y, png }) => ({ x, y, image: await decoded(png) }));
    return { ground: await decoded(ground), water: await Promise.all(tiles) };
  } catch (error) {
    console.warn(`The map of the ${id} is painted here rather than loaded:`, error);
    return null;
  }
}

/** How much of each frame goes into painting a piece on the page, in milliseconds: with the map open, and while driving. */
const PAINTING_OPEN = 40;
const PAINTING = 4;
/** A piece is fetched once it lies this near what is seen, and let go of once it is this much farther still, in metres. */
const SOON = 100;
const LATER = 200;

const overlaps = (piece, box, margin) =>
  piece.x0 < box.x1 + margin &&
  piece.x0 + piece.size > box.x0 - margin &&
  piece.z0 < box.z1 + margin &&
  piece.z0 + piece.size > box.z0 - margin;

/**
 * The map's picture, shared by the full map and the minimap. Each says what part of the world it
 * shows with `want(who, box, onChange)`, the box in world metres, or null once it shows nothing: the
 * pieces there are fetched, `onChange` is called as each arrives, and those nobody is near any more
 * are let go of, as each takes several megabytes.
 */
export function createMapPicture() {
  let pieces = null;
  /** The canvases of the pieces held, by id, null while one is on its way. */
  const held = new Map();
  const views = new Map();
  let painting = Promise.resolve();

  /** Paints a piece on the page, a little each frame, after any other being painted. */
  function paintHere(piece) {
    painting = painting.then(async () => {
      const work = regionPixels(piece);
      for (;;) {
        const until = performance.now() + (views.has('map') ? PAINTING_OPEN : PAINTING);
        do {
          const { done, value } = work.next();
          if (!done) continue;
          const image = ({ width, height, data }) => {
            const canvas = makeCanvas(width, height);
            canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
            return canvas;
          };
          return {
            ground: image(value.ground),
            water: value.water.map(tile => ({ x: tile.x, y: tile.y, image: image(tile) })),
          };
        } while (performance.now() < until);
        await new Promise(requestAnimationFrame);
      }
    });
    return painting;
  }

  async function bring(piece) {
    held.set(piece.id, null);
    const images = (await fetchPixels(piece.id)) ?? (await paintHere(piece));
    // Let go of while it was on its way.
    if (!held.has(piece.id)) return;
    held.set(piece.id, drawRegion(piece, images));
    for (const { onChange } of views.values()) onChange?.();
  }

  const near = (piece, margin) => [...views.values()].some(({ box }) => overlaps(piece, box, margin));

  return {
    want(who, box, onChange) {
      if (box) views.set(who, { box, onChange });
      else views.delete(who);
      pieces ??= mapPieces();
      for (const piece of pieces) {
        if (!held.has(piece.id)) {
          if (near(piece, SOON)) bring(piece);
          continue;
        }
        // While the full map is open it may be moved back at any moment.
        if (views.has('map') || near(piece, SOON + LATER)) continue;
        const canvas = held.get(piece.id);
        // Its memory is given back at once, rather than when the browser next gets round to it.
        if (canvas) canvas.width = canvas.height = 0;
        held.delete(piece.id);
      }
    },
    /** Draws the pieces that overlap `box`, on a canvas whose transform maps world metres to its pixels. */
    draw(ctx, box) {
      for (const { id, x0, z0, size } of pieces ?? []) {
        const canvas = held.get(id);
        if (canvas && overlaps({ x0, z0, size }, box, 0)) ctx.drawImage(canvas, x0, z0, size, size);
      }
    },
    /** Whether there is a picture of the point (x, z), or none to wait for: out at sea, between the pieces, there isn't one. */
    shows(x, z) {
      const there = (pieces ?? []).filter(piece => overlaps(piece, { x0: x, x1: x, z0: z, z1: z }, 0));
      return !there.length || there.some(piece => held.get(piece.id));
    },
    /** Whether every piece wanted is there. */
    ready: () => [...held.values()].every(Boolean),
    /** The pieces held now, for the tests. */
    getState: () => [...held.keys()],
  };
}
