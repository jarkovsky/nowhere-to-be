// The top of the hill in the middle of the foothills, where the way up ends at a lookout: a timber
// tower beside it that is not climbed, a bench against the tower, a picnic table, a person flying
// a kite over the slope, and a hare sitting up by the track on the way up. The view the car is
// given from the top looks to the dam and the viaduct; nothing tall stands in that direction.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { animalKit, standingShape } from '../animals.js';
import { critterMaterial } from '../critterparts.js';
import { framer } from './frame.js';
import { POSES } from '../people.js';
import { handsOfPerson, inPlace, person, place } from './footfolk.js';

const TIMBER = '#8a6540';
const DARK = '#6f5238';
const PLANK = '#b3905f';

/** A spot on the hilltop `da` metres out and `dc` across from the lookout, in the land's frame. */
const top = (da, dc) => FOOTHILLS.spot(FOOTHILLS.hill.a + da, FOOTHILLS.hill.c + dc);

export const buildFootLookout = (group, obstacles) => runToEnd(footLookoutSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* footLookoutSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });

  // The tower: four legs braced across, a floor and a rail high up, and a roof over four posts.
  const spot = top(2.45, 6.6);
  const tower = framer({ ...spot, rotation: FOOTHILLS.fields.rotation });
  const { at } = tower;
  for (const x of [-1.4, 1.4]) {
    for (const z of [-1.4, 1.4]) {
      parts.box(0.3, 6.2, 0.3, TIMBER, at(x * 1.05, 3, z * 1.05));
    }
  }
  for (const y of [1.6, 3.6]) {
    for (const z of [-1.5, 1.5]) parts.box(3.1, 0.14, 0.14, DARK, at(0, y, z));
    for (const x of [-1.5, 1.5]) parts.box(0.14, 0.14, 3.1, DARK, at(x, y, 0));
  }
  for (const side of [-1.47, 1.47]) {
    parts.beam(at(-1.47, 1.6, side), at(1.47, 3.6, side), 0.1, DARK);
    parts.beam(at(side, 1.6, -1.47), at(side, 3.6, 1.47), 0.1, DARK);
  }
  parts.box(3.5, 0.2, 3.5, PLANK, at(0, 5.3, 0));
  for (const z of [-1.7, 1.7]) parts.box(3.5, 0.9, 0.08, TIMBER, at(0, 5.95, z));
  for (const x of [-1.7, 1.7]) parts.box(0.08, 0.9, 3.5, TIMBER, at(x, 5.95, 0));
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) parts.box(0.14, 1.9, 0.14, TIMBER, at(x, 6.35, z));
  parts.add(new THREE.ConeGeometry(2.9, 1.3, 4), '#7a4a3a', at(0, 7.9, 0, { ry: tower.rotation + Math.PI / 4 }));
  // The ladder up the side that faces away from the view.
  for (const x of [-0.3, 0.3]) parts.box(0.07, 5.4, 0.07, DARK, at(x, 2.7, 1.55, { rx: -0.12 }));
  for (let k = 0; k < 9; k++) parts.box(0.7, 0.05, 0.07, DARK, at(0, 0.5 + k * 0.58, 1.58 - k * 0.01));
  obstacles.push({ ...tower.local(0, 0), halfX: 1.75, halfZ: 1.75, rotation: tower.rotation, radius: 0 });

  // A bench against the tower's side, looking over the slope.
  const bench = framer({ ...tower.local(0, 2.2), rotation: tower.rotation + Math.PI });
  parts.box(1.9, 0.08, 0.5, PLANK, bench.at(0, 0.5, 0));
  parts.box(1.9, 0.5, 0.06, PLANK, bench.at(0, 0.8, -0.25, { rx: 0.15 }));
  for (const x of [-0.8, 0.8]) parts.box(0.1, 0.5, 0.45, DARK, bench.at(x, 0.25, 0));
  obstacles.push({ ...bench.local(0, 0), halfX: 1, halfZ: 0.35, rotation: bench.rotation, radius: 0 });

  // A picnic table with a bench along each side, as one solid.
  const table = framer({ ...top(6.5, -3.5), rotation: FOOTHILLS.fields.rotation + 0.4 });
  parts.box(1.9, 0.08, 0.9, PLANK, table.at(0, 0.78, 0));
  for (const z of [-0.7, 0.7]) parts.box(1.9, 0.08, 0.3, PLANK, table.at(0, 0.45, z));
  for (const x of [-0.7, 0.7]) parts.box(0.08, 0.8, 1.8, DARK, table.at(x, 0.4, 0));
  obstacles.push({ ...table.local(0, 0), halfX: 1, halfZ: 1, rotation: table.rotation, radius: 0 });

  // A child with a kite, standing beside the table and facing down the wind, the line in one hand held up.
  const flier = top(8.2, -3.1);
  const downwind = FOOTHILLS.along(0.35, 0.94);
  const child = {
    build: 'youngster',
    jacket: '#3f8f5a',
    shirt: true,
    sleeves: 'short',
    trousers: '#3d5f8a',
    shorts: true,
    headgear: 'cap',
    hat: '#d2492f',
    pose: POSES.kite,
  };
  const stood = { ...flier, y: terrainHeight(flier.x, flier.z), ry: Math.atan2(downwind[0], downwind[1]) };
  const hand = inPlace(handsOfPerson(child).r, stood);
  yield 'footlookout';
  place(parts, person(child), stood);
  obstacles.push({ ...flier, radius: 0.4 });
  group.add(parts.mesh());

  // The kite, a diamond with a tail, rocking gently on its line.
  const kite = new THREE.Mesh(
    new PartsBuilder()
      .box(0.9, 0.9, 0.04, '#d2492f', { rz: Math.PI / 4 })
      .box(0.5, 0.5, 0.045, '#f0c030', { rz: Math.PI / 4 })
      .box(0.05, 0.6, 0.05, '#f1ece0', { y: -0.9 })
      .box(0.2, 0.08, 0.07, '#2f6fb0', { y: -1.2 })
      .box(0.05, 0.6, 0.05, '#f1ece0', { y: -1.55 })
      .box(0.2, 0.08, 0.07, '#3f8f5a', { y: -1.9 })
      .geometry(),
    vertexColorMaterial,
  );
  group.add(kite);
  const line = new THREE.Mesh(
    new PartsBuilder().box(0.03, 0.03, 1, '#f1ece0', { z: 0.5 }).geometry(),
    vertexColorMaterial,
  );
  group.add(line);
  // The hare, sitting up beside the track on its way up the hill.
  const way = FOOTHILLS.tracks.view;
  const where = way.offset(way.length - 95, 5.5);
  const sitting = standingShape(animalKit('hare'), { scale: 1.12 });
  const hare = new THREE.Mesh(sitting, critterMaterial(sitting));
  hare.position.set(where.x, terrainHeight(where.x, where.z), where.z);
  hare.rotation.y = Math.atan2(-(way.at(way.length - 95).x - where.x), way.at(way.length - 95).z - where.z) + 1.2;
  hare.castShadow = true;
  group.add(hare);

  const aim = new THREE.Vector3();
  const tool = {
    update(time) {
      const sway = Math.sin(time * 0.5);
      const reach = 24 + sway * 3;
      kite.position.set(
        hand.x + downwind[0] * reach,
        hand.y + 15 + Math.sin(time * 0.37) * 1.5,
        hand.z + downwind[1] * reach,
      );
      kite.rotation.set(0.2 * sway, Math.atan2(downwind[0], downwind[1]), 0.25 * Math.sin(time * 0.9), 'YXZ');
      aim.copy(kite.position).sub(new THREE.Vector3(hand.x, hand.y, hand.z));
      line.position.set(hand.x, hand.y, hand.z);
      line.scale.z = aim.length();
      line.lookAt(kite.position);
    },
  };
  // The kite is put out on its line now, so the landmark's reach is where it stands.
  tool.update(0);
  return tool;
}
