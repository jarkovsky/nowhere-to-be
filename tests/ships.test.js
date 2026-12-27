// The ships whose shapes are models (see src/world/ships.js): each must stand round the deck, the ramps and
// the walls the game has for it, whoever draws it, and be there in boxes where the models are not.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HULL, ICE_HULL, ISLAND_HULL, RAMP, RAMP_UP } from '../src/core/ferry.js';
import { useModels } from '../src/vehicles/modelled.js';
import { PartsBuilder } from '../src/world/build.js';
import { ferryModel } from '../src/world/ferry.js';
import { hullAt, icebreakerModel } from '../src/world/icebreaker.js';
import { islandFerryModel } from '../src/world/islandferry.js';
import { model } from '../src/world/models.js';
import { FISHING_BOAT, fishingBoat } from '../src/world/ships.js';

const SHIPS = [
  { name: 'fjordferry', build: ferryModel, hull: HULL, headroom: 9 },
  // The roof of its bridge reaches a little way out over the cars.
  { name: 'islandferry', build: islandFerryModel, hull: ISLAND_HULL, headroom: 6.5 },
  // Its house stands over the deck on two legs.
  { name: 'icebreaker', build: icebreakerModel, hull: ICE_HULL, headroom: 5.2 },
];

/** What stops a ray straight down on to a ship, or along it: the height or the way to the nearest of its faces. */
function hit(root, from, way) {
  const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way).normalize());
  // The far shape is there too, but not drawn.
  return ray.intersectObject(root, true).find(({ object }) => object.visible)?.point ?? null;
}

/** The ship as it lies at a quay by its bow, or by its stern: everything that opens open there. */
function open(ship, bow) {
  const down = up => ({ ramps: bow ? [up, 1] : [1, up] });
  if (ship.ramps) {
    ship.ramps[0].rotation.x = bow ? 0 : RAMP_UP;
    ship.ramps[1].rotation.x = bow ? -RAMP_UP : 0;
  } else ship.work(down(0), 0);
  if (ship.visor) ship.visor.rotation.x = 1.45;
  ship.root.updateMatrixWorld(true);
  return ship.root;
}

for (const { name, build, hull, headroom } of SHIPS) {
  const { halfLength: L, halfBeam: B, lanes, deck } = hull;

  test(`the ${name} keeps its deck level, clear and where the cars drive, out over its open end`, () => {
    for (const bow of [true, false]) {
      const root = open(build(), bow);
      const end = bow ? -1 : 1;
      for (let along = -L + 0.6; along < L + RAMP - 0.4; along += 0.9) {
        for (const x of [-lanes + 0.35, -2.6, 0.4, 2.6, lanes - 0.35]) {
          const z = end * along;
          // Past the closed end there is nothing to stand on.
          // Over the bow there may be a visor, lifted.
          const from = along > L - 2 ? 4.2 : headroom - 0.3;
          const at = hit(root, [x, deck + from, z], [0, -1, 0]);
          const over = Math.abs(at.y - deck);
          // Within the thickness of a painted line; at the closed end its gate or ramp stands up.
          if (along > -L + 2)
            assert.ok(over < 0.06, `${name} at (${x}, ${z.toFixed(1)}): ${at.y.toFixed(2)} for ${deck}`);
        }
      }
      // A car as wide as the lanes and as high as a lorry meets nothing from one end to the other.
      for (const x of [-lanes + 0.35, 0, lanes - 0.35]) {
        for (const y of [0.4, 1.4, 2.6, 3.9]) {
          const at = hit(root, [x, deck + y, -end * (L - 1.5)], [0, 0, end]);
          assert.equal(at, null, `${name}: something at (${x}, ${y} over the deck, ${at?.z.toFixed(1)})`);
        }
      }
    }
  });

  test(`the ${name}’s sides stand where its walls are, no further in and hardly further out`, () => {
    const root = open(build(), false);
    for (let z = -L + 3; z <= L - 3; z += 1.5) {
      for (const side of [-1, 1]) {
        const inner = hit(root, [0, deck + 0.7, z], [side, 0, 0]);
        assert.ok(Math.abs(Math.abs(inner.x) - lanes) < 0.45, `${name}: its inner wall is ${inner.x} out at ${z}`);
        const outer = hit(root, [side * 20, deck + 0.7, z], [-side, 0, 0]);
        assert.ok(
          Math.abs(outer.x) < B + 0.15 && Math.abs(outer.x) > lanes,
          `${name}: its side is ${outer.x} out at ${z}`,
        );
      }
    }
  });

  test(`the ${name} is there without its model, with the same parts to move and the same walls`, () => {
    const whole = build();
    assert.ok(model(name), 'its model is in the repository');
    useModels(false);
    const plain = build();
    useModels(true);
    assert.deepEqual(plain.blocks, whole.blocks);
    assert.equal(plain.ramps?.length, whole.ramps?.length);
    plain.ramps?.forEach((ramp, i) => assert.deepEqual(ramp.position, whole.ramps[i].position));
    if (whole.visor) assert.ok(plain.visor.position.distanceTo(whole.visor.position) < 1e-3);
    assert.ok(plain.root.children.length && plain.flag.parent === plain.root);
  });

  test(`the ${name} costs few draw calls and lights its windows at night`, () => {
    const ship = build();
    const meshes = [];
    ship.root.traverseVisible(object => object.isMesh && meshes.push(object));
    assert.ok(meshes.length <= 9, `${name} is ${meshes.length} meshes`);
    const glass = meshes.find(mesh => mesh.material.emissive?.getHexString() === 'ffcf87');
    const states = [0, 1].map(night => {
      ship.work({ ramps: [1, 1] }, 0.05, night, 0.1);
      return glass.material.emissiveIntensity;
    });
    assert.ok(states[0] === 0 && states[1] > 0.5);
  });
}

test('the icebreaker’s hull is at the water where the ice is broken round it', () => {
  const root = open(icebreakerModel(), true);
  for (let ahead = -ICE_HULL.halfLength + 1; ahead < ICE_HULL.halfLength + 1; ahead += 1.2) {
    const at = hit(root, [30, -0.05, -ahead], [-1, 0, 0]);
    assert.ok(Math.abs(at.x - hullAt(ahead)) < 0.45, `${ahead} m ahead it is ${at.x} out, for ${hullAt(ahead)}`);
  }
});

test('a small fishing boat floats at its size with its bow ahead, its planks and roof in their colours', () => {
  const parts = new PartsBuilder();
  assert.equal(fishingBoat(parts, { x: 10, y: 2, z: 5, ry: 0 }, { hull: '#2f5f86', roof: '#c2412f' }), true);
  const box = new THREE.Box3().setFromObject(parts.mesh());
  assert.ok(Math.abs(box.max.z - box.min.z - FISHING_BOAT.length) < 0.3);
  assert.ok(Math.abs(box.max.x - box.min.x - FISHING_BOAT.beam) < 0.5);
  assert.ok(Math.abs(box.min.y - 2 + FISHING_BOAT.keel) < 0.05);
  // The bow reaches further than the stern.
  assert.ok(5 - box.min.z > box.max.z - 5);
  useModels(false);
  assert.equal(fishingBoat(new PartsBuilder(), { x: 0, y: 0, z: 0 }, { hull: '#2f5f86' }), false);
  useModels(true);
});
