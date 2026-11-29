// The foothills' wooden rails and fences: along the edges where a car would otherwise go over a
// fall, along both edges of the dam's crest, either side of the railway all the way round but for
// the crossings, and across the line in front of the tunnels (see FOOT_RAILS, LINESIDE and
// PORTAL_FENCES in foothills.js for where they run).
import { createFences } from '../fences.js';
import { FOOT_RAILS, LINESIDE, PORTAL_FENCES } from '../foothills.js';
import { FOOTHILLS } from '../layout.js';
import { terrainHeight } from '../terrain.js';

/** The land is cut into this many sectors round its middle, each with the fences that lie in it, so that those far off or behind the camera are not drawn. */
export const FOOT_RAIL_SECTORS = 6;

/** Which sector a line of fence is in: the one its middle post lies in. */
function sectorOf(line) {
  const { x, z } = line[Math.floor(line.length / 2)];
  const turn = Math.atan2(z - FOOTHILLS.z, x - FOOTHILLS.x) / (2 * Math.PI) + 0.5;
  return Math.min(FOOT_RAIL_SECTORS - 1, Math.floor(turn * FOOT_RAIL_SECTORS));
}

/**
 * A long line is cut into lengths of fifty posts, each of which falls in its own sector. The
 * post where two lengths meet stands in both, so the rail is unbroken across the join.
 */
function lengths(line) {
  const pieces = [];
  for (let i = 0; i < line.length - 1; i += 50) pieces.push(line.slice(i, i + 51));
  return pieces;
}

export const buildFootRails = sector => (group, obstacles) => {
  const fences = createFences();
  for (const line of [...FOOT_RAILS, ...LINESIDE, ...PORTAL_FENCES].flatMap(lengths)) {
    if (sectorOf(line) !== sector) continue;
    fences.add(line.map(({ x, z }) => ({ x, y: terrainHeight(x, z), z })));
  }
  group.add(fences.mesh());
  obstacles.push(...fences.obstacles);
};
