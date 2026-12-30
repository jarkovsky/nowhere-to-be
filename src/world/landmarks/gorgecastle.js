// The castle on the crag where the reservoir's arms meet (GORGE.castle), after the old royal castles
// on their rocks above the Vltava: a curtain wall of pale warm stone round a cobbled courtyard, with
// a wall-walk behind its crenellations and its foot going on down the crag; a square gate tower over
// the way in, its passage roofed with a stone lintel; the tall round keep on the wall's eastern side,
// tapering a little up to a crenellated parapet and a pointed roof; and a palace wing of two storeys
// under a tiled hipped roof along the wall south of the keep.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { GORGE } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, hipRoof, localFrame } from '../build.js';
import { roofOverBox } from '../roofs.js';

const { castle } = GORGE;
const { gate, tower } = castle;

const STONE = ['#cbbd9f', '#c4b597', '#d2c5a8', '#bfb090'];
const COPING = '#d8ccb2';
const RENDER = '#e9dfc8';
const TILE = '#93503c';
const DARK = '#3a3430';
const DOOR = '#5a4636';
const GLASS = '#46595d';
const FRAME = '#efe7d6';

/** The courtyard's level, and the curtain wall's inner and outer faces, its top, and how far down its foot goes. */
const FLOOR = castle.height;
const WALL = { inner: castle.walls - 1, outer: castle.walls + 1, top: FLOOR + 8, foot: FLOOR - 18 };
/** How high a course of the wall's stone is. */
const COURSE = 1.6;

/** The gate tower: half the width of its passage, half its width, how far out and in it reaches, the passage's height and the tower's. */
const GATE = { passage: 4, half: 6.5, out: -3.5, in: 2.5, clear: 5.5, top: FLOOR + 13 };
/** The keep: its radius at the foot and at the top of its shaft, and the shaft's top. */
const KEEP = { foot: tower.radius, top: tower.radius - 0.45, height: FLOOR + tower.height - 3 };
/** The palace wing: its inner face from the courtyard's middle, how far out it reaches into the wall, the turns round the courtyard it runs between, and its eaves and ridge. */
const WING = {
  inner: castle.radius + 0.5,
  outer: WALL.inner + 0.3,
  from: -0.6,
  to: 0.4,
  eave: FLOOR + 7.6,
  ridge: FLOOR + 10.6,
};

/** Which way round the courtyard's middle (x, z) lies, as an angle. */
const angleOf = (x, z) => Math.atan2(z - castle.z, x - castle.x);
/** The point `r` from the courtyard's middle at the angle `a`. */
const around = (r, a) => [castle.x + r * Math.cos(a), castle.z + r * Math.sin(a)];

/** The stretches of curtain wall between the gate tower and the keep, as angles round the courtyard, each into the tower at its ends. */
function stretches() {
  const at = angleOf(gate.x, gate.z);
  const keep = angleOf(tower.x, tower.z);
  // Into the gate tower beside its passage, and just into the keep.
  const [gateEnd, keepEnd] = [0.3, 0.225];
  let from = at + gateEnd;
  let toKeep = keep - keepEnd;
  while (toKeep < from) toKeep += Math.PI * 2;
  const fromKeep = toKeep + 2 * keepEnd;
  let to = at + Math.PI * 2 - gateEnd;
  while (to < fromKeep) to += Math.PI * 2;
  while (to - fromKeep > Math.PI * 2) to -= Math.PI * 2;
  return [
    [from, toKeep],
    [fromKeep, to],
  ];
}

/** Triangles for a surface, each wound to face along the direction given with it. */
function surface() {
  const positions = [];
  const triangle = (a, b, c, facing) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const along = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2];
    positions.push(...a, ...(along >= 0 ? [...b, ...c] : [...c, ...b]));
  };
  return {
    quad(a, b, c, d, facing) {
      triangle(a, b, c, facing);
      triangle(a, c, d, facing);
    },
    geometry() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

/** The colour of the wall's stone at the height `y`, `a` round the courtyard: a shade for each block of each course. */
function stone(y, a) {
  const course = Math.floor((WALL.top - y) / COURSE);
  const block = Math.floor((a * WALL.outer) / 2.6 + 1000);
  return STONE[(block * 5 + course * 3) % 4];
}

/**
 * The curtain wall: each stretch's faces in courses, outer and inner, its wall-walk on top and its
 * ends inside the towers, with its foot buried under the courtyard and the crag. The merlons along
 * its outer edge, and the obstacles along it.
 */
function curtain(faces, parts, obstacles) {
  const point = (r, a, y) => {
    const [x, z] = around(r, a);
    return [x, y, z];
  };
  for (const [from, to] of stretches()) {
    const steps = Math.ceil(((to - from) * WALL.outer) / 2.2);
    const angles = Array.from({ length: steps + 1 }, (_, k) => from + ((to - from) * k) / steps);
    for (let k = 0; k < steps; k++) {
      const [a0, a1] = [angles[k], angles[k + 1]];
      const mid = (a0 + a1) / 2;
      const outward = [Math.cos(mid), 0, Math.sin(mid)];
      const inward = [-outward[0], 0, -outward[2]];
      // Course by course down each face, the outer one down the crag and the inner one on under the courtyard.
      for (const [r, bottom, facing] of [
        [WALL.outer, WALL.foot, outward],
        [WALL.inner, WALL.foot, inward],
      ]) {
        for (let y = WALL.top; y > bottom + 0.01; y -= COURSE) {
          const low = Math.max(bottom, y - COURSE);
          faces.quad(point(r, a0, y), point(r, a1, y), point(r, a1, low), point(r, a0, low), facing);
        }
      }
      faces.quad(
        point(WALL.inner, a0, WALL.top),
        point(WALL.inner, a1, WALL.top),
        point(WALL.outer, a1, WALL.top),
        point(WALL.outer, a0, WALL.top),
        [0, 1, 0],
      );
    }
    // Its ends, inside the towers, course by course to match the faces.
    for (const [a, sign] of [
      [from, -1],
      [to, 1],
    ]) {
      const facing = [-Math.sin(a) * sign, 0, Math.cos(a) * sign];
      for (let y = WALL.top; y > WALL.foot + 0.01; y -= COURSE) {
        const low = Math.max(WALL.foot, y - COURSE);
        faces.quad(
          point(WALL.inner, a, y),
          point(WALL.outer, a, y),
          point(WALL.outer, a, low),
          point(WALL.inner, a, low),
          facing,
        );
      }
    }
    // The merlons along the outer edge, a gap between each two.
    const merlons = Math.floor(((to - from) * WALL.outer) / 2.3);
    for (let k = 0; k < merlons; k++) {
      const a = from + ((to - from) * (k + 0.5)) / merlons;
      const [x, z] = around(WALL.outer - 0.3, a);
      parts.box(1.2, 1.1, 0.6, COPING, { x, y: WALL.top + 0.55, z, ry: Math.PI / 2 - a });
    }
    // Solid all along, in short pieces round the curve.
    const pieces = Math.ceil((to - from) / 0.15);
    for (let k = 0; k < pieces; k++) {
      const [ax, az] = around(castle.walls, from + ((to - from) * k) / pieces);
      const [bx, bz] = around(castle.walls, from + ((to - from) * (k + 1)) / pieces);
      obstacles.push({ ax, az, bx, bz, radius: 1 });
    }
  }
}

/** The gate tower over the way in, its front towards the courtyard. Returns the roof over its passage. */
function gateTower(parts, obstacles) {
  const frame = localFrame(gate.x, gate.z, gate.rotation);
  const at = (lx, y, lz) => ({ ...frame(lx, lz), y, ry: gate.rotation });
  const depth = GATE.in - GATE.out;
  const mid = (GATE.in + GATE.out) / 2;
  let low = FLOOR;
  for (const lx of [-GATE.half, 0, GATE.half])
    for (const lz of [GATE.out, GATE.in]) low = Math.min(low, terrainHeight(frame(lx, lz).x, frame(lx, lz).z));
  const foot = low - 1;
  const pier = GATE.half - GATE.passage;
  const top = GATE.top;
  // The two piers either side of the passage, up into the block over it, which spans the whole tower.
  const lintel = FLOOR + GATE.clear;
  for (const side of [-1, 1]) {
    const lx = side * (GATE.passage + pier / 2);
    parts.box(pier, lintel + 0.1 - foot, depth, STONE[0], at(lx, (lintel + 0.1 + foot) / 2, mid));
    obstacles.push({ ...frame(lx, mid), halfX: pier / 2, halfZ: depth / 2, rotation: gate.rotation, radius: 0 });
  }
  parts.box(2 * GATE.half, top - lintel, depth, STONE[0], at(0, (top + lintel) / 2, mid));
  // A band of darker stone round the passage on each face, and a slot for the portcullis.
  for (const lz of [GATE.out - 0.04, GATE.in + 0.04]) {
    parts.box(2 * GATE.passage + 0.6, 0.5, 0.1, STONE[3], at(0, lintel + 0.25, lz));
    for (const side of [-1, 1])
      parts.box(0.3, GATE.clear, 0.1, STONE[3], at(side * (GATE.passage + 0.15), FLOOR + GATE.clear / 2, lz));
  }
  parts.box(2 * GATE.passage + 0.02, 0.6, 0.3, DARK, at(0, lintel - 0.3, GATE.out + 1.2));
  // Narrow windows high up, and the hipped roof.
  for (const lz of [GATE.out - 0.04, GATE.in + 0.04])
    for (const lx of [-2.2, 0, 2.2]) parts.box(0.4, 1.2, 0.1, DARK, at(lx, top - 3, lz));
  const ridge = top + 4.2;
  const rim = top - (0.4 * (ridge - top)) / (depth / 2);
  parts.add(hipRoof(2 * GATE.half + 0.8, depth + 0.8, rim, 2 * GATE.half - depth, 0, ridge), TILE, at(0, 0, mid));
  return roofOverBox({
    ...frame(0, mid),
    halfX: GATE.passage,
    halfZ: depth / 2,
    rotation: gate.rotation,
    floor: FLOOR,
    height: () => lintel,
  });
}

/** The keep: a tapering round shaft, its parapet with merlons on a ring of corbels, and its pointed roof. */
function keep(parts, obstacles) {
  let low = FLOOR;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 4)
    low = Math.min(low, terrainHeight(tower.x + KEEP.foot * Math.cos(a), tower.z + KEEP.foot * Math.sin(a)));
  const foot = low - 1;
  const shaft = KEEP.height - foot;
  const radiusAt = y => KEEP.foot + ((KEEP.top - KEEP.foot) * (y - foot)) / shaft;
  parts.add(new THREE.CylinderGeometry(KEEP.top, KEEP.foot, shaft, 16), STONE[1], {
    x: tower.x,
    y: foot + shaft / 2,
    z: tower.z,
  });
  // A band of darker stone every so often up the shaft.
  for (let y = FLOOR + 4; y < KEEP.height - 2; y += 6) {
    const r = radiusAt(y) + 0.04;
    parts.add(new THREE.CylinderGeometry(r, r, 0.35, 16), STONE[3], { x: tower.x, y, z: tower.z });
  }
  const corbels = KEEP.height + 0.3;
  parts.add(new THREE.CylinderGeometry(KEEP.top + 0.6, KEEP.top - 0.05, 0.9, 16), STONE[2], {
    x: tower.x,
    y: corbels,
    z: tower.z,
  });
  const parapet = corbels + 0.4;
  parts.add(new THREE.CylinderGeometry(KEEP.top + 0.6, KEEP.top + 0.6, 1.3, 16), STONE[0], {
    x: tower.x,
    y: parapet + 0.65,
    z: tower.z,
  });
  const walk = parapet + 1.3;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const r = KEEP.top + 0.3;
    parts.box(1, 1, 0.55, COPING, {
      x: tower.x + r * Math.cos(a),
      y: walk + 0.45,
      z: tower.z + r * Math.sin(a),
      ry: Math.PI / 2 - a,
    });
  }
  parts.add(new THREE.ConeGeometry(KEEP.top - 0.4, 7, 16), TILE, { x: tower.x, y: walk - 0.1 + 3.5, z: tower.z });
  // Slit windows up the shaft and the door high up, towards the courtyard.
  const toCourt = Math.atan2(castle.z - tower.z, castle.x - tower.x);
  for (const [y, turn] of [
    [FLOOR + 11, 0],
    [FLOOR + 16, 0.9],
    [FLOOR + 16, -0.9],
    [FLOOR + 21, 0.3],
    [FLOOR + 21, Math.PI - 0.6],
  ]) {
    const a = toCourt + turn;
    const r = radiusAt(y);
    parts.box(0.3, 1.2, 0.2, DARK, {
      x: tower.x + r * Math.cos(a),
      y,
      z: tower.z + r * Math.sin(a),
      ry: Math.PI / 2 - a,
    });
  }
  {
    const y = FLOOR + 7;
    const r = radiusAt(y);
    parts.box(1, 2, 0.2, DOOR, {
      x: tower.x + r * Math.cos(toCourt),
      y,
      z: tower.z + r * Math.sin(toCourt),
      ry: Math.PI / 2 - toCourt,
    });
  }
  obstacles.push({ x: tower.x, z: tower.z, radius: tower.radius });
}

/** The palace wing along the wall south of the keep: straight lengths round the curve, each under its own hipped roof. */
function palace(parts, obstacles) {
  const lengths = 2;
  const span = (WING.to - WING.from) / lengths;
  const depth = WING.outer - WING.inner;
  for (let k = 0; k < lengths; k++) {
    const a = WING.from + span * (k + 0.5);
    // Long enough along its outer face to meet the next length there, and a little more.
    const length = 2 * WING.outer * Math.tan(span / 2) + 0.4;
    const rotation = Math.PI / 2 - a;
    const [x, z] = around((WING.inner + WING.outer) / 2, a);
    const frame = localFrame(x, z, rotation);
    const at = (lx, y, lz) => ({ ...frame(lx, lz), y, ry: rotation });
    parts.box(length, WING.eave - FLOOR + 0.6, depth, RENDER, at(0, (WING.eave + FLOOR - 0.6) / 2, 0));
    parts.box(length + 0.1, 0.8, depth + 0.1, STONE[1], at(0, FLOOR + 0.1, 0));
    parts.box(length + 0.12, 0.3, depth + 0.12, COPING, at(0, FLOOR + 3.9, 0));
    const rim = WING.eave - (0.45 * (WING.ridge - WING.eave)) / (depth / 2);
    parts.add(hipRoof(length + 0.9, depth + 0.9, rim, length - depth, 0, WING.ridge), TILE, at(0, 0, 0));
    // Towards the courtyard: windows on both storeys, and a door on the ground floor of the first length.
    const face = -depth / 2 - 0.04;
    for (let lx = -length / 2 + 1.6; lx < length / 2 - 1; lx += 2.2) {
      const door = k === 0 && Math.abs(lx) < 1.1;
      if (door) parts.box(1.2, 2.3, 0.1, DOOR, at(lx, FLOOR + 1.15, face));
      else {
        parts.box(1, 1.4, 0.08, FRAME, at(lx, FLOOR + 1.9, face));
        parts.box(0.8, 1.2, 0.1, GLASS, at(lx, FLOOR + 1.9, face));
      }
      parts.box(1, 1.4, 0.08, FRAME, at(lx, FLOOR + 5.6, face));
      parts.box(0.8, 1.2, 0.1, GLASS, at(lx, FLOOR + 5.6, face));
    }
    obstacles.push({ x, z, halfX: length / 2, halfZ: depth / 2, rotation, radius: 0 });
  }
}

export const buildGorgeCastle = (group, obstacles) => runToEnd(gorgeCastleSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* gorgeCastleSlices(group, obstacles) {
  const faces = surface();
  const walls = new PartsBuilder();
  const parts = new PartsBuilder({ bevel: 0.06 });
  curtain(faces, parts, obstacles);
  yield 'gorgecastle';
  walls.add(faces.geometry(), (x, y, z) => stone(y, angleOf(x, z)));
  yield 'gorgecastle';
  const passage = gateTower(parts, obstacles);
  keep(parts, obstacles);
  yield 'gorgecastle';
  palace(parts, obstacles);

  const wall = walls.mesh();
  wall.name = 'gorge-castle-walls';
  group.add(wall);
  const buildings = parts.mesh();
  buildings.name = 'gorge-castle';
  group.add(buildings);
  return { roofs: [passage] };
}
