import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { runToEnd } from '../src/core/slices.js';
import { heldBlocks } from '../src/world/landmarks/bedrock.js';
import { rockSlices } from '../src/world/landmarks/passes.js';
import { PASSES } from '../src/world/passes.js';
import { terrainHeight } from '../src/world/terrain.js';

/** The walls of a pass as they are laid: the corners of their stone, and the ledges things may grow on. */
function laid(pass) {
  const corners = [];
  const kit = {
    *stand(_name, build) {
      build({ add: mesh => mesh.geometry.attributes.position.array.forEach(v => corners.push(v)) });
    },
  };
  return { ledges: runToEnd(rockSlices(kit, pass)), corners };
}
const pass = id => PASSES.find(({ land }) => land.id === id);

test('the walls of a pass go all the way up unless it says how far, and are then as they always were, corner for corner', () => {
  for (const id of ['swamp', 'rainforest', 'northwoods', 'canyonlands']) {
    const one = pass(id);
    if (!one) continue;
    assert.equal(one.walled, undefined, id);
    const walls = laid(one);
    assert.ok(walls.corners.length > 10_000, id);
    // With an end to them so far off that it is never come to, not one block is another.
    const others = laid({ ...one, walled: 1e9 });
    // (Told by hand, as putting two walls into words where they differ would take minutes.)
    assert.equal(others.corners.length, walls.corners.length, id);
    assert.ok(
      walls.corners.every((v, i) => v === others.corners[i]),
      id,
    );
    assert.deepEqual(others.ledges, walls.ledges, id);
  }
});

test('the walls that are to end short of the top are whole by the road and thin out towards there', () => {
  for (const one of PASSES) {
    if (!one.walled) continue;
    const { road, walled, land } = one;
    const [some, all] = [laid(one), laid({ ...one, walled: undefined })];
    const out = ({ corners }) => {
      const bands = [0, 0, 0];
      for (let k = 0; k < corners.length; k += 9) {
        const { distance } = road.nearest(corners[k], corners[k + 2]);
        bands[distance < walled / 2 ? 0 : distance < walled ? 1 : 2]++;
      }
      return bands;
    };
    const [[low, middle], [lowAll, middleAll, highAll]] = [out(some), out(all)];
    assert.ok(highAll > 500, `the walls of the ${land.id} went further up`);
    assert.ok(low > lowAll * 0.9, `${low} of ${lowAll} faces low by the road`);
    assert.ok(middle > middleAll * 0.25 && middle < middleAll * 0.85, `${middle} of ${middleAll} faces further up`);
    // What grows on the ledges has only those that are left to stand on.
    assert.ok(some.ledges.length > 20 && some.ledges.length < all.ledges.length);
    for (const { at, out: from, side } of some.ledges) {
      const p = road.offset(at, side * from);
      const { distance } = road.nearest(p.x, p.z);
      assert.ok(distance < walled * 1.25, `a ledge ${distance.toFixed(0)} m from the road`);
    }
  }
});

test('no block of a wall is left alone or in the air when those round it go', () => {
  const block = (bed, from, to, more) => ({ side: 1, bed, from, to, whole: false, hangs: false, ...more });
  const row = [block(0, 0, 5), block(0, 5, 10), block(1, 1, 9)];
  const kept = (...blocks) => [...heldBlocks([...row, ...blocks])].slice(3);
  assert.equal(heldBlocks(row).size, 3, 'three that lie against each other hold');
  assert.deepEqual(kept(block(0, 10, 14)), [], 'one at the end of a row, touching one');
  assert.deepEqual(kept(block(6, 0, 5), block(6, 5, 10)), [], 'two on their own');
  assert.deepEqual(kept({ ...block(1, 9, 12), side: -1 }), [], 'one over on the other side of the road');
  const one = block(6, 0, 5, { whole: true });
  assert.deepEqual(kept(one), [one], 'where the wall is whole it is left as it is');
  const over = [block(2, 0, 5, { hangs: true }), block(2, 5, 9, { hangs: true })];
  assert.deepEqual(kept(...over), over, 'their feet off the ground, but on the bed under them');
  assert.deepEqual(
    kept(block(2, 0, 5), block(2, 5, 9), block(2, 9, 14, { hangs: true })).length,
    2,
    'nothing under it',
  );
});
