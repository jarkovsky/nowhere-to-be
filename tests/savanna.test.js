import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RINGING } from '../src/world/landmarks/savanna-kopje.js';
import { SAVANNA, SAVANNA_PLACES } from '../src/world/savanna.js';
import { terrainHeight, waterDepth } from '../src/world/terrain.js';
import { buildLand, campWorks, checkGround, costsLittle } from './farland.js';
import { testsOf } from './openland.js';

const test = testsOf(SAVANNA);
const built = buildLand(SAVANNA);
const way = SAVANNA.ways.find(one => one.id === 'savanna-loop');
const loop = way.path;

const trail = SAVANNA.ways.find(one => one.id === 'savanna-trail').path;

test('the ways of the savanna are gentle, dry and clear, and its fence holds', () => {
  // The loop goes through the river at its fords, and the hard trail over the rocks: they have tests of their own.
  const samples = loop.samples.filter(p => way.ford(p.x, p.z) === 0);
  const dry = { ...way, path: Object.assign(Object.create(loop), { samples }) };
  const ways = SAVANNA.ways.filter(one => one.path !== trail).map(one => (one === way ? dry : one));
  checkGround({ ...SAVANNA, ways }, built);
});

test('the hard trail is steep, but no steeper than a car can climb, and dry', () => {
  for (const p of trail.samples) {
    const q = trail.at(Math.min(trail.length, p.s + 8));
    const grade = Math.abs(terrainHeight(q.x, q.z) - terrainHeight(p.x, p.z)) / 8;
    assert.ok(grade < 0.26, `steep at ${p.s.toFixed(0)}: ${grade.toFixed(3)}`);
    assert.ok(waterDepth(p.x, p.z) < 0.05, `wet at ${p.s.toFixed(0)}`);
  }
});

test('its fords are shallow and gentle', () => {
  const wet = loop.samples.filter(p => waterDepth(p.x, p.z) > 0.05);
  assert.ok(wet.length * loop.spacing > 25, 'there is water to go through');
  for (const p of loop.samples.filter(({ x, z }) => way.ford(x, z) > 0)) {
    for (const side of [-3.5, 0, 3.5]) {
      const at = loop.offset(p.s, side);
      assert.ok(waterDepth(at.x, at.z) < 0.6, `deep ${side} m to the side at ${p.s.toFixed(0)}`);
    }
    const q = loop.at(p.s + 8);
    const grade = Math.abs(terrainHeight(q.x, q.z) - terrainHeight(p.x, p.z)) / 8;
    assert.ok(grade < 0.15, `steep at ${p.s.toFixed(0)}: ${grade.toFixed(3)}`);
  }
});

test('the savanna costs little to draw', () => {
  costsLittle(SAVANNA, built, 580_000);
});

test('whoever stops at the camp in the savanna has it put up, on cruise as well', () => {
  campWorks(SAVANNA, built);
});

test('its ringing rock and its plane are heard from close by, and nothing of them from far off', () => {
  const answers = [];
  const blow = (x, z) => built.lands.hearHorn(x, z, (atX, atZ, rock) => rock && answers.push([atX, atZ, rock.after]));
  blow(RINGING.x + 200, RINGING.z);
  assert.equal(answers.length, 0);
  blow(RINGING.x + 15, RINGING.z);
  assert.equal(answers.length, 1);
  assert.deepEqual(answers[0].slice(0, 2), [RINGING.x, RINGING.z]);
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 3000);
  const { x, z } = SAVANNA_PLACES.plane;
  camera.position.set(x, terrainHeight(x, z) + 4, z - 20);
  const heard = () => built.lands.engineSound(camera.position);
  assert.equal(heard().level, 0, 'it stands under its tree');
  // It takes off within the minute.
  let loudest = 0;
  for (let t = 0; t < 60; t += 0.25) {
    built.lands.update(0.25, camera, null);
    loudest = Math.max(loudest, heard().level);
  }
  assert.ok(loudest > 0.15, `${loudest}`);
  assert.equal(built.lands.engineSound(new THREE.Vector3(0, 40, 0)).level, 0, 'heard from the valley');
});
