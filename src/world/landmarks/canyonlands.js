// What stands and grows in the canyonlands (see canyonlands.js for their site and their ground). It is
// built only as the camera comes near the land, a slice at a time, and is given the tools to do it
// with (see kitFor in farbuild.js).
import * as THREE from 'three';
import { model } from '../models.js';
import {
  buildBats,
  buildBighorn,
  buildCondors,
  buildCoyote,
  buildHighBighorn,
  buildJackrabbits,
  buildPronghorn,
  buildRoadrunner,
  buildSnake,
  buildTortoise,
} from './canyonlands-animals.js';
import { gatheredSlices, treadsSlices } from './canyonlands-benches.js';
import { edgesSlices } from './canyonlands-edge.js';
import { bladeSlices, buildEcho, buildTumbleweed, cairnsSlices, ledgesSlices } from './canyonlands-finds.js';
import { growthSlices } from './canyonlands-growth.js';
import { buildBalloon, buildCabin, buildPickup, buildVillage } from './canyonlands-places.js';
import { rainSlices } from './canyonlands-rain.js';
import {
  buildArch,
  buildBalanced,
  buildBones,
  buildBridge,
  buildFin,
  buildLogs,
  buildPaintedWall,
  buildSitting,
  swellsSlices,
} from './canyonlands-rocks.js';
import { buttesSlices, slotRock, wallsSlices } from './canyonlands-walls.js';
import { overlandCamp } from './overland.js';

/** What `build` puts together, moved to where it begins, so that how far it reaches is measured from there. */
const begun = build => (group, obstacles) => {
  const built = build(group, obstacles);
  built.update(0, 0, null);
  return built;
};

/** How far off the camp's chairs and the lesser parts of its awning and its kitchen are still drawn. */
const LESSER = 110;
/** Leaves out from afar what of the camp in `root` moves on its own but its awning's cloth: each is a draw of its own. */
function sparing(root) {
  const parts = root.children.filter(({ isGroup }) => isGroup).flatMap(({ children }) => children);
  const wide = ({ geometry }) => (geometry.computeBoundingSphere(), geometry.boundingSphere.radius);
  const cloth = Math.max(...parts.map(wide));
  for (const part of parts) {
    if (wide(part) === cloth) continue;
    const frame = part.parent;
    frame.add(new THREE.LOD().addLevel(part, 0).addLevel(new THREE.Object3D(), LESSER));
  }
}

/** Builds what is in the canyonlands, a slice at a time: yield between its parts, every few milliseconds. */
export function* canyonlandsSlices(kit) {
  let [walls, slot] = [null, null];
  yield* kit.stand('walls', function* (group, obstacles) {
    walls = group;
    yield* wallsSlices(group, obstacles);
  });
  yield* kit.stand('buttes', buttesSlices);
  yield* kit.stand('edges', edgesSlices, { sight: 900 });
  yield* kit.stand('treads', treadsSlices, { sight: 900 });
  yield* kit.stand(
    'slot',
    function* (group, obstacles) {
      slot = group;
      return yield* slotRock(group, obstacles);
    },
    { sight: 420 },
  );
  yield* kit.stand('swells', swellsSlices, { sight: 700 });
  yield* kit.stand('arch', buildArch);
  yield* kit.stand('fin', buildFin, { sight: 900 });
  yield* kit.stand('bridge', buildBridge, { sight: 800 });
  yield* kit.stand('balanced', buildBalanced, { sight: 600 });
  yield* kit.stand('sitting', buildSitting, { sight: 420 });
  yield* kit.stand('painted', buildPaintedWall, { sight: 260 });
  yield* kit.stand('bones', buildBones, { sight: 200 });
  yield* kit.stand('logs', buildLogs, { sight: 220 });
  yield* kit.stand('village', buildVillage, { sight: 480 });
  yield* kit.stand('cabin', buildCabin, { sight: 420 });
  yield* kit.stand('pickup', buildPickup, { sight: 200 });
  yield* kit.stand('balloon', begun(buildBalloon), { sight: 800, roams: 130 });
  yield* growthSlices(kit);
  // The small finds, and what rain brings.
  yield* kit.stand('gathered', gatheredSlices, { sight: 480 });
  yield* kit.stand('ledges', group => ledgesSlices(group, kit), { sight: 220 });
  yield* kit.stand('cairns', cairnsSlices, { sight: 220 });
  yield* kit.stand(
    'spiral',
    function* (group) {
      const [blade, echo] = [yield* bladeSlices(group, slot), buildEcho()];
      return {
        hearHorn: echo.hearHorn,
        update(dt) {
          blade.update(dt);
          echo.update(dt);
        },
      };
    },
    { sight: 180 },
  );
  yield* kit.stand('tumbleweed', buildTumbleweed, { sight: 200, roams: 150 });
  yield* kit.stand('rain', group => rainSlices(group, walls), { sight: 700 });
  // Those that live here.
  yield* kit.stand('pronghorn', begun(buildPronghorn), { sight: 230, roams: 24 });
  yield* kit.stand('bighorn', begun(buildBighorn), { sight: 230, roams: 12 });
  yield* kit.stand('high bighorn', begun(buildHighBighorn), { sight: 230, roams: 12 });
  yield* kit.stand('jackrabbits', begun(buildJackrabbits), { sight: 170, roams: 24 });
  yield* kit.stand('roadrunner', begun(buildRoadrunner), { sight: 170, roams: 95 });
  yield* kit.stand('coyote', begun(buildCoyote), { sight: 230, roams: 60 });
  yield* kit.stand('tortoise', begun(buildTortoise), { sight: 120, roams: 14 });
  yield* kit.stand('snake', buildSnake, { sight: 110 });
  yield* kit.stand('condors', begun(buildCondors), { sight: 620, roams: 90 });
  yield* kit.stand('bats', begun(buildBats), { sight: 330 });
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
    (group, obstacles) => {
      const camp = overlandCamp(group, obstacles, { id, ...campsite, gear, cloth: '#c56a3f' });
      sparing(group.children[0]);
      return camp;
    },
    { sight: 225 },
  );
}
