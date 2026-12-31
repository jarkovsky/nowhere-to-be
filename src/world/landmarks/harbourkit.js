// What the harbour town's brick and boarded houses, its church and the halls on its quays are built
// with (see porthouses.js and porthalls.js), on top of the walls with real openings of
// newtownwalls.js: courses and piers of brick, upright boards, panelled doors on steps, shutters,
// stepped gables, chimneys with pots, ribbed metal, sliding gates and roofs of sheets. A Building
// is raised twice at once: as it is seen from near to, and as it is from far off, where the same
// walls, windows and roofs are a few flat faces each.
import * as THREE from 'three';
import { PartsBuilder } from '../build.js';
import { SHADOW_LAYER } from '../scatter.js';
import { Faces, GLASS, toned } from './house.js';
import { METAL, addLength, addTiledRoof, addWalls, patch, wallOf } from './newtownwalls.js';

export const TRIM = '#ebe6d8';
export const STONE = '#a9a49a';
const LEAD = '#5a6064';

/** A slab laid on a wall `on` (see wallOf) from (u0, v0) to (u1, v1), its back at `d0` and its face `d1` out: its face and its sides. */
export function slabOn(faces, on, [u0, v0, u1, v1], d1, color, { d0 = 0, shade = [1, 1] } = {}) {
  const [low, high] = shade;
  const ring = d => [
    [...on.at(u0, v0, d), low],
    [...on.at(u1, v0, d), low],
    [...on.at(u1, v1, d), high],
    [...on.at(u0, v1, d), high],
  ];
  const [back, front] = [ring(d0), ring(d1)];
  const [ax, , az] = on.out;
  faces.face(front, on.out, color);
  const ways = [
    [0, -1, 0],
    [az, 0, -ax],
    [0, 1, 0],
    [-az, 0, ax],
  ];
  // One that hardly stands out goes without the two shorter of its sides.
  const flat = d1 <= 0.06;
  const level = u1 - u0 > v1 - v0;
  ways.forEach((way, i) => {
    if (flat && (i % 2 === 0) !== level) return;
    const j = (i + 1) % 4;
    faces.face([back[i], back[j], front[j], front[i]], way, toned(color, i === 0 ? 0.6 : i === 2 ? 1.06 : 0.86));
  });
}

/** What of the span of a wall from `low` to `high` at `u` along it no opening takes: [from, to] pairs. */
function clearOf(openings, u, low, high, wide = 0) {
  let spans = [[low, high]];
  for (const o of openings) {
    if (Math.abs(o.u - u) > o.w / 2 + wide) continue;
    spans = spans.flatMap(([a, b]) => [
      [a, Math.min(b, o.v - 0.04)],
      [Math.max(a, o.v + o.h + 0.04), b],
    ]);
  }
  return spans.filter(([a, b]) => b - a > 0.08);
}

/** How high a wall reaches at `u` along it: to `top`, or up a gable to `ridge` over its middle. */
const reachOf =
  ({ half }, top, ridge) =>
  u =>
    ridge === null ? top : top + (ridge - top) * (1 - Math.abs(u) / half);

/**
 * Upright boards on the wall `name` of `box`, from `base` to its top or up its gable, drawn by the dark joints
 * between them, a joint every `step`; none across an opening.
 */
export function addJoints(faces, name, box, openings, { base, top, ridge = null, step = 0.42, color, wide = 0.035 }) {
  const on = wallOf(name, box);
  const reach = reachOf(on, top, ridge);
  const count = Math.round((on.half * 2) / step);
  for (let k = 1; k < count; k++) {
    const u = -on.half + (on.half * 2 * k) / count;
    for (const [a, b] of clearOf(openings, u, base, reach(u) - 0.06))
      patch(faces, on, [u - wide / 2, a, u + wide / 2, b], 0.012, color, [0.9], [1]);
  }
}

/** Ribs of sheet metal up the wall `name` of `box`, standing `out` from it: a lit face and a shaded one each. */
export function addRibs(faces, name, box, openings, { base, top, ridge = null, step = 1, color, out = 0.07 }) {
  const on = wallOf(name, box);
  const reach = reachOf(on, top, ridge);
  const count = Math.round((on.half * 2) / step);
  const [ax, , az] = on.out;
  for (let k = 0; k <= count; k++) {
    const u = -on.half + 0.1 + ((on.half * 2 - 0.2) * k) / count;
    for (const [a, b] of clearOf(openings, u, base, reach(u) - 0.05, 0.12)) {
      const line = (du, d) => [on.at(u + du, a, d), on.at(u + du, b, d)];
      const [left, crest, right] = [line(-0.1, 0), line(0, out), line(0.1, 0)];
      faces.face([left[0], crest[0], crest[1], left[1]], [ax - az * 0.7, 0, az - ax * -0.7], toned(color, 1.05));
      faces.face([crest[0], right[0], right[1], crest[1]], [ax + az * 0.7, 0, az - ax * 0.7], toned(color, 0.86));
    }
  }
}

/** Single bricks and pairs of them here and there on the wall `name` of `box`, lighter and darker than the rest, `each` to a square metre. */
export function addBricks(faces, name, box, openings, { base, top, color, random, each = 0.7 }) {
  const on = wallOf(name, box);
  const count = Math.round(on.half * 2 * (top - base) * each);
  for (let k = 0; k < count; k++) {
    const w = 0.24 * (1 + Math.floor(random() * 3));
    const u = (random() * 2 - 1) * (on.half - 0.5);
    // On a course: they are 8 cm high.
    const v = base + 0.2 + Math.floor((random() * (top - base - 0.6)) / 0.08) * 0.08;
    const tone = toned(color, [0.8, 0.88, 1.13, 1.22][Math.floor(random() * 4)]);
    if (openings.some(o => Math.abs(o.u - u) < (o.w + w) / 2 + 0.1 && v > o.v - 0.2 && v < o.v + o.h + 0.34)) continue;
    patch(faces, on, [u - w / 2, v, u + w / 2, v + 0.08 + (k % 3 === 0 ? 0.08 : 0)], 0.011, tone);
  }
}

/** A row of upright bricks over an opening, flat or standing out a little in another colour, and a sill of brick on edge under a window. */
export function addLintel(faces, name, box, { u, v, w, h }, color, { high = 0.24, wide = 0.12, out = 0.03 } = {}) {
  slabOn(faces, wallOf(name, box), [u - w / 2 - wide, v + h, u + w / 2 + wide, v + h + high], out, color);
}

/** A pair of shutters, folded back either side of the window `o` on the wall `name` of `box`. */
export function addShutters(faces, name, box, { u, v, w, h }, color, wide = 0.42) {
  const on = wallOf(name, box);
  for (const side of [-1, 1]) {
    const middle = u + side * (w / 2 + wide / 2 + 0.05);
    slabOn(faces, on, [middle - wide / 2, v - 0.02, middle + wide / 2, v + h + 0.02], 0.05, color);
    for (const [a, b] of [
      [0.08, 0.46],
      [0.54, 0.92],
    ])
      patch(
        faces,
        on,
        [middle - wide / 2 + 0.07, v + h * a, middle + wide / 2 - 0.07, v + h * b],
        0.06,
        toned(color, 0.8),
        [1.05],
        [0.85],
      );
  }
}

/** A flat pane on a wall as it is from far off, as bright at night as the near one's. */
const farPane = (faces, on, { u, v, w, h }, color, glow = 0) =>
  patch(faces, on, [u - w / 2, v, u + w / 2, v + h], 0.03, color, [0.6, glow], [1, glow && glow - 0.3]);

/**
 * An old front door for addWalls: `leaf` panels in `color` in a white frame, a light over it that is lit by `glow`,
 * `deep` in the wall.
 */
export function panelDoor(u, v, w, h, { color, frame = TRIM, glow = 0, deep = 0.22, double = false }) {
  const lay = (faces, wall) => {
    const light = h - 0.52;
    patch(faces, wall, [-w / 2, 0, w / 2, h], 0, frame, [0.8], [0.75]);
    patch(
      faces,
      wall,
      [-w / 2 + 0.09, light + 0.06, w / 2 - 0.09, h - 0.08],
      0.012,
      GLASS,
      [0.6, glow],
      [1, glow && glow - 0.2],
    );
    const leaves = double ? 2 : 1;
    const wide = (w - 0.18) / leaves;
    for (let k = 0; k < leaves; k++) {
      const a = -w / 2 + 0.09 + wide * k;
      patch(faces, wall, [a + 0.01, 0.03, a + wide - 0.01, light], 0.014, color, [0.95], [0.78]);
      for (const [low, high] of [
        [0.1, 0.42],
        [0.5, 0.94],
      ])
        patch(
          faces,
          wall,
          [a + 0.13, light * low, a + wide - 0.13, light * high],
          0.026,
          toned(color, 0.72),
          [1.1],
          [0.8],
        );
      const knob = double && k === 0 ? a + wide - 0.1 : a + 0.1;
      patch(faces, wall, [knob - 0.03, light * 0.44, knob + 0.03, light * 0.52], 0.036, '#c9b27a');
    }
  };
  return { u, v, w, h, deep, lay, far: toned(color, 0.8) };
}

/**
 * A gate of a hall for addWalls: two leaves of upright boards or sheets in `color` that slide, standing `ajar` metres
 * open on a dark inside, with a white-edged foot and a light behind it at night by `glow`.
 */
export function slidingGate(u, v, w, h, { color, ajar = 0, glow = 0, deep = 0.32, panes = false }) {
  const lay = (faces, wall) => {
    patch(faces, wall, [-w / 2, 0, w / 2, h], 0, '#26282a', [0.9, glow], [0.6, glow && glow - 0.3]);
    for (const side of [-1, 1]) {
      const [inner, outer] = [(side * ajar) / 2, (side * w) / 2];
      const [a, b] = [Math.min(inner, outer) + 0.02, Math.max(inner, outer) - 0.02];
      patch(faces, wall, [a, 0.04, b, h - 0.03], 0.09, color, [0.98], [0.74]);
      const boards = Math.max(2, Math.round((b - a) / 0.55));
      for (let k = 0; k < boards; k++) {
        const x = a + ((b - a) * (k + 0.5)) / boards;
        patch(faces, wall, [x - 0.03, 0.06, x + 0.03, h - 0.05], 0.1, toned(color, 0.7), [1], [0.8]);
      }
      // A brace across each leaf, a rail at its head and a kicking plate at its foot.
      patch(faces, wall, [a, h * 0.52, b, h * 0.52 + 0.16], 0.112, toned(color, 1.16));
      patch(faces, wall, [a, 0.05, b, 0.5], 0.112, toned(color, 0.62));
      if (panes)
        patch(
          faces,
          wall,
          [(a + b) / 2 - 0.45, h * 0.66, (a + b) / 2 + 0.45, h * 0.66 + 0.55],
          0.118,
          GLASS,
          [0.7, glow],
          [1, glow],
        );
    }
  };
  return { u, v, w, h, deep, lay, far: toned(color, 0.92), farGlow: ajar ? 0 : glow };
}

/** Steps up to a door at `u` on the wall `name` of `box`, `rise` high in all, `wide` at the top: stone, each a little further out. */
export function addSteps(faces, name, box, u, rise, { wide = 1.5, count = 2, color = STONE } = {}) {
  const on = wallOf(name, box);
  for (let k = 0; k < count; k++) {
    const [spread, high] = [0.16 * k, rise * (1 - k / count)];
    const [a, b] = [on.at(u - wide / 2 - spread, 0, -0.05), on.at(u + wide / 2 + spread, 0, 0.55 + 0.34 * k)];
    faces.box(
      [Math.min(a[0], b[0]), -0.8, Math.min(a[2], b[2])],
      [Math.max(a[0], b[0]), high, Math.max(a[2], b[2])],
      toned(color, 1.04 - k * 0.06),
      { open: ['bottom'] },
    );
  }
}

/** A band round or along walls: a level strip of stone or brick on each wall in `names` of `box` at `v`, `high`, standing out by `out`, open where a door is. */
export function addBand(faces, box, names, v, high, color, { out = 0.05, openings = {} } = {}) {
  for (const name of names) {
    const on = wallOf(name, box);
    let spans = [[-on.half - out, on.half + out]];
    for (const o of openings[name] ?? []) {
      if (o.v > v + high || o.v + o.h < v) continue;
      spans = spans.flatMap(([a, b]) => [
        [a, Math.min(b, o.u - o.w / 2)],
        [Math.max(a, o.u + o.w / 2), b],
      ]);
    }
    for (const [a, b] of spans) if (b - a > 0.1) slabOn(faces, on, [a, v, b, v + high], out, color);
  }
}

/** Boards or blocks of stone up the four corners of `box`: `wide` on both walls, standing out by `out`. With `blocks`, one long and one short in turn. */
export function addCorners(faces, box, base, top, color, { wide = 0.18, out = 0.035, blocks = false } = {}) {
  for (const name of ['front', 'back', 'left', 'right']) {
    const on = wallOf(name, box);
    for (const side of [-1, 1]) {
      const strip = (v0, v1, w) => {
        const [a, b] = [side * (on.half + out), side * (on.half - w)];
        slabOn(faces, on, [Math.min(a, b), v0, Math.max(a, b), v1], out, color);
      };
      if (!blocks) {
        strip(base, top, wide);
        continue;
      }
      const long = name === 'front' || name === 'back';
      const each = 0.42;
      for (let k = 0; base + each * (k + 1) <= top; k += long ? 2 : 1)
        strip(base + each * k, base + each * (k + 0.92), (k % 2 === 0) === long ? wide * 1.7 : wide);
    }
  }
}

/** A chimney of brick from `low` to `top` at (x, z): a band and a cap that step out, and a clay pot or two. Returns where its smoke would come from. */
export function addChimney(faces, x, z, low, top, color, { wide = 0.7, deep = 0.55, pots = 2 } = {}) {
  const block = (w, d, y0, y1, tone, open = []) =>
    faces.box([x - w / 2, y0, z - d / 2], [x + w / 2, y1, z + d / 2], tone, { open });
  block(wide, deep, low, top - 0.32, color, ['bottom']);
  block(wide + 0.12, deep + 0.12, top - 0.32, top - 0.2, toned(color, 0.84));
  block(wide + 0.02, deep + 0.02, top - 0.2, top - 0.08, color, ['bottom']);
  block(wide + 0.18, deep + 0.18, top - 0.08, top, LEAD);
  for (let k = 0; k < pots; k++) {
    const px = x + (pots > 1 ? (k - 0.5) * wide * 0.5 : 0);
    faces.box([px - 0.09, top, z - 0.09], [px + 0.09, top + 0.3, z + 0.09], '#a8613f', { open: ['bottom'] });
    faces.box([px - 0.06, top + 0.3, z - 0.06], [px + 0.06, top + 0.32, z + 0.06], '#2b2725', { open: ['bottom'] });
  }
}

/**
 * The front of a gable carried up in steps above the roof behind it, on the wall `name` of `box`, whose walls end at `top` and whose
 * roof comes to `ridge`: `count` steps a side, each capped with stone.
 */
export function addStepGable(faces, name, box, { top, ridge, count = 4, color, cap = STONE, thick = 0.3 }) {
  const on = wallOf(name, box);
  const half = on.half + 0.12;
  const rise = (ridge + 0.55 - top) / count;
  for (let k = 0; k < count; k++) {
    const reach = half * (1 - k / count) + (k === count - 1 ? 0.12 : 0);
    const [v0, v1] = [k ? top + rise * k : top - 0.35, top + rise * (k + 1)];
    slabOn(faces, on, [-reach, v0, reach, v1], 0.06, color, { d0: -thick });
    const [ax, , az] = on.out;
    // Its back, which stands clear of the roof.
    patch(faces, { at: (u, v, d) => on.at(-u, v, -d - thick), out: [-ax, 0, -az] }, [-reach, v0, reach, v1], 0, color, [
      0.8,
    ]);
    const inner = k === count - 1 ? 0 : half * (1 - (k + 1) / count);
    for (const side of inner ? [-1, 1] : [1]) {
      const [a, b] = inner ? [side * (inner - 0.02), side * (reach + 0.05)] : [-reach - 0.05, reach + 0.05];
      slabOn(faces, on, [Math.min(a, b), v1, Math.max(a, b), v1 + 0.11], 0.11, cap, { d0: -thick - 0.05 });
    }
  }
}

/**
 * A roof of ribbed metal sheets over a box `width` by `depth` round (x, z) whose walls end at `eave`, its ridge along X or
 * Z at `ridge`: a slab with a seam every `seam` metres, boards up its gables, gutters, a capping and `lights`, strips of milky
 * sheeting in both its slopes ([along, wide] each), which show a little light by `glow` at night.
 */
export function addSheetRoof(
  faces,
  {
    x = 0,
    z = 0,
    width,
    depth,
    eave,
    ridge,
    along = 'z',
    over = 0.5,
    ends = 0.4,
    color,
    trim = METAL,
    seam = 1.6,
    lights = [],
    glow = 0,
  },
) {
  const [half, long] = along === 'x' ? [depth / 2, width / 2 + ends] : [width / 2, depth / 2 + ends];
  const pitch = (ridge - eave) / half;
  const [far, low] = [half + over, eave - pitch * over];
  const lift = 0.22;
  const options = { along, x, z };
  addLength(
    faces,
    [
      [0, ridge],
      [far, low],
      [far, low + lift],
      [0, ridge + lift],
      [-far, low + lift],
      [-far, low],
    ],
    ['#8e918d', trim, color, color, trim, '#8e918d'],
    -long,
    long,
    { ...options, shades: [[0.6, 0.72], [0.8], [0.92, 1.05], [1.05, 0.92], [0.8], [0.72, 0.6]], ends: trim },
  );
  const slope = Math.atan(pitch);
  const on = (side, a, l, out = 0) => {
    const across = side * (a + Math.sin(slope) * out);
    const y = ridge + lift - pitch * a + Math.cos(slope) * out;
    return along === 'x' ? [x + l, y, z + across] : [x + across, y, z + l];
  };
  const outward = side => (along === 'x' ? [0, 1 / pitch, side] : [side, 1 / pitch, 0]);
  const count = Math.round((long * 2) / seam);
  for (const side of [-1, 1]) {
    for (let k = 0; k <= count; k++) {
      const l = -long + 0.05 + ((long * 2 - 0.1) * k) / count;
      const line = (dl, out) => [on(side, far - 0.02, l + dl, out), on(side, 0.12, l + dl, out)];
      const [left, crest, right] = [line(-0.07, 0.004), line(0, 0.07), line(0.07, 0.004)];
      const lean = side_ => outward(side).map((v, i) => v + (along === 'x' ? [side_ * 9, 0, 0] : [0, 0, side_ * 9])[i]);
      faces.face([left[0], crest[0], crest[1], left[1]], lean(-1), toned(color, 1.08));
      faces.face([crest[0], right[0], right[1], crest[1]], lean(1), toned(color, 0.86));
    }
    for (const [l, wide] of lights) {
      const ring = (a, b, out) => [
        on(side, a, l - wide / 2, out),
        on(side, a, l + wide / 2, out),
        on(side, b, l + wide / 2, out),
        on(side, b, l - wide / 2, out),
      ];
      faces.face(
        ring(far * 0.78, far * 0.2, 0.085).map((p, i) => [...p, i < 2 ? 0.96 : 1.06, glow]),
        outward(side),
        '#b9c4c4',
      );
    }
    const gutter = [
      [far - 0.01, low + 0.14],
      [far + 0.02, low - 0.03],
      [far + 0.15, low - 0.03],
      [far + 0.19, low + 0.14],
    ].map(([a, y]) => [a * side, y]);
    addLength(faces, gutter, [trim, trim, trim, toned(trim, 0.5)], -long, long, options);
  }
  addLength(
    faces,
    [
      [0, ridge + lift - 0.02],
      [0.42, ridge + lift - 0.02 - pitch * 0.42],
      [0.38, ridge + lift + 0.1 - pitch * 0.38],
      [0, ridge + lift + 0.13],
      [-0.38, ridge + lift + 0.1 - pitch * 0.38],
      [-0.42, ridge + lift - 0.02 - pitch * 0.42],
    ],
    toned(color, 0.86),
    -long - 0.03,
    long + 0.03,
    options,
  );
  return { on, outward, far, low, top: ridge + lift + 0.13 };
}

/**
 * One building, raised as it looks from near to into `near` and from far off into `far`, both Faces in the same frame.
 * The walls and roofs go into both; what else there is to it is added to `near` alone, or to `both`.
 */
export class Building {
  constructor() {
    this.near = new Faces();
    this.far = new Faces();
  }

  /** Walls as addWalls has them: from far off with their windows and doors painted on. */
  walls(options) {
    addWalls(this.near, options);
    addWalls(this.far, { ...options, openings: {} });
    for (const [name, list] of Object.entries(options.openings ?? {})) {
      const on = wallOf(name, options);
      for (const o of list) farPane(this.far, on, o, o.far ?? GLASS, o.far ? (o.farGlow ?? 0) : (o.glow ?? 0));
    }
    return this;
  }

  /** A roof of tiles as addTiledRoof has it: from far off two slopes. Returns what that does. */
  tiles(options) {
    const roof = addTiledRoof(this.near, options);
    this.slopes(options, roof);
    return roof;
  }

  /** A roof of sheets as addSheetRoof has it: from far off two slopes with its strips of light. */
  sheets(options) {
    const roof = addSheetRoof(this.near, options);
    this.slopes(options, roof);
    return roof;
  }

  slopes({ x = 0, z = 0, width, depth, ridge, along = 'x', ends = 0.35, color, trim = METAL }, { far, low }) {
    const long = (along === 'x' ? width : depth) / 2 + ends;
    addLength(
      this.far,
      [
        [0, ridge],
        [far, low],
        [far, low + 0.2],
        [0, ridge + 0.24],
        [-far, low + 0.2],
        [-far, low],
      ],
      [trim, trim, color, color, trim, trim],
      -long,
      long,
      { along, x, z, shades: [[0.6], [0.8], [0.95, 1.03], [1.03, 0.95], [0.8], [0.6]], ends: trim },
    );
  }

  /** The same box in both. */
  both(from, to, color, options) {
    this.near.box(from, to, color, options);
    this.far.box(from, to, color, options);
    return this;
  }

  /** Puts both into builders for the near and the far mesh of the place it stands in, at `place`. */
  into(near, far, place) {
    near.add(this.near.geometry(), null, place);
    far.add(this.far.geometry(), null, place);
  }
}

const UNSEEN = new THREE.MeshLambertMaterial({ colorWrite: false, depthWrite: false, name: 'shadow only' });

/** A mesh of `geometry` that casts a shadow and is never seen: for what is drawn in detail by another that casts none. It lies on the layer that only the shadows see. */
export function shadowOnly(geometry) {
  const mesh = new THREE.Mesh(geometry, UNSEEN);
  mesh.castShadow = true;
  mesh.layers.set(SHADOW_LAYER);
  return mesh;
}

/** Further than this from the middle of a part of a town, its houses are drawn plainer. */
const HOUSES_FAR = 150;

/** A part of the town: builders for its houses as they are from near to and from far off, and the object that draws one or the other, made a slice at a time (see core/slices.js). */
export function quarter() {
  const [near, far] = [new PartsBuilder(), new PartsBuilder()];
  return {
    near,
    far,
    *objectSlices() {
      const whole = yield* near.meshSlices({ castShadow: false });
      yield 'houses';
      const plain = yield* far.meshSlices({ castShadow: false });
      yield 'houses';
      const { center } = whole.geometry.boundingSphere;
      for (const mesh of [whole, plain]) mesh.position.copy(center).negate();
      // Its shadow is the plain shapes' in both, on the layer that only the shadows see.
      const caster = shadowOnly(plain.geometry);
      caster.position.copy(whole.position);
      const drawn = new THREE.LOD().addLevel(whole, 0).addLevel(plain, HOUSES_FAR);
      drawn.add(caster);
      drawn.position.copy(center);
      return drawn;
    },
  };
}
