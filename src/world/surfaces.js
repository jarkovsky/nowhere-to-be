// Puddles and creek splashes, crunchy leaves, mud, and tyre tracks in the snow and the sand.
import * as THREE from 'three';
import { createRandom, valueNoise } from '../core/math.js';
import { ROAD, ROAD_HALF_WIDTH, SURFACES, TRACKS, surfaceAt } from './layout.js';
import { PartsBuilder } from './build.js';
import { groundMaterial } from './detail.js';
import { createPuddles } from './puddles.js';
import { stallKindAt } from './stall.js';
import { onDeck, snowCover, terrainHeight, waterDepth } from './terrain.js';

const TRACK_CAPACITY = 6000;

/** True inside one of `puddles` ({ x, z, r, angle }: ellipses half as long again as they are wide). */
function inPuddle(puddles, x, z) {
  return puddles.some(({ x: px, z: pz, r, angle }) => {
    const [dx, dz] = [x - px, z - pz];
    const along = dx * Math.cos(angle) - dz * Math.sin(angle);
    const across = -dx * Math.sin(angle) - dz * Math.cos(angle);
    return (along / (1.5 * r)) ** 2 + (across / r) ** 2 < 1;
  });
}

/**
 * Which effect the tyres make at a point. Puddles only count where there is water in them;
 * `cropAt` says where wheat or long meadow grass stands.
 */
function effectAt(x, z, puddles, cropAt) {
  if (onDeck(x, z)) return 'grass'; // planks: no splashes, no tracks
  if (waterDepth(x, z) > 0.12) return 'water';
  if (cropAt(x, z)) return 'crop';
  if (snowCover(x, z) > 0.5) return 'snow';
  if (stallKindAt(x, z) === 'bog') return 'mud';
  const patch = surfaceAt(x, z);
  if (patch === 'puddle') return inPuddle(puddles, x, z) ? 'puddle' : 'grass';
  return patch;
}

const UP = new THREE.Vector3(0, 1, 0);
const slope = new THREE.Vector3();
const tilt = new THREE.Quaternion();
const lay = new THREE.Quaternion();
const flat = new THREE.Euler();

/** Lays a flat mark on the ground at (x, z), turned to `heading` and tilted to match the slope. */
function layOnGround(dummy, x, z, heading) {
  const h = terrainHeight(x, z);
  slope.set(h - terrainHeight(x + 0.5, z), 0.5, h - terrainHeight(x, z + 0.5)).normalize();
  tilt.setFromUnitVectors(UP, slope);
  lay.setFromEuler(flat.set(-Math.PI / 2, 0, heading));
  dummy.position.set(x, h + 0.06, z);
  dummy.quaternion.copy(tilt).multiply(lay);
}

/**
 * A patch of mud laid over the ground: a disc with a ragged edge, following the ground's
 * shape, with darker wet hollows here and there.
 */
function mudGeometry(patch, seed) {
  const RINGS = 5;
  const SIDES = 20;
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const point = (ring, side) => {
    const a = (side / SIDES) * Math.PI * 2;
    const edge = 0.75 + valueNoise(Math.cos(a) * 2 + seed, Math.sin(a) * 2, 23) * 0.35;
    const f = (ring / RINGS) * edge;
    const x = patch.x + Math.cos(a) * patch.rx * f;
    const z = patch.z + Math.sin(a) * patch.rz * f;
    const wet = valueNoise(x / 1.8, z / 1.8, 31 + seed);
    color.set('#5b4b3a').lerp(new THREE.Color('#342a20'), Math.max(0, wet - 0.45) * 1.6);
    return { position: [x, terrainHeight(x, z) + 0.08, z], color: color.toArray() };
  };
  const rings = Array.from({ length: RINGS + 1 }, (_, ring) =>
    Array.from({ length: SIDES }, (_, side) => point(ring, side)),
  );
  for (let ring = 0; ring < RINGS; ring++) {
    for (let side = 0; side < SIDES; side++) {
      const next = (side + 1) % SIDES;
      const quad = [rings[ring][side], rings[ring + 1][side], rings[ring + 1][next], rings[ring][next]];
      for (const k of [0, 2, 1, 0, 3, 2]) {
        positions.push(...quad[k].position);
        colors.push(...quad[k].color);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createSurfaces(scene, sound, { cropAt = () => false, groundAt = () => 'grass' } = {}) {
  const random = createRandom(441);
  const dummy = new THREE.Object3D();

  // Shallow puddles on the trail.
  const puddleMaterial = new THREE.MeshLambertMaterial({
    color: '#8dbbbe',
    emissive: '#2d5a5f',
    emissiveIntensity: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const puddles = [];
  const puddleParts = new PartsBuilder();
  for (const patch of SURFACES.filter(p => p.id === 'puddle')) {
    for (let i = 0; i < 4; i++) {
      const x = patch.x + (random() - 0.5) * patch.rx * 1.2;
      const z = patch.z + (random() - 0.5) * patch.rz * 1.2;
      const r = 1.2 + random() * 1.4;
      const angle = random() * 3;
      puddleParts.add(new THREE.CircleGeometry(r, 9), '#8dbbbe', {
        x,
        y: terrainHeight(x, z) + 0.1,
        z,
        rx: -Math.PI / 2,
        rz: angle,
        sx: 1.5,
      });
      puddles.push({ x, z, r, angle });
    }
  }
  scene.add(puddleParts.mesh({ material: puddleMaterial, castShadow: false, receiveShadow: false }));

  // Fallen leaves scattered across the autumn grove, under copper-coloured trees.
  const grove = SURFACES.find(p => p.id === 'leaves');
  const leaves = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.3, 5),
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    380,
  );
  const leafColor = new THREE.Color();
  for (let i = 0; i < leaves.count; i++) {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 0.95;
    const x = grove.x + Math.cos(angle) * r * grove.rx;
    const z = grove.z + Math.sin(angle) * r * grove.rz;
    dummy.position.set(x, terrainHeight(x, z) + 0.12, z);
    dummy.rotation.set(-Math.PI / 2, 0, random() * 6);
    dummy.scale.set(1, 0.5 + random(), 1);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    leaves.setColorAt(i, leafColor.set(['#cd8c3c', '#a64d32', '#e2b85b'][i % 3]));
  }
  scene.add(leaves);
  // Copper-coloured trees ring the grove, but never stand on the trail or a track.
  const trees = new PartsBuilder();
  const obstacles = [];
  for (let i = 0, placed = 0; i < 16 && placed < 8; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.3;
    const x = grove.x + Math.cos(angle) * (grove.rx + 3);
    const z = grove.z + Math.sin(angle) * (grove.rz + 3);
    if (ROAD.nearest(x, z).distance < ROAD_HALF_WIDTH + 7) continue;
    if (TRACKS.some(track => track.path.nearest(x, z).distance < 6)) continue;
    const y = terrainHeight(x, z);
    trees.add(new THREE.CylinderGeometry(0.3, 0.5, 5, 6), '#7e6a50', { x, y: y + 2.3, z });
    trees.add(new THREE.IcosahedronGeometry(3.6 + random(), 1), ['#bb773d', '#c99a50', '#a66135'][placed % 3], {
      x,
      y: y + 6,
      z,
    });
    obstacles.push({ x, z, radius: 0.5 });
    placed++;
  }
  scene.add(trees.mesh({ receiveShadow: false }));

  // Mud across the side tracks, with the same grain as the ground around it. When the ground is wet it spreads.
  const mudMaterial = groundMaterial({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const muds = SURFACES.filter(p => p.id === 'mud').map((patch, i) => {
    const mud = new THREE.Mesh(mudGeometry(patch, i * 5), mudMaterial);
    mud.receiveShadow = true;
    scene.add(mud);
    return { mud, patch };
  });
  /** Mud spreads by up to this much of its width when the ground is soaked. */
  const MUD_SPREAD = 0.2;
  // The puddles the rain leaves along the tracks.
  const rainPuddles = createPuddles(scene);

  /** Tyre tracks pressed into the snow, and into the desert's sand, `capacity` of each at most. */
  const trackMesh = (color, capacity) => {
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.39, 0.68),
      new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: -4 }),
      capacity,
    );
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, capacity, cursor: 0 };
  };
  const trails = { snow: trackMesh('#b3c3c4', TRACK_CAPACITY), sand: trackMesh('#c9a46c', TRACK_CAPACITY / 3) };

  const particleGeometry = new THREE.IcosahedronGeometry(0.13, 0);
  const particleMaterials = {
    water: new THREE.MeshBasicMaterial({ color: '#d4f2f2' }),
    puddle: new THREE.MeshBasicMaterial({ color: '#c6eff3' }),
    leaves: new THREE.MeshLambertMaterial({ color: '#e0a449' }),
    mud: new THREE.MeshLambertMaterial({ color: '#5e4630' }),
    snow: new THREE.MeshBasicMaterial({ color: '#faffff' }),
    sand: new THREE.MeshLambertMaterial({ color: '#e6cb94' }),
    // Chaff and bits of straw knocked off the stalks.
    crop: new THREE.MeshLambertMaterial({ color: '#ead58e' }),
  };
  /** How big a particle of each kind is, if not the usual size, and how often a pair is thrown up (s). */
  const PARTICLE_SIZE = { crop: 0.5 };
  const PARTICLE_RATE = { water: 0.03, crop: 0.11 };
  // One instanced mesh for each kind, so all the particles of a kind are drawn at once.
  const PARTICLE_COUNT = 72;
  const particleMeshes = {};
  for (const [kind, material] of Object.entries(particleMaterials)) {
    const mesh = new THREE.InstancedMesh(particleGeometry, material, PARTICLE_COUNT);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    particleMeshes[kind] = mesh;
  }
  /** Each particle's kind, where it is, how far it has spun, how long it has left and how fast it is going. */
  const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
    kind: 'water',
    x: 0,
    y: 0,
    z: 0,
    rx: 0,
    life: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  }));

  let cursor = 0;
  let lastTrack = null;
  let lastParticle = 0;
  let time = 0;
  let current = 'grass';

  return {
    /** The grove's tree trunks, for collisions. */
    obstacles,
    getState: () => ({
      surface: current,
      rainPuddles: rainPuddles.getState(),
      tracks: trails.snow.mesh.count,
      sandTracks: trails.sand.mesh.count,
      particles: particles.filter(p => p.life > 0).length,
    }),
    /**
     * `spin` is how much faster than the car its wheels are turning, when they spin in the mud.
     * `quiet` keeps the tyres silent. `wetness` is how wet the ground is, from 0 to 1.
     */
    update(dt, car, running, spin = 0, quiet = false, wetness = 0) {
      rainPuddles.update(wetness);
      for (const { mud, patch } of muds) {
        const spread = 1 + MUD_SPREAD * wetness;
        mud.scale.set(spread, 1, spread);
        mud.position.set(patch.x * (1 - spread), 0, patch.z * (1 - spread));
      }
      if (!running) return;
      time += dt;
      current = effectAt(car.x, car.z, puddles, cropAt);
      // A puddle the rain has left throws up water but makes no splash sound: the sound is told the tyres
      // are on the track.
      const splash = current === 'grass' && rainPuddles.at(car.x, car.z) > 0 ? 'puddle' : current;
      sound.surface(
        current,
        quiet ? 0 : Math.abs(car.speed) + Math.abs(spin),
        current === 'grass' ? groundAt(car.x, car.z) : 'grass',
      );
      const sin = Math.sin(car.heading);
      const cos = Math.cos(car.heading);
      const spinning = Math.abs(spin) > 1;
      const moving = Math.abs(car.speed) > 0.6 || spinning;

      if (moving && splash !== 'grass') {
        const rate = spinning ? 0.03 : (PARTICLE_RATE[splash] ?? 0.045);
        if (time - lastParticle > rate) {
          lastParticle = time;
          for (const side of [-1, 1]) {
            const p = particles[cursor++ % particles.length];
            const x = car.x + cos * side * 1.15 + sin * 1.2;
            const z = car.z - sin * side * 1.15 + cos * 1.2;
            p.kind = splash;
            p.x = x;
            p.y = terrainHeight(x, z) + (splash === 'water' || splash === 'crop' ? 0.6 : 0.4);
            p.z = z;
            p.life = 0.65;
            const spread = splash === 'water' ? 3 : 2;
            // Spinning wheels fling it out behind them, high up.
            const fling = spin * (0.5 + random() * 0.4);
            p.vx = cos * side * spread + sin * fling + (random() - 0.5);
            p.vz = -sin * side * spread + cos * fling + (random() - 0.5);
            p.vy = 2 + random() * (splash === 'water' ? 3 : 2) + (spinning ? 1.5 : 0);
          }
        }
        const trail = trails[splash];
        if (trail && (!lastTrack || Math.hypot(car.x - lastTrack.x, car.z - lastTrack.z) > 0.48)) {
          for (const side of [-1, 1]) {
            const x = car.x + cos * side * 1.08;
            const z = car.z - sin * side * 1.08;
            if (effectAt(x, z, puddles, cropAt) !== splash) continue;
            layOnGround(dummy, x, z, car.heading);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            trail.mesh.setMatrixAt(trail.cursor++ % trail.capacity, dummy.matrix);
            trail.mesh.count = Math.min(trail.cursor, trail.capacity);
          }
          trail.mesh.instanceMatrix.needsUpdate = true;
          lastTrack = { x: car.x, z: car.z };
        }
      }

      for (const mesh of Object.values(particleMeshes)) mesh.count = 0;
      for (const p of particles) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.vy -= 9 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += dt * 4;
        // Drawn until it runs out or goes into the ground.
        if (p.life <= 0 || p.y <= terrainHeight(p.x, p.z) - 0.3) continue;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, 0, 0);
        dummy.scale.setScalar(PARTICLE_SIZE[p.kind] ?? 1);
        dummy.updateMatrix();
        const mesh = particleMeshes[p.kind];
        mesh.setMatrixAt(mesh.count++, dummy.matrix);
      }
      for (const mesh of Object.values(particleMeshes)) {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
