// The wooden rail along the edge of the rock town's plateau, where a car would otherwise go over
// the top of the scarp or into a cleft (see ROCK_RAILS in rocktown.js for where it runs).
import { createFences } from '../fences.js';
import { ROCK_RAILS } from '../rocktown.js';
import { terrainHeight } from '../terrain.js';

export function buildRockRails(group, obstacles) {
  const fences = createFences();
  for (const line of ROCK_RAILS) fences.add(line.map(({ x, z }) => ({ x, y: terrainHeight(x, z), z })));
  group.add(fences.mesh());
  obstacles.push(...fences.obstacles);
}
