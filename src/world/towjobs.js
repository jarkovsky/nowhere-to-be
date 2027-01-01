// The vehicles standing about the map for the tow truck to take away on its wheel-lift: the cars
// themselves, in muted colours, the rope from the boom while one is wound in, the ring and the
// bobbing arrow over the workshop or the scrapyard it is to go to, and their places for the maps,
// which show only while the tow truck is driven. What happens is worked out in core/wheellift.js.
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { steer } from '../core/steering.js';
import { chassisPose } from '../core/suspension.js';
import {
  RING,
  bring,
  createJobs,
  drop,
  endOf,
  guided,
  letDown,
  putOnLift,
  sidesOf,
  standingOut,
  stepJobs,
} from '../core/wheellift.js';
import { createSteering } from '../core/steering.js';
import {
  JOINED,
  bus,
  camperVan,
  createVehicle,
  deliveryVan,
  finished,
  offRoader,
  pickup,
  saloon,
  tanker,
} from '../vehicles/traffic.js';
import { countryBus, timberLorry, tractor } from '../vehicles/travellers.js';
import { nearestWay } from './arrival.js';
import { addBonnet, buildBayMarks, openBonnet } from './breakdown.js';
import { baseColorAt, paintBaseAt } from './build.js';
import { tipper } from './landmarks/crew.js';
import { onceHere } from './latecomers.js';
import { createRope } from './mudhole.js';
import { createPath } from './path.js';
import { SCRAPYARD, TOW_JOBS, TOW_WORKSHOPS } from './towspots.js';
import { drivingHeight } from './terrain.js';

/** How many stand about at first; the rest are kept for later. */
const STANDING = 14;
/** Further than this from the player, they aren't drawn, and further than this they aren't solid. */
const DRAW_DISTANCE = 350;
const SOLID = 120;
/** The lane a mended car drives off in. */
const LANE = 2.3;
/** How high the rope is tied on a car being wound in. */
const EYE = 0.55;
/** The glass of the wrecks, darker, and what is left of their chrome, rusted. */
const WRECK = { '#4b6a6c': '#3a4646', '#b8bcb5': '#7a5a44', '#e7dfc8': '#8a7a62', '#8e3f2e': '#6e4a38' };

/** How far behind the tow truck's back its lift takes up a wheel, and the room kept between its back and a nose on the lift as it swings. */
const LIFT_GAP = 2;
const NOSE_ROOM = 0.9;
/** The gravel in the tipper standing broken down. */
const GRAVEL = '#a9a395';

/**
 * The roadworks' tipper lorry (see landmarks/crew.js) in `paint`, as the traffic's vehicles are, its
 * bed down with a load of gravel in it.
 */
function tipperLorry(paint) {
  const lorry = tipper({ paint, fill: GRAVEL });
  const zs = [...new Set(lorry.axles.map(axle => axle.pivot.position.z))];
  const [front, ...back] = [...zs].sort((a, b) => a - b);
  const rear = back.reduce((sum, z) => sum + z, 0) / back.length;
  return {
    root: lorry.root,
    wheels: lorry.axles.map(axle => ({ pivot: axle.pivot, spin: axle.spin, front: axle.steers })),
    lamps: { emissiveIntensity: 0 },
    radius: lorry.radius,
    length: lorry.length,
    half: 1.27,
    wheelbase: rear - front,
    layout: { track: 2.1, front, rear: Math.max(...back) },
    along: lorry.hits.map(([, z]) => z),
    steering: createSteering(rear - front),
  };
}

/** The tractor without the trailer of hay it pulls on the farm tracks. */
const lone = build => () => ({ ...build(), trailer: undefined });

/**
 * The traffic's models, by name, with the colours to paint over and the parts to leave off a
 * wreck; `vehicle` builds one that is already a vehicle, in the paint it is given: its shapes are
 * shared with the other lorries of its kind.
 */
const MODELS = {
  saloon: { build: saloon, paint: ['#e9e2cf'] },
  pickup: { build: pickup, paint: ['#b5533c'], wreck: ['#5f8a52', '#4a4a40'] },
  camper: { build: camperVan, paint: ['#5c9a96'] },
  van: { build: deliveryVan, paint: ['#eeece4'], stripe: '#d0773b' },
  offroader: { build: null, paint: [] },
  bus: { build: bus, paint: ['#d0773b'] },
  countryBus: { build: countryBus, paint: ['#a8442f'] },
  tanker: { build: tanker, paint: ['#2f6f9a'] },
  timberLorry: { build: timberLorry, paint: ['#3f6b4a'] },
  tractor: { build: lone(tractor), paint: ['#b8452f'] },
  tipper: { vehicle: tipperLorry, paint: [] },
};

const tint = new THREE.Color();

const same = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 0.01;

/** Paints over the colours of `geometry` that are in `pairs` ([from, to] Colors) with their `to`. */
function repaintGeometry(geometry, pairs) {
  const colors = geometry.attributes.color;
  for (let i = 0; i < colors.count; i++) {
    // By the colour it was painted: a part of a model has its shade baked in on top, and keeps it.
    baseColorAt(geometry, i, tint);
    const pair = pairs.find(([from]) => same(from, tint));
    if (pair) paintBaseAt(geometry, i, pair[1]);
  }
}

/** Paints over every part of `parts` as `pairs` says, and leaves off the parts in one of the colours of `drop`. */
function repaint(parts, pairs, drop = []) {
  const dropped = drop.map(hex => new THREE.Color(hex));
  parts.parts = parts.parts.filter(part => {
    baseColorAt(part, 0, tint);
    if (dropped.some(color => same(color, tint))) return false;
    repaintGeometry(part, pairs);
    return true;
  });
}

/** The vehicle a job is, built from the traffic's model in its own muted colours. */
function buildVehicle(spec) {
  const entry = MODELS[spec.model];
  const swaps = Object.fromEntries(entry.paint.map(hex => [hex, spec.paint]));
  if (entry.stripe) swaps[entry.stripe] = '#9aa7a2';
  if (spec.kind === 'scrap') Object.assign(swaps, WRECK);
  const pairs = Object.entries(swaps).map(([from, to]) => [new THREE.Color(from), new THREE.Color(to)]);
  let vehicle;
  if (entry.vehicle) {
    vehicle = entry.vehicle(spec.paint);
  } else {
    const model = entry.build ? entry.build() : offRoader(spec.paint)();
    repaint(model.parts, pairs, spec.kind === 'scrap' ? (entry.wreck ?? []) : []);
    if (model.far) repaintGeometry(model.far, pairs);
    vehicle = createVehicle(model);
  }
  if (spec.bonnet) {
    addBonnet(vehicle);
    vehicle.lid.traverse(part => part.geometry && repaintGeometry(part.geometry, pairs));
  }
  // A flat tyre sits squashed on the ground.
  for (const index of spec.flat ?? []) {
    const wheel = vehicle.wheels[index];
    wheel.pivot.scale.y = 0.72;
    wheel.pivot.position.y = vehicle.radius * 0.72;
  }
  // The wrecks' lamps are dark.
  if (spec.kind === 'scrap') vehicle.lamps.emissiveIntensity = 0;
  return finished(vehicle);
}

/**
 * The size of a vehicle as core/wheellift.js has it, from its model: its back axle the middle of
 * the two at the back of a lorry, and for a bus, a lorry or a tractor (`heavy`) the lift slid out
 * further for a nose too long to swing clear of the truck's back.
 */
function sizeOf(vehicle, heavy) {
  const zs = vehicle.wheels.map(wheel => wheel.pivot.position.z);
  const frontAxle = -Math.min(...zs);
  const front = vehicle.length / 2;
  return {
    front,
    back: vehicle.length / 2,
    frontAxle,
    backAxle: vehicle.wheelbase - frontAxle,
    half: vehicle.half,
    reach: heavy ? Math.max(0, Math.hypot(front - frontAxle, vehicle.half) + NOSE_ROOM - LIFT_GAP) : 0,
  };
}

/**
 * `onToot(x, z)` plays a car's horn once it is mended, and `onDown` a soft bump as a car's wheels are set
 * down. `marks` are the places for the maps, one for each vehicle, which this keeps up to date.
 */
export function createTowJobs(scene, { onToot, onDown, marks = [], random = createRandom(4417) } = {}) {
  // The cars are made as their models come (see latecomers.js), and none stands about until they all are: which
  // of them stand where is drawn by lot among the lot of them. Until then there are no jobs.
  let vehicles = [];
  let set = createJobs([], { random, standing: STANDING });
  const made = [];
  TOW_JOBS.forEach((spec, index) => {
    onceHere(
      () => buildVehicle(spec),
      vehicle => {
        made[index] = vehicle;
        if (Object.keys(made).length < TOW_JOBS.length) return;
        vehicles = made;
        const specs = TOW_JOBS.map((job, at) => ({ ...job, size: sizeOf(vehicles[at], job.heavy) }));
        set = createJobs(specs, { random, standing: STANDING });
        for (const each of vehicles) {
          each.root.visible = false;
          scene.add(each.root);
        }
      },
    );
  });
  const rope = createRope(scene);
  const bay = buildBayMarks(RING);
  bay.group.visible = false;
  scene.add(bay.group);
  const scrapyards = [SCRAPYARD.ring];
  const colliders = [];
  const points = [];
  /** Where the car on the lift is to go, for the maps, while it is: { shown, x, z } and the picture of the place. */
  const workshop = { shown: false, x: 0, z: 0, scrap: false };
  const seat = new THREE.Vector3();
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const hookAt = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const rigging = { lift: 0, raise: 0, reach: 0, beacon: false };
  let clock = 0;
  let towTruck = false;
  /** The truck as it was last stepped, and how far behind its middle its lift is, if it has one. */
  let truckAt = null;

  /** The way a mended car drives off: across to the nearest road or track, by the way out of its yard, and on along it in its lane. */
  function exit(job, bayAt) {
    const points = [[job.x, job.z], ...(bayAt?.via ?? []).map(p => [p.x, p.z])];
    const [lx, lz] = points.at(-1);
    const near = nearestWay(lx, lz);
    const { path } = near;
    const f = { x: -Math.sin(job.heading), z: -Math.cos(job.heading) };
    let way = Math.sign(f.x * near.sample.dx + f.z * near.sample.dz) || 1;
    if (!path.closed && (way > 0 ? path.length - near.s : near.s) < 80) way = -way;
    for (let k = 0; k <= 50; k++) {
      const s = near.s + way * (k * 3 + 6);
      if (!path.closed && (s < 0 || s > path.length)) break;
      const p = path.offset(s, way * LANE);
      points.push([p.x, p.z]);
    }
    return createPath(points);
  }

  /**
   * Puts a car up on the wheel-lift where the truck is drawn (`car`, once it has been moved for the
   * frame): the end on the lift with its wheels in the forks as they are drawn, the other on the
   * ground a wheelbase away along the way it faces.
   */
  function drawLifted(job, vehicle, car) {
    const zs = vehicle.wheels.map(wheel => wheel.pivot.position.z);
    const [frontZ, backZ] = [Math.min(...zs), Math.max(...zs)];
    const base = backZ - frontZ;
    const { radius } = vehicle;
    const [liftedZ, groundZ] = job.end > 0 ? [frontZ, backZ] : [backZ, frontZ];
    const h = job.heading;
    const [sin, cos] = [Math.sin(h), Math.cos(h)];
    let x = job.x + sin * liftedZ;
    let z = job.z + cos * liftedZ;
    let y = drivingHeight(x, z) + 0.06 + radius;
    if (car.liftSeat(radius, seat)) {
      x = seat.x + job.offset.x;
      z = seat.z + job.offset.z;
      y = Math.max(seat.y, drivingHeight(x, z) + 0.06 + radius);
    }
    // The other axle a wheelbase away, nearer as the end on the lift rises, resting on the ground.
    const away = job.end > 0 ? 1 : -1;
    let rise = 0;
    let groundY = 0;
    for (let pass = 0; pass < 2; pass++) {
      const run = base * Math.cos(rise) * away;
      to.set(x + sin * run, 0, z + cos * run);
      groundY = drivingHeight(to.x, to.z) + 0.06 + radius;
      rise = Math.asin(THREE.MathUtils.clamp((y - groundY) / base, -0.6, 0.6));
    }
    const { roll } = chassisPose(job.x, job.z, h, drivingHeight);
    vehicle.root.rotation.set(rise * away, h, roll, 'YXZ');
    from.set(0, radius, groundZ).applyEuler(vehicle.root.rotation);
    vehicle.root.position.set(to.x - from.x, groundY - from.y, to.z - from.z);
  }

  /** Stands a car on the ground where it is. */
  function drawStanding(job, vehicle) {
    const pose = chassisPose(job.x, job.z, job.heading, drivingHeight, vehicle.layout);
    vehicle.root.position.set(job.x, pose.height + 0.06, job.z);
    vehicle.root.rotation.set(pose.pitch, job.heading, pose.roll, 'YXZ');
  }

  return {
    /** The jobs as they stand (see core/wheellift.js): none until every car has been made. */
    get set() {
      return set;
    },
    /** Circles round the cars that stand about near the player, for collisions. */
    colliders,
    /** The car on the lift or driving off, as points, for the traffic and the train to keep clear of. */
    points,
    /** Where the car on the lift is to be taken, for the maps, while it is on: { shown, x, z, scrap }, `scrap` for the scrapyard. */
    workshop,
    /**
     * Moves things on after the truck has been driven for the step. `state` is the car's driving
     * state and `car` the car (for its tow truck fittings). `free` is false while the truck can't
     * take a car up, `obstacles` the obstacle index the car on the lift swings clear of. `eased` is
     * as for stepJobs.
     */
    update(dt, state, car, { active = true, free = true, obstacles = null, eased = true } = {}) {
      clock += dt;
      towTruck = Boolean(car.spec.lift);
      const lift = towTruck && !car.trailer;
      truckAt = { state, cradle: lift ? car.spec.lift.cradle[1] : undefined };
      stepJobs(set, dt, state, {
        cradle: lift ? car.spec.lift.cradle[1] : undefined,
        hook: lift ? car.spec.boom.hook[2] : undefined,
        free,
        active,
        eased,
        workshops: TOW_WORKSHOPS,
        scrapyards,
        exit,
        obstacles,
        level: state.y,
        climb: state.handling?.climb ?? 0,
        random,
      });
      for (const event of set.events) {
        if (event === 'toot') {
          const mended = set.jobs.find(job => job.status === 'mending');
          onToot?.(mended?.x, mended?.z);
        }
        if (event === 'down') onDown?.();
      }
      // The places of the cars that stand about, on the maps, only while the tow truck is driven.
      set.jobs.forEach((job, index) => {
        const mark = marks[index];
        if (!mark) return;
        mark.shown = towTruck && standingOut(job);
        mark.x = job.x;
        mark.z = job.z;
      });
      const carried = set.busy?.status === 'carried' && set.bay;
      workshop.shown = Boolean(carried);
      if (carried) Object.assign(workshop, { x: set.bay.x, z: set.bay.z, scrap: Boolean(set.bay.scrap) });
      // Round the cars that stand near: not into the truck that has just set one down behind it.
      colliders.length = 0;
      points.length = 0;
      const rearX = state.x + Math.sin(state.heading) * 2.6;
      const rearZ = state.z + Math.cos(state.heading) * 2.6;
      set.jobs.forEach((job, index) => {
        if (job.status === 'away') return;
        const f = { x: -Math.sin(job.heading), z: -Math.cos(job.heading) };
        if (job === set.busy || job.status === 'leaving') {
          // Down the whole length of a bus or a lorry.
          for (const along of job.spec.heavy ? vehicles[index].along : [-1.2, 1.2])
            points.push({ x: job.x - f.x * along, z: job.z - f.z * along });
          return;
        }
        if (Math.hypot(job.x - state.x, job.z - state.z) > SOLID) return;
        for (const along of vehicles[index].along) {
          const circle = {
            x: job.x - f.x * along,
            z: job.z - f.z * along,
            radius: Math.max(1.05, vehicles[index].half),
          };
          if (!job.free && Math.hypot(circle.x - rearX, circle.z - rearZ) < circle.radius + 1.7) continue;
          colliders.push(circle);
        }
      });
    },
    /** The driver's input as the lift allows it: held still while it works, and eased into a ring. */
    guide: (input, state) => guided(set, input, state),
    /** True while the truck is held still for the lift to take a car up or set it down. */
    holding: () => set.held,
    /** The most speed the truck is eased to just now. */
    cap: () => set.cap,
    /** Asks for the car on the lift to be set down. True if there is one. */
    letDown: () => letDown(set),
    /** Leaves the car on the lift where it is, as when the player changes to a vehicle without one. */
    leave() {
      if (set.busy) drop(set);
    },
    /** Brings the car on the lift along with a truck that has just been put where `state` says (the map, a jump home). */
    bring(state, car) {
      if (car.spec.lift) bring(set, state, car.spec.lift.cradle[1]);
    },
    /** True while a car is on the lift, or being wound in, taken up or set down. */
    busy: () => Boolean(set.busy),
    /** The car on the lift, once it is up: its end on the lift as a trailer's hitch, how long it is from there to its other axle, and its sides. */
    lifted() {
      const job = set.busy;
      if (job?.status !== 'carried') return null;
      return {
        hitch: job.hitch,
        length: job.size.frontAxle + job.size.backAxle,
        sides: sidesOf(job),
        kind: job.kind,
        reach: job.size.reach,
        heavy: Boolean(job.spec.heavy),
      };
    },
    /** What the tow truck's fittings do: how far its lift is out and up, how much further its slide is out, and whether its beacons turn. */
    rig() {
      rigging.lift = set.deploy;
      rigging.raise = set.raise;
      rigging.reach = set.reach;
      rigging.beacon = Boolean(set.busy);
      return rigging;
    },
    /** Draws the cars near `player` where they are, and the one on the lift where the truck now is: call it once the car has been drawn. */
    draw(car, player, dt) {
      set.jobs.forEach((job, index) => {
        const vehicle = vehicles[index];
        const distance = Math.hypot(job.x - player.x, job.z - player.z);
        const near = job.status !== 'away' && distance < DRAW_DISTANCE;
        vehicle.root.visible = near;
        if (!near) return;
        vehicle.join?.(distance > JOINED);
        const up = job === set.busy && ['lifting', 'carried', 'lowering'].includes(job.status);
        if (up) drawLifted(job, vehicle, car);
        else drawStanding(job, vehicle);
        if (vehicle.lid) openBonnet(vehicle, job.bonnet);
        const angle = job.status === 'leaving' ? steer(vehicle.steering, job.heading, job.speed, dt) : 0;
        for (const wheel of vehicle.wheels) {
          const lifted = up && (wheel.front ? job.end > 0 : job.end < 0);
          if (wheel.front) wheel.pivot.rotation.y = angle;
          if (!lifted) wheel.spin.rotation.x -= ((job.speed * dt) / vehicle.radius) * (job.end < 0 && up ? -1 : 1);
        }
      });
      // The rope from the boom's hook to the end being wound in.
      const job = set.busy;
      rope.mesh.visible = Boolean(job && set.rope.shown && car.spec.boom);
      if (rope.mesh.visible) {
        car.root.localToWorld(hookAt.set(...car.spec.boom.hook));
        const tip = endOf(job, job.end).tip;
        to.set(tip.x, drivingHeight(tip.x, tip.z) + EYE, tip.z);
        rope.lay(hookAt, to, Math.max(set.rope.length, hookAt.distanceTo(to)) + 0.2);
      }
      // The ring and the arrow over where the car on the lift is to go.
      bay.group.visible = workshop.shown;
      if (workshop.shown) {
        const ground = drivingHeight(workshop.x, workshop.z);
        bay.ring.position.set(workshop.x, ground + 0.2, workshop.z);
        bay.arrow.position.set(workshop.x, ground + 4.6 + Math.sin(clock * 2.4) * 0.45, workshop.z);
      }
    },
    /** A tap's ray (a Ray): true if it is on the car on the lift. */
    pick(ray) {
      const job = set.busy;
      if (job?.status !== 'carried') return false;
      raycaster.ray.copy(ray);
      return raycaster.intersectObject(vehicles[set.jobs.indexOf(job)].root, true).length > 0;
    },
    /**
     * Puts the vehicle `id` back at its spot now, or at `at` ({ x, z, heading }), standing there to be
     * taken, or with `at` 'lifted' up on the tow truck's lift (for the screenshots and the browser tests).
     */
    force(id, at = job => job.spec) {
      const job = set.jobs.find(entry => entry.id === id);
      if (!job) return false;
      if (at === 'lifted') {
        if (!truckAt?.cradle) return false;
        putOnLift(set, job, truckAt.state, truckAt.cradle);
        return true;
      }
      if (job === set.busy) return false;
      const pose = typeof at === 'function' ? at(job) : at;
      Object.assign(job, {
        status: 'standing',
        x: pose.x,
        z: pose.z,
        heading: pose.heading,
        bonnet: job.spec.bonnet ? 1 : 0,
        free: true,
        speed: 0,
      });
      return true;
    },
    getState: () => ({
      jobs: set.jobs.map(({ id, status, x, z, heading, end, free }) => ({ id, status, x, z, heading, end, free })),
      busy: set.busy?.id ?? null,
      deploy: +set.deploy.toFixed(2),
      raise: +set.raise.toFixed(2),
      held: set.held,
      cap: set.cap,
      ringed: +set.ringed.toFixed(2),
      bay: set.bay?.id ?? null,
      timer: set.timer,
      marks: marks.filter(mark => mark.shown).length,
      colliders: colliders.length,
    }),
  };
}
