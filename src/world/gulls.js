// Gulls: behind the ploughs, along the beach and about the fish quay. A few of one model made in Blender
// (models/gull.py), which glide and beat their wings, and stand about with them folded.
import { smoothstep } from '../core/math.js';
import { GONE, SIDES, createCreatures, spread } from './creatures.js';
import { terrainHeight } from './terrain.js';

/** How far up its model a gull's middle is, and how far its feet are under that. */
const MIDDLE = 0.5;
const FEET = 0.29;
/** How far it leans back as it stands. */
const UPRIGHT = 0.16;

/**
 * `count` gulls in `scene`, all of them within `reach` metres of `middle` ({ x, y, z }). Gives back:
 *
 *   fly(i, { x, y, z, yaw, size, pitch, roll }, time, work)   on the wing, its middle at (x, y, z), looking along `yaw`
 *       (from +X towards -Z); `work` is how hard it beats its wings, from 0 to 1, and nothing is a glide
 *   sit(i, { x, y, z, yaw, size }, look)   on its feet at (x, y, z), its head turned by `look`
 *   hide(i), show(on), pose()   leaves one out, draws them or not, and moves them to where they were put, once a frame
 */
export function createGulls(scene, count, { middle, reach }) {
  const gulls = createCreatures(scene, 'gull', count, { middle, reach, high: MIDDLE });
  gulls.mesh.castShadow = false;
  gulls.show(true);
  const wings = (pieces, size) => {
    for (const [side] of SIDES) pieces[`wing.${side}`].size.setScalar(size);
  };
  return {
    count,
    fly(i, at, time, work = 0) {
      const pieces = gulls.all[i];
      const beat = time * (8.5 + (i % 3) * 0.6) + i * 2.1;
      // Gliding, its wings are bowed: up from the shoulder and down again from the wrist.
      spread(pieces, 0.16 + 0.5 * work * Math.sin(beat), -0.22 + 0.4 * work * Math.sin(beat - 0.9));
      wings(pieces, 1);
      pieces.fold.size.setScalar(GONE);
      pieces.feet.size.setScalar(GONE);
      pieces.head.turn.set(0, 0.5 * Math.sin(time * 0.6 + i * 1.9), -0.15);
      gulls.put(i, { ...at, y: at.y - 0.05 * work * Math.sin(beat) });
    },
    sit(i, { size = 1, ...at }, look = 0) {
      const pieces = gulls.all[i];
      wings(pieces, GONE);
      pieces.fold.size.setScalar(1);
      pieces.feet.size.setScalar(1);
      pieces.feet.turn.z = -UPRIGHT;
      pieces.head.turn.set(0, look, -UPRIGHT * 0.6);
      gulls.put(i, { ...at, y: at.y + FEET * size, size, pitch: UPRIGHT });
    },
    hide: gulls.hide,
    show: gulls.show,
    pose: gulls.pose,
  };
}

/** The `gulls` wheeling a few metres behind a plough at `position` that goes the way `facing`, as they are at `time`. */
export function followPlough(gulls, time, position, facing) {
  const [cx, cz] = [position.x - facing.x * 7, position.z - facing.z * 7];
  for (let i = 0; i < gulls.count; i++) {
    const a = time * (0.5 + i * 0.07) + i * 1.7;
    const radius = 3.5 + i * 0.8;
    const [x, z] = [cx + Math.cos(a) * radius, cz + Math.sin(a) * radius];
    const y = terrainHeight(x, z) + 3 + Math.sin(time * 1.3 + i) * 0.8 + i * 0.4;
    // Round the circle, banked into it, beating harder as they rise.
    const work = 0.35 + 0.35 * smoothstep(Math.cos(time * 1.3 + i), -0.3, 0.8);
    gulls.fly(i, { x, y, z, yaw: -a - Math.PI / 2, roll: 0.3 }, time, work);
  }
  gulls.pose();
}
