import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.js';
import * as THREE from 'three';
import { FAR_LANDS, SETTLED } from '../src/world/farlands.js';
import { ROUND } from '../src/world/landmarks/northwoods-range.js';
import { BORDER } from '../src/world/landsite.js';
import { coastAt } from '../src/world/layout.js';
import { NORTH_RANGE, RANGES, beyondLand, buildRanges } from '../src/world/ranges.js';
import { haze } from '../src/world/sight.js';
import { createSkyDome } from '../src/world/sky.js';

const scene = new THREE.Group();
const ranges = buildRanges(scene);
const position = ranges.mesh.geometry.attributes.position;

test('the far ranges are a few thousand triangles, drawn twice after the sky: for their depth, then in colour', () => {
  assert.equal(scene.children.length, 2);
  const [depths, coloured] = scene.children;
  assert.equal(coloured, ranges.mesh);
  assert.equal(depths.geometry, coloured.geometry);
  assert.ok(depths.renderOrder < coloured.renderOrder);
  assert.deepEqual([depths.material.colorWrite, depths.material.depthWrite], [false, true]);
  assert.deepEqual([coloured.material.colorWrite, coloured.material.depthWrite], [true, false]);
  const triangles = position.count / 3;
  assert.ok(triangles > 2000 && triangles < 6500, `${triangles} triangles`);
  const dome = createSkyDome(new THREE.Color());
  assert.ok(depths.renderOrder > dome.renderOrder, 'drawn after the sky');
  assert.equal(ranges.mesh.castShadow, false);
});

test('the ranges go round all the land, the far lands and the northwoods range too', () => {
  assert.equal(beyondLand(0, 0), 0);
  assert.equal(beyondLand(BORDER + 300, 0), 300);
  for (const { box } of FAR_LANDS) assert.equal(beyondLand((box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2), 0);
  // The circle the northwoods' own range stands in is the one that range is built in.
  assert.deepEqual([NORTH_RANGE.x, NORTH_RANGE.z, NORTH_RANGE.radius], [ROUND.x, ROUND.z, ROUND.to]);
  assert.equal(beyondLand(ROUND.x, ROUND.z - ROUND.to + 1), 0);
});

test('no part of a range stands on the land or within reach of it, nor out over the sea', () => {
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    assert.ok(beyondLand(x, z) >= 39, `a corner ${beyondLand(x, z).toFixed(0)} m from the land at ${x}, ${z}`);
    assert.ok(x < coastAt(z), `a corner out over the sea at ${x}, ${z}`);
  }
});

test('each range stands behind the one before it, and each has a shaped crest', () => {
  assert.equal(ranges.crests.length, RANGES.length);
  let nearest = 0;
  for (const [nth, crest] of ranges.crests.entries()) {
    const out = crest.map(p => beyondLand(p.x, p.z));
    assert.ok(Math.min(...out) > nearest, `range ${nth} comes within ${Math.min(...out).toFixed(0)} m of the land`);
    nearest = Math.max(...out);
    // Summits and saddles: the crest turns from rising to falling many times along its length.
    let turns = 0;
    for (let k = 1; k + 1 < crest.length; k++) {
      if (crest[k].y > crest[k - 1].y && crest[k].y >= crest[k + 1].y) turns++;
    }
    assert.ok(turns >= 12, `range ${nth} has ${turns} summits`);
    // It comes down to nothing at the sea, at both ends.
    assert.ok(crest[0].y < 5 && crest.at(-1).y < 5, `range ${nth} ends ${crest[0].y} and ${crest.at(-1).y} m high`);
  }
  // The furthest is the highest, and shows the least of itself against the sky.
  const tops = ranges.crests.map(crest => Math.max(...crest.map(p => p.y)));
  assert.ok(tops[0] < tops[1] && tops[1] < tops[2], `tops ${tops.map(Math.round)}`);
  assert.ok(RANGES[0].shows > RANGES[1].shows && RANGES[1].shows > RANGES[2].shows && RANGES[2].shows > 0.3);
});

test('no range stands up as a pyramid close by a land that was opened after the first', () => {
  for (const { id, box } of FAR_LANDS.filter(land => !SETTLED.includes(land))) {
    const [crest] = ranges.crests;
    const near = crest.filter(
      p => Math.hypot(Math.max(box.x0 - p.x, 0, p.x - box.x1), Math.max(box.z0 - p.z, 0, p.z - box.z1)) < 700,
    );
    assert.ok(near.length > 10, id);
    const top = Math.max(...near.map(p => p.y));
    assert.ok(top < 260, `${top.toFixed(0)} m high by the ${id}`);
  }
});

test('snow lies on the highest summits only', () => {
  const color = ranges.mesh.geometry.attributes.color;
  const white = i => Math.min(color.getX(i), color.getY(i), color.getZ(i)) > 0.75;
  let [snowy, low] = [0, 0];
  for (let i = 0; i < position.count; i++) {
    if (!white(i)) continue;
    snowy++;
    // The snow comes lower in the north than in the south, but never to the foot of a range.
    if (position.getY(i) < 300 || (position.getZ(i) > 0 && position.getY(i) < 800)) low++;
  }
  assert.ok(snowy > 60 && snowy < position.count * 0.25, `${snowy} snowy corners of ${position.count}`);
  assert.equal(low, 0);
});

test('the ranges are left out in rain and snow, and cost nothing then', () => {
  const density = haze.density;
  haze.density = 0.0015;
  ranges.update();
  assert.equal(ranges.mesh.visible, true);
  haze.density = 0.0018;
  ranges.update();
  assert.equal(ranges.mesh.visible, true, 'in the winter haze');
  haze.density = 0.0046;
  ranges.update();
  assert.ok(
    scene.children.every(mesh => !mesh.visible),
    'in rain',
  );
  haze.density = density;
  ranges.update();
});
