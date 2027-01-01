// The castle ruin on the knoll in the middle of the lakeland's island: a broken ring wall round the
// top, open where the track comes in and in two wide gaps besides, and one tall round tower still
// standing on the far side. All of it is made in Blender. The tower (models/roundtower.py) is torn from
// the ground up, the piece that came away leaning off behind it and the tower leaning the other way,
// with a tooth of wall left standing over its rim. The wall is laid from the pieces of
// models/ringwall.py, one after another along the ring, each meeting the last face to face: lengths
// of three heights, a broken end, the pier at a corner and the jambs of the gateway, in the tower's
// stone. The yard inside the ring is left open, with a few flat fallen stones in it.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { LAKELAND, TRACKS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { building } from './homes.js';
import { moved, setDown } from './setdown.js';

/** How far from the middle the wall runs. */
const RING = 12.3;
/**
 * The tower as models/roundtower.py makes it, in its own frame, whose front (+Z) looks into the yard: how far
 * out its face is at its foot, how high its rim is, half the width of the square that fits within its stone all
 * the way up, and the round that holds the piece torn off it and the stones fallen before that, with the square
 * that fits within that piece's round (where its middle is, which way it is turned, half its width, how tall).
 */
const TOWER = {
  radius: 3.4,
  rim: 10.9,
  within: 2.1,
  shard: {
    x: -1.53,
    z: -1.29,
    radius: 3.1,
    block: { x: -2.45, z: -2.06, turn: (230 * Math.PI) / 180, half: 1.5, tall: 7.8 },
  },
};
/** How far the tower's middle is from the castle's: its face just clear of the yard, the ring wall running into its sides. */
const TOWER_OUT = 12.5;
/** Where the tower stands, in degrees round from the gateway. */
const TOWER_AT = 180;

/**
 * The pieces of wall as models/ringwall.py makes them, each about the middle of its foot: a chord of the ring
 * along the model's X, its ends cut towards the ring's middle and its outer face to the model's +Z. How long it
 * is, how far its foot reaches from the wall's line into the ring and out of it, and how far past its end the
 * stones fallen from it lie.
 */
const PIECES = {
  tall: { long: 3.2, half: [0.62, 0.62] },
  mid: { long: 2.6, half: [0.62, 0.62] },
  low: { long: 2.6, half: [0.62, 0.62], past: 0.5 },
  end: { long: 2.6, half: [0.62, 0.62], past: 0.6 },
  corner: { long: 1.5, half: [0.66, 1.14] },
  jamb: { long: 1.4, half: [0.79, 0.79] },
};
/** How far each piece runs into the one before it, and how much higher every other one stands, so that no two tops share a plane. */
const LAP = 0.04;
const STAGGER = 0.025;
/** The flat stones of the yard, and how far each reaches from its middle. */
const SLABS = ['slab', 'slab.b', 'slab.c'];
const SLAB_REACH = 0.6;

/**
 * The lengths of wall: where each begins, in degrees round the ring from the middle of the gateway (the angle
 * the track comes in at), which way round it runs from there, and the pieces it is laid from, in order. Each
 * begins where it stands tallest, at the gateway or in the tower's side, and breaks down as it goes.
 */
const WALLS = [
  // The east pier of the gateway: its jamb, the wall at its full height with a slit in it, and its broken end.
  { from: -36, turn: -1, pieces: ['jamb', 'tall', 'end'] },
  // The west pier, lower, with two teeth left of what stood on it.
  { from: 36, turn: 1, pieces: ['jamb', 'mid', 'low'] },
  // From the tower round to the west side, over the hollow: as far as a pier at its full height, and low beyond it.
  { from: 168, turn: -1, pieces: ['tall', 'corner', 'low'] },
  // From the tower the other way, breaking down at once.
  { from: 192, turn: 1, pieces: ['tall', 'end'] },
];

const middle = { x: LAKELAND.castle.x, z: LAKELAND.castle.z };
const rad = degrees => (degrees * Math.PI) / 180;
/** The point `radius` metres from the middle at `angle` radians: 0 is south, a quarter turn is east. */
const polar = (angle, radius) => ({
  x: middle.x + Math.sin(angle) * radius,
  z: middle.z + Math.cos(angle) * radius,
});
/** The angle a chord of the ring this long takes up. */
const chord = long => 2 * Math.asin(long / 2 / RING);

const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);
const UPRIGHT = new THREE.Vector3(0, 1, 0);
/** The frame of a thing at `at`, turned `turn` (about the upright, or any other way), its own mirror image, end for end, if `mirrored`. */
function frameAt(at, turn, mirrored = false) {
  const quaternion = turn.isQuaternion ? turn : new THREE.Quaternion().setFromAxisAngle(UPRIGHT, turn);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(at.x, at.y, at.z),
    quaternion,
    new THREE.Vector3(mirrored ? -1 : 1, 1, 1),
  );
}

/** Sets a piece of the ring wall down in a frame, about its own foot: in the model the pieces stand in a row. */
function lay(parts, stone, name, frame) {
  const { x, y, z } = stone.hinge(name);
  setDown(parts, stone, frame.multiply(moved(-x, -y, -z)), [name]);
}

/** The angle at which the track comes in over the ring, where it passes nearest the ring's line. */
function gatewayAngle() {
  const path = TRACKS.find(track => track.id === 'castle').path;
  let best = { angle: 0, distance: Infinity };
  for (let degrees = 0; degrees < 360; degrees += 0.5) {
    const at = polar(rad(degrees), RING);
    const { distance } = path.nearest(at.x, at.z);
    if (distance < best.distance) best = { angle: rad(degrees), distance };
  }
  return best.angle;
}

/** Where the tower's middle stands. */
export function towerSite() {
  return polar(gatewayAngle() + rad(TOWER_AT), TOWER_OUT);
}

/**
 * One length of wall: its pieces as chords of the ring, one after another, all on one level so that their
 * courses run on from piece to piece. The knoll falls away under the wall, by more than a metre along the
 * longest of them, so the level is the middle of the ground's along it, and the pieces go down into the ground
 * where it is higher and stand out of it on their feet where it is lower. A piece is made to run the way the
 * angles do; where the wall runs the other way it is its own mirror image.
 */
function wall(parts, obstacles, stone, gate, { from, turn, pieces }) {
  const laid = [];
  let angle = gate + rad(from);
  for (const name of pieces) {
    const piece = PIECES[name];
    const across = chord(piece.long);
    const facing = angle + (turn * across) / 2;
    laid.push({ name, piece, facing, at: polar(facing, RING * Math.cos(across / 2)) });
    angle += turn * (across - chord(LAP));
  }
  const grounds = laid.flatMap(({ piece, at, facing }) =>
    [-0.5, 0, 0.5].map(f =>
      terrainHeight(at.x + Math.cos(facing) * f * piece.long, at.z - Math.sin(facing) * f * piece.long),
    ),
  );
  const level = (Math.min(...grounds) + Math.max(...grounds)) / 2;
  laid.forEach(({ name, piece, at, facing }, i) => {
    lay(parts, stone, name, frameAt({ ...at, y: level + (i % 2) * STAGGER }, facing, turn < 0));
    // What stops the car: the foot of the piece, which reaches further out of the ring than into it at a pier, and
    // the stones fallen past its end.
    const [inward, outward] = piece.half;
    const [sideways, onward] = [(outward - inward) / 2, (turn * (piece.past ?? 0)) / 2];
    obstacles.push({
      x: at.x + Math.sin(facing) * sideways + Math.cos(facing) * onward,
      z: at.z + Math.cos(facing) * sideways - Math.sin(facing) * onward,
      halfX: (outward + inward) / 2 + 0.03,
      halfZ: (piece.long + (piece.past ?? 0)) / 2,
      rotation: facing + Math.PI / 2,
      radius: 0,
    });
  });
}

/**
 * The tower, its doorway looking across the yard at the gateway. Its ground is the yard's, where its front
 * stands; the knoll falls away behind it, and it goes down into that. Returns its far shape where it stands,
 * for the camera to keep out of.
 */
function tower(parts, obstacles, gate) {
  const here = towerSite();
  const [sin, cos] = [Math.sin(gate), Math.cos(gate)];
  /** A point of the tower's own frame, on the map. */
  const local = (lx, lz) => ({ x: here.x + lx * cos + lz * sin, z: here.z - lx * sin + lz * cos });
  const front = local(0, TOWER.radius);
  const base = terrainHeight(front.x, front.z);
  const keep = building('roundtower');
  keep.add(parts, { x: here.x, y: base, z: here.z, ry: gate });
  obstacles.push({ x: here.x, z: here.z, radius: TOWER.radius });
  // To the camera both are buildings besides (see BLOCK in core/camera.js): a car backed up against one is looked
  // down on from over its own roof, two metres clear of the stone, where the shell alone would bring the camera
  // down to within a finger of the wall. Each square lies inside the rounds above, so nothing more stops a car.
  const { block } = TOWER.shard;
  obstacles.push(
    { x: here.x, z: here.z, halfX: TOWER.within, halfZ: TOWER.within, rotation: gate, radius: 0, tall: TOWER.rim },
    {
      ...local(block.x, block.z),
      halfX: block.half,
      halfZ: block.half,
      rotation: gate + block.turn,
      radius: 0,
      tall: block.tall,
    },
  );
  return keep.file.far.map(node => {
    const shell = new THREE.Mesh(node.geometry);
    frameAt({ x: here.x, y: base, z: here.z }, gate)
      .multiply(HALF_TURN)
      .multiply(node.modelMatrix)
      .decompose(shell.position, shell.quaternion, shell.scale);
    shell.updateMatrixWorld();
    return shell;
  });
}

/** A few flat stones fallen in the yard, lying as the ground does with only their tops out of it: too low to drive into. */
function slabs(parts, stone, random, gate) {
  const path = TRACKS.find(track => track.id === 'castle').path;
  for (let i = 0; i < 9; i++) {
    const angle = gate + rad(i * 40 + random() * 25);
    const spot = polar(angle, 3 + random() * 5.5);
    const turn = random() * Math.PI * 2;
    if (path.nearest(spot.x, spot.z).distance < 2) continue;
    const rise = (dx, dz) =>
      (terrainHeight(spot.x + dx, spot.z + dz) - terrainHeight(spot.x - dx, spot.z - dz)) / (2 * SLAB_REACH);
    const lie = new THREE.Quaternion()
      .setFromUnitVectors(UPRIGHT, new THREE.Vector3(-rise(SLAB_REACH, 0), 1, -rise(0, SLAB_REACH)).normalize())
      .multiply(new THREE.Quaternion().setFromAxisAngle(UPRIGHT, turn));
    lay(parts, stone, SLABS[i % SLABS.length], frameAt({ ...spot, y: terrainHeight(spot.x, spot.z) }, lie));
  }
}

/** Builds it all at once (see castleSlices). */
export const buildCastle = (group, obstacles) => runToEnd(castleSlices(group, obstacles));

/** Builds the castle ruin, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* castleSlices(group, obstacles) {
  const parts = new PartsBuilder();
  const random = createRandom(8123);
  const gate = gatewayAngle();
  const stone = building('ringwall');
  for (const length of WALLS) {
    wall(parts, obstacles, stone, gate, length);
    yield 'walls';
  }
  // The camera pulls in rather than end up inside the tower or the piece torn off it.
  const occluders = tower(parts, obstacles, gate);
  yield 'tower';
  slabs(parts, stone, random, gate);
  yield 'slabs';
  group.add(parts.mesh());
  return { occluders, gateway: gate };
}
