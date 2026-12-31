// What stands on the summit's level top (SUMMIT_TOP in alpine.js): a little round chapel of stone
// with a pointed roof under its snow, its windows lit at dusk; a squat weather station with a mast
// on its roof whose cups spin in the wind and whose vane swings round, a lamp on top of it lit at
// night and a white screen for the thermometers on legs beside it; and between them, looking out
// over the plateau, a cairn of stones with a bench beside it.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { smoothstep } from '../../core/math.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, bevelledBox } from '../build.js';
import { createGlowMaterial, TRIM } from './footkit.js';
import { createRig, pose } from './rig.js';
import { SUMMIT_TOP } from '../alpine.js';

const STONE = '#9a948a';
const STONE_DARK = '#7e786f';
const SHINGLE = '#5a4638';
/** The chapel's walls, limewashed a warm white over the stone. */
const LIMEWASH = '#ddd3c2';
const SNOW = '#eef4fb';
const WOOD = '#7a5a3e';
const WHITE = '#e9ecee';
const STEEL = '#a7adb3';

const soft = (parts, width, height, depth, color, transform, cut = 0.12) =>
  parts.add(bevelledBox(width, height, depth, Math.min(cut, Math.min(width, height, depth) / 3)), color, transform);

/** The round chapel, its door facing `door` (as a model's heading), on the ground at `y`. */
function chapel(parts, glow, { x, z, radius }, y, door) {
  const sides = 12;
  const wall = 3.2;
  parts.add(new THREE.CylinderGeometry(radius, radius + 0.15, wall + 1.2, sides), LIMEWASH, {
    x,
    y: y + (wall - 1.2) / 2,
    z,
  });
  parts.add(new THREE.CylinderGeometry(radius + 0.22, radius + 0.3, 1.0, sides), STONE_DARK, { x, y: y - 0.2, z });
  // The roof, a steep cone of shingles, its snow, and a little cross on its point.
  const eave = y + wall;
  parts.add(new THREE.ConeGeometry(radius + 0.5, 3.0, sides), SHINGLE, { x, y: eave + 1.5, z });
  parts.add(new THREE.ConeGeometry(radius + 0.62, 2.7, sides), SNOW, { x, y: eave + 1.62, z });
  parts.add(new THREE.CylinderGeometry(radius + 0.1, radius + 0.1, 0.3, sides), STONE_DARK, { x, y: eave - 0.1, z });
  parts.box(0.1, 0.9, 0.1, '#4a3a2e', { x, y: eave + 3.45, z });
  parts.box(0.46, 0.1, 0.1, '#4a3a2e', { x, y: eave + 3.62, z, ry: door });
  // How far out the wall's face is, the way `a` from the door, `up` above the ground: it has twelve
  // flat sides and leans in a little as it rises.
  const face = (a, up) => {
    const step = (Math.PI * 2) / sides;
    const r = radius + 0.15 * (1 - (up + 1.2) / (wall + 1.2));
    const off = ((((door + a) % step) + step) % step) - step / 2;
    return (r * Math.cos(step / 2)) / Math.cos(off);
  };
  const out = (a, d) => ({ x: x + Math.sin(door + a) * d, z: z + Math.cos(door + a) * d });
  // The door, framed in paler stone, and the narrow windows round the wall.
  const front = face(0, 1);
  parts.box(1.0, 1.9, 0.3, '#5a3a26', { ...out(0, front), y: y + 0.95, ry: door });
  parts.box(1.3, 0.3, 0.34, '#c8c0b2', { ...out(0, front + 0.02), y: y + 2.05, ry: door });
  const [sin, cos] = [Math.sin(door), Math.cos(door)];
  for (const side of [-1, 1]) {
    const p = out(0, front + 0.02);
    parts.box(0.18, 2.1, 0.34, '#c8c0b2', {
      x: p.x + cos * side * 0.6,
      y: y + 1.0,
      z: p.z - sin * side * 0.6,
      ry: door,
    });
  }
  for (const a of [Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const r = face(a, 1.9);
    glow.box(0.32, 0.8, 0.12, '#ffffff', { ...out(a, r + 0.02), y: y + 1.9, ry: door + a });
    parts.box(0.5, 1.0, 0.1, '#c8c0b2', { ...out(a, r - 0.02), y: y + 1.9, ry: door + a });
  }
  // A step of stone before the door, and snow drifted against the wall on the weather side.
  parts.box(1.6, 0.2, 0.8, STONE_DARK, { ...out(0, front + 0.35), y: y + 0.08, ry: door });
  soft(
    parts,
    2.4,
    0.6,
    1.0,
    SNOW,
    { ...out(Math.PI * 0.8, radius + 0.25), y: y + 0.15, ry: door + Math.PI * 0.8 },
    0.25,
  );
}

/** The weather station: a squat hut of white-painted stone, its mast and the white screen beside it. */
function station(parts, glow, { x, z, halfX, halfZ, rotation }, y) {
  const [sin, cos] = [Math.sin(rotation), Math.cos(rotation)];
  const at = (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos });
  const put = (lx, ly, lz, extra = {}) => ({ ...at(lx, lz), y: y + ly, ry: rotation, ...extra });
  // The hut takes the west of its plot, the screen stands in the east.
  const [w, d, cx] = [halfX * 2 - 1.6, halfZ * 2 - 0.6, -0.8];
  parts.box(w, 3.4, d, WHITE, put(cx, 0.7, 0));
  parts.box(w + 0.3, 0.9, d + 0.3, STONE_DARK, put(cx, -0.15, 0));
  parts.box(w + 0.4, 0.25, d + 0.4, '#8a8f94', put(cx, 2.52, 0));
  soft(parts, w + 0.3, 0.35, d + 0.3, SNOW, put(cx, 2.78, 0), 0.15);
  // Its door and a window to the north, where the car comes, and a window at each end.
  parts.box(0.9, 1.8, 0.08, '#3d5a7a', put(cx - 0.8, 0.9, -d / 2 - 0.02));
  for (const [lx, lz, ry] of [
    [cx + 0.8, -d / 2, Math.PI],
    [cx + w / 2, 0, Math.PI / 2],
    [cx - w / 2, 0, -Math.PI / 2],
  ]) {
    const [os, oc] = [Math.sin(ry), Math.cos(ry)];
    glow.box(0.8, 0.6, 0.06, '#ffffff', put(lx + os * 0.03, 1.55, lz + oc * 0.03, { ry: rotation + ry }));
    parts.box(1.0, 0.8, 0.04, TRIM, put(lx + os * 0.01, 1.55, lz + oc * 0.01, { ry: rotation + ry }));
  }
  // The mast on the roof, braced, with its lamp at the top.
  const mastFoot = 2.95;
  const mastTop = 9.2;
  const [mx, mz] = [cx + 1.0, 0.3];
  parts.box(0.18, mastTop - mastFoot, 0.18, STEEL, put(mx, (mastTop + mastFoot) / 2, mz));
  for (const [ox, oz] of [
    [-0.8, -0.6],
    [0.6, -0.6],
    [0, 0.9],
  ]) {
    parts.beam({ ...at(mx + ox, mz + oz), y: y + mastFoot }, { ...at(mx, mz), y: y + mastFoot + 2.2 }, 0.05, STEEL);
  }
  parts.box(1.2, 0.06, 0.06, STEEL, put(mx, mastTop - 1.2, mz));
  glow.box(0.18, 0.2, 0.18, '#ffffff', put(mx, mastTop + 0.1, mz));
  // A solar panel on the roof.
  parts.box(1.3, 0.06, 0.9, '#2c3e5a', put(cx - 0.8, 3.25, 0.3, { rx: -0.6 }));
  parts.box(0.08, 0.4, 0.08, STEEL, put(cx - 0.8, 3.05, 0.55));
  // The screen for the thermometers: a white slatted box on four legs, beside its east end.
  const sx = halfX - 0.55;
  const sz = halfZ - 0.7;
  for (const [ox, oz] of [
    [-0.3, -0.3],
    [0.3, -0.3],
    [-0.3, 0.3],
    [0.3, 0.3],
  ])
    parts.box(0.06, 1.2, 0.06, WHITE, put(sx + ox, 0.6, sz + oz));
  for (let k = 0; k < 4; k++) parts.box(0.8, 0.12, 0.7, WHITE, put(sx, 1.27 + k * 0.15, sz));
  parts.box(0.95, 0.06, 0.85, WHITE, put(sx, 1.88, sz));
  soft(parts, 0.9, 0.1, 0.8, SNOW, put(sx, 1.95, sz), 0.04);
  return { mast: { ...at(mx, mz), y: y + mastTop } };
}

/** The anemometer's cups on their arms, turning about the upright, and the vane, swinging about it. */
function windGeometries() {
  const cups = new PartsBuilder();
  cups.add(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), STEEL, { y: 0.2 });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    cups.box(0.5, 0.03, 0.03, STEEL, { x: Math.cos(a) * 0.25, y: 0.4, z: -Math.sin(a) * 0.25, ry: a });
    cups.add(new THREE.ConeGeometry(0.09, 0.16, 6), WHITE, {
      x: Math.cos(a) * 0.5,
      y: 0.4,
      z: -Math.sin(a) * 0.5,
      rz: Math.PI / 2,
      ry: a + Math.PI / 2,
    });
  }
  const vane = new PartsBuilder();
  vane.add(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6), STEEL, { y: 0.15 });
  vane.box(0.03, 0.03, 0.9, STEEL, { y: 0.3, z: -0.1 });
  vane.box(0.02, 0.24, 0.3, '#d8452f', { y: 0.36, z: -0.5 });
  vane.box(0.08, 0.06, 0.12, STEEL, { y: 0.3, z: 0.38 });
  return [cups.geometry(), vane.geometry()];
}

/** The cairn of stones, and the bench beside it looking out over the plateau. */
function cairn(parts, { x, z, radius }, y) {
  const stones = [
    [0, 0.3, 0, 0.95, 0.6],
    [0.1, 0.85, -0.05, 0.75, 0.5],
    [-0.05, 1.3, 0.05, 0.55, 0.45],
    [0.05, 1.68, 0, 0.38, 0.4],
    [0.6, 0.25, 0.35, 0.4, 0.5],
    [-0.55, 0.22, -0.4, 0.35, 0.5],
  ];
  for (const [i, [ox, oy, oz, size, squash]] of stones.entries()) {
    parts.add(new THREE.IcosahedronGeometry(size, 0), i % 2 ? STONE : STONE_DARK, {
      x: x + ox,
      y: y + oy,
      z: z + oz,
      sy: squash,
      ry: i * 1.3,
    });
  }
  soft(parts, 0.5, 0.18, 0.45, SNOW, { x: x + 0.05, y: y + 1.95, z }, 0.08);
  parts.box(0.08, 0.9, 0.08, '#5a4030', { x: x + 0.05, y: y + 2.3, z });
  // The bench, south of the cairn, facing out.
  const bz = z + radius + 0.75;
  parts.box(1.7, 0.08, 0.42, WOOD, { x, y: y + 0.46, z: bz });
  parts.box(1.7, 0.36, 0.06, WOOD, { x, y: y + 0.74, z: bz - 0.22, rx: 0.15 });
  for (const side of [-1, 1]) {
    parts.box(0.1, 0.46, 0.38, STONE_DARK, { x: x + side * 0.7, y: y + 0.21, z: bz });
  }
  soft(parts, 1.6, 0.1, 0.38, SNOW, { x, y: y + 0.54, z: bz }, 0.04);
  return bz;
}

/** The summit's chapel, weather station, cairn and bench. */
export const buildSummitTop = (group, obstacles) => runToEnd(summitTopSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* summitTopSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const glow = new PartsBuilder();
  const { chapel: c, station: s, cairn: k, open } = SUMMIT_TOP;
  const ground = p => terrainHeight(p.x, p.z);
  // The chapel's door looks across the top to where the cars turn.
  chapel(parts, glow, c, ground(c), Math.atan2(open.x - c.x, open.z - c.z));
  yield 'summittop';
  const { mast } = station(parts, glow, s, ground(s));
  const bench = cairn(parts, k, ground(k));
  const mesh = parts.mesh();
  mesh.name = 'summit-top';
  group.add(mesh);
  const lit = createGlowMaterial();
  group.add(glow.mesh({ material: lit, castShadow: false }));

  const wind = createRig(windGeometries(), { castShadow: false });
  wind.mesh.name = 'summit-anemometer';
  group.add(wind.mesh);
  let spin = 0;
  let time = 0;
  const turn = (dt = 0) => {
    time += dt;
    spin += dt * (5 + Math.sin(time * 0.3) * 1.5);
    // The vane, at the other end of the arm, swings slowly about the wind's way.
    const [sin, cos] = [Math.sin(s.rotation), Math.cos(s.rotation)];
    wind.set(
      1,
      pose({ x: mast.x - 0.55 * cos, y: mast.y - 1.2, z: mast.z + 0.55 * sin, ry: 2.2 + Math.sin(time * 0.17) * 0.4 }),
    );
    wind.set(0, pose({ x: mast.x + 0.55 * cos, y: mast.y - 1.2, z: mast.z - 0.55 * sin, ry: spin }));
    wind.flush();
  };
  turn();
  wind.settle();

  obstacles.push(
    { x: c.x, z: c.z, radius: c.radius + 0.8 },
    { x: s.x, z: s.z, halfX: s.halfX, halfZ: s.halfZ, rotation: s.rotation, radius: 0 },
    { x: k.x, z: k.z, radius: k.radius },
    { ax: k.x - 0.85, az: bench, bx: k.x + 0.85, bz: bench, radius: 0.3 },
  );

  return {
    update(dt, night) {
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.2;
      turn(dt);
    },
  };
}
