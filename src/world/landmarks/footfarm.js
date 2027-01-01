// The farm in the foothills: a yard of four sides, with a house at the back, a shingled barn with its great
// doors open on one side, a whitewashed byre on the other and a gate arch in front, and room in the middle for
// the lorry to drive in and turn. A dung heap, a goat on a round bale, a hand pump, a trailer, a farmer, a cat
// and hens (see chickens.js) are about it; a fenced paddock with a trough and a hay rack lies a little way off
// for the horses, and a pen with a house for three pigs (see herds.js) lies behind the barn. The buildings are
// models made in Blender (see farmbuildings.js and villagehouses.js).
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS, FOOTWORK } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { createFences } from '../fences.js';
import { mudGeometry, wet } from '../mudhole.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { tiledRoofGeometry } from './house.js';
import { sweep } from './timber.js';
import { heaped, point, timber } from './yardkit.js';
import { farmBuilding, roundBale, within } from './farmbuildings.js';
import { farmHouse } from './villagehouses.js';
import { POSES } from '../people.js';
import { catSitting, handsOfPerson, person, place, standingAnimal } from './footfolk.js';

const STONE = '#9a978a';
const WOOD = '#8d7a5c';
const HAY = '#d9c071';
const STRAW = [HAY, '#cdb261', '#e0ca80', '#c2a655'];
const OAK = '#6f5238';
const BOARD = '#e0d4b8';

/**
 * The gate arch in `frame`: two plastered pillars on feet of stone, and across them an oak beam with
 * braces under it and a small tiled roof along it to keep the rain off.
 */
function gateway(parts, frame) {
  for (const side of [-1, 1]) {
    const x = side * 4.2;
    parts.box(0.98, 1.0, 0.98, STONE, frame.at(x, 0.1, 0));
    parts.box(0.8, 3.1, 0.8, '#e9d9b0', frame.at(x, 1.95, 0));
    // Corner stones, long and short by turns, and a cap.
    for (let k = 0; k < 6; k++) {
      for (const cx of [-1, 1])
        for (const cz of [-1, 1]) {
          const [w, d] = (k + (cx * cz > 0 ? 1 : 0)) % 2 ? [0.3, 0.2] : [0.2, 0.3];
          parts.box(
            w,
            0.36,
            d,
            k % 3 ? '#aca797' : '#9f9a8a',
            frame.at(x + cx * (0.412 - w / 2), 0.82 + k * 0.42, cz * (0.412 - d / 2)),
          );
        }
    }
    parts.box(1.06, 0.16, 1.06, '#b3ad9d', frame.at(x, 3.42, 0));
    // Braces up from the pillar to the beam, and one either way across it to carry the eaves.
    timber(parts, frame, [side * 3.82, 2.72, 0], [side * 2.95, 3.55, 0], [0.16, 0.16], OAK, side);
    timber(parts, frame, [x, 3.95, -0.62], [x, 3.95, 0.62], [0.16, 0.16], OAK, side + 3);
  }
  timber(parts, frame, [-4.85, 3.68, 0], [4.85, 3.68, 0], [0.34, 0.36]);
  timber(parts, frame, [-4.95, 4.38, 0], [4.95, 4.38, 0], [0.12, 0.16]);
  for (let k = -3; k <= 3; k++) timber(parts, frame, [k * 1.4, 3.8, 0], [k * 1.4, 4.36, 0], [0.14, 0.14], OAK, k);
  // The roof lies along the beam, its eaves out over either side.
  parts.add(
    tiledRoofGeometry(0.9, 9.4, 4.12, 4.5, {
      overhang: 0.28,
      thickness: 0.08,
      courses: 3,
      pieces: 15,
      ridgeTiles: 16,
      tones: ['#a5503c', '#b05a44', '#984735', '#aa5540'],
      trim: OAK,
      gutter: '#7d6a50',
      pick: (course, piece) => Math.abs(Math.sin(course * 12.9 + piece * 78.2)),
    }),
    null,
    frame.at(0, 0, 0, { ry: frame.rotation + Math.PI / 2 }),
  );
}

/** The dung heap in `frame`: dark and lumpy, straw forked over it, inside a low wall of boards on two sides, a fork stuck in it. */
function dungHeap(parts, frame) {
  parts.add(
    heaped(5, ['#4c3827', '#5a4430', '#6a5236', '#86703f'], 3),
    null,
    frame.at(0, 0.1, 0, { sx: 1.6, sy: 1.02, sz: 1.5 }),
  );
  for (let k = 0; k < 14; k++) {
    const [a, r] = [k * 2.4, 0.5 + (k % 5) * 0.28];
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const y = 0.1 + 1.02 * Math.sqrt(1 - (r / 1.62) ** 2);
    parts.add(
      sweep(
        [point(frame, x - 0.16, y, z), point(frame, x, y + 0.09, z + 0.04), point(frame, x + 0.2, y - 0.02, z + 0.1)],
        { radius: 0.02, sides: 3, color: '#cdb86e' },
      ),
    );
  }
  timber(parts, frame, [0.55, 0.7, 0.35], [0.95, 2.15, 0.75], [0.05, 0.05], '#a58a64');
}

/** The farm trailer in `frame`, its drawbar to the back (-Z): plank sides between stakes on an iron frame, two tyred wheels, and hay left in it. */
function hayTrailer(parts, frame) {
  const { at } = frame;
  for (const x of [-0.6, 0.6]) timber(parts, frame, [x, 0.72, -2.05], [x, 0.72, 2.05], [0.12, 0.16], '#39423c');
  parts.box(2.2, 0.08, 4, '#7d6a4c', at(0, 0.85, 0));
  for (let k = 0; k < 3; k++) {
    const y = 1.0 + k * 0.24;
    for (const side of [-1, 1])
      timber(
        parts,
        frame,
        [side * 1.08, y, -2.02],
        [side * 1.08, y, 2.02],
        [0.05, 0.21],
        k === 1 ? '#527d4c' : '#4a7446',
        k + side,
      );
    for (const end of [-1, 1])
      timber(
        parts,
        frame,
        [-1.05, y, end * 2.0],
        [1.05, y, end * 2.0],
        [0.05, 0.21],
        k === 1 ? '#527d4c' : '#4a7446',
        k + end,
      );
  }
  for (const side of [-1, 1])
    for (const z of [-1.95, -0.65, 0.65, 1.95])
      timber(parts, frame, [side * 1.13, 0.78, z], [side * 1.13, 1.68, z], [0.07, 0.09], '#33502f', z);
  parts.add(heaped(11, STRAW, 2), null, at(0, 1.42, 0.15, { sx: 0.98, sy: 0.62, sz: 1.75 }));
  for (const x of [-1.24, 1.24]) {
    parts.add(
      new THREE.TorusGeometry(0.45, 0.17, 8, 18),
      '#2c302e',
      at(x, 0.62, 0.4, { ry: frame.rotation + Math.PI / 2, sz: 0.85 }),
    );
    parts.add(new THREE.CylinderGeometry(0.33, 0.33, 0.16, 14), '#b8573d', at(x, 0.62, 0.4, { rz: Math.PI / 2 }));
    parts.add(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 8), '#39423c', at(x, 0.62, 0.4, { rz: Math.PI / 2 }));
  }
  timber(parts, frame, [0, 0.62, 0.4], [0.001, 0.62, 0.41], [2.2, 0.1], '#39423c');
  timber(parts, frame, [-0.55, 0.7, -2.0], [0, 0.6, -3.9], [0.09, 0.12], '#39423c');
  timber(parts, frame, [0.55, 0.7, -2.0], [0, 0.6, -3.9], [0.09, 0.12], '#39423c', 2);
  timber(parts, frame, [0, -0.1, -3.6], [0, 0.62, -3.6], [0.08, 0.08], '#39423c', 3);
}

/** A frame at the middle of `spot`'s local (lx, lz), turned to `rotation`, standing on the ground there. */
const turned = (frame, lx, lz, rotation) => framer({ ...frame.local(lx, lz), rotation });

/** Builds it all at once (see footFarmSlices). */
export const buildFootFarm = (group, obstacles) => runToEnd(footFarmSlices(group, obstacles));

/** Builds the farm, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* footFarmSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.03 });
  const yard = framer(FOOTHILLS.farm);
  const { rotation } = yard;
  const box = (frame, lx, lz, halfX, halfZ) => ({
    ...frame.local(lx, lz),
    halfX,
    halfZ,
    rotation: frame.rotation,
    radius: 0,
  });

  // The house at the back, facing into the yard: one of the villages'.
  const house = within(yard, 0, -16);
  const chimney = farmHouse(parts, obstacles, house, { kind: 'eaves', walls: '#e9d9b0', roof: '#a5503c' });

  yield 'farm';
  // The barn on the east side, its great doors open onto the yard.
  farmBuilding(parts, obstacles, within(yard, 17.5, -2, -Math.PI / 2), 'shinglebarn');

  yield 'farm';
  // The byre on the west side, and two bales by it, one with a goat standing on it.
  farmBuilding(parts, obstacles, within(yard, -15.5, 1, Math.PI / 2), 'byre');
  roundBale(parts, obstacles, yard, [-14.4, 5.1, 0.1]);
  roundBale(parts, obstacles, yard, [-16, 5.2, -0.1]);
  const top = yard.at(-14.4, 0, 5.1);
  const goat = {
    x: top.x,
    y: yard.ground(-14.4, 5.1) + 1.35,
    z: top.z,
    facing: [Math.cos(rotation), -Math.sin(rotation)],
  };
  yield 'farm';
  group.add(standingAnimal('goat', '#e8e2d4', goat));

  yield 'farm';
  // The gate arch in front, wide enough and high enough for the lorry.
  const arch = turned(yard, 0, 13.5, rotation);
  gateway(parts, arch);
  for (const x of [-4.2, 4.2]) obstacles.push({ ...arch.local(x, 0), radius: 0.55 });

  yield 'farm';
  // A dung heap by the byre, a hand pump by the barn, and a trailer left at the byre's other end.
  const heap = turned(yard, -14.2, 7.9, rotation);
  dungHeap(parts, heap);
  obstacles.push({ ...yard.local(-14.2, 7.9), radius: 1.7 });
  const pump = building('handpump');
  if (pump) {
    const well = yard.local(11.66, 1);
    pump.add(parts, { ...well, y: yard.ground(11.66, 1), ry: rotation - Math.PI / 2 });
    obstacles.push({ ...well, radius: 0.64 });
  }
  const trailer = turned(yard, -15.2, -4.7, rotation + 0.1);
  yield 'farm';
  hayTrailer(parts, trailer);
  obstacles.push(box(trailer, 0, 0, 1.3, 2.2));

  yield 'farm';
  // The farmer by the door with a pail, and the cat on the bench.
  const farmer = yard.local(-1.1, -11.7);
  const dressed = {
    jacket: '#6b8e4e',
    shirt: true,
    braces: '#5b4636',
    trousers: '#5a5246',
    boots: '#3f4a3a',
    hat: '#5b4636',
    hairstyle: 'bald',
    beard: true,
    hair: '#9c9993',
    pose: POSES.pail,
  };
  const grip = handsOfPerson(dressed).r;
  place(parts, person(dressed).box(0.26, 0.28, 0.26, '#8e9ea0', { x: grip.x, y: grip.y - 0.2, z: grip.z }), {
    ...farmer,
    y: yard.ground(-1.1, -11.7),
    ry: rotation,
  });
  obstacles.push({ ...farmer, radius: 0.4 });
  // The cat is on the bench by the door, which the house's model has.
  catSitting(parts, house.at(2.3, 0.5, 3.72, { ry: rotation + 0.4 }));

  yield 'farm';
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
  const across = Math.PI / 2 - toYard;
  const drink = framer({
    x: paddock.x + Math.cos(toYard) * 11.4,
    z: paddock.z + Math.sin(toYard) * 11.4,
    rotation: across,
  });
  farmBuilding(parts, obstacles, drink, 'stonetrough');
  // The rack: hay between two slanting sides of rails, on crossed legs.
  const rack = framer({ x: paddock.x - Math.cos(toYard) * 11, z: paddock.z - Math.sin(toYard) * 11, rotation: across });
  for (const x of [-1.15, 1.15])
    for (const lean of [-1, 1])
      timber(parts, rack, [x, -0.2, -lean * 0.36], [x, 1.78, lean * 0.46], [0.1, 0.1], WOOD, x + lean);
  for (const lean of [-1, 1]) {
    for (const [y, z] of [
      [0.82, 0.07],
      [1.7, 0.43],
    ])
      timber(parts, rack, [-1.3, y, lean * z], [1.3, y, lean * z], [0.07, 0.09], WOOD, y);
    for (let k = -4; k <= 4; k++)
      timber(parts, rack, [k * 0.25, 0.82, lean * 0.07], [k * 0.25, 1.7, lean * 0.43], [0.035, 0.035], WOOD, k);
    yield 'farm';
  }
  parts.add(heaped(14, STRAW, 2), null, rack.at(0, 1.42, 0, { sx: 1.14, sy: 0.72, sz: 0.36 }));
  obstacles.push(box(rack, 0, 0, 1.3, 0.45));

  yield 'farm';
  // The sty by the barn: churned mud, and the pigs' house at the back of it.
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
  farmBuilding(parts, obstacles, within(framer({ x: sty.x, z: sty.z, rotation }), 0, -3.1), 'pigsty');
  obstacles.push(...fences.obstacles);

  yield 'farm';
  group.add(parts.mesh(), fences.mesh());
  yield 'farm';
  if (!chimney) return { update: () => {} };
  const smoke = createSmoke(group, chimney, { rise: 7, size: 0.45 });
  // The smoke is put up now, so the landmark's reach is where it stands.
  smoke.update(0);
  return { update: time => smoke.update(time) };
}
