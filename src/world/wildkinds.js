// The quieter wild animals, one kind after another (see critters.js, forestcritters.js and gorgecritters.js): each
// kind has a place, and is made once the models it is drawn with are here. Those in sight of where the game starts
// have theirs in the first file. The others' come in packs after it, a pack for each kind (see wildcensus.js and
// placepacks.js), sent for in the order the car is near them: until then that kind is not there.
import { onceHere } from './latecomers.js';
import { SPAWN } from './layout.js';
import { placePacks } from './placepacks.js';

/** The id of the pack that the models of the kind `name` of wild animal, of the set `set`, come in. */
export const wildPack = (set, name) => `wild-${set}-${name}`;
/** How far off one of them is seen, in metres, and a margin for the time its pack takes to come. */
const SEEN = 240;
const SOON = 500;

const gapTo = ({ at }, { x, z }) => Math.min(...at.map(place => Math.hypot(place.x - x, place.z - z)));

/** Whether the animals of `kind` may be seen from where the game starts: they are made at once. */
export const metAtOnce = kind => gapTo(kind, SPAWN) < SEEN;

/**
 * Makes the animals of `kinds` in `scene`, and has them as one. Each of `kinds`, by its name, has `at`, the places it is
 * to be met ([{ x, z }]), and `make(scene)`, which asks for its models before it puts anything in the scene, and gives
 * back `update(dt, player, night)`, `getState()` and, if it minds the horn, `hearHorn(x, z)`.
 */
export function createKinds(scene, kinds) {
  const here = {};
  for (const [name, kind] of Object.entries(kinds)) {
    const join = made => (here[name] = made);
    if (metAtOnce(kind)) join(kind.make(scene));
    else onceHere(() => kind.make(scene), join);
  }
  return {
    /** What the animals do at a honk. Returns the calls they make back, as { call, x, z }. */
    hearHorn: (x, z) => Object.values(here).flatMap(kind => kind.hearHorn?.(x, z) ?? []),
    update(dt, player, night = 0) {
      for (const name in here) here[name].update(dt, player, night);
    },
    /** What each is doing, by name: null for one that is still to come. */
    getState: () => Object.fromEntries(Object.keys(kinds).map(name => [name, here[name]?.getState() ?? null])),
  };
}

/**
 * The packs of the animals of several `sets` of kinds, by their names, for what is sent for next (see `want` in
 * placepacks.js): `near(at)` gives those of the ones the car is by or soon may be, and `rest(at)` the others',
 * nearest first.
 */
export function wildPacks(sets) {
  const waiting = Object.entries(sets)
    .flatMap(([set, kinds]) =>
      Object.entries(kinds).map(([name, kind]) => [kind, placePacks.named([wildPack(set, name)])]),
    )
    .filter(([, needs]) => needs.length);
  const sorted = at =>
    waiting.map(([kind, needs]) => ({ needs, gap: gapTo(kind, at) })).sort((one, other) => one.gap - other.gap);
  return {
    near: at => sorted(at).filter(({ gap }) => gap < SOON),
    rest: at => sorted(at).filter(({ gap }) => gap >= SOON),
  };
}
