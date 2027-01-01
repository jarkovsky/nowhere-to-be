// What stands on the summit's level top (SUMMIT_TOP in alpine.js): a little round chapel of stone
// (models/summitchapel.py), its pointed roof half under snow and its windows lit at dusk; a weather
// station (models/weatherhut.py), an observers' cabin hung with pale tiles with a mast on its roof
// whose cups spin in the wind and whose vane swings round, a lamp on top of it lit at night, and a
// white screen for the thermometers on legs beside it; and between them, looking out over the
// plateau, a cairn of stones with a bench beside it (models/trailbench.py).
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, bevelledBox, smoothColorMaterial } from '../build.js';
import { building } from './homes.js';
import { createRig, pose } from './rig.js';
import { SUMMIT_TOP } from '../alpine.js';

const STONE = '#9a948a';
const STONE_DARK = '#7e786f';
const SNOW = '#eef4fb';

const soft = (parts, width, height, depth, color, transform, cut = 0.12) =>
  parts.add(bevelledBox(width, height, depth, Math.min(cut, Math.min(width, height, depth) / 3)), color, transform);

/** What the wind moves on the weather station's mast, its `cups` or its `vane`, round the joint it turns on. */
function windPart(name) {
  const parts = new PartsBuilder();
  building('weatherhut')?.addAlone(parts, name);
  return parts.geometry();
}

/** The cairn of stones, and the bench beside it looking out over the plateau. */
function cairn(parts, { x, z, radius }, y) {
  const stones = [
    [0, 0.3, 0, 0.95, 0.6],
    [0.1, 0.85, -0.05, 0.75, 0.5],
    [-0.05, 1.3, 0.05, 0.55, 0.45],
    [0.05, 1.68, 0, 0.38, 0.4],
    [0.6, 0.25, 0.35, 0.4, 0.5],
    [-0.55, 0.22, -0.4, 0.35, 0.5],
  ];
  for (const [i, [ox, oy, oz, size, squash]] of stones.entries()) {
    parts.add(new THREE.IcosahedronGeometry(size, 0), i % 2 ? STONE : STONE_DARK, {
      x: x + ox,
      y: y + oy,
      z: z + oz,
      sy: squash,
      ry: i * 1.3,
    });
  }
  soft(parts, 0.5, 0.18, 0.45, SNOW, { x: x + 0.05, y: y + 1.95, z }, 0.08);
  parts.box(0.08, 0.9, 0.08, '#5a4030', { x: x + 0.05, y: y + 2.3, z });
  // The bench, south of the cairn, facing out.
  const bz = z + radius + 0.75;
  building('trailbench')?.add(parts, { x, y, z: bz }, ['bench']);
  return bz;
}

/** The summit's chapel, weather station, cairn and bench. */
export const buildSummitTop = (group, obstacles) => runToEnd(summitTopSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* summitTopSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const { chapel: c, station: s, cairn: k, open } = SUMMIT_TOP;
  const ground = p => terrainHeight(p.x, p.z);
  // The chapel's door looks across the top to where the cars turn.
  building('summitchapel')?.add(parts, { x: c.x, y: ground(c), z: c.z, ry: Math.atan2(open.x - c.x, open.z - c.z) });
  yield 'summittop';
  // The station's door and windows look north, where the car comes.
  const facing = s.rotation + Math.PI;
  const hut = building('weatherhut');
  hut?.add(parts, { x: s.x, y: ground(s), z: s.z, ry: facing }, ['hut']);
  const bench = cairn(parts, k, ground(k));
  const mesh = parts.mesh();
  mesh.name = 'summit-top';
  group.add(mesh);

  const wind = createRig([windPart('cups'), windPart('vane')], { material: smoothColorMaterial, castShadow: false });
  wind.mesh.name = 'summit-anemometer';
  group.add(wind.mesh);
  let spin = 0;
  let time = 0;
  const [sin, cos] = [Math.sin(facing), Math.cos(facing)];
  const joint = name => {
    const { x, y, z } = hut?.hinge(name) ?? new THREE.Vector3();
    return { x: s.x + x * cos + z * sin, y: ground(s) + y, z: s.z - x * sin + z * cos };
  };
  const [cups, vane] = [joint('cups'), joint('vane')];
  const turn = (dt = 0) => {
    time += dt;
    spin += dt * (5 + Math.sin(time * 0.3) * 1.5);
    wind.set(0, pose({ ...cups, ry: spin }));
    // The vane, at the other end of the arm, swings slowly about the wind's way.
    wind.set(1, pose({ ...vane, ry: 2.2 + Math.sin(time * 0.17) * 0.4 }));
    wind.flush();
  };
  turn();
  wind.settle();

  obstacles.push(
    { x: c.x, z: c.z, radius: c.radius + 0.8 },
    { x: s.x, z: s.z, halfX: s.halfX, halfZ: s.halfZ, rotation: s.rotation, radius: 0 },
    { x: k.x, z: k.z, radius: k.radius },
    { ax: k.x - 0.95, az: bench, bx: k.x + 0.95, bz: bench, radius: 0.3 },
  );

  return {
    update(dt) {
      turn(dt);
    },
  };
}
