// A small proving ground for the driving: a car from the garage, drawn and sprung as the game
// draws and springs it, driven by script over made-up ground and into made-up obstacles, with the
// chase camera behind it, and everything that could look wrong measured at every step. The tests
// (contact.test.js) drive its cases and hold the measures to their limits.
import * as THREE from 'three';
import { createChaseCamera } from '../src/core/camera.js';
import { carriedHeight } from '../src/core/chassis.js';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { rearSteerAngle, steerAngle } from '../src/core/driving.js';
import { angleDelta, clamp } from '../src/core/math.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { settleWheels } from '../src/core/suspension.js';
import { createTrailerState, hangTrailer, holdsBack } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';

export const STEP = 1 / 60;

/** How far from an obstacle a point is measured out to, in metres. */
const FAR = 6;

const point = new THREE.Vector3();
let model = null;

/**
 * The outline of a vehicle as it is drawn, seen from above, in its own frame (`a` metres ahead of
 * its middle, `s` to its right): points every few centimetres round its body between the sills and
 * the window line, where a wall, a post or another car meets it, and round its tyres. What sticks
 * out for a hand's breadth along it, as a door mirror does, is left off.
 */
function outlineOf(car) {
  const SLICE = 0.1;
  const slices = new Map();
  const widen = (z, x) => {
    const key = Math.round(z / SLICE);
    slices.set(key, Math.max(slices.get(key) ?? 0, Math.abs(x)));
  };
  car.root.position.set(0, 0, 0);
  car.root.rotation.set(0, 0, 0);
  car.root.updateMatrixWorld(true);
  car.body.traverseVisible(mesh => {
    // The glow round its lamps is only light.
    if (!mesh.isMesh || mesh.material.isMeshBasicMaterial) return;
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      if (point.y > 0.25 && point.y < 1.5) widen(point.z, point.x);
    }
  });
  const keys = [...slices.keys()].sort((p, q) => p - q);
  // A slice much wider than those two either side of it is something small sticking out.
  const widths = keys.map((key, i) => {
    const near = [-3, -2, 2, 3].map(d => slices.get(keys[i] + d) ?? 0);
    return Math.min(slices.get(key), Math.max(...near) + 0.04);
  });
  for (const { x, z, radius, width = 0.4 } of car.spec.wheels) {
    for (let at = z - radius * 0.8; at <= z + radius * 0.8; at += SLICE) {
      const i = keys.indexOf(Math.round(at / SLICE));
      if (i >= 0) widths[i] = Math.max(widths[i], Math.abs(x) + width / 2);
    }
  }
  const points = [];
  keys.forEach((key, i) => {
    for (const side of [-1, 1]) points.push({ a: -key * SLICE, s: side * widths[i] });
  });
  // Across its nose and its tail.
  for (const i of [0, keys.length - 1]) {
    for (let s = -widths[i]; s <= widths[i]; s += 0.05) points.push({ a: -keys[i] * SLICE, s });
  }
  // The slices are a tenth of a metre long: no point of them lies past the car's own nose or tail.
  for (const p of points) p.a = clamp(p.a, -car.size.back, car.size.front);
  return { points, half: Math.max(...widths), front: car.size.front, back: car.size.back };
}

/** The lowest point of each tyre over the ground `sample`, in metres: above it positive, sunk into it negative. */
function tyreGaps(car, sample) {
  return car.wheels.map(wheel => {
    const position = wheel.tire.geometry.attributes.position;
    let lowest = Infinity;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(wheel.tire.matrixWorld);
      lowest = Math.min(lowest, point.y - sample(point.x, point.z));
    }
    return lowest;
  });
}

/** Ground as high as `height(x, z)` says with `obstacles` standing on it, as the driving sees a world. */
export function labWorld({
  height = () => 0,
  obstacles = [],
  dynamic = [],
  surface = 'road',
  lift = null,
  water = null,
}) {
  return {
    list: obstacles,
    obstacles: createObstacleIndex(obstacles),
    dynamic,
    surface: typeof surface === 'function' ? surface : () => surface,
    slope: (x, z, heading) => {
      const dx = -Math.sin(heading) * 1.5;
      const dz = -Math.cos(heading) * 1.5;
      return (height(x + dx, z + dz) - height(x - dx, z - dz)) / 3;
    },
    height,
    isDriveable: () => true,
    ...(lift && { boulderLift: lift }),
    ...(water && { waterDepth: water }),
  };
}

/**
 * Stands the vehicle `name` at `spawn` ({ x, z, heading }, and `speed` to start at, and `compact`
 * for the camera of a small screen, further back and higher) in `world` and returns what drives
 * it: `step(input)` moves it on one step and returns the measures of that step, `run(seconds,
 * input, watch)` many of them (`input` may be a function of the time and the drive), and `worst`
 * gathers the worst of each measure over all the steps so far.
 */
export function drive(name, world, spawn) {
  model ??= createCar({ mud: false, headlight: false });
  const car = model;
  car.customize('orange', [], name);
  const outline = outlineOf(car);
  const wheels = car.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(spawn), name, wheels, { ...car.size }, car.plan);
  const { state, chassis } = ride;
  // A world that reads the car's own level, as the game's does, is made once there is a car.
  if (typeof world === 'function') world = world(state);
  state.y = world.height(spawn.x, spawn.z);
  stepRide(ride, {}, STEP, world, { held: true });
  if (spawn.speed) {
    state.vx = -Math.sin(spawn.heading) * spawn.speed;
    state.vz = -Math.cos(spawn.heading) * spawn.speed;
    state.speed = spawn.speed;
    state.pace = 0;
  }
  // The lorry's own trailer follows it as it does in the game.
  const trailer = car.trailer ? createTrailerState() : null;
  const hitch = new THREE.Vector3();
  const scratch = new THREE.Vector3();
  const holds = (from, to) =>
    Boolean(trailer) &&
    holdsBack(trailer, from, to, {
      back: car.trailer.spec.hitch[2],
      length: car.trailer.spec.axle,
      obstacles: world.obstacles,
      level: state.y,
      climb: state.handling.climb,
      sides: car.trailer.spec.sides,
      sample: world.height,
    });

  const camera = new THREE.PerspectiveCamera(55, 16 / 10, 0.5, 3000);
  const ground = world.ground ?? world.height;
  const chase = createChaseCamera(camera, {
    occluders: world.occluders ?? [],
    groundHeight: ground,
    obstacles: world.list,
  });
  chase.setMode('chase');
  const scale = car.spec.camera ?? 1;
  const view = () => {
    const reach = 12 * scale;
    const ahead = world.height(state.x - Math.sin(state.heading) * reach, state.z - Math.cos(state.heading) * reach);
    return {
      x: state.x,
      y: carriedHeight(chassis, state.handling),
      z: state.z,
      heading: state.heading,
      speed: state.speed,
      grade: clamp((ahead - world.height(state.x, state.z)) / reach, -0.8, 0.9),
      scale,
    };
  };

  /** Draws the car where its ride is, as the game does, wheels on the ground. */
  function pose(dt) {
    car.root.position.set(state.x, chassis.height, state.z);
    car.root.rotation.order = 'YXZ';
    car.root.rotation.set(chassis.pitch, state.heading, chassis.roll);
    const front = steerAngle(state.steering, state.speed, state.handling);
    const rear = rearSteerAngle(front, state.speed, state.handling);
    const last = Math.max(...car.spec.wheels.map(wheel => wheel.z));
    for (const wheel of car.wheels) {
      wheel.pivot.rotation.y = wheel.front ? front : wheel.pivot.position.z === last ? rear : 0;
      wheel.spin.rotation.x -= (state.speed * dt) / wheel.radius;
    }
    settleWheels(car, world.height, state.handling.travel);
    car.root.updateMatrixWorld();
    if (trailer) {
      const args = { car, trailer, hitch, point: scratch, obstacles: world.obstacles, level: state.y };
      hangTrailer({ ...args, climb: state.handling.climb }, state.heading, state.speed, world.height);
    }
  }
  pose(0);
  const { compact = false } = spawn;
  chase.snap(view(), { compact });

  /** Everything solid within `reach` metres of the car that it can't drive over, what moves included. */
  const solid = [];
  function gather(reach) {
    solid.length = 0;
    for (const obstacle of world.obstacles.near(state.x, state.z, reach, state.y)) solid.push(obstacle);
    for (const obstacle of world.dynamic) if (!obstacle.off) solid.push(obstacle);
    return solid.filter(obstacle => !(obstacle.climb !== undefined && obstacle.climb <= state.handling.climb));
  }

  /** How near the drawn outline is to anything solid: under nought, how far into it. */
  function clearance() {
    const sin = Math.sin(state.heading);
    const cos = Math.cos(state.heading);
    const near = gather(14);
    let nearest = FAR;
    for (const { a, s } of outline.points) {
      const x = state.x - sin * a + cos * s;
      const z = state.z - cos * a - sin * s;
      for (const obstacle of near) {
        const hit = penetration(x, z, FAR, obstacle);
        if (hit) nearest = Math.min(nearest, FAR - hit.depth);
      }
    }
    return nearest;
  }

  /** How far into anything solid the trailer's drawn sides are. */
  function trailerSunk() {
    if (!trailer?.ready) return 0;
    const { length = 8.8, half = 1.27 } = car.trailer.spec;
    const sin = Math.sin(trailer.heading);
    const cos = Math.cos(trailer.heading);
    const near = gather(24);
    let deepest = 0;
    for (let back = 1.5; back <= length; back += 0.25) {
      for (const side of [-half, half]) {
        const x = trailer.x + sin * back + cos * side;
        const z = trailer.z + cos * back - sin * side;
        for (const obstacle of near) deepest = Math.max(deepest, penetration(x, z, 0, obstacle)?.depth ?? 0);
      }
    }
    return deepest;
  }

  /** Whether the ground or a building stands between the camera and the car. */
  function hidden() {
    const from = { x: state.x, y: car.root.position.y + 1.2, z: state.z };
    const to = camera.position;
    const tall = gather(40).filter(obstacle => obstacle.tall);
    for (let i = 1; i < 24; i++) {
      const t = i / 24;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      const z = from.z + (to.z - from.z) * t;
      if (ground(x, z) > y + 0.02) return true;
      for (const obstacle of tall) {
        if (y > ground(obstacle.x, obstacle.z) + obstacle.tall) continue;
        if (penetration(x, z, 0, obstacle)) return true;
      }
    }
    return false;
  }

  const worst = {
    sink: 0,
    turn: 0,
    spin: 0,
    drop: 0,
    back: 0,
    pitchStep: 0,
    rollStep: 0,
    pitch: 0,
    roll: 0,
    float: 0,
    dig: 0,
    travel: 0,
    cameraLow: Infinity,
    cameraJump: 0,
    cameraTurn: 0,
    hidden: 0,
    trailer: 0,
    bumps: 0,
    air: 0,
  };
  const looking = new THREE.Vector3();
  const looked = new THREE.Vector3();
  const moved = new THREE.Vector3();
  const steps = [];
  let time = 0;
  let touched = false;

  function step(input = {}) {
    const before = {
      x: state.x,
      z: state.z,
      heading: state.heading,
      speed: state.speed,
      pitch: chassis.pitch,
      roll: chassis.roll,
      camera: camera.position.clone(),
    };
    const drifted = moved.clone();
    camera.getWorldDirection(looked);
    stepRide(ride, input, STEP, world, { holds });
    pose(STEP);
    chase.update(STEP, view(), { compact });
    camera.updateMatrixWorld();
    time += STEP;
    const gaps = tyreGaps(car, world.height);
    const near = clearance();
    const travel = car.wheels.map(wheel => wheel.pivot.position.y - (wheel.rest ?? 0.65));
    camera.getWorldDirection(looking);
    moved.subVectors(camera.position, before.camera);
    const measures = {
      t: time,
      x: state.x,
      z: state.z,
      heading: state.heading,
      speed: state.speed,
      pitch: chassis.pitch,
      roll: chassis.roll,
      height: chassis.height,
      impact: state.impact,
      clearance: near,
      turn: Math.abs(angleDelta(before.heading, state.heading)),
      drop: Math.max(0, Math.abs(before.speed) - Math.abs(state.speed)),
      gaps,
      travel,
      air: state.air,
      cameraLow: camera.position.y - ground(camera.position.x, camera.position.z),
      // How much the camera's own movement changes from one step to the next: a jolt, in metres.
      cameraJump: steps.length ? moved.distanceTo(drifted) : 0,
      cameraTurn: looking.angleTo(looked),
      hidden: hidden(),
      trailer: trailerSunk(),
    };
    if (state.impact > 0) touched = true;
    worst.sink = Math.max(worst.sink, -near);
    worst.turn = Math.max(worst.turn, measures.turn);
    worst.spin = Math.max(worst.spin, Math.abs(state.yawRate));
    worst.drop = Math.max(worst.drop, measures.drop);
    // Thrown back from what it ran into: going backwards with the driver still asking for forwards.
    if (touched && (input.forward || input.cruise)) worst.back = Math.max(worst.back, -state.speed);
    worst.pitchStep = Math.max(worst.pitchStep, Math.abs(chassis.pitch - before.pitch));
    worst.rollStep = Math.max(worst.rollStep, Math.abs(chassis.roll - before.roll));
    worst.pitch = Math.max(worst.pitch, Math.abs(chassis.pitch));
    worst.roll = Math.max(worst.roll, Math.abs(chassis.roll));
    if (!(state.air > 0)) {
      worst.float = Math.max(worst.float, ...gaps);
      worst.dig = Math.max(worst.dig, ...gaps.map(gap => -gap));
    }
    worst.travel = Math.max(worst.travel, Math.max(...travel) - Math.min(...travel));
    worst.cameraLow = Math.min(worst.cameraLow, measures.cameraLow);
    worst.cameraJump = Math.max(worst.cameraJump, measures.cameraJump);
    worst.cameraTurn = Math.max(worst.cameraTurn, measures.cameraTurn);
    worst.hidden += measures.hidden ? STEP : 0;
    worst.trailer = Math.max(worst.trailer, measures.trailer);
    worst.bumps += state.impact > 0 ? 1 : 0;
    worst.air = Math.max(worst.air, state.air ?? 0);
    steps.push(measures);
    return measures;
  }

  function run(seconds, input, watch) {
    for (let t = 0; t < seconds - 1e-9; t += STEP) {
      const measures = step(typeof input === 'function' ? input(time, state) : input);
      if (watch?.(measures) === false) break;
    }
    return steps;
  }

  return { car, ride, state, chassis, camera, outline, trailer, world, step, run, steps, worst, clearance };
}

/** A wall `length` metres long through (x, z), lying along the heading `along`, as thick as `thick` and as `tall`. */
export const wall = (x, z, along, length = 40, thick = 0.5, tall = 4) => ({
  x,
  z,
  halfX: thick / 2,
  halfZ: length / 2,
  rotation: along,
  radius: 0,
  tall,
});

/** Steers towards the heading `wanted`, as a driver holding a line would. */
export const hold = (state, wanted) => clamp(angleDelta(state.heading, wanted) * 2.5, -1, 1);
