// The moss lava: an old lava field that has broken into blocks, with one thick soft skin of moss grown over all of them. The
// ground of ../highlands.js has the swell of it and its colours from far off; along the track, where it is seen from close by, the
// skin itself is laid over that: it bulges over every block, goes down between them, and lets the black rock show in the gaps.
import * as THREE from 'three';
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { WETNESS, detailMap } from '../detail.js';

/** How far apart the points of the skin are, from close by. */
const STEP = 0.72;

const MOSS = new THREE.Color('#7f8d3c');
const LUSH = new THREE.Color('#9ba748');
const DEEP = new THREE.Color('#4c5a2b');
const LAVA = new THREE.Color('#1c1a1d');
const GREY = new THREE.Color('#8f9478');

/**
 * What the skin is drawn with, one for every visit: a pile as deep as a fist, light on its tips and dark down between them, that ends
 * in tufts where the skin does. `thin` is how whole it is at a corner: 1 where it is, and a half where it is level with the ground.
 */
export const mossMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'moss' });
mossMaterial.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, { mossPile: detailMap(), mossWet: WETNESS });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float thin;\nvarying float vThin;\nvarying vec3 vMoss;')
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvThin = thin;\nvMoss = ( modelMatrix * vec4( position, 1.0 ) ).xyz;',
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform sampler2D mossPile;
      uniform float mossWet;
      varying float vThin;
      varying vec3 vMoss;
      vec3 mossTurn = vec3( 0.0 );`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float away = distance( vMoss, cameraPosition );
        float near = 1.0 - smoothstep( 10.0, 38.0, away );
        // Laid over the skin aslant, so that it isn't drawn out down its steep sides.
        vec2 p = vMoss.xz + vMoss.y * vec2( 0.6, 0.4 );
        float clump = texture2D( mossPile, p / 6.1 ).a - 0.5;
        float tuft = texture2D( mossPile, p / 1.7 ).a - 0.5;
        // Half is level with the ground: nothing is left from there on down, where it would end along a straight line.
        float whole = vThin * 2.0 - 1.0;
        if ( whole + ( clump * 0.9 + tuft * 0.5 * near ) * smoothstep( 0.0, 0.3, whole ) < 0.3 ) discard;
        diffuseColor.rgb *= 1.0 + clump * 0.5 + tuft * 0.55 * near;
        diffuseColor.rgb *= 1.0 - 0.3 * mossWet;
        vec2 slope = vec2(
          texture2D( mossPile, ( p + vec2( 0.05, 0.0 ) ) / 1.7 ).a,
          texture2D( mossPile, ( p + vec2( 0.0, 0.05 ) ) / 1.7 ).a
        ) - 0.5 - tuft;
        mossTurn = vec3( - slope.x, 0.0, - slope.y ) * 0.9 * near;
      }`,
    )
    .replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal = normalize( normal + ( viewMatrix * vec4( mossTurn, 0.0 ) ).xyz );',
    );
};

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
  return { up: 0.14 + round * lerp(0.42, 1.15, own), block: Math.min(big * 1.5, 0.35 + small, 1) };
}

/**
 * The skin over one square piece of the field, from (x0, z0), `size` metres across, or null where there is none. `ground(x, z)` is what it
 * lies on, `thick(x, z)` how much of it there is, from 0 where it ends to 1, and `blocks` as above. `step` is how far apart its points are.
 */
export function* skinGeometry({ x0, z0, size, ground, thick, blocks, step: about = STEP }) {
  const count = Math.round(size / about);
  const step = size / count;
  const wide = count + 3;
  /** How much there is at every point, and at one more all round; then how high the skin lies there, what of a block it is on, and how whole it is. */
  const much = new Float32Array(wide * wide);
  const high = new Float32Array(wide * wide);
  const on = new Float32Array(wide * wide);
  const left = new Float32Array(wide * wide);
  const at = k => [x0 + ((k % wide) - 1) * step, z0 + (Math.floor(k / wide) - 1) * step];
  let some = false;
  for (let k = 0; k < much.length; k++) {
    much[k] = thick(...at(k));
    some ||= much[k] > 0;
    if (k % 400 === 399) yield 'moss';
  }
  if (!some) return null;
  const around = [0, 1, -1, wide, -wide, wide + 1, wide - 1, 1 - wide, -1 - wide];
  /** It ends under the ground: the points just past its edge belong to it as well. */
  const belongs = k => around.some(by => much[k + by] > 0);
  for (let k = 0; k < much.length; k++) {
    const [x, z] = at(k);
    const { up, block } = skinAt(x, z, blocks);
    const edge = smoothstep(much[k], 0, 0.55);
    const over = up * edge - 0.25 * (1 - edge);
    high[k] = ground(x, z) + over;
    // It frays before it goes down into the ground, which would cut it off along a straight line. By its height, below the ground too,
    // so that it is known between two points as well where it goes under.
    left[k] = Math.max(clamp(0.5 + over / 0.5, 0, 1), smoothstep(much[k], 0.5, 0.8));
    on[k] = block;
    if (k % 120 === 119) yield 'moss';
  }
  yield 'moss';
  const own = new Int32Array((count + 1) ** 2).fill(-1);
  const [positions, normals, colors, thin, index] = [[], [], [], [], []];
  const color = new THREE.Color();
  const normal = new THREE.Vector3();
  for (let j = 0; j <= count; j++) {
    for (let i = 0; i <= count; i++) {
      const k = (j + 1) * wide + i + 1;
      if (!belongs(k)) continue;
      const [x, z] = at(k);
      const block = on[k];
      own[j * (count + 1) + i] = thin.length;
      positions.push(x - x0, high[k], z - z0);
      normal.set(high[k - 1] - high[k + 1], 2 * step, high[k - wide] - high[k + wide]).normalize();
      normals.push(normal.x * 127, normal.y * 127, normal.z * 127);
      const patch = fractalNoise(x / 13 + 4.1, z / 13 + 7.7, 2, 7889);
      color
        .copy(MOSS)
        .lerp(LUSH, smoothstep(patch, 0.4, 0.62) * 0.85)
        .lerp(GREY, smoothstep(valueNoise(x / 3.1, z / 3.1, 7891), 0.62, 0.92) * 0.45)
        .lerp(DEEP, (1 - smoothstep(block, 0.3, 0.85)) * 0.75)
        .lerp(LAVA, 1 - smoothstep(block, 0.1, 0.34));
      colors.push(color.r * 255, color.g * 255, color.b * 255);
      thin.push(left[k] * 255);
    }
    if (j % 4 === 3) yield 'moss';
  }
  for (let j = 0; j < count; j++) {
    for (let i = 0; i < count; i++) {
      const a = own[j * (count + 1) + i];
      const b = own[j * (count + 1) + i + 1];
      const c = own[(j + 1) * (count + 1) + i];
      const d = own[(j + 1) * (count + 1) + i + 1];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if ((i + j) % 2) index.push(a, c, b, b, c, d);
      else index.push(a, c, d, a, d, b);
    }
  }
  yield 'moss';
  if (!index.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(normals), 3, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(colors), 3, true));
  geometry.setAttribute('thin', new THREE.BufferAttribute(new Uint8Array(thin), 1, true));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1));
  return geometry;
}
