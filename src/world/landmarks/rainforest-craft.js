// What the things that stand in the rainforest are made with, a triangle at a time: worn blocks of
// stone, bark and roots, moss that lies over an edge and hangs from it, ferns, creepers, crowns of leaves,
// shelves of fungus and thatch. Everything carries its own normals, round where it is round and crisp
// where it breaks, and a colour at every corner, so one mesh on a smooth material can hold all of it.
import * as THREE from 'three';
import { clamp, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { boundingSlices } from '../build.js';

const TAU = Math.PI * 2;

/** Tones as painted, each given a colour of its own once. */
const tones = new Map();
export const toneOf = hex => {
  if (!tones.has(hex)) tones.set(hex, new THREE.Color(hex));
  return tones.get(hex);
};

const MOSS = ['#7c9440', '#66823a', '#8fa24a', '#4d6a2e'].map(toneOf);
const LEAF = ['#5f8a3a', '#4c7a34', '#78a045', '#3b6530'].map(toneOf);

const [a, b, c, n] = [0, 1, 2, 3].map(() => new THREE.Vector3());
const paint = new THREE.Color();

/** The way the triangle `p`, `q`, `r` faces, as [x, y, z]. */
function faceOf(p, q, r) {
  a.fromArray(p);
  b.fromArray(q).sub(a);
  c.fromArray(r).sub(a);
  return n.crossVectors(b, c).normalize().toArray();
}

const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
const plus = (p, q, by = 1) => [p[0] + q[0] * by, p[1] + q[1] * by, p[2] + q[2] * by];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const unit = p => {
  const long = Math.hypot(...p) || 1;
  return [p[0] / long, p[1] / long, p[2] / long];
};

/**
 * The colour of old stone at a point that faces `ny` up: warm where it is dry, grey and then green where it
 * is wet, with pale lichen, dark streaks where the rain runs down it and moss on what lies flat. `height`
 * is how far it is over the ground.
 */
export function oldStone(out, x, y, z, ny, height, { moss = 1, seed = 0 } = {}) {
  const across = x + z * 0.83 + seed;
  const broad = valueNoise(across / 5.3, y / 3.4 + z / 11, 8301);
  const fine = valueNoise(across * 0.95, y * 0.8 + z * 0.4, 8303);
  const lichen = valueNoise(across * 2.1 + 7, y * 2.1 + z, 8307);
  const streak = smoothstep(valueNoise(across * 1.6, y * 0.17, 8311), 0.52, 0.8) * (1 - Math.abs(ny));
  out.copy(toneOf('#c3ac80')).lerp(toneOf('#9b9273'), smoothstep(broad, 0.3, 0.7));
  out.multiplyScalar(0.88 + fine * 0.24);
  out.lerp(toneOf('#e0d4ae'), smoothstep(lichen, 0.66, 0.82) * 0.5);
  out.lerp(toneOf('#5c4f38'), streak * 0.5);
  out.lerp(toneOf('#66724a'), (1 - smoothstep(height, 0.1, 1.5 + fine)) * 0.55);
  const grown = smoothstep(ny, 0.35, 0.8) * 0.95 + smoothstep(broad * 0.5 + fine * 0.6, 0.62, 0.8) * 0.55;
  if (moss > 0) out.lerp(MOSS[lichen > 0.55 ? 0 : 1], clamp(grown * moss, 0, 0.92));
  return out;
}

/** The colour of bark `turn` (0 to 1) of the way round a trunk, facing `ny` up: furrowed, and mossy on top. */
export function mossyBark(out, x, y, z, ny, { bark = '#7a6049', furrow = '#4b3a2c', moss = 0.6 } = {}) {
  const grain = valueNoise(x * 3.1 + z * 2.3, y * 0.7 + z * 1.1, 8317);
  const patch = valueNoise(x * 0.8 + 3, z * 0.8 + y * 0.45, 8321);
  out.copy(toneOf(bark)).lerp(toneOf(furrow), smoothstep(grain, 0.42, 0.75) * 0.75);
  const grown = smoothstep(ny + (patch - 0.5) * 1.1, 0.95 - moss, 1.35 - moss);
  return out.lerp(MOSS[patch > 0.55 ? 0 : 1], grown * 0.92);
}

export class Craft {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
  }

  get triangles() {
    return this.position.length / 9;
  }

  /** A triangle of points with a normal and a colour each, or one normal or one colour for all three. */
  tri(points, normals, colors) {
    for (let k = 0; k < 3; k++) {
      const normal = typeof normals[0] === 'number' ? normals : normals[k];
      const color = colors.isColor ? colors : colors[k];
      this.position.push(points[k][0], points[k][1], points[k][2]);
      this.normal.push(normal[0], normal[1], normal[2]);
      this.color.push(color.r, color.g, color.b);
    }
  }

  /** The same, seen from behind as well, where it is lit as its back. */
  leaf(points, normals, colors) {
    this.tri(points, normals, colors);
    const back = normal => [-normal[0] * 0.6, Math.abs(normal[1]) * 0.35 + 0.1, -normal[2] * 0.6];
    const [p, q, r] = points;
    const flip = list => (typeof list[0] === 'number' || list.isColor ? list : [list[0], list[2], list[1]]);
    const turned = typeof normals[0] === 'number' ? back(normals) : flip(normals).map(back);
    this.tri([p, r, q], turned, flip(colors));
  }

  /**
   * A round stem through `points`, each [x, y, z, r]. `color(out, x, y, z, normal, along, turn)` gives the colour at a
   * corner, and `swell(along, turn)` how much further out it stands there than round.
   */
  tube(points, sides, color, { swell = null, close = true, squash = 1 } = {}) {
    const rings = [];
    let across = null;
    points.forEach((p, i) => {
      const [before, after] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const along = unit([after[0] - before[0], after[1] - before[1], after[2] - before[2]]);
      // Carried on from ring to ring, so the stem does not twist.
      const guess = across ?? (Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
      const side = unit(cross(cross(along, guess), along));
      across = side;
      const over = cross(along, side);
      rings.push(
        Array.from({ length: sides }, (_, k) => {
          const turn = k / sides;
          const [cos, sin] = [Math.cos(turn * TAU), Math.sin(turn * TAU)];
          const out = unit(plus([side[0] * cos, side[1] * cos, side[2] * cos], over, sin * squash));
          const r = p[3] * (1 + (swell?.(i, turn) ?? 0));
          const at = [
            p[0] + (side[0] * cos + over[0] * sin * squash) * r,
            p[1] + (side[1] * cos + over[1] * sin * squash) * r,
            p[2] + (side[2] * cos + over[2] * sin * squash) * r,
          ];
          const tone = (typeof color === 'function' ? color(paint, ...at, out, i, turn) : paint.set(color)).clone();
          return { at, out, tone };
        }),
      );
    });
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let k = 0; k < sides; k++) {
        const [p, q] = [rings[i][k], rings[i][(k + 1) % sides]];
        const [r, s] = [rings[i + 1][k], rings[i + 1][(k + 1) % sides]];
        this.corners(p, q, r);
        this.corners(r, q, s);
      }
    }
    if (close) {
      for (const [ring, end, flip] of [
        [rings[0], points[0], true],
        [rings.at(-1), points.at(-1), false],
      ]) {
        const tip = { at: end.slice(0, 3), out: null, tone: ring[0].tone };
        for (let k = 0; k < sides; k++) {
          const [p, q] = [ring[k], ring[(k + 1) % sides]];
          const facing = [tip.at, ...(flip ? [q.at, p.at] : [p.at, q.at])];
          this.tri(facing, faceOf(...facing), [tip.tone, p.tone, q.tone]);
        }
      }
    }
    return rings;
  }

  /** A triangle of corners, each { at, out, tone }. */
  corners(p, q, r) {
    this.tri([p.at, q.at, r.at], [p.out, q.out, r.out], [p.tone, q.tone, r.tone]);
  }

  /**
   * A block of stone `w` by `h` by `d` about `at`, turned by `rx`, `ry` and `rz`, its edges worn round by about
   * `worn` metres and a corner or two of it broken off. `color(out, x, y, z, ny)` paints its corners and
   * `skip` names faces that are never seen ('-y', '+z').
   */
  block({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }, w, h, d, color, random, { worn = 0.13, skip = [] } = {}) {
    const half = [w / 2, h / 2, d / 2];
    const frame = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
    const tone = 0.93 + random() * 0.14;
    const cuts = Array.from({ length: 8 }, () => {
      const broken = random() < 0.16 ? 1.6 + random() * 1.8 : 0.6 + random() * 0.8;
      return [0, 1, 2].map(k => Math.min(half[k] * 0.62, worn * broken * (0.7 + random() * 0.6)));
    });
    const settle = Array.from({ length: 8 }, () => [0, 1, 2].map(() => (random() - 0.5) * worn * 0.5));
    const made = new Map();
    const point = (signs, axis) => {
      const corner = (signs[0] > 0 ? 1 : 0) + (signs[1] > 0 ? 2 : 0) + (signs[2] > 0 ? 4 : 0);
      const key = corner * 3 + axis;
      if (!made.has(key)) {
        const at = signs.map(
          (sign, k) =>
            sign * (k === axis ? half[k] : half[k] - cuts[corner][k]) + settle[corner][k] * (k === axis ? 1 : 0.4),
        );
        const out = signs.map((sign, k) => (k === axis ? sign : sign * 0.07));
        const placed = a.fromArray(at).applyMatrix4(frame).toArray();
        const facing = a.fromArray(out).transformDirection(frame).toArray();
        // Dirt gathers along its foot, and its edges are rubbed pale.
        const rubbed = signs[1] < 0 ? 0.8 : axis === 1 ? 1 : 1.08;
        const own = color(paint, ...placed, facing[1])
          .clone()
          .multiplyScalar(tone * rubbed);
        made.set(key, { at: placed, out: facing, tone: own });
      }
      return made.get(key);
    };
    const hidden = (axis, sign) => skip.includes(`${sign > 0 ? '+' : '-'}${'xyz'[axis]}`);
    const middle = [x, y, z];
    const face = (p, q, r) => {
      const facing = faceOf(p.at, q.at, r.at);
      const away = [0, 1, 2].reduce((sum, k) => sum + facing[k] * (p.at[k] + q.at[k] + r.at[k] - middle[k] * 3), 0);
      if (away >= 0) this.corners(p, q, r);
      else this.corners(p, r, q);
    };
    const signsOf = (axis, sign, u, v) => {
      const signs = [0, 0, 0];
      signs[axis] = sign;
      signs[(axis + 1) % 3] = u;
      signs[(axis + 2) % 3] = v;
      return signs;
    };
    for (let axis = 0; axis < 3; axis++) {
      const next = (axis + 1) % 3;
      for (const sign of [-1, 1]) {
        if (!hidden(axis, sign)) {
          const [p, q, r, s] = [
            [1, 1],
            [1, -1],
            [-1, -1],
            [-1, 1],
          ].map(([u, v]) => point(signsOf(axis, sign, u, v), axis));
          face(p, q, r);
          face(p, r, s);
        }
        for (const other of [-1, 1]) {
          if (hidden(axis, sign) || hidden(next, other)) continue;
          const ends = [-1, 1].map(w2 => signsOf(axis, sign, other, w2));
          const [p, q, r, s] = [point(ends[0], axis), point(ends[1], axis), point(ends[1], next), point(ends[0], next)];
          face(p, q, r);
          face(p, r, s);
        }
      }
    }
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        for (const sz of [-1, 1]) {
          if (hidden(0, sx) || hidden(1, sy) || hidden(2, sz)) continue;
          const signs = [sx, sy, sz];
          face(point(signs, 0), point(signs, 1), point(signs, 2));
        }
    return this;
  }

  /** A rounded lump about `at`, `radii` across its three halves, turned by `turn` ([rx, ry, rz]): a head, a paw, a boulder. */
  egg(at, radii, color, { turn = [0, 0, 0], detail = 2, lumps = 0, seed = 0 } = {}) {
    const shape = new THREE.IcosahedronGeometry(1, detail);
    const from = shape.attributes.position;
    const frame = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn, 'YXZ')).setPosition(...at);
    const corners = [];
    for (let i = 0; i < from.count; i++) {
      a.fromBufferAttribute(from, i);
      const lump = lumps ? 1 + (valueNoise(a.x * 2.1 + seed, a.y * 2.1 + a.z * 1.7, 8329) - 0.5) * 2 * lumps : 1;
      const out = b
        .set(a.x / radii[0], a.y / radii[1], a.z / radii[2])
        .normalize()
        .transformDirection(frame)
        .toArray();
      const place = a
        .set(a.x * radii[0] * lump, a.y * radii[1] * lump, a.z * radii[2] * lump)
        .applyMatrix4(frame)
        .toArray();
      const tone = (typeof color === 'function' ? color(paint, ...place, out[1]) : paint.set(color)).clone();
      corners.push({ at: place, out, tone });
    }
    for (let i = 0; i < corners.length; i += 3) this.corners(corners[i], corners[i + 1], corners[i + 2]);
    return this;
  }

  /**
   * Moss along an edge: it lies over the stone behind the edge and hangs down in front of it in ragged tongues, one
   * row over another. The edge runs from `from` to `to`, `out` is the way in front of it, `back` how far behind it
   * the moss reaches and `hang` how far down. With `far`, it hangs down behind as well, over a wall's other side.
   */
  drape(from, to, out, { back = 0.6, hang = 0.5, far = 0, thick = 0.1, random, tone = MOSS, step = 0.3 }) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const count = Math.max(2, Math.round(long / step));
    const side = unit([out[0], 0, out[2]]);
    const along = [side[2], 0, -side[0]];
    const flip = (to[0] - from[0]) * along[0] + (to[2] - from[2]) * along[2] < 0;
    const [start, end] = flip ? [to, from] : [from, to];
    // How thick it is and how far it reaches at each step along: nothing at either end.
    const fullAt = t => Math.sin(Math.PI * clamp(t * 0.94 + 0.03, 0, 1)) ** 0.5;
    const swell = Array.from({ length: count + 1 }, () => 0.7 + random() * 0.6);
    const spot = (t, away, high) => plus(plus(mix(start, end, t), side, away), [0, 1, 0], high);
    // The body of it, over the edge and flat on the stone.
    const row = i => {
      const t = i / count;
      const full = fullAt(t);
      const lift = thick * swell[i] * full;
      const dark = tone[3].clone().lerp(tone[1], 0.35 + swell[i] * 0.2);
      const reach = back * (0.75 + swell[count - i] * 0.25) * full;
      const make = (away, high, way) => ({
        at: spot(t, away, high),
        out: unit(plus([0, 1 - Math.abs(way), 0], side, way)),
        tone: dark,
      });
      const line = [
        make(0.07, -hang * 0.42 * swell[i] * full, 0.85),
        make(0.06, lift * 0.6, 0.5),
        make(-reach * 0.6, lift, 0),
      ];
      return [
        ...line,
        far ? make(-back - 0.07, lift * 0.4, -0.5) : make(-reach, 0, -0.2),
        ...(far ? [make(-back - 0.08, -far * 0.45 * full, -0.85)] : []),
      ];
    };
    for (let i = 0; i < count; i++) {
      const [p, q] = [row(i), row(i + 1)];
      for (let k = 0; k + 1 < p.length; k++) {
        this.corners(p[k], q[k], p[k + 1]);
        this.corners(p[k + 1], q[k], q[k + 1]);
      }
    }
    // Its tongues, each a leaf's shape with a light of its own: from the edge down, and on top out towards it.
    const tongue = (t, away, high, length, wide, way) => {
      const at = spot(t, away, high);
      const lean = (random() - 0.5) * 0.5;
      const down = way * (0.86 + random() * 0.2);
      const tip = plus(
        plus(plus(at, along, lean * length), side, Math.sqrt(Math.max(0.02, 1 - down * down)) * length),
        [0, -1, 0],
        down * length,
      );
      const half = plus(plus(mix(at, tip, 0.45), side, 0.035), [0, 1, 0], 0.03 * (1 - way));
      const [l, r] = [plus(half, along, -wide), plus(half, along, wide)];
      const light = tone[Math.floor(random() * 3)].clone().multiplyScalar(0.86 + random() * 0.3);
      const root = light.clone().lerp(tone[3], 0.65);
      const facing = unit(
        plus(plus([0, 1.05 - way * 0.75, 0], side, 0.25 + way * 0.55), along, (random() - 0.5) * 0.7),
      );
      this.tri([at, l, tip], facing, [root, light, light]);
      this.tri([at, tip, r], facing, [root, light, light]);
    };
    for (let i = 0; i < count * 2; i++) {
      const t = (i + 0.2 + random() * 0.6) / (count * 2);
      const full = fullAt(t);
      tongue(t, 0.09, -hang * 0.3 * full, hang * (0.35 + random() * 0.75) * full, 0.09 + random() * 0.05, 1);
      tongue(t, 0.05, thick * 0.6 * full, hang * (0.3 + random() * 0.4) * full, 0.1 + random() * 0.05, 0.92);
      if (i % 2)
        tongue(t, -back * (0.35 + random() * 0.4) * full, thick * full + 0.01, 0.22 + random() * 0.16, 0.1, 0.12);
    }
    return this;
  }

  /** A fern: `count` arching fronds `size` long from `at`, leaning out towards `lean` ([x, z]). */
  fern(at, size, random, { count = 7, pairs = 5, lean = [0, 0], tone = LEAF, droop = 0.75, narrow = 0.2 } = {}) {
    const start = random() * TAU;
    for (let f = 0; f < count; f++) {
      const angle = start + ((f + random() * 0.4) / count) * TAU;
      const way = unit([Math.cos(angle) + lean[0], 0, Math.sin(angle) + lean[1]]);
      const long = size * (0.75 + random() * 0.4);
      const rise = 0.7 + random() * 0.45;
      const point = t => [
        at[0] + way[0] * long * t * (1 - 0.18 * t),
        at[1] + long * (rise * t - droop * 1.25 * t * t),
        at[2] + way[2] * long * t * (1 - 0.18 * t),
      ];
      const side = [-way[2], 0, way[0]];
      const light = tone[Math.floor(random() * 3)];
      for (let i = 0; i < pairs; i++) {
        const [t0, t1] = [i / pairs + 0.08, (i + 1.2) / pairs].map(t => Math.min(1, t));
        const [p, q] = [point(t0), point(t1)];
        const reach = long * narrow * Math.sin(Math.PI * Math.min(0.95, 0.24 + (0.74 * (i + 0.4)) / pairs)) * 1.15;
        const shade = tone[3].clone().lerp(light, smoothstep(t0, 0, 0.5));
        for (const s of [-1, 1]) {
          const tip = plus(plus(point(Math.min(1.05, t1 + 0.1)), side, s * reach), [0, -1, 0], reach * 0.25);
          const facing = unit([way[0] * 0.25 + side[0] * s * 0.3, 1, way[2] * 0.25 + side[2] * s * 0.3]);
          this.leaf(s > 0 ? [p, tip, q] : [p, q, tip], facing, shade);
        }
      }
    }
    return this;
  }

  /**
   * Creeper on a wall that faces `out`: leaves in a ragged sheet from `from` to `to` along its top, hanging as far as `hang`
   * down it. `lie(p)` moves a point onto the wall, if it is not flat.
   */
  creeper(from, to, out, { hang = 1.5, every = 0.34, size = 0.24, random, tone = LEAF, lie = p => p }) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const side = unit([out[0], 0, out[2]]);
    const along = [-side[2], 0, side[0]];
    const columns = Math.max(2, Math.round(long / every));
    for (let i = 0; i < columns; i++) {
      const top = mix(from, to, (i + random() * 0.7) / columns);
      const drop = hang * (0.25 + random() ** 1.5 * 0.95);
      for (let down = random() * 0.15; down < drop; down += every * (0.65 + random() * 0.5)) {
        const at = lie(
          plus(plus(plus(top, along, (random() - 0.5) * every * 1.4), side, 0.05 + random() * 0.1), [0, -1, 0], down),
        );
        const r = size * (0.7 + random() * 0.7) * (1 - (down / drop) * 0.35);
        const swing = (random() - 0.5) * 1.3;
        const tip = plus(
          plus(plus(at, along, Math.sin(swing) * r), [0, -1, 0], Math.cos(swing) * r * 1.2),
          side,
          r * 0.35,
        );
        const [cx, cy] = [Math.cos(swing) * r * 0.62, Math.sin(swing) * r * 0.62];
        const half = plus(mix(at, tip, 0.34), side, r * 0.12);
        const [left, right] = [
          plus(plus(half, along, -cx), [0, -1, 0], cy * -1),
          plus(plus(half, along, cx), [0, -1, 0], cy),
        ];
        const facing = [side[0] * 0.75, 0.62, side[2] * 0.75];
        const shade = tone[Math.floor(random() * 3)].clone().multiplyScalar(0.72 + random() * 0.4);
        const lighter = shade.clone().multiplyScalar(1.22);
        const seen = faceOf(at, left, tip);
        const turned = seen[0] * side[0] + seen[2] * side[2] < 0;
        const [l, r2] = turned ? [right, left] : [left, right];
        this.tri([at, l, tip], unit(plus(facing, along, -0.3)), [shade, lighter, lighter]);
        this.tri([at, tip, r2], unit(plus(facing, along, 0.3)), [shade, lighter, shade]);
      }
    }
    return this;
  }

  /**
   * A crown of leaves: ragged clusters over each of `clumps`, [x, y, z, r], pale on top and dark beneath and inside,
   * all lit as one round shape about `middle`. A tuft of a few leaves does without its dark `core`.
   */
  crown(clumps, middle, random, { leaves = 34, size = 0.42, flat = 0.72, tone = LEAF, core = true } = {}) {
    const low = Math.min(...clumps.map(([, y, , r]) => y - r * flat));
    const high = Math.max(...clumps.map(([, y, , r]) => y + r * flat));
    const lit = (at, own) => {
      const whole = unit([at[0] - middle[0], (at[1] - middle[1]) * 1.2 + 0.4, at[2] - middle[2]]);
      return unit(plus(own, whole, 0.8));
    };
    for (const [x, y, z, r] of clumps) {
      const light = tone[Math.floor(random() * 3)];
      const shadeAt = (at, up) => {
        const height = (at[1] - low) / (high - low);
        return tone[3]
          .clone()
          .multiplyScalar(0.85)
          .lerp(light, clamp(0.42 + up * 0.4 + height * 0.36, 0, 1));
      };
      // What is behind the leaves, dark.
      if (core)
        this.egg(
          [x, y, z],
          [r * 0.8, r * flat * 0.78, r * 0.8],
          (out, px, py) => out.copy(tone[3]).multiplyScalar(py > y ? 1.05 : 0.92),
          {
            detail: 1,
            lumps: 0.12,
            seed: x + z,
          },
        );
      for (let k = 0; k < leaves; k++) {
        // Spread evenly over the ball, a little ragged.
        const up = 1 - (2 * (k + 0.5)) / leaves;
        const angle = k * 2.39996 + random() * 0.5;
        const round = Math.sqrt(1 - up * up);
        const own = [Math.cos(angle) * round, up, Math.sin(angle) * round];
        const at = [x + own[0] * r * 0.74, y + own[1] * r * flat * 0.74, z + own[2] * r * 0.74];
        const long = r * size * (0.85 + random() * 0.6);
        // Each points out and hangs a little.
        const way = unit([
          own[0] + (random() - 0.5) * 0.6,
          own[1] * 0.6 - 0.28 + random() * 0.2,
          own[2] + (random() - 0.5) * 0.6,
        ]);
        const side = unit(cross(way, own[1] > 0.9 ? [1, 0, 0] : [0, 1, 0]));
        const over = cross(side, way);
        const tip = plus(at, way, long * 1.35);
        const mid = plus(plus(at, way, long * 0.5), over, long * 0.16);
        const [l, s] = [
          plus(plus(at, way, long * 0.55), side, -long * 0.52),
          plus(plus(at, way, long * 0.5), side, long * 0.55),
        ];
        const [dark, pale] = [shadeAt(at, own[1]), shadeAt(tip, own[1] + 0.25)];
        const facing = lit(at, own);
        const lift = (p, by) => unit(plus(facing, p, by));
        for (const [p, q, t, by] of [
          [at, mid, l, -0.35],
          [mid, tip, l, -0.35],
          [at, s, mid, 0.35],
          [mid, s, tip, 0.35],
        ])
          this.leaf([p, q, t], lift(side, by), [
            p === at ? dark : pale,
            q === tip ? pale : dark,
            t === tip ? pale : dark,
          ]);
      }
    }
    return this;
  }

  /** A shelf of fungus out from a trunk at `at` towards `out` ([x, z]), `r` across its half, banded brown to a pale rim. */
  shelf(at, out, r, { thick = 0.05, tones: shades = ['#8a5a30', '#cf9650', '#f3deb0'] } = {}) {
    const way = unit([out[0], 0, out[1]]);
    const side = [way[2], 0, -way[0]];
    const sides = 8;
    const ring = (reach, high) =>
      Array.from({ length: sides + 1 }, (_, k) => {
        const angle = (k / sides) * Math.PI;
        return plus(
          plus(plus(at, side, -Math.cos(angle) * r * reach), way, Math.sin(angle) * r * reach * 0.9),
          [0, 1, 0],
          high,
        );
      });
    const [inner, outer, under] = [ring(0.55, 0.035), ring(1, 0), ring(0.95, -thick)];
    const middle = plus(at, [0, 1, 0], 0.06);
    const foot = plus(at, [0, 1, 0], -thick * 2.4);
    const [brown, tan, pale] = shades.map(toneOf);
    const dim = pale.clone().multiplyScalar(0.72);
    const up = unit([way[0] * 0.25, 1, way[2] * 0.25]);
    for (let k = 0; k < sides; k++) {
      this.tri([middle, inner[k], inner[k + 1]], up, [brown, tan, tan]);
      this.tri([inner[k], outer[k], inner[k + 1]], up, [tan, pale, tan]);
      this.tri([inner[k + 1], outer[k], outer[k + 1]], up, [tan, pale, pale]);
      const rim = unit([outer[k][0] - at[0], 0.1, outer[k][2] - at[2]]);
      this.tri([outer[k], under[k], outer[k + 1]], rim, pale);
      this.tri([outer[k + 1], under[k], under[k + 1]], rim, pale);
      this.tri([foot, under[k + 1], under[k]], [way[0] * 0.4, -0.9, way[2] * 0.4], dim);
    }
    return this;
  }

  /** Takes in a geometry that has normals and colours of its own, placed by `matrix`. */
  take(geometry, matrix) {
    return runToEnd(this.takeSlices(geometry, matrix));
  }

  /** The same, a slice at a time (see core/slices.js). */
  *takeSlices(geometry, matrix) {
    const { position, normal, color, index } = { ...geometry.attributes, index: geometry.index };
    for (let k = 0; k < (index ?? position).count; k++) {
      if (k % 6000 === 5999) yield 'taking';
      const i = index ? index.getX(k) : k;
      a.fromBufferAttribute(position, i).applyMatrix4(matrix);
      this.position.push(a.x, a.y, a.z);
      a.fromBufferAttribute(normal, i).transformDirection(matrix);
      this.normal.push(a.x, a.y, a.z);
      this.color.push(color.getX(i), color.getY(i), color.getZ(i));
    }
    return this;
  }

  /** Moves everything made so far (or from triangle `first` on) by `matrix`. */
  moved(matrix, first = 0) {
    for (let i = first * 9; i < this.position.length; i += 3) {
      a.fromArray(this.position, i).applyMatrix4(matrix).toArray(this.position, i);
      a.fromArray(this.normal, i).transformDirection(matrix).toArray(this.normal, i);
    }
    return this;
  }

  geometry() {
    return runToEnd(this.geometrySlices());
  }

  /** The same, a slice at a time (see core/slices.js). */
  *geometrySlices() {
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
      yield 'crafted';
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(this[name], 3));
    }
    yield 'crafted';
    yield* boundingSlices(geometry);
    return geometry;
  }
}
