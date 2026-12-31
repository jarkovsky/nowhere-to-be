// The branch line: ballast, sleepers and rails from the buffer stop at the
// halt, over the level crossing and up the cutting to a stone tunnel portal.
// The crossing has Czech-style warning lights (two red lamps that flash in
// turn while a train is near, and a white lamp that blinks slowly while the
// way is clear) and red-and-white half barriers.
import * as THREE from 'three';
import { RAILWAY, HALT, LEVEL_CROSSING, ROAD, ROAD_HALF_WIDTH } from '../layout.js';
import { CROSSING_REACH, railLevel, terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { LANE } from '../../vehicles/traffic.js';
import { fileOf } from '../../vehicles/modelled.js';
import { framer } from './frame.js';
import { placeMesh, raise } from './raised.js';
import { Faces, WINDOWS, addBench, addWallLamp, addWindow, blockGeometry } from './house.js';
import { glowOf } from '../windowlight.js';
import { roofOverBox } from '../roofs.js';
import { createPosedMesh } from '../posed.js';
import { penetration } from '../../core/collision.js';
import { runToEnd } from '../../core/slices.js';

/** Height of the top of the rails above the bed. The train's wheels stand on it. */
export const RAIL_TOP = 0.4;
const GAUGE = 1.435;
const BALLAST = '#9a958b';
const SLEEPER = '#6f5c4a';
const RAIL = '#8a867e';
const STONE = '#b3ab98';

/** A way to find a point beside a line: `along` metres along it, `side` metres to its right, `up` above the bed. */
export function tracksideOf(line, level) {
  return (along, side = 0, up = 0) => {
    const p = line.offset(along, side);
    return { x: p.x, y: level(along) + up, z: p.z, ry: Math.atan2(p.dx, p.dz) };
  };
}

const trackside = tracksideOf(RAILWAY, railLevel);

/**
 * Ballast, sleepers and two rails along `line` from `from` to `to` metres, at the heights `level`
 * gives. `skip(s)` leaves out the ballast and sleepers where it is true (the rails go on): where a
 * road crosses, which has panels laid instead (see layPanels); `skipRails(s)` leaves out the rails. Each of the three can be left out,
 * and the ballast and the rails are cut in lengths of `step` metres, which can be longer on a line
 * that is only seen from far off.
 */
export const layTrack = (parts, line, level, options) => runToEnd(layTrackSlices(parts, line, level, options));

/** The same, yielding every few hundred pieces so the game can lay it a slice at a time (see core/slices.js). */
export function* layTrackSlices(
  parts,
  line,
  level,
  {
    from = 0,
    to = line.length,
    skip = () => false,
    skipRails = () => false,
    ballast = true,
    sleepers = true,
    rails = true,
    step = 2,
  } = {},
) {
  const at = tracksideOf(line, level);
  let laid = 0;
  if (ballast) {
    for (let s = from; s < to; s += step) {
      if (++laid % 200 === 0) yield 'track';
      if (skip(s + step / 2)) continue;
      // Ballast in short lengths, so it follows the curves and the climb.
      const a = at(s);
      const b = at(Math.min(s + step + 0.1, to));
      parts.beam({ ...a, y: a.y + 0.02 }, { ...b, y: b.y + 0.02 }, 3.2, BALLAST, 0.3);
      yield 'track';
    }
  }
  if (sleepers) {
    for (let s = from + 0.4; s < to; s += 0.65) {
      if (++laid % 200 === 0) yield 'track';
      if (!skip(s)) parts.box(2.5, 0.12, 0.24, SLEEPER, at(s, 0, 0.22));
    }
  }
  if (rails) {
    const length = Math.max(1, step / 2);
    for (const side of [-GAUGE / 2, GAUGE / 2]) {
      for (let s = from; s < to; s += length) {
        if (++laid % 200 === 0) yield 'track';
        if (skipRails(s + length / 2)) continue;
        const a = at(s, side, RAIL_TOP - 0.07);
        const b = at(Math.min(s + length, to), side, RAIL_TOP - 0.07);
        parts.beam(a, b, 0.1, RAIL, 0.14);
      }
    }
  }
}

/** Rubber panels between and beside the rails where a road crosses `line` at `s`, `reach` metres either way along it. */
export function layPanels(parts, line, s, reach) {
  const at = tracksideOf(line, () => 0);
  const past = s + reach;
  for (let along = s - reach; along < past; along += 1) {
    for (const [side, width] of [
      [0, GAUGE - 0.16],
      [-GAUGE / 2 - 0.5, 0.8],
      [GAUGE / 2 + 0.5, 0.8],
    ]) {
      const a = at(along, side);
      // The last stops where the crossing does, not past it where the trail is lower.
      const b = at(Math.min(along + 1, past), side);
      a.y = terrainHeight(a.x, a.z) + 0.1;
      b.y = terrainHeight(b.x, b.z) + 0.1;
      parts.beam(a, b, width, '#4c4f4a', 0.12);
    }
  }
}

function buildTrack(parts) {
  const onRoad = s => Math.abs(s - LEVEL_CROSSING.s) < CROSSING_REACH;
  layTrack(parts, RAILWAY, railLevel, { skip: onRoad });
  layPanels(parts, RAILWAY, LEVEL_CROSSING.s, CROSSING_REACH);
}

function buildBufferStop(parts, obstacles) {
  const at = (side, up, extra = {}) => ({ ...trackside(-0.6, side, up), ...extra });
  for (const side of [-0.7, 0.7]) parts.box(0.25, 1.1, 0.25, '#5d5f58', at(side, 0.7));
  for (let i = 0; i < 4; i++) {
    parts.box(0.52, 0.4, 0.3, i % 2 ? '#f2efe6' : '#c8302a', at(-0.78 + i * 0.52, 1.3));
  }
  const p = trackside(-0.6);
  obstacles.push({ x: p.x, z: p.z, radius: 1.3 });
}

/**
 * The halt where its model is there (models/halt.py): the platform laid in lengths of two metres,
 * the shelter and the two lamps. False where it is not, and the halt is built in code.
 */
function modelledHalt(parts, shelter, edge) {
  const found = fileOf('halt');
  if (!found) return false;
  const { from, to, side } = HALT;
  // Everything looks across the platform at the line.
  const stand = (place, only) =>
    raise(
      found,
      { parts },
      { ...place, ry: place.ry + (side * Math.PI) / 2 },
      { only, bright: name => (name === 'glow.pane' ? 0.7 : 1) },
    );
  for (let s = from + 1; s < to; s += 2) {
    // Each length climbs as the line does.
    const climb = railLevel(s + 1) - railLevel(s - 1);
    stand({ ...trackside(s, edge, 0.755), rz: Math.atan((-side * climb) / 2) }, ['platform']);
  }
  stand(shelter, ['walls', 'glow', 'glow.pane']);
  for (const s of [from + 3, to - 3]) stand(trackside(s, side * 3.9, 0.75), ['post', 'glow.post']);
  return true;
}

/** The halt built in code, for where there is no model. */
function plainHalt(parts, { at }, shelter, edge) {
  const { from, to, side } = HALT;
  const width = 3;
  const middle = side * (1.75 + width / 2);
  for (let s = from; s < to; s += 2) {
    const a = trackside(s, middle, 0.38);
    const b = trackside(Math.min(s + 2.05, to), middle, 0.38);
    parts.beam(a, b, width, '#b7b2a6', 0.75);
    parts.beam(
      trackside(s, edge + side * 0.2, 0.77),
      trackside(Math.min(s + 2.05, to), edge + side * 0.2, 0.77),
      0.25,
      '#f1ede2',
      0.03,
    );
  }
  // The shelter, of brick.
  // Local Z runs along the line and local X points to its left, so `out` points away from the track.
  const out = -side;
  const back = out * 0.9;
  // Its walls are darker towards the platform and under the roof, and the roof is dark underneath.
  parts.add(blockGeometry(0.3, 4.45, 0, 2.5), '#b8664a', at(back, 0, 0));
  for (const lz of [-2.1, 2.1]) parts.add(blockGeometry(1.5, 0.25, 0, 2.5), '#b8664a', at(back - out * 0.9, 0, lz));
  const pieces = new Faces();
  pieces.box([-1.3, -0.09, -2.5], [1.3, 0.09, 2.5], '#5d4a3e', { shade: h => (h < 0 ? 0.6 : 1) });
  pieces.box([-1.36, -0.13, -2.56], [-1.24, 0.13, 2.56], '#e4dccb');
  pieces.box([1.24, -0.13, -2.56], [1.36, 0.13, 2.56], '#e4dccb');
  parts.add(pieces.geometry(), null, at(back - out * 0.7, 2.6, 0, { rz: out * 0.12 }));
  // The bench faces the line, under a lamp on the back wall.
  const facing = { ry: shelter.ry - (out * Math.PI) / 2 };
  addBench(parts, at(back - out * 0.15, 0, -0.5, facing), { width: 2.6 });
  addWallLamp(parts, at(back - out * 0.15, 2.2, -0.5, facing));
  parts.box(0.06, 1, 0.8, '#e8c53a', at(back - out * 0.17, 1.55, 1.65)); // timetable
  // A window in the back wall, over the bench, where the lamp shows from the lane.
  const pane = { width: 0.9, height: 0.75, style: WINDOWS.shed };
  addWindow(parts, at(back + out * 0.15, 1.5, 0.6, { ry: shelter.ry + (out * Math.PI) / 2 }), { ...pane, lit: true });
  addWindow(parts, at(back - out * 0.15, 1.5, 0.6, facing), { ...pane, lit: false });
  // A lamp at each end of the platform, lit at night.
  const head = new Faces();
  head.box([-0.25, 0.02, -0.15], [0.25, 0.14, 0.15], '#4f5a55');
  head.box([-0.2, -0.06, -0.11], [0.2, 0.02, 0.11], '#e9e2c6', { glow: glowOf(1, 0) });
  for (const s of [from + 3, to - 3]) {
    const lamp = trackside(s, side * 3.9, 0.75);
    parts.add(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 6), '#4f5a55', { ...lamp, y: lamp.y + 1.8 });
    parts.add(head.geometry(), null, { ...lamp, y: lamp.y + 3.54 });
  }
}

function buildHalt(parts, obstacles) {
  const { from, to, side } = HALT;
  const edge = side * 1.75; // the platform edge, just clear of the train
  // The shelter at the back of the platform, with a bench and a timetable.
  const shelter = trackside((from + to) / 2, side * 4.3, 0.75);
  const frame = framer({ x: shelter.x, z: shelter.z, rotation: shelter.ry }, shelter.y);
  if (!modelledHalt(parts, shelter, edge)) plainHalt(parts, frame, shelter, edge);
  const { local } = frame;
  const width = 3;
  const middle = side * (1.75 + width / 2);
  // Local Z runs along the line and local X points to its left, so `out` points away from the track.
  const out = -side;
  const back = out * 0.9;
  // The platform and shelter are solid.
  const a = trackside(from, middle);
  const b = trackside(to, middle);
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: width / 2 });
  obstacles.push({ ...local(back - out * 0.7, 0), radius: 2.3 });
  // Under its roof, between its ends, the rain and snow keep off the bench (see world/roofs.js).
  const floor = shelter.y;
  return roofOverBox({
    ...local(back - out * 0.8, 0),
    halfX: 0.8,
    halfZ: 1.95,
    rotation: shelter.ry,
    floor,
    height: () => floor + 2.35,
  });
}

function buildPortal(parts, obstacles) {
  const end = RAILWAY.length;
  const mouth = trackside(end);
  // Local Z runs into the hill.
  const { at, local } = framer({ x: mouth.x, z: mouth.z, rotation: mouth.ry }, mouth.y);
  const walls = [];
  const span = 3.4; // half the width of the bore
  const depth = 12; // the headwall reaches back under the hillside, over the end of the cutting
  // A stone headwall either side of the bore and over it, with wing walls holding back the cutting.
  for (const side of [-1, 1]) {
    parts.box(5, 11.5, depth, STONE, at(side * (span + 2.5), 4.75, depth / 2));
    parts.box(3, 7, 1.6, STONE, at(side * (span + 6.4), 2.5, 0.4, { ry: mouth.ry - side * 0.55 }));
    walls.push(
      {
        ...local(side * (span + 2.5), depth / 2),
        halfX: 2.7,
        halfZ: depth / 2 + 0.2,
        rotation: mouth.ry,
        radius: 0,
        tall: 10,
      },
      {
        ...local(side * (span + 6.4), 0.4),
        halfX: 1.7,
        halfZ: 1,
        rotation: mouth.ry - side * 0.55,
        radius: 0,
        tall: 6,
      },
    );
  }
  parts.box(span * 2, 4.6, depth, STONE, at(0, 8.2, depth / 2));
  // A round arch of darker voussoirs round the opening, and a coping along the top.
  for (let k = 0; k <= 8; k++) {
    const a = (k / 8) * Math.PI;
    parts.box(1.2, 0.7, 0.4, '#8f877a', at(Math.cos(a) * span, 4.3 + Math.sin(a) * 1.8, -0.1, { rz: a - Math.PI / 2 }));
  }
  for (const side of [-1, 1]) parts.box(0.6, 4.6, 0.4, '#8f877a', at(side * (span + 0.2), 2, -0.1));
  parts.box(span * 2 + 10.6, 0.5, 1.2, '#8f877a', at(0, 10.7, 0.4)); // coping
  parts.box(span * 2 + 10, 0.3, depth - 1, '#a3ad80', at(0, 10.65, depth / 2 + 0.5)); // turf on top
  // Inside: dark walls and roof, and darkness just inside the headwall. The train runs on into it.
  const dark = 5;
  for (const side of [-1, 1]) parts.box(0.3, 7, dark, '#2a2d2a', at(side * (span - 0.1), 3.3, dark / 2));
  parts.box(span * 2, 0.3, dark, '#2a2d2a', at(0, 5.9, dark / 2));
  parts.box(span * 2, 7, 0.3, '#0c0d0c', at(0, 3.3, dark));
  const a = local(-span - 2, 1);
  const b = local(span + 2, 1);
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.8 }, ...walls);
}

/** The valley's crossing: the trail over the branch line. */
const VALLEY_CROSSING = {
  line: RAILWAY,
  road: ROAD,
  roadS: LEVEL_CROSSING.roadS,
  halfWidth: ROAD_HALF_WIDTH,
  verge: 1.2,
  lanes: [-LANE, LANE],
};

/** How far a barrier is down when it turns solid, and from then on comes down whatever is under it. */
const SOLID = 0.7;

/** True if (x, z) is inside the convex outline `corners` (in order round it) or within `margin` of it. */
function nearOutline(x, z, corners, margin) {
  let inside = true;
  let sign = 0;
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const cross = ex * (z - a.z) - ez * (x - a.x);
    if (cross !== 0) {
      if (sign && Math.sign(cross) !== sign) inside = false;
      sign ||= Math.sign(cross);
    }
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)));
    if (Math.hypot(x - a.x - ex * t, z - a.z - ez * t) < margin) return true;
  }
  return inside;
}

/**
 * True if anything in `cover` stands under a barrier, whose arm lies along the capsule `arm` when
 * down. `cover.outline` is the car's footprint (see footprint in game.js): its four corners, front
 * pair then back pair, and the two back corners of its trailer, if it has one.
 */
function underArm(arm, { outline = [], solids = [] }) {
  const shapes = [];
  if (outline.length >= 4) shapes.push([outline[0], outline[1], outline[3], outline[2]]);
  if (outline.length >= 6) shapes.push([outline[2], outline[3], outline[5], outline[4]]);
  const length = Math.hypot(arm.bx - arm.ax, arm.bz - arm.az);
  const steps = Math.max(2, Math.ceil(length / 0.25));
  for (let k = 0; k <= steps; k++) {
    const x = arm.ax + ((arm.bx - arm.ax) * k) / steps;
    const z = arm.az + ((arm.bz - arm.az) * k) / steps;
    if (shapes.some(corners => nearOutline(x, z, corners, 0.3))) return true;
    if (solids.some(solid => penetration(x, z, 0.3, solid))) return true;
  }
  return false;
}

/**
 * The crossing's warning lights and barriers, where `road` crosses `line` (`crossing.roadS` metres
 * along the road): each approach has a signal on its right-hand verge, `verge` metres outside the
 * edge of the road, with a half barrier that lowers across its own lane. The barriers are one
 * mesh that is posed afresh as they move (with the posts too, if `fold`), and the lamps of each
 * phase are a mesh of their own.
 * `lanes` are the offsets of the lanes traffic waits in.
 */
export function buildCrossing(scene, parts, obstacles, crossing = VALLEY_CROSSING) {
  const { line, road, roadS, halfWidth, verge, lanes, fold = false } = crossing;
  const red = [0, 1].map(
    () => new THREE.MeshLambertMaterial({ color: '#5a1d16', emissive: '#ff3a1c', emissiveIntensity: 0 }),
  );
  const white = new THREE.MeshLambertMaterial({ color: '#cfd2cc', emissive: '#f4f7ff', emissiveIntensity: 0 });
  const lamps = [new PartsBuilder(), new PartsBuilder(), new PartsBuilder()];
  const [redLamp, whiteLamp] = [
    new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12),
    new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12),
  ];
  redLamp.rotateX(Math.PI / 2);
  whiteLamp.rotateX(Math.PI / 2);
  const arms = [];
  const reach = halfWidth + verge;
  for (const direction of [1, -1]) {
    // Stand back far enough to be clear of the line, whatever the crossing angle.
    let along = 4;
    let spot;
    do {
      spot = road.offset(roadS - direction * along, direction * reach);
      along += 0.5;
    } while (line.nearest(spot.x, spot.z).distance < 4.2 && along < 20);
    const y = terrainHeight(spot.x, spot.z);
    // The signal faces oncoming traffic.
    const facing = Math.atan2(-spot.dx * direction, -spot.dz * direction) + Math.PI;
    const { at, local } = framer({ x: spot.x, z: spot.z, rotation: facing }, y);
    parts.add(new THREE.CylinderGeometry(0.1, 0.12, 4.4, 8), '#a9ada7', at(0, 2.2, 0));
    // The cross: two red-and-white boards.
    for (const tilt of [0.6, -0.6]) {
      for (let k = -2; k <= 2; k++) {
        const r = k * 0.3;
        parts.box(0.3, 0.2, 0.05, k % 2 ? '#f2efe6' : '#c8302a', {
          ...at(Math.cos(tilt) * r, 4.15 + Math.sin(tilt) * r, -0.12),
          rz: tilt,
        });
      }
    }
    parts.box(1, 0.5, 0.25, '#202321', at(0, 3.45, -0.05)); // lamp housing
    parts.box(0.36, 0.36, 0.2, '#202321', at(0, 3.02, -0.05));
    for (const [k, lx] of [
      [0, -0.25],
      [1, 0.25],
    ]) {
      lamps[k].add(redLamp, '#ffffff', { ...at(lx, 3.45, -0.2), ry: facing });
    }
    lamps[2].add(whiteLamp, '#ffffff', { ...at(0, 3.02, -0.17), ry: facing });
    obstacles.push({ x: spot.x, z: spot.z, radius: 0.35 });

    // The barrier pivots on a post beside the signal and reaches almost to the middle of the road,
    // which is along the signal's local +X.
    const base = local(0.6, 0);
    parts.box(0.5, 1.3, 0.5, '#a9ada7', { x: base.x, y: y + 0.65, z: base.z, ry: facing });
    const length = reach - 0.6 - 0.5;
    const stripes = new PartsBuilder();
    for (let i = 0; i < 9; i++) {
      stripes.box(length / 9, 0.12, 0.08, i % 2 ? '#f2efe6' : '#c8302a', { x: 0.3 + (i + 0.5) * (length / 9) });
    }
    // Where the arm reaches when it is down, for collisions.
    const tip = local(0.9 + length, 0);
    arms.push({
      geometry: stripes.geometry(),
      pivot: new THREE.Matrix4()
        .makeTranslation(base.x, y + 1.15, base.z)
        .multiply(new THREE.Matrix4().makeRotationY(facing)),
      collider: { ax: base.x, az: base.z, bx: tip.x, bz: tip.z, radius: 0.2 },
    });
  }
  // With `fold`, what stands still (the posts and the signals) is drawn with the barriers, in one call.
  const barriers = createPosedMesh([...arms.map(arm => arm.geometry), ...(fold ? [parts.geometry()] : [])]);
  scene.add(barriers.mesh);
  const lit = [red[0], red[1], white];
  lamps.forEach((builder, k) => {
    const mesh = builder.mesh({ material: lit[k], castShadow: false, receiveShadow: false });
    scene.add(mesh);
  });
  const lift = new THREE.Matrix4();
  // How far each barrier is down: 0 is up, 1 is down. Past SOLID it is solid, and stays down.
  const lowered = arms.map(() => 0);
  const pose = () =>
    arms.forEach((arm, i) =>
      barriers.place(
        i,
        lift.makeRotationZ((1 - Math.min(1, lowered[i] * 1.25)) * (Math.PI / 2)).premultiply(arm.pivot),
      ),
    );
  pose();
  if (fold) barriers.place(arms.length, new THREE.Matrix4());
  barriers.flush();

  // Traffic waits short of the crossing in both lanes.
  const blockers = lanes.map(side => road.offset(roadS, side));
  let closedFor = 0;
  let time = 0;
  return {
    blockers: () => (lowered.some(down => down > 0.05) ? blockers : []),
    colliders: () => arms.filter((_, i) => lowered[i] > SOLID).map(arm => arm.collider),
    /**
     * `cover` is what a barrier must not come down on: `outline`, the corners of the car and its
     * trailer (see underArm), and `solids`, obstacles such as a trailer left standing or a load put down.
     */
    update(dt, closed, cover = null) {
      time += dt;
      closedFor = closed ? closedFor + dt : 0;
      // The barriers wait for the lights to flash for a few seconds before coming down, and one
      // that is not yet down goes back up while something stands under it, as a real one waits.
      arms.forEach((arm, i) => {
        const closing = closedFor > 3 && (lowered[i] > SOLID || !cover || !underArm(arm.collider, cover));
        lowered[i] = Math.max(0, Math.min(1, lowered[i] + (closing ? dt / 4 : -dt / 3)));
      });
      pose();
      barriers.flush();
      const flash = Math.floor(time * 2) % 2;
      red[0].emissiveIntensity = closed && flash === 0 ? 1.6 : 0;
      red[1].emissiveIntensity = closed && flash === 1 ? 1.6 : 0;
      white.emissiveIntensity = !closed && Math.floor(time * 1.2) % 2 === 0 ? 1.1 : 0;
    },
  };
}

export function buildRailway(scene, obstacles) {
  const parts = new PartsBuilder();
  buildTrack(parts);
  buildBufferStop(parts, obstacles);
  const halt = buildHalt(parts, obstacles);
  buildPortal(parts, obstacles);
  const crossing = buildCrossing(scene, parts, obstacles);
  scene.add(placeMesh(parts));
  /** The halt's shelter, which keeps off the rain and snow only (see landmarks/index.js). */
  crossing.shelters = [halt];
  return crossing;
}
