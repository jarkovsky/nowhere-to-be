// Copies of the garage's vehicles, for the friends at the depot. Full copies drive like the
// player's car, with their lamps and trailers, and are borrowed from a small pool as they are
// needed. Merged copies, one mesh each, stand still in the bays and cost little.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { angleDelta, clamp, damp } from '../core/math.js';
import { madeInSlices } from '../core/slices.js';
import { turnWheel } from '../core/standing.js';
import { createSteering, steer } from '../core/steering.js';
import { chassisPose, layoutOf, settleWheels } from '../core/suspension.js';
import { createTrailerState, hangTrailer } from '../core/trailer.js';
import { letGoOfShades } from '../world/build.js';
import { drivingHeight } from '../world/terrain.js';
import { createCar } from './car.js';
import { FAR_GLASS, farPanes, glassMaterial } from './modelled.js';

const flat = () => 0;
const box = new THREE.Box3();
const part = new THREE.Box3();

/**
 * A copy of the player's car, without what would make it cost more than it needs to: its lamps
 * glow but cast no beam, and it stays clean, as the mud on the player's car is placed from where
 * the player's car is and would land in the wrong places on a copy.
 */
function createCopy() {
  const car = createCar({ mud: false, headlight: false });
  car.root.rotation.order = 'YXZ';
  return {
    car,
    vehicle: null,
    color: null,
    busy: false,
    wheelbase: 0,
    /** Where its trailer is; `ready` false puts it straight behind next time. */
    trailer: createTrailerState(),
    lean: { pitch: 0, roll: 0, speed: 0, heading: 0 },
    steering: createSteering(0),
    hitch: new THREE.Vector3(),
    point: new THREE.Vector3(),
  };
}

/**
 * Puts a copy at `at` ({ x, z, heading, speed }) on the ground under it, leaning into bends and
 * steering round them, its trailer following on. With `settle` each wheel finds the ground too,
 * which is only worth doing where it can be seen.
 */
export function poseCopy(copy, { x, z, heading, speed }, dt, settle) {
  const { car, lean } = copy;
  // Up on the top of the rock fin and the arch once it has driven onto it, like the car.
  copy.level = drivingHeight(x, z, copy.level ?? -Infinity);
  const surface = (px, pz) => drivingHeight(px, pz, copy.level);
  const ground = chassisPose(x, z, heading, surface, layoutOf(car.spec.wheels));
  car.root.position.set(x, ground.height, z);
  car.root.rotation.y = heading;
  car.root.rotation.x = dt ? damp(car.root.rotation.x, ground.pitch, 14, dt) : ground.pitch;
  car.root.rotation.z = dt ? damp(car.root.rotation.z, ground.roll, 14, dt) : ground.roll;
  if (dt > 0) {
    const accel = (speed - lean.speed) / dt;
    const yawRate = angleDelta(lean.heading, heading) / dt;
    lean.pitch = damp(lean.pitch, clamp(accel * 0.006, -0.05, 0.04), 6, dt);
    lean.roll = damp(lean.roll, clamp(-yawRate * speed * 0.0045, -0.06, 0.06), 6, dt);
  }
  lean.speed = speed;
  lean.heading = heading;
  car.body.rotation.set(lean.pitch, 0, lean.roll);
  // The front wheels turn as far as the bend needs.
  const angle = steer(copy.steering, heading, speed, dt);
  for (const wheel of car.wheels) {
    wheel.pivot.rotation.y = wheel.front ? angle : 0;
    turnWheel(wheel.spin, speed * dt, wheel.radius);
  }
  if (settle) settleWheels(car, surface);
  else car.root.updateMatrixWorld();
  if (car.trailer) hangTrailer(copy, heading, speed, surface);
}

export function createCopies(scene) {
  const pool = [];
  const sizes = new Map();
  const statues = new Map();

  function idle() {
    let copy = pool.find(c => !c.busy);
    if (!copy) pool.push((copy = createCopy()));
    return copy;
  }

  function dress(copy, vehicle, color) {
    if (copy.vehicle === vehicle && copy.color === color) return;
    // Whoever dresses one as a vehicle whose model may still be on its way does so with `ifHere` (see world/models.js).
    if (copy.car.customize(color, [], vehicle) === false)
      throw new Error(`No copy can be a ${vehicle} before its model is here`);
    copy.vehicle = vehicle;
    copy.color = color;
    const axles = copy.car.wheels.map(wheel => wheel.pivot.position.z);
    copy.wheelbase = Math.max(...axles) - Math.min(...axles);
    copy.steering = createSteering(copy.wheelbase);
    copy.trailer.ready = false;
  }

  /** Stands a copy still on flat ground at the origin, facing -Z, its wheels down and its trailer straight. */
  function standStill(copy) {
    const { car } = copy;
    car.root.position.set(0, -0.06, 0);
    car.root.rotation.set(0, 0, 0);
    car.body.rotation.set(0, 0, 0);
    for (const wheel of car.wheels) wheel.pivot.rotation.y = 0;
    settleWheels(car, flat);
    copy.trailer.ready = false;
    if (car.trailer) hangTrailer(copy, 0, 0, flat);
    car.root.updateMatrixWorld(true);
    car.towed.updateMatrixWorld(true);
  }

  /**
   * A vehicle as one merged geometry, standing as it parks, its origin under its middle; with `far`
   * its far shape, or null for a vehicle that has none. A model's windows are a geometry of their
   * own near to, as the sky shows in them, and part of the far shape in the colour they then have.
   */
  function statue(vehicle, color, far, copy = idle()) {
    dress(copy, vehicle, color);
    if (far && !copy.car.spec.far) return null;
    standStill(copy);
    copy.car.setFar(far);
    const pieces = [];
    const windows = [];
    const add = mesh => {
      // What only casts a shadow is no part of what is seen.
      if (!mesh.isMesh || !mesh.material.colorWrite) return;
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const name of Object.keys(geometry.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'color') geometry.deleteAttribute(name);
      }
      // Parts painted with a material's colour take it on as theirs, shaded by their own if they have one.
      const isGlass = mesh.material === glassMaterial;
      if (isGlass && far && copy.car.spec.farGlazed) return;
      if (isGlass && far) geometry.setAttribute('position', farPanes(geometry).attributes.position);
      const { r, g, b } = isGlass && far ? FAR_GLASS : mesh.material.color;
      if (!mesh.material.vertexColors || !geometry.attributes.color || (isGlass && far)) {
        const colors = new Float32Array(geometry.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      } else if (r !== 1 || g !== 1 || b !== 1) {
        const colors = geometry.attributes.color;
        for (let i = 0; i < colors.count; i++) {
          colors.setXYZ(i, colors.getX(i) * r, colors.getY(i) * g, colors.getZ(i) * b);
        }
      }
      (isGlass && !far ? windows : pieces).push(geometry.applyMatrix4(mesh.matrixWorld));
    };
    copy.car.root.traverseVisible(add);
    copy.car.towed.traverseVisible(add);
    copy.car.setFar(false);
    const geometry = mergeGeometries(pieces);
    geometry.computeBoundingSphere();
    // A model is lit by the normals it carries, and whatever draws it needs to know.
    geometry.userData = {
      smooth: Boolean(copy.car.spec.model),
      glass: windows.length ? mergeGeometries(windows) : null,
    };
    // It is only ever drawn as it is.
    letGoOfShades(new THREE.Mesh(geometry));
    return geometry;
  }

  const copies = {
    /**
     * How big a vehicle is: from its middle to its nose and to its tail (the trailer's), half
     * its width, its height and its wheelbase; whether it is a lorry (pulling a trailer) and
     * whether it is long, and the horn it has.
     */
    sizeOf(vehicle) {
      if (sizes.has(vehicle)) return sizes.get(vehicle);
      const copy = idle();
      dress(copy, vehicle, 'orange');
      standStill(copy);
      box.makeEmpty();
      const add = mesh => {
        // What only casts a shadow is no part of what is seen.
        if (!mesh.isMesh || !mesh.material.colorWrite) return;
        mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
        box.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
      };
      copy.car.root.traverseVisible(add);
      copy.car.towed.traverseVisible(add);
      const size = {
        front: -box.min.z,
        back: box.max.z,
        half: Math.min(1.3, Math.max(-box.min.x, box.max.x)),
        height: box.max.y,
        wheelbase: copy.wheelbase,
        lorry: Boolean(copy.car.trailer),
        long: box.max.z - box.min.z > 9,
        horn: copy.car.spec.voice?.horn ?? 'beep',
      };
      sizes.set(vehicle, size);
      return size;
    },

    /**
     * The vehicle as one merged geometry, standing as it parks, its origin under its middle. A
     * modelled vehicle's is `smooth` (in its `userData`), to be lit by its own normals, its
     * windows apart from it as `glass`, and with `far` it is the far shape of one, windows and
     * all, for when it is a long way off; any other has the one.
     */
    statueOf(vehicle, color, far = false) {
      const key = `${vehicle}|${color}`;
      if (!statues.has(key)) statues.set(key, [statue(vehicle, color, false), statue(vehicle, color, true)]);
      const [whole, distant] = statues.get(key);
      return far ? (distant ?? whole) : whole;
    },

    /**
     * Both of its shapes and its size, a slice at a time (see core/slices.js), for one that comes once the
     * game is under way: they are kept, and whoever asks for them after has them at once.
     */
    *statueSlices(vehicle, color) {
      const key = `${vehicle}|${color}`;
      if (!statues.has(key)) {
        // Nobody else is dressed in the copy it is made of meanwhile.
        const copy = idle();
        copy.busy = true;
        try {
          yield* madeInSlices(() => dress(copy, vehicle, color));
          yield 'statue';
          const near = statue(vehicle, color, false, copy);
          yield 'statue';
          statues.set(key, [near, statue(vehicle, color, true, copy)]);
        } finally {
          copy.busy = false;
        }
        yield 'statue';
      }
      return [copies.statueOf(vehicle, color), copies.sizeOf(vehicle)];
    },

    /** A full copy dressed as `vehicle`, in the scene, to drive. */
    borrow(vehicle, color, heading) {
      const copy = idle();
      copy.busy = true;
      dress(copy, vehicle, color);
      copy.trailer.ready = false;
      Object.assign(copy.lean, { pitch: 0, roll: 0, speed: 0, heading });
      Object.assign(copy.steering, { angle: 0, heading });
      scene.add(copy.car.root, copy.car.towed);
      return copy;
    },

    giveBack(copy) {
      scene.remove(copy.car.root, copy.car.towed);
      copy.busy = false;
    },

    /** Dresses a borrowed copy as another vehicle, or in another paint. */
    dress,
  };
  return copies;
}
