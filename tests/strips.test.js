// The strips of the roads and tracks say in the fourth number of their colours how grassy the ground beside them is, and those on a
// land's own rock, which takes up more light at night, say so with a number below 0 (see ribbonGeometry in scenery.js).
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { runToEnd } from '../src/core/slices.js';
import { letGoOfShades } from '../src/world/build.js';
import { FAR_LANDS, pastBorder } from '../src/world/farlands.js';
import { buildScenery, wornColumns } from '../src/world/scenery.js';
import { waySlices } from '../src/world/wayside.js';

/** The colours of every strip under `root`, four numbers a corner, as the graphics card gets them. */
function coloursUnder(root) {
  const strips = [];
  root.traverse(({ geometry }) => geometry?.attributes.verge && strips.push(geometry));
  const colours = strips.map(({ attributes }) => attributes.color.array.slice());
  letGoOfShades(root);
  strips.forEach(({ attributes: { color } }, k) => {
    // Kept in short, but in numbers that go below 0 (see inHalves in build.js).
    const wrong = colours[k].findIndex((value, i) => {
      const now = THREE.DataUtils.fromHalfFloat(color.array[i]);
      return !(Math.abs(now - value) < 0.001 && now < 0 === value < 0 && now <= -1 === value <= -1);
    });
    assert.equal(wrong, -1);
  });
  return colours;
}

/** The strips of `ways`, with grass beside them here and there. */
const laid = ways =>
  coloursUnder(
    new THREE.Group().add(
      ...ways.flatMap(way => runToEnd(waySlices(way, { groundAt: (x, z) => Math.max(0, Math.sin(x / 9)) }))),
    ),
  );
const fourths = colours => colours.flatMap(array => Array.from(array).filter((_, i) => i % 4 === 3));

test('no strip of the world inside the border is on the rock of a far land', () => {
  const scene = new THREE.Scene();
  buildScenery(scene);
  const all = coloursUnder(scene);
  assert.ok(all.length > 50, `all of them are there: ${all.length}`);
  for (const array of all) for (let i = 3; i < array.length; i += 4) assert.ok(array[i] >= 0);
});

test('a strip is marked only where its land has rock of its own, and nothing else of it is changed by that', () => {
  for (const { id, ways } of FAR_LANDS) {
    const [as, plain] = [
      laid(ways),
      laid(ways.map(way => ({ ...way, tones: way.tones && { ...way.tones, ownRock: false } }))),
    ];
    assert.ok(Math.min(...new Set(fourths(plain))) === 0, id);
    if (!ways.some(({ tones }) => tones?.ownRock)) {
      assert.deepEqual(as, plain, id);
      continue;
    }
    assert.ok(new Set(fourths(as)).has(-1) && Math.max(...new Set(fourths(as))) === -1, id);
    as.forEach((array, k) =>
      array.forEach((value, i) => {
        assert.ok(i % 4 === 3 ? Math.abs(value + 1 + plain[k][i]) < 1e-6 : value === plain[k][i], id);
      }),
    );
  }
});

test('where the ground folds beside a way of the highlands its strip frays inwards, and no other land has it so', () => {
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  let gaps = 0;
  for (const { id, ways } of FAR_LANDS) {
    for (const way of ways) {
      assert.equal(!!way.tones?.inward, id === 'highlands', way.id);
      if (id !== 'highlands') continue;
      const track = way.kind === 'track';
      const across = track ? 4 : wornColumns(way.half).length + 2;
      /** The points of its strips, a row across at a time: where each is, and how much of the way is left there. */
      const rowsOf = inward =>
        runToEnd(waySlices({ ...way, tones: { ...way.tones, inward } }, { groundAt: () => 0 })).flatMap(
          ({ geometry: { attributes } }) => {
            const { position, verge } = attributes;
            const point = i => [...position.array.slice(i * 3, i * 3 + 3), verge.getW(i)];
            return Array.from({ length: position.count / across }, (_, k) =>
              Array.from({ length: across }, (_, j) => point(k * across + j)),
            );
          },
        );
      const plain = rowsOf(false);
      const before = [null, null];
      rowsOf(true).forEach((row, k) => {
        const was = plain[k];
        assert.deepEqual(row.slice(2, -2), was.slice(2, -2), 'only its edges are laid another way');
        [
          [0, 1, 2],
          [across - 1, across - 2, across - 3],
        ].forEach(([outer, edge, next], side) => {
          const last = before[side];
          before[side] = null;
          // On the old road it turns off from it has none, as it lies on another way there.
          if (row[outer][3]) {
            assert.ok(!pastBorder(row[outer][0], row[outer][2]), `${way.id}: an edge that doesn't fray`);
            return;
          }
          gaps += was[outer][3];
          assert.ok(flat(row[outer], row[edge]) > (track ? 0.07 : 0.3), `${way.id}: too narrow to fray`);
          assert.ok(
            flat(row[edge], row[next]) > 0.02 && flat(row[outer], was[edge]) < flat(was[outer], was[edge]) + 1e-4,
          );
          // How far out it goes changes little by little, so that its edge has no bites in it.
          const out = flat(row[outer], was[edge]);
          before[side] = { at: row[edge], out };
          if (last && flat(last.at, row[edge]) < 2)
            assert.ok(Math.abs(out - last.out) < 0.35, `${way.id}: a bite in its edge`);
        });
      });
    }
  }
  assert.ok(gaps > 150, `${gaps} of them`);
});
