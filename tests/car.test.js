import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCar } from '../src/vehicles/car.js';

const box = new THREE.Box3();
const middle = new THREE.Vector3();

/** How high the middle of each of the car's lamps is, left then right. */
function lampHeights(car) {
  car.root.updateMatrixWorld(true);
  const lamps = [];
  car.body.traverse(object => {
    if (!object.isMesh || object.material.emissive?.getHex() !== 0xffd88e) return;
    object.geometry.computeBoundingBox();
    lamps.push(box.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld).getCenter(middle).clone());
  });
  return lamps.sort((a, b) => a.x - b.x).map(lamp => lamp.y);
}

/** Whether each pop-up lamp stands up above the bonnet, left then right; null while one is on its way. */
function standing(car) {
  return lampHeights(car).map(y => (y > 0.88 ? true : y < 0.75 ? false : null));
}

/** The roadster, at the origin, by day. */
function roadster() {
  const car = createCar();
  car.customize('orange', [], 'miata');
  car.setLights(0, false);
  return car;
}

/** Runs the car's animation on from `time` for `seconds`, moving it along if it is `driving`. */
function run(car, time, seconds, driving = true) {
  for (let t = time; t < time + seconds; t += 0.05) {
    if (driving) car.root.position.z -= 0.3;
    car.animate(t);
  }
  return time + seconds;
}

test("the roadster's pop-up lamps stand up after dark and fold away by day", () => {
  const car = roadster();
  assert.deepEqual(standing(car), [false, false]);
  car.setLights(1, false);
  let time = run(car, 0, 0.2);
  assert.deepEqual(standing(car), [null, null], 'they turn up rather than jump');
  time = run(car, time, 1);
  assert.deepEqual(standing(car), [true, true]);
  assert.equal(car.headlight.intensity, 55);
  car.setLights(0, false);
  run(car, time, 1);
  assert.deepEqual(standing(car), [false, false]);
  assert.equal(car.headlight.intensity, 0);
});

test('they flip up and back down for the horn, and down and back up at night', () => {
  const car = roadster();
  car.wink();
  let time = run(car, 0, 0.6);
  assert.deepEqual(standing(car), [true, true]);
  time = run(car, time, 1.2);
  assert.deepEqual(standing(car), [false, false]);
  car.setLights(1, false);
  time = run(car, time, 1);
  car.wink();
  time = run(car, time, 0.6);
  assert.deepEqual(standing(car), [false, false]);
  assert.equal(car.headlight.intensity, 0, 'the beam goes out with them');
  run(car, time, 1.2);
  assert.deepEqual(standing(car), [true, true]);
});

test('a parked roadster winks once, with one lamp, and with the other the next time', () => {
  const car = roadster();
  let time = run(car, 0, 4.6, false);
  assert.deepEqual(standing(car).sort(), [false, true]);
  const first = standing(car);
  time = run(car, time, 6, false);
  assert.deepEqual(standing(car), [false, false]);
  time = run(car, time, 1);
  run(car, time, 4.6, false);
  assert.deepEqual(
    standing(car),
    first.map(up => !up),
  );
});

test('lamps flashed on for a moment hold them up long enough to stand right up', () => {
  const car = roadster();
  car.setLights(1, false);
  car.animate(0);
  car.setLights(0, false);
  let time = run(car, 0.05, 0.6);
  assert.deepEqual(standing(car), [true, true]);
  run(car, time, 1.2);
  assert.deepEqual(standing(car), [false, false]);
});

test('the other vehicles have no pop-up lamps, and their lamps stay put', () => {
  const car = createCar();
  car.customize('saloon');
  const before = lampHeights(car);
  car.setLights(1, false);
  car.wink();
  run(car, 0, 1);
  assert.deepEqual(lampHeights(car), before);
});

test('the flatbed and the expedition truck take the paint on their cabs only', () => {
  for (const vehicle of ['flatbed', 'expedition']) {
    const car = createCar();
    car.customize('blue', [], vehicle);
    const painted = [];
    car.body.traverseVisible(object => {
      if (object.isMesh && object.material.vertexColors && object.material.color.getHexString() !== 'ffffff')
        painted.push(object);
    });
    assert.equal(painted.length, 1, `${vehicle} has one painted mesh`);
    assert.equal(car.trailer, null, `${vehicle} pulls nothing`);
  }
  const truck = createCar();
  truck.customize('orange', [], 'expedition');
  assert.ok(
    truck.spec.voice.engine < 1 && truck.spec.voice.engine > 0.7,
    'lower than the off-roader, higher than the lorry',
  );
  assert.ok(truck.spec.camera > 1 && truck.spec.camera < 1.6);
});

test("the tow truck's wheel-lift stands folded up behind its deck, comes down and out to the ground for a car and lifts it", () => {
  const car = createCar();
  car.customize('orange', [], 'towtruck');
  const at = (amount, raise) => {
    car.setLift(amount, raise);
    return car.liftSeat(0.42, new THREE.Vector3());
  };
  const folded = at(0, 0);
  const down = at(1, 0);
  const up = at(1, 1);
  assert.ok(folded.z < car.size.back && folded.y > 1.5, 'folded, it stands up within the truck’s length');
  assert.ok(down.z > car.size.back + 1 && up.z > car.size.back + 1, 'out, it reaches well behind the truck');
  assert.ok(
    Math.abs(down.y - 0.48) < 0.08,
    `down, a car's front tyre stands on the ground in it (${down.y.toFixed(2)})`,
  );
  assert.ok(up.y - down.y > 0.35, 'up, it lifts the tyre clear');
  assert.ok(Math.abs(up.z - car.spec.lift.cradle[1]) < 0.15, 'where it carries a car is where the tow puts one');
  // Every other vehicle has none.
  car.customize('orange', [], 'offroader');
  assert.equal(car.liftSeat(0.42, new THREE.Vector3()), null);
});

test("the tow truck's beacons light and turn only while it tows, and no other vehicle has any", () => {
  /** The emissive materials on the vehicle, and how brightly each glows. */
  const glowing = car => {
    const found = new Map();
    car.root.traverse(object => {
      if (object.isMesh && object.material.emissive) found.set(object.material, object.material.emissiveIntensity);
    });
    return found;
  };
  const car = createCar();
  car.customize('orange', [], 'towtruck');
  car.setLights(0, false);
  let time = run(car, 0, 1, false);
  const before = glowing(car);
  car.setBeacon(true);
  time = run(car, time, 1, false);
  const lit = [...glowing(car)].filter(([material, level]) => level > 1 && before.get(material) === 0);
  assert.ok(lit.length > 0, 'nothing lit up');
  // A lit reflector sweeps round.
  const reflector = [];
  car.root.traverse(object => object.isMesh && object.material === lit[0][0] && reflector.push(object));
  const turned = () => reflector[0].getWorldQuaternion(new THREE.Quaternion());
  car.root.updateMatrixWorld(true);
  const first = turned();
  time = run(car, time, 0.2, false);
  car.root.updateMatrixWorld(true);
  assert.ok(turned().angleTo(first) > 0.3, 'the beacons stand still');
  car.setBeacon(false);
  run(car, time, 1.5, false);
  assert.ok(
    lit.every(([material]) => material.emissiveIntensity === 0),
    'still lit',
  );
  for (const other of ['offroader', 'lorry', 'shorty']) {
    const plain = createCar();
    plain.customize('orange', [], other);
    plain.setLights(0, false);
    const was = glowing(plain);
    plain.setBeacon(true);
    run(plain, 0, 1, false);
    for (const [material, level] of glowing(plain)) assert.equal(level, was.get(material), other);
  }
});

const GARAGE = [
  'offroader',
  'pickup',
  'van',
  'saloon',
  'tractor',
  'lorry',
  'flatbed',
  'expedition',
  'hyundai',
  'mercedes',
  'miata',
  'towtruck',
  'shorty',
  'sixwheeler',
  'crawler',
  'mountaintruck',
  'police',
  'ambulance',
  'fireengine',
  'rv',
  'formula',
  'gt',
  'classic',
  'dunebuggy',
];

test('every vehicle has a winch at the front and a tow hitch at the back, and no gnome', () => {
  const car = createCar();
  for (const vehicle of GARAGE) {
    car.customize('orange', ['flag', 'teddy'], vehicle);
    // A vehicle made from a model file also says where its driver sits.
    const { winch, hitch, seat, ...rest } = car.mounts;
    assert.deepEqual(
      Object.keys(rest).sort(),
      ['flag', 'teddy'],
      `${vehicle} has only the roof item mounts besides them`,
    );
    assert.equal(Boolean(seat), Boolean(car.spec.model), `${vehicle} has a seat if it is a model`);
    const [front, back] = [Math.min, Math.max].map(pick => pick(...car.spec.wheels.map(wheel => wheel.z)));
    assert.ok(winch.length === 3 && winch.every(Number.isFinite), `${vehicle} has a winch mount`);
    assert.ok(hitch.length === 3 && hitch.every(Number.isFinite), `${vehicle} has a hitch mount`);
    assert.ok(winch[2] < front, `${vehicle}'s winch is ahead of its front axle`);
    assert.ok(Math.abs(winch[0]) <= car.size.half, `${vehicle}'s winch is within its width`);
    assert.ok(winch[1] > 0.1 && winch[1] < 1.2, `${vehicle}'s winch is low on the front`);
    assert.ok(hitch[2] > back, `${vehicle}'s hitch is behind its rear axle`);
    assert.ok(
      Math.abs(hitch[0]) <= car.size.half && hitch[1] > 0.1 && hitch[1] < 1.2,
      `${vehicle}'s hitch is low at the back`,
    );
    const names = [];
    car.body.traverse(object => object.userData.pennant && names.push('flag'));
    assert.equal(names.length, 1, `${vehicle} has one flag`);
  }
});

test("the winch and the hitch don't add to a vehicle's size, which the collisions use", () => {
  const car = createCar();
  car.customize('orange', [], 'offroader');
  assert.deepEqual(
    Object.fromEntries(Object.entries(car.size).map(([key, value]) => [key, Math.round(value * 100) / 100])),
    { front: 2.13, back: 2.34, half: 1.3 },
  );
});

/** The flag's cloth, and how far its tip is out to the right and down from the top of the pole. */
function cloth(car) {
  let pennant;
  car.body.traverse(object => object.userData.pennant && (pennant = object.userData.pennant));
  const position = pennant.geometry.attributes.position;
  const tip = new THREE.Vector3().fromBufferAttribute(position, position.count - 1);
  return { yaw: pennant.parent.rotation.y, tip, strips: position.count / 3 };
}

/** Drives the car's flag for `seconds` at 60 frames a second with `motion`. */
function blow(car, motion, seconds, start = 1) {
  let time = start;
  for (let i = 0; i < seconds * 60; i++) car.animate((time += 1 / 60), motion);
  return time;
}

test('the flag hangs down standing still, streams out behind at speed, swings out in a bend and flies forwards in reverse', () => {
  const still = createCar();
  still.customize('orange', ['flag'], 'offroader');
  blow(still, undefined, 4);
  const hanging = cloth(still);
  assert.ok(hanging.strips > 6, 'it is a strip of several pieces, so a wave can run along it');

  const going = createCar();
  going.customize('orange', ['flag'], 'offroader');
  blow(going, { speed: 8, yawRate: 0, impact: 0 }, 4);
  const streaming = cloth(going);
  assert.ok(Math.abs(streaming.yaw) < 0.15, 'straight back');
  assert.ok(streaming.tip.y > hanging.tip.y + 0.1, 'held out, not hanging');

  const bending = createCar();
  bending.customize('orange', ['flag'], 'offroader');
  blow(bending, { speed: 8, yawRate: 0.6, impact: 0 }, 4);
  assert.ok(cloth(bending).yaw > 0.25, 'out to the right in a bend to the left');
  const other = createCar();
  other.customize('orange', ['flag'], 'offroader');
  blow(other, { speed: 8, yawRate: -0.6, impact: 0 }, 4);
  assert.ok(cloth(other).yaw < -0.25, 'out to the left in a bend to the right');

  const backing = createCar();
  backing.customize('orange', ['flag'], 'offroader');
  blow(backing, { speed: -3, yawRate: 0, impact: 0 }, 4);
  assert.ok(Math.abs(cloth(backing).yaw) > 2.8, 'forwards in reverse');
});

test('the flag moves smoothly: a hard stop or a bump never jerks it from one frame to the next', () => {
  const car = createCar();
  car.customize('orange', ['flag'], 'offroader');
  let time = blow(car, { speed: 10, yawRate: 0, impact: 0 }, 3);
  let before = cloth(car);
  let worst = 0;
  const motions = [
    ...Array(30).fill({ speed: 0, yawRate: 0, impact: 0 }),
    ...Array(30).fill({ speed: 8, yawRate: 0.9, impact: 3 }),
  ];
  for (const motion of motions) {
    car.animate((time += 1 / 60), motion);
    const now = cloth(car);
    worst = Math.max(worst, Math.abs(now.yaw - before.yaw), now.tip.distanceTo(before.tip));
    before = now;
  }
  assert.ok(worst < 0.2, `moved ${worst.toFixed(3)} at most in one frame`);
  assert.ok(Number.isFinite(before.tip.x), 'and stays a number');
});

test('the pole leans back with speed', () => {
  const car = createCar();
  car.customize('orange', ['flag'], 'offroader');
  let pole;
  car.body.traverse(object => object.userData.pennant && (pole = object.userData.pennant.parent.parent));
  blow(car, undefined, 2);
  const upright = Math.abs(pole.rotation.x);
  blow(car, { speed: 10, yawRate: 0, impact: 0 }, 4, 3);
  assert.ok(pole.rotation.x > upright + 0.05 && pole.rotation.x < 0.25, `${pole.rotation.x}`);
});

/** The materials of the lamps in `colour` (an emissive colour) on the car's body and what it tows. */
function lampMaterials(car, colour) {
  const found = new Set();
  const look = object => object.isMesh && object.material.emissive?.getHex() === colour && found.add(object.material);
  car.body.traverse(look);
  car.towed.traverse(look);
  return [...found];
}

const VEHICLES = [
  'offroader',
  'pickup',
  'van',
  'saloon',
  'tractor',
  'lorry',
  'flatbed',
  'expedition',
  'hyundai',
  'mercedes',
  'miata',
  'towtruck',
  'shorty',
  'sixwheeler',
  'crawler',
  'mountaintruck',
  'police',
  'ambulance',
  'fireengine',
  'rv',
  'formula',
  'gt',
  'classic',
  'dunebuggy',
];

test('every vehicle has white reversing lamps, which come on only when it goes backwards', () => {
  for (const vehicle of VEHICLES) {
    const car = createCar();
    car.customize('orange', [], vehicle);
    car.setLights(0, false, false);
    const [white] = lampMaterials(car, 0xffffff);
    assert.ok(white, `${vehicle} has them`);
    assert.equal(white.emissiveIntensity, 0, `${vehicle}: off by day, rolling forwards`);
    car.setLights(0, true, false);
    assert.equal(white.emissiveIntensity, 0, `${vehicle}: the brake does not light them`);
    car.setLights(1, false, true);
    assert.ok(white.emissiveIntensity > 0.5, `${vehicle}: on in reverse`);
  }
});

test('brake and reversing lamps ease on and off in about a tenth of a second', () => {
  const car = createCar();
  car.customize('orange', [], 'saloon');
  const [brake] = lampMaterials(car, 0xff3a1c);
  const [white] = lampMaterials(car, 0xffffff);
  car.setLights(0, false, false);
  car.animate(1);
  car.animate(1.02);
  car.setLights(0, true, true);
  car.animate(1.04);
  assert.ok(brake.emissiveIntensity > 0 && brake.emissiveIntensity < 1.4, 'the brake lamps are on their way');
  assert.ok(white.emissiveIntensity > 0 && white.emissiveIntensity < 1.2, 'and so are the reversing ones');
  car.animate(1.09);
  car.animate(1.14);
  assert.equal(brake.emissiveIntensity, 1.4);
  assert.equal(white.emissiveIntensity, 1.2);
  car.setLights(0, false, false);
  car.animate(1.2);
  car.animate(1.3);
  assert.equal(brake.emissiveIntensity, 0);
  assert.equal(white.emissiveIntensity, 0);
});

test('the brake lamps keep a dim glow after dark and the headlamps still come on, in every vehicle', () => {
  for (const vehicle of VEHICLES) {
    const car = createCar();
    car.customize('orange', [], vehicle);
    car.setLights(0, false);
    const [lamps] = lampMaterials(car, 0xffd88e);
    const day = lamps?.emissiveIntensity ?? 0;
    car.setLights(1, false);
    car.animate(1);
    car.animate(1.2);
    assert.ok(lamps.emissiveIntensity > day, `${vehicle}: headlamps brighter at night`);
    assert.ok(lampMaterials(car, 0xff3a1c)[0].emissiveIntensity > 0, `${vehicle}: tail lamps glow`);
  }
});

test("the extra fittings of the second look don't change how far any vehicle reaches, which the collisions use", () => {
  // The reach ahead of its middle, behind it and half its width, to the nearest centimetre.
  const reach = {
    offroader: [2.13, 2.34, 1.3],
    pickup: [2.53, 2.67, 1.24],
    van: [2.35, 2.32, 1.28],
    saloon: [2.18, 2.3, 1.1],
    tractor: [1.92, 2.57, 1.27],
    lorry: [2.79, 3.07, 1.55],
    hyundai: [2.12, 2.12, 1.06],
    mercedes: [2.38, 2.41, 1.1],
    miata: [2.02, 2.08, 0.95],
    flatbed: [4.15, 5.87, 1.59],
    expedition: [2.53, 4.16, 1.31],
    towtruck: [2.86, 3.32, 1.25],
    shorty: [1.96, 2.16, 1],
    sixwheeler: [3.81, 3.71, 1.39],
    crawler: [2.04, 2.06, 1.21],
    mountaintruck: [2.23, 2.42, 1.14],
    police: [2.61, 2.47, 1.13],
    ambulance: [2.91, 3.05, 1.27],
    fireengine: [3.37, 4.4, 1.51],
    rv: [2.5, 2.47, 1.13],
    formula: [2.67, 2.34, 1],
    gt: [2.4, 2.51, 1.02],
    classic: [2.06, 2.23, 0.88],
    dunebuggy: [1.92, 2.07, 1.07],
  };
  for (const [vehicle, expected] of Object.entries(reach)) {
    const car = createCar({ mud: false, headlight: false });
    car.customize('orange', [], vehicle);
    const { front, back, half } = car.size;
    assert.deepEqual(
      [front, back, half].map(v => Math.round(v * 100) / 100),
      expected,
      vehicle,
    );
  }
});
