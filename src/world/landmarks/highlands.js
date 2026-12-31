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
import { glacierSlices } from './highlands-glacier.js';
import { fallsSlices } from './highlands-falls.js';
import { buildGeyser } from './highlands-geyser.js';
import { winchPostGeometry } from './highlands-fold.js';
import { lavaSlices } from './highlands-lava.js';
import { waterSlices } from './highlands-water.js';
import { overlandCamp } from './overland.js';

/** Builds what is in the highlands, a slice at a time: yield between its parts, every few milliseconds. */
export function* highlandsSlices(kit) {
  const { river, iceAt } = HIGHLANDS_LIE;
  yield* kit.stand('water', waterSlices);
  yield* glacierSlices(kit);
  yield* fallsSlices(kit);
  yield* lavaSlices(kit);
  yield* kit.stand('geyser', buildGeyser, { sight: 900 });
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
        fractalNoise(x / 80 + 5.2, z / 80 + 2.6, 2, 7863) > 0.4 + random() * 0.24,
      scale: random => 0.3 + random() ** 3 * 1.3,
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
}
