import assert from 'node:assert/strict';
import './dom.js';
import * as THREE from 'three';
import { bentCorner, createBeasts, gatherBeasts } from '../src/world/landmarks/savanna-beasts.js';
import { BITES } from '../src/world/landmarks/savanna-herd.js';
import { SAVANNA } from '../src/world/savanna.js';
import { testsOf } from './openland.js';

const test = testsOf(SAVANNA);

/** How long the longest side of each triangle of a skin is, as `corner` places its corners. */
function sidesOf(geometry, corner) {
  const [a, b, c] = [0, 0, 0].map(() => new THREE.Vector3());
  const count = geometry.index?.count ?? geometry.attributes.position.count;
  const at = i => geometry.index?.getX(i) ?? i;
  const sides = [];
  for (let i = 0; i < count; i += 3) {
    corner(at(i), a);
    corner(at(i + 1), b);
    corner(at(i + 2), c);
    sides.push(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)));
  }
  return sides;
}

test('a grazing zebra or wildebeest has its muzzle at the grass, and nothing of its skin is torn by it', () => {
  for (const [name, [neck, head]] of Object.entries(BITES)) {
    gatherBeasts();
    const made = createBeasts(new THREE.Group(), name, 1, { gait: 'still', most: 1, low: [neck, head] });
    const [one] = made.beasts;
    one.y = 0;
    one.size = 1;
    one.bend[made.joint.neck * 3] = neck;
    one.bend[made.joint.head * 3] = head;
    made.update(0, { x: 0, z: 0 });
    const { geometry } = made.meshes[0];
    const { position } = geometry.attributes;
    const before = sidesOf(geometry, (i, into) => into.fromBufferAttribute(position, i));
    const ofHead = made.kit.order.indexOf(made.joint.head);
    let lowest = Infinity;
    const after = sidesOf(geometry, (i, into) => {
      bentCorner(geometry, i, into);
      if (Math.abs(geometry.attributes.joint.getX(i) - ofHead) < 0.01) lowest = Math.min(lowest, into.y);
    });
    after.forEach((long, i) =>
      assert.ok(long < before[i] + 0.36, `${name}: ${before[i]} m of skin drawn out to ${long}`),
    );
    assert.ok(lowest < 0.42 && lowest > -0.05, `${name}'s muzzle is ${lowest.toFixed(2)} m up`);
  }
});

test('two herds of one kind bend each by its own numbers', () => {
  gatherBeasts();
  const group = new THREE.Group();
  const [a, b] = [1, 2].map(() => createBeasts(group, 'zebra', 3, { most: 2 }));
  const rows = [a, b].flatMap(herd => [...herd.meshes[0].geometry.attributes.row.array]);
  assert.equal(new Set(rows).size, 4);
});
