// The look of a car broken down by the road: its bonnet raised on a hinge, a red warning
// triangle standing on the verge behind it, and the ring and bobbing arrow that mark the bay at a
// workshop while it is on the rope. What happens to it is worked out in core/tow.js.
import * as THREE from 'three';
import { PartsBuilder } from './build.js';

const PAINT = '#e9e2cf';
const RED = '#d6392c';
const ORANGE = '#ff9a1f';

/**
 * How high the bonnet's hinge is, how far from the car's middle and how far its front lies lower
 * (`tilt`, in radians) and how `wide` the bonnet is, for the saloon built in code; a model says where its own is (`bonnet`).
 * And how far the bonnet swings open, in radians.
 */
const HINGE = { y: 1.27, z: -0.9, tilt: 0, wide: 1.62 };
export const OPEN = 1.15;

/**
 * Gives a vehicle a bonnet that opens and shuts: a lid standing on a hinge at the back of its
 * bonnet, with the engine showing under it while it is open. `lid.rotation.x` is how far it is
 * open, and `engine` the block, shown only then.
 */
export function addBonnet(vehicle) {
  const lid = new THREE.Group();
  const hinge = vehicle.bonnet ?? HINGE;
  lid.position.set(0, hinge.y, hinge.z);
  lid.rotation.x = -hinge.tilt;
  const top = new PartsBuilder({ bevel: 0.03 });
  top.box(hinge.wide, 0.07, 1.05, PAINT, { y: 0.03, z: -0.55 });
  top.box(hinge.wide - 0.32, 0.02, 0.8, '#b8b3a2', { y: -0.01, z: -0.55 });
  lid.add(top.mesh());
  const block = new PartsBuilder({ bevel: 0.04 });
  block.box(1.1, 0.2, 0.7, '#3a3d3a', { y: 1.34, z: -1.35 });
  block.box(0.4, 0.26, 0.4, '#6b6f68', { x: 0.2, y: 1.38, z: -1.3 });
  const engine = block.mesh();
  engine.position.set(0, hinge.y - HINGE.y, hinge.z - HINGE.z);
  vehicle.root.add(lid, engine);
  vehicle.tilt = hinge.tilt;
  vehicle.lid = lid;
  vehicle.engine = engine;
  return vehicle;
}

/** Sets how open the bonnet is, 0 shut and 1 open. */
export function openBonnet(vehicle, amount) {
  vehicle.lid.rotation.x = OPEN * amount - vehicle.tilt;
  vehicle.engine.visible = amount > 0.35;
}

/** A red warning triangle on a little foot, standing square on to the road, a little under a metre tall. */
export function buildTriangle() {
  const parts = new PartsBuilder({ bevel: 0.015 });
  const corners = [
    { x: -0.42, y: 0.05, z: 0 },
    { x: 0.42, y: 0.05, z: 0 },
    { x: 0, y: 0.78, z: 0 },
  ];
  for (let k = 0; k < 3; k++) parts.beam(corners[k], corners[(k + 1) % 3], 0.1, RED, 0.05);
  parts.box(0.9, 0.04, 0.3, '#3a3d3a', { y: 0.02 });
  const mesh = parts.mesh();
  return mesh;
}

/** The ring on the ground at the bay and the arrow bobbing over it, drawn over the ground and the lawn. */
export function buildBayMarks(radius) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.55, radius, 56).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.75, depthWrite: false, fog: true }),
  );
  ring.renderOrder = 2;
  const arrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 1.5, 4).rotateX(Math.PI),
    new THREE.MeshLambertMaterial({ color: ORANGE, emissive: ORANGE, emissiveIntensity: 0.4 }),
  );
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 0.4), arrow.material);
  stem.position.y = 1.35;
  arrow.add(stem);
  arrow.rotation.y = Math.PI / 4;
  group.add(ring, arrow);
  return { group, ring, arrow };
}
