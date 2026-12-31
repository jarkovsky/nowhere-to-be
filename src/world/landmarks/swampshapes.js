// What grows in the swamp, as geometry: bald cypresses on fluted feet, their crowns in flat feathery
// tiers with grey moss hanging from them; cabbage palms and saw palmettos, their fans cut into narrow
// blades; mangroves on arching roots; live oaks, bleached dead trees, the woods along the far shores,
// and the sedge, reeds and lilies. They are put together as the rainforest's plants are (see Growth in
// rainforest-plants.js) and drawn with the same materials: leaves are painted only with how light they
// are and take each plant's own tint. The trees are modelled in metres, with their feet at the origin.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { bothSides, prism } from '../build.js';
import { addCrown } from '../trees.js';
import { Growth, leafLight, lobesOf, mix, paint, ringOf, times } from './rainforest-plants.js';

export const BARK = '#978b7b';
export const MOSS = '#b0b3a0';

const TRUNK = {
  /** A cypress's: pale grey-brown, green with moss lower down and dark where the water stands against it. */
  cypress: paint('#aaa190'),
  mossy: paint('#858566'),
  wet: paint('#4b4136'),
  palm: paint('#9a8a72'),
  boot: paint('#7c6a52'),
  oak: paint('#85786a'),
  root: paint('#80664f'),
  bleached: paint('#c3bbab'),
};
const HANGING = paint(MOSS);
const DEAD_FROND = paint('#a58c60');
const SEED = paint('#a48a5c');
const CATTAIL = paint('#6d452a');

/** A growing thing of the swamp's: what the rainforest's are made of, and beards of moss, fans and blades. */
class Wetland extends Growth {
  /**
   * A trunk fluted into `ridges` that run together as it rises, through `rows` of [height, how far out
   * its ridges are, and the hollows between them, colour], standing where `at(y)` has its middle.
   */
  fluted(random, ridges, rows, at = () => [0, 0]) {
    const reach = Array.from({ length: ridges }, () => 0.86 + random() * 0.28);
    const rings = rows.map(([y, ridge, hollow, color]) => {
      const [cx, cz] = at(y);
      return Array.from({ length: ridges * 2 }, (_, k) => {
        const on = k % 2 === 0;
        // The ridges differ most at the foot, where they are drawn out furthest.
        const out = on ? lerp(ridge, ridge * reach[k >> 1], Math.min(1, (ridge - hollow) * 5)) : hollow;
        const a = (k / (ridges * 2)) * Math.PI * 2;
        const deep = Math.min(1, ((ridge - hollow) / ridge) * 3.2);
        const tone = times(color, (on ? 1.05 : 1.02 - 0.42 * deep) * (0.93 + random() * 0.14));
        return this.corner(cx + Math.cos(a) * out, y, cz + Math.sin(a) * out, tone, 0);
      });
    });
    for (let i = 0; i + 1 < rings.length; i++) this.band(rings[i], rings[i + 1]);
    return this;
  }

  /** Boughs out to the `lobes` of a crown from a trunk whose middle is `at(y)`, each leaving it a little under its own lobe. */
  limbs(at, lobes, { thick, color, sides = 4, under = 1.2 }) {
    for (const { x, y, z, r, tall = 1 } of lobes) {
      const start = y - under - Math.hypot(x, z) * 0.32;
      const [tx, tz] = at(start);
      const end = y - r * tall * 0.3;
      this.stem(
        [
          { x: tx, y: start, z: tz, r: thick, color },
          { x: lerp(tx, x, 0.5), y: lerp(start, end, 0.42), z: lerp(tz, z, 0.5), r: thick * 0.66, color },
          { x: lerp(tx, x, 0.95), y: end, z: lerp(tz, z, 0.95), r: thick * 0.3, color: times(color, 0.86) },
        ],
        sides,
      );
    }
    return this;
  }

  /** A crown as the rainforest's are, but with its dark inside only `core` as big as its lobes, so that the leaves stand clear of it. */
  *crownSlices(random, lobes, middle, look) {
    if (!look.core) return yield* super.crownSlices(random, lobes, middle, look);
    const inside = lobes.map(lobe => ({ ...lobe, r: lobe.r * look.core }));
    addCrown(this, random, inside, middle, { lumpy: 0.12, deep: look.deep });
    return yield* this.leavesSlices(random, lobes, middle, look);
  }

  /** A beard of moss: a few ragged strands hanging side by side from (x, y, z), the longest `long` metres, each widest near its top. */
  beard(random, x, y, z, long, wide, strands = 3) {
    for (let k = 0; k < strands; k++) {
      const a = random() * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [bx, bz] = [x + (random() - 0.5) * wide * 1.7, z + (random() - 0.5) * wide * 1.7];
      const length = long * (k ? 0.4 + random() * 0.45 : 1);
      const w = wide * (0.55 + random() * 0.5) * 0.5;
      const color = times(HANGING, 0.74 + random() * 0.36);
      const lean = [c * 0.3, 0.75, s * 0.3, 0.85];
      const drift = (random() - 0.5) * 0.3;
      const point = (across, down, tone) =>
        this.corner(
          bx + c * across * w + drift * down,
          y - length * down,
          bz + s * across * w + drift * down,
          times(color, tone),
          0,
          lean,
        );
      const [p, q] = [point(-0.5, 0, 0.78), point(0.5, 0, 0.78)];
      const [r, t] = [point(-1, 0.3 + random() * 0.12, 1), point(0.9, 0.2 + random() * 0.12, 1.05)];
      const u = point(0.35, 0.66, 1);
      this.triangle(p, r, q)
        .triangle(q, r, t)
        .triangle(r, u, t)
        .triangle(r, point(-0.2, 1, 0.92), u);
    }
    return this;
  }

  /** Beards of moss from the undersides of the `lobes` of a crown, `each` to a lobe, from `short` to `long` metres. */
  beards(random, lobes, each, [short, long], wide = 0.3) {
    for (const { x, y, z, r, tall = 1 } of lobes)
      for (let k = 0; k < each; k++) {
        const a = random() * Math.PI * 2;
        const out = r * (0.35 + random() * 0.55);
        const from = y - r * tall * (0.72 - 0.5 * (out / r) ** 2);
        this.beard(
          random,
          x + Math.cos(a) * out,
          from,
          z + Math.sin(a) * out,
          lerp(short, long, random() ** 1.6),
          wide,
        );
      }
    return this;
  }

  /**
   * A palm's fan: from `base` out towards `angle` and `up` on a `stalk`, with `blades` narrow ones
   * spread round its end like the fingers of a hand, each folded down its middle and its tip hanging a
   * little by `droop`. `size` is how long the middle ones are, and `spread` how far round they go.
   */
  fan(base, angle, { up, stalk, size, blades = 11, spread = 2.1, droop = 0.2, wide = 0.1, light = 1, dead = false }) {
    const [ca, sa, cu, su] = [Math.cos(angle), Math.sin(angle), Math.cos(up), Math.sin(up)];
    const out = [ca * cu, su, sa * cu];
    const side = [-sa, 0, ca];
    const face = [-ca * su, cu, -sa * su];
    const hub = out.map((v, i) => [base.x, base.y, base.z][i] + v * stalk);
    const [tint, green] = dead ? [0, DEAD_FROND] : [1, times(leafLight(0.75), light)];
    const lean = [ca * 0.25 + face[0] * 0.4, 0.85, sa * 0.25 + face[2] * 0.4, 0.8];
    if (stalk > 0.15) {
      const thin = 0.022 * (1 + size * 0.5);
      const foot = [-1, 1].map(k =>
        this.corner(base.x + side[0] * thin * k, base.y, base.z + side[2] * thin * k, times(green, 0.55), tint, lean),
      );
      this.triangle(foot[0], foot[1], this.corner(...hub, times(green, 0.8), tint, lean));
    }
    for (let k = 0; k < blades; k++) {
      const t = blades > 1 ? (k / (blades - 1)) * 2 - 1 : 0;
      const a = t * spread;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const along = out.map((v, i) => v * c + side[i] * s);
      const across = out.map((v, i) => side[i] * c - v * s);
      const long = size * (1 - 0.32 * t * t) * (k % 2 ? 0.93 : 1.04);
      const half = size * wide * 0.5;
      const own = 0.9 + 0.16 * ((k * 0.62) % 1);
      const point = (far, off, lift, tone) =>
        this.corner(
          hub[0] + along[0] * far * long + across[0] * off + face[0] * lift,
          hub[1] + along[1] * far * long + across[1] * off + face[1] * lift - droop * size * far * far * far,
          hub[2] + along[2] * far * long + across[2] * off + face[2] * lift,
          times(green, tone * own),
          tint,
          lean,
        );
      const [root, tip] = [point(0.02, 0, 0, 0.62), point(1, 0, 0, 1.12)];
      this.triangle(root, tip, point(0.5, half, half * 0.5, 1.04));
      this.triangle(root, point(0.5, -half, half * 0.5, 0.8), tip);
    }
    return this;
  }

  /** A blade of sedge from (x, z), `high` and leaning over by `lean` metres towards `angle`, bent in `parts`. */
  blade(x, z, angle, high, lean, wide, { parts = 2, light = 1, color = null, foot = -0.05 } = {}) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [tone, tint] = color ? [color, 0] : [[1.05, 1.06, 0.92], 1];
    const row = t => {
      const out = lean * t * t;
      const half = (wide / 2) * (1 - t * 0.55);
      return [-1, 1].map(k =>
        this.corner(
          x + c * out - s * half * k,
          foot + (high - foot) * t * (1 - 0.12 * t),
          z + s * out + c * half * k,
          times(tone, light * (0.62 + 0.42 * t)),
          tint,
          UP,
        ),
      );
    };
    let below = row(0);
    for (let i = 1; i < parts; i++) {
      const above = row(i / parts);
      this.triangle(below[0], below[1], above[0]).triangle(above[0], below[1], above[1]);
      below = above;
    }
    this.triangle(
      below[0],
      below[1],
      this.corner(x + c * lean, high * 0.88, z + s * lean, times(tone, light * 1.08), tint, UP),
    );
    return this;
  }
}

/** Sedge is lit as the ground under it is, not blade by blade. */
const UP = [0, 1, 0, 1];

// --- Plainer things, for what is put together out of parts ----------------------------------------

/**
 * A trunk through `rings` of [height, radius, how deeply fluted, x, z], with `sides` faces round it: every
 * other corner is pushed in by the fluting, as a cypress's foot is.
 */
export function trunkGeometry(rings, sides) {
  const points = [];
  const corner = ([y, r, flute, dx = 0, dz = 0], k) => {
    const a = (k / sides) * Math.PI * 2;
    const reach = r * (k % 2 ? 1 - flute : 1 + flute);
    return [dx + Math.cos(a) * reach, y, dz + Math.sin(a) * reach];
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < sides; k++) {
      const [a, b] = [corner(rings[i], k), corner(rings[i], k + 1)];
      const [c, d] = [corner(rings[i + 1], k), corner(rings[i + 1], k + 1)];
      points.push(a, c, b, b, c, d);
    }
  }
  return prism(points);
}

/** `growth` as a part: painted in its own colours, its leaves with `color` over them, and seen from both sides. */
function partOf(growth, color = '#ffffff') {
  const geometry = growth.geometry();
  const { position, color: painted, tinted } = geometry.attributes;
  const both = bothSides(geometry);
  const colors = new Float32Array(position.count * 6);
  const tint = new THREE.Color(color).toArray();
  for (let i = 0; i < position.count; i += 3) {
    [0, 1, 2, 0, 2, 1].forEach((from, k) => {
      for (let c = 0; c < 3; c++)
        colors[(i * 2 + k) * 3 + c] = painted.array[(i + from) * 3 + c] * (tinted.array[i + from] ? tint[c] : 1);
    });
  }
  both.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return both;
}

/** Hangs a beard of moss `long` metres down from (x, y, z), `wide` to either side, turned by `turn`. */
export function addMoss(parts, x, y, z, long, wide, turn) {
  const random = createRandom(Math.round(Math.abs(x * 131 + y * 57 + z * 91 + turn * 7)) + 1);
  parts.add(partOf(new Wetland().beard(random, x, y, z, long, wide * 1.7, 2)), null);
}

/** A limb from one point to another, thinning as it goes. */
export function addLimb(parts, from, to, thick, color, sides = 3) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const along = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
  const middle = a.clone().add(b).multiplyScalar(0.5);
  const shape = new THREE.CylinderGeometry(thick * 0.55, thick, along.length(), sides, 1, true);
  parts.add(shape, color, new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(1, 1, 1)));
}

/** Adds a spray of leaves painted `color` outright, for a tree that is not one of the scattered ones: a few flat clumps, `r` metres across to either side. */
export function addSpray(parts, r, color, { x, y, z }) {
  const random = createRandom(Math.round(Math.abs(x * 31 + z * 17 + r * 100)) + 3);
  const lobes = lobesOf(
    [[r * 0.62, 0, r * 0.18, 0, 0.5], ...ringOf(random, 4, r * 0.62, 0, r * 0.5, { tall: 0.48, stray: r * 0.2 })],
    true,
  );
  const spray = new Wetland().crown(random, lobes, [0, -r * 0.6, 0], {
    count: 96,
    size: 0.62,
    loose: 1.5,
    skirt: -0.6,
  });
  parts.add(partOf(spray, color), null, { x, y, z });
}

// --- The trees ------------------------------------------------------------------------------------

/** The two cypresses: how they lean, and the lobes of their crowns. */
const CYPRESS = [
  // An old one: flat-topped, wide tiers of leaves on level boughs.
  {
    lean: [-0.3, 0.12],
    lobes: random =>
      lobesOf([
        ...ringOf(random, 6, 2.75, 12.7, 1.22, { tall: 0.4, stray: 1 }),
        ...ringOf(random, 4, 1.55, 14.1, 1.2, { tall: 0.42, stray: 0.5, turn: 0.4 }),
        [1.25, -0.25, 15.1, 0.1, 0.42],
        [1.05, 2.3, 11, -0.9, 0.42],
        [0.95, -2.1, 10.5, 1, 0.42],
      ]),
    leaves: { count: 1050, size: 0.5, loose: 1.7, skirt: -0.75, deep: 0.62 },
    beards: 4,
  },
  // A younger one: narrow, small feathery tiers one above another up to a point.
  {
    lean: [0.35, -0.2],
    lobes: random =>
      lobesOf([
        ...ringOf(random, 3, 1.3, 10.2, 0.92, { tall: 0.5, stray: 0.9 }),
        ...ringOf(random, 4, 1.5, 11.7, 1, { tall: 0.5, stray: 0.8, turn: 0.8 }),
        ...ringOf(random, 3, 1.1, 13.2, 0.95, { tall: 0.55, stray: 0.6, turn: 0.2 }),
        [0.9, 0.35, 14.6, -0.2, 0.62],
        [0.58, 0.35, 15.7, -0.2, 1],
      ]),
    leaves: { count: 900, size: 0.48, loose: 1.7, skirt: -0.75, deep: 0.62 },
    beards: 3,
  },
];

/** Where the middle of a cypress's trunk is at any height. */
const leaning =
  ([x, z]) =>
  y => {
    const t = Math.max(0, y / 14) ** 1.5;
    return [x * t, z * t];
  };

/**
 * A bald cypress, about sixteen metres tall, one of two. Its foot goes straight down as far as the
 * water ever comes, so that it meets its image.
 */
export function* cypressGeometry(kind) {
  const random = createRandom(7203 + kind);
  const { lean, lobes: plan, leaves, beards } = CYPRESS[kind];
  const at = leaning(lean);
  const growth = new Wetland();
  const { cypress, mossy, wet } = TRUNK;
  growth.fluted(
    random,
    kind ? 7 : 8,
    [
      [-0.7, 1.24, 0.86, times(wet, 0.8)],
      [0.36, 1.2, 0.82, wet],
      [0.6, 1.08, 0.74, mix(wet, mossy, 0.7)],
      [1.2, 0.8, 0.57, mix(mossy, cypress, 0.5)],
      [2.3, 0.57, 0.44, cypress],
      [4.2, 0.42, 0.355, times(cypress, 1.04)],
      [8, 0.31, 0.285, times(cypress, 0.96)],
      [11.5, 0.2, 0.19, times(cypress, 0.9)],
      [15, 0.05, 0.05, times(cypress, 0.75)],
    ],
    at,
  );
  const lobes = plan(random);
  growth.limbs(at, lobes.slice(0, 13), { thick: 0.12, color: times(cypress, 0.9) });
  yield* growth.crownSlices(random, lobes, [0, 10.6, 0], leaves);
  growth.beards(random, lobes, beards, [0.7, 2.9], 0.34);
  return yield* growth.geometrySlices(true);
}

/** Either of them far off, and with `image` what is made out of it in the water. */
export function* plainCypressGeometry(image = false) {
  const random = createRandom(7207);
  const growth = new Wetland();
  const { cypress, wet } = TRUNK;
  // Its image hangs from the foot of the near one, and so has to be as wide and as round as that is.
  const foot = image
    ? [
        { x: 0, y: -0.7, z: 0, r: 1.12, color: wet },
        { x: 0, y: 0.4, z: 0, r: 1.08, color: wet },
        { x: 0, y: 1.2, z: 0, r: 0.72, color: times(cypress, 0.8) },
        { x: 0, y: 2.5, z: 0, r: 0.5, color: times(cypress, 0.9) },
      ]
    : [
        { x: 0, y: -0.7, z: 0, r: 1.1, color: wet },
        { x: 0, y: 1.9, z: 0, r: 0.56, color: times(cypress, 0.9) },
      ];
  growth.stem([...foot, { x: 0, y: 12.6, z: 0, r: 0.16, color: times(cypress, 0.84) }], image ? 8 : 4);
  const lobes = lobesOf(
    [
      [1.75, 1.45, 12.4, 0.6, 0.42],
      [1.7, -1.5, 12, -0.5, 0.42],
      [1.6, 0.1, 13, -1.5, 0.42],
      [1.8, -0.1, 14.4, 0.4, 0.42],
      [1.15, 0.5, 10.6, 1.1, 0.42],
    ],
    true,
  );
  yield* growth.crownSlices(random, lobes, [0, 10.6, 0], {
    count: image ? 96 : 90,
    size: image ? 0.92 : 0.98,
    loose: 1.4,
    skirt: -0.7,
    deep: 0.55,
  });
  return yield* growth.geometrySlices(true);
}

/** Cypress knees: a handful of smooth pegs, waisted and round-headed, standing up out of the water by a tree. */
export function kneesGeometry() {
  const random = createRandom(7204);
  const growth = new Wetland();
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const out = 0.12 + Math.sqrt(k / 9) * 0.95;
    const high = 0.4 + random() * 0.62;
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
    const [lx, lz] = [(random() - 0.5) * 0.16, (random() - 0.5) * 0.16];
    const [low, top] = [mix(TRUNK.wet, TRUNK.mossy, 0.3), mix(TRUNK.cypress, TRUNK.root, 0.25)];
    growth.stem(
      [
        { x, y: -0.35, z, r: 0.19, color: low },
        { x: x + lx * 0.5, y: high * 0.45, z: z + lz * 0.5, r: 0.105, color: mix(low, top, 0.7) },
        { x: x + lx, y: high * 0.86, z: z + lz, r: 0.085, color: top },
        { x: x + lx, y: high, z: z + lz, r: 0.012, color: times(top, 1.12) },
      ],
      5,
      random,
    );
  }
  return growth.geometry(true);
}

/** Cabbage palms, `count` of them leaning out from one foot: ringed trunks under round heads of fans, a few of them dead and hanging. */
export function palmGeometry(count = 1) {
  const random = createRandom(7230 + count);
  const growth = new Wetland();
  for (let n = 0; n < count; n++) {
    const turn = n * 2.1 + 0.3;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const high = 6.9 - n * 1.5;
    const lean = count > 1 ? 0.9 + n * 0.5 : 0.42;
    const foot = count > 1 ? 0.3 : 0;
    const at = t => foot + lean * t ** 1.5;
    const rings = 9;
    growth.stem(
      Array.from({ length: rings + 1 }, (_, i) => {
        const t = i / rings;
        return {
          x: c * at(t),
          y: lerp(-0.3, high, t),
          z: s * at(t),
          // The old leaves' stubs make it thicker and rougher under its head.
          r: (i === 0 ? 0.3 : 0.18 + 0.05 * smoothstep(t, 0.6, 0.95)) * (i % 2 ? 1.07 : 0.94),
          color: times(mix(TRUNK.palm, TRUNK.boot, smoothstep(t, 0.55, 0.95)), i % 2 ? 0.86 : 1.06),
        };
      }),
      6,
      random,
    );
    const head = { x: c * at(1), y: high, z: s * at(1) };
    const fans = n ? 17 : 21;
    for (let k = 0; k < fans; k++) {
      const t = k / (fans - 1);
      growth.fan(head, k * 2.39996 + n, {
        up: 1.35 - t * 1.85,
        stalk: 0.75 + (k % 3) * 0.12,
        size: 1.2 + (k % 4) * 0.06,
        blades: 10,
        spread: 1.9,
        droop: 0.3 + t * 0.25,
        wide: 0.17,
        light: 1.12 - t * 0.5,
      });
    }
    for (let k = 0; k < 5; k++)
      growth.fan({ ...head, y: high - 0.12 }, k * 1.3 + n, {
        up: -1.15,
        stalk: 0.4,
        size: 1,
        blades: 6,
        spread: 1.1,
        droop: 0.1,
        wide: 0.2,
        dead: true,
      });
  }
  return growth.geometry(true);
}

export function plainPalmGeometry() {
  const growth = new Wetland();
  growth.stem(
    [
      { x: 0, y: -0.3, z: 0, r: 0.24, color: times(TRUNK.palm, 0.8) },
      { x: 0.42, y: 6.9, z: 0, r: 0.2, color: times(TRUNK.boot, 0.9) },
    ],
    3,
  );
  for (let k = 0; k < 15; k++)
    growth.fan({ x: 0.42, y: 6.9, z: 0 }, k * 2.39996, {
      up: 1.3 - (k / 14) * 1.9,
      stalk: 0.6,
      size: 1.4,
      blades: 5,
      spread: 1.6,
      droop: 0.3,
      wide: 0.38,
      light: 1.05 - (k / 14) * 0.5,
    });
  return growth.geometry(true);
}

/** The boughs of a live oak, each out to a clump of its leaves: [radius, x, y, z, how much taller than wide]. */
const OAK = [
  [2.1, 0.3, 7.7, 0.2, 0.55],
  [1.95, 3.1, 6.8, 0.9, 0.52],
  [1.95, -2.9, 6.9, -0.6, 0.52],
  [1.8, 0.7, 6.8, -3, 0.52],
  [1.85, -0.8, 6.7, 3, 0.52],
  [1.6, 5.1, 5.5, -0.9, 0.5],
  [1.6, -5, 5.6, 1, 0.5],
  [1.5, 2.8, 5.6, 3.4, 0.5],
  [1.45, -2.9, 5.6, -3.4, 0.5],
  [1.3, 1.6, 8.3, -1.1, 0.55],
];

/** A live oak: a thick short trunk, long crooked boughs held out low and wide, and moss hanging from all of them. */
export function* oakGeometry() {
  const random = createRandom(7240);
  const growth = new Wetland();
  const { oak, mossy } = TRUNK;
  growth.fluted(random, 6, [
    [-0.4, 1.12, 0.78, times(oak, 0.7)],
    [0.35, 0.78, 0.62, mix(oak, mossy, 0.5)],
    [1.2, 0.6, 0.53, mix(oak, mossy, 0.3)],
    [2.7, 0.58, 0.54, oak],
    [3.5, 0.36, 0.34, times(oak, 0.8)],
  ]);
  const lobes = lobesOf(OAK);
  lobes.forEach(({ x, y, z, r, tall }, k) => {
    const color = times(oak, 0.95);
    growth.stem(
      [
        { x: x * 0.04, y: 2.2 + (k % 3) * 0.3, z: z * 0.04, r: 0.34, color },
        { x: x * 0.42 + (k % 2 ? 0.2 : -0.2), y: 3.7 + (k % 3) * 0.4, z: z * 0.42, r: 0.22, color },
        { x: x * 0.74, y: 4.2 + (y - 4.2) * 0.42, z: z * 0.74, r: 0.15, color },
        { x: x * 0.95, y: y - r * tall * 0.3, z: z * 0.95, r: 0.06, color: times(color, 0.85) },
      ],
      5,
      random,
    );
  });
  yield* growth.crownSlices(random, lobes, [0, 3.6, 0], {
    count: 1250,
    size: 0.56,
    loose: 1.5,
    skirt: -0.7,
    deep: 0.58,
  });
  growth.beards(random, lobes, 7, [0.8, 2.6], 0.36);
  return yield* growth.geometrySlices(true);
}

export function* plainOakGeometry() {
  const random = createRandom(7241);
  const growth = new Wetland();
  growth.stem(
    [
      { x: 0, y: -0.3, z: 0, r: 0.8, color: times(TRUNK.oak, 0.8) },
      { x: 0, y: 5.6, z: 0, r: 0.4, color: times(TRUNK.oak, 0.7) },
    ],
    4,
  );
  const lobes = lobesOf(
    [
      [3, 0, 7.2, 0, 0.45],
      [2.6, 3.3, 6.2, 0.6, 0.42],
      [2.6, -3.3, 6.3, -0.5, 0.42],
      [2.5, 0.3, 6.1, 3, 0.42],
      [2.5, -0.3, 6.1, -3, 0.42],
    ],
    true,
  );
  yield* growth.crownSlices(random, lobes, [0, 3.6, 0], {
    count: 150,
    size: 1.35,
    loose: 1.3,
    skirt: -0.6,
    deep: 0.55,
  });
  return yield* growth.geometrySlices(true);
}

/** A mangrove: roots that arch out from a short trunk and down into the water, some of them forking, under a low dense crown of glossy leaves. */
export function* mangroveGeometry() {
  const random = createRandom(7260);
  const growth = new Wetland();
  const { root, wet } = TRUNK;
  growth.stem(
    [
      { x: 0, y: 0.9, z: 0, r: 0.12, color: root },
      { x: 0.03, y: 1.7, z: 0, r: 0.2, color: root },
      { x: 0.15, y: 3.4, z: 0.1, r: 0.12, color: times(root, 0.9) },
    ],
    5,
    random,
  );
  /** A root from `top` metres up one side of the trunk, over and down to the bottom `out` metres off. */
  const arch = (a, top, out, thick, from = 0) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    growth.stem(
      [
        [from, 0, 1],
        [lerp(from, out, 0.24), 0.06, 0.95],
        [lerp(from, out, 0.5), -0.2, 0.88],
        [lerp(from, out, 0.76), -0.56, 0.8],
        [out, -1, 0.7],
      ].map(([r, down, tone], i) => {
        const y = down > 0 ? top + down : lerp(top, -0.8, -down);
        return {
          x: c * r,
          y,
          z: s * r,
          r: thick * (1 - i * 0.1),
          color: times(mix(root, wet, smoothstep(y, 0.45, 0.05)), tone * (0.95 + random() * 0.2)),
        };
      }),
      4,
    );
  };
  for (let k = 0; k < 13; k++) {
    const a = k * 2.39996 + random() * 0.3;
    const top = 0.85 + (k % 4) * 0.27 + random() * 0.2;
    arch(a, top, 0.95 + top * 0.95 + random() * 0.6, 0.058);
    // Every other one puts down a second from its shoulder.
    if (k % 2) arch(a + 0.3, top * 0.8, 1.5 + random() * 1.1, 0.04, 0.55);
  }
  const lobes = lobesOf([
    [1.25, 0.1, 4, 0, 0.72],
    ...ringOf(random, 5, 1.35, 3.35, 1.02, { tall: 0.66, stray: 0.4 }),
    [0.8, -0.5, 4.55, 0.4, 0.75],
  ]);
  growth.limbs(() => [0.1, 0.06], lobes.slice(1, 6), { thick: 0.07, color: root, sides: 3, under: 0.6 });
  yield* growth.crownSlices(random, lobes, [0, 2.2, 0], {
    count: 620,
    size: 0.38,
    loose: 1.5,
    skirt: -0.8,
    deep: 0.56,
  });
  return yield* growth.geometrySlices(true);
}

/** The same from far off. As an `image` it has hardly any roots: with all of them, they and their image close up into a cage. */
export function plainMangroveGeometry(image = false) {
  const random = createRandom(7261);
  const growth = new Wetland();
  const color = mix(TRUNK.root, TRUNK.wet, 0.4);
  for (let k = 0; k < (image ? 3 : 8); k++) {
    const a = k * (image ? 2.2 : 2.39996);
    const out = 1.5 + ((k * 0.62) % 1) * 1.1;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    growth.stem(
      [
        { x: 0, y: 1.9, z: 0, r: 0.09, color },
        { x: c * out * 0.45, y: 1.3, z: s * out * 0.45, r: 0.07, color },
        { x: c * out, y: -0.7, z: s * out, r: 0.05, color },
      ],
      3,
    );
  }
  const lobes = lobesOf(
    [
      [1.75, 0.6, 3.5, 0.3, 0.62],
      [1.65, -0.7, 3.6, -0.4, 0.66],
      [1.2, 0, 4.2, 0, 0.7],
    ],
    true,
  );
  growth.crown(random, lobes, [0, 2.2, 0], { count: 130, size: 0.62, loose: 1.4, skirt: -0.7, deep: 0.52 });
  return growth.geometry(true);
}

/** A dead tree, bleached grey: a tapering fluted trunk, broken off, with a few bare crooked arms and a little moss. */
export function snagGeometry() {
  const random = createRandom(7270);
  const growth = new Wetland();
  const { bleached } = TRUNK;
  const at = y => [0.5 * (Math.max(0, y) / 8.6) ** 1.4, 0.2 * (Math.max(0, y) / 8.6)];
  growth.fluted(
    random,
    5,
    [
      [-0.7, 0.68, 0.46, times(TRUNK.wet, 1.1)],
      [0.3, 0.58, 0.4, mix(TRUNK.wet, bleached, 0.4)],
      [1.4, 0.36, 0.28, times(bleached, 0.9)],
      [4.5, 0.24, 0.21, bleached],
      [8.3, 0.13, 0.11, bleached],
      [9, 0.02, 0.05, times(bleached, 0.85)],
    ],
    at,
  );
  for (const [y, turn, out, rise] of [
    [4.4, 0.4, 1.9, 1.1],
    [5.6, 2.9, 1.7, 1.3],
    [6.7, 4.8, 1.4, 0.8],
    [7.6, 1.6, 0.8, 0.9],
  ]) {
    const [tx, tz] = at(y);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [bx, bz] = [tx + c * out, tz + s * out];
    growth.stem(
      [
        { x: tx, y, z: tz, r: 0.1, color: bleached },
        { x: tx + c * out * 0.55, y: y + rise * 0.12, z: tz + s * out * 0.55, r: 0.075, color: bleached },
        { x: bx, y: y + rise * 0.6, z: bz, r: 0.05, color: bleached },
        { x: bx + c * 0.25 - s * 0.2, y: y + rise * 1.35, z: bz + s * 0.25 + c * 0.2, r: 0.012, color: bleached },
      ],
      4,
    );
    if (out > 1) growth.beard(random, tx + c * out * 0.6, y + rise * 0.15, tz + s * out * 0.6, 1.1 + random(), 0.3, 2);
  }
  return growth.geometry(true);
}

/** A wax myrtle: a loose bush of small leaves, wider than it is tall. */
export function myrtleGeometry() {
  const random = createRandom(7280);
  const growth = new Wetland();
  const lobes = lobesOf(
    [
      [0.82, 0.05, 1.15, 0, 0.95],
      [0.72, 0.85, 0.68, 0.35, 0.85],
      [0.7, -0.8, 0.75, -0.3, 0.9],
      [0.62, 0.15, 0.55, -0.85, 0.85],
      [0.62, -0.25, 0.5, 0.85, 0.85],
      [0.45, 0.5, 1.55, -0.35, 1],
    ],
    true,
  );
  growth.crown(random, lobes, [0, 0.2, 0], { count: 900, size: 0.19, loose: 1.6, skirt: -0.5, deep: 0.48, core: 0.86 });
  return growth.geometry(true);
}

export function plainMyrtleGeometry() {
  const random = createRandom(7281);
  const growth = new Wetland();
  const lobes = lobesOf(
    [
      [1.05, 0.25, 0.85, 0.1, 0.85],
      [0.85, -0.6, 0.65, -0.15, 0.85],
    ],
    true,
  );
  growth.crown(random, lobes, [0, 0.1, 0], { count: 90, size: 0.4, loose: 1.5, skirt: -0.3, deep: 0.54 });
  return growth.geometry(true);
}

/** A saw palmetto: a low burst of fans from the ground, each on a stalk of its own. */
export function palmettoGeometry() {
  const random = createRandom(7290);
  const growth = new Wetland();
  for (let k = 0; k < 11; k++) {
    const steep = k / 10;
    const a = k * 2.39996 + random() * 0.4;
    const root = 0.25 * (1 - steep);
    growth.fan({ x: Math.cos(a) * root, y: 0, z: Math.sin(a) * root }, a, {
      up: 0.35 + steep * 0.95,
      stalk: 0.5 + random() * 0.22 + steep * 0.12,
      size: 0.74 + random() * 0.14,
      blades: 11,
      spread: 2,
      droop: 0.14,
      wide: 0.13,
      light: 0.86 + steep * 0.3,
    });
  }
  return growth.geometry(true);
}

/** A palmetto from further off. */
export function plainPalmettoGeometry() {
  const growth = new Wetland();
  for (let k = 0; k < 7; k++)
    growth.fan({ x: 0, y: 0, z: 0 }, k * 2.39996, {
      up: 0.35 + (k / 6) * 0.9,
      stalk: 0.55,
      size: 0.86,
      blades: 5,
      spread: 1.7,
      droop: 0.14,
      wide: 0.32,
      light: 0.86 + (k / 6) * 0.28,
    });
  return growth.geometry(true);
}

const WOODS = {
  beside: { count: 2300, size: 0.07, loose: 1.5, skirt: -0.85, deep: 0.5, core: 0.84 },
  close: { count: 580, size: 0.115, loose: 1.5, skirt: -0.75, deep: 0.5, core: 0.84 },
  far: { count: 76, size: 0.258, loose: 1.4, skirt: -0.35, deep: 0.58, core: 0.9 },
};

/**
 * A stand of the woods that close the far shores: crowns over crowns, 1 m from the middle to the edge, taller
 * than they are wide and uneven along the top, with a few pale trunks showing in their shade. `look` is how
 * close they are seen from: 'beside' the road, 'close' over a stretch of water, or 'far'.
 */
export function* woodsGeometry(look) {
  const random = createRandom(7297);
  const growth = new Wetland();
  const color = times(TRUNK.cypress, 0.62);
  for (const [x, z, high] of [
    [0.36, 0.3, 0.9],
    [-0.42, 0.28, 0.8],
    [0.02, -0.4, 0.95],
    [0.05, 0.52, 0.7],
  ].slice(look === 'far' ? 2 : 0))
    growth.stem(
      [
        { x, y: -0.5, z, r: 0.05, color: times(color, 0.7) },
        { x, y: high, z, r: 0.022, color },
      ],
      3,
    );
  const lobes = lobesOf(
    [
      [0.5, 0.36, 0.62, 0.2, 0.62],
      [0.46, -0.44, 0.52, 0.24, 0.66],
      [0.46, -0.05, 0.72, -0.4, 0.62],
      [0.36, 0.22, 1.08, 0.05, 0.62],
      [0.3, -0.32, 0.96, -0.05, 0.66],
    ],
    look === 'far',
  );
  yield* growth.crownSlices(random, lobes, [0, 0.1, 0], {
    ...WOODS[look],
  });
  return yield* growth.geometrySlices(true);
}

// --- The sedge, the reeds and the lilies ----------------------------------------------------------

/** A tussock of sedge, about a metre high: fine blades arching out all round it, and stems gone to seed standing over them. */
export function sedgeGeometry() {
  const random = createRandom(7301);
  const growth = new Wetland();
  for (let k = 0; k < 17; k++) {
    const t = k / 17;
    const a = k * 2.39996 + random() * 0.5;
    const out = 0.05 + 0.24 * Math.sqrt(random());
    growth.blade(
      Math.cos(a) * out,
      Math.sin(a) * out,
      a,
      0.72 + random() * 0.5,
      0.65 - t * 0.5 + random() * 0.1,
      0.05,
      {
        light: 0.84 + random() * 0.3,
      },
    );
  }
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + 0.5;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [high, lean] = [1.3 + random() * 0.3, 0.16 + random() * 0.12];
    growth.blade(c * 0.08, s * 0.08, a, high, lean, 0.022, { parts: 1 });
    // Its seeds, in a few loose brown tufts down one side.
    for (let i = 0; i < 3; i++) {
      const y = high * 0.88 - i * 0.13;
      const [x, z] = [c * (0.08 + lean) * (1 - i * 0.06), s * (0.08 + lean) * (1 - i * 0.06)];
      const color = times(SEED, 0.85 + random() * 0.35);
      const way = i % 2 ? 1 : -1;
      growth.triangle(
        growth.corner(x, y + 0.08, z, color, 0, UP),
        growth.corner(x - s * 0.045 * way, y - 0.04, z + c * 0.045 * way, color, 0, UP),
        growth.corner(x + c * 0.03, y - 0.09, z + s * 0.03, color, 0, UP),
      );
    }
  }
  return growth.geometry(true);
}

/** A drift of sedge a couple of metres across, for filling the ground between the tussocks and beyond them: few, broad blades. */
export function driftGeometry() {
  const random = createRandom(7303);
  const growth = new Wetland();
  for (let k = 0; k < 13; k++) {
    const a = k * 2.39996;
    const out = 0.92 * Math.sqrt((k + 0.4) / 13);
    growth.blade(
      Math.cos(a) * out,
      Math.sin(a) * out,
      random() * 6.3,
      0.62 + random() * 0.46,
      0.2 + random() * 0.3,
      0.13,
      {
        parts: 1,
        light: 0.86 + random() * 0.26,
      },
    );
  }
  return growth.geometry(true);
}

/** Reeds: long arching leaves, tall stalks each with its brown head like a cigar, and one or two with a feathery plume. */
export function reedGeometry() {
  const random = createRandom(7305);
  const growth = new Wetland();
  for (let k = 0; k < 16; k++) {
    const a = k * 2.39996 + random() * 0.6;
    const out = 0.46 * Math.sqrt(random());
    growth.blade(Math.cos(a) * out, Math.sin(a) * out, a, 1.4 + random() * 0.85, 0.2 + random() * 0.5, 0.1, {
      parts: 2,
      light: 0.8 + random() * 0.3,
    });
  }
  for (let k = 0; k < 6; k++) {
    const a = k * 2.39996 + 1;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out = 0.1 + 0.32 * random();
    const [x, z] = [c * out, s * out];
    const high = 1.75 + random() * 0.6;
    const [tx, tz] = [x + c * 0.12, z + s * 0.12];
    growth.stem(
      [
        { x, y: -0.1, z, r: 0.024, color: [0.52, 0.58, 0.34] },
        { x: tx, y: high, z: tz, r: 0.016, color: [0.52, 0.54, 0.32] },
      ],
      3,
    );
    if (k % 3 === 2) {
      // A plume, nodding over to one side.
      for (let i = 0; i < 5; i++) {
        const y = high + 0.12 - i * 0.1;
        const w = 0.025 + i * 0.01;
        const color = times(SEED, 0.95 + random() * 0.35);
        growth.triangle(
          growth.corner(tx + c * i * 0.01, y + 0.14, tz + s * i * 0.01, color, 0, UP),
          growth.corner(tx - s * w, y - 0.08, tz + c * w, color, 0, UP),
          growth.corner(tx + s * w + c * 0.1, y - 0.1, tz - c * w + s * 0.1, times(color, 0.86), 0, UP),
        );
      }
      continue;
    }
    growth.stem(
      [
        { x: lerp(x, tx, 0.78), y: high - 0.36, z: lerp(z, tz, 0.78), r: 0.02, color: CATTAIL },
        { x: lerp(x, tx, 0.8), y: high - 0.33, z: lerp(z, tz, 0.8), r: 0.034, color: CATTAIL },
        { x: lerp(x, tx, 0.94), y: high - 0.13, z: lerp(z, tz, 0.94), r: 0.032, color: times(CATTAIL, 1.15) },
        { x: lerp(x, tx, 0.95), y: high - 0.1, z: lerp(z, tz, 0.95), r: 0.012, color: CATTAIL },
      ],
      5,
    );
  }
  return growth.geometry(true);
}

/** The same clump seen from further off: fewer, broader leaves, and the stalks and their heads with no more sides than show. */
export function plainReedGeometry() {
  const random = createRandom(7305);
  const growth = new Wetland();
  for (let k = 0; k < 8; k++) {
    const a = k * 2.39996 + random() * 0.6;
    const out = 0.46 * Math.sqrt(random());
    growth.blade(Math.cos(a) * out, Math.sin(a) * out, a, 1.4 + random() * 0.85, 0.2 + random() * 0.5, 0.18, {
      parts: 1,
      light: 0.8 + random() * 0.3,
    });
  }
  for (let k = 0; k < 4; k++) {
    const a = k * 2.39996 + 1;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out = 0.1 + 0.32 * random();
    const [x, z, high] = [c * out, s * out, 1.75 + random() * 0.6];
    growth.stem(
      [
        { x, y: -0.1, z, r: 0.03, color: [0.52, 0.58, 0.34] },
        { x: x + c * 0.09, y: high - 0.36, z: z + s * 0.09, r: 0.024, color: [0.52, 0.54, 0.32] },
      ],
      3,
    );
    growth.stem(
      [
        { x: x + c * 0.09, y: high - 0.36, z: z + s * 0.09, r: 0.042, color: CATTAIL },
        { x: x + c * 0.11, y: high - 0.1, z: z + s * 0.11, r: 0.036, color: times(CATTAIL, 1.1) },
      ],
      3,
    );
  }
  return growth.geometry(true);
}

/** A raft of water lilies: round leaves lying on the water, each with its notch, small floating leaves between them, and with `flowers`, two white ones open. */
export function liliesGeometry(flowers) {
  const random = createRandom(flowers ? 7307 : 7309);
  const growth = new Wetland();
  const pads = [];
  for (let k = 0; k < 13; k++) {
    const a = k * 2.39996 + random() * 0.4;
    const out = 1.75 * Math.sqrt((k + 0.5) / 13);
    const [x, z, r] = [Math.cos(a) * out, Math.sin(a) * out, 0.24 + random() * 0.2];
    pads.push([x, z]);
    const turned = random() * 6.3;
    const y = 0.015 + (k % 4) * 0.01;
    const tone = times([1.02, 1.05, 0.86], 0.78 + random() * 0.4);
    const middle = growth.corner(x, y, z, times(tone, 0.86), 1, UP);
    const rim = Array.from({ length: 8 }, (_, i) => {
      const b = turned + 0.22 + (i / 7) * (Math.PI * 2 - 0.44);
      const far = r * (0.94 + random() * 0.12);
      // Here and there an edge has curled up.
      return growth.corner(
        x + Math.cos(b) * far,
        y + (random() < 0.15 ? 0.05 : 0.004),
        z + Math.sin(b) * far,
        tone,
        1,
        UP,
      );
    });
    for (let i = 0; i < 7; i++) growth.triangle(middle, rim[i + 1], rim[i]);
  }
  for (let k = 0; k < 16; k++) {
    const a = random() * 6.3;
    const out = 2.3 * Math.sqrt(random());
    const [x, z, r] = [Math.cos(a) * out, Math.sin(a) * out, 0.06 + random() * 0.07];
    const tone = times([1.1, 1, 0.7], 0.8 + random() * 0.4);
    const [c, s] = [Math.cos(a * 5) * r, Math.sin(a * 5) * r];
    const point = (u, v) => growth.corner(x + c * u - s * v, 0.012, z + s * u + c * v, tone, 1, UP);
    const [p, q, m, n] = [point(-1, 0), point(1, 0), point(0, 0.6), point(0, -0.6)];
    growth.triangle(p, m, q).triangle(p, q, n);
  }
  if (flowers)
    for (const [x, z] of [pads[3], pads[8]]) {
      const [white, gold] = [paint('#f7f2e8'), paint('#e8b93c')];
      for (let k = 0; k < 14; k++) {
        const inner = k % 2;
        const a = (k / 14) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [far, high] = inner ? [0.12, 0.2] : [0.21, 0.12];
        const lean = [c * 0.4, 1, s * 0.4, 0.8];
        growth.triangle(
          growth.corner(x - s * 0.05, 0.05, z + c * 0.05, times(white, 0.86), 0, lean),
          growth.corner(x + s * 0.05, 0.05, z - c * 0.05, times(white, 0.86), 0, lean),
          growth.corner(x + c * far, high, z + s * far, white, 0, lean),
        );
      }
      growth.stem(
        [
          { x, y: 0.05, z, r: 0.05, color: gold },
          { x, y: 0.13, z, r: 0.02, color: gold },
        ],
        5,
      );
    }
  return growth.geometry(true);
}

/** Ferns, dead leaves and thin grass, for the dry ground under the trees: a couple of metres of it. */
export function understoreyGeometry() {
  const random = createRandom(7311);
  const growth = new Wetland();
  for (const [x, z, size] of [
    [0.35, 0.1, 0.85],
    [-0.75, 0.5, 0.6],
  ])
    for (let k = 0; k < 6; k++)
      growth.frond({ x, y: -0.04, z }, k * 1.05 + random() * 0.4 + x, {
        length: size * (0.85 + random() * 0.3),
        rise: size * 0.5,
        droop: size * 0.4,
        pairs: 5,
        width: size * 0.22,
        bare: 0.18,
        light: [0.6, 1.08],
      });
  for (let k = 0; k < 7; k++) {
    const a = random() * 6.3;
    growth.blade(Math.cos(a) * (0.4 + random()), Math.sin(a) * (0.4 + random()), a, 0.34 + random() * 0.2, 0.16, 0.05, {
      parts: 1,
    });
  }
  const FALLEN = ['#a5733f', '#8c5b36', '#b98d54'].map(color => paint(color));
  for (let k = 0; k < 12; k++) {
    const [a, out, turn] = [random() * 6.3, 1.4 * Math.sqrt(random()), random() * 6.3];
    const [x, z, r] = [Math.cos(a) * out, Math.sin(a) * out, 0.07 + random() * 0.06];
    const [c, s] = [Math.cos(turn) * r, Math.sin(turn) * r];
    const color = times(FALLEN[k % 3], 0.85 + random() * 0.3);
    const point = (u, v, y) => growth.corner(x + c * u - s * v, y, z + s * u + c * v, color, 0, UP);
    const [p, q] = [point(-1.3, 0, 0.02), point(1.3, 0, 0.05)];
    growth.triangle(p, point(0, 0.5, 0.05), q).triangle(p, q, point(0, -0.5, 0.05));
  }
  return growth.geometry(true);
}
