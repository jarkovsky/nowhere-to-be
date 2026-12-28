// What the new town's houses are built with (see newtownhouses.js): walls with real openings in
// them, the windows and doors that stand deep in those, blinds of slats, sills, roofs in courses
// of tiles, flat roofs behind a capped parapet, balconies and garage doors. Everything goes into
// one Faces (see house.js), in the frame of the plot it stands on, so that a whole house is one
// shape. A wall is cut round its openings rather than having windows laid on it, which gives them
// their depth for no more triangles than a box of a frame with a box of glass on it.
import * as THREE from 'three';
import { glowOf, WINDOW_TURNS } from '../windowlight.js';
import { GLASS, toned } from './house.js';

/** Aluminium: sills, cappings and the boxes blinds are drawn up into; and the slats of the blinds. */
export const METAL = '#8b9196';
const SLATS = '#b9bdbd';
/** The gravel or the sheeting on a flat roof. */
export const DECK = '#8e918d';

/** The four walls of a box: the way across each, to the right as seen from outside, and the way out of it, as [x, z]. */
const WAYS = {
  front: { across: [1, 0], out: [0, 1] },
  back: { across: [-1, 0], out: [0, -1] },
  right: { across: [0, -1], out: [1, 0] },
  left: { across: [0, 1], out: [-1, 0] },
};
const WALLS = Object.keys(WAYS);

/** How far what is laid on a pane or a door (a bar, a slat, a handle) stands off it: enough not to flicker, too little to see behind. */
const LAID = 0.014;

/** The places on one wall of a box `width` by `depth` round (x, z): `at(u, v, d)` is `u` to the right of its middle, `v` up and `d` out. */
export function wallOf(name, { x = 0, z = 0, width, depth }) {
  const { across, out } = WAYS[name];
  const long = name === 'front' || name === 'back';
  const away = (long ? depth : width) / 2;
  return {
    half: (long ? width : depth) / 2,
    out: [out[0], 0, out[1]],
    at: (u, v, d = 0) => [x + across[0] * u + out[0] * (away + d), v, z + across[1] * u + out[1] * (away + d)],
  };
}

/** The shade of a wall at height `y`: darker towards its foot, and up under the eaves where there are any. */
function shadeOf(y, base, eave) {
  const low = Math.min(1, 0.8 + ((y - base) / 0.8) * 0.2);
  const high = eave === null ? 1 : Math.min(1, 0.68 + ((eave - y) / 0.6) * 0.32);
  return Math.max(0.6, Math.min(low, high));
}

/** The outline of the part of a wall between two heights as one or more { contour, holes }, its openings cut out of it. */
function stretches(half, y0, y1, head, openings) {
  // The top stretch of a gable wall goes on up to the ridge, and so may its windows.
  const reach = head ? Infinity : y1;
  const inside = openings.filter(o => o.v < reach && o.v + o.h > y0);
  const through = inside.filter(o => o.v <= y0 && o.v + o.h >= reach).sort((a, b) => a.u - b.u);
  const edges = [-half, ...through.flatMap(o => [o.u - o.w / 2, o.u + o.w / 2]), half];
  const pieces = [];
  for (let k = 0; k < edges.length; k += 2) {
    const [left, right] = [edges[k], edges[k + 1]];
    const mine = inside.filter(o => !through.includes(o) && o.u > left && o.u < right).sort((a, b) => a.u - b.u);
    const contour = [[left, y0]];
    const holes = [];
    for (const o of mine) {
      const [a, b, top] = [o.u - o.w / 2, o.u + o.w / 2, o.v + o.h];
      if (o.v <= y0) contour.push([a, y0], [a, top], [b, top], [b, y0]);
      else if (top < reach)
        holes.push([
          [a, o.v],
          [b, o.v],
          [b, top],
          [a, top],
        ]);
    }
    contour.push([right, y0]);
    contour.push(...(right === half && head ? head(1) : [[right, y1]]));
    for (const o of [...mine].reverse()) {
      if (o.v > y0 && o.v + o.h >= reach)
        contour.push([o.u + o.w / 2, y1], [o.u + o.w / 2, o.v], [o.u - o.w / 2, o.v], [o.u - o.w / 2, y1]);
    }
    contour.push(...(left === -half && head ? head(-1) : [[left, y1]]));
    pieces.push({ contour, holes });
  }
  return pieces;
}

/** Fills an outline with `holes` in it with triangles: `lay(u, v)` gives the corner at a point of it. */
function fill(faces, contour, holes, lay, outward, color) {
  // Each hole is reckoned with a hair out of line: of corners in one straight row, as those of a row of windows
  // are, the triangulation would leave some out, and the wall would have gaps in it there.
  const vectors = (ring, off = 0) => ring.map(([u, v]) => new THREE.Vector2(u + off, v + off * 1.3));
  const all = [contour, ...holes].flat();
  const shifted = holes.map((ring, i) => vectors(ring, (i + 1) * 1e-3));
  for (const triangle of THREE.ShapeUtils.triangulateShape(vectors(contour), shifted))
    faces.face(
      triangle.map(i => lay(...all[i])),
      outward,
      color,
    );
}

/**
 * The walls of a house `width` by `depth` round (x, z), from `base` up to `top`, closed above and
 * below. `openings` lists those of each wall ('front', 'back', 'right', 'left'), each as { u, v, w, h,
 * deep, lay } (see glazed, entrance and garageDoor, which make them): its middle to the right of the
 * wall's, its foot, its size, how deep it is and what draws what stands in it. `ridge` gives the walls at
 * the two ends gables up to that height, the ridge along X or Z as `along` says; `rise` makes the back
 * wall that much taller than the front, for a roof of one slope. `eaves` shades the walls under a roof
 * that hangs out over them. `colors` gives a wall a colour of its own, and `lid`
 * the top of them, where that is a flat roof (see addParapet).
 */
export function addWalls(
  faces,
  {
    x = 0,
    z = 0,
    width,
    depth,
    base,
    top,
    color,
    colors = {},
    lid = color,
    openings = {},
    ridge = null,
    along = 'x',
    rise = 0,
    eaves = false,
  },
) {
  const eave = eaves ? top : null;
  const levels = [base, base + 0.75, ...(eaves ? [top - 0.5] : []), top];
  for (const name of WALLS) {
    const wall = wallOf(name, { x, z, width, depth });
    const cut = openings[name] ?? [];
    const own = colors[name] ?? color;
    const lay = (u, v) => [...wall.at(u, v), shadeOf(v, base, eave)];
    const long = name === 'front' || name === 'back';
    const gable = ridge !== null && long === (along === 'z');
    for (let k = 0; k + 1 < levels.length; k++) {
      const last = k + 2 === levels.length;
      const high = end => (name === 'back' || (name === 'right' && end > 0) || (name === 'left' && end < 0) ? rise : 0);
      // The top of the wall: level, up to a ridge over its middle, or sloping up to the back.
      let head = null;
      if (last && gable)
        head = end =>
          end > 0
            ? [
                [wall.half, top],
                [0, ridge],
              ]
            : [[-wall.half, top]];
      else if (last && rise) head = end => [[end * wall.half, top + high(end)]];
      for (const { contour, holes } of stretches(wall.half, levels[k], levels[k + 1], head, cut))
        fill(faces, contour, holes, lay, wall.out, own);
    }
    for (const opening of cut) recess(faces, wall, opening, own, levels);
  }
  const [w, d] = [width / 2, depth / 2];
  const ring = (y, back = y) => [
    [x - w, back, z - d],
    [x + w, back, z - d],
    [x + w, y, z + d],
    [x - w, y, z + d],
  ];
  faces.face(ring(base), [0, -1, 0], color);
  if (ridge === null) faces.face(ring(top, top + rise), [0, 1, 0], lid);
  else
    for (const side of [-1, 1]) {
      const slope =
        along === 'x'
          ? [
              [x - w, top, z + side * d],
              [x + w, top, z + side * d],
              [x + w, ridge, z],
              [x - w, ridge, z],
            ]
          : [
              [x + side * w, top, z - d],
              [x + side * w, top, z + d],
              [x, ridge, z + d],
              [x, ridge, z - d],
            ];
      faces.face(slope, along === 'x' ? [0, 1, side] : [side, 1, 0], color);
    }
}

/** The sides of an opening, back into the wall, and what stands at the back of it. `levels` are the heights the wall round it is cut at. */
function recess(faces, wall, opening, color, levels) {
  const { u, v, w, h, deep, jamb = color, lay } = opening;
  const corners = [
    [u - w / 2, v],
    [u + w / 2, v],
    [u + w / 2, v + h],
    [u - w / 2, v + h],
  ];
  const [ax, , az] = wall.out;
  // Below, right, above and left, seen from outside: which way each side of the hole faces, and how much light gets to it.
  const sides = [
    [[0, 1, 0], 0.92],
    [[-az, 0, ax], 0.76],
    [[0, -1, 0], 0.52],
    [[az, 0, -ax], 0.76],
  ];
  sides.forEach(([outward, shade], i) => {
    const [a, b] = [corners[i], corners[(i + 1) % 4]];
    // Where the wall beside it is cut in two, so is its edge: with a corner missing the sky would show through as a hair.
    const cuts = levels
      .filter(y => y > Math.min(a[1], b[1]) && y < Math.max(a[1], b[1]))
      .sort((p, q) => (p - q) * (b[1] - a[1]))
      .map(y => [...wall.at(a[0], y), shade]);
    faces.face(
      [
        [...wall.at(...a, -deep), shade * 0.88],
        [...wall.at(...a), shade],
        ...cuts,
        [...wall.at(...b), shade],
        [...wall.at(...b, -deep), shade * 0.88],
      ],
      outward,
      jamb,
    );
  });
  lay(faces, { ...wall, at: (du, dv, d = 0) => wall.at(u + du, v + dv, d - deep) }, opening);
}

/** A flat patch on a wall from (u0, v0) to (u1, v1), `d` out, its shade and its glow at the bottom and at the top. */
export function patch(faces, wall, [u0, v0, u1, v1], d, color, low = [1], high = low) {
  faces.face(
    [
      [...wall.at(u0, v0, d), ...low],
      [...wall.at(u1, v0, d), ...low],
      [...wall.at(u1, v1, d), ...high],
      [...wall.at(u0, v1, d), ...high],
    ],
    wall.out,
    color,
  );
}

/** A frame `border` wide round the edge of an opening `w` by `h`, with a sheet inside it: the whole back of the opening. */
function backing(faces, wall, w, h, border, frame, color, low, high, foot = border) {
  const [outer, inner] = [
    [-w / 2, 0, w / 2, h],
    [-w / 2 + border, foot, w / 2 - border, h - border],
  ].map(([a, b, c, d]) => [
    [a, b],
    [c, b],
    [c, d],
    [a, d],
  ]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    faces.face(
      [outer[i], outer[j], inner[j], inner[i]].map(([u, v]) => [...wall.at(u, v), i === 2 ? 0.7 : 0.9]),
      wall.out,
      frame,
    );
  }
  // The sky lies in the glass towards its top, more so in one corner than in the other.
  const sky = color === GLASS ? [SKY.dim, SKY.bright] : [color, color];
  const [left, right] = (Math.round(wall.at(0, 0)[0] * 3) & 1) === 0 ? [0, 1] : [1, 0];
  const at = ([u, v], shade, own = color) => [...wall.at(u, v), shade[0], shade[1] ?? 0, own];
  faces.face(
    [at(inner[0], low), at(inner[1], low), at(inner[2], high, sky[right]), at(inner[3], high, sky[left])],
    wall.out,
    color,
  );
}

/** The glow of a pane: 0 where it stays dark; `random` says how bright it is and when it comes on. */
export const paneLight = (lit, random) =>
  lit ? glowOf(0.66 + Math.floor(random() * 4) * 0.1, Math.floor(random() * WINDOW_TURNS)) : 0;

/** What the glass of a window shows of the sky, over most of it and where it is brightest. */
const SKY = { dim: '#7394a3', bright: '#b3cad2' };

/** By day there is more of the sky in the glass higher up; at night the light is brightest low down. */
const paneShades = glow => [
  [0.5, glow],
  [1, glow && glow - 0.3],
];

/** The width of a frame, and of the bars between the lights of a window. */
const BORDER = 0.075;

/** Slats of a blind let down from the top of an opening `w` by `h` over `drop` of it, under the box they are drawn up into. */
function blind(faces, wall, w, h, drop) {
  patch(faces, wall, [-w / 2 + 0.01, h - 0.17, w / 2 - 0.01, h - 0.005], 0.028, METAL, [0.95], [0.6]);
  const count = Math.round(((h - 0.24) * drop) / 0.2);
  if (!count) return;
  const each = Math.min(0.2, ((h - 0.24) * drop) / count);
  for (let k = 0; k < count; k++) {
    const y = h - 0.17 - each * (k + 1);
    patch(faces, wall, [-w / 2 + 0.03, y, w / 2 - 0.03, y + each], LAID + 0.006, SLATS, [1.02], [0.7]);
  }
}

/** Curtains behind the glass of an opening `w` by `h`, in `color`, lit from behind at night by a pane that glows as `glow`; `own` (0 to 1) says how they hang. */
function curtains(faces, wall, w, h, color, glow, own) {
  const [x0, x1, y0, y1] = [-w / 2 + BORDER, w / 2 - BORDER, BORDER, h - BORDER];
  const wide = (x1 - x0) * (0.13 + own * 0.1);
  // At night the light comes through them, less of it than through the bare pane.
  const lit = glow && Math.floor(glow) + 0.1 + (glow % 1) * 0.35;
  const hang = (a, b, top) => patch(faces, wall, [a, y0, b, top], LAID * 0.5, color, [0.62, lit], [0.8, lit]);
  if (own < 0.82) hang(x0, x0 + wide, y1);
  if (own > 0.2) hang(x1 - wide, x1, y1);
  if (own < 0.2) hang(x0 + wide, x1, y0 + (y1 - y0) * 0.42);
}

/**
 * A window for addWalls, `w` by `h` with its middle `u` along the wall and its foot at `v`: a frame
 * with a pane in it, `deep` in the wall, cut into lights by upright bars at `bars` (parts of its width) and
 * a level one at `rail` (a part of its height), on a metal sill unless it comes down to the floor. `glow` is the
 * light of its pane (see paneLight). `shade` lets a blind of slats down over that part of it; null for no blind. `pane`
 * is the colour of the glass. `drapes` is that of the curtains drawn back to either side behind it, for
 * no curtains leave it out: some windows have only one, and some a low net across the foot of the pane.
 */
export function glazed(
  u,
  v,
  w,
  h,
  {
    glow = 0,
    frame,
    bars = [],
    rail = null,
    deep = 0.17,
    shade = null,
    sill = v > 0.7,
    jamb,
    pane = GLASS,
    drapes = null,
  },
) {
  const lay = (faces, wall) => {
    backing(faces, wall, w, h, BORDER, frame, pane, ...paneShades(glow));
    if (drapes && shade !== 1) curtains(faces, wall, w, h, drapes, glow, Math.abs(Math.sin(u * 12.9 + v * 7.3)));
    for (const part of bars) {
      const middle = -w / 2 + w * part;
      patch(faces, wall, [middle - 0.04, BORDER, middle + 0.04, h - BORDER], LAID, frame, [0.92], [0.72]);
    }
    if (rail) patch(faces, wall, [-w / 2 + BORDER, h * rail - 0.035, w / 2 - BORDER, h * rail + 0.035], LAID, frame);
    if (shade !== null) blind(faces, wall, w, h, shade);
    if (sill) {
      // A wedge: from the back of the opening out over the wall's face.
      const ring = side => [
        [...wall.at(side, 0.035, 0.005)],
        [...wall.at(side, 0.008, deep + 0.07)],
        [...wall.at(side, -0.04, deep + 0.07), 0.8],
      ];
      const [a, b] = [ring(-w / 2 - 0.03), ring(w / 2 + 0.03)];
      const [ax, , az] = wall.out;
      for (const [i, j, outward] of [
        [0, 1, [0, 1, 0]],
        [1, 2, wall.out],
        [2, 0, [-ax, -2, -az]],
      ])
        faces.face([a[i], a[j], b[j], b[i]], outward, METAL);
      faces.face(a, [-az, 0, ax], METAL).face(b, [az, 0, -ax], METAL);
    }
  };
  return { u, v, w, h, deep, jamb, lay };
}

/**
 * A front door for addWalls: a recess `deep` in the wall, its sides in `jamb`, with a leaf in `color`
 * `leaf` wide on one `side` (-1 left, 1 right) and a pane down the other, lit by `glow`; a bar for a handle
 * and a mat of light along the top of it.
 */
export function entrance(u, v, w, h, { color, frame, glow = 0, leaf = 1.05, side = 1, deep = 0.7, jamb }) {
  const lay = (faces, wall) => {
    backing(faces, wall, w, h, BORDER, frame, GLASS, ...paneShades(glow), 0.03);
    const [a, b] = side > 0 ? [w / 2 - BORDER - leaf, w / 2 - BORDER] : [-w / 2 + BORDER, -w / 2 + BORDER + leaf];
    patch(faces, wall, [a, 0.03, b, h - BORDER], LAID, color, [1], [0.72]);
    // Grooves across the leaf, and the long handle by its free edge.
    for (const part of [0.3, 0.55, 0.8])
      patch(faces, wall, [a + 0.06, h * part, b - 0.06, h * part + 0.03], LAID + 0.007, toned(color, 0.62));
    const free = side > 0 ? a + 0.12 : b - 0.12;
    patch(faces, wall, [free - 0.025, h * 0.3, free + 0.025, h * 0.68], LAID + 0.014, '#c8cbcc');
  };
  return { u, v, w, h, deep, jamb, lay };
}

/** A sectional garage door for addWalls: `rows` panels one over another, each catching a little less light towards its top. */
export function garageDoor(u, v, w, h, { color = '#8f959a', frame, rows = 4, deep = 0.2 }) {
  const lay = (faces, wall) => {
    backing(faces, wall, w, h, 0.05, frame, toned(color, 0.55), [1], [1], 0.02);
    const [low, high] = [0.04, h - 0.07];
    const each = (high - low) / rows;
    for (let k = 0; k < rows; k++)
      patch(
        faces,
        wall,
        [-w / 2 + 0.06, low + each * k, w / 2 - 0.06, low + each * (k + 1) - 0.035],
        LAID,
        color,
        [1.02],
        [k + 1 === rows ? 0.66 : 0.84],
      );
  };
  return { u, v, w, h, deep, lay };
}

/**
 * A shape with one outline all along it: `outline` is [across, y] corners in order round it, `colors` the
 * colour of the side from each to the next (or one for all of them) and `shades` the shade of the corners, from `from` to `to` along
 * X or Z (`along`), about (x, z).
 */
export function addLength(faces, outline, colors, from, to, { along = 'z', x = 0, z = 0, shades = [], ends } = {}) {
  const at = ([a, y], l) => (along === 'z' ? [x + a, y, z + l] : [x + l, y, z + a]);
  const count = outline.length;
  let area = 0;
  outline.forEach(([a, y], i) => {
    const [b, w] = outline[(i + 1) % count];
    area += a * w - b * y;
  });
  const turn = Math.sign(area);
  const own = i => (Array.isArray(colors) ? colors[i] : colors);
  outline.forEach((p, i) => {
    const j = (i + 1) % count;
    const q = outline[j];
    const [da, dy] = [(q[1] - p[1]) * turn, (p[0] - q[0]) * turn];
    const [s, e] = [shades[i]?.[0] ?? 1, shades[i]?.[1] ?? shades[i]?.[0] ?? 1];
    faces.face(
      [
        [...at(p, from), s],
        [...at(p, to), s],
        [...at(q, to), e],
        [...at(q, from), e],
      ],
      along === 'z' ? [da, dy, 0] : [0, dy, da],
      own(i),
    );
  });
  for (const [l, way] of [
    [from, -1],
    [to, 1],
  ])
    fill(faces, outline, [], (a, y) => at([a, y], l), along === 'z' ? [0, 0, way] : [way, 0, 0], ends ?? own(0));
}

/**
 * A shape run round the four sides of a box `width` by `depth` about (x, z) with its corners mitred: `outline` is
 * [out, y] corners in order round it, `out` being how far out of the box, and `colors` as in addLength.
 */
export function addRound(faces, outline, colors, { x = 0, z = 0, width, depth, shades = [] }) {
  const ring = ([out, y]) => {
    const [w, d] = [width / 2 + out, depth / 2 + out];
    return [
      [x - w, y, z + d],
      [x + w, y, z + d],
      [x + w, y, z - d],
      [x - w, y, z - d],
    ];
  };
  const ways = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];
  let area = 0;
  outline.forEach(([a, y], i) => {
    const [b, w] = outline[(i + 1) % outline.length];
    area += a * w - b * y;
  });
  const turn = Math.sign(area);
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    const [out, up] = [(q[1] - p[1]) * turn, (p[0] - q[0]) * turn];
    const [one, two] = [ring(p), ring(q)];
    const [s, e] = [shades[i]?.[0] ?? 1, shades[i]?.[1] ?? shades[i]?.[0] ?? 1];
    ways.forEach(([ox, oz], k) => {
      const j = (k + 1) % 4;
      faces.face(
        [
          [...one[k], s],
          [...one[j], s],
          [...two[j], e],
          [...two[k], e],
        ],
        [ox * out, up, oz * out],
        Array.isArray(colors) ? colors[i] : colors,
      );
    });
  });
}

/** The parapet of a flat roof on walls `width` by `depth` that end at `y`, `high`, in the walls' `color`, under a metal capping. */
export function addParapet(faces, { x, z, width, depth, y, high = 0.3, color, cap = METAL }) {
  const top = y + high;
  addRound(
    faces,
    [
      [0, y],
      [0, top],
      [0.05, top - 0.03],
      [0.05, top + 0.06],
      [-0.28, top + 0.03],
      [-0.28, y],
    ],
    [color, cap, cap, cap, color, color],
    { x, z, width, depth, shades: [[1, 0.9], [0.6], [1], [1], [0.75, 0.6]] },
  );
}

/** The plinth round walls `width` by `depth`: a band of dark plaster from the ground up to `high`, standing a little out of them. */
export function addPlinth(faces, { x, z, width, depth, high = 0.3, out = 0.03, color = '#77756f' }) {
  const [w, d] = [width / 2 + out, depth / 2 + out];
  faces.box([x - w, -0.12, z - d], [x + w, high, z + d], color, { shade: y => (y < 0 ? 0.72 : 1), open: ['bottom'] });
}

/** How far each course of tiles stands off the one it laps over. */
const LAP = 0.05;

/** The outline of one slope laid in courses, from its foot at (`far`, `low`) up to (0, `high`), as [across, y] corners, the sides coloured by `tones`. */
function coursed(far, low, high, courses, tones, side) {
  const [points, colors, shades] = [[], [], []];
  const slope = Math.atan2(high - low, far);
  const [ox, oy] = [Math.sin(slope) * LAP, Math.cos(slope) * LAP];
  for (let k = 0; k < courses; k++) {
    const [s, e] = [k / courses, (k + 1) / courses];
    const color = tones[(k * 2 + (side > 0 ? 1 : 0) + (k % 3)) % tones.length];
    // Out over the course below, and up to where the next one laps over it.
    points.push([far * (1 - s) + ox, low + (high - low) * s + oy], [far * (1 - e), low + (high - low) * e]);
    colors.push(color, color);
    shades.push([1.05, 0.84], [0.5, 0.75]);
  }
  return { points, colors, shades };
}

/**
 * A gable roof laid in courses of tiles over a box `width` by `depth` round (x, z) whose walls end at `eave`, its
 * ridge along X or Z at `ridge`: boards up the gables, a gutter along each eave, a capping along the ridge
 * and a few tiles of another tone. Returns `on(side, up, along, out)`: a point on a slope (`side` -1 or 1), `up` it from 0 at
 * the walls to 1 at the ridge, for whatever stands on it.
 */
export function addTiledRoof(
  faces,
  { x = 0, z = 0, width, depth, eave, ridge, along = 'x', over = 0.45, ends = 0.35, courses = 10, color, trim, random },
) {
  const [half, long] = along === 'x' ? [depth / 2, width / 2 + ends] : [width / 2, depth / 2 + ends];
  const thick = 0.14;
  const pitch = (ridge - eave) / half;
  const [far, low] = [half + over, eave - pitch * over];
  const lift = thick / Math.cos(Math.atan(pitch));
  const tones = [color, toned(color, 1.1), toned(color, 0.93), toned(color, 1.04)];
  const [right, left] = [1, -1].map(side => coursed(far, low + lift, ridge + lift, courses, tones, side));
  const under = '#b9b2a2';
  const options = { along, x, z };
  // The outline: under the right slope from the ridge out, up its tiles, down the left ones and back in.
  const mirrored = left.points.map(([a, y]) => [-a, y]).reverse();
  const outline = [[0, ridge], [far, low], ...right.points, ...mirrored.slice(1), [-far, low]];
  const back = {
    colors: left.colors.slice(0, -1).reverse(),
    shades: left.shades
      .slice(0, -1)
      .reverse()
      .map(([s, e]) => [e, s]),
  };
  const colors = [under, tones[2], ...right.colors.slice(0, -1), ...back.colors, tones[2], under];
  const shades = [[0.55, 0.7], [0.7], ...right.shades.slice(0, -1), ...back.shades, [0.7], [0.7, 0.55]];
  addLength(faces, outline, colors, -long, long, { ...options, shades, ends: under });
  // The boards up the gables, over the ends of the tiles.
  const [deepest, tallest] = [0.05, lift + LAP * 1.6];
  const board = [
    [0, ridge - deepest],
    [far + 0.02, low - deepest],
    [far + 0.02, low + tallest],
    [0, ridge + tallest],
    [-far - 0.02, low + tallest],
    [-far - 0.02, low - deepest],
  ];
  for (const end of [-1, 1]) {
    const [a, b] = [end * (long - 0.02), end * (long + 0.05)];
    addLength(faces, board, trim, Math.min(a, b), Math.max(a, b), options);
  }
  // The ridge's capping, lying on both slopes.
  const reach = 0.24;
  const top = ridge + tallest;
  const cap = [
    [0, top - 0.04],
    [reach, top - 0.04 - pitch * reach],
    [reach * 0.9, top + 0.05 - pitch * reach],
    [0, top + 0.07],
    [-reach * 0.9, top + 0.05 - pitch * reach],
    [-reach, top - 0.04 - pitch * reach],
  ];
  addLength(faces, cap, toned(color, 0.82), -long - 0.07, long + 0.07, options);
  for (const side of [-1, 1]) {
    const gutter = [
      [far - 0.01, low + 0.12],
      [far + 0.02, low - 0.01],
      [far + 0.11, low - 0.01],
      [far + 0.15, low + 0.12],
    ].map(([a, y]) => [a * side, y]);
    addLength(faces, gutter, [METAL, METAL, METAL, toned(METAL, 0.5)], -long, long, options);
  }
  const slope = Math.atan(pitch);
  const on = (side, up, l, out = 0) => {
    const a = half * (1 - up);
    const across = side * (a + Math.sin(slope) * out);
    const y = eave + pitch * half * up + lift + Math.cos(slope) * out;
    return along === 'x' ? [x + l, y, z + across] : [x + across, y, z + l];
  };
  const outward = side => (along === 'x' ? [0, 1 / pitch, side] : [side, 1 / pitch, 0]);
  // Here and there a run of tiles from another batch.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const course = 1 + Math.floor(random() * (courses - 2));
      const start = (random() * 2 - 1) * (long - 2);
      const span = 0.9 + random() * 1.1;
      const s = i => ((course + i) / courses) * (1 + over / half) - over / half;
      const [from, to] = [s(0), s(0.86)];
      faces.face(
        [
          on(side, from, start, LAP + 0.014),
          on(side, from, start + span, LAP + 0.014),
          on(side, to, start + span, LAP * 0.14 + 0.014),
          on(side, to, start, LAP * 0.14 + 0.014),
        ],
        outward(side),
        toned(color, k % 2 ? 1.2 : 0.86),
      );
    }
  }
  return { on, outward, far, low, half };
}

/** A window in the slope of a roof `on` it (see addTiledRoof), `wide` along it and from `up0` to `up1` up it: a shallow box with its pane on top. */
export function addRoofWindow(faces, { on, outward }, side, along, up0, up1, wide, glow, frame) {
  const ring = (out, by) => [
    on(side, up0 + by * 0.06, along - wide / 2 + by * 0.09, out),
    on(side, up0 + by * 0.06, along + wide / 2 - by * 0.09, out),
    on(side, up1 - by * 0.06, along + wide / 2 - by * 0.09, out),
    on(side, up1 - by * 0.06, along - wide / 2 + by * 0.09, out),
  ];
  const [foot, head] = [ring(-0.02, 0), ring(0.12, 0)];
  const middle = foot[0].map((v, k) => (v + foot[2][k]) / 2);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const away = foot[i].map((v, k) => (v + foot[j][k]) / 2 - middle[k]);
    faces.face([foot[i], foot[j], head[j], head[i]], away, frame);
  }
  faces.face(head, outward(side), frame);
  faces.face(
    foot,
    outward(side).map(v => -v),
    frame,
  );
  const [low, high] = paneShades(glow);
  faces.face(
    ring(0.134, 1).map((p, i) => [...p, ...(i < 2 ? low : high)]),
    outward(side),
    GLASS,
  );
}

/**
 * A hipped roof laid in courses over a box `width` by `depth` round (x, z), its ridge along the longer side: from `over` past the
 * walls that end at `eave` up by `pitch` for each metre in, with capped hips and a gutter all round.
 */
export function addHippedRoof(
  faces,
  { x, z, width, depth, eave, pitch = 0.45, over = 0.55, courses = 8, color, soffit = '#e4e0d4' },
) {
  const [w, d] = [width / 2 + over, depth / 2 + over];
  const run = Math.min(w, d);
  const thick = 0.16;
  const tones = [color, toned(color, 1.1), toned(color, 0.93), toned(color, 1.04)];
  const ring = (inward, y) => [
    [x - w + inward, y, z + d - inward],
    [x + w - inward, y, z + d - inward],
    [x + w - inward, y, z - d + inward],
    [x - w + inward, y, z - d + inward],
  ];
  const ways = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];
  const side = (one, two, k, up, color_, [s, e]) => {
    const j = (k + 1) % 4;
    const corners = [
      [...one[k], s],
      [...one[j], s],
      [...two[j], e],
      [...two[k], e],
    ];
    // At the top the two short slopes come to a point.
    const thin = Math.hypot(two[k][0] - two[j][0], two[k][2] - two[j][2]) < 1e-6;
    faces.face(thin ? corners.slice(0, 3) : corners, [ways[k][0], up, ways[k][1]], color_);
  };
  const y = i => eave + thick + (run * pitch * i) / courses;
  let last = ring(0, eave);
  for (let i = 0; i < courses; i++) {
    const [foot, head] = [ring((run * i) / courses, y(i) + LAP), ring((run * (i + 1)) / courses, y(i + 1))];
    for (let k = 0; k < 4; k++) {
      const tone = tones[(i * 2 + k + (i % 3)) % tones.length];
      side(last, foot, k, 0, tone, [0.55, 0.78]);
      side(foot, head, k, 1 / pitch, tone, [1.05, 0.84]);
    }
    last = head;
  }
  faces.face(ring(0, eave), [0, -1, 0], soffit);
  // The hips and the ridge, capped with round tiles: a three-sided bar along each.
  const top = y(courses) + 0.02;
  const [a, b] =
    w > d
      ? [
          [x - w + run, z],
          [x + w - run, z],
        ]
      : [
          [x, z - d + run],
          [x, z + d - run],
        ];
  const bar = (p, q) => {
    const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
    const l = Math.hypot(dx, dz) || 1;
    const [nx, nz] = [(-dz / l) * 0.17, (dx / l) * 0.17];
    const three = ([px, py, pz]) => [
      [px + nx, py - 0.05, pz + nz],
      [px, py + 0.12, pz],
      [px - nx, py - 0.05, pz - nz],
    ];
    const [s, e] = [three(p), three(q)];
    const cap = toned(color, 0.84);
    faces.face([s[0], s[1], e[1], e[0]], [nx, 0.17, nz], cap);
    faces.face([s[1], s[2], e[2], e[1]], [-nx, 0.17, -nz], cap);
    faces.face([s[2], s[0], e[0], e[2]], [0, -1, 0], cap);
    faces.face(s, [-dx, -(q[1] - p[1]), -dz], cap).face(e, [dx, q[1] - p[1], dz], cap);
  };
  const low = y(0) + LAP;
  for (const [cx, cz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const end = w > d ? (cx < 0 ? a : b) : cz < 0 ? a : b;
    bar([x + cx * w, low, z + cz * d], [end[0], top, end[1]]);
  }
  bar([a[0], top, a[1]], [b[0], top, b[1]]);
  addRound(
    faces,
    [
      [0.01, eave + 0.02],
      [0.12, eave + 0.02],
      [0.15, eave + 0.14],
      [-0.01, eave + 0.14],
    ],
    [METAL, METAL, toned(METAL, 0.5), METAL],
    { x, z, width: w * 2, depth: d * 2 },
  );
}

/** A flat slab from (x0, y, z0) to (x1, y + thick, z1) with a metal edge standing a little out round it: a canopy, a carport's roof. */
export function addCanopy(faces, [x0, z0], [x1, z1], y, { thick = 0.2, color = '#4a4f55', under = '#b98b5c' }) {
  faces.box([x0, y, z0], [x1, y + thick, z1], color, { open: ['bottom'] });
  faces.face(
    [
      [x0, y, z0, 0.62],
      [x1, y, z0, 0.62],
      [x1, y, z1, 0.8],
      [x0, y, z1, 0.8],
    ],
    [0, -1, 0],
    under,
  );
}

/** Upright boards over a wall from (u0, v0) to (u1, v1), standing `out` from it, of the tones of `color` in turn. `wall` is a wall of `box`. */
export function addBoarding(faces, wall, box, [u0, v0, u1, v1], color, { out = 0.05, wide = 0.33 } = {}) {
  const on = wallOf(wall, box);
  const count = Math.max(2, Math.round((u1 - u0) / wide));
  const tones = [color, toned(color, 0.76), toned(color, 1.06)];
  const [ax, , az] = on.out;
  const each = (u1 - u0) / count;
  const [low, high] = [[], []];
  for (let k = 0; k <= count; k++) {
    low.push(on.at(u0 + each * k, v0, out));
    high.push(on.at(u0 + each * k, v1, out));
    if (k) faces.face([low[k - 1], low[k], high[k], high[k - 1]], on.out, tones[(k * 2 + (k % 3)) % 3]);
  }
  const back = (u, v) => on.at(u, v, -0.02);
  const four = [back(u0, v0), back(u1, v0), back(u1, v1), back(u0, v1)];
  faces.face([...low, four[1], four[0]], [0, -1, 0], tones[1]);
  faces.face([...high, four[2], four[3]], [0, 1, 0], tones[1]);
  faces.face([low[0], high[0], four[3], four[0]], [-az, 0, ax], tones[1]);
  faces.face([low[count], high[count], four[2], four[1]], [az, 0, -ax], tones[1]);
  faces.face(four, [-ax, 0, -az], tones[1]);
}

/**
 * A balcony on a wall of `box`: a slab `wide` by `deep` with its top at `v`, `u` along the wall, and round its three
 * open sides a rail over `slats` boards, or over sheets of milky glass where there are none.
 */
export function addBalcony(
  faces,
  wall,
  box,
  u,
  v,
  { wide = 3.2, deep = 1.5, color, slats = 4, slab = '#d3d0c7', post = '#4a4f55' },
) {
  const on = wallOf(wall, box);
  const w = wide / 2;
  /** A block on the wall between two corners (u, v, d), closed. */
  const block = ([a0, b0, d0], [a1, b1, d1], tone, under = 1) => {
    const ring = d => [on.at(u + a0, b0, d), on.at(u + a1, b0, d), on.at(u + a1, b1, d), on.at(u + a0, b1, d)];
    const [back, front] = [ring(d0), ring(d1)];
    const [ax, , az] = on.out;
    faces.face(front, on.out, tone).face(back, [-ax, 0, -az], tone);
    const outs = [
      [0, -1, 0],
      [az, 0, -ax],
      [0, 1, 0],
      [-az, 0, ax],
    ];
    outs.forEach((outward, i) => {
      const j = (i + 1) % 4;
      const shade = i === 0 ? under : 1;
      faces.face(
        [
          [...back[i], shade],
          [...back[j], shade],
          [...front[j], shade],
          [...front[i], shade],
        ],
        outward,
        tone,
      );
    });
  };
  block([-w, v - 0.2, -0.03], [w, v, deep], slab, 0.62);
  const rail = v + 1.05;
  // The sheets, or the boards one over another, in front of the slab's edge and along its ends.
  const rows = slats || 1;
  const each = 0.98 / rows;
  for (let k = 0; k < rows; k++) {
    const [b0, b1] = [v - 0.02 + each * k + (slats ? 0.05 : 0.04), v - 0.02 + each * (k + 1) - 0.01];
    block([-w - 0.03, b0, deep], [w + 0.03, b1, deep + 0.045], color);
    for (const side of [-1, 1])
      block(
        [Math.min(side * w, side * (w + 0.045)), b0, 0],
        [Math.max(side * w, side * (w + 0.045)), b1, deep - 0.01],
        color,
      );
  }
  block([-w - 0.06, rail - 0.05, deep - 0.03], [w + 0.06, rail, deep + 0.07], post);
  for (const side of [-1, 1]) {
    const [a, b] = [side * (w - 0.05), side * (w + 0.06)];
    block([Math.min(a, b), rail - 0.05, -0.02], [Math.max(a, b), rail, deep - 0.035], post);
    // The post at the corner, inside the boards, which carries both.
    const [c, e] = [side * (w - 0.07), side * (w - 0.005)];
    block([Math.min(c, e), v - 0.01, deep - 0.075], [Math.max(c, e), rail - 0.055, deep - 0.005], post);
  }
}

/** A stack up through a roof from `low` to `top` at (x, z): plastered, under a slab of a cap on a dark flue. */
export function addStack(faces, x, z, low, top, color, size = 0.62) {
  const s = size / 2;
  faces.box([x - s, low, z - s], [x + s, top, z + s], color);
  faces.box([x - s + 0.1, top, z - s + 0.1], [x + s - 0.1, top + 0.12, z + s - 0.1], '#33302d');
  faces.box([x - s - 0.07, top + 0.12, z - s - 0.07], [x + s + 0.07, top + 0.19, z + s + 0.07], METAL);
}

/** A rainwater pipe down a wall of `box`, `u` along it, from `top` to the ground. */
export function addPipe(faces, wall, box, u, top, color = METAL) {
  const on = wallOf(wall, box);
  const [a, b] = [on.at(u - 0.045, 0, 0.02), on.at(u + 0.045, 0, 0.11)];
  faces.box(
    [Math.min(a[0], b[0]), 0.02, Math.min(a[2], b[2])],
    [Math.max(a[0], b[0]), top, Math.max(a[2], b[2])],
    color,
  );
}

/** A field of another colour on a wall of `box`, from (u0, v0) to (u1, v1): plaster in a second tone, a shade proud of the first. */
export function addField(faces, wall, box, [u0, v0, u1, v1], color) {
  patch(faces, wallOf(wall, box), [u0, v0, u1, v1], 0.012, color, [0.96], [1]);
}

/** A bench on two steel legs at (x, z): three slats for a seat and two for a back, facing along X (`ox`) or Z (`oz`). `level` is the ground there. */
export function addSeat(faces, x, z, ox, oz = 0, level = 0) {
  const block = (a0, a1, y0, y1, d0, d1, color) => {
    // `a` runs along the bench and `d` out of its front.
    const xs = ox ? [x + ox * d0, x + ox * d1] : [x + a0, x + a1];
    const zs = ox ? [z + a0, z + a1] : [z + oz * d0, z + oz * d1];
    faces.box([Math.min(...xs), level + y0, Math.min(...zs)], [Math.max(...xs), level + y1, Math.max(...zs)], color);
  };
  for (const side of [-0.65, 0.65]) {
    block(side - 0.03, side + 0.03, 0, 0.42, -0.2, 0.2, '#4a4f55');
    block(side - 0.03, side + 0.03, 0.42, 0.88, -0.24, -0.19, '#4a4f55');
  }
  for (const d of [-0.18, -0.03, 0.12]) block(-0.9, 0.9, 0.42, 0.47, d, d + 0.12, '#b98b5c');
  for (const y of [0.58, 0.75]) block(-0.9, 0.9, y, y + 0.12, -0.19, -0.15, '#b98b5c');
}

/**
 * Walls going up, of blocks, `thick` with nothing between them: round a box { x, z, width, depth }, from `y` up to `y + high`.
 * `openings` are gaps in each wall as in addWalls, but only { u, v, w, h }: one that reaches past the top is open
 * upwards. Unless `level`, the corners are ahead of the walls between them by a course or two, as they are laid
 * first. Over each opening lies a lintel in `beam`, and a joint of mortar is drawn every half metre,
 * but for those that nothing breaks the whole length of a long wall.
 */
export function addBlockwork(faces, box, { y, high, openings = {}, color, joint, beam, thick = 0.3, level = false }) {
  const top = y + high;
  const inner = { ...box, width: box.width - thick * 2, depth: box.depth - thick * 2 };
  for (const name of WALLS) {
    const [out, back] = [wallOf(name, box), wallOf(name, inner)];
    const { half } = out;
    const own = openings[name] ?? [];
    const gaps = own.filter(o => o.v + o.h > top - 0.55);
    const holes = own.filter(o => !gaps.includes(o));
    // The top as steps: [from, to, height] along the wall, from left to right.
    const course = high > 1 && !level ? 0.25 : 0;
    let steps = [
      [-half, -half + 1.1, top],
      [-half + 1.1, -half + 2.1, top - course],
      [-half + 2.1, half - 2.1, top - course * 2],
      [half - 2.1, half - 1.1, top - course],
      [half - 1.1, half, top],
    ];
    if (!course) steps = [[-half, half, top]];
    for (const { u, v, w } of gaps) {
      const [a, b] = [u - w / 2, u + w / 2];
      steps = steps.flatMap(([from, to, h]) => {
        if (to <= a || from >= b) return [[from, to, h]];
        return [
          [from, Math.max(from, a), h],
          [Math.max(from, a), Math.min(to, b), Math.min(h, v)],
          [Math.min(to, b), to, h],
        ].filter(([p, q]) => q - p > 1e-6);
      });
    }
    // Two steps of one height are one.
    steps = steps.reduce((all, step) => {
      const last = all.at(-1);
      if (last && last[2] === step[2]) last[1] = step[1];
      else all.push([...step]);
      return all;
    }, []);
    const profile = steps.flatMap(([a, b, h]) => [
      [a, h],
      [b, h],
    ]);
    const cut = holes.map(({ u, v, w, h }) => [
      [u - w / 2, v],
      [u + w / 2, v],
      [u + w / 2, v + h],
      [u - w / 2, v + h],
    ]);
    const narrow = back.half;
    const within = u => Math.max(-narrow, Math.min(narrow, u));
    const shade = v => Math.min(1.04, 0.78 + (v - y) * 0.13);
    const outside = (u, v) => [...out.at(u, v), shade(v)];
    const inside = (u, v) => [...back.at(within(u), v), shade(v) * 0.8];
    const outline = [[-half, y], [half, y], ...[...profile].reverse()];
    fill(faces, outline, cut, outside, out.out, color);
    fill(
      faces,
      outline,
      cut,
      inside,
      out.out.map(value => -value),
      color,
    );
    const [ax, , az] = out.out;
    const rim = ([a, b], outward) =>
      faces.face([outside(...a), outside(...b), inside(...b), inside(...a)], outward, toned(color, 0.9));
    rim(
      [
        [-half, y],
        [half, y],
      ],
      [0, -1, 0],
    );
    profile.slice(1).forEach((b, i) => {
      const a = profile[i];
      const side = Math.sign(a[1] - b[1]);
      rim([a, b], side ? [az * side, 0, -ax * side] : [0, 1, 0]);
    });
    for (const [p, q, r, s] of cut)
      [
        [p, q, [0, 1, 0]],
        [q, r, [-az, 0, ax]],
        [r, s, [0, -1, 0]],
        [s, p, [az, 0, -ax]],
      ].forEach(([a, b, outward]) => rim([a, b], outward));
    // The lintels, and the joints between the courses where nothing is in their way.
    for (const { u, v, w, h } of holes)
      patch(faces, out, [u - w / 2 - 0.2, v + h, u + w / 2 + 0.2, v + h + 0.24], 0.014, beam);
    for (let v = y + 0.5; v < top - 0.1; v += 0.5) {
      const spans = steps.filter(([, , h]) => h > v + 0.05).map(([a, b]) => [a, b]);
      let runs = spans.reduce((all, [a, b]) => {
        if (all.length && Math.abs(all.at(-1)[1] - a) < 1e-6) all.at(-1)[1] = b;
        else all.push([a, b]);
        return all;
      }, []);
      for (const o of holes)
        if (v > o.v - 0.03 && v < o.v + o.h + 0.27)
          runs = runs.flatMap(([a, b]) => {
            const [from, to] = [o.u - o.w / 2 - 0.2, o.u + o.w / 2 + 0.2];
            return to <= a || from >= b
              ? [[a, b]]
              : [
                  [a, from],
                  [to, b],
                ].filter(([p, q]) => q - p > 0.05);
          });
      for (const [a, b] of runs.filter(([p, q]) => q - p < 14))
        patch(faces, out, [a + 0.01, v - 0.02, b - 0.01, v + 0.02], 0.012, joint);
    }
  }
}
