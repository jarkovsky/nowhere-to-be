// Rock laid down in beds and worn by the sea: the beach's arch, its stacks, its reef and what has
// come down from its cliffs (see beachrocks.js). Each bed is a slab of its own with rounded edges,
// standing out over the one below it or back from it as it is harder or softer, and split here and there by
// joints that run up through several of them. The colour goes by the bed, with the dark of the
// tide round the foot.
import * as THREE from 'three';
import { createRandom, smoothstep, valueNoise } from '../../core/math.js';
import { SHADE_BLUE } from '../build.js';
import { SEA } from '../layout.js';
import { softenShape } from '../sandstone.js';

/** The beds, honey and straw and a rusty one between them; where they weather pale; and what the tide leaves. */
const BEDS = ['#cdac7b', '#bf9765', '#d6bc8c', '#b98c5d', '#c8a673', '#cfb181'].map(c => new THREE.Color(c));
const PALE = new THREE.Color('#e3d2ab');
const WET = new THREE.Color('#4b4a3f');
const WEED = new THREE.Color('#55653a');
const BARNACLE = new THREE.Color('#c3bda9');
const GUANO = new THREE.Color('#ece7d8');

/** How far above the sea the tide's mark is on the rock: dark and weedy below it, barnacles along its top. */
export const TIDE = 2.4;

const scratch = new THREE.Color();

/**
 * The colour of the rock at a point: bed number `bed`, `up` how far it looks up. `white` is how much
 * the birds have whitened the top.
 */
export function bedColor(out, x, y, z, { bed, up = 0, white = 0 }) {
  out.copy(BEDS[((bed % BEDS.length) + BEDS.length) % BEDS.length]);
  // Patchy, and streaked down the face where the rain runs.
  out.multiplyScalar(0.9 + 0.2 * valueNoise(x * 0.35 + 9, z * 0.35 + y * 0.2, 7502));
  out.multiplyScalar(0.93 + 0.12 * valueNoise(x * 1.7, z * 1.7, 7504));
  out.lerp(PALE, 0.35 * Math.max(0, up) + 0.2 * smoothstep(valueNoise(x / 5, z / 5 + y, 7505), 0.6, 0.8));
  if (white > 0) out.lerp(GUANO, white * smoothstep(up, 0.35, 0.8));
  const low = y - SEA.level - TIDE + 0.5 * (valueNoise(x * 0.6, z * 0.6, 7503) - 0.5);
  if (low < 0.3) {
    const wet = smoothstep(low, 0.22, -0.12);
    scratch.copy(WET).lerp(WEED, 0.75 * smoothstep(valueNoise(x * 0.8, z * 0.8 + y * 0.5, 7506), 0.35, 0.62));
    out.lerp(scratch, 0.92 * wet);
    // A broken pale band of barnacles along the top of the dark.
    const band = smoothstep(low, -0.95, -0.5) * smoothstep(low, 0.05, -0.15);
    out.lerp(BARNACLE, 0.5 * band * smoothstep(valueNoise(x * 1.9, z * 1.9, 7507), 0.4, 0.6));
  }
  return out;
}

/**
 * A body of `beds`, each { from, to, out }: the heights it lies between and how far it stands out. `ring(t, y)`
 * gives the point { x, z } of its outline `t` of the way round at the height `y`; the beds are laid on
 * it with their edges rounded by `edge` metres at most, in `sides` faces round. `matrix` then sets it where it lies,
 * which the colours go by, and `first` is the number of its lowest bed. Returns a geometry with normals and colours of its own, as a model's part has.
 */
export function beddedRock(
  beds,
  ring,
  {
    sides = 18,
    seed = 1,
    edge = 0.16,
    rough = 0.32,
    joints = 3,
    first = 0,
    white = 0,
    matrix = null,
    crease = 42,
  } = {},
) {
  const random = createRandom(seed * 131 + 7);
  // Joints: a corner of the outline drawn in, over a run of beds, each its own way round.
  const splits = Array.from({ length: joints }, (_, k) => {
    const from = Math.floor(random() * beds.length * 0.6);
    return {
      side: Math.floor(((k + random() * 0.7) / joints) * sides),
      from,
      to: from + 2 + Math.floor(random() * beds.length * 0.6),
      deep: 0.35 + random() * 0.4,
    };
  });
  const positions = [];
  const colors = [];
  const [a, b, c, normal] = [0, 0, 0, 0].map(() => new THREE.Vector3());
  const color = new THREE.Color();
  const face = (three, shades, bed) => {
    [a, b, c].forEach((v, k) => {
      v.fromArray(three[k]);
      if (matrix) v.applyMatrix4(matrix);
    });
    normal.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
    [a, b, c].forEach((v, k) => {
      bedColor(color, v.x, v.y, v.z, { bed, up: normal.y, white });
      const open = shades[k];
      positions.push(v.x, v.y, v.z);
      colors.push(color.r * open, color.g * open, color.b * (open + (1 - open) * SHADE_BLUE));
    });
  };
  beds.forEach(({ from, to, out = 0 }, n) => {
    const tall = to - from;
    const round = Math.min(edge, tall * 0.42);
    /** The outline at `y`, moved out by `by`, with the lumps and the joints of this bed. */
    const row = (y, by) => {
      const points = Array.from({ length: sides }, (_, k) => ring(k / sides, y));
      return points.map((p, k) => {
        const [before, after] = [points[(k + sides - 1) % sides], points[(k + 1) % sides]];
        const [tx, tz] = [after.x - before.x, after.z - before.z];
        const long = Math.hypot(tx, tz) || 1;
        // Beds of a run are lumpy alike, so that a face goes up through several of them.
        const lump = valueNoise(k * 0.83 + seed * 3.1, Math.floor((n + 1) / 4) * 1.7 + seed, 7511) - 0.5;
        const own = valueNoise(k * 1.31 + seed, n * 2.3, 7512) - 0.5;
        const split = splits.find(s => s.side === k && n >= s.from && n <= s.to);
        const off = by + out + rough * (lump * 2.6 + own * 0.5) - (split ? split.deep : 0);
        return [p.x + (tz / long) * off, y, p.z - (tx / long) * off];
      });
    };
    const rows = [
      [row(from, -round * 0.7), 0.72],
      [row(from + round, 0), 0.95],
      ...(tall > 2.4 ? [[row(from + tall * 0.55, 0.06), 1]] : []),
      [row(to - round * 0.75, 0), 1],
      [row(to, -round), 1],
    ];
    for (let i = 0; i + 1 < rows.length; i++) {
      const [[lower, dim], [upper, open]] = [rows[i], rows[i + 1]];
      for (let k = 0; k < sides; k++) {
        const m = (k + 1) % sides;
        if ((k + i) % 2) {
          face([lower[k], upper[k], lower[m]], [dim, open, dim], first + n);
          face([lower[m], upper[k], upper[m]], [dim, open, open], first + n);
        } else {
          face([lower[k], upper[m], lower[m]], [dim, open, dim], first + n);
          face([lower[k], upper[k], upper[m]], [dim, open, open], first + n);
        }
      }
    }
    // Closed over above and below: what shows of either is a ledge, or the roof of an overhang.
    for (const [[points], shade, over] of [
      [rows.at(-1), 1, true],
      [rows[0], 0.55, false],
    ]) {
      const middle = [0, 1, 2].map(axis => points.reduce((sum, p) => sum + p[axis], 0) / sides);
      for (let k = 0; k < sides; k++) {
        const m = (k + 1) % sides;
        // Dark in the corner under the next bed.
        const inner = over && n < beds.length - 1 ? 0.7 : shade;
        if (over) face([points[k], middle, points[m]], [shade, inner, shade], first + n);
        else face([points[k], points[m], middle], [shade, shade, shade], first + n);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const soft = softenShape(geometry, crease);
  soft.userData.shade = new Float32Array(soft.attributes.position.count).fill(1);
  return soft;
}

/** The point `t` of the way round an oval drawn out towards a box, `rx` by `rz` about (x, z). `square` 2 is round, more is boxier. */
export function ovalAt(t, { x = 0, z = 0, rx, rz, square = 2.6 }) {
  const turn = t * Math.PI * 2;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const power = 2 / square;
  return {
    x: x + rx * Math.sign(cos) * Math.abs(cos) ** power,
    z: z + rz * Math.sign(sin) * Math.abs(sin) ** power,
  };
}

/** Beds from `from` up to `to` of about `thick` metres, thick and thin by turns, each standing out a little more or less than the last. */
export function bedsBetween(from, to, thick, seed, { out = 0.22 } = {}) {
  const random = createRandom(seed * 17 + 3);
  const beds = [];
  let y = from;
  while (y < to - 0.05) {
    const hard = beds.length % 2 === 0;
    let next = y + thick * (hard ? 0.95 + random() * 0.6 : 0.45 + random() * 0.35);
    if (to - next < thick * 0.4) next = to;
    beds.push({ from: y, to: next, out: hard ? out * random() : -out * (0.6 + random() * 0.8) });
    y = next;
  }
  return beds;
}
