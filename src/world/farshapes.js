// From far off a thing is drawn as its far shape: a model's plain one, of a few hundred triangles, with the same
// outline and the same colours (see models/README.md). A thing drawn by itself changes over with a THREE.LOD (see
// landmarks/onemodel.js). This is for those that are part of the one mesh of the place they stand in: the far
// shapes lie at the end of that mesh's own shape, after everything else, and the near shapes of the same things at
// its start, thing by thing in the same order. Whatever is drawn is then one run of triangles: the near shapes
// of all the things but the first few, what lies between, and the far shapes of those first few. The mesh is
// still one draw call, and nothing is kept twice.
//
// How far off a far shape takes over follows from how far it is from the thing itself: the width of the widest
// place where one shows something the other lacks, or in another colour (see farOf in landmarks/homes.js). It
// takes over where that is too small in the picture to be made out, so nobody sees it happen: a far shape made
// with care from nearer, a rough one only from far away, a large thing from further off than a small one made
// as well, and all of them sooner through a wider lens. The things of a mesh are in the order of how close their
// far shapes' outlines are to theirs, and change over in that order: one whose far shape is rougher than its
// neighbour's waits for it no longer than it must, and the roughest holds up nobody.
//
// A shadow does not change when a far shape takes over, because what a thing casts with has nothing to do with
// what is on show. Into a shadow map whose dots are no finer than its far shape's outline is off, a thing casts
// with the far shape, near or far: the map could not show the difference (see castRun in casting.js). Into a
// finer map it casts with its near shape.
import * as THREE from 'three';
import { castRun } from './casting.js';

/**
 * A far shape takes over where the most it is apart from its thing is this share of the picture's height, or
 * less: two dots of a picture 1080 high, which is less than the eye catches and than `npm run popin` counts.
 * A share of the picture and not a number of its dots, so that a sharper screen changes nothing, nor a picture
 * drawn with fewer dots to spare the machine.
 *
 * It is not to be made larger for the triangles it would save. Drawn both ways from eight sides in clear air,
 * the roughest far shapes there were when this was set (a church, two huts) changed at two dots up to 12 of
 * the 20 dots that tool counts as a pop, and at three dots 22 to 33 of them. A far shape that takes over too
 * far off is to be made closer to its building: see "The far shape of a building" in models/README.md.
 */
const SHARE_APART = 2 / 1080;
/** And never nearer than this, in metres, however well it is made: what stands this close is looked at. */
export const FAR_LEAST = 45;
/** The share of the distance to either side of it in which the shape that is drawn stays: nothing flickers for a car stopped on the line. */
const STAYS = 0.04;

/** How tall the picture is for each metre it is away, through the usual lens: 50 degrees from top to bottom, as a number of the camera's. */
const USUAL = 1 / Math.tan(THREE.MathUtils.degToRad(25));
/** How many metres off a thing is for each metre it is apart from its far shape where that takes over, through a camera with the number `lens`. */
const reachOf = lens => lens / (2 * SHARE_APART);

/** How far off the far shape of a thing takes over that is `apart` metres from it, through the usual lens. */
export const farFrom = apart => Math.max(FAR_LEAST, apart * reachOf(USUAL));

const spot = new THREE.Vector3();
const eye = new THREE.Vector3();

/**
 * How many of `things` are drawn as their far shapes, counted from the first: as many as are far enough from the
 * `camera` for it one after another, where `reach` metres of distance make up for a metre apart, and `afar` of
 * them are drawn so now. Each is { x, y, z, apart } in the frame of `mesh`.
 */
export function howManyFar(things, mesh, camera, reach, afar) {
  eye.setFromMatrixPosition(camera.matrixWorld);
  for (let k = 0; k < things.length; k++) {
    const { x, y, z, apart } = things[k];
    const edge = k < afar ? 1 - STAYS : 1 + STAYS;
    if (spot.set(x, y, z).applyMatrix4(mesh.matrixWorld).distanceTo(eye) < Math.max(FAR_LEAST, apart * reach) * edge) {
      return k;
    }
  }
  return things.length;
}

/**
 * Whether a thing that stands by itself with its middle at `at` in the world, `apart` metres from its far shape, is
 * drawn as that through `camera`, where `afar` says whether it is so now.
 */
export function isFarOff(at, apart, camera, afar) {
  const lens = camera.isPerspectiveCamera ? camera.projectionMatrix.elements[5] : USUAL;
  const line = Math.max(FAR_LEAST, apart * reachOf(lens)) * (afar ? 1 - STAYS : 1 + STAYS);
  return eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(at) >= line;
}

/**
 * Has `mesh` drawn with the far shapes at the end of its shape for the things that are far off, and with their
 * near shapes for the rest (see PartsBuilder.addNearAndFar in build.js for how the shape is laid out). What it
 * casts its shadow with goes by the shadow map alone (see castRun in casting.js).
 */
export function drawnFarOff(mesh) {
  const { geometry } = mesh;
  const { near, far: things } = geometry.userData;
  // What is drawn with the first so many things far off: from which corner, and how many.
  const runs = [[0, near]];
  for (const thing of things) {
    const [start, count] = runs.at(-1);
    runs.push([start + thing.near, count - thing.near + thing.far]);
  }
  let afar = 0;
  const show = () => geometry.setDrawRange(...runs[afar]);
  mesh.onBeforeRender = (renderer, scene, camera) => {
    // The camera's own number, which has whatever it is zoomed by in it.
    const lens = camera.isPerspectiveCamera ? camera.projectionMatrix.elements[5] : USUAL;
    afar = howManyFar(things, mesh, camera, reachOf(lens), afar);
    show();
  };
  mesh.onBeforeShadow = (renderer, object, camera, light, drawn) => {
    // Where only some blocks of a big shape are drawn into the near map (see drawBlocks), those are of its near shapes.
    if (drawn === geometry) geometry.setDrawRange(...(geometry.groups.length ? [0, near] : castRun(geometry)));
  };
  mesh.onAfterShadow = (renderer, object, camera, light, drawn) => {
    if (drawn === geometry) show();
  };
  /** How many of its things were drawn as far shapes last, for the tests and the tools. */
  mesh.userData.drawnFar = () => afar;
  return mesh;
}
