// The halls on the quays, each put together from the pieces of a kit, a bay at a time: the sheds of corrugated iron that fish
// and mixed cargo wait in (models/quayshed.py), the brick warehouses behind the road (models/goodsshed.py) and the shipyard's
// workshops (models/yardhall.py), with a platform to load from along the side of some (models/loadingdock.py) and on it
// what is waiting for a lorry (models/quaygoods.py).
//
// A hall lies on a plot of HARBOUR in layout.js, its ridge along the plot's longer side if it has one span. Its plot is
// as long as so many bays and as wide as so many spans, and the kit is stretched by the little there is over.
import * as THREE from 'three';
import { SEA } from '../layout.js';
import { piece } from './portgardens.js';

const upright = new THREE.Vector3(0, 1, 0);
/** The frame of a piece that stands at (x, y, z) of a hall's frame, turned by `turn`. */
const at = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationAxis(upright, turn).setPosition(x, y, z);

/** How far what lies along a wall is moved on, so that its cut ends and the wall's do not lie in one plane and flicker. */
const PAST = 0.006;

/** How far in from the edge of its plot a hall's walls stand, and how far in its solid shape does. */
const IN = 0.3;
const SOLID_IN = 0.2;

/** A kit's measures: how long a bay is and how wide a span, in metres, and how high its ridge is over the ground. */
const KITS = {
  quayshed: { bay: 4, span: 9.6, ridge: 7.15 },
  goodsshed: { bay: 4, span: 20, ridge: 9.1 },
  yardhall: { bay: 6, span: 24, ridge: 13.3 },
};
/** A platform: how high it is, how far it stands out, and how far its steps go past its end. */
const DOCK = { high: 1.12, out: 2.45, steps: 1.02 };

/** How high the ridge of a shed of corrugated iron is over the ground, and how far to either side of the middle of one with two spans its ridges are. */
export const SHED = { ridge: KITS.quayshed.ridge + 0.1, aside: KITS.quayshed.span / 2 };

/**
 * The frame of a hall of `kit` on `plot` ({ x, z, halfX, halfZ }) with `spans` spans: `set(name, x, z, turn)` puts a piece
 * down at (x, z) of the frame, whose Z is along the ridge, in the colour `paint`, `y` high, or one of another kit, `from`; `bays` is how many bays it has and `half` half its
 * length, before it is stretched to the plot; `across` is half its width. `turned` lays its ridge along the map's X, with its
 * front to the east.
 */
function frameOf(parts, kit, { x, z, halfX, halfZ }, { spans = 1, turned = false, y = SEA.quay } = {}) {
  const { bay, span } = KITS[kit];
  const [halfAcross, halfAlong] = turned ? [halfZ - IN, halfX - IN] : [halfX - IN, halfZ - IN];
  const bays = Math.round((halfAlong * 2) / bay);
  const [across, half] = [(span * spans) / 2, (bays * bay) / 2];
  const ground = at(x, y, z, turned ? Math.PI / 2 : 0).multiply(
    new THREE.Matrix4().makeScale(halfAcross / across, 1, halfAlong / half),
  );
  return {
    bay,
    span,
    bays,
    half,
    across,
    ground,
    set: (name, lx, lz, turn = 0, { paint = null, from = kit, y: up = 0 } = {}) =>
      piece(parts, from, name, ground.clone().multiply(at(lx, up, lz, turn)), paint),
    /** The middle of bay `k` along the ridge, counted from the back. */
    middle: k => -half + bay * (k + 0.5),
    /** The middle of span `s`. */
    spanAt: s => -across + span * (s + 0.5),
    /** Where (lx, lz) of the frame, `ly` over the ground, is on the map. */
    onMap: (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(ground),
  };
}

/** The solid shape of a hall on its plot. */
const solid = ({ x, z, halfX, halfZ }, tall) => ({
  x,
  z,
  halfX: halfX - SOLID_IN,
  halfZ: halfZ - SOLID_IN,
  rotation: 0,
  radius: 0.05,
  tall,
});

/** A long wall: its side of the frame (1 to +X, -1 to -X), and the turn of what stands in it. */
const SIDES = [
  { side: 1, turn: Math.PI / 2 },
  { side: -1, turn: -Math.PI / 2 },
];

/**
 * The platform along the long side `side` of a hall: a length of it at each bay from the front to the last but one at the
 * back, where its steps go down. Its solid shape goes to `obstacles`. Returns where goods can stand on it between
 * its doorways: at the middle of each bay that `free` says has none, `turn` the way such a thing faces.
 */
function platform({ bay, bays, half, across, ground, set, middle, onMap }, obstacles, { side, turn }, free) {
  // Before the wall, to the right is the way from the front to the back on one side and the other way on the other.
  const order = [...Array(bays).keys()];
  const last = side > 0 ? 0 : bays - 1;
  const laid = order.filter(k => k !== last);
  for (const k of laid) set('deck', side * across, middle(k) - side * PAST, turn, { from: 'loadingdock' });
  const end = side > 0 ? -half + bay : half - bay;
  set('steps', side * across, end - side * PAST, turn, { from: 'loadingdock' });
  const [a, b] = [side * half, end + Math.sign(end) * DOCK.steps].sort((p, q) => p - q);
  const [from, to] = [onMap(side * across, 0, a), onMap(side * (across + DOCK.out), 0, b)];
  obstacles.push({
    x: (from.x + to.x) / 2,
    z: (from.z + to.z) / 2,
    halfX: Math.abs(to.x - from.x) / 2,
    halfZ: Math.abs(to.z - from.z) / 2,
    rotation: 0,
    radius: 0.05,
  });
  const facing = new THREE.Euler().setFromRotationMatrix(ground, 'YXZ').y + turn;
  return laid.filter(free).map(k => ({ ...onMap(side * (across + 1.05), DOCK.high, middle(k)), turn: facing }));
}

/**
 * A shed of corrugated iron, a slice at a time: `spans` spans side by side, a gate in the front gable of each, `paint` the
 * colours of its walls and its roof. With `dock` a platform runs along its right side; elsewhere every third bay has a gate to
 * the ground, and a lamp. `pillars` puts a granite pillar at either side of the front, and with `ajar` the gate of the first span
 * stands a metre open, with the light on inside. Returns the free places on its platform.
 */
export function* quayShed(
  parts,
  obstacles,
  plot,
  { spans = 1, turned, paint, dock = false, pillars = false, ajar = false },
) {
  const frame = frameOf(parts, 'quayshed', plot, { spans, turned });
  const { bays, half, across, set, middle, spanAt } = frame;
  const [walls, roof] = [{ paint: paint.walls }, { paint: paint.roof }];
  for (let s = 0; s < spans; s++) {
    for (let k = 0; k < bays; k++) set('roof', spanAt(s), middle(k) + PAST, 0, roof);
    set(ajar && s === 0 ? 'ajar' : 'end', spanAt(s), half, 0, walls);
    set('blind', spanAt(s), -half, Math.PI, walls);
    set('lamp', spanAt(s), half + 0.06, 0, { y: 4.35 });
    yield 'halls';
  }
  for (const { side, turn } of SIDES) {
    const loads = dock && side > 0;
    for (let k = 0; k < bays; k++) {
      const gate = loads ? k % 2 === 1 : k % 3 === 1;
      set(gate ? (loads ? 'hatch' : 'gate') : 'wall', side * across, middle(k), turn, walls);
      if (gate && !loads) set('lamp', side * (across + 0.06), middle(k), turn, { y: 4.05 });
    }
    yield 'halls';
  }
  if (pillars) for (const side of [-1, 1]) set('pillar', side * (across + 0.1), half + 0.62);
  obstacles.push(solid(plot, KITS.quayshed.ridge));
  if (pillars)
    for (const side of [-1, 1]) {
      const p = frame.onMap(side * (across + 0.1), 0, half + 0.62);
      obstacles.push({ x: p.x, z: p.z, halfX: 0.5, halfZ: 0.5, rotation: 0, radius: 0.05 });
    }
  return dock ? platform(frame, obstacles, SIDES[0], k => k % 2 === 0) : [];
}

/** A brick warehouse: its gate in the front gable, its leaves in the colour `doors`, a platform along its right side with `dock`. */
export function* goodsShed(parts, obstacles, plot, { doors, dock = false, turned }) {
  const frame = frameOf(parts, 'goodsshed', plot, { turned });
  const { bays, half, across, set, middle } = frame;
  for (let k = 0; k < bays; k++) set(k % 4 === 2 ? 'skylight' : 'roof', 0, middle(k));
  yield 'halls';
  set('front', 0, half);
  set('doors', 0, half, 0, { paint: doors });
  set('back', 0, -half, Math.PI);
  yield 'halls';
  for (const { side, turn } of SIDES)
    for (let k = 0; k < bays; k++) {
      const door = dock && side > 0 && k % 2 === 1;
      set(door ? 'dockbay' : 'bay', side * across, middle(k), turn);
      if (door) set('dockdoor', side * across, middle(k), turn, { paint: doors });
    }
  yield 'halls';
  obstacles.push(solid(plot, KITS.goodsshed.ridge));
  return dock ? platform(frame, obstacles, SIDES[0], k => k % 2 === 0) : [];
}

/**
 * A workshop of the shipyard, `spans` spans side by side: gates as wide as a bay in the bays of its right side that `gates`
 * names, counted from the back, or of its left if `left`, their leaves in the colour `doors`.
 */
export function* yardHall(parts, obstacles, plot, { spans = 1, turned, doors, gates, left = false }) {
  const { bays, half, across, set, middle, spanAt } = frameOf(parts, 'yardhall', plot, { spans, turned });
  for (let s = 0; s < spans; s++) {
    for (let k = 0; k < bays; k++) set('roof', spanAt(s), middle(k));
    set('gable', spanAt(s), half);
    set('gable', spanAt(s), -half, Math.PI);
    yield 'workshops';
  }
  for (const { side, turn } of SIDES)
    for (let k = 0; k < bays; k++) {
      const gate = side < 0 === left && gates.includes(k);
      set(gate ? 'gatebay' : 'bay', side * across, middle(k), turn);
      if (gate) set('leaf', side * across, middle(k), turn, { paint: doors });
    }
  yield 'workshops';
  obstacles.push(solid(plot, KITS.yardhall.ridge));
}

const TIER = 0.645;
const FISH = ['#4f86b5', '#f2f2ee', '#5b93c0', '#e4e9e6'];

/** What stands on a free length of a platform, at `place` ({ x, y, z, turn }): `kind` is what the hall deals in. */
export function goodsOn(parts, { x, y, z, turn }, kind, random) {
  const pick = Math.floor(random() * 4);
  const here = at(x, y, z, turn);
  const set = (name, u, v, w, twist = 0, paint = null) =>
    piece(parts, 'quaygoods', name, here.clone().multiply(at(u, v, w, twist)), paint);
  const some = spread => (random() - 0.5) * spread;
  if (kind === 'fish') {
    // Boxes in piles along the wall, and a tank of brine.
    for (let k = 0; k < 3; k++)
      for (let tier = 0; tier < 1 + Math.floor(random() * 2.5); tier++)
        set('boxes', -1.2 + k * 0.62, tier * TIER, -0.42, Math.PI / 2 + some(0.1), FISH[(pick + k) % 4]);
    if (pick > 1) set('tank', 1.05, 0, -0.25, some(0.1));
    else set('boxes', 1, 0, -0.1, some(0.3), FISH[pick]);
  } else if (pick === 0) {
    set('case', -0.85, 0, -0.3, some(0.1));
    set('case', 0.75, 0, -0.35, some(0.2));
  } else if (pick === 1) {
    set('pallets', -0.9, 0, -0.45);
    set('tank', 0.7, 0, -0.35, some(0.1));
  } else if (pick === 2) {
    set('sacks', -0.85, 0, -0.35, some(0.08));
    set('sacks', 0.6, 0, -0.35, some(0.08));
  } else {
    set('pallets', -0.9, 0, -0.4, some(0.06));
    set('case', 0.75, 0, -0.3, some(0.15));
  }
}
