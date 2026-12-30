// The foothills' water mill (FOOTHILLS.mill), by the race: a mill house with a whitewashed ground floor and dark
// shingled walls over it under a tall roof of grey shingles, and a big overshot wheel on the wall towards the race. A timber flume on trestles brings
// the water from a sluice in the race to the top of the wheel, a stone trough takes it off again; reeds
// stand along the race's bank. In front of the mill a handcart with sacks stands by a low wall with a
// cat on it, and the miller carries a sack out to the cart and goes back for the next. Where the track
// goes through the ford a little beyond the mill there are stepping stones and a white post either side.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, lerp } from '../../core/math.js';
import { FOOTHILLS, TRACKS } from '../layout.js';
import { placeDrawn, terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame, vertexColorMaterial } from '../build.js';
import {
  Faces,
  WINDOWS,
  addBand,
  addBarnDoors,
  addBattens,
  addBench,
  addChimney,
  addDoor,
  addFlowerBox,
  addWallLamp,
  addWindow,
  blockGeometry,
  gabledHouse,
  toned,
  wallsOf,
} from './house.js';

const { mill } = FOOTHILLS;
const PLASTER = '#e6dcc3';
const TIMBER = '#5e4231';
const BEAM = '#6b4d38';
/** The shingles on its walls and on its roof, and the timber round its windows. */
const CLADDING = '#77543f';
const SHINGLES = '#8a857b';
const FRAMES = { ...WINDOWS.village, frame: '#7c4c2c', surround: '#b98450', sill: '#8d5e38' };
const STONE = ['#a49f8d', '#9a9684', '#aaa592', '#8f8b7b'];
const WOOD = ['#8b6446', '#7f5a3f', '#946b4a'];

/** The mill house: its size, and where the wheel and the flume are, in its own frame (+Z is its front, -X towards the race). */
const HOUSE = { x: 1.25, width: 5.7, depth: 5.4, floor: 2.3, wall: 4.2, ridge: 8.1 };
const WHEEL = { x: -2.7, z: 0.2, radius: 1.95, width: 1.1, up: 2.15 };
const FLUME = { z: 9, race: -12.2 };

const frame = localFrame(mill.x, mill.z, mill.rotation);
const ground = (lx, lz) => {
  const p = frame(lx, lz);
  return terrainHeight(p.x, p.z);
};
/** The height of the level pad the mill stands on. */
const BASE = (() => {
  let top = -Infinity;
  for (const lx of [-4, 0, 4]) for (const lz of [-3, 0, 3]) top = Math.max(top, ground(lx, lz));
  return top;
})();

/** A box in the mill's frame: its middle at (lx, y, lz), `along` x by `high` by `deep` z, turned `yaw` and tilted. */
const at = (lx, y, lz, more = {}) => {
  const p = frame(lx, lz);
  return { x: p.x, y, z: p.z, ry: mill.rotation, ...more };
};

/**
 * The wheel, round the X axis through its own middle: a rim of boards on either side, the drum between them with a slanting board
 * for each bucket, two sets of spokes, and the axle that runs into the wall of the house on one side and to its
 * bearing on the other.
 */
function wheelGeometry() {
  const { radius, width } = WHEEL;
  const faces = new Faces();
  const buckets = 20;
  const inner = radius - 0.42;
  const turn = k => (k / buckets) * Math.PI * 2;
  const at = (x, r, k) => [x, Math.cos(turn(k)) * r, Math.sin(turn(k)) * r];
  const out = (k, way) => [0, Math.cos(turn(k + 0.5)) * way, Math.sin(turn(k + 0.5)) * way];
  const half = width / 2;
  for (let k = 0; k < buckets; k++) {
    // The boards of the rim, of a few tones, and the drum the buckets stand on.
    const board = toned(BEAM, 0.92 + ((k * 7) % 5) * 0.05);
    for (const side of [-1, 1]) {
      const [x0, x1] = [side * half, side * (half - 0.09)];
      faces.face(
        [at(x0, inner, k), at(x0, radius, k), at(x0, radius, k + 1), at(x0, inner, k + 1)],
        [side, 0, 0],
        board,
      );
      faces.face(
        [at(x1, inner, k), at(x1, radius, k), at(x1, radius, k + 1), at(x1, inner, k + 1)],
        [-side, 0, 0],
        board,
      );
      faces.face(
        [at(x0, radius, k), at(x1, radius, k), at(x1, radius, k + 1), at(x0, radius, k + 1)],
        out(k, 1),
        WOOD[k % 3],
      );
      faces.face([at(x0, inner, k), at(x1, inner, k), at(x1, inner, k + 1), at(x0, inner, k + 1)], out(k, -1), board);
    }
    const drum = [at(-half, inner, k), at(half, inner, k), at(half, inner, k + 1), at(-half, inner, k + 1)];
    faces.face(drum, out(k, 1), '#4c3a2c').face(drum, out(k, -1), '#5e4937');
    // A bucket's board, from the drum out to the rim and forward: both of its sides show.
    const [x0, x1] = [-half + 0.09, half - 0.09];
    const leaf = [at(x0, inner, k), at(x1, inner, k), at(x1, radius - 0.03, k + 0.6), at(x0, radius - 0.03, k + 0.6)];
    faces.face(leaf, out(k - 5, 1), WOOD[k % 3]).face(leaf, out(k - 5, -1), WOOD[(k + 1) % 3]);
  }
  const parts = new PartsBuilder();
  parts.add(faces.geometry(), null);
  for (let k = 0; k < 8; k++) {
    const angle = (k / 8) * Math.PI * 2;
    const [y, z] = [Math.cos(angle) * (inner + 0.06), Math.sin(angle) * (inner + 0.06)];
    for (const side of [-1, 1]) {
      const x = side * (half - 0.2);
      parts.beam({ x, y: 0, z: 0 }, { x, y, z }, 0.12, TIMBER, 0.15);
    }
  }
  const round = new THREE.CylinderGeometry(1, 1, 1, 8).rotateZ(Math.PI / 2);
  parts.add(round, '#4a382b', { x: 0.03, sx: 2.5, sy: 0.17, sz: 0.17 });
  for (const side of [-1, 1]) parts.add(round, '#5a4535', { x: side * (half - 0.2), sx: 0.3, sy: 0.33, sz: 0.33 });
  return parts.geometry();
}

/** A hand-cart of planks with two big wheels, its shafts down, and sacks heaped on it. */
function addCart(parts, random, lx, lz, turn) {
  const yaw = mill.rotation + turn;
  const p = frame(lx, lz);
  const y = ground(lx, lz);
  const local = (ax, ay, az) => ({
    x: p.x + ax * Math.cos(yaw) + az * Math.sin(yaw),
    y: y + ay,
    z: p.z - ax * Math.sin(yaw) + az * Math.cos(yaw),
    ry: yaw,
  });
  parts.box(1.5, 0.12, 2.2, WOOD[0], local(0, 0.75, 0));
  for (const side of [-1, 1]) {
    parts.box(0.08, 0.4, 2.1, WOOD[1], local(side * 0.74, 0.98, 0));
    parts.add(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 12), '#4c3a2b', {
      ...local(side * 0.85, 0.62, 0.1),
      rz: Math.PI / 2,
    });
    parts.beam(local(side * 0.45, 0.8, -1.0), local(side * 0.45, 0.25, -2.4), 0.09, BEAM, 0.1);
  }
  parts.box(1.5, 0.4, 0.08, WOOD[2], local(0, 0.98, 1.1));
  for (let k = 0; k < 4; k++) {
    const [ax, az] = [((k % 2) - 0.5) * 0.62, (Math.floor(k / 2) - 0.5) * 0.75];
    parts.box(0.58, 0.34, 0.8, '#d8c9a2', local(ax, 1.12 + (k > 2 ? 0.3 : 0), az + (random() - 0.5) * 0.1));
    parts.box(0.2, 0.06, 0.24, '#bba982', local(ax, 1.3 + (k > 2 ? 0.3 : 0), az));
  }
}

function addReeds(parts, random, from, to, count) {
  for (let k = 0; k < count; k++) {
    const lz = lerp(from, to, random());
    const lx = -14 + (random() < 0.5 ? -1 : 1) * (2.0 + random() * 0.9);
    const y = ground(lx, lz);
    const height = 1.1 + random() * 0.9;
    const green = new THREE.Color().setHSL(0.17 + random() * 0.05, 0.4, 0.3 + random() * 0.12);
    for (let leaf = 0; leaf < 3; leaf++)
      parts.box(0.05, height, 0.03, green, {
        ...at(lx + (random() - 0.5) * 0.3, y + height / 2, lz + (random() - 0.5) * 0.3),
        ry: random() * 3,
        rz: (random() - 0.5) * 0.35,
      });
    if (k % 3 === 0) parts.box(0.08, 0.3, 0.08, '#6b4a2a', at(lx, y + height + 0.08, lz));
  }
}

/** The miller, as one piece: with a sack on his shoulder or not. */
function millerGeometry(carrying) {
  const parts = new PartsBuilder({ bevel: 0.03 });
  parts.box(0.34, 0.7, 0.24, '#e8e1cf', { y: 0.95 });
  parts.box(0.3, 0.7, 0.2, '#6a5c4c', { y: 0.35 });
  parts.box(0.22, 0.22, 0.22, '#e8c8a4', { y: 1.42 });
  parts.box(0.28, 0.12, 0.28, '#e8e1cf', { y: 1.58 });
  parts.box(0.1, 0.5, 0.1, '#e8e1cf', { x: -0.22, y: 0.95 });
  parts.box(0.1, 0.5, 0.1, '#e8e1cf', { x: 0.22, y: 0.95, rz: carrying ? -0.6 : 0 });
  if (carrying) parts.box(0.34, 0.3, 0.7, '#d8c9a2', { x: 0.1, y: 1.4, z: 0.04, rz: -0.25 });
  return parts.geometry();
}

export const buildFootMill = (group, obstacles) => runToEnd(footMillSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* footMillSlices(group, obstacles) {
  const random = createRandom(9013);
  const parts = new PartsBuilder();
  const { x, width, depth, floor, wall, ridge } = HOUSE;
  const house = frame(x, 0);

  // The house: its ground floor whitewashed, the walls over it and the gables shingled and boarded, under a
  // tall roof of shingles.
  const body = { at: (lx, y, lz, more) => at(lx, BASE + y, lz, more), local: frame, rotation: mill.rotation };
  gabledHouse(parts, body, {
    x,
    width,
    depth,
    base: floor - 0.1,
    eave: wall,
    ridge,
    overhang: 0.28,
    walls: CLADDING,
    roof: SHINGLES,
    trim: '#6b5240',
    tiles: { courses: 9, pieces: 4, ridgeTiles: 7, gutter: '#7d6a55' },
  });
  yield 'footmill';
  parts.add(blockGeometry(width + 0.14, depth + 0.14, -0.4, floor, { eaves: false }), PLASTER, body.at(x, 0, 0));
  addBand(parts, wallsOf(body, { x, width: width + 0.14, depth: depth + 0.14 }), {
    width: width + 0.14,
    depth: depth + 0.14,
    low: -0.3,
    high: 0.42,
    out: 0.08,
    color: STONE[0],
    gaps: [['front', -1.95, -0.45]],
  });
  const on = wallsOf(body, { x, width, depth });
  const low = wallsOf(body, { x, width: width + 0.14, depth: depth + 0.14 });
  const round = { width, depth };
  // A beam round the house where the storeys meet, and the lower edge of every course of shingles over it.
  addBand(parts, on, { ...round, low: floor - 0.04, high: floor + 0.16, out: 0.11, color: TIMBER });
  const upper = [
    ['front', -1.95, -0.65],
    ['front', 0.65, 1.95],
    ['right', -1.85, -0.55],
    ['right', 0.55, 1.85],
    ['back', -1.95, -0.65],
    ['back', 0.65, 1.95],
  ];
  for (const y of [2.8, 3.2, 3.6])
    addBand(parts, on, {
      ...round,
      low: y,
      high: y + 0.07,
      out: 0.03,
      color: toned(CLADDING, 0.72),
      // They stop at the windows.
      gaps: upper,
    });
  addBand(parts, on, {
    ...round,
    low: wall - 0.14,
    high: wall + 0.04,
    out: 0.06,
    color: TIMBER,
    sides: ['front', 'back'],
  });
  yield 'footmill';
  addBattens(parts, on, {
    ...round,
    base: wall,
    eave: wall,
    ridge,
    color: toned(CLADDING, 1.15),
    pitch: 0.55,
    gaps: [
      ['front', -0.85, 0.85, 4, 6.1],
      ['back', -0.55, 0.55, 5, 6.3],
    ],
  });
  // The door up a step, a window beside it, and those of the floor above with flowers under them.
  addDoor(parts, low.front(-1.2, 0.2), {
    width: 1.05,
    height: 1.95,
    color: '#5b4636',
    frame: FRAMES.frame,
    surround: FRAMES.surround,
    rise: 0.2,
  });
  addWallLamp(parts, low.front(-0.25, 2.1));
  addWindow(parts, low.front(1.3, 1.52), { width: 0.85, height: 0.85, style: FRAMES, lit: true });
  addBench(parts, low.front(1.3, 0));
  yield 'footmill';
  for (const wall of ['front', 'right', 'back'])
    for (const along of [-1.3, 1.3]) {
      if (wall === 'right') addWindow(parts, on.right(along * 0.92, 3.3), { width: 0.8, height: 0.9, style: FRAMES });
      else addWindow(parts, on[wall](along, 3.3), { width: 0.8, height: 0.9, style: FRAMES });
      if (wall !== 'back')
        addFlowerBox(parts, on[wall](along * (wall === 'right' ? 0.92 : 1), 3.3), { width: 1, drop: 0.6 });
    }
  yield 'footmill';
  addWindow(parts, on.back(0, 5.6), { width: 0.6, height: 0.7, style: FRAMES });
  addWindow(parts, low.right(0, 1.35), { width: 0.8, height: 0.8, style: FRAMES });
  // The loading door in the gable, and the hoist over it: a beam under a little roof, with a hook on a chain.
  addBarnDoors(parts, on.front(0, wall + 0.2), { width: 1.1, height: 1.35, color: '#6a4a34', trim: FRAMES.surround });
  parts.box(0.18, 0.2, 1.7, TIMBER, body.at(x, 6.55, depth / 2 + 0.4));
  for (const side of [-1, 1])
    parts.box(0.62, 0.06, 1.25, SHINGLES, body.at(x + side * 0.22, 6.72, depth / 2 + 0.75, { rz: -side * 0.75 }));
  parts.box(0.1, 0.34, 1.15, TIMBER, body.at(x, 6.77, depth / 2 + 0.72));
  parts.box(0.05, 0.7, 0.05, '#2e2926', body.at(x, 6.15, depth / 2 + 1.05));
  parts.box(0.12, 0.14, 0.12, '#2e2926', body.at(x, 5.78, depth / 2 + 1.05));
  const slope = ridge - ((ridge - wall) * 0.85) / (width / 2);
  addChimney(parts, body.at(x + 0.85, slope, -1.2), {
    size: 0.66,
    from: 0.6,
    top: ridge + 0.8 - slope,
    color: '#a9654e',
    cap: '#9a978a',
    collar: true,
  });
  // The bearing of the wheel's axle, on its outer side: a beam on two slanting posts.
  const bearing = WHEEL.x - WHEEL.width / 2 - 0.42;
  const hubY = BASE + WHEEL.up;
  parts.box(0.24, 0.22, 1.5, TIMBER, at(bearing, hubY - 0.27, WHEEL.z));
  for (const side of [-1, 1]) {
    const foot = [bearing, WHEEL.z + side * 0.95];
    parts.beam(
      { ...frame(...foot), y: ground(...foot) - 0.2 },
      { ...frame(bearing, WHEEL.z + side * 0.45), y: hubY - 0.3 },
      0.2,
      TIMBER,
      0.2,
    );
  }

  // The sluice: a gate in a timber frame standing in the race's bank, with its hand-wheel.
  const bank = ground(FLUME.race, FLUME.z);
  const flumeY = BASE + WHEEL.up + WHEEL.radius + 0.35;
  for (const side of [-1, 1])
    parts.box(0.3, flumeY - bank + 1.8, 0.3, TIMBER, at(FLUME.race, (flumeY + bank) / 2 - 0.2, FLUME.z + side * 1.1));
  parts.box(0.3, 0.3, 2.7, TIMBER, at(FLUME.race, flumeY + 1.1, FLUME.z));
  parts.box(0.12, 1.3, 1.8, WOOD[1], at(FLUME.race, flumeY + 0.2, FLUME.z));
  parts.add(new THREE.TorusGeometry(0.26, 0.04, 6, 10), '#2e2926', {
    ...at(FLUME.race, flumeY + 1.55, FLUME.z),
    ry: mill.rotation + Math.PI / 2,
  });

  // The flume: a trough on trestles from the sluice, across, then along to the top of the wheel.
  const flumePath = [
    [FLUME.race, FLUME.z],
    [WHEEL.x, FLUME.z],
    [WHEEL.x, WHEEL.z + 0.5],
  ];
  const flumeAt = (k, t) => {
    const [a, b] = [flumePath[k], flumePath[k + 1]];
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  };
  for (let k = 0; k < flumePath.length - 1; k++) {
    const [a, b] = [flumePath[k], flumePath[k + 1]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const yaw = mill.rotation + Math.atan2(b[0] - a[0], b[1] - a[1]);
    const mid = frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    parts.box(1.3, 0.12, length, WOOD[1], { x: mid.x, y: flumeY - 0.3, z: mid.z, ry: yaw });
    for (const side of [-1, 1]) {
      const [ox, oz] = [Math.cos(yaw - mill.rotation) * side * 0.5, -Math.sin(yaw - mill.rotation) * side * 0.5];
      const m = frame((a[0] + b[0]) / 2 + ox, (a[1] + b[1]) / 2 + oz);
      parts.box(0.1, 0.5, length - 0.2, WOOD[2], { x: m.x, y: flumeY - 0.15, z: m.z, ry: yaw });
    }
    for (let d = 1.2; d < length; d += 3) {
      const [lx, lz] = flumeAt(k, d / length);
      const g = ground(lx, lz);
      for (const side of [-1, 1]) {
        const [ox, oz] = [Math.cos(yaw - mill.rotation) * side * 0.5, -Math.sin(yaw - mill.rotation) * side * 0.5];
        parts.box(0.2, flumeY - g - 0.3, 0.2, TIMBER, at(lx + ox, (flumeY - 0.3 + g) / 2 - 0.1, lz + oz));
        yield 'footmill';
      }
      parts.box(1.5, 0.14, 0.2, TIMBER, at(lx, flumeY - 0.4, lz));
    }
  }

  // The tailrace: a stone trough on the ground from under the wheel, along and across to the race.
  const tail = [
    [WHEEL.x, WHEEL.z - 0.4],
    [WHEEL.x, -7],
    [FLUME.race + 0.5, -7],
  ];
  for (let k = 0; k < tail.length - 1; k++) {
    const [a, b] = [tail[k], tail[k + 1]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const yaw = mill.rotation + Math.atan2(b[0] - a[0], b[1] - a[1]);
    for (let d = 0.8; d < length; d += 1.6) {
      const [lx, lz] = [lerp(a[0], b[0], d / length), lerp(a[1], b[1], d / length)];
      const g = ground(lx, lz);
      const [ox, oz] = [Math.cos(yaw - mill.rotation) * 0.7, -Math.sin(yaw - mill.rotation) * 0.7];
      for (const side of [-1, 1])
        parts.box(0.18, 1.4, 1.7, STONE[k % 4], at(lx + ox * side, g - 0.1, lz + oz * side, { ry: yaw }));
    }
  }

  // Reeds along the race's bank, above the sluice and below the tailrace; a cart; a low wall and the cat on it.
  addReeds(parts, random, -2, 18, 22);
  addReeds(parts, random, -20, -9, 14);
  yield 'footmill';
  addCart(parts, random, 6.6, 4.5, 0.4);
  {
    const wallY = ground(7, -4.5);
    for (let k = 0; k < 4; k++) parts.box(1.0, 0.8, 0.5, STONE[k % 4], at(7 + k - 1.5, wallY + 0.3, -4.5));
    const top = wallY + 0.75;
    parts.box(0.26, 0.18, 0.4, '#a6a09a', at(7.9, top + 0.1, -4.5));
    parts.box(0.18, 0.18, 0.18, '#a6a09a', at(7.9, top + 0.3, -4.34));
    parts.box(0.05, 0.08, 0.05, '#a6a09a', at(7.84, top + 0.43, -4.34));
    parts.box(0.05, 0.08, 0.05, '#a6a09a', at(7.96, top + 0.43, -4.34));
    parts.box(0.05, 0.05, 0.4, '#a6a09a', at(7.9, top + 0.1, -4.9, { rx: 0.4 }));
    const [w0, w1] = [frame(5.6, -4.5), frame(8.4, -4.5)];
    obstacles.push({ ax: w0.x, az: w0.z, bx: w1.x, bz: w1.z, radius: 0.35 });
  }

  // The ford beyond the mill: stepping stones beside it and a white post at each end, either side.
  addFord(parts, obstacles, random);
  yield 'footmill';

  const stone = parts.mesh();
  stone.name = 'mill';
  group.add(stone);
  yield 'footmill';

  // The wheel, on its axle, and the water: the flume's, the sheet off the wheel's far side and the tailrace's.
  const wheel = new THREE.Mesh(wheelGeometry(), vertexColorMaterial);
  yield 'footmill';
  wheel.castShadow = true;
  const hub = frame(WHEEL.x, WHEEL.z);
  wheel.position.set(hub.x, BASE + WHEEL.up, hub.z);
  wheel.rotation.order = 'YXZ';
  wheel.rotation.y = mill.rotation + Math.PI / 2;
  group.add(wheel);

  const wet = [];
  const strip = (points, width, y) => {
    for (let k = 0; k < points.length - 1; k++) {
      const [p, q] = [points[k], points[k + 1]];
      const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
      const length = Math.hypot(dx, dz) || 1;
      const [nx, nz] = [(-dz / length) * (width / 2), (dx / length) * (width / 2)];
      const corner = (point, side) => {
        const w = frame(point[0] + nx * side, point[1] + nz * side);
        return [w.x, typeof y === 'function' ? y(point) : y, w.z];
      };
      wet.push(...corner(p, -1), ...corner(q, -1), ...corner(p, 1), ...corner(p, 1), ...corner(q, -1), ...corner(q, 1));
    }
  };
  const channel = [];
  for (let k = 0; k < flumePath.length - 1; k++) for (let d = 0; d <= 1.001; d += 0.125) channel.push(flumeAt(k, d));
  strip(channel, 0.8, flumeY - 0.12);
  // Off the wheel: a sheet down the far side, reaching the trough.
  const sheet = [];
  for (let d = 0; d <= 1.001; d += 0.2) sheet.push([WHEEL.x, WHEEL.z - 1.0 - d * 1.5]);
  for (let k = 0; k < sheet.length - 1; k++) {
    const [p, q] = [sheet[k], sheet[k + 1]];
    const [a, b] = [-0.45, 0.45];
    const top = BASE + WHEEL.up + WHEEL.radius * (0.55 - k * 0.5);
    const low = BASE + WHEEL.up + WHEEL.radius * (0.55 - (k + 1) * 0.5);
    const corner = (point, side, height) => {
      const w = frame(point[0] + side, point[1]);
      return [w.x, Math.max(height, ground(point[0], point[1]) + 0.05), w.z];
    };
    wet.push(
      ...corner(p, a, top),
      ...corner(q, a, low),
      ...corner(p, b, top),
      ...corner(p, b, top),
      ...corner(q, a, low),
      ...corner(q, b, low),
    );
  }
  const trough = [];
  for (let k = 0; k < tail.length - 1; k++)
    for (let d = 0; d <= 1.001; d += 0.1)
      trough.push([lerp(tail[k][0], tail[k + 1][0], d), lerp(tail[k][1], tail[k + 1][1], d)]);
  strip(trough, 0.9, point => ground(point[0], point[1]) + 0.2);
  const waterGeometry = new THREE.BufferGeometry();
  waterGeometry.setAttribute('position', new THREE.Float32BufferAttribute(wet, 3));
  waterGeometry.computeVertexNormals();
  const water = new THREE.Mesh(
    waterGeometry,
    new THREE.MeshLambertMaterial({
      color: '#cfe9e6',
      emissive: '#4f8f97',
      emissiveIntensity: 0.3,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    }),
  );
  group.add(water);

  // The miller: out of the door with a sack, to the cart and back, a step at a time.
  const carrying = millerGeometry(true);
  const empty = millerGeometry(false);
  const miller = new THREE.Mesh(carrying, vertexColorMaterial);
  miller.castShadow = true;
  group.add(miller);
  const [from, to] = [
    [x - 1.2, depth / 2 + 0.9],
    [5.4, 4.9],
  ];
  const trip = 7;
  const pause = 2.5;
  const cycle = (trip + pause) * 2;

  // The wall and the house are solid, as are the flume's trestles, the cart and the sluice's frame.
  obstacles.push({
    x: house.x,
    z: house.z,
    halfX: width / 2 + 0.25,
    halfZ: depth / 2 + 0.25,
    rotation: mill.rotation,
    radius: 0,
  });
  // The wheel, with the posts its axle's bearing stands on.
  const wheelX = WHEEL.x - 0.25;
  const [w0, w1] = [frame(wheelX, WHEEL.z - 1), frame(wheelX, WHEEL.z + 1.4)];
  obstacles.push({ ax: w0.x, az: w0.z, bx: w1.x, bz: w1.z, radius: 1.05 });
  // The trestles under the flume stand in a line, solid along it.
  for (const [a, b] of [
    [
      [FLUME.race, FLUME.z],
      [WHEEL.x, FLUME.z],
    ],
    [
      [WHEEL.x, FLUME.z],
      [WHEEL.x, WHEEL.z + 0.6],
    ],
  ]) {
    const [p, q] = [frame(...a), frame(...b)];
    obstacles.push({ ax: p.x, az: p.z, bx: q.x, bz: q.z, radius: 0.45 });
  }
  const cart = frame(6.6, 4.5);
  obstacles.push({ x: cart.x, z: cart.z, radius: 1.3 });

  return {
    update(time) {
      wheel.rotation.x = -time * 0.5;
      const t = time % cycle;
      const out = t < trip + pause;
      const u = out ? Math.min(1, Math.max(0, (t - 0) / trip)) : Math.min(1, Math.max(0, (t - (trip + pause)) / trip));
      const f = out ? u : 1 - u;
      const lx = lerp(from[0], to[0], f);
      const lz = lerp(from[1], to[1], f);
      const p = frame(lx, lz);
      const moving = (out && t < trip) || (!out && t - (trip + pause) < trip);
      const bob = moving ? Math.abs(Math.sin(time * 5)) * 0.06 : 0;
      miller.position.set(p.x, ground(lx, lz) + bob, p.z);
      const heading = Math.atan2(...(out ? [to[0] - from[0], to[1] - from[1]] : [from[0] - to[0], from[1] - to[1]]));
      miller.rotation.y = mill.rotation + heading;
      // The sack is on his shoulder going out and on the cart coming back.
      miller.geometry = out && t < trip ? carrying : empty;
    },
  };
}

/** The stepping stones and the white posts at the ford the track `foot-mill` goes through. */
function addFord(parts, obstacles, random) {
  const track = TRACKS.find(entry => entry.id === 'foot-mill');
  const near = track.path.nearest(-921.4, 1126.3);
  const { x, z, dx, dz } = track.path.at(near.s);
  const right = { x: -dz, z: dx };
  // Stones across the shallows beside the track, in a line a person could hop along, and low enough
  // for a car to ride over as it would boulders.
  for (let k = 0; k < 7; k++) {
    const along = -6.6 + k * 2.2;
    const px = x + dx * along + right.x * 4.6;
    const pz = z + dz * along + right.z * 4.6;
    const y = terrainHeight(px, pz);
    const height = 0.4 + random() * 0.12;
    parts.add(new THREE.CylinderGeometry(0.4, 0.48, height, 7), STONE[k % 4], {
      x: px,
      y: y + height / 2 - 0.12,
      z: pz,
      ry: random() * 3,
    });
    obstacles.push({ x: px, z: pz, radius: 0.4, climb: placeDrawn(px, pz, parts.parts.at(-1)) });
  }
  // A white post either side of the track at each end of the ford, with red bands.
  for (const end of [-8, 8])
    for (const side of [-1, 1]) {
      const px = x + dx * end + right.x * side * 4.6;
      const pz = z + dz * end + right.z * side * 4.6;
      const y = terrainHeight(px, pz);
      parts.box(0.2, 1.3, 0.2, '#efe9da', { x: px, y: y + 0.55, z: pz });
      for (const band of [0.5, 1.0]) parts.box(0.22, 0.2, 0.22, '#b8402f', { x: px, y: y + band, z: pz });
      obstacles.push({ x: px, z: pz, radius: 0.16 });
    }
}
