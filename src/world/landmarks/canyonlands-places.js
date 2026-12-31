// Where people have been in the canyonlands: the village in the cliff, long empty but for one window that is
// lit at dusk, the prospector's cabin with its wind pump and tank, the pickup that never got out of the
// sand, and the balloon that goes up from the flat at dawn and comes down on it again.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../../core/math.js';
import { smoothColorMaterial } from '../build.js';
import { pricklyPearGeometry } from '../desertplants.js';
import { foliageMaterial } from '../detail.js';
import { glowMaterial, glowPoints, setGlow } from '../glow.js';
import { CANYONLANDS_LIE } from '../canyonlands.js';
import { model } from '../models.js';
import { rockMaterial } from '../rocks.js';
import { matrixAt, turned } from './canyonlands-rocks.js';
import { alcove, fromMiddle, lies } from './canyonlands-walls.js';
import { drawModel } from './onemodel.js';

const { middle } = CANYONLANDS_LIE;
const LAMPLIGHT = glowMaterial('#ff9c3c', 0.3);
/** The panes of the two lit windows, and the flame of the balloon: the same ones on every visit. */
const [PANE, CABIN_PANE] = [0, 1].map(
  () => new THREE.MeshBasicMaterial({ color: '#ffb45e', transparent: true, opacity: 0, depthWrite: false }),
);
const FLAME = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 });

const solid = (at, ry, spot, radius) => {
  const [x, z] = turned(at, ry, spot);
  return { x: x + middle.x, z: z + middle.z, radius };
};

/** The lit pane of `found`, its node 'glow', at `matrix`, and its glow: gives a function that sets how brightly it burns. */
function lamp(group, found, matrix, material) {
  const node = found.node('glow');
  const place = matrix.clone().multiply(node.modelMatrix);
  const pane = new THREE.Mesh(node.geometry, material);
  pane.applyMatrix4(place);
  const at = new THREE.Vector3().setFromMatrixPosition(place);
  const glow = glowPoints([{ at: at.toArray(), size: 3.4 }], LAMPLIGHT);
  group.add(pane, glow);
  return lit => {
    pane.visible = lit > 0.01;
    material.opacity = lit;
  };
}

/** The village in the alcove of the rim. */
export function buildVillage(group) {
  const own = fromMiddle(group);
  const [x, z, ox, oz] = alcove.edge;
  const found = model('cliffhouse');
  // It faces -Z, as a model does.
  const ry = Math.atan2(ox, oz) + Math.PI;
  const at = [x - ox * 6.4, z - oz * 6.4];
  const shown = drawModel(found, { at: matrixAt([0, 0], 0, ry), without: ['glow'], far: 150, material: rockMaterial });
  shown.position.set(at[0], alcove.floor + 0.02, at[1]);
  own.add(shown);
  const light = lamp(own, found, matrixAt(at, alcove.floor + 0.02, ry), PANE);
  let time = 0;
  return {
    update(dt, night) {
      time += dt;
      // Only as the light goes: later in the night it is dark again.
      const lit = smoothstep(night, 0.25, 0.5) * (1 - smoothstep(night, 0.9, 0.99));
      const flicker = 0.86 + Math.sin(time * 5.3) * 0.07 + Math.sin(time * 8.9) * 0.05;
      light(lit * flicker);
      setGlow(LAMPLIGHT, lit * flicker * 0.8);
    },
  };
}

const CABIN = { at: [-38, 208], ry: 2.5 };
const PUMP = { at: [-14, 200], ry: 0.4 };
export const TANK = [-8.5, 204.5];
/** The cabin, and the wind pump turning beside it. */
export function buildCabin(group, obstacles) {
  const own = fromMiddle(group);
  const cabin = model('prospector');
  const pump = model('cabinpump');
  const place = ({ at, ry }) => matrixAt(at, lies(...at), ry);
  const house = drawModel(cabin, { at: matrixAt([0, 0], 0, CABIN.ry), without: ['glow'], far: 100 });
  house.position.set(CABIN.at[0], lies(...CABIN.at), CABIN.at[1]);
  const light = lamp(own, cabin, place(CABIN), CABIN_PANE);
  const tower = drawModel(pump, {
    at: matrixAt([0, 0], 0, PUMP.ry),
    without: ['head', 'wheel', 'tank', 'water'],
    far: 160,
  });
  tower.position.set(PUMP.at[0], lies(...PUMP.at), PUMP.at[1]);
  const mesh = (node, material = smoothColorMaterial) => {
    const made = new THREE.Mesh(node.geometry, material);
    made.castShadow = made.receiveShadow = true;
    return made;
  };
  const tank = mesh(pump.node('tank'));
  const water = mesh(pump.node('water'));
  water.position.copy(pump.node('water').modelPosition).sub(pump.node('tank').modelPosition);
  water.castShadow = false;
  tank.add(water);
  tank.position.set(TANK[0], lies(...TANK), TANK[1]);
  const head = mesh(pump.node('head'));
  const wheel = mesh(pump.node('wheel'));
  head.applyMatrix4(place(PUMP).multiply(pump.node('head').modelMatrix));
  wheel.position.copy(pump.node('wheel').position);
  head.add(wheel);
  own.add(house, tower, tank, head);
  for (const [x, z] of [
    [-1.6, -2],
    [-1.6, 1.6],
    [1.6, -2],
    [1.6, 1.6],
    [3.9, 0],
  ])
    obstacles.push(solid(CABIN.at, CABIN.ry, [x, z], 1.7));
  obstacles.push(solid(PUMP.at, PUMP.ry, [0, 0], 1.9), solid(TANK, 0, [0, 0], 2));
  const facing = head.rotation.y;
  let time = 0;
  return {
    update(dt, night) {
      time += dt;
      // The wind comes and goes, and shifts a little.
      const wind = 0.75 + Math.sin(time * 0.11) * 0.3 + Math.sin(time * 0.29) * 0.18;
      wheel.rotation.z += Math.max(0.1, wind) * 1.9 * dt;
      head.rotation.y = facing + Math.sin(time * 0.07) * 0.35;
      light(smoothstep(night, 0.35, 0.6) * (0.9 + Math.sin(time * 6.1) * 0.05) * 0.8);
    },
  };
}

const PICKUP = { at: [304, -92], ry: 2.2 };
export function buildPickup(group, obstacles) {
  const own = fromMiddle(group);
  const { at, ry } = PICKUP;
  const shown = drawModel(model('sunkenpickup'), { at: matrixAt([0, 0], 0, ry), far: 80 });
  shown.position.set(at[0], lies(...at), at[1]);
  own.add(shown);
  // A model faces -Z: its bed is behind it, at +Z.
  const pear = new THREE.Mesh(pricklyPearGeometry(), foliageMaterial('boughs'));
  const [px, pz] = turned(at, ry, [0, 1.75]);
  pear.position.set(px, lies(...at) + 0.15, pz);
  pear.scale.setScalar(0.85);
  pear.castShadow = true;
  own.add(pear);
  obstacles.push(solid(at, ry, [0, -1.4], 1.1), solid(at, ry, [0, 0.3], 1.1), solid(at, ry, [0, 1.8], 1.1));
}

// --- The balloon ---------------------------------------------------------------------------------------

const FLAT = [78, 182];
/** How long each part of its day takes, in seconds: filling, going up, drifting round, coming down. */
const FLIGHT = { fills: 22, rises: 26, drifts: 74, sinks: 30 };
const HIGH = 62;
/** The balloon: it stands on the flat by day, lies packed in its basket at night, and flies once as the day comes. */
export function buildBalloon(group, obstacles) {
  const own = fromMiddle(group);
  const found = model('dawnballoon');
  const root = new THREE.Group();
  own.add(root);
  const mesh = name => {
    const node = found.node(name);
    const made = new THREE.Mesh(node.geometry, smoothColorMaterial);
    made.position.copy(node.modelPosition);
    made.castShadow = true;
    root.add(made);
    return made;
  };
  const [envelope, basket] = [mesh('envelope'), mesh('basket')];
  const flame = new THREE.Mesh(found.node('flame').geometry, FLAME);
  flame.position.copy(found.node('flame').modelPosition);
  root.add(flame);
  const ground = lies(...FLAT);
  obstacles.push(solid(FLAT, 0, [0, 0], 1.5));
  const length = FLIGHT.fills + FLIGHT.rises + FLIGHT.drifts + FLIGHT.sinks;
  // It is up once a day: `flown` is how long ago it was lit, or past the end of its flight.
  let [flown, full, dark, time] = [length, 1, false, 0];
  const update = (dt, night) => {
    time += dt;
    if (night > 0.8) dark = true;
    if (dark && night < 0.55) [dark, flown] = [false, 0];
    if (flown < length) flown += dt;
    const { fills, rises, drifts } = FLIGHT;
    const up = smoothstep(flown, fills, fills + rises) * (1 - smoothstep(flown, fills + rises + drifts, length));
    full = dark ? Math.max(0, full - dt / 12) : flown < fills ? Math.max(full, flown / fills) : 1;
    // Round over the south of the basin and back to where it stood.
    const turn = smoothstep(flown, fills + 6, length - 8) * Math.PI * 2;
    const x = FLAT[0] - Math.sin(turn) * 95 * up ** 0.5;
    const z = FLAT[1] - (1 - Math.cos(turn)) * 62;
    root.position.set(x, lerp(ground, Math.max(ground, HIGH), up) + (up > 0.99 ? Math.sin(time * 0.4) * 1.2 : 0), z);
    root.rotation.y = turn * 0.4;
    const swell = clamp(full, 0.02, 1);
    envelope.visible = full > 0.03;
    // As it fills it lies over on the sand, and rises to its feet.
    envelope.scale.set(0.35 + 0.65 * swell, swell, 0.35 + 0.65 * swell);
    envelope.rotation.z = (1 - smoothstep(full, 0.35, 0.9)) * 1.25 + Math.sin(time * 0.6) * 0.012;
    const burns = (flown < length && flown > 2 && Math.sin(time * 0.9) > (up < 0.98 ? -0.1 : 0.72)) || false;
    flame.visible = burns;
    flame.scale.set(1, 0.85 + Math.sin(time * 23) * 0.12, 1);
  };
  void basket;
  return { update };
}
