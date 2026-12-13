// Where the vehicles that only the tow truck takes away stand (see core/wheellift.js), the
// workshops they are taken to and the scrapyard the wrecks go to. Each stands where such a vehicle
// would: a car with a flat tyre on the verge, old cars in farmyards, a van that won't start on the
// fish quay, a little car in the island's town, rusty wrecks at the quarry, the old mine and out in
// the desert, a camper van at the edge of the mountain hut's car park, and cars, vans and campers
// broken down in every other land; and the big ones: a bus on the verge of the upland road, the
// foothills' little bus, a tanker on the harbour's quay, a timber lorry in the forest, a tipper
// by the roadworks and a tractor at the horse farm. Every one stands on level ground well clear of
// the roads and tracks, so nothing it stands on can hold up a car going past, with room to back up
// to it.
import { localFrame } from './build.js';
import { DEPOT, DESERT, FOOTHILLS, HARBOUR, OUTER_ROAD, RING_ROAD } from './layout.js';
import { headingOf } from './path.js';

/** How far from the middle of the road the car on the verge stands, as a broken-down car on the rope does. */
const VERGE = 6.4;

/** The car on the verge of the upland road, facing along it the way the traffic on that side goes. */
const verge = (() => {
  const s = 2310;
  const p = RING_ROAD.offset(s, VERGE);
  return { x: p.x, z: p.z, heading: headingOf(p.dx, p.dz) + 0.08 };
})();

/**
 * The vehicles, each at its spot: `model` is the traffic's model it is (see vehicles/traffic.js),
 * `paint` the muted colour it is painted in, `kind` 'mend' for one to be mended at a workshop and
 * 'scrap' for a wreck. `flat` lists the wheels (by their place in the model's list) that are flat,
 * and `bonnet` is set for one standing with its bonnet up.
 */
export const TOW_JOBS = [
  { id: 'verge', model: 'saloon', paint: '#8da3ad', kind: 'mend', ...verge, flat: [0] },
  { id: 'farm', model: 'saloon', paint: '#93a184', kind: 'mend', x: -78, z: -3.5, heading: 1.833, bonnet: true },
  { id: 'foot-farm', model: 'offroader', paint: '#8f8a66', kind: 'mend', x: -981, z: 755, heading: 3.049 },
  { id: 'harbour', model: 'van', paint: '#d9d4c4', kind: 'mend', x: 1192, z: 78, heading: Math.PI },
  { id: 'island', model: 'saloon', paint: '#d8c48e', kind: 'mend', x: 1567.5, z: 516, heading: -2.713, bonnet: true },
  { id: 'quarry', model: 'pickup', paint: '#8a5f45', kind: 'scrap', x: -615, z: 1152, heading: 2.4, flat: [0, 3] },
  { id: 'mine', model: 'saloon', paint: '#7e5a44', kind: 'scrap', x: -218.5, z: -639, heading: 1.833, flat: [1, 2] },
  { id: 'hut', model: 'camper', paint: '#9cb0a6', kind: 'mend', x: -239.5, z: -1256, heading: 0.35 },
  { id: 'lakeland', model: 'camper', paint: '#b3a582', kind: 'mend', x: 935, z: 1010, heading: -1.586 },
  { id: 'rocktown', model: 'saloon', paint: '#a8868c', kind: 'mend', x: 820, z: -670, heading: 0.893, bonnet: true },
  { id: 'desert', model: 'pickup', paint: '#9a7052', kind: 'scrap', x: -300, z: 795, heading: 2.759, flat: [1] },
  { id: 'lofoten', model: 'van', paint: '#cfd6cf', kind: 'mend', x: -1080, z: -1075, heading: -0.49 },
  { id: 'gorge', model: 'offroader', paint: '#7f8f9a', kind: 'mend', x: 220, z: 1410, heading: -1.865 },
  { id: 'vallavik', model: 'saloon', paint: '#9aa58c', kind: 'mend', x: -682, z: -407, heading: -0.749, flat: [2] },
  { id: 'mountain-mine', model: 'pickup', paint: '#7f95a6', kind: 'mend', x: 248, z: -1184, heading: 1.512 },
  // The big ones, taken up by their front wheels only.
  { id: 'bus', model: 'bus', paint: '#6f8fa3', kind: 'mend', heavy: true, x: 403, z: 453, heading: -2.312 },
  {
    id: 'foot-bus',
    model: 'countryBus',
    paint: '#7d9a84',
    kind: 'mend',
    heavy: true,
    x: -749,
    z: 840,
    heading: -2.307,
  },
  { id: 'tanker', model: 'tanker', paint: '#5f7f95', kind: 'mend', heavy: true, x: 1165, z: -100, heading: 1.571 },
  {
    id: 'timber',
    model: 'timberLorry',
    paint: '#6d7f5f',
    kind: 'mend',
    heavy: true,
    x: -1194,
    z: -14,
    heading: -2.775,
  },
  { id: 'tipper', model: 'tipper', paint: '#c98f4a', kind: 'mend', heavy: true, x: -558, z: 156, heading: 1.805 },
  { id: 'tractor', model: 'tractor', paint: '#7a8f58', kind: 'mend', heavy: true, x: 608, z: 561, heading: 2.408 },
];

/** A place `lx` across and `lz` out from the front of `frame`, with the way along its front. */
function bayIn(id, frame, lx, lz) {
  const at = localFrame(frame.x, frame.z, frame.rotation);
  const here = at(lx, lz);
  const along = at(lx + 1, lz);
  return { id, x: here.x, z: here.z, heading: headingOf(along.x - here.x, along.z - here.z) };
}

/**
 * The workshops a car is mended at: the bay at the left-hand end of the depot's yard and the one
 * at the far end of the petrol station's forecourt from its pumps (as a broken-down car on the rope
 * is taken to), and the same end of the forecourts of the garage in the foothills' village and the
 * petrol station on the harbour's road. `big` is set for one with room round its ring for a bus or a
 * lorry to be set down and drive off.
 */
export const TOW_WORKSHOPS = [
  { ...bayIn('depot', DEPOT, -17, 6), big: true },
  { ...bayIn('station', DESERT.station, -10.5, 6.5), big: true },
  { ...bayIn('foothills garage', FOOTHILLS.garage, -10, 3), big: true },
  { ...bayIn('harbour garage', HARBOUR.garage, -10.5, 6.5), big: true },
];

/**
 * The scrapyard: a stack of old car bodies on the open ground off the outer road on the way to the
 * foothills, its front to the road, with the ring a wreck is set down in in front of the stack.
 */
export const SCRAPYARD = (() => {
  const [x, z] = [-622, 608];
  const near = OUTER_ROAD.nearest(x, z).sample;
  // Its +Z faces the road.
  const rotation = Math.atan2(near.x - x, near.z - z);
  const at = localFrame(x, z, rotation);
  const ring = at(0, 3);
  return { x, z, rotation, ring: { x: ring.x, z: ring.z, scrap: true, id: 'scrapyard' } };
})();
