// The camp that each of the wild lands has somewhere, beside a place to stop: an awning, two low chairs, a
// box kitchen, a ring of stones and a line of lamps. It is put away until a car stops there, and puts
// itself up then (see core/camping.js). The car stands in the open with all of it on its right, and can drive straight on.
//
// Every land's camp is made of the same five models, which are in the lands' own packs, not in what the game
// starts with. So this file asks for none of them, nor names one: a land hands them over (see
// models/README.md, "In the game").
import * as THREE from 'three';
import { STAYS, createCamp, lampOf, partOf, stepCamp } from '../../core/camping.js';
import { lerp } from '../../core/math.js';
import { satinMaterial } from '../../vehicles/modelled.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { campfireFlames } from '../flames.js';
import { glowMaterial, glowPoints, setGlow } from '../glow.js';
import { addHearths } from '../hearths.js';
import { terrainHeight } from '../terrain.js';

/** How far from where the car is meant to stand still counts as stopping there, in metres. */
const RING = 5;

/** Where each thing stands: to the right of the car, how far behind it, and how it is turned. The awning is open towards the car. */
const PLACES = {
  awning: { x: 9.4, z: -3, turn: Math.PI / 2 },
  stones: { x: 5.1, z: -3, turn: 0.4 },
  kitchen: { x: 8.9, z: -3, turn: Math.PI / 2 },
  chairs: [
    { x: 7.1, z: -2.15, turn: Math.PI / 2 - 0.3 },
    { x: 7.1, z: -3.85, turn: Math.PI / 2 + 0.3 },
  ],
};
/** The line of lamps runs from the awning's post at its far end to a pole of its own, there. */
const POLE = { x: 7.4, z: -10.46 };
const AWNING_HALF = 1.81;
/** How far the awning is drawn out while it is rolled up: its edge just shows. */
const ROLLED = 0.035;
/** How small a chair is bundled up, across and along. */
const BUNDLE = 0.2;

const DARK_GLASS = new THREE.Color('#7d7565');
const LIT_GLASS = new THREE.Color('#ffd58a');
/**
 * The glow round the lamps, one for every camp and every visit, as no two camps are ever in sight at once: the renderer
 * holds on to a material with a shader of its own until it is disposed of, and a land's materials never are (see onCard in farbuild.js).
 */
const HALO = glowMaterial('#ffc46a');

const placed = ({ x, z, turn }, y = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);

/**
 * Builds a land's camp in `group`: `x`, `z` and `heading` are where the car stands and faces (the land's
 * `campsite`), `id` the land's, and `gear` its five models: { awning, chair, lamps, stones, kitchen }.
 * `cloth` is the colour of the awning.
 */
export function overlandCamp(group, obstacles, { id, x, z, heading, gear, cloth = '#c9b48a' }) {
  const root = new THREE.Group();
  root.position.set(x, terrainHeight(x, z), z);
  root.rotation.y = heading;
  group.add(root);
  const at = (lx, lz) => ({
    x: x + lx * Math.cos(heading) + lz * Math.sin(heading),
    z: z - lx * Math.sin(heading) + lz * Math.cos(heading),
  });
  /** How high the ground is there, over where the car stands. */
  const ground = (lx, lz) => {
    const p = at(lx, lz);
    return terrainHeight(p.x, p.z) - root.position.y;
  };
  const spot = place => placed(place, ground(place.x, place.z));

  // What stands still, in one piece.
  const still = new PartsBuilder();
  const add = (node, matrix) => still.add(node.geometry, null, matrix.clone().multiply(node.modelMatrix));
  const awning = spot(PLACES.awning);
  add(gear.awning.node('frame'), awning);
  add(gear.stones.node('stones'), spot(PLACES.stones));
  const kitchen = spot(PLACES.kitchen);
  add(gear.kitchen.node('chest'), kitchen);
  const post = { x: PLACES.awning.x, z: PLACES.awning.z - AWNING_HALF };
  const line = placed({
    x: (post.x + POLE.x) / 2,
    z: (post.z + POLE.z) / 2,
    turn: Math.atan2(post.z - POLE.z, POLE.x - post.x),
  });
  line.elements[13] = ground(POLE.x, POLE.z);
  add(gear.lamps.node('line'), line);
  root.add(still.mesh({ material: satinMaterial }));

  /** Something that moves: a node of a model on its own, in a frame of `parent`'s. */
  const moving = (node, parent, { at: matrix = node.matrix, color = null } = {}) => {
    const mesh = new PartsBuilder().add(node.geometry, color, new THREE.Matrix4()).mesh({ material: satinMaterial });
    matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    parent.add(mesh);
    return mesh;
  };
  const canopy = new THREE.Group();
  awning.decompose(canopy.position, canopy.quaternion, canopy.scale);
  root.add(canopy);
  const sheet = moving(gear.awning.node('cloth'), canopy, { color: cloth });
  const arms = moving(gear.awning.node('arms'), canopy);
  const bar = moving(gear.awning.node('bar'), canopy);
  const legs = ['leg.left', 'leg.right'].map(name => moving(gear.awning.node(name), bar));
  const [out, high] = [bar.position.clone(), sheet.position.clone()];
  const box = new THREE.Group();
  kitchen.decompose(box.position, box.quaternion, box.scale);
  root.add(box);
  const lid = moving(gear.kitchen.node('lid'), box);
  const front = moving(gear.kitchen.node('front'), box);
  const chairs = PLACES.chairs.map(place => {
    const holder = new THREE.Group();
    holder.position.set(place.x, ground(place.x, place.z), place.z);
    holder.rotation.y = place.turn;
    root.add(holder);
    return moving(gear.chair.node('chair'), holder);
  });

  // The lamps on their line, and the fire.
  const hooks = gear.lamps.points.filter(node => node.name.startsWith('at.'));
  const bulbs = new THREE.InstancedMesh(
    gear.lamps.node('bulb').geometry,
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    hooks.length,
  );
  bulbs.name = 'bulbs';
  const middle = new THREE.Vector3();
  const spots = [];
  hooks.forEach((hook, k) => {
    const matrix = line.clone().multiply(hook.modelMatrix);
    bulbs.setMatrixAt(k, matrix);
    bulbs.setColorAt(k, DARK_GLASS);
    const lamp = new THREE.Vector3().setFromMatrixPosition(matrix);
    spots.push({ at: [lamp.x, lamp.y - 0.06, lamp.z], size: 1.5 });
    middle.addScaledVector(lamp, 1 / hooks.length);
  });
  bulbs.computeBoundingSphere();
  const halos = glowPoints(spots, HALO);
  root.add(bulbs, halos);
  const hearth = new THREE.Vector3().setFromMatrixPosition(
    spot(PLACES.stones).multiply(gear.stones.node('fire').modelMatrix),
  );
  const flames = campfireFlames(hearth.x, hearth.y, hearth.z);
  addHearths(flames.mesh, [{ at: [hearth.x, hearth.y + 0.9, hearth.z], bright: 1 }]);
  const shine = new THREE.Object3D();
  addHearths(shine, [{ at: [middle.x, middle.y - 0.2, middle.z], bright: 0.75 }]);
  const smoke = createSmoke(root, new THREE.Vector3(hearth.x, hearth.y + 0.7, hearth.z), {
    count: 4,
    rate: 0.07,
    rise: 6,
    size: 0.3,
  });
  root.add(flames.mesh, shine);

  const solid = (place, radius) => ({ ...at(place.x, place.z), radius });
  obstacles.push(
    solid(PLACES.stones, 0.8),
    ...PLACES.chairs.map(place => solid(place, 0.45)),
    { ...at(PLACES.kitchen.x, PLACES.kitchen.z), halfX: 0.33, halfZ: 1.13, rotation: heading, radius: 0.02 },
    solid(POLE, 0.1),
    ...[-1, 1].map(side => solid({ x: PLACES.awning.x, z: PLACES.awning.z + side * AWNING_HALF }, 0.12)),
  );
  // The awning's legs are in the way only while they are down.
  const down = [-1, 1].map(side => solid({ x: PLACES.awning.x + out.z, z: PLACES.awning.z + side * 1.73 }, 0.08));
  const none = [];

  const camp = createCamp();
  const color = new THREE.Color();
  let shown = -1;
  let time = 0;
  /** Has everything as far put up as it is. */
  function pose() {
    const drawn = lerp(ROLLED, 1, partOf(camp, 'awning'));
    sheet.scale.z = arms.scale.z = drawn;
    bar.position.set(0, lerp(high.y, out.y, drawn), lerp(high.z, out.z, drawn));
    const folded = 1 - partOf(camp, 'legs');
    legs[0].rotation.z = (-folded * Math.PI) / 2;
    legs[1].rotation.z = (folded * Math.PI) / 2;
    const open = partOf(camp, 'chairs');
    for (const chair of chairs) {
      chair.scale.set(lerp(BUNDLE, 1, open), 1, lerp(BUNDLE, 1, open));
      // Put away it lies on the ground, and it stands up as it opens.
      const lies = 1 - Math.min(1, open * 1.8);
      chair.rotation.x = (-lies * Math.PI) / 2;
      chair.position.y = lies * 0.09;
    }
    const lift = partOf(camp, 'kitchen');
    lid.rotation.x = lift * 1.75;
    front.rotation.x = (-lift * Math.PI) / 2;
    for (let k = 0; k < bulbs.count; k++)
      bulbs.setColorAt(k, color.lerpColors(DARK_GLASS, LIT_GLASS, lampOf(camp, k, bulbs.count)));
    bulbs.instanceColor.needsUpdate = true;
    let on = 0;
    while (on < bulbs.count && lampOf(camp, on, bulbs.count) > 0.4) on++;
    halos.geometry.setDrawRange(0, on);
    shine.visible = lampOf(camp, bulbs.count >> 1, bulbs.count) > 0.5;
    result.colliders = folded < 0.5 ? down : none;
  }
  const result = {
    colliders: none,
    stops: [{ id, x, z, radius: RING, stays: STAYS }],
    update(dt, night, player) {
      time += dt;
      if (player) stepCamp(camp, dt, Math.hypot(player.x - x, player.z - z), player.speed ?? 0);
      if (camp.time !== shown) {
        shown = camp.time;
        pose();
      }
      setGlow(HALO, partOf(camp, 'lamps') > 0 ? lerp(0.2, 1, night) : 0);
      const size = partOf(camp, 'fire');
      flames.mesh.visible = size > 0.02;
      if (flames.mesh.visible) flames.update(time, size * 0.62);
      smoke.puffs.visible = size > 0.5;
      if (smoke.puffs.visible) smoke.update(time);
    },
    /** How far it is put up, from 0 to 1, for the tests and the debugging hooks. */
    getState: () => ({ awning: partOf(camp, 'awning'), fire: partOf(camp, 'fire'), lamps: partOf(camp, 'lamps') }),
  };
  result.update(0, 0, null);
  return result;
}
