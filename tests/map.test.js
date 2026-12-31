import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import './dom.js';
import { png } from '../scripts/png.mjs';
import { OPEN } from '../src/world/farlands.js';
import { FAR_LANDS, PLACES, VALLEY_RADIUS, insideFence } from '../src/world/layout.js';
import {
  MAP_EXTENT,
  MAP_INSETS,
  MAP_PLACES,
  PLACE_ICONS,
  createMapPicture,
  mapPieces,
  regionPixels,
} from '../src/ui/mapart.js';
import { pack } from '../src/world/pack.js';

test('the map marks every place with a picture', () => {
  const marked = new Set(MAP_PLACES.map(place => place.id));
  for (const place of PLACES) assert.ok(marked.has(place.id), place.id);
  for (const place of MAP_PLACES) {
    assert.ok(place.name && place.color && (place.d || place.solid), place.id);
    assert.ok(insideFence(place.x, place.z), `${place.id} is inside the fence`);
  }
  // A closed land's picture waits for it.
  assert.ok(Object.keys(PLACE_ICONS).every(id => OPEN[id] === false || PLACES.some(place => place.id === id)));
  assert.ok(MAP_EXTENT > VALLEY_RADIUS, 'the picture covers the whole valley');
});

test('the map has a piece for the valley and for each place out past its fence, painted without a page', () => {
  const pieces = mapPieces();
  assert.deepEqual(
    pieces.map(piece => piece.id).sort(),
    ['valley', ...[...MAP_INSETS, ...FAR_LANDS].map(place => place.id)].sort(),
  );
  // Painted at a sixteenth of its size, to be quick.
  const lakeland = { ...pieces.find(piece => piece.id === 'lakeland'), px: 64 };
  const work = regionPixels(lakeland);
  let step = work.next();
  while (!step.done) step = work.next();
  const { ground, water } = step.value;
  assert.equal(ground.data.length, 32 * 32 * 4);
  const solid = ({ data }) => data.filter((value, i) => i % 4 === 3 && value === 255).length;
  assert.ok(solid(ground) > 400, 'its land shows');
  assert.ok(solid(ground) < 1000, 'and it is clear round the edge');
  assert.ok(solid(water[0]) > 40, 'its lake is there');
});

test('a picture written as a PNG file reads back as it was', () => {
  const [width, height] = [23, 17];
  const data = new Uint8ClampedArray(width * height * 4).map((_, i) => (i * i * 7 + (i >> 5) * 31) % 256);
  // What is solid nowhere is kept as nothing at all.
  data.set([90, 80, 70, 0], 40);
  const file = png({ width, height, data });
  assert.deepEqual([file.readUInt32BE(16), file.readUInt32BE(20)], [width, height]);
  const rows = inflateSync(file.subarray(41, 41 + file.readUInt32BE(33)));
  const across = width * 4;
  const read = new Uint8Array(data.length);
  for (let y = 0; y < height; y++) {
    const way = rows[y * (across + 1)];
    for (let i = 0; i < across; i++) {
      const at = y * across + i;
      const left = i >= 4 ? read[at - 4] : 0;
      const above = y ? read[at - across] : 0;
      const corner = i >= 4 && y ? read[at - across - 4] : 0;
      const guess = left + above - corner;
      const nearest = [left, above, corner].reduce((a, b) => (Math.abs(guess - b) < Math.abs(guess - a) ? b : a));
      read[at] = rows[y * (across + 1) + 1 + i] + [0, left, above, (left + above) >> 1, nearest][way];
    }
  }
  const expected = Uint8Array.from(data);
  for (let i = 0; i < expected.length; i += 4) if (!expected[i + 3]) expected.fill(0, i, i + 3);
  assert.deepEqual(read, expected);
});

test('only the pieces of the map near what is shown are fetched and held, however many there are', async () => {
  const fetched = [];
  const file = pack({ ground: new Uint8Array(8), water: [] });
  const stand = {
    __MAP_PICTURES__: 'map/',
    Path2D: class {
      constructor() {
        return new Proxy(this, { get: () => () => {} });
      }
    },
    createImageBitmap: async () => ({}),
    fetch: async url => {
      fetched.push(/(\w+)\.bin$/.exec(url)[1]);
      return { ok: true, arrayBuffer: async () => file.buffer };
    },
  };
  const before = Object.keys(stand).map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const [name, value] of Object.entries(stand)) {
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
  document.baseURI = 'http://localhost/';
  try {
    const picture = createMapPicture();
    const settled = async () => {
      while (!picture.ready()) await new Promise(resolve => setTimeout(resolve, 1));
    };
    const round = (x, z, reach = 390) => ({ x0: x - reach, x1: x + reach, z0: z - reach, z1: z + reach });
    let arrived = 0;
    picture.want('minimap', round(0, 0), () => arrived++);
    assert.ok(!picture.shows(0, 0), 'its piece is still on the way');
    await settled();
    const about = picture.getState();
    assert.ok(about.includes('valley'));
    assert.ok(about.length <= 3, `in the middle of the valley: ${about.join(', ')}`);
    assert.equal(arrived, about.length);
    assert.ok(picture.shows(0, 0));
    // The full map, moved right out, shows them all, and they stay while it is open.
    picture.want('map', round(0, 0, 4000));
    picture.want('map', round(0, 0));
    await settled();
    assert.equal(picture.getState().length, mapPieces().length);
    // Closed, all but what the minimap shows are let go of.
    picture.want('map', null);
    assert.ok(picture.getState().includes('valley'));
    assert.ok(picture.getState().length <= 5, picture.getState().join(', '));
    for (const { id, x, z } of [...MAP_INSETS, ...FAR_LANDS]) {
      picture.want('minimap', round(x, z));
      await settled();
      const held = picture.getState();
      assert.ok(held.includes(id), id);
      // The new town has the most neighbours: the valley, the lakeland, the harbour, the island, the beach and the gorge.
      assert.ok(held.length <= 7, `${id}: ${held.join(', ')}`);
    }
    // Out at sea, where there is no piece at all, there is nothing to wait for.
    picture.want('minimap', round(9000, 0));
    assert.ok(picture.ready() && picture.shows(9000, 0));
    assert.deepEqual(picture.getState(), []);
    picture.want('minimap', null);
    assert.ok(fetched.length < 80, `${fetched.length} fetched`);
  } finally {
    for (const [name, descriptor] of before) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
    delete document.baseURI;
  }
});
