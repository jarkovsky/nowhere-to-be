// The first responders' bases, where each of them parks up. While one is driven, the bay at its
// base has a ring on the ground with an arrow bobbing over it, and its picture is on the maps;
// stopped in the ring, it parks there (see core/parkup.js and world/basebay.js). Each base is one
// line: the `vehicles` that park there, whose first the base is known by, where the middle of its bay is, and the heading a vehicle
// parked in it faces (as the car's: 0 faces -Z, and it turns anticlockwise as it grows), and for a
// base at a place on the map, that place, whose picture gives way to the base's while it shows;
// for a bay under a roof, how high over the ground its arrow bobs, clear over the roof; and `door`,
// where the place answers from, which the camera turns to. A base whose place is driven into has a
// second bay, `inside`: once parked in the first, the vehicle is shown on to that one, which takes it
// from `reach` away though its ring is drawn `ring` across, and until it has been `away` metres from it. It has
// one way in and out, so the vehicle backs `out` of it: straight to `at`, and round from there to face `heading`
// (see backOut in core/stops.js).
import { NEWTOWN, VILLAGE } from './layout.js';
import { headingOf } from './path.js';

/** A place in front of the fire station in the village: `across` from the middle of its front, and `out` from it. */
function atStation(across, out) {
  const { x, z, rotation } = VILLAGE.fireStation;
  const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
  return { x: x + across * cos + out * sin, z: z - across * sin + out * cos };
}

/**
 * The fire station's bay in the village: on its apron in front of the left of its two doors, where
 * the village's own fire engine stands, facing the road, its back clear of the eaves.
 */
export const FIRE_STATION_BAY = {
  ...atStation(VILLAGE.fireStation.bay, 7),
  heading: headingOf(Math.sin(VILLAGE.fireStation.rotation), Math.cos(VILLAGE.fireStation.rotation)),
};
const FIRE_STATION_DOOR = atStation(-2, 1);
/** The bay in its hall, half way in, which it is driven into nose first and backs out of again. */
export const FIRE_STATION_HALL = {
  ...atStation(VILLAGE.fireStation.bay, -8.8),
  heading: FIRE_STATION_BAY.heading + Math.PI,
  via: [atStation(VILLAGE.fireStation.bay, 2.6)],
  ring: 1.9,
  reach: 3.6,
  away: 30,
  arrow: 4,
  // Out of the yard and tail round on to the road, in the lane on this side of it.
  out: { at: atStation(VILLAGE.fireStation.bay, 22.6), steer: -1, heading: FIRE_STATION_BAY.heading + Math.PI * 1.5 },
};

export const BASES = [
  { vehicles: ['fireengine'], door: FIRE_STATION_DOOR, ...FIRE_STATION_BAY, inside: FIRE_STATION_HALL },
  // The new town's police station, its bay in the yard, and its hospital, its bay under the canopy.
  {
    vehicles: ['police'],
    place: 'newtown-police',
    door: { x: NEWTOWN.policeBay.x, z: NEWTOWN.police.building.z1 + 2 },
    ...NEWTOWN.policeBay,
  },
  // The rapid-response car sets out from the hospital too, and shares its bay.
  {
    vehicles: ['ambulance', 'rv'],
    place: 'newtown-hospital',
    arrow: NEWTOWN.hospital.canopy.height + 1.9,
    door: { x: NEWTOWN.hospital.canopy.x0, z: NEWTOWN.ambulanceBay.z },
    ...NEWTOWN.ambulanceBay,
  },
];
