// The shortest ways a machine can drive from where it stands to somewhere it must face a given
// way: round an arc, straight on and round another arc, each arc as tight as it can turn. Each
// way is the `pieces` of a course (see createCourse in standing.js).

const TURN = Math.PI * 2;
const round = angle => ((angle % TURN) + TURN) % TURN;

/**
 * Every such way from one place to another, both { x, z, heading }, with arcs of `radius`, as
 * { length, pieces }, the shortest first. There are up to four: the arcs both to the left, both to
 * the right, or one to each side.
 */
export function waysTo(from, to, radius) {
  // Measured in radii along the line between the two and square to it.
  const [ahead, left] = [from.z - to.z, from.x - to.x];
  const d = Math.hypot(ahead, left) / radius;
  const line = Math.atan2(left, ahead);
  const [a, b] = [from.heading - line, to.heading - line];
  const [sa, sb, ca, cb] = [Math.sin(a), Math.sin(b), Math.cos(a), Math.cos(b)];
  const ways = [];
  const add = (first, second, squared, bearing) => {
    if (squared < 0) return;
    const straight = Math.sqrt(squared);
    const along = bearing(straight);
    const [one, two] = [round(first * (along - a)), round(second * (b - along))];
    const pieces = [{ turn: first * one, radius }, { ahead: straight * radius }, { turn: second * two, radius }].filter(
      piece => Math.abs(piece.turn ?? piece.ahead) > 1e-6,
    );
    ways.push({ length: (one + straight + two) * radius, pieces });
  };
  const both = 2 + d * d - 2 * Math.cos(a - b);
  const across = d * d - 2 + 2 * Math.cos(a - b);
  add(1, 1, both + 2 * d * (sa - sb), () => Math.atan2(cb - ca, d + sa - sb));
  add(-1, -1, both + 2 * d * (sb - sa), () => Math.atan2(ca - cb, d - sa + sb));
  add(1, -1, across + 2 * d * (sa + sb), p => Math.atan2(-ca - cb, d + sa + sb) - Math.atan2(-2, p));
  add(-1, 1, across - 2 * d * (sa + sb), p => Math.atan2(ca + cb, d - sa - sb) - Math.atan2(2, p));
  return ways.sort((one, two) => one.length - two.length);
}
