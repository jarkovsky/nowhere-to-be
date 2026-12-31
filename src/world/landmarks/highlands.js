// What stands and grows in the highlands (see highlands.js for their site and their ground). It is
// built only as the camera comes near the land, a slice at a time, and is given the tools to do it
// with (see kitFor in farbuild.js).
import * as THREE from 'three';
import { fractalNoise } from '../../core/math.js';
import { vertexColorMaterial } from '../build.js';
import { HIGHLANDS_LIE } from '../highlands.js';
import { model } from '../models.js';
import { boulderGeometry, rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { buildAurora, buildSqualls } from './highlands-air.js';
import { buildBeachIce, windbreakSlices } from './highlands-camp.js';
import { glacierSlices } from './highlands-glacier.js';
import {
  buildBergs,
  buildCairns,
  buildFold,
  buildFootbridge,
  buildHighHut,
  buildMudpots,
  buildPlane,
  buildShelter,
  buildStakes,
  buildTrolls,
  buildTruck,
  buildTurfhut,
  perchesAlong,
} from './highlands-finds.js';
import { fallsSlices } from './highlands-falls.js';
import { buildGeyser } from './highlands-geyser.js';
import { buildGut } from './highlands-gut.js';
import { winchPostGeometry } from './highlands-fold.js';
import { lavaSlices } from './highlands-lava.js';
import { plantSlices } from './highlands-plants.js';
import { waterSlices } from './highlands-water.js';
import {
  buildFox,
  buildHorses,
  buildOwl,
  buildPlovers,
  buildRaven,
  buildReindeer,
  buildSheep,
  buildTerns,
  buildWhoopers,
} from './highlands-wild.js';
import { overlandCamp } from './overland.js';

/** Builds what is in the highlands, a slice at a time: yield between its parts, every few milliseconds. */
export function* highlandsSlices(kit) {
  const { river, iceAt, hillsAt } = HIGHLANDS_LIE;
  yield* kit.stand('water', waterSlices);
  yield* glacierSlices(kit);
  // They hang round whoever looks, wherever that is.
  yield* kit.stand('northern lights', buildAurora, { sight: 900, roams: 900 });
  yield* kit.stand('squalls', buildSqualls, { roams: 300 });
  yield* fallsSlices(kit);
  yield* kit.stand('gut', buildGut, { sight: 520 });
  yield* lavaSlices(kit);
  yield* kit.stand('geyser', buildGeyser, { sight: 900 });
  yield* kit.stand('bergs', buildBergs, { sight: 700 });
  yield* kit.stand('trolls', buildTrolls, { sight: 700 });
  yield* kit.stand('aeroplane', buildPlane, { sight: 800 });
  yield* kit.stand('cairns', buildCairns, { sight: 420 });
  yield* kit.stand('shelter', buildShelter, { sight: 420 });
  yield* kit.stand('stakes', buildStakes, { sight: 260 });
  yield* kit.stand('footbridge', buildFootbridge, { sight: 320 });
  yield* kit.stand('fold', buildFold, { sight: 380 });
  yield* kit.stand('turf hut', buildTurfhut, { sight: 380 });
  yield* kit.stand('truck', buildTruck, { sight: 420 });
  yield* kit.stand('mud pots', buildMudpots, { sight: 200 });
  yield* kit.stand('high hut', buildHighHut, { sight: 900 });
  yield* kit.stand('string of horses', buildHorses, { sight: 380, roams: 110 });
  yield* kit.stand('a few sheep', buildSheep, { sight: 240, roams: 20 });
  yield* kit.stand('reindeer', buildReindeer, { sight: 300, roams: 20 });
  yield* kit.stand('plovers', buildPlovers, { sight: 90, roams: 12 });
  yield* kit.stand('white fox', buildFox, { sight: 160, roams: 40 });
  yield* kit.stand('raven', group => buildRaven(group, perchesAlong()), { sight: 150, roams: 420 });
  yield* kit.stand('terns', buildTerns, { sight: 200, roams: 10 });
  yield* kit.stand('owl', buildOwl, { sight: 200, roams: 70 });
  yield* kit.stand('swans', buildWhoopers, { sight: 260, roams: 6 });
  // Stones the ice has left lying about on the plain, some of them grown over with moss.
  for (const [seed, moss] of [
    [7861, 0.7],
    [7867, 0.1],
  ]) {
    kit.strew({
      every: 1500,
      geometry: boulderGeometry(seed, { moss }),
      near: 90,
      range: 420,
      material: rockMaterial,
      keeps: (x, z, random) =>
        !river.isNear(x, z, 20) &&
        iceAt(x, z) < 0.05 &&
        hillsAt(x, z) < 3 &&
        fractalNoise(x / 80 + 5.2, z / 80 + 2.6, 2, 7863) > 0.4 + random() * 0.24,
      scale: random => 0.3 + random() ** 3 * 1.3,
      // Lava, not the pale stone of the other mountains.
      color: (_x, _z, random) => new THREE.Color('#8f8c91').multiplyScalar(0.8 + random() * 0.5),
      sink: 0.3,
      solid: 0.8,
    });
    yield 'stones';
  }
  // The posts a winch rope goes round, on the hard trail.
  const post = winchPostGeometry();
  kit.scatter.add({
    geometry: post,
    material: vertexColorMaterial,
    range: 260,
    items: kit.land.anchors.map(({ x, z }) => ({
      matrix: new THREE.Matrix4().makeTranslation(x, terrainHeight(x, z), z),
    })),
  });
  kit.obstacles.push(...kit.land.anchors.map(anchor => ({ ...anchor, radius: 0.3 })));
  yield 'posts';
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
    (group, obstacles) => overlandCamp(group, obstacles, { id, ...campsite, gear, cloth: '#4f7c8a' }),
    { sight: 260 },
  );
  yield* kit.stand('windbreak', windbreakSlices, { sight: 260 });
  yield* kit.stand('beach ice', buildBeachIce, { sight: 200 });
  yield* plantSlices(kit);
}
