// Every vehicle, machine, animal and plant in the game that is built on its own and then put
// in the world, each made at the origin on flat ground, front to -Z, for the object viewer
// and the geometry checks; and every model made in Blender as its own file has it (see
// world/models.js), whatever the game goes on to build from it.
import * as THREE from 'three';
import { COLORS, RESPONDERS, VEHICLES } from '../core/journal.js';
import { carriesBikes } from '../vehicles/bikes.js';
import { createCar } from '../vehicles/car.js';
import { MODELLED, modelOf } from '../vehicles/modelled.js';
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
import { fishingBoat } from '../world/ships.js';
import { combineHarvester, farmTractor } from '../world/landmarks/fields.js';
import { wreckedPlane } from '../world/landmarks/crash.js';
import { oreCartModel } from '../world/landmarks/mine.js';
import { skidderModel } from '../world/landmarks/logging.js';
import { dumpTruck, excavator, grader, roller, skidSteer } from '../world/landmarks/roadworks.js';
import { workMachine } from '../world/landmarks/workmodels.js';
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
import { dryTuftGeometry } from '../world/sand.js';
import {
  barrelCactusGeometry,
  dryBushGeometry,
  palmGeometry,
  pricklyPearGeometry,
  saguaroGeometry,
} from '../world/desertplants.js';
import { tumbleweedGeometry } from '../world/landmarks/desert.js';
import { ANIMAL_BEVEL, PartsBuilder, smoothColorMaterial, vertexColorMaterial } from '../world/build.js';
import { foliageMaterial } from '../world/detail.js';
import { everyLandPack } from '../world/landpacks.js';
import { model, modelNames } from '../world/models.js';
import { placePacks } from '../world/placepacks.js';

// The far lands' own models are shown with the rest, and those of the places built after the start.
await Promise.all([everyLandPack(), placePacks.all()]);

const NAMES = {
  offroader: 'Off-roader',
  pickup: 'Pickup',
  van: 'Camper van',
  saloon: 'Saloon',
  tractor: 'Tractor',
  lorry: 'Lorry',
  hyundai: 'Rally car',
  mercedes: 'Racing coupe',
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
  const { crown, sheets } = geometry.userData;
  const foliage = tint && foliageMaterial(sheets ? 'boughs' : crown ? 'crowns' : 'trees');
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

/** The paint the panels of a model file are shown in, where they take a vehicle's paint. */
const filePaint = new THREE.MeshLambertMaterial({ color: '#d16b38', vertexColors: true, name: 'model paint' });
const marker = new THREE.MeshBasicMaterial({ color: '#ff2d8a', transparent: true, depthTest: false });
const markerShape = new THREE.OctahedronGeometry(0.035);

/**
 * A model file as it is, standing at rest: its meshes on the smooth material, the panels that
 * take paint in a paint, and each of its points marked with a dot and three short lines along
 * its own axes (red x, green y, blue z). With `far`, its far shape alone.
 */
function modelFile(name, far = false) {
  const file = model(name);
  const root = file.group(node => (node.name.endsWith('painted') ? filePaint : smoothColorMaterial), { far });
  for (const point of far ? [] : file.points) {
    const dot = new THREE.Mesh(markerShape, marker);
    dot.userData.marker = true;
    dot.renderOrder = 1;
    const axes = new THREE.AxesHelper(0.22);
    axes.material.depthTest = false;
    axes.renderOrder = 1;
    root.getObjectByName(point.name).add(dot, axes);
  }
  return root;
}

/** The swatch with its arm lifted and its wheels turned, each about its own hinge. */
function posedSwatch(time = 0) {
  const root = modelFile('swatch');
  poseSwatch(root, time);
  return root;
}

function poseSwatch(root, time) {
  root.getObjectByName('arm.upper').rotation.x = 0.45 + Math.sin(time * 0.8) * 0.35;
  root.getObjectByName('arm.fore').rotation.x = -0.7 + Math.sin(time * 1.3) * 0.5;
  root.getObjectByName('wheel.left').rotation.x = 0.9 + time;
  root.getObjectByName('wheel.right').rotation.x = -0.4 - time * 0.5;
}

/** The colours of the swatch's tiles, in their order (see models/swatch.py). */
const SWATCH_PALETTE = [
  '#d16b38',
  '#72947d',
  '#5f97ab',
  '#ac6075',
  '#dfbb57',
  '#eee4c8',
  '#303a35',
  '#4f6f73',
  '#c9cdc6',
  '#2a2e33',
  '#ffffff',
  '#808080',
];

/**
 * Parts of the swatch in one mesh with parts built in code: its sphere, box, crease and palette
 * where they stand, a box and a cylinder built in code behind them, and in front of each tile
 * of the palette a tile built in code in the same colour, to measure one against the other.
 * Further back, the same box and cylinder in a mesh of their own on the flat material, which
 * they must look no different from.
 */
function swatchParts() {
  const file = model('swatch');
  const cream = '#eee4c8';
  const codeBuilt = (parts, z) =>
    parts
      .box(0.9, 0.9, 0.9, cream, { x: -0.5, y: 0.45, z })
      .add(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 20), cream, { x: -1.6, y: 0.45, z });
  const mixed = codeBuilt(new PartsBuilder(), 0.9);
  for (const name of ['sphere', 'box', 'crease', 'palette']) {
    const node = file.node(name);
    mixed.add(node.geometry, null, node.modelMatrix);
  }
  SWATCH_PALETTE.forEach((color, i) => {
    mixed.box(0.4, 0.08, 0.4, color, { x: ((i % 6) - 2.5) * 0.5, y: 0.04, z: -2.1 - Math.floor(i / 6) });
  });
  const root = new THREE.Group();
  root.add(mixed.mesh(), codeBuilt(new PartsBuilder(), 2.2).mesh());
  return root;
}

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
  ...['towtruck', 'shorty', 'sixwheeler', 'crawler', 'mountaintruck', 'dunebuggy'].map(vehicle => ({
    id: `garage.${vehicle}.tent`,
    name: `${NAMES[vehicle]} with the roof tent, flag and teddy`,
    group: 'Garage',
    create: () => garageVehicle(vehicle, 'orange', ['tent', 'flag', 'teddy']),
  })),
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
  // Each vehicle made from a model file as a friend's is drawn from far off: its far shape, with
  // its lamps and what it carries.
  ...Object.keys(MODELLED)
    .filter(vehicle => modelOf(vehicle)?.far.length)
    .map(vehicle => ({
      id: `garage.${vehicle}.far`,
      name: `${NAMES[vehicle] ?? vehicle} from far off, as its far shape`,
      group: 'Garage',
      create: () => garageVehicle(vehicle, 'orange', [], 0, car => car.setFar(true)),
    })),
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
    ['canoecamper', 'Camper van with a canoe on its roof', canoeCamper],
    ['oldcoach', 'Old bonneted coach', oldCoach],
    ['sidecar', 'Motorcycle with a dog in its sidecar', sidecar],
    ['convertible', 'Small open car with a picnic basket', convertible],
    ['haypickup', 'Old pickup stacked with hay', hayPickup],
    ['transporter', 'Lorry carrying a rally car', racingTransporter],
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
  // The modelled travellers as they are drawn from far off.
  ...[
    ['convoy.kayaks', 'Convoy off-roader (kayaks)', offRoader('#d2a540', 'kayaks')],
    ['rapidresponse', 'Rapid-response car', rapidResponse],
  ].map(([id, name, make]) => ({
    id: `traffic.${id}.far`,
    name: `${name} from far off`,
    group: 'Traffic',
    create: () => {
      const vehicle = createVehicle(make());
      vehicle.join(true);
      return vehicle.root;
    },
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
    id: 'boat.fishing',
    name: 'Small fishing boat',
    group: 'Aircraft and trains',
    create: () => {
      const parts = new PartsBuilder();
      fishingBoat(parts, { x: 0, y: 0, z: 0 }, { hull: '#c79a5a', roof: '#c2412f' });
      return parts.isEmpty ? new THREE.Group() : parts.mesh();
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
    create: () => excavator().root,
  },
  { id: 'works.truck', name: 'Dump truck', group: 'Machines', create: () => dumpTruck().root },
  { id: 'works.roller', name: 'Road roller', group: 'Machines', create: () => roller().root },
  { id: 'works.grader', name: 'Grader', group: 'Machines', create: () => grader().root },
  { id: 'works.loader', name: 'Skid steer loader', group: 'Machines', create: () => skidSteer().root },
  ...[
    ['paver', 'Paver', '#2f8577'],
    ['mixerlorry', 'Mixer lorry', '#e9e5da'],
    ['forklift', 'Forklift truck', '#d39a2f'],
  ].map(([file, name, painted]) => ({
    id: `works.${file}`,
    name,
    group: 'Machines',
    create: () => workMachine(file, { painted }).root,
  })),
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
    ['palm', 'Date palm', () => plant(palmGeometry(), '#f2f4ea')],
    ['palm.far', 'Date palm (far off)', () => plant(palmGeometry('far'), '#f2f4ea')],
    ...[1, 2, 3].map(arms => [
      `saguaro.${arms}`,
      `Saguaro with ${arms} arm${arms > 1 ? 's' : ''}`,
      () => plant(saguaroGeometry(arms), '#5b7f4c'),
    ]),
    ['saguaro.far', 'Saguaro (far off)', () => plant(saguaroGeometry(2, 'far'), '#5b7f4c')],
    ['pear', 'Prickly pear', () => plant(pricklyPearGeometry(), '#f2f4ea')],
    ['pear.far', 'Prickly pear (far off)', () => plant(pricklyPearGeometry('far'), '#f2f4ea')],
    ['barrel', 'Barrel cactus', () => plant(barrelCactusGeometry(), '#f2f4ea')],
    ['barrel.far', 'Barrel cactus (far off)', () => plant(barrelCactusGeometry('far'), '#f2f4ea')],
    ['drybush', 'Dry bush', () => plant(dryBushGeometry(), '#f2f4ea')],
    ['drybush.far', 'Dry bush (far off)', () => plant(dryBushGeometry('far'), '#f2f4ea')],
    ['drytuft', 'Tuft of dry grass', () => plant(dryTuftGeometry(), '#d6bd7c')],
    // It rolls about, so it is made round its middle.
    ['tumbleweed', 'Tumbleweed', () => plant(tumbleweedGeometry().translate(0, 0.55, 0))],
  ].map(([id, name, create]) => ({
    id: `nature.${id}`,
    name,
    group: 'Nature',
    create,
  })),
  // Every model made in Blender, as its file has it, and its far shape on its own.
  ...modelNames().flatMap(name => [
    { id: `file.${name}`, name: `${name} (model file)`, group: 'Model files', create: () => modelFile(name) },
    ...(model(name).far.length
      ? [
          {
            id: `file.${name}.far`,
            name: `${name} (model file, far off)`,
            group: 'Model files',
            create: () => modelFile(name, true),
          },
        ]
      : []),
  ]),
  ...(model('swatch')
    ? [
        {
          id: 'file.swatch.posed',
          name: 'swatch, its arm lifted and its wheels turned',
          group: 'Model files',
          create: () => posedSwatch(),
          animate: poseSwatch,
        },
        {
          id: 'file.swatch.parts',
          name: 'swatch parts in one mesh with parts built in code',
          group: 'Model files',
          create: swatchParts,
        },
      ]
    : []),
];
