// A mesh made of pieces that are set down afresh whenever they move: a train's cars and wheels, a
// crossing's barriers. Each piece is a geometry of its own (from PartsBuilder.geometry()); the pieces
// are merged into one vertex-coloured mesh, so all of them are drawn in a single call, and a piece
// that moves has its corners worked out again from where it was first built.
import * as THREE from 'three';
import { vertexColorMaterial } from './build.js';

/** Writes the corners `from` to `to` of `base` into `out`, moved by the matrix whose elements are `m` (never one with a perspective). */
export function moveVertices(base, out, from, to, m) {
  const xx = m[0];
  const xy = m[1];
  const xz = m[2];
  const yx = m[4];
  const yy = m[5];
  const yz = m[6];
  const zx = m[8];
  const zy = m[9];
  const zz = m[10];
  const x0 = m[12];
  const y0 = m[13];
  const z0 = m[14];
  for (let k = from * 3; k < to * 3; k += 3) {
    const x = base[k];
    const y = base[k + 1];
    const z = base[k + 2];
    out[k] = xx * x + yx * y + zx * z + x0;
    out[k + 1] = xy * x + yy * y + zy * z + y0;
    out[k + 2] = xz * x + yz * y + zz * z + z0;
  }
}

/**
 * `pieces` is a list of geometries with `position` and `color` attributes, not indexed. Returns the
 * mesh and, for each piece by its place in the list, `place(i, matrix)` to move it, `tint(i, [r, g, b])`
 * to scale its colours (more than 1 makes a lamp glow), and `flush()`, to be called once the pieces
 * have been moved for the frame.
 */
export function createPosedMesh(pieces, { material = vertexColorMaterial } = {}) {
  const total = pieces.reduce((sum, piece) => sum + piece.attributes.position.count, 0);
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const base = new Float32Array(total * 3);
  const first = [];
  let at = 0;
  for (const piece of pieces) {
    first.push(at);
    base.set(piece.attributes.position.array, at * 3);
    colors.set(piece.attributes.color.array, at * 3);
    at += piece.attributes.position.count;
  }
  first.push(at);
  positions.set(base);
  const original = colors.slice();
  const matrices = pieces.map(() => new Float64Array(new THREE.Matrix4().elements));
  const dirty = new Set(pieces.map((_, i) => i));
  const recoloured = new Set();
  const tints = pieces.map(() => null);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3);
  const color = new THREE.BufferAttribute(colors, 3);
  position.setUsage(THREE.DynamicDrawUsage);
  color.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', color);
  const mesh = new THREE.Mesh(geometry, material);
  // Wherever the pieces go, it is drawn: its sphere is set by whoever owns it, or it is never culled.
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return {
    mesh,
    count: pieces.length,
    place(i, matrix) {
      const { elements } = matrix;
      const held = matrices[i];
      // One set down again just where it was needs nothing written.
      let moved = false;
      for (let k = 0; k < 16; k++) if (held[k] !== elements[k]) moved = true;
      if (!moved) return;
      held.set(elements);
      dirty.add(i);
    },
    tint(i, rgb) {
      const same = (tints[i] === null && rgb === null) || (tints[i] && rgb && tints[i].every((v, k) => v === rgb[k]));
      if (same) return;
      tints[i] = rgb;
      recoloured.add(i);
    },
    flush() {
      for (const i of recoloured) {
        const [a, b] = [first[i] * 3, first[i + 1] * 3];
        const [r, g, bl] = tints[i] ?? [1, 1, 1];
        for (let k = a; k < b; k += 3) {
          colors[k] = original[k] * r;
          colors[k + 1] = original[k + 1] * g;
          colors[k + 2] = original[k + 2] * bl;
        }
      }
      if (recoloured.size) color.needsUpdate = true;
      recoloured.clear();
      for (const i of dirty) {
        moveVertices(base, positions, first[i], first[i + 1], matrices[i]);
      }
      if (dirty.size) position.needsUpdate = true;
      dirty.clear();
    },
  };
}
