// What the things people have left in the swamp are made with: sawn boards that have greyed in the
// weather, each a tone of its own and darker towards its ends; round piles, dark and green where they stand in
// the water; corrugated sheets with a wave in them, rusting from their edges; pipe, rope and netting; and a
// drowned log. All of it carries its own normals and a colour at each corner (see Craft in
// rainforest-craft.js), so a whole cabin can be one mesh on the material the models have.
import * as THREE from 'three';
import { clamp, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { smoothColorMaterial } from '../build.js';
import { Craft, toneOf } from './rainforest-craft.js';

/** Boards that have stood out in all weathers for years. */
export const GREYED = ['#a09280', '#8f8270', '#aa9c87', '#867a69', '#988975'];
/** Heavy timber, out of the sun. */
export const HEAVY = ['#6c6052', '#625749', '#756859'];

const paint = new THREE.Color();
const shaded = new THREE.Color();
const [p1, p2, p3] = [0, 1, 2].map(() => new THREE.Vector3());
const pick = (list, random) => list[Math.floor(random() * list.length) % list.length];
const plus = (p, q, by = 1) => [p[0] + q[0] * by, p[1] + q[1] * by, p[2] + q[2] * by];
const between = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];

/** The matrix of a place { x, y, z, rx, ry, rz }, as a PartsBuilder takes it. */
function placed({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }) {
  return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
}

/** The six sides of a box, each its outward way and its corners. */
const SIDES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
].map(way => {
  const axis = way.findIndex(v => v !== 0);
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => {
    const corner = [...way];
    corner[u] = a * way[axis];
    corner[v] = b;
    return corner;
  });
  return { way, corners };
});

export class Timber extends Craft {
  constructor(random) {
    super();
    this.random = random;
  }

  /** A flat face through three or four corners, turned to look along `out`. Its colour is one tone, or `tone(out, x, y, z)`. */
  face(corners, out, tone) {
    p1.fromArray(corners[0]);
    p2.fromArray(corners[1]).sub(p1);
    p3.fromArray(corners[2]).sub(p1);
    const normal = p2.cross(p3).normalize();
    const list = normal.x * out[0] + normal.y * out[1] + normal.z * out[2] < 0 ? corners.toReversed() : corners;
    if (list !== corners) normal.negate();
    const facing = normal.toArray();
    const colors = list.map(at => (typeof tone === 'function' ? tone(paint, ...at) : paint.set(tone)).clone());
    for (let k = 1; k + 1 < list.length; k++)
      this.tri([list[0], list[k], list[k + 1]], facing, [colors[0], colors[k], colors[k + 1]]);
    return this;
  }

  /** A plain box `w` by `h` by `d`, as crisp as a PartsBuilder's, a little darker underneath. */
  box(w, h, d, at, tone, { skip = [] } = {}) {
    const frame = at.isMatrix4 ? at : placed(at);
    const half = [w / 2, h / 2, d / 2];
    const color = toneOf(tone);
    for (const { way, corners } of SIDES) {
      const axis = way.findIndex(v => v !== 0);
      if (skip.includes(`${way[axis] > 0 ? '+' : '-'}${'xyz'[axis]}`)) continue;
      const points = corners.map(c =>
        p1
          .set(c[0] * half[0], c[1] * half[1], c[2] * half[2])
          .applyMatrix4(frame)
          .toArray(),
      );
      const facing = p1
        .set(...way)
        .transformDirection(frame)
        .toArray();
      const own = color.clone().multiplyScalar(0.8 + 0.2 * smoothstep(facing[1], -0.9, 0.1));
      this.tri([points[0], points[1], points[2]], facing, own);
      this.tri([points[0], points[2], points[3]], facing, own);
    }
    return this;
  }

  /**
   * A sawn board `w` by `h` by `d`: the grey of old wood, no two alike, darker at its ends and
   * underneath, with a lighter or a darker streak to one side. It is cut along its longest side.
   */
  board(w, h, d, at, { tones = GREYED, light = 1 } = {}) {
    const { random } = this;
    const frame = at.isMatrix4 ? at : placed(at);
    const half = [w / 2, h / 2, d / 2];
    const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
    const tone = toneOf(pick(tones, random))
      .clone()
      .multiplyScalar((0.88 + random() * 0.22) * light);
    // Each of its eight corners has its own age.
    const worn = Array.from({ length: 8 }, () => 0.86 + random() * 0.22);
    for (const { way, corners } of SIDES) {
      const facing = p1
        .set(...way)
        .transformDirection(frame)
        .toArray();
      const under = 0.62 + 0.38 * smoothstep(facing[1], -0.8, 0.05);
      const cut = way[long] !== 0 ? 0.72 : 1;
      const made = corners.map(c => ({
        at: p1
          .set(c[0] * half[0], c[1] * half[1], c[2] * half[2])
          .applyMatrix4(frame)
          .toArray(),
        tone: tone
          .clone()
          .multiplyScalar(worn[(c[0] > 0 ? 1 : 0) + (c[1] > 0 ? 2 : 0) + (c[2] > 0 ? 4 : 0)] * under * cut),
      }));
      for (const [i, j, k] of [
        [0, 1, 2],
        [0, 2, 3],
      ])
        this.tri([made[i].at, made[j].at, made[k].at], facing, [made[i].tone, made[j].tone, made[k].tone]);
    }
    return this;
  }

  /** A squared timber from one point to another, `w` across and `h` deep. */
  beam(from, to, w, h, options) {
    const along = p1.fromArray(to).sub(p2.fromArray(from));
    const long = along.length();
    const middle = between(from, to, 0.5);
    const flat = Math.hypot(along.x, along.z);
    // Along its own Z, tipped up or down, and then turned.
    const frame = placed({
      x: middle[0],
      y: middle[1],
      z: middle[2],
      rx: -Math.atan2(along.y, flat),
      ry: flat < 1e-6 ? 0 : Math.atan2(along.x, along.z),
    });
    return this.board(w, h, long, frame, options);
  }

  /** A round stick, pipe or rope through `points`, `r` thick all the way or as the points say, in one tone. */
  line(points, r, tone, sides = 4) {
    const color = toneOf(tone);
    this.tube(
      points.map(p => [p[0], p[1], p[2], p[3] ?? r]),
      sides,
      (out, _x, _y, _z, normal) => out.copy(color).multiplyScalar(0.82 + 0.18 * smoothstep(normal[1], -0.7, 0.6)),
    );
    return this;
  }

  /**
   * A round pile from `bed` up to `top` over the water, whose face is at 0: green and nearly black where it stands in
   * it, pale and split above, its head worn round.
   */
  pile(x, z, bed, top, r = 0.15, { lean = 0.02, sides = 7 } = {}) {
    const { random } = this;
    const [dx, dz] = [(random() - 0.5) * lean * 2, (random() - 0.5) * lean * 2];
    const at = (y, wide) => [x + dx * y, y, z + dz * y, r * wide];
    const own = 0.9 + random() * 0.2;
    const [dry, wet, slime] = [toneOf(pick(GREYED, random)), toneOf('#3c352b'), toneOf('#5d6238')];
    const heights = [bed, 0.05, 0.28, 0.62].filter(y => y < top - 0.1);
    this.tube(
      [...heights.map((y, k) => at(y, [1.12, 1.1, 1.05, 1][k])), at(top - 0.05, 0.96), at(top, 0.74)],
      sides,
      (out, _px, y, _pz, _normal, _i, turn) => {
        out.copy(wet).lerp(slime, smoothstep(y, -0.02, 0.24) * 0.8);
        out.lerp(dry, smoothstep(y, 0.24, 0.62));
        return out.multiplyScalar(own * (0.84 + 0.24 * valueNoise(turn * 9 + x, z, 8341)));
      },
    );
    return this;
  }

  /**
   * Corrugated sheets laid side by side between four corners: along the eave from `a` to `b`, and along the ridge from
   * `c` over `a` to `d` over `b`. They face `out`, lie over each other by a wave, end a little unevenly, and rust
   * from their lower edges and where they are nailed. Below them are the boards they are nailed to.
   */
  tin(a, b, c, d, out, { sheet = 0.82, wave = 0.115, deep = 0.028, rust = 0.5, seed = 0, tone = '#a9afa8' } = {}) {
    const { random } = this;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const sheets = Math.max(1, Math.round(long / sheet));
    const waves = Math.max(2, Math.round(long / sheets / wave)) * 2;
    p1.fromArray(b).sub(p2.fromArray(a));
    p3.fromArray(c).sub(p2.fromArray(a));
    const normal = p1.cross(p3).normalize();
    if (normal.x * out[0] + normal.y * out[1] + normal.z * out[2] < 0) normal.negate();
    const up = normal.toArray();
    const steps = [0, 0.16, 0.52, 1];
    const [bright, dull, red, brown] = [toneOf(tone), toneOf('#878d85'), toneOf('#a5663f'), toneOf('#75452f')];
    for (let s = 0; s < sheets; s++) {
      const own = 0.9 + random() * 0.18;
      const old = clamp(rust + (random() - 0.5) * 0.9, 0, 1);
      const over = 0.012 * (s % 2) + 0.012;
      const slip = (random() - 0.5) * 0.035;
      const point = (i, t) => {
        const share = (s + (i / waves) * (s + 1 < sheets ? 1.04 : 1)) / sheets;
        const at = between(between(a, b, share), between(c, d, share), t === 0 ? slip : t);
        return plus(at, up, over + (i % 2 ? deep : -deep));
      };
      const colorAt = (i, t) => {
        const grain = valueNoise((s + i / waves) * 3.1 + seed, t * 2.4 + seed, 8351);
        const fine = valueNoise(s * 7.7 + i * 0.9, t * 7 + seed, 8353);
        paint.copy(bright).lerp(dull, grain * 0.7);
        const eaten = smoothstep(grain + (1 - smoothstep(t, 0, 0.4)) * 0.3 + (old - 0.5) * 0.9, 0.55, 1);
        paint.lerp(red, eaten * 0.85).lerp(brown, eaten * smoothstep(fine, 0.45, 0.9) * 0.8);
        return paint.multiplyScalar(own * (0.94 + fine * 0.12)).clone();
      };
      for (let i = 0; i < waves; i++)
        for (let r = 0; r + 1 < steps.length; r++) {
          const [t0, t1] = [steps[r], steps[r + 1]];
          const four = [point(i, t0), point(i + 1, t0), point(i + 1, t1), point(i, t1)];
          p1.fromArray(four[1]).sub(p2.fromArray(four[0]));
          p3.fromArray(four[3]).sub(p2.fromArray(four[0]));
          const lean = p1.cross(p3).normalize();
          const flip = lean.x * up[0] + lean.y * up[1] + lean.z * up[2] < 0;
          if (flip) lean.negate();
          const facing = lean.toArray();
          const tones = [colorAt(i, t0), colorAt(i + 1, t0), colorAt(i + 1, t1), colorAt(i, t1)];
          for (const [j, k, l] of flip
            ? [
                [0, 2, 1],
                [0, 3, 2],
              ]
            : [
                [0, 1, 2],
                [0, 2, 3],
              ])
            this.tri([four[j], four[k], four[l]], facing, [tones[j], tones[k], tones[l]]);
        }
    }
    // The boards under it, seen from below, and their edge along the eave.
    const down = up.map(v => -v);
    const [low, thick] = [-deep - 0.012, 0.05];
    const [ua, ub, uc, ud] = [a, b, c, d].map(p => plus(p, up, low));
    this.face([ua, ub, ud, uc], down, '#6a5c4b');
    this.face([ua, ub, plus(ub, up, thick), plus(ua, up, thick)], [out[0], -0.2, out[2]], '#8b7d69');
    return this;
  }

  /** A coil of rope lying flat at `at`: rings of it one on another, and its end let go. */
  coil([x, y, z], r, tone = '#c2ab7c', turns = 3) {
    for (let k = 0; k < turns; k++) {
      const own = r * (1 - 0.06 * k);
      this.line(
        Array.from({ length: 11 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2 + k;
          return [x + Math.cos(a) * own, y + 0.035 + k * 0.055, z + Math.sin(a) * own];
        }),
        0.034,
        k % 2 ? '#b39c6e' : tone,
        4,
      );
    }
    return this;
  }

  /** A ring of pipe or rope `r` across its half about `at`, standing across the X axis, or lying flat. */
  ring([x, y, z], r, thick, tone, { count = 16, sides = 4, flat = false } = {}) {
    const points = Array.from({ length: count + 1 }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return flat ? [x + Math.cos(a) * r, y, z + Math.sin(a) * r] : [x, y + Math.sin(a) * r, z + Math.cos(a) * r];
    });
    return this.line(points, thick, tone, sides);
  }

  /** A trap of wire netting on a frame, `w` by `h` by `d`, standing at `at` and turned by `turn`, its buoy on top of it. */
  trap(at, [w, h, d], turn, tone = '#7f8a7a') {
    const frame = placed({ x: at[0], y: at[1], z: at[2], ry: turn });
    const spot = (x, y, z) =>
      p1
        .set(x * w * 0.5, y * h, z * d * 0.5)
        .applyMatrix4(frame)
        .toArray();
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        this.line([spot(s, 0, t), spot(s, 1, t)], 0.016, tone, 3);
        for (const y of [0.02, 1]) {
          this.line([spot(-1, y, s), spot(1, y, s)], 0.016, tone, 3);
          this.line([spot(s, y, -1), spot(s, y, 1)], 0.016, tone, 3);
        }
      }
    // Its wires, a few each way, thin enough to look through.
    const wire = toneOf('#8d968a');
    const strand = (from, to, out) => {
      const [p, q] = [spot(...from), spot(...to)];
      const wide = 0.009;
      const side = Math.abs(p[1] - q[1]) > 0.1 ? [out[2], 0, -out[0]] : [0, 1, 0];
      this.leaf([plus(p, side, -wide), plus(p, side, wide), q], [out[0], 0.5, out[2]], wire);
    };
    for (const s of [-1, 1]) {
      for (const t of [-0.5, 0, 0.5]) {
        strand([t, 0, s], [t, 1, s], [0, 0, s]);
        strand([s, 0, t], [s, 1, t], [s, 0, 0]);
      }
      for (const y of [0.33, 0.66]) {
        strand([-1, y, s], [1, y, s], [0, 0, s]);
        strand([s, y, -1], [s, y, 1], [s, 0, 0]);
      }
    }
    return this;
  }

  /** A net hung over a rail from `from` to `to`, down to `drop` below it, in folds. */
  net(from, to, drop, out, tone = '#6f7f74') {
    const { random } = this;
    const [across, down] = [11, 5];
    const color = toneOf(tone);
    const ends = Array.from({ length: across + 1 }, () => drop * (0.75 + random() * 0.35));
    const spot = (i, j) => {
      const at = between(from, to, i / across);
      const fold = Math.sin(i * 2.1) * 0.05 + 0.05;
      return plus([at[0], at[1] + 0.05 - (ends[i] * j) / down, at[2]], out, 0.06 + (fold * j) / down);
    };
    const strand = (p, q) => {
      const wide = 0.011;
      const side = Math.abs(p[1] - q[1]) > 0.03 ? [out[2], 0, -out[0]] : [0, 1, 0];
      this.leaf([plus(p, side, -wide), plus(p, side, wide), plus(q, side, wide)], [out[0], 0.6, out[2]], color);
    };
    for (let i = 0; i < across; i++)
      for (let j = 0; j < down; j++) {
        // Diamonds, as a net hangs.
        strand(spot(i + (j % 2), j), spot(i + 1 - (j % 2), j + 1));
        if (i > 0) strand(spot(i - (j % 2 ? 0 : 0), j), spot(i, j + 1));
      }
    // The line it is made up on, with its floats.
    this.line([spot(0, 0), spot(across >> 1, 0), spot(across, 0)], 0.018, '#b9a679', 3);
    for (let i = 1; i < across; i += 2) this.egg(spot(i, 0), [0.05, 0.07, 0.05], '#d9853f', { detail: 0 });
    return this;
  }

  /** One mesh of it, moved by `matrix` first, if it was built somewhere else than where it stands. */
  mesh(matrix = null) {
    return runToEnd(this.meshSlices(matrix));
  }

  /** The same, a slice at a time (see core/slices.js). */
  *meshSlices(matrix = null) {
    if (matrix) this.moved(matrix);
    const mesh = new THREE.Mesh(yield* this.geometrySlices(), smoothColorMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/** Something put together from parts, taken in as it is: a geometry with colours, lit by its own normals or flat. */
export function takeIn(timber, geometry, matrix = new THREE.Matrix4()) {
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  return timber.take(geometry, matrix);
}

/**
 * The trunk of a cypress that fell long ago, lying along X with the water's face just under its middle: its foot
 * splayed at one end with the stubs of its roots, the other end broken off, a bough or two still standing up from
 * it. Its back is bleached and bare where the sun gets at it, with moss along its shady side.
 */
export function driftLog(random) {
  const log = new Timber(random);
  const [pale, grey, wet, moss] = ['#b8ab96', '#8b7f6e', '#41392e', '#7d8748'].map(toneOf);
  const bark = (out, x, y, z, normal, i = 0, turn = 0) => {
    const grain = valueNoise(turn * 13 + 3, x * 0.7, 8361);
    const patch = valueNoise(x * 1.1 + 5, z * 2 + y, 8363);
    out.copy(grey).lerp(pale, smoothstep(normal[1], 0, 0.7) * (0.45 + grain * 0.55));
    out.lerp(moss, smoothstep(patch + normal[2] * 0.25, 0.55, 0.72) * smoothstep(normal[1], -0.2, 0.3) * 0.85);
    return out.lerp(wet, 1 - smoothstep(y, -0.08, 0.08)).multiplyScalar(0.86 + grain * 0.22);
  };
  const along = [
    [-2.72, 0.03, 0.02, 0.44],
    [-2.45, 0.02, 0.0, 0.36],
    [-1.9, 0.0, -0.02, 0.29],
    [-0.8, 0.0, 0.03, 0.265],
    [0.5, 0.01, 0.0, 0.245],
    [1.7, 0.03, -0.04, 0.215],
    [2.45, 0.05, -0.02, 0.19],
  ];
  log.tube(along, 9, bark, {
    swell: (i, turn) => (i < 2 ? 0.16 : 0.05) * Math.sin(turn * Math.PI * 2 * (i < 2 ? 4 : 3) + i),
  });
  // Splinters where it broke.
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05;
    const r = 0.11 + (k % 2) * 0.04;
    const [y, z] = [0.05 + Math.sin(a) * r, Math.cos(a) * r - 0.02];
    log.tube(
      [
        [2.38, y, z, 0.05],
        [2.6 + random() * 0.24, y + 0.02, z, 0.008],
      ],
      4,
      (out, ...rest) => bark(out, ...rest).lerp(pale, 0.4),
    );
  }
  // The stubs of its roots, and of two boughs.
  for (const [from, to, r] of [
    [[-2.6, 0.2, 0.15], [-2.95, 0.72, 0.42], 0.1],
    [[-2.6, 0.25, -0.1], [-3.1, 0.55, -0.45], 0.11],
    [[-2.65, 0.05, 0.3], [-3.0, -0.1, 0.75], 0.1],
    [[-2.65, 0.0, -0.3], [-2.9, -0.25, -0.7], 0.1],
    [[1.15, 0.12, 0.08], [1.75, 1.05, 0.42], 0.075],
    [[0.2, 0.1, -0.12], [0.5, 0.55, -0.5], 0.06],
  ]) {
    const bend = between(from, to, 0.55);
    bend[1] += 0.06;
    log.tube(
      [
        [...from, r],
        [...bend, r * 0.72],
        [...to, r * 0.3],
      ],
      5,
      bark,
    );
  }
  return log.mesh();
}

/** The colour of a thing painted once, and flaking: `coat` where it has held, wood or rust where it has not. */
export function flaking(coat, bare, { gone = 0.4, fine = 2.6, seed = 0 } = {}) {
  const [on, off] = [toneOf(coat), toneOf(bare)];
  return (out, x, y, z) => {
    const patch = valueNoise(x * fine + seed, y * fine * 1.3 + z * fine * 0.8, 8371);
    const small = valueNoise(x * fine * 3.7, z * fine * 3.1 + y * 5 + seed, 8373);
    out.copy(on).multiplyScalar(0.92 + small * 0.16);
    return out.lerp(
      shaded.copy(off).multiplyScalar(0.8 + small * 0.4),
      smoothstep(patch * 0.75 + small * 0.35, 1 - gone, 1.12 - gone),
    );
  };
}
