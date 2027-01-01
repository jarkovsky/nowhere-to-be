// Where everything in the valley is. Pure data, so tests and the renderer
// agree on the same coordinates. +X is east, +Z is south, heights are metres.
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../core/math.js';
import { GORGE_HULL, HULL, RAMP } from '../core/ferry.js';
import { createPath, headingOf } from './path.js';
import { localFrame } from './build.js';
import { beachPlan } from './beachplan.js';
import { layFrozenSea } from './frozensea.js';
import { BORDER } from './landsite.js';
import { FAR_LANDS, farLandAt, inFarLand } from './farlands.js';

/**
 * The far lands, out past the border of the square the rest of the world lies in: each has a file of
 * its own for its site, its ways and its ground.
 */
export { CANYONLANDS, FAR_LANDS, HIGHLANDS, NORTHWOODS, RAINFOREST, SAVANNA, SWAMP } from './farlands.js';

export const WORLD_SIZE = 3600;
/** The fence: the car can't drive further from the centre than this. */
export const VALLEY_RADIUS = 1000;
/** The first fence line. Inside it is the valley; between it and the second are the uplands. */
export const UPLANDS_RADIUS = 355;
/** The second fence line. Between it and the fence are the outlands. */
export const OUTLANDS_RADIUS = 680;

export const LAKE = { x: 93, z: -54, rx: 61, rz: 44, level: -2.2 };

export const ROAD_HALF_WIDTH = 4.4;

/** Rounded hills that break up the valley floor. */
export const KNOLLS = [
  { x: 100, z: 188, radius: 30, height: 17 },
  { x: -118, z: 186, radius: 26, height: 11 },
  { x: 226, z: 138, radius: 30, height: 13 },
];

/** A rounded summit in the northern hills (after Šerlich in the Orlické hory), with a mountain hut on top. */
export const SERLICH = { x: 150, z: -236, radius: 60, height: 16 };

/** The highest summit in the uplands (after Velká Deštná), snowy on top, with a lookout tower. */
export const SUMMIT = { x: -292, z: -330, radius: 72, height: 46 };

/** Rounded hills out in the uplands, and a rocky peak among the northern crags. */
export const UPLAND_HILLS = [
  { x: 420, z: 40, radius: 52, height: 20 },
  { x: -262, z: 338, radius: 62, height: 24 },
  { x: 40, z: 452, radius: 46, height: 16 },
  { x: -446, z: -40, radius: 56, height: 22 },
  { x: 236, z: -404, radius: 58, height: 38 },
];

/** Farmland in a broad pass to the south-east, flattened for fields. The rows run along its local Z. */
export const FIELDS = { x: 262, z: 318, radius: 95, rotation: 0.85 };

/** A point given in the farmland's own frame: `lx` across the rows, `lz` along them. */
export const fieldPoint = localFrame(FIELDS.x, FIELDS.z, FIELDS.rotation);

/** The fields, in the farmland's frame. The tractors work `plough` and `mow`, the combine `wheat`. */
export const FIELD_PLOTS = {
  plough: { x0: -62, x1: -4, z0: -6, z1: 70 },
  mow: { x0: 7, x1: 63, z0: -6, z1: 70 },
  rapeseed: { x0: -62, x1: -26, z0: -52, z1: -14 },
  wheat: { x0: 21, x1: 63, z0: -56, z1: -14 },
  young: { x0: -62, x1: 63, z0: 76, z1: 90 },
};

/** A flat-topped hill out to the west. */
export const MESA = { x: -262, z: 30, top: 26, edge: 62, height: 13 };

/** The main trail, a loop around the valley floor. */
export const ROAD = createPath(
  [
    [-12, 104],
    [34, 110],
    [78, 102],
    [112, 80],
    [130, 46],
    [146, 14],
    [170, -16],
    [184, -52],
    [175, -90],
    [138, -116],
    [88, -122],
    [40, -110],
    [-10, -120],
    [-50, -128],
    [-86, -118],
    [-116, -98],
    [-146, -70],
    [-174, -40],
    [-186, -6],
    [-174, 22],
    [-146, 42],
    [-110, 56],
    [-78, 74],
    [-46, 92],
  ],
  { closed: true },
);

/**
 * The upland road: a paved ring round the uplands, given as its distance from the
 * centre every 15 degrees, starting due east and turning towards the south (+Z).
 * It swings in on the east side to leave room for the airfield.
 */
const RING_RADII = [
  495, 500, 540, 590, 600, 600, 592, 590, 595, 600, 597, 590, 586, 585, 590, 600, 605, 600, 595, 595, 592, 585, 560,
  520,
];

/**
 * A road's distance from the centre at any angle (radians, as from Math.atan2(z, x)), from
 * `radii` given at even steps round from due east: a periodic Catmull-Rom spline through them.
 */
function radiusAround(radii) {
  const n = radii.length;
  return angle => {
    const u = ((((angle / (Math.PI * 2)) * n) % n) + n) % n;
    const i = Math.floor(u);
    const t = u - i;
    const p0 = radii[(i + n - 1) % n];
    const p1 = radii[i];
    const p2 = radii[(i + 1) % n];
    const p3 = radii[(i + 2) % n];
    return (
      0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
    );
  };
}

/** A closed road all the way round the centre, `radius(angle)` out from it. */
function roadAround(radius, points) {
  return createPath(
    Array.from({ length: points }, (_, i) => {
      const angle = (i / points) * Math.PI * 2;
      return [Math.cos(angle) * radius(angle), Math.sin(angle) * radius(angle)];
    }),
    { closed: true },
  );
}

/** How far from the centre the upland road runs at an angle. */
export const ringRadius = radiusAround(RING_RADII);

export const RING_ROAD = roadAround(ringRadius, 180);

// --- The outlands ------------------------------------------------------------------
// Between the second fence line and the fence. A gravel road runs all the way round, with
// roads out to it from the upland road. What lies out here is kept in lists that the
// terrain, the scenery and the builders all read, so another river, rocky hill or farm is
// a matter of adding an entry.

/** A point `r` metres from the centre at an angle in degrees (0 is due east, 90 due south). */
export function polar(degrees, r) {
  const angle = (degrees * Math.PI) / 180;
  return [Math.cos(angle) * r, Math.sin(angle) * r];
}

/**
 * The outer road, every 15 degrees from due east. It swings in round the head of the fjord
 * in the north-west and past the foot of the rocky hill in the east.
 */
const OUTER_RADII = [
  790, 815, 840, 845, 850, 855, 858, 860, 855, 848, 840, 830, 822, 815, 805, 748, 800, 830, 835, 815, 815, 800, 790,
  770,
];

/** How far from the centre the outer road runs at an angle. */
export const outerRadius = radiusAround(OUTER_RADII);

export const OUTER_ROAD = roadAround(outerRadius, 240);

/** A point on the outer road at an angle in degrees. */
export const outerPoint = degrees => polar(degrees, outerRadius((degrees * Math.PI) / 180));

/** A point on the upland road at an angle in degrees (0 is due east, 90 due south). */
const ringPoint = degrees => polar(degrees, ringRadius((degrees * Math.PI) / 180));

/** Half the width of the gravel roads. */
export const GRAVEL_HALF_WIDTH = 3.4;

/** Gravel roads from the upland road out to the outer road. */
export const CONNECTORS = [
  { id: 'west', path: createPath([ringPoint(176), polar(176.5, 660), polar(177.5, 760), outerPoint(178)]) },
  { id: 'south', path: createPath([ringPoint(84), polar(84, 660), polar(83, 760), outerPoint(84)]) },
  { id: 'north', path: createPath([ringPoint(338), polar(336, 610), polar(330, 690), outerPoint(324)]) },
];

/**
 * The valley's own gravel roads: the outer road and the roads out to it. The valley's trees,
 * rocks and grass are kept off these and no others (see placing.js), so a road laid since
 * moves none of them.
 */
export const VALLEY_GRAVEL = [OUTER_ROAD, ...CONNECTORS.map(connector => connector.path)];

// --- The lakeland ----------------------------------------------------------------------
// A land of its own beyond the fence in the south-east, through a gap in the mountains: a lake in
// a bowl, with a bench of higher ground round it and mountains all about. A gravel road leaves
// the outer road, goes over the pass and across a gorge on a stone bridge, and comes down to the
// shore. From there a track runs out over the water on a long plank causeway to an island with a
// ruined castle on it, on over a timber bridge to a headland on the far shore, round by the far
// shore, through the shallows of the narrows where a small tarn joins the lake, and back along
// the near shore. A rough track goes down into the gorge and along its stream, under the bridge,
// and another climbs a crag above the lake. (After the valley of the Divoká Orlice below the
// Orlické hory: the gorge and its stone bridge at Zemská brána, the lake at Pastviny and the
// castle at Litice.)
//
// Places in it are given as [a, c]: `a` metres on from its middle, straight away from the valley,
// and `c` metres to the right of that.

export const LAKELAND = (() => {
  const bearing = (55 * Math.PI) / 180;
  const [x, z] = polar(55, 1390);
  const [ux, uz] = [Math.cos(bearing), Math.sin(bearing)];
  const at = (a, c) => [x + a * ux - c * uz, z + a * uz + c * ux];
  const spot = (a, c) => ({ x: at(a, c)[0], z: at(a, c)[1] });
  const local = (px, pz) => ({ a: (px - x) * ux + (pz - z) * uz, c: -(px - x) * uz + (pz - z) * ux });
  const here = ({ x: px, z: pz }) => Object.values(local(px, pz));

  /** The lake: a broad oval, and a small round tarn off its right-hand end, joined by the narrows. */
  const lake = { a: 60, c: -20, along: 170, across: 150 };
  const tarn = { a: 45, c: 200, radius: 72 };
  /** The narrows between them: a strait this far across, from the one water to the other. */
  const narrows = { a: 50, from: 95, to: 150, half: 27 };
  /** The headland that reaches out from the far shore towards the island, and the island. */
  const headland = { from: [246, -30], to: [142, -26], root: 30, tip: 11 };
  const island = { a: 30, c: -42, radius: 46 };

  /**
   * About how far outside an oval a point is, in metres: negative inside it. The oval bulges
   * into a few bays and draws in to points between them.
   */
  const oval = (a, c, { a: a0, c: c0, along, across }) => {
    const [da, dc] = [a - a0, c - c0];
    const turn = Math.atan2(dc / across, da / along);
    const bays =
      1 + 0.09 * Math.sin(3 * turn + 0.4) + 0.06 * Math.sin(5 * turn + 2.3) + 0.03 * Math.sin(8 * turn + 4.1);
    const k = Math.hypot(da / along, dc / across) / bays;
    return k < 1e-6 ? -Math.min(along, across) : ((k - 1) * k * bays) / Math.hypot(da / along ** 2, dc / across ** 2);
  };
  /** The lesser of two distances, rounded off where they meet over `k` metres. */
  const rounded = (p, q, k) => {
    const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (q - p)) / k));
    return q + (p - q) * h - k * h * (1 - h);
  };
  /** How far inside the headland a point is: it is broad where it leaves the shore and narrows to its tip. */
  const onHeadland = (a, c) => {
    const [[a0, c0], [a1, c1]] = [headland.from, headland.to];
    const [da, dc] = [a1 - a0, c1 - c0];
    const t = Math.max(0, Math.min(1, ((a - a0) * da + (c - c0) * dc) / (da * da + dc * dc)));
    const wide = headland.root + (headland.tip - headland.root) * t + 3 * Math.sin(t * 9 + (c > c0 ? 1 : 4));
    return wide - Math.hypot(a - a0 - da * t, c - c0 - dc * t);
  };
  /** How far inside the island's shore a point is: more than nothing on the island. Its shore goes in and out by where it faces. */
  const onIsland = (a, c) => {
    const turn = Math.atan2(c - island.c, a - island.a);
    const reach = island.radius * (1 + 0.1 * Math.sin(3 * turn + 1) + 0.06 * Math.sin(5 * turn));
    return reach - Math.hypot(a - island.a, c - island.c);
  };
  /**
   * How far a point is from the water's edge, in metres: more than nothing on dry land, less in
   * the water. The shore wanders in and out a little all the way round.
   */
  const ashoreAt = (a, c) => {
    const wander = 4.5 * Math.sin(a / 23 + 1.3) * Math.sin(c / 29 + 2.1) + 2.5 * Math.sin((a + c) / 13 + 0.4);
    const strait = Math.hypot(a - narrows.a, c - Math.max(narrows.from, Math.min(narrows.to, c))) - narrows.half;
    const open = rounded(oval(a, c, lake), Math.hypot(a - tarn.a, c - tarn.c) - tarn.radius, 14);
    const water = rounded(open, strait, 10) + wander;
    return Math.max(water, onHeadland(a, c), onIsland(a, c));
  };
  const ashore = (px, pz) => {
    const { a, c } = local(px, pz);
    return ashoreAt(a, c);
  };

  /** The gravel road: off the outer road, over the pass and the gorge, and down to the square by the shore. */
  const join = OUTER_ROAD.nearest(...polar(56.5, 850)).sample;
  const square = [-88, -112];
  const road = createPath([
    [join.x, join.z],
    polar(56.5, 905),
    polar(56.5, 955),
    at(-390, 26),
    at(-335, 18),
    at(-290, 6),
    at(-252, -8),
    at(-214, -25),
    at(-180, -42),
    at(-152, -64),
    at(-124, -86),
    at(-100, -104),
    at(...square),
  ]);

  /**
   * The stream that feeds the lake: from the foot of a waterfall under the mountain wall, down
   * its winding gorge and under the road, to a few metres out from the shore.
   */
  const beck = (() => {
    const line = createPath(
      [
        [-256, -288],
        [-250, -262],
        [-268, -215],
        [-246, -160],
        [-250, -105],
        [-226, -62],
        [-214, -25],
        [-198, 10],
        [-160, 34],
        [-124, 66],
        [-86, 64],
        [-52, 60],
      ].map(([a, c]) => at(a, c)),
    );
    const mouth = line.samples.find(p => ashore(p.x, p.z) < 0).s;
    const points = [];
    for (let s = 0; s < mouth + 8; s += 12) points.push([line.at(s).x, line.at(s).z]);
    return [...points, [line.at(mouth + 8).x, line.at(mouth + 8).z]];
  })();
  // The stream's own path, as the river made from these points has it (see RIVERS).
  const stream = createPath(beck, { spacing: 1.5 });
  /** How far down the stream the lake's edge is, and the bridge that carries the road over it. */
  const mouth = stream.length - 8;
  const under = closestApproach(road, stream).along;
  /** A point `s` metres down the stream and `side` metres to the right of it, as [a, c]. */
  const beside = (s, side) => here(stream.offset(s, side));

  /**
   * The track up the gorge, from the shore track where that fords the beck: up the floor of the
   * gorge beside the stream, through it and under the road's bridge, through it again, and on to
   * the pool under the waterfall. `confluence` is how far down the stream the side ravine comes in.
   */
  const confluence = under - 92;
  const fords = [under + 36, 112];
  const gorge = [
    beside(mouth - 17, -13),
    beside(mouth - 36, -7),
    ...[mouth - 58, mouth - 84, fords[0] + 9].map(s => beside(s, -6)),
    ...[fords[0] - 9, under + 12, under - 4, under - 22, under - 42, under - 66, confluence].map(s => beside(s, 6)),
    ...[confluence - 24, confluence - 44, fords[1] + 9].map(s => beside(s, 6)),
    ...[fords[1] - 9, 82, 61, 40].map(s => beside(s, -6)),
    beside(20, -3),
  ];
  /** The track down the side ravine: off the road before the bridge, round and down to the floor of the gorge. */
  const leave = here(road.nearest(...at(-305, 10)).sample);
  const meet = beside(confluence, 6);
  const ravine = [leave, [-332, -22], [-350, -62], [-340, -100], [-312, -112], [-284, -110], meet];

  /**
   * The track round the lake, from the square: out over the water to the island and round the
   * castle's knoll, over the bridge to the headland, along the far shore, through the shallows
   * of the narrows, back by the near shore and through the beck near its mouth, to the road
   * just short of the square.
   */
  const landing = Math.atan2(square[1] - island.c, square[0] - island.a);
  const leaving = Math.atan2(headland.to[1] - island.c, headland.to[0] - island.a);
  /** A point on the island `reach` metres from its middle, `turn` round from straight on. */
  const round = (turn, reach = island.radius - 12) => [
    island.a + reach * Math.cos(turn),
    island.c + reach * Math.sin(turn),
  ];
  const shore = [
    square,
    [-70, -102],
    round(landing, island.radius + 30),
    round(landing, island.radius),
    round(landing + 0.12, island.radius - 8),
    ...[0.22, 0.42, 0.62, 0.8].map(t => round(landing + (leaving - landing) * t)),
    round(leaving - 0.12, island.radius - 8),
    round(leaving, island.radius),
    round(leaving, island.radius + 30),
    [headland.to[0] + 4, headland.to[1]],
    [185, -28],
    [215, -26],
    [238, -8],
    [240, 12],
    [228, 48],
    [204, 84],
    [170, 112],
    [132, 128],
    [100, 132],
    [20, 132],
    [-2, 134],
    [-44, 113],
    [-90, 112],
    [-120, 100],
    beside(mouth - 17, 13),
    beside(mouth - 17, -13),
    [-116, 20],
    [-119, -35],
    [-112, -76],
    here(road.at(road.length - 18)),
  ];
  /**
   * The track up to the castle: on round the island where the shore track turns off it for the
   * bridge, climbing round the back of the knoll in a spiral to the yard on its top.
   */
  const way = Math.sign(leaving - landing);
  const mount = [
    round(landing + (leaving - landing) * 0.8),
    ...[
      [0.3, 34],
      [0.8, 33],
      [1.2, 30],
      [1.7, 26],
      [2.2, 22],
      [2.7, 18],
      [3.2, 14],
      [3.7, 9],
      [4.1, 4],
      [4.3, 0],
    ].map(([turn, reach]) => round(leaving + way * turn, reach)),
  ];
  /** The crag: a rounded hill above the left-hand shore, and the track from the square round the back of it to its top. */
  const crag = { a: 100, c: -250, radius: 55, height: 16 };
  const climb = [
    square,
    [-60, -148],
    [-12, -182],
    [36, -204],
    [58, -238],
    [70, -276],
    [104, -290],
    [132, -270],
    [128, -240],
    [crag.a + 4, crag.c + 4],
  ];
  const world = points => points.map(([a, c]) => at(a, c));

  return {
    x,
    z,
    /** The fence round it runs this far from its middle. */
    radius: 430,
    /** The height of the lake's water. */
    level: 20,
    at,
    spot,
    local,
    ashore,
    lake,
    tarn,
    /** How far inside the island's shore a point is: more than nothing on the island. */
    onIsland: (px, pz) => onIsland(...here({ x: px, z: pz })),
    /** The island, and the castle on the knoll in the middle of it. */
    island: { ...spot(island.a, island.c), radius: island.radius },
    castle: { ...spot(island.a, island.c), rotation: bearing },
    /** The crag: a rounded hill, `height` over the ground it stands on. */
    crag: { ...spot(crag.a, crag.c), radius: crag.radius, height: crag.height },
    /** The bar under the water of the narrows, which the shore track wades along: from one point to the other. */
    shallows: { from: spot(narrows.a + 40, 132), to: spot(narrows.a - 40, 132), depth: 0.25, half: 6 },
    beck,
    /** How far down the beck the lake's edge is, the road's bridge, and where the side ravine comes in. */
    mouth,
    under,
    confluence,
    /** The pool under the waterfall, where the gorge begins. */
    falls: { ...stream.at(4), heading: Math.atan2(-stream.at(4).dx, -stream.at(4).dz) },
    road,
    tracks: {
      shore: world(shore),
      gorge: world(gorge),
      ravine: world(ravine),
      climb: world(climb),
      mount: world(mount),
    },
    square: spot(...square),
    /**
     * The hamlet round the square, at the end of the road: cottages on the level ground back from
     * the water, each facing the square, and a boathouse on the shore beside the causeway.
     */
    hamlet: {
      houses: [
        [-111, -126],
        [-88, -145],
        [-136, -105],
        [-70, -168],
      ].map(([a, c]) => {
        const p = spot(a, c);
        const [sx, sz] = at(...square);
        return { ...p, rotation: Math.atan2(sx - p.x, sz - p.z) };
      }),
      // End on to the shore at the foot of the bank, its open mouth towards the water, which is two strides off.
      boathouse: { ...spot(-53.6, -122.7), rotation: bearing - 1.4 },
    },
    /** Where the road goes over the pass, on the line of the valley's fence. */
    pass: spot(-390, 26),
    /** Circles its own trees and rocks are kept out of: round the square, the castle, the top of the crag and the waterfall's pool. */
    clearings: [
      { ...spot(...square), r: 34 },
      { ...spot(-100, -140), r: 48 },
      { ...spot(island.a, island.c), r: 40 },
      { ...spot(crag.a, crag.c), r: 12 },
      { ...stream.at(4), r: 26 },
    ],
  };
})();

/** True inside the lakeland's own fence, `margin` in from it. */
export function inLakeland(x, z, margin = 0) {
  return (x - LAKELAND.x) ** 2 + (z - LAKELAND.z) ** 2 < (LAKELAND.radius - margin) ** 2;
}

// --- The rock town -----------------------------------------------------------------------
// A land of its own beyond the fence in the north-east, through the gap the winter river comes in
// by: a sandy heath of pine and birch on the valley side, and beyond it a plateau that stands
// higher, its edge a long scarp of bare rock broken by clefts that ways climb through. A gravel
// road leaves the outer road beside the river and comes up on to the heath at a square. From
// there an easy track goes round: over the marsh between the square and the scarp on a low plank
// causeway, along the foot of the scarp and through a cutting in a rib of rock, over the beck's
// ravine on a high timber trestle, round the lake and back along its sand beach. Another climbs
// the widest cleft to a lookout above the lake, a third winds up an isolated rock hill, and a
// hard trail, slow and technical, climbs the narrowest cleft, wanders the roughest of the plateau,
// comes down another and follows the beck's stony bed home. The beck rises on the plateau and
// falls over the scarp's edge in a cleft of its own, and a wooden rail runs along the edge of the
// plateau wherever there is a fall (see ROCK_RAILS in rocktown.js). (After the Adršpach-Teplice
// rocks in north-east Bohemia, a town of tall pale sandstone towers and walls in pine woods on
// sand: the turquoise lake in the old sand pit, the waterfall in its cleft and the castle rock at
// Střmen.)
//
// Places in it are given as [a, c]: `a` metres on from its middle, straight away from the valley,
// and `c` metres to the right of that. The towers and the rest that stand in it are built on this.

/**
 * The lines of the height field's grid across the rock town, east-west and north-south alike, as
 * its bands lay them (see BANDS in heightfield.js, which a test holds this to). The hard trail's
 * slabs are laid from one point of the grid to the next one diagonally, so their ramps lie flat on
 * the ground's triangles.
 */
const ROCK_GRID = (() => {
  const lines = [];
  const bands = [
    [-1480, -1060, 96],
    [-1060, -560, 112],
    [-560, 560, 320],
    [560, 1060, 112],
    [1060, 1578, 112],
  ];
  for (const [from, to, cells] of bands) for (let i = 0; i < cells; i++) lines.push(from + ((to - from) * i) / cells);
  lines.push(1578);
  return lines;
})();
/** The index of the grid line nearest `value` (see ROCK_GRID). */
const rockLine = value => {
  let best = 0;
  for (let i = 1; i < ROCK_GRID.length; i++)
    if (Math.abs(ROCK_GRID[i] - value) < Math.abs(ROCK_GRID[best] - value)) best = i;
  return best;
};

export const ROCKTOWN = (() => {
  const bearing = (319 * Math.PI) / 180;
  const [x, z] = polar(319, 1425);
  const [ux, uz] = [Math.cos(bearing), Math.sin(bearing)];
  const at = (a, c) => [x + a * ux - c * uz, z + a * uz + c * ux];
  const spot = (a, c) => ({ x: at(a, c)[0], z: at(a, c)[1] });
  const local = (px, pz) => ({ a: (px - x) * ux + (pz - z) * uz, c: -(px - x) * uz + (pz - z) * ux });
  const here = ({ x: px, z: pz }) => Object.values(local(px, pz));
  const world = points => points.map(([a, c]) => at(a, c));
  /** A heading in the world from a direction (da, dc) in the land's own frame. */
  const along = (da, dc) => [da * ux - dc * uz, da * uz + dc * ux];

  /** The heath's height, the plateau's height over it, and the lake's water and the marsh pond's. */
  const heath = 58;
  const rise = 35;
  const level = 50.5;
  /** An oval of water: its middle, half its length `along` its axis (turned `turn` from `a` towards `c`) and half its width `across`. */
  const lake = { a: -258, c: -218, along: 57, across: 36, turn: 0.58 };
  const marsh = { a: -212, c: 222, along: 54, across: 26, turn: 0.1, level: 55.8 };
  /** How far outside an oval a point is, in metres: negative inside it. Its shore wanders a little. */
  const outside = (a, c, oval) => {
    const [da, dc] = [a - oval.a, c - oval.c];
    const [cos, sin] = [Math.cos(oval.turn), Math.sin(oval.turn)];
    const [u, v] = [(da * cos + dc * sin) / oval.along, (-da * sin + dc * cos) / oval.across];
    const k = Math.hypot(u, v);
    const wander = 2.2 * Math.sin(a / 17 + 0.7) * Math.sin(c / 23 + 1.9) + 1.3 * Math.sin((a - c) / 11);
    return (k - 1) * Math.min(oval.along, oval.across) * (k < 1 ? 1 : Math.max(1, k * 0.6)) + wander;
  };
  /** How far a point is from the edge of the lake or the marsh pond, in metres: less than nothing in the water. */
  const wetAt = (a, c) => Math.min(outside(a, c, lake), outside(a, c, marsh));

  /** The foot of the scarp, round the front of the plateau from beyond the fence to beyond it again. */
  const scarp = createPath(
    world([
      [190, -560],
      [70, -430],
      [-20, -320],
      [-62, -210],
      [-90, -100],
      [-98, 10],
      [-88, 120],
      [-60, 225],
      [0, 330],
      [110, 520],
    ]),
  );
  /**
   * The clefts that break the scarp: each runs from the heath up into the plateau, `half` metres
   * either side of its line. The wide one is the way up's; the narrow one and the third follow the
   * hard trail where it climbs and comes down (see crawlPlan), from `mouth` to `head`.
   */
  const cleftPlan = [
    {
      id: 'wide',
      half: 17.5,
      points: [
        [-124, 122],
        [-80, 112],
        [-30, 132],
        [20, 112],
        [70, 130],
        [120, 110],
        [172, 126],
      ],
    },
    { id: 'narrow', half: 12.5, mouth: [-70, 296], head: [138, 284] },
    { id: 'third', half: 15, mouth: [-70, -296], head: [86, -300] },
  ];
  /** The castle rock: a flat-topped hill on the heath, `top` metres across the level top, `height` over the heath. */
  const castle = { a: -262, c: 42, top: 15, foot: 46, height: 15 };
  /** The rib of rock the easy track is cut through, standing out from the foot of the scarp. */
  const spur = { a: -120, c: 36, height: 10, through: 28, reach: [-50, -170] };

  /** The beck below the falls: from the pool at the foot of the waterfall, down its ravine and a few metres out into the lake. */
  const below = (() => {
    const line = createPath(
      world([
        [-82, -76],
        [-100, -88],
        [-120, -102],
        [-140, -116],
        [-160, -131],
        [-180, -148],
        [-198, -166],
        [-212, -180],
        [-228, -194],
      ]),
    );
    const edge = line.samples.find(p => wetAt(...here(p)) < 0).s;
    const points = [];
    for (let s = 0; s < edge + 8; s += 12) points.push([line.at(s).x, line.at(s).z]);
    return [...points, [line.at(edge + 8).x, line.at(edge + 8).z]];
  })();
  // The ravine's own line, from the pool under the falls down to the lake.
  const stream = createPath(below, { spacing: 1.5 });
  /**
   * The whole beck, as the river made from these points has it (see RIVERS): from where it rises
   * at the back of the plateau, in a shallow vale across it to the lip of the falls, over the edge
   * of the scarp and down its ravine into the lake.
   */
  const beck = [
    ...world([
      [160, -70],
      [120, -58],
      [80, -66],
      [40, -70],
      [0, -66],
      [-30, -72],
      [-66, -74],
    ]),
    ...below,
  ];
  const course = createPath(beck, { spacing: 1.5 });
  /** How far down the beck the water goes over the edge, lands in the pool under the falls and reaches the lake. */
  const [lip, pool] = [at(-66, -74), below[0]].map(p => course.nearest(...p).s);
  const mouth = course.length - 8;

  const square = [-372, -20];
  const lookout = [-34, -204];
  /**
   * The gravel road: off the outer road where the winter river's gap opens out beyond it, out along
   * the gap with the river off to its right, then round to the north through the corner of the
   * land that reaches into the valley, and up on to the heath to the square.
   */
  const join = OUTER_ROAD.nearest(...polar(331, 790)).sample;
  const road = createPath([
    [join.x, join.z],
    polar(331.6, 840),
    polar(332.6, 895),
    polar(332.2, 940),
    polar(330.2, 966),
    at(-470, 170),
    at(-452, 110),
    at(-430, 55),
    at(-404, 8),
    at(...square),
  ]);
  /** The easy track round, from the square: over the marsh, along the foot of the scarp, over the ravine, round the lake and back. */
  const loop = [
    square,
    [-352, 24],
    [-354, 84],
    [-368, 140],
    [-356, 200],
    [-322, 230],
    [-280, 222],
    [-212, 216],
    [-150, 226],
    [-124, 230],
    [-110, 205],
    [-112, 160],
    [-118, 100],
    // Straight through the cutting in the spur, from 20 m before it to 20 m after.
    [-120, 76],
    [-120, 56],
    [-120, 36],
    [-120, 16],
    [-120, -4],
    [-118, -30],
    [-114, -60],
    [-112, -96],
    [-110, -130],
    [-104, -170],
    [-96, -215],
    [-98, -258],
    [-118, -302],
    [-156, -340],
    [-214, -362],
    [-276, -358],
    [-326, -330],
    [-352, -282],
    [-348, -230],
    [-326, -202],
    [-296, -182],
    [-262, -160],
    [-236, -132],
    [-262, -85],
    [-300, -50],
    [-340, -28],
    square,
  ];
  /** The easy way up: off the loop, up the wide cleft and along behind the scarp's edge to the lookout above the lake. */
  const top = [
    [-116, 122],
    [-80, 112],
    [-30, 132],
    [20, 112],
    [70, 130],
    [120, 110],
    [174, 126],
    [205, 95],
    [210, 40],
    [172, -8],
    [120, -36],
    [64, -86],
    [10, -132],
    [-30, -172],
    lookout,
  ];
  /** The way up the castle rock, off the loop, round and up its side to the top. */
  const mount = [
    [-310, -44],
    [-298, -12],
    [-296, 20],
    [-296, 50],
    [-280, 80],
    [-252, 90],
    [-230, 74],
    [-228, 48],
    [-244, 34],
    [-262, 42],
  ];
  /**
   * The hard trail, from the square: across the heath and up the narrow cleft, round the back of
   * the plateau, down the third cleft and back by the beck's bed. It is given by its turning
   * points, with its pitches laid in where they come (see pitches): each is a straight run along
   * one of the grid's eight directions, so its ramp is crisp in the ground, and between them the
   * trail twists gently from side to side.
   */
  const route = [
    [-380, 4],
    [-396, 60],
    [-404, 120],
    { id: 'bog-1', kind: 'bog', at: [-394, 178] },
    [-342, 262],
    [-289, 325],
    { id: 'slab-1', kind: 'slab', at: [-237, 310], rise: 4.2 },
    [-149, 285],
    [-99, 289],
    [-70, 296],
    [-20, 290],
    [30, 298],
    [84, 288],
    [138, 284],
    [166, 268],
    { id: 'bog-2', kind: 'bog', at: [176, 214] },
    [172, 146],
    { id: 'slab-2', kind: 'slab', at: [146, 60], rise: 4 },
    [132, 6],
    [150, -50],
    { id: 'slab-3', kind: 'slab', at: [178, -112], rise: -4.2 },
    [208, -186],
    { id: 'slab-4', kind: 'slab', at: [238, -240], rise: 3.8 },
    [214, -306],
    [140, -310],
    [86, -300],
    [46, -296],
    [6, -304],
    [-34, -294],
    [-70, -296],
    [-112, -283],
    { id: 'bog-3', kind: 'bog', at: [-158, -253] },
    [-199, -193],
    'bed',
    [-150, -70],
    { id: 'slab-5', kind: 'slab', at: [-160, -21], rise: -4.4 },
    { id: 'slab-6', kind: 'slab', at: [-196, 110], rise: 3.6 },
    [-236, 152],
    [-290, 130],
    [-334, 84],
    [-356, 30],
    [-366, -2],
  ];
  /** The eight directions the grid's lines and diagonals run in, in the land's own frame. */
  const gridWays = Array.from({ length: 8 }, (_, k) =>
    here({ x: x + Math.cos((k * Math.PI) / 4), z: z + Math.sin((k * Math.PI) / 4) }),
  );
  /**
   * A way through `corners`, each rounded off on a circle as wide as `widest` or as the room either
   * side of it allows, and no further into the stretch either side than its `cap`: as points every
   * 2 m along it, for createPath, and the tightest circle it has.
   */
  function rounded(corners, widest) {
    const pieces = [];
    let from = corners[0].p;
    let tightest = Infinity;
    for (let i = 1; i < corners.length - 1; i++) {
      const [prev, here, next] = [corners[i - 1].p, corners[i].p, corners[i + 1].p];
      const [inA, inC] = [here[0] - prev[0], here[1] - prev[1]];
      const [outA, outC] = [next[0] - here[0], next[1] - here[1]];
      const [inLength, outLength] = [Math.hypot(inA, inC), Math.hypot(outA, outC)];
      const [ua, uc, va, vc] = [inA / inLength, inC / inLength, outA / outLength, outC / outLength];
      const cross = ua * vc - uc * va;
      const turn = Math.atan2(Math.abs(cross), ua * va + uc * vc);
      if (turn < 1e-4) continue;
      const half = Math.tan(turn / 2);
      const reach = Math.min(corners[i].cap ?? Infinity, inLength / 2, outLength / 2, widest * half);
      const radius = reach / half;
      tightest = Math.min(tightest, radius);
      const entry = [here[0] - ua * reach, here[1] - uc * reach];
      const side = Math.sign(cross);
      const centre = [entry[0] - uc * radius * side, entry[1] + ua * radius * side];
      pieces.push({ line: [from, entry] });
      pieces.push({
        centre,
        radius,
        start: Math.atan2(entry[1] - centre[1], entry[0] - centre[0]),
        sweep: turn * side,
      });
      from = [here[0] + va * reach, here[1] + vc * reach];
    }
    pieces.push({ line: [from, corners.at(-1).p] });
    const lengthOf = piece =>
      piece.line
        ? Math.hypot(piece.line[1][0] - piece.line[0][0], piece.line[1][1] - piece.line[0][1])
        : Math.abs(piece.sweep) * piece.radius;
    const pointOf = (piece, d) => {
      if (piece.line) {
        const t = d / (lengthOf(piece) || 1);
        return [lerp(piece.line[0][0], piece.line[1][0], t), lerp(piece.line[0][1], piece.line[1][1], t)];
      }
      const angle = piece.start + (piece.sweep * d) / lengthOf(piece);
      return [piece.centre[0] + Math.cos(angle) * piece.radius, piece.centre[1] + Math.sin(angle) * piece.radius];
    };
    const total = pieces.reduce((sum, piece) => sum + lengthOf(piece), 0);
    const count = Math.round(total / 2);
    const points = [];
    let [k, done] = [0, 0];
    for (let n = 0; n <= count; n++) {
      const d = (n * total) / count;
      while (k < pieces.length - 1 && d > done + lengthOf(pieces[k])) done += lengthOf(pieces[k++]);
      points.push(pointOf(pieces[k], Math.min(d - done, lengthOf(pieces[k]))));
    }
    return { points, tightest };
  }
  const crawlPlan = (() => {
    const corners = [];
    const pitches = [];
    // The beck's bed: up its far side from the lake, through it at a ford and on up the near side
    // to below the bridge, where it climbs out.
    const bed = () => {
      const side = (s, off) => here(stream.offset(s, off));
      const far = Math.sign(here(stream.offset(100, 1))[1] - here(stream.at(100))[1]) < 0 ? 1 : -1;
      return [
        side(146, 7 * far),
        side(132, 7 * far),
        side(118, 6 * far),
        side(106, 4 * far),
        side(94, -4 * far),
        side(86, -6 * far),
        side(58, -9 * far),
      ];
    };
    // How far past either end of a pitch's straight its corner is, and so the most a bend there may take of it.
    const spare = 14;
    route.forEach((step, i) => {
      if (step === 'bed') return corners.push(...bed().map(p => ({ p })));
      if (Array.isArray(step)) return corners.push({ p: step, plain: true });
      const [before, after] = [route[i - 1], route[i + 1]].map(p => (Array.isArray(p) ? p : p.at));
      const way = [after[0] - before[0], after[1] - before[1]];
      const [lead, tail] = [step.kind === 'slab' ? 12 : 16, 16];
      let ends;
      if (step.kind === 'slab') {
        // A slab runs from a point of the grid to the next one diagonally across the cells, where
        // its face lies flat on the two triangles each is split into, the way the trail is going,
        // south-east or north-west. Where the cells are narrower north to south, it runs two of them
        // north or south instead.
        const [mx, mz] = at(...step.at);
        const [wx, wz] = at(...way).map((v, k) => v - [x, z][k]);
        if (Math.abs(mz) < 556) {
          const sz = Math.sign(wz);
          const [ix, iz] = [rockLine(mx), rockLine(mz - sz * 3.5)];
          ends = [here({ x: ROCK_GRID[ix], z: ROCK_GRID[iz] }), here({ x: ROCK_GRID[ix], z: ROCK_GRID[iz + 2 * sz] })];
        } else {
          const [sx, sz] = wx + wz > 0 ? [1, 1] : [-1, -1];
          const [ix, iz] = [rockLine(mx - sx * 2.2), rockLine(mz - sz * 2.2)];
          ends = [here({ x: ROCK_GRID[ix], z: ROCK_GRID[iz] }), here({ x: ROCK_GRID[ix + sx], z: ROCK_GRID[iz + sz] })];
        }
      } else {
        // A bog runs along the grid direction nearest the way the trail is going there.
        const [da, dc] = gridWays.reduce((best, w) =>
          w[0] * way[0] + w[1] * way[1] > best[0] * way[0] + best[1] * way[1] ? w : best,
        );
        ends = [
          [step.at[0] - da * 6, step.at[1] - dc * 6],
          [step.at[0] + da * 6, step.at[1] + dc * 6],
        ];
      }
      const [[fa, fc], [ta, tc]] = ends;
      const length = Math.hypot(ta - fa, tc - fc);
      const [da, dc] = [(ta - fa) / length, (tc - fc) / length];
      corners.push({ p: [fa - da * (lead + spare), fc - dc * (lead + spare)], cap: spare - 3 });
      corners.push({ p: [ta + da * (tail + spare), tc + dc * (tail + spare)], cap: spare - 3 });
      pitches.push({ ...step, from: ends[0], to: ends[1] });
    });
    // Between its turning points the trail swings a few metres to one side and then the other.
    const twisting = [];
    corners.forEach((corner, i) => {
      twisting.push(corner);
      const next = corners[i + 1];
      if (!next || !corner.plain || !next.plain) return;
      const [da, dc] = [next.p[0] - corner.p[0], next.p[1] - corner.p[1]];
      const length = Math.hypot(da, dc);
      if (length < 30) return;
      const swing = Math.min(4.5, length * 0.1) * (i % 2 ? 1 : -1);
      twisting.push({
        p: [corner.p[0] + da / 2 - (dc / length) * swing, corner.p[1] + dc / 2 + (da / length) * swing],
      });
    });
    const { points, tightest } = rounded(twisting, 18);
    const path = createPath(world(points));
    const along = ([a, c]) => {
      const [px, pz] = at(a, c);
      const { sample } = path.nearest(px, pz);
      return sample.s + (px - sample.x) * sample.dx + (pz - sample.z) * sample.dz;
    };
    return {
      path,
      tightest,
      pitches: pitches.map(({ id, kind, rise, from, to }) => ({
        id,
        kind,
        track: 'crawl',
        from: along(from),
        to: along(to),
        ...(rise ? { rise } : {}),
      })),
    };
  })();

  const clefts = cleftPlan.map(({ points, mouth, head, ...cleft }) => {
    if (points) return { ...cleft, path: createPath(world(points)) };
    const trail = crawlPlan.path;
    const [from, to] = [mouth, head].map(p => trail.nearest(...at(...p)).s).sort((m, n) => m - n);
    const line = [];
    for (let d = from; d <= to; d += 2) line.push([trail.at(d).x, trail.at(d).z]);
    // The narrow cleft is climbed and the third come down, so each runs from the heath upwards.
    const path = createPath(cleft.id === 'third' ? line.reverse() : line);
    return { ...cleft, path };
  });

  // The way up and the way up the castle rock start on the loop's middle line.
  const easy = createPath(world(loop));
  const onLoop = ([first, ...rest]) => [here(easy.nearest(...at(...first)).sample), ...rest];
  const paths = {
    loop: easy,
    top: createPath(world(onLoop(top))),
    mount: createPath(world(onLoop(mount))),
    crawl: crawlPlan.path,
  };
  /**
   * The two long bridges on the loop (see SPANS), as stretches of it: a high timber trestle over
   * the ravine, which the beck and anything in the ravine pass under, and a plank causeway low
   * over the marsh pond, out to where the ground is firm a few metres past its edge.
   */
  const over = closestApproach(paths.loop, stream).sample.s;
  const pond = (() => {
    const wet = s => outside(...here(paths.loop.at(s)), marsh) < 5;
    let from = paths.loop.nearest(...at(marsh.a, marsh.c)).s;
    let to = from;
    while (wet(from - 1)) from -= 1;
    while (wet(to + 1)) to += 1;
    return [from, to];
  })();
  const spans = [
    {
      id: 'rock-trestle',
      style: 'trestle',
      track: 'rock-loop',
      from: over - 33,
      to: over + 33,
      width: 5,
      arch: 1.4,
      under: true,
    },
    { id: 'rock-causeway', style: 'pier', track: 'rock-loop', from: pond[0], to: pond[1], width: 5.4, low: true },
  ];

  return {
    x,
    z,
    bearing,
    /** The fence round it runs this far from its middle. */
    radius: 500,
    heath,
    rise,
    /** The height of the lake's water; the marsh pond's is `marsh.level`. */
    level,
    at,
    spot,
    local,
    along,
    lake,
    marsh,
    outside,
    /** How far a point is from the edge of the lake or the marsh pond, in metres: less than nothing in the water. */
    wet: (px, pz) => wetAt(...here({ x: px, z: pz })),
    /** The level of the water a point is in or beside, the lake's or the marsh pond's, or -Infinity away from both. */
    waterAt: (px, pz) => {
      const { a, c } = local(px, pz);
      if (outside(a, c, lake) < 8) return level;
      return outside(a, c, marsh) < 8 ? marsh.level : -Infinity;
    },
    scarp,
    clefts,
    /** The castle rock: its top, and `rotation`, the way it faces, towards the square (a heading, as the car's). */
    castle: (() => {
      const top = spot(castle.a, castle.c);
      const toSquare = spot(...square);
      return { ...top, ...castle, rotation: Math.atan2(-(toSquare.x - top.x), -(toSquare.z - top.z)) };
    })(),
    /**
     * The rib of rock across the loop, and the cutting the loop runs through it in: the middle of
     * the cutting, which way the loop runs through it (a heading, as the car's) and how long it is.
     */
    spur: (() => {
      const { sample } = paths.loop.nearest(...at(spur.a, spur.c));
      return { ...spur, x: sample.x, z: sample.z, heading: Math.atan2(-sample.dx, -sample.dz), length: 40 };
    })(),
    /** The beck's points, from where it rises to a few metres out into the lake (see RIVERS). */
    beck,
    /** The ravine's line, from the pool under the falls down to the lake. */
    ravine: stream,
    /** How far down the beck (as its river's path has it) the lip of the falls, the pool under them and the lake's edge are. */
    lip,
    pool,
    mouth,
    /** The pool under the waterfall, where the ravine begins, and which way the water falls (a heading, as the car's). */
    falls: { ...stream.at(3), heading: Math.atan2(-stream.at(3).dx, -stream.at(3).dz) },
    square: spot(...square),
    lookout: spot(...lookout),
    /** The middle of the sandy beach on the lake's side towards the square, at the water's edge. */
    beach: spot(lake.a - Math.sin(lake.turn) * lake.across, lake.c + Math.cos(lake.turn) * lake.across),
    /**
     * Ground kept open of the land's own trees and rocks, as circles `r` across: the square, the
     * beach, the lookout, the top of the castle rock, the pool under the falls and the cutting.
     */
    clearings: [
      { ...spot(...square), r: 34 },
      {
        ...spot(lake.a - Math.sin(lake.turn) * (lake.across + 8), lake.c + Math.cos(lake.turn) * (lake.across + 8)),
        r: 34,
      },
      { ...spot(...lookout), r: 16 },
      { ...spot(castle.a, castle.c), r: castle.top + 6 },
      { ...stream.at(3), r: 22 },
      { ...spot(spur.a, spur.c), r: 26 },
    ],
    road,
    paths,
    spans,
    /**
     * The hard trail's pitches, in the order they are met, `from` and `to` metres along it: a slab
     * is a ramp of bare rock rising `rise` metres, with a straight, gentle approach below it and
     * run-out above it; a bog is a level stretch in a hollow, with straight track before and after.
     */
    pitches: crawlPlan.pitches,
    /** The tightest bend on the hard trail, for the tests. */
    crawlTightest: crawlPlan.tightest,
  };
})();

/** True inside the rock town's own fence, `margin` in from it. */
export function inRocktown(x, z, margin = 0) {
  return (x - ROCKTOWN.x) ** 2 + (z - ROCKTOWN.z) ** 2 < (ROCKTOWN.radius - margin) ** 2;
}

/** The hard trail's pitches with half a car's length either side of each, where a car may be held up and need winching. */
export const STALL_ZONES = [
  ...ROCKTOWN.pitches.map(p => ({ ...p, half: 4.5 })),
  // And the far lands' (their anchors' trees are planted with the land: see farbuild.js).
  ...FAR_LANDS.flatMap(({ ways, stalls = [] }) =>
    stalls.map(zone => ({ half: 4.5, ...zone, path: ways.find(way => way.id === zone.track).path })),
  ),
];

/**
 * Where a winch line is made fast at each pitch: 6 m to the side of the trail towards the middle of
 * the land, 10.5 m beyond the top of a slab and beyond both ends of a bog. The trail runs straight
 * from the pitch to there, so the line from anywhere on the pitch to the anchor is straight too.
 */
export const WINCH_ANCHORS = ROCKTOWN.pitches.flatMap(pitch => {
  const trail = ROCKTOWN.paths.crawl;
  const ends =
    pitch.kind === 'bog'
      ? [pitch.from - 10.5, pitch.to + 10.5]
      : [pitch.rise > 0 ? pitch.to + 10.5 : pitch.from - 10.5];
  return ends.map(s => {
    const [left, right] = [trail.offset(s, 6), trail.offset(s, -6)];
    const inward = p => Math.hypot(p.x - ROCKTOWN.x, p.z - ROCKTOWN.z);
    const { x, z } = inward(left) < inward(right) ? left : right;
    return { x, z, pitch: pitch.id };
  });
});

// --- The foothills -----------------------------------------------------------------------
// A land of its own beyond the fence in the south-west, over a low pass: a broad basin of rolling
// fields and meadows below its own ring of mountains, falling from a reservoir behind a dam at
// its upper end to a village with a church, a station and a square at its lower end. A gravel road
// leaves the outer road, comes over the pass and down to the square; a short paved street goes
// on through the village and becomes the gravel road round the basin, out past the fields, up to
// the dam and along its crest, round the far shore of the reservoir, down past a quarry, over
// the stream on a roofed wooden bridge and past the chateau's drive back to the square. A branch
// railway runs round the basin inside it, through two spurs in tunnels and over the stream's
// valley below the dam on a viaduct, with a station at the village's edge and three level
// crossings; the stream runs from the foot of the dam past a mill to three fish ponds below the
// village, a disused branch of the line leads off to the quarry through a cutting, and tracks go
// up a hill in the middle, along the ponds' banks and down to the mill. (After Podorlicko, the
// farming country below the Orlické hory: the branch line climbing towards the mountains from
// Doudleby nad Orlicí to Rokytnice v Orlických horách, the reservoir behind its dam at Pastviny,
// and the roofed wooden bridge at Nové Město nad Metují.)
//
// Places in it are given as [a, c]: `a` metres on from its middle, straight away from the valley,
// and `c` metres to the right of that. The village, the train, the chateau, the mill, the dam's
// works and the quarry that stand in it are built on this.

/**
 * A way through `corners`, each [a, c] or [a, c, radius], every one but the first and the last
 * rounded off on a circle `radius` across (or its own), or as wide as the straights either side
 * leave room for: as points every 2 m along it, for createPath, and the tightest circle it has.
 */
function footWay(corners, radius) {
  const pieces = [];
  let from = corners[0];
  let tightest = Infinity;
  for (let i = 1; i < corners.length - 1; i++) {
    const [prev, here, next] = [corners[i - 1], corners[i], corners[i + 1]];
    const [inA, inC] = [here[0] - prev[0], here[1] - prev[1]];
    const [outA, outC] = [next[0] - here[0], next[1] - here[1]];
    const [inLength, outLength] = [Math.hypot(inA, inC), Math.hypot(outA, outC)];
    const [ua, uc, va, vc] = [inA / inLength, inC / inLength, outA / outLength, outC / outLength];
    const cross = ua * vc - uc * va;
    const turn = Math.atan2(Math.abs(cross), ua * va + uc * vc);
    if (turn < 1e-4) continue;
    const half = Math.tan(turn / 2);
    // Half of each straight either side, or all of it where it runs to the first or last point.
    const room = [i === 1 ? inLength : inLength / 2, i === corners.length - 2 ? outLength : outLength / 2];
    const reach = Math.min(...room, (here[2] ?? radius) * half);
    const r = reach / half;
    tightest = Math.min(tightest, r);
    const entry = [here[0] - ua * reach, here[1] - uc * reach];
    const side = Math.sign(cross);
    const centre = [entry[0] - uc * r * side, entry[1] + ua * r * side];
    pieces.push({ line: [from, entry] });
    pieces.push({ centre, r, start: Math.atan2(entry[1] - centre[1], entry[0] - centre[0]), sweep: turn * side });
    from = [here[0] + va * reach, here[1] + vc * reach];
  }
  pieces.push({ line: [from, corners.at(-1)] });
  const lengthOf = piece =>
    piece.line
      ? Math.hypot(piece.line[1][0] - piece.line[0][0], piece.line[1][1] - piece.line[0][1])
      : Math.abs(piece.sweep) * piece.r;
  const pointOf = (piece, d) => {
    if (piece.line) {
      const t = d / (lengthOf(piece) || 1);
      return [lerp(piece.line[0][0], piece.line[1][0], t), lerp(piece.line[0][1], piece.line[1][1], t)];
    }
    const angle = piece.start + (piece.sweep * d) / lengthOf(piece);
    return [piece.centre[0] + Math.cos(angle) * piece.r, piece.centre[1] + Math.sin(angle) * piece.r];
  };
  const total = pieces.reduce((sum, piece) => sum + lengthOf(piece), 0);
  const count = Math.max(2, Math.round(total / 2));
  const points = [];
  let [k, done] = [0, 0];
  for (let n = 0; n <= count; n++) {
    const d = (n * total) / count;
    while (k < pieces.length - 1 && d > done + lengthOf(pieces[k])) done += lengthOf(pieces[k++]);
    points.push(pointOf(pieces[k], Math.min(d - done, lengthOf(pieces[k]))));
  }
  return { points, tightest };
}

/**
 * The rows of town houses along the foothills' street: how wide each kind is along it and how deep they all are, how
 * far their fronts stand from the middle of the street, the width of the gate to the yard at the far end of a row, and
 * how deep the gardens behind are.
 */
export const TOWN_ROW = {
  width: { balcony: 11.6, dormer: 8.2, shop: 12.4 },
  depth: 8.8,
  front: 8.2,
  gate: 4.8,
  garden: 11,
};

/**
 * A row of town houses wall to wall along `street`, on its right (`side` 1) or its left (-1), the first beginning
 * `from` metres along it: { x, z, rotation }, the middle of their fronts with its own +Z to the street, as a site is;
 * `along`, 1 or -1, which way of its own X the street runs; `length`; and `houses`, each a site with its `kind` and
 * where its middle is along the row (`across`).
 */
function townRow(street, side, from, kinds) {
  const { width, depth, front } = TOWN_ROW;
  const length = kinds.reduce((sum, kind) => sum + width[kind], 0);
  const middle = street.at(from + length / 2);
  const p = street.offset(from + length / 2, side * front);
  const row = { x: p.x, z: p.z, rotation: Math.atan2(middle.x - p.x, middle.z - p.z) };
  const along = -side;
  let at = -length / 2;
  // Every other house stands a finger forward of its neighbours, so that no two walls or plinths lie in one plane.
  const houses = kinds.map((kind, k) => {
    const across = along * (at + width[kind] / 2);
    at += width[kind];
    return { ...inFrame(row, across, (k % 2) * 0.03 - depth / 2), rotation: row.rotation, kind, across };
  });
  return { ...row, side, from, along, length, houses };
}

export const FOOTHILLS = (() => {
  const bearing = (132.2 * Math.PI) / 180;
  const [x, z] = polar(132.2, 1449);
  const [ux, uz] = [Math.cos(bearing), Math.sin(bearing)];
  const at = (a, c) => [x + a * ux - c * uz, z + a * uz + c * ux];
  const spot = (a, c) => ({ x: at(a, c)[0], z: at(a, c)[1] });
  const local = (px, pz) => ({ a: (px - x) * ux + (pz - z) * uz, c: -(px - x) * uz + (pz - z) * ux });
  const here = ({ x: px, z: pz }) => Object.values(local(px, pz));
  const world = points => points.map(([a, c]) => at(a, c));
  /** A heading in the world from a direction (da, dc) in the land's own frame. */
  const along = (da, dc) => [da * ux - dc * uz, da * uz + dc * ux];
  /** The heading (as the car's) of something facing along (da, dc) in the land's own frame. */
  const facing = (da, dc) => {
    const [dx, dz] = along(da, dc);
    return Math.atan2(-dx, -dz);
  };
  const way = (corners, radius) => createPath(world(footWay(corners, radius).points));
  /** A site at [a, c] whose front (its own +Z) faces [ta, tc]: { x, z, rotation }, turned about Y as a model is. */
  const site = ([a, c], [ta, tc], more = {}) => {
    const [dx, dz] = along(ta - a, tc - c);
    return { ...spot(a, c), rotation: Math.atan2(dx, dz), ...more };
  };
  /** The same for a site `side` metres to the right of `path` at `s`, facing it. */
  const beside = (path, s, side, more = {}) => {
    const [p, q] = [path.offset(s, side), path.at(s)];
    return { x: p.x, z: p.z, rotation: Math.atan2(q.x - p.x, q.z - p.z), ...more };
  };

  /** The basin's lowest ground, by the village; the reservoir's water and the top of the dam, 1.5 m above it. */
  const low = 47;
  const level = 68;
  const crest = level + 1.5;
  /**
   * The dam: straight across the valley `a` metres out, from `c0` to `c1`, its crest `width` metres
   * between its parapets and level for `flat` metres across, 11.5 m high on its dry side.
   */
  const dam = { a: 236, c0: -56, c1: 56, width: 9, flat: 21, height: 11.5 };
  /** The reservoir: an oval of water up the valley behind the dam, which cuts it off square. */
  const lake = { a: 300, c: -28, along: 128, across: 62, turn: -0.62 };
  /** How far outside the reservoir a point is, in metres: negative in the water. Its shore wanders a little. */
  const outside = (a, c) => {
    const [da, dc] = [a - lake.a, c - lake.c];
    const [cos, sin] = [Math.cos(lake.turn), Math.sin(lake.turn)];
    const [u, v] = [(da * cos + dc * sin) / lake.along, (-da * sin + dc * cos) / lake.across];
    const k = Math.hypot(u, v);
    const wander = 2.4 * Math.sin(a / 19 + 0.3) * Math.sin(c / 27 + 1.1) + 1.4 * Math.sin((a + c) / 13);
    const shore = (k - 1) * Math.min(lake.along, lake.across) * (k < 1 ? 1 : Math.max(1, k * 0.6)) + wander;
    // The dam's face holds it back: it ends square against the upstream edge of the crest.
    return Math.max(shore, dam.a + dam.width / 2 - a);
  };
  /** The fish ponds, from the top one down: ovals across the chain, each a metre lower than the last. */
  const ponds = [
    [-215, -232],
    [-253, -198],
    [-291, -164],
  ].map(([a, c], i) => ({ a, c, along: 25, across: 17.5, turn: 0.84, level: low - 2 - i }));
  /** How far outside an oval a point is, in metres, straight out from its middle: negative inside it. */
  const ovalOut = (a, c, oval) => {
    const [da, dc] = [a - oval.a, c - oval.c];
    const [cos, sin] = [Math.cos(oval.turn), Math.sin(oval.turn)];
    const [u, v] = [(da * cos + dc * sin) / oval.along, (-da * sin + dc * cos) / oval.across];
    const k = Math.hypot(u, v);
    return k > 1e-6 ? Math.hypot(da, dc) * (1 - 1 / k) : -Math.min(oval.along, oval.across);
  };

  // The railway, round the basin from the near end of the station: along the valley side, up the
  // right-hand side, along below the dam and down the left-hand side.
  const rail = footWay(
    [
      [-350, -95],
      [-350, 320, 140],
      [185, 320, 140],
      [185, -295, 140],
      [-350, -295, 200],
      [-350, -95],
    ],
    140,
  );
  const railway = createPath(world(rail.points.slice(0, -1)), { closed: true });
  const railAt = (a, c) => railway.nearest(...at(a, c)).s;

  const square = [-280, -30];
  const join = OUTER_ROAD.nearest(...polar(134, 848)).sample;
  const road = createPath([
    [join.x, join.z],
    polar(134, 905),
    polar(134, 960),
    ...world(footWay([[-452, 34], [-410, -12], [-380, -20], [-350, -20], [-320, -20], square], 30).points),
  ]);
  const street = way([square, [-262, 60], [-245, 150], [-200, 210]], 60);
  const loop = way(
    [
      [-200, 210],
      [-140, 212],
      [-40, 212],
      [20, 225],
      [20, 295],
      [20, 320],
      [20, 370],
      [80, 422],
      [160, 420],
      [245, 360],
      [275, 270],
      [270, 150],
      [236, 90],
      [236, 56],
      [236, -56],
      [236, -82],
      [268, -118],
      [310, -160],
      [355, -205],
      [378, -250],
      [345, -300],
      [250, -362],
      [130, -402],
      [20, -412],
      [-70, -405],
      [-125, -378],
      [-138, -345],
      [-138, -320],
      [-138, -295],
      [-138, -270],
      [-138, -252, 40],
      [-208, -182],
      [-240, -140],
      [-262, -90],
      square,
    ],
    45,
  );

  /** The stream, from the foot of the spillway at the dam's left-hand end, down through the basin into the top fish pond. */
  const stream = [
    [212, -44],
    [205, -24],
    [185, -4],
    [150, 4],
    [105, -8],
    [50, -40],
    [-10, -85],
    [-55, -120],
    [-95, -150],
    [-130, -180],
    [-150, -200],
    [-176, -220],
    [-198, -230],
    [-212, -232],
  ];
  const brook = createPath(world(stream), { spacing: 1.5 });
  /**
   * The mill's race: a straight-sided channel 3 m wide led off the stream on its right bank above
   * the mill, past the mill 11 m out from the stream, and back into it below, its water level with
   * the stream's beside it (see raceLevel in terrain.js).
   */
  const race = (() => {
    const [from, to] = [brook.nearest(...at(-38, -106)).s, brook.nearest(...at(-102, -156)).s];
    const points = [];
    for (let s = from; s <= to + 0.1; s += (to - from) / 12) {
      const t = (s - from) / (to - from);
      const out = 11 * Math.min(1, Math.sin(Math.PI * t) * 1.6);
      const p = brook.offset(s, out);
      points.push([p.x, p.z]);
    }
    return { path: createPath(points, { spacing: 1 }), halfWidth: 1.5, depth: 0.7, from, to };
  })();
  const millSpot = (() => {
    const s = brook.nearest(...at(-70, -130)).s;
    const p = brook.offset(s, 25);
    return { ...p, rotation: Math.atan2(-p.dx, -p.dz) };
  })();

  /** The lookout hill in the middle, the chateau's knoll and the two spurs the line tunnels through. */
  const hill = { a: -20, c: 95, radius: 60, height: 22 };
  const knoll = { a: -185, c: -62, half: [30, 20], foot: 48, height: 8 };
  const spurs = [
    { from: [252, 98], to: [140, 98], half: 30, top: 79 },
    { from: [252, -93], to: [140, -93], half: 30, top: 78 },
  ];
  /**
   * The quarry, cut into the hill at the land's edge beyond the bottom left-hand corner of the line,
   * in a frame of its own: `u` metres in from its mouth, `v` metres across to the left. In front of
   * the mouth is a level yard; inside, a level floor (the lower terrace) with steep faces round it,
   * and behind that, 7 m higher, the upper terrace, reached by a ramp along the right-hand face.
   */
  const quarry = (() => {
    const mouth = [-197, -352];
    const into = [-0.7, -0.714].map(k => k / Math.hypot(0.7, 0.714));
    const across = [into[1], -into[0]];
    const point = (u, v) => [mouth[0] + into[0] * u + across[0] * v, mouth[1] + into[1] * u + across[1] * v];
    /** Where (a, c) is in the quarry's frame. */
    const frame = (a, c) => {
      const [da, dc] = [a - mouth[0], c - mouth[1]];
      return { u: da * into[0] + dc * into[1], v: da * across[0] + dc * across[1] };
    };
    return {
      mouth,
      into,
      across,
      point,
      frame,
      /** True on the quarry's yard, floor, ramp or upper terrace at (a, c), or within `margin` of one. */
      on(a, c, margin = 0) {
        const { u, v } = frame(a, c);
        return [this.yard, this.lower, this.upper, this.ramp].some(
          ({ u0, u1, v0, v1 }) => u > u0 - margin && u < u1 + margin && v > v0 - margin && v < v1 + margin,
        );
      },
      /** Each a rectangle in the quarry's frame, from u0 to u1 in and v0 to v1 across. */
      yard: { u0: -38, u1: 0, v0: -22, v1: 22 },
      lower: { u0: 0, u1: 40, v0: -25, v1: 25 },
      upper: { u0: 40, u1: 65, v0: -35, v1: 30, rise: 7 },
      ramp: { u0: -24, u1: 40, v0: -38, v1: -25 },
    };
  })();
  const oldLine = way(
    [
      [-372, -20],
      [-369, -40],
      [-371, -100],
      [-372, -185, 70],
      [-326, -272, 70],
      [-250, -300, 50],
      quarry.point(-22, 6),
    ],
    80,
  );
  const tracks = {
    mill: way(
      [
        here(loop.nearest(...at(-140, -260)).sample),
        [-110, -246],
        [-80, -214],
        [-42, -170],
        [-14, -128],
        [17, -92],
        [-7, -58],
        [-45, -58],
        [-85, -88],
        [-150, -136],
        here(loop.nearest(...at(-216, -171)).sample),
      ],
      22,
    ),
    view: way(
      [
        here(street.nearest(...at(-246, 150)).sample),
        [-185, 168],
        [-110, 168],
        [-55, 170],
        [5, 158],
        [42, 120],
        [40, 70],
        [8, 42],
        [-30, 48],
        [-50, 82],
        [-38, 108],
        [hill.a, hill.c],
      ],
      24,
    ),
    ponds: (() => {
      const [p1, p2, p3] = ponds;
      const mid = (p, q) => [(p.a + q.a) / 2, (p.c + q.c) / 2];
      const across = [Math.cos(p1.turn), Math.sin(p1.turn)];
      const end = ([a, c], side) => [a + across[0] * side, c + across[1] * side];
      const [b1, b2] = [mid(p1, p2), mid(p2, p3)];
      return way(
        [
          here(loop.nearest(...at(-236, -146)).sample),
          [-215, -168],
          end(b1, 31),
          end(b1, -31),
          end(b2, -31),
          end(b2, 31),
          [-262, -124],
          here(loop.nearest(...at(-261, -94)).sample),
        ],
        16,
      );
    })(),
    // Straight up the front of the knoll from the square, as a drive to a house on a hill does.
    chateau: (() => {
      const [da, dc] = [knoll.a - square[0], knoll.c - square[1]];
      const length = Math.hypot(da, dc);
      return way(
        [
          [square[0] + (da * 12) / length, square[1] + (dc * 12) / length],
          [knoll.a, knoll.c],
        ],
        18,
      );
    })(),
    quarry: way(
      [
        here(loop.nearest(...at(...quarry.point(-44, -18))).sample),
        quarry.point(-30, -32),
        [...quarry.point(52, -32), 10],
        quarry.point(52, 18),
      ],
      10,
    ),
  };

  /**
   * The fields beside the road round the basin, each a rectangle a0 to a1 out and c0 to c1 across in
   * the land's own frame, and the same in the frame of `fields` (as FIELD_PLOTS is in the valley's,
   * with its rows along its local Z): two hay meadows, two of grain, one of rape and an orchard.
   */
  const fields = { x, z, rotation: Math.atan2(ux, uz) };
  const plots = [
    { id: 'meadow', kind: 'hay', a0: -200, a1: -110, c0: 222, c1: 302 },
    { id: 'barley', kind: 'grain', a0: -95, a1: -20, c0: 228, c1: 302 },
    { id: 'pasture', kind: 'hay', a0: -45, a1: 55, c0: -378, c1: -306 },
    { id: 'wheat', kind: 'grain', a0: 70, a1: 160, c0: -378, c1: -310 },
    { id: 'rape', kind: 'rape', a0: 64, a1: 140, c0: 330, c1: 386 },
    { id: 'orchard', kind: 'orchard', a0: 40, a1: 125, c0: -200, c1: -110 },
  ].map(plot => ({ ...plot, x0: -plot.c1, x1: -plot.c0, z0: plot.a0, z1: plot.a1 }));
  const station = { from: railAt(-350, 9), to: railAt(-350, 80), side: -1 };
  const portals = [128, 68, -63, -123].map(c => railAt(185, c));
  const crossingAt = (id, path, [a, c]) => {
    const s = railAt(a, c);
    const p = railway.at(s);
    return { s, roadS: path.nearest(p.x, p.z).s, x: p.x, z: p.z, road: id, path };
  };

  /** The roofed bridge: the loop's crossing of the stream, straight for 30 m either side. */
  const bridgeAt = closestApproach(loop, brook).sample.s;
  const spans = [
    { id: 'foot-bridge', style: 'covered', path: loop, from: bridgeAt - 14, to: bridgeAt + 14, width: 5.5 },
  ];

  // The village: two rows of houses wall to wall, facing each other across the street where it leaves the square, a
  // church and a pub on the square, the station's building beside its platform and a petrol station on the road in.
  const rows = [
    townRow(street, -1, 34, ['shop', 'dormer', 'dormer', 'balcony']),
    townRow(street, 1, 30, ['balcony', 'dormer', 'shop']),
  ];
  const village = {
    rows,
    houses: rows.flatMap(row => row.houses),
    church: site([-232, -14], square),
    pub: site([-310, -52], square),
  };
  const stationHouse = beside(railway, (station.from + station.to) / 2, station.side * 19);
  const garage = (() => {
    const s = road.nearest(...at(-398, -16)).s;
    const back = 20;
    return beside(road, s, back, { forecourt: { x0: -14, x1: 14, z0: -10, z1: back - GRAVEL_HALF_WIDTH + 0.4 } });
  })();
  const chateau = site([knoll.a, knoll.c], square, { top: [60, 40], height: knoll.height });
  const farm = { ...site([-238, 250], [-200, 210]), yard: spot(-238, 250), paddock: spot(-205, 278) };
  const sawmill = site([-394, -112], here(oldLine.nearest(...at(-371, -112)).sample));

  const lookout = spot(hill.a, hill.c);
  /** The spillway: at the foot of the dam's left-hand end, where the stream begins, facing down it. */
  const spillway = { ...brook.at(0), heading: Math.atan2(-brook.at(0).dx, -brook.at(0).dz) };
  /**
   * The old line's cutting through its spur, on the long straight stretch of the line beyond the
   * corner of the railway: its middle, which way the line runs through it (a heading, as the car's)
   * and how long it is.
   */
  const oldTunnel = (() => {
    const middle = oldLine.at(oldLine.nearest(...at(-349, -228)).s);
    return { x: middle.x, z: middle.z, s: middle.s, heading: Math.atan2(-middle.dx, -middle.dz), length: 60 };
  })();
  /** The level sites, each a circle `radius` across that eases into the ground round it over `falloff`. */
  const pads = [
    { ...spot(...square), radius: 18, falloff: 12 },
    // The rows with the street between them, all on one level.
    (() => {
      const [from, to] = [28, 82];
      const middle = beside(street, (from + to) / 2, 1);
      const reach = TOWN_ROW.front + TOWN_ROW.depth + 1;
      return boxPad(middle, { x0: (from - to) / 2, x1: (to - from) / 2, z0: 1 - reach, z1: 1 + reach }, 9);
    })(),
    { ...village.church, radius: 12, falloff: 8 },
    { ...village.pub, radius: 9, falloff: 6 },
    { ...stationHouse, radius: 7, falloff: 6 },
    { ...garage, radius: 17, falloff: 8 },
    { ...millSpot, radius: 7, falloff: 5 },
    { ...farm.yard, radius: 14, falloff: 8 },
    { ...farm.paddock, radius: 16, falloff: 8 },
    { ...sawmill, radius: 15, falloff: 8 },
    { ...lookout, radius: 9, falloff: 8 },
    // The middle of the knoll's level top, which reaches 20 m further either way across it.
    { ...chateau, radius: 19, falloff: 4 },
  ].map(({ x, z, radius, falloff, box }) => ({ x, z, radius, falloff, box }));
  /**
   * Where none of the land's own trees or rocks stands: round every site and over its yard, the
   * chateau's knoll and its slopes, the quarry's pit and yard, and the station's platform.
   */
  const clearings = [
    ...pads.filter(({ box }) => !box).map(({ x, z, radius, falloff }) => ({ x, z, r: radius + falloff + 6 })),
    // The rows and the gardens behind them, house by house.
    ...rows.flatMap(row => row.houses.map(({ x }) => ({ ...inFrame(row, x, -TOWN_ROW.depth), r: 20 }))),
    { ...spot(knoll.a, knoll.c), r: 70 },
    { ...spot(...quarry.point(10, 0)), r: 62 },
    { ...spot(...quarry.point(55, 0)), r: 48 },
    { ...railway.offset((station.from + station.to) / 2, station.side * 12), r: 48 },
  ];

  return {
    x,
    z,
    bearing,
    radius: 500,
    low,
    level,
    crest,
    at,
    spot,
    local,
    along,
    facing,
    lake,
    outside,
    ponds,
    ovalOut,
    wet: (px, pz) => outside(...here({ x: px, z: pz })),
    waterAt: (px, pz) => {
      const [a, c] = here({ x: px, z: pz });
      if (outside(a, c) < 8) return level;
      const pond = ponds.find(p => ovalOut(a, c, p) < 6);
      return pond ? pond.level : -Infinity;
    },
    dam: { ...dam, from: spot(dam.a, dam.c0), to: spot(dam.a, dam.c1), crest },
    spillway,
    /** The height of the rails' bed at the outer portal of the right-hand spur and of the left-hand one. */
    railTop: { right: 65, left: 64 },
    railway,
    railTightest: rail.tightest,
    station,
    tunnels: [
      { from: portals[0], to: portals[1] },
      { from: portals[2], to: portals[3] },
    ],
    viaduct: { from: portals[1], to: portals[2] },
    crossings: [
      crossingAt('foot-road', road, [-350, -20]),
      crossingAt('foot-loop', loop, [20, 320]),
      crossingAt('foot-loop', loop, [-138, -295]),
    ],
    road,
    street,
    loop,
    oldLine,
    tracks,
    spans,
    pads,
    clearings,
    lookout,
    oldTunnel,
    village,
    stationHouse,
    garage,
    chateau,
    farm,
    sawmill,
    stream: world(stream),
    race,
    mill: millSpot,
    hill,
    knoll,
    spurs,
    quarry,
    fields,
    fieldPoint: localFrame(fields.x, fields.z, fields.rotation),
    plots,
    /** The plot at (x, z), or null: within `margin` metres of it. */
    plotAt: (px, pz, margin = 0) => {
      const { a, c } = local(px, pz);
      return plots.find(p => a > p.a0 - margin && a < p.a1 + margin && c > p.c0 - margin && c < p.c1 + margin) ?? null;
    },
    square: spot(...square),
  };
})();

/**
 * Where the village square's furniture stands, and the shape of the chateau on its knoll. The
 * square's furniture is set round a ring 15 to 18 m from its middle, each piece with its front
 * turned in to the middle, so that the ways in (the road, the street, the loop and the chateau's
 * track) and the clear circle of 11 m in the middle are left open; pieces either touch or stand
 * further apart than a car can be wedged between. The chateau is in the frame of
 * FOOTHILLS.chateau (local +Z towards the square), moved `centre` metres along it to the middle of
 * its courtyard, which is clear of the end of the track: a courtyard `court` metres each way, with a
 * round fountain of `fountain` metres in its middle, a gatehouse `front` metres deep across its front
 * with a gateway `gate` metres each side of the axis and `gateHeight` high, a rear range `rear`
 * metres deep behind it and a garden behind that, all inside a balustrade `wall.x` metres each way
 * from the axis, from `wall.front` back to `wall.back`.
 */
export const FOOT_TOWN = (() => {
  const { square } = FOOTHILLS;
  const ring = (degrees, r, more = {}) => {
    const [dx, dz] = polar(degrees, r);
    return { x: square.x + dx, z: square.z + dz, rotation: Math.atan2(-dx, -dz), ...more };
  };
  return {
    clear: 11,
    /** Three stalls in a row along the ring, with the bus shelter at one end. */
    market: ring(-103, 17.5),
    pump: ring(150, 16.5),
    notice: ring(186, 17.5),
    lime: ring(0, 17.8),
    maypole: ring(33, 16.5),
    signpost: ring(-38, 15),
    /** The geese's yard, in its own frame as the farms' hens' are. */
    geese: ring(86, 16.5, { x0: -5.5, x1: 5.5, z0: -3, z1: 3, hens: 5 }),
    /** The pub's dog, asleep by its door, in the pub's frame. */
    dog: { x: 1.4, z: 0.55 },
    chateau: {
      centre: -5,
      court: 10.7,
      fountain: 1.7,
      gate: 3.1,
      gateHeight: 4.5,
      front: 4.5,
      rear: 5.5,
      wall: { x: 28, front: 15.2, back: -30 },
    },
  };
})();

/** True inside the foothills' own fence, `margin` in from it. */
export function inFoothills(x, z, margin = 0) {
  return (x - FOOTHILLS.x) ** 2 + (z - FOOTHILLS.z) ** 2 < (FOOTHILLS.radius - margin) ** 2;
}

/**
 * What the foothills are put to work with: the quarry's machines and the truck's round, the farm's
 * herds and hens, the sheep on the pasture and the orchard's trees.
 */
export const FOOTWORK = (() => {
  const F = FOOTHILLS;
  const q = F.quarry;
  /** A point (u, v) in the quarry's frame, as { x, z }. */
  const Q = (u, v) => F.spot(...q.point(u, v));
  /** The heading (as the car's) of something facing along (du, dv) in the quarry's frame. */
  const heading = (du, dv) => F.facing(q.into[0] * du + q.across[0] * dv, q.into[1] * du + q.across[1] * dv);
  const [dig, pile] = [Q(30.75, 17.5), Q(30.75, 25)];
  // The old line's last rails end in the yard; the flat wagon stands beside them with the crane
  // and the stack of blocks it lifts from.
  const endAt = F.oldLine.length - 14;
  const [line, ahead] = [F.oldLine.at(endAt), F.oldLine.at(endAt - 3)];
  const side = (() => {
    const [dx, dz] = [ahead.x - line.x, ahead.z - line.z];
    const length = Math.hypot(dx, dz);
    const [px, pz] = [-dz / length, dx / length];
    // Towards the quarry's floor, which is to the east in its frame.
    const east = Q(1, 0);
    const west = Q(0, 0);
    return (east.x - west.x) * px + (east.z - west.z) * pz > 0 ? 1 : -1;
  })();
  const across = (() => {
    const [dx, dz] = [ahead.x - line.x, ahead.z - line.z];
    const length = Math.hypot(dx, dz);
    return { x: (-dz / length) * side, z: (dx / length) * side, dx: dx / length, dz: dz / length };
  })();
  const beside = distance => ({ x: line.x + across.x * distance, z: line.z + across.z * distance });
  // The farm: hens in the yard, horses and a foal in the paddock and three pigs in a sty by the barn.
  const farm = F.farm;
  const farmAt = (lx, lz) => localFrame(farm.x, farm.z, farm.rotation)(lx, lz);
  // The pigs keep to the front of the sty, clear of the shelter at its back.
  const sty = { ...farmAt(33, 2), radius: 4.6 };
  const pigs = { ...farmAt(33, 2.6), radius: 2.2 };
  const paddock = { ...farm.paddock, radius: 12 };
  // Sheep on the pasture, a dog that circles them and the shepherd.
  const pasture = F.plots.find(plot => plot.id === 'pasture');
  const flock = { ...F.spot((pasture.a0 + pasture.a1) / 2, (pasture.c0 + pasture.c1) / 2), radius: 17 };
  // The orchard: apple and plum trees seven metres apart each way.
  const orchard = F.plots.find(plot => plot.id === 'orchard');
  const random = createRandom(7741);
  const trees = [];
  for (let j = 0; j < 12; j++) {
    for (let i = 0; i < 10; i++) {
      const [a, c] = [orchard.a0 + 9.5 + i * 7, orchard.c0 + 7 + j * 7];
      trees.push({
        ...F.spot(a, c),
        a,
        c,
        row: j,
        scale: 0.85 + random() * 0.3,
        rotation: random() * Math.PI * 2,
        fruit: j % 2 ? 'plum' : 'apple',
      });
    }
  }
  return {
    quarry: {
      Q,
      heading,
      digger: { ...dig, heading: heading(0, 1) },
      pile: { ...pile, radius: 3.2 },
      hopper: { ...Q(-1.4, 4.2), heading: heading(1, 0) },
      crusher: { ...Q(-8.5, 4.2), heading: heading(1, 0) },
      cone: { ...Q(-5, -12.5), radius: 3.4 },
      belt: { from: Q(-5, 2.2), to: Q(-5, -9.6) },
      hut: { ...Q(57.5, -9.3), heading: heading(-1, 0) },
      siren: Q(45.5, 6),
      rig: { ...Q(60.5, 4.5), heading: heading(-1, 0) },
      blocks: { ...Q(60, -14), heading: heading(0, 1) },
      wagon: { ...beside(5.5), heading: Math.atan2(-across.dx, -across.dz), dx: across.dx, dz: across.dz },
      crane: { ...beside(8.4), heading: Math.atan2(-across.dx, -across.dz) },
      stack: { ...beside(11.3), heading: Math.atan2(-across.dx, -across.dz) },
    },
    farm: { sty, paddock, at: farmAt },
    flock,
    orchard: { ...orchard, trees },
    herds: [
      { kind: 'horse', ...paddock, count: 4, young: 1 },
      { kind: 'pig', ...pigs, count: 3, young: 1 },
      { kind: 'sheep', ...flock, count: 8, young: 2 },
    ],
    yards: [{ x: farm.x, z: farm.z, rotation: farm.rotation, x0: -7, x1: 7, z0: -6, z1: 8, hens: 6 }],
  };
})();

// --- The forest ----------------------------------------------------------------------------
// A land of its own beyond the fence in the west, through a gap in the hills: rolling hills under
// old forest, dark spruce with beeches among it, mossy granite boulders and fallen trunks. A river
// comes out of a round dark lake under a steep wall in the north-west, runs down past the
// forester's lodge in the middle of the land and through a gorge of huge rounded boulders, and
// leaves through the mountains in the south. An old canal for floating logs leaves it at a weir
// above the gorge and runs along the hillside high above it, through a short tunnel in a spur of
// rock, to a pool at its lower end; a high peat bog with dwarf pines and dark pools lies in the
// north-east, and a brook comes down out of the hills in the south into the gorge. A gravel road
// leaves the outer road due west and comes through a gap in the hills to the lodge; an easy track
// goes round the north of the land, over the river at the weir, along the lake's shore and past
// the bog, and rougher ones go down the gorge through its fords, along the canal, round the bog
// and up to a lookout tower, while the hardest trail of all loops through the deepest forest in
// the south. (After the Šumava: the Vydra in its gorge at Povydří and the log-floating canal along
// it, the Schwarzenberg canal and its tunnel, Plešné jezero under its wall, and the high bogs round
// Modrava.)
//
// The land is square to the world, so places in it are given in the world's own frame: x east
// and z south.

export const FOREST = (() => {
  const [x, z] = [-1222.5, -60];
  /** Half its size east to west and north to south, and the radius its corners are rounded to. */
  const half = [242.5, 560];
  const corner = 150;
  /** How far outside its fence a point is, in metres: negative inside it. */
  const outside = (px, pz) => {
    const qx = Math.abs(px - x) - (half[0] - corner);
    const qz = Math.abs(pz - z) - (half[1] - corner);
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - corner;
  };
  /**
   * The point `t` of the way round its fence (from 0 to 1, starting at the middle of its east side
   * and going round by the south), `out` metres outside it: { x, z }.
   */
  const fenceAt = (t, out = 0) => {
    const [sx, sz] = [half[0] - corner, half[1] - corner];
    const r = corner + out;
    const quarter = (Math.PI / 2) * r;
    // The east side's lower half, the south-east corner, the south side and so on round.
    const legs = [
      { length: sz, from: [half[0] + out, 0], to: [half[0] + out, sz] },
      { length: quarter, centre: [sx, sz], start: 0 },
      { length: 2 * sx, from: [sx, half[1] + out], to: [-sx, half[1] + out] },
      { length: quarter, centre: [-sx, sz], start: Math.PI / 2 },
      { length: 2 * sz, from: [-half[0] - out, sz], to: [-half[0] - out, -sz] },
      { length: quarter, centre: [-sx, -sz], start: Math.PI },
      { length: 2 * sx, from: [-sx, -half[1] - out], to: [sx, -half[1] - out] },
      { length: quarter, centre: [sx, -sz], start: (3 * Math.PI) / 2 },
      { length: sz, from: [half[0] + out, -sz], to: [half[0] + out, 0] },
    ];
    let d = (((t % 1) + 1) % 1) * legs.reduce((sum, leg) => sum + leg.length, 0);
    for (const leg of legs) {
      if (d > leg.length && leg !== legs.at(-1)) {
        d -= leg.length;
        continue;
      }
      const k = Math.min(1, d / leg.length);
      if (leg.centre) {
        const angle = leg.start + (k * Math.PI) / 2;
        return { x: x + leg.centre[0] + Math.cos(angle) * r, z: z + leg.centre[1] + Math.sin(angle) * r };
      }
      return { x: x + lerp(leg.from[0], leg.to[0], k), z: z + lerp(leg.from[1], leg.to[1], k) };
    }
    return { x, z };
  };
  /** How long its fence is round, `out` metres outside it. */
  const fenceLength = (out = 0) => 4 * (half[0] - corner) + 4 * (half[1] - corner) + 2 * Math.PI * (corner + out);
  const way = (corners, radius) => createPath(footWay(corners, radius).points);
  /** The point on `path` nearest (px, pz), as [x, z], to start or end a way on it. */
  const on = (path, px, pz) => {
    const { sample } = path.nearest(px, pz);
    return [sample.x, sample.z];
  };
  /** A site at (px, pz) whose front (its own +Z) faces (tx, tz): { x, z, rotation }, turned about Y as a model is. */
  const site = ([px, pz], [tx, tz], more = {}) => ({ x: px, z: pz, rotation: Math.atan2(tx - px, tz - pz), ...more });
  /** The same for a site `side` metres to the right of `path` at `s`, facing it. */
  const beside = (path, s, side, more = {}) => {
    const [p, q] = [path.offset(s, side), path.at(s)];
    return { x: p.x, z: p.z, rotation: Math.atan2(q.x - p.x, q.z - p.z), ...more };
  };

  /** The forester's lodge stands in a clearing in the middle of the land, where the road in ends. */
  const lodge = { x: -1180, z: -40, radius: 16 };
  /** A point on the edge of the lodge's yard, at an angle in degrees round from due east. */
  const yard = degrees => {
    const angle = (degrees * Math.PI) / 180;
    return [lodge.x + Math.cos(angle) * (lodge.radius - 0.5), lodge.z + Math.sin(angle) * (lodge.radius - 0.5)];
  };

  /** The lake, round and dark under the steep wall of its corrie, and the height of its water. */
  const lake = { x: -1385, z: -480, radius: 56, level: 93.5 };
  /** How far outside the lake a point is, in metres: negative in the water. Its shore wanders a little. */
  const lakeOut = (px, pz) => {
    const angle = Math.atan2(pz - lake.z, px - lake.x);
    const wander = 3.2 * Math.sin(angle * 3 + 0.7) + 1.8 * Math.sin(angle * 7 + 2.1);
    return Math.hypot(px - lake.x, pz - lake.z) - lake.radius - wander;
  };
  /** The bog: an oval on a level shelf of the hills in the north-east, and the height of its peat. */
  const bog = { x: -1120, z: -470, along: 92, across: 70, turn: 0.12, level: 88.5 };
  /** How far outside the bog a point is, straight out from its middle: negative on it. */
  const bogOut = (px, pz) => {
    const [dx, dz] = [px - bog.x, pz - bog.z];
    const [cos, sin] = [Math.cos(bog.turn), Math.sin(bog.turn)];
    const [u, v] = [(dx * cos + dz * sin) / bog.along, (-dx * sin + dz * cos) / bog.across];
    const k = Math.hypot(u, v);
    const wander = 2.5 * Math.sin(Math.atan2(v, u) * 5 + 1.3);
    return (k > 1e-6 ? Math.hypot(dx, dz) * (1 - 1 / k) : -Math.min(bog.along, bog.across)) + wander;
  };
  /** The dark pools out on the bog, each a circle. */
  const pools = [
    { x: -1112, z: -452, radius: 7 },
    { x: -1150, z: -492, radius: 5.5 },
    { x: -1078, z: -500, radius: 6 },
    { x: -1176, z: -455, radius: 4 },
    { x: -1064, z: -458, radius: 4.5 },
  ];

  /** The river, from the lake's outflow down past the weir and through the gorge, and out through the mountains. */
  const river = [
    [-1356, -442],
    [-1344, -418],
    [-1334, -380],
    [-1330, -330],
    [-1334, -280],
    [-1340, -230],
    [-1343, -180],
    [-1341, -150],
    [-1334, -110],
    [-1324, -60],
    [-1318, -5],
    [-1322, 50],
    [-1330, 100],
    [-1326, 150],
    [-1316, 192],
    [-1307, 240],
    [-1306, 290],
    [-1314, 340],
    [-1312, 390],
    [-1300, 440],
    [-1294, 490],
    [-1298, 530],
    [-1286, 572],
    [-1292, 620],
  ];
  const stream = createPath(river, { spacing: 1.5 });
  /** The brook, from a spring in the hills in the south-east down into the river in the gorge. */
  const brookPoints = (() => {
    const mouth = stream.nearest(-1306, 266).sample;
    // It runs into the river from the east, ending a little way into its water.
    return [
      [-1084, 318],
      [-1130, 306],
      [-1190, 292],
      [-1236, 280],
      [-1272, 271],
      [mouth.x + 3, mouth.z],
    ];
  })();
  /** The weir across the river, where the canal is let out of it, `s` metres down the river. */
  const weir = { s: stream.nearest(-1341, -160).s };
  Object.assign(weir, stream.at(weir.s));

  /**
   * The canal: 3 m wide between walls of granite blocks and a metre deep, let out of the river on
   * its right bank just above the weir and led along the hillside, falling evenly, through a short
   * tunnel in a spur of rock, to the pool at its lower end where the logs gather.
   */
  const canal = (() => {
    const path = way(
      [
        [-1347, -170],
        [-1364, -158],
        [-1384, -136, 30],
        [-1398, -104, 40],
        [-1406, -50, 60],
        [-1408, 10, 80],
        [-1404, 70, 80],
        [-1398, 130, 80],
        [-1395, 170, 80],
        [-1398, 230, 80],
        [-1404, 300, 80],
        [-1400, 350, 50],
        [-1396, 376],
      ],
      40,
    );
    const tunnel = { from: path.nearest(-1397, 152).s, to: path.nearest(-1395, 190).s };
    return {
      path,
      halfWidth: 1.5,
      depth: 1,
      /** The water's height where it leaves the river and at the pool, falling evenly between. */
      top: 86.6,
      bottom: 85.5,
      /**
       * How far above its water the ground beside it lies (below it, so its walls hold the water in,
       * standing a little over the ground either side), and how far below its water the ground under
       * it is cut away: barely deeper than the ground beside it, so where the ground's grid of points
       * reaches out under the walls no ditch shows beyond them.
       */
      bank: -0.25,
      sunk: 0.3,
      tunnel,
      level: s => lerp(86.6, 85.5, Math.min(1, Math.max(0, s / path.length))),
    };
  })();
  /** The pool at the canal's lower end, an oval along it, as level as the canal's end. */
  const pool = { x: -1396, z: 394, along: 22, across: 11.5, level: canal.bottom };
  /** How far outside the pool's water a point is, in metres, straight out from its middle: negative in it. */
  const poolOut = (px, pz) => {
    const [dx, dz] = [px - pool.x, pz - pool.z];
    const k = Math.hypot(dx / pool.across, dz / pool.along);
    return k > 1e-6 ? Math.hypot(dx, dz) * (1 - 1 / k) : -pool.across;
  };
  /**
   * The last ford down the gorge, near (x, z), is as deep as a ford may be; the river's other
   * fords are shallower: how deep each is.
   */
  const deepFord = { x: -1312, z: 390, depth: 0.29, shallow: 0.17 };
  /** The spur of rock the canal tunnels through: a ridge from the mountains towards the river, and how high it stands over the canal. */
  const spur = { from: [-1475, 158], to: [-1338, 174], half: 16, rise: 6.5 };

  // The road in: due west from the outer road at the north end of the village, across the
  // valley's floor, through the gap in the hills and up to the lodge's yard.
  const join = OUTER_ROAD.nearest(-822, -48).sample;
  const road = way(
    [
      [join.x, join.z],
      [-866, -46],
      [-918, -32],
      [-968, -14],
      [-1022, -4, 70],
      [-1082, -14, 70],
      [-1132, -32, 50],
      yard(10),
    ],
    60,
  );

  // The easy track round the north of the land, from the lodge's yard out past the charcoal
  // burner, over the river by a bridge above the weir, up the far bank to the lake's shore, back
  // over the river where it leaves the lake, along below the bog and back down to the yard.
  const loop = way(
    [
      yard(195),
      [-1240, -62],
      [-1288, -108, 50],
      [-1318, -176, 40],
      [-1372, -190],
      [-1394, -232, 40],
      [-1400, -300, 60],
      [-1408, -362, 40],
      [-1392, -408, 30],
      [-1362, -414, 40],
      [-1330, -405],
      [-1290, -392, 50],
      [-1235, -381, 50],
      [-1196, -364, 40],
      [-1174, -306, 50],
      [-1162, -224, 60],
      [-1170, -130, 60],
      [-1178, -86],
      yard(270),
    ],
    45,
  );

  // Round the bog's firmer edge, from the easy track below its south-west corner, round the west,
  // north and east sides, and back along its south side to the easy track.
  const bogWay = way(
    [
      on(loop, -1238, -382),
      [-1240, -420],
      [-1234, -496, 40],
      [-1188, -552, 40],
      [-1112, -568, 50],
      [-1042, -546, 40],
      [-1012, -480, 40],
      [-1014, -414, 30],
      [-1040, -394, 30],
      [-1110, -388, 40],
      [-1170, -378, 40],
      on(loop, -1198, -366),
    ],
    40,
  );

  // The lookout tower stands on a knoll between the lodge and the bog. Its track leaves the easy
  // track's way back to the yard, goes up past the tower, through its yard, and on down to meet the
  // track round the bog at its south-east corner.
  const tower = { x: -1075, z: -215, radius: 12 };
  const towerWay = way(
    [
      on(loop, -1164, -252),
      [-1130, -258],
      [-1098, -240, 30],
      [tower.x, tower.z],
      [-1048, -244, 30],
      [-1026, -300, 40],
      on(bogWay, -1022, -392),
    ],
    35,
  );

  // The hard trail: out of the lodge's yard to the south, round through the deepest of the forest
  // past the glassworks, across the brook, round the south and up the east side, and back to the
  // yard by a winding way through the middle, past the deer's meadow.
  const trail = way(
    [
      yard(100),
      [-1184, 14],
      [-1218, 34, 25],
      [-1214, 72, 25],
      [-1236, 98, 30],
      [-1254, 150, 30],
      [-1240, 206, 25],
      [-1226, 228, 20],
      [-1254, 250, 20],
      [-1242, 286],
      [-1252, 322, 25],
      [-1214, 344, 30],
      [-1156, 332, 30],
      [-1120, 362, 25],
      [-1158, 398, 25],
      [-1208, 412, 25],
      [-1214, 440, 25],
      [-1170, 458, 40],
      [-1100, 446, 30],
      [-1058, 410, 30],
      [-1036, 370, 25],
      [-1056, 334, 25],
      [-1028, 304, 25],
      [-1026, 244, 30],
      [-1060, 214, 30],
      [-1110, 204, 40],
      [-1160, 198, 30],
      [-1188, 168, 25],
      [-1172, 128, 25],
      [-1122, 112, 40],
      [-1076, 98, 30],
      [-1040, 86, 25],
      [-1036, 48, 25],
      [-1080, 26, 25],
      [-1128, 16, 30],
      [-1152, 0],
      yard(65),
    ],
    30,
  );

  // Down the gorge: from the easy track above the weir along the river's floor, over it by three
  // fords and a log bridge, and up out of it at its lower end to the hard trail.
  const gorge = way(
    [
      on(loop, -1300, -134),
      [-1302, -100],
      [-1298, -50, 50],
      [-1296, 10, 50],
      [-1298, 48],
      [-1352, 92, 30],
      [-1356, 120, 30],
      [-1352, 134],
      [-1298, 176, 30],
      [-1292, 228, 40],
      [-1286, 264],
      [-1288, 284],
      [-1336, 320, 30],
      [-1340, 350, 30],
      [-1338, 370],
      [-1288, 408, 30],
      [-1274, 436, 30],
      [-1244, 452, 30],
      on(trail, -1214, 432),
    ],
    35,
  );

  // The towpath: from the easy track at the far end of the bridge above the weir, along the
  // canal's uphill side 7 m from its middle, up over the spur above the tunnel, and round the
  // turning place by the pool at the lower end.
  const turning = { x: -1400, z: 437, radius: 12.5 };
  const towpath = (() => {
    const { path, tunnel } = canal;
    const points = [on(loop, -1376, -194), [-1390, -178], [-1402, -150]];
    for (let s = 70; s < path.length - 16; s += 6) {
      // It swings out a little further from the canal over the spur, clear of the portals.
      const off = Math.max(0, tunnel.from - s, s - tunnel.to);
      const p = path.offset(s, 7 + 7 * (1 - smoothstep(off, 8, 30)));
      points.push([p.x, p.z]);
    }
    points.push(
      [pool.x - 20, pool.z - 6],
      [pool.x - 20, pool.z + 12],
      [turning.x - 10, turning.z - 6],
      [turning.x, turning.z],
    );
    return createPath(points);
  })();

  /**
   * The boardwalk out over the bog on low stilts, from beside the bog track to the
   * lookout tower at the edge of its biggest pool, and the tower's middle and half its width.
   */
  const boardwalk = {
    path: createPath(
      [
        [-1110, -393.6],
        [-1107, -408],
        [-1113, -423],
        [-1112, -435.5],
      ],
      { spacing: 0.5 },
    ),
    halfWidth: 0.65,
    platform: { x: -1112, z: -438, half: 2.2 },
  };
  /** Where the loop passes closest to the lake's stony shore, for the stop looking over it. */
  const shore = (() => {
    const { sample } = loop.nearest(lake.x, lake.z + lake.radius);
    return { x: sample.x, z: sample.z };
  })();
  /**
   * Where the shyer animals keep, each within sight of a track: the lynx's boulder above the gorge
   * track, the capercaillie's fallen trunk below the easy track, the dead spruces the woodpeckers
   * work at, the one the owl sits on at night near the yard, how far down the river the black
   * stork's pools and the otters' pool lie, and where the trail goes round the fallen spruce.
   */
  const wild = {
    lynx: { ...gorge.offset(70, -16), seed: 5, size: [3.6, 2.3, 3.2] },
    capercaillie: loop.offset(820, -13),
    snags: [
      { ...loop.offset(120, 7), height: 9.5 },
      { ...trail.offset(300, -7.5), height: 8.5 },
    ],
    owl: { ...loop.offset(40, 9), height: 6.2 },
    stork: [432, 507, 562],
    otters: 668,
    fallen: 652,
    boar: (({ x, z }) => ({ x, z }))(trail.offset(820, -24)),
  };
  const charcoal = { x: -1262, z: -118 };
  const glassworks = { x: -1218, z: 136 };
  const seat = { x: -1132, z: 238 };
  /** The deer's clearing, below the high seat at its edge, with the feeding rack and the salt licks. */
  const meadow = { x: -1118, z: 270, radius: 34 };
  /** The middle of each site that is levelled, and each clearing among the trees. */
  const pads = [
    { ...lodge, falloff: 10 },
    { ...tower, falloff: 8 },
    // The pool's yard, level with the towpath and the canal's end, and the turning place in it.
    { x: pool.x - 6, z: pool.z + 18, radius: 30, falloff: 14, level: canal.bottom + canal.bank },
    { ...turning, falloff: 6, level: canal.bottom + canal.bank },
  ].map(({ x, z, radius, falloff, level = 'ground' }) => ({ x, z, radius, falloff, level }));
  const clearings = [
    { x: lodge.x, z: lodge.z, r: 46 },
    { x: tower.x, z: tower.z, r: 26 },
    { x: turning.x, z: turning.z, r: 22 },
    { x: pool.x, z: pool.z, r: 30 },
    { x: meadow.x, z: meadow.z, r: meadow.radius },
    // The meadow opens out to the hard trail, so the deer can be seen from it.
    { x: meadow.x - 6, z: meadow.z - 40, r: 22 },
    { x: charcoal.x, z: charcoal.z, r: 16 },
    { x: wild.boar.x, z: wild.boar.z, r: 10 },
  ];

  return {
    x,
    z,
    half,
    corner,
    outside,
    fenceAt,
    fenceLength,
    lodge,
    lake,
    lakeOut,
    bog,
    bogOut,
    pools,
    river,
    brook: brookPoints,
    weir,
    canal,
    pool,
    poolOut,
    spur,
    deepFord,
    road,
    loop,
    tower,
    turning,
    tracks: { tower: towerWay, bog: bogWay, trail, gorge, towpath },
    boardwalk,
    shore,
    charcoal,
    glassworks,
    seat,
    meadow,
    wild,
    pads,
    clearings,
    site,
    beside,
  };
})();

/** True inside the forest's own fence, `margin` in from it. */
export function inForest(x, z, margin = 0) {
  if (Math.abs(x - FOREST.x) > FOREST.half[0] - margin || Math.abs(z - FOREST.z) > FOREST.half[1] - margin)
    return false;
  return FOREST.outside(x, z) < -margin;
}

/** How far into the forest a point is, from 0 at its fence to 1 some 60 m in, for its light and weather. */
export function forestness(x, z) {
  if (Math.abs(x - FOREST.x) > FOREST.half[0] + 10 || Math.abs(z - FOREST.z) > FOREST.half[1] + 10) return 0;
  return 1 - smoothstep(FOREST.outside(x, z), -60, 0);
}

/**
 * Whether a point is down in the forest's gorge or out by its bog, where the morning mist lies:
 * how much, 0 to 1, a point on the floor there (the river's bed, or the middle of the bog) and how
 * far above that the mist reaches. Null anywhere else.
 */
export function forestHollow(x, z) {
  if (!inForest(x, z, -20)) return null;
  const river = RIVERS.find(r => r.id === 'forest-river').path;
  const { sample, distance } = river.nearest(x, z);
  const gorge = 1 - smoothstep(distance, 30, 70);
  const bog = 1 - smoothstep(FOREST.bogOut(x, z), 20, 60);
  if (gorge <= 0 && bog <= 0) return null;
  return gorge >= bog
    ? { amount: gorge, x: sample.x, z: sample.z, above: 12 }
    : { amount: bog, x: FOREST.bog.x, z: FOREST.bog.z, above: 8 };
}

// --- The harbour and the island ---------------------------------------------------------------

/**
 * The sea that fills the east of the world beyond the valley's mountains, out past its edge to the
 * horizon: its `level`, the level of the quays round the harbour, 2 m above it, and the depth it is
 * dredged to off them, deep enough for ships drawing 8 m.
 */
export const SEA = { level: 44, quay: 46, dredged: 31 };

/**
 * Where the sea's shore runs outside the harbour, as [z, x]: how far east it is at each distance
 * south. It follows the mountains round the rock town and the lakeland, well clear of their fences,
 * and runs on off the edge of the world to the north and the south, so the sea is open all along
 * the east and the edge never shows. Within the harbour the quays make the shore (see HARBOUR).
 */
const EAST_COAST = [
  [-2400, 1712],
  [-1300, 1710],
  // The bay in front of the northern shore's quay, across the frozen sea.
  [-1262, 1646],
  [-1140, 1642],
  [-1000, 1702],
  [-850, 1682],
  [-740, 1640],
  // The ice harbour's cove.
  [-660, 1562],
  [-626, 1511],
  [-560, 1482],
  [-490, 1398],
  [-445, 1320],
  [-418, 1266],
  [-300, 1258],
  [350, 1258],
  [420, 1272],
  [520, 1300],
  [700, 1336],
  [900, 1366],
  [1140, 1398],
  [1400, 1442],
  [2400, 1532],
];

/** How far east the sea's shore is at `z`, outside the harbour: a smooth line through EAST_COAST. */
export function coastAt(z) {
  const k = Math.max(
    1,
    EAST_COAST.findIndex(([pz]) => pz >= z),
  );
  const [[z0, x0], [z1, x1]] = [
    EAST_COAST[Math.min(k, EAST_COAST.length - 1) - 1],
    EAST_COAST[Math.min(k, EAST_COAST.length - 1)],
  ];
  return lerp(x0, x1, smoothstep(z, z0, z1));
}

/** Lines of the ground's grid (see BANDS in heightfield.js), which the quays' edges are laid along so their walls drop sheer. */
const gridX = k => 1060 + 4.625 * k;
const gridZ = j => -560 + 3.5 * j;

/**
 * A ferry quay at a shore point (x, z) on the sea, as ferryQuay makes one on the fjord, its ramp at
 * the sea's level.
 */
const seaQuay = (x, z, rotation) => ferryQuay(x, z, rotation, SEA.level);

/** True inside the polygon `points` ([x, z] each). */
function insidePolygon(points, x, z) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** How far a point is from the edge of the polygon `points`: negative inside it. */
export function polygonDistance(points, x, z) {
  let best = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[j];
    const [bx, bz] = points[i];
    const [dx, dz] = [bx - ax, bz - az];
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return insidePolygon(points, x, z) ? -best : best;
}

/**
 * The harbour, after a working port on the North Sea: on the mainland coast beyond the valley's
 * mountains to the east, reached by its own road over a low pass from the outer road. Along the
 * shore from north to south: a shipyard with a slipway and a dry dock, a straight container quay
 * with deep water off it for two big ships, a fish quay along a small basin for trawlers and tugs,
 * which a breakwater of rock shelters, with a road along its top to a lighthouse at its end, and
 * beyond it the ferry quay, open to the sea, from which the ferry crosses to the island. The port
 * town climbs the slope behind the quays towards the pass. Everything is in world coordinates, and
 * the quays' edges lie along lines of the ground's grid, so their walls drop sheer to deep water.
 */
export const HARBOUR = (() => {
  const { quay: QUAY } = SEA;
  /** The main quay line, which the container quay, the shipyard's quays and the ferry quay front on. */
  const front = gridX(42);
  /** The fish quay, set back along the basin. */
  const fishFront = gridX(38);

  /**
   * The slipway: from its head on the yard, `x0`, down into the sea, 35 m wide between `z0` and
   * `z1`: level with the quay at its head, `low` where it passes the quay's line and `foot` at its
   * far end under water. Ships are built on it and slid down it into the sea; the gantry crane over
   * it runs on `rails`.
   */
  const slipway = { x0: gridX(10), x1: 1292, z0: gridZ(45), z1: gridZ(55), top: QUAY, low: 44.4, foot: 36 };
  slipway.rails = [slipway.z0 - 4.5, slipway.z1 + 4.5].map(z => ({ from: { x: 1100, z }, to: { x: front - 2, z } }));
  /** The height of the slipway's surface `x` along it. */
  slipway.height = x =>
    x <= slipway.x0
      ? QUAY
      : x <= front
        ? lerp(QUAY, slipway.low, (x - slipway.x0) / (front - slipway.x0))
        : lerp(slipway.low, slipway.foot, Math.min(1, (x - front) / (slipway.x1 - front)));

  /**
   * The dry dock: a basin with stepped concrete sides, from its head at `x0` to the gates at its
   * sea end, `x1`, between the quays at `z0` and `z1`. Its floor, `floor` high, lies between
   * `floorZ0` and `floorZ1`, under the steps on its north side; along its south side a ramp runs
   * down from the quay at the head to the floor, `rampTo` along, between `rampZ0` and `rampZ1`, behind
   * a parapet along `parapet`. The gates hold the sea back, so the floor is dry. A ship stands on
   * blocks over the floor, high enough for a car to drive under its hull.
   */
  const dock = {
    x0: gridX(12),
    x1: front,
    z0: gridZ(58),
    z1: gridZ(72),
    floorZ0: gridZ(60),
    floorZ1: gridZ(68),
    rampZ0: gridZ(69),
    rampZ1: gridZ(71),
    parapet: gridZ(69) - 0.3,
    floor: 35,
    top: QUAY,
  };
  dock.rampTo = dock.x0 + (dock.top - dock.floor) / 0.125;
  /** The ramp's height `x` along the dock. */
  dock.rampHeight = x => lerp(dock.top, dock.floor, clamp((x - dock.x0) / (dock.rampTo - dock.x0), 0, 1));
  /** True on the dock's floor or its ramp, or over its steps: anywhere below the quay round it. */
  dock.within = (x, z, margin = 0) =>
    x > dock.x0 - margin && x < dock.x1 + margin && z > dock.z0 - margin && z < dock.z1 + margin;

  /** The container quay, `z0` to `z1` along the main quay line, with its apron back to `x0`. */
  const containers = { x0: 1184.25, x1: front, z0: gridZ(92), z1: gridZ(178) };
  /** The two rails the gantry cranes run on along the quay, 30.5 m apart. */
  containers.rails = [front - 2.75, front - 33.25].map(x => ({
    from: { x, z: containers.z0 + 2 },
    to: { x, z: containers.z1 - 2 },
  }));
  /**
   * The rows the containers are stacked in, each a block `halfX` by `halfZ` about its middle, with
   * lanes at least 8 m wide between them and to the crane rails and the road behind.
   */
  containers.stacks = [-206, -150, -94, -38, 18].map(z => ({ x: 1201, z, halfX: 12.5, halfZ: 24, rotation: 0 }));
  /** Where the straddle carriers wait, in the lanes between the rows, facing along them. */
  containers.carriers = [
    { x: 1217.25, z: -178, heading: 0 },
    { x: 1201, z: -122, heading: Math.PI / 2 },
    { x: 1217.25, z: -10, heading: Math.PI },
  ];
  /** The berths for two big ships along the quay: each its middle, the way it lies, its length, beam and draught. */
  const berths = [-163, -12].map(z => ({ x: front + 17, z, rotation: 0, length: 140, beam: 26, draught: 8 }));

  /** The fish quay along the basin, `z0` to `z1`, its front set back to `fishFront`. */
  const fish = { x0: 1190, x1: fishFront, z0: containers.z1, z1: gridZ(234) };
  fish.market = { x: 1202, z: 140, halfX: 10, halfZ: 28, rotation: 0 };
  fish.berths = [92, 150, 208].map(z => ({ x: fishFront + 5, z, rotation: 0, length: 26, beam: 7 }));
  fish.tugs = [{ x: front + 7, z: fish.z1 + 2, rotation: Math.PI / 2, length: 24, beam: 9 }];

  /** The ferry quay, open to the sea south of the breakwater, its ramp out from the main quay line. */
  const ferry = { x: front, z: 330, rotation: Math.PI / 2 };

  // The road in: from the outer road over the low pass in the mountains, down through the port
  // town to the fish quay and the ferry quay.
  const join = OUTER_ROAD.nearest(...polar(5, 795)).sample;
  const road = createPath([
    [join.x, join.z],
    [832, 69],
    [880, 68],
    [940, 66],
    [1000, 65],
    [1042, 66],
    [1082, 74],
    [1121, 92],
    [1151, 118],
    [1172, 150],
    [1186, 190],
    [1194, 232],
    [1198, 270],
    [1210, 304],
    [1228, 326],
    [1242, 330],
  ]);
  /** The pass the road crosses, between the hill with the lookout on it and the slopes to the south. */
  const pass = road.at(road.nearest(1040, 66).s);
  // Along the back of the quays, from the town down past the container quay to the shipyard.
  const quayside = createPath(
    footWay(
      [
        [1188, 205],
        [1177, 160],
        [1176, 100],
        [1176, -200],
        [1176, -283],
        [1150, -283],
        [1080, -283],
      ],
      30,
    ).points,
  );
  // Along the top of the breakwater, from the ferry quay out to the lighthouse.
  const breakwater = createPath(
    footWay(
      [
        [1222, 300],
        [1246, 278],
        [1290, 276],
        [1326, 268],
        [1346, 240],
        [1352, 196],
        [1352, 158],
      ],
      30,
    ).points,
  );
  /** The breakwater's crest: `level` high, `half` wide either side of its road, with sides of rock down to the sea floor. */
  const mole = { level: 47.5, half: 6.6, head: 12, slope: 1.25, from: breakwater.nearest(front, 277).s };
  /** The lighthouse, on the round head at the breakwater's end beyond the end of its road, its back to the wall round the head. */
  const end = breakwater.at(breakwater.length);
  const lighthouse = { x: end.x + end.dx * 8.1, z: end.z + end.dz * 8.1, radius: 3.2 };
  // Down into the dry dock: from the shipyard's yard round on to the ramp, down it to the floor and
  // along the floor beside the ship to the gates.
  const dockWay = createPath(
    footWay(
      [
        [1150, -283],
        [1074, -283],
        [1060, -300],
        [1074, -315],
        [dock.x0, -315],
        [dock.rampTo, -315],
        [dock.rampTo + 14, -318],
        [1236, -326],
      ],
      14,
    ).points,
  );
  // Up to the lookout on the hill north of the pass.
  const lookout = { x: 1094, z: -46, radius: 9 };
  const lookoutWay = (() => {
    const { sample } = road.nearest(1046, 62);
    return createPath(
      footWay(
        [
          [sample.x, sample.z],
          [1060, 36],
          [1068, 8],
          [1084, -10],
          [1092, -30],
          [lookout.x, lookout.z + 4],
        ],
        20,
      ).points,
    );
  })();

  // The town: houses on level plots beside the road and along a street across the slope, a church
  // on a shelf above them, the harbour office at the gate to the container quay, warehouses and
  // sheds by the fish quay, and a petrol station on the flat behind the container quay, where the
  // ground is level for its forecourt (the road down to the quays is as steep as it may be all the
  // way, with no level stretch beside it for one).
  const facingRoad = (path, s, side, more = {}) => {
    const [p, q] = [path.offset(s, side), path.at(s)];
    return { x: p.x, z: p.z, rotation: Math.atan2(q.x - p.x, q.z - p.z), ...more };
  };
  const street = createPath(
    footWay(
      [
        [1121, 92],
        [1112, 130],
        [1112, 170],
        [1130, 210],
        [1160, 236],
        [1194, 236],
      ],
      30,
    ).points,
  );
  const s0 = road.nearest(1082, 74).s;
  const houses = [
    facingRoad(road, s0 - 2, -17),
    facingRoad(road, s0 + 24, -17),
    facingRoad(road, s0 + 50, -17),
    facingRoad(road, s0 + 76, -17),
    facingRoad(road, s0 - 2, 17),
    facingRoad(road, s0 + 24, 17),
    facingRoad(road, s0 + 104, 17),
    facingRoad(street, 46, -17),
    facingRoad(street, 70, -17),
    facingRoad(street, 46, 17),
    facingRoad(street, 70, 17),
    facingRoad(street, 112, 17),
    facingRoad(street, 136, -17),
  ];
  const church = facingRoad(street, 100, -23);
  const office = { x: 1160, z: 74, rotation: Math.PI / 2 };
  // The merchants' houses stand in one row, wall to wall, on the level ground under the hill: along the road to the ferry
  // quay, looking over it and the basin's end to the sea. `x`, `z` is the row's middle and `half` half its length.
  const row = (() => {
    const [a, b] = [244, 292].map(z => road.nearest(1198, z).sample);
    const rotation = Math.atan2(b.z - a.z, a.x - b.x);
    const back = 13;
    return {
      x: (a.x + b.x) / 2 - Math.sin(rotation) * back,
      z: (a.z + b.z) / 2 - Math.cos(rotation) * back,
      rotation,
      half: 26,
    };
  })();
  const warehouses = [
    { x: 1204.9, z: 205, halfX: 5.1, halfZ: 18.3, rotation: 0 },
    { x: 1151.7, z: 30, halfX: 10.3, halfZ: 26.3, rotation: 0 },
    { x: 1151.7, z: -60, halfX: 10.3, halfZ: 26.3, rotation: 0 },
  ];
  const sheds = [
    { x: 1150, z: -130, halfX: 10.3, halfZ: 16.3, rotation: 0 },
    { x: 1214, z: 245, halfX: 5.1, halfZ: 8.3, rotation: 0 },
  ];
  /** The shipyard's workshops: the plate shop on the yard, the fitting shop and stores by the quay. */
  const workshops = [
    { x: 1052, z: -392, halfX: 24, halfZ: 18, rotation: 0 },
    { x: 1036, z: -335, halfX: 12.3, halfZ: 15.3, rotation: 0 },
    { x: 1150, z: -255, halfX: 21.3, halfZ: 12.3, rotation: 0 },
  ];
  /** The petrol station on the road in, its front to the road, with its forecourt as the desert's. */
  const garage = (() => {
    const s = quayside.nearest(1176, -194).s;
    const back = 22;
    return facingRoad(quayside, s, -back, {
      forecourt: { x0: -15, x1: 15, z0: -11, z1: back - ROAD_HALF_WIDTH + 0.4 },
    });
  })();

  /**
   * The quays' edges, each a straight line from `a` to `b`, the ground falling away on one side of
   * it to the water, the slipway or the floor of the dry dock: a low kerb stands along every one,
   * which no car climbs. Along the dock's ramp (`ramp`) the quay stands on a wall of its own.
   */
  const edge = (ax, az, bx, bz, kind = 'quay') => ({ a: { x: ax, z: az }, b: { x: bx, z: bz }, kind });
  const edges = [
    edge(front, -416.5, front, slipway.z0),
    edge(slipway.x0, slipway.z0, front, slipway.z0, 'slipway'),
    edge(front, slipway.z1, slipway.x0, slipway.z1, 'slipway'),
    edge(front, slipway.z1, front, dock.z0),
    edge(dock.x0, dock.z0, front, dock.z0, 'dock'),
    edge(dock.x0, dock.parapet, dock.x0, dock.z0, 'dock'),
    edge(front, dock.rampZ1 + 0.2, dock.x0, dock.rampZ1 + 0.2, 'ramp'),
    edge(front, dock.z1, front, containers.z1),
    edge(front, containers.z1, fishFront, containers.z1),
    edge(fishFront, containers.z1, fishFront, fish.z1),
    edge(fishFront, fish.z1, front, fish.z1),
    // Either side of where the breakwater leaves the quay, meeting the walls along it, and either
    // side of the ferry's ramp.
    edge(front, fish.z1, front, breakwater.at(mole.from).z - mole.half + 0.4),
    edge(front, breakwater.at(mole.from).z + mole.half - 0.4, front, ferry.z - 5.4),
    edge(front, ferry.z + 5.4, front, 352),
  ];

  /**
   * The land's fence, as a polygon of [x, z]: round the pass, the town, the quays and the shipyard,
   * out over the water round the breakwater, and open only where the road comes in from the valley.
   */
  const outline = [
    [976, 40],
    [1036, 18],
    [1062, -20],
    [1066, -80],
    [1046, -150],
    [1030, -240],
    [1010, -290],
    [1008, -414.5],
    [1298, -414.5],
    [1298, 100],
    [1386, 134],
    [1386, 296],
    [1270, 302],
    [1270, 352],
    [1186, 356],
    [1140, 336],
    [1112, 292],
    [1100, 226],
    [1076, 166],
    [1032, 118],
    [978, 100],
  ];
  /** The ground kept at the quays' level: the shipyard, the container quay and its back, the fish quay and the ferry quay. */
  const flats = [
    { x0: 1008, x1: front, z0: -422, z1: containers.z0 },
    { x0: 1130, x1: front, z0: containers.z0, z1: containers.z1 },
    { x0: 1162, x1: fishFront, z0: containers.z1, z1: fish.z1 },
    { x0: 1180, x1: front, z0: fish.z1, z1: 352 },
  ];
  const sites = [...houses, church, office, ...warehouses, ...sheds, ...workshops, fish.market];
  /**
   * The level sites off the flats, each a circle `radius` across that eases into the ground round it
   * over `falloff`: the houses, the church, the office, the petrol station and the lookout. The
   * warehouses, sheds and workshops stand on the flats.
   */
  const pads = [
    ...houses.map(({ x, z }) => ({ x, z, radius: 6.5, falloff: 3.5 })),
    { ...church, radius: 10, falloff: 5 },
    { ...office, radius: 9, falloff: 5 },
    { ...garage, radius: 18, falloff: 8, garage: true },
    { ...lookout, radius: 9, falloff: 8, end: true },
  ].map(({ x, z, radius, falloff, garage: forecourt, end }) => ({ x, z, radius, falloff, forecourt, end }));

  return {
    x: 1180,
    z: -30,
    radius: 420,
    level: QUAY,
    front,
    fishFront,
    road,
    pass,
    quayside,
    street,
    breakwater,
    mole,
    lighthouse,
    dockWay,
    lookoutWay,
    lookout,
    slipway,
    dock,
    containers,
    berths,
    fish,
    ferry,
    edges,
    outline,
    flats,
    town: { houses, row, church, office, warehouses, sheds },
    workshops,
    garage,
    sites,
    pads,
    /** The ground the land holds level at the quays' height: on one of `flats`. */
    onFlat: (x, z) => flats.some(f => x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1),
    /** True where the sea stays out though the ground is below it: in the dry dock. */
    dry: (x, z) => dock.within(x, z, 0.5),
    /**
     * Where the shore is at `z` along the harbour: the quays' line, set back along the fish quay;
     * beyond the quays the coast's (see coastAt).
     */
    shoreAt: z => (z < -416.5 || z > 352 ? coastAt(z) : z > containers.z1 && z < fish.z1 ? fishFront : front),
  };
})();

/** True within the harbour's fence, `margin` in from it. */
export function inHarbour(x, z, margin = 0) {
  if (x < 980 || x > 1400 || z < -430 || z > 370) return false;
  return polygonDistance(HARBOUR.outline, x, z) < -margin;
}

/**
 * An island out in the sea off the harbour, after Heimaey in the Westman Islands, reached only by
 * the ferry: a small harbour town on a sheltered inlet facing the mainland, a young volcanic cone
 * above it with a crater at its top, a field of rough black lava below the cone running down to the
 * sea, older ground of green pasture to the west, ringed by sea cliffs where seabirds nest, a beach
 * of black sand, and sea stacks and a skerry offshore. Its shore runs smoothly through `coast`, and
 * the inlet is cut into it from the west; all in world coordinates.
 */
export const ISLAND = (() => {
  const coast = createPath(
    [
      [1508, 374],
      [1514, 354],
      [1538, 338],
      [1590, 330],
      [1640, 330],
      [1690, 336],
      [1730, 352],
      [1762, 380],
      [1778, 425],
      [1782, 480],
      [1784, 535],
      [1788, 590],
      [1784, 645],
      [1770, 694],
      [1752, 734],
      [1726, 762],
      [1694, 780],
      [1656, 792],
      [1628, 804],
      [1602, 794],
      [1562, 780],
      [1520, 760],
      [1482, 724],
      [1456, 672],
      [1442, 610],
      [1442, 548],
      [1454, 494],
      [1478, 450],
      [1500, 412],
    ],
    { closed: true, spacing: 2 },
  );
  const outline = coast.samples.map(p => [p.x, p.z]);
  const [x, z] = [1628, 568];
  /** The inlet the town stands on: its middle line `z`, from its mouth at `x0` to the quay at `x1`, `half` wide there. */
  const inlet = { z: (gridZ(268) + gridZ(281)) / 2, x0: 1470, x1: gridX(118), half: (gridZ(281) - gridZ(268)) / 2 };
  inlet.mouth = 34;
  /** How far the inlet's water reaches either side of its middle line, `x` along it. */
  inlet.width = px => lerp(inlet.half, inlet.mouth, 1 - smoothstep(px, inlet.x0 + 30, inlet.x1 - 40));
  /**
   * How far inland a point is from the shore, in metres: negative out at sea. The inlet is cut in
   * from the west, square at its head, where the quay is.
   */
  const shore = (px, pz) => {
    if (px < 1400 || px > 1860 || pz < 270 || pz > 870) return -60;
    let inland = -coast.nearest(px, pz).distance;
    if (insidePolygon(outline, px, pz)) inland = -inland;
    if (px > inlet.x0 - 40 && px < inlet.x1 + 30 && Math.abs(pz - inlet.z) < inlet.mouth + 30) {
      const across = Math.abs(pz - inlet.z) - inlet.width(px);
      inland = Math.min(inland, Math.max(across, px - inlet.x1));
    }
    return inland;
  };
  /**
   * How much of a cliff the shore is, from 0 to 1, by its bearing from the middle (degrees, 0 east,
   * 90 south): sheer under the headland north of the inlet, down the west coast and round the
   * south tip, and on the cone's flank; low rocks along the lava; a gentle beach in the south.
   */
  const cliffness = (px, pz) => {
    const bearing = (Math.atan2(pz - z, px - x) * 180) / Math.PI;
    const near = (centre, width) => {
      const off = ((((bearing - centre) % 360) + 540) % 360) - 180;
      return Math.exp(-((off / width) ** 2));
    };
    return clamp(
      near(-112, 16) + near(170, 48) + near(108, 22) + 0.8 * near(-60, 20) + 0.5 * near(12, 25) - 1.5 * near(70, 9),
      0,
      1,
    );
  };
  /** The volcanic cone: its middle, its foot `foot` round, the rim of its crater `rim` round, and the crater `depth` deep. */
  const cone = { x: 1652, z: 612, foot: 116, rim: 28, slope: 0.66, depth: 11 };
  /**
   * The lava field below the cone, running down to the sea on the east: an oval about its middle,
   * and how far out across it a point lies, 1 at its edge.
   */
  const lava = { x: 1742, z: 650, rx: 46, rz: 80, turn: -0.35 };
  lava.reach = (px, pz) => {
    const [du, dv] = [px - lava.x, pz - lava.z];
    const [cos, sin] = [Math.cos(lava.turn), Math.sin(lava.turn)];
    return Math.hypot((du * cos + dv * sin) / lava.rx, (-du * sin + dv * cos) / lava.rz);
  };
  /** The beach of black sand on the south shore, about its middle, `reach` along the shore either way. */
  const beach = { x: 1706, z: 782, reach: 34 };
  /** The headland north of the inlet, sheer to the sea on three sides. */
  const headland = { x: 1560, z: 354, radius: 40, height: 26 };

  // The ferry's quay at the head of the inlet, its ramp out along the inlet's middle line.
  const quay = { x: inlet.x1, z: inlet.z, rotation: -Math.PI / 2 };

  // The road round the island: from the town past the foot of the cone and across the lava, along
  // the cliffs above the beach and round the south tip, and up the west coast back to the town.
  const loopCorners = [
    [1614, 462],
    [1668, 484],
    [1722, 502],
    [1760, 540],
    [1770, 598],
    [1766, 660],
    [1742, 704],
    [1692, 730],
    [1654, 762],
    [1620, 776],
    [1576, 764],
    [1522, 740],
    [1484, 698],
    [1466, 640],
    [1464, 574],
    [1476, 516],
    [1516, 476],
    [1574, 460],
  ];
  // Rounded at every corner: it starts and ends half way along the first stretch.
  const start = [(loopCorners[0][0] + loopCorners[1][0]) / 2, (loopCorners[0][1] + loopCorners[1][1]) / 2];
  const loop = createPath(footWay([start, ...loopCorners.slice(1), loopCorners[0], start], 40).points.slice(0, -1), {
    closed: true,
  });
  // From the quay up to the road: its gravel begins just inside the back edge of the quay.
  const quayRoad = (() => {
    const { sample } = loop.nearest(1626, 462);
    const back = inlet.z + inlet.half + 16;
    return createPath([
      [1626, back - 1],
      [1626, back + 7],
      [sample.x, sample.z],
    ]);
  })();
  // Up the cone: from the road on the west on to its flank, and round it, climbing, to the rim.
  const coneWay = (() => {
    const { sample } = loop.nearest(1462, 600);
    const points = [
      [sample.x, sample.z],
      [1486, 596],
      [1512, 588],
      // A wide bend round to the south on to the flank, where the climb round the cone sets off.
      [1522.5, 586.1],
      [1529.8, 587.7],
      [1533.7, 592.9],
    ];
    const [from, to] = [185, -100];
    const count = 57;
    for (let k = 0; k <= count; k++) {
      const bearing = ((from + ((to - from) * k) / count) * Math.PI) / 180;
      const r = lerp(cone.foot + 2, cone.rim + 4, k / count);
      points.push([cone.x + Math.cos(bearing) * r, cone.z + Math.sin(bearing) * r]);
    }
    return createPath(points);
  })();
  /** The lookout on the crater's rim, at the top of the track. */
  const crater = { ...coneWay.at(coneWay.length), radius: 8 };
  // Down on to the black sand, from the road where it passes above the beach.
  // Down to the beach from where the road round the island is lowest above it, slanting across the
  // bank behind the sand so it comes down gently on to it.
  const beachWay = (() => {
    const { sample } = loop.nearest(1732, 709);
    return createPath([
      [sample.x, sample.z],
      [1727, 730],
      [1718, 750],
      [1714, 759],
    ]);
  })();
  // The town: a dozen houses on level plots along its street and the road, a church at the street's
  // top and the fish factory by the quay.
  const townStreet = (() => {
    const { sample } = loop.nearest(1590, 456);
    return createPath(
      footWay(
        [
          [sample.x, sample.z],
          [1586, 480],
          [1566, 500],
          [1540, 512],
        ],
        24,
      ).points,
    );
  })();
  const facing = (path, s, side) => {
    const [p, q] = [path.offset(s, side), path.at(s)];
    return { x: p.x, z: p.z, rotation: Math.atan2(q.x - p.x, q.z - p.z) };
  };
  const houses = [
    ...[18, 40, 62].map(s => facing(townStreet, s, -15)),
    ...[32, 52, 72].map(s => facing(townStreet, s, 15)),
    ...[18, 40].map(s => facing(loop, loop.nearest(1574, 460).s - s, -15)),
    ...[20, 42, 64, 86].map(s => facing(loop, loop.nearest(1626, 464).s + s, -15)),
  ];
  const church = facing(townStreet, townStreet.length - 6, -20);
  const factory = { x: 1642, z: 392, halfX: 14, halfZ: 9, rotation: 0 };
  /** Offshore: the sea stacks off the south tip and the skerry off the west, each a rock `radius` round and `height` above the sea. */
  const stacks = [
    { x: 1598, z: 826, radius: 7, height: 24 },
    { x: 1648, z: 834, radius: 5, height: 18 },
    { x: 1684, z: 818, radius: 4, height: 12 },
  ];
  const skerry = { x: 1394, z: 652, radius: 14, height: 2.5 };
  /** Spots kept for things to come: a hot spring at the lava's edge and the cliffs where the seabirds nest. */
  const hotSpring = { x: 1712, z: 700, radius: 6 };
  const birdCliffs = [
    { x: 1624, z: 798, bearing: 90 },
    { x: 1540, z: 344, bearing: -110 },
  ];
  /** The quays along both sides of the inlet and round its head, level with the harbour's. */
  const flats = [
    { x0: 1556, x1: inlet.x1, z0: inlet.z + inlet.half, z1: inlet.z + inlet.half + 12 },
    { x0: 1562, x1: inlet.x1, z0: inlet.z - inlet.half - 10, z1: inlet.z - inlet.half },
    // Round the head, as far back as where the road up to the town begins (see quayRoad).
    { x0: inlet.x1, x1: 1660, z0: inlet.z - inlet.half - 14, z1: inlet.z + inlet.half + 16 },
  ];
  /** The quays' edges, as HARBOUR.edges: along both sides of the inlet and across its head, open for the ferry's ramp. */
  const edge = (ax, az, bx, bz) => ({ a: { x: ax, z: az }, b: { x: bx, z: bz }, kind: 'quay' });
  const edges = [
    edge(inlet.x1, inlet.z + inlet.half, 1556, inlet.z + inlet.half),
    edge(1562, inlet.z - inlet.half, inlet.x1, inlet.z - inlet.half),
    edge(inlet.x1, inlet.z - inlet.half, inlet.x1, inlet.z - 5.4),
    edge(inlet.x1, inlet.z + 5.4, inlet.x1, inlet.z + inlet.half),
  ];
  const sites = [...houses, church, factory];
  /** The level sites, as HARBOUR's: the houses, the church and the lookout on the crater's rim. The factory stands on the quay. */
  const pads = [
    ...houses.map(({ x, z }) => ({ x, z, radius: 6, falloff: 3.4 })),
    { ...church, radius: 9, falloff: 4 },
    { ...crater, radius: 8, falloff: 6, end: true },
  ].map(({ x, z, radius, falloff, end }) => ({ x, z, radius, falloff, end }));
  /** The fence: an oval out over the water round the whole island. */
  const fence = { x: 1615, z: 566, rx: 210, rz: 280 };

  return {
    x,
    z,
    radius: 268,
    coast,
    outline,
    inlet,
    cone,
    lava,
    beach,
    headland,
    shore,
    cliffness,
    quay,
    flats,
    edges,
    /** True on one of the quays. */
    onFlat: (px, pz) => flats.some(f => px >= f.x0 && px <= f.x1 && pz >= f.z0 && pz <= f.z1),
    loop,
    quayRoad,
    coneWay,
    crater,
    beachWay,
    townStreet,
    town: { houses, church, factory },
    stacks,
    skerry,
    hotSpring,
    birdCliffs,
    sites,
    pads,
    fence,
  };
})();

/**
 * The island's own ground underfoot, which slows a car: 'cinders' for the loose cinders the cone
 * is made of, its track's included, and the black sand of the beach, 'rock' for the lava field,
 * crawled over as the rocky ground is, or null.
 */
export function islandSurface(x, z) {
  if (x < 1400 || z < 300 || z > 860) return null;
  const { cone, beach, lava } = ISLAND;
  if (lava.reach(x, z) < 1) return 'rock';
  if (Math.hypot(x - cone.x, z - cone.z) < cone.foot - 8) return 'cinders';
  if (Math.hypot(x - beach.x, z - beach.z) > beach.reach + 40) return null;
  const inland = ISLAND.shore(x, z);
  return inland > -2 && inland < 34 && ISLAND.cliffness(x, z) < 0.3 ? 'cinders' : null;
}

/**
 * How far a point is from the east sea (for its sounds): in from the mainland's shore and the
 * harbour's quays, or in from the island's coast, and nothing out on the water or the breakwater.
 */
export function seaDistance(x, z) {
  if (x < 800 || z < -900) return Infinity;
  if (z > 870) return x > 1100 ? Math.max(0, BEACH.inland(x, z)) : Infinity;
  const mainland = HARBOUR.shoreAt(z) - x;
  if (mainland > 0) return mainland;
  return x > 1300 && z > 200 && z < 920 ? Math.max(0, ISLAND.shore(x, z)) : 0;
}

/** True on the island, within its fence, `margin` in from it. */
export function onIsland(x, z, margin = 0) {
  const { fence } = ISLAND;
  const [u, v] = [(x - fence.x) / (fence.rx - margin), (z - fence.z) / (fence.rz - margin)];
  return u * u + v * v < 1;
}

/** The harbour's ferry quay, and the island's. */
export const HARBOUR_QUAY = seaQuay(HARBOUR.ferry.x, HARBOUR.ferry.z, HARBOUR.ferry.rotation);
export const ISLAND_QUAY = seaQuay(ISLAND.quay.x, ISLAND.quay.z, ISLAND.quay.rotation);

/**
 * Every gravel road: the outer road, the roads out to it, the roads into the lakeland, the rock town
 * and the foothills, the road round the foothills' basin, the road into the forest, and the island's roads.
 */
export const GRAVEL = [
  ...VALLEY_GRAVEL,
  LAKELAND.road,
  ROCKTOWN.road,
  FOOTHILLS.road,
  FOOTHILLS.loop,
  FOREST.road,
  ISLAND.loop,
  ISLAND.townStreet,
  ISLAND.quayRoad,
];

/** True near the middle of any gravel road, or of any of `roads`. */
export function onGravel(x, z, distance = GRAVEL_HALF_WIDTH, roads = GRAVEL) {
  return Math.hypot(x, z) > OUTLANDS_RADIUS - 140 && roads.some(path => path.isNear(x, z, distance));
}

// --- The mountains ---------------------------------------------------------------------------

/**
 * The mountains, north of the valley between the fjord and the rock town: a nod to the Giant
 * Mountains on the Czech border in deep winter. A gravel road leaves the outer road due north of
 * the valley, climbs the head of a steep hanging valley in hairpins between walls of ploughed snow
 * to a pass, and comes over onto a broad, wind-swept plateau of deep snow and dwarf pine, the way
 * across it marked by tall poles, to a mountain hut. To the west the plateau falls away into a
 * glacial cirque, a deep bowl under steep walls with a frozen lake in its floor and a frozen
 * waterfall down its head wall. In the middle stands a bare round summit with a track winding up
 * it to a level top, for a weather station. Out to the east old mines lie in a deep, narrow valley
 * that runs round a spur of the plateau, with a ridge across it that the way goes through, from one
 * portal to the other. Snow lies everywhere, and it snows when it rains elsewhere.
 *
 * Laid out in the land's own frame: `a` metres north of its middle and `c` metres east of it. Its
 * fence is an oval, straight for `half` metres either way of the middle and `radius` metres round,
 * with a short neck where the road comes in through the valley's fence. The heights given here
 * (the lake's ice, the mine's floor, the summit's top) are those the ground is laid to (see
 * heightfield.js).
 */
export const MOUNTAINS = (() => {
  const [x, z] = [-135, -1252];
  const [half, radius] = [265, 222];
  const at = (a, c) => [x + c, z - a];
  const spot = (a, c) => ({ x: x + c, z: z - a });
  const local = (px, pz) => ({ a: z - pz, c: px - x });
  const here = ({ x: px, z: pz }) => [z - pz, px - x];
  const world = points => points.map(([a, c]) => at(a, c));
  const way = (corners, round) => createPath(world(footWay(corners, round).points));
  /** How far outside the oval (a, c) is, in metres: negative inside it. */
  const outside = (a, c) => Math.hypot(Math.max(0, Math.abs(c) - half), a) - radius;
  /** The heading (as the car's) of something facing along (da, dc) in the land's frame. */
  const facing = (da, dc) => Math.atan2(-dc, da);
  /** The turn about Y (as a model's, whose front is its +Z) of something facing along (da, dc). */
  const turned = (da, dc) => Math.atan2(dc, -da);
  /** A level site at [a, c] whose front faces along (da, dc): { x, z, a, c, rotation }. */
  const site = ([a, c], [da, dc], more = {}) => ({ ...spot(a, c), a, c, rotation: turned(da, dc), ...more });

  // The road: up from the outer road through a notch in the valley's wall, across the floor of a
  // hanging valley, then in four long legs up its head, each turning back on itself in a tight
  // hairpin, through the pass at the top and on, west, to the hut.
  const join = OUTER_ROAD.nearest(-150, -822).sample;
  /** The hut's site, 40 m by 30 with room for a lorry to turn, its front to the north. */
  const hut = site([-8, -118], [1, 0], { halfX: 20, halfZ: 15 });
  const road = way(
    [
      here(join),
      [-352, -15],
      [-212, -15, 22],
      [-200, -175, 15],
      [-168, -175, 15],
      [-156, -25, 15],
      [-124, -25, 15],
      [-112, -175, 15],
      [-80, -175, 15],
      [-66, 0, 25],
      [-22, 2, 40],
      [hut.a, hut.c],
    ],
    20,
  );
  const roadAt = (a, c) => road.nearest(...at(a, c)).s;
  /** The neck: where the road comes through the valley's wall, a corridor `width` metres either side of it. */
  const neck = { from: road.nearest(-150, -970).s, to: roadAt(-200, -15), width: 26 };
  /** Where the road climbs between its walls of snow: from the first bend in to the top of the pass. */
  const climb = { from: roadAt(-212, -40), to: roadAt(-48, 1) };
  /** The hairpins' bends, by distance along the road: `s` at the middle of each. */
  const bends = [
    [-184, -190],
    [-140, -10],
    [-96, -190],
  ].map(([a, c]) => {
    const s = roadAt(a, c);
    return { s, from: s - 28, to: s + 28 };
  });
  const passAt = roadAt(-46, 1);
  const pass = { ...road.at(passAt), s: passAt };

  /** Which way the road turns at `s`: 1 to the right, -1 to the left. */
  const turning = s => {
    const [p, q] = [road.at(s - 4), road.at(s + 4)];
    return Math.sign(p.dx * q.dz - p.dz * q.dx) || 1;
  };
  /** The side of the road (1 its right, -1 its left) the slope rises on at `s`: the face climbs to the north. */
  const uphill = s => (road.at(s).dx < 0 ? 1 : -1);

  /**
   * The lay-by on the third leg, cut into the slope on its uphill side for a lorry stuck in the
   * drift: `depth` metres deep from the road's edge and 40 m long, levelled a little below the road.
   */
  const layBy = (() => {
    const s = roadAt(-117, -80);
    const side = uphill(s);
    return { s, side, from: s - 20, to: s + 20, depth: 13, ...road.offset(s, side * 10) };
  })();
  /** How far the lay-by reaches out from the road's edge at `s`: tapering in at either end. */
  const bayDepth = s =>
    layBy.depth * smoothstep(s, layBy.from - 6, layBy.from + 4) * (1 - smoothstep(s, layBy.to - 4, layBy.to + 6));
  const stuckLorry = (() => {
    const s = layBy.s + 3;
    const p = road.offset(s, layBy.side * 9.6);
    // Nose in to the drift a little, as it slid, facing on up the road.
    return { x: p.x, z: p.z, heading: Math.atan2(-p.dx, -p.dz) - layBy.side * 0.12, s };
  })();

  /**
   * The walls of ploughed snow either side of the climb, as runs of points along each side `out`
   * metres from the middle of the road, each `height` metres high: taller on the uphill side, where
   * the road is cut into the slope. They are left open on the inside of each hairpin, so a trailer
   * cutting the corner keeps clear, and round the lay-by the uphill wall is set back behind it.
   * `solids` are the same as capsules, `thick` metres either side of the line.
   */
  const snowWalls = (() => {
    const out = 5.6;
    const thick = 0.9;
    const runs = [];
    for (const side of [-1, 1]) {
      let points = [];
      const flush = () => {
        if (points.length > 1) runs.push({ side, points });
        points = [];
      };
      for (let s = climb.from; s <= climb.to + 0.01; s += 3) {
        if (bends.some(b => s > b.from && s < b.to && turning(s) === side)) {
          flush();
          continue;
        }
        const reach = side === layBy.side ? bayDepth(s) : 0;
        const p = road.offset(s, side * (out + reach));
        points.push({ x: p.x, z: p.z, s, height: side === uphill(s) ? 2.6 : 1.7 });
      }
      flush();
    }
    const solids = runs.flatMap(({ points }) =>
      points.slice(1).map((p, i) => ({
        ax: points[i].x,
        az: points[i].z,
        bx: p.x,
        bz: p.z,
        radius: thick,
        height: Math.max(p.height, points[i].height),
      })),
    );
    return { out, thick, runs, solids };
  })();

  // The plateau: the hut at the end of the road, a smaller one out to the east where the way to
  // the mines leaves the plateau, and between them the summit, bare and round, with a level top
  // `radius` metres across for a weather station and a little round chapel.
  const summit = { ...spot(105, 62), a: 105, c: 62, radius: 15, foot: 128, top: 232, squash: 0.75 };
  const hut2 = site([-30, 192], [0, -1], { halfX: 9, halfZ: 7 });
  /** The chair lift: from beside the hut up to a shoulder of the plateau under the north-west ridge. */
  const lift = { bottom: spot(14, -52), top: spot(190, -236) };

  // The cirque: a bowl under steep walls on the north and the west, its floor opening out to the
  // south-east towards the hut, with a frozen lake in it: an oval `along` metres east and west of
  // its middle and `across` north and south, which is level ice at `level`.
  const lake = { ...spot(20, -370), a: 20, c: -370, along: 62, across: 40, level: 128 };
  /** How far outside the lake (a, c) is, in metres straight out from its middle: negative on it. */
  const offLake = (a, c) => {
    const [da, dc] = [a - lake.a, c - lake.c];
    const k = Math.hypot(da / lake.across, dc / lake.along);
    return k > 1e-6 ? Math.hypot(da, dc) * (1 - 1 / k) : -lake.across;
  };
  /** The point `d` metres out from the lake's shore in the direction (da, dc) from its middle, as [a, c]. */
  const fromShore = (da, dc, d = 0) => {
    const length = Math.hypot(da, dc);
    const [ua, uc] = [da / length, dc / length];
    const r = 1 / Math.hypot(ua / lake.across, uc / lake.along) + d;
    return [lake.a + ua * r, lake.c + uc * r];
  };
  const lakeCentre = spot(lake.a, lake.c);
  /** The frozen waterfall: down the head wall above the lake's north-west shore, facing out over it. */
  const icefall = (() => {
    const [da, dc] = [0.78, -0.62];
    const [a, c] = fromShore(da, dc, 36);
    return { ...spot(a, c), a, c, heading: facing(-da, -dc), rotation: turned(-da, -dc) };
  })();
  /** The lookout over the cirque, on its north-east rim, looking across the lake to the waterfall. */
  const lookout = (() => {
    const [a, c] = fromShore(0.9, 0.44, 85);
    const p = spot(a, c);
    return { ...p, a, c, bearing: Math.atan2(lakeCentre.x - p.x, lakeCentre.z - p.z) };
  })();

  // The mines: a deep, narrow valley round the far side of a spur of the plateau, from the plateau's
  // edge by the second hut round to its edge again further north. A ridge runs across it from the
  // spur to the mountains, and the way goes through the ridge, from the portal on the south, past
  // a hall in the middle, to the portal on the north. The mine's yard lies in front of the south
  // portal, level, with a short line of rails out of the portal across it.
  const mineFloor = 128;
  const portals = [
    { a: -56, c: 395, da: 1, dc: 0 },
    { a: 56, c: 395, da: -1, dc: 0 },
  ].map(({ a, c, da, dc }) => ({ ...spot(a, c), a, c, heading: facing(da, dc) }));
  const hall = { ...spot(0, 399), a: 0, c: 399, radius: 22 };
  /** The yard, 40 m across and 60 m long, its long side along the valley (its own Z). */
  const mineYard = site([-88, 393], [1, 0], { halfX: 20, halfZ: 30 });
  const railBed = createPath(
    world([
      [-58, 395],
      [-86, 395],
      [-114, 394],
    ]),
  );

  // The tracks: up from the hut across the plateau to the summit's foot and round it to the top;
  // down to the cirque's floor and round the lake; out to the lookout on the cirque's rim; out past
  // the second hut into the mines' valley, through the ridge and back up to the second hut; and
  // the hard trail down the face of the spur into the mines' yard.
  /**
   * A spiral round the summit from its foot to its top: from the west, turning to the right, a
   * little over a turn and a quarter.
   */
  const spiral = (() => {
    const points = [];
    const [from, to] = [Math.PI, Math.PI - Math.PI * 2.6];
    for (let k = 0; k <= 72; k++) {
      const t = k / 72;
      const angle = lerp(from, to, t);
      const r = lerp(summit.foot - 6, summit.radius + 3, t ** 0.85);
      points.push([summit.a + Math.sin(angle) * r * summit.squash, summit.c + Math.cos(angle) * r]);
    }
    return points;
  })();
  const toSummit = footWay(
    [[hut.a + 20, hut.c + 6], [50, -80, 30], [spiral[0][0] - 22, spiral[0][1] + 2, 20], spiral[0], spiral[2]],
    30,
  ).points.slice(0, -1);
  const summitTrack = createPath(world([...toSummit, ...spiral.slice(3)]));
  /**
   * The way round the lake, `off(angle)` metres out from its shore, a whole turn from `from`, turning
   * the way that carries straight on from the way down to it, so that where it comes round to itself
   * again it joins it as a fork in the track rather than in a hairpin.
   */
  const round = (off, from) => {
    const points = [];
    for (let k = 0; k <= 48; k++) {
      const angle = from - (Math.PI * 2 * k) / 48;
      points.push(fromShore(Math.sin(angle), Math.cos(angle), off(angle)));
    }
    return points;
  };
  const cirqueTrack = way(
    [
      [hut.a, hut.c - 21],
      [-32, -180, 25],
      [-20, -235, 25],
      [-42, -275, 25],
      // Close by the shore along the east side, where the ice is reached, and further off it under the walls.
      ...round(angle => 9 - 4 * Math.cos(angle), -0.9),
    ],
    18,
  );
  /** Where the cirque's track, back round the lake, comes to itself again: how far along it the way round starts. */
  const cirqueLoop = (() => {
    const last = cirqueTrack.samples.at(-1);
    const before = cirqueTrack.samples.filter(p => p.s < cirqueTrack.length - 150);
    return before.reduce((p, q) =>
      Math.hypot(q.x - last.x, q.z - last.z) < Math.hypot(p.x - last.x, p.z - last.z) ? q : p,
    ).s;
  })();
  const lookoutTrack = way(
    [here(summitTrack.nearest(...at(84, -62)).sample), [104, -150], [124, -250], [lookout.a - 3, lookout.c + 4]],
    30,
  );
  const mineTrack = way(
    [
      here(road.nearest(...at(-36, 1)).sample),
      [-30, 40, 25],
      [-24, 110],
      [hut2.a, hut2.c],
      [-58, 238],
      [-95, 282],
      [-116, 340],
      [-114, 372],
      [-90, 393],
      [portals[0].a, portals[0].c],
      [hall.a, hall.c, 60],
      [portals[1].a, portals[1].c],
      [90, 393],
      [114, 362],
      [118, 305],
      [100, 252],
      [60, 222],
      [12, 200],
      [hut2.a + 2, hut2.c + 4],
    ],
    24,
  );
  /** The hard trail: from the second hut across the spur, then steeply down its face into the yard. */
  const trailPath = way(
    [
      [hut2.a, hut2.c + 12],
      [-26, 262, 20],
      [-36, 318, 16],
      [-52, 346, 14],
      [-66, 362, 14],
      [-80, 380],
    ],
    16,
  );
  const trail = (() => {
    const random = createRandom(9417);
    const steep = trailPath.nearest(...at(-36, 318)).s;
    // Rock steps across the steep pitch: a row of frozen rocks each a bump the tyres ride over.
    const steps = [steep + 12, steep + 28, steep + 44, steep + 60];
    const rocks = steps.flatMap(s =>
      [-1.8, -0.6, 0.6, 1.8].map(side => {
        const p = trailPath.offset(s + (random() - 0.5) * 1.2, side + (random() - 0.5) * 0.3);
        return { x: p.x, z: p.z, r: 0.95 + random() * 0.2, h: 0.3 + random() * 0.12 };
      }),
    );
    // Short posts with orange tops, every 25 to 35 m, first one side and then the other.
    const posts = [];
    let side = 1;
    for (let s = 12; s < trailPath.length - 8; s += 25 + random() * 10) {
      const p = trailPath.offset(s, side * 3.4);
      posts.push({ x: p.x, z: p.z, yaw: random() * Math.PI });
      side = -side;
    }
    return { path: trailPath, steep: { from: steep, to: trailPath.length - 6 }, steps, rocks, posts };
  })();

  /**
   * The tall poles that mark the way across the plateau in snow and cloud: along the road from the
   * pass to the hut and along the track up to the summit, every 30 m on the left of the way.
   */
  const poles = (() => {
    const out = [];
    const along = (path, from, to, off) => {
      for (let s = from; s < to; s += 30) {
        const p = path.offset(s, -off);
        out.push({ x: p.x, z: p.z });
      }
    };
    along(road, pass.s + 12, road.length - 24, 5.4);
    along(summitTrack, 24, summitTrack.length - 18, 4.4);
    // And on both edges of the track round the cirque and of the road up the hanging valley to the
    // first bend, every 25 m, where the snow lies smooth and the way is hard to make out in a
    // blizzard; but none on the lake's ice, nor on another way where two meet.
    const ways = [road, summitTrack, cirqueTrack, lookoutTrack, mineTrack, trailPath];
    const edges = (path, from, to, off) => {
      for (let s = from; s < to; s += 25) {
        for (const side of [-1, 1]) {
          const p = path.offset(s, side * off);
          const { a, c } = local(p.x, p.z);
          if (offLake(a, c) < 1.5 || ways.some(way => way.isNear(p.x, p.z, off - 0.5))) continue;
          out.push({ x: p.x, z: p.z });
        }
      }
    };
    edges(cirqueTrack, 20, cirqueTrack.length - 4, 4.4);
    edges(road, neck.to, climb.from - 6, 5.4);
    return out;
  })();

  /**
   * The level sites, each a circle `radius` across that eases into the ground round it over
   * `falloff`, level with the ground at its middle or at `level`.
   */
  const pads = [
    { ...hut, radius: 25, falloff: 10 },
    { ...hut2, radius: 12, falloff: 8 },
    { ...lift.bottom, radius: 11, falloff: 6 },
    { ...lift.top, radius: 11, falloff: 6 },
    { ...lookout, radius: 6, falloff: 8 },
    { ...portals[1], ...spot(portals[1].a + 12, portals[1].c), radius: 12, falloff: 4, level: mineFloor },
  ].map(({ x: px, z: pz, radius: r, falloff, level }) => ({ x: px, z: pz, radius: r, falloff, level }));
  /** Where none of the land's own trees or rocks stands. */
  const clearings = [
    ...pads.map(p => ({ x: p.x, z: p.z, r: p.radius + p.falloff + 6 })),
    { ...lakeCentre, r: lake.along + 14 },
    { ...spot(summit.a, summit.c), r: summit.foot },
    { ...spot(mineYard.a, mineYard.c), r: 46 },
    { ...hall, r: hall.radius + 50 },
    { ...stuckLorry, r: 24 },
  ];

  return {
    x,
    z,
    half,
    radius,
    at,
    spot,
    local,
    outside,
    facing,
    turned,
    road,
    neck,
    climb,
    bends,
    pass,
    layBy: { ...layBy, reach: bayDepth },
    stuckLorry,
    snowWalls,
    hut,
    hut2,
    summit,
    lift,
    lake,
    offLake,
    icefall,
    lookout,
    mine: { portals, floor: mineFloor, hall },
    mineYard,
    railBed,
    tracks: { summit: summitTrack, cirque: cirqueTrack, lookout: lookoutTrack, mine: mineTrack, trail: trailPath },
    cirqueLoop,
    trail,
    poles,
    pads,
    clearings,
  };
})();

/** True inside the mountains' own fence, `margin` in from it, or in the neck where its road comes in. */
export function inMountains(x, z, margin = 0) {
  const M = MOUNTAINS;
  const { a, c } = M.local(x, z);
  if (M.outside(a, c) < -margin) return true;
  if (z > -950 || z < -1060 || Math.abs(x + 150) > 60) return false;
  // The neck runs on a little inside the capsule, so that its mouth is as far inside as the rest.
  const { s, distance } = M.road.nearest(x, z);
  const into = s < M.neck.to || (s < M.neck.to + 30 && M.outside(a, c) < 0);
  return s > M.neck.from && into && distance < M.neck.width - margin;
}

// The mountains' road is gravel, as the others into the lands are.
GRAVEL.push(MOUNTAINS.road);

// --- The gorge -------------------------------------------------------------------------------
// A land of its own beyond the fence in the far south, over a low pass from the outer road: a
// reservoir winding between steep wooded slopes and faces of grey rock, held at its east end by a
// curved concrete dam. The water fills a deep river valley and the mouth of a side valley that
// joins it from the north, and on the crag between the two arms where they meet stands a castle,
// a tall round tower over its walls, reached by a steep cobbled way along the ridge behind it.
// Below the dam the river runs on down a narrow gorge, past the power station at the dam's foot,
// and out through the mountains in the south-east. A gravel road comes over the pass, down along
// the valley's side and across the dam's crest to a yard at its far end; a track goes down to the
// power station, another along the far shore to a little chain ferry over the west arm, which
// carries a car across to the foot of the castle's ridge, and a hard trail goes down through the
// woods to the river below the dam, along a gravel bar and through a ford. (After the Vltava's
// gorge at Orlík and Zvíkov: the dam at Orlík, the castle on its rock where the Otava meets the
// Vltava, and the small cable ferries that cross the reservoir.)
//
// The land is square to the world, so places in it are given in the world's own frame: x east
// and z south. Its fence is a capsule, long from west to east.

export const GORGE = (() => {
  const [x, z] = [-60, 1340];
  /** Half the length of the straight between its two round ends, and the radius of those. */
  const [half, radius] = [170, 260];
  /** How far outside its fence a point is, in metres: negative inside it. */
  const outside = (px, pz) => Math.hypot(Math.max(0, Math.abs(px - x) - half), pz - z) - radius;
  /** The point `t` of the way round its fence (from 0 to 1, from the north-east, eastward round by the south), `out` metres outside it. */
  const fenceAt = (t, out = 0) => {
    const r = radius + out;
    const legs = [
      { length: Math.PI * r, centre: [x + half, z], start: -Math.PI / 2 },
      { length: 2 * half, from: [x + half, z + r], to: [x - half, z + r] },
      { length: Math.PI * r, centre: [x - half, z], start: Math.PI / 2 },
      { length: 2 * half, from: [x - half, z - r], to: [x + half, z - r] },
    ];
    let d = (((t % 1) + 1) % 1) * legs.reduce((sum, leg) => sum + leg.length, 0);
    for (const leg of legs) {
      if (d > leg.length && leg !== legs.at(-1)) {
        d -= leg.length;
        continue;
      }
      const k = Math.min(1, d / leg.length);
      if (leg.centre) {
        const angle = leg.start + k * Math.PI;
        return { x: leg.centre[0] + Math.cos(angle) * r, z: leg.centre[1] + Math.sin(angle) * r };
      }
      return { x: lerp(leg.from[0], leg.to[0], k), z: lerp(leg.from[1], leg.to[1], k) };
    }
    return { x, z };
  };
  /** How long its fence is round, `out` metres outside it. */
  const fenceLength = (out = 0) => 4 * half + 2 * Math.PI * (radius + out);
  const way = (corners, round) => createPath(footWay(corners, round).points);
  /** The point on `path` nearest (px, pz), as [x, z], to start or end a way on it. */
  const on = (path, px, pz) => {
    const { sample } = path.nearest(px, pz);
    return [sample.x, sample.z];
  };
  /** A site at (px, pz) whose front (its own +Z) faces (tx, tz): { x, z, rotation }, turned about Y as a model is. */
  const site = ([px, pz], [tx, tz], more = {}) => ({ x: px, z: pz, rotation: Math.atan2(tx - px, tz - pz), ...more });

  /** The reservoir's water, the dam's crest road a little above it, and the lie of the land above the valley. */
  const level = 60;
  const crest = 62.5;
  const rim = 92;

  /**
   * The dam: a wall curved round the arc of a circle about (cx, cz), convex to the water upstream
   * (west), its crest from `from` to `to` radians round from due west, `half` metres either side
   * of the arc's line, its upstream face straight down into the water and its downstream face
   * battered down to the river `foot` metres up, `batter` metres out for every metre down.
   */
  const dam = { cx: 348, cz: 1345, r: 156, from: -0.37, to: 0.37, half: 5, crest, foot: 36.5, batter: 0.72 };
  /** A point on the dam's line `turn` radians round from its middle, `out` metres downstream of it. */
  dam.at = (turn, out = 0) => ({
    x: dam.cx - (dam.r - out) * Math.cos(turn),
    z: dam.cz + (dam.r - out) * Math.sin(turn),
  });
  /** Where a point lies by the dam: `out` metres downstream of its line, `turn` radians round. */
  dam.local = (px, pz) => ({
    out: dam.r - Math.hypot(px - dam.cx, pz - dam.cz),
    turn: Math.atan2(pz - dam.cz, dam.cx - px),
  });
  /** How far the downstream face reaches out from the line, down to the river. */
  dam.toe = dam.half + (crest - dam.foot) * dam.batter;

  /**
   * The reservoir's arms, as lines down their middles with how far the water reaches either side
   * at each point: the main valley from the dam west past the confluence and up the west arm, and
   * the side valley's arm from the confluence north, each narrowing to nothing at its head.
   */
  const armLines = [
    [
      [dam.at(0, -dam.half - 1).x, dam.cz, 50],
      [150, 1349, 52],
      [100, 1339, 50],
      [50, 1354, 50],
      [0, 1384, 50],
      [-55, 1396, 48],
      [-110, 1388, 46],
      [-170, 1406, 42],
      [-230, 1421, 38],
      [-290, 1425, 34],
      [-345, 1414, 24],
      [-385, 1402, 10],
      [-405, 1398, 0],
    ],
    [
      [-110, 1388, 40],
      [-118, 1330, 34],
      [-113, 1272, 30],
      [-97, 1218, 20],
      [-84, 1184, 7],
      [-80, 1172, 0],
    ],
  ];
  /** Points down each arm 4 m apart, each with how far the water reaches round it, the shore wandering a little. */
  const shoreDiscs = armLines.flatMap((points, arm) => {
    const path = createPath(
      points.map(([px, pz]) => [px, pz]),
      { spacing: 4 },
    );
    const at = points.map(([px, pz]) => path.nearest(px, pz).s);
    const reach = s => {
      const k = at.findIndex(ks => ks >= s);
      if (k <= 0) return points[Math.max(0, k)][2];
      return lerp(points[k - 1][2], points[k][2], (s - at[k - 1]) / (at[k] - at[k - 1]));
    };
    return path.samples.map(p => {
      const base = reach(p.s);
      const wander = (2.6 * Math.sin(p.s / 29 + arm * 2.1) + 1.4 * Math.sin(p.s / 11 + arm)) * Math.min(1, base / 20);
      return { x: p.x, z: p.z, r: Math.max(0, base + wander) };
    });
  });
  const shoreBox = shoreDiscs.reduce(
    (b, d) => ({
      x0: Math.min(b.x0, d.x - d.r),
      x1: Math.max(b.x1, d.x + d.r),
      z0: Math.min(b.z0, d.z - d.r),
      z1: Math.max(b.z1, d.z + d.r),
    }),
    { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity },
  );
  /**
   * How far outside the reservoir's water a point is, in metres: negative in it. More than 150 m
   * from it the answer is only a lower bound. The water stops at the dam's upstream face.
   */
  const waterOut = (px, pz) => {
    const off = Math.max(shoreBox.x0 - px, px - shoreBox.x1, shoreBox.z0 - pz, pz - shoreBox.z1);
    if (off > 150) return off;
    let best = Infinity;
    for (const d of shoreDiscs) {
      const gap = Math.hypot(px - d.x, pz - d.z) - d.r;
      if (gap < best) best = gap;
    }
    // Downstream of the dam's upstream face there is none.
    return Math.max(best, dam.half + dam.local(px, pz).out);
  };

  // The road in: south from the outer road across the valley's floor, over the pass in the
  // mountains round the valley, down along the north side of the main valley high above the water
  // and across the dam's crest to the yard at its far end.
  const join = OUTER_ROAD.nearest(15, 850).sample;
  /** The yard at the dam's south end, where the road ends and the ways down to the river and along the shore begin. */
  const yard = { x: 222, z: 1424, radius: 14 };
  const crestPoints = Array.from({ length: 11 }, (_, k) => {
    const p = dam.at(lerp(dam.from, dam.to, k / 10));
    return [p.x, p.z, 8];
  });
  const road = way(
    [
      [join.x, join.z],
      [14, 905],
      [10, 975, 60],
      [4, 1040, 60],
      [2, 1088, 50],
      [20, 1140, 50],
      [62, 1188, 60],
      [114, 1226, 60],
      [162, 1255, 40],
      [190, 1268, 20],
      ...crestPoints,
      [210, 1414, 12],
      [yard.x, yard.z],
    ],
    40,
  );
  const roadAt = (px, pz) => road.nearest(px, pz).s;
  /** Where the road runs along the dam's crest, by distance along it. */
  dam.road = { from: roadAt(crestPoints[0][0], crestPoints[0][1]), to: roadAt(crestPoints[10][0], crestPoints[10][1]) };
  /** The pass, the road's highest point, where it comes through the mountains round the valley. */
  const pass = { ...road.at(roadAt(2, 1080)), s: roadAt(2, 1080), height: 87 };
  /** The neck: where the road comes through the valley's mountains, a corridor `width` metres either side of it. */
  const neck = { from: roadAt(10, 975), to: roadAt(14, 1125), width: 26 };

  /**
   * The castle on its crag between the arms where they meet: its courtyard, level, a little over
   * 15 m round inside its walls, and how high it lies; the gate in its walls towards the ridge
   * the way comes along, and the tall round tower on the far side, over the water.
   */
  const castle = { x: -190, z: 1332, radius: 15, walls: 18.5, height: 84 };
  castle.gate = { ...site([castle.x - 13, castle.z - 12], [castle.x, castle.z]) };
  castle.tower = { x: castle.x + 12.5, z: castle.z + 11, radius: 5.2, height: 30 };
  /** The saddle on the ridge behind the castle, where the way dips before it climbs to the gate. */
  const saddle = { x: -226, z: 1290, height: 79 };

  // The castle's way: off the road below the pass, west round the head of the north arm, along
  // the plateau and down the ridge to the saddle, then up the steep cobbled stretch to the gate and
  // into the courtyard.
  const castleWay = way(
    [
      on(road, 6, 1112),
      [-30, 1134],
      [-90, 1140, 50],
      [-150, 1164, 50],
      [-198, 1206, 40],
      [-232, 1250, 30],
      [saddle.x, saddle.z, 20],
      [castle.gate.x, castle.gate.z, 12],
      [castle.x, castle.z],
    ],
    30,
  );
  /** Where the cobbles start, by distance along the castle's way: from the saddle to the gate. */
  const cobbles = { from: castleWay.nearest(saddle.x, saddle.z).s - 6, to: castleWay.length };

  /**
   * The chain ferry across the west arm, from the foot of the castle's ridge to the far shore: its
   * two landings, each a slipway down into the water facing across, and the way it is hauled along
   * its cable between them.
   */
  const ferry = (() => {
    const [nx, nz] = [-258, 1386];
    const [sx, sz] = [-258, 1458];
    const north = { x: nx, z: nz, rotation: Math.atan2(sx - nx, sz - nz) };
    const south = { x: sx, z: sz, rotation: Math.atan2(nx - sx, nz - sz) };
    // A slipway out from each landing, as the ramps of the fjord's quays but for the pontoon's one lane,
    // and the way it is hauled along its cable between them, from the north landing's berth.
    const quays = [north, south].map(l => ferryQuay(l.x, l.z, l.rotation, level, GORGE_HULL));
    const route = createPath(
      [0, 0.5, 1].map(t => [lerp(quays[0].dock.x, quays[1].dock.x, t), lerp(quays[0].dock.z, quays[1].dock.z, t)]),
      { spacing: 1 },
    );
    return { north, south, width: 7, quays, route };
  })();
  /** The ferryman's hut beside each landing, the way down to the north landing, and the yard at the top of it. */
  const ferryWay = way(
    [
      on(castleWay, -228, 1248),
      [-262, 1262, 30],
      [-290, 1300, 30],
      [-292, 1338, 25],
      [-272, 1366, 18],
      [ferry.north.x, ferry.north.z - 10],
      [ferry.north.x, ferry.north.z],
    ],
    25,
  );

  // Along the far shore: from the ferry's south landing east above the water, round the bend
  // below the castle and along the main valley to the yard at the dam's south end.
  const shoreWay = way(
    [
      [ferry.south.x, ferry.south.z],
      [ferry.south.x, ferry.south.z + 10],
      [-232, 1478, 20],
      [-176, 1470, 50],
      [-120, 1458, 60],
      [-62, 1462, 60],
      [-6, 1452, 60],
      [46, 1428, 50],
      [100, 1410, 50],
      [150, 1418, 40],
      [188, 1426, 30],
      [yard.x, yard.z],
    ],
    40,
  );
  /** The landing stage on the far shore, with boats moored at it and a few tents on the meadow behind. */
  const marina = { x: -66, z: 1478, radius: 13 };
  const jetty = { x: -66, z: 1452, heading: 0, length: 18 };

  // Down to the power station at the dam's foot: off the road at the dam's north end, east along
  // the valley's side below the plateau, round a hairpin and back down to the river bank.
  const station = { x: 240, z: 1322, radius: 12, height: 38.6 };
  const stationWay = way(
    [
      on(road, 200, 1276),
      [228, 1272, 20],
      [266, 1278, 30],
      [298, 1300, 12],
      [302, 1320, 10],
      [272, 1317, 14],
      [station.x, station.z],
    ],
    25,
  );

  /** The river below the dam: from the foot of its spillway down the gorge and out through the mountains in the south-east. */
  const river = [
    [dam.at(0, dam.toe + 1).x, dam.cz],
    [242, 1350],
    [265, 1366],
    [290, 1386],
    [314, 1410],
    [333, 1444],
    [346, 1488],
    [356, 1536],
    [364, 1586],
    [370, 1626],
  ];
  const riverPath = createPath(river, { spacing: 1.5 });

  // The hard trail: out of the yard at the dam's south end, down through the woods in loops over
  // rock steps and roots to the river, upstream along the gravel bar on its near side, across it at
  // the ford and up the far bank to the power station.
  const bar = s => {
    const p = riverPath.offset(s, 9);
    return [p.x, p.z];
  };
  const fordAt = 40;
  /** Where the trail comes down to the gravel bar, by distance down the river. */
  const barFrom = 148;
  const trail = way(
    [
      [yard.x + 4, yard.z + 10],
      [226, 1450, 14],
      [250, 1474, 14],
      [282, 1478, 12],
      [306, 1466, 10],
      [...bar(barFrom), 10],
      bar(110),
      bar(80),
      [...bar(fordAt + 14), 8],
      (p => [p.x, p.z])(riverPath.offset(fordAt, -10)),
      [250, 1340, 8],
      [station.x, station.z + 4],
    ],
    14,
  );

  /** The lookout high on the valley's north side over the bend, and its short track off the road. */
  const lookout = { x: 70, z: 1264, radius: 9 };
  const lookoutWay = way([on(road, 98, 1214), [86, 1240, 12], [lookout.x, lookout.z]], 12);

  /** The gatehouse at the dam's north end, and the lamps along the crest. */
  const gatehouse = site([214, 1292], [road.at(dam.road.from).x, road.at(dam.road.from).z]);

  /**
   * Where the animals keep, each within sight of a way: the beavers' lodge and their gnawed dam on
   * the side stream at the head of the north arm, the heron in the shallows of the west arm's head,
   * the kingfisher's branch over the water below the castle's ridge, the swans out on the main
   * valley, the cormorants' rock in the water by the bend, the mouflon on the crags above the far
   * shore, and the middle of the eagle's circles over the confluence.
   */
  const wild = {
    beavers: { x: -77, z: 1178, rotation: 0.5 },
    heron: { x: -372, z: 1404 },
    kingfisher: { x: -262, z: 1374, rotation: 0.3 },
    swans: { x: 20, z: 1372, radius: 26 },
    cormorants: { x: 92, z: 1366, radius: 3.5 },
    mouflon: { x: 70, z: 1500, radius: 30 },
    eagle: { x: -110, z: 1360, radius: 90, height: 150 },
  };
  /** The boats on the water: three anchored, and a sailing dinghy going round slowly. */
  const boats = [
    { x: -40, z: 1428, rotation: 0.4, kind: 'rowing' },
    { x: -62, z: 1437, rotation: 0.05, kind: 'motor' },
    { x: 130, z: 1330, rotation: 1.2, kind: 'rowing' },
  ];
  const sail = { x: -10, z: 1380, radius: 28 };

  /** The middle of each site that is levelled. */
  const pads = [
    { ...yard, falloff: 10, level: crest },
    { x: castle.x, z: castle.z, radius: castle.walls + 1, falloff: 6, level: castle.height },
    { ...station, falloff: 8, level: station.height },
    { ...lookout, falloff: 8, level: 'ground' },
    { ...marina, falloff: 8, level: 'ground' },
    { x: gatehouse.x, z: gatehouse.z, radius: 7, falloff: 6, level: crest },
    // The ferryman's hut at each landing (see gorgesites.js): the north one's on a terrace cut into the steep bank
    // there, which is eased back a long way for the ground to be level up to the walls, the south one's on the ground
    // as it lies.
    { x: ferry.north.x - 9.5, z: ferry.north.z - 7, radius: 2.9, falloff: 10, level: level + 2.6 },
    { x: ferry.south.x + 9.5, z: ferry.south.z + 7, radius: 2.9, falloff: 3, level: 'ground' },
  ].map(({ x: px, z: pz, radius: r, falloff, level: l }) => ({ x: px, z: pz, radius: r, falloff, level: l }));
  /** Ground kept free of trees and rocks. */
  const clearings = [
    { x: yard.x, z: yard.z, r: 26 },
    { x: castle.x, z: castle.z, r: 30 },
    { x: station.x, z: station.z, r: 22 },
    { x: lookout.x, z: lookout.z, r: 18 },
    { x: marina.x, z: marina.z, r: 24 },
    { x: gatehouse.x, z: gatehouse.z, r: 12 },
    { x: ferry.north.x, z: ferry.north.z, r: 16 },
    { x: ferry.south.x, z: ferry.south.z, r: 16 },
    { x: pass.x, z: pass.z, r: 20 },
  ];

  return {
    x,
    z,
    half,
    radius,
    outside,
    fenceAt,
    fenceLength,
    level,
    crest,
    rim,
    dam,
    waterOut,
    shoreDiscs,
    road,
    pass,
    neck,
    yard,
    castle,
    saddle,
    cobbles,
    ferry,
    marina,
    jetty,
    station,
    river,
    riverPath,
    fordAt,
    barFrom,
    lookout,
    gatehouse,
    wild,
    boats,
    sail,
    tracks: { castle: castleWay, ferry: ferryWay, shore: shoreWay, station: stationWay, trail, lookout: lookoutWay },
    pads,
    clearings,
    site,
  };
})();

/** True inside the gorge's own fence, `margin` in from it, or in the neck where its road comes in. */
export function inGorge(x, z, margin = 0) {
  const G = GORGE;
  if (z < 940 || z > G.z + G.radius || Math.abs(x - G.x) > G.half + G.radius) return false;
  if (G.outside(x, z) < -margin) return true;
  if (z > 1110 || Math.abs(x) > 60) return false;
  // The neck runs on a little inside the capsule, so that its mouth is as far inside as the rest.
  const { s, distance } = G.road.nearest(x, z);
  const into = s < G.neck.to || (s < G.neck.to + 30 && G.outside(x, z) < 0);
  return s > G.neck.from && into && distance < G.neck.width - margin;
}

// The gorge's road is gravel, as the others into the lands are.
GRAVEL.push(GORGE.road);

// --- The new town ----------------------------------------------------------------------------
// A land of its own beyond the fence in the east-south-east, between the harbour's mountains and
// the lakeland's, up a short valley from the outer road: a brand-new town going up on a level
// shelf in the hills, after the new districts at the edges of Prague and Brno. Its road comes in
// past a supermarket and a hospital to a roundabout, and from there a loop of streets runs round
// four blocks, with an avenue and a lane across them: the finished streets in asphalt, the newest
// still gravel between their kerbs. People already live in the houses on the north side and in two
// blocks of flats, with a police station among them; the south side is still being built, plot by
// plot, at every stage from a bare slab to a house with its windows still taped, under three small
// cranes.
//
// The land is square to the world, so places in it are given in the world's own frame: x east and
// z south. Its fence is a square with rounded corners. Each plot is given by the middle of its front,
// along the edge of the pavement, its `rotation` turning its own +Z (its front) towards the street,
// its `width` along the street and its `depth` back from it.

export const NEWTOWN = (() => {
  const [x, z] = [1098, 560];
  /** Half the width of its square, and the radius of its rounded corners. */
  const [half, corner] = [142, 56];
  /** How far outside its fence a point is, in metres: negative inside it. */
  const outside = (px, pz) => {
    const qx = Math.abs(px - x) - (half - corner);
    const qz = Math.abs(pz - z) - (half - corner);
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - corner;
  };
  /** Its fence, `out` metres outside it, as points about 3 m apart round from the north-west, clockwise. */
  const outline = (out = 0) => {
    const r = corner + out;
    const centres = [
      [x + half - corner, z - half + corner, -Math.PI / 2],
      [x + half - corner, z + half - corner, 0],
      [x - half + corner, z + half - corner, Math.PI / 2],
      [x - half + corner, z - half + corner, Math.PI],
    ];
    const points = [];
    centres.forEach(([cx, cz, start], i) => {
      const [px, pz] = [cx + Math.cos(start) * r, cz + Math.sin(start) * r];
      const [qx, qz] = centres[(i + 3) % 4];
      const from = [qx + Math.cos(start) * r, qz + Math.sin(start) * r];
      const straight = Math.hypot(px - from[0], pz - from[1]);
      const steps = Math.max(1, Math.round(straight / 3));
      for (let k = 0; k < steps; k++) points.push([lerp(from[0], px, k / steps), lerp(from[1], pz, k / steps)]);
      const arc = Math.max(4, Math.round((r * Math.PI) / 2 / 3));
      for (let k = 0; k < arc; k++) {
        const a = start + (k / arc) * (Math.PI / 2);
        points.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
      }
    });
    return points;
  };
  const way = (corners, round) => createPath(footWay(corners, round).points);
  /** The shelf the town is built on: level, at this height. */
  const level = 64;

  /** The roundabout where the road comes in: the middle of its ring's lane, and its island of grass. */
  const circus = { x: 1022, z: 545, radius: 13, island: 7.4 };
  const ring = createPath(
    Array.from({ length: 40 }, (_, k) => {
      const a = (k / 40) * Math.PI * 2;
      return [circus.x + Math.cos(a) * circus.radius, circus.z + Math.sin(a) * circus.radius];
    }),
    { closed: true },
  );
  /** Where the ring meets each street: west (the road in), north, east (the avenue) and south. */
  const arm = (dx, dz) => [circus.x + dx * circus.radius, circus.z + dz * circus.radius];

  // The road in: south-east from the outer road across the valley's floor, up between the hills
  // through the neck in the valley's mountains, and straight in past the supermarket and the
  // hospital to the roundabout.
  const join = OUTER_ROAD.nearest(...polar(24, 830)).sample;
  const road = way([[join.x, join.z], [826, 392], [884, 452, 70], [928, 512, 50], [958, 545, 26], arm(-1, 0)], 40);
  const roadAt = (px, pz) => road.nearest(px, pz).s;
  /** Where the road crosses the valley's fence and where it comes into the town over its fence. */
  const crossing = road.samples.find(p => Math.hypot(p.x, p.z) > VALLEY_RADIUS).s;
  const into = road.samples.find(p => outside(p.x, p.z) < 0).s;
  /** The neck: where the road comes up through the valley's mountains, a corridor `width` metres either side of it. */
  const neck = { from: crossing - 10, to: into + 4, width: 24 };
  /** The pass, where the road tops out onto the shelf at the town's fence. */
  const pass = { ...road.at(into), s: into, height: level };

  // The streets. A loop round the four blocks, in asphalt from the roundabout north, along the
  // north side and down the east side, and still gravel round the south side back to the
  // roundabout; the avenue from the roundabout east across the middle to the east side; and the
  // lane north and south across it, in asphalt to the north of the avenue and gravel to the south.
  const [west, east, north, south, avenueZ, laneX] = [circus.x, 1200, 470, 640, circus.z, 1110];
  const loop = way([arm(0, -1), [west, north], [east, north], [east, 628]], 6);
  const loopSouth = way([arm(0, 1), [west, south], [east, south], [east, 628]], 6);
  const avenue = way([arm(1, 0), [east, avenueZ]], 6);
  const laneNorth = way(
    [
      [laneX, north],
      [laneX, avenueZ],
    ],
    6,
  );
  const laneSouth = way(
    [
      [laneX, avenueZ],
      [laneX, south],
    ],
    6,
  );
  /** The streets in asphalt, and those still gravel. */
  const paved = [ring, loop, avenue, laneNorth];
  const gravel = [loopSouth, laneSouth];

  /** How far the front of a plot stands from the middle of its street: the lane, its kerb and the pavement. */
  const PAVEMENT = 6.8;
  const facing = (fx, fz) => Math.atan2(fx, fz);
  /**
   * Plots in a row along a street, their fronts on the line from (x0, z0) on along (dx, dz),
   * facing (fx, fz), each `depth` deep: each of `specs` is { kind, width, ... }.
   */
  const row = ([x0, z0], [dx, dz], [fx, fz], depth, specs) => {
    let along = 0;
    return specs.map(spec => {
      const middle = along + spec.width / 2;
      along += spec.width;
      return { ...spec, x: x0 + dx * middle, z: z0 + dz * middle, rotation: facing(fx, fz), depth };
    });
  };
  const P = PAVEMENT;
  const plots = [
    // North of the avenue, west of the lane: family houses back to back, the south row starting
    // clear of the roundabout.
    ...row([west + P, north + P], [1, 0], [0, -1], 30.7, [
      { kind: 'house', width: 18.6, style: 0 },
      { kind: 'house', width: 18.6, style: 1 },
      { kind: 'house', width: 18.6, style: 2 },
      { kind: 'house', width: 18.6, style: 3 },
    ]),
    ...row([1042, avenueZ - P], [1, 0], [0, 1], 30.7, [
      { kind: 'house', width: 20.4, style: 4 },
      { kind: 'house', width: 20.4, style: 5 },
      { kind: 'house', width: 20.4, style: 1 },
    ]),
    // East of the lane: two blocks of flats in their garden, and their car park on the avenue.
    ...row([laneX + P, north + P], [1, 0], [0, -1], 30.7, [{ kind: 'flats', width: east - P - laneX - P }]),
    ...row([laneX + P, avenueZ - P], [1, 0], [0, 1], 30.7, [{ kind: 'carpark', width: east - P - laneX - P }]),
    // South of the avenue, west of the lane, the plots going up: nearly done, a shell under its
    // roof's timbers, walls rising, and behind them on the gravel a slab, the builders' yard with a
    // crane, more walls and a plot being dug.
    ...row([1042, avenueZ + P], [1, 0], [0, -1], 40.7, [
      { kind: 'render', width: 20.4, style: 2 },
      { kind: 'shell', width: 20.4, style: 0 },
      { kind: 'walls', width: 20.4, style: 3 },
    ]),
    ...row([west + P, south - P], [1, 0], [0, 1], 40.7, [
      { kind: 'slab', width: 18.6 },
      { kind: 'yard', width: 18.6, crane: true },
      { kind: 'walls', width: 18.6, style: 1 },
      { kind: 'dig', width: 18.6 },
    ]),
    // East of the lane: a terrace of houses on the avenue, and behind it a block of flats going up.
    ...row([laneX + P, avenueZ + P], [1, 0], [0, -1], 30, [{ kind: 'terrace', width: east - P - laneX - P }]),
    ...row([laneX + P, south - P], [1, 0], [0, 1], 51.4, [
      { kind: 'rising', width: 50, crane: true },
      { kind: 'yard', width: east - P - laneX - P - 50 },
    ]),
    // Outside the loop, their backs up to the fence: along the north side a house, the police
    // station and more houses.
    ...row([1015, north - P], [1, 0], [0, 1], north - P - (z - half + 0.8), [
      { kind: 'house', width: 25, style: 3 },
      { kind: 'police', width: 60 },
      { kind: 'house', width: 21, style: 0 },
      { kind: 'house', width: 21, style: 4 },
      { kind: 'house', width: 21, style: 2 },
      { kind: 'house', width: 21, style: 5 },
    ]),
    // Down the east side, houses facing west.
    ...row([east + P, 474], [0, 1], [-1, 0], x + half - 0.8 - east - P, [
      { kind: 'house', width: 24.5, style: 1 },
      { kind: 'house', width: 24.5, style: 3 },
      { kind: 'house', width: 24.5, style: 0 },
      { kind: 'house', width: 24.5, style: 5 },
      { kind: 'house', width: 24.5, style: 2 },
      { kind: 'house', width: 24.5, style: 4 },
      { kind: 'house', width: 25, style: 1 },
    ]),
    // Along the gravel of the south side, the newest plots: one pegged out, a slab, walls, a block
    // of flats begun under the third crane, a builders' yard and another plot being dug.
    ...row([1015, south + P], [1, 0], [0, -1], z + half - 0.8 - south - P, [
      { kind: 'pegged', width: 25 },
      { kind: 'slab', width: 22 },
      { kind: 'walls', width: 22, style: 4 },
      { kind: 'rising', width: 50, crane: true, storeys: 1 },
      { kind: 'yard', width: 25 },
      { kind: 'dig', width: 25 },
    ]),
    // West of the loop: the supermarket and its car park north of the road in, the hospital and
    // its forecourt south of it.
    ...row([west - P, 474], [0, 1], [1, 0], west - P - (x - half + 0.8), [{ kind: 'shop', width: 40 }]),
    ...row([west - P, avenueZ + P], [0, 1], [1, 0], west - P - (x - half + 0.8), [
      { kind: 'hospital', width: south - avenueZ - P + 6 },
    ]),
  ];
  plots.forEach((plot, i) => (plot.id = i));
  /** A plot's own frame: `at(lx, lz)` turns a point in it (+Z its front, x along it) into the world. */
  const plotFrame = plot => localFrame(plot.x, plot.z, plot.rotation);
  /** Where a plot's crane stands, if it has one: in its back half, towards one side. */
  const cranes = plots
    .filter(plot => plot.crane)
    .map((plot, k) => {
      const at = plotFrame(plot);
      const spot = at(plot.width * (k === 1 ? -0.3 : 0.28), -plot.depth * 0.62);
      return { ...spot, plot: plot.id, height: [22, 26, 24][k], jib: [24, 28, 26][k], seed: 4101 + k };
    });

  // The police station: a two-storey block along the back of its plot, with the police cars
  // parked nose to its front, and a yard open to the street, with a bay in it where one more parks
  // up. The hospital: a long block of three storeys down the back of its plot, with the visitors'
  // cars along its north end, and a forecourt open to the street, the emergency entrance under a
  // canopy halfway along with the bay in front of it where an ambulance parks up, the others
  // parked nose to the wall beside it. All in the world's frame: boxes are { x0, x1, z0, z1 }.
  const policePlot = plots.find(plot => plot.kind === 'police');
  const [px0, px1] = [policePlot.x - policePlot.width / 2, policePlot.x + policePlot.width / 2];
  const [pz0, pz1] = [policePlot.z - policePlot.depth, policePlot.z];
  const police = {
    plot: policePlot,
    building: { x0: px0 + 6, x1: px1 - 6, z0: pz0, z1: pz0 + 15.2 },
    // Its back, with walled bin stores either side of the building, across the whole plot.
    back: { x0: px0, x1: px1, z0: pz0, z1: pz0 + 15.2 },
    parked: { x0: px0 + 9, x1: px0 + 16.5, z0: pz0 + 15.2, z1: pz0 + 20 },
    yard: { x0: px0, x1: px1, z0: pz0 + 15.2, z1: pz1 },
  };
  const policeBay = { x: px0 + 36, z: pz0 + 31, heading: headingOf(1, 0) };
  const hospitalPlot = plots.find(plot => plot.kind === 'hospital');
  const [hx0, hx1] = [hospitalPlot.x - hospitalPlot.depth, hospitalPlot.x];
  const [hz0, hz1] = [hospitalPlot.z - hospitalPlot.width / 2, hospitalPlot.z + hospitalPlot.width / 2];
  const hospital = {
    plot: hospitalPlot,
    building: { x0: hx0, x1: hx0 + 33, z0: hz0 + 14, z1: hz1 },
    // The visitors' car park between the road in and its north end, its main door in the middle.
    carpark: { x0: hx0 + 5, x1: hx0 + 33, z0: hz0, z1: hz0 + 14 },
    visitors: { x0: hx0 + 5, x1: hx0 + 33, z0: hz0 + 8.6, z1: hz0 + 14 },
    entrance: { x: hx0 + 23, z: hz0 + 14 },
    canopy: { x0: hx0 + 33, x1: hx0 + 46, z0: hz1 - 35, z1: hz1 - 19, height: 4.6 },
    parked: { x0: hx0 + 33, x1: hx0 + 39.2, z0: hz1 - 18, z1: hz1 - 8.4 },
    forecourt: { x0: hx0 + 33, x1: hx1, z0: hz0, z1: hz1 },
    // Along the forecourt's south side, a hedge, so that the corner behind it is out of reach.
    hedge: { ax: hx0 + 33, az: hz1 + 0.4, bx: hx1, bz: hz1 + 0.4, radius: 0.45 },
  };
  const ambulanceBay = { x: hx0 + 41.4, z: hz1 - 27, heading: headingOf(0, -1) };
  const shopPlot = plots.find(plot => plot.kind === 'shop');
  const [sx0, sx1] = [shopPlot.x - shopPlot.depth, shopPlot.x];
  const [sz0, sz1] = [shopPlot.z - shopPlot.width / 2, shopPlot.z + shopPlot.width / 2];
  const shop = {
    plot: shopPlot,
    building: { x0: sx0, x1: sx0 + 29, z0: sz0, z1: sz1 },
    parked: { x0: sx0 + 29, x1: sx0 + 34.4, z0: sz0 + 3, z1: sz1 - 3 },
    carpark: { x0: sx0 + 29, x1: sx1, z0: sz0, z1: sz1 },
  };
  /** The flats' car park, open to the avenue, with the residents' cars nose to the flats' garden. */
  const carparkPlot = plots.find(plot => plot.kind === 'carpark');
  const carpark = {
    plot: carparkPlot,
    box: {
      x0: carparkPlot.x - carparkPlot.width / 2,
      x1: carparkPlot.x + carparkPlot.width / 2,
      z0: carparkPlot.z - carparkPlot.depth,
      z1: carparkPlot.z,
    },
  };
  /** The playground in the corner north of the supermarket, fenced round. */
  const playground = { x0: 980, x1: 1006, z0: 440, z1: 466 };

  /** The open paved ground cars may drive on beside the streets: yards, forecourts and car parks. */
  const yards = [police.yard, hospital.forecourt, hospital.carpark, shop.carpark, carpark.box];
  const inBox = (b, px, pz, m = 0) => px > b.x0 - m && px < b.x1 + m && pz > b.z0 - m && pz < b.z1 + m;
  /**
   * True on the town's paving: its asphalt streets out to the edge of their pavements, and its
   * yards, forecourts and car parks.
   */
  const paving = (px, pz) => {
    if (px < x - half || px > x + half || pz < z - half || pz > z + half) return false;
    return yards.some(b => inBox(b, px, pz)) || paved.some(path => path.isNear(px, pz, PAVEMENT));
  };

  /** Ground kept free of the town's trees round the mountains: inside its fence, and up the neck. */
  const clearings = [{ x: pass.x, z: pass.z, r: 30 }];

  return {
    x,
    z,
    half,
    corner,
    outside,
    outline,
    level,
    circus,
    ring,
    road,
    pass,
    neck,
    streets: { loop, loopSouth, avenue, laneNorth, laneSouth },
    paved,
    gravel,
    PAVEMENT,
    plots,
    plotFrame,
    cranes,
    policeBay,
    ambulanceBay,
    police,
    hospital,
    shop,
    carpark,
    playground,
    yards,
    inBox,
    paving,
    clearings,
  };
})();

/** True inside the new town's own fence, `margin` in from it, or in the neck where its road comes in. */
export function inNewtown(x, z, margin = 0) {
  const T = NEWTOWN;
  if (x < 780 || x > T.x + T.half + 10 || z < 300 || z > T.z + T.half + 10) return false;
  if (T.outside(x, z) < -margin) return true;
  if (x > 990 || z > 560) return false;
  const { s, distance } = T.road.nearest(x, z);
  const into = s < T.neck.to || (s < T.neck.to + 30 && T.outside(x, z) < 0);
  return s > T.neck.from && into && distance < T.neck.width - margin;
}

// The town's gravel streets are gravel roads as the others are; its road and its asphalt streets
// are paved (see PAVED).
GRAVEL.push(...NEWTOWN.gravel);

/**
 * The beach: the sea at the mainland's south-east coast, and nine hundred metres of sand along it, a
 * hundred metres wide, with dunes behind to climb and roll down. A gravel road leaves the new town's
 * far corner, comes down through a cleft in the ridge and a pine wood, and the sea is behind the first
 * dune. A lighthouse stands on the headland at its north end and the sea has cut an arch in the rocks
 * towards the south; in between lie a wreck, a bowl among the dunes, a boat, a pool the tide has left
 * and a sandbank with seals on it. Its numbers are in beachplan.js.
 */
export const BEACH = beachPlan({
  start: NEWTOWN.streets.loopSouth.nearest(1200, 640).sample,
  sea: SEA.level,
  town: NEWTOWN.level,
});

/** True inside the beach's own fence, `margin` in from it, or in the cleft where its road comes down. */
export function inBeach(x, z, margin = 0) {
  if (x < 1190 || z < 630 || z > BEACH.south) return false;
  if (z > 870 && polygonDistance(BEACH.outline, x, z) < -margin) return true;
  if (z > 925) return false;
  const { s, distance } = BEACH.road.nearest(x, z);
  return s < BEACH.neck.to + 8 && distance < BEACH.neck.width - margin;
}

GRAVEL.push(BEACH.road);

/**
 * Rivers in the outlands, from where they come out of the mountains to where they go back
 * into them. Each runs down its own valley, and wherever a gravel road or a track crosses
 * one, the road dips through the water at a ford, or goes over it on a bridge (see BRIDGES).
 *
 * A river changes along its length: `halfWidth(s)` and `depth(s)` (in the middle of the stream)
 * are functions of the distance along it. It runs wide, deep and slow in pools, narrower and
 * quicker in runs, and wide, shallow and quick over riffles; `flow(s)` is how fast the water
 * seems to go, `shallow(s)` how much of a riffle it is there, and `widest` the most it reaches
 * either side. Its `sites` are the places that shape it for a road: a ford is wide and
 * shallow, a bridge narrows it and deepens it under the deck, a pool is a broad quiet reach.
 */
function makeRiver(id, points, { seed, narrow, wide, run, pool, bank = 14, spread = 70, own }) {
  const path = createPath(points, { spacing: 1.5 });
  const sites = [];
  /** How much a site shapes the river at `s`: 1 within its reach and fading to 0 beyond. */
  const grip = (site, s) => 1 - smoothstep(Math.abs(s - site.s), site.hold ?? 6, (site.hold ?? 6) + 12);
  const pooled = s => smoothstep(valueNoise(s / 110, seed, seed), 0.3, 0.7);
  const riffled = s => smoothstep(valueNoise(s / 38, seed * 3.1, seed + 7), 0.6, 0.78) * (1 - 0.6 * pooled(s));
  const blend = (s, base, key) => {
    let value = base;
    for (const site of sites) value = lerp(value, site[key], grip(site, s));
    return value;
  };
  return {
    id,
    path,
    sites,
    /** How far the level floor of its valley reaches either side of the water, and how far the land takes to ease down to it. */
    bank,
    spread,
    /** For a river laid since the lakeland's: the seed of the numbers its stones, ripples and ice are drawn from. */
    own,
    /** The widest it gets, from its middle: at its broadest reach, or at a ford that is broader still. */
    get widest() {
      return Math.max(wide * 1.3 + 0.5, ...sites.map(site => site.halfWidth));
    },
    /** A width to draw on the map. */
    typical: (narrow + wide) / 2,
    halfWidth: s => blend(s, lerp(narrow, wide, pooled(s)) * (1 + 0.3 * riffled(s)), 'halfWidth'),
    depth: s => blend(s, lerp(run, pool, pooled(s)) * lerp(1, 0.35, riffled(s)), 'depth'),
    flow: s => lerp(1.7, 0.45, pooled(s)) * (1 + 0.5 * riffled(s)),
    shallow: s => Math.max(riffled(s), ...sites.map(site => (site.kind === 'ford' ? grip(site, s) : 0))),
    /** How much a ford or a bridge holds the river to its shape at `s`: 1 under one, 0 well away. */
    engineered: s => Math.max(0, ...sites.map(site => (site.kind === 'pool' ? 0 : grip(site, s)))),
  };
}

export const RIVERS = [
  // In from the mountains in the south-west, round inside the outer road and out again.
  makeRiver(
    'river',
    [
      polar(150, 1080),
      polar(149, 990),
      polar(147, 900),
      polar(145, 840),
      polar(142, 780),
      polar(136, 740),
      polar(128, 725),
      polar(120, 735),
      polar(114, 775),
      polar(112, 857),
      polar(110, 950),
      polar(108, 1080),
    ],
    { seed: 11, narrow: 3, wide: 5.5, run: 0.7, pool: 1.1 },
  ),
  // In from the mountains in the north-east, under the outer road, across the gravel road
  // out to it from the ring, and back under the outer road and out again.
  makeRiver(
    'winter',
    [
      polar(296, 1080),
      polar(298, 980),
      polar(301, 890),
      polar(304, 830),
      polar(309, 775),
      polar(315, 742),
      polar(322, 732),
      polar(328, 738),
      polar(331.5, 757),
      polar(333, 790),
      polar(334.4, 850),
      polar(335, 950),
      polar(335.5, 1080),
    ],
    { seed: 23, narrow: 2.8, wide: 5.2, run: 0.65, pool: 1.05 },
  ),
  // In from the mountains in the east, under the outer road, round a loop inside it, and back
  // across it and out again.
  makeRiver(
    'east',
    [
      polar(34, 1080),
      polar(33, 980),
      polar(32, 900),
      polar(30.6, 850),
      polar(28.4, 812),
      polar(25.6, 788),
      polar(22.4, 778),
      polar(19.2, 786),
      polar(17.2, 805),
      polar(16.3, 835),
      polar(15.6, 920),
      polar(15.4, 1080),
    ],
    { seed: 37, narrow: 3, wide: 5.6, run: 0.7, pool: 1.1 },
  ),
  // The rock town's beck: in a shallow vale across the plateau, over the falls and down the stony
  // floor of its ravine into the lake. It comes before the lakeland's beck, which stays last, and
  // draws numbers of its own wherever the rivers are dressed one after another (`own`), so it
  // moves nothing on the others.
  makeRiver('rockbeck', ROCKTOWN.beck, {
    seed: 66,
    narrow: 1.3,
    wide: 3.2,
    run: 0.35,
    pool: 0.6,
    bank: 6,
    spread: 3,
    own: 6101,
  }),
  // The foothills' stream, from the foot of the dam's spillway down through the basin past the mill
  // into the top fish pond. Like the rock town's beck, it draws numbers of its own (`own`), so it
  // moves nothing on the others.
  makeRiver('foot-stream', FOOTHILLS.stream, {
    seed: 71,
    narrow: 1.6,
    wide: 2.3,
    run: 0.35,
    pool: 0.55,
    bank: 5,
    spread: 14,
    own: 6201,
  }),
  // The forest's river, out of its lake, past the weir and down through the gorge, and the brook
  // that comes down into it from the hills in the south. Like the rock town's beck, each draws
  // numbers of its own (`own`), so they move nothing on the others.
  makeRiver('forest-river', FOREST.river, {
    seed: 79,
    narrow: 2.4,
    wide: 4.6,
    run: 0.5,
    pool: 0.9,
    bank: 9,
    spread: 6,
    own: 6301,
  }),
  makeRiver('forest-brook', FOREST.brook, {
    seed: 64,
    narrow: 0.9,
    wide: 1.5,
    run: 0.25,
    pool: 0.8,
    bank: 4,
    spread: 6,
    own: 6311,
  }),
  // The gorge's river below the dam, from the foot of its spillway down past the power station and
  // out through the mountains. Like the rock town's beck, it draws numbers of its own (`own`), so it
  // moves nothing on the others.
  makeRiver('gorge-river', GORGE.river, {
    seed: 82,
    narrow: 3,
    wide: 4.4,
    run: 0.45,
    pool: 0.85,
    bank: 8,
    spread: 6,
    own: 6401,
  }),
  // The lakeland's beck: a narrow stream down its gorge into the lake. Its valley is the floor
  // of the gorge and no wider.
  makeRiver('beck', LAKELAND.beck, { seed: 53, narrow: 1.4, wide: 2.4, run: 0.4, pool: 0.7, bank: 5, spread: 3 }),
];

/** The valley's own rivers: the ones its trees, rocks and grass are kept off (see placing.js). */
export const VALLEY_RIVERS = RIVERS.slice(0, 3);

/** How deep the water is where a road fords a river. */
export const FORD_DEPTH = 0.3;

/** No river comes nearer the centre than this, less the furthest anything asks about. */
const RIVERS_FROM = Math.min(...RIVERS.flatMap(river => river.path.samples.map(p => Math.hypot(p.x, p.z)))) - 30;

/** The river at a point, if it is within `distance` of one (of `rivers`): { river, s, distance }, or null. */
export function nearRiver(x, z, distance, rivers = RIVERS) {
  // They all run out in the outlands, so most of the valley is quickly ruled out.
  if (x * x + z * z < RIVERS_FROM * RIVERS_FROM) return null;
  for (const river of rivers) {
    if (!river.path.isNear(x, z, distance)) continue;
    const { s, distance: d } = river.path.nearest(x, z);
    if (d < distance) return { river, s, distance: d };
  }
  return null;
}

// --- The desert ----------------------------------------------------------------------------

/**
 * A desert to the south, where the outer road crosses a stretch of sand between the river and
 * the road out from the south: dunes, sandstone buttes, cacti, a petrol station on the road, and
 * a track that winds through a narrow canyon to an oasis with palms, a wind pump and two
 * mud-brick houses, where camels wander. The sand is bare out to `radius` metres from its middle
 * and gives way to grass by `edge`. Places in it are given in metres east and south of its middle.
 */
export const DESERT = (() => {
  const [x, z] = polar(98, 805);
  const at = (dx, dz, extra = {}) => ({ x: x + dx, z: z + dz, ...extra });
  const butte = (dx, dz, rx, rz, height, seed) => at(dx, dz, { rx, rz, radius: Math.max(rx, rz), height, seed });
  const oasis = at(-45, -85, { radius: 10 });
  const facing = (place, target) => ({ ...place, rotation: Math.atan2(target.x - place.x, target.z - place.z) });
  // The petrol station stands back from the outer road on its inner side, square to it, with
  // its forecourt (in its own frame, +Z towards the road) running out to the road's edge.
  const along = OUTER_ROAD.nearest(x + 55, z + 60).s;
  const road = OUTER_ROAD.at(along);
  const inward = (q => (Math.hypot(q.x, q.z) < Math.hypot(road.x, road.z) ? 1 : -1))(OUTER_ROAD.offset(along, 1));
  const back = 19;
  const station = facing(OUTER_ROAD.offset(along, back * inward), road);
  return {
    x,
    z,
    radius: 120,
    edge: 200,
    /**
     * Sandstone buttes, reaching about `rx` metres east and west and `rz` north and south at the
     * foot of their walls, `radius` the more of the two, and `height` up to their flat tops. The
     * first two stand either side of the track, long ways on to it, and make a canyon.
     */
    buttes: [
      butte(-50, -10, 10, 18, 17, 1),
      butte(-12, -14, 10, 17, 21, 2),
      butte(76, -52, 26, 17, 19, 3),
      butte(-78, 112, 6, 6, 20, 4),
      butte(72, 118, 13, 10, 11, 5),
    ],
    oasis,
    station: { ...station, forecourt: { x0: -15, x1: 15, z0: -11, z1: back - GRAVEL_HALF_WIDTH + 0.4 } },
    houses: [facing(at(-77, -80), oasis), facing(at(-63, -108), oasis)],
    windpump: at(-20, -103),
    /** Where the camels wander. */
    herd: at(15, -85, { radius: 28 }),
    /** The track from the outer road through the canyon to the oasis. */
    track: [at(-22, 38), at(-27, 18), at(-30, -2), at(-31, -18), at(-36, -38), at(-41, -56), at(-44, -70)],
  };
})();

/**
 * Petrol pumps where a car stops to be filled. Each stands in the frame of its place (`frame`,
 * turned by its `rotation` like a localFrame) at `pump`, one face of it towards `side` (-1 or 1)
 * along that frame's Z, and has a ring painted on the ground on that side: the `bay`, in the same
 * frame, reaching `halfLength` along its X and `halfWidth` along its Z from its middle.
 */
export const PUMPS = [
  {
    id: 'desert',
    frame: DESERT.station,
    pump: { x: 2.2, z: 3, side: -1 },
    bay: { x: 2.2, z: -0.5, halfLength: 5.2, halfWidth: 2.4 },
  },
  // The garage in the foothills' village, laid out as the station is: the bay on the far side of the pump island from the road.
  {
    id: 'foothills garage',
    frame: FOOTHILLS.garage,
    pump: { x: 2.2, z: 3, side: -1 },
    bay: { x: 2.2, z: -0.5, halfLength: 5.2, halfWidth: 2.4 },
  },
  // The petrol station on the harbour's road in, laid out as the desert's.
  {
    id: 'harbour garage',
    frame: HARBOUR.garage,
    pump: { x: 2.2, z: 3, side: -1 },
    bay: { x: 2.2, z: -0.5, halfLength: 5.2, halfWidth: 2.4 },
  },
];

/** How far the desert has taken over at a point: 1 on bare sand, 0 on grass. Its edge wanders. */
export function desertness(x, z) {
  const dx = x - DESERT.x;
  const dz = z - DESERT.z;
  if (Math.abs(dx) > DESERT.edge + 30 || Math.abs(dz) > DESERT.edge + 30) return 0;
  const wander = (valueNoise(x / 45, z / 45, 97) - 0.5) * 60;
  return 1 - smoothstep(Math.hypot(dx, dz) + wander, DESERT.radius, DESERT.edge);
}

/** True where the tyres are in sand: in the desert, off its roads. */
function inSand(x, z) {
  if (desertness(x, z) < 0.5 || onGravel(x, z, GRAVEL_HALF_WIDTH + 0.4) || onForecourt(x, z)) return false;
  return !TRACKS.some(track => track.desert && track.path.isNear(x, z, 2));
}

// --- The winter ----------------------------------------------------------------------------

/**
 * A winter in the north-east outlands, between the outer road's bend and the fence: deep snow,
 * birch woods, snow on the boulders and a cold, pale light. It lies between the bearings `from`
 * and `to` (degrees, as in `polar`) from `inner` metres out, and autumn gives way to it over
 * about `edge` metres. A snowman stands by the outer road.
 */
export const WINTER = (() => {
  const [x, z] = polar(312, 850);
  // The snowman stands back from the outer road on its inner side, facing it, a little way along
  // from where the track from the log bridge comes out onto the road.
  const along = OUTER_ROAD.nearest(...polar(307.4, 805)).s;
  const road = OUTER_ROAD.at(along);
  const inward = (q => (Math.hypot(q.x, q.z) < Math.hypot(road.x, road.z) ? 1 : -1))(OUTER_ROAD.offset(along, 1));
  const spot = OUTER_ROAD.offset(along, 8 * inward);
  return {
    x,
    z,
    from: 290,
    to: 335,
    inner: 690,
    edge: 100,
    snowman: { x: spot.x, z: spot.z, rotation: Math.atan2(road.x - spot.x, road.z - spot.z) },
  };
})();

/** How wintry it is at a point: 1 in the middle of the snow, 0 in autumn, with a ragged edge between. */
export function winterness(x, z) {
  // Out past the border the winter only lies over the mountains there, and is gone by the far lands.
  const land = farLandAt(x, z);
  if (land) {
    const fading = 1 - smoothstep(land.beyond(x, z), 60, 300);
    return fading > 0 ? fading * winterness(clamp(x, -BORDER, BORDER), clamp(z, -BORDER, BORDER)) : 0;
  }
  const mountains = Math.max(mountainsWinter(x, z), x > 1180 && z < -430 ? FROZENSEA.winter(x, z) : 0);
  return mountains >= 1 ? 1 : Math.max(mountains, valleyWinterness(x, z));
}

/**
 * How wintry the mountains in the north make a point (see MOUNTAINS): deep winter inside their
 * fence and up into the peaks round it, fading out beyond those, and none in the valley, where the
 * snow begins at its wall, up the neck the road comes in by.
 */
function mountainsWinter(x, z) {
  if (z > -900 || z < -1720 || x < -850 || x > 600) return 0;
  const r = Math.hypot(x, z);
  if (r < VALLEY_RADIUS) return 0;
  const { a, c } = MOUNTAINS.local(x, z);
  const wander = (valueNoise(x / 55, z / 55, 139) - 0.5) * 30;
  const into = smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 40);
  return into * (1 - smoothstep(MOUNTAINS.outside(a, c) + wander, 110, 180));
}

/** How wintry the rest of the world is: on the Lofoten coast and in the north-east quarter. */
function valleyWinterness(x, z) {
  // The Lofoten coast in the north-west is under snow throughout, up its mountains. The valley's fence is more than 550 m from its middle, so the edge of the snow stays well clear of it.
  if (x < -700 && z < -700) {
    const d = Math.hypot(x - LOFOTEN.x, z - LOFOTEN.z);
    if (d > LOFOTEN.radius + 200) return 0;
    const wander = (valueNoise(x / 55, z / 55, 137) - 0.5) * 30;
    return 1 - smoothstep(d + wander, LOFOTEN.radius + 120, LOFOTEN.radius + 190);
  }
  // The snow lies in the north-east quarter, so most of the world is turned away before any
  // trigonometry: this is asked for every point of the ground at load, and of the ribbons.
  if (z > -150 || x < 100 || x * x + z * z < 560 * 560) return 0;
  const [r, bearing] = [Math.hypot(x, z), ((Math.atan2(z, x) * 180) / Math.PI + 360) % 360];
  const half = WINTER.edge / 2;
  const wander = (valueNoise(x / 55, z / 55, 131) - 0.5) * 24;
  const along = smoothstep(r + wander, WINTER.inner - half, WINTER.inner + half);
  // Metres inside the nearer of the two bearings that bound it.
  const inside = (Math.min(bearing - WINTER.from, WINTER.to - bearing) * Math.PI * r) / 180;
  const snow = along * smoothstep(inside + wander, -half, half);
  // Beyond the valley's fence it gives way to autumn again towards the rock town.
  if (r < VALLEY_RADIUS || snow <= 0) return snow;
  const beyond = smoothstep(r, VALLEY_RADIUS, VALLEY_RADIUS + 40);
  const away = smoothstep(Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z) - ROCKTOWN.radius, 60, 220);
  return snow * (1 - beyond * (1 - away));
}

/** A hill of bare rock out to the east, with a track that winds round it to the top. */
export const ROCK_HILL = { x: 857, z: -198, radius: 70, height: 44 };

/**
 * Rocky ground: bare rock and scree, rough and slow to drive over. Tracks across it climb
 * over rocks that lie under one wheel or the other, so the car rocks from side to side.
 */
export const ROCK_FIELDS = [{ x: ROCK_HILL.x, z: ROCK_HILL.z, radius: 150 }];

/** How rocky the ground is at a point: 1 well inside a rocky area, 0 outside them all. */
export function rockiness(x, z) {
  let rocky = 0;
  for (const field of ROCK_FIELDS) {
    const d = Math.hypot(x - field.x, z - field.z);
    if (d < field.radius) rocky = Math.max(rocky, 1 - smoothstep(d, field.radius * 0.6, field.radius));
  }
  return rocky;
}

/** A natural arch of rock over the outer road, below the rocky hill. `span` and `height` are of the opening. */
export const ROCK_GATE = (() => {
  const p = OUTER_ROAD.at(OUTER_ROAD.nearest(...outerPoint(342)).s);
  // `thickness` is the rock's, round the opening; `crown` how high above the ground its flat top is.
  return { ...p, span: 25, height: 18, thickness: 4.5, crown: 26.5 };
})();

// The fjord runs straight on into the Lofoten bay along the line through these two points.
const FJORD_BEND = polar(225, 1120);
const FJORD_MOUTH = polar(224, 1320);
/** Which way the fjord runs, away from its head, along that last reach: a unit vector. */
const FJORD_REACH = (() => {
  const [dx, dz] = [FJORD_MOUTH[0] - FJORD_BEND[0], FJORD_MOUTH[1] - FJORD_BEND[1]];
  return { dx: dx / Math.hypot(dx, dz), dz: dz / Math.hypot(dx, dz) };
})();
/** How far across the bay is from its middle to its shore, in metres, give or take its coves and points. */
const BAY_RADIUS = 150;
/**
 * The coves and rocky points round the bay, so its shore isn't a circle: each `by` metres
 * further out (a cove) or in (a point) at `bearing` degrees round from the quay (positive to
 * the left looking out over the water from it), fading out over `width` degrees either side.
 * The shore by the quay, the cabins on stilts, the jetty and the lighthouse's road keeps to
 * the round; the coves and points are past them, mostly across the water under the mountains.
 */
const BAY_SHORE = [
  { bearing: 98, by: -26, width: 7 },
  { bearing: 117, by: 14, width: 7 },
  { bearing: 133, by: -9, width: 5 },
  { bearing: 151, by: 17, width: 8 },
  { bearing: -58, by: 11, width: 6 },
  { bearing: -80, by: -15, width: 7 },
  { bearing: -105, by: 25, width: 12 },
  { bearing: -137, by: -22, width: 6 },
  { bearing: -156, by: 9, width: 5 },
];
/** The most the shore reaches out past BAY_RADIUS in a cove, small bends and all. */
const BAY_REACH = Math.max(...BAY_SHORE.map(({ by }) => by)) + 4;

/**
 * A fjord in the north-west: a long arm of still, deep water between steep rock walls,
 * reaching in from beyond the fence. Its head ends in a gentler slope with a small village
 * at the water's edge, and a road comes down that slope in hairpins from the outer road. Its
 * other end opens out into a bay on the Lofoten coast (see LOFOTEN), the path ending at
 * the bay's middle. `level` is the height of the water; the fjord is wider towards its mouth
 * and `bayness(s)` says how far into the bay it has opened out by `s` metres along it.
 */
export const FJORD = (() => {
  const bay = {
    x: FJORD_MOUTH[0] + FJORD_REACH.dx * 20,
    z: FJORD_MOUTH[1] + FJORD_REACH.dz * 20,
    radius: BAY_RADIUS,
    /** The furthest its shore is from its middle, in the deepest cove. */
    reach: BAY_RADIUS + BAY_REACH,
    // How far out from the quay its middle is, along the line the fjord runs in on.
    lz: BAY_RADIUS + 4,
    /** How far its shore is from its middle in the direction of (x, z), coves and points and all. */
    shore(x, z) {
      const [dx, dz] = [x - bay.x, z - bay.z];
      // Degrees round from the quay, as for LOFOTEN.shore.
      const bearing =
        (Math.atan2(-dx * FJORD_REACH.dz + dz * FJORD_REACH.dx, dx * FJORD_REACH.dx + dz * FJORD_REACH.dz) * 180) /
        Math.PI;
      let radius = BAY_RADIUS;
      for (const bend of BAY_SHORE) {
        const off = ((((bearing - bend.bearing) % 360) + 540) % 360) - 180;
        radius += bend.by * Math.exp(-((off / bend.width) ** 2));
      }
      // And smaller bends all along it, away from the village.
      const a = (bearing * Math.PI) / 180;
      const bends = 2.2 * Math.sin(a * 11 + 0.7) + 1.6 * Math.sin(a * 19 + 2.3);
      return radius + bends * smoothstep(Math.abs(bearing), 55, 80);
    },
  };
  const path = createPath(
    [polar(228, 860), polar(227, 940), polar(226, 1020), FJORD_BEND, FJORD_MOUTH, [bay.x, bay.z]],
    { spacing: 2 },
  );
  return {
    level: 30,
    depth: 8,
    bay,
    mouth: { x: FJORD_MOUTH[0], z: FJORD_MOUTH[1] },
    path,
    halfWidth: s => lerp(28 + Math.min(s, 260) * 0.06, bay.radius, smoothstep(s, 280, path.length)),
    bayness: s => smoothstep(s, 300, path.length - 20),
    /**
     * How far the water reaches from the fjord's middle at `s` towards (x, z): `halfWidth(s)`,
     * bent in and out round the bay's coves and points as the fjord opens into it.
     */
    widthAt(s, x, z) {
      const bayness = smoothstep(s, 300, path.length - 20);
      const width = lerp(28 + Math.min(s, 260) * 0.06, bay.radius, smoothstep(s, 280, path.length));
      return bayness > 0 ? width * lerp(1, bay.shore(x, z) / BAY_RADIUS, bayness) : width;
    },
  };
})();

// The fjord's extent in stretches, so points far from it are turned away at once.
const fjordBoxes = (() => {
  const boxes = [];
  const { samples } = FJORD.path;
  for (let i = 0; i < samples.length; i += 40) {
    const run = samples.slice(i, i + 41);
    const reach = Math.max(...run.map(p => FJORD.halfWidth(p.s))) + BAY_REACH + 10;
    boxes.push({
      x0: Math.min(...run.map(p => p.x)) - reach,
      x1: Math.max(...run.map(p => p.x)) + reach,
      z0: Math.min(...run.map(p => p.z)) - reach,
      z1: Math.max(...run.map(p => p.z)) + reach,
    });
  }
  return boxes;
})();

/** True on the fjord's water, or within `margin` metres of it. */
export function inFjord(x, z, margin = 0) {
  if (!fjordBoxes.some(b => x >= b.x0 - margin && x <= b.x1 + margin && z >= b.z0 - margin && z <= b.z1 + margin))
    return false;
  const { s, distance } = FJORD.path.nearest(x, z);
  return distance < FJORD.widthAt(s, x, z) + margin;
}

/**
 * The village round the fjord's head. Places are given by `bearing`, in degrees from
 * straight inland (negative to the left looking inland), and `distance` from the end of the
 * water; they all face the water. `level` is how high each one's ground is levelled to.
 */
export const FJORD_VILLAGE = (() => {
  const head = FJORD.path.at(0);
  const place = (bearing, distance, rise, extra) => {
    const a = (bearing * Math.PI) / 180;
    // Inland is back along the fjord; left of that is its other side.
    const x = head.x - head.dx * Math.cos(a) * distance - head.dz * Math.sin(a) * distance;
    const z = head.z - head.dz * Math.cos(a) * distance + head.dx * Math.sin(a) * distance;
    return { x, z, rotation: Math.atan2(head.x - x, head.z - z), level: FJORD.level + rise, ...extra };
  };
  return {
    head,
    houses: [
      place(-62, 34, 1.8, { paint: '#a5382b' }),
      place(-82, 35, 2, { paint: '#d6a94e' }),
      place(62, 34, 1.8, { paint: '#efe8da' }),
      place(82, 35, 2, { paint: '#a5382b' }),
      place(-66, 50, 4.6, { paint: '#a5382b' }),
    ],
    // Boathouses stand with their doors to the water, at its edge along each side.
    boathouses: [place(-114, 33, 0.9, { paint: '#a5382b' }), place(114, 33, 0.9, { paint: '#a5382b' })],
    church: place(70, 62, 7.2, {}),
    /** Where the road comes down to the water, and the ferry ties up. */
    quay: place(-6, 30, 0, {}),
    /** Where the sheep graze, up the slope beyond the church. */
    pasture: place(96, 80, 0),
    road: hairpins(place, [
      [-50, 100, 28, 80],
      [28, 62, -24, 50],
      [-24, 34, -4, 32],
    ]),
  };
})();

/**
 * A ferry quay at a shore point (x, z), with +Z out over the water when turned by `rotation`
 * like a localFrame. In its own frame a steel ramp runs out from the shore at `from` to `to`,
 * `width` wide, rising from `low` to `high`, a little below the ferry's deck. The ferry ties up
 * end on just beyond it, its own ramp resting on the end of the quay's, with its middle `berth`
 * metres out at `dock`, facing out over the water. The water is `level` high: the fjord's unless given.
 */
function ferryQuay(x, z, rotation, level = FJORD.level, hull = HULL) {
  const [from, to] = [hull.from ?? 1.5, 9];
  // The ferry's ramp, when it is down, lies over the last 0.4 m of the quay's.
  const berth = to + RAMP - 0.4 + hull.halfLength;
  const dock = { ...localFrame(x, z, rotation)(0, berth), heading: rotation + Math.PI };
  const [low, high] = [level + (hull.quay ?? 0.35), level + hull.deck - 0.12];
  const { lanes, halfBeam } = hull;
  return { x, z, rotation, from, to, width: 2 * lanes + 0.4, low, high, berth, dock, level, halfBeam };
}

/** The ferry quay at the end of the road down to the fjord. */
export const FERRY_QUAY = ferryQuay(FJORD_VILLAGE.quay.x, FJORD_VILLAGE.quay.z, FJORD_VILLAGE.quay.rotation);

/**
 * A winter coast at the far end of the fjord, after the Lofoten islands in midwinter, out past
 * the fence: only the ferry goes there. The car may drive anywhere within `radius` of (x, z).
 * The fjord opens out into a bay (`bay`) with the quay on its far shore, and the low
 * coastal land round it, the strandflat, is ringed by mountains. Places are given in the quay's
 * own frame (`at(lx, lz)`): +Z out over the water, back up the fjord, and +X to the left looking
 * that way; the bay's middle is 154 m out, the village stands along its shore and the land
 * reaches 300 m and more inland behind the quay.
 */
export const LOFOTEN = (() => {
  const quay = {
    x: FJORD.bay.x + FJORD_REACH.dx * FJORD.bay.lz,
    z: FJORD.bay.z + FJORD_REACH.dz * FJORD.bay.lz,
    rotation: Math.atan2(-FJORD_REACH.dx, -FJORD_REACH.dz),
  };
  const frame = localFrame(quay.x, quay.z, quay.rotation);
  const at = (lx, lz) => {
    const p = frame(lx, lz);
    return [p.x, p.z];
  };
  const place = (lx, lz, extra = {}) => {
    const p = frame(lx, lz);
    return { x: p.x, z: p.z, ...extra };
  };
  const [x, z] = at(0, -60);
  /** A point on the shore `bearing` degrees round the bay from the quay (positive to the left), `distance` from the bay's middle. */
  const shore = (bearing, distance, extra = {}) => {
    const a = (bearing * Math.PI) / 180;
    const [lx, lz] = [distance * Math.sin(a), FJORD.bay.lz - distance * Math.cos(a)];
    // Facing the water, from the shore towards the bay's middle.
    return { ...place(lx, lz), lx, lz, rotation: quay.rotation + Math.atan2(-lx, FJORD.bay.lz - lz), ...extra };
  };
  const road = points => createPath(points.map(([lx, lz]) => at(lx, lz)));
  const loop = createPath(
    [
      [0, -20],
      [60, -10],
      [113, 20],
      [160, 20],
      [192, -30],
      [198, -100],
      [160, -165],
      [90, -208],
      [0, -222],
      [-90, -208],
      [-160, -165],
      [-198, -100],
      [-192, -30],
      [-160, 20],
      [-113, 20],
      [-60, -10],
    ].map(([lx, lz]) => at(lx, lz)),
    { closed: true },
  );
  return {
    x,
    z,
    radius: 330,
    quay,
    at,
    place,
    shore,
    bay: FJORD.bay,
    /** Roads of packed snow: the quay's, a loop round the village and the flats behind it, and spurs. */
    roads: {
      loop,
      quay: road([
        [0, 0.5],
        [0, -8],
        [0, -20],
      ]),
      church: road([
        [0, -20],
        [0, -45],
        [0, -75],
      ]),
      lighthouse: road([
        [113, 20],
        [140, 58],
        [158, 92],
        [166, 118],
      ]),
      jetty: road([
        [-90, 4.5],
        [-86, 11],
        [-82.4, 17],
      ]),
    },
    /** Rounded rocky knolls on the strandflat, away from the roads. */
    knolls: [
      { ...place(-150, -150), radius: 22, height: 5 },
      { ...place(120, -110), radius: 26, height: 6 },
      { ...place(40, -170), radius: 18, height: 3.5 },
      { ...place(-60, -120), radius: 16, height: 3 },
      { ...place(172, 136), radius: 15, height: 5.5 },
      { ...place(-185, 90), radius: 20, height: 5 },
    ],
    /** The cabins on stilts at the water's edge, wooden racks for drying fish, boats, the church, jetty and lighthouse. */
    cabins: [
      ...[20, 27, 34, 41, -18, -24, -40, -46].map((bearing, i) =>
        shore(bearing, 160, { paint: i % 2 ? '#d8a43f' : '#a5382b' }),
      ),
    ],
    houses: [
      { ...place(-26, -48), rotation: quay.rotation + Math.PI / 2, paint: '#efe8da', roof: '#4a3f3a' },
      { ...place(26, -52), rotation: quay.rotation - Math.PI / 2, paint: '#d8a43f', roof: '#a5382b' },
      { ...place(-27, -78), rotation: quay.rotation + Math.PI / 2, paint: '#a5382b', roof: '#4a3f3a' },
    ],
    church: { ...place(0, -100), rotation: quay.rotation },
    racks: [
      { ...place(-120, -60), rotation: quay.rotation, length: 11 },
      { ...place(-120, -74), rotation: quay.rotation, length: 11 },
      { ...place(-120, -88), rotation: quay.rotation, length: 9 },
      { ...place(118, -75), rotation: quay.rotation, length: 11 },
      { ...place(118, -89), rotation: quay.rotation, length: 11 },
    ],
    lighthouse: { ...place(173, 134), rotation: quay.rotation },
    jetty: (() => {
      const root = shore(-31, 152);
      const to = shore(-31, 120);
      return { ...root, to: { x: to.x, z: to.z }, width: 2.2 };
    })(),
  };
})();

/**
 * The quay on the Lofoten coast where the ferry ties up after sailing down the fjord: on the
 * shore of the bay the fjord opens into, facing back up the fjord.
 */
export const LOFOTEN_QUAY = ferryQuay(LOFOTEN.quay.x, LOFOTEN.quay.z, LOFOTEN.quay.rotation);

/** The frozen sea in the north-east, with its ice harbour and the snowy shore across it (see frozensea.js). */
export const FROZENSEA = layFrozenSea({
  level: SEA.level,
  quay: SEA.quay,
  line: gridX,
  ferryQuay,
  polygonDistance,
  inland: (x, z) => Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z) - ROCKTOWN.radius,
});
GRAVEL.push(FROZENSEA.south.road);

/** True within the fence round the ice harbour or the northern shore across the frozen sea, `margin` in from it. */
export function onFrozenSea(x, z, margin = 0) {
  const { box } = FROZENSEA;
  if (x < box.x0 || z > box.z1) return false;
  return FROZENSEA.outside(x, z) < -margin;
}

/**
 * The ferry quays: the one at the head of the fjord first, then the Lofoten coast's, the harbour's
 * and the island's, the gorge's two landings, and the ice harbour's and the northern shore's.
 */
export const FERRY_QUAYS = [
  FERRY_QUAY,
  LOFOTEN_QUAY,
  HARBOUR_QUAY,
  ISLAND_QUAY,
  ...GORGE.ferry.quays,
  FROZENSEA.south.quay,
  FROZENSEA.north.quay,
];

/**
 * The way the ferry sails along the fjord, from where it ties up at the head to where it ties up
 * on the Lofoten coast: straight out from the first dock, down the middle of the fjord, and
 * straight in to the second along the line it ties up on, the last 80 metres and more of it
 * (the fjord runs straight there). It is never tighter than a few hundred metres round.
 */
export const FERRY_LANE = (() => {
  const [from, to] = [FERRY_QUAY.dock, LOFOTEN_QUAY.dock];
  const forward = dock => ({ x: -Math.sin(dock.heading), z: -Math.cos(dock.heading) });
  const out = forward(from);
  // The far dock faces out over the water, back up the fjord: the ferry comes in along that line.
  const back = forward(to);
  const ahead = k => [to.x + back.x * k, to.z + back.z * k];
  // After 70 m straight out it turns gently, on an arc 200 m round, towards the fjord's middle.
  const arc = [];
  let [x, z, heading] = [from.x + out.x * 70, from.z + out.z * 70, Math.atan2(out.z, out.x)];
  for (let k = 0; k < 3; k++) {
    heading -= 0.22 / 3;
    x += Math.cos(heading) * ((200 * 0.22) / 3);
    z += Math.sin(heading) * ((200 * 0.22) / 3);
    arc.push([x, z]);
  }
  return createPath([
    [from.x, from.z],
    [from.x + out.x * 20, from.z + out.z * 20],
    [from.x + out.x * 45, from.z + out.z * 45],
    [from.x + out.x * 70, from.z + out.z * 70],
    ...arc,
    polar(226, 1020),
    FJORD_BEND,
    ahead(120),
    ahead(60),
    [to.x, to.z],
  ]);
})();

/**
 * The way the ferry sails from the harbour to the island: straight out from the harbour's quay past
 * the end of the breakwater, across the strait on a long, gentle bend one way and then the other, and
 * straight in up the island's inlet to its quay, the last 100 metres along the quay's line. It is never
 * tighter than 90 metres round.
 */
export const HARBOUR_LANE = (() => {
  const [from, to] = [HARBOUR_QUAY.dock, ISLAND_QUAY.dock];
  const forward = dock => ({ x: -Math.sin(dock.heading), z: -Math.cos(dock.heading) });
  const [out, back] = [forward(from), forward(to)];
  const points = [0, 20].map(k => [from.x + out.x * k, from.z + out.z * k]);
  // Two arcs, as round as the strait allows, from heading straight out to heading straight in.
  const [start, end] = [points.at(-1), [to.x + back.x * 100, to.z + back.z * 100]];
  const [dx, dz] = [end[0] - start[0], end[1] - start[1]];
  const side = Math.sign(-out.z * dx + out.x * dz) || 1;
  const along = dx * out.x + dz * out.z;
  const across = Math.abs(-out.z * dx + out.x * dz);
  const turn = 2 * Math.atan2(across, along);
  const radius = along / (2 * Math.sin(turn));
  let [x, z, heading] = [start[0], start[1], Math.atan2(out.z, out.x)];
  const steps = 16;
  for (const sense of [side, -side]) {
    for (let k = 0; k < steps; k++) {
      const step = (turn / steps) * sense;
      const chord = 2 * radius * Math.sin(Math.abs(step) / 2);
      x += Math.cos(heading + step / 2) * chord;
      z += Math.sin(heading + step / 2) * chord;
      heading += step;
      points.push([x, z]);
    }
  }
  return createPath([...points, ...[80, 40, 0].map(k => [to.x + back.x * k, to.z + back.z * k])]);
})();

/** True inside the fence, `margin` in from it: that round the lands on this side of the border, or a far land's or its road's. */
export const insideFence = (x, z, margin = 0) => insideNearFence(x, z, margin) || inFarLand(x, z, margin);

/**
 * True inside the fence of the lands on this side of the border, `margin` in from it: in the valley, in
 * the lakeland, in the rock town, in the foothills, in the forest, on the Lofoten coast, on the beach, in
 * the harbour or on the island.
 */
export function insideNearFence(x, z, margin = 0) {
  if (x * x + z * z < (VALLEY_RADIUS - margin) ** 2 || inLakeland(x, z, margin) || inRocktown(x, z, margin))
    return true;
  if (inFoothills(x, z, margin)) return true;
  if (inMountains(x, z, margin)) return true;
  if (inForest(x, z, margin)) return true;
  if (inGorge(x, z, margin)) return true;
  if (inNewtown(x, z, margin)) return true;
  if (inBeach(x, z, margin)) return true;
  if (inHarbour(x, z, margin) || onIsland(x, z, margin)) return true;
  if (onFrozenSea(x, z, margin)) return true;
  return Math.hypot(x - LOFOTEN.x, z - LOFOTEN.z) < LOFOTEN.radius - margin;
}

/** How far into the Lofoten coast a point is: 1 within 140 m of its middle, 0 beyond 410 m. */
export function lofotenness(x, z) {
  const d = Math.hypot(x - LOFOTEN.x, z - LOFOTEN.z);
  return d > LOFOTEN.radius + 80 ? 0 : 1 - smoothstep(d, 140, LOFOTEN.radius + 80);
}

/**
 * Points for a road down a slope round the head of a valley, given as legs of
 * [bearing, distance, bearing, distance] from the start of each to its end. Each leg runs
 * round the head while closing in on it, so it drops steadily, and turns back on itself into
 * the next round a half circle.
 */
function hairpins(place, legs) {
  const points = [];
  const add = (bearing, distance) => {
    const p = place(bearing, distance, 0);
    points.push([p.x, p.z]);
  };
  legs.forEach(([b0, d0, b1, d1], i) => {
    const steps = Math.max(2, Math.round(Math.abs(b1 - b0) / 6));
    for (let k = 0; k <= steps; k++) add(lerp(b0, b1, k / steps), lerp(d0, d1, k / steps));
    const next = legs[i + 1];
    if (!next) return;
    const middle = (d1 + next[1]) / 2;
    const radius = (d1 - next[1]) / 2;
    for (const turn of [0.25, 0.5, 0.75]) {
      const a = turn * Math.PI;
      add(b1 + Math.sign(b1 - b0) * ((radius * Math.sin(a)) / middle) * (180 / Math.PI), middle + radius * Math.cos(a));
    }
  });
  return points;
}

/**
 * Farms in the outlands, each down a short track from the outer road. In a farm's own frame
 * the yard is at the middle, the track comes in from +Z, which faces out towards the road,
 * the house and the barn stand behind the yard, and the animals' paddock is off to -X.
 * `sty` adds a pen for pigs to +X: its shelter stands at the back, and `pigs` is the ground they have in front of it.
 */
export const FARMS = [
  farm('horses', 40, 770, { paddock: 24, walls: '#efe3c6', roof: '#a5503c' }),
  farm('goats', 287, 772, { paddock: 15, walls: '#e6dbc2', roof: '#6f6b63', sty: true }),
];

function farm(id, degrees, r, options) {
  const [x, z] = polar(degrees, r);
  const rotation = Math.PI / 2 - (degrees * Math.PI) / 180;
  const local = localFrame(x, z, rotation);
  const paddock = { ...local(-(options.paddock + 12), 4), radius: options.paddock };
  const sty = options.sty ? { ...local(17, 6), radius: 6, pigs: { ...local(17, 7.8), radius: 2.6 } } : null;
  return { id, x, z, rotation, ...options, paddock, sty, gate: local(0, 20) };
}

/**
 * The three houses of the villages (see landmarks/villagehouses.js), by what stops a car round each: boxes in the
 * house's own frame with its front along +Z, as [x, z, width, depth, how tall]. The first is its walls.
 */
export const HOUSE_SOLID = {
  // Its walls, the steps and the bench at its door, and the firewood behind it.
  eaves: [
    [0, 0, 15, 7, 6.8],
    [1.45, 3.98, 3.4, 0.95, 0.5],
    [-2.3, -3.72, 2.2, 0.45, 1.2],
  ],
  // Its walls, and the walk under the roof along the side of its door.
  gable: [
    [0, 0, 7.6, 11, 7.9],
    [-4.7, 0, 1.8, 11, 2.3],
  ],
  // Its walls, the verandah along one side, the wing at the back of the other and the step at the wing's door.
  hip: [
    [0, 0, 9, 12, 9.1],
    [-5.3, 2.15, 1.6, 6.7, 3.7],
    [6.1, -3.65, 3.2, 4.5, 3.4],
    [5.75, -1.05, 1.6, 0.7, 0.3],
  ],
};

/**
 * A village where the road out from the west meets the outer road: houses facing the road
 * on both sides, a pond on the green across from the junction, and the fire station beside
 * the junction with its fire engine. Places are given `along` the outer road from the
 * junction and `side` metres off it, positive towards the middle of the map; they face the road.
 */
export const VILLAGE = (() => {
  const junction = OUTER_ROAD.nearest(...outerPoint(178)).s;
  const middleward = (() => {
    const p = OUTER_ROAD.at(junction);
    const q = OUTER_ROAD.offset(junction, 1);
    return Math.hypot(q.x, q.z) < Math.hypot(p.x, p.z) ? 1 : -1;
  })();
  const place = (along, side, extra = {}) => {
    const p = OUTER_ROAD.offset(junction + along, side * middleward);
    const road = OUTER_ROAD.at(junction + along);
    return { x: p.x, z: p.z, rotation: Math.atan2(road.x - p.x, road.z - p.z), ...extra };
  };
  /**
   * A house of the village: one of those three, in colours of its own, turned a little from square to the road
   * (`turn`), moved along it (`shift`, to its right as seen from the road) or built as its mirror image, which
   * `solid` then is too. Its `plot` is the ground that is its own, a box in the frame of the road there: `x0` to
   * `x1` along the road, `z0` behind the house to `z1` at the fence by the road. The plot's middle is 15 m from
   * the road and is never moved: the trees and rocks of the whole valley are dealt round those points (CLEARINGS
   * in placing.js) and on the ground levelled round them (PADS), and moving one deals them all again.
   *
   * Its `yard` is what stands on the plot besides (see landmarks/villageyards.js): the `fence` along the road in
   * that stain, with its `gate` about so far along the plot, before the door; over the well a pump or a ring of
   * stone, `water`, as [which of the two, along the plot, out towards the road, turned by]; and a `bench` by the wall
   * where the house has none of its own, as [across, out, turned by] in the house's frame as it is built.
   */
  const house = (along, side, kind, walls, roof, [x0, x1], { turn = 0, shift = 0, mirrored = false, yard } = {}) => {
    const middle = place(along, side);
    return {
      ...inFrame(middle, shift, 0),
      rotation: middle.rotation + turn,
      kind,
      walls,
      roof,
      mirrored,
      solid: HOUSE_SOLID[kind].map(([x, ...rest]) => [mirrored ? -x : x, ...rest]),
      plot: { ...middle, x0, x1, z0: -11, z1: 9.6 },
      yard,
    };
  };
  /** The stains of the fences: dark and fresh, bare and gone grey, and two browns between. */
  const [DARK, BARE, BROWN, UMBER] = ['#55402f', '#8f8373', '#6f5b49', '#5e4433'];
  return {
    // No two neighbours are the same house, nor two that face each other across the road. The street climbs
    // steeply: where the road lies well below the houses the long house stands along it, and each pair of
    // neighbours has the narrow gable house or a wide gap, for the bank between their two levels. Each plot ends
    // halfway to the next house's wall. The third stands beside the fire station's lawn, which takes the far side
    // of what would be its plot, and a great rock lies in the lower corner of the fourth's. No two neighbours'
    // yards are alike either: the pump or the well and the bench stand where that yard's ground is level.
    houses: [
      house(-62, 15, 'eaves', '#efe3c6', '#a5503c', [-12.5, 11.5], {
        yard: { fence: DARK, gate: 1.5, water: ['pump', 5, 6.3, -0.6] },
      }),
      house(-40, 15, 'gable', '#f1ede2', '#55524f', [-10.5, 8.9], {
        turn: 0.05,
        yard: { fence: BARE, gate: -4.7, water: ['well', 5.9, -3.4, 2.2], bench: [-1.3, 5.9, 0] },
      }),
      house(52, 15, 'gable', '#ecd58a', '#6f4f3d', [-11.5, 5.6], {
        turn: -0.04,
        shift: -2,
        yard: { fence: BROWN, gate: -6.7, water: ['pump', 3.7, 3.4, 0.4], bench: [4.2, 0, Math.PI / 2] },
      }),
      house(74, 15, 'hip', '#dfe5e3', '#b05f45', [-13.5, 10], {
        turn: 0.06,
        mirrored: true,
        yard: { fence: UMBER, gate: 5.4, water: ['well', -6.9, 2.6, 0.9], bench: [1.4, 6.4, 0] },
      }),
      house(-54, -15, 'gable', '#e9cf9a', '#8a4a3a', [-10.3, 10.4], {
        turn: -0.06,
        shift: -1.5,
        mirrored: true,
        yard: { fence: BARE, gate: 3.2, water: ['well', 5.9, 0, -1.2], bench: [-4.2, 0, -Math.PI / 2] },
      }),
      house(-32, -15, 'eaves', '#cdd7ba', '#b05f45', [-11.8, 13], {
        turn: 0.03,
        shift: 2,
        yard: { fence: DARK, gate: 3.6, water: ['pump', -7.5, 1.5, 1.8] },
      }),
      house(32, -15, 'eaves', '#e8cdb9', '#6f6b63', [-14.5, 8.8], {
        turn: -0.05,
        shift: -3.5,
        mirrored: true,
        yard: { fence: BROWN, gate: -5.1, water: ['well', 5.9, -0.8, -2] },
      }),
      house(54, -15, 'hip', '#f0e2b6', '#8a4a3a', [-13.4, 9.5], {
        turn: 0.07,
        shift: -2,
        yard: { fence: UMBER, gate: -7.1, water: ['pump', 4.4, 1.9, -0.3], bench: [-1.3, 6.4, 0] },
      }),
    ],
    // Modelled on the one in Kostelec nad Orlicí, with what stands round it there: the building between `left`, `right`,
    // `front` and `back` with its wing along the right-hand side of the yard, and behind them the school and the flats.
    // It is driven through: in at the front and out at the back by the second of its three bays, whose middle is
    // `bay` across, the doorways reaching `door.half` either side of that. `hall` is the inside of the first two.
    fireStation: place(26, 34, {
      left: -12.5,
      right: 7.5,
      front: 0,
      back: -16,
      bay: -2.7,
      door: { half: 2.3, height: 4.6 },
      hall: { left: -12.2, right: 0.5 },
      wing: { x0: 9.5, x1: 17.5, z0: -3, z1: 21 },
      yard: { x0: -13.4, x1: 9.5, z0: 0, z1: 21 },
      beech: { x: 15.4, z: -13.5 },
      saint: { x: -10, z: 24.2 },
    }),
    // In the station's frame, as wide and deep as they are, and facing its yard.
    school: { across: 1, out: -46, width: 34, depth: 11, level: 53.6 },
    flats: { across: -28, out: -27, width: 17, depth: 11 },
    // Where the station first stood, nearer to the road: the scenery is still kept off that ground (see placing.js).
    clearing: place(26, 17),
    pond: { ...place(0, -30), radius: 9 },
  };
})();

/** The plots of the village's houses with what turns a point into each one's frame, and the box they all lie in. */
const VILLAGE_PLOTS = VILLAGE.houses.map(({ plot }) => ({
  ...plot,
  cos: Math.cos(plot.rotation),
  sin: Math.sin(plot.rotation),
}));
const VILLAGE_REACH = {
  x0: Math.min(...VILLAGE_PLOTS.map(plot => plot.x)) - 22,
  x1: Math.max(...VILLAGE_PLOTS.map(plot => plot.x)) + 22,
  z0: Math.min(...VILLAGE_PLOTS.map(plot => plot.z)) - 22,
  z1: Math.max(...VILLAGE_PLOTS.map(plot => plot.z)) + 22,
};

/**
 * True on the plot of one of the village's houses, from behind the house to the fence by the road, or within
 * `margin` of it: ground that is somebody's, where the grass is kept short.
 */
export function onVillagePlot(x, z, margin = 0) {
  if (x < VILLAGE_REACH.x0 || x > VILLAGE_REACH.x1 || z < VILLAGE_REACH.z0 || z > VILLAGE_REACH.z1) return false;
  return VILLAGE_PLOTS.some(plot => {
    const [dx, dz] = [x - plot.x, z - plot.z];
    const [across, out] = [dx * plot.cos - dz * plot.sin, dx * plot.sin + dz * plot.cos];
    return across > plot.x0 - margin && across < plot.x1 + margin && out > plot.z0 - margin && out < plot.z1 + margin;
  });
}

/** Still water in a shallow bowl: the village pond, with a level stone edge, and the desert's oasis. */
export const PONDS = [VILLAGE.pond, DESERT.oasis];

/**
 * Herds of animals that live in the outlands. Each wanders round its own patch of ground,
 * `radius` metres from (x, z), and runs off when a car comes close. Farm animals are fenced
 * into their paddocks. `young` of them are smaller.
 */
export const HERDS = [
  { kind: 'horse', ...FARMS[0].paddock, radius: FARMS[0].paddock.radius - 3, count: 4, young: 1 },
  { kind: 'goat', ...FARMS[1].paddock, radius: FARMS[1].paddock.radius - 2, count: 5, young: 2 },
  { kind: 'pig', ...FARMS[1].sty.pigs, count: 3, young: 1 },
  { kind: 'sheep', ...FJORD_VILLAGE.pasture, radius: 20, count: 6, young: 2 },
  { kind: 'moose', ...spot(238, 735), radius: 45, count: 2, young: 1 },
  { kind: 'boar', ...spot(262, 760), radius: 40, count: 5, young: 3 },
  { kind: 'deer', ...spot(306, 750), radius: 50, count: 4, young: 1 },
  { kind: 'mouflon', x: ROCK_HILL.x, z: ROCK_HILL.z, radius: ROCK_HILL.radius, count: 5, young: 2 },
  { kind: 'camel', ...DESERT.herd, count: 4, young: 1 },
  // On the Lofoten coast: a mother polar bear with her two cubs on the beach to the right of the
  // quay, a lone bear on the shore at each end of the village, arctic foxes by the fish racks and a
  // herd of reindeer on the flats behind.
  { kind: 'polarBear', ...LOFOTEN.place(-135, -20), radius: 26, count: 3, young: 2 },
  { kind: 'polarBear', ...LOFOTEN.place(185, 95), radius: 22, count: 1 },
  { kind: 'polarBear', ...LOFOTEN.place(-178, 42), radius: 20, count: 1 },
  { kind: 'arcticFox', ...LOFOTEN.place(-95, -100), radius: 18, count: 2 },
  { kind: 'reindeer', ...LOFOTEN.place(70, -150), radius: 50, count: 6, young: 2 },
  // Up in the rocky foothills either side of the loop road, where a snow leopard can be seen from it.
  { kind: 'snowLeopard', ...LOFOTEN.place(-245, -165), radius: 14, count: 1 },
  { kind: 'snowLeopard', ...LOFOTEN.place(240, -185), radius: 14, count: 2, young: 1 },
  // In the winter in the north-east, out beside the outer road: a herd of reindeer on the flat, a lone
  // polar bear, and a mother with her cub, arctic foxes, and snow leopards on the rocky rise.
  { kind: 'reindeer', x: 695, z: -501, radius: 35, count: 6, young: 2 },
  { kind: 'polarBear', x: 591, z: -590, radius: 18, count: 1 },
  { kind: 'polarBear', x: 329, z: -783, radius: 18, count: 2, young: 1 },
  { kind: 'arcticFox', x: 630, z: -543, radius: 14, count: 2 },
  { kind: 'snowLeopard', x: 410, z: -745, radius: 18, count: 2, young: 1 },
  { kind: 'snowLeopard', x: 718, z: -405, radius: 16, count: 1 },
  // In the lakeland: red deer on the meadow of the far shore, seen across the water from the island
  // and the crag, a moose with her calf by the tarn, and wild boar beside the track along the south shore.
  { kind: 'deer', ...LAKELAND.spot(164, -188), radius: 34, count: 5, young: 2 },
  { kind: 'moose', ...LAKELAND.spot(-19, 282), radius: 26, count: 2, young: 1 },
  { kind: 'boar', ...LAKELAND.spot(198, 147), radius: 26, count: 4, young: 2 },
  // In the forest: hinds and their calf in the deer's clearing below the high seat, the stag
  // keeping a little apart, wild boar with their striped piglets under the beeches beside the hard
  // trail, and a brown bear far out on the edge of the bog, ambling away.
  { kind: 'hind', x: FOREST.meadow.x + 4, z: FOREST.meadow.z - 6, radius: 18, count: 4, young: 1 },
  { kind: 'deer', x: FOREST.meadow.x - 14, z: FOREST.meadow.z - 2, radius: 10, count: 1 },
  { kind: 'boar', ...FOREST.wild.boar, radius: 10, count: 3 },
  { kind: 'piglet', ...FOREST.wild.boar, radius: 8, count: 4 },
  { kind: 'brownBear', x: -1060, z: -500, radius: 18, count: 1 },
  // On the island: sheep on the open pasture west of the cone, and the small shaggy horses in their
  // paddock west of the town (its fence is in landmarks/islandwild.js).
  { kind: 'sheep', x: 1494, z: 636, radius: 14, count: 7, young: 2 },
  { kind: 'pony', x: 1500, z: 568, radius: 8.5, count: 4, young: 1 },
  // On the frozen sea's northern shore: reindeer on the snowfield inside the loop, and arctic foxes
  // between the trapper's hut and the hill.
  { kind: 'reindeer', x: 1524, z: -1420, radius: 18, count: 6, young: 2 },
  { kind: 'arcticFox', x: 1650, z: -1362, radius: 14, count: 2 },
];

/** Like `polar`, as { x, z }. */
function spot(degrees, r) {
  const [x, z] = polar(degrees, r);
  return { x, z };
}

/** Rolling hills out in the outlands. */
export const OUTLAND_HILLS = [
  { x: 790, z: 120, radius: 70, height: 24 },
  { x: 560, z: 690, radius: 80, height: 22 },
  { x: 390, z: 830, radius: 60, height: 18 },
  { x: -640, z: 760, radius: 70, height: 22 },
  { x: -900, z: -200, radius: 75, height: 26 },
  { x: -300, z: -900, radius: 80, height: 30 },
  { x: 800, z: -420, radius: 70, height: 22 },
];

/** A track that leaves a road at `start` and winds round a hill, closing in on its top. */
function roundAndUp(hill, [x, z], { turns = 1.35, from = 80, to = 13 } = {}) {
  const a0 = Math.atan2(z - hill.z, x - hill.x);
  const steps = Math.round(turns * 9);
  const points = [[x, z]];
  for (let k = 0; k <= steps; k++) {
    const a = a0 - (k / steps) * turns * Math.PI * 2;
    const d = lerp(from, to, k / steps);
    points.push([hill.x + Math.cos(a) * d, hill.z + Math.sin(a) * d]);
  }
  return points;
}

// --- The rough trail ---------------------------------------------------------------
// A hard trail over a ridge in the west-north-west outlands, round the outland hill there: a
// steep climb with rock steps and deep ruts, over the top to a lookout, and down the far side
// along a slope, through a boulder field and a dry gully to the outer road. The ground round
// it is rougher and steeper than anywhere else. Nothing on it is a trap: the car crawls over
// the steps and ruts rather than stopping at them, and every boulder has room to go round.

/** The rugged country: a sector of the outlands, between these bearings (see polar) and distances. */
export const RUGGED = { from: 188, to: 220, near: 690, far: 960 };

/**
 * How rugged the ground is at a point: 1 well inside the sector, 0 outside it and on the outer
 * road, which runs through, so the road keeps the gentle ground it was laid on.
 */
export function ruggedness(x, z) {
  const r = Math.hypot(x, z);
  if (r < RUGGED.near || r > RUGGED.far) return 0;
  const angle = ((Math.atan2(z, x) * 180) / Math.PI + 360) % 360;
  const inside = smoothstep(angle, RUGGED.from, RUGGED.from + 10) * (1 - smoothstep(angle, RUGGED.to - 10, RUGGED.to));
  const radial = smoothstep(r, RUGGED.near, RUGGED.near + 50) * (1 - smoothstep(r, RUGGED.far - 30, RUGGED.far));
  const road = smoothstep(Math.abs(r - outerRadius(Math.atan2(z, x))), 14, 50);
  return inside * radial * road;
}

/** Knolls that raise the outland hill into a ridge with a crest, and shoulders to either side of it. */
export const RUGGED_HILLS = [
  { x: -905, z: -212, radius: 40, height: 14 },
  { x: -880, z: -128, radius: 32, height: 11 },
  { x: -955, z: -285, radius: 34, height: 16 },
  { x: -945, z: -130, radius: 30, height: 13 },
];

export const ROUGH = (() => {
  const start = OUTER_ROAD.nearest(-805, -125).sample;
  const end = OUTER_ROAD.nearest(-722, -372).sample;
  const base = createPath([
    [start.x, start.z],
    [-830, -138],
    [-852, -150],
    [-872, -168],
    [-890, -190],
    [-907, -214],
    [-898, -240],
    [-880, -262],
    [-866, -284],
    [-846, -300],
    [-818, -318],
    [-790, -338],
    [-760, -356],
    [end.x, end.z],
  ]);
  // Where it winds from side to side among boulders, swinging `amplitude` either way over every
  // `wavelength`: gently enough to steer round at a crawl. The boulders stand on the middle line
  // where it swings furthest from it, so there is always a clear way past each on one side.
  const winding = {
    amplitude: 3.7,
    wavelength: 28,
    zones: [
      { from: 84, to: 112 },
      { from: 258, to: 314 },
    ],
  };
  const swing = s => {
    const zone = winding.zones.find(z => s >= z.from && s <= z.to);
    return zone ? winding.amplitude * Math.sin(((s - zone.from) / winding.wavelength) * Math.PI * 2) : 0;
  };
  const points = [];
  for (let s = 0; s < base.length; s += 14) {
    const zone = winding.zones.find(z => s > z.from - 14 && s < z.to + 14);
    // Twice as often where it winds, to catch the swings.
    for (const along of zone ? [s, s + 7] : [s]) {
      const p = base.offset(Math.min(along, base.length), swing(along));
      points.push([p.x, p.z]);
    }
  }
  points.push([end.x, end.z]);
  const path = createPath(points);
  /** How far along the trail the point `s` metres along the middle line is. */
  const along = s => {
    const p = base.at(s);
    return path.nearest(p.x, p.z).s;
  };
  const stretch = (from, to) => ({ from: along(from), to: along(to) });
  const random = createRandom(7731);

  // Rock steps across the climb and the way down: a row of rocks lying across the trail, each a
  // bump in the surface the tyres rest on (see TRACK_ROCKS), a little over wheel height.
  const steps = [68, 124, 190, 240];
  const rocks = steps.flatMap(s =>
    [-2.2, -1.1, 0, 1.1, 2.2].map(side => {
      const p = base.offset(s + (random() - 0.5) * 1.2, side + (random() - 0.5) * 0.3);
      return { x: p.x, z: p.z, r: 1.05 + random() * 0.2, h: 0.36 + random() * 0.14 };
    }),
  );

  // Boulders, which the car goes round. None stands within the trail's drivable width (its
  // half-width and 1.2 m more either side), so nothing can hold the car. Where the trail winds, a
  // boulder flanks the outside of each bend, and a drive-over rock lies on the middle line, which
  // the trail swings clear of, so it still reads as threading between rocks.
  const boulders = [];
  const reach = 2 + 1.2 + 0.4;
  const boulder = (p, size) =>
    boulders.push({ x: p.x, z: p.z, size, rotation: random() * 6.3, tall: 0.85 + random() * 0.4 });
  for (const { from, to } of winding.zones) {
    for (let s = from + winding.wavelength / 4; s <= to; s += winding.wavelength / 2) {
      const size = 1.1 + random() * 0.25;
      boulder(base.offset(s, Math.sign(swing(s)) * (winding.amplitude + reach + size * 1.05)), size);
      const middle = base.at(s);
      rocks.push({ x: middle.x, z: middle.z, r: 1.5, h: 0.4 + random() * 0.1 });
    }
    for (let s = from + 3; s < to; s += 6.5)
      boulder(base.offset(s, (random() < 0.5 ? -1 : 1) * (10 + random() * 3)), 0.9 + random() * 0.9);
  }
  for (let s = 22; s < 214; s += 11 + random() * 8) {
    if (winding.zones.some(z => s > z.from - 8 && s < z.to + 8)) continue;
    const size = 1 + random() * 1.1;
    boulder(base.offset(s, (random() < 0.5 ? -1 : 1) * (reach + size * 1.05 + random() * 2.5)), size);
  }

  // A dry gully the trail dips through, cut across the slope below the boulders: it runs from
  // high ground on one side, fading out, to the lower side, where it opens out.
  const crossing = path.at(338);
  const gullyAt = (side, shift = 0) => [
    crossing.x - crossing.dz * side + crossing.dx * shift,
    crossing.z + crossing.dx * side + crossing.dz * shift,
  ];
  const gully = {
    path: createPath([gullyAt(-50, -3), gullyAt(-26, 4), gullyAt(0, 0), gullyAt(18, -3), gullyAt(28, 1)]),
    halfWidth: 6.5,
    depth: 3,
  };

  // The lookout: the summit of the hill, a few metres off the trail where it comes over the
  // crest, levelled off at the top (see the terrain). A cairn stands on the very top and a bench
  // a little way down from it on the trail's side, facing out over the outlands.
  const top = { x: -916, z: -222 };
  const view = Math.atan2(300, -80);
  const lookout = {
    x: top.x,
    z: top.z,
    view,
    cairn: { x: top.x, z: top.z },
    bench: { x: top.x + Math.sin(view) * 3.2, z: top.z + Math.cos(view) * 3.2, rotation: view },
    /** How far the level top reaches, and how far it eases off beyond that. */
    radius: 4.5,
    falloff: 5,
  };

  return {
    base,
    winding,
    swing,
    points,
    path,
    steps,
    rocks,
    boulders,
    gully,
    lookout,
    /** Stretches of the trail, by distance along it, with ruts dug deep in them and with the slope across it. */
    ruts: [stretch(16, 62), { from: path.length - 44, to: path.length - 8 }],
    lean: { ...stretch(212, 252), slope: 0.28 },
  };
})();

/** How deep the dry gully is cut at a point: down to nothing at its ends and well to the sides. */
export function gullyDepth(x, z) {
  const { path, halfWidth, depth } = ROUGH.gully;
  if (!path.isNear(x, z, halfWidth)) return 0;
  const { distance, s } = path.nearest(x, z);
  const t = s / path.length;
  return depth * (1 - smoothstep(distance, 1.8, halfWidth)) * smoothstep(t, 0, 0.3) * (1 - smoothstep(t, 0.85, 1));
}

/** Mountain stream: from the waterfall pool, under the bridge, into the lake. */
export const CREEK = createPath(
  [
    [224, -60],
    [210, -55],
    [196, -57],
    [184, -53],
    [172, -56],
    [160, -53],
    [146, -54],
  ],
  { spacing: 0.75 },
);
export const CREEK_HALF_WIDTH = 2.2;

export const WATERFALL = { x: 226, z: -60, poolRadius: 9, height: 15 };

/** A brook from a spring at the foot of the northern hills, across the trail at a ford and into the lake. */
export const BROOK = createPath(
  [
    [47, -192],
    [51, -172],
    [55, -154],
    [59, -134],
    [63, -115],
    [69, -101],
    [74, -89],
  ],
  { spacing: 0.75 },
);
export const BROOK_HALF_WIDTH = 1.8;
export const SPRING = { x: 47, z: -192, radius: 3.2 };

const oxbowPath = createPath([
  [60, 136],
  [52, 142],
  [45.5, 148],
  [39, 155],
  [32, 162],
  [24, 167],
  [15, 170],
]);
const OXBOW_FORD = 19;
/**
 * An oxbow in the hollow south of the trail: a curving arm of still water, left behind where a
 * river once looped. `halfWidth(s)` is how far the water reaches either side of its middle,
 * `s` metres along it from the north-eastern end, and `depth(s)` how deep it is along its
 * middle. It is widest and deepest at the ford, where it comes up to a car's doors, and
 * shallows off towards its ends; past them `halfWidth` is below nothing and the ground is dry.
 */
export const OXBOW = {
  path: oxbowPath,
  /** Where the oxbow track fords it, and the way across from its north-western bank. */
  ford: (() => {
    const p = oxbowPath.at(OXBOW_FORD);
    return { s: OXBOW_FORD, x: p.x, z: p.z, dx: p.dz, dz: -p.dx };
  })(),
  halfWidth(s) {
    const ford = 1 - smoothstep(Math.abs(s - OXBOW_FORD), 3, 14);
    const ends = smoothstep(Math.min(s, oxbowPath.length - s), 0, 14);
    return (lerp(5.5, 8, ford) + 2) * ends - 2;
  },
  depth(s) {
    const ford = 1 - smoothstep(Math.abs(s - OXBOW_FORD), 2, 12);
    return lerp(0.66, 0.78, ford) * smoothstep(Math.min(s, oxbowPath.length - s), 2, 16);
  },
};

/** A point `t` metres across the oxbow at the ford, from its middle towards the south-eastern bank. */
function acrossOxbow(t) {
  const { x, z, dx, dz } = OXBOW.ford;
  return [x + dx * t, z + dz * t];
}

/** A narrow dirt spur from the trail down to the lakeside campsite. */
export const CAMP_TRAIL = createPath([
  [-24, 97],
  [-12, 70],
  [6, 40],
  [22, 12],
  [33, -12],
]);

export const CAMP = { x: 36, z: -17, heading: headingOf(0.55, -0.83) };

/** The farm, and its paddock and its wheat in the farm's own frame (X along the barn row, Z towards the field). */
export const FARM = {
  x: -76,
  z: 14,
  rotation: 0.45,
  paddock: { x0: -20, x1: -4, z0: 7, z1: 21 },
  wheat: { x0: 6, x1: 26.4, z0: 9, z1: 27 },
};

/** True in one of the crop fields, the farm's or the upland farm's, or within `margin` metres of one. */
let cropPlots = null;
export function inCrop(x, z, margin = 0) {
  cropPlots ??= [[FARM.wheat, FARM], ...Object.values(FIELD_PLOTS).map(plot => [plot, FIELDS])].map(
    ([plot, { x, z, rotation }]) => ({ plot, x, z, cos: Math.cos(rotation), sin: Math.sin(rotation) }),
  );
  for (const { plot, x: ox, z: oz, cos, sin } of cropPlots) {
    const [dx, dz] = [x - ox, z - oz];
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (lx > plot.x0 - margin && lx < plot.x1 + margin && lz > plot.z0 - margin && lz < plot.z1 + margin) return true;
  }
  return false;
}

/** A point given in the farm's own frame. */
const farmPoint = localFrame(FARM.x, FARM.z, FARM.rotation);

/**
 * A deep mud hole where the lane between the paddock and the wheat field runs out into the
 * meadow below the farm. A car that drives into its soft middle, `bog` metres round, gets
 * stuck, and the farm's tractor, parked below the paddock, comes to pull it out.
 */
export const MUD_HOLE = {
  ...farmPoint(0.5, 48),
  radius: 5.5,
  bog: 3.4,
  tractor: { ...farmPoint(-12, 27.5), heading: FARM.rotation - Math.PI / 2 },
};

/** A fire lookout tower on top of the southern knoll. */
export const TOWER = { x: 101, z: 196 };

export const WINDMILL = { x: MESA.x, z: MESA.z };

/** A small white chapel on top of the eastern knoll, facing down into the valley. */
export const CHAPEL = { x: 245, z: 144, rotation: Math.atan2(-245, -144) };

/** A helipad on the flat-topped hill, behind the windmill. `heading` is the way the helicopter faces. */
export const HELIPAD = { x: -287, z: 37, heading: 0.9 };

/** Masarykova chata, the mountain hut on the summit, facing down into the valley. */
export const CHATA = { x: 138, z: -198, rotation: Math.atan2(-138, 198) };

/**
 * Banks eased back so that a car can drive up them: beyond `radius` metres of level ground round
 * a point, the ground rises no more steeply than `grade` (rise over run), out to `reach` metres.
 * The hut's yard is cut level into the hillside, which left a wall of earth behind it that no
 * car could climb; eased, it is a slope up onto the hill behind the hut.
 */
export const EASED_BANKS = [{ x: CHATA.x, z: CHATA.z, radius: 15, grade: 0.6, reach: 80 }];

/** Small concrete pillboxes from 1938 (řopíky) in a line along the northern ridge. */
export const BUNKERS = [
  { x: 64, z: -244 },
  { x: 24, z: -252 },
  { x: -18, z: -244 },
];

/** A boathouse and a jetty on the south shore of the lake. The jetty is wide enough to drive onto. */
export const JETTY = { x: 84, z: 2, heading: headingOf(0, -1), length: 24, width: 5 };

/**
 * A branch railway. It starts at a buffer stop by a halt inside the trail loop
 * (s = 0), crosses the trail at a level crossing and climbs a cutting into a
 * tunnel in the northern hills.
 */
export const RAILWAY = createPath([
  [-17, -46],
  [-20, -72],
  [-24, -98],
  [-29, -124],
  [-36, -150],
  [-45, -174],
  [-56, -198],
  [-67, -220],
]);
/** How steeply the line climbs from the level crossing to the tunnel. */
export const RAIL_GRADE = 0.035;
/** The halt's platform runs beside the line between these distances, on its west side. */
export const HALT = { from: 5, to: 33, side: -1 };

export const CABIN = { x: -62, z: 112, rotation: 0.35 };

/** A small upland farm where the fields track ends: a timber cottage and an open shed. */
export const FARMSTEAD = { x: 236, z: 312, rotation: FIELDS.rotation };

function nearestRoadSample(x, z) {
  return ROAD.nearest(x, z).sample;
}

/** Where `path` comes closest to `other`: its sample there, how far along `other` that is, and how far apart. */
function closestApproach(path, other) {
  let best = { distance: Infinity };
  for (const sample of path.samples) {
    const { distance, s } = other.nearest(sample.x, sample.z);
    if (distance < best.distance) best = { sample, along: s, distance };
  }
  return best;
}

function fromRoad(x, z, ...points) {
  const start = nearestRoadSample(x, z);
  return [[start.x, start.z], ...points];
}

/** Points for a track that leaves the outer road where it passes closest to the first of them. */
function fromOuterRoad(...points) {
  const start = OUTER_ROAD.nearest(...points[0]).sample;
  return [[start.x, start.z], ...points];
}

/** Points for a track that leaves the ring road where it passes closest to the first of them. */
function fromRingRoad(...points) {
  const start = RING_ROAD.nearest(...points[0]).sample;
  return [[start.x, start.z], ...points];
}

/**
 * An orchard of apple and pear trees on the gentle slope inside the ring road in the south-west,
 * in six rows with lanes 9 m wide between them, wide enough to drive up, and a headland across
 * the top to turn round on. In its own frame the road is towards +Z, the rows run along Z and
 * the track comes up the middle lane. The fruit stall stands beside the track at the foot,
 * facing it, and the beehives along the side. Each tree is { x, z, scale, rotation, fruit }.
 */
export const ORCHARD = (() => {
  const [x, z] = [-282, 424];
  const road = RING_ROAD.nearest(x, z).sample;
  const rotation = Math.atan2(road.x - x, road.z - z);
  const local = localFrame(x, z, rotation);
  const random = createRandom(4441);
  const rows = [-22.5, -13.5, -4.5, 4.5, 13.5, 22.5];
  const trees = [];
  for (const lx of rows) {
    for (let lz = -24; lz <= 18; lz += 7) {
      // Pears in the two outer rows, apples in the rest.
      const fruit = Math.abs(lx) > 20 ? 'pear' : 'apple';
      const spot = local(lx + (random() - 0.5) * 0.5, lz + (random() - 0.5) * 0.5);
      trees.push({ ...spot, scale: 0.85 + random() * 0.3, rotation: random() * Math.PI * 2, fruit });
    }
  }
  // A ladder against a tree in the second row, along the row so it is out of the lanes.
  const ladder = { row: 13.5, lz: 4 };
  return {
    x,
    z,
    rotation,
    rows,
    trees,
    ladder: { ...local(ladder.row, ladder.lz + 1.25), tree: local(ladder.row, ladder.lz) },
    stall: { ...local(4.6, 27), rotation: rotation - Math.PI / 2 },
    hives: [-14, -10.5, -7, -3.5].map(lz => ({ ...local(27.5, lz), rotation: rotation - Math.PI / 2 })),
    crates: [-13.5, 13.5, -22.5].map(lx => local(lx, 23.5)),
    /** Half the size of the ground it covers, in its frame, and how far the woods keep back. */
    half: [27, 30],
    margin: 6,
  };
})();

/** True in the orchard, or within `margin` more of it. */
export function inOrchard(x, z, margin = ORCHARD.margin) {
  const [dx, dz] = [x - ORCHARD.x, z - ORCHARD.z];
  const [cos, sin] = [Math.cos(ORCHARD.rotation), Math.sin(ORCHARD.rotation)];
  const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos];
  return Math.abs(lx) < ORCHARD.half[0] + margin && Math.abs(lz) < ORCHARD.half[1] + margin;
}

// --- The fishing hut ----------------------------------------------------------------

/**
 * A fishing hut on stilts on the bank of the south-west river, where it swings in closest to the
 * centre and the water lies wide and still. It faces the river (its own +Z), with a jetty out
 * over the water in front of it, a bench to one side, a rowing boat pulled up on the bank on the
 * other, and a fishing rod leaning on its rail. Its own short track comes in from the outer
 * road. Things are given in its frame: `lx` across and `lz` out of its front.
 */
export const FISHING = (() => {
  const river = RIVERS[0];
  const bend = river.path.samples.reduce((a, p) => (Math.hypot(p.x, p.z) < Math.hypot(a.x, a.z) ? p : a)).s;
  river.sites.push({ s: bend, kind: 'pool', halfWidth: 6.2, depth: 1.1, hold: 14 });
  // On the side of the river nearer the outer road.
  const out = [river.path.offset(bend, 15), river.path.offset(bend, -15)];
  const bank = Math.hypot(out[0].x, out[0].z) > Math.hypot(out[1].x, out[1].z) ? out[0] : out[1];
  const water = river.path.at(bend);
  const rotation = Math.atan2(water.x - bank.x, water.z - bank.z);
  const local = localFrame(bank.x, bank.z, rotation);
  return {
    x: bank.x,
    z: bank.z,
    rotation,
    /** The jetty runs out from `from` to `to` in front of the hut, `width` across. */
    jetty: { from: 2.2, to: 11, width: 2, lx: 1.4 },
    bench: { ...local(-4.2, 2.6), rotation },
    boat: { ...local(5.4, 4.6), rotation: rotation + 0.3 },
    track: [local(-9, -90), local(-8, -50), local(-7, -22), local(-6.4, -6), local(-6.2, 3)].map(p => [p.x, p.z]),
  };
})();

// --- Places to discover ------------------------------------------------------------------
// Three places off the beaten track, each at the end of a track of its own: a plane that came
// down in a meadow long ago, an old mine in a hillside in the woods, and a logging camp in a
// glade. Each is laid out in a frame of its own, with local +Z towards the road the track
// leaves from, as the orchard is.

/**
 * A small plane that slid into a gentle meadow in the south-east uplands, downhill and nose
 * first, with a long scar of torn earth behind it. In its frame the plane lies along Z with the
 * nose to +Z, its torn-off left wing (local -X) a little way back and the track coming in from
 * the right and behind.
 */
export const CRASH = (() => {
  const [x, z] = [314, 608];
  // Downhill, the way the plane slid.
  const rotation = 0.87;
  const local = localFrame(x, z, rotation);
  const points = list => list.map(([lx, lz]) => Object.values(local(lx, lz)));
  return {
    x,
    z,
    rotation,
    /** The furrow it cut, from where it first touched down to the tail, a little crooked. */
    scar: createPath(
      points([
        [0.4, -4],
        [0.1, -12],
        [-1.4, -23],
        [-2.8, -34],
        [-2.4, -46],
      ]),
      { spacing: 2 },
    ),
    wing: { ...local(-9, -14), rotation: rotation + 0.55 },
    wheel: local(3.6, -17.5),
    /** Where the scattered panels lie, each with its own turn. */
    panels: [
      [2.8, -9, 0.4],
      [-3.4, -22, 2.1],
      [4.4, -27, 5.2],
      [-1, -39, 3.3],
    ].map(([lx, lz, turn]) => ({ ...local(lx, lz), rotation: rotation + turn })),
    /** The ground the scenery keeps off: round the plane and its scar. */
    clearing: { ...local(-1, -20), r: 34 },
  };
})();

/**
 * An old mine: a timber-framed adit dug into the foot of a hill in the woods in the north, boarded
 * up a metre inside, with rails running out of it past two ore carts to a spoil heap, a
 * small headframe, a tin-roofed shed and a lamp on a post. The ground is built up behind the
 * mouth with a hill of its own, so the adit goes into the hillside.
 */
export const MINE = (() => {
  const [x, z] = [-240, -632];
  const road = RING_ROAD.nearest(x, z).sample;
  const rotation = Math.atan2(road.x - x, road.z - z);
  const local = localFrame(x, z, rotation);
  return {
    x,
    z,
    rotation,
    hill: { ...local(0, -14), radius: 12, height: 15 },
    /** The level yard in front of the mouth. */
    yard: local(0, 3),
    /** The rails run straight out from the mouth for this far, with the carts at these distances. */
    railLength: 15,
    carts: [5.2, 9],
    spoil: { ...local(-10.5, 14), radius: 5 },
    headframe: { ...local(11.5, 5), rotation: rotation - Math.PI / 2 },
    shed: { ...local(-12, 1), rotation: rotation + Math.PI / 2 },
    lamp: local(2.9, 3.2),
    clearing: { ...local(0, 5), r: 23 },
  };
})();

/**
 * A logging camp in a glade at the edge of the woods in the west-south-west: stacks of felled
 * logs, an old skidder, a sawmill shed with a round saw and a stack of planks, a small cabin,
 * stumps all round the glade and an axe in a chopping block. In its frame +Z is towards the
 * outer road the track comes in from.
 */
export const LOGGING = (() => {
  const [x, z] = [-722, 190];
  const road = OUTER_ROAD.nearest(x, z).sample;
  const rotation = Math.atan2(road.x - x, road.z - z);
  const local = localFrame(x, z, rotation);
  const random = createRandom(4493);
  // The stumps stand all round the edge of the glade, and a few nearer in.
  const stumps = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + random() * 0.3;
    const r = 18 + random() * 8;
    stumps.push({
      ...local(Math.cos(a) * r * 1.15, -2 + Math.sin(a) * r),
      scale: 0.8 + random() * 0.6,
      rotation: random() * Math.PI * 2,
    });
  }
  for (const [lx, lz] of [
    [6.5, -1],
    [-6, 11],
    [8.5, 12.5],
  ]) {
    stumps.push({ ...local(lx, lz), scale: 0.7 + random() * 0.4, rotation: random() * Math.PI * 2 });
  }
  return {
    x,
    z,
    rotation,
    stumps,
    cabin: { ...local(-10, -13), rotation },
    sawmill: { ...local(11.5, -10), rotation },
    planks: { ...local(19.5, -7), rotation: rotation + Math.PI / 2 + 0.06 },
    skidder: { ...local(-10, 5), rotation: rotation + 0.5 },
    /** Stacks of logs, each in its own frame with the logs along its X. */
    stacks: [
      { ...local(12.5, 5.5), rotation: rotation + 0.04, logs: 5 },
      { ...local(-17, -3), rotation: rotation + Math.PI / 2 + 0.15, logs: 4 },
      { ...local(2, -19.5), rotation: rotation - 0.06, logs: 4 },
    ],
    block: { ...local(-6.2, -10.4), rotation },
    clearing: { ...local(0, -2), r: 27 },
  };
})();

/** Ground the scenery keeps off, as circles: round each place to discover. */
export const DISCOVERY_CLEARINGS = [CRASH.clearing, MINE.clearing, LOGGING.clearing];

/** True in the clearing round one of the places to discover, or within `margin` more of it. */
export function inDiscovery(x, z, margin = 0) {
  return DISCOVERY_CLEARINGS.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + margin) ** 2);
}

/**
 * Ground worn bare or covered over: `color` replaces the meadow's out to `r`, fading out over
 * the `soft` metres after that, and the grass stops growing on it.
 */
export const WORN_GROUND = [
  { ...LOGGING.clearing, r: 13, soft: 9, color: '#8c6d47' },
  { ...MINE.yard, r: 8, soft: 6, color: '#8d897d' },
  // The forest lodge's yard, worn to gravel where the road comes into it and the pickup stands.
  { x: FOREST.lodge.x, z: FOREST.lodge.z, r: 14.5, soft: 5, color: '#b3a383' },
];

/**
 * Narrow side tracks: two dirt ruts with grass between, or a footpath along the shore. `grade`,
 * where given, is the steepest they climb, and `window` how far either way the lie of the land
 * is smoothed along them (14 m unless given).
 */
export const TRACKS = [
  // It keeps four metres clear of the corner of the paddock's fence.
  { id: 'farm', ruts: true, path: createPath(fromRoad(-118, 52, [-104, 38], [-93.5, 25.5], [-80, 18])) },
  {
    // Down into the hollow, through the oxbow at the ford and round to the tower track. It is
    // levelled before the tower track, so it meets that track as it is, and keeps close to the
    // lie of the land, so it goes down to the water rather than out over it.
    id: 'oxbow',
    ruts: true,
    grade: 0.2,
    window: 9,
    path: createPath(
      fromRoad(
        22,
        109,
        [26, 121],
        [32, 132],
        acrossOxbow(-9),
        acrossOxbow(0),
        acrossOxbow(9),
        [60, 156],
        [66, 149],
        [70, 139],
        [73, 127],
      ),
    ),
  },
  {
    // From the farmyard down the lane between the paddock and the wheat field, into the mud hole.
    id: 'lane',
    ruts: true,
    path: createPath([
      [-80, 18],
      ...[
        [-1, 5],
        [0.8, 12],
        [1, 20],
        [0.7, 28],
        [0.5, 38],
        [0.5, 48],
      ].map(([lx, lz]) => Object.values(farmPoint(lx, lz))),
    ]),
  },
  {
    id: 'tower',
    ruts: true,
    path: createPath(fromRoad(64, 108, [74, 128], [86, 150], [96, 170], [100, 186])),
  },
  {
    // Off the west road, up onto the flat-topped hill.
    id: 'windmill',
    ruts: true,
    path: createPath([
      [-212, -17],
      [-224, 0],
      [-238, 15],
      [-251, 25],
    ]),
  },
  {
    id: 'chata',
    ruts: true,
    // Up the hillside on a long diagonal, then a hairpin back to the hut.
    path: createPath(fromRoad(128, -118, [158, -138], [182, -156], [194, -170], [188, -182], [168, -190], [152, -194])),
  },
  {
    // Up the long north-west slope and round three hairpins to the summit.
    id: 'summit',
    ruts: true,
    path: createPath(
      fromRoad(
        -178,
        -34,
        [-205, -72],
        [-238, -110],
        [-268, -145],
        [-300, -165],
        [-322, -188],
        [-318, -210],
        [-290, -214],
        [-262, -218],
        [-246, -232],
        [-258, -250],
        [-286, -258],
        [-314, -268],
        [-332, -286],
        [-326, -306],
        [-306, -312],
        [-300, -320],
      ),
    ),
  },
  {
    // Past the chapel and up onto the farmland in the south-east.
    id: 'fields',
    ruts: true,
    path: createPath(
      fromRoad(
        112,
        80,
        [148, 100],
        [178, 128],
        [192, 160],
        [214, 180],
        [238, 190],
        [230, 214],
        [218, 240],
        [228, 272],
        [244, 298],
      ),
    ),
  },
  {
    // Up the brook's west bank to the spring, over a stretch of rocks on the way.
    id: 'spring',
    ruts: true,
    path: createPath(fromRoad(52, -112, [46, -128], [42, -145], [41, -162], [43, -178])),
  },
  {
    id: 'shore',
    ruts: false,
    path: createPath([[33, -12], [46, -5], [60, 4], [74, 13], [90, 11], [104, 9], [117, 22], ...fromRoad(128, 40)]),
  },
  {
    // Off the outer road, then round the rocky hill and over its rocks to the top.
    id: 'rockhill',
    ruts: true,
    grade: 0.22,
    path: createPath(roundAndUp(ROCK_HILL, outerPoint(354))),
  },
  {
    // Off the ring road to the fruit stall, and on up the middle lane of the orchard.
    id: 'orchard',
    ruts: true,
    path: createPath(
      fromRingRoad(
        ...[38, 26, 12, -4, -20].map(lz => Object.values(localFrame(ORCHARD.x, ORCHARD.z, ORCHARD.rotation)(0, lz))),
      ),
    ),
  },
  // Off the outer road into each farm's yard.
  ...FARMS.map(({ id, x, z, gate }) => ({
    id: `farm-${id}`,
    ruts: true,
    path: createPath(fromOuterRoad([gate.x, gate.z], [x, z])),
  })),
  {
    // Off the outer road and down the slope at the head of the fjord to the village.
    id: 'fjord',
    ruts: true,
    grade: 0.14,
    path: createPath(fromOuterRoad(...FJORD_VILLAGE.road)),
  },
  {
    // Off the outer road into the desert, over the dunes and through the canyon to the oasis. The
    // desert clears the ground round it itself, so the scenery outside isn't placed round it (see
    // PLACED_TRACKS in scenery.js).
    id: 'desert',
    ruts: true,
    desert: true,
    grade: 0.16,
    path: createPath(fromOuterRoad(...DESERT.track.map(({ x, z }) => [x, z]))),
  },
  {
    // Over the ridge in the west-north-west to the lookout and down to the outer road again.
    id: 'rough',
    ruts: true,
    grade: 0.5,
    window: 2,
    path: ROUGH.path,
  },
  // --- Tracks to the rivers' crossings ---
  {
    // Off the outer road, in over the winter river on a log bridge, round a field inside its
    // loop and back out through a ford.
    id: 'winter-log',
    ruts: true,
    path: createPath(
      fromOuterRoad(
        polar(319.5, 790),
        polar(319.2, 758),
        polar(318.6, 722),
        polar(315.5, 706),
        polar(312, 716),
        polar(310.4, 745),
        polar(309.4, 780),
        outerPoint(308.8),
      ),
    ),
  },
  {
    // Off the ring road across the meadow to the plane in the south-east, ending beside it.
    id: 'crash',
    ruts: true,
    path: createPath(
      fromRingRoad(
        ...[
          [26, -42],
          [18, -22],
          [13, -8],
        ].map(([lx, lz]) => Object.values(localFrame(CRASH.x, CRASH.z, CRASH.rotation)(lx, lz))),
      ),
    ),
  },
  {
    // Off the outer road and down to a ford over the eastern river, ending in the field beyond it.
    id: 'east-ford',
    ruts: true,
    path: createPath(fromOuterRoad(polar(23.4, 830), polar(23.1, 805), polar(22.8, 782), polar(22.6, 758))),
  },
  {
    // Off the outer road to the fishing hut on the bank of the south-west river.
    id: 'fishing',
    ruts: true,
    path: createPath(fromOuterRoad(...FISHING.track)),
  },
  {
    // Off the ring road up through the woods to the yard in front of the mine.
    id: 'mine',
    ruts: true,
    grade: 0.15,
    path: createPath(
      fromRingRoad(
        ...[
          [3, 50],
          [1, 32],
          [2, 19],
        ].map(([lx, lz]) => Object.values(localFrame(MINE.x, MINE.z, MINE.rotation)(lx, lz))),
      ),
    ),
  },
  {
    // Off the outer road along the edge of the woods into the glade.
    id: 'logging',
    ruts: true,
    grade: 0.12,
    path: createPath(
      fromOuterRoad(
        ...[
          [3, 62],
          [2, 36],
          [3, 14],
        ].map(([lx, lz]) => Object.values(localFrame(LOGGING.x, LOGGING.z, LOGGING.rotation)(lx, lz))),
      ),
    ),
  },
  // The lakeland's tracks (see LAKELAND). `land` marks them as laid with it, after the valley.
  { id: 'lakeshore', ruts: true, land: true, grade: 0.12, path: createPath(LAKELAND.tracks.shore) },
  { id: 'gorge', ruts: true, land: true, grade: 0.16, window: 8, path: createPath(LAKELAND.tracks.gorge) },
  { id: 'ravine', ruts: true, land: true, grade: 0.12, width: 2.6, path: createPath(LAKELAND.tracks.ravine) },
  { id: 'crag', ruts: true, land: true, grade: 0.14, path: createPath(LAKELAND.tracks.climb) },
  { id: 'castle', ruts: true, land: true, grade: 0.13, width: 2.6, path: createPath(LAKELAND.tracks.mount) },
  // The rock town's tracks (see ROCKTOWN), laid with it after the lakeland (`laid`). The hard trail
  // climbs as steeply as a track can, and more at its pitches (see ROCKTOWN.pitches).
  { id: 'rock-loop', ruts: true, laid: 'rocktown', grade: 0.12, width: 3.4, path: ROCKTOWN.paths.loop },
  { id: 'rock-top', ruts: true, laid: 'rocktown', grade: 0.15, path: ROCKTOWN.paths.top },
  { id: 'rock-castle', ruts: true, laid: 'rocktown', grade: 0.13, width: 3.2, path: ROCKTOWN.paths.mount },
  { id: 'crawl', ruts: true, laid: 'rocktown', grade: 0.32, width: 2.4, path: ROCKTOWN.paths.crawl },
  // The foothills' tracks (see FOOTHILLS), laid with it after the rock town (`laid`): down to the mill
  // and through its ford, round the fish ponds' banks, up the hill in the middle, up into the quarry,
  // and along the disused branch of the railway.
  { id: 'foot-mill', ruts: true, laid: 'foothills', grade: 0.1, width: 3, path: FOOTHILLS.tracks.mill },
  { id: 'foot-ponds', ruts: true, laid: 'foothills', grade: 0.08, width: 3, path: FOOTHILLS.tracks.ponds },
  { id: 'foot-view', ruts: true, laid: 'foothills', grade: 0.12, width: 3, path: FOOTHILLS.tracks.view },
  // Up the side of the knoll on a broad cut, whose banks a car drives over.
  {
    id: 'foot-chateau',
    ruts: true,
    laid: 'foothills',
    grade: 0.14,
    width: 3,
    falloff: 14,
    path: FOOTHILLS.tracks.chateau,
  },
  { id: 'foot-quarry', ruts: true, laid: 'foothills', grade: 0.14, width: 4, path: FOOTHILLS.tracks.quarry },
  { id: 'foot-old-line', ruts: true, laid: 'foothills', grade: 0.05, width: 3.2, path: FOOTHILLS.oldLine },
  // The harbour's and the island's (see HARBOUR and ISLAND), laid with them after the foothills: up to
  // the lookout above the harbour, up the island's cone on loose cinders, and down on to its beach.
  { id: 'harbour-lookout', ruts: true, laid: 'harbour', grade: 0.12, width: 3, path: HARBOUR.lookoutWay },
  { id: 'island-cone', laid: 'island', grade: 0.14, width: 4.2, path: ISLAND.coneWay },
  { id: 'island-beach', laid: 'island', grade: 0.1, width: 3, path: ISLAND.beachWay },
  // The forest's tracks (see FOREST), laid with it after the foothills (`laid`): the easy track round
  // the north of the land, up past the lookout tower, round the bog, down the gorge, along the
  // canal, and the hard trail through the south.
  { id: 'forest-loop', ruts: true, laid: 'forest', grade: 0.1, width: 3.2, path: FOREST.loop },
  { id: 'forest-tower', ruts: true, laid: 'forest', grade: 0.16, width: 3, path: FOREST.tracks.tower },
  { id: 'forest-bog', ruts: true, laid: 'forest', grade: 0.1, width: 3, path: FOREST.tracks.bog },
  { id: 'forest-gorge', ruts: true, laid: 'forest', grade: 0.14, width: 2.8, path: FOREST.tracks.gorge },
  { id: 'forest-towpath', ruts: true, laid: 'forest', grade: 0.15, width: 2.8, path: FOREST.tracks.towpath },
  { id: 'forest-trail', ruts: true, laid: 'forest', grade: 0.2, width: 2.6, path: FOREST.tracks.trail },
  { id: 'gorge-castle', ruts: true, laid: 'gorge', grade: 0.16, width: 3.2, path: GORGE.tracks.castle },
  { id: 'gorge-ferry', ruts: true, laid: 'gorge', grade: 0.15, width: 3, path: GORGE.tracks.ferry },
  { id: 'gorge-shore', ruts: true, laid: 'gorge', grade: 0.12, width: 3.2, path: GORGE.tracks.shore },
  { id: 'gorge-station', ruts: true, laid: 'gorge', grade: 0.15, width: 3, path: GORGE.tracks.station },
  { id: 'gorge-lookout', ruts: true, laid: 'gorge', grade: 0.12, width: 3, path: GORGE.tracks.lookout },
  { id: 'gorge-trail', ruts: true, laid: 'gorge', grade: 0.26, width: 2.6, path: GORGE.tracks.trail },
];

/** The tracks the valley's trees, rocks and grass are kept off: its own, and none laid since (see placing.js). */
export const VALLEY_TRACKS = TRACKS.filter(track => !track.land && !track.laid);

// The northern shore's tracks across the frozen sea (see FROZENSEA), laid with it last (`laid`): up
// from the quay, round the snowfield, up the hill to the lookout, and out over the thick ice.
TRACKS.push(
  { id: 'ice-quay', laid: 'frozensea', grade: 0.08, width: 4, path: FROZENSEA.north.quayRoad },
  { id: 'ice-loop', ruts: true, laid: 'frozensea', grade: 0.09, width: 3.6, path: FROZENSEA.north.loop },
  { id: 'ice-lookout', ruts: true, laid: 'frozensea', grade: 0.13, width: 3.2, path: FROZENSEA.north.lookoutWay },
  { id: 'ice-way', laid: 'frozensea', grade: 0.09, width: 3.4, path: FROZENSEA.north.iceWay },
);

// The mountains' tracks (see MOUNTAINS), laid with them after the foothills (`laid`): across the
// plateau and up round the summit, down into the cirque and round its lake, out to the lookout on
// its rim, and through the mines' valley and back; and the hard trail down into the mines' yard,
// as steep as a track can be.
TRACKS.push(
  { id: 'mtn-summit', ruts: true, laid: 'mountains', grade: 0.14, width: 3.2, path: MOUNTAINS.tracks.summit },
  { id: 'mtn-cirque', ruts: true, laid: 'mountains', grade: 0.14, width: 3, path: MOUNTAINS.tracks.cirque },
  { id: 'mtn-lookout', ruts: true, laid: 'mountains', grade: 0.14, width: 3, path: MOUNTAINS.tracks.lookout },
  { id: 'mtn-mine', ruts: true, laid: 'mountains', grade: 0.15, width: 3.6, path: MOUNTAINS.tracks.mine },
  { id: 'mtn-trail', ruts: true, laid: 'mountains', grade: 0.32, width: 2.6, window: 6, path: MOUNTAINS.tracks.trail },
);
// The beach's tracks (see BEACH), laid with it last of all: out through the first dune on to the sand,
// along behind it to the arch, and up on to the headland.
TRACKS.push(
  { id: 'beach-gap', ruts: true, laid: 'beach', grade: 0.12, width: 3.4, path: BEACH.tracks.gap },
  { id: 'beach-dunes', ruts: true, laid: 'beach', grade: 0.16, width: 3.4, path: BEACH.tracks.dunes },
  { id: 'beach-lighthouse', ruts: true, laid: 'beach', grade: 0.12, width: 3, path: BEACH.tracks.lighthouse },
);

/**
 * Short rough stretches on the side tracks, each laid out by the builder of its `kind` (see
 * landmarks/roughground.js): from `from` to `to` metres along the track `track`, with `half`
 * metres of rough ground either side of its middle (2.6 unless given). `seed` makes it its own.
 * `shape(along, side)`, from 0 to 1, is how much of the ground is bare at a point of it, `along`
 * the track and `side` metres to its right: its outline, which the grass keeps out of. Where
 * `dig(along, side)` is given, that many metres are dug out of the ground there (see terrain.js).
 */
export const ROUGH_GROUND = (() => {
  /** 1 between `a` and `b` along the track, easing to 0 over `ease` metres at either end. */
  const between = (s, a, b, ease) => smoothstep(s, a, a + ease) * (1 - smoothstep(s, b - ease, b));
  // The meadow track washed out: its edge wanders, and it is dug out to a broad hollow.
  const washed = { from: 17, to: 45 };
  const washout = {
    shape: (s, side) =>
      (1 - smoothstep(Math.abs(side) + 0.35 * Math.sin(s * 0.9 + side), 2.9, 3.6)) *
      between(s, washed.from, washed.to, 2),
    dig: (s, side) => 0.5 * (1 - smoothstep(Math.abs(side), 2, 5.5)) * between(s, washed.from, washed.to, 6),
  };
  // A dry stream bed that winds across the track at a slant, dug a little below the ground.
  const middle = 74;
  const line = side => middle + 0.45 * side + 1.6 * Math.sin(side * 0.6 + 0.8);
  const bed = {
    shape: (s, side) => {
      const wide = 4.6 + 0.8 * Math.sin(side * 0.9 + s * 0.3);
      return (1 - smoothstep(Math.abs(s - line(side)), wide - 1.4, wide)) * (1 - smoothstep(Math.abs(side), 3.6, 4.8));
    },
  };
  bed.dig = (s, side) => 0.3 * smoothstep(bed.shape(s, side), 0.05, 0.9);
  return [
    // Logs laid across a wet, muddy patch, on the way in to the logging camp.
    { id: 'corduroy', track: 'logging', kind: 'corduroy', from: 20, to: 42, half: 2.9, seed: 7101 },
    // Low, flat slabs of rock on the long diagonal up the hillside.
    { id: 'rock-garden', track: 'chata', kind: 'garden', from: 38, to: 58, seed: 7102 },
    { id: 'washout', track: 'crash', kind: 'washout', from: 20, to: 42, half: 3.8, seed: 7103, ...washout },
    // A few tilted rock slabs across the track up through the woods to the mine.
    { id: 'rock-steps', track: 'mine', kind: 'steps', from: 14, to: 32, seed: 7104 },
    { id: 'stream-bed', track: 'fishing', kind: 'streambed', from: 62, to: 86, half: 4.8, seed: 7105, ...bed },
    // The forest's hard trail: muddy ruts, roots across it, rocks to crawl over at the top of the
    // steep muddy pitch, a corduroy over a wet hollow, the rocky bottom of the brook's ford,
    // boulders, and more roots, ruts, rocks and logs on the way back.
    ...forestRough(),
    // The gorge's hard trail: rock steps and roots on the way down through the woods, ruts, and the
    // stony bottom of the ford below the power station.
    ...gorgeRough(),
  ].map(entry => {
    const half = entry.half ?? 2.6;
    const { from, to } = entry;
    return {
      half,
      // Unless it has an outline of its own, a stretch is bare a little way beyond the stones and logs.
      shape: (s, side) => (1 - smoothstep(Math.abs(side), half - 0.8, half)) * between(s, from - 1.5, to + 1.5, 1.5),
      ...entry,
      path: TRACKS.find(track => track.id === entry.track).path,
    };
  });
})();

/**
 * The rough stretches of the forest's hard trail, as entries for ROUGH_GROUND: where each lies
 * along the trail, and the ruts' hollows dug into the ground.
 */
function forestRough() {
  const between = (s, a, b, ease) => smoothstep(s, a, a + ease) * (1 - smoothstep(s, b - ease, b));
  /** Two ruts, each a hollow a tyre's width across, with the hump between them left standing. */
  const ruts = (from, to) => ({
    from,
    to,
    half: 3,
    dig: (s, side) =>
      0.22 * Math.exp(-(((Math.abs(side) - 1.05) / 0.45) ** 2)) * between(s, from, to, 4) +
      0.08 * (1 - smoothstep(Math.abs(side), 1.8, 3)) * between(s, from, to, 4),
  });
  return [
    { id: 'forest-ruts', kind: 'washout', seed: 7111, ...ruts(40, 64) },
    { id: 'forest-roots', kind: 'roots', from: 108, to: 128, seed: 7112 },
    { id: 'forest-steps', kind: 'steps', from: 204, to: 222, seed: 7113 },
    { id: 'forest-corduroy', kind: 'corduroy', from: 256, to: 276, half: 2.9, seed: 7114 },
    { id: 'forest-ford', kind: 'streambed', from: 327, to: 345, half: 3.6, seed: 7115 },
    { id: 'forest-boulders', kind: 'garden', from: 432, to: 452, seed: 7116 },
    { id: 'forest-roots-back', kind: 'roots', from: 760, to: 782, seed: 7117 },
    { id: 'forest-ruts-back', kind: 'washout', seed: 7118, ...ruts(900, 926) },
    { id: 'forest-steps-back', kind: 'steps', from: 1180, to: 1198, seed: 7119 },
    { id: 'forest-corduroy-back', kind: 'corduroy', from: 1404, to: 1424, half: 2.9, seed: 7120 },
  ].map(entry => ({ ...entry, track: 'forest-trail', laid: 'forest' }));
}

/**
 * The rough stretches of the gorge's hard trail, as entries for ROUGH_GROUND: steps of rock on the
 * steep way down to the river, the roots of the alders along the gravel bar, the ford's stony
 * bottom, and more rock on the climb up to the power station.
 */
function gorgeRough() {
  const trail = GORGE.tracks.trail;
  const ford = (p => trail.nearest(p.x, p.z).s)(GORGE.riverPath.at(GORGE.fordAt));
  return [
    { id: 'gorge-roots', kind: 'roots', from: 155, to: 176, seed: 7143 },
    { id: 'gorge-steps-low', kind: 'steps', from: 92, to: 104, seed: 7143 },
    { id: 'gorge-ford', kind: 'streambed', from: ford - 9, to: ford + 9, half: 3.6, seed: 7134 },
    { id: 'gorge-steps-up', kind: 'steps', from: ford + 14, to: ford + 24, seed: 7135 },
  ].map(entry => ({ ...entry, track: 'gorge-trail', laid: 'gorge' }));
}

/** True within `margin` metres of the bare ground of the rough stretches on the side tracks. */
export function onRoughGround(x, z, margin = 0) {
  return ROUGH_GROUND.some(({ path, half, shape }) => {
    if (!path.isNear(x, z, half + margin)) return false;
    const { s, side, distance } = path.nearest(x, z);
    if (distance > half + margin) return false;
    const inner = Math.sign(side) * Math.max(0, Math.abs(side) - margin);
    return [s - margin, s, s + margin].some(along => shape(along, inner) > 0.01);
  });
}

/**
 * Where a traveller can be stranded: in a shallow ditch beside a straight stretch of a side
 * track. `aside` is how far from the middle of the track the vehicle's middle stands, `yaw` how far
 * it is turned from lying along the track (nose away from the track, tail towards it) and
 * `radius` the ground kept clear round it. `x`, `z` and `heading` are the vehicle's, and `s`
 * and `side` where it is on the track (`side` 1 to the right of the way the track runs).
 */
export const STRANDED = { aside: 6.6, yaw: 0.35, radius: 7.5 };
export const STRANDED_SPOTS = [
  { track: 'winter-log', s: 203, side: 1 },
  { track: 'fields', s: 41, side: -1 },
  { track: 'fields', s: 272, side: -1 },
  { track: 'farm-horses', s: 47, side: 1 },
  { track: 'orchard', s: 26, side: -1 },
  { track: 'spring', s: 29, side: 1 },
  { track: 'east-ford', s: 41, side: 1 },
  { track: 'winter-log', s: 50, side: 1 },
  { track: 'desert', s: 23, side: -1 },
].map(({ track, s, side }, index) => {
  const { path } = TRACKS.find(t => t.id === track);
  const p = path.offset(s, side * STRANDED.aside);
  const { dx, dz } = path.at(s);
  // Facing back down the track and out over the ditch, so it is pulled out tail first.
  const out = { x: -dz * side, z: dx * side };
  const fx = -dx * Math.cos(STRANDED.yaw) + out.x * Math.sin(STRANDED.yaw);
  const fz = -dz * Math.cos(STRANDED.yaw) + out.z * Math.sin(STRANDED.yaw);
  return { index, track, s, side, x: p.x, z: p.z, heading: headingOf(fx, fz) };
});

/**
 * Lorries stuck nose first in deep snow beside a road, for a car to pull out (see
 * world/stucklorry.js), one entry each: `path` is the road, `x`, `z` and `heading` the lorry's
 * middle and the way its nose faces, into the drift with its back towards the road and some eight
 * metres from its middle, and `s` where it is along the road. It is pulled out onto the road on its
 * own side, so the ground there wants to be broad and level, with a long straight. In the winter
 * it stands off the outer side of the outer road, where the land falls gently away, its back `back`
 * metres from the middle of the road, clear of the snow plough's blade, and turned `yaw` degrees
 * from square to the road, the way the traffic on that side goes.
 */
export const STUCK_LORRIES = [
  (() => {
    const [back, yaw, half] = [8.4, 15, 4.3];
    const s = OUTER_ROAD.nearest(...outerPoint(312)).s;
    const { dx, dz } = OUTER_ROAD.at(s);
    const eye = OUTER_ROAD.offset(s, -back);
    const angle = (yaw * Math.PI) / 180;
    const [fx, fz] = [dz * Math.cos(angle) - dx * Math.sin(angle), -dx * Math.cos(angle) - dz * Math.sin(angle)];
    return {
      id: 'winter',
      path: OUTER_ROAD,
      s,
      x: eye.x + fx * half,
      z: eye.z + fz * half,
      heading: headingOf(fx, fz),
    };
  })(),
  // In the lay-by on the mountains' road, nose first into the drift at its back, turned a little up the road.
  (() => {
    const road = MOUNTAINS.road;
    const { s, side } = MOUNTAINS.layBy;
    const [back, yaw, half] = [8, 10, 4.3];
    const middle = road.at(s);
    const eye = road.offset(s, side * back);
    const [ox, oz] = [(eye.x - middle.x) / back, (eye.z - middle.z) / back];
    const angle = (side * yaw * Math.PI) / 180;
    const [fx, fz] = [ox * Math.cos(angle) - oz * Math.sin(angle), ox * Math.sin(angle) + oz * Math.cos(angle)];
    return { id: 'mountains', path: road, s, x: eye.x + fx * half, z: eye.z + fz * half, heading: headingOf(fx, fz) };
  })(),
];

/**
 * A fin of rock running out from the side of the rocky hill to the arch, as if the arch were a
 * part of it, and on down the other side. Its top is a rough causeway the car can drive along,
 * from where it leaves the track up the hill, over the arch's flat top high above the road,
 * and down across the meadow beyond to the gravel road there. `path` runs along the middle of
 * the top and `width` across it.
 */
export const ROCK_FIN = (() => {
  const { x, z, dx, dz, span, thickness } = ROCK_GATE;
  // `u` metres along the arch's own axis, across the road, towards the hill, and `v` along the road.
  const across = (u, v = 0) => [x + dz * u + dx * v, z - dx * u + dz * v];
  const track = TRACKS.find(t => t.id === 'rockhill').path;
  const leaves = track.nearest(...across(118));
  // Over the arch it goes on down the other side, curving across the meadow to the edge of
  // the gravel road out to the upland road.
  const road = CONNECTORS.find(connector => connector.id === 'north').path;
  const lands = road.nearest(...across(-152, -58));
  const edge = road.offset(lands.sample.s, Math.sign(lands.side) * (GRAVEL_HALF_WIDTH + 0.5));
  const path = createPath([
    [leaves.sample.x, leaves.sample.z],
    across(96, 3),
    across(62, 4),
    across(34, 1),
    across(16),
    across(-17),
    across(-30, -2.5),
    across(-62, -14),
    across(-100, -33),
    across(-132, -48),
    [edge.x, edge.z],
  ]);
  const foot = span / 2 + thickness;
  const at = u => path.nearest(...across(u)).sample.s;
  // `arch` and `archEnd` are how far along it the arch's near and far feet are.
  return { path, width: 7.5, arch: at(foot), archEnd: at(-foot) };
})();

/**
 * A small airfield on the eastern plateau, between the upland road and the fence. The
 * runway runs north to south along X = `x`; planes take off to the north and land to
 * the south. `apron` is where they park, joined to the runway by a taxiway at `taxiZ`.
 */
export const AIRFIELD = {
  x: 598,
  z0: 0,
  z1: 232,
  width: 16,
  apron: { x0: 528, x1: 586, z0: 150, z1: 206 },
  taxiZ: 196,
  hangar: { x: 514, z: 160 },
  tower: { x: 554, z: 132 },
  /** The levelled ground round it all. */
  ground: { x0: 500, x1: 612, z0: -8, z1: 240 },
};

/** The ground under the runway, the taxiway and the apron is levelled to one height. */
export function onAirfield(x, z, margin = 0) {
  const { apron } = AIRFIELD;
  const runway =
    Math.abs(x - AIRFIELD.x) < AIRFIELD.width / 2 + margin && z > AIRFIELD.z0 - margin && z < AIRFIELD.z1 + margin;
  const parking = x > apron.x0 - margin && x < apron.x1 + margin && z > apron.z0 - margin && z < apron.z1 + margin;
  const taxiway = x > apron.x1 - 1 && x < AIRFIELD.x && Math.abs(z - AIRFIELD.taxiZ) < 5 + margin;
  return runway || parking || taxiway;
}

/**
 * Kryštof, the yellow air ambulance: its pad beside the airfield, how often it flies, and
 * the way it goes. Out along the outer road and under the rock arch, round the north, in
 * over the village at the head of the fjord and low along the water, up over the hills and
 * home round the south. `above` is how high it flies over the highest ground or water
 * within `reach` metres.
 */
export const KRYSTOF = (() => {
  const gate = OUTER_ROAD.nearest(ROCK_GATE.x, ROCK_GATE.z).s;
  const road = (along, above) => {
    const { x, z } = OUTER_ROAD.at(gate + along);
    return { x, z, above };
  };
  const at = (degrees, r, above, reach = 150) => ({ ...spot(degrees, r), above, reach });
  return {
    pad: { x: 540, z: 224, heading: Math.PI / 2 },
    every: 210,
    route: [
      at(8, 690, 40),
      road(170, 16),
      road(70, 9),
      road(0, 7),
      road(-70, 9),
      road(-170, 18),
      at(300, 790, 45),
      at(272, 820, 50),
      at(250, 790, 45),
      at(236, 760, 40),
      at(228, 860, 22, 0),
      at(227.5, 925, 12, 0),
      at(226.5, 1005, 10, 0),
      at(225.4, 1100, 10, 0),
      at(225, 1170, 14, 0),
      at(221, 1120, 45, 200),
      at(212, 880, 55),
      at(195, 600, 60),
      at(130, 470, 60),
      at(45, 520, 45),
    ],
  };
})();

/**
 * Paved roads up from the valley trail to the upland road, one to the east and one to
 * the west, and a short one from the upland road to the airfield.
 */
export const LINKS = [
  {
    // Up the steep eastern side of the valley, past the waterfall.
    id: 'east',
    grade: 0.15,
    path: createPath(
      fromRoad(
        180,
        -80,
        [198, -110],
        [214, -146],
        [244, -172],
        [290, -180],
        [340, -172],
        [392, -160],
        [442, -150],
        [482, -143],
        ringPoint(-15.5),
      ),
    ),
  },
  {
    id: 'west',
    grade: 0.12,
    path: createPath(
      fromRoad(
        -186,
        -6,
        [-214, -18],
        [-250, -38],
        [-300, -50],
        [-350, -40],
        [-392, -8],
        [-432, 26],
        [-482, 46],
        [-540, 54],
        ringPoint(175),
      ),
    ),
  },
  {
    id: 'airfield',
    grade: 0.12,
    // The last stretch runs straight in, square to the apron, and stops at its edge (the
    // paved roads leave out their last 3 m).
    path: createPath([ringPoint(19.5), [500, 184], [512, 188], [AIRFIELD.apron.x0 + 3, 188]]),
  },
];

/**
 * A new road being built in from the upland road, on open ground south of where the west road
 * joins it. It leaves the ring square on, as wide as the ring, and is finished asphalt for the
 * first `asphalt` metres, then a gravel base up to `gravel`, then bare earth up to `site`,
 * where the digging is. `finished` is the asphalt stretch on its own.
 */
export const ROADWORKS = (() => {
  const join = RING_ROAD.at(RING_ROAD.nearest(...ringPoint(161)).s);
  const inward = join.dz * join.x - join.dx * join.z > 0 ? { x: -join.dz, z: join.dx } : { x: join.dz, z: -join.dx };
  // `along` metres in from the ring, and `aside` metres to the south of a straight line.
  const point = (along, aside) => [
    join.x + inward.x * along - inward.z * aside,
    join.z + inward.z * along + inward.x * aside,
  ];
  const path = createPath([point(0, 0), point(20, 0), point(45, 2), point(70, 6), point(92, 12)]);
  const asphalt = 40;
  const gravel = 64;
  const finished = createPath(path.samples.filter(p => p.s <= asphalt).map(p => [p.x, p.z]));
  /** `along` the road and `side` metres to its right; past the end it runs straight on. */
  const roadside = (along, side) => {
    const p = path.offset(along, side);
    const over = Math.max(0, along - path.length);
    return { x: p.x + p.dx * over, z: p.z + p.dz * over };
  };
  // A pile of gravel for the skid steer to fetch from and the little it has laid at the head of the
  // gravel, a heap of sand, the ground the excavator has broken out beside it, and the spoil the
  // lorry tips, off the low side of the road.
  const heaps = [
    { ...roadside(gravel - 4, 10.5), radius: 4.6, height: 2, color: '#a9a395', id: 'gravel' },
    { ...roadside(gravel + 1.2, 3.35), radius: 1.7, height: 0.4, color: '#8f897b', id: 'laid' },
    { ...roadside(asphalt + 6, 9.5), radius: 3.8, height: 1.3, color: '#d1b98a', id: 'sand' },
    { ...roadside(path.length + 5, 8.8), radius: 3.2, height: 0.9, color: '#8c7457', id: 'cut' },
    { ...roadside(path.length - 11, -15.8), radius: 3.8, height: 1.6, color: '#8c7457', id: 'earth' },
  ];
  return { path, asphalt, gravel, site: path.at(path.length), finished, heaps };
})();

/**
 * Heaps of gravel, sand, earth or dung that the car drives over rather than bumps into: `height`
 * high in the middle, falling away to nothing `radius` metres out (see heapHeight in terrain.js).
 */
export const HEAPS = [...ROADWORKS.heaps];

/**
 * The valley's own paved roads: the upland ring, the links to it and the new road's finished
 * stretch. The valley's trees, rocks and grass are kept off these and no others (see placing.js),
 * so a road laid since moves none of them.
 */
export const VALLEY_PAVED = [RING_ROAD, ...LINKS.map(link => link.path), ROADWORKS.finished];

// --- The mountain tunnel -------------------------------------------------------------------

/**
 * A mountain of bare rock between the upland road and the outer road, above the head of the
 * fjord, with a road tunnel through it: three bores, one from the outer road by the top of the
 * road down to the ferry, one from the outer road further south and one from the upland road,
 * that meet at a roundabout in a hall hollowed out of the middle of the mountain and lit blue.
 * (After the Vallavik tunnel under the mountains of Hardanger, whose roundabout is lit the same.)
 *
 * The mountain stands on the ground rather than being part of it (see landmarks/vallavik.js), so
 * the ground under it is the tunnel's floor. Its foot is `edge(angle)` metres from its middle, in
 * the direction `angle` (radians, as from Math.atan2(z, x)); where a bore comes out, the foot is
 * cut straight across, `portal` metres from the middle and `face` metres either side of the road.
 * `level` is the height of the hall's floor. Each arm's road runs from where it joins a road
 * (`s` 0) in to the hall, straight in line with the middle of the hall from before its portal.
 */
export const VALLAVIK = (() => {
  const [x, z] = [-612, -352];
  /** The hall: its floor is `radius` across to the wall, which stands `wall` high under a dome `height` high, round an island. */
  const hall = { radius: 27, island: 7.5, wall: 8.2, height: 15.5 };
  /** The bores: an arch `radius` across at the floor, on walls `spring` high. */
  const bore = { radius: 6.4, spring: 0.9 };
  /** How far either side of the road the rock is cut straight across at a portal. */
  const face = 17;
  // How far out the foot of the mountain is, every 15 degrees from due east: as far as leaves the
  // roads either side of it room, and further where there is none to keep clear of.
  const foot = radiusAround([
    98, 95, 94, 99, 108, 114, 116, 114, 110, 106, 104, 102, 97, 87, 80, 78, 80, 85, 93, 104, 112, 114, 112, 106,
  ]);
  const arm = (id, road, s, portal) => {
    const join = road.at(s);
    const length = Math.hypot(join.x - x, join.z - z);
    const [dx, dz] = [(join.x - x) / length, (join.z - z) / length];
    // Straight in from the join to a little inside the hall's wall, where the hall's own floor takes over.
    const reach = length - hall.radius + 2;
    const steps = Math.ceil(reach / 12);
    const path = createPath(
      Array.from({ length: steps + 1 }, (_, i) => {
        const d = length - (reach * i) / steps;
        return [x + dx * d, z + dz * d];
      }),
    );
    return {
      id,
      road,
      join: { x: join.x, z: join.z, s },
      /** Which way it lies from the middle of the hall, as a unit vector and an angle. */
      dx,
      dz,
      angle: Math.atan2(dz, dx),
      /** How far the portal is from the middle of the hall, and how far along the arm's road. */
      portal,
      portalS: length - portal,
      /** How far along the arm's road the hall's wall is. */
      hallS: length - hall.radius,
      path,
    };
  };
  const arms = [
    arm('fjord', OUTER_ROAD, 3215, 96),
    arm('west', OUTER_ROAD, 3015, 93),
    arm('ring', RING_ROAD, 2172, 92),
  ];
  /** How far round from an arm an angle is, in radians either way. */
  const off = (angle, a) => Math.atan2(Math.sin(angle - a.angle), Math.cos(angle - a.angle));
  /** Past the end of a portal's straight cut, the foot eases back out to the round over this angle. */
  const EASE = 0.16;
  return {
    x,
    z,
    level: 62,
    /** About how high the mountain's ridge stands above the hall's floor. */
    height: 88,
    hall,
    bore,
    face,
    arms,
    /** The roads of the three arms. */
    roads: arms.map(a => a.path),
    /** The furthest the foot is from the middle. */
    reach: 118,
    edge(angle) {
      const round = foot(angle);
      for (const a of arms) {
        const delta = Math.abs(off(angle, a));
        const window = Math.atan(face / a.portal);
        if (delta <= window) return a.portal / Math.cos(delta);
        if (delta < window + EASE)
          return lerp(Math.hypot(a.portal, face), round, smoothstep(delta, window, window + EASE));
      }
      return round;
    },
  };
})();

/**
 * How far inside the foot of the tunnel's mountain a point is, in metres: negative outside it.
 * Measured along the line out from the middle of the mountain.
 */
export function insideVallavik(x, z) {
  const [dx, dz] = [x - VALLAVIK.x, z - VALLAVIK.z];
  const d2 = dx * dx + dz * dz;
  if (d2 > (VALLAVIK.reach + 12) ** 2) return -Infinity;
  return VALLAVIK.edge(Math.atan2(dz, dx)) - Math.sqrt(d2);
}

/**
 * Where in the tunnel a point is, or null outside it: `depth` is how many metres in from the
 * nearest way out it is, along the road, and `hall` how far into the hall it is, from 0 in the
 * bores to 1 well inside the hall.
 */
export function inVallavikTunnel(x, z) {
  const [dx, dz] = [x - VALLAVIK.x, z - VALLAVIK.z];
  const d = Math.hypot(dx, dz);
  if (d > VALLAVIK.reach) return null;
  const { hall, bore, arms } = VALLAVIK;
  const nearest = Math.min(...arms.map(a => a.portal));
  if (d < hall.radius) return { depth: nearest - d, hall: smoothstep(hall.radius - d, 0, 8) };
  for (const a of arms) {
    const along = dx * a.dx + dz * a.dz;
    const side = -dx * a.dz + dz * a.dx;
    if (along > 0 && along < a.portal && Math.abs(side) < bore.radius)
      return { depth: Math.min(a.portal - along, nearest), hall: 0 };
  }
  return null;
}

/**
 * Every paved road outside the valley: the valley's own, the roads into the mountain tunnel, the
 * street through the foothills' village, and the harbour's road, streets and breakwater.
 */
export const PAVED = [
  ...VALLEY_PAVED,
  ...VALLAVIK.roads,
  FOOTHILLS.street,
  HARBOUR.road,
  HARBOUR.quayside,
  HARBOUR.street,
  HARBOUR.breakwater,
];
// And the new town's road in and its asphalt streets, round its roundabout and across its blocks.
PAVED.push(NEWTOWN.road, ...NEWTOWN.paved);

/** True near the middle of any paved road, or of any of `roads`. */
export function onPaved(x, z, distance = ROAD_HALF_WIDTH, roads = PAVED) {
  return roads.some(path => path.isNear(x, z, distance));
}

/**
 * Rocks across the tracks to drive over, as bumps in the surface the tyres rest on: `h` high
 * in the middle, easing off to nothing `r` metres away. They lie under one wheel or the other
 * in turn, so the car rocks from side to side: a stretch of them on the spring track, and
 * all the way across rocky ground.
 */
export const TRACK_ROCKS = (() => {
  const spring = TRACKS.find(track => track.id === 'spring').path;
  const rocks = Array.from({ length: 11 }, (_, k) => {
    const p = spring.offset(15 + k * 2.2, (k % 2 ? 1 : -1) * (0.75 + ((k * 0.37) % 0.4)));
    return { x: p.x, z: p.z, r: 0.85 + ((k * 0.53) % 0.35), h: 0.22 + ((k * 0.71) % 0.18) };
  });
  const random = createRandom(4471);
  for (const { path } of TRACKS) {
    let side = 1;
    for (let s = 10; s < path.length - 6; s += 1.9 + random() * 1.3) {
      const p = path.at(s);
      if (rockiness(p.x, p.z) < 0.5) continue;
      side = -side;
      const q = path.offset(s, side * (0.7 + random() * 0.45));
      rocks.push({ x: q.x, z: q.z, r: 0.8 + random() * 0.4, h: 0.2 + random() * 0.22 });
    }
  }
  return rocks;
})();

/** Where the trail fords the brook: `s` along the trail and `brook` along the brook. */
export const FORD = (() => {
  const { sample, along, distance } = closestApproach(ROAD, BROOK);
  return { x: sample.x, z: sample.z, s: sample.s, brook: along, distance };
})();

// --- The bridges -----------------------------------------------------------------------

/**
 * What each style of bridge is like. `width` is the deck between its rails, `arch` how high the
 * deck rises over its ends, `lift` how far above the ground it starts, `halfWidth` and `depth` the
 * river under it, and `min` the shortest it is.
 */
export const BRIDGE_STYLES = {
  // An old stone arch with parapets, on the gravel roads.
  stone: { width: 7.8, arch: 1.2, lift: 0.04, halfWidth: 4.4, depth: 1.5, min: 30 },
  // A plank deck on log trestles, with rails.
  timber: { width: 7.6, arch: 0.45, lift: 0.12, halfWidth: 4, depth: 1.1, min: 18 },
  // A narrow, low crossing of planks side by side for one car, with a log along each edge: the
  // deck is a car's width and 0.6 m either side.
  log: { width: 3.4, arch: 0.1, lift: 0.04, halfWidth: 2.3, depth: 0.7, min: 11 },
};

/** Every crossing of a river by one road or track: where they meet, and how far along the river that is. */
function crossingsOf(river, id, path) {
  const found = [];
  let previous = null;
  for (const p of path.samples) {
    if (!river.path.isNear(p.x, p.z, 10)) {
      previous = null;
      continue;
    }
    const near = river.path.nearest(p.x, p.z);
    if (previous && Math.sign(previous.side) !== Math.sign(near.side) && near.distance < 8)
      found.push({ river, id, path, s: p.s, riverS: near.s, x: p.x, z: p.z });
    previous = near;
  }
  return found;
}

/**
 * Which crossings are bridged, and in what style: by river, then by road ('outer' or a
 * connector's or a track's id), and which of its crossings (`first`, the one nearest its start,
 * or the `angle` in degrees round from due east it lies at). The rest are fords.
 */
const BRIDGE_PLAN = [
  { river: 'winter', road: 'outer', style: 'timber' },
  { river: 'winter', road: 'winter-log', first: true, style: 'log' },
  { river: 'east', road: 'outer', angle: [20, 40], style: 'stone' },
  { river: 'river', road: 'outer', angle: [130, 160], style: 'timber' },
  // The forest's easy track over its river above the weir, and the gorge track's log bridge.
  { river: 'forest-river', road: 'forest-loop', first: true, style: 'timber' },
  { river: 'forest-river', road: 'forest-gorge', angle: [171, 175], style: 'log', rail: true },
];

const angleOf = ({ x, z }) => (((Math.atan2(z, x) * 180) / Math.PI) % 360) + (z < 0 ? 360 : 0);

/** Every place a gravel road or a track crosses a river, with the `style` of bridge it has, or null for a ford. */
export const CROSSINGS = RIVERS.flatMap(river => {
  const roads = [
    ['outer', OUTER_ROAD],
    ...CONNECTORS.map(connector => [connector.id, connector.path]),
    ...TRACKS.map(track => [track.id, track.path]),
  ];
  // A land's long bridges carry its tracks over the water, so those crossings are neither fords nor bridges here.
  const spanned = (id, s) => ROCKTOWN.spans.some(span => span.track === id && s > span.from - 4 && s < span.to + 4);
  return roads.flatMap(([id, path]) => {
    const here = crossingsOf(river, id, path).filter(crossing => !spanned(id, crossing.s));
    return here.map(crossing => {
      const angle = angleOf(crossing);
      const rule = BRIDGE_PLAN.find(
        r =>
          r.river === river.id &&
          r.road === id &&
          (!r.first || crossing === here[0]) &&
          (!r.angle || (angle >= r.angle[0] && angle <= r.angle[1])),
      );
      return { ...crossing, style: rule?.style ?? null, rail: rule?.rail ?? false };
    });
  });
});

/**
 * A bridge over a crossing. Its deck runs straight between two points on the road, far enough
 * out to clear the river and its banks, so the road never strays far from the middle of it.
 * The river is narrowed and deepened under it.
 */
function bridgeAcross({ river, id, path, s, riverS, style, rail }) {
  const base = BRIDGE_STYLES[style];
  const [road, stream] = [path.at(s), river.path.at(riverS)];
  const slant = Math.max(0.55, Math.abs(road.dx * stream.dz - road.dz * stream.dx));
  const length = Math.ceil(Math.max(base.min, (2 * (base.halfWidth + 3.2)) / slant) / 2) * 2;
  const [a, b] = [path.at(s - length / 2), path.at(s + length / 2)];
  const span = Math.hypot(b.x - a.x, b.z - a.z);
  river.sites.push({ s: riverS, kind: 'bridge', halfWidth: base.halfWidth, depth: base.depth, hold: 6 });
  return {
    id: `${river.id}-${id}-${Math.round(s)}`,
    style,
    path,
    s,
    river,
    riverS,
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    dx: (b.x - a.x) / span,
    dz: (b.z - a.z) / span,
    length: span,
    width: base.width,
    arch: base.arch,
    lift: base.lift,
    rail,
  };
}

// A ford is wide and shallow, so the road runs across it smoothly at a steady pace.
for (const crossing of CROSSINGS) {
  if (crossing.style) continue;
  const gravel = GRAVEL.includes(crossing.path);
  crossing.river.sites.push({ s: crossing.riverS, kind: 'ford', halfWidth: gravel ? 6.5 : 5, depth: 0.2, hold: 5 });
}

// The last of the forest's fords down its gorge is deeper than the others (see FOREST.deepFord).
for (const crossing of CROSSINGS) {
  const { deepFord } = FOREST;
  if (crossing.style || crossing.id !== 'forest-gorge') continue;
  if (Math.hypot(crossing.x - deepFord.x, crossing.z - deepFord.z) > 20) continue;
  crossing.river.sites.find(site => site.kind === 'ford' && site.s === crossing.riverS).depth = deepFord.depth;
}

// Where the trail meets the creek. The deck runs straight between two points on the curving
// trail, so the trail never strays far from the middle of the bridge.
const creekCrossing = closestApproach(ROAD, CREEK).sample;
const creekEnds = [ROAD.at(creekCrossing.s - 11), ROAD.at(creekCrossing.s + 11)];
const creekSpan = Math.hypot(creekEnds[1].x - creekEnds[0].x, creekEnds[1].z - creekEnds[0].z);

/**
 * The bridges: the creek's on the trail first, then those over the rivers. Each is { id, style,
 * path, s, x, z, dx, dz, length, width, arch, lift }, the deck centred on (x, z) and running along
 * (dx, dz), and `s` how far along its `path` its middle is. See deckHeight in terrain.js.
 */
export const BRIDGES = [
  {
    id: 'creek',
    style: 'timber',
    path: ROAD,
    s: creekCrossing.s,
    x: (creekEnds[0].x + creekEnds[1].x) / 2,
    z: (creekEnds[0].z + creekEnds[1].z) / 2,
    dx: (creekEnds[1].x - creekEnds[0].x) / creekSpan,
    dz: (creekEnds[1].z - creekEnds[0].z) / creekSpan,
    length: creekSpan,
    width: 9.6, // a little wider than the trail itself
    arch: BRIDGE_STYLES.timber.arch,
    lift: BRIDGE_STYLES.timber.lift,
    // Its one trestle stands in the middle of the gully.
    bents: [0],
  },
  ...CROSSINGS.filter(crossing => crossing.style).map(bridgeAcross),
];

/** The bridge over the creek, on the trail. */
export const BRIDGE = BRIDGES[0];

// --- The long bridges ----------------------------------------------------------------------

/**
 * Bridges that follow the road or track they carry, bends and all, from `from` to `to` metres
 * along its `path`, the deck `width` across and rising `arch` over its ends in the middle. The
 * ground under one is left as it lies. Things can pass `under` the ones that say so, so their
 * decks count only for what is already up at their height (see drivingHeight in terrain.js).
 * `deck` is the stretch of the path the deck lies along, as a path of its own.
 */
function spanAlong(id, style, path, from, to, more) {
  const points = [];
  for (let s = from; s < to; s += 1) points.push([path.at(s).x, path.at(s).z]);
  points.push([path.at(to).x, path.at(to).z]);
  const middle = path.at((from + to) / 2);
  return {
    id,
    style,
    path,
    from,
    to,
    s: (from + to) / 2,
    length: to - from,
    x: middle.x,
    z: middle.z,
    arch: 0,
    ...more,
    deck: createPath(points),
  };
}

/** The stretch of `path` either side of the point `over` that is over water, or within `margin` metres of its edge. */
function overWater(path, over, margin = 5) {
  const wet = s => LAKELAND.ashore(path.at(s).x, path.at(s).z) < margin;
  const middle = path.nearest(over.x, over.z).s;
  let [from, to] = [middle, middle];
  while (from > 0 && wet(from - 1)) from -= 1;
  while (to < path.length && wet(to + 1)) to += 1;
  return [from, to];
}

export const SPANS = (() => {
  const beck = RIVERS.find(river => river.id === 'beck');
  const shore = TRACKS.find(track => track.id === 'lakeshore').path;
  // The stone bridge carries the road straight over the gorge, high above the beck. The gorge
  // crosses under it at a slant, so its deck runs on a few metres past the rim at each end, to
  // where the ground is the road's right across.
  const gate = closestApproach(LAKELAND.road, beck.path).sample.s;
  return [
    spanAlong('gate', 'arch', LAKELAND.road, gate - 25, gate + 25, { width: 7.8, under: true }),
    spanAlong('causeway', 'pier', shore, ...overWater(shore, LAKELAND.spot(-45, -86)), { width: 5.2 }),
    spanAlong('trestle', 'trestle', shore, ...overWater(shore, LAKELAND.spot(110, -30)), { width: 5, arch: 2.2 }),
    // The rock town's, which it declares with the rest of it (see ROCKTOWN.spans).
    ...ROCKTOWN.spans.map(({ id, style, track, from, to, ...more }) =>
      spanAlong(id, style, TRACKS.find(t => t.id === track).path, from, to, { ...more, laid: 'rocktown' }),
    ),
    // The foothills' roofed bridge, on the road round its basin (see FOOTHILLS.spans).
    ...FOOTHILLS.spans.map(({ id, style, path, from, to, ...more }) =>
      spanAlong(id, style, path, from, to, { ...more, laid: 'foothills' }),
    ),
    // The far lands', each built with its land.
    ...FAR_LANDS.flatMap(land =>
      land.ways.flatMap(({ path, spans }) =>
        spans.map(({ id, style, from, to, ...more }) =>
          spanAlong(id, style, path, from, to, { ...more, laid: land.id }),
        ),
      ),
    ),
  ];
})();

/** True on a bridge's deck at distance `s` along `path`, less `margin` at each end. */
export function onBridgeDeck(path, s, margin = 0.6) {
  return (
    BRIDGES.some(b => b.path === path && path.apart(s, b.s) < b.length / 2 - margin) ||
    SPANS.some(span => span.path === path && s > span.from + margin && s < span.to - margin)
  );
}

/** True where a road or track crosses a river by a bridge rather than a ford, `s` along `path`. */
export function isBridged(path, s) {
  return (
    BRIDGES.some(b => b.path === path && path.apart(s, b.s) < b.length / 2 + 4) ||
    SPANS.some(span => span.path === path && s > span.from - 4 && s < span.to + 4)
  );
}

/** Where the railway crosses the trail: `s` along the railway, `roadS` along the trail. */
export const LEVEL_CROSSING = (() => {
  const { sample, along } = closestApproach(RAILWAY, ROAD);
  return { s: sample.s, roadS: along, x: sample.x, z: sample.z };
})();

const tunnelCentre = nearestRoadSample(-134, -84);
export const TUNNEL = { ...tunnelCentre, length: 38, radius: 6.4 };

const start = ROAD.at(nearestRoadSample(-36, 97).s);
export const SPAWN = { x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) };

/**
 * The depot: a garage with four open doors beside the trail a little way on from the start,
 * where friends wait to be asked along. Its front faces the trail (its own +Z) from the left
 * of the way the player sets off, and `s` is how far along the trail it is. Each of `bays` is a
 * door, `x` metres along the front, and the vehicles in them stand with their noses `noses`
 * metres out from the doors. The flatbed lorry is too long for a bay and waits on the `apron`
 * beside the building instead, `lx` along the front with its nose `nose` metres out.
 */
export const DEPOT = (() => {
  const s = ROAD.nearest(SPAWN.x, SPAWN.z).s + 62;
  // Far enough back that its yard is clear of where the trail is banked into the slope.
  const p = ROAD.offset(s, -25);
  return {
    x: p.x,
    z: p.z,
    rotation: Math.atan2(-p.dz, p.dx),
    s,
    bays: [-8.25, -2.75, 2.75, 8.25],
    noses: 4.6,
    apron: { lx: 18, nose: 7.6 },
  };
})();

/** A point `lx` across and `lz` out from a place's front, in the world. */
function inFrame({ x, z, rotation }, lx, lz) {
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return { x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos };
}

/**
 * Concrete standing in front of buildings that vehicles drive out of, each a rectangle in its
 * place's own frame (`lx` across, `lz` out of the front): drawn by the place, and part of the
 * paved ground the access check walks over.
 */
export const FORECOURTS = [
  { id: 'depot', frame: DEPOT, x0: -13, x1: 13, z0: 0, z1: 9 },
  // Beside the building, where the flatbed lorry waits: it joins the yard so it can drive out.
  { id: 'depot apron', frame: DEPOT, x0: 12.5, x1: 22, z0: -2.8, z1: 8.4 },
  // The fire station's yard: asphalt, with granite setts before the garages of its wing, and a path along its left.
  { id: 'fire station', frame: VILLAGE.fireStation, x0: -13.4, x1: 1.5, z0: 0, z1: 21 },
  { id: 'fire station side', frame: VILLAGE.fireStation, x0: 1.5, x1: 9.5, z0: 0, z1: 10.5 },
  { id: 'fire station setts', frame: VILLAGE.fireStation, x0: 1.5, x1: 9.5, z0: 10.5, z1: 21 },
  { id: 'fire station path', frame: VILLAGE.fireStation, x0: -15.4, x1: -13.4, z0: -17, z1: 16.8 },
  // The floor of its hall, and the ground outside its back door.
  { id: 'fire station hall', frame: VILLAGE.fireStation, x0: -12.5, x1: 7.5, z0: -16, z1: 0 },
  { id: 'fire station back', frame: VILLAGE.fireStation, x0: -6.4, x1: 1, z0: -20.5, z1: -16 },
  { id: 'petrol station', frame: DESERT.station, ...DESERT.station.forecourt },
  { id: 'foothills garage', frame: FOOTHILLS.garage, ...FOOTHILLS.garage.forecourt },
  // The pavements before the rows of houses in the foothills, up to the edge of the street.
  ...FOOTHILLS.village.rows.map(row => {
    const [near, far] = [-0.8, row.length + TOWN_ROW.gate + 0.3].map(s => row.along * (s - row.length / 2));
    const [x0, x1] = [Math.min(near, far), Math.max(near, far)];
    return { id: 'foothills pavement', frame: row, x0, x1, z0: 0, z1: TOWN_ROW.front - ROAD_HALF_WIDTH };
  }),
  { id: 'harbour garage', frame: HARBOUR.garage, ...HARBOUR.garage.forecourt },
];

/**
 * Short concrete driveways from those forecourts out to the road, so nothing parked there is
 * stranded on the grass. Each runs from the forecourt's front edge to just inside the road, or by
 * way of the `points` given ([across, out] in its place's frame). One that is `later` was laid once
 * the scenery was placed: what stood there is left out, rather than moved (see placing.js).
 */
export const DRIVEWAYS = [
  { id: 'depot', frame: DEPOT, halfWidth: 3.2, from: 8.6, to: 25 - ROAD_HALF_WIDTH + 1 },
  // Straight up to the bay that is driven through, and from its back door round to the road into the valley.
  {
    id: 'fire station',
    frame: VILLAGE.fireStation,
    halfWidth: 3.6,
    later: true,
    asphalt: true,
    points: [
      [VILLAGE.fireStation.bay, 20.6],
      [VILLAGE.fireStation.bay, 25.6],
      [VILLAGE.fireStation.bay, 34 - GRAVEL_HALF_WIDTH + 0.8],
    ],
  },
  {
    id: 'fire station back',
    frame: VILLAGE.fireStation,
    halfWidth: 2.8,
    later: true,
    asphalt: true,
    points: [
      [VILLAGE.fireStation.bay, -20.1],
      [-2, -23.6],
      [1.6, -27.2],
      [8, -28.8],
      [16, -28.8],
      [28 - GRAVEL_HALF_WIDTH + 0.8, -28.8],
    ],
  },
].map(({ frame, from, to, points = [from, (from + to) / 2, to].map(out => [0, out]), ...rest }) => ({
  ...rest,
  path: createPath(
    points.map(([across, out]) => {
      const { x, z } = inFrame(frame, across, out);
      return [x, z];
    }),
  ),
}));

/** True on a driveway of those in `drives`, or within `margin` of one. */
export function onDriveway(x, z, margin = 0, drives = DRIVEWAYS) {
  return drives.some(drive => drive.path.isNear(x, z, drive.halfWidth + margin));
}

/** The point (x, z) in the frame of the village's fire station: across it, and out in front of it. */
function atFireStation(x, z) {
  const { x: sx, z: sz, rotation } = VILLAGE.fireStation;
  const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
  const [dx, dz] = [x - sx, z - sz];
  return [dx * cos - dz * sin, dx * sin + dz * cos];
}

/** The ground the buildings at the village's fire station stand on, each a box in its frame. */
const FIRE_STATION_BUILDINGS = [
  [VILLAGE.fireStation.left, VILLAGE.fireStation.right, VILLAGE.fireStation.back, VILLAGE.fireStation.front],
  [VILLAGE.fireStation.right, VILLAGE.fireStation.wing.x1, VILLAGE.fireStation.wing.z0, VILLAGE.fireStation.wing.z1],
  ...[VILLAGE.school, VILLAGE.flats].map(({ across, out, width, depth }) => [
    across - width / 2,
    across + width / 2,
    out - depth / 2,
    // The school's stairs stand out of its front.
    out + depth / 2 + 1.2,
  ]),
];

/** True inside one of the buildings at the village's fire station, or within `margin` of its walls. */
export function inFireStation(x, z, margin = 0) {
  const [across, out] = atFireStation(x, z);
  return FIRE_STATION_BUILDINGS.some(
    ([x0, x1, z0, z1]) => across > x0 - margin && across < x1 + margin && out > z0 - margin && out < z1 + margin,
  );
}

/** True where nothing is to grow at the village's fire station: about its buildings, its yard and what stands on its lawns. */
export function clearForFireStation(x, z) {
  const [across, out] = atFireStation(x, z);
  const { beech } = VILLAGE.fireStation;
  return (
    inFireStation(x, z, 4) ||
    (across > -22 && across < 19 && out > -40 && out < 28) ||
    Math.hypot(across - beech.x, out - beech.z) < 8
  );
}

/** True on one of the forecourts. */
export function onForecourt(x, z) {
  if (NEWTOWN.paving(x, z)) return true;
  return FORECOURTS.some(({ frame, x0, x1, z0, z1 }) => {
    const cos = Math.cos(frame.rotation);
    const sin = Math.sin(frame.rotation);
    const [dx, dz] = [x - frame.x, z - frame.z];
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    return lx > x0 && lx < x1 && lz > z0 && lz < z1;
  });
}

const { x: haltX, z: haltZ } = RAILWAY.offset((HALT.from + HALT.to) / 2, HALT.side * 4);
const haltCentre = { x: haltX, z: haltZ };

/** Places marked on the map board at the trailhead. */
export const PLACES = [
  { id: 'waterfall', x: WATERFALL.x - 14, z: WATERFALL.z },
  { id: 'bridge', x: BRIDGE.x, z: BRIDGE.z },
  { id: 'tunnel', x: TUNNEL.x, z: TUNNEL.z },
  { id: 'vallavik', x: VALLAVIK.x, z: VALLAVIK.z },
  { id: 'campsite', x: CAMP.x, z: CAMP.z },
  { id: 'farm', x: FARM.x, z: FARM.z, arrive: { x: -70.4, z: 23.9, heading: 0.583 } },
  { id: 'tower', x: TOWER.x, z: TOWER.z },
  { id: 'oxbow', x: OXBOW.ford.x, z: OXBOW.ford.z },
  { id: 'windmill', x: WINDMILL.x, z: WINDMILL.z },
  { id: 'jetty', x: JETTY.x, z: JETTY.z + 6 },
  { id: 'chata', x: CHATA.x, z: CHATA.z, arrive: { x: 160.1, z: -192.1, heading: 1.343 } },
  { id: 'bunker', x: BUNKERS[1].x, z: BUNKERS[1].z, arrive: { x: 41.6, z: -168.3, heading: -0.134, reach: 90 } },
  { id: 'halt', ...haltCentre },
  { id: 'depot', x: DEPOT.x, z: DEPOT.z },
  { id: 'roadworks', x: ROADWORKS.site.x, z: ROADWORKS.site.z },
  { id: 'helipad', x: HELIPAD.x, z: HELIPAD.z, arrive: { x: -246.4, z: 21.6, heading: 2.198 } },
  { id: 'chapel', x: CHAPEL.x, z: CHAPEL.z },
  { id: 'orchard', x: ORCHARD.x, z: ORCHARD.z, arrive: { x: -287.7, z: 433.5, heading: -0.543 } },
  { id: 'summit', x: SUMMIT.x, z: SUMMIT.z, arrive: { x: -328.4, z: -279.6, heading: 0.699 } },
  { id: 'fields', x: FARMSTEAD.x, z: FARMSTEAD.z },
  {
    id: 'airfield',
    x: AIRFIELD.x - 30,
    z: (AIRFIELD.z0 + AIRFIELD.z1) / 2,
    arrive: { x: 530.7, z: 188, heading: -1.567, reach: 90 },
  },
  { id: 'rockhill', x: ROCK_HILL.x, z: ROCK_HILL.z, arrive: { x: 834, z: -238.1, heading: 2.267 } },
  { id: 'fjord', x: FJORD_VILLAGE.quay.x, z: FJORD_VILLAGE.quay.z, arrive: { x: -560.1, z: -608.1, heading: -0.749 } },
  { id: 'lofoten', ...LOFOTEN.place(0, -40) },
  { id: 'village', x: VILLAGE.fireStation.x, z: VILLAGE.fireStation.z },
  ...FARMS.map(({ id, x, z }) => ({ id, x, z })),
  { id: 'desert', x: DESERT.oasis.x, z: DESERT.oasis.z },
  {
    id: 'lookout',
    x: ROUGH.lookout.x,
    z: ROUGH.lookout.z,
    arrive: { x: -843.4, z: -301.9, heading: 2.175, reach: 115 },
  },
  { id: 'fishing', x: FISHING.x, z: FISHING.z },
  { id: 'crash', x: CRASH.x, z: CRASH.z },
  { id: 'mine', x: MINE.x, z: MINE.z },
  { id: 'logging', x: LOGGING.x, z: LOGGING.z, arrive: { x: -746.1, z: 197.7, heading: -1.412 } },
  { id: 'stonebridge', x: SPANS[0].x, z: SPANS[0].z },
  { id: 'lakes', x: LAKELAND.square.x, z: LAKELAND.square.z },
  { id: 'castle', x: LAKELAND.castle.x, z: LAKELAND.castle.z },
  { id: 'beckfalls', x: LAKELAND.falls.x, z: LAKELAND.falls.z },
  { id: 'rocktown', x: ROCKTOWN.square.x, z: ROCKTOWN.square.z },
  { id: 'rock-lake', x: ROCKTOWN.beach.x, z: ROCKTOWN.beach.z },
  // At the foot of the castle rock, where its track leaves the heath.
  {
    id: 'rock-castle',
    x: ROCKTOWN.castle.x,
    z: ROCKTOWN.castle.z,
    arrive: { x: 839.7, z: -750.5, heading: -2.191, reach: 80 },
  },
  { id: 'rock-falls', x: ROCKTOWN.falls.x, z: ROCKTOWN.falls.z },
  // The foothills: the village square, the dam at the middle of its crest, the station, the
  // chateau on its knoll, the mill and the quarry's yard.
  { id: 'foothills', x: FOOTHILLS.square.x, z: FOOTHILLS.square.z },
  { id: 'foot-dam', ...FOOTHILLS.spot(FOOTHILLS.dam.a, 0) },
  { id: 'foot-station', x: FOOTHILLS.stationHouse.x, z: FOOTHILLS.stationHouse.z },
  { id: 'foot-chateau', x: FOOTHILLS.chateau.x, z: FOOTHILLS.chateau.z },
  { id: 'foot-mill', x: FOOTHILLS.mill.x, z: FOOTHILLS.mill.z },
  { id: 'foot-quarry', ...FOOTHILLS.spot(...FOOTHILLS.quarry.point(-19, 0)) },
  { id: 'foot-farm', x: FOOTHILLS.farm.yard.x, z: FOOTHILLS.farm.yard.z },
  { id: 'foot-sawmill', x: FOOTHILLS.sawmill.x, z: FOOTHILLS.sawmill.z },
  // The old line's tunnel, a brick-lined bore through the rib of hill by the quarry.
  {
    id: 'foot-tunnel',
    x: FOOTHILLS.oldTunnel.x,
    z: FOOTHILLS.oldTunnel.z,
    // Outside the mouth the line comes to first, looking in.
    arrive: {
      ...(({ x, z, dx, dz }) => ({ x, z, heading: Math.atan2(-dx, -dz) }))(
        FOOTHILLS.oldLine.at(FOOTHILLS.oldTunnel.s - 46),
      ),
      reach: 60,
    },
  },
  // The forest: the forester's lodge, the log bridge in the gorge, the lake's shore, the pool at the
  // canal's lower end where the logs gather, the boardwalk over the bog and the lookout tower.
  { id: 'forest', x: FOREST.lodge.x, z: FOREST.lodge.z },
  (() => {
    const { x, z } = BRIDGES.find(bridge => bridge.style === 'log' && bridge.path === FOREST.tracks.gorge);
    return { id: 'forest-gorge', x, z };
  })(),
  { id: 'forest-lake', x: FOREST.shore.x, z: FOREST.shore.z },
  { id: 'forest-canal', x: FOREST.pool.x, z: FOREST.pool.z },
  { id: 'forest-bog', x: FOREST.boardwalk.path.at(0).x, z: FOREST.boardwalk.path.at(0).z },
  { id: 'forest-tower', x: FOREST.tower.x, z: FOREST.tower.z },
  // The harbour: the port town, the container quay (on the apron between the stacks and the quay's
  // edge), the shipyard by its dry dock and the lighthouse at the end of the breakwater; and the
  // island's town and its volcano.
  { id: 'harbour', ...HARBOUR.road.at(HARBOUR.road.nearest(1151, 118).s) },
  { id: 'harbour-quay', x: HARBOUR.front - 26, z: -120 },
  { id: 'harbour-shipyard', x: HARBOUR.dock.x0 - 20, z: (HARBOUR.dock.z0 + HARBOUR.dock.z1) / 2 },
  { id: 'harbour-lighthouse', x: HARBOUR.lighthouse.x, z: HARBOUR.lighthouse.z },
  { id: 'island', x: ISLAND.quay.x + 6, z: ISLAND.quay.z + 34 },
  // Taken there, the car stands on the track up the cone where it is straight, below the last bend
  // to the rim.
  {
    id: 'island-volcano',
    x: ISLAND.crater.x,
    z: ISLAND.crater.z,
    arrive: (() => {
      const p = ISLAND.coneWay.at(ISLAND.coneWay.length - 62);
      return { x: p.x, z: p.z, heading: Math.atan2(-p.dx, -p.dz) };
    })(),
  },
];

// The gorge: the dam, the castle and the chain ferry (see GORGE). For the castle the car is put
// on its way below the saddle, facing up the cobbles to the gate.
PLACES.push(
  {
    id: 'gorge',
    x: GORGE.dam.at(0).x,
    z: GORGE.dam.at(0).z,
    arrive: (() => {
      const p = GORGE.road.at(GORGE.dam.road.from - 30);
      return { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz) };
    })(),
  },
  {
    id: 'gorge-castle',
    x: GORGE.castle.x,
    z: GORGE.castle.z,
    arrive: (() => {
      const way = GORGE.tracks.castle;
      const p = way.at(GORGE.cobbles.from - 16);
      return { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz) };
    })(),
  },
  {
    id: 'gorge-ferry',
    x: GORGE.ferry.south.x,
    z: GORGE.ferry.south.z,
    arrive: (() => {
      const way = GORGE.tracks.shore;
      const p = way.at(40);
      return { x: p.x, z: p.z, heading: headingOf(-p.dx, -p.dz) };
    })(),
  },
);

// The new town: the town itself, put on its road at the top of the neck facing in, its police
// station and its hospital, each put on the street outside facing along it.
PLACES.push(
  {
    id: 'newtown',
    x: NEWTOWN.x,
    z: NEWTOWN.z,
    // On the avenue, just past the roundabout, looking along it into the town.
    arrive: (() => {
      const p = NEWTOWN.streets.avenue.at(24);
      return { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz) };
    })(),
  },
  {
    id: 'newtown-police',
    x: NEWTOWN.policeBay.x,
    z: NEWTOWN.policeBay.z - 12,
    arrive: (() => {
      const { loop } = NEWTOWN.streets;
      const p = loop.at(loop.nearest(NEWTOWN.policeBay.x - 30, NEWTOWN.policeBay.z).s);
      return { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz) };
    })(),
  },
  {
    id: 'newtown-hospital',
    x: NEWTOWN.ambulanceBay.x - 20,
    z: NEWTOWN.ambulanceBay.z,
    arrive: (() => {
      const { loopSouth } = NEWTOWN.streets;
      const p = loopSouth.at(loopSouth.nearest(NEWTOWN.circus.x, NEWTOWN.ambulanceBay.z - 10).s);
      return { x: p.x, z: p.z, heading: headingOf(-p.dx, -p.dz) };
    })(),
  },
);

// The beach: marked out on its sand, and arrived at behind the first dune, facing the way through it.
PLACES.push({
  id: 'beach',
  x: BEACH.tracks.gap.at(BEACH.tracks.gap.length).x,
  z: BEACH.tracks.gap.at(BEACH.tracks.gap.length).z,
  arrive: (() => {
    const p = BEACH.tracks.gap.at(0);
    return { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz) };
  })(),
});
// The frozen sea: the ice harbour, on its quay facing the icebreaker, and the northern shore, on the way
// up from its quay (the icebreaker lies there by then, for the way back).
PLACES.push(
  {
    id: 'iceharbour',
    x: FROZENSEA.south.x - 25,
    z: FROZENSEA.south.z,
    arrive: { x: FROZENSEA.south.x - 40, z: FROZENSEA.south.z, heading: -Math.PI / 2 },
  },
  {
    id: 'iceshore',
    x: FROZENSEA.north.ship.x - 26,
    z: FROZENSEA.north.ship.z,
    arrive: (() => {
      const { loop } = FROZENSEA.north;
      const p = loop.at(22);
      return { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz) };
    })(),
  },
);
// The far lands, each marked at its middle, with the car put on its road just inside.
for (const land of FAR_LANDS) {
  const p = land.road.at(land.entry + 30);
  PLACES.push({
    id: land.id,
    x: land.x,
    z: land.z,
    arrive: { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz), reach: 420 },
  });
}

// The mountains: the hut on the plateau, the summit with its weather station, the frozen lake in
// the cirque and the old mines' yard (see MOUNTAINS). For the summit the car is put on its track
// a little over fifty metres below the top, facing up it: nearer the top the rails along the drops
// stand too close either side for the longest vehicle to be put down between them.
const summitArrival = (() => {
  const way = MOUNTAINS.tracks.summit;
  const at = way.at(way.length - 52);
  return { x: at.x, z: at.z, heading: headingOf(at.dx, at.dz) };
})();
PLACES.push(
  { id: 'mountains', x: MOUNTAINS.hut.x, z: MOUNTAINS.hut.z },
  { id: 'mountains-summit', x: MOUNTAINS.summit.x, z: MOUNTAINS.summit.z, arrive: summitArrival },
  { id: 'mountains-lake', x: MOUNTAINS.lake.x, z: MOUNTAINS.lake.z },
  { id: 'mountains-mine', x: MOUNTAINS.mineYard.x, z: MOUNTAINS.mineYard.z },
);

/**
 * What lives in the rock town: the climbers' camp on the rim of its square, the beach on its lake with
 * the sand pit across the water, and the animals of the heath, the scarp and the lookout. Everything
 * is placed from the land's own ground (see ROCKTOWN) and kept in the clearings it left for the camp
 * and the beach, or on clear ground (see rocktownIsClear in rocktown.js).
 */
export const ROCKCAMP = (() => {
  const { square, beach } = ROCKTOWN;
  /** A point `r` metres from the square's middle, `degrees` round from east towards south. */
  const round = (degrees, r) => {
    const angle = (degrees * Math.PI) / 180;
    return { x: square.x + Math.cos(angle) * r, z: square.z + Math.sin(angle) * r };
  };
  /** The rotation about the vertical that turns a model's +Z from `from` towards `to`. */
  const towards = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  const tent = ([degrees, r, color]) => {
    const at = round(degrees, r);
    return { ...at, rotation: towards(at, square), radius: 2.1, color };
  };
  /** Where a car stops on the rim of the square, `degrees` round, facing on round the rim away from the road. */
  const rimStop = degrees => {
    const at = round(degrees, 11.5);
    const angle = (degrees * Math.PI) / 180;
    return { ...at, heading: headingOf(Math.sin(angle), -Math.cos(angle)) };
  };
  const kitchenFrom = round(272, 22);
  const kitchenTo = round(278, 22);
  const camp = {
    tents: [
      [128, 19, '#d2603a'],
      [213, 22.5, '#3d7fb0'],
      [196, 22.5, '#d8b43a'],
      [258, 30, '#5d9a5c'],
    ].map(tent),
    /** The fire ring with its log seats, and the stack of split wood beside it. */
    fire: { ...round(243, 21), radius: 2.7, rotation: towards(round(243, 21), square) },
    /** Under the tarp: a table and a stove, with the pump and its trough beside it. */
    kitchen: {
      a: kitchenFrom,
      b: kitchenTo,
      radius: 1.8,
      rotation: towards(round(275, 22), square),
    },
    pump: { a: round(286, 22), b: round(289, 22), radius: 0.6 },
    /** The rack the climbing ropes hang on, beside the nearest tent. */
    rack: { ...round(204.5, 22.5), radius: 0.8, rotation: towards(round(204.5, 22.5), square) },
    /** The washing line between two posts, from the side of a tent. */
    line: { a: round(162, 24.7), b: round(170, 24.7), radius: 0.15 },
    /** The post of pictures where the ways part. */
    sign: { ...round(45, 14.5), radius: 0.45 },
    /** The two rings the firewood is taken to, on the rim of the square by the fire. */
    stops: [rimStop(136), rimStop(190)],
  };

  // The beach: its own frame, `u` along the track and `v` out over the water, in metres from the beach's mark.
  const loop = ROCKTOWN.paths.loop;
  const near = loop.nearest(beach.x, beach.z);
  const along = loop.at(near.s);
  const toward = { x: beach.x - near.sample.x, z: beach.z - near.sample.z };
  const sign = Math.sign(-along.dz * toward.x + along.dx * toward.z) || 1;
  const across = { x: -along.dz * sign, z: along.dx * sign };
  const onBeach = (u, v) => ({ x: beach.x + along.dx * u + across.x * v, z: beach.z + along.dz * u + across.z * v });
  /** The rotation that turns +Z along the track (`yaw` 0) or out over the water. */
  const beachYaw = Math.atan2(along.dx, along.dz);
  const waterYaw = Math.atan2(across.x, across.z);
  const swansAt = ROCKTOWN.spot(-232, -205);

  return {
    camp,
    beach: {
      along: beachYaw,
      across: waterYaw,
      at: onBeach,
      jetty: { ...onBeach(-10, 0), length: 13, width: 1.6, rotation: waterYaw },
      /** The bar across the jetty's landward end. */
      jettyBar: { a: onBeach(-11.4, -2.4), b: onBeach(-8.6, -2.4), radius: 0.3 },
      /** Moored at the jetty, and pulled up on the sand. */
      boats: [
        { ...onBeach(-7.6, 7.5), rotation: waterYaw, radius: 1.0, afloat: true },
        { ...onBeach(0, -4.5), rotation: beachYaw, a: onBeach(-0.8, -4.5), b: onBeach(0.8, -4.5), radius: 0.9 },
      ],
      /** Three small striped huts side by side at the back of the sand. */
      huts: { a: onBeach(18, -9.5), b: onBeach(24, -9.5), radius: 1.1 },
      chair: { ...onBeach(31, -6.5), radius: 0.6, rotation: waterYaw },
      /** Two deckchairs under a sunshade. */
      shade: { ...onBeach(-22, -5.5), radius: 1.7, rotation: waterYaw },
      castle: { ...onBeach(-33, -4.5), radius: 1.2 },
      /** The post the kite's string is tied to, beside the sandcastle, and the kite's flight. */
      kitePost: { ...onBeach(-33, -6.4), radius: 0.15 },
      kite: { height: 22, reach: 28 },
      /** A line of the sand from the track to the water that nothing stands on, for a car to drive down. */
      open: { from: 5, to: 15 },
    },
    swans: { ...swansAt, rx: 10, rz: 5, period: 120, keepOff: 12 },
    /** The sand pit's machine, on a low bank on the lake's south-east shore: where it stands, which way it faces and how big. */
    pit: { x: 782, z: -901.8, rotation: 3.93, scale: 0.6 },
    /** The wild sheep on the heath between the square and the town of towers: they walk off, never run, when a car comes near. */
    herd: {
      kind: 'mouflon',
      manner: { run: 0.95, shy: 12, frisky: 0 },
      ...ROCKTOWN.spot(-326, -92),
      radius: 16,
      count: 7,
      young: 2,
    },
    /** The pair of falcons circles over the scarp by the falls, and one sits on a ledge of a tall tower. */
    falcons: {
      ...ROCKTOWN.spot(-78, -92),
      circles: [
        { radius: 32, height: ROCKTOWN.heath + ROCKTOWN.rise + 26, period: 38, phase: 0 },
        { radius: 46, height: ROCKTOWN.heath + ROCKTOWN.rise + 38, period: 47, phase: 2.4 },
      ],
      nest: { x: 957.1, z: -927 },
    },
    /** The two flat stones by the lookout's track where the lizards sun themselves: metres along the track from its end, and off it. */
    lizards: [
      { back: 26, off: 4.4 },
      { back: 12, off: -4.6 },
    ],
  };
})();
HERDS.push(ROCKCAMP.herd, ...FOOTWORK.herds);

/**
 * The trailers that stand about the map, for a car to hitch and take somewhere (see core/hitch.js).
 * Each has a `bay`, where it stands with its drawbar's tip at (x, z) facing `heading`, the way a car
 * leaves; its `model`, if it is not the one its `id` names; and a `delivery`, the place it is for, if
 * it has one. A delivery has a ring for the car's middle at each of its `stops`, the first for the
 * first trailer taken there and the next for the one after, and the trailer is left with its
 * drawbar's tip at the matching one of its `slots`, facing as they do. A trailer's bay is beside a
 * track, with its drawbar turned a little towards it, so that the ring just ahead of the drawbar is
 * on the car's line.
 */
export const TRAILERS = (() => {
  const track = id => TRACKS.find(entry => entry.id === id).path;
  /**
   * Where a trailer stands `offset` metres to one side of `path` at `s`, driving on along it
   * (`dir` 1, or -1 for the other way), on its right (`side` 1) or left, turned `turn` radians towards it.
   */
  const beside = (path, s, side, { offset = 4.4, turn = 0.6, dir = 1 } = {}) => {
    const p = path.at(s);
    const [tx, tz] = [p.dx * dir, p.dz * dir];
    const [rx, rz] = [-tz, tx];
    const fx = tx * Math.cos(turn) - side * rx * Math.sin(turn);
    const fz = tz * Math.cos(turn) - side * rz * Math.sin(turn);
    return { x: p.x + rx * side * offset, z: p.z + rz * side * offset, heading: headingOf(fx, fz) };
  };
  /** A slot for a trailer's tip, `back` metres behind the middle of a car stopped at `stop`. */
  const slotFor = (stop, back = 2.4) => ({
    x: stop.x + Math.sin(stop.heading) * back,
    z: stop.z + Math.cos(stop.heading) * back,
    heading: stop.heading,
  });

  // The hay wagon, in the upland farm's yard, for the horses at the farm in the outlands: it is
  // left beside the farm's track, across from the paddock's fence.
  const fields = track('fields');
  const hayBay = beside(fields, fields.length - 12, -1, { offset: 4.6, turn: 0.55 });
  const paddock = FARMS[0].paddock;
  const farm = localFrame(FARMS[0].x, FARMS[0].z, FARMS[0].rotation);
  const hayStops = [farm(-5.4, 4), farm(-5.4, 14.6)].map(at => ({ ...at, heading: FARMS[0].rotation }));

  // The boat trailer, beside the shore track a little east of the jetty, for the lakeland's hamlet:
  // the car stops along its shore east of the boathouse, and the boat slides into the water from the trailer.
  const boatBay = beside(track('shore'), 74, -1, { offset: 5, turn: 0.5 });
  const slipStops = [
    { x: 892, z: 1022, heading: -Math.PI / 2 },
    { x: 911, z: 1025.5, heading: -Math.PI / 2 },
  ];

  // The caravan, at the campsite, for a pitch on the lakeland shore beside the track east of the hamlet.
  const caravanBay = { x: 20.5, z: -22, heading: -0.1 };
  const pitchStops = [
    { x: 921, z: 1022.5, heading: headingOf(0.95, 0.3) },
    { x: 921, z: 1030, heading: headingOf(0.95, 0.3) },
  ];

  // The firewood, in the logging camp beside its track near the log piles, for the climbers' camp on the
  // rock town's square: the car stops on the square's rim by the fire, and the logs are stacked there.
  const loggingTrack = track('logging');
  const logsBay = beside(loggingTrack, 63, 1, { offset: 4.2, turn: 0.7 });
  const logStops = ROCKCAMP.camp.stops;

  // The farm trailer, empty, beside the trail a little short of the depot, for any load to go anywhere.
  const flatBay = beside(ROAD, DEPOT.s - 20, -1, { offset: 4.6, turn: 0.55 });

  return [
    {
      id: 'boat',
      bay: boatBay,
      /** Its ground is levelled where it stands on the bank above the water, but not so far as to make a cliff of the bank. */
      bayLevel: 'ground',
      bayRadius: 5,
      bayFalloff: 9,
      delivery: {
        stops: slipStops,
        slots: slipStops.map(stop => slotFor(stop)),
        /** Where the boat comes to float, for each. */
        water: [
          { x: 884, z: 1037 },
          { x: 906, z: 1038 },
        ],
      },
    },
    {
      id: 'hay',
      bay: hayBay,
      /** It is for the horses only while it carries hay (see core/cargo.js). */
      cargo: 'hay',
      delivery: {
        stops: hayStops,
        slots: hayStops.map(stop => slotFor(stop)),
        /** The horses come to the fence nearest the wagon. */
        herd: { x: paddock.x, z: paddock.z, radius: paddock.radius },
      },
    },
    {
      id: 'caravan',
      bay: caravanBay,
      /** The hill rises close behind it, so its levelled ground is small and brought back to the slope quickly. */
      bayRadius: 4.5,
      bayFalloff: 3,
      delivery: { stops: pitchStops, slots: pitchStops.map(stop => slotFor(stop, 2.9)) },
    },
    {
      id: 'logs',
      bay: logsBay,
      /** Beside the logging track, whose bank rises close by: its levelled ground is small. */
      bayRadius: 4.5,
      bayFalloff: 3,
      /** It is for the camp only while it carries logs. */
      cargo: 'logs',
      delivery: { stops: logStops, slots: logStops.map(stop => slotFor(stop, 2.4)) },
    },
    { id: 'flat', bay: flatBay },
    // More for any load to go anywhere: farm trailers at farms and the orchard, tipping trailers by
    // the heaps of sand, gravel, rock and snow, and a firewood trailer, full of logs, at the
    // foothills' sawmill.
    { id: 'flat-farmstead', model: 'flat', bay: { x: 224, z: 275, heading: -2.156 } },
    { id: 'flat-foothills', model: 'flat', bay: { x: -988, z: 779, heading: -2.214 } },
    { id: 'flat-orchard', model: 'flat', bay: { x: -295, z: 455, heading: 2.048 } },
    { id: 'tipper-roadworks', model: 'tipper', bay: { x: -537, z: 180, heading: -1.895 } },
    { id: 'tipper-sandpit', model: 'tipper', bay: { x: 747, z: -876, heading: 1.202 } },
    { id: 'tipper-quarry', model: 'tipper', bay: { x: -609, z: 1192, heading: 2.109 } },
    { id: 'tipper-mine', model: 'tipper', bay: { x: -221, z: -595, heading: 1.019 } },
    { id: 'tipper-winter', model: 'tipper', bay: { x: 494, z: -619, heading: -0.937 } },
    { id: 'logs-sawmill', model: 'logs', load: 'logs', bay: { x: -654, z: 855, heading: 1.418 } },
  ];
})();

/**
 * The places a load can be had (see core/cargo.js): a stack of hay at a farm, logs at a logging
 * camp, blocks of stone at a quarry, a heap of sand at a sand pit and so on, each beside a way with
 * a ring on the ground beside it for a car with room for that kind. `stop` is where the car's middle
 * stands, off the way, and `stock` where the middle of the stack stands, facing along it (its length
 * along the way). By a heap of a loose load an excavator (`machine`) stands between the ring and the
 * heap, facing the heap, to load the car. What else stands within its reach, if anything, is
 * `beside` it: the arm goes over that.
 */
export const CARGO_SITES = [
  { id: 'logging-logs', kind: 'logs', stop: { x: -730, z: 194 }, stock: { x: -727, z: 192.9, heading: -1.4 } },
  { id: 'logging-planks', kind: 'planks', stop: { x: -743, z: 188.6 }, stock: { x: -743.4, z: 185.4, heading: -1.42 } },
  { id: 'farm-hay', kind: 'hay', stop: { x: -66, z: 21 }, stock: { x: -63.3, z: 19.3, heading: -2.56 } },
  { id: 'farmstead-hay', kind: 'hay', stop: { x: 245, z: 308 }, stock: { x: 245.3, z: 311.2, heading: -2.59 } },
  { id: 'horses-hay', kind: 'hay', stop: { x: 595, z: 489 }, stock: { x: 597.1, z: 486.6, heading: 0.87 } },
  { id: 'goats-hay', kind: 'hay', stop: { x: 235.6, z: -754.4 }, stock: { x: 238.7, z: -753.6, heading: 2.84 } },
  { id: 'foothills-hay', kind: 'hay', stop: { x: -998.7, z: 774.2 }, stock: { x: -999.9, z: 771.2, heading: 2.37 } },
  { id: 'orchard-apples', kind: 'apples', stop: { x: -287, z: 447 }, stock: { x: -284.3, z: 448.7, heading: -0.54 } },
  { id: 'mine-stone', kind: 'stone', stop: { x: -237, z: -616 }, stock: { x: -239.7, z: -617.8, heading: 0.25 } },
  { id: 'roadworks-sacks', kind: 'sacks', stop: { x: -512, z: 186 }, stock: { x: -509, z: 187, heading: -1.39 } },
  { id: 'sandpit-sacks', kind: 'sacks', stop: { x: 776, z: -888.8 }, stock: { x: 776, z: -892, heading: -1.52 } },
  {
    id: 'quarry-stone',
    kind: 'stone',
    stop: { x: -522.7, z: 1184.6 },
    stock: { x: -519.5, z: 1184.5, heading: -0.05 },
  },
  { id: 'quarry-sacks', kind: 'sacks', stop: { x: -595.7, z: 1166.6 }, stock: { x: -593.6, z: 1169, heading: 2.87 } },
  {
    id: 'quarry-blocks',
    kind: 'stone',
    stop: { x: -590.8, z: 1136.4 },
    stock: { x: -587.8, z: 1137.4, heading: 2.87 },
  },
  {
    id: 'sawmill-planks',
    kind: 'planks',
    stop: { x: -633.7, z: 865.8 },
    stock: { x: -631.5, z: 863.5, heading: -2.3 },
  },
  { id: 'sawmill-logs', kind: 'logs', stop: { x: -642.7, z: 857.8 }, stock: { x: -640.5, z: 855.5, heading: -2.29 } },
  {
    id: 'sandpit-sand',
    kind: 'sand',
    stop: { x: 752, z: -886 },
    stock: { x: 749.3, z: -896.1, heading: -1.4 },
    machine: { x: 750.8, z: -890.6, heading: 0.26 },
  },
  {
    id: 'desert-sand',
    kind: 'sand',
    stop: { x: -136, z: 854 },
    stock: { x: -137.1, z: 864.3, heading: 1.42 },
    machine: { x: -136.5, z: 858.8, heading: 3.04 },
  },
  {
    id: 'roadworks-gravel',
    kind: 'gravel',
    stop: { x: -548, z: 204 },
    stock: { x: -538.3, z: 200.3, heading: 0.31 },
    machine: { x: -543.5, z: 202.3, heading: -1.21 },
  },
  {
    id: 'quarry-gravel',
    kind: 'gravel',
    stop: { x: -598, z: 1189 },
    stock: { x: -598, z: 1178.6, heading: -1.53 },
    machine: { x: -598, z: 1184.2, heading: 0 },
  },
  {
    id: 'mine-rocks',
    kind: 'rocks',
    stop: { x: -225, z: -608 },
    stock: { x: -214.8, z: -610.2, heading: 0.24 },
    machine: { x: -220.3, z: -609, heading: -1.36 },
  },
  {
    id: 'winter-snow',
    kind: 'snow',
    stop: { x: 494, z: -646 },
    stock: { x: 500.2, z: -654.4, heading: -2.31 },
    machine: { x: 496.9, z: -649.9, heading: -0.64 },
  },
  {
    id: 'lofoten-snow',
    kind: 'snow',
    stop: { x: -1120, z: -1042 },
    stock: { x: -1126.7, z: -1034.1, heading: 0.9 },
    machine: { x: -1123.1, z: -1038.3, heading: 2.44 },
  },
  {
    id: 'farm-earth',
    kind: 'earth',
    stop: { x: -66, z: 46 },
    stock: { x: -75.3, z: 50.6, heading: -2.71 },
    machine: { x: -70.3, z: 48.1, heading: 2.03 },
    // The farm's tractor is parked by the heap (see MUD_HOLE).
    beside: { x: MUD_HOLE.tractor.x, z: MUD_HOLE.tractor.z, radius: 2.2, height: 3 },
  },
];

/**
 * A pad that is a box in the frame of a place, from `x0` to `x1` across it and `z0` to `z1` out of its front, instead of
 * a circle: `level`, or as high as the land at its middle.
 */
function boxPad(frame, { x0, x1, z0, z1 }, falloff, level) {
  const box = { halfX: (x1 - x0) / 2, halfZ: (z1 - z0) / 2, rotation: frame.rotation };
  const middle = inFrame(frame, (x0 + x1) / 2, (z0 + z1) / 2);
  return { ...middle, radius: Math.hypot(box.halfX, box.halfZ), falloff, level, box };
}

/**
 * Ground that flattens so buildings and camp furniture sit on level ground: to its natural
 * height, or to `level` where one is given, or to the height of the ground as it is by then (the
 * valley floor beside a river, say) for a `level` of 'ground'.
 */
export const PADS = [
  ...[...FJORD_VILLAGE.houses, ...FJORD_VILLAGE.boathouses].map(({ x, z, level }) => ({
    x,
    z,
    level,
    radius: 6,
    falloff: 5,
  })),
  // The church is seventeen metres long, and lies along the slope.
  { x: FJORD_VILLAGE.church.x, z: FJORD_VILLAGE.church.z, level: FJORD_VILLAGE.church.level, radius: 9, falloff: 7 },
  ...FARMS.map(({ x, z }) => ({ x, z, radius: 16, falloff: 10 })),
  // Each plot of the village has the round pad that the valley's rocks and bushes were dealt on, and that is not to
  // change: how steep the ground is at its edge decides where they stand, and one more or one fewer deals all that
  // come after it again. A house is longer than the pad is wide, so the ground under whatever of it reaches out of
  // the pad is levelled with it, from the house's middle to the far side of each of its parts and half a step
  // more, falling away within three metres. The houses' places along the road are chosen for that to move nothing.
  ...VILLAGE.houses.flatMap(house => [
    { x: house.plot.x, z: house.plot.z, radius: 6, falloff: 6 },
    ...house.solid.map(([x, z, width, depth]) => {
      const [x0, x1] = [Math.min(0, x - width / 2 - 0.6), Math.max(0, x + width / 2 + 0.6)];
      const [z0, z1] = [Math.min(0, z - depth / 2 - 0.6), Math.max(0, z + depth / 2 + 0.6)];
      return boxPad(house, { x0, x1, z0, z1 }, 3, 'ground');
    }),
  ]),
  // Under the whole of the fire station, its yard and the lawn beside it, a little lower than the land there for the
  // drive down to the road to be no steeper than it need be; and under the school and the flats behind it.
  boxPad(VILLAGE.fireStation, { x0: -19, x1: 18.4, z0: -24, z1: 23.6 }, 8, 51.1),
  ...[VILLAGE.school, VILLAGE.flats].map(({ across, out, width, depth, level }) =>
    boxPad(
      VILLAGE.fireStation,
      { x0: across - width / 2 - 1, x1: across + width / 2 + 1, z0: out - depth / 2 - 1, z1: out + depth / 2 + 3 },
      8,
      level,
    ),
  ),
  ...PONDS.map(({ x, z, radius }) => ({ x, z, radius: radius + 5, falloff: 8 })),
  { x: CAMP.x - 4, z: CAMP.z - 2, radius: 11, falloff: 16 },
  { x: CABIN.x, z: CABIN.z, radius: 9, falloff: 8 },
  { x: FARM.x, z: FARM.z, radius: 20, falloff: 10 },
  { x: TOWER.x, z: TOWER.z, radius: 7, falloff: 8 },
  { x: WINDMILL.x, z: WINDMILL.z, radius: 8, falloff: 8 },
  { x: JETTY.x - 10, z: JETTY.z + 1, radius: 4, falloff: 10 },
  { x: CHATA.x, z: CHATA.z, radius: 15, falloff: 16 },
  ...BUNKERS.map(bunker => ({ ...bunker, radius: 4.5, falloff: 6 })),
  { x: ROADWORKS.site.x, z: ROADWORKS.site.z, radius: 14, falloff: 10 },
  { x: HELIPAD.x, z: HELIPAD.z, radius: 10.5, falloff: 7 },
  { x: CHAPEL.x, z: CHAPEL.z, radius: 5, falloff: 6 },
  { x: ORCHARD.stall.x, z: ORCHARD.stall.z, radius: 4, falloff: 5 },
  { x: SUMMIT.x, z: SUMMIT.z, radius: 8, falloff: 10 },
  { x: FARMSTEAD.x, z: FARMSTEAD.z, radius: 12, falloff: 10 },
  // The trailers' bays, and where each is taken, are levelled where the trailer and its ring stand.
  ...TRAILERS.flatMap(({ bay, bayLevel = 'ground', bayFalloff = 6, bayRadius = 6.5, delivery }) =>
    [{ ...bay, level: bayLevel }, ...(delivery?.slots ?? []).map(slot => ({ ...slot, level: 'ground' }))].map(
      ({ x, z, heading, level }, i) => ({
        x: x + Math.sin(heading) * 0.3,
        z: z + Math.cos(heading) * 0.3,
        radius: i === 0 ? bayRadius : 6.5,
        falloff: i === 0 ? bayFalloff : 6,
        level,
        land: inLakeland(x, z),
        laid: inRocktown(x, z) ? 'rocktown' : inFoothills(x, z) ? 'foothills' : undefined,
      }),
    ),
  ),
  // Cut into the slope a little above the trail, so the yard runs gently up from it.
  { x: DEPOT.x, z: DEPOT.z, radius: 17, falloff: 9, level: 1 },
  { ...inFrame(DEPOT, DEPOT.apron.lx, 3), radius: 9, falloff: 6, level: 1 },
  // The petrol station, the houses and the wind pump in the desert.
  { x: DESERT.station.x, z: DESERT.station.z, radius: 9, falloff: 6 },
  ...DESERT.houses.map(({ x, z }) => ({ x, z, radius: 5.5, falloff: 5 })),
  { x: DESERT.windpump.x, z: DESERT.windpump.z, radius: 4, falloff: 5 },
  // The fishing hut on the river bank, with its yard.
  { x: FISHING.x, z: FISHING.z, radius: 6, falloff: 6, level: 'ground' },
  // The plane lies on level ground, the mine's yard is cut into the hillside, and the logging
  // camp's glade is trodden flat.
  { x: CRASH.x, z: CRASH.z, radius: 9, falloff: 8 },
  { x: MINE.yard.x, z: MINE.yard.z, radius: 8, falloff: 6 },
  { x: MINE.headframe.x, z: MINE.headframe.z, radius: 3.5, falloff: 5 },
  { x: MINE.shed.x, z: MINE.shed.z, radius: 3.5, falloff: 5 },
  { x: LOGGING.x, z: LOGGING.z, radius: 16, falloff: 12 },
  // On the Lofoten coast the quay's land end is raised to the ramp, and each building's ground is
  // levelled where it stands.
  { ...LOFOTEN.place(0, -2), radius: 3.5, falloff: 8, level: LOFOTEN_QUAY.low - 0.03 },
  ...LOFOTEN.cabins.map(({ x, z }) => ({ x, z, radius: 4.5, falloff: 4, level: 'ground' })),
  ...LOFOTEN.houses.map(({ x, z }) => ({ x, z, radius: 6, falloff: 5, level: 'ground' })),
  { x: LOFOTEN.church.x, z: LOFOTEN.church.z, radius: 9, falloff: 6, level: 'ground' },
  { x: LOFOTEN.lighthouse.x, z: LOFOTEN.lighthouse.z, radius: 5, falloff: 6, level: 'ground' },
  // The lakeland's, laid with it (`land`): the square at the end of its road, the hamlet's
  // buildings and the top of the crag. The castle's yard is the level top of the island's knoll.
  { x: LAKELAND.square.x, z: LAKELAND.square.z, radius: 12, falloff: 10, level: 'ground', land: true },
  ...LAKELAND.hamlet.houses.map(({ x, z }) => ({ x, z, radius: 6, falloff: 5, level: 'ground', land: true })),
  // The boathouse's is an oblong, cut into the bank half a metre over the water: the shed's own footprint and a
  // step of the ground's grid round it, without which the ground under its walls is not level.
  {
    ...boxPad(LAKELAND.hamlet.boathouse, { x0: -6, x1: 6, z0: -7, z1: 5.5 }, 3, LAKELAND.level + 0.55),
    land: true,
  },
  { x: LAKELAND.crag.x, z: LAKELAND.crag.z, radius: 8, falloff: 8, level: 'ground', land: true },
  // The rock town's square, the lookout at the end of the way up and the top of the castle rock.
  { x: ROCKTOWN.square.x, z: ROCKTOWN.square.z, radius: 18, falloff: 12, level: 'ground', laid: 'rocktown' },
  { x: ROCKTOWN.lookout.x, z: ROCKTOWN.lookout.z, radius: 8, falloff: 8, level: 'ground', laid: 'rocktown' },
  { x: ROCKTOWN.castle.x, z: ROCKTOWN.castle.z, radius: 11, falloff: 4, level: 'ground', laid: 'rocktown' },
  // The foothills' sites (see FOOTHILLS.pads): the square, the village's plots, the petrol station,
  // the station's building, the mill, the farm, the sawmill, the top of the hill in the middle and
  // the chateau's knoll.
  ...FOOTHILLS.pads.map(pad => ({ ...pad, level: 'ground', laid: 'foothills' })),
  ...FOREST.pads.map(pad => ({ ...pad, laid: 'forest' })),
  // The harbour's sites and the island's (see HARBOUR.pads and ISLAND.pads), laid with them.
  ...HARBOUR.pads.map(pad => ({ ...pad, level: 'ground', laid: 'harbour' })),
  ...ISLAND.pads.map(pad => ({ ...pad, level: 'ground', laid: 'island' })),
];

// The mountains' sites (see MOUNTAINS.pads): the two huts, the chair lift's stations, the lookout
// over the cirque and the north portal of the mine.
PADS.push(
  ...MOUNTAINS.pads.map(({ x, z, radius, falloff, level }) => ({
    x,
    z,
    radius,
    falloff,
    level: level ?? 'ground',
    laid: 'mountains',
  })),
);

// The gorge's sites (see GORGE.pads): the yard at the dam's south end, the castle's courtyard, the
// power station's yard, the lookout, the landing stage and the dam's gatehouse.
PADS.push(...GORGE.pads.map(pad => ({ ...pad, laid: 'gorge' })));

function patchOnRoad(x, z) {
  const p = nearestRoadSample(x, z);
  return { x: p.x, z: p.z };
}

/** The point `fraction` of the way along a side track. */
function patchOnTrack(id, fraction) {
  const { path } = TRACKS.find(track => track.id === id);
  const p = path.at(path.length * fraction);
  return { x: p.x, z: p.z };
}

/** Special driving surfaces. Ellipses with radii rx/rz. */
export const SURFACES = [
  { id: 'puddle', ...patchOnRoad(40, 110), rx: 9, rz: 6 },
  { id: 'leaves', ...patchOnRoad(-150, 40), rx: 20, rz: 18 },
  // Muddy stretches of the side tracks.
  { id: 'mud', ...patchOnTrack('farm', 0.5), rx: 6, rz: 6 },
  { id: 'mud', ...patchOnTrack('tower', 0.5), rx: 7, rz: 6 },
  { id: 'mud', ...patchOnTrack('fields', 0.5), rx: 8, rz: 7 },
  // Churned-up mud round the hole.
  { id: 'mud', x: MUD_HOLE.x, z: MUD_HOLE.z, rx: MUD_HOLE.radius + 0.8, rz: MUD_HOLE.radius + 0.8 },
  // In the forest: deep mud on the bog track round the firmer edge of the bog, and on the hard trail
  // its steep muddy pitch, its ruts and a wet hollow on the way back.
  ...[
    ['forest-bog', 150, 8, 6],
    ['forest-bog', 300, 9, 6],
    ['forest-bog', 430, 8, 6],
    ['forest-bog', 560, 7, 6],
    ['forest-trail', 186, 6, 12],
    ['forest-trail', 52, 5, 13],
    ['forest-trail', 568, 6, 9],
    ['forest-trail', 913, 5, 13],
  ].map(([track, s, rx, rz]) => {
    const { x, z, dx, dz } = TRACKS.find(t => t.id === track).path.at(s);
    // Long along the way, turned as it runs, which an upright oval can only be roughly.
    return { id: 'mud', x, z, rx: Math.abs(dx) * rz + Math.abs(dz) * rx, rz: Math.abs(dz) * rz + Math.abs(dx) * rx };
  }),
];

export function surfaceAt(x, z) {
  const patch = SURFACES.find(p => Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) < 1);
  return patch ? patch.id : inSand(x, z) ? 'sand' : 'grass';
}

export function lakeDistance(x, z) {
  return Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
}

/** Animals that live in the valley. Walking groups shuttle between two points. */
export const HABITATS = {
  deer: { start: { x: -40, z: 62 }, end: { x: 4, z: 82 }, count: 2, wait: 7, duration: 20 },
  ducks: { start: { x: 92, z: -104 }, end: { x: 102, z: -134 }, count: 4, wait: 11, duration: 16 },
  sheep: { x: -44, z: 80, count: 5 },
  burrow: { x: -161, z: 30 },
  cows: { count: 3 },
  fox: { start: { x: 166, z: 62 }, end: { x: 204, z: 104 }, count: 1, wait: 9, duration: 14 },
  woodFox: { start: { x: -198, z: -98 }, end: { x: -232, z: -136 }, count: 1, wait: 12, duration: 20 },
  /** A fox hunting mice in the long grass at the edge of the upland fields. */
  mousingFox: fieldPoint(-74, 22),
  geese: { x: -20, z: 10, radius: 170, height: 58, period: 80 },
  eagle: { x: SERLICH.x, z: SERLICH.z, radius: 34, height: 30, period: 38 },
  /** Sea eagles circling above the Lofoten bay and the shore, `height` above the water. */
  seaEagles: [
    { x: FJORD.bay.x, z: FJORD.bay.z, radius: 95, height: 42, period: 52, phase: 0 },
    { x: FJORD.bay.x, z: FJORD.bay.z, radius: 130, height: 60, period: 66, phase: 3.1 },
  ],
};

/** Small glades kept clear of trees and rocks, a few metres across. */
export const GLADES = [
  { x: -71, z: 121 }, // behind the cabin
  { x: 176, z: -64 }, // down by the creek, under the bridge
  { x: 211.5, z: -70 }, // beside the waterfall pool
  { ...ROAD.offset(TUNNEL.s + 6, 5.4) }, // in the tunnel
  { x: -170, z: 58 }, // in the autumn grove
  { x: -144, z: -40 }, // above the trail west of the lake
  { x: 40, z: -318 }, // on the northern ridge
  { x: 64, z: 262 }, // on the southern hills
  { x: -318, z: 70 }, // far out west
  { x: 268, z: 96 }, // on the eastern slopes
];

/** The loop the wolf pack roams, on the slopes below the summit. */
export const WOLF_ROUTE = createPath(
  [
    [-226, -268],
    [-186, -262],
    [-160, -290],
    [-168, -330],
    [-205, -342],
    [-232, -308],
  ],
  { closed: true },
);

/** Farmyards where chickens peck about, in each farm's own frame. */
export const YARDS = [
  { x: FARM.x, z: FARM.z, rotation: FARM.rotation, x0: -4, x1: 3, z0: -1, z1: 6, hens: 6 },
  { x: FARMSTEAD.x, z: FARMSTEAD.z, rotation: FARMSTEAD.rotation, x0: -6, x1: 4, z0: 2.5, z1: 8, hens: 4 },
  ...FOOTWORK.yards,
];

// --- Lookouts ------------------------------------------------------------------------------
// Places where a car left standing for a few seconds gets the view (see core/views.js). Each is
// a circle `radius` metres round where the car would naturally stop, and the `bearing` to look
// along, as atan2(dx, dz) of a point out in that direction.

export const LOOKOUTS = [
  ...FAR_LANDS.flatMap(land => land.lookouts ?? []),
  // The levelled top of the rough trail, looking out over the outlands to the village.
  { id: 'rough', x: ROUGH.lookout.x, z: ROUGH.lookout.z, radius: 9, bearing: 0.5, zoom: 2, pitch: 0.12 },
  // The end of the summit track beside the tower, looking out over the lake.
  { id: 'summit', x: -300, z: -320, radius: 12, bearing: 0.9 },
  // The end of the track below the fire tower on the southern knoll, looking south-west over the farm and the lake.
  { id: 'tower', x: 100, z: 186, radius: 10, bearing: 3.9 },
  // The end of the jetty, looking east along the lake to the waterfall.
  { id: 'jetty', x: JETTY.x, z: JETTY.z - 14, radius: 7, bearing: 2.3 },
  // The rim of the fjord where the track starts down, looking down on the village and its harbour.
  { id: 'fjord', x: -564, z: -541, radius: 9, bearing: 3.0 },
  // The end of the fishing track by the hut, looking up the river to the red mesas.
  { id: 'fishing', x: -435, z: 595, radius: 9, bearing: 0.8 },
  // The end of the road to the Lofoten lighthouse, looking back over the bay to the village.
  { id: 'lofoten', x: -891, z: -1082, radius: 9, bearing: 5.9 },
  // The hairpin on the track up to the hut on the summit, looking over the valley and the lake.
  { id: 'chata', x: 187, z: -183, radius: 9, bearing: 4.9 },
  // The top of the crag in the lakeland, looking down on the island, its castle and the two bridges.
  {
    id: 'crag',
    x: LAKELAND.crag.x,
    z: LAKELAND.crag.z,
    radius: 9,
    bearing: Math.atan2(LAKELAND.castle.x - LAKELAND.crag.x, LAKELAND.castle.z - LAKELAND.crag.z),
  },
  // The end of the way up in the rock town, on the edge of the scarp, looking down on the lake and the heath.
  (() => {
    const lake = ROCKTOWN.spot(ROCKTOWN.lake.a, ROCKTOWN.lake.c);
    const { x, z } = ROCKTOWN.lookout;
    // Looking over the lake, towards the beach on its far side.
    return { id: 'rocktop', x, z, radius: 9, bearing: Math.atan2(lake.x - x, lake.z - z) };
  })(),
  // The top of the hill in the middle of the foothills, looking up the basin to the viaduct and the dam.
  (() => {
    const { x, z } = FOOTHILLS.lookout;
    const dam = FOOTHILLS.spot(FOOTHILLS.dam.a, 0);
    return { id: 'foot-view', x, z, radius: 9, bearing: Math.atan2(dam.x - x, dam.z - z) };
  })(),
  // The forest's loop where it passes the lake, looking over the dark water to the wall of its corrie.
  (() => {
    const { shore, lake } = FOREST;
    return { id: 'forest-lake', ...shore, radius: 9, bearing: Math.atan2(lake.x - shore.x, lake.z - shore.z) };
  })(),
  // The hill above the harbour, looking out over the quays and the shipyard to the island.
  (() => {
    const { x, z } = HARBOUR.lookout;
    return { id: 'harbour', x, z, radius: 9, bearing: Math.atan2(1330 - x, 110 - z) };
  })(),
  // The rim of the island's crater, looking down across the lava in it and out to sea.
  (() => {
    const { crater, cone } = ISLAND;
    const { x, z } = crater;
    return { id: 'island-crater', x, z, radius: 8, bearing: Math.atan2(cone.x - x, cone.z - z), pitch: 0.2 };
  })(),
];

// The mountains' two views (see MOUNTAINS): from the summit's top, looking back down the plateau
// to the pass, and from the lookout on the cirque's rim, down on to the frozen lake.
LOOKOUTS.push(
  (() => {
    // On the top, a little in from where the track comes up on to it.
    const { summit, pass, tracks } = MOUNTAINS;
    const end = tracks.summit.at(tracks.summit.length);
    const k = 8 / Math.hypot(end.x - summit.x, end.z - summit.z);
    const [x, z] = [end.x + (summit.x - end.x) * k, end.z + (summit.z - end.z) * k];
    return { id: 'mtn-summit', x, z, radius: 10, bearing: Math.atan2(pass.x - x, pass.z - z) };
  })(),
  { id: 'mtn-cirque', x: MOUNTAINS.lookout.x, z: MOUNTAINS.lookout.z, radius: 8, bearing: MOUNTAINS.lookout.bearing },
);

// --- Machines at work ----------------------------------------------------------------------------

/**
 * The snow plough's round on the outer road: from `from` to `to` metres along it, which keeps
 * clear of the bridges either side and goes over the one between, with the junction of the road
 * from the north in the stretch.
 */
export const SNOW_PLOUGH = {
  from: OUTER_ROAD.nearest(...polar(296.5, 800)).s,
  to: OUTER_ROAD.nearest(...polar(330.4, 800)).s,
};

/**
 * The road crew resurfacing a stretch of the outer road in the west, from `from` to `to` metres
 * along it. They work one half of the road at a time, `side` first (positive is the right of the
 * way the road runs), with the other half left open; `from` and `to` are the ends of the stretch
 * and `zone` the length of road either side, from which the traffic keeps to the open half.
 */
export const ROAD_CREW = (() => {
  const from = OUTER_ROAD.nearest(...polar(266.5, 830)).s;
  return { from, to: from + 240, side: -1, zone: 32 };
})();

/**
 * Haymaking on the meadow beside the horse farm, in the farm's own frame (see `FARMS`): five rows
 * of cut hay `spacing` metres apart, the first at `x0`, running from `z0` to `z1` metres from the
 * yard, which the baler makes into round bales. The lorry that carries them waits at `park`, by
 * the field, and takes them to the stack by the barn, which `stack` gives the middle of.
 */
export const HAYMAKING = (() => {
  const farm = FARMS.find(entry => entry.id === 'horses');
  return {
    farm,
    local: localFrame(farm.x, farm.z, farm.rotation),
    rows: 5,
    spacing: 6,
    x0: 104,
    z0: -5,
    z1: 25,
    park: { x: 138, z: 12 },
    stack: { x: 26, z: -10.5 },
  };
})();
