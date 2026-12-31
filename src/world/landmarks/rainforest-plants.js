// What grows in the rainforest, as geometry: tall trees of a few characters, each with a crown of
// ragged clumps of leaves on wide boughs, giants fluted down into buttress roots, palms, tree ferns,
// young trees and wild bananas in the storey between, and the ferns, broad leaves and creeping green of
// the floor. The crowns are made the way the autumn trees' are (see trees.js): clumps that lie over one
// another, pale on top and dark beneath, with loose leaves standing out of them all over. The trees are
// modelled 10 m tall, and the plants on the floor 1 m, and are scaled where they stand, so they sway a
// little in the wind and no more (see foliageMaterial).
import * as THREE from 'three';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { foliageMaterial } from '../detail.js';
import { Shape, addCrown } from '../trees.js';

export const paint = (color, shade = 1) => new THREE.Color(color).multiplyScalar(shade).toArray();
export const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

/** Bark: pale and warm, as it is where little moss grows on it, greener towards the ground. */
const BARK = {
  pale: paint('#c4a87e'),
  warm: paint('#ad9274'),
  brown: paint('#8f765c'),
  fern: paint('#5a4636'),
  moss: paint('#7c8650'),
  root: paint('#8a7355'),
};
const VINE = paint('#7d8a4c');
/** A leaf that has fallen, and lies on the floor till it rots. */
const FALLEN = ['#b98a4e', '#a06b3d', '#c9a566', '#8a5a3a'].map(color => paint(color));

/** Leaves take each plant's own tint, and are painted only with how light they are: warm in the light, cooler in the shade. */
const LEAF = {
  top: [1.06, 1.1, 0.84],
  side: [0.78, 0.8, 0.72],
  under: [0.42, 0.47, 0.46],
};
/** How light a leaf is that faces `up` by so much, from -1 to 1. */
export const leafLight = up =>
  up > 0 ? mix(LEAF.side, LEAF.top, Math.min(1, up * 1.3)) : mix(LEAF.side, LEAF.under, Math.min(1, -up * 1.5));
export const times = (color, shade) => color.map(v => v * shade);

/** A tree or a plant being put together, corner by corner (see Shape in trees.js), out of stems, crowns and leaves. */
export class Growth extends Shape {
  /** A round stem through `points`, each { x, y, z, r, color }, with `sides` sides, each corner of it a little lighter or darker than the next. */
  stem(points, sides, random = () => 0.5) {
    const along = new THREE.Vector3();
    const [across, over] = [new THREE.Vector3(), new THREE.Vector3()];
    const rings = points.map((p, i) => {
      const [ahead, behind] = [points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]];
      along.set(ahead.x - behind.x, ahead.y - behind.y, ahead.z - behind.z).normalize();
      across.set(1, 0, 0.001).cross(along).normalize();
      over.crossVectors(along, across);
      return Array.from({ length: sides }, (_, k) => {
        const a = (k / sides) * Math.PI * 2;
        const [c, s] = [Math.cos(a) * p.r, Math.sin(a) * p.r];
        return this.corner(
          p.x + across.x * c + over.x * s,
          p.y + across.y * c + over.y * s,
          p.z + across.z * c + over.z * s,
          times(p.color, 0.8 + random() * 0.4),
          0,
        );
      });
    });
    // Its rings run round the other way from the ones band() is given, so they are turned over.
    for (let i = 0; i + 1 < rings.length; i++) this.band(rings[i + 1], rings[i]);
    return this;
  }

  /**
   * Loose leaves all over `lobes` (see addCrown in trees.js): about `count` ragged triangles some `size`
   * across, spread evenly over each lobe and standing a little out of it by `loose`, so the crown is patchy
   * light and dark and its outline is leafy. None grows inside another lobe. `skirt` is how far down
   * under a lobe they go, -1 being all the way. A share of them, `flowers`, are the flowers of a tree in
   * blossom: then it is they that take the tree's tint, and the leaves are painted `green`.
   */
  leaves(...given) {
    return runToEnd(this.leavesSlices(...given));
  }

  /** The same, a slice at a time (see core/slices.js). */
  *leavesSlices(random, lobes, middle, { count, size, skirt = -0.9, loose = 1.2, flowers = 0, green = null }) {
    const total = lobes.reduce((sum, { r }) => sum + r ** 1.6, 0);
    const [low, high] = heights(lobes);
    const [out, across, along, facing] = [0, 0, 0, 0].map(() => new THREE.Vector3());
    for (const lobe of lobes) {
      const { r, tall = 1 } = lobe;
      const n = Math.max(3, Math.round((count * r ** 1.6) / total));
      const turned = random() * 6.3;
      yield 'leaves';
      for (let k = 0; k < n; k++) {
        if (k % 150 === 149) yield 'leaves';
        // Evenly over the lobe, in a spiral from its top to its skirt.
        const up = 1 - ((k + random() * 0.9) / n) * (1 - skirt);
        const a = turned + k * 2.39996 + (random() - 0.5) * 0.5;
        const flat = Math.sqrt(Math.max(0, 1 - up * up));
        out.set(Math.cos(a) * flat, up, Math.sin(a) * flat);
        const far = 0.95 + random() * 0.12;
        const [x, y, z] = [lobe.x + out.x * r * far, lobe.y + out.y * r * tall * far, lobe.z + out.z * r * far];
        const buried = lobes.some(
          c => c !== lobe && Math.hypot((x - c.x) / c.r, (y - c.y) / (c.r * (c.tall ?? 1)), (z - c.z) / c.r) < 0.9,
        );
        if (buried) continue;
        across.set(-out.z, 0, out.x);
        if (across.lengthSq() < 1e-4) across.set(1, 0, 0);
        across.normalize();
        along.crossVectors(out, across);
        across.addScaledVector(out, (random() - 0.5) * loose);
        along.addScaledVector(out, (random() - 0.5) * loose);
        const turn = random() * 6.3;
        const bloom = random() < flowers * smoothstep(up, -1.1, -0.2);
        const own = (0.84 + random() * 0.34) * (0.84 + (0.3 * (y - low)) / (high - low));
        facing
          .set(x - middle[0], (y - middle[1]) * 0.8, z - middle[2])
          .normalize()
          .multiplyScalar(0.45)
          .addScaledVector(out, 0.55)
          .normalize();
        const light = times(leafLight(facing.y), own);
        const color =
          green && !bloom ? light.map((v, i) => v * green[i]) : bloom ? times([1, 1, 1], own * 1.05) : light;
        const lean = [facing.x, facing.y * 0.55 + 0.3, facing.z, 0.85];
        const made = [0, 1, 2].map(i => {
          const b = turn + ((i + (random() - 0.5) * 0.5) / 3) * Math.PI * 2;
          const reach = size * (0.42 + random() * 0.38);
          const [c, s] = [Math.cos(b) * reach, Math.sin(b) * reach];
          return this.corner(
            x + across.x * c + along.x * s,
            y + across.y * c + along.y * s,
            z + across.z * c + along.z * s,
            color,
            green && !bloom ? 0 : 1,
            lean,
          );
        });
        // Going round this way they are seen from outside the crown.
        this.triangle(made[0], made[1], made[2]);
        if (green && !bloom) for (const i of made) this.loose.add(i);
      }
      yield 'leaves';
    }
    return this;
  }

  /** A whole crown: its lobes, and the leaves over them. */
  crown(random, lobes, middle, look) {
    return runToEnd(this.crownSlices(random, lobes, middle, look));
  }

  /** The same, a slice at a time (see core/slices.js). */
  *crownSlices(random, lobes, middle, look) {
    const from = this.count * 3;
    addCrown(this, random, lobes, middle, { lumpy: 0.12, deep: look.deep ?? 0.66 });
    if (look.green) this.painted(from, look.green);
    return yield* this.leavesSlices(random, lobes, middle, look);
  }

  /** Paints every leaf from corner `from` of the list of triangles on `green`, whatever the tree's own tint is. */
  painted(from, green) {
    for (const i of new Set(this.triangles.slice(from))) {
      if (!this.tints[i]) continue;
      this.tints[i] = 0;
      this.loose.add(i);
      for (let k = 0; k < 3; k++) this.colors[i * 3 + k] *= green[k];
    }
    return this;
  }

  /**
   * A leaf from `base` out towards `angle`: up by `rise` and over to a tip that hangs by `droop`, folded
   * down its middle, `width` across at its broadest, `parts` pieces long on a `stalk` of its own.
   */
  leaf(
    base,
    angle,
    { length, width, rise, droop, stalk = 0.25, fold = 0.35, parts = 3, light = [0.62, 1.05], full = 0.42 },
  ) {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const at = t => {
      const out = length * t * (1 - 0.14 * t);
      const y = rise * Math.sin(Math.min(1, t * 1.05) * 1.7) - droop * t * t * t;
      return [base.x + dx * out, base.y + y, base.z + dz * out];
    };
    // How wide it is at a share `t` of the way along its blade: broadest at `full`, and drawn out to its tip.
    const wide = t =>
      (width / 2) *
      (t < full
        ? Math.sin((Math.PI / 2) * (0.2 + (0.8 * t) / full))
        : Math.cos((Math.PI / 2) * ((t - full) / (1 - full)) ** 1.25));
    if (stalk > 0) {
      const [foot, end] = [at(0), at(stalk + 0.03)];
      const thin = Math.max(0.012, width * 0.05);
      const lean = [dx * 0.5, 0.8, dz * 0.5, 0.8];
      const color = times(LEAF.side, light[0] * 1.1);
      const rim = [-1, 1].map(side =>
        this.corner(foot[0] - dz * thin * side, foot[1], foot[2] + dx * thin * side, color, 1, lean),
      );
      this.triangle(rim[0], rim[1], this.corner(...end, color, 1, lean));
    }
    const rows = Array.from({ length: parts + 1 }, (_, i) => {
      const t = i / parts;
      const [x, y, z] = at(lerp(stalk, 1, t));
      const w = i === parts ? 0 : wide(t);
      const shade = lerp(light[0], light[1], smoothstep(t, 0, 0.8));
      return { x, y, z, w, shade };
    });
    // The halves on either side of the fold face a little away from each other, and one is in the other's shade.
    for (const side of [-1, 1]) {
      const lean = [dx * 0.3 - dz * side * -0.4, 0.85, dz * 0.3 + dx * side * -0.4, 0.75];
      const tone = side > 0 ? 1.06 : 0.84;
      const rib = rows.map(p => this.corner(p.x, p.y, p.z, times(LEAF.top, p.shade * tone * 0.92), 1, lean));
      const edge = rows
        .slice(0, -1)
        .map(p =>
          this.corner(
            p.x - dz * p.w * side,
            p.y + p.w * fold,
            p.z + dx * p.w * side,
            times(LEAF.top, p.shade * tone),
            1,
            lean,
          ),
        );
      const face = (a, b, c) => (side > 0 ? this.triangle(a, b, c) : this.triangle(a, c, b));
      for (let i = 0; i < parts; i++) {
        face(rib[i], edge[i], rib[i + 1]);
        if (i + 1 < parts) face(edge[i], edge[i + 1], rib[i + 1]);
      }
    }
    return this;
  }

  /**
   * A frond that arches out from `base` towards `angle`: `pairs` of leaflets, `width` long where they are
   * longest, along a midrib that rises by `rise` and falls over by `droop`. The leaflets lie forward along
   * it and hang a little, and are closed at the frond's foot and its tip.
   */
  frond(base, angle, { length, rise, droop, pairs, width, light = [0.55, 1.08], hang = 0.35, bare = 0.12 }) {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const at = t => {
      const out = length * (t - 0.24 * t * t * t);
      return [
        base.x + dx * out,
        base.y + rise * Math.sin(Math.min(1.6, t * 1.75)) - droop * t * t * t,
        base.z + dz * out,
      ];
    };
    const step = (1 - bare) / pairs;
    for (let i = 0; i < pairs; i++) {
      const t = bare + i * step;
      const [a, b] = [at(t), at(Math.min(1, t + step * 1.18))];
      const reach = width * Math.sin(Math.PI * (0.16 + 0.8 * ((i + 0.3) / pairs))) ** 0.8;
      const tip = at(Math.min(1.05, t + step * 1.9));
      const shade = lerp(light[0], light[1], smoothstep(t, 0, 0.7));
      for (const side of [-1, 1]) {
        const lean = [dx * 0.3 - dz * side * 0.35, 0.85, dz * 0.3 + dx * side * 0.35, 0.8];
        const tone = shade * (side > 0 ? 1.04 : 0.88);
        const color = times(LEAF.top, tone);
        const [p, q] = [this.corner(...a, times(color, 0.8), 1, lean), this.corner(...b, times(color, 0.92), 1, lean)];
        const end = this.corner(
          tip[0] - dz * side * reach,
          tip[1] - reach * hang,
          tip[2] + dx * side * reach,
          times(color, 1.08),
          1,
          lean,
        );
        if (side > 0) this.triangle(p, end, q);
        else this.triangle(p, q, end);
      }
    }
    return this;
  }

  /** A liana hanging `length` down from (x, y, z), three-sided and gently bent, with a few leaves on its way. */
  liana(x, y, z, length, random, thick = 0.016) {
    const [bx, bz] = [(random() - 0.5) * 0.5, (random() - 0.5) * 0.5];
    const rows = [0, 0.35, 0.7, 1].map(t => {
      const sag = Math.sin(t * Math.PI);
      return {
        x: x + bx * sag,
        y: y - length * t,
        z: z + bz * sag,
        r: thick * (1 - 0.4 * t),
        color: times(VINE, 0.75 + 0.2 * t),
      };
    });
    const from = this.tints.length;
    this.stem(rows, 3);
    for (let i = from; i < this.tints.length; i++) this.loose.add(i);
    for (const { x: px, y: py, z: pz } of rows.slice(1)) {
      const a = random() * 6.3;
      const reach = 0.16 + random() * 0.1;
      this.leaf({ x: px, y: py, z: pz }, a, {
        length: reach * 1.5,
        width: reach,
        rise: 0.02,
        droop: reach,
        stalk: 0,
        parts: 2,
        light: [0.7, 0.95],
      });
    }
    return this;
  }

  /**
   * Leaves of a climber round a stem whose middle is `at(y)`, from `y0` up to `y1`, about `r` out from it:
   * `count` of them, each folded down its middle and hanging its own way, in clumps that thin out towards the top.
   */
  sleeve(random, at, y0, y1, r, count, size) {
    for (let k = 0; k < count; k++) {
      const t = ((k + random()) / count) ** 1.25;
      const y = lerp(y0, y1, t);
      const a = k * 2.39996 + random();
      // A clump here and a gap there, going round and up.
      const clump = 0.5 + 0.5 * Math.sin(y * 4.1 + a * 2) * Math.cos(y * 2.3 - a);
      if (clump < random() * 0.75) continue;
      const [cx, cz] = at(y);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const out = r * (1 + clump * 0.55 + random() * 0.25) * (1.12 - 0.3 * t);
      const color = times(leafLight(random() * 0.7 - 0.2), 0.6 + random() * 0.4);
      const lean = [c, 0.5, s, 0.8];
      const turn = (random() - 0.5) * 2.4;
      const tilt = 0.15 + random() * 0.5;
      const long = size * (0.8 + random() * 0.65);
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      // A corner `across` the leaf and `down` along it, both in its lengths, standing `off` the trunk.
      const corner = (across, down, off, tone) => {
        const side = (across * cos + down * sin) * long;
        const up = (across * sin - down * cos) * long;
        const away = out + (down * tilt + off) * long;
        return this.corner(cx + c * away - s * side, y + up, cz + s * away + c * side, times(color, tone), 1, lean);
      };
      const [foot, tip] = [corner(0, 0, 0, 0.8), corner(0, 1, 0, 1.08)];
      this.triangle(foot, tip, corner(0.36, 0.3, 0.14, 1.06));
      this.triangle(foot, corner(-0.36, 0.3, 0.14, 0.86), tip);
    }
    return this;
  }
}

/** How low and how high the lobes of a crown reach. */
const heights = lobes => [
  Math.min(...lobes.map(c => c.y - c.r * (c.tall ?? 1))),
  Math.max(...lobes.map(c => c.y + c.r * (c.tall ?? 1))),
];

/** Lobes of a crown from a table of [radius, x, y, z, how much taller than wide], `plain` ones of eight faces. */
export const lobesOf = (table, plain = false) => table.map(([r, x, y, z, tall = 1]) => ({ r, x, y, z, tall, plain }));

/** `count` lobes in a ring `reach` out from the middle, round about `y` high and `r` across, no two quite alike. */
export const ringOf = (random, count, reach, y, r, { tall = 0.7, stray = 0.5, turn = 0 } = {}) =>
  Array.from({ length: count }, (_, k) => {
    const a = turn + ((k + (random() - 0.5) * 0.5) / count) * Math.PI * 2;
    const out = reach * (0.86 + random() * 0.28);
    return [r * (0.82 + random() * 0.36), Math.cos(a) * out, y + (random() - 0.5) * stray, Math.sin(a) * out, tall];
  });

/**
 * A trunk up to `height`, `r` thick at breast height, that swells to its roots at the foot and leans a
 * little; gives back where its middle is at any height.
 */
function trunk(growth, random, height, r, color, { sides = 7, lean = 0.22, moss = 0.6, foot = 1.75 } = {}) {
  const angle = random() * Math.PI * 2;
  const at = y => {
    const t = Math.max(0, y / height);
    return [Math.cos(angle) * lean * t * t, Math.sin(angle) * lean * t * t];
  };
  const green = mix(color, BARK.moss, moss);
  const rows = [
    [-0.3, foot * 1.25, mix(BARK.root, green, 0.4)],
    [0.12, foot, green],
    [0.6, 1.22, mix(green, color, 0.35)],
    [height * 0.24, 1, times(color, 0.94)],
    [height * 0.4, 0.95, mix(color, BARK.moss, moss * 0.45)],
    [height * 0.55, 0.87, times(color, 1.08)],
    [height * 0.72, 0.8, mix(color, BARK.moss, moss * 0.3)],
    [height, 0.58, times(color, 0.92)],
  ];
  growth.stem(
    rows.map(([y, wide, tone]) => {
      const [x, z] = at(y);
      return { x, y, z, r: r * wide, color: tone };
    }),
    sides,
    random,
  );
  return at;
}

/** Boughs from the trunk out to the lobes of a crown, leaving it at `from` high and curving up under each lobe. */
function boughs(growth, at, lobes, { from, thick, color, sides = 4 }) {
  for (const [k, { x, y, z, r, tall = 1 }] of lobes.entries()) {
    const start = from + (k % 3) * 0.22;
    const [tx, tz] = at(start);
    const end = y - r * tall * 0.35;
    growth.stem(
      [
        { x: tx, y: start - 0.2, z: tz, r: thick, color },
        {
          x: lerp(tx, x, 0.45),
          y: lerp(start, end, 0.34),
          z: lerp(tz, z, 0.45),
          r: thick * 0.7,
          color: times(color, 0.96),
        },
        { x: lerp(tx, x, 0.94), y: end, z: lerp(tz, z, 0.94), r: thick * 0.32, color: times(color, 0.85) },
      ],
      sides,
    );
  }
}

/** The leaves of a tree in blossom, which are painted, as its flowers have its tint. */
const BLOSSOM_LEAVES = paint('#66874a');

/**
 * The tall trees, by character: how high the trunk goes before it forks, how thick it is and of what
 * bark, and the lobes of its crown; and what grows on it. No crown hangs lower than 4.9 of its 10 m.
 */
const CANOPY = {
  // An umbrella of a few leafy tiers on boughs that fork wide under it, with sky between them.
  umbrella: {
    seed: 21,
    bark: BARK.pale,
    thick: 0.19,
    fork: 5.1,
    lobes: random =>
      lobesOf([
        ...ringOf(random, 6, 2.35, 7.15, 1.05, { tall: 0.56, stray: 0.7 }),
        ...ringOf(random, 4, 1.15, 8.25, 1.15, { tall: 0.6, stray: 0.4, turn: 0.5 }),
        [1.05, 0.15, 9.1, 0, 0.62],
      ]),
    held: 6,
    leaves: { count: 860, size: 0.54 },
    climber: [1.3, 5, 90],
    lianas: 7,
  },
  // A dense dome, its leaves nearly down to where the trunk forks, and a climber up the trunk to them.
  dome: {
    seed: 22,
    bark: BARK.warm,
    thick: 0.2,
    fork: 4.8,
    lobes: random =>
      lobesOf([
        [1.75, 0, 7.5, 0, 0.95],
        ...ringOf(random, 6, 1.75, 6.55, 1.2, { tall: 0.82, stray: 0.5 }),
        ...ringOf(random, 4, 1.15, 8.2, 1.1, { tall: 0.85, stray: 0.5, turn: 0.4 }),
      ]),
    held: 0,
    leaves: { count: 900, size: 0.52 },
    climber: [0.1, 5.8, 270],
    lianas: 3,
  },
  // Tall and narrow, lobe over lobe up to a rounded top.
  oval: {
    seed: 23,
    bark: BARK.brown,
    thick: 0.17,
    fork: 4.9,
    lobes: random =>
      lobesOf([
        ...ringOf(random, 4, 1.15, 5.95, 0.98, { tall: 0.85, stray: 0.6 }),
        ...ringOf(random, 4, 1.05, 7.35, 1.1, { tall: 0.95, stray: 0.5, turn: 0.7 }),
        ...ringOf(random, 3, 0.62, 8.75, 0.95, { tall: 0.95, stray: 0.3, turn: 0.2 }),
        [0.75, 0.05, 9.6, 0, 0.9],
      ]),
    held: 4,
    leaves: { count: 780, size: 0.5 },
    climber: [1.2, 5.4, 125],
    lianas: 0,
  },
  // One in blossom: open and round, its flowers among the leaves in the colour it is tinted.
  blossom: {
    seed: 24,
    bark: BARK.pale,
    thick: 0.18,
    fork: 4.9,
    lobes: random =>
      lobesOf([
        ...ringOf(random, 6, 1.95, 6.95, 1.1, { tall: 0.72, stray: 0.8 }),
        ...ringOf(random, 4, 1.05, 8.2, 1.15, { tall: 0.8, stray: 0.4, turn: 0.5 }),
        [0.95, 0, 9.2, 0.1, 0.8],
      ]),
    held: 6,
    leaves: { count: 1150, size: 0.4, flowers: 0.72, green: BLOSSOM_LEAVES },
    climber: [1.6, 4.6, 65],
    lianas: 2,
  },
};

/** A tree of the canopy, of one of the characters in CANOPY. */
export function* canopyTree(kind) {
  const { seed, bark, thick, fork, lobes: plan, held, leaves, climber, lianas } = CANOPY[kind];
  const random = createRandom(seed);
  const growth = new Growth();
  const lobes = plan(random);
  const at = trunk(growth, random, fork + 1.6, thick, bark);
  boughs(growth, at, held ? lobes.slice(0, held) : lobes.slice(1, 5), { from: fork, thick: thick * 0.52, color: bark });
  yield* growth.crownSlices(random, lobes, [0, 6.6, 0], leaves);
  const crowned = growth.count * 3;
  if (climber) {
    const [y0, y1, count] = climber;
    growth.sleeve(random, at, y0, y1, thick * 1.02, count, 0.24);
  }
  // Ferns sitting in the forks of the boughs.
  if (held)
    for (let k = 0; k < 2; k++) {
      const { x, y, z } = lobes[k * 2];
      nestFern(growth, { x: x * 0.45, y: lerp(fork, y, 0.34) + 0.06, z: z * 0.45 }, 0.55, k);
    }
  for (let k = 0; k < lianas; k++) {
    const { x, y, z, r, tall } = lobes[k % 6];
    const a = random() * Math.PI * 2;
    const out = r * random() * 0.6;
    growth.liana(x + Math.cos(a) * out, y - r * tall * 0.6, z + Math.sin(a) * out, 0.9 + random() * 1.5, random);
  }
  if (leaves.green) growth.painted(crowned, leaves.green);
  return yield* growth.geometrySlices(true);
}

/** A fern growing on a bough, `size` across from its middle. */
function nestFern(growth, spot, size, turn) {
  for (let n = 0; n < 6; n++)
    growth.leaf(spot, (n / 6) * Math.PI * 2 + turn, {
      length: size,
      width: size * 0.24,
      rise: size * 0.7,
      droop: size * 0.45,
      stalk: 0,
      parts: 2,
    });
}

/** The tall trees from further off, by character: fewer, bigger lobes of the same outline, and fewer, bigger leaves. */
const FAR_CANOPY = {
  umbrella: [
    [1.5, 1.55, 7.2, 0.5, 0.6],
    [1.5, -1.3, 7.1, 1.0, 0.6],
    [1.5, -0.35, 7.4, -1.6, 0.6],
    [1.75, 0.1, 8.5, 0, 0.6],
  ],
  dome: [
    [2.4, 0, 6.5, 0, 0.7],
    [1.9, 0.2, 8.1, -0.1, 0.72],
  ],
  oval: [
    [1.75, 0.1, 6.2, 0, 0.75],
    [1.65, -0.1, 7.6, 0.1, 0.85],
    [1.15, 0, 9.2, 0, 0.9],
  ],
  blossom: [
    [2.35, 0, 7, 0, 0.62],
    [1.75, 0.1, 8.4, 0.1, 0.72],
  ],
};

export function* farCanopy(kind) {
  const { seed, bark, thick, leaves, climber } = CANOPY[kind];
  const random = createRandom(seed);
  const growth = new Growth();
  // In the shade of the wood behind it, and green with what climbs it: a bare pale pole would show from far off.
  const stem = times(mix(bark, BARK.moss, 0.35), 0.68);
  growth.stem(
    [
      { x: 0, y: -0.3, z: 0, r: thick * 1.5, color: times(stem, 0.8) },
      { x: 0, y: 6.4, z: 0, r: thick * 0.75, color: stem },
    ],
    3,
  );
  const { flowers = 0, green = null } = leaves;
  if (climber) growth.sleeve(random, () => [0, 0], 0.2, 5.4, thick * 1.1, 34, 0.8);
  if (green) growth.painted(0, green);
  yield* growth.crownSlices(random, lobesOf(FAR_CANOPY[kind], true), [0, 6.6, 0], {
    // Its flowers would be as big as a car if they were as few as another tree's leaves.
    count: flowers ? 150 : 92,
    size: flowers ? 0.85 : 1.2,
    loose: 1.1,
    skirt: -0.85,
    deep: 0.56,
    flowers,
    green,
  });
  return yield* growth.geometrySlices(true);
}

/**
 * A stand of trees up the mountains, too far off for their trunks to show: their crowns, 1 m across from
 * the middle. `near` is for where the road runs close under them.
 */
export function* jungleMound(near = false) {
  const random = createRandom(17);
  const growth = new Growth();
  const lobes = lobesOf(
    [
      [0.62, 0.3, 0.42, 0.1, 0.95],
      [0.55, -0.4, 0.3, 0.3, 0.9],
      [0.52, -0.12, 0.35, -0.45, 1.05],
    ],
    !near,
  );
  yield* growth.crownSlices(random, lobes, [0, 0, 0], {
    count: near ? 1000 : 46,
    size: near ? 0.1 : 0.42,
    loose: near ? 1.5 : 1,
    skirt: near ? -0.8 : -0.2,
  });
  return yield* growth.geometrySlices(true);
}

/** What a tree throws its shadow with: a trunk and a scatter of leafy sprays, with light between them, never drawn itself. */
export function shadeOf(giant = false) {
  const random = createRandom(5);
  const growth = new Growth();
  const color = [1, 1, 1];
  growth.stem(
    [
      { x: 0, y: -0.2, z: 0, r: giant ? 0.45 : 0.19, color },
      { x: 0, y: 8, z: 0, r: giant ? 0.22 : 0.1, color },
    ],
    3,
  );
  // Clumps of small leaves spread evenly over the crown, in a spiral, with gaps between them and within them,
  // so that the light falls in flecks with ragged edges.
  const [clumps, wide, size] = giant ? [46, 3.3, 0.2] : [36, 3.1, 0.23];
  for (let k = 0; k < clumps; k++) {
    const out = wide * Math.sqrt((k + 0.4) / clumps) * (0.88 + random() * 0.24);
    const a = k * 2.39996 + random() * 0.8;
    const y = 6.6 + random() * 1.6;
    for (let n = 0; n < 5; n++) {
      const [turn, away] = [random() * 6.3, size * 1.9 * Math.sqrt(random())];
      const [x, z] = [Math.cos(a) * out + Math.cos(turn) * away, Math.sin(a) * out + Math.sin(turn) * away];
      // They face down: what only casts a shadow is drawn from behind, as three.js has it for whatever is closed.
      const leaf = [0, 1, 2].map(i => {
        const [b, r] = [turn + ((i + random() * 0.5) / 3) * Math.PI * 2, size * (0.7 + random() * 0.8)];
        return growth.corner(x + Math.cos(b) * r, y, z + Math.sin(b) * r, color);
      });
      growth.triangle(leaf[0], leaf[1], leaf[2]);
    }
  }
  return growth.geometry();
}

/** The fins of a giant's buttress roots: how many, and how far out they reach, as shares of the tree's own size. */
const FINS = 7;

/**
 * A giant, standing over all the rest: a pale column fluted at its foot into the fins of its buttress
 * roots, with wide boughs that fork high up under a broken crown of many clumps.
 */
export function* giantTree(seed, far = false) {
  const random = createRandom(seed);
  const growth = new Growth();
  const [height, pale] = [7.2, BARK.pale];
  // How far out the ridge of each fin and the hollow beside it are, going up.
  const rows = [
    [-0.25, 1.16, 0.6, 0.3],
    [0.06, 0.98, 0.5, 0.3],
    [0.42, 0.7, 0.42, 0.5],
    [0.95, 0.52, 0.36, 0.7],
    [1.7, 0.4, 0.31, 0.9],
    [2.8, 0.31, 0.275, 1],
    [4.8, 0.255, 0.24, 1.04],
    [height, 0.2, 0.19, 0.95],
  ].filter((_, i) => !far || i % 2 === 0 || i === 7);
  const fins = far ? 4 : FINS;
  const lengths = Array.from({ length: fins }, () => 0.86 + random() * 0.28);
  const turns = Array.from({ length: fins }, () => (random() - 0.5) * 0.3);
  const rings = rows.map(([y, ridge, hollow, light]) =>
    Array.from({ length: fins * 2 }, (_, k) => {
      const fin = k >> 1;
      const on = k % 2 === 0;
      const spread = (ridge - 0.2) / 0.96;
      const a = ((k + (on ? turns[fin] : (turns[fin] + turns[(fin + 1) % fins]) / 2)) / (fins * 2)) * Math.PI * 2;
      const out = on ? ridge * lerp(1, lengths[fin], spread) : hollow;
      const green = (1 - smoothstep(y, 0, 2.2)) * (on ? 0.5 : 0.75);
      const tone = times(mix(pale, BARK.moss, green), (on ? 1.02 : lerp(0.6, 0.94, light)) * (0.92 + random() * 0.16));
      return growth.corner(Math.cos(a) * out + y * 0.012, y, Math.sin(a) * out + y * 0.012, tone, 0);
    }),
  );
  for (let i = 0; i + 1 < rings.length; i++) growth.band(rings[i], rings[i + 1]);
  const at = () => [0.09, 0.09];
  if (far) {
    const lobes = lobesOf(
      [
        [1.55, 2, 8.1, 0.5, 0.5],
        [1.5, -0.6, 8, 2, 0.5],
        [1.5, -1.8, 8.2, -0.9, 0.5],
        [1.4, 0.7, 8, -1.9, 0.5],
        [1.7, 0, 9, 0, 0.55],
      ],
      true,
    );
    boughs(growth, at, lobes.slice(0, 4), { from: 6.4, thick: 0.13, color: times(pale, 0.8), sides: 3 });
    yield* growth.crownSlices(random, lobes, [0, 7.4, 0], { count: 110, size: 1.15, loose: 1, skirt: -0.85 });
    return yield* growth.geometrySlices(true);
  }
  const lobes = lobesOf([
    ...ringOf(random, 7, 2.75, 8.05, 0.98, { tall: 0.52, stray: 0.7 }),
    ...ringOf(random, 5, 1.45, 8.8, 0.98, { tall: 0.56, stray: 0.5, turn: 0.3 }),
    [1.1, 0.1, 9.35, 0, 0.55],
  ]);
  boughs(growth, at, lobes.slice(0, 7), { from: 6.1, thick: 0.12, color: pale, sides: 5 });
  yield* growth.crownSlices(random, lobes, [0, 7.2, 0], { count: 900, size: 0.48 });
  // A climber up one side of it, ferns in its forks, and lianas down from its boughs.
  growth.sleeve(random, y => [0.1 + y * 0.012, 0.05], 0.7, 6.2, 0.29, 290, 0.13);
  for (let k = 0; k < 5; k++) {
    const { x, y, z } = lobes[k];
    nestFern(growth, { x: x * 0.42, y: lerp(6.2, y, 0.32) + 0.05, z: z * 0.42 }, 0.42, k);
  }
  for (let k = 0; k < 11; k++) {
    const { x, y, z, r, tall } = lobes[k % 7];
    const a = random() * Math.PI * 2;
    const out = r * random() * 0.7;
    growth.liana(x + Math.cos(a) * out, y - r * tall * 0.6, z + Math.sin(a) * out, 1 + random() * 2.6, random, 0.011);
  }
  return yield* growth.geometrySlices(true);
}

/** A palm: a slim ringed trunk that curves, a green shaft over it and a head of long feathers that arch and hang. */
export function palmTree(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  const lean = 0.8;
  const rings = 9;
  growth.stem(
    Array.from({ length: rings + 1 }, (_, i) => {
      const t = i / rings;
      return {
        x: lean * t * t,
        y: -0.3 + 7.6 * t,
        z: 0.15 * t,
        r: i === 0 ? 0.25 : lerp(0.17, 0.11, t) * (i % 2 ? 1.05 : 0.96),
        color: times(mix(BARK.pale, BARK.moss, 0.35 * (1 - t)), i % 2 ? 0.82 : 1.02),
      };
    }),
    6,
    random,
  );
  growth.stem(
    [
      { x: lean, y: 7.25, z: 0.15, r: 0.15, color: times(VINE, 1.15) },
      { x: lean + 0.05, y: 8.35, z: 0.15, r: 0.07, color: VINE },
    ],
    6,
  );
  const head = { x: lean + 0.05, y: 8.2, z: 0.15 };
  for (let k = 0; k < 13; k++) {
    const high = k % 3;
    growth.frond(head, k * 2.39996 + random() * 0.2, {
      length: 3.8 + random() * 0.5,
      rise: [0.9, 1.5, 2][high],
      droop: [3, 2.3, 1.3][high],
      pairs: 10,
      width: 1.05,
      hang: 0.7,
      light: [0.62, [0.92, 1.02, 1.14][high]],
    });
  }
  return growth.geometry(true);
}

/** A tree fern: a dark shaggy stem and a wide wheel of lacy fronds over it, the young ones upright in its middle. */
export function treeFern(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  growth.stem(
    [
      { x: 0, y: -0.4, z: 0, r: 0.52, color: BARK.fern },
      { x: 0.08, y: 1.6, z: 0, r: 0.32, color: times(BARK.fern, 1.1) },
      { x: 0.2, y: 4.4, z: 0.05, r: 0.27, color: times(BARK.fern, 0.95) },
      { x: 0.3, y: 6.8, z: 0.1, r: 0.36, color: times(BARK.fern, 0.8) },
    ],
    6,
    random,
  );
  const head = { x: 0.3, y: 6.7, z: 0.1 };
  for (let k = 0; k < 15; k++) {
    const inner = k % 4 === 3;
    growth.frond(head, k * 2.39996 + random() * 0.2, {
      length: inner ? 3.4 : 5.6 + random() * 0.7,
      rise: inner ? 3 : 2.1 + random() * 0.5,
      droop: inner ? 0.8 : 3 + random() * 0.8,
      pairs: 9,
      width: inner ? 1 : 1.7,
      hang: 0.25,
      light: inner ? [0.75, 1.16] : [0.55, 1.04],
    });
  }
  return growth.geometry(true);
}

/** A palm or a tree fern from further off: a slim stem and a wheel of single leaves. */
export function farPalm() {
  const random = createRandom(33);
  const growth = new Growth();
  growth.stem(
    [
      { x: 0, y: -0.3, z: 0, r: 0.24, color: times(BARK.warm, 0.7) },
      { x: 0.4, y: 7.7, z: 0.1, r: 0.13, color: times(BARK.warm, 0.8) },
    ],
    3,
  );
  for (let k = 0; k < 10; k++)
    growth.leaf({ x: 0.4, y: 7.6, z: 0.1 }, k * 2.39996 + random() * 0.3, {
      length: 4.1 + random() * 0.6,
      width: 1.5,
      rise: k % 2 ? 1.9 : 1.1,
      droop: k % 2 ? 1.6 : 2.9,
      stalk: 0,
      fold: -0.4,
      parts: 2,
      light: [0.55, 1.02],
    });
  return growth.geometry(true);
}

/** A young tree of the storey between: leafy nearly from the ground, clump over clump round a slim stem. */
export function smallTree(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  const at = trunk(growth, random, 7.6, 0.13, BARK.brown, { sides: 5, lean: 0.5, moss: 0.4 });
  const lobes = lobesOf(
    [
      [1.25, 0.9, 2.7, 0.35, 0.8],
      [1.2, -0.75, 3.4, -0.75, 0.8],
      [1.2, -0.35, 4.6, 0.95, 0.85],
      [1.25, 0.7, 5.3, -0.6, 0.85],
      [1.15, -0.45, 6.5, 0.05, 0.9],
      [0.95, 0.35, 7.7, 0.15, 1],
    ],
    true,
  );
  boughs(growth, at, lobes.slice(0, 4), { from: 1.9, thick: 0.06, color: BARK.brown, sides: 3 });
  growth.crown(random, lobes, [0, 4.4, 0], { count: 520, size: 0.56, loose: 1.5, deep: 0.55 });
  // Big single leaves out at the ends of its twigs.
  for (let k = 0; k < 16; k++) {
    const { x, y, z, r } = lobes[k % 6];
    const a = Math.atan2(z, x) + (random() - 0.5) * 2.2;
    growth.leaf({ x: x + Math.cos(a) * r * 0.8, y: y + (random() - 0.4) * r * 0.8, z: z + Math.sin(a) * r * 0.8 }, a, {
      length: 1.25 + random() * 0.3,
      width: 0.6,
      rise: 0.3,
      droop: 0.8,
      stalk: 0,
      parts: 2,
      light: [0.7, 1.06],
    });
  }
  return growth.geometry(true);
}

/** Wild bananas: a stand of great leaves from the ground, folded down their middles, their tips hanging. */
export function bananaPlant(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (const [x, z, tall] of [
    [0, 0, 1],
    [1.35, 0.75, 0.74],
    [-0.9, 1.15, 0.52],
  ]) {
    const height = 3.2 * tall;
    growth.stem(
      [
        { x, y: -0.3, z, r: 0.36 * tall, color: times(VINE, 0.8) },
        { x, y: height * 0.5, z, r: 0.27 * tall, color: VINE },
        { x, y: height, z, r: 0.17 * tall, color: times(VINE, 1.15) },
      ],
      6,
      random,
    );
    const count = tall === 1 ? 9 : tall > 0.6 ? 6 : 5;
    for (let k = 0; k < count; k++) {
      const steep = k % 3;
      growth.leaf({ x, y: height * 0.96, z }, k * 2.39996 + random() * 0.4, {
        length: [5.2, 4.7, 3.7][steep] * tall,
        width: 1.55 * tall,
        rise: [2.2, 3.6, 4.6][steep] * tall,
        droop: [2.6, 1.8, 0.6][steep] * tall,
        stalk: 0.16,
        fold: 0.3,
        parts: 5,
        full: 0.36,
        light: [0.7, [0.95, 1.05, 1.16][steep]],
      });
    }
  }
  return growth.geometry(true);
}

/** Either of those of the storey between from further off: a tall ragged heap of leaves, dark at its foot. */
export function farMound() {
  const random = createRandom(29);
  const growth = new Growth();
  const lobes = lobesOf(
    [
      [2.05, 0.2, 1.9, 0, 1.1],
      [1.8, -0.2, 4.8, 0.15, 1.15],
      [1.1, 0.15, 7.4, -0.1, 1],
    ],
    true,
  );
  growth.crown(random, lobes, [0, 3.6, 0], { count: 46, size: 1.35, loose: 1.1, skirt: -0.7, deep: 0.55 });
  return growth.geometry(true);
}

/** A thicket of young growth: clumps of small leaves with big ones reaching out of them, 1 m tall as it is modelled. */
export function thicket(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  const lobes = lobesOf(
    [
      [0.5, 0.05, 0.42, 0, 0.95],
      [0.42, 0.5, 0.28, 0.2, 0.85],
      [0.42, -0.42, 0.3, 0.3, 0.85],
      [0.4, -0.1, 0.27, -0.5, 0.85],
    ],
    true,
  );
  growth.crown(random, lobes, [0, 0.1, 0], { count: 200, size: 0.24, loose: 1.6, skirt: -0.3, deep: 0.55 });
  for (let k = 0; k < 9; k++) {
    const a = k * 2.39996 + random() * 0.4;
    const high = k / 9;
    growth.leaf({ x: Math.cos(a) * 0.3, y: 0.2 + high * 0.45, z: Math.sin(a) * 0.3 }, a, {
      length: 0.75 - high * 0.2,
      width: 0.27,
      rise: 0.28,
      droop: 0.34,
      stalk: 0.1,
      parts: 3,
      light: [0.66, 1 + high * 0.12],
    });
  }
  return growth.geometry(true);
}

/** A thicket from further off. */
export function farThicket() {
  const random = createRandom(23);
  const growth = new Growth();
  const lobes = lobesOf(
    [
      [0.62, 0.15, 0.4, 0, 0.9],
      [0.5, -0.4, 0.26, 0.15, 0.85],
    ],
    true,
  );
  growth.crown(random, lobes, [0, 0.1, 0], { count: 18, size: 0.58, loose: 1, skirt: -0.3, deep: 0.6 });
  return growth.geometry(true);
}

/** A fern on the forest's floor: fronds that arch up and out from one root and over to their tips. */
export function floorFern(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < 9; k++) {
    const inner = k > 5;
    growth.frond({ x: 0, y: -0.05, z: 0 }, k * 2.39996 + random() * 0.3, {
      length: inner ? 0.75 : 1.15 + random() * 0.25,
      rise: inner ? 0.95 : 0.66 + random() * 0.16,
      droop: inner ? 0.3 : 0.62,
      pairs: 6,
      width: inner ? 0.2 : 0.27,
      bare: 0.18,
      light: inner ? [0.7, 1.18] : [0.6, 1.08],
    });
  }
  return growth.geometry(true);
}

/** A clump of broad leaves as big as a tray, each on its own stalk, folded down the middle and nodding at the tip. */
export function broadLeaves(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < 8; k++) {
    const steep = k % 3;
    growth.leaf({ x: 0, y: -0.05, z: 0 }, k * 2.39996 + random() * 0.4, {
      length: [1.3, 1.1, 0.8][steep] * (0.9 + random() * 0.2),
      width: [0.62, 0.58, 0.48][steep],
      rise: [0.66, 0.92, 1.12][steep],
      droop: [0.5, 0.4, 0.2][steep],
      stalk: 0.42,
      fold: 0.28,
      parts: 3,
      full: 0.32,
      light: [0.74, [0.96, 1.05, 1.16][steep]],
    });
  }
  return growth.geometry(true);
}

/** The low green of the floor, a metre or so across: small leaves and blades close to the ground, and dead leaves lying among them. */
export function groundCover(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < 11; k++) {
    const a = k * 2.39996;
    const out = 0.95 * Math.sqrt((k + 0.3) / 11);
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
    const turn = random() * 6.3;
    const blade = k % 3 === 0;
    growth.leaf({ x, y: -0.02, z }, turn, {
      length: blade ? 0.42 : 0.4,
      width: blade ? 0.07 : 0.24,
      rise: blade ? 0.42 : 0.16 + random() * 0.12,
      droop: 0.12,
      stalk: 0,
      parts: 2,
      light: [0.72, 1 + random() * 0.15],
    });
  }
  return growth.geometry(true);
}

/** Fallen leaves, strewn flat over a couple of metres of the floor, each in a colour of its own. */
export function leafLitter(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < 15; k++) {
    const a = k * 2.39996 + random();
    const out = 1.15 * Math.sqrt((k + 0.3) / 15);
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
    const turn = random() * 6.3;
    const [long, wide] = [0.15 + random() * 0.12, 0.06 + random() * 0.05];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const color = times(FALLEN[k % 4], 0.8 + random() * 0.35);
    const lean = [0, 1, 0, 0.8];
    const point = (u, v, y) => growth.corner(x + c * u - s * v, y, z + s * u + c * v, color, 0, lean);
    const [tail, tip] = [point(-long, 0, 0.03), point(long, 0, 0.05)];
    const curl = 0.05 + random() * 0.05;
    growth.triangle(tail, point(0, wide, curl), tip).triangle(tail, tip, point(0, -wide, curl));
  }
  return growth.geometry(true);
}

const RED = paint('#d8503a');
const GOLD = paint('#efbf55');

/** A heliconia in flower: narrow upright leaves, and stems of red and gold bracts hanging between them. */
export function heliconia(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < 7; k++)
    growth.leaf({ x: 0, y: -0.05, z: 0 }, k * 2.39996 + random() * 0.3, {
      length: 0.75,
      width: 0.27,
      rise: 1.15 + (k % 3) * 0.16,
      droop: 0.3,
      stalk: 0.34,
      parts: 3,
      light: [0.7, 1.1],
    });
  for (let f = 0; f < 3; f++) {
    const a = f * 2.1 + 0.4;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const at = t => [dx * (0.12 + t * 0.4), 1.5 + 0.12 * t - 0.62 * t * t, dz * (0.12 + t * 0.4)];
    const lean = [dx * 0.4, 0.8, dz * 0.4, 0.8];
    const stalk = times(LEAF.side, 0.8);
    growth.triangle(
      growth.corner(-dz * 0.02, 0, dx * 0.02, stalk, 1, lean),
      growth.corner(dz * 0.02, 0, -dx * 0.02, stalk, 1, lean),
      growth.corner(...at(0), stalk, 1, lean),
    );
    for (let i = 0; i < 5; i++) {
      const [p, q] = [at(i / 5), at((i + 1) / 5)];
      const way = (i % 2 ? 1 : -1) * (0.24 - i * 0.025);
      const tip = [lerp(p[0], q[0], 0.7) - dz * way, lerp(p[1], q[1], 0.7) + 0.08, lerp(p[2], q[2], 0.7) + dx * way];
      const red = [p, q, tip].map(corner => growth.corner(...corner, RED, 0, lean));
      const gold = [q, [p[0], p[1] - 0.07, p[2]], tip].map(corner => growth.corner(...corner, GOLD, 0, lean));
      growth.triangle(...red).triangle(...gold);
    }
  }
  return growth.geometry(true);
}

/** A tint for leaves, `[hue, saturation, lightness]` with how far each may stray, from three random numbers. */
export const tintOf = ([h, s, l, dh, ds, dl], random) =>
  new THREE.Color().setHSL(h + (random() - 0.5) * 2 * dh, s + (random() - 0.5) * 2 * ds, l + (random() - 0.5) * 2 * dl);

export const TINTS = {
  canopy: [0.285, 0.5, 0.32, 0.03, 0.08, 0.05],
  // The odd tree in new leaf, and one going over to bronze.
  young: [0.215, 0.5, 0.42, 0.02, 0.08, 0.04],
  bronze: [0.175, 0.46, 0.4, 0.02, 0.06, 0.04],
  giant: [0.265, 0.46, 0.33, 0.02, 0.06, 0.03],
  palm: [0.245, 0.46, 0.38, 0.02, 0.08, 0.04],
  under: [0.28, 0.48, 0.28, 0.025, 0.08, 0.045],
  banana: [0.245, 0.5, 0.36, 0.02, 0.08, 0.04],
  fern: [0.262, 0.48, 0.3, 0.03, 0.1, 0.05],
  broad: [0.285, 0.46, 0.28, 0.025, 0.08, 0.05],
  cover: [0.245, 0.44, 0.3, 0.03, 0.08, 0.05],
  gold: [0.125, 0.85, 0.6, 0.01, 0.05, 0.03],
  pink: [0.935, 0.62, 0.7, 0.015, 0.06, 0.03],
  white: [0.11, 0.45, 0.85, 0.02, 0.06, 0.03],
};

const kinds = new Map();
/**
 * The materials: `trees` for the trees and `floor` for what grows within `range` metres of the camera on
 * the floor, which bends as a car pushes through it. Leaves are single sheets seen from both sides, and
 * the light comes through them, so the back of one is only a little darker than its front.
 */
export const leafMaterials = range => ({
  trees: leafMaterial('boughs', 0, 0.74),
  floor: leafMaterial('grass', range, 0.86),
});

/** One of those, made once for each `range`: `back` is how light the back of a leaf is beside its front. */
function leafMaterial(kind, range, back) {
  const key = `${kind} ${range}`;
  if (!kinds.has(key)) {
    const made = foliageMaterial(kind, range);
    const material = made.clone();
    material.side = THREE.DoubleSide;
    material.defines = { ...made.defines };
    material.onBeforeCompile = shader => {
      made.onBeforeCompile(shader);
      shader.fragmentShader = shader.fragmentShader.replace(
        'gl_FrontFacing ? 1.0 : 0.5',
        `gl_FrontFacing ? 1.0 : ${back.toFixed(2)}`,
      );
    };
    kinds.set(key, material);
  }
  return kinds.get(key);
}

/**
 * Creepers hanging in a curtain from an edge, as over a cliff or a wall: modelled 10 m long, down from
 * y = 0, and `wide` across along x. Their leaves lie over one another, tip down, thinning towards the ends.
 */
export function creepers(seed, { wide = 7, strands = 8 } = {}) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < strands; k++) {
    const x = ((k + 0.5) / strands - 0.5) * wide + (random() - 0.5) * 0.6;
    const long = 3.5 + random() * 6.3;
    const leaves = Math.round(long * 1.7);
    for (let i = 0; i < leaves; i++) {
      const side = i % 2 ? 1 : -1;
      const t = i / leaves;
      const y = 0.4 - t * long - random() * 0.35;
      const size = (0.42 + random() * 0.34) * lerp(1.3, 0.6, t);
      const mx = x + Math.sin(i * 0.5 + k * 2) * 0.3 + side * size * (0.2 + random() * 0.4);
      const z = 0.14 + random() * 0.4;
      const color = times(leafLight(0.25 + random() * 0.5), lerp(1.05, 0.72, t) * (0.84 + random() * 0.28));
      const lean = [side * 0.25, 0.5, 0.82, 0.9];
      const corner = (across, up, out) => growth.corner(mx + across * size, y + up * size, z * out, color, 1, lean);
      const [left, right] = [corner(-0.55, 0.2, 0.4), corner(0.55, 0.3, 0.5)];
      const [mid, tip] = [corner(0.05, -0.1, 1.3), corner(side * 0.2, -1.25, 1)];
      growth.triangle(left, tip, mid).triangle(mid, tip, right);
    }
  }
  return growth.geometry(true);
}
