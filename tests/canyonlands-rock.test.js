// The canyonlands' walls, domes, trees and paintings: whole shapes of finite numbers, faced outwards, that take little time to build.
import assert from 'node:assert/strict';
import { CANYONLANDS } from '../src/world/canyonlands.js';
import { BEDS } from '../src/world/landmarks/canyonlands-beds.js';
import { muralGeometry, spiralGeometry } from '../src/world/landmarks/canyonlands-paintings.js';
import { JUNIPER_KINDS, cottonwoodGeometry, juniperGeometry } from '../src/world/landmarks/canyonlands-plants.js';
import {
  domeGeometry,
  slotGeometry,
  wallGeometry,
  wallLine,
  wallSlices,
} from '../src/world/landmarks/canyonlands-rock.js';
import { testsOf } from './openland.js';

const test = testsOf(CANYONLANDS);

const RIM = [
  [-60, 4],
  [-20, -6],
  [10, 5],
  [50, 0],
];
const ROUND = Array.from({ length: 9 }, (_, i) => [
  Math.sin((i / 9) * Math.PI * 2) * 22,
  Math.cos((i / 9) * Math.PI * 2) * 17,
]);
const triangles = geometry => geometry.attributes.position.count / 3;

function sound(geometry, name) {
  for (const key of ['position', 'normal', 'color']) {
    const { array } = geometry.attributes[key];
    assert.ok(array.length > 0 && array.every(Number.isFinite), `${name} has a ${key} that is no number`);
  }
  const { array } = geometry.attributes.normal;
  for (let i = 0; i < array.length; i += 3) {
    assert.ok(
      Math.abs(Math.hypot(array[i], array[i + 1], array[i + 2]) - 1) < 1e-3,
      `${name} has a normal of no length`,
    );
  }
}

/** How much a closed shape holds, from its faces: more than nothing if they face outwards. */
function volume({ attributes: { position } }) {
  let sum = 0;
  const { array: p } = position;
  for (let i = 0; i < p.length; i += 9) {
    sum +=
      p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) -
      p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) +
      p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  }
  return sum / 6;
}

test('a line knows which way is out of the rock', () => {
  // Along +X the open air, to the right of the way, is to +Z.
  const [x, , ox, oz] = wallLine([
    [0, 0],
    [40, 0],
  ]).at(20);
  assert.ok(Math.abs(x - 20) < 1e-6 && Math.abs(ox) < 1e-6 && oz > 0.99);
  for (const points of [ROUND, [...ROUND].reverse()]) {
    const line = wallLine(points, true);
    for (let s = 0; s < line.length; s += 9) {
      const [px, pz, outX, outZ] = line.at(s);
      assert.ok(px * outX + pz * outZ > 0, 'out is away from the middle, whichever way round it is given');
    }
  }
});

test('walls stand with their beds level, wherever they are', () => {
  const near = wallGeometry({ line: RIM, seed: 3 });
  sound(near, 'the rim');
  const tops = BEDS.map(([top]) => top).filter(top => top > 8 && top < 38);
  for (const seed of [3, 4]) {
    const heights = new Set();
    const { array } = wallGeometry({ line: RIM.map(([x, z]) => [x * 1.4 + seed, z]), seed }).attributes.position;
    for (let i = 1; i < array.length; i += 3) heights.add(Math.round(array[i] * 100) / 100);
    for (const top of tops) assert.ok(heights.has(top), `no line at ${top} m`);
  }
});

test('the far shape of a wall is much smaller and as high', () => {
  const spec = { line: ROUND, closed: true, top: 58, round: 0.1, ledge: 0.4, rubble: 1, steps: 4, seed: 5 };
  const [near, far] = [wallGeometry(spec), wallGeometry({ ...spec, plain: true })];
  sound(near, 'a butte');
  sound(far, 'a far butte');
  assert.ok(volume(near) > 0 && volume(far) > 0, 'its faces look outwards');
  assert.ok(Math.abs(volume(far) / volume(near) - 1) < 0.12, 'both fill the same room');
  assert.ok(triangles(far) < triangles(near) / 4);
  for (const geometry of [near, far]) geometry.computeBoundingBox();
  assert.ok(Math.abs(near.boundingBox.max.y - far.boundingBox.max.y) < 0.6);
});

test('an alcove goes in where it is put, with a level floor', () => {
  const alcove = { at: 55, wide: 28, low: 16, high: 27, deep: 9 };
  const { array } = wallGeometry({ line: RIM, seed: 3, alcoves: [alcove] }).attributes.position;
  const line = wallLine(RIM);
  const [x, z, ox, oz] = line.at(alcove.at);
  let deepest = 0;
  for (let i = 0; i < array.length; i += 3) {
    if (Math.abs(array[i + 1] - 18.2) > 0.1 || Math.hypot(array[i] - x, array[i + 2] - z) > 14) continue;
    deepest = Math.min(deepest, (array[i] - x) * ox + (array[i + 2] - z) * oz);
  }
  assert.ok(deepest < -8 && deepest > -10, `${deepest} m deep`);
});

test('a wall is built in short slices', () => {
  const slices = wallSlices({ line: RIM.map(([x, z]) => [x * 4, z * 3]), seed: 3 });
  let count = 0;
  while (!slices.next().done) count++;
  assert.ok(count > 12, `${count} slices`);
});

test('the slot, the domes, the trees and the paintings are whole', () => {
  for (const facing of [1, -1]) sound(slotGeometry({ line: RIM, facing }), 'the slot');
  for (const plain of [false, true]) {
    const dome = domeGeometry({ plain });
    sound(dome, 'a dome');
    assert.ok(volume(dome) > 0);
  }
  for (const distance of ['near', 'mid', 'far']) {
    for (const kind of JUNIPER_KINDS) sound(juniperGeometry(kind, distance), `a ${kind} juniper`);
    sound(cottonwoodGeometry(distance), 'a cottonwood');
  }
  assert.ok(triangles(juniperGeometry('bushy', 'far')) < 160 && triangles(cottonwoodGeometry('far')) < 220);
  sound(muralGeometry(), 'the painted wall');
  sound(spiralGeometry(), 'the noon spiral');
});
