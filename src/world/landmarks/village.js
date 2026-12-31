// The village out on the outer road in the west: houses on both sides of the road, a pond on
// the green, and the volunteer fire station that every Czech village has. This one is modelled on that of
// Kostelec nad Orlicí, with what stands round it there: the grey building with its red windows and its
// tower for drying the hoses, the wing with its garages along the yard, the flagpoles, Saint Florian by the
// way in, a copper beech, and behind them the old school and the flats. The fire engine waits before its
// doors; sound the horn by it and it answers with its blue lights. While the player drives the fire engine, the
// station's own has moved indoors, and its place in the yard is the player's bay: parked there, the door in
// front of it runs up, the lamps inside come on, blue lamps flash over the doors and a firefighter comes
// out to wave (see baseanswer.js). The door stays up for the engine to be driven in, and the one at the
// back goes up for it to be driven out at, so it never has to be backed out; a drive leads from there round
// to the road into the valley.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FORECOURTS, VILLAGE } from '../layout.js';
import { terrainHeight, pondLevel } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { roofOverBox } from '../roofs.js';
import { addBench, addFooting } from './house.js';
import { parkedFireEngine } from '../../vehicles/traffic.js';
import { FIRE_STATION_BAY } from '../bases.js';
import { createBaseAnswer } from './baseanswer.js';
import { person } from './footfolk.js';
import { cottage } from './farms.js';
import { framer } from './frame.js';
import { building } from './homes.js';

const RENDER = '#c9c3b8';
const RED = '#c5281f';
const TRIM = '#ecebe6';
const ALARM = 10;
/** The station: where its walls stand, and the bay that is driven through (see VILLAGE in layout.js). */
const STATION = VILLAGE.fireStation;
/** Its other bays, whose doors stay shut. */
const SHUT_BAYS = [-8.7, 2.8];
/** How far in from the outside of the wall it shuts a door stands, and how high its foot is: on the floor. */
const DOOR_IN = 0.4;
const FLOOR = 0.08;
/**
 * A door is so many `panels`, which run up between rails and, from `top`, round a bend `bend` across to lie under
 * the ceiling. `roll` is how long that takes, in seconds, and `clear` how far up it is out of the way.
 */
const DOOR = { panels: 5, top: 4.6, bend: 0.35, roll: 2.2, clear: 0.75 };
/** How high the lowest of what is over a car in the hall is: the doors lying open. */
const HEADROOM = 4.85;
/** The statue, the flagpoles, the setts and the kerbs of its yard are too small to make out from further off than this. */
const DETAIL_RANGE = 380;
/** With its door up, how near the hall the engine may still be for the station to stay open, in metres from its middle. */
const STAYS = 30;
/** Driven this near to the front wall, still outside it, the engine is on its way in and the back door goes up. */
const GOING_IN = 4;
/** The blue lamps on the front of the canopy over the station's doors, under the name: how big they are, and where along it. */
const BLUE_LAMP = { size: [0.5, 0.22, 0.22], across: [-11.6, -5.7, 0.05, 5.4], y: 5.1, z: 1.14 };
/** Those on the wall inside, over the back door. */
const INNER_LAMP = { across: [-3.9, -1.5], y: 5.12, z: STATION.back + 0.42 };
/** The lockers along the wall inside: how many, where the first stands and how far apart they are. */
const LOCKERS = { count: 8, x: STATION.hall.right, z: -3.4, apart: 1.2 };
/** Where the station's own engine stands indoors while the player drives theirs: how far out from the front wall, in the first bay. */
const INDOORS = { across: SHUT_BAYS[0], out: -2 };
/** What the ground is laid with, by the forecourt's id (see FORECOURTS), and how high: on a level with the floor. */
const LAID = { 'fire station path': '#b8ab93', 'fire station hall': '#a3a29e', 'fire station setts': null };
const ASPHALT = '#565d66';
/** What the ground is laid with, piece beside piece (see models/firestationyard.py): how far across and out each reaches. */
const SETTS = { across: 4, out: 5.25 };
const PAVING = 2.1;
const KERB = 2.62;
/** What stands on the lawn along the path: the flagpoles with their flags, the board, and the well. */
const LAWN = {
  poles: [
    [-17, 3.2, 'flag.country'],
    [-17, 6.8, 'flag.town'],
    [-17, 10.4, 'flag.brigade'],
  ],
  board: [-16.6, 14.6],
  well: [-18.6, 0.4],
  lamp: [-14.4, 19],
};
const FIREFIGHTER = '#33394a';

/** A box obstacle in the frame of the station, from `x0` to `x1` across it and `z0` to `z1` out of its front. */
const blockIn =
  ({ local, rotation }) =>
  (x0, x1, z0, z1, extra = {}) => ({
    ...local((x0 + x1) / 2, (z0 + z1) / 2),
    halfX: (x1 - x0) / 2,
    halfZ: (z1 - z0) / 2,
    rotation,
    radius: 0,
    ...extra,
  });

/**
 * The station: its walls, its tower and the doors of its other bays in `parts`; the shape of a door that runs up,
 * built round the middle of its foot, in `door`; what is seen inside with one up in `room`, and the lamps there in `lamp`.
 */
function fireStation(parts, obstacles, frame, { door, room, lamp }) {
  const { at, local } = frame;
  const { left, right, front, back, bay, hall } = STATION;
  const [middle, across] = [(front + back) / 2, (left + right) / 2];
  const models = ['firestation', 'firestationtower', 'firestationroom', 'firestationlockers'].map(building);
  const shut = SHUT_BAYS.map(x => at(x, FLOOR, front - DOOR_IN));
  if (models.every(Boolean)) {
    const [shell, tower, inside, lockers] = models;
    shell.add(parts, at(0, 0, 0), ['body']).addAlone(door, 'door');
    for (const place of shut) shell.addAlone(parts, 'door', place);
    tower.add(parts, at(0, 0, 0));
    inside.add(room, at(0, 0, 0));
    lockers.add(room, at(0, 0, 0), ['lockers']);
    for (let k = 0; k < LOCKERS.count; k++)
      lockers.addAlone(room, 'gear', at(LOCKERS.x, 0, LOCKERS.z - k * LOCKERS.apart));
    addFooting(parts, frame, {
      x: across,
      z: middle,
      width: right - left + 0.1,
      depth: front - back + 0.1,
      height: 0.05,
    });
  } else hallInCode(parts, frame, { door, room, shut });
  // Lamps under the ceiling between the bays, and tubes along the walls.
  for (const z of [-2.6, -6.2, -10, -13.6]) {
    for (const x of [bay, SHUT_BAYS[0]]) lamp.box(0.22, 0.08, 1.9, '#fff1d2', at(x, 5.42, z));
    for (const [x, way] of [
      [hall.left, 1],
      [hall.right, -1],
    ])
      lamp.box(0.12, 0.16, 1.5, '#fff1d2', at(x + way * 0.1, 3.7, z));
  }
  for (const x of BLUE_LAMP.across) parts.box(...BLUE_LAMP.size, '#2f5fc4', at(x, BLUE_LAMP.y, BLUE_LAMP.z));
  for (const x of INNER_LAMP.across) room.box(...BLUE_LAMP.size, '#2f5fc4', at(x, INNER_LAMP.y, INNER_LAMP.z));

  // Its walls, with what stands along them inside, and the doorways of the bay left open.
  const block = blockIn(frame);
  const [from, to] = [bay - STATION.door.half, bay + STATION.door.half];
  const wall = 0.45;
  // The whole of it, for the camera to keep out of (see core/camera.js) while it is shut: no car runs into it.
  const whole = block(left, right, back, front, { tall: 10, off: true, open: false });
  obstacles.push(
    block(left - 0.1, hall.left + 0.3, back, front),
    // The lockers, and the rest of the building behind them.
    block(hall.right - 0.55, right + 0.1, back, front),
    block(left, from, front - wall, front + 0.05),
    block(to, right, front - wall, front + 0.05),
    block(left, from, back - 0.05, back + wall),
    block(to, right, back - 0.05, back + wall),
    // The bench and the tool chests along the back wall, the washer beside them, the pole, and the post between the bays.
    block(left, -5.95, back, back + 1.5),
    { ...local(-5.7, -12.4), radius: 0.35 },
    { ...local(-5.7, -8), radius: 0.2 },
    whole,
  );
  const doorways = [front - wall / 2, back + wall / 2].map(z => block(from, to, z - wall / 2, z + wall / 2));
  obstacles.push(...doorways);
  return { doorways, whole };
}

/** The station as it is built where its models can't be had. */
function hallInCode(parts, { at }, { door, room, shut }) {
  const { left, right, front, back, bay, hall } = STATION;
  const [top, head, thick] = [10, STATION.door.height, 0.3];
  const box = (x0, x1, y0, y1, z0, z1, color = RENDER, to = parts) =>
    to.box(x1 - x0, y1 - y0, z1 - z0, color, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  for (const x of [left, right - thick]) box(x, x + thick, 0, top, back, front);
  for (const [z, bays] of [
    [front - thick, [SHUT_BAYS[0], bay, SHUT_BAYS[1]]],
    [back, [bay]],
  ]) {
    let from = left + thick;
    for (const x of bays) {
      box(from, x - STATION.door.half, 0, top, z, z + thick);
      box(x - STATION.door.half, x + STATION.door.half, head, top, z, z + thick);
      from = x + STATION.door.half;
    }
    box(from, right - thick, 0, top, z, z + thick);
  }
  box(left + thick, right - thick, top - 0.4, top - 0.2, back + thick, front - thick, '#c3c4c0');
  box(left - 0.2, right + 0.3, 5, 5.3, front, front + 1.1, TRIM); // the canopy over the doors
  for (let k = 0; k < 10; k++) {
    const x = left + (k < 3 ? 1.2 + k * 1.65 : 6.95 + (k - 3) * 1.93);
    box(x - 0.43, x + 0.43, 6.5, 8.5, front - 0.1, front + 0.04, RED);
    box(x - 0.34, x + 0.34, 6.6, 8.4, front - 0.1, front + 0.07, '#526e79');
  }
  box(3.75, 7.05, top - 0.3, 15.4, back + 0.75, back + 4.05); // the tower
  const wide = STATION.door.half * 2 + 0.16;
  const each = DOOR.top / DOOR.panels;
  for (let k = 0; k < DOOR.panels; k++) {
    const color = k === 2 ? RED : '#ecebe5';
    door.box(wide, each - 0.05, 0.1, color, { y: (k + 0.5) * each });
    for (const place of shut) parts.box(wide, each - 0.05, 0.1, color, { ...place, y: place.y + (k + 0.5) * each });
  }
  box(hall.left, hall.right, 0.075, 0.105, back + thick, front - thick, '#8f8f8a', room);
  box(hall.left, hall.right, 5.5, 5.55, back + thick, front - thick, '#f7f5ee', room);
  box(hall.right, hall.right + 0.1, 0.1, 5.5, back + thick, front - thick, '#f3f0e6', room);
}

/**
 * What stands round the station: the wing along its yard, what the yard is laid with, the flagpoles, the lamp and the
 * board, Saint Florian by the way in, the copper beech, and behind them the school and the flats. What is too small to be
 * made out from afar goes to `small`.
 */
function surroundings(parts, yard, small, obstacles, frame) {
  const { at, local } = frame;
  const block = blockIn(frame);
  const { wing, right, beech, saint } = STATION;
  const things = building('firestationyard');
  const box = (to, x0, x1, y0, y1, z0, z1, color) =>
    to.box(x1 - x0, y1 - y0, z1 - z0, color, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));

  const low = building('firestationwing');
  if (low) low.add(parts, at(0, 0, 0));
  else {
    box(parts, wing.x0, wing.x1, 0, 4.5, wing.z0, wing.z1, RENDER);
    for (const [z, wide] of [
      [10.5, 2.8],
      [14.15, 2.9],
      [18.35, 3.7],
    ]) {
      box(parts, wing.x0 - 0.1, wing.x0, 0, 3.65, z - wide / 2 - 0.3, z + wide / 2 + 0.3, RED);
      box(parts, wing.x0 - 0.12, wing.x0, 0, 3.35, z - wide / 2, z + wide / 2, '#ecebe5');
    }
    box(parts, right, wing.x0, 0, 3.4, -2.3, -2.2, RED);
  }
  addFooting(parts, frame, {
    x: (wing.x0 + wing.x1) / 2,
    z: (wing.z0 + wing.z1) / 2,
    width: wing.x1 - wing.x0,
    depth: wing.z1 - wing.z0,
    height: 0.05,
  });
  // The wing with the steps along it, and the gate between it and the station.
  obstacles.push(
    block(wing.x0, wing.x1, wing.z0, wing.z1, { tall: 4.6 }),
    block(wing.x0 - 1.2, wing.x0, wing.z0, wing.z0 + 9.5),
    block(right, wing.x0, -2.8, -2.1),
  );

  for (const court of FORECOURTS.filter(({ id }) => id.startsWith('fire station'))) {
    // Thick enough to reach the ground where it falls away; under the hall, just inside its walls.
    const inset = { 'fire station hall': 0.05, 'fire station path': 0.02 }[court.id] ?? 0;
    const [x0, x1, z0, z1] = [court.x0 + inset, court.x1 - inset, court.z0 + inset, court.z1 - inset];
    if (court.id === 'fire station setts' && things) {
      for (let x = x0; x < x1 - 1; x += SETTS.across) {
        for (let z = z0; z < z1 - 1; z += SETTS.out)
          things.addAlone(small, 'setts', at(x + SETTS.across / 2, FLOOR, z + SETTS.out / 2));
      }
    } else if (court.id === 'fire station path' && things) {
      const count = Math.floor((z1 - z0) / PAVING);
      for (let k = 0; k < count; k++)
        things.addAlone(small, 'paving', at((x0 + x1) / 2, FLOOR, z0 + (z1 - z0) * ((k + 0.5) / count)));
    } else box(yard, x0, x1, FLOOR - 0.7, FLOOR, z0, z1, LAID[court.id] ?? (court.id in LAID ? '#8f9499' : ASPHALT));
  }
  // Pale kerbs let into it: along the setts, and along the path as far as the lamp.
  if (things) {
    const kerbs = (count, place) => {
      for (let k = 0; k < count; k++) things.addAlone(small, 'kerb', place((k + 0.5) * KERB));
    };
    kerbs(4, z => at(1.47, FLOOR, 10.44 + z));
    kerbs(3, x => at(1.6 + x, FLOOR, 10.47, { ry: frame.rotation + Math.PI / 2 }));
    kerbs(8, z => at(-13.4, FLOOR, z));
    // A drain before each of the station's garages.
    for (const x of [...SHUT_BAYS, STATION.bay]) things.addAlone(small, 'drain', at(x, FLOOR, 0.75));
  } else {
    const kerb = (x0, x1, z0, z1) => box(small, x0, x1, FLOOR - 0.5, FLOOR + 0.025, z0, z1, '#cfccc3');
    kerb(1.38, 1.56, 10.38, 20.96);
    kerb(1.56, 9.5, 10.38, 10.56);
    kerb(-13.48, -13.32, 0.1, 20.96);
  }

  const { poles, board, well, lamp } = LAWN;
  if (things) {
    for (const [x, z, flag] of poles) {
      const place = { ...at(x, 0, z), y: frame.ground(x, z) };
      things.addAlone(small, 'pole', place).addAlone(small, flag, { ...place, ry: frame.rotation + Math.PI });
    }
    const stand = ([x, z], name, turn) =>
      things.addAlone(small, name, { ...at(x, 0, z, { ry: frame.rotation + turn }), y: frame.ground(x, z) });
    stand(board, 'board', Math.PI / 2);
    stand(well, 'well', 0);
    stand(lamp, 'lamp', Math.PI / 2);
  } else {
    for (const [x, z] of [...poles, lamp]) box(small, x - 0.07, x + 0.07, 0, 9, z - 0.07, z + 0.07, '#f2f1ec');
    box(small, board[0] - 0.1, board[0] + 0.1, 0.8, 2.3, board[1] - 1, board[1] + 1, RED);
  }
  for (const [x, z] of [...poles, lamp]) obstacles.push({ ...local(x, z), radius: 0.3 });
  obstacles.push(block(board[0] - 0.25, board[0] + 0.25, board[1] - 1.1, board[1] + 1.1), {
    ...local(...well),
    radius: 0.6,
  });

  /** The ground under a thing that stands by itself, facing the yard's road unless turned. */
  const own = (x, z) => framer({ ...local(x, z), rotation: frame.rotation });
  const statue = own(saint.x, saint.z);
  const florian = building('florian');
  if (florian) florian.add(small, statue.at(0, 0, 0));
  else {
    for (const [x, high] of [
      [-1.3, 1.35],
      [0, 2],
      [1.3, 1.35],
    ]) {
      small.box(0.8, high + 0.5, 0.8, '#c6b38d', statue.at(x, high / 2 - 0.25, 0));
      small.box(0.45, 1.6, 0.35, '#d3c29d', statue.at(x, high + 0.8, 0));
    }
  }
  obstacles.push(block(saint.x - 2.3, saint.x + 2.3, saint.z - 1.2, saint.z + 1.3));

  const tree = own(beech.x, beech.z);
  const crown = building('copperbeech');
  if (crown) crown.add(yard, tree.at(0, 0, 0));
  else {
    yard.box(1.3, 8.5, 1.3, '#8d877b', tree.at(0, 3.75, 0));
    for (const [x, y, z, r] of [
      [0, 12, 0, 9],
      [0, 16.5, 0, 5.5],
    ])
      yard.box(r, r * 0.7, r, '#a65a2e', tree.at(x, y, z));
  }
  obstacles.push({ ...local(beech.x, beech.z), radius: 1.1 });

  for (const [name, { across, out, width, depth }, high, color] of [
    ['schoolhouse', VILLAGE.school, 11.6, '#e9dbae'],
    ['flats', VILLAGE.flats, 10.8, '#ecb78a'],
  ]) {
    const place = own(across, out);
    const model = building(name);
    if (model) model.add(parts, place.at(0, 0, 0));
    else parts.box(width, high, depth, color, place.at(0, high / 2, 0));
    addFooting(parts, place, { width, depth, height: 0.05 });
    const [w, d] = [width / 2 + 0.1, depth / 2 + 0.1];
    obstacles.push(block(across - w, across + w, out - d, out + d, { tall: high }));
  }
  // The school's stairs stand out of its front.
  addFooting(parts, own(VILLAGE.school.across, VILLAGE.school.out), {
    z: VILLAGE.school.depth / 2 - 0.8,
    width: 6,
    depth: 4,
    height: 0.05,
  });
  // What stands out of the school's front, its stairs, and of the flats', their balconies.
  const { school, flats } = VILLAGE;
  obstacles.push(
    block(school.across - 3, school.across + 3, school.out + school.depth / 2, school.out + school.depth / 2 + 2.4),
    block(flats.across - 2.4, flats.across + 2.4, flats.out + flats.depth / 2, flats.out + flats.depth / 2 + 1.4),
  );
}

/**
 * A door of the station, its shape drawn from `parts` standing shut with the middle of its foot at the origin and its
 * outside to +Z. `set(open)` runs its panels up their rails, from 0, shut, to 1, lying under the ceiling behind it.
 */
function panelDoor(parts) {
  const mesh = parts.mesh();
  const { position, normal } = mesh.geometry.attributes;
  // Where the models can't be had, it is lit by its faces and has no normals.
  const [stood, faced] = [Float32Array.from(position.array), normal && Float32Array.from(normal.array)];
  const each = DOOR.top / DOOR.panels;
  const arc = (DOOR.bend * Math.PI) / 2;
  // Which panel each triangle is of, by its middle.
  const panels = Array.from({ length: position.count / 3 }, (_, i) => {
    const y = (stood[i * 9 + 1] + stood[i * 9 + 4] + stood[i * 9 + 7]) / 3;
    return THREE.MathUtils.clamp(Math.floor(y / each), 0, DOOR.panels - 1);
  });
  /** Where the rail is `s` metres along from its foot: how high, and how far in. */
  const rail = s => {
    if (s <= DOOR.top) return [s, 0];
    if (s >= DOOR.top + arc) return [DOOR.top + DOOR.bend, DOOR.bend + s - DOOR.top - arc];
    const turn = (s - DOOR.top) / DOOR.bend;
    return [DOOR.top + Math.sin(turn) * DOOR.bend, (1 - Math.cos(turn)) * DOOR.bend];
  };
  let now = 0;
  const set = open => {
    if (open === now) return;
    now = open;
    const run = open * (DOOR.top + arc);
    const places = Array.from({ length: DOOR.panels }, (_, k) => {
      const [low, high] = [rail(k * each + run), rail((k + 1) * each + run)];
      const long = Math.hypot(high[0] - low[0], high[1] - low[1]);
      return { y: low[0], z: -low[1], up: (high[0] - low[0]) / long, back: (high[1] - low[1]) / long };
    });
    for (let i = 0; i < position.count; i++) {
      const k = panels[Math.floor(i / 3)];
      const { y, z, up, back } = places[k];
      const [v, d] = [stood[i * 3 + 1] - k * each, stood[i * 3 + 2]];
      position.setY(i, y + v * up + d * back);
      position.setZ(i, z - v * back + d * up);
      if (!normal) continue;
      const [ny, nz] = [faced[i * 3 + 1], faced[i * 3 + 2]];
      normal.setY(i, ny * up + nz * back);
      normal.setZ(i, nz * up - ny * back);
    }
    position.needsUpdate = true;
    if (normal) normal.needsUpdate = true;
  };
  // It is looked for in the picture wherever it may have run to.
  mesh.geometry.boundingBox = null;
  mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.6, -2.4), 4.8);
  return { mesh, set };
}

/**
 * Merges the meshes under `root` that share a material into one mesh each, with where they
 * stand built in, leaving those on `keep` as they are. For a group that never comes apart,
 * while it still stands at the origin.
 */
function mergeByMaterial(root, keep) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse(mesh => {
    if (!mesh.isMesh || keep.includes(mesh.material)) return;
    if (!groups.has(mesh.material)) groups.set(mesh.material, []);
    groups.get(mesh.material).push(mesh);
  });
  for (const [material, meshes] of groups) {
    if (meshes.length < 2) continue;
    const merged = new THREE.Mesh(
      mergeGeometries(meshes.map(mesh => mesh.geometry.clone().applyMatrix4(mesh.matrixWorld))),
      material,
    );
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = meshes[0].receiveShadow;
    for (const mesh of meshes) {
      // And the groups that held only it, such as a wheel's pivot.
      let parent = mesh.parent;
      mesh.removeFromParent();
      while (parent !== root && parent.children.length === 0) {
        const above = parent.parent;
        parent.removeFromParent();
        parent = above;
      }
    }
    root.add(merged);
  }
}

/** The pond: still water inside a ring of flat stones, and a bench on the bank. */
function pond(scene, parts, obstacles) {
  const { x, z, radius } = VILLAGE.pond;
  const level = pondLevel(VILLAGE.pond);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(radius + 0.8, 28).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#5f8f8a', emissive: '#1e3d3c', emissiveIntensity: 0.25 }),
  );
  water.position.set(x, level, z);
  water.receiveShadow = true;
  scene.add(water);
  const stones = 30;
  for (let k = 0; k < stones; k++) {
    const a = (k / stones) * Math.PI * 2;
    const sx = x + Math.cos(a) * (radius + 0.9);
    const sz = z + Math.sin(a) * (radius + 0.9);
    // Flat stones set into the ground, which the car rolls over.
    const top = Math.max(level + 0.08, terrainHeight(sx, sz) + 0.08);
    parts.box(1.9, 0.3, 0.9, k % 3 ? '#a7a497' : '#8f8c80', { x: sx, y: top - 0.15, z: sz, ry: -a + Math.PI / 2 });
  }
  // Facing the water.
  const bench = framer({ x: x + radius + 4, z, rotation: -Math.PI / 2 });
  addBench(parts, bench.at(0, 0, -0.25), { width: 1.8 });
  const [left, right] = [bench.local(-0.8, 0), bench.local(0.8, 0)];
  obstacles.push({ x, z, radius: radius + 0.4 }, { ax: left.x, az: left.z, bx: right.x, bz: right.z, radius: 0.3 });
}

export function buildVillage(scene, obstacles) {
  const parts = new PartsBuilder();
  for (const house of VILLAGE.houses) cottage(parts, obstacles, framer(house), 0, 0, house);
  const frame = framer(STATION);
  const station = new PartsBuilder();
  const [around, yard, small] = [0, 0, 0].map(() => new PartsBuilder());
  const [doorParts, roomParts, lampParts] = [0, 0, 0].map(() => new PartsBuilder());
  const { doorways, whole } = fireStation(station, obstacles, frame, {
    door: doorParts,
    room: roomParts,
    lamp: lampParts,
  });
  surroundings(around, yard, small, obstacles, frame);
  pond(scene, parts, obstacles);
  scene.add(parts.mesh());
  const [stationMesh, aroundMesh, smallMesh] = [station.mesh(), around.mesh(), small.mesh()];
  scene.add(stationMesh, aroundMesh, yard.mesh(), smallMesh);

  // The doors of the bay that is driven through, at the front and at the back.
  const doors = [STATION.front - DOOR_IN, STATION.back + DOOR_IN].map((z, k) => {
    const door = panelDoor(doorParts);
    const { x, y, z: wz, ry } = frame.at(STATION.bay, FLOOR, z);
    door.mesh.position.set(x, y, wz);
    door.mesh.rotation.y = ry + k * Math.PI;
    scene.add(door.mesh);
    return { ...door, doorway: doorways[k], open: false, opened: 0 };
  });
  // What is seen inside, only there while a door is up. The lamps light all of it, each thing in its own colour.
  const room = new THREE.Group();
  room.visible = false;
  scene.add(room);
  const lit = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: !roomParts.smooth,
    emissive: '#ffe2b4',
    emissiveIntensity: 0,
    name: 'fire station room',
  });
  lit.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;',
    );
  };
  const lamp = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffcf8a', emissiveIntensity: 0 });
  room.add(roomParts.mesh({ material: lit, castShadow: false }), lampParts.mesh({ material: lamp, castShadow: false }));

  const lenses = ({ across, y, z }) =>
    across.map(x => {
      const spot = frame.at(x, y, z);
      const [w, h, d] = BLUE_LAMP.size;
      return new THREE.BoxGeometry(w + 0.08, h + 0.08, d + 0.08).rotateY(spot.ry).translate(spot.x, spot.y, spot.z);
    });
  const firefighter = () => ({
    body: person({ jacket: FIREFIGHTER, trousers: FIREFIGHTER, hat: '#d8b13a', arms: 'left' }).mesh(),
    jacket: FIREFIGHTER,
  });
  // One comes out at the door on the right, clear of the way in, as the engine stops outside; another, by the
  // pole, comes over to it once it has stopped inside.
  const outside = createBaseAnswer(scene, {
    lenses: lenses(BLUE_LAMP),
    person: { ...firefighter(), from: frame.at(6.4, 0.16, 0.5), to: frame.at(2.6, 0.1, 7), inside: true },
  });
  const inside = createBaseAnswer(room, {
    lenses: lenses(INNER_LAMP),
    person: { ...firefighter(), from: frame.at(-5.7, 0.09, -11.4), to: frame.at(-5.7, 0.09, -5.8), inside: false },
  });

  // The station's own fire engine: in the yard, facing the road, or indoors in the first bay.
  const engine = parkedFireEngine();
  // It never drives, so its parts are drawn a material at a time. The blue lights flash, so they stay apart.
  mergeByMaterial(engine.root, engine.beacons);
  const spot = FIRE_STATION_BAY;
  const { heading } = spot;
  const reach = Math.max(...engine.along);
  const places = [
    { ...spot, y: terrainHeight(spot.x, spot.z) + 0.06 },
    { ...frame.local(INDOORS.across, INDOORS.out - reach), y: frame.at(0, FLOOR, 0).y },
  ];
  engine.root.rotation.y = heading;
  scene.add(engine.root);
  const [parked, housed] = places.map(({ x, z }) =>
    engine.along.map(along => ({
      x: x - Math.sin(heading) * along,
      z: z - Math.cos(heading) * along,
      radius: 1.3,
    })),
  );
  obstacles.push(...parked, ...housed);

  // Under its roof the camera and the weather keep out while a car can be in there (see world/roofs.js).
  const { y } = frame.at(0, 0, 0);
  const whileOpen = roof => ({
    ...roof,
    read(x, z, out) {
      roof.read(x, z, out);
      if (!room.visible) out.outside = Infinity;
      return out;
    },
  });
  const [middle, deep] = [(STATION.front + STATION.back) / 2, STATION.front - STATION.back];
  const { hall } = STATION;
  const over = (lz, halfZ, high) =>
    whileOpen(
      roofOverBox({
        ...frame.local((hall.left + hall.right) / 2, lz),
        halfX: (hall.right - hall.left) / 2 + 0.3,
        halfZ,
        rotation: frame.rotation,
        floor: y,
        height: () => y + high,
      }),
    );
  const roofs = [
    over(middle, deep / 2, HEADROOM),
    ...[STATION.front - 0.15, STATION.back + 0.15].map(lz => over(lz, 0.2, FLOOR + STATION.door.height)),
  ];

  let alarm = 0;
  let time = 0;
  let away = false;
  const [front, rear] = doors;
  /**
   * While the player drives an engine of their own, or their car is about the open station, the station's own
   * stands indoors, and is there to be seen while a door is up; otherwise it is out in the yard.
   */
  function place() {
    const indoors = away || room.visible || front.open;
    const { x, y: ground, z } = places[indoors ? 1 : 0];
    engine.root.position.set(x, ground, z);
    engine.root.visible = !indoors || room.visible;
    engine.waiting = !indoors;
    for (const obstacle of parked) obstacle.off = indoors;
    for (const obstacle of housed) obstacle.off = !indoors;
  }
  place();
  function moveDoor(door, dt) {
    door.opened = THREE.MathUtils.clamp(door.opened + (door.open ? dt : -dt) / DOOR.roll, 0, 1);
    // At an even pace, easing at each end.
    door.set((1 - Math.cos(door.opened * Math.PI)) / 2);
    door.doorway.off = door.opened > DOOR.clear;
  }
  return {
    /** The station, which the camera must not pass through, and the roof of its hall while it is open. */
    occluders: [stationMesh, aroundMesh],
    roofs,
    update(dt, player = null) {
      time += dt;
      smallMesh.visible = !player || Math.hypot(player.x - STATION.x, player.z - STATION.z) < DETAIL_RANGE;
      alarm = Math.max(0, alarm - dt);
      const flash = alarm > 0 && Math.sin(time * 17) > 0;
      engine.beacons[0].emissiveIntensity = alarm > 0 ? (flash ? 2.4 : 0.15) : 0;
      engine.beacons[1].emissiveIntensity = alarm > 0 ? (flash ? 0.15 : 2.4) : 0;
      for (const door of doors) moveDoor(door, dt);
      room.visible = doors.some(door => door.opened > 0);
      whole.open = room.visible;
      // The lamps come on as the first door goes up.
      const light = THREE.MathUtils.smoothstep(Math.max(front.opened, rear.opened), 0, 0.7);
      lamp.emissiveIntensity = 0.9 * light;
      lit.emissiveIntensity = 0.42 * light;
      place();
      outside.update(dt);
      inside.update(dt);
    },
    /** A honk by the fire station sets off the engine's lights for a while, while it is there. */
    hearHorn(x, z) {
      if (!engine.waiting || Math.hypot(x - spot.x, z - spot.z) > 40) return false;
      alarm = ALARM;
      return true;
    },
    /**
     * While the player drives the fire engine (`gone`), the station's own stands indoors, out of
     * the way. With the player's parked in the ring (`home`) outside, the front door goes up, and it stays up
     * for it to be driven in; on the way in the back door goes up too, for it to be driven out at. They come
     * down once the player's car, whichever it is by then, at `car` ({ x, z }), is well away; and never with it inside.
     */
    setResponder(gone, home, car = null) {
      away = gone;
      let [x, z] = [Infinity, Infinity];
      if (car) {
        const [dx, dz] = [car.x - STATION.x, car.z - STATION.z];
        x = dx * Math.cos(STATION.rotation) - dz * Math.sin(STATION.rotation);
        z = dx * Math.sin(STATION.rotation) + dz * Math.cos(STATION.rotation);
      }
      const within = x > hall.left && x < hall.right && z > STATION.back && z < STATION.front;
      const near = Math.hypot(x - STATION.bay, z - middle) < STAYS;
      front.open = home || within || (front.open && near);
      const comingIn =
        Math.abs(x - STATION.bay) < STATION.door.half && z > STATION.back && z < STATION.front + GOING_IN;
      rear.open = front.open && (rear.open || within || comingIn);
      place();
      outside.home = home && !within;
      inside.home = home && within;
    },
    /**
     * Whether the station's own fire engine waits in the yard, how far its front door and its back one are up, from 0
     * to 1, and the firefighters outside and inside (see baseanswer.js).
     */
    getState: () => ({
      engine: engine.waiting,
      door: front.opened,
      back: rear.opened,
      answer: outside.getState(),
      inside: inside.getState(),
    }),
  };
}
