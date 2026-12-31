// The shape of the mountains between the lands. The ground out past the fences was a wall that went
// on rising until the square ended, so the skyline was the straight edge of the ground itself. Here
// it is made into mountains: up from the fences to crests that run between the lands, with summits
// and saddles, and down again before the edge, all in big flat faces of rock with ridges between
// them. Nothing changes inside a fence, nor within a few dozen metres of one, nor on low ground by
// water, so nothing a car can reach is any different.
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { BORDER } from './landsite.js';
import { FAR_LANDS, SETTLED } from './farlands.js';
import { MOUNTAINS, RIVERS, coastAt, inFjord, insideNearFence } from './layout.js';

/** The mountains are planned on squares this wide, by how far each is from ground that is to stay as it is. */
const CELL = 12;
const ACROSS = (BORDER * 2) / CELL;

/** The ground is as it was this near to a fence, and wholly the mountains' this far off. */
const FROM = 22;
const FULL = 84;

/** The corners of the faces of rock stand about this far apart, and up to this share of it out of line. */
const FACE = 46;
const ASKEW = 0.68;

/** How far the gullies between the ridges are cut back into the mountains. */
const GULLY = 130;

/** How far a corner may stand over the middle height of the four round it, or a narrow mountain is a spike. */
const PROUD = 24;

const SEED = 8111;
/** A number of its own for each corner of the faces, from 0 to 1. */
const chance = (i, j, k) => valueNoise(i, j, SEED + 10 + k);

/**
 * How far each square's middle is from the ground that is to stay as it is, and which square of
 * that is the nearest, found by handing the nearest on from each square to those beside it, down
 * the whole plan and back up.
 */
function plan(heights, heightAt, lands) {
  const { icefall } = MOUNTAINS;
  const nearest = new Int32Array(ACROSS * ACROSS).fill(-1);
  const middle = i => (i + 0.5) * CELL - BORDER;
  for (let j = 0; j < ACROSS; j++) {
    for (let i = 0; i < ACROSS; i++) {
      const [x, z] = [middle(i), middle(j)];
      const kept =
        insideNearFence(x, z) ||
        lands.some(land => land.inside(x, z, 0)) ||
        x > coastAt(z) - 130 ||
        heightAt(x, z) < 26 ||
        inFjord(x, z, 40) ||
        Math.hypot(x - icefall.x, z - icefall.z) < 150 ||
        RIVERS.some(({ path }) => path.isNear(x, z, 24));
      if (kept) nearest[j * ACROSS + i] = j * ACROSS + i;
    }
  }
  const away = (i, j, at) => Math.hypot(i - (at % ACROSS), j - Math.floor(at / ACROSS));
  const hand = (i, j, di, dj) => {
    const [a, b] = [i + di, j + dj];
    if (a < 0 || b < 0 || a >= ACROSS || b >= ACROSS) return;
    const from = nearest[b * ACROSS + a];
    if (from < 0) return;
    const now = nearest[j * ACROSS + i];
    if (now < 0 || away(i, j, from) < away(i, j, now)) nearest[j * ACROSS + i] = from;
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < ACROSS; j++) {
      for (let i = 0; i < ACROSS; i++) for (const [di, dj] of BEFORE) hand(i, j, di, dj);
      for (let i = ACROSS - 1; i >= 0; i--) hand(i, j, 1, 0);
    }
    for (let j = ACROSS - 1; j >= 0; j--) {
      for (let i = ACROSS - 1; i >= 0; i--) for (const [di, dj] of BEFORE) hand(i, j, -di, -dj);
      for (let i = 0; i < ACROSS; i++) hand(i, j, -1, 0);
    }
  }
  const distance = new Float32Array(ACROSS * ACROSS);
  let foot = new Float32Array(ACROSS * ACROSS);
  for (let j = 0; j < ACROSS; j++) {
    for (let i = 0; i < ACROSS; i++) {
      const at = nearest[j * ACROSS + i];
      distance[j * ACROSS + i] = away(i, j, at) * CELL;
      foot[j * ACROSS + i] = heightAt(middle(at % ACROSS), middle(Math.floor(at / ACROSS)));
    }
  }
  // The foot of the mountains is evened out, or their crests would step where one land's side meets another's.
  for (const reach of [4, 4, 3]) foot = evened(foot, reach);
  return { distance: evened(distance, 1), foot };
}

const BEFORE = [
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

/** A plan averaged over the squares within `reach` of each, first along and then across. */
function evened(values, reach) {
  let from = values;
  for (const [along, across] of [
    [1, ACROSS],
    [ACROSS, 1],
  ]) {
    const to = new Float32Array(from.length);
    for (let line = 0; line < ACROSS; line++) {
      for (let k = 0; k < ACROSS; k++) {
        let sum = 0;
        for (let d = -reach; d <= reach; d++) sum += from[line * across + clamp(k + d, 0, ACROSS - 1) * along];
        to[line * across + k * along] = sum / (2 * reach + 1);
      }
    }
    from = to;
  }
  return from;
}

/** Between the middles of the squares of a plan, at (x, z). */
function planAt(values, x, z) {
  const u = clamp((x + BORDER) / CELL - 0.5, 0, ACROSS - 1.001);
  const v = clamp((z + BORDER) / CELL - 0.5, 0, ACROSS - 1.001);
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const at = j * ACROSS + i;
  return lerp(
    lerp(values[at], values[at + 1], u - i),
    lerp(values[at + ACROSS], values[at + ACROSS + 1], u - i),
    v - j,
  );
}

/** 1 on a ridge and falling away either side of it, in straight-sided slopes. */
const ridged = (x, z, octaves, seed) => 1 - Math.abs(2 * fractalNoise(x, z, octaves, seed) - 1);

/** How far (x, z) is from the edge of the square, but never near it where the own mountains of one of `lands` go on from there. */
function fromEdge(x, z, lands) {
  let edge = Infinity;
  for (const [side, out, along] of [
    ['west', x + BORDER, z],
    ['north', z + BORDER, x],
    ['south', BORDER - z, x],
    ['east', BORDER - x, z],
  ]) {
    let apart = Infinity;
    for (const { side: at, box } of lands) {
      if (at !== side) continue;
      const [a, b] = side === 'west' ? [box.z0, box.z1] : [box.x0, box.x1];
      apart = Math.min(apart, Math.max(a - along, along - b, 0));
    }
    edge = Math.min(edge, out + 260 * (1 - smoothstep(apart, 0, 160)));
  }
  return edge;
}

/** Beside a road out the mountains are worn down from this far from its middle, wholly from the second of these, and again no more from the third to the fourth. */
const WORN = [62, 92, 190, 250];
/** How far round a point its height is evened out over there, and how rough it is left. */
const EVENED = [14, 28, 42];
const ROUGH = 26;

/**
 * Rounds off the mountains beside the roads out to `lands`. The slope up from such a road is cut evenly to a sharp crest,
 * with a notch behind it before the mountain goes on, and from out in the land that was a spike on the skyline. Nothing
 * is any different near the road, nor where `amount(x, z)` has it that the ground is not the mountains'.
 */
function wearDown(heights, axis, heightAt, amount, lands) {
  const across = axis.length;
  const worn = [];
  for (const { road } of lands) {
    const { x0, x1, z0, z1 } = road.box;
    const reach = WORN.at(-1);
    for (let iz = 0; iz < across; iz++) {
      if (axis[iz] < z0 - reach || axis[iz] > z1 + reach) continue;
      for (let ix = 0; ix < across; ix++) {
        const [x, z] = [axis[ix], axis[iz]];
        if (x < x0 - reach || x > x1 + reach) continue;
        const { distance } = road.nearest(x, z);
        const by = smoothstep(distance, WORN[0], WORN[1]) * (1 - smoothstep(distance, WORN[2], WORN[3])) * amount(x, z);
        if (by <= 0) continue;
        let [sum, count] = [0, 0];
        for (const far of EVENED) {
          for (let k = 0; k < 8; k++) {
            const a = ((k + far / 28) * Math.PI) / 4;
            const [px, pz] = [x + Math.cos(a) * far, z + Math.sin(a) * far];
            // Past the border there is nothing to go by here.
            if (Math.max(Math.abs(px), Math.abs(pz)) > BORDER) continue;
            sum += heightAt(px, pz);
            count++;
          }
        }
        const rough = (ridged(x / 62 + 4.3, z / 62 + 6.1, 2, SEED + 5) - 0.6) * ROUGH;
        const index = iz * across + ix;
        worn.push([index, lerp(heights[index], sum / count + rough, by)]);
      }
    }
  }
  for (const [index, height] of worn) heights[index] = height;
}

/**
 * Shapes the mountains into `heights`, the finished ground, on a grid with lines at `axis` each
 * way; `heightAt(x, z)` reads it. Calls `changed(index, by)` for each point it moves. `lands` are the far
 * lands whose roads go through them.
 */
export function shapeRidges(heights, axis, heightAt, changed = () => {}, lands = FAR_LANDS) {
  const { distance, foot } = plan(heights, heightAt, lands);
  const across = axis.length;

  /** How high the mountains stand at a point. */
  const mountain = (x, z) => {
    const d = planAt(distance, x, z);
    // Whole mountains and the passes between them, and the ridges that run down from their tops.
    const massif = smoothstep(ridged(x / 330 + 3.1, z / 330 + 8.4, 2, SEED), 0.3, 0.95);
    const spur = ridged(x / 150 + 1.7, z / 150 + 5.2, 2, SEED + 3);
    const top = lerp(110, 360, massif) * (0.6 + 0.55 * spur);
    // Between the ridges the gullies are cut back into the mountain, and the slope begins further in.
    const up = Math.max(0, d - GULLY * (1 - spur) ** 1.4 * smoothstep(d, 20, 70));
    const back = lerp(0.18, 1, smoothstep(fromEdge(x, z, lands), 10, 240));
    return planAt(foot, x, z) + (d * 0.12 + top * (1 - Math.exp((-up * 1.35) / top))) * back;
  };

  // The corners of the faces, worked out as they are wanted: as they first come, and then without spikes.
  const [first, corners] = [new Map(), new Map()];
  const rough = (i, j) => {
    const key = i * 4096 + j;
    if (!first.has(key)) {
      const x = (i + (chance(i, j, 0) - 0.5) * ASKEW) * FACE;
      const z = (j + (chance(i, j, 1) - 0.5) * ASKEW) * FACE;
      const d = planAt(distance, x, z);
      const lift = (chance(i, j, 2) - 0.5) * 52 * smoothstep(d, 40, 150) * smoothstep(fromEdge(x, z, lands), 0, 90);
      first.set(key, { x, z, y: mountain(x, z) + lift });
    }
    return first.get(key);
  };
  const corner = (i, j) => {
    const key = i * 4096 + j;
    if (!corners.has(key)) {
      const { x, z, y } = rough(i, j);
      const round = (rough(i - 1, j).y + rough(i + 1, j).y + rough(i, j - 1).y + rough(i, j + 1).y) / 4;
      corners.set(key, { x, z, y: Math.min(y, round + PROUD) });
    }
    return corners.get(key);
  };
  /** The height of the plane through three corners at (x, z), or null outside them. */
  const onFace = (a, b, c, x, z) => {
    const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area;
    const v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
    if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) return null;
    return a.y + (b.y - a.y) * u + (c.y - a.y) * v;
  };
  const faceted = (x, z) => {
    const [ci, cj] = [Math.floor(x / FACE), Math.floor(z / FACE)];
    for (let ring = 0; ring <= 1; ring++) {
      for (let i = ci - ring; i <= ci + ring; i++) {
        for (let j = cj - ring; j <= cj + ring; j++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== ring) continue;
          const [a, b, c, d] = [corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)];
          // Split along whichever diagonal stands higher, so ridges run on and gullies don't.
          const y =
            a.y + d.y > b.y + c.y
              ? (onFace(a, b, d, x, z) ?? onFace(a, d, c, x, z))
              : (onFace(a, b, c, x, z) ?? onFace(b, d, c, x, z));
          if (y !== null) return y;
        }
      }
    }
    return mountain(x, z);
  };

  for (let iz = 0; iz < across; iz++) {
    for (let ix = 0; ix < across; ix++) {
      const [x, z] = [axis[ix], axis[iz]];
      const d = planAt(distance, x, z);
      const amount = smoothstep(d, FROM, FULL);
      if (amount <= 0) continue;
      const index = iz * across + ix;
      const was = heights[index];
      // Where a cliff stands behind a fence the mountain falls away from its top in a rounded shoulder,
      // after a gentle rise, or the top of the cliff would be left standing as a blade.
      const shoulder =
        was + (d - FROM) * 0.8 - (d - FROM) ** 2 * 0.012 - 200 * (1 - smoothstep(fromEdge(x, z, lands), 40, 160));
      heights[index] = lerp(was, Math.max(faceted(x, z), shoulder), amount);
      changed(index, heights[index] - was);
    }
  }
  // The ground of the lands that were there first stays as it is.
  const opened = lands.filter(land => !SETTLED.includes(land));
  const mountains = (x, z) => smoothstep(planAt(distance, x, z), FROM, FULL);
  wearDown(heights, axis, heightAt, mountains, opened);
}
