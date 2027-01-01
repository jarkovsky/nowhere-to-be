// Which of the vehicles' models need not be fetched before the game can be played, heard from the game's own code
// when it is built (see scripts/world.mjs), as the places' are (see landmarkCensus in world/landmarks/index.js).
// A model comes after the first file, in a pack of its own (see world/placepacks.js), when all of this holds:
//
//   - It is a garage vehicle's or a kind of traffic's: `vehicleCensus` has every one of them made here and hears
//     which models each asks for.
//   - Whoever asked for it as the game's things were made could do without it for now: it was asked for inside
//     `ifHere` (see world/models.js). The car the game starts in is made outright, and so is the first kind of each
//     traveller on a road in sight of where the game starts (see metAtOnce in traffic.js), so theirs don't wait.
//   - No place built before the game can be played asks for it (see waitsForPlay), and nothing does as the code
//     is loaded.
//
// So it follows from the code, not from a list: a kind added to a road comes in that road's pack by itself, and
// whatever makes a vehicle outright at the start has its model there from the start. `atTheStart` makes what the
// game makes of vehicles as it starts, for that; something new that makes one there belongs in it, and either asks
// with `ifHere` and does without until the model has come, or is heard here asking outright.
import * as THREE from 'three';
import { createObstacleIndex } from '../core/collision.js';
import { DEFAULTS, VEHICLES } from '../core/journal.js';
import { createCargoWorld } from '../world/cargo.js';
import { createFerry } from '../world/ferry.js';
import { createFireWorld } from '../world/fires.js';
import { waitsForPlay } from '../world/landmarks/index.js';
import { hearModels, ifHere } from '../world/models.js';
import { createMudHole } from '../world/mudhole.js';
import { carPack, roadPack } from '../world/placepacks.js';
import { createPumps } from '../world/pumps.js';
import { STRANDED_KINDS, createStranded } from '../world/stranded.js';
import { createStuckLorries } from '../world/stucklorry.js';
import { createTowJobs } from '../world/towjobs.js';
import { createTrailers } from '../world/trailers.js';
import { createCar } from './car.js';
import { createFriends } from './friends.js';
import { AIR_AMBULANCE, VALLEY_RESCUE, createHelicopter } from './helicopter.js';
import { createPlanes } from './plane.js';
import { ROADS, createTraffic, createVehicle } from './traffic.js';

/** What `make()` asks for, by name, in order. Whoever was listening hears it too. */
function heardIn(make) {
  const names = new Set();
  const before = hearModels((name, spared) => {
    names.add(name);
    before?.(name, spared);
  });
  try {
    make();
  } finally {
    hearModels(before);
  }
  return [...names].sort();
}

const nothing = () => {};

/**
 * Makes what the game makes of vehicles as it starts, apart from the car and the traffic, as src/game.js does:
 * what any of it asks for outright is heard by whoever is listening (see hearModels), and is there from the start.
 */
function atTheStart() {
  const scene = new THREE.Scene();
  const obstacles = createObstacleIndex([]);
  createTrailers(scene, { callAnimals: nothing });
  createCargoWorld(scene, { sample: () => 0, onLand: nothing });
  for (const spec of [VALLEY_RESCUE, AIR_AMBULANCE]) createHelicopter(scene, spec);
  createPlanes(scene, []);
  createMudHole(scene, { obstacles, onToot: nothing });
  createStranded(scene, { onToot: nothing });
  // A driver in a ditch is in one of these, built when the car first comes by: they are made outright.
  for (const kind of STRANDED_KINDS) createVehicle(kind());
  createTowJobs(scene, { onToot: nothing, onDown: nothing, marks: [] });
  createFireWorld(scene, { marks: [] });
  createStuckLorries(scene, { onToot: nothing });
  createFerry(scene, { onHorn: nothing });
  createPumps(scene);
  createFriends(scene, { obstacles, vehicle: DEFAULTS.vehicle, color: DEFAULTS.color, onHorn: nothing });
}

/**
 * The models each garage vehicle asks for, by its id (`cars`), and those the traffic of each road does, by the
 * road's name (`roads`), in the order they are chosen from and driven on. What is asked for outright on the way is
 * heard by whoever is listening: the car the game starts in, the kinds met at once, and whatever else is made of
 * vehicles at the start without `ifHere`.
 */
export function vehicleCensus() {
  const cars = {};
  // The car as the game makes it, in the vehicle it starts in; each of the others is put on when it is chosen.
  const car = createCar();
  for (const id of VEHICLES) cars[id] = heardIn(() => ifHere(() => car.customize(DEFAULTS.color, [], id)));
  const roads = {};
  for (const [name, network] of Object.entries(ROADS)) {
    roads[name] = heardIn(() => {
      createTraffic(new THREE.Scene(), network);
      // And the kinds that take a later turn, which are made when their turn comes.
      for (const [kinds] of network.travellers) for (const kind of [kinds].flat()) ifHere(() => createVehicle(kind()));
    });
  }
  atTheStart();
  return { cars, roads };
}

/**
 * The vehicles' models that come after the first file, going by what was heard as the world was built: each by its
 * name, with the id of the pack it comes in. `vehicles` is what `vehicleCensus` gave, `census` the places (see
 * landmarkCensus) and `asked` every model that something asked for outright, outside the building of a place the
 * census knows. A garage vehicle's go in that vehicle's pack, the first to ask having it, and what is then left of
 * a road's traffic in that road's.
 */
export function vehiclesThatWait({ cars, roads }, census, asked = new Set()) {
  const there = new Set(asked);
  for (const [name, known] of Object.entries(census))
    if (!waitsForPlay(name, known)) for (const model of known.models ?? []) there.add(model);
  const waiting = {};
  const put = (models, pack) => {
    for (const model of models) if (!there.has(model)) waiting[model] ??= pack;
  };
  for (const [id, models] of Object.entries(cars)) put(models, carPack(id));
  for (const [name, models] of Object.entries(roads)) put(models, roadPack(name));
  return waiting;
}
