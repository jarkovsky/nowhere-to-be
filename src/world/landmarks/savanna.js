// What stands and grows in the savanna (see savanna.js for its site and its ground). It is built only
// as the camera comes near the land, a slice at a time, and is given the tools to do it with (see
// kitFor in farbuild.js).
import { inSlices } from '../../core/slices.js';
import { model } from '../models.js';
import { overlandCamp } from './overland.js';
import { gatherBeasts } from './savanna-beasts.js';
import { buildElephants } from './savanna-elephants.js';
import { buildBaobab, buildBones, buildHide, buildPainted, buildWeavers, termiteSlices } from './savanna-finds.js';
import { buildHerd } from './savanna-herd.js';
import { buildGranite, buildRingingRock, buildScarp } from './savanna-kopje.js';
import { plantSlices } from './savanna-plants.js';
import { buildFresh } from './savanna-fresh.js';
import { buildNight } from './savanna-night.js';
import { buildRain } from './savanna-rain.js';
import { buildStrip } from './savanna-strip.js';
import { buildVisitors } from './savanna-visitors.js';
import { waterSlices } from './savanna-water.js';
import {
  buildCranes,
  buildFlamingos,
  buildGiraffes,
  buildHippos,
  buildLeopard,
  buildLions,
  buildMeerkats,
  buildOstriches,
  buildRhinos,
  buildVultures,
} from './savanna-wild.js';

/** What `build` puts together, moved to where it begins, so that how far it reaches is measured from there. */
const begun = build =>
  function* (group, obstacles) {
    const result = build(group, obstacles);
    const built = inSlices(result) ? yield* result : result;
    yield 'built';
    built.update?.(0, 0, null);
    return built;
  };

/** Builds what is in the savanna, a slice at a time: yield between its parts, every few milliseconds. */
export function* savannaSlices(kit) {
  gatherBeasts();
  yield* kit.stand('water', waterSlices, { sight: 900 });
  yield* kit.stand('scarp', buildScarp);
  yield* kit.stand('granite', buildGranite);
  yield* kit.stand('ringing rock', buildRingingRock, { sight: 420 });
  yield* plantSlices(kit);
  yield* kit.stand('baobab', buildBaobab);
  yield* kit.stand('hide', buildHide, { sight: 380 });
  yield* termiteSlices(kit);
  yield* kit.stand('bones', buildBones, { sight: 260 });
  yield* kit.stand('weavers', begun(buildWeavers), { sight: 500 });
  yield* kit.stand('painted rock', buildPainted, { sight: 340 });
  yield* kit.stand('elephants', begun(buildElephants), { sight: 330, roams: 60 });
  yield* kit.stand('herd', begun(buildHerd), { sight: 420, roams: 190 });
  yield* kit.stand('visitors', begun(buildVisitors), { sight: 330, roams: 60 });
  yield* kit.stand('giraffes', begun(buildGiraffes), { sight: 420, roams: 20 });
  yield* kit.stand('hippos', begun(buildHippos), { sight: 260 });
  yield* kit.stand('rhinos', begun(buildRhinos), { sight: 330, roams: 20 });
  yield* kit.stand('lions', begun(buildLions), { sight: 280 });
  yield* kit.stand('meerkats', begun(buildMeerkats), { sight: 100 });
  yield* kit.stand('ostriches', begun(buildOstriches), { sight: 400, roams: 40 });
  yield* kit.stand('flamingos', begun(buildFlamingos), { sight: 480, roams: 30 });
  yield* kit.stand('vultures', begun(buildVultures), { sight: 420, roams: 40 });
  yield* kit.stand('leopard', begun(buildLeopard), { sight: 170 });
  yield* kit.stand('cranes', begun(buildCranes), { sight: 220 });
  yield* kit.stand('strip', begun(buildStrip), { sight: 420, roams: 330 });
  yield* kit.stand('fresh', begun(buildFresh), { sight: 190, roams: 20 });
  yield* kit.stand('rain', begun(buildRain), { sight: 900, roams: 700 });
  yield* kit.stand('night', begun(buildNight), { sight: 500, roams: 500 });
  // The camp: what it is made of is asked for here, so that it comes with the land.
  const gear = {
    awning: model('campawning'),
    chair: model('campchair'),
    lamps: model('camplamps'),
    stones: model('campstones'),
    kitchen: model('campkitchen'),
  };
  const { id, campsite } = kit.land;
  yield* kit.stand(
    'camp',
    (group, obstacles) => overlandCamp(group, obstacles, { id, ...campsite, gear, cloth: '#d8c49a' }),
    { sight: 260 },
  );
}
