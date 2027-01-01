// The fire lookout on top of the southern knoll, after the one at Clear Lake in the Mount Hood
// forest of Oregon: a cabin of windows under a flat roof, 12 m up on a tower of braced timber,
// with the stairs climbing one face of it and a flag on the roof.
//
// It is modelled (models/firetower.py, and its flag in models/towerflag.py). Here it is set on the
// ground, its flag is turned in the wind, and what the car bumps into is laid round its foot.
import { TOWER } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame } from '../build.js';
import { building } from './homes.js';

/** The stairs climb the face that looks down the knoll, towards the middle of the valley. */
const FACING = Math.atan2(-TOWER.x, -TOWER.z);

// In the tower's own frame, as its model is drawn: the stairs on the face to +Z; metres.

/** What stands in the way: [x0, z0, x1, z1]. */
const SOLID = [
  [-2.98, -2.98, 2.98, 2.98], // the legs, with the girts and the planks between them
  ...[-2.75, 2.75].flatMap(x => [-2.75, 2.75].map(z => [x - 0.5, z - 0.5, x + 0.5, z + 0.5])), // the blocks they stand in
  [-1.95, 2.98, 0.3, 3.82], // the foot of the stairs, as far up as a car's roof
];

export function buildTower(scene, obstacles) {
  const parts = new PartsBuilder();
  const { x, z } = TOWER;
  const foot = { x, y: terrainHeight(x, z), z };
  const local = localFrame(x, z, FACING);
  for (const [x0, z0, x1, z1] of SOLID) {
    obstacles.push({
      ...local((x0 + x1) / 2, (z0 + z1) / 2),
      halfX: (x1 - x0) / 2,
      halfZ: (z1 - z0) / 2,
      rotation: FACING,
      radius: 0,
    });
  }

  building('firetower')?.add(parts, { ...foot, ry: FACING });
  scene.add(parts.mesh());
  const model = building('towerflag');
  if (!model) return { update() {} };

  // The flag is a model of its own, in the tower's frame, which turns about the mast it flies from.
  const flag = new PartsBuilder();
  model.addAlone(flag, 'flag');
  const cloth = flag.mesh();
  const mast = model.hinge('flag');
  cloth.position.set(local(mast.x, mast.z).x, foot.y + mast.y, local(mast.x, mast.z).z);
  scene.add(cloth);

  return {
    update(time) {
      cloth.rotation.y = 0.6 + Math.sin(time * 1.3) * 0.25;
      cloth.scale.x = 1 + Math.sin(time * 6) * 0.06;
    },
  };
}
