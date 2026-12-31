// A camp out in the wild that puts itself up for whoever stops there. A car that has stood still by it for a
// moment has the awning drawn out over it, its legs let down, the chairs opened and the lid of the box kitchen
// lifted; then the fire takes, and the lamps on the line come on one after another. All of it stays while the car is
// about, and once it has gone everything is put away again, the last first. Pure logic, independent of
// rendering; world/landmarks/overland.js draws it.
import { smoothstep } from './math.js';

/** How near the car must stand, how slowly it may still be rolling, and for how long, in metres, m/s and seconds. */
export const BY = 10;
const STILL = 0.6;
const SETTLED = 0.5;
/** How far off the car has gone when the camp begins to be put away, and when nobody would see it done. */
export const GONE = 38;
export const FORGOTTEN = 130;
/** How long the help keeps the car there (see world/stops.js), before it goes on by itself on cruise, in seconds. */
export const STAYS = 18;
/** Putting it away goes this much faster than putting it up. */
const AWAY = 1.5;

/** When each part of it begins and is done, in seconds from the first. */
export const PARTS = {
  awning: [0, 3.4],
  legs: [2.6, 4.2],
  chairs: [3.6, 5.2],
  kitchen: [4.2, 5.8],
  fire: [5.2, 8.4],
  lamps: [5.6, 8.8],
};
export const WHOLE = Math.max(...Object.values(PARTS).map(([, done]) => done));

export const createCamp = () => ({
  /** How far it has been put up, in seconds of the whole of it. */
  time: 0,
  /** How long the car has stood still by it. */
  still: 0,
  /** Whether it is wanted. */
  wanted: false,
});

/** Moves the camp on by `dt` seconds with the car `away` metres off going at `speed`. */
export function stepCamp(camp, dt, away, speed) {
  camp.still = away < BY && Math.abs(speed) < STILL ? camp.still + dt : 0;
  if (camp.still > SETTLED) camp.wanted = true;
  else if (away > GONE) camp.wanted = false;
  if (away > FORGOTTEN) camp.time = 0;
  else camp.time = Math.max(0, Math.min(WHOLE, camp.time + (camp.wanted ? dt : -dt * AWAY)));
}

/** How far a part of it is put up, from 0 to 1. */
export const partOf = (camp, part) => smoothstep(camp.time, ...PARTS[part]);

/** How bright the lamp numbered `index` of `count` on the line is, from 0 to 1: they come on one after another. */
export function lampOf(camp, index, count) {
  const [from, to] = PARTS.lamps;
  const each = (to - from) / (count + 1);
  return smoothstep(camp.time, from + index * each, from + (index + 2) * each);
}
