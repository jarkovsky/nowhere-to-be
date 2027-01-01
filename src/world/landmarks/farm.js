// A small farm inside the trail loop: a farmhouse, a red barn, a silo, hay
// bales, a paddock for the cows and a field of wheat.
import * as THREE from 'three';
import { FARM } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { addFooting, addRoundFooting, addWaterButt, addWeathervane, wallsOf } from './house.js';
import { wheatField } from './fields.js';
import { createFences } from '../fences.js';
import { framer } from './frame.js';
import { building } from './homes.js';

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
  const { at } = frame;
  building('farmhouse').add(parts, at(HOUSE.x, 0, HOUSE.z));
  addFooting(parts, frame, { ...HOUSE, height: 0.05, out: 0.1 });
  walls.push(wallsRound(frame, HOUSE, 5.7));
  // The butt stands under the end of the downpipe.
  return addWaterButt(parts, wallsOf(frame, HOUSE).front(3.05, 0), { pipe: 0 });
}

function barn(parts, walls, frame) {
  const { at } = frame;
  building('barn').add(parts, at(BARN.x, 0, BARN.z));
  addFooting(parts, frame, { ...BARN, height: 0.05, out: 0.16 });
  walls.push(wallsRound(frame, BARN, 8.3));
  // The weathervane turns on the top of the cupola.
  addWeathervane(parts, at(BARN.x, 10.45, BARN.z), { height: 1.1 });
}

function silo(parts, frame) {
  const { at } = frame;
  building('silo').add(parts, at(SILO.x, 0, SILO.z));
  addRoundFooting(parts, frame, { ...SILO, radius: 2.2, sides: 12, height: 0.05 });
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
