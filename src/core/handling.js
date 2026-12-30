// How each vehicle drives: its weight, power, brakes, tyres, gears and springs. The driving
// (driving.js) and the springs (chassis.js) read these; where the axles are comes from the
// vehicle's own wheels. No Three.js here, so it can be tested on its own.

/**
 * What every vehicle has unless it says otherwise.
 * - `power`: watts per kilogram at the wheels, which sets how fast it gathers speed once moving.
 * - `pull`: the most it can accelerate in its lowest gear, m/s², and so how steep a hill it climbs.
 * - `top`, `reverse`: the fastest it is driven forwards and backwards, m/s.
 * - `offroad`: how fast it is driven over open, level grass, m/s, where the bumps hold it back:
 *   tracks and gravel roads let it go faster, and rough ground, slopes, sand, deep snow and mud
 *   slower (see driving.js). The off-roaders cross a field nearly as fast as they go on a road,
 *   the road cars and lorries more slowly, and the low two-seater and the racing car slowest.
 * - `brakes`: the hardest it brakes on a dry road, m/s².
 * - `grip`: its tyres, as a share of an ordinary road tyre's grip.
 * - `drive`: the share of the drive that goes to the front wheels (1 front, 0 rear, 0.5 all four).
 * - `traction`: how much of the grip the driven wheels may use before traction control holds them.
 * - `cornering`: how hard the tyres push back for each radian they slide sideways, per unit of
 *   the weight on them, and `understeer` how much softer the front ones are than the back.
 * - `gyration`: how hard it is to turn, as a share of what its axles alone would make it.
 * - `stability`: how firmly stability control stops it turning faster than its grip carries it
 *   round, and `slide`, how far it may slide sideways, as a share of its speed.
 * - `height`: of its weight above the ground, m, which shifts the weight between the axles, and
 *   `balance`, the share of its weight on the front wheels standing still, if not as its axles have it.
 * - `drag`: air drag, per metre.
 * - `engineBrake`: how hard the engine holds it back with the pedals up, m/s², at full revs.
 * - `lock`: how far the front wheels turn, radians, and `rearSteer`, how far the back ones turn
 *   the other way when slow, as a share of that.
 * - `climb`: the tallest rock it can drive over, m, and `crawl` how fast it creeps over one, m/s.
 * - `clearance`: how high its underside is above the ground, m.
 * - `travel`: how far each wheel can rise into its arch and drop below its rest height, m (`up`
 *   and `down`), so how far its axles flex over rocks. The body's limits grow with it.
 * - `springs`: the body's bounce, in times a second, and `damping`, from 0 to 1.
 * - `squat` and `lean`: how far the body pitches and rolls for each m/s² it speeds up, slows
 *   or is thrown sideways, radians.
 * - `gears`: how fast it goes at the top of each gear, m/s, and `shift`, how long a change takes, s.
 */
const BASE = {
  power: 30,
  pull: 6,
  top: 12.2,
  offroad: 7.4,
  reverse: 5,
  brakes: 8,
  grip: 1,
  drive: 0.5,
  traction: 0.85,
  cornering: 11,
  understeer: 0.88,
  gyration: 1,
  stability: 1,
  slide: 0.3,
  height: 0.75,
  drag: 0.0004,
  engineBrake: 1,
  lock: 0.58,
  rearSteer: 0,
  climb: 0.3,
  crawl: 2.0,
  clearance: 0.25,
  travel: { up: 0.13, down: 0.24 },
  springs: 1.4,
  damping: 0.3,
  squat: 0.0055,
  lean: 0.007,
  gears: [4, 5.9, 8.7, 11.7, 15.2],
  shift: 0.25,
};

/** Each vehicle in the garage, as it differs from the base. */
export const HANDLING = {
  // An off-road estate on big tyres, four-wheel drive, soft and tall.
  offroader: {
    offroad: 10.9,
    climb: 0.75,
    crawl: 2.6,
    clearance: 0.36,
    travel: { up: 0.17, down: 0.36 },
    springs: 1.25,
    damping: 0.28,
    lean: 0.0085,
  },
  // A pickup, a little heavier and stiffer at the back.
  pickup: {
    power: 27,
    offroad: 10,
    climb: 0.65,
    crawl: 2.4,
    clearance: 0.34,
    travel: { up: 0.17, down: 0.34 },
    springs: 1.35,
    height: 0.8,
  },
  // A tall front-wheel-drive van, unhurried: slow to pick up speed, the slowest of the cars flat out,
  // and leaning in the bends.
  van: {
    power: 23,
    pull: 5,
    balance: 0.56,
    top: 9.1,
    offroad: 7,
    drive: 1,
    grip: 0.95,
    height: 0.95,
    climb: 0.3,
    clearance: 0.2,
    springs: 1.3,
    lean: 0.0095,
    gears: [3.6, 5.4, 7.8, 10.9],
  },
  // A farm tractor: heavy, slow and geared low, with big back wheels that climb anything.
  tractor: {
    power: 16,
    pull: 6,
    balance: 0.4,
    top: 8.7,
    offroad: 7.8,
    reverse: 4,
    drive: 0.3,
    grip: 0.85,
    height: 1.05,
    climb: 0.85,
    crawl: 2.6,
    clearance: 0.45,
    travel: { up: 0.13, down: 0.34 },
    springs: 1.6,
    damping: 0.35,
    engineBrake: 1.6,
    gears: [2.4, 3.3, 5, 7.1, 10],
    shift: 0.35,
  },
  // A lorry pulling a loaded trailer: very heavy, slow to get going and to stop, on many gears.
  lorry: {
    power: 13,
    pull: 5,
    balance: 0.35,
    top: 10.9,
    offroad: 6.5,
    reverse: 3.5,
    brakes: 5.5,
    drive: 0,
    grip: 0.85,
    cornering: 8,
    gyration: 1.15,
    height: 1.25,
    drag: 0.00015,
    engineBrake: 0.8,
    lock: 0.78,
    climb: 0.42,
    crawl: 1.7,
    clearance: 0.32,
    springs: 1.15,
    damping: 0.3,
    squat: 0.004,
    lean: 0.0075,
    gears: [2.2, 2.7, 3.7, 5, 6.6, 8.5, 10.9, 13.9],
    shift: 0.45,
  },
  // A rigid lorry carrying a digger: as slow as the lorry, on a longer wheelbase, with its last
  // axle steering so it can still get round a hairpin.
  flatbed: {
    power: 14,
    pull: 5,
    balance: 0.4,
    top: 10.9,
    offroad: 6.5,
    reverse: 3.5,
    brakes: 5.8,
    drive: 0,
    grip: 0.85,
    cornering: 8,
    gyration: 1.1,
    height: 1.3,
    drag: 0.0002,
    engineBrake: 0.9,
    lock: 0.78,
    rearSteer: 0.6,
    climb: 0.42,
    crawl: 1.7,
    clearance: 0.32,
    springs: 1.2,
    damping: 0.3,
    squat: 0.004,
    lean: 0.0075,
    gears: [2.2, 2.7, 3.7, 5, 6.6, 8.5, 10.9, 13.9],
    shift: 0.45,
  },
  // An expedition truck: portal axles and huge tyres, the best of all over rocks.
  expedition: {
    power: 20,
    pull: 6,
    top: 10.9,
    offroad: 9.6,
    reverse: 4,
    brakes: 6.5,
    grip: 0.95,
    cornering: 9,
    gyration: 1.05,
    height: 1.2,
    drag: 0.0003,
    lock: 0.62,
    climb: 0.95,
    crawl: 2.6,
    clearance: 0.5,
    travel: { up: 0.17, down: 0.38 },
    springs: 1.15,
    damping: 0.3,
    lean: 0.008,
    gears: [2.6, 3.5, 5.2, 7.5, 10.1, 13.1],
    shift: 0.35,
  },
  // A rally car: light, quick and four-wheel drive, the traction control loose so it can slide.
  hyundai: {
    power: 55,
    pull: 7.5,
    top: 13.9,
    offroad: 10.4,
    brakes: 9,
    grip: 1.05,
    drive: 0.42,
    traction: 0.97,
    cornering: 13,
    understeer: 0.95,
    gyration: 0.9,
    stability: 0.45,
    slide: 0.6,
    height: 0.5,
    climb: 0.3,
    clearance: 0.22,
    springs: 1.6,
    damping: 0.36,
    squat: 0.004,
    lean: 0.005,
    gears: [4.6, 6.3, 8.7, 11.3, 14.4, 18.3],
    shift: 0.12,
  },
  // A racing coupe: quick, flat in the bends and calm with it.
  mercedes: {
    power: 66,
    pull: 7.8,
    top: 15.2,
    offroad: 5.7,
    brakes: 10,
    grip: 1.18,
    drive: 0,
    traction: 0.92,
    cornering: 15,
    understeer: 0.94,
    gyration: 0.94,
    stability: 0.85,
    slide: 0.4,
    height: 0.43,
    drag: 0.0003,
    climb: 0.18,
    clearance: 0.13,
    springs: 2.1,
    damping: 0.42,
    squat: 0.0024,
    lean: 0.0028,
    gears: [5.8, 7.7, 10.4, 13.5, 17, 20.9],
    shift: 0.12,
  },
  // A little roadster: light and nimble, rear-wheel drive, low to the ground.
  miata: {
    power: 40,
    pull: 6.5,
    top: 13.1,
    offroad: 6.1,
    brakes: 9,
    drive: 0,
    traction: 0.9,
    cornering: 13,
    understeer: 0.92,
    gyration: 0.92,
    stability: 0.7,
    slide: 0.45,
    height: 0.45,
    drag: 0.00035,
    climb: 0.18,
    clearance: 0.13,
    springs: 1.7,
    damping: 0.36,
    squat: 0.004,
    lean: 0.0055,
    gears: [4.6, 6.6, 9.6, 12.6, 16.5],
    shift: 0.18,
  },
  // A modern wrecker: a big diesel and four-wheel drive, steady rather than quick, geared to pull a
  // car behind it, on back wheels that are twins.
  towtruck: {
    offroad: 9.1,
    power: 24,
    pull: 6.2,
    top: 11.5,
    reverse: 4.5,
    brakes: 7,
    drive: 0.4,
    grip: 0.95,
    cornering: 10,
    gyration: 1.05,
    height: 0.95,
    drag: 0.0003,
    lock: 0.6,
    climb: 0.5,
    crawl: 2.2,
    clearance: 0.3,
    springs: 1.3,
    lean: 0.008,
    gears: [3.1, 4.5, 6.9, 9.5, 12.4],
    shift: 0.26,
  },
  // A little trail car: light and short, its front wheels turning further than any other's, and
  // geared low enough to climb almost as well as the big ones.
  shorty: {
    offroad: 10.4,
    power: 30,
    pull: 6.5,
    top: 11.7,
    cornering: 12,
    gyration: 0.9,
    height: 0.8,
    lock: 0.7,
    climb: 0.8,
    crawl: 2.6,
    clearance: 0.36,
    travel: { up: 0.17, down: 0.36 },
    springs: 1.4,
    lean: 0.009,
    gears: [3.4, 5.2, 7.8, 10.4, 13.5],
  },
  // A six-wheeled army lorry: very heavy and slow, all six wheels driven on huge single tyres, each
  // rising and falling on its own, climbing whatever the expedition truck does.
  sixwheeler: {
    offroad: 9.1,
    power: 17,
    pull: 6,
    balance: 0.45,
    top: 10,
    reverse: 4,
    brakes: 6,
    grip: 0.95,
    cornering: 9,
    gyration: 1.1,
    height: 1.25,
    drag: 0.0003,
    engineBrake: 1.2,
    lock: 0.7,
    climb: 0.95,
    crawl: 1.7,
    clearance: 0.5,
    travel: { up: 0.17, down: 0.38 },
    springs: 1.15,
    damping: 0.3,
    squat: 0.004,
    lean: 0.008,
    gears: [2.4, 3.3, 5, 7.1, 10],
    shift: 0.4,
  },
  // A rock crawler: slow and geared very low, on huge soft tyres that grip and flex further than
  // any other's, its back wheels steering too at a crawl. It climbs the tallest rocks of all.
  crawler: {
    offroad: 7.8,
    power: 26,
    pull: 7,
    top: 8.3,
    reverse: 4,
    grip: 1.08,
    traction: 0.95,
    cornering: 11,
    gyration: 0.95,
    height: 0.75,
    engineBrake: 1.5,
    lock: 0.62,
    rearSteer: 0.9,
    climb: 1.0,
    crawl: 2.0,
    clearance: 0.5,
    travel: { up: 0.2, down: 0.46 },
    springs: 1.0,
    damping: 0.34,
    lean: 0.009,
    gears: [2.2, 3.1, 4.9, 6.6, 8.3],
    shift: 0.3,
  },
  // A small mountain truck: narrow and very high off the ground on its portal axles, geared low,
  // a good climber.
  mountaintruck: {
    offroad: 8.7,
    power: 22,
    pull: 6.5,
    top: 9.6,
    reverse: 4,
    brakes: 7,
    grip: 0.95,
    cornering: 10,
    height: 1.0,
    engineBrake: 1.2,
    lock: 0.66,
    climb: 0.9,
    crawl: 2.4,
    clearance: 0.46,
    travel: { up: 0.17, down: 0.38 },
    springs: 1.3,
    damping: 0.32,
    lean: 0.009,
    gears: [2.4, 3.3, 5, 7.1, 9.6],
    shift: 0.3,
  },
  // A police patrol car, an SUV with all four wheels driven: quick and sure-footed on the road,
  // firm in the bends, and good over rough ground.
  police: {
    power: 36,
    pull: 6.5,
    top: 13.1,
    offroad: 10.4,
    brakes: 8.5,
    grip: 1.02,
    cornering: 12,
    gyration: 0.95,
    height: 0.7,
    climb: 0.65,
    crawl: 2.4,
    clearance: 0.3,
    travel: { up: 0.15, down: 0.32 },
    springs: 1.45,
    damping: 0.32,
    lean: 0.0075,
    gears: [4.2, 6.1, 8.9, 11.8, 15.2],
    shift: 0.2,
  },
  // The rapid-response car, the police car's SUV on softer springs: as quick and sure-footed, and
  // a little better still off the road.
  rv: {
    power: 36,
    pull: 6.8,
    top: 13.1,
    offroad: 10.9,
    brakes: 8.5,
    grip: 1.02,
    cornering: 12,
    gyration: 0.95,
    height: 0.7,
    climb: 0.68,
    crawl: 2.4,
    clearance: 0.3,
    travel: { up: 0.15, down: 0.32 },
    springs: 1.4,
    damping: 0.32,
    lean: 0.0075,
    gears: [4.2, 6.1, 8.9, 11.8, 15.2],
    shift: 0.2,
  },
  // An ambulance, a tall van: a little slower than the cars, unhurried to pick up speed, and
  // leaning in the bends like the camper.
  ambulance: {
    power: 25,
    pull: 5.5,
    balance: 0.52,
    top: 10.4,
    offroad: 7.4,
    brakes: 7.5,
    drive: 0.15,
    grip: 0.95,
    gyration: 1.05,
    height: 1.0,
    climb: 0.35,
    clearance: 0.22,
    springs: 1.3,
    lean: 0.0095,
    gears: [3.8, 5.6, 8.2, 11.1, 13.9],
  },
  // A fire engine on a heavy lorry with all four wheels driven and big tyres: slow to get going
  // and to stop, wide in the turns, but at home on rough ground like the six-wheeled truck.
  fireengine: {
    offroad: 8.7,
    power: 15,
    pull: 6,
    balance: 0.48,
    top: 10,
    reverse: 4,
    brakes: 5.6,
    grip: 0.95,
    cornering: 8.5,
    gyration: 1.15,
    height: 1.3,
    drag: 0.0003,
    engineBrake: 1.2,
    lock: 0.66,
    climb: 0.9,
    crawl: 1.7,
    clearance: 0.5,
    travel: { up: 0.17, down: 0.38 },
    springs: 1.15,
    damping: 0.3,
    squat: 0.004,
    lean: 0.008,
    gears: [2.4, 3.3, 5, 7.1, 10],
    shift: 0.4,
  },
  // A dune buggy: very light, its engine over fat back tyres, soft and long in the springs. It skips
  // over sand and grass almost as fast as over a track, and climbs most rocks.
  dunebuggy: {
    power: 42,
    pull: 7.2,
    top: 12.6,
    offroad: 11.1,
    balance: 0.42,
    drive: 0,
    traction: 0.96,
    cornering: 11.5,
    gyration: 0.9,
    stability: 0.7,
    slide: 0.5,
    height: 0.6,
    lock: 0.62,
    climb: 0.7,
    crawl: 2.6,
    clearance: 0.36,
    travel: { up: 0.17, down: 0.36 },
    springs: 1.3,
    damping: 0.3,
    lean: 0.007,
    gears: [4, 6.1, 9.1, 12.6],
    shift: 0.2,
  },
};

/** The off-roader's wheels, where they are when no vehicle is given. */
const OFFROADER_WHEELS = [-0.8, 0.8].flatMap(x => [-1.25, 1.25].map(z => ({ x, z })));

/**
 * The handling of the vehicle called `name`, with its axles from its `wheels` ({ x, z } each, the
 * front ones ahead of its middle, at negative z): `front` and `rear`, how far its front and back
 * axles are from its middle (a pair of back axles counting as one between them), `wheelbase`
 * and `track`, how far apart its wheels are across.
 */
export function handlingOf(name = 'offroader', wheels = OFFROADER_WHEELS) {
  const mean = list => list.reduce((sum, z) => sum + z, 0) / list.length;
  const zs = wheels.map(wheel => wheel.z);
  const front = -mean(zs.filter(z => z < 0));
  const rear = mean(zs.filter(z => z >= 0));
  const track = 2 * Math.max(...wheels.map(wheel => Math.abs(wheel.x)));
  return { name, ...BASE, ...HANDLING[name], front, rear, wheelbase: front + rear, track };
}

/** The off-roader, the vehicle every game starts in and the one a car without its own handling drives like. */
export const DEFAULT_HANDLING = handlingOf();
