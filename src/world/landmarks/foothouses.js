// The foothills' village as it is on the farmland below the mountains: seven town houses of two storeys with their
// eaves to the street, wall to wall in two rows that face each other, made in Blender (models/balconyhouse.py,
// dormerhouse.py and shophouse.py, see models/kit/town), each in plaster of its own colour, with a pavement before them
// and gardens behind (footyards.js); a baroque church with an onion dome in its
// churchyard (models/villagechurch.py; `plainChurch` below where that file can't be had), and the pub, a long
// thatched house of logs (models/thatchinn.py) with its tables under two chestnut trees. All of it is one mesh, in
// which the windows light up at night (see windowlight.js); the smoke from three chimneys is another.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS, FOOT_TOWN } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { litAtNight } from './house.js';
import { DARK_WOOD, STONE, TILE, TRIM, createSmokes, halfHipRoof, plantTrees } from './footkit.js';
import { rowYard } from './footyards.js';
import { villageHouse } from './villagehouses.js';

const { rows, church, pub } = FOOTHILLS.village;

/** What of each kind of house stops a car, with the steps at its door: [x, z, width, depth, how tall] in its frame. */
const SOLID = {
  balconyhouse: [[0, 0.2, 11.7, 9.2, 12.7]],
  dormerhouse: [[0, 0.2, 8.3, 9.2, 12]],
  shophouse: [[0, 0.5, 12.5, 9.9, 11.2]],
  // The long house out to the posts before it, and its wing.
  thatchinn: [
    [0, 0.35, 12.6, 8.2, 7.3],
    [-3.9, 5.1, 4.9, 3.6, 5.4],
  ],
};
/** Where the smoke leaves the chimney of each, in its own frame. */
const CHIMNEY = { balconyhouse: [1.9, 13.7, -0.6], shophouse: [-3, 12, -0.5], thatchinn: [1, 8.6, -0.35] };

/** The colours of each house, in the order they stand in along each row from the square, and which smoke. */
const COLOURS = [
  [
    { walls: '#eadfbe', roof: '#9b4a38' },
    { walls: '#a9bd93', roof: '#8f4534', mirrored: true },
    { walls: '#e2b892', roof: '#a24e3a' },
    { walls: '#b4c6cc', roof: '#94483a', smoke: true },
  ],
  [
    { walls: '#dfbf6f', roof: '#a9523c' },
    { walls: '#c6cfae', roof: '#94483a', mirrored: true },
    { walls: '#d9a78c', roof: '#a24e3a', mirrored: true, smoke: true },
  ],
];

/** Sets down the house of `kind` in `frame` with what of it is solid. Returns where its chimney smokes, if it was asked to. */
function stand(parts, obstacles, frame, kind, { mirrored = false, smoke = false, ...colours }) {
  if (!building(kind)) return null;
  villageHouse(parts, obstacles, frame, { kind, mirrored, solid: SOLID[kind], ...colours });
  if (!smoke) return null;
  const [x, y, z] = CHIMNEY[kind];
  return frame.at(mirrored ? -x : x, y, z);
}

// --- The church ------------------------------------------------------------------------------

/** The church from its model, with the gate of its churchyard, `gate` out in front. */
function churchBuilding(parts, frame, gate) {
  const model = building('villagechurch');
  if (!model) {
    plainChurch(parts, frame);
    return false;
  }
  const { at, rotation } = frame;
  model.add(parts, at(0, 0, 0), ['church']).add(parts, at(0, 0, gate), ['gate']);
  // The four sides of the tower's upper tier.
  const tower = { z: 5, half: 2.08 };
  for (const quarters of [0, 1, 2, 3]) {
    const turn = (quarters * Math.PI) / 2;
    model.add(
      parts,
      at(Math.sin(turn) * tower.half, 0, tower.z + Math.cos(turn) * tower.half, { ry: rotation + turn }),
      ['face'],
    );
  }
  // Tall windows down both sides of the nave and in the slanting ones at its end, with pilasters between.
  for (const side of [-1, 1]) {
    const wall = (name, y, z) =>
      model.add(parts, at(side * 3.3, y, z, { ry: rotation + (side * Math.PI) / 2 }), [name]);
    for (const z of [0.8, -2.2, -5.2]) wall('window', 1.75, z);
    for (const z of [-0.7, -3.7]) wall('lesene', 0, z);
    model.add(parts, at(side * 2.525, 1.75, -8.4, { ry: rotation + side * Math.atan2(2.6, -1.55) }), ['window']);
  }
  return true;
}

/** A tall window with a stepped round top, glowing at night, facing along `ry` from the point `p`. */
function archWindow(parts, p, ry, width, height) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const at = (side, up, out) => ({ x: p.x + cos * side + sin * out, y: p.y + up, z: p.z - sin * side + cos * out, ry });
  const pane = (w, h, up) =>
    parts.add(litAtNight(new THREE.BoxGeometry(w, h, 0.05), 0.8, 1), '#4a6272', at(0, up, 0.03));
  pane(width, height, 0);
  pane(width * 0.75, 0.2, height / 2 + 0.1);
  pane(width * 0.4, 0.2, height / 2 + 0.3);
  parts.box(width + 0.3, height + 0.2, 0.04, TRIM, at(0, 0.1, 0.0));
  parts.box(width * 0.75 + 0.3, 0.2, 0.04, TRIM, at(0, height / 2 + 0.2, 0.0));
  parts.box(width * 0.4 + 0.3, 0.25, 0.04, TRIM, at(0, height / 2 + 0.4, 0.0));
}

function plainChurch(parts, frame) {
  const { at, local, rotation } = frame;
  const WHITE = '#f1ede2';
  const [nave, tower] = [
    { width: 6.6, z0: -8.5, z1: 2.8, eave: 5, ridge: 8.6 },
    { half: 2.3, z: 5, top: 9.6 },
  ];
  const length = nave.z1 - nave.z0;
  const zMid = (nave.z0 + nave.z1) / 2;
  parts.box(nave.width + 0.4, 0.8, length + 0.4, STONE, at(0, 0, zMid));
  parts.box(nave.width, nave.eave, length, WHITE, at(0, nave.eave / 2, zMid));
  const { roof, ends } = halfHipRoof(nave.width, length, nave.eave, nave.ridge, 0.5, 1.6);
  parts.add(roof, TILE, at(0, 0, zMid, { ry: rotation }));
  parts.add(ends, WHITE, at(0, 0, zMid, { ry: rotation }));
  // The apse: a half round at the back under half a cone, each the half of a whole one that stands out of the back wall.
  parts.add(
    new THREE.CylinderGeometry(2.6, 2.6, nave.eave - 0.4, 10),
    WHITE,
    at(0, (nave.eave - 0.4) / 2, nave.z0, { ry: rotation }),
  );
  parts.add(new THREE.ConeGeometry(3.0, 2.2, 10), TILE, at(0, nave.eave + 0.7, nave.z0, { ry: rotation }));
  // Tall windows down both sides and over the door.
  for (const side of [-1, 1]) {
    for (const z of [-5.6, -2.6])
      archWindow(parts, at(side * (nave.width / 2), 2.9, z), rotation + (side * Math.PI) / 2, 0.9, 2.2);
  }
  // The tower at the front, a belfry with openings, a cornice and the dome.
  const front = tower.z + tower.half;
  parts.box(tower.half * 2 + 0.3, 0.8, tower.half * 2 + 0.3, STONE, at(0, 0, tower.z));
  parts.box(tower.half * 2, tower.top, tower.half * 2, WHITE, at(0, tower.top / 2, tower.z));
  parts.box(tower.half * 2 + 0.6, 0.35, tower.half * 2 + 0.6, TRIM, at(0, tower.top + 0.1, tower.z));
  parts.box(1.5, 2.8, 0.14, DARK_WOOD, at(0, 1.4, front + 0.05));
  parts.box(1.9, 0.22, 0.2, TRIM, at(0, 2.9, front + 0.06));
  archWindow(parts, at(0, 5.6, front), rotation, 0.9, 1.5);
  for (const side of [-1, 1])
    archWindow(parts, at(side * tower.half, 5.6, tower.z), rotation + (side * Math.PI) / 2, 0.9, 1.5);
  // The belfry above the cornice: slim, with a dark opening each way, then the onion.
  const belfry = tower.top + 0.28;
  parts.box(2.6, 1.6, 2.6, WHITE, at(0, belfry + 0.8, tower.z));
  for (const [lx, lz, ry] of [
    [0, 1.31, 0],
    [0, -1.31, Math.PI],
    [1.31, 0, Math.PI / 2],
    [-1.31, 0, -Math.PI / 2],
  ]) {
    parts.box(0.8, 1.0, 0.06, '#2a2a2e', at(lx, belfry + 0.8, tower.z + lz, { ry: rotation + ry }));
  }
  parts.box(3.0, 0.3, 3.0, TRIM, at(0, belfry + 1.75, tower.z));
  const dome = belfry + 1.9;
  parts.add(new THREE.SphereGeometry(1.7, 8, 6), '#3a3d45', {
    ...local(0, tower.z),
    y: at(0, dome + 1.2, 0).y,
    sy: 1.25,
  });
  parts.add(new THREE.ConeGeometry(0.5, 1.5, 8), '#3a3d45', { ...local(0, tower.z), y: at(0, dome + 3.5, 0).y });
  const cross = at(0, dome + 4.5, 0);
  parts.box(0.08, 1.1, 0.08, '#d8a93a', { ...local(0, tower.z), y: cross.y });
  parts.box(0.5, 0.08, 0.08, '#d8a93a', { ...local(0, tower.z), y: cross.y + 0.15, ry: rotation });
}

/** How far in front of the church's origin the gate of its yard stands. */
const YARD_GATE = 10;

/** The church and its yard's wall, low and of stone, with a gate in the front of it. Returns the box that is solid. */
function* churchyard(parts, frame) {
  const { at, local, rotation } = frame;
  const wall = { x: 8, back: -10.5, front: YARD_GATE };
  const gate = churchBuilding(parts, frame, wall.front) ? 1 : 0.7;
  const run = (x0, z0, x1, z1) => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    parts.box(
      0.5,
      1.1,
      length,
      STONE,
      at((x0 + x1) / 2, 0.5, (z0 + z1) / 2, { ry: rotation + Math.atan2(x1 - x0, z1 - z0) }),
    );
    // Its coping, of slabs that stand out on both sides.
    parts.box(
      0.66,
      0.12,
      length + 0.66,
      '#bdb9ac',
      at((x0 + x1) / 2, 1.1, (z0 + z1) / 2, { ry: rotation + Math.atan2(x1 - x0, z1 - z0) }),
    );
  };
  run(-wall.x, wall.back, wall.x, wall.back);
  run(-wall.x, wall.back, -wall.x, wall.front);
  run(wall.x, wall.back, wall.x, wall.front);
  run(-wall.x, wall.front, -gate - 0.3, wall.front);
  run(gate + 0.3, wall.front, wall.x, wall.front);
  if (gate < 1) {
    for (const side of [-0.7, 0.7]) parts.box(0.64, 1.8, 0.64, '#bdb9ac', at(side, 0.9, wall.front));
    parts.box(0.9, 1.3, 0.06, '#2f2f30', at(0, 0.7, wall.front));
  }
  return {
    ...local(0, (wall.back + wall.front) / 2),
    halfX: wall.x + 0.3,
    halfZ: (wall.front - wall.back) / 2 + 0.3,
    rotation,
    radius: 0,
  };
}

// --- The pub ---------------------------------------------------------------------------------

/** The long house's middle is this far behind the middle of the pub's ground, so that its wing and the tables have room before it. */
const INN_BACK = 4;
/** The two chestnut trees, one off each end of the pub's front, and how far before each its table stands. */
const CHESTNUTS = [
  { x: -8.7, z: 2.2, leaves: '#c0702c' },
  { x: 8.7, z: 1.2, leaves: '#b25a26' },
];
const TABLE_OUT = 1.05;

/** A bicycle leaning on a wall, its wheels along the wall: frame `at` the point (x, y, z) of the world, along `ry`. */
function bicycle(parts, base, ry) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const spot = (along, y) => ({ x: base.x + sin * along, y: base.y + y, z: base.z + cos * along });
  for (const along of [-0.55, 0.55])
    parts.add(new THREE.TorusGeometry(0.32, 0.03, 4, 10), '#3b3f3c', {
      ...spot(along, 0.34),
      ry: ry + Math.PI / 2,
    });
  const color = '#c4352a';
  parts.beam(spot(-0.55, 0.34), spot(-0.1, 0.62), 0.04, color);
  parts.beam(spot(-0.1, 0.62), spot(0.4, 0.62), 0.04, color);
  parts.beam(spot(0.4, 0.62), spot(0.55, 0.34), 0.04, color);
  parts.beam(spot(-0.55, 0.34), spot(-0.1, 0.34), 0.04, color);
  parts.box(0.1, 0.05, 0.4, '#3b3f3c', { ...spot(0.45, 0.78), ry });
}

/** The pub, with its solid parts added to `obstacles`. Gives back the two trees over its tables and where its chimney smokes. */
function pubBuilding(parts, frame, obstacles) {
  const { at, local, ground, rotation } = frame;
  const inn = framer({ ...local(0, -INN_BACK), rotation });
  const smoke = stand(parts, obstacles, inn, 'thatchinn', { smoke: true });
  // A bicycle against the front wall, between two of its posts.
  const spot = inn.at(4.5, 0, 3.85);
  bicycle(parts, spot, rotation + Math.PI / 2);
  // A table with its benches under each of two chestnut trees. A tree with its table is one solid ring.
  const table = building('picnictable');
  const trees = CHESTNUTS.map(({ x, z, leaves }) => {
    table?.add(parts, { ...at(x, 0, z + TABLE_OUT), y: ground(x, z + TABLE_OUT) }, ['table']);
    obstacles.push({ ...local(x, z + TABLE_OUT * 0.45), radius: 1.7 });
    return { ...local(x, z), y: ground(x, z), height: 6.6, leaves };
  });
  return { trees, smoke };
}

export const buildFootHouses = (group, obstacles) => runToEnd(footHousesSlices(group, obstacles));

/** Builds the village's houses as buildFootHouses does, yielding between them so they can be built a slice at a time (see core/slices.js). */
export function* footHousesSlices(group, obstacles) {
  const parts = new PartsBuilder();
  const smokes = [];
  const orchard = [];
  for (const [i, row] of rows.entries()) {
    for (const [k, site] of row.houses.entries()) {
      // A finger higher than the next, so that no two ridges or plinths lie in one plane.
      const frame = framer(site, terrainHeight(site.x, site.z) + (k % 2) * 0.02);
      smokes.push(stand(parts, obstacles, frame, site.kind, COLOURS[i][k]));
      yield 'houses';
    }
    orchard.push(...rowYard(parts, obstacles, row, COLOURS[i].at(-1).walls));
    yield 'yards';
  }
  const churchFrame = framer(church);
  obstacles.push(yield* churchyard(parts, churchFrame));
  yield 'church';
  const { trees, smoke: inn } = pubBuilding(parts, framer(pub), obstacles);
  smokes.push(inn);
  // And the old lime on the square, with the bench round it (see footsquare.js).
  const lime = framer(FOOT_TOWN.lime).at(0, 0, 0);
  yield 'church';
  yield* plantTrees(group, [...trees, ...orchard, { x: lime.x, y: lime.y, z: lime.z, height: 8.5, leaves: '#d2ae3a' }]);
  yield 'pub';
  group.add(yield* parts.meshSlices());
  const smoke = createSmokes(group, smokes.filter(Boolean));
  return {
    update(time) {
      smoke.update(time);
    },
  };
}
