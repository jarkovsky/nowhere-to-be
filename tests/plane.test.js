import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AIRFIELD } from '../src/world/layout.js';
import { useModels } from '../src/vehicles/modelled.js';
import { buildPlane, createPlanes } from '../src/vehicles/plane.js';
import { terrainHeight } from '../src/world/terrain.js';

const away = { x: 0, z: 0 };
const onRunway = { x: AIRFIELD.x, z: 120 };
const stand = { x: 560, z: 184 };

/** Steps the plane until `until(state)` holds, recording the phases it passes through. */
function run(planes, player, seconds, until = () => false) {
  const phases = [];
  let lowest = Infinity;
  for (let t = 0; t < seconds; t += 1 / 20) {
    planes.update(1 / 20, { player: typeof player === 'function' ? player(planes.getState()) : player });
    const state = planes.getState();
    if (phases.at(-1) !== state.phase) phases.push(state.phase);
    // Away from the airfield, once it has climbed out.
    const out = Math.hypot(state.x - AIRFIELD.x, state.z - 116) > 400;
    if (state.phase === 'flying' && out) lowest = Math.min(lowest, state.y - terrainHeight(state.x, state.z));
    if (until(state)) break;
  }
  return { phases, lowest, state: planes.getState() };
}

test('the plane flies a loop round the uplands and comes back to its stand', () => {
  const planes = createPlanes(new THREE.Scene(), []);
  assert.equal(planes.hearHorn(stand), true, 'a honk beside it sends it off');
  const { phases, lowest, state } = run(planes, away, 600, s => s.phase === 'parked');
  assert.deepEqual(phases, [
    'starting',
    'taxiOut',
    'holding',
    'rolling',
    'flying',
    'landing',
    'rollout',
    'stopping',
    'parked',
  ]);
  assert.ok(lowest > 40, `it stays well clear of the hills (${lowest.toFixed(1)} m)`);
  assert.ok(Math.hypot(state.x - stand.x, state.z - stand.z) < 1, 'and parks where it started');
});

test('the plane waits while someone is on the runway', () => {
  const planes = createPlanes(new THREE.Scene(), []);
  planes.hearHorn(stand);
  const { state } = run(planes, onRunway, 120);
  assert.equal(state.phase, 'holding');
  assert.equal(run(planes, away, 30, s => s.phase === 'flying').state.phase, 'flying');
});

test('the plane goes round again if the runway is busy as it comes in to land', () => {
  const planes = createPlanes(new THREE.Scene(), []);
  planes.hearHorn(stand);
  run(planes, away, 120, s => s.phase === 'flying');
  // Someone drives onto the runway while it is away, and leaves once it has gone round again.
  const { phases, state } = run(
    planes,
    s => (s.laps < 2 ? onRunway : away),
    900,
    s => s.phase === 'parked',
  );
  assert.equal(state.laps, 2, 'it flew the loop again');
  assert.ok(phases.includes('landing') && phases.at(-1) === 'parked', 'and landed once the runway was clear');
});

/** How many corners of what is drawn of a plane have a colour, whatever shade is baked over it. */
function cornersIn(object, colour) {
  const wanted = new THREE.Color(colour);
  const base = new THREE.Color();
  let corners = 0;
  object.traverse(mesh => {
    if (!mesh.isMesh) return;
    const { color } = mesh.geometry.attributes;
    for (let i = 0; i < color.count; i++) {
      base.fromBufferAttribute(color, i);
      // The shade takes the same share of red as of green.
      const share = base.r / wanted.r;
      if (share > 0.4 && share < 1.02 && Math.abs(base.g - wanted.g * share) < 0.01 * share) corners++;
    }
  });
  return corners;
}

test('the modelled plane wears the colours asked for, near to and from far off, and has somebody in it only if crewed', () => {
  const colours = { body: '#f2d64b', trim: '#2f5d8a', stripe: '#7a3f8f' };
  const { root } = buildPlane(colours);
  const lod = root.children.find(child => child.isLOD);
  assert.equal(lod.levels.length, 2);
  for (const { object } of lod.levels)
    for (const [part, colour] of Object.entries(colours))
      assert.ok(cornersIn(object, colour) > 50, `${part} is painted`);
  const corners = plane => {
    let sum = 0;
    plane.root.traverse(mesh => (sum += mesh.isMesh ? mesh.geometry.attributes.position.count : 0));
    return sum;
  };
  assert.ok(corners(buildPlane(colours, { crewed: true })) > corners({ root }) + 500, 'somebody sits in it');
});

test('the propeller turns about the middle of its spinner, clear of the ground, and few meshes are drawn', () => {
  const { root, propeller } = buildPlane({ body: '#ffffff', trim: '#ff0000', stripe: '#0000ff' });
  for (const angle of [0, 0.7, 1.6]) {
    propeller.rotation.z = angle;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(propeller, true);
    assert.ok(box.min.y > 0.15, `${box.min.y} above the ground`);
    assert.ok(box.min.z > -3.1 && box.max.z < -2.2, 'ahead of the nose');
  }
  let meshes = 0;
  root.traverseVisible(object => (meshes += object.isMesh ? 1 : 0));
  assert.equal(meshes, 3, 'the plane, its canopy and its propeller');
  const box = new THREE.Box3().setFromObject(root, true);
  assert.ok(Math.abs(box.min.y) < 0.02, 'it stands on its wheels');
});

test('without the file of models the plane is built in code, and flies the same', () => {
  useModels(false);
  try {
    const { root, propeller } = buildPlane({ body: '#ffffff', trim: '#ff0000', stripe: '#0000ff' });
    assert.ok(!root.children.some(child => child.isLOD));
    assert.ok(propeller.parent === root);
    const planes = createPlanes(new THREE.Scene(), []);
    planes.hearHorn(stand);
    assert.deepEqual(run(planes, away, 60, s => s.phase === 'rolling').phases.slice(0, 2), ['starting', 'taxiOut']);
  } finally {
    useModels(true);
  }
});
