// What the post-and-rail fences round the driving are made of: split wood gone grey, each post cut to a
// point to shed the rain and leaning its own way a little, each rail riven from a trunk. There are
// thousands of them, so neither has more triangles than a plain box.
import * as THREE from 'three';
import { PartsBuilder } from './build.js';

/** The wood on the sunny side of a post or a rail, on its other sides, and where it was last cut. */
const WOOD = { top: '#a09c80', sides: ['#8d886b', '#837e64', '#959074', '#88836a'], cut: '#a89f80' };

/** A shape of flat faces, each a list of corners [x, y, z] in order round it, seen from outside. */
function facesOf(faces) {
  const at = faces.flatMap(face => face.slice(2).flatMap((corner, k) => [face[0], face[k + 1], corner].flat()));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return geometry;
}

/** A post about its middle: 1.1 m from it to the shoulder and to its foot, which is in the ground and left open. */
export function postGeometry() {
  const [low, top] = [-1.1, 1.05];
  const foot = [
    [-0.12, low, -0.12],
    [-0.12, low, 0.12],
    [0.12, low, 0.12],
    [0.12, low, -0.12],
  ];
  const head = [
    [-0.11, top, -0.1],
    [-0.1, top - 0.02, 0.11],
    [0.11, top + 0.01, 0.1],
    [0.1, top - 0.01, -0.11],
  ];
  const tip = [0.015, top + 0.12, -0.01];
  const faces = foot.flatMap((corner, k) => {
    const next = (k + 1) % 4;
    return [
      [corner, foot[next], head[next], head[k]],
      [head[k], head[next], tip],
    ];
  });
  const paint = (x, y, z) =>
    y > top - 0.02 ? WOOD.cut : WOOD.sides[(x > Math.abs(z) ? 1 : 0) + (z > Math.abs(x) ? 2 : 0)];
  return new PartsBuilder().add(facesOf(faces), paint).geometry();
}

/** A rail along Z about its middle, a metre long, for each to be stretched: wider at the bottom, one edge of it split away. */
export function railGeometry() {
  const ring = (z, size) =>
    [
      [-0.075, -0.07],
      [0.07, -0.08],
      [0.05, 0.07],
      [-0.035, 0.08],
    ].map(([x, y]) => [x * size, y * size, z]);
  const [back, front] = [ring(-0.5, 0.9), ring(0.5, 1.08)];
  const faces = back.map((corner, k) => {
    const next = (k + 1) % 4;
    return [corner, back[next], front[next], front[k]];
  });
  const paint = (x, y) => (y > 0.05 ? WOOD.top : WOOD.sides[x > 0 ? 1 : 0]);
  return new PartsBuilder().add(facesOf([...faces, [...back].reverse(), front]), paint).geometry();
}

/** A number from 0 to 1 for where something stands and `salt`, always the same for the same place. */
function chance({ x, y, z }, salt) {
  const v = Math.sin(x * 12.9898 + z * 78.233 + y * 3.17 + salt * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

const at = new THREE.Vector3();
const turn = new THREE.Matrix4();
const tilt = new THREE.Euler();
/** How weathered a piece is, over the colours of its shape: silvered, brown or green. */
const AGES = ['#ffffff', '#efe9df', '#dcd6cb', '#e6e8d6', '#f7efe0'].map(color => new THREE.Color(color));

/**
 * The post that stands at `matrix`, turned and leant a little its own way, and the rail that lies there rolled over
 * as it came: a new { matrix, color } each, for a scatter. Their places and lengths stay as they are.
 */
export function wornPost(matrix) {
  at.setFromMatrixPosition(matrix);
  tilt.set((chance(at, 1) - 0.5) * 0.07, (chance(at, 2) - 0.5) * 0.8, (chance(at, 3) - 0.5) * 0.07);
  return { matrix: matrix.clone().multiply(turn.makeRotationFromEuler(tilt)), color: ageAt(at) };
}
export function wornRail(matrix) {
  at.setFromMatrixPosition(matrix);
  const over = Math.floor(chance(at, 4) * 4) * (Math.PI / 2) + (chance(at, 5) - 0.5) * 0.3;
  return { matrix: matrix.clone().multiply(turn.makeRotationZ(over)), color: ageAt(at) };
}
const ageAt = spot => AGES[Math.floor(chance(spot, 6) * AGES.length)];
