// What makes the northwoods' ways rough: half-sunk logs laid side by side where the track goes over the
// peat above the beavers' pond, and flat worn stones in the ground up along the ridge and by the rapids.
// All of them are low enough for any wheel to ride over, and the car feels each one.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { PartsBuilder } from '../build.js';
import { NORTHWOODS } from '../northwoods.js';
import { boulderGeometry, rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { logGeometry } from './forestkit.js';

const wayOf = id => NORTHWOODS.ways.find(way => way.id === `northwoods-${id}`).path;

/** Where the corduroy lies: along the loop, between these two points of it. */
const CORDUROY = { from: [884, -2746], to: [934, -2763] };
const APART = 0.48;

export function* layCorduroy(group, kit) {
  const loop = wayOf('loop');
  const [from, to] = [CORDUROY.from, CORDUROY.to].map(([x, z]) => loop.nearest(x, z).s).sort((a, b) => a - b);
  const random = createRandom(7979);
  const tones = [
    ['#6f6252', '#a99a7c'],
    ['#7c6e5a', '#b0a183'],
    ['#5f5446', '#9c8d70'],
  ];
  const parts = new PartsBuilder();
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  let k = 0;
  for (let s = from; s < to; s += APART) {
    const p = loop.offset(s, (random() - 0.5) * 0.35);
    const length = 3.7 + random() * 0.5;
    const radius = 0.15 + random() * 0.03;
    const geometry = logGeometry(length, radius, ...tones[k % 3], 8);
    yield 'corduroy';
    const across = Math.atan2(p.dx, p.dz) + (random() - 0.5) * 0.08;
    // Each lies as the ground does under its two ends, with a hand's breadth of it showing.
    const [ax, az] = [Math.cos(across) * 1.7, -Math.sin(across) * 1.7];
    const [left, right] = [terrainHeight(p.x - ax, p.z - az), terrainHeight(p.x + ax, p.z + az)];
    dummy.position.set(p.x, (left + right) / 2 - radius + 0.1, p.z);
    dummy.rotation.set(0, across, Math.atan2(right - left, 3.4));
    dummy.updateMatrix();
    const solid = geometry.clone();
    solid.deleteAttribute('color');
    solid.setIndex(Array.from({ length: solid.attributes.position.count }, (_, i) => i));
    kit.placeBoulder(solid, dummy.matrix.elements);
    parts.parts.push(geometry.applyMatrix4(dummy.matrix));
    if (++k % 12 === 0) yield 'corduroy';
  }
  group.add(parts.mesh({ castShadow: false }));
}

/** Stones worn flat in the ground of a way: `count` between `from` and `to` metres along it, on and beside the wheels' lines. */
function* sunkStones(kit, items, shapes, path, from, to, count, random) {
  const dummy = new THREE.Object3D();
  for (let k = 0; k < count; k++) {
    const s = from + ((k + random() * 0.8) / count) * (to - from);
    const p = path.offset(s, (random() < 0.5 ? -1 : 1) * (0.35 + random() * 1.1));
    const wide = 0.42 + random() * 0.5;
    const shape = Math.floor(random() * shapes.length);
    const top = shapes[shape].boundingBox.max.y;
    // Low domes, showing four to nine centimetres.
    const tall = 0.26;
    dummy.position.set(p.x, terrainHeight(p.x, p.z) + 0.045 + random() * 0.045 - top * tall, p.z);
    dummy.rotation.set(0, random() * 6.3, 0);
    dummy.scale.set(wide * 1.3, tall, wide);
    dummy.updateMatrix();
    items.push({ matrix: dummy.matrix.clone(), shape, color: new THREE.Color().setScalar(0.82 + random() * 0.25) });
    kit.placeBoulder(shapes[shape], dummy.matrix.elements);
    if (k % 12 === 11) yield 'sunk stones';
  }
}

export function* layStones(kit) {
  const random = createRandom(7993);
  const shapes = [31, 34].map(seed => boulderGeometry(seed, { detail: 1, moss: 0.15 }));
  for (const shape of shapes) shape.computeBoundingBox();
  yield 'sunk stones';
  const items = [];
  const [ridge, rapids] = [wayOf('ridge'), wayOf('rapids')];
  yield* sunkStones(kit, items, shapes, ridge, 62, 150, 34, random);
  yield* sunkStones(kit, items, shapes, ridge, ridge.length - 150, ridge.length - 70, 26, random);
  yield* sunkStones(kit, items, shapes, rapids, 36, 110, 24, random);
  yield* kit.scatter.addSlices({ geometry: shapes, near: 90, shadows: false, material: rockMaterial, items });
  yield 'sunk stones';
}
