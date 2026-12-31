// Reads a model file: the small part of binary glTF 2.0 that the models in models/ are written
// in (see models/README.md), and nothing else. A file holds a tree of named nodes, each with its
// place in its parent, and meshes of triangles whose corners carry a position, a normal, a base
// colour and a baked shade, and, where one skin covers an animal that bends, the number of the joint
// each corner moves with. Anything more (pictures, materials, bones, movement) is refused, by
// name, so a model that has strayed from the contract is caught where it is made and not in the
// game. It reads at once, from bytes already in hand, and needs nothing but this file: the game
// reads the models in Node this way, and the build packs them for the page (see modelpack.js).

const GLB = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BINARY_CHUNK = 0x004e4942;

/** The typed array for each kind of number a file can hold, and how many numbers make a value. */
const NUMBERS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const WIDTHS = { SCALAR: 1, VEC3: 3, VEC4: 4 };

const ATTRIBUTES = ['POSITION', 'NORMAL', 'COLOR_0', '_SHADE'];
/** What a mesh may have as well: see models/kit/savanna/beast.py. */
const JOINT = '_JOINT';
const NODE_KEYS = ['name', 'children', 'mesh', 'translation', 'rotation', 'scale', 'extras'];
const FILE_KEYS = ['asset', 'scene', 'scenes', 'nodes', 'meshes', 'accessors', 'bufferViews', 'buffers', 'extras'];
/** What a file must not hold, and how the refusal names it. */
const REFUSED = {
  materials: 'materials',
  textures: 'images',
  images: 'images',
  samplers: 'images',
  skins: 'skins',
  animations: 'animations',
  cameras: 'cameras',
  extensionsUsed: 'extensions',
  extensionsRequired: 'extensions',
  extensions: 'extensions',
};

/**
 * What the model file whose bytes are `data` (a Uint8Array or an ArrayBuffer) holds:
 *
 *   kind     what the file says the model is ('garage', 'machine', ...), or null
 *   nodes    [{ name, parent, translation, rotation, scale, mesh }], every parent before its
 *            children: `parent` and `mesh` are places in `nodes` and `meshes`, or -1
 *   meshes   [{ position, normal, color, shade, index }]: for each corner its place and normal
 *            (three numbers each), its base colour (three, linear) and its shade (one), and
 *            the corners of each triangle. Nodes that draw the same mesh share one entry. A skin that
 *            bends has a `joint` as well, a number a corner: 5.3 moves three parts in ten with the
 *            sixth of `joints` and the rest with the fifth, counting from nought
 *   joints   the names of the nodes such a skin moves with, in order, or null
 *
 * Throws an Error naming `file` and what is wrong if it is not a model file to the contract.
 */
export function readGlb(data, file = 'the model file') {
  const refuse = why => {
    throw new Error(`${file}: ${why}`);
  };
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 20 || view.getUint32(0, true) !== GLB) refuse('not a binary glTF file');
  if (view.getUint32(4, true) !== 2) refuse('not glTF 2.0');

  let description = null;
  let binary = null;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const length = view.getUint32(at, true);
    const kind = view.getUint32(at + 4, true);
    const chunk = bytes.subarray(at + 8, at + 8 + length);
    if (kind === JSON_CHUNK) description = JSON.parse(new TextDecoder().decode(chunk));
    else if (kind === BINARY_CHUNK) binary = chunk;
    at += 8 + length;
  }
  if (!description || !binary) refuse('its description or its numbers are missing');

  for (const [key, name] of Object.entries(REFUSED)) {
    if (description[key]?.length || (key === 'extensions' && description[key])) refuse(`has ${name}`);
  }
  const unknown = Object.keys(description).filter(key => !FILE_KEYS.includes(key) && !(key in REFUSED));
  if (unknown.length) refuse(`has ${unknown.join(', ')}`);
  if (description.buffers?.length !== 1 || description.buffers[0].uri) refuse('its numbers are not all inside it');

  /** The numbers of accessor `at`, as a typed array of their own. */
  const numbers = (at, what, { kinds, widths }) => {
    const accessor = description.accessors?.[at];
    if (!accessor) refuse(`${what} is missing`);
    if (accessor.sparse) refuse(`${what} is stored sparsely`);
    const Kind = NUMBERS[accessor.componentType];
    const width = WIDTHS[accessor.type];
    if (!Kind || !kinds.includes(accessor.componentType) || !widths.includes(width)) {
      refuse(`${what} is stored as ${accessor.type} of ${accessor.componentType}`);
    }
    const slice = description.bufferViews?.[accessor.bufferView];
    if (!slice) refuse(`${what} has no numbers`);
    const size = Kind.BYTES_PER_ELEMENT * width;
    const stride = slice.byteStride || size;
    const start = (slice.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const count = accessor.count;
    if (start + stride * (count - 1) + size > binary.length) refuse(`${what} runs past the end of the file`);
    const out = new Kind(count * width);
    if (stride === size) {
      // A copy, so the numbers start on a boundary of their own whatever their place in the file.
      new Uint8Array(out.buffer).set(binary.subarray(start, start + count * size));
    } else {
      const from = new DataView(binary.buffer, binary.byteOffset + start);
      const get = { 5121: 'getUint8', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[
        accessor.componentType
      ];
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < width; k++) out[i * width + k] = from[get](i * stride + k * Kind.BYTES_PER_ELEMENT, true);
      }
    }
    return { values: out, width, count, normalized: Boolean(accessor.normalized), type: accessor.componentType };
  };

  const meshes = (description.meshes ?? []).map((mesh, m) => {
    const what = `mesh ${mesh.name ?? m}`;
    if (mesh.primitives?.length !== 1) refuse(`${what} is in ${mesh.primitives?.length ?? 0} pieces, not one`);
    if (mesh.weights) refuse(`${what} has shape keys`);
    const [piece] = mesh.primitives;
    if (piece.material !== undefined) refuse(`${what} has a material`);
    if (piece.targets) refuse(`${what} has shape keys`);
    if (piece.extensions) refuse(`${what} has extensions`);
    if ((piece.mode ?? 4) !== 4) refuse(`${what} is not made of triangles`);
    const names = Object.keys(piece.attributes ?? {});
    for (const name of names) {
      if (ATTRIBUTES.includes(name) || name === JOINT) continue;
      if (name.startsWith('TEXCOORD')) refuse(`${what} has UVs`);
      if (name.startsWith('JOINTS') || name.startsWith('WEIGHTS')) refuse(`${what} has skins`);
      refuse(`${what} has ${name}`);
    }
    for (const name of ATTRIBUTES) if (!names.includes(name)) refuse(`${what} has no ${name}`);
    if (piece.indices === undefined) refuse(`${what} has no list of triangles`);

    const position = numbers(piece.attributes.POSITION, `${what} POSITION`, { kinds: [5126], widths: [3] });
    const normal = numbers(piece.attributes.NORMAL, `${what} NORMAL`, { kinds: [5126], widths: [3] });
    const shade = numbers(piece.attributes._SHADE, `${what} _SHADE`, { kinds: [5126], widths: [1] });
    const accessor = description.accessors?.[piece.attributes.COLOR_0];
    if (accessor?.componentType === 5121) refuse(`${what} has 8-bit colour, which bands in the darks`);
    const colour = numbers(piece.attributes.COLOR_0, `${what} COLOR_0`, { kinds: [5123, 5126], widths: [3, 4] });
    if (colour.type === 5123 && !colour.normalized) refuse(`${what} COLOR_0 is not stored as a share of one`);
    const joint =
      piece.attributes[JOINT] === undefined
        ? null
        : numbers(piece.attributes[JOINT], `${what} ${JOINT}`, { kinds: [5126], widths: [1] });
    const index = numbers(piece.indices, `${what} triangles`, { kinds: [5121, 5123, 5125], widths: [1] });
    const count = position.count;
    if (normal.count !== count || colour.count !== count || shade.count !== count || (joint && joint.count !== count)) {
      refuse(`${what} has attributes of different lengths`);
    }
    if (index.count % 3) refuse(`${what} has a triangle with corners missing`);
    for (const corner of index.values)
      if (corner >= count) refuse(`${what} has a triangle with a corner that is not there`);

    // Red, green and blue as shares of one, without the alpha a file may carry beside them.
    const color = new Float32Array(count * 3);
    const one = colour.type === 5123 ? 65535 : 1;
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) color[i * 3 + k] = colour.values[i * colour.width + k] / one;
    }
    return {
      position: position.values,
      normal: normal.values,
      color,
      shade: shade.values,
      ...(joint && { joint: joint.values }),
      index: index.type === 5121 ? Uint16Array.from(index.values) : index.values,
    };
  });

  const listed = description.nodes ?? [];
  const parents = new Int32Array(listed.length).fill(-1);
  listed.forEach((node, n) => {
    const what = `node ${node.name ?? n}`;
    if (typeof node.name !== 'string' || !node.name) refuse(`node ${n} has no name`);
    if (node.matrix) refuse(`${what} is placed by a matrix`);
    const extra = Object.keys(node).filter(key => !NODE_KEYS.includes(key));
    if (extra.length) refuse(`${what} has ${extra.join(', ')}`);
    if (node.mesh !== undefined && !meshes[node.mesh]) refuse(`${what} draws a mesh that is not there`);
    for (const child of node.children ?? []) {
      if (!listed[child] || parents[child] !== -1) refuse(`${what} has a child that is not its own`);
      parents[child] = n;
    }
  });
  const names = listed.map(node => node.name);
  const twice = names.find((name, n) => names.indexOf(name) !== n);
  if (twice) refuse(`has two nodes called ${twice}`);

  // Every parent before its children, and otherwise by name, so the order is the same however the file lists them.
  const order = [];
  const place = new Int32Array(listed.length).fill(-1);
  const visit = n => {
    place[n] = order.length;
    order.push(n);
    for (const child of [...(listed[n].children ?? [])].sort((a, b) => (names[a] < names[b] ? -1 : 1))) visit(child);
  };
  const roots = listed.map((_, n) => n).filter(n => parents[n] === -1);
  for (const n of roots.sort((a, b) => (names[a] < names[b] ? -1 : 1))) visit(n);
  if (order.length !== listed.length) refuse('has nodes that are their own parents');

  const nodes = order.map(n => {
    const node = listed[n];
    return {
      name: node.name,
      parent: parents[n] === -1 ? -1 : place[parents[n]],
      translation: [...(node.translation ?? [0, 0, 0])],
      rotation: [...(node.rotation ?? [0, 0, 0, 1])],
      scale: [...(node.scale ?? [1, 1, 1])],
      mesh: node.mesh ?? -1,
    };
  });
  const { kind, joints: listing } = description.scenes?.[description.scene ?? 0]?.extras ?? {};
  const joints = typeof listing === 'string' ? listing.split(',') : null;
  const missing = joints?.find(name => !names.includes(name));
  if (missing !== undefined) refuse(`has no node for its joint ${missing}`);
  for (const { joint } of meshes) {
    if (joint && !joints) refuse('has a skin that bends and no list of its joints');
    if (joint?.some(at => !(at >= 0 && at <= joints.length - 1)))
      refuse('has a corner that moves with a joint that is not there');
  }
  return { kind: typeof kind === 'string' ? kind : null, joints, nodes, meshes };
}
