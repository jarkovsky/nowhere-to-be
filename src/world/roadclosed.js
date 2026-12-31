// What closes the road to a far land that can't be had: a row of striped boards on legs, as at the roadworks, from the
// fence on one side of the pass to the fence on the other. It is made of nothing that comes in a pack.
import * as THREE from 'three';
import { PartsBuilder } from './build.js';
import { terrainHeight } from './terrain.js';

/** How wide a board is, and how much room there is between two, in metres. */
const BOARD = { wide: 2.4, apart: 0.35 };
const STRIPES = 6;
const [RED, WHITE, DARK] = ['#c8302a', '#f2efe6', '#4a4844'];

/** The boards across `land`'s road, `short` metres before its border: what is drawn of them, and what a car runs into. */
export function closeRoad(land, short) {
  const { road, neck, border } = land;
  const parts = new PartsBuilder();
  const obstacles = [];
  const s = border - short;
  const { dx, dz } = road.at(s);
  const ry = Math.atan2(-dx, -dz);
  // From fence to fence, which stand 1.8 m outside the ground a car may be on.
  const across = 2 * (neck.width + 1.8);
  const count = Math.round(across / (BOARD.wide + BOARD.apart));
  for (let k = 0; k < count; k++) {
    const { x, z } = road.offset(s, ((k + 0.5) / count - 0.5) * across);
    // `along` the board, and `ahead` of it, from its middle on the ground.
    const at = (along, ahead = 0) => ({ x: x - dz * along + dx * ahead, z: z + dx * along + dz * ahead });
    const y = terrainHeight(x, z);
    for (let i = 0; i < STRIPES; i++) {
      const wide = BOARD.wide / STRIPES;
      const color = i % 2 ? WHITE : RED;
      parts.box(wide, 0.3, 0.05, color, { ...at((i + 0.5) * wide - BOARD.wide / 2), y: y + 0.95, ry });
    }
    for (const side of [-1, 1]) {
      const leg = at(side * (BOARD.wide / 2 - 0.3));
      const ground = terrainHeight(leg.x, leg.z);
      parts.box(0.07, 1.3, 0.07, DARK, { ...leg, y: ground + 0.5, ry });
      parts.box(0.08, 0.08, 0.8, DARK, { ...leg, y: ground + 0.05, ry });
    }
    const half = BOARD.wide / 2 + BOARD.apart / 2;
    const [a, b] = [at(-half), at(half)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.2 });
  }
  const root = new THREE.Group();
  root.name = `closed ${land.id}`;
  root.add(parts.mesh());
  return { root, obstacles };
}
