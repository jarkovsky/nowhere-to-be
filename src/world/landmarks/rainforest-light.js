// The light and the air in the rainforest: shafts of sun down through the gaps in the crowns along the
// ways, and mist lying in the river's valley and in the muddy hollow, thicker at dusk and in the rain.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { haze } from '../sight.js';
import { terrainHeight } from '../terrain.js';
import { softDisc } from './rainforest-falls.js';

/** Which way the sun stands over the world, and how far a shaft leans towards it for every metre up. */
const SUN = { x: -0.542, z: -0.84 };
const LEAN = 0.52;

export function* airSlices(kit) {
  yield* kit.stand('shafts', group => shafts(group, kit.land));
  yield* kit.stand('mist', group => mist(group, kit.land));
}

function shafts(group, land) {
  const random = createRandom(8501);
  const [, loop, middle, , muddy] = land.ways;
  const positions = [];
  const colors = [];
  const corner = (x, y, z, alpha) => {
    positions.push(x, y, z);
    colors.push(1, 1, 1, alpha);
  };
  const shaft = (x, z, wide, tall, strength) => {
    const base = terrainHeight(x, z) - 0.3;
    // Two sheets across each other, each bright down its middle and gone at its edges.
    for (const turn of [0.35, 1.9]) {
      const [cx, cz] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
      const rows = [
        [0, 0.55],
        [0.25, 1],
        [0.7, 0.6],
        [1, 0],
      ].map(([t, alpha]) => [
        x + SUN.x * LEAN * tall * t,
        base + tall * t,
        z + SUN.z * LEAN * tall * t,
        alpha * strength,
        lerp(1.25, 0.7, t),
      ]);
      for (let k = 0; k + 1 < rows.length; k++) {
        const [low, high] = [rows[k], rows[k + 1]];
        for (const side of [-1, 1]) {
          const edge = ([px, py, pz, , w]) => [px + cx * w * side, py, pz + cz * w * side, 0];
          corner(...low.slice(0, 4));
          corner(...edge(low));
          corner(...high.slice(0, 4));
          corner(...high.slice(0, 4));
          corner(...edge(low));
          corner(...edge(high));
        }
      }
    }
  };
  for (const [way, every] of [
    [loop, 58],
    [middle, 62],
    [muddy, 48],
  ]) {
    for (let s = 24; s < way.path.length - 20; s += every * (0.7 + random() * 0.6)) {
      const p = way.path.offset(s, (random() < 0.5 ? -1 : 1) * (3 + random() * 6));
      if (Math.hypot(p.x - land.falls.pool.x, p.z - land.falls.pool.z) < 40) continue;
      const lean = 0.7 + random() * 0.6;
      shaft(p.x, p.z, 1.1 + random() * 1.1, 15 + random() * 5, lean);
      if (random() < 0.6) shaft(p.x + 2.6 + random(), p.z - 1.5 - random() * 2, 0.6 + random() * 0.5, 14, lean * 0.8);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const material = new THREE.MeshBasicMaterial({
    color: '#ffe6a8',
    vertexColors: true,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 3;
  group.add(mesh);
  return {
    update(dt, night) {
      const clear = 1 - smoothstep(haze.density, 0.0031, 0.0042);
      material.opacity = 0.2 * clear * (1 - smoothstep(night, 0.02, 0.3));
      mesh.visible = material.opacity > 0.004;
    },
  };
}

function mist(group, land) {
  const random = createRandom(8513);
  const { river, riverLevel, bog, falls } = land;
  const spots = [];
  for (let s = 34; s < river.length - 190; s += 27) {
    const p = river.offset(s, (random() - 0.5) * 12);
    spots.push({ x: p.x, z: p.z, y: riverLevel + 1.2 + random(), wide: 13 + random() * 7, tall: 3 + random() * 1.8 });
  }
  for (const [dx, dz] of [
    [-14, 6],
    [12, -9],
    [15, 12],
  ])
    spots.push({ x: bog.x + dx, z: bog.z + dz, y: terrainHeight(bog.x + dx, bog.z + dz) + 1.2, wide: 12, tall: 2.8 });
  spots.push({ ...falls.at(4, -26), y: riverLevel + 1.6, wide: 16, tall: 4 });
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(softDisc(12, 0.95), material, spots.length);
  mesh.renderOrder = 2;
  const dummy = new THREE.Object3D();
  const set = eye => {
    spots.forEach(({ x, y, z, wide, tall }, i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, Math.atan2(eye.x - x, eye.z - z), 0);
      // Thin where one stands in it.
      const near = smoothstep(Math.hypot(eye.x - x, eye.z - z), 12, 34) + 0.001;
      dummy.scale.set(wide * near, tall * near, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  set({ x: land.x, z: land.z });
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius += 25;
  group.add(mesh);
  const day = new THREE.Color('#e9eee2');
  const dark = new THREE.Color('#47566c');
  return {
    update(dt, night) {
      const damp = smoothstep(haze.density, 0.0031, 0.0055);
      material.color.lerpColors(day, dark, smoothstep(night, 0, 0.8));
      material.opacity = lerp(0.2, 0.36, Math.max(damp, smoothstep(night, 0.05, 0.5) * 0.7));
      set(haze.eye);
    },
  };
}
