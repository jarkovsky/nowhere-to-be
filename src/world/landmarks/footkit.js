// What the foothills' village, its garage and its chateau are all built from: plastered walls under
// half-hipped roofs of red tile, leafy trees, sets of windows that light up at night, and one
// smoke for several chimneys.
import * as THREE from 'three';
import { PartsBuilder } from '../build.js';
import { foliageMaterial } from '../detail.js';
import { THICK, layPuff, puffGeometry, smokeMaterial } from '../flames.js';
import { broadleafGeometry } from '../trees.js';

export const TRIM = '#f3eee0';
export const STONE = '#a29e92';
export const WOOD = '#8a6540';
export const DARK_WOOD = '#5b4030';
export const GLASS = '#46595d';
/** The colours the houses are plastered in. */
export const PLASTER = ['#e6cf8f', '#c9d6a8', '#e8bfa4', '#adc8d2', '#eee3c6'];

/**
 * Broadleaved trees that stand by themselves in a place rather than in a wood, each { x, y, z } with
 * its `height` to the top of the crown and the colour of its `leaves`, added to `group` as one mesh.
 */
export function* plantTrees(group, trees) {
  const geometry = broadleafGeometry();
  geometry.computeBoundingBox();
  const mesh = new THREE.InstancedMesh(geometry, foliageMaterial('boughs'), trees.length);
  const matrix = new THREE.Matrix4();
  trees.forEach(({ x, y, z, height, leaves }, i) => {
    matrix.makeRotationY(i * 2.4 + x);
    matrix.scale(new THREE.Vector3().setScalar(height / geometry.boundingBox.max.y));
    mesh.setMatrixAt(i, matrix.setPosition(x, y - 0.1, z));
    mesh.setColorAt(i, new THREE.Color(leaves));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

/**
 * Smoke from several chimneys in one instanced mesh: each rises from its own origin ({ x, y, z })
 * with `puffs` puffs, and drifts with the wind.
 */
export function createSmokes(group, origins, { puffs = 5, rate = 0.1, rise = 8, size = 0.5 } = {}) {
  const each = puffs * THICK;
  const mesh = new THREE.InstancedMesh(puffGeometry(size), smokeMaterial(), origins.length * each);
  const box = new THREE.Box3();
  for (const o of origins) box.expandByPoint(new THREE.Vector3(o.x, o.y, o.z));
  box.expandByVector(new THREE.Vector3(8, rise, 8));
  mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  group.add(mesh);
  const dummy = new THREE.Object3D();
  const set = time => {
    origins.forEach((origin, n) => {
      for (let i = 0; i < each; i++) {
        layPuff(dummy, origin, (time * rate + i / each + n * 0.37) % 1, rise, i);
        mesh.setMatrixAt(n * each + i, dummy.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  set(0);
  return { mesh, update: set };
}

/** The material the windows and lamps are drawn with: dark glass by day, warm light at night. */
export function createGlowMaterial() {
  return new THREE.MeshLambertMaterial({ color: GLASS, emissive: '#ffcf7a', emissiveIntensity: 0 });
}

/** A parts builder for what glows. */
export const glowParts = () => new PartsBuilder();
