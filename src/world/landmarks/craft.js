// How the big things of the harbour that are models made in Blender (see models/README.md) are drawn: the ships, the
// boats, the cranes and the lighthouse. Each is one mesh, and one more for its windows if it has any; and from far off
// its far shape in their place. What moves on one, and what lights up at night, is left for its own place to draw.
import * as THREE from 'three';
import { glassMaterial, satinMaterial } from '../../vehicles/modelled.js';
import { PartsBuilder } from '../build.js';

const isGlass = ({ name }) => /^(glass$|pane\.)/.test(name);
const isLight = ({ name }) => name.startsWith('glow');

/**
 * The model `found` as an object to put in a scene, its front towards -Z and its origin where the file has it. `paint`
 * gives a node's colour, or null for its own; `leave` says which are left out; `place` gives where one stands
 * if that is not where it does in the file; one that is not `glazed` has the few panes it has as part of its one mesh; and beyond `far` metres from the camera it is its far shape.
 * What lights up at night (`glow` and its like) is always left out: see `lightsOf`.
 */
export function drawCraft(
  found,
  { paint = () => null, leave = () => false, place = node => node.modelMatrix, glazed = true, far = 150 } = {},
) {
  const drawn = (nodes, material) => {
    const parts = new PartsBuilder();
    for (const node of nodes) if (!leave(node)) parts.add(node.geometry, paint(node), place(node));
    return parts.mesh({ material, castShadow: material === satinMaterial, receiveShadow: material === satinMaterial });
  };
  const near = drawn(
    found.parts.filter(node => !(glazed && isGlass(node)) && !isLight(node)),
    satinMaterial,
  );
  const glass = glazed ? found.parts.filter(isGlass) : [];
  if (glass.length) near.add(drawn(glass, glassMaterial));
  const simple = drawn(found.far, satinMaterial);
  simple.visible = false;
  return new THREE.LOD().addLevel(near, 0).addLevel(simple, far);
}

/** Adds what lights up at night of the model `found` to `lit`, the model standing where `object` does. */
export function lightsOf(found, object, lit, { leave = () => false, place = node => node.modelMatrix } = {}) {
  object.updateMatrix();
  for (const node of found.parts) {
    if (isLight(node) && !leave(node)) lit.add(node.geometry, null, object.matrix.clone().multiply(place(node)));
  }
}

/** Where the point called `name` of the model `found` is in the world, the model standing where `object` does. */
export function pointOf(found, object, name, mirrored = false) {
  object.updateMatrix();
  const at = found.node(name).modelPosition.clone();
  if (mirrored) at.x = -at.x;
  return at.applyMatrix4(object.matrix);
}
