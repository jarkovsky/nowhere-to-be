// The green ground of the two towns that have streets, gardens and yards close together: the new town
// (see NEWTOWN in layout.js) and the houses up the slope from the harbour (see HARBOUR). How each
// garden lies on its plot, so that the ground's colours (see groundcolor.js), the grass that is
// left out of the paths and drives (see clearedGround in scenery.js), what is planted there and the
// houses themselves (see landmarks/newtownhouses.js and landmarks/porthouses.js) all agree.
import { createRandom, smoothstep, valueNoise } from '../core/math.js';
import { HARBOUR, NEWTOWN, ROAD_HALF_WIDTH } from './layout.js';

/** The plots that are building sites, and those with a lawn round what stands on them. */
export const BUILDING = new Set(['render', 'shell', 'walls', 'slab', 'yard', 'dig', 'pegged', 'rising']);
export const LAWNS = new Set(['house', 'terrace', 'flats']);

/** The new town's plots, each ready to be asked whether a point is on it. */
const PLOTS = NEWTOWN.plots.map(plot => ({
  plot,
  cos: Math.cos(plot.rotation),
  sin: Math.sin(plot.rotation),
}));

/** The plot of the new town (x, z) is on, and where on it: { plot, lx, lz }, its front at 0 and its back at -depth. Null between them. */
export function townPlotAt(x, z) {
  for (const { plot, cos, sin } of PLOTS) {
    const [dx, dz] = [x - plot.x, z - plot.z];
    const lx = dx * cos - dz * sin;
    if (Math.abs(lx) > plot.width / 2) continue;
    const lz = dx * sin + dz * cos;
    if (lz <= 0 && lz >= -plot.depth) return { plot, lx, lz };
  }
  return null;
}

/**
 * How a family house lies on its plot, across it: which `side` its drive is on (1 right, -1 left), half the plot's
 * width, how wide and deep the house is and where its middle is, where its door is from that, and the middle
 * of its drive and garage. It stands back from the pavement by SETBACK metres, and up to 1.5 m more.
 */
export function houseLies({ id, style, width }) {
  const side = (id + style) % 2 ? 1 : -1;
  const half = width / 2;
  const bw = Math.min(11.5, width - 7.5);
  return {
    side,
    half,
    bw,
    bd: style === 1 || style === 4 ? 11 : 9,
    hx: -side * (half - bw / 2 - 1.6),
    doorX: side * (bw / 2 - 1.75),
    gx: side * (half - 2.2),
  };
}
export const SETBACK = 7;

/** The two blocks of flats: how far their middles are from the middle of the plot, half their width, and their front and back. */
export const FLATS_AT = { x: 19.5, half: 12.5, front: -8, back: -20 };
/** The houses of the terrace: how many, how wide each is and where its front is. */
export const terraceUnits = ({ width }) => {
  const [count, unit] = [6, (width - 2) / 6];
  return Array.from({ length: count }, (_, k) => ({
    x: -width / 2 + 1 + unit * (k + 0.5),
    unit,
    front: -6 - (k % 2) * 0.6,
    door: unit / 2 - 1.9,
  }));
};

/** What grows on a plot with a lawn is cleared from its paving and its buildings, 0 to 1, at a point of its frame. */
function clearedOnPlot(plot, lx, lz) {
  if (plot.kind === 'house') {
    const { bw, bd, hx, doorX, gx } = houseLies(plot);
    if (lz > -SETBACK - 1.5 && Math.abs(lx - gx) < 1.85) return 1;
    if (lz > -SETBACK - 1.5 && Math.abs(lx - hx - doorX) < 0.85) return 1;
    const back = -SETBACK - bd;
    if (Math.abs(lx - hx) < bw / 2 && lz < -SETBACK - 1.5 && lz > back) return 1;
    // The terrace behind it, and the earth of the beds at the front and along the back.
    if (Math.abs(lx - hx) < Math.min(5, bw - 1) / 2 + 0.1 && lz <= back && lz > back - 4.8) return 1;
    return lz > -1.35 || lz < -plot.depth + 1.2 ? 0.7 : 0;
  }
  if (plot.kind === 'terrace') {
    for (const { x, unit, front, door } of terraceUnits(plot)) {
      const u = lx - x;
      if (Math.abs(u) > unit / 2) continue;
      if (lz < front && lz > front - 9.5) return 1;
      if (lz >= front && Math.abs(u - door) < 0.8) return 1;
      if (Math.abs(lz + 2.6) < 1.35 && Math.abs(u - 0.2) < 2.55) return 1;
      return lz >= front && lz < front + 0.9 ? 0.8 : 0;
    }
    return 0;
  }
  if (plot.kind === 'flats') {
    const { x, half, front, back } = FLATS_AT;
    const u = Math.abs(lx) - x;
    if (Math.abs(u) < half + 0.1 && lz < front && lz > back - 2.7) return 1;
    // The paths: to each door, across the front and the back, and between the two blocks.
    const across = Math.abs(lz - front - 2) < 1 || Math.abs(lz + plot.depth - 3) < 1;
    if ((across && Math.abs(lx) < plot.width / 2 - 1.8) || (Math.abs(u) < 1.1 && lz > front)) return 1;
    if (Math.abs(lx) < 1.6 && lz < -1.8) return 1;
    return lz > -1.5 ? 0.6 : 0;
  }
  return 0;
}

/** How far the grass is cleared from the new town's streets, yards, drives, paths and buildings at (x, z), from 0 to 1. */
export function clearedInNewtown(x, z) {
  const { circus, paved, gravel, road, yards, inBox, PAVEMENT, playground, police, hospital, shop } = NEWTOWN;
  const fromCircus = Math.hypot(x - circus.x, z - circus.z);
  if (fromCircus < circus.radius - ROAD_HALF_WIDTH - 0.2) return fromCircus < 0.8 ? 1 : 0;
  if (paved.some(path => path.isNear(x, z, PAVEMENT + 0.05))) return 1;
  if (gravel.some(path => path.isNear(x, z, ROAD_HALF_WIDTH + 0.5))) return 1;
  if (NEWTOWN.outside(x, z) < -1 && road.isNear(x, z, PAVEMENT + 0.05)) return 1;
  if ([...yards, playground, police.back, hospital.building, shop.building].some(b => inBox(b, x, z, 0.1))) return 1;
  const on = townPlotAt(x, z);
  return on ? clearedOnPlot(on.plot, on.lx, on.lz) : 0;
}

/** Something to plant, in the frame of a plot and then in the world: `kind` is 'bush', 'flowers', 'weed' or 'tree'. */
const planter = (plot, random, found) => {
  const at = NEWTOWN.plotFrame(plot);
  return (kind, lx, lz, scale, loose = 0.25) => {
    const p = at(lx + (random() - 0.5) * loose, lz + (random() - 0.5) * loose);
    found.push({ kind, x: p.x, z: p.z, scale: scale * (0.85 + random() * 0.3), chance: random(), plot: plot.id });
  };
};

function plantHouse(plot, random, put) {
  const { side, half, bw, bd, hx, doorX, gx } = houseLies(plot);
  const { depth, id } = plot;
  const open = x =>
    Math.abs(x - gx) > 2.4 &&
    Math.abs(x - hx - doorX) > 1.3 &&
    Math.abs(x - gx + side * 3.3) > 1.2 &&
    Math.abs(x) < half;
  // The border behind the front wall: flowers with low shrubs among them, in runs.
  for (let x = -half + 0.8; x < half - 0.6; x += 0.62) {
    if (!open(x)) continue;
    const drift = valueNoise(x / 2.2, id * 3.7, 6561);
    if (drift > 0.6) put('bush', x, -0.95, 0.34);
    else if (drift > 0.14) put('flowers', x, -0.9, 1.05, 0.4);
  }
  // Shrubs along the fence away from the drive and at the corner of the house.
  for (const [z, scale] of [
    [-2.6, 0.5],
    [-4.4, 0.62],
    [-6.1, 0.46],
  ])
    if (random() < 0.8) put('bush', -side * (half - 0.95), z, scale);
  // Behind the house: more of them down both sides, and a young tree on the lawn.
  const back = -SETBACK - bd - 2;
  for (const way of [-1, 1])
    for (let z = back; z > -depth + 2; z -= 2.3) if (random() < 0.55) put('bush', way * (half - 0.95), z, 0.52, 0.6);
  if ((id * 7 + plot.style) % 4 !== 3) put('tree', -side * (half - 2.4), -depth + 3.3, 0.5);
  if (id % 3 === 0) put('tree', -side * (half - 2.6), -4.2, 0.36);
}

function plantTerrace(plot, random, put) {
  for (const { x, unit, front, door } of terraceUnits(plot)) {
    for (let u = -unit / 2 + 0.7; u < door - 1.3; u += 0.6) {
      const drift = valueNoise((x + u) / 2, 5.5, 6562);
      if (drift > 0.62) put('bush', x + u, front + 0.45, 0.32, 0.1);
      else if (drift > 0.22) put('flowers', x + u, front + 0.45, 1, 0.3);
    }
    if (random() < 0.7) put('tree', x - unit / 2 + 1.6, -plot.depth + 3, 0.34);
    for (const u of [-1.6, 1.4]) put('bush', x + u, -plot.depth + 0.8, 0.5);
  }
}

function plantFlats(plot, random, put) {
  const { x, half, front, back } = FLATS_AT;
  for (const middle of [-x, x]) {
    for (let u = -half + 0.4; u < half; u += 0.75) {
      if (Math.abs(u) < 2.4) continue;
      const drift = valueNoise((middle + u) / 2.6, 8.5, 6563);
      if (drift > 0.55) put('bush', middle + u, front + 0.55, 0.36, 0.1);
      else if (drift > 0.25) put('flowers', middle + u, front + 0.55, 1.05, 0.2);
    }
  }
  const edge = plot.width / 2 - 1.4;
  for (const way of [-1, 1]) {
    for (let z = -3; z > -plot.depth + 4; z -= 2.6) if (random() < 0.7) put('bush', way * edge, z, 0.6, 0.7);
    put('tree', way * (edge - 1.6), front - 4, 0.55);
    put('tree', way * (edge - 2.2), back - 1.5, 0.48);
    put('tree', way * 5.4, front - 6.4, 0.42);
  }
}

/** Weeds come up first along the edges of a building site, where nobody walks: by its fence, down its sides and along its back. */
function plantSite(plot, random, put) {
  const { width, depth, id } = plot;
  const edges = [
    [width, t => [t, -0.75]],
    [width, t => [t, -depth + 0.7]],
    [depth, t => [-width / 2 + 0.7, t - depth / 2]],
    [depth, t => [width / 2 - 0.7, t - depth / 2]],
  ];
  edges.forEach(([long, at], n) => {
    for (let t = -long / 2 + 0.5; t < long / 2 - 0.5; t += 0.55) {
      if (valueNoise(t / 3.1, id * 2.3 + n * 7.1, 6564) < 0.55) continue;
      put('weed', ...at(t), 0.7 + random() * 0.75, 0.7);
    }
  });
}

/** Everything planted, and everything that comes up by itself, in the new town: each { kind, x, z, scale, chance, plot }. */
export function newtownPlants() {
  const random = createRandom(6567);
  const found = [];
  for (const { plot } of PLOTS) {
    const put = planter(plot, random, found);
    if (plot.kind === 'house') plantHouse(plot, random, put);
    else if (plot.kind === 'terrace') plantTerrace(plot, random, put);
    else if (plot.kind === 'flats') plantFlats(plot, random, put);
    else if (BUILDING.has(plot.kind)) plantSite(plot, random, put);
    if (!LAWNS.has(plot.kind)) continue;
    // A blade or two at the back of the pavement, at the foot of the garden walls.
    for (let x = -plot.width / 2 + 0.4; x < plot.width / 2; x += 0.9)
      if (valueNoise(x / 1.7, plot.id * 5.1, 6565) > 0.62) put('weed', x, -0.08, 0.34, 0.1);
  }
  // Round the lime on the roundabout's island, a bed of flowers.
  const { circus, playground } = NEWTOWN;
  for (let k = 0; k < 46; k++) {
    const [a, r] = [k * 2.39996, 0.7 + 2.5 * Math.sqrt(k / 46)];
    found.push({
      kind: 'flowers',
      x: circus.x + Math.cos(a) * r,
      z: circus.z + Math.sin(a) * r,
      scale: 1 + random() * 0.4,
      chance: random(),
      plot: 1000 + Math.floor(r),
    });
  }
  // Weeds and the odd flower on the rough ground between the plots, more of them by the fence.
  const { x: cx, z: cz, half } = NEWTOWN;
  for (let k = 0; k < 5200; k++) {
    const [x, z, chance] = [cx + (random() * 2 - 1) * half, cz + (random() * 2 - 1) * half, random()];
    const out = NEWTOWN.outside(x, z);
    if (out > -0.8 || chance > 0.1 + smoothstep(out, -9, -1) * 0.25) continue;
    if (townPlotAt(x, z) || clearedInNewtown(x, z) > 0) continue;
    if (Math.abs(x - 993) < 14 && Math.abs(z - (playground.z0 + playground.z1) / 2) < 14) continue;
    found.push({
      kind: random() < 0.3 ? 'flowers' : 'weed',
      x,
      z,
      scale: 0.8 + random() * 0.6,
      chance: random(),
      plot: 0,
    });
  }
  return found;
}

/**
 * The kinds of the port town's houses, as their models have them (see landmarks/porthouses.js): half a house's width and
 * depth, how tall it is, how far to the right of its middle the way in is, and how far before its middle the flags of its
 * path begin.
 */
export const PORT_KINDS = {
  wharf: { halfX: 4.2, halfZ: 4.3, tall: 11.9, door: -1.13 },
  arch: { halfX: 3.4, halfZ: 4.1, tall: 11.2, door: 0.05 },
  // Its steps come down along the wall: the path is to their foot.
  lane: { halfX: 3.3, halfZ: 3.3, tall: 9, door: 0.5, step: 3.5 },
  long: { halfX: 3.7, halfZ: 2.8, tall: 5.55, door: -1.7, step: 3.7 },
};
/**
 * The houses up the slope, one for each spot of HARBOUR.town.houses in their order, each made to stand alone: which kind it
 * is, whether it is built the other way round, what its garden has round it, and what its people keep there.
 */
export const PORT_HOUSES = [
  { kind: 'lane', round: 'pickets', yard: 'logs' },
  { kind: 'long', mirrored: true, round: 'pickets', yard: 'line' },
  { kind: 'lane', mirrored: true, round: 'hedge', yard: 'pots' },
  { kind: 'long', round: 'pickets', yard: 'boat' },
  { kind: 'long', round: 'pickets', yard: 'line' },
  { kind: 'lane', round: 'hedge', yard: 'boat' },
  { kind: 'long', mirrored: true, round: 'pickets', yard: 'bench' },
  { kind: 'lane', round: 'pickets', yard: 'boat' },
  { kind: 'long', round: 'hedge', yard: 'line' },
  { kind: 'lane', mirrored: true, round: 'pickets', yard: 'pots' },
  { kind: 'lane', round: 'hedge', yard: 'line' },
  { kind: 'long', mirrored: true, round: 'pickets', yard: 'boat' },
  { kind: 'lane', mirrored: true, round: 'pickets', yard: 'logs' },
];
/** A garden there: how far it goes to either side of the house, behind it and before it (its front is +Z). Each side is so many lengths of fence. */
export const PORT_PLOT = { half: 4.8, back: -4.25, front: 6.55 };

/** The merchants' houses in their row (see HARBOUR.town.row), from its left end as one stands before it. The next begins a hand's breadth from where one ends. */
export const PORT_ROW = (() => {
  const { x, z, rotation } = HARBOUR.town.row;
  const standing = [
    { kind: 'wharf' },
    { kind: 'arch' },
    { kind: 'wharf', mirrored: true },
    { kind: 'wharf' },
    { kind: 'arch', mirrored: true },
    { kind: 'wharf', mirrored: true },
  ];
  const BETWEEN = 0.21;
  const wide = standing.map(({ kind }) => 2 * PORT_KINDS[kind].halfX);
  let at = -(wide.reduce((sum, w) => sum + w, 0) + BETWEEN * (wide.length - 1)) / 2;
  return standing.map((house, k) => {
    const along = at + wide[k] / 2;
    at += wide[k] + BETWEEN;
    return { ...house, spot: { x: x + Math.cos(rotation) * along, z: z - Math.sin(rotation) * along, rotation } };
  });
})();

/** Every lawn there, round its houses, its church and its office: where the path leaves it (`gate`), how far it goes to either side, behind and before, and how it is turned. */
export const PORT_GARDENS = [
  ...HARBOUR.town.houses.map((spot, k) => {
    const { kind, mirrored } = PORT_HOUSES[k];
    const { door, step } = PORT_KINDS[kind];
    return { spot, gate: mirrored ? -door : door, ...PORT_PLOT, doorstep: step };
  }),
  { spot: HARBOUR.town.church, gate: 0, half: 7, back: -9, front: 10, doorstep: 8, path: 18.5 },
  { spot: HARBOUR.town.office, gate: -1.35, half: 8, back: -5.5, front: 5, doorstep: 5, path: 9 },
].map(garden => ({ ...garden, cos: Math.cos(garden.spot.rotation), sin: Math.sin(garden.spot.rotation) }));

/** The nearest garden's frame at (x, z): `visit(garden, lx, lz)` for each one near enough to matter. */
function eachGarden(x, z, visit) {
  for (const garden of PORT_GARDENS) {
    const [dx, dz] = [x - garden.spot.x, z - garden.spot.z];
    if (Math.abs(dx) > 26 || Math.abs(dz) > 26) continue;
    visit(garden, dx * garden.cos - dz * garden.sin, dx * garden.sin + dz * garden.cos);
  }
}

/** How much of a mown lawn the harbour's ground is at (x, z): 1 in a garden, less and less for some way round it, with a ragged edge. */
export function portLawn(x, z) {
  let out = Infinity;
  eachGarden(x, z, ({ half, back, front }, lx, lz) => {
    out = Math.min(out, Math.hypot(Math.max(0, Math.abs(lx) - half), Math.max(0, back - lz, lz - front)));
  });
  if (out > 12) return 0;
  return 1 - smoothstep(out + (valueNoise(x / 4.2, z / 4.2, 5121) - 0.5) * 6, 0.6, 7);
}

/** How far the grass is cleared from the houses up the slope, their beds and their paths, from 0 to 1. */
export function clearedInPort(x, z) {
  let cleared = 0;
  eachGarden(x, z, ({ gate, back, half, doorstep, path = 12.5 }, lx, lz) => {
    if (Math.abs(lx) < half - 1.5 && lz > back + 0.5 && lz < doorstep) cleared = 1;
    if (Math.abs(lx - gate) < 0.75 && lz > 0 && lz < path) cleared = 1;
  });
  return cleared;
}
