import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { KRYSTOF, ROCK_GATE } from '../src/world/layout.js';
import { terrainHeight, waterLevel } from '../src/world/terrain.js';
import { AIR_AMBULANCE, VALLEY_RESCUE, buildHelicopter, createHelicopter } from '../src/vehicles/helicopter.js';
import { FAR_SHAPE, useModels } from '../src/vehicles/modelled.js';

/** Flies a whole round after a honk by the pad, noting where it went. */
function flyRound(spec) {
  const helicopter = createHelicopter(new THREE.Scene(), spec);
  const { pad } = spec;
  assert.equal(helicopter.hearHorn({ x: pad.x + 200, z: pad.z }), false, 'too far away to hear');
  assert.equal(helicopter.hearHorn({ x: pad.x + 10, z: pad.z }), true);
  assert.equal(helicopter.getState().phase, 'starting');
  const flight = [];
  for (let t = 0; t < 400 && (t < 10 || helicopter.getState().phase !== 'parked'); t += 0.05) {
    helicopter.update(0.05);
    flight.push(helicopter.getState());
  }
  return { helicopter, flight };
}

for (const [name, spec, clearance] of [
  ['red and white helicopter', VALLEY_RESCUE, 15],
  ['yellow air ambulance', AIR_AMBULANCE, 5],
]) {
  test(`a honk beside its pad sends the ${name} off on its round and back onto the pad`, () => {
    const { helicopter, flight } = flyRound(spec);
    const { phase, x, z } = helicopter.getState();
    assert.equal(phase, 'parked');
    assert.ok(Math.hypot(x - spec.pad.x, z - spec.pad.z) < 0.01, 'back on the pad');
    const ground = terrainHeight(spec.pad.x, spec.pad.z);
    assert.ok(Math.max(...flight.map(p => p.y)) > ground + 30, 'it actually flew');
    const lowest = Math.min(
      ...flight
        .filter(p => p.phase === 'flying')
        .map(p => p.y - Math.max(terrainHeight(p.x, p.z), waterLevel(p.x, p.z))),
    );
    assert.ok(lowest > clearance, `skimmed the ground at ${lowest.toFixed(1)} m`);
  });
}

test('the air ambulance flies under the rock arch and along the fjord', () => {
  const { flight } = flyRound(AIR_AMBULANCE);
  const road = terrainHeight(ROCK_GATE.x, ROCK_GATE.z);
  const underArch = flight.filter(p => Math.hypot(p.x - ROCK_GATE.x, p.z - ROCK_GATE.z) < 4);
  assert.ok(underArch.length > 0, 'it passes through the arch');
  for (const p of underArch)
    assert.ok(p.y - road < ROCK_GATE.height - 7, `too high for the arch at ${(p.y - road).toFixed(1)} m`);
  const overFjord = flight.filter(p => waterLevel(p.x, p.z) > -Infinity && p.y - waterLevel(p.x, p.z) < 16);
  assert.ok(overFjord.length > 100, 'low over the water for a while');
});

test('the air ambulance goes out on its own every few minutes', () => {
  const helicopter = createHelicopter(new THREE.Scene(), AIR_AMBULANCE);
  for (let t = 0; t < KRYSTOF.every - 1; t += 0.5) helicopter.update(0.5);
  assert.equal(helicopter.getState().phase, 'parked');
  helicopter.update(2);
  assert.notEqual(helicopter.getState().phase, 'parked');
});

const meshesOf = root => {
  const meshes = [];
  root.traverse(o => o.isMesh && meshes.push(o));
  return meshes;
};

for (const [name, { livery }] of [
  ['red and white helicopter', VALLEY_RESCUE],
  ['yellow air ambulance', AIR_AMBULANCE],
]) {
  test(`the ${name} is drawn from its model, its rotors about their own hinges`, () => {
    const { root, rotor, tailRotor } = buildHelicopter(livery);
    root.updateMatrixWorld(true);
    const camera = new THREE.PerspectiveCamera();
    const seen = distance => {
      camera.position.set(distance, 0, 0);
      camera.updateMatrixWorld();
      root.traverse(o => o.isLOD && o.update(camera));
      const meshes = [];
      root.traverseVisible(o => o.isMesh && meshes.push(o));
      return meshes;
    };
    const near = seen(10);
    assert.equal(near.length, 4, 'its body, its glass and its two rotors');
    const triangles = meshes => meshes.reduce((sum, m) => sum + m.geometry.attributes.position.count / 3, 0);
    const far = seen(FAR_SHAPE + 20);
    assert.equal(far.length, 3);
    assert.ok(triangles(far) < triangles(near) / 3, 'far off it is a simpler shape');

    const [body] = near;
    const box = new THREE.Box3().setFromObject(body);
    assert.ok(Math.abs(box.min.y) < 0.02, `stands on the ground, not ${box.min.y.toFixed(2)} m from it`);
    assert.ok(-box.min.z > 3 && box.max.z > 6, 'its nose is ahead and its tail behind');
    // Turned a little way round, a rotor stays where it is: its hinge is in the middle of it.
    for (const [part, axis, reach] of [
      [rotor, 'y', 4.5],
      [tailRotor, 'x', 0.4],
    ]) {
      const { boundingBox } = near.find(mesh => mesh.parent.parent === part).geometry;
      for (const across of ['x', 'y', 'z'].filter(a => a !== axis && !(axis === 'x' && a === 'z'))) {
        assert.ok(boundingBox.max[across] > reach * 0.5 && boundingBox.min[across] < -reach * 0.5);
      }
      assert.ok(part.position.y > 1.5);
    }
  });

  test(`the ${name} is built in code if its model can't be had`, () => {
    useModels(false);
    try {
      const { root, rotor, tailRotor } = buildHelicopter(livery);
      assert.equal(meshesOf(root).length, 3);
      assert.ok(rotor.position.y > 3 && tailRotor.position.z > 6);
    } finally {
      useModels(true);
    }
  });
}

test('a parked helicopter is solid from its nose to its tail', () => {
  for (const spec of [VALLEY_RESCUE, AIR_AMBULANCE]) {
    const helicopter = createHelicopter(new THREE.Scene(), spec);
    helicopter.update(0.01);
    const { x, z, heading } = spec.pad;
    for (const back of [-3.2, -2, 0, 3.4, 6.5]) {
      const [px, pz] = [x + Math.sin(heading) * back, z + Math.cos(heading) * back];
      assert.ok(
        helicopter.colliders.some(c => Math.hypot(c.x - px, c.z - pz) < c.radius),
        `one could drive through it ${back} m behind its mast`,
      );
    }
  }
});
