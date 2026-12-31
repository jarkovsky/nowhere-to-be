// The far lands' ground: a grid of heights and colours for each, of its own, that joins the rest of
// the world's grid along the border. Along the border it has the very lines the world's grid has
// there, and its first row is the world's last one, so the two meet with no step or seam. In a page it
// comes with the land's pack, as it was worked out ahead of time (see landpacks.js), and goes again with
// it; until then the few heights anything asks for there are worked out one at a time. In Node all of a
// land's are worked out when something first asks. So a visit that stays away from a land pays nothing.
import * as THREE from 'three';
import { runToEnd } from '../core/slices.js';
import { fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { FAR_LANDS, farLandAt, pastBorder } from './farlands.js';
import { AXIS, GRID, gridCoordinate } from './heightfield.js';
import { BORDER } from './landsite.js';
import { passAt, passGround } from './passes.js';

/* global __LAND_PACKS__ */

/** Whether the lands' ground comes in packs, as in a page, rather than being worked out here. */
const PACKED = typeof __LAND_PACKS__ !== 'undefined';

/** The size of a land's cells going out from the border: over the mountains it backs onto, inside its fence and under the mountains beyond, in metres. */
const CELLS = { pass: 9, land: 4.5, beyond: 15 };
/** The mountains at the border run on out into the land for this far before its own ground is all there is. */
const BLEND = 330;

/** The grid lines going out from the border as distances from it, the number in each run a multiple of four. */
function linesOut(land) {
  const { box, half, side } = land;
  const deep = side === 'west' ? -BORDER - box.x0 : side === 'south' ? box.z1 - BORDER : -BORDER - box.z0;
  const middle = side === 'west' ? -BORDER - land.x : Math.abs(land.z) - BORDER;
  const reach = side === 'west' ? half.x : half.z;
  const lines = [0];
  const run = (to, cell) => {
    const from = lines.at(-1);
    const count = Math.max(4, Math.round((to - from) / cell / 4) * 4);
    for (let k = 1; k <= count; k++) lines.push(from + ((to - from) * k) / count);
  };
  run(middle - reach - 10, CELLS.pass);
  run(middle + reach + (land.fine ?? 10), CELLS.land);
  run(deep, CELLS.beyond);
  return lines;
}

/** Finds the cell a value lies in along an axis of a few evenly spaced runs: the line before it, and how far on to the next. */
function finder(lines) {
  const runs = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    const size = lines[i + 1] - lines[i];
    const run = runs.at(-1);
    if (run && Math.abs(run.size - size) < 1e-6) run.to = lines[i + 1];
    else runs.push({ from: lines[i], to: lines[i + 1], start: i, size });
  }
  const last = lines.length - 1.000001;
  return value => {
    let run = runs[0];
    for (let k = 1; k < runs.length && value > run.to; k++) run = runs[k];
    return Math.max(0, Math.min(last, run.start + (value - run.from) / run.size));
  };
}

/**
 * The lines of a land's grid each way, and the first of the world's own that run on along it: nothing that takes any
 * working out.
 */
function gridOf(land) {
  const { box, side } = land;
  const sideways = side === 'west';
  // Along the border, the world's own lines, whole tiles of them (see ground.js).
  const [a, b] = sideways ? [box.z0, box.z1] : [box.x0, box.x1];
  const first = Math.ceil(gridCoordinate(a) / 4) * 4;
  const last = Math.floor(gridCoordinate(b) / 4) * 4;
  const along = AXIS.slice(first, last + 1);
  const out = linesOut(land);
  const across = Float64Array.from(side === 'south' ? out.map(d => BORDER + d) : out.map(d => -BORDER - d).reverse());
  const [xs, zs] = sideways ? [across, along] : [along, across];
  // The land's box is where its grid really ends.
  Object.assign(box, { x0: xs[0], x1: xs.at(-1), z0: zs[0], z1: zs.at(-1) });
  return { xs, zs, first, every: 1 };
}

/** A grid of those `lines`: `every` line of it along the border is so many of the world's on, from the `first`. */
function onLines({ side }, { xs, zs, first, every }) {
  /** The world's grid point on the border that the grid's point (ix, iz) lies straight out from. */
  const edge = (ix, iz) =>
    side === 'south'
      ? (GRID - 1) * GRID + first + ix * every
      : side === 'north'
        ? first + ix * every
        : (first + iz * every) * GRID;
  return { xs, zs, columns: xs.length, rows: zs.length, atX: finder(xs), atZ: finder(zs), edge };
}

/**
 * The far lands' fields, given `world`, the heights of the rest of the world's grid. Each field has
 * `heights`, and its colours once they are asked for, one to a grid point.
 */
export class FarField {
  constructor(land, world, lines = gridOf(land)) {
    this.land = land;
    Object.assign(this, onLines(land, lines));
    this.world = world;
    /** Whether its ground is to come in a pack. */
    this.packed = PACKED;
    this.made = null;
    this.shades = null;
    /** The heights asked for before its pack is here, NaN where none was. */
    this.early = null;
  }

  /** Takes its ground as it was worked out ahead of time: `heights` and `colors`. Throws if it is not this land's. */
  take({ heights, colors }) {
    const points = this.columns * this.rows;
    if (heights?.length !== points || colors?.length !== points * 4)
      throw new Error(`Not the ground of the ${this.land.id}`);
    this.made = heights;
    this.shades = colors;
    this.early = null;
  }

  /** How much of the rock at the grid point (ix, iz) has the colour its land gives it, for as it is (see LIE_PARS in detail.js). */
  ownRock(ix, iz) {
    return this.land.stone ? smoothstep(this.land.beyond(this.xs[ix], this.zs[iz]), 0, 130) : 0;
  }

  /** Its ground as ground.js takes a grid. */
  grid() {
    return {
      ...this,
      heights: this.heights,
      normal: (ix, iz, out) => this.normal(ix, iz, out),
      ownRock: (ix, iz) => this.ownRock(ix, iz),
    };
  }

  /** Lets go of its ground until it is given again. */
  letGo() {
    this.made = null;
    this.shades = null;
    this.early = null;
  }

  get heights() {
    if (!this.made) runToEnd(this.laySlices());
    return this.made;
  }

  /** Works out how high every point lies, a row at a time. */
  *laySlices() {
    const { columns, rows } = this;
    const heights = new Float32Array(columns * rows);
    for (let iz = 0; iz < rows; iz++) {
      for (let ix = 0; ix < columns; ix++) heights[iz * columns + ix] = this.lie(ix, iz);
      yield 'laid';
    }
    this.made = heights;
  }

  /** How high the grid point (ix, iz) lies: the land's own ground, the mountains at the border running on into it, and its ways cut into it. */
  lie(ix, iz) {
    const { land, world } = this;
    const [x, z] = [this.xs[ix], this.zs[iz]];
    const edge = world[this.edge(ix, iz)];
    const away = land.beyond(x, z);
    if (away <= 0) return edge;
    // Crags on the way down, so the mountains don't come down in one smooth sheet.
    const crags = (fractalNoise(x / 58, z / 58, 2, 4051) - 0.5) * 46 * smoothstep(away, 0, 40);
    const own = land.lie(x, z);
    const down = 1 - smoothstep(away, 0, BLEND);
    return land.laid(x, z, own + Math.max(0, edge - own + crags * Math.min(1, (edge - own) / 120)) * down);
  }

  /** The height of grid point `i`, worked out by itself the first time: the map, painted on the page, asks for each many times. */
  one(i) {
    this.early ??= new Float32Array(this.columns * this.rows).fill(NaN);
    if (Number.isNaN(this.early[i])) this.early[i] = this.lie(i % this.columns, Math.floor(i / this.columns));
    return this.early[i];
  }

  /**
   * How high the ground is at a point: the cells are split as the world's are (see heightSampler). While
   * its pack isn't here only the corners round the point are worked out, to the same heights: something
   * that asks from far off, or too soon, must not have the whole land laid in the middle of a frame.
   */
  height(x, z) {
    const { columns } = this;
    const heights = this.packed ? this.made : this.heights;
    const gx = this.atX(x);
    const gz = this.atZ(z);
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const [u, v] = [gx - ix, gz - iz];
    const i = iz * columns + ix;
    const a = heights ? heights[i] : this.one(i);
    const b = heights ? heights[i + 1] : this.one(i + 1);
    const c = heights ? heights[i + columns] : this.one(i + columns);
    const d = heights ? heights[i + columns + 1] : this.one(i + columns + 1);
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  /** Which way the ground faces at a grid point, into `out`. Along the border it is the world's own side of it that counts. */
  normal(ix, iz, out) {
    const { heights, columns, rows, xs, zs, land, world } = this;
    const [x0, x1] = [Math.max(0, ix - 1), Math.min(columns - 1, ix + 1)];
    const [z0, z1] = [Math.max(0, iz - 1), Math.min(rows - 1, iz + 1)];
    let dx = (heights[iz * columns + x1] - heights[iz * columns + x0]) / (xs[x1] - xs[x0]);
    let dz = (heights[z1 * columns + ix] - heights[z0 * columns + ix]) / (zs[z1] - zs[z0]);
    if (land.beyond(xs[ix], zs[iz]) <= 0) {
      const edge = this.edge(ix, iz);
      if (land.side === 'south') dz = (world[edge] - world[edge - GRID]) / (AXIS[GRID - 1] - AXIS[GRID - 2]);
      else if (land.side === 'north') dz = (world[edge + GRID] - world[edge]) / (AXIS[1] - AXIS[0]);
      else dx = (world[edge + 1] - world[edge]) / (AXIS[1] - AXIS[0]);
    }
    return out.set(-dx, 1, -dz).normalize();
  }

  /**
   * The colour of every grid point, as the world's are kept: RGBA bytes with how grassy it is in the
   * alpha. `world()` gives the rest of the world's (see groundColors), which it starts from at the
   * border, and `snowAt(x, z, h)` how snowy the ground is.
   */
  colors(world, snowAt) {
    if (!this.shades) runToEnd(this.shadeSlices(world(), snowAt));
    return this.shades;
  }

  /**
   * The colour of the ground at a point of it, into `out`, from its `colors`: between the grid points
   * just as its triangles are drawn (see height). Returns how grassy the ground is there, from 0 to 1.
   */
  colorAt(colors, x, z, out) {
    const [gx, gz] = [this.atX(x), this.atZ(z)];
    const [ix, iz] = [Math.floor(gx), Math.floor(gz)];
    const [u, v] = [gx - ix, gz - iz];
    const i = iz * this.columns + ix;
    const lower = u + v <= 1;
    const corner = (lower ? i : i + this.columns + 1) * 4;
    const [east, south] = [(i + 1) * 4, (i + this.columns) * 4];
    const [a, b] = lower ? [u, v] : [1 - v, 1 - u];
    const at = k => (colors[corner + k] * (1 - a - b) + colors[east + k] * a + colors[south + k] * b) / 255;
    out.setRGB(at(0), at(1), at(2));
    return at(3);
  }

  /** Works out the colour of every point, a row at a time. */
  *shadeSlices(world, snowAt) {
    const { land, xs, zs, columns, rows, heights } = this;
    const colors = new Uint8Array(columns * rows * 4);
    const normal = new THREE.Vector3();
    const tone = new THREE.Color();
    const stone = new THREE.Color();
    for (let iz = 0; iz < rows; iz++) {
      for (let ix = 0; ix < columns; ix++) {
        const [x, z] = [xs[ix], zs[iz]];
        const i = iz * columns + ix;
        const h = heights[i];
        const up = this.normal(ix, iz, normal).y;
        let grass = land.color(x, z, h, up, tone);
        // Bare rock where it is steep and high up, and snow above that.
        if (land.stone) land.stone(x, z, h, stone);
        else stone.copy(land.rock ?? ROCK).lerp(ALPINE, valueNoise(x / 9, z / 11, 4057));
        const steep = smoothstep(up, 0.86, 0.68);
        const high = smoothstep(h, land.level + 55, land.level + 90) * 0.7;
        tone.lerp(stone, Math.max(steep * 0.9, high));
        grass *= (1 - steep) * (1 - high);
        // In a cold land it lies on all but the steepest of it, as there is too little of a grid here to draw ribs of rock with.
        const lies = land.snowy ? smoothstep(up, 0.4, 0.62) : smoothstep(up, 0.52, 0.76);
        const snow = snowAt(x, z, h) * lies;
        tone.lerp(SNOW, snow);
        grass *= 1 - snow;
        const way = land.wayAt(x, z, 1);
        if (way) grass = 0;
        tone.multiplyScalar(0.97 + valueNoise(x / 1.7, z / 1.7, 4073) * 0.06);
        // The colours at the border fade out over the mountains behind it.
        const own = smoothstep(land.beyond(x, z), 0, 130);
        const edge = this.edge(ix, iz) * 4;
        const mixed = [tone.r, tone.g, tone.b, grass].map((value, k) =>
          lerp(world[edge + k] / 255, Math.max(0, Math.min(1, value)), own),
        );
        // And the pass its road comes through has a colour of its own over both.
        const pass = passAt(x, z);
        if (pass) {
          tone.fromArray(mixed);
          mixed[3] = passGround(pass, x, z, up, snowAt(x, z, h), tone, mixed[3]);
          if (way) mixed[3] = 0;
          tone.toArray(mixed);
        }
        mixed.forEach((value, k) => {
          colors[i * 4 + k] = Math.round(value * 255);
        });
      }
      yield 'shaded';
    }
    this.shades = colors;
  }
}

const ROCK = new THREE.Color('#8f9097');
const ALPINE = new THREE.Color('#a4a1a0');
const SNOW = new THREE.Color('#eef1ea');

/** The far lands' fields by land, once terrain.js has opened them. */
const fields = new Map();

/** Opens the far lands' fields onto the rest of the world's heights. Nothing is worked out yet. */
export function openFarFields(world) {
  for (const land of FAR_LANDS) fields.set(land, new FarField(land, world));
}

export const farField = land => fields.get(land);

/** The height of a far land's ground at a point past the border, or null where there is none. */
export function farHeight(x, z) {
  if (!pastBorder(x, z)) return null;
  const land = farLandAt(x, z);
  return land ? fields.get(land).height(x, z) : null;
}

/** Everything the far lands' fields hold, by land, for their packs (see scripts/world.mjs). */
export const packFarFields = (world, snowAt) =>
  Object.fromEntries(
    FAR_LANDS.map(land => {
      const field = fields.get(land);
      return [land.id, { heights: field.heights, colors: field.colors(world, snowAt) }];
    }),
  );
