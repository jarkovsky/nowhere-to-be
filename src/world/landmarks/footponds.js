// The foothills' fish ponds (FOOTHILLS.ponds): three carp ponds in a chain, one below the next, the
// track running along the bunds between them. Reeds and bulrushes stand round the rims and lilies lie
// off them, a sluice with its gate and its wheel sits in each bund, old oaks stand along one bund well
// off the track, and by the top pond is a fisherman's hut with nets drying on a frame. A punt lies by a jetty at the edge of the middle pond,
// an angler sits on a stool by each pond, and now and then a carp rises and leaves a ring on the
// water that spreads and is gone. (The heron that stands at the ponds is the critters'; see
// POND_HERON in critterplaces.js.)
import * as THREE from 'three';
import { createRandom, lerp } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS, TRACKS } from '../layout.js';
import { sitting } from '../people.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame } from '../build.js';
import { punt } from './boats.js';
import { handsOfPerson, person, place } from './footfolk.js';
import { plantTrees } from './footkit.js';
import { framer } from './frame.js';
import {
  WINDOWS,
  addChimney,
  addCornerBoards,
  addDoor,
  addLogStack,
  addWaterButt,
  addWindow,
  gabledHouse,
  wallsOf,
} from './house.js';
import { leafMaterials } from './rainforest-plants.js';
import { liliesGeometry, plainReedGeometry, reedGeometry } from './swampshapes.js';
import { cord, deckBoards, lappedBoards, softSkin, sweep } from './timber.js';

const { ponds } = FOOTHILLS;
const TRACK = TRACKS.find(track => track.id === 'foot-ponds').path;
const TIMBER = '#6b4d38';
const WOOD = ['#8b6446', '#7f5a3f', '#946b4a'];
const OAK = ['#8f8a34', '#a8962f', '#b9812f', '#9c7a2c'];
const IRON = '#2e2926';
/** How far the camera is from the middle of a pond when its reeds are drawn plainer, in metres. */
const REEDS_FAR = 36;

/** How far from the middle of pond `p` along the angle `angle`, as [a, c]: `k` times its outline. */
function outline(p, angle, k) {
  const [cos, sin] = [Math.cos(p.turn), Math.sin(p.turn)];
  const [u, v] = [Math.cos(angle) * p.along * k, Math.sin(angle) * p.across * k];
  return [p.a + u * cos - v * sin, p.c + u * sin + v * cos];
}
const world = (a, c) => FOOTHILLS.spot(a, c);
const groundAt = (a, c) => {
  const p = world(a, c);
  return terrainHeight(p.x, p.z);
};
/** The track's distance from (a, c). */
const wayFrom = (a, c) => {
  const p = world(a, c);
  return TRACK.nearest(p.x, p.z).distance;
};

/** Where the water ends going out from the middle of pond `p` along `angle`: `k` of its outline, and the point there. */
function shore(p, angle) {
  for (let k = 0.5; k < 2.4; k += 0.02) {
    const [a, c] = outline(p, angle, k);
    if (groundAt(a, c) > p.level + 0.12) return { k, a, c };
  }
  const [a, c] = outline(p, angle, 2.4);
  return { k: 2.4, a, c };
}

/** True if (a, c) is dry, off the track by `room`, and more than `edge` from every pond's shore. */
function dry(a, c, room, edge = 0) {
  if (wayFrom(a, c) < room) return false;
  for (const p of ponds) {
    if (groundAt(a, c) < p.level + 0.15) return false;
    if (edge > 0) {
      const out = FOOTHILLS.ovalOut(a, c, p);
      if (out < edge) return false;
    }
  }
  return true;
}

/** Sitting on the stool with the rod in both hands: the right at the butt by the hip, the left out along it. */
const ANGLING = measures => ({
  ...sitting(0.46)(measures),
  head: { rx: 0.1 },
  'arm.l': { rx: -0.62, rz: 0.02 },
  'forearm.l': { rx: -0.85, rz: -0.32 },
  'arm.r': { rx: -0.12, rz: -0.06 },
  'forearm.r': { rx: -1.15, rz: 0.34 },
});

/** The three who fish, no two alike: what each wears besides the shirt (see lookFrom in ../people.js). */
const ANGLERS = [
  { waistcoat: '#6f6a4c', hat: '#c9b678', beard: true },
  { build: 'woman', waistcoat: '#5a6a58', headgear: 'cap', hat: '#8a7a5a' },
  { waistcoat: '#7a6648', headgear: 'cap', hat: '#4f5a48', braces: '#3a3632' },
];

/** A person on a stool at (x, z), turned to face `yaw`, with a rod held out over the water: `who` is what they wear. */
function addAngler(parts, x, z, yaw, who, water) {
  const y = terrainHeight(x, z);
  const at = (lx, ly, lz) => ({
    x: x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
    y: y + ly,
    z: z - lx * Math.sin(yaw) + lz * Math.cos(yaw),
    ry: yaw,
  });
  for (const [lx, lz] of [
    [-0.18, -0.18],
    [0.18, -0.18],
    [0, 0.2],
  ])
    parts.box(0.05, 0.42, 0.05, TIMBER, at(lx, 0.21, lz));
  parts.box(0.42, 0.06, 0.42, WOOD[0], at(0, 0.43, 0));
  const angler = { role: 'angler', trousers: '#5a5a4a', pose: ANGLING, grounded: false, ...who };
  place(parts, person(angler).geometry(), { x, y, z, ry: yaw });
  // The rod, from the hand at its butt through the other, up and out over the water, and its line dropping.
  const hands = handsOfPerson(angler);
  const [butt, grip] = hands.l.y
    ? [hands.r, hands.l]
    : [new THREE.Vector3(0.1, 0.77, 0.11), new THREE.Vector3(0.1, 0.95, 0.45)];
  const along = grip.clone().sub(butt).normalize();
  const end = butt.clone().addScaledVector(along, -0.16);
  const tip = { ...at(0.1, 2.0, 2.6) };
  parts.add(
    sweep([at(end.x, end.y, end.z), at(grip.x, grip.y, grip.z), at(0.1, 1.6, 1.75), tip], {
      radius: [0.024, 0.018, 0.013, 0.007],
      sides: 5,
      color: '#5a4a38',
      worn: 0,
    }),
  );
  // The line drops to the water, where a red float sits.
  const down = water - y;
  parts.add(cord(tip, at(0.1, down + 0.02, 2.7), { thick: 0.006, color: '#e8e1cf' }));
  parts.add(new THREE.SphereGeometry(0.05, 7, 5), '#c8302a', at(0.1, down + 0.02, 2.7));
}

/** The jetty beside the punt at `berth` on the shore of pond `p`: a walk of planks on round piles, out over the water from the bank. */
function jetty(parts, obstacles, p, berth) {
  const out = FOOTHILLS.along(-Math.cos(berth.angle), -Math.sin(berth.angle));
  const long = Math.hypot(...out);
  const [dx, dz] = [out[0] / long, out[1] / long];
  const w = world(berth.a, berth.c);
  // To the left of it, going out: near enough that nothing could drive in between.
  const [x, z] = [w.x + dz * 1.75 - dx * 1.9, w.z - dx * 1.75 - dz * 1.9];
  const frame = framer({ x, z, rotation: Math.atan2(dx, dz) }, p.level);
  const point = (lx, ly, lz) => {
    const q = frame.at(lx, ly, lz);
    return [q.x, q.y, q.z];
  };
  const [reach, half, top] = [6.2, 0.62, 0.62];
  parts.add(
    deckBoards([-half, 0], [half, reach], top, { pitch: 0.21, color: '#9c8562', seed: 9, uneven: 0.07, thick: 0.055 }),
    null,
    frame.at(0, 0, 0),
  );
  for (const side of [-1, 1])
    parts.add(
      sweep([point(side * 0.46, top - 0.13, 0), point(side * 0.46, top - 0.13, reach - 0.06)], {
        radius: () => [0.05, 0.075],
        sides: 4,
        color: TIMBER,
        worn: 0.18,
      }),
    );
  for (const [k, lz] of [0.12, 3.4, 5.9].entries()) {
    for (const side of [-1, 1]) {
      const tall = k === 2 || (k === 1 && side < 0) ? 1.35 : top + 0.12;
      parts.add(
        sweep(
          [
            point(side * 0.66, -1.5, lz),
            point(side * 0.66, 0, lz),
            point(side * 0.66, 0.12, lz),
            point(side * 0.655, tall, lz),
          ],
          {
            radius: [0.1, 0.1, 0.09, 0.085],
            sides: 8,
            color: '#75603f',
            end: '#b9a47d',
            worn: 0.2,
            seed: k * 2 + side,
          },
        ),
      );
    }
    parts.add(
      sweep([point(-0.76, top - 0.27, lz + 0.1), point(0.76, top - 0.27, lz + 0.1)], {
        radius: () => [0.045, 0.07],
        sides: 4,
        color: TIMBER,
        worn: 0.18,
      }),
    );
  }
  // The punt's rope, round the pile and slack over to its end.
  parts.add(new THREE.TorusGeometry(0.1, 0.022, 5, 12).rotateX(Math.PI / 2), '#cbbd97', frame.at(-0.655, 1.0, 3.4));
  parts.add(cord(point(-0.72, 0.98, 3.42), [w.x, p.level + 0.34, w.z], { sag: 0.12, thick: 0.017, color: '#cbbd97' }));
  const [a, b] = [frame.local(0, 0.3), frame.local(0, reach - 0.4)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.75 });
}

/** The fisherman's hut in `house`, whose ground is its floor: lapped boards on a course of stone, a roof of shingles, a stove's chimney, a stack of wood and a butt for the rain. The ground is `low` below the floor at its lowest. */
function* hut(parts, house, width, depth, low) {
  const [eave, ridge] = [2.1, 3.5];
  gabledHouse(parts, house, {
    width,
    depth,
    base: 0,
    eave,
    ridge,
    overhang: 0.36,
    walls: '#6b5038',
    roof: '#7a5c3a',
    trim: '#5b4330',
    tiles: { courses: 7, pieces: 6, ridgeTiles: 6, tones: ['#7a5f42', '#6e5539', '#86694a', '#75604a'] },
    footing: { height: 0.16, sink: 0.5 - low, base: low, color: '#8f8b7b' },
  });
  const on = wallsOf(house, { width, depth });
  const boards = { pitch: 0.23, color: '#94714e', fade: 0.14 };
  parts.add(
    lappedBoards(width, 0, eave, {
      ...boards,
      ridge,
      seed: 21,
      gaps: [
        [-1.22, -0.18, 0, 1.86],
        [0.45, 1.35, 0.9, 1.7],
      ],
    }),
    null,
    on.front(0, 0),
  );
  parts.add(lappedBoards(width, 0, eave, { ...boards, ridge, seed: 22 }), null, on.back(0, 0));
  parts.add(lappedBoards(depth, 0, eave, { ...boards, seed: 23 }), null, on.right(0, 0));
  yield 'shore';
  parts.add(
    lappedBoards(depth, 0, eave, { ...boards, seed: 24, gaps: [[-0.45, 0.45, 0.9, 1.7]] }),
    null,
    on.left(0, 0),
  );
  addCornerBoards(parts, house, {
    width: width + 0.05,
    depth: depth + 0.05,
    base: -0.02,
    top: eave - 0.05,
    color: '#5b4330',
    size: 0.13,
  });
  addDoor(parts, on.front(-0.7, 0), {
    width: 0.86,
    height: 1.74,
    color: '#4f6b5c',
    frame: '#5b4330',
    step: '#8f8b7b',
    rise: 0.1,
  });
  addWindow(parts, on.front(0.9, 1.3), {
    width: 0.72,
    height: 0.62,
    style: WINDOWS.cabin,
    shutters: '#4f6b5c',
    lit: true,
  });
  addWindow(parts, on.left(0, 1.3), { width: 0.72, height: 0.62, style: WINDOWS.cabin });
  addChimney(parts, house.at(1.0, ridge - 0.72, -0.7), {
    size: 0.46,
    from: 0.6,
    top: 1.35,
    color: '#9a5a45',
    cap: '#8a877c',
  });
  addLogStack(parts, on.right(0.35, low), { width: 1.3 });
  addWaterButt(parts, on.left(-1.0, low));
}

/** One mesh of `geometry` standing at each of `spots`, { x, y, z, scale, turn, color }. */
function plant(group, geometry, material, spots) {
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach(({ x, y, z, scale, turn, color }, i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.y = turn;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color);
  });
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** The reeds of one pond, drawn plainer from further off than REEDS_FAR. */
function plantReeds(group, near, plain, spots) {
  const drawn = new THREE.LOD();
  const whole = plant(drawn, near, leafMaterials(0).floor, spots);
  whole.computeBoundingSphere();
  drawn.position.copy(whole.boundingSphere.center);
  const simple = plant(drawn, plain, leafMaterials(0).floor, spots);
  for (const mesh of [whole, simple]) mesh.position.copy(drawn.position).negate();
  drawn.addLevel(whole, 0).addLevel(simple, REEDS_FAR);
  group.add(drawn);
}

/** What a sheet of `across` by `down` squares looks like, from `at(u, v)`, seen from both sides: a net hung up to dry. */
function sheet(across, down, at, color) {
  const positions = [];
  const colors = [];
  const tone = new THREE.Color();
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const [a, b, c, d] = [
        [i, j],
        [i + 1, j],
        [i, j + 1],
        [i + 1, j + 1],
      ].map(([k, n]) => at(k / across, n / down));
      // Its folds are light and dark by turns.
      tone.set(color).multiplyScalar(i % 2 ? 0.86 : 1.06);
      for (const p of [a, b, c, c, b, d, a, c, b, b, c, d]) {
        positions.push(...p);
        colors.push(tone.r, tone.g, tone.b);
      }
    }
  }
  return softSkin(positions, colors, 60);
}

/**
 * A pond's sluice in the frame `at`, its front (+Z) to the water: two cheeks of old concrete let into the bund, a
 * gate of thick boards in iron grooves between them, the screw that lifts it with its wheel on a
 * cross beam, and a plank walk behind with a rail to hold by.
 */
function addSluice(parts, { at }) {
  const world = (lx, ly, lz) => {
    const p = at(lx, ly, lz);
    return [p.x, p.y, p.z];
  };
  for (const side of [-1, 1]) {
    parts.box(0.26, 1.75, 1.5, '#a39d90', at(side * 0.66, 0.05, 0.1));
    parts.box(0.34, 0.12, 1.58, '#b5afa1', at(side * 0.66, 0.97, 0.1));
    // Stained green as far as the water used to come.
    parts.box(0.275, 0.5, 1.51, '#7d8066', at(side * 0.66, -0.35, 0.1));
    parts.box(0.09, 1.95, 0.1, IRON, at(side * 0.49, 0.75, 0.42));
  }
  for (let k = 0; k < 5; k++) {
    parts.add(
      sweep([world(-0.5, -0.32 + k * 0.23, 0.42), world(0.5, -0.32 + k * 0.23, 0.42)], {
        radius: () => [0.035, 0.108],
        sides: 4,
        color: k < 2 ? '#5b4a36' : WOOD[k % 3],
        worn: 0.16,
        seed: k,
      }),
    );
  }
  // The beam over it, the screw through that, and the wheel on top.
  parts.box(1.5, 0.13, 0.2, IRON, at(0, 1.72, 0.42));
  parts.add(
    sweep([world(0, 0.8, 0.42), world(0, 2.18, 0.42)], { radius: 0.032, sides: 6, color: '#4a4540', worn: 0.05 }),
  );
  const wheel = at(0, 2.08, 0.42);
  parts.add(new THREE.TorusGeometry(0.26, 0.026, 6, 16).rotateX(Math.PI / 2), '#8a3a2c', wheel);
  for (const turn of [0.4, 1.45, 2.5]) parts.box(0.5, 0.03, 0.035, '#8a3a2c', { ...wheel, ry: wheel.ry + turn });
  // The walk over the cheeks, and its rail.
  parts.add(
    deckBoards([-0.95, -0.62], [0.95, 0.1], 1.08, { along: true, pitch: 0.24, color: WOOD[2], seed: 3 }),
    null,
    at(0, 0, 0),
  );
  for (const side of [-0.85, 0.85])
    parts.add(
      sweep([world(side, 0.7, -0.6), world(side, 1.98, -0.6)], { radius: 0.045, sides: 5, color: TIMBER, worn: 0.18 }),
    );
  parts.add(
    sweep([world(-1.0, 1.9, -0.6), world(1.0, 1.93, -0.6)], { radius: 0.042, sides: 6, color: WOOD[1], worn: 0.18 }),
  );
}

/** Builds it all at once (see footPondsSlices). */
export const buildFootPonds = (group, obstacles) => runToEnd(footPondsSlices(group, obstacles));

/** Builds the ponds, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* footPondsSlices(group, obstacles) {
  const random = createRandom(4129);
  const parts = new PartsBuilder({ bevel: 0.02 });

  // Reeds and bulrushes round each rim, in clumps, none where the track runs by.
  const [near, plain] = [reedGeometry(), plainReedGeometry()];
  const lilies = [];
  const looks = createRandom(4131);
  const stand = (x, y, z, scale, turn, color) => ({ x, y, z, scale, turn, color });
  for (const p of ponds) {
    const reeds = [];
    for (let angle = 0; angle < Math.PI * 2; angle += 0.09) {
      if (random() < 0.45) continue;
      yield 'shore';
      const rim = shore(p, angle + random() * 0.05);
      const [a, c] = outline(p, angle, rim.k + 0.05 + random() * 0.04);
      if (wayFrom(a, c) < 3.4) continue;
      const w = world(a, c);
      // As many numbers are drawn here as when each stalk had its own, so that the oaks stand where they did.
      for (let k = 7 * (3 + Math.floor(random() * 3)) + 1; k > 0; k--) random();
      const height = 0.66 + looks() * 0.34;
      const tone = looks();
      const tint = new THREE.Color().setHSL(0.155 + tone * 0.05, 0.42, 0.32 + looks() * 0.1);
      reeds.push(stand(w.x, terrainHeight(w.x, w.z) - 0.1, w.z, height, looks() * 6.3, tint));
      // Where they do well they stand out into the shallows, two and three deep.
      const thick = Math.sin(angle * 2.3 + p.a) + 0.5 * Math.sin(angle * 5.1 + p.c);
      if (thick < 0.1) continue;
      for (let k = 0; k < 2 + Math.round(thick); k++) {
        const [i, j] = outline(p, angle + (looks() - 0.5) * 0.11, rim.k + 0.03 - looks() * 0.11);
        const s = world(i, j);
        const y = terrainHeight(s.x, s.z);
        if (y < p.level - 0.75 || wayFrom(i, j) < 3.4) continue;
        const shade = new THREE.Color().setHSL(0.165 + looks() * 0.05, 0.42, 0.3 + looks() * 0.1);
        reeds.push(stand(s.x, y - 0.1, s.z, 0.8 + looks() * 0.4, looks() * 6.3, shade));
      }
      // And off them here and there a raft of lilies.
      if (thick > 0.75 && looks() < 0.6) {
        const [i, j] = outline(p, angle + 0.1, rim.k - 0.2 - looks() * 0.1);
        const s = world(i, j);
        lilies.push(stand(s.x, p.level + 0.015, s.z, 0.8 + looks() * 0.5, looks() * 6.3, new THREE.Color('#7f9a4a')));
      }
    }
    plantReeds(group, near, plain, reeds);
    yield 'reeds';
  }
  if (lilies.length) plant(group, liliesGeometry(true), leafMaterials(0).floor, lilies);
  yield 'ponds';

  // A sluice box in each bund, on the rim of the pond nearest the next, a little off the track.
  ponds.forEach((p, i) => {
    const next = ponds[i + 1] ?? { a: p.a - 38, c: p.c + 34 };
    const toward = Math.atan2(next.c - p.c, next.a - p.a);
    let best = null;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.05) {
      const rim = shore(p, angle);
      const [a, c] = outline(p, angle, rim.k + 0.08);
      const gap = wayFrom(a, c);
      if (gap < 4.6) continue;
      const aim = Math.abs(Math.atan2(c - p.c, a - p.a) - toward);
      const turn = Math.min(aim, Math.PI * 2 - aim);
      if (!best || turn < best.turn) best = { a, c, turn, k: rim.k };
    }
    if (!best) return;
    const w = world(best.a, best.c);
    const yaw = Math.atan2(...FOOTHILLS.along(best.a - p.a, best.c - p.c));
    const base = terrainHeight(w.x, w.z);
    // It faces the water it holds back.
    addSluice(parts, framer({ x: w.x, z: w.z, rotation: yaw + Math.PI }, base));
    obstacles.push({ x: w.x, z: w.z, radius: 1.0 });
  });
  yield 'sluices';

  // Old oaks along the bund below the middle pond, well off the track.
  {
    let placed = 0;
    const oaks = [];
    const trees = [];
    for (let s = 110; s < 250 && placed < 5; s += 3) {
      const side = placed % 2 ? 1 : -1;
      const q = TRACK.offset(s, side * (6 + random() * 2.5));
      const l = FOOTHILLS.local(q.x, q.z);
      if (!dry(l.a, l.c, 5.2, 2.5)) continue;
      if (oaks.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 9)) continue;
      const [high, tone] = [random(), random()];
      trees.push({
        x: q.x,
        y: terrainHeight(q.x, q.z),
        z: q.z,
        height: 8.6 + high * 2,
        leaves: OAK[Math.floor(tone * OAK.length)],
      });
      for (let k = 0; k < 8; k++) random();
      obstacles.push({ x: q.x, z: q.z, radius: 0.8 });
      oaks.push(q);
      placed++;
    }
    yield* plantTrees(group, trees);
  }
  yield 'oaks';

  // The fisherman's hut and the net frame beside it, on dry ground by the top pond, off the track.
  {
    let site = null;
    for (let angle = 0; angle < Math.PI * 2 && !site; angle += 0.15) {
      for (const more of [0.25, 0.35, 0.5]) {
        const rim = shore(ponds[0], 5.2 + angle);
        const [a, c] = outline(ponds[0], 5.2 + angle, rim.k + more);
        if (!dry(a, c, 12, 3.5)) continue;
        let flat = 0;
        for (const [da, dc] of [
          [-3, -3],
          [3, 3],
          [3, -3],
          [-3, 3],
        ])
          flat = Math.max(flat, Math.abs(groundAt(a + da, c + dc) - groundAt(a, c)));
        if (flat < 0.8) {
          site = { a, c, angle: 5.2 + angle, k: rim.k };
          break;
        }
      }
    }
    if (site) {
      const w = world(site.a, site.c);
      const [toward] = [FOOTHILLS.along(...outline(ponds[0], site.angle, 0.4).map((v, i) => v - [site.a, site.c][i]))];
      const rotation = Math.atan2(toward[0], toward[1]);
      const frame = localFrame(w.x, w.z, rotation);
      const base = groundAt(site.a, site.c);
      const [width, depth] = [3.6, 2.8];
      let low = Infinity;
      for (const lx of [-1, 1])
        for (const lz of [-1, 1])
          low = Math.min(low, terrainHeight(frame(lx * 1.8, lz * 1.4).x, frame(lx * 1.8, lz * 1.4).z));
      const floor = Math.max(base, low) + 0.1;
      const house = framer({ x: w.x, z: w.z, rotation }, floor);
      yield* hut(parts, house, width, depth, low - floor);
      obstacles.push({ ...frame(0, 0), halfX: width / 2 + 0.2, halfZ: depth / 2 + 0.2, rotation, radius: 0 });
      // The net frame: two posts and a bar across, with a long net thrown over it to dry, to one side of the hut's front.
      const [f0, f1] = [frame(-5.2, 3.8), frame(-2.2, 3.8)];
      const gy = base;
      const between = t => [lerp(f0.x, f1.x, t), lerp(f0.z, f1.z, t)];
      const [ox, oz] = [(f1.z - f0.z) / 3, (f0.x - f1.x) / 3];
      for (const [k, f] of [f0, f1].entries()) {
        parts.add(
          sweep(
            [
              [f.x, gy - 0.5, f.z],
              [f.x, gy + 1.2, f.z],
              [f.x + 0.02, gy + 2.36, f.z],
            ],
            {
              radius: [0.09, 0.08, 0.07],
              sides: 7,
              color: TIMBER,
              end: '#b59a72',
              worn: 0.2,
              seed: k,
            },
          ),
        );
        // A strut on either side.
        for (const side of [-1, 1])
          parts.add(
            sweep(
              [
                [f.x + ox * side * 0.7, gy - 0.3, f.z + oz * side * 0.7],
                [f.x, gy + 1.3, f.z],
              ],
              { radius: 0.045, sides: 5, color: WOOD[1], worn: 0.2 },
            ),
          );
      }
      const bar = t => {
        const [x, z] = between(t);
        return [x, gy + 2.24, z];
      };
      yield 'oaks';
      parts.add(
        sweep([bar(-0.08), bar(0.5), bar(1.08)], {
          radius: 0.055,
          sides: 6,
          color: WOOD[0],
          end: '#b59a72',
          worn: 0.2,
        }),
      );
      for (const [k, [from, to, long]] of [
        [0.05, 0.42, 1.5],
        [0.38, 0.68, 1.2],
        [0.64, 0.95, 1.65],
      ].entries()) {
        parts.add(
          sheet(
            10,
            5,
            (u, v) => {
              // Over the bar and down on both sides, gathered in folds that open towards the hem.
              const [x, z] = between(from + (to - from) * u);
              const t = v * 2 - 1;
              const out = 0.07 * Math.sign(t) + t * 0.16 + ((u * 10) % 2 ? 0.05 : -0.02) * Math.abs(t);
              const y = gy + 2.31 - Math.abs(t) ** 1.2 * long * (0.94 + 0.06 * Math.sin(u * 9 + k));
              return [x + ox * out, y, z + oz * out];
            },
            ['#5f6d4a', '#7a6a4c', '#59664c'][k],
          ),
        );
        // The floats along its edge.
        for (let n = 0; n < 4; n++) {
          const [x, z] = between(from + ((to - from) * (n + 0.5)) / 4);
          parts.add(new THREE.SphereGeometry(0.055, 6, 4), '#c98a4a', {
            x: x + ox * 0.25,
            y: gy + 2.3 - long,
            z: z + oz * 0.25,
          });
        }
      }
      obstacles.push({ ax: f0.x, az: f0.z, bx: f1.x, bz: f1.z, radius: 0.5 });
    }
  }
  yield 'hut';

  // The punt, lying at the edge of the middle pond.
  {
    const p = ponds[1];
    let best = null;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.05) {
      const rim = shore(p, angle);
      const [a, c] = outline(p, angle, rim.k - 0.07);
      if (wayFrom(a, c) < 8) continue;
      const side = Math.abs(Math.sin(angle));
      if (!best || side > best.side) best = { a, c, angle, side };
    }
    if (best) {
      const w = world(best.a, best.c);
      const yaw = Math.atan2(...FOOTHILLS.along(Math.cos(best.angle), Math.sin(best.angle))) + 1.4;
      yield 'hut';
      punt(
        parts,
        new THREE.Matrix4().compose(
          new THREE.Vector3(w.x, p.level - 0.05, w.z),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
          new THREE.Vector3(1, 1, 1),
        ),
      );
      yield 'hut';
      obstacles.push({ x: w.x, z: w.z, radius: 1.3 });
      jetty(parts, obstacles, p, best);
    }
  }
  yield 'punt';

  // An angler on a stool by each pond, off the track and well up on dry ground.
  for (const [i, p] of ponds.entries()) {
    let best = null;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.06) {
      const rim = shore(p, angle);
      const [a, c] = outline(p, angle, rim.k + 0.07);
      if (wayFrom(a, c) < 6.2) continue;
      const dist = Math.hypot(...FOOTHILLS.along(a - p.a, c - p.c));
      // Spread them round: the first on the far side, the others on the near.
      const aim = [0.4, 3.0, 1.6][i];
      const turn = Math.abs(Math.sin((angle - aim) / 2));
      if (!best || turn < best.turn) best = { a, c, angle, turn, dist };
    }
    if (!best) continue;
    const w = world(best.a, best.c);
    const toward = FOOTHILLS.along(p.a - best.a, p.c - best.c);
    addAngler(
      parts,
      w.x,
      w.z,
      Math.atan2(toward[0], toward[1]),
      { jacket: ['#4f7a8a', '#b0603a', '#6a8a52'][i], ...ANGLERS[i] },
      p.level,
    );
    obstacles.push({ x: w.x, z: w.z, radius: 0.55 });
    yield 'anglers';
  }
  yield 'anglers';

  const mesh = parts.mesh();
  mesh.name = 'ponds';
  group.add(mesh);

  // The rings of rising carp: flat thin rings on the water that open out and are gone, each pond in its own time.
  const RINGS = 6;
  const rings = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.34, 0.46, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#e8f0ec' }),
    RINGS,
  );
  rings.frustumCulled = false;
  rings.castShadow = rings.receiveShadow = false;
  group.add(rings);
  const spots = Array.from({ length: RINGS }, (_, i) => {
    const p = ponds[i % 3];
    const angle = random() * Math.PI * 2;
    const [a, c] = outline(p, angle, 0.3 + random() * 0.4);
    return { ...world(a, c), level: p.level, period: 9 + random() * 9, phase: random() * 20 };
  });
  const dummy = new THREE.Object3D();
  const update = time => {
    spots.forEach((spot, i) => {
      const t = ((time + spot.phase) % spot.period) / 2.4;
      const size = t < 1 ? 0.5 + t * 2.4 : 0;
      dummy.position.set(spot.x, spot.level + 0.03, spot.z);
      dummy.scale.setScalar(Math.max(size, 0.0001));
      dummy.updateMatrix();
      rings.setMatrixAt(i, dummy.matrix);
    });
    rings.instanceMatrix.needsUpdate = true;
  };
  update(0);

  return { update };
}
