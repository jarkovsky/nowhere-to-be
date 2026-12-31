// The lookout tower on the highest summit, after the one on Velká Deštná (2019): a steel frame
// hung with laths of larch, narrow at its gate of concrete and fanning out to a wide back that
// leans in as it rises, with an open deck on top.
//
// It is modelled (models/lathtower.py). Here it is set on the ground, and what the car bumps
// into is laid round its outline.
import { SUMMIT } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame } from '../build.js';
import { building } from './homes.js';

/** The gate looks to the end of the track that climbs the summit. */
const FACING = Math.atan2(-8, 10);

// In the tower's own frame, as its model is drawn: the gate to +Z; metres.

/** How far the long walls stand out from the line to the back, and how tall the tower is for the camera. */
const [SPLAY, TALL] = [(12 * Math.PI) / 180, 18.6];
/** What is solid: [x, z, half its width, half its depth, turned]. */
const SOLID = [
  [0, 0.05, 1.45, 3.9, 0], // the gate, the stairs behind it and the middle of the tower
  [0, -3.88, 3.1, 0.28, 0], // the back
  [2.21, -0.04, 0.27, 3.95, -SPLAY], // the long walls
  [-2.21, -0.04, 0.27, 3.95, SPLAY],
];

export function buildSummit(scene, obstacles) {
  const parts = new PartsBuilder();
  const { x, z } = SUMMIT;
  const local = localFrame(x, z, FACING);

  building('lathtower')?.add(parts, { x, y: terrainHeight(x, z), z, ry: FACING }, ['lathtower']);
  SOLID.forEach(([lx, lz, halfX, halfZ, turned], i) => {
    obstacles.push({
      ...local(lx, lz),
      halfX,
      halfZ,
      rotation: FACING + turned,
      radius: 0,
      // The camera keeps out of the tower.
      ...(i === 0 && { tall: TALL }),
    });
  });

  scene.add(parts.mesh());
}
