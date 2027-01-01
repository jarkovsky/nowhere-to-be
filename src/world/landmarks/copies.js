// Pieces of a kit that stand in numbers in one place, all alike: the bays of a staging, blocks under a ship, hatches, bollards.
// Each is a place in an instanced mesh, one for the piece as it is and one for its far shape, and none is a copy of it.
import * as THREE from 'three';
import { PartsBuilder } from '../build.js';
import { isFarOff } from '../farshapes.js';
import { building } from './homes.js';

const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);

/** A LOD that sees to its copies one by one: those near the camera are drawn whole, the others in their far shape. */
class Copies extends THREE.LOD {
  constructor(near, far, middle, apart, places) {
    super();
    this.apart = apart;
    this.copies = places.map(matrix => ({ matrix, at: middle.clone().applyMatrix4(matrix), far: null }));
    const all = new THREE.Group();
    const sphere = new THREE.Box3()
      .setFromPoints(this.copies.map(({ at }) => at))
      .getBoundingSphere(new THREE.Sphere());
    sphere.radius += near.geometry.boundingSphere.radius * 2;
    [this.near, this.far] = [near, far].map(({ geometry, material }) => {
      const mesh = new THREE.InstancedMesh(geometry, material, places.length);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.boundingSphere = sphere;
      all.add(mesh);
      return mesh;
    });
    this.addLevel(all, 0);
    this.sort(() => false);
  }

  /** Puts each into the mesh of the piece or of its far shape, as `isFar(copy)` says. */
  sort(isFar) {
    let changed = false;
    for (const copy of this.copies) {
      const far = isFar(copy);
      changed ||= copy.far !== far;
      copy.far = far;
    }
    if (!changed) return;
    for (const mesh of [this.near, this.far]) mesh.count = 0;
    for (const { matrix, far } of this.copies) {
      const mesh = far ? this.far : this.near;
      mesh.setMatrixAt(mesh.count++, matrix);
    }
    for (const mesh of [this.near, this.far]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Called as the scene is drawn (see THREE.LOD). What stands in a place is not moved, so they are where they say. */
  update(camera) {
    this.sort(({ at, far }) => isFarOff(at, this.apart, camera, far));
  }
}

/**
 * The piece called `name` of the model `kit` at each of `places`, Matrix4s that take its own frame, its front along +Z, to the
 * world: an object to add to the scene, made a slice at a time (see core/slices.js).
 */
export function* copiesSlices(kit, name, places) {
  const model = building(kit);
  const afar = model.fromAfar({}, [name]);
  const home = model.file.node(name).modelMatrix.clone().invert();
  const near = new PartsBuilder().add(model.shape(name), null, HALF_TURN).mesh();
  yield 'copies';
  const far = new PartsBuilder();
  for (const [shape, colour, node] of afar.shapes)
    far.add(shape, colour, HALF_TURN.clone().multiply(home).multiply(node));
  const plain = far.mesh();
  yield 'copies';
  const middle = afar.middle.clone().applyMatrix4(HALF_TURN.clone().multiply(home));
  return new Copies(near, plain, middle, afar.apart, places);
}
