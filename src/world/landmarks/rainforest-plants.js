// What grows in the rainforest, as geometry: tall trees with their crowns held flat over the rest and
// lianas hanging from them, giants on buttress roots, palms, tree ferns, wild bananas, and the ferns and
// broad leaves of the forest's floor. The trees are modelled 10 m tall, and the plants on the floor 1 m,
// and are scaled where they stand, so they sway a little in the wind and no more (see foliageMaterial).
import * as THREE from 'three';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { foliageMaterial } from '../detail.js';

const BARK = new THREE.Color('#8b7a63');
const PALE_BARK = new THREE.Color('#a39a86');
const DARK_BARK = new THREE.Color('#5c4a38');
const FERN_BARK = new THREE.Color('#4a382b');
const VINE = new THREE.Color('#5d6b38');
/** Leaves take each plant's own tint, and are painted only with how light they are. */
const LEAF = new THREE.Color('#ebeee2');

const up = new THREE.Vector3(0, 1, 0);

/**
 * Collects triangles with a colour, a normal and whether they take the plant's own tint at every
 * corner, for the foliage materials.
 */
class Growth {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.tinted = [];
  }

  /** A triangle; `normals` and `shades` are one to a corner, or one for all three. */
  triangle(corners, normals, color, shades, tinted) {
    corners.forEach((p, k) => {
      const n = Array.isArray(normals) ? normals[k] : normals;
      const shade = Array.isArray(shades) ? shades[k] : shades;
      this.position.push(p.x, p.y, p.z);
      this.normal.push(n.x, n.y, n.z);
      this.color.push(color.r * shade, color.g * shade, color.b * shade);
      this.tinted.push(tinted);
    });
  }

  /** A round stem through `points`, each { x, y, z, r }, with `sides` sides. */
  stem(points, sides, color, { from = 0.8, to = 1 } = {}) {
    const rings = points.map((p, i) => {
      const ahead = points[Math.min(i + 1, points.length - 1)];
      const behind = points[Math.max(i - 1, 0)];
      const along = new THREE.Vector3(ahead.x - behind.x, ahead.y - behind.y, ahead.z - behind.z).normalize();
      const across = new THREE.Vector3(1, 0, 0.001).cross(along).normalize();
      const over = along.clone().cross(across);
      return Array.from({ length: sides }, (_, k) => {
        const a = (k / sides) * Math.PI * 2;
        const n = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a));
        return { p: new THREE.Vector3(p.x, p.y, p.z).addScaledVector(n, p.r), n };
      });
    });
    for (let i = 0; i + 1 < rings.length; i++) {
      const [low, high] = [i, i + 1].map(k => lerp(from, to, k / (rings.length - 1)));
      for (let k = 0; k < sides; k++) {
        const [a, b] = [rings[i][k], rings[i][(k + 1) % sides]];
        const [c, d] = [rings[i + 1][k], rings[i + 1][(k + 1) % sides]];
        this.triangle([a.p, c.p, b.p], [a.n, c.n, b.n], color, [low, high, low], 0);
        this.triangle([b.p, c.p, d.p], [b.n, c.n, d.n], color, [low, high, high], 0);
      }
    }
    return this;
  }

  /**
   * A cushion of leaves round (x, y, z), `r` across its half and `flat` times as tall, shaded as part of
   * the crown round `middle`, lighter on top and dark underneath.
   */
  cushion(x, y, z, r, flat, middle, { detail = 0, turn = 0, lumps = 0.16, seed = 1 } = {}) {
    const shape = new THREE.IcosahedronGeometry(1, detail);
    const corners = shape.attributes.position;
    const p = [0, 1, 2].map(() => new THREE.Vector3());
    const face = new THREE.Vector3();
    const place = (i, out) => {
      out.fromBufferAttribute(corners, i).applyAxisAngle(up, turn);
      const lump = 1 + lumps * Math.sin(out.x * 5.1 + seed * 2.3) * Math.cos(out.z * 4.3 + out.y * 3.1 + seed);
      out.multiplyScalar(r * lump);
      out.y *= flat;
      return out.add(new THREE.Vector3(x, y, z));
    };
    for (let i = 0; i < corners.count; i += 3) {
      p.forEach((corner, k) => place(i + k, corner));
      face.crossVectors(p[1].clone().sub(p[0]), p[2].clone().sub(p[0])).normalize();
      const normals = p.map(corner =>
        corner
          .clone()
          .sub(middle)
          .setY((corner.y - middle.y) * 1.3)
          .normalize()
          .multiplyScalar(0.55)
          .addScaledVector(face, 0.35)
          .addScaledVector(up, 0.2)
          .normalize(),
      );
      const shades = p.map(corner => {
        const height = (corner.y - y) / (r * flat);
        return lerp(0.6, 1.1, smoothstep(height, -0.75, 0.7)) * (face.y < -0.25 ? 0.84 : 1);
      });
      this.triangle(p, normals, LEAF, shades, 1);
    }
    return this;
  }

  /**
   * A frond that arches out from `base` towards `angle`, `length` long, rising by `rise` and then
   * falling by `droop`, with `pairs` of leaflets along it, `width` long at the widest.
   */
  frond(base, angle, { length, rise, droop, pairs, width, dark = 0.6, light = 1.08, sweep = 0.45 }) {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const at = t => {
      const out = length * (t - 0.16 * t * t * (droop > rise ? 1.4 : 0.6));
      return new THREE.Vector3(base.x + dx * out, base.y + rise * Math.sin(t * 1.9) - droop * t * t, base.z + dz * out);
    };
    const side = new THREE.Vector3(-dz, 0, dx);
    const facing = new THREE.Vector3(dx * 0.35, 0.9, dz * 0.35).normalize();
    for (let i = 0; i < pairs; i++) {
      const [t0, t1] = [i / pairs + 0.06, (i + 1.25) / pairs].map(t => Math.min(1, t));
      const [a, b] = [at(t0), at(t1)];
      const reach = width * Math.sin(Math.PI * Math.min(0.97, 0.22 + 0.72 * ((i + 0.4) / pairs)));
      const tip = at(Math.min(1.06, t1 + sweep / pairs));
      const shade = lerp(dark, light, smoothstep(t0, 0, 0.75));
      for (const way of [-1, 1]) {
        const out = tip.clone().addScaledVector(side, way * reach);
        out.y -= reach * 0.3;
        const n = facing
          .clone()
          .addScaledVector(side, way * 0.35)
          .normalize();
        const corners = way > 0 ? [a, b, out] : [a, out, b];
        this.triangle(corners, n, LEAF, [shade * 0.86, shade, shade * 1.04], 1);
      }
    }
    return this;
  }

  /** A broad paddle of a leaf on a stalk, folded a little along its middle: from `base` out towards `angle`. */
  paddle(base, angle, { length, width, rise, droop, stalk = 0.3, dark = 0.62, light = 1.06, parts = 3 }) {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const at = t =>
      new THREE.Vector3(
        base.x + dx * length * t * (1 - 0.12 * t),
        base.y + rise * Math.sin(Math.min(1, t * 1.05) * 1.75) - droop * t * t * t,
        base.z + dz * length * t * (1 - 0.12 * t),
      );
    const side = new THREE.Vector3(-dz, 0, dx);
    const facing = new THREE.Vector3(dx * 0.3, 0.92, dz * 0.3).normalize();
    // The stalk, a narrow strip that shows from either side.
    const [s0, s1] = [at(0), at(stalk)];
    const thin = side.clone().multiplyScalar(width * 0.06);
    this.triangle([s0.clone().sub(thin), s0.clone().add(thin), s1], facing, LEAF, dark * 0.9, 1);
    const widthAt = t => width * 0.5 * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)) ** 0.7;
    for (let i = 0; i < parts; i++) {
      const [t0, t1] = [i / parts, (i + 1) / parts];
      const [a, b] = [at(lerp(stalk, 1, t0)), at(lerp(stalk, 1, t1))];
      const [w0, w1] = [t0 === 0 ? width * 0.16 : widthAt(t0), i === parts - 1 ? 0 : widthAt(t1)];
      const [d0, d1] = [lerp(dark, light, t0), lerp(dark, light, t1)];
      for (const way of [-1, 1]) {
        const edge = (p, w) =>
          p
            .clone()
            .addScaledVector(side, way * w)
            .setY(p.y + w * 0.2);
        const n = facing
          .clone()
          .addScaledVector(side, -way * 0.28)
          .normalize();
        const [c, d] = [edge(a, w0), edge(b, w1)];
        const flip = corners => (way > 0 ? corners : [corners[0], corners[2], corners[1]]);
        this.triangle(flip([a, b, c]), n, LEAF, way > 0 ? [d0, d1, d0] : [d0 * 0.9, d0 * 0.9, d1 * 0.9], 1);
        if (w1 > 0) this.triangle(flip([c, b, d]), n, LEAF, way > 0 ? [d0, d1, d1] : [d0 * 0.9, d1 * 0.9, d1 * 0.9], 1);
      }
    }
    return this;
  }

  /** A liana hanging from (x, y, z) `length` down, a thin strip that curves a little. */
  liana(x, y, z, length, random, thick = 0.02) {
    const angle = random() * Math.PI * 2;
    const side = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(thick);
    const bend = (random() - 0.5) * 0.5;
    const rows = [0, 0.5, 1].map(t => {
      const sag = Math.sin(t * Math.PI) * bend;
      return new THREE.Vector3(x + sag * side.z * 20, y - length * t, z - sag * side.x * 20);
    });
    const n = new THREE.Vector3(side.z, 0.3, -side.x).normalize();
    for (let i = 0; i < 2; i++) {
      const [a, b] = [rows[i], rows[i + 1]];
      const [l, r] = [a.clone().sub(side), a.clone().add(side)];
      const [l2, r2] = [b.clone().sub(side), b.clone().add(side)];
      this.triangle([l, l2, r], n, VINE, 0.8, 0);
      this.triangle([r, l2, r2], n, VINE, 0.8, 0);
    }
    // A tuft of leaves at its end.
    const end = rows[2];
    for (let k = 0; k < 2; k++)
      this.triangle(
        [
          end.clone().add(new THREE.Vector3(0, 0.12, 0)),
          end.clone().add(new THREE.Vector3(side.x * 4, -0.1, side.z * 4 * (k ? -1 : 1))),
          end.clone().add(new THREE.Vector3(-side.x * 4, -0.16, side.z * 3)),
        ],
        up,
        LEAF,
        0.8,
        1,
      );
    return this;
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('tinted', new THREE.Float32BufferAttribute(this.tinted, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** A trunk that leans and straightens on its way up to `height`, `r0` thick at the foot and `r1` at the top. */
function trunk(growth, random, height, r0, r1, color, sides = 6, lean = 0.35) {
  const angle = random() * Math.PI * 2;
  const [lx, lz] = [Math.cos(angle) * lean, Math.sin(angle) * lean];
  const points = [
    { x: 0, y: -0.35, z: 0, r: r0 * 1.9 },
    { x: 0, y: 0.35, z: 0, r: r0 * 1.12 },
    { x: lx * 0.6, y: height * 0.45, z: lz * 0.6, r: lerp(r0, r1, 0.45) },
    { x: lx, y: height, z: lz, r: r1 },
  ];
  growth.stem(points, sides, color);
  return { x: lx, y: height, z: lz };
}

/** Boughs from the top of a trunk out to each of `cushions`, [x, y, z, r]. */
function boughs(growth, top, cushions, r, color) {
  for (const [x, y, z] of cushions)
    growth.stem(
      [
        { ...top, y: top.y - 0.5, r },
        { x: lerp(top.x, x, 0.8), y: y - 0.12, z: lerp(top.z, z, 0.8), r: r * 0.45 },
      ],
      3,
      color,
    );
}

/** `count` cushions of leaves in a ring `reach` out round `top`, and one over the middle. */
const ringOf = (random, top, count, reach, y, r, spread = 0.5) => [
  [top.x, y + r * 0.35, top.z, r * 1.2],
  ...Array.from({ length: count }, (_, k) => {
    const a = ((k + random() * 0.5) / count) * Math.PI * 2;
    const out = reach * (0.8 + random() * 0.35);
    return [top.x + Math.cos(a) * out, y - random() * spread, top.z + Math.sin(a) * out, r * (0.8 + random() * 0.35)];
  }),
];

/** A tree of the canopy: a bare trunk and a flat, broad crown. */
export function canopyTree(
  seed,
  { height = 7.6, count = 5, reach = 2.1, r = 1.55, bark = BARK, lianas = 0, under = 0 } = {},
) {
  const random = createRandom(seed);
  const growth = new Growth();
  const top = trunk(growth, random, height, 0.17, 0.1, bark);
  const cushions = ringOf(random, top, count, reach, height + 0.9, r);
  boughs(growth, top, cushions.slice(1), 0.075, bark);
  const middle = new THREE.Vector3(top.x, height - 0.6, top.z);
  cushions.forEach(([x, y, z, size], k) =>
    growth.cushion(x, y, z, size, 0.5, middle, { turn: k * 1.3, seed: seed + k }),
  );
  // A few lower tufts out along the trunk.
  for (let k = 0; k < under; k++) {
    const a = random() * Math.PI * 2;
    const y = height * (0.62 + random() * 0.2);
    const [x, z] = [top.x * 0.7 + Math.cos(a) * 0.8, top.z * 0.7 + Math.sin(a) * 0.8];
    growth.cushion(x, y, z, 0.75, 0.5, new THREE.Vector3(0, y - 0.6, 0), { turn: a, seed: seed + 9 + k });
  }
  for (let k = 0; k < lianas; k++) {
    const [x, y, z, size] = cushions[1 + (k % count)];
    const a = random() * Math.PI * 2;
    const out = size * random() * 0.7;
    growth.liana(x + Math.cos(a) * out, y - size * 0.3, z + Math.sin(a) * out, 1.4 + random() * 1.7, random, 0.022);
  }
  return growth.geometry();
}

/**
 * A dome of leaves on a flat, for far off: `sides` round it, `r` across its half and `tall` high over
 * (x, y, z), ragged at its rim, with an underside if it is seen from below.
 */
function dome(growth, x, y, z, r, tall, sides, seed, under = 0) {
  const random = createRandom(seed);
  const ring = (reach, height, shade) =>
    Array.from({ length: sides }, (_, k) => {
      const a = ((k + random() * 0.4) / sides) * Math.PI * 2;
      const out = r * reach * (0.82 + random() * 0.34);
      const p = new THREE.Vector3(
        x + Math.cos(a) * out,
        y + tall * (height + (random() - 0.5) * 0.16),
        z + Math.sin(a) * out,
      );
      const n = new THREE.Vector3(Math.cos(a) * reach, 1.15 - reach * 0.75, Math.sin(a) * reach).normalize();
      return { p, n, shade };
    });
  const rows = [ring(1, 0.12, 0.66), ring(0.62, 0.74, 0.98)];
  const apex = { p: new THREE.Vector3(x, y + tall, z), n: up, shade: 1.1 };
  const face = (...corners) =>
    growth.triangle(
      corners.map(c => c.p),
      corners.map(c => c.n),
      LEAF,
      corners.map(c => c.shade),
      1,
    );
  for (let k = 0; k < sides; k++) {
    const next = (k + 1) % sides;
    face(rows[0][k], rows[1][k], rows[0][next]);
    face(rows[0][next], rows[1][k], rows[1][next]);
    face(rows[1][k], apex, rows[1][next]);
  }
  if (!under) return;
  const low = { p: new THREE.Vector3(x, y - tall * under, z), n: new THREE.Vector3(0, -1, 0), shade: 0.5 };
  for (let k = 0; k < sides; k++) face(rows[0][k], rows[0][(k + 1) % sides], low);
}

/** Any of the tall trees from far off: a crown on a stalk. */
export function farTree() {
  const growth = new Growth();
  growth.stem(
    [
      { x: 0, y: -0.3, z: 0, r: 0.17 },
      { x: 0, y: 8.2, z: 0, r: 0.1 },
    ],
    3,
    BARK,
  );
  dome(growth, 0, 7.9, 0, 3.2, 1.8, 7, 3, 0.25);
  return growth.geometry();
}

/** The jungle up the mountains, too far off for its trunks to show: one mound of leaves for a few trees. */
export function jungleMound() {
  const growth = new Growth();
  dome(growth, 0, 0, 0, 1, 1, 6, 17);
  return growth.geometry();
}

/** What a tree throws its shadow with: a trunk, and a flat leaf for each of its boughs, never drawn itself. */
export function shadeOf(giant = false) {
  const random = createRandom(5);
  const growth = new Growth();
  growth.stem(
    [
      { x: 0, y: -0.2, z: 0, r: giant ? 0.45 : 0.18 },
      { x: 0, y: 8, z: 0, r: giant ? 0.22 : 0.1 },
    ],
    3,
    BARK,
  );
  const leaves = giant ? 9 : 5;
  for (let k = 0; k < leaves; k++) {
    const a = (k / leaves) * Math.PI * 2 + random() * 0.6;
    const out = (giant ? 2.5 : 1.9) * (0.75 + random() * 0.5);
    const r = (giant ? 1.05 : 1.15) * (0.75 + random() * 0.45);
    const corners = Array.from({ length: 5 }, (_, i) => {
      const b = (i / 5) * Math.PI * 2 + random() * 0.7;
      return new THREE.Vector3(Math.cos(a) * out + Math.cos(b) * r, 8.2, Math.sin(a) * out + Math.sin(b) * r);
    });
    for (let i = 1; i < 4; i++) growth.triangle([corners[0], corners[i + 1], corners[i]], up, LEAF, 1, 1);
  }
  return growth.geometry();
}

/** The fins of a giant's buttress roots: [angle, how far out they reach], as shares of the tree's own size. */
export const BUTTRESSES = [0.2, 1.15, 2.05, 2.95, 3.9, 4.75, 5.6].map((a, k) => [a, 0.92 + 0.22 * ((k * 0.37) % 1)]);

/** A giant, standing over all the rest: buttress roots, a pale column of a trunk and a crown like a cloud. */
export function giantTree(seed, far = false) {
  const random = createRandom(seed);
  const growth = new Growth();
  const height = 7.4;
  growth.stem(
    [
      { x: 0, y: -0.2, z: 0, r: 0.46 },
      { x: 0, y: 1.6, z: 0, r: 0.33 },
      { x: 0.08, y: 4.4, z: 0.05, r: 0.27 },
      { x: 0.1, y: height, z: 0.1, r: 0.2 },
    ],
    far ? 4 : 9,
    PALE_BARK,
    { from: 0.72, to: 1.02 },
  );
  if (!far)
    for (const [angle, reach] of BUTTRESSES) {
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
      const side = new THREE.Vector3(-dz, 0, dx);
      // Down in a curve from high on the trunk to the ground well out from it.
      const rows = [
        [0.28, 2.5, 0.02],
        [0.42, 1.25, 0.035],
        [0.68, 0.5, 0.045],
        [reach, 0.05, 0.04],
        [reach + 0.12, -0.25, 0.04],
      ];
      for (let i = 0; i + 1 < rows.length; i++) {
        const [a, b] = [rows[i], rows[i + 1]];
        for (const way of [-1, 1]) {
          const top = ([out, y, w]) => new THREE.Vector3(dx * out, y, dz * out).addScaledVector(side, way * w * 0.5);
          const foot = ([out, , w]) => new THREE.Vector3(dx * out, -0.3, dz * out).addScaledVector(side, way * w * 1.6);
          const n = side.clone().multiplyScalar(way).setY(0.25).normalize();
          const turn = corners => (way > 0 ? corners : [corners[0], corners[2], corners[1]]);
          const [p, q] = [lerp(0.95, 0.78, i / 3), lerp(0.95, 0.78, (i + 1) / 3)];
          barkFace(growth, turn([top(a), foot(b), foot(a)]), n, [p, 0.55, 0.55]);
          barkFace(growth, turn([top(a), top(b), foot(b)]), n, [p, q, 0.55]);
        }
        // Its narrow upper edge, catching the light.
        const edge =
          way =>
          ([out, y, w]) =>
            new THREE.Vector3(dx * out, y, dz * out).addScaledVector(side, way * w * 0.5);
        const n = new THREE.Vector3(dx * 0.6, 0.8, dz * 0.6);
        barkFace(growth, [edge(-1)(a), edge(1)(a), edge(-1)(b)], n, 1.05);
        barkFace(growth, [edge(1)(a), edge(1)(b), edge(-1)(b)], n, 1.05);
      }
    }
  const top = { x: 0.1, y: height, z: 0.1 };
  if (far) {
    dome(growth, 0.1, 7.7, 0.1, 3.7, 1.5, 8, seed, 0.2);
    dome(growth, 0.5, 8.4, -0.4, 2, 1.2, 6, seed + 1);
    return growth.geometry();
  }
  const cushions = [
    ...ringOf(random, top, 6, 2.75, 8.2, 1.25, 0.5),
    ...ringOf(random, { x: 0.2, y: 0, z: -0.1 }, 4, 1.35, 9, 1.05, 0.2).slice(1),
  ];
  boughs(growth, top, cushions.slice(1, 7), 0.13, PALE_BARK);
  const middle = new THREE.Vector3(0, 6.9, 0);
  cushions.forEach(([x, y, z, size], k) =>
    growth.cushion(x, y, z, size, 0.42, middle, { turn: k * 1.1, seed: seed + k, lumps: 0.2 }),
  );
  // Bromeliads and ferns sitting on the boughs, and lianas down from them.
  for (let k = 0; k < 7; k++) {
    const [x, y, z] = cushions[1 + (k % 6)];
    const t = 0.35 + random() * 0.35;
    const spot = { x: lerp(top.x, x, t), y: lerp(height - 0.4, y - 0.12, t) + 0.05, z: lerp(top.z, z, t) };
    for (let n = 0; n < 5; n++)
      growth.frond(spot, (n / 5) * Math.PI * 2 + k, {
        length: 0.42,
        rise: 0.22,
        droop: 0.14,
        pairs: 1,
        width: 0.09,
        dark: 0.8,
      });
  }
  for (let k = 0; k < 11; k++) {
    const [x, y, z, size] = cushions[1 + (k % 6)];
    const a = random() * Math.PI * 2;
    const out = size * random() * 0.7;
    growth.liana(x + Math.cos(a) * out, y - size * 0.25, z + Math.sin(a) * out, 1.2 + random() * 3.2, random, 0.012);
  }
  return growth.geometry();
}

/** A triangle of a giant's bark. */
function barkFace(growth, corners, normal, shades) {
  growth.triangle(corners, normal, PALE_BARK, shades, 0);
}

/** A palm: a slim ringed trunk that curves, and a head of long feathers. */
export function palmTree(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  const lean = 0.9;
  growth.stem(
    [
      { x: 0, y: -0.3, z: 0, r: 0.26 },
      { x: 0.05, y: 0.4, z: 0, r: 0.17 },
      { x: lean * 0.35, y: 3.6, z: 0.1, r: 0.13 },
      { x: lean, y: 7.7, z: 0.2, r: 0.11 },
    ],
    5,
    PALE_BARK,
  );
  growth.stem(
    [
      { x: lean, y: 7.6, z: 0.2, r: 0.14 },
      { x: lean + 0.04, y: 8.5, z: 0.2, r: 0.06 },
    ],
    5,
    VINE,
  );
  const head = { x: lean + 0.04, y: 8.35, z: 0.2 };
  for (let k = 0; k < 11; k++) {
    const high = k % 3;
    growth.frond(head, (k / 11) * Math.PI * 2 + random() * 0.3, {
      length: 3.7 + random() * 0.5,
      rise: [1.2, 1.7, 2.1][high],
      droop: [3.1, 2.2, 1.2][high],
      pairs: 6,
      width: 0.95,
      dark: 0.66,
    });
  }
  return growth.geometry();
}

/** A tree fern: a dark shaggy stem and a wheel of lacy fronds. */
export function treeFern(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  growth.stem(
    [
      { x: 0, y: -0.4, z: 0, r: 0.5 },
      { x: 0.1, y: 2.6, z: 0, r: 0.27 },
      { x: 0.3, y: 7, z: 0.1, r: 0.32 },
    ],
    5,
    FERN_BARK,
  );
  const head = { x: 0.3, y: 6.9, z: 0.1 };
  for (let k = 0; k < 13; k++) {
    const inner = k % 4 === 3;
    growth.frond(head, (k / 13) * Math.PI * 2 + random() * 0.2, {
      length: inner ? 3 : 5.4 + random() * 0.6,
      rise: inner ? 3.4 : 2.7,
      droop: inner ? 0.6 : 3 + random() * 0.8,
      pairs: 6,
      width: inner ? 0.9 : 1.5,
      dark: 0.6,
    });
  }
  return growth.geometry();
}

/** A small tree of the understorey: whorls of big drooping leaves up a dark stem, nearly from the ground. */
export function smallTree(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  const top = trunk(growth, random, 7.4, 0.15, 0.06, DARK_BARK, 4, 0.7);
  const middle = new THREE.Vector3(top.x * 0.6, 4.2, top.z * 0.6);
  for (const [y, out, a, r] of [
    [3.1, 0.9, 0.6, 1.5],
    [4.9, 0.8, 2.9, 1.5],
    [6.6, 0.5, 5, 1.25],
  ])
    growth.cushion(Math.cos(a) * out + top.x * (y / 8), y, Math.sin(a) * out + top.z * (y / 8), r, 0.7, middle, {
      turn: a,
      seed: seed + y,
      lumps: 0.3,
    });
  const whorls = [
    [2, 6, 2.6],
    [3.6, 6, 2.9],
    [5.2, 6, 2.6],
    [6.7, 5, 2.2],
    [7.7, 4, 1.6],
  ];
  whorls.forEach(([y, count, length], w) => {
    for (let k = 0; k < count; k++) {
      const a = ((k + w * 0.5 + random() * 0.4) / count) * Math.PI * 2;
      const t = y / 8;
      growth.paddle({ x: top.x * t + Math.cos(a) * 0.5, y, z: top.z * t + Math.sin(a) * 0.5 }, a, {
        length: length * (0.85 + random() * 0.3),
        width: 1.25,
        rise: 0.9,
        droop: 1.7,
        parts: 2,
        stalk: 0.22,
        dark: lerp(0.62, 0.86, t),
        light: lerp(0.92, 1.14, t),
      });
    }
  });
  return growth.geometry();
}

/** A thicket no taller than a man: leaves and fronds in a heap, 1 m tall as it is modelled. */
export function thicket(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  const middle = new THREE.Vector3(0, 0.1, 0);
  growth.cushion(0, 0.3, 0, 0.72, 0.62, middle, { seed, lumps: 0.3 });
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4 + random() * 0.4;
    const high = k / 11;
    growth.paddle({ x: Math.cos(a) * 0.3, y: 0.12 + high * 0.55, z: Math.sin(a) * 0.3 }, a, {
      length: 0.95 - high * 0.3,
      width: 0.46,
      rise: 0.34,
      droop: 0.42,
      parts: 2,
      stalk: 0.15,
      dark: 0.66 + high * 0.2,
      light: 0.95 + high * 0.2,
    });
  }
  return growth.geometry();
}

/** A thicket from further off. */
export function farThicket() {
  const growth = new Growth();
  dome(growth, 0, -0.1, 0, 1.1, 1, 5, 23);
  return growth.geometry();
}

/** Wild bananas: a stand of great paddle leaves from the ground, their tips hanging. */
export function bananaPlant(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (const [x, z, tall] of [
    [0, 0, 1],
    [1.3, 0.7, 0.72],
  ]) {
    const height = 3.4 * tall;
    growth.stem(
      [
        { x, y: -0.3, z, r: 0.34 * tall },
        { x, y: height, z, r: 0.2 * tall },
      ],
      5,
      VINE,
    );
    const count = tall === 1 ? 8 : 5;
    for (let k = 0; k < count; k++) {
      const steep = k % 2;
      growth.paddle({ x, y: height, z }, (k / count) * Math.PI * 2 + random() * 0.5, {
        length: (steep ? 4.4 : 5.4) * tall,
        width: 1.65 * tall,
        rise: (steep ? 4.4 : 2.7) * tall,
        droop: (steep ? 1 : 2.4) * tall,
        stalk: 0.2,
        parts: 4,
        dark: 0.7,
        light: 1.1,
      });
    }
  }
  return growth.geometry();
}

/** Either of the understorey's from far off: a mound of leaves. */
export function farMound() {
  const growth = new Growth();
  dome(growth, 0, 1.4, 0, 2.7, 6.6, 6, 29, 0.12);
  return growth.geometry();
}

/** A fern on the forest's floor. */
export function floorFern(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < 8; k++)
    growth.frond({ x: 0, y: -0.05, z: 0 }, (k / 8) * Math.PI * 2 + random() * 0.4, {
      length: 1.05 + random() * 0.3,
      rise: 0.72 + (k % 2) * 0.22,
      droop: 0.55,
      pairs: 4,
      width: 0.34,
      dark: 0.7,
      light: 1.15,
    });
  return growth.geometry();
}

/** A clump of heart-shaped leaves as big as a table, each on its own stalk. */
export function broadLeaves(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < 7; k++) {
    const steep = k % 3;
    growth.paddle({ x: 0, y: -0.05, z: 0 }, (k / 7) * Math.PI * 2 + random() * 0.5, {
      length: [1.35, 1.15, 0.85][steep],
      width: [0.74, 0.7, 0.6][steep],
      rise: [0.72, 0.98, 1.2][steep],
      droop: [0.42, 0.3, 0.16][steep],
      stalk: 0.42,
      parts: 2,
      dark: 0.76,
      light: 1.12,
    });
  }
  return growth.geometry();
}

const RED = new THREE.Color('#d2452c');
const GOLD = new THREE.Color('#eeb63c');

/** A heliconia in flower: narrow upright leaves, and stems of red and gold bracts hanging between them. */
export function heliconia(seed) {
  const random = createRandom(seed);
  const growth = new Growth();
  for (let k = 0; k < 6; k++)
    growth.paddle({ x: 0, y: -0.05, z: 0 }, (k / 6) * Math.PI * 2 + random() * 0.4, {
      length: 0.8,
      width: 0.34,
      rise: 1.25 + (k % 2) * 0.2,
      droop: 0.2,
      stalk: 0.34,
      parts: 2,
      dark: 0.7,
      light: 1.1,
    });
  for (let f = 0; f < 3; f++) {
    const a = f * 2.1 + 0.4;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const at = t => new THREE.Vector3(dx * (0.12 + t * 0.4), 1.5 + 0.12 * t - 0.62 * t * t, dz * (0.12 + t * 0.4));
    const side = new THREE.Vector3(-dz, 0, dx);
    growth.triangle(
      [new THREE.Vector3(-dz * 0.02, 0, dx * 0.02), new THREE.Vector3(dz * 0.02, 0, -dx * 0.02), at(0)],
      up,
      LEAF,
      0.7,
      1,
    );
    for (let i = 0; i < 5; i++) {
      const [p, q] = [at(i / 5), at((i + 1) / 5)];
      const way = i % 2 ? 1 : -1;
      const tip = p
        .clone()
        .lerp(q, 0.7)
        .addScaledVector(side, way * (0.24 - i * 0.025));
      tip.y += 0.08;
      const n = new THREE.Vector3(dx * 0.4, 0.7, dz * 0.4).addScaledVector(side, way * 0.3).normalize();
      growth.triangle([p, q, tip], n, RED, [1, 1, 1.1], 0);
      growth.triangle([q, p.clone().setY(p.y - 0.07), tip], n, GOLD, 1, 0);
    }
  }
  return growth.geometry();
}

/** A tint for leaves, `[hue, saturation, lightness]` with how far each may stray, from three random numbers. */
export const tintOf = ([h, s, l, dh, ds, dl], random) =>
  new THREE.Color().setHSL(h + (random() - 0.5) * 2 * dh, s + (random() - 0.5) * 2 * ds, l + (random() - 0.5) * 2 * dl);

export const TINTS = {
  canopy: [0.292, 0.46, 0.235, 0.03, 0.08, 0.05],
  young: [0.235, 0.52, 0.32, 0.02, 0.08, 0.04],
  giant: [0.28, 0.42, 0.25, 0.02, 0.06, 0.03],
  palm: [0.262, 0.5, 0.27, 0.02, 0.08, 0.04],
  under: [0.305, 0.44, 0.2, 0.03, 0.08, 0.045],
  banana: [0.25, 0.56, 0.3, 0.02, 0.08, 0.04],
  fern: [0.27, 0.52, 0.27, 0.035, 0.1, 0.06],
  broad: [0.315, 0.46, 0.25, 0.04, 0.08, 0.06],
  gold: [0.128, 0.82, 0.5, 0.01, 0.05, 0.03],
  pink: [0.92, 0.5, 0.52, 0.015, 0.06, 0.03],
};

let kinds = null;
/**
 * The materials: `trees` for the trees and `floor` for what grows within `range` metres of the camera on
 * the floor, which bends as a car pushes through it. Leaves are a single sheet, lit alike from either side.
 */
export function leafMaterials(range) {
  kinds ??= Object.fromEntries(
    [
      ['trees', foliageMaterial('crowns')],
      ['floor', foliageMaterial('grass', range)],
    ].map(([name, made]) => {
      const material = made.clone();
      material.side = THREE.DoubleSide;
      material.defines = { ...made.defines };
      material.onBeforeCompile = shader => {
        made.onBeforeCompile(shader);
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal *= faceDirection;',
        );
      };
      return [name, material];
    }),
  );
  return kinds;
}

/**
 * A material nothing shows of: it throws a shadow and is not drawn. The trees' shadows come from
 * shapes of a few triangles with it (see shadeOf), not from every leaf.
 */
export function shadeMaterial() {
  const material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\ngl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );',
    );
  };
  return material;
}

/**
 * Creepers hanging in a curtain from an edge, as over a cliff or a wall: modelled 10 m long, down from
 * y = 0, and `wide` across along x.
 */
export function creepers(seed, { wide = 7, strands = 8 } = {}) {
  const random = createRandom(seed);
  const growth = new Growth();
  const facing = new THREE.Vector3(0, 0.5, 0.86);
  for (let k = 0; k < strands; k++) {
    const x = ((k + 0.5) / strands - 0.5) * wide + (random() - 0.5) * 0.6;
    const long = 3.5 + random() * 6.3;
    const leaves = Math.round(long * 1.15);
    for (let i = 0; i < leaves; i++) {
      if (random() < 0.2) continue;
      const side = i % 2 ? 1 : -1;
      const y = 0.4 - ((i + random() * 0.6) / leaves) * long;
      const size = (0.6 + random() * 0.5) * lerp(1.35, 0.65, i / leaves);
      const [mx, z] = [x + Math.sin(i * 0.7 + k * 2) * 0.3 + side * size * 0.45, 0.2 + random() * 0.45];
      const shade = lerp(1.08, 0.72, i / leaves) * (0.84 + random() * 0.28);
      growth.triangle(
        [
          new THREE.Vector3(mx - size * (side > 0 ? 0.35 : 0.75), y + random() * 0.3, z * 0.4),
          new THREE.Vector3(mx + side * size * 0.45, y - size * 1.7, z),
          new THREE.Vector3(mx + size * (side > 0 ? 0.75 : 0.35), y + random() * 0.3, z * 0.4),
        ],
        facing,
        LEAF,
        [shade, shade * 0.8, shade],
        1,
      );
    }
  }
  return growth.geometry();
}
