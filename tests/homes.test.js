import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { PartsBuilder, createSmoke } from '../src/world/build.js';
import { castRun, castingInto, plainerIndex } from '../src/world/casting.js';
import { runToEnd } from '../src/core/slices.js';
import { WINDOW_TURNS, smoothWindowMaterial } from '../src/world/windowlight.js';
import { useModels } from '../src/vehicles/modelled.js';
import { building, farShapeOf, glassOn, kitOf } from '../src/world/landmarks/homes.js';
import { FAR_LEAST, farFrom } from '../src/world/farshapes.js';
import { PUFF_APART, PUFF_SWELL, THICK } from '../src/world/flames.js';
import { buildCampsites } from '../src/world/landmarks/camp.js';
import { buildFarm } from '../src/world/landmarks/farm.js';
import { buildWindmill } from '../src/world/landmarks/windmill.js';
import { buildDepot } from '../src/world/landmarks/depot.js';
import { buildVillage } from '../src/world/landmarks/village.js';
import { litAtNight } from '../src/world/landmarks/house.js';

const HOMES = ['cabin', 'farmhouse', 'barn', 'silo', 'windmill', 'firestation', 'depot'];
const WITH_WINDOWS = HOMES.filter(name => name !== 'silo');

const inCode = run => {
  useModels(false);
  try {
    return run();
  } finally {
    useModels(true);
  }
};

const builtBy = build => {
  const scene = new THREE.Group();
  const obstacles = [];
  const made = build(scene, obstacles);
  const meshes = [];
  scene.traverse(object => object.isMesh && meshes.push(object));
  return { made, meshes, obstacles };
};

test('a building from its model is one mesh, its panes lit at night in their turns and the rest of it dark', () => {
  for (const name of WITH_WINDOWS) {
    const parts = new PartsBuilder();
    building(name).add(parts, { x: 5, y: 2, z: -3, ry: 0.7 });
    const { geometry, material, children } = parts.mesh();
    assert.equal(material, smoothWindowMaterial, name);
    assert.equal(children.length, 1, `${name}: the glow round its windows`);
    const { glow, position } = geometry.attributes;
    assert.equal(glow.count, position.count);
    const lit = [...glow.array].filter(Boolean);
    assert.ok(lit.length && lit.length < glow.count * 0.2, `${name}: ${lit.length} of ${glow.count} corners are lit`);
    assert.ok(lit.every(value => value > 0.1 && value < WINDOW_TURNS));
    // A triangle is lit in one turn all over.
    for (let i = 0; i < glow.count; i += 3) {
      const turns = [0, 1, 2].map(k => (glow.getX(i + k) ? Math.floor(glow.getX(i + k)) : -1));
      assert.ok(
        turns.every(turn => turn === turns[0]),
        name,
      );
    }
  }
});

test('each lit window of a model has one glow round it, however its pane is cut into triangles', () => {
  const parts = new PartsBuilder();
  building('depot').add(parts, {}, ['end']);
  const [points] = parts.mesh().children;
  // Of the three windows in the end wall two are lit.
  assert.equal(points.geometry.attributes.position.count, 2);
});

test('a pane with its edges, and a lamp with all its sides, have one glow each, the pane towards its front and the lamp all round', () => {
  const lit = geometry => litAtNight(geometry, 1, 1);
  const pane = new THREE.BoxGeometry(0.3, 0.3, 0.04).toNonIndexed();
  // Without the face at its back, as a plate on a wall is made: the last but one of a box's six sides is its front.
  const front = new THREE.BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(pane.attributes))
    front.setAttribute(name, new THREE.BufferAttribute(array.slice(0, 30 * itemSize), itemSize));
  const parts = new PartsBuilder();
  parts.add(lit(front), '#ffffff', { x: 0, y: 1, z: 0 });
  parts.add(lit(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 8)), '#ffffff', { x: 3, y: 1, z: 0 });
  const [points] = parts.mesh().children;
  const { position, facing } = points.geometry.attributes;
  assert.equal(position.count, 2);
  const faces = [0, 1].map(i =>
    [facing.getX(i), facing.getY(i), facing.getZ(i)].map(v => Math.round(v * 100) / 100 + 0),
  );
  assert.deepEqual(faces, [
    [0, 0, 1],
    [0, 0, 0],
  ]);
});

test('the front of a model is the front of the place it is put in, and its mirror image is the right way out', () => {
  for (const mirrored of [false, true]) {
    const parts = new PartsBuilder();
    building('depot').add(parts, {}, ['end'], mirrored);
    const { position, normal } = parts.geometry().attributes;
    const [a, b, c, n] = [0, 0, 0, 0].map(() => new THREE.Vector3());
    let [middle, wrong] = [0, 0];
    for (let i = 0; i < position.count; i += 3) {
      [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, i + k));
      middle += (a.x + b.x + c.x) / position.count;
      n.fromBufferAttribute(normal, i);
      if (b.sub(a).cross(c.sub(a)).dot(n) < 0) wrong++;
    }
    assert.ok(mirrored ? middle < -11 : middle > 11, `the end stands at ${middle}`);
    assert.equal(wrong, 0);
  }
});

test('where the models cannot be had the buildings are built in code, with as many meshes', () => {
  assert.equal(
    inCode(() => building('cabin')),
    null,
  );
  for (const build of [buildCampsites, buildFarm, buildWindmill, buildDepot, buildVillage]) {
    const modelled = builtBy(build);
    const coded = inCode(() => builtBy(build));
    // The fire engine outside its station is drawn in more pieces from its model than in code. The camp's tent,
    // its seats and its firewood come only as models: without them the cabin and the fire are all there is.
    const missing = build === buildCampsites ? 1 : 0;
    if (build !== buildVillage) assert.equal(modelled.meshes.length, coded.meshes.length + missing, build.name);
    assert.ok(modelled.obstacles.length >= coded.obstacles.length, build.name);
    assert.deepEqual(Object.keys(modelled.made ?? {}), Object.keys(coded.made ?? {}), build.name);
  }
});

test('the sails of the windmill turn about its hub, clear of the ground', () => {
  const scene = new THREE.Group();
  const mill = buildWindmill(scene, []);
  const sails = [];
  scene.traverse(object => object.isMesh && object.parent !== scene.children[0] && sails.push(object));
  assert.equal(sails.length, 1);
  const before = sails[0].rotation.z;
  mill.update(1);
  assert.ok(sails[0].rotation.z < before);
  const { position } = sails[0].geometry.attributes;
  const { min, max } = new THREE.Box3().setFromBufferAttribute(position);
  const reach = Math.max(
    ...Array.from({ length: position.count }, (_, i) => Math.hypot(position.getX(i), position.getY(i))),
  );
  assert.ok(Math.abs(min.x + max.x) < 0.1 && Math.abs(min.y + max.y) < 0.1, 'they are built round the hub');
  assert.ok(sails[0].parent.position.y - reach > 1.8, 'their tips pass over whoever stands under them');
});

/** A camera `away` metres from the middle of the `k`th thing of `mesh` that has a far shape, level with it. */
const cameraAt = (mesh, k, away, angle = 50) => {
  const { x, y, z } = mesh.geometry.userData.far[k];
  const camera = new THREE.PerspectiveCamera(angle, 1.6, 0.5, 4000);
  camera.position.set(x + away, y, z);
  camera.lookAt(x, y, z);
  camera.updateMatrixWorld();
  return camera;
};

/** Has `mesh` made ready to be drawn through `camera`, as the renderer does, and says what it then draws: [the first corner, how many]. */
const drawnFrom = (mesh, camera) => {
  mesh.onBeforeRender(null, null, camera);
  const { start, count } = mesh.geometry.drawRange;
  return [start, count];
};

test('a building brings its far shape into the mesh of its place, after everything else, and near to none of it is drawn', () => {
  const parts = new PartsBuilder();
  parts.box(2, 1, 2, '#777777', { x: 30 });
  building('fishinghut').add(parts, { x: 5, z: -3, ry: 0.7 });
  const alone = parts.geometry().attributes.position.count;
  const mesh = parts.mesh();
  const { geometry } = mesh;
  const [hut] = geometry.userData.far;
  const far = farShapeOf('fishinghut');
  assert.equal(geometry.userData.near, alone, 'whatever else asks for the shape has the near one alone');
  assert.equal(hut.far, far.triangles * 3);
  assert.equal(hut.near, far.near * 3);
  assert.equal(geometry.attributes.position.count, alone + hut.far);
  assert.deepEqual([geometry.drawRange.start, geometry.drawRange.count], [0, alone]);
  assert.ok(far.triangles < far.near / 10, `${far.triangles} triangles for ${far.near}`);
  // The box that was added first lies between the two: it is drawn with either.
  const { position } = geometry.attributes;
  assert.ok(Math.abs(position.getX(hut.near) - 30) <= 1.01, 'the near shape comes first, then the rest');
});

test('from far off a building is drawn as its far shape, and one stopped at the line sees no flicker', () => {
  const parts = new PartsBuilder();
  parts.box(2, 1, 2, '#777777', { x: 30 });
  building('fishinghut').add(parts, {});
  const mesh = parts.mesh();
  const [hut] = mesh.geometry.userData.far;
  const { near } = mesh.geometry.userData;
  // How far apart the two are is read from the record, not worked out as the place is put up.
  const { fishinghut } = JSON.parse(readFileSync(new URL('../models/far.json', import.meta.url), 'utf8'));
  assert.deepEqual([hut.apart, hut.outline], [fishinghut.apart, fishinghut.outline]);
  const line = farFrom(hut.apart);
  assert.ok(line > FAR_LEAST && line < 2000, `it takes over at ${line} m`);
  const [asNear, asFar] = [
    [0, near],
    [hut.near, near - hut.near + hut.far],
  ];
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, 20)), asNear);
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, line * 1.02)), asNear, 'not yet, a little past the line');
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, line * 1.06)), asFar);
  assert.equal(mesh.userData.drawnFar(), 1);
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, line * 0.98)), asFar, 'nor back, a little short of it');
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, line * 0.94)), asNear);
  // Through a wider lens everything is smaller, and the far shape does sooner.
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, line * 0.9, 62)), asFar);
});

test('the smoke of a chimney is balls from near and squares with the ball drawn on them from far off, a fortieth of the triangles', () => {
  const scene = new THREE.Scene();
  const { puffs } = createSmoke(scene, new THREE.Vector3(40, 6, -20), { count: 7, size: 0.6 });
  const middle = puffs.boundingSphere.center;
  const triangles = () => {
    const { index, attributes } = puffs.geometry;
    return ((index ?? attributes.position).count / 3) * puffs.count;
  };
  const from = away => {
    const camera = new THREE.PerspectiveCamera(50, 1.6, 0.5, 4000);
    camera.position.set(middle.x + away, middle.y, middle.z);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    puffs.onBeforeRender(null, null, camera);
    return [triangles(), puffs.material.customProgramCacheKey()];
  };
  const [round, drawn] = [
    [7 * THICK * 80, 'smoke'],
    [7 * THICK * 2, 'smoke drawn'],
  ];
  // The biggest puff is 1.4 m across its half and its faces lie 9 cm inside the ball: two dots of the picture at 52 m.
  const line = farFrom(0.6 * PUFF_SWELL * PUFF_APART);
  assert.ok(line > FAR_LEAST && line < 60, `it takes over at ${line} m`);
  assert.deepEqual(from(20), round);
  assert.deepEqual(from(line * 1.02), round, 'not yet, a little past the line');
  assert.deepEqual(from(line * 1.06), drawn);
  assert.deepEqual(from(600), drawn);
  assert.deepEqual(from(line * 0.98), drawn, 'nor back, a little short of it');
  assert.deepEqual(from(line * 0.94), round);
  // A place that colours its smoke has it that colour from far off too.
  from(20);
  puffs.material.setValues({ color: '#f1f3f0', opacity: 0.2 });
  from(600);
  assert.deepEqual([puffs.material.color.getHexString(), puffs.material.opacity], ['f1f3f0', 0.2]);
  // A small chimney's is no nearer than any far shape.
  const small = createSmoke(scene, new THREE.Vector3(), { size: 0.35 }).puffs;
  const close = new THREE.PerspectiveCamera(50, 1.6, 0.5, 4000);
  close.position.copy(small.boundingSphere.center).x += FAR_LEAST * 0.9;
  close.updateMatrixWorld();
  small.onBeforeRender(null, null, close);
  assert.equal(small.geometry.attributes.position.count, 240);
  // The square is as wide as the ball.
  from(600);
  puffs.geometry.computeBoundingBox();
  assert.deepEqual(
    puffs.geometry.boundingBox.max.toArray().map(value => +value.toFixed(5)),
    [0.6, 0.6, 0],
  );
});

test('a building casts its shadow with its far shape into a map too coarse to show the difference, near or far', () => {
  const parts = new PartsBuilder();
  parts.box(2, 1, 2, '#777777', { x: 30 });
  building('fishinghut').add(parts, {});
  const mesh = parts.mesh();
  const { geometry } = mesh;
  const [hut] = geometry.userData.far;
  const { near } = geometry.userData;
  const [asNear, asFar] = [
    [0, near],
    [hut.near, near - hut.near + hut.far],
  ];
  assert.ok(hut.outline > 0.1 && hut.outline <= hut.apart, `its outline is ${hut.outline} m off`);
  assert.deepEqual(castRun(geometry, hut.outline * 0.9), asNear);
  assert.deepEqual(castRun(geometry, hut.outline * 1.1), asFar);
  const cast = () => {
    mesh.onBeforeShadow(null, mesh, null, null, geometry);
    const { start, count } = geometry.drawRange;
    mesh.onAfterShadow(null, mesh, null, null, geometry);
    return [start, count];
  };
  for (const away of [20, farFrom(hut.apart) * 2]) {
    const shown = drawnFrom(mesh, cameraAt(mesh, 0, away));
    castingInto(hut.outline * 0.9);
    assert.deepEqual(cast(), asNear, `into a fine map, from ${away} m`);
    castingInto(hut.outline * 1.1);
    assert.deepEqual(cast(), asFar, `into a coarse map, from ${away} m`);
    const { start, count } = geometry.drawRange;
    assert.deepEqual([start, count], shown, 'and what is on show is put back');
  }
  // Where only some blocks of it are drawn into a map they are of its near shape.
  geometry.addGroup(0, 300, 0);
  assert.deepEqual(cast(), asNear);
  geometry.clearGroups();
  // The plainer shape made for a coarse map is made of the far shape too, and of the near one for a finer map.
  const [fine, coarse] = [hut.outline * 0.9, hut.outline * 1.1].map(dot => runToEnd(plainerIndex(geometry, dot)));
  assert.ok(coarse.length > 30 && coarse.length < asFar[1], `${coarse.length} corners of ${asFar[1]}`);
  assert.ok(
    coarse.length < fine.length / 2,
    `${coarse.length} corners for a coarse map, ${fine.length} for a fine one`,
  );
  castingInto(0);
});

test('the buildings of one place change over one by one, the one whose far shape has the closest outline first', () => {
  const parts = new PartsBuilder();
  building('fishinghut').add(parts, { x: 6 });
  building('parkbench').add(parts, { x: -6 });
  building('picnictable').add(parts, { z: 8 });
  const mesh = parts.mesh();
  const things = mesh.geometry.userData.far;
  const { near } = mesh.geometry.userData;
  assert.equal(things.length, 3);
  assert.ok(
    things.every((thing, k) => !k || thing.outline >= things[k - 1].outline),
    'in the order of how far their outlines are off',
  );
  assert.equal(
    things.reduce((sum, thing) => sum + thing.near, 0),
    near,
    'nothing else is in this mesh',
  );
  /** What is drawn with the first `k` of them far off. */
  const run = k => [
    things.slice(0, k).reduce((sum, thing) => sum + thing.near, 0),
    near + things.slice(0, k).reduce((sum, thing) => sum + thing.far - thing.near, 0),
  ];
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, 20)), run(0));
  for (const away of [60, 120, 250, 400, 700, 1500]) {
    // From near again each time: as many as are past their lines one after another, from the first.
    drawnFrom(mesh, cameraAt(mesh, 0, 20));
    const camera = cameraAt(mesh, 0, away);
    const eye = camera.position;
    const first = things.findIndex(
      thing => Math.hypot(thing.x - eye.x, thing.y - eye.y, thing.z - eye.z) < farFrom(thing.apart) * 1.04,
    );
    const count = first < 0 ? things.length : first;
    assert.deepEqual(drawnFrom(mesh, camera), run(count), `from ${away} m, the first ${count}`);
    assert.equal(mesh.userData.drawnFar(), count);
  }
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, 3000)), run(3), 'from far enough, the far shapes alone');
  assert.equal(run(3)[0], near);
});

test('the far shape has the glass of the building on it: the same panes, lit in the same turns, with one glow each', () => {
  for (const name of ['fishinghut', 'turfhouse', 'stavechurch', 'mountainhut']) {
    const parts = new PartsBuilder();
    building(name).add(parts, { x: 3, ry: 1 });
    const mesh = parts.mesh();
    const { near } = mesh.geometry.userData;
    const { glow, position } = mesh.geometry.attributes;
    const turnsIn = (from, to) => {
      const turns = new Set();
      for (let i = from; i < to; i++) if (glow.getX(i) > 0) turns.add(Math.floor(glow.getX(i)));
      return [...turns].sort();
    };
    assert.ok(turnsIn(0, near).length, `${name} has lit panes`);
    assert.deepEqual(turnsIn(near, position.count), turnsIn(0, near), name);
    // The glow round each lit window is the near shape's: set down in pieces a building that is no kit has no far shape.
    const pieces = new PartsBuilder();
    building(name).add(
      pieces,
      { x: 3, ry: 1 },
      building(name).file.parts.map(node => node.name),
    );
    const alone = pieces.mesh();
    assert.equal(alone.geometry.userData.far, undefined);
    assert.equal(
      mesh.children[0].geometry.attributes.position.count,
      alone.children[0].geometry.attributes.position.count,
      name,
    );
  }
});

test('a lantern with glass all round hangs on the wall of a far shape as it does on the building, whichever way it is turned', () => {
  const node = (geometry, colour, matrix = new THREE.Matrix4()) => {
    const plain = geometry.toNonIndexed();
    const { count } = plain.attributes.position;
    plain.userData.shade = new Float32Array(count).fill(1);
    const { r, g, b } = new THREE.Color(colour);
    return {
      name: 'lamp',
      geometry: plain,
      base: Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]),
      modelMatrix: matrix,
    };
  };
  // A wall 4 m wide and its lantern 20 cm before it, both turned about the same spot.
  const wall = new THREE.BoxGeometry(4, 3, 0.3).translate(0, 0, -0.15).toNonIndexed();
  // Turned about itself a quarter at a time, so that each of its sides is the first of them in turn.
  const sides = [0, 1, 2, 3].map(quarter =>
    new THREE.CylinderGeometry(0.127, 0.085, 0.225, 4)
      .rotateY(Math.PI / 4 + (quarter * Math.PI) / 2)
      .translate(0, 0, 0.2),
  );
  const round = new THREE.BoxGeometry(6, 5, 6).toNonIndexed();
  for (let turn = 0; turn < 40; turn++) {
    const matrix = new THREE.Matrix4().makeRotationY(turn * 0.157).setPosition(turn * 0.37, 1.1, turn * -0.83);
    const corners = geometry => geometry.clone().applyMatrix4(matrix).attributes.position.array;
    const lantern = [node(sides[turn % 4], '#b9b29a', matrix)];
    const set = glassOn(lantern, corners(wall), 0.02);
    assert.equal(typeof set, 'object', `turned ${turn} times: ${set}`);
    assert.equal(set.moved, 0);
    assert.equal(set.geometry.attributes.position.count, 48, 'all of its glass');
    // One that is inside the far shape altogether is still refused.
    assert.match(glassOn(lantern, corners(round), 0.02), /hides the window of lamp/);
  }
});

test('a painted building is painted the same from far off, and one with nothing to paint there stays as it is', () => {
  const red = corner => corner[0] > 0.3 && corner[1] < 0.05 && corner[2] < 0.05;
  const reds = (geometry, from, to) => {
    const { color } = geometry.attributes;
    let count = 0;
    for (let i = from; i < to; i++) if (red([color.getX(i), color.getY(i), color.getZ(i)])) count++;
    return count;
  };
  const parts = new PartsBuilder();
  building('turfhouse').add(parts, {}, null, true, { walls: '#ff0000' });
  const { geometry } = parts.mesh();
  const { near } = geometry.userData;
  assert.ok(reds(geometry, 0, near) > 30, 'its walls are red');
  assert.ok(reds(geometry, near, geometry.attributes.position.count) >= 12, 'and so are those of its far shape');

  const other = new PartsBuilder();
  building('turfhouse').add(other, {}, null, false, { house: '#ff0000' });
  assert.equal(other.mesh().geometry.userData.far, undefined, 'there is no far.house to paint');
});

test('each piece of a kit brings a far shape of its own every time it is set down: the depot is six things, and all of it changes over', () => {
  const { meshes } = builtBy(buildDepot);
  const mesh = meshes.find(mesh => mesh.geometry.userData.far);
  const { geometry } = mesh;
  const { near, far: things } = geometry.userData;
  const record = JSON.parse(readFileSync(new URL('../models/far.json', import.meta.url), 'utf8'));
  assert.equal(farShapeOf('depot').why, 'it is a kit of pieces, each with a far shape of its own');
  assert.equal(things.length, 6, 'four bays and two ends');
  for (const [piece, times] of [
    ['bay', 4],
    ['end', 2],
  ]) {
    const far = farShapeOf('depot', piece);
    const row = record[`depot/${piece}`];
    assert.ok(far.fit, `${piece} is ${far.apart.toFixed(2)} m from its far shape, ${far.where}`);
    const set = things.filter(thing => thing.near === far.near * 3 && thing.far === far.triangles * 3);
    assert.equal(set.length, times, `${piece} is set down ${times} times`);
    // Measured by itself, and read from the record under its own name.
    for (const thing of set) assert.deepEqual([thing.apart, thing.outline], [row.apart, row.outline]);
    // Each about its own middle, so the near end of a long building changes over after the far end.
    for (const [k, thing] of set.entries())
      for (const other of set.slice(k + 1))
        assert.ok(Math.hypot(thing.x - other.x, thing.z - other.z) > 5, `two of ${piece} stand apart`);
  }
  const [nearOnes, farOnes] = ['near', 'far'].map(which => things.reduce((sum, thing) => sum + thing[which], 0));
  assert.ok(farOnes < nearOnes / 4, `${farOnes / 3} triangles for ${nearOnes / 3}`);
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, 20)), [0, near]);
  assert.deepEqual(drawnFrom(mesh, cameraAt(mesh, 0, 400)), [nearOnes, near - nearOnes + farOnes]);
  // The far shapes have the glass of their pieces on them, lit in the same turns, and the mirrored end is the right way out.
  const { glow, position, normal } = geometry.attributes;
  const turnsIn = (from, to) => {
    const turns = new Set();
    for (let i = from; i < to; i++) if (glow.getX(i) > 0) turns.add(Math.floor(glow.getX(i)));
    return [...turns].sort();
  };
  assert.ok(turnsIn(0, nearOnes).length >= 3, 'the depot has lit panes');
  assert.deepEqual(turnsIn(near, position.count), turnsIn(0, nearOnes));
  const [a, b, c, out, said] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());
  for (let i = near; i < position.count; i += 3) {
    out.crossVectors(
      b.fromBufferAttribute(position, i + 1).sub(a.fromBufferAttribute(position, i)),
      c.fromBufferAttribute(position, i + 2).sub(a),
    );
    if (out.length() < 1e-6) continue;
    assert.ok(out.normalize().dot(said.fromBufferAttribute(normal, i)) > 0.5, `the far triangle at ${i} faces out`);
  }
});

test('pieces of a kit added together change over as one thing, and a piece with no far shape is drawn as it is', () => {
  const together = new PartsBuilder();
  building('depot').add(together, {}, ['bay', 'end']);
  const [bay, end] = ['bay', 'end'].map(piece => farShapeOf('depot', piece));
  const [thing, ...more] = together.mesh().geometry.userData.far;
  assert.equal(more.length, 0);
  assert.deepEqual([thing.near, thing.far], [(bay.near + end.near) * 3, (bay.triangles + end.triangles) * 3]);
  assert.ok(Math.abs(thing.apart - Math.max(bay.apart, end.apart)) < 0.001, 'as far apart as the worst of them');

  // The stone logs of the petrified wood have far shapes, its chips have none.
  assert.deepEqual(kitOf('petrified'), ['long', 'short']);
  const chips = new PartsBuilder();
  building('petrified').add(chips, {}, ['chips']);
  assert.equal(chips.mesh().geometry.userData.far, undefined);
  const all = new PartsBuilder();
  building('petrified').add(all, {});
  const { near, far: things } = all.mesh().geometry.userData;
  const logs = ['long', 'short'].reduce((sum, piece) => sum + farShapeOf('petrified', piece).near, 0);
  assert.equal(things.length, 1);
  assert.equal(things[0].near, logs * 3);
  assert.ok(near > things[0].near, 'the chips are in the mesh, and not in what changes over');
});

test('a place of two hundred things that change over takes a frame next to nothing to keep', () => {
  // Two hundred small things in one mesh, as a big building of windows, bays and piers is.
  const parts = new PartsBuilder();
  const [block, slab] = [new THREE.BoxGeometry(1, 2, 1), new THREE.BoxGeometry(1, 2, 0.2)];
  for (let k = 0; k < 200; k++) {
    const at = new THREE.Matrix4().makeTranslation((k % 20) * 3, 1, Math.floor(k / 20) * 3);
    parts.addNearAndFar([[block, '#888888', at]], [[slab, '#888888', at]], {
      x: (k % 20) * 3,
      y: 1,
      z: Math.floor(k / 20) * 3,
      apart: 0.1 + (k % 7) * 0.05,
      outline: 0.05 + (k % 5) * 0.02,
    });
  }
  const mesh = parts.mesh();
  const { geometry } = mesh;
  assert.equal(geometry.userData.far.length, 200);
  const [close, away] = [cameraAt(mesh, 0, 10), cameraAt(mesh, 0, 900)];
  assert.equal((drawnFrom(mesh, away), mesh.userData.drawnFar()), 200);
  // A frame: the picture once, and the shadow maps it is cast into, each with its own dots.
  const frame = camera => {
    mesh.onBeforeRender(null, null, camera);
    for (const dot of [0.04, 0.3]) {
      castingInto(dot);
      mesh.onBeforeShadow(null, mesh, null, null, geometry);
      mesh.onAfterShadow(null, mesh, null, null, geometry);
    }
  };
  const FRAMES = 2000;
  const took = [];
  for (let round = 0; round < 7; round++) {
    const from = performance.now();
    for (let k = 0; k < FRAMES; k++) frame(k % 2 ? close : away);
    took.push((performance.now() - from) / FRAMES);
  }
  castingInto(0);
  const usual = took.sort((a, b) => a - b)[3];
  // It measures about 0.0015 ms; a frame is 16.7 ms long.
  assert.ok(usual < 0.05, `${usual.toFixed(4)} ms a frame`);
});

test('a building with no far shape is drawn as it is from any distance, as is one built in code', () => {
  assert.equal(farShapeOf('firestation').why, 'it has no far shape');
  const parts = new PartsBuilder();
  building('firestation').add(parts, {});
  const mesh = parts.mesh();
  assert.equal(mesh.geometry.userData.far, undefined);
  assert.equal(mesh.geometry.drawRange.count, Infinity);
  assert.equal(mesh.onBeforeRender, THREE.Object3D.prototype.onBeforeRender);
  const typed = new PartsBuilder();
  typed.box(1, 1, 1, '#888888');
  assert.equal(typed.mesh().geometry.drawRange.count, Infinity);
});
