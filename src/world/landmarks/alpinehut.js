// The mountain hotel at the end of the road (HOTEL in alpine.js) and the small refuge out on the
// plateau (REFUGE). The hotel is an old one, modelled on the hostel on Hala Ornak in the Western
// Tatras (models/loghotel.py): a steep gabled house of fieldstone with a long wing of logs, deep in
// snow, its windows lit at dusk and smoke from its two chimneys. Skis lean by its door, and the
// hotel's dog (models/doordog.py) lies on the step, lifting its head when a car comes near. The terrace at its west end
// has its tables swept clear; against its east end the snowcat stands with the supply sledge hitched
// behind (models/snowcat.py). The refuge is one room of stone under a hipped roof, with a porch, a bench and a woodpile,
// modelled on the Rainer hut in the High Tatras (models/rockrefuge.py).
import * as THREE from 'three';
import { damp } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, bevelledBox, gableEnds, gableRoof, smoothColorMaterial } from '../build.js';
import { createSmokes } from './footkit.js';
import { createRig, pose } from './rig.js';
import { HOTEL, REFUGE } from '../alpine.js';
import { building } from './homes.js';
import { roofOverBox } from '../roofs.js';

const LOGS = ['#5a4131', '#4e3829'];
const ROOF = '#45372f';
const SNOW = '#eef4fb';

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

/** The dog's `body`, or its `head` about the joint it lifts on (see models/doordog.py). */
function dogPart(name) {
  const parts = new PartsBuilder();
  building('doordog')?.addAlone(parts, name);
  return parts.geometry();
}
/** How far ahead of the dog's middle, and how high, that joint is. */
const DOG_NECK = { ahead: 0.46, up: 0.24 };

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
  // The snowcat against the east end, facing out over the yard, with the supply sledge hitched behind it.
  building('snowcat')?.add(house, at(HOTEL.snowcat.lx, 0, HOTEL.snowcat.lz));
  const mesh = house.mesh();
  mesh.name = 'mountain-hotel';
  group.add(mesh);
  const smoke = createSmokes(
    group,
    CHIMNEYS.map(([lx, ly, lz]) => at(lx, ly, lz)),
    { puffs: 6, rate: 0.07, rise: 10, size: 0.55 },
  );

  // The dog, in a rig of its own: asleep, and its head lifted to look when a car comes within 14 m.
  const dogAt = HOTEL.at(HOTEL.dog.lx, HOTEL.dog.lz);
  const dogY = y0 + STEP;
  const facing = HOTEL.rotation - 0.25;
  const rig = createRig([dogPart('body'), dogPart('head')], {
    material: smoothColorMaterial,
    reach: { x: dogAt.x, y: dogY + 0.5, z: dogAt.z, radius: 2 },
  });
  rig.mesh.name = 'mountain-hotel-dog';
  group.add(rig.mesh);
  const nose = { x: dogAt.x + Math.sin(facing) * DOG_NECK.ahead, z: dogAt.z + Math.cos(facing) * DOG_NECK.ahead };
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
        y: dogY + DOG_NECK.up + lift * 0.1,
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
