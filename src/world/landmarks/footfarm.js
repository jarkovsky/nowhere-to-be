// The farm in the foothills: a yard of four sides, with a house at the back, a barn with a great
// door on one side, a cowshed with a goat on its roof on the other and a gate arch in front, and
// room in the middle for the lorry to drive in and turn. A dung heap, a hand pump, a trailer, a
// farmer, a cat and hens (see chickens.js) are about it; a fenced paddock with a trough and a hay
// rack lies a little way off for the horses, and a pig sty with a shelter for three pigs (see
// herds.js) stands by the barn.
import * as THREE from 'three';
import { FOOTHILLS, FOOTWORK } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { createFences } from '../fences.js';
import { mudGeometry, wet } from '../mudhole.js';
import { framer } from './frame.js';
import { gabledHouse } from './house.js';
import { cottage } from './farms.js';
import { catSitting, modelledAnimal, person, place, standingAnimal } from './footfolk.js';

const STONE = '#9a978a';
const WOOD = '#8d7a5c';
const HAY = '#d9c071';

/** A frame at the middle of `spot`'s local (lx, lz), turned to `rotation`, standing on the ground there. */
const turned = (frame, lx, lz, rotation) => framer({ ...frame.local(lx, lz), rotation });

export function buildFootFarm(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.06 });
  const yard = framer(FOOTHILLS.farm);
  const { rotation } = yard;
  const box = (frame, lx, lz, halfX, halfZ) => ({
    ...frame.local(lx, lz),
    halfX,
    halfZ,
    rotation: frame.rotation,
    radius: 0,
  });

  // The house at the back, facing into the yard.
  const chimney = cottage(parts, obstacles, yard, 0, -15.5, { walls: '#e9d9b0', roof: '#a5503c' });

  // The barn on the east side, its great door onto the yard.
  const barn = turned(yard, 17.5, -2, rotation - Math.PI / 2);
  obstacles.push(
    gabledHouse(parts, barn, {
      width: 8,
      depth: 9,
      base: -0.8,
      eave: 4.4,
      ridge: 7.7,
      walls: '#8a6a4a',
      roof: '#5f5b54',
    }),
  );
  parts.box(3.6, 3.4, 0.12, '#6e533a', barn.at(0, 1.7, 4.53));
  parts.box(0.12, 3.4, 0.1, '#4f3b29', barn.at(0, 1.7, 4.6));
  parts.box(1.2, 1, 0.12, HAY, barn.at(0, 5.4, 4.53));

  // The cowshed on the west side, long and low, with a goat standing on its roof.
  const shed = turned(yard, -15.5, 1, rotation + Math.PI / 2);
  obstacles.push(
    gabledHouse(parts, shed, {
      width: 11,
      depth: 5.2,
      base: -0.8,
      eave: 2.6,
      ridge: 4.2,
      overhang: 0.5,
      ridgeAlong: 'x',
      walls: '#c9b99a',
      roof: '#6e4a3c',
    }),
  );
  for (const x of [-3.2, 0.8]) parts.box(1.5, 1.9, 0.12, '#6e533a', shed.at(x, 1, 2.63));
  parts.box(1.1, 0.8, 0.12, '#4f6466', shed.at(3.8, 1.6, 2.63));
  const roof = shed.at(2.6, 4.28, 0);
  const goat = { x: roof.x, y: roof.y, z: roof.z, facing: [Math.cos(shed.rotation), -Math.sin(shed.rotation)] };
  const modelled = modelledAnimal('goat', '#e8e2d4', goat);
  if (modelled) group.add(modelled);
  else standingAnimal(parts, 'goat', goat);

  // The gate arch in front: two stone pillars and a beam with a little roof, wide enough for the lorry.
  const arch = turned(yard, 0, 13.5, rotation);
  for (const x of [-4.2, 4.2]) {
    parts.box(0.8, 3.8, 0.8, STONE, arch.at(x, 1.9, 0));
    obstacles.push({ ...arch.local(x, 0), radius: 0.55 });
  }
  parts.box(9.4, 0.5, 0.7, '#6f5238', arch.at(0, 3.75, 0));
  parts.box(9.8, 0.14, 1.3, '#a5503c', arch.at(0, 4.15, 0, { rx: 0 }));
  parts.box(9.8, 0.14, 0.14, '#7f3a2c', arch.at(0, 4.3, 0));

  // A dung heap against the cowshed, a hand pump against the barn, and a trailer left by the house.
  const heap = yard.local(-13.2, 9.2);
  parts.add(new THREE.IcosahedronGeometry(1.7, 1), '#5a4330', { ...heap, y: yard.ground(-13.2, 9.2) + 0.1, sy: 0.55 });
  parts.add(new THREE.IcosahedronGeometry(0.8, 0), '#cdb86e', {
    x: heap.x + 0.5,
    y: yard.ground(-13.2, 9.2) + 0.7,
    z: heap.z - 0.3,
    sy: 0.6,
  });
  obstacles.push({ ...heap, radius: 1.7 });
  const pump = turned(yard, 12.2, -2, rotation - Math.PI / 2);
  parts.box(1.8, 0.5, 0.8, '#7d8a86', pump.at(0, 0.25, 0));
  parts.box(1.6, 0.1, 0.6, '#8fbcbf', pump.at(0, 0.5, 0));
  parts.box(0.2, 1.3, 0.2, '#3f6f4f', pump.at(0.5, 1, 0.1));
  parts.box(0.1, 0.1, 0.55, '#3f6f4f', pump.at(0.5, 1.6, -0.2, { rx: -0.2 }));
  obstacles.push(box(pump, 0, 0, 0.95, 0.5));
  const trailer = turned(yard, -14, -13.5, rotation + 0.3);
  parts.box(2.2, 0.8, 4, '#4f7a4a', trailer.at(0, 1.15, 0));
  parts.box(2.3, 0.1, 4.1, '#3f6339', trailer.at(0, 1.6, 0));
  for (const x of [-1.2, 1.2])
    parts.add(
      new THREE.CylinderGeometry(0.62, 0.62, 0.3, 10),
      '#2c302e',
      trailer.at(x, 0.62, 0.4, { rz: Math.PI / 2 }),
    );
  parts.box(0.18, 0.18, 2, '#6f5238', trailer.at(0, 0.9, -3));
  obstacles.push(box(trailer, 0, 0, 1.3, 2.2));

  // The farmer by the door with a pail, and the cat on the doorstep.
  const farmer = yard.local(-3.5, -11.4);
  place(
    parts,
    person({ jacket: '#6b8e4e', hat: '#5b4636' }).box(0.3, 0.3, 0.3, '#8e9ea0', { x: 0.5, y: 0.45, z: 0.2 }).geometry(),
    {
      ...farmer,
      y: yard.ground(-3.5, -11.4),
      ry: rotation,
    },
  );
  obstacles.push({ ...farmer, radius: 0.4 });
  const step = yard.local(2.4, -12.1);
  catSitting(parts, { ...step, y: yard.ground(2.4, -12.1) + 0.3, ry: rotation + 0.4 });

  // The paddock: a ring of fence with a gate on the side towards the yard, a trough and a hay rack.
  const fences = createFences();
  const { paddock, sty } = FOOTWORK.farm;
  const fenceRadius = 14.5;
  const posts = 36;
  const ring = (centre, radius, count) =>
    Array.from({ length: count }, (_, k) => {
      const a = (k / count) * Math.PI * 2;
      const [x, z] = [centre.x + Math.cos(a) * radius, centre.z + Math.sin(a) * radius];
      return { x, z, y: terrainHeight(x, z) };
    });
  const toYard = Math.atan2(FOOTHILLS.farm.z - paddock.z, FOOTHILLS.farm.x - paddock.x);
  const gate = Math.round((toYard / (Math.PI * 2)) * posts + posts) % posts;
  fences.add(ring(paddock, fenceRadius, posts), { closed: true, gates: [gate, (gate + 1) % posts] });
  fences.add(ring(sty, sty.radius, 14), { closed: true });
  const trough = { x: paddock.x + Math.cos(toYard) * 11.4, z: paddock.z + Math.sin(toYard) * 11.4 };
  const troughY = terrainHeight(trough.x, trough.z);
  const across = Math.PI / 2 - toYard;
  parts.box(2.4, 0.6, 0.8, '#7d8a86', { ...trough, y: troughY + 0.3, ry: across });
  parts.box(2.2, 0.1, 0.6, '#8fbcbf', { ...trough, y: troughY + 0.62, ry: across });
  obstacles.push({ ...trough, halfX: 1.2, halfZ: 0.5, rotation: across, radius: 0 });
  const rack = { x: paddock.x - Math.cos(toYard) * 11, z: paddock.z - Math.sin(toYard) * 11 };
  const rackY = terrainHeight(rack.x, rack.z);
  for (const side of [-1, 1])
    parts.box(0.14, 1.7, 0.14, WOOD, {
      x: rack.x + Math.cos(across) * side * 1.1,
      y: rackY + 0.85,
      z: rack.z - Math.sin(across) * side * 1.1,
      ry: across,
    });
  parts.box(2.5, 0.9, 0.7, HAY, { ...rack, y: rackY + 1.2, ry: across });
  parts.box(2.6, 0.08, 0.8, WOOD, { ...rack, y: rackY + 0.7, ry: across });
  obstacles.push({ ...rack, halfX: 1.3, halfZ: 0.45, rotation: across, radius: 0 });

  // The sty by the barn: churned mud, and a shelter at the back of it.
  const mud = new THREE.Mesh(
    mudGeometry({
      ...sty,
      radius: sty.radius - 0.7,
      seed: 61,
      lift: 0.05,
      colors: { mud: '#7a6044', dark: '#4f3b29', churned: '#8c7550' },
    }),
    wet,
  );
  mud.receiveShadow = true;
  group.add(mud);
  const roofed = framer({ x: sty.x, z: sty.z, rotation });
  parts.box(3.2, 1.6, 1.6, '#8a6a4a', roofed.at(0, 0.8, -3.7));
  parts.box(3.7, 0.12, 2.4, '#5f5b54', roofed.at(0, 1.7, -3.7, { rx: 0.18 }));
  obstacles.push(box(roofed, 0, -3.7, 1.7, 0.9));
  obstacles.push(...fences.obstacles);

  group.add(parts.mesh(), fences.mesh());
  const smoke = createSmoke(group, chimney, { rise: 7, size: 0.45 });
  // The smoke is put up now, so the landmark's reach is where it stands.
  smoke.update(0);
  return { update: time => smoke.update(time) };
}
