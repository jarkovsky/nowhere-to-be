import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { separateMeshKinds } from '../src/world/build.js';
import { SHADOW_LAYER, createScatter } from '../src/world/scatter.js';
import { createShadowMaps } from '../src/world/shadows.js';
import { SIGHT } from '../src/world/sight.js';
import { Shape, addBough } from '../src/world/trees.js';

/** Items every 10 m across a square 1 km wide. */
function grid() {
  const items = [];
  for (let x = -500; x <= 500; x += 10) {
    for (let z = -500; z <= 500; z += 10) items.push({ matrix: new THREE.Matrix4().makeTranslation(x, 0, z) });
  }
  return items;
}

/** Where the instances drawn by the visible meshes stand, on the layer the camera sees or, say, one of the shadow maps'. */
function drawn(group, { layer = 0 } = {}) {
  const spots = [];
  const matrix = new THREE.Matrix4();
  for (const mesh of group.children) {
    if (!mesh.visible || mesh.layers.mask !== 1 << layer) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const changing = 'face' in mesh.geometry.attributes;
      spots.push({
        x: matrix.elements[12],
        z: matrix.elements[14],
        changing,
        near: mesh.geometry.type === 'BoxGeometry',
      });
    }
  }
  return spots;
}

test('every item is drawn once: in full near the camera, as its far shape beyond, and in between as both', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  const items = grid();
  scatter.add({ geometry: new THREE.BoxGeometry(), far: new THREE.SphereGeometry(), near: 120, items, shadows: false });
  for (const eye of [
    { x: 0, z: 0 },
    { x: 5, z: 3 },
    { x: 60, z: -20 },
    { x: 400, z: 380 },
    { x: -1500, z: 0 },
  ]) {
    scatter.update(eye, null);
    const spots = drawn(group);
    assert.equal(spots.length, items.length, `at ${eye.x}, ${eye.z}`);
    assert.equal(new Set(spots.map(p => `${p.x},${p.z}`)).size, items.length);
    for (const spot of spots) {
      const distance = Math.hypot(spot.x - eye.x, spot.z - eye.z);
      // The near meshes are refilled every few metres, so their edge can trail the camera a little.
      if (spot.changing) assert.ok(distance > 60 && distance <= 130, `changing ${distance.toFixed(0)} m away`);
      else if (spot.near) assert.ok(distance < 130, `drawn in full ${distance.toFixed(0)} m away`);
      else assert.ok(distance > 110, `drawn plain ${distance.toFixed(0)} m away`);
    }
  }
});

test('nothing is in the picture from further off than can be seen', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  scatter.add({ geometry: new THREE.BoxGeometry(), far: new THREE.SphereGeometry(), near: 120, items: grid() });
  scatter.update({ x: 0, z: 0 }, null);
  assert.equal(drawn(group).length, grid().length);
  scatter.update({ x: SIGHT + 800, z: 0 }, null);
  assert.equal(drawn(group).length, 0);
  // Part of it comes back into sight with the camera.
  scatter.update({ x: SIGHT, z: 0 }, null);
  const back = drawn(group).length;
  assert.ok(back > 0 && back < grid().length, `${back} drawn`);
});

test('whatever way the camera moves and turns, nothing in its view is missing', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  // Well above the hills, which would hide some of them.
  const items = grid().map(({ matrix }) => ({
    matrix: matrix.clone().setPosition(matrix.elements[12], 400, matrix.elements[14]),
  }));
  // More kinds than are refilled in one frame, so that some have to wait their turn.
  for (let k = 0; k < 6; k++) {
    scatter.add({
      geometry: new THREE.BoxGeometry(),
      far: new THREE.SphereGeometry(),
      near: 120,
      items,
      shadows: false,
    });
  }
  const camera = new THREE.PerspectiveCamera(50, 1.44, 0.1, 1900);
  const [frustum, view, spot] = [new THREE.Frustum(), new THREE.Matrix4(), new THREE.Vector3()];
  let [x, z, heading, most] = [0, 0, 0, 0];
  for (let frame = 0; frame < 400; frame++) {
    // Driving fast and turning, with a jump and a sudden look round now and then.
    x += 0.6 * Math.sin(heading);
    z += 0.6 * Math.cos(heading);
    heading += 0.03 * Math.sin(frame / 40);
    if (frame % 90 === 89) heading += 2;
    if (frame % 150 === 149) x += 120;
    camera.position.set(x, 404, z);
    camera.lookAt(x + Math.sin(heading), 403.9, z + Math.cos(heading));
    scatter.update(camera.position, null, camera);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const inView = items.filter(({ matrix }) => frustum.containsPoint(spot.setFromMatrixPosition(matrix)));
    const count = new Map();
    const there = drawn(group);
    for (const at of there) count.set(`${at.x},${at.z}`, (count.get(`${at.x},${at.z}`) ?? 0) + 1);
    for (const { matrix } of inView) {
      const times = count.get(`${matrix.elements[12]},${matrix.elements[14]}`);
      assert.equal(
        times,
        6,
        `frame ${frame}: ${times} of 6 kinds drawn at ${matrix.elements[12]}, ${matrix.elements[14]}`,
      );
    }
    most = Math.max(most, there.length / 6);
  }
  // And a good part of what is out of its view is left out.
  assert.ok(most < items.length * 0.7, `${most} of ${items.length} drawn`);
});

test('nothing is seen to change: what is drawn as both shapes takes in all of the stretch where one gives way to the other', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  scatter.add({ geometry: new THREE.BoxGeometry(), far: new THREE.SphereGeometry(), near: 120, items: grid() });
  const mesh = group.children.find(({ geometry }) => 'face' in geometry.attributes);
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  mesh.material.onBeforeCompile(shader);
  const { x: from, y: to } = shader.uniforms.scatterSpan.value;
  assert.ok(from < to && to < 120, `from ${from} to ${to} m`);
  const camera = new THREE.PerspectiveCamera(50, 1.44, 0.1, 1900);
  // Driving straight on, as fast as any car goes: filled again only every few metres, and right all the way.
  for (let z = 0; z < 60; z += 0.6) {
    camera.position.set(3, 2, -z);
    scatter.update(camera.position, null, camera);
    for (const spot of drawn(group)) {
      const distance = Math.hypot(spot.x - 3, spot.z + z);
      if (spot.changing) continue;
      if (spot.near) assert.ok(distance <= from + 1e-3, `still in full ${distance.toFixed(1)} m away`);
      else assert.ok(distance >= to - 1e-3, `plain already ${distance.toFixed(1)} m away`);
    }
  }
});

test('a tree’s wood thins to nothing along its middle as it changes, and its leaves where they are, painted ones too', () => {
  const tree = new Shape();
  const face = (x, tinted) =>
    [0, 1, 2].map(k => tree.corner(x + (k === 1 ? 0.3 : 0), 5 + (k === 2 ? 0.3 : 0), 0, [1, 1, 1], tinted));
  for (const corners of [face(0.2, 0), face(3, 1), face(4, 0)]) tree.triangle(...corners);
  for (let i = 6; i < 9; i++) tree.loose.add(i);
  const group = new THREE.Group();
  createScatter(group).add({
    geometry: tree.geometry(),
    far: new THREE.BoxGeometry(),
    near: 60,
    items: grid(),
    shadows: false,
  });
  const pair = group.children.find(({ geometry }) => 'face' in geometry.attributes).geometry;
  const towards = i => [0, 1, 3].map(c => pair.attributes.face.array[i * 4 + c]);
  assert.deepEqual(
    [towards(0), towards(1)].map(([x, , turn]) => [x, turn]),
    [
      [0, 1],
      [0, 1],
    ],
    'the wood',
  );
  for (const [i, x] of [
    [3, 3.1],
    [6, 4.1],
  ]) {
    assert.ok(Math.abs(towards(i)[0] - x) < 1e-5, `a leaf ${x} m out shrinks towards ${towards(i)[0]}`);
    assert.ok(towards(i)[2] < 1, 'in a turn of its own');
  }
});

test('a bough thins along its own middle as its tree changes, rather than slide to the trunk', () => {
  const tree = addBough(new Shape(), [0, 5, 0], [3, 6, 1], 0.1, [1, 1, 1]);
  const group = new THREE.Group();
  createScatter(group).add({
    geometry: tree.geometry(),
    far: new THREE.BoxGeometry(),
    near: 60,
    items: grid(),
    shadows: false,
  });
  const { position, face } = group.children.find(({ geometry }) => 'face' in geometry.attributes).geometry.attributes;
  for (let i = 0; i < tree.count * 3; i++) {
    const far = Math.hypot(...[0, 1, 2].map(c => position.array[i * 3 + c] - face.array[i * 4 + c]));
    assert.ok(far > 0.04 && far < 0.11, `a corner of it goes ${far.toFixed(2)} m`);
  }
});

test('what is only drawn so far is drawn no further, and none of it is left out for want of room', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  scatter.add({
    geometry: new THREE.BoxGeometry(),
    far: new THREE.BoxGeometry(),
    range: 115,
    cell: 400,
    items: grid(),
    shadows: false,
  });
  scatter.update({ x: 3, z: 2 }, null);
  const away = ({ x, z }) => Math.hypot(x - 3, z - 2);
  const spots = drawn(group);
  assert.ok(Math.max(...spots.map(away)) <= 115);
  const within = grid().filter(({ matrix: { elements: e } }) => away({ x: e[12], z: e[14] }) <= 115);
  assert.equal(spots.length, within.length);
});

test('things of both kinds, with colours of their own and without, go on dwindling once they have materials of their own kind', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  const tints = grid().map(item => ({ ...item, color: new THREE.Color(0.5, 0.6, 0.7) }));
  for (const items of [grid(), tints])
    scatter.add({ geometry: new THREE.BoxGeometry(), near: 60, items, shadows: false });
  separateMeshKinds(group);
  const [plain, tinted] = group.children.map(({ material }) => material);
  assert.notEqual(plain, tinted);
  for (const { defines } of [plain, tinted]) assert.ok('DWINDLING' in defines);
});

test('what stays in the picture stays where it is on the graphics card, and only the rest is sent there', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  scatter.add({ geometry: new THREE.BoxGeometry(), near: 200, items: grid(), shadows: false });
  const [mesh] = group.children;
  const attribute = mesh.instanceMatrix;
  const sent = new Float32Array(attribute.array.length);
  let [numbers, whole] = [0, 0];
  for (let x = 0; x <= 200; x += 11) {
    scatter.update({ x, z: x / 2 }, null);
    // As the renderer does before it draws the mesh.
    for (const { start, count } of attribute.updateRanges) {
      sent.set(attribute.array.subarray(start, start + count), start);
      numbers += count;
    }
    attribute.clearUpdateRanges();
    whole += mesh.count * 16;
    assert.deepEqual(sent.subarray(0, mesh.count * 16), attribute.array.subarray(0, mesh.count * 16), `at ${x}`);
    const spots = drawn(group);
    const within = grid().filter(({ matrix: { elements: e } }) => Math.hypot(e[12] - x, e[14] - x / 2) <= 200);
    assert.equal(new Set(spots.map(p => `${p.x},${p.z}`)).size, within.length);
    assert.equal(spots.length, within.length);
  }
  assert.ok(numbers < whole * 0.96, `${numbers} numbers sent of ${whole}`);
  // With nothing come or gone, nothing is sent.
  const [{ version }, far] = [attribute, { x: 5000, z: 0 }];
  const small = new THREE.Group();
  const few = createScatter(small);
  few.add({ geometry: new THREE.BoxGeometry(), near: 200, items: grid().slice(0, 3), shadows: false });
  few.update({ x: -500, z: -480 }, null);
  const kept = small.children[0].instanceMatrix.version;
  few.update({ x: -500, z: -460 }, null);
  assert.equal(small.children[0].instanceMatrix.version, kept);
  scatter.update(far, null);
  assert.equal(attribute.version, version, 'nothing to send for an empty picture');
});

test('small things are only drawn near the camera', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  scatter.add({ geometry: new THREE.BoxGeometry(), near: 60, items: grid(), shadows: false });
  scatter.update({ x: 100, z: 100 }, null);
  const spots = drawn(group);
  assert.ok(spots.length > 80 && spots.length < 140, `${spots.length} drawn`);
  for (const spot of spots) assert.ok(Math.hypot(spot.x - 100, spot.z - 100) <= 60);
});

/** The sun with its light coming from the way `from` points, on (x, 0, z), and its shadow maps for a camera looking north. */
function sunOn(x, z, from) {
  const sun = new THREE.DirectionalLight();
  const { maps, follow } = createShadowMaps(sun);
  const shineOn = (x, z) => {
    sun.target.position.set(x, 0, z);
    sun.position.copy(from).add(sun.target.position);
    follow({ x: 0, z: -1 });
    for (const map of maps) map.look();
  };
  shineOn(x, z);
  return { maps, shineOn };
}

test('everything standing in one of the sun’s shadow maps casts a shadow into it', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  const items = grid();
  scatter.add({ geometry: new THREE.BoxGeometry(), far: new THREE.BoxGeometry(), shadows: true, items });
  for (const [x, z, height] of [
    [0, 0, 160],
    [210, -130, 45],
  ]) {
    const { maps, shineOn } = sunOn(x, z, new THREE.Vector3(-90, height, -85));
    const holds = map => {
      const casting = new Set(
        drawn(map.level ? scatter.casters(map) : group, { layer: SHADOW_LAYER + map.level }).map(p => `${p.x},${p.z}`),
      );
      const inside = items.filter(({ matrix }) => {
        const at = new THREE.Vector3().setFromMatrixPosition(matrix);
        return map.containsPoint(at) && Math.hypot(at.x - map.middle.x, at.z - map.middle.z) < map.reach;
      });
      assert.ok(inside.length > 100);
      for (const { matrix } of inside) assert.ok(casting.has(`${matrix.elements[12]},${matrix.elements[14]}`));
      return casting.size / inside.length;
    };
    scatter.update({ x, z }, maps);
    // And not much else.
    for (const map of maps) assert.ok(holds(map) < 1.7, `${holds(map)} times what stands in map ${map.level}`);
    // And still so while the car drives on, though not everything is filled in again at once.
    for (let on = 0; on < 200; on += 0.6) {
      shineOn(x, z - on);
      scatter.update({ x, z: z - on }, maps);
      if (Math.round(on / 0.6) % 25 === 0) for (const map of maps) holds(map);
    }
  }
});

test('what is only drawn near the camera casts no shadow where it isn’t drawn, and its shape stays the same', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  const [near, far, furthest, shadow] = [1, 2, 3, 4].map(size => new THREE.BoxGeometry(size, size, size));
  scatter.add({ geometry: near, near: 60, shadows: true, items: grid() });
  const { maps } = sunOn(0, 0, new THREE.Vector3(-90, 90, -85));
  scatter.update({ x: 0, z: 0 }, maps);
  const [, middle, wide] = maps.map(map =>
    drawn(map.level ? scatter.casters(map) : group, { layer: SHADOW_LAYER + map.level }),
  );
  // Give or take how far the camera may go before it is filled again.
  assert.ok(middle.length > 50 && middle.every(({ x, z }) => Math.hypot(x, z) <= 60 + maps[1].room));
  assert.equal(wide.length, 0);
  // What grows as the camera comes nearer has a shadow that grows with it.
  for (const mesh of [...group.children, ...scatter.casters(maps[1]).children])
    if (mesh.castShadow) assert.ok(mesh.customDepthMaterial.defines.DWINDLING);
  group.clear();
  const trees = createScatter(group);
  trees.add({ geometry: near, near: 60, far, furthest, shadow, items: grid() });
  const [close, further, widest] = [0, 1, 2].map(
    level =>
      (level ? trees.casters({ level }) : group).children.find(mesh => mesh.layers.mask === 1 << (SHADOW_LAYER + level))
        .geometry,
  );
  assert.equal(close, further);
  assert.equal(close.attributes.position, shadow.attributes.position);
  assert.equal(widest.attributes.position, furthest.attributes.position);
});

/** A great many kinds, each of an item every 40 m or so, and which of the items each map's meshes hold. */
function manyKinds(group, count, look) {
  const scatter = createScatter(group);
  const spots = [];
  for (let k = 0; k < count; k++) {
    const items = [];
    for (let x = -1400; x <= 1400; x += 40) {
      for (let z = -1400; z <= 1400; z += 40) {
        const spot = { x: x + (k % 6) * 6, z: z + Math.floor(k / 6) * 6 };
        spots.push(spot);
        items.push({ matrix: new THREE.Matrix4().makeTranslation(spot.x, 0, spot.z) });
      }
    }
    scatter.add({ geometry: new THREE.BoxGeometry(), shadows: true, items, ...look });
  }
  const holds = map => {
    const root = map.level ? scatter.casters(map) : group;
    return new Set(drawn(root, { layer: SHADOW_LAYER + map.level }).map(p => `${p.x},${p.z}`));
  };
  /** That all of what stands in `map`, no further than `within` from the camera, is in its meshes. */
  const check = (map, eye, within = Infinity) => {
    const casting = holds(map);
    const at = new THREE.Vector3();
    for (const { x, z } of spots) {
      if (Math.hypot(x - map.middle.x, z - map.middle.z) >= map.reach || !map.containsPoint(at.set(x, 0, z))) continue;
      if (Math.hypot(x - eye.x, z - eye.z) >= within) continue;
      assert.ok(
        casting.has(`${x},${z}`),
        `${x}, ${z} is not in map ${map.level} with the camera at ${eye.x}, ${eye.z}`,
      );
    }
  };
  return { scatter, check };
}

test('what is only drawn so far casts into every map from before it is drawn, so no shadow comes late', () => {
  const group = new THREE.Group();
  const { scatter, check } = manyKinds(group, 2, { near: 170 });
  const { maps, shineOn } = sunOn(0, 0, new THREE.Vector3(-90, 90, -85));
  for (let on = 0; on < 90; on += 0.55) {
    shineOn(0, -on);
    scatter.update({ x: 0, z: -on }, maps);
    for (const map of maps.slice(0, 2)) check(map, { x: 0, z: -on }, 170);
  }
});

test('nothing in a map is missing from it however fast the car goes, and a rising sun has little filled in at a time', () => {
  const group = new THREE.Group();
  const { scatter, check } = manyKinds(group, 30, { far: new THREE.BoxGeometry() });
  const from = new THREE.Vector3();
  const { maps, shineOn } = sunOn(0, 0, from.set(-90, 90, -85));
  scatter.update({ x: 0, z: 0 }, maps);
  // Flat out, on a device that draws thirty frames a second.
  for (let k = 1; k < 420; k++) {
    shineOn(0, -1.1 * k);
    scatter.update({ x: 0, z: -1.1 * k }, maps);
    if (k % 20 === 0) for (const map of maps) check(map, { x: 0, z: -1.1 * k });
  }
  // The sun down low, and everything settled.
  const rise = up => {
    from.set(-180 * Math.cos(up), 180 * Math.sin(up), 0);
    shineOn(0, -460);
    scatter.update({ x: 0, z: -460 }, maps);
  };
  for (let k = 0; k < 120; k++) rise(0.2);
  const sent = () =>
    maps.slice(1).flatMap(map => scatter.casters(map).children.map(mesh => mesh.instanceMatrix.version));
  let [before, most, some] = [sent(), 0, 0];
  const talls = new Set();
  for (let k = 0; k < 900; k++) {
    rise(0.2 + (0.7 * k) / 900);
    talls.add(maps[2].tall);
    const now = sent();
    const filled = now.filter((version, i) => version !== before[i]).length;
    before = now;
    some += filled;
    most = Math.max(most, filled);
    if (k % 30 === 0) for (const map of maps) check(map, { x: 0, z: -460 });
  }
  assert.ok(talls.size > 4 && some > 30, `${talls.size} heights, ${some} meshes filled in`);
  assert.ok(most <= before.length / 3, `${most} of ${before.length} meshes filled in in one frame`);
});

test('a kind that comes in patches is only worked out near the camera, and let go of behind it', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  // Patches every 40 m across a square 800 m wide, each of nine items 5 m apart.
  const middles = [];
  for (let x = -400; x <= 400; x += 40) for (let z = -400; z <= 400; z += 40) middles.push({ x, z });
  const itemsOf = ({ x, z }) => [-5, 0, 5].flatMap(dx => [-5, 0, 5].map(dz => ({ x: x + dx, z: z + dz })));
  const grown = [];
  scatter.addPatches({
    geometry: new THREE.BoxGeometry(),
    near: 100,
    count: middles.length,
    most: 3000,
    scale: 1,
    where: index => ({ ...middles[index], radius: 7.1 }),
    grow(index) {
      grown.push(index);
      const items = itemsOf(middles[index]);
      return {
        matrices: Float32Array.from(items.flatMap(({ x, z }) => new THREE.Matrix4().makeTranslation(x, 0, z).elements)),
        colors: new Float32Array(items.length * 3).fill(1),
      };
    },
  });
  const all = middles.flatMap(itemsOf);
  for (const eye of [
    { x: 0, z: 0 },
    { x: 130, z: -70 },
    { x: 390, z: 395 },
  ]) {
    scatter.update(eye, null);
    const spots = drawn(group);
    const within = all.filter(({ x, z }) => Math.hypot(x - eye.x, z - eye.z) <= 100);
    assert.equal(spots.length, within.length, `at ${eye.x}, ${eye.z}`);
    assert.equal(new Set(spots.map(p => `${p.x},${p.z}`)).size, within.length);
    for (const spot of spots) assert.ok(Math.hypot(spot.x - eye.x, spot.z - eye.z) <= 100);
  }
  // Only the patches that came within reach were ever worked out: far fewer than there are.
  assert.ok(new Set(grown).size < middles.length / 2, `${new Set(grown).size} of ${middles.length} patches worked out`);
  // Staying put works nothing out again; coming back to a place left behind does.
  const before = grown.length;
  scatter.update({ x: 392, z: 395 }, null);
  scatter.update({ x: 399, z: 399 }, null);
  assert.equal(grown.length, before);
  scatter.update({ x: 0, z: 0 }, null);
  assert.ok(grown.length > before);
});

test('shapes drawn flat share the corners their triangles have in common, and look as they did', () => {
  const group = new THREE.Group();
  const scatter = createScatter(group);
  const shape = new THREE.IcosahedronGeometry(2, 1);
  const { count } = shape.attributes.position;
  const colors = new Float32Array(count * 3);
  // One half of its triangles is of one colour and one of another.
  for (let i = 0; i < count; i++) colors.set(Math.floor(i / 3) % 2 ? [1, 0, 0] : [0, 1, 0], i * 3);
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const items = [{ matrix: new THREE.Matrix4() }];
  const flat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  flat.defines = { MANY_CORNERS: '' };
  const smooth = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const material of [flat, smooth]) scatter.add({ geometry: shape, near: 50, shadows: false, material, items });
  const [drawnFlat, drawnSmooth] = group.children.map(mesh => mesh.geometry);
  for (const geometry of [drawnFlat, drawnSmooth]) {
    const { index, attributes } = geometry;
    assert.ok(attributes.position.count < count, 'no corners are shared');
    assert.equal(index.count, count);
    for (const [name, attribute] of Object.entries(attributes)) {
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < attribute.itemSize; k++) {
          const [now, was] = [attribute.getComponent(index.getX(i), k), shape.attributes[name].getComponent(i, k)];
          assert.equal(now, was, `${name} of corner ${i}`);
        }
      }
    }
  }
  assert.ok(!drawnFlat.attributes.normal, 'a flat face goes by its own slope');
  assert.ok(drawnSmooth.attributes.normal, 'a smooth one goes by its corners');
});
