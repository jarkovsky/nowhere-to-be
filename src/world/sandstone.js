// Smooths the light and the colour over rock and weathered timber made of plain faces.
import * as THREE from 'three';

/**
 * What softenRock (see rocks.js) does, for the shapes here, quicker: each corner takes the normal and the
 * colour of the faces round it that meet at less than `crease` degrees, so the light and the colour run
 * smoothly over the rock while its ledges and ridges stay sharp. For non-indexed geometry with a colour
 * on each corner.
 */
export function softenShape(geometry, crease = 50) {
  const position = geometry.attributes.position.array;
  const color = geometry.attributes.color.array;
  const count = position.length / 3;
  const faces = new Float32Array(count * 3);
  const corner = new Int32Array(count * 3);
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [i * 3, (i + 1) * 3, (i + 2) * 3];
    const [ux, uy, uz] = [
      position[b] - position[a],
      position[b + 1] - position[a + 1],
      position[b + 2] - position[a + 2],
    ];
    const [vx, vy, vz] = [
      position[c] - position[a],
      position[c + 1] - position[a + 1],
      position[c + 2] - position[a + 2],
    ];
    // Weighted by the face's size: twice its area is the cross product's length.
    for (let k = a; k <= c; k += 3) {
      faces[k] = uy * vz - uz * vy;
      faces[k + 1] = uz * vx - ux * vz;
      faces[k + 2] = ux * vy - uy * vx;
    }
  }
  // How long each face's is, by its corners.
  const lengths = new Float64Array(count);
  for (let i = 0; i < count; i++) lengths[i] = Math.hypot(faces[i * 3], faces[i * 3 + 1], faces[i * 3 + 2]);
  const heads = new Map();
  const next = new Int32Array(count).fill(-1);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) corner[i * 3 + k] = Math.round(position[i * 3 + k] * 1000);
    const key =
      Math.imul(corner[i * 3], 73856093) ^
      Math.imul(corner[i * 3 + 1], 19349663) ^
      Math.imul(corner[i * 3 + 2], 83492791);
    next[i] = heads.get(key) ?? -1;
    heads.set(key, i);
  }
  const limit = Math.cos((crease * Math.PI) / 180);
  const smooth = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const key =
      Math.imul(corner[i * 3], 73856093) ^
      Math.imul(corner[i * 3 + 1], 19349663) ^
      Math.imul(corner[i * 3 + 2], 83492791);
    const own = lengths[i] || 1;
    const [ox, oy, oz] = [faces[i * 3] / own, faces[i * 3 + 1] / own, faces[i * 3 + 2] / own];
    let [nx, ny, nz, r, g, b, n] = [0, 0, 0, 0, 0, 0, 0];
    for (let j = heads.get(key); j !== -1; j = next[j]) {
      if (
        corner[j * 3] !== corner[i * 3] ||
        corner[j * 3 + 1] !== corner[i * 3 + 1] ||
        corner[j * 3 + 2] !== corner[i * 3 + 2]
      )
        continue;
      const length = lengths[j];
      if (length > 0 && (faces[j * 3] * ox + faces[j * 3 + 1] * oy + faces[j * 3 + 2] * oz) / length < limit) continue;
      nx += faces[j * 3];
      ny += faces[j * 3 + 1];
      nz += faces[j * 3 + 2];
      r += color[j * 3];
      g += color[j * 3 + 1];
      b += color[j * 3 + 2];
      n++;
    }
    const length = Math.hypot(nx, ny, nz);
    smooth[i * 3] = length > 0 ? nx / length : ox;
    smooth[i * 3 + 1] = length > 0 ? ny / length : oy;
    smooth[i * 3 + 2] = length > 0 ? nz / length : oz;
    colors[i * 3] = n ? r / n : color[i * 3];
    colors[i * 3 + 1] = n ? g / n : color[i * 3 + 1];
    colors[i * 3 + 2] = n ? b / n : color[i * 3 + 2];
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(smooth, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
