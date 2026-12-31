// What people have set up out of what lay about: the round sheepfold of lava stones, with its pens like the
// slices of a cake round a yard in the middle, and the stakes that mark the way through the river, with the stout post a
// winch rope goes round.
import * as THREE from 'three';
import { createRandom, lerp, valueNoise } from '../../core/math.js';
import { Faces } from './highlands-faces.js';

const STONE = ['#5b5657', '#676162', '#4f4b4d', '#726b68', '#5f5750'].map(tone => new THREE.Color(tone));
const TURF = ['#7f8f4c', '#8c9a55', '#73843f'].map(tone => new THREE.Color(tone));
const LICHEN = new THREE.Color('#a5a08a');
const WOOD = new THREE.Color('#8b7f6c');
const GREYED = new THREE.Color('#756c5e');
const YELLOW = new THREE.Color('#e8b41f');
const IRON = new THREE.Color('#54504d');

/** How wide a wall of the fold is at its foot and its head, and how high. */
const FOOT = 0.95;
const HEAD = 0.6;
export const WALL_HIGH = 1.15;

/**
 * The walls of a sheepfold round (0, 0), each a line from one place to another: a ring of `radius` metres cut into `pens`,
 * the smaller ring of the yard of `yard` metres, and a spoke between them for every pen. Each pen has a gap `gate` metres wide into
 * the yard, and the outer ring two wide ones, facing `way` and away from it, that a car could drive in by.
 */
export function foldWalls({ radius = 15, yard = 5.5, pens = 10, gate = 1.3, way = 0, wide = 4.4 }) {
  const walls = [];
  const on = (r, a) => ({ x: Math.cos(a) * r, z: Math.sin(a) * r });
  const arc = (r, from, to) => {
    const steps = Math.max(1, Math.round(((to - from) * r) / 2.6));
    for (let k = 0; k < steps; k++)
      walls.push([on(r, lerp(from, to, k / steps)), on(r, lerp(from, to, (k + 1) / steps))]);
  };
  const each = (Math.PI * 2) / pens;
  const half = Math.floor(pens / 2);
  for (let k = 0; k < pens; k++) {
    const [a, b] = [way + (k - 0.5) * each, way + (k + 0.5) * each];
    const open = k === 0 || k === half;
    // The two pens the car would drive in by are a passage through to the yard, with nothing across them.
    if (open) {
      const gap = wide / 2 / radius;
      arc(radius, a, (a + b) / 2 - gap);
      arc(radius, (a + b) / 2 + gap, b);
    } else {
      arc(radius, a, b);
      const gap = gate / 2 / yard;
      arc(yard, a, (a + b) / 2 - gap);
      arc(yard, (a + b) / 2 + gap, b);
    }
    walls.push([on(yard, a), on(radius, a)]);
  }
  return walls;
}

/**
 * Lays dry stone walls along the lines `walls` into `faces`, on ground `ground(x, z)` high: three courses of rough stones a side, each stone
 * a low pyramid of its own, and turf along the top. A slice at a time (see core/slices.js).
 */
export function* layStoneWalls(walls, faces, { ground = () => 0, seed = 1, high = WALL_HIGH } = {}) {
  const random = createRandom(seed * 211 + 17);
  const color = new THREE.Color();
  for (const [w, [from, to]] of walls.entries()) {
    if (w % 8 === 7) yield 'fold';
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    const [dx, dz] = [(to.x - from.x) / long, (to.z - from.z) / long];
    // A little past each end, into the wall it meets.
    const [start, end] = [-0.22, long + 0.22];
    const count = Math.max(1, Math.round((end - start) / 0.86));
    const place = (s, y, out) => {
      const [x, z] = [from.x + dx * s, from.z + dz * s];
      return { x: x - dz * out, y: ground(x, z) + y, z: z + dx * out };
    };
    const levels = [-0.3, 0.38, 0.76, 1].map((t, i) => (i ? t * high : t));
    const wide = y => lerp(FOOT, HEAD, Math.max(0, y) / high) / 2;
    const crest = s => {
      const p = place(s, 0, 0);
      return (valueNoise(p.x / 2.2, p.z / 2.2, seed) - 0.5) * 0.22;
    };
    for (const side of [-1, 1]) {
      const out = new THREE.Vector3(-dz * side, 0.12, dx * side);
      for (let c = 0; c < 3; c++) {
        // Each course starts half a stone on from the one below it.
        const shift = c % 2 ? 0.5 : 0;
        const edges = [
          start,
          ...Array.from(
            { length: count - (shift ? 0 : 1) },
            (_, i) => start + ((i + 1 - shift) * (end - start)) / count,
          ),
          end,
        ];
        for (let i = 0; i < edges.length - 1; i++) {
          const [s0, s1] = [edges[i], edges[i + 1]];
          const [y0, y1] = [levels[c], levels[c + 1]];
          const lift = s => (c === 2 ? crest(s) : 0);
          const ring = [
            place(s0, y0, side * wide(y0)),
            place(s1, y0, side * wide(y0)),
            place(s1, y1 + lift(s1), side * wide(y1)),
            place(s0, y1 + lift(s0), side * wide(y1)),
          ];
          const [ms, my] = [lerp(s0, s1, 0.35 + random() * 0.3), lerp(y0, y1, 0.4 + random() * 0.3)];
          const face = place(ms, my, side * (wide(my) + 0.07 + random() * 0.11));
          color.copy(STONE[Math.floor(random() * STONE.length)]);
          if (random() < 0.2) color.lerp(LICHEN, 0.5);
          for (let e = 0; e < 4; e++)
            faces.triangle(ring[e], ring[(e + 1) % 4], face, color.clone().multiplyScalar(e === 0 ? 0.8 : 1), out);
        }
      }
    }
    // The turf on it, in humps, and a stone's face at each end.
    for (let i = 0; i < count; i++) {
      const [s0, s1] = [lerp(start, end, i / count), lerp(start, end, (i + 1) / count)];
      const turf = TURF[Math.floor(random() * TURF.length)];
      const ridge = s => place(s, high + crest(s) + 0.13, 0);
      const [a, b] = [ridge(s0), ridge(s1)];
      for (const side of [-1, 1]) {
        faces.quad(
          place(s0, high + crest(s0), side * wide(high)),
          place(s1, high + crest(s1), side * wide(high)),
          b,
          a,
          turf,
          { x: -dz * side * 0.3, y: 1, z: dx * side * 0.3 },
        );
      }
    }
    for (const [s, way] of [
      [start, -1],
      [end, 1],
    ]) {
      const top = high + crest(s);
      const out = { x: dx * way, y: 0, z: dz * way };
      faces.quad(
        place(s, -0.3, -FOOT / 2),
        place(s, -0.3, FOOT / 2),
        place(s, top, HEAD / 2),
        place(s, top, -HEAD / 2),
        STONE[w % STONE.length],
        out,
      );
      faces.triangle(place(s, top, -HEAD / 2), place(s, top, HEAD / 2), place(s, top + 0.13, 0), TURF[0], out);
    }
  }
}

/** A post turned round its own middle: rings of [radius, height, colour], six-sided, closed at its top. */
function turned(rings, sides = 6) {
  const faces = new Faces();
  for (let i = 0; i < sides; i++) {
    const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
    const out = { x: Math.cos((a + b) / 2), y: 0.01, z: Math.sin((a + b) / 2) };
    const at = (angle, r, y) => ({ x: Math.cos(angle) * r, y, z: Math.sin(angle) * r });
    for (let k = 0; k < rings.length - 1; k++) {
      const [[r0, y0, tone], [r1, y1]] = [rings[k], rings[k + 1]];
      const lies =
        Math.abs(y1 - y0) < 1e-6 ? { x: 0, y: r1 < r0 ? 1 : -1, z: 0 } : { ...out, y: (r0 - r1) / Math.abs(y1 - y0) };
      if (r1 > 1e-6) faces.quad(at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1), tone, lies);
      else faces.triangle(at(a, r0, y0), at(b, r0, y0), at(0, 0, y1), tone, lies);
    }
  }
  return faces.geometry(50);
}

/** A stake by the ford, 1.9 m out of the ground, grey wood with a yellow head that is seen across the whole river. */
export const stakeGeometry = () =>
  turned([
    [0.07, -0.9, GREYED],
    [0.062, 0.5, WOOD],
    [0.055, 1.42, WOOD],
    [0.075, 1.42, YELLOW],
    [0.072, 1.82, YELLOW],
    [0, 1.9, YELLOW],
  ]);

/** The post a winch rope goes round: as thick as a thigh, 1.25 m high, banded with iron and worn thin where the ropes have run. */
export const winchPostGeometry = () =>
  turned(
    [
      [0.21, -1, GREYED],
      [0.2, 0.42, GREYED],
      [0.165, 0.5, WOOD],
      [0.16, 0.68, WOOD],
      [0.2, 0.76, WOOD],
      [0.2, 0.98, IRON],
      [0.215, 0.98, IRON],
      [0.215, 1.08, IRON],
      [0.195, 1.08, WOOD],
      [0.19, 1.2, WOOD],
      [0, 1.26, WOOD],
    ],
    8,
  );
