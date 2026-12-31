// The moss lava: an old lava field of rounded blocks as high as a wheel, every one of them under a cushion of
// thick grey-green moss that runs down into the cracks, with the black rock showing only at their feet. A field
// is a few shapes drawn many times over (see mossGeometry) at the places mossField finds for them.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { Faces } from './highlands-faces.js';

/** How many shapes of cushion there are. */
export const CUSHIONS = 4;

const MOSS = ['#7f8850', '#8f9560', '#717b47', '#898c58'].map(tone => new THREE.Color(tone));
const DEEP = new THREE.Color('#474d2c');
const LAVA = new THREE.Color('#353234');

/**
 * A cushion about a metre across each way from its middle and 0.6 to 0.9 m high over the ground at 0, its foot some way under it.
 * It is two or three pillows run together. `plain` is for far away, with a quarter of the faces.
 */
export function mossGeometry(kind, plain = false) {
  const random = createRandom(kind * 613 + 7);
  const pillows = Array.from({ length: 2 + (kind % 2) }, (_, i) => {
    const a = random() * Math.PI * 2;
    const off = i ? 0.42 + random() * 0.2 : 0.1;
    return {
      x: Math.cos(a) * off,
      z: Math.sin(a) * off,
      wide: i ? 0.5 + random() * 0.16 : 0.72 + random() * 0.1,
      high: i ? 0.42 + random() * 0.2 : 0.68 + random() * 0.18,
    };
  });
  /** How high its skin is over (x, z), or below the ground outside it. */
  const heightAt = (x, z) => {
    let sum = 0;
    for (const p of pillows) {
      const r = Math.hypot(x - p.x, z - p.z) / p.wide;
      if (r < 1) sum += (p.high * Math.sqrt(1 - r * r)) ** 3;
    }
    return Math.cbrt(sum) + (valueNoise(x * 3.1 + kind * 9, z * 3.1, 71) - 0.5) * 0.12;
  };
  const [sides, rings] = plain ? [7, 2] : [13, 5];
  const faces = new Faces();
  const reachAt = a => {
    let far = 0;
    for (let r = 0.2; r < 1.5; r += 0.02) if (heightAt(Math.cos(a) * r, Math.sin(a) * r) > 0.1) far = r;
    return far;
  };
  const grid = Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    const reach = reachAt(a);
    return [
      // The foot goes into the ground, a little under the cushion that hangs over it.
      { x: Math.cos(a) * reach * 0.9, y: -0.35, z: Math.sin(a) * reach * 0.9 },
      ...Array.from({ length: rings }, (_, k) => {
        const r = reach * Math.sqrt(1 - k / rings);
        const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
        return { x, y: Math.max(k ? 0.12 : 0.07, heightAt(x, z)), z };
      }),
    ];
  });
  const peak = { x: 0, y: heightAt(0, 0), z: 0 };
  const paint = (p, k) => {
    const tone = MOSS[kind % MOSS.length].clone();
    tone.lerp(MOSS[(kind + 1) % MOSS.length], valueNoise(p.x * 2, p.z * 2, 5));
    if (k === 0) return LAVA;
    return tone.lerp(DEEP, 0.75 * (1 - smoothstep(p.y, 0.05, 0.42)));
  };
  for (let i = 0; i < sides; i++) {
    const [one, two] = [grid[i], grid[(i + 1) % sides]];
    for (let k = 0; k < rings; k++) {
      const out = { x: one[k].x + two[k].x, y: 0.4, z: one[k].z + two[k].z };
      faces.quad(
        one[k],
        two[k],
        two[k + 1],
        one[k + 1],
        [paint(one[k], k), paint(two[k], k), paint(two[k + 1], k + 1), paint(one[k + 1], k + 1)],
        out,
      );
    }
    const [a, b] = [one[rings], two[rings]];
    faces.triangle(a, b, peak, [paint(a, 9), paint(b, 9), paint(peak, 9)], { x: 0, y: 1, z: 0 });
  }
  return faces.geometry(70);
}

/**
 * The places of the cushions of a field, each { x, z, size, high, turn, kind }: over the rectangle from (x0, z0) to
 * (x1, z1), `every` metres apart, bigger in some parts than in others and touching there. `rough(x, z)` is how thickly
 * the field lies at a place, from 0 to 1, and is 0 on a way: a cushion keeps its whole width off where it is 0.
 */
export function mossField({ x0, z0, x1, z1, every = 1.9, rough, seed = 1 }) {
  const spots = [];
  const random = createRandom(seed * 389 + 3);
  for (let row = 0, z = z0; z <= z1; z += every * 0.86, row++) {
    for (let x = x0 + (row % 2 ? every / 2 : 0); x <= x1; x += every) {
      const [px, pz] = [x + (random() - 0.5) * every * 0.55, z + (random() - 0.5) * every * 0.55];
      const [chance, turn, pick, own] = [random(), random() * Math.PI * 2, random(), random()];
      const thick = rough(px, pz);
      if (thick <= 0 || chance > 0.25 + thick) continue;
      const size =
        every * lerp(0.55, 1.02, thick * (0.35 + 0.65 * valueNoise(px / 14, pz / 14, seed + 8))) * (0.8 + own * 0.45);
      const reach = size * 1.25;
      if (
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dz]) => rough(px + dx * reach, pz + dz * reach) <= 0)
      )
        continue;
      spots.push({ x: px, z: pz, size, high: size * (0.42 + own * 0.42), turn, kind: Math.floor(pick * CUSHIONS) });
    }
  }
  return spots;
}
