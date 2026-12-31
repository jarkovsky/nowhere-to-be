// The beds of rock in the canyonlands: they lie level and at the same height across the whole land, so that a wall
// beside the road, an arch on the rim and a mesa far off all show the same lines. Heights are in metres above
// the basin's floor. The models of the land have the same table (see models/kit/canyonlands), and
// tests/canyonlands-beds.test.js holds the two to each other.

/** Each bed: the height it reaches up to, its colour, and whether a groove is worn in along its foot. */
export const BEDS = [
  [3, '#87483a', false],
  [4, '#a4634c', true],
  [7.4, '#8f4e3d', false],
  [9, '#7a4137', true],
  [11, '#e8cfa8', true],
  [17, '#bb5c3c', true],
  [18.2, '#cd7753', false],
  [27, '#c2643f', false],
  [28, '#ab5437', true],
  [34, '#c96c46', false],
  [35.4, '#8c4b3d', true],
  [36.6, '#a9604a', true],
  [38, '#84463b', true],
  [41.6, '#d8935f', true],
  [42.9, '#e2a878', true],
  [46.8, '#d58e5b', true],
  [48, '#e3ab7c', true],
  [52, '#d99765', true],
  [54, '#c47a51', true],
  [56.5, '#b8683f', true],
  [999, '#ab5a3e', true],
];

/** Finer lines between the beds, worn in a little, at the same heights all over the land as well. */
export const LINES = [5.6, 14.1, 22.4, 31, 40.1, 44.6, 50.3];

/** What runs down the steep faces and what lies on the ledges. */
export const VARNISH = '#5e362f';
export const DUST = '#e6bb8f';

/** The white ledge juts out over the red slopes; from its top the great wall goes up sheer to the thin ledges, and over those is slickrock. */
export const LEDGE = [9, 11];
export const WALL = [11, 34];
export const SLICKROCK = [38, 52];

/** The number of the bed that a height above the basin's floor lies in. */
export function bedAt(height) {
  const at = BEDS.findIndex(([top]) => height < top);
  return at < 0 ? BEDS.length - 1 : at;
}
