// The houses of the port town, its church and the harbour office (see HARBOUR.town in layout.js and PORT_ROW and PORT_HOUSES in
// townground.js), as Bergen has them: on the level ground by the road to the ferry quay the merchants' houses in one row, wall
// to wall, of lapped boards with their tall gable to the water and a shop below (models/wharfhouse.py and
// models/archhouse.py), a covered stair up the wall at either end of it (models/rowend.py); up the slope the houses that stand
// alone in their gardens (see portgardens.js), under a hipped roof with their door up a few steps (models/lanehouse.py) or
// long and low (models/nordlandshus.py), each painted a colour of its own; the white church with its copper helm
// (models/quaychurch.py) and the brick office with the lookout on its tower (models/harbouroffice.py). At night most of the
// windows are lit.
import { HARBOUR } from '../layout.js';
import { PORT_HOUSES, PORT_KINDS, PORT_ROW } from '../townground.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { toned } from './house.js';
import { garden, piece, pots, standing, under } from './portgardens.js';

/** The model of each kind of house in PORT_KINDS. It is named here alone, so that it comes with the port and not with the start of the game. */
const MODELS = { wharf: 'wharfhouse', arch: 'archhouse', lane: 'lanehouse', long: 'nordlandshus' };

/** What the boards and the roof of each house of HARBOUR.town.houses are painted. */
const PAINT = [
  { walls: '#dba843', roof: '#b2573a' },
  { walls: '#94382e', roof: '#54595c' },
  { walls: '#ece8dc', roof: '#484c50' },
  { walls: '#c9793a', roof: '#4d5256' },
  { walls: '#ece8dc', roof: '#9c4a34' },
  { walls: '#8ea4b0', roof: '#484c50' },
  { walls: '#a8b596', roof: '#54595c' },
  { walls: '#ece8dc', roof: '#484c50' },
  { walls: '#94382e', roof: '#4d5256' },
  { walls: '#c9793a', roof: '#a5502f' },
  { walls: '#8ea4b0', roof: '#484c50' },
  { walls: '#a8b596', roof: '#9c4a34' },
  { walls: '#dba843', roof: '#b2573a' },
];
/** And each of PORT_ROW, no two neighbours alike. */
const ROW_PAINT = [
  { walls: '#94382e', roof: '#b2573a' },
  { walls: '#dba843', roof: '#a5502f' },
  { walls: '#ece8dc', roof: '#484c50' },
  { walls: '#a8452f', roof: '#b2573a' },
  { walls: '#e6e0cf', roof: '#4d5256' },
  { walls: '#c9923a', roof: '#a5502f' },
];

/**
 * What stands before each kind of house, in its frame: [the thing, how far to the right, how far before the house's middle,
 * how high if not on the ground]. And what of it is solid beside its walls, as [x, z, halfX, halfZ]: so close to the house
 * that no car gets between, and no further out than its corners.
 */
const BEFORE = {
  wharf: {
    things: [
      ['bench', 2.6, 4.95],
      ['tub', -3.95, 4.72],
      ['tub', -0.02, 4.72],
    ],
    solid: [[0, 4.75, 4.1, 0.5]],
  },
  arch: {
    things: [
      ['rose', -3.0, 4.75],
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
  },
  long: { things: [['tub', -0.45, 3.1]] },
};

/** Sets a house down painted, solid, and with what stands before it; `side` is -1 where it is its own mirror image. */
function house(parts, obstacles, spot, { kind, mirrored = false }, paint, k) {
  const frame = framer(spot);
  const side = mirrored ? -1 : 1;
  building(MODELS[kind])?.add(parts, frame.at(0, 0, 0), null, mirrored, paint);
  const { halfX, halfZ, tall } = PORT_KINDS[kind];
  const { x, z, rotation } = spot;
  obstacles.push({ x, z, halfX: halfX + 0.1, halfZ: halfZ + 0.1, rotation, radius: 0, tall });
  const { things, solid = [] } = BEFORE[kind];
  for (const [name, before, lz, up] of things) {
    const lx = side * before;
    const y = up === undefined ? under(frame, lx, lz, 0.2, 0.2).low : frame.at(0, up, 0).y;
    if (name === 'bench') building('parkbench')?.addIn(parts, standing(frame, lx, lz, 0, y));
    else piece(parts, 'portyard', name, standing(frame, lx, lz, (k * 1.7 + before) % 3, y));
  }
  for (const [lx, lz, wide, deep] of solid)
    obstacles.push({ ...frame.local(side * lx, lz), halfX: wide, halfZ: deep, rotation, radius: 0 });
  return frame;
}

/**
 * The covered stair and the windows on the wall of the row's last house at the end `end` of it (1 right, -1 left), painted as
 * the house is, and lobster pots stacked by its foot. The stair goes up from the front to the back.
 */
function rowEnd(parts, obstacles, { spot, kind }, paint, end) {
  const frame = framer(spot);
  const { halfX } = PORT_KINDS[kind];
  const at = frame.at(end * halfX, 0, 0);
  building('rowend')?.add(parts, { ...at, ry: spot.rotation + (end * Math.PI) / 2 }, null, end < 0, paint);
  pots(parts, frame, end * (halfX + 0.55), -3.1);
  const solid = (lx, lz, wide, deep, tall) =>
    obstacles.push({
      ...frame.local(end * (halfX + lx), lz),
      halfX: wide,
      halfZ: deep,
      rotation: spot.rotation,
      radius: 0,
      tall,
    });
  solid(0.75, 0.6, 0.75, 2.85, 5.3);
  solid(0.5, -3.1, 0.5, 1.1, 1.5);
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
  for (const [k, standing] of PORT_ROW.entries()) {
    house(partsAt(standing.spot), obstacles, standing.spot, standing, ROW_PAINT[k], k);
    yield 'houses';
  }
  for (const [k, end] of [
    [0, -1],
    [PORT_ROW.length - 1, 1],
  ])
    rowEnd(partsAt(PORT_ROW[k].spot), obstacles, PORT_ROW[k], ROW_PAINT[k], end);
  yield 'houses';
  for (const [k, spot] of HARBOUR.town.houses.entries()) {
    const frame = house(partsAt(spot), obstacles, spot, PORT_HOUSES[k], PAINT[k], k);
    yield 'houses';
    garden(partsAt(spot), obstacles, frame, PORT_HOUSES[k], k);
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
