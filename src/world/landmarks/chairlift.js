// The chair lift (LIFT in alpine.js): from its station beside the hotel up to its station on a
// shoulder under the north-west ridge. The cable runs round a big wheel under the roof of each
// station, up the line on one side and down on the other, over the sheaves of six steel pylons,
// sagging a little between them; the chairs hang from it and go round with it, calmly, some of
// those going up with a skier or two on them. The wheels turn with it. It runs by day, and once
// the last skier is up it stops for the night.
import * as THREE from 'three';
import { damp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, bevelledBox, gableEnds, gableRoof, smoothColorMaterial } from '../build.js';
import { FAR, farFigure, figure, lookFrom, measuresOf, sitting } from '../people.js';
import { createGlowMaterial, TRIM } from './footkit.js';
import { createRig, pose } from './rig.js';
import { LIFT } from '../alpine.js';
import { roofOverBox } from '../roofs.js';

const STEEL = '#a7adb3';
const STEEL_DARK = '#6d7378';
const CONCRETE = '#a29e94';
const ROPE = '#2b2b2d';
const SNOW = '#eef4fb';
const WOOD = '#6a4a34';
const ROOF = '#7a2f26';

const soft = (parts, width, height, depth, color, transform, cut = 0.12) =>
  parts.add(bevelledBox(width, height, depth, Math.min(cut, Math.min(width, height, depth) / 3)), color, transform);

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

/** A chair, round the grip on the cable at its origin, facing +Z, the way it goes. */
function chairGeometry() {
  const parts = new PartsBuilder({ bevel: 0.03 });
  const seat = -LIFT.drop;
  parts.box(0.22, 0.26, 0.5, STEEL_DARK, { y: 0.02 });
  parts.beam({ x: 0, y: -0.05, z: 0 }, { x: 0, y: -0.45, z: -0.42 }, 0.08, STEEL);
  parts.box(0.08, 1.45, 0.08, STEEL, { y: -1.175, z: -0.42 });
  parts.box(1.36, 0.08, 0.08, STEEL, { y: seat + 0.55, z: -0.42 });
  for (const side of [-1, 1]) {
    parts.box(0.06, 0.55, 0.06, STEEL, { x: side * 0.66, y: seat + 0.28, z: -0.38 });
    parts.box(0.06, 0.06, 0.6, STEEL, { x: side * 0.66, y: seat + 0.32, z: -0.1 });
  }
  parts.box(1.3, 0.09, 0.5, '#2f5d94', { y: seat, z: -0.08 });
  parts.box(1.3, 0.5, 0.08, '#2f5d94', { y: seat + 0.28, z: -0.34, rx: -0.12 });
  // The safety bar, up, and its footrest.
  parts.box(1.3, 0.05, 0.05, STEEL_DARK, { y: seat + 0.95, z: 0.2 });
  parts.beam({ x: 0, y: seat + 0.95, z: 0.2 }, { x: 0, y: seat + 0.55, z: -0.4 }, 0.05, STEEL_DARK);
  return parts.geometry();
}

/** How high a seat the skiers sit as on: their thighs level, their shins hanging. */
const SEAT = 0.45;

/**
 * A skier sitting on a chair, round its grip as the chair is, dressed as `look` says (see lookFrom
 * in ../people.js): skis on the boots, the poles across the lap. Returns the skier whole and the
 * same from far off, a few blocks and the skis.
 */
function riderGeometries(look) {
  // The hips are over the middle of the seat, whose top is this far under the grip.
  const sat = new THREE.Matrix4().makeTranslation(0, -LIFT.drop + 0.045 - SEAT, -0.16);
  const measures = measuresOf(look.build);
  if (!measures) return null;
  // The boots hang this far out before the seat and this far under it.
  const [out, under] = [measures.hip - measures.knee - 0.16, -LIFT.drop + 0.045 - SEAT];
  const gear = whole => {
    const parts = new PartsBuilder({ bevel: whole ? 0.01 : 0 });
    for (const side of [-1, 1]) {
      parts.box(0.08, 0.025, 1.5, '#c4402f', { x: side * measures.hips, y: under - 0.005, z: out + 0.3, rx: -0.12 });
      if (!whole) continue;
      parts.beam(
        { x: side * 0.2, y: under + SEAT + 0.2, z: out - 0.2 },
        { x: side * 0.3, y: under - 0.2, z: out + 0.1 },
        0.025,
        '#9aa0a6',
      );
    }
    return parts;
  };
  const near = gear(true).add(figure(look, sitting(SEAT), { grounded: false }).geometry(), null, sat);
  const far = gear(false).add(farFigure(look, sitting(SEAT), { grounded: false }).geometry(), null, sat);
  return { near: near.geometry(), far: far.geometry() };
}

/** A bull wheel: rim, spokes and hub, turning about the upright through its middle. */
function wheelGeometry() {
  const parts = new PartsBuilder();
  const r = LIFT.gauge / 2;
  const sides = 16;
  for (let k = 0; k < sides; k++) {
    const a = ((k + 0.5) / sides) * Math.PI * 2;
    parts.box(0.22, 0.3, ((Math.PI * 2 * (r + 0.05)) / sides) * 1.02, '#3d4a57', {
      x: Math.cos(a) * (r + 0.05),
      z: Math.sin(a) * (r + 0.05),
      ry: -a,
    });
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    parts.box(0.1, 0.1, r * 2 - 0.2, '#c9a23a', { ry: a, y: 0.02 });
  }
  parts.add(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 10), STEEL_DARK);
  return parts.geometry();
}

/**
 * A station: the wheel under a pitched roof on four legs, a wooden deck where the skiers get on or
 * off under the up line, and the liftman's hut beside it. Its own frame faces out along the line,
 * the wheel's middle at its origin, `deck` the side of it (+1 its left, -1 its right) the up line
 * runs on.
 */
function station(parts, glow, frame, y, deck, top) {
  const r = LIFT.gauge / 2;
  const h = LIFT.station;
  const p = (lx, lz) => frame.at(lx, lz);
  const put = (lx, ly, lz, extra = {}) => ({ ...p(lx, lz), y: y + ly, ry: frame.rotation, ...extra });
  // The concrete under it, and the deck under the line the skiers get on or off.
  parts.box(7.8, 1.4, 8.2, CONCRETE, put(0, -0.5, 0.6));
  const deckTop = h - LIFT.drop - 0.5;
  parts.box(2.6, deckTop + 0.8, 5.2, WOOD, put(deck * r, (deckTop - 0.8) / 2, 2.0));
  soft(parts, 2.5, 0.12, 5.1, SNOW, put(deck * r, deckTop + 0.04, 2.0), 0.05);
  for (let k = 0; k < 4; k++) {
    const rise = deckTop * (1 - (k + 1) / 5);
    parts.box(2.2, rise + 0.8, 0.45, WOOD, put(deck * r, (rise - 0.8) / 2, -0.82 - k * 0.45));
  }
  if (top) {
    // At the top, a ramp of snow on from the end of the deck for the skiers to slide off down.
    const tilt = Math.atan2(deckTop, 4.4);
    const [mid, rise] = [4.6 + 2.2, deckTop / 2];
    soft(
      parts,
      2.5,
      1.0,
      4.8,
      SNOW,
      put(deck * r, rise - 0.5 * Math.cos(tilt), mid - 0.5 * Math.sin(tilt), { rx: tilt }),
      0.3,
    );
  }
  // The legs, the roof over the wheel, and the column the wheel hangs from.
  const legs = [
    [-3.7, -3.5],
    [3.7, -3.5],
    [-3.7, 2.6],
    [3.7, 2.6],
  ];
  for (const [lx, lz] of legs) {
    parts.box(0.36, h + 1.3, 0.36, STEEL, put(lx, (h + 1.3) / 2, lz));
  }
  for (const lx of [-3.7, 3.7]) parts.box(0.3, 0.3, 6.5, STEEL, put(lx, h + 1.15, -0.45));
  for (const lz of [-3.5, 2.6, -0.45]) parts.box(7.7, 0.3, 0.3, STEEL, put(0, h + 1.15, lz));
  parts.box(0.4, 1.0, 0.4, STEEL_DARK, put(0, h + 0.62, 0));
  const eave = h + 1.3;
  const ridge = eave + 1.6;
  const centre = p(0, -0.45);
  parts.add(gableRoof(8.0, 6.6, eave, ridge, 0.5, 0.16), ROOF, { ...centre, y, ry: frame.rotation });
  parts.add(gableEnds(8.0, 6.6, eave, ridge), STEEL_DARK, { ...centre, y, ry: frame.rotation });
  parts.add(gableRoof(8.0, 6.6, eave + 0.16, ridge + 0.16, 0.62, 0.32), SNOW, { ...centre, y, ry: frame.rotation });
  // The liftman's hut, on the side away from the deck, its window to the line.
  const side = -deck * 5.3;
  parts.box(2.4, 2.6, 2.6, WOOD, put(side, 1.3, 0.4));
  parts.box(2.4 + 0.3, 1.6, 2.6 + 0.3, CONCRETE, put(side, -0.6, 0.4));
  parts.add(gableRoof(2.4, 2.6, 2.6, 3.4, 0.3, 0.12), '#4a3a30', { ...p(side, 0.4), y, ry: frame.rotation });
  parts.add(gableEnds(2.4, 2.6, 2.6, 3.4), WOOD, { ...p(side, 0.4), y, ry: frame.rotation });
  parts.add(gableRoof(2.4, 2.6, 2.72, 3.52, 0.4, 0.26), SNOW, { ...p(side, 0.4), y, ry: frame.rotation });
  const facing = frame.rotation + deck * (Math.PI / 2);
  const window = put(side + deck * 1.21, 1.55, 0.4, { ry: facing });
  glow.box(1.3, 0.8, 0.04, '#ffffff', window);
  parts.box(1.5, 1.0, 0.03, TRIM, { ...put(side + deck * 1.2, 1.55, 0.4), ry: facing });
  parts.box(0.9, 1.9, 0.06, '#4a3a30', put(side, 0.95, 0.4 + 1.31));
  return { deckTop };
}

/** A pylon: a steel tower on its concrete foot, a crossarm across the top and the sheaves the cable runs over. */
function pylon(parts, { x, z, d }, y0) {
  const ry = LIFT.rotation;
  const r = LIFT.gauge / 2;
  const top = LIFT.cableY(d);
  const at = s => ({ x: x + LIFT.side.x * s, z: z + LIFT.side.z * s });
  parts.box(1.5, 1.2, 1.5, CONCRETE, { x, y: y0 - 0.3, z, ry });
  const rise = top - y0;
  parts.add(new THREE.CylinderGeometry(0.28, 0.4, rise + 0.6, 8), STEEL, { x, y: y0 + (rise + 0.6) / 2, z });
  parts.box(LIFT.gauge + 1.4, 0.34, 0.4, STEEL, { ...at(0), y: top + 0.75, ry });
  for (const s of [-r, r]) {
    parts.box(0.18, 0.5, 0.22, STEEL_DARK, { ...at(s), y: top + 0.45, ry });
    parts.box(0.26, 0.24, 1.9, STEEL_DARK, { ...at(s), y: top + 0.18, ry });
    for (const k of [-0.6, 0, 0.6]) {
      parts.add(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 8), '#c9a23a', {
        x: at(s).x + LIFT.along.x * k,
        y: top + 0.1,
        z: at(s).z + LIFT.along.z * k,
        ry,
        rz: Math.PI / 2,
      });
    }
  }
  // A ladder up it, and a little platform under the arm.
  for (let k = 0; k * 0.5 < rise - 0.6; k++) {
    const y = y0 + 0.7 + k * 0.5;
    // Against the tower, which narrows as it rises.
    const out = 0.4 - (0.12 * (y - y0)) / (rise + 0.6) + 0.01;
    parts.box(0.3, 0.04, 0.04, STEEL_DARK, { x: x + LIFT.along.x * out, y, z: z + LIFT.along.z * out, ry });
  }
  parts.box(LIFT.gauge + 0.6, 0.06, 0.7, STEEL_DARK, { ...at(0), y: top + 0.5, ry });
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
  const parts = new PartsBuilder({ bevel: 0.03 });
  const glow = new PartsBuilder();
  const framed = (origin, rotation) => {
    const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
    return { rotation, at: (lx, lz) => ({ x: origin.x + lx * cos + lz * sin, z: origin.z - lx * sin + lz * cos }) };
  };
  const yBottom = terrainHeight(bottom.x, bottom.z);
  const yTop = terrainHeight(top.x, top.z);
  // Each station faces out along the line: the up line on the bottom one's right, the top one's left.
  const bottomFrame = framed(bottom, LIFT.rotation);
  const topFrame = framed(top, LIFT.rotation + Math.PI);
  station(parts, glow, bottomFrame, yBottom, -1, false);
  yield 'station';
  station(parts, glow, topFrame, yTop, 1, true);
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
  const lit = createGlowMaterial();
  const glowMesh = glow.mesh({ material: lit, castShadow: false });
  group.add(glowMesh);
  yield 'mesh';

  // The wheels, turning with the cable.
  const wheels = createRig([wheelGeometry(), wheelGeometry()], { castShadow: false });
  wheels.mesh.name = 'chairlift-wheels';
  group.add(wheels.mesh);
  yield 'wheels';

  // The chairs, and the skiers on some of those going up: two jackets, each a mesh of its own.
  const loop = cableLoop();
  const count = Math.round(loop.total / LIFT.spacing);
  const spacing = loop.total / count;
  const chairs = new THREE.InstancedMesh(
    chairGeometry(),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    count,
  );
  chairs.name = 'chairlift-chairs';
  chairs.castShadow = true;
  group.add(chairs);
  /** Who sits on each chair going up: nobody, one on the left, one on the right or two. */
  const SEATS = [3, 0, 1, 0, 2, 0, 3, 1, 0, 0, 2, 0, 1, 3, 0];
  const seats = Array.from({ length: count }, (_, i) => SEATS[i % SEATS.length]);
  yield 'chairs';
  // Two skiers, one for each seat of a chair: each drawn as often as there are chairs with that seat taken,
  // whole on the chairs near the player and as the far shape on the others.
  const riders = [
    {
      look: lookFrom({ role: 'skier', jacket: '#c4402f', trousers: '#3a3f4a', hat: '#2f5d94', beard: true }),
      seat: 1,
      offset: 0.33,
    },
    {
      look: lookFrom({
        role: 'skier',
        build: 'woman',
        hairstyle: 'long',
        jacket: '#e0b23a',
        trousers: '#3a3f4a',
        hat: '#c4402f',
      }),
      seat: 2,
      offset: -0.33,
    },
  ].flatMap(kind => {
    const made = riderGeometries(kind.look);
    if (!made) return [];
    const on = seats.flatMap((mask, i) => (mask & kind.seat ? [i] : []));
    const drawn = geometry => {
      const instanced = new THREE.InstancedMesh(geometry, smoothColorMaterial, on.length);
      instanced.name = 'chairlift-skiers';
      instanced.castShadow = true;
      group.add(instanced);
      return instanced;
    };
    return [{ ...kind, on, mesh: drawn(made.near), far: drawn(made.far), distant: on.map(() => false) }];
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

  function place(boarding, eye = null) {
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
        kind.mesh.setMatrixAt(k, hidden);
        kind.far.setMatrixAt(k, hidden);
        if (!loaded[i]) return;
        seatShift.makeTranslation(kind.offset, 0, 0);
        matrix.multiplyMatrices(chairMatrices[i], seatShift);
        // A skier goes over to the far shape a little further off than they come back from it.
        const away = eye ? Math.hypot(matrix.elements[12] - eye.x, matrix.elements[14] - eye.z) : 0;
        kind.distant[k] = away > FAR * (kind.distant[k] ? 0.96 : 1.04);
        (kind.distant[k] ? kind.far : kind.mesh).setMatrixAt(k, matrix);
      });
      kind.mesh.instanceMatrix.needsUpdate = true;
      kind.far.instanceMatrix.needsUpdate = true;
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
  // The far shapes are drawn wherever the whole skiers are.
  for (const kind of riders) {
    kind.far.boundingSphere = kind.mesh.boundingSphere.clone();
    kind.far.boundingBox = kind.mesh.boundingBox.clone();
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
    /** `eye` is where the player is ({ x, z }): skiers far from there are their far shapes. */
    update(dt, night, eye = null) {
      // It runs by day, and on into the dusk until the last skier going up has got off.
      const boarding = night < 0.35;
      const running = night < 0.5 || loaded.some(Boolean);
      speed = damp(speed, running ? LIFT.speed : 0, 0.6, dt);
      if (speed < 0.01 && !running) speed = 0;
      travelled += speed * dt;
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.4;
      place(boarding, eye);
    },
  };
}
