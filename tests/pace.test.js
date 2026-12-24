import test from 'node:test';
import assert from 'node:assert/strict';
import { CRUISE_SPEEDS, createCarState, stepDriving } from '../src/core/driving.js';
import { handlingOf } from '../src/core/handling.js';
import { VEHICLES } from '../src/core/journal.js';
import { createCar } from '../src/vehicles/car.js';
import { flatWorld } from './helpers.js';

// How fast the ground lets each vehicle go: settled with the pedal held, and on cruise.

const car = createCar();
const VEHICLE = Object.fromEntries(
  VEHICLES.map(name => {
    car.customize('orange', [], name);
    return [name, handlingOf(name, car.spec.wheels)];
  }),
);
/** The vehicles made for rough ground. */
const OFF_ROADERS = [
  'offroader',
  'pickup',
  'expedition',
  'tractor',
  'hyundai',
  'shorty',
  'sixwheeler',
  'crawler',
  'mountaintruck',
  'towtruck',
  'police',
  'fireengine',
  'rv',
  'dunebuggy',
];
const STEP = 1 / 60;

/** A car standing at the start facing -Z, driving like `name`. */
const vehicle = name => Object.assign(createCarState({ x: 0, z: 0, heading: 0 }), { handling: VEHICLE[name] });

/** Drives `state` with `input` for `seconds` in `world`, calling `each` after every step. */
function drive(state, input, seconds, world, each = () => {}) {
  for (let t = 0; t < seconds; t += STEP) {
    stepDriving(state, input, STEP, world);
    each(state);
  }
  return state;
}

/** The speed `name` settles at in `world` with `input` (the pedal held unless given). */
const settled = (name, world, input = { forward: true }) => drive(vehicle(name), input, 25, world).speed;

/** Flat ground of `surface`, sloping up ahead by `slope` and across, up to the right, by `side`. */
function ground(surface, { slope = 0, side = 0, bumps = 0 } = {}) {
  return {
    ...flatWorld({ surface }),
    height: (x, z) => -z * slope + x * side,
    bumps: () => bumps,
  };
}

/** The vehicles made for the road, slower over a field than any made for rough ground. */
const ROAD_CARS = ['van', 'saloon', 'lorry', 'flatbed', 'miata', 'mercedes', 'formula', 'gt', 'classic'];
/** The low two-seater and the low racing cars, the worst of all over a field. */
const LOW_CARS = ['miata', 'mercedes', 'formula', 'gt'];

test('held flat out, each vehicle crosses open grass at a believable pace, the off-roaders nearly as fast as on a road', () => {
  const grass = Object.fromEntries(VEHICLES.map(name => [name, settled(name, ground('grass'))]));
  // The off-roader and the little four-by-four, as a calm drive across a field.
  for (const name of ['offroader', 'shorty']) {
    assert.ok(grass[name] > 11.5 && grass[name] < 13.5, `${name} on grass: ${grass[name].toFixed(2)} m/s`);
  }
  for (const name of VEHICLES) {
    const speed = grass[name];
    // Never below the slowest cruise, so cruise control holds it there.
    assert.ok(speed > 6.3, `${name} on grass: ${speed.toFixed(2)} m/s`);
    if (OFF_ROADERS.includes(name)) {
      assert.ok(speed > 0.74 * VEHICLE[name].top, `${name} on grass: ${speed.toFixed(2)} m/s`);
      for (const other of ROAD_CARS)
        assert.ok(
          speed > grass[other] + 0.3,
          `${name} ${speed.toFixed(2)} against ${other} ${grass[other].toFixed(2)} m/s`,
        );
    } else assert.ok(speed < 10, `${name} on grass: ${speed.toFixed(2)} m/s`);
    if (!LOW_CARS.includes(name))
      for (const low of LOW_CARS)
        assert.ok(grass[low] < speed - 0.3, `${low} ${grass[low].toFixed(2)} against ${name} ${speed.toFixed(2)} m/s`);
  }
});

test('the meadow, sand, deep snow and mud each hold a vehicle back more than grass, mud the most', () => {
  for (const name of VEHICLES) {
    const grass = settled(name, ground('grass'));
    const meadow = settled(name, ground('crop'));
    const sand = settled(name, ground('sand'));
    const snow = settled(name, ground('drift'));
    const mud = settled(name, ground('mud'));
    assert.ok(meadow < grass - 0.4 && meadow > 0.8 * grass, `${name}: ${meadow.toFixed(2)} m/s in the meadow`);
    for (const [what, speed] of [
      ['sand', sand],
      ['deep snow', snow],
    ])
      assert.ok(speed < 0.75 * grass && speed > 3.5, `${name}: ${speed.toFixed(2)} m/s in ${what}`);
    assert.ok(mud < Math.min(sand, snow) && mud >= 3, `${name}: ${mud.toFixed(2)} m/s in mud`);
  }
});

test('tracks let a vehicle go faster than grass, gravel roads faster again, tarmac flat out', () => {
  for (const name of VEHICLES) {
    const grass = settled(name, ground('grass'));
    const track = settled(name, ground('track'));
    const gravel = settled(name, ground('gravel'));
    const road = settled(name, ground('road'));
    const top = VEHICLE[name].top;
    // As fast as it goes at all, for an off-roader.
    const flatOut = speed => speed > top - 0.3;
    assert.ok(
      track > grass + 1.2 || flatOut(track),
      `${name}: ${track.toFixed(2)} m/s on a track, ${grass.toFixed(2)} on grass`,
    );
    assert.ok(
      gravel > track + 1.2 || flatOut(gravel),
      `${name}: ${gravel.toFixed(2)} m/s on gravel, ${track.toFixed(2)} on a track`,
    );
    if (ROAD_CARS.includes(name)) assert.ok(gravel < 13, `${name}: ${gravel.toFixed(2)} m/s on gravel`);
    assert.ok(Math.abs(road - top) < 0.3, `${name}: ${road.toFixed(2)} m/s on tarmac, top ${top}`);
  }
});

test('over grass a slope, a slope across and bumpy country each slow a vehicle further, and downhill it is held back', () => {
  for (const name of VEHICLES) {
    const flat = settled(name, ground('grass'));
    const up = settled(name, ground('grass', { slope: 0.25 }));
    const down = settled(name, ground('grass', { slope: -0.25 }));
    const across = settled(name, ground('grass', { side: 0.25 }));
    const bumpy = settled(name, ground('grass', { bumps: 1 }));
    assert.ok(up < flat - 0.6, `${name} up a 25% grass hill: ${up.toFixed(2)} against ${flat.toFixed(2)} m/s`);
    assert.ok(up > 3.5, `${name} still climbs it briskly: ${up.toFixed(2)} m/s`);
    assert.ok(down < flat - 0.4, `${name} down it: ${down.toFixed(2)} m/s`);
    assert.ok(across < flat - 0.8, `${name} across it: ${across.toFixed(2)} m/s`);
    assert.ok(bumpy < flat - 1.2 && bumpy > 3, `${name} in bumpy country: ${bumpy.toFixed(2)} m/s`);
  }
  // Coasting down a steep grass hill with the pedals up, the brakes hold it near its pace there.
  for (const name of VEHICLES) {
    let fastest = 0;
    drive(vehicle(name), {}, 20, ground('grass', { slope: -0.4 }), state => (fastest = Math.max(fastest, state.speed)));
    assert.ok(fastest < 8.5, `${name} rolled down at ${fastest.toFixed(2)} m/s`);
  }
});

test('down a steep grass hill, with the pedal held or on the fastest cruise, every vehicle is held to a careful pace', () => {
  for (const name of VEHICLES) {
    const flat = settled(name, ground('grass'));
    for (const input of [{ forward: true }, { cruise: true, cruiseSpeed: CRUISE_SPEEDS[2] }]) {
      // Driven onto the hill at its pace on the flat.
      const world = ground('grass', { slope: -0.25 });
      const state = drive(vehicle(name), input, 20, ground('grass'));
      let fastest = 0;
      drive(state, input, 20, world, s => (fastest = Math.max(fastest, s.speed)));
      const how = input.forward ? 'flat out' : 'on cruise';
      assert.ok(state.speed < 0.6 * flat, `${name} ${how} down a 25% grass hill: ${state.speed.toFixed(2)} m/s`);
      assert.ok(fastest < flat + 0.3, `${name} ${how} sped up to ${fastest.toFixed(2)} m/s on the way down`);
      assert.ok(state.speed < 7, `${name} ${how} down a 25% grass hill: ${state.speed.toFixed(2)} m/s`);
    }
    // A gentle slope hardly slows it.
    const gentle = settled(name, ground('grass', { slope: -0.08 }));
    assert.ok(
      gentle > 0.95 * flat,
      `${name} down an 8% grass slope: ${gentle.toFixed(2)} against ${flat.toFixed(2)} m/s`,
    );
  }
});

test('on cruise each vehicle holds its set speed where the ground allows it and the pace of the ground where it does not', () => {
  for (const name of VEHICLES) {
    for (const surface of ['road', 'gravel', 'track', 'grass']) {
      const world = ground(surface);
      const pace = settled(name, world);
      for (const cruiseSpeed of CRUISE_SPEEDS) {
        const speed = settled(name, world, { cruise: true, cruiseSpeed });
        const expected = Math.min(cruiseSpeed, pace);
        assert.ok(
          Math.abs(speed - expected) < 0.35,
          `${name} on ${surface} at ${cruiseSpeed}: ${speed.toFixed(2)} m/s, ${expected.toFixed(2)} expected`,
        );
        // Holding the pedal as well, it goes only as fast as the ground allows.
        const both = settled(name, world, { cruise: true, cruiseSpeed, forward: true });
        assert.ok(Math.abs(both - pace) < 0.35, `${name} on ${surface} with the pedal: ${both.toFixed(2)} m/s`);
      }
    }
  }
});

test('off the road at speed and on to it again, the speed eases from one pace to the other without a jump', () => {
  // Tarmac for the first 70 m, then grass for 70 m, then tarmac again.
  const world = { ...flatWorld(), surface: (x, z) => (z < -70 && z > -140 ? 'grass' : 'road') };
  for (const name of VEHICLES) {
    for (const input of [{ forward: true }, { cruise: true, cruiseSpeed: CRUISE_SPEEDS[2] }]) {
      const state = vehicle(name);
      drive(state, input, 20, { ...world, surface: () => 'road' });
      Object.assign(state, { x: 0, z: 0 });
      let last = state.speed;
      let lastChange = 0;
      let hardest = 0;
      let sharpest = 0;
      let slowest = Infinity;
      drive(state, input, 40, world, s => {
        // Until just past the far edge: beyond it the road cars change gear as they speed up.
        if (s.z > -142) {
          const change = (s.speed - last) / STEP;
          hardest = Math.max(hardest, -change);
          sharpest = Math.max(sharpest, Math.abs(change - lastChange));
          lastChange = change;
          if (s.z < -70) slowest = Math.min(slowest, s.speed);
        }
        last = s.speed;
      });
      const how = input.forward ? 'flat out' : 'on cruise';
      assert.ok(hardest < 3.3, `${name} ${how}: slowed at ${hardest.toFixed(2)} m/s²`);
      // How sharply it starts and stops slowing, from one step to the next, in m/s²: no more than
      // the tyres' leaving the grass for tarmac, which lets the car roll more freely at once.
      assert.ok(sharpest < 0.9, `${name} ${how}: the slowing changed by ${sharpest.toFixed(2)} m/s² in a step`);
      assert.ok(
        slowest < settled(name, ground('grass')) + 0.5,
        `${name} ${how}: ${slowest.toFixed(2)} m/s on the grass`,
      );
    }
  }
});

test('the engine works harder over rough ground than on tarmac at the same speed, and letting go there slows the car sooner', () => {
  for (const name of VEHICLES) {
    const road = drive(vehicle(name), { cruise: true }, 15, ground('road'));
    const grass = drive(vehicle(name), { cruise: true }, 15, ground('grass'));
    assert.ok(
      grass.throttle > road.throttle * 1.3,
      `${name}: throttle ${grass.throttle.toFixed(2)} against ${road.throttle.toFixed(2)}`,
    );
    const flatOut = drive(vehicle(name), { forward: true }, 15, ground('grass'));
    assert.ok(flatOut.throttle > 0.25, `${name} flat out over grass: throttle ${flatOut.throttle.toFixed(2)}`);
    // Let go at its pace over grass.
    const pace = settled(name, ground('grass'));
    const coast = world => {
      const state = drive(vehicle(name), { forward: true }, 15, world);
      Object.assign(state, { vx: 0, vz: -pace, speed: pace });
      return drive(state, {}, 1.5, world).speed;
    };
    assert.ok(coast(ground('grass')) < coast(ground('road')) - 0.6, `${name} coasts on as far over grass as on tarmac`);
  }
});
