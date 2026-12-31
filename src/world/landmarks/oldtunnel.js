// The old line's tunnel: where the branch to the quarry ran through a rib of hill (FOOTHILLS.oldTunnel),
// the cutting is roofed over for 44 m and the track goes through the hill in a brick-lined railway
// tunnel, a horseshoe 6 m wide and 5.2 m high with a brick portal at each end. Inside, the old rails
// are still in the floor, a lamp hangs every 10 m, a refuge niche holds a forgotten lamp and a few
// bats hang from the roof. The light is painted onto the lining, as the mountain tunnel's is, so it
// looks the same by day and at night. The walls are solid out to the sides of the cutting, the
// camera keeps out of the roof (see the occluders), and an old wagon stands on a length of rail
// outside each mouth, with a buffer stop at the end of the line in the quarry's yard.
import * as THREE from 'three';
import { createRandom, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { groundMaterial } from '../detail.js';
import { colorAsGround } from '../groundcolor.js';
import { bat } from '../critterparts.js';
import { archAt as roofArch, roofAlong } from '../roofs.js';
import { Faces as WallFaces } from './house.js';
import { sweep } from './timber.js';

const { oldLine: LINE, oldTunnel: SITE } = FOOTHILLS;
/** Half the length of the roofed bore, and how far the portal's face stands beyond it. */
const HALF_LENGTH = 22;
const FACE = 1.4;
/** Half the width of the bore, the height of its walls before the arch springs, and its crown above the floor. */
const HALF = 3;
const SPRING = 2.2;
const CROWN = SPRING + HALF;
/** How high the earth over the bore stands above the floor. */
const ROOF = 7.4;
/** How far the lining's floor lies above the ground under it. */
const FLOOR = 0.065;
/** The rails are 1.435 m apart. */
const GAUGE = 0.72;
/** How far the camera is from the middle of the bore when it is drawn as a plain skin, in metres. */
const INSIDE_FAR = 110;
const NICHE = { d: 8, side: -1 };

const BRICK = new THREE.Color('#85523f');
const BALLAST = new THREE.Color('#6d655c');
/** What the bricks and the mortar between them come to, seen from far off. */
const BRICKWORK = new THREE.Color('#7f5f50');
const SOOT = new THREE.Color('#2b2523');
const STONE = new THREE.Color('#b4ae9c');
const WARM = new THREE.Color('#ffc784');
const DAYLIGHT = new THREE.Color('#d9d6c8');
const IRON = new THREE.Color('#2e2a28');
const ENAMEL = new THREE.Color('#3d5347');
/** The inside of a lamp's shade, and its bulb: bright in every light. */
const GLASS = new THREE.Color('#ffdf9f');
const GLOW = new THREE.Color('#fff3cf');
const STEEL = new THREE.Color('#8f877b');
const RUST = new THREE.Color('#6e4a35');
const RUST_DARK = new THREE.Color('#4c382c');
const PUDDLE = new THREE.Color('#6f8792');

/** The point `d` metres along the tunnel from its middle and `across` metres to the right of it: { x, z, dx, dz }. */
function frame(d, across = 0) {
  const p = LINE.at(SITE.s + d);
  return { x: p.x - p.dz * across, z: p.z + p.dx * across, dx: p.dx, dz: p.dz };
}
/** The ground's height there. */
const groundAt = (d, across = 0) => {
  const p = frame(d, across);
  return terrainHeight(p.x, p.z);
};
/** The floor's height at `d`: the ground along the line. */
const floorAt = d => groundAt(d);

/** True inside the roofed bore, for the horn's echo. */
export function insideOldTunnel(x, z) {
  if (Math.abs(x - SITE.x) > 40 || Math.abs(z - SITE.z) > 40) return false;
  const near = LINE.nearest(x, z);
  return Math.abs(near.s - SITE.s) < HALF_LENGTH + FACE && near.distance < HALF;
}

const indoors = { cover: 0, color: new THREE.Color(0xd8b88c) };

/**
 * The light on whatever is driving through the tunnel at (x, z), as the mountain tunnel gives its own
 * (see tunnelLight in vallavik.js): `cover` is how far out of the daylight and the rain it is, and
 * `color` the colour of the lamps. The mouths let the daylight in, so it is never quite out of it.
 */
export function oldTunnelLight(x, z) {
  indoors.cover = 0;
  if (Math.abs(x - SITE.x) > 40 || Math.abs(z - SITE.z) > 40) return indoors;
  const near = LINE.nearest(x, z);
  if (near.distance < HALF + 0.5) {
    const depth = HALF_LENGTH + FACE - Math.abs(near.s - SITE.s);
    indoors.cover = 0.95 * smoothstep(depth, 0, 5);
  }
  return indoors;
}

/** Where the lamps hang along the bore, as metres from its middle; and the forgotten lamp in the niche. */
const LAMPS = [-20, -10, 0, 10, 20];
const NICHE_LAMP = { d: NICHE.d, across: NICHE.side * (HALF + 0.1), y: 0.7 };

/**
 * The light on the lining at `d` metres along, `across` to the right and `y` up, into `out`: a dim
 * grey from the mouths' daylight, the warm pools under each lamp and the glow of the niche's lamp.
 */
function lightAt(d, across, y, out) {
  let warm = 0;
  for (const lamp of LAMPS) {
    const r = Math.hypot(d - lamp, across * 0.75, (y - (CROWN - 0.8)) * 0.6);
    // The shades throw it down: over a lamp the crown is dark but for what comes back off the walls.
    const thrown = smoothstep(CROWN - 0.55 - y + 0.09 * Math.abs(d - lamp), -0.35, 0.7);
    warm += (0.25 + 0.75 * thrown) / (1 + (r / 3.1) ** 2) ** 1.35;
  }
  const niche = Math.hypot(d - NICHE_LAMP.d, across - NICHE_LAMP.across, y - NICHE_LAMP.y);
  const glow = 0.8 / (1 + (niche / 1.6) ** 2);
  const day = smoothstep(Math.abs(d), HALF_LENGTH - 7, HALF_LENGTH + 1);
  return out
    .setRGB(0.17, 0.165, 0.18)
    .lerp(DAYLIGHT, 0.6 * day)
    .add(scratch.copy(WARM).multiplyScalar(Math.min(1.05, warm * 1.02) + glow));
}
const scratch = new THREE.Color();

/** A box's six faces as quads of vertex colours: `paint(corner, out)` colours each corner. */
function addBox(faces, [cx, cy, cz], [sx, sy, sz], yaw, paint) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const corner = (u, v, w) => {
    const [lx, lz] = [u * sx, w * sz];
    return [cx + lx * cos + lz * sin, cy + v * sy, cz - lx * sin + lz * cos];
  };
  const [a, b, c, d, e, f, g, h] = [
    corner(-0.5, -0.5, -0.5),
    corner(0.5, -0.5, -0.5),
    corner(-0.5, 0.5, -0.5),
    corner(0.5, 0.5, -0.5),
    corner(-0.5, -0.5, 0.5),
    corner(0.5, -0.5, 0.5),
    corner(-0.5, 0.5, 0.5),
    corner(0.5, 0.5, 0.5),
  ];
  for (const quad of [
    [a, c, b, d],
    [e, f, g, h],
    [a, e, c, g],
    [b, d, f, h],
    [c, g, d, h],
    [a, b, e, f],
  ])
    faces.quad(...quad, paint);
}

/** Triangles each with a colour of its own at every corner. */
class Faces {
  constructor() {
    this.positions = [];
    this.colors = [];
  }

  triangle(a, b, c, paint) {
    const out = new THREE.Color();
    for (const corner of [a, b, c]) {
      this.positions.push(corner[0], corner[1], corner[2]);
      paint(corner, out);
      this.colors.push(out.r, out.g, out.b);
    }
  }

  quad(a, b, c, d, paint) {
    this.triangle(a, b, c, paint);
    this.triangle(c, b, d, paint);
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** The bore's cross-section as [metres to the right, metres up], up the left wall, over the arch and down the right. */
const SECTION = (() => {
  const points = [
    [-HALF, -0.4],
    [-HALF, SPRING],
  ];
  for (let k = 1; k < 12; k++) {
    const angle = Math.PI - (k / 12) * Math.PI;
    points.push([Math.cos(angle) * HALF, SPRING + Math.sin(angle) * HALF]);
  }
  points.push([HALF, SPRING], [HALF, -0.4]);
  return points;
})();

/** Bricks as they were fired, some hard burnt and dark and some pale, and the mortar between them. */
const BRICKS = ['#8d6350', '#865a48', '#956b57', '#7c5243', '#8a5f4c', '#9b745f', '#754c40', '#8c624f'].map(
  color => new THREE.Color(color),
);
const MORTAR = new THREE.Color('#5d5047');
const BLOCKS = ['#a59e8b', '#98917f', '#b0a995', '#8c8676'].map(color => new THREE.Color(color));
const LIME = new THREE.Color('#c9c2ad');
const DAMP = new THREE.Color('#39402f');
/** How high and how long a brick is, with its mortar: bigger than life, so the courses are seen from a car. */
const [COURSE, STRETCH] = [0.21, 0.56];
/** The refuges in the walls where a man could stand clear of a train: how far along, on which side, and their sizes. */
const REFUGES = [NICHE, { d: -2, side: -1 }, { d: -12, side: 1 }, { d: 17.5, side: 1 }];
const REFUGE = { half: 0.52, sill: 0.42, spring: 1.62, deep: 0.5 };

/** A number from 0 to 1 for two whole numbers, always the same. */
const chance = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The line through the bore, a point and its floor every metre, to read between. */
const AXIS_FROM = -HALF_LENGTH - FACE - 1;
const createAxis = () =>
  Array.from({ length: 50 }, (_, k) => ({ ...frame(AXIS_FROM + k), floor: floorAt(AXIS_FROM + k) }));

/** The bore's wall `out` metres behind its face, `t` metres round it from the foot of the left wall: [across, up]. */
const FOOT = -0.12;
const ROUND = 2 * (SPRING - FOOT) + Math.PI * HALF;
function aroundAt(t, out = 0) {
  const wall = SPRING - FOOT;
  if (t <= wall) return [-HALF - out, FOOT + t];
  if (t >= ROUND - wall) return [HALF + out, FOOT + ROUND - t];
  const angle = Math.PI - (t - wall) / HALF;
  return [Math.cos(angle) * (HALF + out), SPRING + Math.sin(angle) * (HALF + out)];
}

/** The lining, the floor with its rails and sleepers, the lamps and the refuges: all lit by paint, not by the sky. */
function* buildInside() {
  const faces = new Faces();
  yield 'inside';
  const axis = createAxis();
  const light = new THREE.Color();
  const own = new THREE.Color();
  /** A point [along, across, up from the floor] on the map; `ground` for one up from the ground itself. */
  const place = ([d, across, y], ground = false) => {
    const k = Math.max(0, Math.min(axis.length - 2, Math.floor(d - AXIS_FROM)));
    const t = d - AXIS_FROM - k;
    const [p, q] = [axis[k], axis[k + 1]];
    const mix = key => p[key] + (q[key] - p[key]) * t;
    const [x, z] = [mix('x') - mix('dz') * across, mix('z') + mix('dx') * across];
    return [x, (ground ? terrainHeight(x, z) : mix('floor')) + y, z];
  };
  /** A flat piece with its corners in order round it, in `color` as the lamps light it, each corner `shades` as bright. */
  const piece = (corners, color, shades = [1, 1, 1, 1], ground = false) => {
    const at = corners.map(corner => place(corner, ground));
    const tones = corners.map(([d, across, y], k) => {
      lightAt(d, across, y, light);
      own.copy(color).multiply(light).multiplyScalar(shades[k]);
      return [own.r, own.g, own.b];
    });
    for (let k = 1; k + 1 < at.length; k++)
      for (const i of [0, k, k + 1]) {
        faces.positions.push(...at[i]);
        faces.colors.push(...tones[i]);
      }
  };
  /** A box from (d0, a0, y0) to (d1, a1, y1), darker underneath and paler on top. */
  const block = ([d0, a0, y0], [d1, a1, y1], color, ground = false) => {
    const at = (i, j, k) => [i ? d1 : d0, j ? a1 : a0, k ? y1 : y0];
    piece([at(0, 0, 1), at(1, 0, 1), at(1, 1, 1), at(0, 1, 1)], color, [1.08, 1.08, 1.08, 1.08], ground);
    piece([at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)], color, [0.4, 0.4, 0.4, 0.4], ground);
    for (const [p, q] of [
      [at(0, 0, 0), at(1, 0, 0)],
      [at(0, 1, 0), at(1, 1, 0)],
      [at(0, 0, 0), at(0, 1, 0)],
      [at(1, 0, 0), at(1, 1, 0)],
    ])
      piece([p, q, [q[0], q[1], y1], [p[0], p[1], y1]], color, [0.62, 0.62, 0.86, 0.86], ground);
  };
  /** Something round, `rows` of [up, radius] about (d, across), in `sides` faces; unlit if it is `bright`. */
  const turned = (d, across, rows, sides, color, bright = false) => {
    const [x, y, z] = place([d, across, 0]);
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let k = 0; k < sides; k++) {
        const [u, v] = [(k / sides) * Math.PI * 2, ((k + 1) / sides) * Math.PI * 2];
        const at = (row, angle) => [x + Math.cos(angle) * row[1], y + row[0], z + Math.sin(angle) * row[1]];
        const paint = (corner, out) => {
          out.copy(color);
          if (!bright) out.multiplyScalar(0.8 + 0.35 * Math.cos(u));
        };
        faces.quad(at(rows[i], u), at(rows[i], v), at(rows[i + 1], u), at(rows[i + 1], v), paint);
      }
    }
  };

  // How the wall has weathered at (d, y) on `side`: soot over the crown where the engines blew off,
  // dark streaks where the water comes through and pale ones where it left its lime, and green damp along the foot.
  const weather = (color, d, up, side) => {
    const seep = valueNoise(d * 0.9 + side * 40, up * 0.22 + 3, 881);
    const lime = valueNoise(d * 1.9 + side * 70, up * 0.3 + 9, 882);
    color.lerp(SOOT, 0.82 * smoothstep(up + 0.5 * valueNoise(d * 0.6, up, 883), SPRING + 1.1, CROWN + 0.1));
    color.lerp(DAMP, 0.6 * smoothstep(seep, 0.6, 0.78) * (1 - smoothstep(up, 3.2, 4.6)));
    color.lerp(LIME, 0.42 * smoothstep(lime, 0.68, 0.86) * smoothstep(up, 0.5, 1.3) * (1 - smoothstep(up, 3, 4.2)));
    return color.lerp(DAMP, 0.55 * (1 - smoothstep(up + 0.5 * seep, 0.2, 0.95)));
  };

  // The lining: the mortar as a skin just behind, and the bricks in their courses on it, a hand's breadth
  // of stone blocks along the foot. Round the refuges both stop at the opening.
  const courses = Math.round(ROUND / COURSE);
  const tall = ROUND / courses;
  const reach = HALF_LENGTH + FACE - 0.02;
  const holes = (d0, d1, side, up) => {
    let runs = [[d0, d1]];
    for (const refuge of REFUGES) {
      if (refuge.side !== side || up < REFUGE.sill - 0.1 || up > REFUGE.spring + REFUGE.half) continue;
      const rise = Math.max(0, up - REFUGE.spring);
      const half = Math.sqrt(Math.max(0, REFUGE.half ** 2 - rise * rise)) + 0.06;
      runs = runs.flatMap(([from, to]) => [
        [from, Math.min(to, refuge.d - half)],
        [Math.max(from, refuge.d + half), to],
      ]);
    }
    return runs.filter(([from, to]) => to - from > 0.03);
  };
  const tint = new THREE.Color();
  for (let j = 0; j < courses; j++) {
    const [low, high] = [aroundAt(j * tall), aroundAt((j + 1) * tall)];
    const [lowOut, highOut] = [aroundAt(j * tall, 0.03), aroundAt((j + 1) * tall, 0.03)];
    const up = (low[1] + high[1]) / 2;
    const side = Math.sign(low[0] + high[0]) || 1;
    for (let k = 0; k < 12; k++) {
      const [from, to] = [-reach + (k * reach) / 6, -reach + ((k + 1) * reach) / 6];
      for (const [d0, d1] of holes(from, to, side, up)) {
        weather(tint.copy(MORTAR), (d0 + d1) / 2, up, side);
        piece(
          [
            [d0, ...lowOut],
            [d1, ...lowOut],
            [d1, ...highOut],
            [d0, ...highOut],
          ],
          tint,
          [0.7, 0.7, 0.7, 0.7],
        );
      }
    }
    const footing = up < 0.42;
    const length = footing ? 0.95 : STRETCH;
    // Three courses of stretchers and one of headers, half as long, and the joints never in line.
    const long = !footing && j % 4 === 3 ? length / 2 : length;
    const count = Math.ceil((reach * 2) / long) + 1;
    const gap = 0.014;
    // A brick's face leans back a little from its foot, or stands a hair proud, so no two catch the light alike.
    const span = (t, out) => {
      const [across, y] = aroundAt(t, out);
      return [across, y];
    };
    yield 'inside';
    for (let k = 0; k < count; k++) {
      const d = -reach + (k - (j % 2 ? 0.5 : 0) - chance(j, 1) * 0.2) * long;
      const [d0, d1] = [Math.max(-reach, d + gap), Math.min(reach, d + long - gap)];
      if (d1 - d0 < 0.05) continue;
      const pick = chance(k + 1, j + 1);
      // Here and there one has fallen out, and the dark behind shows.
      if (!footing && pick > 0.991) continue;
      const out = -0.012 * chance(j + 3, k + 7);
      const [foot, head] = [span(j * tall + gap, out), span((j + 1) * tall - gap, out)];
      for (const [from, to] of holes(d0, d1, side, up)) {
        tint.copy((footing ? BLOCKS : BRICKS)[Math.floor(pick * (footing ? 4 : 8))]);
        weather(tint, (from + to) / 2, up, side);
        piece(
          [
            [from, ...foot],
            [to, ...foot],
            [to, ...head],
            [from, ...head],
          ],
          tint,
          [0.86, 0.9, 1.06, 1.02],
        );
      }
    }
    yield 'inside';
    if (j % 6 === 5) yield 'inside';
  }
  // Ribs of stone round the bore between the lamps, standing a little out of it.
  for (const d of [-15, -5, 5, 15]) {
    const stones = 26;
    for (let k = 0; k < stones; k++) {
      const [t0, t1] = [(k * ROUND) / stones + 0.012, ((k + 1) * ROUND) / stones - 0.012];
      const ring = (t, out) => aroundAt(t, out);
      const [a, b, c, e] = [ring(t0, -0.1), ring(t1, -0.1), ring(t0, 0.04), ring(t1, 0.04)];
      const up = (a[1] + b[1]) / 2;
      yield 'inside';
      tint.copy(BLOCKS[Math.floor(chance(k, d + 40) * 4)]);
      weather(tint, d, up, Math.sign(a[0]) || 1);
      const [d0, d1] = [d - 0.24, d + 0.24];
      piece(
        [
          [d0, ...a],
          [d1, ...a],
          [d1, ...b],
          [d0, ...b],
        ],
        tint,
      );
      for (const face of [d0, d1])
        piece(
          [
            [face, ...a],
            [face, ...b],
            [face, ...e],
            [face, ...c],
          ],
          tint,
          [0.8, 0.8, 0.5, 0.5],
        );
    }
  }
  yield 'inside';

  // The refuges: a deep dark recess with an arched head in a surround of stone, and a stone sill.
  for (const { d, side } of REFUGES) {
    const { half, sill, spring, deep } = REFUGE;
    const outline = [
      [-half, sill],
      [-half, 1],
      [-half, spring],
      ...[1, 2, 3, 4, 5].map(k => [-Math.cos((k * Math.PI) / 6) * half, spring + Math.sin((k * Math.PI) / 6) * half]),
      [half, spring],
      [half, 1],
      [half, sill],
    ];
    const wall = side * HALF;
    const back = side * (HALF + deep);
    for (let k = 0; k + 1 < outline.length; k++) {
      // Each stone ends a hair short of the next.
      const cut = t => [0, 1].map(axis => outline[k][axis] + (outline[k + 1][axis] - outline[k][axis]) * t);
      yield 'inside';
      const [[u0, y0], [u1, y1]] = [cut(0.012), cut(0.988)];
      tint.copy(BRICKS[(k * 3) % 8]);
      piece(
        [
          [d + u0, wall, y0],
          [d + u1, wall, y1],
          [d + u1, back, y1],
          [d + u0, back, y0],
        ],
        tint,
        [0.72, 0.72, 0.4, 0.4],
      );
      // The stones of the surround, from the opening outwards.
      const grow = ([u, y]) => {
        const over = Math.max(0, y - spring);
        const far = 1 + 0.2 / Math.hypot(u, over || 1e-9);
        return over > 0 ? [u * far, spring + over * far] : [u + Math.sign(u) * 0.2, y];
      };
      const [p, q] = [grow([u0, y0]), grow([u1, y1])];
      const face = side * (HALF - 0.05);
      tint.copy(BLOCKS[(k * 5 + (d > 0 ? 1 : 0)) % 4]);
      weather(tint, d + u0, y0, side);
      piece(
        [
          [d + u0, face, y0 + 0.008],
          [d + u1, face, y1 - 0.008],
          [d + q[0], face, q[1] - 0.008],
          [d + p[0], face, p[1] + 0.008],
        ],
        tint,
      );
      piece(
        [
          [d + p[0], face, p[1]],
          [d + q[0], face, q[1]],
          [d + q[0], wall, q[1]],
          [d + p[0], wall, p[1]],
        ],
        tint,
        [0.7, 0.7, 0.5, 0.5],
      );
      piece(
        [
          [d + u0, face, y0],
          [d + u1, face, y1],
          [d + u1, wall, y1],
          [d + u0, wall, y0],
        ],
        tint,
        [0.6, 0.6, 0.6, 0.6],
      );
    }
    // The back wall, in courses like the rest.
    for (let row = 0; row < 8; row++) {
      const [y0, y1] = [sill + row * 0.215, sill + (row + 1) * 0.215];
      const rise = Math.max(0, y1 - spring);
      const w = Math.sqrt(Math.max(0, half ** 2 - rise * rise));
      if (w < 0.05) continue;
      const pieces = row % 2 ? [-1, -0.33, 0.33, 1] : [-1, 0, 1];
      for (let k = 0; k + 1 < pieces.length; k++) {
        tint.copy(BRICKS[(row * 3 + k * 5) % 8]);
        piece(
          [
            [d + pieces[k] * w, back, y0],
            [d + pieces[k + 1] * w, back, y0],
            [d + pieces[k + 1] * w, back, y1],
            [d + pieces[k] * w, back, y1],
          ],
          tint,
          [0.4, 0.4, 0.46, 0.46],
        );
      }
    }
    piece(
      [
        [d - half, wall, sill],
        [d + half, wall, sill],
        [d + half, back, sill],
        [d - half, back, sill],
      ],
      BLOCKS[1],
      [0.9, 0.9, 0.5, 0.5],
    );
    block(
      [d - half - 0.26, side * (HALF - 0.1), sill - 0.2],
      [d + half + 0.26, side * (HALF + 0.02), sill - 0.005],
      BLOCKS[2],
    );
  }
  // The forgotten lamp stands on the sill of one of them, still alight: a square lantern with a ring on top.
  {
    const across = NICHE.side * (HALF + 0.12);
    turned(
      NICHE.d,
      across,
      [
        [REFUGE.sill, 0.13],
        [REFUGE.sill + 0.06, 0.13],
        [REFUGE.sill + 0.08, 0.1],
      ],
      8,
      IRON,
    );
    turned(
      NICHE.d,
      across,
      [
        [REFUGE.sill + 0.07, 0.085],
        [REFUGE.sill + 0.33, 0.085],
      ],
      8,
      GLASS,
      true,
    );
    turned(
      NICHE.d,
      across,
      [
        [REFUGE.sill + 0.32, 0.13],
        [REFUGE.sill + 0.42, 0.05],
        [REFUGE.sill + 0.48, 0.02],
      ],
      8,
      IRON,
    );
  }
  yield 'inside';

  // The floor: ballast from wall to wall, following the ground, dark with oil between the rails and damp at the sides.
  const strips = [-HALF - 0.02, -2.6, -2.1, -1.6, -1.2, -0.4, 0.4, 1.2, 1.6, 2.1, 2.6, HALF + 0.02];
  const lengths = 60;
  for (let i = 0; i < lengths; i++) {
    const [d0, d1] = [-reach + (i * reach * 2) / lengths, -reach + ((i + 1) * reach * 2) / lengths];
    for (let k = 0; k + 1 < strips.length; k++) {
      const middle = (strips[k] + strips[k + 1]) / 2;
      tint.set('#6f675b').multiplyScalar(0.84 + 0.3 * chance(i, k + 3));
      if (Math.abs(middle) < 0.5) tint.lerp(SOOT, 0.35);
      if (Math.abs(middle) > 2.6) tint.lerp(DAMP, 0.45);
      piece(
        [
          [d0, strips[k], FLOOR],
          [d0, strips[k + 1], FLOOR],
          [d1, strips[k + 1], FLOOR],
          [d1, strips[k], FLOOR],
        ],
        tint,
        undefined,
        true,
      );
    }
    yield 'inside';
  }
  // Loose stones of it, small and sharp, thickest along the shoulders beside the sleepers.
  const stones = 900;
  yield 'inside';
  for (let k = 0; k < stones; k++) {
    const d = -HALF_LENGTH + 0.2 + chance(k, 5) * (HALF_LENGTH * 2 - 0.4);
    const spread = chance(k, 6);
    const across = (k % 3 ? 1.32 + spread * spread * 1.5 : spread * 1.2) * (k % 2 ? 1 : -1);
    const size = 0.045 + 0.05 * chance(k, 7);
    const turn = chance(k, 8) * 6.28;
    const corners = [0, 1, 2, 3].map(i => [
      d + Math.cos(turn + i * 1.57) * size * (0.8 + 0.5 * chance(k, 9 + i)),
      across + Math.sin(turn + i * 1.57) * size,
      FLOOR - 0.01,
    ]);
    const top = [d + size * 0.2, across - size * 0.15, FLOOR + size * 0.75];
    tint.set(['#857d70', '#6c655b', '#958b7b', '#5c564f'][k % 4]);
    for (let i = 0; i < 4; i++) {
      const shade = [1.1, 0.72, 0.6, 0.95][i];
      piece([corners[i], corners[(i + 1) % 4], top], tint, [shade * 0.75, shade * 0.75, shade], true);
    }
    if (k % 300 === 299) yield 'inside';
  }
  // The sleepers, old and split, some crooked and one or two gone; the rails on their chairs; and rust everywhere.
  const sleepers = Math.floor((reach * 2) / 0.72);
  for (let i = 0; i < sleepers; i++) {
    if (chance(i, 21) > 0.955) continue;
    const d = -reach + 0.3 + i * 0.72;
    const [skew, slip] = [(chance(i, 22) - 0.5) * 0.1, (chance(i, 23) - 0.5) * 0.16];
    const [w, half, top] = [0.12 + 0.02 * chance(i, 24), 1.24 + slip / 2, FLOOR + 0.028];
    tint.set(['#54422f', '#483827', '#5f4b36', '#4e3f32'][i % 4]).multiplyScalar(0.9 + 0.25 * chance(i, 25));
    const at = (u, v, y) => [d + u * w + v * skew, slip + v * half, y];
    // Split along the grain: three narrow boards of slightly different tone make up its top.
    for (const [k, [u0, u1]] of [
      [-1, -0.3],
      [-0.3, 0.42],
      [0.42, 1],
    ].entries()) {
      const board = tint.clone().multiplyScalar([1.02, 0.88, 1.1][k]);
      piece([at(u0, -1, top), at(u1, -1, top), at(u1, 0, top), at(u0, 0, top)], board, undefined, true);
      yield 'inside';
      piece([at(u0, 0, top), at(u1, 0, top), at(u1, 1, top), at(u0, 1, top)], board, undefined, true);
    }
    for (const u of [-1, 1])
      piece([at(u, -1, 0), at(u, 1, 0), at(u, 1, top), at(u, -1, top)], tint, [0.4, 0.4, 0.55, 0.55], true);
    for (const v of [-1, 1])
      piece([at(-1, v, 0), at(1, v, 0), at(1, v, top), at(-1, v, top)], tint, [0.5, 0.5, 0.75, 0.75], true);
    for (const side of [-1, 1])
      block([d - 0.09, side * GAUGE - 0.13, FLOOR], [d + 0.09, side * GAUGE + 0.13, FLOOR + 0.05], RUST_DARK, true);
  }
  yield 'inside';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 46; i++) {
      const [d0, d1] = [-23 + i, -22 + i];
      const middle = side * GAUGE;
      // The head, worn a little brighter on top than its rusty web.
      const [a0, a1, low, high] = [middle - 0.036, middle + 0.036, FLOOR + 0.01, FLOOR + 0.105];
      piece(
        [
          [d0, a0, high],
          [d0, a1, high],
          [d1, a1, high],
          [d1, a0, high],
        ],
        STEEL,
        undefined,
        true,
      );
      for (const a of [a0, a1])
        piece(
          [
            [d0, a, low],
            [d1, a, low],
            [d1, a, high],
            [d0, a, high],
          ],
          RUST,
          [0.55, 0.55, 0.95, 0.95],
          true,
        );
      yield 'inside';
    }
  }
  // Water lies in the low places and in a channel along the right wall, with the light of the lamps on it.
  for (const [d, across, size] of [
    [-12.5, -1.95, 0.5],
    [3.5, 1.95, 0.42],
    [14, -1.9, 0.46],
  ]) {
    const rim = Array.from({ length: 12 }, (_, k) => {
      const angle = (k / 12) * Math.PI * 2;
      const r = size * (0.85 + 0.3 * chance(k, d + 60));
      return [d + Math.cos(angle) * r * 1.6, across + Math.sin(angle) * r, FLOOR + 0.01];
    });
    piece(
      rim,
      PUDDLE,
      rim.map((_, k) => 0.8 + 0.5 * Math.max(0, Math.sin((k / 12) * Math.PI * 2))),
      true,
    );
  }
  for (let i = 0; i < 46; i++) {
    const [d0, d1] = [-23 + i, -22 + i];
    piece(
      [
        [d0, 2.66, FLOOR + 0.006],
        [d1, 2.66, FLOOR + 0.006],
        [d1, 2.86, FLOOR + 0.006],
        [d0, 2.86, FLOOR + 0.006],
      ],
      PUDDLE,
      [0.55, 0.6, 0.5, 0.45],
      true,
    );
    if (i % 2 === 0) block([d0 + 0.02, 2.56, FLOOR - 0.02], [d0 + 1.98, 2.66, FLOOR + 0.04], BLOCKS[i % 4], true);
  }
  yield 'inside';

  // The lamps: each hangs on a chain from a hook in the crown, a wide enamel shade over a bulb, and a
  // cable runs from one to the next along the roof, sagging between its clips.
  for (const d of LAMPS) {
    const top = CROWN;
    turned(
      d,
      0,
      [
        [top + 0.02, 0.09],
        [top - 0.05, 0.08],
        [top - 0.07, 0.014],
        [top - 0.5, 0.014],
      ],
      6,
      IRON,
    );
    turned(
      d,
      0,
      [
        [top - 0.46, 0.03],
        [top - 0.5, 0.07],
        [top - 0.58, 0.09],
        [top - 0.63, 0.15],
        [top - 0.74, 0.33],
        [top - 0.77, 0.33],
      ],
      14,
      ENAMEL,
    );
    turned(
      d,
      0,
      [
        [top - 0.765, 0.32],
        [top - 0.66, 0.14],
        [top - 0.6, 0.08],
      ],
      14,
      GLASS,
      true,
    );
    turned(
      d,
      0,
      [
        [top - 0.62, 0.05],
        [top - 0.7, 0.085],
        [top - 0.79, 0.09],
        [top - 0.86, 0.055],
        [top - 0.88, 0.005],
      ],
      10,
      GLOW,
      true,
    );
  }
  for (let i = 0; i < 48; i++) {
    const sag = d => CROWN - 0.045 - 0.05 * Math.abs(Math.sin((d * Math.PI) / 2.5));
    const [d0, d1] = [-20 + (i * 40) / 48, -20 + ((i + 1) * 40) / 48];
    piece(
      [
        [d0, 0.1, sag(d0)],
        [d1, 0.1, sag(d1)],
        [d1, 0.13, sag(d1)],
        [d0, 0.13, sag(d0)],
      ],
      IRON,
      [1.4, 1.4, 1.4, 1.4],
    );
    piece(
      [
        [d0, 0.13, sag(d0)],
        [d1, 0.13, sag(d1)],
        [d1, 0.13, sag(d1) + 0.03],
        [d0, 0.13, sag(d0) + 0.03],
      ],
      IRON,
    );
  }
  yield 'inside';
  const mesh = new THREE.Mesh(
    faces.geometry(),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, name: 'tunnel light' }),
  );
  yield 'inside';
  mesh.name = 'old-tunnel-inside';
  return mesh;
}

/**
 * The bore as a plain skin: what the camera's rays meet, for there are far fewer pieces to it than
 * bricks, and what is drawn of it from far off. Its colours are the bricks' and the ballast's, as the lamps light them.
 */
function buildShell(material) {
  const positions = [];
  const colors = [];
  const light = new THREE.Color();
  const lit = (d, [across, y], color) => {
    lightAt(d, across, y, light);
    return [light.r * color.r, light.g * color.g, light.b * color.b];
  };
  const along = [];
  const rings = [];
  for (let d = -HALF_LENGTH - FACE; d <= HALF_LENGTH + FACE + 0.01; d += (HALF_LENGTH + FACE) / 12) {
    along.push(d);
    rings.push(
      SECTION.map(([across, y]) => {
        const p = frame(d, across);
        return [p.x, floorAt(d) + y, p.z];
      }),
    );
  }
  for (let i = 0; i + 1 < rings.length; i++) {
    const [d0, d1] = [along[i], along[i + 1]];
    for (let k = 0; k + 1 < SECTION.length; k++) {
      const [a, b, c, e] = [rings[i][k], rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1]];
      positions.push(...a, ...c, ...b, ...c, ...e, ...b);
      const [p, q, r, t] = [
        lit(d0, SECTION[k], BRICKWORK),
        lit(d0, SECTION[k + 1], BRICKWORK),
        lit(d1, SECTION[k], BRICKWORK),
        lit(d1, SECTION[k + 1], BRICKWORK),
      ];
      colors.push(...p, ...q, ...r, ...q, ...t, ...r);
    }
    // The floor.
    const corner = (d, across) => {
      const p = frame(d, across);
      positions.push(p.x, floorAt(d) + FLOOR, p.z);
      colors.push(...lit(d, [across, 0], BALLAST));
    };
    for (const [d, side] of [
      [d0, -1],
      [d0, 1],
      [d1, -1],
      [d0, 1],
      [d1, 1],
      [d1, -1],
    ])
      corner(d, side * HALF);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return new THREE.Mesh(geometry, material);
}

/** The earth over the bore, coloured as the ground beside it, filling the cutting up to a rounded roof. */
function* buildMound() {
  const rings = [];
  const across = [];
  for (let o = -13; o <= 13; o += 1) across.push(o);
  const reach = HALF_LENGTH + FACE;
  const ds = [];
  for (let d = -reach; d <= reach + 0.01; d += 2) ds.push(d);
  for (const d of ds) {
    const floor = floorAt(d);
    rings.push(
      across.map(o => {
        const p = frame(d, o);
        const ground = terrainHeight(p.x, p.z);
        const roof = floor + ROOF - Math.max(0, Math.abs(o) - 4.5) * 0.9;
        return [p.x, Math.max(roof, ground + 0.06), p.z];
      }),
    );
  }
  yield 'mound';
  const positions = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < across.length - 1; k++) {
      const [a, b, c, d] = [rings[i][k], rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1]];
      positions.push(...a, ...c, ...b, ...c, ...d, ...b);
    }
  }
  yield 'mound';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  const colors = new Float32Array(positions.length);
  const random = createRandom(5527);
  const color = new THREE.Color();
  yield 'mound';
  for (let i = 0; i < positions.length / 3; i++) {
    colorAsGround(
      positions[i * 3],
      positions[i * 3 + 2],
      positions[i * 3 + 1],
      Math.abs(normals.getY(i)),
      color,
      random,
    );
    color.toArray(colors, i * 3);
    if (i % 300 === 299) yield 'mound';
  }
  yield 'mound';
  // Both faces of every triangle, so the sheet shows from behind where it is open.
  const doubled = [];
  const doubledColors = [];
  for (let i = 0; i < positions.length; i += 9) {
    doubled.push(
      ...positions.slice(i, i + 9),
      ...positions.slice(i, i + 3),
      ...positions.slice(i + 6, i + 9),
      ...positions.slice(i + 3, i + 6),
    );
    doubledColors.push(
      ...colors.slice(i, i + 9),
      ...colors.slice(i, i + 3),
      ...colors.slice(i + 6, i + 9),
      ...colors.slice(i + 3, i + 6),
    );
  }
  yield 'mound';
  const both = new THREE.BufferGeometry();
  both.setAttribute('position', new THREE.Float32BufferAttribute(doubled, 3));
  both.setAttribute('color', new THREE.Float32BufferAttribute(doubledColors, 3));
  both.computeVertexNormals();
  both.computeBoundingSphere();
  const mesh = new THREE.Mesh(both, groundMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'old-tunnel-mound';
  return mesh;
}

/** A pair of rails `length` metres long with sleepers, from `from` (a frame point) along `heading` (dx, dz), at height `y`. */
function addRails(parts, from, dir, y, length) {
  const yaw = Math.atan2(dir.dx, dir.dz);
  const right = { x: -dir.dz, z: dir.dx };
  for (let s = 0.4; s < length; s += 0.9)
    parts.box(2.4, 0.1, 0.22, '#4a3a2e', {
      x: from.x + dir.dx * s,
      y: y + 0.05,
      z: from.z + dir.dz * s,
      ry: yaw,
    });
  for (const side of [-1, 1])
    parts.box(0.08, 0.14, length, '#5a554f', {
      x: from.x + dir.dx * (length / 2) + right.x * side * GAUGE,
      y: y + 0.13,
      z: from.z + dir.dz * (length / 2) + right.z * side * GAUGE,
      ry: yaw,
    });
}

/** An old goods wagon on a short length of rail, `d` metres along the tunnel and `across` to its right, and its obstacle. */
function* addWagon(parts, obstacles, d, across, colorBody) {
  const p = frame(d, across);
  const yaw = Math.atan2(p.dx, p.dz);
  const corners = [];
  for (const u of [-3.4, 3.4])
    for (const v of [-1.2, 1.2]) corners.push(terrainHeight(p.x - p.dz * v + p.dx * u, p.z + p.dx * v + p.dz * u));
  const low = Math.min(...corners);
  const base = Math.max(...corners);
  // It stands on a siding built up level with stone blocks, their courses stepping back a little.
  const place = { x: p.x, y: base, z: p.z, ry: yaw };
  const wall = new WallFaces();
  const rows = Math.max(1, Math.ceil((base - low + 0.35) / 0.36));
  for (let j = 0; j < rows; j++) {
    const [y1, y0] = [-j * 0.36 + 0.02, -(j + 1) * 0.36 + 0.034];
    const out = Math.min(0.14, j * 0.035);
    const [hx, hz] = [1.32 + out, 3.72 + out];
    // Behind the faces of its blocks each course is a slab, dark in the joints.
    const [cx, cz] = [hx - 0.012, hz - 0.012];
    wall.box([-cx, -(j + 1) * 0.36 + 0.02, -cz], [cx, -j * 0.36 + (j ? 0.02 : 0.015), cz], '#6d6558', {
      shade: y => (y < 0 ? 0.55 : 1),
    });
    for (const [side, half, far] of [
      ['x', hz, hx],
      ['z', hx, hz],
    ]) {
      const count = Math.round((half * 2) / 0.72);
      for (let k = 0; k < count; k++) {
        const [u0, u1] = [-half + (k * half * 2) / count + 0.008, -half + ((k + 1) * half * 2) / count - 0.008];
        const tone = `#${scratch
          .copy(BLOCKS[Math.floor(chance(k + j * 9, d) * 4)])
          .multiplyScalar(0.92)
          .getHexString()}`;
        for (const way of [-1, 1]) {
          const at = (u, y) => (side === 'x' ? [way * far, y, u] : [u, y, way * far]);
          wall.face([at(u0, y0), at(u1, y0), at(u1, y1), at(u0, y1)], side === 'x' ? [way, 0, 0] : [0, 0, way], tone);
        }
        yield 'inside';
      }
    }
  }
  addRails(parts, { x: p.x - p.dx * 3.4, z: p.z - p.dz * 3.4 }, p, base, 6.8);
  // The wagon: an iron underframe on spoked wheels, with buffers and a hook at each end, and a body of
  // planks between iron straps, faded and patched, under a roof of felt that is curved to shed the rain.
  const rail = 0.2;
  const paint = new THREE.Color(colorBody);
  const board = (k, amount) =>
    `#${scratch
      .copy(paint)
      .multiplyScalar(amount * (0.86 + 0.26 * chance(k, d)))
      .getHexString()}`;
  wall.box([-0.95, rail + 0.62, -2.35], [0.95, rail + 0.76, 2.35], '#3a3430');
  for (const x of [-0.72, 0.72]) wall.box([x - 0.06, rail + 0.46, -2.4], [x + 0.06, rail + 0.62, 2.4], '#332e2b');
  const [floorY, eaves] = [rail + 0.76, rail + 1.98];
  for (let k = 0; k < 6; k++) {
    const [y0, y1] = [floorY + k * 0.203 + 0.008, floorY + (k + 1) * 0.203 - 0.004];
    for (const way of [-1, 1]) {
      wall.box([way * 1.12 - 0.03, y0, -2.2], [way * 1.12 + 0.03, y1, -0.62], board(k, 1));
      wall.box([way * 1.12 - 0.03, y0, 0.62], [way * 1.12 + 0.03, y1, 2.2], board(k + 7, 1));
      wall.box([way * 1.15 - 0.03, y0, -0.6], [way * 1.15 + 0.03, y1, 0.6], board(k + 13, 0.88));
      wall.box([-1.09, y0, way * 2.17 - 0.03], [1.09, y1, way * 2.17 + 0.03], board(k + 20 + way, 0.96));
    }
  }
  wall.box([-1.08, floorY, -2.13], [1.08, eaves, 2.13], '#2b2624');
  const iron = '#3b3532';
  for (const way of [-1, 1]) {
    for (const z of [-2.12, -1.4, -0.62, 0.62, 1.4, 2.12])
      wall.box([way * 1.17 - 0.03, floorY - 0.1, z - 0.035], [way * 1.17 + 0.03, eaves, z + 0.035], iron);
    yield 'inside';
    // The door hangs from a rail, with a brace across it and a bar to hold it.
    wall.box([way * 1.21 - 0.025, eaves - 0.12, -0.7], [way * 1.21 + 0.025, eaves - 0.05, 1.7], iron);
    wall.box([way * 1.21 - 0.02, floorY + 0.5, -0.56], [way * 1.21 + 0.02, floorY + 0.57, 0.56], iron);
    for (const x of [-0.75, 0, 0.75])
      wall.box([x - 0.04, floorY - 0.05, way * 2.22 - 0.03], [x + 0.04, eaves, way * 2.22 + 0.03], iron);
  }
  const arc = Array.from({ length: 9 }, (_, k) => {
    const x = -1.3 + k * 0.325;
    return [x, eaves + 0.05 + 0.3 * (1 - (x / 1.3) ** 2)];
  });
  for (let k = 0; k < 8; k++) {
    const [[x0, y0], [x1, y1]] = [arc[k], arc[k + 1]];
    const away = [(x0 + x1) * 0.23, 1, 0];
    const felt = k % 2 ? '#56504a' : '#5f5852';
    wall.face(
      [
        [x0, y0, -2.36],
        [x1, y1, -2.36],
        [x1, y1, 2.36],
        [x0, y0, 2.36],
      ],
      away,
      felt,
    );
    wall.face(
      [
        [x0, y0 - 0.06, -2.36],
        [x1, y1 - 0.06, -2.36],
        [x1, y1 - 0.06, 2.36],
        [x0, y0 - 0.06, 2.36],
      ],
      away.map(v => -v),
      '#38322e',
    );
    for (const way of [-1, 1]) {
      wall.face(
        [
          [x0, y0 - 0.06, way * 2.36],
          [x1, y1 - 0.06, way * 2.36],
          [x1, y1, way * 2.36],
          [x0, y0, way * 2.36],
        ],
        [0, 0, way],
        '#4c4640',
      );
      const end = [
        [x0, eaves - 0.02, way * 2.2],
        [x1, eaves - 0.02, way * 2.2],
        [x1, y1 - 0.06, way * 2.2],
        [x0, y0 - 0.06, way * 2.2],
      ];
      wall.face(end, [0, 0, way], board(k + 30, 0.92)).face(end, [0, 0, -way], '#2b2624');
    }
  }
  for (const way of [-1, 1])
    wall.face(
      [
        [way * 1.3, eaves - 0.01, -2.36],
        [way * 1.3, eaves - 0.01, 2.36],
        [way * 1.3, eaves + 0.05, 2.36],
        [way * 1.3, eaves + 0.05, -2.36],
      ],
      [way, 0, 0],
      '#4c4640',
    );
  parts.add(wall.geometry(), null, place);
  const at = (x, y, z) => {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    return [p.x + x * cos + z * sin, base + y, p.z - x * sin + z * cos];
  };
  const turned = (points, radius, color, sides = 10) =>
    parts.add(sweep(points, { radius, sides, color, worn: 0.08, crease: 40 }));
  yield 'inside';
  for (const z of [-1.45, 1.45]) {
    turned([at(-0.95, rail + 0.4, z), at(0.95, rail + 0.4, z)], 0.055, '#2a2624', 7);
    for (const x of [-GAUGE, GAUGE]) {
      const out = Math.sign(x);
      // A wheel is a tyre with a flange, dished to a hub, and an axle box hangs outside it on its spring.
      turned(
        [
          at(x - out * 0.07, rail + 0.4, z),
          at(x - out * 0.045, rail + 0.4, z),
          at(x - out * 0.04, rail + 0.4, z),
          at(x + out * 0.06, rail + 0.4, z),
        ],
        [0.43, 0.43, 0.4, 0.4],
        '#4a4440',
        18,
      );
      turned(
        [at(x + out * 0.05, rail + 0.4, z), at(x + out * 0.075, rail + 0.4, z), at(x + out * 0.08, rail + 0.4, z)],
        [0.33, 0.3, 0.1],
        '#6d6058',
        14,
      );
      yield 'inside';
      turned([at(x + out * 0.06, rail + 0.4, z), at(x + out * 0.2, rail + 0.4, z)], 0.1, '#332e2b', 8);
      turned(
        [
          at(x + out * 0.16, rail + 0.56, z - 0.42),
          at(x + out * 0.16, rail + 0.5, z),
          at(x + out * 0.16, rail + 0.56, z + 0.42),
        ],
        0.03,
        '#332e2b',
        5,
      );
    }
  }
  for (const way of [-1, 1]) {
    for (const x of [-0.72, 0.72])
      turned(
        [
          at(x, rail + 0.62, way * 2.35),
          at(x, rail + 0.62, way * 2.66),
          at(x, rail + 0.62, way * 2.68),
          at(x, rail + 0.62, way * 2.73),
        ],
        [0.06, 0.06, 0.18, 0.17],
        '#38322f',
        12,
      );
    turned(
      [
        at(0, rail + 0.6, way * 2.35),
        at(0, rail + 0.58, way * 2.52),
        at(0, rail + 0.46, way * 2.55),
        at(0, rail + 0.42, way * 2.47),
      ],
      [0.035, 0.03, 0.026, 0.018],
      '#38322f',
      6,
    );
  }
  obstacles.push({ x: p.x, z: p.z, halfX: 1.3, halfZ: 3.7, rotation: yaw, radius: 0.1 });
}

/** The wall of one portal, `end` -1 at the end the line comes in by and 1 at the far end, its face looking out along the line. */
function* addPortal(parts, random, end) {
  const d0 = end * HALF_LENGTH;
  const floor = floorAt(d0);
  const origin = frame(d0);
  // In the wall's own frame +Z is out along the line, from the end of the roofed bore, and the face stands at FACE.
  const place = { x: origin.x, y: floor, z: origin.z, ry: Math.atan2(origin.dx * end, origin.dz * end) };
  const ground = (x, z = FACE) => groundAt(d0 + end * z, -end * x) - floor;
  const wall = new WallFaces();
  const front = [0, 0, 1];
  const hex = (color, amount = 1) => `#${scratch.copy(color).multiplyScalar(amount).getHexString()}`;
  const crest = x => Math.max(ROOF - Math.max(0, Math.abs(x) - 4.5) * 0.9, ground(x)) + 0.3;
  /** Where the wall begins over the opening: half way into the ring of stones round it. */
  const mouth = HALF + 0.3;
  const under = x => (Math.abs(x) < mouth ? SPRING + Math.sqrt(mouth ** 2 - x * x) : Math.min(-0.6, ground(x) - 0.4));
  const xs = [];
  for (let x = -12.5; x <= 12.51; x += 0.5) xs.push(x);
  xs.push(-mouth, mouth);
  xs.sort((p, q) => p - q);
  for (let i = 0; i + 1 < xs.length; i++) {
    const [x0, x1] = [xs[i], xs[i + 1]];
    const [m0, m1] = Math.abs(x0 + x1) / 2 < mouth ? [under(x0), under(x1)] : [-1.2, -1.2];
    const [t0, t1] = [crest(x0), crest(x1)];
    // Seen from behind as well, where it stands clear of the earth.
    const sheet = [
      [x0, m0, FACE],
      [x1, m1, FACE],
      [x1, t1, FACE],
      [x0, t0, FACE],
    ];
    wall.face(sheet, front, hex(MORTAR, 1.15)).face(sheet, [0, 0, -1], hex(MORTAR, 1.15));
    yield 'inside';
    // The coping, a slab a stride long that stands out over the face.
    const slab = hex(BLOCKS[i % 4], 0.98);
    const [z0, z1] = [-0.12, FACE + 0.16];
    const [g0, g1] = [x0 + 0.01, x1 - 0.01];
    const across = (y0, y1, z) => [
      [g0, t0 + y0, z],
      [g1, t1 + y0, z],
      [g1, t1 + y1, z],
      [g0, t0 + y1, z],
    ];
    const [low, high] = [across(-0.02, 0.17, z0), across(-0.02, 0.17, z1)];
    wall.face(high, front, slab).face(low, [0, 0, -1], slab);
    wall.face([low[3], low[2], high[2], high[3]], [0, 1, 0], slab);
    wall.face([low[0], low[1], high[1], high[0]], [0, -1, 0], hex(BLOCKS[0], 0.55));
    wall.face([low[0], high[0], high[3], low[3]], [-1, 0, 0], slab);
    wall.face([low[1], high[1], high[2], low[2]], [1, 0, 0], slab);
  }
  // Its bricks, in courses, each of its own tone, under the soot that the engines blew out over the arch.
  const tone = new THREE.Color();
  for (let j = -2; j * COURSE < ROOF + 0.4; j++) {
    const [y0, y1] = [j * COURSE + 0.014, (j + 1) * COURSE - 0.014];
    yield 'inside';
    const long = j % 4 === 3 ? STRETCH / 2 : STRETCH;
    for (let k = 0; k * long < 25.5; k++) {
      const left = -12.6 + (k + (j % 2 ? 0.5 : 0)) * long;
      const [x0, x1] = [Math.max(-12.45, left + 0.014), Math.min(12.45, left + long - 0.014)];
      const x = (x0 + x1) / 2;
      if (x1 - x0 < 0.08 || y1 < ground(x) - 0.05 || y1 > Math.min(crest(x0), crest(x1)) + 0.03) continue;
      const inner = Math.min(Math.abs(x0), Math.abs(x1));
      if (y0 < SPRING ? inner < HALF + 0.3 : Math.hypot(x, (y0 + y1) / 2 - SPRING) < HALF + 0.45) continue;
      tone.copy(BRICKS[Math.floor(chance(k + end * 50, j) * 8)]);
      const near = Math.hypot(x, Math.max(0, y0 - SPRING)) - HALF;
      tone.lerp(SOOT, 0.55 * (1 - smoothstep(near, 0.3, 2.2)) * smoothstep(y0, 1.5, 4.5));
      tone.lerp(DAMP, 0.5 * (1 - smoothstep(y0 - ground(x), 0.1, 0.9)));
      tone.lerp(LIME, 0.35 * smoothstep(valueNoise(x * 1.7 + end * 30, y0 * 0.35, 884), 0.68, 0.82));
      const out = FACE + 0.012 + 0.012 * chance(k, j + 90);
      wall.face(
        [
          [x0, y0, out, 0.92],
          [x1, y0, out, 0.92],
          [x1, y1, out, 1.04],
          [x0, y1, out, 1.04],
        ],
        front,
        hex(tone),
      );
    }
  }
  // The ring of cut stones round the arch, long and short by turns, with a keystone, on jambs of the same.
  const stones = 21;
  for (let k = 0; k < stones; k++) {
    const key = k === (stones - 1) / 2;
    const [a0, a1] = [(k * Math.PI) / stones + 0.004, ((k + 1) * Math.PI) / stones - 0.004];
    const [r0, r1] = [HALF - 0.03, HALF + (key ? 0.95 : k % 2 ? 0.5 : 0.68)];
    const [z0, z1] = [FACE - 0.6, FACE + (key ? 0.17 : 0.09)];
    const color = hex(BLOCKS[Math.floor(chance(k, end + 5) * 4)], 1.02);
    const at = (angle, r, z, shade = 1) => [Math.cos(angle) * r, SPRING + Math.sin(angle) * r, z, shade];
    const middle = (a0 + a1) / 2;
    const away = [Math.cos(middle), Math.sin(middle), 0];
    const [near, far] = [z0, z1].map(z => [at(a0, r0, z, 0.8), at(a1, r0, z, 0.8), at(a1, r1, z), at(a0, r1, z)]);
    wall.face(far, front, color).face(near, [0, 0, -1], color);
    yield 'inside';
    wall.face(
      [near[0], near[1], far[1], far[0]],
      away.map(v => -v),
      color,
    );
    wall.face([near[3], near[2], far[2], far[3]], away, color);
    wall.face([near[0], far[0], far[3], near[3]], [Math.sin(a0), -Math.cos(a0), 0], color);
    wall.face([near[1], far[1], far[2], near[2]], [-Math.sin(a1), Math.cos(a1), 0], color);
  }
  for (const side of [-1, 1]) {
    const between = (p, q) => (side > 0 ? [p, q] : [-q, -p]);
    for (let k = 0; k < 6; k++) {
      const [x0, x1] = between(HALF - 0.03, HALF + (k % 2 ? 0.48 : 0.7));
      const [y0, y1] = [-0.35 + k * 0.4 + 0.008, -0.35 + (k + 1) * 0.4 - 0.008];
      wall.box([x0, y0, FACE - 0.6], [x1, y1, FACE + 0.09], hex(BLOCKS[(k * 3 + side + 1) % 4], 1.02), {
        shade: y => (y < 0.1 ? 0.75 : 1),
      });
    }
    const [i0, i1] = between(HALF - 0.08, HALF + 0.8);
    wall.box([i0, SPRING - 0.1, FACE - 0.64], [i1, SPRING + 0.1, FACE + 0.14], hex(BLOCKS[2], 1.05));
    // A buttress of brick either side of it, up to the parapet, with a cap on it.
    const [b0, b1] = between(4.35, 5.05);
    for (let j = 0; j < 17; j++)
      wall.box(
        [b0, -0.4 + j * 0.45 + 0.008, FACE - 0.1],
        [b1, -0.4 + (j + 1) * 0.45 - 0.008, FACE + 0.2],
        hex(BRICKS[(j * 3 + side + 1) % 8], 0.98),
      );
    const [c0, c1] = between(4.22, 5.18);
    yield 'inside';
    wall.box([c0, ROOF - 0.18, FACE - 0.2], [c1, ROOF + 0.62, FACE + 0.32], hex(BLOCKS[1], 1.02));
    wall.box([c0 + 0.12, ROOF + 0.62, FACE - 0.1], [c1 - 0.12, ROOF + 0.74, FACE + 0.2], hex(BLOCKS[2], 1.05));
  }
  // A band of stone under the parapet, and the date stone over the crown in its frame, with nothing cut in it.
  for (let k = 0; k < 6; k++)
    wall.box(
      [-4.35 + k * 1.45 + 0.008, ROOF - 0.42, FACE - 0.1],
      [-4.35 + (k + 1) * 1.45 - 0.008, ROOF - 0.22, FACE + 0.12],
      hex(BLOCKS[(k * 3) % 4]),
    );
  wall.box([-0.72, CROWN + 1.12, FACE - 0.1], [0.72, CROWN + 1.72, FACE + 0.1], hex(BLOCKS[0], 0.9));
  wall.box([-0.6, CROWN + 1.2, FACE], [0.6, CROWN + 1.64, FACE + 0.14], '#cfc9b7');
  parts.add(wall.geometry(), null, place);

  // Ivy that has climbed the face here and there, every leaf of it, thickest at its foot, and ferns along the wall.
  const green = new WallFaces();
  const leaf = (x, y, z, size, turn, color) => {
    const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size];
    const corners = [
      [x - s * 0.2, y + c * 0.2 - size * 0.7, FACE - 0.01],
      [x + c * 0.62, y + s * 0.62, z + 0.03],
      [x + s * 0.3, y - c * 0.1 + size * 0.75, z],
      [x - c * 0.62, y - s * 0.62, z + 0.03],
    ];
    green.face(corners, front, color).face(corners, [0, 0, -1], color);
  };
  for (const [x, wide, climb] of [
    [-6.3, 1.5, 3.6],
    [-3.95, 0.5, 2.5],
    [4.1, 0.55, 3.4],
    [6.4, 1.7, 2.8],
    [8.6, 1.2, 1.7],
    [-8.9, 1.3, 1.8],
  ]) {
    const foot = ground(x);
    const high = Math.min(climb * (0.8 + random() * 0.4), crest(x) - foot - 0.3);
    const count = Math.round(75 * wide * (high / 2));
    yield 'inside';
    for (let k = 0; k < count; k++) {
      const t = random() ** 1.5;
      const spread = wide * (1 - t * 0.75) * (random() - 0.5) + Math.sin(t * 5 + x) * 0.2;
      const [lx, ly] = [x + spread, foot - 0.05 + t * high];
      if (Math.abs(lx) < HALF + 0.1) continue;
      const proud = Math.abs(Math.abs(lx) - 4.7) < 0.42 ? 0.21 : Math.abs(lx) < HALF + 0.75 ? 0.1 : 0.03;
      const shade = 0.1 + 0.08 * random() + t * 0.03;
      leaf(
        lx,
        ly,
        FACE + proud + random() * 0.05,
        0.13 + random() * 0.08,
        (random() - 0.5) * 1.6,
        `#${scratch.setHSL(0.24 + random() * 0.06, 0.42, shade).getHexString()}`,
      );
    }
  }
  for (let k = 0; k < 12; k++) {
    const x = (k % 2 ? 1 : -1) * (HALF + 0.9 + random() * 5.5);
    const z = FACE + 0.3 + random() * 0.35;
    const foot = ground(x, z) - 0.04;
    const color = `#${scratch.setHSL(0.25 + random() * 0.05, 0.45, 0.24 + random() * 0.1).getHexString()}`;
    const fronds = 7;
    for (let i = 0; i < fronds; i++) {
      const angle = (i / fronds) * Math.PI * 2 + random() * 0.5;
      const long = 0.5 + random() * 0.3;
      const [cx, cz] = [Math.cos(angle), Math.sin(angle)];
      const spine = [0, 0.4, 0.75, 1].map(t => [
        x + cx * long * t,
        foot + long * (1.15 * t - 0.75 * t * t),
        z + cz * long * t,
      ]);
      const width = [0.03, 0.09, 0.07, 0.005];
      yield 'inside';
      for (let n = 0; n < 3; n++) {
        const edge = (q, side) => [spine[q][0] - cz * width[q] * side, spine[q][1], spine[q][2] + cx * width[q] * side];
        const quad = [edge(n, -1), edge(n, 1), edge(n + 1, 1), edge(n + 1, -1)];
        green.face(quad, [cx * 0.01, 1, cz * 0.01], color).face(quad, [cx * -0.01, -1, cz * -0.01], color);
      }
    }
  }
  parts.add(green.geometry(), null, place);
}

/** The buffer stop where the line ends in the quarry's yard, some way past the end of the track, and the last of its rails. */
function addBufferStop(parts, obstacles) {
  const end = LINE.at(LINE.length);
  const yaw = Math.atan2(end.dx, end.dz);
  const out = 11.5;
  const base = terrainHeight(end.x + end.dx * out, end.z + end.dz * out);
  addRails(parts, end, end, base, out + 0.4);
  const at = (u, v, y) => ({
    x: end.x + end.dx * u - end.dz * v,
    y,
    z: end.z + end.dz * u + end.dx * v,
  });
  parts.box(2.6, 0.9, 1.0, '#6b6358', { ...at(out + 0.7, 0, base + 0.35), ry: yaw });
  for (const v of [-1, 1]) parts.box(0.22, 1.5, 0.22, '#59432f', { ...at(out + 0.3, v * 1.15, base + 0.75), ry: yaw });
  parts.box(2.7, 0.3, 0.3, '#59432f', { ...at(out + 0.3, 0, base + 1.2), ry: yaw });
  for (const v of [-0.7, 0.7]) parts.box(0.26, 0.26, 0.3, '#2e2926', { ...at(out + 0.05, v, base + 0.95), ry: yaw });
  const [a, c] = [at(out + 0.7, -1.0, 0), at(out + 0.7, 1.0, 0)];
  obstacles.push({ ax: a.x, az: a.z, bx: c.x, bz: c.z, radius: 0.5 });
}

/** The bats' places on the roof, `d` metres along and `across`. */
const ROOSTS = [
  { d: -4, across: -0.6 },
  { d: -2.6, across: 0.7 },
  { d: 4, across: 0.5 },
  { d: 5.4, across: -0.7 },
];

/**
 * A few bats hanging from the roof. At dusk, when the car comes within a few lengths, they drop and
 * flutter out ahead of it, round outside the mouth, and come back to hang.
 */
function createBats(group) {
  const mesh = new THREE.InstancedMesh(bat(), vertexColorMaterial, ROOSTS.length);
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.name = 'old-tunnel-bats';
  group.add(mesh);
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  const state = ROOSTS.map((roost, i) => ({ ...roost, t: -1, wait: 0, away: i % 2 ? 1 : -1, phase: i * 1.3 }));
  const place = (i, d, across, y, yaw, beat, hang) => {
    const p = frame(d, across);
    dummy.position.set(p.x, y, p.z);
    dummy.rotation.set(0, yaw, hang ? Math.PI : 0);
    dummy.scale.set(hang ? 1.3 : 1.6, hang ? 1.3 : 1.6 * beat, hang ? 0.4 : 1.6);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  let time = 0;
  const hangs = () => {
    state.forEach((b, i) =>
      place(i, b.d, b.across, floorAt(b.d) + CROWN - 0.05, Math.atan2(frame(b.d).dx, frame(b.d).dz) + i, 1, true),
    );
    mesh.instanceMatrix.needsUpdate = true;
  };
  hangs();
  return {
    update(dt, night, player) {
      time += dt;
      const close = player ? Math.hypot(player.x - SITE.x, player.z - SITE.z) < 60 : false;
      mesh.visible = close;
      if (!close) return;
      const dusk = smoothstep(night, 0.12, 0.3);
      const inside = player && insideOldTunnel(player.x, player.z);
      const there = player ? LINE.nearest(player.x, player.z) : null;
      const awayFrom = there && there.s - SITE.s > 0 ? -1 : 1;
      state.forEach((b, i) => {
        if (b.t < 0) {
          b.wait -= dt;
          // Wakes when someone is near the roost or in the bore at dusk.
          const gap = there ? Math.abs(there.s - SITE.s - b.d) : 99;
          if (dusk > 0.5 && b.wait <= 0 && (inside || gap < 24) && there.distance < 12) {
            b.t = 0;
            b.away = awayFrom === 1 ? 1 : -1;
            b.speed = 3.2 + (i % 3) * 0.5;
          }
          return;
        }
        b.t += dt;
        // Drops from the roost, then flies towards the mouth the car is not coming from, and on round it.
        const mouth = b.away * (HALF_LENGTH + 3);
        const run = Math.max(0, b.t - 0.7) * b.speed;
        const outFar = mouth + b.away * 6;
        let d = b.d + b.away * run;
        let across = b.across + Math.sin(b.t * 3 + b.phase) * 0.9;
        let y = floorAt(b.d) + CROWN - 0.05 - Math.min(1, b.t / 0.7) * 1.7 + Math.sin(b.t * 5 + i) * 0.4;
        if (b.away * d > b.away * outFar) {
          const a = (b.t - (outFar - b.d) / b.away / b.speed) * 1.4 + b.phase;
          d = outFar + b.away * Math.sin(a) * 4;
          across = b.across * 0.4 + Math.cos(a) * 8;
          y = floorAt(outFar) + 4 + Math.sin(a * 2) * 1.2;
        }
        const beat = 0.35 + 0.65 * Math.abs(Math.sin(time * 11 + i));
        const p0 = frame(d, across);
        place(
          i,
          d,
          across,
          y,
          Math.atan2(-p0.dx * b.away, -p0.dz * b.away) + Math.PI / 2 + Math.sin(time * 3 + i) * 0.4,
          beat,
          false,
        );
        if (b.t > 22) {
          b.t = -1;
          b.wait = 25 + i * 6;
          place(i, b.d, b.across, floorAt(b.d) + CROWN - 0.05, Math.atan2(frame(b.d).dx, frame(b.d).dz) + i, 1, true);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
  };
}

/** Builds it all at once (see oldTunnelSlices). */
export const buildOldTunnel = (group, obstacles) => runToEnd(oldTunnelSlices(group, obstacles));

/** Builds the old line's tunnel, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* oldTunnelSlices(group, obstacles) {
  const random = createRandom(6671);
  const parts = new PartsBuilder();
  for (const end of [-1, 1]) {
    yield* addPortal(parts, random, end);
    yield 'tunnel';
  }
  // A wagon outside each mouth, on the side where the cutting is widest.
  yield* addWagon(parts, obstacles, -31.8, 5.6, '#9a5a40');
  yield 'tunnel';
  yield* addWagon(parts, obstacles, 31.8, -5.6, '#76726a');
  yield 'tunnel';
  addBufferStop(parts, obstacles);
  yield 'tunnel';
  const stone = parts.mesh();
  stone.name = 'old-tunnel';
  yield 'tunnel';
  const mound = yield* buildMound();
  yield 'tunnel';
  const inside = yield* buildInside();
  // From across the valley the bricks can't be told apart, and the plain skin stands in for them.
  const shell = buildShell(inside.material);
  yield 'tunnel';
  const plain = new THREE.Mesh(shell.geometry, inside.material);
  const bore = new THREE.LOD();
  bore.position.copy(shell.geometry.boundingSphere.center);
  for (const mesh of [inside, plain]) mesh.position.copy(bore.position).negate();
  bore.addLevel(inside, 0).addLevel(plain, INSIDE_FAR);
  group.add(stone, mound, bore);

  // The walls are solid from the bore's lining out to the sides of the cutting, and as far along as the faces.
  const reach = HALF_LENGTH + FACE;
  const middle = frame(0);
  const yaw = Math.atan2(middle.dx, middle.dz);
  for (const side of [-1, 1]) {
    const p = frame(0, side * (HALF + 0.05 + 4.9));
    obstacles.push({ x: p.x, z: p.z, halfX: 4.9, halfZ: reach, rotation: yaw, radius: 0 });
  }
  const bats = createBats(group);
  // The roof the camera keeps under: the lining from one portal's face to the other's, no higher
  // than the bottom of the lamps that hang from its crown.
  const lining = roofArch(HALF, SPRING);
  const roof = roofAlong(LINE, {
    from: SITE.s - HALF_LENGTH - FACE,
    to: SITE.s + HALF_LENGTH + FACE,
    half: HALF + 0.05,
    floor: s => floorAt(s - SITE.s),
    height: across => Math.min(lining(across), CROWN - 1),
  });
  return { occluders: [mound, shell], roofs: [roof], update: bats.update };
}
