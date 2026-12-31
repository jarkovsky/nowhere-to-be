// The Lofoten coast at the far end of the fjord, under snow: a quay where the ferry ties up, a
// small fishing village of red and ochre cabins on stilts along the water's edge, a white
// church, racks of stockfish hung out to dry, boats at a jetty, a lighthouse on the knoll at
// the end of the shore, and roads of packed snow through it all and round the flats behind.
// The mountains, the snow and the animals are made elsewhere (see terrain.js, scenery.js and
// herds.js).
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FJORD, LOFOTEN, LOFOTEN_QUAY } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke, localFrame } from '../build.js';
import { ribbonMesh, ribbonSlices } from '../scenery.js';
import { FISHING_BOAT, fishingBoat } from '../ships.js';
import { snowOver } from '../snow.js';
import { ferryQuay } from './fjord.js';
import {
  Faces,
  WINDOWS,
  addBattens,
  addChimney,
  addCornerBoards,
  addDoor,
  addFooting,
  addGableRoof,
  addWallLamp,
  addWindow,
  atticGeometry,
  blockGeometry,
  drumGeometry,
  gabledHouse,
  litAtNight,
  toned,
  wallsOf,
} from './house.js';
import { framer } from './frame.js';

const WHITE = '#f1ede2';
const GLASS = '#3f5559';
const PLANK = '#8a6a49';
const PILE = '#5d4a39';
const TAR = '#403b38';
const TURF = '#7d8c5a';
const STONE = '#8e8f86';
const FISH = '#eadfc6';

/** The windows and doors here, in broad white frames. */
const PANE = { width: 0.8, height: 0.95, style: { ...WINDOWS.farmhouse, frame: WHITE, border: 0.12, sill: WHITE } };
/** How the slates or the turf are laid on the roofs: in few courses, for what shows of them under the snow. */
const LAID = { courses: 4, pieces: 2, ridgeTiles: 4, gutter: '#a9a69c', tones: ['#848a95', '#8d939e', '#7b818c'] };
const DOOR = { width: 1, height: 2, color: '#3d5b6b', frame: WHITE, step: null };

/** A stockfish hung up by its tail, the point it hangs from at the origin and a metre long: split flat, narrow at the tail. */
const STOCKFISH = new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0);
STOCKFISH.attributes.position.array.forEach((v, i, all) => {
  if (i % 3 === 0 && all[i + 1] === 0) all[i] = v * 0.35;
});

/** Hangs a stockfish `long` at `place`. */
function hang(parts, place, long, shade) {
  parts.add(STOCKFISH, shade ? FISH : '#d8cbae', { ...place, sx: 0.15, sy: long, sz: 0.05 });
}

/**
 * The upright boards of a wooden building with its ridge along X, their joints covered with battens, and white boards up its
 * corners. `gaps` are where the battens stop for the doors and the windows, as addBattens takes them, on the walls as they are named here.
 */
function boards(parts, frame, on, { width, depth, base, eave, ridge, walls, gaps }) {
  // addBattens has the gables at the front and the back.
  const turned = { front: on.right, right: on.back, back: on.left, left: on.front };
  const names = { right: 'front', back: 'right', left: 'back', front: 'left' };
  addBattens(parts, turned, {
    width: depth,
    depth: width,
    base,
    eave,
    ridge,
    color: toned(walls, 0.84),
    pitch: 0.55,
    gaps: gaps.map(([side, ...rest]) => [names[side], ...rest]),
  });
  addCornerBoards(parts, frame, { width, depth, base, top: eave, color: WHITE, size: 0.2 });
}

/** The gap in the battens for a window or a door `width` by `height` with its middle at (`along`, `y`) on the wall `side`. */
const gapFor = (side, along, y, { width, height }) => [
  side,
  along - width / 2 - 0.14,
  along + width / 2 + 0.14,
  y - height / 2 - 0.16,
  y + height / 2 + 0.14,
];

/**
 * A fisherman's cabin on stilts at the water's edge, its long side to the shore: boards painted
 * red or ochre, white window frames and a dark or turf roof, with a deck out in front over the
 * shallows and a pole of stockfish hung under the eaves.
 */
function* cabin(parts, obstacles, spot, index) {
  const frame = framer(spot);
  const { at, ground } = frame;
  const [width, depth, lift] = [spot.long, 4.6, 1.3];
  const [eave, ridge] = [lift + 2.5, lift + 3.9];
  // Stilts down to the ground under each of the corners and the middle of the long sides.
  const stilt = (lx, lz) => {
    const low = ground(lx, lz) - ground(0, 0) - 0.5;
    parts.box(0.26, lift - 0.05 - low, 0.26, PILE, at(lx, (lift - 0.05 + low) / 2, lz));
  };
  for (const sx of [-0.46, 0, 0.46]) for (const sz of [-0.44, 0.44]) stilt(sx * width, sz * depth);
  // Slanting timbers between them, along both sides.
  for (const lz of [-0.44 * depth, 0.44 * depth])
    for (const sx of [-1, 1]) {
      const low = Math.min(lift - 0.6, Math.max(ground(sx * 0.42 * width, lz) - ground(0, 0) + 0.12, -0.6));
      parts.beam(at(sx * 0.45 * width, low, lz), at(sx * 0.03 * width, lift - 0.26, lz), 0.12, PILE, 0.14);
    }
  // The beams the floor lies on.
  for (const sz of [-0.44, 0.44]) parts.box(width + 0.5, 0.2, 0.24, PILE, at(0, lift - 0.3, sz * depth));
  parts.box(width + 0.3, 0.22, depth + 0.3, PLANK, at(0, lift - 0.1, 0));
  obstacles.push(
    gabledHouse(parts, frame, {
      width,
      depth,
      base: lift,
      eave,
      ridge: ridge + 0.05,
      overhang: 0.45,
      ridgeAlong: 'x',
      walls: spot.paint,
      roof: index % 3 === 1 ? TURF : TAR,
      trim: WHITE,
      tiles: LAID,
    }),
  );
  // The deck in front of planks, with a rail of three bars, on stilts of its own.
  const deck = width * 0.86;
  const out = 1.9;
  for (let k = 0; k < 5; k++)
    parts.box(
      deck,
      0.12,
      out / 5 - 0.03,
      k % 2 ? PLANK : '#7d6043',
      at(0, lift - 0.07, depth / 2 + 0.17 + ((k + 0.5) * out) / 5),
    );
  for (const sx of [-0.4, 0, 0.4]) stilt(sx * width, depth / 2 + out - 0.1);
  parts.box(deck + 0.1, 0.18, 0.18, PILE, at(0, lift - 0.22, depth / 2 + out - 0.1));
  const edge = depth / 2 + out + 0.02;
  yield 'lofoten';
  for (const y of [0.4, 0.72]) parts.box(deck, 0.09, 0.05, WHITE, at(0, lift + y, edge));
  parts.box(deck + 0.1, 0.07, 0.16, WHITE, at(0, lift + 1.02, edge));
  for (const sx of [-0.42, -0.14, 0.14, 0.42])
    parts.box(0.1, 1.1, 0.1, WHITE, at(sx * width, lift + 0.44, edge - 0.03));
  const on = wallsOf(frame, { width, depth });
  const windows = [
    ...[0.06, 0.33].map(sx => ['front', sx * width]),
    ['left', 0],
    ['right', 0],
    ...[-0.25, 0.25].map(sx => ['back', sx * width]),
  ];
  boards(parts, frame, on, {
    width,
    depth,
    base: lift,
    eave,
    ridge: ridge + 0.05,
    walls: spot.paint,
    gaps: [
      gapFor('front', -width * 0.28, lift + 1, DOOR),
      ...windows.map(([side, along]) => gapFor(side, along, lift + 1.35, PANE)),
    ],
  });
  addDoor(parts, on.front(-width * 0.28, lift), { ...DOOR, pane: true, lit: true });
  addWallLamp(parts, on.front(-width * 0.28 + 0.85, lift + 1.95));
  windows.forEach(([side, along]) => addWindow(parts, on[side](along, lift + 1.35), PANE));
  // A pole of stockfish under the eaves.
  parts.box(width * 0.8, 0.07, 0.07, PLANK, at(0, eave - 0.3, depth / 2 + 0.3));
  for (const sx of [-0.38, 0.02, 0.38])
    parts.box(0.06, 0.06, 0.34, PLANK, at(sx * width, eave - 0.24, depth / 2 + 0.16));
  const half = Math.floor(width * 1.7) / 2;
  for (let k = -half; k <= half; k++)
    hang(parts, at(k * 0.3, eave - 0.32, depth / 2 + 0.3), 0.55 + (Math.abs(k * 7) % 3) * 0.05, k % 2);
  addChimney(parts, at(width * 0.3, ridge - 0.5, -0.8), {
    size: 0.56,
    from: 0.4,
    top: 1.2,
    color: STONE,
    collar: true,
  });
  return at(width * 0.3, ridge + 0.9, -0.8);
}

/** A wooden house on a stone footing, its long side to the road, with white frames round the windows. */
function* house(parts, obstacles, spot) {
  const frame = framer(spot);
  const { at, ground } = frame;
  const [width, depth, eave, ridge] = [7.2, 5.4, 3.4, 5.5];
  const corners = [-1, 1].flatMap(sx => [-1, 1].map(sz => ground((sx * width) / 2, (sz * depth) / 2)));
  const drop = ground(0, 0) - Math.min(...corners);
  addFooting(parts, frame, { width, depth, height: 0.3, out: 0.2, sink: 0.3 + drop, color: STONE });
  obstacles.push(
    gabledHouse(parts, frame, {
      width,
      depth,
      base: 0.2,
      eave: eave + 0.2,
      ridge: ridge + 0.05,
      overhang: 0.45,
      ridgeAlong: 'x',
      walls: spot.paint,
      roof: spot.roof,
      trim: WHITE,
      tiles: LAID,
    }),
  );
  const on = wallsOf(frame, { width, depth });
  boards(parts, frame, on, {
    width,
    depth,
    base: 0.3,
    eave: eave + 0.2,
    ridge: ridge + 0.05,
    walls: spot.paint,
    gaps: [
      gapFor('front', -1.6, 1.3, DOOR),
      ...[0.6, 2.4].map(lx => gapFor('front', lx, 1.9, PANE)),
      ...[-1.9, 0.4].map(lx => gapFor('back', lx, 1.9, PANE)),
      ...['left', 'right'].map(end => gapFor(end, 0, 3.9, PANE)),
    ],
  });
  addDoor(parts, on.front(-1.6, 0.3), { ...DOOR, step: STONE, rise: 0.3 });
  addWallLamp(parts, on.front(-0.7, 2.25));
  for (const lx of [0.6, 2.4]) addWindow(parts, on.front(lx, 1.9), PANE);
  for (const lx of [-1.9, 0.4]) addWindow(parts, on.back(lx, 1.9), PANE);
  for (const end of ['left', 'right']) addWindow(parts, on[end](0, 3.9), { ...PANE, width: 0.7, height: 0.8 });
  addChimney(parts, at(2, ridge - 0.45, -0.8), { size: 0.7, from: 0.4, top: 1.45, color: STONE, collar: true });
  return at(2, ridge + 1.2, -0.8);
}

/**
 * A spire on a square tower, its foot at the origin: slates that flare out over the tower at `reach` from its middle, turn into eight
 * sides, and run up to a point `height` above.
 */
function spireGeometry(reach, height) {
  const faces = new Faces();
  // Each ring is a square with its corners cut off by `cut` of its side: hardly at all at the foot, to a regular eight sides above.
  const ring = (half, cut, y) => {
    const inner = half * (1 - cut);
    return [
      [-inner, y, half],
      [inner, y, half],
      [half, y, inner],
      [half, y, -inner],
      [inner, y, -half],
      [-inner, y, -half],
      [-half, y, -inner],
      [-half, y, inner],
    ];
  };
  const rings = [
    [reach, 0.03, 0],
    [reach - 0.05, 0.03, 0.14],
    [reach * 0.74, 0.3, 0.62],
    [reach * 0.55, 0.586, 1.35],
    [reach * 0.3, 0.586, height * 0.6],
    [0.05, 0.586, height],
  ].map(args => ring(...args));
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const [a, b] = [rings[k], rings[k + 1]];
      faces.face([a[i], a[j], b[j], b[i]], [a[i][0] + a[j][0], 0.3, a[i][2] + a[j][2]], i % 2 ? TAR : toned(TAR, 1.18));
    }
  faces.face(rings[0], [0, -1, 0], toned(TAR, 0.7)).face(rings.at(-1), [0, 1, 0], TAR);
  return faces.geometry();
}

/** A white wooden church with a dark roof, a tower over its door with a spire, and a porch before it. */
function* church(parts, obstacles, spot) {
  const frame = framer(spot);
  const { at, local, ground } = frame;
  const { rotation } = spot;
  const [width, depth, eave, ridge] = [6.4, 8.2, 4.4, 8];
  // The nave, which ends inside the tower.
  const nave = { z: -0.9, width, depth };
  const drop = ground(0, 0) - Math.min(ground(-3.5, -5.5), ground(3.5, 5.5), ground(-3.5, 5.5), ground(3.5, -5.5));
  addFooting(parts, frame, { ...nave, height: 0.35, out: 0.25, sink: 0.35 + drop, color: STONE });
  gabledHouse(parts, frame, {
    ...nave,
    base: 0.3,
    eave,
    ridge,
    overhang: 0.4,
    walls: WHITE,
    roof: TAR,
    trim: WHITE,
    tiles: { ...LAID, courses: 6, pieces: 3 },
  });
  const on = wallsOf(frame, nave);
  const batten = toned(WHITE, 0.88);
  const tall = {
    width: 0.8,
    height: 1.75,
    style: { ...WINDOWS.town, frame: '#e4dfd0', border: 0.13, sill: WHITE },
    lit: true,
  };
  const rows = [-2.9, -0.7, 1.5];
  // The battens on the front wall lie behind the tower.
  addBattens(parts, on, {
    width,
    depth,
    base: 0.4,
    eave,
    ridge,
    color: batten,
    pitch: 0.5,
    gaps: [
      ...rows.flatMap(along => [gapFor('right', -along, 2.75, tall), gapFor('left', along, 2.75, tall)]),
      gapFor('back', 0, 5.2, { width: 0.8, height: 0.8 }),
      ['front', -1.75, 1.75, 0, 9],
    ],
  });
  addCornerBoards(parts, frame, { ...nave, base: 0.36, top: eave, color: '#ddd8c9', size: 0.24 });
  for (const along of rows) {
    addWindow(parts, on.right(-along, 2.75), tall);
    yield 'lofoten';
    addWindow(parts, on.left(along, 2.75), tall);
    // A little gabled board over each.
    for (const [side, way] of [
      ['right', -1],
      ['left', 1],
    ])
      for (const slant of [-1, 1])
        parts.box(0.66, 0.09, 0.14, WHITE, { ...on[side](way * along + slant * 0.27, 3.9), rz: -slant * 0.45 });
  }
  addWindow(parts, on.back(0, 5.2), { ...tall, width: 0.8, height: 0.8, style: { ...tall.style, bars: [1, 1] } });

  // The tower stands over the end with the door, a little narrower in its upper part, with a cornice under each.
  const tower = { z: 3.8, width: 3.4, depth: 3.4 };
  const [low, high] = [7.1, 10.2];
  const upper = { z: tower.z, width: 3, depth: 3 };
  parts.add(blockGeometry(tower.width, tower.depth, -0.2 - drop, low, { under: 0.8 }), WHITE, at(0, 0, tower.z));
  parts.add(
    blockGeometry(upper.width, upper.depth, low, high, { ground: false, under: 0.8 }),
    WHITE,
    at(0, 0, tower.z),
  );
  parts.box(3.75, 0.2, 3.75, '#ddd8c9', at(0, low + 0.04, tower.z));
  parts.box(3.4, 0.24, 3.4, '#ddd8c9', at(0, high - 0.1, tower.z));
  const faces = wallsOf(frame, tower);
  const above = wallsOf(frame, upper);
  addCornerBoards(parts, frame, { ...tower, base: 0, top: low - 0.05, color: '#ddd8c9', size: 0.24 });
  addCornerBoards(parts, frame, { ...upper, base: low + 0.13, top: high - 0.2, color: '#ddd8c9', size: 0.22 });
  const lines = (sides, half, from, to, open) => {
    for (const side of sides)
      for (let u = -half; u <= half + 0.01; u += 0.5)
        if (Math.abs(u) > open) {
          const place = side(u, (from + to) / 2);
          parts.box(0.07, to - from, 0.06, batten, place);
        }
  };
  lines([faces.front], 1.25, 3.9, low - 0.06, 0.6);
  lines([faces.left, faces.right], 1.25, 0.4, low - 0.06, -1);
  lines([above.front, above.back, above.left, above.right], 1, low + 0.14, high - 0.22, 0.6);
  addWindow(parts, faces.front(0, 5.3), { ...tall, height: 1.3 });
  // The openings of the bells, with louvres in them.
  for (const side of ['front', 'back', 'left', 'right']) {
    const open = above[side];
    parts.box(1.1, 1.6, 0.1, '#ddd8c9', open(0, 8.65));
    parts.box(0.82, 1.32, 0.12, '#39454a', open(0, 8.65));
    for (let k = 0; k < 4; k++) parts.box(0.8, 0.05, 0.2, '#8b9190', { ...open(0, 8.17 + k * 0.32), rx: 0.6 });
  }
  parts.add(spireGeometry(1.95, 6.2), null, at(0, high, tower.z));
  const tip = high + 6.1;
  parts.add(new THREE.OctahedronGeometry(0.16), '#c9a94e', at(0, tip + 0.1, tower.z));
  parts.box(0.09, 1.3, 0.09, '#c9a94e', at(0, tip + 0.75, tower.z));
  parts.box(0.6, 0.09, 0.09, '#c9a94e', at(0, tip + 0.98, tower.z));

  // The porch: a small gabled room before the tower with the doors in it, up two steps.
  const front = tower.z + tower.depth / 2;
  const porch = { z: front + 0.55, width: 2.5, depth: 1.3 };
  parts.add(blockGeometry(porch.width, porch.depth, -0.2 - drop, 2.9), WHITE, at(0, 0, porch.z));
  gabledPorch(parts, at(0, 0, porch.z), porch);
  const doors = wallsOf(frame, porch);
  addCornerBoards(parts, frame, { ...porch, base: 0.1, top: 2.85, color: '#ddd8c9', size: 0.2 });
  addDoor(parts, doors.front(0, 0.3), {
    width: 1.4,
    height: 2.2,
    color: '#7d2a20',
    frame: '#e4dfd0',
    step: STONE,
    rise: 0.3,
  });
  parts.box(0.04, 2.15, 0.05, '#5c1f18', doors.front(0, 1.4));
  for (const side of [-1, 1]) addWallLamp(parts, doors.front(side * 1.02, 2.35));
  obstacles.push({ ...local(0, nave.z), halfX: 3.6, halfZ: depth / 2 + 0.4, rotation, radius: 0 });
  obstacles.push({ ...local(0, 5), halfX: 1.9, halfZ: 1.95, rotation, radius: 0 });
}

/** The attic and the roof of the church's porch, `width` by `depth` round `place`. */
function gabledPorch(parts, place, { width, depth }) {
  parts.add(atticGeometry(width, depth, 2.88, 4.1), WHITE, place);
  addGableRoof(parts, place, {
    width,
    depth,
    eave: 2.88,
    ridge: 4.1,
    overhang: 0.22,
    thickness: 0.12,
    roof: TAR,
    trim: WHITE,
  });
}

/**
 * A rack for drying fish (hjell): a long frame of tall poles in pairs with cross poles between
 * them, hung with rows of stockfish in pairs, tied by the tails.
 */
function rack(parts, obstacles, spot) {
  const frame = framer(spot);
  const { at, local } = frame;
  const half = spot.length / 2;
  const posts = Math.round(spot.length / 2.6);
  // Each pair of poles stands 1.1 m apart at the foot and leans together at the top, which is
  // `lean` of its height.
  const lean = 0.17;
  const reach = y => 0.55 - lean * y;
  for (let k = 0; k <= posts; k++) {
    const lx = -half + (k * spot.length) / posts;
    for (const side of [-1, 1])
      parts.box(0.14, 3.3, 0.14, PILE, at(lx, 1.6, side * (0.55 - lean * 1.6), { rx: -side * lean }));
    parts.box(0.14, 0.14, 2 * reach(3.1), PILE, at(lx, 3.1, 0));
  }
  for (const y of [1.3, 1.95, 2.6]) {
    for (const side of [-1, 1]) {
      const lz = side * reach(y);
      parts.box(spot.length + 0.4, 0.09, 0.09, PLANK, at(0, y, lz));
      // The fish hang in pairs, a hand's width apart, the first of every pair a little shorter.
      for (let lx = -half + 0.2, n = 0; lx < half; lx += 0.24, n++)
        hang(parts, at(lx, y - 0.02, lz), 0.66 - (n % 2) * 0.08, n % 2);
    }
  }
  const [a, b] = [local(-half, 0), local(half, 0)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.9 });
}

/**
 * A small fishing boat with a white wheelhouse, at (x, z) afloat or aground, turned by `ry`,
 * `y` high at the waterline. Its length lies along local Z, bow to +Z. `length` is that of the hull
 * without its bow. Boats this small are the island's drawn smaller (see ships.js); they are boxes
 * if the model could not be had.
 */
function boat(parts, { x, z, y, ry, ashore = false }, { hull, cabin = WHITE, length = 5.4 }) {
  const size = (length + 1) / FISHING_BOAT.length;
  // Ashore it stands on its keel, let into the snow a little.
  const lift = ashore ? FISHING_BOAT.keel * size - 0.2 : 0;
  if (fishingBoat(parts, { x, z, y: y + lift, ry: ry + Math.PI }, { hull, size })) return;
  const frame = localFrame(x, z, ry);
  const at = (lx, ly, lz, extra = {}) => ({ ...frame(lx, lz), y: y + ly, ry, ...extra });
  // The hull stands a full metre out of the water, as a working boat's does.
  parts.box(1.9, 1.1, length, hull, at(0, 0.45, 0));
  // The pointed bow, a hair lower than the hull, so the snow on the two doesn't flicker where they meet.
  parts.box(1.3, 1.06, 1.3, hull, at(0, 0.45, length / 2 + 0.1, { ry: ry + Math.PI / 4 }));
  // A white stripe along each side, just proud of the hull.
  for (const side of [-1, 1]) parts.box(0.05, 0.14, length - 0.3, WHITE, at(side * 0.96, 0.8, -0.1));
  parts.box(1.3, 1, 1.7, cabin, at(0, 1.54, -0.7));
  parts.box(1.34, 0.34, 1.74, GLASS, at(0, 1.76, -0.7));
  parts.box(1.5, 0.1, 1.9, '#5b4a3d', at(0, 2.08, -0.7));
  parts.box(0.1, 2.4, 0.1, '#6f5843', at(0, 2.1, 0.9));
  parts.box(0.1, 0.1, 1.6, '#6f5843', at(0, 2.75, 0.35, { rx: 0.1 }));
}

/** The jetty: planks on piles, out over the shallows from the shore, with fishing boats along it. */
function* jetty(parts, obstacles) {
  const { jetty: spot } = LOFOTEN;
  const [root, tip] = [LOFOTEN.shore(-31, 153.5), spot.to];
  const [dx, dz] = [tip.x - root.x, tip.z - root.z];
  const length = Math.hypot(dx, dz);
  const heading = Math.atan2(dx, dz);
  const frame = localFrame(root.x, root.z, heading);
  // The deck stands well above the water and the shallows at its foot, like a pier.
  const deck = FJORD.level + 1.45;
  for (let along = 0; along <= length; along += 0.5) {
    if (along % 12 === 11.5) yield 'lofoten';
    const p = frame(0, along);
    parts.box(spot.width, 0.1, 0.44, Math.round(along * 2) % 3 ? PLANK : '#7a5d3f', {
      x: p.x,
      y: deck - 0.05,
      z: p.z,
      ry: heading,
    });
  }
  for (const side of [-1, 1]) {
    const [a, b] = [frame(side * (spot.width / 2 - 0.2), 0), frame(side * (spot.width / 2 - 0.2), length)];
    parts.beam({ ...a, y: deck - 0.22 }, { ...b, y: deck - 0.22 }, 0.18, PILE, 0.22);
  }
  for (let along = 1; along <= length; along += 3.5) {
    for (const side of [-1, 1]) {
      const p = frame(side * (spot.width / 2 - 0.2), along);
      const bottom = Math.min(terrainHeight(p.x, p.z), FJORD.level - 1.2) - 0.4;
      parts.box(0.26, deck - 0.2 - bottom, 0.26, PILE, { x: p.x, y: (deck - 0.2 + bottom) / 2, z: p.z });
      parts.box(0.3, 1.1, 0.3, PILE, { x: p.x, y: deck + 0.45, z: p.z });
    }
  }
  // Boats along both sides: red, blue and green hulls, bows to the shore.
  const hulls = ['#a5382b', '#3f6f8f', '#4f7a5a', '#d8a43f'];
  // Each is solid from its stern to its stem: a car can wade out in the shallows as far as the first of them.
  const moor = (lx, along, ry, looks) => {
    const p = frame(lx, along);
    boat(parts, { x: p.x, z: p.z, y: FJORD.level - 0.05, ry }, looks);
    const reach = looks.length / 2 - 0.35;
    const [a, b] = [frame(lx, along - reach), frame(lx, along + reach)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.85 });
  };
  yield 'lofoten';
  for (const [i, along] of [10, 19, 28].entries()) {
    const side = i % 2 ? 1 : -1;
    moor(side * 2.4, Math.min(along, length - 3), heading + Math.PI, { hull: hulls[i], length: 5.4 });
    yield 'lofoten';
  }
  moor(2.4, 5, heading, { hull: hulls[3], length: 4.6 });
}

/** A fishing boat pulled up on the beach, its bow to the water: nobody drives into it. */
function aground(parts, obstacles, bearing, hull) {
  const spot = LOFOTEN.shore(bearing, 156);
  const frame = localFrame(spot.x, spot.z, spot.rotation);
  // It rests on the ground, its keel at the height of the lowest ground under it.
  const low = Math.min(
    ...[-2.4, 0, 2.4].flatMap(lz => [-0.95, 0.95].map(lx => terrainHeight(frame(lx, lz).x, frame(lx, lz).z))),
  );
  boat(parts, { x: spot.x, z: spot.z, y: low + 0.1, ry: spot.rotation, ashore: true }, { hull, length: 4.6 });
  // Timbers from the ground to its sides hold it upright.
  for (const side of [-1, 1]) {
    for (const lz of [-1.2, 1]) {
      const [foot, top] = [frame(side * 1.3, lz * 1.15), frame(side * 0.68, lz)];
      parts.beam({ ...foot, y: terrainHeight(foot.x, foot.z) - 0.1 }, { ...top, y: low + 0.72 }, 0.11, PILE);
    }
  }
  const [a, b] = [frame(0, -2.2), frame(0, 2.4)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.15 });
}

/** The lighthouse on the knoll at the end of the shore: a white tower with a red lantern. */
function lighthouse(parts, obstacles) {
  const { x, z, rotation } = LOFOTEN.lighthouse;
  const y = terrainHeight(x, z);
  const frame = framer({ x, z, rotation });
  const { at } = frame;
  const low = Math.min(...[-1, 1].flatMap(sx => [-1, 1].map(sz => frame.ground(sx * 2.6, sz * 2.6)))) - y;
  parts.box(5.2, 0.9 - low, 5.2, STONE, at(0, (0.1 + 0.55 + low) / 2, 0));
  // Eight flat sides that lean in from the plinth up to the gallery, one of them facing +Z, with a red band round them.
  const [foot, head, wide, narrow] = [0.7, 10.4, 2, 1.35];
  const radius = up => wide + ((narrow - wide) * (up - foot)) / (head - foot);
  parts.add(drumGeometry(narrow, wide, foot, head, 8, { under: 1 }), WHITE, at(0, 0, 0));
  const band = drumGeometry(radius(6.8) + 0.04, radius(5.4) + 0.04, 5.4, 6.8, 8, { ground: false, eaves: false });
  parts.add(band, '#b8352a', at(0, 0, 0));
  parts.add(new THREE.CylinderGeometry(1.95, 1.45, 0.4, 8), '#3b3a38', at(0, 10.6, 0, { ry: rotation + Math.PI / 8 }));
  // The lamp room's glass, lit at night.
  parts.add(litAtNight(new THREE.CylinderGeometry(1.0, 1.0, 1.5, 8), 0.9), '#93a5a6', at(0, 11.6, 0));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    parts.box(0.12, 1.5, 0.12, '#b8352a', at(Math.cos(a) * 1.02, 11.6, Math.sin(a) * 1.02));
  }
  parts.add(new THREE.ConeGeometry(1.3, 1.2, 8), '#b8352a', at(0, 12.9, 0));
  // The door, and a small window on the stairs below the band and above it, leaning with the side they are in.
  const flat = Math.cos(Math.PI / 8);
  const lean = Math.atan(((wide - narrow) * flat) / (head - foot));
  const side = up => at(0, up, radius(up) * flat, { rx: -lean });
  addDoor(parts, side(0.8), { width: 0.85, height: 1.8, color: '#7d2a20', frame: '#b8352a', step: null });
  for (const up of [4.2, 8.6])
    addWindow(parts, side(up), { width: 0.4, height: 0.7, style: { ...WINDOWS.shed, frame: '#b8352a' }, lit: true });
  obstacles.push({ x, z, radius: 2.7 });
  return y;
}

/** The roads of packed snow: two pale ruts either side of a trodden middle, in one mesh. */
function* roads() {
  const geometries = [];
  for (const path of Object.values(LOFOTEN.roads)) {
    geometries.push(yield* ribbonSlices(path, 2.9, '#c6d2e8', { lift: 0.05 }));
    for (const offset of [-0.9, 0.9])
      geometries.push(yield* ribbonSlices(path, 0.38, '#aab8d3', { lift: 0.07, offset, across: 1 }));
  }
  return ribbonMesh(mergeGeometries(geometries));
}

export const buildLofoten = (scene, obstacles) => runToEnd(lofotenSlices(scene, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* lofotenSlices(scene, obstacles) {
  const parts = new PartsBuilder();
  ferryQuay(parts, obstacles, LOFOTEN_QUAY);
  yield 'lofoten';
  const chimneys = [];
  for (const [i, spot] of LOFOTEN.cabins.entries()) {
    chimneys.push(yield* cabin(parts, obstacles, spot, i));
    yield 'cabins';
  }
  yield 'lofoten';
  const smoking = [];
  for (const spot of LOFOTEN.houses) {
    smoking.push(yield* house(parts, obstacles, spot));
    yield 'houses';
  }
  yield 'lofoten';
  yield* church(parts, obstacles, LOFOTEN.church);
  yield 'lofoten';
  for (const spot of LOFOTEN.racks) {
    rack(parts, obstacles, spot);
    yield 'racks';
  }
  yield 'lofoten';
  yield* jetty(parts, obstacles);
  yield 'lofoten';
  aground(parts, obstacles, 9, '#3f6f8f');
  aground(parts, obstacles, -11, '#a5382b');
  yield 'lofoten';
  lighthouse(parts, obstacles);
  yield 'lofoten';
  snowOver(parts);
  yield 'lofoten';
  scene.add(yield* parts.meshSlices());
  yield 'lofoten';
  scene.add(yield* roads());
  // Smoke from a cabin and a house.
  const smokes = [chimneys[2], smoking[0]].map(origin => createSmoke(scene, origin, { rise: 6, size: 0.4 }));
  let time = 0;
  return {
    update(dt) {
      time += dt;
      for (const smoke of smokes) smoke.update(time);
    },
  };
}
