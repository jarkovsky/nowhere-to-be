// Writes a picture as a PNG file, for the pictures made when the game is built.
import { crc32, deflateSync } from 'node:zlib';

/** What a byte is likely to be, from the ones to its left, above it and above to the left, in each of the ways PNG has. */
const GUESSES = [
  () => 0,
  left => left,
  (_left, above) => above,
  (left, above) => (left + above) >> 1,
  (left, above, corner) => {
    const guess = left + above - corner;
    const byLeft = Math.abs(guess - left);
    const byAbove = Math.abs(guess - above);
    const byCorner = Math.abs(guess - corner);
    if (byLeft <= byAbove && byLeft <= byCorner) return left;
    return byAbove <= byCorner ? above : corner;
  },
];

function chunk(kind, data) {
  const body = Buffer.concat([Buffer.from(kind, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** The PNG file of a picture given as four bytes a pixel, red, green, blue and how solid it is. */
export function png({ width, height, data }) {
  const pixels = Buffer.from(data);
  // What can't be seen at all is all one colour, which takes no room.
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] === 0) pixels.fill(0, i, i + 3);
  const across = width * 4;
  const rows = Buffer.alloc((across + 1) * height);
  const row = Buffer.alloc(across);
  for (let y = 0; y < height; y++) {
    // Each row is kept as what is left over from the guesses that leave the least.
    let least = Infinity;
    GUESSES.forEach((guess, way) => {
      let left = 0;
      for (let i = 0; i < across; i++) {
        const at = y * across + i;
        const inside = i >= 4;
        row[i] =
          pixels[at] -
          guess(
            inside ? pixels[at - 4] : 0,
            y > 0 ? pixels[at - across] : 0,
            inside && y > 0 ? pixels[at - across - 4] : 0,
          );
        left += Math.min(row[i], 256 - row[i]);
      }
      if (left >= least) return;
      least = left;
      rows[y * (across + 1)] = way;
      row.copy(rows, y * (across + 1) + 1);
    });
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  // Eight bits a channel, in colour with how solid it is.
  header.set([8, 6], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 7 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
