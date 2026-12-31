import assert from 'node:assert/strict';
import './dom.js';
import * as THREE from 'three';
import { inSlices, runToEnd } from '../src/core/slices.js';
import { SHINE, createBeasts, gatherBeasts } from '../src/world/landmarks/savanna-beasts.js';
import { buildFresh } from '../src/world/landmarks/savanna-fresh.js';
import { buildNight } from '../src/world/landmarks/savanna-night.js';
import { buildRain } from '../src/world/landmarks/savanna-rain.js';
import { buildStrip } from '../src/world/landmarks/savanna-strip.js';
import { buildVisitors } from '../src/world/landmarks/savanna-visitors.js';
import { buildGiraffes, buildRhinos } from '../src/world/landmarks/savanna-wild.js';
import { SAVANNA, SAVANNA_LIE, SAVANNA_PLACES } from '../src/world/savanna.js';
import { terrainHeight } from '../src/world/terrain.js';
import { testsOf } from './openland.js';

const test = testsOf(SAVANNA);
const STEP = 1 / 20;
const { hide, holeOut, strip } = SAVANNA_LIE;
const begun = build => {
  gatherBeasts();
  const built = build(new THREE.Group(), []);
  return inSlices(built) ? runToEnd(built) : built;
};
const standing = (x, z, heading = 0, speed = 0) => ({ x, z, heading, speed });

test('whoever waits at the hide sees one kind after another come to the water, and none of them in it', () => {
  const visitors = begun(buildVisitors);
  const player = standing(hide.x, hide.z);
  const drank = new Set();
  let [longest, deserted] = [0, 0];
  for (let t = 0; t < 300; t += STEP) {
    visitors.update(STEP, 0, player);
    for (const party of visitors.parties) if (party.state === 'drinks') drank.add(party.name);
    const there = visitors.parties.some(({ members }) => members.some(({ beast }) => holeOut(beast.x, beast.z) < 3));
    deserted = there ? 0 : deserted + STEP;
    longest = Math.max(longest, deserted);
    for (const { members, name } of visitors.parties)
      for (const { beast } of members)
        assert.ok(holeOut(beast.x, beast.z) > -0.6, `a ${name} walks into the water after ${t.toFixed(0)} s`);
  }
  assert.equal(drank.size, 4, `only ${[...drank]} came in five minutes`);
  assert.ok(longest < 5, `nobody is at the water for ${longest.toFixed(0)} s`);
});

test('animals step out of the way of a car, and none is run into by one that drives at a walk', () => {
  for (const [build, { x, z }] of [
    [buildGiraffes, SAVANNA_PLACES.giraffes],
    [buildRhinos, SAVANNA_PLACES.rhinos],
  ]) {
    const made = begun(build);
    const player = standing(x - 30, z + 4, -Math.PI / 2, 2.5);
    let fastest = 0;
    let nearest = Infinity;
    const was = made.colliders.map(ball => ({ ...ball }));
    for (let t = 0; t < 24; t += STEP) {
      player.x += player.speed * STEP;
      made.update(STEP, 0, player);
      made.colliders.forEach((ball, i) => {
        if (t > 0) fastest = Math.max(fastest, Math.hypot(ball.x - was[i].x, ball.z - was[i].z) / STEP);
        Object.assign(was[i], ball);
        nearest = Math.min(nearest, Math.hypot(ball.x - player.x, ball.z - player.z) - ball.radius);
      });
    }
    assert.ok(nearest > 1.1, `the car comes within ${nearest.toFixed(1)} m of one`);
    assert.ok(fastest < 3, `one of them runs: ${fastest.toFixed(1)} m/s`);
  }
});

test('the bush plane goes round well over the ground, comes back to its tree, and waits for a car on the strip', () => {
  const made = begun(buildStrip);
  let flew = 0;
  let lowest = Infinity;
  let back = false;
  for (let t = 0; t < 260 && !back; t += STEP) {
    made.update(STEP, 0, null);
    const { position, flying, s, length } = made.at;
    if (s > length * 0.2 && s < length * 0.72) {
      lowest = Math.min(lowest, position.y - terrainHeight(position.x, position.z));
    }
    if (flying) flew += STEP;
    back = flew > 0 && s === 0;
  }
  assert.ok(back, 'it never came back');
  assert.ok(flew > 40, `it flew for ${flew.toFixed(0)} s`);
  assert.ok(lowest > 10, `it came down to ${lowest.toFixed(1)} m over the ground`);
  const waits = begun(buildStrip);
  for (let t = 0; t < 120; t += STEP) waits.update(STEP, 0, standing(-2560, strip.z));
  assert.equal(waits.at.s, 0);
  // One that is on its way down goes round again for a car that has driven on to the strip meanwhile.
  waits.put(0.5);
  let down = false;
  for (let t = 0; t < 150; t += STEP) {
    waits.update(STEP, 0, standing(-2560, strip.z));
    down ||= waits.at.position.y - terrainHeight(waits.at.position.x, waits.at.position.z) < 6;
  }
  assert.ok(!down, 'it landed on a car');
});

test('the bush plane is heard only while its engine runs, softly, and less from further off', () => {
  const made = begun(buildStrip);
  const beside = () => made.engineSound(made.at.position);
  made.update(STEP, 0, null);
  assert.equal(beside().level, 0, 'it is heard as it stands under its tree');
  let [loudest, was] = [0, 0];
  let back = false;
  for (let t = 0; t < 260 && !back; t += STEP) {
    made.update(STEP, 0, null);
    const { level, rate, plane, at } = beside();
    assert.ok(plane && at === made.at.position && rate >= 18 && rate <= 44);
    assert.ok(Math.abs(level - was) < 0.06, `it leaps from ${was.toFixed(2)} to ${level.toFixed(2)}`);
    was = level;
    loudest = Math.max(loudest, level);
    if (made.at.flying) {
      const [near, far] = [60, 180].map(up => made.engineSound(at.clone().add({ x: 0, y: up, z: 0 })).level);
      assert.ok(level > near && near > far && far > 0);
      assert.equal(made.engineSound(at.clone().add({ x: 400, y: 0, z: 0 })).level, 0);
    }
    back = loudest > 0.3 && made.at.s === 0;
  }
  assert.ok(back && loudest <= 0.6, `${loudest}`);
  for (let t = 0; t < 8; t += STEP) made.update(STEP, 0, null);
  assert.ok(beside().level < 0.01, 'its engine runs on under the tree');
});

test('the shower never falls on anybody, and its rainbow is seen with the sun behind one', () => {
  const rain = begun(buildRain);
  const player = standing(-2700, -480);
  let shown = 0;
  let bow = 0;
  for (let t = 0; t < 230; t += STEP) {
    rain.update(STEP, 0, player);
    if (rain.shower.visible) shown += STEP;
    if (rain.bow.visible) bow += STEP;
  }
  assert.ok(shown > 120, `it is there for ${shown.toFixed(0)} s`);
  assert.ok(bow > 25, `the bow is there for ${bow.toFixed(0)} s`);
  rain.begin(0.5);
  for (let t = 0; t < 12; t += STEP)
    rain.update(STEP, 0, standing(rain.shower.position.x + 20, rain.shower.position.z));
  assert.equal(rain.shower.visible, false);
});

test('eyes shine back at night from what stands in the headlamps, and from nothing else', () => {
  gatherBeasts();
  const group = new THREE.Group();
  const herd = createBeasts(group, 'zebra', 2, { most: 2 });
  Object.assign(herd.beasts[0], { x: -2560, z: -600, heading: Math.PI });
  Object.assign(herd.beasts[1], { x: -2560, z: -500, heading: 0 });
  const night = buildNight(group);
  const player = standing(-2560, -570, 0);
  const look = dark => {
    for (let k = 0; k < 3; k++) {
      herd.update(STEP, player);
      night.update(STEP, dark, player);
    }
    return night.eyes.visible ? night.eyes.geometry.drawRange.count : 0;
  };
  assert.equal(look(0), 0);
  assert.equal(look(1), 2);
  const { position } = night.eyes.geometry.attributes;
  const high = position.getY(0) - terrainHeight(-2560, -600);
  assert.ok(high > 1.2 && high < 1.9, `its eyes are ${high.toFixed(2)} m up`);
  assert.ok(Math.hypot(position.getX(0) + 2560, position.getZ(0) + 600) < 1.5);
  assert.ok(night.swarm.visible);
  assert.equal(SHINE.herds.length, 1);
});

test('the egrets rise from a car that comes near and settle again on the green', () => {
  const fresh = begun(buildFresh);
  const { burnt } = SAVANNA_LIE;
  const [{ mesh, birds }] = fresh.flocks;
  for (let t = 0; t < 2; t += STEP) fresh.update(STEP, 0, null);
  assert.equal(mesh.count, birds.length);
  let fewest = birds.length;
  const player = standing(burnt.x, burnt.z);
  for (let t = 0; t < 5; t += STEP) {
    fresh.update(STEP, 0, player);
    fewest = Math.min(fewest, mesh.count);
  }
  assert.ok(fewest < birds.length, 'none rose');
  for (let t = 0; t < 12; t += STEP) fresh.update(STEP, 0, null);
  assert.equal(mesh.count, birds.length);
});
