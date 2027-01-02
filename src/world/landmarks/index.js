import * as THREE from 'three';
import { farWaySlices } from './farways.js';
import { bridgeSlices } from './bridge.js';
import { bridgeLight, buildShallows, insideBridge, spanSlices } from './spans.js';
import { buildTunnel, insideTunnel as insideEchoTunnel } from './tunnel.js';
import { buildWaterfall } from './waterfall.js';
import { beckFallsSlices } from './beckfalls.js';
import { ROCK_RAIL_SECTORS, rockRailSlices } from './rockrails.js';
import { ROCK_DISTRICTS, rockDistrictSlices } from './rocktowers.js';
import { rockCastleSlices } from './rockcastle.js';
import { insideRockTunnel, rockTunnelLight, rockTunnelSlices } from './rocktunnel.js';
import { rockFallsSlices } from './rockfalls.js';
import { rockFolkSlices } from './rockfolk.js';
import { buildTrail } from './trail.js';
import { rockCampSlices } from './rockcamp.js';
import { rockBeachSlices } from './rockbeach.js';
import { sandPitSlices } from './sandpit.js';
import { quarrySlices } from './quarry.js';
import { buildScrapyard } from './scrapyard.js';
import { footFarmSlices } from './footfarm.js';
import { forestCanalSlices } from './forestcanal.js';
import { forestSitesSlices, forestTowerSlices } from './forestsites.js';
import { arcticWildSlices } from './arcticwild.js';
import { glacierSlices, iceHarbourSlices, iceShoreSlices } from './frozensea.js';
import { gorgeCastleSlices } from './gorgecastle.js';
import { gorgeDamSlices } from './gorgedam.js';
import { gorgeSitesSlices } from './gorgesites.js';
import { newtownStreetSlices } from './newtownstreets.js';
import { newtownHouseSlices } from './newtownhouses.js';
import { newtownSiteSlices } from './newtownsites.js';
import { newtownStationSlices } from './newtownstation.js';
import { beachShoreSlices } from './beachshore.js';
import { beachLightSlices } from './beachlight.js';
import { beachRockSlices } from './beachrocks.js';
import { beachCampSlices } from './beachcamp.js';
import { beachWildSlices } from './beachwild.js';
import { sawmillSlices } from './sawmill.js';
import { footOrchardSlices } from './footorchard.js';
import { footLookoutSlices } from './footlookout.js';
import { footFieldSlices } from './footfields.js';
import { footFlockSlices } from './footflock.js';
import { FOOT_RAIL_SECTORS, buildFootRails } from './footrails.js';
import { buildFootTrain, footStationSlices } from './footstation.js';
import {
  FOOT_LINESIDE_SECTORS,
  FOOT_TRACK_SECTORS,
  buildFootCrossing,
  footViaductSlices,
  footLinesideSlices,
  footPortalsSlices,
  footTrackSlices,
} from './footline.js';
import { footHousesSlices } from './foothouses.js';
import { footSquareSlices } from './footsquare.js';
import { footGarageSlices } from './footgarage.js';
import { footChateauSlices } from './footchateau.js';
import { footDamSlices } from './footdam.js';
import { footMillSlices } from './footmill.js';
import { footPondsSlices } from './footponds.js';
import { insideOldTunnel, oldTunnelLight, oldTunnelSlices } from './oldtunnel.js';
import { buildSea, harbourSlices } from './harbour.js';
import { portSlices } from './port.js';
import { shipyardSlices } from './shipyard.js';
import { portTownSlices } from './porttown.js';
import { islandSlices } from './island.js';
import { islandTownSlices } from './islandtown.js';
import { islandWildSlices } from './islandwild.js';
import { volcanoSlices } from './volcano.js';
import { farIceSlices, seaIceSlices } from '../seaice.js';
import { RIB_WALLS, ROCK_WALLS, ribWallSlices, rockWallSlices } from './rockwalls.js';
import { castleSlices } from './castle.js';
import { hamletSlices } from './hamlet.js';
import { campsiteSlices } from './camp.js';
import { buildFarm } from './farm.js';
import { buildTower } from './tower.js';
import { buildWindmill } from './windmill.js';
import { buildJetty } from './jetty.js';
import { buildOxbow } from './oxbow.js';
import { buildHut } from './hut.js';
import { buildBunkers } from './bunkers.js';
import { buildRailway } from './railway.js';
import { buildRoadworks } from './roadworks.js';
import { buildSnowPlough } from './plough.js';
import { buildRoadCrew } from './crew.js';
import { buildHaymaking } from './hay.js';
import { buildHelipad } from './helipad.js';
import { buildChapel } from './chapel.js';
import { buildSummit } from './summit.js';
import { buildFarmsteadYard, buildFields } from './fields.js';
import { buildSigns } from './signs.js';
import { buildAirfield } from './airfield.js';
import { buildRockArch, buildRockGate } from './rockgate.js';
import { buildFjord } from './fjord.js';
import { lofotenSlices } from './lofoten.js';
import { buildFarm as buildOutlandFarm } from './farms.js';
import { buildVillage } from './village.js';
import { buildDepot } from './depot.js';
import { buildDesert } from './desert.js';
import { buildOrchard } from './orchard.js';
import { buildSnowman } from './snowman.js';
import { buildLookout } from './lookout.js';
import { buildFishing } from './fishing.js';
import { buildCrash } from './crash.js';
import { mineSlices } from './mine.js';
import { loggingSlices } from './logging.js';
import { buildRoughGround } from './roughground.js';
import { buildVallavik, tunnelLight as vallavikLight } from './vallavik.js';
import { MOUNTAIN_RAIL_SECTORS, buildMountainRails, buildPoles, iceSlices, snowWallSlices } from './mountains.js';
import { mountainMineSlices } from './mtnmine.js';
import { mountainYardSlices } from './mtnyard.js';
import { insideMountainMine, mineTunnelLight } from '../mineplan.js';
import { alpineHutSlices, refugeSlices } from './alpinehut.js';
import { chairliftSlices } from './chairlift.js';
import { summitTopSlices } from './summittop.js';
import { icefallFootSlices } from './icefoot.js';
import { frozenLakeSlices } from './frozenlake.js';
import { waysideSlices } from './wayside.js';
import { alpineWildSlices } from './alpinewild.js';
import { buildHeaps } from '../heaps.js';
import { CRITTER_HOMES } from './critterhomes.js';
import { farLandAt } from '../farlands.js';
import {
  CAMP,
  FARMS,
  FAR_LANDS,
  FOOTHILLS,
  HELIPAD,
  KRYSTOF,
  SPANS,
  SPAWN,
  inRocktown,
  inVallavikTunnel,
} from '../layout.js';
import { behindHills } from '../hills.js';
import { SIGHT, comingIntoView, findLostInHaze } from '../sight.js';
import { createRest } from '../../core/resting.js';
import { inSlices, runInSlices, runToEnd } from '../../core/slices.js';
import { compiled } from '../compiled.js';
import { separateMeshKinds } from '../build.js';
import { setWindowNight } from '../windowlight.js';
import { updateHearths } from '../hearths.js';
import { FAR, NEAR, SOON } from '../later.js';
import { hearModels, stillToCome } from '../models.js';
import { placePacks } from '../placepacks.js';
import { showStalks } from '../stalks.js';

/** The light on whatever is driving through a tunnel at (x, z), and how far under cover it is: the mountain tunnel's, the rock town's, the old line's, the mine's or the roofed bridge's. */
export function tunnelLight(x, z) {
  const light = vallavikLight(x, z);
  if (light.cover > 0) return light;
  const rock = rockTunnelLight(x, z);
  if (rock.cover > 0) return rock;
  const old = oldTunnelLight(x, z);
  if (old.cover > 0) return old;
  const mine = mineTunnelLight(x, z);
  return mine.cover > 0 ? mine : bridgeLight(x, z);
}

/** True inside any of the tunnels: the one under Echo Mountain, the one through the mountain by the fjord, the rock town's, the foothills' old line's, the mountains' mine and the roofed bridge over their stream. */
export const insideTunnel = (x, z) =>
  insideEchoTunnel(x, z) ||
  inVallavikTunnel(x, z) !== null ||
  insideRockTunnel(x, z) ||
  insideOldTunnel(x, z) ||
  insideMountainMine(x, z) !== null ||
  insideBridge(x, z);

/** Closer than this a landmark stays in the picture even out of view: its shadow may fall into view. */
const CLOSE = 300;
/** One that will be near enough to be made out once the camera is this much nearer is sent to the graphics card meanwhile, in metres. */
const COMING = 60;

/** What lies within this many metres of the middle of the world as it is built hasn't been put in its place yet (see reachOf). */
const UNPLACED = 4;

/**
 * The landmarks far from the start (see FAR in later.js) are built once the game is under way; but
 * of those whose building gives back something the rest of this file uses, only these, where every
 * use of it has been made to wait for it to be built. Any other landmark that gives something back
 * is built before the game can be played, wherever it lies.
 */
const LATER = new Set([
  'fjord',
  'village',
  'beckfalls',
  'hamlet',
  'lofoten',
  'footdam',
  'footmill',
  'rockcastle',
  'rocktunnel',
  'rockarch',
  'rockfalls',
  'rockfolk',
  'rockcamp',
  'rockbeach',
  'sandpit',
  'quarry',
  'footfarm',
  'sawmill',
  'footorchard',
  'footlookout',
  'footwheat',
  'footbarley',
  'footmeadow',
  'footflock',
  'oldtunnel',
  'footponds',
  'footstation',
  'foothouses',
  'footsquare',
  'footgarage',
  'footchateau',
  'castle',
  'footviaduct',
  'mtnmine',
  'mtnyard',
  'mtnhut',
  'mtnrefuge',
  'mtnlift',
  'mtnsummit',
  'mtnclimb',
  'mtnlake',
  'mtnway',
  'mtnwild',
  'forestcanal',
  'forestsites',
  'gorgecastle',
  'gorgedam',
  'gorgesites',
  'newtownstreets',
  'newtownhouses',
  'newtownsites',
  'newtownstation',
  'beachshore',
  'beachlight',
  'beachcamp',
  'beachwild',
  'islandtown',
  'islandwild',
  'volcano',
  'port',
  'shipyard',
  'porttown',
  'seaice',
  'farice',
  'iceharbour',
  'iceshore',
  'glacier',
  'arcticwild',
]);
/** And so are the lakeland's and the rock town's long bridges, the foothills' level crossings, the rock town's districts and the outlands' farms. */
const laterByName = name => LATER.has(name) || /^(span|footcrossing|rocks|farm)-/.test(name);

/**
 * These lie nearer the start than that, but behind its hills: no part of them is to be seen before the car has gone a
 * good way, and then from half a kilometre off or more (held in tests/later.test.js). So they wait too.
 */
export const BEHIND_HILLS = new Set([
  'fjord',
  'village',
  'fishing',
  'crash',
  'logging',
  'mine',
  'gorgesites',
  'farm-horses',
  'farm-goats',
  'farmsteadyard',
  'forestcanal',
  'forestsites',
]);

/**
 * These lie nearer the start as well, and in plain sight of it, but are drawn only from nearer by than the start is:
 * they stand over something plain that is there from the beginning (held in tests/later.test.js).
 */
export const ONLY_NEAR = new Set(['rockarch']);

/** How far a sphere from the census (see landmarkCensus) lies from the nearer of the two places the game starts at. */
export const fromStart = ({ x, z, radius }) =>
  Math.min(...[SPAWN, CAMP].map(start => Math.hypot(x - start.x, z - start.z))) - radius;

/**
 * Whether the landmark called `name`, which the census knows as `known`, is built once the game is under way, where
 * the page has somewhere to leave it till then. The models that only such landmarks ask for are not fetched before
 * the game can be played (see modelsThatWait), so this is asked wherever either is decided.
 */
export const waitsForPlay = (name, known) =>
  !(known.returns && !laterByName(name)) && (fromStart(known) >= FAR || BEHIND_HILLS.has(name) || ONLY_NEAR.has(name));

/**
 * The sphere a group's meshes lie in, with how high they reach as its `top`, and `room` to spare
 * for the parts of it that move about.
 * Meshes drawn many times over count by where each stands now. What still lies at the middle of the
 * world, where everything is made, hasn't been put in its place yet, and is left out: counted, it
 * would stretch the reach of a landmark on the far side of the map across the whole of it. A group
 * whose reach can't be told counts as reaching everywhere.
 */
export const reachOf = (group, room = true) => runToEnd(reachSlices(group, room));

/** The same, a few of its meshes at a time (see core/slices.js): a landmark may be of a hundred, some of many thousand corners. */
export function* reachSlices(group, room = true) {
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  const matrix = new THREE.Matrix4();
  const middle = new THREE.Vector3();
  /** Counts in a piece where it stands. False if it was made round the middle of the world and is still there. */
  const add = (geometry, at) => {
    part.copy(geometry.boundingBox).applyMatrix4(at);
    const placed = part.getCenter(middle).length() > UNPLACED;
    if (placed) box.union(part);
    return placed;
  };
  group.updateWorldMatrix(true, true);
  const meshes = [];
  group.traverse(mesh => {
    if (mesh.isMesh) meshes.push(mesh);
  });
  let looked = 0;
  for (const mesh of meshes) {
    // A rest after every ten thousand corners or so.
    if (looked > 10000) {
      looked = 0;
      yield 'reach';
    }
    if (!mesh.geometry.boundingBox) {
      looked += mesh.geometry.attributes.position.count + 200;
      mesh.geometry.computeBoundingBox();
    }
    if (!mesh.isInstancedMesh) {
      add(mesh.geometry, mesh.matrixWorld);
      continue;
    }
    looked += mesh.count * 5;
    let placed = true;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      placed = add(mesh.geometry, matrix.premultiply(mesh.matrixWorld)) && placed;
    }
    // Smoke and spray not yet let go say where they will drift by the sphere they are seen by.
    if (!placed && mesh.boundingSphere?.radius > 0) {
      box.union(mesh.boundingSphere.clone().applyMatrix4(mesh.matrixWorld).getBoundingBox(part));
    }
  }
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  if (box.isEmpty() || !Number.isFinite(sphere.radius)) {
    return Object.assign(new THREE.Sphere(new THREE.Vector3(), Infinity), { top: Infinity });
  }
  sphere.top = box.max.y;
  if (room) {
    sphere.radius = sphere.radius * 1.15 + 25;
    sphere.top += 25;
  }
  return sphere;
}

/**
 * Builds every landmark, each in a group of its own named after it, which keeps the obstacles
 * it adds in `userData.obstacles` (for the object viewer). Returns meshes the camera must not
 * pass through.
 *
 * What a landmark costs each frame goes by whether it can be seen, not by how many there are:
 * show() takes those out of view out of the scene, and update() leaves alone those too far
 * off to be made out at all.
 */
function* landmarkSlices(
  scene,
  obstacles,
  later = null,
  census = compiled?.landmarks,
  { packs = placePacks, heard = null } = {},
) {
  // A place that was waiting for its models is looked at again once they have come.
  if (later) packs.whenHere(() => later.look());
  /** Each landmark's group, the sphere it lies in, whether it is near enough to be made out and whether it is in the scene. */
  const places = {};
  const occluders = [];
  /** The roofs a car can drive under (see world/roofs.js); those of the landmarks built later are added as they are built. */
  const roofs = [];
  /**
   * The roofs a person stands under but a car doesn't drive under, read as roofs do (see
   * world/roofs.js): porches, bus shelters, a lift's station. No rain or snow falls under them,
   * but the camera takes no notice of them. Each landmark gives back its own as `shelters`, and
   * they are gathered as it is built.
   */
  const shelters = [];
  /**
   * `roams` is how much further than it is built anything in it wanders, where that is a long way.
   * `sight` is how far off it is still drawn, for one too slight or too deep in the haze to be made
   * out from across the map: a rail, or a rock tower a mile off. For one that mountains hide from
   * most places it may be a function of where the camera is, giving how far off it is drawn from
   * there. `build` may build it in slices (see core/slices.js), and then it is hidden until it is
   * all there. `finish(group)` does whatever is left to be done to it then.
   */
  function* making(name, build, roams = 0, sight = SIGHT, finish = null) {
    const group = new THREE.Group();
    group.name = name;
    scene.add(group);
    group.visible = false;
    const before = obstacles.length;
    // For the census, which models it asks for as it is built: nothing else is built meanwhile.
    const asked = heard && new Set();
    const others = asked && hearModels(model => asked.add(model));
    let result = build(group, obstacles);
    if (inSlices(result)) result = yield* result;
    if (asked) {
      hearModels(others);
      heard.set(name, asked);
    }
    yield name;
    group.userData.obstacles = obstacles.slice(before);
    if (result?.shelters) shelters.push(...result.shelters);
    const sphere = yield* reachSlices(group);
    if (finish) {
      yield name;
      finish(group);
    }
    places[name] = {
      group,
      sphere,
      near: true,
      coming: true,
      shown: true,
      awake: true,
      sight,
      returns: result !== undefined,
    };
    places[name].sphere.radius += roams;
    group.visible = true;
    return result;
  }
  const make = (name, build, roams, sight) => runToEnd(making(name, build, roams, sight));
  const own = (name, build, roams = 0, sight = SIGHT) => {
    const known = later && census?.[name];
    if (!known || !waitsForPlay(name, known)) return make(name, build, roams, sight);
    // The models that only places like this one ask for come in packs of their own, and it is not begun before they are here.
    const needs = packs.needs(known.models);
    // What the building gives back is filled in once it is built; until then the place is out of sight.
    const result = {};
    const sphere = new THREE.Sphere(new THREE.Vector3(known.x, 0, known.z), known.radius);
    places[name] = { group: null, sphere, near: false, coming: false, shown: false, awake: false, sight };
    later.add({
      name,
      x: known.x,
      z: known.z,
      radius: known.radius,
      // One seen from further off from some places than others is there by NEAR, and is built while
      // the page is idle long before the car can reach those places.
      // One behind the hills round the start is wanted there a little nearer than the start is to it.
      near: Math.min(typeof sight === 'function' ? NEAR : sight, NEAR, fromStart(known) - SOON / 2),
      needs,
      ready: () => packs.ready(needs),
      // Built a slice at a time once the game is under way, as the landmark's own building allows.
      *build() {
        // A pack that was published again after this page was loaded is taken as it is now (see placepacks.js). If a
        // model this place asks for no longer comes in it, there is nothing to build the place from: it is left out.
        const gone = (known.models ?? []).filter(stillToCome);
        if (gone.length) throw new Error(`its pack came without ${gone.join(', ')}`);
        Object.assign(result, yield* making(name, build, roams, sight, separateMeshKinds));
        if (result.occluders) occluders.push(...result.occluders);
        if (result.roofs) roofs.push(...result.roofs);
        const { group } = places[name];
        return { root: group, obstacles: group.userData.obstacles };
      },
    });
    return result;
  };
  own('bridge', bridgeSlices);
  const tunnel = own('tunnel', buildTunnel);
  const waterfall = own('waterfall', buildWaterfall);
  const beckFalls = own('beckfalls', beckFallsSlices);
  const camps = own('camp', campsiteSlices);
  const farm = own('farm', buildFarm);
  yield 'valley';
  const tower = own('tower', buildTower);
  const windmill = own('windmill', buildWindmill);
  // The fishing boat drifts in a wide loop round the lake.
  const jetty = own('jetty', buildJetty, 40);
  own('oxbow', buildOxbow);
  const hut = own('hut', buildHut);
  own('bunkers', buildBunkers);
  const crossing = own('railway', buildRailway);
  // The valley's lookouts are within 850 m of these, and from much further they are hidden or a few dots.
  const roadworks = own('roadworks', buildRoadworks, 0, 1000);
  const plough = own('plough', buildSnowPlough);
  const crew = own('crew', buildRoadCrew);
  const hay = own('hay', buildHaymaking);
  yield 'works';
  const helipads = [
    own('helipad', (group, list) => buildHelipad(group, list, HELIPAD)),
    own('krystofPad', (group, list) => buildHelipad(group, list, KRYSTOF.pad)),
  ];
  own('chapel', buildChapel);
  own('orchard', buildOrchard, 0, 1000);
  own('snowman', buildSnowman);
  own('summit', buildSummit);
  yield 'chapel';
  const fields = own('fields', buildFields, 0, 1100);
  own('farmsteadyard', buildFarmsteadYard);
  yield 'fields';
  const airfield = own('airfield', buildAirfield);
  const gate = own('rockgate', buildRockGate);
  own('rockarch', buildRockArch, 0, 340);
  const fjord = own('fjord', buildFjord);
  yield 'airfield';
  const lofoten = own('lofoten', lofotenSlices);
  yield 'lofoten';
  const farms = FARMS.map(({ id }) => own(`farm-${id}`, buildOutlandFarm.bind(null, id)));
  const village = own('village', buildVillage);
  const depot = own('depot', buildDepot);
  const desert = own('desert', buildDesert);
  yield 'villages';
  own('lookout', buildLookout);
  own('fishing', buildFishing);
  own('crash', buildCrash, 0, 1000);
  own('mine', mineSlices);
  own('logging', loggingSlices);
  own('roughground', buildRoughGround);
  yield 'rough';
  const vallavik = own('vallavik', buildVallavik);
  yield 'vallavik';
  // Each of the lakeland's long bridges on its own, as they stand far apart.
  const spanOccluders = [];
  for (const span of SPANS) {
    // A far land's are built with it (see farbuild.js).
    if (farLandAt(span.x, span.z)) continue;
    const built = own(
      `span-${span.id}`,
      (group, list) => spanSlices(span, group, list),
      0,
      span.laid === 'rocktown' ? 1000 : SIGHT,
    );
    spanOccluders.push(...(built.occluders ?? []));
    roofs.push(...(built.roofs ?? []));
  }
  own('shallows', buildShallows);
  const castle = own('castle', castleSlices);
  yield 'lakeland';
  const hamlet = own('hamlet', hamletSlices);
  own('heaps', group => buildHeaps(group));
  own('scrapyard', buildScrapyard, 0, 600);
  for (const home of CRITTER_HOMES) own(`critter-${home.id}`, home.build, 0, home.sight);
  // The rock town is a long way from the valley: its rails, posts and people are dropped where they
  // would be a pixel or two, and its rock where the haze has all but hidden it. The rails and the
  // trail's posts run all over the land, so theirs is counted from the land's edge.
  for (const k of ROCK_RAIL_SECTORS) own(`rockrails-${k}`, rockRailSlices(k), 0, 300);
  for (const district of ROCK_DISTRICTS) own(`rocks-${district}`, rockDistrictSlices(district), 0, 1400);
  own('rockcastle', rockCastleSlices, 0, 1400);
  const rockTunnel = own('rocktunnel', rockTunnelSlices, 0, 900);
  const rockFalls = own('rockfalls', rockFallsSlices, 0, 900);
  const rockFolk = own('rockfolk', rockFolkSlices, 0, 900);
  own('trail', buildTrail, 0, 300);
  // The camp on the square is drawn from a long way off; the beach and the sand pit, which are small, from nearer.
  const rockCamp = own('rockcamp', rockCampSlices, 0, 900);
  const rockBeach = own('rockbeach', rockBeachSlices, 0, 450);
  const sandPit = own('sandpit', sandPitSlices, 0, 450);
  // The foothills' rails and lineside fences run all over that land, as the rock town's do over its own.
  for (let k = 0; k < FOOT_RAIL_SECTORS; k++) own(`footrails-${k}`, buildFootRails(k), 0, 300);
  // The branch line's track in the same way, with its sleepers and poles only near, its viaduct and
  // portals from afar and its three level crossings.
  for (let k = 0; k < FOOT_TRACK_SECTORS; k++) own(`foottrack-${k}`, footTrackSlices(k), 0, 450);
  for (let k = 0; k < FOOT_LINESIDE_SECTORS; k++) own(`footside-${k}`, footLinesideSlices(k), 0, 170);
  const footViaduct = own('footviaduct', footViaductSlices, 0, 1000);
  own('footportals', footPortalsSlices, 0, 700);
  const footStation = own('footstation', footStationSlices, 0, 400);
  // The steam train runs the whole loop, so its sphere takes in the land; it is drawn within a few hundred metres of it.
  const trainHooks = { whistle: () => {} };
  const footTrain = own('foottrain', buildFootTrain(trainHooks), 800, 150);
  const footCrossings = FOOTHILLS.crossings.map((_, k) => own(`footcrossing-${k}`, buildFootCrossing(k), 0, 250));
  // The foothills' village: its houses, church and pub are seen from a long way off, its square's furniture, people and geese from nearer.
  const footHouses = own('foothouses', footHousesSlices, 0, 1200);
  const footSquare = own('footsquare', footSquareSlices, 40, 600);
  const footGarage = own('footgarage', footGarageSlices, 0, 500);
  const footChateau = own('footchateau', footChateauSlices, 20, 1200);
  // The quarry's faces and machines, which can be seen from far across the basin.
  const quarry = own('quarry', quarrySlices, 0, 900);
  const footFarm = own('footfarm', footFarmSlices, 0, 900);
  const sawmill = own('sawmill', sawmillSlices, 0, 600);
  const footOrchard = own('footorchard', footOrchardSlices, 0, 500);
  const footLookout = own('footlookout', footLookoutSlices, 0, 500);
  // The foothills' fields, each worked in a landmark of its own: the wheat, the barley and the meadow.
  const footParts = ['wheat', 'barley', 'meadow'].map(part => ({
    name: `foot${part}`,
    work: own(`foot${part}`, (group, list) => footFieldSlices(group, list, part), 0, 700),
  }));
  const footFields = {
    /** The circles round the machines and bales of the parts that are near. */
    colliders: [],
    cropAt: (x, z) => footParts.some(({ work }) => work.cropAt?.(x, z)),
    getState: () => {
      const built = footParts.filter(({ work }) => work.getState);
      return {
        workers: built.flatMap(({ work }) => work.getState().workers),
        hauler: built.map(({ work }) => work.getState().hauler).find(Boolean),
        bales: built.flatMap(({ work }) => work.getState().bales),
      };
    },
    /**
     * Works the parts that are near, and gathers what they bump into. `since(name)` gives how long to
     * move part `name` on by, or null to leave it alone this time (without it, all are moved on by `dt`).
     */
    update(dt, player, since = () => dt) {
      for (const part of footParts) {
        if (!part.work.update) continue;
        const step = since(part.name);
        if (step !== null) part.work.update(step, player);
      }
      footFields.colliders.length = 0;
      for (const { name, work } of footParts) {
        if (work.update && places[name].near) footFields.colliders.push(...work.colliders);
      }
    },
  };
  const footFlock = own('footflock', footFlockSlices, 30, 500);
  // The old line's tunnel is drawn from further off than the fences, being a hill with a mouth in it.
  const oldTunnel = own('oldtunnel', oldTunnelSlices, 0, 700);
  const footDam = own('footdam', footDamSlices, 0, 1400);
  const footMill = own('footmill', footMillSlices, 0, 700);
  const footPonds = own('footponds', footPondsSlices, 0, 700);
  // The mountains in the north: the walls of snow along the road's climb, the poles across the
  // plateau and the posts along the hard trail, the lake's ice and the frozen waterfall, and the
  // rails along the edges, a sector at a time.
  own('mtnwalls', snowWallSlices, 0, 900);
  own('mtnpoles', buildPoles, 0, 500);
  own('mtnice', iceSlices, 0, 1200);
  for (let k = 0; k < MOUNTAIN_RAIL_SECTORS; k++) own(`mtnrails-${k}`, buildMountainRails(k), 0, 300);
  // The mine through the ridge in the far valley: its shell of rock is part of the ridge, seen from
  // across the mountains, but lost in the haze from the valley.
  const mtnMine = own('mtnmine', mountainMineSlices, 0, 1000);
  const mtnYard = own('mtnyard', mountainYardSlices, 0, 800);
  // And the life in them: the hotel at the end of the road, the refuge on the plateau, the chair
  // lift, what stands on the summit, the pool, icicles and climbers at the frozen waterfall, the
  // fishing hut and the cracks on the lake, the small things by the ways, and the animals.
  const mtnHut = own('mtnhut', alpineHutSlices, 0, 900);
  const mtnRefuge = own('mtnrefuge', refugeSlices, 0, 700);
  const mtnLift = own('mtnlift', chairliftSlices, 0, 900);
  const mtnSummit = own('mtnsummit', summitTopSlices, 0, 900);
  const mtnClimb = own('mtnclimb', icefallFootSlices, 0, 700);
  const mtnLake = own('mtnlake', frozenLakeSlices, 0, 700);
  const mtnWay = own('mtnway', waysideSlices, 0, 700);
  const mtnWild = own('mtnwild', alpineWildSlices, 0, 900);
  // The forest's canal, with its logs, and its sites: the lodge, the meadow and the rest; and the tower over its trees,
  // which is by itself, as it alone is seen from where the game starts.
  const forestCanal = own('forestcanal', forestCanalSlices, 0, 700);
  const forestSites = own('forestsites', forestSitesSlices, 20, 900);
  own('foresttower', forestTowerSlices, 0, 1400);
  // The gorge's dam with its power station, the castle on its crag, and its landings, the beavers'
  // lodge, the lookout, the jetty and the boats on the water.
  const gorgeDam = own('gorgedam', gorgeDamSlices, 0, 900);
  const gorgeCastle = own('gorgecastle', gorgeCastleSlices, 0, 900);
  const gorgeSites = own('gorgesites', gorgeSitesSlices, 30, 900);
  // The new town: its streets, its finished houses and flats and the people about them, its
  // building sites with their cranes, and the police station, the hospital and the supermarket.
  own('newtownstreets', newtownStreetSlices, 0, 900);
  const newtownHouses = own('newtownhouses', newtownHouseSlices, 10, 900);
  const newtownSites = own('newtownsites', newtownSiteSlices, 30, 1100);
  const newtownStation = own('newtownstation', newtownStationSlices, 0, 900);
  // The beach: the surf along it with its road and tracks, the lighthouse on the headland, the arch,
  // the wreck and what else lies on the sand, the people at the way in, and the animals.
  const beachShore = own('beachshore', beachShoreSlices, 0, 700);
  const beachLight = own('beachlight', beachLightSlices, 0, 1100);
  own('beachrocks', beachRockSlices, 0, 900);
  const beachCamp = own('beachcamp', beachCampSlices, 0, 450);
  const beachWild = own('beachwild', beachWildSlices, 60, 350);
  // The sea off the east coast, the harbour and the island (see harbour.js and island.js). The
  // sea is drawn from anywhere it is in view, so the world's edge never shows. The mountains hide
  // the harbour and the island from most of the valley, and they are drawn from the east of it; but
  // from the rock town's heights, and from the hills in the north-east of the valley, they are seen
  // from further off, through the gap above the harbour.
  const aboveHarbour = eye => inRocktown(eye.x, eye.z) || (eye.x > 100 && eye.z < -300);
  own('sea', buildSea, 0, Infinity);
  own('harbour', harbourSlices, 0, eye => (aboveHarbour(eye) ? 950 : 600));
  own('island', islandSlices, 0, eye => (aboveHarbour(eye) ? 1550 : 900));
  // The island's town is seen across the strait from the harbour; its wild places, with the birds,
  // the seals and the steam, from nearer.
  const islandTown = own('islandtown', islandTownSlices, 0, eye => (aboveHarbour(eye) ? 1550 : 900));
  const islandWild = own('islandwild', islandWildSlices, 60, 700);
  // The volcano's lava, glowing walls and plume, seen across the strait as the town is.
  const volcano = own('volcano', volcanoSlices, 0, eye => (aboveHarbour(eye) ? 1550 : 900));
  // The port at work: the ships and cranes at the container quay, the shipyard, and the town with
  // the fish quay's boats and the lighthouse (see port.js, shipyard.js and porttown.js). The cranes
  // stand tall enough to be seen from as far as the harbour is drawn.
  const port = own('port', portSlices, 0, eye => (aboveHarbour(eye) ? 950 : 700));
  const shipyard = own('shipyard', shipyardSlices, 0, eye => (aboveHarbour(eye) ? 950 : 700));
  const portTown = own('porttown', portTownSlices, 0, eye => (aboveHarbour(eye) ? 950 : 600));
  // The frozen sea in the north-east: its ice, which the icebreaker breaks, the ice harbour, the northern
  // shore with its glacier, and the animals out on the ice, too small to be made out from as far.
  const seaIce = own('seaice', seaIceSlices, 0, 900);
  own('farice', farIceSlices, 0, 900);
  const iceHarbour = own('iceharbour', iceHarbourSlices, 0, 900);
  const iceShore = own('iceshore', iceShoreSlices, 0, 900);
  own('glacier', glacierSlices, 0, 900);
  const arcticWild = own('arcticwild', arcticWildSlices, 20, 400);
  // The rock beside the ways that go between steep walls.
  for (const name in ROCK_WALLS) own(`rockwall-${name}`, rockWallSlices(name), 0, 520);
  for (const name in RIB_WALLS) own(`ribs-${name}`, ribWallSlices(name), 0, 620);
  // The ways out through the mountains to the far lands, as far as the border; past it each land has its own (see farbuild.js).
  for (const land of FAR_LANDS) own(`farway-${land.id}`, farWaySlices(land), 0, 900);
  const signs = own('signs', group => buildSigns(group, { tunnelPortal: tunnel.portal, hutBoard: hut.nameBoard }));

  let time = 0;
  const machines = [];
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  occluders.push(
    ...tunnel.occluders,
    ...waterfall.occluders,
    ...airfield.occluders,
    ...(village.occluders ?? []),
    ...gate.occluders,
    ...depot.occluders,
    ...desert.occluders,
    ...vallavik.occluders,
    // The camera keeps out of the castle's tower; its low walls it simply rides over.
    ...(castle.occluders ?? []),
    ...(rockTunnel.occluders ?? []),
    ...(oldTunnel.occluders ?? []),
    ...(mtnMine.occluders ?? []),
    ...spanOccluders,
  );
  roofs.push(
    ...tunnel.roofs,
    ...vallavik.roofs,
    ...(rockTunnel.roofs ?? []),
    ...(oldTunnel.roofs ?? []),
    ...airfield.roofs,
    ...(village.roofs ?? []),
    ...(footViaduct.roofs ?? []),
    ...(footChateau.roofs ?? []),
    ...(shipyard.roofs ?? []),
    ...(mtnMine.roofs ?? []),
    ...(gorgeCastle.roofs ?? []),
    ...(newtownStation.roofs ?? []),
  );
  return {
    /** Where each landmark stands and how far it reaches, by name: { group, sphere, near, coming, shown }. */
    places,
    /** From where the landmark called `name` is seen, for sending it to the graphics card in time (see sending.js): none of it stands higher than its `top`, and none is in the picture unless it is `soon`. */
    reach(name) {
      const place = places[name];
      return place ? { top: place.sphere.top, soon: () => place.coming } : {};
    },
    /**
     * Takes the landmarks `camera` can't see out of the scene, so nothing in them is looked at
     * when the frame is drawn, and notes which are too far off to be made out at all. The signs
     * have only the writing drawn that is near enough to it to be read.
     */
    show(camera) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      // The crops' stalks near the camera, tile by tile.
      showStalks(camera, frustum);
      const eye = camera.position;
      for (const name in places) {
        const place = places[name];
        if (!place.group) continue;
        const { center, radius } = place.sphere;
        const dx = center.x - eye.x;
        const dz = center.z - eye.z;
        const distance = Math.sqrt(dx * dx + dz * dz) - radius;
        const sight = typeof place.sight === 'function' ? place.sight(eye) : place.sight;
        place.near = distance < sight;
        place.coming = distance < sight + COMING;
        // One with less `sight` than that is left out beyond it even when it is close.
        // And one too deep in the haze to be made out is left out of the picture, though it is kept moving.
        // And so is one behind the hills.
        const close = distance < Math.min(CLOSE, sight);
        // It moves while it is in the picture, and a little before it comes into it, so it is on its way already.
        place.awake =
          close ||
          (place.near &&
            comingIntoView(frustum, place.sphere, distance) &&
            !behindHills(center.x - radius, center.z - radius, center.x + radius, center.z + radius, place.sphere.top));
        const shown = close || (place.awake && frustum.intersectsSphere(place.sphere));
        if (shown === place.shown) continue;
        place.shown = shown;
        if (shown) scene.add(place.group);
        else scene.remove(place.group);
      }
      if (places.signs.near) signs.look(eye);
    },
    /** The landmarks standing wholly or partly in `box`, a frustum, whether they are in the picture or not. */
    near: box =>
      Object.values(places).flatMap(({ group, sphere }) => (group && box.intersectsSphere(sphere) ? [group] : [])),
    /** Adds to `found` the parts of the landmarks in the picture that are lost in the haze or behind the hills (see hideLostInHaze in world/sight.js). */
    findLostInHaze(found) {
      for (const name in places) {
        const place = places[name];
        if (place.shown && place.group) findLostInHaze(place.group, found);
      }
    },
    /** What the camera must not pass through; those of the landmarks built later are added as they are built. */
    occluders,
    /** The roofs a car can drive under, which the camera keeps under; those built later are added as they are built. */
    roofs,
    /** The roofs a person stands under, which keep off the rain and snow only; those built later are added as they are built. */
    shelters,
    /** The level crossing: where traffic waits, and the barriers while they are down. */
    crossing,
    /** The foothills' steam train and its level crossings: what the car bumps into, and what answers a honk. */
    footline: {
      train: footTrain,
      colliders: () => [...footTrain.colliders, ...footCrossings.flatMap(crossing => crossing.colliders?.() ?? [])],
      answerHonk: point => footTrain.answerHonk(point),
    },
    /** True if a standing crop, the wheat or the meadow's long grass, grows at (x, z). */
    cropAt: (x, z) => farm.cropAt(x, z) || fields.cropAt(x, z) || footFields.cropAt(x, z),
    /** The roadworks machines and the tractors in the fields, for collisions. */
    machines,
    /** Points along the machines at work on the outer road, which the traffic there waits behind. */
    outerBlockers: () => [...plough.blockers],
    plough,
    crew,
    hay,
    quarry,
    roadworks,
    sawmill,
    footFields,
    /** The road crew's stretch of the outer road, for the traffic there to keep to the half they leave open. */
    works: crew.works,
    /** True where the road crew's new tarmac lies. */
    tarmacAt: crew.tarmacAt,
    fields,
    /** The frozen sea's ice, for the tests. */
    seaIce,
    /**
     * Which vehicle the player drives, and the first responder's base it is parked at, or null (see
     * world/bases.js): while it is the fire engine, the village's own is out, and parked in its bay
     * the fire station's door goes up, for the player's `car` to be driven in, and comes down behind it (`more` is
     * what it has to know of the car for that, see setResponder in village.js); the new town's police station and hospital answer theirs, whichever of a base's vehicles it is.
     */
    setResponder: (vehicle, parked, car = null, more) => {
      village.setResponder?.(vehicle === 'fireengine', parked?.vehicles.includes('fireengine') ?? false, car, more);
      newtownStation.setResponder?.(parked?.vehicles[0] ?? null);
    },
    /** Whether the village fire station's door is up far enough to drive through. */
    fireStationOpen: () => village.isOpen?.() ?? true,
    /** The village fire station: whether its fire engine is on its apron, and how far its door is up. */
    fireStation: () => village.getState?.() ?? null,
    /** The fire engine at the village answers a honk nearby, and the mountains' animals run from one. */
    hearHorn: (x, z) =>
      [
        village.hearHorn?.(x, z),
        footSquare.hearHorn?.(x, z),
        footChateau.hearHorn?.(x, z),
        mtnWild.hearHorn?.(x, z),
      ].some(Boolean),
    update(
      dt,
      night,
      {
        crossingClosed = false,
        player = null,
        outerRoad = () => [],
        fed = false,
        towed = [],
        cover = null,
        onWhistle,
        onIceBreak,
        icebreaker = null,
      } = {},
    ) {
      time += dt;
      setWindowNight(night);
      if (player) updateHearths(dt, night, player.x, player.z);
      if (onWhistle) trainHooks.whistle = onWhistle;
      // Only those near enough to be made out are kept moving (see show), and of those the ones out of
      // the picture only now and then, by all the time gone by since they last were (see resting.js).
      let owed = 0;
      const due = place => {
        if (!place.near) return false;
        place.rest ??= createRest();
        owed = place.rest(dt, place.awake);
        return owed !== null;
      };
      const near = places;
      if (due(near.waterfall)) waterfall.update(time);
      if (due(near.beckfalls)) beckFalls.update(time);
      if (due(near.rockfalls)) rockFalls.update(time);
      if (due(near.rockfolk)) rockFolk.update(time);
      if (due(near.rockcamp)) rockCamp.update(owed, night, fed, player);
      if (due(near.rockbeach)) rockBeach.update(owed);
      if (due(near.sandpit)) sandPit.update(owed, night);
      if (due(near.quarry)) quarry.update(owed, night, player);
      if (due(near.footfarm)) footFarm.update(time);
      if (due(near.sawmill)) sawmill.update(owed, night, player);
      if (due(near.footorchard)) footOrchard.update(time, night);
      if (due(near.footlookout)) footLookout.update(time);
      footFields.update(dt, player, name => (due(near[name]) ? owed : null));
      if (due(near.footflock)) footFlock.update(owed, player);
      if (due(near.oldtunnel)) oldTunnel.update(owed, night, player);
      if (due(near.footdam)) footDam.update(time, night, player);
      if (due(near.footmill)) footMill.update(time);
      if (due(near.footponds)) footPonds.update(time);
      if (due(near.mtnmine)) mtnMine.update(owed, player);
      if (due(near.mtnyard)) mtnYard.update(owed, night, player);
      if (due(near.hamlet)) hamlet.update(time);
      if (due(near.camp)) camps.update(time, night);
      if (due(near.farm)) farm.update(time);
      if (due(near.tower)) tower.update(time);
      if (due(near.windmill)) windmill.update(owed);
      if (due(near.jetty)) jetty.update(time);
      if (due(near.hut)) hut.update(time);
      if (near.railway.near) crossing.update(dt, crossingClosed, cover);
      // The steam train runs round whether or not it can be seen; its pieces are only moved while it is near.
      footTrain.update(dt, {
        player,
        // It stops short of a trailer or a load left standing on the line as it does of the car.
        towed: cover ? [...towed, ...cover.solids] : towed,
        night,
        drawn: near.foottrain.near && (!player || footTrain.distanceTo(player) < 450),
      });
      if (due(near.footstation)) footStation.update(owed, night, footTrain, player);
      footCrossings.forEach((footCrossing, k) => {
        if (near[`footcrossing-${k}`].near) footCrossing.update(dt, footTrain.crossingClosed(k), cover);
      });
      if (due(near.roadworks)) roadworks.update(owed, player);
      if (due(near.fields)) fields.update(owed, player);
      plough.update(dt, { player, others: outerRoad });
      crew.update(dt, { player, night });
      hay.update(dt, { player });
      machines.length = 0;
      machines.push(
        ...roadworks.colliders,
        ...fields.colliders,
        ...plough.colliders,
        ...crew.colliders,
        ...hay.colliders,
        ...(quarry.colliders ?? []),
        ...(sawmill.colliders ?? []),
        ...footFields.colliders,
        ...(beachWild.colliders ?? []),
      );
      if (due(near.helipad)) helipads[0].update(time, night);
      if (due(near.krystofPad)) helipads[1].update(time, night);
      if (due(near.airfield)) airfield.update(time, night, player);
      if (due(near.fjord)) fjord.update(owed);
      if (due(near.lofoten)) lofoten.update(owed, night);
      for (const [k, { id }] of FARMS.entries()) if (due(near[`farm-${id}`])) farms[k].update(time);
      if (due(near.village)) village.update(owed, player);
      if (due(near.foothouses)) footHouses.update(time, night);
      if (due(near.footsquare)) footSquare.update(owed, night, player);
      if (due(near.footgarage)) footGarage.update(night);
      if (due(near.footchateau)) footChateau.update(owed, night, player);
      if (due(near.desert)) desert.update(owed, night, player);
      if (due(near.forestcanal)) forestCanal.update(owed);
      if (due(near.forestsites)) forestSites.update(time, night, owed, player);
      if (due(near.gorgesites)) gorgeSites.update(time);
      if (due(near.newtownhouses)) newtownHouses.update?.(time, night, player);
      if (due(near.newtownsites)) newtownSites.update?.(owed, night);
      if (due(near.newtownstation)) newtownStation.update?.(owed, night, player);
      if (due(near.beachshore)) beachShore.update?.(owed);
      if (due(near.beachlight)) beachLight.update?.(owed, night);
      if (due(near.beachcamp)) beachCamp.update?.(owed, night, player);
      if (due(near.beachwild)) beachWild.update?.(owed, player);
      if (due(near.islandtown)) islandTown.update?.(time, night);
      if (due(near.islandwild)) islandWild.update?.(time, owed, player);
      if (due(near.volcano)) volcano.update?.(time, night);
      if (due(near.gorgedam)) gorgeDam.update?.(owed, night);
      if (due(near.port)) port.update?.(owed, night);
      if (due(near.shipyard)) shipyard.update?.(owed, night);
      if (due(near.porttown)) portTown.update?.(owed, night, player);
      // The ice goes on closing over behind the ship as long as it can be made out.
      if (icebreaker && due(near.seaice)) seaIce.update?.(owed, icebreaker, player ?? icebreaker, onIceBreak);
      if (due(near.iceharbour)) iceHarbour.update?.(night);
      if (due(near.iceshore)) iceShore.update?.(time, night);
      if (due(near.arcticwild)) arcticWild.update?.(time, owed, player);
      if (due(near.mtnhut)) mtnHut.update(owed, night, player);
      if (due(near.mtnrefuge)) mtnRefuge.update(owed, night);
      if (due(near.mtnlift)) mtnLift.update(owed, night, player);
      if (due(near.mtnsummit)) mtnSummit.update(owed, night);
      if (due(near.mtnclimb)) mtnClimb.update(owed, player);
      if (due(near.mtnlake)) mtnLake.update(owed, player);
      if (due(near.mtnway)) mtnWay.update(owed, night);
      if (due(near.mtnwild)) mtnWild.update(owed, player);
    },
  };
}

/**
 * Builds every landmark all at once, as the tests and the tools want them. Given `later` (see
 * later.js) and `census` (see landmarkCensus), those far from the start are left in `later`, each until the
 * `packs` its models come in are here (see placepacks.js).
 */
export const buildLandmarks = (scene, obstacles, later = null, census = undefined, packs = undefined) =>
  runToEnd(landmarkSlices(scene, obstacles, later, census, { packs }));

/**
 * Builds the landmarks a few at a time, waiting for `between(name)` after each few. Given `later`
 * (see later.js), those far from the start are left in it, to be built once the game has started,
 * where the page knows where they lie (see landmarkCensus).
 */
export const buildLandmarksInSlices = (scene, obstacles, between, later = null) =>
  runInSlices(landmarkSlices(scene, obstacles, later), between);

/**
 * Where each landmark lies, by name: the middle and radius of the sphere it reaches to and whether
 * its building gives anything back, and the `models` it asked for as it was built (see models.js), if any.
 * Worked out when the game is built (see scripts/world.mjs), so the page knows which landmarks lie far from
 * the start before it builds them, and which models each of those can't be built without. The models of a
 * landmark that is left out of it, as it reaches everywhere, are added to `asked`.
 */
export function landmarkCensus(asked = new Set()) {
  const heard = new Map();
  const { places } = runToEnd(landmarkSlices(new THREE.Scene(), [], null, undefined, { heard }));
  const census = {};
  for (const [name, { sphere, returns }] of Object.entries(places)) {
    if (!Number.isFinite(sphere.radius)) {
      for (const model of heard.get(name)) asked.add(model);
      continue;
    }
    const round = value => Math.round(value * 10) / 10;
    census[name] = { x: round(sphere.center.x), z: round(sphere.center.z), radius: round(sphere.radius), returns };
    if (heard.get(name).size) census[name].models = [...heard.get(name)].sort();
  }
  return census;
}

/**
 * The models that need not be fetched before the game can be played, going by what was heard as the world was built
 * for `census`: each by its name, with the landmarks that asked for it, every one of which waits for the game to be
 * under way. One that anything else asked for is not among them: a landmark built before the start, or whatever
 * is in `asked`, the models asked for outside the building of any landmark the census knows, as the code was loaded
 * for one. What nobody was heard asking for is not among them either. scripts/modelpack.mjs goes by this, and by
 * where each name is written.
 */
export function modelsThatWait(census, asked = new Set()) {
  const askers = new Map();
  for (const [name, { models = [] }] of Object.entries(census))
    for (const model of models) askers.set(model, [...(askers.get(model) ?? []), name]);
  const waiting = {};
  for (const [model, names] of [...askers].sort(([a], [b]) => (a < b ? -1 : 1)))
    if (!asked.has(model) && names.every(name => waitsForPlay(name, census[name]))) waiting[model] = names.sort();
  return waiting;
}
