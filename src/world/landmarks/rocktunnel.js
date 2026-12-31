// The tunnel of rock: where the easy track runs through the cutting in the rib of rock (ROCKTOWN.spur),
// the cutting is roofed over for 22 m with leaning slabs and a capstone of the same sandstone as the
// towers, between walls of blocks, so that the track goes through the rock with daylight at both
// ends. Its walls are solid and its roof is out of reach; inside it is dim from the shadow of the
// roof but not dark. The camera keeps out of the roof (see the occluders).
import * as THREE from 'three';
import { createRandom, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { ROCKTOWN } from '../layout.js';
import { dryRockMaterial, rockMaterial, splitCovered } from '../rocks.js';
import { ROOFED, TUNNEL_AT } from '../rockplan.js';
import { StoneBuilder } from '../sandstone.js';
import { terrainHeight } from '../terrain.js';
import { roofAlong } from '../roofs.js';

const LOOP = ROCKTOWN.paths.loop;
/** Half the width inside between the walls, how high the walls stand before the roof leans in, and the ridge's height. */
const HALF = 4.4;
const WALL_HIGH = 4.2;
const RIDGE = 7.6;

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
  const random = createRandom(6203);
  const stones = new StoneBuilder();
  const mid = LOOP.at(TUNNEL_AT);
  const floor = terrainHeight(mid.x, mid.z);
  /**
   * A matrix for a block `along` metres along the track, `across` metres to its right and `y` above the
   * floor, turned about the track's own axis by `roll` and then about the vertical by `yaw`.
   */
  const frame = (along, across, y, roll = 0, yaw = 0) => {
    const p = LOOP.at(TUNNEL_AT + along);
    const right = { x: -p.dz, z: p.dx };
    const turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(p.dx, p.dz) + yaw, 0));
    turned.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
    return new THREE.Matrix4().compose(
      new THREE.Vector3(p.x + right.x * across, floor + y, p.z + right.z * across),
      turned,
      new THREE.Vector3(1, 1, 1),
    );
  };
  const step = 4.2;
  const count = Math.ceil((ROOFED * 2) / step);
  const length = (ROOFED * 2) / count;
  for (let k = 0; k < count; k++) {
    const along = -ROOFED + (k + 0.5) * length;
    for (const side of [-1, 1]) {
      // The wall: a long block standing on the floor, its face a little out of line.
      stones.block(
        [2.6, WALL_HIGH + 1.2, length + 0.5],
        k % 3,
        frame(along, side * (HALF + 1.3 + random() * 0.15), WALL_HIGH / 2 - 0.6),
        { tone: 0.9 + random() * 0.08 },
      );
      // The roof: a slab leaning in from the wall's top, its upper edge meeting the other's at the ridge.
      const run = HALF + 0.9;
      const rise = RIDGE - WALL_HIGH + 0.4;
      const lean = Math.atan2(rise, run);
      const slab = Math.hypot(run, rise) + 0.8;
      stones.block(
        [slab, 1.9, length + 0.4],
        (k + (side > 0 ? 1 : 0)) % 3,
        frame(along, side * (run / 2 + 0.25), WALL_HIGH + rise / 2 + 0.55, side * lean + (random() - 0.5) * 0.06),
        { tone: 0.88 + random() * 0.1, pale: 0.05 },
      );
      yield 'walls';
      // Rock heaped against the outside of the wall, up the slope of the cutting, to hide the strip between.
      stones.block([5.4, 7.5, length + 1.5], (k + 1) % 3, frame(along, side * (HALF + 4.4), 3.2), {
        tone: 0.92,
        lump: 0.18,
      });
    }
    yield 'walls';
  }
  // The capstone: blocks along the ridge, each a little higher or lower.
  const capCount = Math.ceil((ROOFED * 2) / 4.6);
  const capLength = (ROOFED * 2 + 1) / capCount;
  for (let k = 0; k < capCount; k++) {
    const along = -ROOFED - 0.5 + (k + 0.5) * capLength;
    stones.block(
      [3.2, 1.9, capLength + 0.3],
      k % 2,
      frame(along, 0, RIDGE + 0.55 + random() * 0.25, (random() - 0.5) * 0.05),
      {
        tone: 0.95,
        pale: 0.18,
      },
    );
  }
  yield 'capstone';
  const built = stones.geometry();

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
  const covered = (x, y, z) => roof.read(x, z, reading).outside < 0.5 && y < reading.height + 0.6;
  const meshes = splitCovered(built, covered).map((geometry, k) => {
    const mesh = new THREE.Mesh(geometry, k ? dryRockMaterial : rockMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = k ? 'rock-tunnel-inside' : 'rock-tunnel';
    group.add(mesh);
    return mesh;
  });
  return { occluders: meshes, roofs: [roof] };
}
