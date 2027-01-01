// The climbers' camp on the rock town's square: four ridge tents round the rim, a kitchen under a
// tarp with a table and a kettle, a fire ring with log seats, a pump and trough, a washing line, a
// rack of coiled ropes with two bicycles, and where the ways part a post with a picture for each way
// (the lake, the castle, the falls, the hard trail and the lookout): all of them made in Blender. A cook at the kettle, someone
// sorting rope and a child on a log move a little. The fire burns low with a thin smoke until a trailer
// of firewood is brought (see TRAILERS in layout.js): then the logs are stacked beside it, it burns
// up brightly with more smoke, the people sit down round it and the tents are lit after dark.
// The camp is drawn in four calls: the standing things, the people with the logs, the lights and the flames, and the smoke.
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { campfireFlames } from '../flames.js';
import { ROCKCAMP, ROCKTOWN } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { addHearths } from '../hearths.js';
import { addFireRing, addLogSeat, addTent } from './campkit.js';
import { building } from './homes.js';
import { createRig, pose } from './rig.js';
import { lying, moved, setDown, standing, stretched } from './setdown.js';

const { camp } = ROCKCAMP;
const BEVEL = 0.04;

/** Where something of the camp stands: its ground, and the turn of its own frame. */
const ground = ({ x, z }) => terrainHeight(x, z);
const middle = ({ a, b }) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });

/** A frame turned `rotation` about the vertical at (x, z): the world point of a point (lx, lz) in it. */
const frameAt = (at, rotation) => {
  const [sin, cos] = [Math.sin(rotation), Math.cos(rotation)];
  return (lx, lz) => ({ x: at.x + lx * cos + lz * sin, z: at.z - lx * sin + lz * cos });
};

// --- The kitchen, the fire, the pump, the washing and the ropes ------------------------------------

/** How high over the ground the lantern hangs under the tarp. */
const LANTERN = 1.77;

function kitchen(parts) {
  const at = middle(camp.kitchen);
  building('tarpkitchen').add(parts, { ...at, y: ground(at), ry: camp.kitchen.rotation });
}

function* fire(parts) {
  const { x, z } = camp.fire;
  // A ring of stones, four log seats round it, and the charred ends of the fire's own logs.
  yield* addFireRing(parts, x, z, { radius: 0.95, size: 0.52, logs: 1.3 });
  for (const seat of seats()) addLogSeat(parts, seat.x, seat.z, seat.angle + Math.PI / 2, 1.5, 0.29);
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

/** The pump, its spout over the trough before it. */
function pump(parts) {
  const at = middle(camp.pump);
  const rotation = Math.atan2(camp.pump.b.x - camp.pump.a.x, camp.pump.b.z - camp.pump.a.z) + Math.PI / 2;
  const local = frameAt(at, rotation);
  building('handpump').add(parts, { ...local(0, -0.3), y: ground(at), ry: rotation });
  const trough = standing({ ...local(0, 0.24), y: ground(at), ry: rotation });
  setDown(parts, building('stonetrough'), trough.multiply(stretched(0.86)));
}

/** How long the modelled washing line is between its posts, and how far these stand outside the two points it is given. */
const [LINE, OUTSIDE] = [5, 0.15];

function washing(parts) {
  const { a, b } = camp.line;
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const at = middle(camp.line);
  const frame = standing({ ...at, y: ground(at), ry: Math.atan2(-dz, dx) });
  const long = (Math.hypot(dx, dz) + 2 * OUTSIDE) / LINE;
  setDown(parts, building('washline'), frame.multiply(stretched(long, 1, 1)));
}

/** The two bicycles: how far behind the rack their wheels stand, how far they lean to it, which way they face and their paint. */
const BICYCLES = [
  { back: 0.74, along: 0.1, lean: 0.3, turn: 1, paint: '#3f78a6' },
  { back: 1.02, along: -0.14, lean: 0.27, turn: -1, paint: '#b9452f' },
];

/** How far a bicycle's wheels stand before and behind its middle. */
const WHEELS = 0.54;

/** A rack of coiled climbing ropes, and two bicycles leaning against the back of it. */
function rack(parts) {
  const { rotation } = camp.rack;
  const y = ground(camp.rack);
  const local = frameAt(camp.rack, rotation);
  building('roperack').add(parts, { ...local(0, 0), y, ry: rotation });
  for (const { back, along, lean, turn, paint } of BICYCLES) {
    const at = local(along, -back);
    const stands = lying(at.x, at.z, rotation + (turn * Math.PI) / 2, { halfZ: WHEELS });
    setDown(parts, building('bicycle'), stands.multiply(new THREE.Matrix4().makeRotationZ(turn * lean)), null, {
      frame: paint,
    });
  }
}

// --- The post of pictures --------------------------------------------------------------------------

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
  const made = building('picturepost');
  setDown(parts, made, standing({ x, y, z }), ['post']);
  const points = wayPoints();
  const bearings = Object.entries(points)
    .map(([kind, p]) => ({ kind, yaw: Math.atan2(p.x - x, p.z - z) }))
    .sort((p, q) => p.yaw - q.yaw);
  for (const [k, { kind, yaw }] of bearings.entries()) {
    // Neighbouring boards go at different heights so they never meet.
    const name = `board.${kind}`;
    const at = standing({ x, y: y + (k % 2 ? 2.0 : 3.05), z, ry: yaw });
    // It stands beside the post in its file, and turns about the end that is let into it.
    const hinge = made.hinge(name);
    setDown(parts, made, at.multiply(moved(-hinge.x, -hinge.y, -hinge.z)), [name]);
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
    // The walls and the ends are of a paler canvas than the roof.
    const pale = new THREE.Color(tent.color).lerp(new THREE.Color('#ead9b4'), 0.5);
    const colors = [tent.color, new THREE.Color(tent.color).multiplyScalar(0.92).getStyle(), pale.getStyle()];
    yield 'signpost';
    yield* addTent(parts, tent.x, tent.z, tent.rotation, colors);
  }
  yield 'tents';
  kitchen(parts);
  yield 'kitchen';
  yield* fire(parts);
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
  // What stands still is lit softly, by normals of its own, and is a mesh apart from the people, who move.
  group.add(parts.mesh());
  const folk = createRig([...crowd.flatMap(person => LIMBS.map(limb => person.who[limb])), wood.geometry()], {
    reach: bounds,
    receiveShadow: true,
  });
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
  const lampSpot = { x: lampAt.x, y: ground(kitchenAt) + LANTERN, z: lampAt.z };
  const windowSpots = camp.tents.map(tent => ({
    x: tent.x + Math.sin(tent.rotation) * -1.6,
    y: ground(tent) + 0.95,
    z: tent.z + Math.cos(tent.rotation) * -1.6,
    ry: tent.rotation,
  }));
  const lightParts = createRig(
    [glowing(0.26, 0.34, 0.26, '#ffd68a'), ...windowSpots.map(() => glowing(1.2, 1.1, 0.04, '#ffcf7a'))],
    { material: new THREE.MeshBasicMaterial({ vertexColors: true }), castShadow: false, reach: bounds },
  );
  group.add(lightParts.mesh);
  yield 'lights';
  const flames = campfireFlames(fx, fy + 0.12, fz);
  group.add(flames.mesh);

  // What the fire lights up round it after dark.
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
    flames.update(time, size);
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
