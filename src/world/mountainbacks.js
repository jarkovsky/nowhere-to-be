// The backs of the mountains at the border, as they are seen from a far land beside the one they belong to. The
// mountains stand at their full height along the edge of the square wherever a far land lies beyond, as that land's
// own ground takes them on down. Its neighbour never sees that ground, which is only there while the camera is near it, so
// from there they ended in a tall cut edge with nothing behind it: only scraps of them hung in the sky. So a land is built
// with the backs of its neighbours' mountains too: one coarse sheet for each, that starts from the world's last row of ground
// just as it is and falls away outwards in spurs and gullies of its own, in the same rock and snow. It takes nothing
// from the neighbour's pack, and is left out while the neighbour itself is drawn, which has the same mountainside in full.
import { fractalNoise, lerp, smoothstep } from '../core/math.js';
import { FarField } from './farfields.js';
import { FAR_LANDS } from './farlands.js';
import { groundSheet } from './ground.js';
import { groundColors } from './groundcolor.js';
import { gridCoordinate } from './heightfield.js';
import { BORDER } from './landsite.js';
import { AXIS, heights, snowCover } from './terrain.js';

/** Every so many of the world's lines along the border has a corner of a back on it, and how far apart its rows are going out. */
const EVERY = 4;
const ROW = 24;
/** How far the mountains come down in, on a spur and in a gully, and how low: under any ground a car sees them from. */
const FALL = { spur: 520, gully: 300 };
const FOOT = -20;
/** Past the end of a land's own ground the mountains at the border come down within this far (see fromEdge in ridges.js). */
const PAST = 180;

/** The lands on the same side of the square as `land`, whose mountains are seen from behind out there. */
export const beside = land => FAR_LANDS.filter(other => other !== land && other.side === land.side);

/** The two ends of a land's ground along the border. */
const ends = ({ side, box }) => (side === 'west' ? [box.z0, box.z1] : [box.x0, box.x1]);

/** The lines of the back of `land`'s mountains each way, and the first of the world's lines along it: to its ends and a little past them, but never into a neighbour's ground. */
function linesOf(land) {
  const [a, b] = ends(land);
  let [from, to] = [Math.max(-BORDER, a - PAST), Math.min(BORDER, b + PAST)];
  for (const other of beside(land)) {
    const [c, d] = ends(other);
    if (d <= a) from = Math.max(from, d);
    if (c >= b) to = Math.min(to, c);
  }
  const first = Math.ceil(gridCoordinate(from) / EVERY - 1e-6) * EVERY;
  const last = Math.floor(gridCoordinate(to) / EVERY + 1e-6) * EVERY;
  const along = AXIS.slice(first, last + 1).filter((_, k) => k % EVERY === 0);
  const out = Array.from({ length: Math.ceil(FALL.spur / ROW) + 1 }, (_, k) => k * ROW);
  const across = Float64Array.from(
    land.side === 'south' ? out.map(d => BORDER + d) : out.map(d => -BORDER - d).reverse(),
  );
  const [xs, zs] = land.side === 'west' ? [across, along] : [along, across];
  return { xs, zs, first, every: EVERY };
}

/** The ground of the back of one land's mountains, coloured as the land's own is (see farfields.js). */
class MountainBack extends FarField {
  constructor(land) {
    super(land, heights, linesOf(land));
  }

  lie(ix, iz) {
    const { land, world } = this;
    const [x, z] = [this.xs[ix], this.zs[iz]];
    const edge = world[this.edge(ix, iz)];
    const away = land.beyond(x, z);
    if (away <= 0) return edge;
    const along = land.side === 'west' ? z : x;
    // Spurs run out from the edge and gullies cut in between them, each a little out of line on the way down.
    const spur = 1 - Math.abs(2 * fractalNoise(along / 210 + away / 900, 3.3, 2, 4099) - 1);
    const down = 1 - smoothstep(away, 0, lerp(FALL.gully, FALL.spur, spur));
    const crags =
      ((fractalNoise(x / 58, z / 58, 2, 4051) - 0.5) * 60 + (fractalNoise(x / 150, z / 150, 2, 4057) - 0.5) * 130) *
      smoothstep(away, 0, 90);
    return FOOT + Math.max(0, edge - FOOT + crags * Math.min(1, (edge - FOOT) / 120)) * down;
  }
}

/** Builds, a slice at a time, the backs of the mountains that are seen from `land`: { land, mesh } for each of its neighbours. */
export function* backsSlices(land) {
  const backs = [];
  for (const other of beside(land)) {
    const field = new MountainBack(other);
    yield* field.laySlices();
    yield* field.shadeSlices(groundColors(), snowCover);
    const grid = { ...field, heights: field.heights, normal: (ix, iz, out) => field.normal(ix, iz, out) };
    const mesh = groundSheet(grid, field.shades);
    mesh.name = `mountains of the ${other.id}`;
    backs.push({ land: other, mesh });
    yield 'back';
  }
  return backs;
}
