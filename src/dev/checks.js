// The geometry checks run over everything: every landmark built where it stands in the world,
// and every model on its own. Used by the tests (against a recorded baseline), by
// `npm run geometry` to record a new one and by `npm run check` to look at a few things.
import * as THREE from 'three';
import { createObstacleIndex } from '../core/collision.js';
import { inSlices } from '../core/slices.js';
import { inspect } from './inspect.js';
import { LANDMARKS, reachable, standing } from './landmarks.js';
import { MODELS } from './models.js';

export { findingKey } from './inspect.js';

/**
 * The faults in a landmark, built where it stands in the world. A builder that puts nothing up is a fault of
 * the list in landmarks.js, and is not passed over as a landmark with no faults: one that hands back the slices
 * the game builds it in, which nobody here runs, is the usual cause.
 */
export function checkLandmark(name) {
  const group = new THREE.Group();
  const obstacles = [];
  const made = LANDMARKS[name](group, obstacles);
  const how = 'src/dev/landmarks.js is to build it at once';
  if (inSlices(made)) throw new Error(`${name}: its builder hands back slices that are never run: ${how}`);
  let meshes = 0;
  group.traverse(object => (meshes += object.isMesh ? 1 : 0));
  if (!meshes) throw new Error(`${name}: its builder puts nothing up: ${how}`);
  return inspect(group, {
    ground: standing,
    // The highest the car can be driving there, up on the rock fin too.
    drivable: reachable,
    obstacles: createObstacleIndex(obstacles),
  });
}

/** The faults in a model, standing on its own. */
export const checkModel = model => inspect(model.create());

/** The faults found in each landmark and model, by id: { id: [issue, ...] }. */
export function checkEverything() {
  const results = {};
  for (const name of Object.keys(LANDMARKS)) results[`landmark.${name}`] = checkLandmark(name);
  for (const model of MODELS) results[`model.${model.id}`] = checkModel(model);
  return results;
}
