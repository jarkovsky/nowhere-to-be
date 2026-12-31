import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STALL_ZONES } from '../src/world/layout.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../src/world/highlands.js';
import { isDriveable, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { buildLand, campWorks, checkGround, costsLittle, lookOver } from './farland.js';
import { testsOf } from './openland.js';

const test = testsOf(HIGHLANDS);
const built = buildLand(HIGHLANDS);
const [road, loop, ridge, , cave] = HIGHLANDS.ways;
const { beck, lookout, lagoon, plain } = HIGHLANDS_LIE;
/** Where the hard trail goes through the beck. */
const through = ridge.path.nearest(beck.path.at(beck.dip).x, beck.path.at(beck.dip).z).s;
const wet = new Map([
  [loop, p => loop.ford(p.x, p.z) > 0],
  [ridge, p => Math.abs(p.s - through) < 20],
]);

test('the ways of the highlands are gentle, dry and clear, and its fence holds', () => {
  // But where they go through water, which has a test of its own.
  const ways = HIGHLANDS.ways.map(way => {
    if (!wet.has(way)) return way;
    const samples = way.path.samples.filter(p => !wet.get(way)(p));
    assert.ok(samples.length > way.path.samples.length * 0.7, 'most of it is looked at');
    return { ...way, path: Object.create(way.path, { samples: { value: samples } }) };
  });
  checkGround({ ...HIGHLANDS, ways }, built);
});

test('its fords are shallow and gentle, and that of the hard trail is as deep as one can be driven', () => {
  for (const [way, isWet] of wet) {
    let deepest = 0;
    const samples = way.path.samples.filter(isWet);
    for (const p of samples) {
      for (const side of [-3, 0, 3]) {
        const at = way.path.offset(p.s, side);
        deepest = Math.max(deepest, waterDepth(at.x, at.z));
        assert.ok(isDriveable(at.x, at.z));
      }
      const q = way.path.at(p.s + 8);
      const grade = Math.abs(terrainHeight(q.x, q.z) - terrainHeight(p.x, p.z)) / 8;
      assert.ok(grade < 0.15, `${way.id} is steep at ${p.s.toFixed(0)}: ${grade.toFixed(3)}`);
    }
    const under = samples.filter(p => waterDepth(p.x, p.z) > 0.05).length;
    assert.ok(under > (way === loop ? 60 : 8), `${way.id} goes through ${under} m of water`);
    if (way === loop) assert.ok(deepest > 0.2 && deepest < 0.7, `the river is ${deepest.toFixed(2)} m deep`);
    else assert.ok(deepest > 0.55 && deepest < 0.9, `the beck is ${deepest.toFixed(2)} m deep`);
  }
});

test('the loop winds: nowhere does it run on straight, or round in one even bend, for long', () => {
  let [run, longest, way] = [0, 0, null];
  for (const { s } of loop.path.samples) {
    const [a, b] = [loop.path.at(s - 6), loop.path.at(s + 6)];
    const turn = Math.asin(a.dx * b.dz - a.dz * b.dx) / 12;
    const now = Math.abs(turn) < 0.004 ? 0 : Math.sign(turn);
    run = now === way ? run + 1 : 0;
    way = now;
    longest = Math.max(longest, run);
  }
  assert.ok(longest < 150, `${longest} m without a bend`);
});

test('all of the land lies open before the shoulder the road comes over', () => {
  const at = road.path.at(HIGHLANDS.entry + 34);
  const eye = [at.x, terrainHeight(at.x, at.z) + 4, at.z];
  assert.ok(eye[1] - plain > 18, 'it is high up');
  for (const [name, spot, up] of [
    ['the lagoon', lagoon, 0.5],
    ['the river', { x: -500, z: -2590 }, 0],
    ['the geyser', HIGHLANDS_LIE.geyser, 8],
    ['the crest', lookout, 1],
  ]) {
    const top = Math.max(terrainHeight(spot.x, spot.z), HIGHLANDS.water(spot.x, spot.z)) + up;
    for (let t = 0.02; t < 0.97; t += 0.01) {
      const [x, z] = [eye[0] + (spot.x - eye[0]) * t, eye[2] + (spot.z - eye[2]) * t];
      assert.ok(
        terrainHeight(x, z) < eye[1] + (top - eye[1]) * t,
        `${name} is hidden ${(t * 100).toFixed(0)}% of the way`,
      );
    }
  }
});

test('the cave goes in far under the ice and is wide enough to turn in', () => {
  const end = cave.path.at(cave.path.length);
  assert.ok(HIGHLANDS_LIE.behindFront(end.x, end.z) > 18);
  for (let a = 0; a < 6.3; a += 0.4)
    assert.ok(
      Math.abs(terrainHeight(end.x + Math.cos(a) * 4, end.z + Math.sin(a) * 4) - terrainHeight(end.x, end.z)) < 0.6,
    );
});

test('what holds a car up on the hard trail has something to winch to at either end', () => {
  const zones = STALL_ZONES.filter(({ id }) => id?.startsWith('highlands'));
  assert.equal(zones.length, (HIGHLANDS.stalls ?? []).length);
  for (const zone of zones) assert.ok(HIGHLANDS.anchors.filter(({ pitch }) => pitch === zone.id).length >= 1);
});

test('the highlands cost little to draw', () => {
  costsLittle(HIGHLANDS, built, 480_000);
});

test('what is drawn more plainly from afar stands as high as the ground, so that it is known how near it is', () => {
  lookOver(HIGHLANDS, built);
  let count = 0;
  built.scene.traverse(object => {
    if (!object.isLOD) return;
    count++;
    const { x, y, z } = new THREE.Vector3().setFromMatrixPosition(object.matrixWorld);
    const off = y - terrainHeight(x, z);
    assert.ok(Math.abs(off) < 8, `${object.parent.name} is ${off.toFixed(0)} m off the ground`);
  });
  assert.ok(count > 25, `${count} of them`);
});

test('whoever stops at the camp in the highlands has it put up, on cruise as well', () => {
  campWorks(HIGHLANDS, built);
});
