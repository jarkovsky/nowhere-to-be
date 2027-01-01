// What stands in the farmyards besides the house, as models made in Blender (models/kit/farmyard): the shingled
// barn, the byre, the pig sty, the open cart shed, the round bales and the stone trough. Each goes a good way into
// the ground, since a yard slopes, and each says what of it stops a car. Where a model can't be had, neither it nor
// anything to drive into is there.
import { building } from './homes.js';
import { framer } from './frame.js';

/** What of each stops a car, as boxes in its own frame: [x, z, width, depth, how tall]. */
const SOLID = {
  // With the doorway between its two open leaves, which is no place for a car.
  shinglebarn: [
    [0, 0, 11, 8.6, 7.5],
    [0, 5.1, 3.9, 1.7, 3.4],
  ],
  byre: [[0, 0, 6.3, 4.3, 5.2]],
  pigsty: [[0, 0, 3.5, 2.7, 3.2]],
  // With what is kept in it.
  cartshed: [[0, 0, 7.5, 5.1, 4.9]],
  stonetrough: [[0, 0, 2.4, 0.85, 0.7]],
};

/**
 * One of them with its middle at the frame's own and its front facing the frame's +Z. It stands on the highest of
 * the ground under its corners, so that no doorway is buried, and its footing makes up the rest.
 */
export function farmBuilding(parts, obstacles, frame, name) {
  const model = building(name);
  if (!model) return;
  const { local, ground, rotation } = frame;
  const solid = SOLID[name];
  const [, , width, depth] = solid[0];
  const corners = [-0.5, 0.5].flatMap(i => [-0.5, 0.5].map(j => ground(i * width, j * depth)));
  model.add(parts, { ...local(0, 0), y: Math.max(...corners), ry: rotation });
  for (const [x, z, across, out, tall] of solid) {
    obstacles.push({ ...local(x, z), halfX: across / 2, halfZ: out / 2, rotation, radius: 0, tall });
  }
}

/** A round bale at (x, z) of a frame, its ends to the left and the right of `turn`, on the ground there or `up` over it. */
export function roundBale(parts, obstacles, frame, [x, z, turn = 0, up = 0]) {
  const model = building('roundbale');
  if (!model) return;
  const at = frame.local(x, z);
  model.add(parts, { ...at, y: frame.ground(x, z) + up, ry: frame.rotation + turn });
  if (!up) obstacles.push({ ...at, radius: 0.85, tall: 1.4 });
}

/** A frame `turn` round from `frame`'s with its middle at that one's (x, z), for what stands in it. */
export const within = (frame, x, z, turn = 0) => framer({ ...frame.local(x, z), rotation: frame.rotation + turn });
