// The village square in the foothills, where the road in, the street, the loop and the chateau's
// track meet: a cobbled round with a market of three stalls (apples, pumpkins and bread) and a bus
// shelter at one side, a stone pump with a trough, a notice board with a postbox, an old lime tree
// with a bench right round it, a maypole whose ribbons stir, and where the ways part a post with a
// picture for each of them: the steam engine, the dam, the mill, the chateau and the quarry. A
// stallholder, two people talking and a child with a balloon move a little, lamps light at night,
// geese wander the square's edge, and the pub's dog, asleep by its door, lifts its head when a car
// is near. Everything standing still is one mesh, with the people and the ribbons in a second and
// the lamps and the geese in two more.
import * as THREE from 'three';
import { damp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { createChickens } from '../chickens.js';
import { FOOTHILLS, FOOT_TOWN } from '../layout.js';
import { PartsBuilder, flatMaterial } from '../build.js';
import { lookFrom } from '../people.js';
import { terrainHeight } from '../terrain.js';
import { lampHearths } from '../hearths.js';
import { roofOverBox } from '../roofs.js';
import { STANDING, createCrowd } from './crowd.js';
import { framer } from './frame.js';
import { createGlowMaterial, STONE, WOOD, DARK_WOOD } from './footkit.js';
import { pose } from './rig.js';
import { pictureBoard } from './rockcamp.js';

const SKY = '#cfe6f0';
const GRASS = '#8aa86a';
const WATER = '#4a8fb8';
const WHITE = '#f4fafc';
const INK = '#2a2a2a';

/** The pictures on the signpost's boards, as the rock town's are: boxes as [from, up, to, top, colour] on a board 1.3 long and 0.8 high. */
const PICTURES = {
  station: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.14, '#6b5a48'],
    [0.12, 0.14, 0.82, 0.42, INK],
    [0.7, 0.14, 0.98, 0.62, '#b8402f'],
    [0.72, 0.62, 1.0, 0.68, INK],
    [0.2, 0.42, 0.3, 0.62, INK],
    [0.17, 0.62, 0.33, 0.68, INK],
    [0.1, 0.68, 0.45, 0.78, WHITE],
    [0.14, 0.1, 0.28, 0.26, '#3a3a3a'],
    [0.5, 0.1, 0.64, 0.26, '#3a3a3a'],
    [0.8, 0.1, 0.94, 0.26, '#3a3a3a'],
  ],
  dam: [
    [0, 0, 1.3, 0.8, SKY],
    [0.1, 0.55, 1.2, 0.68, WATER],
    [0.1, 0.1, 1.2, 0.55, '#9a948a'],
    [0.55, 0.1, 0.75, 0.55, WHITE],
    [0, 0, 1.3, 0.12, WATER],
    [0.4, 0.1, 0.9, 0.16, WHITE],
  ],
  mill: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.1, GRASS],
    [0.05, 0.1, 0.55, 0.52, '#d8c8a2'],
    [0, 0.52, 0.6, 0.66, '#b04a32'],
    [0.2, 0.1, 0.32, 0.34, '#5a4030'],
    [0.55, 0, 1.3, 0.1, WATER],
    [0.72, 0.4, 1.28, 0.46, '#8a6540'],
    [0.97, 0.12, 1.03, 0.74, '#8a6540'],
    [0.74, 0.12, 0.8, 0.2, '#8a6540'],
    [1.2, 0.12, 1.26, 0.2, '#8a6540'],
  ],
  chateau: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.16, GRASS],
    [0.15, 0.16, 1.15, 0.4, '#d9b46a'],
    [0.5, 0.4, 0.8, 0.66, '#d9b46a'],
    [0.46, 0.66, 0.84, 0.72, '#b04a32'],
    [0.62, 0.72, 0.65, 0.8, INK],
    [0.65, 0.74, 0.86, 0.8, '#c8452e'],
    [0.6, 0.16, 0.7, 0.3, '#5a4030'],
  ],
  quarry: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.2, '#9c8a6a'],
    [0.15, 0.2, 0.85, 0.3, INK],
    [0.2, 0.3, 0.55, 0.56, '#e5b52a'],
    [0.5, 0.42, 0.98, 0.48, '#e5b52a'],
    [0.9, 0.24, 0.97, 0.48, '#e5b52a'],
    [0.84, 0.2, 1.02, 0.3, INK],
    [1.05, 0.2, 1.28, 0.36, '#8a867c'],
  ],
};

/** Where each picture's way goes, and how high on the post its board is, so that boards pointing nearly the same way never meet. */
function ways() {
  const quarry = FOOTHILLS.spot(...FOOTHILLS.quarry.point(0, 0));
  return [
    { kind: 'station', to: FOOTHILLS.stationHouse, height: 4.7 },
    { kind: 'quarry', to: quarry, height: 4.7 },
    { kind: 'dam', to: FOOTHILLS.dam.to, height: 4.7 },
    { kind: 'mill', to: FOOTHILLS.mill, height: 3.8 },
    { kind: 'chateau', to: FOOTHILLS.chateau, height: 2.9 },
  ];
}

// --- Things that stand in the square ---------------------------------------------------------

const AWNINGS = [
  ['#c8452e', '#f3eee0'],
  ['#2f6fb0', '#f3eee0'],
  ['#3f8f5a', '#f3eee0'],
];

/** A stall 2.6 m wide and 1.5 deep in a frame at `x`: a counter with goods on it under a striped awning that slopes to the front. */
function stall(parts, at, x, kind, index) {
  const [red, cream] = AWNINGS[index];
  for (const sx of [-1.2, 1.2]) {
    parts.box(0.08, 2.5, 0.08, DARK_WOOD, at(x + sx, 1.25, -0.65));
    parts.box(0.08, 2.1, 0.08, DARK_WOOD, at(x + sx, 1.05, 0.65));
  }
  parts.box(2.5, 0.9, 0.9, WOOD, at(x, 0.45, 0.25));
  parts.box(2.5, 1.4, 0.06, '#7d5a3c', at(x, 0.7, -0.7));
  // Awning: six strips from the back at 2.5 m to the front at 2.1 m, reaching a little past the posts.
  for (let k = 0; k < 6; k++) {
    parts.box(0.42, 0.05, 1.9, k % 2 ? cream : red, at(x - 1.05 + k * 0.42, 2.3, 0.15, { rx: 0.22 }));
  }
  parts.box(2.55, 0.18, 0.04, red, at(x, 2.02, 1.1));
  // The goods on the counter.
  if (kind === 'apples') {
    parts.box(1.2, 0.2, 0.6, '#a8814f', at(x, 1.0, 0.25));
    for (let k = 0; k < 7; k++) {
      parts.add(new THREE.IcosahedronGeometry(0.13, 0), k % 3 ? '#c0392b' : '#d4a63a', {
        ...at(x - 0.5 + (k % 4) * 0.33, 1.2, 0.1 + (k > 3 ? 0.3 : 0)),
      });
    }
  } else if (kind === 'pumpkins') {
    for (let k = 0; k < 4; k++) {
      parts.add(new THREE.IcosahedronGeometry(0.28, 0), '#e0801f', {
        ...at(x - 0.8 + k * 0.52, 1.18, 0.25 + (k % 2) * 0.2),
        sy: 0.8,
      });
      parts.box(0.06, 0.1, 0.06, '#4f7a3a', at(x - 0.8 + k * 0.52, 1.42, 0.25 + (k % 2) * 0.2));
    }
  } else {
    for (let k = 0; k < 5; k++) {
      parts.box(
        0.46,
        0.18,
        0.24,
        k % 2 ? '#b8803a' : '#c8924a',
        at(x - 0.9 + k * 0.45, 1.0, 0.25 + (k % 2) * 0.22, { ry: (k - 2) * 0.2 }),
      );
    }
  }
}

/** The bus shelter 3.2 m wide: a back and two ends, a slightly tilted roof, a bench and a picture of a bus on its back wall. */
function shelter(parts, at, x) {
  parts.box(3.2, 2.1, 0.1, '#6b8f7a', at(x, 1.05, -0.62));
  for (const side of [-1, 1]) parts.box(0.1, 2.3, 0.1, DARK_WOOD, at(x + side * 1.55, 1.15, 0.62));
  for (const side of [-1, 1]) parts.box(0.06, 2.2, 1.3, '#6b8f7a', at(x + side * 1.58, 1.1, 0));
  parts.box(3.5, 0.1, 1.7, '#8a3a2a', at(x, 2.35, 0, { rx: 0.06 }));
  parts.box(2.4, 0.07, 0.4, WOOD, at(x, 0.5, -0.38));
  for (const side of [-1, 1]) parts.box(0.08, 0.5, 0.36, DARK_WOOD, at(x + side * 1.0, 0.25, -0.38));
  // The picture: a yellow bus on a blue board, wheels and windows.
  parts.box(1.1, 0.8, 0.05, '#2f5f86', at(x, 1.35, -0.55));
  parts.box(0.8, 0.3, 0.06, '#e5b52a', at(x, 1.28, -0.53));
  for (const wx of [-0.22, 0, 0.22]) parts.box(0.14, 0.12, 0.07, '#cfe6f0', at(x + wx, 1.33, -0.52));
  for (const wx of [-0.25, 0.25]) parts.box(0.12, 0.1, 0.07, INK, at(x + wx, 1.1, -0.52));
}

/** A lamp: a post of iron and a lantern that glows at night, on the ground at (x, z). */
function lamp(parts, glow, at, x, z = 0) {
  parts.box(0.12, 3.4, 0.12, '#2f3331', at(x, 1.7, z));
  parts.box(0.3, 0.1, 0.3, '#2f3331', at(x, 3.45, z));
  parts.box(0.3, 0.08, 0.3, '#2f3331', at(x, 3.86, z));
  glow.box(0.24, 0.32, 0.24, '#ffffff', at(x, 3.65, z));
}

function pumpAndTrough(parts, frame) {
  const { at, local } = frame;
  // The stone trough, a hollow of stone with water in it, and the iron pump at one end.
  parts.box(2.0, 0.6, 0.6, STONE, at(-0.7, 0.3, 0));
  parts.box(1.8, 0.06, 0.4, '#5a9bc0', at(-0.7, 0.6, 0));
  parts.box(0.5, 0.5, 0.5, STONE, at(0.6, 0.25, 0));
  parts.box(0.2, 1.1, 0.2, '#4f6b5a', at(0.6, 1.05, 0));
  parts.box(0.34, 0.16, 0.26, '#4f6b5a', at(0.6, 1.66, 0));
  parts.box(0.08, 0.08, 0.5, '#4f6b5a', at(0.6, 1.3, 0.3));
  parts.box(0.08, 0.08, 0.7, '#2f3331', at(0.6, 1.72, -0.25, { rx: 0.3 }));
  return { ax: local(-1.5, 0).x, az: local(-1.5, 0).z, bx: local(0.6, 0).x, bz: local(0.6, 0).z, radius: 0.55 };
}

function noticeBoard(parts, glow, frame) {
  const { at, local } = frame;
  for (const side of [-1, 1]) parts.box(0.12, 2.3, 0.12, DARK_WOOD, at(-0.6 + side * 0.85, 1.15, 0));
  parts.box(2.0, 1.2, 0.1, '#8a6a49', at(-0.6, 1.45, 0));
  parts.box(2.2, 0.1, 0.4, '#8a3a2a', at(-0.6, 2.38, 0, { rx: 0.1 }));
  // Pictures pinned on it: a sun, a fish, a house, a star, a boat, each in two or three blocks of colour.
  // Each drawing is pinned on a sheet, a little further out than the sheet.
  const paper = (lx, ly, w, h, color, out = 0.07) => parts.box(w, h, 0.03, color, at(-0.6 + lx, 1.45 + ly, out));
  paper(-0.65, 0.22, 0.46, 0.42, '#fff4c8');
  paper(-0.65, 0.22, 0.2, 0.2, '#e5b52a', 0.1);
  paper(-0.1, 0.28, 0.5, 0.36, '#cfe6f0');
  paper(-0.16, 0.28, 0.22, 0.12, '#e07a3a', 0.1);
  paper(0.55, 0.22, 0.46, 0.46, '#e8d9c0');
  paper(0.55, 0.14, 0.3, 0.2, '#b04a32', 0.1);
  paper(-0.5, -0.3, 0.5, 0.34, '#d8e8c8');
  paper(-0.5, -0.34, 0.3, 0.12, '#2f6fb0', 0.1);
  paper(0.12, -0.28, 0.4, 0.4, '#fbd9d0');
  paper(0.12, -0.28, 0.14, 0.14, '#c8452e', 0.1);
  paper(0.62, -0.3, 0.4, 0.36, '#cfe0f0');
  paper(0.62, -0.38, 0.28, 0.1, '#8a5a38', 0.1);
  // The postbox: yellow, on a short post, with a dark slot and a lighter horn painted on it.
  parts.box(0.34, 1.0, 0.34, '#e5b52a', at(0.95, 0.5, 0));
  parts.box(0.3, 0.12, 0.3, '#c89a1f', at(0.95, 1.05, 0));
  parts.box(0.2, 0.04, 0.04, INK, at(0.95, 0.85, 0.18));
  parts.box(0.12, 0.12, 0.04, '#2f2f30', at(0.95, 0.6, 0.18));
  lamp(parts, glow, at, 1.55);
  return { ax: local(-1.6, 0).x, az: local(-1.6, 0).z, bx: local(1.6, 0).x, bz: local(1.6, 0).z, radius: 0.4 };
}

/** The bench right round the old lime tree, which is planted with the village's other trees (see foothouses.js). */
function limeBench(parts, frame) {
  const { local } = frame;
  const { x, z } = local(0, 0);
  const y = terrainHeight(x, z);
  const segments = 8;
  for (let k = 0; k < segments; k++) {
    const a = (k / segments) * Math.PI * 2;
    const [sx, sz] = [x + Math.cos(a) * 1.55, z + Math.sin(a) * 1.55];
    parts.box(1.25, 0.09, 0.42, WOOD, { x: sx, y: y + 0.52, z: sz, ry: -a + Math.PI / 2 });
    parts.box(0.1, 0.5, 0.36, DARK_WOOD, { x: sx, y: y + 0.26, z: sz, ry: -a + Math.PI / 2 });
  }
  return { x, z, radius: 2.0 };
}

/** The maypole: a tall painted pole on a stone, a wreath at its top. Its ribbons hang from the rig. */
function maypole(parts, frame) {
  const { local } = frame;
  const { x, z } = local(0, 0);
  const y = terrainHeight(x, z);
  parts.add(new THREE.CylinderGeometry(0.5, 0.58, 0.4, 8), STONE, { x, y: y + 0.2, z });
  parts.add(new THREE.CylinderGeometry(0.1, 0.14, 6.2, 8), '#f1ede2', { x, y: y + 3.4, z });
  for (let k = 0; k < 6; k++)
    parts.add(new THREE.CylinderGeometry(0.15, 0.15, 0.3, 8), k % 2 ? '#c8452e' : '#2f6fb0', {
      x,
      y: y + 0.9 + k * 0.9,
      z,
    });
  const wreath = 10;
  for (let k = 0; k < wreath; k++) {
    const a = (k / wreath) * Math.PI * 2;
    parts.box(0.34, 0.16, 0.16, k % 2 ? '#d8b43a' : '#4f7a3a', {
      x: x + Math.cos(a) * 0.5,
      y: y + 6.15,
      z: z + Math.sin(a) * 0.5,
      ry: -a,
    });
  }
  parts.add(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 10), '#6b4a30', { x, y: y + 6.02, z });
  parts.box(0.18, 0.5, 0.18, '#d8a93a', { x, y: y + 6.7, z });
  return { x, z, radius: 0.55 };
}

function signpost(parts) {
  const frame = framer(FOOT_TOWN.signpost);
  const { x, z } = frame.local(0, 0);
  const y = terrainHeight(x, z);
  parts.box(0.18, 5.3, 0.18, WOOD, { x, y: y + 2.65, z });
  parts.box(0.3, 0.12, 0.3, '#5a3a22', { x, y: y + 5.35, z });
  parts.box(0.6, 0.3, 0.6, '#9a948a', { x, y: y + 0.15, z });
  for (const way of ways()) {
    pictureBoard(parts, { x, z }, y + way.height, Math.atan2(way.to.x - x, way.to.z - z), PICTURES[way.kind], 0.0025);
  }
  return { x, z, radius: 0.4 };
}

// --- People ----------------------------------------------------------------------------------

/** A person's place: where they stand in a frame, which way they face and what they do. */
const PEOPLE = ({ market, lime, maypole: pole }) => [
  {
    who: {
      jacket: '#c8452e',
      trousers: '#3d4a5f',
      hat: '#f0ece0',
      build: 'woman',
      shirt: true,
      sleeves: 'short',
      skirt: true,
      apron: '#f0ece0',
      headgear: 'none',
      hairstyle: 'bun',
    },
    // Behind the counter of the bread stall, between it and the stall's back, facing whoever comes to buy.
    frame: market,
    at: [4.35, -0.45],
    face: 0,
    kind: 'seller',
  },
  {
    who: { jacket: '#2f6fb0', trousers: '#5a4a3a', hat: '#e5b52a', headgear: 'straw', beard: true },
    // The two who talk: most of a metre apart, turned to each other and a little to the square.
    frame: lime,
    at: [-0.5, 2.75],
    face: 1.2,
    kind: 'talker',
    phase: 0,
  },
  {
    who: {
      jacket: '#3f8f5a',
      trousers: '#38465a',
      hat: '#c8452e',
      build: 'woman',
      headgear: 'beanie',
      hairstyle: 'long',
      rucksack: '#7d5a3c',
    },
    frame: lime,
    at: [0.42, 2.8],
    face: -1.2,
    kind: 'talker',
    phase: 2,
  },
  {
    who: {
      jacket: '#e4a53a',
      shirt: true,
      sleeves: 'short',
      trousers: '#3d5f8a',
      shorts: true,
      hat: '#c8452e',
      build: 'youngster',
    },
    frame: pole,
    at: [0.4, 1.3],
    face: 0.6,
    kind: 'child',
  },
];

/** The ribbons hanging from the maypole's top, in the colours of the stalls' awnings and more. */
const RIBBONS = ['#c8452e', '#2f6fb0', '#e5b52a', '#3f8f5a', '#f0ece0', '#c8452e', '#2f6fb0', '#e5b52a'];

/** Builds it all at once (see footSquareSlices). */
export const buildFootSquare = (group, obstacles) => runToEnd(footSquareSlices(group, obstacles));

/** Builds the village square, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* footSquareSlices(group, obstacles) {
  const parts = new PartsBuilder();
  const glow = new PartsBuilder();
  const frames = Object.fromEntries(
    ['market', 'pump', 'notice', 'lime', 'maypole'].map(name => [name, framer(FOOT_TOWN[name])]),
  );

  // The cobbled round: a pale disc with a darker rim, laid just over the ground.
  const middle = FOOTHILLS.square;
  const ground = terrainHeight(middle.x, middle.z);
  parts.add(new THREE.CylinderGeometry(13, 13, 0.1, 40), '#a99a76', { x: middle.x, y: ground - 0.01, z: middle.z });
  parts.add(new THREE.CylinderGeometry(12.2, 12.2, 0.1, 40), '#cfc29e', { x: middle.x, y: ground, z: middle.z });
  yield 'ground';

  // The market row: bus shelter, a lamp, three stalls, a lamp. Its middle is the frame's origin.
  const { at: marketAt, local: marketLocal, rotation: marketTurn } = frames.market;
  const row = [
    { kind: 'shelter', width: 3.2 },
    { kind: 'lamp', width: 0.3 },
    { kind: 'apples', width: 2.6, stall: 0 },
    { kind: 'pumpkins', width: 2.6, stall: 1 },
    { kind: 'bread', width: 2.6, stall: 2 },
    { kind: 'lamp', width: 0.3 },
  ];
  const span = row.reduce((sum, item) => sum + item.width, 0) + (row.length - 1) * 0.3;
  // The bus shelter's roof and the stalls' awnings keep the rain off what is under them (see world/roofs.js).
  const floor = marketAt(0, 0, 0).y;
  const under = (x, z, halfX, halfZ, height) =>
    roofOverBox({ ...marketLocal(x, z), halfX, halfZ, rotation: marketTurn, floor, height: () => floor + height });
  const roofed = [];
  let cursor = -span / 2;
  for (const item of row) {
    const x = cursor + item.width / 2;
    cursor += item.width + 0.3;
    if (item.kind === 'shelter') {
      shelter(parts, marketAt, x);
      roofed.push(under(x, 0, 1.75, 0.85, 2.3));
    } else if (item.kind === 'lamp') lamp(parts, glow, marketAt, x);
    else {
      stall(parts, marketAt, x, item.kind, item.stall);
      roofed.push(under(x, 0.15, 1.3, 0.95, 2.1));
    }
  }
  obstacles.push({ ...marketLocal(0, 0), halfX: span / 2 + 0.1, halfZ: 0.8, rotation: marketTurn, radius: 0 });
  yield 'market';

  obstacles.push(pumpAndTrough(parts, frames.pump));
  obstacles.push(noticeBoard(parts, glow, frames.notice));
  obstacles.push(limeBench(parts, frames.lime));
  obstacles.push(maypole(parts, frames.maypole));
  yield 'furniture';
  lamp(parts, glow, frames.maypole.at, 1.4, 0.9);
  obstacles.push({ ...frames.maypole.local(1.4, 0.9), radius: 0.2 });
  obstacles.push(signpost(parts));
  for (const person of PEOPLE(frames).slice(1)) obstacles.push({ ...person.frame.local(...person.at), radius: 0.4 });
  yield 'furniture';

  const lit = createGlowMaterial();
  group.add(
    parts.mesh({
      material: flatMaterial('#ffffff', {
        vertexColors: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    }),
  );
  const glowMesh = lampHearths(glow.mesh({ material: lit, castShadow: false }));
  group.add(glowMesh);
  yield 'meshes';

  // --- The people, the ribbons, the balloon and the dog: one rig. -------------------------------
  const folk = PEOPLE(frames);
  yield 'meshes';
  const pole = frames.maypole.local(0, 0);
  const poleY = terrainHeight(pole.x, pole.z);
  const ribbonGeometries = RIBBONS.map(color =>
    new PartsBuilder().box(0.09, 3.1, 0.02, color, { y: -1.55 }).geometry(),
  );
  const balloon = new PartsBuilder()
    .add(new THREE.IcosahedronGeometry(0.3, 1), '#d8332a', { y: 1.5, sy: 1.15 })
    .beam({ x: 0, y: 0, z: 0 }, { x: 0, y: 1.2, z: 0 }, 0.012, '#f0ece0')
    .geometry();
  const dogParts = [
    new PartsBuilder({ bevel: 0.04 })
      .add(new THREE.IcosahedronGeometry(0.22, 0), '#b78a5a', { y: 0.16, sx: 1.6, sy: 0.75, sz: 0.85 })
      .box(0.2, 0.16, 0.2, '#6b4a30', { x: -0.4, y: 0.12, rz: 0.4 })
      .geometry(),
    new PartsBuilder({ bevel: 0.04 })
      .box(0.3, 0.24, 0.26, '#b78a5a', { x: 0.14, y: 0.02 })
      .box(0.12, 0.1, 0.14, '#3a2a20', { x: 0.32, y: -0.02 })
      .box(0.1, 0.16, 0.06, '#6b4a30', { x: 0.08, y: 0.06, z: 0.15 })
      .box(0.1, 0.16, 0.06, '#6b4a30', { x: 0.08, y: 0.06, z: -0.15 })
      .geometry(),
  ];
  const crowd = createCrowd(
    folk.map(person => lookFrom(person.who)),
    {
      others: [...ribbonGeometries, balloon, ...dogParts],
      receiveShadow: true,
      reach: { x: middle.x, y: ground + 3, z: middle.z, radius: 75 },
    },
  );
  const { rig } = crowd;
  const ribbonFirst = crowd.first;
  const balloonPart = ribbonFirst + RIBBONS.length;
  const dogBody = balloonPart + 1;
  const dogHead = dogBody + 1;
  group.add(crowd.mesh);
  yield 'people';

  const dogFrame = framer(FOOTHILLS.village.pub);
  const dogAt = dogFrame.local(FOOT_TOWN.dog.x, FOOT_TOWN.dog.z);
  const dogYaw = dogFrame.rotation;
  const tmp = new THREE.Matrix4();
  const tmp3 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const ONE = new THREE.Vector3(1, 1, 1);
  const quat = new THREE.Quaternion();
  const personMatrix = new THREE.Matrix4();
  let headLift = 0;
  let time = 0;
  let eye = { x: 0, z: 0 };
  /** Where the player is, once they have been: people far from there are their far shapes. */
  let watcher = null;

  /** Where the child's raised hand is in the child, once it has been worked out: the balloon's string starts there. */
  const grip = new THREE.Vector3(0.15, 1.2, 0.1);
  const BALLOON = 0.82;

  function move(time, dt) {
    for (const [index, person] of folk.entries()) {
      const spot = person.frame.local(...person.at);
      const y = terrainHeight(spot.x, spot.z);
      const face = person.frame.rotation + person.face;
      personMatrix.compose(tmp3.set(spot.x, y, spot.z), quat.setFromAxisAngle(up, face), ONE);
      const t = time + (person.phase ?? index * 1.7);
      crowd.put(
        index,
        personMatrix,
        () => {
          const talk = person.kind === 'talker' ? 1 : 0;
          const sway = Math.sin(t * 0.7) * 0.03;
          const gesture = talk ? Math.max(0, Math.sin(t * 1.4 + 1)) : 0;
          const turns = {
            ...STANDING,
            torso: { rx: sway },
            head: { ry: Math.sin(t * 0.5) * (talk ? 0.35 : 0.2), rx: talk ? Math.sin(t * 2.4) * 0.06 : 0 },
          };
          if (person.kind === 'seller') {
            // The seller's hands are over the counter: one rests on its edge, the other sets the loaves straight.
            turns.armL = { rx: -0.38 + Math.sin(t * 1.1) * 0.1, rz: -0.08 };
            turns.foreL = { rx: -0.9 + Math.sin(t * 1.1 + 0.6) * 0.18, rz: 0.2 };
            turns.armR = { rx: -0.32, rz: 0.08 };
            turns.foreR = { rx: -0.95, rz: -0.15 };
          } else if (person.kind === 'child') {
            // The hand with the string in it is up over the head.
            turns.armL = { rx: -2.45, rz: -0.12 };
            turns.foreL = { rx: -0.35 };
            turns.head = { ...turns.head, rx: -0.2 };
          } else {
            // Who talks lifts a hand to it now and then, palm up.
            turns.armL = { rx: -gesture * 0.4, rz: -0.1 };
            turns.foreL = { rx: -0.22 - gesture * 1.05, rz: 0.05, twist: -gesture * 0.8 };
            turns.armR = { rx: Math.sin(t * 0.9) * 0.05 - gesture * 0.1, rz: 0.1 };
          }
          return turns;
        },
        watcher,
      );
      if (person.kind === 'child') {
        // The balloon on its string from the child's raised hand, bobbing and turning in the air.
        const child = crowd.people[index];
        if (child.shown === 'near') {
          grip
            .fromArray(child.hands.foreL)
            .applyMatrix4(crowd.limb(index, 'foreL'))
            .applyMatrix4(tmp.copy(personMatrix).invert());
        }
        const held = new THREE.Matrix4().multiplyMatrices(personMatrix, tmp.makeTranslation(grip.x, grip.y, grip.z));
        rig.set(
          balloonPart,
          pose({
            rz: Math.sin(time * 1.3) * 0.12,
            rx: Math.sin(time * 0.9) * 0.1,
            sx: BALLOON,
            sy: BALLOON,
            sz: BALLOON,
          }),
          held,
        );
      }
    }
    // The ribbons: each hangs from the wreath and swings out and round a little in the breeze.
    RIBBONS.forEach((_, k) => {
      const a = (k / RIBBONS.length) * Math.PI * 2;
      const sway = Math.sin(time * 1.1 + k * 0.9) * 0.18;
      rig.set(
        ribbonFirst + k,
        pose({
          x: pole.x + Math.cos(a) * 0.3,
          y: poleY + 5.95,
          z: pole.z + Math.sin(a) * 0.3,
          ry: -a + Math.PI / 2,
          rx: 0.12 + sway,
          rz: Math.sin(time * 0.8 + k) * 0.1,
        }),
      );
    });
    // The dog: asleep with its head down, lifted to look when a car comes within 14 m.
    const near = Math.hypot(eye.x - dogAt.x, eye.z - dogAt.z) < 14;
    headLift = damp(headLift, near ? 1 : 0, 2.4, dt);
    const base = { x: dogAt.x, y: terrainHeight(dogAt.x, dogAt.z), z: dogAt.z, ry: dogYaw };
    rig.set(dogBody, pose({ ...base, y: base.y + Math.sin(time * 1.6) * 0.01 }));
    rig.set(
      dogHead,
      pose({
        x: dogAt.x + Math.cos(dogYaw) * 0.35,
        y: base.y + 0.24 + headLift * 0.14,
        z: dogAt.z - Math.sin(dogYaw) * 0.35,
        ry: dogYaw + headLift * Math.sin(time * 0.7) * 0.3,
        rz: 0.5 * (1 - headLift),
      }),
    );
  }
  move(0, 0);
  crowd.settle();
  yield 'dog';

  // --- The geese: the farms' hens' own making, with a flock of their own. ---------------------
  const geese = createChickens(group, {
    yards: [FOOT_TOWN.geese],
    hen: gooseGeometry(),
    rooster: null,
    seed: 6151,
    models: { hen: 'goose' },
    scale: GOOSE_SCALE,
  });
  yield 'dog';
  // The geese are put where they start, with nobody near enough to frighten them, for the square's reach to be measured from.
  geese.update(0, { x: FOOT_TOWN.geese.x + 100, z: FOOT_TOWN.geese.z });

  return {
    /** The bus shelter's roof and the stalls' awnings. */
    shelters: roofed,
    update(dt, night, player) {
      time += dt;
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.6;
      if (player) eye = watcher = player;
      move(time, dt);
      crowd.flush();
      if (player) geese.update(dt, player);
    },
    hearHorn: (x, z) => geese.hearHorn(x, z),
    getState: () => ({ headLift }),
  };
}

/** How much smaller than its model a goose on the square is: as tall as the one built here. */
const GOOSE_SCALE = 0.7;

/** A goose facing +X: a long neck and a flat orange bill, built as the hens are: drawn if the model can't be had. */
function gooseGeometry() {
  const parts = new PartsBuilder({ bevel: 0.07 })
    .add(new THREE.IcosahedronGeometry(0.34, 0), '#ffffff', { y: 0.5, sx: 1.4, sy: 0.9, sz: 0.85 })
    .box(0.12, 0.5, 0.12, '#ffffff', { x: 0.36, y: 0.88, rz: -0.2 })
    .box(0.2, 0.15, 0.16, '#ffffff', { x: 0.44, y: 1.12 })
    .box(0.18, 0.06, 0.1, '#e08a2a', { x: 0.6, y: 1.1 })
    .box(0.14, 0.2, 0.2, '#ffffff', { x: -0.45, y: 0.6, rz: -0.5 });
  for (const z of [-0.1, 0.1]) parts.box(0.05, 0.26, 0.05, '#e08a2a', { y: 0.13, z });
  return parts.geometry();
}
