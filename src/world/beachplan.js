// The plan of the beach (see BEACH in layout.js): where its shore runs, how wide the sand is, where
// the dunes stand, and where its road, its tracks and everything to come across lie. Only data and
// sums, so that the layout, the ground and the scenery all go by the same numbers.
import { lerp, smoothstep, valueNoise } from '../core/math.js';
import { createPath } from './path.js';

/** A smooth curve through `points`, each [at, value] in order, held level past either end. */
function curve(points) {
  const slopes = points.map((p, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return at => {
    if (at <= points[0][0]) return points[0][1];
    let i = 1;
    while (i < points.length && points[i][0] < at) i++;
    if (i === points.length) return points.at(-1)[1];
    const [[a, from], [b, to]] = [points[i - 1], points[i]];
    const [size, t] = [b - a, (at - a) / (b - a)];
    const [t2, t3] = [t * t, t * t * t];
    return (
      from * (2 * t3 - 3 * t2 + 1) +
      slopes[i - 1] * size * (t3 - 2 * t2 + t) +
      to * (3 * t2 - 2 * t3) +
      slopes[i] * size * (t3 - t2)
    );
  };
}

/** A curve looked up from a table a metre apart, which the ground asks for all the time. */
function tabled(at, from, to) {
  const table = Float32Array.from({ length: to - from + 1 }, (_, k) => at(from + k));
  return value => {
    const u = Math.min(Math.max(value - from, 0), to - from - 1e-3);
    const i = Math.floor(u);
    return lerp(table[i], table[i + 1], u - i);
  };
}

/**
 * Lays out the beach, its road leaving the way it comes from at `start` ({ x, z }). `sea` is the
 * sea's level and `town` the level its road starts from.
 */
export function beachPlan({ start, sea, town }) {
  /** Where the sand begins and ends along the shore: under the headland, and at the rocks in the south. */
  const [north, south] = [905, 1762];

  /** The waterline: how far east it lies at each z. */
  const shoreAt = tabled(
    curve([
      [840, 1424],
      [905, 1433],
      [935, 1445],
      [1000, 1466],
      [1100, 1486],
      [1200, 1498],
      [1300, 1505],
      [1400, 1509],
      [1500, 1508],
      [1600, 1500],
      [1700, 1492],
      [1762, 1486],
      [1800, 1480],
    ]),
    840,
    1800,
  );
  /** How wide the sand is, from the waterline to the foot of the dunes, which wanders in and out. */
  const broad = curve([
    [905, 58],
    [950, 84],
    [1000, 98],
    [1100, 106],
    [1300, 110],
    [1450, 118],
    [1600, 112],
    [1762, 98],
  ]);
  const widthAt = tabled(z => broad(z) + 16 * (valueNoise(z / 37, 8.3, 7300) - 0.5), 900, 1800);
  /** Where the hills behind the dunes begin. */
  const backAt = curve([
    [900, 1262],
    [930, 1266],
    [960, 1272],
    [1000, 1290],
    [1050, 1304],
    [1120, 1310],
    [1200, 1314],
    [1280, 1312],
    [1350, 1300],
    [1420, 1276],
    [1480, 1252],
    [1540, 1240],
    [1620, 1238],
    [1700, 1250],
    [1762, 1270],
  ]);
  /** How far in from the waterline a point is: negative out in the sea. */
  const inland = (x, z) => {
    const lean = (shoreAt(z + 6) - shoreAt(z - 6)) / 12;
    return (shoreAt(z) - x) / Math.sqrt(1 + lean * lean);
  };
  /** The point `d` metres in from the waterline at `z` along the shore. */
  const onShore = (z, d) => ({ x: shoreAt(z) - d * Math.hypot(1, (shoreAt(z + 6) - shoreAt(z - 6)) / 12), z });

  /** The headland at the north end, a level top over sheer cliffs, with the lighthouse out on its tip. */
  const headland = { ax: 1336, bx: 1410, z: 892, radius: 18, level: 60 };

  // The car's own fence. It runs along the foot of the hills, round the headland's top a little in
  // from the cliffs, out to sea past where the car can wade, and along the rocks at the south end.
  const outline = [];
  for (let z = 1762; z >= 930; z -= 26) outline.push([backAt(z), z]);
  outline.push([1262, 902], [1300, 896], [1322, 881], [1338, 877.5], [1408, 877.5], [1418, 881], [1424.5, 889]);
  outline.push([1424, 899], [1436, 916], [1520, 922]);
  for (let z = 960; z < 1762; z += 40) outline.push([shoreAt(z) + 75, z]);
  outline.push([shoreAt(1762) + 75, 1762]);

  // The road in: gravel, from the corner of the new town's streets out of the town, down through a
  // cleft in the ridge, whose far side keeps the sea out of sight, and through the pine wood to a
  // place to leave a car behind the first dune.
  const road = createPath([
    [start.x, start.z],
    [1209.5, 666],
    [1232, 690],
    [1253, 724],
    [1270, 770],
    [1276, 820],
    [1274, 866],
    [1279, 908],
    [1294, 948],
    [1311, 984],
    [1322, 1012],
  ]);
  /** The cleft: from the town's fence to where the wood opens, `width` either side of the road. */
  const neck = { from: 0, to: road.nearest(1279, 908).s, width: 19 };
  const parking = { x: 1322, z: 1016, radius: 15, level: 49.4 };

  /** The bowl among the dunes, open to the beach on its seaward side. */
  const bowl = { x: 1351, z: 1290, radius: 23, floor: 47.6 };
  /** The great dune: its crest runs north and south, long and gentle to the sea and steeper behind. */
  const great = { x: 1306, z: 1572, height: 24, length: 78 };
  /** Where the first dune is broken, `half` metres either way: at the way in, at the bowl, and here and there. */
  const gaps = [
    { z: 1026, half: 11 },
    { z: 1186, half: 9 },
    { z: 1290, half: 13 },
    { z: 1436, half: 12 },
    { z: 1610, half: 14 },
    { z: 1722, half: 9 },
  ];
  /**
   * How much of the first dune stands at `z`, `back` metres in from its foot: 0 in a gap, 1 away from
   * one. The gaps run through it aslant, so that the sea is seen only on the way through.
   */
  const standing = (z, back) => {
    let most = 1;
    for (const gap of gaps) {
      const off = Math.abs(z - gap.z + 0.3 * (back - 14));
      most = Math.min(most, smoothstep(off, gap.half * 0.5, gap.half * 2));
    }
    return most;
  };
  /** A long shallow pool the tide has left on the sand: along the shore from `from` to `to`, `d` metres in. */
  const pool = { from: 1392, to: 1452, d: 27, half: 9, depth: 0.3, mouth: 1452 };
  /**
   * The sandbank out past where the car can wade, which the seals have to themselves. It lies where
   * the shore is far enough west to keep it off the last of the ground's tiles, which are not drawn
   * as long as the sea covers them (see ground.js).
   */
  const bank = { ...onShore(1112, -57), rx: 11, rz: 26, top: sea + 0.75 };

  const tracks = {
    // From the parking place through the gap and out on to the sand.
    gap: createPath([
      [1331, 1016],
      [1346, 1022],
      [1366, 1027],
      [1390, 1030],
    ]),
    // Along behind the first dune, down through the bowl, past the foot of the great dune, and out on
    // to the sand short of the arch.
    dunes: createPath([
      [1322, 1026],
      [1327, 1058],
      [1336, 1100],
      [1333, 1150],
      [1341, 1200],
      [1336, 1244],
      [1350, 1288],
      [1343, 1330],
      [1326, 1376],
      [1322, 1424],
      [1330, 1470],
      [1356, 1510],
      [1378, 1552],
      [1394, 1596],
      [1412, 1622],
    ]),
    // Up from the road on to the headland, to a turning place below the lighthouse.
    lighthouse: createPath([
      [1281, 914],
      [1296, 911],
      [1318, 899],
      [1342, 892],
      [1368, 891],
      [1392, 891],
    ]),
  };
  const turning = { x: 1393, z: 892, radius: 11, level: headland.level };

  /** Everything to come across, far apart along the shore. */
  const finds = {
    lighthouse: { x: 1413, z: 893 },
    castle: { ...onShore(1004, 44), rotation: 1.9 },
    hut: { ...onShore(1066, 62), rotation: -Math.PI / 2 },
    parasols: [
      { ...onShore(984, 62), rotation: -1.5 },
      { ...onShore(997, 71), rotation: -1.75 },
      { ...onShore(1012, 66), rotation: -1.35 },
    ],
    camper: { ...onShore(1050, 97), rotation: -0.25 },
    fire: { ...onShore(1051, 85) },
    wreck: { ...onShore(1192, 26), rotation: 0.5 },
    boat: { ...onShore(1366, 74), rotation: 1.1 },
    arch: { ...onShore(1640, 6) },
    turtle: { ...onShore(1706, 36) },
  };

  return {
    sea,
    town,
    north,
    south,
    shoreAt,
    widthAt,
    backAt,
    inland,
    onShore,
    headland,
    outline,
    road,
    neck,
    parking,
    bowl,
    great,
    gaps,
    standing,
    pool,
    bank,
    tracks,
    turning,
    finds,
    /** Its middle, and how far from there it reaches. */
    x: 1390,
    z: 1335,
    reach: 470,
  };
}
