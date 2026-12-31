// What stands and grows in the highlands (see highlands.js for their site and their ground). It is
// built only as the camera comes near the land, a slice at a time, and is given the tools to do it
// with (see kitFor in farbuild.js).
import { fractalNoise } from '../../core/math.js';
import { HIGHLANDS_LIE } from '../highlands.js';
import { boulderGeometry, rockMaterial } from '../rocks.js';

/** Builds what is in the highlands, a slice at a time: yield between its parts, every few milliseconds. */
export function* highlandsSlices(kit) {
  const { river, bed, iceAt } = HIGHLANDS_LIE;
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
        river.nearest(x, z).distance > bed + 6 &&
        iceAt(x, z) < 0.05 &&
        fractalNoise(x / 80 + 5.2, z / 80 + 2.6, 2, 7863) > 0.4 + random() * 0.24,
      scale: random => 0.3 + random() ** 3 * 1.3,
      sink: 0.3,
      solid: 0.8,
    });
    yield 'stones';
  }
}
