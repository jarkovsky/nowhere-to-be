import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STALKS, cropStalks, showStalks } from '../src/world/stalks.js';
import { MEADOW, WHEAT } from '../src/world/landmarks/fields.js';

/** A plot of six lanes, each six metres wide and sixty long, turned a quarter and set down away from the origin. */
const PLOT = { x0: -18, x1: 18, z0: 0, z1: 60 };
const LANES = { lanes: 6, width: 6, length: 60, way: lane => (lane % 2 ? -1 : 1) };
const point = (lx, lz) => ({ x: 200 + lz, z: -80 - lx });
const GROUND = 3;

const sow = (stand = WHEAT, row = 0.6) =>
  cropStalks({
    plot: PLOT,
    point,
    lanes: LANES,
    stand,
    row,
    corner: 1.4,
    ground: () => GROUND,
    height: () => stand.height,
    ripeness: () => 0.5,
  });

/** A camera standing at (lx, lz) of the plot, as high as a driver's, looking the way (dx, dz) goes in it. */
function cameraAt(lx, lz, [dx, dz] = [0, 1]) {
  const camera = new THREE.PerspectiveCamera(55, 1.6, 0.1, 2000);
  const [eye, ahead] = [point(lx, lz), point(lx + dx * 10, lz + dz * 10)];
  camera.position.set(eye.x, GROUND + 2, eye.z);
  camera.lookAt(ahead.x, GROUND + 1, ahead.z);
  camera.updateMatrixWorld();
  return camera;
}

/** The frustum of what `camera` sees. */
const viewOf = camera =>
  new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );

/** Where each sheaf of a tile's geometry stands, as text, and their ranks: the lowest any of its stalks has. */
function sheaves(geometry) {
  const { array } = geometry.attributes.sheaf;
  const found = new Map();
  for (let k = 0; k < array.length; k += 4) {
    const place = `${array[k]},${array[k + 1]},${array[k + 2]}`;
    found.set(place, Math.min(found.get(place) ?? Infinity, array[k + 3]));
  }
  return found;
}

test('near the camera every sheaf of a crop is drawn, further off a share of them, and beyond that none', () => {
  const stalks = sow();
  // Standing in the middle of the plot and looking every way: with rows 0.6 m apart the tiles are square.
  showStalks(cameraAt(0, 30), null);
  const side = STALKS.tile;
  let [near, far] = [0, 0];
  for (let i = 0; PLOT.x0 + i * side < PLOT.x1 - 0.01; i++) {
    for (let k = 0; PLOT.z0 + k * side < PLOT.z1 - 0.01; k++) {
      const [tx, tz] = [PLOT.x0 + i * side, PLOT.z0 + k * side];
      const away = Math.hypot(Math.max(0, tx, -tx - side), Math.max(0, tz - 30, 30 - tz - side));
      if (away < STALKS.near) near++;
      else if (away <= STALKS.far) far++;
    }
  }
  assert.deepEqual(stalks.getState(), { near, far });
  assert.ok(near > 80 && far > 160, `${near} near and ${far} far`);
  const [whole, thinned] = stalks.meshes.map(mesh => mesh.geometry);
  assert.equal(whole.instanceCount, near);
  assert.equal(thinned.instanceCount, far);
  assert.ok(stalks.meshes.every(mesh => mesh.visible));
  // The tiles are where they were said to be, in the plot's frame.
  const first = [...whole.attributes.tile.array.slice(0, 2)];
  assert.ok(first[0] >= PLOT.x0 && first[0] < PLOT.x1 && first[1] >= PLOT.z0 && first[1] < PLOT.z1, `${first}`);

  showStalks(cameraAt(0, 30 + 400), null);
  assert.deepEqual(stalks.getState(), { near: 0, far: 0 });
  assert.equal(whole.instanceCount + thinned.instanceCount, 0);
  // With nothing to draw they are not looked at.
  assert.ok(stalks.meshes.every(mesh => !mesh.visible));
});

test('tiles picked while the stalks were not drawn are all sent to the graphics card once they are', () => {
  const stalks = sow();
  const { tile } = stalks.meshes[0].geometry.attributes;
  showStalks(cameraAt(0, 30), null);
  const many = stalks.getState().near;
  // Not drawn yet, and the camera is now in a corner of the plot, with fewer tiles near it.
  showStalks(cameraAt(-17, 1), null);
  assert.ok(stalks.getState().near < many);
  assert.deepEqual(tile.updateRanges, [{ start: 0, count: many * 2 }]);
  // Sent, as three.js does it; then nothing more is, until the tiles change.
  tile.clearUpdateRanges();
  tile.onUploadCallback();
  const { version } = tile;
  showStalks(cameraAt(-17, 1), null);
  assert.equal(tile.version, version);
  showStalks(cameraAt(-10, 8), null);
  assert.ok(tile.version > version);
  assert.equal(tile.updateRanges[0].start, 0);
});

test('only the tiles the camera sees are drawn', () => {
  const stalks = sow();
  const camera = cameraAt(0, 30);
  showStalks(camera, null);
  const all = stalks.getState();
  showStalks(camera, viewOf(camera));
  const ahead = stalks.getState();
  assert.ok(ahead.near > 0 && ahead.near < all.near * 0.6, `${ahead.near} of ${all.near} near`);
  assert.ok(ahead.far > 0 && ahead.far < all.far * 0.6, `${ahead.far} of ${all.far} far`);
  // Looking the other way it sees the other tiles: together, every one at least.
  const back = cameraAt(0, 30, [0, -1]);
  showStalks(back, viewOf(back));
  const behind = stalks.getState();
  assert.ok(ahead.near + behind.near < all.near * 1.2 && ahead.far + behind.far < all.far);
});

test('the tiles a machine has cut are left out, lane by lane', () => {
  const stalks = sow();
  const camera = cameraAt(0, 30);
  showStalks(camera, null);
  const whole = stalks.getState();
  // Three of the six lanes cut: the tiles wholly in them are gone, those reaching into the fourth are not.
  stalks.cut(LANES.length * 3);
  showStalks(camera, null);
  const half = stalks.getState();
  const left = (half.near + half.far) / (whole.near + whole.far);
  assert.ok(left > 0.5 && left < 0.6, `${left.toFixed(2)} of the tiles are left`);
  // All six cut.
  stalks.cut(LANES.length * 6);
  showStalks(camera, null);
  assert.deepEqual(stalks.getState(), { near: 0, far: 0 });
  // And it grows back.
  stalks.cut(-1e6);
  showStalks(camera, null);
  assert.deepEqual(stalks.getState(), whole);
});

test("a far tile's sheaves are some of the near one's, the same share all over it, each of fewer stalks", () => {
  for (const [stand, row] of [
    [WHEAT, 0.6],
    [WHEAT, 1.2],
    [MEADOW, 0.75],
  ]) {
    const [near, far] = sow(stand, row).meshes.map(mesh => mesh.geometry);
    const [every, kept] = [sheaves(near), sheaves(far)];
    const share = kept.size / every.size;
    assert.ok(Math.abs(share - STALKS.share) < 0.04, `${stand.name}: ${share.toFixed(2)} of the sheaves are kept`);
    for (const [place, rank] of kept) {
      assert.equal(every.get(place), rank, `${stand.name}: a far sheaf at ${place} is not a near one`);
      assert.ok(rank < STALKS.share);
    }
    // What a far tile leaves out of the near one is marked to go before the tile changes over.
    const ranks = [...near.attributes.sheaf.array].filter((_, k) => k % 4 === 3);
    assert.ok(Math.max(...far.attributes.sheaf.array.filter((_, k) => k % 4 === 3)) < STALKS.share);
    const staying = ranks.filter(rank => rank < STALKS.share).length;
    assert.ok(staying > 0 && staying < ranks.length * 0.5, `${stand.name}: ${staying} of ${ranks.length} corners stay`);
    // Spread evenly: about the same share in each quarter of the tile.
    const width = Math.max(...[...every.keys()].map(place => +place.split(',')[0]));
    for (const [qx, qz] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const inQuarter = place => {
        const [x, z] = place.split(',').map(Number);
        const half = STALKS.tile / 2;
        return x > (width / 2) * qx && x <= (width / 2) * (qx + 1) && z > half * qz && z <= half * (qz + 1);
      };
      const [all, some] = [every, kept].map(found => [...found.keys()].filter(inQuarter).length);
      assert.ok(Math.abs(some / all - STALKS.share) < 0.15, `${stand.name}: ${some} of ${all} in a quarter`);
    }
    assert.ok(far.index.count / kept.size < near.index.count / every.size, 'fewer stalks to a sheaf');
  }
});

test('a tile of stalks stays cheap enough to draw a field of', () => {
  // What is drawn standing in the middle of a field, looking along it.
  const stalks = sow();
  const camera = cameraAt(0, 4);
  showStalks(camera, viewOf(camera));
  const triangles = stalks.meshes.reduce(
    (sum, { geometry }) => sum + (geometry.index.count / 3) * geometry.instanceCount,
    0,
  );
  assert.ok(triangles > 40000, `${triangles} triangles is too few to look like a crop`);
  assert.ok(triangles < 160000, `${triangles} triangles`);
});

test("the stalks' shader finds its places in three's own", () => {
  const [mesh] = sow().meshes;
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.lambert.vertexShader,
    fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
  };
  mesh.material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vec3 transformed = stalkPosition;'));
  assert.ok(shader.vertexShader.includes('vec3 objectNormal = stalkNormal;'));
  assert.ok(!shader.vertexShader.includes('#include <begin_vertex>'));
  assert.ok(!shader.vertexShader.includes('#include <beginnormal_vertex>'));
  assert.ok(shader.fragmentShader.includes('diffuseColor.rgb = vStalkColor;'));
  assert.ok(shader.fragmentShader.includes('nonPerturbedNormal = normal;'));
  for (const name of ['stalkField', 'stalkPlot', 'stalkCut', 'trampleMap', 'trampleTime', 'swayTime'])
    assert.ok(shader.uniforms[name], `no ${name}`);
});
