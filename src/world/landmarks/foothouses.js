// The foothills' village as it is on the farmland below the mountains: eight plastered houses with
// half-hipped roofs of red tile along the street and round the square, each in a fenced front
// garden with its woodpile and washing, a baroque church with an onion dome in its churchyard, and
// the pub with its tables under two chestnut trees. All of it is one mesh, and the windows are
// another, which light up at night; the smoke from three chimneys is a third.
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS, FOOT_TOWN } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { framer } from './frame.js';
import {
  DARK_WOOD,
  PLASTER,
  STONE,
  TILE,
  TILE_DARK,
  TRIM,
  WOOD,
  chimney,
  createGlowMaterial,
  createSmokes,
  halfHipRoof,
  plantTrees,
  window,
} from './footkit.js';

const { houses, church, pub } = FOOTHILLS.village;

const SHUTTERS = ['#3f6b4a', '#8a3a2a', '#2f5f86', '#3f6b4a', '#8a3a2a', '#2f5f86', '#6b4a8a', '#3f6b4a'];
/** Each house: its walls, roof, where its door is, its porch (a gabled one, or a bench) and what else it has. */
const SPECS = [
  { wall: 0, width: 8, depth: 5.6, door: -2.4, porch: 'gable', smoke: false, dx: -1.5 },
  { wall: 1, width: 7.4, depth: 5.2, door: 2.2, porch: 'bench', smoke: true },
  { wall: 2, width: 8.4, depth: 5.8, door: -2.6, porch: 'gable', barn: true, smoke: false },
  { wall: 3, width: 7.6, depth: 5.4, door: 2.3, porch: 'bench', smoke: true },
  { wall: 4, width: 8, depth: 5.6, door: -2.4, porch: 'gable', smoke: false },
  { wall: 1, width: 8.4, depth: 5.6, door: 2.6, porch: 'bench', barn: true, smoke: false },
  { wall: 0, width: 7.6, depth: 5.2, door: -2.2, porch: 'gable', smoke: true },
  { wall: 2, width: 6.2, depth: 4.6, door: 1.6, porch: 'bench', smoke: false, half: 3.6, front: 4.2, dz: -1 },
];
/** The fenced plot each stands in: from its back, which is 4.4 m behind its middle, to the front fence. */
const PLOT = { back: -4.4, front: 6.4 };

/** A wooden bench against a wall, facing out of it along its frame's +Z: `at` is the frame's `at`. */
function bench(parts, at, lx, lz) {
  parts.box(1.5, 0.08, 0.42, WOOD, at(lx, 0.5, lz));
  parts.box(1.5, 0.45, 0.06, WOOD, at(lx, 0.78, lz - 0.2));
  for (const side of [-0.62, 0.62]) parts.box(0.08, 0.5, 0.36, DARK_WOOD, at(lx + side, 0.25, lz));
}

/** A picket fence along the line (x0, z0) to (x1, z1) of a frame, posts every metre or so and two rails. */
function fence(parts, frame, x0, z0, x1, z1, { height = 0.95, color = '#e7e1cf' } = {}) {
  const length = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.max(1, Math.round(length / 1.1));
  const turn = Math.atan2(x1 - x0, z1 - z0);
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  for (const y of [0.35, 0.72])
    parts.box(0.05, 0.07, length, color, frame.at(mx, y, mz, { ry: frame.rotation + turn }));
  for (let k = 0; k <= count; k++) {
    const t = k / count;
    const [px, pz] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
    parts.box(0.08, height, 0.08, color, {
      ...frame.local(px, pz),
      y: frame.ground(px, pz) + height / 2 - 0.1,
      ry: frame.rotation,
    });
  }
}

/** One house with its garden, woodpile and washing. Returns its box and where its chimney smokes, if it does. */
function house(parts, glow, site, spec, index) {
  const frame = framer({ ...framer(site).local(spec.dx ?? 0, spec.dz ?? 0), rotation: site.rotation });
  const { at, local, rotation } = frame;
  const { width, depth } = spec;
  const [wall, shutters] = [PLASTER[spec.wall], SHUTTERS[index]];
  const z = PLOT.back + depth / 2;
  const [eave, ridge] = [3, 5.7];
  const front = z + depth / 2;
  parts.box(width + 0.3, 1.1, depth + 0.3, STONE, at(0, -0.1, z));
  parts.box(width, eave, depth, wall, at(0, eave / 2, z));
  // The roof has its ridge along the front, and the gable ends face the neighbours.
  const { roof, ends } = halfHipRoof(depth, width, eave, ridge, 0.5, 0.8);
  const turn = at(0, 0, z, { ry: rotation + Math.PI / 2 });
  parts.add(roof, index % 2 ? TILE_DARK : TILE, turn);
  parts.add(ends, wall, turn);
  // Door, windows, and the attic's window in each gable.
  parts.box(1.05, 2.05, 0.1, DARK_WOOD, at(spec.door, 1.02, front + 0.02));
  parts.box(1.3, 0.14, 0.2, TRIM, at(spec.door, 2.12, front + 0.06));
  const slots = [-2.4, 0, 2.4].map(k => k * (width / 8)).filter(x => Math.abs(x - spec.door) > 1.6);
  for (const x of slots) window(parts, glow, at(x, 1.7, front), rotation, { shutters });
  for (const side of [-1, 1])
    window(parts, glow, at(side * (width / 2), 4.0, z), rotation + (side * Math.PI) / 2, { width: 0.6, height: 0.7 });
  // The chimney on the ridge.
  const [cx, cz] = [width * 0.26, z];
  const top = ridge + 0.9;
  const stack = local(cx, cz);
  chimney(parts, stack.x, stack.z, at(0, ridge - 0.6, 0).y, at(0, top, 0).y, wall, rotation);
  // The porch: a little gabled roof on two posts over the door, or a bench beside it.
  if (spec.porch === 'gable') {
    for (const side of [-0.75, 0.75]) parts.box(0.1, 2.3, 0.1, DARK_WOOD, at(spec.door + side, 1.15, front + 1.1));
    const { roof: cap, ends: capEnds } = halfHipRoof(1.9, 1.5, 2.3, 3.0, 0.2, 0.3);
    parts.add(cap, TILE, at(spec.door, 0, front + 0.9, { ry: rotation }));
    parts.add(capEnds, wall, at(spec.door, 0, front + 0.9, { ry: rotation }));
    parts.box(1.9, 0.12, 1.5, STONE, at(spec.door, 0.05, front + 0.9));
  } else {
    bench(parts, at, spec.door > 0 ? spec.door - 2.3 : spec.door + 2.3, front + 0.3);
  }
  // The barn door on the end wall: wide planks with a cross brace.
  if (spec.barn) {
    const side = width / 2 + 0.03;
    parts.box(0.1, 2.5, 2.8, WOOD, at(side, 1.25, z));
    for (const slant of [-1, 1]) parts.box(0.06, 0.12, 3.1, DARK_WOOD, at(side + 0.04, 1.25, z, { rx: slant * 0.62 }));
    parts.box(0.12, 0.14, 3.0, DARK_WOOD, at(side + 0.02, 2.55, z));
  }
  // The woodpile against the other end wall, under the eaves.
  const pileSide = spec.barn ? -1 : spec.door < 0 ? 1 : -1;
  const logs = new THREE.CylinderGeometry(0.1, 0.1, 1.0, 6).rotateX(Math.PI / 2);
  [4, 3, 2].forEach((count, layer) => {
    for (let k = 0; k < count; k++) {
      const spot = local(pileSide * (width / 2 + 0.4) + 0, z + (k - (count - 1) / 2) * 0.21);
      parts.add(logs, k % 2 ? '#a77a4a' : WOOD, {
        x: spot.x,
        y: frame.ground(pileSide * (width / 2 + 0.4), z) + 0.08 + layer * 0.17,
        z: spot.z,
        ry: rotation + Math.PI / 2,
      });
    }
  });

  // The garden: a fence on three sides and across the front, beds of sunflowers or cabbages.
  const { back } = PLOT;
  const fenceZ = spec.front ?? PLOT.front;
  const half = spec.half ?? 5;
  fence(parts, frame, -half, fenceZ, half, fenceZ);
  fence(parts, frame, -half, fenceZ, -half, back);
  fence(parts, frame, half, fenceZ, half, back);
  fence(parts, frame, -half, back, half, back);
  parts.box(1.1, 1.15, 0.1, '#dcd5c2', at(spec.door * 0.9, 0.58, fenceZ));
  const sunflowers = index % 2 === 0;
  for (const bx of [-3.4, -1.7, 1.7, 3.4]) {
    for (let k = 0; k < 3; k++) {
      const gz = front + 1.5 + k * 0.9;
      if (Math.abs(bx - spec.door) < 1.2) continue;
      const base = frame.ground(bx, gz);
      const lift = (y, dz = 0, extra = {}) => ({ ...local(bx, gz + dz), y: base + y, ry: rotation, ...extra });
      if (sunflowers) {
        const tall = 1.5 + (k % 2) * 0.3;
        parts.box(0.06, tall + 0.1, 0.06, '#4f7a3a', lift(tall / 2 - 0.05));
        parts.box(0.4, 0.4, 0.07, '#e5b52a', lift(tall + 0.1, 0.04));
        parts.box(0.2, 0.2, 0.09, '#5a3a22', lift(tall + 0.1, 0.06));
      } else {
        parts.add(new THREE.IcosahedronGeometry(0.26, 0), k % 2 ? '#7fa65a' : '#6f9650', lift(0.14, 0, { sy: 0.8 }));
      }
    }
  }
  // Washing on a line between two poles by the back fence.
  const lineZ = back + 1.2;
  for (const side of [-1, 1]) parts.box(0.08, 2.3, 0.08, DARK_WOOD, at(side * 3.4, 1.05, lineZ));
  parts.box(6.8, 0.03, 0.03, '#ece6d2', at(0, 2.05, lineZ));
  ['#d2603a', '#f0ece0', '#3d7fb0', '#d8b43a'].forEach((color, k) =>
    parts.box(0.55, 0.62, 0.03, color, at(-2.3 + k * 1.5, 1.72, lineZ)),
  );

  return {
    box: {
      ...local(0, (fenceZ + back) / 2),
      halfX: half + 0.2,
      halfZ: (fenceZ - back) / 2 + 0.2,
      rotation,
      radius: 0,
    },
    smoke: spec.smoke ? { ...local(cx, cz), y: at(0, top + 0.3, 0).y } : null,
  };
}

// --- The church ------------------------------------------------------------------------------

/** A tall window with a stepped round top, glowing at night, facing along `ry` from the point `p`. */
function archWindow(parts, glow, p, ry, width, height) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const at = (side, up, out) => ({ x: p.x + cos * side + sin * out, y: p.y + up, z: p.z - sin * side + cos * out, ry });
  glow.box(width, height, 0.05, '#ffffff', at(0, 0, 0.03));
  glow.box(width * 0.75, 0.2, 0.05, '#ffffff', at(0, height / 2 + 0.1, 0.03));
  glow.box(width * 0.4, 0.2, 0.05, '#ffffff', at(0, height / 2 + 0.3, 0.03));
  parts.box(width + 0.3, height + 0.2, 0.04, TRIM, at(0, 0.1, 0.0));
  parts.box(width * 0.75 + 0.3, 0.2, 0.04, TRIM, at(0, height / 2 + 0.2, 0.0));
  parts.box(width * 0.4 + 0.3, 0.25, 0.04, TRIM, at(0, height / 2 + 0.4, 0.0));
}

function churchBuilding(parts, glow, frame) {
  const { at, local, rotation } = frame;
  const WHITE = '#f1ede2';
  const [nave, tower] = [
    { width: 6.6, z0: -8.5, z1: 2.8, eave: 5, ridge: 8.6 },
    { half: 2.3, z: 5, top: 9.6 },
  ];
  const length = nave.z1 - nave.z0;
  const zMid = (nave.z0 + nave.z1) / 2;
  parts.box(nave.width + 0.4, 0.8, length + 0.4, STONE, at(0, 0, zMid));
  parts.box(nave.width, nave.eave, length, WHITE, at(0, nave.eave / 2, zMid));
  const { roof, ends } = halfHipRoof(nave.width, length, nave.eave, nave.ridge, 0.5, 1.6);
  parts.add(roof, TILE, at(0, 0, zMid, { ry: rotation }));
  parts.add(ends, WHITE, at(0, 0, zMid, { ry: rotation }));
  // The apse: a half round at the back under half a cone, each the half of a whole one that stands out of the back wall.
  parts.add(
    new THREE.CylinderGeometry(2.6, 2.6, nave.eave - 0.4, 10),
    WHITE,
    at(0, (nave.eave - 0.4) / 2, nave.z0, { ry: rotation }),
  );
  parts.add(new THREE.ConeGeometry(3.0, 2.2, 10), TILE, at(0, nave.eave + 0.7, nave.z0, { ry: rotation }));
  // Tall windows down both sides and over the door.
  for (const side of [-1, 1]) {
    for (const z of [-5.6, -2.6])
      archWindow(parts, glow, at(side * (nave.width / 2), 2.9, z), rotation + (side * Math.PI) / 2, 0.9, 2.2);
  }
  // The tower at the front, a belfry with openings, a cornice and the dome.
  const front = tower.z + tower.half;
  parts.box(tower.half * 2 + 0.3, 0.8, tower.half * 2 + 0.3, STONE, at(0, 0, tower.z));
  parts.box(tower.half * 2, tower.top, tower.half * 2, WHITE, at(0, tower.top / 2, tower.z));
  parts.box(tower.half * 2 + 0.6, 0.35, tower.half * 2 + 0.6, TRIM, at(0, tower.top + 0.1, tower.z));
  parts.box(1.5, 2.8, 0.14, DARK_WOOD, at(0, 1.4, front + 0.05));
  parts.box(1.9, 0.22, 0.2, TRIM, at(0, 2.9, front + 0.06));
  archWindow(parts, glow, at(0, 5.6, front), rotation, 0.9, 1.5);
  for (const side of [-1, 1])
    archWindow(parts, glow, at(side * tower.half, 5.6, tower.z), rotation + (side * Math.PI) / 2, 0.9, 1.5);
  // The belfry above the cornice: slim, with a dark opening each way, then the onion.
  const belfry = tower.top + 0.28;
  parts.box(2.6, 1.6, 2.6, WHITE, at(0, belfry + 0.8, tower.z));
  for (const [lx, lz, ry] of [
    [0, 1.31, 0],
    [0, -1.31, Math.PI],
    [1.31, 0, Math.PI / 2],
    [-1.31, 0, -Math.PI / 2],
  ]) {
    parts.box(0.8, 1.0, 0.06, '#2a2a2e', at(lx, belfry + 0.8, tower.z + lz, { ry: rotation + ry }));
  }
  parts.box(3.0, 0.3, 3.0, TRIM, at(0, belfry + 1.75, tower.z));
  const dome = belfry + 1.9;
  parts.add(new THREE.SphereGeometry(1.7, 8, 6), '#3a3d45', {
    ...local(0, tower.z),
    y: at(0, dome + 1.2, 0).y,
    sy: 1.25,
  });
  parts.add(new THREE.ConeGeometry(0.5, 1.5, 8), '#3a3d45', { ...local(0, tower.z), y: at(0, dome + 3.5, 0).y });
  const cross = at(0, dome + 4.5, 0);
  parts.box(0.08, 1.1, 0.08, '#d8a93a', { ...local(0, tower.z), y: cross.y });
  parts.box(0.5, 0.08, 0.08, '#d8a93a', { ...local(0, tower.z), y: cross.y + 0.15, ry: rotation });
}

/** The churchyard's wall, low and of stone, with a gate in the front of it. Returns the box that is solid. */
function churchyard(parts, frame) {
  const { at, local, rotation } = frame;
  const wall = { x: 8, back: -10.5, front: 10 };
  const run = (x0, z0, x1, z1) => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    parts.box(
      0.5,
      1.1,
      length,
      STONE,
      at((x0 + x1) / 2, 0.5, (z0 + z1) / 2, { ry: rotation + Math.atan2(x1 - x0, z1 - z0) }),
    );
  };
  run(-wall.x, wall.back, wall.x, wall.back);
  run(-wall.x, wall.back, -wall.x, wall.front);
  run(wall.x, wall.back, wall.x, wall.front);
  run(-wall.x, wall.front, -0.7, wall.front);
  run(0.7, wall.front, wall.x, wall.front);
  for (const side of [-0.7, 0.7]) parts.box(0.64, 1.8, 0.64, '#bdb9ac', at(side, 0.9, wall.front));
  parts.box(0.9, 1.3, 0.06, '#2f2f30', at(0, 0.7, wall.front));
  return {
    ...local(0, (wall.back + wall.front) / 2),
    halfX: wall.x + 0.3,
    halfZ: (wall.front - wall.back) / 2 + 0.3,
    rotation,
    radius: 0,
  };
}

// --- The pub ---------------------------------------------------------------------------------

/** A bicycle leaning on a wall, its wheels along the wall: frame `at` the point (x, y, z) of the world, along `ry`. */
function bicycle(parts, base, ry) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const spot = (along, y) => ({ x: base.x + sin * along, y: base.y + y, z: base.z + cos * along });
  for (const along of [-0.55, 0.55])
    parts.add(new THREE.TorusGeometry(0.32, 0.03, 4, 10), '#3b3f3c', {
      ...spot(along, 0.34),
      ry: ry + Math.PI / 2,
    });
  const color = '#c4352a';
  parts.beam(spot(-0.55, 0.34), spot(-0.1, 0.62), 0.04, color);
  parts.beam(spot(-0.1, 0.62), spot(0.4, 0.62), 0.04, color);
  parts.beam(spot(0.4, 0.62), spot(0.55, 0.34), 0.04, color);
  parts.beam(spot(-0.55, 0.34), spot(-0.1, 0.34), 0.04, color);
  parts.box(0.1, 0.05, 0.4, '#3b3f3c', { ...spot(0.45, 0.78), ry });
}

/** The pub, with its solid parts added to `obstacles`. Gives back the two trees over its tables. */
function pubBuilding(parts, glow, frame, obstacles) {
  const trees = [];
  const { at, local, rotation } = frame;
  const [width, depth, eave, ridge] = [12.5, 5.2, 2.9, 5.1];
  const z = -3.4;
  const front = z + depth / 2;
  const wall = '#e3c682';
  parts.box(width + 0.3, 1.0, depth + 0.3, STONE, at(0, -0.1, z));
  parts.box(width, eave, depth, wall, at(0, eave / 2, z));
  const { roof, ends } = halfHipRoof(depth, width, eave, ridge, 0.5, 1.2);
  const turn = at(0, 0, z, { ry: rotation + Math.PI / 2 });
  parts.add(roof, TILE, turn);
  parts.add(ends, wall, turn);
  // A door in the middle under a little canopy, windows either side, and one in each end.
  parts.box(1.2, 2.1, 0.1, '#3f6b4a', at(-1.2, 1.05, front + 0.02));
  parts.box(1.9, 0.12, 0.7, TILE_DARK, at(-1.2, 2.5, front + 0.3));
  for (const x of [-4.8, -3.2, 1.0, 2.8, 4.6])
    window(parts, glow, at(x, 1.6, front), rotation, { shutters: '#3f6b4a' });
  for (const side of [-1, 1]) window(parts, glow, at(side * (width / 2), 1.7, z), rotation + (side * Math.PI) / 2);
  const stack = local(-width * 0.3, z);
  chimney(parts, stack.x, stack.z, at(0, ridge - 0.6, 0).y, at(0, ridge + 0.9, 0).y, wall, rotation);
  // The sign: a board on a bracket at the corner of the front, with a mug of beer painted on both faces.
  const sx = width / 2 - 0.9;
  parts.box(0.08, 0.08, 1.1, '#2f2f30', at(sx, 3.34, front + 0.55));
  parts.box(1.0, 1.0, 0.06, '#2f5f86', at(sx, 2.8, front + 1.0));
  for (const side of [-1, 1]) {
    const paint = (lx, ly, w, h, color) =>
      parts.box(w, h, 0.03, color, at(sx + lx, 2.8 + ly, front + 1.0 + side * 0.045));
    paint(-0.05, -0.08, 0.34, 0.46, '#e5b52a');
    paint(-0.05, 0.2, 0.38, 0.12, '#f7f3e4');
    paint(0.2, -0.08, 0.1, 0.26, '#e5b52a');
  }
  // A bicycle against the front wall.
  const spot = local(4.2, front + 0.35);
  bicycle(parts, { x: spot.x, y: at(0, 0, 0).y, z: spot.z }, rotation + Math.PI / 2);
  // Tables and benches under two chestnut trees. A tree with its tables is one solid ring.
  for (const tx of [-5.6, 5.6]) {
    const tz = front + 2.4;
    const tree = local(tx, tz);
    trees.push({ x: tree.x, y: at(0, 0, 0).y, z: tree.z, height: 6.6, leaves: tx < 0 ? '#c0702c' : '#b25a26' });
    parts.box(0.8, 0.07, 1.6, WOOD, at(tx, 0.8, tz + 0.4));
    for (const lz of [-0.6, 0.6]) parts.box(0.7, 0.8, 0.08, DARK_WOOD, at(tx, 0.4, tz + 0.4 + lz));
    for (const lx of [-0.75, 0.75]) {
      parts.box(0.3, 0.07, 1.6, WOOD, at(tx + lx, 0.48, tz + 0.4));
      for (const lz of [-0.6, 0.6]) parts.box(0.24, 0.48, 0.07, DARK_WOOD, at(tx + lx, 0.22, tz + 0.4 + lz));
    }
  }
  obstacles.push({ ...local(0, z), halfX: width / 2 + 0.4, halfZ: depth / 2 + 0.4, rotation, radius: 0 });
  for (const { x, z } of trees) obstacles.push({ x, z, radius: 1.7 });
  return trees;
}

export const buildFootHouses = (group, obstacles) => runToEnd(footHousesSlices(group, obstacles));

/** Builds the village's houses as buildFootHouses does, yielding between them so they can be built a slice at a time (see core/slices.js). */
export function* footHousesSlices(group, obstacles) {
  const parts = new PartsBuilder();
  const glow = new PartsBuilder();
  const smokes = [];
  for (const [i, site] of houses.entries()) {
    const built = house(parts, glow, site, SPECS[i], i);
    obstacles.push(built.box);
    if (built.smoke) smokes.push(built.smoke);
    if (i % 2 === 1) yield 'houses';
  }
  const churchFrame = framer(church);
  churchBuilding(parts, glow, churchFrame);
  obstacles.push(churchyard(parts, churchFrame));
  yield 'church';
  const trees = pubBuilding(parts, glow, framer(pub), obstacles);
  // And the old lime on the square, with the bench round it (see footsquare.js).
  const lime = framer(FOOT_TOWN.lime).at(0, 0, 0);
  plantTrees(group, [...trees, { x: lime.x, y: lime.y, z: lime.z, height: 8.5, leaves: '#d2ae3a' }]);
  yield 'pub';
  group.add(parts.mesh());
  const lit = createGlowMaterial();
  group.add(glow.mesh({ material: lit, castShadow: false }));
  const smoke = createSmokes(group, smokes);
  return {
    update(time, night) {
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.4;
      smoke.update(time);
    },
  };
}
