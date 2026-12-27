// The machines at the roadworks, in the pits and on the building sites that are models made in
// Blender: posed any way they can be, their rams and links stay on their pins, what is drawn goes
// where their parts go, and each is drawn in a call or two.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { useModels } from '../src/vehicles/modelled.js';
import { dumpTruck, excavator, grader, roller, skidSteer } from '../src/world/landmarks/roadworks.js';
import { asItStands, workMachine } from '../src/world/landmarks/workmodels.js';
import { model } from '../src/world/models.js';

/** How far each part that is turned by whoever works the machine may turn: the ends of its range and the middle. */
const RANGES = {
  excavator: {
    upper: ['y', -2, 0.4, 2.5],
    boom: ['x', -0.3, 0.4, 1],
    stick: ['x', -2.5, -1.5, -0.4],
    bucket: ['x', -1.5, 0, 1.5],
  },
  dumper: { bed: ['x', 0, 0.4, 0.85] },
  skidsteer: { arms: ['x', 0, 0.4, 0.9], bucket: ['x', -1.2, -0.4, 0.4] },
};

/** Every pose of a machine with each part at each of its three angles. */
function* poses(nodes, ranges) {
  const parts = Object.entries(ranges);
  for (let n = 0; n < 3 ** parts.length; n++) {
    parts.forEach(([name, [axis, ...angles]], i) => {
      nodes[name].rotation[axis] = angles[Math.floor(n / 3 ** i) % 3];
    });
    yield parts.map(([name, [axis]]) => `${name} ${nodes[name].rotation[axis]}`).join(', ');
  }
}

const at = node => new THREE.Vector3().setFromMatrixPosition(node.matrixWorld);

test('however a machine is posed, the two halves of each ram lie along one line and its links meet', () => {
  for (const [file, ranges] of Object.entries(RANGES)) {
    const { root, nodes, follow } = workMachine(file, { painted: '#ffffff' });
    // Standing anywhere, at any size.
    root.position.set(40, 3, -25);
    root.rotation.set(0.05, 1.1, -0.04, 'YXZ');
    root.scale.setScalar(0.85);
    const rest = nodes['link.tip']?.userData.length;
    for (const pose of poses(nodes, ranges)) {
      root.updateMatrixWorld(true);
      follow();
      for (const [name, body] of Object.entries(nodes)) {
        if (!/^ram\..*body$/.test(name)) continue;
        const rod = nodes[name.replace('body', 'rod')];
        const along = at(rod).sub(at(body)).normalize();
        for (const [half, way] of [
          [body, 1],
          [rod, -1],
        ]) {
          const points = new THREE.Vector3(0, 0, -1).transformDirection(half.matrixWorld);
          assert.ok(points.dot(along) * way > 0.99999, `${file}'s ${half.name} at ${pose}`);
        }
      }
      if (rest) {
        const apart = at(nodes['link.tip']).distanceTo(at(nodes['ram.bucket.rod'])) / 0.85;
        assert.ok(
          Math.abs(apart - rest) < 0.002,
          `the links are ${apart.toFixed(3)} m apart, not ${rest.toFixed(3)}, at ${pose}`,
        );
      }
      if (nodes.gate)
        assert.ok(Math.abs(nodes.gate.rotation.x + nodes.bed.rotation.x) < 1e-9, 'the tailgate hangs plumb');
    }
  }
});

test('what is drawn of a machine stands where the file has it at rest', () => {
  for (const file of ['excavator', 'dumper', 'skidsteer', 'roller', 'grader']) {
    const { root } = workMachine(file, { painted: '#ffffff' });
    root.updateMatrixWorld(true);
    const [lod] = root.children.filter(child => child.isLOD);
    const drawn = new THREE.Box3();
    let triangles = 0;
    lod.levels[0].object.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return;
      mesh.skeleton.update();
      const shape = asItStands(mesh);
      triangles += shape.attributes.position.count / 3;
      drawn.union(new THREE.Box3().setFromBufferAttribute(shape.attributes.position));
      // Whatever it does, it is inside the ball it is looked for in.
      const { center, radius } = mesh.boundingSphere;
      const point = new THREE.Vector3();
      for (let i = 0; i < shape.attributes.position.count; i++) {
        assert.ok(point.fromBufferAttribute(shape.attributes.position, i).distanceTo(center) < radius, file);
      }
    });
    const whole = new THREE.Box3();
    for (const node of model(file).parts) {
      whole.union(
        new THREE.Box3().setFromBufferAttribute(
          node.geometry.clone().applyMatrix4(node.modelMatrix).attributes.position,
        ),
      );
    }
    assert.equal(triangles, model(file).triangles, file);
    assert.ok(drawn.min.distanceTo(whole.min) < 0.001 && drawn.max.distanceTo(whole.max) < 0.001, file);
  }
});

test('a machine is drawn in two calls, and in one of a few hundred triangles further off', () => {
  for (const make of [excavator, dumpTruck, skidSteer, roller, grader]) {
    const { root } = make();
    const [lod] = root.children.filter(child => child.isLOD);
    const [near, far] = lod.levels.map(level => level.object);
    assert.ok(near.children.length <= 2, `${make.name}: ${near.children.length} calls`);
    assert.ok(far.isSkinnedMesh && far.geometry.attributes.position.count / 3 < 700, make.name);
    // All of one kind share a shape and the two materials, however many there are.
    const again = make().root.children.find(child => child.isLOD).levels;
    assert.equal(again[0].object.children[0].geometry, near.children[0].geometry);
    assert.equal(again[0].object.children[0].material, near.children[0].material);
  }
});

test('without the models each machine is built of boxes, with the same parts to turn', () => {
  const makes = [excavator, dumpTruck, skidSteer, roller, grader];
  const modelled = makes.map(make => make({ fill: '#8c7457' }));
  useModels(false);
  try {
    makes.forEach((make, i) => {
      const built = make({ fill: '#8c7457' });
      const kept = modelled[i];
      for (const key of ['upper', 'boom', 'stick', 'bucket', 'load', 'bed', 'arms', 'drum']) {
        assert.equal(Boolean(built[key]?.isObject3D), Boolean(kept[key]?.isObject3D), `${make.name}: ${key}`);
      }
      assert.equal(built.wheels?.length, kept.wheels?.length, `${make.name}'s wheels`);
      for (const key of ['leans', 'poses', 'pivot', 'top', 'cab', 'reach']) {
        assert.equal(typeof built[key], typeof kept[key], `${make.name}: ${key}`);
      }
      assert.ok(!built.parts, 'it is looked at mesh by mesh');
    });
  } finally {
    useModels(true);
  }
});

test('the glass of a machine has all its shader is written for', () => {
  const { root } = workMachine('excavator', { painted: '#ffffff' });
  const materials = new Set();
  root.traverse(mesh => mesh.isMesh && materials.add(mesh.material));
  assert.equal(materials.size, 2, 'its paint and its glass');
  for (const material of materials) assert.ok(material.defines?.SKY_SHEEN, `${material.type} has the sheen of the sky`);
});
