// The castle on the rock: rock castles in that country were timber on top of sandstone. On the level
// top of the castle rock a ring of big sandstone blocks stands round the rim, waist high with slits
// between them, open where the track comes up; the stump of a round tower stands on one side with a
// pennant on a pole; a timber lookout with a rail and a ladder stands on another; and a wooden
// footbridge runs from the far side of the ring across to the tower that stands beside the rock.
// The middle of the top is left open for turning a car round.
import * as THREE from 'three';
import { ROCKTOWN } from '../layout.js';
import { createRandom } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { PartsBuilder } from '../build.js';
import { rockMaterial } from '../rocks.js';
import { CASTLE_ROCK, ROCK_PIECES } from '../rockplan.js';
import { StoneBuilder } from '../sandstone.js';
import { terrainHeight } from '../terrain.js';

const TIMBER = '#8a6540';
const DARK_TIMBER = '#5d4430';
const PLANK = '#a8875f';
const ROPE = '#c9b48a';
/** The ring's radius to the middle of its blocks, and the width of the opening where the track comes in. */
const RING = 15.2;
const OPENING = 7.2;
const BLOCK = 2.5;
const SLIT = 0.4;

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
  const top = CASTLE_ROCK.top;
  const random = createRandom(7011);
  const entry = entryAngle();
  const at = (angle, r) => ({ x: castle.x + Math.cos(angle) * r, z: castle.z + Math.sin(angle) * r });
  const stones = new StoneBuilder();
  const timber = new PartsBuilder({ bevel: 0.05 });
  const up = new THREE.Vector3(0, 1, 0);
  const place = (x, y, z, yaw = 0) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(up, yaw),
      new THREE.Vector3(1, 1, 1),
    );

  // Where the tower's stump and the lookout stand, and where the footbridge starts.
  const stumpAt = entry + 2.2;
  const lookoutAt = entry + 4.25;
  const bridgeAt = CASTLE_ROCK.bridgeAngle;
  const stump = { ...at(stumpAt, 13.5), radius: 2.7 };

  // The ring: blocks end to end round the rim but for the opening, each a little different.
  const step = (BLOCK + SLIT) / RING;
  const first = entry + OPENING / 2 / RING + 0.02;
  const count = Math.floor((Math.PI * 2 - OPENING / RING - 0.04) / step);
  for (let k = 0; k < count; k++) {
    const angle = first + (k + 0.5) * step;
    const p = at(angle, RING);
    // Three heights and thicknesses, so the blocks share three shapes.
    const [high, thick] = [[1.15, 1.3, 1.45][k % 3], [1.3, 1.45, 1.25][(k + 1) % 3]];
    yield 'castle';
    const ground = terrainHeight(p.x, p.z);
    const turned = -angle + Math.PI / 2;
    // The tower's stump takes the place of the ring where it stands.
    const covered = Math.abs(Math.atan2(Math.sin(angle - stumpAt), Math.cos(angle - stumpAt))) < 0.2;
    if (!covered) {
      stones.block([BLOCK, high + 0.6, thick], k % 3, place(p.x, ground + high / 2 - 0.3, p.z, turned), {
        tone: 0.95 + random() * 0.1,
        bevel: 0.3,
      });
    }
    // One capsule along each block, ends overlapping the next: a solid wall with only slits in it.
    const [tx, tz] = [-Math.sin(angle), Math.cos(angle)];
    const half = (BLOCK + SLIT) / 2 + 0.05;
    obstacles.push({ ax: p.x - tx * half, az: p.z - tz * half, bx: p.x + tx * half, bz: p.z + tz * half, radius: 0.6 });
    if (k % 8 === 7) yield 'castle';
  }
  yield 'castle';

  // The stump of a round tower: courses of blocks round, the top course broken.
  const courses = 4;
  for (let c = 0; c < courses; c++) {
    const around = 10;
    for (let k = 0; k < around; k++) {
      if (k % 3 === 2) yield 'castle';
      if (c === courses - 1 && k % 3 === 1) continue;
      const angle = ((k + (c % 2) * 0.5) / around) * Math.PI * 2;
      const [x, z] = [stump.x + Math.cos(angle) * 2.15, stump.z + Math.sin(angle) * 2.15];
      const ground = terrainHeight(stump.x, stump.z);
      // Each block a little taller or shorter than the next, so that no two share a level face.
      const high = [1.2, 1.32, 1.44, 1.26][(k + c) % 4];
      yield 'castle';
      stones.block(
        [1.85, high, 1.2],
        (k + c) % 3,
        place(x, ground + 0.1 + c * 1.1 + (high - 1.2) / 2, z, -angle + Math.PI / 2),
        {
          tone: 0.93 + random() * 0.12,
          bevel: 0.3,
        },
      );
    }
    yield 'castle';
  }
  obstacles.push({ x: stump.x, z: stump.z, radius: stump.radius });
  // The pole for the pennant stands in the stump.
  const stumpGround = terrainHeight(stump.x, stump.z);
  const poleTop = stumpGround + 4.4 + 4.2;
  timber.beam(
    { x: stump.x, y: stumpGround - 1.6, z: stump.z },
    { x: stump.x, y: poleTop, z: stump.z },
    0.14,
    DARK_TIMBER,
  );
  // The pennant: a long triangle, red and cream.
  const turn = -0.7;
  const flagAt = (along, thick, wide, high, color) => {
    const [x, z] = [stump.x + Math.cos(turn) * along, stump.z - Math.sin(turn) * along];
    timber.box(wide, high, thick, color, { x, y: poleTop - 0.45, z, ry: turn });
  };
  flagAt(0.85, 0.04, 1.7, 0.42, '#cf4d2e');
  flagAt(0.7, 0.09, 1.1, 0.14, '#f1e3be');
  flagAt(1.95, 0.05, 0.5, 0.26, '#cf4d2e');
  yield 'castle';

  // The lookout: four posts, a deck with a rail on three sides and a ladder up its inner side.
  const lookout = at(lookoutAt, 13.4);
  const deckHeight = 3.1;
  const base = terrainHeight(lookout.x, lookout.z);
  const local = (across, along) => ({
    x: lookout.x + Math.cos(lookoutAt) * along - Math.sin(lookoutAt) * across,
    z: lookout.z + Math.sin(lookoutAt) * along + Math.cos(lookoutAt) * across,
  });
  const deckAt = (across, along, y) => ({ ...local(across, along), y: base + y });
  for (const [across, along] of [
    [-1.4, -1.4],
    [1.4, -1.4],
    [-1.4, 1.4],
    [1.4, 1.4],
  ]) {
    const p = local(across, along);
    // The posts stand through the deck and carry the rail.
    timber.beam({ ...p, y: terrainHeight(p.x, p.z) - 0.8 }, deckAt(across, along, deckHeight + 0.95), 0.24, TIMBER);
  }
  timber.box(3.2, 0.16, 3.2, PLANK, { ...local(0, 0), y: base + deckHeight + 0.08, ry: -lookoutAt + Math.PI / 2 });
  // The rail: the two sides and the outer edge, which the ring's blocks stand behind.
  for (const [a, b] of [
    [
      [-1.4, -1.4],
      [-1.4, 1.4],
    ],
    [
      [1.4, -1.4],
      [1.4, 1.4],
    ],
    [
      [-1.4, 1.4],
      [1.4, 1.4],
    ],
  ]) {
    timber.beam(deckAt(...a, deckHeight + 0.95), deckAt(...b, deckHeight + 0.95), 0.1, TIMBER);
    timber.beam(deckAt(...a, deckHeight + 0.5), deckAt(...b, deckHeight + 0.5), 0.07, TIMBER);
  }
  // The ladder, leaning on the inner edge, its feet a little out from the deck.
  const footOf = across => {
    const p = local(across, -2.1);
    return { ...p, y: terrainHeight(p.x, p.z) - 0.4 };
  };
  const rungAt = (across, t) => {
    const [from, to] = [deckAt(across, -1.5, deckHeight + 0.2), footOf(across)];
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t };
  };
  for (const across of [-0.45, 0.45]) timber.beam(deckAt(across, -1.5, deckHeight + 0.2), footOf(across), 0.1, TIMBER);
  for (let rung = 0; rung < 8; rung++) {
    timber.beam(rungAt(-0.45, (rung + 0.5) / 8.4), rungAt(0.45, (rung + 0.5) / 8.4), 0.07, TIMBER);
  }
  // The lookout's solid is two circles across it, reaching the ring: the deck is a metre and a half above anything that drives.
  for (const along of [-0.2, 0.9]) obstacles.push({ ...local(0, along), radius: 1.75 });
  yield 'castle';

  // The footbridge from the ring, over the rim, to the tower beside the rock.
  const landing = ROCK_PIECES.find(p => p.landing)?.landing;
  const bridge = { from: { ...at(bridgeAt, 14.2), y: top + 1.1 } };
  if (landing) {
    const towards = Math.atan2(landing.z - castle.z, landing.x - castle.x);
    const end = {
      x: landing.x - Math.cos(towards) * landing.r * 0.75,
      z: landing.z - Math.sin(towards) * landing.r * 0.75,
      y: top + 1.05,
    };
    const length = Math.hypot(end.x - bridge.from.x, end.z - bridge.from.z);
    const sag = 0.4;
    const planks = Math.round(length / 0.75);
    const pointAt = (t, lift = 0) => ({
      x: bridge.from.x + (end.x - bridge.from.x) * t,
      y: bridge.from.y + (end.y - bridge.from.y) * t - sag * 4 * t * (1 - t) + lift,
      z: bridge.from.z + (end.z - bridge.from.z) * t,
    });
    const yaw = Math.atan2(end.x - bridge.from.x, end.z - bridge.from.z);
    for (let k = 0; k < planks; k++) {
      const p = pointAt((k + 0.5) / planks);
      timber.box(1.5, 0.1, 0.62, k % 2 ? PLANK : '#9a7a52', { x: p.x, y: p.y, z: p.z, ry: yaw });
    }
    const side = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    for (const across of [-0.85, 0.85]) {
      const line = t => {
        const p = pointAt(t, 1.05);
        return { x: p.x + side.x * across, y: p.y, z: p.z + side.z * across };
      };
      const pieces = 10;
      for (let k = 0; k < pieces; k++) timber.beam(line(k / pieces), line((k + 1) / pieces), 0.05, ROPE);
      for (const t of [0, 0.34, 0.67, 1]) {
        const p = pointAt(t);
        timber.beam({ x: p.x + side.x * across, y: p.y, z: p.z + side.z * across }, line(t), 0.09, TIMBER);
      }
    }
    // The two long ropes under the deck, the bridge's real support.
    for (const across of [-0.55, 0.55]) {
      const line = t => {
        const p = pointAt(t, -0.15);
        return { x: p.x + side.x * across, y: p.y, z: p.z + side.z * across };
      };
      for (let k = 0; k < 10; k++) timber.beam(line(k / 10), line((k + 1) / 10), 0.07, DARK_TIMBER);
      yield 'castle';
    }
  }

  const stone = new THREE.Mesh(stones.geometry(), rockMaterial);
  stone.castShadow = stone.receiveShadow = true;
  group.add(stone);
  group.add(timber.mesh());

  return { occluders: [] };
}
