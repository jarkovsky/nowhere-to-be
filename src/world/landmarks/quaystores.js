// What stands about on the harbour's quays and yard, close against the walls and the stacks where no car drives (see
// quayground.js for what lies flat), each thing a model made in Blender: at the end of the container stacks the lashers' hut,
// a forklift truck with a case on its forks, pallets and tanks in their cages; nets and lobster pots by the fish quay's bollards; steel
// plates, drums of cable, pipes, a skip and pieces of a hull by the shipyard's workshops; and tall masts with lamps over
// the lanes. Each lot is built with the place it stands by: the port town, the shipyard or the harbour itself. What waits on
// the platforms of the halls is put there by quayhalls.js.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { fileOf } from '../../vehicles/modelled.js';
import { HARBOUR, SEA } from '../layout.js';
import { building } from './homes.js';
import { ABOUT, drawModel } from './onemodel.js';
import { piece } from './portgardens.js';
import { standMast } from './quayline.js';

const Y = SEA.quay;
const QUARTER = Math.PI / 2;
/** The colour of the quay's forklift. */
const FORKLIFT = '#d39a2f';
/** Where a forklift (see models/forklift.py) has the middle of what lies on its forks, ahead of its own, and the top of them. */
const ON_FORKS = { ahead: 2.05, up: 0.075 };
/** How high a pallet, a stack of six of them, three fish boxes in one another and a lobster pot are. */
const HIGH = { pallet: 0.15, pallets: 0.9, boxes: 0.645, pot: 0.48 };
const BOXES = ['#4f86b5', '#f2f2ee', '#5b93c0'];

/** Where the container stacks end to the south. */
const stacksEnd = () => {
  const { z, halfZ } = HARBOUR.containers.stacks.at(-1);
  return z + halfZ;
};

/** Sets a piece of a kit into `parts` at (x, z), its front turned by `turn` from the south, `up` over the quay. */
const setter =
  parts =>
  (kit, name, x, z, turn = 0, up = 0, paint = null) =>
    piece(parts, kit, name, new THREE.Matrix4().makeRotationY(turn).setPosition(x, Y + up, z), paint);

/** Keeps cars out of what lies between two places along X and two along Z. */
const solidOf = obstacles => (x0, x1, z0, z1) =>
  obstacles.push({
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
    halfX: (x1 - x0) / 2,
    halfZ: (z1 - z0) / 2,
    rotation: 0,
    radius: 0.05,
  });

/**
 * What stands at the end of the container stacks and along the fish quay, into `parts`, a slice at a
 * time, with its solid shapes in `obstacles`; the forklift, which is drawn by itself, goes into `group`. It is built with the port town.
 */
export function* quayStoresSlices(parts, group, obstacles) {
  const random = createRandom(6203);
  const some = spread => (random() - 0.5) * spread;
  const set = setter(parts);
  const solid = solidOf(obstacles);

  const { market, berths } = HARBOUR.fish;
  // At the south end of the container stacks, along the last one's wall.
  const end = stacksEnd();
  building('lasherhut').add(parts, { x: 1190.7, y: Y, z: end + 1.5 });
  const truck = drawModel(fileOf('forklift'), {
    at: ABOUT,
    paint: ({ name }) => (/^(far\.)?painted$/.test(name) ? FORKLIFT : null),
    far: 60,
  });
  // Set down as a whole, so that how far off it is gets measured from where it stands.
  truck.position.set(1194.2, Y, end + 1.4);
  group.add(truck);
  // What it has on its forks.
  const forks = end + 1.4 + ON_FORKS.ahead;
  set('quaygoods', 'pallet', 1194.2, forks, 0, ON_FORKS.up);
  set('quaygoods', 'case', 1194.2, forks, 0, ON_FORKS.up + HIGH.pallet);
  set('quaygoods', 'pallets', 1196.2, end + 0.7);
  set('quaygoods', 'pallets', 1196.2, end + 0.7, 0.05, HIGH.pallets);
  set('quaygoods', 'pallets', 1196.25, end + 1.75, 0.04);
  set('quaygoods', 'pallets', 1197.7, end + 0.75, -0.06);
  set('quaygoods', 'coil', 1197.8, end + 2.3, 0.5);
  set('quaygoods', 'tank', 1199.3, end + 0.75, 0.04);
  set('quaygoods', 'tank', 1200.6, end + 0.8, -0.05);
  set('quaygoods', 'case', 1201.9, end + 0.85, 0.06);
  solid(1189, 1202.7, end - 0.3, end + 3.4);
  // And the forklift's forks with what is on them, which reach further out.
  solid(1193.5, 1194.9, end + 3.3, end + 4.1);
  yield 'stores';

  // Nets along the fish quay, each on one side or the other of a bollard, close against it.
  for (const [k, berth] of berths.entries()) {
    const x = HARBOUR.fishFront - 1.7;
    const middle = berth.z + berth.length / 2 + 2 + (k % 2 ? -1.6 : 1.6);
    if (k === 1) {
      set('fishgear', 'netbox', x, middle - 0.68, -QUARTER + 0.05);
      set('fishgear', 'netbox', x + 0.05, middle + 0.68, -QUARTER - 0.04);
    } else set('fishgear', 'net', x, middle, k ? Math.PI : 0);
    solid(x - 1.1, x + 1.2, middle - 1.35, middle + 1.35);
  }
  yield 'stores';

  // Lobster pots piled by the shed on the quay's south end, coils of rope and boxes beside them.
  const shed = HARBOUR.town.sheds[1];
  const wall = shed.x + shed.halfX;
  for (const [tier, count] of [6, 5, 3].entries())
    for (let k = 0; k < count; k++)
      set('portyard', 'pot', wall + 0.62, shed.z - 5.5 + (k + tier / 2) * 0.56, some(0.16), tier * HIGH.pot);
  set('quaygoods', 'coil', wall + 0.6, shed.z - 1.5, 1.2);
  set('quaygoods', 'coil', wall + 0.65, shed.z - 0.2, 2.6);
  for (let k = 0; k < 4; k++)
    for (let tier = 0; tier < 2 - (k % 2); tier++)
      set(
        'quaygoods',
        'boxes',
        wall + 0.5,
        shed.z + 2.1 + k * 0.62,
        some(0.1),
        tier * HIGH.boxes,
        BOXES[(k + tier) % 3],
      );
  solid(wall - 0.4, wall + 1.3, shed.z - 6.2, shed.z + 5);
  // A boat turned over by the wall of the market's north end.
  const over = new THREE.Matrix4()
    .makeTranslation(market.x - 6, Y + 0.62, market.z - market.halfZ - 0.75)
    .multiply(new THREE.Matrix4().makeRotationY(QUARTER))
    .multiply(new THREE.Matrix4().makeRotationZ(Math.PI - 0.06));
  building('rowingboat').addIn(parts, over, ['painted', 'trim'], { painted: '#35618a' });
  solid(market.x - 8.3, market.x - 3.7, market.z - market.halfZ - 1.6, market.z - market.halfZ + 0.4);
  yield 'stores';
}

/**
 * The masts with lamps, into `parts`, with their solid shapes in `obstacles`. They are built with the harbour itself, before
 * the game can be played, so they take no model that nothing else there has.
 */
export function standMasts(parts, obstacles) {
  const solid = solidOf(obstacles);
  const { stacks } = HARBOUR.containers;
  // Masts with lamps: at the ends of the stacks, by the market and on the yard.
  for (const [x, z] of [
    [1189.6, stacks[1].z - 24.6],
    [1189.6, stacks[3].z - 24.6],
    [1210.6, HARBOUR.fish.market.z - 28.3],
    [1128.75, -245.2],
    [1076.5, -376],
  ]) {
    standMast(parts, x, Y, z);
    solid(x - 0.55, x + 0.55, z - 0.55, z + 0.55);
  }
}

/** What lies along the walls of the shipyard's workshops, into `parts`, with its solid shapes in `obstacles`. */
export function layYardGoods(parts, obstacles) {
  const set = setter(parts);
  const solid = solidOf(obstacles);
  // Pieces of a hull, plates on trestles and drums of cable along the plate shop's south wall.
  const [shop, fitting] = HARBOUR.workshops;
  const south = shop.z + shop.halfZ;
  set('yardgoods', 'block', shop.x - 11, south + 2.4);
  set('yardgoods', 'block', shop.x - 3.1, south + 2.55, 0.03);
  set('yardgoods', 'plates', shop.x + 4.8, south + 1.9);
  set('yardgoods', 'reel', shop.x + 10, south + 1.5);
  set('yardgoods', 'reel', shop.x + 11.7, south + 1.45, 0.06);
  solid(shop.x - 14.7, shop.x + 13, south - 0.4, south + 5);
  // Pipes along the fitting shop's south wall, and a full skip.
  const foot = fitting.z + fitting.halfZ;
  set('yardgoods', 'pipes', fitting.x - 3.5, foot + 1.55);
  set('yardgoods', 'skip', fitting.x + 4, foot + 1.5);
  solid(fitting.x - 7.4, fitting.x + 6.4, foot - 0.4, foot + 3.2);
}
