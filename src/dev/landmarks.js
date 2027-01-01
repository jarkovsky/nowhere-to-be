// Every landmark's builder by name, for the object viewer and the geometry checks.
import * as THREE from 'three';
import { buildBridge } from '../world/landmarks/bridge.js';
import { buildTunnel } from '../world/landmarks/tunnel.js';
import { runToEnd } from '../core/slices.js';
import { FAR_LANDS } from '../world/farlands.js';
import { farWaySlices } from '../world/landmarks/farways.js';
import { buildVallavik } from '../world/landmarks/vallavik.js';
import { buildWaterfall } from '../world/landmarks/waterfall.js';
import { buildCampsites } from '../world/landmarks/camp.js';
import { buildFarm } from '../world/landmarks/farm.js';
import { buildTower } from '../world/landmarks/tower.js';
import { buildWindmill } from '../world/landmarks/windmill.js';
import { buildJetty } from '../world/landmarks/jetty.js';
import { buildOxbow } from '../world/landmarks/oxbow.js';
import { buildHut } from '../world/landmarks/hut.js';
import { buildBunkers } from '../world/landmarks/bunkers.js';
import { buildRailway } from '../world/landmarks/railway.js';
import { buildRoadworks } from '../world/landmarks/roadworks.js';
import { buildHelipad } from '../world/landmarks/helipad.js';
import { buildChapel } from '../world/landmarks/chapel.js';
import { buildSummit } from '../world/landmarks/summit.js';
import { buildFarmsteadYard, buildFields } from '../world/landmarks/fields.js';
import { buildAirfield } from '../world/landmarks/airfield.js';
import { buildRockArch, buildRockGate } from '../world/landmarks/rockgate.js';
import { buildFjord } from '../world/landmarks/fjord.js';
import { buildLofoten } from '../world/landmarks/lofoten.js';
import { buildFarm as buildOutlandFarm } from '../world/landmarks/farms.js';
import { buildVillage } from '../world/landmarks/village.js';
import { buildDepot } from '../world/landmarks/depot.js';
import { buildDesert } from '../world/landmarks/desert.js';
import { buildOrchard } from '../world/landmarks/orchard.js';
import { buildSnowman } from '../world/landmarks/snowman.js';
import { buildLookout } from '../world/landmarks/lookout.js';
import { buildFishing } from '../world/landmarks/fishing.js';
import { buildCrash } from '../world/landmarks/crash.js';
import { buildMine } from '../world/landmarks/mine.js';
import { buildLogging } from '../world/landmarks/logging.js';
import { buildShallows, buildSpan } from '../world/landmarks/spans.js';
import { buildBeckFalls } from '../world/landmarks/beckfalls.js';
import { buildCastle } from '../world/landmarks/castle.js';
import { buildHamlet } from '../world/landmarks/hamlet.js';
import { buildRoughGround } from '../world/landmarks/roughground.js';
import { ROCK_DISTRICTS, buildRockDistrict } from '../world/landmarks/rocktowers.js';
import { buildRockCastle } from '../world/landmarks/rockcastle.js';
import { RIB_WALLS, ribWallSlices } from '../world/landmarks/rockwalls.js';
import { buildRockTunnel } from '../world/landmarks/rocktunnel.js';
import { buildRockFalls } from '../world/landmarks/rockfalls.js';
import { buildRockFolk } from '../world/landmarks/rockfolk.js';
import {
  FOOT_LINESIDE_SECTORS,
  FOOT_TRACK_SECTORS,
  buildFootCrossing,
  buildFootLineside,
  buildFootPortals,
  buildFootTrack,
  buildFootViaduct,
  viaductHeight,
} from '../world/landmarks/footline.js';
import { buildFootStation, buildFootTrain } from '../world/landmarks/footstation.js';
import { buildFootHouses } from '../world/landmarks/foothouses.js';
import { buildFootSquare } from '../world/landmarks/footsquare.js';
import { buildFootGarage } from '../world/landmarks/footgarage.js';
import { buildFootChateau } from '../world/landmarks/footchateau.js';
import { buildOldTunnel } from '../world/landmarks/oldtunnel.js';
import { buildFootDam } from '../world/landmarks/footdam.js';
import { buildFootMill } from '../world/landmarks/footmill.js';
import { buildFootPonds } from '../world/landmarks/footponds.js';
import {
  MOUNTAIN_RAIL_SECTORS,
  buildIce,
  buildMountainRails,
  buildPoles,
  buildSnowWalls,
} from '../world/landmarks/mountains.js';
import { buildAlpineHut, buildRefuge } from '../world/landmarks/alpinehut.js';
import { buildChairlift } from '../world/landmarks/chairlift.js';
import { buildSummitTop } from '../world/landmarks/summittop.js';
import { buildIcefallFoot } from '../world/landmarks/icefoot.js';
import { buildFrozenLake } from '../world/landmarks/frozenlake.js';
import { buildWayside } from '../world/landmarks/wayside.js';
import { buildAlpineWild } from '../world/landmarks/alpinewild.js';
import { buildForestCanal } from '../world/landmarks/forestcanal.js';
import { buildForestSites, buildForestTower } from '../world/landmarks/forestsites.js';
import { buildGorgeCastle } from '../world/landmarks/gorgecastle.js';
import { buildGorgeDam } from '../world/landmarks/gorgedam.js';
import { buildGorgeSites } from '../world/landmarks/gorgesites.js';
import { arcticWildSlices } from '../world/landmarks/arcticwild.js';
import { glacierSlices, iceHarbourSlices, iceShoreSlices } from '../world/landmarks/frozensea.js';
import { buildFarIce, seaIceSlices } from '../world/seaice.js';
import { buildNewtownStreets } from '../world/landmarks/newtownstreets.js';
import { buildNewtownHouses } from '../world/landmarks/newtownhouses.js';
import { buildNewtownSites } from '../world/landmarks/newtownsites.js';
import { buildNewtownStation } from '../world/landmarks/newtownstation.js';
import { buildBeachShore } from '../world/landmarks/beachshore.js';
import { buildBeachLight } from '../world/landmarks/beachlight.js';
import { buildBeachRocks } from '../world/landmarks/beachrocks.js';
import { buildBeachCamp } from '../world/landmarks/beachcamp.js';
import { buildBeachWild } from '../world/landmarks/beachwild.js';
import { buildHeaps } from '../world/heaps.js';
import { buildMountainMine } from '../world/landmarks/mtnmine.js';
import { buildMountainYard } from '../world/landmarks/mtnyard.js';
import { CRITTER_HOMES } from '../world/landmarks/critterhomes.js';
import { buildSigns } from '../world/landmarks/signs.js';
import { buildRockCamp } from '../world/landmarks/rockcamp.js';
import { buildRockBeach } from '../world/landmarks/rockbeach.js';
import { buildSandPit } from '../world/landmarks/sandpit.js';
import { buildQuarry } from '../world/landmarks/quarry.js';
import { buildFootFarm } from '../world/landmarks/footfarm.js';
import { buildSawmill } from '../world/landmarks/sawmill.js';
import { buildFootOrchard } from '../world/landmarks/footorchard.js';
import { buildFootLookout } from '../world/landmarks/footlookout.js';
import { buildFootFields } from '../world/landmarks/footfields.js';
import { buildFootFlock } from '../world/landmarks/footflock.js';
import { buildHarbour } from '../world/landmarks/harbour.js';
import { buildIsland } from '../world/landmarks/island.js';
import { buildIslandTown } from '../world/landmarks/islandtown.js';
import { buildPortTown } from '../world/landmarks/porttown.js';
import { FARMS, FOOTHILLS, HELIPAD, KRYSTOF, SPANS } from '../world/layout.js';
import { drivingHeight, waterLevel } from '../world/terrain.js';

/** What things stand on: the ground, the decks and heaps the car drives on, still water or the foothills' viaduct. */
export const standing = (x, z) =>
  Math.max(drivingHeight(x, z), waterLevel(x, z), viaductHeight(x, z, true) ?? -Infinity);

/** The highest the car's wheels can be at a point, up on the rock fin too, and on the foothills' viaduct's sleepers where nothing but a derailed train could go. */
export const reachable = (x, z) => Math.max(drivingHeight(x, z, Infinity), viaductHeight(x, z, true) ?? -Infinity);

/** A landmark the game builds a slice at a time, built at once: nothing here runs slices that are handed back. */
const atOnce = slices => (group, obstacles) => runToEnd(slices(group, obstacles));

export const LANDMARKS = {
  bridge: buildBridge,
  tunnel: buildTunnel,
  vallavik: buildVallavik,
  waterfall: buildWaterfall,
  camp: buildCampsites,
  farm: buildFarm,
  tower: buildTower,
  windmill: buildWindmill,
  jetty: buildJetty,
  oxbow: buildOxbow,
  hut: buildHut,
  bunkers: buildBunkers,
  railway: buildRailway,
  roadworks: (scene, obstacles) => {
    // The machines take their places on the first update.
    const roadworks = buildRoadworks(scene, obstacles);
    roadworks.update(0.016, { x: 0, z: 0, speed: 0, heading: 0 });
    return roadworks;
  },
  helipad: (scene, obstacles) => buildHelipad(scene, obstacles, HELIPAD),
  krystofPad: (scene, obstacles) => buildHelipad(scene, obstacles, KRYSTOF.pad),
  chapel: buildChapel,
  orchard: buildOrchard,
  lofoten: buildLofoten,
  snowman: buildSnowman,
  fishing: buildFishing,
  summit: buildSummit,
  fields: (scene, obstacles) => {
    // The tractors and the combine take their places in the fields on the first update.
    const fields = buildFields(scene, obstacles);
    fields.update(0.016, { x: 0, z: 0, speed: 0, heading: 0 });
    return fields;
  },
  farmsteadyard: buildFarmsteadYard,
  airfield: buildAirfield,
  rockgate: buildRockGate,
  rockarch: buildRockArch,
  fjord: buildFjord,
  ...Object.fromEntries(
    FARMS.map(({ id }) => [`farm-${id}`, (group, obstacles) => buildOutlandFarm(id, group, obstacles)]),
  ),
  village: buildVillage,
  depot: buildDepot,
  desert: buildDesert,
  lookout: buildLookout,
  crash: buildCrash,
  mine: buildMine,
  logging: buildLogging,
  ...Object.fromEntries(
    SPANS.map(span => [`span-${span.id}`, (group, obstacles) => buildSpan(span, group, obstacles)]),
  ),
  shallows: buildShallows,
  beckfalls: buildBeckFalls,
  castle: buildCastle,
  hamlet: buildHamlet,
  roughground: buildRoughGround,
  heaps: scene => buildHeaps(scene),
  rockcastle: buildRockCastle,
  rocktunnel: buildRockTunnel,
  rockfalls: buildRockFalls,
  rockfolk: buildRockFolk,
  foothouses: buildFootHouses,
  footsquare: buildFootSquare,
  footgarage: buildFootGarage,
  footchateau: buildFootChateau,
  oldtunnel: buildOldTunnel,
  footdam: buildFootDam,
  footmill: buildFootMill,
  footponds: buildFootPonds,
  ...Object.fromEntries(ROCK_DISTRICTS.map(district => [`rocks-${district}`, buildRockDistrict(district)])),
  ...Object.fromEntries(CRITTER_HOMES.map(home => [`critter-${home.id}`, home.build])),
  ...Object.fromEntries(Array.from({ length: FOOT_TRACK_SECTORS }, (_, k) => [`foottrack-${k}`, buildFootTrack(k)])),
  ...Object.fromEntries(
    Array.from({ length: FOOT_LINESIDE_SECTORS }, (_, k) => [`footside-${k}`, buildFootLineside(k)]),
  ),
  footviaduct: buildFootViaduct,
  footportals: buildFootPortals,
  footstation: buildFootStation,
  foottrain: buildFootTrain({ whistle: () => {} }),
  ...Object.fromEntries(FOOTHILLS.crossings.map((_, k) => [`footcrossing-${k}`, buildFootCrossing(k)])),
  // The mountains' walls of snow, poles, ice and rails.
  mtnwalls: buildSnowWalls,
  mtnpoles: buildPoles,
  mtnice: buildIce,
  ...Object.fromEntries(
    Array.from({ length: MOUNTAIN_RAIL_SECTORS }, (_, k) => [`mtnrails-${k}`, buildMountainRails(k)]),
  ),
  // The rock of the winter mountains. (Rock laid in blocks, in the gorge and beside the roads to the far
  // lands, is not here: the checks take each of its ledges on a steep slope for a floor to sink into.)
  ...Object.fromEntries(
    Object.keys(RIB_WALLS).map(name => [`ribs-${name}`, group => runToEnd(ribWallSlices(name)(group))]),
  ),
  // The mine through the ridge in the mountains' far valley.
  mtnmine: buildMountainMine,
  // Its yard, in front of the south portal.
  mtnyard: buildMountainYard,
  // And the life in them.
  mtnhut: buildAlpineHut,
  mtnrefuge: buildRefuge,
  mtnlift: buildChairlift,
  mtnsummit: buildSummitTop,
  mtnclimb: buildIcefallFoot,
  mtnlake: buildFrozenLake,
  mtnway: buildWayside,
  mtnwild: buildAlpineWild,
  forestsites: buildForestSites,
  foresttower: buildForestTower,
  gorgecastle: buildGorgeCastle,
  gorgedam: buildGorgeDam,
  gorgesites: buildGorgeSites,
  iceharbour: atOnce(iceHarbourSlices),
  iceshore: atOnce(iceShoreSlices),
  glacier: atOnce(glacierSlices),
  arcticwild: atOnce(arcticWildSlices),
  seaice: atOnce(seaIceSlices),
  farice: buildFarIce,
  newtownstreets: buildNewtownStreets,
  newtownhouses: buildNewtownHouses,
  newtownsites: buildNewtownSites,
  newtownstation: buildNewtownStation,
  beachshore: buildBeachShore,
  beachlight: buildBeachLight,
  beachrocks: buildBeachRocks,
  beachcamp: buildBeachCamp,
  beachwild: buildBeachWild,
  // The roads out to the far lands, up to the border.
  ...Object.fromEntries(FAR_LANDS.map(land => [`farway-${land.id}`, group => runToEnd(farWaySlices(land)(group))])),
  forestcanal: (scene, obstacles) => {
    // The logs take their places on the canal on the first update.
    const canal = buildForestCanal(scene, obstacles);
    canal.update(0.016);
    return canal;
  },
  // The rock town's camp on the square, its beach and its sand pit.
  rockcamp: buildRockCamp,
  rockbeach: buildRockBeach,
  sandpit: buildSandPit,
  // The foothills' quarry, farm, sawmill, orchard, lookout hill, flock and fields.
  quarry: buildQuarry,
  footfarm: buildFootFarm,
  sawmill: buildSawmill,
  footorchard: buildFootOrchard,
  footlookout: buildFootLookout,
  footflock: buildFootFlock,
  ...Object.fromEntries(
    ['wheat', 'barley', 'meadow'].map(part => [
      `foot${part}`,
      (group, obstacles) => buildFootFields(group, obstacles, part),
    ]),
  ),
  // The harbour and the island off the east coast.
  harbour: buildHarbour,
  porttown: buildPortTown,
  island: buildIsland,
  islandtown: buildIslandTown,
  // The signs all over the world. Two of them hang on the tunnel's portal and the hut, which say where.
  signs: group => {
    const [tunnel, hut] = [buildTunnel(new THREE.Group(), []), buildHut(new THREE.Group(), [])];
    return buildSigns(group, { tunnelPortal: tunnel.portal, hutBoard: hut.nameBoard });
  },
};
