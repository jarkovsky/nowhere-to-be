// The first responders' bases, where each of them parks up. While one is driven, the bay at its
// base has a ring on the ground with an arrow bobbing over it, and its picture is on the maps;
// stopped in the ring, it parks there (see core/parkup.js and world/basebay.js). Each base is one
// line: the vehicle that parks there, where the middle of its bay is, and the heading a vehicle
// parked in it faces (as the car's: 0 faces -Z, and it turns anticlockwise as it grows), and for a
// base at a place on the map, that place, whose picture gives way to the base's while it shows;
// for a bay under a roof, how high over the ground its arrow bobs, clear over the roof.
import { NEWTOWN, VILLAGE } from './layout.js';
import { headingOf } from './path.js';

/**
 * The fire station's bay in the village: on its apron in front of the left of its two doors, where
 * the village's own fire engine stands, facing the road, its back clear of the eaves.
 */
export const FIRE_STATION_BAY = (() => {
  const { x, z, rotation } = VILLAGE.fireStation;
  const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
  // Across from the middle of the station's front, and out from it.
  const [across, out] = [-2.6, 5.7];
  return { x: x + across * cos + out * sin, z: z - across * sin + out * cos, heading: headingOf(sin, cos) };
})();

export const BASES = [
  { vehicle: 'fireengine', ...FIRE_STATION_BAY },
  // The new town's police station, its bay in the yard, and its hospital, its bay under the canopy.
  { vehicle: 'police', place: 'newtown-police', ...NEWTOWN.policeBay },
  {
    vehicle: 'ambulance',
    place: 'newtown-hospital',
    arrow: NEWTOWN.hospital.canopy.height + 1.9,
    ...NEWTOWN.ambulanceBay,
  },
  // The rapid-response car sets out from the hospital too, and shares its bay.
  {
    vehicle: 'rv',
    place: 'newtown-hospital',
    arrow: NEWTOWN.hospital.canopy.height + 1.9,
    ...NEWTOWN.ambulanceBay,
  },
];
