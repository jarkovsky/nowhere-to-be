// What beavers build and fell (models/beaverworks.py), set down wherever they live: by the oxbow, at the head
// of the gorge's north arm and in the northwoods.
import { building } from './homes.js';
import { lying, moved, setDown, standing, stretched } from './setdown.js';

/** How long the modelled length of a dam is, in metres. */
const LENGTH = 4;

/** What puts beavers' works into `parts`: each goes to a place ({ x, y, z, ry }), `size` times as big as its model. */
export function beaverWorks(parts) {
  const kit = building('beaverworks');
  const put = (name, frame, size = 1, along = size) => {
    const own = kit.hinge(name);
    setDown(parts, kit, frame.multiply(stretched(along, size, size)).multiply(moved(-own.x, -own.y, -own.z)), [name]);
  };
  return {
    /** The lodge, about its middle: its foot reaches 0.7 m under `place.y`, or with no such height it lies as the bank does. */
    lodge(place, size) {
      const { x, y = null, z, ry } = place;
      const bank = { halfX: 2.2, halfZ: 2.2, lift: -0.1 };
      put('lodge', y === null ? lying(x, z, ry, bank) : standing(place), size);
    },
    /** A gnawed stump, one in three of them with its end still to fall. */
    stump: (k, place, size) => put(k % 3 === 2 ? 'stump.b' : 'stump.a', standing(place), size),
    /**
     * The dam from one bank to the other, over water at the height `y`: what it holds back is on the left of the way
     * from `from` to `to`, and the sticks lean against it from the right.
     */
    dam(from, to, y, size = 1) {
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const lengths = Math.max(1, Math.round(Math.hypot(dx, dz) / (LENGTH * size)));
      const along = Math.hypot(dx, dz) / lengths / LENGTH;
      const ry = Math.atan2(-dz, dx);
      for (let k = 0; k < lengths; k++) {
        // Every other one is the mirror image of the one before, so that they end alike where they meet.
        const s = (k + (k % 2)) / lengths;
        const place = standing({ x: from.x + dx * s, y, z: from.z + dz * s, ry });
        put('dam', place, size, k % 2 ? -along : along);
      }
    },
  };
}
