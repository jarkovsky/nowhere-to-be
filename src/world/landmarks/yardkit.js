// What stands about in a yard, on a farm or in a camp: squared timbers, a trough, a hand pump, and soft
// heaps of hay.
import * as THREE from 'three';
import { valueNoise } from '../../core/math.js';
import { softSkin, sweep } from './timber.js';

const OAK = '#6f5238';
const STONE = '#9a978a';

/** The point (lx, ly, lz) of a frame (see frame.js) as [x, y, z] on the map. */
export const point = (frame, lx, ly, lz) => {
  const p = frame.at(lx, ly, lz);
  return [p.x, p.y, p.z];
};

/** Squared timber in `frame` from one local point to another. */
export const timber = (parts, frame, from, to, [wide, high], color = OAK, seed = 1) =>
  parts.add(
    sweep([point(frame, ...from), point(frame, ...to)], {
      radius: () => [wide / 2, high / 2],
      sides: 4,
      color,
      end: '#b59a72',
      worn: 0.15,
      seed,
    }),
  );

/** A soft heap of hay or dung about 2 m across, lumpy all over, in streaks of `tones` from its foot up. */
export function heaped(seed, tones, detail = 2) {
  const ball = new THREE.IcosahedronGeometry(1, detail);
  const { array } = ball.attributes.position;
  const colors = new Float32Array(array.length);
  const color = new THREE.Color();
  for (let i = 0; i < array.length; i += 3) {
    const [x, y, z] = [array[i], array[i + 1], array[i + 2]];
    const lump = valueNoise(x * 2.1 + seed, z * 2.1 + y * 1.7) - 0.5;
    const streak = valueNoise(x * 5 + y * 3 + seed * 3, z * 5 - y * 2);
    for (let k = 0; k < 3; k++) array[i + k] *= 1 + lump * 0.42;
    color.set(tones[Math.min(tones.length - 1, Math.floor(streak * tones.length))]).multiplyScalar(0.82 + 0.2 * y);
    colors.set([color.r, color.g, color.b], i);
  }
  return softSkin([...array], [...colors], 85);
}

/** A trough of stone or iron `width` by `depth` about the middle of `frame`: four sides round the water in it. */
export function trough(parts, { at }, width, depth, height, color) {
  for (const side of [-1, 1]) {
    parts.box(width, height + 0.25, 0.12, color, at(0, height / 2 - 0.125, side * (depth / 2 - 0.06)));
    parts.box(0.12, height + 0.25, depth - 0.2, color, at(side * (width / 2 - 0.06), height / 2 - 0.125, 0));
  }
  parts.box(width - 0.2, height - 0.02, depth - 0.2, '#7fa9ab', at(0, height / 2 - 0.06, 0));
}

/** A yard pump of green iron in `frame`: a fluted column, its spout over the trough in front, and its long handle. */
export function pump(parts, frame) {
  trough(parts, frame, 1.8, 0.8, 0.52, '#8f8c80');
  const iron = '#3f6f4f';
  const up = rows =>
    sweep(
      rows.map(([y]) => point(frame, 0.62, y, -0.62)),
      { radius: rows.map(([, r]) => r), sides: 10, color: iron, worn: 0.05, crease: 40 },
    );
  parts.box(0.5, 0.3, 0.5, STONE, frame.at(0.62, 0.02, -0.62));
  parts.add(
    up([
      [0.1, 0.17],
      [0.24, 0.15],
      [0.3, 0.095],
      [1.02, 0.085],
      [1.06, 0.12],
      [1.42, 0.12],
      [1.47, 0.14],
      [1.52, 0.09],
      [1.62, 0.02],
    ]),
  );
  parts.add(
    sweep([point(frame, 0.62, 1.2, -0.55), point(frame, 0.62, 1.22, -0.28), point(frame, 0.62, 1.06, -0.18)], {
      radius: [0.05, 0.045, 0.04],
      sides: 7,
      color: iron,
      end: '#28342c',
    }),
  );
  parts.add(
    sweep(
      [
        point(frame, 0.62, 1.44, -0.74),
        point(frame, 0.62, 1.52, -0.95),
        point(frame, 0.62, 1.3, -1.2),
        point(frame, 0.62, 0.72, -1.32),
      ],
      { radius: [0.03, 0.028, 0.026, 0.03], sides: 6, color: iron },
    ),
  );
}
