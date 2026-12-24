// What stands and grows in the swamp (see swamp.js for its site and its ground). It is built only as
// the camera comes near the land, a slice at a time, and is given the tools to do it with (see kitFor
// in farbuild.js). The plants are in swampplants.js, what the water mirrors, the mist and the
// fireflies in swampwater.js.
import { HAMMOCKS, SPRING, WATER } from '../swamp.js';
import {
  addAirboat,
  boatTreeSlices,
  buildBench,
  buildSpring,
  cabinSlices,
  giantSlices,
  pickupSlices,
} from './swampsites.js';
import { reedSlices, treeSlices } from './swampplants.js';
import { addFireflies, swampMist } from './swampwater.js';
import { PANTHER, pelicanSlices, wildSlices } from './swampwild.js';

/** Where the fireflies gather. */
const FIREFLIES = [
  { ...HAMMOCKS.glade, radius: 40, count: 230 },
  { ...HAMMOCKS.boat, radius: 32, count: 130 },
  { x: 730, z: 2620, radius: 40, count: 160 },
  { ...HAMMOCKS.palms, radius: 50, count: 150 },
  { ...SPRING, radius: 26, count: 60 },
  { x: 640, z: 2420, radius: 40, count: 90 },
];

/** Builds what is in the swamp, a slice at a time: yield between its parts, every few milliseconds. */
export function* swampSlices(kit) {
  // The places first, as the trees keep clear of whatever is solid already.
  const { posts } = yield* kit.stand('swamp-cabin', cabinSlices, { sight: 450 });
  yield* pelicanSlices(kit, posts);
  yield* kit.stand('swamp-airboat', addAirboat, { sight: 420, roams: 125 });
  yield* kit.stand('swamp-giant', giantSlices, { sight: 600 });
  yield* kit.stand('swamp-boat', boatTreeSlices, { sight: 400 });
  yield* kit.stand('swamp-pickup', pickupSlices, { sight: 220 });
  yield* kit.stand('swamp-spring', buildSpring, { sight: 260 });
  yield* kit.stand('swamp-bench', buildBench, { sight: 120 });
  yield* wildSlices(kit);
  yield* treeSlices(kit, [PANTHER.from, PANTHER.to]);
  yield* reedSlices(kit);
  yield* kit.stand('swamp-mist', swampMist);
  yield* kit.stand('swamp-fireflies', group =>
    addFireflies(
      group,
      FIREFLIES.map(spot => ({ ...spot, y: WATER + 0.3 })),
      7411,
    ),
  );
}
