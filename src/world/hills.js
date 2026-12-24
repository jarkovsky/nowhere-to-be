// What the hills hide. The valley's hills stand between the camera and most of the world, and what is
// behind them needn't be drawn. For any spot it is worked out how high something must stand there
// to be seen over the ground between it and the camera: along the way to it, each stretch of ground
// hides whatever lies below the line from the camera over it. The heights are looked up on a coarse
// grid of the lowest ground about each square, which is never higher than the ground that is drawn,
// so nothing that could be seen is ever left out.
import { AXIS, GRID, heights, terrainHeight } from './terrain.js';

/** Side of the squares, in metres. */
const CELL = 16;
/**
 * What is hidden is still hidden once the camera has gone this far along, or up. With this and the
 * squares' own width, a line to anywhere in a square stays within a square of the one worked out.
 */
const ROOM = 14;
const RISE = 4;
/** The camera moves this far, or up or down that far, before it is worked out afresh. */
const STEP = 4;
const STEP_UP = 1;
/** A spot stands for its whole square: the furthest its corners lie from its middle. */
const CORNER = CELL * 0.71;

const FROM = AXIS[0];
const ACROSS = Math.ceil((AXIS[GRID - 1] - FROM) / CELL);
/** Whether a spot is on the square of ground the hills are surveyed on; the far lands (see farlands.js) lie past it. */
const surveyed = (x, z) => x >= FROM && z >= FROM && x <= -FROM && z <= -FROM;
const cellAt = value => Math.min(ACROSS - 1, Math.max(0, Math.floor((value - FROM) / CELL)));

/** The lowest ground in each square and those round it, and the highest in each square; made when first wanted. */
let low = null;
let high = null;

function survey() {
  const lowest = new Float32Array(ACROSS * ACROSS).fill(Infinity);
  high = new Float32Array(ACROSS * ACROSS).fill(-Infinity);
  // The squares each grid line's triangles reach into.
  const spans = Array.from({ length: GRID }, (_, i) => [
    cellAt(AXIS[Math.max(0, i - 1)]),
    cellAt(AXIS[Math.min(GRID - 1, i + 1)]),
  ]);
  for (let iz = 0; iz < GRID; iz++) {
    const [r0, r1] = spans[iz];
    for (let ix = 0; ix < GRID; ix++) {
      const h = heights[iz * GRID + ix];
      const [c0, c1] = spans[ix];
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const k = r * ACROSS + c;
          if (h < lowest[k]) lowest[k] = h;
          if (h > high[k]) high[k] = h;
        }
      }
    }
  }
  low = new Float32Array(ACROSS * ACROSS);
  for (let r = 0; r < ACROSS; r++) {
    for (let c = 0; c < ACROSS; c++) {
      let least = Infinity;
      for (let j = Math.max(0, r - 1); j <= Math.min(ACROSS - 1, r + 1); j++) {
        for (let i = Math.max(0, c - 1); i <= Math.min(ACROSS - 1, c + 1); i++) {
          least = Math.min(least, lowest[j * ACROSS + i]);
        }
      }
      low[r * ACROSS + c] = least;
    }
  }
}

/** Where the camera was when it was last worked out, and whether it was above the ground at all. */
const eye = { x: Infinity, y: 0, z: 0, above: false };
/** The height below which nothing in each square is seen, and which time round it was worked out for. */
const below = new Float32Array(ACROSS * ACROSS);
const worked = new Int32Array(ACROSS * ACROSS);
let round = 0;

/** The highest ground anywhere near (x, z). */
export function highestNear(x, z) {
  if (!low) survey();
  return high[cellAt(z) * ACROSS + cellAt(x)];
}

/** Called with where the camera is, before asking what the hills hide from it. */
export function lookOverHills({ x, y, z }) {
  if (!low) survey();
  const moved = Math.hypot(x - eye.x, z - eye.z);
  if (moved < STEP && Math.abs(y - eye.y) < STEP_UP) return;
  // Under the ground, in a tunnel, the ground above hides nothing.
  Object.assign(eye, { x, y, z, above: y > terrainHeight(x, z) });
  round++;
}

function workOut(column, row) {
  if (!eye.above) return -Infinity;
  const dx = FROM + (column + 0.5) * CELL - eye.x;
  const dz = FROM + (row + 0.5) * CELL - eye.z;
  const distance = Math.hypot(dx, dz);
  const top = eye.y + RISE;
  let hidden = -Infinity;
  // Along the way there, but not so near the camera or the spot itself that it might lie past them.
  // Further off the hills are looked at less closely: a crest missed only means more is drawn.
  for (let along = CELL * 1.5; along < distance - CELL * 1.5; along += CELL * (1 + along * 0.004)) {
    const [x, z] = [eye.x + (dx * along) / distance, eye.z + (dz * along) / distance];
    // Past the edge of the square nothing is known of the ground, so nothing there hides anything.
    if (!surveyed(x, z)) continue;
    const ground = low[cellAt(z) * ACROSS + cellAt(x)];
    // The line over it, taken to where it passes lowest from anywhere the camera may be to anywhere in the square.
    const share =
      ground > top
        ? Math.min(1, (along + CORNER + ROOM) / Math.max(1, distance - CORNER - ROOM))
        : Math.max(0.001, (along - CORNER - ROOM) / (distance + CORNER + ROOM));
    const line = top + (ground - top) / share;
    if (line > hidden) hidden = line;
  }
  return hidden;
}

/** The height below which nothing at (x, z) can be seen over the ground between it and the camera. */
export function hiddenBelow(x, z) {
  if (!surveyed(x, z)) return -Infinity;
  const [column, row] = [cellAt(x), cellAt(z)];
  const k = row * ACROSS + column;
  if (worked[k] !== round) {
    below[k] = workOut(column, row);
    worked[k] = round;
  }
  return below[k];
}

/** True if the hills hide everything up to `top` in the rectangle from (x0, z0) to (x1, z1). */
export function behindHills(x0, z0, x1, z1, top) {
  // Past the edge of the square there is no telling.
  if (!surveyed(x0, z0) || !surveyed(x1, z1)) return false;
  for (let z = cellAt(z0); z <= cellAt(z1); z++) {
    for (let x = cellAt(x0); x <= cellAt(x1); x++) {
      if (hiddenBelow(FROM + (x + 0.5) * CELL, FROM + (z + 0.5) * CELL) <= top) return false;
    }
  }
  return true;
}

/** True if the hills hide all the ground in the rectangle from (x0, z0) to (x1, z1), and whatever stands up to `lift` over it. */
export function groundBehindHills(x0, z0, x1, z1, lift = 0) {
  // Before the camera has been anywhere, or while it is under the ground, nothing is hidden.
  if (!eye.above || !surveyed(x0, z0) || !surveyed(x1, z1)) return false;
  for (let row = cellAt(z0); row <= cellAt(z1); row++) {
    for (let column = cellAt(x0); column <= cellAt(x1); column++) {
      if (hiddenBelow(FROM + (column + 0.5) * CELL, FROM + (row + 0.5) * CELL) <= high[row * ACROSS + column] + lift)
        return false;
    }
  }
  return true;
}
