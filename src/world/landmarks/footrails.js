// The foothills' wooden rails and fences: along the edges where a car would otherwise go over a
// fall, along both edges of the dam's crest, either side of the railway all the way round but for
// the crossings, and across the line in front of the tunnels (see FOOT_RAILS, LINESIDE and
// PORTAL_FENCES in foothills.js for where they run).
import { createFences, fenceLengths, sectorOf } from '../fences.js';
import { FOOT_RAILS, LINESIDE, PORTAL_FENCES } from '../foothills.js';
import { FOOTHILLS } from '../layout.js';
import { terrainHeight } from '../terrain.js';

/** The land is cut into this many sectors round its middle, each with the fences that lie in it, so that those far off or behind the camera are not drawn. */
export const FOOT_RAIL_SECTORS = 6;

export const buildFootRails = sector => (group, obstacles) => {
  const fences = createFences();
  for (const line of fenceLengths([...FOOT_RAILS, ...LINESIDE, ...PORTAL_FENCES])) {
    if (sectorOf(line, FOOTHILLS, FOOT_RAIL_SECTORS) !== sector) continue;
    fences.add(line.map(({ x, z }) => ({ x, y: terrainHeight(x, z), z })));
  }
  group.add(fences.mesh());
  obstacles.push(...fences.obstacles);
};
