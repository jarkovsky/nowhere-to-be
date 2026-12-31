// The mine through the ridge across the mountains' far valley (see mineplan.js). The land left the
// way through the ridge an open cutting; here a shell of rock closes over it, coloured as the ground
// would be at its height and steepness, so it reads as the ridge itself, and it is cut straight
// across at each portal, where it stands up from the valley's floor as a nose of rock. The south
// portal, on the yard, is old heavy timber; the north one is newer, a collar of concrete. Inside, the
// south bore is held up by timber sets and the north one is bare rock pinned with bolts under steel
// mesh, with a pipe and a cable along the west wall, lamps along the east and the old rails in the
// floor. Between them is the hall: a round cavern under a dome, with floodlights on the drill face
// to the east and the drill rig parked at it, the miners' corner with its bench and kettle to the
// south-east, a grotto of pale blue and amber crystals off it to the north-east, and along the west
// wall a ledge where a little train of ore wagons runs out of one gallery and into another, stopping
// under a chute to be filled. Nothing in there is lit by the sun or the sky: the light is painted
// onto everything, so it looks the same by day and at night.
import * as THREE from 'three';
import { angleDelta, createRandom, fractalNoise, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { MOUNTAINS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { runToEnd } from '../../core/slices.js';
import { groundMaterial } from '../detail.js';
import { colorAsGround } from '../groundcolor.js';
import { roofAlong } from '../roofs.js';
import { MOUNTAIN_RAILS } from '../mountains.js';
import {
  BORE,
  BORE_LAMPS,
  FACE,
  FLOODS,
  GROTTO,
  HALL,
  HALL_LAMPS,
  LEDGE,
  LEDGE_LAMPS,
  MINE_FLOOR,
  MINE_PATH,
  MINE_S,
  PENDANTS,
  PORTAL_A,
  REST,
  SETS,
  TRAIN_LOOP,
  boreEnd,
  boreHeight,
  hallRadius,
  hallWall,
  inHall,
  mineLight,
} from '../mineplan.js';
import { ORE_FOOT, addCart, addOre } from './mine.js';

const M = MOUNTAINS;
const F = MINE_FLOOR;
const PATH = MINE_PATH;

/** Steps over a bore's roof, and how far below the floor its walls go, so no gap shows at their foot. */
const ARCH = 10;
const WALL_BOTTOM = -1;
/** A bore's cross-section as [metres to the right, metres up]: up the east wall, over the roof, down the west. */
const SECTION = (() => {
  const points = [
    [BORE.half, WALL_BOTTOM],
    [BORE.half, BORE.wall],
  ];
  for (let k = 1; k < ARCH; k++) {
    const t = (k / ARCH) * Math.PI;
    points.push([Math.cos(t) * BORE.half, BORE.wall + (BORE.crown - BORE.wall) * Math.sin(t)]);
  }
  points.push([-BORE.half, BORE.wall], [-BORE.half, WALL_BOTTOM]);
  return points;
})();
/** A gallery the train runs through: narrow, a little higher than the ledge, from its floor (the ledge's top). */
const GALLERY = (() => {
  const [w, top] = [1.35, 2.75];
  return [
    [w, -LEDGE.top - 1],
    [w, 1.9],
    [0.95, 2.45],
    [0.5, 2.68],
    [0, top],
    [-0.5, 2.68],
    [-0.95, 2.45],
    [-w, 1.9],
    [-w, -LEDGE.top - 1],
  ];
})();
/** How far the posts of the south bore's timber sets stand out from the middle of the way. */
const POST = BORE.half - 0.17;
/** How far back from the drill face the rig's back end stands. */
const RIG = { back: 8.2 };
/** How thick the rails along the mountains' edges are reckoned, from the middle of their posts (see buildMountainRails). */
const RAIL_RADIUS = 0.25;
/** How far the floors lie above the ground: the hall's a little above the bores', where they overlap at its wall. */
const FLOOR = 0.07;
const HALL_FLOOR = 0.075;

// --- Colours ---------------------------------------------------------------------------------

const ROCK = [new THREE.Color('#8b8478'), new THREE.Color('#6d685f'), new THREE.Color('#9a9184')];
const GRAVEL = new THREE.Color('#6c645a');
const DUST = new THREE.Color('#877c6c');
const TIMBER = new THREE.Color('#7a5a3c');
const OLD_TIMBER = '#6b5038';
const STEEL = '#5f6669';
const RAIL = '#8a8c8a';
const SLEEPER = '#5a4636';
const CONCRETE = '#b0aca1';
const YELLOW = '#e2b23a';
const RUST = '#8f4a30';
const DARK_STEEL = '#3d4346';
const ICE = new THREE.Color('#9fdcff');
const AMBER = new THREE.Color('#ffb44d');

const tint = new THREE.Color();
const lit = new THREE.Color();
const ink = new THREE.Color();

/**
 * Triangles gathered corner by corner, each corner with a colour of its own. Every triangle is
 * turned to face `towards` a point, or away from it.
 */
class Faces {
  constructor() {
    this.positions = [];
    this.colors = [];
  }

  /** Adds triangle a, b, c (each [x, y, z]), coloured by `paint(corner, normal, out)`. */
  triangle(a, b, c, paint, { towards = null, away = null } = {}) {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...normal);
    if (length < 1e-9) return;
    normal = normal.map(n => n / length);
    const from = towards ?? away;
    if (from) {
      const facing =
        normal[0] * (from[0] - a[0]) + normal[1] * (from[1] - a[1]) + normal[2] * (from[2] - a[2]) > 0 ? 1 : -1;
      if (facing !== (towards ? 1 : -1)) {
        [b, c] = [c, b];
        normal = normal.map(n => -n);
      }
    }
    for (const corner of [a, b, c]) {
      this.positions.push(...corner);
      paint(corner, normal, tint);
      this.colors.push(tint.r, tint.g, tint.b);
    }
  }

  quad(a, b, c, d, paint, facing) {
    this.triangle(a, b, c, paint, facing);
    this.triangle(c, b, d, paint, facing);
  }

  geometry() {
    return runToEnd(this.geometrySlices());
  }

  /** The same, a step at a time (see core/slices.js). */
  *geometrySlices() {
    const geometry = new THREE.BufferGeometry();
    yield 'geometry';
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    yield 'geometry';
    geometry.computeVertexNormals();
    yield 'geometry';
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/**
 * The rock of the linings, for fixing things to it: how far a level line from a point runs before
 * it meets the rock, found among the triangles near it, once fill() has filed them.
 */
class Rock {
  constructor(positions) {
    this.positions = positions;
    this.cells = new Map();
  }

  /** Files each triangle under the squares of the ground it lies over, yielding every so often (see core/slices.js). */
  *fill() {
    const { positions } = this;
    for (let t = 0; t < positions.length / 9; t++) {
      if (t % 5000 === 4999) yield 'rock';
      const xs = [positions[t * 9], positions[t * 9 + 3], positions[t * 9 + 6]];
      const zs = [positions[t * 9 + 2], positions[t * 9 + 5], positions[t * 9 + 8]];
      for (let i = Math.floor(Math.min(...xs) / 2); i <= Math.floor(Math.max(...xs) / 2); i++) {
        for (let j = Math.floor(Math.min(...zs) / 2); j <= Math.floor(Math.max(...zs) / 2); j++) {
          const key = `${i},${j}`;
          if (!this.cells.has(key)) this.cells.set(key, []);
          this.cells.get(key).push(t);
        }
      }
    }
  }

  /** How far from (x, y, z) along the level way (dx, dz) the rock is, no further than `far`. */
  reach(x, y, z, dx, dz, far = 6) {
    const length = Math.hypot(dx, dz);
    [dx, dz] = [dx / length, dz / length];
    const seen = new Set();
    let best = far;
    const p = this.positions;
    for (let d = 0; d <= far + 1; d += 1) {
      const key = `${Math.floor((x + dx * d) / 2)},${Math.floor((z + dz * d) / 2)}`;
      for (const t of this.cells.get(key) ?? []) {
        if (seen.has(t)) continue;
        seen.add(t);
        // Where the line crosses the triangle's plane, and whether that is inside it.
        const [ax, ay, az] = [p[t * 9], p[t * 9 + 1], p[t * 9 + 2]];
        const [ux, uy, uz] = [p[t * 9 + 3] - ax, p[t * 9 + 4] - ay, p[t * 9 + 5] - az];
        const [vx, vy, vz] = [p[t * 9 + 6] - ax, p[t * 9 + 7] - ay, p[t * 9 + 8] - az];
        const [hx, hy, hz] = [-dz * vy, dz * vx - dx * vz, dx * vy];
        const det = ux * hx + uy * hy + uz * hz;
        if (Math.abs(det) < 1e-9) continue;
        const [sx, sy, sz] = [x - ax, y - ay, z - az];
        const a = (sx * hx + sy * hy + sz * hz) / det;
        if (a < 0 || a > 1) continue;
        const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
        const b = (dx * qx + dz * qz) / det;
        if (b < 0 || a + b > 1) continue;
        const along = (vx * qx + vy * qy + vz * qz) / det;
        if (along > 0 && along < best) best = along;
      }
    }
    return best;
  }

  /** The point on the rock from (x, y, z) along the level way (dx, dz), as [x, y, z], and how far it is. */
  wall(x, y, z, dx, dz) {
    const length = Math.hypot(dx, dz);
    const d = this.reach(x, y, z, dx, dz);
    return { point: [x + (dx / length) * d, y, z + (dz / length) * d], distance: d };
  }
}

/** A little lighter or darker from one face to the next, and by which way the face looks, so surfaces have facets. */
const facet = (normal, corner, amount) => {
  const face = Math.sin(normal[0] * 12.9898 + normal[1] * 78.233 + normal[2] * 37.719) * 43758.5453;
  return (
    1 -
    amount * 0.45 +
    amount * 0.4 * normal[1] +
    (face - Math.floor(face) - 0.5) * amount * 0.5 +
    (valueNoise(corner[0] * 0.5 + corner[1], corner[2] * 0.5, 77) - 0.5) * amount * 0.3
  );
};

/** The rock's own colour at a corner: greys and browns in broad patches, with paler streaks. */
function rockAt([x, y, z], out) {
  const patch = valueNoise(x * 0.21 + y * 0.13, z * 0.21 - y * 0.11, 601);
  out.copy(ROCK[0]).lerp(ROCK[1], smoothstep(patch, 0.35, 0.75));
  const streak = Math.abs(Math.sin(y * 1.7 + valueNoise(x * 0.3, z * 0.3, 607) * 5));
  return out.lerp(ROCK[2], smoothstep(streak, 0.9, 1) * 0.6);
}

/** Paints a surface of `albedo` (a colour, or `albedo(corner, out)`) in the mine's light, with facets of `amount`. */
const painted =
  (albedo, amount = 0.3) =>
  (corner, normal, out) => {
    const base = typeof albedo === 'function' ? albedo(corner, ink) : albedo;
    return mineLight(corner[0], corner[1], corner[2], out)
      .multiply(base)
      .multiplyScalar(facet(normal, corner, amount));
  };

/**
 * Lights the colours of geometry built with a PartsBuilder as `painted` does: by the mine's light
 * at each corner, or by `light` all over (for what moves about).
 */
function lightUp(geometry, amount = 0.25, light = null) {
  return runToEnd(lightingUp(geometry, amount, light));
}

/** Lights up `geometry` as lightUp does, a few thousand corners at a time (see core/slices.js). */
function* lightingUp(geometry, amount = 0.25, light = null) {
  const position = geometry.attributes.position;
  const color = geometry.attributes.color;
  const corner = [0, 0, 0];
  yield 'geometry';
  yield 'geometry';
  for (let i = 0; i < position.count; i += 3) {
    const [ax, ay, az] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [ux, uy, uz] = [position.getX(i + 1) - ax, position.getY(i + 1) - ay, position.getZ(i + 1) - az];
    const [vx, vy, vz] = [position.getX(i + 2) - ax, position.getY(i + 2) - ay, position.getZ(i + 2) - az];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...n) || 1;
    const normal = n.map(v => v / length);
    for (let k = 0; k < 3; k++) {
      const v = i + k;
      corner[0] = position.getX(v);
      corner[1] = position.getY(v);
      corner[2] = position.getZ(v);
      if (light) lit.copy(light);
      else mineLight(corner[0], corner[1], corner[2], lit);
      tint.setRGB(color.getX(v), color.getY(v), color.getZ(v)).multiply(lit);
      tint.multiplyScalar(facet(normal, corner, amount));
      color.setXYZ(v, tint.r, tint.g, tint.b);
    }
    if (i % 1800 === 1797) yield 'light';
  }
  yield 'light';
  return geometry;
}

/** What the painted light is drawn with: as it is, whatever the sun and the sky are doing. */
const paintMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, name: 'tunnel light' });
const liningMaterial = new THREE.MeshBasicMaterial({
  vertexColors: true,
  name: 'tunnel light',
  side: THREE.DoubleSide,
});
const glowMaterial = color => new THREE.MeshBasicMaterial({ color });

/** A mesh of painted parts, built a slice at a time (see core/slices.js). */
function* paintedMesh(parts, amount = 0.25, light = null) {
  const geometry = parts.geometry();
  yield 'light';
  const mesh = new THREE.Mesh(yield* lightingUp(geometry, amount, light), paintMaterial);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// --- Where things are --------------------------------------------------------------------------

/** The point `u` to the right of the way at `s` along it and `h` above the floor, as [x, y, z]. */
const onWay = (s, u, h) => {
  const p = PATH.offset(s, u);
  return [p.x, F + h, p.z];
};
/** The way's heading at `s`, as a model's turn about Y (its front +Z along the way north). */
const yawAt = s => {
  const p = PATH.at(s);
  return Math.atan2(p.dx, p.dz);
};
/** The turn about Y of something facing the middle of the hall from `angle` round it. */
const facingIn = angle => Math.atan2(-Math.cos(angle), -Math.sin(angle));

/** How much the rock stands out past the line of a wall: 0 to `amount`, never into the bore or the hall. */
const roughness = (a, b, amount) => valueNoise(a * 0.73 + 3.1, b * 1.31 - 2.7, 613) * amount;

// --- The shell -------------------------------------------------------------------------------

/** The grid of the rock over the cutting, in the land's frame: rows `a` across, columns `c` along each row. */
const SHELL = { step: 2, c0: 338, c1: 458, reach: 40 };

/** The way's distance east (the land's `c`) where it crosses the row `a`. */
function wayAcross(a) {
  let [lo, hi] = [MINE_S.south - 6, MINE_S.north + 6];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const p = PATH.at(mid);
    if (M.local(p.x, p.z).a < a) lo = mid;
    else hi = mid;
  }
  const p = PATH.at(hi);
  return M.local(p.x, p.z).c;
}

/**
 * The rock over the bores and the hall, everywhere at least this high: over each bore a rounded spine
 * of rock standing a few metres over its crown, and over the hall its dome and more. `u` is how far
 * east of the way (x, z) is.
 */
function leastCover(x, z, u) {
  let h = F + BORE.crown + 2.6 - 7 * smoothstep(Math.abs(u), BORE.half + 2, 16);
  const [dx, dz] = [x - HALL.x, z - HALL.z];
  const r = Math.hypot(dx, dz);
  const R = hallRadius(Math.atan2(dz, dx));
  if (r < R + 5) h = Math.max(h, F + HALL.height + 3 - Math.max(0, r - R) * 1.5);
  return h;
}

/**
 * At each portal a wide face of rock, ten metres and more high, and from there the hillside rising
 * into the ridge: `a` how far north of the hall (the land's frame), `u` how far east of the way.
 */
function hillside(a, u) {
  const back = Math.max(0, PORTAL_A - Math.abs(a));
  return F + (10.5 + back * 0.9) * (1 - smoothstep(Math.abs(u), 8 + back * 0.6, 21 + back * 0.8));
}

/**
 * The shell's heights: in the middle of the ridge it closes over the cutting at the height of the
 * lower of the banks either side (with a little hollow left along the top), and near each portal, where
 * the ridge is low, it is the spine over the bore, standing up from the valley's floor. Where it would
 * come out no higher than the ground it is put a metre and a half under it, out of sight. Returns the
 * corners row by row ([x, y, z] each) with the ground under each.
 */
function* shellGrid() {
  const { step, c0, c1, reach } = SHELL;
  const rows = [];
  for (let a = -PORTAL_A; a <= PORTAL_A + 1e-6; a += step) rows.push(a);
  const cols = [];
  for (let c = c0; c <= c1 + 1e-6; c += step) cols.push(c);
  const [nr, nc] = [rows.length, cols.length];
  const height = new Float32Array(nr * nc);
  const ground = new Float32Array(nr * nc);
  const least = new Float32Array(nr * nc);
  for (const [i, a] of rows.entries()) {
    if (i % 12 === 11) yield 'shell';
    const way = wayAcross(a);
    // The top of the bank on each side: as high as the ground climbs going out from the way, until
    // it has fallen away again past the top, or a rail stands along the edge.
    const crest = side => {
      let [top, last] = [-Infinity, M.at(a, way)];
      for (let d = 2; d <= reach + 6; d += step) {
        const [x, z] = M.at(a, way + side * d);
        if (crossesRail({ x: last[0], z: last[1] }, { x, z })) break;
        const h = terrainHeight(x, z);
        if (h < top - 2.5) break;
        top = Math.max(top, h);
        last = [x, z];
      }
      return top;
    };
    // The lid over the cutting, a little under the lower bank's top, and the hillside rising from
    // the face of rock at each portal, no higher than the lid but near the portals, where the banks
    // are low and the face stands up out of the valley's floor.
    const lid = Math.min(crest(1), crest(-1)) - 1.2;
    const capped = 1 - smoothstep(Math.abs(a), PORTAL_A - 16, PORTAL_A - 5);
    cols.forEach((c, j) => {
      const [x, z] = M.at(a, c);
      const n = i * nc + j;
      const hill = hillside(a, c - way);
      ground[n] = terrainHeight(x, z);
      least[n] = leastCover(x, z, c - way);
      height[n] = Math.max(least[n], lerp(hill, Math.min(hill, lid), capped));
    });
    yield 'shell';
  }
  // Softened, so the lid and the spine run into each other, and roughened.
  for (let pass = 0; pass < 2; pass++) {
    const soft = new Float32Array(height);
    for (let i = 0; i < nr; i++) {
      for (let j = 0; j < nc; j++) {
        let [sum, count] = [0, 0];
        for (let di = -1; di <= 1; di++) {
          for (let dj = -1; dj <= 1; dj++) {
            const [ii, jj] = [i + di, j + dj];
            if (ii < 0 || jj < 0 || ii >= nr || jj >= nc) continue;
            sum += height[ii * nc + jj];
            count++;
          }
        }
        soft[i * nc + j] = sum / count;
      }
      yield 'shell';
    }
    height.set(soft);
  }
  const corners = rows.map((a, i) =>
    cols.map((c, j) => {
      const n = i * nc + j;
      const [x, z] = M.at(a, c);
      const lumps =
        (fractalNoise(x / 17 + 2.3, z / 17 - 1.1, 3, 4801) - 0.5) * 3.4 +
        (fractalNoise(x / 6, z / 6, 2, 4803) - 0.5) * 1.1;
      let y = Math.max(height[n] + lumps * smoothstep(height[n] - ground[n], 1, 5), least[n]);
      const shown = y > ground[n] + 0.3;
      if (!shown) y = ground[n] - 1.5;
      return { x, y, z, a, c, shown, ground: ground[n] };
    }),
  );
  return corners;
}

/**
 * Where the shell comes down to the ground on each side of the way, row by row from the south portal
 * to the north: as far out from the way as it stands above the ground without a break, and no less far
 * than in the rows either side, so the line is smooth. Any of the shell beyond it is put under the
 * ground, so the line is its edge all along; what stops the car runs along it (see buildWalls), half a
 * metre outside the last corner that shows. Where one of the rails along the tops of the drops in the
 * mountains (MOUNTAIN_RAILS) runs just outside it, the rail stops the car there itself: the line is
 * broken off and joined to the rail's posts, so the two are one fence with no gap between them a car
 * could be caught in. Returns the line on each side as pieces of [x, z] points, south to north.
 */
function* outlineShell(grid) {
  const rows = [];
  for (const row of grid) {
    const way = wayAcross(row[0].a);
    // Out to the first corner that doesn't show, or to a rail along the top of a drop, whichever is nearer.
    const reach = side => {
      const order = row.filter(p => side * (p.c - way) > 0).sort((p, q) => side * (p.c - q.c));
      const edge = order.findIndex((p, k) => !p.shown || (k > 0 && crossesRail(order[k - 1], p)));
      const last = edge < 0 ? order.at(-1) : order[Math.max(0, edge - 1)];
      return Math.max(BORE.half + 1, side * (last.c - way));
    };
    rows.push({ way, east: reach(1), west: reach(-1) });
    yield 'geometry';
    if (rows.length % 20 === 0) yield 'outline';
  }
  const outline = {};
  for (const [name, side] of [
    ['east', 1],
    ['west', -1],
  ]) {
    const points = [];
    for (const [i, row] of rows.entries()) {
      const near = [rows[i - 1], row, rows[i + 1]].filter(Boolean);
      const reach = Math.max(...near.map(r => r[name]));
      for (const p of grid[i]) {
        if (side * (p.c - row.way) > reach + 0.01 && p.shown) {
          p.shown = false;
          p.y = p.ground - 1.5;
        }
      }
      yield 'outline';
      const [x, z] = M.at(grid[i][0].a, row.way + side * (reach + 0.5));
      points.push({ x, z, rail: railBeside(x, z, side, row.way) });
      if (i % 20 === 19) yield 'outline';
    }
    // Broken off along each stretch where a rail runs beside it, and joined to the rail's posts there.
    const pieces = [[]];
    for (let i = 0; i < points.length; i++) {
      const { x, z, rail } = points[i];
      if (!rail || i === 0 || i === points.length - 1) {
        pieces.at(-1).push([x, z]);
        continue;
      }
      let end = i;
      while (end + 1 < points.length - 1 && points[end + 1].rail?.line === rail.line) end++;
      const last = points[end].rail;
      pieces.at(-1).push([rail.post.x, rail.post.z]);
      pieces.push([[last.post.x, last.post.z]]);
      i = end;
    }
    outline[name] = pieces;
  }
  return outline;
}

/** The rails along the edges near the mine, as segments [p, q] of their lines. */
const NEAR_RAILS = MOUNTAIN_RAILS.flatMap(line =>
  line
    .slice(1)
    .map((q, k) => [line[k], q])
    .filter(([p]) => Math.hypot(p.x - HALL.x, p.z - HALL.z) < 160),
);

/** True if a rail along an edge runs between the corners p and q of the shell (each { x, z }). */
function crossesRail(p, q) {
  const side = (o, u, v) => Math.sign((u.x - o.x) * (v.z - o.z) - (u.z - o.z) * (v.x - o.x));
  return NEAR_RAILS.some(([a, b]) => side(p, q, a) !== side(p, q, b) && side(a, b, p) !== side(a, b, q));
}

/**
 * The rail along an edge (see MOUNTAIN_RAILS) that runs close outside (x, z), at `side` of the way at
 * `way` in the land's frame, near enough that the gap between them is too narrow to drive into: as
 * { line, post } with the post of it nearest; or null.
 */
function railBeside(x, z, side, way) {
  let best = null;
  MOUNTAIN_RAILS.forEach((line, n) => {
    for (let k = 0; k + 1 < line.length; k++) {
      const [p, q] = [line[k], line[k + 1]];
      if (Math.abs(p.x - x) > 12 || Math.abs(p.z - z) > 12) continue;
      const [dx, dz] = [q.x - p.x, q.z - p.z];
      const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1)));
      const [nx, nz] = [p.x + dx * t, p.z + dz * t];
      if (side * (M.local(nx, nz).c - way) <= side * (M.local(x, z).c - way)) continue;
      const gap = Math.hypot(nx - x, nz - z) - RAIL_RADIUS - 1;
      if (gap < 6.5 && (!best || gap < best.gap)) best = { line: n, post: t < 0.5 ? p : q, gap };
    }
  });
  return best;
}

/** The shell as a mesh, its corners shared so the light runs smoothly over it, coloured as the ground would be. */
function* shellMesh(grid) {
  const nc = grid[0].length;
  const points = grid.flat();
  const positions = new Float32Array(points.length * 3);
  points.forEach((p, n) => positions.set([p.x, p.y, p.z], n * 3));
  const index = [];
  const at = (i, j) => i * nc + j;
  for (let i = 0; i < grid.length - 1; i++) {
    for (let j = 0; j < nc - 1; j++) {
      const quad = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      if (!quad.some(n => points[n].shown)) continue;
      for (const [p, q, r] of [
        [quad[0], quad[1], quad[2]],
        [quad[2], quad[1], quad[3]],
      ]) {
        const [A, B, C] = [points[p], points[q], points[r]];
        const up = (B.z - A.z) * (C.x - A.x) - (B.x - A.x) * (C.z - A.z);
        index.push(p, up > 0 ? q : r, up > 0 ? r : q);
      }
    }
    yield 'geometry';
    if (i % 40 === 39) yield 'shell';
  }
  yield 'shell';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  yield 'shell';
  const normals = geometry.attributes.normal;
  const colors = new Float32Array(points.length * 3);
  const random = createRandom(4811);
  const color = new THREE.Color();
  for (const [n, p] of points.entries()) {
    colorAsGround(p.x, p.z, p.y, normals.getY(n), color, random);
    color.toArray(colors, n * 3);
    if (n % 1500 === 1499) yield 'shell';
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, groundMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// --- The bores ---------------------------------------------------------------------------------

/**
 * The rings of a bore's lining, from its portal to the hall's wall: each a list of corners, one for
 * every point of SECTION. The first lies in the portal's face and the last on the hall's wall, so
 * each point of either has a distance along of its own; the rock between is rough, standing out a
 * little past the line of the walls and the roof, as cut rock does.
 */
function boreRings(bore) {
  const [first, last] = bore === 'south' ? ['south', 'in'] : ['out', 'north'];
  const ends = SECTION.map(([u]) => [boreEnd(first, u), boreEnd(last, u)]);
  const from = Math.max(...ends.map(([s]) => s)) + 1;
  const to = Math.min(...ends.map(([, s]) => s)) - 1;
  const steps = Math.ceil((to - from) / 2);
  const rings = [SECTION.map(([u, h], k) => ({ s: ends[k][0], u, h, k }))];
  for (let i = 0; i <= steps; i++) {
    const s = lerp(from, to, i / steps);
    rings.push(SECTION.map(([u, h], k) => ({ s, u, h, k, rough: true })));
  }
  rings.push(SECTION.map(([u, h], k) => ({ s: ends[k][1], u, h, k })));
  return rings.map(ring =>
    ring.map(({ s, u, h, k, rough }) => {
      if (!rough || k === 0 || k === SECTION.length - 1) return { s, u, h, k, point: onWay(s, u, h) };
      // Out from the middle of the roof's curve, or straight out from a wall.
      const out = roughness(s, k, bore === 'north' ? 0.12 : 0.3) * smoothstep(h, 0, 0.8);
      const [cu, ch] = h > BORE.wall ? [0, BORE.wall] : [0, h];
      const [du, dh] = [u - cu, h - ch];
      const length = Math.hypot(du, dh) || 1;
      const [ru, rh] = [u + (du / length) * out, h + (dh / length) * out];
      return { s, u: ru, h: rh, k, point: onWay(s, ru, rh) };
    }),
  );
}

/** The bores' linings, and the floor of each, with the old rails along its west side. */
function* buildBores(faces, rings) {
  const rock = painted(rockAt, 0.35);
  for (const bore of ['south', 'north']) {
    const list = rings[bore];
    for (let i = 0; i < list.length - 1; i++) {
      const s = (list[i][6].s + list[i + 1][6].s) / 2;
      const axis = onWay(s, 0, 2);
      for (let k = 0; k < SECTION.length - 1; k++) {
        faces.quad(list[i][k].point, list[i + 1][k].point, list[i][k + 1].point, list[i + 1][k + 1].point, rock, {
          towards: axis,
        });
      }
      yield 'geometry';
      if (i % 20 === 19) yield 'bores';
    }
    yield 'bores';
    // The floor: dusty gravel, paler where the wheels have worn it, between the portal and the hall.
    const [first, last] = bore === 'south' ? ['south', 'in'] : ['out', 'north'];
    const across = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
    const ends = across.map(u => [boreEnd(first, u), boreEnd(last, u, HALL.radius)]);
    const floor = painted((corner, out) => {
      const near = PATH.nearest(corner[0], corner[2]);
      const worn = Math.max(0, 1 - Math.abs(Math.abs(near.side) - 1.1) / 0.8);
      return out.copy(GRAVEL).lerp(DUST, worn * 0.5 + valueNoise(corner[0] * 0.4, corner[2] * 0.4, 619) * 0.3);
    }, 0.1);
    const up = { towards: [HALL.x, F + 1000, HALL.z] };
    const steps = 24;
    for (let k = 0; k < across.length - 1; k++) {
      const [a0, a1] = ends[k];
      const [b0, b1] = ends[k + 1];
      for (let i = 0; i < steps; i++) {
        const [t0, t1] = [i / steps, (i + 1) / steps];
        faces.quad(
          onWay(lerp(a0, a1, t0), across[k], FLOOR),
          onWay(lerp(a0, a1, t1), across[k], FLOOR),
          onWay(lerp(b0, b1, t0), across[k + 1], FLOOR),
          onWay(lerp(b0, b1, t1), across[k + 1], FLOOR),
          floor,
          up,
        );
      }
      yield 'floor';
    }
  }
}

// --- The hall --------------------------------------------------------------------------------

/**
 * The angles round the middle of the hall, in order, that its wall is built at: one for every corner
 * of each opening in it (the bores' and the galleries' last rings, which lie on the wall), so the
 * wall and what comes through it share their corners, and in between no more than `step` apart.
 * Each is { angle, bottom, point, opening } with the corner of the opening where it is one.
 */
function hallColumns(openings, step) {
  const windows = openings
    .map((ring, n) => {
      const own = ring.map(({ point, h, k }) => ({
        angle: Math.atan2(point[2] - HALL.z, point[0] - HALL.x),
        bottom: h,
        point,
        k,
        opening: n,
      }));
      // Unwound to run on from the first, wherever it is round the hall.
      for (const column of own) column.angle = own[0].angle + angleDelta(own[0].angle, column.angle);
      own.sort(
        (p, q) => p.angle - q.angle || (q.bottom < p.bottom ? 1 : -1) * (p.k === 0 || p.k === ring.length - 1 ? -1 : 1),
      );
      return own;
    })
    .sort((p, q) => p[0].angle - q[0].angle);
  // Within an opening, the bottom corner at each side comes first going out of it and last coming in.
  for (const own of windows) {
    if (own[0].bottom > own[1].bottom) [own[0], own[1]] = [own[1], own[0]];
    const n = own.length;
    if (own[n - 1].bottom > own[n - 2].bottom) [own[n - 1], own[n - 2]] = [own[n - 2], own[n - 1]];
  }
  const columns = [];
  windows.forEach((own, i) => {
    columns.push(...own);
    const next = windows[(i + 1) % windows.length];
    const end = own.at(-1).angle;
    let start = next[0].angle;
    while (start <= end) start += Math.PI * 2;
    const pieces = Math.ceil((start - end) / step);
    for (let p = 1; p < pieces; p++)
      columns.push({ angle: end + ((start - end) * p) / pieces, bottom: WALL_BOTTOM, point: null, opening: -1 });
  });
  return columns;
}

const WALL_ROWS = 5;
const DOME_ROWS = 7;

/**
 * The hall's wall and dome, as rows of corners up each column: rough rock standing out past the
 * wall's line, true along the edges of the openings, where the linings meet it.
 */
function hallProfile(columns) {
  const rough = (angle, y, amount) =>
    fractalNoise(Math.cos(angle) * 5 + y * 0.21 + 9, Math.sin(angle) * 5 - y * 0.17, 2, 631) * amount;
  return columns.map(({ angle, bottom, point }) => {
    const R = hallRadius(angle);
    const wall = hallWall(angle);
    const rows = [];
    for (let j = 0; j <= WALL_ROWS; j++) {
      const y = lerp(bottom, wall, j / WALL_ROWS);
      if (j === 0 && point) {
        rows.push(point);
        continue;
      }
      const out = point ? (j / WALL_ROWS) * rough(angle, y, 0.9) : rough(angle, y, 0.9) * smoothstep(y, -0.5, 1.2);
      rows.push([HALL.x + Math.cos(angle) * (R + out), F + y, HALL.z + Math.sin(angle) * (R + out)]);
    }
    for (let j = 1; j < DOME_ROWS; j++) {
      const turn = (j / DOME_ROWS) * (Math.PI / 2);
      const r = (R + rough(angle, wall + j, 1.4)) * Math.cos(turn);
      const y =
        wall + (HALL.height - wall) * Math.sin(turn) + (rough(angle + 2, j * 3.1, 1.6) - 0.8) * Math.sin(turn * 2);
      rows.push([HALL.x + Math.cos(angle) * r, F + y, HALL.z + Math.sin(angle) * r]);
    }
    return rows;
  });
}

/** The rock's colour in the hall: in the grotto, veins of the crystals' blue and amber run through it. */
function hallRockAt(corner, out) {
  rockAt(corner, out);
  const [dx, dz] = [corner[0] - HALL.x, corner[2] - HALL.z];
  const angle = Math.atan2(dz, dx);
  const grotto = Math.max(0, 1 - Math.abs(angleDelta(angle, GROTTO.angle)) / (GROTTO.span * 1.1));
  if (grotto <= 0 || Math.hypot(dx, dz) < HALL.radius - 1) return out;
  const vein = Math.abs(Math.sin(corner[1] * 2.3 + angle * 9 + valueNoise(corner[0] * 0.6, corner[2] * 0.6, 641) * 4));
  const color = valueNoise(corner[0] * 0.3, corner[1] * 0.5, 643) > 0.5 ? AMBER : ICE;
  return out.lerp(color, smoothstep(vein, 0.86, 0.98) * grotto * 0.8);
}

/** The hall: its wall and dome, its floor, the ledge along its west wall and the old rails across it. */
function* buildHall(faces, openings) {
  const columns = hallColumns(openings, 0.06);
  const profile = hallProfile(columns);
  yield 'hall';
  const middle = [HALL.x, F + 4, HALL.z];
  const top = [HALL.x, F + HALL.height, HALL.z];
  const rock = painted(hallRockAt, 0.3);
  for (let i = 0; i < columns.length; i++) {
    const [p, q] = [columns[i], columns[(i + 1) % columns.length]];
    const [a, b] = [profile[i], profile[(i + 1) % columns.length]];
    // Two corners of an opening at the same angle, one above the other: no wall between them.
    if (Math.abs(p.angle - q.angle) < 1e-9) continue;
    for (let j = 0; j < a.length - 1; j++) faces.quad(a[j], b[j], a[j + 1], b[j + 1], rock, { towards: middle });
    yield 'hall';
    faces.triangle(a.at(-1), b.at(-1), top, rock, { towards: middle });
    if (i % 24 === 23) yield 'hall';
  }
  yield 'hall';

  // The floor, out under the foot of the rock all round.
  const up = { towards: [HALL.x, F + 1000, HALL.z] };
  const floor = painted((corner, out) => {
    const r = Math.hypot(corner[0] - HALL.x, corner[2] - HALL.z);
    const worn = 1 - smoothstep(Math.abs(corner[0] - HALL.x), 1.5, 5) * smoothstep(r, 0, 4);
    return out.copy(GRAVEL).lerp(DUST, worn * 0.35 + valueNoise(corner[0] * 0.4, corner[2] * 0.4, 619) * 0.3);
  }, 0.1);
  const SIDES = 128;
  const RINGS = [0.12, 0.3, 0.5, 0.68, 0.84, 0.94, 1];
  const floorAt = (t, i) => {
    const angle = ((i % SIDES) / SIDES) * Math.PI * 2;
    const r = t * (hallRadius(angle) + 0.9);
    return [HALL.x + Math.cos(angle) * r, F + HALL_FLOOR, HALL.z + Math.sin(angle) * r];
  };
  for (let i = 0; i < SIDES; i++) {
    faces.triangle([HALL.x, F + HALL_FLOOR, HALL.z], floorAt(RINGS[0], i), floorAt(RINGS[0], i + 1), floor, up);
    for (let k = 0; k < RINGS.length - 1; k++)
      faces.quad(
        floorAt(RINGS[k], i),
        floorAt(RINGS[k], i + 1),
        floorAt(RINGS[k + 1], i),
        floorAt(RINGS[k + 1], i + 1),
        floor,
        up,
      );
    if (i % 32 === 31) yield 'hall';
  }
  yield 'hall';

  // The ledge: a bench of rock left along the west wall, its front faced with timber.
  const ledge = painted(rockAt, 0.35);
  const timber = painted(TIMBER, 0.3);
  const LEDGE_SIDES = 40;
  const ledgeAt = (r, i, y) => {
    const angle = lerp(LEDGE.from, LEDGE.to, i / LEDGE_SIDES);
    const out = r === null ? hallRadius(angle) + 1 : r;
    return [HALL.x + Math.cos(angle) * out, F + y, HALL.z + Math.sin(angle) * out];
  };
  const shelf = LEDGE.top + 0.01;
  for (let i = 0; i < LEDGE_SIDES; i++) {
    faces.quad(
      ledgeAt(LEDGE.front, i, shelf),
      ledgeAt(LEDGE.front, i + 1, shelf),
      ledgeAt(null, i, shelf),
      ledgeAt(null, i + 1, shelf),
      ledge,
      up,
    );
    faces.quad(
      ledgeAt(LEDGE.front, i, 0),
      ledgeAt(LEDGE.front, i + 1, 0),
      ledgeAt(LEDGE.front, i, shelf),
      ledgeAt(LEDGE.front, i + 1, shelf),
      timber,
      {
        towards: middle,
      },
    );
  }
  for (const [i, angle] of [
    [0, LEDGE.from],
    [LEDGE_SIDES, LEDGE.to],
  ]) {
    const side = {
      towards: inHall(LEDGE.front + 1, angle + (i ? 0.3 : -0.3)).flatMap((v, n) => (n ? [F + 0.5, v] : [v])),
    };
    faces.quad(
      ledgeAt(LEDGE.front, i, 0),
      ledgeAt(null, i, 0),
      ledgeAt(LEDGE.front, i, shelf),
      ledgeAt(null, i, shelf),
      timber,
      side,
    );
  }
}

// --- The galleries the train runs through ------------------------------------------------------

/**
 * The rings of each gallery's lining, from its mouth on the hall's wall a few metres into the rock,
 * where it is closed off out of sight round the bend: 'into' where the train goes in, 'outOf' where it
 * comes out.
 */
function galleryRings(which) {
  const { path } = TRAIN_LOOP;
  const mouth = TRAIN_LOOP[which];
  const reachOut = s => {
    const p = path.offset(s, 0);
    return Math.hypot(p.x - HALL.x, p.z - HALL.z);
  };
  // Where the point `v` to the side of the train's way crosses the hall's wall, by halving.
  const onWall = v => {
    const out = s => {
      const p = path.offset(s, v);
      return Math.hypot(p.x - HALL.x, p.z - HALL.z) > HALL.radius;
    };
    let [lo, hi] = which === 'into' ? [mouth - 5, mouth + 5] : [mouth + 5, mouth - 5];
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (out(mid)) hi = mid;
      else lo = mid;
    }
    return hi;
  };
  const point = (s, v, h) => {
    const p = path.offset(s, v);
    return [p.x, TRAIN_LOOP.height + h, p.z];
  };
  const first = GALLERY.map(([v, h], k) => ({ s: onWall(v), v, h, k }));
  const away = which === 'into' ? 1 : -1;
  const start = away > 0 ? Math.max(...first.map(p => p.s)) : Math.min(...first.map(p => p.s));
  const rings = [first.map(p => ({ ...p, point: point(p.s, p.v, p.h) }))];
  for (let d = 1; d <= 9; d += 1.5) {
    const s = start + away * d;
    rings.push(GALLERY.map(([v, h], k) => ({ s, v, h, k, point: point(s, v, h) })));
  }
  return { rings, end: start + away * 9, deep: reachOut(start + away * 9) };
}

/** The galleries' linings and floors, dark further in, and the timber frame round each mouth. */
function buildGalleries(faces, galleries, frames) {
  for (const [which, { rings }] of Object.entries(galleries)) {
    const depth = (corner, out) => {
      rockAt(corner, out);
      const r = Math.hypot(corner[0] - HALL.x, corner[2] - HALL.z);
      return out.multiplyScalar(1 - 0.75 * smoothstep(r, HALL.radius + 0.5, HALL.radius + 7));
    };
    const rock = painted(depth, 0.35);
    for (let i = 0; i < rings.length - 1; i++) {
      const axis = rings[i][4].point.map((v, n) => (n === 1 ? v - 1.2 : v));
      for (let k = 0; k < GALLERY.length - 1; k++)
        faces.quad(rings[i][k].point, rings[i + 1][k].point, rings[i][k + 1].point, rings[i + 1][k + 1].point, rock, {
          towards: axis,
        });
      // The floor, at the ledge's top.
      const on = (ring, k) => {
        const [x, , z] = ring[k].point;
        return [x, TRAIN_LOOP.height, z];
      };
      faces.quad(
        on(rings[i], 0),
        on(rings[i + 1], 0),
        on(rings[i], GALLERY.length - 1),
        on(rings[i + 1], GALLERY.length - 1),
        rock,
        {
          towards: [HALL.x, F + 1000, HALL.z],
        },
      );
    }
    // Closed off at the far end, in the dark.
    const last = rings.at(-1);
    const middle = last[4].point.map((v, n) => (n === 1 ? TRAIN_LOOP.height + 1.3 : v));
    const back = rings.at(-2)[4].point;
    const dark = (_corner, _normal, out) => out.setRGB(0.08, 0.075, 0.07);
    for (let k = 0; k < GALLERY.length - 1; k++)
      faces.triangle(last[k].point, last[k + 1].point, middle, dark, { towards: back });
    // A timber frame round the mouth: a post either side and a cap over it.
    const ring = rings[0];
    const yaw = (() => {
      const [p, q] = [rings[0][4].point, rings[1][4].point];
      return Math.atan2(q[0] - p[0], q[2] - p[2]);
    })();
    for (const k of [1, GALLERY.length - 2]) {
      const [x, , z] = ring[k].point;
      frames.box(0.26, 2.2, 0.26, OLD_TIMBER, { x, y: TRAIN_LOOP.height + 1.1, z, ry: yaw });
    }
    const [x, , z] = ring[4].point;
    frames.box(3.1, 0.3, 0.3, OLD_TIMBER, { x, y: TRAIN_LOOP.height + 2.35, z, ry: yaw + Math.PI / 2 });
    void which;
  }
}

// --- The portals -------------------------------------------------------------------------------

/**
 * The rock face across each portal: from the mouth of the bore and the ground either side of it up
 * to the edge of the shell above, zipped between the two lines so it shares its corners with both.
 */
function buildPortalFaces(grid, rings) {
  const meshes = [];
  const random = createRandom(4817);
  const color = new THREE.Color();
  for (const end of ['south', 'north']) {
    const row = end === 'south' ? grid[0] : grid.at(-1);
    const mouth = end === 'south' ? rings.south[0] : rings.north.at(-1);
    const shown = row.map(p => p.shown);
    const first = Math.max(0, shown.indexOf(true) - 1);
    const last = Math.min(row.length - 1, shown.lastIndexOf(true) + 1);
    const top = row.slice(first, last + 1);
    // The bottom line, west to east: the ground, the mouth up its west side, over and down its east side, the ground.
    const westOf = M.local(mouth.at(-1).point[0], mouth.at(-1).point[2]).c;
    const eastOf = M.local(mouth[0].point[0], mouth[0].point[2]).c;
    const groundPoint = p => [p.x, Math.min(p.ground, F) - 1, p.z];
    const bottom = [
      ...top.filter(p => p.c < westOf - 0.3).map(groundPoint),
      ...[...mouth].reverse().map(p => p.point),
      ...top.filter(p => p.c > eastOf + 0.3).map(groundPoint),
    ];
    const cOf = p => M.local(p[0], p[2]).c;
    const upper = top.map(p => [p.x, p.y, p.z]);
    // A row halfway up, standing out from the line of the face here and there, so it is rough rock
    // rather than a cut: over the mouth halfway from its arch to the top, beside it from its shoulders.
    const way = wayAcross(row[0].a);
    const outward = end === 'south' ? -1 : 1;
    const middle = top.map(p => {
      const u = p.c - way;
      const floor =
        Math.abs(u) < BORE.half
          ? F + boreHeight(u)
          : Math.abs(u) < BORE.half + 1.5
            ? F + BORE.wall + 0.5
            : Math.min(p.ground, F) - 1;
      const bulge = p.shown
        ? smoothstep(Math.abs(u), BORE.half + 1.5, BORE.half + 5) * (0.15 + 0.55 * valueNoise(p.c * 0.35, p.a, 4819))
        : 0;
      const [x, z] = M.at(p.a + outward * bulge, p.c);
      return [x, floor + (p.y - floor) * 0.5, z];
    });
    const faces = new Faces();
    const out = (() => {
      const portal = end === 'south' ? -PORTAL_A - 30 : PORTAL_A + 30;
      const [x, z] = M.at(portal, eastOf - BORE.half);
      return [x, F + 4, z];
    })();
    const paint = ([x, y, z], _normal, target) => target.copy(colorAsGround(x, z, y, 0.2, color, random));
    let [i, j] = [0, 0];
    while (i < bottom.length - 1 || j < middle.length - 1) {
      const nextBottom = i < bottom.length - 1 ? cOf(bottom[i + 1]) : Infinity;
      const nextMiddle = j < middle.length - 1 ? cOf(middle[j + 1]) : Infinity;
      if (nextBottom <= nextMiddle) {
        faces.triangle(bottom[i], bottom[i + 1], middle[j], paint, { towards: out });
        i++;
      } else {
        faces.triangle(bottom[i], middle[j + 1], middle[j], paint, { towards: out });
        j++;
      }
    }
    for (let k = 0; k < middle.length - 1; k++)
      faces.quad(middle[k], middle[k + 1], upper[k], upper[k + 1], paint, { towards: out });
    const mesh = new THREE.Mesh(faces.geometry(), groundMaterial());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  return meshes;
}

/** The south portal's heavy timber, the north portal's concrete collar, and a lamp over each. */
function buildPortals(parts, glow) {
  // The south portal: two great posts and a cap, boards over the cap up into the arch, and struts.
  {
    const s = MINE_S.south - 0.3;
    const yaw = yawAt(s);
    const at = (u, h) => {
      const [x, y, z] = onWay(s, u, h);
      return { x, y, z, ry: yaw };
    };
    for (const side of [-1, 1]) {
      parts.box(0.6, BORE.cap + 0.62, 0.6, OLD_TIMBER, at(side * (BORE.half + 0.25), (BORE.cap + 0.62) / 2 - 0.1));
      // A knee brace from the post up to the cap.
      const [from, to] = [
        at(side * (BORE.half - 0.02), BORE.cap - 0.9),
        at(side * (BORE.half - 0.95), BORE.cap + 0.05),
      ];
      parts.beam(from, to, 0.26, OLD_TIMBER);
    }
    parts.box(2 * BORE.half + 1.4, 0.62, 0.66, OLD_TIMBER, at(0, BORE.cap + 0.31));
    for (let h = BORE.cap + 0.78; h < BORE.crown - 0.05; h += 0.3) {
      const half = BORE.half * Math.sqrt(Math.max(0, 1 - ((h + 0.14 - BORE.wall) / (BORE.crown - BORE.wall)) ** 2));
      if (half < 0.4) continue;
      parts.box(half * 2, 0.26, 0.12, '#7d6146', at(0, h));
    }
    // The lamp, on a bracket out from the boards over the cap's middle.
    const out = (u, h, ahead) => {
      const [x, y, z] = onWay(s - ahead, u, h);
      return { x, y, z, ry: yaw };
    };
    parts.box(0.1, 0.1, 0.5, STEEL, out(0, BORE.cap + 1.45, 0.2));
    const lamp = out(0, BORE.cap + 1.2, 0.4);
    parts.box(0.42, 0.3, 0.42, STEEL, { ...lamp, y: lamp.y + 0.12 });
    glow.box(0.32, 0.28, 0.32, '#ffffff', { ...lamp, y: lamp.y - 0.14 });
  }
  // The north portal: a collar of concrete blocks round the arch, standing a little proud of the rock.
  {
    const s = MINE_S.north + 0.25;
    const yaw = yawAt(s);
    const at = (u, h, extra = {}) => {
      const [x, y, z] = onWay(s, u, h);
      return { x, y, z, ry: yaw, ...extra };
    };
    for (let k = 0; k <= ARCH; k++) {
      const t = (k / ARCH) * Math.PI;
      const [u, h] = [Math.cos(t) * (BORE.half + 0.45), BORE.wall + (BORE.crown - BORE.wall + 0.45) * Math.sin(t)];
      const slope = Math.atan2(
        (BORE.crown - BORE.wall + 0.45) * Math.cos(t) * BORE.half,
        -(BORE.half + 0.45) * Math.sin(t) * (BORE.crown - BORE.wall),
      );
      parts.box(0.9, 1.3, 0.8, CONCRETE, at(u, h, { rz: slope }));
    }
    for (const side of [-1, 1])
      parts.box(1, BORE.wall + 1, 0.8, CONCRETE, at(side * (BORE.half + 0.4), BORE.wall / 2 - 0.5));
    const lamp = at(0, BORE.crown + 1.15);
    parts.box(0.12, 0.6, 0.5, STEEL, { ...lamp, y: lamp.y + 0.2 });
    parts.box(0.5, 0.26, 0.5, STEEL, { ...lamp, y: lamp.y - 0.05 });
    glow.box(0.38, 0.12, 0.38, '#ffffff', { ...lamp, y: lamp.y - 0.22 });
  }
}

// --- The fittings in the bores and the hall ----------------------------------------------------------

/**
 * Everything fixed in the mine, painted in its light: the timber sets in the south bore, the bolts
 * and mesh in the north, the pipe and cable, the rails, the lamps' housings, the floodlights, the
 * drill rig, the miners' corner, the chute and the crystals. The glowing parts of the lamps go to `glow`.
 */
function* buildFittings(parts, thin, glow, crystals, rings, rock) {
  // The south bore's timber sets: a post either side and a cap across, every few metres.
  for (let s = SETS.from; s <= SETS.to; s += SETS.step) {
    const yaw = yawAt(s);
    const at = (u, h) => {
      const [x, y, z] = onWay(s, u, h);
      return { x, y, z, ry: yaw };
    };
    for (const side of [-1, 1]) {
      parts.box(0.32, BORE.cap + 0.02, 0.32, OLD_TIMBER, at(side * POST, BORE.cap / 2));
      yield 'geometry';
      // A wedge block over each post, where the cap rests on it.
      parts.box(0.36, 0.12, 0.34, '#5c442f', at(side * POST, BORE.cap + 0.04));
    }
    parts.box(2 * BORE.half, 0.34, 0.32, OLD_TIMBER, at(0, BORE.cap + 0.27));
  }
  yield 'fittings';
  // The north bore's bolts, at the corners of its lining, and the mesh over its roof.
  {
    const list = rings.north;
    for (let i = 1; i < list.length - 1; i++) {
      for (let k = 1; k < SECTION.length - 1; k++) {
        const { point, s, u, h } = list[i][k];
        if ((i + k) % 2 || h < 2.2) continue;
        const inward = [-Math.sign(u) * (h < BORE.wall ? 1 : 0.5), h < BORE.wall ? 0 : -1];
        const p = PATH.offset(s, u + inward[0] * 0.04);
        yield 'fittings';
        thin.box(0.2, 0.2, 0.05, '#9a9890', {
          x: p.x,
          y: point[1] + inward[1] * 0.04,
          z: p.z,
          ry: yawAt(s) + Math.PI / 2,
          rx: h < BORE.wall ? 0 : Math.atan2(-u, 2),
        });
      }
      if (i % 20 === 19) yield 'fittings';
    }
    yield 'fittings';
    // The mesh: wires along the roof at its corners and across it at each ring, a hand's width in.
    const inset = ({ point, s, u, h }) => {
      const k = h < BORE.wall ? 0 : 1;
      const p = PATH.offset(s, u * (1 - 0.03 * k) - Math.sign(u) * 0.05 * (1 - k));
      return { x: p.x, y: point[1] - 0.05 * k, z: p.z };
    };
    for (let i = 1; i < list.length - 2; i++) {
      for (let k = 2; k < SECTION.length - 2; k++) {
        thin.beam(inset(list[i][k]), inset(list[i + 1][k]), 0.03, '#4c5052');
        yield 'fittings';
        thin.beam(inset(list[i][k]), inset(list[i][k + 1]), 0.03, '#4c5052');
      }
      if (i % 10 === 9) yield 'fittings';
    }
  }
  yield 'fittings';
  // The pipe and the cable along the west wall of each bore: in the south bore lying against the
  // insides of the sets' posts, from post to post, in the north bore on brackets off the rock.
  for (const bore of ['south', 'north']) {
    const south = bore === 'south';
    const [first, last] = south ? ['south', 'in'] : ['out', 'north'];
    const [from, to] = [boreEnd(first, -BORE.half) + 0.4, boreEnd(last, -BORE.half) - 0.4];
    const stops = [from];
    if (south) for (let s = SETS.from; s <= SETS.to; s += SETS.step) stops.push(s);
    else for (let k = 1, n = Math.ceil((to - from) / 2); k < n; k++) stops.push(lerp(from, to, k / n));
    stops.push(to);
    const at = (s, u, h) => {
      const p = PATH.offset(s, u);
      return { x: p.x, y: F + h, z: p.z };
    };
    const [pipe, cable] = south ? [-(POST - 0.16 - 0.1), -(POST - 0.16 - 0.03)] : [-BORE.half + 0.2, -BORE.half + 0.2];
    for (let i = 0; i < stops.length - 1; i++) {
      const [s0, s1] = [stops[i], stops[i + 1]];
      parts.beam(at(s0, pipe, 2.5), at(s1, pipe, 2.5), 0.22, '#6f7b6f');
      // The cable sags a little between its hooks.
      const mid = (s0 + s1) / 2;
      thin.beam(at(s0, cable, 3.3), at(mid, cable, 3.18), 0.06, '#2f2f2f');
      yield 'fittings';
      thin.beam(at(mid, cable, 3.18), at(s1, cable, 3.3), 0.06, '#2f2f2f');
      if (south) continue;
      // A bracket under the pipe and a hook over the cable, out from the rock.
      for (const [h, lift] of [
        [2.5, -0.13],
        [3.3, -0.04],
      ]) {
        const p = PATH.at(s0);
        const middle = PATH.offset(s0, pipe);
        const { distance } = rock.wall(middle.x, F + h + lift, middle.z, p.dz, -p.dx);
        yield 'fittings';
        const reach = distance + 0.12;
        const centre = PATH.offset(s0, pipe - reach / 2 + 0.08);
        thin.box(reach + 0.16, 0.06, 0.08, STEEL, { x: centre.x, y: F + h + lift, z: centre.z, ry: yawAt(s0) });
      }
    }
  }
  yield 'fittings';
  // The bores' lamps: in the south bore a caged lamp hung on a post, in the north on a bracket off the rock.
  for (const lamp of BORE_LAMPS) {
    const yaw = yawAt(lamp.s);
    const p = PATH.at(lamp.s);
    const south = lamp.s < MINE_S.hall;
    const { distance } = rock.wall(lamp.x, lamp.y + 0.2, lamp.z, -p.dz, p.dx);
    const reach = south ? 0.4 : distance + 0.12;
    const [cx, cz] = [lamp.x - (p.dz * reach) / 2, lamp.z + (p.dx * reach) / 2];
    parts.box(0.08, 0.08, reach, STEEL, { x: cx, y: lamp.y + 0.2, z: cz, ry: yaw + Math.PI / 2 });
    parts.box(0.34, 0.08, 0.4, STEEL, { x: lamp.x, y: lamp.y + 0.2, z: lamp.z, ry: yaw });
    glow.box(0.26, 0.28, 0.32, '#ffffff', { x: lamp.x, y: lamp.y, z: lamp.z, ry: yaw });
  }
  // The hall's lamps, and the ledge's: each on a bracket out from the rock.
  const bracket = (angle, x, y, z, size) => {
    const [ox, oz] = [Math.cos(angle), Math.sin(angle)];
    const reach = rock.reach(x, y, z, ox, oz) + 0.12;
    parts.box(size, size, reach, STEEL, { x: x + (ox * reach) / 2, y, z: z + (oz * reach) / 2, ry: facingIn(angle) });
  };
  for (const lamp of [...HALL_LAMPS, ...LEDGE_LAMPS]) {
    const ry = facingIn(lamp.angle);
    yield 'fittings';
    bracket(lamp.angle, lamp.x, lamp.y + 0.2, lamp.z, 0.08);
    parts.box(0.4, 0.08, 0.36, STEEL, { x: lamp.x, y: lamp.y + 0.2, z: lamp.z, ry });
    glow.box(0.3, 0.28, 0.28, '#ffffff', { x: lamp.x, y: lamp.y, z: lamp.z, ry });
  }
  // The lamps hanging from the dome on long cables over the way through the hall.
  for (const lamp of PENDANTS) {
    const r = Math.hypot(lamp.x - HALL.x, lamp.z - HALL.z);
    const roof = F + HALL.height - 0.3 - 3 * (r / HALL.radius) ** 2;
    thin.beam({ x: lamp.x, y: lamp.y + 0.3, z: lamp.z }, { x: lamp.x, y: roof + 0.6, z: lamp.z }, 0.04, '#2f2f2f');
    parts.add(new THREE.CylinderGeometry(0.16, 0.5, 0.36, 10), '#3e4446', { x: lamp.x, y: lamp.y + 0.16, z: lamp.z });
    glow.add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 10), '#ffffff', { x: lamp.x, y: lamp.y - 0.03, z: lamp.z });
  }
  // The floodlights on the drill face, either side of it, turned to shine on it.
  for (const flood of FLOODS) {
    const ry = facingIn(flood.angle) + (flood.angle > FACE.angle ? 0.9 : -0.9);
    bracket(flood.angle, flood.x, flood.y + 0.3, flood.z, 0.12);
    parts.box(0.7, 0.5, 0.36, '#3e4446', { x: flood.x, y: flood.y, z: flood.z, ry, rx: 0.35 });
    const [fx, fz] = [flood.x + Math.sin(ry) * 0.19, flood.z + Math.cos(ry) * 0.19];
    glow.box(0.56, 0.36, 0.04, '#ffffff', { x: fx, y: flood.y - 0.06, z: fz, ry, rx: 0.35 });
  }
  yield 'fittings';
  yield* buildRig(parts, glow, rock);
  yield 'fittings';
  buildRestCorner(parts, glow);
  yield 'fittings';
  buildChute(parts, rock);
  yield 'fittings';
  yield* buildCrystals(crystals, rock);
  yield 'fittings';
  yield* buildRails(thin);
}

/** The drill rig, parked with its two booms reaching to the floodlit face, and the face's drill holes. */
function* buildRig(parts, glow, rock) {
  const angle = FACE.angle;
  const R = hallRadius(angle);
  const ry = facingIn(angle) + Math.PI;
  /** A point `along` out from the rig's back towards the face and `side` to its right, `y` up. */
  const back = R - RIG.back;
  const at = (along, side, y, extra = {}) => {
    const [x, z] = inHall(back + along, angle);
    const [sx, sz] = [-Math.sin(angle) * side, Math.cos(angle) * side];
    return { x: x + sx, y: F + y, z: z + sz, ry, ...extra };
  };
  // The chassis on four big wheels, the cab at the back and the engine cover over the front.
  parts.box(2.3, 0.7, 4.6, YELLOW, at(2.5, 0, 0.95));
  parts.box(2.1, 0.55, 1.6, YELLOW, at(1.2, 0, 1.55));
  parts.box(1.2, 1.1, 1.3, '#3d4346', at(0.9, -0.5, 2.35));
  parts.box(1.4, 0.1, 1.5, YELLOW, at(0.9, -0.5, 2.95));
  for (const along of [1.2, 3.9]) {
    for (const side of [-1.25, 1.25]) {
      parts.add(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 12), '#2b2e2f', {
        ...at(along, side, 0.62),
        rz: Math.PI / 2,
      });
    }
  }
  // Two booms out over the front, each with a drill along it, its bit at the rock.
  for (const side of [-0.6, 0.6]) {
    parts.beam(at(4.6, side, 1.4), at(6.9, side * 1.4, 2.1 + side), 0.24, YELLOW);
    const from = at(6.6, side * 1.4, 2.35 + side);
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const reach = rock.reach(from.x, from.y, from.z, dx, dz);
    const tip = { x: from.x + dx * (reach + 0.1), y: from.y, z: from.z + dz * (reach + 0.1) };
    parts.beam(from, tip, 0.14, '#9a9c98');
    parts.box(0.34, 0.34, 0.6, '#3d4346', at(6.75, side * 1.4, 2.35 + side));
  }
  // The cab's lamps.
  glow.box(0.2, 0.14, 0.06, '#ffffff', at(4.82, -0.75, 1.15));
  glow.box(0.2, 0.14, 0.06, '#ffffff', at(4.82, 0.75, 1.15));
  // The holes drilled in the face, in rows, dark in the bright rock.
  for (let row = 0; row < 4; row++) {
    for (let col = -3; col <= 3; col++) {
      const hole = angle + col * 0.06 + (row % 2) * 0.03;
      const y = F + 1.4 + row * 0.85;
      const [dx, dz] = [Math.cos(hole), Math.sin(hole)];
      yield 'geometry';
      const r = rock.reach(HALL.x, y, HALL.z, dx, dz, HALL.radius + 3);
      parts.box(0.13, 0.13, 0.3, '#1e1c1a', {
        x: HALL.x + dx * (r + 0.12),
        y,
        z: HALL.z + dz * (r + 0.12),
        ry: facingIn(hole),
      });
    }
  }
}

/**
 * The miners' corner: a wall of planks standing against the rock, a bench along it, a table with
 * a kettle on a stove, the miners' helmets on hooks and a lamp over it all.
 */
function buildRestCorner(parts, glow) {
  const angle = REST.angle;
  const R = hallRadius(angle);
  const ry = facingIn(angle);
  /** A point `out` from the wall towards the middle and `side` along it, `y` up. */
  const at = (out, side, y, extra = {}) => {
    const [x, z] = inHall(R - out, angle);
    const [sx, sz] = [-Math.sin(angle) * side, Math.cos(angle) * side];
    return { x: x + sx, y: F + y, z: z + sz, ry, ...extra };
  };
  // The planks, on two posts, and a rail along their top.
  for (let k = 0; k < 9; k++)
    parts.box(0.36, 2.6, 0.06, k % 2 ? '#8a6a48' : '#80613f', at(0.05, -1.45 + k * 0.38, 1.3));
  for (const side of [-1.62, 1.62]) parts.box(0.14, 2.7, 0.14, '#5c442f', at(0.14, side, 1.35));
  parts.box(3.5, 0.12, 0.1, '#5c442f', at(0.14, 0, 2.6));
  // The bench.
  parts.box(2.2, 0.08, 0.45, TIMBER.getStyle(), at(0.42, -0.5, 0.46));
  for (const side of [-1.45, 0.45]) parts.box(0.1, 0.42, 0.4, '#5c442f', at(0.42, side, 0.21));
  // The table, the stove on it and the kettle on the stove, and two mugs.
  parts.box(0.9, 0.06, 0.6, '#8a6a48', at(0.5, 1.2, 0.76));
  for (const dx of [-0.38, 0.38])
    for (const dz of [-0.24, 0.24]) parts.box(0.06, 0.74, 0.06, '#5c442f', at(0.5 + dz, 1.2 + dx, 0.37));
  parts.box(0.3, 0.1, 0.3, '#3a3d3f', at(0.5, 1.05, 0.84));
  parts.add(new THREE.CylinderGeometry(0.11, 0.14, 0.2, 10), '#c9473a', at(0.5, 1.05, 0.99));
  parts.add(new THREE.CylinderGeometry(0.02, 0.03, 0.16, 6), '#c9473a', { ...at(0.5, 0.88, 1.02), rz: 1.1 });
  parts.box(0.03, 0.06, 0.16, '#2b2b2b', at(0.5, 1.05, 1.11));
  for (const [out, side] of [
    [0.38, 1.45],
    [0.6, 1.5],
  ])
    parts.add(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 8), '#e9e4d8', at(out, side, 0.83));
  // The helmets on their hooks: yellow, white and orange.
  ['#e8b630', '#f0ede4', '#e07a2f'].forEach((color, n) => {
    const side = -1.1 + n * 0.55;
    parts.box(0.04, 0.04, 0.2, STEEL, at(0.17, side, 1.95));
    const helmet = new THREE.SphereGeometry(0.16, 10, 6);
    helmet.scale(1, 0.75, 1.1);
    parts.add(helmet, color, at(0.3, side, 1.93));
    parts.add(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 12), color, at(0.3, side, 1.86));
  });
  // A crate of tools at the end, and the corner's lamp over the bench.
  parts.box(0.7, 0.45, 0.5, '#7a5a3c', at(0.4, -1.95, 0.23));
  parts.box(0.08, 0.3, 0.08, STEEL, at(0.3, -0.5, 2.78));
  parts.box(0.34, 0.08, 0.34, STEEL, at(0.42, -0.5, 2.95));
  glow.box(0.26, 0.2, 0.26, '#ffffff', at(0.42, -0.5, 2.82));
}

/** The chute out of the west wall over the ledge's middle, which drops ore into the wagons. */
function buildChute(parts, rock) {
  const angle = Math.PI;
  const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
  const ry = facingIn(angle);
  // The trough's lip over the rails, and how far back the rock is behind it.
  const lip = TRAIN_LOOP.rail - 0.25;
  const [lipY, topY] = [3.35, 5.4];
  const back = rock.reach(HALL.x, F + topY, HALL.z, dx, dz, HALL.radius + 3) + 0.3;
  const slope = Math.atan2(topY - lipY, back - lip);
  const length = Math.hypot(topY - lipY, back - lip);
  const middle = (lip + back) / 2;
  const at = (r, y, side = 0) => ({
    x: HALL.x + dx * r - Math.sin(angle) * side,
    y: F + y,
    z: HALL.z + dz * r + Math.cos(angle) * side,
  });
  // The trough slopes down from a dark hole in the rock to over the rails: a steel floor, and sides of two
  // planks each, held by steel straps that go round under it.
  const hole = rock.reach(HALL.x, F + topY + 0.6, HALL.z, dx, dz, HALL.radius + 3);
  /** A place `t` of the way up the trough, `side` across it and `up` square to its floor. */
  const onTrough = (t, up, side = 0) => ({
    ...at(lerp(lip, back, t) - Math.sin(slope) * up, lerp(lipY, topY, t) + Math.cos(slope) * up, side),
    ry,
    rx: slope,
  });
  parts.box(1.14, 0.07, length, STEEL, onTrough(0.5, 0));
  for (const side of [-0.6, 0.6]) {
    parts.box(0.09, 0.27, length, OLD_TIMBER, onTrough(0.5, 0.13, side));
    parts.box(0.09, 0.25, length - 0.12, '#6b5033', onTrough(0.51, 0.4, side * 1.01));
    parts.box(0.15, 0.05, length, STEEL, onTrough(0.5, 0.55, side));
  }
  for (const t of [0.05, 0.36, 0.67]) {
    parts.box(1.42, 0.05, 0.12, DARK_STEEL, onTrough(t, -0.06));
    for (const side of [-0.68, 0.68]) parts.box(0.05, 0.66, 0.12, DARK_STEEL, onTrough(t, 0.25, side));
  }
  // The gate over its lip, hung from a shaft across it, with a lever and its weight to one side.
  parts.box(1.08, 0.5, 0.06, DARK_STEEL, onTrough(0.06, 0.52));
  parts.box(1.76, 0.08, 0.08, STEEL, onTrough(0.12, 0.72));
  for (const side of [-0.68, 0.68]) parts.box(0.06, 0.26, 0.2, DARK_STEEL, onTrough(0.12, 0.66, side));
  parts.beam(onTrough(0.12, 0.72, 0.84), onTrough(0.42, 1.0, 0.84), 0.06, STEEL);
  parts.box(0.12, 0.26, 0.26, YELLOW, onTrough(0.42, 1.0, 0.84));
  // The hole it comes out of, framed in heavy timber.
  parts.box(1.5, 1.2, 0.5, '#1c1a18', { ...at(hole + 0.15, topY + 0.6), ry });
  parts.box(2.3, 0.3, 0.55, OLD_TIMBER, { ...at(hole + 0.02, topY + 1.3), ry });
  for (const side of [-0.92, 0.92]) parts.box(0.26, 1.5, 0.5, OLD_TIMBER, { ...at(hole + 0.06, topY + 0.4, side), ry });
  // A trestle on the ledge behind the rails carries it, and two rods from the rock hold up its lip.
  const [stand, under] = [lip + 1.55, lerp(lipY, topY, 1.55 / (back - lip)) - 0.14];
  const high = under - 0.22 - LEDGE.top;
  parts.box(2, 0.22, 0.24, OLD_TIMBER, { ...at(stand, under - 0.11), ry });
  for (const side of [-0.8, 0.8]) {
    parts.box(0.22, high + 0.08, 0.22, OLD_TIMBER, { ...at(stand, LEDGE.top + high / 2 - 0.02, side), ry });
    parts.beam(at(stand, under - 0.85, side), at(stand, under - 0.2, side * 0.3), 0.12, '#6b5033');
    parts.beam(onTrough(0.05, 0.5, side * 0.88), at(hole + 0.1, topY + 1.25, side * 1.1), 0.045, DARK_STEEL);
  }
}

/** The grotto's crystals: clusters of long six-sided crystals, pale blue and amber, out of its walls. */
function* buildCrystals(parts, rock) {
  const random = createRandom(4821);
  const crystal = new THREE.CylinderGeometry(0.11, 0.14, 1, 6);
  crystal.translate(0, 0.5, 0);
  const point = new THREE.ConeGeometry(0.11, 0.3, 6);
  point.translate(0, 0.15, 0);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  for (let n = 0; n < 30; n++) {
    const angle = GROTTO.angle + (random() - 0.5) * GROTTO.span * 1.7;
    if (hallRadius(angle) < HALL.radius + 1.2) continue;
    const y = F + (random() < 0.4 ? 0.15 : 0.7 + random() * 2.6);
    const color = (random() < 0.55 ? ICE : AMBER).getStyle();
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const r = rock.reach(HALL.x, y, HALL.z, dx, dz, HALL.radius + GROTTO.depth + 3);
    // Rooted a hand's width in the rock.
    const root = new THREE.Vector3(HALL.x + dx * (r + 0.12), y, HALL.z + dz * (r + 0.12));
    for (let k = 0; k < 4; k++) {
      const length = 0.5 + random() * 0.9;
      turn.setFromEuler(new THREE.Euler(0.5 + random() * 0.7, facingIn(angle) + (random() - 0.5) * 1.2, 0, 'YXZ'));
      parts.add(crystal, color, matrix.compose(root, turn, new THREE.Vector3(1, length, 1)));
      const tip = new THREE.Vector3(0, length, 0).applyQuaternion(turn).add(root);
      parts.add(point, color, matrix.compose(tip, turn, new THREE.Vector3(1, 1, 1)));
    }
    if (n % 10 === 9) yield 'crystals';
  }
}

/**
 * The old rails in the floor: in from the yard along the west side of the south bore, round the
 * west of the hall in front of the ledge and out along the north bore; and the train's rails along
 * the ledge, from one gallery to the other.
 */
function* buildRails(parts) {
  const GAUGE = 0.3;
  const lay = (points, y, sleepers = true) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [p, q] = [points[i], points[i + 1]];
      const [dx, dz] = [q.x - p.x, q.z - p.z];
      const length = Math.hypot(dx, dz) || 1;
      const [nx, nz] = [-dz / length, dx / length];
      for (const side of [-1, 1]) {
        parts.beam(
          { x: p.x + nx * GAUGE * side, y: y + 0.035, z: p.z + nz * GAUGE * side },
          { x: q.x + nx * GAUGE * side, y: y + 0.035, z: q.z + nz * GAUGE * side },
          0.07,
          RAIL,
          0.05,
        );
      }
      if (sleepers && i % 1 === 0) {
        parts.box(1.0, 0.03, 0.18, SLEEPER, { x: p.x, y: y + 0.005, z: p.z, ry: Math.atan2(dx, dz) });
      }
    }
  };
  // The old line in the floor.
  const line = [];
  for (let s = boreEnd('south', -2.1) + 0.1; s < boreEnd('in', -2.1) - 0.3; s += 0.8) {
    const p = PATH.offset(s, -2.1);
    line.push({ x: p.x, z: p.z });
  }
  const round = [];
  const [west0, west1] = [boreEnd('in', -2.1), boreEnd('out', -2.1)];
  const enter = PATH.offset(west0, -2.1);
  const leave = PATH.offset(west1, -2.1);
  const curve = [
    [enter.x, enter.z],
    inHall(18, Math.PI / 2 + 0.42),
    inHall(15.6, Math.PI / 2 + 0.95),
    inHall(15, Math.PI),
    inHall(15.6, -Math.PI / 2 - 0.95),
    inHall(18, -Math.PI / 2 - 0.42),
    [leave.x, leave.z],
  ];
  const sweep = new THREE.CatmullRomCurve3(
    curve.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  );
  for (const p of sweep.getSpacedPoints(Math.ceil(sweep.getLength() / 0.8))) round.push({ x: p.x, z: p.z });
  const north = [];
  for (let s = boreEnd('out', -2.1) + 0.3; s < boreEnd('north', -2.1) - 0.1; s += 0.8) {
    const p = PATH.offset(s, -2.1);
    north.push({ x: p.x, z: p.z });
  }
  yield 'geometry';
  lay([...line, ...round, ...north], F + FLOOR);
  yield 'rails';
  // The train's rails along the ledge, from mouth to mouth.
  const { path, outOf, into } = TRAIN_LOOP;
  const ledge = [];
  const span = path.wrap(into - outOf);
  for (let d = -0.6; d <= span + 0.6; d += 0.7) {
    const p = path.at(outOf + d);
    ledge.push({ x: p.x, z: p.z });
  }
  lay(ledge, TRAIN_LOOP.height + 0.01);
}

// --- The train ---------------------------------------------------------------------------------

/** The light the train is painted in: the warm light over the ledge. */
const TRAIN_LIGHT = (() => {
  const [x, z] = inHall(TRAIN_LOOP.rail, Math.PI);
  return mineLight(x, TRAIN_LOOP.height + 1.5, z, new THREE.Color()).clone();
})();

/** A small battery locomotive, facing +Z, standing on y = 0: yellow, with a canopy over its driver's seat. */
function locomotive() {
  const parts = new PartsBuilder({ bevel: 0.04 });
  parts.box(1.0, 0.7, 2.0, YELLOW, { y: 0.55 });
  parts.box(0.9, 0.3, 0.9, '#3d4346', { y: 1.05, z: 0.45 });
  for (const x of [-0.42, 0.42]) parts.box(0.06, 0.8, 0.06, '#3d4346', { x, y: 1.3, z: -0.55 });
  parts.box(1.0, 0.06, 0.9, YELLOW, { y: 1.72, z: -0.45 });
  parts.box(0.5, 0.3, 0.06, '#3d4346', { y: 0.65, z: 1.02 });
  for (const z of [-0.65, 0.65]) {
    for (const x of [-0.42, 0.42])
      parts.add(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10), '#2b2e2f', { x, y: 0.2, z, rz: Math.PI / 2 });
  }
  const glow = new PartsBuilder().box(0.22, 0.14, 0.04, '#ffffff', { y: 0.72, z: 1.06 });
  return { parts, glow };
}

/** An ore wagon, facing +Z, standing on y = 0: a rusty steel tub on four small wheels. */
export function wagon() {
  const parts = new PartsBuilder({ bevel: 0.03 });
  if (addCart(parts, {}, { color: RUST })) return parts;
  parts.box(0.9, 0.1, 1.5, '#3d4346', { y: 0.3 });
  for (const side of [-1, 1]) {
    parts.box(0.06, 0.55, 1.5, RUST, { x: side * 0.47, y: 0.62 });
    parts.box(1.0, 0.55, 0.06, RUST, { y: 0.62, z: side * 0.78 });
  }
  parts.box(0.9, 0.06, 1.5, '#6e3a26', { y: 0.38 });
  for (const z of [-0.5, 0.5]) {
    for (const x of [-0.38, 0.38])
      parts.add(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10), '#2b2e2f', { x, y: 0.17, z, rz: Math.PI / 2 });
  }
  parts.box(0.12, 0.08, 0.3, '#2b2e2f', { y: 0.3, z: 0.9 });
  return parts;
}

/** The heap of ore in a wagon, its foot at y = 0, to be raised as it fills. */
export function heap() {
  const parts = new PartsBuilder();
  if (addOre(parts)) return parts;
  const geometry = new THREE.ConeGeometry(0.62, 0.5, 7);
  geometry.scale(1, 1, 1.45);
  geometry.translate(0, 0.25, 0);
  return parts.add(geometry, '#6c6a66');
}

/**
 * The train: the locomotive and three wagons round the loop (see TRAIN_LOOP), stopping under the
 * chute with each wagon in turn while ore drops into it, and tipping them out out of sight in the
 * rock. Returns its update, given the time since the last.
 */
function buildTrain(group) {
  const { path, chute, into, outOf, height } = TRAIN_LOOP;
  const loco = locomotive();
  const engine = new THREE.Group();
  engine.add(new THREE.Mesh(lightUp(loco.parts.geometry(), 0.25, TRAIN_LIGHT), paintMaterial));
  engine.add(new THREE.Mesh(loco.glow.geometry(), glowMaterial('#ffe7b8')));
  const wagonGeometry = lightUp(wagon().geometry(), 0.25, TRAIN_LIGHT);
  const heapGeometry = lightUp(heap().geometry(), 0.35, TRAIN_LIGHT);
  const wagons = [0, 1, 2].map(() => {
    const body = new THREE.Group();
    body.add(new THREE.Mesh(wagonGeometry, paintMaterial));
    const load = new THREE.Mesh(heapGeometry, paintMaterial);
    load.position.y = ORE_FOOT;
    body.add(load);
    return { body, load, fill: 0 };
  });
  group.add(engine, ...wagons.map(w => w.body));
  // The ore falling from the chute: a few lumps.
  const lump = new THREE.Mesh(
    lightUp(new PartsBuilder().add(new THREE.IcosahedronGeometry(0.11, 0), '#6c6a66').geometry(), 0.3, TRAIN_LIGHT),
    paintMaterial,
  );
  const lumps = Array.from({ length: 6 }, () => lump.clone());
  for (const piece of lumps) {
    piece.visible = false;
    group.add(piece);
  }
  const [cx, cz] = inHall(TRAIN_LOOP.rail, Math.PI);
  // Waiting at the chute's mouth, so the place's bounds stay round the mine.
  for (const piece of lumps) piece.position.set(cx, height + 2.95, cz);
  /** How far apart along the rails the engine and each wagon run. */
  const GAP = 2.15;
  const SPEED = 1.3;
  const state = { s: path.wrap(chute + 3 * GAP + 8), wait: 0, pouring: -1, pour: 0, time: 0 };
  // Out of sight in the rock beyond the far end of either gallery, it is not drawn.
  const shownFrom = outOf - 7.5;
  const shownFor = path.wrap(into - outOf) + 15;
  const place = (object, s) => {
    const p = path.at(s);
    object.position.set(p.x, height, p.z);
    object.rotation.y = Math.atan2(p.dx, p.dz);
    const hidden = path.wrap(s - shownFrom) > shownFor;
    object.visible = !hidden;
    return hidden;
  };
  function update(dt) {
    state.time += dt;
    if (state.pouring >= 0) {
      // Ore drops for a few seconds, the heap in the wagon growing, then the train moves on.
      state.pour += dt;
      const w = wagons[state.pouring];
      w.fill = Math.min(1, state.pour / 3.2);
      lumps.forEach((piece, n) => {
        const t = (state.pour * 1.6 + n / lumps.length) % 1;
        piece.visible = state.pour < 3.2;
        piece.position.set(cx + Math.sin(n * 2.1) * 0.15, height + 2.95 - t * t * 1.9, cz + Math.cos(n * 1.7) * 0.15);
        piece.rotation.set(t * 5, n, t * 3);
      });
      if (state.pour > 4.2) {
        state.pouring = -1;
        for (const piece of lumps) piece.visible = false;
      }
    } else {
      const step = SPEED * dt;
      const before = state.s;
      state.s = path.wrap(state.s + step);
      // Stopping with each empty wagon in turn under the chute.
      for (let n = 0; n < wagons.length; n++) {
        const at = path.wrap(chute + GAP * (n + 1));
        if (wagons[n].fill < 1 && path.wrap(at - before) <= step) {
          state.s = at;
          state.pouring = n;
          state.pour = 0;
          break;
        }
      }
    }
    place(engine, state.s);
    wagons.forEach((w, n) => {
      const s = path.wrap(state.s - GAP * (n + 1));
      const hidden = place(w.body, s);
      // Tipped out, out of sight beyond the galleries.
      if (hidden && path.wrap(s - into) > 20) w.fill = 0;
      w.load.visible = w.fill > 0.02;
      w.load.scale.set(0.6 + 0.4 * w.fill, Math.max(0.02, w.fill), 0.6 + 0.4 * w.fill);
    });
  }
  update(0);
  return { update, getState: () => ({ s: state.s, pouring: state.pouring, fills: wagons.map(w => w.fill) }) };
}

// --- What stops the car ------------------------------------------------------------------------

/**
 * The walls, as a loop of capsules on each side of the way, each piece starting where the last ends:
 * along the bore's wall from the south portal to the hall, round the hall's wall (in front of the
 * ledge, the drill rig and the miners' corner, and into the grotto), along the other bore's wall to
 * the north portal, out along the face there, back along the foot of the shell (see outlineShell)
 * and in along the face of the south portal. Inside each loop is nothing but rock.
 */
function buildWalls(obstacles, outline, galleries) {
  const WALL = 0.3;
  const loop = (points, radius) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [p, q] = [points[i], points[i + 1]];
      obstacles.push({ ax: p[0], az: p[1], bx: q[0], bz: q[1], radius: radius(i) });
    }
  };
  /** A bore's wall on one side (`side` 1 east, -1 west), from its portal to the hall, every couple of metres. */
  const boreWall = (first, last, side) => {
    const u = side * BORE.half;
    const [from, to] = [boreEnd(first, u), boreEnd(last, u, HALL.radius + WALL)];
    const steps = Math.ceil(Math.abs(to - from) / 2.5);
    return Array.from({ length: steps + 1 }, (_, i) => {
      const p = PATH.offset(lerp(from, to, i / steps), u);
      return [p.x, p.z];
    });
  };
  /** Round the hall's wall from one angle to another, the short way round. */
  const round = (from, to) => {
    const sweep = angleDelta(from, to);
    const turns = Math.ceil(Math.abs(sweep) / 0.06);
    return Array.from({ length: turns + 1 }, (_, i) => {
      const angle = from + (sweep * i) / turns;
      const R = hallRadius(angle);
      // In the grotto, the crystals at the foot of its wall stand in from the rock.
      return inHall(R + WALL - smoothstep(R - HALL.radius, 0.5, 2) * 0.8, angle);
    });
  };
  /** A bay round what stands against the wall at `angle`, `half` either side of it and `deep` out from it, going round the way the angle falls. */
  const bay = (angle, half, deep) => {
    const R = hallRadius(angle) + WALL;
    const inner = R - deep - WALL;
    return [
      inHall(R, angle + half / R),
      inHall(inner, angle + half / inner),
      inHall(inner, angle - half / inner),
      inHall(R, angle - half / R),
    ];
  };
  const angleOf = ([x, z]) => Math.atan2(z - HALL.z, x - HALL.x);
  for (const side of [1, -1]) {
    const southWall = boreWall('south', 'in', side);
    const northWall = boreWall('north', 'out', side).reverse();
    const [from, to] = [angleOf(southWall.at(-1)), angleOf(northWall[0])];
    let hall;
    if (side > 0) {
      // East, the angle falling: by the miners' corner, the drill rig at the face and the grotto.
      const rest = bay(REST.angle, 2.9, 1.2);
      const rig = bay(FACE.angle, 1.9, RIG.back + 0.3);
      const [restFrom, restTo] = [angleOf(rest[0]), angleOf(rest[3])];
      const [rigFrom, rigTo] = [angleOf(rig[0]), angleOf(rig[3])];
      // Over the miners' corner too, from one side of its bay to the other, so nothing reckons a car
      // could get up onto its bench or its table.
      loop([rest[0], rest[3]], () => 1);
      hall = [
        ...round(from, restFrom).slice(1, -1),
        ...rest,
        ...round(restTo, rigFrom).slice(1, -1),
        ...rig,
        ...round(rigTo, to).slice(1, -1),
      ];
    } else {
      // West, the angle rising: in front of the ledge, and round its ends.
      const turns = Math.ceil((LEDGE.to - LEDGE.from) / 0.06);
      const ledge = Array.from({ length: turns + 1 }, (_, i) =>
        inHall(LEDGE.front + WALL, lerp(LEDGE.from, LEDGE.to, i / turns)),
      );
      hall = [...round(from, LEDGE.from).slice(1), ...ledge, ...round(LEDGE.to, to).slice(0, -1)];
      // Behind the front of the ledge, all along it, and along the galleries off it, so nothing
      // reckons a car could get up onto them; joined to the front, as they are all one rock.
      const pieces = Math.ceil(turns / 3);
      const back = Array.from({ length: pieces + 1 }, (_, i) => inHall(21, lerp(LEDGE.from, LEDGE.to, i / pieces)));
      loop([ledge[0], ...back, ledge.at(-1)], () => 1.6);
      for (const { rings } of Object.values(galleries)) {
        const [x, , z] = rings.at(-1)[4].point;
        const angle = Math.atan2(z - HALL.z, x - HALL.x);
        const mouth = back.reduce((best, p) =>
          Math.abs(angleDelta(angleOf(p), angle)) < Math.abs(angleDelta(angleOf(best), angle)) ? p : best,
        );
        loop([mouth, [x, z]], () => 1.6);
      }
    }
    // The faces of the portals are thicker, for the timber and the concrete standing out from them;
    // the foot of the shell thicker still, for the rock coming down to the ground beside it.
    const foot = outline[side > 0 ? 'east' : 'west'].map(piece => [...piece].reverse()).reverse();
    const inside = [...southWall, ...hall, ...northWall];
    if (foot.length === 1) {
      const points = [...inside, ...foot[0], southWall[0]];
      loop(points, i => (i === inside.length - 1 || i === points.length - 2 ? 0.8 : i >= inside.length ? 1 : WALL));
    } else {
      const north = [...inside, ...foot[0]];
      loop(north, i => (i === inside.length - 1 ? 0.8 : i >= inside.length ? 1 : WALL));
      for (const piece of foot.slice(1, -1)) loop(piece, () => 1);
      const south = [...foot.at(-1), southWall[0]];
      loop(south, i => (i === south.length - 2 ? 0.8 : 1));
    }
  }
}

// --- The roofs ---------------------------------------------------------------------------------

/**
 * The roofs the camera keeps under: the south bore no higher than the caps of its timber sets, the
 * north bore than its mesh, each from just outside its portal to a little into the hall; and the
 * hall's dome, taken lower and narrower than it is for the roughness of the rock and what hangs on it.
 */
function buildRoofs() {
  const flat = top => u => top - Math.max(0, Math.abs(u) - 2.4);
  const south = roofAlong(PATH, {
    from: MINE_S.south - 1.5,
    to: MINE_S.in + 2,
    half: BORE.half,
    floor: () => F,
    height: flat(BORE.cap),
  });
  const north = roofAlong(PATH, {
    from: MINE_S.out - 2,
    to: MINE_S.north + 1.5,
    half: BORE.half,
    floor: () => F,
    height: flat(BORE.crown - 0.45),
  });
  const hall = {
    x: HALL.x,
    z: HALL.z,
    reach: HALL.radius + GROTTO.depth + 1,
    read(x, z, out) {
      const [dx, dz] = [x - HALL.x, z - HALL.z];
      const angle = Math.atan2(dz, dx);
      const r = Math.hypot(dx, dz);
      const R = hallRadius(angle) - 0.6;
      const inner = R - 1.4;
      const wall = hallWall(angle);
      out.floor = F;
      out.height =
        F + wall - 0.9 + (HALL.height - wall - 1.1) * Math.sqrt(1 - Math.min(1, Math.min(r, R) / inner) ** 2);
      out.outside = Math.max(0, r - R);
      return out;
    },
  };
  return [south, north, hall];
}

/** Builds the mine all at once (see mountainMineSlices). */
export const buildMountainMine = (group, obstacles) => runToEnd(mountainMineSlices(group, obstacles));

/** Builds the mine into `group`, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* mountainMineSlices(group, obstacles) {
  const grid = yield* shellGrid();
  const outline = yield* outlineShell(grid);
  yield 'plan';
  const rings = { south: boreRings('south'), north: boreRings('north') };
  yield 'plan';
  const galleries = { into: galleryRings('into'), outOf: galleryRings('outOf') };
  yield 'plan';
  const shell = yield* shellMesh(grid);
  yield 'shell';
  const faces = new Faces();
  yield* buildBores(faces, rings);
  yield 'bores';
  yield* buildHall(faces, [rings.south.at(-1), rings.north[0], galleries.into.rings[0], galleries.outOf.rings[0]]);
  yield 'hall';
  const frames = new PartsBuilder({ bevel: 0.04 });
  buildGalleries(faces, galleries, frames);
  yield 'galleries';
  const rock = new Rock(faces.positions);
  yield* rock.fill();
  yield 'rock';
  const inside = new THREE.Mesh(yield* faces.geometrySlices(), liningMaterial);
  // It keeps the sun off the floor and off the car.
  inside.castShadow = true;
  yield 'lining';
  const portalParts = new PartsBuilder({ bevel: 0.05 });
  const portalGlow = new PartsBuilder();
  buildPortals(portalParts, portalGlow);
  yield 'portals';
  const portalFaces = buildPortalFaces(grid, rings);
  yield 'portals';
  const fittings = new PartsBuilder({ bevel: 0.03 });
  const thin = new PartsBuilder();
  const glow = new PartsBuilder();
  const crystals = new PartsBuilder();
  yield* buildFittings(fittings, thin, glow, crystals, rings, rock);
  yield 'fittings';
  const crystalMesh = new THREE.Mesh(lightUp(crystals.geometry(), 0.35, new THREE.Color(1.5, 1.5, 1.5)), paintMaterial);
  const painted = [];
  for (const parts of [fittings, thin, frames]) painted.push(yield* paintedMesh(parts));
  group.add(
    shell,
    ...portalFaces,
    inside,
    ...painted,
    crystalMesh,
    new THREE.Mesh(glow.geometry(), glowMaterial('#ffe2b0')),
    portalParts.mesh(),
    new THREE.Mesh(portalGlow.geometry(), glowMaterial('#ffe2b0')),
  );
  const train = buildTrain(group);
  buildWalls(obstacles, outline, galleries);
  return {
    occluders: [shell, inside],
    roofs: buildRoofs(),
    update: dt => train.update(dt),
    getState: train.getState,
  };
}
