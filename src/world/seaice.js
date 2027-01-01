// The ice on the frozen sea (see FROZENSEA in layout.js): plates of it from shore to shore, small ones
// along the way the icebreaker sails and bigger ones the further from it, frozen together so tight that
// they look like one sheet, with leads of dark water and ridges of piled-up blocks away from the ship's
// way. As the ship comes on, cracks run out ahead of its bow along the edges between the plates and
// branch; under the bow the plates break loose, tip up, slide along the hull or duck under it, and come
// up bobbing astern, and the water between them slowly closes and freezes over again. How a plate goes
// is worked out from where the hull is, whichever way the ship is turned (see stepPlate), and only the
// plates near it are moved.
import * as THREE from 'three';
import { runToEnd } from '../core/slices.js';
import { clamp, createRandom, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { ICE_HULL } from '../core/ferry.js';
import { REACH, hullAt } from './icebreaker.js';
import { FROZENSEA } from './layout.js';
import { terrainHeight } from './terrain.js';
import { bevelledBox, flatMaterial, vertexColorMaterial } from './build.js';

const { level, lane, offIce } = FROZENSEA;
/** How high the plates' tops lie over the water, and how thick a plate is drawn. */
export const FREEBOARD = 0.42;
const THICK = 0.95;
/** How far plates that lie tight together lap over each other. */
const LAP = 0.05;
export const TOP = level + FREEBOARD;

/** The part of the sea the plates cover, east to `x1`; beyond that it is one plain sheet to the haze. */
const FIELD = { x0: 1470, x1: 1960, z0: -1580, z1: -462 };
/** How big the plates are, by how far from the middle of the ship's way: each { to, size }. */
const SIZES = [
  { to: 13, size: 4 },
  { to: 24, size: 6.2 },
  { to: 46, size: 10.5 },
  { to: 95, size: 18 },
  { to: Infinity, size: 28 },
];
/** Plates as near the ship's way as this may move; the rest lie still. */
const LIVE = 40;

const ICE = {
  snow: new THREE.Color('#eef4f8'),
  rim: new THREE.Color('#dbe8ef'),
  bare: new THREE.Color('#c3dbe7'),
  fresh: new THREE.Color('#d3e2ea'),
  edge: new THREE.Color('#a9d6e8'),
  deep: new THREE.Color('#3d8ba8'),
};

/** A number from 0 to 1 that goes by a place alone, so two plates agree about the edge between them. */
const chance = (x, z, k) => {
  const v = Math.sin(Math.round(x * 50) * 0.129898 + Math.round(z * 50) * 0.78233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

// --- Laying the plates out ----------------------------------------------------------------------

const LANE_POINTS = lane.samples.filter((_, i) => i % 6 === 0);
/** How far a point is from the ship's way, near enough. */
function offLane(x, z) {
  let best = Infinity;
  for (const p of LANE_POINTS) best = Math.min(best, (x - p.x) ** 2 + (z - p.z) ** 2);
  return Math.sqrt(best);
}

const sizeAt = off => SIZES.find(({ to }) => off < to).size;

/** Points spread over the field, each at least about its own size from the next: { x, z, size }. */
function* scatterPlates(random) {
  const CELL = 8;
  const grid = new Map();
  const key = (i, j) => i * 4096 + j;
  const seeds = [];
  const put = (x, z) => {
    if (x < FIELD.x0 || x > FIELD.x1 || z < FIELD.z0 || z > FIELD.z1) return;
    const size = sizeAt(offLane(x, z));
    const [ci, cj] = [Math.floor((x - FIELD.x0) / CELL), Math.floor((z - FIELD.z0) / CELL)];
    const reach = Math.ceil(size / CELL);
    for (let i = ci - reach; i <= ci + reach; i++) {
      for (let j = cj - reach; j <= cj + reach; j++) {
        for (const other of grid.get(key(i, j)) ?? []) {
          if (Math.hypot(other.x - x, other.z - z) < (size + other.size) * 0.46) return;
        }
      }
    }
    const seed = { x, z, size };
    seeds.push(seed);
    if (!grid.has(key(ci, cj))) grid.set(key(ci, cj), []);
    grid.get(key(ci, cj)).push(seed);
  };
  // The ship's way first, closely, then further and further out.
  let from = 0;
  for (const { to, size } of SIZES.slice(0, 3)) {
    const tries = Math.round((lane.length * 2 * (to - from) * 22) / (size * size));
    for (let k = 0; k < tries; k++) {
      const p = lane.at(random() * (lane.length + 60) - 30);
      const side = (random() < 0.5 ? -1 : 1) * lerp(from, to, random());
      put(p.x - p.dz * side, p.z + p.dx * side);
      if (k % 1500 === 1499) yield 'plates';
    }
    from = to;
    yield 'plates';
  }
  for (const size of [18, 28]) {
    const tries = Math.round(((FIELD.x1 - FIELD.x0) * (FIELD.z1 - FIELD.z0) * 14) / (size * size));
    for (let k = 0; k < tries; k++) {
      put(lerp(FIELD.x0, FIELD.x1, random()), lerp(FIELD.z0, FIELD.z1, random()));
      if (k % 1500 === 1499) yield 'plates';
    }
    yield 'plates';
  }
  return {
    seeds,
    near: (x, z, reach, visit) => {
      const [ci, cj] = [Math.floor((x - FIELD.x0) / CELL), Math.floor((z - FIELD.z0) / CELL)];
      const n = Math.ceil(reach / CELL);
      for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) grid.get(key(i, j))?.forEach(visit);
    },
  };
}

/** The outline of a plate: the ground nearer to its own point than to any other, as [x, z] about that point. */
function outlineOf(seed, near) {
  const { x, z, size } = seed;
  const wide = size * 1.3;
  let points = Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    return [Math.cos(a) * wide, Math.sin(a) * wide];
  });
  const others = [];
  near(x, z, size * 3.2, other => {
    if (other !== seed) others.push([other.x - x, other.z - z]);
  });
  others.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
  for (const [ox, oz] of others) {
    const half = (ox * ox + oz * oz) / 2;
    const side = ([px, pz]) => px * ox + pz * oz - half;
    if (!points.some(p => side(p) > 0)) continue;
    const kept = [];
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length];
      const [a, b] = [side(p), side(q)];
      if (a <= 0) kept.push(p);
      if (a < 0 !== b < 0 && Math.abs(a - b) > 1e-9) {
        const t = a / (a - b);
        kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    });
    points = kept;
  }
  // Without corners so close together that an edge between them is no edge.
  return points.filter((p, i) => {
    const q = points[(i + 1) % points.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.12;
  });
}

const { seals, walrus, bears } = FROZENSEA.north.wild;
/** True where an animal lies or walks on the ice, or near enough. */
const lived = (x, z) => [...seals, walrus, bears].some(home => Math.hypot(x - home.x, z - home.z) < home.radius + 12);

/** How likely there is a plate at a place at all: none far south, where the sea by the port is open, and the odd lead out in the field. */
function frozen(x, z, off, luck) {
  if (luck < smoothstep(z + 14 * (valueNoise(x / 40, z / 40, 7401) - 0.5), -545, -468)) return false;
  if (off < 34 || lived(x, z)) return true;
  const lead = Math.abs(fractalNoise(x / 120 + 3.1, z / 170 + 8.2, 3, 7402) - 0.5);
  return lead > 0.022 + 0.02 * smoothstep(off, 60, 160);
}

/**
 * Every plate: where it lies, its outline, and for those near the ship's way what they need to move
 * by (see stepPlate). Lay-out only, so that the tests can ask about it. Yields as it goes.
 */
export function* plateSlices(seed = 7400) {
  const random = createRandom(seed);
  const { seeds, near } = yield* scatterPlates(random);
  const plates = [];
  const laid = new Map();
  let count = 0;
  for (const seedPoint of seeds) {
    const { x, z, size } = seedPoint;
    const [luck, tone, turn] = [random(), random(), random()];
    if (++count % 80 === 0) yield 'plates';
    const off = offLane(x, z);
    if (!frozen(x, z, off, luck) || offIce(x, z) < 1) continue;
    const ground = terrainHeight(x, z);
    if (ground > level + FREEBOARD) continue;
    const outline = outlineOf(seedPoint, near);
    if (outline.length < 3) continue;
    if (ground > level - 0.2 && !outline.some(([px, pz]) => terrainHeight(x + px, z + pz) < level - 0.2)) continue;
    const plate = { x, z, size, off, outline, tone, luck: turn, live: off < LIVE, lie: 0 };
    plates.push(plate);
    laid.set(seedPoint, plate);
    plate.lie = lieOf(plate, near, laid);
  }
  yield 'plates';
  return plates;
}

/** Two plates that lap over each other lie at least this much apart in height, or the strip they share would flicker. */
const APART = 0.006;
/**
 * How much higher or lower than the rest a plate lies, by its tone: as near to that as leaves it clear of the
 * plates it touches that are `laid` already.
 */
function lieOf(plate, near, laid) {
  const { x, z, size, tone } = plate;
  const touches = other =>
    plate.outline.some(([px, pz]) =>
      other.outline.some(([qx, qz]) => Math.abs(x + px - other.x - qx) + Math.abs(z + pz - other.z - qz) < 0.3),
    );
  const taken = [];
  near(x, z, size * 3.2, seed => {
    const other = laid.get(seed);
    if (other && other !== plate && touches(other)) taken.push(other.lie);
  });
  const wanted = (tone - 0.5) * 0.05;
  for (let k = 0; ; k++) {
    for (const lie of [wanted + k * 0.002, wanted - k * 0.002])
      if (taken.every(other => Math.abs(other - lie) >= APART)) return lie;
  }
}

// --- How a plate moves --------------------------------------------------------------------------

/** How long the ice takes to close over again astern, in seconds, at the quickest and the slowest. */
const HEAL = [42, 85];
/** How far ahead of the bow the longest cracks run. */
const AHEAD = 46;
const { halfLength: L, halfBeam: B } = ICE_HULL;

/** Gives a plate near the ship's way what it needs to move by: its edges' cracks and its own state. */
function readyPlate(plate) {
  const { x, z, outline } = plate;
  const n = outline.length;
  const near = lane.nearest(x, z);
  const edges = outline.map((p, i) => {
    const q = outline[(i + 1) % n];
    const [mx, mz] = [x + (p[0] + q[0]) / 2, z + (p[1] + q[1]) / 2];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ex, ez] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
    const at = lane.nearest(mx, mz);
    const along = Math.abs(ex * at.sample.dx + ez * at.sample.dz);
    const out = Math.abs(at.side);
    const [far, wide] = [chance(mx, mz, 1), chance(mx, mz, 2)];
    // Those that run along with the ship open first and furthest ahead, and fewer the further out to the side.
    const reach = 5 + (AHEAD - 5) * along ** 1.6 * (0.35 + 0.65 * far) - Math.max(0, out - 5) * (1.1 + 1.6 * wide);
    return {
      s: at.s,
      // Inwards from the edge.
      nx: -ez,
      nz: ex,
      reach,
      wide: (0.1 + 0.2 * wide) * (1 - 0.65 * smoothstep(out, 8, 28)) + (out < 9 ? 0.06 : 0),
      open: 0,
    };
  });
  // How far each corner moves for each metre its two edges move in.
  const corners = outline.map((_, i) => {
    const [a, b] = [edges[(i + n - 1) % n], edges[i]];
    const cross = a.nx * b.nz - a.nz * b.nx;
    const d = Math.abs(cross) < 0.35 ? Math.sign(cross || 1) * 0.35 : cross;
    return { ax: b.nz / d, az: -b.nx / d, bx: -a.nz / d, bz: a.nx / d };
  });
  return Object.assign(plate, {
    s: near.s,
    edges,
    corners,
    radius: Math.max(...outline.map(([px, pz]) => Math.hypot(px, pz))),
    /** Whether it has broken loose, how far it has frozen in again, and whether the hull goes over it. */
    loose: false,
    heal: 1,
    dives: false,
    side: 1,
    /** Where it is from where it lay: shifted, sunk or lifted, tilted (its slope along X and Z) and turned, and how fast. */
    ox: 0,
    oz: 0,
    y: 0,
    vy: 0,
    tx: 0,
    tz: 0,
    vtx: 0,
    vtz: 0,
    turn: 0,
    gap: 0,
    still: true,
  });
}

/**
 * Moves one plate on by `dt` seconds beside the hull at `ship` ({ x, z, sin, cos } and `s`, how far
 * along its way it is, `sense`, which way along it, 1 or -1, `go`, from 0 to 1 how fast) at `time`.
 * Returns whether it has just broken loose.
 */
export function stepPlate(plate, ship, dt, time) {
  const { x, z, luck, radius } = plate;
  const [dx, dz] = [x - ship.x, z - ship.z];
  const across = dx * ship.cos - dz * ship.sin;
  const ahead = -(dx * ship.sin + dz * ship.cos);
  const beside = ahead < REACH.bow + 5 && ahead > -L - 1.5;
  const u = ahead - REACH.bow;
  const half = hullAt(clamp(ahead, -L, REACH.bow - 0.6));
  let breaks = false;
  if (beside && u < 1.5 + 3 * luck && Math.abs(across) < half + radius * 0.75 + 0.5) {
    if (!plate.loose || plate.heal > 0.02) {
      breaks = true;
      plate.side = across < 0 ? -1 : 1;
      plate.dives = Math.abs(across) < 2.6 + 2.2 * plate.tone;
    }
    Object.assign(plate, { loose: true, heal: 0 });
  }

  // Where it is on its way to: out from the hull's side, up or down, and how its top slopes, in the ship's own frame.
  let [side, fore, up, slopeSide, slopeFore, gap, spin] = [0, 0, 0, 0, 0, 0, 0];
  let [quick, bob] = [0.8, 0];
  if (plate.loose && beside) {
    quick = 6;
    gap = 0.12 + 0.2 * luck;
    if (plate.dives) {
      if (u > -2.2) {
        // At the stem its near edge is pressed down and the far one tips up.
        const k = smoothstep(u, 4, -2);
        [slopeFore, up, side, fore] = [0.62 * k, -0.35 * k, plate.side * 0.9 * k, 0.9 * k];
        slopeSide = plate.side * 0.22 * k;
      } else [up, side] = [-2.6, 0];
    } else {
      const shoulder = smoothstep(u, 4, -3) * (1 - smoothstep(u, -11, -24));
      const wanted = half + radius * 0.72 + 0.15 + 0.5 * plate.tone;
      side = plate.side * Math.max(0, wanted - Math.abs(across)) * smoothstep(u, 5, -1);
      slopeSide = plate.side * (0.06 + 0.1 * plate.tone + shoulder * (0.24 + 0.3 * luck));
      slopeFore = shoulder * 0.16 * (plate.tone - 0.3);
      up = 0.04 + shoulder * 0.38 * luck;
      spin = shoulder * (luck - 0.5) * 0.5;
      bob = 0.03;
    }
  } else if (plate.loose) {
    const { heal } = plate;
    // Astern it comes up again and bobs, a little out of its place, till it has frozen in.
    const open = 1 - heal;
    side = plate.side * open * (plate.dives ? 0.5 : 1.3) * luck;
    gap = (0.2 + 0.62 * plate.tone) * open ** 0.8;
    slopeSide = (luck - 0.5) * 0.12 * open;
    slopeFore = (plate.tone - 0.5) * 0.12 * open;
    up = -0.06 * open;
    spin = (luck - 0.5) * 0.7 * open;
    bob = 0.07 * open ** 2;
    // One that went under the ship comes up here and there behind it.
    if (plate.dives && ahead > -L - 3 - 9 * luck) up = -1.6;
    if (Math.abs(ahead) > L + 5 || Math.abs(across) > B + 7) plate.heal = Math.min(1, heal + dt / lerp(...HEAL, luck));
    if (plate.heal >= 1) plate.loose = false;
  } else if (beside && Math.abs(across) < half + radius + 3.2) {
    // The edge of the whole ice beside the channel lifts a little where the loose plates press on it.
    slopeSide = -Math.sign(across) * 0.05 * luck * smoothstep(u, 2, -6);
    up = 0.07 * luck * smoothstep(u, 2, -6);
  }

  // From the ship's frame into the world's, and there little by little.
  const { sin, cos } = ship;
  const ease = 1 - Math.exp(-dt * quick);
  plate.ox += (side * cos - fore * sin - plate.ox) * ease;
  plate.oz += (-side * sin - fore * cos - plate.oz) * ease;
  plate.gap += (gap - plate.gap) * (1 - Math.exp(-dt * (gap > plate.gap ? 3 : 0.5)));
  plate.turn += (spin - plate.turn) * (1 - Math.exp(-dt * quick * 0.5));
  const phase = luck * 40;
  const spring = (value, speed, target, stiff, drag) => speed + ((target - value) * stiff - speed * drag) * dt;
  plate.vy = spring(plate.y, plate.vy, up + bob * Math.sin(time * 1.5 + phase), 13, 4.4);
  plate.y += plate.vy * dt;
  const [wantX, wantZ] = [slopeSide * cos - slopeFore * sin, -slopeSide * sin - slopeFore * cos];
  plate.vtx = spring(plate.tx, plate.vtx, wantX + bob * 0.5 * Math.sin(time * 1.1 + phase * 2), 12, 4);
  plate.vtz = spring(plate.tz, plate.vtz, wantZ + bob * 0.5 * Math.cos(time * 1.2 + phase), 12, 4);
  plate.tx += plate.vtx * dt;
  plate.tz += plate.vtz * dt;

  // The cracks along its edges: opening as the bow comes on, and freezing over again after.
  let widest = 0;
  for (const edge of plate.edges) {
    const e = ship.sense * (edge.s - ship.s) - REACH.bow;
    const reach = edge.reach * ship.go;
    const target = e < reach && e > -2 * L - 12 ? edge.wide * smoothstep(e, reach, reach - 14) : 0;
    if (target > edge.open) edge.open += (target - edge.open) * (1 - Math.exp(-dt * 5));
    else edge.open = Math.max(target, edge.open - dt * 0.008);
    widest = Math.max(widest, edge.open);
  }
  plate.still =
    !plate.loose &&
    !beside &&
    widest === 0 &&
    plate.gap < 0.004 &&
    Math.abs(plate.y) + Math.abs(plate.vy) + Math.abs(plate.tx) + Math.abs(plate.tz) + Math.abs(plate.turn) < 0.01 &&
    Math.abs(plate.ox) + Math.abs(plate.oz) < 0.03;
  if (plate.still) Object.assign(plate, { ox: 0, oz: 0, y: 0, vy: 0, tx: 0, tz: 0, vtx: 0, vtz: 0, turn: 0, gap: 0 });
  return breaks;
}

const spot = { x: 0, z: 0 };
/** Puts the point (x, y, z) into `spot`, out of the hull if it would be inside it, where it isn't well under the water. */
function outOfHull(ship, x, y, z) {
  spot.x = x;
  spot.z = z;
  if (y < level - 1.1) return spot;
  const [dx, dz] = [x - ship.x, z - ship.z];
  const ahead = -(dx * ship.sin + dz * ship.cos);
  const half = hullAt(ahead);
  if (half < 0) return spot;
  const across = dx * ship.cos - dz * ship.sin;
  // The bow flares out over the water, so what rides up at it stays further off.
  const clear = half + 0.12 + Math.max(0, y - level - 0.5) * 0.5;
  if (Math.abs(across) >= clear) return spot;
  const push = (across < 0 ? -clear : clear) - across;
  spot.x += push * ship.cos;
  spot.z -= push * ship.sin;
  return spot;
}

// --- Drawing them -------------------------------------------------------------------------------

/** How many corners a plate with `n` sides has: its top's middle and rim, and round its side at the top and the bottom. */
const verticesOf = n => 3 * n + 1;

/** Writes where a plate's corners are into `out` from its first corner `at`, about the mesh's own middle. */
export function placePlate(plate, out, at, ship = null, origin = { x: 0, z: 0 }) {
  const { x, z, outline, edges, corners } = plate;
  const n = outline.length;
  const live = Boolean(edges);
  // At rest each lies a hair higher or lower than the next and laps over it, so no light shows between them.
  const top = TOP + plate.lie;
  const { ox = 0, oz = 0, y = 0, tx = 0, tz = 0, turn = 0, gap = 0 } = plate;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const flat = 1 / Math.sqrt(1 + tx * tx + tz * tz);
  const touching = ship && live && Math.abs(x - ship.x) + Math.abs(z - ship.z) < 60;
  const write = (i, px, py, pz) => {
    if (touching) {
      const p = outOfHull(ship, px, py, pz);
      [px, pz] = [p.x, p.z];
    }
    const k = (at + i) * 3;
    out[k] = px - origin.x;
    out[k + 1] = py - level;
    out[k + 2] = pz - origin.z;
  };
  write(0, x + ox, top + y + 0.03, z + oz);
  for (let i = 0; i < n; i++) {
    let [px, pz] = outline[i];
    if (!live) {
      const k = 1 + LAP / Math.hypot(px, pz);
      [px, pz] = [px * k, pz * k];
    } else {
      const [a, b] = [edges[(i + n - 1) % n].open + gap - LAP, edges[i].open + gap - LAP];
      const c = corners[i];
      px += clamp(a * c.ax + b * c.bx, -2, 2);
      pz += clamp(a * c.az + b * c.bz, -2, 2);
    }
    const rx = (px * cos + pz * sin) * flat;
    const rz = (pz * cos - px * sin) * flat;
    const py = top + y + rx * tx + rz * tz;
    write(1 + i, x + ox + rx, py, z + oz + rz);
    write(1 + n + i, x + ox + rx, py, z + oz + rz);
    write(1 + 2 * n + i, x + ox + rx + tx * flat * THICK, py - flat * THICK, z + oz + rz + tz * flat * THICK);
  }
}

/** One mesh of some plates: { mesh, plates, starts }, each plate's corners from `starts` on. */
function plateMesh(plates) {
  const origin = {
    x: plates.reduce((sum, p) => sum + p.x, 0) / plates.length,
    z: plates.reduce((sum, p) => sum + p.z, 0) / plates.length,
  };
  const total = plates.reduce((sum, p) => sum + verticesOf(p.outline.length), 0);
  const positions = new Float32Array(total * 3);
  const colors = new Uint8Array(total * 3);
  const index = [];
  const starts = [];
  const color = new THREE.Color();
  let at = 0;
  for (const plate of plates) {
    const n = plate.outline.length;
    starts.push(at);
    placePlate(plate, positions, at, null, origin);
    const paint = (i, c) => {
      const k = (at + i) * 3;
      [colors[k], colors[k + 1], colors[k + 2]] = [c.r * 255, c.g * 255, c.b * 255];
    };
    // Snow over most of them, blown off some; along the ship's way the ice is younger and greyer.
    const wind = smoothstep(fractalNoise(plate.x / 60, plate.z / 60, 2, 7403), 0.5, 0.75);
    const way = 1 - smoothstep(plate.off, 8, 13);
    const shade = 0.94 + 0.08 * plate.tone;
    color
      .copy(ICE.snow)
      .lerp(ICE.bare, wind * 0.6 * plate.tone)
      .lerp(ICE.fresh, way * (0.35 + 0.5 * plate.luck));
    paint(0, color.multiplyScalar(shade));
    color.lerp(ICE.rim, 0.45);
    for (let i = 0; i < n; i++) paint(1 + i, color);
    for (let i = 0; i < n; i++) paint(1 + n + i, ICE.edge);
    for (let i = 0; i < n; i++) paint(1 + 2 * n + i, ICE.deep);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      index.push(at, at + 1 + j, at + 1 + i);
      const [a, b, c, d] = [at + 1 + n + i, at + 1 + n + j, at + 1 + 2 * n + j, at + 1 + 2 * n + i];
      index.push(a, b, c, a, c, d);
    }
    at += verticesOf(n);
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
  geometry.setIndex(new THREE.BufferAttribute(new (total > 65535 ? Uint32Array : Uint16Array)(index), 1));
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 4;
  const mesh = new THREE.Mesh(geometry, vertexColorMaterial);
  mesh.position.set(origin.x, level, origin.z);
  mesh.receiveShadow = true;
  mesh.name = 'ice';
  return { mesh, plates, starts, origin, position };
}

/** Blocks of ice piled up in ridges along the seams between the big plates, away from the ship's way. */
function* ridgeMeshes(plates, random) {
  const geometry = bevelledBox(1, 1, 1, 0.12);
  const areas = [[], [], [], []];
  for (const plate of plates) {
    if (plate.live || plate.size < 12) continue;
    const { x, z, outline } = plate;
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length];
      const [mx, mz] = [x + (p[0] + q[0]) / 2, z + (p[1] + q[1]) / 2];
      if (lived(mx, mz)) return;
      if (chance(mx, mz, 3) > 0.5 * smoothstep(fractalNoise(mx / 90 + 1.4, mz / 130 + 6.1, 2, 7404), 0.42, 0.62))
        return;
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const area = areas[clamp(Math.floor(((mz - FIELD.z0) / (FIELD.z1 - FIELD.z0)) * 4), 0, 3)];
      for (let d = 0.6; d < length; d += 1.3 + random() * 1.1) {
        const t = d / length;
        const tall = 0.5 + random() ** 2 * 1.7;
        const block = {
          x: x + lerp(p[0], q[0], t) + (random() - 0.5) * 1.3,
          z: z + lerp(p[1], q[1], t) + (random() - 0.5) * 1.3,
          size: [0.9 + random() * 1.7, 0.35 + random() * 0.4, tall + 0.5],
          turn: [(random() - 0.5) * 1.6, random() * 6.3, (random() - 0.5) * 1.2],
          blue: random(),
        };
        // None on the shore, which a car may drive along.
        if (terrainHeight(block.x, block.z) < level) area.push(block);
      }
    });
    yield 'plates';
  }
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  return areas
    .filter(blocks => blocks.length)
    .map(blocks => {
      const mesh = new THREE.InstancedMesh(geometry, flatMaterial(), blocks.length);
      blocks.forEach((block, i) => {
        dummy.position.set(block.x, TOP + block.size[1] * 0.35, block.z);
        dummy.rotation.set(...block.turn);
        dummy.scale.set(...block.size);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, color.copy(ICE.snow).lerp(ICE.bare, block.blue * 0.9));
      });
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      return mesh;
    });
}

/** The ice beyond the plates, out to the haze: a plain sheet, white and blue in broad streaks. */
export const buildFarIce = group => runToEnd(farIceSlices(group));

/** The same, a slice at a time (see core/slices.js). */
export function* farIceSlices(group) {
  const steps = [0, 30, 70, 120, 190, 280, 390, 520, 680, 880, 1100, 1350];
  const zs = [-470, -500, -540, -600, -680, -780, -900, -1040, -1180, -1320, -1460, -1600, -1780, -2000, -2300, -2700];
  const positions = [];
  const colors = [];
  const index = [];
  const color = new THREE.Color();
  // Its south edge is ragged, and it starts under the plates' own east and north edges.
  const west = z => (z < -1560 ? 1766 : FIELD.x1 - 26);
  for (const [j, z] of zs.entries()) {
    for (const step of steps) {
      const x = west(z) + step;
      const ragged = j < 2 ? 34 * (valueNoise(x / 60, j, 7405) - 0.5) - step * 0.06 : 0;
      yield 'plates';
      positions.push(x, TOP - 0.12, z + ragged);
      const streak = smoothstep(fractalNoise(x / 260, z / 150, 3, 7406), 0.42, 0.66);
      color.copy(ICE.snow).lerp(ICE.bare, streak * 0.7);
      colors.push(color.r, color.g, color.b);
    }
  }
  const across = steps.length;
  for (let j = 0; j + 1 < zs.length; j++) {
    for (let i = 0; i + 1 < across; i++) {
      const [a, b, c, d] = [j * across + i, j * across + i + 1, (j + 1) * across + i + 1, (j + 1) * across + i];
      index.push(a, b, c, a, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, vertexColorMaterial);
  mesh.receiveShadow = false;
  group.add(mesh);
}

/** How long the stretches of the ship's way are whose plates share a mesh, in metres. */
const STRETCH = 58;

/**
 * Builds the ice in `group`, a slice at a time. `update(dt, hull, eye)` moves the plates round the
 * icebreaker (`hull`, its state as core/ferry.js keeps it), and `getState` counts them for the tests.
 * `onBreak(distance, size)` is told of each that breaks loose as the ship drives into it, how far from
 * the `eye` and how far across.
 */
export function* seaIceSlices(group) {
  const random = createRandom(7410);
  const plates = yield* plateSlices();
  const stretches = new Map();
  const fields = new Map();
  let count = 0;
  for (const plate of plates) {
    if (++count % 200 === 0) yield 'plates';
    if (plate.live) readyPlate(plate);
    const [all, key] = plate.live
      ? [stretches, Math.floor(plate.s / STRETCH)]
      : [fields, Math.floor((plate.z - FIELD.z0) / 190) * 2 + (plate.x > 1790 ? 1 : 0)];
    if (!all.has(key)) all.set(key, []);
    all.get(key).push(plate);
  }
  const live = [];
  for (const list of stretches.values()) {
    const made = plateMesh(list);
    made.position.setUsage(THREE.DynamicDrawUsage);
    const along = list.map(plate => plate.s);
    live.push({ ...made, from: Math.min(...along), to: Math.max(...along), awake: false, waited: 0 });
    group.add(made.mesh);
    yield 'plates';
  }
  for (const list of fields.values()) {
    group.add(plateMesh(list).mesh);
    yield 'plates';
  }
  group.add(...(yield* ridgeMeshes(plates, random)));
  yield 'ridges';

  let time = 0;
  let frame = 0;
  const ship = { x: 0, z: 0, sin: 0, cos: 1, s: 0, sense: 1, go: 0 };

  function move(stretch, dt, broken) {
    const { plates: list, starts, position, origin } = stretch;
    let awake = false;
    let changed = false;
    // No step is so long that a plate would swing past where it is going.
    const steps = Math.min(4, Math.ceil(dt / 0.034));
    for (let k = 0; k < list.length; k++) {
      const plate = list[k];
      const was = plate.still;
      for (let i = 0; i < steps; i++) if (stepPlate(plate, ship, dt / steps, time)) broken?.(plate);
      if (plate.still && was) continue;
      placePlate(plate, position.array, starts[k], ship, origin);
      changed = true;
      awake ||= !plate.still;
    }
    stretch.awake = awake;
    if (changed) position.needsUpdate = true;
  }

  return {
    update(dt, hull, eye, onBreak = null) {
      time += dt;
      frame++;
      const p = lane.at(hull.s);
      const bowAlong = -Math.sin(hull.heading) * p.dx - Math.cos(hull.heading) * p.dz;
      Object.assign(ship, {
        x: hull.x,
        z: hull.z,
        sin: Math.sin(hull.heading),
        cos: Math.cos(hull.heading),
        s: hull.s,
        sense: bowAlong < 0 ? -1 : 1,
        // Cracks run ahead only as it drives on into the ice.
        go: smoothstep(hull.speed * Math.sign(bowAlong), 0.4, 4) * smoothstep(Math.abs(bowAlong), 0.6, 0.95),
      });
      const broken =
        onBreak && ship.go > 0.05
          ? plate => onBreak(Math.hypot(plate.x - eye.x, plate.z - eye.z), 2 * plate.radius)
          : null;
      live.forEach((stretch, k) => {
        const off = Math.max(stretch.from - ship.s, ship.s - stretch.to, 0);
        if (off > AHEAD + L + 8 && !stretch.awake) return;
        stretch.waited += dt;
        // Away from the hull, or from the eye, it is enough to move them every few frames.
        const near = off < L + 12;
        const seen = Math.hypot(stretch.origin.x - eye.x, stretch.origin.z - eye.z);
        const every = seen > 420 ? 10 : near ? 1 : off < 100 ? 2 : 4;
        if ((frame + k) % every) return;
        move(stretch, Math.min(stretch.waited, 0.3), broken);
        stretch.waited = 0;
      });
    },
    getState: () => ({
      plates: plates.length,
      live: live.reduce((sum, stretch) => sum + stretch.plates.length, 0),
      loose: live.reduce((sum, stretch) => sum + stretch.plates.filter(plate => plate.loose).length, 0),
      cracked: live.reduce((sum, stretch) => sum + stretch.plates.filter(plate => !plate.still).length, 0),
      awake: live.filter(stretch => stretch.awake).length,
    }),
    /** Every plate that moves, for the tests. */
    plates: live.flatMap(stretch => stretch.plates),
  };
}
