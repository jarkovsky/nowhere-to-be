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
 * What is hidden from one place is still hidden once the camera has gone this far along from it, or up.
 * With this and the squares' own width, a line to anywhere in a square stays within a square of the
 * one worked out.
 */
const ROOM = 18;
const RISE = 4;
/**
 * It is worked out for the place the camera is at now once that is this far from the last such place, or that
 * far above or below it: not at once, but a share each frame while the camera goes as far again, and
 * until then the last answers are given. So they are never for a place further off than twice this,
 * and what keeps them a while (see scatter.js) has the rest of ROOM and RISE to go.
 */
const STEP = 4;
const STEP_UP = 0.5;
/**
 * Whoever asks doesn't ask every frame: the ground does every eighth. A square is worked out ahead for this many
 * places more once it was last asked about, so that it is there when it is asked about again.
 */
const KEPT = 3;
/**
 * The most a frame spends on this, in milliseconds. What isn't worked out in time is taken to be seen:
 * more is drawn for a moment, and nothing that could be seen is left out.
 */
const SHARE = 2;
/** How many squares are worked out between one look at the clock and the next. */
const AT_A_TIME = 24;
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

/** The highest ground anywhere near (x, z). */
export function highestNear(x, z) {
  if (!low) survey();
  return high[cellAt(z) * ACROSS + cellAt(x)];
}

/**
 * What a stretch of ground hides: `columns` by `rows` squares of it from (x0, z0) on, with the lowest
 * ground about each in `low`. `lookOver({ x, y, z })` is called with where the camera is, before
 * asking `hiddenBelow(x, z)`, the height below which nothing there can be seen over the ground
 * between it and the camera.
 */
function outlook({ x0, z0, columns, rows, low }) {
  /** An answer for every square, as seen from (x, y, z): the height below which nothing there is seen, and which time round it was worked out. */
  const answers = () => ({
    x: Infinity,
    y: 0,
    z: Infinity,
    round: 0,
    below: new Float32Array(columns * rows),
    worked: new Int32Array(columns * rows),
  });
  /** The answers given now, and those being worked out for a place further on, if `coming`. */
  let [given, next] = [answers(), answers()];
  let coming = false;
  /** The squares asked about lately, and how many of them `next` has. */
  const asked = new Int32Array(columns * rows);
  let [asking, done] = [0, 0];
  /** Which answers were the ones given, counting from the first, when each square was last asked about. */
  const wanted = new Int32Array(columns * rows);
  let turn = KEPT + 1;
  /** How much of its share this frame has left. */
  let left = Infinity;
  /** How far the camera had gone from the place of the answers given when the next were begun: 1 is as far as makes them due. */
  let begun = 0;
  /** Where the camera was last, and whether that is above the ground. */
  const eye = { x: Infinity, y: 0, z: Infinity };
  let above = false;
  const [x1, z1] = [x0 + columns * CELL, z0 + rows * CELL];

  /** The height below which nothing in square `k` can be seen from (`eyeX`, `eyeZ`), nor from up to `top` there. */
  function workOut(k, eyeX, eyeZ, top) {
    const dx = x0 + ((k % columns) + 0.5) * CELL - eyeX;
    const dz = z0 + (Math.floor(k / columns) + 0.5) * CELL - eyeZ;
    const distance = Math.sqrt(dx * dx + dz * dz);
    const [goX, goZ] = [dx / distance, dz / distance];
    let hidden = -Infinity;
    // Along the way there, but not so near the camera or the spot itself that it might lie past them.
    // Further off the hills are looked at less closely: a crest missed only means more is drawn.
    for (let along = CELL * 1.5; along < distance - CELL * 1.5; along += CELL * (1 + along * 0.004)) {
      const x = eyeX + goX * along;
      const z = eyeZ + goZ * along;
      // Past the edge of the squares nothing is known of the ground, so nothing there hides anything.
      if (!(x >= x0 && z >= z0 && x < x1 && z < z1)) continue;
      const ground = low[Math.floor((z - z0) / CELL) * columns + Math.floor((x - x0) / CELL)];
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

  /** Sets out to answer for where the camera is. */
  function begin(answers) {
    Object.assign(answers, eye);
    answers.round++;
  }

  /** The answers now given are others: what nobody has asked about for a while is no longer worked out for the next. */
  function turnOver() {
    turn++;
    let kept = 0;
    for (let i = 0; i < asking; i++) if (turn - wanted[asked[i]] <= KEPT) asked[kept++] = asked[i];
    [asking, done, coming] = [kept, 0, false];
  }

  /**
   * Works out the next answers for the first `count` of the squares asked about, as far as the frame's share goes.
   * Once they are all there, or if they are `due`, they are the ones given.
   */
  function goOn(count, due) {
    const { x, y, z, below, worked, round } = next;
    const until = Math.min(asking, count);
    while (done < until && left > 0) {
      const from = performance.now();
      for (const end = Math.min(until, done + AT_A_TIME); done < end; done++) {
        const k = asked[done];
        below[k] = workOut(k, x, z, y + RISE);
        worked[k] = round;
      }
      left -= performance.now() - from;
    }
    if (done < asking && !due) return;
    [given, next] = [next, given];
    turnOver();
  }

  /** How far the camera is from the place of `answers`: they are due to be worked out afresh at 1, and may be given up to 2. */
  const gone = ({ x, y, z }) => Math.max(Math.hypot(eye.x - x, eye.z - z) / STEP, Math.abs(eye.y - y) / STEP_UP);

  return {
    /** Whether the camera was above the ground when it was last told of: under it, in a tunnel, the ground above hides nothing. */
    above: () => above,
    /** Called with where the camera is, every frame and before anything is asked: the same place again changes none of the answers. */
    lookOver({ x, y, z }) {
      if (x === eye.x && y === eye.y && z === eye.z) {
        // It stands still, or is told of twice in a frame: what there was no time for gets a little more.
        left = Math.max(left, SHARE / 4);
        return;
      }
      // Put somewhere else altogether, everything there is worked out at once, as it is asked about.
      left = gone({ x, y, z }) < 2 ? SHARE : Infinity;
      Object.assign(eye, { x, y, z });
      above = y > terrainHeight(x, z);
      let far = gone(given);
      if (coming && gone(next) < 2) {
        goOn(far >= 2 ? Infinity : Math.ceil((asking * (far - begun)) / (2 - begun)), far >= 2);
        far = gone(given);
      }
      if (far >= 2 || Number.isNaN(far)) {
        // Too far for the last answers: each square is worked out as it is asked about.
        begin(given);
        turnOver();
      } else if (far >= 1 && !coming) {
        begin(next);
        [coming, begun] = [true, far];
      }
    },
    hiddenBelow(x, z) {
      if (!above || !(x >= x0 && z >= z0 && x <= x1 && z <= z1)) return -Infinity;
      const column = Math.min(columns - 1, Math.floor((x - x0) / CELL));
      const k = Math.min(rows - 1, Math.floor((z - z0) / CELL)) * columns + column;
      const { below, worked, round } = given;
      if (wanted[k] !== turn) {
        if (turn - wanted[k] > KEPT) asked[asking++] = k;
        wanted[k] = turn;
      }
      if (worked[k] !== round) {
        if (left <= 0) return -Infinity;
        const from = left < Infinity ? performance.now() : 0;
        below[k] = workOut(k, given.x, given.z, given.y + RISE);
        worked[k] = round;
        if (left < Infinity) left -= performance.now() - from;
      }
      return below[k];
    },
  };
}

/** What the world's own hills hide; made when first asked. */
let own = null;
const world = () => {
  if (!low) survey();
  return (own ??= outlook({ x0: FROM, z0: FROM, columns: ACROSS, rows: ACROSS, low }));
};

/** Called with where the camera is, before asking what the hills hide from it. */
export const lookOverHills = eye => world().lookOver(eye);

/** The height below which nothing at (x, z) can be seen over the ground between it and the camera. */
export const hiddenBelow = (x, z) => world().hiddenBelow(x, z);

/**
 * What the ground hides in a rectangle that may lie past the world's border, for the far lands (see
 * outlook above): surveyed a slice at a time. Also gives `behind(sphere)`, true if the ground hides all
 * that is in a sphere ({ center, radius }) and no higher than its `top`.
 */
export function* outlookOver({ x0, z0, x1, z1 }) {
  const [columns, rows] = [Math.ceil((x1 - x0) / CELL), Math.ceil((z1 - z0) / CELL)];
  const lowest = new Float32Array(columns * rows).fill(Infinity);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      for (let k = 0; k < 25; k++) {
        const h = terrainHeight(x0 + (c + (k % 5) / 4) * CELL, z0 + (r + Math.floor(k / 5) / 4) * CELL);
        if (h < lowest[r * columns + c]) lowest[r * columns + c] = h;
      }
    }
    yield 'outlook';
    if (r % 6 === 5) yield 'outlook';
  }
  const least = new Float32Array(columns * rows).fill(Infinity);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      for (let j = Math.max(0, r - 1); j <= Math.min(rows - 1, r + 1); j++) {
        for (let i = Math.max(0, c - 1); i <= Math.min(columns - 1, c + 1); i++)
          least[r * columns + c] = Math.min(least[r * columns + c], lowest[j * columns + i]);
      }
    }
    yield 'outlook';
  }
  const over = outlook({ x0, z0, columns, rows, low: least });
  return {
    ...over,
    behind({ center, radius, top = center.y + radius }) {
      for (let z = center.z - radius; ; z = Math.min(z + CELL, center.z + radius)) {
        for (let x = center.x - radius; ; x = Math.min(x + CELL, center.x + radius)) {
          if (over.hiddenBelow(x, z) <= top) return false;
          if (x >= center.x + radius) break;
        }
        if (z >= center.z + radius) break;
      }
      return true;
    },
  };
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
  if (!own?.above() || !surveyed(x0, z0) || !surveyed(x1, z1)) return false;
  for (let row = cellAt(z0); row <= cellAt(z1); row++) {
    for (let column = cellAt(x0); column <= cellAt(x1); column++) {
      if (hiddenBelow(FROM + (column + 0.5) * CELL, FROM + (row + 0.5) * CELL) <= high[row * ACROSS + column] + lift)
        return false;
    }
  }
  return true;
}
