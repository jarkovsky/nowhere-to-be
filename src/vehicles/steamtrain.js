// The foothills' steam train: a small tank engine, three four-wheel coaches and a brake van. It
// runs the loop of the branch line at a walking-pace-and-a-bit, slows for the station, waits there,
// whistles before each tunnel and each level crossing, and stops short of anything on the line. It
// is solid, closes the crossings while it is near, and puffs steam from its chimney in time with its
// speed. The vehicles are models made in Blender, drawn as one mesh and one for their glass (see
// rollingstock.js), its wheels and rods turning; where a file can't be had the train is built in code
// here, as one mesh too (see createPosedMesh). The steam is another.
import * as THREE from 'three';
import { FOOTHILLS } from '../world/layout.js';
import { footRailLevel } from '../world/terrain.js';
import { RAIL_TOP } from '../world/landmarks/railway.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PartsBuilder } from '../world/build.js';
import { puffGeometry, smokeMaterial } from '../world/flames.js';
import { createPosedMesh } from '../world/posed.js';
import { rollingStock } from './rollingstock.js';

const { railway, station, crossings, tunnels } = FOOTHILLS;
const LOOP = railway.length;

const CRUISE = 9;
const ACCELERATION = 0.6;
const BRAKING = 0.7;
const HARD_BRAKING = 1.1;
const COUPLING = 0.7;
const AXLE = 2.2;
/** Where the engine's front stops at the station: its train alongside the platform. */
export const STOP_AT = station.to - 8;
const DWELL = 20;
const WARNING = 95;
/** The warning goes on until the last coach is this far past the crossing. */
const CLEARING = 8;
/** How far before a crossing or a tunnel the engine whistles. */
const WHISTLES = [...crossings.map(crossing => crossing.s - 85), tunnels[0].from - 130, tunnels[1].from - 45];

const GREEN = '#2f5d44';
const GREEN_LIGHT = '#3a6e51';
const BRASS = '#c8a13d';
const BLACK = '#232526';
const DARK = '#2c2d2c';
const RED = '#8e2b25';
const CREAM = '#ead9a8';
const GLASS = '#34444c';
const ROOF = '#6b665d';

/** The vehicles from the front back: the engine, three coaches and the brake van, with their lengths. */
const VEHICLES = [
  { kind: 'engine', file: 'steamengine', length: 7.6 },
  { kind: 'coach', file: 'branchcoach', length: 7.6, paint: '#a2402e' },
  { kind: 'coach', file: 'branchcoach', length: 7.6, paint: '#3f6e4a' },
  { kind: 'coach', file: 'branchcoach', length: 7.6, paint: '#a2402e' },
  { kind: 'van', file: 'brakevan', length: 5.8, paint: '#7d5a41' },
];
/** How far behind the engine's front each vehicle's front is. */
const OFFSETS = VEHICLES.map((_, i) => VEHICLES.slice(0, i).reduce((sum, v) => sum + v.length + COUPLING, 0));
export const TRAIN_LENGTH = OFFSETS[OFFSETS.length - 1] + VEHICLES[VEHICLES.length - 1].length;

// The engine built in code: the size of its wheels, how far its crank pins are from their middles, and where its
// chimney lets the steam out.
const WHEEL_RADIUS = 0.55;
const CRANK = 0.27;
const AXLES = [1.8, 0, -1.8];
const CHIMNEY = new THREE.Vector3(0, 4.7, 3.1);

const cylinder = (parts, radiusTop, radiusBottom, height, color, transform, segments = 10) =>
  parts.add(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), color, transform);

function engineBody() {
  // The big blocks have their edges bevelled, the small fittings are plain.
  const parts = new PartsBuilder();
  const blocks = new PartsBuilder({ bevel: 0.07 });
  blocks.box(2.3, 0.35, 7.2, DARK, { y: 0.95 }); // frame
  for (const end of [-1, 1]) {
    parts.box(2.5, 0.4, 0.3, RED, { y: 1.0, z: end * 3.7 }); // buffer beams
    for (const x of [-0.85, 0.85]) {
      cylinder(parts, 0.17, 0.17, 0.35, '#3b3d3c', { x, y: 1.0, z: end * 3.98, rx: Math.PI / 2 }, 8);
    }
  }
  // The boiler, with its bands, the smokebox and its door.
  cylinder(parts, 0.88, 0.88, 3.4, GREEN, { y: 2.3, z: 1.3, rx: Math.PI / 2 });
  for (const z of [0.1, 1.3, 2.4]) cylinder(parts, 0.9, 0.9, 0.12, BRASS, { y: 2.3, z, rx: Math.PI / 2 });
  cylinder(parts, 0.9, 0.9, 0.9, '#26282a', { y: 2.3, z: 3.15, rx: Math.PI / 2 });
  cylinder(parts, 0.74, 0.74, 0.06, '#3a3d3f', { y: 2.3, z: 3.63, rx: Math.PI / 2 });
  parts.box(0.35, 0.08, 0.06, BRASS, { y: 2.3, z: 3.68 });
  // The chimney, tall, with a flared cap; the dome, the safety valve and the whistle.
  cylinder(parts, 0.27, 0.2, 1.1, BLACK, { y: 3.75, z: 3.1 }, 8);
  cylinder(parts, 0.4, 0.27, 0.2, BLACK, { y: 4.4, z: 3.1 }, 8);
  parts.add(new THREE.IcosahedronGeometry(0.44, 1), BRASS, { y: 3.28, z: 1.5, sy: 0.85 });
  cylinder(parts, 0.3, 0.3, 0.14, BRASS, { y: 3.12, z: 1.5 });
  cylinder(parts, 0.1, 0.12, 0.34, BRASS, { y: 3.3, z: 0.45 }, 8);
  cylinder(parts, 0.06, 0.06, 0.4, BRASS, { y: 3.35, z: -0.4 }, 6);
  for (const side of [-1, 1]) {
    blocks.box(0.85, 1.05, 3.0, GREEN_LIGHT, { x: side * 1.18, y: 1.95, z: 1.2 }); // side tanks
    parts.box(0.85, 0.12, 3.1, '#26282a', { x: side * 1.18, y: 2.52, z: 1.2 });
    cylinder(parts, 0.2, 0.2, 0.12, BRASS, { x: side * 1.18, y: 2.62, z: 1.9 });
    parts.box(0.1, 0.1, 3.3, BRASS, { x: side * 0.95, y: 3.0, z: 1.5 }); // handrail
    parts.box(0.55, 0.55, 1.05, DARK, { x: side * 1.2, y: 1.3, z: 2.55 }); // the cylinders
    parts.box(0.09, 0.09, 0.3, BRASS, { x: side * 1.2, y: 1.3, z: 3.2 });
    parts.box(0.2, 0.55, 0.12, DARK, { x: side * 1.22, y: 1.0, z: 0.0 }); // steps
  }
  // The cab: a floor, sides with a window each, a front with two small glass panes, a rear
  // wall over the coal bunker, a roof and the pillars between.
  parts.box(2.5, 0.15, 3.1, DARK, { y: 1.22, z: -2.0 });
  for (const side of [-1, 1]) {
    blocks.box(0.1, 1.2, 3.0, GREEN, { x: side * 1.22, y: 1.9, z: -2.0 });
    parts.box(0.1, 0.1, 3.0, BRASS, { x: side * 1.23, y: 2.55, z: -2.0 });
    for (const z of [-0.55, -3.45]) parts.box(0.14, 1.15, 0.14, GREEN, { x: side * 1.22, y: 3.17, z });
    parts.box(0.1, 0.1, 3.0, GREEN, { x: side * 1.22, y: 3.75, z: -2.0 });
  }
  parts.box(2.5, 2.3, 0.1, GREEN, { y: 2.4, z: -0.45 });
  for (const x of [-0.6, 0.6]) parts.box(0.5, 0.45, 0.12, GLASS, { x, y: 3.0, z: -0.4 });
  parts.box(2.5, 1.0, 0.1, GREEN, { y: 1.8, z: -3.5 });
  parts.box(2.1, 0.9, 0.9, '#33302b', { y: 1.8, z: -3.0 }); // the bunker
  parts.box(1.9, 0.35, 0.8, BLACK, { y: 2.35, z: -3.0, rx: 0.15 }); // coal
  blocks.box(2.9, 0.14, 3.6, '#4a3f38', { y: 3.85, z: -2.0 }); // roof
  parts.box(2.5, 0.12, 3.2, '#5b4d44', { y: 3.97, z: -2.0 });
  return mergeGeometries([blocks.geometry(), parts.geometry()]);
}

/** One of the engine's wheels, with its axle at the origin and its face to +X: tyre, disc, spokes, weight and crank pin. */
function wheel(side) {
  const parts = new PartsBuilder();
  const across = rz => ({ rz });
  cylinder(parts, WHEEL_RADIUS, WHEEL_RADIUS, 0.14, '#2a2b2a', across(Math.PI / 2), 12);
  cylinder(parts, 0.46, 0.46, 0.16, RED, { ...across(Math.PI / 2), x: side * 0.01 }, 12);
  for (let k = 0; k < 3; k++) {
    parts.box(0.05, 0.07, 0.86, '#2a2b2a', { x: side * 0.1, rx: (k * Math.PI) / 3 });
  }
  parts.box(0.06, 0.3, 0.2, '#222322', { x: side * 0.1, y: -0.3 }); // the counterweight, opposite the pin
  cylinder(parts, 0.06, 0.06, 0.34, BRASS, { x: side * 0.18, y: CRANK }, 6);
  cylinder(parts, 0.12, 0.12, 0.05, BRASS, { ...across(Math.PI / 2), x: side * 0.1 }, 8);
  return parts.geometry();
}

function rod() {
  return new PartsBuilder().box(0.07, 0.12, AXLES[0] - AXLES[2] + 0.4, '#a6a8a2').geometry();
}

function driver() {
  const parts = new PartsBuilder();
  parts.box(0.5, 0.85, 0.36, '#3b4f78', { y: 0.45 });
  parts.box(0.28, 0.28, 0.28, '#e0b08a', { y: 1.07 });
  parts.box(0.32, 0.1, 0.32, '#2a2a2a', { y: 1.27 });
  parts.box(0.12, 0.12, 0.5, '#3b4f78', { x: 0.3, y: 0.7, z: 0.2 });
  return parts.geometry();
}

function engineLamps() {
  const parts = new PartsBuilder();
  parts.box(0.28, 0.26, 0.2, '#fff0bd', { y: 3.0, z: 3.62 });
  parts.box(0.22, 0.2, 0.12, '#fff0bd', { y: 1.35, z: 3.9 });
  parts.box(0.22, 0.2, 0.12, '#fff0bd', { y: 3.15, z: -3.62 });
  return parts.geometry();
}

function coachBody(paint, length, van) {
  const parts = new PartsBuilder();
  const blocks = new PartsBuilder({ bevel: 0.07 });
  parts.box(2.2, 0.35, length - 0.6, DARK, { y: 0.95 });
  for (const z of [-AXLE, AXLE]) {
    for (const x of [-0.8, 0.8]) {
      cylinder(parts, 0.5, 0.5, 0.14, '#2a2b2a', { x, y: 0.5, z, rz: Math.PI / 2 }, 10);
      cylinder(parts, 0.18, 0.18, 0.18, '#7b7d77', { x: x * 1.05, y: 0.5, z, rz: Math.PI / 2 }, 6);
    }
    parts.box(2.0, 0.3, 0.5, DARK, { y: 0.72, z });
  }
  blocks.box(2.7, 1.1, length, paint, { y: 1.65 });
  blocks.box(2.7, 1.3, length, van ? '#8a6a4f' : CREAM, { y: 2.85 });
  parts.box(2.74, 0.1, length - 0.2, '#d1b36a', { y: 2.2 }); // the waist
  blocks.box(2.9, 0.22, length + 0.3, ROOF, { y: 3.6 });
  parts.box(1.1, 0.2, length - 1.4, '#7a756b', { y: 3.78 });
  parts.box(0.25, 0.08, length - 0.4, '#3a3b3a', { x: 1.4, y: 0.98 });
  parts.box(0.25, 0.08, length - 0.4, '#3a3b3a', { x: -1.4, y: 0.98 });
  for (const end of [-1, 1]) {
    parts.box(2.5, 0.3, 0.25, RED, { y: 1.05, z: end * (length / 2 + 0.1) });
    for (const x of [-0.8, 0.8]) {
      cylinder(parts, 0.15, 0.15, 0.3, '#3b3d3c', { x, y: 1.05, z: end * (length / 2 + 0.3), rx: Math.PI / 2 }, 8);
    }
  }
  // Windows along each side, and a door near each end.
  const windows = van ? [-0.9, 0.9] : [-2.2, -1.1, 0, 1.1, 2.2];
  for (const side of [-1, 1]) {
    for (const z of windows) parts.box(0.08, 0.8, 0.82, GLASS, { x: side * 1.37, y: 2.9, z });
    for (const end of [-1, 1]) {
      const z = end * (length / 2 - 0.75);
      parts.box(0.08, 1.9, 0.85, van ? '#54392b' : '#7d3326', { x: side * 1.37, y: 2.1, z });
      parts.box(0.1, 0.55, 0.45, GLASS, { x: side * 1.39, y: 2.65, z });
    }
  }
  if (van) {
    // A lookout on the roof with windows all round, and a stove pipe.
    parts.box(1.7, 1.0, 1.9, '#8a6a4f', { y: 4.3, z: 0.4 });
    parts.box(1.9, 0.14, 2.1, ROOF, { y: 4.87, z: 0.4 });
    for (const side of [-1, 1]) parts.box(0.06, 0.55, 1.3, GLASS, { x: side * 0.87, y: 4.35, z: 0.4 });
    parts.box(1.5, 0.55, 0.06, GLASS, { y: 4.35, z: 1.37 });
    cylinder(parts, 0.1, 0.1, 0.7, BLACK, { x: 0.8, y: 4.1, z: -1.8 }, 6);
    // The verandah at the rear: a rail across and a post each side.
    for (const side of [-1, 1]) parts.box(0.08, 0.9, 0.08, '#3a3b3a', { x: side * 1.2, y: 1.75, z: -length / 2 - 0.1 });
    parts.box(2.5, 0.08, 0.08, '#3a3b3a', { y: 2.15, z: -length / 2 - 0.1 });
  }
  return mergeGeometries([blocks.geometry(), parts.geometry()]);
}

function vanLamp(length) {
  return new PartsBuilder().box(0.24, 0.22, 0.12, '#d6342d', { x: 0.7, y: 1.55, z: -length / 2 - 0.2 }).geometry();
}

const wrap = s => ((s % LOOP) + LOOP) % LOOP;
/** The signed distance from `from` to `to` along the loop, in -LOOP/2 to LOOP/2. */
const between = (to, from) => wrap(to - from + LOOP / 2) - LOOP / 2;
const insideHill = s =>
  (s > tunnels[0].from + 1 && s < tunnels[0].to - 1) || (s > tunnels[1].from + 1 && s < tunnels[1].to - 1);

/** The pace the line allows at `s`: a little slower on the steeper climb to the viaduct. */
function limitAt(s) {
  const grade = (footRailLevel(s + 20) - footRailLevel(s)) / 20;
  return Math.max(7, CRUISE - 100 * Math.max(0, grade - 0.012));
}

/**
 * The train as modelled, or null if any of its files is missing. `mesh` is in the scene, `chimney` is where the
 * steam comes out, in the engine's own frame, and `pose(matrices, rolled, glow)` sets every vehicle down,
 * its wheels as they are after rolling `rolled` metres, its lamps `glow` times as bright as by day.
 */
function modelledTrain(scene) {
  const stock = rollingStock(
    VEHICLES.map(({ file, paint }) => ({ file, color: paint })),
    { radius: TRAIN_LENGTH / 2 + 2 },
  );
  if (!stock) return null;
  stock.root.name = 'steam-train';
  scene.add(stock.root);
  const chimney = stock.vehicles[0].file.node('chimney').modelPosition;
  const [front, back, middle] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  return {
    mesh: stock.mesh,
    chimney: new THREE.Vector3(-chimney.x, chimney.y + 0.15, -chimney.z),
    pose(matrices, rolled, glow) {
      matrices.forEach((matrix, i) => {
        stock.place(i, matrix);
        stock.roll(i, rolled);
      });
      stock.light(glow);
      front.setFromMatrixPosition(matrices[0]);
      back.setFromMatrixPosition(matrices.at(-1));
      stock.settle(middle.addVectors(front, back).multiplyScalar(0.5));
    },
  };
}

/** The same built in code, for when a file can't be had. */
function builtTrain(scene) {
  // The pieces of the one mesh: the engine's body, wheels, rods, driver and lamps, then each coach.
  const pieces = [];
  const piece = geometry => pieces.push(geometry) - 1;
  const engine = {
    body: piece(engineBody()),
    driver: piece(driver()),
    lamps: piece(engineLamps()),
    wheels: [],
    rods: [],
  };
  for (const side of [-1, 1]) {
    for (const z of AXLES) engine.wheels.push({ side, z, index: piece(wheel(side)) });
    engine.rods.push({ side, index: piece(rod()) });
  }
  const others = VEHICLES.slice(1).map(({ paint, length, kind }) => ({
    body: piece(coachBody(paint, length, kind === 'van')),
    lamp: kind === 'van' ? piece(vanLamp(length)) : null,
  }));
  const posed = createPosedMesh(pieces);
  posed.mesh.name = 'steam-train';
  // The loop's own sphere would cull it wrongly while it runs round, so it is never culled.
  scene.add(posed.mesh);
  const matrix = new THREE.Matrix4();
  const wheelMatrix = new THREE.Matrix4();
  return {
    mesh: posed.mesh,
    chimney: CHIMNEY,
    pose(matrices, rolled, glow) {
      const wheelAngle = (rolled / WHEEL_RADIUS) % (Math.PI * 2);
      posed.place(engine.body, matrices[0]);
      posed.place(engine.driver, matrix.makeTranslation(-0.55, 1.3, -1.6).premultiply(matrices[0]));
      posed.place(engine.lamps, matrices[0]);
      for (const { side, z, index } of engine.wheels) {
        const phase = wheelAngle + (side > 0 ? Math.PI / 2 : 0);
        wheelMatrix.makeRotationX(phase).setPosition(side * 0.8, WHEEL_RADIUS, z);
        posed.place(index, wheelMatrix.premultiply(matrices[0]));
      }
      for (const { side, index } of engine.rods) {
        const angle = wheelAngle + (side > 0 ? Math.PI / 2 : 0);
        matrix.makeTranslation(side * 1.0, WHEEL_RADIUS + Math.cos(angle) * CRANK, Math.sin(angle) * CRANK);
        posed.place(index, matrix.premultiply(matrices[0]));
      }
      posed.tint(engine.lamps, [glow, glow, glow]);
      others.forEach((car, i) => {
        posed.place(car.body, matrices[i + 1]);
        if (car.lamp === null) return;
        posed.place(car.lamp, matrices[i + 1]);
        posed.tint(car.lamp, [glow, glow, glow]);
      });
      posed.flush();
    },
  };
}

export function createSteamTrain(scene, { onWhistle = () => {} } = {}) {
  const drawing = modelledTrain(scene) ?? builtTrain(scene);

  // The steam: soft puffs that rise and drift, swell and then shrink away.
  const PUFFS = 24;
  const steamMaterial = smokeMaterial('#fbfbf6', 0.8);
  steamMaterial.emissive.set('#a4a49e');
  const steam = new THREE.InstancedMesh(puffGeometry(1), steamMaterial, PUFFS);
  steam.frustumCulled = false;
  steam.castShadow = false;
  steam.receiveShadow = false;
  scene.add(steam);
  const puffs = Array.from({ length: PUFFS }, () => ({ age: 1, life: 1, x: 0, y: 0, z: 0, size: 0, rise: 0 }));
  const dummy = new THREE.Object3D();
  let nextPuff = 0;
  let sinceLastPuff = 0;
  let cloud = 0;
  let idleFor = 0;

  let front = STOP_AT;
  let speed = 0;
  let phase = 'dwell'; // 'dwell' | 'run'
  let timer = 10;
  let sinceDeparture = 0;
  /** How far it has rolled, in metres, and how much brighter than by day its lamps are. */
  let rolled = 0;
  let glow = 1;
  const colliders = [];
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const chimney = new THREE.Vector3();
  const carMatrices = VEHICLES.map(() => new THREE.Matrix4());

  /** Where the player (or something they tow) is along the line, if on it. */
  const onTheLine = point => {
    if (!railway.isNear(point.x, point.z, 3.6)) return null;
    const near = railway.nearest(point.x, point.z);
    return near.distance < 3.4 ? near.s : null;
  };

  /** The pace that leaves room to stop short of the nearest thing on the line ahead, or Infinity. */
  function roomPace(points) {
    let pace = Infinity;
    for (const point of points) {
      const s = onTheLine(point);
      if (s === null) continue;
      const gap = between(s, front);
      if (gap > -2 && gap < 150) pace = Math.min(pace, Math.sqrt(2 * HARD_BRAKING * Math.max(0, gap - 6)));
    }
    return pace;
  }

  function targetPace(points) {
    let target = limitAt(front);
    // Braking for the station, once it has been round the loop since it last stood there.
    const toStop = between(STOP_AT, front);
    if (sinceDeparture > 20 && toStop > -1.5 && toStop < 160) {
      target = Math.min(target, Math.sqrt(2 * BRAKING * Math.max(0, toStop - 0.1)));
    }
    return Math.min(target, roomPace(points));
  }

  function place() {
    colliders.length = 0;
    VEHICLES.forEach((vehicle, k) => {
      const middle = front - OFFSETS[k] - vehicle.length / 2;
      const [a, b] = [railway.at(middle - AXLE), railway.at(middle + AXLE)];
      const [ya, yb] = [footRailLevel(middle - AXLE) + RAIL_TOP, footRailLevel(middle + AXLE) + RAIL_TOP];
      const ahead = new THREE.Vector3(b.x - a.x, yb - ya, b.z - a.z);
      euler.set(-Math.atan2(ahead.y, Math.hypot(ahead.x, ahead.z)), Math.atan2(ahead.x, ahead.z), 0, 'YXZ');
      quaternion.setFromEuler(euler);
      carMatrices[k].compose(
        new THREE.Vector3((a.x + b.x) / 2, (ya + yb) / 2, (a.z + b.z) / 2),
        quaternion,
        new THREE.Vector3(1, 1, 1),
      );
      for (let s = middle - vehicle.length / 2 + 1.4; s < middle + vehicle.length / 2; s += 2.1) {
        if (insideHill(wrap(s))) continue;
        const p = railway.at(s);
        colliders.push({ x: p.x, z: p.z, radius: 1.55 });
      }
    });
  }

  /** Sets every piece where it is now: the vehicles, the engine's wheels turning, the rods going round. */
  const pose = () => drawing.pose(carMatrices, rolled, glow);

  function emit(size, rise) {
    const puff = puffs[nextPuff];
    nextPuff = (nextPuff + 1) % PUFFS;
    chimney.copy(drawing.chimney).applyMatrix4(carMatrices[0]);
    Object.assign(puff, { age: 0, life: 2.4 + size, x: chimney.x, y: chimney.y, z: chimney.z, size, rise });
  }

  function steamStep(dt, drawn) {
    const travelled = speed * dt;
    // A puff for every turn of the driving wheels, bigger and more of them while it pulls away.
    sinceLastPuff += travelled;
    if (cloud > 0) {
      cloud -= dt;
      idleFor += dt;
      if (idleFor > 0.3) {
        idleFor = 0;
        emit(0.9, 1.5);
      }
    } else if (speed > 0.3 && sinceLastPuff > 2.4) {
      sinceLastPuff = 0;
      emit(0.6 + Math.min(0.2, speed * 0.02), 0.8);
    } else if (speed <= 0.3) {
      idleFor += dt;
      if (idleFor > 2.2) {
        idleFor = 0;
        emit(0.3, 0.7);
      }
    }
    for (const puff of puffs) puff.age += dt;
    if (!drawn) return;
    puffs.forEach((puff, i) => {
      const u = Math.min(1, puff.age / puff.life);
      const swell = (0.5 + 1.3 * u) * Math.min(1, (1 - u) * 3);
      dummy.position.set(puff.x + 0.9 * puff.age, puff.y + puff.rise * puff.age, puff.z - 0.45 * puff.age);
      dummy.scale.setScalar(u >= 1 ? 0 : puff.size * swell);
      dummy.rotation.set(i, i * 2, 0);
      dummy.updateMatrix();
      steam.setMatrixAt(i, dummy.matrix);
    });
    steam.instanceMatrix.needsUpdate = true;
    // Nothing is drawn while no puff is alive.
    steam.count = puffs.some(puff => puff.age < puff.life) ? PUFFS : 0;
  }

  place();
  pose();
  // The puffs wait at the chimney, out of sight, until the first is let out.
  chimney.copy(drawing.chimney).applyMatrix4(carMatrices[0]);
  for (const puff of puffs) Object.assign(puff, { x: chimney.x, y: chimney.y, z: chimney.z });
  steamStep(0, true);

  const train = {
    /** Circles the player's car collides with. */
    colliders,
    mesh: drawing.mesh,
    length: TRAIN_LENGTH,
    /** `drawn` is whether it can be seen, which is all that moving its pieces costs. */
    update(dt, { player = null, towed = [], drawn = true, night = 0 } = {}) {
      const before = front;
      if (phase === 'dwell') {
        timer -= dt;
        speed = 0;
        if (timer <= 0) {
          phase = 'run';
          sinceDeparture = 0;
          cloud = 5;
          onWhistle(player ? this.distanceTo(player) : Infinity);
        }
      } else {
        const target = targetPace(player ? [player, ...towed] : towed);
        speed =
          speed < target ? Math.min(target, speed + ACCELERATION * dt) : Math.max(target, speed - HARD_BRAKING * dt);
        front += speed * dt;
        sinceDeparture += dt;
        const toStop = between(STOP_AT, front);
        if (sinceDeparture > 20 && toStop < 0.4 && toStop > -1.5 && speed < 0.8) {
          phase = 'dwell';
          timer = DWELL;
          speed = 0;
        }
      }
      front = wrap(front);
      for (const trigger of WHISTLES) {
        const passed = between(trigger, before);
        if (passed > 0 && passed <= between(front, before) + 1e-9)
          onWhistle(player ? this.distanceTo(player) : Infinity);
      }
      rolled += speed * dt;
      place();
      if (drawn) {
        // Quantised, so the lamps' colours are only worked out again when the light has really changed.
        glow = 1 + Math.round(night * 8) * 0.375;
        pose();
        // The steam is as pale as the sky lets it be: not glowing in the dark.
        steamMaterial.emissiveIntensity = 1 - night * 0.9;
      }
      steamStep(dt, drawn);
    },
    /** Puts the engine's front `s` metres along the line, running at `pace`: for the tests and the probes. */
    moveTo(s, pace = 0) {
      front = wrap(s);
      speed = pace;
      phase = 'run';
      sinceDeparture = 0;
      place();
      pose();
    },
    /** True while crossing `k` should warn: from a good while before the engine reaches it until the last coach is clear of it. */
    crossingClosed(k) {
      const gap = between(front, crossings[k].s);
      return gap > -WARNING && gap < TRAIN_LENGTH + CLEARING;
    },
    /** True while the station's signal is off: the train may go. */
    signalClear: () => (phase === 'dwell' && timer < 4) || (phase === 'run' && sinceDeparture < 22),
    /** Distance from a point to the nearest part of the train, or Infinity while it is all inside a hill. */
    distanceTo(point) {
      let best = Infinity;
      for (const c of colliders) best = Math.min(best, Math.hypot(c.x - point.x, c.z - point.z));
      return best;
    },
    /** The driver answers a honk nearby with the whistle. */
    answerHonk(point) {
      if (this.distanceTo(point) < 60 && speed < 0.3 && phase === 'dwell' && timer > 2)
        onWhistle(this.distanceTo(point));
    },
    /** Where the engine's chimney is and where along the line its front is, for the tests and the probes. */
    getState: () => ({ phase, front: +front.toFixed(1), speed: +speed.toFixed(2), timer: +timer.toFixed(1) }),
  };
  return train;
}
