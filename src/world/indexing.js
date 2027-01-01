// Corners that are kept once. What a builder merges has three corners of its own to every triangle, and where the
// triangles of one face or of a smooth shape meet, those say the same thing over again: where they lie, which way they
// face, their colour. Half of the world's corners do. Kept once and told by number, the picture is the same to the last
// dot, for a good third less on the graphics card, and with fewer corners for it to work out in every frame.
//
// The triangles stay in the order they were in, as everything that knows a shape by parts of it counts on: the runs of
// near and far shapes (see farshapes.js) and the blocks that cast shadows (see casting.js) count corners of triangles.
import * as THREE from 'three';

/** How many corners are gone through in one slice (see core/slices.js), about half a millisecond's worth on a tablet. */
const AT_A_TIME = 6000;
/**
 * How many corners are remembered at a time, a power of two. Corners that are the same lie close to one another in the
 * order of the triangles, in one thing that was built, so a newer one may take the place of an older one: few are missed,
 * and what is looked up stays near the processor.
 */
const REMEMBERED = 16384;
/** A shape is left as it is for less than this, in bytes: a list more isn't worth having for it. */
const WORTH = 2048;
/** With more corners than this a number takes four bytes and not two. The last two-byte number means no corner at all. */
const SHORT = 65535;

/** The numbers of `list`, an attribute or what some attributes have theirs in, as whole ones of four bytes, and how many of those each corner has; or null if it has no round number of them. */
function wordsOf(list) {
  const { array, itemSize, stride = itemSize } = list;
  const each = (stride * array.BYTES_PER_ELEMENT) / 4;
  if (!Number.isInteger(each) || array.byteOffset % 4) return null;
  return { words: new Uint32Array(array.buffer, array.byteOffset, list.count * each), each };
}

/** The corners `from` to `to` of `words`, `each` to a corner, into `few`: those that `first` lists. */
function pick(words, each, first, few, from, to) {
  for (let i = from, at = from * each; i < to; i++) {
    for (let k = first[i] * each, end = k + each; k < end; k++) few[at++] = words[k];
  }
}

/** The numbers of `list`, an attribute or what some attributes have theirs in, for those corners alone that `first` lists, `made` of them, in slices. */
function* picking(list, { words, each }, first, made) {
  const few = new Uint32Array(made * each);
  for (let from = 0; from < made; from += AT_A_TIME * 4) {
    yield 'indexing';
    pick(words, each, first, few, from, Math.min(made, from + AT_A_TIME * 4));
  }
  const array = new list.array.constructor(few.buffer);
  if (list.isInterleavedBuffer) return new THREE.InterleavedBuffer(array, list.stride);
  const { itemSize, normalized, gpuType } = list;
  return Object.assign(new list.constructor(array, itemSize, normalized), { gpuType });
}

/** Mixes the `words` of the corners `from` to `to`, `each` to a corner, into their `hashes`. */
function mix(words, each, hashes, from, to) {
  for (let i = from, k = from * each; i < to; i++) {
    let hash = hashes[i - from];
    for (const end = k + each; k < end; k++) hash = Math.imul(hash ^ words[k], 0x9e3779b1) ^ (hash >>> 15);
    hashes[i - from] = hash;
  }
}

/** Whether the corners `i` and `j` say the same. */
function alike(lists, i, j) {
  for (let l = 0; l < lists.length; l++) {
    const { words, each } = lists[l];
    for (let k = i * each, other = j * each, end = k + each; k < end; k++, other++) {
      if (words[k] !== words[other]) return false;
    }
  }
  return true;
}

/** Numbers the corners `from` to `to`, `made` having been kept of those before them, and gives how many have been after. */
function number(lists, { table, hashes, order, first }, from, to, made) {
  hashes.fill(0);
  for (const { words, each } of lists) mix(words, each, hashes, from, to);
  const last = table.length - 1;
  for (let i = from; i < to; i++) {
    const hash = hashes[i - from];
    const place = (hash ^ (hash >>> 16)) & last;
    const known = table[place] - 1;
    if (known >= 0 && alike(lists, i, first[known])) {
      order[i] = known;
      continue;
    }
    first[made] = i;
    order[i] = made++;
    table[place] = made;
  }
  return made;
}

/** Whether `geometry` is one whose corners can be told by number: whole triangles, none of them so told yet, that stay as they are. */
function canBe({ index, attributes, morphAttributes, isInstancedBufferGeometry }) {
  const lists = Object.values(attributes);
  return (
    !index &&
    !isInstancedBufferGeometry &&
    !Object.keys(morphAttributes).length &&
    lists.every(list => {
      const { array, usage } = list.data ?? list;
      return array && usage === THREE.StaticDrawUsage && list.count === attributes.position.count;
    })
  );
}

/**
 * Keeps each corner of `geometry` once and gives it a list of triangles, in slices (see core/slices.js). Does nothing for
 * one that has such a list, whose corners move, or that would hardly be any smaller. Before it is first drawn: its
 * attributes are others afterwards.
 */
export function* indexing(geometry) {
  if (!canBe(geometry)) return;
  const { attributes } = geometry;
  // Two attributes may have their numbers in one list.
  const own = [...new Set(Object.values(attributes).map(attribute => attribute.data ?? attribute))];
  const lists = own.map(wordsOf);
  if (lists.includes(null)) return;
  const { count } = attributes.position;
  const bytes = lists.reduce((sum, { each }) => sum + each * 4, 0);
  if (count * (bytes - 2) < WORTH) return;
  const size = Math.min(REMEMBERED, 2 ** Math.ceil(Math.log2(count)));
  // Of each corner which of the kept ones it is, `order`, and of each of those which corner it was first.
  const [order, first] = [new Uint32Array(count), new Uint32Array(count)];
  const known = { table: new Int32Array(size), hashes: new Int32Array(AT_A_TIME), order, first };
  let made = 0;
  for (let from = 0; from < count; from += AT_A_TIME) {
    yield 'indexing';
    made = number(lists, known, from, Math.min(count, from + AT_A_TIME), made);
  }
  if ((count - made) * bytes - count * (made > SHORT ? 4 : 2) < WORTH) return;
  const kept = new Map();
  for (const [l, list] of own.entries()) kept.set(list, yield* picking(list, lists[l], first, made));
  yield 'indexing';
  // All of it at once: between two slices the shape is whole, in the old form or in the new one.
  for (const [name, attribute] of Object.entries(attributes)) {
    const { data, itemSize, offset, normalized } = attribute;
    const list = kept.get(data ?? attribute);
    const now = data ? new THREE.InterleavedBufferAttribute(list, itemSize, offset, normalized) : list;
    geometry.setAttribute(name, now);
  }
  geometry.setIndex(new THREE.BufferAttribute(made > SHORT ? order : new Uint16Array(order), 1));
}
