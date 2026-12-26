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
  addPorch,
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

const WHITE = '#eee7d3';
const GREEN = '#5b6f62';

export function buildFarm(scene, obstacles) {
  const parts = new PartsBuilder();
  const y = terrainHeight(FARM.x, FARM.z);
  const { at, local, ground, rotation } = framer(FARM, y);

  // Farmhouse: cream walls under red tiles, green shutters and a porch over the door.
  const house = { x: -8, z: -6, width: 7, depth: 6 };
  const frame = { at, local, rotation };
  const walls = [];
  walls.push(
    gabledHouse(parts, frame, {
      ...house,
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
  const on = wallsOf(frame, house);
  const pane = { width: 0.95, height: 1.15, shutters: GREEN };
  addDoor(parts, on.front(-1.6, 0.3), { color: GREEN, rise: 0.02, step: null, pane: true, lit: true });
  for (const lx of [0.5, 2.3]) addWindow(parts, on.front(lx, 1.75), { ...pane, lit: lx < 1 });
  for (const lx of [-1.9, 0.1, 2]) addWindow(parts, on.back(lx, 1.75), pane);
  for (const side of ['left', 'right']) {
    addWindow(parts, on[side](0, 1.75), pane);
    addWindow(parts, on[side](0, 4.15), { width: 0.7, height: 0.8, lit: side === 'left' });
  }
  const porch = addPorch(parts, on.front(-1.6, 0.3), {
    width: 2.6,
    depth: 1.5,
    rise: 0.3,
    height: 2.5,
    roof: '#a5503c',
  });
  addWallLamp(parts, on.front(-0.55, 2.3));
  addChimney(parts, at(house.x + 2, 4.9, house.z - 1.2), { size: 0.8, top: 1.6 });
  const butt = addWaterButt(parts, on.front(3.05, 0), { pipe: 3.25 });

  // Barn: red boards, white trim and a steep roof, with a weathervane on the ridge.
  const barn = { x: 8, z: -3, width: 9, depth: 12 };
  walls.push(
    gabledHouse(parts, frame, {
      ...barn,
      eave: 4.6,
      ridge: 8.3,
      walls: '#b0503a',
      roof: '#6f6b63',
      trim: WHITE,
      footing: { height: 0.12, out: 0.1 },
    }),
  );
  addCornerBoards(parts, frame, { ...barn, top: 4.6, color: WHITE });
  const sides = wallsOf(frame, barn);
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
  addWeathervane(parts, at(barn.x, 8.45, barn.z + 5.2), { height: 1.3 });

  // Silo, darker towards the ground.
  const silo = { x: 15.5, z: -10 };
  const tank = shadeByHeight(new THREE.CylinderGeometry(2, 2, 9, 12, 2), [
    [-4.5, 0.7],
    [0, 0.97],
    [4.5, 1],
  ]);
  parts.add(tank, '#cfc8b6', at(silo.x, 4.5, silo.z));
  const dome = shadeByHeight(new THREE.SphereGeometry(2.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [
    [0, 0.82],
    [2.05, 1.08],
  ]);
  parts.add(dome, '#86938d', at(silo.x, 9, silo.z));
  for (const ly of [2.5, 5, 7.5]) {
    parts.add(new THREE.CylinderGeometry(2.04, 2.04, 0.14, 12), '#a9a291', at(silo.x, ly, silo.z));
  }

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
    ...local(house.x - 1.6, house.z + house.depth / 2 + porch.out),
    halfX: porch.halfX,
    halfZ: porch.halfZ,
    rotation,
    radius: 0,
  });
  for (const [spot, radius] of [
    [silo, 2.2],
    ...bales.map(([x, z]) => [{ x, z }, 0.9]),
    [{ x: 16, z: 4.9 }, 1.3],
    [{ x: x0 + 3, z: z1 - 2 }, 1.2],
  ]) {
    obstacles.push({ ...local(spot.x, spot.z), radius });
  }

  // Wood smoke from the farmhouse chimney.
  const smoke = createSmoke(scene, at(house.x + 2, 6.6, house.z - 1.2), { rise: 8, size: 0.5 });
  return {
    /** True if the wheat stands at (x, z). */
    cropAt: (x, z) => wheat.stands(x, z),
    update(time) {
      smoke.update(time);
      wheat.show();
    },
  };
}
