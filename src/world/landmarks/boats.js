// The small boats that lie about the shores: an open rowing boat, clinker built, its planks lapping
// one over the next with ribs inside, seats and oars; and a flat punt with sloping ends.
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

/**
 * Adds an open rowing boat to `parts` at `matrix`: its bow at -Z, 4.4 m long, its keel at the origin's
 * height. `hull` are the colours of its planks from the keel up, `rail` that of the gunwale. With
 * `sand` some has blown in over the floor of it, and the oars are shipped along its seats if `oars`.
 */
export function rowingBoat(
  parts,
  matrix,
  {
    hull = ['#7e3d2e', '#87402f', '#94483a', '#9c4a3a', '#d3c7ad'],
    inside = '#a58a64',
    rail = '#8a7355',
    wood = '#b3a184',
    sand = null,
    oars = true,
  } = {},
) {
  const STATIONS = 9;
  const zAt = t => -2.2 + 4.4 * t;
  const beam = t => 0.84 * (t < 0.55 ? 1 - ((0.55 - t) / 0.55) ** 2.4 : 1 - 0.95 * (t - 0.55) ** 2);
  /** A point of the skin: `t` from the bow to the transom, `s` from the keel to the rail. */
  const at = (t, s, side, own = 0) => {
    const sheer = 0.3 * Math.max(0, 1 - t * 2) ** 2 + 0.05 * Math.max(0, t * 2 - 1) ** 2;
    const wide = beam(t) * Math.sin(Math.min(1, s * 1.06) * (Math.PI / 2)) ** 0.8;
    return [
      side * Math.max(0, wide + own),
      0.03 + 0.24 * Math.max(0, 1 - t * 3) ** 2 * (1 - s) + s ** 1.5 * (0.56 + sheer),
      zAt(t),
    ];
  };
  const boat = new PartsBuilder({ bevel: 0.015 });
  const strakes = hull.length;
  for (const side of [-1, 1]) {
    for (let k = 0; k < strakes; k++) {
      const [s0, s1] = [k / strakes, (k + 1) / strakes];
      const stations = Array.from({ length: STATIONS + 1 }, (_, i) => {
        const t = i / STATIONS;
        // The lower edge stands out over the plank below it.
        return [at(t, s0, side, 0.022), at(t, s1, side, 0.002), at(t, s1, side, -0.028), at(t, s0, side, -0.012)];
      });
      boat.add(plank(stations, hull[k], side > 0));
    }
    const edge = Array.from({ length: STATIONS + 1 }, (_, i) => at(i / STATIONS, 1, side, 0.005));
    boat.add(sweep(edge, { radius: () => [0.04, 0.03], sides: 4, color: rail, crease: 40 }));
    for (const t of [0.24, 0.4, 0.56, 0.72, 0.88]) {
      const rib = [0.12, 0.45, 0.75, 0.97].map(s => at(t, s, side, -0.045));
      boat.add(sweep(rib, { radius: 0.02, sides: 4, color: inside, crease: 40 }));
    }
    if (oars) {
      const shaft = [
        [side * 0.12, 0.53, -1.15],
        [side * 0.24, 0.55, 1.35],
      ];
      boat.add(sweep(shaft, { radius: 0.026, sides: 6, color: wood }));
      boat.add(
        sweep(
          [1.3, 1.45, 1.75, 2.0].map((z, i) => [side * (0.24 + (z - 1.35) * 0.05), 0.555, z]),
          { radius: i => [[0.03, 0.075, 0.09, 0.06][i], 0.014], sides: 6, color: wood, crease: 50 },
        ),
      );
    }
  }
  // The keel and the stem in one bent timber, the transom, and the seats.
  boat.add(
    sweep(
      [
        [0, 0.0, 2.2],
        [0, 0.0, -1.2],
        [0, 0.06, -1.75],
        [0, 0.32, -2.12],
        [0, 0.98, -2.27],
      ],
      { radius: 0.035, sides: 4, color: rail, crease: 40 },
    ),
  );
  const stern = [-1, 1].flatMap(side =>
    [0.25, 0.6, 1].map(s => at(1, s, side, -0.01)).sort((a, b) => side * (a[1] - b[1])),
  );
  const back = [];
  for (const z of [2.17, 2.23]) {
    for (let k = 1; k + 1 < stern.length; k++) {
      const three = [stern[0], stern[k], stern[k + 1]].map(([x, y]) => [x, y, z]);
      back.push(...(z < 2.2 ? three.reverse() : three).flat());
    }
  }
  // Its edge, round between the two faces.
  stern.forEach(([x, y], k) => {
    const [nx, ny] = stern[(k + 1) % stern.length];
    const [a, b, c, d] = [
      [x, y, 2.17],
      [nx, ny, 2.17],
      [nx, ny, 2.23],
      [x, y, 2.23],
    ];
    back.push(...[a, b, c, a, c, d].flat());
  });
  tone.set(hull.at(-2));
  boat.add(
    softSkin(
      back,
      back.map((_, i) => [tone.r, tone.g, tone.b][i % 3]),
    ),
  );
  for (const [z, width] of [
    [-0.95, 1.16],
    [0.35, 1.5],
    [1.55, 1.42],
  ])
    boat.box(width, 0.045, 0.27, inside, { y: 0.47, z });
  boat.box(0.86, 0.03, 3.1, inside, { y: 0.13, z: 0.35 });
  if (sand) {
    boat.add(new THREE.SphereGeometry(1, 9, 5).scale(0.62, 0.2, 1.35), sand, { y: 0.12, z: 0.75 });
    boat.add(new THREE.SphereGeometry(1, 8, 4).scale(0.4, 0.13, 0.6), sand, { x: 0.1, y: 0.14, z: -1.05 });
  }
  for (const part of boat.parts) parts.add(part, null, matrix);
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
