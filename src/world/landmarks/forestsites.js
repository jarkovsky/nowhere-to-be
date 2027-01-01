// The forest's sites: the forester's lodge in its yard, a log house under a deep roof with
// firewood stacked under the eaves, antlers over the door, the forester's pickup parked in the
// yard and his dog on the step; the wooden lookout tower on its knoll; the hunters' high seat at
// the edge of the deer's meadow, with a hay rack and salt licks out in it; the ruin of the old
// glassworks among the trees; the charcoal burner's mound smoking gently in its clearing; the
// boardwalk out over the bog; the orange-topped posts along the hard trail, and a big spruce
// fallen beside it that the trail goes round.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, smoothstep } from '../../core/math.js';
import { FOREST, TRACKS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { FOREST_RAILS } from '../forest.js';
import { PartsBuilder, createSmoke, gableEnds, vertexColorMaterial } from '../build.js';
import { BEVEL, wipers } from '../../vehicles/car.js';
import { createVehicle } from '../../vehicles/traffic.js';
import { traveller } from '../../vehicles/modelledtraveller.js';
import { buildLog, layLog, logCircles } from '../fallentree.js';
import { rockOf } from '../critterparts.js';
import { rockBase } from '../critterplaces.js';
import { rockMaterial } from '../rocks.js';
import { framer } from './frame.js';
import { WINDOWS, addChimney, addDoor, addWallLamp, addWindow, tiledRoofGeometry, wallsOf } from './house.js';
import { lappedBoards, sweep } from './timber.js';
import { POSES } from '../people.js';
import { handsOfPerson, inPlace, person, place } from './footfolk.js';
import { BARK, COPING, CUT, GRANITE, SHINGLE, TIMBER, WEATHERED, layTrunk, logBetween } from './forestkit.js';

const LOGS = ['#8f6b46', '#9b774d', '#835f3d'];
const SHUTTERS = '#4f6b45';
/** The lodge's windows: a cross of bars in pale wood. */
const PANE = { ...WINDOWS.cabin, frame: '#e6dcc2', sill: '#e6dcc2' };
const ANTLER = '#d9c9a4';
const HAY = '#b89a52';
const ORANGE = '#d9762f';

const trackPath = id => TRACKS.find(track => track.id === id).path;

/** The point `r` metres from the lodge's yard's middle at `degrees` round from due east. */
const inYard = (degrees, r) => {
  const angle = (degrees * Math.PI) / 180;
  return { x: FOREST.lodge.x + Math.cos(angle) * r, z: FOREST.lodge.z + Math.sin(angle) * r };
};

/** The forester's pickup: dark green, with a load of firewood in its bed. */
function foresterPickup() {
  const made = traveller('pickup', { paint: '#3f5a44' });
  if (made) return made;
  const parts = new PartsBuilder({ bevel: BEVEL });
  const paint = '#3f5a44';
  const dark = '#2f4434';
  const glass = '#4b6a6c';
  parts.box(2.0, 0.7, 4.8, paint, { y: 1.05 });
  parts.box(1.9, 0.35, 1.8, paint, { y: 1.57, z: -0.6 });
  parts.box(1.84, 0.62, 1.74, glass, { y: 2.06, z: -0.6 });
  wipers(parts, { width: 1.84, height: 0.62, depth: 1.74, y: 2.06, z: -0.6 });
  for (const x of [-0.93, 0.93]) {
    for (const z of [-1.46, 0.25]) parts.box(0.1, 0.64, 0.12, paint, { x, y: 2.06, z });
  }
  parts.box(1.96, 0.12, 1.86, paint, { y: 2.42, z: -0.6 });
  parts.box(1.95, 0.45, 0.1, dark, { y: 1.6, z: 0.95 });
  for (const x of [-0.95, 0.95]) parts.box(0.1, 0.45, 2.2, dark, { x, y: 1.625, z: 1.3 });
  parts.box(1.95, 0.5, 0.1, dark, { y: 1.6, z: 2.37 });
  parts.box(2.1, 0.2, 0.25, '#3b3a36', { y: 0.75, z: -2.45 });
  parts.box(2.1, 0.2, 0.25, '#3b3a36', { y: 0.75, z: 2.45 });
  // Split logs in the bed, lying across it.
  const random = createRandom(7171);
  for (let row = 0; row < 2; row++) {
    for (let k = 0; k < 5; k++) {
      const z = 0.55 + k * 0.38 + (row % 2) * 0.19;
      if (z > 2.2) continue;
      const y = 1.55 + row * 0.24;
      logBetween(parts, { x: -0.82, y, z }, { x: 0.82, y, z }, 0.12, BARK[Math.floor(random() * 4)], CUT[k % 3]);
    }
  }
  return { parts, wheelX: 1.0, wheelZ: [-1.55, 1.6], wheelRadius: 0.52, length: 4.9 };
}

/** A dog lying down, its head up, facing +Z, as a body and a head that turns. */
function lyingDog() {
  const fur = '#6b4a2e';
  const pale = '#c9a77a';
  const body = new PartsBuilder({ bevel: 0.05 })
    .box(0.42, 0.3, 0.86, fur, { y: 0.15 })
    .box(0.44, 0.12, 0.3, pale, { y: 0.06, z: 0.36 })
    .box(0.12, 0.1, 0.36, pale, { x: -0.14, y: 0.05, z: 0.58 })
    .box(0.12, 0.1, 0.36, pale, { x: 0.14, y: 0.05, z: 0.58 })
    .box(0.1, 0.08, 0.5, fur, { x: 0.18, y: 0.07, z: -0.62, ry: -0.5 })
    .mesh();
  const head = new THREE.Group();
  head.position.set(0, 0.38, 0.38);
  head.add(
    new PartsBuilder({ bevel: 0.04 })
      .box(0.26, 0.26, 0.3, fur, { y: 0.06, z: 0.05 })
      .box(0.16, 0.13, 0.18, pale, { y: 0.0, z: 0.26 })
      .box(0.05, 0.05, 0.04, '#1f1b17', { y: 0.05, z: 0.36 })
      .box(0.08, 0.14, 0.05, '#4e3522', { x: -0.11, y: 0.2, z: -0.02 })
      .box(0.08, 0.14, 0.05, '#4e3522', { x: 0.11, y: 0.2, z: -0.02 })
      .mesh(),
  );
  const root = new THREE.Group();
  root.add(body, head);
  return { root, head };
}

/** A log wall course by course: `courses` logs one above another from `a` to `b`, offset `lift` up. */
function logWall(parts, frame, [ax, az], [bx, bz], courses, lift, random, under = 0) {
  for (let k = 0; k < courses; k++) {
    const y = 0.2 + lift + k * 0.32;
    // The top log of a side wall is cut short at the walls, to lie under the roof.
    const cut = k === courses - 1 ? under : 0;
    logBetween(
      parts,
      frame.at(ax, y, az + cut),
      frame.at(bx, y, bz - cut),
      0.17,
      LOGS[Math.floor(random() * 3)],
      CUT[k % 3],
    );
  }
}

/** The forester's lodge, its yard, the pickup and the dog. Returns what moves. */
function lodge(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.05 });
  const random = createRandom(7173);
  const centre = { x: FOREST.lodge.x, z: FOREST.lodge.z };
  const spot = inYard(320, 10.6);
  const floor = terrainHeight(spot.x, spot.z) + 0.05;
  const frame = framer({ ...spot, rotation: Math.atan2(centre.x - spot.x, centre.z - spot.z) }, floor);
  const { at } = frame;
  const [w, d] = [9.6, 6.6];
  const courses = 9;
  const eave = 0.2 + courses * 0.32;
  // A footing of granite blocks, then the walls of logs, the side walls' courses half a log up from the
  // front and back walls', their ends crossing out past the corners.
  parts.box(w + 0.2, 0.5, d + 0.2, GRANITE[2], at(0, -0.12, 0));
  for (const side of [-1, 1]) {
    for (let k = 0; k < 11; k++)
      parts.box(0.86, 0.4, 0.22, GRANITE[(k * 3 + side + 1) % 4], at((k - 5) * 0.89, -0.1, side * (d / 2 + 0.1)));
    for (let k = 0; k < 8; k++)
      parts.box(0.22, 0.4, 0.8, GRANITE[(k * 5 + side + 1) % 4], at(side * (w / 2 + 0.1), -0.1, (k - 3.5) * 0.83));
  }
  logWall(parts, frame, [-w / 2 - 0.35, d / 2], [w / 2 + 0.35, d / 2], courses, 0, random);
  logWall(parts, frame, [-w / 2 - 0.35, -d / 2], [w / 2 + 0.35, -d / 2], courses, 0, random);
  logWall(parts, frame, [-w / 2, -d / 2 - 0.35], [-w / 2, d / 2 + 0.35], courses, 0.16, random, 0.33);
  logWall(parts, frame, [w / 2, -d / 2 - 0.35], [w / 2, d / 2 + 0.35], courses, 0.16, random, 0.33);
  // Inside, out of sight, a plain block keeps the light out between the logs.
  parts.box(w - 0.3, eave, d - 0.3, '#3a3029', at(0, eave / 2, 0));
  // The roof, deep over the walls, its ridge along the house, and the gables of boards.
  const ridge = eave + (d / 2) * Math.tan(0.74);
  const crosswise = { ...at(0, 0, 0), ry: frame.rotation + Math.PI / 2 };
  parts.add(
    tiledRoofGeometry(d, w, eave, ridge, {
      overhang: 1.05,
      thickness: 0.16,
      courses: 11,
      pieces: 14,
      ridgeTiles: 18,
      tones: ['#6b594a', '#74614f', '#5f5044', '#6f6354', '#655145'],
      trim: '#80664a',
      under: '#8a6f50',
      gutter: '#5d5148',
      pick: (course, piece) => Math.abs(Math.sin(course * 12.9 + piece * 78.2)),
    }),
    null,
    crosswise,
  );
  // The gables of boards, each over the one below it, with a little window up in each and
  // the ends of the beams that carry the roof out over them.
  parts.add(gableEnds(d - 0.1, w + 0.2, eave, ridge), WEATHERED, crosswise);
  const ends = wallsOf(frame, { width: w + 0.2, depth: d - 0.1 });
  for (const [k, side] of ['left', 'right'].entries()) {
    parts.add(
      lappedBoards(d - 0.1, eave, eave + 0.001, {
        ridge,
        pitch: 0.24,
        color: '#8d7355',
        fade: 0.12,
        seed: 51 + k,
        gaps: [[-0.42, 0.42, eave + 0.75, eave + 1.65]],
      }),
      null,
      ends[side](0, 0),
    );
    addWindow(parts, ends[side](0, eave + 1.2), { width: 0.62, height: 0.66, style: PANE });
  }
  const beam = (from, to, wide, high, seed) => {
    const [a, b] = [at(...from), at(...to)];
    parts.add(
      sweep(
        [
          [a.x, a.y, a.z],
          [b.x, b.y, b.z],
        ],
        { radius: () => [wide / 2, high / 2], sides: 4, color: TIMBER, end: CUT[1], worn: 0.15, seed },
      ),
    );
  };
  for (const side of [-1, 1]) {
    for (const [y, z] of [
      [ridge - 0.22, 0],
      [eave - 0.1, d / 2 - 0.08],
      [eave - 0.1, -d / 2 + 0.08],
    ])
      beam([side * (w / 2 - 0.2), y, z], [side * (w / 2 + 0.92), y, z], 0.2, 0.24, y + z);
  }
  // The chimney, of granite, through the roof at one end, with smoke from it.
  const chimneyAt = frame.local(-w / 2 + 1.4, -0.9);
  addChimney(parts, at(-w / 2 + 1.4, 0, -0.9), {
    size: 0.86,
    from: eave + 1,
    top: ridge + 0.95,
    color: GRANITE[0],
    cap: COPING[0],
  });
  const smoke = createSmoke(group, new THREE.Vector3(chimneyAt.x, floor + ridge + 1.2, chimneyAt.z), {
    rise: 7,
    size: 0.45,
    rate: 0.08,
  });
  // The door in the middle of the front, under a pair of antlers, and a bench beside it.
  const front = d / 2 + 0.2;
  const outside = wallsOf(frame, { width: w + 0.34, depth: d + 0.34 });
  addDoor(parts, outside.front(0.4, 0.06), {
    width: 1.1,
    height: 2.0,
    color: '#4f6b45',
    frame: '#80664a',
    step: GRANITE[3],
    pane: true,
  });
  addWallLamp(parts, outside.front(1.4, 2.0));
  // The antlers spread wide and low, to hang under the eaves.
  parts.box(0.42, 0.3, 0.06, '#6a4c33', at(0.4, 2.36, front + 0.02));
  for (const side of [-1, 1]) {
    const tine = (points, thick) =>
      parts.add(
        sweep(
          points.map(([x, y, out]) => at(0.4 + side * x, 2.36 + y, front + out)),
          {
            radius: points.map((_, i) => thick * (1 - (0.6 * i) / points.length)),
            sides: 5,
            color: ANTLER,
            worn: 0.08,
          },
        ),
      );
    tine(
      [
        [0.05, 0, 0.04],
        [0.22, 0.02, 0.14],
        [0.48, 0.08, 0.17],
        [0.68, 0.22, 0.13],
        [0.76, 0.38, 0.1],
      ],
      0.034,
    );
    tine(
      [
        [0.22, 0.02, 0.14],
        [0.27, 0.16, 0.19],
        [0.26, 0.28, 0.2],
      ],
      0.024,
    );
    tine(
      [
        [0.42, 0.06, 0.17],
        [0.5, 0.22, 0.2],
        [0.5, 0.33, 0.2],
      ],
      0.024,
    );
    tine(
      [
        [0.62, 0.17, 0.14],
        [0.78, 0.19, 0.14],
        [0.88, 0.27, 0.12],
      ],
      0.022,
    );
  }
  for (const z of [0.16, 0.34]) beam([-2.72, 0.48, front + z], [-0.88, 0.48, front + z], 0.17, 0.06, z);
  for (const x of [-2.5, -1.1]) {
    beam([x, -0.1, front + 0.32], [x, 0.45, front + 0.3], 0.1, 0.1, x);
    beam([x, 0.4, front + 0.05], [x, 0.4, front + 0.4], 0.08, 0.08, x + 1);
  }
  // Windows with green shutters: two in the front, one in the end by the chimney and two at the back.
  const pane = { width: 0.86, height: 0.95, style: PANE, shutters: SHUTTERS, lit: true };
  for (const x of [-3.1, 2.9]) addWindow(parts, outside.front(x, 1.55), pane);
  addWindow(parts, outside.left(0.6, 1.55), { ...pane, width: 0.76 });
  for (const x of [-2.4, 2.4]) addWindow(parts, outside.back(x, 1.55), { ...pane, lit: false });
  // Firewood stacked against the end away from the chimney, under the eaves, cut ends out, and a
  // chopping block with its axe in front of it.
  for (let row = 0; row < 6; row++) {
    for (let k = 0; k < 15; k++) {
      const z = -d / 2 + 0.45 + k * 0.38 + (row % 2) * 0.19;
      if (z > d / 2 - 0.4) continue;
      const y = 0.14 + row * 0.25;
      const x = w / 2 + 0.55;
      logBetween(
        parts,
        at(x - 0.3, y, z),
        at(x + 0.3, y, z),
        0.12,
        BARK[Math.floor(random() * 4)],
        CUT[Math.floor(random() * 3)],
      );
    }
  }
  const blockFoot = Math.min(0, frame.ground(w / 2 + 1.9, 0.6) - floor) - 0.15;
  logBetween(parts, at(w / 2 + 1.9, blockFoot, 0.6), at(w / 2 + 1.9, 0.55, 0.6), 0.26, BARK[2], CUT[0]);
  parts.box(0.05, 0.62, 0.05, '#8a6a43', { ...at(w / 2 + 1.95, 0.82, 0.62), rz: 0.5 });
  parts.box(0.05, 0.14, 0.22, '#5b5d60', { ...at(w / 2 + 1.82, 0.6, 0.62), rz: 0.5 });
  group.add(parts.mesh());
  // The house and the woodpile are solid, the house by its front and back and its middle; the
  // yard in front is left open.
  for (const [ax, az, bx, bz, radius] of [
    [-w / 2 - 0.1, d / 2 - 0.7, w / 2 + 0.1, d / 2 - 0.7, 1.0],
    [-w / 2 - 0.1, -d / 2 + 0.7, w / 2 + 0.1, -d / 2 + 0.7, 1.0],
    [-w / 2 + 2.2, 0, w / 2 - 2.2, 0, 2.6],
    [w / 2 + 0.55, -d / 2 + 0.3, w / 2 + 0.55, d / 2 - 0.3, 0.55],
  ]) {
    const [a, b] = [frame.local(ax, az), frame.local(bx, bz)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius });
  }
  const block = frame.local(w / 2 + 1.9, 0.6);
  obstacles.push({ x: block.x, z: block.z, radius: 0.45 });

  // The dog lies by the step, looking about now and then.
  const dog = lyingDog();
  const dogAt = frame.local(1.8, front + 0.8);
  dog.root.position.set(dogAt.x, floor, dogAt.z);
  dog.root.rotation.y = frame.rotation + 0.4;
  group.add(dog.root);
  obstacles.push({ x: dogAt.x, z: dogAt.z, radius: 0.5 });

  // The pickup, parked round the yard's edge between the trail and the easy track.
  const pickup = createVehicle(foresterPickup());
  const parked = inYard(150, 10.6);
  const heading = (150 * Math.PI) / 180;
  // Along the edge of the yard: its nose round the circle, and tipped to stand on all four wheels.
  const yaw = Math.atan2(-Math.sin(heading), Math.cos(heading)) + Math.PI;
  const under = (x, z) =>
    terrainHeight(parked.x + x * Math.cos(yaw) + z * Math.sin(yaw), parked.z - x * Math.sin(yaw) + z * Math.cos(yaw));
  const [frontLeft, frontRight, backLeft, backRight] = [
    [-1, -1.55],
    [1, -1.55],
    [-1, 1.6],
    [1, 1.6],
  ].map(([x, z]) => under(x, z));
  pickup.root.position.set(parked.x, (frontLeft + frontRight + backLeft + backRight) / 4 - 0.02, parked.z);
  pickup.root.rotation.set(
    Math.atan2((frontLeft + frontRight - backLeft - backRight) / 2, 3.15),
    yaw,
    Math.atan2((frontRight + backRight - frontLeft - backLeft) / 2, 2),
    'YXZ',
  );
  group.add(pickup.root);
  for (const along of pickup.along)
    obstacles.push({ x: parked.x - Math.sin(yaw) * along, z: parked.z - Math.cos(yaw) * along, radius: 1.2 });

  return (time, night) => {
    smoke.update(time);
    // A slow look one way, a rest, and a look the other.
    dog.head.rotation.y = 0.5 * Math.sin(time * 0.21) * smoothstep(Math.abs(Math.sin(time * 0.07)), 0.3, 0.8);
  };
}

/** The wooden lookout tower on its knoll, standing to one side of the track that passes it. */
function tower(parts, obstacles) {
  const path = trackPath('forest-tower');
  const { s, side } = path.nearest(FOREST.tower.x, FOREST.tower.z);
  const out = side >= 0 ? 1 : -1;
  const spot = path.offset(s, out * 8.2);
  const ground = terrainHeight(spot.x, spot.z);
  const frame = framer({ x: spot.x, z: spot.z, rotation: Math.atan2(spot.dx, spot.dz) }, ground);
  const { at } = frame;
  const [base, top, height] = [2.3, 1.4, 12];
  const leg = (sx, sz, y) => {
    const k = y / height;
    const r = base + (top - base) * k;
    return at(sx * r, y, sz * r);
  };
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      logBetween(parts, leg(sx, sz, -0.6), leg(sx, sz, height + 0.2), 0.2, BARK[1], CUT[0]);
      parts.box(0.8, 0.5, 0.8, GRANITE[1], at(sx * base, 0, sz * base));
    }
  }
  // Rings of beams every few metres, and a cross of braces on each side between them.
  const rings = [0.6, 3.6, 6.6, 9.6, height];
  for (const y of rings) {
    for (const [ax, az, bx, bz] of [
      [-1, -1, 1, -1],
      [1, -1, 1, 1],
      [1, 1, -1, 1],
      [-1, 1, -1, -1],
    ])
      parts.beam(leg(ax, az, y), leg(bx, bz, y), 0.14, TIMBER);
  }
  for (let k = 0; k < rings.length - 1; k++) {
    const [y0, y1] = [rings[k], rings[k + 1]];
    for (const [ax, az, bx, bz] of [
      [-1, -1, 1, -1],
      [1, -1, 1, 1],
      [1, 1, -1, 1],
      [-1, 1, -1, -1],
    ]) {
      parts.beam(leg(ax, az, y0), leg(bx, bz, y1), 0.1, WEATHERED);
      parts.beam(leg(bx, bz, y0), leg(ax, az, y1), 0.1, WEATHERED);
    }
  }
  // The stairs inside, a flight to each landing, turning a quarter round each time.
  for (let k = 0; k < rings.length - 1; k++) {
    const [y0, y1] = [rings[k], rings[k + 1]];
    const turn = (k * Math.PI) / 2;
    const r = base + (top - base) * ((y0 + y1) / 2 / height) - 0.5;
    const from = at(Math.cos(turn) * r - Math.sin(turn) * r * 0.8, y0, Math.sin(turn) * r + Math.cos(turn) * r * 0.8);
    const to = at(Math.cos(turn) * r + Math.sin(turn) * r * 0.8, y1, Math.sin(turn) * r - Math.cos(turn) * r * 0.8);
    parts.beam(from, to, 0.5, '#8a6a46', 0.12);
  }
  // The look-out at the top: a floor, a rail and a pointed roof on four posts.
  const deck = height + 0.1;
  parts.box(top * 2 + 1, 0.2, top * 2 + 1, '#8a6a46', at(0, deck, 0));
  const edge = top + 0.45;
  for (const [ax, az, bx, bz] of [
    [-1, -1, 1, -1],
    [1, -1, 1, 1],
    [1, 1, -1, 1],
    [-1, 1, -1, -1],
  ]) {
    parts.beam(at(ax * edge, deck + 1.05, az * edge), at(bx * edge, deck + 1.05, bz * edge), 0.1, TIMBER);
    parts.beam(at(ax * edge, deck + 0.55, az * edge), at(bx * edge, deck + 0.55, bz * edge), 0.07, WEATHERED);
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) parts.box(0.14, 2.3, 0.14, TIMBER, at(sx * edge, deck + 1.15, sz * edge));
  parts.add(new THREE.ConeGeometry(edge * 1.75, 1.8, 4), SHINGLE, {
    ...at(0, deck + 3.2, 0),
    ry: frame.rotation + Math.PI / 4,
  });
  // The car comes no nearer than the stones under its legs.
  obstacles.push({ x: spot.x, z: spot.z, radius: base * Math.SQRT2 + 0.45 });
}

/** The hunters' high seat at the meadow's edge, the hay rack and the salt licks out in it. */
function meadow(parts, obstacles) {
  const { seat, meadow: field } = FOREST;
  const toward = Math.atan2(field.x - seat.x, field.z - seat.z);
  const ground = terrainHeight(seat.x, seat.z);
  const { at } = framer({ ...seat, rotation: toward }, ground);
  const [spread, high] = [1.25, 3.6];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1])
      logBetween(parts, at(sx * spread, -0.3, sz * spread), at(sx * 0.8, high + 1.6, sz * 0.8), 0.09, BARK[0], CUT[1]);
  }
  for (const [ax, az, bx, bz] of [
    [-1, -1, 1, 1],
    [1, -1, -1, 1],
    [-1, -1, -1, 1],
    [1, -1, 1, 1],
  ])
    parts.beam(at(ax * 1.15, 0.8, az * 1.15), at(bx * 0.9, high - 0.4, bz * 0.9), 0.07, WEATHERED);
  // The box, of boards, with a slot to look out of towards the meadow, and a roof sloping back.
  parts.box(1.9, 0.12, 1.9, TIMBER, at(0, high, 0));
  parts.box(1.8, 0.75, 0.08, WEATHERED, at(0, high + 0.42, 0.9));
  parts.box(1.8, 0.35, 0.08, WEATHERED, at(0, high + 1.42, 0.9));
  parts.box(1.8, 1.6, 0.08, WEATHERED, at(0, high + 0.86, -0.9));
  for (const side of [-1, 1]) parts.box(0.08, 1.6, 1.8, WEATHERED, at(side * 0.9, high + 0.86, 0));
  parts.box(2.3, 0.1, 2.4, SHINGLE, { ...at(0, high + 1.82, 0), rx: -0.2 });
  // The ladder up its back.
  for (const side of [-0.35, 0.35]) parts.beam(at(side, -0.1, -2.6), at(side, high + 0.1, -0.95), 0.07, TIMBER);
  for (let k = 1; k < 10; k++) {
    const f = k / 10;
    parts.box(0.72, 0.05, 0.06, TIMBER, at(0, -0.1 + f * (high + 0.2), -2.6 + f * 1.65));
  }
  const back = framer({ ...seat, rotation: toward }).local(0, -1.8);
  obstacles.push({ x: seat.x, z: seat.z, radius: 1.7 }, { x: back.x, z: back.z, radius: 0.6 });

  // The hay rack: a manger of slats under a little roof, full of hay.
  const rackAt = { x: field.x + 16, z: field.z + 20 };
  const rack = framer({ ...rackAt, rotation: toward + 0.4 });
  for (const sx of [-1.1, 1.1]) {
    for (const sz of [-0.6, 0.6]) parts.box(0.14, 2.1, 0.14, TIMBER, rack.at(sx, 1.05, sz));
  }
  // Rails from post to post along the top and across the ends, and one down the middle at the
  // bottom, which the slats lean between.
  for (const side of [-1, 1]) {
    parts.box(2.34, 0.09, 0.09, TIMBER, rack.at(0, 1.5, side * 0.6));
    parts.box(0.09, 0.09, 1.3, TIMBER, rack.at(side * 1.1, 0.55, 0));
  }
  parts.box(2.2, 0.1, 0.1, TIMBER, rack.at(0, 0.55, 0));
  for (const side of [-1, 1]) {
    for (let k = 0; k < 9; k++) {
      const x = -0.95 + k * 0.24;
      parts.beam(rack.at(x, 0.55, 0), rack.at(x, 1.5, side * 0.57), 0.04, WEATHERED);
    }
  }
  parts.add(new THREE.IcosahedronGeometry(0.6, 1), HAY, { ...rack.at(0, 1.25, 0), sx: 1.7, sy: 0.55, sz: 0.85 });
  for (const side of [-1, 1]) parts.box(2.7, 0.08, 1.0, SHINGLE, { ...rack.at(0, 2.3, side * 0.42), rx: side * 0.55 });
  obstacles.push({ x: rackAt.x, z: rackAt.z, radius: 1.5 });
  // Salt licks: a post with a pale block of salt on top, two of them across the meadow.
  for (const [dx, dz] of [
    [-10, -6],
    [12, -14],
  ]) {
    const [x, z] = [field.x + dx, field.z + dz];
    const y = terrainHeight(x, z);
    logBetween(parts, { x, y: y - 0.2, z }, { x, y: y + 1.05, z }, 0.1, BARK[2], CUT[1]);
    parts.box(0.3, 0.2, 0.26, '#e4e1d6', { x, y: y + 1.15, z, ry: dx });
    obstacles.push({ x, z, radius: 0.3 });
  }
}

/** The ruin of the old glassworks: low broken walls, one gable still standing, and the furnace. */
function glassworks(parts, group, obstacles) {
  const { glassworks: at0 } = FOREST;
  const random = createRandom(7177);
  const ground = terrainHeight(at0.x, at0.z);
  const frame = framer({ ...at0, rotation: 0.35 }, ground);
  const { at } = frame;
  const [w, d] = [11, 7];
  const corners = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
  ];
  const moss = '#5d6b45';
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % 4];
    const length = Math.hypot(bx - ax, bz - az);
    const pieces = Math.round(length / 0.9);
    for (let k = 0; k < pieces; k++) {
      const f = (k + 0.5) / pieces;
      const [x, z] = [ax + (bx - ax) * f, az + (bz - az) * f];
      // The east gable still stands to its peak; elsewhere the wall is broken down unevenly.
      const gable = i === 1 ? 2.6 + 1.6 * (1 - Math.abs(f - 0.5) * 2) : 0;
      const height = Math.max(0.5, gable || 0.6 + 1.8 * Math.abs(Math.sin(k * 0.9 + i * 2.1)) * random());
      const yaw = Math.atan2(bx - ax, bz - az);
      const p = frame.local(x, z);
      const y = terrainHeight(p.x, p.z);
      parts.box(0.72, height + 0.5, length / pieces + 0.04, GRANITE[Math.floor(random() * 4)], {
        x: p.x,
        y: y + (height - 0.5) / 2,
        z: p.z,
        ry: frame.rotation + yaw,
      });
      parts.box(0.76, 0.08, length / pieces + 0.02, moss, {
        x: p.x,
        y: y + height + 0.03,
        z: p.z,
        ry: frame.rotation + yaw,
      });
    }
    const [a, b] = [frame.local(ax, az), frame.local(bx, bz)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.45 });
  });
  // The empty window high in the gable, dark through the stone.
  const gableAt = frame.local(w / 2, 0);
  parts.box(0.78, 0.9, 0.7, '#2a2d26', {
    x: gableAt.x,
    y: terrainHeight(gableAt.x, gableAt.z) + 2.9,
    z: gableAt.z,
    ry: frame.rotation,
  });
  // The furnace in the middle, a squat round of stone with its mouth, and blocks fallen about.
  parts.add(new THREE.CylinderGeometry(1.4, 1.7, 1.5, 9), GRANITE[0], at(-1, 0.55, 0));
  parts.add(new THREE.CylinderGeometry(0.9, 1.3, 0.7, 9), GRANITE[2], at(-1, 1.6, 0));
  parts.box(0.8, 0.7, 0.3, '#24221f', at(-1, 0.45, 1.5));
  const lying = (x, y, z) => at(x, frame.ground(x, z) - ground + y, z);
  parts.box(0.2, 0.06, 0.12, '#7fa58e', lying(-2.2, 0.01, 2.4));
  parts.box(0.14, 0.05, 0.1, '#86b09a', lying(1.8, 0.01, -2.1));
  for (let k = 0; k < 9; k++) {
    const [x, z] = [(random() - 0.5) * (w + 4), (random() - 0.5) * (d + 4)];
    if (Math.abs(x) < w / 2 + 0.8 && Math.abs(z) < d / 2 + 0.8) continue;
    const s = 0.3 + random() * 0.3;
    // Each tipped as it fell and half sunk into the ground, too low to bump into.
    parts.box(s * 1.6, s, s * 1.2, GRANITE[Math.floor(random() * 4)], {
      ...lying(x, s / 2 - 0.16, z),
      ry: random() * 3,
      rz: 0.3,
    });
  }
}

/** The charcoal burner's mound smoking gently, his hut of poles and bark, a stack of billets and the burner with his rake. */
function charcoal(parts, group, obstacles) {
  const { charcoal: c } = FOREST;
  const ground = terrainHeight(c.x, c.z);
  const loop = FOREST.loop;
  const near = loop.nearest(c.x, c.z).sample;
  const frame = framer({ ...c, rotation: Math.atan2(near.x - c.x, near.z - c.z) }, ground);
  const { at } = frame;
  // The mound: earth over the wood, with patches of turf, and a ladder up it.
  parts.add(new THREE.SphereGeometry(3.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#3d3630', {
    ...at(0, -0.3, 0),
    sy: 0.66,
  });
  const random = createRandom(7179);
  for (let k = 0; k < 7; k++) {
    const turn = random() * Math.PI * 2;
    const r = 1.2 + random() * 2;
    const y = 2.1 * Math.sqrt(Math.max(0, 1 - (r / 3.6) ** 2)) - 0.3;
    parts.box(0.8, 0.12, 0.6, '#4f5c3a', { ...at(Math.cos(turn) * r, y, Math.sin(turn) * r), ry: turn, rx: 0.4 });
  }
  for (const side of [-0.28, 0.28]) parts.beam(at(side, 0, 4.1), at(side, 1.9, 1.3), 0.06, TIMBER);
  for (let k = 1; k < 6; k++) parts.box(0.6, 0.05, 0.06, TIMBER, at(0, (k / 6) * 1.9, 4.1 - (k / 6) * 2.8));
  const top = at(0, 1.9, 0);
  const smoke = createSmoke(group, new THREE.Vector3(top.x, top.y, top.z), {
    count: 5,
    rate: 0.05,
    rise: 6,
    size: 0.4,
  });
  obstacles.push({ x: c.x, z: c.z, radius: 3.8 });
  // The hut, a cone of poles covered in bark, its doorway dark.
  const hut = frame.local(-5.8, -1.0);
  const hutY = terrainHeight(hut.x, hut.z);
  parts.add(new THREE.ConeGeometry(1.6, 2.8, 7), '#5c4836', { x: hut.x, y: hutY + 1.35, z: hut.z, ry: 0.3 });
  parts.box(0.6, 1.1, 0.1, '#1f1a16', { ...at(-5.8, 0.55, -1.0 + 1.27), y: hutY + 0.55 });
  for (let k = 0; k < 5; k++) {
    const turn = (k / 5) * Math.PI * 2;
    parts.beam(
      { x: hut.x + Math.cos(turn) * 0.2, y: hutY + 3.1, z: hut.z + Math.sin(turn) * 0.2 },
      { x: hut.x - Math.cos(turn) * 0.35, y: hutY + 2.6, z: hut.z - Math.sin(turn) * 0.35 },
      0.06,
      '#6e5640',
    );
  }
  obstacles.push({ x: hut.x, z: hut.z, radius: 1.7 });
  // A stack of billets waiting to go on the next mound, and a heap of charcoal.
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 7 - row; k++) {
      const x = 5 + (k - (6 - row) / 2) * 0.32;
      const y = 0.14 + row * 0.27;
      logBetween(parts, at(x, y, -1.3), at(x, y, 0.1), 0.14, BARK[Math.floor(random() * 4)], CUT[k % 3]);
    }
  }
  const stack = frame.local(5, -0.6);
  obstacles.push({ x: stack.x, z: stack.z, radius: 1.2 });
  parts.add(new THREE.IcosahedronGeometry(1, 1), '#1e1d1b', { ...at(4.2, -0.15, 2.6), sx: 1.1, sy: 0.4, sz: 0.9 });
  // The burner, with his rake.
  const man = frame.local(2.6, 3.3);
  const manY = terrainHeight(man.x, man.z);
  const burner = {
    jacket: '#5b4f43',
    shirt: true,
    sleeves: 'short',
    apron: '#3a332c',
    trousers: '#3a3632',
    boots: '#2a2622',
    hat: '#3b332c',
    beard: true,
    pose: POSES.rake,
  };
  const stood = { x: man.x, y: manY, z: man.z, ry: frame.rotation + Math.PI + 0.5 };
  place(parts, person(burner).geometry(), stood);
  // The rake's handle runs through both his hands, down to the ground before him and up past his shoulder.
  const hands = handsOfPerson(burner);
  const [low, high] = [inPlace(hands.r, stood), inPlace(hands.l, stood)];
  const along = { x: high.x - low.x, y: high.y - low.y, z: high.z - low.z };
  const [down, up] = [(low.y - manY - 0.04) / along.y, 0.7];
  parts.beam(
    { x: low.x - along.x * down, y: manY + 0.04, z: low.z - along.z * down },
    { x: high.x + along.x * up, y: high.y + along.y * up, z: high.z + along.z * up },
    0.05,
    '#8a6a43',
  );
  obstacles.push({ x: man.x, z: man.z, radius: 0.45 });
  return time => smoke.update(time);
}

/** The boardwalk out over the bog on stilts, two planks wide, to a little platform with a bench by the pool. */
function boardwalk(parts, obstacles) {
  const { path, halfWidth, platform } = FOREST.boardwalk;
  let deck = -Infinity;
  for (const p of path.samples) deck = Math.max(deck, terrainHeight(p.x, p.z) + 0.42);
  deck = Math.max(deck, terrainHeight(platform.x, platform.z) + 0.42);
  const random = createRandom(7181);
  for (let s = 0.15; s < path.length; s += 0.3) {
    const p = path.at(s);
    parts.box(halfWidth * 2, 0.06, 0.26, ['#8a6c4a', '#7e6243', '#94754f'][Math.floor(random() * 3)], {
      x: p.x,
      y: deck,
      z: p.z,
      ry: Math.atan2(p.dx, p.dz) + (random() - 0.5) * 0.03,
    });
  }
  for (const side of [-0.45, 0.45]) {
    for (let s = 0; s < path.length - 0.5; s += 2) {
      const [a, b] = [path.offset(s, side), path.offset(Math.min(path.length, s + 2), side)];
      parts.beam({ ...a, y: deck - 0.1 }, { ...b, y: deck - 0.1 }, 0.1, '#5e4a36', 0.12);
    }
    for (let s = 0.4; s < path.length; s += 1.8) {
      const p = path.offset(s, side);
      const ground = terrainHeight(p.x, p.z);
      parts.box(0.12, deck - ground + 0.4, 0.12, '#4f3f2f', { x: p.x, y: (deck + ground - 0.4) / 2, z: p.z });
    }
  }
  const end = path.at(path.length);
  const yaw = Math.atan2(end.dx, end.dz);
  const { at } = framer({ x: platform.x, z: platform.z, rotation: yaw }, deck);
  for (let k = 0; k < 15; k++)
    parts.box(
      platform.half * 2,
      0.06,
      0.27,
      ['#8a6c4a', '#7e6243', '#94754f'][k % 3],
      at(0, 0, -platform.half + 0.15 + k * 0.29),
    );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = at(sx * (platform.half - 0.2), 0, sz * (platform.half - 0.2));
      const ground = terrainHeight(p.x, p.z);
      parts.box(0.14, deck - ground + 0.4, 0.14, '#4f3f2f', { x: p.x, y: (deck + ground - 0.4) / 2, z: p.z });
    }
  }
  parts.box(1.6, 0.07, 0.4, TIMBER, at(0, 0.45, platform.half - 0.5));
  for (const x of [-0.65, 0.65]) parts.box(0.1, 0.42, 0.34, TIMBER, at(x, 0.22, platform.half - 0.5));
  for (let s = 0; s < path.length - 0.1; s += 3) {
    const [a, b] = [path.at(s), path.at(Math.min(path.length, s + 3))];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: halfWidth + 0.2 });
  }
  obstacles.push({ x: platform.x, z: platform.z, radius: platform.half + 0.3 });
}

/** The posts along the hard trail, a post with an orange top every so often, one side then the other. */
function trailPosts(group) {
  const path = trackPath('forest-trail');
  const random = createRandom(7183);
  const post = new PartsBuilder({ bevel: 0.02 })
    .box(0.14, 1.1, 0.14, TIMBER, { y: 0.5 })
    .box(0.18, 0.24, 0.18, ORANGE, { y: 1.1 });
  const spots = [];
  let side = 1;
  for (let s = 18; s < path.length - 18; s += 34 + random() * 14) {
    const p = path.offset(s, side * 3.6);
    spots.push({ x: p.x, z: p.z, yaw: random() * Math.PI });
    side = -side;
  }
  const mesh = new THREE.InstancedMesh(post.geometry(), vertexColorMaterial, spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach(({ x, z, yaw }, i) => {
    dummy.position.set(x, terrainHeight(x, z) - 0.08, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

/**
 * The rails along the steep banks beside the ways (see FOREST_RAILS): peeled posts with two thin
 * trunks along them, solid all the way along.
 */
function rails(parts, obstacles) {
  const random = createRandom(7191);
  for (const line of FOREST_RAILS) {
    const ground = line.map(p => terrainHeight(p.x, p.z));
    line.forEach((p, k) => {
      const shade = Math.floor(random() * 3);
      logBetween(
        parts,
        { x: p.x, y: ground[k] - 0.15, z: p.z },
        { x: p.x, y: ground[k] + 1.02, z: p.z },
        0.08,
        BARK[shade],
        CUT[shade],
        6,
      );
      if (k === 0) return;
      const q = line[k - 1];
      for (const [height, radius] of [
        [0.92, 0.065],
        [0.5, 0.055],
      ]) {
        logBetween(
          parts,
          { x: q.x, y: ground[k - 1] + height, z: q.z },
          { x: p.x, y: ground[k] + height, z: p.z },
          radius,
          BARK[(shade + 1) % 3],
          CUT[shade],
          6,
        );
      }
      obstacles.push({ ax: q.x, az: q.z, bx: p.x, bz: p.z, radius: 0.12 });
    });
  }
}

/**
 * The big spruce come down beside the hard trail, where the trail swings round it: its trunk
 * lies along the outside of a bend, as the trail would have gone straight on.
 */
export const FALLEN = (() => {
  const path = trackPath('forest-trail');
  const s = FOREST.wild.fallen;
  const [before, after] = [path.at(s - 12), path.at(s + 12)];
  const bend = Math.sign(before.dx * after.dz - before.dz * after.dx) || 1;
  const length = 15;
  for (let off = 5; off < 12; off += 0.25) {
    const middle = path.offset(s, -bend * off);
    const heading = Math.atan2(path.at(s).dx, path.at(s).dz) + bend * 0.35;
    const circles = logCircles(middle.x, middle.z, heading, length);
    if (circles.every(c => path.nearest(c.x, c.z).distance > 3 + c.radius + 0.4))
      return { ...middle, heading, length, circles };
  }
  return null;
})();

/**
 * The homes of the shyer animals: the lynx's mossy boulder, the dead spruces the woodpeckers work
 * at and the owl sits on, and the fallen trunk the capercaillie displays on.
 */
function homes(parts, group, obstacles) {
  const { lynx, snags, owl, capercaillie } = FOREST.wild;
  const rock = new THREE.Mesh(rockOf(lynx.seed, lynx.size, { moss: 0.5 }), rockMaterial);
  rock.position.set(lynx.x, rockBase(lynx), lynx.z);
  rock.castShadow = true;
  group.add(rock);
  obstacles.push({ x: lynx.x, z: lynx.z, radius: Math.min(lynx.size[0], lynx.size[2]) * 0.45 });
  const random = createRandom(7187);
  [...snags, owl].forEach(snag => {
    const { height } = snag;
    const y = terrainHeight(snag.x, snag.z) - 0.3;
    parts.add(new THREE.CylinderGeometry(0.13, 0.3, height + 0.3, 7), '#77705f', {
      x: snag.x,
      y: y + (height + 0.3) / 2,
      z: snag.z,
    });
    // The broken top, a few dead branches, and a hole the woodpeckers made.
    parts.add(new THREE.ConeGeometry(0.14, 0.5, 5), '#8e8571', { x: snag.x, y: y + height + 0.45, z: snag.z, rz: 0.3 });
    for (let k = 0; k < 6; k++) {
      const turn = random() * Math.PI * 2;
      const at = y + height * (0.35 + random() * 0.55);
      const reach = 0.6 + random() * 0.9;
      parts.beam(
        { x: snag.x, y: at, z: snag.z },
        { x: snag.x + Math.cos(turn) * reach, y: at - 0.25, z: snag.z + Math.sin(turn) * reach },
        0.06,
        '#6b6455',
      );
    }
    parts.box(0.12, 0.16, 0.06, '#1d1a17', { x: snag.x + 0.24, y: y + height * 0.62, z: snag.z, ry: Math.PI / 2 });
    obstacles.push({ x: snag.x, z: snag.z, radius: 0.4 });
  });
  // The capercaillie's trunk, lying along the slope below the track.
  const log = buildLog(9);
  const heading = layTrunk(log, capercaillie);
  group.add(log);
  obstacles.push(...logCircles(capercaillie.x, capercaillie.z, heading, 9));
}

/** Builds the forest's sites into `group`, pushing what is solid to `obstacles`. */
export const buildForestSites = (group, obstacles) => runToEnd(forestSitesSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* forestSitesSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.05 });
  const lodgeUpdate = lodge(group, obstacles);
  tower(parts, obstacles);
  meadow(parts, obstacles);
  glassworks(parts, group, obstacles);
  const charcoalUpdate = charcoal(parts, group, obstacles);
  boardwalk(parts, obstacles);
  rails(parts, obstacles);
  homes(parts, group, obstacles);
  group.add(parts.mesh());
  trailPosts(group);
  if (FALLEN) {
    const log = buildLog(FALLEN.length);
    layLog(log, FALLEN.x, FALLEN.z, FALLEN.heading, FALLEN.length);
    group.add(log);
    obstacles.push(...FALLEN.circles);
  }
  return {
    update(time, night) {
      lodgeUpdate(time, night);
      charcoalUpdate(time);
    },
  };
}
