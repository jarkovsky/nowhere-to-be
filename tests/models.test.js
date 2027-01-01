import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import './dom.js';
import {
  BUDGETS,
  FAR_TRIANGLES,
  WHEEL_TRIANGLES,
  describeModel,
  modelSources,
  sourceHash,
} from '../scripts/models.mjs';
import { keptModels, leftOut, modelPack, packedModels } from '../scripts/modelpack.mjs';
import {
  PartsBuilder,
  baseColorAt,
  letGoOfShades,
  paintBaseAt,
  separateMeshKinds,
  smoothColorMaterial,
  tintable,
  vertexColorMaterial,
} from '../src/world/build.js';
import { colourOf } from '../src/world/shades.js';
import { readGlb } from '../src/world/glb.js';
import { expandJoints, expandMesh, packModel, packModels, unpackModels } from '../src/world/modelpack.js';

// Nothing here may go to the network: the models are read from their files.
let fetches = 0;
globalThis.fetch = () => {
  fetches++;
  throw new Error('no network in the tests');
};
const { model, modelNames } = await import('../src/world/models.js');

const folder = new URL('../models/', import.meta.url);
const bytesOf = name => readFileSync(new URL(`${name}.glb`, folder));
const manifest = JSON.parse(readFileSync(new URL('manifest.json', folder), 'utf8'));
const names = readdirSync(folder)
  .filter(file => file.endsWith('.glb'))
  .map(file => file.slice(0, -4))
  .sort();

/** What is longer in one piece than any lorry: the ships, the lighthouse, the footbridge, the balloon, arches of rock, buildings with a front of 20 m and more, and a tree as tall. */
const LONG = [
  ...['baobab', 'cablebridge', 'chateau', 'fjordferry', 'icebreaker', 'islandferry', 'lighthouse'],
  ...['policestation', 'policeyard', 'supermarket', 'towercrane', 'trawler', 'tug'],
  ...['cliffhouse', 'dawnballoon', 'finarch', 'greatarch', 'naturalbridge'],
  ...['copperbeech', 'firestation', 'firestationtower', 'firestationwing', 'schoolhouse'],
  ...['loghotel', 'mountainhut'],
  ...[
    'craggate',
    'cragkeep',
    'cragpalace',
    'damcrest',
    'rocktowers',
    'rockwalls',
    'rockarch',
    'rockpassage',
    'shipwreck',
  ],
  // The gables and the roofs of two halls, 20 and 25 m across, and a ship's hatch with the crane beside it.
  ...['goodsshed', 'yardhall', 'deckgear'],
  ...['risingflats', 'risingtop'],
];
/** And what is eighty metres and more: the ships of the port, the cranes over them and the main building of a hospital. */
const GIANTS = ['boxship', 'dockship', 'hospitalblock', 'portalcrane', 'portcrane', 'slipship'];

/** The linear value of each level of an sRGB byte, as a Color set from '#rrggbb' holds it. */
const LINEAR = Float32Array.from(
  { length: 256 },
  (_, level) => new THREE.Color().setRGB(level / 255, 0, 0, THREE.SRGBColorSpace).r,
);
const encoded = value => (value <= 0.0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055);
/** The colours of the swatch's tiles (see models/swatch.py). */
const PALETTE = [
  '#d16b38',
  '#72947d',
  '#5f97ab',
  '#ac6075',
  '#dfbb57',
  '#eee4c8',
  '#303a35',
  '#4f6f73',
  '#c9cdc6',
  '#2a2e33',
  '#ffffff',
  '#808080',
];

/** A model file as its description and its numbers, and put back together with the description changed. */
function doctored(bytes, change) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const length = view.getUint32(12, true);
  const description = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)));
  const rest = bytes.subarray(20 + length);
  change(description);
  let text = new TextEncoder().encode(JSON.stringify(description));
  const padded = new Uint8Array(Math.ceil(text.length / 4) * 4).fill(0x20);
  padded.set(text);
  text = padded;
  const out = new Uint8Array(20 + text.length + rest.length);
  out.set(bytes.subarray(0, 20));
  out.set(text, 20);
  out.set(rest, 20 + text.length);
  const outView = new DataView(out.buffer);
  outView.setUint32(8, out.length, true);
  outView.setUint32(12, text.length, true);
  return out;
}

test('a model is there at once in Node, the same one every time, with nothing fetched', () => {
  assert.deepEqual(modelNames(), names);
  const swatch = model('swatch');
  assert.equal(swatch.name, 'swatch');
  assert.equal(swatch.kind, 'prop');
  assert.equal(model('swatch'), swatch);
  assert.equal(model('no such thing'), null);
  assert.equal(model('../package'), null);
  for (const name of names) assert.ok(model(name).parts.length, name);
  assert.equal(fetches, 0);
});

test('every model file has its script beside it and its row in the manifest, built from the script as it stands', async () => {
  assert.deepEqual(await modelSources(), names, 'a .glb without its .py, or a .py that has not been built');
  assert.deepEqual(Object.keys(manifest.models), names, 'run npm run models');
  for (const name of names) {
    const { source, blender, ...row } = manifest.models[name];
    // A script or the kit changed without the model being built again: npm run models.
    assert.equal(source, await sourceHash(name), `${name}: its source has changed since it was built`);
    assert.match(blender, /^\d+\.\d+\.\d+$/);
    assert.deepEqual(
      describeModel(bytesOf(name), `models/${name}.glb`),
      row,
      `${name}: not the file the manifest lists`,
    );
  }
});

test('a model file holds only what the contract allows, under names of lower-case words joined by dots', () => {
  for (const name of names) {
    assert.match(name, /^[a-z0-9]+$/);
    // The reader refuses anything else (see the next test).
    const { kind, nodes, meshes } = readGlb(bytesOf(name), `models/${name}.glb`);
    assert.ok(kind in BUDGETS, `${name}: no kind of model is called ${kind}`);
    for (const node of nodes) assert.match(node.name, /^[a-z0-9]+(\.[a-z0-9]+)*$/, `${name}: ${node.name}`);
    const drawn = new Set(nodes.map(node => node.mesh));
    meshes.forEach((mesh, m) => {
      assert.ok(drawn.has(m), `${name}: mesh ${m} is drawn by no node`);
      const held = Object.keys(mesh).filter(key => key !== 'joint');
      assert.deepEqual(held.sort(), ['color', 'index', 'normal', 'position', 'shade']);
      // The number of the joint each corner moves with: only of a beast that bends, and only near by.
      assert.equal('joint' in mesh, kind === 'beast' && nodes.find(node => node.mesh === m).name === 'body', name);
      for (const value of mesh.shade) assert.ok(value >= 0.3 && value <= 1, `${name}: a shade of ${value}`);
      for (const value of mesh.color) assert.ok(value >= 0 && value <= 1, `${name}: a colour of ${value}`);
      for (let i = 0; i < mesh.normal.length; i += 3) {
        const length = Math.hypot(mesh.normal[i], mesh.normal[i + 1], mesh.normal[i + 2]);
        assert.ok(Math.abs(length - 1) < 1e-3, `${name}: a normal ${length} long`);
      }
    });
  }
});

test('the reader refuses whatever is outside the contract, naming the file', () => {
  const swatch = bytesOf('swatch');
  const refused = (change, why) =>
    assert.throws(
      () => readGlb(doctored(swatch, change), 'models/odd.glb'),
      error => error.message.startsWith('models/odd.glb: ') && why.test(error.message),
      String(why),
    );
  const attributes = description => description.meshes[0].primitives[0].attributes;
  refused(d => (attributes(d).TEXCOORD_0 = attributes(d).POSITION), /has UVs/);
  refused(d => (d.materials = [{ name: 'paint' }]), /has materials/);
  refused(d => (d.meshes[0].primitives[0].material = 0), /has a material/);
  refused(d => (d.images = [{ uri: 'paint.png' }]), /has images/);
  refused(d => (d.textures = [{ source: 0 }]), /has images/);
  refused(d => (d.skins = [{ joints: [0] }]), /has skins/);
  refused(d => (attributes(d).JOINTS_0 = attributes(d).POSITION), /has skins/);
  refused(d => (attributes(d)._JOINT = attributes(d)._SHADE), /no list of its joints/);
  refused(d => (d.scenes[0].extras.joints = 'arm,elbow'), /no node for its joint elbow/);
  refused(d => (d.animations = [{ channels: [], samplers: [] }]), /has animations/);
  refused(d => (d.cameras = [{ type: 'perspective' }]), /has cameras/);
  refused(d => (d.extensionsUsed = ['KHR_draco_mesh_compression']), /has extensions/);
  refused(d => (d.accessors[attributes(d).COLOR_0].componentType = 5121), /8-bit colour/);
  refused(d => delete attributes(d)._SHADE, /has no _SHADE/);
  refused(d => delete attributes(d).COLOR_0, /has no COLOR_0/);
  refused(d => delete attributes(d).NORMAL, /has no NORMAL/);
  refused(d => (attributes(d).TANGENT = attributes(d).POSITION), /has TANGENT/);
  refused(d => (d.meshes[0].primitives[0].targets = [{}]), /has shape keys/);
  refused(d => (d.meshes[0].primitives[0].mode = 1), /not made of triangles/);
  refused(d => d.meshes[0].primitives.push(d.meshes[0].primitives[0]), /in 2 pieces/);
  refused(d => (d.nodes[1].name = d.nodes[0].name), /two nodes called/);
  refused(d => (d.nodes[0].camera = 0), /has camera/);
  assert.throws(() => readGlb(new Uint8Array(64), 'models/odd.glb'), /models\/odd\.glb: not a binary glTF file/);
  // As it is, it reads.
  assert.equal(
    readGlb(
      doctored(swatch, () => {}),
      'models/odd.glb',
    ).kind,
    'prop',
  );
});

test('every model is within the budget of its kind', () => {
  for (const name of names) {
    const row = manifest.models[name];
    const budget = BUDGETS[row.kind];
    assert.ok(
      row.triangles <= budget.triangles,
      `${name}: ${row.triangles} triangles, a ${row.kind} may take ${budget.triangles}`,
    );
    assert.ok(row.bytes <= budget.bytes, `${name}: ${row.bytes} bytes, a ${row.kind} may take ${budget.bytes}`);
    assert.ok(row.far <= FAR_TRIANGLES, `${name}: its far shape has ${row.far} triangles`);
    for (const node of row.nodes) {
      if (node.name.startsWith('wheel.')) {
        assert.ok(
          node.triangles <= (budget.wheel ?? WHEEL_TRIANGLES),
          `${name}: ${node.name} has ${node.triangles} triangles`,
        );
      }
    }
  }
});

test('the file a page starts with, the far lands’ packs and those that come after it hold the same shapes as the model files, to within what they keep, under 2.77 MB', async t => {
  const packed = await packedModels();
  t.diagnostic(`the models' file is ${packed.length} bytes gzipped, ${gunzipSync(packed).length} unpacked`);
  // Only what is built before the game can be played, or is seen or driven at the very start, counts towards this
  // (see placepacks.test.js and vehiclepacks.test.js).
  assert.ok(packed.length < 2.77e6, `${packed.length} bytes`);
  const kept = unpackModels(gunzipSync(packed));
  const atStart = Object.keys(kept);
  // Those only far lands use are in their packs instead (see landpacks.test.js), one that several use in each of them, and those only places built after the start use in theirs, as the vehicles that come later are.
  const { lands, elsewhere, places, later } = await keptModels();
  for (const id in lands) {
    for (const name in lands[id]) assert.ok(!atStart.includes(name) && elsewhere[name].includes(id), name);
    Object.assign(kept, unpackModels(packModels(lands[id])));
  }
  for (const id in places) {
    for (const name in places[id]) {
      // One that a far land has too is in both their packs (see wildpacks.test.js).
      assert.ok(!atStart.includes(name) && (elsewhere[name] || !(name in kept)) && later[name].includes(id), name);
    }
    Object.assign(kept, unpackModels(packModels(places[id])));
  }
  // Those that only closed lands use are nowhere.
  const out = await leftOut();
  const there = names.filter(name => !out.includes(name));
  assert.deepEqual(Object.keys(kept).sort(), there);
  for (const name of there) {
    const read = readGlb(bytesOf(name), `models/${name}.glb`);
    assert.equal(kept[name].kind, read.kind);
    assert.deepEqual(kept[name].nodes, read.nodes);
    read.meshes.forEach((mesh, m) => {
      const { box, position, normal, color, shade, index } = kept[name].meshes[m];
      assert.deepEqual([...index], [...mesh.index]);
      const count = mesh.shade.length;
      for (let i = 0; i < count; i++) {
        let along = 0;
        let length = 0;
        for (let k = 0; k < 3; k++) {
          // A place to within half a step of the 65,535 along its mesh's box: a step is under a
          // tenth of a millimetre in a car, under a third in the longest lorry and the hangar (19 m), and
          // under one in what is longer than those, and under two and a half in what is eighty metres and more.
          const step = (box[k + 3] - box[k]) / 65535;
          const at = box[k] + position[i * 3 + k] * step;
          assert.ok(Math.abs(at - mesh.position[i * 3 + k]) <= step * 0.5 + 1e-6, `${name}: a corner moved`);
          const most = GIANTS.includes(name) ? 2.5e-3 : LONG.includes(name) ? 1e-3 : 3e-4;
          assert.ok(step < most, `${name}: a step of ${step} m`);
          along += normal[i * 3 + k] * mesh.normal[i * 3 + k];
          length += normal[i * 3 + k] ** 2;
          // A base colour to the nearest of the 256 levels a colour written '#rrggbb' has.
          const level = encoded(mesh.color[i * 3 + k]) * 255;
          assert.ok(Math.abs(color[i * 3 + k] - level) <= 0.5 + 1e-3, `${name}: a colour moved`);
        }
        // A normal to within half a degree.
        assert.ok(along / Math.sqrt(length) > Math.cos(THREE.MathUtils.degToRad(0.5)), `${name}: a normal turned`);
        assert.ok(Math.abs(shade[i] / 255 - mesh.shade[i]) <= 0.5 / 255 + 1e-6, `${name}: a shade moved`);
      }
    });
    // And what the page makes of the file is, number for number, what Node makes of the model.
    const node = model(name).parts[0];
    const spread = expandMesh(kept[name].meshes[read.nodes.find(n => n.name === node.name).mesh], LINEAR);
    for (const attribute of ['position', 'normal', 'color']) {
      assert.deepEqual(node.geometry.attributes[attribute].array, spread[attribute], `${name}: ${attribute}`);
    }
    assert.deepEqual(node.shade, spread.shade);
  }
});

test('the build ships the models as one file named after what is in it, and the page starts fetching it at once', async () => {
  const plugin = modelPack();
  const root = fileURLToPath(new URL('..', import.meta.url));
  const served = await plugin.config({ root }, { command: 'serve' });
  assert.equal(served.define.__MODEL_PACK__, '"__models.bin"');
  const built = await plugin.config({ root }, { command: 'build' });
  const address = JSON.parse(built.define.__MODEL_PACK__);
  assert.match(address, /^assets\/models-[0-9a-f]{12}\.bin$/);
  const emitted = [];
  plugin.generateBundle.call({ emitFile: file => emitted.push(file) });
  assert.equal(emitted.length, 1);
  assert.equal(emitted[0].fileName, address);
  const { elsewhere, later } = await keptModels();
  const out = await leftOut();
  assert.deepEqual(
    Object.keys(unpackModels(gunzipSync(emitted[0].source))).sort(),
    names.filter(name => !elsewhere[name] && !later[name] && !out.includes(name)),
  );
  for (const page of ['index.html', 'viewer.html']) {
    const [link] = plugin.transformIndexHtml('', { filename: `${root}${page}` });
    assert.deepEqual(link.attrs, { rel: 'preload', as: 'fetch', href: address, crossorigin: '' });
  }
  assert.deepEqual(plugin.transformIndexHtml('', { filename: `${root}sounds.html` }), []);
});

test('the swatch reads as it was made: its nodes, their places, its colours and its shade', () => {
  const swatch = model('swatch');
  const near = (vector, [x, y, z], what) =>
    assert.ok(vector.distanceTo(new THREE.Vector3(x, y, z)) < 1e-4, `${what}: ${vector.toArray()}`);
  assert.deepEqual(
    [...swatch.nodes.values()].map(node => `${node.parent?.name ?? ''}>${node.name}`),
    [
      '>arm',
      'arm>arm.upper',
      'arm.upper>arm.fore',
      'arm.fore>arm.tip',
      '>box',
      '>crease',
      '>far',
      '>far.painted',
      '>front',
      '>glass',
      '>painted',
      '>palette',
      '>sphere',
      '>wheel.left',
      '>wheel.right',
    ],
  );
  assert.deepEqual(
    swatch.points.map(node => node.name),
    ['arm.tip', 'front'],
  );
  assert.deepEqual(
    swatch.far.map(node => node.name),
    ['far', 'far.painted'],
  );
  assert.equal(swatch.node('arm.fore').children[0], swatch.node('arm.tip'));
  assert.equal(swatch.node('nothing'), null);
  assert.equal(swatch.triangles, manifest.models.swatch.triangles);

  // Blender's (x, y, z), front along +y and z up, arrives as (x, z, -y).
  near(swatch.node('front').modelPosition, [0, 0.3, -3.4], 'front');
  near(swatch.node('arm.tip').modelPosition, [2.7, 1.1, -2.2], 'arm.tip');
  near(swatch.node('arm.upper').position, [2.7, 0.95, -0.6], 'the shoulder');
  near(swatch.node('arm.fore').modelPosition, [2.7, 1.5, -1.4], 'the elbow');
  near(swatch.node('arm.fore').position, [0, 0.55, -0.8], 'the elbow from the shoulder');
  near(swatch.node('wheel.left').position, [-3.4, 0.45, -0.6], 'a wheel');
  near(swatch.node('wheel.right').position, [-2.6, 0.45, -0.6], 'the other wheel');
  // The tip points along the fore beam: down and forward.
  const along = new THREE.Vector3(0, 0, -1).applyQuaternion(swatch.node('arm.tip').modelQuaternion);
  near(along, new THREE.Vector3(0, -0.4, -0.8).normalize().toArray(), 'the way the tip points');
  for (const node of swatch.nodes.values()) {
    const expected = node.parent ? node.parent.modelMatrix.clone().multiply(node.matrix) : node.matrix;
    assert.deepEqual(node.modelMatrix.elements, expected.elements, node.name);
    assert.equal(node.isPoint, node.geometry === null);
  }

  // A wheel turns about its own centre, and the two draw one shape.
  const wheel = swatch.node('wheel.left').geometry;
  assert.equal(swatch.node('wheel.right').geometry, wheel);
  assert.ok(wheel.boundingSphere.center.length() < 1e-3);
  assert.ok(Math.abs(wheel.boundingBox.max.y - 0.45) < 1e-3 && Math.abs(wheel.boundingBox.min.z + 0.45) < 1e-3);

  for (const node of [...swatch.parts, ...swatch.far]) {
    const { geometry, base, shade } = node;
    assert.equal(geometry.index, null);
    assert.equal(geometry.attributes.position.count, node.triangles * 3);
    assert.deepEqual(Object.keys(geometry.attributes).sort(), ['color', 'normal', 'position']);
    for (const attribute of Object.values(geometry.attributes)) assert.ok(attribute.array instanceof Float32Array);
    assert.ok(geometry.userData.shared);
    assert.equal(node.geometry, geometry);
    const color = geometry.attributes.color.array;
    for (let i = 0; i < color.length; i++) assert.ok(Math.abs(color[i] - base[i] * shade[Math.floor(i / 3)]) < 1e-6);
  }

  // Base colours are exactly what the same colour written in code is.
  const tiles = swatch.node('palette');
  const found = new Set();
  for (let i = 0; i < tiles.base.length; i += 3) found.add(tiles.base.slice(i, i + 3).join());
  assert.deepEqual(
    [...found].sort(),
    PALETTE.map(hex => Float32Array.from(new THREE.Color(hex).toArray()).join()).sort(),
  );
  assert.ok(tiles.shade.every(value => value === 1));
  // Everything else is shaded: darkest where it meets the ground, open on top.
  const ball = swatch.node('sphere');
  const heights = ball.geometry.attributes.position.array.filter((_, i) => i % 3 === 1);
  const lowest = heights.indexOf(Math.min(...heights));
  const highest = heights.indexOf(Math.max(...heights));
  assert.ok(ball.shade[lowest] < 0.6 && ball.shade[highest] > 0.97, `${ball.shade[lowest]} and ${ball.shade[highest]}`);

  // The sphere is round to the light and the box crisp.
  const centre = new THREE.Vector3(-1.6, 0.5, -0.6);
  const [at, normal, face] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Triangle()];
  const corners = ball.geometry.attributes;
  for (let i = 0; i < corners.position.count; i++) {
    at.fromBufferAttribute(corners.position, i).sub(centre).normalize();
    assert.ok(normal.fromBufferAttribute(corners.normal, i).dot(at) > 0.999, 'the sphere has a facet');
  }
  const sides = swatch.node('box').geometry.attributes;
  for (let i = 0; i < sides.position.count; i += 3) {
    face.setFromAttributeAndIndices(sides.position, i, i + 1, i + 2).getNormal(at);
    for (let k = 0; k < 3; k++) assert.ok(normal.fromBufferAttribute(sides.normal, i + k).dot(at) > 0.9999);
  }
});

/**
 * The models set down as buildings whose far shapes do not yet do what models/README.md asks ("The far shape of a
 * building"): those there were when the rule came to the branch they were made on. A rough one takes over from
 * further off than it should, and one that cannot stand in is drawn near from any distance; either way its place
 * costs more from afar. No new model goes on this list, and one that is mended comes off it.
 */
const ROUGH_FAR = [];

test('the far shape of a model set down as a building can stand in for it, and is as near to it as the readme asks: the whole of it, or each piece of a kit', async () => {
  const { farRowsOf } = await import('../src/world/landmarks/homes.js');
  const { setDownAsBuildings } = await import('../scripts/far.mjs');
  const set = setDownAsBuildings(manifest.models);
  assert.ok(set.size > 40, `${set.size} models are set down as buildings`);
  // Those a place has in a table are found too.
  for (const name of ['turfhouse', 'naust', 'hipcottage', 'flats', 'firestationtower', 'trailsign'])
    assert.ok(set.has(name), `${name} is set down as a building`);
  assert.ok(!set.has('mapboard'), 'the map board is set down as a model of its own');
  const how = 'see "The far shape of a building" in models/README.md, and `npm run sheet -- model <name>`';
  const rows = [...set].sort().flatMap(name => farRowsOf(name));
  // A kit is held to it a piece at a time, under the piece's own name.
  assert.deepEqual(
    rows.map(([row]) => row).filter(row => row.startsWith('depot')),
    ['depot/bay', 'depot/end'],
  );
  for (const [name, far] of rows) {
    const owed = ROUGH_FAR.includes(name);
    // One with no far shape is drawn as it is from any distance.
    if (far.why === 'it has no far shape') {
      assert.ok(!owed, `${name} has no far shape: take it off the list`);
      continue;
    }
    if (!owed) assert.equal(far.why, undefined, `${name}: ${far.why} (${how})`);
    if (far.why) continue;
    assert.ok(
      far.triangles < far.near,
      `${name}: its far shape takes ${far.triangles} triangles, its near one ${far.near}`,
    );
    const told = `${name}: its far shape is ${far.apart.toFixed(2)} m from its near shape at the most, ${far.where}`;
    if (owed) assert.ok(!far.fit, `${told}: it is mended, so take it off the list`);
    else assert.ok(far.fit, `${told}. It is to be within ${far.within.toFixed(2)} m (${how})`);
  }
  const named = new Set(rows.map(([row]) => row));
  for (const name of ROUGH_FAR) assert.ok(named.has(name), `${name} is on the list and is not set down as a building`);
});

test('the record of far shapes has what each measures today, and every far shape a building is drawn with is in it', async () => {
  const { RECORD, behind, farMeasures } = await import('../scripts/far.mjs');
  const record = JSON.parse(readFileSync(RECORD, 'utf8'));
  const measures = await farMeasures();
  assert.ok(Object.keys(measures).length > 20, `${Object.keys(measures).length} far shapes are measured`);
  assert.deepEqual(
    behind(record, measures),
    [],
    'models/far.json is behind, and the game takes its distances from there: `npm run far` writes it again',
  );
  assert.deepEqual(Object.keys(record), Object.keys(record).sort(), 'the record is in the order of the names');
});

test('a model comes as a tree of meshes that share its shapes, the far shape apart', () => {
  const swatch = model('swatch');
  const root = swatch.group();
  assert.notEqual(swatch.group(), root);
  const listed = [];
  root.traverse(
    object => object !== root && listed.push(`${object.parent === root ? '' : object.parent.name}>${object.name}`),
  );
  assert.deepEqual(
    listed.sort(),
    [...swatch.nodes.values()]
      .filter(node => !node.isFar)
      .map(node => `${node.parent?.name ?? ''}>${node.name}`)
      .sort(),
  );
  root.updateMatrixWorld(true);
  for (const node of swatch.nodes.values()) {
    if (node.isFar) continue;
    const object = root.getObjectByName(node.name);
    assert.equal(object.isMesh ?? false, !node.isPoint);
    if (object.isMesh) assert.equal(object.geometry, node.geometry);
    if (object.isMesh) assert.equal(object.material, smoothColorMaterial);
    for (let i = 0; i < 16; i++)
      assert.ok(Math.abs(object.matrixWorld.elements[i] - node.modelMatrix.elements[i]) < 1e-6);
  }
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  const painted = swatch.group(node => (node.name === 'painted' ? paint : null));
  assert.equal(painted.getObjectByName('painted').material, paint);
  assert.equal(painted.getObjectByName('box').material, smoothColorMaterial);
  const far = swatch.group(undefined, { far: true });
  assert.deepEqual(far.children.map(object => object.name).sort(), ['far', 'far.painted']);
});

test('parts built in code and a part of a model make one mesh, drawn once, each lit as it should be', () => {
  const ball = model('swatch').node('sphere');
  const cylinder = new THREE.CylinderGeometry(0.4, 0.4, 1, 12);
  const build = first => {
    const parts = new PartsBuilder();
    if (first) parts.add(ball.geometry, null, ball.modelMatrix);
    parts.box(1, 1, 1, '#eee4c8', { x: 2, y: 0.5 }).add(cylinder, '#d16b38', { x: 4, y: 0.5 });
    if (!first) parts.add(ball.geometry, null, ball.modelMatrix);
    return parts;
  };
  const [normal, facing, face] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Triangle()];
  for (const first of [true, false]) {
    const mesh = build(first).mesh();
    const { position, normal: normals, color } = mesh.geometry.attributes;
    const count = ball.triangles * 3 + 36 + cylinder.index.count;
    assert.equal(mesh.material, smoothColorMaterial);
    assert.equal(mesh.geometry.groups.length, 0);
    assert.equal(mesh.geometry.index, null);
    assert.deepEqual([position.count, normals.count, color.count], [count, count, count]);
    assert.equal(mesh.geometry.userData.shade.length, count);
    assert.ok(!mesh.geometry.userData.shared);
    const from = first ? 0 : count - ball.triangles * 3;
    for (let i = 0; i < count; i += 3) {
      const own = i >= from && i < from + ball.triangles * 3;
      face.setFromAttributeAndIndices(position, i, i + 1, i + 2).getNormal(facing);
      for (let k = 0; k < 3; k++) {
        normal.fromBufferAttribute(normals, i + k);
        // The model keeps the normals it came with, and what is built in code has its faces'.
        if (own) assert.ok(Math.abs(normal.z - ball.geometry.attributes.normal.getZ(i - from + k)) < 1e-6);
        else assert.ok(normal.dot(facing) > 0.99999, 'a part built in code is not lit flat');
        assert.equal(mesh.geometry.userData.shade[i + k], own ? ball.shade[i - from + k] : 1);
        if (own) assert.equal(color.getX(i + k), ball.geometry.attributes.color.getX(i - from + k));
      }
    }
  }
  // The shape it was made from is as it was.
  assert.equal(ball.geometry.attributes.position.count, ball.triangles * 3);
  assert.ok(ball.geometry.attributes.normal.array.length);

  // A flat-shaded material would throw the model's normals away, so it is refused.
  const flat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true });
  assert.throws(() => build(true).mesh({ material: flat }), /not flat-shaded/);
  flat.flatShading = !build(true).smooth;
  assert.equal(build(true).mesh({ material: flat }).material, flat);

  // With no part of a model, a builder makes what it always did.
  const plain = new PartsBuilder().add(cylinder, '#d16b38').mesh();
  assert.equal(plain.material, vertexColorMaterial);
  assert.equal(plain.geometry.userData.shade, undefined);
  const round = cylinder.toNonIndexed().attributes.normal.array;
  assert.deepEqual(plain.geometry.attributes.normal.array, round);
});

test('a part of a model can be tinted, mirrored and repainted by its base colour', () => {
  const swatch = model('swatch');
  const dome = swatch.node('painted');
  const paint = new THREE.Color('#5f97ab');
  const parts = new PartsBuilder().add(dome.geometry, paint, dome.modelMatrix);
  const [part] = parts.parts;
  const color = new THREE.Color();
  const greys = new Set();
  for (let i = 0; i < dome.triangles * 3; i++) {
    baseColorAt(part, i, color);
    // White panels take the paint and grey ones a darker shade of it, whatever shade is baked in.
    const grey = dome.base[i * 3];
    greys.add(grey);
    assert.ok(Math.abs(color.r - paint.r * grey) < 1e-6 && Math.abs(color.b - paint.b * grey) < 1e-6);
    assert.ok(Math.abs(part.attributes.color.getY(i) - paint.g * grey * dome.shade[i]) < 1e-6);
  }
  assert.equal(greys.size, 2);
  const red = new THREE.Color('#ac6075');
  paintBaseAt(part, 0, red);
  assert.ok(Math.abs(part.attributes.color.getX(0) - red.r * dome.shade[0]) < 1e-6);
  assert.ok(baseColorAt(part, 0, color).r - red.r < 1e-6);
  // The same on the geometry a builder makes of its parts.
  const whole = parts.box(1, 1, 1, '#eee4c8', { y: 3 }).geometry();
  assert.ok(Math.abs(baseColorAt(whole, 0, color).r - red.r) < 1e-6);
  assert.ok(Math.abs(baseColorAt(whole, dome.triangles * 3, color).r - new THREE.Color('#eee4c8').r) < 1e-6);

  // What marks the corners that take a tint tells a colour by what it was painted, too.
  const wheel = swatch.node('wheel.left');
  const marked = tintable(new PartsBuilder().box(1, 1, 1, '#303a35').add(wheel.geometry).geometry(), ['#303a35']);
  const rubber = Float32Array.from(new THREE.Color('#303a35').toArray()).join();
  for (let i = 0; i < wheel.triangles * 3; i++) {
    const tyre = wheel.base.slice(i * 3, i * 3 + 3).join() === rubber;
    assert.equal(marked.attributes.tinted.getX(36 + i), tyre ? 0 : 1);
  }
  assert.ok(marked.attributes.tinted.array.subarray(0, 36).every(value => value === 0));
  assert.ok(wheel.shade.some(value => value < 0.7) && marked.attributes.tinted.array.includes(1));

  // Mirrored, as the left of a pair made from the right, it still faces outwards.
  const mirrored = new PartsBuilder().add(wheel.geometry, null, { sx: -1 }).parts[0];
  const [normal, facing, face] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Triangle()];
  const { position, normal: normals } = mirrored.attributes;
  for (let i = 0; i < position.count; i += 3) {
    face.setFromAttributeAndIndices(position, i, i + 1, i + 2).getNormal(facing);
    for (let k = 0; k < 3; k++) assert.ok(normal.fromBufferAttribute(normals, i + k).dot(facing) > 0.5);
  }
  assert.deepEqual([...mirrored.userData.shade].sort(), [...wheel.shade].sort());
});

test("a model's shapes outlive whatever draws them", () => {
  const ball = model('swatch').node('sphere');
  const merged = new PartsBuilder().box(1, 1, 1, '#fff').add(ball.geometry).mesh();
  const scene = new THREE.Group().add(new THREE.Mesh(ball.geometry, smoothColorMaterial), merged);
  letGoOfShades(scene);
  // As the renderer does once the numbers are on the graphics card.
  scene.traverse(({ geometry }) => {
    for (const attribute of Object.values(geometry?.attributes ?? {})) (attribute.data ?? attribute).onUploadCallback();
  });
  assert.equal(merged.geometry.attributes.normal.array, null);
  assert.equal(merged.geometry.userData.shade, undefined);
  assert.ok(ball.geometry.attributes.normal.array.length && ball.geometry.attributes.color.array.length);
  assert.ok(ball.geometry.userData.shade.length);
  // Until then they are kept in short, and still say the same.
  const block = new PartsBuilder().box(1, 1, 1, '#303a35').add(ball.geometry).mesh();
  const before = block.geometry.clone().attributes;
  letGoOfShades(new THREE.Group().add(block));
  for (const [name, off] of [
    ['normal', 0.005],
    ['color', 0.004],
  ]) {
    const { attributes, index } = block.geometry;
    const short = attributes[name];
    assert.ok(short.data.array.byteLength <= before[name].array.byteLength * 0.7, name);
    // Corners that are the same are kept once.
    for (let i = 0; i < index.count; i++) {
      const k = index.getX(i);
      for (const at of ['getX', 'getY', 'getZ']) {
        const value = short[at](k);
        const now = name === 'color' ? colourOf(value) : value;
        assert.ok(Math.abs(now - before[name][at](i)) < off, name);
      }
    }
  }
  // And a builder can still be given the shape afterwards.
  assert.equal(new PartsBuilder().add(ball.geometry).geometry().attributes.position.count, ball.triangles * 3);

  // Drawn once on its own and many times over, the shape is one, and each kind of mesh has its own material.
  const many = new THREE.InstancedMesh(ball.geometry, smoothColorMaterial, 3);
  const one = new THREE.Mesh(ball.geometry, smoothColorMaterial);
  separateMeshKinds(new THREE.Group().add(one, many));
  assert.equal(one.material, smoothColorMaterial);
  assert.notEqual(many.material, smoothColorMaterial);
  assert.ok(many.material.vertexColors && !many.material.flatShading);
  assert.equal(many.geometry, ball.geometry);
});

test('a vehicle the game builds from a model draws all its file holds and little more, with the tent, the bikes and the blue lamps as well', async () => {
  const { createCar } = await import('../src/vehicles/car.js');
  const { FLASHERS, MODELLED } = await import('../src/vehicles/modelled.js');
  const { WITHOUT_BIKES } = await import('../src/vehicles/bikes.js');
  /** The triangles drawn under `root`, and how many of its meshes draw them. */
  const drawn = root => {
    let triangles = 0;
    let meshes = 0;
    root.traverseVisible(({ isMesh, geometry, material }) => {
      if (!isMesh || !material.colorWrite) return;
      triangles += (geometry.index ?? geometry.attributes.position).count / 3;
      meshes++;
    });
    return { triangles, meshes };
  };
  for (const [id, { file, bed }] of Object.entries(MODELLED)) {
    const row = manifest.models[file];
    assert.ok(['garage', 'livery'].includes(row.kind), file);
    const car = createCar();
    car.customize('orange', [], id);
    // Whoever sits in an open one is there while it is driven.
    const empty = drawn(car.root).triangles;
    car.setDriven(true);
    const plain = drawn(car.root);
    const driver = row.nodes.find(node => node.name === 'driver')?.triangles ?? 0;
    assert.equal(plain.triangles - empty, driver, `${id} stands empty until it is driven`);
    assert.ok(driver <= 900, `${id}'s driver has ${driver} triangles`);
    // Its number plates, its winch and its tow ball are the game's, as is what stands on a flat bed,
    // and its far shape is not drawn.
    const added = bed ? 2500 : 500;
    assert.ok(
      plain.triangles >= row.triangles && plain.triangles <= row.triangles + added,
      `${id}: ${plain.triangles} triangles drawn, ${row.triangles} in its file`,
    );
    assert.ok(plain.triangles <= BUDGETS[row.kind].triangles);
    assert.ok(plain.meshes <= 18, `${id} is drawn in ${plain.meshes} meshes`);

    // The tent stands in place of the luggage, the bikes hang on behind, and both are drawn.
    car.customize('orange', ['tent', 'flag', 'teddy'], id);
    car.setTent(1, 1);
    const cargo = row.nodes.find(node => node.name === 'cargo')?.triangles ?? 0;
    assert.ok(drawn(car.root).triangles > plain.triangles - cargo + 100, `${id} with its tent up`);
    // Some carry none, model or not.
    if (WITHOUT_BIKES.includes(id)) continue;
    car.customize('orange', ['bikes'], id);
    assert.ok(car.rack, `${id} carries the bikes behind`);
    assert.ok(car.rack.back > car.size.back, 'the carrier reaches out behind it');
    assert.ok(drawn(car.root).triangles > plain.triangles + 500, `${id} with its bikes`);

    // The flashing lamps, blue or red, of one that has them: both banks dark, then one of them lit.
    const banks = [];
    const flashing = Object.values(FLASHERS).map(({ lit }) => new THREE.Color(lit).getHex());
    car.root.traverse(object => {
      if (object.isMesh && flashing.includes(object.material.emissive?.getHex())) banks.push(object);
    });
    assert.equal(banks.length, row.nodes.filter(node => node.name.startsWith('lamp.blue.')).length);
    if (!banks.length) continue;
    car.customize('orange', [], id);
    assert.ok(banks.every(bank => bank.material.emissiveIntensity === 0));
    car.setBlue(true);
    for (let time = 0; time < 0.5; time += 1 / 60) car.animate(time);
    assert.ok(banks.some(bank => bank.material.emissiveIntensity > 1));
  }
});

test('a skin that bends keeps its joints through the pack', () => {
  const read = readGlb(bytesOf('elephantcalf'), 'models/elephantcalf.glb');
  const { skin } = unpackModels(packModels({ skin: packModel(read) }));
  assert.deepEqual(skin.joints, read.joints);
  const body = read.meshes[read.nodes.find(node => node.name === 'body').mesh];
  const kept = skin.meshes[read.nodes.find(node => node.name === 'body').mesh];
  const spread = expandJoints(kept);
  assert.equal(spread.length, body.index.length);
  for (let i = 0; i < spread.length; i++) assert.ok(Math.abs(spread[i] - body.joint[body.index[i]]) < 1e-3);
});
