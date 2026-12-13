// The wooden rail along the edge of the rock town's plateau, where a car would otherwise go over
// the top of the scarp or into a cleft (see ROCK_RAILS in rocktown.js for where it runs).
import { runToEnd } from '../../core/slices.js';
import { createFences, fenceLengths, sectorOf } from '../fences.js';
import { ROCKTOWN } from '../layout.js';
import { ROCK_RAILS } from '../rocktown.js';
import { terrainHeight } from '../terrain.js';

/** The land is cut into this many sectors round its middle, each with the rail that lies in it, so that what is far off or behind the camera is not drawn. */
const SECTORS = 6;

// A corner is traced twice, once for each run that meets at it: one post stands there, not two with no rail between.
const lines = () =>
  fenceLengths(
    ROCK_RAILS.map(line =>
      line.filter((p, i) => i === 0 || Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z) > 0.05),
    ),
  );

/** The sectors that have any rail in them. */
export const ROCK_RAIL_SECTORS = [...new Set(lines().map(line => sectorOf(line, ROCKTOWN, SECTORS)))].sort();

export const buildRockRails = sector => (group, obstacles) => runToEnd(rockRailSlices(sector)(group, obstacles));

/** The same, yielding between its runs of rail so the game can build it a slice at a time (see core/slices.js). */
export const rockRailSlices = sector =>
  function* (group, obstacles) {
    const fences = createFences();
    for (const line of lines()) {
      if (sectorOf(line, ROCKTOWN, SECTORS) !== sector) continue;
      fences.add(line.map(({ x, z }) => ({ x, y: terrainHeight(x, z), z })));
      yield 'rail';
    }
    group.add(fences.mesh());
    obstacles.push(...fences.obstacles);
  };
