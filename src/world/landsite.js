// What every far land is laid out with: its site, a rounded oblong inside a fence, out past the
// square the rest of the world lies in, and the road that comes to it through the mountains. A land
// gives its own numbers and its own ground (see swamp.js, rainforest.js and northwoods.js), and this
// works out from them what is asked of it: where its fence runs, how high its ways lie and how the
// ground is cut away for them. It knows of nothing else in the world, so layout.js can be built on it.
import { clamp, lerp, smoothstep, valueNoise } from '../core/math.js';
import { createPath } from './path.js';

/** The rest of the world lies this far each way from its middle, and every far land out past it. */
export const BORDER = 1800;

/** How far either side of a road's middle the ground lies level, and how far up its sides rise gently before the walls. */
const SHOULDER = 1.6;
const VERGE = 8;
/** Where a road's cutting lies back, how far its hillsides may reach out from the verge before the walls stand up. */
const HILLSIDE = 56;

/** The level ground of a camp: how far to the right of where the car stands and ahead of it its middle is, how far it reaches, and how far the ground round it eases down to it. */
const PITCH = { right: 4.6, ahead: 4.2, reach: 10, eases: 12 };

/** A path's levels, one to a sample, straight between `keys` of [distance along it, height] and rounded off where they meet. */
function levelsThrough(path, keys) {
  const at = keys.map(([s, height]) => ({ s, height })).sort((a, b) => a.s - b.s);
  const straight = path.samples.map(({ s }) => {
    const next = at.findIndex(key => key.s > s);
    if (next === 0) return at[0].height;
    if (next < 0) return at.at(-1).height;
    const [a, b] = [at[next - 1], at[next]];
    return lerp(a.height, b.height, (s - a.s) / (b.s - a.s));
  });
  const window = Math.round(24 / path.spacing);
  return rounded(straight, window, path.closed);
}

/** Keys given as [x, z, height] by how far along a path they are. */
const keysAlong = (path, keys) => keys.map(([x, z, height]) => [path.nearest(x, z).s, height]);

/** `values` averaged over `window` of them either way: round a closed path, or with its ends drawn out level. */
function rounded(values, window, closed) {
  const n = values.length;
  const at = i => values[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  let sum = 0;
  for (let k = -window; k <= window; k++) sum += at(k);
  return values.map((_, i) => {
    const mean = sum / (2 * window + 1);
    sum += at(i + window + 1) - at(i - window);
    return mean;
  });
}

/**
 * Lays out a far land. `side` is the side of the world it lies out past: 'south', 'west' or 'north'.
 *  - `x`, `z`: its middle; `half`: how far its fence runs from it each way, `{ x, z }`; `corner`: how
 *    round the fence's corners are.
 *  - `box`: the ground of its own, `{ x0, x1, z0, z1 }`, which meets the rest of the world's along
 *    the border; the mountains round the land fill it out past the fence.
 *  - `fine`: how far past the fence on its far side its ground is cut as finely as inside it, 10 metres if not given:
 *    for walls that stand there and are looked at.
 *  - `road`: the way in as points; `keys`: how high it lies along it, as [x, z, height], from
 *    where it leaves the land it starts in; before that it lies as the ground does for `lies` metres.
 *  - `opens`: how far along the road its cutting begins to lie back in hillsides, if not shortly before `keys` begin.
 *  - `ways`: its own ways, each `{ id, points, closed, kind: 'gravel' or 'track', lift }`, lying
 *    as the ground does smoothed out, `lift` above it, and in colours of its own if it gives `tones`
 *    (see waySlices in wayside.js). `ford(x, z)`, if it has one, says how far from 0 to 1 it lies just as
 *    the ground does there, up and down, where it goes through water. One that is cut into a slope gives how
 *    high it lies instead, as `keys`, like the road's: the ground is cut away over it and banked up under it.
 *  - `neck`: how far either side of the road the fence runs on the way in.
 *  - `winds`: how much further it is to the border than the crow flies, for a road that starts high up behind the
 *    mountains: the land counts as that much further off until the border is crossed (see farFrom in farlands.js).
 *  - `level`: roughly how high its ground lies; `snowy`: whether snow lies high on its mountains, and
 *    `snowline`: from how high up, if not from where it does in the rest of the world.
 *  - `ground(x, z)`: how high its ground lies inside its fence before any way is laid, and
 *    `ring(x, z, out)`: how much higher the mountains round it stand `out` metres past the fence.
 *  - `color(x, z, h, up, out)`: the ground's colour into `out`; it returns how grassy it is, 0 to 1.
 *    Where it is steep it is bare rock, the world's own or of the colour `rock`, or whatever `stone(x, z, h, out)`
 *    puts into `out`, for rock that lies in beds of many colours.
 *  - `water(x, z)`: how high the water stands there, wherever the ground is lower, or -Infinity. It is
 *    laid in one plain sheet, unless the land lays its own, with `ownWater`.
 *  - `waterColor` is the water's own colour, and `mirror` how it mirrors the sky (see reflectSky), as
 *    lakes do if it isn't given.
 *  - `surface(x, z)`: what the tyres are on off its ways, or null for plain grass.
 *  - `spans`: its bridges, each `{ id, style, way, from, to, width, … }` on the way called `way` (see
 *    SPANS in layout.js): the ground under one is left as it lies, and its deck runs straight between
 *    the ground at its ends.
 *  - `campsite`: where the car stands at the land's camp, `{ x, z, heading }`: the ground is level there and on the
 *    car's right, where the camp is (see landmarks/overland.js), `y` high or as high as it lies round about.
 *  - `lookouts`, `stalls` and `anchors`: as LOOKOUTS, STALL_ZONES and WINCH_ANCHORS in layout.js have them,
 *    a stretch that stalls cars with the way it lies on as `track`.
 */
export function layLand({
  road: roadPoints,
  opens = null,
  keys,
  ways: wayPlans = [],
  neck = 12,
  corner = 160,
  lies = 12,
  spans = [],
  winds = 0,
  ...own
}) {
  const { x, z, half, box, side } = own;
  const road = createPath(roadPoints);

  /** How far a point is outside the fence round the land itself: negative inside it. */
  const outside = (px, pz) => {
    const dx = Math.abs(px - x) - (half.x - corner);
    const dz = Math.abs(pz - z) - (half.z - corner);
    return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - corner;
  };
  /** The fence round the land, `extra` out from it, as points a few metres apart. */
  const outline = (extra = 0) => {
    const points = [];
    for (const [sx, sz, from] of [
      [1, 1, 0],
      [-1, 1, 90],
      [-1, -1, 180],
      [1, -1, 270],
    ]) {
      for (let k = 0; k <= 15; k++) {
        const angle = ((from + k * 6) * Math.PI) / 180;
        points.push([
          x + sx * (half.x - corner) + Math.cos(angle) * (corner + extra),
          z + sz * (half.z - corner) + Math.sin(angle) * (corner + extra),
        ]);
      }
    }
    return points;
  };

  // The camp's ground, and how far outside it a point is.
  const { campsite = null } = own;
  const pitch = campsite && {
    x: campsite.x + PITCH.right * Math.cos(campsite.heading) - PITCH.ahead * Math.sin(campsite.heading),
    z: campsite.z - PITCH.right * Math.sin(campsite.heading) - PITCH.ahead * Math.cos(campsite.heading),
  };
  if (pitch) {
    let sum = 0;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      sum += own.ground(pitch.x + Math.cos(a) * PITCH.reach, pitch.z + Math.sin(a) * PITCH.reach);
    }
    pitch.y = campsite.y ?? sum / 8;
  }
  const offCamp = (px, pz) => (pitch ? Math.hypot(px - pitch.x, pz - pitch.z) - PITCH.reach : Infinity);

  // Where along the road the border is, and where it comes in through the land's own fence.
  const beyond = p => ({ south: p.z - BORDER, west: -BORDER - p.x, north: -BORDER - p.z })[side];
  const border = road.samples.find(p => beyond(p) >= 0).s;
  const entry = road.samples.find(p => p.s > border && outside(p.x, p.z) < 0).s;

  const ways = [
    { id: `${own.id}-road`, path: road, kind: 'gravel', half: 3.4 },
    ...wayPlans.map(({ points, closed = false, ...way }) => ({
      half: way.kind === 'track' ? 2 : 3.4,
      lift: 0,
      ...way,
      path: createPath(points, { closed }),
    })),
  ];
  for (const way of ways) way.spans = spans.filter(span => span.way === way.id);
  /** How far onto a bridge a point `s` metres along a way is, from the nearer end of its deck, or 0 off them all. */
  const onSpan = (way, s) => Math.max(0, ...way.spans.map(({ from, to }) => Math.min(s - from, to - s)));

  /** The road's keys by how far along it they are. */
  const along = keysAlong(road, keys);

  /** How high each way lies at each of its samples, worked out when it is first wanted. */
  const levels = new Map();
  const wayLevels = way => {
    if (!levels.has(way)) {
      const { path } = way;
      if (way === ways[0]) {
        // The road ends on whichever of the land's ways is nearest its end, level with it.
        const end = path.samples.at(-1);
        const onto = ways.slice(1).find(other => other.path.isNear(end.x, end.z, 8));
        const last = onto ? levelOn(onto, onto.path.nearest(end.x, end.z).s) : keys.at(-1)[2];
        levels.set(way, levelsThrough(path, [...along, [end.s, last]]));
      } else {
        if (way.keys) {
          levels.set(way, levelsThrough(path, keysAlong(path, way.keys)));
          return levels.get(way);
        }
        const lie = path.samples.map(p => own.ground(p.x, p.z) + way.lift);
        // Under a bridge it lies as its deck does, straight from end to end.
        for (const { from, to } of way.spans) {
          const [first, last] = [from, to].map(s => Math.round(s / path.spacing));
          for (let i = first + 1; i < last; i++) lie[i] = lerp(lie[first], lie[last], (i - first) / (last - first));
        }
        const smooth = rounded(lie, Math.round(30 / path.spacing), path.closed);
        const { ford } = way;
        levels.set(
          way,
          ford ? smooth.map((h, i) => lerp(h, lie[i], ford(path.samples[i].x, path.samples[i].z))) : smooth,
        );
      }
    }
    return levels.get(way);
  };
  const levelOn = (way, s) => {
    const profile = wayLevels(way);
    return profile[clamp(Math.round(s / way.path.spacing), 0, profile.length - 1)];
  };

  /**
   * The ground at a point cut away, or banked up, for a way whose middle is `distance` off at
   * `level`: level under it, and no steeper than its verge and then its walls further out. Where the
   * land lies within that it is left as it is. With `open`, from 0 to 1, the cutting lies back past
   * its verge in hillsides that things can grow on, wide in some places and none at all in others.
   */
  const cut = (h, px, pz, distance, level, halfWidth, open = 0) => {
    const off = distance - halfWidth - SHOULDER;
    if (off <= 0) return level;
    // Crags along the walls: steeper in some places and laid back in others.
    const steep = 1.35 + valueNoise(px / 34, pz / 34, 4021) * 1.1;
    const past = Math.max(0, off - VERGE);
    let rise = past * steep;
    if (open > 0 && past > 0) {
      const wide = open * HILLSIDE * smoothstep(valueNoise(px / 88 + 3.7, pz / 88 + 1.9, 4027), 0.28, 0.78);
      const gentle = 0.42 + valueNoise(px / 41 + 6.1, pz / 41 + 2.3, 4031) * 0.3;
      // The walls behind a hillside stand up the steeper for it.
      rise = Math.min(past, wide) * gentle + Math.max(0, past - wide) * (steep + (wide / HILLSIDE) * 1.1);
    }
    const up = Math.min(off, VERGE) * 0.3 + rise;
    const down = Math.min(off, 3) * 0.3 + Math.max(0, off - 3) * 0.62;
    return clamp(h, level - down, level + up);
  };
  /** How far a cutting lies back `s` metres along the road: not where it leaves the land it starts in, nor in its own land. */
  const openAt = s =>
    smoothstep(s, opens ?? along[0][0] - 70, (opens ?? along[0][0] - 70) + 90) *
    (1 - smoothstep(s, entry - 50, entry + 10));

  const land = {
    ...own,
    corner,
    winds,
    side,
    road,
    ways,
    spans,
    /** Where along the road it crosses the border, and where it comes in through the land's fence. */
    border,
    entry,
    /** The place it crosses the border at. */
    mouth: road.at(border),
    /**
     * The road's levels in the land it leaves, given `lie`, how the ground lies at each of its
     * samples: as the ground does for its first `lies` metres, and from there evenly to its first key.
     */
    levelsOut(lie) {
      const from = lie[Math.round(lies / road.spacing)];
      const on = levelsThrough(road, [[lies, from], ...along]);
      return road.samples.map(({ s }, i) => lerp(lie[i], on[i], smoothstep(s, lies - 12, lies + 12)));
    },
    outside,
    /** How far outside the level ground of its camp a point is, or Infinity where it has none. */
    offCamp,
    outline,
    beyond: (px, pz) => beyond({ x: px, z: pz }),
    neck: { width: neck, to: entry + 8 },
    cut,
    /** The same for its road, `s` metres along it. */
    cutRoad: (h, px, pz, s, distance, level) => cut(h, px, pz, distance, level, ways[0].half, openAt(s)),
    wayLevels,
    levelOn,
    /** True in the box of ground the land has of its own. */
    has: (px, pz) => px >= box.x0 && px <= box.x1 && pz >= box.z0 && pz <= box.z1,
    /**
     * Inside the fence, `margin` in from it: round the land itself, or either side of the road
     * where it comes to it through the mountains.
     */
    inside(px, pz, margin = 0) {
      if (outside(px, pz) < -margin) return true;
      const wide = neck - margin;
      if (wide <= 0 || !road.isNear(px, pz, wide)) return false;
      return road.nearest(px, pz).s < land.neck.to;
    },
    /** The land's way at a point, or null: `extra` metres more than its half width to either side. */
    wayAt: (px, pz, extra = 0) => ways.find(way => way.path.isNear(px, pz, way.half + extra)) ?? null,
    /** How high the ground lies in the land's own box, but for where it meets the rest of the world at the border. */
    lie(px, pz) {
      const out = outside(px, pz);
      return own.ground(px, pz) + (out > 0 ? own.ring(px, pz, out) : 0);
    },
    /** The ground `h` at a point with every way of the land laid over it. */
    laid(px, pz, h) {
      const off = offCamp(px, pz);
      if (off < PITCH.eases) h = lerp(pitch.y, h, smoothstep(off, 0, PITCH.eases));
      for (const way of ways.toReversed()) {
        const reach = way === ways[0] ? 290 : 40;
        const { s, distance } = way.path.nearest(px, pz);
        if (distance >= reach) continue;
        const open = way === ways[0] ? openAt(s) : 0;
        const laid = cut(h, px, pz, distance, levelOn(way, s), way.half, open);
        // Nothing is banked up under a bridge, but for the first few metres at its ends.
        h = laid > h ? lerp(laid, h, smoothstep(onSpan(way, s), 0, 5)) : laid;
      }
      return h;
    },
  };
  return land;
}

/**
 * Mountains round a land, for its `ring`: up from the fence to about `height` some `reach` metres
 * past it, in ridges and gaps, and a little lower beyond.
 */
export function mountainsRound({ height, reach = 190, seed }) {
  return (x, z, out) => {
    const ridges = valueNoise(x / 92, z / 92, seed) * 0.65 + valueNoise(x / 37, z / 37, seed + 1) * 0.35;
    const up = smoothstep(out, 0, reach) ** 1.25;
    return height * up * (0.55 + 0.75 * ridges) * (1 - 0.35 * smoothstep(out, reach, reach * 2));
  };
}
