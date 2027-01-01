// What goes with the rows of town houses along the foothills' street (FOOTHILLS.village.rows): the pavement before
// them, windows in the two ends that no house stands against, the gate into the yard at the far end of each row, and
// behind each a garden in a picket fence with fruit trees, washing on the line, firewood and beehives. All of it but the
// trees is made in Blender (models/townpavement.py, sidewindow.py, yardgate.py, washline.py and what the village's
// yards have, see villageyards.js) and set down here.
import { TOWN_ROW } from '../layout.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { fence } from './villageyards.js';

/** The pavement's lengths along the street, and how far the kerb's face is out of the fronts (see models/townpavement.py). */
const LENGTH = 3.5;
/** The windows in the end of a house that stands at the end of a row: [out from its middle, how high], and the same upstairs. */
const END_WINDOWS = {
  shophouse: [
    [1.7, 5.35],
    [1.7, 2.1],
    [-1.7, 2.1],
  ],
  balconyhouse: [
    [1.9, 5.95],
    [-1.9, 5.95],
    [1.9, 2.2],
    [-1.9, 2.2],
  ],
};
/** How far the plaster's face is from the middle of the wall the houses' widths are measured to. */
const PROUD = 0.005;
const FENCES = ['#7a5f45', '#8a8272'];
/**
 * What stands in the gardens: [which model, along the row from its near end, out from the back walls, turned by]. Each is in
 * one solid with its garden, which no car comes into.
 */
const THINGS = [
  [
    ['washline', 8.5, 5.2, 0.12],
    ['beehive', 27, 9, 0.2],
    ['beehive', 28.6, 9.1, -0.15],
    ['logpile', 21, 1.3, 0],
    ['parkbench', 15.5, 0.6, Math.PI],
  ],
  [
    ['washline', 20, 5.6, -0.1],
    ['logpile', 9, 1.3, 0],
    ['beehive', 27.5, 8.8, 0.3],
    ['parkbench', 15, 0.6, Math.PI],
  ],
];
/** The fruit trees, [along, out, how high, the colour of their leaves]. */
const TREES = [
  [
    [2.5, 8.2, 4.4, '#a9a23c'],
    [18.5, 7.4, 4.8, '#c28a34'],
    [34.5, 6.2, 4.6, '#b5622c'],
  ],
  [
    [4, 7.2, 4.7, '#b5622c'],
    [14, 8, 4.3, '#a9a23c'],
    [33, 6.4, 4.9, '#c28a34'],
  ],
];

/**
 * All of that for `row`, whose last house has walls of the colour `walls`, as the wall with the gate has. Adds what stops a car
 * to `obstacles` and returns the fruit trees.
 */
export function rowYard(parts, obstacles, row, walls) {
  const which = row.side < 0 ? 0 : 1;
  const { depth, front, gate, garden } = TOWN_ROW;
  const { at, local, ground, rotation } = framer(row);
  const half = row.length / 2;
  /** Across the row's frame, `s` metres along the street from the row's near end. */
  const across = s => row.along * (s - half);
  const end = row.length + gate;

  // The pavement, as far as the fronts reach and a step past them, its lengths leaning with the ground.
  const paving = building('townpavement');
  if (paving) {
    const [from, to] = [-0.8, end + 0.3];
    const count = Math.round((to - from) / LENGTH);
    const start = (from + to - count * LENGTH) / 2;
    for (let k = 0; k < count; k++) {
      const s = start + LENGTH * (row.along > 0 ? k : k + 1);
      const x = across(s);
      paving.add(parts, { ...at(x, 0, 0), y: ground(x + LENGTH / 2, 2) }, ['run']);
    }
    for (const [s, turn] of [
      [start, 0],
      [start + count * LENGTH, 1],
    ]) {
      const x = across(s);
      const flip = row.along > 0 ? turn : 1 - turn;
      paving.add(parts, { ...at(x, 0, 0), y: ground(x, 2) }, ['end'], flip === 1);
    }
  }

  // The windows in the two ends, and the gate that goes on from the far one.
  const window = building('sidewindow');
  for (const [house, side] of [
    [row.houses[0], -1],
    [row.houses.at(-1), 1],
  ]) {
    const out = side * row.along;
    const x = house.across + out * (TOWN_ROW.width[house.kind] / 2 + PROUD);
    for (const [z, y] of END_WINDOWS[house.kind])
      if (window && !(side > 0 && y < 3 && z > 0))
        window.add(parts, at(x, y, z - depth / 2, { ry: rotation + (out * Math.PI) / 2 }), ['window']);
  }
  const gateAt = across(row.length + gate / 2);
  building('yardgate')?.add(parts, at(gateAt, 0, 0), undefined, row.along < 0, { walls });
  const solid = (x, z, width, deep, tall) =>
    obstacles.push({ ...local(x, z), halfX: width / 2, halfZ: deep / 2, rotation, radius: 0, tall });
  solid(gateAt, -0.18, gate, 0.5, 4.1);

  // The garden in its fence: from the back corner of the near house round to the gate's far pillar. It is solid as one.
  const back = depth + garden;
  const stain = { fence: FENCES[which], gate: null };
  const side = (s, near) => {
    const x = across(s);
    const middle = local(x, -(near + back) / 2);
    const turn = (s > 0 ? 1 : -1) * row.along * (Math.PI / 2);
    fence(
      parts,
      [],
      { ...middle, rotation: rotation + turn, x0: (near - back) / 2, x1: (back - near) / 2, z1: 0 },
      stain,
    );
  };
  side(0, depth);
  side(end, 0.5);
  const width = end;
  const middle = across(end / 2);
  fence(
    parts,
    [],
    { ...local(middle, -back), rotation: rotation + Math.PI, x0: -width / 2, x1: width / 2, z1: 0 },
    stain,
  );
  solid(middle, -depth - garden / 2, width + 0.24, garden + 0.24, 1.2);
  solid(gateAt, -depth / 2, gate + 0.24, depth, 1.2);

  for (const [kind, s, out, turn] of THINGS[which]) {
    const [x, z] = [across(s), -depth - out];
    building(kind)?.add(parts, { ...at(x, 0, z), y: ground(x, z), ry: rotation + turn });
  }
  return TREES[which].map(([s, out, height, leaves]) => {
    const [x, z] = [across(s), -depth - out];
    return { ...local(x, z), y: ground(x, z), height, leaves };
  });
}
