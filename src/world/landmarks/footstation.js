// The foothills' station: a low platform with a timber canopy, the station house with its clock, a
// bench, lamps that light at night, a water crane and a small water tower beside the line, a signal
// that drops when the train may go and a few people on the platform who turn their heads to the
// train as it comes. The train itself is built here too, as a landmark that runs the whole loop.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS } from '../layout.js';
import { footRailLevel, terrainHeight } from '../terrain.js';
import { PartsBuilder, hipRoof } from '../build.js';
import { POSES, lookFrom } from '../people.js';
import { createPosedMesh } from '../posed.js';
import { createSteamTrain } from '../../vehicles/steamtrain.js';
import { STANDING, createCrowd, turnsOf } from './crowd.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { litAtNight } from './house.js';
import { tracksideOf } from './railway.js';

const { railway, station, stationHouse } = FOOTHILLS;
const trackside = tracksideOf(railway, footRailLevel);
const SIDE = station.side;
const PLATFORM = { from: station.from, to: station.to, near: 1.75, width: 2.5, top: 0.76 };

const WALL = '#e0d3b0';
const UPPER = '#d6bf93';
const TIMBER = '#7a5a3e';
const ROOF = '#7b3f2f';
const GREEN = '#3d6b4e';

const cylinder = (parts, radiusTop, radiusBottom, height, color, transform, segments = 8) =>
  parts.add(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), color, transform);

/** A point on the platform: `s` along the line and `offset` out from its middle on the platform's side. */
function onPlatform(s, offset, up = 0) {
  const p = trackside(s, SIDE * offset);
  return { x: p.x, y: footRailLevel(s) + PLATFORM.top + up, z: p.z, ry: p.ry };
}

function platform(parts, obstacles) {
  const { from, to, near, width, top } = PLATFORM;
  const middle = near + width / 2;
  for (let s = from; s < to; s += 2) {
    const [a, b] = [trackside(s, SIDE * middle, top / 2), trackside(Math.min(s + 2.05, to), SIDE * middle, top / 2)];
    parts.beam(a, b, width, '#b7b2a6', top);
    parts.beam(
      trackside(s, SIDE * (near + 0.2), top + 0.01),
      trackside(Math.min(s + 2.05, to), SIDE * (near + 0.2), top + 0.01),
      0.25,
      '#f1ede2',
      0.03,
    );
  }
  // A ramp at each end.
  for (const [end, way] of [
    [from, -1],
    [to, 1],
  ]) {
    const [low, high] = [trackside(end + way * 3, SIDE * middle, 0.1), trackside(end, SIDE * middle, top - 0.1)];
    parts.beam(low, high, width, '#b7b2a6', 0.2);
  }
  const [a, b] = [trackside(from - 3, SIDE * middle), trackside(to + 3, SIDE * middle)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: width / 2 });
}

function canopy(parts) {
  const [from, to] = [PLATFORM.from + 16, PLATFORM.from + 54];
  const back = PLATFORM.near + PLATFORM.width - 0.3;
  for (let k = 0; k <= 6; k++) {
    const s = from + (k * (to - from)) / 6;
    const post = onPlatform(s, back, 0);
    parts.box(0.22, 3.9, 0.22, TIMBER, { ...post, y: post.y + 1.95 });
    const strut = onPlatform(s, back - 0.4, 3.4);
    parts.box(0.9, 0.12, 0.12, TIMBER, { ...strut, rz: SIDE * 0.7 });
  }
  const roof = onPlatform((from + to) / 2, back - 1.4, 3.8);
  parts.box(3.2, 0.14, to - from + 1.2, '#5d4a3e', { ...roof, rz: -SIDE * 0.2 });
  parts.box(0.12, 0.3, to - from + 1.2, '#e3dccb', {
    ...onPlatform((from + to) / 2, back - 2.95, 3.55),
    rz: -SIDE * 0.2,
  });
  parts.box(0.2, 0.3, to - from + 1.2, '#5d4a3e', { ...onPlatform((from + to) / 2, back + 0.1, 4.0) });
}

function benches(parts) {
  for (const s of [PLATFORM.from + 34, PLATFORM.to - 12]) {
    const seat = onPlatform(s, PLATFORM.near + PLATFORM.width - 0.7, 0.5);
    parts.box(0.5, 0.08, 2.0, '#8a6446', seat);
    parts.box(0.08, 0.5, 2.0, '#8a6446', onPlatform(s, PLATFORM.near + PLATFORM.width - 0.5, 0.8));
    for (const z of [-0.8, 0.8]) {
      const leg = trackside(s + z, SIDE * (PLATFORM.near + PLATFORM.width - 0.7));
      parts.box(0.4, 0.5, 0.08, '#3a3b3a', { x: leg.x, y: seat.y - 0.27, z: leg.z, ry: leg.ry });
    }
  }
}

/** The platform's lamps on their posts. */
function lamps(parts) {
  for (const s of [PLATFORM.from + 8, PLATFORM.from + 64, PLATFORM.to - 6]) {
    const post = onPlatform(s, PLATFORM.near + PLATFORM.width - 0.35, 0);
    cylinder(parts, 0.07, 0.09, 3.6, '#4f5a55', { ...post, y: post.y + 1.8 }, 6);
    parts.box(0.5, 0.12, 0.5, '#4f5a55', { ...post, y: post.y + 3.65 });
    parts.add(litAtNight(new THREE.BoxGeometry(0.34, 0.3, 0.34), 1), '#cfc9b4', { ...post, y: post.y + 3.45 });
  }
}

/** Where the station house's windows stand: x, the height of the sill, z, and the way each faces in quarter turns from the front. */
const WINDOWS = [
  ...[-3.35, 3.35].flatMap(x => [
    [x, 1.35, 3, 0],
    [x, 4.2, 3, 0, 'flowers'],
  ]),
  [-0.75, 4.2, 3.35, 0],
  [0.75, 4.2, 3.35, 0],
  ...[-1.4, 1.4].flatMap(z =>
    [-1, 1].flatMap(side => [
      [side * 4.7, 1.35, z, side],
      [side * 4.7, 4.2, z, side],
    ]),
  ),
  ...[-3.1, 0].map(x => [x, 1.35, -3, 2]),
  ...[-3.1, 0, 3.1].map(x => [x, 4.2, -3, 2]),
];

/** The station house from its model (models/stationhouse.py), or the plainer one below where that can't be had. */
function stationHouseParts(parts, obstacles) {
  const model = building('stationhouse');
  const ground = terrainHeight(stationHouse.x, stationHouse.z);
  const { at, local, rotation } = framer(stationHouse, ground);
  if (!model) plainStationHouse(parts, at);
  else {
    model.add(parts, at(0, 0, 0), ['house']);
    for (const [i, [x, y, z, quarters, box]] of WINDOWS.entries()) {
      // One in three stays dark at night.
      const names = [i % 3 === 1 ? 'window.b' : 'window', ...(box ? [box] : [])];
      model.add(parts, at(x, y, z, { ry: rotation + (quarters * Math.PI) / 2 }), names);
    }
  }
  parts.box(2.0, 0.04, 8, '#d2c6a4', at(0, 0.03, 8.05)); // the path to the line
  obstacles.push({
    ...local(0, 0),
    halfX: HOUSE.width / 2 + 0.2,
    halfZ: HOUSE.depth / 2 + 0.2,
    rotation,
    radius: 0,
  });
  // The posts of the awning, and the steps under it.
  if (model) obstacles.push({ ...local(0, 4.05), halfX: 3.65, halfZ: 1.05, rotation, radius: 0 });
}

const HOUSE = { width: 9.4, depth: 6 };

function plainStationHouse(parts, at) {
  const { width, depth } = HOUSE;
  const pane = (w, h, d, place) => parts.add(litAtNight(new THREE.BoxGeometry(w, h, d), 0.8, 1), '#4a6272', place);
  parts.box(width + 0.4, 0.5, depth + 0.4, '#8f8a7e', at(0, 0.25, 0));
  parts.box(width, 3.0, depth, WALL, at(0, 2.0, 0));
  parts.box(width, 2.8, depth, UPPER, at(0, 4.9, 0));
  parts.box(width + 0.2, 0.25, depth + 0.2, '#8a5a3c', at(0, 3.62, 0));
  parts.add(hipRoof(width + 1.3, depth + 1.4, 5.5, width - 3.4, 0, 8.7), ROOF, at(0, 0, 0));
  for (const x of [-2.2, 2.2]) {
    parts.box(0.8, 1.9, 0.8, '#8a4a3a', at(x, 8.0, 0.3));
    parts.box(1.0, 0.15, 1.0, '#6b6761', at(x, 9.0, 0.3));
  }
  // The front faces the line: a door under a little porch, windows with shutters, flower boxes
  // under the upper ones and a clock with no numerals over the door.
  const front = depth / 2 + 0.05;
  parts.box(1.5, 2.4, 0.14, '#5b3b28', at(0, 1.7, front));
  parts.box(1.9, 0.2, 0.2, '#e8e0c8', at(0, 3.0, front + 0.05));
  parts.box(2.8, 0.14, 1.3, '#5d4a3e', at(0, 3.3, front + 0.6));
  for (const x of [-1.3, 1.3]) parts.box(0.14, 2.8, 0.14, TIMBER, at(x, 1.9, front + 1.15));
  for (const [x, y, w, h] of [
    [-3.4, 2.0, 1.0, 1.4],
    [-1.9, 2.0, 1.0, 1.4],
    [1.9, 2.0, 1.0, 1.4],
    [3.4, 2.0, 1.0, 1.4],
    [-3.0, 4.8, 1.0, 1.3],
    [3.0, 4.8, 1.0, 1.3],
  ]) {
    pane(w, h, 0.1, at(x, y, front));
    parts.box(w + 0.3, 0.1, 0.25, '#e8e0c8', at(x, y - h / 2 - 0.05, front + 0.08));
    for (const side of [-1, 1]) parts.box(0.35, h, 0.08, GREEN, at(x + side * (w / 2 + 0.2), y, front + 0.04));
  }
  for (const x of [-3.0, 3.0]) {
    parts.box(1.3, 0.3, 0.4, '#6b4a30', at(x, 3.95, front + 0.3));
    for (const [k, color] of ['#c8452f', '#e0b83a', '#d77aa0', '#c8452f', '#e0b83a'].entries()) {
      parts.box(0.2, 0.22, 0.2, color, at(x - 0.5 + k * 0.25, 4.2, front + 0.3));
    }
  }
  cylinder(parts, 0.72, 0.72, 0.1, '#3a2c22', at(0, 5.0, front + 0.02, { rx: Math.PI / 2 }), 16);
  cylinder(parts, 0.62, 0.62, 0.14, '#f4f0e2', at(0, 5.0, front + 0.04, { rx: Math.PI / 2 }), 16);
  parts.box(0.07, 0.42, 0.05, '#26282a', at(-0.12, 5.12, front + 0.14, { rz: 0.5 }));
  parts.box(0.05, 0.55, 0.05, '#26282a', at(0.18, 5.12, front + 0.14, { rz: -1.0 }));
  // Windows in the sides, and the door at the back.
  for (const side of [-1, 1]) {
    for (const [z, y] of [
      [-1.5, 2.0],
      [1.5, 2.0],
      [-1.5, 4.8],
      [1.5, 4.8],
    ]) {
      pane(0.1, 1.2, 0.9, at(side * (width / 2 + 0.05), y, z));
    }
  }
  parts.box(1.2, 2.2, 0.14, '#5b3b28', at(2.6, 1.6, -depth / 2 - 0.05));
}

/** The water crane at the engine's stopping place, a small water tower beyond the platform and the pipe between. */
function water(parts, obstacles) {
  const crane = trackside(STOP_FILLER, 2.45);
  const base = terrainHeight(crane.x, crane.z);
  cylinder(parts, 0.13, 0.16, 4.2, '#3a3b3a', { x: crane.x, y: base + 2.1, z: crane.z }, 8);
  const arm = trackside(STOP_FILLER, 1.75);
  parts.box(1.5, 0.14, 0.14, '#3a3b3a', { x: arm.x, y: base + 4.1, z: arm.z, ry: arm.ry });
  const spout = trackside(STOP_FILLER, 1.1);
  parts.box(0.14, 1.0, 0.14, '#3a3b3a', { x: spout.x, y: base + 3.6, z: spout.z, ry: spout.ry });
  obstacles.push({ x: crane.x, z: crane.z, radius: 0.3 });

  const tower = trackside(PLATFORM.to + 4, 4.9);
  const ground = terrainHeight(tower.x, tower.z);
  for (const [dx, dz] of [
    [-0.9, -0.9],
    [-0.9, 0.9],
    [0.9, -0.9],
    [0.9, 0.9],
  ]) {
    const leg = trackside(PLATFORM.to + 4 + dz, 4.9 + dx);
    parts.box(0.26, 3.4, 0.26, '#5e5348', { x: leg.x, y: ground + 1.7, z: leg.z, ry: leg.ry });
  }
  for (const y of [1.0, 2.2])
    parts.box(2.0, 0.12, 0.12, '#5e5348', { x: tower.x, y: ground + y, z: tower.z, ry: tower.ry });
  cylinder(parts, 1.25, 1.25, 1.7, '#7b5f43', { x: tower.x, y: ground + 4.25, z: tower.z }, 10);
  for (const y of [3.7, 4.25, 4.8])
    cylinder(parts, 1.29, 1.29, 0.09, '#3a3a38', { x: tower.x, y: ground + y, z: tower.z }, 10);
  cylinder(parts, 0.1, 1.45, 0.75, '#5d4a3e', { x: tower.x, y: ground + 5.45, z: tower.z }, 10);
  obstacles.push({ x: tower.x, z: tower.z, radius: 1.1 });
  // The pipe lies along the ground from the tower to the foot of the crane.
  const [a, b] = [trackside(PLATFORM.to + 4, 3.8), trackside(STOP_FILLER, 2.45)];
  parts.beam({ ...a, y: ground + 0.12 }, { ...b, y: base + 0.12 }, 0.16, '#3a3b3a');
}

/** The part of the line the engine's water filler stops at: beside the crane. */
const STOP_FILLER = station.to - 8 - 3.8 + 1.9;

/**
 * Those waiting for the train: where each stands along the platform, how they are dressed (see
 * lookFrom in ../people.js) and how they stand (the turns of a crowd's limbs, see crowd.js).
 */
const PEOPLE = [
  {
    s: PLATFORM.from + 24.5,
    offset: 2.5,
    look: {
      build: 'woman',
      jacket: '#a2402e',
      trousers: '#34322e',
      skirt: true,
      legs: '#4a4038',
      headgear: 'none',
      hairstyle: 'bun',
    },
    // Her hands are folded before her.
    stance: {
      ...STANDING,
      armL: { rx: -0.16, rz: -0.06 },
      foreL: { rx: -0.78, rz: 0.52 },
      armR: { rx: -0.16, rz: 0.06 },
      foreR: { rx: -0.78, rz: -0.52 },
    },
  },
  {
    s: PLATFORM.from + 25.7,
    offset: 2.6,
    look: {
      build: 'youngster',
      jacket: '#d0a43a',
      trousers: '#34322e',
      headgear: 'beanie',
      hat: '#a2402e',
      rucksack: '#4c6c9c',
    },
    stance: STANDING,
  },
  {
    s: PLATFORM.from + 38,
    offset: 3.3,
    look: { jacket: '#3f6e4a', trousers: '#34322e', hat: '#4a4038', beard: true, hair: '#9c9993' },
    stance: turnsOf(POSES.hips),
  },
  {
    s: PLATFORM.from + 47,
    offset: 2.4,
    look: {
      build: 'woman',
      jacket: '#4c6c9c',
      trousers: '#4a4f58',
      headgear: 'none',
      hairstyle: 'long',
      rucksack: '#8a5a3c',
    },
    // Her thumbs are in the straps of her rucksack.
    stance: {
      ...STANDING,
      armL: { rx: -0.25, rz: -0.1 },
      foreL: { rx: -2.2, rz: 0.25 },
      armR: { rx: -0.25, rz: 0.1 },
      foreR: { rx: -2.2, rz: -0.25 },
    },
  },
  {
    s: PLATFORM.from + 58,
    offset: 3.0,
    look: { jacket: '#8a5a7c', shirt: true, waistcoat: '#4a4038', trousers: '#34322e', hat: '#d9c08a' },
    // He shades his eyes and looks down the line.
    stance: turnsOf(POSES.gaze),
  },
];

function signalArm() {
  const parts = new PartsBuilder();
  parts.box(1.5, 0.22, 0.05, '#b8312a', { x: 0.75 });
  parts.box(0.35, 0.22, 0.06, '#f1eee4', { x: 1.25 });
  parts.box(0.25, 0.3, 0.1, '#3a3b3a', { x: -0.25 });
  return parts.geometry();
}

/** Builds it all at once (see footStationSlices). */
export const buildFootStation = (group, obstacles) => runToEnd(footStationSlices(group, obstacles));

/** Builds the station, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* footStationSlices(group, obstacles) {
  const parts = new PartsBuilder();
  platform(parts, obstacles);
  yield 'platform';
  canopy(parts);
  yield 'canopy';
  benches(parts);
  yield 'benches';
  lamps(parts);
  yield 'lamps';
  stationHouseParts(parts, obstacles);
  yield 'house';
  water(parts, obstacles);
  yield 'water';

  // The signal beyond the platform, on the far side of the line, with its arm.
  const post = trackside(PLATFORM.to + 14, 2.9);
  const ground = terrainHeight(post.x, post.z);
  parts.box(0.2, 5.4, 0.2, '#cfcdc4', { x: post.x, y: ground + 2.7, z: post.z, ry: post.ry });
  parts.box(0.5, 0.5, 0.3, '#26282a', { x: post.x, y: ground + 4.2, z: post.z, ry: post.ry });
  obstacles.push({ x: post.x, z: post.z, radius: 0.25 });
  const hinge = new THREE.Matrix4();
  hinge.makeRotationY(post.ry).setPosition(post.x, ground + 5.0, post.z);
  yield 'signal';

  // The people wait facing the line, and turn their heads to the train.
  const across = railway.at(PLATFORM.from);
  const facing = Math.atan2(-across.dz * -SIDE, across.dx * -SIDE);
  const spots = PEOPLE.map(p => ({ ...onPlatform(p.s, p.offset), ...p }));
  const middle = onPlatform((PLATFORM.from + PLATFORM.to) / 2, 2.8);
  const crowd = createCrowd(
    spots.map(spot => lookFrom(spot.look)),
    { reach: { ...middle, y: middle.y + 1, radius: (PLATFORM.to - PLATFORM.from) / 2 + 3 } },
  );
  group.add(crowd.mesh);
  yield 'people';
  const posed = createPosedMesh([signalArm()]);
  group.add(posed.mesh);
  posed.mesh.castShadow = true;
  yield 'posed';
  group.add(parts.mesh());

  let arm = 0;
  const looks = spots.map(() => 0);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  function place(clear, dt, target, eye = null) {
    arm += Math.max(-1.2 * dt, Math.min(1.2 * dt, (clear ? -0.7 : 0) - arm));
    posed.place(0, turn.makeRotationZ(arm).premultiply(hinge));
    posed.flush();
    spots.forEach((spot, i) => {
      const want = Math.atan2(target.x - spot.x, target.z - spot.z) - facing;
      const wrapped = Math.atan2(Math.sin(want), Math.cos(want));
      // A head turns as far as it can: the shoulders do the rest of it.
      const goal = Math.max(-1.1, Math.min(1.1, wrapped));
      looks[i] += (goal - looks[i]) * Math.min(1, dt * 2.5);
      matrix.makeRotationY(facing + looks[i] * 0.3).setPosition(spot.x, spot.y, spot.z);
      crowd.put(i, matrix, () => ({ ...spot.stance, head: { ry: looks[i] * 0.7 } }), eye);
    });
    crowd.flush();
  }
  place(false, 1, railway.at(PLATFORM.from - 80));
  crowd.settle();
  return {
    /** The train's front, as a point on the line, and whether the signal is off. */
    /** `eye` is where the player is ({ x, z }): people far from there are their far shapes. */
    update(dt, _night, train, eye = null) {
      const state = train.getState();
      const front = railway.at(state.front);
      const near = train.distanceTo(spots[0]) < 170;
      const target = near ? front : railway.at(PLATFORM.from - 90);
      place(train.signalClear(), dt, target, eye);
    },
  };
}

/** The train as a landmark: its mesh and steam are in the group, and it runs the loop whether or not it is drawn. */
export function buildFootTrain(hooks) {
  return group => {
    const train = createSteamTrain(group, { onWhistle: distance => hooks.whistle(distance) });
    return train;
  };
}
