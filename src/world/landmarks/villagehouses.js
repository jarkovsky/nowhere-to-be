// The plastered houses of the villages: three houses made in Blender (models/eaveshouse.py, gablehouse.py and
// hiphouse.py, see models/kit/village), each standing many times. What tells one from the next is given where
// it is laid out: which of the three it is, the colour of its walls and of its roof, and whether it is built
// as its own mirror image.
import { building } from './homes.js';
import { addFooting } from './house.js';

/**
 * What stops a car round each of the three, as boxes in the house's own frame with its front along +Z:
 * [x, z, width, depth, how tall]. The first is its walls, which its footing goes round.
 */
const SOLID = {
  // Its walls, the steps and the bench at its door, and the firewood behind it.
  eaveshouse: [
    [0, 0, 15, 7, 6.8],
    [1.45, 3.98, 3.4, 0.95, 0.5],
    [-2.3, -3.72, 2.2, 0.45, 1.2],
  ],
  // Its walls, and the walk under the roof along the side of its door.
  gablehouse: [
    [0, 0, 7.6, 11, 7.9],
    [-4.7, 0, 1.8, 11, 2.3],
  ],
  // Its walls, the verandah along one side, the wing at the back of the other and the step at the wing's door.
  hiphouse: [
    [0, 0, 9, 12, 9.1],
    [-5.3, 2.15, 1.6, 6.7, 3.7],
    [6.1, -3.65, 3.2, 4.5, 3.4],
    [5.75, -1.05, 1.6, 0.7, 0.3],
  ],
};

/** The houses there are. */
export const VILLAGE_HOUSES = Object.keys(SOLID);

/**
 * One of the houses, with its middle at the frame's own and its front facing the frame's +Z: `kind` is which,
 * `walls` and `roof` its colours, and `mirrored` builds it left to right. Where the model can't be had there
 * is no house, and nothing to drive into.
 */
export function villageHouse(parts, obstacles, frame, { kind, walls, roof, mirrored = false }) {
  const model = building(kind);
  if (!model) return;
  const { at, local, rotation } = frame;
  model.add(parts, at(0, 0, 0), undefined, mirrored, { walls, roof });
  const side = mirrored ? -1 : 1;
  SOLID[kind].forEach(([x, z, width, depth, tall], i) => {
    if (i === 0) addFooting(parts, frame, { x: side * x, z, width, depth, height: 0.05, out: 0.1 });
    obstacles.push({
      ...local(side * x, z),
      halfX: width / 2 + 0.1,
      halfZ: depth / 2 + 0.1,
      rotation,
      radius: 0,
      tall,
    });
  });
}
