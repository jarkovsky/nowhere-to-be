// The shapes of what grows in the desert: the date palms of the oasis, and the saguaros, prickly
// pears, barrel cacti and dry bushes of the sand. Each is built corner by corner like the trees in
// trees.js, so that its form catches the light: the cacti are pleated, with a crease down every
// furrow and a rounded edge along every rib; the pads of a pear bulge; the fronds of a palm are
// rows of leaflets folded down along a stalk. Two tones are painted on top, pale on what stands
// proud (ribs, rims, tips) and dark in what lies between, and nothing else is drawn on them.
//
// Every shape stands with its foot a little under the origin, and has a plain 'far' one of the same
// size and the same mean colour for further off. Those with single sheets in them (fronds, leaves,
// petals) take the 'boughs' foliage material, which shows both their sides, and the rest the
// 'crowns' one (see foliageMaterial in detail.js).
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { Shape } from './trees.js';

const TURN = Math.PI * 2;

/** A colour as the numbers a corner takes, `shade` times as bright. */
const paint = (color, shade = 1) => {
  const { r, g, b } = new THREE.Color(color);
  return [r * shade, g * shade, b * shade];
};
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));

/** A point `along` way u, `across` way v and `out` way w from `from`. */
const move = (from, u, along, v = u, across = 0, w = u, out = 0) =>
  from.map((p, k) => p + u[k] * along + v[k] * across + w[k] * out);

// --- Pleated stems -----------------------------------------------------------------------------

/**
 * A pleated stem: `rings` from its foot to its top, each { at, r, way }, where `way` ([x, y] of a
 * unit vector: how far out, how far up) is where the stem is heading there, in the upright plane
 * turned `turn` from +X; then `tip`, the place its ribs run together. `ribs` of them stand out
 * `deep` (a share of the radius) from the furrows. The rib is one soft edge; the furrow is a crease,
 * so that one side of each pleat is in the light and the other in the shade. `tone(share, furrow)`
 * gives the [colour, tint] at a share of the way up.
 */
function addPleats(shape, rings, tip, { ribs, deep, turn = 0, closed = false, tone }) {
  const [c, s] = [Math.cos(turn), -Math.sin(turn)];
  const side = [-s, 0, c];
  const made = rings.map(({ at, r, way: [out, up] }, n) => {
    // Across the stem in the plane it bends in, so that the ribs run along it without twisting.
    const across = [c * up, -out, s * up];
    const share = n / rings.length;
    const corner = (a, radius, furrow) =>
      shape.corner(...move(at, across, Math.cos(a) * radius, side, Math.sin(a) * radius), ...tone(share, furrow));
    return Array.from({ length: ribs }, (_, i) => {
      const a = (i / ribs) * TURN;
      const between = a + Math.PI / ribs;
      const low = r * (1 - deep);
      return { rib: corner(a, r, false), near: corner(between, low, true), far: corner(between, low, true) };
    });
  });
  const wall = (a, b, c2, d) => shape.triangle(a, c2, d).triangle(a, d, b);
  for (let n = 0; n + 1 < made.length; n++) {
    made[n].forEach((low, i) => {
      const [high, lowNext, highNext] = [made[n + 1][i], made[n][(i + 1) % ribs], made[n + 1][(i + 1) % ribs]];
      wall(low.rib, low.near, high.rib, high.near);
      wall(low.far, lowNext.rib, high.far, highNext.rib);
    });
  }
  if (closed)
    closeFoot(
      shape,
      made[0].flatMap(({ rib, near }) => [rib, near]),
    );
  const point = shape.corner(...tip, ...tone(1, false));
  made.at(-1).forEach(({ rib, near, far }, i) => {
    shape.triangle(rib, point, near).triangle(far, point, made.at(-1)[(i + 1) % ribs].rib);
  });
}

/** Closes the foot of a stem that starts inside something else, from its lowest `ring` of corners. */
function closeFoot(shape, ring) {
  for (let i = 1; i + 1 < ring.length; i++) shape.triangle(ring[0], ring[i], ring[i + 1]);
}

/** A smooth stem of a few `sides`, through the same kind of rings; `foot`, if given, is a point it grows from. */
function addStem(shape, rings, tip, { sides, turn = 0, foot = null, closed = false, tone }) {
  const [c, s] = [Math.cos(turn), -Math.sin(turn)];
  const side = [-s, 0, c];
  const made = rings.map(({ at, r, way: [out, up] }, n) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * TURN;
      const across = [c * up, -out, s * up];
      return shape.corner(
        ...move(at, across, Math.cos(a) * r, side, Math.sin(a) * r),
        ...tone(n / rings.length, i % 2 === 1),
      );
    }),
  );
  for (let n = 0; n + 1 < made.length; n++) shape.band(made[n], made[n + 1]);
  shape.fan(shape.corner(...tip, ...tone(1, false)), made.at(-1));
  if (foot) shape.fan(shape.corner(...foot, ...tone(0, false)), made[0], true);
  else if (closed) closeFoot(shape, made[0]);
}

/** Rings of an upright stem from [height, radius] pairs. */
const upright = pairs => pairs.map(([y, r]) => ({ at: [0, y, 0], r, way: [0, 1] }));

// --- The saguaro -------------------------------------------------------------------------------

/**
 * A saguaro is painted pale and takes its colour from its own tint, the ribs a little less of it as
 * their edges are lined with straw-coloured spines. It is corky at the foot and palest at its crown.
 */
const RIB = paint('#ecebbb', 1.28);
const FURROW = paint('#b9cba6', 0.9);
const CORK = paint('#a08a68');
const saguaroTone = (share, furrow) => {
  const color = furrow ? FURROW : RIB;
  // Only the very foot of the trunk is cork.
  const cork = share === 0 ? 0.55 : 0;
  return [mix(mix(color, CORK, cork), RIB, share > 0.8 ? (share - 0.8) * 1.6 : 0), (furrow ? 1 : 0.78) - cork * 0.6];
};
/** The arms come out of the trunk well above its corky foot. */
const armTone = (share, furrow) => saguaroTone(Math.max(share, 0.2), furrow);

/** Each saguaro's arms, as [height they leave the trunk at, turn, how far they rise, how far out they stand]. */
const ARMS = [
  [[1.55, 0.3, 1.35, 0.76]],
  [
    [1.35, 0.2, 1.5, 0.78],
    [1.95, Math.PI + 0.3, 1.0, 0.7],
  ],
  [
    [1.3, 0.5, 1.2, 0.78],
    [1.75, Math.PI - 0.2, 1.4, 0.72],
    [2.2, 4.4, 0.75, 0.66],
  ],
];

/**
 * The rings of an arm, the point at its top and the one in the trunk it grows from: a narrow neck,
 * a bend up in a quarter round, and a rounded top. A `plain` one has only its elbow and its top.
 */
function armRings([y, turn, rise, out], plain) {
  const [c, s] = [Math.cos(turn), -Math.sin(turn)];
  const at = (far, up) => [c * far, y + up, s * far];
  const ring = (far, up, r, angle) => ({ at: at(far, up), r, way: [Math.cos(angle), Math.sin(angle)] });
  const rings = plain
    ? [ring(out - 0.06, 0.16, 0.18, 0.8), ring(out, rise + 0.04, 0.16, Math.PI / 2)]
    : [
        ring(0.2, 0.02, 0.12, 0),
        ring(out - 0.32, 0.0, 0.155, 0.1),
        ring(out - 0.1, 0.1, 0.185, 0.75),
        ring(out, 0.34, 0.2, 1.35),
        ring(out, rise * 0.62 + 0.12, 0.205, Math.PI / 2),
        ring(out, rise, 0.17, Math.PI / 2),
        ring(out, rise + 0.12, 0.1, Math.PI / 2),
      ];
  return [rings, at(out, rise + 0.17), at(0.1, 0)];
}

/**
 * A saguaro, about four metres tall: a pleated trunk, slimmest at its foot and rounded at its top,
 * and `arms` arms that leave it by a narrow neck, bend up in a curve and stand beside it. 'far' off
 * it has two plain arms whichever it is.
 */
export function saguaroGeometry(arms, distance = 'near') {
  const shape = new Shape();
  if (distance !== 'near') {
    const stem = { sides: 5, tone: (share, odd) => mean(saguaroTone(Math.max(share, 0.2), odd)) };
    addStem(
      shape,
      upright([
        [-0.12, 0.27],
        [2.3, 0.32],
        [3.7, 0.23],
      ]),
      [0, 3.9, 0],
      stem,
    );
    for (const arm of ARMS[1]) {
      const [rings, tip, foot] = armRings(arm, true);
      addStem(shape, rings, tip, { ...stem, foot, turn: arm[1] });
    }
    return shape.geometry();
  }
  const trunk = upright([
    [-0.12, 0.26],
    [0.75, 0.3],
    [2.3, 0.34],
    [3.4, 0.315],
    [3.69, 0.245],
    [3.85, 0.14],
  ]);
  addPleats(shape, trunk, [0, 3.9, 0], { ribs: 11, deep: 0.23, tone: saguaroTone });
  for (const arm of ARMS[arms - 1]) {
    const [rings, tip] = armRings(arm);
    addPleats(shape, rings, tip, { ribs: 8, deep: 0.23, turn: arm[1], closed: true, tone: armTone });
  }
  return shape.geometry();
}

/** A tone for a stem without pleats: some of the way to that of the ribs and furrows it leaves out. */
function mean([color, tinted]) {
  return [mix(color, mix(RIB, FURROW, 0.5), 0.6), tinted];
}

// --- The barrel cactus -------------------------------------------------------------------------

const BARREL_RIB = paint('#cfcb8e');
const BARREL_FURROW = paint('#6d8a58', 0.8);
const WOOL = paint('#ded3ac');
const PETAL = paint('#f4c533');
const PETAL_HEART = paint('#d9792b');

/**
 * A barrel cactus: a squat ball of deep pleats, its ribs lined with rusty spines, dipping in at the
 * middle of its crown, with a ring of open yellow flowers round the dip.
 */
export function barrelCactusGeometry(distance = 'near') {
  const shape = new Shape();
  const tone = (share, furrow) => {
    const color = furrow ? BARREL_FURROW : BARREL_RIB;
    return [mix(color, WOOL, share === 1 ? 1 : 0), 1];
  };
  if (distance !== 'near') {
    const soft = (share, odd) => [share === 1 ? PETAL : mix(...[odd, !odd].map(f => tone(share, f)[0]), 0.45), 1];
    addStem(
      shape,
      upright([
        [-0.12, 0.26],
        [0.34, 0.37],
        [0.66, 0.2],
      ]),
      [0, 0.76, 0],
      { sides: 6, tone: soft },
    );
    return shape.geometry(true);
  }
  const body = upright([
    [-0.12, 0.23],
    [0.12, 0.345],
    [0.36, 0.38],
    [0.58, 0.31],
    [0.7, 0.18],
  ]);
  addPleats(shape, body, [0, 0.67, 0], { ribs: 15, deep: 0.17, tone });
  const flowers = 8;
  for (let k = 0; k < flowers; k++) {
    const a = ((k + (k % 2) * 0.2) / flowers) * TURN;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const size = 0.075 + (k % 3) * 0.008;
    const heart = [c * 0.15, 0.68, s * 0.15];
    // Open towards the sky, and a little outwards: a cup of petals, each its own sheet.
    const petals = 6;
    for (let p = 0; p < petals; p++) {
      const [from, to] = [((p - 0.1) / petals) * TURN, ((p + 1.1) / petals) * TURN];
      const rim = angle => [
        heart[0] + (Math.cos(angle) + c * 0.35) * size,
        heart[1] + 0.085 + (p % 2) * 0.012 - (Math.cos(angle) * c + Math.sin(angle) * s) * 0.02,
        heart[2] + (Math.sin(angle) + s * 0.35) * size,
      ];
      const up = [c * 0.3, 1, s * 0.3, 0.6];
      const [middle, one, two] = [
        shape.corner(...heart, PETAL_HEART, 0, up),
        shape.corner(...rim(from), PETAL, 0, up),
        shape.corner(...rim(to), PETAL, 0, up),
      ];
      shape.triangle(middle, two, one);
    }
  }
  return shape.geometry(true);
}

// --- The prickly pear --------------------------------------------------------------------------

const PAD = paint('#8fb070');
const PAD_DEEP = paint('#80a366');
const PAD_RIM = paint('#c3cf92');
const FRUIT = paint('#cf4a6c');
const FRUIT_FOOT = paint('#96405a');

/**
 * The pads of a prickly pear, each growing out of the ground or of the rim of an earlier one:
 * [where: a place on the ground or [pad, how far round its rim from its top], which way its face
 * looks, how far it leans over sideways and face down, length, width, fruit round its rim].
 */
const PADS = [
  [[0.02, 0.02], 0.15, 0.06, 0.05, 0.93, 0.73, []],
  [[0.2, 0.12], 0.75, 0.72, 0.1, 0.82, 0.65, []],
  [[-0.14, -0.1], 0.5, -0.68, -0.22, 0.8, 0.63, []],
  [[-0.02, 0.14], -0.5, -0.32, 0.55, 0.71, 0.57, [-0.35, 0.3]],
  [[0, 0.5], 0.75, 0.3, 0.12, 0.76, 0.61, []],
  [[0, -0.62], -0.2, -0.42, -0.1, 0.71, 0.57, [-0.5, 0.2]],
  [[1, -0.2], 1.2, 0.35, 0.05, 0.65, 0.53, [-0.45, 0.1, 0.65]],
  [[2, 0.25], 0.0, -0.3, -0.2, 0.6, 0.49, [-0.3, 0.35]],
  [[4, 0.1], 0.1, 0.22, 0.05, 0.58, 0.48, [-0.75, -0.25, 0.25, 0.7]],
  [[4, -0.95], 1.3, -0.35, 0.1, 0.48, 0.39, [0]],
];

/**
 * A prickly pear: thick flat pads growing out of each other's rims, each turned its own way, with
 * dark red fruit standing along the tops of the uppermost. A pad bulges in the middle and is palest
 * at its rim. 'far' off it has all but two of its pads, as plain lozenges, with one fruit on each that bears any.
 */
export function pricklyPearGeometry(distance = 'near') {
  const shape = new Shape();
  const near = distance === 'near';
  const sides = near ? 11 : 6;
  const grown = [];
  PADS.forEach(([from, yaw, roll, pitch, length, width, fruit], n) => {
    // The way the pad looks, across it and up it, leant sideways and then over.
    const across = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const ahead = [Math.sin(yaw), 0, Math.cos(yaw)];
    const leant = move([0, 0, 0], [0, 1, 0], Math.cos(roll), across, Math.sin(roll));
    const side = move([0, 0, 0], across, Math.cos(roll), [0, 1, 0], -Math.sin(roll));
    const up = move([0, 0, 0], leant, Math.cos(pitch), ahead, Math.sin(pitch));
    const face = move([0, 0, 0], ahead, Math.cos(pitch), leant, -Math.sin(pitch));
    // Its foot is sunk into what it grows from.
    const root = n < 4 ? [from[0], -0.1, from[1]] : move(grown[from[0]](from[1]), up, -0.05);
    // A place on its rim, `turn` round from its top, or further in; it is broadest above its middle.
    const spot = (turn, reach = 1, thick = 0) => {
      const high = 0.54 + (Math.cos(turn) * 0.5 - 0.04) * reach;
      const wide = Math.sin(turn) * 0.5 * reach * (0.8 + 0.3 * high);
      // It is a little dished, as a leaf is.
      return move(root, up, high * length, side, wide * width, face, thick + (wide * wide - 0.05) * 0.16);
    };
    grown.push(spot);
    // The oldest pads, at the foot, are the darkest.
    const age = n < 4 ? 0.82 : n < 8 ? 0.95 : 1.06;
    const tone = (color, turn, reach) => color.map(v => v * age * (1 + 0.12 * Math.cos(turn) * reach));
    if (!near && (n === 7 || n === 9)) return;
    const thick = 0.085 * (length / 0.7);
    const rim = Array.from({ length: sides }, (_, i) => {
      const turn = (i / sides) * TURN;
      return shape.corner(...spot(turn), tone(near ? PAD_RIM : PAD, turn, 1), 1);
    });
    for (const way of [1, -1]) {
      const middle = shape.corner(...spot(0, 0, way * thick), tone(PAD_DEEP, 0, 0), 1);
      if (!near) {
        shape.fan(middle, rim, way < 0);
        continue;
      }
      const inner = rim.map((_, i) => {
        const turn = (i / sides) * TURN;
        return shape.corner(...spot(turn, 0.66, way * thick * 0.86), tone(PAD, turn, 0.7), 1);
      });
      shape.fan(middle, inner, way < 0);
      rim.forEach((a, i) => {
        const j = (i + 1) % sides;
        if (way > 0) shape.triangle(a, inner[i], inner[j]).triangle(a, inner[j], rim[j]);
        else shape.triangle(a, inner[j], inner[i]).triangle(a, rim[j], inner[j]);
      });
    }
    for (const turn of near ? fruit : fruit.slice(0, 1)) {
      // Straight out from the rim there, half way to upright: a small barrel, broadest near its flat top.
      const out = new THREE.Vector3(...move([0, 0, 0], up, Math.cos(turn), side, Math.sin(turn)));
      const [x, y, z] = out
        .add(new THREE.Vector3(0, 0.6, 0))
        .normalize()
        .toArray();
      const size = near ? 1 : 1.5;
      const bulk = [
        [-0.02, 0.034],
        [0.075, 0.056],
      ].map(([far, r]) => ({ at: move(spot(turn), [x, y, z], far * size), r: r * size, way: [Math.hypot(x, z), y] }));
      addStem(shape, bulk, move(spot(turn), [x, y, z], 0.115 * size), {
        sides: 4,
        closed: true,
        turn: -Math.atan2(z, x),
        tone: share => [share > 0 ? FRUIT : FRUIT_FOOT, 0],
      });
    }
  });
  return shape.geometry();
}

// --- The dry bush ------------------------------------------------------------------------------

const TWIG = paint('#8a7257');
const TWIG_FOOT = paint('#5f4d3d');
const SAGE = paint('#d2d6a4', 1.1);
const SAGE_DEEP = paint('#959f78', 0.95);
const STRAW = paint('#d9c78c');

/**
 * A low desert shrub: bare twigs spreading from one root, each ending in a tuft of small narrow
 * leaves, grey-green and here and there gone to straw, that let the light through between them.
 */
export function dryBushGeometry(distance = 'near') {
  const shape = new Shape();
  const near = distance === 'near';
  const random = createRandom(61);
  const [tufts, leaves] = near ? [9, 28] : [7, 10];
  for (let k = 0; k < tufts; k++) {
    const a = k * 2.4 + random() * 0.3;
    const out = k === 0 ? 0.04 : 0.3 + (k % 3) * 0.11;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const top = [c * out, 0.43 - out * 0.3 + ((k * 0.37) % 1) * 0.12, s * out];
    // The twig, a thin strip that bends up from the root, turned to be seen from the side.
    const thin = 0.022;
    const foot = [c * 0.05, -0.08, s * 0.05];
    const knee = [c * out * 0.55, top[1] * 0.4, s * out * 0.55];
    const strip = (at, w, color) =>
      [-1, 1].map(way => shape.corner(at[0] - s * w * way, at[1], at[2] + c * w * way, color, 0, [c, 0.4, s, 0.5]));
    const [f0, f1] = strip(foot, thin * 1.3, TWIG_FOOT);
    if (near) {
      const [k0, k1] = strip(knee, thin, TWIG);
      const end = shape.corner(...top, TWIG, 0, [c, 0.4, s, 0.5]);
      shape.triangle(f0, k0, k1).triangle(f0, k1, f1).triangle(k0, end, k1);
    } else shape.triangle(f0, shape.corner(...top, TWIG, 0), f1);
    const size = (near ? 0.26 : 0.3) * (0.9 + random() * 0.25);
    for (let i = 0; i < leaves; i++) {
      // Evenly round a ball, but for the part of it that hangs under the twig.
      const up = 1 - ((i + 0.5) / leaves) * 1.32;
      const flat = Math.sqrt(Math.max(0, 1 - up * up));
      const b = i * 2.39996 + k;
      const way = [Math.cos(b) * flat, up, Math.sin(b) * flat];
      // Small leaves all through the ball rather than long ones from its middle.
      const far = size * (near ? 0.55 + random() * 0.25 : 0.8 + random() * 0.4);
      const wide = near ? 0.044 : 0.085;
      const start = move(top, way, near ? size * (0.15 + random() * 0.5) : far * 0.12);
      // Across the leaf, tipped at random so that no two catch the light alike.
      const tip = random() * TURN;
      const q = Math.abs(up) > 0.9 ? [1, 0, 0] : [-Math.sin(b), 0, Math.cos(b)];
      const w = [way[1] * q[2] - way[2] * q[1], way[2] * q[0] - way[0] * q[2], way[0] * q[1] - way[1] * q[0]];
      const over = move([0, 0, 0], q, Math.cos(tip), w, Math.sin(tip));
      const lean = [way[0] * 0.6 + c * out, way[1] * 0.6 + 0.55, way[2] * 0.6 + s * out, 0.7];
      const pale = mix(SAGE, STRAW, random() < 0.25 ? 0.8 : random() * 0.25).map(v => v * (0.85 + 0.25 * up));
      const mid = move(start, way, far * 0.45);
      shape.triangle(
        shape.corner(...move(mid, over, wide), mix(SAGE_DEEP, pale, 0.45), 1, lean),
        shape.corner(...move(start, way, far), pale, 1, lean),
        shape.corner(...move(start, over, -wide * 0.7), SAGE_DEEP, 1, lean),
      );
    }
  }
  return shape.geometry(true);
}

// --- The date palm -----------------------------------------------------------------------------

const SCAR = paint('#cdb28a', 1.12);
const SCAR_DEEP = paint('#8a6e50');
const STALK = paint('#c9cf8e');
const LEAFLET = paint('#8fb573');
const LEAFLET_DEEP = paint('#5c8557', 0.8);
const LEAFLET_TIP = paint('#bfcf8c');
const DEAD = paint('#d2bb86', 1.1);
const DEAD_DEEP = paint('#8f7a5a');
const DATE = paint('#c9924e');
const DATE_DEEP = paint('#8f5a34');

/**
 * A frond from `root` out towards `angle`: a stalk that leaves at `rise` radians over the level and
 * has bent `bend` radians over by its tip, `length` along it, with `pairs` of leaflets that point
 * out and forward and hang `fold` of their length below it. Each side is a strip notched
 * between its leaflets, so the two sides take the light differently along the fold.
 */
function addFrond(
  shape,
  root,
  angle,
  { length, rise, bend, width, pairs, fold = 0.4, twist = 0, dead = false, own = 1 },
) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [deep, middle, tip] = dead ? [DEAD_DEEP, DEAD, DEAD] : [LEAFLET_DEEP, LEAFLET, LEAFLET_TIP];
  const tinted = dead ? 0 : 1;
  // The stalk, a place and a heading at each leaflet's foot; bare at first.
  const bare = 0.14;
  const stops = [{ at: root, tilt: rise }];
  for (let i = 0; i <= pairs; i++) {
    const [t0, t1] = [i ? bare + ((i - 1) / pairs) * (1 - bare) : 0, bare + (i / pairs) * (1 - bare)];
    const tilt = rise - bend * ((t0 + t1) / 2) ** 1.25;
    const step = (t1 - t0) * length;
    const { at } = stops.at(-1);
    stops.push({
      at: [at[0] + c * Math.cos(tilt) * step, at[1] + Math.sin(tilt) * step, at[2] + s * Math.cos(tilt) * step],
      tilt,
      t: t1,
    });
  }
  const side = [-s, 0, c];
  // Which way the top of the frond looks, there.
  const over = tilt => [-c * Math.sin(tilt), Math.cos(tilt), -s * Math.sin(tilt)];
  const stalk = (dead ? DEAD : STALK).map(v => v * own);
  const foot = [-1, 1].map(way => shape.corner(...move(root, side, way * 0.06), stalk, tinted, [...over(rise), 0.8]));
  shape.triangle(foot[0], foot[1], shape.corner(...stops[1].at, stalk, tinted, [...over(rise), 0.8]));
  for (const way of [-1, 1]) {
    const lean = tilt => [...move(over(tilt), side, way * 0.75), 0.55];
    const feet = stops.slice(1).map(({ at, tilt, t }) =>
      shape.corner(
        ...at,
        mix(deep, stalk, 0.3 + 0.3 * t).map(v => v * own),
        tinted,
        lean(tilt),
      ),
    );
    for (let i = 0; i < pairs; i++) {
      const [from, to] = [stops[i + 1], stops[i + 2]];
      const t = (i + 0.5) / pairs;
      // Longest a third of the way out, and the last ones run on past the stalk's end.
      const reach = width * (0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.62))) * (i % 2 ? 1 : 0.93);
      const head = [c * Math.cos(to.tilt), Math.sin(to.tilt), s * Math.cos(to.tilt)];
      const down = over(to.tilt);
      const point = move(
        mix(from.at, to.at, 0.7),
        side,
        way * reach * Math.cos(fold),
        head,
        reach * (0.45 + 0.5 * t),
        down,
        -reach * Math.sin(fold + way * twist),
      );
      const color = mix(middle, tip, 0.25 + 0.6 * t).map(v => v * own);
      const end = shape.corner(...point, color, tinted, lean(to.tilt));
      if (way > 0) shape.triangle(feet[i], end, feet[i + 1]);
      else shape.triangle(feet[i], feet[i + 1], end);
    }
  }
}

/**
 * A date palm about seven metres tall: a trunk leaning over in a gentle curve and quilted with the
 * scars of old leaves, under a full crown of arching fronds, the young ones standing up in the
 * middle and the old ones hanging low, with a skirt of dead ones under them and bunches of dates.
 * 'far' off it has fewer fronds of broader leaflets on a smooth trunk.
 */
export function palmGeometry(distance = 'near') {
  const shape = new Shape();
  const near = distance === 'near';
  const random = createRandom(47);
  const [height, lean] = [6.05, 1.15];
  const middle = t => [lean * t * t, t * height, 0];
  // The scars stand out in turn, each over the gap between two under it, so they make a pattern of lozenges.
  const [rounds, sides] = near ? [21, 6] : [3, 5];
  const trunk = Array.from({ length: rounds }, (_, n) => {
    const t = n / (rounds - 1);
    const [x, y] = middle(t);
    const r = 0.2 + 0.1 * (1 - t) ** 3 + 0.07 * Math.max(0, t - 0.75) * 4;
    return Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * TURN;
      const proud = near ? (i + n) % 2 : 0.5;
      const out = r + (proud - 0.5) * 0.055;
      const color = mix(SCAR_DEEP, SCAR, proud * (0.8 + random() * 0.2));
      return shape.corner(x + Math.cos(a) * out, y - (n ? 0 : 0.35) + proud * 0.07, Math.sin(a) * out, color, 0);
    });
  });
  for (let n = 0; n + 1 < rounds; n++) {
    trunk[n].forEach((a, i) => {
      const j = (i + 1) % sides;
      const [b, c, d] = [trunk[n][j], trunk[n + 1][i], trunk[n + 1][j]];
      // Each square is folded from one hollow to the other, so that every scar is a boss of its own.
      if ((i + n) % 2) shape.triangle(a, c, b).triangle(b, c, d);
      else shape.triangle(a, c, d).triangle(a, d, b);
    });
  }
  const [cx, cy] = middle(1);
  shape.fan(shape.corner(cx, cy + 0.4, 0, LEAFLET_DEEP, 1), trunk.at(-1));

  // The fronds, from the young ones in the middle down to the oldest: [how many, length, rise, bend].
  const tiers = near
    ? [
        [5, 2.5, 0.98, 1.2],
        [8, 3.5, 0.6, 1.35],
        [9, 3.4, 0.12, 1.25],
      ]
    : [
        [4, 2.7, 0.85, 1.2],
        [7, 3.6, 0.3, 1.3],
      ];
  tiers.forEach(([count, length, rise, bend], tier) => {
    for (let k = 0; k < count; k++) {
      const a = ((k + tier * 0.5 + (random() - 0.5) * 0.35) / count) * TURN + tier * 0.3;
      const root = [cx + Math.cos(a) * 0.1, cy + 0.22 - tier * 0.1, Math.sin(a) * 0.1];
      addFrond(shape, root, a, {
        length: length * (0.92 + random() * 0.14),
        rise: rise + (random() - 0.5) * 0.2,
        bend: bend + (random() - 0.5) * 0.25,
        width: near ? 0.72 : 0.8,
        pairs: near ? 11 : 5,
        fold: 0.35 + tier * 0.12,
        twist: (random() - 0.5) * 0.3,
        // The young ones in the middle are the palest, the old ones in their shade the darkest.
        own: [1.1, 1, 0.84][tier],
      });
    }
  });
  const dead = near ? 8 : 5;
  for (let k = 0; k < dead; k++) {
    const a = ((k + random() * 0.4) / dead) * TURN;
    addFrond(shape, [cx + Math.cos(a) * 0.16, cy - 0.06, Math.sin(a) * 0.16], a, {
      length: 1.55 + random() * 0.4,
      rise: -0.5 - random() * 0.2,
      bend: 1.1,
      width: near ? 0.3 : 0.45,
      pairs: near ? 6 : 2,
      fold: 0.5,
      dead: true,
      own: 0.85 + random() * 0.2,
    });
  }
  // The dates: bunches of them hanging out from under the crown.
  for (let k = 0; near && k < 4; k++) {
    const a = k * 1.75 + 0.5;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (out, y) => [cx + c * out, cy + y, s * out];
    const ring = (out, y, r, color) =>
      Array.from({ length: 5 }, (_, i) => {
        const b = (i / 5) * TURN;
        const [x, h, z] = at(out, y);
        return shape.corner(x + Math.cos(b) * r, h, z + Math.sin(b) * r, color, 0);
      });
    const [low, high] = [ring(0.56, -0.62, 0.13, DATE_DEEP), ring(0.52, -0.36, 0.15, DATE)];
    shape.band(low, high);
    shape.fan(shape.corner(...at(0.4, -0.12), STALK, 0), high);
    shape.fan(shape.corner(...at(0.58, -0.82), DATE_DEEP, 0), low, true);
  }
  return shape.geometry(true);
}
