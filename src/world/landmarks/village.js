// The village out on the outer road in the west: houses on both sides of the road, a pond on
// the green, and the volunteer fire station that every Czech village has, with a tall tower
// for drying the hoses, a siren on the roof and the fire engine parked out front. Sound the
// horn by it and the engine answers with its blue lights. While the player drives the fire
// engine, the station's own is out, and its place on the apron is the player's bay: parked
// there, the door behind it rolls up, the lamp inside comes on, blue lamps flash over the doors
// and a firefighter comes out to wave (see baseanswer.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FORECOURTS, VILLAGE } from '../layout.js';
import { terrainHeight, pondLevel } from '../terrain.js';
import { PartsBuilder, hipRoof } from '../build.js';
import { WINDOWS, addBench, addFooting, addWindow, blockGeometry, gabledHouse, wallsOf } from './house.js';
import { parkedFireEngine } from '../../vehicles/traffic.js';
import { FIRE_STATION_BAY } from '../bases.js';
import { createBaseAnswer } from './baseanswer.js';
import { person } from './footfolk.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { villageHouse } from './villagehouses.js';

const CREAM = '#efe6cf';
const TILES = '#a5503c';
const RED = '#c7312a';
const ALARM = 10;
/** How long the door takes to roll up or down, in seconds. */
const ROLL = 1.8;
/** The blue lamps over the station's doors: how big they are, and where along its front. */
const BLUE_LAMP = { size: [0.5, 0.24, 0.24], across: [-4.7, -0.5, 0.1, 4.3], y: 3.75, z: 1.12 };
/** Where the hose tower stands beside it. */
const TOWER = { x: 7.2, z: -5 };
const FIREFIGHTER = '#33394a';

/**
 * The station, the left of its two doors (`door`, built round the middle of its top so it can roll
 * up) and the lamp behind it (`lamp`) apart.
 */
function fireStation(parts, obstacles, frame, door, lamp) {
  const { at, local, rotation } = frame;
  const hall = building('firestation');
  if (hall) {
    hall.add(parts, at(0, 0, 0), ['body']).addAlone(door, 'door');
    addFooting(parts, frame, { z: -3, width: 11.2, depth: 8.06, height: 0.05 });
    obstacles.push({ ...local(0, -3), halfX: 5.6, halfZ: 4.1, rotation, radius: 0, tall: 7.45 });
    // A lamp under the ceiling of the bay, behind the door.
    lamp.box(1.2, 0.1, 0.3, '#fff1d2', at(-2.6, 3.42, 0.3));
  } else hallInCode(parts, obstacles, frame, door, lamp);
  for (const x of BLUE_LAMP.across) parts.box(...BLUE_LAMP.size, '#2f5fc4', at(x, BLUE_LAMP.y, BLUE_LAMP.z));
  const apron = FORECOURTS.find(court => court.id === 'fire station');
  // A concrete apron, thick enough to reach the ground where it falls away.
  parts.box(apron.x1 - apron.x0, 0.4, apron.z1 - apron.z0, '#b9b6ab', at(0, -0.12, (apron.z0 + apron.z1) / 2));
  const tower = building('hosetower');
  if (tower) {
    tower.add(parts, at(TOWER.x, 0, TOWER.z));
    addFooting(parts, frame, { ...TOWER, width: 3.1, depth: 3.1, height: 0.05 });
  } else towerInCode(parts, frame);
  obstacles.push({ ...local(TOWER.x, TOWER.z), halfX: 1.8, halfZ: 1.8, rotation, radius: 0 });
}

/** The station as it is built where its model can't be had. */
function hallInCode(parts, obstacles, frame, door, lamp) {
  const { at } = frame;
  const [width, depth, eave, ridge] = [11, 8, 4.4, 7.4];
  obstacles.push(
    gabledHouse(parts, frame, {
      z: -3,
      width,
      depth,
      base: 0.1,
      eave: eave + 0.1,
      ridge: ridge + 0.05,
      overhang: 0.5,
      ridgeAlong: 'x',
      walls: CREAM,
      roof: TILES,
      footing: { height: 0.2, out: 0.2 },
    }),
  );
  // Tall windows along the back and in the ends, and a small one up in the gable away from the tower.
  const on = wallsOf(frame, { z: -3, width, depth });
  const tall = { width: 1, height: 1.5, style: WINDOWS.town };
  for (const lx of [-3.5, 0, 3.5]) addWindow(parts, on.back(lx, 2.3), tall);
  for (const lz of [-1.8, 1.8]) addWindow(parts, on.left(lz, 2.3), tall);
  addWindow(parts, on.left(0, 5.7), { width: 0.8, height: 0.9, style: WINDOWS.town });
  addWindow(parts, on.right(-1.8, 2.3), tall);
  parts.box(width + 0.02, 0.35, depth + 0.02, RED, at(0, eave - 0.3, -3)); // red band under the eaves
  // Two big red doors onto the apron.
  parts.box(3.4, 3.4, 0.12, RED, at(2.2, 1.8, 1.02));
  for (let k = 1; k < 4; k++) parts.box(3.36, 0.05, 0.14, '#9e2620', at(2.2, 0.1 + k * 0.85, 1.04));
  door.box(3.4, 3.4, 0.12, RED, { y: -1.7 });
  for (let k = 1; k < 4; k++) door.box(3.36, 0.05, 0.14, '#9e2620', { y: k * 0.85 - 3.4, z: 0.02 });
  // Behind it, the dark of the bay inside, and a lamp under its ceiling.
  parts.box(3.3, 3.3, 0.012, '#3b352d', at(-2.6, 1.75, 1.006));
  lamp.box(1.2, 0.1, 0.05, '#fff1d2', at(-2.6, 3.2, 1.03));
}

/** The tower as it is built where its model can't be had. */
function towerInCode(parts, frame) {
  const { at, rotation } = frame;
  // The hose tower, with slatted openings near the top, a pyramid roof and the siren above.
  // The walls go up to where the roof, hanging out past them from its eaves at 13 m, crosses them.
  const [eaves, peak, reach] = [13, 15.2, 1.9];
  const top = eaves + ((peak - eaves) * (reach - 1.5)) / reach;
  parts.add(blockGeometry(3, 3, 0, top, { under: 1 }), CREAM, at(TOWER.x, 0, TOWER.z));
  parts.box(3.04, 0.35, 3.04, RED, at(TOWER.x, 10.6, TOWER.z));
  for (const [lx, lz, ry] of [
    [0, 1.53, 0],
    [0, -1.53, 0],
    [1.53, 0, Math.PI / 2],
    [-1.53, 0, Math.PI / 2],
  ]) {
    for (let k = 0; k < 4; k++)
      parts.box(1.6, 0.1, 0.08, '#5b4636', at(TOWER.x + lx, 11.4 + k * 0.32, TOWER.z + lz, { ry: rotation + ry }));
  }
  parts.add(hipRoof(reach * 2, reach * 2, eaves, 0, 0, peak), TILES, at(TOWER.x, 0, TOWER.z));
  parts.add(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), '#6b6a5f', at(TOWER.x, 15.6, TOWER.z));
  parts.add(new THREE.CylinderGeometry(0.45, 0.3, 0.45, 10), '#6b6a5f', at(TOWER.x, 16.5, TOWER.z)); // siren
  parts.add(new THREE.ConeGeometry(0.55, 0.3, 10), '#6b6a5f', at(TOWER.x, 16.9, TOWER.z));
}

/**
 * Merges the meshes under `root` that share a material into one mesh each, with where they
 * stand built in, leaving those on `keep` as they are. For a group that never comes apart,
 * while it still stands at the origin.
 */
function mergeByMaterial(root, keep) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse(mesh => {
    if (!mesh.isMesh || keep.includes(mesh.material)) return;
    if (!groups.has(mesh.material)) groups.set(mesh.material, []);
    groups.get(mesh.material).push(mesh);
  });
  for (const [material, meshes] of groups) {
    if (meshes.length < 2) continue;
    const merged = new THREE.Mesh(
      mergeGeometries(meshes.map(mesh => mesh.geometry.clone().applyMatrix4(mesh.matrixWorld))),
      material,
    );
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = meshes[0].receiveShadow;
    for (const mesh of meshes) {
      // And the groups that held only it, such as a wheel's pivot.
      let parent = mesh.parent;
      mesh.removeFromParent();
      while (parent !== root && parent.children.length === 0) {
        const above = parent.parent;
        parent.removeFromParent();
        parent = above;
      }
    }
    root.add(merged);
  }
}

/** The pond: still water inside a ring of flat stones, and a bench on the bank. */
function pond(scene, parts, obstacles) {
  const { x, z, radius } = VILLAGE.pond;
  const level = pondLevel(VILLAGE.pond);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(radius + 0.8, 28).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#5f8f8a', emissive: '#1e3d3c', emissiveIntensity: 0.25 }),
  );
  water.position.set(x, level, z);
  water.receiveShadow = true;
  scene.add(water);
  const stones = 30;
  for (let k = 0; k < stones; k++) {
    const a = (k / stones) * Math.PI * 2;
    const sx = x + Math.cos(a) * (radius + 0.9);
    const sz = z + Math.sin(a) * (radius + 0.9);
    // Flat stones set into the ground, which the car rolls over.
    const top = Math.max(level + 0.08, terrainHeight(sx, sz) + 0.08);
    parts.box(1.9, 0.3, 0.9, k % 3 ? '#a7a497' : '#8f8c80', { x: sx, y: top - 0.15, z: sz, ry: -a + Math.PI / 2 });
  }
  // Facing the water.
  const bench = framer({ x: x + radius + 4, z, rotation: -Math.PI / 2 });
  addBench(parts, bench.at(0, 0, -0.25), { width: 1.8 });
  const [left, right] = [bench.local(-0.8, 0), bench.local(0.8, 0)];
  obstacles.push({ x, z, radius: radius + 0.4 }, { ax: left.x, az: left.z, bx: right.x, bz: right.z, radius: 0.3 });
}

export function buildVillage(scene, obstacles) {
  const parts = new PartsBuilder();
  for (const house of VILLAGE.houses) villageHouse(parts, obstacles, framer(house), house);
  const frame = framer(VILLAGE.fireStation);
  const doorParts = new PartsBuilder();
  const lampParts = new PartsBuilder();
  fireStation(parts, obstacles, frame, doorParts, lampParts);
  pond(scene, parts, obstacles);
  scene.add(parts.mesh());
  // The door rolls up from its foot into the top of the doorway.
  const door = new THREE.Group();
  door.position.copy(frame.at(-2.6, 3.5, building('firestation') ? 0.88 : 1.02));
  door.rotation.y = frame.rotation;
  door.add(doorParts.mesh());
  const lamp = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffcf8a', emissiveIntensity: 0 });
  scene.add(door, lampParts.mesh({ material: lamp, castShadow: false }));

  // Out of the doorway and across the apron, clear of a fire engine in the bay.
  const [inside, outside] = [frame.at(-1.4, 0.1, 0.4), frame.at(2.6, 0.1, 5)];
  const answer = createBaseAnswer(scene, {
    lenses: BLUE_LAMP.across.map(x => {
      const spot = frame.at(x, BLUE_LAMP.y, BLUE_LAMP.z);
      const [w, h, d] = BLUE_LAMP.size;
      return new THREE.BoxGeometry(w + 0.08, h + 0.08, d + 0.08).rotateY(spot.ry).translate(spot.x, spot.y, spot.z);
    }),
    person: {
      body: person({ jacket: FIREFIGHTER, trousers: FIREFIGHTER, hat: '#d8b13a', arms: 'left' }).mesh(),
      jacket: FIREFIGHTER,
      from: inside,
      to: outside,
      inside: true,
    },
  });

  // The fire engine on the apron, facing the road.
  const engine = parkedFireEngine();
  // It never moves, so its parts are drawn a material at a time. The blue lights flash, so they stay apart.
  mergeByMaterial(engine.root, engine.beacons);
  const spot = FIRE_STATION_BAY;
  const { heading } = spot;
  engine.root.position.set(spot.x, terrainHeight(spot.x, spot.z) + 0.06, spot.z);
  engine.root.rotation.y = heading;
  scene.add(engine.root);
  const parked = engine.along.map(along => ({
    x: spot.x - Math.sin(heading) * along,
    z: spot.z - Math.cos(heading) * along,
    radius: 1.3,
  }));
  obstacles.push(...parked);

  let alarm = 0;
  let time = 0;
  let open = false;
  let opened = 0;
  return {
    update(dt) {
      time += dt;
      alarm = Math.max(0, alarm - dt);
      const flash = alarm > 0 && Math.sin(time * 17) > 0;
      engine.beacons[0].emissiveIntensity = alarm > 0 ? (flash ? 2.4 : 0.15) : 0;
      engine.beacons[1].emissiveIntensity = alarm > 0 ? (flash ? 0.15 : 2.4) : 0;
      // The door rolls up or down at an even pace, easing at each end, and the lamp comes on as it goes up.
      opened = THREE.MathUtils.clamp(opened + (open ? dt : -dt) / ROLL, 0, 1);
      const eased = (1 - Math.cos(opened * Math.PI)) / 2;
      door.scale.y = 1 - 0.94 * eased;
      lamp.emissiveIntensity = 0.9 * eased;
      answer.update(dt);
    },
    /** A honk by the fire station sets off the engine's lights for a while, while it is there. */
    hearHorn(x, z) {
      if (!engine.root.visible || Math.hypot(x - spot.x, z - spot.z) > 40) return false;
      alarm = ALARM;
      return true;
    },
    /**
     * While the player drives the fire engine (`away`), the station's own is out and nothing of it
     * stands in the way; with the player's parked in its bay (`home`), the door rolls up.
     */
    setResponder(away, home) {
      engine.root.visible = !away;
      for (const obstacle of parked) obstacle.off = away;
      open = home;
      answer.home = home;
    },
    /** Whether the station's own fire engine is on its apron, and how far its door is up, from 0 to 1, and its firefighter (see baseanswer.js). */
    getState: () => ({ engine: engine.root.visible, door: opened, answer: answer.getState() }),
  };
}
