// The savanna's water, all in one mesh: the pool the animals come down to, the river's brown pools and the hand's
// breadth that is left on the pan. It thins out to nothing at its edge, where the wet sand shows through it, so that no
// hard line is drawn where the flat water meets the ground.
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';
import { WATER_MIRROR, reflectSky } from '../reflection.js';
import { SAVANNA } from '../savanna.js';
import { terrainHeight } from '../terrain.js';

/** The side of the squares it is laid in, in metres. */
const CELL = 4;

const SHALLOW = new THREE.Color('#a5895c');
const DEEP = new THREE.Color('#8b7049');
/** The rock pool's middle, that lies in the shade of the stone over it. */
const SHADED = new THREE.Color('#5a4a31');

/** Coloured by its corners, and as thin as the fourth part of their colour says. Made once, for every visit. */
const material = reflectSky(
  new THREE.MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    emissive: '#1d4c50',
    emissiveIntensity: 0.2,
    name: 'savanna water',
  }),
  WATER_MIRROR,
);

/** A small pool about the origin, `rx` by `rz` metres, deep in its middle and thinning out to nothing at its edge. */
export function poolMesh(rx, rz) {
  const sides = 24;
  const [positions, colors, index] = [[], [], []];
  const color = new THREE.Color();
  // Rings going out: how far, and how much of the ground is hidden there.
  const rings = [0.03, 0.55, 0.85, 1.02];
  rings.forEach((out, k) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const wave = 1 + 0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 5);
      positions.push(Math.cos(a) * rx * out * wave, 0, Math.sin(a) * rz * out * wave);
      color.copy(SHADED).lerp(SHALLOW, [0, 0.12, 0.5, 1][k]);
      colors.push(color.r, color.g, color.b, [0.97, 0.94, 0.72, 0][k]);
      const j = (i + 1) % sides;
      if (k)
        index.push(
          (k - 1) * sides + i,
          k * sides + j,
          k * sides + i,
          (k - 1) * sides + i,
          (k - 1) * sides + j,
          k * sides + j,
        );
      else if (i > 1) index.push(0, i, i - 1);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      positions.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = -1;
  return mesh;
}

/** Lays the water of the whole land. */
export function* waterSlices(group) {
  const { box } = SAVANNA;
  const across = Math.floor((box.x1 - box.x0) / CELL) + 1;
  const positions = [];
  const colors = [];
  const index = [];
  const color = new THREE.Color();
  // The corners of the row before and of this one: which point each is, or -1 where there is none, and how deep.
  let before = null;
  for (let z = box.z0; z <= box.z1; z += CELL) {
    const row = { at: new Int32Array(across).fill(-1), deep: new Float32Array(across) };
    for (let i = 0; i < across; i++) {
      const x = box.x0 + i * CELL;
      const y = SAVANNA.water(x, z);
      if (y === -Infinity || !SAVANNA.has(x, z)) continue;
      const deep = y - terrainHeight(x, z);
      if (deep < -1.6) continue;
      row.at[i] = positions.length / 3;
      row.deep[i] = deep;
      positions.push(x, y, z);
      color.copy(SHALLOW).lerp(DEEP, smoothstep(deep, 0.05, 0.5));
      colors.push(color.r, color.g, color.b, 0.97 * smoothstep(deep, -0.03, 0.15));
    }
    if (before) {
      for (let i = 0; i + 1 < across; i++) {
        const [a, b, c, d] = [before.at[i], row.at[i], row.at[i + 1], before.at[i + 1]];
        if (Math.min(a, b, c, d) < 0) continue;
        // Only where some of it is wet.
        if (Math.max(before.deep[i], row.deep[i], row.deep[i + 1], before.deep[i + 1]) <= 0) continue;
        index.push(a, b, c, a, c, d);
      }
    }
    before = row;
    yield 'water';
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      positions.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setIndex(index);
  const sheet = new THREE.Mesh(geometry, material);
  sheet.receiveShadow = true;
  // Before the other things that are seen through, which float or fly over it.
  sheet.renderOrder = -1;
  group.add(sheet);
  return {};
}
