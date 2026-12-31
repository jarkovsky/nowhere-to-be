// Řopíky: the small concrete pillboxes built along the Czechoslovak border in
// 1938. A short line of them sits on the northern ridge, facing the fence.
// Each is a squat block with rolled edges. Two rounded "ears" stick out from
// its front corners to hide the firing slits in its flanks, an earth bank is
// heaped against the front wall, and the way in is round the back.
//
// The pillbox is modelled (models/pillbox.py, after one on Komáří vrch in the Orlické hory). Here
// three of them are set on the ground, and what the car bumps into is laid round their outlines.
import { BUNKERS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame } from '../build.js';
import { building } from './homes.js';

// In a pillbox's own frame, as its model is drawn: the way in to +Z, the bank and the fence to -Z; metres.

/** The block, which is wider at the front than at the back, as two oblongs: [x0, z0, x1, z1]. */
const BLOCK = [
  [-2.25, -0.1, 2.25, 2.1],
  [-2.65, -2.3, 2.65, -0.1],
];
/** The middle of the right ear and how far out it is round; the left one is its mirror image. */
const EAR = { x: 2.93, z: -1.45, radius: 0.8 };
/** The bank against the front: the line along its middle and how far it reaches from that. */
const BANK = { x: 2.2, z: -2.75, radius: 2.15 };

export function buildBunkers(scene, obstacles) {
  const parts = new PartsBuilder();
  const pillbox = building('pillbox');
  for (const [i, bunker] of BUNKERS.entries()) {
    // The front faces north, out towards the fence; each one is turned a little differently.
    const ry = (i - 1) * 0.25;
    const local = localFrame(bunker.x, bunker.z, ry);
    // The model goes half a metre into the ground, so that its foot never floats on a slope.
    pillbox?.add(parts, { x: bunker.x, y: terrainHeight(bunker.x, bunker.z), z: bunker.z, ry }, ['pillbox']);

    for (const [x0, z0, x1, z1] of BLOCK) {
      obstacles.push({
        ...local((x0 + x1) / 2, (z0 + z1) / 2),
        halfX: (x1 - x0) / 2,
        halfZ: (z1 - z0) / 2,
        rotation: ry,
        radius: 0,
      });
    }
    for (const side of [-1, 1]) obstacles.push({ ...local(side * EAR.x, EAR.z), radius: EAR.radius });
    const [bankFrom, bankTo] = [local(-BANK.x, BANK.z), local(BANK.x, BANK.z)];
    obstacles.push({ ax: bankFrom.x, az: bankFrom.z, bx: bankTo.x, bz: bankTo.z, radius: BANK.radius });
  }
  scene.add(parts.mesh());
}
