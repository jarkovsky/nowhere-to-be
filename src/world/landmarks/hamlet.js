// The hamlet at the end of the road into the lakeland: four timber cottages round the square and a
// boathouse on the shore with rowing boats drawn up beside it, every one of them a model made in Blender;
// this sets them on their ground and says what is solid. The cottages are roubenky of the Orlické
// hory, two houses made in Blender. One (models/logcottage.py) is of dark logs laid in courses with pale
// chinking showing between them, the log ends crossing at the corners, on a whitewashed stone footing
// under a tall steep roof, the gable ends boarded upright, with small white windows in green casings
// and a door in the long wall. The other (models/hipcottage.py) is of low ochre logs under a roof space
// taller than they are, boarded in red, whose gable is clipped by a small slate hip; its roof is sheet
// metal in standing seams and its door is back in a porch at its far end. They stand turn about, so
// that no two neighbours are the same house, and no two of a kind are alike: each has paint of its own
// and stands its own way round, and one has smoke from its chimney, one a lean-to woodshed and a
// bench, one a porch and a woodpile, one a split-rail fence round its garden (models/cottageyard.py).
// The boathouse (models/boatshed.py) is a low shed of grey planks under a shingled roof, open to the
// water, with a boat on its bearers inside; the boats are the rowing boat of models/rowingboat.py.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { LAKELAND } from '../layout.js';
import { model } from '../models.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke, localFrame } from '../build.js';
import { building } from './homes.js';
import { raise } from './raised.js';

/**
 * The two houses as their models make them, each in its own frame with the door in the long wall at +Z:
 * half its length and half its depth out to the ends of its logs or the edge of its footing, and how high
 * its ridge is.
 */
const HOUSES = {
  logcottage: { halfLong: 5.45, halfDeep: 3.7, ridge: 7.5 },
  hipcottage: { halfLong: 4.75, halfDeep: 3.55, ridge: 7.2 },
};
/**
 * The boathouse as models/boatshed.py makes it, open to the water at +Z: half its width out to its eaves, half
 * its length, how high its ridge is and how high the bearers inside it are.
 */
const BOATHOUSE = { halfWide: 3.5, halfLong: 3.6, ridge: 3.5, bearers: 0.2 };
/** How much room a rowing boat takes, and how one lies drawn up: its keel on the ground this far aft and
 * forward of its middle (see models/rowingboat.py), a little way into the shingle, heeled until the turn of
 * its bilge is down as well. */
const BOAT = { halfX: 0.85, halfZ: 2.25 };
const KEEL = { aft: 1.9, fore: 1.3, heel: 0.2, sunk: 0.03 };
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

/**
 * A rowing boat with its bow towards `rotation` and its hull in the paint given, its oars taken out of it:
 * drawn up on the shore, where it lies along the slope and heels over on to its bilge, or standing `level`
 * at that height on the bearers in the boathouse.
 */
function boat(parts, obstacles, { x, z, rotation, hull, level = null }) {
  const skiff = building('rowingboat');
  const along = k => terrainHeight(x + Math.sin(rotation) * k, z + Math.cos(rotation) * k);
  const slope = level === null ? (along(KEEL.fore) - along(-KEEL.aft)) / (KEEL.fore + KEEL.aft) : 0;
  const y = level ?? along(-KEEL.aft) + slope * KEEL.aft - KEEL.sunk;
  // The model's bow is at -Z.
  const turn = new THREE.Euler(Math.atan(slope), rotation + Math.PI, level === null ? KEEL.heel : 0, 'YXZ');
  const base = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(turn),
    new THREE.Vector3(1, 1, 1),
  );
  for (const node of skiff.file.parts) {
    if (node.name === 'oars') continue;
    parts.add(skiff.shape(node.name), node.name === 'painted' ? hull : null, base.clone().multiply(node.modelMatrix));
  }
  if (level === null) obstacles.push({ x, z, ...BOAT, rotation, radius: 0 });
}

/** The boathouse, open to the water, with a rowing boat on the bearers under its roof. Returns its frame. */
function boathouse(parts, obstacles, site) {
  const frame = framer(site);
  building('boatshed').add(parts, frame.at(0, 0, 0));
  boat(parts, obstacles, {
    ...frame.local(0, 0.1),
    rotation: frame.rotation,
    hull: '#6d9296',
    level: frame.y + BOATHOUSE.bearers,
  });
  // Solid out to its eaves, which are lower than a car is tall.
  obstacles.push({ ...block(frame, 0, 0, BOATHOUSE.halfWide, BOATHOUSE.halfLong), tall: BOATHOUSE.ridge });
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
  boat(parts, obstacles, { ...house.local(4.45, 1.0), rotation: shore.rotation, hull: '#8c4a3b' });
  boat(parts, obstacles, { ...house.local(-0.6, 12.3), rotation: shore.rotation + 0.12, hull: '#5f8790' });
  scene.add(parts.mesh());
  return { update: time => smokes.forEach(smoke => smoke.update(time)) };
}
