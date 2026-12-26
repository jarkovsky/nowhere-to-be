// The things a player does to a car, as scripts for the proving ground (drivelab.js): over a
// kerb, a log and boulders, through a ford, across a slope, over a crest at speed, along a wall,
// into a wall, a fence and a tree, between two posts, into a parked vehicle and a moving one, with
// a trailer, and in the longest vehicle and the smallest. Each returns the worst of its measures.
import { STEP, drive, hold, labWorld, wall } from './drivelab.js';

const CRUISE = { cruise: true };
const FLAT_OUT = { forward: true };

/** A kerb across the way at z = `at`: the ground beyond it `high` metres higher, its face `run` metres deep. */
const kerb =
  (at, high, run = 0.1) =>
  (x, z) =>
    high * Math.min(1, Math.max(0, (at - z) / run));

/** A log lying across the way at z = `at`, `radius` thick, half sunk into the ground. */
const log = (at, radius) => (x, z) => Math.sqrt(Math.max(0, radius * radius - (z - at) ** 2));

/** A rounded boulder at (bx, bz), `high` metres tall and `wide` across its foot. */
const dome = (bx, bz, high, wide) => (x, z) => {
  const d = Math.hypot(x - bx, z - bz) / (wide / 2);
  return d >= 1 ? 0 : high * Math.sqrt(1 - d * d);
};

/** Stands `name` at (x, 0) facing `heading` in a world of `parts` (see labWorld). */
const start = (name, parts, heading = 0, x = 0) => drive(name, labWorld(parts), { x, z: 0, heading });

/** Half the width of `name` as it is drawn. */
const halfOf = name => start(name, {}).outline.half;

/** Drives on with `input` held for `seconds`, steering to keep the heading `heading`. */
const along = (lab, seconds, input, heading) =>
  lab.run(seconds, (t, state) => ({ ...input, steer: hold(state, heading) }));

export const CASES = {
  /** Square over a kerb as high as a town's, on cruise. */
  kerb(name = 'offroader') {
    const lab = start(name, { height: kerb(-10, 0.12) });
    lab.run(5, CRUISE);
    return lab;
  },
  /** Over the same kerb at an angle, so the wheels meet it one at a time. */
  'kerb aslant'(name = 'offroader') {
    const lab = start(name, { height: kerb(-10, 0.12) }, 0.5);
    lab.run(5, CRUISE);
    return lab;
  },
  /** Over a log lying across a track. */
  log(name = 'offroader') {
    const lab = start(name, { height: log(-10, 0.22), surface: 'track' });
    lab.run(5, CRUISE);
    return lab;
  },
  /** A small boulder under the wheels of one side, which the car climbs. */
  'small boulder'(name = 'offroader') {
    const stone = dome(-1.05, -12, 0.32, 1.6);
    const lab = start(name, {
      height: stone,
      lift: stone,
      obstacles: [{ x: -1.05, z: -12, radius: 0.6, climb: 0.32 }],
      surface: 'grass',
    });
    lab.run(8, CRUISE);
    return lab;
  },
  /** A boulder too tall to climb, met a little off the car's middle. */
  'large boulder'(name = 'offroader') {
    const stone = dome(0.7, -14, 1.5, 3.4);
    const lab = start(name, {
      height: stone,
      lift: stone,
      obstacles: [{ x: 0.7, z: -14, radius: 1.5, climb: 1.5 }],
      surface: 'grass',
    });
    lab.run(6, CRUISE);
    return lab;
  },
  /** Down into a ford half a metre deep and out again. */
  ford(name = 'offroader') {
    const bed = (x, z) => -0.75 * Math.exp(-(((z + 16) / 5) ** 2));
    const lab = start(name, { height: bed, water: (x, z) => Math.max(0, -0.3 - bed(x, z)), surface: 'track' });
    lab.run(9, CRUISE);
    return lab;
  },
  /** Along a hillside that falls away to the right, flat out. */
  'across a slope'(name = 'offroader') {
    const lab = start(name, { height: x => -0.28 * x, surface: 'grass' });
    along(lab, 6, FLAT_OUT, 0);
    return lab;
  },
  /** Up a rise and over its crest flat out, and down the far side. */
  crest(name = 'offroader') {
    const hill = (x, z) => 0.3 * Math.max(0, Math.min(-22 - z, z + 58));
    const lab = start(name, { height: hill });
    lab.run(9, FLAT_OUT);
    return lab;
  },
  /** Into a wall at a shallow angle on cruise, and on along it. */
  'along a wall'(name = 'offroader', angle = 0.26) {
    const lab = start(name, { obstacles: [wall(-6, -30, 0, 80)] }, angle);
    lab.run(7, CRUISE);
    return lab;
  },
  /** The same, flat out and steeper. */
  'into a wall aslant'(name = 'offroader') {
    const lab = start(name, { obstacles: [wall(-8, -30, 0, 80)] }, 0.6);
    lab.run(6, FLAT_OUT);
    return lab;
  },
  /** Nose first into a wall, on cruise, and held against it. */
  'into a wall'(name = 'offroader') {
    const lab = start(name, { obstacles: [wall(0, -16, Math.PI / 2, 40)] });
    lab.run(7, CRUISE);
    return lab;
  },
  /** Nose first into a wall flat out. */
  'into a wall fast'(name = 'offroader') {
    const lab = start(name, { obstacles: [wall(0, -40, Math.PI / 2, 40)] });
    lab.run(8, FLAT_OUT);
    return lab;
  },
  /** Into a thin fence at an angle. */
  fence(name = 'offroader') {
    const lab = start(
      name,
      { obstacles: [{ ax: -30, az: -14, bx: 30, bz: -22, radius: 0.08 }], surface: 'grass' },
      0.3,
    );
    lab.run(7, CRUISE);
    return lab;
  },
  /** A tree trunk met square on the car's middle. */
  tree(name = 'offroader') {
    const lab = start(name, { obstacles: [{ x: 0, z: -14, radius: 0.35 }], surface: 'grass' });
    lab.run(6, CRUISE);
    return lab;
  },
  /** A tree trunk met by the corner of the car. */
  'tree at the corner'(name = 'offroader') {
    // As far to one side as leaves the trunk just inside the line of the car's flank.
    const lab = start(name, { obstacles: [{ x: 0, z: -14, radius: 0.35 }], surface: 'grass' }, 0, halfOf(name) - 0.12);
    lab.run(6, CRUISE);
    return lab;
  },
  /** Between two posts too close together to pass. */
  'narrow gap'(name = 'offroader') {
    const half = 0.9;
    const posts = [-1, 1].map(side => ({ x: side * (half + 0.3) + 0.25, z: -14, radius: 0.3 }));
    const lab = start(name, { obstacles: posts, surface: 'grass' });
    lab.run(7, CRUISE);
    return lab;
  },
  /** Between two posts just far enough apart, a little off the middle. */
  gap(name = 'offroader') {
    const half = halfOf(name) + 0.2;
    const posts = [-1, 1].map(side => ({ x: side * (half + 0.3) + 0.3, z: -14, radius: 0.3 }));
    const lab = start(name, { obstacles: posts, surface: 'grass' });
    lab.run(7, CRUISE);
    return lab;
  },
  /** Into the side of a vehicle standing across the way. */
  'parked vehicle'(name = 'offroader') {
    const parked = [-1.4, 0, 1.4].map(d => ({ x: 1.2 + d, z: -14, radius: 1.1 }));
    const lab = start(name, { obstacles: [], dynamic: parked, surface: 'gravel' }, -0.2);
    lab.run(6, CRUISE);
    return lab;
  },
  /** Into a vehicle coming the other way a little to one side. */
  'moving vehicle'(name = 'offroader') {
    const other = [-1.2, 1.2].map(d => ({ x: 1.3, z: -40 + d, radius: 1.1 }));
    const lab = start(name, { obstacles: [], dynamic: other, surface: 'gravel' });
    lab.run(7, () => {
      for (const circle of other) circle.z += 5 * STEP;
      return CRUISE;
    });
    return lab;
  },
  /** The lorry and its trailer round a post on the inside of a tight turn. */
  trailer() {
    const lab = start('lorry', { obstacles: [{ x: -4.2, z: -12, radius: 0.4 }], surface: 'road' });
    lab.run(3.2, CRUISE);
    lab.run(7, { cruise: true, left: true });
    return lab;
  },
};

/** The measures of every case, for the vehicle `name` where the case takes one. */
export function measureAll(name = 'offroader', only = null) {
  const rows = {};
  for (const [title, run] of Object.entries(CASES)) {
    if (only && !only.includes(title)) continue;
    if (title === 'trailer' && name !== 'offroader') continue;
    rows[title] = { ...run(name).worst };
  }
  return rows;
}
