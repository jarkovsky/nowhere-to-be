// The ground: triangles over the height field, two to a grid cell. Each grid point has its
// own colour (see groundcolor.js) and a normal worked out from the slope around it, so the
// light and the colours change smoothly across the hills, and a detail texture drawn over it
// in the shader gives it grain up close (see detail.js). It is split into square tiles so
// tiles out of view are skipped, and tiles far from the camera are drawn with one triangle
// for every four or sixteen. A tile's triangles are only made for the detail it is drawn at,
// when it is first drawn at it, and let go of when it changes. So what the ground costs to
// make, to keep and to draw follows how much of it is near the camera rather than how big the
// world is. Neighbouring tiles of different detail don't quite meet, so every tile has a
// narrow skirt hanging down from its edges to hide the gaps.
import * as THREE from 'three';
import { runToEnd } from '../core/slices.js';
import { tileMaterial } from './detail.js';
import { groundBehindHills } from './hills.js';
import { drawnNormal, gridNormal } from './groundcolor.js';
import { SEA, coastAt, winterness } from './layout.js';
import { SIGHT, haze, lostInHaze } from './sight.js';
import { AXIS, GRID, GRID_BANDS, heights, highSnow } from './terrain.js';

/** Most cells along a side of a tile. */
const TILE = 64;
/** Simpler versions use every second or fourth grid line, beyond these distances from the camera. */
const LEVELS = [
  { stride: 1, from: 0 },
  { stride: 2, from: 380 },
  { stride: 4, from: 800 },
];
/** Cells are never made larger than this: the mountains beyond the fence are coarse already. */
const MAX_CELL = 15;
/** How far the camera must go past a switching point before a tile switches, so it doesn't flicker. */
const HYSTERESIS = 10;
/** The tiles' detail is only looked at again once the camera has moved this far. */
const STEP = 4;
/** A camera that has moved this far at once has jumped, and every tile is redrawn for it there and then. */
const JUMP = 60;

/**
 * A grid of ground to draw: where its lines run each way, `xs` and `zs`, how many `columns` it has,
 * its `heights`, and which way it faces at a point, `normal(ix, iz, out)`. This is the world's own;
 * each far land has one like it (see farfields.js).
 */
const WORLD = { xs: AXIS, zs: AXIS, columns: GRID, heights, normal: drawnNormal, slope: gridNormal };
const heightOn = (grid, ix, iz) => grid.heights[iz * grid.columns + ix];

/**
 * The corners of triangle `t` (0 or 1) of the cell at (ix, iz) that is `stride` grid lines
 * across, as grid indices [x0, z0, x1, z1, x2, z2]. Cells are split along the same diagonal
 * as in terrainHeight(), so the car follows every facet.
 */
function corners(ix, iz, stride, t) {
  const [x1, z1] = [ix + stride, iz + stride];
  return t === 0 ? [ix, iz, ix, z1, x1, iz] : [x1, iz, ix, z1, x1, z1];
}

/**
 * Splits the cells along one axis into tile spans, each within a run of equal-sized cells and
 * within one band of the grid, so every span starts and ends on a multiple of four grid lines.
 */
function tileSpans(lines, bands = []) {
  const runs = [];
  const starts = new Set(bands.map(band => band.start));
  for (let i = 0; i + 1 < lines.length; i++) {
    const size = lines[i + 1] - lines[i];
    const run = runs.at(-1);
    if (run && Math.abs(run.size - size) < 1e-6 && !starts.has(i)) run.end = i + 1;
    else runs.push({ start: i, end: i + 1, size });
  }
  return runs.flatMap(({ start, end, size }) => {
    const pieces = Math.ceil((end - start) / TILE);
    return Array.from({ length: pieces }, (_, k) => ({
      from: start + Math.round(((end - start) * k) / pieces),
      to: start + Math.round(((end - start) * (k + 1)) / pieces),
      size,
    }));
  });
}

/**
 * How far a coarser version of an edge strays from the full one: how deep a skirt must hang
 * to close the gap between neighbours drawn at different levels. `at(i)` is the height at
 * grid line `i` along the edge.
 */
function skirtDepth(from, to, at) {
  let depth = 0;
  for (const { stride } of LEVELS.slice(1)) {
    if ((to - from) % stride) continue;
    for (let i = from; i < to; i += stride) {
      for (let k = 1; k < stride; k++) {
        const straight = at(i) + ((at(i + stride) - at(i)) * k) / stride;
        depth = Math.max(depth, Math.abs(at(i + k) - straight));
      }
    }
  }
  return depth + 0.3;
}

/** Lets go of an attribute's array once it is on the graphics card. Out here, it holds on to nothing else. */
function release() {
  this.array = null;
}

/** One version of a tile of `grid`, with its cells `stride` grid lines across, and its skirts. */
function tileGeometry(grid, xs, zs, stride, shades, depths) {
  const columns = (xs.to - xs.from) / stride;
  const rows = (zs.to - zs.from) / stride;
  const vertices = (columns + 1) * (rows + 1) + 2 * (columns + 1) + 2 * (rows + 1);
  const positions = new Float32Array(vertices * 3);
  const normals = new Int8Array(vertices * 3);
  // Colours as bytes take a quarter of the memory of floats.
  const colors = new Uint8Array(vertices * 4);
  // How the ground lies there (see LIE_PARS in detail.js).
  const lies = new Uint8Array(vertices * 4);
  const indices = new (vertices > 65535 ? Uint32Array : Uint16Array)(columns * rows * 6 + 2 * (columns + rows) * 6);
  let n = 0;
  let v = 0;
  /** Adds a vertex at grid point (ix, iz), lowered by `drop`, shaded like the point. */
  const vertex = (ix, iz, drop = 0) => {
    const i = iz * grid.columns + ix;
    positions[v * 3] = grid.xs[ix];
    positions[v * 3 + 1] = heightOn(grid, ix, iz) - drop;
    positions[v * 3 + 2] = grid.zs[iz];
    grid.normal(ix, iz, normal);
    normals[v * 3] = Math.round(normal.x * 127);
    normals[v * 3 + 1] = Math.round(normal.y * 127);
    normals[v * 3 + 2] = Math.round(normal.z * 127);
    for (let k = 0; k < 4; k++) colors[v * 4 + k] = shades[i * 4 + k];
    const [x, y, z] = [grid.xs[ix], heightOn(grid, ix, iz), grid.zs[iz]];
    const winter = winterness(x, z);
    lies[v * 4] = Math.round((grid.slope ?? grid.normal)(ix, iz, normal).y * 255);
    lies[v * 4 + 1] = Math.round(Math.max(winter, highSnow(x, z, y)) * 255);
    lies[v * 4 + 2] = Math.round(winter * 255);
    lies[v * 4 + 3] = Math.round((1 - (grid.ownRock?.(ix, iz) ?? 0)) * 255);
    return v++;
  };

  for (let iz = zs.from; iz <= zs.to; iz += stride) {
    for (let ix = xs.from; ix <= xs.to; ix += stride) vertex(ix, iz);
  }
  const at = (ix, iz) => ((iz - zs.from) / stride) * (columns + 1) + (ix - xs.from) / stride;
  for (let iz = zs.from; iz < zs.to; iz += stride) {
    for (let ix = xs.from; ix < xs.to; ix += stride) {
      for (let t = 0; t < 2; t++) {
        const c = corners(ix, iz, stride, t);
        indices[n++] = at(c[0], c[1]);
        indices[n++] = at(c[2], c[3]);
        indices[n++] = at(c[4], c[5]);
      }
    }
  }

  // Each skirt hangs from one side of the tile and faces out of it.
  const skirt = (points, depth, inward) => {
    const bottoms = points.map(([ix, iz]) => vertex(ix, iz, depth));
    for (let k = 0; k + 1 < points.length; k++) {
      const [a, b] = [at(...points[k]), at(...points[k + 1])];
      const [p, q] = [points[k], points[k + 1]];
      const [ux, uz] = [grid.xs[q[0]] - grid.xs[p[0]], grid.zs[q[1]] - grid.zs[p[1]]];
      const quad = [a, b, bottoms[k + 1], bottoms[k]];
      const order = ux * inward[1] - uz * inward[0] > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const k of order) indices[n++] = quad[k];
    }
  };
  const along = (count, point) => Array.from({ length: count + 1 }, (_, k) => point(k * stride));
  skirt(
    along(columns, d => [xs.from + d, zs.from]),
    depths.north,
    [0, 1],
  );
  skirt(
    along(columns, d => [xs.from + d, zs.to]),
    depths.south,
    [0, -1],
  );
  skirt(
    along(rows, d => [xs.from, zs.from + d]),
    depths.west,
    [1, 0],
  );
  skirt(
    along(rows, d => [xs.to, zs.from + d]),
    depths.east,
    [-1, 0],
  );

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4, true));
  geometry.setAttribute('lie', new THREE.BufferAttribute(lies, 4, true));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  // The arrays are large and aren't needed again once they are on the graphics card.
  for (const attribute of [...Object.values(geometry.attributes), geometry.index]) attribute.onUpload(release);
  return geometry;
}

const normal = new THREE.Vector3();

/** Where the grid's last band begins on the east: out from there to the edge of the world is the sea off the harbour. */
const EAST_EDGE = GRID_BANDS.at(-1).from;

/**
 * True for a tile out at the east edge of the world that lies wholly under the sea, east of where
 * its sheet begins (see buildSea in landmarks/harbour.js): the sea hides it from everywhere, so it
 * is never shown.
 */
function drowned(xs, zs) {
  if (AXIS[xs.from] < EAST_EDGE) return false;
  for (let iz = zs.from; iz <= zs.to; iz++) {
    if (AXIS[xs.from] < coastAt(AXIS[iz]) - 30) return false;
    for (let ix = xs.from; ix <= xs.to; ix++) if (heightOn(WORLD, ix, iz) > SEA.level - 0.5) return false;
  }
  return true;
}

/** Every tile of `grid`: where it lies, how deep its skirts hang and the levels of detail it can be drawn at. */
function layTiles(grid) {
  const height = (ix, iz) => heightOn(grid, ix, iz);
  const bands = grid === WORLD ? GRID_BANDS : [];
  const tiles = [];
  for (const zs of tileSpans(grid.zs, bands)) {
    for (const xs of tileSpans(grid.xs, bands)) {
      const depths = {
        north: skirtDepth(xs.from, xs.to, i => height(i, zs.from)),
        south: skirtDepth(xs.from, xs.to, i => height(i, zs.to)),
        west: skirtDepth(zs.from, zs.to, i => height(xs.from, i)),
        east: skirtDepth(zs.from, zs.to, i => height(xs.to, i)),
      };
      const cell = Math.max(xs.size, zs.size);
      const fits = stride => [xs.from, xs.to, zs.from, zs.to].every(i => i % stride === 0) && cell * stride <= MAX_CELL;
      const levels = LEVELS.filter(({ stride }) => stride === 1 || fits(stride));
      // `level` is the detail a tile should have, and `drawn` the one its triangles are made for.
      const [x0, x1, z0, z1] = [grid.xs[xs.from], grid.xs[xs.to], grid.zs[zs.from], grid.zs[zs.to]];
      tiles.push({
        xs,
        zs,
        depths,
        levels,
        level: 0,
        drawn: -1,
        x0,
        x1,
        z0,
        z1,
        drowned: grid === WORLD && drowned(xs, zs),
      });
    }
  }
  return tiles;
}

/** How far a sheet of ground hangs down from its sides, which stand well clear of any other ground. */
const HEM = 60;

/** One mesh of all of `grid`, with `colors` as createGround takes them, for ground that is only ever seen from afar. */
export function groundSheet(grid, colors) {
  const [xs, zs] = [grid.xs, grid.zs].map(lines => ({ from: 0, to: lines.length - 1 }));
  const mesh = new THREE.Mesh(
    tileGeometry(grid, xs, zs, 1, colors, { north: HEM, south: HEM, west: HEM, east: HEM }),
    tileMaterial(),
  );
  mesh.receiveShadow = true;
  return mesh;
}

function colorTexture(colors) {
  const texture = new THREE.DataTexture(colors, GRID, GRID, THREE.RGBAFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the ground from `colors`, the colour of every grid point as RGBA bytes (see gridColors
 * in groundcolor.js). Every tile starts at its plainest, until update() is told where the camera is.
 * It is the world's, or that of the far land whose `grid` is given, which can be let go of again
 * (see shapes).
 */
export const createGround = (colors, grid = WORLD) => runToEnd(groundSlices(colors, grid));

/** The same, a few tiles at a time (see core/slices.js). */
export function* groundSlices(colors, grid = WORLD) {
  const group = new THREE.Group();
  group.name = 'ground';
  const material = tileMaterial();
  const tiles = layTiles(grid);
  /** Draws a tile at one of its levels of detail, making its triangles and letting go of the ones it had. */
  const draw = (tile, level) => {
    const geometry = tileGeometry(grid, tile.xs, tile.zs, tile.levels[level].stride, colors, tile.depths);
    geometry.computeBoundingSphere();
    if (tile.mesh) {
      tile.mesh.geometry.dispose();
      tile.mesh.geometry = geometry;
    } else {
      tile.mesh = new THREE.Mesh(geometry, material);
      tile.mesh.receiveShadow = true;
      tile.mesh.userData.drowned = tile.drowned;
      // It never moves (see freeze in build.js).
      tile.mesh.matrixAutoUpdate = false;
      group.add(tile.mesh);
    }
    tile.drawn = level;
  };
  yield 'ground';
  for (const [k, tile] of tiles.entries()) {
    draw(tile, tile.levels.length - 1);
    yield 'ground';
    if (k % 4 === 3) yield 'ground';
  }
  // The colours are kept, for the grass to take on (see grass.js).
  const texture = grid === WORLD ? colorTexture(colors) : null;
  const last = { x: Infinity, z: Infinity };
  const seen = tile =>
    tile.inSight &&
    !lostInHaze(tile.mesh.geometry.boundingSphere) &&
    !groundBehindHills(tile.x0, tile.z0, tile.x1, tile.z1);
  // Whether any tile is still waiting to be drawn at the detail it should have.
  let waiting = false;

  return {
    group,
    /** The colour of every grid point, with how grassy it is in the alpha, as a texture and as bytes. */
    colors,
    texture,
    /** Every tile's triangles as they are now, to be let go of with a land. */
    shapes: () => tiles.map(tile => tile.mesh.geometry),
    /**
     * Picks each tile's level of detail for a camera at `eye`. As the camera moves along, the
     * tiles that change are redrawn one a frame, so no one frame makes them all.
     */
    update(eye) {
      // The haze and the way the camera looks change as it goes, and with them which tiles are lost in
      // the haze (see lostInHaze in sight.js) or behind the hills: those are left out of the picture too.
      if (haze.fresh) for (const tile of tiles) tile.mesh.visible = seen(tile);
      const moved = Math.max(Math.abs(eye.x - last.x), Math.abs(eye.z - last.z));
      if (moved < STEP && !waiting) return;
      if (moved >= STEP) Object.assign(last, { x: eye.x, z: eye.z });
      let room = moved > JUMP ? Infinity : 1;
      waiting = false;
      for (const tile of tiles) {
        const distance = Math.hypot(
          Math.max(0, tile.x0 - eye.x, eye.x - tile.x1),
          Math.max(0, tile.z0 - eye.z, eye.z - tile.z1),
        );
        let level = 0;
        for (let i = 1; i < tile.levels.length; i++) {
          if (distance > tile.levels[i].from + (i > tile.level ? HYSTERESIS : -HYSTERESIS)) level = i;
        }
        tile.level = level;
        // Too far off to be seen at all, or under the sea out at the edge, it is left out of the picture.
        tile.inSight = distance < SIGHT && !tile.drowned;
        if (level !== tile.drawn) {
          if (room-- > 0) draw(tile, level);
          else waiting = true;
        }
        tile.mesh.visible = seen(tile);
      }
    },
  };
}
