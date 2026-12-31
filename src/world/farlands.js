// The far lands, each out past the border of the square the rest of the world lies in, and the
// questions the rest of the world asks about them. Every one turns a point away at once when it is
// nowhere near them, so they cost the rest of the world next to nothing.
//
// A new land:
//   - lay it out in a file here called after its id (as swamp.js is) and add it to FAR_LANDS, by way of OPEN for as
//     long as it isn't finished;
//   - give what builds it to FILLED in farbuild.js, and where its grass is tall, if anywhere, to GRASSED;
//   - give its pass to PLANS in passes.js, without which nothing starts, and what grows there to GROWS in
//     landmarks/passes.js;
//   - give the picture on its signs to PICTURES in landmarks/farways.js, and its name and picture on the map to
//     PLACE_ICONS in ui/mapart.js;
//   - begin the name of every file that builds it, in landmarks/, with its id (swamp.js, swampwild.js): the models a
//     file with any other name asks for are fetched before the game can be played.
// tests/farlands.test.js says which of these is missing. The rest happens by itself: its ground and its models go
// into a pack of its own, which is fetched on the way to it, and none of it is built before that is here, so
// model() (models.js) answers at once in those files as anywhere. A car that gets there before the pack does
// waits for it short of the border (see landwait.js). For a model to go in the land's pack:
//   - ask for it by its name, in quotes, in the land's own files;
//   - and have that word in quotes nowhere else in the game, comments and all, or it is fetched before
//     the game can be played, with the models everything shares: tests/landpacks.test.js lists those that are, and
//     fails on any other. Not in src/dev: the object viewer has every pack.
//   - A file outside the lands' own must not ask for it in any other way, by the key of an object or a name put
//     together as the game runs: it would not be there. The same test finds the first; nothing finds the second.
// Two lands that use the same model each have it. tests/landpacks.test.js also says what is in each pack, and holds
// what is fetched before the game can be played to its size. Restart the dev server after adding a land.
import { CANYONLANDS } from './canyonlands.js';
import { HIGHLANDS } from './highlands.js';
import { BORDER } from './landsite.js';
import { NORTHWOODS } from './northwoods.js';
import { RAINFOREST } from './rainforest.js';
import { SAVANNA } from './savanna.js';
import { SWAMP } from './swamp.js';

export { CANYONLANDS, HIGHLANDS, NORTHWOODS, RAINFOREST, SAVANNA, SWAMP };

/**
 * The lands that can be closed, one that isn't finished yet for one, and whether each is open. A closed one is not in
 * the world at all: no road goes out to it, nothing makes way for that, no sign, map or stop knows of it, and
 * neither what is fetched to begin with nor any pack has anything of it. The other lands stay just as they are.
 * Its files stay too, and their tests are skipped (see testsOf in tests/openland.js). Each is asked for here by its
 * name, OPEN.savanna and never OPEN[id], for a build to see what it can leave out (see closedLands in
 * scripts/landpacks.mjs).
 */
export const OPEN = {
  canyonlands: true,
  savanna: false,
  highlands: false,
};

/**
 * The lands that were there when what grows in the rest of the world was sown. That goes by the ground as it was with
 * the roads to these alone (see heightBeforeEast in terrain.js), so that no land that opens later moves a tree.
 */
export const SETTLED = [SWAMP, RAINFOREST, NORTHWOODS];

/** The lands there are: all but the closed ones. */
export const FAR_LANDS = [
  ...SETTLED,
  ...(OPEN.canyonlands ? [CANYONLANDS] : []),
  ...(OPEN.savanna ? [SAVANNA] : []),
  ...(OPEN.highlands ? [HIGHLANDS] : []),
];

/** True out past the border, where only the far lands have any ground. */
export const pastBorder = (x, z) => x < -BORDER || x > BORDER || z < -BORDER || z > BORDER;

/** The far land whose own ground a point is on, or null: always null inside the border. */
export function farLandAt(x, z) {
  if (!pastBorder(x, z)) return null;
  for (const land of FAR_LANDS) if (land.has(x, z)) return land;
  return null;
}

/** True inside a far land's fence, or on the way to one between its fences, `margin` in from them. */
export const inFarLand = (x, z, margin = 0) => FAR_LANDS.some(land => land.inside(x, z, margin));

/** The road or track of a far land's at a point, if any, `extra` metres wider than it is laid. */
export function farWayAt(x, z, extra = 0) {
  for (const land of FAR_LANDS) {
    const way = land.wayAt(x, z, extra);
    if (way) return way;
  }
  return null;
}

/**
 * True where a road to a far land takes the ground from what the lands it leaves would put there. As
 * elsewhere, what would stand there is still tried, from the same run of random numbers, and then left out.
 */
export const farTakes = (x, z) => besideFarRoad(x, z, 8);

/** True within `room` metres of the middle of a road to a far land. */
export function besideFarRoad(x, z, room) {
  for (const { road } of FAR_LANDS) {
    // Looked at here, as this is asked of every clump of grass that grows on the way, once for each land there is.
    const { x0, x1, z0, z1 } = road.box;
    if (x < x0 - room || x > x1 + room || z < z0 - room || z > z1 + room) continue;
    if (room > 24 ? road.nearest(x, z).distance < room : road.isNear(x, z, room)) return true;
  }
  return false;
}

/** How far a point is from a far land: from its own ground, or from its road where it crosses the border, whichever is nearer. */
export function farFrom(land, x, z) {
  const { box, mouth } = land;
  const toBox = Math.hypot(Math.max(box.x0 - x, 0, x - box.x1), Math.max(box.z0 - z, 0, z - box.z1));
  // Inside the border the mountains along it hide the land but for the gap its road goes through.
  if (!pastBorder(x, z)) return Math.hypot(x - mouth.x, z - mouth.z) + land.winds;
  // Two lands may lie side by side, but the mountains stand between them: from one there is no way to the other, nor a view of it.
  for (const other of FAR_LANDS) if (other !== land && other.has(x, z) && !land.has(x, z)) return Infinity;
  return toBox;
}
