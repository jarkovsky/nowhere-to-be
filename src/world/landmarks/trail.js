// The rock town's hard trail: a gate across each end of it with a board showing a car on a rope
// to a tree, a short orange-topped post every 30 to 40 m along it, a lip of broken rock and dark
// wet streaks on each slab, rushes, cotton grass, pools and half-sunk logs round each bog, and the
// scree standing round the foot of the rib of rock by the spur. All but the posts is one mesh.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { ROCKTOWN, TRACKS } from '../layout.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { terrainHeight } from '../terrain.js';

const TRAIL = ROCKTOWN.paths.crawl;
const OTHER_WAYS = [ROCKTOWN.road, ...TRACKS.filter(t => t.laid === 'rocktown' && t.id !== 'crawl').map(t => t.path)];

const TIMBER = '#7c5d3f';
const DARK_TIMBER = '#5e4630';
const PAINT = '#ff7a1c';
const BOARD = '#ecdcb4';
const INK = '#3a2c20';
const GREEN = '#3f7a45';
const CAR = '#e8742a';
const SANDSTONE = ['#b8a283', '#a99274', '#c2ad8c', '#9d8a70'];
const STREAK = '#4f453b';
const RUSH = ['#6f7d3a', '#5c6b33', '#7e8a46'];
const COTTON = '#f3f1e6';
const POOL = '#586b73';
const POOL_RIM = '#3f352b';
const LOG = ['#4f4034', '#5a4a3a', '#463a30'];
const LOG_END = '#a98d63';

/** How far each gate stands from the ends of the trail: both short of where it joins the loop. */
const GATES = [14, 2486];
/** Half the width between a gate's posts, and how high its beam is clear of the ground below. */
const GATE_HALF = 3.5;
const GATE_CLEAR = 4.5;
/** The posts along the trail: how far apart, how far off its line. */
const POST_EVERY = [30, 40];
const POST_OFF = 3;

/** A point `across` metres to the right of the trail's line at `s` metres along it and `along` ahead of that. */
function onTrail(s, across, along = 0) {
  const p = TRAIL.at(s);
  return { x: p.x - p.dz * across + p.dx * along, z: p.z + p.dx * across + p.dz * along, p };
}

/** The picture on a gate's board: a little car, a rope, a tree with a strap round it. Drawn on one face, `face` being 1 or -1. */
function picture(parts, y, face) {
  const z = face * 0.1;
  const at = (x, py, depth = 0) => ({ x: face * x, y: y + py, z: z + face * depth });
  parts.box(1.3, 0.42, 0.04, CAR, at(-1.45, -0.32));
  parts.box(0.68, 0.34, 0.04, CAR, at(-1.55, -0.02, 0.01));
  parts.box(0.46, 0.2, 0.05, BOARD, at(-1.55, -0.02, 0.02));
  for (const x of [-1.95, -1.0]) parts.box(0.34, 0.34, 0.06, INK, at(x, -0.58, 0.02));
  // The rope: sagging a little, from the front of the car to the trunk.
  [-0.72, -0.28, 0.16, 0.6, 1.04].forEach((x, k) => {
    parts.box(0.46, 0.1, 0.05, INK, at(x, -0.3 + 0.07 * Math.sin((k / 4) * Math.PI), 0.02));
  });
  parts.box(0.22, 0.7, 0.05, DARK_TIMBER, at(1.5, -0.35));
  for (const [width, py] of [
    [1.3, -0.14],
    [0.95, 0.12],
    [0.55, 0.36],
  ]) {
    parts.box(width, 0.3, 0.05, GREEN, at(1.5, py, 0.01));
  }
  parts.box(0.3, 0.14, 0.06, PAINT, at(1.5, -0.36, 0.02));
}

/** A gate across the trail at `s` metres along it: two stout posts, a beam and a board on it. */
function gate(parts, obstacles, s) {
  const { x, z, p } = onTrail(s, 0);
  const yaw = Math.atan2(p.dx, p.dz);
  // Across the way: a positive `lx` is to the trail's right.
  const local = (lx, lz = 0) => ({ x: x - p.dz * lx + p.dx * lz, z: z + p.dx * lx + p.dz * lz });
  let ground = -Infinity;
  for (let lx = -GATE_HALF; lx <= GATE_HALF; lx += 0.5) {
    const at = local(lx);
    ground = Math.max(ground, terrainHeight(at.x, at.z));
  }
  const beam = ground + GATE_CLEAR + 0.3;
  const rough = new PartsBuilder({ bevel: 0.07 });
  for (const lx of [-GATE_HALF, GATE_HALF]) {
    const at = local(lx);
    const foot = terrainHeight(at.x, at.z) - 0.4;
    rough.box(0.62, beam + 0.3 - foot, 0.62, TIMBER, { x: at.x, y: (foot + beam + 0.3) / 2, z: at.z, ry: yaw });
    obstacles.push({ x: at.x, z: at.z, radius: 0.5 });
    // A brace from each post up to the beam.
    const [from, to] = [local(lx - Math.sign(lx) * 0.2), local(lx - Math.sign(lx) * 1.5)];
    rough.beam({ x: from.x, y: beam - 1.4, z: from.z }, { x: to.x, y: beam, z: to.z }, 0.2, DARK_TIMBER);
  }
  const middle = local(0);
  rough.box(2 * GATE_HALF + 1.4, 0.56, 0.62, TIMBER, { x: middle.x, y: beam, z: middle.z, ry: yaw });
  // The board stands on the beam on two short struts, its picture on both faces.
  const boardY = beam + 0.28 + 0.75;
  rough.box(5.2, 1.5, 0.16, BOARD, { x: middle.x, y: boardY, z: middle.z, ry: yaw });
  for (const lx of [-2.2, 2.2]) {
    const at = local(lx);
    rough.box(0.2, 0.3, 0.2, DARK_TIMBER, { x: at.x, y: beam + 0.4, z: at.z, ry: yaw });
  }
  rough.box(5.5, 0.12, 0.24, DARK_TIMBER, { x: middle.x, y: boardY + 0.81, z: middle.z, ry: yaw });
  const face = new PartsBuilder();
  for (const side of [1, -1]) picture(face, 0, side);
  const frame = new THREE.Matrix4().compose(
    new THREE.Vector3(middle.x, boardY, middle.z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3(1, 1, 1),
  );
  for (const part of face.parts) {
    part.applyMatrix4(frame);
    parts.parts.push(part);
  }
  for (const part of rough.parts) parts.parts.push(part);
}

/** A boulder, low and broken, at (x, z). */
function boulder(parts, random, x, z, size, color) {
  parts.add(new THREE.IcosahedronGeometry(1, 0), color, {
    x,
    y: terrainHeight(x, z) + size * 0.12,
    z,
    ry: random() * Math.PI * 2,
    sx: size * (0.9 + 0.3 * random()),
    sy: size * (0.45 + 0.2 * random()),
    sz: size * (0.9 + 0.3 * random()),
  });
}

/** A strip of ground-hugging colour from (x0, z0) to (x1, z1), `width` wide, lifted a little off the ground. */
function streak(parts, from, to, width, color) {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const count = Math.max(1, Math.ceil(length / 0.6));
  const [dx, dz] = [(to.x - from.x) / length, (to.z - from.z) / length];
  const positions = [];
  const row = k => {
    const [cx, cz] = [from.x + (dx * length * k) / count, from.z + (dz * length * k) / count];
    return [-1, 1].map(side => {
      const [x, z] = [cx - dz * side * width * 0.5, cz + dx * side * width * 0.5];
      return [x, terrainHeight(x, z) + 0.07, z];
    });
  };
  let previous = row(0);
  for (let k = 1; k <= count; k++) {
    const next = row(k);
    positions.push(...previous[0], ...previous[1], ...next[0], ...previous[1], ...next[1], ...next[0]);
    previous = next;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  parts.add(geometry, color);
}

/** The lip, the small stones and the wet streaks of a slab. */
function slab(parts, obstacles, random, pitch) {
  const { from, to } = pitch;
  for (const side of [-1, 1]) {
    // Low boulders along each side, off the line far enough to be solid, close enough to overlap.
    for (let s = pitch.rise > 0 ? from - 3 : from + 0.5; s <= (pitch.rise > 0 ? to - 0.5 : to + 2); s += 1.5) {
      const across = side * (5 + random() * 0.5);
      const { x, z } = onTrail(s + random() * 0.3, across);
      const size = 0.75 + random() * 0.3;
      boulder(parts, random, x, z, size, SANDSTONE[Math.floor(random() * SANDSTONE.length)]);
      obstacles.push({ x, z, radius: size * 0.82 });
    }
    // Smaller stones nearer the line, too small to matter.
    for (let k = 0; k < 5; k++) {
      const { x, z } = onTrail(from - 2 + random() * (to - from + 4), side * (2.4 + random() * 0.9));
      boulder(parts, random, x, z, 0.22 + random() * 0.14, SANDSTONE[Math.floor(random() * SANDSTONE.length)]);
    }
  }
  // Dark wet streaks down the face of the rock.
  for (const across of [-2.3, -0.2, 1.9]) {
    const a = onTrail(from - 0.5 + random() * 1.2, across + (random() - 0.5) * 0.4);
    const b = onTrail(to + 0.3 - random() * 1.2, across + (random() - 0.5) * 0.4);
    streak(parts, a, b, 0.5 + random() * 0.5, STREAK);
  }
}

/** A tuft of rush or cotton grass: slim blades with, for cotton grass, a white head on a stem. */
function tuft(parts, random, x, z, cotton) {
  const y = terrainHeight(x, z);
  const blade = new THREE.ConeGeometry(0.05, 0.9, 3, 1);
  const count = 5 + Math.floor(random() * 3);
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2 + random();
    const lean = 0.15 + random() * 0.25;
    parts.add(blade, RUSH[Math.floor(random() * RUSH.length)], {
      x: x + Math.cos(angle) * 0.12,
      y: y + 0.4,
      z: z + Math.sin(angle) * 0.12,
      rx: Math.cos(angle) * lean,
      rz: Math.sin(angle) * lean,
      sy: 0.8 + random() * 0.5,
    });
    if (cotton && k % 2 === 0) {
      parts.add(new THREE.IcosahedronGeometry(0.075, 0), COTTON, {
        x: x + Math.cos(angle) * (0.12 + lean * 0.7),
        y: y + 0.82 + random() * 0.15,
        z: z + Math.sin(angle) * (0.12 + lean * 0.7),
      });
    }
  }
}

/** The rim of a bog: tufts, a few pools of standing water, and half-sunk logs at each end. */
function bog(parts, random, pitch) {
  const length = pitch.to - pitch.from;
  const middle = (pitch.from + pitch.to) / 2;
  // Tufts round the rim, off the line of the track.
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2 + random() * 0.1;
    const along = Math.cos(a) * (length / 2 + 4.5 + random() * 3);
    const across = Math.sin(a) * (6 + random() * 3.5);
    if (Math.abs(across) < 4.4) continue;
    const { x, z } = onTrail(middle + along, across);
    tuft(parts, random, x, z, random() < 0.4);
  }
  // Flat pools, opaque, each on ground level enough for it to lie flat.
  let placed = 0;
  for (let attempt = 0; attempt < 40 && placed < 3; attempt++) {
    const side = placed % 2 ? 1 : -1;
    const radius = 1 + random() * 0.8;
    const { x, z } = onTrail(middle + (random() - 0.5) * length, side * (5.6 + radius + random() * 1.5));
    const level = terrainHeight(x, z);
    const flat = [0, 1, 2, 3, 4, 5].every(
      k => Math.abs(terrainHeight(x + Math.cos(k * 1.05) * radius, z + Math.sin(k * 1.05) * radius) - level) < 0.1,
    );
    if (!flat) continue;
    parts.add(new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, 0.04, 10), POOL_RIM, { x, y: level + 0.03, z });
    parts.add(new THREE.CylinderGeometry(radius, radius, 0.04, 10), POOL, { x, y: level + 0.055, z });
    placed++;
  }
  // Logs lying across the shoulders at each end, half sunk.
  for (const end of [pitch.from - 3, pitch.to + 3]) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const direction = end < middle ? -1 : 1;
        const { x, z, p } = onTrail(end + direction * k * 0.95, side * 4.9, random() * 0.2);
        const yaw = Math.atan2(-p.dz * side, p.dx * side) + (random() - 0.5) * 0.3;
        const radius = 0.26 + random() * 0.08;
        const long = 2.6 + random() * 0.9;
        const color = LOG[Math.floor(random() * LOG.length)];
        parts.add(new THREE.CylinderGeometry(radius, radius, long, 6), color, {
          x,
          y: terrainHeight(x, z) + radius * 0.1,
          z,
          rx: Math.PI / 2,
          ry: yaw,
        });
        for (const sign of [-1, 1]) {
          parts.add(new THREE.CylinderGeometry(radius * 0.8, radius * 0.8, 0.03, 6), LOG_END, {
            x: x + Math.sin(yaw) * (long / 2) * sign,
            y: terrainHeight(x, z) + radius * 0.1,
            z: z + Math.cos(yaw) * (long / 2) * sign,
            rx: Math.PI / 2,
            ry: yaw,
          });
        }
      }
    }
  }
}

/** True where something solid may stand: no nearer a way than the rules allow. */
function clearOfWays(x, z) {
  return !TRAIL.isNear(x, z, 14) && !OTHER_WAYS.some(way => way.isNear(x, z, way === ROCKTOWN.road ? 7 : 4));
}

/** Scree round the foot of each half of the rib of rock, 1.2 m out from its face: low boulders that overlap, so no car reaches the face. */
function scree(parts, obstacles, random) {
  const { spur } = ROCKTOWN;
  const [near, far] = spur.reach;
  const half = spur.through / 2 - 2;
  const cut = 10.5;
  const out = 1.2;
  for (const [a0, a1] of [
    [far, spur.a - cut],
    [spur.a + cut, near],
  ]) {
    const corners = [
      [a0 - out, spur.c - half - out],
      [a1 + out, spur.c - half - out],
      [a1 + out, spur.c + half + out],
      [a0 - out, spur.c + half + out],
    ];
    for (let side = 0; side < 4; side++) {
      const [p, q] = [corners[side], corners[(side + 1) % 4]];
      const count = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.6);
      for (let k = 0; k < count; k++) {
        const [x, z] = ROCKTOWN.at(p[0] + ((q[0] - p[0]) * k) / count, p[1] + ((q[1] - p[1]) * k) / count);
        if (!clearOfWays(x, z)) continue;
        const size = 1.05 + random() * 0.35;
        boulder(parts, random, x, z, size, SANDSTONE[Math.floor(random() * SANDSTONE.length)]);
        obstacles.push({ x, z, radius: size * 0.82 });
      }
    }
  }
}

/** The short posts with an orange top along the trail, one instanced mesh. */
function markers(group, random) {
  const parts = new PartsBuilder({ bevel: 0.02 });
  parts.box(0.15, 1.05, 0.15, TIMBER, { y: 0.5 });
  parts.box(0.2, 0.24, 0.2, PAINT, { y: 1.07 });
  const spots = [];
  let s = 20 + random() * 10;
  let side = 1;
  while (s < TRAIL.length - 10) {
    const { x, z } = onTrail(s, side * POST_OFF);
    if (GATES.every(g => Math.abs(g - s) > 6)) spots.push({ x, z, yaw: random() * Math.PI });
    s += POST_EVERY[0] + random() * (POST_EVERY[1] - POST_EVERY[0]);
    side = -side;
  }
  const mesh = new THREE.InstancedMesh(parts.geometry(), vertexColorMaterial, spots.length);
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

/** Builds the hard trail's dressing into `group`, and pushes what is solid of it to `obstacles`. */
export function buildTrail(group, obstacles) {
  const random = createRandom(7331);
  const parts = new PartsBuilder();
  for (const s of GATES) gate(parts, obstacles, s);
  for (const pitch of ROCKTOWN.pitches) {
    if (pitch.kind === 'slab') slab(parts, obstacles, random, pitch);
    else bog(parts, random, pitch);
  }
  scree(parts, obstacles, random);
  group.add(parts.mesh());
  markers(group, random);
}
