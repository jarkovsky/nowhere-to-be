// The chapel on the eastern hill, after the one that stands on the ridge of the Orlické hory
// (Kunštátská kaple, 1671): round, of whitewashed stone, under a cone of shingles with a cross,
// its door in a small gabled porch.
//
// It is modelled (models/rotunda.py). Here it is set on the ground with a bench before it, and
// what the car bumps into is laid round its outline.
import { CHAPEL } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame } from '../build.js';
import { building } from './homes.js';

// In the chapel's own frame, as its model is drawn: the door to +Z, down into the valley; metres.

/** How far out the round wall stands at the height of a bumper, and how tall the chapel is for the camera. */
const [WALL, TALL] = [3.42, 8];
/** What stands out of the round: [x0, z0, x1, z1]. */
const SOLID = [
  [-0.85, 3, 0.85, 4.05], // the porch
  [-0.8, 4, 0.8, 4.6], // and the step at its door
  [-0.45, -3.95, 0.45, -3], // the pier against the back
];
/** The bench beside the way to the door, looking down the valley: [x, z, turned]. */
const BENCH = [2.7, 5.3, 0.2];

export function buildChapel(scene, obstacles) {
  const parts = new PartsBuilder();
  const { x, z, rotation } = CHAPEL;
  const local = localFrame(x, z, rotation);

  building('rotunda')?.add(parts, { x, y: terrainHeight(x, z), z, ry: rotation });
  obstacles.push({ x, z, radius: WALL, tall: TALL });
  for (const [x0, z0, x1, z1] of SOLID) {
    obstacles.push({
      ...local((x0 + x1) / 2, (z0 + z1) / 2),
      halfX: (x1 - x0) / 2,
      halfZ: (z1 - z0) / 2,
      rotation,
      radius: 0,
    });
  }

  // The bench is off the level ground the chapel stands on, on its own spot.
  const [lx, lz, turned] = BENCH;
  const spot = local(lx, lz);
  const ry = rotation + turned;
  building('trailbench')?.add(parts, { ...spot, y: terrainHeight(spot.x, spot.z), ry }, ['bench']);
  obstacles.push({ ...spot, halfX: 1.05, halfZ: 0.2, rotation: ry, radius: 0 });

  scene.add(parts.mesh());
}
