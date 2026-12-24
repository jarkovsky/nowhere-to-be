// The ruins in the middle of the rainforest: a walled court that the track runs through, and on one side
// of it a stepped temple with a great calm stone face looking out over whoever drives in, all of it
// moss-grown, its walls broken down here and there, and a tree standing on its top with its roots down
// over the steps. Everything is built round the court's middle, `x` the way the track runs and `z`
// across it (see COURT in rainforest.js).
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { PartsBuilder, localFrame, triangleGeometry } from '../build.js';
import { rockMaterial, softenRock } from '../rocks.js';
import { terrainHeight } from '../terrain.js';

const STONE = ['#8b8776', '#7f7c6b', '#938d79', '#77756a'];
const MOSS = ['#647d38', '#577034', '#738a3e'];
const DARK = '#2c2a23';

/** The gates the track goes through are this wide between their pillars. */
const GATE = 10;
/** The temple's front, how far back it goes and how far it reaches to either side. */
const TEMPLE = { front: 14.5, back: 33, half: 13.5 };
/** Where the wall across the track from the temple has fallen in, a car's way out into the trees: from and to along it. */
const BREACH = [6, 14.5];

export function* ruinsSlices(kit) {
  const { court } = kit.land;
  const rotation = Math.atan2(-court.dz, court.dx);
  yield* kit.stand(
    'ruins',
    function* (group, obstacles) {
      group.position.set(court.x, terrainHeight(court.x, court.z), court.z);
      group.rotation.y = rotation;
      group.updateMatrixWorld(true);
      const world = localFrame(0, 0, rotation);
      const out = (x, z) => {
        const p = world(x, z);
        return { x: court.x + p.x, z: court.z + p.z };
      };
      const floor = (x, z) => {
        const p = out(x, z);
        return terrainHeight(p.x, p.z) - group.position.y;
      };
      const wall = (ax, az, bx, bz, radius) => {
        const [a, b] = [out(ax, az), out(bx, bz)];
        obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius });
      };
      const block = (x, z, halfX, halfZ) => obstacles.push({ ...out(x, z), halfX, halfZ, rotation });
      const random = createRandom(8209);
      const stone = () => STONE[Math.floor(random() * STONE.length)];
      const moss = () => MOSS[Math.floor(random() * MOSS.length)];

      const parts = new PartsBuilder({ bevel: 0.12 });
      yield* walls(parts, { random, stone, moss, floor, wall, court });
      yield 'ruins';
      yield* temple(parts, { random, stone, moss, floor });
      block(0, (TEMPLE.front + TEMPLE.back) / 2, TEMPLE.half, (TEMPLE.back - TEMPLE.front) / 2);
      yield 'ruins';
      group.add(parts.mesh({ material: rockMaterial }));
      yield 'ruins';
      const face = new THREE.Mesh(yield* stoneFace(), rockMaterial);
      face.position.set(0, 1.5, TEMPLE.front + 1.1);
      face.rotation.y = Math.PI;
      face.castShadow = face.receiveShadow = true;
      group.add(face);
      block(0, TEMPLE.front - 0.5, 4.7, 1.6);
      yield 'ruins';
      group.add(pavement({ random, floor }));
    },
    { sight: 420 },
  );
}

/** A run of blocks from (ax, az) to (bx, bz), in courses, as high as `high(t)` has it along the way. */
function run(parts, { random, stone, moss, floor }, [ax, az], [bx, bz], thick, high) {
  const length = Math.hypot(bx - ax, bz - az);
  const turn = Math.atan2(-(bz - az), bx - ax);
  const COURSE = 0.95;
  for (let row = 0; row < 5; row++) {
    let at = row % 2 ? -0.4 : 0;
    while (at < length - 0.3) {
      const long = 1.9 + random() * 1.1;
      const [from, to] = [Math.max(0, at), Math.min(length, at + long)];
      at += long + 0.04;
      const t = (from + to) / 2 / length;
      const [x, z] = [lerp(ax, bx, t), lerp(az, bz, t)];
      const top = high(t) - row * COURSE;
      if (top < COURSE * 0.45 || to - from < 0.35) continue;
      const y = floor(x, z) - 0.3 + row * COURSE;
      const slip = (random() - 0.5) * 0.12;
      parts.box(to - from, COURSE - 0.05, thick + (random() - 0.5) * 0.14, stone(), {
        x,
        y: y + COURSE / 2,
        z: z + slip,
        ry: turn + (random() - 0.5) * 0.035,
        rz: (random() - 0.5) * 0.02,
      });
      // Moss lies along whatever block has nothing on it.
      if (top < COURSE * 1.45 && random() < 0.86) {
        parts.box((to - from) * (0.75 + random() * 0.3), 0.2, thick * (0.95 + random() * 0.25), moss(), {
          x,
          y: y + COURSE + 0.02,
          z: z + slip,
          ry: turn,
        });
      }
    }
  }
}

/** The walls round the court, with a gate at either end of it, a breach across from the temple, and the pillars at the gates. */
function* walls(parts, look) {
  const { random, stone, moss, floor, wall, court } = look;
  const { halfAlong, halfAcross } = court;
  const broken = seed => t => 1 + 2.7 * smoothstep(valueNoise(t * 5 + seed, seed, 8219), 0.2, 0.75);
  const lay = (a, b, seed) => {
    run(parts, look, a, b, 1.25, broken(seed));
    wall(...a, ...b, 0.75);
  };
  const [w, d] = [halfAlong, halfAcross];
  for (const side of [-1, 1]) {
    lay([side * w, side * GATE * 0.5 + side * 0.6], [side * w, side * d], 3 + side);
    lay([side * w, -side * GATE * 0.5 - side * 0.6], [side * w, -side * d], 8 + side);
    yield 'ruins';
    lay([side * w, d], [side * TEMPLE.half, d], 13 + side);
  }
  lay([-w, -d], [BREACH[0], -d], 21);
  lay([BREACH[1], -d], [w, -d], 23);
  yield 'ruins';
  // The pillars, one of them broken off short, each other one with a stone cat sitting on it.
  let k = 0;
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const [x, z] = [end * w, side * (GATE / 2 + 0.75)];
      const y = floor(x, z) - 0.3;
      const tall = k === 2 ? 2.4 : 4.6;
      parts.box(2, 0.7, 2, stone(), { x, y: y + 0.35, z });
      for (let h = 0; h < tall; h += 1.15)
        parts.box(1.5, 1.1, 1.5, stone(), { x, y: y + 1.25 + h, z, ry: (random() - 0.5) * 0.06 });
      const top = y + 0.7 + Math.ceil(tall / 1.15) * 1.15;
      if (k !== 2) {
        parts.box(1.95, 0.45, 1.95, stone(), { x, y: top + 0.2, z });
        cat(parts, x, top + 0.4, z, end * (Math.PI / 2), stone());
      }
      parts.box(1.4, 0.16, 1.5, moss(), { x: x + 0.12, y: top + (k === 2 ? 0.05 : 0.47), z: z + 0.1 });
      wall(x, z, x, z + side * 0.1, 1);
      k++;
    }
  }
  // What has come down off them, lying up against the foot of the wall.
  for (let i = 0; i < 9; i++) {
    const [x, z] = [lerp(-w + 3, BREACH[0] - 2, random()), -d + 1.1 + random() * 0.5];
    parts.box(0.8 + random() * 0.6, 0.7, 0.8, stone(), {
      x,
      y: floor(x, z) + 0.2,
      z,
      ry: random() * 3,
      rx: (random() - 0.5) * 0.5,
    });
  }
}

/** A cat sitting bolt upright, cut from a few blocks and worn smooth, looking the way `turn` says. */
function cat(parts, x, y, z, turn, color) {
  const at = localFrame(x, z, turn);
  const put = (w, h, d, lx, ly, lz, rx = 0) => {
    const p = at(lx, lz);
    parts.box(w, h, d, color, { x: p.x, y: y + ly, z: p.z, ry: turn, rx });
  };
  put(0.9, 0.7, 1.15, 0, 0.35, -0.05);
  put(0.7, 1.1, 0.62, 0, 0.95, 0.12, -0.2);
  put(0.72, 0.62, 0.66, 0, 1.72, 0.3);
  put(0.4, 0.3, 0.3, 0, 1.6, 0.68);
  put(0.2, 0.26, 0.16, -0.25, 2.1, 0.22);
  put(0.2, 0.26, 0.16, 0.25, 2.1, 0.22);
  put(0.24, 0.8, 0.26, -0.22, 0.45, 0.5);
  put(0.24, 0.8, 0.26, 0.22, 0.45, 0.5);
}

/** The temple: broad steps going up on either side of the face, a dark doorway at the top and a tree grown over it all. */
function* temple(parts, { random, stone, moss, floor }) {
  const TIERS = 5;
  const TALL = 2.15;
  const y0 = floor(0, TEMPLE.front) - 0.5;
  for (let k = 0; k < TIERS; k++) {
    const half = TEMPLE.half - k * 2.1;
    const [front, back] = [TEMPLE.front + k * 1.9, TEMPLE.back - k * 1.6];
    const y = y0 + k * TALL;
    // A core, dark in the joints, with a face of blocks round its front and sides.
    parts.box(half * 2 - 0.5, TALL, back - front - 0.5, '#5d5a4c', { x: 0, y: y + TALL / 2, z: (front + back) / 2 });
    const rows = 2;
    for (let row = 0; row < rows; row++) {
      const h = TALL / rows;
      const lay = (ax, az, bx, bz, turn) => {
        const length = Math.hypot(bx - ax, bz - az);
        for (let at = row * 0.8 - 0.8; at < length - 0.2; ) {
          const long = 1.8 + random() * 1.2;
          const [from, to] = [Math.max(0, at), Math.min(length, at + long)];
          at += long + 0.05;
          if (to - from < 0.3 || random() < 0.035) continue;
          const t = (from + to) / 2 / length;
          parts.box(to - from, h - 0.05, 0.9, stone(), {
            x: lerp(ax, bx, t),
            y: y + (row + 0.5) * h,
            z: lerp(az, bz, t),
            ry: turn + (random() - 0.5) * 0.02,
          });
        }
      };
      lay(-half, front, half, front, 0);
      lay(-half, front + 0.4, -half, back, Math.PI / 2);
      lay(half, front + 0.4, half, back, Math.PI / 2);
    }
    yield 'ruins';
    // Moss in cushions along the edge of every step.
    for (let x = -half; x < half; x += 1.5 + random() * 1.6) {
      if (random() < 0.25) continue;
      parts.box(1.2 + random() * 1.4, 0.24, 0.9 + random() * 0.9, moss(), {
        x,
        y: y + TALL + 0.03,
        z: front + 0.4 + random() * 0.5,
        ry: (random() - 0.5) * 0.3,
      });
    }
  }
  // The block the face stands on.
  for (const [x, long] of [
    [-3.2, 2.9],
    [-0.1, 3.1],
    [3.1, 3],
  ])
    parts.box(long, 1.35, 3, stone(), { x, y: y0 + 0.95, z: TEMPLE.front - 0.5 });
  // The shrine on the top step, with a doorway into the dark.
  const top = y0 + TIERS * TALL;
  const z = TEMPLE.front + TIERS * 1.9 + 1.6;
  parts.box(5.6, 3, 4, '#837f6e', { x: 0, y: top + 1.5, z: z + 0.6 });
  parts.box(1.7, 2.1, 0.3, DARK, { x: 0, y: top + 1.05, z: z - 1.42 });
  for (const side of [-1, 1]) parts.box(0.6, 2.3, 0.5, stone(), { x: side * 1.2, y: top + 1.15, z: z - 1.5 });
  parts.box(3.4, 0.6, 0.6, stone(), { x: 0, y: top + 2.55, z: z - 1.5 });
  parts.box(6.4, 0.5, 4.8, stone(), { x: 0, y: top + 3.2, z: z + 0.6 });
  parts.box(5.6, 0.3, 4.2, moss(), { x: 0.2, y: top + 3.55, z: z + 0.7 });
  // The roots of the tree on it, down over the steps to the ground.
  const bark = ['#8d7f69', '#7d705c'];
  for (const [side, spread, reach] of [
    [-1, 2.6, 5],
    [-1, 5.2, 4],
    [1, 3.4, 5],
    [1, 6, 4],
    [1, 8.2, 3],
  ]) {
    let from = { x: side * 0.8 + 1.5, y: top + 3.8, z: z + 0.4 };
    for (let k = TIERS; k > TIERS - reach; k--) {
      const t = (TIERS - k + 1) / reach;
      const x = 1.5 + side * lerp(1.8, spread + 1.4, t) + (random() - 0.5) * 0.7;
      const edge = TEMPLE.front + (k - 1) * 1.9 - 0.35;
      const high = y0 + k * TALL;
      const thick = lerp(0.62, 0.34, t);
      const over = { x, y: high + 0.2, z: edge };
      parts.beam(from, over, thick, bark[k % 2]);
      from = { x: x + (random() - 0.5) * 0.4, y: high - TALL + 0.15, z: edge - 0.15 };
      parts.beam(over, from, thick * 0.92, bark[k % 2]);
    }
  }
}

/** Where the tree on the temple's top stands in the world, for it to be drawn with the rest. */
export function templeTree(land) {
  const { court } = land;
  const { x, z } = localFrame(court.x, court.z, Math.atan2(-court.dz, court.dx))(1.5, TEMPLE.front + 11.6);
  return { x, z, y: terrainHeight(court.x, court.z) - 0.5 + 5 * 2.15 + 3.1 };
}

/** The court's floor, but for the way through it: flagstones, a good few of them gone. */
function pavement({ random, floor }) {
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  for (let x = -21.5; x < 22; x += 2.3) {
    for (let z = -18.5; z < TEMPLE.front - 1; z += 2.3) {
      const patch = valueNoise(x / 6 + 3, z / 6, 8231);
      if (Math.abs(z) < 3.2 || patch > 0.62 || random() < 0.12) continue;
      const [half, turn] = [0.95 + random() * 0.18, (random() - 0.5) * 0.12];
      const [px, pz] = [x + (random() - 0.5) * 0.3, z + (random() - 0.5) * 0.3];
      const corners = [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ].map(([a, b]) => {
        const [cx, cz] = [
          px + (a * Math.cos(turn) + b * Math.sin(turn)) * half,
          pz + (b * Math.cos(turn) - a * Math.sin(turn)) * half,
        ];
        return [cx, floor(cx, cz) + 0.045, cz];
      });
      color.set(STONE[Math.floor(random() * 4)]).lerp(new THREE.Color(MOSS[0]), clamp(patch * 1.1, 0, 0.6));
      for (const k of [0, 1, 2, 0, 2, 3]) {
        positions.push(...corners[k]);
        colors.push(color.r * 0.86, color.g * 0.86, color.b * 0.86);
      }
    }
  }
  const mesh = new THREE.Mesh(triangleGeometry(positions, colors), rockMaterial);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * The stone face, 8 m wide and 9 m high, looking along +z: closed eyes under a broad brow, a flat
 * nose and a wide mouth at rest, a band of beads over its forehead and long ears, cut as a sheet that
 * stands out as far as each of them does.
 */
function* stoneFace() {
  const COLUMNS = 32;
  const ROWS = 40;
  const [WIDE, HIGH] = [8.2, 9.4];
  const bump = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
  const ridge = (d, w) => Math.exp(-((d / w) ** 2));
  const depth = (x, y) => {
    const a = Math.abs(x);
    // The head itself, round to its sides, with its jaw drawn in.
    const jaw = lerp(2.55, 3.15, smoothstep(y, 0.3, 3.6));
    let d = 2.5 * Math.sqrt(Math.max(0, 1 - (a / (jaw + 0.35)) ** 2.6)) * smoothstep(y, -0.4, 1.1);
    // The brow, in one line over both eyes and down into the nose.
    const brow = 5.75 + 0.35 * Math.sin(Math.min(1, a / 2.6) * Math.PI) - 0.1 * a;
    d += 0.5 * ridge(y - brow, 0.27) * smoothstep(3, a, 2.2);
    d -= 0.85 * bump(a, y, 1.42, 4.85, 1.05, 0.62);
    // Lids closed over full eyes.
    d += 1.05 * bump(a, y, 1.42, 4.8, 0.8, 0.44);
    // The nose, broad at its foot.
    const nose = lerp(0.85, 0.34, smoothstep(y, 3.1, 5.4));
    d +=
      lerp(1.05, 0.35, smoothstep(y, 3.1, 5.6)) *
      ridge(x, nose) *
      smoothstep(y, 2.75, 3.15) *
      (1 - smoothstep(y, 5.4, 6));
    d += 0.35 * bump(a, y, 0.72, 3.25, 0.32, 0.3);
    // The mouth: full lips, turned up a little at the corners.
    const lips = 1.95 + 0.09 * a * a;
    const wide = 1 - smoothstep(a, 1.35, 1.9);
    d += 0.62 * ridge(y - lips - 0.3, 0.24) * wide + 0.6 * ridge(y - lips + 0.32, 0.27) * wide;
    d -= 0.36 * ridge(y - lips, 0.1) * wide;
    d += 0.4 * bump(x, y, 0, 0.75, 1, 0.45) + 0.25 * bump(a, y, 2, 3.1, 0.8, 0.8);
    // The band round its head, and what stands over it.
    const band = smoothstep(y, 6.5, 6.62) * (1 - smoothstep(y, 7.25, 7.37));
    d += band * (0.5 + 0.22 * Math.abs(Math.sin(x * 2.6)));
    d += smoothstep(y, 7.37, 7.5) * (0.25 + 0.2 * Math.abs(Math.cos(x * 1.5)));
    // Long ears at its sides.
    if (a > 3) d = Math.max(d, 0.95 * (1 - smoothstep(Math.abs(y - 4.2), 1.6, 2)) * (1 - smoothstep(a, 3.75, 3.95)));
    // And the block behind it, that it was cut from.
    return Math.max(d, 0.25);
  };
  /** The lines cut into it: where the lids meet, round the eyes, under the brow and between the lips. */
  const cutLine = (x, y) => {
    const a = Math.abs(x);
    const eye = 1 - smoothstep(Math.abs(a - 1.42), 0.8, 1.05);
    const bow = 0.16 * (a - 1.42) ** 2;
    return Math.max(
      ridge(y - 4.55 - bow, 0.12) * eye,
      0.8 * ridge(y - 5.32 + bow * 1.6, 0.14) * eye,
      ridge(y - 1.95 - 0.09 * a * a, 0.13) * (1 - smoothstep(a, 1.5, 1.9)),
      0.7 * ridge(y - 6.5, 0.1),
    );
  };
  const grid = [];
  for (let j = 0; j <= ROWS; j++) {
    grid.push(
      Array.from({ length: COLUMNS + 1 }, (_, i) => {
        const [x, y] = [(i / COLUMNS - 0.5) * WIDE, (j / ROWS) * HIGH];
        const rim = i === 0 || i === COLUMNS || j === ROWS;
        const worn = (valueNoise(x * 1.7 + 5, y * 1.7, 8237) - 0.5) * 0.16;
        return [x, y - 0.8, rim ? -1.5 : depth(x, y) + worn];
      }),
    );
    if (j % 8 === 0) yield 'face';
  }
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const [stone, shade, moss] = [new THREE.Color('#99937e'), new THREE.Color('#59564a'), new THREE.Color(MOSS[0])];
  const [e, f] = [new THREE.Vector3(), new THREE.Vector3()];
  const triangle = (a, b, c) => {
    e.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    f.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    e.cross(f).normalize();
    const [x, y, z] = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3);
    // Darker the deeper it is cut, streaked where the rain runs down, and moss on whatever faces up.
    const high = y + 0.8;
    const around = (depth(x + 0.5, high) + depth(x - 0.5, high) + depth(x, high + 0.5) + depth(x, high - 0.5)) / 4;
    const cut = clamp((around - z) * 1.7, 0, 0.75);
    const streak = smoothstep(valueNoise(x * 2.2, y * 0.28, 8243), 0.55, 0.8) * 0.4;
    color.copy(stone).multiplyScalar(0.9 + valueNoise(x * 1.3, y * 1.3, 8249) * 0.2);
    color.lerp(shade, Math.max(cut, streak, cutLine(x, high) * 0.95));
    const grown =
      smoothstep(e.y, 0.3, 0.75) * 0.85 + smoothstep(valueNoise(x * 0.8 + 7, y * 0.6, 8251), 0.6, 0.78) * 0.5;
    color.lerp(moss, clamp(grown, 0, 0.9));
    positions.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
  };
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLUMNS; i++) {
      const [a, b, c, d] = [grid[j][i], grid[j][i + 1], grid[j + 1][i], grid[j + 1][i + 1]];
      triangle(a, b, c);
      triangle(c, b, d);
    }
    if (j % 8 === 0) yield 'face';
  }
  return softenRock(triangleGeometry(positions, colors), 48);
}
