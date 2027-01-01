// The forest's log-floating canal: the weir across the river and the gatehouse over the canal's
// head beside it, the canal's granite walls and coping all the way along the hillside, two small
// sluices, the portals of the short tunnel through the spur of rock, and the walled pool at the
// lower end, where the canal runs out under a low arch. Logs come out from under the gatehouse one
// after another, drift down the canal and through the tunnel, and gather in the pool, where a man
// on the wall with a long pole guides them to the arch, under which they float away.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { FOREST, RIVERS } from '../layout.js';
import { terrainHeight, waterLevel } from '../terrain.js';
import { createPath } from '../path.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { framer } from './frame.js';
import { POSES } from '../people.js';
import { handsOfPerson, inPlace, person, place } from './footfolk.js';
import { BARK, COPING, CUT, GRANITE, SHINGLE, TIMBER, WEATHERED, logBetween, logGeometry } from './forestkit.js';

const { canal, pool } = FOREST;
/** How far out from the canal's middle its walls stand, how thick they are, and how high their coping is over the water. */
const WALL = { off: 1.8, thick: 0.6, top: 0.37 };
const DARK = '#0e0f0d';
/** The dark just inside an arch or under a floor, seen from either side. */
const SHADOW = new THREE.MeshBasicMaterial({ color: DARK, side: THREE.DoubleSide });

/** How far from its middle a point of the canal's water may be, for anything floating in it. */
export const CANAL_ROOM = canal.halfWidth;

/**
 * Where the tunnel's portals stand: the face of each a little out from where the spur rises out
 * of the channel, so the ground under its arch and in front of it lies under the water.
 */
export const PORTALS = (() => {
  const rises = s =>
    [-1.4, -0.7, 0, 0.7, 1.4].some(side => {
      const p = canal.path.offset(s, side);
      return terrainHeight(p.x, p.z) > canal.level(s) - 0.05;
    });
  let upper = canal.tunnel.from - 12;
  while (!rises(upper + 0.25)) upper += 0.25;
  let lower = canal.tunnel.to + 12;
  while (!rises(lower - 0.25)) lower -= 0.25;
  return { upper: upper - 0.8, lower: lower + 0.8 };
})();

/** The point `w` metres out from the pool's water at `turn` round its middle (0 due east, as the pool's oval runs). */
function poolRing(turn, w) {
  const [ex, ez] = [Math.cos(turn) * pool.across, Math.sin(turn) * pool.along];
  const k = 1 + w / Math.hypot(ex, ez);
  return { x: pool.x + ex * k, z: pool.z + ez * k };
}

/** The culvert at the pool's south end, which the logs float away under. */
const CULVERT = { ...poolRing(Math.PI / 2, 0.3), rotation: Math.PI, half: 2.2, deep: 4.5 };

/** The head of the canal, where the gatehouse stands over it: the stretch it covers. */
const HEAD = { from: -0.3, to: 4.3, middle: 2 };

/**
 * The way every log floats, as one line: down the canal, then across the pool to the culvert. Its
 * point `d` metres along: { x, z, dx, dz, level }.
 */
const POOL_WAY = (() => {
  const end = canal.path.at(canal.path.length - 0.5);
  return createPath(
    [
      [end.x, end.z],
      [pool.x + 0.6, pool.z - 13],
      [pool.x - 1.2, pool.z - 3],
      [pool.x + 0.8, pool.z + 8],
      [pool.x, pool.z + pool.along - 1.5],
      [CULVERT.x, CULVERT.z + 2.4],
    ],
    { spacing: 0.5 },
  );
})();
const CANAL_END = canal.path.length - 0.5;
const FLOAT_LENGTH = CANAL_END + POOL_WAY.length;
const floatAt = d => {
  if (d <= CANAL_END) return { ...canal.path.at(d), level: canal.level(d), pool: 0 };
  const along = d - CANAL_END;
  return { ...POOL_WAY.at(along), level: pool.level, pool: along };
};

/** How fast a log drifts `d` metres along: briskly down the canal, slowly in the pool. */
const speedAt = d => lerp(0.42, 0.07, smoothstep(d, CANAL_END - 10, CANAL_END + 8));
const LOG = { length: 3.2, radius: 0.2, start: HEAD.middle - 0.6, every: 55 };
/** The time a log takes to come from under the gatehouse to `d` metres along, a step at a time. */
const TIMES = (() => {
  const times = [0];
  for (let d = LOG.start + 0.5; d <= FLOAT_LENGTH; d += 0.5) times.push(times.at(-1) + 0.5 / speedAt(d - 0.25));
  return times;
})();
const JOURNEY = TIMES.at(-1);
const LOG_COUNT = Math.ceil(JOURNEY / LOG.every) + 1;
/** How far along a log is `age` seconds after it set off. */
function distanceAfter(age) {
  let [lo, hi] = [0, TIMES.length - 1];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (TIMES[mid] <= age) lo = mid;
    else hi = mid;
  }
  const k = (age - TIMES[lo]) / Math.max(1e-6, TIMES[hi] - TIMES[lo]);
  return LOG.start + (lo + Math.min(1, k)) * 0.5;
}
const SEEDS = (() => {
  const random = createRandom(7151);
  return Array.from({ length: LOG_COUNT }, () => ({ side: random() * 2 - 1, phase: random() * 6.3, bark: random() }));
})();

/**
 * Where every floating log is at `time` seconds: { x, y, z, yaw, length, radius, shown } each,
 * `yaw` turning its length from along +X as a model is turned about Y. One not yet set off, or
 * gone under the arch, is not shown.
 */
export function canalLogs(time) {
  return SEEDS.map((seed, i) => {
    const age = (((time + i * LOG.every) % (LOG_COUNT * LOG.every)) + LOG_COUNT * LOG.every) % (LOG_COUNT * LOG.every);
    if (age > JOURNEY) return { x: 0, y: 0, z: 0, yaw: 0, length: LOG.length, radius: LOG.radius, shown: false };
    const d = distanceAfter(age);
    const p = floatAt(d);
    // In the canal it keeps near the middle; out in the pool it wanders off to one side or the
    // other and turns a little, where there is room, and comes back to the middle for the arch.
    const spread = smoothstep(p.pool, 4, 14) * (1 - smoothstep(p.pool, POOL_WAY.length - 14, POOL_WAY.length - 5));
    const across = (() => {
      if (!p.pool) return 0.4 * Math.sin(d * 0.05 + seed.phase);
      const k = (p.z - pool.z) / pool.along;
      const room = pool.across * Math.sqrt(Math.max(0, 1 - k * k)) - 2.2;
      return Math.max(0, room) * seed.side * spread;
    })();
    const sway = (p.pool ? 0.24 * spread : 0.04) * Math.sin(time * 0.05 + seed.phase * 3);
    const yaw = Math.atan2(-p.dz, p.dx) + sway;
    return {
      x: p.x - p.dz * across,
      y: p.level - 0.07 + 0.02 * Math.sin(time * 0.7 + seed.phase),
      z: p.z + p.dx * across,
      yaw,
      length: LOG.length,
      radius: LOG.radius,
      shown: true,
    };
  });
}

/**
 * A run of wall with its coping from `a` to `b` (each { x, z }), its water `level` at each end.
 * The wall reaches up into the coping. Each shade of stone is a little thicker and deeper than the
 * last, so where two runs of different shades overlap their faces never lie in one plane.
 */
function wallRun(body, coping, a, b, [la, lb], color) {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  if (length < 0.05) return;
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  const [x, z, level] = [(a.x + b.x) / 2, (a.z + b.z) / 2, (la + lb) / 2];
  const shade = color % GRANITE.length;
  const [bottom, top] = [level - 1.17 - shade * 0.012, level + WALL.top - 0.12 + shade * 0.012];
  body.box(WALL.thick + shade * 0.012, top - bottom, length + 0.06, GRANITE[shade], {
    x,
    y: (top + bottom) / 2,
    z,
    ry: yaw,
  });
  coping.box(WALL.thick + 0.14, 0.14, Math.max(0.1, length - 0.05), COPING[color % COPING.length], {
    x,
    y: level + WALL.top - 0.07,
    z,
    ry: yaw,
  });
}

/** The canal's walls on both sides, from `from` to `to` metres along it, but none inside the pool. */
function* canalWalls(body, coping, obstacles, from, to) {
  const random = createRandom(7153 + Math.round(from));
  for (const side of [-1, 1]) {
    let run = null;
    const flush = () => {
      if (run && Math.hypot(run.b.x - run.a.x, run.b.z - run.a.z) > 0.3)
        obstacles.push({ ax: run.a.x, az: run.a.z, bx: run.b.x, bz: run.b.z, radius: WALL.thick / 2 + 0.05 });
      run = null;
    };
    for (let s = from; s < to - 0.01; s += 2) {
      const next = Math.min(to, s + 2);
      const [a, b] = [canal.path.offset(s, side * WALL.off), canal.path.offset(next, side * WALL.off)];
      if (FOREST.poolOut(b.x, b.z) < 0.3) {
        flush();
        break;
      }
      wallRun(body, coping, a, b, [canal.level(s), canal.level(next)], Math.floor(random() * 12));
      if (!run) run = { a, b };
      else run.b = b;
      if (Math.hypot(run.b.x - run.a.x, run.b.z - run.a.z) > 8) {
        flush();
        yield 'forestcanal';
        run = { a: b, b };
      }
    }
    flush();
  }
}

/** The pool's wall all round, open where the canal comes in and where the culvert leads out. */
function poolWalls(body, coping, obstacles) {
  const random = createRandom(7157);
  const count = 96;
  let run = null;
  const open = ({ x, z }) =>
    (canal.path.nearest(x, z).distance < WALL.off - 0.2 && canal.path.nearest(x, z).s > canal.path.length - 20) ||
    (Math.abs(x - CULVERT.x) < CULVERT.half - 0.1 && z > pool.z + pool.along - 2);
  const flush = () => {
    if (run) obstacles.push({ ax: run.a.x, az: run.a.z, bx: run.b.x, bz: run.b.z, radius: WALL.thick / 2 + 0.05 });
    run = null;
  };
  for (let k = 0; k < count; k++) {
    const [a, b] = [poolRing((k / count) * Math.PI * 2, 0.3), poolRing(((k + 1) / count) * Math.PI * 2, 0.3)];
    if (open(a) || open(b)) {
      flush();
      continue;
    }
    wallRun(body, coping, a, b, [pool.level, pool.level], Math.floor(random() * 12));
    if (!run) run = { a, b };
    else run.b = b;
    if (Math.hypot(run.b.x - run.a.x, run.b.z - run.a.z) > 6) {
      flush();
      run = { a: b, b };
    }
  }
  flush();
}

/**
 * A stone face with an arch in it, `half` wide either side of its middle, the arch `span` across
 * springing `spring` over the water and its face `top` over it, built `deep` back from the face
 * as one block, with a dark curtain just inside the arch. Placed by `frame` at the water's level,
 * its face at local z = 0 facing +Z.
 */
function archedFace(parts, plain, group, frame, { half, span, spring, top, deep }) {
  const { at } = frame;
  const r = span / 2;
  const face = 0.7;
  for (const side of [-1, 1]) {
    const x = side * (r + (half - r) / 2);
    parts.box(half - r, top + 1, face, GRANITE[side > 0 ? 0 : 2], at(x, (top - 1) / 2, -face / 2));
  }
  const slices = 8;
  for (let k = 0; k < slices; k++) {
    const x = -r + ((k + 0.5) / slices) * span;
    const under = spring + Math.sqrt(Math.max(0, r * r - x * x));
    parts.box(span / slices + 0.02, top - under, face, GRANITE[1], at(x, (top + under) / 2, -face / 2));
  }
  // The arch's stones, a little proud of the face, and its keystone.
  const stones = 9;
  for (let k = 0; k <= stones; k++) {
    const angle = (k / stones) * Math.PI;
    const [x, y] = [Math.cos(angle) * (r + 0.2), spring + Math.sin(angle) * (r + 0.2)];
    parts.box(0.32, 0.48, face + 0.06, COPING[k % COPING.length], {
      ...at(x, y, -face / 2 + 0.03),
      rz: angle - Math.PI / 2,
    });
  }
  // The jambs under the arch, a hair proud of the opening and a hair short of the arch's face.
  for (const side of [-1, 1])
    parts.box(0.42, spring + 0.9, face + 0.04, COPING[1], at(side * (r + 0.19), (spring - 0.9) / 2, -face / 2 + 0.02));
  parts.box(half * 2 + 0.3, 0.24, face + 0.3, COPING[0], at(0, top + 0.12, -face / 2 + 0.05));
  plain.box(half * 2, top + 1, deep - face, GRANITE[3], at(0, (top - 1) / 2, -face - (deep - face) / 2));
  const curtain = new THREE.Shape();
  curtain.moveTo(-r, -0.6);
  curtain.lineTo(r, -0.6);
  curtain.lineTo(r, spring);
  curtain.absarc(0, spring, r, 0, Math.PI, false);
  curtain.lineTo(-r, -0.6);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(curtain, 6), SHADOW);
  const p = at(0, 0, -face + 0.04);
  mesh.position.set(p.x, p.y, p.z);
  mesh.rotation.y = frame.rotation;
  group.add(mesh);
}

/** The tunnel's two portals in the spur, each facing out along the canal. */
function portals(parts, plain, group, obstacles) {
  for (const [s, out] of [
    [PORTALS.upper, -1],
    [PORTALS.lower, 1],
  ]) {
    const p = canal.path.at(s);
    const frame = framer({ x: p.x, z: p.z, rotation: Math.atan2(out * p.dx, out * p.dz) }, canal.level(s));
    const shape = { half: 3.6, span: 2.8, spring: 1.2, top: 4.4, deep: 6 };
    archedFace(parts, plain, group, frame, shape);
    const corner = (x, z) => frame.local(x, z);
    for (const [a, b] of [
      [corner(-3.6, 0), corner(3.6, 0)],
      [corner(-3.6, 0), corner(-3.6, -6)],
      [corner(3.6, 0), corner(3.6, -6)],
      [corner(-3.6, -6), corner(3.6, -6)],
    ])
      obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.3 });
  }
}

/**
 * The weir across the river by the canal's head: a sill of granite just under the water from
 * bank to bank, its apron, and white water at its foot. It is solid all the way across.
 */
function weir(parts, plain, obstacles) {
  const river = RIVERS.find(r => r.id === 'forest-river');
  const { weir: at } = FOREST;
  const half = river.halfWidth(at.s) + 1.6;
  const level = s => {
    const p = river.path.at(s);
    return waterLevel(p.x, p.z);
  };
  const random = createRandom(7159);
  const across = (s, side) => river.path.offset(s, side);
  // The sill, in blocks from bank to bank, its top just under the water held back behind it.
  for (let side = -half; side < half - 0.01; side += 1.1) {
    const p = across(at.s - 2.6, side + 0.55);
    const top = level(at.s - 2.6) - 0.03;
    const bed = terrainHeight(p.x, p.z) - 0.4;
    plain.box(1.06, top - bed, 0.9, GRANITE[Math.floor(random() * 4)], {
      x: p.x,
      y: (top + bed) / 2,
      z: p.z,
      ry: Math.atan2(river.path.at(at.s).dx, river.path.at(at.s).dz),
    });
  }
  // The apron sloping down under the falling water.
  const yaw = Math.atan2(river.path.at(at.s).dx, river.path.at(at.s).dz);
  const [from, to] = [at.s - 2.2, at.s + 3];
  const [a, b] = [river.path.at(from), river.path.at(to)];
  const [ha, hb] = [level(from) - 0.07, level(to) - 0.07];
  plain.box(half * 2, 0.3, Math.hypot(b.x - a.x, b.z - a.z), GRANITE[2], {
    x: (a.x + b.x) / 2,
    y: (ha + hb) / 2 - 0.15,
    z: (a.z + b.z) / 2,
    ry: yaw,
    rx: Math.atan2(ha - hb, Math.hypot(b.x - a.x, b.z - a.z)),
  });
  const [left, right] = [across(at.s + 0.2, -half), across(at.s + 0.2, half)];
  obstacles.push({ ax: left.x, az: left.z, bx: right.x, bz: right.z, radius: 3 });
  // White water at its foot: thin flat streaks across the river, broken up.
  for (let k = 0; k < 18; k++) {
    const s = at.s + 3.3 + random() * 2.8;
    const side = (random() * 2 - 1) * (half - 2.4);
    const p = across(s, side);
    parts.box(0.9 + random() * 1.6, 0.03, 0.1 + random() * 0.07, k % 3 ? '#dfe8e3' : '#cbd9d4', {
      x: p.x,
      y: level(s) + (k % 3 ? 0.025 : 0.035),
      z: p.z,
      ry: yaw + Math.PI / 2 + (random() - 0.5) * 0.4,
    });
  }
}

/** The gatehouse over the canal's head: a little timber house on two stone piers, the gate shut behind it. */
function gatehouse(parts, group, obstacles) {
  const p = canal.path.at(HEAD.middle);
  const level = canal.level(0);
  const frame = framer({ x: p.x, z: p.z, rotation: Math.atan2(p.dx, p.dz) }, level);
  const { at } = frame;
  const deep = HEAD.to - HEAD.from;
  for (const side of [-1, 1]) parts.box(0.8, 2, deep, GRANITE[side > 0 ? 1 : 3], at(side * 1.95, -0.4, 0));
  // The floor over the water, the walls of boards, and a roof of shingles over all.
  parts.box(4.9, 0.18, deep, TIMBER, at(0, 0.69, 0));
  const [w, d, h] = [4.6, deep - 0.3, 2.1];
  for (const side of [-1, 1]) {
    parts.box(0.14, h, d, WEATHERED, at(side * (w / 2 - 0.07), 0.78 + h / 2, 0));
    parts.box(w, h, 0.14, WEATHERED, at(0, 0.78 + h / 2, side * (d / 2 - 0.07)));
  }
  for (const x of [-w / 2, w / 2])
    for (const z of [-d / 2, d / 2]) parts.box(0.22, h + 0.1, 0.22, TIMBER, at(x, 0.78 + h / 2, z));
  // A door on the side the towpath is, and a small window on the other.
  parts.box(0.06, 1.7, 0.9, '#5a4431', at(w / 2 + 0.02, 0.78 + 0.85, 0.3));
  parts.box(0.06, 0.5, 0.6, '#2e2f2c', at(-w / 2 - 0.02, 0.78 + 1.35, 0));
  const pitch = 0.62;
  const slope = (w / 2 + 0.5) / Math.cos(pitch);
  for (const side of [-1, 1]) {
    parts.box(slope, 0.14, d + 1.1, SHINGLE, {
      ...at(side * (w / 4 + 0.25), 0.78 + h + Math.tan(pitch) * (w / 4 - 0.25) + 0.07 / Math.cos(pitch), 0),
      rz: side * -pitch,
    });
  }
  const gable = new THREE.Shape();
  gable.moveTo(-w / 2, 0);
  gable.lineTo(w / 2, 0);
  gable.lineTo(0, Math.tan(pitch) * (w / 2));
  gable.lineTo(-w / 2, 0);
  for (const z of [-d / 2 + 0.07, d / 2 - 0.07]) {
    const geometry = new THREE.ExtrudeGeometry(gable, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06);
    parts.add(geometry, WEATHERED, at(0, 0.78 + h, z));
  }
  // The gate, shut on the river's side, and the curtain of shadow under the floor on the canal's.
  parts.box(3.1, 1.3, 0.16, '#6a5440', at(0, 0.05, -deep / 2 + 0.1));
  for (const x of [-1, 0, 1]) parts.box(0.08, 2.4, 0.08, '#3d3a35', at(x * 0.9, 0.9, -deep / 2 - 0.05));
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.3), SHADOW);
  const c = at(0, 0.0, deep / 2 - 0.35);
  curtain.position.set(c.x, c.y, c.z);
  curtain.rotation.y = frame.rotation;
  group.add(curtain);
  const centre = frame.local(0, 0);
  obstacles.push({ x: centre.x, z: centre.z, radius: 3.1 });
  // A stack of logs waiting on the bank, on the side away from the river.
  const random = createRandom(7161);
  const stack = canal.path.offset(HEAD.middle + 9, 6.2);
  const yaw = Math.atan2(p.dx, p.dz);
  const ground = terrainHeight(stack.x, stack.z);
  const rows = [5, 4, 3, 2];
  rows.forEach((n, row) => {
    for (let k = 0; k < n; k++) {
      const lateral = (k - (n - 1) / 2) * 0.42;
      const [cx, cz] = [stack.x + Math.cos(yaw) * lateral, stack.z - Math.sin(yaw) * lateral];
      const y = ground + 0.2 + row * 0.36;
      const half = 1.6 + (random() - 0.5) * 0.2;
      logBetween(
        parts,
        { x: cx - Math.sin(yaw) * half, y, z: cz - Math.cos(yaw) * half },
        { x: cx + Math.sin(yaw) * half, y, z: cz + Math.cos(yaw) * half },
        0.19,
        BARK[Math.floor(random() * 4)],
        CUT[Math.floor(random() * 3)],
      );
    }
  });
  obstacles.push({
    ax: stack.x - Math.sin(yaw) * 1.4,
    az: stack.z - Math.cos(yaw) * 1.4,
    bx: stack.x + Math.sin(yaw) * 1.4,
    bz: stack.z + Math.cos(yaw) * 1.4,
    radius: 1.1,
  });
}

/** A small sluice across the canal `s` metres along: two stone posts on its walls, a beam over, the gate drawn up. */
function sluice(parts, s) {
  const p = canal.path.at(s);
  const level = canal.level(s);
  const { at } = framer({ x: p.x, z: p.z, rotation: Math.atan2(p.dx, p.dz) }, level);
  for (const side of [-1, 1]) parts.box(0.8, 1.9, 0.9, GRANITE[1], at(side * WALL.off, 0.45, 0));
  parts.box(4.4, 0.24, 0.3, TIMBER, at(0, 1.52, 0));
  parts.box(3, 0.7, 0.14, '#6a5440', at(0, 0.95, 0.22));
  for (const x of [-0.8, 0.8]) parts.box(0.07, 0.6, 0.07, '#3d3a35', at(x, 1.42, 0.22));
  // The wheel it is wound up by.
  const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.07, 10);
  parts.add(wheel, '#45413b', { ...at(0, 1.98, 0.05), rx: Math.PI / 2 });
  parts.box(0.08, 0.42, 0.08, '#45413b', at(0, 1.76, 0.05));
}

/** The culvert at the pool's south end, a low arch the logs float off under. */
function culvert(parts, plain, group, obstacles) {
  const frame = framer(CULVERT, pool.level);
  archedFace(parts, plain, group, frame, { half: CULVERT.half, span: 2, spring: 0.25, top: 1.45, deep: CULVERT.deep });
  for (const [a, b] of [
    [frame.local(-CULVERT.half, 0), frame.local(CULVERT.half, 0)],
    [frame.local(-CULVERT.half, 0), frame.local(-CULVERT.half, -CULVERT.deep)],
    [frame.local(CULVERT.half, 0), frame.local(CULVERT.half, -CULVERT.deep)],
    [frame.local(-CULVERT.half, -CULVERT.deep), frame.local(CULVERT.half, -CULVERT.deep)],
  ])
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.3 });
}

/** The man on the pool's wall, and his pole, which he sweeps slowly through the water. */
function raftsman(group, obstacles) {
  const spot = poolRing(Math.PI - 0.35, 0.3);
  const toward = Math.atan2(pool.x - spot.x, pool.z + 4 - spot.z);
  const y = pool.level + WALL.top;
  const body = new PartsBuilder({ bevel: 0.05 });
  const man = {
    jacket: '#4f5b3e',
    shirt: true,
    sleeves: 'short',
    waistcoat: '#6a5a44',
    trousers: '#3b3a36',
    boots: '#2e2a26',
    hat: '#5a4a38',
    pose: POSES.pole,
  };
  const stood = { x: spot.x, y, z: spot.z, ry: toward };
  place(body, person(man).geometry(), stood);
  group.add(body.mesh());
  obstacles.push({ x: spot.x, z: spot.z, radius: 0.45 });
  // The pole, through his hands and down into the water, on a pivot at the lower hand.
  const pivot = new THREE.Group();
  const hand = inPlace(handsOfPerson(man).l, stood);
  pivot.position.set(hand.x, hand.y, hand.z);
  pivot.rotation.y = toward;
  const pole = new PartsBuilder({ bevel: 0.01 })
    .box(0.06, 0.06, 5.2, '#a08257', { z: 2.1 })
    .box(0.1, 0.1, 0.24, '#55524c', { z: 4.7 })
    .mesh();
  pole.rotation.x = 0.36;
  pivot.add(pole);
  group.add(pivot);
  return time => {
    pivot.rotation.y = toward + 0.32 * Math.sin(time * 0.42);
    pole.rotation.x = 0.36 + 0.06 * Math.sin(time * 0.42 + 1.2);
  };
}

/** Builds the canal and all on it into `group`, pushing what is solid to `obstacles`. */
export const buildForestCanal = (group, obstacles) => runToEnd(forestCanalSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* forestCanalSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.05 });
  const body = new PartsBuilder();
  const coping = new PartsBuilder({ bevel: 0.04 });
  yield* canalWalls(body, coping, obstacles, HEAD.to, PORTALS.upper);
  yield 'forestcanal';
  yield* canalWalls(body, coping, obstacles, PORTALS.lower, canal.path.length + 4);
  yield 'forestcanal';
  poolWalls(body, coping, obstacles);
  yield 'forestcanal';
  portals(parts, body, group, obstacles);
  yield 'forestcanal';
  culvert(parts, body, group, obstacles);
  weir(parts, body, obstacles);
  yield 'forestcanal';
  gatehouse(parts, group, obstacles);
  yield 'forestcanal';
  for (const s of [150, 470]) sluice(parts, s);
  for (const built of [parts, body, coping]) group.add(yield* built.meshSlices());
  yield 'forestcanal';
  const pole = raftsman(group, obstacles);

  // The floating logs, all in one instanced mesh.
  const logs = new THREE.InstancedMesh(
    logGeometry(LOG.length, LOG.radius, BARK[1], CUT[0], 7),
    vertexColorMaterial,
    LOG_COUNT,
  );
  logs.castShadow = true;
  logs.receiveShadow = true;
  logs.frustumCulled = false;
  group.add(logs);
  const dummy = new THREE.Object3D();
  let time = 0;
  const update = dt => {
    time += dt;
    canalLogs(time).forEach((log, i) => {
      dummy.position.set(log.x, log.y, log.z);
      dummy.rotation.set(0, log.yaw, 0.03 * Math.sin(time * 0.6 + i));
      dummy.scale.setScalar(log.shown ? 1 : 0);
      dummy.updateMatrix();
      logs.setMatrixAt(i, dummy.matrix);
    });
    logs.instanceMatrix.needsUpdate = true;
    pole(time);
  };
  update(0);
  return { update };
}
