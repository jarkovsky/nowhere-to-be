// The walls of the river's gut, where the water out of the lagoon has cut itself down through a sheet of old lava: basalt in columns
// on either side, wet at the foot, with the footbridge from one brink to the other (see highlands-finds.js).
import * as THREE from 'three';
import { lerp, smoothstep, valueNoise } from '../../core/math.js';
import { vertexColorMaterial } from '../build.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { terrainHeight } from '../terrain.js';
import { layColumns, layFarColumns } from './highlands-columns.js';
import { Faces } from './highlands-faces.js';

const { river, gut, floorHalf } = HIGHLANDS_LIE;
/** Where along the river the walls begin and end. */
const [FROM, TO] = [gut.from - 3, gut.to + 3];
/** How far out from the middle a car is kept: on the turf, behind the last row of columns. */
const EDGE = 14.2;

/** What lies over the heads of the columns, from over the front ones back to where the ground is as high as they are: { off, down, on }. */
const BROW = [
  { off: 2.1, down: 0.7 },
  { off: 2.9, down: 0.12 },
  { off: 5.2, down: 0 },
  { off: 8, down: -0.02, on: 1 },
  { off: 11.5, down: 0.25, on: 1 },
];

/** Lays the turf and sand along one brink, in the ground's own colours. */
function layBrow(out, faces) {
  let before = null;
  for (let s = FROM - 4; s <= TO + 4; s += 3.4) {
    const p = river.at(s);
    const half = floorHalf(p.s);
    const bank = terrainHeight(...out(p, 17));
    const ends = smoothstep(Math.min(s - FROM, TO - s), 9, -3);
    const row = BROW.map(({ off, down, on }, k) => {
      const wander = k < 2 ? (valueNoise(s / 4.1, k + half, 7571) - 0.5) * 1.2 : 0;
      const [x, z] = out(p, half + off + wander);
      const ground = terrainHeight(x, z);
      const y = (on ? ground : Math.max(ground - 0.1, lerp(bank + 0.12, ground - 0.4, ends))) - down;
      const color = new THREE.Color();
      HIGHLANDS.color(x, z, y, 1, color);
      return { x, y, z, color: k ? color : color.multiplyScalar(0.7) };
    });
    if (before)
      for (let k = 0; k < row.length - 1; k++) {
        const [a, b, c, d] = [before[k], row[k], row[k + 1], before[k + 1]];
        faces.quad(a, b, c, d, [a.color, b.color, c.color, d.color], UP);
      }
    before = row;
  }
}
const UP = new THREE.Vector3(0, 1, 0);

export function* buildGut(group, obstacles) {
  const [fine, plain] = [new Faces(), new Faces()];
  const middle = river.at((FROM + TO) / 2);
  for (const side of [-1, 1]) {
    // Written so that the wall is on the left as it is followed: up the river on one side of it, and down on the other.
    const along = s => (side > 0 ? TO - s : FROM + s);
    const out = (p, off) => [p.x - p.dz * off * side, p.z + p.dx * off * side];
    const wall = {
      length: TO - FROM,
      at(s) {
        const p = river.at(along(s));
        const [x, z] = out(p, floorHalf(p.s) - 0.4);
        return { x, z, nx: p.dz * side, nz: -p.dx * side };
      },
      // As high as the ground behind, and stepping down to where the walls end.
      top(x, z) {
        const p = river.at(river.nearest(x, z).s);
        const ends = smoothstep(Math.min(p.s - FROM, TO - p.s), 9, 0);
        return terrainHeight(...out(p, 17)) + 0.15 - 2.2 * ends;
      },
      foot: () => terrainHeight(middle.x, middle.z) + 0.9,
      wet: () => 0.35,
      rows: 3,
      size: 1.22,
      seed: 21 + side,
    };
    layFarColumns(wall, yield* layColumns(wall, fine), plain);
    layBrow(out, fine);
    layBrow(out, plain);
    yield 'gut';
    let last = null;
    for (let s = FROM - 2; s <= TO + 2; s += 4) {
      const [x, z] = out(river.at(s), EDGE);
      if (last) obstacles.push({ ax: last.x, az: last.z, bx: x, bz: z, radius: 0.8 });
      last = { x, z };
    }
  }
  const mesh = new THREE.Mesh(fine.geometry(), vertexColorMaterial);
  const far = new THREE.Mesh(plain.geometry(), vertexColorMaterial);
  mesh.name = 'gut';
  mesh.castShadow = mesh.receiveShadow = far.receiveShadow = true;
  const lod = new THREE.LOD().addLevel(mesh, 0).addLevel(far, 170);
  // How far off it is is told from here, so it has to be as high up as the ground.
  const high = terrainHeight(middle.x, middle.z);
  for (const one of [mesh, far]) one.position.set(-middle.x, -high, -middle.z);
  lod.position.set(middle.x, high, middle.z);
  group.add(lod);
}
