// The plastered houses of the villages: three houses made in Blender (models/eaveshouse.py, gablehouse.py and
// hiphouse.py, see models/kit/village), each standing many times. What tells one from the next is given where
// it is laid out: which of the three it is, the colour of its walls and of its roof, and whether it is built
// as its own mirror image (VILLAGE.houses in layout.js, which also has what of each stops a car).
import { building } from './homes.js';

/**
 * One of the houses, with its middle at the frame's own and its front facing the frame's +Z: `kind` is which,
 * `walls` and `roof` its colours, and `mirrored` builds it left to right. `solid` is what of it stops a car, as
 * boxes in the frame, [x, z, width, depth, how tall]. Each house's plinth, steps and posts go a metre into the
 * ground, since the village lies on a slope and the ground falls away under its lower end. Where the model can't
 * be had there is no house, and nothing to drive into.
 */
export function villageHouse(parts, obstacles, frame, { kind, walls, roof, mirrored = false, solid }) {
  const model = building(kind);
  if (!model) return;
  const { at, local, rotation } = frame;
  model.add(parts, at(0, 0, 0), undefined, mirrored, { walls, roof });
  for (const [x, z, width, depth, tall] of solid) {
    obstacles.push({
      ...local(x, z),
      halfX: width / 2 + 0.1,
      halfZ: depth / 2 + 0.1,
      rotation,
      radius: 0,
      tall,
    });
  }
}
