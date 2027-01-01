// Where the life in the mountains goes (see MOUNTAINS in layout.js for the lie of the land): the
// big hut at the end of the road and the small one out on the plateau, the chair lift's stations
// and pylons, what stands on the summit's top, the climbers' line up the frozen waterfall and the
// pool at its foot, the fishing hut on the lake's ice, the small things on the way, and where the
// animals live. All of it is worked out from the land's own sites and kept clear of its ways, and
// the land's own trees and rocks keep clear of it (see ALPINE_CLEARINGS).
import { MOUNTAINS, TRACKS } from './layout.js';
import { terrainHeight } from './terrain.js';

const M = MOUNTAINS;
const track = id => TRACKS.find(t => t.id === id).path;

/** A frame at (x, z) whose own +Z faces along `rotation` (as a model's): `at(lx, lz)` is the world point. */
export function frameOf(x, z, rotation) {
  const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
  return {
    x,
    z,
    rotation,
    at: (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos }),
  };
}

/**
 * The big hut: an old mountain hotel, a stone house with a wing of logs, across the back of the level site at
 * the end of the road, its long front to the north, where the yard is wide enough for a lorry to
 * turn. `length` along its front and `depth` back from it are its walls; its own +Z is its front.
 * The terrace is at its west end, the snowcat and the supply sledge at its east end, and the
 * yard's circle is the ground in front of it a lorry turns round in.
 */
export const HOTEL = (() => {
  const { hut } = M;
  const [length, depth] = [23, 10.6];
  const frame = frameOf(hut.x, hut.z + 12.1, hut.rotation);
  return {
    ...frame,
    length,
    depth,
    /** The terrace, as a box in the hut's own frame: from `x0` to `x1` along it, `z0` to `z1` out from its middle. */
    terrace: { x0: length / 2, x1: length / 2 + 7.5, z0: -1.1, z1: depth / 2 + 0.3, height: 0.7 },
    /** The snowcat, parked against the east wall facing out over the yard, and the sledge behind it. */
    snowcat: { lx: -length / 2 - 1.95, lz: 1.6 },
    sledge: { lx: -length / 2 - 1.95, lz: -3.2 },
    /** Where the dog lies, on the step before the door. */
    dog: { lx: 8.75, lz: depth / 2 + 0.8 },
    yard: { x: hut.x, z: hut.z - 9, radius: 13 },
  };
})();

/**
 * The small hut out on the plateau, where the way to the mines leaves it: a refuge of stone and
 * timber standing back from the crossing of the tracks, its door towards them.
 */
export const REFUGE = (() => {
  const { hut2 } = M;
  const [x, z] = [hut2.x - 16, hut2.z - 14];
  return { ...frameOf(x, z, Math.atan2(0.55, 0.84)), width: 6.4, depth: 5.2 };
})();

/**
 * The chair lift, straight from its station beside the hut up to its station on a shoulder under
 * the north-west ridge. `along` is the way up the line and `across` to the right of it; the cable
 * runs round a wheel at each station, up one side and down the other, `gauge` metres apart. Each
 * pylon stands `d` metres up the line, clear of the tracks it crosses, the cable `height` metres
 * over the ground at its arms; at the stations it is `station` metres up.
 */
export const LIFT = (() => {
  const { bottom, top } = M.lift;
  const length = Math.hypot(top.x - bottom.x, top.z - bottom.z);
  const along = { x: (top.x - bottom.x) / length, z: (top.z - bottom.z) / length };
  /** To the left going up, as a model's own +X is when it faces up the line. */
  const side = { x: along.z, z: -along.x };
  /** The point `d` metres up the line from the bottom wheel and `s` to the left of it. */
  const at = (d, s = 0) => ({ x: bottom.x + along.x * d + side.x * s, z: bottom.z + along.z * d + side.z * s });
  const pylons = [
    [24, 9.6],
    [68, 9.6],
    [100, 9.6],
    [158, 9.6],
    [200, 9.6],
    [241, 10],
  ].map(([d, height]) => ({ ...at(d), d, height }));
  const gauge = 4.6;
  const station = 4.4;
  let supports = null;
  /** How high the cable runs `d` metres up the line, sagging a little between its supports. */
  const cableY = d => {
    supports ??= [
      { d: 0, y: terrainHeight(bottom.x, bottom.z) + station },
      ...pylons.map(p => ({ d: p.d, y: terrainHeight(p.x, p.z) + p.height })),
      { d: length, y: terrainHeight(top.x, top.z) + station },
    ];
    const clamped = Math.max(0, Math.min(length, d));
    let k = 0;
    while (k < supports.length - 2 && supports[k + 1].d < clamped) k++;
    const [a, b] = [supports[k], supports[k + 1]];
    const t = (clamped - a.d) / (b.d - a.d);
    return a.y + (b.y - a.y) * t - (b.d - a.d) * 0.025 * 4 * t * (1 - t);
  };
  return {
    bottom,
    top,
    length,
    along,
    side,
    at,
    /** The heading a model turns to face up the line. */
    rotation: Math.atan2(along.x, along.z),
    /** The two lines of cable, up on the right and down on the left, `gauge` apart round a wheel at each end. */
    gauge,
    /** How high the cable runs round the wheels in the stations. */
    station,
    pylons,
    cableY,
    /** How far below the cable a chair's seat hangs. */
    drop: 2.45,
    /** The chairs' spacing along the cable, as near as fits round it, and how fast it runs by day. */
    spacing: 15,
    speed: 2.2,
    /** How far up the line from each station its building, and the boarding there, reaches. */
    reach: { bottom: 9.5, top: 14.6 },
  };
})();

/**
 * The summit's level top, in its own frame of world axes from the middle of the top: the round
 * chapel to the west, the weather station to the east with its mast and its white screen, and
 * between them, looking out over the plateau, a cairn with a bench beside it. The middle and the
 * north, where the track comes up, are left open to turn round in.
 */
export const SUMMIT_TOP = (() => {
  const { summit } = M;
  const spot = (dx, dz) => ({ x: summit.x + dx, z: summit.z + dz });
  return {
    y: summit.top,
    chapel: { ...spot(-13, 6), radius: 2.9 },
    station: { ...spot(6, 6), halfX: 2.6, halfZ: 2, rotation: 0 },
    cairn: { ...spot(-3, 11), radius: 0.95 },
    /** Where a car turns round on the top. */
    open: { ...spot(-2, -6), radius: 11 },
  };
})();

/**
 * The frozen waterfall's foot and the climbers on it, in the waterfall's own frame: `back` metres
 * up into the wall from where it stands, `across` to its right. The pool lies on the level ground
 * in front of the heap of ice, and a frozen stream runs from it down to the lake's shore.
 */
export const ICEFALL = (() => {
  const { icefall, lake, local, offLake } = M;
  const [ux, uz] = [-Math.sin(icefall.rotation), -Math.cos(icefall.rotation)];
  const [rx, rz] = [-uz, ux];
  const at = (back, across) => ({ x: icefall.x + ux * back + rx * across, z: icefall.z + uz * back + rz * across });
  // The stream: from the pool down the gentle ground to the shore, wandering a little.
  const stream = [];
  for (let back = -16; ; back -= 2) {
    const p = at(back, Math.sin(back / 5) * 1.6);
    const { a, c } = local(p.x, p.z);
    stream.push(p);
    if (offLake(a, c) < -1.5) break;
  }
  return {
    ...icefall,
    at,
    up: { x: ux, z: uz },
    right: { x: rx, z: rz },
    pool: { ...at(-13.5, 0.5), radius: 3.6 },
    stream,
    lake,
  };
})();

/**
 * The lake's ice: a fishing hut out on it south of the middle, with its hole and a stool, and the
 * loops a skater left.
 */
export const ICE_HUT = (() => {
  const { lake, spot } = M;
  const p = spot(lake.a - 16, lake.c + 24);
  const frame = frameOf(p.x, p.z, 0.5);
  // The hole is just outside its door, the stool beside it; the solid box takes in both.
  return { ...frame, halfX: 1.2, halfZ: 1.4, hole: frame.at(-0.45, 2.35), stool: frame.at(0.45, 2.45) };
})();
export const SKATING = (() => {
  const { lake, spot } = M;
  return [
    { ...spot(lake.a + 8, lake.c - 14), rx: 7, rz: 4.5, turn: 0.3 },
    { ...spot(lake.a + 6, lake.c - 1), rx: 6, rz: 4, turn: -0.5 },
    { ...spot(lake.a - 4, lake.c + 6), rx: 9, rz: 5, turn: 0.9 },
  ];
})();

/** A spot `off` metres to the right of `path` at `s` (to the left if negative). */
const beside = (path, s, off) => path.offset(s, off);

/**
 * The small things on the way: a wayside shrine by the road on the plateau, a signpost of pictures
 * where the way to the mines leaves the road (the hut and the lift one way, the mines the other)
 * and another where the tracks leave the hut's yard (the summit and the lake), and a snowed-in hay
 * barn on the flat beside the way to the mines.
 */
export const WAYSIDE = (() => {
  const { road, pass, hut } = M;
  const mine = track('mtn-mine');
  return {
    shrine: { ...beside(road, pass.s + 26, 7.6), facing: road.at(pass.s + 26) },
    passSign: { ...beside(mine, 8, -6.5) },
    hutSign: { x: hut.x - 17, z: hut.z - 8 },
    barn: (() => {
      const p = beside(mine, 156, -19);
      const q = mine.at(156);
      // Its long side along the way, its doors towards it.
      return { ...p, rotation: Math.atan2(q.x - p.x, q.z - p.z), width: 7, depth: 5 };
    })(),
  };
})();

/**
 * Where the animals live: ibex on the rocks of the summit's east flank, chamois on a ledge high on
 * the cirque's north wall, snow hares out on the plateau by the way to the lookout, a pair of
 * ptarmigan by the way to the mines, a fox mousing on the plateau, and a golden eagle circling
 * over the lot. Each is where it can be seen from a track and keeps off every way.
 */
export const ALPINE_WILD = (() => {
  const { summit, lake, at } = M;
  const lookout = track('mtn-lookout');
  const mine = track('mtn-mine');
  // The ledge: on the wall above the north shore, a little more than 15 m above the track there,
  // running along the wall at right angles to the way out to the lake.
  const ledge = (() => {
    const direction = { a: Math.sin(1.4), c: Math.cos(1.4) };
    const reach = 1 / Math.hypot(direction.a / lake.across, direction.c / lake.along) + 40;
    const [x, z] = at(lake.a + direction.a * reach, lake.c + direction.c * reach);
    return { x, z, out: { x: -direction.c, z: direction.a }, length: 9 };
  })();
  return {
    ibex: { x: summit.x + 35, z: summit.z, radius: 10, count: 6, young: 2 },
    chamois: { ledge, count: 3 },
    hares: [{ ...beside(lookout, 86, 24) }, { ...beside(lookout, 98, 30) }, { ...beside(lookout, 112, 21) }],
    ptarmigan: { ...beside(mine, 128, -15) },
    fox: { ...beside(lookout, 152, -24), reach: 9 },
    // Over the lift and the plateau, high enough to clear the ridges round, low enough to be seen from the tracks.
    eagle: { x: -230, z: -1310, radius: 70, y: 212 },
  };
})();

/** The chamois' ledge, with the height of its top, which stands a little out from the wall. */
export function chamoisLedge() {
  const { ledge } = ALPINE_WILD.chamois;
  return { ...ledge, y: terrainHeight(ledge.x, ledge.z) + 0.55 };
}

/**
 * Circles the land's own trees and rocks keep out of (see mountainsIsClear in mountains.js), so
 * that nothing they put down stands in or by what is built here: each reaches far enough past what
 * stands in it that a boulder at its edge still leaves room to drive between.
 */
export const ALPINE_CLEARINGS = [
  { x: HOTEL.x, z: HOTEL.z, r: 26 },
  { x: REFUGE.x, z: REFUGE.z, r: 15 },
  ...LIFT.pylons.map(({ x, z }) => ({ x, z, r: 10 })),
  { ...WAYSIDE.shrine, r: 10 },
  { ...WAYSIDE.passSign, r: 10 },
  { ...WAYSIDE.hutSign, r: 10 },
  { x: WAYSIDE.barn.x, z: WAYSIDE.barn.z, r: 15 },
  { x: ICEFALL.pool.x, z: ICEFALL.pool.z, r: 12 },
  ...ICEFALL.stream.map(({ x, z }) => ({ x, z, r: 4 })),
  { x: ALPINE_WILD.ibex.x, z: ALPINE_WILD.ibex.z, r: ALPINE_WILD.ibex.radius + 6 },
  ...ALPINE_WILD.hares.map(({ x, z }) => ({ x, z, r: 6 })),
  { ...ALPINE_WILD.fox, r: ALPINE_WILD.fox.reach + 4 },
];
