import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.js';
import { useModels } from '../src/vehicles/modelled.js';
import * as outings from '../src/vehicles/outings.js';
import * as traffic from '../src/vehicles/traffic.js';
import * as travellers from '../src/vehicles/travellers.js';

const { createVehicle } = traffic;
const KINDS = {
  camperVan: traffic.camperVan,
  pickup: traffic.pickup,
  saloon: traffic.saloon,
  bus: traffic.bus,
  armyCar: traffic.armyCar,
  tanker: traffic.tanker,
  deliveryVan: traffic.deliveryVan,
  recoveryTruck: travellers.recoveryTruck,
  timberLorry: travellers.timberLorry,
  tractor: travellers.tractor,
  postVan: travellers.postVan,
  horseBox: travellers.horseBox,
  countryBus: travellers.countryBus,
  farmPickup: travellers.farmPickup,
  canoeCamper: outings.canoeCamper,
  oldCoach: outings.oldCoach,
  convertible: outings.convertible,
  hayPickup: outings.hayPickup,
  sidecar: outings.sidecar,
  racingTransporter: outings.racingTransporter,
};

/** The triangles drawn of a vehicle. */
function drawn({ root }) {
  let triangles = 0;
  root.traverseVisible(({ isMesh, geometry, material }) => {
    if (isMesh && material.colorWrite) triangles += (geometry.index ?? geometry.attributes.position).count / 3;
  });
  return triangles;
}

test('everyone on the roads is drawn from a model, much the size of the one built in code, and simply from far off', () => {
  for (const [name, build] of Object.entries(KINDS)) {
    const model = build();
    assert.ok(model.wheelShapes, `${name} is a model`);
    const vehicle = createVehicle(model);
    assert.equal(vehicle.wheels.length, model.wheelsAt.length, name);
    for (const { pivot } of vehicle.wheels) assert.ok(pivot.position.y > 0.25, `${name} stands on its wheels`);
    const near = drawn(vehicle);
    vehicle.join(true);
    assert.ok(drawn(vehicle) < near / 3, `${name} far off is ${drawn(vehicle)} triangles of ${near}`);
    vehicle.join(false);
    assert.equal(drawn(vehicle), near, name);

    useModels(false);
    try {
      const plain = build();
      assert.equal(plain.wheelShapes, undefined, `${name} can be built in code`);
      const { length, half, wheels } = createVehicle(plain);
      assert.equal(wheels.length, vehicle.wheels.length, name);
      assert.ok(Math.abs(length - vehicle.length) < 0.65, `${name}: ${vehicle.length} m long, not ${length}`);
      assert.ok(Math.abs(half - vehicle.half) < 0.2, `${name}: ${vehicle.half} m to a side, not ${half}`);
    } finally {
      useModels(true);
    }
  }
});

test('parked, the open car is empty, and the motorcycle has its dog but no rider', () => {
  for (const build of [outings.convertible, outings.sidecar]) {
    const [out, parked] = [false, true].map(parked => drawn(createVehicle(build({ parked }))));
    assert.ok(parked < out - 200, `${parked} triangles parked, ${out} out on the road`);
  }
});
