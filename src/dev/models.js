// Every vehicle, machine, animal and plant in the game that is built on its own and then put
// in the world, each made at the origin on flat ground, front to -Z, for the object viewer
// and the geometry checks.
import * as THREE from 'three';
import { COLORS, RESPONDERS, VEHICLES } from '../core/journal.js';
import { carriesBikes } from '../vehicles/bikes.js';
import { createCar } from '../vehicles/car.js';
import {
  ambulance,
  armyCar,
  bus,
  camperVan,
  createVehicle,
  deliveryVan,
  fireEngine,
  offRoader,
  pickup,
  policeCar,
  rapidResponse,
  saloon,
  tanker,
} from '../vehicles/traffic.js';
import {
  countryBus,
  farmPickup,
  horseBox,
  postVan,
  recoveryTruck,
  timberLorry,
  tractor,
} from '../vehicles/travellers.js';
import { canoeCamper, convertible, hayPickup, oldCoach, racingTransporter, sidecar } from '../vehicles/outings.js';
import { buildPlane } from '../vehicles/plane.js';
import { AIR_AMBULANCE, VALLEY_RESCUE, buildHelicopter } from '../vehicles/helicopter.js';
import { railbus } from '../vehicles/train.js';
import { RAMP_UP } from '../core/ferry.js';
import { ferryModel } from '../world/ferry.js';
import { icebreakerModel } from '../world/icebreaker.js';
import { islandFerryModel } from '../world/islandferry.js';
import { combineHarvester, farmTractor, stalkGeometry } from '../world/landmarks/fields.js';
import { wreckedPlane } from '../world/landmarks/crash.js';
import { oreCartModel } from '../world/landmarks/mine.js';
import { skidderModel } from '../world/landmarks/logging.js';
import { dumpTruck, excavator, grader, roller, skidSteer } from '../world/landmarks/roadworks.js';
import { buildTractor } from '../world/mudhole.js';
import { buildStuckLorry } from '../world/stucklorry.js';
import { cow, deer, duck, eagle, fish, fox, rabbit, sheep } from '../world/wildlife.js';
import { wolf } from '../world/wolves.js';
import { KINDS } from '../world/herds.js';
import { chickenGeometry } from '../world/chickens.js';
import { CRITTER_MODELS } from '../world/critterparts.js';
import {
  birchGeometry,
  bushGeometry,
  logGeometry,
  pineGeometry,
  roundTreeGeometry,
  fruitTreeGeometry,
  stumpGeometry,
} from '../world/scenery.js';
import { boulderGeometry, rockMaterial } from '../world/rocks.js';
import {
  barrelCactusGeometry,
  dryBushGeometry,
  dryTuftGeometry,
  pricklyPearGeometry,
  saguaroGeometry,
} from '../world/sand.js';
import { palmGeometry, tumbleweedGeometry } from '../world/landmarks/desert.js';
import { ANIMAL_BEVEL, PartsBuilder, vertexColorMaterial } from '../world/build.js';
import { foliageMaterial } from '../world/detail.js';

const NAMES = {
  offroader: 'Off-roader',
  pickup: 'Pickup',
  van: 'Camper van',
  saloon: 'Saloon',
  tractor: 'Tractor',
  lorry: 'Lorry',
  hyundai: 'Rally car',
  mercedes: 'Racing car',
  miata: 'Roadster',
  flatbed: 'Flatbed lorry with a digger',
  expedition: 'Expedition truck',
  towtruck: 'Tow truck',
  shorty: 'Little four-by-four',
  sixwheeler: 'Six-wheeled truck',
  crawler: 'Rock crawler',
  mountaintruck: 'Mountain truck',
  police: 'Police car',
  ambulance: 'Ambulance',
  fireengine: 'Fire engine',
  rv: 'Rapid-response car',
  formula: 'Formula racing car',
  gt: 'Racing coupe',
  classic: 'Racing car from the 1930s',
  dunebuggy: 'Dune buggy',
};

/** The garage's vehicles as the player drives them, in a paint, with roof items, and the lamps on at `night`. */
function garageVehicle(vehicle, color, decorations = [], night = 0, pose = null) {
  const car = createCar();
  car.setLights(night, false);
  car.customize(color, decorations, vehicle);
  pose?.(car);
  const root = new THREE.Group();
  root.add(car.root);
  car.root.position.y = -0.06;
  if (car.trailer) {
    root.add(car.towed);
    const [hx, hy, hz] = car.trailer.spec.hitch;
    car.trailer.root.position.set(hx, hy - 0.06, hz);
  }
  return root;
}

/** A plain mesh of a geometry painted by its vertices, or by tints like the foliage. */
function plant(geometry, tint, material = vertexColorMaterial) {
  const foliage = tint && foliageMaterial(geometry.userData.crown ? 'crowns' : 'trees');
  const mesh = new THREE.InstancedMesh(geometry, foliage || material, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  if (tint) mesh.setColorAt(0, new THREE.Color(tint));
  return mesh;
}

/** One animal from a herd, standing: its body, its head on its neck and a leg at each hip. */
function herdAnimal(kind) {
  const spec = KINDS[kind];
  const root = new THREE.Group();
  const piece = build =>
    new THREE.Mesh(build(new PartsBuilder({ bevel: ANIMAL_BEVEL })).geometry(), vertexColorMaterial);
  root.add(piece(spec.body));
  const head = piece(spec.head);
  head.position.set(spec.neck[0], spec.neck[1], 0);
  root.add(head);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const leg = piece(spec.leg);
      leg.position.set(x * spec.feet[0], spec.hip, z * spec.feet[1]);
      root.add(leg);
    }
  }
  // Herd animals face +X; turn them to face -Z like everything else here.
  root.rotation.y = Math.PI / 2;
  return root;
}

/** Wraps a model built facing +X so it faces -Z. */
const turned = object => {
  const root = new THREE.Group();
  object.rotation.y = Math.PI / 2;
  root.add(object);
  return root;
};

/** Wraps a model built facing +Z so it faces -Z. */
const facingBack = object => {
  const root = new THREE.Group();
  object.rotation.y = Math.PI;
  root.add(object);
  return root;
};

const traffic = model => () => createVehicle(model).root;

/** A traveller with what it pulls, the drawbar on the hitch and the two in line. */
const rig = model => () => {
  const vehicle = createVehicle(model);
  const root = new THREE.Group();
  root.add(vehicle.root);
  vehicle.trailer.root.position.z = vehicle.trailer.hitch + vehicle.trailer.tongue;
  root.add(vehicle.trailer.root);
  return root;
};

/**
 * The models, as { id, name, group, create }: `create()` returns a new Object3D standing on
 * y = 0.
 */
export const MODELS = [
  ...VEHICLES.filter(vehicle => !RESPONDERS.includes(vehicle)).flatMap(vehicle =>
    COLORS.filter(color => color !== 'rainbow').map(color => ({
      id: `garage.${vehicle}.${color}`,
      name: `${NAMES[vehicle] ?? vehicle} (${color})`,
      group: 'Garage',
      create: () => garageVehicle(vehicle, color),
    })),
  ),
  {
    id: 'garage.offroader.tent',
    name: 'Off-roader with the roof tent, flag and teddy',
    group: 'Garage',
    create: () => garageVehicle('offroader', 'orange', ['tent', 'flag', 'teddy']),
  },
  {
    id: 'garage.miata.lamps',
    name: 'Roadster with its lamps up, the tent packed on the boot, flag and teddy',
    group: 'Garage',
    create: () => garageVehicle('miata', 'orange', ['tent', 'flag', 'teddy'], 1),
  },
  {
    id: 'garage.flatbed.tent',
    name: 'Flatbed lorry with the roof tent, flag and teddy',
    group: 'Garage',
    create: () => garageVehicle('flatbed', 'orange', ['tent', 'flag', 'teddy']),
  },
  {
    id: 'garage.expedition.tent',
    name: 'Expedition truck with the roof tent, flag and teddy',
    group: 'Garage',
    create: () => garageVehicle('expedition', 'orange', ['tent', 'flag', 'teddy']),
  },
  ...['towtruck', 'shorty', 'sixwheeler', 'crawler', 'mountaintruck', 'formula', 'gt', 'classic', 'dunebuggy'].map(
    vehicle => ({
      id: `garage.${vehicle}.tent`,
      name: `${NAMES[vehicle]} with the roof tent, flag and teddy`,
      group: 'Garage',
      create: () => garageVehicle(vehicle, 'orange', ['tent', 'flag', 'teddy']),
    }),
  ),
  // The first responders wear their own colours whatever the paint, so each is here once, and again
  // at night with the blue lamps flashing; the fire engine also with its monitor turned and raised.
  ...RESPONDERS.flatMap(vehicle => [
    {
      id: `garage.${vehicle}`,
      name: NAMES[vehicle],
      group: 'Garage',
      create: () => garageVehicle(vehicle, 'orange'),
    },
    {
      id: `garage.${vehicle}.blue`,
      name: `${NAMES[vehicle]} at night with its blue lamps flashing`,
      group: 'Garage',
      create: () =>
        garageVehicle(vehicle, 'orange', [], 1, car => {
          car.setBlue(true);
          car.animate(0.3);
        }),
    },
    {
      id: `garage.${vehicle}.tent`,
      name: `${NAMES[vehicle]} with the roof tent, flag and teddy`,
      group: 'Garage',
      create: () => garageVehicle(vehicle, 'orange', ['tent', 'flag', 'teddy']),
    },
  ]),
  {
    id: 'garage.fireengine.monitor',
    name: 'Fire engine with its water monitor turning and tilting',
    group: 'Garage',
    create: () => {
      let monitor = null;
      const root = garageVehicle('fireengine', 'orange', [], 0, car => {
        ({ monitor } = car);
        monitor.yaw.rotation.y = 1.1;
        monitor.pitch.rotation.x = 0.5;
      });
      root.userData.monitor = monitor;
      return root;
    },
    // In the viewer it sweeps slowly from side to side, rising and falling as it goes.
    animate: (root, time) => {
      const { yaw, pitch } = root.userData.monitor;
      yaw.rotation.y = Math.sin(time * 0.5) * 1.6;
      pitch.rotation.x = 0.35 + Math.sin(time * 0.8) * 0.3;
    },
  },
  // The bikes on the carrier on each vehicle that carries them, and up on the roof bars, as they
  // are while something is on the tow ball, on each that has a roof.
  ...VEHICLES.filter(carriesBikes).map(vehicle => ({
    id: `garage.${vehicle}.bikes`,
    name: `${NAMES[vehicle]} with the bikes on the carrier, flag and teddy`,
    group: 'Garage',
    create: () => garageVehicle(vehicle, 'orange', ['bikes', 'flag', 'teddy']),
  })),
  ...VEHICLES.filter(vehicle => carriesBikes(vehicle) && !['miata', 'crawler', 'dunebuggy'].includes(vehicle)).map(
    vehicle => ({
      id: `garage.${vehicle}.bikesup`,
      name: `${NAMES[vehicle]} with the bikes up on the roof, flag and teddy`,
      group: 'Garage',
      create: () =>
        garageVehicle(vehicle, 'orange', ['bikes', 'flag', 'teddy'], 0, car => {
          car.clearBack(true);
          car.customize('orange', ['bikes', 'flag', 'teddy'], vehicle);
        }),
    }),
  ),
  {
    id: 'garage.towtruck.lift',
    name: 'Tow truck with its wheel-lift down, out and up to carry a car',
    group: 'Garage',
    create: () => garageVehicle('towtruck', 'orange', [], 0, car => car.setLift(1, 1)),
  },
  ...[
    ['camper', 'Camper van', camperVan],
    ['pickup', 'Pickup', pickup],
    ['saloon', 'Saloon', saloon],
    ['bus', 'Bus', bus],
    ['tanker', 'Fuel tanker', tanker],
    ['delivery', 'Delivery van', deliveryVan],
    ['ambulance', 'Ambulance', ambulance],
    ['rapidresponse', 'Rapid-response car', rapidResponse],
    ['fire', 'Fire engine', fireEngine],
    ['police', 'Police car', policeCar],
    ['army', 'Army off-roader', armyCar],
    ['recovery', 'Recovery truck carrying a broken-down car', recoveryTruck],
    ['timber', 'Timber lorry', timberLorry],
    ['post', 'Post van', postVan],
    ['horsebox', 'Horse box', horseBox],
    ['countrybus', 'Country bus', countryBus],
    ['farmpickup', 'Farm pickup with churns and a dog', farmPickup],
    ['canoecamper', 'Motorhome with a canoe on its roof', canoeCamper],
    ['oldcoach', 'Old bonneted coach', oldCoach],
    ['sidecar', 'Motorcycle with a dog in its sidecar', sidecar],
    ['convertible', 'Small open car with a picnic basket', convertible],
    ['haypickup', 'Old pickup stacked with hay', hayPickup],
    ['transporter', 'Lorry carrying a racing car', racingTransporter],
  ].map(([id, name, model]) => ({
    id: `traffic.${id}`,
    name,
    group: 'Traffic',
    create: traffic(model()),
  })),
  {
    id: 'traffic.tractor',
    name: 'Tractor pulling a trailer of hay bales',
    group: 'Traffic',
    create: rig(tractor()),
  },
  ...[
    ['kayaks', '#d2a540'],
    ['cans', '#3f6e5a'],
  ].map(([load, paint]) => ({
    id: `traffic.convoy.${load}`,
    name: `Convoy off-roader (${load})`,
    group: 'Traffic',
    create: traffic(offRoader(paint, load)()),
  })),
  {
    id: 'traffic.stuck-lorry',
    name: 'Lorry stuck in the snow, with snow round its wheels',
    group: 'Traffic',
    create: () => buildStuckLorry().root,
  },
  {
    id: 'air.plane',
    name: 'Plane (white)',
    group: 'Aircraft and trains',
    create: () => buildPlane({ body: '#f4f2ea', trim: '#c8402f', stripe: '#2f5d8a' }).root,
  },
  {
    id: 'air.plane.yellow',
    name: 'Plane (yellow)',
    group: 'Aircraft and trains',
    create: () => buildPlane({ body: '#f2d64b', trim: '#2f5d8a', stripe: '#2f5d8a' }).root,
  },
  {
    id: 'air.helicopter',
    name: 'Rescue helicopter',
    group: 'Aircraft and trains',
    create: () => buildHelicopter(VALLEY_RESCUE.livery).root,
  },
  {
    id: 'air.krystof',
    name: 'Kryštof air ambulance',
    group: 'Aircraft and trains',
    create: () => buildHelicopter(AIR_AMBULANCE.livery).root,
  },
  { id: 'rail.railbus', name: 'Railbus', group: 'Aircraft and trains', create: () => railbus() },
  {
    id: 'boat.ferry',
    name: 'Car ferry, its back ramp down',
    group: 'Aircraft and trains',
    create: () => {
      const ferry = ferryModel();
      ferry.ramps[1].rotation.x = 0.05;
      ferry.ramps[0].rotation.x = RAMP_UP;
      return ferry.root;
    },
  },
  {
    id: 'boat.islandferry',
    name: 'Island car ferry, its visor up and front ramp down',
    group: 'Aircraft and trains',
    create: () => {
      const ferry = islandFerryModel();
      ferry.ramps[0].rotation.x = -0.05;
      ferry.ramps[1].rotation.x = -RAMP_UP;
      ferry.visor.rotation.x = 1.45;
      return ferry.root;
    },
  },
  {
    id: 'boat.icebreaker',
    name: 'Icebreaker, its stern plate down',
    group: 'Aircraft and trains',
    create: () => {
      const ship = icebreakerModel();
      ship.work({ ramps: [1, 0] }, 0.05);
      return ship.root;
    },
  },
  {
    id: 'farm.plough',
    name: 'Tractor with plough',
    group: 'Machines',
    create: () => farmTractor('#b5402f', 'plough').root,
  },
  {
    id: 'farm.mower',
    name: 'Tractor with mower',
    group: 'Machines',
    create: () => farmTractor('#4f8a4b', 'mower').root,
  },
  { id: 'farm.combine', name: 'Combine harvester', group: 'Machines', create: () => combineHarvester().root },
  { id: 'farm.tow', name: 'Tractor from the mud hole', group: 'Machines', create: () => buildTractor().root },
  {
    id: 'works.excavator',
    name: 'Excavator',
    group: 'Machines',
    create: () => {
      const digger = excavator();
      digger.update?.(0);
      return digger.root;
    },
  },
  { id: 'works.truck', name: 'Dump truck', group: 'Machines', create: () => dumpTruck() },
  { id: 'works.roller', name: 'Road roller', group: 'Machines', create: () => roller().root },
  { id: 'works.grader', name: 'Grader', group: 'Machines', create: () => grader().root },
  { id: 'works.loader', name: 'Skid steer loader', group: 'Machines', create: () => skidSteer().root },
  { id: 'discover.plane', name: 'Crashed plane', group: 'Places to discover', create: () => wreckedPlane() },
  { id: 'discover.cart', name: 'Ore cart, loaded', group: 'Places to discover', create: () => oreCartModel(true) },
  {
    id: 'discover.cart.empty',
    name: 'Ore cart, empty',
    group: 'Places to discover',
    create: () => oreCartModel(false),
  },
  { id: 'discover.skidder', name: 'Skidder', group: 'Places to discover', create: () => facingBack(skidderModel()) },
  ...[
    ['deer', 'Deer', () => turned(deer().root)],
    ['sheep', 'Sheep', () => turned(sheep().root)],
    ['cow', 'Cow', () => turned(cow().root)],
    ['fox', 'Fox', () => turned(fox().root)],
    ['rabbit', 'Rabbit', () => turned(rabbit().root)],
    ['duck', 'Duck', () => turned(duck(1).root)],
    ['eagle', 'Eagle', () => turned(eagle())],
    ['fish', 'Fish', () => turned(fish())],
    ['wolf', 'Wolf', () => turned(wolf(1).root)],
    ['hen', 'Hen', () => turned(new THREE.Mesh(chickenGeometry('#f1ece0', false), vertexColorMaterial))],
    ['rooster', 'Rooster', () => turned(new THREE.Mesh(chickenGeometry('#b5653a', true), vertexColorMaterial))],
    // The herds have a deer and a sheep of their own, besides the ones that roam on their own.
    ...Object.keys(KINDS).map(kind => [
      `herd.${kind}`,
      `${kind[0].toUpperCase() + kind.slice(1)} (in a herd)`,
      () => herdAnimal(kind),
    ]),
    ...CRITTER_MODELS.map(([id, name, create]) => [id, name, () => turned(create())]),
  ].map(([id, name, create]) => ({ id: `animal.${id}`, name, group: 'Animals', create })),
  ...[
    ['pine', 'Spruce', () => plant(pineGeometry(), '#4d6b42')],
    ['pine.far', 'Spruce (far off)', () => plant(pineGeometry('far'), '#4d6b42')],
    ['round', 'Broadleaf tree', () => plant(roundTreeGeometry(), '#6b8a45')],
    ['birch', 'Birch', () => plant(birchGeometry(), '#8aa556')],
    ['apple-tree', 'Apple tree', () => plant(fruitTreeGeometry('apple'), '#7d8c45')],
    ['pear-tree', 'Pear tree', () => plant(fruitTreeGeometry('pear'), '#c8913a')],
    ['bush', 'Bush', () => plant(bushGeometry(), '#5f7d45')],
    ['stump', 'Stump', () => plant(stumpGeometry())],
    ['log', 'Fallen log', () => plant(logGeometry())],
    ['boulder', 'Boulder', () => plant(boulderGeometry(1), null, rockMaterial)],
    ['stalk', 'Wheat stalk', () => plant(stalkGeometry(), '#ffffff')],
    ['palm', 'Date palm', () => plant(palmGeometry(), '#f2f4ea')],
    ...[1, 2, 3].map(arms => [
      `saguaro.${arms}`,
      `Saguaro with ${arms} arm${arms > 1 ? 's' : ''}`,
      () => plant(saguaroGeometry(arms), '#5b7f4c'),
    ]),
    ['pear', 'Prickly pear', () => plant(pricklyPearGeometry(), '#f2f4ea')],
    ['barrel', 'Barrel cactus', () => plant(barrelCactusGeometry(), '#f2f4ea')],
    ['drybush', 'Dry bush', () => plant(dryBushGeometry(), '#f2f4ea')],
    ['drytuft', 'Tuft of dry grass', () => plant(dryTuftGeometry(), '#d6bd7c')],
    // It rolls about, so it is made round its middle.
    ['tumbleweed', 'Tumbleweed', () => plant(tumbleweedGeometry().translate(0, 0.55, 0))],
  ].map(([id, name, create]) => ({
    id: `nature.${id}`,
    name,
    group: 'Nature',
    create,
  })),
];
