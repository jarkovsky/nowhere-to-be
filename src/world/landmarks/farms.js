// The farms out in the outlands: one of the villages' houses (see villagehouses.js) and a shingled barn about the
// yard, round bales, a fenced paddock for the animals with a stone trough and, at some, a pigsty.
import * as THREE from 'three';
import { FARMS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { createFences } from '../fences.js';
import { farmBuilding, roundBale, within } from './farmbuildings.js';
import { framer } from './frame.js';
import { farmHouse } from './villagehouses.js';
import { mudGeometry, wet } from '../mudhole.js';

/**
 * How each farm is laid out in its own frame: its house, one of the villages' three (see villagehouses.js), with
 * `mirrored` as its own mirror image; its barn, `turn` round from the farm; and the bales lying before the barn, in
 * the barn's frame. The horses' house has its gable to the yard and its door on the barn's side; the goats' lies
 * along the back of the yard, and its barn along the side.
 */
const YARDS = {
  horses: {
    home: { kind: 'gable', x: -8, z: -9.5, mirrored: true },
    barn: { x: 10, z: -9 },
    bales: [
      [3.4, 5.3, 0.1],
      [4.8, 5.4, -0.15],
      [4, 7, 0.5],
    ],
  },
  goats: {
    home: { kind: 'eaves', x: -6.5, z: -9 },
    barn: { x: 12.6, z: -6.2, turn: -Math.PI / 2 },
    bales: [
      [-3.3, 5.3, -0.1],
      [-4.7, 5.4, 0.2],
      [-3.9, 7, 0.9],
    ],
  },
};

/** A ring of fence posts with two rails round a paddock, following the ground. */
export function ringFence(fences, { x, z, radius }, { posts = Math.round((radius * 2 * Math.PI) / 2.6) } = {}) {
  const points = Array.from({ length: posts }, (_, k) => {
    const a = (k / posts) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const pz = z + Math.sin(a) * radius;
    return { x: px, z: pz, y: terrainHeight(px, pz) };
  });
  fences.add(points, { closed: true });
}

/**
 * Builds the farm called `id`. Each is a place of its own, since they lie far apart behind the hills round the start, and
 * what they are made from is fetched once the game is under way (BEHIND_HILLS in index.js).
 */
export function buildFarm(id, scene, obstacles) {
  const farm = FARMS.find(one => one.id === id);
  const fences = createFences();
  const parts = new PartsBuilder();
  const frame = framer(farm);
  const { home, barn, bales } = YARDS[farm.id];
  const house = within(frame, home.x, home.z);
  const chimney = farmHouse(parts, obstacles, house, { ...home, walls: farm.walls, roof: farm.roof });

  // The barn, its great doors open onto the yard, and the bales rolled up against it.
  const byBarn = within(frame, barn.x, barn.z, barn.turn);
  farmBuilding(parts, obstacles, byBarn, 'shinglebarn');
  for (const bale of bales) roundBale(parts, obstacles, byBarn, bale);

  ringFence(fences, farm.paddock);
  // A trough inside the paddock fence on the yard side, along the fence.
  const towardYard = Math.atan2(farm.z - farm.paddock.z, farm.x - farm.paddock.x);
  const trough = {
    x: farm.paddock.x + Math.cos(towardYard) * (farm.paddock.radius - 2.5),
    z: farm.paddock.z + Math.sin(towardYard) * (farm.paddock.radius - 2.5),
    rotation: Math.PI / 2 - towardYard,
  };
  farmBuilding(parts, obstacles, framer(trough), 'stonetrough');

  if (farm.sty) {
    // A low fence round a muddy pen, with the pigs' house at the back.
    ringFence(fences, farm.sty, { posts: 14 });
    const mud = new THREE.Mesh(
      mudGeometry({
        ...farm.sty,
        radius: farm.sty.radius - 0.7,
        seed: 61,
        lift: 0.05,
        // Trodden earth, wet in the middle where the pigs lie.
        colors: { mud: '#7a6044', dark: '#4f3b29', churned: '#8c7550' },
      }),
      wet,
    );
    mud.receiveShadow = true;
    scene.add(mud);
    const pen = framer({ x: farm.sty.x, z: farm.sty.z, rotation: farm.rotation });
    farmBuilding(parts, obstacles, within(pen, 0, -3.5), 'pigsty');
  }

  scene.add(parts.mesh());
  scene.add(fences.mesh());
  obstacles.push(...fences.obstacles);
  const smoke = createSmoke(scene, chimney, { rise: 8, size: 0.5 });
  return { update: time => smoke.update(time) };
}
