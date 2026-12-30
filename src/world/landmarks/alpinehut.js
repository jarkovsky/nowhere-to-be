// The mountain hotel at the end of the road (HOTEL in alpine.js) and the small refuge out on the
// plateau (REFUGE). The hotel is an old one: a ground floor of stone, two storeys of dark logs
// above it, crossed at the corners, and a steep roof under a thick quilt of snow, with dormers in
// it, icicles along its eaves and smoke from its two chimneys. Its rows of small windows are lit
// at dusk. A balcony runs along the first floor, skis and sledges lean by the door under its porch,
// and the hut's dog lies on the step, lifting its head when a car comes near. The terrace at its
// west end is snowed in round its tables; against its east end the snowcat stands with the supply
// sledge hitched behind. The refuge is a small stone and timber hut with a bench and a woodpile.
import * as THREE from 'three';
import { damp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, bevelledBox, gableEnds, gableRoof } from '../build.js';
import { createGlowMaterial, createSmokes, GLASS, TRIM } from './footkit.js';
import { createRig, pose } from './rig.js';
import { HOTEL, REFUGE } from '../alpine.js';
import { roofOverBox } from '../roofs.js';

const STONE = '#8e8980';
const STONE_DARK = '#76716a';
const QUOIN = '#aaa498';
const LOGS = ['#5a4131', '#4e3829'];
const BEAM = '#3d2c22';
const ROOF = '#45372f';
const SNOW = '#eef4fb';
const ICE = '#d5e6f2';
const SHUTTER = '#94493a';
const IRON = '#3a3a3c';

/** A box with its edges rounded off by `cut`, as snow lies: soft, whatever the builder's own bevel. */
export function soft(parts, width, height, depth, color, transform, cut = 0.15) {
  parts.add(bevelledBox(width, height, depth, Math.min(cut, Math.min(width, height, depth) / 3)), color, transform);
}

/**
 * A small window in a wall facing along `ry` (0 its +Z), its middle at `p` on the wall's face: glass
 * that glows at dusk if it is `lit`, a pale frame, a sill and, if given, a pair of shutters.
 */
function pane(parts, glow, p, ry, { width = 0.8, height = 1.05, lit = true, shutters = SHUTTER, frame = TRIM } = {}) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const at = (side, out, up = 0) => ({ x: p.x + cos * side + sin * out, y: p.y + up, z: p.z - sin * side + cos * out });
  (lit ? glow : parts).box(width, height, 0.04, lit ? '#ffffff' : GLASS, { ...at(0, 0.03), ry });
  parts.box(width + 0.2, height + 0.2, 0.03, frame, { ...at(0, 0.005), ry });
  parts.box(0.04, height, 0.02, frame, { ...at(0, 0.06), ry });
  parts.box(width + 0.34, 0.09, 0.18, frame, { ...at(0, 0.08, -height / 2 - 0.12), ry });
  if (shutters) {
    for (const side of [-1, 1])
      parts.box(0.36, height + 0.08, 0.05, shutters, { ...at(side * (width / 2 + 0.3), 0.03), ry });
  }
}

/** A lantern on a bracket out from a wall facing along `ry`, its glass glowing at dusk. */
function lantern(parts, glow, p, ry) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const out = d => ({ x: p.x + sin * d, y: p.y, z: p.z + cos * d });
  parts.box(0.06, 0.06, 0.32, IRON, { ...out(0.16), y: p.y + 0.28, ry });
  parts.box(0.26, 0.05, 0.26, IRON, { ...out(0.34), y: p.y + 0.2, ry });
  parts.box(0.22, 0.04, 0.22, IRON, { ...out(0.34), y: p.y - 0.2, ry });
  glow.box(0.18, 0.34, 0.18, '#ffffff', { ...out(0.34), ry });
}

/**
 * A steep roof over a box `length` along X and `depth` along Z whose walls reach `eave`, its ridge
 * along X at `ridge`: dark boards under a quilt of snow `snow` thick that reaches a little past them
 * and is rounded off along the eaves. Gives back where the top of the snow lies at the eaves and how
 * steep it is, for what stands on the roof or hangs from it.
 */
export function snowyRoof(parts, { length, depth, eave, ridge, overhang, x = 0, y = 0, z = 0, snow = 0.45, ry = 0 }) {
  const turn = ry + Math.PI / 2;
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const where = (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos });
  const board = 0.18;
  parts.add(gableRoof(depth, length, eave, ridge, overhang, board), ROOF, { x, y, z, ry: turn });
  parts.add(gableEnds(depth, length, eave, ridge), LOGS[1], { x, y, z, ry: turn });
  const reach = overhang + 0.12;
  parts.add(gableRoof(depth, length, eave + board, ridge + board, reach, snow), SNOW, { x, y, z, ry: turn });
  const slope = (ridge - eave) / (depth / 2);
  const tip = eave + board - slope * reach;
  // The snow rounded over the eaves, drooping a little.
  for (const side of [-1, 1]) {
    soft(
      parts,
      length + reach * 2 + 0.1,
      snow + 0.12,
      0.5,
      SNOW,
      {
        ...where(0, side * (depth / 2 + reach - 0.12)),
        y: y + tip + snow / 2 - 0.02,
        ry,
        rx: side * Math.atan(slope) * 0.5,
      },
      0.2,
    );
  }
  return { tip, slope, reach, snowTop: tip + snow };
}

/** Icicles along an eave from `from` to `to` (world points at the lip's underside), longer and shorter. */
export function icicles(parts, from, to, count, seed) {
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const length = 0.25 + 0.6 * Math.abs(Math.sin(seed + i * 2.7));
    parts.add(new THREE.ConeGeometry(0.06, length, 4), ICE, {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t - length / 2 + 0.05,
      z: from.z + (to.z - from.z) * t,
      rx: Math.PI,
    });
  }
}

// --- The hotel ------------------------------------------------------------------------------------

/** The hotel's storeys, in its own frame: stone to `stone`, logs on up to `eave`, the ridge at `ridge`. */
export const STOREY = { stone: 3.6, eave: 9.4, ridge: 15.1, course: 0.322 };

/** The windows along a wall: across it at `along`, at `heights`; the door's places are left out. */
const ROWS = {
  front: { stone: [-9.6, -6.6, -3.6, 3.6, 6.6, 9.6], logs: [-9, -6, -3, 0, 3, 6, 9] },
  back: { stone: [-8, -4, 4, 8], logs: [-9, -6, -3, 0, 3, 6, 9] },
  end: { stone: [2.6], logs: [-2.4, 2.4] },
};

/**
 * One course of logs round a box `length` by `depth`, its middle at height `y`: every other course
 * stands out a little further, and at the corners the ends of the front and back logs stick out
 * past the ends, then those of the end logs past the front and back. `logs` are the two colours they take in turn.
 */
export function logCourse(parts, length, depth, y, k, logs = LOGS) {
  const out = k % 2 ? 0.06 : 0.1;
  const color = logs[k % 2];
  const [hx, hz] = [length / 2 + out, depth / 2 + out];
  parts.box(hx * 2, STOREY.course, hz * 2, color, { y });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      if (k % 2) parts.box(0.24, STOREY.course - 0.004, 0.3, color, { x: sx * (hx - 0.12), y, z: sz * (hz + 0.15) });
      else parts.box(0.3, STOREY.course - 0.004, 0.24, color, { x: sx * (hx + 0.15), y, z: sz * (hz - 0.12) });
    }
  }
}

// Built in slices (see core/slices.js), a few of its parts at a time.
function* buildHotelBody(parts, glow) {
  const { length: L, depth: D } = HOTEL;
  const { stone, eave, ridge, course } = STOREY;
  const [hx, hz] = [L / 2, D / 2];
  // The stone ground floor on its plinth, its corners laid with paler blocks.
  parts.box(L, stone + 1.4, D, STONE, { y: (stone - 1.4) / 2 });
  parts.box(L + 0.3, 1.9, D + 0.3, STONE_DARK, { y: -0.5 });
  for (const [cx, cz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    for (let k = 0; k * 0.42 + 0.45 < stone; k++) {
      const [long, short] = k % 2 ? [0.42, 0.7] : [0.7, 0.42];
      parts.box(long, 0.38, 0.06, QUOIN, { x: cx * (hx - long / 2 + 0.01), y: 0.66 + k * 0.42, z: cz * (hz + 0.02) });
      parts.box(0.06, 0.38, short, QUOIN, { x: cx * (hx + 0.02), y: 0.66 + k * 0.42, z: cz * (hz - short / 2 + 0.01) });
    }
  }
  // A few stones standing proud of the wall, as old walls have.
  const proud = [
    [-10.6, 1.3],
    [-7.9, 2.9],
    [-5.1, 0.9],
    [-1.9, 3.2],
    [2.2, 0.9],
    [5.1, 2.8],
    [8.1, 1.1],
    [10.4, 2.6],
  ];
  for (const [i, [px, py]] of proud.entries()) {
    for (const side of [-1, 1])
      parts.box(0.5 + (i % 3) * 0.1, 0.3, 0.05, i % 2 ? QUOIN : STONE_DARK, {
        x: px * side,
        y: py,
        z: side * (hz + 0.02),
      });
  }
  yield 'stone';
  // The logs, course on course, every other one standing out a little further, and at the corners
  // the ends of the logs of one wall and then the other, crossing.
  const beamTop = stone + 0.24;
  parts.box(L + 0.36, 0.26, D + 0.36, BEAM, { y: stone + 0.11 });
  for (let k = 0; beamTop + (k + 1) * course <= eave + 0.01; k++) {
    const y = beamTop + (k + 0.5) * course;
    logCourse(parts, L, D, y, k);
  }
  // The band where the second floor meets the first.
  parts.box(L + 0.3, 0.16, D + 0.3, BEAM, { y: 6.55 });

  yield 'logs';
  // The windows. On the logs, each is set on the outer of the two faces.
  const logFace = 0.1;
  const lit = (n, k) => (n * 7 + k * 3) % 9 !== 4;
  for (const [ry, sideways, across] of [
    [0, false, hz],
    [Math.PI, false, hz],
    [Math.PI / 2, true, hx],
    [-Math.PI / 2, true, hx],
  ]) {
    const rows = sideways ? ROWS.end : ry === 0 ? ROWS.front : ROWS.back;
    const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
    const at = (side, out, y) => ({ x: cos * side + sin * out, y, z: -sin * side + cos * out });
    rows.stone.forEach((side, k) => {
      // The west end opens on the terrace: its window is at the back, behind it.
      pane(parts, glow, at(side, across, 2.0), ry, { lit: lit(k, 1), shutters: null, frame: QUOIN, height: 1.0 });
    });
    for (const [n, y] of [5.15, 8.0].entries()) {
      rows.logs.forEach((side, k) => pane(parts, glow, at(side, across + logFace, y), ry, { lit: lit(k, n + 2) }));
    }
    if (sideways) {
      // Up in the gable, and a small one under its peak.
      pane(parts, glow, at(0, across + 0.02, 11.0), ry, { lit: true });
      pane(parts, glow, at(0, across + 0.02, 13.0), ry, { width: 0.5, height: 0.6, shutters: null, lit: ry > 0 });
      // The lanterns at the corners.
      for (const side of [-1, 1]) lantern(parts, glow, at(side * 4.2, across + logFace, 4.6), ry);
    }
    yield 'windows';
  }

  // The front door, under a porch on two posts, up a stone step.
  const door = hz;
  parts.box(1.5, 2.1, 0.1, BEAM, { y: 1.35, z: door + 0.02 });
  parts.box(1.9, 0.3, 0.14, QUOIN, { y: 2.85, z: door + 0.04 });
  for (const side of [-1, 1]) parts.box(0.26, 2.7, 0.14, QUOIN, { x: side * 0.88, y: 1.5, z: door + 0.04 });
  glow.box(1.2, 0.26, 0.04, '#ffffff', { y: 2.55, z: door + 0.09 });
  parts.box(3.8, 0.3, 1.75, STONE_DARK, { y: 0.15, z: door + 0.875 });
  for (const side of [-1, 1]) {
    parts.box(0.22, 2.62, 0.22, BEAM, { x: side * 1.8, y: 1.61, z: door + 1.55 });
    lantern(parts, glow, { x: side * 1.15, y: 2.1, z: door + 0.04 }, 0);
  }
  snowyRoof(parts, {
    length: 2.2,
    depth: 3.9,
    eave: 2.85,
    ridge: 3.55,
    overhang: 0.25,
    z: door + 1.0,
    ry: Math.PI / 2,
    snow: 0.3,
  });

  // The west door, onto the terrace.
  parts.box(0.1, 2.2, 1.3, BEAM, { x: hx + 0.02, y: 1.82, z: 2.0 });
  for (const side of [-1, 1]) parts.box(0.14, 2.4, 0.24, QUOIN, { x: hx + 0.04, y: 1.82, z: 2.0 + side * 0.76 });
  parts.box(0.14, 0.26, 1.76, QUOIN, { x: hx + 0.04, y: 3.05, z: 2.0 });

  // The balcony along the first floor, either side of the porch, its rail capped with snow.
  const floor = beamTop + 0.12;
  for (const side of [-1, 1]) {
    const [from, to] = [2.3 * side, 8.6 * side];
    const [x0, x1] = [Math.min(from, to), Math.max(from, to)];
    const mid = (x0 + x1) / 2;
    const span = x1 - x0;
    const front = hz + logFace + 1.1;
    parts.box(span, 0.16, 1.15, BEAM, { x: mid, y: floor, z: hz + logFace + 0.55 });
    soft(parts, span - 0.1, 0.12, 0.9, SNOW, { x: mid, y: floor + 0.12, z: hz + logFace + 0.6 }, 0.05);
    for (let bx = x0 + 0.05; bx <= x1 - 0.04; bx += 0.35) {
      parts.box(0.09, 0.9, 0.05, LOGS[0], { x: bx, y: floor + 0.53, z: front });
    }
    for (const end of [x0, x1]) {
      for (let bz = hz + logFace + 0.35; bz < front; bz += 0.35)
        parts.box(0.05, 0.9, 0.09, LOGS[0], { x: end, y: floor + 0.53, z: bz });
      parts.box(0.1, 0.1, 1.1, BEAM, { x: end, y: floor + 1.02, z: hz + logFace + 0.55 });
    }
    parts.box(span + 0.1, 0.1, 0.12, BEAM, { x: mid, y: floor + 1.02, z: front });
    soft(parts, span + 0.08, 0.12, 0.18, SNOW, { x: mid, y: floor + 1.12, z: front }, 0.05);
    for (let bx = x0 + 0.3; bx < x1; bx += 2.1) {
      parts.beam({ x: bx, y: floor - 0.85, z: hz + logFace }, { x: bx, y: floor - 0.08, z: front - 0.1 }, 0.14, BEAM);
    }
  }

  yield 'balcony';
  // The roof, with three dormers in each slope and two chimneys through its ridge.
  const roof = snowyRoof(parts, { length: L, depth: D, eave, ridge, overhang: 1.0, snow: 0.5 });
  const rise = (ridge - eave) / hz;
  for (const side of [-1, 1]) {
    for (const dx of [-6.2, 0, 6.2]) {
      const face = side * 3.3;
      const [low, high] = [eave + (hz - 3.3) * rise - 0.6, eave + (hz - 3.3) * rise + 2.0];
      parts.box(1.8, high - low, 2.3, LOGS[0], { x: dx, y: (low + high) / 2, z: side * 2.15 });
      yield 'balcony';
      pane(parts, glow, { x: dx, y: high - 0.7, z: face }, side > 0 ? 0 : Math.PI, {
        width: 0.7,
        height: 0.8,
        shutters: null,
        lit: (dx + side) % 4 !== 1,
      });
      snowyRoof(parts, {
        length: 2.2,
        depth: 1.8,
        eave: high,
        ridge: high + 0.75,
        overhang: 0.2,
        x: dx,
        z: side * 2.2,
        ry: Math.PI / 2,
        snow: 0.28,
      });
    }
  }
  for (const [cx, top] of [
    [-4.4, 17.0],
    [5.9, 16.7],
  ]) {
    parts.box(1.0, top - 12.5, 1.0, STONE, { x: cx, y: (top + 12.5) / 2, z: 0.3 });
    parts.box(1.25, 0.14, 1.25, STONE_DARK, { x: cx, y: top + 0.07, z: 0.3 });
    for (const [ox, oz] of [
      [-0.42, -0.42],
      [0.42, -0.42],
      [-0.42, 0.42],
      [0.42, 0.42],
    ])
      parts.box(0.18, 0.3, 0.18, STONE_DARK, { x: cx + ox, y: top + 0.29, z: 0.3 + oz });
    parts.box(1.2, 0.12, 1.2, STONE_DARK, { x: cx, y: top + 0.5, z: 0.3 });
    soft(parts, 1.15, 0.22, 1.15, SNOW, { x: cx, y: top + 0.66, z: 0.3 }, 0.08);
  }
  // Icicles along both eaves, under the snow's lip.
  for (const side of [-1, 1]) {
    const y = roof.tip - 0.08;
    const z = side * (hz + roof.reach - 0.2);
    icicles(parts, { x: -hx - 0.6, y, z }, { x: hx + 0.6, y, z }, 26, side * 1.7);
  }
  return {
    chimneys: [
      { x: -4.4, y: 17.75, z: 0.3 },
      { x: 5.9, y: 17.45, z: 0.3 },
    ],
  };
}

/** The skis and sledges leaning by the door, either side of the porch. */
function buildGear(parts) {
  const wall = HOTEL.depth / 2;
  const skis = ['#c4402f', '#2f6aa8', '#e0b23a', '#3f8a5a', '#c4402f', '#7a4aa0'];
  skis.forEach((color, i) => {
    const x = 2.05 + i * 0.2;
    for (const k of [0, 1]) {
      const lean = 0.2 + (i % 2) * 0.05;
      parts.box(0.07, 1.75, 0.025, color, {
        x: x + k * 0.08,
        y: 0.86,
        z: wall + 0.42 - Math.sin(lean) * 0.86,
        rx: -lean,
      });
    }
  });
  // Two sledges stood on end against the wall, wooden slats on red runners.
  for (const [i, x] of [-2.25, -2.95].entries()) {
    const lean = 0.18 + i * 0.05;
    const tilt = { rx: -lean };
    const z = d => wall + 0.36 - Math.sin(lean) * d;
    for (const side of [-1, 1])
      parts.box(0.05, 1.05, 0.05, '#a8382c', { x: x + side * 0.2, y: 0.52, z: z(0.52), ...tilt });
    for (let k = 0; k < 4; k++)
      parts.box(0.46, 0.08, 0.025, '#b48a5a', { x, y: 0.3 + k * 0.2, z: z(0.3 + k * 0.2) + 0.04, ...tilt });
  }
  // A shovel and a broom by the porch posts.
  parts.box(0.05, 1.3, 0.05, '#8a6540', { x: 1.85, y: 0.95, z: wall + 1.55, rx: 0.1 });
  parts.box(0.3, 0.38, 0.04, IRON, { x: 1.85, y: 0.5, z: wall + 1.6, rx: 0.1 });
}

/** The terrace at the west end: a stone platform snowed in round its tables and benches, and a rail. */
function buildTerrace(parts) {
  const { x0, x1, z0, z1, height } = HOTEL.terrace;
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const [w, d] = [x1 - x0, z1 - z0];
  parts.box(w, height + 1.2, d, STONE_DARK, { x: mx, y: (height - 1.2) / 2, z: mz });
  soft(parts, w + 0.1, 0.32, d + 0.1, SNOW, { x: mx, y: height + 0.12, z: mz }, 0.14);
  const top = height + 0.28;
  // The rail round its three open sides.
  const rail = [
    [x0 + 0.15, z1 - 0.1, x1 - 0.1, z1 - 0.1],
    [x1 - 0.1, z1 - 0.1, x1 - 0.1, z0 + 0.1],
    [x1 - 0.1, z0 + 0.1, x0 + 0.15, z0 + 0.1],
  ];
  for (const [ax, az, bx, bz] of rail) {
    const length = Math.hypot(bx - ax, bz - az);
    const n = Math.round(length / 1.4);
    for (let k = 0; k <= n; k++) {
      const [px, pz] = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
      parts.box(0.14, 0.95, 0.14, LOGS[0], { x: px, y: top + 0.42, z: pz });
      soft(parts, 0.2, 0.12, 0.2, SNOW, { x: px, y: top + 0.93, z: pz }, 0.05);
    }
    parts.beam({ x: ax, y: top + 0.82, z: az }, { x: bx, y: top + 0.82, z: bz }, 0.1, LOGS[1]);
    soft(
      parts,
      0.16,
      0.1,
      length,
      SNOW,
      { x: (ax + bx) / 2, y: top + 0.91, z: (az + bz) / 2, ry: Math.atan2(bx - ax, bz - az) },
      0.04,
    );
  }
  // Tables, their tops heaped with snow, and benches drifted up to the seat.
  for (const [tx, tz, turn] of [
    [13.6, 3.8, 0],
    [17.0, 3.6, 0.1],
    [15.6, 0.7, -0.05],
  ]) {
    parts.box(0.12, 0.7, 0.12, LOGS[1], { x: tx, y: top + 0.3, z: tz });
    parts.box(1.1, 0.07, 0.8, LOGS[0], { x: tx, y: top + 0.68, z: tz, ry: turn });
    soft(parts, 1.0, 0.2, 0.72, SNOW, { x: tx, y: top + 0.8, z: tz, ry: turn }, 0.08);
    for (const side of [-1, 1]) {
      const [sx, sz] = [tx + Math.sin(turn) * side * 0.75, tz + Math.cos(turn) * side * 0.75];
      parts.box(1.1, 0.06, 0.3, LOGS[0], { x: sx, y: top + 0.4, z: sz, ry: turn });
      soft(parts, 1.0, 0.14, 0.28, SNOW, { x: sx, y: top + 0.48, z: sz, ry: turn }, 0.06);
      soft(parts, 1.2, 0.45, 0.5, SNOW, { x: sx, y: top + 0.16, z: sz, ry: turn }, 0.12);
    }
  }
  // A sunshade, furled for the winter, in the middle table.
  parts.box(0.06, 1.7, 0.06, '#d8d0c0', { x: 13.6, y: top + 1.2, z: 3.8 });
  parts.add(new THREE.ConeGeometry(0.16, 1.1, 6), '#b8473a', { x: 13.6, y: top + 1.7, z: 3.8, rx: Math.PI });
}

/** The snowcat against the east end, facing out over the yard, and the supply sledge hitched behind it. */
function buildSnowcat(parts, glow) {
  const { lx, lz } = HOTEL.snowcat;
  const RED = '#c2412f';
  const TRACK = '#2e2e30';
  // Its tracks, either side, with their cleats.
  for (const side of [-1, 1]) {
    const x = lx + side * 1.0;
    parts.box(0.55, 0.75, 3.4, TRACK, { x, y: 0.4, z: lz });
    for (let k = 0; k < 9; k++) parts.box(0.6, 0.06, 0.12, '#55565a', { x, y: 0.79, z: lz - 1.55 + k * 0.39 });
    for (const end of [-1, 1]) {
      parts.add(new THREE.CylinderGeometry(0.36, 0.36, 0.57, 8), '#5f6064', {
        x,
        y: 0.4,
        z: lz + end * 1.55,
        rz: Math.PI / 2,
      });
    }
  }
  // Its body and cab.
  parts.box(1.5, 0.6, 3.3, RED, { x: lx, y: 0.95, z: lz });
  parts.box(1.9, 0.12, 3.2, '#9a3326', { x: lx, y: 1.3, z: lz });
  parts.box(1.6, 1.0, 1.6, RED, { x: lx, y: 1.86, z: lz + 0.35 });
  parts.box(1.66, 0.55, 1.7, GLASS, { x: lx, y: 2.0, z: lz + 0.35 });
  parts.box(1.5, 0.08, 1.5, '#9a3326', { x: lx, y: 2.4, z: lz + 0.35 });
  soft(parts, 1.4, 0.16, 1.4, SNOW, { x: lx, y: 2.51, z: lz + 0.35 }, 0.06);
  glow.box(0.2, 0.12, 0.05, '#ffffff', { x: lx - 0.55, y: 1.15, z: lz + 1.66 });
  glow.box(0.2, 0.12, 0.05, '#ffffff', { x: lx + 0.55, y: 1.15, z: lz + 1.66 });
  parts.box(0.12, 0.12, 0.12, '#e0a020', { x: lx, y: 2.65, z: lz + 0.6 });
  // The blade in front, raised, and the comb behind.
  parts.box(2.5, 0.7, 0.12, '#c9ccd0', { x: lx, y: 0.75, z: lz + 2.05, rx: -0.15 });
  for (const side of [-1, 1])
    parts.beam({ x: lx + side * 0.6, y: 0.75, z: lz + 1.95 }, { x: lx + side * 0.6, y: 0.9, z: lz + 1.5 }, 0.1, IRON);
  parts.box(2.2, 0.3, 0.5, '#5f6064', { x: lx, y: 0.45, z: lz - 1.95 });
  // The sledge: a deck on runners, crates and a sack under a tarpaulin, and the bar to the snowcat.
  const s = HOTEL.sledge;
  for (const side of [-1, 1]) {
    parts.box(0.08, 0.1, 2.5, '#5a5c60', { x: s.lx + side * 0.6, y: 0.08, z: s.lz });
    parts.box(0.08, 0.1, 0.4, '#5a5c60', { x: s.lx + side * 0.6, y: 0.2, z: s.lz + 1.3, rx: -0.6 });
    for (const end of [-0.9, 0.9])
      parts.box(0.08, 0.26, 0.08, '#5a5c60', { x: s.lx + side * 0.6, y: 0.25, z: s.lz + end });
  }
  parts.box(1.4, 0.08, 2.4, '#8a6540', { x: s.lx, y: 0.4, z: s.lz });
  parts.box(0.7, 0.5, 0.6, '#a07a4a', { x: s.lx - 0.3, y: 0.69, z: s.lz - 0.6 });
  parts.box(0.6, 0.4, 0.5, '#a07a4a', { x: s.lx + 0.35, y: 0.64, z: s.lz - 0.55 });
  parts.box(1.2, 0.55, 0.9, '#4f6b4a', { x: s.lx, y: 0.71, z: s.lz + 0.55 });
  soft(parts, 1.1, 0.12, 0.8, SNOW, { x: s.lx, y: 1.03, z: s.lz + 0.55 }, 0.05);
  parts.beam({ x: s.lx, y: 0.4, z: s.lz + 1.2 }, { x: lx, y: 0.45, z: lz - 2.2 }, 0.08, IRON);
}

/** The dog: a big mountain dog lying on the step, its head on its paws, in two parts for its head to lift. */
function dogGeometries() {
  const BROWN = '#8a4f2a';
  const WHITE = '#efe6d8';
  const body = new PartsBuilder({ bevel: 0.06 })
    .box(0.5, 0.34, 0.95, BROWN, { y: 0.17 })
    .box(0.36, 0.2, 0.5, WHITE, { y: 0.1, z: 0.3 })
    .box(0.13, 0.1, 0.42, WHITE, { x: -0.13, y: 0.05, z: 0.6 })
    .box(0.13, 0.1, 0.42, WHITE, { x: 0.13, y: 0.05, z: 0.6 })
    .box(0.18, 0.16, 0.36, BROWN, { x: 0.27, y: 0.08, z: -0.25 })
    .box(0.12, 0.1, 0.5, BROWN, { x: -0.12, y: 0.06, z: -0.68, ry: 0.5 })
    .geometry();
  const head = new PartsBuilder({ bevel: 0.05 })
    .box(0.34, 0.3, 0.32, BROWN, { y: 0.06, z: 0.06 })
    .box(0.2, 0.15, 0.2, WHITE, { y: -0.02, z: 0.28 })
    .box(0.08, 0.06, 0.06, '#2a2220', { y: 0.04, z: 0.39 })
    .box(0.08, 0.2, 0.12, '#5a3420', { x: -0.19, y: 0.02, z: 0.02 })
    .box(0.08, 0.2, 0.12, '#5a3420', { x: 0.19, y: 0.02, z: 0.02 })
    .box(0.06, 0.12, 0.2, WHITE, { y: 0.2, z: 0.12 })
    .geometry();
  return [body, head];
}

/** The hotel at the end of the road. */
export const buildAlpineHut = (group, obstacles) => runToEnd(alpineHutSlices(group, obstacles));

/** Builds the hotel as buildAlpineHut does, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* alpineHutSlices(group, obstacles) {
  const y0 = terrainHeight(HOTEL.x, HOTEL.z);
  const parts = new PartsBuilder({ bevel: 0.04 });
  const glow = new PartsBuilder();
  const { chimneys } = yield* buildHotelBody(parts, glow);
  yield 'body';
  buildGear(parts);
  buildTerrace(parts);
  buildSnowcat(parts, glow);
  yield 'gear';
  const place = mesh => {
    mesh.position.set(HOTEL.x, y0, HOTEL.z);
    mesh.rotation.y = HOTEL.rotation;
    mesh.name = 'mountain-hotel';
    group.add(mesh);
    return mesh;
  };
  place(parts.mesh());
  yield 'gear';
  const lit = createGlowMaterial();
  place(glow.mesh({ material: lit, castShadow: false }));
  const smoke = createSmokes(
    group,
    chimneys.map(c => ({ ...HOTEL.at(c.x, c.z), y: y0 + c.y })),
    { puffs: 6, rate: 0.07, rise: 10, size: 0.55 },
  );

  // The dog, in a rig of its own: asleep, and its head lifted to look when a car comes within 14 m.
  const dogAt = HOTEL.at(HOTEL.dog.lx, HOTEL.dog.lz);
  const dogY = y0 + 0.3;
  const facing = HOTEL.rotation - 0.25;
  const rig = createRig(dogGeometries(), { reach: { x: dogAt.x, y: dogY + 0.5, z: dogAt.z, radius: 2 } });
  rig.mesh.name = 'mountain-hotel-dog';
  group.add(rig.mesh);
  const nose = { x: dogAt.x + Math.sin(facing) * 0.48, z: dogAt.z + Math.cos(facing) * 0.48 };
  let lift = 0;
  let time = 0;
  const pose3 = new THREE.Matrix4();
  function placeDog(dt, near) {
    lift = damp(lift, near ? 1 : 0, 2.4, dt);
    rig.set(0, pose({ x: dogAt.x, y: dogY + Math.sin(time * 1.5) * 0.008, z: dogAt.z, ry: facing }, pose3));
    rig.set(
      1,
      pose({
        x: nose.x,
        y: dogY + 0.22 + lift * 0.18,
        z: nose.z,
        ry: facing + lift * Math.sin(time * 0.6) * 0.35,
        rx: 0.35 * (1 - lift),
      }),
    );
    rig.flush();
  }
  placeDog(0, false);
  rig.settle();

  const [hx, hz] = [HOTEL.length / 2, HOTEL.depth / 2];
  const box = (lx0, lx1, lz0, lz1) => ({
    ...HOTEL.at((lx0 + lx1) / 2, (lz0 + lz1) / 2),
    halfX: (lx1 - lx0) / 2,
    halfZ: (lz1 - lz0) / 2,
    rotation: HOTEL.rotation,
    radius: 0,
  });
  const { x0, x1, z0, z1 } = HOTEL.terrace;
  obstacles.push(
    box(-hx - 0.3, hx + 0.3, -hz - 0.3, hz + 0.3),
    // The porch, with the skis and sledges either side of it.
    box(-3.4, 3.4, hz + 0.3, hz + 1.8),
    box(x0 + 0.3, x1 + 0.1, z0, z1 + 0.1),
    // The snowcat and its sledge, close against the east end.
    box(-hx - 3.4, -hx - 0.35, HOTEL.sledge.lz - 1.35, HOTEL.snowcat.lz + 2.3),
  );

  // The porch over the front door, which keeps the snow off the step: its eaves along its sides,
  // its ridge running out from the wall.
  const porch = roofOverBox({
    ...HOTEL.at(0, hz + 1.0),
    halfX: 2.2,
    halfZ: 1.35,
    rotation: HOTEL.rotation,
    floor: y0,
    height: lx => y0 + 2.85 + 0.7 * Math.max(0, 1 - Math.abs(lx) / 1.95),
  });

  return {
    /** The porch, as a roof that keeps off the snow (see world/roofs.js). */
    shelters: [porch],
    update(dt, night, player) {
      time += dt;
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.4;
      smoke.update(time);
      const near = player ? Math.hypot(player.x - dogAt.x, player.z - dogAt.z) < 14 : false;
      placeDog(dt, near);
    },
  };
}

// --- The refuge -----------------------------------------------------------------------------------

/** Builds it all at once (see refugeSlices). */
export const buildRefuge = (group, obstacles) => runToEnd(refugeSlices(group, obstacles));

/**
 * The small hut on the plateau.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* refugeSlices(group, obstacles) {
  const { width: W, depth: D } = REFUGE;
  const [hw, hd] = [W / 2, D / 2];
  // Level with the ground under its middle on average, the plinth reaching down to the rest.
  const corners = [
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
  ].map(([lx, lz]) => {
    const p = REFUGE.at(lx, lz);
    return terrainHeight(p.x, p.z);
  });
  const y0 = corners.reduce((sum, h) => sum + h, 0) / corners.length;
  const parts = new PartsBuilder({ bevel: 0.04 });
  const glow = new PartsBuilder();
  const [stone, eave, ridge] = [2.5, 3.5, 6.4];
  parts.box(W, stone + 2, D, STONE, { y: (stone - 2) / 2 });
  parts.box(W + 0.24, 2.2, D + 0.24, STONE_DARK, { y: -0.9 });
  parts.box(W + 0.3, 0.2, D + 0.3, BEAM, { y: stone + 0.1 });
  for (let k = 0; stone + 0.2 + (k + 1) * STOREY.course <= eave + 0.01; k++) {
    logCourse(parts, W, D, stone + 0.2 + (k + 0.5) * STOREY.course, k);
  }
  yield 'walls';
  const roof = snowyRoof(parts, { length: D, depth: W, eave, ridge, overhang: 0.7, snow: 0.45, ry: Math.PI / 2 });
  yield 'roof';
  // The door and a window in front, a window at each side, a little one up in the gable.
  parts.box(1.0, 2.0, 0.1, BEAM, { x: -1.2, y: 1.0, z: hd + 0.02 });
  for (const side of [-1, 1]) parts.box(0.18, 2.2, 0.12, QUOIN, { x: -1.2 + side * 0.58, y: 1.05, z: hd + 0.04 });
  parts.box(1.34, 0.2, 0.12, QUOIN, { x: -1.2, y: 2.2, z: hd + 0.04 });
  pane(parts, glow, { x: 1.4, y: 1.5, z: hd }, 0, { frame: QUOIN });
  pane(parts, glow, { x: hw, y: 1.5, z: 0.6 }, Math.PI / 2, { frame: QUOIN, lit: false });
  pane(parts, glow, { x: -hw, y: 1.5, z: -0.4 }, -Math.PI / 2, { frame: QUOIN });
  pane(parts, glow, { x: 0, y: 4.6, z: hd + 0.005 }, 0, { width: 0.6, height: 0.7, shutters: null });
  lantern(parts, glow, { x: -0.3, y: 2.0, z: hd }, 0);
  yield 'front';
  // The bench beside the door, the woodpile along the west side, skis against the wall.
  parts.box(1.6, 0.08, 0.4, LOGS[0], { x: 1.4, y: 0.45, z: hd + 0.32 });
  for (const side of [-1, 1]) parts.box(0.1, 0.45, 0.32, LOGS[1], { x: 1.4 + side * 0.68, y: 0.22, z: hd + 0.32 });
  soft(parts, 1.5, 0.1, 0.36, SNOW, { x: 1.4, y: 0.53, z: hd + 0.32 }, 0.04);
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 7; k++) {
      const z = -hd + 0.45 + k * 0.62 + (row % 2) * 0.2;
      if (z > hd - 0.3) continue;
      parts.add(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 6), k % 3 ? '#9a7048' : '#b48a5a', {
        x: -hw - 0.32,
        y: 0.15 + row * 0.25,
        z,
        rz: Math.PI / 2,
      });
    }
  }
  soft(parts, 0.7, 0.16, D - 0.5, SNOW, { x: -hw - 0.32, y: 1.12, z: 0 }, 0.07);
  for (const [i, color] of ['#2f6aa8', '#c4402f'].entries()) {
    for (const k of [0, 1])
      parts.box(0.07, 1.7, 0.025, color, { x: 2.75 + i * 0.22 + k * 0.08, y: 0.84, z: hd + 0.2, rx: -0.2 });
  }
  yield 'logs';
  // The chimney at the back of the ridge.
  const chimneyTop = ridge + 1.3;
  parts.box(0.7, 3, 0.7, STONE, { x: 1.3, y: chimneyTop - 1.5, z: -0.5 });
  parts.box(0.86, 0.12, 0.86, STONE_DARK, { x: 1.3, y: chimneyTop + 0.06, z: -0.5 });
  for (const side of [-1, 1]) {
    const x = side * (hw + roof.reach - 0.2);
    icicles(parts, { x, y: roof.tip - 0.08, z: -hd - 0.5 }, { x, y: roof.tip - 0.08, z: hd + 0.5 }, 8, side * 0.4);
  }

  const place = mesh => {
    mesh.position.set(REFUGE.x, y0, REFUGE.z);
    mesh.rotation.y = REFUGE.rotation;
    mesh.name = 'mountain-refuge';
    group.add(mesh);
  };
  yield 'chimney';
  place(parts.mesh());
  const lit = createGlowMaterial();
  place(glow.mesh({ material: lit, castShadow: false }));
  const top = REFUGE.at(1.3, -0.5);
  const smoke = createSmokes(group, [{ ...top, y: y0 + chimneyTop + 0.3 }], {
    puffs: 5,
    rate: 0.08,
    rise: 8,
    size: 0.45,
  });
  obstacles.push({
    x: REFUGE.x,
    z: REFUGE.z,
    halfX: hw + 0.75,
    halfZ: hd + 0.55,
    rotation: REFUGE.rotation,
    radius: 0,
  });
  let time = 0;
  return {
    update(dt, night) {
      time += dt;
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.4;
      smoke.update(time);
    },
  };
}
