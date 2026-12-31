// How a first responder's base answers the player's vehicle parked up in its bay: its doors part on
// a lit hall, blue lamps flash there, and a colleague comes out towards the vehicle, waving, and
// goes back in once it has gone. Everything of it that isn't there at other times is hidden until
// then, and costs nothing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { angleDelta, clamp } from '../../core/math.js';
import { SHOULDER, arm } from './footfolk.js';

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

const BRIGHT = '#7fb0ff';
const HALL = '#ffdca0';

/** `value` moved towards `target` by no more than `step`. */
const towards = (value, target, step) =>
  Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;

/**
 * The answer of one base, its parts added to `parent`. `door`, if it has doors that part, is the
 * doorway behind them ({ x, y, z, ry, width, height }: the middle of its foot, ry the way it
 * faces); `lenses` the blue lamps, as geometries where they stand, which take turns; and `person`
 * the colleague: `body` a mesh without its right arm, `jacket` the arm's colour, `from` where they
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
  const walker = new THREE.Group();
  const shoulder = new THREE.Group();
  shoulder.add(arm(person.jacket).mesh());
  shoulder.position.set(SHOULDER.x, SHOULDER.y, 0);
  walker.add(person.body, shoulder);
  walker.position.set(from.x, from.y, from.z);
  walker.visible = !inside;
  parent.add(walker);
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const outward = Math.atan2(to.x - from.x, to.z - from.z);
  walker.rotation.y = outward;

  let home = false;
  let since = 0;
  let open = 0;
  let out = 0;
  let stood = 0;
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
    update(dt) {
      if (!home && out === 0 && open === 0 && wave === 0 && !banks.some(bank => bank.visible)) return;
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
      const turned = angleDelta(walker.rotation.y, way);
      walker.rotation.y += clamp(turned, -TURN * dt, TURN * dt);
      if (Math.abs(turned) < 0.3) out = clamp(out + ((going ? 1 : -1) * PACE * dt) / length, 0, 1);
      stood = going && out === 1 ? stood + dt : 0;
      const waving = going && out > WAVES.from && stood < WAVES.for;
      wave = towards(wave, waving ? 1 : 0, dt * 3);
      walker.visible = !inside || out > 0;
      const step = Math.abs(Math.sin(out * length * 2.2)) * (out < 1 ? 0.05 : 0);
      walker.position.set(from.x + (to.x - from.x) * out, from.y + step, from.z + (to.z - from.z) * out);
      shoulder.rotation.z = wave * (2.5 + 0.35 * Math.sin(clock * 7));
    },
    /** How far the doors are open, how far out the colleague is and how far their arm is up, from 0 to 1, and where they stand. */
    getState: () => ({ open, out, wave, x: walker.position.x, z: walker.position.z }),
  };
}
