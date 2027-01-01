// Where the rock town's sandstone stands (see sandstone.js for what it is made of): the
// town of towers on the heath with its street and two side lanes, the face of the scarp, the
// castle rock's flanks, outliers over the heath, a group on the lake's far shore, a few on the
// plateau and the gateway on the road in. Worked out from the land itself, the same every time.
//
// Everything stands where a car can never be caught by it: nothing within 5 m of a track or 7 m
// of the road, none in a clearing or by a winch anchor or its line, and between any two solid
// things either no gap at all (they touch or overlap, leaving a slit no car could enter) or a gap
// of 5.7 m and more, which a lorry passes through.
import { createRandom, segmentDistance, smoothstep } from '../core/math.js';
import { OUTER_ROAD, RIVERS, ROCKTOWN, SPANS, STALL_ZONES, TRACKS, WINCH_ANCHORS, inRocktown } from './layout.js';
import { ROCK_RAILS, rocktownIsClear } from './rocktown.js';
import { terrainHeight } from './terrain.js';

/** How wide a car-sized gap between two solid things must be, and the widest slit that may be left. */
export const MIN_GAP = 5.7;
export const SLIT = 1;

/** The footprint of each shape at scale 1: towers' radii, the buttresses' reach along their length and across, and the rest. */
export const TOWER_RADIUS = [2.45, 3.9, 3.15, 4.3, 2.8];
export const TOWER_HEIGHT = [23, 14, 18, 9, 20];
export const BUTTRESS = [
  { half: 4.8, radius: 3.4, width: 17.2, height: 34 },
  { half: 7.2, radius: 3.5, width: 22.4, height: 36 },
];
/** How far a buttress's solid reaches back behind the rock. */
export const BACK = 1.8;
export const MUSHROOM_RADIUS = 2.1;
export const BALANCED_RADIUS = 1.9;
export const ARCH_RADIUS = 2.9;

const LOOP = ROCKTOWN.paths.loop;
const CRAWL = ROCKTOWN.paths.crawl;

/** Each piece's solid, as the obstacle it pushes: a circle, or a capsule for a buttress. */
function solidOf(piece) {
  if (piece.kind === 'buttress') {
    const { half, radius } = BUTTRESS[piece.shape];
    const [cx, cz] = [Math.cos(piece.yaw), -Math.sin(piece.yaw)];
    const h = half * piece.sxz;
    // Its solid reaches back behind it, 1.8 m further than the rock shows, so that no strip is left between it and the cliff it stands against.
    const back = BACK * piece.sxz;
    const [mx, mz] = [piece.x - Math.sin(piece.yaw) * back, piece.z - Math.cos(piece.yaw) * back];
    return {
      ax: mx - cx * h,
      az: mz - cz * h,
      bx: mx + cx * h,
      bz: mz + cz * h,
      radius: (radius + BACK) * piece.sxz,
    };
  }
  const radius =
    {
      tower: TOWER_RADIUS[piece.shape],
      mushroom: MUSHROOM_RADIUS,
      balanced: BALANCED_RADIUS,
      arch: ARCH_RADIUS,
    }[piece.kind] * piece.sxz;
  return { x: piece.x, z: piece.z, radius };
}

const ends = o => (o.ax === undefined ? [o.x, o.z, o.x, o.z] : [o.ax, o.az, o.bx, o.bz]);

/** The points a solid is checked at: its middle, or along it every 2 m. */
function pointsOf(o, step = 2) {
  const [x0, z0, x1, z1] = ends(o);
  const count = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
  return Array.from({ length: count + 1 }, (_, k) => [x0 + ((x1 - x0) * k) / count, z0 + ((z1 - z0) * k) / count]);
}

/**
 * How far apart the edges of two solids are, negative where they overlap, and the two points
 * on their middle lines that are nearest.
 */
export function nearestBetween(a, b) {
  let best = { gap: Infinity };
  for (const p of pointsOf(a, 1)) {
    for (const q of pointsOf(b, 1)) {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < best.gap + a.radius + b.radius) best = { gap: d - a.radius - b.radius, p, q, d };
    }
  }
  return best;
}

export const gapBetween = (a, b) => nearestBetween(a, b).gap;

/**
 * True if a car could drive into the gap between two solids, whose edges are `near.gap` apart: it
 * is between 1 and 5.7 m, and no third solid stands across the line between them, which would close
 * the gap off from the open ground.
 */
export function trapsBetween(near, others) {
  if (!(near.gap > SLIT && near.gap < MIN_GAP)) return false;
  return !others.some(c => {
    const [c0, c1, c2, c3] = ends(c);
    return (
      Math.min(
        segmentDistance(c0, c1, near.p[0], near.p[1], near.q[0], near.q[1]).distance,
        segmentDistance(c2, c3, near.p[0], near.p[1], near.q[0], near.q[1]).distance,
      ) < c.radius
    );
  });
}

/** The rail's posts in 20 m squares. */
const RAIL = (() => {
  const squares = new Map();
  for (const line of ROCK_RAILS) {
    for (const p of line) {
      const key = `${Math.floor(p.x / 20)},${Math.floor(p.z / 20)}`;
      squares.set(key, [...(squares.get(key) ?? []), p]);
    }
  }
  return squares;
})();

/** True if a post of the rail is within `room` metres of (x, z). */
function nearRail(x, z, room) {
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = RAIL.get(`${Math.floor(x / 20) + dx},${Math.floor(z / 20) + dz}`);
      if (list?.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < room * room)) return true;
    }
  }
  return false;
}

const OWN_TRACKS = TRACKS.filter(track => track.laid === 'rocktown');
const OWN_BECKS = RIVERS.filter(river => river.id.startsWith('rock'));
const OWN_SPANS = SPANS.filter(span => span.laid === 'rocktown');

/**
 * Everything rocktownIsClear asks of ground but that it be clear of the foot of a bank too steep to
 * drive: for the pieces that stand on that foot themselves, against the cliff, where no car can be
 * caught between them and the bank for they are built into it.
 */
export function clearOfWays(x, z, room) {
  if (ROCKTOWN.wet(x, z) < 3) return false;
  if (ROCKTOWN.road.isNear(x, z, room + 2) || OUTER_ROAD.isNear(x, z, room + 3)) return false;
  if (OWN_TRACKS.some(track => track.path.isNear(x, z, room))) return false;
  if (OWN_BECKS.some(river => river.path.isNear(x, z, river.id === 'rockbeck' ? 14 : 6))) return false;
  if (ROCKTOWN.clefts.some(cleft => cleft.path.isNear(x, z, cleft.half + 1))) return false;
  if (OWN_SPANS.some(span => Math.hypot(x - span.x, z - span.z) < span.length / 2 + 10)) return false;
  if (ROCKTOWN.clearings.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r)) return false;
  return !WINCH_ANCHORS.some(anchor => (x - anchor.x) ** 2 + (z - anchor.z) ** 2 < 36);
}

/** Clear of the hard trail and its winching: 8 m off its line, 12 m from an anchor, 6 m from any line of a pull. */
function clearOfCrawl(x, z, radius) {
  if (CRAWL.isNear(x, z, radius + 8)) return false;
  if (WINCH_ANCHORS.some(anchor => Math.hypot(anchor.x - x, anchor.z - z) < radius + 12)) return false;
  for (const zone of STALL_ZONES) {
    const anchors = WINCH_ANCHORS.filter(anchor => anchor.pitch === zone.id);
    for (let s = zone.from; s <= zone.to; s += 3) {
      const p = CRAWL.at(s);
      if (anchors.some(a => segmentDistance(x, z, p.x, p.z, a.x, a.z).distance < radius + 6)) return false;
    }
  }
  return true;
}

/** The pieces placed so far, with their solids, by 24 m square. */
const pieces = [];
const squares = new Map();
const key = (x, z) => `${Math.floor(x / 24)},${Math.floor(z / 24)}`;

function neighbours(x, z, reach) {
  const found = [];
  const n = Math.ceil(reach / 24);
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++)
      found.push(...(squares.get(`${Math.floor(x / 24) + i},${Math.floor(z / 24) + j}`) ?? []));
  }
  return found;
}

/**
 * True where a piece may stand: every point of its solid is clear ground (see rocktownIsClear)
 * five metres off the tracks, and clear of the rail and the hard trail, and it makes no gap with
 * any other piece that a car could be caught in. `loose` leaves out the ground's own checks, for
 * the few pieces that stand where the land has kept its ground open for them; `loose: 'ways'` leaves
 * out only the foot-of-a-bank clause, for the buttresses built into the cliff.
 */
function fits(piece, { loose = false } = {}) {
  const solid = piece.solid;
  for (const [x, z] of pointsOf(solid)) {
    if (!inRocktown(x, z, solid.radius + 6)) return false;
    if (loose === 'ways') {
      if (!clearOfWays(x, z, solid.radius + 5)) return false;
    } else if (!loose) {
      if (!rocktownIsClear(x, z, solid.radius + 5)) return false;
    }
    if (!loose || loose === 'ways') {
      if (nearRail(x, z, solid.radius + 6.5)) return false;
    }
    if (!clearOfCrawl(x, z, solid.radius)) return false;
  }
  const [x0, z0, x1, z1] = ends(solid);
  const near = neighbours((x0 + x1) / 2, (z0 + z1) / 2, 34);
  for (const other of near) {
    const between = nearestBetween(solid, other.solid);
    if (between.gap > SLIT + 4.8 || between.gap < -20) continue;
    if (
      trapsBetween(
        between,
        near.filter(c => c !== other).map(c => c.solid),
      )
    )
      return false;
  }
  return true;
}

/** Adds a piece if it fits; returns it, or null. */
function place(piece, options) {
  piece.solid = solidOf(piece);
  if (!fits(piece, options)) return null;
  piece.loose = options?.loose ?? false;
  pieces.push(piece);
  const [x0, z0, x1, z1] = ends(piece.solid);
  const keys = new Set([key(x0, z0), key(x1, z1), key((x0 + x1) / 2, (z0 + z1) / 2)]);
  for (const k of keys) squares.set(k, [...(squares.get(k) ?? []), piece]);
  return piece;
}

/**
 * A piece of one kind and shape: `sxz` wider (or narrower) and `sy` taller, turned `yaw`, a
 * little lighter or darker (`tone`), in a `district` (each drawn as one mesh, taken out of the
 * scene when out of view).
 */
const piece = (kind, shape, x, z, yaw, sxz, sy, district, random) => ({
  kind,
  shape,
  x,
  z,
  yaw,
  sxz,
  sy,
  district,
  tone: 1.05 + random() * 0.14,
});

const random = createRandom(4311);
/**
 * The heath's rocks stand far apart, so each quarter of it is a district of its own: taken together they would
 * reach all the way to where the game starts, and have to be there before it can.
 */
const heathAt = (x, z) => `heath${(x < 830 ? 0 : 1) + (z < -800 ? 0 : 2)}`;

/** A tower of a random shape and size, heights from 8 to 28 m, widths from 4 to 9 m across. */
function anyTower(x, z, district, { shapes = [0, 1, 2, 3, 4], tall = 0 } = {}) {
  const shape = shapes[Math.floor(random() * shapes.length)];
  const wide = (TOWER_RADIUS[shape] > 3.5 ? 0.82 + random() * 0.26 : 0.9 + random() * 0.32) * (1 + tall * 0.12);
  // No more than 9 m across.
  const sxz = Math.min(wide, 4.5 / TOWER_RADIUS[shape]);
  const lowest = shape === 3 ? 0.95 : 0.78;
  const sy = (lowest + random() * (1.22 - lowest)) * (1 + tall * 0.1);
  return piece(
    'tower',
    shape,
    x,
    z,
    random() * Math.PI * 2,
    sxz,
    Math.min(sy, 27.6 / TOWER_HEIGHT[shape]),
    district,
    random,
  );
}

/** The radius a tower of that shape and size would have, to lay a row out before placing it. */
const reachOf = tower => TOWER_RADIUS[tower.shape] * tower.sxz;

/**
 * Lays pieces in a row along a line, from `from` to `to` metres along it. `at(s, lateral)` is a
 * point on the ground, `make(s)` a new piece, `lateral(piece)` how far it stands from the line. Each
 * piece touches or overlaps the last (a slit between them), or, where `dense(s)` is false, stands
 * a car's width and more away. None stands across a `windows` ({ from, to } along the line), which
 * are left open. A piece that will not fit is tried again as another, and then the row jumps on.
 */
function lay({
  at,
  from,
  to,
  make,
  lateral,
  reach,
  windows = [],
  dense = () => true,
  turn,
  gapMin = MIN_GAP + 0.3,
  gapMore = 3,
  attempts = 5,
  options,
}) {
  let last = null;
  let s = from;
  let guard = 0;
  while (s < to && guard++ < 300) {
    let done = false;
    for (let attempt = 0; attempt < attempts && !done; attempt++) {
      const item = make(s);
      const half = reach(item);
      const lat = lateral(item, attempt);
      let centre;
      if (last && dense(s)) {
        const across = lat - last.lat;
        const need = last.half + half - random() * 1.3;
        centre = last.s + Math.sqrt(Math.max(0, need * need - across * across));
      } else centre = (last ? last.s + last.half + gapMin + random() * gapMore : s) + half;
      // The track curves, so a window's edges are further apart on one side of it than the other, by a tenth of the way out.
      const spare = 0.1 * Math.abs(lat) + 0.3;
      if (windows.some(w => centre + half > w.from - spare && centre - half < w.to + spare)) continue;
      if (centre + half > to) break;
      const p = at(centre, lat);
      item.x = p.x;
      item.z = p.z;
      turn?.(item, centre, lat);
      if (place(item, options)) {
        last = { s: centre, lat, half };
        s = centre;
        done = true;
      }
    }
    if (!done) {
      s = (last ? Math.max(s, last.s + last.half) : s) + 9;
      const inside = windows.find(w => s > w.from && s < w.to);
      if (inside) s = inside.to + 1;
      last = null;
    }
  }
}

// --- The town: a street along the easy track with a row of towers either side and two side lanes.
export const STREET = { from: 1504, to: 1598, half: 4.9 };
export const LANES = [
  { side: 1, at: 1530, half: 3.5 },
  { side: -1, at: 1573, half: 3.5 },
];

function townRow(side, back) {
  const windows = LANES.filter(lane => lane.side === side).map(lane => ({
    from: lane.at - lane.half,
    to: lane.at + lane.half,
  }));
  lay({
    at: (s, lat) => LOOP.offset(s, side * lat),
    from: STREET.from + (back ? 10 : 0),
    to: STREET.to - (back ? 10 : 0),
    make: () => anyTower(0, 0, 'town', { shapes: back ? [0, 1, 2, 4] : [0, 1, 2, 3, 4] }),
    reach: reachOf,
    lateral: tower => STREET.half + (back ? 2 * 3.2 + reachOf(tower) - 1.2 : reachOf(tower) + random() * 0.8),
    windows,
  });
}

function buildTown() {
  townRow(1, 0);
  townRow(-1, 0);
  townRow(1, 1);
  townRow(-1, 1);
}

// --- The face of the scarp.
const FALLS_AT = ROCKTOWN.scarp.nearest(ROCKTOWN.falls.x, ROCKTOWN.falls.z).s;
const WIDE_AT = ROCKTOWN.scarp.nearest(ROCKTOWN.clefts[0].path.at(0).x, ROCKTOWN.clefts[0].path.at(0).z).s;

/** How dense the towers along the scarp are at `s`: full between the falls and the wide cleft, thinning to the ends. */
const density = s => {
  const [from, to] = [FALLS_AT - 20, WIDE_AT + 60];
  if (s >= from && s <= to) return 1;
  const away = s < from ? from - s : s - to;
  return 0.12 + 0.88 * (1 - smoothstep(away, 40, 320));
};

/** The scarp's s where a cleft's mouth is. */
const CLEFT_AT = ROCKTOWN.clefts.map(cleft => {
  const mouth = cleft.path.at(0);
  return { s: ROCKTOWN.scarp.nearest(mouth.x, mouth.z).s, half: cleft.half };
});

function buildScarp() {
  const scarp = ROCKTOWN.scarp;
  const districtOf = s => `scarp${Math.min(3, Math.floor(s / 305))}`;
  const windows = CLEFT_AT.map(c => ({ from: c.s - c.half - 11, to: c.s + c.half + 11 }));
  const faceOf = item => (BUTTRESS[item.shape].half + BUTTRESS[item.shape].radius) * item.sxz;
  const along = (item, s) => {
    // The buttress faces the heath, to the right of the scarp's way; its length runs along the scarp.
    const here = scarp.at(s);
    item.yaw = Math.atan2(-here.dz, here.dx);
  };
  // First the buttresses, built into the foot of the cliff itself: touching where the scarp is densest, so
  // that the bank is seen only in glimpses between them, and in groups with open ground between where it thins.
  lay({
    at: (s, out) => scarp.offset(s, out),
    from: 6,
    to: scarp.length - 8,
    windows,
    gapMin: 16,
    gapMore: 40,
    attempts: 3,
    options: { loose: 'ways' },
    dense: s => random() < 0.25 + 0.75 * density(s) ** 0.6,
    make: s =>
      piece(
        'buttress',
        random() < 0.5 ? 0 : 1,
        0,
        0,
        0,
        0.9 + random() * 0.2,
        0.88 + random() * 0.17,
        districtOf(s),
        random,
      ),
    reach: faceOf,
    lateral: (item, attempt) => 4.4 + attempt * 1.6 + random() * 0.8,
    turn: along,
  });
  // Then towers in front of them, touching them or a lorry's width off, as the ground allows.
  lay({
    at: (s, out) => scarp.offset(s, out),
    from: 10,
    to: scarp.length - 8,
    windows,
    gapMin: 24,
    gapMore: 34,
    attempts: 8,
    dense: s => random() < 0.3 + 0.7 * density(s),
    make: s => {
      const rho = density(s);
      return anyTower(0, 0, districtOf(s), { shapes: rho > 0.5 ? [0, 0, 1, 2, 3, 4, 4] : [1, 2, 3, 3, 4], tall: rho });
    },
    reach: reachOf,
    lateral: (item, attempt) => 8.4 + attempt * 1.1 + reachOf(item) * 0.4 + random() * 0.6,
  });
  // A great tower either side of each cleft's mouth, like gateposts.
  for (const { s: at, half } of CLEFT_AT) {
    for (const side of [-1, 1]) {
      const post = piece('tower', side > 0 ? 0 : 4, 0, 0, random() * Math.PI * 2, 1.18, 1.2, districtOf(at), random);
      const r = reachOf(post);
      let done = false;
      for (const out of [8, 10, 12, 14, 17, 20]) {
        for (const extra of [0, 3, 6, 9, 12]) {
          const p = scarp.offset(at + side * (half + r + 4 + extra), out);
          post.x = p.x;
          post.z = p.z;
          if (place(post)) {
            done = true;
            break;
          }
        }
        if (done) break;
      }
    }
  }
}

// --- Lone towers over the heath, the far shore of the lake, the plateau and the road in.
function inLand(a0, a1, c0, c1) {
  return [a0 + random() * (a1 - a0), c0 + random() * (c1 - c0)];
}

function buildOutliers() {
  let placed = 0;
  for (let tries = 0; tries < 900 && placed < 13; tries++) {
    const [a, c] = inLand(-440, -140, -340, 340);
    const [x, z] = ROCKTOWN.at(a, c);
    if (!inRocktown(x, z, 90)) continue;
    const lone = random() < 0.4;
    const item = lone
      ? piece(
          'mushroom',
          Math.floor(random() * 2),
          x,
          z,
          random() * 6.3,
          0.9 + random() * 0.5,
          0.9 + random() * 0.3,
          heathAt(x, z),
          random,
        )
      : anyTower(x, z, heathAt(x, z), { shapes: [0, 1, 2, 4] });
    item.x = x;
    item.z = z;
    // Lone: nothing else within 45 m.
    if (neighbours(x, z, 48).some(o => gapBetween(o.solid, solidOf(item)) < 45)) continue;
    if (Math.hypot(x - ROCKTOWN.square.x, z - ROCKTOWN.square.z) < 90) continue;
    if (place(item)) placed++;
  }
  // The gateway: two towers either side of the road a little before the square.
  const road = ROCKTOWN.road;
  for (const side of [-1, 1]) {
    for (const [back, out] of [
      [78, 8],
      [76, 9.5],
      [82, 9.5],
      [86, 11],
      [72, 12],
    ]) {
      const p = road.offset(road.length - back, side * (out + 3.6));
      const gate = piece('tower', side > 0 ? 0 : 4, p.x, p.z, random() * 6.28, 1.15, 1.18, heathAt(p.x, p.z), random);
      if (place(gate)) break;
    }
  }
}

function buildLakeshore() {
  // The far shore, across the water from the beach: a cluster of towers that touch, with a balanced rock.
  const { lake } = ROCKTOWN;
  const beach = ROCKTOWN.beach;
  const middle = ROCKTOWN.spot(lake.a, lake.c);
  const [dx, dz] = [middle.x - beach.x, middle.z - beach.z];
  const length = Math.hypot(dx, dz);
  let count = 0;
  for (let tries = 0; tries < 400 && count < 7; tries++) {
    const reach = 46 + random() * 24;
    const spread = (random() - 0.5) * 70;
    const x = middle.x + (dx / length) * reach - (dz / length) * spread;
    const z = middle.z + (dz / length) * reach + (dx / length) * spread;
    const item =
      count === 3
        ? piece('balanced', 0, x, z, random() * 6.3, 1 + random() * 0.2, 1 + random() * 0.2, 'lake', random)
        : anyTower(x, z, 'lake', { shapes: [0, 1, 2, 3, 4] });
    item.x = x;
    item.z = z;
    // They stand in a loose group: each near the last.
    const last = pieces.filter(p => p.district === 'lake').at(-1);
    if (last && Math.hypot(last.x - x, last.z - z) > 26) continue;
    if (place(item)) count++;
  }
}

function buildPlateau() {
  let count = 0;
  for (let tries = 0; tries < 600 && count < 4; tries++) {
    const [a, c] = inLand(-20, 190, -200, 200);
    const [x, z] = ROCKTOWN.at(a, c);
    if (CRAWL.isNear(x, z, 40)) continue;
    const item = anyTower(x, z, 'plateau', { shapes: [1, 3, 3] });
    item.sy *= 0.8;
    item.x = x;
    item.z = z;
    if (terrainHeight(x, z) < ROCKTOWN.heath + 20) continue;
    if (pieces.some(p => p.district === 'plateau' && Math.hypot(p.x - x, p.z - z) < 60)) continue;
    if (place(item)) count++;
  }
}

// --- The castle rock: buttresses against its upper flanks, and a tower beside its top for the footbridge to land on.
export const CASTLE_ROCK = (() => {
  const { castle } = ROCKTOWN;
  const top = terrainHeight(castle.x, castle.z);
  return { x: castle.x, z: castle.z, top, bridgeAngle: 1.92 };
})();

function buildCastle() {
  const { castle, paths } = ROCKTOWN;
  // Which way the track comes up on to the top.
  const track = paths.mount;
  let entry = 0;
  for (let s = track.length; s > 0; s -= 1) {
    const p = track.at(s);
    if (Math.hypot(p.x - castle.x, p.z - castle.z) > 12) {
      entry = Math.atan2(p.z - castle.z, p.x - castle.x);
      break;
    }
  }
  // The tower the footbridge lands on, on the far side of the top from the track and as high as the top: found by trying
  // places on the flank, nearest the far side and the foot of the rock first.
  const away = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const tries = [];
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 18) {
    for (const r of [27, 29.5, 32, 35, 38])
      tries.push({ angle, r, score: away(angle, entry + Math.PI) * 6 + r * 0.25 });
  }
  tries.sort((a, b) => a.score - b.score);
  for (const { angle, r } of tries) {
    const [x, z] = [castle.x + Math.cos(angle) * r, castle.z + Math.sin(angle) * r];
    const ground = terrainHeight(x, z);
    const height = CASTLE_ROCK.top + 1.2 - ground;
    if (height < 5 || height > 24) continue;
    const shape = [1, 2, 0].reduce(
      (best, k) => (Math.abs(TOWER_HEIGHT[k] - height) < Math.abs(TOWER_HEIGHT[best] - height) ? k : best),
      1,
    );
    const item = piece('tower', shape, x, z, random() * 6.3, 0.95, height / TOWER_HEIGHT[shape], 'castle', random);
    const bridgeTower = place(item);
    if (!bridgeTower) continue;
    bridgeTower.landing = { x, z, y: ground + height, r: TOWER_RADIUS[shape] * item.sxz };
    // Its left, where its ledge is, towards the bridge.
    bridgeTower.yaw = Math.atan2(-Math.sin(angle), Math.cos(angle));
    CASTLE_ROCK.bridgeAngle = angle;
    CASTLE_ROCK.bridgeReach = r;
    break;
  }
  // Buttresses lean against the flank all round but the side the track comes up on.
  for (const degrees of [10, 50, 150, 190, 230, 270]) {
    const angle = (degrees * Math.PI) / 180;
    for (const r of [25, 27, 29, 31, 24]) {
      const [x, z] = [castle.x + Math.cos(angle) * r, castle.z + Math.sin(angle) * r];
      const wall = piece('buttress', 0, x, z, 0, 0.62, 0.3 + random() * 0.08, 'castle', random);
      // Standing across the slope, its front facing away from the top.
      wall.yaw = Math.atan2(Math.cos(angle), Math.sin(angle));
      if (place(wall)) break;
    }
  }
}

// --- The mouths of the tunnel through the rib of rock: a tower either side of each.
/** Where along the easy track the middle of the roofed cutting is, and how far its roof reaches either side. */
export const TUNNEL_AT = LOOP.nearest(ROCKTOWN.spur.x, ROCKTOWN.spur.z).s;
export const ROOFED = 11;

function buildPortals() {
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const post = piece('tower', 2, 0, 0, random() * 6.3, 0.98, 0.95 + random() * 0.25, 'tunnel', random);
      for (const [along, across] of [
        [2.6, 9.4],
        [3.2, 10.2],
        [4, 10],
        [2.2, 11],
      ]) {
        const p = LOOP.offset(TUNNEL_AT + end * (ROOFED + along), side * across);
        post.x = p.x;
        post.z = p.z;
        if (place(post, { loose: true })) break;
      }
    }
  }
}

// --- Either side of the falls, flanking the slot the water drops down.
function buildFalls() {
  for (const side of [-1, 1]) {
    for (const out of [10.5, 11.5, 13]) {
      const p = ROCKTOWN.ravine.offset(8, side * out);
      const post = piece('tower', side > 0 ? 4 : 0, p.x, p.z, random() * 6.3, 1.0, 1.08, 'falls', random);
      if (place(post, { loose: true })) break;
    }
  }
}

buildTown();
buildScarp();
buildCastle();
buildOutliers();
buildLakeshore();
buildPlateau();
buildFalls();
buildPortals();

/** Every piece of sandstone, with its solid. */
export const ROCK_PIECES = pieces;

/**
 * The shapes the rocks are made in (models/rocktowers.py, rockstacks.py and rockwalls.py), by kind and by the plan's own
 * shape: the node and how wide, high and deep each was made. Where there are two, they go by turns. The files they are in
 * are named where they are drawn (see landmarks/rocktowers.js), so that they wait with the rock town.
 */
const SHAPES = {
  tower: [
    [
      { node: 'tower.slender', made: [2.5, 23, 2.5] },
      { node: 'tower.parted', made: [2.5, 23, 2.5] },
    ],
    [{ node: 'tower.broad', made: [3.95, 14, 3.95] }],
    [{ node: 'tower.clustered', made: [3.2, 18, 3.2] }],
    [{ node: 'tower.low', made: [4.35, 9, 4.35] }],
    [
      { node: 'tower.stepped', made: [2.85, 20, 2.85] },
      { node: 'tower.stepped', made: [2.85, 20, 2.85] },
      { node: 'tower.parted', made: [2.5, 23, 2.5] },
    ],
  ],
  buttress: [[{ node: 'wall.short', made: [17.6, 34, 3.75] }], [{ node: 'wall.long', made: [22.4, 36, 3.75] }]],
  mushroom: [0, 1].map(() => [{ node: 'rock.mushroom', made: [1, 1, 1] }]),
  balanced: [[{ node: 'rock.balanced', made: [1, 1, 1] }]],
};

/** The shape a rock is drawn in. */
export function rockShape(piece) {
  // By the falls a falcon has its ledge on one (see critterhomes.js), which wants a straight side high up.
  if (piece.district === 'falls') return SHAPES.tower[0][0];
  const shapes = SHAPES[piece.kind][piece.shape];
  return shapes[pieces.indexOf(piece) % shapes.length];
}

/** How a rock is stretched from the size it was made in to the one the plan gives it: to its right, upwards and to its front. */
export function stretchOf(piece) {
  const [right, up, front] = rockShape(piece).made;
  // The one a bridge comes over to is as high as makes its ledge level with the bridge.
  if (piece.landing) {
    const wide = (TOWER_RADIUS[piece.shape] * piece.sxz) / right;
    return [wide, (piece.landing.y - lowestUnder(piece) + BURIED) / LEDGE, wide];
  }
  const [wide, high, deep] = {
    tower: () => [TOWER_RADIUS[piece.shape], TOWER_HEIGHT[piece.shape], TOWER_RADIUS[piece.shape]],
    buttress: () => [BUTTRESS[piece.shape].width, BUTTRESS[piece.shape].height, BUTTRESS[piece.shape].radius],
  }[piece.kind]?.() ?? [1, 1, 1];
  return [(wide * piece.sxz) / right, (high * piece.sy) / up, (deep * piece.sxz) / front];
}

/** How far into the ground the foot of each shape goes. */
export const SUNK = 1.4;

/** And how far its own 0 is under the lowest ground beneath it, so that its foot is in the slope all round. */
const BURIED = 0.2;
/** How high the ledge is that the castle rock's footbridge ends on, on the left of the broad tower as it is made. */
const LEDGE = 11.4;

/** The lowest ground under a piece's footprint. */
function lowestUnder(piece) {
  const { solid } = piece;
  const wall = piece.kind === 'buttress';
  const [x0, z0, x1, z1] = ends(solid);
  let low = Infinity;
  for (const t of wall ? [0, 0.5, 1] : [0]) {
    const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
    for (const k of wall ? [0, 1, 2, 3] : [0, 1, 2, 3, 4]) {
      const angle = (k * Math.PI) / 2;
      const r = k === 4 ? 0 : solid.radius * 0.75;
      low = Math.min(low, terrainHeight(x + Math.cos(angle) * r, z + Math.sin(angle) * r));
    }
  }
  return low;
}

/** How high a rock's own 0 stands. A squashed one has less of its foot to bury. */
export const footOf = piece => lowestUnder(piece) - Math.max(0, SUNK * (1 - stretchOf(piece)[1])) - BURIED;

const topOf = piece => terrainHeight(piece.x, piece.z) + TOWER_HEIGHT[piece.shape] * piece.sy;

/** The two towers the rope bridge hangs between: one on either side of the street, near its middle. Worked out once. */
export function ropeBridgeTowers() {
  if (bridged) return bridged;
  const towers = pieces.filter(one => one.district === 'town' && one.kind === 'tower');
  const beside = one => LOOP.nearest(one.x, one.z);
  let most = -Infinity;
  bridged = [];
  for (const a of towers) {
    for (const b of towers) {
      if (a === b || beside(a).side < 0 || beside(b).side > 0) continue;
      const apart = Math.hypot(a.x - b.x, a.z - b.z);
      const [ta, tb] = [topOf(a), topOf(b)];
      if (apart < 15 || apart > 24 || Math.abs(beside(a).s - beside(b).s) > 5) continue;
      if (Math.min(ta, tb) < terrainHeight(a.x, a.z) + 15) continue;
      const score = Math.min(ta, tb) - Math.abs(ta - tb) * 2 - apart * 0.3;
      if (score > most) [most, bridged] = [score, [a, b]];
    }
  }
  return bridged;
}
let bridged = null;

/** True where one of the sandstone pieces is, or is within `room` metres of: scenery is kept out of it. */
export function rockTaken(x, z, room) {
  for (const other of neighbours(x, z, room + 14)) {
    const s = other.solid;
    const [x0, z0, x1, z1] = ends(s);
    if (segmentDistance(x, z, x0, z0, x1, z1).distance < s.radius + room) return true;
  }
  return false;
}

/** The pieces' obstacles: circles for towers and the rest, capsules for the buttresses. */
export function rockObstacles() {
  return pieces.map(p => ({ ...p.solid }));
}
