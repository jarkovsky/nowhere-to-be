import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { GRAVEL, PAVED } from '../src/world/layout.js';
import { createPath } from '../src/world/path.js';
import { piecesOf, ribbonGeometry } from '../src/world/scenery.js';

/** The outermost corners of the first or the last row of points of a strip that is `across` points wide. */
const corners = (geometry, across, last) => {
  const { position } = geometry.attributes;
  const row = last ? position.count - across : 0;
  return [row, row + across - 1].map(i => [position.getX(i), position.getZ(i)]);
};

test('a way that goes on from the end of another begins on the very line that one ends on, however they turn', () => {
  for (const turn of [0, 0.43, -0.8]) {
    const [there, on] = [
      createPath([
        [0, 60],
        [0, 30],
        [0, 0],
      ]),
      createPath([
        [0, 0],
        [-Math.sin(turn) * 30, -Math.cos(turn) * 30],
        [-Math.sin(turn) * 60, -Math.cos(turn) * 60],
      ]),
    ];
    const [last, first] = [there.samples.at(-1), on.samples[0]];
    const one = ribbonGeometry(there, 3.4, '#ffffff', { joins: { ...first, end: true } });
    const other = ribbonGeometry(on, 3.4, '#ffffff', { joins: last });
    const [ends, begins] = [corners(one, 5, true), corners(other, 5, false)];
    ends.forEach((at, k) => {
      const apart = Math.hypot(at[0] - begins[k][0], at[1] - begins[k][1]);
      assert.ok(apart < 0.01, `${apart.toFixed(2)} m between them, turning ${turn}`);
    });
    // Neither is any narrower for it: the line is as much longer as they turn.
    const wide = Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1]);
    const bend = Math.acos(first.dx * last.dx + first.dz * last.dz);
    assert.ok(Math.abs(wide * Math.cos(bend / 2) - 6.8) < 0.01, `${wide.toFixed(2)} m across`);
  }
});

test('a road laid in pieces has no gap between two of them, nor where the ends of one that runs round meet', () => {
  let round = 0;
  for (const path of [...PAVED, ...GRAVEL]) {
    const pieces = piecesOf(path);
    const { samples, closed } = path;
    if (closed && pieces.length > 1) round++;
    for (let i = 0; i < samples.length - (closed ? 0 : 1); i++) {
      const [here, next] = [samples[i], samples[(i + 1) % samples.length]];
      assert.ok(
        pieces.some(outside => !outside(here.s) && !outside(next.s)),
        `nothing lies between ${here.s.toFixed(1)} m and ${next.s.toFixed(1)} m of the road at ${here.x.toFixed(0)}, ${here.z.toFixed(0)}`,
      );
    }
  }
  assert.ok(round >= 2, `${round} roads run round in more than one piece`);
});
