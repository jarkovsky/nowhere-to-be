// Basalt columns: the wall of six-sided pillars, packed like the cells of a comb, that the fall in the
// highlands comes over and that line the river's gut. The lava cooled in them from the top down, so they
// stand side by side in rows, each broken off at a joint of its own: the front ones low, with their tops to
// stand on, and over a hollow at the foot the ones above hang by nothing, their ends in the air.
//
// A wall is told of as { length, at, top, foot, rows, hang, seed }: `at(s)` is where its face runs, `s` metres
// along it, with the direction (nx, nz) that it looks; `top(x, z)` and `foot(x, z)` are how high the ground is
// behind it and before it; `hang(s)` is how much of its front is broken away underneath, from 0 to 1.
import * as THREE from 'three';
import { clamp, createRandom, lerp, valueNoise } from '../../core/math.js';
import { Faces } from './highlands-faces.js';

/** How wide a column is from its middle to a corner. Larger than life, as the animals are, to be told apart from the track. */
export const COLUMN = 0.62;
/** From one column to the next along a row, and from one row to the row behind. */
const ALONG = COLUMN * Math.sqrt(3);
const BACK = COLUMN * 1.5;
/** How long a column is between two of its joints. */
const JOINT = 1.15;

const TONES = ['#5a5553', '#4d4a4b', '#66605b', '#544f4b', '#6e655c'].map(tone => new THREE.Color(tone));
const DARK = new THREE.Color('#2f2d30');
const RUST = new THREE.Color('#7d6148');
const MOSS = new THREE.Color('#74813f');
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

/**
 * Where the columns of a wall stand, a list of { x, z, low, high, row, s, hangs, turn }: `low` and `high` are the heights
 * of its two ends.
 */
export function columnsOf({ length, at, top, foot, rows = 4, hang = () => 0, seed = 1 }) {
  const random = createRandom(seed * 977 + 5);
  const columns = [];
  for (let row = 0; row < rows; row++) {
    const shift = row % 2 ? ALONG / 2 : 0;
    for (let s = shift; s <= length; s += ALONG) {
      const p = at(s);
      const jut = (valueNoise(s / 6, row, seed + 3) - 0.5) * 1.1 + (random() - 0.5) * 0.14;
      const [x, z] = [p.x + p.nx * (jut - row * BACK), p.z + p.nz * (jut - row * BACK)];
      const ground = foot(x, z);
      const brink = top(x, z);
      const tall = brink - ground;
      const [chance, bite] = [random(), hang(s)];
      if (tall < 0.8) continue;
      // The rows in front have lost their tops, joint by joint, and more of them in some places than in others.
      const worn = valueNoise(s / 9, 40, seed) * 0.75 + chance * 0.5;
      const lost =
        row === 0 ? 0.12 + worn * 0.62 : row === 1 ? Math.max(0, worn - 0.5) * 0.7 : Math.max(0, worn - 0.95) * 0.4;
      const hangs = bite > 0.05 && row < 2;
      // Those that hang still have their tops.
      let high = brink - (hangs ? Math.min(lost, 0.1) : lost) * tall + (random() - 0.5) * 0.3;
      if (!hangs && lost > 0)
        high = Math.max(ground + 0.4, ground + Math.round((high - ground) / JOINT) * JOINT + random() * 0.25);
      const low = hangs ? ground + tall * bite * (0.42 + 0.3 * random() + (row === 0 ? 0.12 : 0)) : ground - 0.7;
      columns.push({
        x,
        z,
        low,
        high: Math.max(high, low + 0.5),
        row,
        s,
        hangs,
        turn: (random() - 0.5) * 0.16,
        nx: p.nx,
        nz: p.nz,
      });
    }
  }
  return columns;
}

/** Writes a wall of columns into `faces`, a slice at a time (see core/slices.js). Gives back the columns. */
export function* layColumns(wall, faces) {
  const { seed = 1 } = wall;
  const columns = columnsOf(wall);
  const random = createRandom(seed * 31 + 11);
  const color = new THREE.Color();
  const shade = new THREE.Color();
  const out = new THREE.Vector3();
  for (const [k, column] of columns.entries()) {
    if (k % 60 === 59) yield 'columns';
    const { x, z, low, high, row, hangs, turn, nx, nz } = column;
    const facingOut = Math.atan2(nx, nz);
    const size = COLUMN * (0.94 + random() * 0.09);
    const corners = Array.from({ length: 6 }, (_, i) => {
      const a = facingOut + turn + ((i + 0.5) * Math.PI) / 3;
      const reach = size * (0.93 + random() * 0.12);
      return [Math.sin(a) * reach, Math.cos(a) * reach];
    });
    const tone = TONES[Math.floor(random() * TONES.length)];
    // One joint or two show as a line where the pieces have shifted a little on each other.
    const joints = clamp(Math.round((high - low) / 3.2), 1, 4);
    const levels = Array.from({ length: joints + 1 }, (_, j) =>
      j && j < joints ? lerp(low, high, (j + (random() - 0.5) * 0.5) / joints) : j ? high : low,
    );
    for (let j = 0; j < joints; j++) {
      const [sx, sz] = j ? [(random() - 0.5) * 0.08, (random() - 0.5) * 0.08] : [0, 0];
      color.copy(tone).multiplyScalar(0.8 + random() * 0.08);
      if (random() < 0.1) color.lerp(RUST, 0.22);
      for (let i = 0; i < 6; i++) {
        const [a, b] = [corners[i], corners[(i + 1) % 6]];
        out.set(a[0] + b[0], 0, a[1] + b[1]).normalize();
        // The sides that look into the rock are never seen.
        if (out.x * nx + out.z * nz < -0.2) continue;
        const [y0, y1] = [levels[j], levels[j + 1]];
        // Dark where it goes down between the others and at its foot, where the wall is always wet.
        shade.copy(color).lerp(DARK, hangs ? 0.12 : clamp(0.6 - (y0 - low) * 0.16, 0, 0.6));
        const lit = [shade, shade, color, color];
        faces.quad(
          { x: x + a[0] + sx, y: y0, z: z + a[1] + sz },
          { x: x + b[0] + sx, y: y0, z: z + b[1] + sz },
          { x: x + b[0] + sx, y: y1, z: z + b[1] + sz },
          { x: x + a[0] + sx, y: y1, z: z + a[1] + sz },
          lit,
          out,
        );
      }
    }
    // Its two ends: the top with moss on it where it is broad enough to hold any, and the broken end of one that hangs.
    const mossy = row > 1 || random() < 0.45;
    color.copy(tone).multiplyScalar(1.18);
    if (mossy) color.lerp(MOSS, 0.75);
    for (const [y, way, paint] of [[high, UP, color], ...(hangs ? [[low, DOWN, DARK]] : [])]) {
      const tilt = way === UP ? 0.12 : 0.3;
      const ring = corners.map(([cx, cz], i) => ({
        x: x + cx,
        y: y + (i % 2 ? tilt : -tilt) * 0.4 * (way === UP ? 1 : random()),
        z: z + cz,
      }));
      // Its rim keeps to the sides' ends, and only its middle is hollowed or heaved.
      for (const p of ring) p.y = y;
      const peak = { x, y: y + (random() - 0.5) * tilt, z };
      for (let i = 0; i < 6; i++) faces.triangle(ring[i], ring[(i + 1) % 6], peak, paint, way);
    }
  }
  return columns;
}

/**
 * Where the pieces that have come off lie at the foot of a wall: { x, z, long, turn, tip, size }, short lengths of column on their
 * sides, more of them where more has gone. `clear(x, z)` says where none may lie.
 */
export function fallenColumns({ length, at, seed = 1 }, { count, reach = 6, clear = () => false }) {
  const random = createRandom(seed * 53 + 29);
  const fallen = [];
  for (let tries = 0; fallen.length < count && tries < count * 6; tries++) {
    const p = at(random() * length);
    const out = 0.8 + random() ** 1.6 * reach;
    const [x, z] = [p.x + p.nx * out, p.z + p.nz * out];
    const piece = {
      x,
      z,
      long: 0.9 + random() * 1.7,
      turn: random() * Math.PI * 2,
      tip: (random() - 0.5) * 0.5,
      size: 0.85 + random() * 0.3,
    };
    if (!clear(x, z)) fallen.push(piece);
  }
  return fallen;
}

/** One length of column on its side, one metre long and with its middle on the ground at (0, 0, 0): many are drawn from it. */
export function fallenGeometry() {
  const faces = new Faces();
  const out = new THREE.Vector3();
  const ring = end =>
    Array.from({ length: 6 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 3;
      return {
        x: end / 2 + (end * Math.cos(a) * 0.12) / 2,
        y: Math.cos(a) * COLUMN + COLUMN * 0.7,
        z: Math.sin(a) * COLUMN,
      };
    });
  const [one, two] = [ring(-1), ring(1)];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    out.set(0, one[i].y + one[j].y - COLUMN * 1.4, one[i].z + one[j].z);
    faces.quad(one[i], one[j], two[j], two[i], TONES[i % 3], out);
  }
  for (const [end, way] of [
    [one, -1],
    [two, 1],
  ]) {
    out.set(way, 0, 0);
    for (let i = 1; i < 5; i++) faces.triangle(end[0], end[i], end[i + 1], TONES[4], out);
  }
  return faces.geometry();
}
