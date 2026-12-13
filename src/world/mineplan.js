// The mine in the mountains' far valley (MOUNTAINS.mine), as a plan: where its two bores and its
// hall lie, the grotto and the little train's loop off the hall, the light in there, and whether a
// point is inside. Worked out from the layout alone, so the drive, the sky and the sounds can ask
// about the mine before it is built (see landmarks/mtnmine.js, which builds it from this).
//
// The way through runs north along the mine track from the portal on the yard to the portal on the
// far side, through a round hall in the middle. Bores and hall are cut from the rock: the south bore
// is the old one, held up by timber sets, and the north bore the new one, bare rock pinned with bolts
// under steel mesh. Angles round the hall are as atan2 gives them in the world: 0 is east, a
// quarter turn north is -PI/2.
import * as THREE from 'three';
import { angleDelta, smoothstep } from '../core/math.js';
import { MOUNTAINS } from './layout.js';
import { createPath } from './path.js';

const { mine, tracks, local } = MOUNTAINS;
/** The way through, and the height of the floor all the way. */
export const MINE_PATH = tracks.mine;
export const MINE_FLOOR = mine.floor;

/**
 * A bore: the rock `half` metres either side of its middle, upright walls `wall` high and a roof
 * curving over them to `crown`. The south bore's timber sets have their caps at `cap`.
 */
export const BORE = { half: 4, wall: 4, crown: 6.4, cap: 4.75 };
/** How high a bore's roof is over the floor `u` metres from its middle (u to the right, looking north). */
export const boreHeight = u => BORE.wall + (BORE.crown - BORE.wall) * Math.sqrt(Math.max(0, 1 - (u / BORE.half) ** 2));

/** The portals' faces stand straight across the way, this far north and south of the hall (the land's `a`). */
export const PORTAL_A = mine.portals[1].a;

/** The hall: its middle, the rock `radius` out from it, walls `wall` high and a dome to `height`. */
export const HALL = { x: mine.hall.x, z: mine.hall.z, radius: mine.hall.radius, wall: 7, height: 13 };

/** The grotto opens off the hall to the north-east: a round bay of rock `depth` deep, lower than the hall. */
export const GROTTO = { angle: -0.7, span: 0.3, depth: 5.5, low: 2.8 };
/** How far into the grotto (x, z) round the hall is, 0 to 1. */
const grottoShare = angle => {
  const d = Math.abs(angleDelta(angle, GROTTO.angle)) / GROTTO.span;
  return d >= 1 ? 0 : (1 - d * d) ** 2;
};
/** How far out from the middle of the hall the rock is at `angle`: the round wall, bulging out into the grotto. */
export const hallRadius = angle => HALL.radius + GROTTO.depth * grottoShare(angle);
/** How high the hall's wall stands at `angle` before its dome: lower over the grotto. */
export const hallWall = angle => HALL.wall - GROTTO.low * grottoShare(angle);

/**
 * The ledge along the hall's west wall that the little train runs on, out of reach of the cars: from
 * `from` to `to` round the hall, its front `front` out from the middle, `top` high.
 */
export const LEDGE = { from: Math.PI - 0.74, to: Math.PI + 0.74, front: 18.3, top: 1 };
/** The drill face the floodlights shine on, the drill rig parked at it, and the miners' corner. */
export const FACE = { angle: 0.12 };
export const REST = { angle: 0.95 };

/** The point `r` out from the middle of the hall at `angle`, as [x, z]. */
export const inHall = (r, angle) => [HALL.x + Math.cos(angle) * r, HALL.z + Math.sin(angle) * r];

/** Where along the way each portal is, and where the way passes through the hall's wall going in and coming out. */
function crossing(test, from, to) {
  // The first point between `from` and `to` (metres along) where test(s) turns true, found by halving.
  let [lo, hi] = [from, to];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (test(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}
const middleS = MINE_PATH.nearest(HALL.x, HALL.z).s;
const aAt = s => local(MINE_PATH.at(s).x, MINE_PATH.at(s).z).a;
/** The way's distance along at each portal's face (south, north), and where it meets the hall's wall (in, out). */
export const MINE_S = {
  south: crossing(s => aAt(s) > -PORTAL_A, middleS - 90, middleS),
  north: crossing(s => aAt(s) > PORTAL_A, middleS, middleS + 90),
  hall: middleS,
  in: crossing(
    s => Math.hypot(MINE_PATH.at(s).x - HALL.x, MINE_PATH.at(s).z - HALL.z) < HALL.radius,
    middleS - 40,
    middleS,
  ),
  out: crossing(
    s => Math.hypot(MINE_PATH.at(s).x - HALL.x, MINE_PATH.at(s).z - HALL.z) > HALL.radius,
    middleS,
    middleS + 40,
  ),
};

/**
 * Where along the way the point `u` to the right of its middle lies on the portal's face (`end`
 * 'south' or 'north'), or on the hall's wall `radius` out (`end` 'in' or 'out'): its distance along.
 */
export function boreEnd(end, u, radius = HALL.radius) {
  const at = s => MINE_PATH.offset(s, u);
  if (end === 'south')
    return crossing(s => local(at(s).x, at(s).z).a > -PORTAL_A, MINE_S.south - 10, MINE_S.south + 10);
  if (end === 'north') return crossing(s => local(at(s).x, at(s).z).a > PORTAL_A, MINE_S.north - 10, MINE_S.north + 10);
  const out = s => Math.hypot(at(s).x - HALL.x, at(s).z - HALL.z) > radius;
  if (end === 'in') return crossing(s => !out(s), MINE_S.in - 10, MINE_S.in + 10);
  return crossing(out, MINE_S.out - 10, MINE_S.out + 10);
}

/**
 * Where (x, z) is in the mine, or null outside it: `depth` is how far in from the nearer portal it
 * is, along the way, and `hall` true in the hall or the grotto.
 */
export function insideMountainMine(x, z) {
  if (Math.abs(x - HALL.x) > 64 || Math.abs(z - HALL.z) > 64) return null;
  const [dx, dz] = [x - HALL.x, z - HALL.z];
  const r = Math.hypot(dx, dz);
  if (r < HALL.radius + GROTTO.depth + 0.5 && r < hallRadius(Math.atan2(dz, dx))) {
    return { depth: PORTAL_A - HALL.radius + 2, hall: true };
  }
  const { a } = local(x, z);
  if (Math.abs(a) > PORTAL_A) return null;
  const near = MINE_PATH.nearest(x, z);
  if (near.distance > BORE.half) return null;
  return { depth: PORTAL_A - Math.abs(a), hall: false };
}

// --- The light -------------------------------------------------------------------------------

/** The timber sets holding up the south bore: where along the way the first stands, and how far apart they are. */
export const SETS = { from: MINE_S.south + 1.6, step: 2.8, to: MINE_S.in - 1.2 };

/**
 * The lamps along the bores, every 12 m or so from a little inside each portal to the hall, as
 * { s, x, y, z } with `s` along the way: in the south bore hung on the inside of every fourth
 * set's east post, in the north bore on brackets off the east wall.
 */
export const BORE_LAMPS = (() => {
  const lamps = [];
  const add = (s, u) => {
    const p = MINE_PATH.offset(s, u);
    lamps.push({ s, x: p.x, y: MINE_FLOOR + 3.4, z: p.z });
  };
  for (let s = SETS.from + SETS.step; s < MINE_S.in - 2; s += SETS.step * 4) add(s, BORE.half - 0.55);
  for (let s = MINE_S.north - 5; s > MINE_S.out + 2; s -= 12) add(s, BORE.half - 0.32);
  return lamps;
})();

/** The lamps round the hall's wall, where nothing else is: { angle, x, y, z }. */
export const HALL_LAMPS = (() => {
  const lamps = [];
  for (let angle = -Math.PI; angle < Math.PI; angle += 0.42) {
    const clear = [-Math.PI / 2, Math.PI / 2].every(bore => Math.abs(angleDelta(angle, bore)) > 0.32);
    const offLedge = Math.abs(angleDelta(angle, Math.PI)) > 0.84;
    if (!clear || !offLedge || grottoShare(angle) > 0.05 || Math.abs(angleDelta(angle, FACE.angle)) < 0.3) continue;
    const [x, z] = inHall(hallRadius(angle) - 0.3, angle);
    lamps.push({ angle, x, y: MINE_FLOOR + 4.6, z });
  }
  return lamps;
})();

/** The small lamps over the ledge, and the floodlights on the drill face, either side of it. */
export const LEDGE_LAMPS = [-0.42, 0, 0.42].map(da => {
  const angle = Math.PI + da;
  const [x, z] = inHall(HALL.radius - 0.3, angle);
  return { angle, x, y: MINE_FLOOR + 4.2, z };
});
export const FLOODS = [-0.32, 0.32].map(da => {
  const angle = FACE.angle + da;
  const [x, z] = inHall(HALL.radius - 0.5, angle);
  return { angle, x, y: MINE_FLOOR + 5.8, z };
});

/** The crystals' glow in the grotto: pale blue and amber, low on its walls. */
export const CRYSTAL_GLOWS = [-0.2, -0.07, 0.06, 0.19].map((da, i) => {
  const angle = GROTTO.angle + da;
  const [x, z] = inHall(hallRadius(angle) - 0.9, angle);
  return { angle, x, y: MINE_FLOOR + 1.2 + (i % 2) * 1.1, z, amber: i % 2 === 1 };
});

/**
 * The lamps that hang from the hall's dome on long cables over the way through it, lighting the
 * floor in the middle, where the lamps on the wall don't reach.
 */
export const PENDANTS = [-9, 0, 9].map(along => {
  const p = MINE_PATH.at(MINE_S.hall + along);
  const side = along === 0 ? 5 : -3;
  return { x: p.x - p.dz * side, y: MINE_FLOOR + 7.6, z: p.z + p.dx * side };
});

/** The shade everywhere, a little cool, so that nowhere is dark; and the lamps' light. */
const SHADE = new THREE.Color(0.4, 0.42, 0.5);
const LAMP = new THREE.Color('#ffcf8a');
const FLOOD = new THREE.Color('#fff6e6');
const ICE = new THREE.Color('#8fd8ff');
const AMBER = new THREE.Color('#ffb347');
const DAY = new THREE.Color('#d8dde2');
const sources = [
  ...BORE_LAMPS.map(p => ({ ...p, color: LAMP, strength: 1.25, reach: 3.4 })),
  ...HALL_LAMPS.map(p => ({ ...p, color: LAMP, strength: 1.15, reach: 4.2 })),
  ...LEDGE_LAMPS.map(p => ({ ...p, color: LAMP, strength: 1.05, reach: 3.4 })),
  ...PENDANTS.map(p => ({ ...p, color: LAMP, strength: 0.75, reach: 6.5 })),
  ...FLOODS.map(p => ({ ...p, color: FLOOD, strength: 1.6, reach: 6.5 })),
  ...CRYSTAL_GLOWS.map(p => ({ ...p, color: p.amber ? AMBER : ICE, strength: 1.1, reach: 2.8 })),
];
/** The rest corner's lamp, over the bench. */
{
  const [x, z] = inHall(HALL.radius - 0.4, REST.angle);
  sources.push({ x, y: MINE_FLOOR + 3, z, color: LAMP, strength: 1.1, reach: 2.8 });
}
const scratch = new THREE.Color();
/**
 * The sources whose light may reach into each square of the ground SOURCE_CELL metres across, in
 * the order they are in above, so a point need only look at those of its own square.
 */
const SOURCE_CELL = 8;
const sourceKey = (x, z) => (Math.floor(x / SOURCE_CELL) + 4096) * 8192 + Math.floor(z / SOURCE_CELL) + 4096;
const reaching = new Map();
for (const source of sources) {
  const r = source.reach * 3;
  for (let i = Math.floor((source.x - r) / SOURCE_CELL); i <= Math.floor((source.x + r) / SOURCE_CELL); i++) {
    for (let j = Math.floor((source.z - r) / SOURCE_CELL); j <= Math.floor((source.z + r) / SOURCE_CELL); j++) {
      const key = sourceKey(i * SOURCE_CELL, j * SOURCE_CELL);
      if (!reaching.has(key)) reaching.set(key, []);
      reaching.get(key).push(source);
    }
  }
}
const NO_SOURCES = [];

/**
 * The light falling on a surface at (x, y, z) in the mine, into `out`: a soft shade everywhere, so
 * it is never dark, the warm pools of the lamps, the white of the floodlights on the drill face, the
 * crystals' blue and amber in the grotto, and the daylight that comes a little way in at each portal.
 * Painted onto what is in the mine when it is built, so it looks the same by day and at night.
 */
export function mineLight(x, y, z, out) {
  out.copy(SHADE);
  for (const source of reaching.get(sourceKey(x, z)) ?? NO_SOURCES) {
    const d2 = (x - source.x) ** 2 + ((y - source.y) * 0.8) ** 2 + (z - source.z) ** 2;
    if (d2 > (source.reach * 3) ** 2) continue;
    out.add(scratch.copy(source.color).multiplyScalar(source.strength * Math.exp(-d2 / source.reach ** 2)));
  }
  const { a } = local(x, z);
  const day = smoothstep(Math.abs(a), PORTAL_A - 10, PORTAL_A + 0.5);
  return day > 0 ? out.lerp(DAY, day * 0.75) : out;
}

/** Paints `albedo` in the mine's light at (x, y, z), into `out`. */
export function minePaint(albedo, x, y, z, out) {
  return mineLight(x, y, z, out).multiply(albedo);
}

const indoors = { cover: 0, color: new THREE.Color() };
const PALE_ICE = new THREE.Color('#cfe8ff');

/**
 * The light on whatever is driving through the mine at (x, z), as the tunnels give theirs (see
 * tunnelLight in landmarks/vallavik.js): `cover` how far out of the daylight and the weather it is,
 * from 0 at the portals to 1 a dozen metres in, and `color` the lamps' warm light, cooler in the grotto.
 */
export function mineTunnelLight(x, z) {
  const where = insideMountainMine(x, z);
  indoors.cover = where ? smoothstep(where.depth, 0, 6) : 0;
  if (where) {
    const [dx, dz] = [x - HALL.x, z - HALL.z];
    const grotto = where.hall
      ? grottoShare(Math.atan2(dz, dx)) * smoothstep(Math.hypot(dx, dz), HALL.radius - 4, HALL.radius + 1)
      : 0;
    indoors.color.copy(LAMP).lerp(PALE_ICE, grotto * 0.6);
  }
  return indoors;
}

// --- The little train ---------------------------------------------------------------------------

/**
 * The little train's loop: along the ledge in front of the hall's west wall, in at one end through a
 * gallery mouth in the rock, round through the rock out of sight and back out at the other end. The
 * ledge's stretch runs from `shown.from` to `shown.to` metres along it, the mouths a little beyond.
 */
export const TRAIN_LOOP = (() => {
  const rail = 19.6;
  const corners = [
    [rail, Math.PI - 0.5],
    [rail, Math.PI - 0.25],
    [rail, Math.PI],
    [rail, Math.PI + 0.25],
    [rail, Math.PI + 0.5],
    [20.6, Math.PI + 0.63],
    [22.6, Math.PI + 0.7],
    [25.4, Math.PI + 0.72],
    [29, Math.PI + 0.66],
    [32, Math.PI + 0.48],
    [33.6, Math.PI + 0.24],
    [34, Math.PI],
    [33.6, Math.PI - 0.24],
    [32, Math.PI - 0.48],
    [29, Math.PI - 0.66],
    [25.4, Math.PI - 0.72],
    [22.6, Math.PI - 0.7],
    [20.6, Math.PI - 0.63],
  ];
  const path = createPath(
    corners.map(([r, angle]) => inHall(r, angle)),
    { closed: true, spacing: 0.5 },
  );
  const sOf = (r, angle) => path.nearest(...inHall(r, angle)).s;
  const chute = sOf(rail, Math.PI);
  // Where it goes into the rock and comes out again: the first point beyond the hall's wall after
  // the chute, and the last before it, going round.
  const ahead = s => path.wrap(s - chute);
  const beyond = path.samples.filter(p => Math.hypot(p.x - HALL.x, p.z - HALL.z) > HALL.radius).map(p => ahead(p.s));
  const into = path.wrap(chute + Math.min(...beyond));
  const outOf = path.wrap(chute + Math.max(...beyond));
  return { path, rail, chute, into, outOf, height: MINE_FLOOR + LEDGE.top };
})();
