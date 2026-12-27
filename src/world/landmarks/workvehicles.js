// How a lorry or a machine that is a model made in Blender (see models/README.md) is made ready for
// its work: its wheels as axles that turn, and what is hung on it or stood on its bed drawn as one
// with it, so that the whole of it takes no more meshes than it did built of boxes.
import * as THREE from 'three';
import { satinMaterial, wheelNodesOf } from '../../vehicles/modelled.js';
import { PartsBuilder } from '../build.js';

/**
 * The wheels of the model `found` as axles, front to back: each a `pivot` to put in the machine,
 * and in it the `mesh` of the wheels at its two ends, which rolls. With `steers` the front axle is
 * two of them, one for each wheel, as those steer about their own middles. `lift` is how far above
 * its own ground the model stands, and `material` what they are drawn with.
 */
export function axlesOf(found, { lift = 0, steers = false, material = satinMaterial } = {}) {
  const wheels = wheelNodesOf(found);
  const [front, ...others] = [...new Set(wheels.map(wheel => wheel.modelPosition.z))]
    .sort((a, b) => a - b)
    .map(z => wheels.filter(wheel => wheel.modelPosition.z === z));
  const axle = (pair, turns) => {
    const { y: radius, z } = pair[0].modelPosition;
    const x = pair.length === 1 ? pair[0].modelPosition.x : 0;
    const parts = new PartsBuilder();
    for (const wheel of pair) parts.add(wheel.geometry, null, { x: wheel.modelPosition.x - x });
    const mesh = parts.mesh({ material });
    const pivot = new THREE.Group();
    pivot.position.set(x, radius + lift, z);
    pivot.add(mesh);
    return { pivot, mesh, radius, steers: turns };
  };
  return [
    ...(steers ? front.map(wheel => axle([wheel], true)) : [axle(front, false)]),
    ...others.map(pair => axle(pair, false)),
  ];
}

/**
 * Several models as one, for drawModel (see onemodel.js): the first with the others where their own
 * files have them, which is in the first one's frame. `without` says which nodes are left out, by name.
 */
export function together(models, without = () => false) {
  const all = nodes => nodes.filter(node => !without(node.name));
  return { parts: all(models.flatMap(found => found.parts)), far: all(models.flatMap(found => found.far)) };
}
