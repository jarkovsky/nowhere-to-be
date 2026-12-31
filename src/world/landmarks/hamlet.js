// The hamlet at the end of the road into the lakeland: four timber cottages round the square and a
// boathouse on the shore with rowing boats drawn up beside it. The cottages are roubenky of the Orlické
// hory, two houses made in Blender. One (models/logcottage.py) is of dark logs laid in courses with pale
// chinking showing between them, the log ends crossing at the corners, on a whitewashed stone footing
// under a tall steep roof, the gable ends boarded upright, with small white windows in green casings
// and a door in the long wall. The other (models/hipcottage.py) is of low ochre logs under a roof space
// taller than they are, boarded in red, whose gable is clipped by a small slate hip; its roof is sheet
// metal in standing seams and its door is back in a porch at its far end. They stand turn about, so
// that no two neighbours are the same house, and no two of a kind are alike: each has paint of its own
// and stands its own way round, and one has smoke from its chimney, one a lean-to woodshed and a
// bench, one a porch and a woodpile, one a split-rail fence round its garden (models/cottageyard.py).
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { LAKELAND } from '../layout.js';
import { model } from '../models.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke, gableEnds, gableRoof, localFrame } from '../build.js';
import { building } from './homes.js';
import { raise } from './raised.js';

const STONE_LOW = '#75726a';
const BOARDS = '#a08460';
const BATTEN = '#7a5d41';
const SEAT = '#8a6a49';
const POST = '#5f4532';

/**
 * The two houses as their models make them, each in its own frame with the door in the long wall at +Z:
 * half its length and half its depth out to the ends of its logs or the edge of its footing, and how high
 * its ridge is.
 */
const HOUSES = {
  logcottage: { halfLong: 5.45, halfDeep: 3.7, ridge: 7.5 },
  hipcottage: { halfLong: 4.75, halfDeep: 3.55, ridge: 7.2 },
};
/** Where the things built on to the log cottage (models/cottageyard.py, and its own bench) stand, each as [the middle along, the middle out, half along, half out]. */
const PORCH = [1.1, 4.5, 1.15, 0.85];
const SHED = [6.5, -0.15, 1.25, 2.35];
const BENCH = [-2.55, 3.85, 0.95, 0.22];
const WOODPILE = [3.35, -3.95, 1.25, 0.3];
/** A fence's posts stand this far apart, as long as the rails of the model are. */
const SPAN = 2.1;

/**
 * What is different about each of the four cottages: which house it is, the paint of what is white in its
 * model (its roof and its door, the shutters of the one and the boards of the other), which way round it
 * stands and how far it is turned from facing the square, and what is built on to it.
 */
const COTTAGES = [
  // Its clipped gable to the square.
  { house: 'hipcottage', roof: '#454341', boards: '#6f352c', door: '#7b5a3c', turn: Math.PI / 2, smoke: true },
  { house: 'logcottage', roof: '#8d6b4b', door: '#6a3f35', shutters: '#5d6f5e', shed: true, bench: true },
  { house: 'logcottage', roof: '#7f786d', door: '#3f4f63', mirrored: true, porch: true, woodpile: true },
  {
    house: 'hipcottage',
    roof: '#727877',
    boards: '#4a5a4d',
    door: '#8a3f33',
    mirrored: true,
    // Round two sides of its garden, from the corner of the house.
    fence: [
      [5.1, 3.5],
      [12.1, 3.5],
      [12.1, -2.8],
    ],
  },
];

/** A site's ground level and the two ways of placing something by its own measurements: `local` for the map, `at` for a part. */
function framer({ x, z, rotation }) {
  const y = terrainHeight(x, z);
  const local = localFrame(x, z, rotation);
  const at = (lx, ly, lz, extra = {}) => ({ ...local(lx, lz), y: y + ly, ry: rotation, ...extra });
  return { x, z, y, rotation, local, at };
}

/** A box obstacle `halfX` by `halfZ` about the point (lx, lz) of a frame. */
const block = (frame, lx, lz, halfX, halfZ) => ({
  ...frame.local(lx, lz),
  halfX,
  halfZ,
  rotation: frame.rotation,
  radius: 0,
});

/** The courses of slats, laid along the ridge, that make a roof read as shingled. `place(c, y, extra)` puts a part `c` across from the ridge. */
function shingles(parts, place, { length, half, rise, ridge, overhang, color, ridgeColor }) {
  const slope = Math.atan2(rise, half);
  const run = half + overhang;
  for (let u = 0.45; u < run - 0.2; u += 0.95 * Math.cos(slope)) {
    for (const side of [-1, 1]) {
      const top = ridge + 0.15 - (rise / half) * u;
      parts.box(length + overhang * 2 - 0.04, 0.06, 0.3, color, place(side * u, top, { rx: side * slope }));
    }
  }
  parts.box(length + overhang * 2 - 0.04, 0.14, 0.3, ridgeColor, place(0, ridge + 0.17));
}

/**
 * A cottage, standing at `site` with its door towards (+Z of its own frame) the square, or turned from that
 * by its `turn`. Returns its smoke, if its fire is lit.
 */
function cottage(scene, parts, obstacles, spec, site) {
  const frame = framer({ ...site, rotation: site.rotation + (spec.turn ?? 0) });
  const { at } = frame;
  const home = building(spec.house);
  const { halfLong, halfDeep, ridge } = HOUSES[spec.house];
  // As its own mirror image a cottage has its door, and all that is built on to it, towards its other end.
  const side = spec.mirrored ? -1 : 1;
  const { roof, door, shutters, boards } = spec;
  const paint = { roof, door, shutters, boards, 'porch.roof': roof, 'shed.roof': roof };
  const add = (...names) => home.add(parts, at(0, 0, 0), names, spec.mirrored, paint);
  // What is built on to a log cottage is a model of its own, made in the cottage's frame.
  const yard = building('cottageyard');
  const built = (...names) => yard.add(parts, at(0, 0, 0), names, spec.mirrored, paint);
  const solid = ([lx, lz, halfX, halfZ]) => obstacles.push(block(frame, side * lx, lz, halfX, halfZ));

  add('body', 'roof', 'door');
  if (spec.boards) add('boards');
  if (spec.shutters) add('shutters');
  obstacles.push({ ...block(frame, 0, 0, halfLong, halfDeep), tall: ridge });

  // The stone steps to a door without a porch are low enough to be driven over.
  if (spec.porch) {
    built('porch', 'porch.roof');
    solid(PORCH);
  } else if (spec.house === 'logcottage') add('steps');
  if (spec.shed) {
    built('shed', 'shed.roof');
    solid(SHED);
  }
  if (spec.bench) {
    add('bench');
    solid(BENCH);
  }
  if (spec.woodpile) {
    built('woodpile');
    solid(WOODPILE);
  }
  if (spec.fence) fence(parts, obstacles, frame, spec.fence);

  if (!spec.smoke) return null;
  const top = home.hinge('smoke');
  return createSmoke(scene, at(side * top.x, top.y, top.z), { count: 6, rate: 0.1, rise: 8, size: 0.5 });
}

/**
 * A split-rail fence from corner to corner of `line`, points of a cottage's frame: a post at each and every
 * SPAN between, each on the ground where it stands, and the rails from one to the next along the slope.
 */
function fence(parts, obstacles, frame, line) {
  const found = model('cottageyard');
  const standing = (lx, lz) => {
    const p = frame.local(lx, lz);
    return { x: p.x, y: terrainHeight(p.x, p.z), z: p.z };
  };
  const posts = [standing(...line[0])];
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
    const spans = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / SPAN));
    for (let k = 1; k <= spans; k++) posts.push(standing(ax + ((bx - ax) * k) / spans, az + ((bz - az) * k) / spans));
    const [a, b] = [standing(ax, az), posts.at(-1)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.2 });
  }
  posts.forEach((post, i) =>
    raise(found, { parts }, { ...post, ry: frame.rotation + i * 1.3 }, { only: ['fence.post'] }),
  );
  for (let i = 1; i < posts.length; i++) {
    const [a, b] = [posts[i - 1], posts[i]];
    const ry = Math.atan2(a.z - b.z, b.x - a.x);
    const rz = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
    raise(found, { parts }, { ...a, ry, rz }, { only: ['fence.rail'] });
  }
}

/** A rowing boat drawn up on the shore with its bow towards the water, lying along the slope. */
function boat(parts, obstacles, { x, z, rotation, hull, trim, level = null }) {
  const along = k => terrainHeight(x + Math.sin(rotation) * k, z + Math.cos(rotation) * k);
  const across = k => terrainHeight(x + Math.cos(rotation) * k, z - Math.sin(rotation) * k);
  const y = level ?? Math.min(along(0), across(0)) - 0.12;
  const pitch = level === null ? Math.atan2(along(-1.5) - along(1.5), 3) : 0;
  const roll = level === null ? Math.atan2(across(0.55) - across(-0.55), 1.1) : 0;
  const base = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, rotation, roll, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
  const piece = (w, h, d, color, px, py, pz, ry = 0) =>
    parts.box(
      w,
      h,
      d,
      color,
      base
        .clone()
        .multiply(
          new THREE.Matrix4().compose(
            new THREE.Vector3(px, py, pz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
            new THREE.Vector3(1, 1, 1),
          ),
        ),
    );
  piece(0.9, 0.08, 2.7, '#c9b78a', 0, 0.16, 0);
  for (const side of [-1, 1]) {
    piece(0.07, 0.44, 3, hull, side * 0.55, 0.38, 0);
    piece(0.12, 0.07, 3.04, trim, side * 0.55, 0.63, 0);
    piece(0.07, 0.44, 0.85, hull, side * 0.27, 0.38, 1.78, side * 0.62);
  }
  piece(1.1, 0.44, 0.07, hull, 0, 0.38, -1.5);
  for (const pz of [-0.6, 0.45]) piece(1.1, 0.06, 0.3, SEAT, 0, 0.5, pz);
  if (level === null) obstacles.push({ x, z, halfX: 0.75, halfZ: 1.7, rotation, radius: 0 });
}

/** The boathouse: an open-fronted shed on the shore with a rowing boat under its roof. */
function boathouse(parts, obstacles, site) {
  const frame = framer(site);
  const { at } = frame;
  const W = 5.2;
  const D = 6.4;
  const eave = 2.8;
  const ridge = 4.3;
  const wall = '#8d7b66';

  parts.box(W + 0.1, 0.55, D + 0.1, STONE_LOW, at(0, -0.12, 0));
  parts.box(W - 0.3, eave - 0.14, 0.18, wall, at(0, (eave + 0.14) / 2 - 0.02, -D / 2 + 0.09));
  for (const side of [-1, 1]) {
    parts.box(0.18, eave - 0.14, D, wall, at(side * (W / 2 - 0.09), (eave + 0.14) / 2 - 0.02, 0));
    for (let lz = -D / 2 + 0.9; lz < D / 2 - 0.5; lz += 1.5) {
      parts.box(0.05, eave - 0.2, 0.13, BATTEN, at(side * (W / 2), (eave + 0.14) / 2 - 0.02, lz));
    }
  }
  for (let lx = -W / 2 + 0.8; lx < W / 2 - 0.5; lx += 1.5) {
    parts.box(0.13, eave - 0.2, 0.05, BATTEN, at(lx, (eave + 0.14) / 2 - 0.02, -D / 2));
  }
  // A low plank wall across the front, with the boat showing over it, and a heavy post at each corner.
  parts.box(W - 0.3, 0.5, 0.16, wall, at(0, 0.35, D / 2 - 0.1));
  for (const side of [-1, 1])
    parts.box(0.28, eave - 0.1, 0.28, POST, at(side * (W / 2 - 0.11), (eave + 0.1) / 2, D / 2 - 0.1));
  parts.box(W + 0.1, 0.4, 0.2, POST, at(0, eave - 0.22, D / 2));

  const turn = { ry: frame.rotation };
  parts.add(gableEnds(W, D, eave - 0.03, ridge), BOARDS, at(0, 0, 0, turn));
  parts.add(gableRoof(W, D, eave, ridge, 0.5), '#5a5652', at(0, 0, 0, turn));
  shingles(parts, (c, y, extra = {}) => at(c, y, 0, { ry: frame.rotation + Math.PI / 2, ...extra }), {
    length: D,
    half: W / 2,
    rise: ridge - eave,
    ridge,
    overhang: 0.5,
    color: '#4c4946',
    ridgeColor: '#4c4946',
  });
  for (let u = -W / 2 + 0.6; u < W / 2 - 0.4; u += 0.8) {
    const h = (ridge - eave) * (1 - Math.abs(u) / (W / 2)) - 0.12;
    if (h > 0.2) {
      for (const end of [-1, 1]) parts.box(0.13, h, 0.05, BATTEN, at(u, eave + h / 2, end * (D / 2)));
    }
  }

  // The boat inside, on two bearers.
  for (const side of [-1, 1]) parts.box(0.12, 0.44, 3.4, POST, at(side * 0.4, 0.32, 0.3));
  const inside = frame.local(0, 0.2);
  boat(parts, obstacles, {
    x: inside.x,
    z: inside.z,
    rotation: frame.rotation,
    hull: '#6d9296',
    trim: '#d8d2bf',
    level: frame.y + 0.4,
  });
  obstacles.push({ ...block(frame, 0, 0, W / 2 + 0.1, D / 2 + 0.1), tall: ridge });
  return frame;
}

export const buildHamlet = (scene, obstacles) => runToEnd(hamletSlices(scene, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* hamletSlices(scene, obstacles) {
  const parts = new PartsBuilder();
  const smokes = [];
  for (const [i, site] of LAKELAND.hamlet.houses.entries()) {
    const smoke = cottage(scene, parts, obstacles, COTTAGES[i], site);
    if (smoke) smokes.push(smoke);
    yield 'cottages';
  }
  yield 'hamlet';
  const shore = LAKELAND.hamlet.boathouse;
  const house = boathouse(parts, obstacles, shore);
  yield 'hamlet';
  // Two more boats on the shingle: one drawn up beside the shed, one nearer the water.
  const beside = house.local(3.3, 1.2);
  boat(parts, obstacles, { ...beside, rotation: shore.rotation, hull: '#8c4a3b', trim: '#d8d2bf' });
  const down = house.local(-0.6, 11.4);
  boat(parts, obstacles, { ...down, rotation: shore.rotation + 0.12, hull: '#5f8790', trim: '#d8d2bf' });
  scene.add(parts.mesh());
  return { update: time => smokes.forEach(smoke => smoke.update(time)) };
}
