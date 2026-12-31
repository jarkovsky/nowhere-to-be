// The foothills' dam (FOOTHILLS.dam): an old masonry dam across the head of the stream's valley. Its dry
// face is skinned in coursed stone and has a row of small arches under the crest; at the left-hand end a
// big arch lets the reservoir's water out in a white sheet down a stepped channel to the stream. The road
// runs along the crest between the rails; on the reservoir's side a valve tower with a conical roof
// stands in the water, joined to the crest by a footbridge, a keeper's cottage stands on the shore with
// a landing below it where two rowing boats and a pedal boat lie, a line of buoys floats before the dam,
// two ducks swim about in the open water, and lamps along the crest light at night. A paved bay on
// the crest, off the road, looks down the gorge.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, lerp } from '../../core/math.js';
import { animalKit, createFlock } from '../animals.js';
import { FOOTHILLS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { lampHearths } from '../hearths.js';
import { PartsBuilder, gableEnds, gableRoof, localFrame, vertexColorMaterial } from '../build.js';

const { dam, level, crest } = FOOTHILLS;
const STONE = ['#a49f8d', '#9a9684', '#aaa592', '#8f8b7b'];
const DARK = '#2b2a28';
/** How much smaller than its model a duck on the reservoir is, and how far up it the water comes, in metres. */
const DUCK_SCALE = 0.6;
const DUCK_DRAUGHT = 0.22;
const AWAY = { x: Infinity, z: Infinity };
const COPING = '#b9b4a1';
const TIMBER = '#7a5a3f';
const BEAM = '#5f4532';
const SHINGLES = '#6e4f3f';

/** A point of the land in world terms: [a, c] to { x, z }. */
const spot = (a, c) => FOOTHILLS.spot(a, c);
/** The ground's height at (a, c). */
const ground = (a, c) => {
  const p = spot(a, c);
  return terrainHeight(p.x, p.z);
};
/** The outward direction from the reservoir, away from the dam's face, as a heading for a box turned about Y. */
const OUT_YAW = (() => {
  const [dx, dz] = FOOTHILLS.along(-1, 0);
  return Math.atan2(dx, dz);
})();

/** Where the big arch is, and the stepped channel below it, as `c` across the dam. */
const OUTLET = { c: -44, width: 3.2 };
/** The tower, its footbridge, the cottage, the landing, the viewing bay: [a, c] in the land's frame. */
const TOWER = { a: 258, c: 18, radius: 2.1 };
const COTTAGE = { a: 266, c: -94, width: 6.2, depth: 4.8 };
const LANDING = { a: 266, from: -83, to: -72 };
const BAY = { a: 233.4, c0: -24, c1: -8 };
/**
 * The dry face is a wall of stone standing proud of the earth bank behind it: a plane from its lip, out
 * beyond the crest's shoulder, down to below the valley's floor, steeper than the bank and a metre and
 * more outside it, so that the ground, which is drawn more coarsely from far off, never shows through.
 * Its coping slopes up from the lip to a low kerb at the crest's edge.
 */
const WALL = {
  lip: { a: 224.1, y: crest - 0.55 },
  ridge: { a: 227.4, y: crest + 0.35 },
  slope: 1.27,
  foot: 53.5,
  c0: -59.5,
  c1: 59.5,
};
/** The wall's height at `a`: its coping behind the lip, its face in front of it. */
function wallHeight(a) {
  const { lip, ridge } = WALL;
  if (a > ridge.a) return -Infinity;
  if (a > lip.a) return lerp(lip.y, ridge.y, (a - lip.a) / (ridge.a - lip.a));
  return lip.y - (lip.a - a) * WALL.slope;
}
/** What stands at (a, c) on the dry side: the wall, or the ground where that is higher. */
const surface = (a, c) => Math.max(ground(a, c), wallHeight(a));

/** The yaw and the pitch (downhill outward) of the dam's face at (a, c). */
function faceAt(a, c) {
  const drop = surface(a + 0.5, c) - surface(a - 0.5, c);
  return { pitch: Math.atan(drop), yaw: OUT_YAW };
}

/**
 * Lays a thin box on the face at (a, c), `up` metres above the surface along its slope and `across` to
 * the side, `width` along the dam and `length` down the slope.
 */
function onFace(parts, a, c, width, length, thick, color, lift = 0) {
  const { pitch, yaw } = faceAt(a, c);
  const y = surface(a, c);
  const p = spot(a, c);
  const n = { out: Math.sin(pitch), up: Math.cos(pitch) };
  const [ox, oz] = FOOTHILLS.along(-1, 0);
  const d = lift + thick / 2;
  parts.box(width, thick, length, color, {
    x: p.x + ox * n.out * d,
    y: y + n.up * d,
    z: p.z + oz * n.out * d,
    ry: yaw,
    rx: pitch,
  });
}

/** How high a course of the wall's stone is, and how long a block. */
const COURSE = 1.05;
const BLOCK = 2.5;

/**
 * The wall as triangle corners, all of one piece: its face in courses, its coping, the back of its kerb
 * and its two ends, which stand in the valley's sides. The face is cut every half block so that the
 * courses can be coloured with their joints staggered and still meet corner to corner.
 */
function wallTriangles() {
  const positions = [];
  const { lip, ridge, foot, c0, c1 } = WALL;
  const corner = (a, y, c) => {
    const w = spot(a, c);
    return [w.x, y, w.z];
  };
  const [ox, oz] = FOOTHILLS.along(-1, 0);
  const [sx, sz] = FOOTHILLS.along(0, 1);
  /** A triangle, its corners put in the order that makes it face along `facing`. */
  const triangle = (p, q, r, facing) => {
    const [u, v] = [q.map((n, k) => n - p[k]), r.map((n, k) => n - p[k])];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const along = normal[0] * facing[0] + normal[1] * facing[1] + normal[2] * facing[2];
    positions.push(...p, ...(along >= 0 ? [...q, ...r] : [...r, ...q]));
  };
  const quad = (p, q, r, s, facing) => {
    triangle(p, q, r, facing);
    triangle(r, q, s, facing);
  };
  const aAt = y => lip.a - (lip.y - y) / WALL.slope;
  const levels = [];
  for (let y = lip.y; y > foot; y -= COURSE) levels.push(y);
  levels.push(foot);
  const cuts = [];
  for (let c = c0; c < c1 - 0.01; c += BLOCK / 2) cuts.push(c);
  cuts.push(c1);
  const [out, up, back] = [
    [ox, 1, oz],
    [0, 1, 0],
    [-ox, 0, -oz],
  ];
  for (let k = 0; k < cuts.length - 1; k++) {
    const [from, to] = [cuts[k], cuts[k + 1]];
    for (let row = 0; row < levels.length - 1; row++) {
      const [high, low] = [levels[row], levels[row + 1]];
      quad(
        corner(aAt(high), high, from),
        corner(aAt(high), high, to),
        corner(aAt(low), low, from),
        corner(aAt(low), low, to),
        out,
      );
    }
    quad(
      corner(ridge.a, ridge.y, from),
      corner(ridge.a, ridge.y, to),
      corner(lip.a, lip.y, from),
      corner(lip.a, lip.y, to),
      up,
    );
    // The back of the kerb, down into the crest.
    quad(
      corner(ridge.a, ridge.y, from),
      corner(ridge.a, ridge.y, to),
      corner(ridge.a, ridge.y - 3, from),
      corner(ridge.a, ridge.y - 3, to),
      back,
    );
  }
  // The ends, each a fan from a corner deep in the ground.
  for (const [c, side] of [
    [c0, -1],
    [c1, 1],
  ]) {
    const hub = corner(ridge.a, foot, c);
    const facing = [sx * side, 0, sz * side];
    const rim = [
      ...levels.map(y => corner(aAt(y), y, c)).reverse(),
      corner(ridge.a, ridge.y, c),
      corner(ridge.a, ridge.y - 3, c),
    ];
    for (let k = 0; k < rim.length - 1; k++) triangle(hub, rim[k], rim[k + 1], facing);
  }
  return positions;
}

/** One small arch on the face, a dark opening in a stone surround. */
function addArch(parts, a, c, width, height) {
  onFace(parts, a, c, width, height, 0.1, DARK, 0.02);
  for (const side of [-1, 1]) onFace(parts, a, c + (side * (width + 0.4)) / 2, 0.4, height + 0.2, 0.3, COPING, 0);
  // The head: two steps narrowing to a keystone.
  onFace(parts, a - height * 0.3, c, width + 0.8, 0.45, 0.32, COPING, 0);
  onFace(parts, a - height * 0.52, c, width * 0.55, 0.4, 0.34, COPING, 0);
}

/** Finds the `a` where the dry face is `down` metres below the crest, going down the slope from the crest. */
function faceAtDepth(c, down) {
  for (let a = 232; a > 205; a -= 0.25) if (surface(a, c) < crest - down) return a;
  return 215;
}

function lampPost(parts, lamps, a, c, y) {
  const p = spot(a, c);
  parts.box(0.14, 2.6, 0.14, '#3a342e', { x: p.x, y: y + 1.3, z: p.z });
  parts.box(0.5, 0.06, 0.5, '#3a342e', { x: p.x, y: y + 2.65, z: p.z });
  lamps.box(0.34, 0.34, 0.34, '#ffffff', { x: p.x, y: y + 2.45, z: p.z });
}

/** A rowing boat at (x, z) on the water, its bow along `yaw`. */
function rowingBoat(parts, x, z, yaw, hull, trim) {
  const at = (lx, ly, lz) => {
    const frame = localFrame(x, z, yaw);
    const p = frame(lx, lz);
    return { x: p.x, y: level + ly, z: p.z, ry: yaw };
  };
  parts.box(1.0, 0.16, 3.3, hull, at(0, 0.02, 0));
  parts.box(0.1, 0.5, 3.1, hull, at(-0.5, 0.25, 0));
  parts.box(0.1, 0.5, 3.1, hull, at(0.5, 0.25, 0));
  parts.box(0.9, 0.5, 0.1, hull, at(0, 0.25, 1.6));
  parts.box(0.9, 0.5, 0.1, hull, at(0, 0.25, -1.6));
  parts.box(1.14, 0.08, 3.4, trim, at(0, 0.54, 0));
  for (const z of [-0.9, 0.2, 1.0]) parts.box(0.9, 0.07, 0.28, '#b8956a', at(0, 0.22, z));
}

/** A pedal boat: two floats, a seat and a little canopy. */
function pedalBoat(parts, x, z, yaw) {
  const at = (lx, ly, lz) => {
    const frame = localFrame(x, z, yaw);
    const p = frame(lx, lz);
    return { x: p.x, y: level + ly, z: p.z, ry: yaw };
  };
  for (const side of [-1, 1]) parts.box(0.5, 0.45, 2.5, '#f2f0e6', at(side * 0.6, 0.1, 0));
  parts.box(1.9, 0.1, 1.8, '#d85f3a', at(0, 0.42, -0.1));
  parts.box(1.0, 0.45, 0.28, '#e8c85a', at(0, 0.72, -0.55));
  for (const side of [-1, 1]) parts.box(0.06, 1.4, 0.06, '#f2f0e6', at(side * 0.85, 1.1, 0.5));
  parts.box(2.0, 0.08, 1.3, '#e8c85a', at(0, 1.8, 0.2));
}

export const buildFootDam = (group, obstacles) => runToEnd(footDamSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* footDamSlices(group, obstacles) {
  const random = createRandom(7741);
  const parts = new PartsBuilder();
  const lamps = new PartsBuilder();

  // The dry face: a wall of stone in courses a metre high and blocks 2.5 m long, the joints staggered.
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(wallTriangles(), 3));
  yield 'footdam';
  wall.computeVertexNormals();
  const tone = new THREE.Color();
  parts.add(wall, (x, y, z) => {
    const { a, c } = FOOTHILLS.local(x, z);
    if (a > WALL.lip.a + 0.05) return COPING;
    const row = Math.floor((WALL.lip.y - y) / COURSE);
    const block = Math.floor((c - WALL.c0 + (row % 2) * (BLOCK / 2)) / BLOCK);
    return tone
      .set(STONE[(((block * 7 + row * 3 + 40) % 4) + 4) % 4])
      .multiplyScalar(0.9 + (((((block * 131 + row * 17) % 10) + 10) % 10) / 10) * 0.16);
  });
  // Nothing drives into the wall's foot: it is solid along the line where it meets the valley's floor.
  {
    const toe = WALL.lip.a - (WALL.lip.y - 57.2) / WALL.slope;
    const [from, to] = [spot(toe + 1, WALL.c0), spot(toe + 1, WALL.c1)];
    obstacles.push({ ax: from.x, az: from.z, bx: to.x, bz: to.z, radius: 1 });
  }
  yield 'footdam';

  // The row of small arches, and the big one over the spillway.
  for (let c = -30; c <= 50; c += 8) addArch(parts, faceAtDepth(c, 3.4), c, 1.1, 1.9);
  addArch(parts, faceAtDepth(OUTLET.c, 3.3), OUTLET.c, OUTLET.width, 2.6);
  // The stepped channel from the big arch down to where the stream begins: slabs across it, walls either side.
  const stepsAt = [];
  for (let a = faceAtDepth(OUTLET.c, 3.3) - 1.2; a > 213; a -= 2.8) stepsAt.push(a);
  const tops = stepsAt.map(a => surface(a, OUTLET.c) + 0.35);
  stepsAt.forEach((a, k) => {
    const p = spot(a, OUTLET.c);
    // Each slab is a block down through the wall to the lowest ground under it, so no corner hangs in the air.
    let low = Infinity;
    for (const da of [-1.2, 1.2]) for (const dc of [-2.2, 2.2]) low = Math.min(low, ground(a + da, OUTLET.c + dc));
    parts.box(OUTLET.width + 1.2, tops[k] - low + 0.3, 2.4, STONE[k % 4], {
      x: p.x,
      y: (tops[k] + low - 0.3) / 2,
      z: p.z,
      ry: OUT_YAW,
    });
  });
  for (const side of [-1, 1]) {
    const [from, to] = [stepsAt[0] + 1, stepsAt.at(-1) - 1];
    const [p, q] = [
      spot(from, OUTLET.c + (side * (OUTLET.width + 1.4)) / 2),
      spot(to, OUTLET.c + (side * (OUTLET.width + 1.4)) / 2),
    ];
    parts.beam(
      { x: p.x, y: surface(from, OUTLET.c) + 0.9, z: p.z },
      { x: q.x, y: surface(to, OUTLET.c) + 0.9, z: q.z },
      0.5,
      COPING,
      0.7,
    );
  }

  // The channel is solid, from its head to its foot, as the walls beside it are.
  {
    const [head, foot] = [spot(stepsAt[0] + 1.2, OUTLET.c), spot(stepsAt.at(-1) - 1.2, OUTLET.c)];
    obstacles.push({ ax: head.x, az: head.z, bx: foot.x, bz: foot.z, radius: OUTLET.width / 2 + 1 });
  }

  // The water: out of the big arch, across each slab and down the drop to the next, as a sheet.
  const wet = [];
  const flow = [{ a: stepsAt[0] + 1.3, y: tops[0] + 0.1 }];
  stepsAt.forEach((a, k) => {
    flow.push({ a: a + 1.0, y: tops[k] + 0.1 }, { a: a - 1.0, y: tops[k] + 0.1 });
  });
  flow.push({ a: stepsAt.at(-1) - 2.6, y: surface(stepsAt.at(-1) - 2.6, OUTLET.c) + 0.15 });
  for (let k = 0; k < flow.length - 1; k++) {
    const [p0, p1] = [flow[k], flow[k + 1]];
    const edge = (point, side) => {
      const w = spot(point.a, OUTLET.c + (side * OUTLET.width) / 2);
      return [w.x, point.y, w.z];
    };
    wet.push(...edge(p0, -1), ...edge(p1, -1), ...edge(p0, 1), ...edge(p0, 1), ...edge(p1, -1), ...edge(p1, 1));
  }
  const waterGeometry = new THREE.BufferGeometry();
  waterGeometry.setAttribute('position', new THREE.Float32BufferAttribute(wet, 3));
  waterGeometry.computeVertexNormals();
  const waterMaterial = new THREE.MeshLambertMaterial({
    color: '#d6f0ee',
    emissive: '#4f8f97',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  const water = new THREE.Mesh(waterGeometry, waterMaterial);
  water.name = 'dam-spillway';
  group.add(water);
  const streaks = Array.from({ length: 10 }, (_, i) => ({
    offset: (i + random() * 0.5) / 10,
    lateral: (random() - 0.5) * (OUTLET.width - 0.5),
    speed: 0.3 + random() * 0.08,
  }));
  yield 'footdam';
  const streakMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.12, 0.12, 1.2),
    new THREE.MeshBasicMaterial({ color: '#f4fbf8', transparent: true, opacity: 0.8 }),
    streaks.length,
  );
  streakMesh.frustumCulled = false;
  group.add(streakMesh);
  const dummy = new THREE.Object3D();
  const pointOnFlow = t => {
    const f = t * (flow.length - 1);
    const k = Math.min(Math.floor(f), flow.length - 2);
    const u = f - k;
    return { a: lerp(flow[k].a, flow[k + 1].a, u), y: lerp(flow[k].y, flow[k + 1].y, u) };
  };

  // Lamps along both edges of the crest.
  for (const side of [-1, 1])
    for (let c = -52; c <= 52; c += 13) {
      const y = ground(dam.a + side * 5.6, c);
      lampPost(parts, lamps, dam.a + side * 5.6, c, y);
    }

  // The viewing bay on the crest: paving beside the road on the dry side, a place to stop and look down the gorge.
  for (let c = BAY.c0; c < BAY.c1; c += 2) {
    const p = spot(BAY.a, c + 1);
    const y = ground(BAY.a, c + 1);
    parts.box(1.94, 0.06, 2.5, STONE[(c / 2 + 40) % 4 | 0], { x: p.x, y: y + 0.03, z: p.z, ry: OUT_YAW });
  }

  // The valve tower, in the water a little way out, and its footbridge from the crest.
  {
    const base = spot(TOWER.a, TOWER.c);
    const bed = ground(TOWER.a, TOWER.c);
    const top = crest + 6.2;
    parts.add(
      new THREE.CylinderGeometry(TOWER.radius + 0.35, TOWER.radius + 0.9, level + 1.2 - bed + 0.6, 12),
      '#8f8b7b',
      {
        x: base.x,
        y: (level + 1.2 + bed - 0.6) / 2,
        z: base.z,
      },
    );
    parts.add(new THREE.CylinderGeometry(TOWER.radius, TOWER.radius + 0.12, top - level - 1.2, 12), '#b9b19a', {
      x: base.x,
      y: (top + level + 1.2) / 2,
      z: base.z,
    });
    parts.add(new THREE.CylinderGeometry(TOWER.radius + 0.5, TOWER.radius + 0.5, 0.3, 12), COPING, {
      x: base.x,
      y: top,
      z: base.z,
    });
    parts.add(new THREE.ConeGeometry(TOWER.radius + 0.9, 2.6, 12), '#7a3f33', { x: base.x, y: top + 1.45, z: base.z });
    parts.box(0.12, 0.7, 0.12, '#3a342e', { x: base.x, y: top + 3.1, z: base.z });
    // The door towards the dam, narrow windows round the middle, and a ring of stones at the waterline.
    for (let k = 0; k < 6; k++) {
      const angle = (k / 6) * Math.PI * 2 + 0.5;
      const p = {
        x: base.x + Math.sin(angle) * (TOWER.radius + 0.02),
        z: base.z + Math.cos(angle) * (TOWER.radius + 0.02),
      };
      parts.box(0.34, 0.9, 0.12, DARK, { x: p.x, y: crest + 3.6, z: p.z, ry: angle });
    }
    const doorAt = {
      x: base.x - Math.sin(OUT_YAW) * (TOWER.radius + 0.04),
      z: base.z - Math.cos(OUT_YAW) * (TOWER.radius + 0.04),
    };
    parts.box(1.0, 1.9, 0.14, '#4a3626', { x: doorAt.x, y: crest + 0.95 + 0.9, z: doorAt.z, ry: OUT_YAW });
    // The footbridge: planks on beams over stone piers, a rail either side, and a post at the crest's end.
    const [startA, endA] = [241.2, TOWER.a - TOWER.radius - 0.2];
    const deckY = crest + 0.5;
    const length = endA - startA;
    const planks = Math.floor(length / 0.5);
    for (let k = 0; k < planks; k++) {
      const p = spot(startA + (k + 0.5) * (length / planks), TOWER.c);
      parts.box(1.5, 0.1, length / planks - 0.04, ['#8b6446', '#7f5a3f', '#946b4a'][k % 3], {
        x: p.x,
        y: deckY,
        z: p.z,
        ry: OUT_YAW,
      });
    }
    for (const side of [-1, 1]) {
      const [p, q] = [spot(startA, TOWER.c + side * 0.65), spot(endA, TOWER.c + side * 0.65)];
      parts.beam({ x: p.x, y: deckY - 0.2, z: p.z }, { x: q.x, y: deckY - 0.2, z: q.z }, 0.2, BEAM, 0.3);
      parts.beam({ x: p.x, y: deckY + 1.0, z: p.z }, { x: q.x, y: deckY + 1.0, z: q.z }, 0.1, TIMBER, 0.1);
      for (let a = startA; a <= endA + 0.01; a += 2.4) {
        const r = spot(a, TOWER.c + side * 0.65);
        yield 'footdam';
        parts.box(0.12, 1.1, 0.12, TIMBER, { x: r.x, y: deckY + 0.5, z: r.z });
      }
    }
    for (let a = startA + 2; a < endA; a += 4.2) {
      const p = spot(a, TOWER.c);
      const bedHere = Math.min(ground(a, TOWER.c), level - 0.5);
      parts.box(0.7, deckY - bedHere, 0.7, '#8f8b7b', { x: p.x, y: (deckY + bedHere) / 2 - 0.15, z: p.z });
    }
    // The post at the crest's end, with a bar across the way on, so it plainly isn't a road.
    for (const side of [-1, 1]) {
      const p = spot(startA - 0.2, TOWER.c + side * 0.9);
      parts.box(0.2, 1.2, 0.2, '#4a3626', { x: p.x, y: crest + 0.6, z: p.z });
    }
    const [bar0, bar1] = [spot(startA - 0.2, TOWER.c - 0.9), spot(startA - 0.2, TOWER.c + 0.9)];
    parts.beam(
      { x: bar0.x, y: crest + 1.0, z: bar0.z },
      { x: bar1.x, y: crest + 1.0, z: bar1.z },
      0.1,
      '#c8302a',
      0.12,
    );
    obstacles.push({
      ax: spot(startA + 1, TOWER.c).x,
      az: spot(startA + 1, TOWER.c).z,
      bx: spot(endA, TOWER.c).x,
      bz: spot(endA, TOWER.c).z,
      radius: 1.0,
    });
    obstacles.push({ x: base.x, z: base.z, radius: TOWER.radius + 0.6 });
  }

  // The keeper's cottage on the shore, its door and porch towards the water.
  {
    const p = spot(COTTAGE.a, COTTAGE.c);
    const [fx, fz] = FOOTHILLS.along(-4, 22);
    const rotation = Math.atan2(fx, fz);
    const frame = localFrame(p.x, p.z, rotation);
    const corners = [];
    for (const lx of [-1, 1])
      for (const lz of [-1, 1]) {
        const q = frame((lx * COTTAGE.width) / 2, (lz * COTTAGE.depth) / 2);
        corners.push(terrainHeight(q.x, q.z));
      }
    const low = Math.min(...corners);
    const base = Math.max(...corners) + 0.1;
    const eave = base + 2.6;
    const ridge = base + 4.6;
    const at = (lx, lz) => frame(lx, lz);
    parts.box(COTTAGE.width + 0.4, base - low + 0.5, COTTAGE.depth + 0.4, '#8f8b7b', {
      x: p.x,
      y: (base + low) / 2 - 0.2,
      z: p.z,
      ry: rotation,
    });
    parts.box(COTTAGE.width, 2.6, COTTAGE.depth, '#e6dcc2', { x: p.x, y: base + 1.3, z: p.z, ry: rotation });
    parts.add(gableEnds(COTTAGE.width, COTTAGE.depth, eave - base, ridge - base), '#e6dcc2', {
      x: p.x,
      y: base,
      z: p.z,
      ry: rotation,
    });
    parts.add(gableRoof(COTTAGE.width, COTTAGE.depth, eave - base, ridge - base), SHINGLES, {
      x: p.x,
      y: base,
      z: p.z,
      ry: rotation,
    });
    const door = at(-0.9, COTTAGE.depth / 2 + 0.04);
    parts.box(1.0, 1.9, 0.12, '#5b4636', { x: door.x, y: base + 0.95, z: door.z, ry: rotation });
    for (const lx of [1.3, -2.3]) {
      const w = at(lx, COTTAGE.depth / 2 + 0.04);
      parts.box(0.9, 0.9, 0.1, '#e8d9b0', { x: w.x, y: base + 1.5, z: w.z, ry: rotation });
      parts.box(0.7, 0.7, 0.12, '#3a4a52', { x: w.x, y: base + 1.5, z: w.z, ry: rotation });
    }
    for (const lz of [-0.9, 0.9]) {
      const w = at(COTTAGE.width / 2 + 0.04, lz);
      parts.box(0.1, 0.8, 0.8, '#3a4a52', { x: w.x, y: base + 1.5, z: w.z, ry: rotation });
    }
    const chimney = at(1.6, -1.2);
    parts.box(0.6, 2.2, 0.6, '#9a5a45', { x: chimney.x, y: base + 4.3, z: chimney.z, ry: rotation });
    obstacles.push({
      x: p.x,
      z: p.z,
      halfX: COTTAGE.width / 2 + 0.2,
      halfZ: COTTAGE.depth / 2 + 0.2,
      rotation,
      radius: 0,
    });
  }

  // The landing below the cottage: a pier of planks on piles from the shore into the water, and the boats.
  {
    const [from, to] = [spot(LANDING.a, LANDING.from), spot(LANDING.a, LANDING.to)];
    // A floating landing stage: planks on two beams that lie in the water, held by a post at each side.
    const deckY = level + 0.07;
    const length = LANDING.to - LANDING.from;
    for (let k = 0; k < length / 0.45; k++) {
      const p = spot(LANDING.a, LANDING.from + 0.225 + k * 0.45);
      parts.box(0.41, 0.1, 1.8, ['#8b6446', '#7f5a3f', '#946b4a'][k % 3], { x: p.x, y: deckY, z: p.z, ry: OUT_YAW });
    }
    for (const side of [-1, 1]) {
      const [p, q] = [spot(LANDING.a + side * 0.7, LANDING.from), spot(LANDING.a + side * 0.7, LANDING.to)];
      parts.beam({ x: p.x, y: deckY - 0.1, z: p.z }, { x: q.x, y: deckY - 0.1, z: q.z }, 0.2, BEAM, 0.26);
    }
    for (const c of [LANDING.from + 1, LANDING.to - 1])
      for (const side of [-1, 1]) {
        const p = spot(LANDING.a + side * 1.05, c);
        const bed = ground(LANDING.a + side * 1.05, c);
        parts.box(0.24, level + 1.0 - bed + 0.6, 0.24, BEAM, { x: p.x, y: (level + 1.0 + bed - 0.6) / 2, z: p.z });
      }
    obstacles.push({ ax: from.x, az: from.z, bx: to.x, bz: to.z, radius: 1.0 });
    // The boats, moored along the pier's two sides: each overlaps the pier's solid.
    const boatAt = (a, c) => spot(a, c);
    const [b1, b2, b3] = [
      boatAt(LANDING.a - 1.6, LANDING.to - 3.2),
      boatAt(LANDING.a + 1.6, LANDING.to - 4.5),
      boatAt(LANDING.a + 1.7, LANDING.to - 8.2),
    ];
    const yaw = Math.atan2(...FOOTHILLS.along(0, 1)) + 0.04;
    rowingBoat(parts, b1.x, b1.z, yaw, '#4f7a5a', '#d9c9a0');
    rowingBoat(parts, b2.x, b2.z, yaw - 0.05, '#b04a3a', '#e8e1cf');
    pedalBoat(parts, b3.x, b3.z, yaw + 0.03);
    for (const [boat, radius] of [
      [b1, 1.2],
      [b2, 1.2],
      [b3, 1.3],
    ])
      obstacles.push({ x: boat.x, z: boat.z, radius });
  }

  // The buoys before the dam: a line of red and white floats.
  for (let c = -48; c <= 48; c += 8) {
    const p = spot(dam.a + 20, c);
    parts.add(new THREE.CylinderGeometry(0.28, 0.34, 0.5, 8), c % 16 ? '#e8e1cf' : '#c8302a', {
      x: p.x,
      y: level + 0.12,
      z: p.z,
    });
    parts.box(0.06, 0.7, 0.06, '#3a342e', { x: p.x, y: level + 0.6, z: p.z });
  }
  yield 'footdam';

  const stone = parts.mesh();
  stone.name = 'dam';
  group.add(stone);
  const lampMaterial = new THREE.MeshLambertMaterial({ color: '#fff3ce', emissive: '#ffd88e', emissiveIntensity: 0 });
  group.add(lampHearths(lamps.mesh({ material: lampMaterial, castShadow: false })));
  yield 'footdam';

  // Two ducks on the open water, going round a slow oval well off the shore, drawn from the duck's
  // model (see animals.js), or built here if it can't be had.
  const kit = animalKit('duck');
  const raft = kit && createFlock(group, kit, 2, { seed: 285, shadows: false });
  const swimming = [0, 1].map(() => ({ x: 0, z: 0, heading: 0, scale: DUCK_SCALE, afloat: level, look: 0 }));
  const ducks = raft ? null : new THREE.InstancedMesh(blockDuck(), vertexColorMaterial, 2);
  if (ducks) {
    ducks.castShadow = false;
    ducks.frustumCulled = false;
    ducks.name = 'dam-ducks';
    group.add(ducks);
  }
  const drift = [
    { a: 285, c: -10, ra: 14, rc: 9, speed: 0.07, phase: 0 },
    { a: 285, c: -10, ra: 14, rc: 9, speed: 0.07, phase: 0.28 },
  ];
  const place = (i, time, dt) => {
    const duckAt = drift[i];
    const angle = duckAt.phase * Math.PI * 2 + time * duckAt.speed;
    const [a, c] = [duckAt.a + Math.cos(angle) * duckAt.ra, duckAt.c + Math.sin(angle) * duckAt.rc];
    const [da, dc] = [-Math.sin(angle) * duckAt.ra, Math.cos(angle) * duckAt.rc];
    const [dx, dz] = FOOTHILLS.along(da, dc);
    const p = spot(a, c);
    if (raft) {
      const afloat = level - DUCK_DRAUGHT + Math.sin(time * 1.3 + i) * 0.015;
      const look = Math.sin(time * 0.23 + i * 2) * 0.3;
      raft.place(i, Object.assign(swimming[i], { x: p.x, z: p.z, heading: Math.atan2(-dz, dx), afloat, look }), dt);
      return;
    }
    dummy.position.set(p.x, level - 0.08 + Math.sin(time * 1.3 + i) * 0.02, p.z);
    dummy.rotation.set(0, Math.atan2(dx, dz), 0);
    dummy.scale.setScalar(1.2);
    dummy.updateMatrix();
    ducks.setMatrixAt(i, dummy.matrix);
  };
  let last = 0;
  /** Puts both ducks where they are at `time`, looked at from `eye`. */
  const swim = (time, eye) => {
    const dt = Math.max(0, time - last);
    last = time;
    raft?.begin(eye);
    place(0, time, dt);
    place(1, time, dt);
    raft?.end();
    if (ducks) ducks.instanceMatrix.needsUpdate = true;
  };
  swim(0, AWAY);

  return {
    occluders: [],
    update(time, night, player) {
      streaks.forEach(({ offset, lateral, speed }, i) => {
        const t = (offset + time * speed) % 1;
        const point = pointOnFlow(t);
        const p = spot(point.a - 0.2, OUTLET.c + lateral);
        dummy.position.set(p.x, point.y + 0.08, p.z);
        dummy.rotation.set(0, OUT_YAW, 0);
        dummy.scale.set(1, 1, 0.6 + t);
        dummy.updateMatrix();
        streakMesh.setMatrixAt(i, dummy.matrix);
      });
      streakMesh.instanceMatrix.needsUpdate = true;
      swim(time, player ?? AWAY);
      lampMaterial.emissiveIntensity = night * 1.6;
    },
  };
}

/** A duck facing +Z, afloat, round all over so that nothing on it is a flat top: drawn if the model can't be had. */
function blockDuck() {
  return new PartsBuilder()
    .add(new THREE.IcosahedronGeometry(0.2, 1), '#6b5a45', { y: 0.14, sx: 1.0, sy: 1.0, sz: 1.6 })
    .add(new THREE.IcosahedronGeometry(0.11, 0), '#2f6a4f', { y: 0.32, z: 0.26 })
    .add(new THREE.ConeGeometry(0.05, 0.16, 4), '#e3a43b', { y: 0.31, z: 0.4, rx: Math.PI / 2 })
    .add(new THREE.IcosahedronGeometry(0.1, 0), '#f1ede0', { y: 0.16, z: -0.3 })
    .geometry();
}
