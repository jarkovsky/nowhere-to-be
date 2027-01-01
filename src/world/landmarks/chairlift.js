// The chair lift (LIFT in alpine.js): from its station beside the hotel up to its station on a
// shoulder under the north-west ridge. The cable runs round a big wheel under the roof of each
// station, up the line on one side and down on the other, over the sheaves of six steel pylons,
// sagging a little between them; the chairs hang from it and go round with it, calmly, some of
// those going up with a skier or two on them. The wheels turn with it. It runs by day, and once
// the last skier is up it stops for the night.
import * as THREE from 'three';
import { damp } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, smoothColorMaterial, vertexColorMaterial } from '../build.js';
import { building } from './homes.js';
import { createRig, pose } from './rig.js';
import { LIFT } from '../alpine.js';
import { roofOverBox } from '../roofs.js';

const ROPE = '#2b2b2d';

/**
 * The cable as one loop, `u` metres round it from the bottom wheel's side of the up line: up the
 * line, round the top wheel, down the line and round the bottom wheel. Gives back where it is, in
 * the line's own terms (`d` up the line, `s` to the left), and which way it is going there.
 */
export function cableLoop() {
  const { length } = LIFT;
  const r = LIFT.gauge / 2;
  const turn = Math.PI * r;
  const total = 2 * length + 2 * turn;
  const at = u => {
    const w = ((u % total) + total) % total;
    if (w < length) return { d: w, s: -r, dd: 1, ds: 0, line: 'up' };
    if (w < length + turn) {
      const a = (w - length) / r;
      return { d: length + r * Math.sin(a), s: -r * Math.cos(a), dd: Math.cos(a), ds: Math.sin(a), line: 'top' };
    }
    if (w < 2 * length + turn) return { d: length - (w - length - turn), s: r, dd: -1, ds: 0, line: 'down' };
    const a = (w - 2 * length - turn) / r;
    return { d: -r * Math.sin(a), s: r * Math.cos(a), dd: -Math.cos(a), ds: -Math.sin(a), line: 'bottom' };
  };
  return { at, total };
}

/**
 * A part of the model `name` that is moved about by itself, a chair or a wheel, in a shape of its own, as it is
 * modelled: a chair round its grip on the cable, facing +Z, the way it goes, a wheel round its own middle.
 */
function alone(name, node) {
  const parts = new PartsBuilder();
  building(name)?.addAlone(parts, node);
  return parts.geometry();
}

/** A skier sitting on a chair, round its grip as the chair is, on its left or right seat, in a jacket of `jacket`. */
function riderGeometry(jacket, hat) {
  const parts = new PartsBuilder({ bevel: 0.03 });
  const seat = -LIFT.drop;
  parts.box(0.36, 0.5, 0.26, jacket, { y: seat + 0.33, z: -0.18, rx: -0.1 });
  parts.box(0.22, 0.22, 0.22, '#e0b48e', { y: seat + 0.7, z: -0.14 });
  parts.box(0.24, 0.1, 0.24, hat, { y: seat + 0.84, z: -0.14 });
  parts.add(new THREE.IcosahedronGeometry(0.06, 0), hat, { y: seat + 0.93, z: -0.14 });
  parts.box(0.22, 0.07, 0.04, '#3a3f4a', { y: seat + 0.72, z: -0.02 });
  for (const side of [-1, 1]) {
    parts.box(0.13, 0.13, 0.42, '#3a3f4a', { x: side * 0.1, y: seat + 0.1, z: 0.1 });
    parts.box(0.12, 0.45, 0.13, '#3a3f4a', { x: side * 0.1, y: seat - 0.15, z: 0.3 });
    parts.box(0.14, 0.12, 0.26, '#2a2a2c', { x: side * 0.1, y: seat - 0.38, z: 0.36 });
    parts.box(0.08, 0.025, 1.5, '#c4402f', { x: side * 0.12, y: seat - 0.45, z: 0.38, rx: -0.15 });
    parts.box(0.1, 0.38, 0.1, jacket, { x: side * 0.22, y: seat + 0.38, z: -0.1, rx: -0.6 });
    parts.beam({ x: side * 0.24, y: seat + 0.2, z: 0.12 }, { x: side * 0.3, y: seat - 0.6, z: 0.2 }, 0.025, '#9aa0a6');
  }
  return parts.geometry();
}

/**
 * A station (models/liftstation.py): the wheel's mast under its roof, the deck where the skiers get on or off
 * under the up line, at the top a ramp of snow on from its end for them to slide off down, and the liftman's shed
 * across from it, its window to the line. Its own frame faces out along the line, the wheel's middle at its origin,
 * `deck` the side of it (+1 its left, -1 its right) the up line runs on.
 */
function station(parts, { rotation, x, z }, y, deck, top) {
  const pieces = ['station', 'deck', 'shed', ...(top ? ['ramp'] : [])];
  building('liftstation')?.add(parts, { x, y, z, ry: rotation }, pieces, deck < 0);
}

/** A pylon (models/liftpylon.py), hung from the cable over its rollers, and its concrete foot on the ground at `y0`. */
function pylon(parts, { x, z, d }, y0) {
  const ry = LIFT.rotation;
  building('liftpylon')
    ?.add(parts, { x, y: LIFT.cableY(d) - 9.6, z, ry }, ['pylon'])
    .addAlone(parts, 'foot', { x, y: y0, z, ry });
}

/** Builds it all at once (see chairliftSlices). */
export const buildChairlift = (group, obstacles) => runToEnd(chairliftSlices(group, obstacles));

/**
 * The chair lift, its two stations, its pylons, its cable and its chairs.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* chairliftSlices(group, obstacles) {
  const { length, bottom, top } = LIFT;
  const r = LIFT.gauge / 2;
  const parts = new PartsBuilder();
  const framed = (origin, rotation) => {
    const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
    return {
      ...origin,
      rotation,
      at: (lx, lz) => ({ x: origin.x + lx * cos + lz * sin, z: origin.z - lx * sin + lz * cos }),
    };
  };
  const yBottom = terrainHeight(bottom.x, bottom.z);
  const yTop = terrainHeight(top.x, top.z);
  // Each station faces out along the line: the up line on the bottom one's right, the top one's left.
  const bottomFrame = framed(bottom, LIFT.rotation);
  const topFrame = framed(top, LIFT.rotation + Math.PI);
  station(parts, bottomFrame, yBottom, -1, false);
  yield 'station';
  station(parts, topFrame, yTop, 1, true);
  yield 'station';
  for (const p of LIFT.pylons) pylon(parts, p, terrainHeight(p.x, p.z));
  yield 'pylons';

  // The cable: both lines, sagging between their supports, and round each wheel.
  const point = (d, s) => ({ ...LIFT.at(d, s), y: LIFT.cableY(d) });
  for (const s of [-r, r]) {
    let last = point(0, s);
    for (let d = 3; d <= length + 0.01; d += 3) {
      const next = point(Math.min(d, length), s);
      yield 'pylons';
      parts.beam(last, next, 0.05, ROPE);
      last = next;
    }
  }
  for (const [d0, sign, yC] of [
    [0, -1, LIFT.cableY(0)],
    [length, 1, LIFT.cableY(length)],
  ]) {
    let last = null;
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI;
      const p = { ...LIFT.at(d0 + sign * r * Math.sin(a), -r * Math.cos(a)), y: yC };
      if (last) parts.beam(last, p, 0.05, ROPE);
      last = p;
    }
  }
  yield 'cables';
  const mesh = parts.mesh();
  mesh.name = 'chairlift';
  group.add(mesh);
  yield 'mesh';

  // The wheels, turning with the cable.
  const wheel = alone('liftchair', 'wheel');
  const wheels = createRig([wheel, wheel.clone()], { material: smoothColorMaterial, castShadow: false });
  wheels.mesh.name = 'chairlift-wheels';
  group.add(wheels.mesh);
  yield 'wheels';

  // The chairs, and the skiers on some of those going up: two jackets, each a mesh of its own.
  const loop = cableLoop();
  const count = Math.round(loop.total / LIFT.spacing);
  const spacing = loop.total / count;
  const chairs = new THREE.InstancedMesh(alone('liftchair', 'chair'), smoothColorMaterial, count);
  chairs.name = 'chairlift-chairs';
  chairs.castShadow = true;
  group.add(chairs);
  /** Who sits on each chair going up: nobody, one on the left, one on the right or two. */
  const SEATS = [3, 0, 1, 0, 2, 0, 3, 1, 0, 0, 2, 0, 1, 3, 0];
  const seats = Array.from({ length: count }, (_, i) => SEATS[i % SEATS.length]);
  yield 'chairs';
  const riders = [
    { geometry: riderGeometry('#c4402f', '#2f5d94'), seat: 1, offset: 0.33 },
    { geometry: riderGeometry('#e0b23a', '#c4402f'), seat: 2, offset: -0.33 },
  ].map(kind => {
    const on = seats.flatMap((mask, i) => (mask & kind.seat ? [i] : []));
    const instanced = new THREE.InstancedMesh(kind.geometry, vertexColorMaterial, on.length);
    instanced.name = 'chairlift-skiers';
    instanced.castShadow = true;
    group.add(instanced);
    return { ...kind, on, mesh: instanced };
  });
  /** Whether each chair has its skiers on: they get on at the bottom by day, and off at the top. */
  const loaded = Array.from({ length: count }, (_, i) => loop.at(i * spacing).line === 'up' && seats[i] > 0);
  const lastLine = Array.from({ length: count }, (_, i) => loop.at(i * spacing).line);

  const matrix = new THREE.Matrix4();
  const seatShift = new THREE.Matrix4();
  // Those off their chairs are shrunk to nothing in the bottom station, where they count as standing.
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(bottom.x, LIFT.cableY(0), bottom.z);
  const chairMatrices = Array.from({ length: count }, () => new THREE.Matrix4());
  const where = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  let travelled = 0;
  let speed = LIFT.speed;

  /** Where chair `i` hangs from the cable now: its grip, and the way it faces. */
  function chairAt(i) {
    const c = loop.at(travelled + i * spacing);
    const p = LIFT.at(c.d, c.s);
    const y = c.line === 'up' || c.line === 'down' ? LIFT.cableY(c.d) : LIFT.cableY(c.line === 'top' ? length : 0);
    const dx = LIFT.along.x * c.dd + LIFT.side.x * c.ds;
    const dz = LIFT.along.z * c.dd + LIFT.side.z * c.ds;
    return { x: p.x, y, z: p.z, heading: Math.atan2(dx, dz), line: c.line };
  }

  function place(boarding) {
    for (let i = 0; i < count; i++) {
      const c = chairAt(i);
      // On at the bottom by day, off at the top.
      if (c.line !== lastLine[i]) {
        if (c.line === 'up') loaded[i] = boarding && seats[i] > 0;
        if (c.line === 'top') loaded[i] = false;
        lastLine[i] = c.line;
      }
      chairMatrices[i].compose(where.set(c.x, c.y, c.z), turn.setFromAxisAngle(up, c.heading), one);
      chairs.setMatrixAt(i, chairMatrices[i]);
    }
    chairs.instanceMatrix.needsUpdate = true;
    for (const kind of riders) {
      kind.on.forEach((i, k) => {
        if (!loaded[i]) return kind.mesh.setMatrixAt(k, hidden);
        seatShift.makeTranslation(kind.offset, 0, 0);
        kind.mesh.setMatrixAt(k, matrix.multiplyMatrices(chairMatrices[i], seatShift));
      });
      kind.mesh.instanceMatrix.needsUpdate = true;
    }
    const angle = travelled / r;
    // Each a little above the cable, which runs round in the groove under its rim.
    wheels.set(0, pose({ ...bottom, y: LIFT.cableY(0) + 0.34, ry: angle }));
    wheels.set(1, pose({ ...top, y: LIFT.cableY(length) + 0.34, ry: angle }));
    wheels.flush();
  }
  yield 'riders';
  place(true);
  wheels.settle();
  for (const m of [chairs, ...riders.map(kind => kind.mesh)]) {
    m.computeBoundingSphere();
    m.computeBoundingBox();
  }

  // The stations, from behind the wheel to where the chairs have climbed clear over the line,
  // and the liftmen's huts beside them, and the pylons' feet.
  const stationBox = (frame, reach, deck) => [
    { ...frame.at(0, (reach - 3.9) / 2), halfX: 4.0, halfZ: (reach + 3.9) / 2, rotation: frame.rotation, radius: 0 },
    { ...frame.at(-deck * 5.4, 0.4), halfX: 1.4, halfZ: 1.55, rotation: frame.rotation, radius: 0 },
  ];
  obstacles.push(
    ...stationBox(bottomFrame, LIFT.reach.bottom, -1),
    ...stationBox(topFrame, LIFT.reach.top, 1),
    ...LIFT.pylons.map(p => ({ x: p.x, z: p.z, radius: 0.8 })),
  );

  // The roof over each station's wheel and deck, which keeps the snow off them: as low as the
  // beams it stands on.
  const shelter = (frame, y) =>
    roofOverBox({
      ...frame.at(0, -0.45),
      halfX: 4.5,
      halfZ: 3.8,
      rotation: frame.rotation,
      floor: y,
      height: () => y + LIFT.station + 1.0,
    });

  return {
    /** The stations' roofs, which keep off the snow (see world/roofs.js). */
    shelters: [shelter(bottomFrame, yBottom), shelter(topFrame, yTop)],
    /** Where each chair hangs from the cable, for the tests: its grip and which part of the loop it is on. */
    chairs: () => Array.from({ length: count }, (_, i) => chairAt(i)),
    /** How many skiers are on their way up. */
    riding: () => loaded.filter(Boolean).length,
    update(dt, night) {
      // It runs by day, and on into the dusk until the last skier going up has got off.
      const boarding = night < 0.35;
      const running = night < 0.5 || loaded.some(Boolean);
      speed = damp(speed, running ? LIFT.speed : 0, 0.6, dt);
      if (speed < 0.01 && !running) speed = 0;
      travelled += speed * dt;
      place(boarding);
    },
  };
}
