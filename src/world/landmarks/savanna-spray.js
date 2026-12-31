// Water and red dust thrown up: over an elephant's back, by a bathing bird, from under a dancing crane's feet.
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';
import { flatMaterial } from '../build.js';
import { terrainHeight } from '../terrain.js';

/** How many drops and puffs there can be in the air at once. */
const MOST = 110;
const LOOKS = {
  // How long one lasts, how big it is at first and at last, how fast it goes up and back, and how much of its fall it feels.
  water: { color: new THREE.Color('#dfeaea'), lasts: 1.1, from: 0.05, to: 0.085, up: 2.6, out: 2.3, falls: 8 },
  dust: { color: new THREE.Color('#cbab8b'), lasts: 2.6, from: 0.22, to: 0.95, up: 1.1, out: 1.4, falls: 0.9 },
};
/** Drops are solid and small. A puff of dust is seen through, most at its edge, so that some together are one soft cloud. */
const drop = flatMaterial('#ffffff');
const haze = new THREE.MeshLambertMaterial({
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
  name: 'savanna dust',
});
haze.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `#include <opaque_fragment>
    float thick = abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) );
    gl_FragColor.a *= thick * thick;`,
  );
};
haze.customProgramCacheKey = () => 'savanna-dust';
const matrix = new THREE.Matrix4();
const WHITE = new THREE.Color(1, 1, 1);

/** Has the first `count` of `mesh` drawn. */
function show(mesh, count) {
  mesh.count = count;
  mesh.visible = count > 0;
  if (count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
}

/** A spray round (x, z), which nothing of it goes further from than `reach`: `let(what, x, y, z, dx, dz, size)` lets one go. */
export function createSpray(group, { x, z, reach }) {
  const [water, dust] = [
    [new THREE.IcosahedronGeometry(1, 0), drop, 'spray'],
    [new THREE.SphereGeometry(1, 10, 7), haze, 'dust'],
  ].map(([shape, material, name]) => {
    const mesh = new THREE.InstancedMesh(shape, material, MOST);
    mesh.setColorAt(0, WHITE);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, terrainHeight(x, z), z), reach);
    mesh.count = 0;
    mesh.visible = false;
    mesh.name = name;
    group.add(mesh);
    return mesh;
  });
  const drops = Array.from({ length: MOST }, () => ({
    look: LOOKS.water,
    age: 99,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  }));
  let next = 0;
  let seed = 1;
  /** A rough and ready random number from -1 to 1, that makes nothing. */
  const any = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  return {
    let(what, px, py, pz, dx, dz, size = 1) {
      const one = drops[next];
      next = (next + 1) % MOST;
      const look = LOOKS[what];
      one.look = look;
      one.age = 0;
      one.size = (0.7 + Math.abs(any()) * 0.7) * (0.6 + size * 0.4);
      one.x = px + any() * 0.12;
      one.y = py + any() * 0.12;
      one.z = pz + any() * 0.12;
      one.vx = dx * look.out * (0.7 + any() * 0.5) + any() * 0.7;
      one.vz = dz * look.out * (0.7 + any() * 0.5) + any() * 0.7;
      one.vy = look.up * (0.7 + any() * 0.35);
    },
    update(dt) {
      let [wet, dry] = [0, 0];
      for (let i = 0; i < MOST; i++) {
        const one = drops[i];
        const { look } = one;
        if (one.age >= look.lasts) continue;
        one.age += dt;
        one.vy -= look.falls * dt;
        one.x += one.vx * dt;
        one.y += one.vy * dt;
        one.z += one.vz * dt;
        // Dust hangs in the air: it is soon as slow as the air is.
        if (look === LOOKS.dust) {
          const slows = Math.exp(-1.3 * dt);
          one.vx *= slows;
          one.vz *= slows;
          one.vy *= slows;
        }
        const t = Math.min(1, one.age / look.lasts);
        const size = one.size * (look.from + (look.to - look.from) * t) * (1 - smoothstep(t, 0.6, 1));
        const mesh = look === LOOKS.dust ? dust : water;
        const slot = look === LOOKS.dust ? dry++ : wet++;
        matrix.makeScale(size, size, size).setPosition(one.x, one.y, one.z);
        matrix.toArray(mesh.instanceMatrix.array, slot * 16);
        look.color.toArray(mesh.instanceColor.array, slot * 3);
      }
      show(water, wet);
      show(dust, dry);
    },
  };
}
