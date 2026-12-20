// What the new town takes of the valley's scenery, and where its own trees may stand on the
// mountains round it (see NEWTOWN in layout.js for the lie of the land, and heightfield.js for its
// ground).
import { NEWTOWN, inNewtown } from './layout.js';
import { newtownHold } from './heightfield.js';
import { AXIS, heightField } from './terrain.js';

/** The square the town changed the land in. */
const BOX = {
  x0: AXIS[heightField.newtown.ix0],
  x1: AXIS[heightField.newtown.ix1],
  z0: AXIS[heightField.newtown.iz0],
  z1: AXIS[heightField.newtown.iz1],
};

/**
 * True where the town takes the place of whatever the valley's scenery would put there: on its
 * own ground and in the mountains round it, and along its road where that runs through the valley.
 * The valley's trees, rocks and grass are still tried there, from the same run of random numbers as
 * ever, and then left out (see grows in placing.js).
 */
export function newtownTakes(x, z) {
  if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return false;
  return newtownHold(x, z) > 0.5 || NEWTOWN.road.isNear(x, z, 12);
}

/**
 * True where one of the town's own trees may stand on the mountains round it: outside its fence and
 * the neck its road comes up by, where no car can reach, and off the road itself.
 */
export function newtownIsClear(x, z, room) {
  if (NEWTOWN.outside(x, z) < 4 + room) return false;
  if (inNewtown(x, z, -(3 + room))) return false;
  if (NEWTOWN.road.isNear(x, z, NEWTOWN.neck.width + 4 + room)) return false;
  return !NEWTOWN.clearings.some(c => Math.hypot(x - c.x, z - c.z) < c.r + room);
}
