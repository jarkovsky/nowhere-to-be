// Dry stone walls and where they run: the round sheepfold of lava stones, with its pens like the slices of a cake round a
// yard in the middle, and any other line of wall in the highlands. A wall is modelled in Blender in pieces (see
// models/stonewall.py), and laid out here, one after the other and each on its own bit of ground.
import * as THREE from 'three';
import { createRandom, lerp } from '../../core/math.js';
import { PartsBuilder } from '../build.js';
import { building } from './homes.js';

/** How long a piece is and how high, as it is modelled, the names of the ones that make a wall, and the one that ends it. */
const PIECE = 1.3;
const PIECE_HIGH = 1.15;
const PIECES = ['one', 'two', 'three'];
const END = PIECES.length;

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
 * Where the pieces go that make dry stone walls `high` metres high along the lines `walls`, on ground `ground(x, z)` high: a list of
 * { matrix, shape, color } for a scatter, `shape` being which of PIECES, or END. Each piece is skewed to follow the ground
 * with its stones still upright. Where a wall meets no other it is given an end, and where
 * two make a corner both are.
 */
export function wallPieces(walls, { ground = () => 0, seed = 1, high = PIECE_HIGH } = {}) {
  const random = createRandom(seed * 211 + 17);
  const items = [];
  const put = (shape, x, z, dx, dz, long) => {
    const slope = (ground(x + dx * 0.6, z + dz * 0.6) - ground(x - dx * 0.6, z - dz * 0.6)) / 1.2;
    const y = ground(x, z);
    const matrix = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(dx * long, slope * long, dz * long),
      new THREE.Vector3(0, high / PIECE_HIGH, 0),
      new THREE.Vector3(-dz, 0, dx),
    );
    items.push({
      matrix: matrix.setPosition(x, y, z),
      shape,
      color: new THREE.Color().setScalar(0.92 + random() * 0.14),
    });
  };
  // Which walls meet at each place, by the way each goes on from there.
  const key = ({ x, z }) => `${x.toFixed(2)},${z.toFixed(2)}`;
  const meet = new Map();
  for (const [from, to] of walls) {
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    for (const [end, way] of [
      [from, 1],
      [to, -1],
    ]) {
      const on = { x: ((to.x - from.x) / long) * way, z: ((to.z - from.z) / long) * way };
      meet.set(key(end), [...(meet.get(key(end)) ?? []), on]);
    }
  }
  const shows = end => {
    const [one, two, more] = meet.get(key(end));
    return !two || (!more && one.x * two.x + one.z * two.z > -0.7);
  };
  let last = -1;
  for (const [from, to] of walls) {
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    const [dx, dz] = [(to.x - from.x) / long, (to.z - from.z) / long];
    const count = Math.max(1, Math.round(long / PIECE));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      // Never the same one twice running.
      last = (last + 1 + Math.floor(random() * (last < 0 ? END : END - 1))) % END;
      // A hair longer than its share, so that no gap opens on the outside of a bend.
      put(last, lerp(from.x, to.x, t), lerp(from.z, to.z, t), dx, dz, (long / count / PIECE) * 1.02);
    }
    if (shows(from)) put(END, from.x, from.z, -dx, -dz, 1);
    if (shows(to)) put(END, to.x, to.z, dx, dz, 1);
  }
  return items;
}

/** Lays the pieces `items` of walls (see wallPieces) in `scatter`: a slice at a time (see core/slices.js). */
export function* layWalls(scatter, items) {
  const wall = building('stonewall');
  if (!wall) return;
  const shape = name => {
    const parts = new PartsBuilder();
    wall.addAlone(parts, name);
    return parts.geometry();
  };
  const near = 42;
  const range = 420;
  const ends = items.filter(item => item.shape === END).map(item => ({ ...item, shape: 0 }));
  for (const [names, far, some] of [
    [PIECES, shape('far.one'), items.filter(item => item.shape !== END)],
    [['end'], shape('far.end'), ends],
  ]) {
    // What casts the shadow lies a little inside the stones, so that it throws none on them.
    const shadow = far.clone().scale(1, 0.95, 0.9);
    yield* scatter.addSlices({ geometry: names.map(shape), far, near, range, shadow, items: some });
  }
}
