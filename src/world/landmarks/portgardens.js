// The gardens of the port town's houses up the slope (see PORT_HOUSES in townground.js): a white picket fence
// (models/picketfence.py) or a clipped hedge (models/portgarden.py) round each, with a gate before the door, and in it what
// its people keep: the washing on its line, a boat turned over for the winter, lobster pots or split logs stacked against the
// wall, a bench, and everywhere flowers.
import * as THREE from 'three';
import { PORT_KINDS, PORT_PLOT } from '../townground.js';
import { building } from './homes.js';
import { lying, moved, setDown } from './setdown.js';

/** A short length of the fence and its gate are this long, and so is a length of the hedge; a whole bay of the fence is two. */
const UNIT = 1.2;
/** Where the ground under a bay lies further than this from the straight line between its ends, two short ones follow it instead. */
const BENDS = 0.06;
const WHITE = '#e9e6dc';
const PAINTED = { bay: WHITE, short: WHITE, gate: WHITE, post: WHITE };
/** How far the rowing boat's gunwales are over its keel (see models/rowingboat.py): it lies on them, turned over. */
const GUNWALE = 0.62;
const HULLS = ['#3f6f8f', '#a5382b', '#4f7a5a'];
/** The models' own frame is turned half round from the game's. */
const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);

/** A piece of a kit whose pieces stand apart in their file (models/portyard.py, models/portgarden.py) in the frame `matrix`. */
export function piece(parts, kit, name, matrix) {
  const model = building(kit);
  if (!model) return;
  const { x, y, z } = model.hinge(name);
  setDown(parts, model, matrix.clone().multiply(moved(-x, -y, -z)), [name]);
}

/** How much the ground rises and falls under a thing at (lx, lz) of a house's frame, `halfX` and `halfZ` to its sides, and its lowest there. */
export function under({ ground }, lx, lz, halfX, halfZ) {
  const levels = [];
  for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) levels.push(ground(lx + u * halfX, lz + v * halfZ));
  const low = Math.min(...levels);
  return { low, steep: Math.max(...levels) - low };
}

/** A matrix for what stands at (lx, lz) of the house's frame, `y` high, turned by `turn` from the way the house faces. */
export function standing({ local, rotation }, lx, lz, turn, y) {
  const p = local(lx, lz);
  return new THREE.Matrix4().makeRotationY(rotation + turn).setPosition(p.x, y, p.z);
}

/**
 * One side of what goes round a garden, from [x, z] `from` in the house's frame for `units` lengths along the way a thing
 * turned by `turn` has to its right, its outside before it. Each length leans with the ground under it, so that its rails run
 * with the slope and its palings stay upright. `gate` is the number of the length that is the gate, and `corner` how much
 * further a hedge goes at either end.
 */
function side(parts, frame, kind, [x0, z0], turn, units, { gate = -1, corner = 0 } = {}) {
  const fence = building('picketfence');
  const [dx, dz] = [Math.cos(turn), -Math.sin(turn)];
  const at = k => [x0 + dx * UNIT * k, z0 + dz * UNIT * k];
  const height = k => frame.ground(...at(k));
  /** The frame of what begins at the `k`th length and is `lengths` long. */
  const along = (k, lengths) => {
    const slope = lengths ? (height(k + lengths) - height(k)) / (UNIT * lengths) : 0;
    const lean = new THREE.Matrix4().set(1, 0, 0, 0, slope, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    return standing(frame, ...at(k), turn, height(k)).multiply(lean);
  };
  const set = (names, k, lengths = 0, out = 0) => {
    if (!fence) return;
    const matrix = along(k, lengths)
      .multiply(moved(0, 0, out))
      .multiply(HALF_TURN);
    for (const name of names) parts.add(fence.shape(name), PAINTED[name] ?? null, matrix);
  };
  const straight = k => Math.abs(height(k + 1) - (height(k) + height(k + 2)) / 2) <= BENDS;
  for (let k = 0; k < units; ) {
    const posts = kind === 'pickets' || k === gate || k === gate + 1;
    if (posts) set(['post'], k);
    if (k === gate) {
      // A hair further out than the lengths beside it, whose rails its own would lie flush with.
      set(['gate', 'latch'], k, 1, 0.005);
      k += 1;
    } else if (kind === 'hedge') {
      // The front and the back reach out over the ends of the sides, so that the corners are full.
      const [before, after] = [k ? 0 : corner, k + 1 < units ? 0 : corner];
      const long = new THREE.Matrix4().makeScale(1 + (before + after) / UNIT, 1, 1).setPosition(-before, 0, 0);
      piece(parts, 'portgarden', 'hedge', along(k, 1).multiply(long));
      k += 1;
    } else if (k + 1 < units && k + 1 !== gate && straight(k)) {
      set(['bay'], k, 2);
      k += 2;
    } else {
      set(['short'], k, 1);
      k += 1;
    }
  }
}

/** What goes all the way round the garden, its gate in the length of the front that is nearest to `door`. */
function round(parts, frame, kind, door) {
  const { half, back, front } = PORT_PLOT;
  const [wide, deep] = [(2 * half) / UNIT, (front - back) / UNIT].map(Math.round);
  const gate = Math.round((door + half) / UNIT - 0.5);
  side(parts, frame, kind, [-half, front], 0, wide, { gate, corner: 0.28 });
  side(parts, frame, kind, [half, front], Math.PI / 2, deep);
  side(parts, frame, kind, [half, back], Math.PI, wide, { corner: 0.28 });
  side(parts, frame, kind, [-half, back], -Math.PI / 2, deep);
}

/** What the people of a house of the kind `kind` keep in its garden; `way` is the side of it that is away from the door, 1 or -1. */
const KEPT = {
  /** The washing, on a line down the side of the garden. */
  line(parts, frame, kind, way) {
    const { halfX } = PORT_KINDS[kind];
    const x = way * (halfX + (PORT_PLOT.half - halfX) * 0.52);
    const [z, half] = [1.9, 2.6];
    const { low, steep } = under(frame, x, z, 0.1, half);
    piece(parts, 'portgarden', 'washing', standing(frame, x, z, Math.PI / 2, low + steep / 2));
  },
  /** The rowing boat on the grass before the house, turned over. */
  boat(parts, frame, kind, way, k) {
    const spot = frame.local(way * 2.35, 5.1);
    const turned = lying(spot.x, spot.z, frame.rotation + Math.PI / 2, { halfX: 0.6, halfZ: 1.7 })
      .multiply(new THREE.Matrix4().makeRotationZ(Math.PI))
      .multiply(moved(0, -GUNWALE, 0));
    building('rowingboat')?.addIn(parts, turned, ['painted', 'trim'], { painted: HULLS[k % 3] });
  },
  /** Split logs against the wall, on the side that is away from the door. */
  logs(parts, frame, kind, way) {
    const x = way * (PORT_KINDS[kind].halfX + 0.6);
    const { low, steep } = under(frame, x, -0.9, 0.4, 0.9);
    building('logpile')?.addIn(parts, standing(frame, x, -0.9, Math.PI / 2, low + steep / 2));
  },
  /** Lobster pots, two and two and one on top, in the same place. */
  pots(parts, frame, kind, way) {
    pots(parts, frame, way * (PORT_KINDS[kind].halfX + 0.65), -0.3);
  },
  /** A bench by the wall. */
  bench(parts, frame, kind, way) {
    const [x, z] = [way * 2.3, PORT_KINDS[kind].halfZ + 0.5];
    const { low, steep } = under(frame, x, z, 0.9, 0.25);
    building('parkbench')?.addIn(parts, standing(frame, x, z, 0, low + steep / 2));
  },
};

/** A stack of lobster pots about (x, z), its length along the house's side. */
export function pots(parts, frame, x, z) {
  const { low, steep } = under(frame, x, z, 0.3, 1);
  for (const [dz, up, turn] of [
    [-0.6, 0, 0.06],
    [0.42, 0, -0.05],
    [-0.5, 0.48, -0.08],
    [0.4, 0.48, 0.1],
    [-0.1, 0.96, 0.3],
  ])
    piece(parts, 'portyard', 'pot', standing(frame, x, z + dz, Math.PI / 2 + turn, low + steep / 2 + up));
}

/**
 * The garden of the `k`th house up the slope, a `{ kind, mirrored, round, yard }` of PORT_HOUSES that stands at the frame
 * `frame`. It is solid as far as its fence, but low: the camera looks over it.
 */
export function garden(parts, obstacles, frame, { kind, mirrored, round: what, yard }, k) {
  const way = mirrored ? -1 : 1;
  const { door, halfZ } = PORT_KINDS[kind];
  const { half, back, front } = PORT_PLOT;
  round(parts, frame, what, way * door);
  // What is away from the door: on a house whose door is in the middle, the side its steps do not come down on.
  const away = way;
  KEPT[yard](parts, frame, kind, away, k);
  // A bed of flowers behind the fence, one by the wall where there is room for it, a hydrangea at the other corner.
  const bed = (x, z) =>
    piece(parts, 'portgarden', 'bed', standing(frame, x, z, 0, under(frame, x, z, 0.9, 0.3).low + 0.02));
  if (yard !== 'boat') bed(away * (yard === 'line' ? 1.9 : 2.9), front - 0.75);
  if (yard !== 'bench' && kind === 'long') bed(away * 1.55, halfZ + 0.55);
  for (const [x, z] of [
    [-away * (half - 0.95), front - 1],
    [-away * (half - 0.8), back + 0.9],
  ])
    piece(parts, 'portyard', 'rose', standing(frame, x, z, k * 1.7 + x, under(frame, x, z, 0.3, 0.3).low));
  const middle = (back + front) / 2;
  // As far out as the fence, and half of the hedge over it.
  const out = what === 'hedge' ? 0.3 : 0.06;
  obstacles.push({
    ...frame.local(0, middle),
    halfX: half + out,
    halfZ: (front - back) / 2 + out,
    rotation: frame.rotation,
    radius: 0,
  });
}
