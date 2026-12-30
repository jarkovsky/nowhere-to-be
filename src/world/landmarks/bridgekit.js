// What the bridges are built with (see bridge.js and spans.js): squared timbers with their edges worn
// round, logs with pale cut ends, decks of single boards, rails on posts, and masonry of single stones
// with a ring of cut ones round an arch. Everything follows a `way`: a deck seen as how far along it
// a point is, `s`, and how far to its side.
//
// A bridge is built twice from the same numbers: `near` to, with its boards, stones and bolts, and
// plainer for further off, where they would be smaller than a pixel. What would come out the same
// size either way (posts, rails, the lie of the deck) stands in the same place in both.
//
// Its shapes carry their own normals: a board's top is lit as though it were a little rounded, which
// shows its edges without a triangle more than a plain box has.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { lerp, smoothstep } from '../../core/math.js';

/** Wood that has stood out in the weather for years: grey, and browner where it is newer or sheltered. */
export const BOARDS = ['#8f8779', '#786f63', '#a69c8b', '#6d6459', '#8b7d6b', '#9a9283', '#7f6f5d', '#a08c70'];
export const BEAMS = ['#6f5e4d', '#66564a', '#786553', '#70604f'];
export const RAILS = ['#8c7962', '#7f6d59', '#968267', '#85735f'];
export const BARK = ['#6a5748', '#75614e', '#5f4f43'];
const CUT_END = '#b79c74';
const IRON = '#46423e';
/** Where the wheels run, a board is rubbed pale and smooth. */
const RUBBED = '#b9ab93';

/** Stone as it lies in a wall: no two blocks quite alike. */
export const STONES = ['#a7a292', '#98937f', '#b2ab98', '#a0988a', '#8e8a7c', '#aca083', '#9da094'];
export const COPING = ['#b9b3a0', '#aea998', '#c0b9a5', '#b3aa94'];
const DRESSED = ['#bfb69e', '#b5ad98', '#c7bea6', '#bab097'];
export const MORTAR = '#77725f';
const MOSS = '#6d7a3f';
const DAMP = '#5b5a45';

const linear = new Map();
const tone = new THREE.Color();
/** A colour as the three numbers the light works with. */
function ink(color) {
  if (!linear.has(color)) linear.set(color, tone.set(color).toArray());
  return linear.get(color);
}

/** A number from 0 to 1 for whatever numbers it is given, always the same for the same ones. */
export function chance(a, b = 0, c = 0) {
  const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return v - Math.floor(v);
}
/** One of a list, always the same one for the same numbers. */
export const pick = (list, a, b = 0, c = 0) => list[Math.floor(chance(a, b, c + 5.3) * list.length)];

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = a => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
/** `p` moved by `a` times the direction `u` and `b` times `v`. */
const moved = (p, u, a, v = u, b = 0) => [0, 1, 2].map(k => p[k] + u[k] * a + v[k] * b);

/** How far the normals along the edge of a flat face lean out over it, so that the light turns there. */
const LEAN = 0.32;

export class Bridgework {
  constructor(near = true) {
    this.near = near;
    this.positions = [];
    this.normals = [];
    this.colors = [];
  }

  /** A face through `corners` in order round it, each { at, normal, color }, the way its normals point. */
  face(corners) {
    const [a, b, c] = corners;
    const across = cross(minus(b.at, a.at), minus(c.at, a.at));
    // Whichever way round, the triangles all meet at the first corner.
    const ordered = dot(across, a.normal) + dot(across, c.normal) < 0 ? [a, ...corners.slice(1).reverse()] : corners;
    for (let k = 1; k + 1 < ordered.length; k++) {
      for (const { at, normal, color } of [ordered[0], ordered[k], ordered[k + 1]]) {
        this.positions.push(at[0], at[1], at[2]);
        this.normals.push(normal[0], normal[1], normal[2]);
        this.colors.push(color[0], color[1], color[2]);
      }
    }
  }

  /**
   * A timber along `points` ([x, y, z] each), `wide` across and `high` along `up`, its long edges cut
   * off `cut` in. Its colour runs a little lighter and darker along the grain, its ends are the paler
   * wood inside, and its underside is in its own shade. `foot` is the height it is damp
   * and green below.
   */
  timber(points, { wide, high = wide, cut = 0.02, color, end = null, up = [0, 1, 0], seed = 1, foot = -Infinity }) {
    const last = points.length - 1;
    const base = ink(color);
    const inner = ink(end ?? CUT_END);
    const [w, h] = [wide / 2, high / 2];
    const c = this.near ? cut : 0;
    // The four sides in order round it, each from one corner to the next: right, top, left, bottom.
    const sides = [
      { from: [w, -h + c], to: [w, h - c], out: [1, 0] },
      { from: [w - c, h], to: [-w + c, h], out: [0, 1] },
      { from: [-w, h - c], to: [-w, -h + c], out: [-1, 0] },
      { from: [-w + c, -h], to: [w - c, -h], out: [0, -1] },
    ];
    const lean = c ? 0 : LEAN;
    const strips = [];
    sides.forEach((side, k) => {
      const [ox, oy] = side.out;
      const turn = ([x, y]) => unit([ox + (ox ? 0 : Math.sign(x) * lean), oy + (oy ? 0 : Math.sign(y) * lean), 0]);
      const shade = k === 3 ? 0.62 : k === 1 ? 1 : 0.88;
      strips.push({ from: side.from, to: side.to, na: turn(side.from), nb: turn(side.to), sa: shade, sb: shade, k });
      if (!c) return;
      const next = sides[(k + 1) % 4];
      const after = k === 2 ? 0.62 : k === 0 ? 1 : 0.88;
      strips.push({
        from: side.to,
        to: next.from,
        na: [...side.out, 0],
        nb: [...next.out, 0],
        sa: shade,
        sb: after,
        k: 4 + k,
      });
    });
    let over = up;
    const rings = points.map((p, i) => {
      const along = unit(minus(points[Math.min(i + 1, last)], points[Math.max(i - 1, 0)]));
      if (Math.abs(dot(along, over)) > 0.98) over = [along[1], along[2], along[0]];
      const across = unit(cross(over, along));
      over = unit(cross(along, across));
      const place = ([x, y]) => moved(p, across, x, over, y);
      const turn = ([x, y]) => [0, 1, 2].map(k => across[k] * x + over[k] * y);
      return { along, place, turn, i };
    });
    const corner = (ring, spot, normal, shade, k) => {
      const at = ring.place(spot);
      const grain = 0.93 + 0.14 * chance(seed, ring.i, k);
      return {
        at,
        normal: ring.turn(normal),
        color: this.weathered(
          base.map(v => v * grain * shade),
          at[1],
          foot,
        ),
      };
    };
    for (let i = 0; i < last; i++) {
      const [a, b] = [rings[i], rings[i + 1]];
      for (const { from, to, na, nb, sa, sb, k } of strips) {
        this.face([
          corner(a, from, na, sa, k),
          corner(a, to, nb, sb, k),
          corner(b, to, nb, sb, k),
          corner(b, from, na, sa, k),
        ]);
      }
    }
    const outline = c ? sides.flatMap(({ from, to }) => [from, to]) : sides.map(({ from }) => from);
    for (const [ring, way] of [
      [rings[0], -1],
      [rings[last], 1],
    ]) {
      const normal = ring.along.map(v => v * way);
      this.face(
        outline.map(spot => {
          const at = ring.place(spot);
          return {
            at,
            normal,
            color: this.weathered(
              inner.map((v, n) => lerp(v, base[n], 0.35) * 0.85),
              at[1],
              foot,
            ),
          };
        }),
      );
    }
    return this;
  }

  /** `color` as it is at the height `y` on something that is damp from `foot` down, and green a little above that. */
  weathered(color, y, foot) {
    if (foot === -Infinity || y > foot + 1.1) return color;
    const [green, damp] = [ink(MOSS), ink(DAMP)];
    const near = smoothstep(y - foot, 1.1, 0.25) * 0.6;
    const wet = smoothstep(y - foot, 0.3, 0) * 0.7;
    return color.map((v, n) => lerp(lerp(v, green[n], near), damp[n] * 0.8, wet));
  }

  /**
   * A board lying across the way from `from` to `to`, `wide` and `high`: a straight timber with square edges,
   * whose top is rubbed pale at each { at, worn } of `rubbed`, a share `at` of the way along it.
   */
  board(from, to, { wide, high, color, up, seed = 1, rubbed }) {
    const along = unit(minus(to, from));
    const across = unit(cross(up, along));
    const over = cross(along, across);
    const base = ink(color);
    const [pale, inner] = [ink(RUBBED), ink(CUT_END).map((v, n) => lerp(v, base[n], 0.35) * 0.85)];
    const spot = (t, x, y) => {
      const middle = [0, 1, 2].map(n => lerp(from[n], to[n], t));
      return moved(middle, across, x * wide * 0.5, over, y * high * 0.5);
    };
    const paint = (t, x, y, normal, shade, worn = 0) => {
      const grain = (0.93 + 0.14 * chance(seed, t, x)) * shade;
      return { at: spot(t, x, y), normal, color: base.map((v, n) => lerp(v, pale[n], worn) * grain) };
    };
    const stops = [{ at: 0, worn: 0 }, ...rubbed, { at: 1, worn: 0 }];
    // Lit as though its top were a little rounded.
    const crown = x => unit(moved(over, across, x * LEAN));
    const top = x => stops.map(({ at, worn }) => paint(at, x, 1, crown(x), 1, worn));
    const [left, right] = [top(-1), top(1)];
    for (let k = 0; k + 1 < stops.length; k++) this.face([left[k], right[k], right[k + 1], left[k + 1]]);
    for (const x of [-1, 1]) {
      const normal = across.map(v => v * x);
      this.face([
        paint(1, x, -1, normal, 0.7),
        paint(0, x, -1, normal, 0.7),
        ...stops.map(({ at }) => paint(at, x, 1, normal, 0.88)),
      ]);
    }
    const down = over.map(v => -v);
    this.face([
      paint(0, -1, -1, down, 0.62),
      paint(0, 1, -1, down, 0.62),
      paint(1, 1, -1, down, 0.62),
      paint(1, -1, -1, down, 0.62),
    ]);
    for (const [t, way] of [
      [0, -1],
      [1, 1],
    ]) {
      const normal = along.map(v => v * way);
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      this.face(corners.map(([x, y]) => ({ at: spot(t, x, y), normal, color: inner })));
    }
    return this;
  }

  /**
   * A round timber along `points`, `radius` thick at each (a number, or a function of a point's number),
   * bark or weathered wood all round and pale at its sawn ends.
   */
  log(points, { radius, sides = 7, color, end = CUT_END, seed = 1, foot = -Infinity }) {
    const count = this.near ? sides : 5;
    const last = points.length - 1;
    const base = ink(color);
    const inner = ink(end);
    let over = [0, 1, 0];
    const rings = points.map((p, i) => {
      const along = unit(minus(points[Math.min(i + 1, last)], points[Math.max(i - 1, 0)]));
      if (Math.abs(dot(along, over)) > 0.98) over = [along[1], along[2], along[0]];
      const across = unit(cross(over, along));
      over = unit(cross(along, across));
      const r = typeof radius === 'function' ? radius(i) : radius;
      const spots = Array.from({ length: count }, (_, k) => {
        const turn = ((k + 0.5) / count) * Math.PI * 2;
        const normal = [0, 1, 2].map(n => across[n] * Math.cos(turn) + over[n] * Math.sin(turn));
        const at = moved(p, normal, r);
        const grain = (0.86 + 0.24 * chance(seed, i, k)) * (0.82 + 0.18 * smoothstep(normal[1], -0.9, 0.2));
        return {
          at,
          normal,
          color: this.weathered(
            base.map(v => v * grain),
            at[1],
            foot,
          ),
        };
      });
      return { along, spots };
    });
    for (let i = 0; i < last; i++) {
      for (let k = 0; k < count; k++) {
        const m = (k + 1) % count;
        this.face([rings[i].spots[k], rings[i].spots[m], rings[i + 1].spots[m], rings[i + 1].spots[k]]);
      }
    }
    for (const [ring, way] of [
      [rings[0], -1],
      [rings[last], 1],
    ]) {
      const normal = ring.along.map(v => v * way);
      this.face(ring.spots.map(({ at }) => ({ at, normal, color: this.weathered(inner, at[1], foot) })));
    }
    return this;
  }

  /** The square head of a bolt on a face at `at`, standing out along `out`. */
  bolt(at, out, size = 0.045) {
    if (!this.near) return this;
    const color = ink(IRON);
    const way = unit(out);
    const across = unit(cross(Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], way));
    const over = cross(way, across);
    const ring = Array.from({ length: 4 }, (_, k) => {
      const turn = (k / 4) * Math.PI * 2;
      const spread = [0, 1, 2].map(n => across[n] * Math.cos(turn) + over[n] * Math.sin(turn));
      return { at: moved(at, spread, size, way, -0.01), normal: unit(moved(spread, way, 0.4)), color };
    });
    const top = { at: moved(at, way, size * 0.55), normal: way, color: color.map(v => v * 1.5) };
    ring.forEach((a, k) => this.face([a, ring[(k + 1) % 4], top]));
    this.face(ring.map(corner => ({ ...corner, normal: way.map(v => -v) })));
    return this;
  }

  /**
   * One cut stone: the outline `shape` ([u, v] each, in order round it, with no hollows) from the depth
   * `back` out to `front`, narrowing by `cut` on the way, so its face stands out of the wall with its
   * edges worn. `place(u, v, w)` puts it in the world.
   */
  stone(place, shape, back, front, { cut = 0.035, color, seed = 1, foot = -Infinity, dim = 1 }) {
    const base = ink(color);
    const middle = [0, 1].map(k => shape.reduce((sum, p) => sum + p[k], 0) / shape.length);
    const origin = place(...middle, front);
    const out = unit(minus(origin, place(...middle, back)));
    const count = shape.length;
    const turned = shape.reduce((sum, [u, v], k) => {
      const [p, q] = shape[(k + 1) % count];
      return sum + u * q - p * v;
    }, 0);
    const way = turned > 0 ? 1 : -1;
    /** Which way is in from the edge that starts at corner `k`. */
    const inward = k => {
      const [[u, v], [p, q]] = [shape[k], shape[(k + 1) % count]];
      const length = Math.hypot(p - u, q - v) || 1;
      return [(-(q - v) / length) * way, ((p - u) / length) * way];
    };
    const face = shape.map(([u, v], k) => {
      const [a, b] = [inward((k + count - 1) % count), inward(k)];
      const share = cut / Math.max(0.4, 1 + a[0] * b[0] + a[1] * b[1]);
      return [u + (a[0] + b[0]) * share, v + (a[1] + b[1]) * share];
    });
    const patch = 0.92 + 0.16 * chance(seed, 3);
    const color3 = (at, k) => {
      const grain = patch * dim * (0.95 + 0.1 * chance(seed, k, 9));
      return this.weathered(
        base.map(v => v * grain),
        at[1],
        foot,
      );
    };
    const fronts = face.map(([u, v], k) => {
      const at = place(u, v, front);
      const lean = unit(minus(at, origin));
      return { at, normal: unit(moved(out, lean, 0.3)), color: color3(at, k) };
    });
    const backs = shape.map(([u, v], k) => {
      const at = place(u, v, back);
      const [a, b] = [inward((k + count - 1) % count), inward(k)];
      const side = unit(minus(place(middle[0] - a[0] - b[0], middle[1] - a[1] - b[1], front), origin));
      return { at, normal: unit(moved(side, out, 0.4)), color: color3(at, k).map(v => v * 0.8) };
    });
    this.face(fronts);
    for (let k = 0; k < count; k++) {
      const m = (k + 1) % count;
      this.face([backs[k], backs[m], fronts[m], fronts[k]]);
    }
    this.face(backs.map(corner => ({ ...corner, normal: out.map(v => -v) })));
    return this;
  }

  /**
   * One shingle, or a run of them: a wedge with its face through four corners, the last two at its foot, where it
   * is as thick as from there down to the last two of all.
   */
  shingle([a, b, c, d], [e, f], color) {
    const base = ink(color);
    const slope = unit(cross(minus(b, a), minus(d, a)));
    const up = slope[1] < 0 ? slope.map(v => -v) : slope;
    const down = unit(minus(d, a));
    const across = unit(minus(b, a));
    const at = (spot, dim, normal) => ({ at: spot, normal, color: base.map(v => v * dim) });
    const side = across.map(v => -v);
    const back = up.map(v => -v);
    this.face([at(a, 0.8, up), at(b, 0.8, up), at(c, 1.06, up), at(d, 1.06, up)]);
    this.face([at(d, 0.8, down), at(c, 0.8, down), at(e, 0.55, down), at(f, 0.55, down)]);
    this.face([at(a, 0.7, side), at(d, 0.7, side), at(f, 0.7, side)]);
    this.face([at(b, 0.7, across), at(c, 0.7, across), at(e, 0.7, across)]);
    this.face([at(a, 0.5, back), at(b, 0.5, back), at(e, 0.5, back), at(f, 0.5, back)]);
    return this;
  }

  /** A plain solid of flat faces, each a list of corners, all lit as they lie. */
  solid(faces, color) {
    const every = faces.flat();
    const middle = [0, 1, 2].map(n => every.reduce((sum, p) => sum + p[n], 0) / every.length);
    for (const [k, face] of faces.entries()) {
      const across = unit(cross(minus(face[1], face[0]), minus(face[2], face[0])));
      const normal = dot(across, minus(face[0], middle)) < 0 ? across.map(v => -v) : across;
      const shade = ink(color).map(v => v * (0.94 + 0.12 * chance(k, middle[0])));
      this.face(face.map(at => ({ at, normal, color: shade })));
    }
    return this;
  }

  /** All of it as one shape, for a PartsBuilder, which takes its colours as they are. */
  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.userData.shade = new Float32Array(this.positions.length / 3).fill(1);
    return geometry;
  }
}

// --- Timber ---------------------------------------------------------------------------------------

/**
 * A way to build along, from `at(s, side)`, which gives { x, y, z } on top of its deck, its `length` and its
 * `width`. `point(s, side, up)` is a point over it, `flat(s)` the way it runs there and `up(s)` its deck's upright.
 */
export function wayAlong(at, length, width) {
  const point = (s, side = 0, up = 0) => {
    const p = at(s, side);
    return [p.x, p.y + up, p.z];
  };
  const run = s => {
    const [a, b] = [Math.max(0, s - 0.2), Math.min(length, s + 0.2)];
    return unit(minus(point(b), point(a)));
  };
  const flat = s => {
    const [x, , z] = run(s);
    return unit([x, 0, z]);
  };
  /** Straight out to the right of it. */
  const right = s => {
    const [x, , z] = flat(s);
    return [-z, 0, x];
  };
  return { point, run, flat, right, up: s => unit(cross(right(s), run(s))), length, width, half: width / 2 };
}

/**
 * The deck: boards laid across, each of its own width, tone and length, a finger apart, rubbed pale where the
 * wheels run. They are nailed down at one height, so their tops are the deck. Further off it is one slab.
 */
export const layDeck = (...args) => runToEnd(layDeckSlices(...args));

/** The same, a slice at a time (see core/slices.js). */
export function* layDeckSlices(work, way, { overhang = 0.15, thick = 0.13, wide = 0.44, wheels = 1.1, seed = 1 } = {}) {
  const { length, half } = way;
  if (!work.near) {
    const steps = Math.ceil(length / 3.6);
    const line = Array.from({ length: steps + 1 }, (_, k) => way.point((k / steps) * length, 0, -thick / 2));
    return work.timber(line, { wide: way.width + overhang * 2, high: thick, color: '#93826b', seed });
  }
  yield 'arch';
  for (let s = 0, k = 0; s < length - 0.12; k++) {
    let broad = wide * (0.72 + 0.56 * chance(k, seed));
    // The last one is as wide as there is room for.
    if (length - s - broad < 0.2) broad = length - s;
    const mid = s + broad / 2;
    const down = -thick / 2 - (k % 2 ? 0.004 : 0) - 0.005 * chance(k, seed, 2);
    const reach = side => side * (half + overhang + 0.18 * chance(k, seed, side + 3));
    const [left, right] = [reach(-1), reach(1)];
    const share = side => (side - left) / (right - left);
    work.board(way.point(mid, left, down), way.point(mid, right, down), {
      wide: broad - 0.03 - 0.02 * chance(k, seed, 4),
      high: thick,
      color: pick(BOARDS, k, seed),
      up: way.up(mid),
      seed: k + seed * 31,
      rubbed: [
        { at: share(-wheels), worn: 0.5 + 0.2 * chance(k, seed, 6) },
        { at: share(0), worn: 0.12 },
        { at: share(wheels), worn: 0.5 + 0.2 * chance(k, seed, 7) },
      ],
    });
    s += broad;
  }
  return work;
}

/** A beam along under the deck at each of `sides`, `drop` metres under the top of it, bending as it does. */
export function layBeams(
  work,
  way,
  sides,
  { wide = 0.3, high = 0.42, drop = 0.13, step = 3, from = 0.08, to = way.length - 0.08 } = {},
) {
  const steps = Math.max(1, Math.ceil((to - from) / (work.near ? step : step * 1.6)));
  for (const side of sides) {
    const line = Array.from({ length: steps + 1 }, (_, k) =>
      way.point(from + ((to - from) * k) / steps, side, -drop - high / 2 + 0.01),
    );
    work.timber(line, { wide, high, cut: 0, color: pick(BEAMS, side, 2), seed: side + 9 });
  }
}

/** An upright from the height `low` to `high` metres over the deck at (s, side), its top cut to shed the rain. */
export function standPost(
  work,
  way,
  s,
  side,
  low,
  high,
  { size = 0.2, color, foot, seed = s + side, lean = 0, lid = true } = {},
) {
  const [bottom, top] = [way.point(s, side + lean, 0), way.point(s, side, high)];
  bottom[1] = low;
  const square = { wide: size, cut: size * 0.13, up: way.flat(s), seed, foot, color };
  work.timber([bottom, top], { ...square, end: '#8a7a66' });
  // The cap over its end grain, but where a handrail lies on it.
  if (work.near && lid) {
    const over = moved(top, [0, 1, 0], 0.045);
    work.timber([moved(top, [0, 1, 0], -0.004), over], { ...square, wide: size + 0.06, cut: 0.03, end: color });
  }
}

/**
 * A rail along one side of the deck: posts down past its edge and bolted through, two boards along the inside
 * of them, a broad handrail laid over their tops in lengths that butt together, and a kerb of
 * squared timber at their feet. Every other post has a strut out to it from under the deck where
 * `strutted(s)` allows.
 */
export const layRail = (...args) => runToEnd(layRailSlices(...args));

/** The same, a slice at a time (see core/slices.js). */
export function* layRailSlices(
  work,
  way,
  side,
  { spacing = 2.4, offset = 0.09, strutted = () => false, seed = 1, kerb = true } = {},
) {
  const { length, half } = way;
  const bays = Math.max(1, Math.round(length / spacing));
  const at = i => (i / bays) * length;
  const line = side * (half + offset);
  const out = s => way.right(s).map(v => v * side);
  for (let i = 0; i <= bays; i++) {
    const s = Math.min(Math.max(at(i), 0.12), length - 0.12);
    const color = pick(RAILS, i, side, seed);
    standPost(work, way, s, line, way.point(s, line)[1] - 0.6, 1.17, { color, seed: i * 7 + side + seed, lid: false });
    for (const up of [0.46, 0.83])
      work.bolt(
        way.point(s, side * (half + offset - 0.158), up),
        out(s).map(v => -v),
      );
    work.bolt(way.point(s, side * (half + offset + 0.1), -0.26), out(s), 0.055);
    if (work.near && i % 2 && strutted(s)) {
      const [low, high] = [
        way.point(s, side * (half + 0.72), -0.42),
        way.point(s, side * (half + offset + 0.06), 0.62),
      ];
      yield 'arch';
      // It stands on the end of a beam that goes right through under the deck to the strut on the other side.
      if (side > 0)
        work.timber([way.point(s, -half - 0.86, -0.42), way.point(s, half + 0.86, -0.42)], {
          wide: 0.24,
          high: 0.22,
          color: pick(BEAMS, i, 4),
          seed: i,
        });
      work.timber([low, high], { wide: 0.14, color, up: way.flat(s), seed: i + 3 });
    }
  }
  // Further off, one board does for two bays.
  const run = work.near ? 1 : 2;
  for (let i = 0; i < bays; i += run) {
    const next = Math.min(i + run, bays);
    yield 'arch';
    for (const [n, up] of [0.46, 0.83].entries()) {
      // A hand's breadth off true, as boards nailed up by eye are.
      const dip = e => (chance(i + e, side, n + seed) - 0.5) * 0.035;
      const inside = side * (half + offset - 0.125);
      work.timber(
        [way.point(at(i) + 0.01, inside, up + dip(0)), way.point(at(next) - 0.01, inside, up + dip(next - i))],
        {
          wide: 0.05,
          high: 0.17,
          cut: 0,
          color: pick(RAILS, i, side + n * 3, seed + 1),
          seed: i + n * 5,
        },
      );
    }
  }
  for (let i = 0; i < bays; i += 2) {
    const ends = [Math.max(0, at(i) - (i ? -0.01 : 0.06)), at(Math.min(i + 2, bays)) - 0.01];
    const stops = work.near ? [ends[0], (ends[0] + ends[1]) / 2, ends[1]] : ends;
    work.timber(
      stops.map((s, k) => way.point(s, line, 1.21 + 0.012 * (chance(i, k, side) - 0.5))),
      { wide: 0.27, high: 0.09, cut: 0.022, color: pick(RAILS, i, side, seed + 7), seed: i + 11 },
    );
    if (kerb && work.near)
      work.timber(
        stops.map(s => way.point(s, side * (half - 0.1), 0.075)),
        { wide: 0.17, high: 0.17, cut: 0.03, color: pick(BEAMS, i, side, seed + 3), seed: i + 17 },
      );
    yield 'arch';
  }
}

/** The last bit of a rail: from its end out to a post on the bank, at { from, to } on the ground, standing from `foot`. */
export function splayRail(work, { from, to }, foot, seed = 1) {
  const [a, b] = [from, to].map(p => [p.x, p.y, p.z]);
  const along = unit([b[0] - a[0], 0, b[2] - a[2]]);
  const over = (p, up) => moved(p, [0, 1, 0], up);
  const color = pick(RAILS, seed, 1);
  const base = [b[0], foot, b[2]];
  work.timber([base, over(b, 1.14)], { wide: 0.22, cut: 0.03, color, up: along, seed, foot: foot + 0.05 });
  work.timber([over(b, 1.13), over(b, 1.185)], { wide: 0.28, cut: 0.03, color, end: color, up: along, seed });
  for (const [n, up] of [0.46, 0.83].entries())
    work.timber([over(a, up), over(b, up - 0.02)], {
      wide: 0.05,
      high: 0.17,
      cut: 0,
      color: pick(RAILS, seed, n + 2),
      seed: seed + n,
    });
  work.timber([over(a, 1.21), over(moved(b, along, 0.16), 1.23)], {
    wide: 0.25,
    high: 0.09,
    color: pick(RAILS, seed, 6),
    seed,
  });
}

// --- Stone ----------------------------------------------------------------------------------------

/** The part of the outline `shape` where `keep([u, v])`, a slope that falls through nothing at its edge, is over 0. */
function trimmed(shape, keep) {
  const out = [];
  shape.forEach((p, k) => {
    const q = shape[(k + 1) % shape.length];
    const [a, b] = [keep(p), keep(q)];
    if (a >= 0) out.push(p);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
      const t = a / (a - b);
      out.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]);
    }
  });
  return out;
}

const areaOf = shape =>
  Math.abs(
    shape.reduce((sum, [u, v], k) => {
      const [p, q] = shape[(k + 1) % shape.length];
      return sum + u * q - p * v;
    }, 0) / 2,
  );

/**
 * A wall of squared stones laid in courses: from `u0` to `u1` along it and `v0` to `v1` up it, each course
 * `high` and each stone about `long`, standing `proud` of the mortar at the depth 0. `keep` lists slopes the
 * stones are cut to (see trimmed), given the middle of the stone, and `skip(u, v, from, to)` leaves out the
 * ones that would never be seen. `foot(u)` is how high the damp reaches.
 */
export function layCourses(
  work,
  place,
  [u0, u1],
  [v0, v1],
  {
    high = 0.42,
    long = 0.9,
    proud = 0.05,
    keep = [],
    skip = () => false,
    foot = () => -Infinity,
    seed = 1,
    colors = STONES,
  },
) {
  const rows = Math.max(1, Math.round((v1 - v0) / high));
  const tall = (v1 - v0) / rows;
  for (let j = 0; j < rows; j++) {
    const [low, top] = [v0 + j * tall, v0 + (j + 1) * tall];
    let u = u0 - long * 0.5 * chance(j, seed);
    for (let k = 0; u < u1 - 0.02; k++) {
      const next = u + long * (0.62 + 0.76 * chance(j, k, seed));
      let [a, b] = [Math.max(u, u0), Math.min(next, u1)];
      // No slivers at the end of a course.
      if (u1 - b < long * 0.3) b = u1;
      u = b === u1 ? u1 : next;
      if (b - a < 0.08) continue;
      const middle = [(a + b) / 2, (low + top) / 2];
      if (skip(...middle, a, b)) continue;
      let shape = [
        [a, low],
        [b, low],
        [b, top],
        [a, top],
      ];
      for (const cutting of keep) {
        shape = trimmed(shape, cutting(...middle));
        if (shape.length < 3) break;
      }
      if (shape.length < 3 || areaOf(shape) < 0.035) continue;
      const salt = j * 131 + k * 17 + seed;
      work.stone(place, shape, -0.03, proud * (0.7 + 0.6 * chance(salt, 8)), {
        cut: 0.032,
        color: pick(colors, salt, j),
        seed: salt,
        foot: foot(middle[0]),
      });
    }
  }
}

/**
 * A pillar of squared stones, `wide` along `along` and `deep` across, from `low` up to `top` over the point [x, z],
 * with a broader slab on it and a low point on that.
 */
export function layPillar(work, [x, z], low, top, { wide, deep, along, foot = -Infinity, seed = 1 }) {
  const count = work.near ? Math.max(2, Math.round((top - low) / 0.42)) : 1;
  const tall = (top - low) / count;
  for (let k = 0; k < count; k++) {
    const slack = work.near ? 0.03 * chance(k, seed) : 0;
    work.timber(
      [
        [x, low + k * tall + (k ? 0.006 : 0), z],
        [x, low + (k + 1) * tall - 0.006, z],
      ],
      {
        // Its breadth lies along the wall whichever way up the course is drawn.
        wide: deep - slack,
        high: wide - slack,
        cut: 0.035,
        color: pick(STONES, k, seed),
        end: MORTAR,
        up: along,
        seed: k + seed,
        foot,
      },
    );
  }
  const slab = { cut: 0.03, color: pick(COPING, seed), up: along, seed };
  work.timber(
    [
      [x, top - 0.01, z],
      [x, top + 0.13, z],
    ],
    { ...slab, wide: deep + 0.14, high: wide + 0.14, end: slab.color },
  );
  const across = [-along[2], 0, along[0]];
  const place = (u, v, w) => [x + across[0] * u + along[0] * v, w, z + across[2] * u + along[2] * v];
  const [a, b] = [deep / 2 + 0.03, wide / 2 + 0.03];
  const lid = [
    [-a, -b],
    [a, -b],
    [a, b],
    [-a, b],
  ];
  work.stone(place, lid, top + 0.12, top + 0.27, { cut: Math.min(a, b) * 0.8, color: slab.color, seed });
}

/**
 * A stone bridge with one arch. `at(along, side)` is a place { x, z } on it, measured from its middle; `deck(along)` the
 * height of its road; `half` half its length, `width` the road's and `wall` how thick its parapets are. The arch is a
 * half ellipse from `floor` up to `crown`, `opening` to either side. `ground(along, side)` is the ground or
 * the water beside it, `ring` how deep the stones round the arch are, `high` and `long` the size of its
 * stones and `parapet` how tall its walls stand over the road. `road` colours the way over it: [strip, wheel tracks, edges].
 */
export function* stoneArch(
  work,
  parts,
  { at, deck, half, width, wall, floor, crown, opening, ground, ring, high, long, parapet, road, step = 1.4, seed = 1 },
) {
  const depth = width + wall * 2;
  const [origin, ahead] = [at(0), at(1)];
  const along = [ahead.x - origin.x, 0, ahead.z - origin.z];
  const spot = (u, side, y) => {
    const p = at(u, side);
    return [p.x, y, p.z];
  };
  const rise = crown - floor;
  /** The curve `out` metres outside the arch, a share `t` of the way round it. */
  const curve = (angle, out = 0) => [-Math.cos(angle) * (opening + out), floor + Math.sin(angle) * (rise + out)];
  const hollow = (out, turns, shape) => {
    shape.moveTo(...curve(0, out));
    for (let k = 1; k <= turns; k++) shape.lineTo(...curve((k / turns) * Math.PI, out));
    return shape;
  };

  // What the stones are set in: a solid body of mortar up to a little under the road, with the arch cut through it.
  const body = new THREE.Shape();
  const low = Math.min(floor - 1, ground(-half, 0) - 1.5, ground(half, 0) - 1.5);
  body.moveTo(-half, low);
  body.lineTo(half, low);
  yield 'arch';
  const samples = Math.round(half * (work.near ? 2 : 1));
  for (let k = samples; k >= 0; k--) {
    const u = -half + (k / samples) * half * 2;
    body.lineTo(u, deck(u) - 0.12);
  }
  body.holes.push(hollow(0, work.near ? 28 : 16, new THREE.Path()));
  const across = [-along[2], 0, along[0]];
  const basis = new THREE.Matrix4()
    .makeBasis(new THREE.Vector3(...along), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...across))
    .setPosition(origin.x, 0, origin.z)
    .multiply(new THREE.Matrix4().makeTranslation(0, 0, -depth / 2));
  parts.add(
    new THREE.ExtrudeGeometry(body, { depth, bevelEnabled: false, curveSegments: 1 }),
    work.near ? MORTAR : '#a09a88',
    basis,
  );
  yield 'arch';

  /** How far a point is outside the arch grown by `out`: over 0 outside it. */
  const outside = (u, v, out) => Math.hypot(u / (opening + out), Math.max(0, v - floor) / (rise + out)) - 1;
  const damp = side => u => ground(u, side) + 0.1;
  for (const face of [-1, 1]) {
    const side = (face * depth) / 2;
    const place = (u, v, w) => spot(u, side + face * w, v);
    if (work.near) {
      const lowest = Math.min(...[-1, -0.6, -0.3, 0, 0.3, 0.6, 1].map(t => ground(t * half, side))) - 0.5;
      const highest = Math.max(deck(0), deck(-half), deck(half)) - 0.2;
      layCourses(work, place, [-half, half], [lowest, highest], {
        high,
        long,
        seed: seed + face,
        foot: damp(side),
        // Cut to the ring of the arch, along the slope it has beside this stone, and to the lie of the road.
        keep: [
          (u, v) => {
            const angle = Math.atan2(Math.max(0, v - floor) / (rise + ring), -u / (opening + ring));
            const [p, q] = curve(angle, ring);
            const normal = unit([-Math.cos(angle) / (opening + ring), Math.sin(angle) / (rise + ring), 0]);
            return ([a, b]) => (a - p) * normal[0] + (b - q) * normal[1];
          },
          u => {
            const slope = (deck(u + 0.3) - deck(u - 0.3)) / 0.6;
            return ([a, b]) => deck(u) - 0.2 + slope * (a - u) - b;
          },
        ],
        skip: (u, v, a, b) =>
          v + high / 2 < Math.min(ground(a, side + face * 0.3), ground(b, side + face * 0.3)) - 0.35 ||
          [a, b].every(end => outside(end, v + high / 2, ring * 0.7) < 0),
      });
    }
    yield 'arch';
    // The ring: an odd number of wedges, so that one stands at the top, longer than the rest and further out.
    const count = work.near ? 2 * Math.round((opening + rise) / (high * 2.2)) + 1 : 9;
    // Stones as wide as each other, whatever the ellipse does: how far round each joint is.
    const fine = Array.from({ length: 121 }, (_, k) => curve((k / 120) * Math.PI));
    const run = [0];
    for (let k = 1; k <= 120; k++)
      run.push(run[k - 1] + Math.hypot(fine[k][0] - fine[k - 1][0], fine[k][1] - fine[k - 1][1]));
    const angleAt = share => {
      const wanted = share * run[120];
      const k = Math.max(
        1,
        run.findIndex(r => r >= wanted - 1e-6),
      );
      return ((k - 1 + (wanted - run[k - 1]) / (run[k] - run[k - 1])) / 120) * Math.PI;
    };
    const joints = Array.from({ length: count + 1 }, (_, k) => angleAt(k / count));
    for (let k = 0; k < count; k++) {
      const key = k === (count - 1) / 2;
      const more = key ? ring * 0.32 : work.near && k % 2 ? 0.05 : 0;
      const shape = [
        curve(joints[k], -0.05),
        curve(joints[k + 1], -0.05),
        curve(joints[k + 1], ring + more),
        curve(joints[k], ring + more),
      ];
      yield 'arch';
      work.stone(place, shape, -0.5, key ? 0.17 : 0.09, {
        cut: work.near ? 0.03 : 0,
        color: pick(DRESSED, k, face, seed),
        seed: k + face * 40,
        foot: ground(shape[0][0], side) + 0.1,
      });
      // The stones on the underside, through from one face to the other.
      if (work.near && face > 0) {
        const [a, b] = [joints[k], joints[k + 1]];
        const [p, q] = [curve(a), curve(b)];
        if (Math.max(p[1], q[1]) < ground((p[0] + q[0]) / 2, 0) - 0.3) continue;
        const inside = unit([(p[0] + q[0]) / -2 / opening ** 2, (floor - (p[1] + q[1]) / 2) / rise ** 2, 0]);
        const under = (u, v, w) => spot(lerp(p[0], q[0], u) + inside[0] * w, v, lerp(p[1], q[1], u) + inside[1] * w);
        const pieces = Math.round((depth - 1) / (long * 1.3));
        for (let n = 0; n < pieces; n++) {
          const edge = m =>
            lerp(-depth / 2 + 0.45, depth / 2 - 0.45, m / pieces) + (m && m < pieces ? (k % 2 ? 0.3 : -0.3) : 0);
          const block = [
            [0.02, edge(n)],
            [0.98, edge(n)],
            [0.98, edge(n + 1)],
            [0.02, edge(n + 1)],
          ];
          work.stone(under, block, -0.03, 0.035, {
            cut: 0.012,
            color: pick(STONES, k, n, seed + 2),
            seed: k * 9 + n,
            foot: ground(p[0], 0) + 0.1,
            dim: 0.86,
          });
        }
      }
    }
    yield 'arch';
  }

  // The road over it: earth and gravel between the walls, the wheels' tracks worn into it, right up to the
  // stones, where grass and dirt gather.
  const [strip, worn, edges] = road.map(ink);
  const columns = [
    [-width / 2 - 0.05, edges],
    [-width / 2 + 0.55, strip],
    [-1.75, strip],
    [-1.15, worn],
    [-0.55, strip],
    [0.55, strip],
    [1.15, worn],
    [1.75, strip],
    [width / 2 - 0.55, strip],
    [width / 2 + 0.05, edges],
  ].filter((_, k) => work.near || k % 3 === 0);
  const lengths = Math.ceil((half * 2) / step);
  const rows = Array.from({ length: lengths + 1 }, (_, n) => {
    const u = lerp(-half, half, n / lengths);
    const slope = (deck(Math.min(u + 0.3, half)) - deck(Math.max(u - 0.3, -half))) / 0.6;
    const normal = unit([-along[0] * slope, 1, -along[2] * slope]);
    return {
      u,
      top: columns.map(([side, color], k) => ({
        at: spot(u, side, deck(u)),
        normal,
        color: color.map(v => v * (0.94 + 0.12 * chance(n, k, seed))),
      })),
    };
  });
  const under = (corner, normal) => ({ ...corner, at: moved(corner.at, [0, 1, 0], -0.34), normal });
  rows.slice(1).forEach((next, n) => {
    const { top } = rows[n];
    for (let k = 0; k + 1 < top.length; k++) work.face([top[k], top[k + 1], next.top[k + 1], next.top[k]]);
    const [first, last] = [0, top.length - 1];
    for (const [k, normal] of [
      [first, across.map(v => -v)],
      [last, across],
    ]) {
      const side = [top[k], next.top[k]].map(corner => ({ ...corner, normal }));
      work.face([side[0], side[1], under(side[1], normal), under(side[0], normal)]);
    }
    const down = [0, -1, 0];
    work.face([
      under(top[first], down),
      under(top[last], down),
      under(next.top[last], down),
      under(next.top[first], down),
    ]);
  });
  for (const [row, way] of [
    [rows[0], -1],
    [rows[lengths], 1],
  ]) {
    const normal = along.map(v => v * way);
    const top = row.top.map(corner => ({ ...corner, normal }));
    work.face([...top, under(top.at(-1), normal), under(top[0], normal)]);
  }
  yield 'arch';

  // The parapets: two courses of stones right through the wall and a coping over them, along the lie of the road.
  const between = [-half + 0.62, half - 0.62];
  for (const side of [-1, 1]) {
    const line = side * (width / 2 + wall / 2);
    layWall(work, u => spot(u, line, deck(u)), between, { wall, parapet, long, seed: seed + side * 3 });
    // A pier at each end, down into the bank.
    for (const end of [-1, 1]) {
      const u = end * (half - 0.33);
      const { x, z } = at(u, line);
      const soil = ground(u, line);
      yield 'arch';
      layPillar(work, [x, z], Math.min(deck(end * half) - 1.2, soil - 0.4), deck(end * half) + parapet + 0.2, {
        wide: 0.72,
        deep: wall + 0.08,
        along,
        foot: soil,
        seed: end * 5 + side,
      });
    }
  }
  yield 'arch';
}

/**
 * A low wall along a road from `from` to `to`, `line(u)` giving the points of the road's height under it: two courses
 * of stones as thick as the `wall`, `parapet` tall to the top of the coping over them. With no `courses` it is the coping alone.
 */
export function layWall(work, line, [from, to], { wall, parapet, long, seed = 1, courses = 2 }) {
  const lid = 0.15;
  const base = -0.26;
  const tall = (parapet - lid - base) / 2;
  const row = (length, up, options, salt) => {
    if (!work.near) {
      const steps = Math.max(1, Math.round((to - from) / 3));
      return work.timber(
        Array.from({ length: steps + 1 }, (_, k) => moved(line(lerp(from, to, k / steps)), [0, 1, 0], up)),
        { ...options(0), seed: salt },
      );
    }
    let u = from;
    for (let k = 0; u < to - 0.02; k++) {
      let next = u + length * (0.7 + 0.6 * chance(k, salt));
      if (to - next < length * 0.45) next = to;
      const ends = [u + 0.008, next - 0.008].map(s => moved(line(s), [0, 1, 0], up));
      work.timber(ends, { ...options(k), seed: k * 3 + salt });
      u = next;
    }
  };
  if (work.near && courses) {
    // What shows between the stones, a little behind their faces.
    const steps = Math.max(1, Math.round((to - from) / 2));
    work.timber(
      Array.from({ length: steps + 1 }, (_, k) =>
        moved(line(lerp(from, to, k / steps)), [0, 1, 0], (base + parapet - lid) / 2),
      ),
      { wide: wall - 0.16, high: parapet - lid - base - 0.02, cut: 0, color: MORTAR, end: MORTAR, seed },
    );
  }
  for (let n = 0; n < courses; n++) {
    row(
      long,
      base + (n + 0.5) * tall,
      k => {
        const color = pick(STONES, k, n, seed);
        return { wide: wall - 0.05 - 0.035 * chance(k, n, seed), high: tall - 0.012, cut: 0, color, end: color };
      },
      seed + n * 7,
    );
  }
  row(
    long * 1.15,
    parapet - lid / 2,
    k => {
      const color = pick(COPING, k, seed);
      return {
        wide: wall + 0.1 + 0.03 * chance(k, seed),
        high: lid + 0.03 * chance(k, seed, 2),
        cut: 0.03,
        color,
        end: color,
      };
    },
    seed + 19,
  );
}

// --- Near and far ---------------------------------------------------------------------------------

/**
 * Two PartsBuilders, of the same thing `near` to and `simple`, as one object about (x, y, z), the simple one
 * drawn beyond `far` metres.
 */
export function* nearAndFar(near, simple, { x, y, z }, far) {
  const made = new THREE.LOD();
  for (const [k, parts] of [near, simple].entries()) {
    const mesh = yield* parts.meshSlices();
    yield 'near and far';
    mesh.geometry.translate(-x, -y, -z);
    yield 'near and far';
    mesh.geometry.computeBoundingSphere();
    mesh.visible = !k;
    made.addLevel(mesh, k ? far : 0, k ? 0.04 : 0);
  }
  made.position.set(x, y, z);
  return made;
}
