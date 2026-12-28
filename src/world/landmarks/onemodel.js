// How a model made in Blender (see models/README.md) is drawn where it stands or is carried in one
// piece: all of it in a single mesh and its glass in another, and further off its far shape in
// their place. What turns on it is left out, for whoever turns it to draw.
import * as THREE from 'three';
import { glassMaterial, satinMaterial } from '../../vehicles/modelled.js';
import { PartsBuilder } from '../build.js';

/** Further from the camera than this, in metres, the far shape is drawn. */
const FAR = 110;

/** A model faces -Z. This turns it to face the +Z of a frame it is put in (see framer). */
export const ABOUT = new THREE.Matrix4().makeRotationY(Math.PI);

/** Whether a node is one of those called `name`, as 'glass' and 'glass.left' are. */
const isOne = (node, name) => node.name === name || node.name.startsWith(`${name}.`);

/**
 * The model `found` as an object to put in a scene, or in a machine's group. `at` is where it goes,
 * `without` names what is left out of it near to, `skip` says which nodes are left out near and far,
 * and `paint` gives a node's colour, or null for its own. `also` is drawn with it near to: the parts
 * that turn. Several of the same model go in together, one for each of `each`, as { at, skip, paint }.
 */
export function drawModel(
  found,
  { at, without = [], skip, paint, also = [], each = [{ at, skip, paint }], material = satinMaterial, far = FAR } = {},
) {
  const merged = nodes => {
    const parts = new PartsBuilder();
    for (const one of each) {
      for (const node of nodes) {
        if (one.skip?.(node)) continue;
        const place = one.at ? one.at.clone().multiply(node.modelMatrix) : node.modelMatrix;
        parts.add(node.geometry, one.paint?.(node) ?? null, place);
      }
    }
    return parts;
  };
  const near = new THREE.Group();
  const glass = found.parts.filter(node => isOne(node, 'glass'));
  const solid = found.parts.filter(node => !glass.includes(node) && !without.some(name => isOne(node, name)));
  near.add(merged(solid).mesh({ material }));
  if (glass.length) near.add(merged(glass).mesh({ material: glassMaterial, castShadow: false }));
  for (const part of also) near.add(part);
  const simple = merged(found.far).mesh({ material });
  simple.visible = false;
  return new THREE.LOD().addLevel(near, 0).addLevel(simple, far);
}

/**
 * Every mesh drawn near to under `root`, but for those under the nodes in `leave`: what the check that
 * machines move as they do takes for the parts of one (see dev/motion.js).
 */
export function meshesOf(root, leave = []) {
  const parts = [];
  const visit = node => {
    if (leave.includes(node)) return;
    const name = node.name || (node.parent === root ? 'body' : node.parent?.name) || 'part';
    if (node.isMesh) parts.push({ name, node, geometry: node.geometry });
    for (const child of node.isLOD ? [node.levels[0].object] : node.children) visit(child);
  };
  visit(root);
  return parts;
}
