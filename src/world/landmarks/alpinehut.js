// The mountain hotel at the end of the road (HOTEL in alpine.js) and the small refuge out on the
// plateau (REFUGE). The hotel is an old one, modelled on the hostel on Hala Ornak in the Western
// Tatras (models/loghotel.py): a steep gabled house of fieldstone with a long wing of logs, deep in
// snow, its windows lit at dusk and smoke from its two chimneys. Skis lean by its door, and the
// hut's dog lies on the step, lifting its head when a car comes near. The terrace at its west end
// has its tables swept clear; against its east end the snowcat stands with the supply sledge hitched
// behind. The refuge is one room of stone under a hipped roof, with a porch, a bench and a woodpile,
// modelled on the Rainer hut in the High Tatras (models/rockrefuge.py).
import * as THREE from 'three';
import { damp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, bevelledBox, gableEnds, gableRoof } from '../build.js';
import { createGlowMaterial, createSmokes, GLASS } from './footkit.js';
import { createRig, pose } from './rig.js';
import { HOTEL, REFUGE } from '../alpine.js';
import { building } from './homes.js';
import { roofOverBox } from '../roofs.js';

const LOGS = ['#5a4131', '#4e3829'];
const ROOF = '#45372f';
const SNOW = '#eef4fb';
const IRON = '#3a3a3c';

/** A box with its edges rounded off by `cut`, as snow lies: soft, whatever the builder's own bevel. */
export function soft(parts, width, height, depth, color, transform, cut = 0.15) {
  parts.add(bevelledBox(width, height, depth, Math.min(cut, Math.min(width, height, depth) / 3)), color, transform);
}

/**
 * A steep roof over a box `length` along X and `depth` along Z whose walls reach `eave`, its ridge
 * along X at `ridge`: dark boards under a quilt of snow `snow` thick that reaches a little past them
 * and is rounded off along the eaves. Gives back where the top of the snow lies at the eaves and how
 * steep it is, for what stands on the roof or hangs from it.
 */
export function snowyRoof(parts, { length, depth, eave, ridge, overhang, x = 0, y = 0, z = 0, snow = 0.45, ry = 0 }) {
  const turn = ry + Math.PI / 2;
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const where = (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos });
  const board = 0.18;
  parts.add(gableRoof(depth, length, eave, ridge, overhang, board), ROOF, { x, y, z, ry: turn });
  parts.add(gableEnds(depth, length, eave, ridge), LOGS[1], { x, y, z, ry: turn });
  const reach = overhang + 0.12;
  parts.add(gableRoof(depth, length, eave + board, ridge + board, reach, snow), SNOW, { x, y, z, ry: turn });
  const slope = (ridge - eave) / (depth / 2);
  const tip = eave + board - slope * reach;
  // The snow rounded over the eaves, drooping a little.
  for (const side of [-1, 1]) {
    soft(
      parts,
      length + reach * 2 + 0.1,
      snow + 0.12,
      0.5,
      SNOW,
      {
        ...where(0, side * (depth / 2 + reach - 0.12)),
        y: y + tip + snow / 2 - 0.02,
        ry,
        rx: side * Math.atan(slope) * 0.5,
      },
      0.2,
    );
  }
  return { tip, slope, reach, snowTop: tip + snow };
}

// --- The hotel ------------------------------------------------------------------------------------

/** The storeys of a log house: stone to `stone`, logs on up to `eave`, the ridge at `ridge`, a log every `course`. */
export const STOREY = { stone: 3.6, eave: 9.4, ridge: 15.1, course: 0.322 };

/**
 * One course of logs round a box `length` by `depth`, its middle at height `y`: every other course
 * stands out a little further, and at the corners the ends of the front and back logs stick out
 * past the ends, then those of the end logs past the front and back. `logs` are the two colours they take in turn.
 */
export function logCourse(parts, length, depth, y, k, logs = LOGS) {
  const out = k % 2 ? 0.06 : 0.1;
  const color = logs[k % 2];
  const [hx, hz] = [length / 2 + out, depth / 2 + out];
  parts.box(hx * 2, STOREY.course, hz * 2, color, { y });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      if (k % 2) parts.box(0.24, STOREY.course - 0.004, 0.3, color, { x: sx * (hx - 0.12), y, z: sz * (hz + 0.15) });
      else parts.box(0.3, STOREY.course - 0.004, 0.24, color, { x: sx * (hx + 0.15), y, z: sz * (hz - 0.12) });
    }
  }
}

/** The snowcat against the east end, facing out over the yard, and the supply sledge hitched behind it. */
function buildSnowcat(parts, glow) {
  const { lx, lz } = HOTEL.snowcat;
  const RED = '#c2412f';
  const TRACK = '#2e2e30';
  // Its tracks, either side, with their cleats.
  for (const side of [-1, 1]) {
    const x = lx + side * 1.0;
    parts.box(0.55, 0.75, 3.4, TRACK, { x, y: 0.4, z: lz });
    for (let k = 0; k < 9; k++) parts.box(0.6, 0.06, 0.12, '#55565a', { x, y: 0.79, z: lz - 1.55 + k * 0.39 });
    for (const end of [-1, 1]) {
      parts.add(new THREE.CylinderGeometry(0.36, 0.36, 0.57, 8), '#5f6064', {
        x,
        y: 0.4,
        z: lz + end * 1.55,
        rz: Math.PI / 2,
      });
    }
  }
  // Its body and cab.
  parts.box(1.5, 0.6, 3.3, RED, { x: lx, y: 0.95, z: lz });
  parts.box(1.9, 0.12, 3.2, '#9a3326', { x: lx, y: 1.3, z: lz });
  parts.box(1.6, 1.0, 1.6, RED, { x: lx, y: 1.86, z: lz + 0.35 });
  parts.box(1.66, 0.55, 1.7, GLASS, { x: lx, y: 2.0, z: lz + 0.35 });
  parts.box(1.5, 0.08, 1.5, '#9a3326', { x: lx, y: 2.4, z: lz + 0.35 });
  soft(parts, 1.4, 0.16, 1.4, SNOW, { x: lx, y: 2.51, z: lz + 0.35 }, 0.06);
  glow.box(0.2, 0.12, 0.05, '#ffffff', { x: lx - 0.55, y: 1.15, z: lz + 1.66 });
  glow.box(0.2, 0.12, 0.05, '#ffffff', { x: lx + 0.55, y: 1.15, z: lz + 1.66 });
  parts.box(0.12, 0.12, 0.12, '#e0a020', { x: lx, y: 2.65, z: lz + 0.6 });
  // The blade in front, raised, and the comb behind.
  parts.box(2.5, 0.7, 0.12, '#c9ccd0', { x: lx, y: 0.75, z: lz + 2.05, rx: -0.15 });
  for (const side of [-1, 1])
    parts.beam({ x: lx + side * 0.6, y: 0.75, z: lz + 1.95 }, { x: lx + side * 0.6, y: 0.9, z: lz + 1.5 }, 0.1, IRON);
  parts.box(2.2, 0.3, 0.5, '#5f6064', { x: lx, y: 0.45, z: lz - 1.95 });
  // The sledge: a deck on runners, crates and a sack under a tarpaulin, and the bar to the snowcat.
  const s = HOTEL.sledge;
  for (const side of [-1, 1]) {
    parts.box(0.08, 0.1, 2.5, '#5a5c60', { x: s.lx + side * 0.6, y: 0.08, z: s.lz });
    parts.box(0.08, 0.1, 0.4, '#5a5c60', { x: s.lx + side * 0.6, y: 0.2, z: s.lz + 1.3, rx: -0.6 });
    for (const end of [-0.9, 0.9])
      parts.box(0.08, 0.26, 0.08, '#5a5c60', { x: s.lx + side * 0.6, y: 0.25, z: s.lz + end });
  }
  parts.box(1.4, 0.08, 2.4, '#8a6540', { x: s.lx, y: 0.4, z: s.lz });
  parts.box(0.7, 0.5, 0.6, '#a07a4a', { x: s.lx - 0.3, y: 0.69, z: s.lz - 0.6 });
  parts.box(0.6, 0.4, 0.5, '#a07a4a', { x: s.lx + 0.35, y: 0.64, z: s.lz - 0.55 });
  parts.box(1.2, 0.55, 0.9, '#4f6b4a', { x: s.lx, y: 0.71, z: s.lz + 0.55 });
  soft(parts, 1.1, 0.12, 0.8, SNOW, { x: s.lx, y: 1.03, z: s.lz + 0.55 }, 0.05);
  parts.beam({ x: s.lx, y: 0.4, z: s.lz + 1.2 }, { x: lx, y: 0.45, z: lz - 2.2 }, 0.08, IRON);
}

/** The dog: a big mountain dog lying on the step, its head on its paws, in two parts for its head to lift. */
function dogGeometries() {
  const BROWN = '#8a4f2a';
  const WHITE = '#efe6d8';
  const body = new PartsBuilder({ bevel: 0.06 })
    .box(0.5, 0.34, 0.95, BROWN, { y: 0.17 })
    .box(0.36, 0.2, 0.5, WHITE, { y: 0.1, z: 0.3 })
    .box(0.13, 0.1, 0.42, WHITE, { x: -0.13, y: 0.05, z: 0.6 })
    .box(0.13, 0.1, 0.42, WHITE, { x: 0.13, y: 0.05, z: 0.6 })
    .box(0.18, 0.16, 0.36, BROWN, { x: 0.27, y: 0.08, z: -0.25 })
    .box(0.12, 0.1, 0.5, BROWN, { x: -0.12, y: 0.06, z: -0.68, ry: 0.5 })
    .geometry();
  const head = new PartsBuilder({ bevel: 0.05 })
    .box(0.34, 0.3, 0.32, BROWN, { y: 0.06, z: 0.06 })
    .box(0.2, 0.15, 0.2, WHITE, { y: -0.02, z: 0.28 })
    .box(0.08, 0.06, 0.06, '#2a2220', { y: 0.04, z: 0.39 })
    .box(0.08, 0.2, 0.12, '#5a3420', { x: -0.19, y: 0.02, z: 0.02 })
    .box(0.08, 0.2, 0.12, '#5a3420', { x: 0.19, y: 0.02, z: 0.02 })
    .box(0.06, 0.12, 0.2, WHITE, { y: 0.2, z: 0.12 })
    .geometry();
  return [body, head];
}

/** Where its front door is along it, and how high the step before it and the snow on its terrace lie. */
const DOOR = 9.5;
const STEP = 0.16;
const DECK = 0.95;
/** The tops of its chimneys, where the smoke comes out: [x, y, z] in its own frame. */
const CHIMNEYS = [
  [3.3, 14.1, -2.9],
  [-4.6, 11, -0.7],
];
/** The tables on its terrace: [x, z, turned]. */
const TABLES = [
  [14.9, 3.7, 0.06],
  [17.2, 3.6, -0.08],
  [15.9, 0.7, 0.03],
];

/** The hotel at the end of the road. */
export const buildAlpineHut = (group, obstacles) => runToEnd(alpineHutSlices(group, obstacles));

/** Builds the hotel as buildAlpineHut does, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* alpineHutSlices(group, obstacles) {
  const y0 = terrainHeight(HOTEL.x, HOTEL.z);
  const at = (lx, ly, lz) => ({ ...HOTEL.at(lx, lz), y: y0 + ly, ry: HOTEL.rotation });
  const house = new PartsBuilder();
  building('loghotel')?.add(house, at(0, 0, 0));
  yield 'body';
  const table = building('picnictable');
  for (const [lx, lz, turned] of TABLES) {
    table?.add(house, { ...at(lx, DECK, lz), ry: HOTEL.rotation + turned }, ['table']);
  }
  const mesh = house.mesh();
  mesh.name = 'mountain-hotel';
  group.add(mesh);
  yield 'gear';
  const parts = new PartsBuilder({ bevel: 0.04 });
  const glow = new PartsBuilder();
  buildSnowcat(parts, glow);
  const lit = createGlowMaterial();
  for (const cat of [parts.mesh(), glow.mesh({ material: lit, castShadow: false })]) {
    cat.position.set(HOTEL.x, y0, HOTEL.z);
    cat.rotation.y = HOTEL.rotation;
    cat.name = 'mountain-hotel-snowcat';
    group.add(cat);
  }
  const smoke = createSmokes(
    group,
    CHIMNEYS.map(([lx, ly, lz]) => at(lx, ly, lz)),
    { puffs: 6, rate: 0.07, rise: 10, size: 0.55 },
  );

  // The dog, in a rig of its own: asleep, and its head lifted to look when a car comes within 14 m.
  const dogAt = HOTEL.at(HOTEL.dog.lx, HOTEL.dog.lz);
  const dogY = y0 + STEP;
  const facing = HOTEL.rotation - 0.25;
  const rig = createRig(dogGeometries(), { reach: { x: dogAt.x, y: dogY + 0.5, z: dogAt.z, radius: 2 } });
  rig.mesh.name = 'mountain-hotel-dog';
  group.add(rig.mesh);
  const nose = { x: dogAt.x + Math.sin(facing) * 0.48, z: dogAt.z + Math.cos(facing) * 0.48 };
  let lift = 0;
  let time = 0;
  const pose3 = new THREE.Matrix4();
  function placeDog(dt, near) {
    lift = damp(lift, near ? 1 : 0, 2.4, dt);
    rig.set(0, pose({ x: dogAt.x, y: dogY + Math.sin(time * 1.5) * 0.008, z: dogAt.z, ry: facing }, pose3));
    rig.set(
      1,
      pose({
        x: nose.x,
        y: dogY + 0.22 + lift * 0.18,
        z: nose.z,
        ry: facing + lift * Math.sin(time * 0.6) * 0.35,
        rx: 0.35 * (1 - lift),
      }),
    );
    rig.flush();
  }
  placeDog(0, false);
  rig.settle();

  const [hx, hz] = [HOTEL.length / 2, HOTEL.depth / 2];
  const box = (lx0, lx1, lz0, lz1) => ({
    ...HOTEL.at((lx0 + lx1) / 2, (lz0 + lz1) / 2),
    halfX: (lx1 - lx0) / 2,
    halfZ: (lz1 - lz0) / 2,
    rotation: HOTEL.rotation,
    radius: 0,
  });
  const { x0, x1, z0, z1 } = HOTEL.terrace;
  obstacles.push(
    // The stone house, with the bench, the skis and the step before it.
    box(-0.9, hx + 0.3, -hz - 0.3, hz + 1.55),
    // The wing of logs, set back from its front, with the posts its end stands on.
    box(-hx - 0.35, -0.6, -4.95, 3.9),
    box(x0 + 0.3, x1 + 0.1, z0, z1 + 0.1),
    // The snowcat and its sledge, close against the east end.
    box(-hx - 3.4, -hx - 0.35, HOTEL.sledge.lz - 1.35, HOTEL.snowcat.lz + 2.3),
  );

  // The eaves over the front door, which keep the snow off the step: they come down towards their edge.
  const porch = roofOverBox({
    ...HOTEL.at(DOOR, hz + 0.5),
    halfX: 1.4,
    halfZ: 0.5,
    rotation: HOTEL.rotation,
    floor: y0,
    height: (lx, lz) => y0 + 3.5 - lz * 1.3,
  });

  return {
    /** The eaves over the door, as a roof that keeps off the snow (see world/roofs.js). */
    shelters: [porch],
    update(dt, night, player) {
      time += dt;
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.4;
      smoke.update(time);
      const near = player ? Math.hypot(player.x - dogAt.x, player.z - dogAt.z) < 14 : false;
      placeDog(dt, near);
    },
  };
}

// --- The refuge -----------------------------------------------------------------------------------

/** The top of its chimney, where the smoke comes out: [x, y, z] in its own frame. */
const REFUGE_CHIMNEY = [-0.75, 6.45, -0.45];

/** Builds it all at once (see refugeSlices). */
export const buildRefuge = (group, obstacles) => runToEnd(refugeSlices(group, obstacles));

/**
 * The small hut on the plateau.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* refugeSlices(group, obstacles) {
  const [hw, hd] = [REFUGE.width / 2, REFUGE.depth / 2];
  // Level with the ground under its middle on average, the plinth reaching down to the rest.
  const corners = [
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
  ].map(([lx, lz]) => {
    const p = REFUGE.at(lx, lz);
    return terrainHeight(p.x, p.z);
  });
  const y0 = corners.reduce((sum, h) => sum + h, 0) / corners.length;
  const parts = new PartsBuilder();
  building('rockrefuge')?.add(parts, { x: REFUGE.x, y: y0, z: REFUGE.z, ry: REFUGE.rotation });
  yield 'walls';
  const mesh = parts.mesh();
  mesh.name = 'mountain-refuge';
  group.add(mesh);
  const [lx, ly, lz] = REFUGE_CHIMNEY;
  const smoke = createSmokes(group, [{ ...REFUGE.at(lx, lz), y: y0 + ly }], {
    puffs: 5,
    rate: 0.08,
    rise: 8,
    size: 0.45,
  });
  const box = (z0, z1, halfX) => ({
    ...REFUGE.at(0, (z0 + z1) / 2),
    halfX,
    halfZ: (z1 - z0) / 2,
    rotation: REFUGE.rotation,
    radius: 0,
  });
  // The hut, with the wood along its side and the bench and skis before it, and the porch with its step.
  obstacles.push(box(-hd - 0.25, hd + 0.6, hw + 0.6), box(hd + 0.6, hd + 2.05, 1.75));
  let time = 0;
  return {
    update(dt) {
      time += dt;
      smoke.update(time);
    },
  };
}
