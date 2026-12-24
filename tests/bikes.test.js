import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex } from '../src/core/collision.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createJournal, DECORATIONS, SAVE_KEY, VEHICLES, sanitise } from '../src/core/journal.js';
import { handlingOf } from '../src/core/handling.js';
import { roofArt } from '../src/ui/art.js';
import { WITHOUT_BIKES, backInUse, carriesBikes, rackHolds } from '../src/vehicles/bikes.js';
import { createCar } from '../src/vehicles/car.js';

const CARRYING = VEHICLES.filter(carriesBikes);

function memoryStorage(initial) {
  const map = new Map(initial ? [[SAVE_KEY, JSON.stringify(initial)]] : []);
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}

/** A car of `vehicle` with `chosen` on it, its own movements run on for a moment so everything has settled. */
function carWith(vehicle, chosen = ['bikes']) {
  const car = createCar({ headlight: false });
  car.customize('orange', chosen, vehicle);
  run(car, 0.1);
  return car;
}

/** Runs the car's own movements on for `seconds` at 60 frames a second, as the game does. */
function run(car, seconds, motion) {
  car.clock ??= 1;
  for (let i = 0; i < Math.round(seconds * 60); i++) car.animate((car.clock += 1 / 60), motion);
}

/**
 * Calls `visit` with points over every face of what is drawn of `objects`, in the car's own frame
 * (it stands at the origin), no more than `spacing` apart: in rows along each face's longest edge,
 * so a long thin face (a spoke) costs no more than its size. Only faces and points within `box`, if
 * given. `visit` returning true stops it.
 */
function eachPoint(objects, spacing, visit, box = null) {
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [p, q, r, side] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const bounds = new THREE.Box3();
  for (const object of objects) {
    // Nothing of it is drawn if anything it hangs from is hidden.
    let drawn = true;
    object.traverseAncestors(parent => (drawn &&= parent.visible));
    if (!drawn) continue;
    object.updateWorldMatrix(true, true);
    const meshes = [];
    object.traverseVisible(mesh => mesh.isMesh && meshes.push(mesh));
    for (const mesh of meshes) {
      const position = mesh.geometry.attributes.position;
      const index = mesh.geometry.index;
      const corner = (i, v) =>
        v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      const count = index ? index.count : position.count;
      for (let i = 0; i < count; i += 3) {
        let [a, b, c] = corners;
        corner(i, a);
        corner(i + 1, b);
        corner(i + 2, c);
        if (box && !box.intersectsBox(bounds.setFromPoints(corners))) continue;
        // The longest edge from a to b, and c the corner across from it.
        if (b.distanceTo(c) > a.distanceTo(b) && b.distanceTo(c) >= c.distanceTo(a)) [a, b, c] = [b, c, a];
        else if (c.distanceTo(a) > a.distanceTo(b)) [a, b, c] = [c, a, b];
        const length = a.distanceTo(b);
        const height = length > 0 ? side.subVectors(c, a).cross(q.subVectors(b, a)).length() / length : 0;
        const rows = Math.ceil(height / spacing);
        for (let row = 0; row <= rows; row++) {
          const f = rows ? row / rows : 0;
          q.lerpVectors(a, c, f);
          r.lerpVectors(b, c, f);
          const steps = Math.ceil(q.distanceTo(r) / spacing);
          for (let k = 0; k <= steps; k++) {
            p.lerpVectors(q, r, steps ? k / steps : 0);
            if (box && !box.containsPoint(p)) continue;
            if (visit(p)) return true;
          }
        }
      }
    }
  }
  return false;
}

/** Cubes 1.5 cm across, keyed by number. */
const CELL = 0.015;
const cellOf = v => [Math.floor(v.x / CELL), Math.floor(v.y / CELL), Math.floor(v.z / CELL)];
const keyOf = (i, j, k) => i + 512 + (j + 512) * 1024 + (k + 512) * 1048576;

/** The cubes the faces of what is drawn of `objects` pass through, within `box`. */
function cellsOf(objects, box) {
  const cells = new Set();
  eachPoint(objects, CELL / 2, p => void cells.add(keyOf(...cellOf(p))), box);
  return cells;
}

/**
 * The first point of what is drawn of `objects` in or next to one of `cells`, which is where the
 * two come within a centimetre or two of each other or pass through each other; null if none does.
 * Points `ignore` (a point) lets through don't count.
 */
function touching(objects, cells, ignore = () => false) {
  let found = null;
  eachPoint(objects, CELL / 2, p => {
    if (ignore(p)) return false;
    const [i, j, k] = cellOf(p);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (let dk = -1; dk <= 1; dk++) {
          if (cells.has(keyOf(i + di, j + dj, k + dk))) {
            found = p.clone();
            return true;
          }
        }
      }
    }
    return false;
  });
  return found;
}

/** The box round what is drawn of `objects`, a few centimetres bigger all round. */
function around(objects) {
  const box = new THREE.Box3();
  for (const object of objects) {
    object.updateWorldMatrix(true, true);
    box.expandByObject(object);
  }
  return box.expandByScalar(0.05);
}

/** How far back what is drawn of `objects` reaches, by each 3 cm square across the car (x) and up (y). */
function backsOf(objects, box) {
  const backs = new Map();
  eachPoint(
    objects,
    0.015,
    p => {
      const key = `${Math.floor(p.x / 0.03)},${Math.floor(p.y / 0.03)}`;
      backs.set(key, Math.max(backs.get(key) ?? -Infinity, p.z));
    },
    box,
  );
  return backs;
}

const where = v => v.toArray().map(n => n.toFixed(2));

/** What of the car the bikes must keep out of: its body as it is drawn, with the teddy and the flag. */
const solidOf = car => car.body.children.filter(child => child !== car.bikes.root);

/** How many meshes of `objects` are drawn. */
function meshesOf(objects) {
  let count = 0;
  for (const object of objects) object.traverseVisible(mesh => mesh.isMesh && count++);
  return count;
}

test('the bikes are saved with the roof items, and a save from before has none', () => {
  assert.ok(DECORATIONS.includes('bikes'));
  const storage = memoryStorage();
  createJournal(storage).save({ decorations: ['teddy', 'bikes'] });
  assert.deepEqual(createJournal(storage).get().decorations, ['teddy', 'bikes']);
  assert.deepEqual(createJournal(memoryStorage({ decorations: ['flag', 'tent'] })).get().decorations, ['flag', 'tent']);
  assert.deepEqual(sanitise({ decorations: ['bikes', 'bikes', 'kayak'] }).decorations, ['bikes']);
});

test('the garage has a picture of the bikes beside the roof items', () => {
  for (const item of DECORATIONS) assert.match(roofArt(item), /<svg[^>]*>.*<(path|circle|rect)/s, item);
  assert.ok(roofArt('bikes').match(/<circle/g).length >= 4, 'two bikes, each on two wheels');
});

test('every vehicle but the working ones, the racing cars and the fire engine carries the bikes', () => {
  const working = ['tractor', 'lorry', 'mercedes', 'flatbed', 'towtruck', 'fireengine'];
  assert.deepEqual(WITHOUT_BIKES, [...working, 'formula', 'gt', 'classic']);
  for (const vehicle of VEHICLES) {
    const car = carWith(vehicle);
    const { shown } = car.bikes.state;
    assert.equal(shown, carriesBikes(vehicle), vehicle);
    assert.equal(car.bikes.root.visible, shown, `${vehicle}: drawn only when carried`);
    if (shown) assert.ok(car.rack, `${vehicle}: on the carrier on its ball`);
  }
  assert.equal(carWith('offroader', []).bikes.root.visible, false, 'none unless chosen');
});

test("the carrier and the bikes stay behind the body and clear of it, of the wheels at full steer and full travel, and don't hang below the ball", () => {
  for (const vehicle of CARRYING) {
    const car = carWith(vehicle, ['bikes', 'flag', 'teddy']);
    const [, hy, hz] = car.mounts.hitch;
    const { bikes, carrier } = car.bikes.parts;
    // The clamp sits on the ball; the rest is clear of the body.
    const byBall = p => Math.hypot(p.y - hy, p.z - hz) < 0.15;
    const box = around([carrier, ...bikes]);
    const near = touching([carrier, ...bikes], cellsOf(solidOf(car), box), byBall);
    assert.equal(near, null, `${vehicle}: touches the body at ${near && where(near)}`);
    // And none of it is in under the body: everything behind the back of what is beside it.
    const backs = backsOf(solidOf(car), box);
    let inside = null;
    eachPoint([carrier, ...bikes], 0.03, p => {
      if (byBall(p)) return false;
      const back = backs.get(`${Math.floor(p.x / 0.03)},${Math.floor(p.y / 0.03)}`);
      if (back !== undefined && back > p.z) inside = p.clone();
      return !!inside;
    });
    assert.equal(inside, null, `${vehicle}: in under the body at ${inside && where(inside)}`);
    const between = touching([bikes[0]], cellsOf([bikes[1]], around([bikes[1]])));
    assert.equal(between, null, `${vehicle}: the bikes touch each other at ${between && where(between)}`);
    // The wheels turned as far as they go (the back ones too, on a car that steers with them),
    // and the body pitched and rolled as far as it goes either way, as far down on its springs
    // and as far up: the tyres, swept round as they turn, are always well ahead of it all.
    const { lock, rearSteer = 0, travel } = handlingOf(vehicle, car.spec.wheels);
    const points = [];
    let lowest = Infinity;
    eachPoint([carrier, ...bikes], 0.03, p => {
      if (byBall(p)) return false;
      points.push(p.clone());
      lowest = Math.min(lowest, p.y);
      return false;
    });
    let closest = Infinity;
    const moved = new THREE.Vector3();
    for (const pitch of [-0.09, 0.09]) {
      for (const roll of [-0.1, 0.1]) {
        for (const rise of [-travel.down, travel.up]) {
          const pose = new THREE.Matrix4()
            .makeRotationFromEuler(new THREE.Euler(pitch, 0, roll))
            .setPosition(0, rise, 0);
          for (const p of points) {
            moved.copy(p).applyMatrix4(pose);
            for (const { x, z, radius, width = 0.4 } of car.spec.wheels) {
              const steer = z < 0 ? lock : lock * rearSteer;
              const half = (width / 2) * Math.cos(steer) + radius * Math.sin(steer);
              if (Math.abs(moved.x - x) > half + 0.05 || moved.y > radius * 2 + 0.05) continue;
              closest = Math.min(closest, moved.z - (z + radius * Math.cos(steer) + (width / 2) * Math.sin(steer)));
            }
          }
        }
      }
    }
    assert.ok(closest > 0.05, `${vehicle}: the bikes come within ${closest.toFixed(2)} m of a tyre`);
    assert.ok(lowest >= hy - 0.1, `${vehicle}: the carrier hangs ${(hy - lowest).toFixed(2)} m below the ball`);
  }
});

test("the bikes don't add to a vehicle's size, which the collisions use", () => {
  for (const vehicle of CARRYING) {
    const plain = carWith(vehicle, []);
    const loaded = carWith(vehicle, ['bikes']);
    assert.deepEqual(loaded.size, plain.size, vehicle);
  }
});

test('with the back in use the bikes go up onto the roof clear of it, the teddy and the flag, and come back down after', () => {
  for (const vehicle of CARRYING.filter(vehicle => !carWith(vehicle).spec.openTop)) {
    const car = carWith(vehicle, ['bikes', 'flag', 'teddy']);
    const before = meshesOf(solidOf(car));
    const { bikes } = car.bikes.parts;
    // Once, to see where they go, and again from the start to see that they never touch anything
    // on the way, up or back down.
    car.clearBack(true);
    const frames = [];
    for (let i = 0; i < 36; i++) {
      run(car, 0.1);
      frames.push(around(bikes));
    }
    const up = car.bikes.state;
    assert.deepEqual([up.hop, up.fold, up.bars], [[1, 1], 0, 1], `${vehicle}: on the roof, the carrier folded away`);
    assert.equal(car.rack, null, `${vehicle}: nothing reaches out at the back`);
    // What rides on the roof makes way for them, as for the tent.
    const luggage = ['offroader', 'shorty', 'expedition', 'hyundai'].includes(vehicle) ? 1 : 0;
    assert.equal(meshesOf(solidOf(car)), before - luggage, `${vehicle}: its luggage makes way`);
    const box = frames.reduce((all, frame) => all.union(frame), new THREE.Box3());
    const cells = cellsOf(solidOf(car), box);
    car.clearBack(false);
    car.customize('orange', ['bikes', 'flag', 'teddy'], vehicle);
    // The car as it is with its luggage on the roof, for the bikes coming down once it is back.
    const loaded = luggage ? cellsOf(solidOf(car), box) : cells;
    const check = way => {
      const how = `${vehicle}: at ${car.bikes.state.hop.map(h => h.toFixed(2))} of the way ${way}`;
      const near = touching(bikes, meshesOf(solidOf(car)) === before ? loaded : cells);
      assert.equal(near, null, `${how} a bike touches it at ${near && where(near)}`);
      const between = touching([bikes[0]], cellsOf([bikes[1]], around([bikes[1]])));
      assert.equal(between, null, `${how} the bikes touch each other at ${between && where(between)}`);
    };
    car.clearBack(true);
    for (let i = 0; i < 36; i++) {
      run(car, 0.1);
      check('up');
    }
    car.clearBack(false);
    for (let i = 0; i < 36; i++) {
      run(car, 0.1);
      check('down');
    }
    run(car, 1);
    const down = car.bikes.state;
    assert.deepEqual([down.hop, down.fold, down.bars], [[0, 0], 1, 0], `${vehicle}: back on the carrier`);
    assert.ok(car.rack, `${vehicle}: the carrier is out again`);
    assert.equal(meshesOf(solidOf(car)), before, `${vehicle}: and the luggage is back`);
  }
});

test('with the roof tent on, or no roof, the bikes step aside while the back is in use, and come back after', () => {
  for (const [vehicle, chosen] of [
    ['offroader', ['bikes', 'tent']],
    ['miata', ['bikes']],
    ['crawler', ['bikes', 'teddy']],
    ['dunebuggy', ['bikes', 'teddy']],
  ]) {
    const car = carWith(vehicle, chosen);
    car.clearBack(true);
    run(car, 2);
    const away = car.bikes.state;
    assert.deepEqual([away.aside, away.fold, away.hop], [[1, 1], 0, [0, 0]], `${vehicle}: stepped aside`);
    assert.ok(
      car.bikes.parts.bikes.every(bike => !bike.parent.parent.visible),
      `${vehicle}: not drawn`,
    );
    car.clearBack(false);
    run(car, 2);
    const back = car.bikes.state;
    assert.deepEqual([back.aside, back.fold], [[0, 0], 1], `${vehicle}: back on the carrier`);
  }
});

test('the bikes move smoothly between the carrier and the roof, and choosing again puts them straight where they are to be', () => {
  const car = carWith('saloon', ['bikes']);
  car.clearBack(true);
  let last = car.bikes.parts.bikes.map(bike => bike.getWorldPosition(new THREE.Vector3()));
  let jump = 0;
  for (let i = 0; i < 150; i++) {
    run(car, 1 / 60);
    const now = car.bikes.parts.bikes.map(bike => bike.getWorldPosition(new THREE.Vector3()));
    jump = Math.max(jump, ...now.map((p, k) => p.distanceTo(last[k])));
    last = now;
  }
  assert.ok(jump < 0.13, `a bike jumped ${jump.toFixed(2)} m in a frame`);
  // In new paint with the back still in use, they are on the roof at once.
  car.customize('blue', ['bikes'], 'saloon');
  assert.deepEqual(car.bikes.state.hop, [1, 1]);
});

test('the bikes sway a very little over bumps and settle, never jerking from one frame to the next', () => {
  const car = carWith('offroader', ['bikes']);
  const bike = car.bikes.parts.bikes[0].parent.parent;
  let most = 0;
  let step = 0;
  let last = bike.rotation.x;
  for (let i = 0; i < 240; i++) {
    run(car, 1 / 60, { speed: 6 + (i % 40 < 20 ? 2 : -2), yawRate: 0.3, impact: i % 60 === 0 ? 4 : 0 });
    most = Math.max(most, Math.abs(bike.rotation.x), Math.abs(bike.rotation.z));
    step = Math.max(step, Math.abs(bike.rotation.x - last));
    last = bike.rotation.x;
  }
  assert.ok(most > 0.002 && most <= 0.02, `it swayed ${most.toFixed(3)} rad`);
  assert.ok(step < 0.006, `it jerked ${step.toFixed(4)} rad in a frame`);
  run(car, 3);
  assert.ok(Math.abs(bike.rotation.x) < 0.001, 'standing still it settles');
});

test("the carrier's lamp board lights with the car's brake and reversing lamps, and the mud reaches the bikes", () => {
  const car = carWith('saloon', ['bikes']);
  const { carrier, bikes } = car.bikes.parts;
  // The lamps are the materials that glow.
  const materials = [];
  carrier.traverse(mesh => mesh.isMesh && mesh.material.emissive?.getHex() && materials.push(mesh.material));
  car.setLights(0, true, true);
  run(car, 0.5);
  const lit = materials.filter(material => material.emissiveIntensity > 1);
  assert.equal(lit.length, 2, 'a brake lamp and a reversing lamp, lit');
  car.setLights(0, false, false);
  run(car, 0.5);
  assert.ok(
    materials.every(material => material.emissiveIntensity < 0.01),
    'and out by day',
  );
  car.setLights(1, false, false);
  run(car, 0.5);
  assert.ok(
    materials.some(material => material.emissiveIntensity > 0.2),
    'its tail lamps glow at night',
  );
  for (const mesh of [carrier.children[0].children[0], ...bikes]) assert.ok(mesh.material.onBeforeCompile, 'muddied');
});

test('backing towards a wall stops the car before the bikes reach it, and it pulls away forwards', () => {
  const car = carWith('offroader', ['bikes']);
  const obstacles = createObstacleIndex([{ x: 0, z: 9, halfX: 6, halfZ: 0.5, rotation: 0, radius: 0 }]);
  const world = {
    obstacles,
    dynamic: [],
    surface: () => 'road',
    slope: () => 0,
    isDriveable: () => true,
    waterDepth: () => 0,
    height: () => 0,
  };
  const ride = createRide({ x: 0, z: 0, heading: 0 });
  fitRide(ride, 'offroader', car.spec.wheels, car.size);
  const state = ride.state;
  const holds = (from, to) => rackHolds(car.rack, from, to, { obstacles, level: 0, climb: state.handling.climb });
  for (let t = 0; t < 6; t += 1 / 60) stepRide(ride, { backward: true }, 1 / 60, world, { holds });
  const end = state.z + car.rack.back;
  assert.ok(end < 8.55 && end > 7.6, `the back of the bikes stopped at ${end.toFixed(2)} m, the wall at 8.5 m`);
  assert.ok(Math.abs(state.speed) < 0.05);
  const held = state.z;
  for (let t = 0; t < 3; t += 1 / 60) stepRide(ride, { forward: true }, 1 / 60, world, { holds });
  assert.ok(held - state.z > 3, 'forwards it is free');
  // Without the bikes the car backs right up to the wall.
  assert.equal(
    rackHolds(null, { x: 0, z: 0, heading: 0 }, { x: 0, z: 1, heading: 0, speed: -1 }, { obstacles, level: 0 }),
    false,
  );
});

test('the back is in use while a trailer is on the ball, a rope is on, or the ball is near a trailer standing behind it', () => {
  // The car faces -Z, its ball at the origin.
  const ball = { x: 0, z: 0 };
  const standing = { status: 'standing', state: { x: 0, z: 2.2 } };
  assert.equal(backInUse({ ball, trailers: [] }), false);
  assert.equal(backInUse({ ball, towing: true, trailers: [] }), true);
  assert.equal(backInUse({ ball, roped: true, trailers: [] }), true);
  assert.equal(backInUse({ ball, trailers: [standing] }), true, 'coming in to hitch it, or just left');
  assert.equal(backInUse({ ball, trailers: [{ ...standing, state: { x: 1, z: 5 } }] }), true, 'with room to hitch it');
  assert.equal(backInUse({ ball, trailers: [{ ...standing, state: { x: 0, z: 7 } }] }), false, 'driven clear of it');
  assert.equal(
    backInUse({ ball, trailers: [{ ...standing, state: { x: 0, z: -3 } }] }),
    false,
    'out ahead, not behind',
  );
  assert.equal(backInUse({ ball, trailers: [{ ...standing, status: 'unused' }] }), false);
});

test('a trailer being hitched finds the carrier folded away and the bikes lifted clear before its drawbar comes in over it', () => {
  for (const vehicle of ['offroader', 'expedition', 'miata']) {
    const car = carWith(vehicle, ['bikes', 'flag', 'teddy']);
    const [, hy, hz] = car.mounts.hitch;
    // How far behind the ball the carrier reaches.
    const reach = car.rack.back - hz;
    const { bikes } = car.bikes.parts;
    // Backing in faster than the ring lets a car, hitched with the drawbar's tip 1.5 m behind the
    // ball; and hitched at once from the far side of the ring, the tip 3.5 m behind it. The drawbar
    // swings in at 3.5 m/s, over 0.9 s at the least, as core/hitch.js has it.
    for (const [from, at] of [
      [6.5, 1.5],
      [3.5, 3.5],
    ]) {
      car.customize('orange', ['bikes', 'flag', 'teddy'], vehicle);
      car.clearBack(false);
      car.customize('orange', ['bikes', 'flag', 'teddy'], vehicle);
      let gap = from;
      let swung = null;
      for (let t = 0; t < 4; t += 1 / 60) {
        if (swung === null && gap <= at) swung = 0;
        if (swung === null) gap -= 3 / 60;
        else swung += 1 / 60;
        const swing = Math.max(0.9, at / 3.5);
        const tip = swung === null ? gap : at * (1 - THREE.MathUtils.smoothstep(swung / swing, 0, 1));
        car.clearBack(
          backInUse({
            ball: { x: 0, z: 0 },
            towing: swung !== null,
            trailers: [{ status: 'standing', state: { x: 0, z: tip } }],
          }),
        );
        run(car, 1 / 60);
        if (tip > reach + 0.05) continue;
        const where = `${vehicle}, the drawbar ${tip.toFixed(2)} m behind the ball`;
        assert.equal(car.rack, null, `${where}: the carrier is still out`);
        if (tip < reach / 2) assert.ok(car.bikes.state.fold < 0.05, `${where}: the carrier is still folding`);
        let lowest = Infinity;
        eachPoint(bikes, 0.03, p => void (lowest = Math.min(lowest, p.y)));
        assert.ok(lowest > hy + 0.2, `${where}: a bike is only ${(lowest - hy).toFixed(2)} m over the ball`);
      }
    }
  }
});
