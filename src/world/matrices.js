// Works out where everything in the picture stands, once a frame, in place of the renderer, which
// would go through everything in the scene to do it, most of it out of the picture: the parts of
// cars waiting to come, of animals gone home, of fires that aren't burning. And of what is in the
// picture most hasn't moved since the last frame, nor has what it stands on.
import { Matrix4, Object3D } from 'three';

const plain = Object3D.prototype.updateMatrixWorld;
const placed = new Matrix4();

/** Works out `object`'s matrix from its position, turn and size. True if it is not what it was. */
function place(object) {
  placed.compose(object.position, object.quaternion, object.scale);
  const now = placed.elements;
  const then = object.matrix.elements;
  for (let i = 0; i < 15; i++) {
    if (now[i] === then[i]) continue;
    object.matrix.copy(placed);
    return true;
  }
  return false;
}

/**
 * Works out the matrices of `object` and of everything under it that is shown, as three.js would.
 * What is hidden is left alone until it is shown again; if what it hangs from has moved meanwhile,
 * `moved`, it is marked to be worked out then. Anything that works out its own matrices in a way of
 * its own, such as what is frozen in place (see freeze in build.js), is left to do so.
 */
export function updateShown(object, moved = false) {
  if (!object.visible) {
    if (moved) object.matrixWorldNeedsUpdate = true;
    return;
  }
  if (object.updateMatrixWorld !== plain) {
    object.updateMatrixWorld(moved);
    return;
  }
  const { parent } = object;
  if (object.matrixAutoUpdate && place(object)) moved = true;
  // Hung from something else since it was last worked out, it is worked out again though it hasn't moved,
  // and so it is when it hangs where it did before, but was taken off while that went somewhere else.
  const placings = parent?.placings ?? 0;
  if (object.matrixWorldNeedsUpdate || moved || object.hungFrom !== parent || object.hungAt !== placings) {
    if (parent) object.matrixWorld.multiplyMatrices(parent.matrixWorld, object.matrix);
    else object.matrixWorld.copy(object.matrix);
    object.matrixWorldNeedsUpdate = false;
    object.hungFrom = parent;
    object.hungAt = placings;
    object.placings = (object.placings ?? 0) + 1;
    moved = true;
  }
  const { children } = object;
  for (let i = 0; i < children.length; i++) updateShown(children[i], moved);
}
