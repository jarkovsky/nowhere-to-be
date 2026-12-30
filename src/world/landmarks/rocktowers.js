// The rock town's sandstone (see sandstone.js for the shapes and rockplan.js for where each stands):
// each district's pieces merged into one mesh, so the whole town is a few draw calls and the
// districts out of view are taken out of the scene.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { rockMaterial } from '../rocks.js';
import { ROCK_PIECES } from '../rockplan.js';
import { SUNK, sandstoneKitSlices } from '../sandstone.js';
import { terrainHeight } from '../terrain.js';

/** The districts the rock is built in, each as a landmark of its own. */
export const ROCK_DISTRICTS = [...new Set(ROCK_PIECES.map(piece => piece.district))];

/** How many of the shapes' coordinates are set in place between yields. */
const SLICE = 25000;

const KINDS = { tower: 'towers', buttress: 'buttresses', mushroom: 'mushrooms', balanced: 'balanced', arch: 'arches' };

/** The lowest ground under a piece's footprint, so that its foot is sunk into the slope all round. */
function groundUnder(piece) {
  const { solid } = piece;
  const [x0, z0, x1, z1] =
    solid.ax === undefined ? [solid.x, solid.z, solid.x, solid.z] : [solid.ax, solid.az, solid.bx, solid.bz];
  let low = Infinity;
  for (const t of piece.kind === 'buttress' ? [0, 0.5, 1] : [0]) {
    const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
    for (const k of piece.kind === 'buttress' ? [0, 1, 2, 3] : [0, 1, 2, 3, 4]) {
      const angle = (k * Math.PI) / 2;
      const r = k === 4 ? 0 : solid.radius * 0.75;
      low = Math.min(low, terrainHeight(x + Math.cos(angle) * r, z + Math.sin(angle) * r));
    }
  }
  return low;
}

/** How much further down than the shape's own foot a piece is set: a squashed one has less of its foot to bury. */
const sunkEnough = piece => Math.max(0, SUNK * (1 - piece.sy)) + 0.2;

/** Builds one district's sandstone into `group`, and its obstacles into `obstacles`. */
export const buildRockDistrict = district => (group, obstacles) =>
  runToEnd(rockDistrictSlices(district)(group, obstacles));

/** The same, yielding every few pieces so the game can build it a slice at a time (see core/slices.js). */
export function rockDistrictSlices(district) {
  return function* (group, obstacles) {
    const kit = yield* sandstoneKitSlices();
    const mine = ROCK_PIECES.filter(piece => piece.district === district);
    if (!mine.length) return {};
    const shapes = mine.map(piece => kit[KINDS[piece.kind]][piece.shape].geometry);
    const total = shapes.reduce((sum, shape) => sum + shape.attributes.position.count, 0);
    const positions = new Float32Array(total * 3);
    const normals = new Float32Array(total * 3);
    const colors = new Float32Array(total * 3);
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const normalMatrix = new THREE.Matrix3();
    const [up, at, size] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
    let offset = 0;
    let since = 0;
    for (const [k, piece] of mine.entries()) {
      const shape = shapes[k];
      matrix.compose(
        at.set(piece.x, groundUnder(piece) - sunkEnough(piece), piece.z),
        turn.setFromAxisAngle(up, piece.yaw),
        size.set(piece.sxz, piece.sy, piece.sxz),
      );
      const m = matrix.elements;
      normalMatrix.getNormalMatrix(matrix);
      const n = normalMatrix.elements;
      const [from, normal, color] = [
        shape.attributes.position.array,
        shape.attributes.normal.array,
        shape.attributes.color.array,
      ];
      for (let i = 0; i < from.length; i += 3) {
        const [x, y, z] = [from[i], from[i + 1], from[i + 2]];
        const at3 = offset + i;
        positions[at3] = m[0] * x + m[4] * y + m[8] * z + m[12];
        positions[at3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
        positions[at3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        const [a, b, c] = [normal[i], normal[i + 1], normal[i + 2]];
        const [nx, ny, nz] = [
          n[0] * a + n[3] * b + n[6] * c,
          n[1] * a + n[4] * b + n[7] * c,
          n[2] * a + n[5] * b + n[8] * c,
        ];
        const length = Math.hypot(nx, ny, nz) || 1;
        normals[at3] = nx / length;
        normals[at3 + 1] = ny / length;
        normals[at3 + 2] = nz / length;
        colors[at3] = color[i] * piece.tone;
        colors[at3 + 1] = color[i + 1] * piece.tone;
        colors[at3 + 2] = color[i + 2] * piece.tone;
      }
      yield 'rock';
      offset += from.length;
      obstacles.push({ ...piece.solid });
      since += from.length;
      if (since > SLICE) {
        yield 'rock';
        since = 0;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(geometry, rockMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = `rock-${district}`;
    group.add(mesh);
    return { mesh };
  };
}
