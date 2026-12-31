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
  dust: { color: new THREE.Color('#c08058'), lasts: 1.9, from: 0.12, to: 0.55, up: 1.5, out: 1.5, falls: 1.6 },
};
const material = flatMaterial('#ffffff');
const matrix = new THREE.Matrix4();

/** A spray round (x, z), which nothing of it goes further from than `reach`: `let(what, x, y, z, dx, dz, size)` lets one go. */
export function createSpray(group, { x, z, reach }) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), material, MOST);
  mesh.setColorAt(0, LOOKS.water.color);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, terrainHeight(x, z), z), reach);
  mesh.count = MOST;
  mesh.visible = false;
  mesh.name = 'spray';
  group.add(mesh);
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
    mesh,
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
      let some = false;
      for (let i = 0; i < MOST; i++) {
        const one = drops[i];
        const { look } = one;
        one.age += dt;
        let size = 0;
        if (one.age < look.lasts) {
          some = true;
          one.vy -= look.falls * dt;
          one.x += one.vx * dt;
          one.y += one.vy * dt;
          one.z += one.vz * dt;
          const t = one.age / look.lasts;
          size = one.size * (look.from + (look.to - look.from) * t) * (1 - smoothstep(t, 0.72, 1));
        }
        matrix.makeScale(size, size, size).setPosition(one.x, one.y, one.z);
        matrix.toArray(mesh.instanceMatrix.array, i * 16);
        look.color.toArray(mesh.instanceColor.array, i * 3);
      }
      mesh.visible = some;
      if (some) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
  };
}
