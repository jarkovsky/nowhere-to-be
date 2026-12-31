// The moss lava: an old lava field that has broken into blocks, with one thick soft skin of moss grown over all of them. The
// ground of ../highlands.js has the swell of it and its colours from far off; along the track, where it is seen from close by, the
// skin itself is laid over that: it bulges over every block, goes down between them, and lets the black rock show in the gaps.
import * as THREE from 'three';
import { fractalNoise, lerp, smoothstep, valueNoise } from '../../core/math.js';

/** How far apart the points of the skin are. */
const STEP = 0.95;

const MOSS = new THREE.Color('#9aa634');
const LUSH = new THREE.Color('#bcc444');
const DEEP = new THREE.Color('#56642a');
const LAVA = new THREE.Color('#1c1a1d');
const GREY = new THREE.Color('#8d9270');

/**
 * How the skin lies at a place: { up, block }: `up` metres over the ground, and `block` from 0 in a gap to 1 on a block. `blocks(x, z, size,
 * seed)` says how the lava is broken there. Big ones stand among small ones, and it has grown over some gaps altogether.
 */
export function skinAt(x, z, blocks) {
  const big = blocks(x, z, 5.4, 7871);
  const small = blocks(x + 40, z - 17, 2.7, 7877);
  const own = valueNoise(x / 7.3, z / 7.3, 7879);
  // As round as a cushion: it comes up steeply out of the gap and is all but level on top.
  const round = Math.sqrt(big) * lerp(0.75, 1, Math.sqrt(small));
  return { up: 0.04 + round * lerp(0.42, 1.15, own), block: Math.min(big * 1.5, 0.35 + small, 1) };
}

/**
 * The skin over one square piece of the field, from (x0, z0), `size` metres across, or null where there is none. `ground(x, z)` is what it
 * lies on, `thick(x, z)` how much of it there is, from 0 where it ends to 1, and `blocks` as above.
 */
export function* skinGeometry({ x0, z0, size, ground, thick, blocks }) {
  const count = Math.round(size / STEP);
  const step = size / count;
  const wide = count + 3;
  /** How much there is at every point, and at one more all round. */
  const much = new Float32Array(wide * wide);
  for (let j = 0; j < wide; j++) {
    for (let i = 0; i < wide; i++) much[j * wide + i] = thick(x0 + (i - 1) * step, z0 + (j - 1) * step);
    if (j % 9 === 8) yield 'moss';
  }
  const at = new Int32Array((count + 1) ** 2).fill(-1);
  const [positions, colors, index] = [[], [], []];
  const color = new THREE.Color();
  for (let j = 0; j <= count; j++) {
    for (let i = 0; i <= count; i++) {
      const [px, pz] = [x0 + i * step, z0 + j * step];
      // It ends under the ground: the points just past its edge belong to it as well.
      const k = (j + 1) * wide + i + 1;
      if (
        Math.max(
          much[k],
          much[k - 1],
          much[k + 1],
          much[k - wide],
          much[k + wide],
          much[k - wide - 1],
          much[k + wide + 1],
          much[k - wide + 1],
          much[k + wide - 1],
        ) <= 0
      )
        continue;
      // The points are shaken a little out of their rows, the same way whichever piece they are worked out for.
      const x = px + (valueNoise(px * 3.1, pz * 3.7, 7883) - 0.5) * STEP * 0.6;
      const z = pz + (valueNoise(px * 4.3, pz * 2.9, 7887) - 0.5) * STEP * 0.6;
      const { up, block } = skinAt(x, z, blocks);
      const edge = smoothstep(much[k], 0, 0.55);
      at[j * (count + 1) + i] = positions.length / 3;
      positions.push(x - x0, ground(x, z) + up * edge - 0.3 * (1 - edge), z - z0);
      const patch = fractalNoise(x / 13 + 4.1, z / 13 + 7.7, 2, 7889);
      color
        .copy(MOSS)
        .lerp(LUSH, smoothstep(patch, 0.4, 0.62) * 0.85)
        .lerp(GREY, smoothstep(valueNoise(x / 3.1, z / 3.1, 7891), 0.72, 0.95) * 0.35)
        .lerp(DEEP, (1 - smoothstep(block, 0.3, 0.85)) * 0.75)
        .lerp(LAVA, 1 - smoothstep(block, 0.12, 0.4));
      colors.push(color.r, color.g, color.b);
    }
    if (j % 9 === 8) yield 'moss';
  }
  for (let j = 0; j < count; j++) {
    for (let i = 0; i < count; i++) {
      const a = at[j * (count + 1) + i];
      const b = at[j * (count + 1) + i + 1];
      const c = at[(j + 1) * (count + 1) + i];
      const d = at[(j + 1) * (count + 1) + i + 1];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if ((i + j) % 2) index.push(a, c, b, b, c, d);
      else index.push(a, c, d, a, d, b);
    }
  }
  if (!index.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
