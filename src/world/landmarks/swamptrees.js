// The three trees in the swamp that stand each in a place of its own: the oldest cypress of all, on a foot
// drawn out into buttresses with a hollow in it, its top broken off in some storm; the oak that holds a
// skiff in its fork; and the young tree that has come up through the bed of the sunken pickup. They are put
// together as the rainforest's trees are (see Growth in rainforest-plants.js), but each is one mesh with its
// leaves painted in the colour they have, so that its image in the water can be drawn from the same shape.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { addCrown } from '../trees.js';
import { Growth, lobesOf, mix, paint, ringOf, times } from './rainforest-plants.js';

const CYPRESS = paint('#ab9b86');
const PALE = paint('#c2b5a1');
const FURROW = paint('#7d6f5e');
const MOSSY = paint('#858566');
const WET = paint('#453b30');
const OAK = paint('#85786a');
const HANGING = paint('#a3a690');
const RESURRECTION = paint('#74883f');

/** How light the back of a leaf is beside its front, with the light coming through it. */
const BACK = 0.78;

class OldTree extends Growth {
  constructor(seed) {
    super();
    this.random = createRandom(seed);
    /** The triangles that are single sheets, seen from both sides: [first, last). */
    this.thin = [];
  }

  /** Whatever `make` adds is thin, and can be seen from behind. */
  sheets(make) {
    const from = this.count;
    make();
    this.thin.push([from, this.count]);
    return this;
  }

  /** A crown over `lobes`, all lit as one about `middle`. */
  leafy(lobes, middle, look) {
    return runToEnd(this.leafySlices(lobes, middle, look));
  }

  /** The same, a slice at a time (see core/slices.js). */
  *leafySlices(lobes, middle, look) {
    addCrown(this, this.random, lobes, middle, { lumpy: 0.14, deep: look.deep ?? 0.6 });
    const from = this.count;
    yield* this.leavesSlices(this.random, lobes, middle, look);
    this.thin.push([from, this.count]);
    return this;
  }

  /**
   * A trunk through `rows` of [height, how far out its ridges are, and the hollows between them, x, z], with `ridges`
   * of them round it, no two as broad or as long: every ridge is rounded, and every hollow dark. With `open`, two of them
   * stand well apart with a hollow between them that looks along +X.
   */
  buttressed(ridges, rows, color, open = false) {
    const { random } = this;
    const own = Array.from({ length: ridges }, () => ({
      long: 0.84 + random() * 0.34,
      turn: (random() - 0.5) * 0.35,
    }));
    if (open)
      for (const [n, way] of [
        [0, 1],
        [ridges - 1, -1],
      ])
        own[n] = { long: 1.04, turn: way * 0.42 };
    const [ridgeTop, hollowTop] = [rows[1][1], rows[1][2]];
    const rings = rows.map(([y, ridge, hollow, cx = 0, cz = 0]) => {
      const drawn = Math.min(1, (ridge - hollow) / (ridgeTop - hollowTop));
      return Array.from({ length: ridges * 4 }, (_, k) => {
        const n = k >> 2;
        const part = k % 4;
        const next = (n + 1) % ridges;
        // On its ridge, down its flank, in the hollow, and up the next one's flank.
        const reach = ridge * lerp(1, own[part === 3 ? next : n].long, drawn);
        const out = [reach, lerp(hollow, reach, 0.62), hollow, lerp(hollow, reach, 0.62)][part];
        const turn = [own[n].turn, own[n].turn * 0.7, (own[n].turn + own[next].turn) / 2, own[next].turn * 0.7][part];
        const a =
          ((k + (open ? 2 : 0) + turn * 2 * drawn + [0, -0.3 * drawn, 0, 0.3 * drawn][part]) / (ridges * 4)) *
          Math.PI *
          2;
        const deep = part === 2 ? drawn : part === 0 ? -0.18 * drawn : 0.35 * drawn;
        const [x, z] = [cx + Math.cos(a) * out, cz + Math.sin(a) * out];
        return this.corner(x, y, z, times(color(y, a, k), 1 - 0.42 * deep), 0);
      });
    });
    for (let i = 0; i + 1 < rings.length; i++) this.band(rings[i], rings[i + 1]);
    return this;
  }

  /** A bough through `points`, each [x, y, z, r], with moss along its back if `mossy`. */
  bough(points, color, { sides = 6, mossy = 0 } = {}) {
    this.stem(
      points.map(([x, y, z, r], k) => ({
        x,
        y,
        z,
        r,
        color: mossy ? mix(color, RESURRECTION, mossy * (0.35 + 0.3 * (k % 2))) : times(color, k % 2 ? 1.05 : 0.95),
      })),
      sides,
      this.random,
    );
    return this;
  }

  /** Grey moss hanging from (x, y, z): a few strands side by side, the longest `long` metres, ragged and thin at their ends. */
  hanging(x, y, z, long, wide) {
    const { random } = this;
    const count = 2 + Math.floor(random() * 2);
    for (let k = 0; k < count; k++) {
      const a = random() * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [bx, bz] = [x + (random() - 0.5) * wide * 1.8, z + (random() - 0.5) * wide * 1.8];
      const length = long * (k ? 0.35 + random() * 0.5 : 1);
      const half = wide * (0.32 + random() * 0.3);
      const color = times(HANGING, 0.7 + random() * 0.4);
      const lean = [c * 0.3, 0.75, s * 0.3, 0.85];
      const sway = (random() - 0.5) * 0.35;
      const at = (across, down, tone) =>
        this.corner(
          bx + c * across * half + sway * down * down,
          y - length * down,
          bz + s * across * half + sway * down * down,
          times(color, tone),
          0,
          lean,
        );
      const rows = [
        [at(-0.4, -0.03, 0.72), at(0.45, -0.03, 0.75)],
        [at(-0.95, 0.22 + random() * 0.1, 0.98), at(0.8, 0.16 + random() * 0.1, 1.04)],
        [at(-0.35, 0.58 + random() * 0.1, 1), at(0.55, 0.5 + random() * 0.12, 1.06)],
      ];
      for (let i = 0; i < 2; i++) {
        const [[p, q], [r, t]] = [rows[i], rows[i + 1]];
        this.triangle(p, r, q).triangle(q, r, t);
      }
      this.triangle(rows[2][0], at(0.05 + (random() - 0.5) * 0.5, 1, 0.9), rows[2][1]);
    }
    return this;
  }

  /** Moss hanging from under the lobes of a crown, `each` to a lobe. */
  hung(lobes, each, [short, long], wide) {
    const { random } = this;
    for (const { x, y, z, r, tall } of lobes)
      for (let k = 0; k < each; k++) {
        const a = random() * Math.PI * 2;
        const out = r * (0.3 + random() * 0.6);
        const under = y - r * tall * (0.75 - 0.5 * (out / r) ** 2);
        this.hanging(x + Math.cos(a) * out, under, z + Math.sin(a) * out, lerp(short, long, random() ** 1.7), wide);
      }
    return this;
  }

  /** A knee of a cypress: a smooth peg with a waist and a round pale head, standing up out of the water. */
  knee(x, z, high, foot = -0.7) {
    const { random } = this;
    const [lx, lz] = [(random() - 0.5) * 0.22 * high, (random() - 0.5) * 0.22 * high];
    const r = 0.1 + high * 0.075;
    this.stem(
      [
        { x, y: foot, z, r: r * 2.3, color: WET },
        { x: x + lx * 0.1, y: 0.12, z: z + lz * 0.1, r: r * 1.7, color: mix(WET, MOSSY, 0.55) },
        { x: x + lx * 0.5, y: high * 0.52, z: z + lz * 0.5, r, color: CYPRESS },
        { x: x + lx, y: high * 0.86, z: z + lz, r: r * 0.86, color: times(PALE, 0.96) },
        { x: x + lx, y: high * 0.985, z: z + lz, r: r * 0.45, color: PALE },
        { x: x + lx, y: high, z: z + lz, r: 0.01, color: PALE },
      ],
      6,
      random,
    );
    return this;
  }

  /** The finished shape, its leaves in `tint`: every corner with its own place, normal and colour, and what is thin given a back. */
  painted(tint) {
    return runToEnd(this.paintedSlices(tint));
  }

  /** The same, a slice at a time (see core/slices.js). */
  *paintedSlices(tint) {
    const { position, normal, color, tinted } = (yield* this.geometrySlices()).attributes;
    yield 'painted';
    const leaf = new THREE.Color(tint).toArray();
    const thin = this.thin.reduce((sum, [from, to]) => sum + to - from, 0);
    const total = (position.count / 3 + thin) * 9;
    const [places, facings, colors] = [0, 1, 2].map(() => new Float32Array(total));
    let n = 0;
    const put = (i, light) => {
      for (let k = 0; k < 3; k++) {
        places[n] = position.array[i * 3 + k];
        facings[n] = normal.array[i * 3 + k];
        colors[n++] = color.array[i * 3 + k] * light * (tinted.array[i] ? leaf[k] : 1);
      }
    };
    for (let i = 0; i < position.count; i++) {
      if (i % 20000 === 19999) yield 'painted';
      put(i, 1);
    }
    yield 'painted';
    for (const [from, to] of this.thin) for (let t = from; t < to; t++) for (const k of [0, 2, 1]) put(t * 3 + k, BACK);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(facings, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();
    yield 'painted';
    return geometry;
  }
}

/** The bark of the giant `y` metres up it: wet and dark at the water, green over that, and then pale and furrowed, in long streaks. */
function giantBark(y, a, k) {
  const streak = valueNoise(a * 5.3, y * 0.13, 8381);
  const fine = valueNoise(k * 1.7, y * 0.6, 8383);
  const dry = mix(mix(FURROW, CYPRESS, smoothstep(streak, 0.2, 0.55)), PALE, smoothstep(streak, 0.55, 0.85) * 0.8);
  const green = mix(dry, MOSSY, (1 - smoothstep(y, 1, 6)) * 0.75);
  return times(mix(WET, green, smoothstep(y + fine * 0.5, 0.3, 1.25)), 0.9 + fine * 0.2);
}

/**
 * The oldest cypress, seven metres round its foot and with its foot at the origin: its hollow looks along +X. A few
 * great boughs are held out level from the top of it, each under a flat tier of leaves of its own; two are dead.
 */
export function* giantTreeSlices() {
  const tree = new OldTree(7551);
  const { random } = tree;
  tree.buttressed(
    9,
    [
      [-1.2, 3.55, 2.2],
      [0.25, 3.4, 2.1],
      [0.9, 2.85, 1.9],
      [1.9, 2.25, 1.65, 0.05],
      [3.4, 1.8, 1.42, 0.1],
      [5.6, 1.48, 1.26, 0.18],
      [9, 1.24, 1.12, 0.3],
      [13.5, 1.08, 1.0, 0.42],
      [18, 0.92, 0.85, 0.58],
      [22, 0.74, 0.66, 0.78],
      [23.6, 0.62, 0.52, 0.88],
    ],
    giantBark,
    true,
  );
  yield 'giant';
  // Its broken top: what is left of the shell stands up in splinters round a dark heart.
  tree.fan(
    tree.corner(0.88, 23.1, 0, paint('#3a3028'), 0),
    Array.from({ length: 9 }, (_, k) => {
      const a = (k / 9) * Math.PI * 2;
      return tree.corner(0.88 + Math.cos(a) * 0.6, 23.5, Math.sin(a) * 0.6, paint('#4b4035'), 0);
    }),
  );
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const high = 0.5 + random() * 1.7 * (c > 0 ? 1 : 0.45);
    const wide = 0.2 + random() * 0.08;
    tree.stem(
      [
        { x: 0.88 + c * 0.54, y: 23.2, z: s * 0.54, r: wide, color: CYPRESS },
        { x: 0.88 + c * 0.55, y: 23.7 + high * 0.45, z: s * 0.55, r: wide * 0.7, color: PALE },
        { x: 0.88 + c * 0.5, y: 23.7 + high, z: s * 0.5, r: 0.02, color: PALE },
      ],
      4,
      random,
    );
  }
  // [how high it leaves the trunk, which way it goes, how far out, how much it rises, whether it is dead].
  const boughs = [
    [11.4, 3.5, 4.6, 0.5, true],
    [12.8, 0.35, 6.2, 1.3],
    [14.4, 2.55, 5.6, 1.5],
    [15.9, 4.45, 6.3, 1.1],
    [17.4, 1.45, 5.4, 1.6],
    [18.6, 5.65, 5.0, 1.5],
    [20.1, 3.35, 4.7, 1.5],
    [20.9, 0.7, 3.2, 0.7, true],
    [21.8, 4.9, 3.6, 1.5],
    [22.3, 1.9, 3.3, 1.7],
  ];
  const lobes = [];
  for (const [y, turn, out, rise, dead] of boughs) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const lean = 0.88 * (y / 23.6);
    const spot = (t, up, aside = 0) => [lean + c * out * t - s * aside, y + rise * up, s * out * t + c * aside];
    const bend = (random() - 0.5) * 1.2;
    const color = dead ? times(PALE, 1.06) : CYPRESS;
    tree.bough(
      [
        [...spot(0.05, -0.35), 0.44],
        [...spot(0.3, 0.05, bend * 0.4), 0.3],
        [...spot(0.62, 0.3, bend), 0.21],
        [...spot(dead ? 0.85 : 1, dead ? 0.8 : 0.85, bend * 0.6), dead ? 0.07 : 0.1],
      ],
      color,
    );
    // Its forks, each bough's own way.
    for (const [from, aside, far] of [
      [0.42, 1.7, 0.72],
      [0.6, -1.6, 0.95],
    ]) {
      const [p, q] = [spot(from, 0.18, bend * 0.7), spot(far, dead ? 0.9 : 0.72, aside)];
      tree.bough(
        [
          [...p, 0.15],
          [...mix(p, q, 0.55).map((v, k) => (k === 1 ? v + 0.12 : v)), 0.1],
          [...q, 0.04],
        ],
        color,
        {
          sides: 5,
        },
      );
    }
    if (dead) {
      for (let k = 0; k < 4; k++)
        tree.sheets(() => tree.hanging(...spot(0.35 + k * 0.17, 0.25), 0.8 + random() * 1.8, 0.24));
      continue;
    }
    const own = lobesOf([
      [1.35 + random() * 0.25, ...spot(0.98, 1.05, bend * 0.5), 0.42],
      [1.2 + random() * 0.2, ...spot(0.74, 1.0, 1.65), 0.42],
      [1.2 + random() * 0.2, ...spot(0.9, 1.0, -1.5), 0.42],
      [1.0, ...spot(0.5, 0.95, -0.6), 0.45],
      [0.85, ...spot(1.12, 0.85, 1.1), 0.45],
    ]);
    lobes.push(...own);
  }
  yield 'giant';
  lobes.push(
    ...lobesOf([
      [1.15, 1.3, 23.6, 0.9, 0.5],
      [1.0, 0.2, 24.3, -0.7, 0.55],
    ]),
  );
  yield* tree.leafySlices(lobes, [0.6, 15.5, 0], { count: 2500, size: 0.6, loose: 1.6, skirt: -0.8, deep: 0.58 });
  yield 'giant';
  tree.sheets(() => tree.hung(lobes, 3, [0.8, 4.2], 0.42));
  // Its knees, in a ring round it, taller than any other tree's. None stands before the hollow.
  for (let k = 0; k < 30; k++) {
    const a = k * 2.399;
    const r = 3.75 + random() * 1.9;
    yield 'giant';
    if (Math.cos(a) > 0.84) continue;
    tree.knee(Math.cos(a) * r, Math.sin(a) * r, 0.55 + random() ** 1.6 * 1.35);
  }
  return yield* tree.paintedSlices(new THREE.Color().setHSL(0.205, 0.4, 0.38));
}

/** The oak with the skiff in it, its foot at the origin: a short thick trunk that parts into three low, a wide round crown over them, and moss from every bough. */
export function* boatOakSlices() {
  const tree = new OldTree(7541);
  tree.buttressed(
    6,
    [
      [-1.2, 1.5, 1.05],
      [0.2, 1.35, 0.95],
      [0.9, 1.0, 0.82],
      [1.9, 0.82, 0.72, 0.05],
      [2.8, 0.86, 0.74, 0.02],
      [3.5, 0.62, 0.5, 0],
    ],
    (y, a, k) => {
      const grain = valueNoise(k * 1.3, y * 0.9, 8387);
      const dry = mix(times(OAK, 0.82), times(OAK, 1.12), grain);
      return mix(WET, mix(dry, MOSSY, (1 - smoothstep(y, 0.8, 3)) * 0.7), smoothstep(y, 0.15, 0.8));
    },
  );
  // Its three great limbs, low and nearly level before they turn up, and what grows from each.
  const limbs = [
    [
      [0.2, 2.7, 0.05, 0.56],
      [1.5, 3.9, 0.35, 0.44],
      [2.9, 5.1, 0.6, 0.34],
      [3.6, 7.2, 1.2, 0.2],
      [3.9, 8.9, 1.5, 0.08],
    ],
    [
      [2.6, 4.8, 0.5, 0.26],
      [4.2, 5.7, -0.4, 0.19],
      [5.9, 6.8, -1.2, 0.08],
    ],
    [
      [-0.2, 2.7, -0.05, 0.54],
      [-1.5, 4.1, -0.25, 0.42],
      [-2.4, 5.4, -0.5, 0.32],
      [-2.7, 7.6, -0.9, 0.19],
      [-2.9, 9.2, -1.1, 0.08],
    ],
    [
      [-2.2, 5.0, -0.4, 0.25],
      [-3.7, 6.1, 0.4, 0.18],
      [-5.4, 7.2, 0.9, 0.08],
    ],
    [
      [0.1, 2.9, -0.2, 0.42],
      [0.3, 4.4, -1.6, 0.3],
      [0.6, 6.0, -2.8, 0.22],
      [0.9, 8.2, -3.8, 0.09],
    ],
    [
      [1.9, 4.3, 0.4, 0.2],
      [2.1, 6.2, 2.0, 0.14],
      [2.2, 7.9, 3.1, 0.06],
    ],
    [
      [-1.7, 4.4, -0.3, 0.2],
      [-1.6, 6.3, 1.4, 0.14],
      [-1.5, 7.9, 2.7, 0.06],
    ],
  ];
  for (const points of limbs) tree.bough(points, OAK, { mossy: 0.8, sides: points[0][3] > 0.4 ? 8 : 6 });
  yield 'oak';
  const lobes = lobesOf([
    [1.75, 4.0, 9.0, 1.5, 0.6],
    [1.5, 5.9, 7.1, -1.2, 0.58],
    [1.3, 5.0, 8.1, 0.3, 0.6],
    [1.8, -2.9, 9.4, -1.1, 0.6],
    [1.5, -5.5, 7.4, 0.9, 0.58],
    [1.35, -4.4, 8.5, -0.2, 0.6],
    [1.65, 0.9, 8.6, -3.8, 0.6],
    [1.35, 2.6, 8.3, -2.7, 0.6],
    [1.35, -1.1, 8.7, -3.0, 0.6],
    [1.75, 0.5, 10.4, -0.9, 0.62],
    [1.5, 2.2, 8.3, 3.2, 0.58],
    [1.4, -1.5, 8.2, 2.8, 0.58],
    [1.4, 0.4, 9.7, 1.4, 0.6],
    [1.3, 2.6, 10.0, 0.1, 0.6],
    [1.3, -1.5, 10.2, 0.5, 0.6],
  ]);
  yield* tree.leafySlices(lobes, [0, 6.2, 0], { count: 1700, size: 0.55, loose: 1.5, skirt: -0.75, deep: 0.6 });
  yield 'oak';
  tree.sheets(() => {
    tree.hung(lobes, 5, [0.6, 2.7], 0.36);
    // And from the undersides of the limbs.
    for (const points of limbs)
      for (let k = 1; k < points.length - 1; k++) {
        const [x, y, z, r] = points[k];
        tree.hanging(x, y - r * 0.8, z, 0.5 + tree.random() * 1.1, 0.24);
      }
  });
  yield 'oak';
  return yield* tree.paintedSlices(new THREE.Color().setHSL(0.215, 0.38, 0.31));
}

/** A young tree come up through what lies about its foot at the origin: slender, `high` metres, with a crown of a few clumps. */
export function youngTree(high = 3.6) {
  const tree = new OldTree(7533);
  const { random } = tree;
  tree.bough(
    [
      [0, -0.2, 0, 0.1],
      [0.05, high * 0.35, 0.03, 0.075],
      [-0.06, high * 0.68, 0.1, 0.055],
      [-0.02, high * 0.98, 0.05, 0.02],
    ],
    times(CYPRESS, 0.95),
  );
  const lobes = lobesOf([
    ...ringOf(random, 4, high * 0.2, high * 0.74, high * 0.15, { tall: 0.72, stray: 0.4 }),
    ...ringOf(random, 3, high * 0.12, high * 0.93, high * 0.15, { tall: 0.8, stray: 0.2, turn: 0.7 }),
    [high * 0.12, 0, high * 1.06, 0.03, 0.9],
  ]);
  for (const { x, y, z } of lobes.slice(0, 5))
    tree.bough(
      [
        [0, y - high * 0.2, 0.05, 0.032],
        [x * 0.55, y - high * 0.08, z * 0.55, 0.022],
        [x * 0.95, y, z * 0.95, 0.01],
      ],
      CYPRESS,
      { sides: 4 },
    );
  tree.leafy(lobes, [0, high * 0.6, 0], { count: 330, size: 0.34, loose: 1.5, skirt: -0.85, deep: 0.62 });
  return tree.painted(new THREE.Color().setHSL(0.225, 0.4, 0.36));
}
