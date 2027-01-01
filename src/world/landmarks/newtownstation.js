// The new town's public buildings (see NEWTOWN.police, NEWTOWN.hospital and NEWTOWN.shop in
// layout.js), each made in Blender: the police station, a small one in brick under two roofs of one
// slope, its door under a blue bay, a flagpole beside it and police cars parked nose to its front in
// a yard fenced either side, with a clear bay in it; the hospital, a long block of three storeys
// with a fourth over its middle, the emergency entrance under a canopy with the star of life on its
// edge, the drop-off bay under it and ambulances parked nose to the wall beside it, visitors' cars
// along its north end; and the supermarket, low and glazed along its front, with its car park,
// where a few people out for the day have stopped among the family cars.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { NEWTOWN } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { farFrom } from '../farshapes.js';
import { POSES } from '../people.js';
import { roofOverBox } from '../roofs.js';
import { ambulanceSlices, policeCarSlices } from '../../vehicles/traffic.js';
import { travellerSlices } from '../../vehicles/modelledtraveller.js';
import { createBaseAnswer } from './baseanswer.js';
import { rowOf, standingAt } from './copies.js';
import { person, place } from './footfolk.js';
import { building } from './homes.js';
import { LEVEL, bakeCar, boxSolid, parkedRow } from './newtownkit.js';
import { fileOf } from '../../vehicles/modelled.js';
import { paneMesh, placeMeshSlices, raise } from './raised.js';
import { parkedCarsSlices } from './parkedcars.js';
import { piece } from './portgardens.js';
import { standing, stretched } from './setdown.js';

/** How long a mat of the fence round the police's yard is, in metres (see models/policeyard.py). */
const MAT = 2.45;
const PAINTS = ['#c8ccd0', '#2f3a48', '#8e2f2b', '#e9e7e1', '#4a5b4a', '#6d7378', '#1f2328', '#a88a4a'];
const OFFICER = '#2f3f5f';
const PARAMEDIC = '#3f7a52';
/** How far the paramedic walks out of the emergency entrance, and along the ambulance, past its back so as to be seen. */
const WALK = { out: 4, along: 5.5 };

/** From how far off the responders parked at a base are drawn as their far shapes. */
const WHOLE_WITHIN = 90;

/**
 * The responders parked at a base, all the same `model`, one at each of `row` ({ x, y, z, heading }), as one thing to
 * add to the scene: whole near to, and from further off their far shapes, a twentieth of the triangles. Each shape is
 * kept once, however many of them there are.
 */
function* parkedResponders(model, row) {
  const middle = new THREE.Vector3();
  for (const at of row) middle.addScaledVector(at, 1 / row.length);
  const [near, far] = [new PartsBuilder(), new PartsBuilder()];
  bakeCar(near, model, { x: 0, y: 0, z: 0, heading: 0 });
  yield 'cars';
  // It has its colours, shaded already, and goes in as it is.
  far.parts.push(model.far.clone());
  far.smooth = near.smooth;
  const places = row.map(({ x, y, z, heading }) =>
    standing({ x: x - middle.x, y: y - middle.y, z: z - middle.z, ry: heading }),
  );
  const shown = new THREE.LOD();
  shown.position.copy(middle);
  for (const [parts, from, slack] of [
    [near, 0, 0],
    [far, WHOLE_WITHIN, 0.05],
  ]) {
    const { geometry, material } = yield* parts.meshSlices();
    shown.addLevel(standingAt(geometry, material, places), from, slack);
  }
  shown.levels[1].object.visible = false;
  // The one not drawn is left alone each frame, so both have their place from the start.
  shown.updateMatrixWorld(true);
  return shown;
}

/** The blue lenses of a responder parked for good, a little bigger than they are, for when they flash (see baseanswer.js). */
function lensesOf(model, at) {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(at.x, at.y, at.z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), at.heading),
    new THREE.Vector3(1, 1, 1),
  );
  return model.beacons.map(([x, y, z, width, height, depth]) =>
    new THREE.BoxGeometry(width + 0.06, height + 0.06, depth + 0.06).translate(x, y, z).applyMatrix4(matrix),
  );
}

function* policeStation(kit, parts, obstacles) {
  const { building: box, back, parked, yard } = NEWTOWN.police;
  const [cx, z1] = [(box.x0 + box.x1) / 2, box.z1];
  const door = cx + 8;
  const house = building('policestation');
  const at = { x: cx, y: LEVEL, z: z1 };
  const about = building('policeyard');
  yield 'police';
  house.add(parts, at);
  yield 'police';
  // The garage to the left of it and the wall round the bins to the right, across the rest of the back of the plot.
  for (const name of ['garage', 'bins']) about.add(parts, at, [name]);
  // The flagpole by the door, with the flag hanging from it.
  const pole = { x: door + 4.5, y: LEVEL, z: z1 + 1.2 };
  about.add(parts, pole, ['flag']);
  obstacles.push({ x: pole.x, z: pole.z, radius: 0.35 });
  // The posts the bay over the door stands on.
  obstacles.push(boxSolid({ x0: cx + 3.8, x1: cx + 11.5, z0: z1, z1: z1 + 1.32 }));
  obstacles.push(boxSolid(back));
  // Its yard's fences, either side, with the sliding gate run back along the front.
  const mats = [];
  const long = yard.z1 - 0.3 - yard.z0;
  const count = Math.ceil(long / MAT);
  for (const x of [yard.x0 + 0.3, yard.x1 - 0.3]) {
    for (let k = 1; k <= count; k++) mats.push({ x, y: LEVEL, z: yard.z0 + (long * k) / count, ry: Math.PI / 2 });
    obstacles.push({ ax: x, az: yard.z0, bx: x, bz: yard.z1 - 0.3, radius: 0.1 });
  }
  kit.group.add(rowOf('policeyard', 'mat', mats));
  about.add(parts, { x: yard.x0 + 0.3, y: LEVEL, z: yard.z1 - 0.4 }, ['gate']);
  obstacles.push({ ax: yard.x0 + 0.3, az: yard.z1 - 0.4, bx: yard.x0 + 9.3, bz: yard.z1 - 0.4, radius: 0.1 });
  yield 'police';
  // Two police cars, nose to the front, the third bay left for the one out on the road.
  const car = yield* policeCarSlices();
  yield 'police';
  const row = parkedRow({
    x0: parked.x0,
    z0: parked.z0 + car.length / 2 + 0.15,
    dx: 1,
    dz: 0,
    count: 2,
    spacing: 2.5,
    length: car.length,
    width: 1.95,
    rotation: 0,
  });
  const cars = row.cars.map(({ x, z }) => ({ model: car, x, y: LEVEL, z, heading: 0 }));
  yield 'police';
  const shown = yield* parkedResponders(car, cars);
  yield 'police';
  kit.group.add(shown);
  const lenses = cars.flatMap(({ model, ...at }) => lensesOf(model, at));
  obstacles.push(...row.solids.map(o => ({ ...o, halfZ: o.halfZ + 0.1, z: o.z - 0.1 })));
  // An officer by the door, facing the yard, who walks out to a police car parked up in the bay
  // and waves, and the lamp under the canopy over the door.
  const { policeBay } = NEWTOWN;
  kit.answers.police.scene = {
    door: { x: door, y: LEVEL + 0.02, z: z1 + 0.12, ry: 0, width: 2.7, height: 2.5 },
    lenses,
    person: {
      look: { role: 'police', build: 'woman', hairstyle: 'bun', jacket: OFFICER, trousers: '#2a3242', hat: '#2a3242' },
      from: { x: door - 1.4, y: LEVEL + 0.045, z: z1 + 0.9 },
      to: { x: policeBay.x - 1.5, z: policeBay.z - 5.4 },
    },
  };
  kit.answers.police.lamp.box(1, 0.05, 0.4, '#ffffff', {
    x: door,
    y: LEVEL + 3.06,
    z: z1 + 0.45,
  });
}

/** A clipped hedge from (x, z), `long` metres along X, or along Z where `turned`, `high` and `thick`: lengths of a garden's, stretched. */
function hedgeRow(parts, x, z, long, { high, thick, turned = false }) {
  const count = Math.round(long / (high * 2.6));
  // A length of it is 1.2 m long, 1.04 m high and 0.6 m thick, and runs to the right from its own origin.
  const size = stretched(long / count / 1.2, high / 1.04, thick / 0.6);
  for (let k = 0; k < count; k++) {
    const at = (long * k) / count;
    const spot = turned ? { x, y: LEVEL, z: z + at, ry: -Math.PI / 2 } : { x: x + at, y: LEVEL, z };
    piece(parts, 'portgarden', 'hedge', standing(spot).multiply(size));
  }
}

function* hospital(kit, parts, obstacles) {
  const { building: box, visitors, canopy, parked, hedge, entrance } = NEWTOWN.hospital;
  const [x1, z0, z1] = [box.x1, box.z0, box.z1 - 0.5];
  const front = fileOf('hospitalfront');
  const [ex, ez] = [x1, (canopy.z0 + canopy.z1) / 2];
  const deep = canopy.x1 - canopy.x0;
  yield 'police';
  building('hospitalblock').add(parts, { x: x1, y: LEVEL, z: (z0 + z1) / 2, ry: Math.PI / 2 });
  yield 'police';
  // The emergency entrance, with its canopy over the bay and the camera kept under that (see roofs).
  raise(
    front,
    kit.into,
    { x: ex, y: LEVEL, z: ez, ry: Math.PI / 2 },
    { bright: name => (name === 'glow.room' ? 0.5 : 0.62) },
  );
  // Lamps under the canopy, which glow at night and come on for an ambulance parked up under it.
  for (const z of [canopy.z0 + 4, canopy.z1 - 4]) {
    kit.answers.ambulance.lamp.box(1.2, 0.05, 0.5, '#ffffff', {
      x: canopy.x0 + deep / 2,
      y: LEVEL + canopy.height - 0.03,
      z,
    });
  }
  yield 'police';
  // A paramedic, inside the emergency entrance until an ambulance parks up, who then steps out
  // towards it and waves.
  const way = { x: ex - 0.6, y: LEVEL, z: ez + 1.2 };
  kit.answers.ambulance.scene = {
    door: { x: ex + 0.12, y: LEVEL, z: ez, ry: Math.PI / 2, width: 4.6, height: 2.7 },
    person: {
      look: { role: 'paramedic', jacket: PARAMEDIC, trousers: '#2f5a3e', hair: '#3a2c22', hairstyle: 'short' },
      from: way,
      to: { x: way.x + WALK.out, z: way.z + WALK.along },
      inside: true,
    },
  };
  const roof = roofOverBox({
    x: canopy.x0 + deep / 2,
    z: ez,
    halfX: deep / 2,
    halfZ: (canopy.z1 - canopy.z0) / 2,
    floor: LEVEL,
    height: () => LEVEL + canopy.height,
  });
  // The building, the strip of garden behind it and the hedge closing the forecourt's south side.
  hedgeRow(parts, box.x0 + 2.4, box.z0 + 1, box.z1 - box.z0 - 2, { high: 1.9, thick: 0.9, turned: true });
  obstacles.push(boxSolid(box));
  hedgeRow(parts, hedge.ax, hedge.az, hedge.bx - hedge.ax, { high: 1.1, thick: 0.85 });
  obstacles.push(hedge);
  yield 'police';
  // Two ambulances, nose to the wall beside the entrance, the third bay left free, and the visitors'
  // cars along the north end.
  const model = yield* ambulanceSlices();
  yield 'police';
  const row = parkedRow({
    x0: parked.x0 + model.length / 2 + 0.2,
    z0: parked.z0,
    dx: 0,
    dz: 1,
    count: 2,
    spacing: 3.2,
    length: model.length,
    width: 2.4,
    rotation: 0,
  });
  const responders = row.cars.map(({ x, z }) => ({ model, x, y: LEVEL, z, heading: Math.PI / 2 }));
  yield 'police';
  const shown = yield* parkedResponders(model, responders);
  yield 'police';
  kit.group.add(shown);
  kit.answers.ambulance.scene.lenses = responders.flatMap(({ model, ...at }) => lensesOf(model, at));
  obstacles.push(...row.solids.map(o => ({ ...o, halfX: o.halfX + 0.1, x: o.x - 0.1 })));
  const cars = parkedRow({
    x0: visitors.x0,
    z0: visitors.z1 - 2.4,
    dx: 1,
    dz: 0,
    count: 10,
    spacing: 2.6,
    length: 4.6,
    rotation: 0,
    group: 3,
    skip: k => Math.abs(visitors.x0 + 2.6 * (k + 0.5) - entrance.x) < 3.6,
  });
  for (const c of cars.cars) {
    parts.cars.park(PAINTS[c.k % PAINTS.length], c.k % 3, { x: c.x, y: LEVEL, z: c.z, heading: Math.PI });
  }
  obstacles.push(...cars.solids.map(o => ({ ...o, halfZ: o.halfZ + 0.1, z: o.z + 0.1 })));
  // A nurse and a porter by the doors.
  const nurse = { role: 'nurse', jacket: '#e8eef0', trousers: '#e8eef0', pose: POSES.talk };
  place(parts, person(nurse), { x: ex + 1.4, y: LEVEL, z: ez - 4.2, ry: 1.2 });
  const porter = { role: 'porter', jacket: '#5a8aa8', trousers: '#5a8aa8', hair: '#2a2420', pose: POSES.hips };
  place(parts, person(porter), { x: entrance.x + 2, y: LEVEL, z: z0 - 1.6, ry: Math.PI });
  return roof;
}

/**
 * Among the family cars at the supermarket, by their place in the row: a small open car, a
 * motorcycle whose dog waits in the sidecar, and a pickup stacked with hay.
 */
const OUTINGS = {
  3: { file: 'convertible', without: ['people'] },
  8: { file: 'sidecar', without: ['rider'] },
  12: { file: 'haypickup' },
};

/** What the banks by the shop are for, by their colour: clear, green and brown glass, tins, paper. */
const BANKS = ['#e4e4dd', '#3f8a55', '#7a4f38', '#b0483f', '#4a6f9a'];

/** Adds `model`, a vehicle of the traffic's, to `parts` where it is parked: whole near to, and from further off its far shape. */
function parkOuting(parts, model, at) {
  const thing = { x: at.x, y: at.y + 0.8, z: at.z, apart: WHOLE_WITHIN / farFrom(1), outline: 0.1 };
  const near = new PartsBuilder();
  bakeCar(near, model, at);
  const placed = standing({ ...at, ry: at.heading });
  parts.addNearAndFar(
    near.parts.map(part => [part, null]),
    [[model.far, null, placed]],
    thing,
  );
}

function* supermarket(kit, parts, obstacles) {
  const { building: box, parked } = NEWTOWN.shop;
  const [x1, z0, z1] = [box.x1, box.z0 + 0.5, box.z1 - 0.5];
  const cz = (z0 + z1) / 2;
  const shop = fileOf('supermarket');
  yield 'police';
  // Its trolleys stand at the north end of its front, and the doors where there is a gap among the parked cars.
  raise(
    shop,
    kit.into,
    { x: x1, y: LEVEL, z: cz, ry: Math.PI / 2 },
    { bright: name => (name === 'glow.room' ? 0.6 : 0.95) },
  );
  // The recycling banks in a row round the north corner.
  const gear = building('shopgear');
  BANKS.forEach((bank, k) =>
    gear.add(parts, { x: x1 - 2 - k * 1.6, y: LEVEL, z: z0 - 0.64, ry: Math.PI }, ['bank'], false, { bank }),
  );
  obstacles.push(boxSolid(box));
  obstacles.push(boxSolid({ x0: x1 - 9.1, x1: x1 - 1.3, z0: z0 - 1, z1: z0 }));
  obstacles.push(boxSolid({ x0: x1, x1: x1 + 2.4, z0: z0 + 0.5, z1: z0 + 5.5 }));
  const cars = parkedRow({
    x0: parked.x0 + 2.3 + 0.2,
    z0: parked.z0,
    dx: 0,
    dz: 1,
    count: 13,
    spacing: 2.6,
    length: 4.6,
    rotation: 0,
    group: 3,
    skip: k => k < 2,
  });
  for (const c of cars.cars) {
    const at = { x: c.x, y: LEVEL, z: c.z, heading: Math.PI / 2 };
    yield 'police';
    if (OUTINGS[c.k]) {
      const outing = yield* travellerSlices(OUTINGS[c.k].file, OUTINGS[c.k]);
      yield 'police';
      parkOuting(parts, outing, at);
    } else parts.cars.park(PAINTS[(c.k * 3 + 1) % PAINTS.length], (c.k + 1) % 3, at);
    yield 'police';
  }
  obstacles.push(...cars.solids.map(o => ({ ...o, halfX: o.halfX + 0.1, x: o.x - 0.1 })));
  // Someone pushing a trolley back to the shelter, in the empty bays beside it.
  const shopper = { jacket: '#6f8a4a', build: 'woman', headgear: 'none', rucksack: '#8a5a3c', pose: POSES.hold };
  place(parts, person(shopper), { x: x1 + 4, y: LEVEL, z: z0 + 7, ry: Math.PI });
  gear.add(parts, { x: x1 + 4, y: LEVEL, z: z0 + 5.95, ry: Math.PI }, ['trolley']);
}

/** Builds the public buildings all at once (see newtownStationSlices). */
export const buildNewtownStation = (group, obstacles) => runToEnd(newtownStationSlices(group, obstacles));

/** The residents' cars in the flats' car park, nose to the hedge along their garden, in fours. */
function residents(parts, obstacles) {
  const { box } = NEWTOWN.carpark;
  const cars = parkedRow({
    // Kept well clear of the lamps along the streets either end.
    x0: box.x0 + 7,
    z0: box.z0 + 2.45,
    dx: 1,
    dz: 0,
    count: 24,
    spacing: 2.6,
    length: 4.6,
    rotation: 0,
    group: 4,
  });
  for (const c of cars.cars) {
    parts.cars.park(PAINTS[(c.k * 5 + 2) % PAINTS.length], (c.k + 2) % 3, {
      x: c.x,
      y: LEVEL,
      z: c.z,
      heading: 0,
    });
  }
  obstacles.push(...cars.solids.map(o => ({ ...o, halfZ: o.halfZ + 0.1, z: o.z - 0.1 })));
}

/**
 * How the police station and the hospital answer one of the garage's first responders parked up in
 * its bay: the lamps over its door ease on, and the rest is as in baseanswer.js. `answers` holds
 * the lamps and each one's `scene` for that.
 */
function answering(group, answers) {
  const names = Object.keys(answers);
  const lamps = {};
  const scenes = {};
  const lit = {};
  for (const name of names) {
    lamps[name] = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffcf8a', emissiveIntensity: 0 });
    group.add(answers[name].lamp.mesh({ material: lamps[name], castShadow: false }));
    scenes[name] = createBaseAnswer(group, answers[name].scene);
    lit[name] = 0;
  }
  const { police, ambulance } = scenes;
  return {
    update(dt, night, player) {
      for (const name of names) {
        lit[name] = THREE.MathUtils.clamp(lit[name] + (scenes[name].home ? dt : -dt) * 1.2, 0, 1);
        lamps[name].emissiveIntensity = 1.2 * Math.max(0.8 * night, (1 - Math.cos(lit[name] * Math.PI)) / 2);
        scenes[name].update(dt, player);
      }
    },
    /** Whose base has one of the garage's first responders parked up in its bay, if either: 'police', 'ambulance' or null. */
    setResponder(base) {
      for (const name of names) scenes[name].home = name === base;
    },
    /** How far each lamp is on and each arm up, from 0 to 1, how far out the officer and the paramedic are, and where the paramedic stands. */
    getState() {
      const [officer, medic] = [police.getState(), ambulance.getState()];
      return {
        lamps: { ...lit },
        waves: { police: officer.wave, ambulance: medic.wave },
        officer: { out: officer.out, x: officer.x, z: officer.z },
        out: medic.out,
        paramedic: { x: medic.x, z: medic.z },
      };
    },
  };
}

/** Everything of the police station, the hospital and the supermarket (see the top of this file), into `group`, with their solid parts added to `obstacles`. */
export function* newtownStationSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  parts.cars = yield* parkedCarsSlices();
  const panes = new PartsBuilder();
  const answers = {
    police: { lamp: new PartsBuilder(), scene: null },
    ambulance: { lamp: new PartsBuilder(), scene: null },
  };
  const kit = { group, answers, into: { parts, panes } };
  yield* policeStation(kit, parts, obstacles);
  yield 'police';
  const roof = yield* hospital(kit, parts, obstacles);
  yield 'hospital';
  yield* supermarket(kit, parts, obstacles);
  residents(parts, obstacles);
  yield 'shop';
  group.add(yield* placeMeshSlices(parts));
  // The panes of the lobby and of the shop, which are clear.
  group.add(paneMesh(panes));
  yield 'shop';
  const cars = yield* parts.cars.objectSlices();
  yield 'shop';
  if (cars) group.add(new THREE.Group().add(cars));
  const answer = answering(group, answers);
  return {
    roofs: [roof],
    update(dt, night, player) {
      answer.update(dt, night, player);
    },
    setResponder: answer.setResponder,
    getState: answer.getState,
  };
}
