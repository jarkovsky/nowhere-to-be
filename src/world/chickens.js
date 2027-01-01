// Hens and a rooster pecking about each farmyard. They wander, stop to peck, and
// scatter with a flap when a car drives into the yard. They are drawn from the models made in
// Blender (see animals.js), each yard's hens as one flock and its rooster as another.
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { YARDS } from './layout.js';
import { terrainHeight } from './terrain.js';
import { localFrame, vertexColorMaterial } from './build.js';
import { animalKit, createFlock, giveWay } from './animals.js';

const SCARE = 9;
/**
 * The birds of `yards` (the farmyards' by default), each yard's a flock of its own. Another flock can be made of other
 * birds: `models` names the models they are drawn from, { hen, rooster }, with no rooster to lead them if it names
 * none, or `hen` is the geometry of a bird there is no model of, facing +X. `seed` varies where they start, and `scale`
 * is how much larger than its model a bird is.
 */
export function createChickens(
  scene,
  { yards = YARDS, hen: geometry = null, seed = 2718, models = { hen: 'hen', rooster: 'rooster' }, scale = 1 } = {},
) {
  const random = createRandom(seed);
  const tint = new THREE.Color();
  const kit = geometry ? null : animalKit(models.hen);
  const leader = !geometry && models.rooster ? animalKit(models.rooster) : null;
  let henCount = 0;
  /** Each yard's birds and its own meshes, so a yard out of view or far away is left out. */
  const flocks = [];
  for (const yard of yards) {
    const toWorld = localFrame(yard.x, yard.z, yard.rotation);
    const spot = () => toWorld(yard.x0 + random() * (yard.x1 - yard.x0), yard.z0 + random() * (yard.z1 - yard.z0));
    const birds = [];
    for (let i = leader ? 0 : 1; i <= yard.hens; i++) {
      const start = spot();
      birds.push({
        rooster: i === 0,
        // What its model is told of it (see animals.js): some hens are white and some brown, as below.
        drawn: {
          x: 0,
          z: 0,
          heading: 0,
          scale,
          coat: new THREE.Color(i === 0 ? '#b5653a' : (henCount + i - 1) % 3 ? '#f4efe4' : '#d79a62'),
        },
        x: start.x,
        z: start.z,
        heading: random() * 6.3,
        size: scale,
        target: spot(),
        rest: random() * 4,
        spot,
        home: toWorld((yard.x0 + yard.x1) / 2, (yard.z0 + yard.z1) / 2),
        flee: 0,
        phase: random() * 10,
      });
    }
    const mesh = kit ? null : new THREE.InstancedMesh(geometry, vertexColorMaterial, yard.hens);
    // Some hens are white and some are brown, taking turns across all the yards.
    for (let i = 0; i < yard.hens; i++) {
      mesh?.setColorAt(i, henCount % 3 ? tint.set('#f4efe4') : tint.set('#d79a62'));
      henCount++;
    }
    if (mesh) {
      mesh.castShadow = true;
      scene.add(mesh);
    }
    flocks.push({
      birds,
      mesh,
      hens: kit && createFlock(scene, kit, yard.hens, { seed: seed + flocks.length * 2 }),
      roosters: leader && createFlock(scene, leader, 1, { seed: seed + flocks.length * 2 + 1 }),
    });
  }
  const birds = flocks.flatMap(flock => flock.birds);
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  let time = 0;

  /** Moves one yard's birds and draws them where they are. */
  function updateFlock({ birds, mesh, hens, roosters }, dt, player) {
    const place = { hen: 0, rooster: 0 };
    hens?.begin(player);
    roosters?.begin(player);
    for (const [i, bird] of birds.entries()) {
      if (kit) for (let j = i + 1; j < birds.length; j++) giveWay(kit, bird, birds[j], dt);
      const dx = bird.x - player.x;
      const dz = bird.z - player.z;
      const distance = Math.hypot(dx, dz);
      if (distance < SCARE) {
        // Run away from the car, but not too far from home.
        bird.flee = 1.2;
        const away = 6 / Math.max(distance, 0.5);
        const toHome = Math.hypot(bird.home.x - bird.x, bird.home.z - bird.z) > 18 ? 0.5 : 0;
        bird.target = {
          x: bird.x + dx * away + (bird.home.x - bird.x) * toHome,
          z: bird.z + dz * away + (bird.home.z - bird.z) * toHome,
        };
      }
      bird.flee = Math.max(0, bird.flee - dt);
      let walking = false;
      const tx = bird.target.x - bird.x;
      const tz = bird.target.z - bird.z;
      const gap = Math.hypot(tx, tz);
      if (bird.rest > 0 && bird.flee === 0) {
        bird.rest -= dt;
      } else if (gap < 0.3) {
        bird.target = bird.spot();
        bird.rest = 2 + random() * 5;
      } else {
        const speed = bird.flee > 0 ? 3.4 : 0.8;
        const step = Math.min(gap, speed * dt);
        bird.x += (tx / gap) * step;
        bird.z += (tz / gap) * step;
        bird.heading = Math.atan2(-tz, tx);
        walking = true;
      }
      const running = bird.flee > 0 && walking;
      const hop = running
        ? Math.abs(Math.sin(time * 16 + bird.phase)) * 0.25
        : walking
          ? Math.abs(Math.sin(time * 9 + bird.phase)) * 0.04
          : 0;
      // Pecking: the body dips forward in quick bobs while standing still.
      const peck =
        !walking && Math.sin(time * 1.3 + bird.phase) > 0.2 ? Math.max(0, Math.sin(time * 11 + bird.phase)) * 0.7 : 0;
      const flock = bird.rooster ? roosters : hens;
      if (flock) {
        // The model walks on its own legs: it is told to dip to peck, and to run with its wings out.
        const { drawn } = bird;
        drawn.x = bird.x;
        drawn.z = bird.z;
        drawn.heading = bird.heading;
        drawn.pitch = -peck * 0.45 + (running ? 0.1 : 0);
        drawn.nod = peck * 0.9;
        drawn.lift = running ? hop * 0.6 : 0;
        drawn.wings = running ? 0.8 + Math.sin(time * 26 + bird.phase) * 0.5 : 0;
        flock.place(bird.rooster ? place.rooster++ : place.hen++, drawn, dt);
        continue;
      }
      dummy.position.set(bird.x, terrainHeight(bird.x, bird.z) + hop, bird.z);
      dummy.rotation.set(0, bird.heading, -peck + (running ? 0.25 : 0));
      dummy.updateMatrix();
      mesh.setMatrixAt(place.hen++, dummy.matrix);
    }
    hens?.end();
    roosters?.end();
    if (mesh) {
      mesh.instanceMatrix.needsUpdate = true;
      // Round where the birds are now, so the yard is left out of the drawing while it is out of view.
      mesh.computeBoundingSphere();
    }
  }

  return {
    /** A honk sends the nearby ones running. Returns true if any heard it. */
    hearHorn(x, z) {
      let heard = null;
      for (const bird of birds) {
        if (Math.hypot(bird.x - x, bird.z - z) > 30) continue;
        bird.flee = 1.5;
        bird.target = { x: bird.x + (bird.x - x) * 0.3, z: bird.z + (bird.z - z) * 0.3 };
        heard ??= bird;
      }
      return heard;
    },
    getState: () => birds.map(({ x, z, rooster }) => ({ x, z, rooster })),
    update(dt, player) {
      time += dt;
      for (const flock of flocks) {
        const near = flock.birds.some(bird => Math.hypot(player.x - bird.x, player.z - bird.z) < 200);
        if (flock.mesh) flock.mesh.visible = near;
        if (near) updateFlock(flock, dt, player);
        else {
          flock.hens?.hide();
          flock.roosters?.hide();
        }
      }
    },
  };
}
