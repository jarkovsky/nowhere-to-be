// The castle on the rock: rock castles in that country were timber on top of sandstone. On the level
// top of the castle rock what is left of a ring wall stands round the rim, waist high and broken, open
// where the track comes up; the stump of a round tower stands on one side with a pennant over it; a
// timber lookout with a roof, a rail and a ladder stands on another; and a footbridge of poles runs from
// the far side of the ring across to the tower that stands beside the rock. All of it is made in Blender
// (models/rockring.py, rocklookout.py and polebridge.py). The middle of the top is left open for turning
// a car round.
import { ROCKTOWN } from '../layout.js';
import { runToEnd } from '../../core/slices.js';
import { PartsBuilder } from '../build.js';
import { CASTLE_ROCK, ROCK_PIECES } from '../rockplan.js';
import { terrainHeight } from '../terrain.js';
import { building } from './homes.js';
import { moved, setDown, standing, stretched } from './setdown.js';

/** The ring's radius to the middle of its wall, and the width of the opening where the track comes in. */
const RING = 15.2;
const OPENING = 7.2;
/** How much of the ring each length of wall takes up: it is made a little longer (LONG in models/rockring.py), and runs into the next. */
const LENGTH = 2.9;
/** The lengths of wall between the two broken ends, over and over. */
const WALLS = ['high', 'even', 'gap', 'even', 'low', 'high', 'low'];

/** Where the footbridge's struts stand (see models/polebridge.py): how far from its middle, and how far to either side. */
const STRUTS = { out: 3.2, half: 0.75 };

/** The angle (from east, towards south) at which the track comes up on to the top. */
function entryAngle() {
  const { castle, paths } = ROCKTOWN;
  const track = paths.mount;
  for (let s = track.length; s > 0; s -= 1) {
    const p = track.at(s);
    if (Math.hypot(p.x - castle.x, p.z - castle.z) > 12) return Math.atan2(p.z - castle.z, p.x - castle.x);
  }
  return 0;
}

/** Builds it all at once (see rockCastleSlices). */
export const buildRockCastle = (group, obstacles) => runToEnd(rockCastleSlices(group, obstacles));

/** Builds the castle on its rock, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* rockCastleSlices(group, obstacles) {
  const { castle } = ROCKTOWN;
  const entry = entryAngle();
  const at = (angle, r) => ({ x: castle.x + Math.cos(angle) * r, z: castle.z + Math.sin(angle) * r });
  /** Which way a thing at `angle` is turned to have its front look out of the ring. */
  const outward = angle => Math.PI / 2 - angle;
  const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const parts = new PartsBuilder();

  // Where the tower's stump and the lookout stand, and where the footbridge starts.
  const stumpAt = entry + 2.2;
  const lookoutAt = entry + 4.25;
  const bridgeAt = CASTLE_ROCK.bridgeAngle;

  // The ring: lengths of wall one after another round the rim but for the opening, broken down to the ground at both sides of it.
  const walls = building('rockring');
  /** Sets one piece of it down about its own foot: in the model the pieces stand in a row. */
  const lay = (name, place, mirrored = false) => {
    const { x, y, z } = walls.hinge(name);
    const frame = standing(place).multiply(stretched(mirrored ? -1 : 1, 1, 1));
    setDown(parts, walls, frame.multiply(moved(-x, -y, -z)), [name]);
  };
  const step = LENGTH / RING;
  const first = entry + OPENING / 2 / RING + 0.02;
  const count = Math.floor((Math.PI * 2 - OPENING / RING - 0.04) / step);
  for (let k = 0; k < count; k++) {
    const angle = first + (k + 0.5) * step;
    const p = at(angle, RING);
    const last = k === count - 1;
    // Low under the footbridge, whose logs lie across it. The tower's stump takes the place of the ring where it stands.
    const name = k === 0 || last ? 'end' : apart(angle, bridgeAt) < step * 0.8 ? 'low' : WALLS[k % WALLS.length];
    if (apart(angle, stumpAt) >= 0.2) {
      // Every other one a little higher, so that no two tops share a plane.
      const y = terrainHeight(p.x, p.z) + (k % 2) * 0.02;
      lay(name, { ...p, y, ry: outward(angle) }, last);
    }
    // One capsule along each length, its ends overlapping the next: a solid wall all the way round.
    const [tx, tz] = [-Math.sin(angle), Math.cos(angle)];
    const half = LENGTH / 2 + 0.05;
    obstacles.push({ ax: p.x - tx * half, az: p.z - tz * half, bx: p.x + tx * half, bz: p.z + tz * half, radius: 0.6 });
    if (k % 8 === 7) yield 'castle';
  }
  yield 'castle';

  // The stump of the round tower, its level rim towards the middle, and the pennant on its pole.
  const stump = at(stumpAt, 13.5);
  const stumpGround = terrainHeight(stump.x, stump.z);
  lay('tower', { ...stump, y: stumpGround, ry: outward(stumpAt) + Math.PI });
  lay('pennant', { ...stump, y: stumpGround, ry: 0.7 });
  obstacles.push({ ...stump, radius: 2.7 });
  yield 'castle';

  // The lookout, its ladder on the side towards the middle and its outer posts against the wall.
  const lookout = at(lookoutAt, 13.1);
  building('rocklookout').add(parts, {
    ...lookout,
    y: terrainHeight(lookout.x, lookout.z),
    ry: outward(lookoutAt) + Math.PI,
  });
  // Its solid is two circles across it, from the ladder's foot to the ring: the deck is a metre and a half above anything that drives.
  for (const r of [12.9, 14.3]) obstacles.push({ ...at(lookoutAt, r), radius: 1.75 });
  yield 'castle';

  // The footbridge from the ring, over the rim, to the tower beside the rock.
  const landing = ROCK_PIECES.find(p => p.landing)?.landing;
  if (landing) {
    const from = at(bridgeAt, 14.2);
    const towards = Math.atan2(landing.z - castle.z, landing.x - castle.x);
    const end = {
      x: landing.x - Math.cos(towards) * landing.r * 0.75,
      z: landing.z - Math.sin(towards) * landing.r * 0.75,
    };
    const along = Math.atan2(end.x - from.x, end.z - from.z);
    const middle = { x: (from.x + end.x) / 2, z: (from.z + end.z) / 2 };
    building('polebridge').add(parts, {
      ...middle,
      y: CASTLE_ROCK.top + 1.13,
      ry: along,
    });
    // Its struts stand in the rock at either end, and a car can come by below.
    for (const out of [-STRUTS.out, STRUTS.out]) {
      const [x, z] = [middle.x + Math.sin(along) * out, middle.z + Math.cos(along) * out];
      const [dx, dz] = [Math.cos(along) * STRUTS.half, -Math.sin(along) * STRUTS.half];
      obstacles.push({ ax: x - dx, az: z - dz, bx: x + dx, bz: z + dz, radius: 0.5 });
    }
  }
  group.add(parts.mesh());

  return { occluders: [] };
}
