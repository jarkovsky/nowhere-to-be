// What it means for a far land to be closed (see OPEN in src/world/farlands.js): nothing of it is in the world,
// nor in anything that is fetched.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closedLands } from '../scripts/landpacks.mjs';
import { closedIds, keptModels, landIds, leftOut, whoNames } from '../scripts/modelpack.mjs';
import { ROUTES } from '../scripts/routes.mjs';
import { sources } from '../scripts/sources.mjs';
import { MAP_PLACES, mapPieces } from '../src/ui/mapart.js';
import { FILLED } from '../src/world/farbuild.js';
import * as LANDS from '../src/world/farlands.js';
import { LOOKOUTS, PLACES, insideFence } from '../src/world/layout.js';
import { heightField, isDriveable } from '../src/world/terrain.js';

const { FAR_LANDS, OPEN, farLandAt } = LANDS;
const root = fileURLToPath(new URL('..', import.meta.url));
const closed = Object.keys(OPEN)
  .filter(id => !OPEN[id])
  .map(id => LANDS[id.toUpperCase()]);
const skip = !closed.length && 'every land is open';

test('a closed land is nowhere in the world: no road, no ground, no place on the map and no stop', { skip }, () => {
  assert.equal(heightField.farRoads.length, FAR_LANDS.length);
  for (const land of closed) {
    const { id, road, border } = land;
    assert.ok(!FAR_LANDS.includes(land), id);
    assert.equal(FILLED[id], null);
    assert.equal(farLandAt(land.x, land.z), null);
    // The fence of the land its road would leave is whole, and the mountains behind it stand.
    for (let s = border - 60; s < road.length; s += 10) {
      const { x, z } = road.at(s);
      assert.ok(!insideFence(x, z) && !isDriveable(x, z), `${id} ${s} m along`);
    }
    for (const list of [PLACES, MAP_PLACES, mapPieces()]) assert.ok(!list.some(one => one.id === id), id);
    for (const { x, z } of LOOKOUTS) assert.ok(!land.has(x, z), id);
    assert.ok(!(id in ROUTES) && !(`to${id}` in ROUTES), id);
  }
});

test(
  'nothing of a closed land is fetched: it has no pack, and its models and its code are left out',
  { skip },
  async () => {
    const ids = await closedIds(root);
    assert.deepEqual(
      ids,
      closed.map(land => land.id),
    );
    const { start, lands } = await keptModels(root);
    for (const id of ids) assert.ok(!(await landIds(root)).includes(id) && !lands[id], id);
    const named = await whoNames(root);
    for (const name of await leftOut(root)) {
      assert.ok(named.get(name).closed.length, name);
      for (const kept of [start, ...Object.values(lands)]) assert.ok(!(name in kept), name);
    }
    const plugin = closedLands();
    await plugin.config({ root });
    for (const file of await sources(`${root}src/world`)) {
      const theirs = ids.some(id => basename(file).startsWith(id));
      assert.equal(plugin.transform('', file)?.moduleSideEffects, theirs ? false : undefined, file);
    }
  },
);
