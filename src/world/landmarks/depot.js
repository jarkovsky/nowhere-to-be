// The depot by the trail: a long, low garage with four open doors, a concrete yard in
// front with painted bays, and a picture of a lorry over the doors. The friends who can
// come along wait in the bays (see vehicles/friends.js); the lorry's trailer stands back
// inside the doors. A lamp over each door comes on at dusk, and some of the workshop's windows.
import * as THREE from 'three';
import { DEPOT, FORECOURTS } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { glowOf } from '../windowlight.js';
import { canvasTexture } from './signs.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { Faces, WINDOWS, addFooting, addGableRoof, addWindow, atticGeometry, blockGeometry, wallsOf } from './house.js';

const WALL = '#efe3c4';
const BAND = '#3f78a8';
const ROOF = '#5d7f97';
const DOOR = '#d9a441';
const TRIM = '#f6f1e4';
const INSIDE = '#47443e';
const CONCRETE = '#b9b6ab';

const WIDTH = 23;
const DEPTH = 12;
const EAVE = 5.4;
const RIDGE = 7.6;
const DOOR_WIDTH = 4.3;
const DOOR_HEIGHT = 4.7;
/** How far the doors are swung open, past square to the wall. */
const OPEN = 1.75;
/** How wide each of a door's two leaves is. */
const LEAF = DOOR_WIDTH / 2;

/** Each leaf of each door: where its hinge is along the front, on which `side` of the opening, and how it is turned, out about its hinge and away from the middle. */
const leaves = () =>
  DEPOT.bays.flatMap(bay =>
    [-1, 1].map(side => ({ side, hinge: bay + side * LEAF, turn: side < 0 ? -OPEN : Math.PI + OPEN })),
  );

/** A lorry with a trailer, two little cars and the name, for the board over the doors. */
function paintBoard(ctx, w, h) {
  ctx.fillStyle = TRIM;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = BAND;
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  const car = (x, y, scale, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-60, -34, 120, 40, 10);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-34, -64, 66, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#2f3430';
    for (const wx of [-34, 34]) {
      ctx.beginPath();
      ctx.arc(wx, 8, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  car(140, 170, 0.95, '#d16b38');
  car(w - 140, 170, 0.95, '#72947d');
  ctx.fillStyle = '#2f3d55';
  ctx.font = '800 108px "Manrope", "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DEPOT', w / 2, h / 2 + 6);
}

export function buildDepot(scene, obstacles) {
  const parts = new PartsBuilder();
  const frame = framer(DEPOT);
  const { at, local, rotation } = frame;

  addFooting(parts, frame, { z: -DEPTH / 2, width: WIDTH, depth: DEPTH, height: 0.08, out: 0.2, color: '#a9a597' });
  const model = building('depot');
  if (model) {
    // One bay with its doors, its lamp and its piece of the roof, four times over; the gable at the right-hand end, and its mirror image at the left.
    for (const bay of DEPOT.bays) model.add(parts, at(bay, 0, 0), ['bay']);
    for (const mirrored of [false, true]) model.add(parts, at(0, 0, 0), ['end'], mirrored);
  } else depotInCode(parts, frame);
  // What stands in the way of a car: the doors, two to each opening, swung right open and standing out from the wall.
  for (const { hinge, turn } of leaves()) {
    const [a, b] = [local(hinge, 0.1), local(hinge + Math.cos(turn) * LEAF, 0.1 - Math.sin(turn) * LEAF)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.25 });
  }

  // The yard: concrete in front of the doors, with white lines between the bays, and the apron
  // beside the building where the flatbed lorry waits, with a line down each side of it.
  for (const court of FORECOURTS.filter(({ id }) => id.startsWith('depot'))) {
    parts.box(
      court.x1 - court.x0,
      0.12,
      court.z1 - court.z0,
      CONCRETE,
      at((court.x0 + court.x1) / 2, -0.03, (court.z0 + court.z1) / 2),
    );
  }
  for (let i = 0; i <= DEPOT.bays.length; i++) {
    const x =
      i === 0
        ? DEPOT.bays[0] - 2.75
        : i === DEPOT.bays.length
          ? DEPOT.bays.at(-1) + 2.75
          : (DEPOT.bays[i - 1] + DEPOT.bays[i]) / 2;
    parts.box(0.14, 0.02, 5.6, TRIM, at(x, 0.04, 3.1));
  }
  for (const side of [-1, 1]) parts.box(0.14, 0.02, 10.4, TRIM, at(DEPOT.apron.lx + side * 2.4, 0.04, 2.8));

  // A stack of tyres by one end, and an oil drum by the other, each on the ground where it stands.
  const floor = (lx, lz) => frame.ground(lx, lz) - frame.at(0, 0, 0).y;
  const tyres = floor(WIDTH / 2 + 1.1, -1);
  for (let k = 0; k < 4; k++) {
    parts.add(
      new THREE.CylinderGeometry(0.55, 0.55, 0.3, 12),
      '#303a35',
      at(WIDTH / 2 + 1.1, tyres + 0.15 + k * 0.31, -1),
    );
  }
  const drum = floor(-WIDTH / 2 - 0.9, -1.2);
  parts.add(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10), '#b5402f', at(-WIDTH / 2 - 0.9, drum + 0.55, -1.2));
  for (const lx of [WIDTH / 2 + 1.1, -WIDTH / 2 - 0.9]) obstacles.push({ ...local(lx, -1.1), radius: 0.7 });

  // The building itself, round its walls.
  obstacles.push({ ...local(0, -DEPTH / 2), halfX: WIDTH / 2 + 0.2, halfZ: DEPTH / 2 + 0.2, rotation, radius: 0 });

  // The board stands on the roof above the doors.
  for (const x of [-2.6, 2.6]) parts.box(0.14, 1.2, 0.14, '#5b4636', at(x, 6.2, -0.78));
  parts.box(6.6, 1.8, 0.1, BAND, at(0, 6.75, -0.76));
  scene.add(parts.mesh());
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.6),
    new THREE.MeshLambertMaterial({ map: canvasTexture(1024, 256, paintBoard) }),
  );
  const boardAt = at(0, 6.75, -0.7);
  board.position.set(boardAt.x, boardAt.y, boardAt.z);
  board.rotation.y = rotation;
  scene.add(board);

  // The camera pulls in rather than end up inside the building.
  const shell = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, RIDGE, DEPTH));
  const middle = at(0, RIDGE / 2, -DEPTH / 2);
  shell.position.set(middle.x, middle.y, middle.z);
  shell.rotation.y = rotation;
  shell.updateMatrixWorld();

  return { occluders: [shell] };
}

/** The depot as it is built where its model can't be had, without its yard and its board. */
function depotInCode(parts, frame) {
  const { at, rotation } = frame;
  // The walls, with an opening for each door along the front, darker towards the ground and under the eaves.
  parts.add(blockGeometry(WIDTH, 0.3, 0, EAVE), WALL, at(0, 0, -DEPTH + 0.15));
  for (const side of [-1, 1])
    parts.add(blockGeometry(0.3, DEPTH, 0, EAVE), WALL, at(side * (WIDTH / 2 - 0.15), 0, -DEPTH / 2));
  const edges = [-WIDTH / 2, ...DEPOT.bays.flatMap(x => [x - DOOR_WIDTH / 2, x + DOOR_WIDTH / 2]), WIDTH / 2];
  for (let i = 0; i < edges.length; i += 2) {
    const [x0, x1] = [edges[i], edges[i + 1]];
    parts.add(blockGeometry(x1 - x0, 0.3, 0, DOOR_HEIGHT, { eaves: false }), WALL, at((x0 + x1) / 2, 0, -0.15));
  }
  parts.add(blockGeometry(WIDTH, 0.3, DOOR_HEIGHT, EAVE, { ground: false, under: 0.4 }), WALL, at(0, 0, -0.15));
  parts.box(WIDTH + 0.04, 0.32, DEPTH + 0.04, BAND, at(0, EAVE - 0.2, -DEPTH / 2)); // a band under the eaves
  const turned = at(0, 0, -DEPTH / 2, { ry: rotation + Math.PI / 2 });
  parts.add(atticGeometry(DEPTH, WIDTH, EAVE, RIDGE), WALL, turned);
  addGableRoof(parts, turned, {
    width: DEPTH,
    depth: WIDTH,
    eave: EAVE,
    ridge: RIDGE,
    overhang: 0.6,
    roof: ROOF,
    trim: TRIM,
  });
  // Workshop windows along the back and in both ends, and a small one high in each gable.
  const on = wallsOf(frame, { z: -DEPTH / 2, width: WIDTH, depth: DEPTH });
  const workshop = { width: 1.5, height: 1.3, style: { ...WINDOWS.town, frame: TRIM, bars: [2, 1] } };
  for (const lx of [-8.25, -2.75, 2.75, 8.25]) addWindow(parts, on.back(lx, 2.9), workshop);
  for (const side of ['left', 'right']) {
    for (const lz of [-3, 3]) addWindow(parts, on[side](lz, 2.9), workshop);
    addWindow(parts, on[side](0, 6.05), { width: 0.8, height: 0.8, style: { ...WINDOWS.shed, frame: TRIM } });
  }

  // Inside, in shadow: a floor, a ceiling, and a wall between each bay and the next.
  parts.box(WIDTH - 0.6, 0.06, DEPTH - 0.6, INSIDE, at(0, 0.06, -DEPTH / 2));
  parts.box(WIDTH - 0.6, 0.1, DEPTH - 0.6, INSIDE, at(0, EAVE - 0.1, -DEPTH / 2));
  parts.box(WIDTH - 0.6, EAVE - 0.2, 0.06, INSIDE, at(0, EAVE / 2, -DEPTH + 0.34));
  for (const side of [-1, 1])
    parts.box(0.06, EAVE - 0.2, DEPTH - 0.6, INSIDE, at(side * (WIDTH / 2 - 0.34), EAVE / 2, -DEPTH / 2));
  for (let i = 1; i < DEPOT.bays.length; i++) {
    const x = (DEPOT.bays[i - 1] + DEPOT.bays[i]) / 2;
    parts.box(0.2, EAVE - 0.2, DEPTH - 1, INSIDE, at(x, EAVE / 2, -DEPTH / 2 - 0.3));
  }

  // The doors, two to each opening, swung right open and standing out from the wall.
  for (const { hinge, side, turn } of leaves()) {
    const [dx, dz] = [Math.cos(turn), -Math.sin(turn)];
    const mid = (along, ly, extra) => at(hinge + dx * along, ly, 0.1 + dz * along, { ry: rotation + turn, ...extra });
    parts.box(LEAF, DOOR_HEIGHT - 0.1, 0.12, DOOR, mid(LEAF / 2, DOOR_HEIGHT / 2));
    for (const y of [0.8, DOOR_HEIGHT - 0.8]) parts.box(LEAF - 0.1, 0.18, 0.16, TRIM, mid(LEAF / 2, y));
    const brace = Math.atan2(DOOR_HEIGHT - 1.6, LEAF - 0.2);
    parts.box(
      Math.hypot(DOOR_HEIGHT - 1.6, LEAF - 0.2),
      0.16,
      0.15,
      TRIM,
      mid(LEAF / 2, DOOR_HEIGHT / 2, { rz: -side * brace }),
    );
  }

  // A lamp over each door, lit at night.
  const lamp = new Faces();
  lamp.box([-0.39, 0.09, -0.02], [0.39, 0.16, 0.42], '#5b6a72');
  lamp.box([-0.35, -0.09, 0], [0.35, 0.09, 0.4], '#e9e2c6', { glow: glowOf(1, 0) });
  for (const x of DEPOT.bays) parts.add(lamp.geometry(), null, at(x, DOOR_HEIGHT + 0.12, 0));
}
