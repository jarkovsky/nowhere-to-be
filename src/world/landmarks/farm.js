// A small farm inside the trail loop: a farmhouse, a red barn, a silo, hay
// bales, a paddock for the cows and a field of wheat.
import * as THREE from 'three';
import { FARM } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke } from '../build.js';
import {
  Faces,
  WINDOWS,
  addBarnDoors,
  addChimney,
  addCornerBoards,
  addDoor,
  addFooting,
  addPorch,
  addRoundFooting,
  addWallLamp,
  addWaterButt,
  addWeathervane,
  addWindow,
  gabledHouse,
  shadeByHeight,
  wallsOf,
} from './house.js';
import { wheatField } from './fields.js';
import { createFences } from '../fences.js';
import { framer } from './frame.js';
import { building } from './homes.js';

const WHITE = '#eee7d3';
const GREEN = '#5b6f62';

/** Where the farmhouse, the barn and the silo stand in the farm's frame, and the size of the porch. */
const HOUSE = { x: -8, z: -6, width: 7, depth: 6 };
const PORCH = { width: 2.6, depth: 1.5 };
const BARN = { x: 8, z: -3, width: 9, depth: 12 };
const SILO = { x: 15.5, z: -10 };

/** The obstacle round the walls of a building that stands where `spot` has it, up to its ridge at `tall`. */
const wallsRound = ({ local, rotation }, { x, z, width, depth }, tall) => ({
  ...local(x, z),
  halfX: width / 2 + 0.1,
  halfZ: depth / 2 + 0.1,
  rotation,
  radius: 0,
  tall,
});

/** The farmhouse. Returns the obstacle of the water butt at its corner. */
function farmhouse(parts, walls, frame) {
  const { at, rotation } = frame;
  const model = building('farmhouse');
  if (model) {
    model.add(parts, at(HOUSE.x, 0, HOUSE.z));
    addFooting(parts, frame, { ...HOUSE, height: 0.05, out: 0.1 });
    walls.push(wallsRound(frame, HOUSE, 5.7));
    // The butt stands under the end of the downpipe.
    return addWaterButt(parts, wallsOf(frame, HOUSE).front(3.05, 0), { pipe: 0 });
  }
  // Farmhouse: cream walls under red tiles, green shutters and a porch over the door.
  walls.push(
    gabledHouse(parts, frame, {
      ...HOUSE,
      base: -0.1,
      eave: 3.3,
      ridge: 5.7,
      overhang: 0.45,
      ridgeAlong: 'x',
      walls: '#e8dcbc',
      roof: '#a5503c',
      trim: WHITE,
      footing: { height: 0.3 },
    }),
  );
  const on = wallsOf(frame, HOUSE);
  const pane = { width: 0.95, height: 1.15, shutters: GREEN };
  addDoor(parts, on.front(-1.6, 0.3), { color: GREEN, rise: 0.02, step: null, pane: true, lit: true });
  for (const lx of [0.5, 2.3]) addWindow(parts, on.front(lx, 1.75), { ...pane, lit: lx < 1 });
  for (const lx of [-1.9, 0.1, 2]) addWindow(parts, on.back(lx, 1.75), pane);
  for (const side of ['left', 'right']) {
    addWindow(parts, on[side](0, 1.75), pane);
    addWindow(parts, on[side](0, 4.15), { width: 0.7, height: 0.8, lit: side === 'left' });
  }
  addPorch(parts, on.front(-1.6, 0.3), {
    ...PORCH,
    rise: 0.3,
    height: 2.5,
    roof: '#a5503c',
  });
  addWallLamp(parts, on.front(-0.55, 2.3));
  addChimney(parts, at(HOUSE.x + 2, 4.9, HOUSE.z - 1.2), { size: 0.8, top: 1.6 });
  return addWaterButt(parts, on.front(3.05, 0), { pipe: 3.25 });
}

function barn(parts, walls, frame) {
  const { at, rotation } = frame;
  const model = building('barn');
  if (model) {
    model.add(parts, at(BARN.x, 0, BARN.z));
    addFooting(parts, frame, { ...BARN, height: 0.05, out: 0.16 });
    walls.push(wallsRound(frame, BARN, 8.3));
    // The weathervane turns on the top of the cupola.
    addWeathervane(parts, at(BARN.x, 10.45, BARN.z), { height: 1.1 });
    return;
  }
  // Barn: red boards, white trim and a steep roof, with a weathervane on the ridge.
  walls.push(
    gabledHouse(parts, frame, {
      ...BARN,
      eave: 4.6,
      ridge: 8.3,
      walls: '#b0503a',
      roof: '#6f6b63',
      trim: WHITE,
      footing: { height: 0.12, out: 0.1 },
    }),
  );
  addCornerBoards(parts, frame, { ...BARN, top: 4.6, color: WHITE });
  const sides = wallsOf(frame, BARN);
  for (const end of ['front', 'back']) {
    // The doors, each braced with a white board, under the hatch of the hayloft and the beam its hoist hangs from.
    addBarnDoors(parts, sides[end](0, 0.12), { width: 4, height: 3.5, color: '#9b4533', trim: WHITE });
    addWindow(parts, sides[end](0, 6), {
      width: 1.2,
      height: 1.1,
      style: { ...WINDOWS.shed, frame: WHITE, glass: '#5a4636' },
      lit: false,
    });
    const hoist = new Faces().box([-0.09, 7.35, -0.3], [0.09, 7.55, 0.95], '#5d4a39', { shade: () => 0.8 });
    parts.add(hoist.geometry(), null, sides[end](0, 0));
  }
  for (const side of ['left', 'right']) {
    for (const lz of [-3.6, 0, 3.6]) {
      addWindow(parts, sides[side](lz, 2.6), {
        width: 0.9,
        height: 0.7,
        style: { ...WINDOWS.shed, frame: WHITE },
        lit: lz === 0 && side === 'left',
      });
    }
  }
  addWeathervane(parts, at(BARN.x, 8.45, BARN.z + 5.2), { height: 1.3 });
}

function silo(parts, frame) {
  const { at } = frame;
  const model = building('silo');
  if (model) {
    model.add(parts, at(SILO.x, 0, SILO.z));
    addRoundFooting(parts, frame, { ...SILO, radius: 2.2, sides: 12, height: 0.05 });
    return;
  }
  // Silo, darker towards the ground.
  const tank = shadeByHeight(new THREE.CylinderGeometry(2, 2, 9, 12, 2), [
    [-4.5, 0.7],
    [0, 0.97],
    [4.5, 1],
  ]);
  parts.add(tank, '#cfc8b6', at(SILO.x, 4.5, SILO.z));
  const dome = shadeByHeight(new THREE.SphereGeometry(2.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [
    [0, 0.82],
    [2.05, 1.08],
  ]);
  parts.add(dome, '#86938d', at(SILO.x, 9, SILO.z));
  for (const ly of [2.5, 5, 7.5]) {
    parts.add(new THREE.CylinderGeometry(2.04, 2.04, 0.14, 12), '#a9a291', at(SILO.x, ly, SILO.z));
  }
}

export function buildFarm(scene, obstacles) {
  const parts = new PartsBuilder();
  const y = terrainHeight(FARM.x, FARM.z);
  const { at, local, ground, rotation } = framer(FARM, y);

  const frame = { at, local, rotation };
  const walls = [];
  const butt = farmhouse(parts, walls, frame);
  barn(parts, walls, frame);
  silo(parts, frame);

  // Round hay bales.
  const bales = [
    [16, 3, 0.2],
    [17.4, 5.6, 1.4],
    [14.6, 6.2, 0.6],
  ];
  for (const [lx, lz, turn] of bales) {
    parts.add(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 10), '#d9c071', {
      ...local(lx, lz),
      y: ground(lx, lz) + 0.72,
      rz: Math.PI / 2,
      ry: rotation + turn,
    });
  }

  // Paddock fence, with a gate on the house side, shut.
  const { x0, x1, z0, z1 } = FARM.paddock;
  const corners = [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  const points = [];
  for (let side = 0; side < 4; side++) {
    const [ax, az] = corners[side];
    const [bx, bz] = corners[(side + 1) % 4];
    const posts = Math.round(Math.hypot(bx - ax, bz - az) / 2.6);
    for (let i = 0; i < posts; i++) {
      const lx = ax + ((bx - ax) * i) / posts;
      const lz = az + ((bz - az) * i) / posts;
      points.push({ ...local(lx, lz), y: ground(lx, lz) });
    }
  }
  const fences = createFences();
  fences.add(points, { closed: true, gates: [2] });
  scene.add(fences.mesh());
  obstacles.push(...fences.obstacles);
  // A water trough for the cows, set into the ground where it stands (the paddock is off the level yard).
  const trough = { ...local(x0 + 3, z1 - 2), ry: rotation };
  const troughY = ground(x0 + 3, z1 - 2);
  parts.box(2.2, 0.9, 0.8, '#7d8a86', { ...trough, y: troughY + 0.1 });
  parts.box(2, 0.1, 0.6, '#8fbcbf', { ...trough, y: troughY + 0.52 });

  // A field of wheat beyond the barn.
  const wheat = wheatField(FARM.wheat, local);
  scene.add(wheat.mesh);

  scene.add(parts.mesh());
  // The walls, and the porch in front of the door, which a car would sink into.
  obstacles.push(...walls, butt, {
    ...local(HOUSE.x - 1.6, HOUSE.z + HOUSE.depth / 2 + PORCH.depth / 2),
    halfX: PORCH.width / 2 + 0.1,
    halfZ: PORCH.depth / 2 + 0.1,
    rotation,
    radius: 0,
  });
  for (const [spot, radius] of [
    [SILO, 2.3],
    ...bales.map(([x, z]) => [{ x, z }, 0.9]),
    [{ x: 16, z: 4.9 }, 1.3],
    [{ x: x0 + 3, z: z1 - 2 }, 1.2],
  ]) {
    obstacles.push({ ...local(spot.x, spot.z), radius });
  }

  // Wood smoke from the farmhouse chimney.
  const smoke = createSmoke(scene, at(HOUSE.x + 2, 6.7, HOUSE.z - 1.2), { rise: 8, size: 0.5 });
  return {
    /** True if the wheat stands at (x, z). */
    cropAt: (x, z) => wheat.stands(x, z),
    update(time) {
      smoke.update(time);
      wheat.show();
    },
  };
}
