// A small airfield on the eastern plateau: a runway with white markings and edge
// lights, an apron joined to it by a short taxiway, a hangar you can drive into, a little control tower whose beacon turns at night, and a windsock.
import * as THREE from 'three';
import { AIRFIELD } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { buildWindsock } from './windsock.js';
import { roofOverBox } from '../roofs.js';
import { fileOf } from '../../vehicles/modelled.js';
import { paneMesh, placeMesh, raise } from './raised.js';

const ASPHALT = '#6c6e69';
/** Lamps, the beacon and the windsock are too small to make out from further away than this. */
const DETAIL_RANGE = 380;
const CONCRETE = '#b9b6ab';
const WHITE = '#f1efe7';
const YELLOW = '#e3b83c';

/** The hangar: how long it is, half how wide, and its door, across and up. */
const HANGAR = { length: 18, half: 9, door: { half: 6.5, height: 5.6 } };
/** The model's roof (models/hangar.py): how high it is under its frames along the ridge, and how it falls to the walls. */
const HALL = { ridge: 8, fall: 0.25 };

export function buildAirfield(scene, obstacles) {
  const { x: rx, z0, z1, width, apron, taxiZ, hangar, tower } = AIRFIELD;
  const y = terrainHeight(rx, (z0 + z1) / 2);
  const flat = new PartsBuilder();
  /** A flat patch from x0..x1, za..zb, `top` metres above the ground. */
  const patch = (x0, x1, za, zb, color, top) =>
    flat.box(x1 - x0, 0.1, zb - za, color, { x: (x0 + x1) / 2, y: y + top - 0.05, z: (za + zb) / 2 });

  // The runway, with white edge lines, a dashed centre line and striped thresholds at both ends.
  const half = width / 2;
  patch(rx - half, rx + half, z0, z1, ASPHALT, 0.06);
  for (const side of [-1, 1]) patch(rx + side * (half - 0.7), rx + side * (half - 0.4), z0 + 2, z1 - 2, WHITE, 0.08);
  for (let z = z0 + 26; z < z1 - 30; z += 12) patch(rx - 0.2, rx + 0.2, z, z + 6, WHITE, 0.08);
  for (const [from, to] of [
    [z0 + 3, z0 + 15],
    [z1 - 15, z1 - 3],
  ]) {
    for (let k = -2.5; k <= 2.5; k++) patch(rx + k * 2 - 0.5, rx + k * 2 + 0.5, from, to, WHITE, 0.08);
  }
  // Aiming points a little way in from each threshold.
  for (const z of [z0 + 42, z1 - 56]) {
    for (const side of [-1, 1]) patch(rx + side * 3.2 - 0.9, rx + side * 3.2 + 0.9, z, z + 14, WHITE, 0.08);
  }

  // The apron and the taxiway, with yellow lines to follow.
  patch(apron.x0, apron.x1, apron.z0, apron.z1, CONCRETE, 0.05);
  patch(apron.x1 - 0.5, rx - half + 0.2, taxiZ - 5, taxiZ + 5, CONCRETE, 0.05);
  patch(548, rx - 2, taxiZ - 0.15, taxiZ + 0.15, YELLOW, 0.07);
  patch(560, 560.3, 168, taxiZ, YELLOW, 0.07);
  patch(540, 540.3, 152, 172, YELLOW, 0.07);

  const parts = new PartsBuilder();
  // The clear glass of the hangar and the tower.
  const panes = new PartsBuilder();

  // The hangar, which you can drive into.
  const shed = new PartsBuilder();
  const length = HANGAR.length;
  const radius = HANGAR.half;
  const hx = hangar.x;
  const hz = hangar.z;
  const door = HANGAR.door;
  // Its front, with the door, looks along +X.
  raise(
    fileOf('hangar'),
    { parts: shed, panes, lamps: parts },
    { x: hx, y, z: hz, ry: Math.PI / 2 },
    { bright: () => 0.8 },
  );
  // The floor is level with the apron and joined to it by a strip of concrete.
  patch(hx + length / 2, apron.x0 + 0.5, hz - door.half - 1.5, hz + door.half + 1.5, CONCRETE, 0.05);
  // Walls to bump into: the back, both sides and the front either side of the door.
  for (const side of [-1, 1]) {
    obstacles.push({
      ax: hx - length / 2,
      az: hz + side * (radius - 0.4),
      bx: hx + length / 2,
      bz: hz + side * (radius - 0.4),
      radius: 0.5,
    });
    obstacles.push({
      ax: hx + length / 2 - 0.2,
      az: hz + side * (door.half + 0.5),
      bx: hx + length / 2 - 0.2,
      bz: hz + side * (radius - 0.4),
      radius: 0.45,
    });
  }
  obstacles.push({ ax: hx - length / 2, az: hz - radius, bx: hx - length / 2, bz: hz + radius, radius: 0.5 });

  scene.add(flat.mesh({ castShadow: false }));

  // The control tower: an office at the bottom, a slim stem and a glass cab on top.
  const { x: tx, z: tz } = tower;
  const ty = terrainHeight(tx, tz);
  // The panes of the office are lit as rooms are and the stem is dark; the cab stays dim, as they see out of it then.
  const bright = name => (name === 'glow.cab' ? 0.22 : name.startsWith('glow.tall') ? 0 : 0.75);
  raise(fileOf('controltower'), { parts, panes }, { x: tx, y: ty, z: tz }, { bright });
  obstacles.push({ x: tx, z: tz, halfX: 3.6, halfZ: 3.1, rotation: 0, radius: 0, tall: 12.3 });

  // Edge lights along the runway, green at its ends.
  const lit = new THREE.MeshLambertMaterial({ color: '#f4f1df', emissive: '#fff2c0', emissiveIntensity: 0.1 });
  const green = new THREE.MeshLambertMaterial({ color: '#cdeccf', emissive: '#7dff9a', emissiveIntensity: 0.1 });
  const lamp = new THREE.CylinderGeometry(0.12, 0.16, 0.35, 6);
  const edge = [];
  for (let z = z0 + 10; z < z1 - 4; z += 18) for (const side of [-1, 1]) edge.push([rx + side * (half + 0.8), z]);
  const ends = [];
  for (const z of [z0 - 0.8, z1 + 0.8]) for (let k = -3; k <= 3; k++) ends.push([rx + k * 2.2, z]);
  const dummy = new THREE.Object3D();
  const details = new THREE.Group();
  scene.add(details);
  for (const [list, material] of [
    [edge, lit],
    [ends, green],
  ]) {
    const mesh = new THREE.InstancedMesh(lamp, material, list.length);
    list.forEach(([lx, lz], i) => {
      dummy.position.set(lx, y + 0.17, lz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    details.add(mesh);
  }

  const windsock = buildWindsock(details, parts, obstacles, { x: rx - half - 6, z: 118 });
  scene.add(placeMesh(parts));
  const glass = paneMesh(panes);
  if (glass) scene.add(glass);
  const hangarMesh = shed.mesh();
  scene.add(hangarMesh);

  // The beacon on the tower: a green and white light that turns slowly after dark.
  const beacon = new THREE.Group();
  beacon.position.set(tx, ty + 13.6, tz);
  const beams = new PartsBuilder()
    .add(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 8), '#e0e3dc')
    .mesh({ castShadow: false });
  // The two lenses shine each in its own colour, which one material does by taking it from their corners.
  const lenses = new PartsBuilder();
  for (const [side, color] of [
    [-1, '#a5f2b4'],
    [1, '#fbf5dc'],
  ]) {
    lenses.box(0.16, 0.32, 0.4, color, { x: side * 0.3 });
  }
  const shining = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0 });
  shining.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;',
    );
  };
  beacon.add(lenses.mesh({ material: shining, castShadow: false }));
  beacon.add(beams);
  details.add(beacon);

  // The roofs the camera keeps under: the hangar's inside the frame round its
  // front, and the top of the door in the front wall, where it comes in.
  const vaultAt = lz => y + HALL.ridge - Math.abs(lz) * HALL.fall;
  const vault = roofOverBox({
    x: hx,
    z: hz,
    halfX: length / 2,
    halfZ: radius,
    floor: y,
    height: (lx, lz) => vaultAt(lz),
  });
  const doorway = roofOverBox({
    x: hx + length / 2 - 0.2,
    z: hz,
    halfX: 0.5,
    halfZ: radius,
    floor: y,
    height: () => y + door.height + 0.25,
  });

  return {
    /** The hangar roof, which the camera must not pass through. */
    occluders: [hangarMesh],
    roofs: [vault, doorway],
    update(time, night, player) {
      details.visible = !player || Math.hypot(player.x - rx, player.z - (z0 + z1) / 2) < DETAIL_RANGE;
      if (!details.visible) return;
      windsock(time);
      lit.emissiveIntensity = green.emissiveIntensity = 0.1 + night * 1.4;
      beacon.rotation.y = time * 1.6;
      shining.emissiveIntensity = night * 2.2;
    },
  };
}
