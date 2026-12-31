// What stands and grows in the canyonlands (see canyonlands.js for their site and their ground). It is
// built only as the camera comes near the land, a slice at a time, and is given the tools to do it
// with (see kitFor in farbuild.js).
import * as THREE from 'three';
import { fractalNoise } from '../../core/math.js';
import { CANYONLANDS_LIE } from '../canyonlands.js';
import { barrelCactusGeometry, dryBushGeometry } from '../desertplants.js';
import { foliageMaterial } from '../detail.js';
import { model } from '../models.js';
import { boulderGeometry, rockMaterial } from '../rocks.js';
import { overlandCamp } from './overland.js';

/** Builds what is in the canyonlands, a slice at a time: yield between its parts, every few milliseconds. */
export function* canyonlandsSlices(kit) {
  const { wash, washHalf } = CANYONLANDS_LIE;
  const dry = (x, z) => !wash.isNear(x, z, washHalf + 2);
  // Sage, in loose drifts over the sand.
  kit.strew({
    every: 130,
    geometry: dryBushGeometry(),
    far: dryBushGeometry('far'),
    near: 60,
    range: 330,
    shadows: false,
    material: foliageMaterial('boughs'),
    clear: 3.4,
    keeps: (x, z, random) => dry(x, z) && fractalNoise(x / 60 + 3.1, z / 60 + 7.7, 2, 7661) > 0.36 + random() * 0.26,
    scale: random => 0.7 + random() * 0.8,
    color: (x, z, random) => new THREE.Color().setHSL(0.17 + random() * 0.06, 0.2, 0.5 + random() * 0.12),
  });
  yield 'sage';
  kit.strew({
    every: 2600,
    geometry: barrelCactusGeometry(),
    far: barrelCactusGeometry('far'),
    near: 50,
    range: 220,
    material: foliageMaterial('boughs'),
    keeps: dry,
    scale: random => 0.8 + random() * 0.6,
  });
  yield 'cactus';
  // Blocks fallen from the walls, lying about at their feet and out over the sand.
  for (const seed of [7669, 7673]) {
    kit.strew({
      every: 2400,
      geometry: boulderGeometry(seed, { moss: 0 }),
      near: 90,
      range: 420,
      material: rockMaterial,
      keeps: (x, z, random) => dry(x, z) && fractalNoise(x / 90 + 6.4, z / 90 + 1.8, 2, 7671) > 0.42 + random() * 0.24,
      scale: random => 0.3 + random() ** 3 * 1.5,
      sink: 0.3,
      color: (x, z, random) => new THREE.Color().setHSL(0.045 + random() * 0.02, 0.55, 0.56 + random() * 0.1),
      solid: 0.8,
    });
    yield 'blocks';
  }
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
    (group, obstacles) => overlandCamp(group, obstacles, { id, ...campsite, gear, cloth: '#c56a3f' }),
    { sight: 260 },
  );
}
