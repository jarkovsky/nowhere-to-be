// The grass along the road to a far land, and over the land itself where it is grassland: the same
// blades as the meadows' (see grass.js), on a grid that is the last of the world's own ground before
// the border and the land's beyond it, joined along the line they share, so that the grass runs on
// across the border as the ground does. It is made when the land is, and let go of with it.
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/math.js';
import { farField } from './farfields.js';
import { grassSlices, gridRuns } from './grass.js';
import { groundColors } from './groundcolor.js';
import { AXIS, GRID } from './heightfield.js';
import { BORDER } from './landsite.js';
import { insideNearFence } from './layout.js';
import { PASSES } from './passes.js';
import { heights } from './terrain.js';

/** How far either side of the road through a pass the grass grows, and the side of the squares that is looked at in. */
const [REACH, SQUARE] = [92, 2];

/** The world's grid from where the pass begins to the border, and the land's from there on, as one: `{ columns, rows, bandsX, bandsZ, heights, colors }`. */
function* joinedGrid(pass, landColors) {
  const { land, leaves, road } = pass;
  const field = farField(land);
  const world = groundColors();
  const sideways = land.side === 'west';
  const south = land.side === 'south';
  // How far short of the border the pass begins, in the world's own lines.
  const deep = Math.max(...road.samples.filter(p => p.s > leaves - 40).map(p => -land.beyond(p.x, p.z))) + 30;
  const near = [...AXIS.keys()].filter(i =>
    south ? AXIS[i] < BORDER && AXIS[i] > BORDER - deep : AXIS[i] > -BORDER && AXIS[i] < deep - BORDER,
  );
  const [alongLines, outLines] = sideways ? [field.zs, field.xs] : [field.xs, field.zs];
  const first = [...AXIS.keys()].find(i => Math.abs(AXIS[i] - alongLines[0]) < 1e-6);
  const own = Array.from(outLines);
  const lines = south ? [...near.map(i => AXIS[i]), ...own] : [...own, ...near.map(i => AXIS[i])];
  const [wide, long] = [alongLines.length, lines.length];
  const [columns, rows] = sideways ? [long, wide] : [wide, long];
  const joined = { heights: new Float32Array(wide * long), colors: new Uint8Array(wide * long * 4) };
  const before = south ? near.length : 0;
  yield 'grass';
  for (let j = 0; j < long; j++) {
    const theirs = j - before;
    const ours = south ? near[j] : near[j - own.length];
    const isOurs = south ? j < before : j >= own.length;
    if (j % 24 === 23) yield 'grass';
    for (let i = 0; i < wide; i++) {
      const at = sideways ? i * columns + j : j * columns + i;
      const [from, tones, k] = isOurs
        ? [heights, world, sideways ? (first + i) * GRID + ours : ours * GRID + first + i]
        : [field.heights, landColors, sideways ? i * field.columns + theirs : theirs * field.columns + i];
      joined.heights[at] = from[k];
      for (let c = 0; c < 4; c++) joined.colors[at * 4 + c] = tones[k * 4 + c];
    }
  }
  const runs = [gridRuns(lines), gridRuns(alongLines)];
  const [bandsX, bandsZ] = sideways ? runs : runs.toReversed();
  return { columns, rows, bandsX, bandsZ, ...joined };
}

/** A square of ground with a mask of `size` texels a side over it, all of it bare to begin with, and the means to say where it isn't. */
function maskOver({ x0, z0, size: metres }, texels) {
  const bytes = new Uint8Array(texels * texels).fill(255);
  const scale = texels / metres;
  const index = (value, start) => clamp(Math.floor((value - start) * scale), 0, texels - 1);
  return {
    bytes,
    /** Lets grass grow in the square of `side` metres with its corner at (x, z). */
    sow(x, z, side) {
      const [a, b] = [index(x, x0), index(x + side - 1e-3, x0)];
      for (let j = index(z, z0); j <= index(z + side - 1e-3, z0); j++)
        bytes.fill(0, j * texels + a, j * texels + b + 1);
    },
    /** Clears the grass within `half` metres of (x, z), easing off over `soft` more, or thins it by `value`. */
    clear(x, z, half, soft, value = 1) {
      const reach = half + soft;
      for (let j = index(z - reach, z0); j <= index(z + reach, z0); j++) {
        for (let i = index(x - reach, x0); i <= index(x + reach, x0); i++) {
          const from = Math.hypot(x0 + (i + 0.5) / scale - x, z0 + (j + 0.5) / scale - z);
          const at = j * texels + i;
          bytes[at] = Math.max(bytes[at], 255 * value * (1 - smoothstep(from, half, reach)));
        }
      }
    },
  };
}

/**
 * The grass of a far land's pass, and of the whole land if it is `meadow`, less `clearings`
 * ({ x, z, r }), where it is short. `landColors` are the colours of its ground (see colors in
 * farfields.js). It is made a slice at a time, and given back as createGrass does (see grass.js), with `drop()` to let go of its textures.
 */
export function* landGrass(land, landColors, { meadow = false, clearings = [] } = {}) {
  const pass = PASSES.find(one => one.land === land);
  const { road, leaves, entry } = pass;
  const spots = road.samples.filter(p => p.s > leaves - 30 && p.s < entry + 30);
  const [xs, zs] = [spots.map(p => p.x), spots.map(p => p.z)];
  const { x, z, half } = land;
  const [w, e] = meadow ? [x - half.x, x + half.x] : [Infinity, -Infinity];
  const [n, s] = meadow ? [z - half.z, z + half.z] : [Infinity, -Infinity];
  const [x0, x1] = [Math.min(w, ...xs.map(v => v - REACH)), Math.max(e, ...xs.map(v => v + REACH))];
  const [z0, z1] = [Math.min(n, ...zs.map(v => v - REACH)), Math.max(s, ...zs.map(v => v + REACH))];
  const size = Math.ceil(Math.max(x1 - x0, z1 - z0) / 8) * 8;
  const area = { x0: Math.floor((x0 + x1 - size) / 2), z0: Math.floor((z0 + z1 - size) / 2), size };
  const texels = meadow ? 1536 : 1024;
  const mask = maskOver(area, texels);
  for (let px = area.x0; px < area.x0 + size; px += SQUARE) {
    if ((px - area.x0) % (SQUARE * 4) === 0) yield 'grass';
    for (let pz = area.z0; pz < area.z0 + size; pz += SQUARE) {
      const [mx, mz] = [px + SQUARE / 2, pz + SQUARE / 2];
      const within = land.outside(mx, mz) < 0;
      if (within && !meadow) continue;
      if (!within) {
        const from = pass.box;
        if (mx < from[0] || mx > from[1] || mz < from[2] || mz > from[3]) continue;
        // Up to the fence of the land it leaves, whose own grass begins there.
        if (road.nearest(mx, mz).distance > REACH || insideNearFence(mx, mz)) continue;
      }
      mask.sow(px, pz, SQUARE);
    }
  }
  for (const way of land.ways) {
    const track = way.kind === 'track';
    let marked = 0;
    for (let along = 0; along <= way.path.length; along += 0.7) {
      if (marked++ % 120 === 0) yield 'grass';
      const p = way.path.at(along);
      // Short between the ruts of a track, and none on them or on a road.
      if (track) {
        for (const side of [-0.85, 0.85]) {
          const rut = way.path.offset(along, side);
          mask.clear(rut.x, rut.z, 0.5, 0.6);
        }
        mask.clear(p.x, p.z, 0.5, 0.4, 0.6);
      } else mask.clear(p.x, p.z, way.half - 0.1, 0.9);
    }
  }
  for (const { x: cx, z: cz, r } of clearings) mask.clear(cx, cz, r * 0.6, r * 0.4, 0.72);
  yield 'grass';
  const clear = new THREE.DataTexture(mask.bytes, texels, texels, THREE.RedFormat);
  const { colors, ...grid } = yield* joinedGrid(pass, landColors);
  yield 'grass';
  const ground = new THREE.DataTexture(colors, grid.columns, grid.rows, THREE.RGBAFormat);
  for (const texture of [clear, ground]) {
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
  }
  const grass = yield* grassSlices({ ground, colors, clear, clearBytes: mask.bytes, area, grid });
  return {
    ...grass,
    /** The textures it is drawn with, to be let go of with the land. */
    textures: [clear, ground, grass.heightMap],
  };
}
