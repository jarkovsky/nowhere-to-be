// What stands in numbers along a street or about a place, each the same piece of a model made in Blender: lamps,
// benches, bins. The shape is kept once, however many there are, and drawn for all of them together; so is the far
// shape, which takes the place of those further off (see farshapes.js for from where). That costs two meshes at the
// most, and the near one is only drawn while the camera is close to one of them. Those that stand close together, or are
// few, can be one mesh, and change over all at once.
import * as THREE from 'three';
import { PartsBuilder, smoothColorMaterial } from '../build.js';
import { drawnFarOff, farFrom, isFarOff } from '../farshapes.js';
import { litPanesOf, windowGlow } from '../glow.js';
import { smoothWindowMaterial } from '../windowlight.js';
import { building } from './homes.js';

const UP = new THREE.Vector3(0, 1, 0);
const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);

/**
 * Copies of one shape, `near` and `far`, whose `middle` is where it is told from how far off it is, and whose two
 * shapes are `apart` metres apart at the most. It is a LOD that sees to them one by one.
 */
class Copies extends THREE.LOD {
  constructor(near, far, middle, apart, matrices) {
    super();
    this.apart = apart;
    this.spots = matrices.map(matrix => ({ matrix, at: middle.clone().applyMatrix4(matrix), afar: null }));
    near.computeBoundingSphere();
    const sphere = roundAll(near, matrices);
    const [whole, simple] = [near, far].map(geometry => {
      const mesh = new THREE.InstancedMesh(
        geometry,
        geometry.attributes.glow ? smoothWindowMaterial : smoothColorMaterial,
        matrices.length,
      );
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.boundingSphere = sphere;
      // The checks look at every one of them, not only the first few.
      mesh.userData.whole = true;
      return mesh;
    });
    this.addLevel(whole, 0);
    this.addLevel(simple, 0);
    Object.assign(this, { whole, simple });
    this.sort(() => true);
  }

  /** Puts each of them into the near mesh or the far one, as `isAfar(spot)` says. */
  sort(isAfar) {
    let changed = false;
    for (const spot of this.spots) {
      const afar = isAfar(spot);
      changed ||= spot.afar !== afar;
      spot.afar = afar;
    }
    if (!changed) return;
    for (const mesh of [this.whole, this.simple]) mesh.count = 0;
    for (const { matrix, afar } of this.spots) {
      const mesh = afar ? this.simple : this.whole;
      mesh.setMatrixAt(mesh.count++, matrix);
    }
    for (const mesh of [this.whole, this.simple]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Called as the scene is drawn (see THREE.LOD). What stands in a street is not moved, so they are where they say. */
  update(camera) {
    this.sort(({ at, afar }) => isFarOff(at, this.apart, camera, afar));
  }
}

/** Where each of `spots` ({ x, y, z, ry }) puts a shape. */
const placesOf = spots =>
  spots.map(({ x, y, z, ry = 0 }) => new THREE.Matrix4().makeRotationAxis(UP, ry).setPosition(x, y, z));

/** The sphere round all of `matrices` of what `geometry` shows. */
function roundAll({ boundingSphere: { center, radius } }, matrices) {
  const middles = matrices.map(matrix => center.clone().applyMatrix4(matrix));
  const sphere = new THREE.Box3().setFromPoints(middles).getBoundingSphere(new THREE.Sphere());
  sphere.radius += radius;
  return sphere;
}

/** `geometry` at each of `matrices`, as one mesh. */
export function standingAt(geometry, material, matrices) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.castShadow = mesh.receiveShadow = true;
  geometry.boundingSphere ?? geometry.computeBoundingSphere();
  mesh.boundingSphere = roundAll(geometry, matrices);
  // The checks look at every one of them, not only the first few.
  mesh.userData.whole = true;
  return mesh;
}

/**
 * The same as `copiesOf` in one mesh, for what stands close together or costs little: the far shape takes over
 * once the nearest of them is as far off as it must be, for all of them at once.
 */
export function rowOf(name, piece, spots) {
  const one = new PartsBuilder();
  building(name).add(one, {}, [piece]);
  const { geometry, material } = one.mesh();
  const matrices = placesOf(spots);
  const mesh = standingAt(geometry, material, matrices);
  mesh.name = `${name} ${piece}`;
  // They are told as one thing in the middle of them all, which is that much further off than the nearest.
  const { center, radius } = mesh.boundingSphere;
  const [thing] = geometry.userData.far;
  Object.assign(thing, { x: center.x, y: center.y, z: center.z, apart: thing.apart + radius / farFrom(1) });
  return drawnFarOff(mesh);
}

/**
 * The piece called `piece` of the kit `name` at each of `spots` ({ x, y, z, ry }, its front facing `ry`), to add to
 * the scene. What is lit of it at night has its glow, and throws its light round it.
 */
export function copiesOf(name, piece, spots) {
  const one = new PartsBuilder();
  building(name).add(one, {}, [piece]);
  const matrices = placesOf(spots);
  const near = one.geometry();
  const { x, y, z, apart } = one.things[0];
  const copies = new Copies(near, one.afar.geometry(), new THREE.Vector3(x, y, z), apart, matrices);
  copies.name = `${name} ${piece}`;
  if (near.attributes.glow) copies.add(windowGlow(litPanesOf(near, matrices)));
  return copies;
}

/**
 * The same for what stands in any way at all, on a slope or on its side: at each of `places`, Matrix4s that take the
 * piece's own frame, its front along +Z, to the world. Made a slice at a time (see core/slices.js).
 */
export function* copiesSlices(name, piece, places) {
  const model = building(name);
  const afar = model.fromAfar({}, [piece]);
  const home = HALF_TURN.clone().multiply(model.file.node(piece).modelMatrix.clone().invert());
  const near = new PartsBuilder().add(model.shape(piece), null, HALF_TURN).geometry();
  yield 'copies';
  const far = new PartsBuilder();
  for (const [shape, colour, node] of afar.shapes) far.add(shape, colour, home.clone().multiply(node));
  const copies = new Copies(near, far.geometry(), afar.middle.clone().applyMatrix4(home), afar.apart, places);
  copies.name = `${name} ${piece}`;
  return copies;
}
