// The new town's public buildings (see NEWTOWN.police, NEWTOWN.hospital and NEWTOWN.shop in
// layout.js): the police station, a modern block of two storeys with a band in the police's silver,
// blue and yellow-green along it, a flagpole by its door and police cars parked nose to its front in
// a yard fenced either side, with a clear bay in it; the hospital, a long block of three storeys
// with a fourth over its middle, the emergency entrance under a canopy with the star of life on its
// edge, the drop-off bay under it and ambulances parked nose to the wall beside it, visitors' cars
// along its north end; and the supermarket, low and glazed along its front, with its car park,
// where a few people out for the day have stopped among the family cars.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom } from '../../core/math.js';
import { NEWTOWN } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { POSES } from '../people.js';
import { roofOverBox } from '../roofs.js';
import { ambulanceSlices, policeCarSlices } from '../../vehicles/traffic.js';
import { travellerSlices } from '../../vehicles/modelledtraveller.js';
import { convertible, hayPickup, sidecar } from '../../vehicles/outings.js';
import { createGlowMaterial, glowParts } from './footkit.js';
import { createBaseAnswer } from './baseanswer.js';
import { person, place } from './footfolk.js';
import { Faces } from './house.js';
import { FRAME, LEVEL, RENDER, RENDER_GREY, bakeCar, boxSolid, parkedRow } from './newtownkit.js';
import {
  DECK,
  addCanopy,
  addField,
  addLength,
  addParapet,
  addPipe,
  addPlinth,
  addWalls,
  glazed,
  paneLight,
} from './newtownwalls.js';
import { fileOf } from '../../vehicles/modelled.js';
import { paneMesh, placeMeshSlices, raise } from './raised.js';
import { parkedCarsSlices } from './parkedcars.js';

const BLUE = '#2b55a8';
const LIME = '#c9d84a';
const SILVER = '#c9cdcc';
const GREEN_PANEL = '#a9c4a8';
const GLASS = '#3f4d55';
const PAINTS = ['#c8ccd0', '#2f3a48', '#8e2f2b', '#e9e7e1', '#4a5b4a', '#6d7378', '#1f2328', '#a88a4a'];
const OFFICER = '#2f3f5f';
const PARAMEDIC = '#3f7a52';
/** How far the paramedic walks out of the emergency entrance, and along the ambulance, past its back so as to be seen. */
const WALK = { out: 4, along: 5.5 };

/** Boxes in the world's frame, with their foot at `y` over the town's level. */
function worldKit(parts, fine, glow) {
  const box = (w, h, d, color, x, y, z, ry = 0) =>
    (Math.min(w, h, d) < 0.3 ? fine : parts).box(w, h, d, color, { x, y: LEVEL + y + h / 2, z, ry });
  /** A row of windows along a wall facing `face` ([dx, dz]), `count` of them between `from` and `to` along it. */
  const windows = (face, line, from, to, y, count, w, h, lit) => {
    const [fx, fz] = face;
    for (let k = 0; k < count; k++) {
      const along = from + ((to - from) * (k + 0.5)) / count;
      const [x, z] = fx !== 0 ? [line, along] : [along, line];
      const ry = Math.atan2(fx, fz);
      fine.box(w + 0.14, h + 0.14, 0.08, FRAME, { x, y: LEVEL + y, z, ry });
      (lit() ? glow : fine).box(w, h, 0.04, lit.color ?? '#ffffff', {
        x: x + fx * 0.05,
        y: LEVEL + y,
        z: z + fz * 0.05,
        ry,
      });
    }
  };
  return { box, windows };
}

/** From how far off the responders parked at a base are drawn as their far shapes. */
const WHOLE_WITHIN = 90;

/**
 * The responders parked at a base, `row` of { model, x, y, z, heading }, as one thing to add to
 * the scene: whole near to, and from further off their far shapes, a twentieth of the triangles.
 * Any without a far shape (one built in code) goes into `parts` with the rest of the base instead.
 */
function* parkedResponders(parts, row) {
  if (!row.every(({ model }) => model.far)) {
    for (const { model, ...at } of row) bakeCar(parts, model, at);
    return null;
  }
  const middle = new THREE.Vector3();
  for (const at of row) middle.addScaledVector(at, 1 / row.length);
  const [near, far] = [new PartsBuilder(), new PartsBuilder()];
  for (const { model, x, y, z, heading } of row) {
    const at = { x: x - middle.x, y: y - middle.y, z: z - middle.z };
    bakeCar(near, model, { ...at, heading });
    yield 'cars';
    // It has its colours, shaded already, and goes in as it is.
    far.parts.push(model.far.clone().rotateY(heading).translate(at.x, at.y, at.z));
    yield 'cars';
  }
  far.smooth = near.smooth;
  const shown = new THREE.LOD();
  shown.position.copy(middle);
  shown.addLevel(yield* near.meshSlices(), 0);
  shown.addLevel(yield* far.meshSlices(), WHOLE_WITHIN, 0.05);
  shown.levels[1].object.visible = false;
  // The one not drawn is left alone each frame, so both have their place from the start.
  shown.updateMatrixWorld(true);
  return shown;
}

/**
 * Bakes the headlamps and the blue lenses of a responder parked for good into `parts`, unlit,
 * each the size the traveller's are (see createVehicle), and returns the lenses a little bigger,
 * for when they flash (see baseanswer.js).
 */
function lensesOf(parts, model, at) {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(at.x, at.y, at.z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), at.heading),
    new THREE.Vector3(1, 1, 1),
  );
  const lens = (size, color, x, y, z) =>
    parts.add(
      new THREE.BoxGeometry(...size),
      color,
      matrix.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)),
    );
  // A model is baked with its lamps.
  if (!model.wheelShapes) {
    for (const x of [-model.lampX, model.lampX])
      lens([...model.lampSize, 0.06], '#e6e1cf', x, model.lampY, model.lampZ);
    for (const [x, y, z, width = 0.36, height = 0.18, depth = 0.3] of model.beacons ?? []) {
      lens([width, height, depth], '#2f5fc4', x, y, z);
    }
  }
  return (model.beacons ?? []).map(([x, y, z, width = 0.36, height = 0.18, depth = 0.3]) =>
    new THREE.BoxGeometry(width + 0.06, height + 0.06, depth + 0.06).translate(x, y, z).applyMatrix4(matrix),
  );
}

/** The police station built in code, for where there is no model: round (cx, cz), from (x0, z0) to (x1, z1), its entrance at `door`. */
function plainPoliceStation({ box, windows }, { x0, x1, z0, z1, cx, cz, door }, random) {
  const lit = () => random() < 0.7;
  box(x1 - x0, 7.4, z1 - z0, RENDER, cx, 0, cz);
  box(x1 - x0 + 0.3, 0.35, z1 - z0 + 0.3, FRAME, cx, 7.4, cz);
  // The band in the police's colours along the front and round the ends, between the floors.
  box(x1 - x0 + 0.1, 0.55, 0.06, SILVER, cx, 3.05, z1 + 0.03);
  box(x1 - x0 + 0.12, 0.42, 0.07, BLUE, cx, 3.1, z1 + 0.05);
  box(x1 - x0 + 0.14, 0.12, 0.08, LIME, cx, 2.92, z1 + 0.06);
  for (const x of [x0, x1]) {
    box(0.07, 0.42, z1 - z0, BLUE, x + (x > cx ? 0.04 : -0.04), 3.1, cz);
    box(0.08, 0.12, z1 - z0, LIME, x + (x > cx ? 0.05 : -0.05), 2.92, cz);
  }
  windows([0, 1], z1, x0 + 1, x1 - 1, 1.6, 9, 2.2, 1.6, lit);
  windows([0, 1], z1, x0 + 1, x1 - 1, 5.2, 11, 1.9, 1.5, lit);
  windows([0, -1], z0, x0 + 1, x1 - 1, 5.2, 11, 1.9, 1.5, lit);
  // The entrance: glass doors in a recess, a canopy, and over it a blue panel with a silver shield.
  box(3.2, 2.6, 0.1, GLASS, door, 0, z1 + 0.05);
  box(4.4, 0.25, 2.2, FRAME, door, 2.9, z1 + 1.1);
  box(3, 1.1, 0.1, BLUE, door, 3.65, z1 + 0.1);
  box(0.7, 0.8, 0.06, SILVER, door, 3.8, z1 + 0.17);
  box(0.45, 0.2, 0.07, LIME, door, 3.85, z1 + 0.2);
  box(5, 0.08, 3, '#c8c4ba', door, 0, z1 + 1.5);
}

function* policeStation(kit, parts, obstacles, random) {
  const { box } = kit;
  const { building, back, parked, yard } = NEWTOWN.police;
  const [x0, x1, z0, z1] = [building.x0, building.x1, building.z0 + 0.5, building.z1];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const door = cx + 8;
  const station = fileOf('policestation');
  yield 'police';
  // One in a few of its windows stays dark, as some rooms are.
  if (station)
    raise(station, kit.into, { x: cx, y: LEVEL, z: z1 }, { bright: name => (/^glow\.b/.test(name) ? 0 : 0.6) });
  else plainPoliceStation(kit, { x0, x1, z0, z1, cx, cz, door }, random);
  // The flagpole by the door, with the flag hanging from it.
  const [fx, fz] = [door + 4.5, z1 + 1.2];
  parts.add(new THREE.CylinderGeometry(0.06, 0.08, 9, 6), '#d8d8d4', { x: fx, y: LEVEL + 4.5, z: fz });
  parts.add(new THREE.SphereGeometry(0.12, 6, 4), '#d8c060', { x: fx, y: LEVEL + 9.05, z: fz });
  yield 'police';
  box(1.6, 0.5, 0.03, '#f2f0ea', fx + 0.8, 8.2, fz);
  box(1.6, 0.5, 0.03, '#c03a32', fx + 0.8, 7.7, fz);
  parts.add(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 3), BLUE, {
    x: fx + 0.35,
    y: LEVEL + 8.2,
    z: fz,
    rx: Math.PI / 2,
    rz: Math.PI / 2,
  });
  box(0.5, 0.3, 0.5, '#9a9890', fx, 0, fz);
  obstacles.push({ x: fx, z: fz, radius: 0.35 });
  // Walled bin stores either side of the building, across the rest of the back of the plot.
  for (const [a, b] of [
    [back.x0, x0],
    [x1, back.x1],
  ]) {
    box(b - a, 1.8, 0.25, '#bdb9ae', (a + b) / 2, 0, back.z1 - 0.12);
    box(0.25, 1.8, back.z1 - back.z0, '#bdb9ae', a + (a === back.x0 ? 0.12 : 0), 0, (back.z0 + back.z1) / 2);
    box(1.2, 1.1, 1.4, '#5c6166', (a + b) / 2, 0, back.z1 - 2);
  }
  obstacles.push(boxSolid(back));
  // Its yard's fences, either side, tall green mesh, with the sliding gate run back along the front.
  for (const x of [yard.x0 + 0.3, yard.x1 - 0.3]) {
    for (let z = yard.z0; z < yard.z1 - 0.1; z += 2.5) {
      parts.add(new THREE.CylinderGeometry(0.05, 0.05, 2, 5), '#3d6b4a', { x, y: LEVEL + 1, z });
      const long = Math.min(2.5, yard.z1 - 0.3 - z);
      box(0.04, 1.9, long, '#5d8a68', x, 0.05, z + long / 2);
    }
    obstacles.push({ ax: x, az: yard.z0, bx: x, bz: yard.z1 - 0.3, radius: 0.1 });
  }
  box(9, 1.9, 0.08, '#5d8a68', yard.x0 + 4.8, 0.05, yard.z1 - 0.4);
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
  const shown = yield* parkedResponders(parts, cars);
  yield 'police';
  if (shown) kit.group.add(shown);
  const lenses = cars.flatMap(({ model, ...at }) => lensesOf(parts, model, at));
  obstacles.push(...row.solids.map(o => ({ ...o, halfZ: o.halfZ + 0.1, z: o.z - 0.1 })));
  // An officer by the door, facing the yard, who walks out to a police car parked up in the bay
  // and waves, and the lamp under the canopy over the door.
  const { policeBay } = NEWTOWN;
  kit.answers.police.scene = {
    door: { x: door, y: LEVEL + 0.02, z: z1 + 0.12, ry: 0, width: 2.7, height: 2.5 },
    lenses,
    person: {
      look: { role: 'police', build: 'woman', hairstyle: 'bun', jacket: OFFICER, trousers: '#2a3242', hat: '#2a3242' },
      from: { x: door - 2, y: LEVEL + 0.05, z: z1 + 2 },
      to: { x: policeBay.x - 1.5, z: policeBay.z - 5.4 },
    },
  };
  kit.answers.police.lamp.box(1, 0.05, 0.4, '#ffffff', {
    x: door,
    y: LEVEL + (station ? 3.09 : 2.87),
    z: z1 + 1.2,
  });
}

/** The emergency entrance built in code, for where there is no model: at (ex, ez) on the wall `x1`, under a canopy that reaches `deep` metres out of it. */
function plainEmergencyEntrance({ box, parts, fine }, canopy, { ex, ez, deep, x1 }) {
  // Wide glass doors, and over the bay the canopy, out from the wall without posts, with the star of
  // life on its front edge.
  box(0.1, 2.8, 6, GLASS, ex + 0.05, 0, ez);
  box(0.12, 0.4, 6.6, '#c03a32', ex + 0.08, 2.9, ez);
  box(deep, 0.5, canopy.z1 - canopy.z0, '#e8e6e0', canopy.x0 + deep / 2, canopy.height, ez);
  // It hangs from the wall by steel ties, from high up the wall to its outer corners.
  for (const z of [canopy.z0 + 0.6, canopy.z1 - 0.6]) {
    fine.beam(
      { x: x1, y: LEVEL + 9.2, z },
      { x: canopy.x1 - 0.4, y: LEVEL + canopy.height + 0.45, z },
      0.12,
      '#8b9097',
    );
    box(0.4, 0.6, 0.4, '#8b9097', x1 + 0.2, 8.9, z);
  }
  box(0.12, 0.62, canopy.z1 - canopy.z0 + 0.1, '#c03a32', canopy.x1 + 0.03, canopy.height - 0.06, ez);
  const star = { x: canopy.x1 + 0.12, y: LEVEL + canopy.height + 0.25 };
  box(0.06, 1.2, 1.2, '#f2f0ea', star.x - 0.02, canopy.height - 0.35, ez);
  for (const turn of [0, Math.PI / 3, -Math.PI / 3]) {
    parts.box(0.05, 0.95, 0.3, '#2f5fc4', { x: star.x, y: star.y, z: ez, rx: turn });
  }
  parts.box(0.06, 0.7, 0.06, '#f2f0ea', { x: star.x + 0.03, y: star.y, z: ez });
}

/** The back of a hole in a wall `w` by `h` that something else stands in: nothing but a plain sheet. */
const backOf = (w, h) => (faces, wall) =>
  faces.face([wall.at(-w / 2, 0), wall.at(w / 2, 0), wall.at(w / 2, h), wall.at(-w / 2, h)], wall.out, RENDER_GREY);

function* hospital(kit, parts, fine, obstacles, random) {
  const { box } = kit;
  const { building, visitors, canopy, parked, hedge } = NEWTOWN.hospital;
  const [x0, x1, z0, z1] = [building.x0 + 5, building.x1, building.z0, building.z1 - 0.5];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const front = fileOf('hospitalfront');
  const [ex, ez] = [x1, (canopy.z0 + canopy.z1) / 2];
  const deep = canopy.x1 - canopy.x0;
  const faces = new Faces();
  const [wide, long, floor] = [x1 - x0, z1 - z0, 3.4];
  const walls = { x: cx, z: cz, width: wide, depth: long };
  const openings = { front: [], back: [], left: [], right: [] };
  /** A window of a ward on floor `f`, at `u` along a wall, its blind down a way in some. */
  const ward = (u, f, w = 2.2) => {
    const down = random();
    const shade = down < 0.6 ? 0 : down < 0.92 ? 0.25 + random() * 0.3 : 0.7;
    const y = 0.95 + f * floor;
    return glazed(u, y, w, 1.7, { frame: FRAME, bars: [0.5], glow: paneLight(random() < 0.8, random), shade });
  };
  // Three floors of them all round, but where the emergency entrance is, with pale green fields between them down the front.
  const along = (from, to, count) => Array.from({ length: count }, (_, k) => from + ((to - from) * (k + 0.5)) / count);
  // The front looks along +X: to the right on it is towards the north.
  const north = along(z0 + 1.6, canopy.z0 - 1.2, 9).map(z => cz - z);
  const south = along(canopy.z1 + 1, z1 - 0.8, 4).map(z => cz - z);
  for (let f = 0; f < 3; f++) {
    for (const u of [...north, ...south]) openings.right.push(ward(u, f));
    for (const u of along(-long / 2 + 1.5, long / 2 - 1.5, 13)) openings.left.push(ward(u, f));
    for (const u of along(-wide / 2 + 1.6, wide / 2 - 1.6, 5)) {
      openings.front.push(ward(u, f));
      // The main entrance is in the middle of the north end.
      if (f || Math.abs(cx - u - NEWTOWN.hospital.entrance.x) > 3.8) openings.back.push(ward(u, f));
    }
  }
  // Behind the emergency entrance the wall has a hole, as deep as the lobby that stands in it, and one behind each
  // row of windows over that.
  if (front)
    for (const [v, w, h, deep] of [
      [0.05, 12.7, 3.6, 4.4],
      [5.55, 10.4, 1.6, 0.35],
      [7.65, 10.4, 1.9, 0.35],
    ])
      openings.right.push({ u: cz - ez, v, w, h, deep, lay: backOf(w, h) });
  const { entrance } = NEWTOWN.hospital;
  openings.back.push(
    glazed(cx - entrance.x, 0.06, 4.6, 2.8, {
      frame: FRAME,
      bars: [0.26, 0.5, 0.74],
      rail: 0.8,
      deep: 0.35,
      sill: false,
      glow: paneLight(true, random),
    }),
  );
  addPlinth(faces, { ...walls, high: 0.35 });
  yield 'police';
  addWalls(faces, { ...walls, base: 0.02, top: 10.6, color: RENDER, lid: DECK, openings });
  yield 'police';
  addParapet(faces, { ...walls, y: 10.6, high: 0.4, color: RENDER, cap: FRAME });
  for (const row of [north, south])
    row.slice(1).forEach((u, k) => {
      const middle = (u + row[k]) / 2;
      const half = Math.abs(u - row[k]) / 2 - 1.14;
      for (let f = 0; f < 3; f++)
        addField(
          faces,
          'right',
          walls,
          [middle - half, 0.95 + f * floor, middle + half, 2.65 + f * floor],
          GREEN_PANEL,
        );
    });
  for (const [wall, u] of [
    ['right', long / 2 - 0.3],
    ['right', -long / 2 + 0.3],
    ['back', wide / 2 - 0.3],
    ['front', -wide / 2 + 0.3],
  ])
    addPipe(faces, wall, walls, u, 10.6);
  // The fourth storey over the middle, set back, and the plant on the roof.
  const [t0, t1] = [cz - 14, cz + 6];
  const upper = { x: cx - 1, z: (t0 + t1) / 2, width: wide - 3, depth: t1 - t0 };
  const high = along(-9, 9, 6);
  addWalls(faces, {
    ...upper,
    base: 10.61,
    top: 14.3,
    color: RENDER_GREY,
    lid: DECK,
    openings: {
      right: high.map(u =>
        glazed(u, 11.8, 2.4, 1.6, { frame: FRAME, bars: [0.5], glow: paneLight(random() < 0.8, random) }),
      ),
    },
  });
  addParapet(faces, { ...upper, y: 14.3, high: 0.3, color: RENDER_GREY, cap: FRAME });
  for (const [x, z, w, h, d] of [
    [cx - 4, z1 - 8, 5, 2, 4],
    [cx - 6, z0 + 8, 3, 1.6, 6],
  ]) {
    faces.box([x - w / 2, 10.61, z - d / 2], [x + w / 2, 10.6 + h, z + d / 2], '#a9aeb1');
    faces.box([x - w / 2 + 0.3, 10.6 + h, z - d / 2 + 0.3], [x + w / 2 - 0.3, 10.75 + h, z + d / 2 - 0.3], '#5d6468');
  }
  // Over the main entrance a flat canopy, and a step before it.
  addCanopy(faces, [entrance.x - 3.2, z0 - 2.4], [entrance.x + 3.2, z0 + 0.03], 3.15, {
    thick: 0.26,
    color: FRAME,
    under: '#d9d4c8',
  });
  yield 'police';
  parts.add(faces.geometry(), null, { y: LEVEL });
  yield 'police';
  // The emergency entrance, with its canopy over the bay and the camera kept under that (see roofs).
  if (front)
    raise(
      front,
      kit.into,
      { x: ex, y: LEVEL, z: ez, ry: Math.PI / 2 },
      { bright: name => (name === 'glow.room' ? 0.5 : 0.62) },
    );
  else plainEmergencyEntrance({ box, parts, fine }, canopy, { ex, ez, deep, x1 });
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
  for (let z = building.z0 + 1; z < building.z1 - 1; z += 1.4) {
    parts.add(new THREE.ConeGeometry(0.45, 1.9, 5), '#4f6b38', { x: building.x0 + 2.4, y: LEVEL + 0.95, z });
  }
  obstacles.push(boxSolid(building));
  box(hedge.bx - hedge.ax, 1.1, 0.9, '#4f6b38', (hedge.ax + hedge.bx) / 2, 0, hedge.az);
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
  const shown = yield* parkedResponders(parts, responders);
  yield 'police';
  if (shown) kit.group.add(shown);
  kit.answers.ambulance.scene.lenses = responders.flatMap(({ model, ...at }) => lensesOf(parts, model, at));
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
  place(parts, person(nurse).geometry(), { x: ex + 1.4, y: LEVEL, z: ez - 4.2, ry: 1.2 });
  const porter = { role: 'porter', jacket: '#5a8aa8', trousers: '#5a8aa8', hair: '#2a2420', pose: POSES.hips };
  place(parts, person(porter).geometry(), { x: entrance.x + 2, y: LEVEL, z: z0 - 1.6, ry: Math.PI });
  return roof;
}

/**
 * Among the family cars at the supermarket, by their place in the row: a small open car, a
 * motorcycle whose dog waits in the sidecar, and a pickup stacked with hay.
 */
const OUTINGS = {
  3: { file: 'convertible', without: ['people'], build: () => convertible({ parked: true }) },
  8: { file: 'sidecar', without: ['rider'], build: () => sidecar({ parked: true }) },
  12: { file: 'haypickup', build: hayPickup },
};

/** One of those as it stands parked, its lamps, unlit, among its parts. */
function* parkedOuting({ file, without, build }) {
  const made = yield* travellerSlices(file, { without });
  // A model's are baked with the rest of it.
  if (made) return made;
  const model = build();
  const { lampX, lampY, lampZ, lampSize, lampShape } = model;
  if (lampShape) model.parts.add(lampShape, '#e8e2cc');
  else for (const x of [-lampX, lampX]) model.parts.box(...lampSize, 0.06, '#e8e2cc', { x, y: lampY, z: lampZ });
  return model;
}

/** The supermarket built in code, for where there is no model: from (x0, z0) to (x1, z1), about (cx, cz). */
function plainSupermarket({ box, windows }, { x0, x1, z0, z1, cx, cz }) {
  box(x1 - x0, 5.6, z1 - z0, '#8d9296', cx, 0, cz);
  box(x1 - x0 + 0.4, 0.6, z1 - z0 + 0.4, '#e8e6e0', cx, 5.6, cz);
  box(0.08, 0.5, z1 - z0, '#d68a3a', x1 + 0.24, 5.65, cz);
  // The glazed front, lit at night, and the entrance under its canopy.
  const shine = () => true;
  windows([1, 0], x1, z0 + 2, z1 - 2, 2.3, 8, 4, 3.6, shine);
  box(3, 0.35, z1 - z0 - 6, '#e8e6e0', x1 + 1.5, 4.2, cz);
  // Trolleys in their shelter by the wall.
  box(2.4, 2.2, 5, '#c8ccd0', x1 + 1.2, 0, z0 + 3);
}

/** A bank for bottles or paper at (x, z), as big as a person can reach into: a tub under a lid that is lower in front, with two round flaps in dark. */
function bank(faces, x, z, color) {
  const [half, deep, low, high] = [0.68, 0.62, 1.15, 1.5];
  // Its outline from the side, the front to the north: [z, y].
  const outline = [
    [deep - 0.08, 0.12],
    [deep, high - 0.12],
    [deep - 0.16, high],
    [-0.1, high],
    [-deep, low],
    [-deep + 0.08, 0.12],
  ];
  const shades = [[0.75, 1], [1], [1.05], [1.02], [1, 0.75], [0.6]];
  addLength(faces, outline, color, -half, half, { along: 'x', x, z, shades });
  for (const s of [-0.34, 0.34])
    faces.box([x + s - 0.13, 0.86, z - deep - 0.02], [x + s + 0.13, 1.08, z - deep + 0.1], '#2c3033');
  faces.box([x - half + 0.1, 0, z - deep + 0.16], [x + half - 0.1, 0.13, z + deep - 0.16], '#3c4144', {
    open: ['bottom'],
  });
}

/** A shopping trolley at (x, z), pushed towards the north: a basket of wire that widens to its handle, on a frame. */
function trolley({ box, into: { parts } }, x, z) {
  const faces = new Faces();
  const steel = '#aeb6b6';
  // The basket from the side, [z, y].
  const basket = [
    [0.42, 0.52],
    [0.5, 0.98],
    [-0.46, 0.9],
    [-0.38, 0.6],
  ];
  addLength(faces, basket, [steel, '#7f8788', steel, steel], -0.27, 0.27, {
    along: 'x',
    x,
    z,
    shades: [[0.9, 1], [0.7], [1, 0.9], [0.7]],
  });
  for (const side of [-0.22, 0.22]) {
    faces.box([x + side - 0.025, 0.14, z - 0.42], [x + side + 0.025, 0.2, z + 0.44], steel);
    // What carries the basket at its far end.
    faces.box([x + side - 0.015, 0.2, z - 0.36], [x + side + 0.015, 0.62, z - 0.32], steel);
    faces.box([x + side - 0.02, 0.2, z + 0.36], [x + side + 0.02, 1.02, z + 0.42], steel);
    for (const end of [-0.36, 0.36])
      faces.box([x + side - 0.03, 0, z + end - 0.07], [x + side + 0.03, 0.14, z + end + 0.07], '#33383a');
  }
  parts.add(faces.geometry(), null, { y: LEVEL });
  box(0.56, 0.06, 0.06, '#d9813a', x, 1, z + 0.48);
}

function* supermarket(kit, parts, obstacles, random) {
  const { box } = kit;
  const { building, parked } = NEWTOWN.shop;
  const [x0, x1, z0, z1] = [building.x0 + 1, building.x1, building.z0 + 0.5, building.z1 - 0.5];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const shop = fileOf('supermarket');
  yield 'police';
  // Its trolleys stand at the north end of its front, and the doors where there is a gap among the parked cars.
  if (shop)
    raise(
      shop,
      kit.into,
      { x: x1, y: LEVEL, z: cz, ry: Math.PI / 2 },
      { bright: name => (name === 'glow.room' ? 0.6 : 0.95) },
    );
  else plainSupermarket(kit, { x0, x1, z0, z1, cx, cz });
  // The recycling banks in a row round the north corner.
  const banks = new Faces();
  for (let k = 0; k < 5; k++)
    bank(banks, x1 - 2 - k * 1.6, z0 - 0.7, ['#3f7a4a', '#3f6ea8', '#d4b23a', '#3f7a4a', '#8a8f93'][k]);
  parts.add(banks.geometry(), null, { y: LEVEL });
  obstacles.push(boxSolid(building));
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
      const outing = yield* parkedOuting(OUTINGS[c.k]);
      yield 'police';
      bakeCar(parts, outing, at);
    } else parts.cars.park(PAINTS[(c.k * 3 + 1) % PAINTS.length], (c.k + 1) % 3, at);
    yield 'police';
  }
  obstacles.push(...cars.solids.map(o => ({ ...o, halfX: o.halfX + 0.1, x: o.x - 0.1 })));
  // Someone pushing a trolley back to the shelter, in the empty bays beside it.
  const shopper = { jacket: '#6f8a4a', build: 'woman', headgear: 'none', rucksack: '#8a5a3c', pose: POSES.hold };
  place(parts, person(shopper).geometry(), { x: x1 + 4, y: LEVEL, z: z0 + 7, ry: Math.PI });
  trolley(kit, x1 + 4, z0 + 6.05);
  return random;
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
  parts.cars = yield* parkedCarsSlices(parts);
  const fine = new PartsBuilder();
  const [glow, panes] = [glowParts(), new PartsBuilder()];
  const random = createRandom(4133);
  const answers = {
    police: { lamp: new PartsBuilder(), scene: null },
    ambulance: { lamp: new PartsBuilder(), scene: null },
  };
  const kit = { ...worldKit(parts, fine, glow), group, answers, into: { parts, panes } };
  yield* policeStation(kit, parts, obstacles, random);
  yield 'police';
  const roof = yield* hospital(kit, parts, fine, obstacles, random);
  yield 'hospital';
  yield* supermarket(kit, parts, obstacles, random);
  residents(parts, obstacles);
  yield 'shop';
  parts.parts.push(...fine.parts);
  group.add(yield* placeMeshSlices(parts));
  // The panes of the lobby and of the shop, which are clear.
  const clear = paneMesh(panes);
  if (clear) group.add(clear);
  yield 'shop';
  const cars = yield* parts.cars.objectSlices();
  yield 'shop';
  if (cars) group.add(new THREE.Group().add(cars));
  // Only what is built in code for want of a model has windows that are lamps of their own.
  const windows = createGlowMaterial();
  if (!glow.isEmpty) group.add(glow.mesh({ material: windows, castShadow: false }));
  const answer = answering(group, answers);
  return {
    roofs: [roof],
    update(dt, night, player) {
      windows.emissiveIntensity = night * 1.4;
      answer.update(dt, night, player);
    },
    setResponder: answer.setResponder,
    getState: answer.getState,
  };
}
