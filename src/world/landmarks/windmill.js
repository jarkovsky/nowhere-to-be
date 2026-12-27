// A windmill on the flat-topped hill to the west. Its sails turn slowly all day.
import * as THREE from 'three';
import { WINDMILL } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame } from '../build.js';
import {
  Faces,
  STONE,
  WINDOWS,
  addDoor,
  addRoundFooting,
  addWallLamp,
  addWindow,
  drumGeometry,
  shadeByHeight,
} from './house.js';
import { building } from './homes.js';

const WALL = '#ece4d0';
const GREEN = '#5b6f62';

// The sails face the middle of the valley.
const FACING = Math.atan2(-WINDMILL.x, -WINDMILL.z);

export function buildWindmill(scene, obstacles) {
  const { x, z } = WINDMILL;
  const y = terrainHeight(x, z);
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = FACING;
  scene.add(root);

  const [body, sails] = [new PartsBuilder(), new PartsBuilder()];
  const local = localFrame(x, z, FACING);
  /** The hub of the sails, which are built about it and turn with it. */
  const hub = new THREE.Group();
  root.add(hub);
  const mill = building('windmill');
  if (mill) {
    mill.add(body, {}, ['body']).addAlone(sails, 'sails');
    addRoundFooting(
      body,
      { at: (lx, ly, lz) => ({ x: lx, y: ly, z: lz }), local },
      { radius: 4.66, sides: 18, height: 0.05 },
    );
    hub.position.copy(mill.hinge('sails'));
    // The shaft leans back into the roof, which keeps the sails clear of the foot of the tower.
    hub.rotation.x = -0.19;
    // The steps to the door, to one side of the sails.
    obstacles.push({ x, z, radius: 4.8 }, { ...local(Math.sin(0.95) * 4.7, Math.cos(0.95) * 4.7), radius: 1 });
  } else {
    millInCode(body, sails, local);
    hub.position.set(0, 9.8, 3.35);
    obstacles.push({ x, z, radius: 3.8 });
  }
  root.add(body.mesh());
  const sailMesh = sails.mesh();
  hub.add(sailMesh);

  return {
    update(dt) {
      sailMesh.rotation.z -= dt * 0.35;
    },
  };
}

/** The mill as it is built where its model can't be had: the tower and its cap into `body`, the sails about their hub into `sails`. */
function millInCode(body, sails, local) {
  // The tower has eight flat sides, one of them under the sails, and leans in as it rises. It is
  // darker towards the ground and under the cap, and stands on a course of stone.
  const TOP = 9.35;
  const [FOOT, HEAD] = [3.4, 2.3];
  body.add(drumGeometry(HEAD, FOOT, 0, TOP, 8), WALL);
  addRoundFooting(
    body,
    { at: (lx, ly, lz) => ({ x: lx, y: ly, z: lz }), local: local },
    { radius: 3.62, height: 0.35 },
  );
  const turned = { ry: Math.PI / 8 };
  body.add(new THREE.CylinderGeometry(2.55, 2.55, 0.35, 8), '#7c5a44', { y: 9.4, ...turned });
  const cap = shadeByHeight(new THREE.ConeGeometry(2.6, 2.8, 8), [
    [-1.4, 0.78],
    [1.4, 1.06],
  ]);
  body.add(cap, '#7c5a44', { y: 10.9, ...turned });
  /** A place on the side of the tower that faces `turn` round from the sails, `h` up it, leaning as the wall does. */
  const flat = Math.cos(Math.PI / 8);
  const lean = Math.atan2((FOOT - HEAD) * flat, TOP);
  const on = (turn, h) => {
    const reach = (FOOT + ((HEAD - FOOT) * h) / TOP) * flat;
    return { x: Math.sin(turn) * reach, y: h, z: Math.cos(turn) * reach, ry: turn, rx: -lean };
  };
  // The door, up two steps, and a window on each floor above it and at the back.
  addDoor(body, on(0, 0.35), { width: 1.1, height: 2.05, color: GREEN, frame: GREEN, step: null });
  const steps = new Faces();
  steps.box([-0.89, -0.3, 3.5], [0.89, 0.17, 3.95], STONE, { shade: h => (h < 0 ? 0.7 : 1) });
  steps.box([-0.85, -0.3, 3.2], [0.85, 0.33, 3.65], STONE, { shade: h => (h < 0 ? 0.7 : 1) });
  body.add(steps.geometry(), null);
  const style = { ...WINDOWS.farmhouse, frame: GREEN, sill: GREEN };
  addWindow(body, on(0, 4.3), { width: 0.8, height: 0.95, style, lit: true });
  addWindow(body, on(0, 7.1), { width: 0.7, height: 0.85, style });
  addWindow(body, on(Math.PI, 2.6), { width: 0.8, height: 0.95, style });
  addWindow(body, on(Math.PI, 5.8), { width: 0.7, height: 0.85, style });
  addWallLamp(body, on(0, 2.75));
  body.add(new THREE.CylinderGeometry(0.35, 0.35, 1.4, 8), '#5d4a39', { y: 9.8, z: 2.6, rx: Math.PI / 2 }); // axle
  // Four lattice sails on a hub.
  sails.add(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 8), '#5d4a39', { rx: Math.PI / 2 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const rotate = (r, side) => ({ x: Math.cos(a) * r - Math.sin(a) * side, y: Math.sin(a) * r + Math.cos(a) * side });
    const tip = rotate(7.5, 0);
    sails.beam({ x: 0, y: 0, z: 0 }, { ...tip, z: 0 }, 0.24, '#6a5340');
    // Canvas panel beside the spar, framed by thin slats.
    const panel = rotate(4.6, 0.75);
    sails.box(5.6, 1.3, 0.06, '#f1ead8', { ...panel, z: 0.05, rz: a });
    for (let k = 0; k <= 4; k++) {
      const slat = rotate(1.8 + k * 1.4, 0.75);
      sails.box(0.06, 1.4, 0.1, '#6a5340', { ...slat, z: 0.1, rz: a });
    }
  }
}
