// The savanna's grass: oat grass as high as a car's bonnet that has gone gold, in clumps that lean with the wind, with
// the nodding heads of seed that catch the low sun; and the short green that comes up after a fire. A clump is flat
// blades with a face on both sides, lit as the ground it stands on is (see longgrass.js), so that a plain of it is one
// colour however each blade is turned.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';

const GOLD = { foot: '#8d7440', middle: '#c9a95c', tip: '#ecd592', seed: '#b98f52' };
const GREEN = { foot: '#55672f', middle: '#7f9a45', tip: '#aebf62', seed: '#aebf62' };
const REED = { foot: '#6b6c39', middle: '#8b9a4c', tip: '#c2bb74', seed: '#7d5a36' };

/** What a clump is made of, by its name: how many blades and stalks, how high (m), how far they lean, how wide it is. */
export const GRASSES = {
  tall: { blades: 7, stalks: 2, high: 0.95, lean: 0.42, spread: 0.24, colors: GOLD },
  short: { blades: 8, stalks: 1, high: 0.42, lean: 0.55, spread: 0.2, colors: GOLD },
  reeds: { blades: 8, stalks: 3, high: 1.75, lean: 0.16, spread: 0.3, colors: REED },
  fresh: { blades: 8, stalks: 0, high: 0.3, lean: 0.5, spread: 0.2, colors: GREEN },
};

/**
 * A clump of the kind `name`. `level` turns its light towards that of level ground, wholly at 1. `far` has a third of the
 * blades, each three times as wide, with no bend in it.
 */
export function savannaGrassGeometry(name = 'tall', { seed = 1, level = 0.8, far = false } = {}) {
  const { blades, stalks, high, lean, spread, colors } = GRASSES[name];
  const random = createRandom(seed * 59 + 5);
  const [foot, middle, tip, head] = ['foot', 'middle', 'tip', 'seed'].map(key => new THREE.Color(colors[key]));
  const position = [];
  const color = [];
  const quad = (a, b, c, d, low, up) => {
    // Both faces of a strip from the edge a-b up to the edge c-d.
    for (const [p, q, r, tones] of [
      [a, b, d, [low, low, up]],
      [a, d, c, [low, up, up]],
    ]) {
      position.push(...p, ...q, ...r, ...p, ...r, ...q);
      for (const k of [0, 1, 2, 0, 2, 1]) color.push(tones[k].r, tones[k].g, tones[k].b);
    }
  };
  const triangle = (a, b, c, low, up) => {
    position.push(...a, ...b, ...c, ...a, ...c, ...b);
    for (const tone of [low, low, up, low, up, low]) color.push(tone.r, tone.g, tone.b);
  };
  const wide = far ? 0.075 : 0.026;
  const count = far ? Math.max(3, Math.round(blades / 3)) : blades;
  for (let k = 0; k < count; k++) {
    const turn = (k / count) * Math.PI * 2 + random();
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const from = spread * Math.sqrt(random()) * 0.6;
    const tall = high * (0.62 + random() * 0.4);
    const out = lean * tall * (0.6 + random() * 0.7);
    // Out along (c, s), `across` beside it.
    const place = (along, across, y) => [c * (from + along) - s * across, y, s * (from + along) + c * across];
    if (far) {
      triangle(place(0, -wide, -0.05), place(0, wide, -0.05), place(out, 0, tall), foot, tip);
      continue;
    }
    const knee = [place(out * 0.32, -wide * 0.8, tall * 0.6), place(out * 0.32, wide * 0.8, tall * 0.6)];
    quad(place(0, -wide, -0.05), place(0, wide, -0.05), knee[0], knee[1], foot, middle);
    triangle(knee[0], knee[1], place(out, 0, tall), middle, tip);
  }
  for (let k = 0; k < (far ? Math.min(1, stalks) : stalks); k++) {
    const turn = random() * Math.PI * 2;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const tall = high * (1.05 + random() * 0.35);
    const out = lean * tall * 0.4;
    // As wide at its top as at its foot: run to a point it would be lost from a few metres off, and its head hang in the air.
    const thin = far ? 0.03 : 0.0095;
    const place = (along, across, y) => [c * along - s * across, y, s * along + c * across];
    if (far) {
      triangle(place(0, -thin, -0.05), place(0, thin, -0.05), place(out, 0, tall), foot, middle);
      continue;
    }
    quad(place(0, -thin, -0.05), place(0, thin, -0.05), place(out, -thin, tall), place(out, thin, tall), foot, middle);
    // Its head hangs over from the top of the stalk.
    const from = [out * 0.93, tall * 0.965];
    quad(
      place(from[0], -thin, from[1]),
      place(from[0], thin, from[1]),
      place(from[0] + 0.05, -0.02, from[1] + 0.02),
      place(from[0] + 0.05, 0.02, from[1] + 0.02),
      head,
      head,
    );
    triangle(
      place(from[0] + 0.05, -0.02, from[1] + 0.02),
      place(from[0] + 0.05, 0.02, from[1] + 0.02),
      place(from[0] + 0.16, 0, from[1] - 0.07),
      head,
      tip,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  const { normal } = geometry.attributes;
  const n = new THREE.Vector3();
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(normal, i).multiplyScalar(1 - level);
    n.y += level;
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  geometry.computeBoundingSphere();
  return geometry;
}
