// Works out the parts of the world that are plain data and take the longest: the height field,
// the colour of every point of the ground, where the long grass grows, where the rails along the
// rock town's plateau, the foothills' edges, the mountains' edges, the island's cliffs and the steep
// banks in the forest and the gorge run, and where the grass stays short. It is run in Node when the game is built or served (see
// scripts/world.mjs), and a page loads what it gives (see compiled.js) rather than working it all
// out again.
import { packField } from './heightfield.js';
import { groundColors, shadeGround } from './groundcolor.js';
import { findLongGrass } from './longgrass.js';
import { packFarFields } from './farfields.js';
import { heightField, snowCover } from './terrain.js';
import { ROCK_RAILS } from './rocktown.js';
import { FOOT_RAILS } from './foothills.js';
import { GRASS_AREAS, clearedGround, maskName } from './scenery.js';
import { MOUNTAIN_RAILS } from './mountains.js';
import { ISLAND_RAILS } from './island.js';
import { FOREST_RAILS } from './forest.js';
import { GORGE_RAILS } from './gorge.js';

/** Everything worked out ahead of time, as data that pack() can store (see pack.js). */
export function compileWorld() {
  return {
    heights: packField(heightField),
    // The normals are worked out from the heights where the ground is drawn (see ground.js).
    ground: { colors: shadeGround() },
    longGrass: findLongGrass(),
    rockRails: ROCK_RAILS,
    footRails: FOOT_RAILS,
    grassMasks: Object.fromEntries(GRASS_AREAS.map(area => [maskName(area), clearedGround(area)])),
    mountainRails: MOUNTAIN_RAILS,
    islandRails: ISLAND_RAILS,
    forestRails: FOREST_RAILS,
    gorgeRails: GORGE_RAILS,
  };
}

/** And the far lands' own ground, by land: each goes in that land's pack, which is only fetched on the way to it (see landpacks.js). */
export const compileFarLands = () => packFarFields(groundColors, snowCover);
