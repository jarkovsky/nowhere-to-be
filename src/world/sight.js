// How far the world is drawn, and how far off anything in it is kept in the picture at all. What a
// frame costs goes by what lies within these distances of the camera, however big the world is.
import * as THREE from 'three';
import { farLandAt, pastBorder } from './farlands.js';
import { BORDER } from './landsite.js';

/** Nothing further than this ahead of the camera is drawn: by then the haze has all but hidden it. */
export const FAR = 1900;

/**
 * Nothing further than this from the camera, in any direction, is in the picture: a little past
 * FAR, which the far corners of a wide screen reach beyond. Ground, trees and landmarks further
 * off are not looked at when a frame is drawn, and nothing in a landmark is kept moving.
 */
export const SIGHT = 2400;

/**
 * The haze as it is now, for working out what is lost in it (see lostInHaze): the scene's fog
 * `density`, where the camera is, `eye`, and the way it looks, `ahead`, and whether what is lost is
 * to be worked out afresh this frame, `fresh` (see lookThroughHaze).
 */
export const haze = { density: 0, eye: { x: 0, y: 0, z: 0 }, ahead: new THREE.Vector3(0, 0, -1), fresh: true };

/**
 * How far off something at (x, z), other than the ground, is drawn from `eye`: as far as SIGHT, but from
 * a far land less and less of what is in the valley the further out the camera is, down to what is within
 * 650 m of it half a kilometre past the border, as the mountains between stand in front of the rest.
 */
export function seenFrom(eye, x, z) {
  if (pastBorder(x, z) || !farLandAt(eye.x, eye.z)) return SIGHT;
  const out = Math.max(Math.abs(eye.x), Math.abs(eye.z)) - BORDER;
  return SIGHT - (SIGHT - 650) * Math.min(1, out / 500);
}

/** What is lost in the haze is worked out afresh at least every this many frames. */
const EVERY = 8;
const last = { frames: 0, x: Infinity, y: 0, z: 0, ahead: new THREE.Vector3(), density: 0 };

/**
 * Called by the game every frame, with the scene's fog `density` and the `camera`. What is lost in
 * the haze is worked out afresh every few frames, and at once if the camera has moved or turned more
 * than a little or the haze has thickened or thinned; in between, what was lost stays lost.
 */
export function lookThroughHaze(density, camera) {
  haze.density = density;
  haze.eye = camera.position;
  camera.getWorldDirection(haze.ahead);
  const { x, y, z } = camera.position;
  haze.fresh =
    ++last.frames >= EVERY ||
    Math.hypot(x - last.x, y - last.y, z - last.z) > 4 ||
    haze.ahead.dot(last.ahead) < 0.998 ||
    Math.abs(density - last.density) > density * 0.02;
  if (haze.fresh) Object.assign(last, { frames: 0, x, y, z, density }).ahead.copy(haze.ahead);
}

/** Less than this share of something's own colour shows through the haze, and it can't be made out at all. */
const LOST = 1 / 50;

/**
 * How far above the camera, for every metre away, the sky behind something is still the haze's own
 * colour, to within LOST (see the sky in sky.js): higher up it is bluer, and something however deep
 * in the haze stands out against it.
 */
const SKYLINE = 0.005;

/**
 * True if all of what lies in `sphere` shows less than LOST of its own colour through the haze, and
 * none of it stands against the sky above the haze, so leaving it out of the picture changes nothing
 * that can be seen. The haze is worked out as the shader in sky.js works it out, from the depth of
 * the sphere's nearest point in front of the camera, as thin as the haze is at the height halfway to
 * the sphere's top; the morning mist, which only thickens it, is left out.
 */
export function lostInHaze({ center, radius }) {
  const { density, eye, ahead } = haze;
  if (!(density > 0)) return false;
  const depth = (center.x - eye.x) * ahead.x + (center.y - eye.y) * ahead.y + (center.z - eye.z) * ahead.z - radius;
  if (depth <= 0) return false;
  const away = Math.hypot(center.x - eye.x, center.z - eye.z) - radius;
  if (center.y + radius - eye.y > SKYLINE * away) return false;
  const height = Math.min(1, Math.max(0, ((eye.y + center.y + radius) / 2 + 5) / 135));
  const thickness = density * (1.6 - height * height * (3 - 2 * height));
  const steady = Math.min(1, Math.max(0, (density - 0.0012) / 0.002));
  const reach = depth * (1 + (depth * (1 - steady * steady * (3 - 2 * steady))) / 1000);
  return thickness * reach > -Math.log(LOST);
}

/**
 * True if any of what lies in `sphere` might be lost in the haze (see lostInHaze): if its furthest
 * point would be, in the haze at its thickest.
 */
export function partlyLostInHaze({ center, radius }) {
  const { density, eye, ahead } = haze;
  if (!(density > 0)) return false;
  const depth = (center.x - eye.x) * ahead.x + (center.y - eye.y) * ahead.y + (center.z - eye.z) * ahead.z + radius;
  return depth > 0 && density * 1.6 * depth * (1 + depth / 1000) > -Math.log(LOST);
}

const sphere = new THREE.Sphere();

/** Adds to `found` the meshes in `group` that are lost in the haze, as they stood when the last frame was drawn. */
export function findLostInHaze(group, found) {
  group.traverseVisible(object => {
    if (!object.isMesh || object.isInstancedMesh || !object.frustumCulled) return;
    if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
    if (lostInHaze(sphere.copy(object.geometry.boundingSphere).applyMatrix4(object.matrixWorld))) found.push(object);
  });
}

/** The meshes found lost in the haze when it was last worked out (see hideLostInHaze). */
const lost = [];

/**
 * Leaves out of the frame about to be drawn the meshes lost in the haze in those of `objects` that
 * are groups with no name, the cars, animals and people moving about, and in the landmarks (see
 * `findLostInHaze` in landmarks/index.js), adding them to `hidden` to be shown again once it is
 * drawn (see showAgain), so whatever else shows and hides them is left to do so. The scenery leaves
 * out what is lost in the haze itself.
 */
export function hideLostInHaze(objects, landmarks, hidden) {
  if (!(haze.density > 0)) return;
  if (haze.fresh) {
    lost.length = 0;
    for (const group of objects) if (group.isGroup && !group.name && group.visible) findLostInHaze(group, lost);
    landmarks.findLostInHaze(lost);
  }
  for (const object of lost) {
    if (!object.visible) continue;
    object.visible = false;
    hidden.push(object);
  }
}

/** Shows again what hideLostInHaze left out of a frame, once it is drawn. */
export function showAgain(hidden) {
  for (const object of hidden) object.visible = true;
  hidden.length = 0;
}
