// The fishing hut: a small wooden hut on short stilts on the bank of the river, with a porch in
// front, a little jetty out over the water, a rowing boat pulled up on the bank, a bench to look
// at the river from and a fishing rod leaning against the wall. All of it is solid, so the car
// goes round.
import * as THREE from 'three';
import { FISHING } from '../layout.js';
import { terrainHeight, waterLevel } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { rowingBoat } from './boats.js';
import { framer } from './frame.js';
import { WINDOWS, addCornerBoards, addDoor, addLogStack, addWindow, gabledHouse, wallsOf } from './house.js';
import { cord, deckBoards, lappedBoards, sweep } from './timber.js';

const WALL = '#a97a52';
const DARK_WOOD = '#5f4532';
const PLANK = '#a8875f';
const POST = '#6f5843';
const ROOF = '#6d4a3a';
const GUNWALE = '#efe6cf';
/** The hut's windows: a cross of bars in white. */
const PANE = { ...WINDOWS.farmhouse, frame: GUNWALE, sill: GUNWALE };

/** The hut itself, on its stilts, with the porch, the steps and the rail round them. */
function buildHut(parts, obstacles) {
  const frame = framer(FISHING);
  const { at, ground } = frame;
  const [width, depth, floor] = [3.1, 2.6, 0.98];
  const world = (lx, ly, lz) => {
    const p = at(lx, ly, lz);
    return [p.x, p.y, p.z];
  };
  const squared = (from, to, [wide, high], color = POST, seed = 1) =>
    parts.add(
      sweep([world(...from), world(...to)], {
        radius: () => [wide / 2, high / 2],
        sides: 4,
        color,
        end: '#b89a72',
        worn: 0.17,
        seed,
      }),
    );
  const round = (from, to, radius, color = POST, seed = 1) =>
    parts.add(sweep([world(...from), world(...to)], { radius, sides: 8, color, end: '#b89a72', worn: 0.18, seed }));
  const foot = (lx, lz) => ground(lx, lz) - terrainHeight(FISHING.x, FISHING.z) - 0.35;
  const front = depth / 2 + 1.2;
  // Round stilts under the corners and the middle of each side, each on a flat stone, down into the
  // ground, with braces between them.
  for (const lx of [-1.4, 0, 1.4]) {
    for (const lz of [-1.2, 1.2]) {
      const bottom = foot(lx, lz);
      round([lx, bottom, lz], [lx, floor - 0.22, lz], 0.115, POST, lx + lz);
      parts.add(new THREE.CylinderGeometry(0.24, 0.29, 0.16, 8), '#98958a', at(lx, bottom + 0.36, lz));
    }
  }
  for (const lx of [-1.4, 1.4]) squared([lx, floor - 0.22, -1.42], [lx, floor - 0.22, front], [0.14, 0.18]);
  for (const lz of [-1.2, 1.2]) squared([-1.7, floor - 0.2, lz], [1.7, floor - 0.2, lz], [0.12, 0.16]);
  squared([-1.3, foot(-1.4, -1.2) + 0.5, -1.2], [-0.1, floor - 0.3, -1.2], [0.05, 0.11], '#836a50');
  squared([1.3, foot(1.4, -1.2) + 0.5, -1.2], [0.1, floor - 0.3, -1.2], [0.05, 0.11], '#836a50');
  // The floor, and the porch along the front, a little wider than the hut, of single boards.
  parts.box(width, 0.1, depth, DARK_WOOD, at(0, floor - 0.11, 0));
  parts.add(
    deckBoards([-width / 2 - 0.2, depth / 2 - 0.02], [width / 2 + 0.2, depth / 2 + 1.36], floor - 0.05, {
      along: true,
      pitch: 0.21,
      color: PLANK,
      seed: 5,
      uneven: 0.05,
    }),
    null,
    at(0, 0, 0),
  );
  const house = gabledHouse(parts, frame, {
    width,
    depth,
    base: floor - 0.06,
    eave: floor + 1.95,
    ridge: floor + 2.95,
    walls: '#7d5a3e',
    roof: ROOF,
    trim: DARK_WOOD,
    tiles: { courses: 7, pieces: 6, ridgeTiles: 6, tones: ['#7a5847', '#6b4c3c', '#846251', '#735243'] },
    overhang: 0.45,
    margin: 0,
  });
  const on = wallsOf(frame, { width, depth });
  const [low, eave] = [floor - 0.04, floor + 1.95];
  const boards = { pitch: 0.2, color: WALL, fade: 0.13 };
  parts.add(
    lappedBoards(width, low, eave, {
      ...boards,
      ridge: floor + 2.95,
      seed: 41,
      gaps: [
        [0.05, 1.05, low, floor + 1.72],
        [-1.12, -0.28, floor + 0.68, floor + 1.5],
      ],
    }),
    null,
    on.front(0, 0),
  );
  parts.add(
    lappedBoards(width, low, eave, {
      ...boards,
      ridge: floor + 2.95,
      seed: 42,
      gaps: [[-0.42, 0.42, floor + 0.7, floor + 1.5]],
    }),
    null,
    on.back(0, 0),
  );
  addWindow(parts, on.back(0, floor + 1.1), { width: 0.66, height: 0.6, style: PANE });
  for (const [k, side] of ['left', 'right'].entries()) {
    parts.add(
      lappedBoards(depth, low, eave, { ...boards, seed: 43 + k, gaps: [[-0.42, 0.42, floor + 0.7, floor + 1.5]] }),
      null,
      on[side](0, 0),
    );
    addWindow(parts, on[side](0, floor + 1.1), { width: 0.66, height: 0.6, style: PANE });
  }
  addCornerBoards(parts, frame, {
    width: width + 0.05,
    depth: depth + 0.05,
    base: low - 0.02,
    top: eave - 0.05,
    color: GUNWALE,
    size: 0.13,
  });
  // The door, with a window with shutters on the other side of the front.
  addDoor(parts, on.front(0.55, floor - 0.04), {
    width: 0.82,
    height: 1.62,
    color: '#3f7a88',
    frame: GUNWALE,
    step: null,
    pane: true,
  });
  addWindow(parts, on.front(-0.7, floor + 1.1), {
    width: 0.66,
    height: 0.62,
    style: PANE,
    shutters: '#3f7a88',
    lit: true,
  });
  // A stove pipe through the roof, off to one side so that it stands on a slope of it, with a cowl on it.
  parts.add(
    sweep([world(-0.9, floor + 2.2, -0.5), world(-0.9, floor + 3.5, -0.5)], {
      radius: 0.095,
      sides: 9,
      color: '#595e63',
      worn: 0.08,
    }),
  );
  parts.add(new THREE.CylinderGeometry(0.17, 0.2, 0.05, 10), '#3c4044', at(-0.9, floor + 2.62, -0.5));
  parts.add(new THREE.ConeGeometry(0.2, 0.13, 10), '#3c4044', at(-0.9, floor + 3.64, -0.5));
  for (const side of [-1, 1]) parts.box(0.02, 0.14, 0.02, '#3c4044', at(-0.9 + side * 0.07, floor + 3.54, -0.5));

  // Two steps down from the front of the porch, planks between two strings.
  for (const side of [-1.15, -0.35])
    squared([side, -0.12, depth / 2 + 2.12], [side, floor - 0.2, depth / 2 + 1.26], [0.06, 0.22]);
  [0.62, 0.32].forEach((top, k) =>
    squared(
      [-1.24, top - 0.03, depth / 2 + 1.53 + k * 0.35],
      [-0.26, top - 0.03, depth / 2 + 1.53 + k * 0.35],
      [0.3, 0.06],
      PLANK,
      k,
    ),
  );
  // The porch rail along the front and the sides, with a gap for the steps: posts down to the ground, and two rails.
  const lx = width / 2 + 0.05;
  for (const x of [-lx, lx]) round([x, foot(x, front), front], [x, floor + 0.94, front], 0.07, POST, x);
  for (const x of [-1.2, -0.2]) round([x, floor - 0.2, front], [x, floor + 0.9, front], 0.055, POST, x);
  // The side rails' tops lie a little lower than the front one's, on which they end.
  for (const [ax, az, bx, bz, top] of [
    [lx, front, -0.2, front, 0.88],
    [-lx, front, -1.2, front, 0.88],
    [lx, front, lx, depth / 2, 0.85],
    [-lx, front, -lx, depth / 2, 0.85],
  ]) {
    squared([ax, floor + top, az], [bx, floor + top, bz], [0.1, 0.05], PLANK);
    squared([ax, floor + top - 0.42, az], [bx, floor + top - 0.42, bz], [0.04, 0.08], PLANK, 2);
  }

  // The rod, leaning on the wall beside the door: a cork handle, a thin blank that bends a little, and a reel.
  const rod = [
    world(1.28, floor - 0.04, depth / 2 + 0.85),
    world(1.27, floor + 0.5, depth / 2 + 0.6),
    world(1.25, floor + 1.3, depth / 2 + 0.24),
    world(1.24, floor + 1.95, depth / 2 + 0.06),
  ];
  parts.add(sweep(rod.slice(0, 2), { radius: 0.024, sides: 6, color: '#b58f5e' }));
  parts.add(sweep(rod.slice(1), { radius: [0.014, 0.011, 0.006], sides: 5, color: '#4c4238' }));
  parts.add(
    new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10),
    '#8a8f93',
    at(1.24, floor + 0.3, depth / 2 + 0.72, { rz: Math.PI / 2 }),
  );
  // A bucket on the porch, a landing net hung by the window, and wood for the stove by the side wall.
  parts.add(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 12), '#5f8a96', at(-1.3, floor + 0.12, depth / 2 + 0.75));
  parts.add(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12), '#33484e', at(-1.3, floor + 0.285, depth / 2 + 0.75));
  parts.add(new THREE.TorusGeometry(0.19, 0.014, 5, 14), '#c9b78a', at(-1.32, floor + 1.45, depth / 2 + 0.09));
  parts.add(
    new THREE.ConeGeometry(0.17, 0.36, 8, 1),
    '#77845f',
    at(-1.32, floor + 1.27, depth / 2 + 0.1, { rx: Math.PI, sz: 0.3 }),
  );
  addLogStack(parts, on.right(-0.3, Math.max(foot(width / 2, 0) + 0.35, -0.2)), { width: 1.5, rows: 2 });

  obstacles.push({ ...house, ...frame.local(0, 0.65), halfX: width / 2 + 0.3, halfZ: depth / 2 + 1.4 });
}

/** The jetty: planks on posts running out over the water from the bank in front of the hut. */
function buildJetty(parts, obstacles) {
  const { from, to, width, lx } = FISHING.jetty;
  const { local, at, rotation } = framer(FISHING);
  const end = local(lx, to);
  const deck = waterLevel(end.x, end.z) + 0.55;
  const point = (x, y, z) => {
    const p = local(x, z);
    return [p.x, deck + y, p.z];
  };
  parts.add(
    deckBoards([lx - width / 2, from], [lx + width / 2, to], 0, {
      pitch: 0.23,
      color: PLANK,
      seed: 8,
      uneven: 0.07,
      thick: 0.06,
    }),
    null,
    at(0, 0, 0, { y: deck }),
  );
  for (const side of [-1, 1]) {
    const edge = lx + side * (width / 2 - 0.2);
    const bearer = { radius: () => [0.06, 0.09], sides: 4, color: POST, end: '#b89a72', worn: 0.17 };
    parts.add(sweep([point(edge, -0.15, from), point(edge, -0.15, to)], bearer));
    for (const [k, lz] of [from + 0.12, from + 2.8, from + 5.5, to - 0.12].entries()) {
      const p = local(edge, lz);
      const bottom = terrainHeight(p.x, p.z) - 0.5 - deck;
      // Round piles, dark as high as the water comes, the ones at the end standing up over the deck.
      const x = lx + side * (width / 2 + 0.06);
      const up = k === 3 ? 0.62 : 0.1;
      const pile = { sides: 8, worn: 0.18, seed: k + side };
      parts.add(sweep([point(x, bottom, lz), point(x, -0.4, lz)], { ...pile, radius: 0.115, color: '#4f4232' }));
      parts.add(
        sweep([point(x, -0.42, lz), point(x, up, lz)], { ...pile, radius: [0.115, 0.1], color: POST, end: '#c2a980' }),
      );
    }
  }
  for (const lz of [from + 0.12, from + 2.8, from + 5.5, to - 0.12]) {
    const cross = { radius: () => [0.045, 0.08], sides: 4, color: POST, worn: 0.17 };
    parts.add(
      sweep([point(lx - width / 2 - 0.1, -0.29, lz + 0.1), point(lx + width / 2 + 0.1, -0.29, lz + 0.1)], cross),
    );
  }
  // A rope made fast round the pile at the end, and what is over of it in a coil on the boards.
  const [px, pz] = [lx + width / 2 + 0.06, to - 0.12];
  for (const y of [0.34, 0.385]) {
    const [x, , z] = point(px, 0, pz);
    parts.add(new THREE.TorusGeometry(0.115, 0.022, 5, 12).rotateX(Math.PI / 2), '#c9b78a', { x, y: deck + y, z });
  }
  parts.add(
    cord(point(px - 0.1, 0.36, pz), point(px - 0.42, 0.03, pz - 0.25), { sag: 0.05, thick: 0.02, color: '#c9b78a' }),
  );
  for (const [k, r] of [0.2, 0.17, 0.14].entries()) {
    const [x, , z] = point(px - 0.55, 0, pz - 0.35);
    parts.add(new THREE.TorusGeometry(r, 0.022, 5, 14).rotateX(Math.PI / 2), '#c9b78a', {
      x,
      y: deck + 0.022 + k * 0.036,
      z,
    });
  }
  obstacles.push({ ...local(lx, (from + to) / 2), halfX: width / 2, halfZ: (to - from) / 2, rotation, radius: 0.1 });
}

/** A rowing boat drawn up on the bank, with the oars across the seats. */
function buildBoat(parts, obstacles) {
  const boat = FISHING.boat;
  // It lies along the slope of the bank, its bow down towards the water.
  const [stern, bow] = [-1.5, 1.5].map(k =>
    terrainHeight(boat.x + Math.sin(boat.rotation) * k, boat.z + Math.cos(boat.rotation) * k),
  );
  const turn = new THREE.Euler(Math.atan2(bow - stern, 3), boat.rotation + Math.PI, 0.09, 'YXZ');
  const base = new THREE.Matrix4().compose(
    new THREE.Vector3(boat.x, terrainHeight(boat.x, boat.z) - 0.14, boat.z),
    new THREE.Quaternion().setFromEuler(turn),
    new THREE.Vector3(0.86, 0.95, 0.86),
  );
  rowingBoat(parts, base, { hull: ['#2f6070', '#35697a', '#3b7282', '#3f7a88', GUNWALE], rail: '#8a6a49' });
  obstacles.push({ x: boat.x, z: boat.z, halfX: 0.75, halfZ: 1.7, rotation: boat.rotation, radius: 0 });
}

/** A bench by the water, with a back, facing the river. */
function buildBench(parts, obstacles) {
  const { at, local, rotation } = framer(FISHING.bench);
  const point = (lx, ly, lz) => {
    const p = at(lx, ly, lz);
    return [p.x, p.y, p.z];
  };
  const plank = (y, z, [wide, high], seed) =>
    parts.add(
      sweep([point(-0.86, y, z), point(0.86, y, z)], {
        radius: () => [wide, high],
        sides: 4,
        color: PLANK,
        end: '#c9ab7f',
        worn: 0.15,
        seed,
      }),
    );
  plank(0.46, 0.12, [0.1, 0.03], 1);
  plank(0.46, -0.1, [0.1, 0.03], 2);
  plank(0.72, -0.25, [0.02, 0.06], 3);
  plank(0.89, -0.28, [0.02, 0.06], 4);
  for (const lx of [-0.7, 0.7]) {
    parts.add(
      sweep([point(lx, -0.2, 0.16), point(lx, 0.43, 0.12)], { radius: 0.045, sides: 6, color: POST, worn: 0.15 }),
    );
    parts.add(
      sweep([point(lx, -0.2, -0.16), point(lx, 0.45, -0.18), point(lx, 0.96, -0.27)], {
        radius: [0.045, 0.045, 0.035],
        sides: 6,
        color: POST,
        worn: 0.15,
      }),
    );
    parts.add(sweep([point(lx, 0.4, 0.2), point(lx, 0.4, -0.2)], { radius: 0.035, sides: 4, color: POST }));
  }
  obstacles.push({ ...local(0, -0.05), halfX: 0.9, halfZ: 0.35, rotation, radius: 0 });
}

export function buildFishing(scene, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.015 });
  buildHut(parts, obstacles);
  buildJetty(parts, obstacles);
  buildBoat(parts, obstacles);
  buildBench(parts, obstacles);
  scene.add(parts.mesh());
}
