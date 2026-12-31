// What several of the highlands' places share: a soft round puff for mist and steam, and the northern lights as they are just now.
import * as THREE from 'three';

/**
 * How far the northern lights are up, 0 to 1, how far on they are, seconds, how far their sky is turned, and for a
 * shader their colours at the foot and at the top, and how strong they are along a curtain, with quiet stretches between: the water
 * mirrors them.
 */
export const LIGHTS = {
  amount: { value: 0 },
  time: { value: 0 },
  turn: 2.6,
  green: '0.2, 0.74, 0.3',
  violet: '0.5, 0.27, 0.78',
  strength: (u, time) => `(0.3 + 0.7 * smoothstep(-0.55, 0.65, sin(${u} * 10.0 + seed * 4.0 + ${time} * 0.03)))`,
};

/** A disc that fades out to its edge, 1 m from its middle, with `sides` sides, facing +z. */
export function softDisc(sides) {
  const [positions, colors, index] = [[0, 0, 0], [1, 1, 1, 1], []];
  for (const [r, alpha] of [
    [0.5, 0.42],
    [1, 0],
  ])
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      positions.push(Math.cos(a) * r, Math.sin(a) * r, 0);
      colors.push(1, 1, 1, alpha);
    }
  for (let k = 0; k < sides; k++) {
    const [a, b] = [1 + k, 1 + ((k + 1) % sides)];
    index.push(0, a, b, a, a + sides, b, b, a + sides, b + sides);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}
