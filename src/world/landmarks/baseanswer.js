// How a first responder's base answers the player's vehicle parked up in its bay: its doors part on
// a lit hall, blue lamps flash there, and a colleague comes out towards the vehicle, waving, and
// goes back in once it has gone. Everything of it that isn't there at other times is hidden until
// then, and costs nothing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { angleDelta, clamp } from '../../core/math.js';
import { lookFrom } from '../people.js';
import { createCrowd, striding, waving } from './crowd.js';

/** How long after it has parked the doors begin to part, how long they take, and when the colleague sets off, in seconds. */
const OPENS = 0.2;
const OPENING = 0.9;
const SETS_OFF = 0.8;
/** How fast the colleague walks and turns, and from how far along the way out, and for how long once there, they wave. */
const PACE = 1.8;
const TURN = 4;
const WAVES = { from: 0.35, for: 4.5 };
/** How long the blue lamps flash, and how often, in flashes a second. */
const FLASHES = { for: 6.5, rate: 1.6 };

/** How far round a stride a metre of the way takes the legs: a whole stride, both feet, is 2π and some 1.4 m. */
const STRIDE = (Math.PI * 2) / 1.4;
const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);

const BRIGHT = '#7fb0ff';
const HALL = '#ffdca0';

/** `value` moved towards `target` by no more than `step`. */
const towards = (value, target, step) =>
  Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;

/**
 * The answer of one base, its parts added to `parent`. `door`, if it has doors that part, is the
 * doorway behind them ({ x, y, z, ry, width, height }: the middle of its foot, ry the way it
 * faces); `lenses` the blue lamps, as geometries where they stand, which take turns; and `person`
 * the colleague: `look` how they are dressed (see lookFrom in ../people.js), `from` where they
 * stand at rest ({ x, y, z }), `to` where they walk to, and `inside` whether they are out of sight
 * at rest.
 */
export function createBaseAnswer(parent, { door = null, lenses = [], person }) {
  let hall = null;
  if (door) {
    hall = new THREE.Mesh(
      new THREE.BoxGeometry(door.width, door.height, 0.04).translate(0, door.height / 2, 0),
      new THREE.MeshBasicMaterial({ color: HALL }),
    );
    hall.position.set(door.x, door.y, door.z);
    hall.rotation.y = door.ry;
    hall.visible = false;
    parent.add(hall);
  }
  const lit = new THREE.MeshBasicMaterial({ color: BRIGHT });
  const banks = [0, 1].flatMap(bank => {
    const own = lenses.filter((_, index) => index % 2 === bank);
    if (!own.length) return [];
    const mesh = new THREE.Mesh(mergeGeometries(own), lit);
    mesh.visible = false;
    parent.add(mesh);
    return [mesh];
  });

  const { from, to, inside } = person;
  // The colleague is a crowd of one: they walk on their own legs, wave from the elbow, and are
  // their far shape from across the yard.
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const outward = Math.atan2(to.x - from.x, to.z - from.z);
  const crowd = createCrowd([lookFrom(person.look)], {
    reach: { x: (from.x + to.x) / 2, y: from.y + 1, z: (from.z + to.z) / 2, radius: length / 2 + 2 },
  });
  const walker = { x: from.x, y: from.y, z: from.z, facing: outward };
  const stood = new THREE.Matrix4();
  const where = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const stand = (turns, eye) => {
    turned.setFromAxisAngle(UP, walker.facing);
    crowd.put(0, stood.compose(where.set(walker.x, walker.y, walker.z), turned, ONE), turns, eye);
    crowd.flush();
  };
  stand();
  crowd.settle();
  crowd.mesh.visible = !inside;
  parent.add(crowd.mesh);

  let home = false;
  let since = 0;
  let open = 0;
  let out = 0;
  let waited = 0;
  let wave = 0;
  let clock = 0;
  return {
    /** Whether the vehicle is parked in the bay. */
    set home(parked) {
      if (parked && !home) since = 0;
      home = parked;
    },
    get home() {
      return home;
    },
    /** `eye` is where the player is ({ x, z }), from whom a colleague far off is their far shape. */
    update(dt, eye = null) {
      if (!home && out === 0 && open === 0 && wave === 0 && !banks.some(bank => bank.visible)) {
        // At rest out of doors, they are only looked at for how far off they are.
        if (crowd.mesh.visible && eye) stand(waving(0, clock), eye);
        return;
      }
      clock += dt;
      since += dt;
      open = clamp(open + ((home && since > OPENS) || out > 0 ? dt : -dt) / OPENING, 0, 1);
      if (hall) {
        hall.visible = open > 0;
        hall.scale.x = Math.max(0.01, (1 - Math.cos(open * Math.PI)) / 2);
      }
      const flashing = home && since < FLASHES.for;
      banks.forEach((bank, k) => (bank.visible = flashing && (clock * FLASHES.rate + k / 2) % 1 < 0.5));

      // They turn round before they walk back in.
      const going = home && since > SETS_OFF;
      const way = going || out === 0 ? outward : outward + Math.PI;
      const off = angleDelta(walker.facing, way);
      walker.facing += clamp(off, -TURN * dt, TURN * dt);
      const before = out;
      if (Math.abs(off) < 0.3) out = clamp(out + ((going ? 1 : -1) * PACE * dt) / length, 0, 1);
      waited = going && out === 1 ? waited + dt : 0;
      const hailing = going && out > WAVES.from && waited < WAVES.for;
      wave = towards(wave, hailing ? 1 : 0, dt * 3);
      crowd.mesh.visible = !inside || out > 0;
      walker.x = from.x + (to.x - from.x) * out;
      walker.z = from.z + (to.z - from.z) * out;
      // A stride is some 1.4 m: the legs go by how far they have come, so no foot slides.
      const walking = out !== before;
      const turns = walking ? striding(crowd.people[0], out * length * STRIDE) : waving(wave, clock);
      if (walking && wave > 0)
        Object.assign(turns, { armR: waving(wave, clock).armR, foreR: waving(wave, clock).foreR });
      stand(turns, eye);
    },
    /** How far the doors are open, how far out the colleague is and how far their arm is up, from 0 to 1, and where they stand. */
    getState: () => ({ open, out, wave, x: walker.x, z: walker.z }),
  };
}
