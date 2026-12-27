// The climbers' camp on the rock town's square: four ridge tents round the rim, a kitchen under a
// tarp with a table and a kettle, a fire ring with log seats, a pump and trough, a washing line, a
// rack of coiled ropes with two bicycles, and where the ways part a post with a picture for each way
// (the lake, the castle, the falls, the hard trail and the lookout). A cook at the kettle, someone
// sorting rope and a child on a log move a little. The fire burns low with a thin smoke until a trailer
// of firewood is brought (see TRAILERS in layout.js): then the logs are stacked beside it, it burns
// up brightly with more smoke, the people sit down round it and the tents are lit after dark.
// The camp is drawn in three calls: the standing things with the people and the logs, the lights and the flames, and the smoke.
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { ROCKCAMP, ROCKTOWN } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { addHearths } from '../hearths.js';
import { addTent } from './camp.js';
import { createRig, pose } from './rig.js';

const { camp } = ROCKCAMP;
const BEVEL = 0.04;
const WOOD = '#8a6540';
const PALE_WOOD = '#c9a36a';
const STONE = '#9c9b8f';
const STONE_DARK = '#85847a';
const IRON = '#3b3f3c';

/** Where something of the camp stands: its ground, and the turn of its own frame. */
const ground = ({ x, z }) => terrainHeight(x, z);
const middle = ({ a, b }) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });

/** A frame turned `rotation` about the vertical at (x, z): the world point of a point (lx, lz) in it. */
const frameAt = (at, rotation) => {
  const [sin, cos] = [Math.sin(rotation), Math.cos(rotation)];
  return (lx, lz) => ({ x: at.x + lx * cos + lz * sin, z: at.z - lx * sin + lz * cos });
};

// --- The kitchen, the fire, the pump, the washing and the ropes ------------------------------------

function kitchen(parts) {
  const at = middle(camp.kitchen);
  const y = ground(at);
  const { rotation } = camp.kitchen;
  const local = frameAt(at, rotation);
  const put = (w, h, d, color, lx, ly, lz, turn = {}) =>
    parts.box(w, h, d, color, { ...local(lx, lz), y: y + ly, ry: rotation, ...turn });
  // Four poles, and the tarp sloping from the front down to the back.
  for (const [lx, lz, top] of [
    [-1.9, 1.15, 2.5],
    [1.9, 1.15, 2.5],
    [-1.9, -1.15, 1.95],
    [1.9, -1.15, 1.95],
  ])
    put(0.08, top, 0.08, PALE_WOOD, lx, top / 2, lz);
  put(4.3, 0.05, 2.9, '#4f7f9a', 0, 2.24, 0, { rx: -Math.atan2(0.55, 2.3) });
  put(4.3, 0.1, 0.05, '#3f6b84', 0, 2.49, 1.36, { rx: -Math.atan2(0.55, 2.3) });
  // The table with its legs, a bench, the stove with the kettle on it and a few mugs.
  put(2.1, 0.07, 0.8, WOOD, 0, 0.8, -0.5);
  for (const sx of [-0.95, 0.95]) for (const sz of [-0.85, -0.15]) put(0.07, 0.8, 0.07, WOOD, sx, 0.4, sz);
  put(1.9, 0.06, 0.3, WOOD, 0, 0.45, 0.35);
  for (const sx of [-0.8, 0.8]) put(0.07, 0.45, 0.25, WOOD, sx, 0.22, 0.35);
  put(0.55, 0.3, 0.45, IRON, 0.55, 0.99, -0.5);
  parts.add(new THREE.CylinderGeometry(0.15, 0.17, 0.24, 8), '#c9ccc8', {
    ...local(0.55, -0.5),
    y: y + 1.26,
  });
  put(0.3, 0.05, 0.07, '#c9ccc8', 0.78, 1.28, -0.5, { rz: -0.4 });
  for (const sx of [-0.7, -0.4, 0]) put(0.09, 0.1, 0.09, sx ? '#d2603a' : '#3d7fb0', sx, 0.88, -0.35);
  // A box of tins and a crate of vegetables under the table.
  put(0.5, 0.3, 0.4, '#a5503c', -0.5, 0.15, -0.55);
  put(0.45, 0.25, 0.4, '#8a6a49', 0.2, 0.13, -0.55);
}

function fire(parts) {
  const { x, z } = camp.fire;
  const y = ground(camp.fire);
  // A ring of stones, four log seats round it, and the charred ends of the fire's own logs.
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    parts.add(new THREE.IcosahedronGeometry(0.3, 0), k % 2 ? STONE : STONE_DARK, {
      x: x + Math.cos(a) * 0.95,
      y: y + 0.1,
      z: z + Math.sin(a) * 0.95,
      sy: 0.7,
      ry: a,
    });
  }
  for (const a of [0.4, 1.55, 2.7]) {
    parts.add(new THREE.CylinderGeometry(0.1, 0.12, 1.3, 6), '#3d2c20', {
      x,
      y: y + 0.18,
      z,
      rz: Math.PI / 2 - 0.15,
      ry: a,
    });
  }
  for (const seat of seats()) {
    parts.add(new THREE.CylinderGeometry(0.27, 0.3, 1.5, 8), '#7b5a3d', {
      x: seat.x,
      y: y + 0.26,
      z: seat.z,
      rz: Math.PI / 2,
      ry: -(seat.angle + Math.PI / 2),
    });
  }
}

/** The four log seats round the fire, and which way each faces (towards the fire). */
function seats() {
  const { x, z } = camp.fire;
  return [0, 1, 2, 3].map(k => {
    const a = 0.5 + (k * Math.PI) / 2;
    return {
      x: x + Math.cos(a) * 1.85,
      z: z + Math.sin(a) * 1.85,
      angle: a,
      // A person on it looks at the fire.
      facing: Math.atan2(-Math.cos(a), -Math.sin(a)),
    };
  });
}

function pump(parts) {
  const at = middle(camp.pump);
  const y = ground(at);
  const rotation = Math.atan2(camp.pump.b.x - camp.pump.a.x, camp.pump.b.z - camp.pump.a.z);
  const local = frameAt(at, rotation);
  const put = (w, h, d, color, lx, ly, lz, turn = {}) =>
    parts.box(w, h, d, color, { ...local(lx, lz), y: y + ly, ry: rotation, ...turn });
  put(0.16, 1.1, 0.16, '#4f6b5a', 0, 0.55, 0.3);
  put(0.3, 0.14, 0.2, '#4f6b5a', 0, 1.1, 0.3);
  put(0.07, 0.07, 0.3, '#4f6b5a', 0, 1.0, 0.5);
  put(0.07, 0.07, 0.55, IRON, 0, 1.2, 0.05, { rx: 0.25 });
  // The trough, a hollow of timber with water in it.
  put(0.5, 0.4, 1.5, WOOD, 0, 0.2, -0.45);
  put(0.38, 0.06, 1.38, '#5a9bc0', 0, 0.38, -0.45);
}

function washing(parts) {
  const { a, b } = camp.line;
  const [ya, yb] = [ground(a), ground(b)];
  for (const [p, y] of [
    [a, ya],
    [b, yb],
  ])
    parts.box(0.1, 2.2, 0.1, PALE_WOOD, { x: p.x, y: y + 1.1, z: p.z });
  const top = (t, drop = 0) => ({
    x: a.x + (b.x - a.x) * t,
    y: ya + 2.1 + (yb - ya) * t - drop * 4 * t * (1 - t),
    z: a.z + (b.z - a.z) * t,
  });
  for (let k = 0; k < 6; k++) parts.beam(top(k / 6, 0.2), top((k + 1) / 6, 0.2), 0.02, '#ece6d2');
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  [
    [0.18, '#d2603a', 0.55],
    [0.38, '#f0ece0', 0.4],
    [0.58, '#3d7fb0', 0.6],
    [0.8, '#d8b43a', 0.45],
  ].forEach(([t, color, hang]) => {
    const p = top(t, 0.2);
    parts.box(0.5, hang, 0.03, color, { x: p.x, y: p.y - hang / 2, z: p.z, ry: yaw + Math.PI / 2 });
  });
}

/** A rack of coiled climbing ropes, and two bicycles leaning against a tent beside it. */
function rack(parts) {
  const { rotation } = camp.rack;
  const y = ground(camp.rack);
  const local = frameAt(camp.rack, rotation);
  const put = (w, h, d, color, lx, ly, lz, turn = {}) =>
    parts.box(w, h, d, color, { ...local(lx, lz), y: y + ly, ry: rotation, ...turn });
  for (const sx of [-0.55, 0.55]) put(0.09, 1.5, 0.09, WOOD, sx, 0.75, 0);
  put(1.3, 0.09, 0.09, WOOD, 0, 1.45, 0);
  [
    ['#d2492f', -0.35],
    ['#3d7fb0', 0],
    ['#d8b43a', 0.35],
  ].forEach(([color, lx]) => {
    for (let k = 0; k < 3; k++) {
      parts.add(new THREE.TorusGeometry(0.2, 0.045, 5, 10), color, {
        ...local(lx, 0.02),
        y: y + 1.15 - k * 0.03,
        ry: rotation + Math.PI / 2,
        sx: 1,
        sy: 1,
      });
    }
  });
  // The bicycles lean on the rack's far side, wheels in the one plane along its length.
  [-1, 1].forEach((side, i) => {
    const base = local(side * 0.35, -0.95 - i * 0.5);
    const lean = 0.18 * side;
    const yaw = rotation + Math.PI / 2;
    const spin = { y: y + 0.34, ry: yaw, rx: lean };
    for (const dx of [-0.55, 0.55]) {
      parts.add(new THREE.TorusGeometry(0.32, 0.03, 4, 10), IRON, {
        ...spin,
        x: base.x + Math.sin(yaw) * dx,
        z: base.z + Math.cos(yaw) * dx,
      });
    }
    const frame = (dx, dy) => ({
      x: base.x + Math.sin(yaw) * dx,
      y: y + dy,
      z: base.z + Math.cos(yaw) * dx,
    });
    const colour = i ? '#d2492f' : '#3d7fb0';
    parts.beam(frame(-0.55, 0.34), frame(-0.1, 0.62), 0.04, colour);
    parts.beam(frame(-0.1, 0.62), frame(0.4, 0.62), 0.04, colour);
    parts.beam(frame(0.4, 0.62), frame(0.55, 0.34), 0.04, colour);
    parts.beam(frame(-0.55, 0.34), frame(-0.1, 0.34), 0.04, colour);
    parts.box(0.22, 0.05, 0.1, IRON, { ...frame(-0.15, 0.7), ry: yaw });
    parts.box(0.1, 0.05, 0.4, IRON, { ...frame(0.45, 0.78), ry: yaw });
  });
}

// --- The post of pictures --------------------------------------------------------------------------

const SKY = '#cfe6f0';
const GRASS = '#8aa86a';
const WATER = '#4a8fb8';
const WHITE = '#f4fafc';

/** The pictures on the boards: boxes as [from, up, to, top, colour] in metres on a board 1.3 long and 0.8 high, 0 at the post's end. */
const PICTURES = {
  lake: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.32, WATER],
    [0.1, 0.27, 0.3, 0.33, WHITE],
    [0.55, 0.19, 0.8, 0.25, WHITE],
    [0.98, 0.27, 1.2, 0.33, WHITE],
    [0.45, 0.3, 0.95, 0.42, '#a5503c'],
    [0.69, 0.42, 0.72, 0.74, '#4a3a2e'],
    [0.72, 0.46, 0.94, 0.72, WHITE],
  ],
  castle: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.12, GRASS],
    [0.5, 0.12, 0.82, 0.55, '#9a948a'],
    [0.5, 0.55, 0.58, 0.63, '#9a948a'],
    [0.62, 0.55, 0.7, 0.63, '#9a948a'],
    [0.74, 0.55, 0.82, 0.63, '#9a948a'],
    [0.6, 0.12, 0.72, 0.28, '#4a3a2e'],
    [0.64, 0.63, 0.67, 0.78, '#5a4a3a'],
    [0.67, 0.68, 0.84, 0.77, '#c8452e'],
  ],
  falls: [
    [0, 0, 1.3, 0.8, SKY],
    [0.1, 0.2, 0.55, 0.8, '#b8a07a'],
    [0.75, 0.2, 1.2, 0.8, '#b8a07a'],
    [0.55, 0.2, 0.75, 0.8, WHITE],
    [0.3, 0, 1, 0.2, WATER],
    [0.45, 0.12, 0.6, 0.18, WHITE],
  ],
  trail: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.2, '#8a6e4a'],
    [0.15, 0.2, 0.22, 0.62, '#5a4030'],
    [0.02, 0.5, 0.4, 0.78, '#4f7a3f'],
    [0.22, 0.5, 0.66, 0.55, '#e8dcb8'],
    [0.62, 0.22, 1.1, 0.4, '#c4352a'],
    [0.74, 0.4, 1.0, 0.5, '#c4352a'],
    [0.68, 0.18, 0.78, 0.28, '#2a2a2a'],
    [0.94, 0.18, 1.04, 0.28, '#2a2a2a'],
  ],
  lookout: [
    [0, 0, 1.3, 0.8, SKY],
    [0.3, 0.2, 1.3, 0.34, '#6f8fa6'],
    [0.6, 0.34, 1.2, 0.46, '#6f8fa6'],
    [0.85, 0.46, 1.1, 0.54, '#6f8fa6'],
    [0, 0, 1.3, 0.2, GRASS],
    [0.15, 0.28, 0.5, 0.32, '#8a5a38'],
    [0.15, 0.32, 0.5, 0.44, '#8a5a38'],
    [0.18, 0.2, 0.22, 0.28, '#5a3a22'],
    [0.42, 0.2, 0.46, 0.28, '#5a3a22'],
  ],
};

/** Where each way leaves the square, as the point on it a little way along. */
function wayPoints() {
  const loop = ROCKTOWN.paths.loop.at(40);
  const crawl = ROCKTOWN.paths.crawl.at(40);
  return {
    lake: loop,
    castle: ROCKTOWN.castle,
    falls: ROCKTOWN.falls,
    trail: crawl,
    lookout: ROCKTOWN.lookout,
  };
}

function* signpost(parts) {
  const { x, z } = camp.sign;
  const y = ground(camp.sign);
  parts.box(0.16, 4.1, 0.16, WOOD, { x, y: y + 2.05, z });
  parts.box(0.26, 0.12, 0.26, '#5a3a22', { x, y: y + 4.15, z });
  parts.box(0.5, 0.2, 0.5, '#9a948a', { x, y: y + 0.1, z });
  const points = wayPoints();
  const bearings = Object.entries(points)
    .map(([kind, p]) => ({ kind, yaw: Math.atan2(p.x - x, p.z - z) }))
    .sort((p, q) => p.yaw - q.yaw);
  for (const [k, { kind, yaw }] of bearings.entries()) {
    // Neighbouring boards go at different heights so they never meet.
    pictureBoard(parts, { x, z }, y + (k % 2 ? 2.0 : 3.05), yaw, PICTURES[kind]);
    yield 'signpost';
  }
}

/**
 * A board with a picture on each face, leaving a post at (x, z) along `yaw` with its middle at
 * `height`: the picture's boxes are [from, up, to, top, colour] on a board 1.3 long and 0.8 high,
 * each `layer` metres further out and in from its edges than the one before, if `layer` is more
 * than a couple of millimetres, so that no two share a face.
 */
export function pictureBoard(parts, { x, z }, height, yaw, picture, layer = 0) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  // The board's own frame: +Z out along the way, +X to the side.
  const at = (lx, ly, lz) => ({ x: x + sin * lz + cos * lx, y: height + ly, z: z + cos * lz - sin * lx });
  parts.box(0.07, 0.9, 1.5, '#d9c397', { ...at(0, 0, 0.95), ry: yaw });
  parts.box(0.09, 0.96, 0.07, '#7a5a3a', { ...at(0, 0, 0.2), ry: yaw });
  parts.box(0.09, 0.96, 0.07, '#7a5a3a', { ...at(0, 0, 1.7), ry: yaw });
  parts.box(0.09, 0.06, 1.5, '#7a5a3a', { ...at(0, 0.46, 0.95), ry: yaw });
  parts.box(0.09, 0.06, 1.5, '#7a5a3a', { ...at(0, -0.46, 0.95), ry: yaw });
  for (const side of [-1, 1]) {
    for (const [n, [from0, up0, to0, top0, color]] of picture.entries()) {
      // Each box a little smaller than the one before, so that no two have an edge in the same plane.
      const [from, up, to, top] = [from0 + n * layer, up0 + n * layer, to0 - n * layer, top0 - n * layer];
      // The picture is the right way round from either face.
      const [z0, z1] = side > 0 ? [from, to] : [1.3 - to, 1.3 - from];
      parts.box(0.03, top - up, to - from, color, {
        ...at(side * (0.06 + n * layer), -0.4 + (up + top) / 2, 0.3 + (z0 + z1) / 2),
        ry: yaw,
      });
    }
  }
}

// --- People -----------------------------------------------------------------------------------------

/** The parts of a person, each round its own joint: legs from the hip, arms from the shoulder, the head from the neck. */
export function personGeometries({ jacket, trousers, hat }) {
  const skin = '#dcae86';
  const one = build => build(new PartsBuilder({ bevel: BEVEL })).geometry();
  return {
    torso: one(p => p.box(0.5, 0.64, 0.3, jacket, { y: 0.34 }).box(0.4, 0.42, 0.14, '#7d5a3c', { y: 0.38, z: -0.2 })),
    head: one(p => p.box(0.3, 0.3, 0.3, skin, { y: 0.17 }).box(0.36, 0.14, 0.36, hat, { y: 0.37 })),
    legL: one(p => p.box(0.21, 0.84, 0.23, trousers, { y: -0.4 }).box(0.22, 0.1, 0.3, '#3a2e26', { y: -0.8, z: 0.04 })),
    legR: one(p => p.box(0.21, 0.84, 0.23, trousers, { y: -0.4 }).box(0.22, 0.1, 0.3, '#3a2e26', { y: -0.8, z: 0.04 })),
    armL: one(p => p.box(0.14, 0.58, 0.14, jacket, { y: -0.27 }).box(0.12, 0.12, 0.12, skin, { y: -0.6 })),
    armR: one(p => p.box(0.14, 0.58, 0.14, jacket, { y: -0.27 }).box(0.12, 0.12, 0.12, skin, { y: -0.6 })),
  };
}

export const LIMBS = ['torso', 'head', 'legL', 'legR', 'armL', 'armR'];
/** Where each limb's joint is, in a person's own frame: the hip is 0.84 m up. */
export const JOINTS = {
  torso: [0, 0.84, 0],
  head: [0, 1.58, 0],
  legL: [-0.13, 0.84, 0],
  legR: [0.13, 0.84, 0],
  armL: [-0.36, 1.5, 0],
  armR: [0.36, 1.5, 0],
};

// --- The camp ---------------------------------------------------------------------------------------

/** A small box-built lamp or window: centred on its own middle, to be put where it goes. */
const glowing = (w, h, d, color) => new PartsBuilder().box(w, h, d, color).geometry();

/** Builds it all at once (see rockCampSlices). */
export const buildRockCamp = (group, obstacles) => runToEnd(rockCampSlices(group, obstacles));

/** Builds the camp, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* rockCampSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: BEVEL });
  for (const tent of camp.tents) {
    const colors = [tent.color, new THREE.Color(tent.color).multiplyScalar(0.88).getStyle(), tent.color];
    addTent(parts, tent.x, tent.z, tent.rotation, colors);
  }
  yield 'tents';
  kitchen(parts);
  yield 'kitchen';
  fire(parts);
  yield 'fire';
  pump(parts);
  yield 'pump';
  washing(parts);
  yield 'washing';
  rack(parts);
  yield 'rack';
  yield* signpost(parts);

  const { x: fx, z: fz } = camp.fire;
  const fy = ground(camp.fire);

  // What is solid: the tents, the fire with its seats, the kitchen, the pump, the rack, the washing line and the post.
  for (const tent of camp.tents) obstacles.push({ x: tent.x, z: tent.z, radius: tent.radius });
  obstacles.push({ x: fx, z: fz, radius: camp.fire.radius });
  for (const { a, b, radius } of [camp.kitchen, camp.pump, camp.line]) {
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius });
  }
  obstacles.push({ x: camp.rack.x, z: camp.rack.z, radius: camp.rack.radius });
  obstacles.push({ x: camp.sign.x, z: camp.sign.z, radius: camp.sign.radius });
  yield 'obstacles';

  // --- The people and the stack of firewood: one mesh. -------------------------------------------------
  const crowd = [
    { kind: 'cook', scale: 1, who: personGeometries({ jacket: '#d2492f', trousers: '#38465a', hat: '#f0c030' }) },
    { kind: 'sorter', scale: 1, who: personGeometries({ jacket: '#3f8f5a', trousers: '#5a4a3a', hat: '#e8e4d8' }) },
    { kind: 'child', scale: 0.62, who: personGeometries({ jacket: '#e4a53a', trousers: '#3d5f8a', hat: '#c8452e' }) },
  ];
  // Split logs stacked in a low heap: three layers, each a log shorter than the last.
  const wood = new PartsBuilder({ bevel: 0.02 });
  [4, 3, 2].forEach((count, layer) => {
    for (let k = 0; k < count; k++) {
      wood.box(0.2, 0.2, 1.1, k % 2 ? '#a77a4a' : '#8a6540', {
        x: (k - (count - 1) / 2) * 0.23,
        y: 0.12 + layer * 0.2,
      });
    }
  });
  yield 'wood';
  const bounds = { x: camp.fire.x, y: ground(camp.fire) + 1, z: camp.fire.z, radius: 40 };
  // Everything that stands still at the camp is a part of the same mesh as the people, which never moves.
  const folk = createRig(
    [...crowd.flatMap(person => LIMBS.map(limb => person.who[limb])), wood.geometry(), parts.geometry()],
    {
      reach: bounds,
      receiveShadow: true,
    },
  );
  const stackPart = crowd.length * LIMBS.length;
  crowd.forEach((person, i) => (person.first = i * LIMBS.length));
  group.add(folk.mesh);
  yield 'folk';

  const kitchenAt = middle(camp.kitchen);
  const seatsNow = seats();
  // Where each person stands at work (the cook at the stove, the sorter at the rack, the child on a log) and which seat they take.
  const spots = {
    cook: {
      home: frameAt(kitchenAt, camp.kitchen.rotation)(0.55, 0.15),
      face: camp.kitchen.rotation + Math.PI,
      seat: 1,
    },
    sorter: { home: frameAt(camp.rack, camp.rack.rotation)(0.2, 1.0), face: camp.rack.rotation + Math.PI, seat: 2 },
    child: { home: seatsNow[0], face: seatsNow[0].facing, seat: 0 },
  };
  /** How far the people have gone from their work to sit round the fire: 0 at work, 1 sitting. */
  let gathered = 0;
  const personMatrix = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);

  function moveFolk(time) {
    for (const person of crowd) {
      const spot = spots[person.kind];
      const seat = seatsNow[spot.seat];
      const walk = smoothstep(gathered, 0, 0.8);
      const sat = person.kind === 'child' ? 1 : smoothstep(gathered, 0.8, 1);
      const [x, z] = [spot.home.x + (seat.x - spot.home.x) * walk, spot.home.z + (seat.z - spot.home.z) * walk];
      const walking = person.kind !== 'child' && walk > 0.001 && walk < 0.999;
      const facing =
        sat > 0.5 ? seat.facing : walk > 0.001 ? Math.atan2(seat.x - spot.home.x, seat.z - spot.home.z) : spot.face;
      const bob = walking ? Math.abs(Math.sin(time * 6)) * 0.04 * person.scale : 0;
      // Sitting on a log, the hips are about half a metre up instead of 0.84.
      const y = ground({ x, z }) + bob - sat * 0.36 * person.scale;
      personMatrix.compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(up, facing),
        new THREE.Vector3(person.scale, person.scale, person.scale),
      );
      const swing = walking ? Math.sin(time * 6) * 0.6 : 0;
      const work = 1 - sat;
      const sit = sat * 1.45;
      const stoop = person.kind === 'sorter' ? (0.3 + Math.sin(time * 0.5) * 0.18) * work : 0;
      const stir = person.kind === 'cook' ? (0.9 + Math.sin(time * 1.8) * 0.28) * work : 0;
      const kick = person.kind === 'child' ? Math.sin(time * 2.2) * 0.2 : 0;
      const turns = {
        torso: { rx: stoop },
        head: { rx: stoop * 0.5, ry: Math.sin(time * 0.4 + person.first) * 0.25 },
        legL: { rx: -sit + swing + kick },
        legR: { rx: -sit - swing - kick },
        armL: { rx: -swing - sit * 0.35 - (person.kind === 'sorter' ? 0.9 + Math.sin(time * 1.2) * 0.3 : 0) * work },
        armR: {
          rx: swing - sit * 0.35 - (person.kind === 'sorter' ? 0.9 + Math.sin(time * 1.2 + 1) * 0.3 : stir) * work,
        },
      };
      LIMBS.forEach((limb, k) => {
        const [jx, jy, jz] = JOINTS[limb];
        folk.set(person.first + k, pose({ x: jx, y: jy, z: jz, ...turns[limb] }), personMatrix);
      });
    }
  }

  // --- The lights and the flames: one mesh of its own, lit whatever the day. -----------------------------
  const lampAt = frameAt(kitchenAt, camp.kitchen.rotation)(0, -0.1);
  const lampSpot = { x: lampAt.x, y: ground(kitchenAt) + 2.05, z: lampAt.z };
  const windowSpots = camp.tents.map(tent => ({
    x: tent.x + Math.sin(tent.rotation) * 2.18,
    y: ground(tent) + 0.9,
    z: tent.z + Math.cos(tent.rotation) * 2.18,
    ry: tent.rotation,
  }));
  const flameGeometries = ['#ff9a3a', '#ffb14a', '#ffe08a'].map((color, i) =>
    new PartsBuilder()
      .add(new THREE.ConeGeometry(0.52 - i * 0.1, 1.3 + i * 0.35, 6), color, { y: (1.3 + i * 0.35) / 2 })
      .geometry(),
  );
  const lightParts = createRig(
    [
      glowing(0.26, 0.34, 0.26, '#ffd68a'),
      ...windowSpots.map(() => glowing(1.0, 1.0, 0.04, '#ffcf7a')),
      ...flameGeometries,
    ],
    { material: new THREE.MeshBasicMaterial({ vertexColors: true }), castShadow: false, reach: bounds },
  );
  group.add(lightParts.mesh);
  yield 'lights';
  const flameFirst = 1 + windowSpots.length;

  // A soft glow on the ground round the fire, which is only there at night.
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 64;
  const ctx = glowCanvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 180, 90, 0.9)');
  gradient.addColorStop(0.45, 'rgba(255, 150, 70, 0.3)');
  gradient.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const glowMaterial = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(glowCanvas),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), glowMaterial);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(fx, fy + 0.1, fz);
  glow.visible = false;
  group.add(glow);
  addHearths(group, [{ at: [fx, fy + 1.3, fz], bright: 1 }]);
  yield 'glow';

  // Smoke: a thin thread while the fire is low, and a thicker column when it is fed.
  const thin = createSmoke(group, new THREE.Vector3(fx, fy + 1.4, fz), { count: 4, rate: 0.07, rise: 7, size: 0.3 });
  const thick = createSmoke(group, new THREE.Vector3(fx, fy + 1.8, fz), { count: 8, rate: 0.12, rise: 11, size: 0.55 });
  thick.puffs.visible = false;

  const show = (rig, part, spot, on) => {
    const k = on ? 1 : 0;
    rig.set(part, pose({ x: spot.x, y: spot.y, z: spot.z, ry: spot.ry ?? 0, sx: k, sy: k, sz: k }));
  };
  let blaze = 0;
  let lit = 0;
  let stacked = 0;
  let fed = false;
  let time = 0;

  function burn(dt, night) {
    blaze = damp(blaze, fed ? 1 : 0, 0.6, dt);
    lit = damp(lit, night > 0.35 ? 1 : 0, 1.2, dt);
    show(lightParts, 0, lampSpot, lit > 0.2);
    windowSpots.forEach((spot, i) => show(lightParts, 1 + i, spot, fed && lit > 0.2));
    const size = 0.7 + blaze * 0.45;
    flameGeometries.forEach((_, i) => {
      lightParts.set(
        flameFirst + i,
        pose({
          x: fx + (i - 1) * 0.3 * size,
          y: fy + 0.12,
          z: fz + (1 - i) * 0.18 * size,
          sx: size * (1 + Math.cos(time * 7 + i) * 0.1),
          sy: size * (1 + Math.sin(time * (8 + i * 2) + i) * 0.14),
          sz: size,
        }),
      );
    });
    glow.visible = lit > 0.05;
    glowMaterial.opacity = lit * (0.7 + blaze * 0.5) * (0.92 + Math.sin(time * 8) * 0.08);
    glow.scale.setScalar(0.85 + blaze * 0.45);
  }

  function stackLogs(dt) {
    stacked = damp(stacked, fed ? 1 : 0, 2.5, dt);
    const k = smoothstep(stacked, 0, 1);
    const a = seatsNow[3].angle;
    folk.set(
      stackPart,
      pose({
        x: fx + Math.cos(a) * 2.4,
        y: fy,
        z: fz + Math.sin(a) * 2.4,
        ry: -(a + Math.PI / 2),
        sx: k,
        sy: k,
        sz: k,
      }),
    );
  }

  const settle = () => {
    burn(1, 0);
    stackLogs(1);
    moveFolk(0);
    folk.settle();
    lightParts.settle();
  };
  settle();
  // The puffs of smoke are put where they start, for the camp's reach to be measured from.
  thin.update(0);
  thick.update(0);

  return {
    /** Moves the people and the fire on: `isFed` is whether the firewood has been brought, `night` how dark it is. */
    update(dt, night, isFed = false) {
      time += dt;
      fed = isFed;
      gathered = clamp(gathered + (fed ? dt / 14 : -dt / 14), 0, 1);
      stackLogs(dt);
      moveFolk(time);
      folk.flush();
      burn(dt, night);
      lightParts.flush();
      thin.update(time);
      thick.puffs.visible = blaze > 0.3;
      if (thick.puffs.visible) thick.update(time);
    },
    getState: () => ({ fed, gathered, blaze, lit }),
  };
}
