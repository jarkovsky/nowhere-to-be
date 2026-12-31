// The traffic's vehicles that are models made in Blender (see modelled.js for the garage's): what
// createVehicle in traffic.js builds each of them from, read out of its file. Each function that
// builds a traveller in code asks here first, and builds it where there is no model of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { whole } from '../core/slices.js';
import { PartsBuilder } from '../world/build.js';
import { BEVEL, plate } from './car.js';
import { planOf } from './plan.js';
import { FAR_GLASS, FLASHERS, farPanes, fileOf, hasFarPanes, wheelNodesOf } from './modelled.js';

/** What of a file is part of a traveller's body, if it has it. Its luggage and its people go with it. */
const BODY = [
  'trim',
  'wheel.spare',
  'lamp.tail',
  'lamp.reverse',
  'lamp.amber',
  'cargo',
  'people',
  'rider',
  'passenger',
];

/** Only the positions of a shape, its own colours left off, to be painted all one. */
const bare = shape => new THREE.BufferGeometry().setAttribute('position', shape.attributes.position);

/** The two halves of a shape, left and right of the middle. */
function halves(shape) {
  const at = shape.attributes.position;
  return [-1, 1].map(side => {
    const corners = [];
    for (let i = 0; i < at.count; i += 3) {
      const middle = at.getX(i) + at.getX(i + 1) + at.getX(i + 2);
      if (Math.sign(middle) === side)
        for (let k = 0; k < 3; k++) corners.push(at.getX(i + k), at.getY(i + k), at.getZ(i + k));
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  });
}

/** What of a file is drawn of a vehicle that is carried on another, beside its panels, its wheels and its glass. */
const CARRIED = ['trim', 'cargo', 'lamp.head', 'lamp.tail', 'lamp.reverse'];

/** Adds the vehicle in the file `found`, standing at `load` in `paint`, to `parts` and to the far shape `far`; returns its glass. */
function carry(found, load, paint, parts, far) {
  const place = node => load.clone().multiply(node.modelMatrix);
  const painted = found.node('painted');
  parts.add(painted.geometry, paint, place(painted));
  for (const node of [...CARRIED.map(name => found.node(name)), ...wheelNodesOf(found)].filter(Boolean))
    parts.add(node.geometry, null, place(node));
  for (const node of found.far) far.add(node.geometry, node.name === 'far.painted' ? paint : null, place(node));
  const pane = found.node('glass');
  const glass = new PartsBuilder().add(pane.geometry, null, place(pane)).geometry();
  if (!hasFarPanes(found)) far.add(farPanes(glass), FAR_GLASS);
  return glass;
}

/**
 * The model in the file called `file` as a traveller, standing on the ground with its middle over
 * the origin, or null if there is no such model. Its panels left white take `paint`. `without`
 * lists what of it is left off, `amber` has its amber lamps turn slowly instead of staying dark,
 * and `trailer` is what it pulls, as trailerModel gives it. `bonnet` says where one that breaks
 * down opens its bonnet (see world/breakdown.js), from its middle. `carrying` is another file's
 * vehicle on its bed, { file, paint }: it stands at the point called load, and is drawn as part of it.
 */
export const traveller = (file, look) => whole(travellerSlices(file, look), file);

/** The same, a slice at a time (see core/slices.js). */
export function* travellerSlices(
  file,
  { paint = null, without = [], amber = false, trailer = null, bonnet = null, carrying = null } = {},
) {
  const found = fileOf(file);
  if (!found) return null;
  const nodes = BODY.filter(name => !without.includes(name) && !(amber && name === 'lamp.amber'))
    .map(name => found.node(name))
    .filter(Boolean);
  const painted = found.node('painted');
  // Its middle is halfway along its body, whatever the file has it stand on.
  const reach = new THREE.Box3();
  for (const node of [...nodes, painted].filter(Boolean)) {
    node.geometry.boundingBox ?? node.geometry.computeBoundingBox();
    reach.union(node.geometry.boundingBox.clone().applyMatrix4(node.modelMatrix));
  }
  yield 'traveller';
  const middle = (reach.min.z + reach.max.z) / 2;
  const place = node => new THREE.Matrix4().makeTranslation(0, 0, -middle).multiply(node.modelMatrix);
  const shape = node => node && new PartsBuilder().add(node.geometry, null, place(node)).geometry();

  const parts = new PartsBuilder({ bevel: BEVEL });
  if (painted) parts.add(painted.geometry, paint, place(painted));
  for (const node of nodes) parts.add(node.geometry, null, place(node));
  for (const [name, out] of [
    ['plate.front', -1],
    ['plate.rear', 1],
  ]) {
    const at = found.node(name)?.modelPosition;
    if (at) plate(parts, at.y, at.z - middle, out, at.x);
  }
  yield 'traveller';
  let glass = shape(found.node('glass')) ?? null;
  const length = reach.max.z - reach.min.z;
  // Its far shape, with its windows in the one colour they have from there.
  const far = new PartsBuilder({ bevel: BEVEL });
  for (const node of found.far) far.add(node.geometry, node.name === 'far.painted' ? paint : null, place(node));
  if (glass && !hasFarPanes(found)) far.add(farPanes(glass), FAR_GLASS);
  const carried = carrying && fileOf(carrying.file);
  if (carried) glass = mergeGeometries([glass, carry(carried, place(found.node('load')), carrying.paint, parts, far)]);

  yield 'traveller';
  const wheels = wheelNodesOf(found);
  const wheelsAt = wheels.map(node => {
    const { min, max } = node.geometry.boundingBox;
    const { x, y, z } = node.modelPosition;
    return { x, z: z - middle, radius: y, width: max.x - min.x };
  });
  const lamps = shape(found.node('lamp.head'));
  lamps.computeBoundingBox();
  const { min, max } = lamps.boundingBox;
  const lights = amber ? halves(shape(found.node('lamp.amber'))) : null;
  yield 'traveller';
  const whole = new THREE.Mesh(yield* parts.geometrySlices());
  yield 'traveller';
  // As wide as its body and its wheels are, whatever its mirrors reach to.
  const { half } = planOf(whole, wheelsAt, { front: length / 2, back: length / 2 });
  yield 'traveller';
  return {
    parts,
    plated: true,
    glass,
    far: far.geometry(),
    wheelsAt,
    wheelShapes: wheels.map(node => node.geometry),
    wheelX: Math.max(...wheelsAt.map(({ x }) => Math.abs(x))),
    wheelZ: [...new Set(wheelsAt.map(({ z }) => z))].sort((a, b) => a - b),
    wheelRadius: wheelsAt[0].radius,
    half,
    length,
    // Their middle, for the glow round them.
    lampX: Math.max(0, max.x - (max.y - min.y) / 2),
    lampY: (min.y + max.y) / 2,
    lampZ: min.z,
    lampShape: lamps,
    ...(amber && { amber: lights.map(centreOf), beaconShapes: lights }),
    ...(trailer && { trailer, hitch: found.node('hitch').modelPosition.z - middle }),
    ...(bonnet && { bonnet }),
  };
}

/** The middle of a shape, as [x, y, z]. */
function centreOf(shape) {
  shape.computeBoundingBox();
  return shape.boundingBox.getCenter(new THREE.Vector3()).toArray();
}

/** The one-axled trailer in the file called `file`, its axle over the origin, or null if there is no such model. */
export function trailerModel(file) {
  const found = fileOf(file);
  if (!found) return null;
  const parts = new PartsBuilder({ bevel: BEVEL });
  for (const name of BODY) {
    const node = found.node(name);
    if (node) parts.add(node.geometry, null, node.modelMatrix);
  }
  const at = found.node('plate.rear')?.modelPosition;
  if (at) plate(parts, at.y, at.z, 1, at.x);
  const wheels = wheelNodesOf(found);
  const [{ modelPosition: hub }] = wheels;
  const far = new PartsBuilder();
  for (const node of found.far) far.add(node.geometry, null, node.modelMatrix);
  const box = new THREE.Box3();
  for (const part of parts.parts) {
    part.computeBoundingBox();
    box.union(part.boundingBox);
  }
  return {
    parts,
    plated: true,
    far: far.geometry(),
    wheelShapes: wheels.map(node => node.geometry),
    wheelX: Math.abs(hub.x),
    wheelZ: [hub.z],
    wheelRadius: hub.y,
    tongue: -found.node('kingpin').modelPosition.z,
    tail: box.max.z,
    half: Math.max(-box.min.x, box.max.x),
  };
}

/**
 * Bakes a traveller standing for good into `parts`, moved there by `matrix`, with its windows,
 * its lamps, unlit, and its wheels: what a place builds it into draws it as one with the rest.
 */
export function bakeModel(parts, model, matrix) {
  for (const part of model.parts.parts) {
    // A number plate has colours and no shade: it goes in as it is.
    if (part.userData.shade) parts.add(part, null, matrix);
    else parts.parts.push(part.clone().applyMatrix4(matrix));
  }
  if (model.glass) parts.add(bare(model.glass), FAR_GLASS, matrix);
  if (model.lampShape) parts.add(bare(model.lampShape), '#e8e2cc', matrix);
  model.beaconShapes?.forEach((shape, bank) =>
    parts.add(bare(shape), model.amber ? '#c98a2a' : FLASHERS[model.flashers?.[bank] ?? 'blue'].lens, matrix),
  );
  model.wheelShapes.forEach((shape, i) => {
    const { x, z, radius } = model.wheelsAt[i];
    parts.add(shape, null, matrix.clone().multiply(new THREE.Matrix4().makeTranslation(x, radius, z)));
  });
}
