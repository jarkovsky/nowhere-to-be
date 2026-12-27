// The only people on the beach, all close to the way in (see BEACH in layout.js): a few parasols with
// towels and windbreaks, somebody reading and somebody asleep; a child at work on a sandcastle with a
// moat, a bucket beside it; the lifeguard's hut on its stilts, with a ladder and a slide of planks down
// to the sand, and the lifeguard on its porch looking out to sea; and a camper van in the lee of the
// dune with its awning out, a surfboard against its side and two friends at a fire.
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { BEACH, SEA } from '../layout.js';
import { PartsBuilder, createSmoke, gableEnds, gableRoof } from '../build.js';
import { terrainHeight } from '../terrain.js';
import { bakeModel } from '../../vehicles/modelledtraveller.js';
import { camperVan } from '../../vehicles/traffic.js';
import { addCampfire } from './camp.js';
import { framer } from './frame.js';
import { createRig, pose } from './rig.js';
import { JOINTS, LIMBS, personGeometries } from './rockcamp.js';

const { finds } = BEACH;
const DAMP_SAND = '#b89a6b';
const MOAT = '#7b7358';
const PLANK = '#b09674';
const CREAM = '#efe6cc';
const RED = '#b9503f';
const TEAL = '#5c9a96';
const OCHRE = '#d3a94e';

/**
 * Adds a person who keeps still to `parts`, `size` tall for a grown-up's 1, their hips `hip` metres
 * over (x, y, z), facing `ry`: `turns` says how each limb is turned from hanging straight down.
 */
function sitter(parts, looks, { x, y, z, ry, hip = 0.84, size = 1, lie = 0 }, turns = {}) {
  const person = personGeometries(looks);
  const place = pose({ x, y: y + (hip - 0.84) * size, z, ry, sx: size, sy: size, sz: size });
  // Lying back, they turn about the hips.
  const back = pose({ y: 0.84, rx: lie }).multiply(pose({ y: -0.84 }));
  for (const limb of LIMBS) {
    const [jx, jointY, jz] = JOINTS[limb];
    // Sitting back, the head settles between the shoulders.
    const jy = jointY - (limb === 'head' ? 0.1 : 0);
    const matrix = place
      .clone()
      .multiply(back)
      .multiply(pose({ x: jx, y: jy, z: jz, ...turns[limb] }));
    const part = person[limb].index ? person[limb].toNonIndexed() : person[limb].clone();
    for (const name of Object.keys(part.attributes)) {
      if (!['position', 'normal', 'color'].includes(name)) part.deleteAttribute(name);
    }
    parts.parts.push(part.applyMatrix4(matrix));
  }
}

const SITTING = { legL: { rx: -1.5 }, legR: { rx: -1.35 }, armL: { rx: -0.8 }, armR: { rx: -0.7 } };
const LYING = { armL: { rz: -0.5 }, armR: { rz: 0.5 }, legL: { rz: -0.06 }, legR: { rz: 0.08 } };

/** A parasol leaning a little to the sun, its cloth in gores of two colours, with a towel, a bag and a windbreak. */
function parasol(parts, obstacles, spot, [one, two], k) {
  const { at, local } = framer(spot);
  const pole = at(0, 1.1, 0, { rz: 0.1 });
  parts.box(0.06, 2.3, 0.06, CREAM, pole);
  const top = { x: pole.x - 0.12 * Math.cos(spot.rotation), z: pole.z + 0.12 * Math.sin(spot.rotation) };
  const gore = (px, _, pz) =>
    Math.floor(((Math.atan2(pz - top.z, px - top.x) + Math.PI) / (Math.PI * 2)) * 10) % 2 ? one : two;
  const y = terrainHeight(spot.x, spot.z);
  parts.add(new THREE.ConeGeometry(1.55, 0.55, 10), gore, { ...top, y: y + 2.36, rz: 0.08 });
  parts.box(0.1, 0.14, 0.1, one, { ...top, y: y + 2.68 });
  // Two towels, side by side in its shade, a bag, and the striped windbreak on its stakes behind.
  parts.box(0.85, 0.035, 1.85, one, at(-0.55, 0.03, 0.2, { ry: spot.rotation + 0.06 }));
  parts.box(0.85, 0.04, 1.85, two, at(0.55, 0.03, 0.15, { ry: spot.rotation - 0.05 }));
  parts.box(0.5, 0.3, 0.26, k % 2 ? '#8a6d4e' : TEAL, at(1.2, 0.16, -0.7, { ry: 0.6 }));
  for (let n = 0; n < 6; n++) {
    parts.box(0.44, 0.75, 0.05, n % 2 ? one : CREAM, at(-1.1 + n * 0.44, 0.45, -1.35 - 0.05 * (n % 2)));
  }
  for (const lx of [-1.33, 0, 1.33]) parts.box(0.06, 1.1, 0.06, PLANK, at(lx, 0.45, -1.38));
  const [a, b] = [local(-0.6, -0.4), local(0.6, -0.4)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.25 });
}

/** The sandcastle: a keep and four towers in a wall, windows pressed in with a stick, in a moat with water in it; a bucket and a spade. */
function sandcastle(parts, obstacles, spot) {
  const { at } = framer(spot);
  const turret = (lx, lz, r, h) => {
    parts.add(new THREE.CylinderGeometry(r * 0.78, r, h, 9), DAMP_SAND, at(lx, h / 2, lz));
    // As the bucket leaves it, with a crown of little battlements.
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const [cx, cz] = [lx + Math.cos(a) * r * 0.6, lz + Math.sin(a) * r * 0.6];
      parts.box(r * 0.34, 0.12, r * 0.34, DAMP_SAND, at(cx, h + 0.04, cz));
    }
  };
  // The moat lies in a low bank of the sand that came out of it.
  parts.add(new THREE.CylinderGeometry(1.72, 1.95, 0.16, 18), '#cbb184', at(0, 0.02, 0));
  parts.add(new THREE.CylinderGeometry(1.5, 1.5, 0.03, 18), MOAT, at(0, 0.1, 0));
  parts.add(new THREE.CylinderGeometry(1.12, 1.24, 0.3, 14), DAMP_SAND, at(0, 0.12, 0));
  for (const sx of [-1, 1]) {
    parts.box(0.16, 0.42, 1.2, DAMP_SAND, at(sx * 0.66, 0.4, 0));
    parts.box(1.2, 0.42, 0.16, DAMP_SAND, at(0, 0.4, sx * 0.66));
    for (const sz of [-1, 1]) turret(sx * 0.66, sz * 0.66, 0.24, 0.78);
  }
  turret(0, 0, 0.36, 1.15);
  parts.box(0.5, 0.06, 0.24, PLANK, at(0, 0.2, 1.42, { ry: spot.rotation + Math.PI / 2 }));
  parts.box(0.02, 0.5, 0.02, '#6f4a33', at(0, 1.42, 0));
  parts.box(0.26, 0.15, 0.02, RED, at(0.14, 1.58, 0));
  // Shells pressed along the wall, a bucket on its side, and a spade stood in the sand.
  for (const lx of [-0.36, 0, 0.36]) parts.box(0.09, 0.09, 0.03, '#f1e3d3', at(lx, 0.48, 0.75));
  parts.add(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 9), TEAL, at(-1.95, 0.17, 0.7, { rx: Math.PI / 2 - 0.1 }));
  obstacles.push({ x: spot.x, z: spot.z, radius: 1.9 });
}

/** The lifeguard's hut, on six stilts, its porch out over the sand towards the sea (+Z). */
function guardHut(parts, obstacles, spot) {
  const base = terrainHeight(spot.x, spot.z);
  const { at } = framer(spot, base);
  const deck = 2.5;
  for (const lx of [-1.7, 1.7]) {
    for (const lz of [-1.6, 0.6, 2.7]) parts.box(0.22, deck + 0.8, 0.22, '#8a7558', at(lx, deck / 2 - 0.35, lz));
    parts.beam(at(lx, 0.4, -1.6), at(lx, deck - 0.2, 0.6), 0.1, PLANK);
    parts.beam(at(lx, 0.4, 2.7), at(lx, deck - 0.2, 0.6), 0.1, PLANK);
  }
  parts.box(4.2, 0.16, 5, PLANK, at(0, deck, 0.55));
  // The cabin, its boards in two colours, with a wide window over the porch and a shutter propped open.
  parts.box(3.5, 2.1, 2.7, TEAL, at(0, deck + 1.13, -0.4));
  for (let n = 0; n < 5; n++) parts.box(3.54, 0.06, 2.74, '#4e8783', at(0, deck + 0.4 + n * 0.4, -0.4));
  parts.box(1.9, 0.9, 0.06, '#3f5458', at(-0.55, deck + 1.35, 0.98));
  parts.box(2, 0.07, 0.8, CREAM, at(-0.55, deck + 1.98, 1.34, { rx: 0.35 }));
  parts.box(0.75, 1.75, 0.07, CREAM, at(1.2, deck + 0.98, 0.98));
  parts.add(gableRoof(3.5, 2.9, deck + 2.15, deck + 3.05, 0.4), RED, at(0, 0, -0.4));
  parts.add(gableEnds(3.5, 2.7, deck + 2.17, deck + 2.98), TEAL, at(0, 0, -0.4));
  // The rail round the porch, open at the ladder; a ring on it, and a pole for the flag.
  for (const lx of [-2, 2]) {
    parts.box(0.08, 0.95, 0.08, CREAM, at(lx, deck + 0.5, 1.1));
    parts.box(0.08, 0.95, 0.08, CREAM, at(lx, deck + 0.5, 2.95));
    parts.beam(at(lx, deck + 0.95, 1.1), at(lx, deck + 0.95, 2.95), 0.08, CREAM);
  }
  parts.beam(at(-2, deck + 0.95, 2.95), at(0.9, deck + 0.95, 2.95), 0.08, CREAM);
  parts.beam(at(-2, deck + 0.5, 2.95), at(0.9, deck + 0.5, 2.95), 0.05, CREAM);
  parts.add(new THREE.TorusGeometry(0.33, 0.09, 6, 12), RED, at(-1.2, deck + 0.52, 3.04));
  parts.box(0.09, 3.4, 0.09, CREAM, at(-2, deck + 1.7, -1.9));
  // The ramp of planks down from the porch, with a rail.
  parts.beam(at(1.45, deck - 0.02, 2.9), at(1.45, 0.02, 6.3), 0.95, PLANK, 0.09);
  for (let n = 1; n < 8; n++) {
    parts.box(0.95, 0.04, 0.07, '#8a7558', at(1.45, deck + 0.06 - n * 0.315, 2.9 + n * 0.425, { rx: 0.63 }));
  }
  parts.beam(at(1.95, deck + 0.95, 2.95), at(1.95, 0.95, 6.3), 0.07, CREAM);
  parts.box(0.08, 1.05, 0.08, CREAM, at(1.95, 0.45, 6.3));
  // A paddle board and a rescue float leant against the stilts.
  parts.box(0.62, 2.7, 0.1, OCHRE, at(-1.93, 1.24, 1.4, { rz: 0.16, ry: spot.rotation + Math.PI / 2 }));
  const { local } = framer(spot);
  const middle = local(0, 0.55);
  obstacles.push({ ...middle, halfX: 2.1, halfZ: 2.6, rotation: spot.rotation, radius: 0.15 });
  const [a, b] = [local(1.45, 2.9), local(1.45, 6.1)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.6 });
  return { at, deck };
}

/** The camper, its awning out over two chairs, and a surfboard leant on its side. */
function camper(parts, obstacles, spot) {
  const { at, local } = framer(spot);
  const van = camperVan();
  const y = terrainHeight(spot.x, spot.z);
  const matrix = pose({ x: spot.x, y, z: spot.z, ry: spot.rotation });
  if (van.wheelShapes) bakeModel(parts, van, matrix);
  else for (const part of van.parts.parts) parts.parts.push(part.clone().applyMatrix4(matrix));
  for (const lz of van.wheelShapes ? [] : van.wheelZ) {
    for (const side of [-1, 1]) {
      const turned = { rz: Math.PI / 2 };
      parts.add(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 12), '#2f3430', at(side * 0.95, 0.46, lz, turned));
      parts.add(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 10), CREAM, at(side * 0.95, 0.46, lz, turned));
    }
  }
  // The awning, on the side to the fire (+X).
  parts.box(2.15, 0.05, 2.6, '#e8dcc0', at(1.67, 1.866, 0.4, { rz: -0.05 }));
  for (const lz of [-0.8, 1.6]) parts.box(0.06, 2.1, 0.06, CREAM, at(2.65, 0.75, lz));
  parts.box(0.56, 2.5, 0.08, OCHRE, at(0.99, 1.25, -1.45, { rz: 0.12, ry: spot.rotation + Math.PI / 2 }));
  parts.box(0.1, 2.5, 0.09, CREAM, at(1, 1.25, -1.45, { rz: 0.12, ry: spot.rotation + Math.PI / 2 }));
  // Solid out to the awning's poles, so nothing drives in under it.
  const [a, b] = [local(-0.02, -1.5), local(-0.02, 1.5)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.2 });
  obstacles.push({ ...local(1.9, 0.4), halfX: 1, halfZ: 1.35, rotation: spot.rotation, radius: 0.1 });
}

/** Builds it all at once (see beachCampSlices). */
export const buildBeachCamp = (group, obstacles) => runToEnd(beachCampSlices(group, obstacles));

/** Builds the people's corner of the beach, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* beachCampSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.03 });
  const cloths = [
    [RED, CREAM],
    [TEAL, '#f1ead8'],
    [OCHRE, CREAM],
  ];
  finds.parasols.forEach((spot, k) => parasol(parts, obstacles, spot, cloths[k], k));
  {
    const [first, second, third] = finds.parasols;
    const on = (spot, lx, lz, height = 0) => {
      const p = framer(spot).local(lx, lz);
      return { ...p, y: terrainHeight(p.x, p.z) + height };
    };
    // One reads with a book on the knees, one lies in the sun, and two sit looking out to sea.
    const reader = { ...on(first, -0.55, -0.3, 0.05), ry: first.rotation, hip: 0.12 };
    sitter(parts, { jacket: OCHRE, trousers: '#46607a', hat: CREAM }, reader, {
      ...SITTING,
      head: { rx: 0.35 },
      armL: { rx: -1.05 },
      armR: { rx: -1.05 },
    });
    const book = framer(first).at(-0.55, 0.52, 0.3, { rx: 0.5 });
    parts.box(0.62, 0.03, 0.28, '#7d4f3d', book);
    const sleeper = { ...on(second, 0.55, -0.05, 0.05), ry: second.rotation, hip: 0.16, lie: -1.5 };
    sitter(parts, { jacket: '#c9d5d2', trousers: RED, hat: OCHRE }, sleeper, LYING);
    const [one, other] = [on(third, -0.5, -0.2, 0.05), on(third, 0.55, -0.25, 0.05)];
    sitter(
      parts,
      { jacket: TEAL, trousers: '#5a4a3a', hat: '#6e5a48' },
      { ...one, ry: third.rotation, hip: 0.12 },
      SITTING,
    );
    sitter(
      parts,
      { jacket: '#d9b8a4', trousers: '#4f5f52', hat: RED },
      { ...other, ry: third.rotation, hip: 0.12 },
      { ...SITTING, head: { ry: 0.4 }, armR: { rx: 0.5 } },
    );
  }
  yield 'parasols';
  sandcastle(parts, obstacles, finds.castle);
  const { at: hutAt, deck } = guardHut(parts, obstacles, finds.hut);
  yield 'hut';
  camper(parts, obstacles, finds.camper);
  const { fire: fireSpot } = finds;
  const fire = addCampfire(group, parts, fireSpot.x, fireSpot.z);
  // The two at the fire sit on the logs it has beside it, facing the flames.
  for (const [angle, looks] of [
    [Math.PI * 0.8, { jacket: '#7a5f8a', trousers: '#3f4a55', hat: OCHRE }],
    [Math.PI * 1.35, { jacket: '#a8573f', trousers: '#51604a', hat: '#4d7288' }],
  ]) {
    const [x, z] = [fireSpot.x + Math.cos(angle) * 3.35, fireSpot.z + Math.sin(angle) * 3.35];
    const facing = Math.atan2(fireSpot.x - x, fireSpot.z - z);
    sitter(
      parts,
      looks,
      { x, y: terrainHeight(x, z), z, ry: facing, hip: 0.66 },
      {
        ...SITTING,
        legL: { rx: -1.15 },
        legR: { rx: -1.3 },
      },
    );
  }
  obstacles.push({ x: fireSpot.x, z: fireSpot.z, radius: 1.5 });
  for (const [angle, half] of [
    [Math.PI * 0.8, 1.3],
    [Math.PI * 1.35, 1.1],
  ]) {
    const [x, z] = [fireSpot.x + Math.cos(angle) * 3.4, fireSpot.z + Math.sin(angle) * 3.4];
    // The logs lie across the way to the fire; solid in to it, so nothing drives in between.
    const [tx, tz] = [-Math.sin(angle) * half, Math.cos(angle) * half];
    obstacles.push({ ax: x - tx, az: z - tz, bx: x + tx, bz: z + tz, radius: 0.55 });
    obstacles.push({ ax: x, az: z, bx: fireSpot.x, bz: fireSpot.z, radius: 0.8 });
  }
  // And between the two of them, where a car's nose would only be caught.
  const corner = Math.PI * 1.075;
  obstacles.push({ x: fireSpot.x + Math.cos(corner) * 2.5, z: fireSpot.z + Math.sin(corner) * 2.5, radius: 1.1 });
  yield 'camper';

  // --- Those who move: the child digging, the lifeguard watching the sea, and the flag over the hut. ---
  const child = personGeometries({ jacket: '#e08a5a', trousers: TEAL, hat: '#f0dca0' });
  const guard = personGeometries({ jacket: RED, trousers: OCHRE, hat: '#f1e8cf' });
  const spade = new PartsBuilder()
    .box(0.05, 0.75, 0.05, PLANK, { y: -0.3 })
    .box(0.2, 0.26, 0.04, RED, { y: -0.75 })
    .geometry();
  const flag = new PartsBuilder().box(0.95, 0.55, 0.03, OCHRE, { x: 0.5 }).geometry();
  const middle = { x: (finds.castle.x + finds.hut.x) / 2, y: SEA.level + 4, z: (finds.castle.z + finds.hut.z) / 2 };
  const rig = createRig(
    [...LIMBS.map(limb => child[limb]), ...LIMBS.map(limb => guard[limb]), spade, flag, parts.geometry()],
    { receiveShadow: true, reach: { ...middle, radius: 62 } },
  );
  group.add(rig.mesh);
  const [CHILD, GUARD, SPADE, FLAG, STILL] = [0, 6, 12, 13, 14];
  rig.set(STILL, pose({}));
  const { local: aroundCastle } = framer(finds.castle);
  const digging = aroundCastle(0.6, 2.35);
  const digFacing = Math.atan2(finds.castle.x - digging.x, finds.castle.z - digging.z);
  const digY = terrainHeight(digging.x, digging.z);
  const post = hutAt(-0.7, deck + 0.08, 2.1);
  const mast = hutAt(-2, deck + 3.1, -1.9);
  const childAt = new THREE.Matrix4();
  const guardAt = new THREE.Matrix4();
  let time = 0;
  /** How far each has turned to look at the car, and has a hand up: 0 to 1. */
  let greeting = 0;

  function stand(first, place, turns) {
    LIMBS.forEach((limb, k) => {
      const [x, y, z] = JOINTS[limb];
      rig.set(first + k, pose({ x, y, z, ...turns[limb] }), place);
    });
  }

  function moveFolk(dt, player) {
    const near = player ? Math.hypot(player.x - finds.castle.x, player.z - finds.castle.z) : Infinity;
    // A car that stops, or creeps by, gets a wave from the child.
    greeting = damp(greeting, near < 22 && Math.abs(player?.speed ?? 0) < 2.5 ? 1 : 0, 2.2, dt);
    const toCar = player ? Math.atan2(player.x - digging.x, player.z - digging.z) : digFacing;
    const turn = Math.atan2(Math.sin(toCar - digFacing), Math.cos(toCar - digFacing)) * greeting;
    const dig = (0.5 + 0.5 * Math.sin(time * 2.1)) * (1 - greeting) * smoothstep(Math.sin(time * 0.21), -0.5, -0.1);
    const size = 0.62;
    pose({ x: digging.x, y: digY, z: digging.z, ry: digFacing + turn, sx: size, sy: size, sz: size }, childAt);
    const wave = greeting * (2.5 + 0.35 * Math.sin(time * 7));
    const stoop = 0.55 * dig;
    const shoulder = [0.36, 1.5 - 0.14 * dig, 0.45 * stoop];
    stand(CHILD, childAt, {
      torso: { rx: stoop },
      head: { rx: 0.3 * (1 - greeting) + stoop * 0.4, y: 1.58 - 0.12 * dig, z: 0.6 * stoop },
      armL: { rx: -0.5 - 0.7 * dig, z: 0.45 * stoop, y: 1.5 - 0.14 * dig },
      armR: { rx: -0.6 - 0.6 * dig - wave, y: shoulder[1], z: shoulder[2] },
      legL: { rx: -0.12 },
      legR: { rx: 0.14 },
    });
    rig.set(
      SPADE,
      pose({
        x: 0.2 * (1 - greeting) + 0.42 * greeting,
        y: 0.86 - 0.1 * dig,
        z: 0.55 * (1 - greeting) + 0.05,
        rx: 0.4 * dig,
      }),
      childAt,
    );
    // The lifeguard leans on the rail and looks slowly from one end of the bay to the other.
    pose({ x: post.x, y: post.y, z: post.z, ry: finds.hut.rotation }, guardAt);
    const look = 0.95 * Math.sin(time * 0.16);
    const shade = smoothstep(Math.sin(time * 0.11 + 2), 0.55, 0.8);
    stand(GUARD, guardAt, {
      torso: { rx: 0.1, ry: look * 0.25 },
      head: { ry: look },
      armL: { rx: -0.75 },
      armR: { rx: -0.75 - 1.5 * shade, rz: 0.5 * shade },
      legL: {},
      legR: { rx: 0.1 },
    });
    rig.set(
      FLAG,
      pose({
        x: mast.x,
        y: mast.y,
        z: mast.z,
        ry: 0.5 + 0.18 * Math.sin(time * 1.7),
        rz: 0.05 * Math.sin(time * 2.6) - 0.06,
      }),
    );
  }
  moveFolk(0, null);
  rig.settle();
  yield 'folk';

  const from = new THREE.Vector3(fireSpot.x, terrainHeight(fireSpot.x, fireSpot.z) + 1.6, fireSpot.z);
  const smoke = createSmoke(group, from, { count: 5, rate: 0.08, rise: 8, size: 0.32 });
  smoke.update(0);
  // Its sparks are put over it once, or how far the camp reaches would be told by where they start, the world's middle.
  fire.update(0, 1);
  fire.update(0, 0);
  return {
    update(dt, night = 0, player = null) {
      time += clamp(dt, 0, 0.1);
      moveFolk(dt, player);
      rig.flush();
      fire.update(time, night);
      smoke.update(time);
    },
    getState: () => ({ greeting }),
  };
}
