// A windmill on the flat-topped hill to the west. Its sails turn slowly all day.
import * as THREE from 'three';
import { WINDMILL } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame } from '../build.js';
import { addRoundFooting } from './house.js';
import { building } from './homes.js';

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
  root.add(body.mesh());
  const sailMesh = sails.mesh();
  hub.add(sailMesh);

  return {
    update(dt) {
      sailMesh.rotation.z -= dt * 0.35;
    },
  };
}
