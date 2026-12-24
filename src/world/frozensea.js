// The lie of the frozen sea in the north-east: the ice harbour on the mainland, the way the
// icebreaker sails, and the snowy shore it sails to. Pure data and geometry, laid out by layout.js
// (see FROZENSEA there), which passes in what it shares with the other coasts. The ice itself is in
// seaice.js, the ship in icebreaker.js and what stands ashore in landmarks/frozensea.js.
import { fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { ICE_HULL } from '../core/ferry.js';
import { createPath } from './path.js';

/** How high the thick ice by the northern shore lies over the water: a car drives on it. */
const ICE_RISE = 0.6;

/**
 * The frozen sea. `level` is the sea's, `quay` how high its quays are, `line(k)` the ground's grid
 * lines from west to east, `ferryQuay` and `polygonDistance` are layout.js's own, and `inland(x, z)`
 * is how far a point is outside the fence of the rock town, the land it borders on.
 *
 * The ice harbour (`south`) lies on the mainland's shore in a cove cut into the cliffs beyond the
 * rock town, at the end of a gravel road (`road`) that leaves the rock town's loop, crosses its heath
 * and comes down through the coast's hills into the snow. From its quay the icebreaker sails out
 * through the ice, turns north along the snowy cliffs and comes in to the northern shore's quay.
 * That shore (`north`) is a low snowfield in front of a glacier: a track (`loop`) goes round it, up on
 * to a hill to a lookout (`lookoutWay`) and by a trapper's hut, and out on to thick ice (`iceWay`)
 * marked with poles, with a ship frozen in it, as far as a ridge of ice blocks piled up all round.
 */
export function layFrozenSea({ level, quay, line, ferryQuay, polygonDistance, inland }) {
  const ice = level + ICE_RISE;

  // --- The ice harbour ------------------------------------------------------------------------

  const south = (() => {
    const [x, z] = [line(98), -590];
    const road = createPath([
      [1133.6, -690],
      [1153, -691],
      [1178, -682],
      [1206, -661],
      [1238, -643],
      [1284, -634],
      [1340, -631],
      [1396, -622],
      [1442, -602],
      [1478, -591],
      [1500, -590],
    ]);
    return {
      x,
      z,
      road,
      /** Where its road starts to come down to the shore, and where it is level with the quay. */
      descent: { from: road.nearest(1352, -631).s, to: road.nearest(1462, -595).s },
      quay: ferryQuay(x, z, Math.PI / 2, level, ICE_HULL),
      /** The level ground behind the quay. */
      flat: { x0: 1458, x1: x, z0: -623, z1: -556.5 },
      /** The fence: round the cove, out over the ice past the quay, and open to the rock town's heath. */
      outline: [
        [1392, -640],
        [1442, -634],
        [1462, -634],
        [1516, -626],
        [1516, -612],
        [1560, -612],
        [1560, -568],
        [1516, -568],
        [1516, -553],
        [1462, -550],
        [1440, -576],
        [1396, -600],
      ],
    };
  })();

  // --- The northern shore ---------------------------------------------------------------------

  const north = (() => {
    const [x, z] = [1700, -1262];
    const loop = createPath(
      [
        [1700, -1300],
        [1701, -1345],
        [1694, -1400],
        [1676, -1444],
        [1636, -1466],
        [1580, -1468],
        [1524, -1458],
        [1490, -1430],
        [1500, -1392],
        [1540, -1352],
        [1588, -1322],
        [1640, -1302],
        [1676, -1292],
      ],
      { closed: true },
    );
    const lookout = { x: 1598, z: -1396, radius: 9, height: 17 };
    return {
      x: 1610,
      z: -1385,
      quayX: x,
      quayZ: z,
      quay: ferryQuay(x, z, 0, level, ICE_HULL),
      /** The level ground behind the quay, with the sea along its east side too. */
      flat: { x0: 1684, x1: 1712, z0: -1290, z1: z },
      loop,
      /** From the quay up to the loop. */
      quayRoad: createPath([
        [x, z - 0.5],
        [x, z - 12],
        [x + 0.4, z - 26],
        [1700.6, -1304],
      ]),
      lookout,
      /** Up round the hill in the middle, from the loop's south side to its top. */
      lookoutWay: createPath([
        [1540, -1352],
        [1553, -1368],
        [1550, -1392],
        [1556, -1420],
        [1582, -1436],
        [1612, -1434],
        [1632, -1416],
        [1630, -1396],
        [1614, -1390],
        [1602, -1394],
      ]),
      /** Down on to the ice, out round the ship frozen in it and back up on to the loop. */
      iceWay: createPath([
        [1701, -1345],
        [1716, -1340],
        [1738, -1332],
        [1762, -1336],
        [1774, -1360],
        [1775, -1396],
        [1772, -1432],
        [1756, -1452],
        [1732, -1450],
        [1712, -1434],
        [1684, -1428],
      ]),
      /** The thick ice a car may drive on: out from the shore as far as a ridge of ice all round it. */
      ice: [
        [1690, -1300],
        [1744, -1296],
        [1782, -1310],
        [1788, -1350],
        [1789, -1440],
        [1780, -1482],
        [1752, -1493],
        [1690, -1494],
      ],
      ship: { x: 1748, z: -1392, rotation: 0.16 },
      hut: { x: 1652, z: -1322, rotation: Math.PI },
      /** The ridge of ice blocks round the thick ice, from the quay to the foot of the glacier. */
      ridge: [
        [1711.8, -1288],
        [1713, -1296],
        [1722, -1297],
        [1744, -1294],
        [1784, -1308],
        [1790, -1350],
        [1791, -1440],
        [1782, -1484],
        [1752, -1496],
      ],
      /** Where the animals out on the sea ice are, each on ice that is whole that far round. */
      wild: {
        seals: [
          { x: 1806, z: -1338, radius: 7, count: 3 },
          { x: 1807, z: -1424, radius: 8, count: 4 },
        ],
        walrus: { x: 1757, z: -1270, radius: 9, count: 6 },
        bears: { x: 1884, z: -1396, radius: 16, count: 3, young: 2 },
      },
      /** The front of the glacier, from its west end to where it meets the sea and turns back north. */
      glacier: [
        [1446, -1478],
        [1492, -1494],
        [1560, -1500],
        [1630, -1498],
        [1690, -1503],
        [1730, -1500],
        [1762, -1510],
        [1772, -1550],
        [1764, -1640],
        [1756, -1800],
      ],
      outline: [
        [1438, -1424],
        [1476, -1362],
        [1530, -1312],
        [1600, -1282],
        [1652, -1266],
        [1678, -1260],
        [1678, -1214],
        [1722, -1214],
        [1722, -1260],
        [1728, -1284],
        [1746, -1290],
        [1788, -1304],
        [1796, -1350],
        [1796, -1444],
        [1786, -1490],
        [1754, -1502],
        [1690, -1500],
        [1630, -1495],
        [1560, -1496],
        [1496, -1490],
        [1448, -1470],
      ],
    };
  })();

  // --- The way across -------------------------------------------------------------------------

  /**
   * The way the icebreaker sails: straight out from the ice harbour, round to the north on a wide
   * bend, along the cliffs, and straight in to the northern quay. It is never tighter than 90 metres
   * round, and the last 105 metres at either end are straight, with room to turn round in.
   */
  const lane = (() => {
    const [from, to] = [south.quay.dock, north.quay.dock];
    const points = [0, 35, 70, 105].map(k => [from.x + k, from.z]);
    // Round to the north, a quarter of a circle.
    const radius = 1762 - (from.x + 105);
    for (let k = 1; k <= 8; k++) {
      const a = (k / 8) * (Math.PI / 2);
      points.push([from.x + 105 + radius * Math.sin(a), from.z - radius * (1 - Math.cos(a))]);
    }
    // And over to the line of the northern quay, on two bends that match.
    const across = 1762 - to.x;
    const turn = Math.acos(1 - across / 2 / 170);
    const end = to.z + 105;
    const start = end + 2 * 170 * Math.sin(turn);
    for (let z = points.at(-1)[1] - 40; z > start + 20; z -= 40) points.push([1762, z]);
    for (let k = 0; k <= 5; k++) {
      const a = (k / 5) * turn;
      points.push([1762 - 170 * (1 - Math.cos(a)), start - 170 * Math.sin(a)]);
    }
    for (let k = 4; k >= 0; k--) {
      const a = (k / 5) * turn;
      points.push([to.x + 170 * (1 - Math.cos(a)), end + 170 * Math.sin(a)]);
    }
    for (const k of [70, 35, 0]) points.push([to.x, to.z + k]);
    return createPath(points);
  })();

  // --- Questions asked of it ------------------------------------------------------------------

  /** The box round all of it, the lane included, so a point far from it is turned away at once. */
  const box = { x0: 1120, x1: 1800, z0: -1800, z1: -470 };
  const outSouth = (x, z) => (z > -500 || z < -700 || x < 1350 ? Infinity : polygonDistance(south.outline, x, z));
  const outNorth = (x, z) => (z > -1150 || x < 1330 ? Infinity : polygonDistance(north.outline, x, z));
  /** How far a point is outside the two fences: negative inside either. */
  const outside = (x, z) => Math.min(outSouth(x, z), outNorth(x, z));
  /** How far a point is from the edge of the thick ice, negative on it. */
  const offIce = (x, z) => (x < 1660 || z > -1260 || z < -1530 ? Infinity : polygonDistance(north.ice, x, z));
  const glacier = [...north.glacier, [1756, -1900], [1380, -1900], [1380, -1500]];
  /** How far a point is from the edge of the glacier, negative on it. */
  const glacierOut = (x, z) => (z > -1470 ? Infinity : polygonDistance(glacier, x, z));
  /** Where the northern shore meets the ice, on its east side. */
  const shoreX = z => 1712 + 3 * Math.sin(z / 19) + 2 * Math.sin(z / 7.3);

  /**
   * How wintry it is: deep winter from the ice harbour up along the coast's cliffs to the northern
   * shore, fading out along the road from the rock town, which lies in its own weather.
   */
  function winter(x, z) {
    if (x < 1180 || z > -430) return 0;
    const wander = (valueNoise(x / 55, z / 55, 141) - 0.5) * 24;
    const cove = 1 - smoothstep(Math.hypot((x - 1510) * (x < 1510 ? 1 : 0.6), z + 592) + wander, 90, 165);
    const away = inland(x, z) + wander;
    const coast =
      smoothstep(away, 10, 80) *
      smoothstep(x, 1330, 1420) *
      (1 - smoothstep(z, -610, -520)) *
      smoothstep(z, -1900, -1801);
    return Math.max(cove, coast);
  }

  /**
   * True where the ice harbour and the ship may come into view: east of the hills that hide them from the
   * rock town, in the snow, or on the rock town's loop by the near end of the road out to them.
   */
  const inSight = (x, z) => {
    const { x: rx, z: rz } = south.road.samples[0];
    return x > 1230 || winter(x, z) > 0 || Math.hypot(x - rx, z - rz) < 280;
  };

  return {
    level,
    /** How high the top of the thick ice is. */
    ice,
    quay,
    south,
    north,
    lane,
    box,
    outside,
    outSouth,
    outNorth,
    offIce,
    glacierOut,
    shoreX,
    winter,
    inSight,
  };
}

/**
 * True if the mountains along the coast hide all that lies in a sphere from an `eye` on the northern
 * shore: the rock town and the lands beyond it, west of a line down the coast and no higher than the
 * mountains' tops.
 */
export function behindIceCoast(eye, center, radius) {
  if (eye.z > -1262 || eye.z < -1500 || eye.x < 1450 || eye.x > 1800 || eye.y > 90) return false;
  const [east, south] = [center.x + radius, center.z + radius];
  if (east > 1300 || center.z - radius < -1250 || eye.x - east < 0.42 * (south - eye.z)) return false;
  return center.y + radius - eye.y < 0.2 * (Math.hypot(center.x - eye.x, center.z - eye.z) - radius);
}

/** Distance from a point to a box { x0, x1, z0, z1 }: 0 inside it. */
const fromBox = ({ x0, x1, z0, z1 }, x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));

/** How steeply the snowy rocks rise beside the cove and round the northern shore, steeper in some places than others. */
const steepness = (x, z) => 0.6 + 0.9 * fractalNoise(x / 60 + 4.3, z / 60 + 1.9, 3, 7310);

/**
 * The ice harbour's ground, cut down from `h`, the ground as it was: level behind the quay, a cutting
 * the road comes down through, snowy rocks rising either side of it, and deep water off the quay.
 */
function southGround(frozen, x, z, h) {
  const { south, quay, level } = frozen;
  const { flat, road, descent } = south;
  if (x > flat.x1 + 0.01 && z > flat.z0 - 0.01) return z < flat.z1 + 0.01 ? Math.min(h, level - 13) : h;
  const back = fromBox(flat, x, z);
  if (back === 0) return quay;
  const furrows = 5 * (valueNoise(x / 12, z / 12, 7311) - 0.5) * smoothstep(back, 4, 14);
  let ground = quay + Math.max(0, back - 1.5) * steepness(x, z) + furrows;
  const { s, distance } = road.nearest(x, z);
  if (distance < 90) {
    const down = lerp(62, quay, smoothstep(s, descent.from, descent.to));
    const side = Math.max(0, distance - 8);
    ground = Math.min(ground, down + side * steepness(x, z) + furrows + Math.max(0, descent.from - s) * 1.5);
  }
  return Math.min(h, ground);
}

/** The ground of the northern shore between the sea and the glacier: a snowfield rolling up from the beach, and the hill in its middle. */
function snowfield(frozen, x, z) {
  const { north, quay, level, shoreX } = frozen;
  const { lookout } = north;
  const { flat } = north;
  const beside = fromBox(flat, x, z);
  if (beside === 0) return quay;
  // Deep water off the quay's end, and along its side.
  if (x > flat.x0 - 4 && x < 1740 && z > flat.z1) return level - 13;
  if (x > flat.x1 && z > flat.z0 + 1) return level - 6;
  const back = Math.min(shoreX(z) - x, -(z + 1262) + 2);
  if (back < -2) return level - Math.min(20, 1.2 + 0.7 * (-back - 2));
  const roll = 5 * (fractalNoise(x / 70 + 2.1, z / 70 + 4.4, 3, 7301) - 0.2) * smoothstep(back, 14, 90);
  const hill = lookout.height * (1 - smoothstep(Math.hypot(x - lookout.x, z - lookout.z), 6, 62));
  const ground = lerp(level - 1.2, quay, smoothstep(back, -2, 9)) + 0.02 * Math.max(0, back) + roll + hill;
  return lerp(quay, ground, smoothstep(beside, 0, 12));
}

/** The top of the glacier `depth` metres in from its front, cracked across by crevasses, with peaks standing out of it far back. */
function glacierTop(frozen, x, z, depth) {
  const cracks = 3.5 * (valueNoise(x / 9, z / 24, 7320) - 0.5);
  const peaks = 70 * smoothstep(depth, 90, 260) * Math.max(0, fractalNoise(x / 90 + 7.7, z / 90 + 2.2, 4, 7321) - 0.36);
  return frozen.level + 23 + 0.1 * depth + 4 * fractalNoise(x / 45, z / 45, 2, 7322) + cracks + 2 * peaks;
}

/** The ground of the frozen sea's shores at a point, from `h`, the ground as it was there. */
export function frozenGround(frozen, x, z, h) {
  if (z > -700) return x > 1340 && x < 1580 && z < -500 ? southGround(frozen, x, z, h) : h;
  if (z > -1262 + 80 || x < 1360) return h;
  const { north, level, ice, offIce, shoreX, outNorth, glacierOut } = frozen;
  const out = outNorth(x, z);
  // The cliffs round the bay come down to the end of the beach.
  if (z > -1262) return h < level ? h : Math.min(h, level + 3 + 1.1 * Math.max(0, out));
  const inGlacier = -glacierOut(x, z);
  if (inGlacier > 8) {
    // At its west end the mountains come down to it, no steeper than the rocks round the snowfield.
    const foot = level + 8 + 1.5 * Math.max(0, out) + 400 * smoothstep(x, 1480, 1524);
    return Math.min(foot, lerp(h, glacierTop(frozen, x, z, inGlacier), smoothstep(x, 1420, 1540)));
  }
  const ground = snowfield(frozen, x, z);
  // The thick ice, and on past it to the foot of the glacier.
  if (x > shoreX(z) - 8 && (offIce(x, z) < 5 || (inGlacier > -14 && x < 1756))) return Math.max(ice, ground);
  if (x > shoreX(z)) return Math.min(h, ground);
  if (out <= 0) return ground;
  const rocks = ground + out * steepness(x, z) + 6 * (valueNoise(x / 13, z / 13, 7312) - 0.5) * smoothstep(out, 3, 16);
  return lerp(rocks, h, smoothstep(out, 30, 90) * (z < north.glacier[0][1] ? 0.5 : 1));
}
