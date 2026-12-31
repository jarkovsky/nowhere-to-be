// The island's wild places (see ISLAND in layout.js): steam rising slowly from vents on the
// cone's flanks, a bench at the lookout on the rim, humps of moss-grown lava on
// the lava field, a hot spring steaming in a ring of rocks with a wooden changing hut beside it,
// driftwood and an old boat pulled up on the black beach, a paddock for the small shaggy horses,
// puffins on the grassy ledges of the sea cliffs that pop in and out of their burrows and whirr off
// out to sea when a car stops near, fulmars gliding along the cliffs, and seals lying on flat rocks
// on the skerry, lifting their heads now and then. The sheep and the horses themselves are herds
// (see herds.js).
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, smoothstep } from '../../core/math.js';
import { ISLAND, SEA, TRACKS, onIsland } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { createFences } from '../fences.js';
import { puffGeometry, smokeMaterial } from '../flames.js';
import { ISLAND_RAILS } from '../island.js';
import { framer } from './frame.js';

const { cone, lava, beach, birdCliffs, skerry, crater, coast } = ISLAND;

/** The island's roads and tracks, each with how far from its middle nothing solid may stand. */
const WAYS = [
  ...[ISLAND.loop, ISLAND.townStreet, ISLAND.quayRoad].map(path => ({ path, clear: 4.5 })),
  ...TRACKS.filter(track => track.laid === 'island').map(track => ({ path: track.path, clear: 3 })),
];

/** True where something `radius` round stands clear of every road and track by the usual margins. */
export function clearOfWays(x, z, radius = 0) {
  return WAYS.every(({ path, clear }) => path.nearest(x, z).distance > clear + radius);
}

/**
 * The hot spring: on the level ground north of the lava field, below the road (the spot the land
 * kept for it lies on the cone's steep lower flank). The pool `radius` round, and its hut.
 */
export const HOT_SPRING = { x: 1746, z: 494, radius: 4 };
/** The paddock for the horses, on the level pasture west of the town, `radius` round inside its fence. */
export const PADDOCK = { x: 1500, z: 568, radius: 12 };
/** The vents the steam rises from, on the cone's flanks (the crater's floor is lava, see volcano.js). */
export const VENTS = [
  [35, 58],
  [118, 70],
  [-20, 82],
  [160, 48],
].map(([bearing, r]) => {
  const a = (bearing * Math.PI) / 180;
  return { x: cone.x + Math.cos(a) * r, z: cone.z + Math.sin(a) * r };
});

/**
 * The bench at the lookout on the crater's rim: the nearest spot to the end of the track that is
 * clear of it and of the rail round the rim, on the level ground there, facing the crater.
 */
export const BENCH = (() => {
  const rails = ISLAND_RAILS.flat().filter(p => Math.hypot(p.x - crater.x, p.z - crater.z) < 30);
  const toRail = (x, z) => Math.min(...rails.map(p => Math.hypot(p.x - x, p.z - z)));
  let best = null;
  for (let r = 3.5; r <= 16; r += 0.25) {
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const [x, z] = [crater.x + Math.cos(a) * r, crater.z + Math.sin(a) * r];
      // Well clear of the rail round the rim, on level ground.
      if (toRail(x, z) < 7.2 || !clearOfWays(x, z, 1.1)) continue;
      if (Math.abs(terrainHeight(x, z) - terrainHeight(crater.x, crater.z)) > 0.8) continue;
      if (!best || r < best.r) best = { x, z, r };
    }
  }
  const { x, z } = best ?? crater;
  return { x, z, rotation: Math.atan2(cone.x - x, cone.z - z) };
})();

const MOSS = ['#5f7a45', '#6b8a4e', '#56703f'];
const BASALT = '#3d3b3a';

/** The humps of moss-grown lava: spread over the field, well apart and clear of the road. */
export const HUMPS = (() => {
  const random = createRandom(6602);
  const list = [];
  for (let tries = 0; tries < 600 && list.length < 16; tries++) {
    const u = (random() - 0.5) * 2;
    const v = (random() - 0.5) * 2;
    const [cos, sin] = [Math.cos(lava.turn), Math.sin(lava.turn)];
    const [du, dv] = [u * lava.rx, v * lava.rz];
    const x = lava.x + du * cos - dv * sin;
    const z = lava.z + du * sin + dv * cos;
    const radius = 1.4 + random() * 1.2;
    if (lava.reach(x, z) > 0.92 || ISLAND.shore(x, z) < radius + 6 || !clearOfWays(x, z, radius)) continue;
    if (ISLAND_RAILS.some(line => line.some(p => Math.hypot(p.x - x, p.z - z) < radius + 6.2))) continue;
    if (list.some(h => Math.hypot(h.x - x, h.z - z) < h.radius + radius + 6)) continue;
    list.push({ x, z, radius, ry: random() * Math.PI });
  }
  return list;
})();

/** The puffins' burrows: along the grassy tops of the two bird cliffs, near the edge. */
export const BURROWS = (() => {
  const random = createRandom(6603);
  const list = [];
  for (const cliff of birdCliffs) {
    const { s } = coast.nearest(cliff.x, cliff.z);
    for (let k = 0; k < 14; k++) {
      const p = coast.at((s + (k - 7) * 4.2 + random() * 2 + coast.length) % coast.length);
      // In from the edge, towards the middle of the island, to the top of the cliff and a little over.
      const [ix, iz] = [ISLAND.x - p.x, ISLAND.z - p.z];
      const len = Math.hypot(ix, iz);
      let inland = 0;
      while (inland < 24 && terrainHeight(p.x + (ix / len) * inland, p.z + (iz / len) * inland) < SEA.level + 7)
        inland += 0.5;
      // On the grass just in from the edge, on the near side of the rail, where they can be seen.
      inland += 3 + random() * 5;
      const x = p.x + (ix / len) * inland;
      const z = p.z + (iz / len) * inland;
      if (inland > 24 || ISLAND.cliffness(x, z) < 0.3) continue;
      list.push({ x, z, y: terrainHeight(x, z), ox: -ix / len, oz: -iz / len });
    }
  }
  return list;
})();

/** The seals' rocks on the skerry: flat slabs just out of the water. */
const SLABS = [
  { x: skerry.x - 6, z: skerry.z - 3, ry: 0.4 },
  { x: skerry.x + 5, z: skerry.z + 4, ry: -0.7 },
  { x: skerry.x + 1, z: skerry.z - 8, ry: 1.2 },
];

/** A puffin sitting up (`flying` false) or with its wings out (up or down), facing +X, about half a metre high. */
function puffin(flying = false, up = true) {
  const p = new PartsBuilder({ bevel: 0.03 });
  if (!flying) {
    p.box(0.26, 0.36, 0.24, '#24262a', { y: 0.26 });
    p.box(0.06, 0.26, 0.2, '#f2efe6', { x: 0.12, y: 0.22 });
    p.box(0.2, 0.18, 0.2, '#24262a', { x: 0.02, y: 0.52 });
    p.box(0.06, 0.12, 0.17, '#e8e4da', { x: 0.1, y: 0.53 });
    p.box(0.12, 0.1, 0.07, '#e2632e', { x: 0.17, y: 0.48 });
    p.box(0.07, 0.04, 0.07, '#d8b23c', { x: 0.2, y: 0.5 });
    for (const z of [-0.06, 0.06]) p.box(0.12, 0.04, 0.06, '#e2632e', { x: 0.04, y: 0.04, z });
  } else {
    p.box(0.4, 0.2, 0.2, '#24262a', { y: 0 });
    p.box(0.3, 0.06, 0.16, '#f2efe6', { y: -0.1 });
    p.box(0.16, 0.16, 0.16, '#24262a', { x: 0.24, y: 0.04 });
    p.box(0.1, 0.08, 0.06, '#e2632e', { x: 0.34, y: 0.02 });
    for (const side of [-1, 1])
      p.box(0.16, 0.03, 0.34, '#24262a', { y: 0.06, z: side * 0.24, rx: side * (up ? -0.5 : 0.5) });
  }
  return p.geometry();
}

/** A fulmar gliding: grey back and long stiff wings, white head and belly, facing +X. */
function fulmar() {
  const p = new PartsBuilder({ bevel: 0.03 });
  p.box(0.6, 0.2, 0.22, '#f2efe6', { y: 0 });
  p.box(0.22, 0.18, 0.18, '#f2efe6', { x: 0.36, y: 0.04 });
  p.box(0.08, 0.06, 0.06, '#d8b23c', { x: 0.5, y: 0.02 });
  for (const side of [-1, 1]) p.box(0.26, 0.04, 0.8, '#a7adb0', { x: 0.02, y: 0.06, z: side * 0.5, rx: side * -0.08 });
  p.box(0.2, 0.04, 0.24, '#a7adb0', { x: -0.36, y: 0.04 });
  return p.geometry();
}

/**
 * Soft steam rising from each of `origins`: `puffs` pale puffs to a column, each swelling and
 * thinning as it rises `rise` metres, drifting a little with the wind and swaying as it goes, in
 * one instanced mesh that does not write depth.
 */
function createSteam(group, origins, { puffs = 8, rate = 0.04, rise = 12, size = 1 } = {}) {
  const material = smokeMaterial('#f4f6f4', 0.4);
  material.emissive.set('#b9bdbb');
  const mesh = new THREE.InstancedMesh(puffGeometry(size), material, origins.length * puffs);
  mesh.castShadow = false;
  const box = new THREE.Box3();
  for (const o of origins) box.expandByPoint(new THREE.Vector3(o.x, o.y, o.z));
  box.expandByVector(new THREE.Vector3(8, rise + 4, 8));
  mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  group.add(mesh);
  const dummy = new THREE.Object3D();
  return {
    mesh,
    update(time) {
      origins.forEach((o, k) => {
        for (let i = 0; i < puffs; i++) {
          const t = (time * rate + i / puffs + k * 0.37) % 1;
          const sway = Math.sin(time * 0.5 + i * 1.9 + k) * 0.6 * t;
          dummy.position.set(o.x + t * 3.2 + sway, o.y + t * rise, o.z - t * 1.6 + sway * 0.5);
          dummy.scale.setScalar((0.6 + t * 2.6) * Math.min(1, t * 8, (1 - t) * 3));
          dummy.updateMatrix();
          mesh.setMatrixAt(k * puffs + i, dummy.matrix);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function instanced(group, geometry, count, scale) {
  const mesh = new THREE.InstancedMesh(geometry.scale(scale, scale, scale), vertexColorMaterial, count);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  group.add(mesh);
  return mesh;
}

export const buildIslandWild = (group, obstacles) => runToEnd(islandWildSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* islandWildSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const random = createRandom(6604);
  const rock = new THREE.DodecahedronGeometry(1, 0);

  // Stones stained pale yellow round each vent.
  for (const { x, z } of VENTS) {
    for (let k = 0; k < 6; k++) {
      const a = random() * Math.PI * 2;
      const r = random() * 1.6;
      const [sx, sz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      parts.add(rock, ['#d9cf8a', '#c8c2b0', '#b9a46a'][k % 3], {
        x: sx,
        y: terrainHeight(sx, sz) - 0.05,
        z: sz,
        sx: 0.35 + random() * 0.25,
        sy: 0.18,
        sz: 0.3 + random() * 0.2,
        ry: random() * 3,
      });
    }
  }

  // The bench at the lookout on the crater's rim, beside the end of the track, facing the crater.
  {
    const spot = BENCH;
    const toward = spot.rotation;
    const { at } = framer(spot);
    const wood = '#8a6a48';
    parts.box(1.8, 0.08, 0.42, wood, at(0, 0.45, 0));
    parts.box(1.8, 0.36, 0.06, wood, at(0, 0.75, -0.22));
    yield 'islandwild';
    for (const x of [-0.75, 0.75]) parts.box(0.08, 0.45, 0.4, '#4a4440', at(x, 0.22, 0));
    obstacles.push({ x: spot.x, z: spot.z, halfX: 0.95, halfZ: 0.3, rotation: toward, radius: 0.1 });
  }

  // Humps of moss-grown lava.
  for (const hump of HUMPS) {
    const y = terrainHeight(hump.x, hump.z);
    parts.add(rock, BASALT, {
      x: hump.x,
      y: y - 0.2,
      z: hump.z,
      sx: hump.radius,
      sy: 0.9,
      sz: hump.radius * 0.8,
      ry: hump.ry,
    });
    parts.add(rock, MOSS[Math.floor(random() * MOSS.length)], {
      x: hump.x,
      y: y + 0.05,
      z: hump.z,
      sx: hump.radius * 0.92,
      sy: 0.75,
      sz: hump.radius * 0.72,
      ry: hump.ry + 0.3,
    });
    obstacles.push({ x: hump.x, z: hump.z, radius: hump.radius * 0.85 });
  }

  // The hot spring: a pool of pale blue water in a ring of dark rocks, and a wooden hut to change in.
  {
    const { x, z, radius } = HOT_SPRING;
    const y = terrainHeight(x, z);
    parts.add(new THREE.CylinderGeometry(radius, radius * 0.8, 1, 16), '#7fc4c0', { x, y: y - 0.42, z });
    parts.add(new THREE.CylinderGeometry(radius * 0.55, radius * 0.4, 1, 12), '#a9dcd4', { x, y: y - 0.4, z });
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + random() * 0.2;
      yield 'islandwild';
      const r = radius + 0.4;
      parts.add(rock, ['#3d3b3a', '#4d4844', '#47423e'][k % 3], {
        x: x + Math.cos(a) * r,
        y: y + 0.05,
        z: z + Math.sin(a) * r,
        sx: 0.8 + random() * 0.4,
        sy: 0.45 + random() * 0.3,
        sz: 0.7 + random() * 0.3,
        ry: a,
      });
    }
    obstacles.push({ x, z, radius: radius + 1 });
    // The hut, just off the pool on the side away from the road.
    const hut = { x: x + 1.2, z: z - radius - 3.2, rotation: Math.PI };
    const { at } = framer(hut);
    parts.box(2.6, 1.2, 2.4, '#8d8a82', at(0, -0.3, 0));
    parts.box(2.4, 2.2, 2.2, '#8a5a3a', at(0, 1.4, 0));
    for (let lx = -1.1; lx <= 1.1; lx += 0.36) parts.box(0.05, 2.1, 0.05, '#6e4630', at(lx, 1.4, 1.12));
    parts.box(2.8, 0.12, 2.7, '#3d3f40', at(0, 2.6, 0, { rz: 0.1 }));
    parts.box(0.8, 1.7, 0.06, '#5a3a26', at(0.4, 1.15, 1.13));
    obstacles.push({ x: hut.x, z: hut.z, halfX: 1.35, halfZ: 1.25, rotation: hut.rotation, radius: 0.1 });
  }

  // On the black beach: bleached driftwood, and an old wooden boat pulled up above the water.
  {
    const along = { x: 1, z: -0.1 };
    for (let k = 0; k < 7; k++) {
      const off = (random() - 0.5) * beach.reach * 1.5;
      const x = beach.x + along.x * off + (random() - 0.5) * 4;
      const z = beach.z + along.z * off - 4 - random() * 6;
      if (ISLAND.shore(x, z) < 2 || !clearOfWays(x, z, 1)) continue;
      parts.add(new THREE.CylinderGeometry(0.16, 0.2, 2.4 + random() * 2, 6), '#b9b2a4', {
        x,
        y: terrainHeight(x, z) + 0.1,
        z,
        rz: Math.PI / 2,
        ry: random() * Math.PI,
      });
    }
    const spot = { x: 1683, z: 778, rotation: 0.5 };
    const { at } = framer(spot);
    const hull = '#7a5a3e';
    parts.box(1.9, 0.8, 5.2, hull, at(0, 0.3, 0, { rz: 0.18 }));
    parts.box(1.4, 0.8, 1.4, hull, at(0, 0.3, -2.8, { ry: spot.rotation + Math.PI / 4, rz: 0.18 }));
    parts.box(1.96, 0.16, 5.26, '#5c7a8a', at(0, 0.64, 0, { rz: 0.18 }));
    parts.box(1.6, 0.08, 0.3, '#6e4e34', at(0, 0.5, 0.6, { rz: 0.18 }));
    obstacles.push({ ax: at(0, 0, -3).x, az: at(0, 0, -3).z, bx: at(0, 0, 2.4).x, bz: at(0, 0, 2.4).z, radius: 1.1 });
  }

  // The seals' slabs on the skerry, and the seals lying on them.
  const seals = [];
  yield 'islandwild';
  for (const slab of SLABS) {
    parts.add(rock, '#47423e', { x: slab.x, y: SEA.level + 0.45, z: slab.z, sx: 3.2, sy: 0.7, sz: 2.2, ry: slab.ry });
    const count = slab === SLABS[0] ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const s = {
        x: slab.x + (k - 0.5) * 1.4 * (count - 1),
        y: SEA.level + 1.05,
        z: slab.z + k * 0.6,
        ry: slab.ry + k * 0.5,
      };
      parts.add(new THREE.IcosahedronGeometry(1, 1), k ? '#8a8c8a' : '#6f7270', {
        ...s,
        sx: 1.1,
        sy: 0.38,
        sz: 0.42,
      });
      seals.push(s);
    }
  }

  // The paddock's fence, round the horses.
  const fences = createFences();
  const ring = [];
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    const x = PADDOCK.x + Math.cos(a) * (PADDOCK.radius + 1);
    const z = PADDOCK.z + Math.sin(a) * (PADDOCK.radius + 1);
    ring.push({ x, y: terrainHeight(x, z), z });
    yield 'islandwild';
  }
  fences.add(ring, { closed: true });
  group.add(fences.mesh());
  obstacles.push(...fences.obstacles);
  group.add(parts.mesh());
  yield 'islandwild';

  // --- What moves ------------------------------------------------------------------------------

  // The steam from the vents, one instanced mesh for all, and the hot spring's.
  const steam = createSteam(
    group,
    VENTS.map(({ x, z }) => ({ x, y: terrainHeight(x, z) + 0.4, z })),
    { puffs: 9, rate: 0.035, rise: 15, size: 1.1 },
  );
  const spring = createSteam(
    group,
    [{ x: HOT_SPRING.x, y: terrainHeight(HOT_SPRING.x, HOT_SPRING.z) + 0.2, z: HOT_SPRING.z }],
    { puffs: 7, rate: 0.05, rise: 6, size: 0.7 },
  );

  // The seals' heads, lifting now and then.
  const headGeometry = new PartsBuilder({ bevel: 0.03 })
    .add(new THREE.IcosahedronGeometry(0.3, 1), '#6f7270', { x: 0.2, y: 0.12, sx: 1.3 })
    .box(0.08, 0.06, 0.12, '#2f2b26', { x: 0.55, y: 0.12 })
    .geometry();
  const heads = instanced(group, headGeometry, seals.length, 1);
  yield 'islandwild';

  const sitting = instanced(group, puffin(), BURROWS.length, 2.2);
  const wingsUp = instanced(group, puffin(true, true), BURROWS.length, 2.2);
  const wingsDown = instanced(group, puffin(true, false), BURROWS.length, 2.2);
  yield 'islandwild';
  const gliders = instanced(group, fulmar(), 4, 1.4);
  const dummy = new THREE.Object3D();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const birds = BURROWS.map((home, i) => ({
    home,
    out: 0,
    timer: 2 + ((i * 3.7) % 9),
    inside: i % 3 === 0,
    flight: -1,
    seed: i * 1.37,
  }));
  /** How long a puffin is away once it has flown off, in seconds. */
  const AWAY = 16;

  function update(time, dt = 0, player = null) {
    steam.update(time);
    spring.update(time);
    seals.forEach((s, i) => {
      const lift = smoothstep(Math.sin(time * 0.23 + i * 2.1), 0.6, 0.95) * 0.5;
      dummy.position.set(s.x + Math.cos(s.ry) * 0.9, s.y + 0.05, s.z - Math.sin(s.ry) * 0.9);
      dummy.rotation.set(0, s.ry, lift, 'YXZ');
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
    });
    heads.instanceMatrix.needsUpdate = true;

    const stopped = player && Math.abs(player.speed ?? 0) < 0.6;
    birds.forEach((bird, i) => {
      const { home } = bird;
      const near = player ? Math.hypot(player.x - home.x, player.z - home.z) : Infinity;
      if (bird.flight < 0) {
        // At home: in and out of the burrow, and off out to sea when a car stops near.
        if (stopped && near < 32 && !bird.inside && bird.out > 0.9) bird.flight = 0;
        else if ((bird.timer -= dt) <= 0) {
          bird.inside = !bird.inside;
          bird.timer = bird.inside ? 4 + ((i * 2.3) % 7) : 7 + ((i * 3.1) % 12);
        }
        bird.out = Math.max(0, Math.min(1, bird.out + (bird.inside ? -dt : dt) * 2));
      } else if ((bird.flight += dt) > AWAY) {
        Object.assign(bird, { flight: -1, inside: false, out: 1, timer: 6 });
      }
      if (bird.flight >= 0) {
        // Out over the water and round in a wide loop, and back down to its burrow.
        const f = bird.flight / AWAY;
        const reach = Math.sin(f * Math.PI);
        const swing = Math.sin(f * Math.PI * 2) * 14 * reach;
        const { ox, oz } = home;
        const x = home.x + ox * 30 * reach - oz * swing;
        const z = home.z + oz * 30 * reach + ox * swing;
        const y = home.y + 0.4 + reach * 7 + Math.sin(time * 9 + bird.seed) * 0.1;
        const dx = ox * Math.cos(f * Math.PI) * 30 - oz * Math.cos(f * Math.PI * 2) * 28 * reach;
        const dz = oz * Math.cos(f * Math.PI) * 30 + ox * Math.cos(f * Math.PI * 2) * 28 * reach;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, Math.atan2(-dz, dx), 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        const flap = Math.sin(time * 38 + bird.seed) > 0;
        (flap ? wingsUp : wingsDown).setMatrixAt(i, dummy.matrix);
        (flap ? wingsDown : wingsUp).setMatrixAt(i, hidden);
        sitting.setMatrixAt(i, hidden);
      } else {
        dummy.position.set(home.x, home.y - 0.55 * (1 - bird.out), home.z);
        dummy.rotation.set(0, Math.atan2(-home.oz, home.ox) + Math.sin(time * 0.4 + bird.seed) * 0.6, 0);
        dummy.scale.setScalar(bird.out > 0.02 ? 1 : 0);
        dummy.updateMatrix();
        sitting.setMatrixAt(i, dummy.matrix);
        wingsUp.setMatrixAt(i, hidden);
        wingsDown.setMatrixAt(i, hidden);
      }
    });
    for (const mesh of [sitting, wingsUp, wingsDown]) mesh.instanceMatrix.needsUpdate = true;

    // The fulmars, gliding along the southern cliff and back, banking on the turns.
    for (let i = 0; i < 4; i++) {
      const cliff = birdCliffs[i % 2];
      const a = time * 0.09 + i * 1.7;
      const along = (cliff.bearing * Math.PI) / 180 + Math.PI / 2;
      const [ux, uz] = [Math.cos(along), Math.sin(along)];
      const x = cliff.x + ux * Math.cos(a) * 55 + Math.cos(along - Math.PI / 2) * (14 + Math.sin(a) * 10);
      const z = cliff.z + uz * Math.cos(a) * 55 + Math.sin(along - Math.PI / 2) * (14 + Math.sin(a) * 10);
      const dx = -ux * Math.sin(a) * 55 + Math.cos(along - Math.PI / 2) * Math.cos(a) * 10;
      const dz = -uz * Math.sin(a) * 55 + Math.sin(along - Math.PI / 2) * Math.cos(a) * 10;
      dummy.position.set(x, SEA.level + 18 + Math.sin(a * 2.3) * 4, z);
      dummy.rotation.set(Math.cos(a) * 0.35, Math.atan2(-dz, dx), 0, 'YXZ');
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      gliders.setMatrixAt(i, dummy.matrix);
    }
    gliders.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return {
    update,
    getState: () => ({ puffins: birds.map(b => ({ out: b.out, flying: b.flight >= 0 })) }),
  };
}

/** True inside the paddock's fence, `margin` in from it. */
export const inPaddock = (x, z, margin = 0) =>
  onIsland(x, z) && Math.hypot(x - PADDOCK.x, z - PADDOCK.z) < PADDOCK.radius - margin;
