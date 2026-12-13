// What the forest's sites are built of: grey granite, weathered timber, and round logs with their
// bark on and pale cut ends, laid between two points.
import * as THREE from 'three';
import { layLog } from '../fallentree.js';

export const GRANITE = ['#8b8a82', '#96948b', '#817f78', '#9d9a90'];
export const COPING = ['#a9a69b', '#b2afa3', '#a19e94'];
export const BARK = ['#5b4632', '#66503a', '#4f3d2c', '#6e5640'];
export const CUT = ['#cfa868', '#c49a5a', '#d6b47a'];
export const TIMBER = '#7a5c3e';
export const WEATHERED = '#6f6250';
export const SHINGLE = '#4c4038';

const up = new THREE.Vector3(0, 1, 0);
const along = new THREE.Vector3();
const middle = new THREE.Vector3();
const turn = new THREE.Quaternion();
const shapes = new Map();

/** A round of `sides` sides along +Y, `length` long, shared between logs of the same size. */
function round(radius, length, sides) {
  const key = `${radius.toFixed(3)}|${length.toFixed(3)}|${sides}`;
  if (!shapes.has(key)) {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, sides).toNonIndexed();
    geometry.deleteAttribute('uv');
    shapes.set(key, geometry);
  }
  return shapes.get(key);
}

/**
 * Adds a log from `a` to `b` (each { x, y, z }) to `parts`: its bark painted `bark`, its two cut
 * ends `end`.
 */
export function logBetween(parts, a, b, radius, bark = BARK[0], end = CUT[0], sides = 7) {
  along.set(b.x - a.x, b.y - a.y, b.z - a.z);
  const length = along.length();
  const part = round(radius, length, sides).clone();
  turn.setFromUnitVectors(up, along.normalize());
  middle.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  part.applyMatrix4(new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(1, 1, 1)));
  const normals = round(radius, length, sides).attributes.normal;
  const colors = new Float32Array(normals.count * 3);
  const [barkColor, endColor] = [new THREE.Color(bark), new THREE.Color(end)];
  for (let i = 0; i < normals.count; i++) {
    const color = Math.abs(normals.getY(i)) > 0.9 ? endColor : barkColor;
    colors.set([color.r, color.g, color.b], i * 3);
  }
  part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  parts.parts.push(part);
  return parts;
}

/** A log lying along +X, `length` long, centred on the origin, as a geometry of its own (for instancing). */
export function logGeometry(length, radius, bark = BARK[0], end = CUT[0], sides = 7) {
  const parts = { parts: [] };
  logBetween(parts, { x: -length / 2, y: 0, z: 0 }, { x: length / 2, y: 0, z: 0 }, radius, bark, end, sides);
  return parts.parts[0];
}

/**
 * Lays the capercaillie's fallen trunk, 9 m long, at `place` (a point on a path, with its heading
 * dx, dz), across the slope a little and sunk a hand's breadth into it, so that the boughs of its
 * crown rest on the ground on the downhill side too. Gives the way it points.
 */
export function layTrunk(root, place) {
  const heading = Math.atan2(place.dx, place.dz) + 0.5;
  layLog(root, place.x, place.z, heading, 9);
  root.position.y -= 0.1;
  return heading;
}
