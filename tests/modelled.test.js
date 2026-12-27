import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FAR_TRIANGLES } from '../scripts/models.mjs';
import { HANDLING } from '../src/core/handling.js';
import { COLORS, VEHICLES } from '../src/core/journal.js';
import { settleWheels } from '../src/core/suspension.js';
import { CAR_COLORS, createCar, vehicleParts } from '../src/vehicles/car.js';
import { createCopies } from '../src/vehicles/copies.js';
import {
  FAR_GLASS,
  hasFarPanes,
  FLASHERS,
  MODELLED,
  glassMaterial,
  modelOf,
  satinMaterial,
  useModels,
} from '../src/vehicles/modelled.js';
import { createFriends } from '../src/vehicles/friends.js';
import { createVehicle, offRoader, rapidResponse } from '../src/vehicles/traffic.js';
import { baseColorAt } from '../src/world/build.js';
import { model } from '../src/world/models.js';
import { shadowOnly } from '../src/world/shadows.js';
import { createTowJobs } from '../src/world/towjobs.js';
import { TOW_JOBS } from '../src/world/towspots.js';

/** How far above its origin a garage vehicle's shapes stand, the ground being that far below it. */
const STAND = 0.06;

const triangles = geometry => (geometry.index ?? geometry.attributes.position).count / 3;

/** The meshes under `root` that are drawn. */
function drawn(root) {
  const found = [];
  root.traverseVisible(object => object.isMesh && object.material !== shadowOnly && found.push(object));
  return found;
}

/** The meshes under `root` that cast a shadow. */
function casting(root) {
  const found = [];
  root.traverseVisible(object => object.isMesh && object.castShadow && found.push(object));
  return found;
}

const count = meshes => meshes.reduce((sum, mesh) => sum + triangles(mesh.geometry), 0);

/** The meshes of the car's body that glow in the colour `hex`: its lamps of one kind. */
function lamps(car, hex) {
  const found = [];
  car.body.traverse(object => object.isMesh && object.material.emissive?.getHex() === hex && found.push(object));
  return found;
}

/** What the first responders' lamps flash with, blue or red. */
const FLASHING = Object.values(FLASHERS).map(({ lit }) => new THREE.Color(lit).getHex());

/** The vehicles with no windows, and those that carry no number plates. */
const OPEN = ['formula', 'dunebuggy'];
const RACERS = ['mercedes', 'formula', 'gt', 'classic', 'dunebuggy'];

/** The wheels a model stands on. */
const wheelNodes = file => file.parts.filter(node => node.name.startsWith('wheel.') && node.name !== 'wheel.spare');

/** Where a point of a model is on a garage vehicle. */
function pointOn(file, name) {
  const { x, y, z } = file.node(name).modelPosition;
  return [x, y + STAND, z];
}

/** How many corners of `geometry` are painted `color`, whatever shade is baked into them. */
function painted(geometry, color) {
  const wanted = new THREE.Color(color);
  const base = new THREE.Color();
  let corners = 0;
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    baseColorAt(geometry, i, base);
    if (Math.abs(base.r - wanted.r) + Math.abs(base.g - wanted.g) + Math.abs(base.b - wanted.b) < 0.02) corners++;
  }
  return corners;
}

const near = (a, b, message) =>
  assert.ok(
    a.every((value, i) => Math.abs(value - b[i]) < 1e-6),
    `${message}: ${a} is not ${b}`,
  );

/** Runs `check` with every vehicle built in code, as when the file of models could not be fetched. */
function withoutModels(check) {
  useModels(false);
  try {
    check();
  } finally {
    useModels(true);
  }
}

test('each modelled vehicle is one of the garage, with handling of its own, and its file has all the game builds it from', () => {
  assert.deepEqual(Object.keys(MODELLED).sort(), [...VEHICLES].sort(), 'the whole garage is modelled');
  for (const [id, row] of Object.entries(MODELLED)) {
    assert.ok(VEHICLES.includes(id), `${id} is in the garage`);
    assert.ok(HANDLING[id], `${id} has its handling`);
    const file = model(row.file);
    assert.ok(file, `models/${row.file}.glb is there`);
    assert.ok(['garage', 'livery'].includes(file.kind), row.file);
    assert.equal(modelOf(id), file);
    // An open car may have no glass, the lorry has its reversing lamps on its trailer, and pop-up
    // lamps are a lens on each side.
    const lenses = row.popups ? ['lamp.head.left', 'lamp.head.right'] : ['lamp.head'];
    for (const name of ['trim', 'lamp.tail', ...lenses, ...(OPEN.includes(id) ? [] : ['glass'])]) {
      assert.ok(file.node(name)?.geometry, `${row.file} has its ${name}`);
    }
    const behind = row.trailer ? model(row.trailer) : file;
    assert.ok(row.reverse || behind.node('lamp.reverse')?.geometry, `${row.file} has its reversing lamps`);
    const points = ['hitch', 'winch', 'seat', 'flag', 'teddy', 'lamp.beam'];
    if (!RACERS.includes(id)) points.push('plate.front', 'plate.rear');
    if (!row.tent.at) points.push('rack');
    if (row.bed) points.push('bed.middle');
    for (const name of points) assert.ok(file.node(name)?.isPoint, `${row.file} has the point ${name}`);
    const wheels = wheelNodes(file);
    assert.ok(wheels.length >= 4 && wheels.length % 2 === 0, `${row.file} stands on pairs of wheels`);
    assert.ok(file.far.length, `${row.file} has a far shape`);
    if (row.tent.ladder) assert.ok(row.tent.length > 1 && row.tent.ladder > 0.8, `${id} says what tent it carries`);
    else assert.ok(row.tent.length < 1.2, `${id} carries its tent packed`);
  }
  assert.equal(modelOf('estate'), null, 'a vehicle with no row is built in code');
});

test('the garage builds each from its file: its own wheels where the file has them, and what is mounted where its points say', () => {
  for (const [id, row] of Object.entries(MODELLED)) {
    const file = model(row.file);
    const car = createCar({ mud: false });
    car.customize('orange', ['flag', 'teddy'], id);
    assert.equal(car.spec.model, row.file);

    const nodes = wheelNodes(file);
    assert.equal(car.wheels.length, nodes.length);
    for (const wheel of car.wheels) {
      const { x, z } = wheel.pivot.position;
      const node = nodes.find(({ modelPosition: at }) => Math.abs(at.x - x) < 1e-6 && Math.abs(at.z - z) < 1e-6);
      assert.ok(node, `${id} has a wheel of the file's at ${x}, ${z}`);
      assert.equal(wheel.tire.geometry, node.geometry, 'the shape is the file’s own, shared and not copied');
      assert.ok(Math.abs(wheel.radius - node.modelPosition.y) < 1e-6, 'it is as big as it stands high');
      assert.equal(wheel.front, z < 0);
    }
    // The wheels of one side are one shape, or two where the back ones are bigger.
    assert.ok(new Set(car.wheels.map(wheel => wheel.tire.geometry)).size <= 4);

    // The lorry's tow ball is on the back of its trailer.
    for (const name of ['flag', 'teddy', 'winch', ...(row.trailer ? [] : ['hitch']), 'seat']) {
      near(car.mounts[name], pointOn(file, name), `${id}'s ${name}`);
    }
    const flag = [];
    car.body.traverse(object => object.userData.pennant && flag.push(object));
    assert.equal(flag.length, 1);
    near(car.spec.tent.slice(0, 3), row.tent.at ?? pointOn(file, 'rack'), `${id}'s roof tent stands on its rack`);
    near(car.headlight.position.toArray(), pointOn(file, 'lamp.beam'), `${id}'s beam starts where the file says`);

    // A plate at each end, where the file has its patch for one, facing out.
    const { spec } = vehicleParts(id);
    const plates = ['plate.front', 'plate.rear'].filter(name => file.node(name));
    assert.equal(spec.platesAt.length, plates.length);
    for (const [k, name] of plates.entries()) {
      near(spec.platesAt[k].slice(0, 3), pointOn(file, name), `${id}'s ${name}`);
      assert.equal(spec.platesAt[k][3], k ? 1 : -1);
    }
  }
});

test('its lamps are the file’s, lit as any vehicle’s are, and the two blue banks flash by turns', () => {
  for (const [id, row] of Object.entries(MODELLED)) {
    const file = model(row.file);
    const car = createCar({ mud: false });
    car.customize('orange', [], id);
    for (const [name, hex] of [
      ['lamp.head', 0xffd88e],
      ['lamp.tail', 0xff3a1c],
      ['lamp.reverse', 0xffffff],
    ]) {
      const found = lamps(car, hex);
      if (!file.node(name)) {
        const others = { 'lamp.head': row.popups ? 2 : 0, 'lamp.reverse': row.reverse ? 1 : 0 };
        assert.equal(found.length, others[name], `${id}'s ${name}`);
        continue;
      }
      assert.equal(found.length, 1, `${id}'s ${name} is one mesh`);
      assert.equal(triangles(found[0].geometry), file.node(name).triangles, `${id}'s ${name} is the file's shape`);
    }
    const [head] = lamps(car, 0xffd88e);
    car.setLights(0, false);
    const day = head.material.emissiveIntensity;
    car.setLights(1, true, true);
    assert.ok(head.material.emissiveIntensity > day * 3, 'the headlamps come on at night');

    const blue = drawn(car.body).filter(mesh => FLASHING.includes(mesh.material.emissive?.getHex()));
    if (!file.node('lamp.blue.a')) {
      assert.equal(blue.length, 0, `${id} has no blue lamps`);
      continue;
    }
    assert.deepEqual(
      blue.map(mesh => triangles(mesh.geometry)),
      ['lamp.blue.a', 'lamp.blue.b'].map(name => file.node(name).triangles),
      `${id}'s two banks are the file's`,
    );
    car.setBlue(true);
    const lit = [new Set(), new Set()];
    for (let time = 0; time < 2; time += 1 / 60) {
      car.animate(time);
      const on = blue.map(mesh => mesh.material.emissiveIntensity > 1);
      assert.ok(!(on[0] && on[1]), 'never both banks at once');
      on.forEach((glowing, bank) => lit[bank].add(glowing));
    }
    assert.ok(
      lit.every(seen => seen.has(true) && seen.has(false)),
      'each bank flashes',
    );
  }
});

test('its paint takes every colour and the rainbow, its trim, glass and lamps none of them', () => {
  const car = createCar({ mud: false });
  const tinted = () => drawn(car.body).filter(mesh => mesh.material.color.getHex() !== 0xffffff);
  for (const color of COLORS.filter(name => name !== 'rainbow')) {
    car.customize(color, [], 'offroader');
    const body = tinted().filter(mesh => mesh.material.vertexColors);
    assert.equal(body.length, 1, `one mesh is painted ${color}`);
    assert.equal(body[0].material.color.getHexString(), CAR_COLORS[color].slice(1));
    assert.equal(triangles(body[0].geometry), model('offroader').node('painted').triangles);
    // Satin: a broad soft glint, and the sky in it.
    assert.ok(body[0].material.shininess > 20 && body[0].material.shininess < 60);
    assert.ok(body[0].material.defines.SKY_SHEEN);
  }
  car.customize('rainbow', [], 'offroader');
  const seen = new Set();
  for (let time = 0; time < 6; time += 0.5) {
    car.animate(time);
    seen.add(
      tinted()
        .find(mesh => mesh.material.vertexColors)
        .material.color.getHexString(),
    );
  }
  assert.ok(seen.size > 6, 'the rainbow runs through its colours');

  // The file's shade lies under the paint: the same panel is darker in its hollows.
  const painted = drawn(car.body).find(
    mesh => triangles(mesh.geometry) === model('offroader').node('painted').triangles,
  );
  const shades = new Set(Array.from(painted.geometry.userData.shade, value => Math.round(value * 20)));
  assert.ok(shades.size > 4, 'the body carries the shade baked into the file');

  const glass = drawn(car.body).filter(mesh => mesh.material === glassMaterial);
  assert.equal(glass.length, 1);
  assert.equal(triangles(glass[0].geometry), model('offroader').node('glass').triangles);
});

test('mud, wet and snow lie on its body and wheels as on any vehicle, and its lamps and glass stay clean', () => {
  for (const id of Object.keys(MODELLED)) {
    const car = createCar();
    car.customize('orange', [], id);
    const muddy = mesh => 'MUDDY' in (mesh.material.defines ?? {});
    for (const wheel of car.wheels) assert.ok(muddy(wheel.tire), `${id}'s tyres take the mud`);
    const body = drawn(car.body).filter(mesh => triangles(mesh.geometry) > 1500 && mesh.material !== glassMaterial);
    assert.ok(body.length >= 1);
    for (const mesh of body) assert.ok(muddy(mesh), `${id}'s body takes the mud`);
    for (const hex of [0xffd88e, 0xff3a1c, 0xffffff, ...FLASHING]) {
      for (const lamp of lamps(car, hex)) assert.ok(!muddy(lamp), `${id}'s lamps stay clean`);
    }
    const glass = drawn(car.body).find(mesh => mesh.material === glassMaterial);
    if (glass) assert.ok(!muddy(glass), `${id}'s glass stays clean`);
    else assert.ok(OPEN.includes(id), `${id} has glass`);
    car.setMud(0.8);
  }
});

test('its tyres ride the ground on a ring of a few points, not on every corner of their tread', () => {
  for (const id of Object.keys(MODELLED)) {
    const car = createCar({ mud: false });
    car.customize('orange', [], id);
    for (const wheel of car.wheels) {
      assert.ok(wheel.rim.length <= 30, `${wheel.rim.length} points`);
      const lowest = Math.min(...wheel.rim.map(point => point.y));
      assert.ok(Math.abs(-lowest - wheel.radius) < 0.02, 'the ring is as big as the tyre');
      assert.equal(wheel.contact.parent, wheel.pivot, 'the ring does not turn with the wheel');
    }
    // Standing on the flat, every tyre is down and none is in the ground.
    car.root.position.set(0, 0, 0);
    car.root.updateMatrixWorld(true);
    settleWheels(car, () => 0);
    car.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const wheel of car.wheels) {
      box.setFromObject(wheel.tire);
      assert.ok(box.min.y > -0.02 && box.min.y < 0.03, `${id}'s tyre rests at ${box.min.y.toFixed(3)}`);
    }
  }
});

test('far off its body and wheels are its far shape, in the same paint, and its lamps and luggage are still there', () => {
  for (const [id, row] of Object.entries(MODELLED)) {
    const file = model(row.file);
    const car = createCar({ mud: false });
    car.customize('berry', [], id);
    const whole = count(drawn(car.root));
    assert.ok(whole > file.triangles * 0.95, `${id} near is all of its file`);
    const paint = drawn(car.body).find(mesh => mesh.material.color.getHexString() === CAR_COLORS.berry.slice(1));

    car.setFar(true);
    const far = drawn(car.root);
    const shape = far.filter(mesh => file.far.some(node => node.geometry === mesh.geometry));
    assert.equal(shape.length, file.far.length, `${id}'s far shape is drawn`);
    assert.ok(count(shape) <= FAR_TRIANGLES);
    // What moves or is carried (a lift, the lorry's trailer, the digger on the flatbed) is still drawn.
    const share = row.bed?.load || row.lift || row.popups || row.trailer ? 2 : 3;
    assert.ok(count(far) < whole / share, `${id} far off is ${count(far)} triangles of ${whole}`);
    if (paint)
      assert.ok(
        shape.some(mesh => mesh.material === paint.material),
        'its paint is the same paint',
      );
    const heads = lamps(car, 0xffd88e).filter(mesh => far.includes(mesh));
    assert.equal(heads.length, row.popups ? 2 : 1, 'its headlamps still glow');
    for (const wheel of car.wheels) assert.ok(!far.includes(wheel.tire));

    car.setFar(false);
    assert.equal(count(drawn(car.root)), whole, 'and whole again');
    // Another vehicle chosen while it was far is whole too, and so is this one when it comes back.
    car.setFar(true);
    const other = id === 'pickup' ? 'van' : 'pickup';
    car.customize('berry', [], other);
    assert.ok(count(drawn(car.root)) > model(other).triangles * 0.8, 'the next one is whole');
    car.customize('berry', [], id);
    assert.equal(count(drawn(car.root)), whole);
  }
});

test('the far shape casts the shadow of its body and wheels, which cast none themselves', () => {
  for (const [id, row] of Object.entries(MODELLED)) {
    const file = model(row.file);
    const car = createCar({ mud: false });
    car.customize('orange', [], id);
    const casters = casting(car.root);
    const shadow = casters.filter(mesh => mesh.material === shadowOnly);
    assert.equal(shadow.length, 1, `${id} has one shape that only casts`);
    assert.ok(triangles(shadow[0].geometry) <= FAR_TRIANGLES);
    assert.ok(!shadowOnly.colorWrite && !shadowOnly.depthWrite, 'it is not in the picture');
    // The digger on the flatbed casts its own.
    const most = file.triangles / (row.bed?.load ? 2.5 : 4);
    assert.ok(count(casters) < most, `${id} casts with ${count(casters)} triangles`);
    for (const wheel of car.wheels) assert.ok(!wheel.tire.castShadow);
    // What rides on it casts its own: the tent is not in the far shape.
    car.customize('orange', ['tent'], id);
    car.setTent(1, 0);
    const more = casting(car.root).filter(mesh => !casters.includes(mesh));
    assert.ok(count(more) > 20, 'the roof tent casts a shadow of its own');
  }
});

test('with no models every vehicle is built in code, as it was', () => {
  withoutModels(() => {
    const car = createCar();
    const reach = {
      offroader: [2.17, 2.23, 1.3],
      pickup: [2.51, 2.63, 1.24],
      van: [2.36, 2.36, 1.18],
      saloon: [2.19, 2.19, 1.11],
      tractor: [2.25, 2.25, 1.28],
      lorry: [2.73, 3.39, 1.59],
      flatbed: [4.26, 5.87, 1.59],
      expedition: [2.71, 3.96, 1.38],
      hyundai: [2.16, 2.2, 1.06],
      mercedes: [2.42, 2.37, 1.07],
      miata: [2.02, 2.05, 1],
      towtruck: [2.88, 3.32, 1.25],
      shorty: [1.98, 2.11, 0.99],
      sixwheeler: [3.53, 4.09, 1.42],
      crawler: [1.87, 1.88, 1.2],
      mountaintruck: [2.13, 2.31, 1.1],
      police: [2.57, 2.42, 1.12],
      ambulance: [2.73, 3.15, 1.24],
      fireengine: [3.78, 3.99, 1.49],
      rv: [2.44, 2.42, 1.12],
      formula: [2.74, 2.27, 1],
      gt: [2.65, 2.44, 1.11],
      classic: [2.12, 2.2, 0.87],
      dunebuggy: [1.86, 2.22, 1.07],
    };
    for (const [id, expected] of Object.entries(reach)) {
      assert.equal(modelOf(id), null);
      car.customize('sage', ['flag', 'teddy', 'tent'], id);
      assert.equal(car.spec.model, undefined, `${id} is built in code`);
      assert.deepEqual(Object.keys(car.mounts).sort(), ['flag', 'hitch', 'teddy', 'winch']);
      const { front, back, half } = car.size;
      assert.deepEqual(
        [front, back, half].map(value => Math.round(value * 100) / 100),
        expected,
        `${id} reaches as far as it did`,
      );
      assert.ok(car.wheels.length >= 4);
      for (const wheel of car.wheels) assert.equal(wheel.contact, undefined, 'its tyres ride on their own corners');
      assert.equal(casting(car.root).filter(mesh => mesh.material === shadowOnly).length, 0);
      // It drives, lights up and gets dirty like any other, and far off it is drawn as it is.
      const whole = count(drawn(car.root));
      car.setFar(true);
      assert.equal(count(drawn(car.root)), whole);
      car.setFar(false);
      car.setLights(1, true, true);
      car.setBlue(true);
      car.setMud(0.5);
      car.root.position.z -= 1;
      car.animate(0.5);
      assert.equal(lamps(car, 0xffd88e).length, id === 'miata' ? 2 : 1);
      if (id === 'rv') assert.equal(lamps(car, 0x2563ff).length, 2, 'it has its two banks of blue lamps');
    }

    // In the traffic too, with what the off-roaders carried on their racks.
    for (const load of ['kayaks', 'cans']) {
      const description = offRoader('#d2a540', load)();
      assert.equal(description.far, undefined);
      assert.equal(description.length, 4.6);
      const vehicle = createVehicle(description);
      assert.notEqual(vehicle.body.material, satinMaterial);
      vehicle.join(true);
      vehicle.join(false);
    }
    const visitor = createVehicle(rapidResponse());
    assert.equal(visitor.beacons.length, 2);
    assert.notEqual(visitor.body.material, satinMaterial);
    // And parked as a friend's.
    const copies = createCopies(new THREE.Scene());
    const statue = copies.statueOf('offroader', 'blue');
    assert.equal(statue.userData.smooth, false);
    assert.equal(copies.statueOf('offroader', 'blue', true), statue, 'it has the one shape, near or far');
  });
  assert.ok(modelOf('offroader'), 'and the models are back for whatever is built next');
});

test('a vehicle that is only a model needs no more than its row, and is the off-roader built in code where its file is missing', () => {
  MODELLED.estate = { file: 'rv', tent: { length: 2, ladder: 1.12 } };
  try {
    const car = createCar({ mud: false });
    car.customize('orange', ['tent'], 'estate');
    assert.equal(car.spec.model, 'rv');
    assert.equal(car.wheels.length, 4);
    assert.ok(vehicleParts('estate', '#3f6e5a').spec.far);
    withoutModels(() => {
      const plain = createCar({ mud: false });
      plain.customize('orange', [], 'estate');
      assert.equal(plain.spec.model, undefined);
      const { front, back, half } = plain.size;
      assert.deepEqual(
        [front, back, half].map(value => Math.round(value * 100) / 100),
        [2.17, 2.23, 1.3],
      );
      assert.ok(!vehicleParts('estate').painted.isEmpty);
    });
  } finally {
    delete MODELLED.estate;
  }
});

test('a traffic off-roader is the same file in a paint of its own, with its own load on the rack and not the player’s luggage', () => {
  const file = model('offroader');
  const paints = ['#d2a540', '#3f6e5a'];
  const [first, second] = paints.map((paint, i) => createVehicle(offRoader(paint, ['kayaks', 'cans'][i])()));
  for (const [i, vehicle] of [first, second].entries()) {
    assert.equal(vehicle.body.material, satinMaterial, 'its body is in satin paint, lit by its own normals');
    assert.equal(vehicle.wheels.length, 4);
    for (const wheel of vehicle.wheels) {
      assert.ok(
        wheelNodes(file).some(node => node.geometry === wheel.tire.geometry),
        'on the file’s own wheels',
      );
    }
    // The body is the file's without its roof luggage, with this one's load in its place.
    const body = triangles(vehicle.body.geometry);
    const fromFile = ['painted', 'trim', 'wheel.spare', 'lamp.tail', 'lamp.reverse'].reduce(
      (sum, name) => sum + file.node(name).triangles,
      0,
    );
    assert.ok(body > fromFile && body < fromFile + 600, `${body} triangles, ${fromFile} of them the file's`);
    // Its paint is its own: the panels left white in the file are this colour, shaded as the file shades them.
    assert.ok(painted(vehicle.body.geometry, paints[i]) > 500, `painted ${paints[i]}`);
    assert.equal(painted(vehicle.body.geometry, paints[1 - i]), 0);
  }
  assert.notEqual(
    triangles(first.body.geometry),
    triangles(second.body.geometry),
    'kayaks and cans are not the same load',
  );
});

test('far off a modelled traveller is its far shape, and near to its far shape casts its shadow', () => {
  for (const [name, make, id] of [
    ['off-roader', offRoader('#d2a540', 'kayaks'), 'offroader'],
    ['rapid-response car', rapidResponse, 'rv'],
  ]) {
    const file = model(MODELLED[id].file);
    const vehicle = createVehicle(make());
    const near = count(drawn(vehicle.root));
    assert.ok(near > file.triangles * 0.85, `${name} near is ${near} triangles`);
    const casters = casting(vehicle.root);
    assert.deepEqual(
      casters.map(mesh => mesh.material),
      [shadowOnly],
      `only the far shape of the ${name} casts`,
    );
    assert.ok(count(casters) <= FAR_TRIANGLES + 200);

    vehicle.join(true);
    const far = count(drawn(vehicle.root));
    assert.ok(far <= FAR_TRIANGLES + 600, `${name} far off is ${far} triangles`);
    assert.equal(casting(vehicle.root).length, 0, 'beyond the reach of the shadows nothing is cast');
    assert.ok(vehicle.wheels.every(wheel => !wheel.pivot.visible));
    vehicle.join(false);
    assert.equal(count(drawn(vehicle.root)), near);
  }
  // The visitor's blue lamps are the file's two banks.
  const visitor = createVehicle(rapidResponse());
  const file = model('rv');
  const banks = visitor.body.children.filter(mesh => visitor.beacons.includes(mesh.material));
  assert.deepEqual(
    banks.map(mesh => triangles(mesh.geometry)),
    ['lamp.blue.a', 'lamp.blue.b'].map(node => file.node(node).triangles),
  );
});

test('parked as a friend’s it is one shape lit by its own normals, and far off the far shape', () => {
  const copies = createCopies(new THREE.Scene());
  for (const [id, row] of Object.entries(MODELLED)) {
    const file = model(row.file);
    const whole = copies.statueOf(id, 'blue');
    const far = copies.statueOf(id, 'blue', true);
    assert.equal(whole.userData.smooth, true);
    assert.equal(far.userData.smooth, true);
    assert.ok(
      triangles(whole) + triangles(whole.userData.glass ?? whole) * (whole.userData.glass ? 1 : 0) >
        file.triangles * 0.95,
      `${id} is ${triangles(whole)} triangles of ${file.triangles}`,
    );
    const share = row.bed?.load || row.lift || row.popups || row.trailer ? 2 : 3;
    assert.ok(triangles(far) < triangles(whole) / share, `${id} far off is ${triangles(far)} triangles`);
    assert.equal(copies.statueOf(id, 'blue'), whole, 'made once');
    // Both stand on the ground, as long and as wide as each other to within a mirror (a lorry's stand out furthest); an aerial may be missing.
    whole.computeBoundingBox();
    far.computeBoundingBox();
    for (const axis of ['x', 'z']) {
      for (const end of ['min', 'max']) {
        const apart = Math.abs(whole.boundingBox[end][axis] - far.boundingBox[end][axis]);
        assert.ok(apart < 0.3, `${id} far off is ${apart.toFixed(2)} m out along ${axis}`);
      }
    }
    assert.ok(Math.abs(whole.boundingBox.min.y - far.boundingBox.min.y) < 0.08, `${id} stands on the ground`);
    assert.ok(copies.sizeOf(id).height > 1);
    if (OPEN.includes(id)) continue;
    // Its windows are apart, on the glass the player's car has, and far off they are part of the shape.
    assert.equal(triangles(whole.userData.glass), file.node('glass').triangles);
    assert.equal(far.userData.glass, null);
    const { color } = far.attributes;
    const tinted = Array.from({ length: color.count }, (_, i) =>
      new THREE.Color().fromBufferAttribute(color, i),
    ).filter(({ r, g, b }) => Math.abs(r - FAR_GLASS.r) + Math.abs(g - FAR_GLASS.g) + Math.abs(b - FAR_GLASS.b) < 1e-4);
    // One with its windows painted on already gets no panes on top of them.
    const own = file.far.reduce((sum, node) => sum + node.triangles, 0);
    // What it carries is drawn whole, and a digger is more than a load of logs.
    const carried = row.bed?.load === 'digger' ? 1800 : 1350;
    if (hasFarPanes(file)) assert.ok(triangles(far) < own + carried, `${id} far off is ${triangles(far)} triangles`);
    else assert.equal(tinted.length, file.node('glass').triangles * 3, `${id} far off has its windows in one colour`);
  }
});

test('a modelled friend at the depot has glass in its windows and casts its far shape’s shadow', () => {
  const scene = new THREE.Scene();
  const friends = createFriends(scene, { obstacles: [], onHorn: () => {}, vehicle: 'offroader', color: 'sage' });
  // The one whose vehicle the player takes has the player's off-roader instead.
  friends.choose('hyundai', 'sage');
  const statues = scene.children.filter(object => object.isMesh && object.geometry.userData.smooth !== undefined);
  const parked = statues.filter(statue => statue.geometry.userData.smooth);
  assert.equal(statues.length, 5);
  assert.equal(parked.length, 5, 'all of them are modelled');
  for (const statue of statues) {
    const casters = casting(statue);
    assert.equal(casters.length, 1, 'one shape casts its shadow');
    assert.ok(statue.children.some(part => part.material === glassMaterial));
    assert.equal(casters[0].material, shadowOnly);
    assert.ok(triangles(casters[0].geometry) < triangles(statue.geometry) / 2);
  }
});

test('one broken down by the road is drawn as its far shape from far off, and whole again near to', () => {
  const scene = new THREE.Scene();
  const jobs = createTowJobs(scene);
  const { x, z } = TOW_JOBS.find(job => job.id === 'foot-farm');
  assert.ok(jobs.force('foot-farm'));
  const seen = away => {
    jobs.draw({ spec: {} }, { x: x + away, z }, 1 / 60);
    return count(drawn(scene.children.find(({ position }) => Math.hypot(position.x - x, position.z - z) < 0.5)));
  };
  const near = seen(20);
  assert.ok(near > model('offroader').triangles * 0.85);
  assert.ok(seen(200) < near / 3, 'far off');
  assert.equal(seen(20), near);
});
