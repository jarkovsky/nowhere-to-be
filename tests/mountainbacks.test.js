import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { runToEnd } from '../src/core/slices.js';
import { FILLED, createFarLands } from '../src/world/farbuild.js';
import { FAR_LANDS, SETTLED } from '../src/world/farlands.js';
import { BORDER } from '../src/world/landsite.js';
import { backsSlices, beside } from '../src/world/mountainbacks.js';
import { terrainHeight } from '../src/world/terrain.js';

const backs = new Map(FAR_LANDS.map(land => [land, runToEnd(backsSlices(land))]));

/** A place on the border straight in from a far land, `along` it, and how high the ground's edge stands there. */
function edgeAt(side, along) {
  const [x, z] = side === 'west' ? [-BORDER, along] : [along, side === 'south' ? BORDER : -BORDER];
  return new THREE.Vector3(x, terrainHeight(x, z), z);
}

/** Whether the ground of `land` itself hides what lies `reach` metres along `ray`. */
function hides(land, { origin, direction }, reach) {
  for (let d = 20; d < reach; d += 8) {
    const [x, z] = [origin.x + direction.x * d, origin.z + direction.z * d];
    if (!land.has(x, z)) return false;
    if (terrainHeight(x, z) > origin.y + direction.y * d) return true;
  }
  return false;
}

test('a land is built with the backs of the mountains of those beside it, one coarse sheet each, and of no others', () => {
  for (const land of FAR_LANDS) {
    const made = backs.get(land);
    const others = FAR_LANDS.filter(other => other !== land && other.side === land.side);
    assert.deepEqual(
      made.map(back => back.land.id),
      others.map(({ id }) => id),
    );
    for (const { mesh } of made) {
      const triangles = mesh.geometry.index.count / 3;
      assert.ok(triangles > 500 && triangles < 7000, `${triangles} triangles`);
      assert.equal(mesh.castShadow, false);
      assert.equal(mesh.material.side, THREE.FrontSide);
    }
  }
});

test('from nowhere on the ways of a land do the mountains beside it end in a cut edge against the sky', () => {
  const ray = new THREE.Raycaster();
  let [looks, open] = [0, 0];
  for (const land of FAR_LANDS) {
    for (const { land: other, mesh } of backs.get(land)) {
      mesh.updateMatrixWorld();
      const [a, b] = other.side === 'west' ? [other.box.z0, other.box.z1] : [other.box.x0, other.box.x1];
      for (const { path } of land.ways) {
        for (let s = 0; s < path.length; s += 400) {
          const { x, z } = path.at(s);
          if (!land.has(x, z)) continue;
          const eye = new THREE.Vector3(x, terrainHeight(x, z) + 4, z);
          for (let along = a; along <= b; along += 45) {
            const edge = edgeAt(other.side, along);
            // Just under the edge, from where the mountains' own side towards the land would be seen.
            edge.y -= 12;
            if (edge.y < eye.y + 20) continue;
            const reach = edge.distanceTo(eye);
            ray.set(eye, edge.sub(eye).normalize());
            looks++;
            if (hides(land, ray.ray, reach)) continue;
            open++;
            const [hit] = ray.intersectObject(mesh);
            assert.ok(
              hit && hit.distance < reach + 1,
              `${land.id} sees the cut edge by the ${other.id} at ${along | 0} from ${x | 0}, ${z | 0}`,
            );
          }
        }
      }
    }
  }
  // From some lands their own mountains hide all of it, but not from every one.
  assert.ok(open > (looks ? 30 : -1), `${open} of ${looks} looks reach the mountains beside the land`);
});

test('the back of the mountains is left out while the land they belong to is drawn itself', t => {
  const land = FAR_LANDS.find(one => beside(one).length);
  if (!land) return t.skip('no two lands lie side by side');
  const [other] = beside(land);
  const filled = { ...FILLED };
  t.after(() => Object.assign(FILLED, filled));
  for (const { id } of [land, other]) FILLED[id] = function* () {};
  const page = new THREE.Scene();
  const lands = createFarLands(page);
  const camera = new THREE.PerspectiveCamera();
  const back = () => page.getObjectByName(`mountains of the ${other.id}`);
  const look = car => {
    lands.near(land.x, land.z);
    if (car) lands.near(car.x, car.z);
    camera.position.set(land.x, 60, land.z);
    for (let k = 0; k < 2; k++) lands.update(1 / 60, camera, null, { car });
  };
  look(null);
  assert.equal(back()?.visible, true);
  look({ x: other.x, z: other.z });
  assert.equal(lands.getState()[other.id], 'awake');
  assert.equal(back().visible, false);
  look(null);
  assert.equal(lands.getState()[other.id], 'asleep');
  assert.equal(back().visible, true);
});

test('beside a road to a land that was opened later the mountains go on up from the cutting with no notch behind its crest', () => {
  for (const land of FAR_LANDS) {
    if (SETTLED.includes(land)) continue;
    for (let s = land.border - 150; s < land.border; s += 10) {
      const p = land.road.at(s);
      for (const way of [-1, 1]) {
        const up = [];
        for (let d = 60; d <= 200; d += 5) up.push(terrainHeight(p.x - p.dz * d * way, p.z + p.dx * d * way));
        for (const [k, low] of up.entries()) {
          const [before, after] = [up.slice(Math.max(0, k - 8), k + 1), up.slice(k, k + 9)];
          const deep = Math.min(Math.max(...before), Math.max(...after)) - low;
          assert.ok(
            deep < 24,
            `${land.id}: a notch ${deep.toFixed(0)} m deep ${60 + k * 5} m from the road at ${s | 0}`,
          );
        }
      }
    }
  }
});
