// Hens and a rooster pecking about each farmyard. They wander, stop to peck, and
// scatter with a flap when a car drives into the yard. They are drawn from the models made in
// Blender (see animals.js), each yard's hens as one flock and its rooster as another; if a
// model can't be had, the birds built here are drawn, one instanced mesh for the hens and one
// for the rooster.
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { YARDS } from './layout.js';
import { terrainHeight } from './terrain.js';
import { ANIMAL_BEVEL, PartsBuilder, localFrame, vertexColorMaterial } from './build.js';
import { animalKit, createFlock, giveWay } from './animals.js';

const SCARE = 9;
const BEAK = '#e0a942';
const COMB = '#c8302a';

/** A chicken facing +X. `feathers` colours the body; the rooster has a tall tail and a bigger comb. */
export function chickenGeometry(feathers, rooster) {
  const s = rooster ? 1.2 : 1;
  const parts = new PartsBuilder({ bevel: ANIMAL_BEVEL })
    .add(new THREE.IcosahedronGeometry(0.28 * s, 0), feathers, { y: 0.42 * s, sx: 1.25, sy: 0.95, sz: 0.85 })
    .box(0.16 * s, 0.2 * s, 0.16 * s, feathers, { x: 0.25 * s, y: 0.66 * s }) // neck and head
    .box(0.08, 0.06, 0.06, BEAK, { x: 0.36 * s, y: 0.68 * s })
    .box(0.05, 0.08, 0.04, COMB, { x: 0.33 * s, y: 0.6 * s }) // wattle
    .box(0.14 * s, (rooster ? 0.13 : 0.07) * s, 0.04, COMB, { x: 0.25 * s, y: 0.8 * s });
  if (rooster) {
    parts.box(0.12, 0.42, 0.22, '#2f5546', { x: -0.36, y: 0.72, rz: -0.5 }); // tail feathers
    parts.box(0.1, 0.32, 0.18, '#3e3a6b', { x: -0.42, y: 0.66, rz: -0.9 });
  } else {
    parts.box(0.1, 0.22, 0.2, feathers, { x: -0.3, y: 0.56, rz: -0.5 });
  }
  for (const z of [-0.08, 0.08]) parts.box(0.04, 0.22 * s, 0.04, BEAK, { y: 0.11 * s, z });
  return parts.geometry();
}

/**
 * The birds of `yards` (the farmyards' by default), each yard's flock with its own meshes. Another
 * flock can be made of other birds: `hen` is their geometry, facing +X, and `rooster` the one that
 * leads each yard's, or null for none; `seed` varies where they start. `models` names the models
 * the birds are drawn from where they can be had, { hen, rooster }, and `scale` how much larger
 * than its model a bird is: other birds have none unless they say so.
 */
export function createChickens(
  scene,
  {
    yards = YARDS,
    hen: henGeometry,
    rooster: roosterGeometry,
    seed = 2718,
    models = henGeometry ? {} : { hen: 'hen', rooster: 'rooster' },
    scale = 1,
  } = {},
) {
  const random = createRandom(seed);
  const tint = new THREE.Color();
  const kits = {
    hen: models.hen ? animalKit(models.hen) : null,
    rooster: models.rooster && roosterGeometry !== null ? animalKit(models.rooster) : null,
  };
  if (!kits.hen) henGeometry ??= chickenGeometry('#ffffff', false);
  if (!kits.rooster && roosterGeometry !== null) roosterGeometry ??= chickenGeometry('#b5653a', true);
  const leader = Boolean(kits.rooster || roosterGeometry);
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
    const henMesh = kits.hen ? null : new THREE.InstancedMesh(henGeometry, vertexColorMaterial, yard.hens);
    const roosterMesh =
      !kits.rooster && roosterGeometry ? new THREE.InstancedMesh(roosterGeometry, vertexColorMaterial, 1) : null;
    // Some hens are white and some are brown, taking turns across all the yards.
    for (let i = 0; i < yard.hens; i++) {
      henMesh?.setColorAt(i, henCount % 3 ? tint.set('#f4efe4') : tint.set('#d79a62'));
      henCount++;
    }
    for (const mesh of [henMesh, roosterMesh].filter(Boolean)) {
      mesh.castShadow = true;
      scene.add(mesh);
    }
    flocks.push({
      birds,
      henMesh,
      roosterMesh,
      hens: kits.hen && createFlock(scene, kits.hen, yard.hens, { seed: seed + flocks.length * 2 }),
      roosters: kits.rooster && createFlock(scene, kits.rooster, 1, { seed: seed + flocks.length * 2 + 1 }),
    });
  }
  const birds = flocks.flatMap(flock => flock.birds);
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  let time = 0;

  /** Moves one yard's birds and puts them in its meshes. */
  function updateFlock({ birds, henMesh, roosterMesh, hens, roosters }, dt, player) {
    const place = { hen: 0, rooster: 0 };
    hens?.begin(player);
    roosters?.begin(player);
    for (const [i, bird] of birds.entries()) {
      if (kits.hen) for (let j = i + 1; j < birds.length; j++) giveWay(kits.hen, bird, birds[j], dt);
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
      if (bird.rooster) roosterMesh.setMatrixAt(place.rooster++, dummy.matrix);
      else henMesh.setMatrixAt(place.hen++, dummy.matrix);
    }
    hens?.end();
    roosters?.end();
    for (const mesh of [henMesh, roosterMesh].filter(Boolean)) {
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
        if (flock.henMesh) flock.henMesh.visible = near;
        if (flock.roosterMesh) flock.roosterMesh.visible = near;
        if (near) updateFlock(flock, dt, player);
        else {
          flock.hens?.hide();
          flock.roosters?.hide();
        }
      }
    },
  };
}
