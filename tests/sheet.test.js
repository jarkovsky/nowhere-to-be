import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.js';
import { pictureOf, png } from '../scripts/png.mjs';
import { clearWay, driversView, modelSheet, pairOf } from '../scripts/sheet.mjs';

const SIZE = 96;
const GAP = 4;

/** How many different colours the tile of a sheet at column `column` and row `row` has. */
function coloursOf({ width, data }, column, row) {
  const colours = new Set();
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const at = ((row * (SIZE + GAP) + y) * width + column * (SIZE + GAP) + x) * 4;
      colours.add((data[at] << 16) | (data[at + 1] << 8) | data[at + 2]);
    }
  }
  return colours.size;
}

test('a sheet of the swatch has its six tiles, and something drawn in each of them', async () => {
  const { picture, line } = await modelSheet('swatch', { size: SIZE });
  assert.equal(picture.width, 3 * SIZE + 2 * GAP);
  assert.equal(picture.height, 2 * SIZE + GAP);
  assert.match(line, /^swatch: prop, \d+ triangles near, \d+ far, /);
  // The sky and a patch of ground alone come to a few dozen colours: the swatch's tiles of paint add many more.
  for (const [column, row] of [0, 1, 2].flatMap(c => [0, 1].map(r => [c, r]))) {
    const colours = coloursOf(picture, column, row);
    assert.ok(colours > 150, `the tile in column ${column} of row ${row} has only ${colours} colours`);
  }
  // What is written to a file is read back as it was.
  assert.deepEqual(pictureOf(png(picture)), picture);
});

test('a building with panes that light up has a third row, at dusk', async () => {
  const { picture } = await modelSheet('farmhouse', { size: SIZE });
  assert.equal(picture.height, 3 * SIZE + 2 * GAP);
  // At dusk the sky is dark at the top of the picture, where by day it is light.
  const blue = row => picture.data[(row * (SIZE + GAP) * picture.width + 2) * 4 + 2];
  assert.ok(blue(0) > 180 && blue(2) < 90, `the sky is ${blue(0)} by day and ${blue(2)} at dusk`);
  // And some pane is lit: warm, and far brighter than anything the dusk lights.
  let lit = 0;
  for (let i = 2 * (SIZE + GAP) * picture.width * 4; i < picture.data.length; i += 4) {
    if (picture.data[i] > 220 && picture.data[i + 2] < 140) lit++;
  }
  assert.ok(lit > 20, `${lit} dots of lit pane`);
});

test('two pictures are set one above the other as one', () => {
  const picture = (width, height, shade) => ({ width, height, data: new Uint8Array(width * height * 4).fill(shade) });
  const pair = pairOf(picture(6, 2, 10), picture(4, 3, 20));
  assert.equal(pair.width, 6);
  assert.equal(pair.height, 2 + 3 * GAP + 3);
  assert.equal(pair.data[0], 10);
  assert.equal(pair.data[(2 + 3 * GAP) * 6 * 4], 20);
  // Beside the narrower of the two the sheet is left white.
  assert.equal(pair.data[((2 + 3 * GAP) * 6 + 5) * 4], 255);
});

test("a driver's camera looks from a side that no hill hides the place from", () => {
  // Level ground with a ridge 12 m high to the south of the place (+Z), which a camera south of it cannot see over.
  const ridge = (x, z) => (z > 8 && z < 16 ? 12 : 0);
  const seen = { x: 0, y: 0.5, z: 0 };
  assert.ok(!clearWay({ x: 0, y: 3.2, z: 30 }, seen, ridge));
  assert.ok(clearWay({ x: 0, y: 3.2, z: -30 }, seen, ridge));
  // Asked to look from the south, it goes round to the nearest side that is clear, and stays on the ground.
  const view = driversView(seen, 30, 0, ridge);
  assert.equal(view.raised, 0);
  assert.ok(view.eye.z < 8, `it stands at z = ${view.eye.z.toFixed(1)}`);
  assert.ok(clearWay(view.eye, seen, ridge));
  // With nothing in the way it stands where it was asked to.
  assert.ok(Math.abs(driversView(seen, 30, 0, () => 0).eye.z - 30) < 1e-9);
  // In a hollow with a rim all round, it is raised until it sees over the rim.
  const rim = (x, z) => (Math.hypot(x, z) > 10 && Math.hypot(x, z) < 20 ? 6 : 0);
  assert.ok(driversView(seen, 30, 0, rim).raised > 0);
});
