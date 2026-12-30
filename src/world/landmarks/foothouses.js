// The foothills' village as it is on the farmland below the mountains: eight plastered houses
// with roofs of red tile along the street and round the square, some with their long side to it and some with a curved
// white-edged gable and a gateway beside it, each in a fenced front
// garden with its woodpile and washing, a baroque church with an onion dome in its churchyard
// (models/villagechurch.py; `plainChurch` below where that file can't be had), and
// the pub with its tables under two chestnut trees. All of it is one mesh, in which the windows
// light up at night (see windowlight.js); the smoke from three chimneys is another.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS, FOOT_TOWN } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import {
  Faces,
  WINDOWS,
  addBand,
  addBarnDoors,
  addBench,
  addChimney,
  addCornerBoards,
  addDoor,
  addDownpipe,
  addFlowerBox,
  addFooting,
  addGableRoof,
  addLogStack,
  addWallLamp,
  addWindow,
  atticGeometry,
  blockGeometry,
  gabledHouse,
  litAtNight,
  toned,
  wallsOf,
} from './house.js';
import { DARK_WOOD, PLASTER, STONE, TILE, TRIM, WOOD, createSmokes, halfHipRoof, plantTrees } from './footkit.js';

const { houses, church, pub } = FOOTHILLS.village;

/** The tiles of the roofs, weathered, one colour to a house. */
const TILES = ['#a9523c', '#9b4a38', '#b05c42', '#a24e3a'];
/** How the tiles are laid. */
const LAID = { courses: 6, pieces: 3, ridgeTiles: 6 };
/** Windows in a band of white plaster, and brown ones in the same. */
const WHITE_SASH = WINDOWS.village;
const BROWN_SASH = { ...WINDOWS.village, frame: '#6b4a35' };
const EAVE = 3.2;

/**
 * Each house: its walls and roof, where its door is, and what else it has. The ones with `curved` stand with their
 * gable to the street, and a gateway beside it; the rest lie along it, with a porch or a bench at the door.
 */
const SPECS = [
  { wall: 0, width: 8, depth: 5.6, door: -2.4, porch: true, shutters: '#4f6f55', smoke: false, dx: -1.5 },
  { wall: 1, width: 6.8, depth: 6.3, door: 1.9, curved: true, smoke: true },
  { wall: 2, width: 8.4, depth: 5.8, door: -2.6, porch: true, barn: true, smoke: false },
  { wall: 3, width: 6.6, depth: 6.2, door: 1.9, curved: true, smoke: true },
  { wall: 4, width: 8, depth: 5.6, door: -2.4, porch: true, shutters: '#8a4a3a', smoke: false },
  { wall: 1, width: 8.4, depth: 5.6, door: 2.6, barn: true, smoke: false },
  { wall: 0, width: 6.8, depth: 6.2, door: -1.9, curved: true, smoke: true },
  { wall: 2, width: 6.2, depth: 4.6, door: 1.6, shutters: '#4f6f55', smoke: false, half: 3.6, front: 4.2, dz: -1 },
];
/** The fenced plot each stands in: from its back, which is 4.4 m behind its middle, to the front fence. */
const PLOT = { back: -4.4, front: 6.4 };

/**
 * The outline of a curved gable, half of it, from its foot up to its peak: how far out from the middle and how high above
 * the eaves, for a roof `half` as wide that rises by `rise`. It keeps a little above the slope of the roof behind it.
 */
function curvedOutline(half, rise) {
  const shoulder = rise * 0.58;
  return [
    [half + 0.52, -0.42],
    [half + 0.56, -0.2],
    [half + 0.56, 0.16],
    [half * 0.98, 0.34],
    [half * 0.8, rise * 0.29],
    [half * 0.66, rise * 0.45],
    [half * 0.6, shoulder],
    [half * 0.48, shoulder + 0.14],
    [half * 0.36, rise * 0.8],
    [half * 0.3, rise * 0.98],
    [half * 0.27, rise + 0.12],
    [half * 0.17, rise + 0.36],
    [0, rise + 0.46],
  ];
}

/**
 * A curved gable of plaster on a wall at `place`, the middle of the eaves: `half` as wide as the roof behind it that
 * rises by `rise`, `thick` from the wall's face backwards, with a white coping all along its edge.
 */
function addCurvedGable(parts, place, { half, rise, thick, color }) {
  const line = curvedOutline(half, rise);
  const faces = new Faces();
  const shade = y => (y < 0.2 ? 0.94 : 1);
  for (let k = 0; k + 1 < line.length; k++) {
    const [[x0, y0], [x1, y1]] = [line[k], line[k + 1]];
    for (const [z, way] of [
      [0, 1],
      [-thick, -1],
    ]) {
      const strip = [
        [-x0, y0, z, shade(y0)],
        [x0, y0, z, shade(y0)],
        [x1, y1, z, shade(y1)],
        [-x1, y1, z, shade(y1)],
      ];
      faces.face(x1 ? strip : strip.slice(0, 3), [0, 0, way], color);
    }
    for (const side of [-1, 1])
      faces.face(
        [
          [side * x0, y0, 0],
          [side * x0, y0, -thick],
          [side * x1, y1, -thick],
          [side * x1, y1, 0],
        ],
        [side * (y1 - y0), x0 - x1, 0],
        color,
      );
  }
  const [foot] = line;
  faces.face(
    [
      [-foot[0], foot[1], 0],
      [foot[0], foot[1], 0],
      [foot[0], foot[1], -thick],
      [-foot[0], foot[1], -thick],
    ],
    [0, -1, 0],
    color,
  );
  // The coping: a band along the outline, from a little inside it to a little outside, that stands out before and behind.
  const all = [
    ...line.slice(2),
    ...line
      .slice(2, -1)
      .reverse()
      .map(([x, y]) => [-x, y]),
  ];
  const normal = ([ax, ay], [bx, by]) => {
    const long = Math.hypot(bx - ax, by - ay);
    return [(by - ay) / long, (ax - bx) / long];
  };
  const edges = all.map((p, i) => {
    const [n, m] = [
      normal(all[Math.max(0, i - 1)], all[Math.max(1, i)]),
      normal(all[Math.min(i, all.length - 2)], all[Math.min(i + 1, all.length - 1)]),
    ];
    const reach = 1 + n[0] * m[0] + n[1] * m[1];
    const [dx, dy] = [(n[0] + m[0]) / reach, (n[1] + m[1]) / reach];
    const off = by => [p[0] + dx * by, p[1] + dy * by];
    return [off(-0.17), off(0.06)];
  });
  const [near, far] = [-thick - 0.05, 0.07];
  for (let i = 0; i + 1 < edges.length; i++) {
    const [[a, b], [c, d]] = [edges[i], edges[i + 1]];
    const [nx, ny] = normal(all[i], all[i + 1]);
    faces.face(
      [
        [...a, far],
        [...b, far],
        [...d, far],
        [...c, far],
      ],
      [0, 0, 1],
      TRIM,
    );
    faces.face(
      [
        [...a, near],
        [...b, near],
        [...d, near],
        [...c, near],
      ],
      [0, 0, -1],
      TRIM,
    );
    faces.face(
      [
        [...b, near],
        [...b, far],
        [...d, far],
        [...d, near],
      ],
      [nx, ny, 0],
      TRIM,
    );
    faces.face(
      [
        [...a, near, 0.7],
        [...a, far, 0.7],
        [...c, far, 0.7],
        [...c, near, 0.7],
      ],
      [-nx, -ny, 0],
      TRIM,
    );
  }
  for (const [[a, b], way] of [
    [edges[0], -1],
    [edges.at(-1), -1],
  ])
    faces.face(
      [
        [...a, near],
        [...b, near],
        [...b, far],
        [...a, far],
      ],
      [0, way, 0],
      TRIM,
    );
  parts.add(faces.geometry(), null, place);
}

/** A little gabled roof of tiles on two posts over a door at `lx` in the wall at `front`, let into the eaves behind it. */
function doorPorch(parts, frame, lx, front, { roof, walls }) {
  const { at } = frame;
  const [half, out] = [0.95, 1.25];
  for (const side of [-1, 1])
    parts.box(0.13, 2.75, 0.13, DARK_WOOD, at(lx + side * (half - 0.12), 1.2, front + out - 0.12));
  parts.box(half * 2 + 0.1, 0.55, out + 0.1, STONE, at(lx, -0.1, front + out / 2));
  const place = at(lx, 0, front + out / 2 - 0.25);
  const shape = { width: half * 2, depth: out + 0.5, eave: 2.5, ridge: 3.35 };
  parts.add(atticGeometry(shape.width, shape.depth, shape.eave, shape.ridge), walls, place);
  parts.box(half * 2 + 0.02, 0.14, out + 0.45, TRIM, at(lx, 2.46, front + out / 2 - 0.23));
  addGableRoof(parts, place, { ...shape, overhang: 0.18, thickness: 0.1, roof, trim: TRIM });
}

/** A gateway through a wall beside a house, `width` wide with its middle at `lx`: a wall with an arch of tiles for its top and two doors of boards. */
function gateway(parts, frame, lx, front, width, { roof, walls }) {
  const { at } = frame;
  const [thick, high] = [0.4, 2.75];
  parts.add(blockGeometry(width, thick, -0.3, high, { eaves: false }), walls, at(lx, 0, front - thick / 2));
  parts.add(
    atticGeometry(thick + 0.24, width + 0.04, high - 0.02, high + 0.28),
    roof,
    at(lx, 0, front - thick / 2, { ry: frame.rotation + Math.PI / 2 }),
  );
  addBarnDoors(parts, at(lx, 0.02, front), { width: width - 0.75, height: 2.2, color: '#7a5a3e', trim: TRIM });
}

/** A sunflower's head, facing +Z, and one of its leaves. */
const SUNFLOWER = {
  petals: new THREE.CylinderGeometry(0.24, 0.16, 0.07, 8).rotateX(Math.PI / 2),
  heart: new THREE.CylinderGeometry(0.12, 0.13, 0.09, 6).rotateX(Math.PI / 2),
  leaf: new THREE.BoxGeometry(0.3, 0.03, 0.18),
};

/** A picket fence along the line (x0, z0) to (x1, z1) of a frame, posts every metre or so and two rails. */
function fence(parts, frame, x0, z0, x1, z1, { height = 0.95, color = '#e7e1cf' } = {}) {
  const length = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.max(1, Math.round(length / 1.1));
  const turn = Math.atan2(x1 - x0, z1 - z0);
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  for (const y of [0.35, 0.72])
    parts.box(0.05, 0.07, length, color, frame.at(mx, y, mz, { ry: frame.rotation + turn }));
  for (let k = 0; k <= count; k++) {
    const t = k / count;
    const [px, pz] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
    parts.box(0.08, height, 0.08, color, {
      ...frame.local(px, pz),
      y: frame.ground(px, pz) + height / 2 - 0.1,
      ry: frame.rotation,
    });
  }
}

/**
 * One house with its garden, woodpile and washing. Returns its box and where its chimney smokes, if it does.
 */
function* house(parts, site, spec, index) {
  const frame = framer({ ...framer(site).local(spec.dx ?? 0, spec.dz ?? 0), rotation: site.rotation });
  const { at, local, rotation } = frame;
  const { width, depth, curved } = spec;
  const walls = PLASTER[spec.wall];
  const roof = TILES[index % TILES.length];
  const style = index % 3 === 1 ? BROWN_SASH : WHITE_SASH;
  const half = spec.half ?? 5;
  // A house with a gateway stands to the side of its plot, away from it.
  const toward = Math.sign(spec.door);
  const x = curved ? -toward * (half - 0.45 - width / 2) : 0;
  const z = PLOT.back + depth / 2;
  const front = z + depth / 2;
  const ridge = curved ? 6.5 : 6.2;
  const door = x + spec.door;
  // A curved gable stands on a wall of its own in front of the end of the roof, and hides it.
  const wall = curved ? 0.5 : 0;
  gabledHouse(parts, frame, {
    x,
    z: z - wall / 2,
    width,
    depth: depth - wall,
    eave: EAVE,
    ridge,
    overhang: curved ? 0.34 : 0.5,
    ridgeAlong: curved ? 'z' : 'x',
    walls,
    roof,
    trim: TRIM,
    tiles: LAID,
  });
  if (wall) parts.add(blockGeometry(width + 0.04, wall + 0.1, 0, EAVE), walls, at(x, 0, front - wall / 2 - 0.05));
  yield 'houses';
  addFooting(parts, frame, { x, z, width, depth, height: 0.3, out: 0.12 });
  const on = wallsOf(frame, { x, z, width, depth });
  const round = { width, depth };
  const gaps = [['front', spec.door - 0.78, spec.door + 0.78]];
  if (spec.barn) gaps.push(['right', -1.6, 1.6]);
  // The foot of the walls is painted darker, against the splashes, and a moulding runs under the eaves.
  addBand(parts, on, { ...round, low: 0.28, high: 0.72, out: 0.03, color: toned(walls, 0.7), gaps });
  addBand(parts, on, {
    ...round,
    low: EAVE - 0.24,
    high: EAVE - 0.04,
    out: 0.08,
    color: TRIM,
    sides: curved ? ['front', 'right', 'left'] : ['front', 'back'],
  });
  addCornerBoards(parts, frame, { x, z, width, depth, base: 0.7, top: EAVE - 0.22, color: TRIM, size: 0.36 });
  yield 'houses';

  const slots = curved
    ? [-spec.door * 1.05, 0].map(k => k - toward * 0.1)
    : [-2.4, 0, 2.4].map(k => k * (width / 8)).filter(k => Math.abs(k - spec.door) > 1.6);
  slots.forEach((k, i) => {
    const place = on.front(k, 1.72);
    addWindow(parts, place, { width: 0.9, height: 1.15, style, shutters: spec.shutters, lit: i === 0 || undefined });
    if (i === index % 2) addFlowerBox(parts, place, { width: 1.1, flowers: index % 2 ? '#d98a9c' : '#c8553d' });
  });
  addDoor(parts, on.front(spec.door, 0.18), {
    width: 1,
    height: 2,
    color: index % 2 ? '#5b4636' : '#4d6152',
    frame: '#6f5642',
    surround: TRIM,
    rise: 0.18,
    pane: true,
  });
  addWallLamp(parts, on.front(spec.door - toward * 0.95, 2.3));
  yield 'houses';

  let stack;
  if (curved) {
    const gable = { half: width / 2, rise: ridge - EAVE, thick: 0.5, color: walls };
    addCurvedGable(parts, at(x, EAVE, front + 0.03), gable);
    for (const side of [-1, 1])
      addWindow(parts, at(x + side * 0.78, EAVE + 1.05, front + 0.03), { width: 0.55, height: 0.75, style });
    yield 'houses';
    addBand(
      parts,
      { front: (along, y) => at(x + along, y, front + 0.03) },
      {
        width: width * 0.62,
        depth,
        low: EAVE + (ridge - EAVE) * 0.6,
        high: EAVE + (ridge - EAVE) * 0.6 + 0.12,
        out: 0.06,
        color: TRIM,
        sides: ['front'],
      },
    );
    addWindow(parts, on.back(0, 4.3), { width: 0.65, height: 0.8, style });
    for (const side of ['left', 'right']) addWindow(parts, on[side](0.4, 1.72), { width: 0.9, height: 1.15, style });
    gateway(parts, frame, x + toward * (width / 2 + 1.05), front - 0.3, 2.14, { roof, walls });
    stack = [x - toward * 0.75, front - 3.6];
  } else {
    for (const end of ['left', 'right']) addWindow(parts, on[end](0, 4.15), { width: 0.65, height: 0.8, style });
    for (const k of [-width * 0.27, width * 0.27])
      addWindow(parts, on.back(k, 1.72), { width: 0.9, height: 1.15, style });
    addDownpipe(parts, on.front(width / 2 - 0.18, 0), { up: EAVE - 0.5, out: 0.46 });
    if (spec.porch) doorPorch(parts, frame, spec.door, front, { roof, walls });
    else addBench(parts, at(spec.door - toward * 2.35, 0, front));
    if (spec.barn) addBarnDoors(parts, on.right(0, 0), { width: 2.5, height: 2.45, color: '#7a5a3e', trim: TRIM });
    stack = [width * 0.26, z - 0.75];
  }
  // The chimney comes up through the slope of the roof a little off the ridge.
  const slope = ridge - ((ridge - EAVE) * 0.75) / ((curved ? width : depth) / 2);
  addChimney(parts, at(stack[0], slope, stack[1]), {
    size: 0.6,
    from: 0.5,
    top: ridge + 0.85 - slope,
    color: index % 2 ? '#a9654e' : '#d8cdb4',
    cap: '#9a978a',
    collar: true,
  });
  // The woodpile against an end wall, under the eaves.
  const pile = spec.barn || (curved && toward > 0) || spec.door > 0 ? 'left' : 'right';
  yield 'houses';
  addLogStack(parts, on[pile](curved ? 1.6 : 0.4, 0.02), { width: 1.8, rows: 3 });

  // The garden: a fence on three sides and across the front, beds of sunflowers or cabbages.
  const { back } = PLOT;
  const fenceZ = spec.front ?? PLOT.front;
  fence(parts, frame, -half, fenceZ, half, fenceZ);
  fence(parts, frame, -half, fenceZ, -half, back);
  fence(parts, frame, half, fenceZ, half, back);
  yield 'houses';
  fence(parts, frame, -half, back, half, back);
  // The gate in it, of pickets on two rails between posts of its own.
  const gate = door * 0.9;
  for (const side of [-0.62, 0.62]) parts.box(0.12, 1.3, 0.12, '#e7e1cf', at(gate + side, 0.6, fenceZ));
  for (const y of [0.4, 0.85]) parts.box(1.2, 0.08, 0.05, '#e7e1cf', at(gate, y, fenceZ + 0.05));
  for (let k = 0; k < 5; k++)
    parts.box(
      0.13,
      0.95 + 0.08 * (2 - Math.abs(k - 2)),
      0.04,
      '#e7e1cf',
      at(gate - 0.42 + k * 0.21, 0.6, fenceZ + 0.09),
    );
  const sunflowers = index % 2 === 0;
  for (const bx of [-3.4, -1.7, 1.7, 3.4]) {
    for (let k = 0; k < 3; k++) {
      const gz = front + 1.5 + k * 0.9;
      if (Math.abs(bx - door) < 1.2 || gz > fenceZ - 0.5) continue;
      const base = frame.ground(bx, gz);
      const lift = (y, dz = 0, extra = {}) => ({ ...local(bx, gz + dz), y: base + y, ry: rotation, ...extra });
      if (sunflowers) {
        const tall = 1.5 + (k % 2) * 0.3;
        parts.box(0.06, tall + 0.1, 0.06, '#4f7a3a', lift(tall / 2 - 0.05));
        parts.add(SUNFLOWER.petals, '#e0b13a', lift(tall + 0.1, 0.05));
        parts.add(SUNFLOWER.heart, '#5a3a22', lift(tall + 0.1, 0.07));
        for (const [side, up] of [
          [-1, 0.45],
          [1, 0.65],
        ])
          parts.add(
            SUNFLOWER.leaf,
            '#5d8a45',
            lift(tall * up, 0, { rz: side * 0.5, x: local(bx + side * 0.16, gz).x, z: local(bx + side * 0.16, gz).z }),
          );
      } else {
        parts.add(new THREE.IcosahedronGeometry(0.26, 0), k % 2 ? '#7fa65a' : '#6f9650', lift(0.14, 0, { sy: 0.8 }));
      }
    }
    yield 'houses';
  }
  // Washing on a line between two poles down the side of the garden.
  const lineX = -Math.sign(door) * (half - 0.55);
  const [near, far] = [front + 0.7, fenceZ - 0.5];
  for (const lz of [near, far]) parts.box(0.08, 2.3, 0.08, DARK_WOOD, at(lineX, 1.05, lz));
  parts.box(0.04, 0.04, far - near, '#ece6d2', at(lineX, 2.05, (near + far) / 2));
  const washing = ['#c9705a', '#f0ece0', '#6f97b3', '#d9bd6a'];
  washing.forEach((color, k) =>
    parts.box(0.02, 0.62, 0.55, color, at(lineX, 1.74, near + ((k + 0.7) * (far - near)) / (washing.length + 0.4))),
  );

  return {
    box: {
      ...local(0, (fenceZ + back) / 2),
      halfX: half + 0.2,
      halfZ: (fenceZ - back) / 2 + 0.2,
      rotation,
      radius: 0,
    },
    smoke: spec.smoke ? { ...local(...stack), y: at(0, ridge + 1.2, 0).y } : null,
  };
}

// --- The church ------------------------------------------------------------------------------

/** The church from its model, with the gate of its churchyard, `gate` out in front. */
function churchBuilding(parts, frame, gate) {
  const model = building('villagechurch');
  if (!model) {
    plainChurch(parts, frame);
    return false;
  }
  const { at, rotation } = frame;
  model.add(parts, at(0, 0, 0), ['church']).add(parts, at(0, 0, gate), ['gate']);
  // The four sides of the tower's upper tier.
  const tower = { z: 5, half: 2.08 };
  for (const quarters of [0, 1, 2, 3]) {
    const turn = (quarters * Math.PI) / 2;
    model.add(
      parts,
      at(Math.sin(turn) * tower.half, 0, tower.z + Math.cos(turn) * tower.half, { ry: rotation + turn }),
      ['face'],
    );
  }
  // Tall windows down both sides of the nave and in the slanting ones at its end, with pilasters between.
  for (const side of [-1, 1]) {
    const wall = (name, y, z) =>
      model.add(parts, at(side * 3.3, y, z, { ry: rotation + (side * Math.PI) / 2 }), [name]);
    for (const z of [0.8, -2.2, -5.2]) wall('window', 1.75, z);
    for (const z of [-0.7, -3.7]) wall('lesene', 0, z);
    model.add(parts, at(side * 2.525, 1.75, -8.4, { ry: rotation + side * Math.atan2(2.6, -1.55) }), ['window']);
  }
  return true;
}

/** A tall window with a stepped round top, glowing at night, facing along `ry` from the point `p`. */
function archWindow(parts, p, ry, width, height) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const at = (side, up, out) => ({ x: p.x + cos * side + sin * out, y: p.y + up, z: p.z - sin * side + cos * out, ry });
  const pane = (w, h, up) =>
    parts.add(litAtNight(new THREE.BoxGeometry(w, h, 0.05), 0.8, 1), '#4a6272', at(0, up, 0.03));
  pane(width, height, 0);
  pane(width * 0.75, 0.2, height / 2 + 0.1);
  pane(width * 0.4, 0.2, height / 2 + 0.3);
  parts.box(width + 0.3, height + 0.2, 0.04, TRIM, at(0, 0.1, 0.0));
  parts.box(width * 0.75 + 0.3, 0.2, 0.04, TRIM, at(0, height / 2 + 0.2, 0.0));
  parts.box(width * 0.4 + 0.3, 0.25, 0.04, TRIM, at(0, height / 2 + 0.4, 0.0));
}

function plainChurch(parts, frame) {
  const { at, local, rotation } = frame;
  const WHITE = '#f1ede2';
  const [nave, tower] = [
    { width: 6.6, z0: -8.5, z1: 2.8, eave: 5, ridge: 8.6 },
    { half: 2.3, z: 5, top: 9.6 },
  ];
  const length = nave.z1 - nave.z0;
  const zMid = (nave.z0 + nave.z1) / 2;
  parts.box(nave.width + 0.4, 0.8, length + 0.4, STONE, at(0, 0, zMid));
  parts.box(nave.width, nave.eave, length, WHITE, at(0, nave.eave / 2, zMid));
  const { roof, ends } = halfHipRoof(nave.width, length, nave.eave, nave.ridge, 0.5, 1.6);
  parts.add(roof, TILE, at(0, 0, zMid, { ry: rotation }));
  parts.add(ends, WHITE, at(0, 0, zMid, { ry: rotation }));
  // The apse: a half round at the back under half a cone, each the half of a whole one that stands out of the back wall.
  parts.add(
    new THREE.CylinderGeometry(2.6, 2.6, nave.eave - 0.4, 10),
    WHITE,
    at(0, (nave.eave - 0.4) / 2, nave.z0, { ry: rotation }),
  );
  parts.add(new THREE.ConeGeometry(3.0, 2.2, 10), TILE, at(0, nave.eave + 0.7, nave.z0, { ry: rotation }));
  // Tall windows down both sides and over the door.
  for (const side of [-1, 1]) {
    for (const z of [-5.6, -2.6])
      archWindow(parts, at(side * (nave.width / 2), 2.9, z), rotation + (side * Math.PI) / 2, 0.9, 2.2);
  }
  // The tower at the front, a belfry with openings, a cornice and the dome.
  const front = tower.z + tower.half;
  parts.box(tower.half * 2 + 0.3, 0.8, tower.half * 2 + 0.3, STONE, at(0, 0, tower.z));
  parts.box(tower.half * 2, tower.top, tower.half * 2, WHITE, at(0, tower.top / 2, tower.z));
  parts.box(tower.half * 2 + 0.6, 0.35, tower.half * 2 + 0.6, TRIM, at(0, tower.top + 0.1, tower.z));
  parts.box(1.5, 2.8, 0.14, DARK_WOOD, at(0, 1.4, front + 0.05));
  parts.box(1.9, 0.22, 0.2, TRIM, at(0, 2.9, front + 0.06));
  archWindow(parts, at(0, 5.6, front), rotation, 0.9, 1.5);
  for (const side of [-1, 1])
    archWindow(parts, at(side * tower.half, 5.6, tower.z), rotation + (side * Math.PI) / 2, 0.9, 1.5);
  // The belfry above the cornice: slim, with a dark opening each way, then the onion.
  const belfry = tower.top + 0.28;
  parts.box(2.6, 1.6, 2.6, WHITE, at(0, belfry + 0.8, tower.z));
  for (const [lx, lz, ry] of [
    [0, 1.31, 0],
    [0, -1.31, Math.PI],
    [1.31, 0, Math.PI / 2],
    [-1.31, 0, -Math.PI / 2],
  ]) {
    parts.box(0.8, 1.0, 0.06, '#2a2a2e', at(lx, belfry + 0.8, tower.z + lz, { ry: rotation + ry }));
  }
  parts.box(3.0, 0.3, 3.0, TRIM, at(0, belfry + 1.75, tower.z));
  const dome = belfry + 1.9;
  parts.add(new THREE.SphereGeometry(1.7, 8, 6), '#3a3d45', {
    ...local(0, tower.z),
    y: at(0, dome + 1.2, 0).y,
    sy: 1.25,
  });
  parts.add(new THREE.ConeGeometry(0.5, 1.5, 8), '#3a3d45', { ...local(0, tower.z), y: at(0, dome + 3.5, 0).y });
  const cross = at(0, dome + 4.5, 0);
  parts.box(0.08, 1.1, 0.08, '#d8a93a', { ...local(0, tower.z), y: cross.y });
  parts.box(0.5, 0.08, 0.08, '#d8a93a', { ...local(0, tower.z), y: cross.y + 0.15, ry: rotation });
}

/** How far in front of the church's origin the gate of its yard stands. */
const YARD_GATE = 10;

/** The church and its yard's wall, low and of stone, with a gate in the front of it. Returns the box that is solid. */
function* churchyard(parts, frame) {
  const { at, local, rotation } = frame;
  const wall = { x: 8, back: -10.5, front: YARD_GATE };
  const gate = churchBuilding(parts, frame, wall.front) ? 1 : 0.7;
  const run = (x0, z0, x1, z1) => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    parts.box(
      0.5,
      1.1,
      length,
      STONE,
      at((x0 + x1) / 2, 0.5, (z0 + z1) / 2, { ry: rotation + Math.atan2(x1 - x0, z1 - z0) }),
    );
    // Its coping, of slabs that stand out on both sides.
    parts.box(
      0.66,
      0.12,
      length + 0.66,
      '#bdb9ac',
      at((x0 + x1) / 2, 1.1, (z0 + z1) / 2, { ry: rotation + Math.atan2(x1 - x0, z1 - z0) }),
    );
  };
  run(-wall.x, wall.back, wall.x, wall.back);
  run(-wall.x, wall.back, -wall.x, wall.front);
  run(wall.x, wall.back, wall.x, wall.front);
  run(-wall.x, wall.front, -gate - 0.3, wall.front);
  run(gate + 0.3, wall.front, wall.x, wall.front);
  if (gate < 1) {
    for (const side of [-0.7, 0.7]) parts.box(0.64, 1.8, 0.64, '#bdb9ac', at(side, 0.9, wall.front));
    parts.box(0.9, 1.3, 0.06, '#2f2f30', at(0, 0.7, wall.front));
  }
  return {
    ...local(0, (wall.back + wall.front) / 2),
    halfX: wall.x + 0.3,
    halfZ: (wall.front - wall.back) / 2 + 0.3,
    rotation,
    radius: 0,
  };
}

// --- The pub ---------------------------------------------------------------------------------

/** A bicycle leaning on a wall, its wheels along the wall: frame `at` the point (x, y, z) of the world, along `ry`. */
function bicycle(parts, base, ry) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const spot = (along, y) => ({ x: base.x + sin * along, y: base.y + y, z: base.z + cos * along });
  for (const along of [-0.55, 0.55])
    parts.add(new THREE.TorusGeometry(0.32, 0.03, 4, 10), '#3b3f3c', {
      ...spot(along, 0.34),
      ry: ry + Math.PI / 2,
    });
  const color = '#c4352a';
  parts.beam(spot(-0.55, 0.34), spot(-0.1, 0.62), 0.04, color);
  parts.beam(spot(-0.1, 0.62), spot(0.4, 0.62), 0.04, color);
  parts.beam(spot(0.4, 0.62), spot(0.55, 0.34), 0.04, color);
  parts.beam(spot(-0.55, 0.34), spot(-0.1, 0.34), 0.04, color);
  parts.box(0.1, 0.05, 0.4, '#3b3f3c', { ...spot(0.45, 0.78), ry });
}

/** The pub, with its solid parts added to `obstacles`. Gives back the two trees over its tables. */
function* pubBuilding(parts, frame, obstacles) {
  const trees = [];
  const { at, local, rotation } = frame;
  const [width, depth, eave, ridge] = [12.5, 5.2, 3.1, 5.9];
  const z = -3.4;
  const front = z + depth / 2;
  const walls = '#e6cd92';
  const roof = TILES[2];
  gabledHouse(parts, frame, {
    z,
    width,
    depth,
    eave,
    ridge,
    overhang: 0.5,
    ridgeAlong: 'x',
    walls,
    roof,
    trim: TRIM,
    tiles: { ...LAID, pieces: 5, ridgeTiles: 9 },
    footing: { height: 0.3, out: 0.12 },
  });
  yield 'houses';
  const on = wallsOf(frame, { z, width, depth });
  // The bay in the middle of its front with the door in it, under a curved gable.
  const bay = { x: -1.2, width: 3.5, out: 0.7 };
  const low = { low: 0.28, high: 0.72, out: 0.03, color: toned(walls, 0.7) };
  const high = { low: eave - 0.24, high: eave - 0.04, out: 0.08, color: TRIM };
  const gap = [['front', bay.x - bay.width / 2, bay.x + bay.width / 2]];
  addBand(parts, on, { width, depth, ...low, gaps: gap });
  addBand(parts, on, { width, depth, ...high, sides: ['front', 'back'], gaps: gap });
  addCornerBoards(parts, frame, { z, width, depth, base: 0.7, top: eave - 0.22, color: TRIM, size: 0.36 });
  const face = front + bay.out;
  const deep = bay.out + 0.4;
  const block = { x: bay.x, z: face - deep / 2, width: bay.width, depth: deep };
  parts.add(blockGeometry(bay.width, deep, -0.3, eave, { eaves: false }), walls, at(bay.x, 0, block.z));
  const bays = wallsOf(frame, block);
  addBand(parts, bays, { ...block, ...low, sides: ['front', 'left', 'right'], gaps: [['front', -0.82, 0.82]] });
  const rise = 2.1;
  yield 'houses';
  addCurvedGable(parts, at(bay.x, eave, face + 0.1), { half: bay.width / 2, rise, thick: 0.4, color: walls });
  addGableRoof(parts, at(bay.x, 0, face - 1.35), {
    width: bay.width,
    depth: 2.2,
    eave,
    ridge: eave + rise - 0.25,
    overhang: 0.2,
    roof,
    trim: TRIM,
  });
  addDoor(parts, bays.front(0, 0.18), {
    width: 1.15,
    height: 2.05,
    color: '#4d6152',
    frame: '#6f5642',
    surround: TRIM,
    rise: 0.18,
    pane: true,
    lit: true,
  });
  for (const side of [-1, 1]) addWallLamp(parts, bays.front(side * 1.2, 2.3));
  addWindow(parts, at(bay.x, eave + 0.95, face + 0.1), { width: 0.8, height: 0.8, style: WHITE_SASH, lit: true });
  [-5.3, -3.95, 1.55, 3.1, 4.65].forEach((x, i) => {
    addWindow(parts, on.front(x, 1.72), { width: 0.85, height: 1.15, style: WHITE_SASH, lit: true });
    if (i % 2 === 0) addFlowerBox(parts, on.front(x, 1.72), { width: 1.05 });
  });
  yield 'houses';
  for (const end of ['left', 'right']) {
    addWindow(parts, on[end](0, 4.1), { width: 0.65, height: 0.8, style: WHITE_SASH });
    addWindow(parts, on[end](0, 1.72), { width: 0.9, height: 1.15, style: WHITE_SASH });
  }
  for (const x of [-4, 0, 4]) addWindow(parts, on.back(x, 1.72), { width: 0.9, height: 1.15, style: WHITE_SASH });
  const slope = ridge - ((ridge - eave) * 0.8) / (depth / 2);
  for (const x of [-4.4, 3.4])
    addChimney(parts, at(x, slope, z - 0.8), {
      size: 0.66,
      from: 0.5,
      top: ridge + 0.85 - slope,
      color: '#a9654e',
      cap: '#9a978a',
      collar: true,
    });
  // The sign: a round board on a bracket at the corner of the front, with a mug of beer painted on both faces.
  const sx = width / 2 - 0.75;
  parts.box(0.06, 0.06, 1.45, '#2f2f30', at(sx, 2.72, front + 0.7));
  parts.beam(at(sx, 2.2, front), at(sx, 2.7, front + 0.6), 0.05, '#2f2f30');
  for (const side of [-0.2, 0.2]) parts.box(0.03, 0.2, 0.03, '#2f2f30', at(sx, 2.62, front + 0.95 + side));
  const plate = new THREE.CylinderGeometry(0.5, 0.5, 0.07, 14).rotateZ(Math.PI / 2);
  parts.add(plate, '#3f5f78', at(sx, 2.05, front + 0.95));
  for (const side of [-1, 1]) {
    const paint = (lz, ly, w, h, color) =>
      parts.box(0.03, h, w, color, at(sx + side * 0.045, 2.05 + ly, front + 0.95 + lz));
    paint(-0.05, -0.06, 0.3, 0.4, '#e0b13a');
    paint(-0.05, 0.19, 0.34, 0.12, '#f7f3e4');
    paint(0.15, -0.06, 0.09, 0.24, '#e0b13a');
  }
  // A bicycle against the front wall.
  const spot = local(4.2, front + 0.35);
  bicycle(parts, { x: spot.x, y: at(0, 0, 0).y, z: spot.z }, rotation + Math.PI / 2);
  // Tables and benches under two chestnut trees. A tree with its tables is one solid ring.
  for (const tx of [-5.6, 5.6]) {
    const tz = front + 2.4;
    const tree = local(tx, tz);
    trees.push({ x: tree.x, y: at(0, 0, 0).y, z: tree.z, height: 6.6, leaves: tx < 0 ? '#c0702c' : '#b25a26' });
    parts.box(0.8, 0.07, 1.6, WOOD, at(tx, 0.8, tz + 0.4));
    for (const lz of [-0.6, 0.6]) parts.box(0.7, 0.8, 0.08, DARK_WOOD, at(tx, 0.4, tz + 0.4 + lz));
    for (const lx of [-0.75, 0.75]) {
      parts.box(0.3, 0.07, 1.6, WOOD, at(tx + lx, 0.48, tz + 0.4));
      for (const lz of [-0.6, 0.6]) parts.box(0.24, 0.48, 0.07, DARK_WOOD, at(tx + lx, 0.22, tz + 0.4 + lz));
    }
  }
  obstacles.push({ ...local(0, z), halfX: width / 2 + 0.4, halfZ: depth / 2 + 0.4, rotation, radius: 0 });
  for (const { x, z } of trees) obstacles.push({ x, z, radius: 1.7 });
  return trees;
}

export const buildFootHouses = (group, obstacles) => runToEnd(footHousesSlices(group, obstacles));

/** Builds the village's houses as buildFootHouses does, yielding between them so they can be built a slice at a time (see core/slices.js). */
export function* footHousesSlices(group, obstacles) {
  const parts = new PartsBuilder();
  const smokes = [];
  for (const [i, site] of houses.entries()) {
    const built = yield* house(parts, site, SPECS[i], i);
    obstacles.push(built.box);
    if (built.smoke) smokes.push(built.smoke);
    if (i % 2 === 1) yield 'houses';
  }
  const churchFrame = framer(church);
  obstacles.push(yield* churchyard(parts, churchFrame));
  yield 'church';
  const trees = yield* pubBuilding(parts, framer(pub), obstacles);
  // And the old lime on the square, with the bench round it (see footsquare.js).
  const lime = framer(FOOT_TOWN.lime).at(0, 0, 0);
  yield 'church';
  yield* plantTrees(group, [...trees, { x: lime.x, y: lime.y, z: lime.z, height: 8.5, leaves: '#d2ae3a' }]);
  yield 'pub';
  group.add(yield* parts.meshSlices());
  const smoke = createSmokes(group, smokes);
  return {
    update(time) {
      smoke.update(time);
    },
  };
}
