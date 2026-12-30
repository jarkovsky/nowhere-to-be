import * as THREE from 'three';
import { createFixedStep } from './core/clock.js';
import { angleDelta, clamp, damp, lerp } from './core/math.js';
import { createAudio } from './core/audio.js';
import { createChaseCamera } from './core/camera.js';
import { createRoofs } from './world/roofs.js';
import { createViews } from './core/views.js';
import { createObstacleIndex, penetration } from './core/collision.js';
import { stepDirt } from './core/dirt.js';
import { CRUISE_SPEEDS, rearSteerAngle, steerAngle } from './core/driving.js';
import { RESPONDERS, createJournal } from './core/journal.js';
import { baseOf, createParkUp, guided as guidedParked, stepParkUp } from './core/parkup.js';
import { carriedHeight, unsettle } from './core/chassis.js';
import { createRide, fitRide, placeRide, stepRide } from './core/ride.js';
import { settleWheels } from './core/suspension.js';
import { ballOf, clearBehind, easeDown, letGo as letGoOfTrailer, loaded, release } from './core/hitch.js';
import { createTrailerState, hangTrailer, holdsBack, swingOf } from './core/trailer.js';
import { createControls } from './input/controls.js';
import { createLook } from './input/look.js';
import { createTap } from './input/tap.js';
import { createTiltSteering } from './input/tilt.js';
import { createMapView } from './ui/map.js';
import {
  FIRE_MARKS,
  BASE_MARKS,
  HELP_PICTURES,
  JOB_MARKS,
  JOB_PICTURES,
  LORRY_MARKS,
  MAP_PLACES,
  SCRAPYARD_PICTURE,
  STRANDED_MARK,
  TOW_MARK,
  LOAD_PICTURES,
  TOW_PICTURES,
  WORKSHOP_MARK,
  WORKSHOP_PICTURE,
  createMapPicture,
} from './ui/mapart.js';
import { createMinimap } from './ui/minimap.js';
import { createVehiclePictures } from './ui/pictures.js';
import { createUI } from './ui/ui.js';
import { createScreen } from './ui/screen.js';
import { backInUse, rackHolds } from './vehicles/bikes.js';
import { createCar } from './vehicles/car.js';
import { createFriends } from './vehicles/friends.js';
import { FOOT, OUTER, RING, createTraffic } from './vehicles/traffic.js';
import { createTrain } from './vehicles/train.js';
import { createSoundscape } from './world/soundscape.js';
import { AIR_AMBULANCE, VALLEY_RESCUE, createHelicopter } from './vehicles/helicopter.js';
import { createPlanes } from './vehicles/plane.js';
import { arrivalAt, nearestWay } from './world/arrival.js';
import { createAtmosphere } from './world/atmosphere.js';
import { letGoOfShades, lettingGoOfShades, separateMeshKinds } from './world/build.js';
import { createDrivingWorld, gradeAhead, surfaceUnder } from './world/drivable.js';
import { buildLandmarksInSlices, insideTunnel, tunnelLight } from './world/landmarks/index.js';
import { OUTLINE, createFerry } from './world/ferry.js';
import { createPumps } from './world/pumps.js';
import { createMudHole } from './world/mudhole.js';
import { createStranded } from './world/stranded.js';
import { createStuckLorries } from './world/stucklorry.js';
import { createTowJobs } from './world/towjobs.js';
import { createFireWorld } from './world/fires.js';
import { BASES } from './world/bases.js';
import { createBaseBay } from './world/basebay.js';
import { addStallZone } from './world/stall.js';
import { createWinchWorld } from './world/winch.js';
import {
  CAMP,
  DEPOT,
  ROAD_HALF_WIDTH,
  SPAWN,
  onAirfield,
  inVallavikTunnel,
  onPaved,
  onDriveway,
  onForecourt,
  LOOKOUTS,
} from './world/layout.js';
import * as LAYOUT from './world/layout.js';
import { SHADOW_LAYER } from './world/scatter.js';
import { buildSceneryInSlices, trailPostSpots } from './world/scenery.js';
import { createSecrets } from './world/secrets.js';
import './world/shading.js';
import { castIntoView, giveDepthShadows } from './world/shadows.js';
import { FAR, SIGHT, hideLostInHaze, lookThroughHaze, showAgain } from './world/sight.js';
import { setTones } from './world/tones.js';
import { createSurfaces } from './world/surfaces.js';
import { setGrassShare } from './world/grass.js';
import { updateTrample } from './world/trample.js';
import { drivingHeight, onDeck, terrainHeight, waterDepth, waterLevel } from './world/terrain.js';
import { updateShown } from './world/matrices.js';
import { insideMountainMine } from './world/mineplan.js';
import { createWake } from './world/wake.js';
import { createWildlife } from './world/wildlife.js';
import { createFarLands } from './world/farbuild.js';
import { createLater } from './world/later.js';
import { createSender } from './world/sending.js';
import { createStops } from './world/stops.js';
import { createTrailers } from './world/trailers.js';
import { createCargoWorld } from './world/cargo.js';
import { createDiagnostics } from './ui/diagnostics.js';

const MAX_PIXEL_RATIO = 1.5;
/**
 * How far from the middle of the nearest road or track the edge of a load put down must be, in
 * metres: past the traffic, which drives 2.3 m out with up to 1.1 m either side of it.
 */
const CLEAR_OF_LANES = 3.6;
// Development builds, and builds made to be measured (`vite build --mode bench`, see scripts/bench.mjs),
// keep the hooks the tests and the measuring scripts drive the game by.
const HOOKS = import.meta.env.DEV || import.meta.env.MODE === 'bench';
// They can measure raw rendering cost with ?uncapped (no frame cap, fixed resolution), or play at
// the game's own pace with the resolution held where it is with ?steady, so two runs draw the same.
const UNCAPPED = HOOKS && new URLSearchParams(location.search).has('uncapped');
const STEADY = UNCAPPED || (HOOKS && new URLSearchParams(location.search).has('steady'));
/** How long each step of the driving is: one frame at the 60 a second the game is drawn at. */
const STEP = 1 / 60;
/** How long a first responder's blue lamps flash as it parks up at its base, and how soon the place toots back, in seconds. */
const LAST_FLASH = 2.8;
const TOOT_BACK = 1;

function readStorage() {
  try {
    return window.localStorage;
  } catch {
    return null; // Private browsing: progress lasts for the visit.
  }
}

/** What plain ground sounds like under the tyres: paved road, gravel road or dirt track, or open grass. */
function groundSound(x, z) {
  if (onDeck(x, z)) return 'grass';
  if (onPaved(x, z, ROAD_HALF_WIDTH + 0.6) || onAirfield(x, z) || onDriveway(x, z, 0.4) || onForecourt(x, z))
    return 'tarmac';
  if (inVallavikTunnel(x, z)) return 'tarmac';
  const ground = surfaceUnder(x, z);
  return ['road', 'gravel', 'track', 'rock', 'slab'].includes(ground) ? 'gravel' : 'grass';
}

function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  setTones(renderer);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Asking after every shader's mistakes makes the browser wait for each in turn, so only while developing.
  renderer.debug.checkShaderErrors = Boolean(import.meta.env?.DEV);
  return renderer;
}

function createLights(scene) {
  const ambient = new THREE.HemisphereLight('#eef5ee', '#788567', 1.8);
  const sun = new THREE.DirectionalLight('#fff0cc', 2.4);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 420 });
  sun.shadow.normalBias = 0.06;
  sun.shadow.bias = -0.0002;
  // The plain copies of trees that cast their shadows are on this layer (see scatter.js).
  sun.shadow.camera.layers.enable(SHADOW_LAYER);
  scene.add(ambient, sun, sun.target);
  return { ambient, sun };
}

/**
 * Builds the game. `stage(name)` is called, and waited for, as each stage of the building is done,
 * so the page can show how far it has got and the browser can have a turn between stages.
 */
export async function createGame(canvas, { stage = async () => {}, audio = null } = {}) {
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  // The scene itself never moves. Left to update, it would make the renderer work out again
  // where everything in it is every frame, even the scenery that is frozen in place.
  scene.matrixAutoUpdate = false;
  // And only what is shown is worked out, by the game rather than by the renderer (see draw).
  scene.matrixWorldAutoUpdate = false;
  scene.background = new THREE.Color('#dce5da');
  scene.fog = new THREE.FogExp2('#dce5da', 0.0016);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.5, FAR);
  // What the haze hides, left out of each frame while it is drawn (see hideLostInHaze in world/sight.js).
  const hazed = [];
  const { ambient, sun } = createLights(scene);
  giveDepthShadows(renderer, sun, 2048);
  castIntoView(renderer, sun);

  const journal = createJournal(readStorage());
  const sound = createAudio(audio);
  sound.setEnabled(journal.get().sound);
  sound.setMusic(journal.get().music);
  await stage('start');

  // --- World ------------------------------------------------------------------------

  const sender = createSender(renderer, camera);
  // The places far from the start, which are built once the game is under way (see world/later.js).
  const later = createLater((root, added, away) => builtLater(root, added, away));
  const scenery = await buildSceneryInSlices(scene, stage, later);
  await stage('scenery');
  const obstacles = [...scenery.obstacles];
  const landmarks = await buildLandmarksInSlices(scene, obstacles, stage, later);
  await stage('landmarks');
  // The lands out past the mountains, each built only as the car comes near it (see world/farbuild.js).
  const farLands = createFarLands(scene, {
    built: (root, added, land) => {
      builtLater(root, added);
      land.anchors?.forEach(winch.addAnchor);
    },
    sender,
    occluders: landmarks.occluders,
    roofs: landmarks.roofs,
    shelters: landmarks.shelters,
  });
  const atmosphere = createAtmosphere(scene, sun, ambient);
  const surfaces = createSurfaces(scene, sound, {
    cropAt: landmarks.cropAt,
    groundAt: (x, z) => (landmarks.tarmacAt(x, z) ? 'tarmac' : groundSound(x, z)),
  });
  const wading = createWake(scene);
  obstacles.push(...surfaces.obstacles);
  const traffic = createTraffic(scene);
  const ringTraffic = createTraffic(scene, RING);
  const outerTraffic = createTraffic(scene, { ...OUTER, works: landmarks.works });
  const footTraffic = createTraffic(scene, FOOT);
  const roads = [traffic, ringTraffic, outerTraffic, footTraffic];
  // The roads where nothing else needs to be waited for.
  const openRoads = roads.slice(1);
  const train = createTrain(scene, {
    onHorn: distance => sound.trainHorn(distance, train.colliders[0]?.x, train.colliders[0]?.z),
  });
  // What is heard working or passing near the car: the traffic, the trains and the machines.
  const soundscape = createSoundscape({
    roads,
    trains: [
      { kind: 'railbus', train },
      { kind: 'steam', train: landmarks.footline.train },
    ],
    fields: [() => landmarks.fields.colliders, () => landmarks.footFields.colliders],
    crews: [() => landmarks.crew.colliders, () => landmarks.plough.colliders],
  });
  const car = createCar();
  scene.add(car.root, car.towed);
  await stage('traffic');

  // The car as it drives: where it is and how it is going, and its body on its springs.
  const ride = createRide(journal.get().camp ? CAMP : SPAWN);
  const { state, chassis } = ride;

  let mode = 'title'; // 'title' | 'driving' | 'paused' | 'camping'
  // Set once everything is built; until then neither the button nor a key starts the game.
  let canPlay = false;
  let pausedFrom = 'driving';

  const pictures = createVehiclePictures(renderer, { onReady: () => ui.showPictures() });
  // The map's picture is only painted once the map or the minimap is first wanted.
  const mapPicture = createMapPicture();
  // A tap on a place on the map takes the car there.
  const mapView = createMapView(document.querySelector('[data-page="map"]'), mapPicture, state, place =>
    travelTo(place),
  );
  const minimap = createMinimap(document.getElementById('corner-map'), mapPicture, state);
  // The paper that covers the game while the car is moved, and fades away once it is there.
  const veil = document.createElement('div');
  veil.className = 'travel-veil';
  document.body.append(veil);
  // The page never zooms, and can fill the screen.
  const page = createScreen({ onChange: full => ui.setSwitch('fullscreen', full) });
  const ui = createUI({
    journal,
    pictures,
    on: {
      play,
      pause: () => pause(),
      resume,
      wake,
      unhitch: () => towJobs.letDown() || letGoOfTrailer(trailers.set),
      unload: () => putLoadDown(),
      beacon: toggleBlue,
      siren: toggleSiren,
      camp: stayTheNight,
      home: homeFromMenu,
      sound: toggleSound,
      music: toggleMusic,
      cruise: toggleCruise,
      cruiseSpeed: cycleCruiseSpeed,
      minimap: toggleMinimap,
      tilt: () => {
        controls.clear();
        if (tilt.getState().enabled || tilt.getState().pending) tilt.disable();
        else tilt.enable();
      },
      tiltReverse: toggleTiltReverse,
      fullscreen: () => page.toggleFull(),
      showroom: setShowroom,
      map: open => (open ? mapView.open() : mapView.close()),
      openMap: () => pause('map'),
      choose: patch => {
        journal.save(patch);
        applyChoices();
        needsRender = true;
      },
    },
  });

  await stage('interface');
  const wildlife = createWildlife(scene, { onCall: (kind, x, z) => sound.animal(kind, x, z) });
  // The trailers that stand about the map, to hitch and take somewhere.
  const trailers = createTrailers(scene, { callAnimals: wildlife.callAnimals });
  // The loads to be had about the map, the piles left about it and the pieces hopping between.
  const cargo = createCargoWorld(scene, { sample: (x, z) => drivingHeight(x, z), onLand: kind => landed(kind) });
  const secrets = createSecrets(scene, { onCall: (kind, x, z) => sound.animal(kind, x, z) });
  const helicopters = [VALLEY_RESCUE, AIR_AMBULANCE].map(spec => createHelicopter(scene, spec));
  const planes = createPlanes(scene, obstacles);
  await stage('animals');

  // Everything that moves and can be bumped into: the other travellers, the train and the crossing barriers.
  const moving = [];
  // What the traffic and the train wait for besides the car: its trailer, and friends coming along.
  const towed = [];
  // What the traffic on the trail waits for besides the car.
  const blockers = [];
  // The car as the long grass and the crops see it: where it is, how it is going and its wheels.
  const trampler = { x: 0, z: 0, y: 0, heading: 0, speed: 0, wheels: [] };
  // How wet the ground is, read once a frame.
  let wetness = 0;
  const world = createDrivingWorld(state, {
    obstacles: createObstacleIndex(obstacles),
    dynamic: moving,
    cropAt: landmarks.cropAt,
    paved: landmarks.tarmacAt,
    // Wet roads and tracks give a little less grip.
    // It doesn't rain under the mountain or in the mine: the ground in there is always dry.
    wetness: () => (inVallavikTunnel(state.x, state.z) || insideMountainMine(state.x, state.z) ? 0 : wetness),
  });
  // An emergency vehicle going round the car on the verge keeps clear of everything solid there,
  // and of the posts beside the trail.
  for (const road of roads) road.setObstacles(world.obstacles, trailPostSpots());
  // The surface under the car: up on the top of the rock fin and the arch once it has driven onto it.
  const surfaceHeight = world.height;
  const views = createViews(LOOKOUTS);
  // The view from a lookout, worked out once a frame in the loop; null when there is none.
  let lookoutWatch = null;
  const mudHole = createMudHole(scene, { obstacles: world.obstacles, onToot: (x, z) => sound.otherHorn(x, z) });
  const stranded = createStranded(scene, { onToot: (x, z) => sound.otherHorn(x, z) });
  // Broken-down and old vehicles standing about for the tow truck to take away on its wheel-lift.
  const towJobs = createTowJobs(scene, {
    onToot: (x, z) => sound.otherHorn(x, z),
    onDown: () => sound.bump(1.4),
    marks: JOB_MARKS,
  });
  // Fires for the fire engine to put out, burning only while it is driven (or, in development, while
  // any vehicle is put on fire duty).
  const fires = createFireWorld(scene, { marks: FIRE_MARKS });
  let fireDuty = false;
  const onFireDuty = () => fireDuty || journal.get().vehicle === 'fireengine';
  // Lorries stuck in the snow, for any car to pull out; one toots its air horn once it is out.
  const lorries = createStuckLorries(scene, { onToot: (x, z) => sound.horn(insideTunnel(x, z), 'air', x, z) });
  // A first responder parks up at its base: stopped in the ring at its bay.
  const parkUp = createParkUp(BASES);
  const baseBay = createBaseBay(scene, drivingHeight);
  // As it parks its blue lamps flash a last time, and the place toots back.
  const greeting = { flash: 0, toot: 0 };
  // Heading for any place where stopping makes something happen, the car is eased and drawn in.
  const stops = createStops(world.obstacles);
  const winch = createWinchWorld(scene, { camera });
  const ferry = createFerry(scene, { onHorn: (distance, blasts, x, z) => sound.shipHorn(distance, blasts, x, z) });
  const pumps = createPumps(scene);

  // Friends wait at the depot to come along for the ride.
  const friends = createFriends(scene, {
    obstacles: world.obstacles,
    vehicle: journal.get().vehicle,
    color: journal.get().color,
    onHorn: (kind, x, z) => (kind === 'air' ? sound.horn(insideTunnel(x, z), 'air', x, z) : sound.otherHorn(x, z)),
  });

  await stage('friends');
  const tilt = createTiltSteering(window, info => ui.setTilt(info));
  const controls = createControls({
    touchRoot: document.getElementById('touch-controls'),
    tilt,
    isDriving: () => mode === 'driving',
    onAction: handleAction,
  });
  // A record of what tilt and the screen's zoom did, shown with #debug on the address.
  const diagnostics = createDiagnostics({ tilt });

  // The camera keeps above the water as well as the ground.
  const aboveGround = (x, z) => Math.max(terrainHeight(x, z), waterLevel(x, z));
  const chase = createChaseCamera(camera, {
    occluders: landmarks.occluders,
    groundHeight: aboveGround,
    roofs: createRoofs(landmarks.roofs),
    obstacles,
  });
  // No rain or snow falls under the roofs either, nor under the porches and shelters.
  atmosphere.setRoofs(landmarks.roofs);
  atmosphere.setShelters(landmarks.shelters);

  // Drag to look around: on the scenery while driving, and beside the menu in the garage.
  const menu = document.getElementById('menu');
  const swing = {
    onDrag: (dx, dy) => chase.drag(dx, dy),
    onRelease: () => chase.release(),
    onZoom: amount => chase.zoom(amount),
  };
  createLook(canvas, { accepts: () => mode === 'driving', ...swing });
  // A tap on a friend at the depot asks it along.
  const tapRay = new THREE.Raycaster();
  const tapPoint = new THREE.Vector2();
  createTap(canvas, {
    accepts: () => mode === 'driving',
    onTap(x, y) {
      tapPoint.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
      tapRay.setFromCamera(tapPoint, camera);
      // A tap on a ringed tree starts the winch (or lets go of it), and one on a trailer hitches it or
      // lets it go; anywhere else it may be a friend asked along.
      if (winch.tap(tapRay.ray)) return;
      // A tap on a fire near the fire engine puts it out.
      if (fires.tap(tapRay.ray, state)) return;
      // A tap on the car on the tow truck's wheel-lift sets it down.
      if (towJobs.pick(tapRay.ray) && towJobs.letDown()) return;
      // A tap on a load on the car puts it down, and one on a stack or a pile nearby loads from it;
      // one on a trailer hitches it or lets it go. Whichever is nearer along the ray is what was tapped.
      const loadTapped = cargo.pick(tapRay, gatherCarriers());
      const trailerTapped = trailers.pick(tapRay);
      if (loadTapped && (!trailerTapped || loadTapped.distance <= trailerTapped.distance)) {
        if (cargo.tap(loadTapped, state, carriers)) return;
      } else if (trailerTapped) {
        if (trailers.tap(trailerTapped.entity, hitchPose(), { lorry: Boolean(car.spec.trailer) })) return;
      }
      friends.tap(tapRay.ray, state);
    },
  });
  createLook(menu, {
    accepts: event => {
      if (!showroom || event.target !== menu) return false;
      const box = menu.getBoundingClientRect();
      return event.clientX > box.right || event.clientY < box.top;
    },
    ...swing,
  });

  // --- Actions -------------------------------------------------------------------------

  /** Keyboard shortcuts. Returning true stops the browser's default for the key. */
  function handleAction(action, event) {
    if (action === 'konami') return unlockRainbow();
    if (mode === 'title') {
      if (action === 'start') play();
      return action === 'start';
    }
    if (mode === 'paused') {
      // The menu handles Escape itself (back, then close); P resumes directly.
      if (action === 'pause' && event?.code !== 'Escape') resume();
      return false;
    }
    if (action === 'pause') pause();
    if (action === 'horn') honk();
    if (action === 'sound') toggleSound();
    if (mode !== 'driving') return true;
    if (action === 'home') goHome();
    if (action === 'garage') pause('garage');
    if (action === 'cruise') toggleCruise();
    if (action === 'invite') friends.inviteNearest();
    if (action === 'winch') winch.press();
    if (action === 'unhitch' && !towJobs.letDown()) letGoOfTrailer(trailers.set);
    if (action === 'unload') putLoadDown();
    if (action === 'blue') toggleBlue();
    if (action === 'siren') toggleSiren();
    return true;
  }

  /** A first responder's blue lamps and its siren with them, on or off; other vehicles have none. */
  function toggleBlue() {
    if (mode !== 'driving' || !car.spec.blue) return;
    car.setBlue(!car.blue);
    sirenOn = car.blue;
    ui.setBeacon(true, car.blue, sirenOn);
  }

  /** The siren alone, quiet or back again, while the blue lamps go on flashing. */
  function toggleSiren() {
    if (mode !== 'driving' || !car.blue) return;
    sirenOn = !sirenOn;
    ui.setBeacon(true, true, sirenOn);
  }

  /** The first responder of the traffic nearest the car, for its siren: { kind, distance }, or null. */
  function passingSiren() {
    let near = null;
    for (const road of roads) {
      const other = road.emergency();
      if (!other) continue;
      const distance = Math.hypot(other.x - state.x, other.z - state.z);
      if (!near || distance < near.distance) near = { kind: other.kind, distance, x: other.x, z: other.z };
    }
    return near;
  }

  function toggleSound() {
    const on = !sound.isEnabled();
    sound.setEnabled(on);
    journal.save({ sound: on });
    ui.setSwitch('sound', on);
  }

  function toggleMusic() {
    const on = !sound.isMusicOn();
    sound.setMusic(on);
    journal.save({ music: on });
    ui.setSwitch('music', on);
  }

  function toggleCruise() {
    controls.cruise = !controls.cruise;
    ui.setSwitch('cruise', controls.cruise);
  }

  /**
   * Slow, medium, fast, and round again. It isn't saved: every visit starts slow, so a faster
   * speed left over from one player's game never carries into the next one's.
   */
  function cycleCruiseSpeed() {
    const at = CRUISE_SPEEDS.indexOf(controls.cruiseSpeed);
    controls.cruiseSpeed = CRUISE_SPEEDS[(at + 1) % CRUISE_SPEEDS.length];
    ui.setCruiseSpeed(CRUISE_SPEEDS.indexOf(controls.cruiseSpeed));
  }

  function toggleMinimap() {
    const on = !journal.get().minimap;
    journal.save({ minimap: on });
    ui.setSwitch('minimap', on);
    minimap.setVisible(on);
  }

  /** Leaning the screen back to reverse, while tilt steers. */
  function toggleTiltReverse() {
    const on = !journal.get().tiltReverse;
    journal.save({ tiltReverse: on });
    ui.setSwitch('tilt-reverse', on);
    tilt.setLeanBack(on);
  }

  // Played on a touch screen, and whether tilt steering has been switched on for the first game yet.
  let touchScreen = false;
  let tiltOffered = false;
  /** When the game was played, and for how long after that nothing far from the start is built, so the first moments of driving run smoothly. */
  let playedAt = -Infinity;
  const SETTLING = 2500;

  /** How many frames have gone by without building, while driving on a device slow to draw them (see buildLater). */
  let unbuilt = 0;
  /** How far ahead, in seconds, the car is taken to go on as it is going, for what is built first. */
  const LOOKING_AHEAD = 5;
  /** What was built is only made in the middle of a frame, at once, if the camera would be in it a moment later: this near, in metres. */
  const AT_ONCE = 120;
  /** And if the camera has gone further than this since the last frame, it was put somewhere else. */
  const PUT = 60;
  const lookedFrom = new THREE.Vector3(Infinity, 0, 0);

  /**
   * Builds the places far from the start that are still waiting, in the time left once a frame that
   * began at `began` is drawn, whichever is wanted soonest where the car is going first: a few
   * milliseconds a frame while driving, more when frames come half as often, as on the title, and
   * nothing for the first moments of driving. So building them never holds up a frame for long, in
   * any browser. On a device that takes more than 10 ms just to work out a frame, a slice is built
   * while driving only every fourth frame, so that its frames keep coming, though the places take
   * longer to be built. One that should be there already is given more of every frame, and is there
   * a little later than it should, rather than all in one frame that everybody sees.
   */
  function buildLater(began) {
    if (stowed.length) sendFor(camera.position.x, camera.position.z);
    sender.goOn();
    const spent = performance.now() - began;
    if (packing.length) return pack(hurried ? 30 : mode === 'driving' ? clamp(10 - spent, 1, 3) : 6);
    if (performance.now() < playedAt + SETTLING) return;
    if (!later.count() && !farLands.waiting(state.x, state.z)) return;
    const ahead = mode === 'driving' ? state.speed * LOOKING_AHEAD : 0;
    const [x, z] = [state.x - Math.sin(state.heading) * ahead, state.z - Math.cos(state.heading) * ahead];
    const rooms = [
      Math.min(later.room(state.x, state.z), later.room(x, z)),
      Math.min(farLands.room(state.x, state.z), farLands.room(x, z)),
    ];
    const due = Math.min(...rooms) < 0;
    if (mode === 'driving' && spent > 10 && ++unbuilt < (due ? 2 : 4)) return;
    unbuilt = 0;
    const driven = due ? clamp(12 - spent, 4, 8) : clamp(10 - spent, 2, 5);
    const budget = mode === 'driving' ? driven : clamp(26 - spent, 4, 16);
    if (rooms[1] < rooms[0] || !later.count()) farLands.step(state.x, state.z, budget);
    else later.step(x, z, budget);
  }

  /** Called every frame once the camera is where it will be: builds at once whatever it can't be without. */
  function buildAround({ x, z }) {
    // Put somewhere else, by the map or the menu, it sees all that is near there from the first frame on.
    const within = Math.hypot(x - lookedFrom.x, z - lookedFrom.z) > PUT ? undefined : AT_ONCE;
    lookedFrom.set(x, 0, z);
    if (later.count()) later.near(x, z, within);
    farLands.near(x, z, within);
  }

  /**
   * What is still to be done to the places built after the start, a slice at a time, first come first:
   * their shapes put in short (see lettingGoOfShades), and sent to the graphics card (see sending.js).
   */
  const packing = [];
  /** Does `budget` milliseconds' worth of it, or as much as may be sent in a frame. */
  function pack(budget) {
    const from = performance.now();
    while (packing.length && performance.now() - from < budget && (hurried || !sender.full())) {
      const { slices, done } = packing[0];
      if (!slices.next().done) continue;
      packing.shift();
      done();
    }
  }
  /** Resolves once `slices` have been gone through. */
  const packed = slices => new Promise(done => packing.push({ slices, done }));

  /** Whether what is built is wanted at once, and nobody is looking meanwhile (see warmed). */
  let hurried = false;
  /** The places that are built but have not been near nor in the picture yet: { root, away, send }. */
  const stowed = [];
  /** How near the camera comes to a place, in metres, before what it is drawn with is sent to the graphics card, whichever way it looks. */
  const SENT = 700;
  /**
   * Sends for the stowed places that the camera at (x, z) is near, or that would be in the picture now:
   * the whole world would fill a good part of a tablet's memory, and most of it is never driven to.
   */
  function sendFor(x, z) {
    for (let i = stowed.length - 1; i >= 0; i--) {
      const { root, away, send } = stowed[i];
      const place = landmarks.places[root.name];
      if (away(x, z) > (hurried ? SIGHT : SENT) && !(place ? place.awake : away(x, z) < SIGHT)) continue;
      stowed.splice(i, 1);
      send();
    }
  }

  /** The places built after the start whose shaders are still being compiled (see builtLater). */
  const warming = new Set();
  /** Resolves once they are all there to be drawn, or after two seconds at most, should the browser never say. */
  const warmed = () => {
    hurried = true;
    sendFor(state.x, state.z);
    pack(Infinity);
    return Promise.race([Promise.all(warming), new Promise(resolve => setTimeout(resolve, 2000))]).then(() => {
      hurried = false;
    });
  };
  /**
   * Puts a place built after the start into the game: what the car bumps into goes into the index
   * of obstacles, and a landmark is kept out of the picture until its shaders are compiled, side by
   * side where the browser allows, and all it is drawn with is on the graphics card, so that
   * drawing it for the first time never holds up a frame. `away(x, z)` is how far (x, z) is from it. A far
   * land gives none: it is let go of when the car is far off and sent again when it comes back, and sees
   * to that itself (see farbuild.js).
   */
  function builtLater(root, added, away = null) {
    if (added.length) world.obstacles.add(added);
    if (added.length) chase.addObstacles(added);
    if (!root) return;
    root.visible = false;
    const show = () => {
      root.visible = true;
    };
    const compiled = (away ? packed(lettingGoOfShades(root)) : Promise.resolve())
      .then(() => renderer.compileAsync(root, camera, scene))
      .then(() => packed(sender.meeting(root)))
      .catch(() => {})
      .then(() => {
        warming.delete(compiled);
        // Nobody sees how long the first frame takes behind the paper (see travelTo).
        if (!away) return show();
        if (hurried && away(state.x, state.z) < SIGHT) return packed(sender.sending(root, true)).then(show, show);
        return stowed.push({ root, away, send: () => packed(sender.sending(root)).then(show, show) });
      });
    warming.add(compiled);
  }

  function play() {
    if (!canPlay) return;
    playedAt = performance.now();
    // On a phone or a tablet, steering by tilting starts on with the first game. It asks for
    // the motion sensors here, from the tap on the play button, as the browser requires.
    if (touchScreen && !tiltOffered) tilt.enable();
    tiltOffered = true;
    sound.start();
    mode = 'driving';
    ui.startPlaying();
    minimap.setVisible(journal.get().minimap);
    chase.setMode('chase');
    controls.clear();
  }

  function pause(page = 'main') {
    if (mode !== 'driving' && mode !== 'camping') return;
    pausedFrom = mode;
    mode = 'paused';
    controls.clear();
    const nearCamp = Math.hypot(state.x - CAMP.x, state.z - CAMP.z) < 20;
    ui.openMenu({ nearCamp, camping: pausedFrom === 'camping' });
    if (page !== 'main') ui.openPage(page);
    needsRender = true;
  }

  function resume() {
    if (mode !== 'paused' || bound) return;
    // From a tap: wakes the sound if the device stopped it while the game was in the background.
    sound.start();
    ui.closeMenu();
    mode = pausedFrom;
    controls.clear();
  }

  function goHome() {
    moveCar(journal.get().camp ? CAMP : SPAWN);
    controls.clear();
    updateCarModel(0);
    chase.snap(carView(), cameraOptions());
  }

  /** Set while the car is to be taken somewhere and what that is made from is still on its way (see travelTo). */
  let bound = false;
  /** How long that is waited for, in ms, before the car is left where it is. */
  const PATIENCE = 15000;

  /**
   * A tap on a place on the map: the car is put on the road beside it, pointing the way on, and
   * the game goes on from there, even from a night at camp. A far land comes in a file of its own (see
   * world/landpacks.js), which is waited for behind the paper with the game standing still; if it can't be
   * had, the game goes on from where the car was.
   */
  function travelTo(place) {
    if (mode !== 'paused' || bound) return;
    // Covered with paper first, so the menu going away and the car being moved are not seen.
    veil.classList.add('on');
    ui.closeMenu();
    const arrival = arrivalAt(place);
    const fetching = farLands.fetch(arrival.x, arrival.z);
    if (!fetching) return arriveAt(arrival);
    bound = true;
    Promise.race([fetching, new Promise(resolve => setTimeout(resolve, PATIENCE, false))]).then(here => {
      bound = false;
      if (here) return arriveAt(arrival);
      resume();
      veil.classList.remove('on');
    });
  }

  /**
   * Puts the car where it was to be taken, behind the paper. Whatever has hold of it lets go (the
   * tractor's rope, the traveller's, the ferry), and friends following catch up.
   */
  function arriveAt(arrival) {
    if (pausedFrom === 'camping') leaveCamp();
    mode = 'driving';
    // Whatever far from the start is still to be built is built first, so it is all there on arrival.
    later.all(arrival.x, arrival.z);
    farLands.near(arrival.x, arrival.z);
    moveCar(arrival);
    friends.moved();
    controls.clear();
    updateCarModel(0);
    chase.snap(carView(), cameraOptions());
    needsRender = true;
    // Two frames on, so that the paper is on before it starts to fade, and once what was just built
    // can be drawn.
    warmed().then(() =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          veil.classList.remove('on');
        }),
      ),
    );
  }

  /** The menu's home button: back to the start, driving, even from a night at camp. */
  function homeFromMenu() {
    if (mode !== 'paused' || bound) return;
    ui.closeMenu();
    if (pausedFrom === 'camping') leaveCamp();
    mode = 'driving';
    goHome();
  }

  function stayTheNight() {
    if (Math.hypot(state.x - CAMP.x, state.z - CAMP.z) > 20) return;
    moveCar(CAMP);
    updateCarModel(0);
    journal.save({ camp: true });
    atmosphere.setPreset('night');
    ui.closeMenu();
    mode = 'camping';
    chase.setMode('camp');
    ui.setCamping(true);
  }

  function wake() {
    mode = 'driving';
    leaveCamp();
    controls.clear();
  }

  function leaveCamp() {
    atmosphere.wakeUp();
    ui.setCamping(false);
    chase.setMode('chase');
  }

  let lastHonk = -1;
  function honk() {
    if (clock - lastHonk < 0.5) return;
    lastHonk = clock;
    // While the siren sounds, the horn changes its tone for a few seconds instead.
    if (!sound.sirenHorn()) sound.horn(insideTunnel(state.x, state.z), car.spec.voice?.horn);
    // Pop-up lamps flip up and back down with it.
    car.wink();
    wildlife.hearHorn(state.x, state.z);
    secrets.hearHorn(state.x, state.z);
    for (const road of roads) road.answerHonk(state.x, state.z, (x, z) => sound.otherHorn(x, z));
    train.answerHonk(state);
    landmarks.footline.answerHonk(state);
    for (const helicopter of helicopters) helicopter.hearHorn(state);
    landmarks.hearHorn(state.x, state.z);
    ferry.hearHorn(state.x, state.z);
    planes.hearHorn(state);
    friends.hearHorn();
  }

  function unlockRainbow() {
    if (journal.get().rainbow) return;
    journal.save({ rainbow: true, color: 'rainbow' });
    applyChoices();
    ui.toast({ title: 'Rainbow paint', detail: 'Unlocked. Find it under Car in the menu.' });
  }

  /** The vehicle the player drives, and whether its siren sounds while its blue lamps flash. */
  let driven = null;
  let sirenOn = false;
  function applyChoices() {
    const { color, decorations, vehicle } = journal.get();
    // Another vehicle can't keep a trailer that was hitched to the last one: it stays where it hangs.
    if (towing && vehicle !== towedBy) letGo();
    // A load on its way on or off lands at once.
    cargo.settle();
    // A first responder chosen again starts with its blue lamps off.
    if (vehicle !== driven) car.setBlue(false);
    driven = vehicle;
    car.customize(color, decorations, vehicle);
    // A vehicle without a wheel-lift leaves the car that was on the tow truck's where it is.
    if (!car.spec.lift) towJobs.leave();
    ui.setBeacon(Boolean(car.spec.blue), car.blue, sirenOn);
    fitRide(ride, vehicle, car.spec.wheels, car.size, car.plan);
    hasTent = decorations.includes('tent');
    sound.setEngine(car.spec.voice?.engine, car.spec.voice?.diesel, car.spec.voice?.set);
    friends.choose(vehicle, color);
    // The same vehicle, in new paint, keeps its trailer's weight to pull.
    if (towing) {
      car.trailer = towing.model;
      unloaded = state.handling;
      loadedHandling = loaded(unloaded);
      state.handling = loadedHandling;
    }
    trailer.ready = false;
    if (car.trailer) placeTrailer();
  }

  // --- Roof tent -----------------------------------------------------------------------

  // It folds away while the car is moving and opens once it has stood still for a moment.
  let hasTent = false;
  let tentOpen = 0;
  let parkedFor = 0;
  function updateTent(dt, night) {
    if (!hasTent) return;
    const target = mode !== 'driving' || parkedFor > 2.5 ? 1 : 0;
    tentOpen = target ? Math.min(1, tentOpen + dt * 0.6) : Math.max(0, tentOpen - dt * 1.6);
    car.setTent(tentOpen, night);
  }

  // --- Garage view -------------------------------------------------------------------------

  let showroom = false;
  function setShowroom(on) {
    showroom = on;
    chase.setMode(on ? 'showroom' : pausedFrom === 'camping' ? 'camp' : 'chase');
    frameShowroom();
    needsRender = true;
  }

  /** Centres the car in the part of the screen the menu doesn't cover. */
  function frameShowroom() {
    if (!showroom) {
      camera.clearViewOffset();
      return;
    }
    const panel = menu.getBoundingClientRect();
    const beside = panel.right < innerWidth * 0.75;
    const cx = beside ? (panel.right + innerWidth) / 2 : innerWidth / 2;
    const cy = beside ? innerHeight / 2 : panel.top / 2;
    camera.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - cx, innerHeight / 2 - cy, innerWidth, innerHeight);
  }

  // --- Car model -------------------------------------------------------------------------

  // The driving is worked out in steps of a fixed length (see core/clock.js). The car is drawn,
  // and the camera follows it, between where it was before the last step and where it is now,
  // as far on as the time left over: smooth whether or not the frames line up with the steps.
  const steps = createFixedStep(STEP);
  const before = { x: state.x, z: state.z, heading: state.heading, speed: 0, ...chassisPose() };
  const after = { ...before };
  const drawn = { x: 0, z: 0, heading: 0, speed: 0, height: 0, pitch: 0, roll: 0, ground: 0 };
  /**
   * Where the body is on its springs, and how high the camera takes the car to be: the ground
   * under it, or the car itself while it is in the air.
   */
  function chassisPose() {
    const { height, pitch, roll } = chassis;
    return { height, pitch, roll, ground: carriedHeight(chassis, state.handling) };
  }
  /**
   * Where the car is drawn. Moved since the last step (a jump home, to camp or to the depot, or
   * pulled on the tractor's rope), it is drawn just where it is.
   */
  function shown() {
    const moved = state.x !== after.x || state.z !== after.z || state.heading !== after.heading;
    const t = moved ? 1 : steps.alpha;
    drawn.x = lerp(before.x, state.x, t);
    drawn.z = lerp(before.z, state.z, t);
    drawn.heading = before.heading + angleDelta(before.heading, state.heading) * t;
    drawn.speed = lerp(before.speed, state.speed, t);
    for (const key of ['height', 'pitch', 'roll', 'ground']) drawn[key] = lerp(before[key], after[key], t);
    return drawn;
  }

  /** Draws the car where it is. With no time gone by (`dt` 0), as after a jump, its body starts at rest. */
  function updateCarModel(dt) {
    if (!dt) {
      // Put somewhere new, it stands on the ground there, its body at rest. Driving, the springs
      // say how high it is.
      state.y = drivingHeight(state.x, state.z, state.y);
      unsettle(chassis);
      stepRide(ride, {}, STEP, world, { held: true });
      Object.assign(before, chassisPose());
      Object.assign(after, chassisPose());
    }
    const { x, z, heading, height, pitch, roll } = shown();
    car.root.position.set(x, height, z);
    car.root.rotation.order = 'YXZ';
    car.root.rotation.set(pitch, heading, roll);
    // In deep water the body also rides up a little on its springs and rocks.
    car.body.position.y = wading.float.lift;
    car.body.rotation.set(wading.float.pitch, 0, wading.float.roll);

    const wheelAngle = steerAngle(state.steering, state.speed, state.handling);
    // A vehicle whose back wheels steer turns its last axle.
    const backAngle = rearSteerAngle(wheelAngle, state.speed, state.handling);
    const last = Math.max(...car.spec.wheels.map(wheel => wheel.z));
    for (const wheel of car.wheels) {
      wheel.pivot.rotation.y = wheel.front ? wheelAngle : wheel.pivot.position.z === last ? backAngle : 0;
      // In the mud hole the wheels can spin faster than the car goes.
      wheel.spin.rotation.x -= ((state.speed + mudHole.slip + winch.slip + lorries.slip) * dt) / wheel.radius;
    }
    settleWheels(car, surfaceHeight, state.handling.travel);
    // Sunk into the mud, wheels and all.
    car.root.position.y -= mudHole.sink + winch.sink;
    car.root.updateMatrixWorld();
    if (car.trailer) placeTrailer();
  }

  // --- The lorry's trailer, and the ones the other vehicles tow --------------------------------

  const lorryTrailer = createTrailerState();
  /** The state of whichever trailer is on the car: the lorry's own, or the one a vehicle has hitched. */
  let trailer = lorryTrailer;
  const hitch = new THREE.Vector3();
  const point = new THREE.Vector3();
  /** The trailer hitched to the car (see world/trailers.js), the vehicle it is hitched to, and the car's handling before and with it. */
  let towing = null;
  let towedBy = null;
  let unloaded = null;
  let loadedHandling = null;

  /** Hangs the trailer from the car's hitch, lets it follow on behind and rests its wheels on the ground. */
  function placeTrailer() {
    const args = {
      car,
      trailer,
      hitch,
      point,
      obstacles: world.obstacles,
      level: state.y,
      climb: state.handling.climb,
    };
    if (towing) trailers.hang(args, state.heading, state.speed, surfaceHeight);
    else hangTrailer(args, state.heading, state.speed, surfaceHeight);
  }

  /** Whether the trailer on the car holds it back from backing from `from` to `to` (see holdsBack). */
  function trailerHolds(from, to) {
    // A car on the tow truck's wheel-lift holds it back as a trailer does.
    const lifted = towJobs.lifted();
    if (lifted) {
      return holdsBack(lifted.hitch, from, to, {
        back: car.spec.lift.cradle[1] + lifted.reach,
        length: lifted.length,
        obstacles: world.obstacles,
        level: state.y,
        climb: state.handling.climb,
        sides: lifted.sides,
        sample: surfaceHeight,
      });
    }
    if (!car.trailer || (towing && towing.link < 1)) return false;
    const { spec } = car.trailer;
    return holdsBack(trailer, from, to, {
      back: spec.hitch[2],
      length: spec.axle,
      obstacles: world.obstacles,
      level: state.y,
      climb: state.handling.climb,
      sides: spec.sides,
      sample: surfaceHeight,
    });
  }

  /** Whether the bikes on the car's carrier hold it back from backing from `from` to `to`, as a trailer does (see rackHolds). */
  const bikesHold = (from, to) =>
    rackHolds(car.rack, from, to, { obstacles: world.obstacles, level: state.y, climb: state.handling.climb });

  /**
   * Whether something is on the car's tow ball or tied on at its back, or is about to be, so that
   * the bikes on its carrier make room (see backInUse).
   */
  const backBusy = () =>
    backInUse({
      ball: ballOf(state, car.mounts.hitch[2]),
      heading: state.heading,
      towing: Boolean(car.trailer),
      roped: stranded.getState().rope === true || lorries.roped() || mudHole.getState().behind,
      trailers: trailers.set.entities,
    });

  /** The car as the trailers see it: where it is and how it goes, and how far behind it its tow ball is. */
  const hitchPose = () => ({
    x: state.x,
    z: state.z,
    heading: state.heading,
    speed: state.speed,
    back: car.mounts.hitch[2],
  });

  /** Whether something holds the car still, or takes it along. */
  const carHeld = () =>
    Boolean(parkUp.parked) ||
    pumps.holding() ||
    cargo.holding() ||
    towJobs.holding() ||
    fires.holding() ||
    mudHole.holding() ||
    ferry.holding() ||
    winch.holding();

  /** What would have the car stop just now, for the help in world/stops.js. */
  const stopSets = () => ({
    trailers: trailers.set,
    back: car.mounts.hitch[2],
    lorry: Boolean(car.spec.trailer) || towJobs.busy(),
    cargo: cargo.set,
    carriers: gatherCarriers(),
    jobs: towJobs.set,
    tow: stranded.workshop.shown ? stranded.workshop : null,
    fires: fires.set,
    pumps: pumps.pumps,
    park: parkUp,
    vehicle: driven,
    deck: ferry.deck(),
    length: car.trailer ? car.trailer.spec.length : towJobs.lifted() ? 5 : 0,
  });

  /** What else stands about that the help steers clear of. */
  const solidsAbout = [];
  function standingSolids() {
    solidsAbout.length = 0;
    solidsAbout.push(...trailers.colliders, ...cargo.colliders, ...towJobs.colliders, ...stranded.colliders);
    solidsAbout.push(...fires.colliders);
    return solidsAbout;
  }

  /** The driver's `input` no faster on cruise than a trailer or a load being let go allows, so that cruise doesn't push against it. */
  function paced(input) {
    const cap = Math.min(trailers.set.cap, cargo.cap);
    if (cap === Infinity || !input.cruise) return input;
    return { ...input, cruiseSpeed: Math.min(input.cruiseSpeed ?? Infinity, cap) };
  }

  /** Parked up at a base, the camera turns to where the place answers from. */
  function baseWatch() {
    const door = parkUp.parked?.door;
    return door ? { ...door, zoom: 1.05, pitch: 0.04, toward: 0.4, ease: 1.3 } : null;
  }

  /** Takes up or puts down the trailer the trailers say the car has on its ball. */
  function syncTow() {
    const entity = trailers.towing;
    if (entity === towing) return;
    if (towing) letGo();
    if (!entity) return;
    towing = entity;
    towedBy = journal.get().vehicle;
    car.trailer = entity.model;
    trailer = entity.state;
    unloaded = state.handling;
    loadedHandling = loaded(unloaded);
    state.handling = loadedHandling;
  }

  /** The trailer's button shows while one is on the ball, until it has been asked to let go. */
  let unhitchShown = null;
  function showUnhitch() {
    // The car on the tow truck's wheel-lift has the button too, with its own picture.
    const lifted = towJobs.lifted();
    const kind = lifted
      ? towJobs.set.letting
        ? null
        : `job-${lifted.heavy ? 'heavy' : lifted.kind}`
      : towing && towing.link >= 1 && !trailers.set.letting
        ? towing.kind
        : null;
    if (kind === unhitchShown) return;
    unhitchShown = kind;
    if (lifted) {
      const picture = JOB_PICTURES[lifted.heavy ? 'heavy' : lifted.kind];
      ui.setUnhitch(kind ? picture : null, lifted.heavy ? 'Set it down here' : 'Set the car down here');
    } else ui.setUnhitch(kind ? TOW_PICTURES[kind] : null);
  }

  /** The map shows where the trailer on the car is to go. */
  function markDestination() {
    const place = trailers.set.mark;
    TOW_MARK.shown = Boolean(place);
    if (place) Object.assign(TOW_MARK, TOW_PICTURES[place.entity.kind], { x: place.x, z: place.z });
  }

  // --- Loads -------------------------------------------------------------------------------

  /**
   * What the car carries loads on just now (see core/cargo.js): the bed of a pickup or the deck of
   * a flatbed, and the deck of the trailer on its ball, each with where its middle is.
   */
  const carriers = [];
  const middle = new THREE.Vector3();
  function placeOf(spot, heading, half) {
    spot.group.getWorldPosition(middle);
    return { x: middle.x, z: middle.z, heading, half };
  }
  function gatherCarriers() {
    carriers.length = 0;
    const bed = cargo.bedFor(journal.get().vehicle, car.spec.bed);
    if (bed && car.load) {
      bed.spot = car.load;
      bed.place = placeOf(car.load, state.heading, car.size.half);
      carriers.push(bed);
    }
    if (towing?.area && towing.link >= 1 && !trailers.set.letting) {
      towing.spot = towing.model.load;
      towing.place = placeOf(towing.model.load, trailer.heading, towing.model.spec.half);
      carriers.push(towing);
    }
    return carriers;
  }

  /**
   * Whether a pile `radius` across could lie at (x, z): not in anything solid or anything moving,
   * not in water, on a slope or in the middle of a road or track, and not on another pile.
   */
  function roomForPile(x, z, radius) {
    for (const obstacle of world.obstacles.near(x, z, radius)) {
      if (obstacle.climb === undefined && penetration(x, z, radius, obstacle)) return false;
    }
    for (const other of moving) if (penetration(x, z, radius, other)) return false;
    if (waterDepth(x, z) > 0.05 || onDeck(x, z)) return false;
    const rise = Math.max(
      Math.abs(drivingHeight(x + radius, z) - drivingHeight(x - radius, z)),
      Math.abs(drivingHeight(x, z + radius) - drivingHeight(x, z - radius)),
    );
    if (rise > radius * 0.5) return false;
    // Off the road, past where the traffic in either lane reaches.
    return nearestWay(x, z).distance - radius > CLEAR_OF_LANES;
  }

  /** The load's button or `L`: the car's load is put down beside it, or the button shakes its head. */
  function putLoadDown() {
    if (mode !== 'driving') return;
    cargo.unload(gatherCarriers());
  }

  /** A thud as each piece lands: a loose load's shovelfuls land softly. */
  function landed(kind) {
    const weight =
      { stone: 2.6, logs: 2.2, digger: 5.6, planks: 1.8, sacks: 2, hay: 1.2, apples: 1.1, rocks: 1.6, snow: 0.35 }[
        kind
      ] ?? 0.7;
    sound.bump(weight);
  }

  /** The load's button shows while the car carries a load, with its picture, until it has been asked to put it down. */
  let unloadShown = null;
  function showUnload() {
    const kind = cargo.nextUnload(carriers);
    if (kind === unloadShown) return;
    unloadShown = kind;
    ui.setUnload(kind ? LOAD_PICTURES[kind] : null);
  }

  /** The car stops carrying its trailer, which stays where it is. */
  function letGo() {
    if (state.handling === loadedHandling) state.handling = unloaded;
    towing = towedBy = loadedHandling = null;
    car.trailer = null;
    trailer = lorryTrailer;
    release(trailers.set);
  }

  /**
   * Puts the car at `pose` ({ x, z, heading }), standing still, and its trailer, if it has one,
   * straight behind it, unless that would be in something solid or deep water: then it is
   * left where it stood.
   */
  function moveCar(pose) {
    if (towing) {
      const { spec } = towing.model;
      const clear = clearBehind(pose, car.mounts.hitch[2], spec.sides, {
        solid: world.obstacles,
        wet: (x, z) => waterDepth(x, z) > 0.4 && !onDeck(x, z),
      });
      if (!clear) letGo();
    }
    cargo.settle();
    stops.clear();
    placeRide(ride, pose);
    trailer.ready = false;
  }

  /** The corners of the car's outline and its trailer's, for the ferry to tell when it is all aboard. */
  const corners = Array.from({ length: 8 }, () => ({ x: 0, z: 0 }));
  function footprint() {
    const { front, half } = car.size;
    // The bikes on the carrier, if they are out behind it, count as the car.
    const back = Math.max(car.size.back, car.rack?.back ?? 0);
    const sin = Math.sin(state.heading);
    const cos = Math.cos(state.heading);
    let n = 0;
    const put = (x, z, along, side, s, c) =>
      Object.assign(corners[n++], { x: x - s * along + c * side, z: z - c * along - s * side });
    for (const along of [front, -back]) for (const side of [-half, half]) put(state.x, state.z, along, side, sin, cos);
    const lifted = towJobs.lifted();
    if (lifted) {
      // The far end of the car on the tow truck's wheel-lift, behind the lift.
      const { hitch: at, sides } = lifted;
      const far = sides.along.at(-1) + sides.radius;
      const [ts, tc] = [Math.sin(at.heading), Math.cos(at.heading)];
      for (const side of [-sides.radius, sides.radius]) put(at.x, at.z, -far, side, ts, tc);
    } else if (car.trailer && trailer.ready) {
      // The back of the trailer, behind its hitch.
      const ts = Math.sin(trailer.heading);
      const tc = Math.cos(trailer.heading);
      const { length = 8.8, half = 1.27 } = car.trailer.spec;
      for (const side of [-half, half]) put(trailer.x, trailer.z, -length, side, ts, tc);
    }
    return corners.slice(0, n);
  }

  /** Points along the trailer, for the other traffic and the train to stop short of. */
  function trailerPoints() {
    if (!car.trailer) return [];
    return (car.trailer.spec.points ?? [3, 7]).map(d => ({
      x: trailer.x + Math.sin(trailer.heading) * d,
      z: trailer.z + Math.cos(trailer.heading) * d,
    }));
  }

  /** How steeply the ground climbs over the next stretch the car is heading for (negative downhill). */
  const climbAhead = () => gradeAhead(state.x, state.z, state.y, state.heading, 12 * (car.spec.camera ?? 1));

  const carView = () => {
    const at = shown();
    return {
      x: at.x,
      // The ground under it rather than the body, so the camera doesn't bob with the springs.
      y: at.ground,
      z: at.z,
      heading: at.heading,
      speed: state.speed,
      // Aboard a ferry the deck is level, whatever lies beyond its ends.
      grade: ferry.aboard() || ferry.holding() ? 0 : climbAhead(),
      // A car on tow behind it is given room in the frame, and a bus or a lorry on the lift more.
      scale:
        (car.spec.camera ?? 1) * (towJobs.lifted()?.heavy ? 1.45 : stranded.towing() || towJobs.lifted() ? 1.3 : 1),
      turn: ferry.holding() ? 0 : friends.lookBack(),
    };
  };
  // Read when the window changes: asking a page for its size can make it lay itself out again.
  let compact = innerWidth < 700 || innerHeight > innerWidth;
  const cameraOptions = () => ({
    compact,
    intro: introShot,
    camp: campShot,
    shot: debugShot,
    watch: mudHole.watch() ?? ferry.watch(state) ?? lorries.watch(state) ?? baseWatch() ?? lookoutWatch,
    // Aboard a ferry the view stays where it was dragged to, until the car drives on; the camera
    // keeps out of the ferry's sides and wheelhouse, and comes in under its lifted bow visor.
    hold: ferry.holding() || (ferry.aboard() && Math.abs(state.speed) < 0.3),
    blocks: ferry.blocks(state.x, state.z),
    lids: ferry.lids(state.x, state.z),
  });

  // --- Camera framing for the title screen and the night at camp -----------------------

  const introShot = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  const debugShot = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  function updateIntroShot(time) {
    // A slow sway around a view over the car, the meadow and the far side of the valley.
    const y = terrainHeight(state.x, state.z);
    const portrait = innerHeight > innerWidth;
    const target = portrait ? { x: state.x - 8, z: state.z - 30 } : { x: state.x + 10, z: state.z - 46 };
    const angle = Math.atan2(-34 - 10, 38 + 46) + Math.sin(time * 0.06) * 0.12;
    const distance = Math.hypot(44, 84);
    introShot.position.set(target.x + Math.sin(angle) * distance, y + 21, target.z + Math.cos(angle) * distance);
    introShot.target.set(target.x, y + 5, target.z);
  }
  const campShot = (() => {
    const cos = Math.cos(CAMP.heading);
    const sin = Math.sin(CAMP.heading);
    const local = (lx, lz) => ({ x: CAMP.x + lx * cos + lz * sin, z: CAMP.z - lx * sin + lz * cos });
    // From beside the tent: the fire in the middle, the car behind, the lake beyond.
    const eye = local(-20, -2);
    const target = local(-2, -8);
    return {
      position: new THREE.Vector3(eye.x, terrainHeight(eye.x, eye.z) + 4.5, eye.z),
      target: new THREE.Vector3(target.x, terrainHeight(target.x, target.z) + 1.2, target.z),
    };
  })();

  // --- Rendering and performance ---------------------------------------------------------

  let pixelRatio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
  let needsRender = true;
  /** Draws the frame as `eye` sees it, everything shown where it stands now. */
  function draw(eye = camera) {
    updateShown(scene);
    renderer.render(scene, eye);
  }
  /** Fills in the world as `eye` sees it, while it stands still. */
  function lookAround(eye = camera) {
    scenery.update(0, eye, sun);
    landmarks.show(eye);
    farLands.update(0, eye, sun, { player: state, night: 1 - atmosphere.getState().day });
  }
  function resize() {
    compact = innerWidth < 700 || innerHeight > innerWidth;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = compact ? 62 : 50;
    camera.updateProjectionMatrix();
    frameShowroom();
    needsRender = true;
  }
  window.addEventListener('resize', resize);

  // Drop the resolution if frames are consistently slower than the frame cap allows, and
  // raise it again when they recover. Only while driving: the title screen and the night
  // at camp run at a deliberately lower rate, which must not be mistaken for slowness
  // (resizing the canvas there made the title screen flicker).
  // A resolution that has proved too much is only tried again after a while, and each time it
  // proves so again after twice as long, so the picture doesn't keep changing sharpness.
  // The meadows' grass is thinned with each step down and filled in again with each step up, as
  // drawing fewer dots does nothing for what its blades cost.
  const perf = { average: 16, slow: 0, fast: 0, wait: 8 };
  function adaptResolution(frameMs, dt, targetFps) {
    if (targetFps < 60) {
      Object.assign(perf, { average: 1000 / targetFps, slow: 0, fast: 0 });
      return;
    }
    const budget = 1000 / targetFps;
    perf.average += (frameMs - perf.average) * 0.05;
    perf.slow = perf.average > budget * 1.45 ? perf.slow + dt : 0;
    perf.fast = perf.average < budget * 1.1 ? perf.fast + dt : 0;
    const best = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
    if (perf.slow > 2 && pixelRatio > 0.75) {
      pixelRatio = Math.max(0.75, pixelRatio - 0.25);
      perf.slow = 0;
      perf.wait = Math.min(600, perf.wait * 2);
      setGrassShare(Math.ceil((best - pixelRatio) / 0.25));
      resize();
    } else if (perf.fast > perf.wait && pixelRatio < best) {
      pixelRatio = Math.min(best, pixelRatio + 0.25);
      perf.fast = 0;
      setGrassShare(Math.ceil((best - pixelRatio) / 0.25));
      resize();
    }
  }

  // While driving, a view that has stood still for a few seconds with nobody touching anything is
  // drawn at half the rate, which saves half of what it costs. It is back at the first touch.
  const RESTING = 4;
  const rest = { seconds: 0, eye: new THREE.Vector3(), facing: new THREE.Quaternion() };
  const stir = () => (rest.seconds = 0);
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel'])
    window.addEventListener(type, stir, { capture: true, passive: true });
  /** Called once the camera has been placed for a frame. */
  function watchForRest(dt) {
    const { eye, facing } = rest;
    rest.seconds += dt;
    if (eye.distanceTo(camera.position) < 0.002 && Math.abs(facing.dot(camera.quaternion)) > 1 - 1e-7) return;
    stir();
    eye.copy(camera.position);
    facing.copy(camera.quaternion);
  }

  document.addEventListener('visibilitychange', () => {
    controls.clear();
    if (document.hidden) {
      tilt.suspend();
      pause();
      // No frames are drawn in a hidden page, so the sound is told now: the music stops with it.
      sound.update({ speed: 0, engineOn: false, active: false, rain: 0 });
    }
  });
  window.addEventListener('blur', () => controls.clear());
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    document.getElementById('error').hidden = false;
  });

  let lastFrame = 0;
  let clock = 0;
  let dirt = 0;
  let wasBraking = false;
  let wasReversing = false;
  // How fast the speed has been changing lately, smoothed: negative while slowing.
  let slowing = 0;
  let lastSpeed = 0;
  let throttle = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const frameMs = now - lastFrame;
    // 60 fps is plenty; idle scenes run at 30. High refresh screens skip frames.
    const targetFps = mode === 'driving' && rest.seconds < RESTING ? 60 : 30;
    if (!UNCAPPED && frameMs < 1000 / targetFps - 4) return;
    lastFrame = now;
    const dt = Math.min(frameMs / 1000, 0.05);

    if (mode === 'paused') {
      // The garage's pictures are drawn one a frame while the game stands still. Drawing
      // one clears the mud, which all the cars share, so the car's own is put back.
      if (pictures.drawNext()) car.setMud(dirt);
      if (showroom) {
        car.animate(now / 1000);
        updateTent(dt, 1 - atmosphere.getState().day);
        chase.update(dt, carView(), cameraOptions());
        lookAround();
        draw();
      } else if (needsRender) {
        // The window may have changed its shape, and what is in view with it.
        lookAround();
        draw();
      }
      needsRender = false;
      // Paused, the world stands still: no rotors carrying on at their last level.
      sound.update({
        speed: 0,
        engineOn: false,
        active: !document.hidden,
        rain: 0,
        x: state.x,
        z: state.z,
        day: atmosphere.getState().day,
      });
      sound.rotor(0, 0);
      buildLater(now);
      return;
    }
    clock += dt;
    const driving = mode === 'driving';
    tilt.update(dt, driving);
    // The ferry sails before the car is driven, so a car aboard goes along with it this frame.
    ferry.update(dt, {
      player: driving ? state : null,
      corners: driving ? footprint() : [],
      others: driving ? friends.outlines(OUTLINE) : [],
      ready: friends.ready(),
      blockers: towed,
      listener: camera.position,
      night: 1 - atmosphere.getState().day,
    });
    if (driving && ferry.holding()) {
      if (car.trailer && trailer.ready) ferry.carry(trailer);
      if (towJobs.lifted()) ferry.carry(towJobs.lifted().hitch);
      friends.carry(ferry.carry, ferry.onDeck, ferry.from());
    }
    pumps.update(dt, {
      player: driving ? state : null,
      drawn: shown(),
      vehicle: car,
      time: clock,
      eye: camera.position,
    });

    if (driving) {
      // At a petrol pump the car is held while it is filled, and slowed on cruise to stop in the ring.
      // While a load hops on or off, the car is held still.
      // The tow truck is held still while its wheel-lift takes a car up or sets it down.
      // The fire engine is held still while the water is on a fire, and slowed to stop in a fire's ring.
      // Parked up at its base a first responder is held while the place answers.
      const wanted = controls.read();
      const guided = fires.guide(
        towJobs.guide(cargo.guide(pumps.guide(guidedParked(parkUp, wanted), state, { eased: false })), state),
        state,
      );
      const input = stops.guide(paced(guided), state, dt, {
        ...stopSets(),
        size: car.size,
        solids: standingSolids(),
        held: carHeld(),
        tows: Boolean(car.trailer) || towJobs.busy(),
      });
      diagnostics.update(dt, {
        driving,
        steering: state.steering,
        held: input.left || input.right,
        frameMs,
        pixelRatio,
      });
      moving.length = 0;
      moving.push(
        ...traffic.colliders,
        ...openRoads.flatMap(road => road.colliders),
        ...train.colliders,
        ...helicopters.flatMap(helicopter => helicopter.colliders),
        ...planes.colliders,
        ...landmarks.crossing.colliders(),
        ...landmarks.footline.colliders(),
        ...farLands.colliders,
        ...landmarks.machines,
        ...mudHole.colliders,
        ...stranded.colliders,
        ...towJobs.colliders,
        ...fires.colliders,
        ...lorries.colliders,
        ...winch.colliders,
        ...ferry.colliders,
        ...friends.colliders,
        ...trailers.colliders,
        ...cargo.colliders,
      );
      // The driving goes on in steps of a fixed length, the car drawn between the last two.
      let impact = 0;
      steps.advance(dt, step => {
        Object.assign(before, { x: state.x, z: state.z, heading: state.heading, speed: state.speed });
        Object.assign(before, chassisPose());
        // On the tractor's rope, the car goes where it is pulled, and on the ferry where it is taken.
        // While the tow truck's lift works the truck stands still.
        if (towJobs.holding() || fires.holding()) Object.assign(state, { vx: 0, vz: 0, speed: 0 });
        stepRide(ride, input, step, world, {
          held: mudHole.holding() || ferry.holding() || winch.holding() || towJobs.holding() || fires.holding(),
          holds: (from, to) => trailerHolds(from, to) || bikesHold(from, to),
        });
        Object.assign(after, { x: state.x, z: state.z, heading: state.heading, speed: state.speed });
        Object.assign(after, chassisPose());
        impact = Math.max(impact, state.impact);
      });
      state.impact = impact;
      // A trailer the car is in the ring of is hitched, and the car is eased down on the way into a ring.
      // A tow truck with a car on its wheel-lift can't hitch a trailer, as the lorry can't.
      trailers.update(dt, hitchPose(), {
        lorry: Boolean(car.spec.trailer) || towJobs.busy(),
        eased: false,
        night: 1 - atmosphere.getState().day,
      });
      syncTow();
      // A load is taken on in a ring by a stack or a pile, or put down beside the car when asked.
      const happened = cargo.update(dt, state, gatherCarriers(), {
        clear: roomForPile,
        others: trailers.set.entities,
        eased: false,
      });
      if (happened.some(event => event.type === 'blocked')) ui.refuseUnload();
      // Parked up at its base with the pedals up, a first responder settles to a stop.
      const settle = parkUp.parked ? 0 : Infinity;
      easeDown(state, Math.min(trailers.set.cap, cargo.cap, towJobs.cap(), fires.cap(), stops.cap(), settle), dt);
      markDestination();
      showUnhitch();
      showUnload();
      mudHole.update(dt, state, input, car, trailer);
      // A stranded traveller hooks onto the car as it passes, and the car pulls it out of the ditch.
      stranded.update(dt, state, car, trailer, {
        others: friends.points,
        busy: mudHole.holding() || ferry.holding() || lorries.roped() || towJobs.busy(),
      });
      Object.assign(STRANDED_MARK, stranded.mark, HELP_PICTURES[stranded.mark.kind]);
      Object.assign(WORKSHOP_MARK, WORKSHOP_PICTURE, stranded.workshop);
      // The tow truck takes up a car standing about by backing up to it or driving close by, and
      // takes it to a workshop, or a wreck to the scrapyard.
      towJobs.update(dt, state, car, {
        free:
          !mudHole.holding() &&
          !ferry.holding() &&
          !winch.holding() &&
          !lorries.roped() &&
          stranded.getState().rope !== true &&
          stranded.rig().lift === 0,
        obstacles: world.obstacles,
        eased: false,
      });
      const toWorkshop = towJobs.workshop;
      if (toWorkshop.shown) {
        Object.assign(WORKSHOP_MARK, toWorkshop.scrap ? SCRAPYARD_PICTURE : WORKSHOP_PICTURE, toWorkshop);
      }
      // A lorry stuck in the snow hooks on as the car comes by its back, and the car pulls it out.
      lorries.update(dt, state, car, trailer, {
        ahead: [landmarks.plough.getState()],
        others: [...friends.points, ...outerTraffic.places, ...stranded.points],
        busy:
          mudHole.holding() ||
          ferry.holding() ||
          winch.holding() ||
          stranded.getState().rope === true ||
          towJobs.busy(),
        night: 1 - atmosphere.getState().day,
      });
      lorries.marks.forEach((mark, index) => Object.assign(LORRY_MARKS[index], mark));
      // A first responder stopped in the ring at its base parks up there: its engine goes quiet, its
      // blue lamps flash a last time and the place answers. Driving off undoes it.
      const responder = RESPONDERS.includes(driven) ? driven : null;
      const parking = stepParkUp(parkUp, responder, state, dt, wanted);
      if (parking === 'parked') {
        Object.assign(greeting, { flash: LAST_FLASH, toot: TOOT_BACK });
        // The siren stops as it does.
        sirenOn = false;
        car.setBlue(true);
        ui.setBeacon(true, true, false);
      }
      if (greeting.flash > 0 && ((greeting.flash -= dt) <= 0 || parking === 'left')) {
        greeting.flash = 0;
        car.setBlue(false);
        ui.setBeacon(Boolean(car.spec.blue), false);
      }
      if (greeting.toot > 0 && (greeting.toot -= dt) <= 0 && parkUp.parked) {
        sound.otherHorn(parkUp.parked.door?.x, parkUp.parked.door?.z);
      }
      baseBay.update(dt, baseOf(BASES, responder), Boolean(parkUp.parked));
      landmarks.setResponder(driven, parkUp.parked);
      for (const mark of BASE_MARKS) mark.shown = mark.vehicles.includes(responder);
      // A tow truck lets its wheel-lift down for a car it tows, and turns its beacons while it does.
      const rescueRig = stranded.rig();
      const rig = towJobs.rig().lift > 0 ? towJobs.rig() : rescueRig;
      car.setLift(rig.lift, rig.raise, rig.reach);
      car.setBeacon(rig.beacon || rescueRig.beacon);
      // A car stuck on the rough ground winches itself to a ringed tree: the rope draws it along.
      winch.update(
        dt,
        state,
        input,
        car,
        world,
        mudHole.holding() || ferry.holding() || stranded.getState().rope === true || lorries.roped(),
        car.trailer ? trailer : null,
      );
      if (state.impact > 2.5) sound.bump(state.impact);
      updateCarModel(dt);
      winch.draw(car, state);
      stranded.draw(car);
      towJobs.draw(car, state, dt);
      // The fires burn while the fire engine is driven; held in a fire's ring, its monitor turns to it and the water arcs onto it.
      fires.update(dt, state, car, {
        duty: onFireDuty(),
        free: !mudHole.holding() && !ferry.holding() && !winch.holding() && !towJobs.busy(),
        night: 1 - atmosphere.getState().day,
        eye: camera.position,
        eased: false,
      });
      // Cruise easing the car down on a hill lights the brake lamps too.
      if (dt > 0) slowing += ((state.speed - lastSpeed) / dt - slowing) * Math.min(1, dt * 4);
      lastSpeed = state.speed;
      const easing = input.cruise && !input.forward && !input.backward && state.speed > 0.5 && slowing < -0.7;
      wasBraking =
        input.brake || (input.backward && state.speed > 0.5) || (input.forward && state.speed < -0.5) || easing;
      wasReversing = state.speed < -0.2;
      throttle = !input.brake && !ferry.holding() && (input.forward || input.backward || input.cruise) ? 1 : 0;
      parkedFor = Math.abs(state.speed) < 0.3 && !throttle ? parkedFor + dt : 0;
      lookoutWatch = views.watch(state, input, dt, {
        held:
          mudHole.holding() ||
          ferry.holding() ||
          winch.holding() ||
          Boolean(mudHole.watch() ?? ferry.watch(state) ?? lorries.watch(state)),
        touched: chase.isHandled(),
      });
    } else {
      lookoutWatch = null;
      towJobs.draw(car, state, 0);
      trailers.update(dt, hitchPose(), { active: false, night: 1 - atmosphere.getState().day });
      cargo.update(dt, state, gatherCarriers(), { active: false, others: trailers.set.entities });
    }

    const sky = atmosphere.getState();
    wetness = sky.wetness;
    const night = 1 - sky.day;
    atmosphere.update(dt, state, mode !== 'title', tunnelLight(state.x, state.z));
    car.setLights(night, driving && wasBraking, driving && wasReversing);
    car.setLampReach(ferry.lampReach(state));
    car.clearBack(backBusy());
    car.animate(clock, driving ? { speed: state.speed, yawRate: state.yawRate, impact: state.impact } : undefined);
    updateTent(dt, night);
    const tail = trailerPoints();
    friends.update(dt, {
      state,
      tail,
      driving,
      night,
      camera,
      dynamic: moving,
      close: driving && ferry.aboard(),
      crowded: driving ? ferry.crowded() : null,
      ferry: driving ? ferry.deck() : null,
      // Behind a lorry being pulled out, the friends keep well back.
      tow: Math.max(towing ? car.trailer.spec.length : 0, driving ? lorries.keepBack(state) : 0),
    });
    towed.length = 0;
    towed.push(...tail, ...friends.points, ...ferry.points, ...stranded.points, ...towJobs.points, ...lorries.points);
    train.update(dt, { player: state, towed: [...towed, ...trailers.colliders, ...cargo.colliders] });
    for (const helicopter of helicopters) helicopter.update(dt);
    planes.update(dt, { player: state });
    const crossingClosed = train.crossingClosed();
    // The climbers' camp is fed once the firewood has been brought.
    const fed = trailers.set.entities.some(entity => entity.kind === 'logs' && entity.delivered);
    landmarks.update(dt, night, {
      crossingClosed,
      player: state,
      outerRoad: () => [...outerTraffic.places, ...lorries.points],
      fed,
      towed,
      // What the crossings' barriers wait for: the car, its trailer, and trailers and loads left standing.
      cover: driving ? { outline: footprint(), solids: [...trailers.colliders, ...cargo.colliders] } : null,
      // The hull that breaks the frozen sea's ice.
      icebreaker: ferry.icebreaker,
      // The steam train's whistle is the railbus's horn, heard from less far off.
      onWhistle: distance => {
        const engine = landmarks.footline.train.colliders[0];
        sound.trainHorn(distance * 1.6, engine?.x, engine?.z);
      },
      onIceBreak: (distance, size) => sound.iceBreaks(distance, size),
    });
    wildlife.update(dt, state, night);
    secrets.update(dt, state, night);
    // Stuck in the mud hole and pulled out of it, the car makes no sound in the mud.
    surfaces.update(dt, state, driving, mudHole.slip + winch.slip, mudHole.gripping() || winch.mired(), sky.wetness);
    if (driving) wading.update(dt, state, car, car.trailer ? trailer : null);
    if (driving) {
      // Puddles lie on the trail, so the tyres find them rather than the driving surface.
      const ground = world.surface(state.x, state.z);
      const surface = surfaces.getState().surface === 'puddle' ? 'puddle' : ground === 'bog' ? 'mud' : ground;
      dirt = stepDirt(dirt, { surface, speed: state.speed + mudHole.slip + winch.slip, rain: sky.rainfall }, dt);
    }
    car.setMud(dirt);
    blockers.length = 0;
    // The tractor from the mud hole comes out along the trail to tow, so the traffic waits for it too.
    blockers.push(
      ...wildlife.crossingDucks(),
      ...landmarks.crossing.blockers(),
      ...towed,
      ...mudHole.colliders,
      ...stranded.colliders,
    );
    // A traveller that has had to wait for the car gives a soft toot now and then.
    const onToot = (x, z) => sound.otherHorn(x, z);
    traffic.update(dt, { player: state, blue: car.blue, blockers, night, onToot, rests: true });
    // In the foothills the traffic also waits at the level crossings while the barriers are down.
    const footCrossings = FOOT.crossings.flatMap(crossing =>
      landmarks.footline.train.crossingClosed(crossing.k) ? crossing.points : [],
    );
    for (const road of openRoads) {
      const waitFor =
        road === outerTraffic
          ? [...towed, ...landmarks.outerBlockers()]
          : road === footTraffic
            ? [...towed, ...footCrossings]
            : towed;
      road.update(dt, { player: state, blue: car.blue, blockers: waitFor, night, onToot, rests: true });
    }
    // The car and the friends following it lay the long grass and the crops over where they drive through.
    trampler.x = state.x;
    trampler.z = state.z;
    trampler.y = state.y;
    trampler.heading = state.heading;
    trampler.speed = state.speed;
    trampler.wheels = car.spec.wheels;
    updateTrample(dt, [trampler, ...friends.tramplers()], landmarks.cropAt, renderer);

    if (mode === 'title') updateIntroShot(clock);
    chase.update(dt, carView(), cameraOptions());
    watchForRest(dt);
    buildAround(camera.position);
    minimap.update(now);
    // After the camera has moved, so the scenery around it is filled in for where it is now, and
    // the landmarks out of its view are left out of the frame, as is what the haze hides.
    lookThroughHaze(scene.fog.density, camera);
    scenery.update(dt, camera, sun);
    landmarks.show(camera);
    farLands.update(dt, camera, sun, { player: driving ? state : null, night });

    const siren = driving && car.blue && sirenOn && !parkUp.parked;
    sound.update({
      speed: driving ? state.speed : 0,
      throttle: driving ? state.throttle : 0,
      rpm: driving ? state.rpm : undefined,
      // Parked up at its base, a first responder's engine is off.
      engineOn: driving && !parkUp.parked,
      active: mode !== 'title' && !document.hidden,
      // In the snowy places it snows rather than rains, and a blizzard blows now and then.
      rain: sky.rainfall,
      blizzard: sky.blizzard,
      x: state.x,
      z: state.z,
      day: sky.day,
      siren: siren ? driven : null,
      echoing: siren && insideTunnel(state.x, state.z),
      passing: driving && !siren ? passingSiren() : null,
      icebreaker: ferry.icebreaker,
      // The engine eases off through a gear change, and rings in a tunnel.
      changing: driving ? state.changing : 0,
      tunnel: insideTunnel(state.x, state.z),
      // The world's sounds are heard from the camera, the way it looks.
      listener: {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        yaw: Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]),
      },
      others: driving ? soundscape.near(camera.position.x, camera.position.z, night) : [],
    });
    // The helicopters and the plane share one engine sound: whichever is loudest.
    const rotor = [
      ...helicopters.map(helicopter => helicopter.rotorSound(camera.position)),
      planes.engineSound(camera.position),
    ].reduce((a, b) => (b.level > a.level ? b : a));
    sound.rotor(mode === 'title' ? 0 : rotor.level, rotor.rate, rotor.plane, rotor.at);
    // The cars, animals and people far off in the haze, and the parts of landmarks, are left out
    // while the frame is drawn.
    updateShown(scene);
    hideLostInHaze(scene.children, landmarks, hazed);
    renderer.render(scene, camera);
    showAgain(hazed);
    if (!STEADY) adaptResolution(frameMs, dt, targetFps);
    buildLater(now);
  }

  // --- Start -------------------------------------------------------------------------------

  applyChoices();
  separateMeshKinds(scene);
  letGoOfShades(scene.getObjectByName('scenery'));
  for (const { group } of Object.values(landmarks.places)) if (group) letGoOfShades(group);
  ui.setSwitch('sound', journal.get().sound);
  ui.setSwitch('music', journal.get().music);
  ui.setSwitch('minimap', journal.get().minimap);
  ui.setSwitch('tilt-reverse', journal.get().tiltReverse);
  tilt.setLeanBack(journal.get().tiltReverse);
  document.getElementById('fullscreen').hidden = !page.canFill;
  updateCarModel(0);
  updateIntroShot(0);
  chase.snap(carView(), cameraOptions());
  resize();
  // The shaders are compiled before the first frame, side by side where the browser allows,
  // so the game doesn't freeze for a moment just as it can be played. Any left over are
  // compiled when they are first drawn.
  const compiling = renderer.compileAsync(scene, camera).catch(() => {});
  // The sounds are built while the graphics card compiles them, rather than just as the game can be
  // played.
  sound.prepare();
  await compiling;
  await stage('shaders');
  // The first frame is drawn behind the title, in the light the title shows, so it is there
  // already, just as the picture of it shows it, when it fades in over the picture.
  scenery.update(0, camera, sun);
  landmarks.show(camera);
  atmosphere.update(0, state, false, tunnelLight(state.x, state.z));
  // The view from behind the car, where the camera goes on Play, is drawn once first, unseen, so that
  // what it shows and the title's view doesn't is on the graphics card already, and the first moments
  // of driving don't wait for it to be sent there.
  const behind = camera.clone();
  const behindView = createChaseCamera(behind, { occluders: landmarks.occluders, groundHeight: aboveGround });
  behindView.setMode('chase');
  behindView.snap(carView(), cameraOptions());
  lookAround(behind);
  draw(behind);
  lookAround();
  draw();
  canPlay = true;
  touchScreen = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  ui.ready(touchScreen);
  // The places far from the start are built from the next frame on, while the title waits, a slice at a time (see buildLater).
  // And cruise control is on, so the car drives itself and the tilt steers it.
  if (touchScreen && !controls.cruise) toggleCruise();
  requestAnimationFrame(frame);

  // Hooks for the browser tests, the screenshot script and the measuring scripts.
  if (HOOKS) {
    // A script at the wheel (see `drive` below) says what the controls do instead of the keys and the screen.
    const byHand = controls.read;
    let atTheWheel = null;
    controls.read = () => (atTheWheel ? { ...byHand(), ...atTheWheel() } : byHand());
    window.__game = {
      getState: () => ({
        mode,
        car: { ...state, handling: state.handling?.name },
        carHeight: car.root.position.y,
        body: { height: chassis.height, pitch: chassis.pitch, roll: chassis.roll, ground: chassis.ground.height },
        journal: journal.get(),
        sky: atmosphere.getState(),
        surface: surfaces.getState(),
        traffic: traffic.getState(),
        roads: roads.map(road => road.getState()),
        emergency: traffic.emergency(),
        visitors: roads.map(road => road.visitor()),
        train: train.getState(),
        helicopter: helicopters[0].getState(),
        krystof: helicopters[1].getState(),
        plane: planes.getState(),
        friends: friends.getState(),
        fields: landmarks.fields.getState(),
        footFields: landmarks.footFields.getState(),
        quarry: landmarks.quarry.getState?.(),
        mudHole: mudHole.getState(),
        stranded: stranded.getState(),
        towJobs: towJobs.getState(),
        fires: fires.getState(),
        lorries: lorries.getState(),
        ferry: ferry.getState(),
        pumps: pumps.getState(),
        winch: winch.getState(),
        farLands: farLands.getState(),
        map: mapView.getState(),
        minimap: minimap.getState(),
        tilt: tilt.getState(),
        wildlife: wildlife.getState(),
        cameraBlocked: chase.isBlocked(),
        cameraMode: chase.getMode(),
        wheels: car.wheels.map(wheel => +wheel.pivot.position.y.toFixed(3)),
        camera: camera.position.toArray(),
        pixelRatio,
        input: controls.read(),
        tentOpen,
        dirt,
        trailer: car.trailer ? { ...trailer, swing: swingOf(trailer, state.heading) } : null,
        trailers: trailers.set.entities.map(({ id, status, home, state: at, link, load }) => ({
          id,
          status,
          home,
          link,
          load,
          ...at,
        })),
        // What the car carries, the piles about the map and the load moving just now.
        cargo: {
          ...cargo.getState(),
          carried: gatherCarriers().map(({ id, load }) => ({ id, load })),
        },
        // A first responder's blue lamps, the base it is parked at and the village fire station.
        responder: {
          blue: car.blue,
          siren: car.blue && sirenOn && !parkUp.parked,
          parked: parkUp.parked ? driven : null,
          fireStation: landmarks.fireStation(),
          monitor: Boolean(car.monitor),
        },
        // What the car is being eased and drawn in to.
        stops: stops.getState(),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }),
      /** How many places far from the start are still to be built (see world/later.js). */
      waiting: () => later.count(),
      /** Builds them all now, resolving once they can all be drawn. */
      buildAll: () => {
        later.all(state.x, state.z);
        return warmed();
      },
      teleport(x, z, heading = state.heading) {
        const fetching = farLands.fetch(x, z);
        if (fetching) return fetching.then(here => here && this.teleport(x, z, heading));
        later.all(x, z);
        farLands.near(x, z);
        cargo.settle();
        stops.clear();
        placeRide(ride, { x, z, heading });
        updateCarModel(0);
        chase.snap(carView(), cameraOptions());
        return warmed();
      },
      /**
       * Moves the car along to (x, z) as if it had driven there, `speed` metres a second, with the camera behind it: nothing is
       * built sooner for it, as it is when the car is taken somewhere.
       */
      moveTo(x, z, heading, speed = 0) {
        placeRide(ride, { x, z, heading });
        Object.assign(state, { speed, vx: -Math.sin(heading) * speed, vz: -Math.cos(heading) * speed });
        updateCarModel(0);
        chase.snap(carView(), cameraOptions());
      },
      /** Gives the wheel to a script: `hand()` is asked for the driver's input (see driving.js) every frame; null gives it back. */
      drive: hand => (atTheWheel = hand),
      /** Takes the car to the place on the map called `id`, as a tap on its picture does. */
      travel(id) {
        const place = MAP_PLACES.find(entry => entry.id === id);
        if (!place) return false;
        if (mode !== 'paused') pause();
        travelTo(place);
        return true;
      },
      setSky: preset => atmosphere.setPreset(preset),
      /** Strands a traveller at spot `index` of the ditches' STRANDED_SPOTS now, or of the spots of another `kind` of help. */
      strand: (index, kind) => stranded.force(index, kind),
      /** Changes the vehicle or its colour (`{ vehicle }`, `{ color }`), as the garage does. */
      choose(patch) {
        journal.save(patch);
        applyChoices();
      },
      /** Puts the vehicle `id` of TOW_JOBS (world/towspots.js) back at its spot, or at `at`, for the tow truck to take. */
      towJob: (id, at) => towJobs.force(id, at),
      /** Puts the car on fire duty whatever it is (`on`), as the fire engine is, or takes it off. */
      fireDuty(on = true) {
        fireDuty = Boolean(on);
      },
      /** Starts the fire `id` of FIRE_SPOTS (world/firespots.js) now, or with `out` puts it out at once. */
      fire: (id, out) => fires.force(id, out),
      /** Sets a first responder's blue lamps flashing or puts them out, as their button does. */
      setBlue(on) {
        if (Boolean(on) !== car.blue) toggleBlue();
        return car.blue;
      },
      /** Quiets the siren or brings it back while the blue lamps flash, as its button does. */
      setSiren(on) {
        if (Boolean(on) !== sirenOn) toggleSiren();
        return car.blue && sirenOn;
      },
      /** Asks for the car on the tow truck's wheel-lift to be set down, as its button does. */
      letDown: () => towJobs.letDown(),
      /** Puts the lorry at a spot in STUCK_LORRIES stuck in the snow again. */
      stickLorry: (index = 0) => lorries.force(index),
      /** Makes ground that stalls cars (see STALL_ZONES in layout.js) and a tree to winch to (WINCH_ANCHORS) now. */
      addStallZone,
      addWinchAnchor: anchor => winch.addAnchor(anchor),
      callOut: kind => roads.some(road => road.callOut(state, kind)),
      setClock: seconds => atmosphere.setTime(seconds),
      setWetness: value => atmosphere.setWetness(value),
      setDirt: amount => (dirt = amount),
      shot(position, target) {
        chase.setMode('shot');
        debugShot.position.set(...position);
        debugShot.target.set(...target);
        chase.snap(carView(), cameraOptions());
      },
      followCar: () => chase.setMode('chase'),
      /** Ties the ferry up at the quay at once, empty and waiting; or brings it in now with cars aboard. */
      dockFerry: (at = 0) => ferry.dock(at),
      callFerry: (route = 0) => ferry.callIn(route),
      /** Puts the car in the depot's yard, `lx` along the doors and `lz` out from them, facing them. */
      toDepot(lx, lz) {
        const cos = Math.cos(DEPOT.rotation);
        const sin = Math.sin(DEPOT.rotation);
        this.teleport(DEPOT.x + lx * cos + lz * sin, DEPOT.z - lx * sin + lz * cos, DEPOT.rotation);
      },
      /** For measuring what is drawn. */
      debug: { scene, camera, renderer, sun, landmarks, state, later, farLands, moving, car },
      /** The world's plan (world/layout.js), for a script to find its way by where modules can't be asked for. */
      layout: LAYOUT,
      trailers,
    };
  }
}
