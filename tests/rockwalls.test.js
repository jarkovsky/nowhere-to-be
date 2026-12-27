// The rock beside the gorge, the winter mountains and the rock town's gullies: that it leaves the ways clear.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import './dom.js';
import { runToEnd } from '../src/core/slices.js';
import { RIB_WALLS, ROCK_WALLS, ribWallSlices, rockWallSlices } from '../src/world/landmarks/rockwalls.js';
import { GRAVEL, PAVED, TRACKS } from '../src/world/layout.js';

const walls = [
  ...Object.keys(ROCK_WALLS).map(name => [name, rockWallSlices(name)]),
  ...Object.keys(RIB_WALLS).map(name => [`ribs of the ${name}`, ribWallSlices(name)]),
].map(([name, slices]) => {
  const group = new THREE.Group();
  const obstacles = [];
  runToEnd(slices(group, obstacles));
  return { name, group, obstacles };
});

const ways = [
  ...TRACKS.map(({ id, path }) => ({ id, path, clear: 3 })),
  ...[...GRAVEL, ...PAVED].map((path, k) => ({ id: `road ${k}`, path, clear: 4.5 })),
];

for (const { name, group, obstacles } of walls) {
  if (obstacles.length)
    test(`${name}: nothing solid stands in a way`, () => {
      for (const { ax, az, bx, bz, radius } of obstacles) {
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
          for (const { id, path, clear } of ways) {
            assert.ok(
              !path.isNear(x, z, clear + radius),
              `${id} has rock beside it at ${x.toFixed(1)}, ${z.toFixed(1)}`,
            );
          }
        }
      }
    });

  test(`${name}: no rock hangs over a way`, () => {
    const at = new THREE.Vector3();
    group.traverse(mesh => {
      if (!mesh.isMesh || mesh.isInstancedMesh) return;
      const { position } = mesh.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        at.fromBufferAttribute(position, i);
        for (const { id, path } of ways) {
          assert.ok(!path.isNear(at.x, at.z, 4), `${id} has rock over it at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`);
        }
      }
    });
  });
}
