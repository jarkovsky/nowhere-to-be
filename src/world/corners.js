// Corners of a shape that are alike in every way, kept once.
import * as THREE from 'three';

/**
 * A copy of `geometry` with each corner kept once, however many of its triangles meet in it: those whose every
 * number is the same to within `tolerance`. What three.js's own mergeVertices gives, a few times quicker: that
 * writes a line of text for every corner to compare them by, and hundreds of boulders and creatures are
 * built while the car is driving.
 */
export function gathered(geometry, tolerance = 1e-4) {
  const attributes = Object.entries(geometry.attributes);
  const from = geometry.index?.array;
  const count = from ? from.length : geometry.attributes.position.count;
  const size = attributes.reduce((sum, [, { itemSize }]) => sum + itemSize, 0);
  // Every number of every corner, in whole steps of the tolerance.
  const steps = new Int32Array(count * size);
  const scale = 10 ** Math.log10(1 / tolerance);
  let first = 0;
  for (const [, { array, itemSize }] of attributes) {
    for (let i = 0; i < count; i++) {
      const at = (from ? from[i] : i) * itemSize;
      for (let k = 0; k < itemSize; k++) steps[i * size + first + k] = array[at + k] * scale + tolerance * 0.5 * scale;
    }
    first += itemSize;
  }
  // Those kept, found again by a number made from all of theirs: the ones it is the same for are a chain,
  // and `heads` holds the last of each.
  const kept = new Int32Array(count);
  const next = new Int32Array(count);
  const room = 2 ** Math.ceil(Math.log2(count + 1));
  const heads = new Int32Array(room).fill(-1);
  const index = new Array(count);
  let corners = 0;
  for (let i = 0; i < count; i++) {
    let key = 0;
    for (let k = i * size; k < (i + 1) * size; k++) key = Math.imul(key ^ steps[k], 0x01000193) ^ (key >>> 15);
    key &= room - 1;
    let same = heads[key];
    for (; same !== -1; same = next[same]) {
      const other = kept[same] * size;
      let k = 0;
      while (k < size && steps[i * size + k] === steps[other + k]) k++;
      if (k === size) break;
    }
    if (same === -1) {
      same = corners++;
      kept[same] = i;
      next[same] = heads[key];
      heads[key] = same;
    }
    index[i] = same;
  }
  const result = new THREE.BufferGeometry();
  for (const [name, { array, itemSize, normalized }] of attributes) {
    const values = new array.constructor(corners * itemSize);
    for (let n = 0; n < corners; n++) {
      const at = (from ? from[kept[n]] : kept[n]) * itemSize;
      for (let k = 0; k < itemSize; k++) values[n * itemSize + k] = array[at + k];
    }
    result.setAttribute(name, new THREE.BufferAttribute(values, itemSize, normalized));
  }
  result.setIndex(index);
  Object.assign(result.userData, geometry.userData);
  return result;
}
