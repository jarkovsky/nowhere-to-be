// What stands and grows in the northwoods (see northwoods.js for its site and its ground). It is
// built only as the camera comes near the land, a slice at a time, and is given the tools to do it
// with (see kitFor in farbuild.js). Each part of it is in a file of its own beside this one.
import {
  buildCaribou,
  buildEagle,
  buildLynx,
  buildPond,
  buildRapids,
  buildSwans,
  buildWolves,
} from './northwoods-animals.js';
import { buildBus } from './northwoods-bus.js';
import {
  buildBeavers,
  buildCabin,
  buildCanoe,
  buildDredge,
  buildLookout,
  buildPlane,
  buildSpring,
} from './northwoods-places.js';
import { plantSlices } from './northwoods-plants.js';
import { ROUND, buildAurora, fellSlices, passSlices, rangeSlices } from './northwoods-range.js';
import { layCorduroy, layStones } from './northwoods-trail.js';
import { waterSlices } from './northwoods-water.js';

/** How near the middle of the land the camera must be for the range to be drawn. */
const RANGE_FROM = 1010;

/** What `build` puts together, moved to where it begins, so that how far it reaches is measured from there. */
const begun = build => (group, obstacles) => {
  const built = build(group, obstacles);
  built.update(0, 0, null);
  return built;
};

/** Builds what is in the northwoods, a slice at a time: yield between its parts, every few milliseconds. */
export function* northwoodsSlices(kit) {
  // The range is only drawn from over the land itself and the pass on the way to it.
  yield* kit.stand('range', rangeSlices, { sight: RANGE_FROM - ROUND.to });
  yield* kit.stand('fells', fellSlices, { sight: 500 });
  yield* kit.stand('pass', passSlices, { sight: 260 });
  yield* kit.stand('water', waterSlices, { sight: 900 });
  yield* kit.stand('aurora', buildAurora, { sight: 900, roams: 900 });
  yield* plantSlices(kit);
  yield* layStones(kit);
  yield* kit.stand('corduroy', layCorduroy, { sight: 160 });

  yield* kit.stand('bus', buildBus, { sight: 380 });
  yield* kit.stand('lookout', buildLookout, { sight: 520 });
  yield* kit.stand('cabin', buildCabin, { sight: 320 });
  yield* kit.stand('plane', buildPlane, { sight: 380 });
  yield* kit.stand('canoe', buildCanoe, { sight: 180 });
  yield* kit.stand('dredge', buildDredge, { sight: 420 });
  yield* kit.stand('beavers', buildBeavers, { sight: 200 });
  yield* kit.stand('spring', buildSpring, { sight: 260 });

  yield* kit.stand('caribou', begun(buildCaribou), { sight: 170, roams: 20 });
  yield* kit.stand('pond', begun(buildPond), { sight: 190, roams: 30 });
  yield* kit.stand('rapids', begun(buildRapids), { sight: 170, roams: 10 });
  yield* kit.stand('lynx', begun(buildLynx), { sight: 170, roams: 30 });
  // The pack starts at one end of its round, which goes three hundred metres on from there.
  yield* kit.stand('wolves', begun(buildWolves), { sight: 170, roams: 330 });
  yield* kit.stand('eagle', begun(buildEagle), { sight: 340, roams: 80 });
  yield* kit.stand('swans', begun(buildSwans), { sight: 200, roams: 12 });
}
