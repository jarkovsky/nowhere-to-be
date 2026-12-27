// The farms out in the outlands, all built from one kit: a house and a barn behind the yard,
// hay bales, a fenced paddock for the animals and, at some, a pigsty.
import * as THREE from 'three';
import { FARMS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke } from '../build.js';
import {
  WINDOWS,
  addBand,
  addBarnDoors,
  addBattens,
  addChimney,
  addCornerBoards,
  addDoor,
  addDownpipe,
  addFlowerBox,
  addWallLamp,
  addWindow,
  gabledHouse,
  toned,
  wallsOf,
} from './house.js';
import { createFences } from '../fences.js';
import { framer } from './frame.js';
import { mudGeometry, wet } from '../mudhole.js';

const WHITE = '#eee7d3';
/** The pale boards of a barn: round its roof, its doors and its windows. */
const BOARD = '#d9d0bb';
const WOOD = '#8d7a5c';

/**
 * A village house: whitewashed or painted walls, a steep tiled roof with its ridge along the
 * front, a door and windows facing +Z and a chimney. `(lx, lz)` is where it stands in the frame.
 * Returns the top of its chimney.
 */
export function cottage(parts, obstacles, frame, lx, lz, { walls, roof }) {
  const { at } = frame;
  const [width, depth, eave, ridge] = [9, 6.5, 3, 6.6];
  obstacles.push(
    gabledHouse(parts, frame, {
      x: lx,
      z: lz,
      width,
      depth,
      base: 0.1,
      eave: eave + 0.1,
      ridge: ridge + 0.05,
      overhang: 0.5,
      ridgeAlong: 'x',
      walls,
      roof,
      trim: WHITE,
      tiles: {},
      footing: { height: 0.3, out: 0.14 },
    }),
  );
  // Two sorts of them, by where they stand: with white windows, and with brown ones between white corners.
  const spot = at(lx, 0, lz);
  const brown = Math.round(Math.abs(spot.x + spot.z)) % 2 === 1;
  const style = brown ? { ...WINDOWS.village, frame: '#6b4a35' } : WINDOWS.village;
  // The door, up two steps, with a lamp beside it; windows front and back, one with a box of
  // flowers under it, and a small one in each gable.
  const on = wallsOf(frame, { x: lx, z: lz, width, depth });
  // The foot of the walls is painted darker, against the splashes, and a moulding runs under the eaves.
  const round = { width, depth, gaps: [['front', -2.98, -1.42]] };
  addBand(parts, on, { ...round, low: 0.28, high: 0.78, out: 0.03, color: toned(walls, 0.68) });
  addBand(parts, on, { width, depth, low: 2.86, high: 3.06, out: 0.08, color: WHITE, sides: ['front', 'back'] });
  if (brown)
    addCornerBoards(parts, frame, { x: lx, z: lz, width, depth, base: 0.78, top: 2.88, color: WHITE, size: 0.34 });
  for (const wall of ['front', 'back']) addDownpipe(parts, on[wall](width / 2 - 0.16, 0), { up: 2.6, out: 0.46 });
  addDoor(parts, on.front(-2.2, 0.3), {
    width: 1.1,
    height: 2.05,
    color: '#5b4636',
    frame: '#6f5642',
    surround: WHITE,
    rise: 0.3,
  });
  addWallLamp(parts, on.front(-1.2, 2.3));
  for (const wx of [-0.2, 1.7, 3.4]) {
    // The one with the flowers is always lit at night, and of the others some are.
    addWindow(parts, on.front(wx, 1.75), { width: 0.9, height: 1.15, style, lit: wx === 1.7 || undefined });
  }
  addFlowerBox(parts, on.front(1.7, 1.75), { width: 1.1 });
  for (const wx of [-2.3, 2.3]) addWindow(parts, on.back(wx, 1.75), { width: 0.9, height: 1.15, style });
  for (const end of ['left', 'right']) addWindow(parts, on[end](0, 4.2), { width: 0.65, height: 0.8, style });
  // The chimney stands through the back slope of the roof.
  const slope = ridge + 0.05 - (0.8 * (ridge - eave - 0.05)) / (depth / 2);
  addChimney(parts, at(lx + 2.4, slope, lz - 0.8), {
    size: 0.62,
    from: 0.6,
    top: ridge + 0.9 - slope,
    color: '#a9654e',
    cap: '#9a978a',
    collar: true,
  });
  return at(lx + 2.4, ridge + 1, lz - 0.8);
}

/** A ring of fence posts with two rails round a paddock, following the ground. */
export function ringFence(fences, { x, z, radius }, { posts = Math.round((radius * 2 * Math.PI) / 2.6) } = {}) {
  const points = Array.from({ length: posts }, (_, k) => {
    const a = (k / posts) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const pz = z + Math.sin(a) * radius;
    return { x: px, z: pz, y: terrainHeight(px, pz) };
  });
  fences.add(points, { closed: true });
}

function buildOne(scene, obstacles, fences, farm) {
  const parts = new PartsBuilder();
  const frame = framer(farm);
  const { at, local, ground } = frame;
  const chimney = cottage(parts, obstacles, frame, -8, -10, farm);

  // A wooden barn with big doors onto the yard.
  const barn = { x: 9, z: -9, width: 8, depth: 9 };
  obstacles.push(
    gabledHouse(parts, frame, {
      ...barn,
      eave: 4.4,
      ridge: 7.7,
      walls: '#8a6a4a',
      roof: '#5f5b54',
      trim: BOARD,
      tiles: { courses: 7, pieces: 3, ridgeTiles: 6, tones: ['#5f5b54', '#66625a', '#58544e', '#625d55'] },
      footing: { height: 0.12 },
    }),
  );
  // Its doors, the hay in the loft over them, and a small window in each side.
  const sides = wallsOf(frame, barn);
  const plain = { ...WINDOWS.shed, frame: BOARD };
  // Its boards, and white ones up its corners.
  addBattens(parts, sides, {
    ...barn,
    base: 0.12,
    eave: 4.4,
    ridge: 7.7,
    color: '#94734f',
    gaps: [
      ['front', -2.1, 2.1, 0, 3.75],
      ['front', -0.7, 0.7, 4.8, 6],
      ['right', 0.9, 2.1, 2, 3],
      ['left', 0.9, 2.1, 2, 3],
    ],
  });
  addCornerBoards(parts, frame, { ...barn, top: 4.4, color: BOARD });
  addBarnDoors(parts, sides.front(0, 0.12), { width: 3.6, height: 3.3, color: '#6e533a', trim: BOARD });
  addWindow(parts, sides.front(0, 5.4), {
    width: 1.1,
    height: 0.95,
    style: { ...plain, glass: '#d9c071' },
    lit: false,
  });
  for (const side of ['left', 'right'])
    addWindow(parts, sides[side](1.5, 2.5), { width: 0.9, height: 0.7, style: plain });

  // Round bales by the barn.
  for (const [lx, lz, turn] of [
    [15, -5, 0.2],
    [15.6, -2.4, 1.3],
    [14, -0.6, 0.5],
  ]) {
    parts.add(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 10), '#d9c071', {
      ...local(lx, lz),
      y: ground(lx, lz) + 0.72,
      rz: Math.PI / 2,
      ry: farm.rotation + turn,
    });
    obstacles.push({ ...local(lx, lz), radius: 0.9 });
  }

  ringFence(fences, farm.paddock);
  // A trough inside the paddock fence on the yard side, along the fence.
  const towardYard = Math.atan2(farm.z - farm.paddock.z, farm.x - farm.paddock.x);
  const trough = {
    x: farm.paddock.x + Math.cos(towardYard) * (farm.paddock.radius - 2.5),
    z: farm.paddock.z + Math.sin(towardYard) * (farm.paddock.radius - 2.5),
    ry: Math.PI / 2 - towardYard,
  };
  const troughY = terrainHeight(trough.x, trough.z);
  parts.box(2.2, 0.7, 0.8, '#7d8a86', { ...trough, y: troughY + 0.2 });
  parts.box(2, 0.1, 0.6, '#8fbcbf', { ...trough, y: troughY + 0.52 });
  obstacles.push({ x: trough.x, z: trough.z, halfX: 1.2, halfZ: 0.5, rotation: trough.ry, radius: 0 });

  if (farm.sty) {
    // A low fence round a muddy pen, with a little shelter at the back.
    ringFence(fences, farm.sty, { posts: 14 });
    const mud = new THREE.Mesh(
      mudGeometry({
        ...farm.sty,
        radius: farm.sty.radius - 0.7,
        seed: 61,
        lift: 0.05,
        // Trodden earth, wet in the middle where the pigs lie.
        colors: { mud: '#7a6044', dark: '#4f3b29', churned: '#8c7550' },
      }),
      wet,
    );
    mud.receiveShadow = true;
    scene.add(mud);
    // The shelter stands on the slope with its back wall down to the lowest corner.
    const shelter = framer({ x: farm.sty.x, z: farm.sty.z, rotation: farm.rotation });
    const corners = [-1.6, 1.6].flatMap(lx => [-4.2, -2.2].map(lz => shelter.ground(lx, lz)));
    const [low, high] = [Math.min(...corners), Math.max(...corners)];
    const floor = shelter.ground(0, 0);
    parts.box(3.2, 1.4 + high - low, 2, '#8a6a4a', shelter.at(0, (high + low) / 2 + 0.7 - floor, -3.2));
    parts.box(3.6, 0.12, 2.6, '#5f5b54', shelter.at(0, high + 1.5 - floor, -3.1, { rx: 0.18 }));
    // The shelter is solid too.
    obstacles.push({ ...shelter.local(0, -3.2), halfX: 1.9, halfZ: 1.3, rotation: shelter.rotation, radius: 0 });
  }

  scene.add(parts.mesh());
  return createSmoke(scene, chimney, { rise: 8, size: 0.5 });
}

export function buildFarms(scene, obstacles) {
  const fences = createFences();
  const chimneys = FARMS.map(farm => buildOne(scene, obstacles, fences, farm));
  scene.add(fences.mesh());
  obstacles.push(...fences.obstacles);
  return {
    update(time) {
      for (const smoke of chimneys) smoke.update(time);
    },
  };
}
