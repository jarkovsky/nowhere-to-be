// Timber and cord as they are where the weather has been at them: anything long and round or squared,
// bent or straight, drawn as one skin along its length (a driftwood trunk, a ship's rib, a post, a
// rope); decks of single boards; and walls of boards that lap one over the next. All of it is made as
// geometry with normals and a shade of its own, so it is lit softly, and goes into a PartsBuilder
// with no colour given.
import * as THREE from 'three';
import { valueNoise } from '../../core/math.js';
import { softenShape } from '../sandstone.js';
import { Faces, toned } from './house.js';

const xyz = p => (Array.isArray(p) ? p : [p.x, p.y, p.z]);
const tone = new THREE.Color();
const other = new THREE.Color();

/** Triangles with a colour at every corner, softened over edges that turn by less than `crease` degrees, for a PartsBuilder. */
export function softSkin(positions, colors, crease = 50) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const soft = softenShape(geometry, crease);
  soft.userData.shade = new Float32Array(soft.attributes.position.count).fill(1);
  return soft;
}

/**
 * A skin along `points`, each { x, y, z } or [x, y, z]. `radius` is how thick it is: a number, a
 * list of one for each point, or for something flat a function giving [across, up] for a point's number.
 * With 4 `sides` it is squared timber, with 3 a cord. Its colour is patched a little darker and
 * lighter along the grain by `worn`, and its two cut ends are in `end`.
 */
export function sweep(
  points,
  { radius = 0.1, sides = 7, color = '#8a7558', end = color, worn = 0.14, seed = 1, crease = 62, up = [0, 1, 0] } = {},
) {
  const at = points.map(p => new THREE.Vector3(...xyz(p)));
  const size = i => {
    const r = typeof radius === 'function' ? radius(i) : Array.isArray(radius) ? radius[i] : radius;
    return Array.isArray(r) ? r : [r, r];
  };
  const along = new THREE.Vector3();
  const side = new THREE.Vector3();
  const over = new THREE.Vector3(...up);
  const rings = at.map((p, i) => {
    along
      .copy(at[Math.min(i + 1, at.length - 1)])
      .sub(at[Math.max(i - 1, 0)])
      .normalize();
    // Carried on from one point to the next, so the skin never twists.
    if (Math.abs(along.dot(over)) > 0.98) over.set(along.y, along.z, along.x);
    side.crossVectors(over, along).normalize();
    over.crossVectors(along, side).normalize();
    const [wide, high] = size(i);
    return Array.from({ length: sides }, (_, k) => {
      const turn = ((k + 0.5) / sides) * Math.PI * 2;
      const reach = sides === 4 ? Math.SQRT2 : 1;
      return p
        .clone()
        .addScaledVector(side, Math.cos(turn) * wide * reach)
        .addScaledVector(over, Math.sin(turn) * high * reach);
    });
  });
  const positions = [];
  const colors = [];
  tone.set(color);
  const push = (p, base, i, k) => {
    positions.push(p.x, p.y, p.z);
    const grain = 1 - worn + 2 * worn * valueNoise(k * 1.7 + seed * 3.3, i * 0.9 + seed, 7601);
    colors.push(base.r * grain, base.g * grain, base.b * grain);
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < sides; k++) {
      const m = (k + 1) % sides;
      for (const [r, j] of [
        [i, k],
        [i, m],
        [i + 1, k],
        [i + 1, k],
        [i, m],
        [i + 1, m],
      ])
        push(rings[r][j], tone, r, j);
    }
  }
  other.set(end);
  for (const [i, turned] of [
    [0, true],
    [rings.length - 1, false],
  ]) {
    for (let k = 1; k + 1 < sides; k++) {
      const [b, c] = turned ? [k + 1, k] : [k, k + 1];
      for (const j of [0, b, c]) push(rings[i][j], other, i, 0);
    }
  }
  return softSkin(positions, colors, crease);
}

/** A cord or a cable from `a` to `b`, hanging `sag` metres in the middle. */
export function cord(a, b, { sag = 0, thick = 0.014, color = '#e6dcc2' } = {}) {
  const [from, to] = [xyz(a), xyz(b)];
  const steps = sag > 0.02 ? 5 : 1;
  const points = Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps;
    return [0, 1, 2].map(axis => from[axis] + (to[axis] - from[axis]) * t - (axis === 1 ? sag * 4 * t * (1 - t) : 0));
  });
  return sweep(points, { radius: thick, sides: 3, color, worn: 0 });
}

/** A number from 0 to 1 for a board's number, always the same. */
const chance = (k, salt) => {
  const v = Math.sin(k * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * A deck of single boards from (x0, z0) to (x1, z1) at the height `y` of their tops, laid across Z
 * or, `along` Z, across X: each of its own tone and length, a finger's width apart, over the
 * dark of what is under it. In the frame it is put in.
 */
export function deckBoards(
  [x0, z0],
  [x1, z1],
  y,
  { along = false, pitch = 0.22, thick = 0.05, color = '#b09674', gap = 0.02, seed = 1, uneven = 0.04 } = {},
) {
  const faces = new Faces();
  const [from, to] = along ? [x0, x1] : [z0, z1];
  const count = Math.max(1, Math.round((to - from) / pitch));
  const wide = (to - from) / count;
  for (let k = 0; k < count; k++) {
    const [a, b] = [from + k * wide + gap / 2, from + (k + 1) * wide - gap / 2];
    const board = toned(color, 0.86 + 0.26 * chance(k, seed));
    const [head, tail] = [uneven * chance(k, seed + 1), uneven * chance(k, seed + 2)];
    const up = y - 0.012 * chance(k, seed + 3);
    const [low, high] = along
      ? [
          [a, up - thick, z0 + head],
          [b, up, z1 - tail],
        ]
      : [
          [x0 + head, up - thick, a],
          [x1 - tail, up, b],
        ];
    faces.box(low, high, board, { shade: h => (h < up - 0.01 ? 0.7 : 1) });
  }
  return faces.geometry();
}

/**
 * The boards of one wall, to be put on it as a window is (see wallsOf in house.js): `width` long, from
 * `base` up to `eave`, each lapping over the one below so that its edge stands out and casts a
 * shade, and on up a gable to `ridge` if that is given. They stop at `gaps`, each [from, to, low, high]
 * along the wall, for the doors and the windows.
 */
export function lappedBoards(
  width,
  base,
  eave,
  { ridge = eave, pitch = 0.2, out = 0.028, color = '#8b6a4a', gaps = [], seed = 1, fade = 0.12, dim = true } = {},
) {
  const faces = new Faces();
  const rows = Math.max(1, Math.round((ridge - base) / pitch));
  const tall = (ridge - base) / rows;
  const half = y => (width / 2) * (y <= eave || ridge === eave ? 1 : (ridge - y) / (ridge - eave));
  for (let n = 0; n < rows; n++) {
    const [y0, y1] = [base + n * tall, base + (n + 1) * tall];
    // Under the eaves and down by the ground the wall is in the shade.
    const shade = !dim
      ? 1
      : 0.8 + 0.2 * Math.min(1, (y0 - base) / 0.5) - 0.22 * Math.max(0, 1 - Math.abs(y1 - eave) / 0.5);
    const w = Math.min(half(y0), half(Math.min(y1, ridge)) + 0.02);
    if (w < 0.05) continue;
    let runs = [[-w, w]];
    for (const [from, to, low, high] of gaps) {
      if (high <= y0 + 0.02 || low >= y1 - 0.02) continue;
      runs = runs.flatMap(([a, b]) => [
        [a, Math.min(b, from)],
        [Math.max(a, to), b],
      ]);
    }
    for (const [a, b] of runs) {
      if (b - a < 0.04) continue;
      // A long wall's boards are butted where one ends, and each has weathered its own way.
      const joint = b - a > 2.6 ? a + (b - a) * (0.3 + 0.4 * chance(n, seed)) : null;
      for (const [p, q, salt] of joint === null
        ? [[a, b, 0]]
        : [
            [a, joint - 0.006, 1],
            [joint + 0.006, b, 2],
          ]) {
        const board = toned(color, 1 - fade + 2 * fade * chance(n * 3 + salt, seed + 5));
        faces.face(
          [
            [p, y0, out, shade],
            [q, y0, out, shade],
            [q, y1, 0.012, shade * 0.93],
            [p, y1, 0.012, shade * 0.93],
          ],
          [0, 0, 1],
          board,
        );
        faces.face(
          [
            [p, y0, 0],
            [q, y0, 0],
            [q, y0, out],
            [p, y0, out],
          ].map(corner => [...corner, shade * 0.5]),
          [0, -1, 0],
          board,
        );
      }
    }
  }
  return faces.geometry();
}
