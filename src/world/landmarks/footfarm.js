// The farm in the foothills: a yard of four sides, with a house at the back, a barn with a great
// door on one side, a cowshed with a goat on its roof on the other and a gate arch in front, and
// room in the middle for the lorry to drive in and turn. A dung heap, a hand pump, a trailer, a
// farmer, a cat and hens (see chickens.js) are about it; a fenced paddock with a trough and a hay
// rack lies a little way off for the horses, and a pig sty with a shelter for three pigs (see
// herds.js) stands by the barn.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS, FOOTWORK } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { createFences } from '../fences.js';
import { mudGeometry, wet } from '../mudhole.js';
import { framer } from './frame.js';
import {
  WINDOWS,
  addBand,
  addBarnDoors,
  addBattens,
  addCornerBoards,
  addDoor,
  addDownpipe,
  addLogStack,
  addWallLamp,
  addWaterButt,
  addWindow,
  gabledHouse,
  tiledRoofGeometry,
  wallsOf,
} from './house.js';
import { lappedBoards, sweep } from './timber.js';
import { heaped, point, pump, timber, trough } from './yardkit.js';
import { cottage } from './farms.js';
import { POSES } from '../people.js';
import { catSitting, handsOfPerson, modelledAnimal, person, place, standingAnimal } from './footfolk.js';

const STONE = '#9a978a';
const WOOD = '#8d7a5c';
const HAY = '#d9c071';
const STRAW = [HAY, '#cdb261', '#e0ca80', '#c2a655'];
const OAK = '#6f5238';
const BOARD = '#e0d4b8';

/**
 * The gate arch in `frame`: two plastered pillars on feet of stone, and across them an oak beam with
 * braces under it and a small tiled roof along it to keep the rain off.
 */
function gateway(parts, frame) {
  for (const side of [-1, 1]) {
    const x = side * 4.2;
    parts.box(0.98, 1.0, 0.98, STONE, frame.at(x, 0.1, 0));
    parts.box(0.8, 3.1, 0.8, '#e9d9b0', frame.at(x, 1.95, 0));
    // Corner stones, long and short by turns, and a cap.
    for (let k = 0; k < 6; k++) {
      for (const cx of [-1, 1])
        for (const cz of [-1, 1]) {
          const [w, d] = (k + (cx * cz > 0 ? 1 : 0)) % 2 ? [0.3, 0.2] : [0.2, 0.3];
          parts.box(
            w,
            0.36,
            d,
            k % 3 ? '#aca797' : '#9f9a8a',
            frame.at(x + cx * (0.412 - w / 2), 0.82 + k * 0.42, cz * (0.412 - d / 2)),
          );
        }
    }
    parts.box(1.06, 0.16, 1.06, '#b3ad9d', frame.at(x, 3.42, 0));
    // Braces up from the pillar to the beam, and one either way across it to carry the eaves.
    timber(parts, frame, [side * 3.82, 2.72, 0], [side * 2.95, 3.55, 0], [0.16, 0.16], OAK, side);
    timber(parts, frame, [x, 3.95, -0.62], [x, 3.95, 0.62], [0.16, 0.16], OAK, side + 3);
  }
  timber(parts, frame, [-4.85, 3.68, 0], [4.85, 3.68, 0], [0.34, 0.36]);
  timber(parts, frame, [-4.95, 4.38, 0], [4.95, 4.38, 0], [0.12, 0.16]);
  for (let k = -3; k <= 3; k++) timber(parts, frame, [k * 1.4, 3.8, 0], [k * 1.4, 4.36, 0], [0.14, 0.14], OAK, k);
  // The roof lies along the beam, its eaves out over either side.
  parts.add(
    tiledRoofGeometry(0.9, 9.4, 4.12, 4.5, {
      overhang: 0.28,
      thickness: 0.08,
      courses: 3,
      pieces: 15,
      ridgeTiles: 16,
      tones: ['#a5503c', '#b05a44', '#984735', '#aa5540'],
      trim: OAK,
      gutter: '#7d6a50',
      pick: (course, piece) => Math.abs(Math.sin(course * 12.9 + piece * 78.2)),
    }),
    null,
    frame.at(0, 0, 0, { ry: frame.rotation + Math.PI / 2 }),
  );
}

/** The dung heap in `frame`: dark and lumpy, straw forked over it, inside a low wall of boards on two sides, a fork stuck in it. */
function dungHeap(parts, frame) {
  parts.add(
    heaped(5, ['#4c3827', '#5a4430', '#6a5236', '#86703f'], 3),
    null,
    frame.at(0, 0.1, 0, { sx: 1.6, sy: 1.02, sz: 1.5 }),
  );
  for (let k = 0; k < 14; k++) {
    const [a, r] = [k * 2.4, 0.5 + (k % 5) * 0.28];
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const y = 0.1 + 1.02 * Math.sqrt(1 - (r / 1.62) ** 2);
    parts.add(
      sweep(
        [point(frame, x - 0.16, y, z), point(frame, x, y + 0.09, z + 0.04), point(frame, x + 0.2, y - 0.02, z + 0.1)],
        { radius: 0.02, sides: 3, color: '#cdb86e' },
      ),
    );
  }
  timber(parts, frame, [0.55, 0.7, 0.35], [0.95, 2.15, 0.75], [0.05, 0.05], '#a58a64');
}

/** The farm trailer in `frame`, its drawbar to the back (-Z): plank sides between stakes on an iron frame, two tyred wheels, and hay left in it. */
function hayTrailer(parts, frame) {
  const { at } = frame;
  for (const x of [-0.6, 0.6]) timber(parts, frame, [x, 0.72, -2.05], [x, 0.72, 2.05], [0.12, 0.16], '#39423c');
  parts.box(2.2, 0.08, 4, '#7d6a4c', at(0, 0.85, 0));
  for (let k = 0; k < 3; k++) {
    const y = 1.0 + k * 0.24;
    for (const side of [-1, 1])
      timber(
        parts,
        frame,
        [side * 1.08, y, -2.02],
        [side * 1.08, y, 2.02],
        [0.05, 0.21],
        k === 1 ? '#527d4c' : '#4a7446',
        k + side,
      );
    for (const end of [-1, 1])
      timber(
        parts,
        frame,
        [-1.08, y, end * 2.0],
        [1.08, y, end * 2.0],
        [0.05, 0.21],
        k === 1 ? '#527d4c' : '#4a7446',
        k + end,
      );
  }
  for (const side of [-1, 1])
    for (const z of [-1.95, -0.65, 0.65, 1.95])
      timber(parts, frame, [side * 1.14, 0.78, z], [side * 1.14, 1.68, z], [0.07, 0.09], '#33502f', z);
  parts.add(heaped(11, STRAW, 2), null, at(0, 1.42, 0.15, { sx: 0.98, sy: 0.62, sz: 1.75 }));
  for (const x of [-1.24, 1.24]) {
    parts.add(
      new THREE.TorusGeometry(0.45, 0.17, 8, 18),
      '#2c302e',
      at(x, 0.62, 0.4, { ry: frame.rotation + Math.PI / 2, sz: 0.85 }),
    );
    parts.add(new THREE.CylinderGeometry(0.33, 0.33, 0.16, 14), '#b8573d', at(x, 0.62, 0.4, { rz: Math.PI / 2 }));
    parts.add(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 8), '#39423c', at(x, 0.62, 0.4, { rz: Math.PI / 2 }));
  }
  timber(parts, frame, [0, 0.62, 0.4], [0.001, 0.62, 0.41], [2.2, 0.1], '#39423c');
  timber(parts, frame, [-0.55, 0.7, -2.0], [0, 0.6, -3.9], [0.09, 0.12], '#39423c');
  timber(parts, frame, [0.55, 0.7, -2.0], [0, 0.6, -3.9], [0.09, 0.12], '#39423c', 2);
  timber(parts, frame, [0, -0.1, -3.6], [0, 0.62, -3.6], [0.08, 0.08], '#39423c', 3);
}

/** The point `out` metres off a wall from `place` on it. */
const along = (place, out) => ({
  x: place.x + Math.sin(place.ry) * out,
  y: place.y,
  z: place.z + Math.cos(place.ry) * out,
});

/** A frame at the middle of `spot`'s local (lx, lz), turned to `rotation`, standing on the ground there. */
const turned = (frame, lx, lz, rotation) => framer({ ...frame.local(lx, lz), rotation });

/** Builds it all at once (see footFarmSlices). */
export const buildFootFarm = (group, obstacles) => runToEnd(footFarmSlices(group, obstacles));

/** Builds the farm, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* footFarmSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.03 });
  const yard = framer(FOOTHILLS.farm);
  const { rotation } = yard;
  const box = (frame, lx, lz, halfX, halfZ) => ({
    ...frame.local(lx, lz),
    halfX,
    halfZ,
    rotation: frame.rotation,
    radius: 0,
  });

  // The house at the back, facing into the yard.
  const chimney = cottage(parts, obstacles, yard, 0, -15.5, { walls: '#e9d9b0', roof: '#a5503c' });

  yield 'farm';
  // The barn on the east side, its great door onto the yard: battened boards on a foot of stone under dark
  // tiles, with the loft's hatch open on the hay, a window in each side and a lamp over the door.
  const barn = turned(yard, 17.5, -2, rotation - Math.PI / 2);
  const barnSize = { width: 8, depth: 9 };
  obstacles.push(
    gabledHouse(parts, barn, {
      ...barnSize,
      base: -0.8,
      eave: 4.4,
      ridge: 7.7,
      walls: '#8a6a4a',
      roof: '#5f5b54',
      trim: BOARD,
      tiles: { courses: 9, pieces: 7, ridgeTiles: 8, tones: ['#6a5a50', '#735f53', '#5f534b', '#6e5e55'] },
    }),
  );
  yield 'farm';
  {
    const on = wallsOf(barn, barnSize);
    addBand(parts, on, { ...barnSize, low: -0.7, high: 0.42, out: 0.1, color: STONE, gaps: [['front', -2.05, 2.05]] });
    addBattens(parts, on, {
      ...barnSize,
      base: 0.42,
      eave: 4.4,
      ridge: 7.7,
      color: '#997a55',
      pitch: 0.62,
      gaps: [
        ['front', -2.1, 2.1, 0, 3.85],
        ['front', -0.85, 0.85, 4.75, 6.15],
        ['right', 0.95, 2.05, 1.95, 3.05],
        ['left', 0.95, 2.05, 1.95, 3.05],
        ['back', -0.6, 0.6, 4.9, 5.9],
      ],
    });
    addCornerBoards(parts, barn, { ...barnSize, base: 0.42, top: 4.4, color: BOARD });
    addBarnDoors(parts, on.front(0, 0.05), { width: 3.8, height: 3.5, color: '#7a4a34', trim: BOARD });
    addWallLamp(parts, on.front(0, 4.32));
    // The loft: a dark hatch full of hay, a beam out over it with a wheel for hoisting.
    addWindow(parts, on.front(0, 5.45), {
      width: 1.35,
      height: 1.15,
      style: { ...WINDOWS.shed, frame: BOARD, glass: '#3b2e22' },
      lit: false,
    });
    yield 'farm';
    parts.add(heaped(3, STRAW, 1), null, barn.at(0, 5.04, 4.52, { sx: 0.62, sy: 0.22, sz: 0.2 }));
    yield 'farm';
    timber(parts, barn, [0, 6.6, 4.2], [0, 6.6, 5.6], [0.16, 0.2]);
    parts.add(
      new THREE.TorusGeometry(0.13, 0.035, 5, 12),
      '#39352f',
      barn.at(0, 6.36, 5.4, { ry: barn.rotation + Math.PI / 2 }),
    );
    parts.add(
      sweep([point(barn, 0.02, 6.4, 5.52), point(barn, 0.05, 4.9, 5.5), point(barn, 0.02, 4.1, 5.52)], {
        radius: 0.02,
        sides: 4,
        color: '#cbbd97',
      }),
    );
    for (const side of ['left', 'right'])
      addWindow(parts, on[side](1.5, 2.5), {
        width: 0.9,
        height: 0.75,
        style: { ...WINDOWS.shed, frame: BOARD, bars: [1, 1] },
      });
    addWindow(parts, on.back(0, 5.4), { width: 0.9, height: 0.75, style: { ...WINDOWS.shed, frame: BOARD } });
    addLogStack(parts, on.right(-2.4, -0.05), { width: 2.6, rows: 5 });
  }

  yield 'farm';
  // The cowshed on the west side, long and low, lime-washed under old red tiles, with a goat standing on its roof.
  const shed = turned(yard, -15.5, 1, rotation + Math.PI / 2);
  const shedSize = { width: 11, depth: 5.2 };
  obstacles.push(
    gabledHouse(parts, shed, {
      ...shedSize,
      base: -0.8,
      eave: 2.6,
      ridge: 4.2,
      overhang: 0.5,
      ridgeAlong: 'x',
      walls: '#e2d6ba',
      roof: '#9c5640',
      trim: OAK,
      tiles: { courses: 7, pieces: 13, ridgeTiles: 16, tones: ['#9c5640', '#a65f47', '#8f4d3a', '#a0644c'] },
    }),
  );
  yield 'farm';
  {
    const on = wallsOf(shed, shedSize);
    const doors = [-3.2, 0.8];
    addBand(parts, on, {
      ...shedSize,
      low: -0.7,
      high: 0.5,
      out: 0.07,
      color: '#a8a293',
      gaps: doors.map(x => ['front', x - 0.82, x + 0.82]),
    });
    addBand(parts, on, { ...shedSize, low: 2.4, high: 2.62, out: 0.09, color: OAK, sides: ['front', 'back'] });
    for (const [k, x] of doors.entries()) {
      addDoor(parts, on.front(x, 0), {
        width: 1.4,
        height: 1.9,
        color: '#5f7f63',
        frame: OAK,
        step: '#9a978a',
        rise: 0.06,
      });
      // Two leaves, one over the other: the upper ledged and hooked back, or shut.
      parts.box(1.42, 0.05, 0.06, OAK, { ...on.front(x, 1.0), ...along(on.front(x, 1.0), 0.09) });
      for (const y of [0.35, 0.75, 1.3, 1.65])
        parts.box(0.62, 0.05, 0.03, '#2f302c', { ...on.front(x, y), ...along(on.front(x - 0.36, y), 0.09) });
      parts.box(0.12, 0.12, 0.04, '#cfc4a4', { ...on.front(x, 2.15), ...along(on.front(x, 2.15), 0.03) });
      if (k) addWallLamp(parts, on.front(x - 1.15, 2.05));
    }
    const pane = { ...WINDOWS.farmhouse, frame: '#f3eee0' };
    addWindow(parts, on.front(3.8, 1.55), { width: 1.1, height: 0.8, style: pane, lit: true });
    addWindow(parts, on.front(-1.2, 1.55), { width: 0.9, height: 0.7, style: pane });
    for (const x of [-3.4, 0, 3.4]) addWindow(parts, on.back(x, 1.55), { width: 0.9, height: 0.7, style: pane });
    addDoor(parts, on.right(0, 0), { width: 1.1, height: 1.95, color: '#6e533a', frame: OAK, step: null });
    addWindow(parts, on.right(0, 3.15), { width: 0.6, height: 0.55, style: { ...WINDOWS.shed, frame: OAK } });
    addWindow(parts, on.left(0, 3.1), { width: 0.6, height: 0.55, style: { ...WINDOWS.shed, frame: OAK } });
    addWindow(parts, on.left(0, 1.55), { width: 1.1, height: 0.8, style: pane });
    addDownpipe(parts, on.front(5.3, 0), { up: 2.2, out: 0.42 });
    addWaterButt(parts, on.right(-1.9, 0));
  }
  const roof = shed.at(2.6, 4.46, 0);
  const goat = { x: roof.x, y: roof.y, z: roof.z, facing: [Math.cos(shed.rotation), -Math.sin(shed.rotation)] };
  yield 'farm';
  const modelled = modelledAnimal('goat', '#e8e2d4', goat);
  if (modelled) group.add(modelled);
  else standingAnimal(parts, 'goat', goat);

  yield 'farm';
  // The gate arch in front, wide enough and high enough for the lorry.
  const arch = turned(yard, 0, 13.5, rotation);
  gateway(parts, arch);
  for (const x of [-4.2, 4.2]) obstacles.push({ ...arch.local(x, 0), radius: 0.55 });

  yield 'farm';
  // A dung heap against the cowshed, a hand pump against the barn, and a trailer left by the house.
  const heap = turned(yard, -13.2, 9.2, rotation);
  dungHeap(parts, heap);
  obstacles.push({ ...yard.local(-13.2, 9.2), radius: 1.7 });
  const well = turned(yard, 12.2, -2, rotation - Math.PI / 2);
  yield 'farm';
  pump(parts, well);
  obstacles.push(box(well, 0, 0, 0.95, 0.5));
  const trailer = turned(yard, -14, -13.5, rotation + 0.3);
  yield 'farm';
  hayTrailer(parts, trailer);
  obstacles.push(box(trailer, 0, 0, 1.3, 2.2));

  yield 'farm';
  // The farmer by the door with a pail, and the cat on the doorstep.
  const farmer = yard.local(-3.5, -11.4);
  const dressed = {
    jacket: '#6b8e4e',
    shirt: true,
    braces: '#5b4636',
    trousers: '#5a5246',
    boots: '#3f4a3a',
    hat: '#5b4636',
    hairstyle: 'bald',
    beard: true,
    hair: '#9c9993',
    pose: POSES.pail,
  };
  const grip = handsOfPerson(dressed).r;
  place(
    parts,
    person(dressed)
      .box(0.26, 0.28, 0.26, '#8e9ea0', { x: grip.x, y: grip.y - 0.2, z: grip.z })
      .geometry(),
    {
      ...farmer,
      y: yard.ground(-3.5, -11.4),
      ry: rotation,
    },
  );
  obstacles.push({ ...farmer, radius: 0.4 });
  const step = yard.local(2.4, -12.1);
  catSitting(parts, { ...step, y: yard.ground(2.4, -12.1) + 0.3, ry: rotation + 0.4 });

  yield 'farm';
  // The paddock: a ring of fence with a gate on the side towards the yard, a trough and a hay rack.
  const fences = createFences();
  const { paddock, sty } = FOOTWORK.farm;
  const fenceRadius = 14.5;
  const posts = 36;
  const ring = (centre, radius, count) =>
    Array.from({ length: count }, (_, k) => {
      const a = (k / count) * Math.PI * 2;
      const [x, z] = [centre.x + Math.cos(a) * radius, centre.z + Math.sin(a) * radius];
      return { x, z, y: terrainHeight(x, z) };
    });
  const toYard = Math.atan2(FOOTHILLS.farm.z - paddock.z, FOOTHILLS.farm.x - paddock.x);
  const gate = Math.round((toYard / (Math.PI * 2)) * posts + posts) % posts;
  fences.add(ring(paddock, fenceRadius, posts), { closed: true, gates: [gate, (gate + 1) % posts] });
  fences.add(ring(sty, sty.radius, 14), { closed: true });
  const across = Math.PI / 2 - toYard;
  const drink = framer({
    x: paddock.x + Math.cos(toYard) * 11.4,
    z: paddock.z + Math.sin(toYard) * 11.4,
    rotation: across,
  });
  trough(parts, drink, 2.4, 0.8, 0.6, '#7d8a86');
  obstacles.push(box(drink, 0, 0, 1.2, 0.5));
  // The rack: hay between two slanting sides of rails, on crossed legs.
  const rack = framer({ x: paddock.x - Math.cos(toYard) * 11, z: paddock.z - Math.sin(toYard) * 11, rotation: across });
  for (const x of [-1.15, 1.15])
    for (const lean of [-1, 1])
      timber(parts, rack, [x, -0.2, -lean * 0.36], [x, 1.78, lean * 0.46], [0.1, 0.1], WOOD, x + lean);
  for (const lean of [-1, 1]) {
    for (const [y, z] of [
      [0.82, 0.07],
      [1.7, 0.43],
    ])
      timber(parts, rack, [-1.3, y, lean * z], [1.3, y, lean * z], [0.07, 0.09], WOOD, y);
    for (let k = -4; k <= 4; k++)
      timber(parts, rack, [k * 0.25, 0.82, lean * 0.07], [k * 0.25, 1.7, lean * 0.43], [0.035, 0.035], WOOD, k);
    yield 'farm';
  }
  parts.add(heaped(14, STRAW, 2), null, rack.at(0, 1.42, 0, { sx: 1.14, sy: 0.72, sz: 0.36 }));
  obstacles.push(box(rack, 0, 0, 1.3, 0.45));

  yield 'farm';
  // The sty by the barn: churned mud, and a shelter at the back of it.
  const mud = new THREE.Mesh(
    mudGeometry({
      ...sty,
      radius: sty.radius - 0.7,
      seed: 61,
      lift: 0.05,
      colors: { mud: '#7a6044', dark: '#4f3b29', churned: '#8c7550' },
    }),
    wet,
  );
  mud.receiveShadow = true;
  group.add(mud);
  const roofed = framer({ x: sty.x, z: sty.z, rotation });
  // Low walls of boards round three sides of it, dark inside, under a lean-to roof of tin.
  parts.box(3.1, 2, 1.5, '#4d3b2b', roofed.at(0, 0.5, -3.72)).box(3.1, 0.3, 0.7, '#4d3b2b', roofed.at(0, 1.59, -3.32));
  const sides = wallsOf(roofed, { x: 0, z: -3.72, width: 3.1, depth: 1.5 });
  const planks = { pitch: 0.24, color: '#8f7050', fade: 0.15, out: 0.028 };
  parts.add(
    lappedBoards(3.1, -0.1, 1.74, { ...planks, seed: 31, gaps: [[-0.95, 0.35, -0.2, 1.15]] }),
    null,
    sides.front(0, 0),
  );
  parts.add(lappedBoards(3.1, -0.1, 1.44, { ...planks, seed: 32 }), null, sides.back(0, 0));
  for (const [k, side] of ['left', 'right'].entries())
    parts.add(lappedBoards(1.5, -0.1, 1.5, { ...planks, seed: 33 + k }), null, sides[side](0, 0));
  for (const x of [-1.55, 1.55])
    for (const z of [-4.46, -2.98])
      timber(parts, roofed, [x, -0.4, z], [x, z < -4 ? 1.5 : 1.78, z], [0.12, 0.12], OAK, x + z);
  for (let k = 0; k < 9; k++) {
    const x = -1.68 + k * 0.42;
    parts.box(
      0.4,
      0.05,
      2.35,
      k % 3 ? '#7c5b4c' : '#6b6863',
      roofed.at(x, 1.62 + (k % 2) * 0.025, -3.7, { rx: -0.18 }),
    );
  }
  obstacles.push(box(roofed, 0, -3.7, 1.7, 0.9));
  obstacles.push(...fences.obstacles);

  yield 'farm';
  group.add(parts.mesh(), fences.mesh());
  yield 'farm';
  const smoke = createSmoke(group, chimney, { rise: 7, size: 0.45 });
  // The smoke is put up now, so the landmark's reach is where it stands.
  smoke.update(0);
  return { update: time => smoke.update(time) };
}
