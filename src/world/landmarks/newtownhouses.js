// The new town's finished homes (see NEWTOWN in layout.js): new family houses in white render with
// dark grey window frames, some with flat roofs, some with shallow or steep pitched ones in grey or
// orange tiles, a terrace of houses on the avenue and two blocks of flats with balconies in their
// garden. Their gardens are new lawns behind low fences, with young hedges, a trampoline here, a
// washing line there, bins by the gate and a car on the drive. People are about: someone mowing,
// someone hanging out the washing, a child bouncing on a trampoline, a man walking his dog round the
// flats' garden and a child on a scooter round the playground. At night most of the windows are lit,
// and smoke rises from a few chimneys.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom } from '../../core/math.js';
import { animalKit, createFlock } from '../animals.js';
import { NEWTOWN } from '../layout.js';
import { POSES, handsOf, kneesUp, lookFrom } from '../people.js';
import { FLATS_AT, LAWNS, SETBACK, houseLies, terraceUnits, townPlotAt } from '../townground.js';
import { youngCrownGeometry } from '../trees.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { createCrowd, striding, turnsOf } from './crowd.js';
import { framer } from './frame.js';
import { createSmokes } from './footkit.js';
import { Faces, toned } from './house.js';
import { handsOfPerson, inPlace, person, place } from './footfolk.js';
import {
  FRAME,
  HEDGE,
  LARCH,
  LEVEL,
  RENDER,
  RENDER_GREY,
  RENDER_WARM,
  ROOF,
  TILES,
  WHOLE_PLOTS,
} from './newtownkit.js';
import {
  DECK,
  METAL,
  addBalcony,
  addBoarding,
  addCanopy,
  addField,
  addHippedRoof,
  addLength,
  addParapet,
  addPipe,
  addPlinth,
  addRoofWindow,
  addRound,
  addSeat,
  addStack,
  addTiledRoof,
  addWalls,
  entrance,
  garageDoor,
  glazed,
  paneLight,
} from './newtownwalls.js';
import { parkedCarsSlices } from './parkedcars.js';
import { addBush } from './porthouses.js';

/** Grey concrete tiles. */
const ROOF_TILES = '#666b70';
/** What the fences between the gardens are painted or have weathered to, from house to house. */
const FENCES = ['#a5865e', '#8d8a80', '#97794f', '#7d7566', '#b1946b'];
const JOINT = '#8d877a';
const SOIL = '#6a5442';
const PAVERS = '#b7b1a5';
const BLOOMS = ['#c95d52', '#dfb54c', '#c079a4', '#e6ddcb', '#8791c9'];
/** The walked dog's coat, and how much smaller than its model it is. */
const DOG_COAT = '#a87b50';
const DOG_SCALE = 0.52;
const AWAY = { x: Infinity, z: Infinity };
const PAINTS = ['#c8ccd0', '#2f3a48', '#8e2f2b', '#e9e7e1', '#4a5b4a', '#6d7378', '#1f2328'];
const JACKETS = ['#c4553f', '#3f6688', '#6f8a4a', '#d6a64a', '#7a5a8a', '#2f3a44', '#b8b0a0'];
const TROUSERS = ['#3d4654', '#5a5f6a', '#4a4f55', '#6a5a48', '#2f3a48'];
/** A whole stride, two steps, is this long: the turn of a stride for each metre walked. */
const STRIDE = (Math.PI * 2) / 1.4;
/** How high a scooter's deck is, and how far its child's hips come down over the bent knee. */
const STEP = 0.1;
const BENT = 0.04;

/**
 * One of the town's people in their own clothes, as a call to `person` (see footfolk.js): the
 * `k`th of them, so that no two who live side by side are dressed the same.
 */
const neighbour = (k, more = {}) => ({
  jacket: JACKETS[k % JACKETS.length],
  trousers: TROUSERS[k % TROUSERS.length],
  build: k % 2 ? 'woman' : 'man',
  shirt: k % 3 !== 0,
  sleeves: k % 5 < 2 ? 'short' : 'long',
  skirt: k % 4 === 3,
  headgear: k % 4 === 1 ? 'cap' : 'none',
  hat: '#4a5560',
  ...more,
});

/** One of the town's children, the `k`th, as a call to `person`: no two of them alike either. */
const child = (k, more = {}) => ({
  build: 'youngster',
  jacket: JACKETS[(k * 3 + 3) % JACKETS.length],
  trousers: TROUSERS[(k * 2 + 4) % TROUSERS.length],
  shirt: true,
  sleeves: k % 3 ? 'short' : 'long',
  shorts: k % 2 === 0,
  hairstyle: k % 3 === 1 ? 'long' : 'short',
  headgear: k % 5 === 2 ? 'cap' : 'none',
  hat: '#c4553f',
  shoes: k % 2 ? '#e8e2d2' : '#4a5560',
  ...more,
});

/** The middle between the two hands of the person a call to `person` makes, in that person: what both hands hold is there. */
function gripOf(call) {
  const hands = handsOfPerson(call);
  // Where the models have not come, about where hands held before the waist would be.
  if (!hands.l.y) return { x: 0, y: 0.95, z: 0.3 };
  return { x: 0, y: (hands.l.y + hands.r.y) / 2, z: (hands.l.z + hands.r.z) / 2 };
}
const THUJA = new THREE.ConeGeometry(0.42, 1.8, 5);

/**
 * A plot's builder: `box(w, h, d, color, lx, y, lz, ry)` puts a box with its foot at height `y`
 * (over the town's level) in the plot's own frame, and `lay(faces)` puts in what was built in that
 * frame with the shapes of newtownwalls.js.
 */
function plotKit(plot, parts) {
  const frame = framer(plot, LEVEL);
  // Thin things are left square-edged, which costs far fewer triangles (see fine in newtownHouseSlices).
  const fine = parts.fine ?? parts;
  const box = (w, h, d, color, lx, y, lz, ry = 0) =>
    (Math.min(w, h, d) < 0.3 ? fine : parts).box(
      w,
      h,
      d,
      color,
      frame.at(lx, y + h / 2, lz, { ry: plot.rotation + ry }),
    );
  const lay = faces => parts.add(faces.geometry(), null, frame.at(0, 0, 0));
  return { frame, box, lay, at: frame.at, local: frame.local };
}

/** What the curtains are made of; some windows have none. */
const CLOTHS = ['#d8d0bd', '#c9b795', null, '#b9c0bd', '#d9c8ae', '#a98f7e'];

/** What a window of these houses has beside its size: its light, its frame, and a blind which is up in its box, half down or, now and then, right down over a dark room. */
function dressed(random, share = 0.62) {
  const down = random();
  const shade = down < 0.55 ? 0 : down < 0.88 ? 0.2 + random() * 0.35 : 1;
  const glow = paneLight(shade < 1 && random() < share, random);
  // Curtains of a cloth that goes by how far the blind is down, so that no more has to be drawn by chance.
  return { glow, frame: FRAME, shade, drapes: CLOTHS[Math.floor(down * 97) % CLOTHS.length] };
}

/** A wall round a garden, `high`, from x0 to x1 along the front at `z`, under a coping. */
function gardenWall(faces, x0, x1, z, high = 0.55) {
  faces.box([x0, -0.1, z - 0.12], [x1, high, z + 0.12], '#d2cdc1', { open: ['bottom'], shade: y => (y < 0 ? 0.7 : 1) });
  faces.box([x0 - 0.03, high, z - 0.17], [x1 + 0.03, high + 0.07, z + 0.17], '#8f918d');
}

/** A bin on the pavement side of a garden at (x, z): it widens to its lid, which falls to the front. */
function bin(faces, x, z, color) {
  const ring = (w, d, y) => [
    [x - w, y, z - d],
    [x + w, y, z - d],
    [x + w, y, z + d],
    [x - w, y, z + d],
  ];
  const [foot, head] = [ring(0.23, 0.28, 0.02), ring(0.29, 0.36, 0.95)];
  const lid = ring(0.31, 0.39, 0.96).map(([px, y, pz]) => [px, y, pz]);
  const top = ring(0.29, 0.37, 1.02).map(([px, y, pz]) => [px, pz > z ? y - 0.01 : y + 0.09, pz]);
  const ways = [
    [0, 0, -1],
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
  ];
  const dark = toned(color, 0.72);
  ways.forEach((out, i) => {
    const j = (i + 1) % 4;
    faces.face([[...foot[i], 0.72], [...foot[j], 0.72], head[j], head[i]], out, color);
    faces.face([lid[i], lid[j], top[j], top[i]], out, dark);
  });
  faces.face(foot, [0, -1, 0], color).face(head, [0, 1, 0], color);
  faces.face(lid, [0, -1, 0], dark).face(top, [0, 1, 0.2], dark);
}

/** Solar panels on the slope of a roof (see addTiledRoof), `count` side by side from `along`: dark glass in thin bright frames. */
function solarPanels(faces, { on, outward }, side, along, count, up0 = 0.34, up1 = 0.86) {
  const wide = 1.05;
  const patch = (a0, a1, u0, u1, out, color, [low, high]) =>
    faces.face(
      [
        [...on(side, u0, a0, out), low],
        [...on(side, u0, a1, out), low],
        [...on(side, u1, a1, out), high],
        [...on(side, u1, a0, out), high],
      ],
      outward(side),
      color,
    );
  const [a, b] = [along, along + wide * count];
  // One closed tray for them all, and each panel on it.
  const [foot, head] = [0.03, 0.15].map(out => [
    on(side, up0, a, out),
    on(side, up0, b, out),
    on(side, up1, b, out),
    on(side, up1, a, out),
  ]);
  const middle = foot[0].map((v, k) => (v + foot[2][k]) / 2);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    faces.face(
      [foot[i], foot[j], head[j], head[i]],
      foot[i].map((v, k) => (v + foot[j][k]) / 2 - middle[k]),
      '#9aa0a4',
    );
  }
  faces.face(head, outward(side), '#9aa0a4');
  faces.face(
    foot,
    outward(side).map(v => -v),
    '#9aa0a4',
  );
  const half = (up1 - up0) / 2;
  for (let k = 0; k < count; k++)
    for (const row of [0, 1]) {
      const u0 = up0 + half * row;
      patch(
        a + wide * k + 0.03,
        a + wide * (k + 1) - 0.03,
        u0 + 0.012,
        u0 + half - 0.012,
        0.164,
        '#2b3c58',
        [0.8, 1.15],
      );
    }
}

/** Ground laid with slabs, its top at `y`, from (x0, z0) to (x1, z1), with a joint across it every `each` metres and, where it is wide, one down the middle. */
function paved(faces, x0, x1, z0, z1, y, each) {
  faces.box([x0, 0, z0], [x1, y, z1], PAVERS, { open: ['bottom', 'back'] });
  const line = (a, b, c, d) =>
    faces.face(
      [a, b, c, d].map(([x, z]) => [x, y + 0.012, z]),
      [0, 1, 0],
      JOINT,
    );
  const t = 0.022;
  for (let z = z1 - each; z > z0 + 0.3; z -= each) line([x0, z - t], [x1, z - t], [x1, z + t], [x0, z + t]);
  if (x1 - x0 < 2) return;
  for (const x of [x0 + (x1 - x0) / 3, x1 - (x1 - x0) / 3]) line([x - t, z0], [x + t, z0], [x + t, z1], [x - t, z1]);
}

/** A garden fence from one [x, z] to another, along X or along Z: boards one over another with a gap between each two, on posts. */
function boardFence(faces, [ax, az], [bx, bz], color, high = 1.24) {
  const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
  const [x0, x1, z0, z1] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)];
  /** A piece of it between two places along it and two heights, `thick` to either side of its line. */
  const piece = (from, to, y0, y1, thick, tint, open) =>
    alongX
      ? faces.box([from, y0, z0 - thick], [to, y1, z0 + thick], tint, { open })
      : faces.box([x0 - thick, y0, from], [x0 + thick, y1, to], tint, { open });
  const [start, end] = alongX ? [x0, x1] : [z0, z1];
  const rows = 4;
  const each = (high - 0.1) / rows;
  for (let k = 0; k < rows; k++)
    piece(
      start + 0.03,
      end - 0.03,
      0.08 + each * k,
      0.08 + each * (k + 1) - 0.035,
      0.018,
      toned(color, [0.86, 1.02, 0.94, 1.08][k]),
    );
  const posts = Math.max(1, Math.round((end - start) / 4.2));
  for (let k = 0; k <= posts; k++) {
    const at = Math.min(end - 0.05, Math.max(start + 0.05, start + ((end - start) * k) / posts));
    // Those along Z a little thinner, for where two fences share a corner.
    const half = alongX ? 0.05 : 0.04;
    piece(at - half, at + half, 0, high + half + 0.02, half, toned(color, 0.78), ['bottom']);
  }
}

/** A clipped hedge from x0 to x1 along `z`, or from z0 to z1 along X where `turned`: its top and its sides a little uneven from one bush to the next. */
function hedge(faces, from, to, line, { high = 0.9, thick = 0.3, turned = false }) {
  const count = Math.max(2, Math.round((to - from) / 1.3));
  const rib = k => {
    const at = from + ((to - from) * k) / count;
    const [h, t] = [high * (0.93 + ((k * 5) % 4) * 0.04), thick * (0.9 + ((k * 3) % 4) * 0.07)];
    const spot = (off, y, shade) => (turned ? [line + off, y, at, shade] : [at, y, line + off, shade]);
    return [spot(-t, 0, 0.62), spot(-t * 0.86, h, 1), spot(t * 0.86, h, 1), spot(t, 0, 0.62)];
  };
  const way = (a, b) => (turned ? [a, b, 0] : [0, b, a]);
  for (let k = 0; k < count; k++) {
    const [a, b] = [rib(k), rib(k + 1)];
    const tint = toned(HEDGE, 0.94 + ((k * 7) % 5) * 0.045);
    faces.face([a[0], a[1], b[1], b[0]], way(-1, 0.1), tint).face([a[3], a[2], b[2], b[3]], way(1, 0.1), tint);
    faces.face([a[1], a[2], b[2], b[1]], [0, 1, 0], toned(tint, 1.16));
  }
  for (const [end, out] of [
    [rib(0), -1],
    [rib(count), 1],
  ])
    faces.face(end, turned ? [0, 0, out] : [out, 0, 0], HEDGE);
}

/** A family house on its plot, in one of six styles, with its garden. */
function* house(plot, parts, random, chimneys, people) {
  const kit = plotKit(plot, parts);
  const { box } = kit;
  const faces = new Faces();
  const { depth, style } = plot;
  // The drive is on one side, the house beside it, set back behind its front garden.
  const { side, half, bw, bd, hx, doorX, gx } = houseLies(plot);
  const setback = SETBACK + random() * 1.5;
  const front = -setback;
  const back = front - bd;
  const mid = (front + back) / 2;
  const two = style === 0 || style === 3 || style === 5;
  const wall = style === 2 ? RENDER_WARM : style === 3 ? RENDER_GREY : RENDER;
  const base = 0.22;
  const storey = 2.9;
  const top = base + (two ? storey * 2 : storey) + (style === 4 ? 0.25 : 0);
  const walls = { x: hx, z: mid, width: bw, depth: bd };
  const pane = (u, v, w, h, more = {}) => glazed(u, v, w, h, { ...dressed(random), ...more });
  // The front: the door in a recess lined with larch, tall windows beside it, and upstairs where there is a floor.
  const at = (n, k, room = bw - 3.6) => -side * (bw / 2) + side * (0.35 + room * ((k + 0.5) / n));
  const openings = {
    front: [
      entrance(doorX, base + 0.03, 2.3, 2.45, {
        color: '#4b5157',
        frame: FRAME,
        side: -side,
        jamb: LARCH,
        glow: paneLight(random() < 0.7, random),
      }),
    ],
    back: [pane(-side * 0.8, base + 0.05, 3.6, 2.3, { bars: [0.5], deep: 0.22 })],
    left: [],
    right: [],
  };
  if (style === 0)
    openings.front.push(
      pane(at(1, 0) - side * 0.7, base + 0.05, 3, 2.3, { bars: [0.5] }),
      pane(at(1, 0) + side * 2.1, base + 1.05, 1, 1.3),
    );
  else if (style === 4) openings.front.push(pane(at(1, 0), base + 0.6, 4.4, 1.85, { bars: [0.33, 0.67] }));
  else if (style === 1) openings.front.push(pane(side * 0.7, base + 0.6, 1.8, 1.75, { bars: [0.5] }));
  else for (const k of [0, 1]) openings.front.push(pane(at(2, k), base + 0.75, 1.8, 1.6, { bars: [0.5] }));
  if (two) {
    const v = base + storey + 0.85;
    if (style === 0)
      openings.front.push(pane(at(2, 0), v, 2.2, 1.45, { bars: [0.5] }), pane(at(2, 1), v, 2.2, 1.45, { bars: [0.5] }));
    else for (const k of [0, 1]) openings.front.push(pane(at(2, k), v, 1.8, 1.4, { bars: [0.5] }));
    openings.back.push(pane(-side * 2.6, v, 2.2, 1.4, { bars: [0.5] }), pane(side * 1.6, v, 1.2, 1.4));
  }
  for (const end of ['left', 'right']) {
    openings[end].push(pane(end === 'left' ? 1.4 : -1.4, base + 0.9, 1.3, 1.3));
    if (two && style !== 5) openings[end].push(pane(end === 'left' ? 1.4 : -1.4, base + storey + 0.85, 1.3, 1.3));
  }
  addPlinth(faces, { ...walls, high: base });
  // Boards over the door, up to the eaves or the capping.
  const cladding = plot.id % 3 === 1 ? '#6f757a' : LARCH;
  const boards = [doorX - 1.15, base + 2.56, doorX + 1.15, top - (style === 0 || style === 4 ? 0.02 : 0.1)];
  if (two) addBoarding(faces, 'front', walls, boards, cladding);
  const gabled = style === 2 || style === 5;
  const ridge = top + (style === 2 ? 4.2 : 3.4);
  let roof = null;
  yield 'houses';
  if (style === 1) {
    // A bungalow on an L, under a hipped roof of tiles, its living room under a flat one.
    addWalls(faces, { ...walls, base: 0.02, top, color: wall, openings, eaves: true });
    addHippedRoof(faces, { ...walls, eave: top, color: plot.id % 2 ? TILES : ROOF_TILES });
    const wing = { x: hx - side * (bw / 2 - 2.02), z: front + 1.5, width: 4.2, depth: 3 };
    addPlinth(faces, { ...wing, high: base });
    addWalls(faces, {
      ...wing,
      base: 0.02,
      top: top - 0.32,
      color: wall,
      lid: DECK,
      openings: { front: [pane(0, base + 0.45, 2.8, 2, { bars: [0.5] })] },
    });
    addParapet(faces, { ...wing, y: top - 0.32, high: 0.2, color: wall });
  } else if (gabled) {
    // A steep gable along the street, grey or orange, with the attic lived in.
    for (const end of ['left', 'right']) openings[end].push(pane(0, top + 0.75, 1.5, 1.4, { bars: [0.5] }));
    addWalls(faces, { ...walls, base: 0.02, top, color: wall, openings, ridge, along: 'x', eaves: true });
    yield 'houses';
    roof = addTiledRoof(faces, {
      ...walls,
      eave: top,
      ridge,
      along: 'x',
      color: style === 2 ? ROOF_TILES : TILES,
      trim: '#e9e5da',
      random,
    });
    const attic = () => paneLight(random() < 0.6, random);
    if (style === 5) {
      // A dormer in the middle of the front, under a flat roof of its own.
      const dormer = { x: hx, z: front - 1.5, width: 2.6, depth: 2.5 };
      addWalls(faces, {
        ...dormer,
        base: top + 0.02,
        top: top + 1.85,
        color: wall,
        openings: { front: [pane(0, top + 0.62, 1.7, 1.05, { bars: [0.5] })] },
      });
      addCanopy(faces, [hx - 1.5, front - 2.95], [hx + 1.5, front + 0.05], top + 1.85, {
        thick: 0.18,
        color: ROOF,
        under: '#d9d4c8',
      });
      for (const l of [-3.6, 3.6]) addRoofWindow(faces, roof, 1, l, 0.3, 0.56, 1, attic(), FRAME);
    } else for (const l of [-3.2, 0, 3.2]) addRoofWindow(faces, roof, 1, l, 0.28, 0.5, 1.05, attic(), FRAME);
    if (plot.id % 2) solarPanels(faces, roof, -1, -2.4, 5);
    else for (const l of [-2.4, 2.4]) addRoofWindow(faces, roof, -1, l, 0.28, 0.5, 1.05, attic(), FRAME);
  } else if (style === 3) {
    // Two storeys under a single slope of sheet metal, rising to the back.
    const rise = 1.2;
    addWalls(faces, { ...walls, base: 0.02, top, color: wall, openings, rise, eaves: true });
    yield 'houses';
    const [over, tilt] = [0.5, rise / bd];
    const y = l => top + (bd / 2 - l) * tilt;
    const [low, high] = [bd / 2 + over, -bd / 2 - over];
    addLength(
      faces,
      [
        [low, y(low)],
        [low, y(low) + 0.22],
        [high, y(high) + 0.22],
        [high, y(high)],
      ],
      [FRAME, ROOF, FRAME, '#d9d4c8'],
      -bw / 2 - 0.4,
      bw / 2 + 0.4,
      { along: 'x', x: hx, z: mid, shades: [[1], [0.95, 1.05], [1], [0.7]], ends: FRAME },
    );
    // The seams between its sheets, standing up a little.
    const seams = 14;
    for (let k = 0; k <= seams; k++) {
      const x = hx - bw / 2 - 0.32 + ((bw + 0.64) * k) / seams;
      const ring = (l, out) => [
        [x - 0.035, y(l) + 0.215, mid + l],
        [x + 0.035, y(l) + 0.215, mid + l],
        [x, y(l) + 0.215 + out, mid + l],
      ];
      const [a, b] = [ring(low - 0.02, 0.07), ring(high + 0.02, 0.07)];
      faces
        .face([a[0], a[2], b[2], b[0]], [-1, 0.4, 0], ROOF)
        .face([a[1], a[2], b[2], b[1]], [1, 0.4, 0], toned(ROOF, 1.1));
      faces.face([a[0], a[1], b[1], b[0]], [0, -1, 0], ROOF).face(a, [0, 0, 1], ROOF).face(b, [0, 0, -1], ROOF);
    }
    addRound(
      faces,
      [
        [0, 0],
        [0.12, 0],
        [0.12, 0.12],
        [0, 0.12],
      ].map(([a, h]) => [a, y(low) + 0.04 + h]),
      [METAL, METAL, toned(METAL, 0.5), METAL],
      { x: hx, z: mid + low + 0.07, width: bw + 0.5, depth: 0.02 },
    );
  } else {
    // Flat roofs behind a capped parapet: a cube of two storeys, or a long single storey.
    addWalls(faces, { ...walls, base: 0.02, top, color: wall, lid: DECK, openings });
    addParapet(faces, { ...walls, y: top, high: 0.32, color: wall });
    if (style === 0) {
      // What stands on it: a skylight, and the outside part of the heating.
      faces.box([hx - 1.2, top, mid - 0.7], [hx + 0.2, top + 0.42, mid + 0.7], '#d9dad6');
      faces.box([hx + side * 3, top, back + 1], [hx + side * 3 + 1.1, top + 0.9, back + 1.5], '#c9ccca');
    }
  }
  // Rain runs down at the two corners away from the door.
  if (style !== 4 && style !== 0)
    for (const w of ['front', 'back'])
      addPipe(faces, w, walls, (w === 'front' ? -side : side) * (bw / 2 - 0.12), top - 0.05);
  // A slab over the door, and a step before it.
  addCanopy(faces, [hx + doorX - 1.3, front - 0.03], [hx + doorX + 1.3, front + 1.15], base + 2.52, {
    thick: 0.16,
    color: FRAME,
  });
  faces.box([hx + doorX - 1.25, -0.05, front - 0.02], [hx + doorX + 1.25, 0.14, front + 1.1], '#c5c0b4', {
    open: ['bottom'],
  });
  // A flue or a stack on some, with smoke from it.
  if (style !== 1 && random() < 0.6) {
    const [x, z] = [hx + side * bw * 0.25, gabled ? mid - 0.9 : back + 1.4];
    const tip = gabled ? ridge + 0.75 : top + (style === 3 ? 2.1 : 1.3);
    if (gabled) addStack(faces, x, z, top + 1, tip, '#d5cfc0');
    const p = kit.at(x, 0, z);
    if (!gabled) {
      parts.add(new THREE.CylinderGeometry(0.13, 0.13, tip - top + 0.3, 8), '#b9bcbd', {
        ...p,
        y: LEVEL + (tip + top - 0.3) / 2,
      });
      parts.add(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 8), '#8d9091', { ...p, y: LEVEL + tip + 0.06 });
    }
    chimneys.push({ x: p.x, y: LEVEL + tip + 0.4, z: p.z });
  }
  // The garage or carport beside the house, the drive to it and a car on it.
  if (style === 4 || style === 1) {
    for (const x of [-1.85, 1.85])
      for (const z of [front - 0.35, front - 5.7])
        faces.box([gx + x - 0.07, 0, z - 0.07], [gx + x + 0.07, 2.5, z + 0.07], FRAME);
    addCanopy(faces, [gx - 2.05, front - 6.2], [gx + 2.05, front + 0.1], 2.5, { thick: 0.24, color: FRAME });
    const store = { x: gx, z: front - 5.3, width: 3.5, depth: 0.7 };
    faces.box([gx - 1.75, 0.02, front - 5.65], [gx + 1.75, 2.44, front - 5], RENDER_GREY);
    addBoarding(faces, 'front', store, [-1.72, 0.06, 1.72, 2.4], LARCH);
  } else {
    const garage = { x: gx, z: front - 3.3, width: 3.8, depth: 6 };
    addPlinth(faces, { ...garage, high: 0.12 });
    addWalls(faces, {
      ...garage,
      base: 0.02,
      top: 2.7,
      color: wall,
      lid: DECK,
      openings: { front: [garageDoor(0, 0.08, 2.9, 2.2, { frame: FRAME })] },
    });
    addParapet(faces, { ...garage, y: 2.7, high: 0.22, color: wall });
  }
  paved(faces, gx - 1.7, gx + 1.7, -setback, 0.2, 0.06, 1.25);
  paved(faces, hx + doorX - 0.7, hx + doorX + 0.7, -setback + 0.9, 0, 0.05, 0.8);
  parts.cars.park(PAINTS[(plot.id * 3 + style) % PAINTS.length], (plot.id + style) % 3, {
    ...kit.local(gx, -2.8 - random() * 1.5),
    y: LEVEL + 0.05,
    heading: plot.rotation,
  });
  // The fence round the garden: a low wall along the front, open at the drive and the path, and
  // boards on posts down the sides and across the back, one fence between two neighbours.
  let segments = [[-half + 0.15, half - 0.15]];
  for (const [a, b] of [
    [gx - 1.9, gx + 1.9],
    [hx + doorX - 0.8, hx + doorX + 0.8],
  ]) {
    segments = segments.flatMap(([s, e]) => [
      [s, Math.min(e, a)],
      [Math.max(s, b), e],
    ]);
  }
  for (const [a, b] of segments.filter(([s, e]) => e - s > 0.4)) gardenWall(faces, a, b, -0.3);
  const beyond = (lx, lz) => {
    const p = kit.local(lx, lz);
    const next = townPlotAt(p.x, p.z)?.plot;
    return next && LAWNS.has(next.kind) ? next : null;
  };
  const tint = FENCES[plot.id % FENCES.length];
  yield 'houses';
  boardFence(faces, [-half + 0.06, -0.55], [-half + 0.06, -depth + 0.13], tint);
  yield 'houses';
  if (!beyond(half + 1, -5)) boardFence(faces, [half - 0.06, -0.55], [half - 0.06, -depth + 0.13], tint);
  if (!(beyond(0, -depth - 1)?.id < plot.id)) boardFence(faces, [-half, -depth + 0.06], [half, -depth + 0.06], tint);
  // Young thujas along the back fence, no two quite of a height.
  for (let x = -half + 1.2, k = plot.id; x < half - 1; x += 1.3, k += 3) {
    const tall = 0.8 + ((k * 7) % 5) * 0.1;
    parts.add(THUJA, k % 4 ? HEDGE : '#5d7a40', { ...kit.at(x, 0.9 * tall, -depth + 0.7), sy: tall });
  }
  // Bins by the gate.
  ['#5c6166', '#3f6ea8', '#d4b23a'].forEach((color, k) => {
    bin(faces, (side > 0 ? gx - 2.6 : gx + 2.6) - side * k * 0.7, -1.1, color);
  });
  // The back garden: a trampoline, a washing line, a sandpit or a shed, a terrace with a table.
  const garden = back - 2;
  const room = garden - (-depth + 2);
  box(Math.min(5, bw - 1), 0.12, 3.2, PAVERS, hx, 0, back - 1.6);
  box(1.6, 0.06, 0.9, '#d8d4c8', hx + 0.5, 0.75, back - 1.6);
  box(0.1, 0.72, 0.1, FRAME, hx + 0.5, 0.06, back - 1.6);
  for (const z of [-0.75, 0.75]) {
    box(1.4, 0.06, 0.36, LARCH, hx + 0.5, 0.48, back - 1.6 + z);
    for (const x of [-0.55, 0.55]) box(0.06, 0.4, 0.3, FRAME, hx + 0.5 + x, 0.1, back - 1.6 + z);
  }
  if (room > 6) {
    const pick = (plot.id * 7 + style) % 4;
    const gz = garden - room * 0.5;
    if (pick === 0 || pick === 2) trampoline(parts, kit, hx - side * 2, gz, people, random);
    yield 'houses';
    if (pick === 1 || pick === 2) washingLine(parts, kit, hx + side * 2.5, gz - 1.5, people, random);
    if (pick === 3) {
      const shed = { x: -side * (half - 2), z: -depth + 2.2, width: 2.4, depth: 2 };
      faces.box([shed.x - 1.2, 0, shed.z - 1], [shed.x + 1.2, 2.1, shed.z + 1], toned(LARCH, 0.86));
      addBoarding(faces, 'front', shed, [-1.17, 0.02, 1.17, 2.08], LARCH);
      addCanopy(faces, [shed.x - 1.4, shed.z - 1.2], [shed.x + 1.4, shed.z + 1.35], 2.1, { thick: 0.12, color: FRAME });
      box(2.2, 0.25, 2.2, '#d8c9a0', hx + side * 2, 0, gz);
    }
    if (pick === 3 && plot.id % 2 === 0) {
      // A child in the sandpit, knees up.
      const small = child(plot.id, { pose: kneesUp, grounded: false });
      place(parts, person(small).geometry(), {
        ...kit.local(hx + side * 2, gz - 0.2),
        y: LEVEL + 0.25,
        ry: plot.rotation + 2.4 * side,
      });
    }
    if (random() < 0.35) {
      // Someone mowing the new lawn, both hands on the mower's handle.
      const who = neighbour(plot.id, { pose: POSES.hold });
      const stood = { ...kit.local(hx - side * 1, gz + 2.5), y: LEVEL, ry: plot.rotation + 0.7 };
      place(parts, person(who).geometry(), stood);
      const grip = gripOf(who);
      const m = inPlace({ x: 0, y: 0.2, z: grip.z + 0.85 }, stood);
      parts.box(0.6, 0.35, 0.8, '#5d9a48', { ...m, ry: stood.ry });
      // Its handle, from the top of the mower up to the hands.
      parts.beam({ ...m, y: LEVEL + 0.3 }, inPlace(grip, stood), 0.05, '#333333');
    }
  }
  // A bed of flowers and low shrubs along the wall under the front windows of some.
  if (style % 2 === 0) {
    const [x, long] = [hx + at(1, 0), bw - 4.6];
    faces.box([x - long / 2, 0, front + 0.05], [x + long / 2, 0.1, front + 0.85], SOIL, { open: ['bottom', 'back'] });
    const count = Math.max(3, Math.round(long / 0.8));
    for (let k = 0; k < count; k++) {
      const bloom = (k + plot.id) % 3;
      const color = bloom ? BLOOMS[(plot.id + bloom) % BLOOMS.length] : '#64834a';
      const [r, high] = [0.3 + ((k * 5 + plot.id) % 4) * 0.03, 0.4 + ((k * 3 + plot.id) % 4) * 0.09];
      addBush(faces, x - long / 2 + (long * (k + 0.5)) / count, 0.06, front + 0.44, r, high, color, k);
    }
  }
  kit.lay(faces);
}

/** A round trampoline with a net round it, and sometimes a child on it, who bounces (see update). */
function trampoline(parts, kit, lx, lz, people, random) {
  const { at } = kit;
  const c = at(lx, 0, lz);
  parts.add(new THREE.CylinderGeometry(1.8, 1.8, 0.08, 12), '#2a2d30', { x: c.x, y: LEVEL + 0.8, z: c.z });
  parts.add(new THREE.TorusGeometry(1.85, 0.07, 3, 12), '#3d6ea8', {
    x: c.x,
    y: LEVEL + 0.84,
    z: c.z,
    rx: Math.PI / 2,
  });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const [x, z] = [c.x + Math.cos(a) * 1.85, c.z + Math.sin(a) * 1.85];
    parts.add(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 3), '#55595c', { x, y: LEVEL + 1.3, z });
  }
  parts.add(new THREE.TorusGeometry(1.85, 0.04, 3, 12), '#55595c', { x: c.x, y: LEVEL + 2.6, z: c.z, rx: Math.PI / 2 });
  if (random() < 0.7) people.bouncers.push({ x: c.x, y: LEVEL + 0.84, z: c.z, phase: random() * 6 });
}

/** A rotary washing line with clothes pegged out, and sometimes someone hanging out more. */
function washingLine(parts, kit, lx, lz, people, random) {
  const c = kit.at(lx, 0, lz);
  parts.add(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 5), '#9ea3a6', { x: c.x, y: LEVEL + 0.95, z: c.z });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.3;
    parts.box(2.6, 0.03, 0.03, '#d0d3d4', {
      x: c.x + Math.cos(a) * 1.3,
      y: LEVEL + 1.85,
      z: c.z + Math.sin(a) * 1.3,
      ry: -a,
    });
  }
  const colors = ['#f1efe8', '#7fa3c4', '#e0b0b8', '#f3df8a', '#9cbf8a'];
  // The clothes hang from the arms themselves, their tops on the line.
  for (let k = 0; k < 6; k++) {
    const a = ((k % 4) / 4) * Math.PI * 2 + 0.3;
    const r = [0.8, 1.5, 0.8, 1.5, 1.7, 0.7][k];
    parts.box(0.5, 0.55, 0.018, colors[k % colors.length], {
      x: c.x + Math.cos(a) * r,
      y: LEVEL + 1.58,
      z: c.z + Math.sin(a) * r,
      ry: -a,
    });
  }
  if (random() < 0.5) {
    // Coming to the line with the basket of washing in both hands.
    const k = people.washers++;
    const who = neighbour(k * 2 + 1, {
      jacket: ['#c98a6a', '#8fa9b8', '#b8b0a0', '#a8607a'][k % 4],
      build: k % 3 === 2 ? 'man' : 'woman',
      shirt: true,
      headgear: 'none',
      pose: POSES.hold,
    });
    const stood = { ...kit.local(lx + 1.2, lz + 1.4), y: LEVEL, ry: kit.frame.rotation + 3.6 };
    place(parts, person(who).geometry(), stood);
    const grip = gripOf(who);
    parts.box(0.5, 0.25, 0.35, '#e8e2d2', { ...inPlace({ ...grip, z: grip.z + 0.1 }, stood), ry: stood.ry });
  }
}

/** A terrace of houses along the avenue, two storeys under flat roofs, each a little different, with its own garden front and back. */
function* terrace(plot, parts, random, chimneys) {
  const kit = plotKit(plot, parts);
  const { box } = kit;
  const units = terraceUnits(plot);
  const count = units.length;
  const bd = 9.5;
  const colors = [RENDER, RENDER_GREY, RENDER_WARM, RENDER, '#d9d4c8', RENDER_GREY];
  const pane = (u, v, w, h, more = {}) => glazed(u, v, w, h, { ...dressed(random), ...more });
  for (let k = 0; k < count; k++) {
    const faces = new Faces();
    const { x, unit, front: f, door } = units[k];
    // The taller ones stand a little higher than their neighbours, so each has a parapet of its own.
    const top = 6.15 + (k % 2) * 0.35;
    const walls = { x, z: f - bd / 2, width: unit, depth: bd };
    const openings = {
      front: [
        entrance(door, 0.18, 2.3, 2.45, {
          color: ['#4b5157', '#7d3f36', '#4f6272'][k % 3],
          frame: FRAME,
          side: -1,
          jamb: k % 2 ? LARCH : '#8b9097',
          glow: paneLight(random() < 0.7, random),
        }),
        pane(-3.9, 0.95, 2, 1.55, { bars: [0.5] }),
        pane(0, 0.2, 3, 2.35, { bars: [0.5] }),
        pane(-3.9, 3.85, 2, 1.5, { bars: [0.5] }),
        pane(0, 3.85, 3, 1.5, { bars: [0.33, 0.67] }),
      ],
      back: [
        pane(1.6, 0.2, 3.8, 2.35, { bars: [0.5] }),
        pane(-3.2, 0.95, 1.8, 1.5, { bars: [0.5] }),
        pane(3, 3.85, 1.9, 1.5, { bars: [0.5] }),
        pane(-2.4, 3.85, 1.9, 1.5, { bars: [0.5] }),
      ],
    };
    if (k === 0) openings.left = [pane(0, 3.85, 1.4, 1.4)];
    if (k === count - 1) openings.right = [pane(0, 3.85, 1.4, 1.4)];
    addPlinth(faces, { ...walls, high: 0.17, out: 0.02 + (k % 2) * 0.025 });
    yield 'houses';
    addWalls(faces, { ...walls, base: 0.02, top, color: colors[k], lid: DECK, openings });
    addParapet(faces, { ...walls, y: top, high: 0.3, color: colors[k] });
    addBoarding(faces, 'front', walls, [door - 1.15, 2.72, door + 1.15, top - 0.02], k % 2 ? LARCH : '#8b9097');
    addCanopy(faces, [x + door - 1.3, f - 0.03], [x + door + 1.3, f + 1.1], 2.66, { thick: 0.15, color: FRAME });
    faces.box([x + door - 1.25, -0.05, f - 0.02], [x + door + 1.25, 0.12, f + 1], '#c5c0b4', { open: ['bottom'] });
    addPipe(faces, 'front', walls, -unit / 2 + 0.2, top + 0.05);
    // Two rows of solar panels lying back on the roof of every third.
    if (k % 3 === 2)
      for (const z of [-2.4, 0.2])
        addLength(
          faces,
          [
            [0, 0.1],
            [0.9, 0.1],
            [0, 0.55],
          ].map(([a, y]) => [a, top + y - 0.09]),
          ['#9aa0a4', '#2b3c58', '#9aa0a4'],
          -4,
          2.6,
          { along: 'x', x, z: f - bd / 2 + z, shades: [[0.6], [0.85, 1.15], [0.7]] },
        );
    // The flags from the door out to the pavement, bins in a little shelter, a low hedge between the front gardens.
    paved(faces, x + door - 0.7, x + door + 0.7, f + 1, 0, 0.05, 0.8);
    faces.box([x - unit / 2 + 0.3, 0, -1.5], [x - unit / 2 + 1.9, 1.2, -0.6], '#8b9097', {
      shade: y => (y < 0.1 ? 0.8 : 1),
    });
    addCanopy(faces, [x - unit / 2 + 0.22, -1.58], [x - unit / 2 + 1.98, -0.5], 1.2, { thick: 0.08, color: FRAME });
    if (k > 0) hedge(faces, -5.8, -0.6, x - unit / 2, { high: 0.8, thick: 0.26, turned: true });
    // Fences between the back gardens and along the back.
    if (k > 0) boardFence(faces, [x - unit / 2, f - bd - 0.05], [x - unit / 2, -plot.depth + 0.1], FENCES[k % 3]);
    if (k % 3 === 1) {
      const at = kit.at(x + 1, 0, f - bd / 2 - 2);
      chimneys.push({ ...at, y: LEVEL + top + 1.4 });
      parts.add(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8), '#b9bcbd', { x: at.x, y: LEVEL + top + 0.5, z: at.z });
    }
    if (k % 2 === 0) {
      paved(faces, x - 2.25, x + 2.65, -3.85, -1.35, 0.05, 1.25);
      parts.cars.park(PAINTS[(k * 5 + 1) % PAINTS.length], k % 3, {
        ...kit.local(x + 0.2, -2.6),
        y: LEVEL + 0.05,
        heading: plot.rotation + Math.PI / 2,
      });
    }
    kit.lay(faces);
  }
  const round = new Faces();
  const edge = plot.width / 2 - 0.05;
  boardFence(round, [-edge, -plot.depth + 0.06], [edge, -plot.depth + 0.06], FENCES[1]);
  for (const x of [-edge, edge]) boardFence(round, [x, -0.4], [x, -plot.depth + 0.1], FENCES[1]);
  kit.lay(round);
}

/** The second colour of each block of flats, on its ground floor and in fields between its windows. */
const FLATS = [
  { wall: RENDER_WARM, field: '#b9805a', rail: '#b98b5c', slats: 4 },
  { wall: RENDER, field: '#8d989c', rail: '#a9c2c6', slats: 0 },
];

/** Two blocks of flats of four storeys with balconies, in a garden with paths, benches and a sandpit. */
function* flats(plot, parts, random) {
  const kit = plotKit(plot, parts);
  const { box } = kit;
  const { front, back } = FLATS_AT;
  const [bw, bd, storey, floors] = [FLATS_AT.half * 2, front - back, 3, 4];
  const mid = (front + back) / 2;
  const pane = (u, v, w, h, more = {}) => glazed(u, v, w, h, { ...dressed(random, 0.6), ...more });
  for (const [n, x] of [-FLATS_AT.x, FLATS_AT.x].entries()) {
    const faces = new Faces();
    const { wall, field, rail, slats } = FLATS[n];
    const top = storey * floors + 0.25;
    const walls = { x, z: mid, width: bw, depth: bd };
    const openings = { front: [], back: [], left: [], right: [] };
    // The entrance in the middle of the front, the stairs behind a tall window over it.
    openings.front.push(
      entrance(0, 0.03, 2.9, 2.55, {
        color: '#5b6268',
        frame: FRAME,
        leaf: 1.15,
        side: 1,
        deep: 1,
        jamb: field,
        glow: paneLight(true, random),
      }),
    );
    openings.front.push(
      glazed(0, 3.7, 1.5, 7.7, {
        glow: paneLight(true, random),
        frame: FRAME,
        bars: [0.5],
        rail: 0.34,
        deep: 0.2,
        sill: true,
      }),
    );
    for (let f = 0; f < floors; f++) {
      const y = f * storey + 0.3;
      for (const k of [-2, -1, 1, 2]) {
        const u = k * 4.9 - Math.sign(k) * 0.4;
        // A door onto a balcony where there is one, a window elsewhere.
        const outer = Math.abs(k) === 2;
        openings.front.push(
          outer && f > 0 ? pane(u, y + 0.03, 2.3, 2.3, { bars: [0.5] }) : pane(u, y + 0.85, 2, 1.55, { bars: [0.5] }),
        );
        openings.back.push(pane(-u, y + 0.03, 2.3, 2.3, { bars: [0.5] }));
        const balcony = { wide: 3.4, deep: 1.5, color: rail, slats };
        yield 'houses';
        if (f > 0) {
          addBalcony(faces, 'back', walls, -u, y, balcony);
          if (outer) addBalcony(faces, 'front', walls, u, y, { ...balcony, wide: 3, deep: 1.3 });
          // Boxes of flowers hung on the rails of some.
          if (outer && (f + k + n) % 2) flowerBox(faces, x + u, y + 0.78, front + 1.36, 1, f + k + n);
          if ((f * 3 + k + n) % 3 === 1) flowerBox(faces, x + u, y + 0.78, back - 1.56, -1, f + k);
        } else {
          box(3.4, 0.12, 2.6, '#bdb6a6', x + u, 0, back - 1.3);
        }
      }
      for (const end of ['left', 'right']) openings[end].push(pane(0, y + 0.85, 1.4, 1.5));
    }
    addPlinth(faces, { ...walls, high: 0.24 });
    yield 'houses';
    addWalls(faces, { ...walls, base: 0.02, top, color: wall, lid: DECK, openings });
    addParapet(faces, { ...walls, y: top, high: 0.4, color: wall });
    // Fields of the second colour, between the two windows of each pair on the upper floors.
    for (const [w, s] of [
      ['front', 1],
      ['back', -1],
    ])
      for (const side of [-1, 1])
        for (let f = 0; f < floors; f++) {
          const u = side * 6.95;
          addField(faces, w, walls, [s * u - 1.1, f * storey + 1.15, s * u + 1.1, f * storey + 2.7], field);
        }
    // The head of the lift, a skylight, and the slab over the entrance on its two posts.
    const lift = { x: x + 6, z: mid, width: 3.5, depth: 3 };
    addWalls(faces, { ...lift, base: top + 0.01, top: top + 1.9, color: '#8b9097', lid: DECK });
    yield 'houses';
    addParapet(faces, { ...lift, y: top + 1.9, high: 0.14, color: '#8b9097' });
    faces.box([x - 6, top, mid - 0.8], [x - 4.4, top + 0.5, mid + 0.8], '#d9dad6');
    addCanopy(faces, [x - 1.9, front - 0.03], [x + 1.9, front + 1.9], 2.72, { thick: 0.2, color: FRAME });
    for (const side of [-1, 1])
      faces.box([x + side * 1.7 - 0.05, 0, front + 1.65], [x + side * 1.7 + 0.05, 2.74, front + 1.75], FRAME);
    kit.lay(faces);
  }
  // The garden between them and round them: paths of pavers, benches, young trees, a bin store.
  const garden = new Faces();
  for (const x of [-FLATS_AT.x, FLATS_AT.x]) paved(garden, x - 1, x + 1, front - 0.1, 0.1, 0.05, 1);
  box(plot.width - 4, 0.045, 1.8, PAVERS, 0, 0, front + 2);
  paved(garden, -1.5, 1.5, -plot.depth + 2, -2, 0.055, 1);
  box(plot.width - 4, 0.045, 1.8, PAVERS, 0, 0, -plot.depth + 3);
  yield 'houses';
  for (const z of [front - 2.5, back + 3]) for (const x of [-2.6, 2.6]) addSeat(garden, x, z, x < 0 ? 1 : -1);
  sandpit(garden, -4.6, mid, 3);
  const store = { x: plot.width / 2 - 4.5, z: -plot.depth + 3.5, width: 6, depth: 2.2 };
  garden.box([store.x - 3, 0, store.z - 1.1], [store.x + 3, 1.75, store.z + 1.1], '#7d8388', {
    shade: y => (y < 0.1 ? 0.8 : 1),
  });
  addBoarding(garden, 'front', store, [-2.97, 0.06, 2.97, 1.72], LARCH, { wide: 0.5 });
  addCanopy(garden, [store.x - 3.2, store.z - 1.3], [store.x + 3.2, store.z + 1.35], 1.75, {
    thick: 0.12,
    color: FRAME,
  });
  yield 'houses';
  for (const x of [-plot.width / 2 + 0.05, plot.width / 2 - 0.05])
    boardFence(garden, [x, -0.4], [x, -plot.depth + 0.1], FENCES[3], 1.1);
  boardFence(garden, [-plot.width / 2, -plot.depth + 0.06], [plot.width / 2, -plot.depth + 0.06], FENCES[3], 1.1);
  for (const [x, z] of [
    [-6, front - 1],
    [6, front - 1],
    [-6, back + 2],
    [6, back + 2],
  ]) {
    const p = kit.at(x, 0, z);
    parts.add(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 5), '#6e5642', { x: p.x, y: LEVEL + 1.3, z: p.z });
    parts.add(youngCrownGeometry('#7d9a45'), null, {
      x: p.x,
      y: LEVEL + 3.2,
      z: p.z,
      sx: 1.5,
      sy: 1.6,
      sz: 1.5,
      ry: x + z,
    });
  }
  // A hedge along the front behind a low wall.
  for (const [a, b] of [
    [-plot.width / 2 + 0.5, -21.5],
    [-17.5, 17.5],
    [21.5, plot.width / 2 - 0.5],
  ]) {
    gardenWall(garden, a, b, -0.3, 0.44);
    yield 'houses';
    hedge(garden, a, b, -1, {});
  }
  kit.lay(garden);
  return {
    // The dog walker's round, along the paths between the blocks.
    round: [
      [-0.7, front + 2.4],
      [-0.7, -plot.depth + 3.4],
      [0.7, -plot.depth + 3.4],
      [0.7, front + 2.4],
    ].map(([x, z]) => kit.local(x, z)),
  };
}

/** A box of flowers a metre and a half long on the outside of a balcony's rail, facing `way` along Z. */
function flowerBox(faces, x, y, z, way, pick) {
  const [z0, z1] = [Math.min(z, z + way * 0.2), Math.max(z, z + way * 0.2)];
  faces.box([x - 0.75, y, z0], [x + 0.75, y + 0.18, z1], '#6d5b4b');
  const middle = (z0 + z1) / 2;
  for (const [k, u] of [-0.5, 0, 0.5].entries()) {
    const color = k === 1 ? '#6b8a48' : BLOOMS[(pick + k + 10) % BLOOMS.length];
    const foot = [
      [x + u - 0.24, y + 0.17, middle],
      [x + u, y + 0.13, middle + way * 0.2],
      [x + u + 0.24, y + 0.17, middle],
    ];
    const tip = [x + u, y + 0.46, middle];
    faces
      .face([foot[2], foot[0], tip], [0, 0.1, -way], color)
      .face(foot, [0, -1, -way * 0.2], color)
      .face([foot[0], foot[1], tip], [-1, 0.3, way], color)
      .face([foot[1], foot[2], tip], [1, 0.3, way], toned(color, 1.12));
  }
}

/** A sandpit `size` across with a seat of boards round it. */
function sandpit(faces, x, z, size) {
  addRound(
    faces,
    [
      [0.18, 0],
      [0.18, 0.3],
      [-0.16, 0.3],
      [-0.16, 0],
    ],
    '#b98b5c',
    { x, z, width: size, depth: size, shades: [[0.75, 1], [1], [0.6]] },
  );
  const s = size / 2 - 0.17;
  faces.box([x - s, 0, z - s], [x + s, 0.16, z + s], '#e2cf9a', { open: ['bottom'] });
}

/** The playground north of the supermarket: a fence round it, a slide, swings, a climbing frame, a bench, and a sandpit. */
function playground(parts) {
  const { x0, x1, z0, z1 } = NEWTOWN.playground;
  const y = LEVEL;
  parts.box(x1 - x0 - 1, 0.03, z1 - z0 - 1, '#c9a978', { x: (x0 + x1) / 2, y: y + 0.03, z: (z0 + z1) / 2 });
  // Swings.
  for (const x of [x0 + 4, x0 + 7]) {
    parts.beam({ x, y, z: z0 + 4 }, { x, y: y + 2.5, z: z0 + 5 }, 0.1, '#c0503a');
    parts.beam({ x, y, z: z0 + 6 }, { x, y: y + 2.5, z: z0 + 5 }, 0.1, '#c0503a');
  }
  parts.box(3.4, 0.12, 0.12, '#c0503a', { x: x0 + 5.5, y: y + 2.5, z: z0 + 5 });
  for (const x of [x0 + 5, x0 + 6]) {
    parts.box(0.03, 1.8, 0.03, '#555555', { x: x - 0.25, y: y + 1.55, z: z0 + 5 });
    parts.box(0.03, 1.8, 0.03, '#555555', { x: x + 0.25, y: y + 1.55, z: z0 + 5 });
    parts.box(0.6, 0.06, 0.25, '#2a2d30', { x, y: y + 0.65, z: z0 + 5 });
  }
  // The climbing frame with its slide.
  const [cx, cz] = [x1 - 7, z0 + 8];
  parts.box(2.4, 0.15, 2.4, '#b98b5c', { x: cx, y: y + 1.6, z: cz });
  for (const [dx, dz] of [
    [-1.1, -1.1],
    [1.1, -1.1],
    [-1.1, 1.1],
    [1.1, 1.1],
  ]) {
    parts.box(0.14, 3, 0.14, '#b98b5c', { x: cx + dx, y: y + 1.5, z: cz + dz });
  }
  parts.add(new THREE.ConeGeometry(1.9, 1.2, 4), '#d6a64a', { x: cx, y: y + 3.6, z: cz, ry: Math.PI / 4 });
  parts.box(0.9, 0.06, 3.2, '#e0c34a', { x: cx, y: y + 0.85, z: cz + 2.6, rx: 0.5 });
  // A sandpit and a bench.
  const faces = new Faces();
  for (const [a, b] of [
    [
      [x0, z0],
      [x1, z0],
    ],
    [
      [x1, z0],
      [x1, z1],
    ],
    [
      [x0, z1],
      [x1, z1],
    ],
    [
      [x0, z0],
      [x0, z1],
    ],
  ])
    boardFence(faces, a, b, '#5c8a5b', 1.1);
  sandpit(faces, x0 + 6, z1 - 6, 3.8);
  addSeat(faces, x1 - 4, z0 + 2.2, 0, 1);
  parts.add(faces.geometry(), null, { y });
  // A mother by the bench, a hand up against the sun to watch, her youngest beside her; and a child
  // in the sandpit.
  const mother = { jacket: '#7a5a8a', trousers: '#3d4654', build: 'woman', headgear: 'none', pose: POSES.gaze };
  place(parts, person(mother).geometry(), { x: x1 - 5.5, y: y + 0.05, z: z0 + 2.4, ry: 0.4 });
  place(parts, person(child(1, { pose: POSES.ease })).geometry(), { x: x1 - 6.25, y: y + 0.05, z: z0 + 2.7, ry: 0.9 });
  place(parts, person(child(4, { pose: kneesUp, grounded: false })).geometry(), {
    x: x0 + 6.3,
    y: y + 0.16,
    z: z1 - 5.6,
    ry: 2.2,
  });
  // The round the child on the scooter takes.
  return [
    [x0 + 11, z0 + 14],
    [x1 - 3, z0 + 14],
    [x1 - 3, z1 - 2.5],
    [x0 + 11, z1 - 2.5],
  ].map(([x, z]) => ({ x, z }));
}

/** Where someone going round a closed `round` of points at `speed` is at a time, and which way they are going: { x, z, dx, dz }. */
function walk(round, speed, start = 0) {
  const legs = round.map((p, i) => {
    const q = round[(i + 1) % round.length];
    return { p, q, length: Math.hypot(q.x - p.x, q.z - p.z) };
  });
  const total = legs.reduce((sum, leg) => sum + leg.length, 0);
  const at = { x: 0, z: 0, dx: 0, dz: 0 };
  return time => {
    let d = (start + time * speed) % total;
    for (const leg of legs) {
      if (d > leg.length) {
        d -= leg.length;
        continue;
      }
      const [dx, dz] = [leg.q.x - leg.p.x, leg.q.z - leg.p.z];
      return Object.assign(at, { x: leg.p.x + (dx * d) / leg.length, z: leg.p.z + (dz * d) / leg.length, dx, dz });
    }
    return at;
  };
}

/** Someone walking round a closed `round` of points at a slow pace, as one mesh, gently bobbing. */
function walker(geometry, round, speed, start = 0) {
  const mesh = new THREE.Mesh(geometry, vertexColorMaterial);
  mesh.castShadow = true;
  const way = walk(round, speed, start);
  const set = time => {
    const { x, z, dx, dz } = way(time);
    mesh.position.set(x, LEVEL + Math.abs(Math.sin(time * speed * 3.2)) * 0.05, z);
    mesh.rotation.y = Math.atan2(dx, dz);
  };
  set(0);
  return { mesh, set };
}

/** Builds the homes all at once (see newtownHouseSlices). */
export const buildNewtownHouses = (group, obstacles) => runToEnd(newtownHouseSlices(group, obstacles));

/** Everything of the town's homes (see the top of this file), into `group`, with their solid parts added to `obstacles`. */
export function* newtownHouseSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  parts.fine = new PartsBuilder();
  parts.cars = yield* parkedCarsSlices(parts);
  const random = createRandom(4119);
  const chimneys = [];
  const people = { bouncers: [], washers: 0 };
  let round = null;
  let count = 0;
  for (const { plot, solid } of WHOLE_PLOTS) {
    if (plot.kind === 'house') yield* house(plot, parts, random, chimneys, people);
    else if (plot.kind === 'terrace') yield* terrace(plot, parts, random, chimneys);
    else if (plot.kind === 'flats') round = (yield* flats(plot, parts, random)).round;
    else continue;
    obstacles.push(solid);
    yield 'houses';
    if (++count % 4 === 0) yield 'houses';
  }
  const scooterRound = playground(parts);
  const { x0, x1, z0, z1 } = NEWTOWN.playground;
  obstacles.push({
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
    halfX: (x1 - x0) / 2,
    halfZ: (z1 - z0) / 2,
    rotation: 0,
    radius: 0,
  });
  yield 'playground';
  parts.parts.push(...parts.fine.parts);
  group.add(yield* parts.meshSlices());
  yield 'playground';
  const cars = yield* parts.cars.objectSlices();
  yield 'playground';
  if (cars) group.add(cars);
  const smoke = createSmokes(group, chimneys, { puffs: 4, rate: 0.08, rise: 7, size: 0.4 });
  // The people who move, in one mesh (see crowd.js): the man walking his dog round the flats'
  // garden, the child on the scooter round the playground, and the children bouncing on the
  // trampolines.
  yield 'playground';
  const folk = townsfolk(people.bouncers, round, scooterRound);
  group.add(folk.mesh);
  yield 'playground';
  const dog = walkedDog(group, round) ?? walker(dogGeometry(), round, 0.9, 1.4);
  if (dog.mesh) group.add(dog.mesh);
  yield 'people';
  return {
    update(time, night, player) {
      smoke.update(time);
      folk.move(time, player);
      dog.set(time, player);
    },
  };
}

/** The child on the scooter: one foot on the deck with the knee a little bent, both hands down on the bar. */
const SCOOTING = {
  body: { y: -BENT, rx: 0.16 },
  head: { rx: -0.12 },
  'arm.l': { rx: -0.72, rz: 0.1 },
  'arm.r': { rx: -0.72, rz: -0.1 },
  'forearm.l': { rx: -0.4, rz: -0.18 },
  'forearm.r': { rx: -0.4, rz: 0.18 },
  'leg.r': { rx: -0.42 },
  'shin.r': { rx: 0.84 },
};

/** A scooter under the child that SCOOTING stands on it, facing +Z: its deck, and the stem up to the bar in the hands of `rider`. */
function scooterGeometry(rider) {
  const hands = handsOf(lookFrom(rider), SCOOTING, { grounded: false });
  const hand = new THREE.Vector3(0, 0.62, 0.34);
  if (hands)
    hand.setFromMatrixPosition(hands.l).add(new THREE.Vector3().setFromMatrixPosition(hands.r)).multiplyScalar(0.5);
  const bar = { x: 0, y: STEP + hand.y - 0.03, z: hand.z };
  return new PartsBuilder()
    .box(0.16, 0.05, 0.8, '#5d6368', { y: STEP - 0.02, z: 0.1 })
    .beam({ x: 0, y: STEP, z: 0.46 }, bar, 0.05, '#5d6368')
    .box(0.4, 0.04, 0.04, '#5d6368', bar)
    .geometry();
}

/**
 * The town's people who move: the man who walks `round`, the child who scoots `scooterRound`
 * and a child for each of `bouncers`, { x, y, z, phase }. `move(time, eye)` puts them where they
 * are at `time`, in seconds; whoever is far from `eye`, { x, z }, is drawn as their far shape.
 */
function townsfolk(bouncers, round, scooterRound) {
  const man = lookFrom({ jacket: '#3f6688', trousers: '#4a4f55', hair: '#9a9a96', headgear: 'cap', hat: '#5a5f55' });
  const rider = child(0, { jacket: '#c4553f', trousers: '#2f3a48', headgear: 'climbing', hat: '#e8e2d2' });
  // A child in the air is moved whole in every frame, which a far shape makes cheap: theirs takes over sooner.
  const looks = [man, lookFrom(rider), ...bouncers.map((_, k) => ({ ...lookFrom(child(k + 1)), farFrom: 60 }))];
  const [MAN, RIDER, FIRST] = [0, 1, 2];
  // Drawn wherever in the town any of them is in view.
  const spots = [...round, ...scooterRound, ...bouncers].map(p => new THREE.Vector3(p.x, LEVEL + 1, p.z));
  const { center, radius } = new THREE.Box3().setFromPoints(spots).getBoundingSphere(new THREE.Sphere());
  const folk = createCrowd(looks, {
    others: [scooterGeometry(rider)],
    reach: { x: center.x, y: center.y, z: center.z, radius: radius + 3 },
  });
  const SCOOTER = folk.first;
  const [walked, scooted] = [walk(round, 0.9), walk(scooterRound, 1.8)];
  const stood = new THREE.Matrix4();
  const onScooter = turnsOf(SCOOTING);

  /** The child on the scooter: the free leg swings back to push and comes forward again. */
  const scooting = time => {
    const push = Math.sin(time * 4.2);
    return {
      ...onScooter,
      drop: BENT,
      legR: { rx: 0.2 + push * 0.42, rz: 0.05 },
      shinR: { rx: 0.2 + Math.max(0, push) * 0.5 },
    };
  };

  /** A child `up` of the way up from the mat, 0 to 1: the knees give on it, in the air the arms go up. */
  const bouncing = (person, up) => {
    const crouch = Math.max(0, 1 - up / 0.35);
    const [hip, knee] = [crouch * 0.7 + up * 0.14, crouch * 1.3 + up * 0.34];
    const m = person.measures;
    return {
      torso: { rx: crouch * 0.16 },
      head: { rx: -0.14 * up },
      // Up before them and a little out, the elbows bent: thrown up with the jump, not held out.
      armL: { rx: -0.3 - up * 1.9, rz: -0.22 - up * 0.3 },
      armR: { rx: -0.3 - up * 1.9, rz: 0.22 + up * 0.3 },
      foreL: { rx: -0.75 + up * 0.3 },
      foreR: { rx: -0.75 + up * 0.3 },
      legL: { rx: -hip, rz: -0.07 },
      legR: { rx: -hip, rz: 0.07 },
      shinL: { rx: knee },
      shinR: { rx: knee },
      // The feet stay where the mat is: the hips come down over the bent knees.
      drop: m ? (m.hip - m.knee) * (1 - Math.cos(hip)) + (m.knee - m.ankle) * (1 - Math.cos(knee - hip)) : 0,
    };
  };

  /** Puts everyone where they are at `time`; `landed`, the children are down on their mats, as the town is built. */
  const move = (time, eye, landed = false) => {
    const a = walked(time);
    stood.makeRotationY(Math.atan2(a.dx, a.dz)).setPosition(a.x, LEVEL, a.z);
    folk.put(MAN, stood, () => striding(folk.people[MAN], time * 0.9 * STRIDE, 0.36), eye);
    const b = scooted(time);
    stood.makeRotationY(Math.atan2(b.dx, b.dz)).setPosition(b.x, LEVEL, b.z);
    folk.rig.set(SCOOTER, stood);
    stood.setPosition(b.x, LEVEL + STEP, b.z);
    folk.put(RIDER, stood, () => scooting(time), eye);
    bouncers.forEach((bouncer, k) => {
      const up = landed ? 0 : Math.abs(Math.sin(time * 2.6 + bouncer.phase));
      stood.makeRotationY(bouncer.phase).setPosition(bouncer.x, bouncer.y + up * 0.7, bouncer.z);
      folk.put(FIRST + k, stood, () => bouncing(folk.people[FIRST + k], up), eye);
    });
    folk.flush();
  };
  move(0, null, true);
  folk.settle();
  return { mesh: folk.mesh, move };
}

/** The dog on its walk ahead of the man, drawn from the dog's model (see animals.js) and walking on its own legs. Null if it can't be had. */
function walkedDog(group, round) {
  const kit = animalKit('dog');
  if (!kit) return null;
  const flock = createFlock(group, kit, 1, { seed: 563 });
  const drawn = { x: 0, z: 0, heading: 0, scale: DOG_SCALE, coat: new THREE.Color(DOG_COAT) };
  const way = walk(round, 0.9, 1.4);
  let last = 0;
  const set = (time, eye) => {
    const dt = Math.max(0, time - last);
    last = time;
    const { x, z, dx, dz } = way(time);
    flock.begin(eye ?? AWAY);
    flock.place(0, Object.assign(drawn, { x, z, heading: Math.atan2(-dz, dx) }), dt);
    flock.end();
  };
  set(0);
  return { set };
}

/** A small brown dog, facing +Z: drawn if the model can't be had. */
function dogGeometry() {
  const fur = '#8a6440';
  return new PartsBuilder({ bevel: 0.03 })
    .box(0.24, 0.24, 0.6, fur, { y: 0.4 })
    .box(0.2, 0.2, 0.24, fur, { y: 0.56, z: 0.36 })
    .box(0.1, 0.08, 0.12, '#3a2c20', { y: 0.52, z: 0.52 })
    .box(0.07, 0.3, 0.07, fur, { x: -0.08, y: 0.15, z: 0.22 })
    .box(0.07, 0.3, 0.07, fur, { x: 0.08, y: 0.15, z: 0.22 })
    .box(0.07, 0.3, 0.07, fur, { x: -0.08, y: 0.15, z: -0.22 })
    .box(0.07, 0.3, 0.07, fur, { x: 0.08, y: 0.15, z: -0.22 })
    .box(0.05, 0.05, 0.3, fur, { y: 0.55, z: -0.4, rx: -0.6 })
    .geometry();
}
