// The houses of the port town up the slope, its church and the harbour office (see HARBOUR.town in
// layout.js), as such towns by a cold sea have them: low brick houses with a gable over the door,
// tall ones with stepped gables, boarded houses with their gable to the street, rendered cottages with
// shutters, and square two-storeyed ones under a hipped roof; roofs of red and dark tiles, white
// frames, a door up a step or two. Each stands in a small garden behind a picket fence, a low wall or
// a hedge, with a path to the gate, flowers under the windows, and a shed, a bench, a boat turned
// over or a stack of pots for lobsters. The church is brick, with a slate spire on its tower. At night
// most of the windows are lit. How they are put together is in harbourkit.js.
import { HARBOUR } from '../layout.js';
import { framer } from './frame.js';
import { Faces, toned } from './house.js';
import { glowOf } from '../windowlight.js';
import {
  Building,
  STONE,
  TRIM,
  addBand,
  addBricks,
  addChimney,
  addCorners,
  addJoints,
  addLintel,
  addShutters,
  addStepGable,
  addSteps,
  panelDoor,
  slabOn,
} from './harbourkit.js';
import { addHippedRoof, addPipe, addSeat, glazed, paneLight, patch, wallOf } from './newtownwalls.js';

/** Bricks and tiles, and what the boards and the render of the houses are painted. */
const BRICK = { red: '#9a4d3b', dark: '#7d4236', brown: '#8f5a42' };
const TILE = { red: '#b2573a', dark: '#4d5256', brown: '#7c4a3a' };
const PLINTH = '#6f6660';
const FLOOR = 0.42;
/** The size of a house, and of its garden round it: how far to either side, back and front (its front is +Z). */
const HOUSE = { width: 6.4, depth: 7.6 };
const PLOT = { half: 4.8, back: -4.4, front: 6.6 };
const WAYS = ['front', 'back', 'left', 'right'];

/** What each house of HARBOUR.town.houses is: its kind, its walls, its roof, its door and shutters, and what goes round its garden. */
const HOUSES = [
  { kind: 'captain', wall: BRICK.red, roof: TILE.red, door: '#2f5d62', fence: 'pickets', yard: 'bench' },
  { kind: 'boarded', wall: '#d9d3c0', roof: TILE.dark, door: '#8e3b32', fence: 'pickets', yard: 'boat' },
  { kind: 'stepped', wall: BRICK.brown, roof: TILE.red, door: '#31513f', fence: 'wall', yard: 'pots' },
  { kind: 'villa', wall: '#e4dcc6', roof: TILE.dark, door: '#2f4a63', fence: 'hedge', yard: 'mast' },
  { kind: 'cottage', wall: '#e8e3d6', roof: TILE.red, door: '#35618a', fence: 'pickets', yard: 'line' },
  { kind: 'stepped', wall: BRICK.red, roof: TILE.dark, door: '#8a5a2c', fence: 'wall', yard: 'shed' },
  { kind: 'boarded', wall: '#a5493b', roof: TILE.dark, door: '#e2dccb', fence: 'pickets', yard: 'shed' },
  { kind: 'captain', wall: BRICK.dark, roof: TILE.brown, door: '#b9862f', fence: 'hedge', yard: 'boat' },
  { kind: 'boarded', wall: '#6f8b9a', roof: TILE.red, door: '#e2dccb', fence: 'pickets', yard: 'line' },
  { kind: 'cottage', wall: '#d9b768', roof: TILE.dark, door: '#4c6b3c', fence: 'wall', yard: 'bench' },
  { kind: 'captain', wall: BRICK.brown, roof: TILE.dark, door: '#2d4f73', fence: 'pickets', yard: 'shed' },
  { kind: 'cottage', wall: '#d3a493', roof: TILE.red, door: '#3b4a50', fence: 'hedge', yard: 'pots' },
  { kind: 'boarded', wall: '#7f9a72', roof: TILE.dark, door: '#8e3b32', fence: 'pickets', yard: 'mast' },
];

/** The windows of one house: `pane(u, v, w, h, more)` is one with a white frame and a cross of bars, its light its own. */
const windowsOf =
  (random, share = 0.68) =>
  (u, v, w, h, more = {}) =>
    glazed(u, v, w, h, {
      glow: paneLight(random() < share, random),
      frame: TRIM,
      bars: w > 0.8 ? [0.5] : [],
      rail: h > 1 ? 0.64 : null,
      deep: 0.13,
      ...more,
    });

/** The plinth under a house, let well into the ground on the slope. */
const plinth = (b, { x = 0, z = 0, width, depth }, color = PLINTH) =>
  b.both(
    [x - width / 2 - 0.05, -0.9, z - depth / 2 - 0.05],
    [x + width / 2 + 0.05, FLOOR, z + depth / 2 + 0.05],
    color,
    {
      shade: y => (y < 0 ? 0.62 : 1),
      open: ['bottom'],
    },
  );

/** Brickwork: a few bricks of other tones, an arch of upright bricks over each opening, and a band round it at each height of `bands`. */
function brickwork(b, box, openings, { base, top, color, random, bands = [], light = false }) {
  for (const name of WAYS) {
    addBricks(b.near, name, box, openings[name] ?? [], { base, top, color, random });
    for (const o of openings[name] ?? []) addLintel(b.near, name, box, o, light ? TRIM : toned(color, 0.78));
  }
  for (const [v, high, tone] of bands) {
    addBand(b.near, box, WAYS, v, high, tone, { openings });
    for (const name of WAYS) patch(b.far, wallOf(name, box), [...farBand(name, box, v), v + high], 0.04, tone);
  }
}
const farBand = (name, { width, depth }, v) => {
  const half = (name === 'front' || name === 'back' ? width : depth) / 2;
  return [-half, v, half];
};

/** A lamp by a door, with a warm light in it at night. */
function doorLamp(b, name, box, u, v) {
  const on = wallOf(name, box);
  slabOn(b.near, on, [u - 0.05, v, u + 0.05, v + 0.32], 0.1, '#33383b');
  const [ax, , az] = on.out;
  const at = on.at(u, v - 0.06, 0.16);
  const s = 0.09;
  b.near.box([at[0] - s, at[1] - 0.14, at[2] - s], [at[0] + s, at[1] + 0.12, at[2] + s], '#efe0b4', {
    glow: glowOf(1, 0),
  });
  b.near.box(
    [at[0] - s - 0.03, at[1] + 0.12, at[2] - s - 0.03],
    [at[0] + s + 0.03, at[1] + 0.17, at[2] + s + 0.03],
    '#33383b',
  );
  return [ax, az];
}

/** A dormer in the front slope of a roof whose ridge runs along X: a small gabled box `wide` with a window, its front at `front`, its walls from `low` up to `top`. */
function dormer(b, x, front, back, low, top, wide, { wall, roof, pane, random, trim = TRIM }) {
  const box = { x, z: (front + back) / 2, width: wide, depth: front - back };
  const ridge = top + wide * 0.42;
  const openings = { front: [pane(0, low + 0.42, wide - 0.5, top - low - 0.5, { bars: [0.5], rail: null })] };
  b.walls({ ...box, base: low, top, color: wall, openings, ridge, along: 'z', eaves: true });
  b.tiles({ ...box, eave: top, ridge, along: 'z', over: 0.2, ends: 0.16, courses: 3, color: roof, trim, random });
}

/** A low brick house along the street, with a gable of its own over the door in the middle of its front. */
function captain(b, spec, random) {
  const pane = windowsOf(random);
  const box = { ...HOUSE };
  const [top, ridge] = [3.45, 7.1];
  const front = [pane(-2.12, 1.15, 1.05, 1.5), pane(2.12, 1.15, 1.05, 1.5)];
  const openings = {
    front,
    back: [
      pane(-1.9, 1.15, 1.05, 1.4),
      pane(1.9, 1.15, 1.05, 1.4),
      panelDoor(0, FLOOR, 1.05, 2.1, { color: spec.door }),
    ],
    left: [pane(-2, 1.15, 1, 1.4), pane(1.7, 1.15, 1, 1.4), pane(0, 4.15, 0.95, 1.25)],
    right: [pane(-1.7, 1.15, 1, 1.4), pane(2, 1.15, 1, 1.4), pane(0, 4.15, 0.95, 1.25)],
  };
  plinth(b, box);
  b.walls({ ...box, base: FLOOR, top, color: spec.wall, openings, ridge, along: 'x', eaves: true });
  const roof = b.tiles({
    ...box,
    eave: top,
    ridge,
    along: 'x',
    over: 0.38,
    ends: 0.22,
    courses: 11,
    color: spec.roof,
    trim: TRIM,
    random,
  });
  // The gable over the door, a hand's breadth out from the front.
  const gable = { x: 0, z: HOUSE.depth / 2 - 1.42, width: 2.5, depth: 3 };
  const door = panelDoor(0, FLOOR, 1.2, 2.45, { color: spec.door, glow: paneLight(random() < 0.7, random) });
  const over = { front: [door, pane(0, 3.75, 1.05, 1.3)] };
  b.walls({ ...gable, base: FLOOR - 0.4, top: 4.7, color: spec.wall, openings: over, ridge: 6.3, along: 'z' });
  b.tiles({
    ...gable,
    eave: 4.7,
    ridge: 6.3,
    along: 'z',
    over: 0.22,
    ends: 0.2,
    courses: 4,
    color: spec.roof,
    trim: TRIM,
    random,
  });
  brickwork(b, box, openings, {
    base: FLOOR,
    top,
    color: spec.wall,
    random,
    bands: [[top - 0.62, 0.16, toned(spec.wall, 0.8)]],
  });
  for (const o of over.front) addLintel(b.near, 'front', gable, o, TRIM, { high: 0.2 });
  addBand(b.near, gable, ['front'], 3.35, 0.16, TRIM);
  for (const o of front) addShutters(b.near, 'front', box, o, spec.door, 0.4);
  addSteps(b.near, 'front', gable, 0, FLOOR);
  doorLamp(b, 'front', gable, 0.88, 2.5);
  for (const u of [-3.02, 3.02]) addPipe(b.near, 'front', box, u, top - 0.2);
  for (const x of [-2.5, 2.5]) {
    addChimney(b.near, x, 0, ridge - 0.7, ridge + 1, toned(spec.wall, 0.95), { wide: 0.55, deep: 0.8, pots: 1 });
    b.far.box([x - 0.28, ridge - 0.7, -0.4], [x + 0.28, ridge + 1, 0.4], spec.wall);
  }
  return { ridge, roof };
}

/** A tall narrow brick house, its front carried up in steps before the roof, with a door for goods and a beam to hoist them by at its top. */
function stepped(b, spec, random) {
  const pane = windowsOf(random);
  const box = { ...HOUSE };
  const [top, ridge] = [5.75, 8.55];
  const pale = '#d8d0bd';
  const upper = [-2.05, 0, 2.05].map(u => pane(u, 3.75, 1, 1.45));
  const openings = {
    front: [
      panelDoor(-2.05, FLOOR, 1.2, 2.5, { color: spec.door, glow: paneLight(random() < 0.7, random) }),
      pane(0, 1.1, 1.05, 1.7),
      pane(2.05, 1.1, 1.05, 1.7),
      ...upper,
      pane(0, 6.25, 0.9, 1.15, { rail: null }),
    ],
    back: [pane(-1.8, 1.1, 1, 1.4), pane(1.8, 1.1, 1, 1.4), pane(-1.8, 3.75, 1, 1.3), pane(1.8, 3.75, 1, 1.3)],
    left: [pane(-2, 1.1, 1, 1.5), pane(1.6, 3.75, 1, 1.3)],
    right: [pane(2, 1.1, 1, 1.5), pane(-1.6, 1.1, 1, 1.5), pane(0.2, 3.75, 1, 1.3)],
  };
  plinth(b, box);
  b.walls({ ...box, base: FLOOR, top, color: spec.wall, openings, ridge, along: 'z', eaves: true });
  b.tiles({
    ...box,
    z: -0.16,
    depth: HOUSE.depth - 0.36,
    eave: top,
    ridge,
    along: 'z',
    over: 0.32,
    ends: 0.14,
    courses: 9,
    color: spec.roof,
    trim: toned(spec.wall, 0.8),
    random,
  });
  for (const name of ['front', 'back']) {
    addStepGable(b.near, name, box, { top, ridge, count: 4, color: spec.wall, cap: pale });
    addStepGable(b.far, name, box, { top, ridge, count: 4, color: spec.wall, cap: pale });
  }
  const bands = [
    [3.2, 0.14, pale],
    [top - 0.36, 0.14, pale],
  ];
  brickwork(b, box, openings, { base: FLOOR, top, color: spec.wall, random, bands, light: true });
  addSteps(b.near, 'front', box, -2.05, FLOOR);
  doorLamp(b, 'front', box, -1.18, 2.55);
  // The beam over the window in the gable, with its hook.
  const z = HOUSE.depth / 2;
  b.near.box([-0.08, 7.72, z - 0.1], [0.08, 7.92, z + 0.95], '#5c4a38');
  b.near.box([-0.03, 7.4, z + 0.76], [0.03, 7.74, z + 0.82], '#3a3d3e');
  for (const u of [-3.6, 3.6]) addPipe(b.near, u < 0 ? 'left' : 'right', box, -3.6, top - 0.2);
  addChimney(b.near, 1.1, -2.4, ridge - 1.6, ridge + 0.95, toned(spec.wall, 0.95));
  b.far.box([0.75, ridge - 1.6, -2.7], [1.45, ridge + 0.95, -2.1], spec.wall);
  return { ridge };
}

/** A house of upright boards with its gable to the street, white corner boards and a porch on two posts. */
function boarded(b, spec, random) {
  const pane = windowsOf(random);
  const box = { ...HOUSE };
  const [top, ridge] = [3.5, 7.25];
  const paleWall = spec.wall === '#d9d3c0';
  const trim = paleWall ? '#6f7f86' : TRIM;
  const windows = { frame: TRIM, bars: [0.5] };
  const openings = {
    front: [
      panelDoor(-1.75, FLOOR, 1.15, 2.35, { color: spec.door, glow: paneLight(random() < 0.7, random) }),
      pane(0.35, 1.1, 1.05, 1.45, windows),
      pane(2.05, 1.1, 1.05, 1.45, windows),
      pane(-0.8, 4.05, 1, 1.35, windows),
      pane(0.8, 4.05, 1, 1.35, windows),
    ],
    back: [pane(-1.7, 1.1, 1.05, 1.4), pane(1.7, 1.1, 1.05, 1.4), pane(0, 4.05, 1, 1.3)],
    left: [pane(-2.2, 1.1, 1, 1.4), pane(0.2, 1.1, 1, 1.4), pane(2.4, 1.1, 1, 1.4)],
    right: [pane(-2.4, 1.1, 1, 1.4), pane(1.6, 1.1, 1, 1.4)],
  };
  plinth(b, box, STONE);
  b.walls({ ...box, base: FLOOR, top, color: spec.wall, openings, ridge, along: 'z', eaves: true });
  b.tiles({
    ...box,
    eave: top,
    ridge,
    along: 'z',
    over: 0.42,
    ends: 0.42,
    courses: 11,
    color: spec.roof,
    trim,
    random,
  });
  for (const name of WAYS) {
    const gable = name === 'front' || name === 'back';
    addJoints(b.near, name, box, openings[name], {
      base: FLOOR,
      top,
      ridge: gable ? ridge : null,
      color: toned(spec.wall, 0.72),
    });
    // A surround of boards to every window and door.
    const on = wallOf(name, box);
    for (const { u, v, w, h } of openings[name]) {
      const [a, c] = [u - w / 2, u + w / 2];
      slabOn(b.near, on, [a - 0.14, v - 0.02, a, v + h], 0.035, trim);
      slabOn(b.near, on, [c, v - 0.02, c + 0.14, v + h], 0.035, trim);
      slabOn(b.near, on, [a - 0.2, v + h, c + 0.2, v + h + 0.17], 0.06, trim);
    }
  }
  addCorners(b.near, box, FLOOR, top - 0.05, trim);
  addBand(b.near, box, ['front', 'back'], top - 0.02, 0.2, trim, { out: 0.045 });
  // The porch: a floor, two posts and a small roof with its gable to the front.
  const porch = { x: -1.75, z: HOUSE.depth / 2 + 0.72, width: 1.9, depth: 1.44 };
  b.near.box([-2.7, -0.5, HOUSE.depth / 2], [-0.8, FLOOR, HOUSE.depth / 2 + 1.35], '#8b7a62', { open: ['bottom'] });
  b.tiles({
    ...porch,
    eave: 2.95,
    ridge: 3.65,
    along: 'z',
    over: 0.2,
    ends: 0.1,
    courses: 3,
    color: spec.roof,
    trim,
    random,
  });
  for (const x of [-2.6, -0.9]) {
    b.near.box([x - 0.06, FLOOR, HOUSE.depth / 2 + 1.16], [x + 0.06, 3, HOUSE.depth / 2 + 1.28], trim);
    b.near.box([x - 0.03, FLOOR + 0.8, HOUSE.depth / 2], [x + 0.03, FLOOR + 0.88, HOUSE.depth / 2 + 1.18], trim);
  }
  b.near.box([-2.6, 2.86, HOUSE.depth / 2 + 1.17], [-0.9, 2.98, HOUSE.depth / 2 + 1.27], trim);
  const stoop = { ...box, depth: HOUSE.depth + 2.6 };
  addSteps(b.near, 'front', stoop, -1.75, FLOOR - 0.14, { wide: 1.2 });
  doorLamp(b, 'front', box, -0.92, 2.45);
  for (const [name, u] of [
    ['left', 3.5],
    ['right', -3.5],
  ])
    addPipe(b.near, name, box, u, top - 0.25, trim);
  addChimney(b.near, 0.5, -0.9, ridge - 0.9, ridge + 0.95, BRICK.dark);
  b.far.box([0.15, ridge - 0.9, -1.2], [0.85, ridge + 0.95, -0.6], BRICK.dark);
  return { ridge };
}

/** A rendered cottage along the street, long and low, with two dormers in its roof and shutters by its windows. */
function cottage(b, spec, random) {
  const pane = windowsOf(random);
  const box = { ...HOUSE };
  const [top, ridge] = [3.3, 6.85];
  const front = [pane(-2.05, 1.12, 1.1, 1.35), pane(2.05, 1.12, 1.1, 1.35)];
  const openings = {
    front: [panelDoor(0, FLOOR, 1.15, 2.4, { color: spec.door, glow: paneLight(random() < 0.7, random) }), ...front],
    back: [pane(-1.8, 1.12, 1.1, 1.3), pane(1.8, 1.12, 1.1, 1.3)],
    left: [pane(-1.8, 1.12, 1, 1.3), pane(1.8, 1.12, 1, 1.3), pane(0, 4, 0.95, 1.2)],
    right: [pane(-1.8, 1.12, 1, 1.3), pane(1.8, 1.12, 1, 1.3), pane(0, 4, 0.95, 1.2)],
  };
  plinth(b, box, '#57534f');
  b.walls({ ...box, base: FLOOR, top, color: spec.wall, openings, ridge, along: 'x', eaves: true });
  b.tiles({
    ...box,
    eave: top,
    ridge,
    along: 'x',
    over: 0.4,
    ends: 0.28,
    courses: 11,
    color: spec.roof,
    trim: TRIM,
    random,
  });
  for (const x of [-1.75, 1.75])
    dormer(b, x, HOUSE.depth / 2 - 0.55, 0.9, 3.7, 5.1, 1.55, { wall: TRIM, roof: spec.roof, pane, random });
  for (const o of front) addShutters(b.near, 'front', box, o, spec.door);
  for (const name of WAYS)
    for (const { u, v, w, h } of openings[name])
      if (name === 'left' || name === 'right')
        addLintel(b.near, name, box, { u, v, w, h }, TRIM, { high: 0.14, wide: 0.08 });
  addSteps(b.near, 'front', box, 0, FLOOR);
  // A little roof over the door on two brackets.
  const z = HOUSE.depth / 2;
  b.near.box([-0.95, 2.98, z - 0.05], [0.95, 3.08, z + 0.75], spec.roof);
  for (const x of [-0.78, 0.78]) b.near.box([x - 0.04, 2.6, z - 0.02], [x + 0.04, 2.98, z + 0.4], TRIM);
  doorLamp(b, 'front', box, 0.86, 2.4);
  for (const u of [-3.02, 3.02]) addPipe(b.near, 'front', box, u, top - 0.2);
  addChimney(b.near, 2.4, -0.4, ridge - 0.8, ridge + 0.9, BRICK.red);
  b.far.box([2.05, ridge - 0.8, -0.7], [2.75, ridge + 0.9, -0.1], BRICK.red);
  return { ridge };
}

/** A square house of two storeys under a hipped roof, rendered, with white blocks up its corners and a balcony of iron over the door. */
function villa(b, spec, random) {
  const pane = windowsOf(random, 0.75);
  const box = { ...HOUSE };
  const [top, pitch] = [5.9, 0.62];
  const tall = [-2.05, 2.05];
  const openings = {
    front: [
      panelDoor(0, FLOOR, 1.5, 2.55, { color: spec.door, double: true, glow: paneLight(true, random) }),
      ...tall.map(u => pane(u, 1, 1.05, 1.75)),
      ...tall.map(u => pane(u, 3.85, 1.05, 1.45)),
      pane(0, 3.42, 1.1, 1.95),
    ],
    back: [...tall.map(u => pane(u, 1, 1.05, 1.6)), ...tall.map(u => pane(u, 3.85, 1.05, 1.4))],
    left: [-2.2, 2.2].flatMap(u => [pane(u, 1, 1, 1.6), pane(u, 3.85, 1, 1.4)]),
    right: [-2.2, 2.2].flatMap(u => [pane(u, 1, 1, 1.6), pane(u, 3.85, 1, 1.4)]),
  };
  plinth(b, box, STONE);
  b.walls({ ...box, base: FLOOR, top, color: spec.wall, openings, eaves: true });
  addHippedRoof(b.near, { ...box, x: 0, z: 0, eave: top, pitch, over: 0.5, courses: 9, color: spec.roof });
  addHippedRoof(b.far, { ...box, x: 0, z: 0, eave: top, pitch, over: 0.5, courses: 1, color: spec.roof });
  addCorners(b.near, box, FLOOR, top - 0.3, TRIM, { wide: 0.32, out: 0.03, blocks: true });
  addBand(b.near, box, WAYS, 3.12, 0.16, TRIM);
  addBand(b.near, box, WAYS, top - 0.24, 0.24, TRIM, { out: 0.09 });
  for (const name of WAYS)
    for (const o of openings[name])
      if (o.v > 0.5) addLintel(b.near, name, box, o, TRIM, { high: 0.16, wide: 0.1, out: 0.05 });
  addSteps(b.near, 'front', box, 0, FLOOR, { wide: 1.9 });
  const z = HOUSE.depth / 2;
  b.near.box([-1, 3.18, z], [1, 3.34, z + 0.8], STONE);
  for (const x of [-0.94, -0.56, -0.19, 0.19, 0.56, 0.94])
    b.near.box([x - 0.02, 3.34, z + 0.72], [x + 0.02, 4.2, z + 0.76], '#33383b');
  b.near.box([-1, 4.18, z + 0.7], [1, 4.24, z + 0.78], '#33383b');
  for (const x of [-0.98, 0.98]) b.near.box([x - 0.02, 4.18, z], [x + 0.02, 4.24, z + 0.76], '#33383b');
  doorLamp(b, 'front', box, 1.05, 2.5);
  const ridge = top + 0.16 + (HOUSE.width / 2 + 0.5) * pitch;
  addChimney(b.near, 0.9, 0.2, ridge - 1.2, ridge + 0.75, BRICK.red);
  b.far.box([0.55, ridge - 1.2, -0.1], [1.25, ridge + 0.75, 0.5], BRICK.red);
  return { ridge };
}

const KINDS = { captain, stepped, boarded, cottage, villa };
/** Where the front door of each kind is along its front, which the path from the gate goes to. */
const DOOR = { captain: 0, stepped: -2.05, boarded: -1.75, cottage: 0, villa: 0 };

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

/** A shed of upright boards against the fence at the back of a garden, with a stack of split logs beside it. */
function shed(faces, x, z, y, color) {
  const [w, d] = [1.5, 2.1];
  const box = { x, z, width: w, depth: d };
  faces.box([x - w / 2, y - 0.4, z - d / 2], [x + w / 2, y + 1.95, z + d / 2], color, {
    shade: v => (v < y ? 0.7 : 1),
  });
  for (const name of WAYS)
    addJoints(faces, name, box, [], { base: y, top: y + 1.95, step: 0.3, color: toned(color, 0.7) });
  slabOn(faces, wallOf('front', box), [-0.4, y + 0.05, 0.4, y + 1.75], 0.04, toned(color, 1.2));
  const roof = [
    [x - w / 2 - 0.15, y + 1.9],
    [x + w / 2 + 0.15, y + 2.3],
  ];
  const ring = up => [
    [roof[0][0], roof[0][1] + up, z - d / 2 - 0.15],
    [roof[1][0], roof[1][1] + up, z - d / 2 - 0.15],
    [roof[1][0], roof[1][1] + up, z + d / 2 + 0.2],
    [roof[0][0], roof[0][1] + up, z + d / 2 + 0.2],
  ];
  const [low, high] = [ring(0), ring(0.09)];
  faces.face(high, [0, 1, 0], '#5b5f5f').face(low, [0, -1, 0], '#4a4038');
  const ways = [
    [0, 0, -1],
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
  ];
  ways.forEach((way, i) => faces.face([low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]], way, '#4a4f50'));
}

/** What goes round a garden from (x0, z0) to (x1, z1) in its frame: white pickets, a low wall of brick or a clipped hedge, down the slope with the ground (`level`). */
function fence(faces, kind, wall, [x0, z0], [x1, z1], level) {
  const long = Math.hypot(x1 - x0, z1 - z0);
  const [dx, dz] = [(x1 - x0) / long, (z1 - z0) / long];
  const pieces = Math.max(1, Math.round(long / 1.6));
  const at = t => [x0 + dx * t, z0 + dz * t];
  const side = [-dz, dx];
  /** A length of it from `s` to `e` along, between two heights over the ground, `thick` through. */
  const beam = (s, e, low, high, thick, color, open = false) => {
    const [p, q] = [at(s), at(e)];
    const [yp, yq] = [level(...p), level(...q)];
    const corner = ([x, z], y, k) => [x + side[0] * k, y, z + side[1] * k];
    const t = thick / 2;
    const quad = (k, way) =>
      faces.face(
        [
          [...corner(p, yp + low, k), 0.85],
          [...corner(q, yq + low, k), 0.85],
          corner(q, yq + high, k),
          corner(p, yp + high, k),
        ],
        way,
        color,
      );
    quad(t, [side[0], 0, side[1]]);
    quad(-t, [-side[0], 0, -side[1]]);
    faces.face(
      [corner(p, yp + high, t), corner(q, yq + high, t), corner(q, yq + high, -t), corner(p, yp + high, -t)],
      [0, 1, 0],
      toned(color, 1.06),
    );
    if (open) return;
    for (const [end, y, way] of [
      [p, yp, -1],
      [q, yq, 1],
    ])
      faces.face(
        [corner(end, y + low, t), corner(end, y + low, -t), corner(end, y + high, -t), corner(end, y + high, t)],
        [dx * way, 0, dz * way],
        color,
      );
  };
  if (kind === 'pickets') {
    for (let k = 0; k < pieces; k++) {
      const [s, e] = [(long * k) / pieces, (long * (k + 1)) / pieces];
      for (const v of [0.28, 0.66]) beam(s, e, v, v + 0.07, 0.04, '#d9d5c8', true);
      beam(Math.max(0, s - 0.05), s + 0.05, -0.2, 0.98, 0.1, TRIM);
    }
    beam(long - 0.05, long + 0.05, -0.2, 0.98, 0.1, TRIM);
    const count = Math.round(long / 0.26);
    for (let k = 0; k < count; k++) {
      const s = (long * (k + 0.5)) / count;
      const p = at(s);
      const y = level(...p);
      for (const way of [1, -1]) {
        const c = (a, v) => [p[0] + dx * a + side[0] * 0.035 * way, y + v, p[1] + dz * a + side[1] * 0.035 * way];
        faces.face(
          [c(-0.055, 0.1), c(0.055, 0.1), c(0.055, 0.8), c(0, 0.88), c(-0.055, 0.8)],
          [side[0] * way, 0, side[1] * way],
          TRIM,
        );
      }
    }
    return;
  }
  for (let k = 0; k < pieces; k++) {
    const [s, e] = [(long * k) / pieces, (long * (k + 1)) / pieces];
    const inner = k > 0 && k + 1 < pieces;
    if (kind === 'wall') {
      beam(s, e, -0.3, 0.62, 0.24, wall, inner);
      beam(s - (k ? 0 : 0.03), e + (k + 1 < pieces ? 0 : 0.03), 0.62, 0.7, 0.32, STONE, inner);
    } else beam(s, e, -0.1, 0.86 + (k % 2) * 0.05, 0.5, k % 2 ? '#5d7a41' : '#648246');
  }
}

/** The garden of a house: what goes round it, the gate, flowers under the windows, and one thing or another that its people keep there. */
function garden(b, spec, random, level) {
  const faces = b.near;
  const { half, back, front } = PLOT;
  const gate = DOOR[spec.kind];
  const wall = spec.kind === 'cottage' ? '#d8d2c2' : BRICK.brown;
  const g = 0.62;
  const run = (from, to) => fence(faces, spec.fence, wall, from, to, level);
  run([-half, front], [gate - g, front]);
  run([gate + g, front], [half, front]);
  run([half, front], [half, back]);
  run([half, back], [-half, back]);
  run([-half, back], [-half, front]);
  // The gate, shut, between two posts.
  const y = level(gate, front);
  const post = spec.fence === 'pickets' ? TRIM : STONE;
  for (const side of [-1, 1]) {
    const x = gate + side * g;
    faces.box([x - 0.12, y - 0.4, front - 0.12], [x + 0.12, y + 1.12, front + 0.12], post);
    faces.box([x - 0.17, y + 1.12, front - 0.17], [x + 0.17, y + 1.2, front + 0.17], toned(post, 0.85));
  }
  for (let k = 0; k < 5; k++) {
    const x = gate - 0.44 + k * 0.22;
    faces.box(
      [x - 0.05, y + 0.1, front - 0.03],
      [x + 0.05, y + 0.92, front + 0.02],
      spec.fence === 'pickets' ? spec.door : TRIM,
    );
  }
  faces.box([gate - 0.5, y + 0.3, front + 0.02], [gate + 0.5, y + 0.38, front + 0.06], TRIM);
  faces.box([gate - 0.5, y + 0.7, front + 0.02], [gate + 0.5, y + 0.78, front + 0.06], TRIM);
  // Beds along the front of the house, left and right of the door.
  const flowers = ['#7d8fc4', '#c77f9c', '#d9d3e4', '#cf6a58', '#dcb24c'];
  const z = HOUSE.depth / 2 + 0.5;
  for (const [a, e] of [
    [-3.1, gate - (spec.kind === 'boarded' ? 1.2 : 1.35)],
    [gate + (spec.kind === 'boarded' ? 1.2 : 1.35), 3.1],
  ]) {
    if (e - a < 0.7) continue;
    faces.box([a, -0.3, z - 0.45], [e, 0.09, z + 0.35], '#5e4b38', { open: ['bottom'] });
    const count = Math.round((e - a) / 0.62);
    for (let k = 0; k < count; k++) {
      const x = a + ((e - a) * (k + 0.5)) / count;
      const bloom = (k + count) % 2 === 0;
      const [r, high] = [0.27 + random() * 0.09, 0.42 + random() * 0.3];
      addBush(
        faces,
        x,
        0.05,
        z - 0.05,
        r,
        high,
        bloom ? flowers[Math.floor(random() * flowers.length)] : '#5d7a41',
        random() * 6,
      );
    }
  }
  // A shrub or two in the corners by the fence.
  for (const [x, dz] of [
    [half - 0.75, front - 0.85],
    [-half + 0.75, back + 1.2],
  ])
    addBush(
      faces,
      x,
      level(x, dz),
      dz,
      0.55 + random() * 0.15,
      0.9 + random() * 0.5,
      ['#6c8a4a', '#5a7746', '#7f9450'][Math.floor(random() * 3)],
      random() * 6,
    );
  const [sx, sz] = [half - 0.8, 0];
  if (spec.yard === 'shed')
    shed(faces, half - 0.88, -2.6, level(half - 0.9, -2.6), ['#6f7f86', '#8a5a3e'][Math.floor(random() * 2)]);
  if (spec.yard === 'bench') addSeat(faces, 2.2, front - 1.4, 0, -1, level(2.2, front - 1.4));
  if (spec.yard === 'boat') {
    const at = [2.55, front - 1.05];
    addUpturnedBoat(faces, at[0], level(...at), at[1], 3.6, ['#35618a', '#8e3b32'][Math.floor(random() * 2)]);
  }
  if (spec.yard === 'pots')
    for (const [dx, dy, dz] of [
      [0, 0, 0],
      [0.85, 0, 0.05],
      [1.7, 0, -0.04],
      [0.4, 0.38, 0],
      [1.25, 0.38, 0.03],
    ])
      addPot(faces, 1.5 + dx, level(2, front - 0.8) + 0.02 + dy, front - 0.8 + dz, dy ? '#6a7f8a' : '#5c6f5a');
  if (spec.yard === 'line') {
    // Two posts with a line between them, and the washing on it.
    const [a, e] = [-3.4, 2.7];
    const row = sz + 1.2;
    for (const dz of [a, e]) {
      const foot = level(sx, dz + row);
      faces.box([sx - 0.05, foot - 0.2, dz + row - 0.05], [sx + 0.05, foot + 2, dz + row + 0.05], TRIM);
      faces.box([sx - 0.4, foot + 1.9, dz + row - 0.03], [sx + 0.4, foot + 1.97, dz + row + 0.03], TRIM);
    }
    const top = level(sx, row) + 1.92;
    const cloths = ['#efece2', '#7f9dba', '#c77f6c', '#efece2', '#d9c07a', '#8aa58a'];
    cloths.forEach((color, k) => {
      const at = a + row + 0.7 + k * 0.85;
      const x = sx + (k % 2 ? 0.34 : -0.34);
      faces.box([x - 0.012, top - 0.55 - (k % 3) * 0.12, at - 0.32], [x + 0.012, top, at + 0.32], color);
    });
    for (const x of [sx - 0.34, sx + 0.34])
      faces.box([x - 0.008, top, a + row], [x + 0.008, top + 0.016, e + row], '#b9b5a8');
  }
  if (spec.yard === 'mast') {
    // A white mast with a long pennant in the wind off the sea.
    const [mx, mz] = [half - 0.9, front - 1.9];
    const foot = level(mx, mz);
    b.both([mx - 0.06, foot - 0.2, mz - 0.06], [mx + 0.06, foot + 7.6, mz + 0.06], TRIM);
    b.near.box([mx - 0.1, foot + 7.6, mz - 0.1], [mx + 0.1, foot + 7.74, mz + 0.1], '#c9a24a');
    const [y0, y1, reach] = [foot + 7.2, foot + 7.52, 2.2];
    for (const way of [1, -1]) {
      b.near.face(
        [
          [mx + 0.06, y0, mz + 0.01 * way],
          [mx + 0.06, y1, mz + 0.01 * way],
          [mx + reach / 2, y1 - 0.16, mz + 0.2 + 0.01 * way],
          [mx + reach / 2, y0 + 0.02, mz + 0.2 + 0.01 * way],
        ],
        [0, 0, way],
        '#b8473a',
      );
      b.near.face(
        [
          [mx + reach / 2, y0 + 0.02, mz + 0.2 + 0.01 * way],
          [mx + reach / 2, y1 - 0.16, mz + 0.2 + 0.01 * way],
          [mx + reach, y0 + 0.02, mz + 0.06 + 0.01 * way],
        ],
        [0, 0, way],
        '#e9e5da',
      );
    }
  }
}

/** A house on its plot facing the road, with its garden. */
function house(near, far, obstacles, spot, spec, random) {
  const frame = framer(spot);
  const b = new Building();
  const y = frame.at(0, 0, 0).y;
  const level = (x, z) => frame.ground(x, z) - y;
  const { ridge } = KINDS[spec.kind](b, spec, random);
  garden(b, spec, random, level);
  b.into(near, far, frame.at(0, 0, 0));
  const { x, z, rotation } = spot;
  obstacles.push({
    x,
    z,
    halfX: HOUSE.width / 2 + 0.2,
    halfZ: HOUSE.depth / 2 + 0.2,
    rotation,
    radius: 0.1,
    tall: ridge,
  });
  // The garden is solid up to its fence: low, so the camera looks over it.
  const middle = (PLOT.back + PLOT.front) / 2;
  obstacles.push({
    ...frame.local(0, middle),
    halfX: PLOT.half,
    halfZ: (PLOT.front - PLOT.back) / 2,
    rotation,
    radius: 0.1,
  });
}

/** The tall pointed head over a church window or door: a field of stone with the arch in it. */
function pointedHead(faces, name, box, { u, v, w, h }, color, rise = 0.8) {
  const on = wallOf(name, box);
  const [a, c, y] = [u - w / 2, u + w / 2, v + h];
  const arch = (out, d, tone, up = 0) =>
    faces.face(
      [
        [...on.at(a - out, y - 0.01, d), 0.9],
        [...on.at(c + out, y - 0.01, d), 0.9],
        on.at(c + out * 0.8, y + rise * 0.45 + up * 0.5, d),
        on.at(u, y + rise + up, d),
        on.at(a - out * 0.8, y + rise * 0.45 + up * 0.5, d),
      ],
      on.out,
      tone,
    );
  arch(0.16, 0.035, color, 0.2);
  arch(0, 0.05, '#3f4a50');
  for (const [p, q] of [
    [a - 0.16, a],
    [c, c + 0.16],
  ])
    patch(faces, on, [p, v - 0.05, q, y], 0.035, color);
  slabOn(faces, on, [a - 0.2, v - 0.16, c + 0.2, v - 0.02], 0.09, color);
}

/** The church on its shelf above the street: a brick nave under slates, with buttresses between its windows, and at the street end a tower with a spire. */
function church(near, far, obstacles, random) {
  const spot = HARBOUR.town.church;
  const frame = framer(spot);
  const b = new Building();
  const [brick, slate] = [BRICK.red, '#474e54'];
  const nave = { x: 0, z: -1.6, width: 7, depth: 11.6 };
  const [top, ridge] = [5.4, 9.6];
  const lit = () => paneLight(random() < 0.85, random);
  const tall = u =>
    glazed(u, 1.7, 0.95, 2.1, { glow: lit(), frame: '#4b5357', bars: [0.5], rail: 0.5, deep: 0.22, sill: false });
  const openings = {
    left: [-3.9, -1.3, 1.3, 3.9].map(tall),
    right: [-3.9, -1.3, 1.3, 3.9].map(tall),
    back: [
      glazed(0, 2, 1.3, 2.7, { glow: lit(), frame: '#4b5357', bars: [0.33, 0.67], rail: 0.5, deep: 0.22, sill: false }),
    ],
    front: [],
  };
  plinth(b, nave, STONE);
  b.walls({ ...nave, base: FLOOR, top, color: brick, openings, ridge, along: 'z', eaves: true });
  b.tiles({
    ...nave,
    eave: top,
    ridge,
    along: 'z',
    over: 0.35,
    ends: 0.3,
    courses: 13,
    color: slate,
    trim: STONE,
    random,
  });
  for (const name of ['left', 'right', 'back']) {
    addBricks(b.near, name, nave, openings[name], { base: FLOOR, top, color: brick, random, each: 0.4 });
    for (const o of openings[name]) pointedHead(b.near, name, nave, o, '#cfc7b4');
  }
  for (const side of ['left', 'right']) {
    const on = wallOf(side, nave);
    for (const u of [-5.5, -2.6, 0, 2.6, 5.5]) {
      slabOn(b.near, on, [u - 0.24, -0.6, u + 0.24, 2.9], 0.55, brick, { shade: [0.8, 1] });
      slabOn(b.near, on, [u - 0.28, 2.9, u + 0.28, 3], 0.6, STONE);
      slabOn(b.near, on, [u - 0.24, 3, u + 0.24, 4.5], 0.24, brick);
      slabOn(b.near, on, [u - 0.28, 4.5, u + 0.28, 4.6], 0.3, STONE);
    }
  }
  // The tower: three stages, each a little in from the one below, louvres where its bell hangs, and the spire.
  const tower = { x: 0, z: 5.7, width: 3.9, depth: 3.9 };
  const door = panelDoor(0, FLOOR, 1.5, 2.6, {
    color: '#4a3a2c',
    frame: '#cfc7b4',
    double: true,
    glow: paneLight(true, random),
  });
  plinth(b, tower, STONE);
  b.walls({
    ...tower,
    base: FLOOR,
    top: 6.2,
    color: brick,
    openings: { front: [door, glazed(0, 4.3, 0.7, 1.3, { glow: lit(), frame: '#4b5357', deep: 0.22, sill: false })] },
  });
  const upper = { ...tower, width: 3.6, depth: 3.6 };
  const louvre = { u: 0, v: 7.5, w: 1.15, h: 2, deep: 0.25, far: '#3a3f42' };
  louvre.lay = (faces, wall) => {
    patch(faces, wall, [-0.575, 0, 0.575, 2], 0, '#26292b');
    for (let k = 0; k < 6; k++)
      patch(faces, wall, [-0.575, k * 0.33 + 0.04, 0.575, k * 0.33 + 0.24], 0.06, '#6c6458', [1.05], [0.6]);
  };
  b.walls({
    ...upper,
    base: 6.2,
    top: 10.6,
    color: brick,
    openings: Object.fromEntries(WAYS.map(name => [name, [louvre]])),
  });
  const stone = '#cfc7b4';
  b.near.box([-2.05, 6.12, tower.z - 2.05], [2.05, 6.36, tower.z + 2.05], stone);
  b.both([-1.98, 10.6, tower.z - 1.98], [1.98, 10.86, tower.z + 1.98], stone);
  for (const name of WAYS) {
    pointedHead(b.near, name, upper, louvre, stone, 0.6);
    addBricks(b.near, name, upper, [louvre], { base: 6.3, top: 10.6, color: brick, random, each: 0.5 });
  }
  pointedHead(b.near, 'front', tower, door, stone, 0.95);
  addCorners(b.near, tower, FLOOR, 6.1, stone, { wide: 0.3, blocks: true });
  // Eight sides of slate from the square of the tower up to a point, in bands of two tones.
  const levels = [
    [10.86, 1.95],
    [11.5, 1.55],
    [14.6, 0.86],
    [18.4, 0.05],
  ];
  const ring = ([y, r]) =>
    Array.from({ length: 8 }, (_, k) => {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      const out = y < 11 ? 1.06 : 1;
      return [Math.cos(a) * r * out, y, tower.z + Math.sin(a) * r * out];
    });
  for (const faces of [b.near, b.far])
    for (let i = 0; i + 1 < levels.length; i++) {
      const [low, high] = [ring(levels[i]), ring(levels[i + 1])];
      for (let k = 0; k < 8; k++) {
        const j = (k + 1) % 8;
        const way = [low[k][0] + low[j][0], 0.6, low[k][2] + low[j][2] - 2 * tower.z];
        faces.face([low[k], low[j], high[j], high[k]], way, toned(slate, i % 2 ? 1.12 : 0.98));
      }
    }
  b.both([-0.04, 18.3, tower.z - 0.04], [0.04, 19.6, tower.z + 0.04], '#c9a24a');
  // A cockerel on it, turned to the wind off the sea.
  b.near.box([-0.42, 19.2, tower.z - 0.03], [0.36, 19.42, tower.z + 0.03], '#c9a24a');
  b.near.box([0.2, 19.4, tower.z - 0.03], [0.36, 19.62, tower.z + 0.03], '#c9a24a');
  addSteps(b.near, 'front', tower, 0, FLOOR, { wide: 2.1, count: 3 });
  for (const u of [-1.3, 1.3]) {
    addBush(b.near, u * 1.75, 0, 8.05, 0.42, 1.1, '#54713f', u);
    doorLamp(b, 'front', tower, u, 2.6);
  }
  b.into(near, far, frame.at(0, 0, 0));
  const { rotation } = spot;
  obstacles.push({ ...frame.local(0, 0.35), halfX: 4.05, halfZ: 8, rotation, radius: 0.1, tall: ridge });
}

/** The harbour office at the gate to the container quay: brick with bands of stone, two storeys, and a square tower with a room of windows at its top. */
function office(near, far, obstacles, random) {
  const spot = HARBOUR.town.office;
  const frame = framer(spot);
  const b = new Building();
  const [brick, stone] = [BRICK.dark, '#d3cbb8'];
  const box = { x: -0.6, z: 0, width: 11.4, depth: 7.5 };
  const [top, ridge] = [6.5, 9.3];
  const pane = windowsOf(random, 0.7);
  const across = [-4.4, -2.2, 2.2];
  const openings = {
    front: [
      panelDoor(0, FLOOR, 1.6, 2.65, { color: '#2f4a63', double: true, frame: stone, glow: paneLight(true, random) }),
      ...across.map(u => pane(u, 1.05, 1.15, 1.75)),
      ...[...across, 0].map(u => pane(u, 4, 1.15, 1.6)),
    ],
    back: [-4, -1.4, 1.4, 4].flatMap(u => [pane(u, 1.05, 1.15, 1.7), pane(u, 4, 1.15, 1.5)]),
    left: [-2, 2].flatMap(u => [pane(u, 1.05, 1.15, 1.7), pane(u, 4, 1.15, 1.5)]),
    right: [pane(2.6, 1.05, 0.9, 1.7), pane(2.6, 4, 0.9, 1.5)],
  };
  plinth(b, box, STONE);
  b.walls({ ...box, base: FLOOR, top, color: brick, openings, ridge, along: 'x', eaves: true });
  b.tiles({
    ...box,
    eave: top,
    ridge,
    along: 'x',
    over: 0.4,
    ends: 0.3,
    courses: 9,
    color: TILE.red,
    trim: stone,
    random,
  });
  brickwork(b, box, openings, {
    base: FLOOR,
    top,
    color: brick,
    random,
    light: true,
    bands: [
      [3.3, 0.18, stone],
      [top - 0.42, 0.18, stone],
    ],
  });
  addSteps(b.near, 'front', box, 0, FLOOR, { wide: 2.2, count: 3 });
  for (const u of [-1.25, 1.25]) doorLamp(b, 'front', box, u, 2.6);
  addChimney(b.near, -4.6, 0.6, ridge - 1, ridge + 0.9, brick);
  // The tower, standing out of the end by the quay, the lookout's room with glass all round it and a roof to a point.
  const tower = { x: 4.7, z: 0.3, width: 3.7, depth: 3.7 };
  const slit = v => pane(0, v, 0.8, 1.4, { rail: null });
  plinth(b, tower, STONE);
  b.walls({
    ...tower,
    base: FLOOR,
    top: 11.6,
    color: brick,
    openings: { front: [slit(1.4), slit(4.4), slit(8)], right: [slit(4.4), slit(8)], back: [slit(8)], left: [] },
  });
  for (const name of WAYS)
    addBricks(b.near, name, tower, [{ u: 0, v: 0, w: 1, h: 10 }], {
      base: FLOOR,
      top: 11.6,
      color: brick,
      random,
      each: 0.45,
    });
  addCorners(b.near, tower, FLOOR, 11.4, stone, { wide: 0.28, blocks: true });
  b.both([2.62, 11.6, -1.78], [6.78, 11.84, 2.38], stone);
  const room = { ...tower, width: 3.8, depth: 3.8 };
  const wide = () =>
    glazed(0, 12.55, 3.3, 1.25, { glow: paneLight(true, random), frame: TRIM, bars: [0.25, 0.5, 0.75], deep: 0.1 });
  b.walls({
    ...room,
    base: 11.84,
    top: 14,
    color: '#e3ddcc',
    openings: Object.fromEntries(WAYS.map(name => [name, [wide()]])),
  });
  // The gallery's rail round the room, and the roof.
  const r = 2.55;
  for (const [x0, z0, x1, z1] of [
    [-r, -r, r, -r],
    [-r, r, r, r],
    [-r, -r, -r, r],
    [r, -r, r, r],
  ]) {
    for (const v of [12.25, 12.62])
      b.near.box(
        [tower.x + x0 - 0.025, v, tower.z + z0 - 0.025],
        [tower.x + x1 + 0.025, v + 0.05, tower.z + z1 + 0.025],
        '#dcd8cc',
      );
    for (let k = 0; k < 4; k++) {
      const [x, z] = [tower.x + x0 + ((x1 - x0) * k) / 4, tower.z + z0 + ((z1 - z0) * k) / 4];
      b.near.box([x - 0.025, 11.84, z - 0.025], [x + 0.025, 12.65, z + 0.025], '#dcd8cc');
    }
  }
  b.near.box([tower.x - r, 11.72, tower.z - r], [tower.x + r, 11.86, tower.z + r], STONE);
  addHippedRoof(b.near, { ...room, eave: 14, pitch: 0.95, over: 0.45, courses: 6, color: TILE.red });
  addHippedRoof(b.far, { ...room, eave: 14, pitch: 0.95, over: 0.45, courses: 1, color: TILE.red });
  b.both([tower.x - 0.04, 16.3, tower.z - 0.04], [tower.x + 0.04, 19.4, tower.z + 0.04], '#dcd8cc');
  // The yard of the mast in front, and shrubs under the windows.
  b.near.box([tower.x - 0.9, 18.2, tower.z - 0.03], [tower.x + 0.9, 18.27, tower.z + 0.03], '#dcd8cc');
  for (const x of [-5.6, -4.4, -3.2, -2.1]) addBush(b.near, x, 0, 4.25, 0.42, 0.8 + random() * 0.2, '#5d7a41', x);
  b.into(near, far, frame.at(0, 0, 0));
  const { x, z, rotation } = spot;
  obstacles.push({ x, z, halfX: 6.6, halfZ: 4.6, rotation, radius: 0.1, tall: ridge });
}

/**
 * Every house of the town, its church and the office, into the builders `near` and `far` of where each stands:
 * `stand(spot)` answers those. Their solid shapes go to `obstacles`. Yields after each.
 */
export function* townHouseSlices(stand, obstacles, random) {
  for (const [k, spot] of HARBOUR.town.houses.entries()) {
    const { near, far } = stand(spot);
    house(near, far, obstacles, spot, HOUSES[k % HOUSES.length], random);
    yield 'houses';
  }
  const by = stand(HARBOUR.town.church);
  church(by.near, by.far, obstacles, random);
  yield 'church';
  const at = stand(HARBOUR.town.office);
  office(at.near, at.far, obstacles, random);
  yield 'office';
}

/** Where a garden's gate is, and its size, in the frame of each house: for the ground round it (see quayground.js). */
export const GARDENS = HARBOUR.town.houses.map((spot, k) => ({
  spot,
  gate: DOOR[HOUSES[k % HOUSES.length].kind],
  ...PLOT,
}));
