// The island's harbour town (see ISLAND in layout.js): eleven houses of corrugated iron in bright
// colours on their plots along the street and the road, a white church with a red roof at the top
// of the street, a fish factory on the quay at the head of the inlet with its crates and racks of
// fish drying beside it, fishing boats tied up along both sides of the inlet clear of the ferry's
// way in, a few people about, and lamps along the street and the quay that light up at night. The
// houses and the church are one mesh with a plainer one for far off, the rest another; their windows and the lamps
// light up at night.
import { createRandom } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { ISLAND, SEA } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { fishingBoat } from '../ships.js';
import { framer } from './frame.js';
import { POSES } from '../people.js';
import { person, place } from './footfolk.js';
import { glowOf } from '../windowlight.js';
import { Building, TRIM, addChimney, addCorners, addRibs, addSteps, panelDoor, quarter, slabOn } from './harbourkit.js';
import { Faces, toned } from './house.js';
import { addPipe, glazed, paneLight, patch, wallOf } from './newtownwalls.js';
import { hall } from './porthalls.js';
import { addBush, addPot } from './porthouses.js';
import { fishBoxes } from './quaystores.js';

const { houses, church } = ISLAND.town;
/**
 * The fish factory, on the quay round the head of the inlet: set back towards the slope behind it
 * from the site the land left for it, so the way off the ferry's ramp runs clear past its end.
 */
export const FACTORY = { ...ISLAND.town.factory, z: 376, halfX: 13, halfZ: 8 };

/** The painted iron of the houses, their roofs and their doors. */
const PAINTS = [
  { wall: '#b5402f', roof: '#4a4f52', door: '#efeadf' },
  { wall: '#dcae3f', roof: '#9d3a2c', door: '#35618a' },
  { wall: '#e9e4d8', roof: '#4f7a55', door: '#a53b2c' },
  { wall: '#5b8558', roof: '#4a4f52', door: '#e3b53c' },
  { wall: '#4f7a98', roof: '#9d3a2c', door: '#efeadf' },
  { wall: '#e9e4d8', roof: '#35566e', door: '#35566e' },
  { wall: '#8f4a3c', roof: '#5f6a6e', door: '#5b8558' },
];
const WAYS = ['front', 'back', 'left', 'right'];
const CONCRETE = '#8d8a82';
const FLOOR = 0.35;

/** A lamp under a tin shade on the wall `name` of `box`, lit at night. */
function wallLamp(faces, name, box, u, v) {
  const on = wallOf(name, box);
  slabOn(faces, on, [u - 0.04, v, u + 0.04, v + 0.08], 0.3, '#33383b');
  slabOn(faces, on, [u - 0.16, v - 0.06, u + 0.16, v + 0.02], 0.44, '#33383b', { d0: 0.16 });
  const [x, y, z] = on.at(u, v - 0.12, 0.3);
  faces.box([x - 0.09, y - 0.08, z - 0.09], [x + 0.09, y + 0.06, z + 0.09], '#f1e2b6', { glow: glowOf(1, 0.1) });
}

/** White boards round each window and door of `list` on a wall. */
function surrounds(faces, name, box, list, trim = TRIM) {
  const on = wallOf(name, box);
  for (const { u, v, w, h } of list) {
    slabOn(faces, on, [u - w / 2 - 0.13, v - 0.02, u - w / 2, v + h], 0.09, trim);
    slabOn(faces, on, [u + w / 2, v - 0.02, u + w / 2 + 0.13, v + h], 0.09, trim);
    slabOn(faces, on, [u - w / 2 - 0.18, v + h, u + w / 2 + 0.18, v + h + 0.15], 0.1, trim);
  }
}

/**
 * A house clad in corrugated iron on its plot `site`, its front to the road: on a footing of concrete, with white boards at its
 * corners and round its windows, a steep roof of iron sheets with a dormer or a gable in it, a door
 * under a hood up a step, a chimney, and a few things its people have standing by the wall.
 */
function* house({ near, far }, obstacles, site, k, random) {
  const [w, d, h] = [k % 3 === 1 ? 6.4 : 7.2, 5.4, 3 + (k % 2) * 0.8];
  const frame = framer(site, terrainHeight(site.x, site.z));
  const b = new Building();
  const { wall, roof, door } = PAINTS[k % PAINTS.length];
  const box = { width: w, depth: d };
  const top = FLOOR + h;
  const ridge = top + 2.7;
  const pane = (u, v, wide = 1, high = 1.25) =>
    glazed(u, v, wide, high, {
      glow: paneLight(random() < 0.7, random),
      frame: TRIM,
      bars: wide > 0.85 ? [0.5] : [],
      rail: 0.66,
      deep: 0.1,
    });
  // The door is to one side of the middle, on this side or that.
  const hand = k % 2 ? 1 : -1;
  const at = hand * 0.35;
  const openings = {
    front: [
      panelDoor(at, FLOOR, 1, 2.1, { color: door, glow: paneLight(random() < 0.6, random), deep: 0.12 }),
      pane(-w / 2 + 1.2, 1.25),
      pane(w / 2 - 1.2, 1.25),
    ],
    back: [pane(-w / 2 + 1.6, 1.3), pane(w / 2 - 1.6, 1.3)],
    left: [pane(-1.1, 1.3), pane(0, top + 0.1, 0.85, 1.1)],
    right: [pane(1.1, 1.3), pane(0, top + 0.1, 0.85, 1.1)],
  };
  b.both([-w / 2 - 0.12, -1.1, -d / 2 - 0.12], [w / 2 + 0.12, FLOOR, d / 2 + 0.12], CONCRETE, {
    open: ['bottom'],
    shade: y => (y < 0 ? 0.7 : 1),
  });
  yield 'houses';
  b.walls({ ...box, base: FLOOR, top, color: wall, openings, ridge, along: 'x', eaves: true });
  b.sheets({ ...box, eave: top, ridge, along: 'x', over: 0.32, ends: 0.26, color: roof, trim: TRIM, seam: 0.95 });
  for (const name of WAYS) {
    const gable = name === 'left' || name === 'right';
    yield 'houses';
    addRibs(b.near, name, box, openings[name], {
      base: FLOOR,
      top,
      ridge: gable ? ridge : null,
      step: 0.42,
      color: wall,
      out: 0.045,
    });
    surrounds(b.near, name, box, openings[name]);
  }
  addCorners(b.near, box, FLOOR, top - 0.05, TRIM, { wide: 0.16, out: 0.075 });
  const z = d / 2;
  if (k % 3 === 0) {
    // A gable of its own over the door, with a window in it.
    const box2 = { x: 0, z: z - 1.15, width: 2.3, depth: 2.38 };
    const over = { front: [pane(0, top + 0.3, 0.9, 1.05)] };
    b.walls({ ...box2, base: top - 0.12, top: top + 1.2, color: wall, openings: over, ridge: top + 2.4, along: 'z' });
    b.sheets({
      ...box2,
      eave: top + 1.2,
      ridge: top + 2.4,
      along: 'z',
      over: 0.2,
      ends: 0.18,
      color: roof,
      trim: TRIM,
      seam: 0.95,
    });
    yield 'houses';
    addRibs(b.near, 'front', box2, over.front, {
      base: top - 0.1,
      top: top + 1.2,
      ridge: top + 2.4,
      step: 0.42,
      color: wall,
      out: 0.045,
    });
    surrounds(b.near, 'front', box2, over.front);
  } else if (k % 3 === 1)
    for (const x of [-1.5, 1.5]) {
      const box2 = { x, z: z - 1.35, width: 1.35, depth: 1.5 };
      b.walls({
        ...box2,
        base: top,
        top: top + 1.35,
        color: TRIM,
        openings: { front: [pane(0, top + 0.5, 0.8, 0.8)] },
        ridge: top + 1.95,
        along: 'z',
      });
      b.sheets({
        ...box2,
        eave: top + 1.35,
        ridge: top + 1.95,
        along: 'z',
        over: 0.14,
        ends: 0.14,
        color: roof,
        trim: TRIM,
        seam: 0.9,
      });
      yield 'houses';
    }
  // The hood over the door on its two brackets, the step before it, and the lamp.
  b.near.box([at - 0.75, 2.62, z], [at + 0.75, 2.72, z + 0.72], roof);
  for (const x of [at - 0.62, at + 0.62]) b.near.box([x - 0.04, 2.3, z], [x + 0.04, 2.62, z + 0.4], TRIM);
  addSteps(b.near, 'front', box, at, FLOOR, { wide: 1.4, color: '#a5a297' });
  wallLamp(b.near, 'front', box, at + hand * 0.92, 2.3);
  addPipe(b.near, 'front', box, -hand * (w / 2 - 0.3), top - 0.2, TRIM);
  addChimney(b.near, -hand * (w / 2 - 1.5), -0.4, ridge - 0.8, ridge + 0.8, '#cfcabc', {
    wide: 0.6,
    deep: 0.6,
    pots: 1,
  });
  b.far.box(
    [-hand * (w / 2 - 1.5) - 0.3, ridge - 0.8, -0.7],
    [-hand * (w / 2 - 1.5) + 0.3, ridge + 0.8, -0.1],
    '#cfcabc',
  );
  // By the wall: a barrel for the rain, a bench, a few pots, bushes that keep out of the wind.
  const ground = (x, zz) => frame.ground(x, zz) - frame.at(0, 0, 0).y;
  const side = hand * (w / 2 - 0.55);
  if (k % 3 === 0)
    for (const dx of [0, 0.62]) addPot(b.near, side - hand * dx * 1.3, ground(side, z + 0.4), z + 0.42, '#c9752f');
  else if (k % 3 === 1) {
    const y = ground(side, z + 0.3);
    b.near.box([side - 0.75, y + 0.36, z + 0.12], [side + 0.75, y + 0.44, z + 0.5], '#8a6a48');
    for (const x of [side - 0.6, side + 0.6])
      b.near.box([x - 0.05, y - 0.1, z + 0.14], [x + 0.05, y + 0.36, z + 0.48], '#5f4a38');
  } else
    for (const dx of [0, 0.75])
      addBush(b.near, side - hand * dx, ground(side, z + 0.4), z + 0.42, 0.36, 0.75, '#5f7d3f', dx);
  addBush(b.near, -hand * (w / 2 - 0.4), ground(0, z + 0.4), z + 0.42, 0.34, 0.7, '#6b8a45', k);
  b.into(near, far, frame.at(0, 0, 0));
  obstacles.push({
    x: site.x,
    z: site.z,
    halfX: w / 2 + 0.2,
    halfZ: d / 2 + 0.2,
    rotation: site.rotation,
    radius: 0.1,
    tall: top + 2.4,
  });
}

/** The white church at the top of the street: clad in iron like the houses, a nave with a red roof, tall windows, and at its front a tower with louvres where the bell hangs and a red spire. */
function* buildChurch({ near, far }, obstacles, random) {
  const frame = framer(church, terrainHeight(church.x, church.z));
  const b = new Building();
  const [w, d, h] = [6, 10, 4.2];
  const [white, red] = ['#eeeae0', '#a63a2c'];
  const lead = '#8b9296';
  const nave = { x: 0, z: -1, width: w, depth: d };
  const [top, ridge] = [FLOOR + h, FLOOR + h + 3.4];
  const lit = () => paneLight(random() < 0.85, random);
  const tall = u => glazed(u, 1.5, 0.85, 1.9, { glow: lit(), frame: white, bars: [0.5], rail: 0.62, deep: 0.14 });
  const openings = {
    left: [-3, 0, 3].map(tall),
    right: [-3, 0, 3].map(tall),
    back: [tall(-1.3), tall(1.3)],
    front: [],
  };
  b.both([-w / 2 - 0.15, -1.1, nave.z - d / 2 - 0.15], [w / 2 + 0.15, FLOOR, nave.z + d / 2], CONCRETE, {
    open: ['bottom'],
  });
  b.walls({ ...nave, base: FLOOR, top, color: white, openings, ridge, along: 'z', eaves: true });
  yield 'houses';
  b.sheets({ ...nave, eave: top, ridge, along: 'z', over: 0.35, ends: 0.3, color: red, trim: TRIM, seam: 0.95 });
  for (const name of ['left', 'right', 'back']) {
    addRibs(b.near, name, nave, openings[name], {
      base: FLOOR,
      top,
      ridge: name === 'back' ? ridge : null,
      step: 0.46,
      color: white,
      out: 0.045,
    });
    surrounds(b.near, name, nave, openings[name], lead);
    // A small gable of boards over each window's head.
    const on = wallOf(name, nave);
    for (const { u, v, w: wide, h: high } of openings[name]) {
      const y = v + high + 0.14;
      b.near.face(
        [on.at(u - wide / 2 - 0.2, y, 0.09), on.at(u + wide / 2 + 0.2, y, 0.09), on.at(u, y + 0.48, 0.09)],
        on.out,
        lead,
      );
    }
  }
  addCorners(b.near, nave, FLOOR, top - 0.05, lead, { wide: 0.18, out: 0.075 });
  // The tower: its foot with the door, the belfry a little in over a band, and the spire.
  const tower = { x: 0, z: d / 2 + 0.5, width: 3, depth: 3 };
  const [waist, head] = [5.3, FLOOR + h + 3.5];
  const door = panelDoor(0, FLOOR, 1.35, 2.3, {
    color: '#7a4a32',
    double: true,
    frame: white,
    glow: paneLight(true, random),
    deep: 0.14,
  });
  const light = glazed(0, 3.6, 0.7, 1, { glow: lit(), frame: white, rail: 0.6, deep: 0.14 });
  const louvre = { u: 0, v: waist + 0.75, w: 0.95, h: 1.4, deep: 0.16, far: '#4a5054' };
  louvre.lay = (faces, wall) => {
    patch(faces, wall, [-0.475, 0, 0.475, 1.4], 0, '#26292b');
    for (let n = 0; n < 5; n++)
      patch(faces, wall, [-0.475, n * 0.28 + 0.03, 0.475, n * 0.28 + 0.21], 0.05, '#8b9296', [1.05], [0.6]);
  };
  b.both([-1.65, -1.1, tower.z - 1.6], [1.65, FLOOR, tower.z + 1.65], CONCRETE, { open: ['bottom'] });
  b.walls({ ...tower, base: FLOOR, top: waist, color: white, openings: { front: [door, light] } });
  yield 'houses';
  const belfry = { ...tower, width: 2.7, depth: 2.7 };
  b.walls({
    ...belfry,
    base: waist,
    top: head,
    color: white,
    openings: Object.fromEntries(WAYS.map(name => [name, [louvre]])),
  });
  b.near.box([-1.62, waist - 0.08, tower.z - 1.62], [1.62, waist + 0.1, tower.z + 1.62], lead);
  for (const name of WAYS) {
    const own = name === 'front' ? [door, light] : [];
    addRibs(b.near, name, tower, own, { base: FLOOR, top: waist - 0.1, step: 0.46, color: white, out: 0.045 });
    addRibs(b.near, name, belfry, [louvre], { base: waist + 0.1, top: head, step: 0.45, color: white, out: 0.045 });
    surrounds(b.near, name, tower, own, lead);
    surrounds(b.near, name, belfry, [louvre], lead);
  }
  yield 'houses';
  addCorners(b.near, tower, FLOOR, waist - 0.1, lead, { wide: 0.18, out: 0.075 });
  addCorners(b.near, belfry, waist + 0.1, head, lead, { wide: 0.16, out: 0.075 });
  // The spire flares out over its eaves; its four sides are seamed.
  const levels = [
    [head - 0.05, 1.75],
    [head + 0.75, 1.15],
    [head + 4.7, 0.04],
  ];
  const ring = ([y, r]) => [
    [-r, y, tower.z + r],
    [r, y, tower.z + r],
    [r, y, tower.z - r],
    [-r, y, tower.z - r],
  ];
  for (const faces of [b.near, b.far]) {
    faces.face(ring(levels[0]), [0, -1, 0], '#6d5f58');
    for (let i = 0; i < 2; i++) {
      const [low, up] = [ring(levels[i]), ring(levels[i + 1])];
      for (let n = 0; n < 4; n++) {
        const m = (n + 1) % 4;
        const out = [low[n][0] + low[m][0], 0.8, low[n][2] + low[m][2] - 2 * tower.z];
        faces.face([low[n], low[m], up[m], up[n]], out, toned(red, i ? 1 : 1.08));
      }
    }
  }
  const tip = head + 4.6;
  b.both([-0.05, tip, tower.z - 0.05], [0.05, tip + 1.3, tower.z + 0.05], '#c9a24a');
  b.near.box([-0.34, tip + 0.75, tower.z - 0.04], [0.34, tip + 0.85, tower.z + 0.04], '#c9a24a');
  addSteps(b.near, 'front', tower, 0, FLOOR, { wide: 1.9, color: '#a5a297' });
  wallLamp(b.near, 'front', tower, 0.98, 2.7);
  b.into(near, far, frame.at(0, 0, 0));
  obstacles.push({
    ...frame.local(0, -1),
    halfX: w / 2 + 0.3,
    halfZ: d / 2 + 0.3,
    rotation: church.rotation,
    radius: 0.1,
    tall: h + 3.5,
  });
  obstacles.push({
    ...frame.local(0, d / 2 + 0.6),
    halfX: 1.7,
    halfZ: 1.6,
    rotation: church.rotation,
    radius: 0.1,
    tall: h + 8,
  });
}

/**
 * The fish factory: a long hall of pale ribbed iron with a red roof (see porthalls.js), its gate to the quay, an iron
 * chimney at its back, and stacks of fish boxes by the wall.
 */
function* buildFactory(parts, obstacles, random) {
  yield* hall(parts, obstacles, {
    ...FACTORY,
    door: 'south',
    eave: 6,
    wall: '#c9cec9',
    roof: '#9d3a2c',
    doors: '#35618a',
    random,
  });
  const faces = new Faces();
  const [x, z] = [FACTORY.x, FACTORY.z];
  const y = SEA.quay;
  for (const [low, high, r] of [
    [6, 11, 0.42],
    [11, 11.25, 0.55],
  ])
    faces.box([x + 9 - r, y + low, z - 3 - r], [x + 9 + r, y + high, z - 3 + r], '#7f8688');
  for (let k = 0; k < 4; k++) fishBoxes(faces, x + 7.6 + k * 0.9, y, z + FACTORY.halfZ + 0.25, [4, 5, 2, 3][k]);
  parts.add(faces.geometry(), null);
  obstacles.push({ x: x + 8.95, z: z + FACTORY.halfZ + 0.25, halfX: 1.9, halfZ: 0.5, rotation: 0, radius: 0.1 });
}

/** A rack of fish drying: two A-frames with poles along their tops, hung with rows of fish, at (x, z) turned by `rotation`. */
function rack(parts, obstacles, { x, z, rotation }, length = 6) {
  const y0 = terrainHeight(x, z);
  const { at } = framer({ x, z, rotation }, y0);
  const wood = '#7a5a3e';
  for (const lx of [-length / 2, length / 2]) {
    for (const lean of [-1, 1]) parts.box(0.12, 2.6, 0.12, wood, at(lx, 1.2, lean * 0.5, { rx: lean * 0.38 }));
  }
  for (const lz of [-0.18, 0.18]) parts.box(length + 0.4, 0.1, 0.1, wood, at(0, 2.35, lz));
  for (let lx = -length / 2 + 0.3; lx < length / 2; lx += 0.32) {
    for (const lz of [-0.22, 0.22]) parts.box(0.12, 0.7, 0.05, '#8c8270', at(lx, 1.95, lz));
  }
  obstacles.push({ x, z, halfX: length / 2 + 0.3, halfZ: 1, rotation, radius: 0.1 });
}

/** A small fishing boat tied up, its bow to -Z of its frame; if its model could not be had, a hull, wheelhouse and mast of boxes. */
function boat(parts, { x, z, rotation, roof }, hull) {
  if (fishingBoat(parts, { x, y: SEA.level, z, ry: rotation }, { hull, roof })) return;
  const { at } = framer({ x, z, rotation }, SEA.level);
  parts.box(3, 1.3, 9, hull, at(0, 0.2, 0));
  parts.box(2.1, 1.3, 2.1, hull, at(0, 0.2, -4.5, { ry: rotation + Math.PI / 4 }));
  parts.box(3.04, 0.2, 9.04, '#f1ede2', at(0, 0.8, 0));
  parts.box(2, 1.7, 2.4, '#f1ede2', at(0, 1.75, 1.4));
  parts.box(2.04, 0.5, 2.44, '#3d5459', at(0, 2.1, 1.4));
  parts.box(2.3, 0.12, 2.7, hull, at(0, 2.66, 1.4));
  parts.box(0.12, 4, 0.12, '#e8e4da', at(0, 2.8, -1.6));
  parts.box(0.1, 0.1, 2.6, '#e8e4da', at(0, 3.6, -0.4, { rx: -0.6 }));
  parts.box(1, 0.5, 0.9, '#e07a3a', at(0.6, 1.15, 3.6));
}

/** A lamp on a post, its lantern under a tin cap glowing at night. */
function lamp(faces, obstacles, x, z) {
  const y = terrainHeight(x, z);
  const iron = '#2f3331';
  faces.box([x - 0.12, y - 0.2, z - 0.12], [x + 0.12, y + 0.7, z + 0.12], iron, { open: ['bottom'] });
  faces.box([x - 0.06, y + 0.7, z - 0.06], [x + 0.06, y + 3.6, z + 0.06], iron, { open: ['bottom'] });
  faces.box([x - 0.17, y + 3.58, z - 0.17], [x + 0.17, y + 3.66, z + 0.17], iron);
  faces.box([x - 0.13, y + 3.66, z - 0.13], [x + 0.13, y + 4, z + 0.13], '#efe3bd', {
    open: ['bottom', 'top'],
    glow: glowOf(1, 0),
  });
  faces.box([x - 0.22, y + 4, z - 0.22], [x + 0.22, y + 4.08, z + 0.22], iron);
  faces.box([x - 0.08, y + 4.08, z - 0.08], [x + 0.08, y + 4.2, z + 0.08], iron, { open: ['bottom'] });
  obstacles.push({ x, z, radius: 0.25 });
}

/** The lamps: along the town street and the road up from the quay, beside the road, and along the quay. */
export const LAMPS = (() => {
  const list = [];
  const { townStreet, quayRoad, inlet } = ISLAND;
  for (let s = 10; s < townStreet.length; s += 22) {
    const p = townStreet.offset(s, s % 44 < 22 ? 5.6 : -5.6);
    list.push([p.x, p.z]);
  }
  const q = quayRoad.offset(quayRoad.length * 0.6, 5.6);
  list.push([q.x, q.z]);
  for (const x of [1572, 1592]) list.push([x, inlet.z + inlet.half + 0.7]);
  list.push([1612, inlet.z - inlet.half - 10]);
  return list;
})();

/** The racks of fish drying: on the quay beside the factory and on the slope below the church. */
export const RACKS = [
  { x: FACTORY.x - FACTORY.halfX - 1.6, z: FACTORY.z - 2, rotation: Math.PI / 2 },
  { x: 1652, z: 427, rotation: 0 },
];

/** The boats tied up along the inlet's sides, out of the ferry's way. */
export const BOATS = (() => {
  const { inlet } = ISLAND;
  return [
    { x: 1572, z: inlet.z + inlet.half - 3.4, rotation: Math.PI / 2, hull: '#2f5f86' },
    { x: 1588, z: inlet.z + inlet.half - 3.4, rotation: Math.PI / 2, hull: '#c79a5a', roof: '#c2412f' },
    { x: 1580, z: inlet.z - inlet.half + 3.4, rotation: -Math.PI / 2, hull: '#3f6b4a' },
  ];
})();

export const buildIslandTown = (group, obstacles) => runToEnd(islandTownSlices(group, obstacles));

/** Builds the island's town as buildIslandTown does, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* islandTownSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const town = quarter();
  const random = createRandom(7801);
  // The plot at the top of the street on the church's side is the churchyard's: the church fills it.
  for (const [k, site] of houses.entries()) {
    if (k === 2) continue;
    yield* house(town, obstacles, site, k, random);
    yield 'houses';
  }
  yield* buildChurch(town, obstacles, random);
  yield 'church';
  yield* buildFactory(parts, obstacles, random);
  yield 'factory';
  for (const spot of RACKS) rack(parts, obstacles, spot);
  yield 'factory';
  for (const spot of BOATS) boat(parts, spot, spot.hull);
  yield 'factory';
  const lamps = new Faces();
  for (const [x, z] of LAMPS) lamp(lamps, obstacles, x, z);
  parts.add(lamps.geometry(), null);
  // A few people: by the factory's door, and on the quay looking at the boats.
  // The one at the door is from the factory floor, in oilskins, an apron and boots; the two on the quay are out for a walk.
  const folk = [
    {
      at: { x: FACTORY.x - 8, z: FACTORY.z + FACTORY.halfZ + 0.9 },
      ry: 0.4,
      dress: {
        jacket: '#e0a030',
        trousers: '#e0a030',
        apron: '#f1ece0',
        boots: '#2f3a3a',
        headgear: 'beanie',
        hat: '#3a3f3a',
        pose: POSES.hips,
      },
    },
    {
      at: { x: 1580, z: ISLAND.inlet.z + ISLAND.inlet.half + 0.8 },
      ry: Math.PI,
      dress: {
        build: 'woman',
        jacket: '#c2412f',
        trousers: '#4a4f58',
        headgear: 'beanie',
        hat: '#e8e4d8',
        hairstyle: 'long',
        pose: POSES.gaze,
      },
    },
    {
      at: { x: 1582, z: ISLAND.inlet.z + ISLAND.inlet.half + 0.8 },
      ry: Math.PI - 0.5,
      dress: { jacket: '#2f5f86', trousers: '#5a5246', hat: '#3a3f3a', beard: true },
    },
  ];
  for (const { at, ry, dress } of folk) {
    place(parts, person(dress).geometry(), { ...at, y: terrainHeight(at.x, at.z), ry });
    obstacles.push({ ...at, radius: 0.5 });
  }
  yield 'folk';
  group.add(parts.mesh());
  yield 'meshes';
  group.add(yield* town.objectSlices());
  // Nothing of it moves, and its lights come on with all the others (see windowlight.js).
  return {};
}
