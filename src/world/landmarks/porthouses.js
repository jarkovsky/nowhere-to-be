// The houses of the port town up the slope, its church and the harbour office (see HARBOUR.town in layout.js), as Bergen has
// them: merchants' houses of lapped boards with their tall gable to the road and a shop below (models/wharfhouse.py and
// models/archhouse.py), the lower ones of its lanes under a hipped roof, their door up a few steps (models/lanehouse.py),
// each painted a colour of its own; the white church with its copper helm (models/quaychurch.py) and the brick office with
// the lookout on its tower (models/harbouroffice.py). They stand open on their lawns, as they do there, with hydrangeas and
// tubs by the door, a bench, a boat turned over or a stack of lobster pots against the wall. At night most of the windows
// are lit.
import * as THREE from 'three';
import { HARBOUR } from '../layout.js';
import { PORT_HOUSES, PORT_KINDS } from '../townground.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { toned } from './house.js';
import { lying, moved, setDown } from './setdown.js';

/** The model of each kind of house in PORT_KINDS. It is named here alone, so that it comes with the port and not with the start of the game. */
const MODELS = { wharf: 'wharfhouse', arch: 'archhouse', lane: 'lanehouse' };

/** What the boards and the tiles of each house of HARBOUR.town.houses are painted, and what stands against its side wall. */
const PAINT = [
  { walls: '#94382e', roof: '#b2573a', by: 'pots' },
  { walls: '#dba843', roof: '#b2573a', by: 'logs' },
  { walls: '#ece8dc', roof: '#484c50', by: 'boat' },
  { walls: '#7e352d', roof: '#a5502f', by: 'pots' },
  { walls: '#e3be56', roof: '#b2573a', by: 'logs' },
  { walls: '#ece8dc', roof: '#b2573a', by: 'boat' },
  { walls: '#c9793a', roof: '#a5502f', by: 'pots' },
  { walls: '#ece8dc', roof: '#484c50', by: 'boat' },
  { walls: '#a8b596', roof: '#b2573a', by: 'logs' },
  { walls: '#c9793a', roof: '#a5502f', by: 'pots' },
  { walls: '#8ea4b0', roof: '#484c50', by: 'boat' },
  { walls: '#94382e', roof: '#a5502f', by: 'logs' },
  { walls: '#dba843', roof: '#b2573a', by: 'pots' },
];

/**
 * What stands before each kind of house, in its frame: [the thing, how far to the right, how far before the house's middle,
 * how high]. And what of it is solid beside its walls, as [x, z, halfX, halfZ]: so close to the house that no car gets between, and no
 * further out than its corners, so that none is caught between that and what stands by its side.
 */
const BEFORE = {
  wharf: {
    things: [
      ['bench', 2.6, 4.95],
      ['tub', -3.95, 4.72],
      ['tub', -0.02, 4.72],
      ['rose', 4.15, 4.65],
    ],
    solid: [[0, 4.75, 4.1, 0.5]],
  },
  arch: {
    things: [
      ['rose', -3.15, 4.75],
      ['tub', -1.1, 4.5],
      ['tub', 1.2, 4.5],
      ['rose', 2.9, 4.75],
    ],
    solid: [[0, 4.6, 3.3, 0.55]],
  },
  lane: {
    things: [
      ['tub', -3.0, 4.3, 0.82],
      ['rose', 2.6, 3.95],
      ['rose', 1.45, 3.85],
    ],
    solid: [
      [-1.6, 3.95, 1.7, 0.66],
      [2.05, 3.8, 1.25, 0.6],
    ],
  },
};

/** What can stand against the side of a house: half its breadth out from the wall, and half its length along it. */
const BESIDE = { pots: [0.55, 1.1], boat: [0.95, 2.3], logs: [0.5, 1.1] };
/** How far the rowing boat's gunwales are over its keel (see models/rowingboat.py): it lies on them, turned over. */
const GUNWALE = 0.62;
const HULLS = ['#3f6f8f', '#a5382b', '#4f7a5a'];

/** A piece of the yard kit (models/portyard.py) in the frame `matrix`. */
function yardPiece(parts, name, matrix) {
  const kit = building('portyard');
  if (!kit) return;
  const { x, y, z } = kit.hinge(name);
  setDown(parts, kit, matrix.clone().multiply(moved(-x, -y, -z)), [name]);
}

/** How much the ground rises and falls under a thing at (lx, lz) of a house's frame, `halfX` and `halfZ` to its sides, and its lowest there. */
function under({ ground }, lx, lz, halfX, halfZ) {
  const levels = [];
  for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) levels.push(ground(lx + u * halfX, lz + v * halfZ));
  const low = Math.min(...levels);
  return { low, steep: Math.max(...levels) - low };
}

/** What stands about a house of the kind `kind` at the frame `frame`, `side` -1 where the house is its own mirror image. */
function yard(parts, obstacles, frame, k, kind, side) {
  const { local, rotation } = frame;
  const { things, solid } = BEFORE[kind];
  const at = (lx, lz, turn, y) => {
    const p = local(lx, lz);
    return new THREE.Matrix4().makeRotationY(rotation + turn).setPosition(p.x, y, p.z);
  };
  for (const [name, before, lz, up] of things) {
    const lx = side * before;
    // A bench stands only where the ground is level enough for one. Elsewhere a bush grows in its place.
    const { steep, low } = under(frame, lx, lz, 0.9, 0.25);
    if (name === 'bench' && steep < 0.25) building('parkbench')?.addIn(parts, at(lx, lz, 0, low + steep / 2));
    else {
      const y = up === undefined ? under(frame, lx, lz, 0.2, 0.2).low : frame.at(0, up, 0).y;
      yardPiece(parts, name === 'bench' ? 'rose' : name, at(lx, lz, (k * 1.7 + before) % 3, y));
    }
  }
  const { halfX } = PORT_KINDS[kind];
  const { by } = PAINT[k];
  const [out, along] = BESIDE[by];
  // Against the side wall where the ground is the more level.
  const z = -0.9;
  const [x] = [side, -side]
    .map(way => way * (halfX + out + 0.1))
    .sort((a, b) => under(frame, a, z, out, along).steep - under(frame, b, z, out, along).steep);
  const { low, steep } = under(frame, x, z, out * 0.8, along * 0.8);
  if (by === 'boat') {
    const spot = local(x, z);
    const turned = lying(spot.x, spot.z, rotation, { halfX: 0.6, halfZ: 1.7 })
      .multiply(new THREE.Matrix4().makeRotationZ(Math.PI))
      .multiply(moved(0, -GUNWALE, 0));
    building('rowingboat')?.addIn(parts, turned, ['painted', 'trim'], { painted: HULLS[k % 3] });
  } else if (by === 'logs') building('logpile')?.addIn(parts, at(x, z, Math.PI / 2, low + steep / 2));
  else
    for (const [dz, up, turn] of [
      [-0.6, 0, 0.06],
      [0.42, 0, -0.05],
      [-0.5, 0.48, -0.08],
      [0.4, 0.48, 0.1],
      [-0.1, 0.96, 0.3],
    ])
      yardPiece(parts, 'pot', at(x, z + dz, Math.PI / 2 + turn, low + steep / 2 + up));
  for (const [lx, lz, wide, deep] of solid)
    obstacles.push({ ...local(side * lx, lz), halfX: wide, halfZ: deep, rotation, radius: 0 });
  obstacles.push({ ...local(x, z), halfX: out, halfZ: along, rotation, radius: 0 });
}

/** A house facing the road, painted, with what stands about it. */
function house(parts, obstacles, spot, k) {
  const frame = framer(spot);
  const { kind, mirrored = false } = PORT_HOUSES[k];
  const { walls, roof } = PAINT[k];
  building(MODELS[kind])?.add(parts, frame.at(0, 0, 0), null, mirrored, { walls, roof });
  const { halfX, halfZ, tall } = PORT_KINDS[kind];
  const { x, z, rotation } = spot;
  obstacles.push({ x, z, halfX: halfX + 0.1, halfZ: halfZ + 0.1, rotation, radius: 0, tall });
  yard(parts, obstacles, frame, k, kind, mirrored ? -1 : 1);
}

/** Sets a building that is one of a kind down at its spot, solid as `walls` says: each [x, z, halfX, halfZ, how tall] in its frame. */
function stand(parts, obstacles, spot, name, walls) {
  const { at, local, rotation } = framer(spot);
  building(name)?.add(parts, at(0, 0, 0));
  for (const [x, z, halfX, halfZ, tall] of walls)
    obstacles.push({ ...local(x, z), halfX, halfZ, rotation, radius: 0, ...(tall && { tall }) });
}

/** The church: its nave, and the tower with the porch beside it and the steps before it. */
const CHURCH = [
  [0, -2.3, 5.3, 5.4, 7.7],
  [-0.95, 5.45, 3.1, 2.45, 10.3],
];
/** The harbour office: the house, its tower, and the portal on its steps. */
const OFFICE = [
  [-0.95, 0, 5.45, 3.9, 9.2],
  [4.65, 2.2, 1.95, 1.95, 14.2],
  [-1.35, 4.3, 1.9, 0.6],
];

/**
 * Every house of the town, its church and the office, into the builder `partsAt(spot)` answers for where each stands. Their
 * solid shapes go to `obstacles`. Yields after each.
 */
export function* townHouseSlices(partsAt, obstacles) {
  for (const [k, spot] of HARBOUR.town.houses.entries()) {
    house(partsAt(spot), obstacles, spot, k);
    yield 'houses';
  }
  stand(partsAt(HARBOUR.town.church), obstacles, HARBOUR.town.church, 'quaychurch', CHURCH);
  yield 'church';
  stand(partsAt(HARBOUR.town.office), obstacles, HARBOUR.town.office, 'harbouroffice', OFFICE);
  yield 'office';
}

/** A round bush at (x, z), `r` across and `high`, standing on `y`: five sides, narrower at its foot. */
export function addBush(faces, x, y, z, r, high, color, turn = 0) {
  const ring = (radius, level) =>
    Array.from({ length: 5 }, (_, k) => {
      const a = turn + (k / 5) * Math.PI * 2;
      return [x + Math.cos(a) * radius, y + level, z + Math.sin(a) * radius];
    });
  const [foot, belly, crown] = [ring(r * 0.7, -0.06), ring(r, high * 0.45), ring(r * 0.6, high * 0.86)];
  for (let k = 0; k < 5; k++) {
    const j = (k + 1) % 5;
    const way = [foot[k][0] + foot[j][0] - 2 * x, 0, foot[k][2] + foot[j][2] - 2 * z];
    faces.face([[...foot[k], 0.6], [...foot[j], 0.6], belly[j], belly[k]], way, color);
    faces.face([belly[k], belly[j], crown[j], crown[k]], [way[0], r, way[2]], toned(color, k % 2 ? 1.08 : 1));
    faces.face([crown[k], crown[j], [x, y + high, z]], [0, 1, 0], toned(color, 1.14));
  }
}

/** A boat turned over on two trestles, its keel up, along X, `long` and 1.4 wide, on `y` at (x, z). */
export function addUpturnedBoat(faces, x, y, z, long, color) {
  const stations = [-0.5, -0.36, 0, 0.3, 0.5];
  const wide = [0.28, 0.6, 0.7, 0.52, 0.04];
  const ring = k => {
    const [px, w] = [x + stations[k] * long, wide[k]];
    return [
      [px, y + 0.28, z - w],
      [px, y + 0.66, z - w * 0.78],
      [px, y + 0.86, z],
      [px, y + 0.66, z + w * 0.78],
      [px, y + 0.28, z + w],
    ];
  };
  for (let k = 0; k + 1 < stations.length; k++) {
    const [a, b] = [ring(k), ring(k + 1)];
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const top = i === 1 || i === 2;
      faces.face(
        [a[i], a[i + 1], b[i + 1], b[i]],
        [0, top ? 1 : 0.2, side],
        top ? toned(color, 1.08) : i ? '#e9e4d6' : '#e9e4d6',
      );
    }
    faces.face([a[0], a[4], b[4], b[0]], [0, -1, 0], '#4a4038');
  }
  faces.face(ring(0), [-1, 0, 0], '#6a5440');
  faces.box([x - long / 2, y + 0.84, z - 0.04], [x + long * 0.42, y + 0.93, z + 0.04], '#6a5440');
  for (const at of [-0.25, 0.22])
    faces.box([x + at * long - 0.06, y - 0.8, z - 0.5], [x + at * long + 0.06, y + 0.4, z + 0.5], '#7a6248');
}

/** A pot for lobsters at (x, z): a half round cage of laths on a board, along X. */
export function addPot(faces, x, y, z, color = '#5c6f5a') {
  const at = [
    [-0.24, 0],
    [-0.21, 0.24],
    [0, 0.36],
    [0.21, 0.24],
    [0.24, 0],
  ];
  for (const [a, b] of [[-0.36, 0.36]]) {
    for (let i = 0; i < 4; i++) {
      const [p, q] = [at[i], at[i + 1]];
      faces.face(
        [
          [x + a, y + p[1], z + p[0]],
          [x + b, y + p[1], z + p[0]],
          [x + b, y + q[1], z + q[0]],
          [x + a, y + q[1], z + q[0]],
        ],
        [0, i === 1 || i === 2 ? 1 : 0.2, i < 2 ? -1 : 1],
        i % 2 ? color : toned(color, 0.82),
      );
    }
    for (const side of [a, b])
      faces.face(
        at.map(([dz, dy]) => [x + side, y + dy, z + dz]),
        [side, 0, 0],
        '#2f3a34',
      );
  }
  for (const dx of [-0.36, 0, 0.36])
    faces.box([x + dx - 0.02, y, z - 0.27], [x + dx + 0.02, y + 0.05, z + 0.27], '#8a6a48');
}
