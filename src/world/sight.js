// How far the world is drawn, and how far off anything in it is kept in the picture at all. What a
// frame costs goes by what lies within these distances of the camera, however big the world is.
import * as THREE from 'three';
import { behindHills } from './hills.js';
import { HAZE_FAR, HAZE_NEAR, HAZE_THICK, skyRise } from './sky.js';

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
 * `density`, where the camera is, `eye`, the way it looks, `ahead`, and how large it shows things,
 * `lens` (see tooSmall), and whether what is lost is to be worked out afresh this frame, `fresh`
 * (see lookThroughHaze).
 */
export const haze = {
  density: 0,
  eye: { x: 0, y: 0, z: 0 },
  ahead: new THREE.Vector3(0, 0, -1),
  lens: 2,
  fresh: true,
};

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
  haze.lens = camera.projectionMatrix.elements[5];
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
const SKYLINE = (() => {
  let up = 0.05;
  while (skyRise(up) > LOST) up -= 0.0005;
  return up;
})();

/**
 * How thick the haze is before all of what lies in `sphere`, as the power of e its own colour is
 * faded by, or 0 where some of it is beside the camera or stands against the sky above the haze.
 * The haze is worked out as the shader in sky.js works it out, from the depth of the sphere's nearest
 * point in front of the camera, as thin as the haze is at the height halfway to the sphere's top; the
 * morning mist, which only thickens it, is left out. With `room`, it is what it will be at the least
 * once the camera has come that much nearer.
 */
function hazeBefore({ center, radius }, room = 0) {
  const { density, eye, ahead } = haze;
  if (!(density > 0)) return 0;
  const depth =
    (center.x - eye.x) * ahead.x + (center.y - eye.y) * ahead.y + (center.z - eye.z) * ahead.z - radius - room;
  if (depth <= 0) return 0;
  const away = Math.hypot(center.x - eye.x, center.z - eye.z) - radius;
  if (center.y + radius - eye.y > SKYLINE * away) return 0;
  const height = Math.min(1, Math.max(0, ((eye.y + center.y + radius) / 2 + 5) / 135));
  const thickness = density * (1.6 - height * height * (3 - 2 * height));
  const steady = Math.min(1, Math.max(0, (density - HAZE_THICK[0]) / (HAZE_THICK[1] - HAZE_THICK[0])));
  const clear = 1 - steady * steady * (3 - 2 * steady);
  return thickness * depth * (1 + clear * ((depth * HAZE_FAR) / 1000 - HAZE_NEAR));
}

/**
 * True if all of what lies in `sphere` shows less than LOST of its own colour through the haze, and
 * none of it stands against the sky above the haze, so leaving it out of the picture changes nothing
 * that can be seen. With `room`, it is still true once the camera has come that much nearer.
 */
export const lostInHaze = (sphere, room = 0) => hazeBefore(sphere, room) > -Math.log(LOST);

/** The least of something that can be made out, squared: a little over a dot across, on a screen 1536 dots high. */
const SPECK = (0.6 / 768) ** 2;

/**
 * True if what lies in `sphere` is too small to be made out this far off: less than a speck, or a
 * little more than one where the haze has faded it, as a duck is most of the way across the valley.
 * Its size is in halves of the picture's height.
 */
export function tooSmall(sphere) {
  const { center, radius } = sphere;
  const { eye, lens } = haze;
  const size = (lens * radius) / Math.hypot(center.x - eye.x, center.y - eye.y, center.z - eye.z);
  return size * size * Math.exp(-hazeBefore(sphere)) < SPECK;
}

const wide = new THREE.Sphere();

/** Whether what lies in `sphere`, `distance` metres off, is in the view given by `frustum` or just outside its edge, and not lost in the haze. */
export function comingIntoView(frustum, sphere, distance) {
  wide.center.copy(sphere.center);
  wide.radius = sphere.radius + 20 + Math.max(0, distance) * 0.2;
  return frustum.intersectsSphere(wide) && !lostInHaze(sphere);
}

/** How far to the side of the picture something is taken to be about to come into it, and how far under the hills' edge, for every metre away. */
const TURNING = 0.2;
const CRESTING = 0.06;

/**
 * Whether one mesh, `sphere` about it (and its `top`, if that is known), is in the view given by `frustum`, or
 * will be if the camera goes `room` metres further, turns a little, or comes up over a rise: one bend in the
 * road or one crest brings a whole town into the picture between two frames.
 */
export function aboutToShow(frustum, sphere, room) {
  const { center, radius, top = center.y + radius } = sphere;
  const distance = Math.max(0, Math.hypot(center.x - haze.eye.x, center.z - haze.eye.z) - radius);
  wide.center.copy(center);
  wide.radius = radius + distance * TURNING;
  if (!frustum.intersectsSphere(wide) || lostInHaze(sphere, room) || tooSmall(sphere)) return false;
  return !lostBehindHills({ center, radius, top: top + distance * CRESTING });
}

const sphere = new THREE.Sphere();

/** Nearer than this, what the hills hide is still drawn: its shadow may fall into view. */
const SHADOWS = 150;

/** True if the hills hide all of what lies in `sphere` (see hills.js), and its shadow can't be seen either. */
function lostBehindHills({ center, radius, top = center.y + radius }) {
  if (Math.hypot(center.x - haze.eye.x, center.z - haze.eye.z) - radius < SHADOWS) return false;
  return behindHills(center.x - radius, center.z - radius, center.x + radius, center.z + radius, top);
}

/**
 * Adds to `found` the meshes in `group` that are lost in the haze or behind the hills, or too small to
 * be made out, as they stood when the last frame was drawn.
 */
export function findLostInHaze(group, found) {
  group.traverseVisible(object => {
    if (!object.isMesh || object.isInstancedMesh || !object.frustumCulled) return;
    if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
    sphere.copy(object.geometry.boundingSphere).applyMatrix4(object.matrixWorld);
    if (tooSmall(sphere) || lostInHaze(sphere) || lostBehindHills(sphere)) found.push(object);
  });
}

/** The meshes found lost in the haze or behind the hills when it was last worked out (see hideLostInHaze). */
const lost = [];

/**
 * Leaves out of the frame about to be drawn the meshes lost in the haze or behind the hills in those of `objects` that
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
