// Where fires burn for the fire engine to put out (see core/fires.js and world/fires.js), each where
// one would: dry grass at the edge of the desert, in the foothills' meadows and by the orchard's
// trees, heather on the rock town's heath, by the lakeland's river and on the island, scrub at the
// edge of the forest and of the woods under the summit; a car, a van or a pickup by the road in the
// valley, the foothills, the desert, the harbour's town and the lakeland; and a cottage by the
// lakes, a white house on the island and the fishing hut by the river, buildings that are already
// there. Each has a ring beside it on level, dry ground clear of everything, where the fire engine
// stops to put it out, and the people watching stand well back.

/** A car standing broken down by the road, its ring a little way off and its driver well back from it. */
const car = (spot, ring, driver) => ({ ...spot, kind: 'car', ring, watchers: [driver] });

/**
 * The places. A patch in nature (`grass`, `heather` or `scrub`) is `size` metres across from its
 * middle to its edge. A `car` is the traffic's model `model` in the colour `paint`, standing at
 * (x, z) facing `heading`. A `building` is one that is already there, its middle at (x, z) turned
 * `rotation` (as for localFrame): its fire is at a window in the wall on its `window` side, `wall`
 * metres out from its middle and `along` it, with its sill `sill` high; its roof's ridge runs along
 * its own X or Z (`ridgeAxis`), `ridge` high, coming down `slope` for every metre across to the
 * eaves, `eave` high. `ring` is where the fire engine stops, and `watchers` where people stand.
 */
export const FIRE_SPOTS = [
  // In nature.
  { id: 'desert-meadow', kind: 'grass', x: -211, z: 594, size: 4, ring: { x: -211, z: 576 } },
  { id: 'rocktown-heath', kind: 'heather', x: 790, z: -802, size: 4.5, ring: { x: 805.6, z: -793 } },
  { id: 'foothills-meadow', kind: 'grass', x: -869, z: 772, size: 4, ring: { x: -880.3, z: 783.3 } },
  { id: 'forest-edge', kind: 'scrub', x: -1148, z: -120, size: 4, ring: { x: -1161.5, z: -123.6 } },
  { id: 'lakeland-heath', kind: 'heather', x: 767, z: 1034, size: 4, ring: { x: 755, z: 1034 } },
  { id: 'summit-scrub', kind: 'scrub', x: -406, z: -380, size: 3.5, ring: { x: -421.6, z: -389 } },
  { id: 'orchard-meadow', kind: 'grass', x: -242, z: 504, size: 4, ring: { x: -242, z: 522 } },
  { id: 'island-heath', kind: 'heather', x: 1488, z: 536, size: 4, ring: { x: 1478.1, z: 545.9 } },
  // By the road.
  car(
    { id: 'outer-car', model: 'saloon', paint: '#8da3ad', x: 165, z: 570, heading: 1.83 },
    { x: 175.4, z: 566.2 },
    { x: 158.1, z: 563.5 },
  ),
  car(
    { id: 'foothills-van', model: 'van', paint: '#d9d4c4', x: -943, z: 816, heading: 2.094 },
    { x: -937.5, z: 825.5 },
    { x: -947.5, z: 823.8 },
  ),
  car(
    { id: 'desert-pickup', model: 'pickup', paint: '#93a184', x: -342, z: 777, heading: 1.129 },
    { x: -352.4, z: 773.2 },
    { x: -335.5, z: 765.7 },
  ),
  car(
    { id: 'harbour-van', model: 'van', paint: '#cfd6cf', x: 1165, z: 155, heading: -2.698 },
    { x: 1169.7, z: 164.9 },
    { x: 1154.5, z: 163.3 },
  ),
  car(
    { id: 'lakeland-car', model: 'saloon', paint: '#b3a582', x: 669, z: 1092, heading: -1.086 },
    { x: 653.5, z: 1102.8 },
    { x: 677.7, z: 1102.1 },
  ),
  // Buildings.
  {
    id: 'lake-cottage',
    kind: 'building',
    x: 836.8,
    z: 975.4,
    rotation: 0.064,
    window: '+x',
    wall: 4.02,
    sill: 1,
    eave: 3.3,
    ridge: 6.03,
    ridgeAxis: 'x',
    slope: 0.975,
    ring: { x: 851.9, z: 974.5 },
    watchers: [
      { x: 846, z: 962 },
      { x: 847.5, z: 961 },
    ],
  },
  {
    id: 'island-house',
    kind: 'building',
    x: 1531.4,
    z: 456.2,
    rotation: 0.269,
    window: '-x',
    wall: 3.23,
    sill: 1,
    eave: 4.25,
    ridge: 6.49,
    ridgeAxis: 'x',
    slope: 0.806,
    ring: { x: 1513.6, z: 461.1 },
    watchers: [{ x: 1517.9, z: 451.7 }],
  },
  {
    id: 'fishing-hut',
    kind: 'building',
    x: -442,
    z: 594.2,
    rotation: 2.501,
    window: '+x',
    wall: 3,
    along: -0.45,
    sill: 3.42,
    eave: 4.62,
    ridge: 5.45,
    ridgeAxis: 'x',
    slope: 0.3,
    ring: { x: -456.3, z: 583.3 },
    watchers: [{ x: -450.4, z: 603.8 }],
  },
];
