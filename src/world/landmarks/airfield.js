// A small airfield on the eastern plateau: a runway with white markings and edge
// lights, an apron joined to it by a short taxiway, a hangar you can drive into, a little control tower whose beacon turns at night, and a windsock.
import * as THREE from 'three';
import { AIRFIELD } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { buildWindsock } from './windsock.js';
import { archAt, roofOverBox } from '../roofs.js';
import { fileOf } from '../../vehicles/modelled.js';
import { framer } from './frame.js';
import { paneMesh, placeMesh, raise } from './raised.js';
import {
  WINDOWS,
  addDoor,
  addFooting,
  addWallLamp,
  addWindow,
  blockGeometry,
  litAtNight,
  shadeByHeight,
  wallsOf,
} from './house.js';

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

/**
 * The hangar built in code, for where there is no model: a curved metal roof on low concrete kerbs,
 * and a wide door in the arched end facing the apron. The roof, its ribs and the end walls are solid
 * shapes swept along the hangar, so they have both faces and no edges to see through.
 */
function plainHangar(shed, y) {
  const { x: hx, z: hz } = AIRFIELD.hangar;
  const { length, half: radius, door } = HANGAR;
  const base = y + 0.3; // where the arch springs from, on top of the kerbs
  /** An arch between two radii (or a half disc, with no inner one) in the hangar's cross-section, `depth` thick along it. */
  const arch = (outer, inner, depth, opening) => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outer, Math.PI, 0, true);
    if (opening) {
      shape.lineTo(opening.half, 0);
      shape.lineTo(opening.half, opening.height);
      shape.lineTo(-opening.half, opening.height);
      shape.lineTo(-opening.half, 0);
    } else if (inner) {
      shape.lineTo(inner, 0);
      shape.absarc(0, 0, inner, 0, Math.PI, false);
    }
    shape.closePath();
    // Twelve straight pieces round the half circle, like the roof's metal sheets.
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
  };
  // Swept along +X from `x`: the shape's own X runs across the hangar (along Z) and Y up.
  const along = (x, extra = {}) => ({ x, y: base, z: hz, ry: Math.PI / 2, ...extra });
  const shade = (outside, inside) => (_x, py, pz) =>
    Math.hypot(py - base, pz - hz) > radius - 0.08 ? outside : inside;
  shed.add(arch(radius, radius - 0.15, length), shade('#b9c0bc', '#8d948f'), along(hx - length / 2));
  for (let k = -2; k <= 2; k++) {
    shed.add(arch(radius + 0.08, radius - 0.02, 0.25), '#9aa29d', along(hx + (k * length) / 5 - 0.125));
  }
  // The closed back wall, and the front with its door, framed round the arch.
  shed.add(arch(radius - 0.1, 0, 0.15), '#d8d3c3', along(hx - length / 2 + 0.05));
  shed.add(arch(radius - 0.1, 0, 0.2, door), '#d8d3c3', along(hx + length / 2 - 0.3));
  shed.add(arch(radius + 0.12, radius - 0.3, 0.4), '#c9c3b2', along(hx + length / 2 - 0.2));
  shed.box(0.3, 0.35, door.half * 2 + 0.2, '#c9c3b2', {
    x: hx + length / 2 - 0.2,
    y: y + door.height + 0.3 + 0.15,
    z: hz,
  });
  for (const side of [-1, 1]) {
    shed.box(0.3, door.height + 0.3, 0.3, '#c9c3b2', {
      x: hx + length / 2 - 0.2,
      y: y + (door.height + 0.3) / 2,
      z: hz + side * (door.half + 0.13),
    });
    // Kerbs under the long sides, and under the front wall either side of the door.
    shed.box(length + 0.4, 0.4, 0.6, '#a7a397', { x: hx, y: y + 0.1, z: hz + side * radius });
    shed.box(0.6, 0.4, radius - door.half - 0.3, '#a7a397', {
      x: hx + length / 2 - 0.2,
      y: y + 0.1,
      z: hz + (side * (radius + door.half + 0.3)) / 2,
    });
  }
  shed.box(0.6, 0.4, radius * 2 + 0.6, '#a7a397', { x: hx - length / 2, y: y + 0.1, z: hz });
  // The floor.
  shed.box(length, 0.1, radius * 2 - 0.6, '#a7a397', { x: hx, y: y + 0.01, z: hz });
  // Inside: a workbench and an oil drum.
  shed.box(1, 1, 4, '#8a6c4c', { x: hx - length / 2 + 1.2, y: y + 0.56, z: hz + 4 });
  shed.add(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 10), '#3f6aa1', {
    x: hx - length / 2 + 1.4,
    y: y + 0.51,
    z: hz - 5,
  });
}

/** The control tower built in code, for where there is no model. */
function plainTower(parts, tx, ty, tz) {
  // Its walls are darker towards the ground and under the roof, and it stands on a low footing.
  const frame = framer({ x: tx, z: tz, rotation: 0 }, ty);
  const office = { width: 7, depth: 6 };
  parts.add(blockGeometry(office.width, office.depth, 0, 3.6, { under: 0.45 }), '#e9e4d4', frame.at(0, 0, 0));
  addFooting(parts, frame, { ...office, height: 0.18, out: 0.1, color: '#a7a397' });
  parts.box(7.3, 0.3, 6.3, '#8f8a7c', { x: tx, y: ty + 3.75, z: tz });
  // Windows on three sides, the door in the fourth, and a narrow one half way up the stem.
  const on = wallsOf(frame, office);
  const pane = { width: 1.2, height: 1, style: { ...WINDOWS.town, bars: [1, 0] } };
  for (const lx of [-2, 0.2, 2.2]) addWindow(parts, on.front(lx, 2.2), pane);
  for (const lx of [-1.8, 1.8]) addWindow(parts, on.back(lx, 2.2), pane);
  addWindow(parts, on.right(0, 2.2), pane);
  addDoor(parts, on.left(1, 0.18), { width: 1, height: 2.1, color: '#6d5a45', frame: '#f4f0e6', pane: true });
  addWallLamp(parts, on.left(0.1, 2.5));
  parts.add(blockGeometry(2.6, 2.6, 3.6, 9.6), '#e9e4d4', frame.at(0, 0, 0));
  const stem = wallsOf(frame, { width: 2.6, depth: 2.6 });
  for (const side of ['front', 'back']) {
    addWindow(parts, stem[side](0, 6.8), { width: 0.5, height: 1, style: { ...WINDOWS.shed, frame: '#f4f0e6' } });
  }
  parts.add(new THREE.CylinderGeometry(2.6, 2.2, 0.5, 8), '#e9e4d4', { x: tx, y: ty + 9.8, z: tz });
  // The glass of the cab: dark by day, with more of the sky in it higher up, and a low light in it at night.
  const glass = shadeByHeight(new THREE.CylinderGeometry(2.5, 2.5, 2, 8), [
    [-1, 0.55],
    [1, 1],
  ]);
  parts.add(litAtNight(glass, 0.22, 1), '#4f6f73', { x: tx, y: ty + 11, z: tz });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    parts.box(0.12, 2, 0.12, '#e9e4d4', { x: tx + Math.sin(a) * 2.45, y: ty + 11, z: tz + Math.cos(a) * 2.45 });
  }
  parts.add(new THREE.CylinderGeometry(2.9, 2.9, 0.3, 8), '#c8432f', { x: tx, y: ty + 12.15, z: tz });
  parts.add(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 6), '#5d5f5a', { x: tx, y: ty + 12.9, z: tz });
}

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
  const hall = fileOf('hangar');
  // Its front, with the door, looks along +X.
  if (hall)
    raise(hall, { parts: shed, panes, lamps: parts }, { x: hx, y, z: hz, ry: Math.PI / 2 }, { bright: () => 0.8 });
  else plainHangar(shed, y);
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
  const high = fileOf('controltower');
  // The panes of the office are lit as rooms are and the stem is dark; the cab stays dim, as they see out of it then.
  const bright = name => (name === 'glow.cab' ? 0.22 : name.startsWith('glow.tall') ? 0 : 0.75);
  if (high) raise(high, { parts, panes }, { x: tx, y: ty, z: tz }, { bright });
  else plainTower(parts, tx, ty, tz);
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
  const vaultAt = hall ? lz => y + HALL.ridge - Math.abs(lz) * HALL.fall : archAt(radius - 0.3, y + 0.3);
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
