import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OUTER_ROAD, PAVED } from '../src/world/layout.js';
import { gravelRoad } from '../src/world/scenery.js';

test('the outer road keeps its gravel where asphalt roads set out from it', () => {
  const joining = PAVED.filter(road => OUTER_ROAD.isNear(road.at(0).x, road.at(0).z, 1));
  assert.ok(joining.length >= 4, `only ${joining.length} asphalt roads set out from it`);
  const points = gravelRoad(OUTER_ROAD).flatMap(({ geometry }) => {
    const { array } = geometry.getAttribute('position');
    return Array.from({ length: array.length / 3 }, (_, i) => [array[i * 3], array[i * 3 + 2]]);
  });
  for (const road of joining) {
    const { s } = OUTER_ROAD.nearest(road.at(0).x, road.at(0).z);
    for (let along = -9; along <= 9; along += 1.5) {
      const { x, z } = OUTER_ROAD.at(s + along);
      const gap = Math.min(...points.map(p => Math.hypot(p[0] - x, p[1] - z)));
      assert.ok(gap < 1.6, `no gravel ${gap.toFixed(1)} m round ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
});
