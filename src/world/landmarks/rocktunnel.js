// The tunnel of rock: where the easy track runs through the cutting in the rib of rock (ROCKTOWN.spur),
// the cutting is roofed over for 22 m by two walls of the same sandstone as the towers that lean to each
// other, with blocks fallen across the top (models/rockpassage.py), so that the track goes through the rock
// with daylight at both ends. Its walls are solid and its roof is out of reach; inside it is dim from the shadow of the
// roof but not dark. The camera keeps out of the roof (see the occluders).
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { ROCKTOWN } from '../layout.js';
import { model } from '../models.js';
import { splitCovered } from '../rocks.js';
import { ROOFED, TUNNEL_AT } from '../rockplan.js';
import { shareCorners } from '../scatter.js';
import { terrainHeight } from '../terrain.js';
import { roofAlong } from '../roofs.js';
import { drySandstoneMaterial, sandstoneMaterial, stoneMesh } from './rockstone.js';

const LOOP = ROCKTOWN.paths.loop;
/** Half the width inside between the walls, how high the walls stand before the roof leans in, and the ridge's height. */
const HALF = 4.4;
const WALL_HIGH = 4.2;
const RIDGE = 7.6;
/** From how far off it is drawn as its simple shape, in metres. */
const FAR = 130;

/** True inside the roofed stretch, for the horn's echo. */
export function insideRockTunnel(x, z) {
  if (!LOOP.isNear(x, z, HALF)) return false;
  const near = LOOP.nearest(x, z);
  return Math.abs(near.s - TUNNEL_AT) < ROOFED && near.distance < HALF;
}

const indoors = { cover: 0, color: new THREE.Color(0xd8c39c) };

/**
 * The light on whatever is driving under the roof at (x, z), as the mountain tunnel gives its own
 * (see tunnelLight in vallavik.js): `cover` is how far out of the daylight and the rain it is, and
 * `color` the colour of the daylight thrown back by the sandstone. It is short and open at both
 * ends, so it is never quite out of the daylight.
 */
export function rockTunnelLight(x, z) {
  const depth = LOOP.isNear(x, z, HALF) ? ROOFED - Math.abs(LOOP.nearest(x, z).s - TUNNEL_AT) : 0;
  indoors.cover = 0.9 * smoothstep(depth, 0, 4);
  return indoors;
}

/** Builds it all at once (see rockTunnelSlices). */
export const buildRockTunnel = (group, obstacles) => runToEnd(rockTunnelSlices(group, obstacles));

/** Builds the tunnel through the rock, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* rockTunnelSlices(group, obstacles) {
  const mid = LOOP.at(TUNNEL_AT);
  const floor = terrainHeight(mid.x, mid.z);
  const middle = new THREE.Vector3(mid.x, floor, mid.z);
  const turned = new THREE.Matrix4().makeRotationY(Math.atan2(mid.dx, mid.dz));
  const drawn = [];
  for (const node of ['passage', 'far.passage']) {
    const geometry = yield* shareCorners(model('rockpassage').node(node).geometry);
    const mesh = stoneMesh([{ geometry, place: turned, tint: new THREE.Color(0.94, 0.92, 0.88) }], middle);
    mesh.geometry.applyMatrix4(new THREE.Matrix4().setPosition(middle));
    drawn.push(mesh.geometry);
    yield 'rock';
  }

  // The walls are solid along their length, and reach a little beyond the roof, where a tower stands either side
  // of each mouth (see rockplan.js).
  const edge = HALF + 1.3;
  for (const side of [-1, 1]) {
    const [a, b] = [-ROOFED - 1.5, ROOFED + 1.5].map(along => {
      const p = LOOP.at(TUNNEL_AT + along);
      return { x: p.x - p.dz * side * edge, z: p.z + p.dx * side * edge };
    });
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.4 });
    // The stonework is solid from the wall back to the face of the cutting, so nothing is behind a wall.
    const [c, d] = [-ROOFED - 1.5, ROOFED + 1.5].map(along => {
      const p = LOOP.at(TUNNEL_AT + along);
      return { x: p.x - p.dz * side * (edge + 3.2), z: p.z + p.dx * side * (edge + 3.2) };
    });
    obstacles.push({ ax: c.x, az: c.z, bx: d.x, bz: d.z, radius: 1.9 });
  }
  // The roof the camera keeps under: the undersides of the leaning slabs, which rise from the walls
  // to meet under the capstone, a little lower for the slabs' tilt and the lumps in the stone.
  const run = HALF + 0.9;
  const rise = RIDGE - WALL_HIGH + 0.4;
  const lean = Math.atan2(rise, run);
  const slab = (across, middle = run / 2 + 0.25) =>
    WALL_HIGH + rise / 2 + 0.55 + (middle - across) * Math.tan(lean) - 0.95 / Math.cos(lean);
  const roof = roofAlong(LOOP, {
    from: TUNNEL_AT - ROOFED - 0.5,
    to: TUNNEL_AT + ROOFED + 0.5,
    half: HALF + 0.3,
    floor: () => floor,
    height: across => Math.min(RIDGE - 0.4, slab(Math.abs(across))) - 0.15,
  });
  // The rock that gets wet in the rain, and the walls and the undersides of the slabs inside, which stay dry.
  const reading = { height: 0, floor: 0, outside: 0 };
  const covered = (x, y, z) => roof.read(x, z, reading).outside < 0.5 && y < reading.height + 1.1;
  const shown = new THREE.LOD();
  shown.position.copy(middle);
  const about = new THREE.Matrix4().setPosition(middle.clone().negate());
  const meshes = drawn.map((geometry, level) => {
    const both = new THREE.Group();
    const parts = splitCovered(geometry, covered).map((part, k) => {
      const mesh = new THREE.Mesh(part.applyMatrix4(about), k ? drySandstoneMaterial : sandstoneMaterial);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = k ? 'rock-tunnel-inside' : 'rock-tunnel';
      both.add(mesh);
      return mesh;
    });
    shown.addLevel(both, level ? FAR : 0);
    return parts;
  });
  group.add(shown);
  return { occluders: meshes[0], roofs: [roof] };
}
