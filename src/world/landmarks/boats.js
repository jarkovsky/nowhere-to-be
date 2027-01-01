// The flat punt with sloping ends that lies by the ponds.
import * as THREE from 'three';
import { PartsBuilder } from '../build.js';
import { softSkin, sweep } from './timber.js';

const tone = new THREE.Color();

/** A closed plank along `stations`, each its four corners in order round it, in `color`, a little worn along it. */
function plank(stations, color, flip) {
  const positions = [];
  const colors = [];
  const quad = (a, b, c, d, i) => {
    for (const p of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) {
      positions.push(...p);
      tone.set(color).multiplyScalar(0.92 + 0.12 * Math.abs(Math.sin(i * 2.3 + p[1] * 9)));
      colors.push(tone.r, tone.g, tone.b);
    }
  };
  for (let i = 0; i + 1 < stations.length; i++) {
    const [here, next] = [stations[i], stations[i + 1]];
    for (let n = 0; n < 4; n++) quad(here[n], next[n], next[(n + 1) % 4], here[(n + 1) % 4], i);
  }
  const [bow, stern] = [stations[0], stations.at(-1)];
  quad(bow[0], bow[1], bow[2], bow[3], 0);
  quad(stern[3], stern[2], stern[1], stern[0], 0);
  return softSkin(positions, colors, 34);
}

/** Adds a punt to `parts` at `matrix`: flat bottomed, 3.8 m long, its ends sloping up, a seat box and a pole along it. */
export function punt(parts, matrix, { hull = '#66745a', inside = '#8a7a5c', rail = '#8a8468' } = {}) {
  const boat = new PartsBuilder({ bevel: 0.015 });
  const lift = z => 0.24 * Math.max(0, (Math.abs(z) - 1.05) / 0.85) ** 1.6;
  const zs = [-1.9, -1.5, -1.05, 0, 1.05, 1.5, 1.9];
  // The bottom's boards, along it, and the two sides, each a plank bent up at the ends.
  for (const [x0, x1, k] of [
    [-0.48, -0.17, 0],
    [-0.16, 0.16, 1],
    [0.17, 0.48, 2],
  ])
    boat.add(
      plank(
        zs.map(z => [
          [x0, lift(z), z],
          [x1, lift(z), z],
          [x1, lift(z) + 0.035, z],
          [x0, lift(z) + 0.035, z],
        ]),
        [inside, '#7f7156', inside][k],
        true,
      ),
    );
  for (const side of [-1, 1]) {
    boat.add(
      plank(
        zs.map(z => [
          [side * 0.49, lift(z) - 0.02, z],
          [side * 0.55, 0.38 + lift(z) * 0.25, z],
          [side * 0.515, 0.38 + lift(z) * 0.25, z],
          [side * 0.455, lift(z) - 0.02, z],
        ]),
        hull,
        side > 0,
      ),
    );
    boat.add(
      sweep(
        zs.map(z => [side * 0.54, 0.39 + lift(z) * 0.25, z]),
        { radius: () => [0.035, 0.022], sides: 4, color: rail, crease: 40 },
      ),
    );
    boat.box(1.06, 0.16, 0.05, hull, { y: 0.35, z: side * 1.89 });
  }
  for (const z of [-0.6, 0.65]) boat.box(1.02, 0.04, 0.26, inside, { y: 0.31, z });
  boat.add(
    sweep(
      [
        [0.2, 0.36, -1.7],
        [0.26, 0.37, 2.3],
      ],
      { radius: 0.024, sides: 6, color: '#a08a64' },
    ),
  );
  for (const part of boat.parts) parts.add(part, null, matrix);
}
