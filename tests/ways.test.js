// The ways a machine can drive to somewhere it must face a given way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { angleDelta, createRandom } from '../src/core/math.js';
import { createCourse } from '../src/core/standing.js';
import { waysTo } from '../src/core/ways.js';

test('every way ends where it should and facing as it should, and the shortest comes first', () => {
  const random = createRandom(5);
  for (let k = 0; k < 300; k++) {
    const [from, to] = [0, 1].map(() => ({
      x: random() * 40 - 20,
      z: random() * 40 - 20,
      heading: random() * 12 - 6,
    }));
    const ways = waysTo(from, to, 4);
    assert.ok(ways.length >= 2);
    ways.forEach(({ length, pieces }, i) => {
      const course = createCourse(from, pieces);
      const end = course.at(course.length);
      assert.ok(Math.abs(course.length - length) < 1e-6);
      assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < 1e-6, `${Math.hypot(end.x - to.x, end.z - to.z)} m out`);
      assert.ok(Math.abs(angleDelta(end.heading, to.heading)) < 1e-6);
      assert.ok(i === 0 || length >= ways[i - 1].length);
      assert.ok(length >= Math.hypot(from.x - to.x, from.z - to.z) - 1e-6);
    });
  }
});

test('straight on is straight on', () => {
  const [{ length, pieces }] = waysTo({ x: 0, z: 0, heading: 0 }, { x: 0, z: -12, heading: 0 }, 5);
  assert.ok(Math.abs(length - 12) < 1e-6);
  assert.equal(pieces.filter(piece => piece.ahead).length, 1);
});
