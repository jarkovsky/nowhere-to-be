// What the buildings are made from. A building with a gable roof is put together from one set of
// numbers so that its walls, gables and roof meet, with an obstacle that covers its walls: a house,
// a barn, a chapel. And what finishes any building: shade under the eaves and at the ground, boards
// along the edges of the roof, a footing that goes into the ground in the ground's own colour,
// windows whose panes light up at night, doors with a step, chimneys with a cap.
//
// The shade is worked out by rule and kept in the colours of the corners: darker towards the
// ground, under the eaves and up under the slopes of a gable, a roof a little lighter at its ridge.
// It costs a few triangles for the corners the rules need and nothing to draw.
import * as THREE from 'three';
import { colorAsGround } from '../groundcolor.js';
import { terrainHeight } from '../terrain.js';
import { glowOf, WINDOW_TURNS } from '../windowlight.js';

export const STONE = '#9a978a';
export const CREAM = '#f1eadb';
export const GLASS = '#4f6d7a';
export const TIMBER = '#6a5340';

/** How dark a wall is where it meets the ground, and right up under the eaves. */
const AT_GROUND = 0.76;
const UNDER_EAVE = 0.6;
/** How far up a wall the dark of the ground reaches, and how far out from under a roof its shade. */
const GROUND_REACH = 0.75;
const EAVE_REACH = 0.6;

const tone = new THREE.Color();
const edgeA = new THREE.Vector3();
const edgeB = new THREE.Vector3();

/**
 * Flat faces gathered into one geometry, each corner with a colour, a shade (1 in the open) and a
 * glow (see windowlight.js) of its own. A corner is [x, y, z], or [x, y, z, shade], or
 * [x, y, z, shade, glow], or with a colour of its own after those, where a face runs from one
 * colour into another.
 */
export class Faces {
  constructor() {
    this.positions = [];
    this.colors = [];
    this.shades = [];
    this.glows = [];
  }

  /** A face with its corners in order round it, turned to face `outward`, in `color` (white unless given). */
  face(corners, outward, color = '#ffffff') {
    const [a, b, c] = corners;
    edgeA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    edgeB.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const normal = edgeA.cross(edgeB);
    const turned = normal.x * outward[0] + normal.y * outward[1] + normal.z * outward[2] < 0;
    const ordered = turned ? [...corners].reverse() : corners;
    for (let k = 1; k + 1 < ordered.length; k++) {
      for (const [x, y, z, shade = 1, glow = 0, own = color] of [ordered[0], ordered[k], ordered[k + 1]]) {
        tone.set(own);
        this.positions.push(x, y, z);
        this.colors.push(tone.r, tone.g, tone.b);
        this.shades.push(shade);
        this.glows.push(glow);
      }
    }
    return this;
  }

  /**
   * A closed box from (x0, y0, z0) to (x1, y1, z1), `shade(y)` giving the shade of its corners at
   * each height if they differ, and `glow` its light at night if it is a lamp. `open` lists the
   * faces left out ('back' is the one at z0, 'bottom' at y0).
   */
  box([x0, y0, z0], [x1, y1, z1], color, { shade = () => 1, open = [], glow = 0 } = {}) {
    const [low, high] = [shade(y0), shade(y1)];
    const at = (x, y, z) => [x, y, z, y === y0 ? low : high, glow];
    const sides = {
      front: [
        [at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)],
        [0, 0, 1],
      ],
      back: [
        [at(x0, y0, z0), at(x1, y0, z0), at(x1, y1, z0), at(x0, y1, z0)],
        [0, 0, -1],
      ],
      right: [
        [at(x1, y0, z0), at(x1, y0, z1), at(x1, y1, z1), at(x1, y1, z0)],
        [1, 0, 0],
      ],
      left: [
        [at(x0, y0, z0), at(x0, y0, z1), at(x0, y1, z1), at(x0, y1, z0)],
        [-1, 0, 0],
      ],
      top: [
        [at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)],
        [0, 1, 0],
      ],
      bottom: [
        [at(x0, y0, z0), at(x1, y0, z0), at(x1, y0, z1), at(x0, y0, z1)],
        [0, -1, 0],
      ],
    };
    for (const [name, [corners, outward]] of Object.entries(sides)) {
      if (!open.includes(name)) this.face(corners, outward, color);
    }
    return this;
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('shade', new THREE.Float32BufferAttribute(this.shades, 1));
    if (this.glows.some(Boolean)) geometry.setAttribute('glow', new THREE.Float32BufferAttribute(this.glows, 1));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/**
 * Gives `geometry` a shade for each corner from its height: `stops` are [height, shade] pairs
 * from the bottom up, and the shade between two of them runs evenly from one to the other. A
 * shape only shows as many steps as it has rows of corners: a box has two.
 */
export function shadeByHeight(geometry, stops) {
  const { position } = geometry.attributes;
  const shades = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    let shade = y <= stops[0][0] ? stops[0][1] : stops.at(-1)[1];
    for (let k = 0; k + 1 < stops.length; k++) {
      const [y0, s0] = stops[k];
      const [y1, s1] = stops[k + 1];
      if (y >= y0 && y <= y1) shade = s0 + ((s1 - s0) * (y - y0)) / (y1 - y0 || 1);
    }
    shades[i] = shade;
  }
  geometry.setAttribute('shade', new THREE.BufferAttribute(shades, 1));
  return geometry;
}

/** The heights a wall from `base` to `top` has corners at, each with its shade: dark at the ground if `ground`, and under the eaves if `eaves`. */
function wallRows(base, top, { eaves = true, ground = true, under = EAVE_REACH } = {}) {
  const height = top - base;
  const rows = ground
    ? [
        [base, AT_GROUND],
        [base + Math.min(GROUND_REACH, height * 0.3), 1],
      ]
    : [[base, 1]];
  if (eaves) rows.push([top - Math.min(under, height * 0.4), 1], [top, UNDER_EAVE]);
  else rows.push([top, 1]);
  return rows;
}

/** Gives every corner of a geometry the light of a pane lit at night: `bright` from 0 to 1, coming on in `turn`. */
export function litAtNight(geometry, bright, turn = 0) {
  const glow = new Float32Array(geometry.attributes.position.count).fill(glowOf(bright, turn));
  geometry.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  return geometry;
}

/**
 * The shade of a wall from `base` to `top` at the height `y`, for what is laid on it (a band, a
 * board) to be shaded as the wall behind it is. The options are those of blockGeometry.
 */
export function wallShadeAt(base, top, y, options) {
  const rows = wallRows(base, top, options);
  for (let k = 0; k + 1 < rows.length; k++) {
    const [[y0, s0], [y1, s1]] = [rows[k], rows[k + 1]];
    if (y <= y1) return s0 + ((s1 - s0) * Math.max(0, y - y0)) / (y1 - y0 || 1);
  }
  return rows.at(-1)[1];
}

/**
 * A block with upright walls `width` by `depth` standing from `base` to `top`, closed above and
 * below, its walls shaded: darker towards the ground unless `ground` is false, and under the eaves
 * of a roof that hangs out over it unless `eaves` is false. For a building with a flat roof or a
 * lid, a storey, a tower, a wall.
 */
export function blockGeometry(width, depth, base, top, options) {
  const [w, d] = [width / 2, depth / 2];
  const ring = [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ];
  return drumOf(ring, ring, base, top, options);
}

/**
 * A round tower or a tank standing from `base` to `top`, `sides` flat sides round it, `bottom`
 * its radius at the foot and `radius` at the top, closed above and below and shaded as
 * blockGeometry is. A flat side faces +Z if `flat`, a corner otherwise.
 */
export function drumGeometry(radius, bottom, base, top, sides = 8, { flat = true, ...options } = {}) {
  const round = r =>
    Array.from({ length: sides }, (_, k) => {
      const a = ((k + (flat ? 0.5 : 0)) / sides) * Math.PI * 2;
      return [Math.sin(a) * r, Math.cos(a) * r];
    });
  return drumOf(round(bottom), round(radius), base, top, options);
}

/** Walls from the ring of [x, z] corners `foot` at `base` up to the ring `head` at `top`, with a floor and a lid. */
function drumOf(foot, head, base, top, options) {
  const rows = wallRows(base, top, options);
  const faces = new Faces();
  const ringAt = y => {
    const t = (y - base) / (top - base);
    return foot.map(([x, z], i) => [x + (head[i][0] - x) * t, z + (head[i][1] - z) * t]);
  };
  for (let k = 0; k + 1 < rows.length; k++) {
    const [[y0, s0], [y1, s1]] = [rows[k], rows[k + 1]];
    const [low, high] = [ringAt(y0), ringAt(y1)];
    low.forEach(([ax, az], i) => {
      const j = (i + 1) % low.length;
      const [bx, bz] = low[j];
      faces.face(
        [
          [ax, y0, az, s0],
          [bx, y0, bz, s0],
          [high[j][0], y1, high[j][1], s1],
          [high[i][0], y1, high[i][1], s1],
        ],
        [ax + bx, 0, az + bz],
      );
    });
  }
  faces.face(
    foot.map(([x, z]) => [x, base, z]),
    [0, -1, 0],
  );
  faces.face(
    head.map(([x, z]) => [x, top, z]),
    [0, 1, 0],
  );
  return faces.geometry();
}

/** How far in from the eaves, along the foot of a gable `w` to each side that rises by `rise`, the shade of the roof over it reaches. */
const gableInset = (w, rise) => Math.min(EAVE_REACH / Math.sin(Math.atan2(rise, w)), w * 0.7);

/** A gable at `z`, facing out from the middle: from `eave`, `w` to each side, up to `ridge`, with a band of shade under each slope. */
function gableFaces(faces, w, z, eave, ridge) {
  const rise = ridge - eave;
  const inset = gableInset(w, rise);
  const peak = Math.max(ridge - EAVE_REACH / Math.cos(Math.atan2(rise, w)), eave + rise * 0.35);
  const out = [0, 0, z];
  const at = (x, y, shade) => [x, y, z, shade];
  faces.face([at(-w + inset, eave, 1), at(w - inset, eave, 1), at(0, peak, 1)], out);
  faces.face([at(-w, eave, UNDER_EAVE), at(-w + inset, eave, 1), at(0, peak, 1), at(0, ridge, UNDER_EAVE)], out);
  faces.face([at(w - inset, eave, 1), at(w, eave, UNDER_EAVE), at(0, ridge, UNDER_EAVE), at(0, peak, 1)], out);
}

/**
 * The gables at the front and back of a box `width` x `depth` whose walls reach `eave`, rising to
 * `ridge`, and the closed attic between them, as gableEnds in build.js makes them, the gables
 * shaded under the slopes of the roof.
 */
export function atticGeometry(width, depth, eave, ridge) {
  const [w, d] = [width / 2, depth / 2];
  const faces = new Faces();
  for (const side of [-1, 1]) {
    gableFaces(faces, w, side * d, eave, ridge);
    faces.face(
      [
        [side * w, eave, -d],
        [side * w, eave, d],
        [0, ridge, d],
        [0, ridge, -d],
      ],
      [side, 1, 0],
    );
  }
  // The floor, in strips that meet the corners along the foot of each gable.
  const inset = gableInset(w, ridge - eave);
  const across = [-w, -w + inset, w - inset, w];
  for (let k = 0; k < 3; k++) {
    faces.face(
      [
        [across[k], eave, -d],
        [across[k + 1], eave, -d],
        [across[k + 1], eave, d],
        [across[k], eave, d],
      ],
      [0, -1, 0],
    );
  }
  return faces.geometry();
}

/**
 * The walls and the gables of a building `width` across and `depth` deep whose walls stand from
 * `base` to `eave`, with its ridge along Z at `ridge`: one closed shape, shaded as the roof over
 * it and the ground under it would shade it. The walls and the bottom come back as `walls`, the
 * gables and the slopes of the attic between them, which lie under a roof built with the same
 * numbers, as `gables`, to be coloured apart.
 */
export function shellGeometry(width, depth, base, eave, ridge) {
  const [w, d] = [width / 2, depth / 2];
  const rise = ridge - eave;
  const slope = Math.atan2(rise, w);
  const height = eave - base;
  // How far below the roof its shade reaches down a wall, and in along the foot of a gable.
  const drop = Math.min(EAVE_REACH / Math.cos(slope), height * 0.4);
  const inset = gableInset(w, rise);
  const ground = Math.min(GROUND_REACH, height * 0.3);
  const rows = [
    [base, AT_GROUND],
    [base + ground, 1],
    [eave - drop, 1],
    [eave, UNDER_EAVE],
  ];
  const walls = new Faces();
  const gables = new Faces();
  for (const side of [-1, 1]) {
    // The long walls, under the eaves.
    for (let k = 0; k < 3; k++) {
      const [[y0, s0], [y1, s1]] = [rows[k], rows[k + 1]];
      walls.face(
        [
          [side * w, y0, -d, s0],
          [side * w, y0, d, s0],
          [side * w, y1, d, s1],
          [side * w, y1, -d, s1],
        ],
        [side, 0, 0],
      );
    }
    // The slope of the attic on this side, which the roof lies on.
    gables.face(
      [
        [side * w, eave, -d],
        [side * w, eave, d],
        [0, ridge, d],
        [0, ridge, -d],
      ],
      [side, 1, 0],
    );
    // The end walls: dark only in the corners up under the roof, where the gable's shade begins.
    const z = side * d;
    const out = [0, 0, side];
    const at = (x, y, shade) => [x, y, z, shade];
    for (let k = 0; k < 2; k++) {
      const [[y0, s0], [y1, s1]] = [rows[k], rows[k + 1]];
      walls.face([at(-w, y0, s0), at(w, y0, s0), at(w, y1, s1), at(-w, y1, s1)], out);
    }
    const [low, top] = [eave - drop, eave];
    walls.face([at(-w, low, 1), at(w, low, 1), at(w - inset, top, 1), at(-w + inset, top, 1)], out);
    walls.face([at(-w, low, 1), at(-w + inset, top, 1), at(-w, top, UNDER_EAVE)], out);
    walls.face([at(w, low, 1), at(w, top, UNDER_EAVE), at(w - inset, top, 1)], out);
    gableFaces(gables, w, z, eave, ridge);
  }
  walls.face(
    [
      [-w, base, -d],
      [w, base, -d],
      [w, base, d],
      [-w, base, d],
    ],
    [0, -1, 0],
  );
  return { walls: walls.geometry(), gables: gables.geometry() };
}

/**
 * A gable roof over a `width` x `depth` box whose walls reach `eave`, as gableRoof in build.js
 * makes it, in three pieces to be coloured apart: the two slopes (`top`), a little lighter towards
 * the ridge; the underside (`under`), in shade; and the boards along the eaves and up the gables (`edges`).
 */
export function roofGeometry(width, depth, eave, ridge, overhang = 0.4, thickness = 0.15) {
  const half = width / 2;
  const w = half + overhang;
  const d = depth / 2 + overhang;
  const tip = eave - ((ridge - eave) / half) * overhang;
  const [top, under, edges] = [new Faces(), new Faces(), new Faces()];
  for (const side of [-1, 1]) {
    const x = side * w;
    top.face(
      [
        [x, tip + thickness, d, 0.9],
        [x, tip + thickness, -d, 0.9],
        [0, ridge + thickness, -d, 1.06],
        [0, ridge + thickness, d, 1.06],
      ],
      [side, 1, 0],
    );
    under.face(
      [
        [x, tip, d, 0.62],
        [x, tip, -d, 0.62],
        [0, ridge, -d, 0.5],
        [0, ridge, d, 0.5],
      ],
      [-side, -1, 0],
    );
    edges.face(
      [
        [x, tip, d],
        [x, tip, -d],
        [x, tip + thickness, -d],
        [x, tip + thickness, d],
      ],
      [side, 0, 0],
    );
    for (const end of [-1, 1]) {
      const z = end * d;
      edges.face(
        [
          [x, tip, z],
          [x, tip + thickness, z],
          [0, ridge + thickness, z],
          [0, ridge, z],
        ],
        [0, 0, end],
      );
    }
  }
  return { top: top.geometry(), under: under.geometry(), edges: edges.geometry() };
}

/** `color` made darker (an `amount` below 1) or lighter (above it), as a hex string. */
export function toned(color, amount) {
  tone.set(color).multiplyScalar(amount);
  return `#${tone.getHexString()}`;
}

/**
 * Adds a gable roof to `parts`: the slab that roofGeometry makes, placed by `transform` (a ridge
 * along Z there), its slopes in `roof`, its edge boards in `trim` and its underside darker; and a
 * capping along the ridge in `cap`, unless that is null.
 */
export function addGableRoof(
  parts,
  transform,
  {
    width,
    depth,
    eave,
    ridge,
    overhang = 0.4,
    thickness = 0.15,
    roof,
    trim = toned(roof, 0.72),
    cap = toned(roof, 0.8),
  },
) {
  const { top, under, edges } = roofGeometry(width, depth, eave, ridge, overhang, thickness);
  parts.add(top, roof, transform).add(under, toned(trim, 0.85), transform).add(edges, trim, transform);
  if (cap) parts.add(cappingGeometry(width, depth + overhang * 2 + 0.06, eave, ridge + thickness), cap, transform);
}

/**
 * The capping along the ridge of a roof `width` across whose slopes rise from `eave` to meet at
 * `top`: a strip lying on each slope, `length` long, the two meeting over the ridge.
 */
function cappingGeometry(width, length, eave, top, reach = 0.26, thick = 0.06) {
  const slope = Math.atan2(top - eave, width / 2);
  const [dx, dy] = [reach * Math.cos(slope), reach * Math.sin(slope)];
  const lift = thick / Math.cos(slope);
  const l = length / 2;
  const faces = new Faces();
  for (const side of [-1, 1]) {
    const x = side * dx;
    // The strip's top, its lower edge, and its underside on the slope.
    faces.face(
      [
        [x, top - dy + lift, l],
        [x, top - dy + lift, -l],
        [0, top + lift, -l],
        [0, top + lift, l],
      ],
      [side, 1, 0],
    );
    faces.face(
      [
        [x, top - dy, l],
        [x, top - dy, -l],
        [x, top - dy + lift, -l],
        [x, top - dy + lift, l],
      ],
      [side, 0, 0],
    );
    faces.face(
      [
        [x, top - dy, l],
        [x, top - dy, -l],
        [0, top, -l],
        [0, top, l],
      ],
      [-side, -1, 0],
    );
    for (const end of [-1, 1]) {
      faces.face(
        [
          [x, top - dy, end * l],
          [x, top - dy + lift, end * l],
          [0, top + lift, end * l],
          [0, top, end * l],
        ],
        [0, 0, end],
      );
    }
  }
  return faces.geometry();
}

/** How far each course of tiles stands off the one it laps over. */
const LAP = 0.05;

/**
 * A gable roof laid in courses, over a box as in roofGeometry, `overhang` past its walls: `courses` of tiles or
 * shingles up each slope, each in `pieces` of a tone of its own chosen by `pick(course, piece)` (from 0 to 1) out of
 * `tones`, and standing off the one below it so that its edge catches the light and casts a shade; a row
 * of round tiles along the ridge; white boards up the gables that cover the ends of the courses; and a
 * gutter along each eave. One geometry with colours of its own.
 */
export function tiledRoofGeometry(
  width,
  depth,
  eave,
  ridge,
  {
    overhang = 0.5,
    thickness = 0.12,
    courses = 9,
    pieces = 4,
    tones,
    trim,
    under = '#8d7a5c',
    gutter = '#8f918b',
    ridgeTiles = 10,
    pick = () => 0,
  },
) {
  const half = width / 2;
  const w = half + overhang;
  const d = depth / 2 + overhang;
  const rise = (ridge - eave) / half;
  const slope = Math.atan(rise);
  const lift = thickness / Math.cos(slope);
  const tip = ridge - rise * w;
  const faces = new Faces();
  const tile = (course, piece) => tones[Math.min(tones.length - 1, Math.floor(pick(course, piece) * tones.length))];
  for (const side of [-1, 1]) {
    const out = [side, 1 / rise, 0];
    // A point `t` of the way up the slope, `z` along it and `up` off the top of the slab.
    const at = (t, z, up, shade) => {
      const x = w * (1 - t);
      return [side * (x + Math.sin(slope) * up), tip + rise * w * t + lift + Math.cos(slope) * up, z, shade];
    };
    for (let k = 0; k < courses; k++) {
      const [low, high] = [k / courses, (k + 1) / courses];
      for (let i = 0; i < pieces; i++) {
        // The joints of one course stand over the middles of the pieces in the one below it.
        const shift = k % 2 ? 0.5 : 0;
        const [from, to] = [i, i + 1].map(j => (j === 0 || j === pieces ? j : j - shift * 0.8));
        const [z0, z1] = [from, to].map(j => -d + (2 * d * j) / pieces);
        const color = tile(k, i + (side > 0 ? pieces : 0));
        faces.face(
          [at(low, z0, LAP, 1.06), at(low, z1, LAP, 1.06), at(high, z1, 0, 0.88), at(high, z0, 0, 0.88)],
          out,
          color,
        );
        const foot = k ? 0 : -thickness * 0.6;
        faces.face(
          [at(low, z0, foot, 0.5), at(low, z1, foot, 0.5), at(low, z1, LAP, 0.72), at(low, z0, LAP, 0.72)],
          [side, -1, 0],
          color,
        );
        // Closed underneath, where it lies on the slab: each course is a solid thing.
        faces.face([at(low, z0, foot), at(low, z1, foot), at(high, z1, 0), at(high, z0, 0)], [-side, -1, 0], under);
      }
      for (const end of [-1, 1]) {
        const foot = k ? 0 : -thickness * 0.6;
        faces.face([at(low, end * d, foot), at(low, end * d, LAP), at(high, end * d, 0)], [0, 0, end], tones[0]);
      }
    }
    // The slab they lie on, of boards: its underside is all that shows of it.
    const x = side * w;
    const [foot, head] = [z => [x, tip, z, 0.62], z => [0, ridge, z, 0.5]];
    faces.face([at(0, -d, 0), at(0, d, 0), at(1, d, 0), at(1, -d, 0)], out, under);
    faces.face([foot(-d), foot(d), at(0, d, 0, 0.6), at(0, -d, 0, 0.6)], [side, 0, 0], under);
    faces.face([head(-d), head(d), at(1, d, 0), at(1, -d, 0)], [-side, 0, 0], under);
    for (const end of [-1, 1]) {
      const z = end * d;
      faces.face([foot(z), head(z), at(1, z, 0), at(0, z, 0)], [0, 0, end], under);
    }
    faces.face(
      [
        [x, tip, d, 0.62],
        [x, tip, -d, 0.62],
        [0, ridge, -d, 0.5],
        [0, ridge, d, 0.5],
      ],
      [-side, -1, 0],
      under,
    );
    // The boards up the gables, from under the slab to just over the tiles.
    for (const end of [-1, 1]) {
      const board = [
        [x, tip - 0.1],
        [0, ridge - 0.1],
        [0, ridge + lift + LAP * 1.5],
        [x, tip + lift + LAP * 1.5],
      ];
      const [near, far] = [end * (d - 0.01), end * (d + 0.045)];
      const lay = z => board.map(([bx, by]) => [bx, by, z]);
      faces.face(lay(far), [0, 0, end], trim);
      faces.face(lay(near), [0, 0, -end], trim);
      for (const [a, b, dy] of [
        [0, 1, -1],
        [2, 3, 1],
      ]) {
        faces.face(
          [
            [...board[a], near],
            [...board[b], near],
            [...board[b], far],
            [...board[a], far],
          ],
          [0, dy, 0],
          trim,
        );
      }
      faces.face(
        [
          [...board[0], near],
          [...board[3], near],
          [...board[3], far],
          [...board[0], far],
        ],
        [side, 0, 0],
        trim,
      );
    }
    // The gutter: half a pipe hung under the edge of the first course.
    const trough = [
      [-0.02, 0.06],
      [0, -0.03],
      [0.07, -0.07],
      [0.14, -0.03],
      [0.16, 0.06],
    ];
    const place = ([gx, gy], z) => [x + side * gx, tip + 0.03 + gy, z];
    for (let k = 0; k + 1 < trough.length; k++) {
      const [a, b] = [trough[k], trough[k + 1]];
      const away = [side * (a[0] + b[0] - 0.14), a[1] + b[1] - 0.08, 0];
      faces.face([place(a, -d), place(b, -d), place(b, d), place(a, d)], away, gutter);
    }
    faces.face(
      [place(trough[0], -d), place(trough[4], -d), place(trough[4], d), place(trough[0], d)],
      [0, 1, 0],
      toned(gutter, 0.45),
    );
    for (const end of [-1, 1])
      faces.face(
        trough.map(p => place(p, end * d)),
        [0, 0, end],
        gutter,
      );
  }
  // The ridge: round tiles, each with its far end under the next.
  const long = (2 * d) / ridgeTiles;
  const round = [-1, -0.5, 0.5, 1].map(a => [Math.sin(a * 1.35) * 0.17, (Math.cos(a * 1.35) - 1) * 0.17]);
  for (let k = 0; k < ridgeTiles; k++) {
    const [z0, z1] = [-d + k * long, -d + (k + 1) * long];
    const color = tile(courses, k);
    const ring = (z, up, grow) => round.map(([rx, ry]) => [rx * grow, ridge + lift + 0.13 + up + ry * grow, z]);
    const [a, b] = [ring(z0, 0, 1), ring(z1, 0.025, 1.12)];
    for (let i = 0; i < 3; i++)
      faces.face([a[i], a[i + 1], b[i + 1], b[i]], [round[i][0] + round[i + 1][0], 0.4, 0], color);
    faces.face([a[0], a[3], b[3], b[0]], [0, -1, 0], under);
    for (const [end, out] of [
      [a, -1],
      [b, 1],
    ])
      faces.face(end, [0, 0, out], toned(color, 0.8));
  }
  return faces.geometry();
}

/** A downpipe at the corner of a wall at `place`, the foot of the wall there: from a gutter `up` it and `out` from it down to the ground. */
export function addDownpipe(parts, place, { up, out, color = '#8f918b' }) {
  const faces = new Faces();
  faces.box([-0.04, -0.1, 0.03], [0.04, up - 0.42, 0.11], color, { shade: y => (y < 0 ? 0.75 : 0.95) });
  // The bend out from the wall to the gutter.
  const [low, high] = [up - 0.42, up];
  const ring = (y, z) => [
    [-0.04, y, z],
    [0.04, y, z],
    [0.04, y, z + 0.08],
    [-0.04, y, z + 0.08],
  ];
  const [a, b] = [ring(low, 0.03), ring(high, out)];
  for (const [i, j, away] of [
    [0, 1, [0, 0, -1]],
    [1, 2, [1, 0, 0]],
    [2, 3, [0, 0, 1]],
    [3, 0, [-1, 0, 0]],
  ]) {
    faces.face([a[i], a[j], b[j], b[i]], away, color);
  }
  faces.face(a, [0, -1, 0], color);
  faces.face(b, [0, 1, 0], color);
  parts.add(faces.geometry(), null, place);
}

/**
 * Something laid along the foot or the top of the walls that `on` gives places on (see wallsOf), from `low` up to
 * `high` and standing `out` from them: a painted plinth, a moulding under the eaves. `gaps` lists where it
 * stops for a door, as [side, from, to].
 */
export function addBand(
  parts,
  on,
  { width, depth, low, high, out, color, sides = ['front', 'back', 'right', 'left'], gaps = [] },
) {
  for (const side of sides) {
    const long = side === 'front' || side === 'back';
    const half = (long ? width / 2 : depth / 2) + (long ? out : 0);
    const cuts = gaps.filter(([name]) => name === side).flatMap(([, from, to]) => [from, to]);
    const ends = [-half, ...cuts, half];
    const faces = new Faces();
    for (let i = 0; i < ends.length; i += 2) faces.box([ends[i], low, -0.02], [ends[i + 1], high, out], color);
    parts.add(faces.geometry(), null, on[side](0, 0));
  }
}

/**
 * Upright battens over the joints of a boarded building's walls, every `pitch` metres, from `base` up to the roof
 * that rises from `eave` to `ridge` along Z; each stops at the `gaps` ([side, from, to, low, high]) left for the doors and the windows.
 */
export function addBattens(parts, on, { width, depth, base, eave, ridge, color, pitch = 0.8, gaps = [] }) {
  const [half, thick] = [0.045, 0.022];
  for (const side of ['front', 'back', 'right', 'left']) {
    const gable = side === 'front' || side === 'back';
    const across = gable ? width : depth;
    const count = Math.round(across / pitch);
    const faces = new Faces();
    for (let k = 1; k < count; k++) {
      const u = -across / 2 + (across * k) / count;
      const top = gable ? eave + (ridge - eave) * (1 - (Math.abs(u) + half) / (width / 2)) : eave;
      let from = base;
      const stops = gaps
        .filter(([name, a, b]) => name === side && u + half > a && u - half < b)
        .sort((a, b) => a[3] - b[3])
        .map(([, , , low, high]) => [low, high]);
      for (const [low, high] of [...stops, [top, top]]) {
        if (low - from > 0.1) {
          const [y0, y1] = [from, low - (low === top ? 0.03 : 0)];
          faces.box([u - half, y0, -0.02], [u + half, y1, thick], color, {
            shade: y => (y > eave - 0.1 || y < base + 0.1 ? 0.8 : 1),
          });
        }
        from = Math.max(from, high);
      }
    }
    parts.add(faces.geometry(), null, on[side](0, 0));
  }
}

const groundTone = new THREE.Color();
/** The ground's colours are worked out with a little chance in them: the footings take the middle of it. */
const even = () => 0.5;

/**
 * A course of stone round the ring of [x, z] corners `ring` in the frame, `height` high from the
 * ground at `base`, which goes down into the ground and takes the ground's own colour as it does.
 */
function footingOn(parts, { at, local }, ring, { x = 0, z = 0, height, sink, base, color }) {
  // The colour of the ground under each corner, a little darker, as it is right against a wall.
  const earth = ring.map(([lx, lz]) => {
    const p = local(x + lx, z + lz);
    colorAsGround(p.x, p.z, terrainHeight(p.x, p.z), 1, groundTone, even);
    return `#${groundTone.multiplyScalar(0.86).getHexString()}`;
  });
  const faces = new Faces();
  const rows = [base - sink, base + 0.02, base + height];
  ring.forEach(([ax, az], i) => {
    const j = (i + 1) % ring.length;
    const [bx, bz] = ring[j];
    for (let k = 0; k < 2; k++) {
      // Below the ground and at it, the ground's colour; from there up, into the stone.
      const top = k ? color : null;
      faces.face(
        [
          [ax, rows[k], az, 1, 0, earth[i]],
          [bx, rows[k], bz, 1, 0, earth[j]],
          [bx, rows[k + 1], bz, 1, 0, top ?? earth[j]],
          [ax, rows[k + 1], az, 1, 0, top ?? earth[i]],
        ],
        [ax + bx, 0, az + bz],
      );
    }
  });
  faces.face(
    ring.map(([lx, lz]) => [lx, base + height, lz, 1.04]),
    [0, 1, 0],
    color,
  );
  // Closed underneath, so that it is a solid thing which the walls stand in.
  faces.face(
    ring.map(([lx, lz], i) => [lx, base - sink, lz, 1, 0, earth[i]]),
    [0, -1, 0],
  );
  parts.add(faces.geometry(), null, at(x, 0, z));
}

/**
 * A footing round walls `width` by `depth` with their middle at (x, z) in the frame: a course of
 * stone `height` high standing `out` from them, which goes down into the ground and takes the
 * ground's own colour as it does, so that the building stands in the ground and not on it.
 * `base` is the height of the ground in the frame.
 */
export function addFooting(
  parts,
  frame,
  { x = 0, z = 0, width, depth, height = 0.4, out = 0.12, sink = 0.35, base = 0, color = STONE },
) {
  const [w, d] = [width / 2 + out, depth / 2 + out];
  const ring = [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ];
  footingOn(parts, frame, ring, { x, z, height, sink, base, color });
}

/** The same round a tower of `sides` flat sides and `radius` at its foot, one of them facing +Z. */
export function addRoundFooting(
  parts,
  frame,
  { x = 0, z = 0, radius, sides = 8, height = 0.4, sink = 0.35, base = 0, color = STONE },
) {
  const ring = Array.from({ length: sides }, (_, k) => {
    const a = ((k + 0.5) / sides) * Math.PI * 2;
    return [Math.sin(a) * radius, Math.cos(a) * radius];
  });
  footingOn(parts, frame, ring, { x, z, height, sink, base, color });
}

/**
 * Walls `width` across and `depth` deep (local X and Z) standing from `base` up to `eave`, the
 * gables and the attic over them up to `ridge`, and a roof slab resting on both that runs on past
 * them by `overhang`, all at heights in the frame and with the middle at (x, z). The ridge runs
 * front to back, along Z, unless `ridgeAlong` is 'x'. The walls are shaded at the ground and under
 * the roof, the roof has boards along its edges in `trim` and a capping along its ridge in `cap`
 * (null for none); or, with `tiles` (the options of tiledRoofGeometry, their `tones` and `trim` from
 * `roof` and `trim` unless given), it is laid in courses with a gutter along each eave. With `footing` (true, a colour, or the options of addFooting) the walls
 * stand on a course of stone that goes into the ground. Returns a box obstacle round the walls,
 * `margin` out from them, which says how `tall` the building stands, for the camera to keep out of.
 */
export function gabledHouse(
  parts,
  { at, local, rotation },
  {
    x = 0,
    z = 0,
    width,
    depth,
    base = 0,
    eave,
    ridge,
    overhang = 0.4,
    thickness = 0.15,
    walls,
    gables = walls,
    roof,
    trim,
    cap,
    tiles = null,
    footing = null,
    ridgeAlong = 'z',
    margin = 0.1,
  },
) {
  // The roof and the gables are built with their ridge along Z, and turned to run along X.
  const along = ridgeAlong === 'x';
  const [across, length] = along ? [depth, width] : [width, depth];
  const turn = at(x, 0, z, { ry: rotation + (along ? Math.PI / 2 : 0) });
  const shell = shellGeometry(across, length, base, eave, ridge);
  parts.add(shell.walls, walls, turn).add(shell.gables, gables, turn);
  if (tiles) {
    const spot = local(x, z);
    const options = {
      overhang,
      tones: [roof, toned(roof, 1.1), toned(roof, 0.9), toned(roof, 1.04)],
      trim,
      pick: (course, piece) => chance({ x: spot.x + course * 7.3, y: piece * 3.1, z: spot.z }, 5),
      ...tiles,
    };
    parts.add(tiledRoofGeometry(across, length, eave, ridge, options), null, turn);
  } else addGableRoof(parts, turn, { width: across, depth: length, eave, ridge, overhang, thickness, roof, trim, cap });
  if (footing) {
    const options = footing === true ? {} : typeof footing === 'string' ? { color: footing } : footing;
    addFooting(parts, { at, local }, { x, z, width, depth, ...options });
  }
  return { ...local(x, z), halfX: width / 2 + margin, halfZ: depth / 2 + margin, rotation, radius: 0, tall: ridge };
}

/**
 * Where things go on the four walls of a building `width` by `depth` with its middle at (x, z) in
 * the frame: each of `front` (+Z), `back`, `right` (+X) and `left` takes how far `along` the wall
 * from its middle (to the right, seen from outside) and how high, and gives the place on the wall
 * there, facing out from it, for a window or a door.
 */
export function wallsOf({ at, rotation }, { x = 0, z = 0, width, depth }) {
  const [w, d] = [width / 2, depth / 2];
  return {
    front: (along, y) => at(x + along, y, z + d),
    back: (along, y) => at(x - along, y, z - d, { ry: rotation + Math.PI }),
    right: (along, y) => at(x + w, y, z - along, { ry: rotation + Math.PI / 2 }),
    left: (along, y) => at(x - w, y, z + along, { ry: rotation - Math.PI / 2 }),
  };
}

/** The point `lx` to the right of a place on a wall and `lz` out from it, on the map. */
function beside(place, lx, lz) {
  const [sin, cos] = [Math.sin(place.ry ?? 0), Math.cos(place.ry ?? 0)];
  return { x: place.x + lx * cos + lz * sin, z: place.z - lx * sin + lz * cos };
}

/** An obstacle along a wall at `place`: `width` long, standing `out` from the wall. */
function alongWall(place, width, out) {
  const [a, b] = [beside(place, -width / 2 + out / 2, out / 2), beside(place, width / 2 - out / 2, out / 2)];
  return { ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: out / 2 + 0.05 };
}

/** A number from 0 to 1 that depends only on where a thing is, so the same panes are lit every time. */
const chance = (p, salt) => {
  const v = Math.sin(p.x * 12.9898 + p.y * 78.233 + p.z * 37.719 + salt * 4.1) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * The glow of a pane at `place` (see glowOf in windowlight.js): `lit` says whether it is lit at
 * night, or leaves it to chance, which lights `share` of the panes; each comes on in a turn of its own.
 */
function paneGlow(place, lit, share = 0.62) {
  if (!(lit ?? chance(place, 1) < share)) return 0;
  return glowOf(0.7 + Math.floor(chance(place, 2) * 4) * 0.1, Math.floor(chance(place, 3) * WINDOW_TURNS));
}

/**
 * The windows the buildings have, by the kind of building: the colour of the frame and how wide
 * it is, how many glazing bars cross the pane each way (or a `transom` that far up it), the sill (null for
 * none), and the band of plaster round it (`surround`).
 */
export const WINDOWS = {
  /** White frames with a cross of glazing bars, on a stone sill. */
  farmhouse: { frame: CREAM, border: 0.1, bars: [1, 1], sill: '#d8d2c2' },
  /** Set in a band of white plaster, as in a village house: casements under a toplight, on a stone sill. */
  village: { frame: '#f4f0e6', border: 0.06, bars: [1, 0], transom: 0.68, sill: '#cfc8b8', surround: '#f6f1e4' },
  /** Dark timber frames with one upright bar, on a timber sill. */
  cabin: { frame: '#4e3a2c', border: 0.09, bars: [1, 0], sill: '#4e3a2c' },
  /** Taller panes in six lights, in white, on a stone sill. */
  town: { frame: '#f4f0e6', border: 0.09, bars: [1, 2], sill: '#c9c4b6' },
  /** A plain frame with no bars or sill, for a shed, a barn or a workshop. */
  shed: { frame: '#e6dfcd', border: 0.08, bars: [0, 0], sill: null },
};

/** How far a frame stands out from its wall, and how far out what is set back in it lies: a pane, or the leaf of a door. */
const FRAME_OUT = 0.08;
const SET_BACK = 0.03;

/** How far a band of plaster round a window stands out from the wall, and how far out the frame set in it is. */
const SURROUND_OUT = 0.1;
const FRAME_IN = 0.05;

/**
 * A flat ring `wide` round the opening from (x0, y0) to (x1, y1), `out` from the wall, with the sides of the
 * opening running back in it to `back`; and its outer sides to the wall unless `outer` is false.
 */
function band(faces, [x0, y0, x1, y1], wide, out, back, color, outer = true) {
  const ring = by => [
    [x0 - by, y0 - by],
    [x1 + by, y0 - by],
    [x1 + by, y1 + by],
    [x0 - by, y1 + by],
  ];
  const [large, small] = [ring(wide), ring(0)];
  const sides = [
    [0, -1, 0.95],
    [1, 0, 0.7],
    [0, 1, 0.45],
    [-1, 0, 0.7],
  ];
  sides.forEach(([dx, dy, shade], i) => {
    const j = (i + 1) % 4;
    if (outer)
      faces.face(
        [
          [...large[i], -0.02],
          [...large[j], -0.02],
          [...large[j], out],
          [...large[i], out],
        ],
        [dx, dy, 0],
        color,
      );
    faces.face(
      [
        [...large[i], out],
        [...large[j], out],
        [...small[j], out],
        [...small[i], out],
      ],
      [0, 0, 1],
      color,
    );
    faces.face(
      [
        [...small[i], out, shade],
        [...small[j], out, shade],
        [...small[j], back, shade],
        [...small[i], back, shade],
      ],
      [-dx, -dy, 0],
      color,
    );
  });
}

/**
 * A frame of boards on a wall round the opening from (x0, y0) to (x1, y1), `border` wide at its top
 * and sides and `foot` along the bottom, with a sheet in `color` set back in it that fills the
 * opening: `low` and `high` are the shade and the glow of the sheet's bottom and top corners. It is one
 * closed shape and none of its faces lies on another, so that far away nothing in it flickers. With a
 * colour for its `surround` the frame is narrow and set in a band of plaster instead.
 */
function framed(faces, [x0, y0, x1, y1], { frame, border, foot = border, surround }, color, low = [1], high = low) {
  if (surround) {
    // A band of plaster round the opening that stands well out from the wall, so that the frame is deep in it.
    const inside = [x0 - border, y0 - foot, x1 + border, y1 + border];
    band(faces, inside, 0.13, SURROUND_OUT, FRAME_IN, surround);
    band(faces, [x0, y0, x1, y1], border, FRAME_IN, SET_BACK, frame, false);
    const [a, b] = [
      [x0, y0],
      [x1, y1],
    ];
    faces.face(
      [
        [...a, SET_BACK, ...low],
        [b[0], a[1], SET_BACK, ...low],
        [...b, SET_BACK, ...high],
        [a[0], b[1], SET_BACK, ...high],
      ],
      [0, 0, 1],
      color,
    );
    const [bx0, by0, bx1, by1] = [inside[0] - 0.13, inside[1] - 0.13, inside[2] + 0.13, inside[3] + 0.13];
    faces.face(
      [
        [bx0, by0, -0.02],
        [bx1, by0, -0.02],
        [bx1, by1, -0.02],
        [bx0, by1, -0.02],
      ],
      [0, 0, -1],
      surround,
    );
    return;
  }
  const outer = [
    [x0 - border, y0 - foot],
    [x1 + border, y0 - foot],
    [x1 + border, y1 + border],
    [x0 - border, y1 + border],
  ];
  const inner = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  // Round from the bottom: which way each side faces, and the shade on its inside, darkest under the top.
  const sides = [
    [0, -1, 0.95],
    [1, 0, 0.72],
    [0, 1, 0.5],
    [-1, 0, 0.72],
  ];
  sides.forEach(([dx, dy, shade], i) => {
    const j = (i + 1) % 4;
    const [a, b, c, d] = [outer[i], outer[j], inner[j], inner[i]];
    faces.face(
      [
        [...a, -0.02],
        [...b, -0.02],
        [...b, FRAME_OUT],
        [...a, FRAME_OUT],
      ],
      [dx, dy, 0],
      frame,
    );
    faces.face(
      [
        [...a, FRAME_OUT],
        [...b, FRAME_OUT],
        [...c, FRAME_OUT],
        [...d, FRAME_OUT],
      ],
      [0, 0, 1],
      frame,
    );
    const inside = [
      [...d, FRAME_OUT, shade],
      [...c, FRAME_OUT, shade],
      [...c, SET_BACK, shade],
      [...d, SET_BACK, shade],
    ];
    faces.face(inside, [-dx, -dy, 0], frame);
  });
  faces.face(
    inner.map(([x, y], i) => [x, y, SET_BACK, ...(i < 2 ? low : high)]),
    [0, 0, 1],
    color,
  );
  faces.face(
    outer.map(([x, y]) => [x, y, -0.02]),
    [0, 0, -1],
    frame,
  );
}

const windowShapes = new Map();

/** How much less a lit pane glows at its top than at its foot. */
const LAMPLIT = 0.3;

/** The shape of a window `width` by `height` (the pane) in the `style` given, with a `glow` for its pane. */
function windowGeometry(width, height, style, glow) {
  const { frame, border, bars, sill, glass = GLASS, surround, transom } = style;
  const key = [width, height, frame, border, bars, sill, glass, glow, surround, transom].join();
  if (windowShapes.has(key)) return windowShapes.get(key);
  const [w, h] = [width / 2, height / 2];
  const faces = new Faces();
  // By day there is more of the sky in the glass higher up; at night the light is brightest low down, where the lamps are.
  framed(faces, [-w, -h, w, h], style, glass, [0.5, glow], [1, glow && glow - LAMPLIT]);
  const bar = 0.045;
  const [upright, level] = [bars[0], transom ? 1 : bars[1]];
  for (let k = 1; k <= upright; k++) {
    const x = -w + (width * k) / (upright + 1);
    faces.face(
      [
        [x - bar / 2, -h, SET_BACK + 0.02],
        [x + bar / 2, -h, SET_BACK + 0.02],
        [x + bar / 2, h, SET_BACK + 0.02],
        [x - bar / 2, h, SET_BACK + 0.02],
      ],
      [0, 0, 1],
      frame,
    );
  }
  for (let k = 1; k <= level; k++) {
    const y = -h + height * (transom ?? k / (level + 1));
    faces.face(
      [
        [-w, y - bar / 2, SET_BACK + 0.027],
        [w, y - bar / 2, SET_BACK + 0.027],
        [w, y + bar / 2, SET_BACK + 0.027],
        [-w, y + bar / 2, SET_BACK + 0.027],
      ],
      [0, 0, 1],
      frame,
    );
  }
  if (sill) {
    const wide = border + (surround ? 0.13 : 0);
    faces.box(
      [-w - wide - 0.07, -h - wide - 0.08 + (surround ? 0.05 : 0), -0.02],
      [w + wide + 0.07, -h - wide + (surround ? 0.05 : 0), FRAME_OUT + 0.07],
      sill,
    );
  }
  const geometry = faces.geometry();
  windowShapes.set(key, geometry);
  return geometry;
}

/**
 * A window on a wall at `place` (a point on the wall and the way it faces, as wallsOf gives it):
 * a frame, a dark pane set back in it with a hint of the sky, glazing bars and a sill as its `style` has
 * them (one of WINDOWS, or the like), and shutters either side if `shutters` is a colour. Its
 * pane is lit at night if `lit`, dark if that is false, and left to chance otherwise.
 */
export function addWindow(
  parts,
  place,
  { width = 0.9, height = 1.1, style = WINDOWS.farmhouse, shutters = null, lit, share } = {},
) {
  parts.add(windowGeometry(width, height, style, paneGlow(place, lit, share)), null, place);
  if (shutters) {
    const leaf = Math.min(0.36, width / 2);
    const faces = new Faces();
    for (const side of [-1, 1]) {
      const inner = side * (width / 2 + style.border + 0.02);
      const [x0, x1] = [Math.min(inner, inner + side * leaf), Math.max(inner, inner + side * leaf)];
      faces.box([x0, -height / 2 - 0.06, -0.02], [x1, height / 2 + 0.06, 0.05], shutters, {
        shade: y => (y < 0 ? 0.82 : 1),
      });
    }
    parts.add(faces.geometry(), null, place);
  }
}

/**
 * A door on a wall at `place`, which is the middle of its threshold on the wall: a leaf in
 * `color`, darker up under the lintel, in a frame of `frame`, a handle, and steps of `step` up to
 * it from the ground `rise` below (none if `step` is null). With `pane`, a small window in the
 * leaf, lit at night as a window is. The steps are low and stand close to the wall: the car is
 * kept off them by the wall's own obstacle.
 */
export function addDoor(
  parts,
  place,
  {
    width = 1,
    height = 2,
    color = '#5b6f62',
    frame = CREAM,
    step = STONE,
    rise = 0.12,
    pane = false,
    lit,
    surround,
  } = {},
) {
  const w = width / 2;
  const faces = new Faces();
  framed(
    faces,
    [-w, 0.03, w, height],
    { frame, border: surround ? 0.07 : 0.1, foot: surround ? 0.07 : 0.03, surround },
    color,
    [1],
    [0.72],
  );
  if (surround) {
    // Two panels let into the leaf.
    for (const [y0, y1] of [
      [0.2, height * 0.42],
      [height * 0.5, height - 0.18],
    ]) {
      const at = (x, y) => [x * w, y, SET_BACK + 0.012, y > height * 0.6 ? 0.8 : 1];
      faces.face([at(-0.62, y0), at(0.62, y0), at(0.62, y1), at(-0.62, y1)], [0, 0, 1], toned(color, 1.35));
    }
  }
  // A handle, and with `pane` a light over the lock rail.
  faces.face(
    [
      [w - 0.2, height * 0.48, SET_BACK + 0.02],
      [w - 0.1, height * 0.48, SET_BACK + 0.02],
      [w - 0.1, height * 0.48 + 0.14, SET_BACK + 0.02],
      [w - 0.2, height * 0.48 + 0.14, SET_BACK + 0.02],
    ],
    [0, 0, 1],
    '#2e2a26',
  );
  if (pane) {
    const glow = paneGlow(place, lit);
    const [y0, y1] = [height * 0.66, height * 0.86];
    faces.face(
      [
        [-w * 0.42, y0, SET_BACK + 0.02, 0.55, glow],
        [w * 0.42, y0, SET_BACK + 0.02, 0.55, glow],
        [w * 0.42, y1, SET_BACK + 0.02, 1, glow],
        [-w * 0.42, y1, SET_BACK + 0.02, 1, glow],
      ],
      [0, 0, 1],
      GLASS,
    );
  }
  if (step) {
    // One step up to the threshold, or two where it is high.
    const treads = rise > 0.24 ? [rise / 2, rise] : [rise];
    // The lower one is a little wider, and starts under the edge of the upper.
    treads.forEach((up, k) => {
      const lower = treads.length - 1 - k;
      const side = w + 0.25 + lower * 0.04;
      faces.box([-side, -rise - 0.25, lower ? 0.2 : -0.02], [side, up - rise - 0.02, 0.3 + lower * 0.28], step, {
        shade: y => (y < -rise ? 0.7 : 1),
      });
    });
  }
  parts.add(faces.geometry(), null, place);
}

/**
 * A chimney at `place` (the point of the roof it comes up through, and the way the building is
 * turned): a stack from `from` below that point, inside the roof, up to `top` above it, a cap that
 * stands out all round and the dark of the flue on top; with a `collar`, a course of bricks that stands out under it too.
 */
export function addChimney(
  parts,
  place,
  { size = 0.7, from = 1, top = 1.2, color = '#8e8b7f', cap = toned(color, 0.8), collar = false } = {},
) {
  const s = size / 2;
  const faces = new Faces();
  faces.box([-s, -from, -s], [s, top, s], color, { shade: y => (y < 0 ? 0.7 : 1) });
  // A course of bricks that stands out under the cap, and the sheet metal round its foot.
  if (collar) {
    faces.box([-s - 0.05, top - 0.3, -s - 0.05], [s + 0.05, top - 0.14, s + 0.05], toned(color, 1.1));
    faces.box([-s - 0.05, -from, -s - 0.05], [s + 0.05, 0.12 + s * 0.9, s + 0.05], '#7f827d');
  }
  faces.box([-s - 0.08, top, -s - 0.08], [s + 0.08, top + 0.13, s + 0.08], cap);
  faces.face(
    [
      [-s * 0.55, top + 0.137, -s * 0.55],
      [s * 0.55, top + 0.137, -s * 0.55],
      [s * 0.55, top + 0.137, s * 0.55],
      [-s * 0.55, top + 0.137, s * 0.55],
    ],
    [0, 1, 0],
    '#2b2724',
  );
  parts.add(faces.geometry(), null, place);
}

/**
 * Boards up the four corners of walls `width` by `depth` round (x, z) in the frame, from `base`
 * to `top`, in `color`: the corner posts of a timber building.
 */
export function addCornerBoards(
  parts,
  { at },
  { x = 0, z = 0, width, depth, base = 0, top, color = CREAM, size = 0.16 },
) {
  const faces = new Faces();
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [cx, cz] = [sx * (width / 2 + 0.025), sz * (depth / 2 + 0.025)];
      const [x0, x1] = [Math.min(cx, cx - sx * size), Math.max(cx, cx - sx * size)];
      const [z0, z1] = [Math.min(cz, cz - sz * size), Math.max(cz, cz - sz * size)];
      faces.box([x0, base, z0], [x1, top, z1], color, { shade: y => (y === base ? 0.9 : 0.72) });
    }
  }
  parts.add(faces.geometry(), null, at(x, 0, z));
}

/**
 * A lamp on a wall at `place`, as over a door: a small lantern under a lid on a bracket, its glass
 * lit at night, in the first turn, before the windows.
 */
export function addWallLamp(parts, place, { color = '#3a3632' } = {}) {
  const faces = new Faces();
  faces.box([-0.05, 0.04, -0.02], [0.05, 0.1, 0.24], color);
  faces.box([-0.12, 0, 0.07], [0.12, 0.05, 0.31], color);
  faces.box([-0.09, -0.21, 0.1], [0.09, 0.01, 0.28], '#b9b29a', { glow: glowOf(1, 0) });
  parts.add(faces.geometry(), null, place);
}

/**
 * A porch on a wall at `place`, the middle of its foot on the wall: a deck of boards `width` by
 * `depth`, `rise` above the ground, and over it a lean-to roof on two posts, `height` up at the
 * wall and lower by `fall` at its front. Returns the size of the box round it, as `halfX` and
 * `halfZ` and how far `out` from the wall its middle is, for the obstacle the caller gives it: a
 * car can't drive through the posts.
 */
export function addPorch(
  parts,
  place,
  {
    width = 2.6,
    depth = 1.5,
    rise = 0.3,
    height = 2.6,
    fall = 0.35,
    deck = '#bca57d',
    posts = CREAM,
    roof = '#a5503c',
  } = {},
) {
  const w = width / 2;
  const faces = new Faces();
  faces.box([-w, -rise - 0.2, -0.02], [w, 0, depth], deck, { shade: y => (y < -0.1 ? 0.62 : 1) });
  for (const side of [-1, 1]) {
    const x = side * (w - 0.12);
    faces.box([x - 0.06, 0, depth - 0.2], [x + 0.06, height - fall, depth - 0.08], posts, {
      shade: y => (y === 0 ? 0.85 : 0.7),
    });
  }
  // The roof: a slab leaning down from the wall, a little wider and deeper than the deck.
  const [x0, x1, z1] = [-w - 0.15, w + 0.15, depth + 0.2];
  const [back, front, thick] = [height, height - fall * ((depth + 0.2) / depth), 0.1];
  const slab = up => [
    [x0, back + up, -0.02],
    [x1, back + up, -0.02],
    [x1, front + up, z1],
    [x0, front + up, z1],
  ];
  const [under, over] = [slab(0), slab(thick)];
  faces.face(
    over.map(([x, y, z]) => [x, y, z, z < 0 ? 0.86 : 1]),
    [0, 1, 0],
    roof,
  );
  faces.face(
    under.map(([x, y, z]) => [x, y, z, 0.55]),
    [0, -1, 0],
    toned(roof, 0.7),
  );
  const edge = toned(roof, 0.72);
  for (const [i, j, outward] of [
    [0, 1, [0, 0, -1]],
    [1, 2, [1, 0, 0]],
    [2, 3, [0, 0, 1]],
    [3, 0, [-1, 0, 0]],
  ]) {
    faces.face([under[i], under[j], over[j], over[i]], outward, edge);
  }
  parts.add(faces.geometry(), null, place);
  return { halfX: w + 0.1, halfZ: depth / 2 + 0.1, out: depth / 2 };
}

/**
 * A weathervane at `place`, the point it stands on: a rod, the four arms of the compass and an
 * arrow turned `heading` round from the way the place faces.
 */
export function addWeathervane(parts, place, { height = 1.2, color = '#3a3632', heading = 0.7 } = {}) {
  const faces = new Faces();
  faces.box([-0.025, -0.2, -0.025], [0.025, height, 0.025], color);
  faces.box([-0.28, height * 0.55, -0.015], [0.28, height * 0.55 + 0.03, 0.015], color);
  faces.box([-0.015, height * 0.55, -0.28], [0.015, height * 0.55 + 0.03, 0.28], color);
  parts.add(faces.geometry(), null, place);
  const arrow = new Faces();
  arrow.box([-0.012, height - 0.06, -0.42], [0.012, height - 0.02, 0.42], color);
  arrow.box([-0.012, height - 0.16, -0.46], [0.012, height + 0.08, -0.26], color);
  arrow.box([-0.012, height - 0.1, 0.36], [0.012, height + 0.02, 0.46], color);
  parts.add(arrow.geometry(), null, { ...place, ry: (place.ry ?? 0) + heading });
}

/**
 * A water butt against a wall at `place`, standing on the ground there: a barrel and its lid, and a
 * pipe down to it from `pipe` up the wall behind. Returns its obstacle.
 */
export function addWaterButt(parts, place, { radius = 0.42, height = 1.05, color = '#5d7a6c', pipe = 2.6 } = {}) {
  const spot = { ...place, ...beside(place, 0, radius + 0.06) };
  return butt(parts, spot, place, { radius, height, color, pipe });
}

function butt(parts, place, wall, { radius, height, color, pipe }) {
  const barrel = shadeByHeight(new THREE.CylinderGeometry(radius, radius * 0.9, height, 10, 2), [
    [-height / 2, 0.66],
    [0, 0.95],
    [height / 2, 1],
  ]);
  parts.add(barrel, color, { ...place, y: place.y + height / 2 - 0.03 });
  parts.add(new THREE.CylinderGeometry(radius + 0.03, radius + 0.03, 0.06, 10), toned(color, 0.7), {
    ...place,
    y: place.y + height,
  });
  if (pipe > height) {
    const faces = new Faces();
    faces.box([-0.05, height - 0.02, -0.02], [0.05, pipe, 0.09], '#8d8a80');
    faces.box([-0.05, height + 0.02, 0.09], [0.05, height + 0.12, radius], '#8d8a80');
    parts.add(faces.geometry(), null, wall);
  }
  return { x: place.x, z: place.z, radius: radius + 0.1 };
}

/**
 * A stack of logs against a wall at `place`, the middle of its foot: `rows` high and `width`
 * long, their sawn ends facing out, between two stakes. Returns its obstacle.
 */
export function addLogStack(parts, place, { width = 1.8, rows = 3, color = '#7c5a3b', ends = '#c9a877' } = {}) {
  const r = 0.17;
  const count = Math.floor(width / (r * 2));
  const faces = new Faces();
  for (let row = 0; row < rows; row++) {
    const n = count - (row % 2);
    for (let k = 0; k < n; k++) {
      const [cx, cy] = [(k - (n - 1) / 2) * r * 2, r + row * r * 1.74];
      const round = z => [0, 1, 2, 3, 4, 5].map(i => [cx + Math.cos(i * 1.047) * r, cy + Math.sin(i * 1.047) * r, z]);
      const [back, front] = [round(0), round(0.5)];
      const bark = toned(color, row % 2 ? 0.88 : 1);
      faces.face(front, [0, 0, 1], ends).face(back, [0, 0, -1], bark);
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        faces.face(
          [back[i], back[j], front[j], front[i]],
          [back[i][0] + back[j][0] - 2 * cx, back[i][1] + back[j][1] - 2 * cy, 0],
          bark,
        );
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + 0.05);
    faces.box([x - 0.04, -0.2, 0.2], [x + 0.04, rows * r * 1.74 + 0.25, 0.3], TIMBER);
  }
  parts.add(faces.geometry(), null, place);
  return alongWall(place, width + 0.2, 0.5);
}

/** A bench at `place`, the middle of its back on the ground, facing out: a seat on two legs and a back rail. Returns its obstacle. */
export function addBench(parts, place, { width = 1.7, color = '#8a6446', legs = '#5f4532' } = {}) {
  const w = width / 2;
  const faces = new Faces();
  faces.box([-w, 0.42, 0.06], [w, 0.5, 0.5], color);
  faces.box([-w, 0.72, 0.02], [w, 0.92, 0.08], color);
  for (const side of [-1, 1]) {
    const x = side * (w - 0.18);
    faces.box([x - 0.05, -0.15, 0.1], [x + 0.05, 0.42, 0.46], legs, { shade: y => (y < 0 ? 0.6 : 0.9) });
    faces.box([x - 0.04, 0.45, 0.03], [x + 0.04, 0.9, 0.075], legs);
  }
  parts.add(faces.geometry(), null, place);
  return alongWall(place, width, 0.5);
}

/**
 * The double doors of a barn or a shed on a wall at `place`, the middle of their foot: boards in
 * `color` in a frame of `trim`, each leaf braced with a slanting board if `braces`, and the dark
 * line where the two meet.
 */
export function addBarnDoors(
  parts,
  place,
  { width = 4, height = 3.6, color = '#9b4533', trim = CREAM, braces = true } = {},
) {
  const w = width / 2;
  const faces = new Faces();
  framed(faces, [-w, 0.04, w, height], { frame: trim, border: 0.13, foot: 0.04 }, color, [0.92], [0.7]);
  if (braces) {
    // A board from the foot of each leaf at its hinge up to its top where the leaves meet.
    const board = 0.22;
    for (const side of [-1, 1]) {
      faces.face(
        [
          [side * w, 0.04, SET_BACK + 0.02],
          [side * (w - board), 0.04, SET_BACK + 0.02],
          [0, height, SET_BACK + 0.02],
          [side * board, height, SET_BACK + 0.02],
        ],
        [0, 0, 1],
        trim,
      );
    }
  }
  faces.face(
    [
      [-0.03, 0.04, SET_BACK + 0.027],
      [0.03, 0.04, SET_BACK + 0.027],
      [0.03, height, SET_BACK + 0.027],
      [-0.03, height, SET_BACK + 0.027],
    ],
    [0, 0, 1],
    toned(color, 0.55),
  );
  parts.add(faces.geometry(), null, place);
}

/**
 * A round window on a wall at `place`, its middle: a pane of `radius` in a ring of `frame`,
 * with one upright and one level glazing bar if `bars`.
 */
export function addRoundWindow(parts, place, { radius = 0.3, frame = CREAM, glass = GLASS, bars = true, lit } = {}) {
  const sides = 10;
  parts.add(new THREE.CylinderGeometry(radius + 0.08, radius + 0.08, 0.1, sides), frame, {
    ...place,
    rx: Math.PI / 2,
  });
  const glow = paneGlow(place, lit);
  const faces = new Faces();
  faces.face(
    Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      const up = Math.cos(a);
      return [Math.sin(a) * radius, up * radius, 0.065, 0.75 + up * 0.25, glow];
    }),
    [0, 0, 1],
    glass,
  );
  if (bars) {
    const [b, r] = [0.02, radius * 0.98];
    for (const [w, h] of [
      [b, r],
      [r, b],
    ]) {
      faces.face(
        [
          [-w, -h, 0.08],
          [w, -h, 0.08],
          [w, h, 0.08],
          [-w, h, 0.08],
        ],
        [0, 0, 1],
        frame,
      );
    }
  }
  parts.add(faces.geometry(), null, place);
}

/** A box of flowers under a window at `place` (the middle of the window): `width` long, hung just under its sill. */
export function addFlowerBox(parts, place, { width = 1, drop = 0.75, box = TIMBER, flowers = '#c8553d' } = {}) {
  const w = width / 2;
  const faces = new Faces();
  faces.box([-w, -drop - 0.2, -0.02], [w, -drop, 0.24], box, { shade: y => (y < -drop - 0.1 ? 0.75 : 1) });
  faces.box([-w + 0.04, -drop, 0.02], [w - 0.04, -drop + 0.13, 0.22], flowers);
  faces.box([-w + 0.1, -drop + 0.13, 0.05], [w - 0.3, -drop + 0.2, 0.19], '#5f8a4e');
  parts.add(faces.geometry(), null, place);
}
