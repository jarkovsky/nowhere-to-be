// The rock town's sandstone (see rockplan.js for where each rock stands and what shape it has): towers, walls, mushroom
// rocks and a balanced rock made in Blender (models/rocktowers.py, rockstacks.py and rockwalls.py), a few shapes set
// about the land turned, stretched and tinted differently. The rocks that stand together are drawn together as one
// mesh: near by of the shapes as they are, and from FAR metres off of their simple ones; and from FAR metres off
// all of a broad stretch of them, those of several such meshes together. What grows on them is drawn with the
// land's other trees (see rockplants.js).
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { model } from '../models.js';
import { shareCorners } from '../scatter.js';
import { ROCK_PIECES, footOf, rockShape, stretchOf } from '../rockplan.js';
import { terrainHeight } from '../terrain.js';
import { stoneMesh } from './rockstone.js';

/** The districts the rock is built in, each as a landmark of its own. */
export const ROCK_DISTRICTS = [...new Set(ROCK_PIECES.map(piece => piece.district))];

/**
 * From how far off a group of rocks is drawn as its simple shapes, in metres from its edge, and how wide the squares are
 * whose rocks go together, and the broad ones, whose rocks do from far off.
 */
const FAR = 120;
const SQUARE = 48;
const BROAD = 192;

/** The file each shape is in. */
const FILES = {
  'tower.broad': 'rockstacks',
  'tower.low': 'rockstacks',
  'rock.mushroom': 'rockstacks',
  'rock.balanced': 'rockstacks',
  'wall.short': 'rockwalls',
  'wall.long': 'rockwalls',
};
/** One of the shapes' own geometries, near or far. */
const shapeOf = (node, name = node) => model(FILES[node] ?? 'rocktowers').node(name).geometry;

/** The stone's two tints: grey, and a little warmer. */
const TINTS = [new THREE.Color(0.9, 0.9, 0.9), new THREE.Color(0.94, 0.9, 0.83)];

/** Builds one district's sandstone into `group`, and its obstacles into `obstacles`. */
export const buildRockDistrict = district => (group, obstacles) =>
  runToEnd(rockDistrictSlices(district)(group, obstacles));

const UP = new THREE.Vector3(0, 1, 0);
/** Where a rock stands, from the middle of its group. */
const placeOf = (piece, middle) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(piece.x - middle.x, footOf(piece) - middle.y, piece.z - middle.z),
    new THREE.Quaternion().setFromAxisAngle(UP, piece.yaw),
    new THREE.Vector3(...stretchOf(piece)),
  );

/**
 * How far out from a rock's own axis its face is, towards (`dx`, `dz`): gives the distance for a height in the world, or
 * 0 above its top. For what hangs on a rock or is made fast to it.
 */
export function faceOf(piece, dx, dz) {
  const rock = new THREE.Mesh(shapeOf(rockShape(piece).node));
  rock.matrixWorld.copy(placeOf(piece, new THREE.Vector3()));
  const ray = new THREE.Raycaster();
  return y => {
    ray.set(new THREE.Vector3(piece.x + dx * 30, y, piece.z + dz * 30), new THREE.Vector3(-dx, 0, -dz));
    const [hit] = ray.intersectObject(rock);
    return hit && hit.distance < 30 ? 30 - hit.distance : 0;
  };
}

/** The rock's tint, the other one of the two for every second rock. */
const tintOf = (piece, k) => TINTS[k % TINTS.length].clone().multiplyScalar(piece.tone);

/** The pieces that stand together, by the squares of the land `wide` metres across they are in. */
function groupsOf(pieces, wide) {
  const groups = new Map();
  for (const piece of pieces) {
    const key = `${Math.floor(piece.x / wide)},${Math.floor(piece.z / wide)}`;
    groups.set(key, [...(groups.get(key) ?? []), piece]);
  }
  return [...groups.values()];
}

/** The middle of where `pieces` stand, and how far off it the furthest of them is. */
function middleOf(pieces) {
  const middle = new THREE.Vector3();
  for (const { x, z } of pieces) middle.add(new THREE.Vector3(x, terrainHeight(x, z), z));
  middle.divideScalar(pieces.length);
  return { middle, reach: Math.max(...pieces.map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z))) };
}

/** The same, yielding after each group of rocks so the game can build it a slice at a time (see core/slices.js). */
export function rockDistrictSlices(district) {
  return function* (group, obstacles) {
    const mine = ROCK_PIECES.filter(piece => piece.district === district);
    /** Each shape's own and its simple one, with the corners its faces share kept once. */
    const made = new Map();
    for (const { node } of mine.map(rockShape)) {
      if (made.has(node)) continue;
      const [near, far] = [node, `far.${node}`].map(name => shapeOf(node, name));
      made.set(node, { near: yield* shareCorners(near), far: yield* shareCorners(far) });
    }
    for (const piece of mine) obstacles.push({ ...piece.solid });
    const meshOf = (pieces, which, middle) =>
      stoneMesh(
        pieces.map(piece => ({
          geometry: made.get(rockShape(piece).node)[which],
          place: placeOf(piece, middle),
          tint: tintOf(piece, mine.indexOf(piece)),
        })),
        middle,
      );
    for (const broad of groupsOf(mine, BROAD)) {
      const whole = middleOf(broad);
      // How far off the middle of the whole the furthest of its groups reaches: each has its simple shapes before it does.
      let most = 0;
      const groups = groupsOf(broad, SQUARE);
      const close = new THREE.Group();
      for (const pieces of groups) {
        const { middle, reach } = middleOf(pieces);
        const near = meshOf(pieces, 'near', middle);
        yield 'rock';
        const shown = new THREE.LOD();
        shown.name = `rock-${district}`;
        shown.position.copy(middle).sub(whole.middle);
        shown.addLevel(near, 0).addLevel(meshOf(pieces, 'far', middle), FAR + reach);
        close.add(shown);
        most = Math.max(most, shown.position.length() + reach);
        yield 'rock';
      }
      // One that is a broad stretch by itself has its simple shapes already.
      if (groups.length === 1) {
        const [only] = close.children;
        only.position.copy(whole.middle);
        group.add(only);
        continue;
      }
      const stretch = new THREE.LOD();
      stretch.name = `rocks-${district}`;
      stretch.position.copy(whole.middle);
      stretch.addLevel(close, 0).addLevel(meshOf(broad, 'far', whole.middle), FAR + most);
      group.add(stretch);
      yield 'rock';
    }
    return {};
  };
}
