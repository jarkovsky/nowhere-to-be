// The landscape itself: ground, trail, water, vegetation, distant peaks and the fence.
import * as THREE from 'three';
import { angleDelta, createRandom, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import {
  LAKE,
  ROAD,
  ROAD_HALF_WIDTH,
  CREEK,
  CREEK_HALF_WIDTH,
  BROOK,
  BROOK_HALF_WIDTH,
  SPRING,
  TRACK_ROCKS,
  FORD,
  CAMP_TRAIL,
  TRACKS,
  VALLEY_TRACKS,
  DRIVEWAYS,
  inOrchard,
  ORCHARD,
  CRASH,
  ROUGH_GROUND,
  inDiscovery,
  onForecourt,
  RAILWAY,
  HALT,
  onBridgeDeck,
  FISHING,
  TUNNEL,
  VALLAVIK,
  WATERFALL,
  CABIN,
  FARM,
  TOWER,
  WINDMILL,
  ROADWORKS,
  HELIPAD,
  KRYSTOF,
  CHAPEL,
  FIELDS,
  FARMSTEAD,
  KNOLLS,
  SPAWN,
  DEPOT,
  VALLEY_RADIUS,
  UPLANDS_RADIUS,
  RING_ROAD,
  LINKS,
  AIRFIELD,
  PAVED,
  FAR_LANDS,
  GRAVEL,
  GRAVEL_HALF_WIDTH,
  RIVERS,
  OUTER_ROAD,
  SPANS,
  ROCK_FIELDS,
  FJORD,
  FJORD_VILLAGE,
  LOFOTEN,
  LAKELAND,
  inLakeland,
  ROCKTOWN,
  inRocktown,
  FOOTHILLS,
  inFoothills,
  FOREST,
  inForest,
  GORGE,
  FROZENSEA,
  inGorge,
  inFjord,
  FARMS,
  VILLAGE,
  inCrop,
  onAirfield,
  onPaved,
  onGravel,
  rockiness,
  ruggedness,
  gullyDepth,
  ROUGH,
  RUGGED,
  lakeDistance,
  winterness,
  HARBOUR,
  ISLAND,
  SEA,
  PADS,
  coastAt,
  inHarbour,
} from './layout.js';
import { eastTakes, eastTook } from './island.js';
import {
  terrainHeight,
  naturalHeight,
  placementHeight,
  cutForFarRoad,
  heightBeforeEast,
  brookLevel,
  creekLevel,
  riverLevel,
  raceLevel,
  snowCover,
  waterLevel,
  boulderClimb,
  placeBoulder,
  POOL,
  FORDS,
} from './terrain.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  PartsBuilder,
  flatMaterial,
  freeze,
  mergeByArea,
  prism,
  separateMeshKinds,
  tintable,
  vertexColorMaterial,
} from './build.js';
import { SWAY, foliageMaterial, groundMaterial } from './detail.js';
import { growsTall } from './trample.js';
import { createGround } from './ground.js';
import { createGrass } from './grass.js';
import { BARE_GROUND, groundColors } from './groundcolor.js';
import { LONG_GRASS_RANGE, addLongGrass, grassClumpGeometry } from './longgrass.js';
import {
  PLACED_TRACKS,
  grows,
  growsAnywhere,
  inMud,
  isClearGround,
  onPlacedGravel,
  steepness,
  tunnelTakes,
} from './placing.js';
import { lakelandTakes } from './lakeland.js';
import { rocktownIsClear, rocktownTakes } from './rocktown.js';
import { rockTaken } from './rockplan.js';
import { foothillsIsClear, foothillsTakes } from './foothills.js';
import { mountainsIsClear, mountainsTakes } from './mountains.js';
import { MOUNTAINS as NORTH, inMountains } from './layout.js';
import { forestByWay, forestIsClear, forestTakes } from './forest.js';
import { gorgeByWay, gorgeIsClear, gorgeTakes } from './gorge.js';
import { newtownIsClear, newtownTakes } from './newtown.js';
import { beachTakes } from './beachground.js';
import { BEACH_REACH, buildBeachScenery } from './beachscenery.js';
import { BEACH, polygonDistance } from './layout.js';
import { NEWTOWN, inNewtown } from './layout.js';
import { PAD_RADIUS } from './landmarks/helipad.js';
import { placeCrags } from './crags.js';
import { buildRanges } from './ranges.js';
import { boulderGeometry, rockMaterial } from './rocks.js';
import {
  LEAVES,
  Shape,
  TRUNK,
  addBough,
  addFruit,
  addTrunk,
  addLeafyCrown,
  birchGeometry,
  broadleafGeometry,
  bushGeometry,
  coniferGeometry,
  fernGeometry,
  pineGeometry as oldPineGeometry,
} from './trees.js';
import { groundBehindHills, highestNear, lookOverHills } from './hills.js';
import { createScatter } from './scatter.js';
import { haze, lostInHaze } from './sight.js';
import { buildDesertScenery, desertTakes } from './sand.js';
import { WINTER_TINTS } from './snow.js';
import { buildIce } from './ice.js';
import { inSlices, runInSlices, runToEnd } from '../core/slices.js';
import { NEAR } from './later.js';
import { compiled } from './compiled.js';
import { WATER_MIRROR, reflectSky } from './reflection.js';
import { insideMountainMine } from './mineplan.js';

const random = createRandom(82741);

/**
 * The ground's colours used to be drawn from the numbers above, one run of them for every point of
 * the valley's old grid, before anything else was placed by them. They have numbers of their own
 * now (see groundcolor.js), and that many are skipped instead, so that every tree, rock and flower
 * stays where it is however the grid changes (see buildScenery).
 */
const LEGACY_GROUND_DRAWS = 625 * 625 * 4;

/** Which way the ground faces at a point, from the slope around it. */
function groundNormal(x, z) {
  const dx = (terrainHeight(x + 1, z) - terrainHeight(x - 1, z)) / 2;
  const dz = (terrainHeight(x, z + 1) - terrainHeight(x, z - 1)) / 2;
  return new THREE.Vector3(-dx, 1, -dz).normalize().toArray();
}

const PACKED_SNOW = new THREE.Color('#e3e8e4');
/** Roads and tracks in the winter, trodden and bluer than the drifts either side. */
const PACKED_WINTER = new THREE.Color('#cdd9f0');

/**
 * A strip draped over the ground along a path, optionally offset sideways or
 * skipping a stretch. Where it crosses snow it is snowed over too.
 */
export function ribbon(path, halfWidth, color, options) {
  return ribbonMesh(ribbonGeometry(path, halfWidth, color, options));
}

/** Shaded like the ground beneath it, so it doesn't show its facets where the ground doesn't. */
/** Roads, tracks and paths are drawn over the ground, pulled a little towards the camera. */
const RIBBON = groundMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

/** The roads, tracks and paths are drawn a square of this side at a time. */
const RIBBON_CELL = 240;

/** Where a stretch of road or track lies, and the most any of it stands above the highest ground about it. */
function ribbonReach(mesh) {
  const { position } = mesh.geometry.attributes;
  const reach = { mesh, x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity, lift: 0 };
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    reach.x0 = Math.min(reach.x0, x);
    reach.x1 = Math.max(reach.x1, x);
    reach.z0 = Math.min(reach.z0, z);
    reach.z1 = Math.max(reach.z1, z);
    reach.lift = Math.max(reach.lift, y - highestNear(x, z));
  }
  return reach;
}

export function ribbonMesh(geometry) {
  const mesh = new THREE.Mesh(geometry, RIBBON);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Where a road or track ends on another, its strip is not cut square across but follows the
 * other's edge: every corner of it lying on the other road, within a few metres of that end, is
 * slid along the strip until it is just inside the other road's edge. The end is then an edge
 * following the other road's own, with no gap and no corner of it laid across the other road.
 * `road` is the path met, `half` its half width, `end` whether it is the strip's far end that
 * meets it and `tuck` how far in under its edge the strip goes.
 */
function slideToEdge(x, z, sample, { road, half, end = false, tuck = 0.04 }) {
  const edge = half - tuck;
  if (road.nearest(x, z).distance >= edge) return [x, z];
  const sign = end ? -1 : 1;
  let low = 0;
  let high = 40;
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2;
    if (road.nearest(x + sign * sample.dx * mid, z + sign * sample.dz * mid).distance < edge) low = mid;
    else high = mid;
  }
  return [x + sign * sample.dx * high, z + sign * sample.dz * high];
}

export function ribbonGeometry(
  path,
  halfWidth,
  color,
  { lift = 0.06, offset = 0, skip = () => false, across = 4, meets = [] } = {},
) {
  const base = new THREE.Color(color);
  const tint = new THREE.Color();
  // Each row of corners across the path is stored once and shared by the quads either side of
  // it: `rows` holds the first vertex of each, or -1 where the path is skipped.
  const { samples } = path;
  const rows = samples.map(sample => !skip(sample.s));
  const vertices = rows.filter(Boolean).length * (across + 1);
  const positions = new Float32Array(vertices * 3);
  const normals = new Float32Array(vertices * 3);
  const colors = new Float32Array(vertices * 3);
  let v = 0;
  samples.forEach((sample, i) => {
    if (!rows[i]) return (rows[i] = -1);
    rows[i] = v / 3;
    for (let j = 0; j <= across; j++, v += 3) {
      const side = offset + ((j / across) * 2 - 1) * halfWidth;
      let x = sample.x - sample.dz * side;
      let z = sample.z + sample.dx * side;
      for (const join of meets) {
        const reach = join.end ? path.length - sample.s : sample.s;
        if (reach < 30) [x, z] = slideToEdge(x, z, sample, join);
      }
      const snow = snowCover(x, z);
      positions.set([x, terrainHeight(x, z) + lift, z], v);
      normals.set(groundNormal(x, z), v);
      tint.copy(base).lerp(PACKED_SNOW, snow).lerp(PACKED_WINTER, winterness(x, z)).toArray(colors, v);
    }
  });
  const indices = [];
  const count = path.closed ? rows.length : rows.length - 1;
  for (let i = 0; i < count; i++) {
    const a = rows[i];
    const b = rows[(i + 1) % rows.length];
    if (a < 0 || b < 0) continue;
    for (let j = 0; j < across; j++) indices.push(a + j, a + j + 1, b + j, a + j + 1, b + j + 1, b + j);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

const inTunnel = s => ROAD.apart(s, TUNNEL.s) < TUNNEL.length / 2 + 4;
const onBridge = s => onBridgeDeck(ROAD, s);

/**
 * A flat strip of water along a stream, `halfWidth` either side of it at `level(s)`, leaving
 * out the stretches where `skip(s)` and stopping for good where `until(s)`.
 */
function waterStrip(path, halfWidth, level, { skip = () => false, until = () => false } = {}) {
  const positions = [];
  let previous = null;
  for (const { x, z, dx, dz, s } of path.samples) {
    if (until(s)) break;
    if (skip(s)) {
      previous = null;
      continue;
    }
    const y = level(s);
    const left = [x + dz * halfWidth, y, z - dx * halfWidth];
    const right = [x - dz * halfWidth, y, z + dx * halfWidth];
    if (previous) positions.push(...previous[0], ...previous[1], ...left, ...previous[1], ...right, ...left);
    previous = [left, right];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const RIVER_WATER = new THREE.MeshLambertMaterial({
  color: '#ffffff',
  vertexColors: true,
  emissive: '#285f63',
  emissiveIntensity: 0.3,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
});

/**
 * The water of a river, a ribbon whose colour shows what it is doing there: darker where it
 * runs slow and deep, paler over the riffles and the shallows of a ford, and paler again at
 * the edges. It stops where `skip(s)`.
 */
function riverStrip(river, skip) {
  const deep = new THREE.Color('#689fa6');
  const run = new THREE.Color('#7fb8bb');
  const pale = new THREE.Color('#bcdedc');
  // In the winter the open water is darker and colder, a blue-grey.
  const cold = new THREE.Color('#38577f');
  const positions = [];
  const colors = [];
  const indices = [];
  const tone = new THREE.Color();
  let previous = -1;
  for (const { x, z, dx, dz, s } of river.path.samples) {
    if (skip(s)) {
      previous = -1;
      continue;
    }
    const y = riverLevel(river, s);
    const half = river.halfWidth(s) * 1.2 + 2.5;
    const winter = winterness(x, z);
    tone
      .copy(deep)
      .lerp(run, smoothstep(river.flow(s), 0.5, 1.5))
      .lerp(pale, river.shallow(s) * 0.85)
      .lerp(cold, winter);
    const row = positions.length / 3;
    for (const [across, edge] of [
      [-1, 0.4],
      [0, 0],
      [1, 0.4],
    ]) {
      positions.push(x - dz * half * across, y, z + dx * half * across);
      colors.push(
        ...tone
          .clone()
          .lerp(pale, edge * (1 - 0.7 * winter))
          .toArray(),
      );
    }
    if (previous >= 0) {
      const [aL, aM, aR, bL, bM, bR] = [previous, previous + 1, previous + 2, row, row + 1, row + 2];
      indices.push(aL, aM, bL, aM, bM, bL, aM, aR, bM, aR, bR, bM);
    }
    previous = row;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Further off than this, streaks and flecks a hand wide on the water can't be made out. */
const FLECKS_SEEN = 300;

/** Draws the first `count` of an instanced mesh, just laid down, and hands only those to the graphics card. */
function drawFirst(mesh, count) {
  mesh.count = count;
  mesh.visible = count > 0;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceMatrix.needsUpdate = count > 0;
}

/**
 * Pale streaks on the rivers that drift downstream with the current: long and quick where the
 * water runs fast, short and slow where it is still, and most of them over the riffles. Only
 * those near the camera are moved and drawn, since the rest can't be seen.
 */
/** True in one of the lands beyond the valley that has its own rivers, `margin` in from its fence. */
const inOwnLand = (x, z, margin = 0) =>
  inLakeland(x, z, margin) ||
  inRocktown(x, z, margin) ||
  inFoothills(x, z, margin) ||
  inForest(x, z, margin) ||
  inGorge(x, z, margin);

function buildRipples(scene) {
  const random = createRandom(6113);
  const ripples = [];
  for (const river of RIVERS) {
    // A river laid since the lakeland's has numbers of its own, so it moves none of the others' ripples.
    const draw = river.own ? createRandom(river.own) : random;
    const { samples, spacing, length } = river.path;
    const flows = samples.map(p => river.flow(p.s));
    const reaches = samples.map(p => river.halfWidth(p.s) * 0.85);
    const levels = samples.map(p => riverLevel(river, p.s) + 0.035);
    let made = 0;
    for (let tries = 0; made < length / 6 && tries < length; tries++) {
      const s = draw() * length;
      if (draw() > 0.25 + 0.75 * river.shallow(s)) continue;
      const near = river.path.at(s);
      if (Math.hypot(near.x, near.z) > VALLEY_RADIUS + 60 && !inOwnLand(near.x, near.z)) continue;
      ripples.push({
        river,
        flows,
        reaches,
        levels,
        spacing,
        length,
        s,
        side: draw() * 2 - 1,
        size: 0.8 + draw() * 0.8,
        phase: draw() * 6.3,
        // Fainter in the winter.
        faint: 1 - 0.65 * winterness(near.x, near.z),
        x: near.x,
        z: near.z,
      });
      made++;
    }
  }
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.6, 0.1),
    new THREE.MeshBasicMaterial({ color: '#e9f5f0', transparent: true, opacity: 0.5, depthWrite: false }),
    ripples.length,
  );
  mesh.frustumCulled = false;
  // What is see-through is drawn in the order of how far off its middle is. That of the ripples is the
  // valley's, wherever those near the camera are, so the rivers' own water is drawn over them out there.
  mesh.boundingSphere = new THREE.Sphere();
  scene.add(mesh);
  const dummy = new THREE.Object3D();
  let time = 0;
  return {
    update(dt, eye) {
      time += dt;
      let near = 0;
      for (const ripple of ripples) {
        if ((ripple.x - eye.x) ** 2 + (ripple.z - eye.z) ** 2 > FLECKS_SEEN * FLECKS_SEEN) continue;
        const k = Math.round(ripple.s / ripple.spacing);
        const flow = ripple.flows[Math.min(k, ripple.flows.length - 1)];
        ripple.s = (ripple.s + dt * flow * 0.8) % ripple.length;
        const side = ripple.side * ripple.reaches[Math.min(k, ripple.reaches.length - 1)];
        const p = ripple.river.path.offset(ripple.s, side);
        ripple.x = p.x;
        ripple.z = p.z;
        const swell = 0.8 + 0.2 * Math.sin(time * 0.9 + ripple.phase);
        dummy.position.set(p.x, ripple.levels[Math.min(k, ripple.levels.length - 1)], p.z);
        dummy.rotation.set(-Math.PI / 2, 0, Math.atan2(p.dx, p.dz) + Math.PI / 2);
        dummy.scale.set(((0.6 + flow * 1.1) * ripple.size * swell * ripple.faint) / 0.6, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(near++, dummy.matrix);
      }
      drawFirst(mesh, near);
    },
  };
}

function buildWater(scene) {
  const lakeMaterial = reflectSky(
    flatMaterial('#6fa8a6', { emissive: '#1d4c50', emissiveIntensity: 0.25 }),
    WATER_MIRROR,
  );
  const lakeGeometry = new THREE.CircleGeometry(1, 72);
  lakeGeometry.rotateX(-Math.PI / 2);
  const lake = new THREE.Mesh(lakeGeometry, lakeMaterial);
  // Big enough to reach the shore everywhere; the ground hides the rest.
  lake.scale.set(LAKE.rx * 2.05, 1, LAKE.rz * 2.05);
  lake.position.set(LAKE.x, LAKE.level, LAKE.z);
  lake.receiveShadow = true;
  scene.add(lake);

  // The lakeland's lake and tarn are one sheet of water at their level, and the ground hides the rest.
  const tarn = new THREE.Mesh(new THREE.CircleGeometry(275, 48).rotateX(-Math.PI / 2), lakeMaterial);
  const amid = LAKELAND.spot(52, 60);
  tarn.position.set(amid.x, LAKELAND.level, amid.z);
  tarn.receiveShadow = true;
  scene.add(tarn);

  // The rock town's lake and its marsh pond, each a sheet at its own level.
  for (const [oval, level] of [
    [ROCKTOWN.lake, ROCKTOWN.level],
    [ROCKTOWN.marsh, ROCKTOWN.marsh.level],
  ]) {
    const sheet = new THREE.Mesh(new THREE.CircleGeometry(oval.along + 24, 40).rotateX(-Math.PI / 2), lakeMaterial);
    const amid = ROCKTOWN.spot(oval.a, oval.c);
    sheet.position.set(amid.x, level, amid.z);
    sheet.receiveShadow = true;
    scene.add(sheet);
  }

  // The foothills' reservoir, a sheet cut off square along the dam, which holds it back, and the
  // fish ponds, each a sheet at its own level a little bigger than its water.
  {
    const { lake, dam, level } = FOOTHILLS;
    const outline = new THREE.Shape();
    for (let k = 0; k < 96; k++) {
      const turn = (k / 96) * Math.PI * 2;
      const [da, dc] = [Math.cos(turn), Math.sin(turn)];
      // Out from the middle until well clear of the shore, but never past the dam's line.
      let reach = 10;
      while (reach < 400 && FOOTHILLS.outside(lake.a + da * reach, lake.c + dc * reach) < 12) reach += 4;
      const a = Math.max(dam.a, lake.a + da * reach);
      const { x, z } = FOOTHILLS.spot(a, lake.c + dc * reach);
      // The shape is drawn in X and -Z, as it is turned to lie flat.
      if (k) outline.lineTo(x, -z);
      else outline.moveTo(x, -z);
    }
    const reservoir = new THREE.Mesh(new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2), lakeMaterial);
    reservoir.position.y = level;
    reservoir.receiveShadow = true;
    scene.add(reservoir);
    for (const pond of FOOTHILLS.ponds) {
      const sheet = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), lakeMaterial);
      const { x, z } = FOOTHILLS.spot(pond.a, pond.c);
      sheet.position.set(x, pond.level, z);
      sheet.scale.set(pond.along + 4, 1, pond.across + 4);
      // Its long way across the chain, as the pond lies (see FOOTHILLS.ovalOut).
      const [dx, dz] = FOOTHILLS.along(Math.cos(pond.turn), Math.sin(pond.turn));
      sheet.rotation.y = -Math.atan2(dz, dx);
      sheet.receiveShadow = true;
      scene.add(sheet);
    }
  }

  // The forest's dark glacial lake, cut to its own outline a little out beyond its shore so it
  // reaches nowhere along the river leaving it; the pools on the bog, black with peat; and the
  // canal, a ribbon of brown water between its walls, and the pool at its lower end.
  {
    const { lake, bog, canal, pool } = FOREST;
    const dark = reflectSky(flatMaterial('#3f5b5a', { emissive: '#0f2626', emissiveIntensity: 0.25 }), WATER_MIRROR);
    const outline = new THREE.Shape();
    for (let k = 0; k < 96; k++) {
      const turn = (k / 96) * Math.PI * 2;
      const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
      let reach = lake.radius * 0.5;
      while (reach < lake.radius * 2 && FOREST.lakeOut(lake.x + dx * reach, lake.z + dz * reach) < 1.5) reach += 0.5;
      const [x, z] = [lake.x + dx * reach, lake.z + dz * reach];
      if (k) outline.lineTo(x, -z);
      else outline.moveTo(x, -z);
    }
    const sheet = new THREE.Mesh(new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2), dark);
    sheet.position.y = lake.level;
    sheet.receiveShadow = true;
    scene.add(sheet);
    const peaty = flatMaterial('#3a3a2e', { emissive: '#14140c', emissiveIntensity: 0.2 });
    for (const p of FOREST.pools) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(p.radius + 0.6, 24).rotateX(-Math.PI / 2), peaty);
      disc.position.set(p.x, bog.level - 0.08, p.z);
      disc.receiveShadow = true;
      scene.add(disc);
    }
    const brown = flatMaterial('#4c5444', { emissive: '#171c14', emissiveIntensity: 0.2 });
    // Not in the tunnel, in the pool, which has its own, nor in the river where the canal leaves it.
    const inside = s => {
      const { x, z } = canal.path.at(s);
      return (s > canal.tunnel.from + 1 && s < canal.tunnel.to - 1) || FOREST.poolOut(x, z) < -0.5 || s < 2.5;
    };
    const ribbonOfWater = new THREE.Mesh(waterStrip(canal.path, canal.halfWidth, canal.level, { skip: inside }), brown);
    ribbonOfWater.receiveShadow = true;
    scene.add(ribbonOfWater);
    const basin = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), brown);
    basin.scale.set(pool.across, 1, pool.along);
    basin.position.set(pool.x, pool.level, pool.z);
    basin.receiveShadow = true;
    scene.add(basin);
  }

  // The gorge's reservoir: one sheet of water at its level over the whole of its winding valley,
  // cut off along the dam's upstream face; the ground hides the rest.
  {
    const { level, dam } = GORGE;
    const sheet = new THREE.Shape();
    const x0 = GORGE.x - GORGE.half - GORGE.radius + 30;
    const [z0, z1] = [GORGE.z - GORGE.radius + 40, GORGE.z + GORGE.radius - 60];
    const face = Array.from({ length: 13 }, (_, k) =>
      dam.at(lerp(dam.from - 0.06, dam.to + 0.06, k / 12), -dam.half + 0.2),
    );
    sheet.moveTo(x0, -z0);
    sheet.lineTo(face[0].x, -z0);
    for (const p of face) sheet.lineTo(p.x, -p.z);
    sheet.lineTo(face.at(-1).x, -z1);
    sheet.lineTo(x0, -z1);
    sheet.lineTo(x0, -z0);
    const water = new THREE.Mesh(new THREE.ShapeGeometry(sheet).rotateX(-Math.PI / 2), lakeMaterial);
    water.position.y = level;
    water.receiveShadow = true;
    scene.add(water);
  }

  // The creek: a ribbon of water following the bed, stopping where it meets the lake.
  const creekMaterial = flatMaterial('#86bfc0', { emissive: '#285f63', emissiveIntensity: 0.3 });
  const creek = new THREE.Mesh(
    waterStrip(CREEK, CREEK_HALF_WIDTH + 1.7, creekLevel, { until: s => creekLevel(s) < LAKE.level }),
    creekMaterial,
  );
  creek.receiveShadow = true;
  scene.add(creek);

  // The brook, from its spring pool down over the ford and into the lake, and the rivers out
  // in the outlands. Their edges reach into the banks, which hide them. They are clear enough
  // to see the road under the water at the fords.
  const brookMaterial = new THREE.MeshLambertMaterial({
    color: '#7fb8bb',
    emissive: '#285f63',
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  // The brook's water stops where its bed meets the lake's level, and eases down to the lake's
  // surface over the last few metres, so it runs into the lake with no step and nothing of it
  // hangs over the lake's own water.
  const shore = BROOK.samples.find(p => p.s > FORD.brook && terrainHeight(p.x, p.z) <= LAKE.level + 0.02)?.s;
  const brookWater = s =>
    shore === undefined ? brookLevel(s) : lerp(brookLevel(s), LAKE.level - 0.03, smoothstep(s, shore - 7, shore));
  const brook = new THREE.Mesh(
    waterStrip(BROOK, BROOK_HALF_WIDTH + 3, brookWater, {
      skip: s => s < SPRING.radius,
      until: s => shore !== undefined && s > shore,
    }),
    brookMaterial,
  );
  brook.receiveShadow = true;
  scene.add(brook);
  for (const river of RIVERS) {
    inPieces(river.path, outside => {
      const water = new THREE.Mesh(riverStrip(river, outside), RIVER_WATER);
      water.receiveShadow = true;
      scene.add(water);
    });
  }
  // The foothills' mill race, a ribbon of water level with the stream beside it.
  {
    const { path, halfWidth } = FOOTHILLS.race;
    const level = s => raceLevel(path.at(s).x, path.at(s).z);
    const race = new THREE.Mesh(waterStrip(path, halfWidth + 0.6, level), brookMaterial);
    race.receiveShadow = true;
    scene.add(race);
  }
  const ripples = buildRipples(scene);
  const ice = buildIce(scene);
  const spring = new THREE.Mesh(new THREE.CircleGeometry(SPRING.radius + 1.2, 20).rotateX(-Math.PI / 2), brookMaterial);
  spring.position.set(SPRING.x, brookLevel(0), SPRING.z);
  scene.add(spring);

  const poolGeometry = new THREE.CircleGeometry(WATERFALL.poolRadius + 2.5, 28);
  poolGeometry.rotateX(-Math.PI / 2);
  const pool = new THREE.Mesh(poolGeometry, creekMaterial);
  pool.position.set(POOL.x, POOL.level, POOL.z);
  scene.add(pool);

  // Flecks of foam drifting downstream and gentle glints on the lake.
  const foamCount = 66;
  const foam = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.6, 0.1),
    new THREE.MeshBasicMaterial({ color: '#e4f3ee', transparent: true, opacity: 0.55 }),
    foamCount,
  );
  const foamSeeds = Array.from({ length: foamCount }, () => ({
    offset: random(),
    side: (random() - 0.5) * 2.6,
    speed: 0.025 + random() * 0.02,
  }));
  foam.frustumCulled = false;
  scene.add(foam);

  // Glints on the lake: one instanced mesh, gently stretching.
  const glints = [];
  for (let i = 0; i < 28; i++) {
    const x = LAKE.x + (random() - 0.5) * LAKE.rx * 1.8;
    const z = LAKE.z + (random() - 0.5) * LAKE.rz * 1.8;
    if (lakeDistance(x, z) <= 0.85) glints.push({ x, z, length: 2 + random() * 7, width: 0.12 + random() * 0.12 });
  }
  const glintMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#c3dccf', transparent: true, opacity: 0.35 }),
    glints.length,
  );
  glintMesh.frustumCulled = false;
  scene.add(glintMesh);

  // Where the streams the foam drifts down are.
  const streams = new THREE.Sphere().setFromPoints([...BROOK.samples, ...CREEK.samples].map(p => ({ ...p, y: 0 })));
  const dummy = new THREE.Object3D();
  let time = 0;
  return {
    update(dt, eye) {
      time += dt;
      ripples.update(dt, eye);
      ice.update(dt, eye);
      glintMesh.visible = Math.hypot(eye.x - LAKE.x, eye.z - LAKE.z) < LAKE.rx + LAKE.rz + FLECKS_SEEN;
      if (glintMesh.visible) moveGlints();
      foam.visible = Math.hypot(eye.x - streams.center.x, eye.z - streams.center.z) < streams.radius + FLECKS_SEEN;
      if (foam.visible) moveFoam();
    },
  };

  function moveGlints() {
    glints.forEach((glint, i) => {
      dummy.position.set(glint.x, LAKE.level + 0.04, glint.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(glint.length * (1 + Math.sin(time * 0.35 + i) * 0.14), 1, glint.width);
      dummy.updateMatrix();
      glintMesh.setMatrixAt(i, dummy.matrix);
    });
    glintMesh.instanceMatrix.needsUpdate = true;
  }

  function moveFoam() {
    const usable = CREEK.length * 0.72;
    const brookReach = BROOK.length * 0.86;
    foamSeeds.forEach((seed, i) => {
      // Every third fleck drifts down the brook instead of the creek.
      const inBrook = i % 3 === 0;
      const s = ((seed.offset + time * seed.speed) % 1) * (inBrook ? brookReach : usable);
      const p = (inBrook ? BROOK : CREEK).offset(s, seed.side * (inBrook ? 0.6 : 1));
      dummy.position.set(p.x, (inBrook ? brookLevel(s) : creekLevel(s)) + 0.03, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, Math.atan2(p.dx, p.dz) + Math.PI / 2);
      dummy.updateMatrix();
      foam.setMatrixAt(i, dummy.matrix);
    });
    foam.instanceMatrix.needsUpdate = true;
  }
}

/** How far away flowers and grass can still be made out. */
const DETAIL_RANGE = 170;
/** Bushes, stumps and logs are a little bigger. */
const UNDERGROWTH_RANGE = 250;
/** Beyond this, rocks are all drawn with one simpler shape. */
const ROCK_DETAIL = 140;
/** The fence beyond this is thinner than a pixel. */
const FENCE_RANGE = 450;
/** Trees and rocks far off are looked for in the camera's view a square of this side at a time. */
const FAR_CELL = 120;

/**
 * Shades a tree's leaves as one soft crown: each corner's normal points out from the middle of
 * the crown, round (x, `middle`, z) and squashed by `squash` up and down, mixed with a little of
 * its own face's, so the light runs round the whole tree while its tiers and clumps still show.
 * Faces turned down are darker, as little light gets under the branches. The trunk is left be.
 */
export function crownShading(geometry, middle, squash = 1) {
  const { position, normal, color, tinted } = geometry.attributes;
  const out = new THREE.Vector3();
  const face = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (!tinted.getX(i)) continue;
    face.fromBufferAttribute(normal, i);
    out.set(position.getX(i), (position.getY(i) - middle) * squash, position.getZ(i)).normalize();
    out.multiplyScalar(0.7).addScaledVector(face, 0.3).normalize();
    normal.setXYZ(i, out.x, out.y, out.z);
    const shade = face.y < -0.2 ? 0.62 : 1;
    color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade);
  }
  // Drawn with the 'crowns' foliage material, which shades it smoothly.
  geometry.userData.crown = true;
  return geometry;
}

/** A spruce (see coniferGeometry in trees.js), for seeing from `distance`: 'near', 'far' off or 'furthest' off. */
export function pineGeometry(distance = 'near') {
  return coniferGeometry('spruce', distance);
}

/** A broadleaved tree (see broadleafGeometry in trees.js), for seeing from `distance`. */
export function roundTreeGeometry(distance = 'near') {
  return broadleafGeometry(distance);
}

export { birchGeometry, bushGeometry };

/** The colours of ripe apples and pears, and of the leaves that turn on fruit trees. */
export const FRUIT = { apple: '#c4382a', pear: '#d6bf4a', plum: '#5d3f78' };

/**
 * An apple or pear tree, pruned low and wide: a short trunk forking into boughs, a broad crown
 * of leafy clumps, and the fruit hanging low round the outside of it, where it is in view.
 */
export function fruitTreeGeometry(fruit = 'apple', light = false) {
  const shape = new Shape();
  const random = createRandom(53);
  const bark = new THREE.Color(TRUNK).toArray();
  addTrunk(
    shape,
    [
      [0, 0.21, bark],
      [1.5, 0.15, bark],
    ],
    [2.6, bark],
  );
  for (const [x, y, z] of [
    [0.95, 2.5, 0.2],
    [-0.9, 2.45, 0.4],
    [0.05, 2.55, -0.95],
  ])
    addBough(shape, [0, 1.45, 0], [x, y, z], 0.09, bark);
  const middle = [0, 3.0, 0];
  const lobes = [
    [1.55, 0, 3.15, 0, 0.9],
    [1.1, 1.1, 2.75, 0.35, 0.95],
    [1.1, -1.1, 2.7, -0.4, 0.95],
    [1.0, 0.25, 3.0, -1.1, 1],
    [1.0, -0.35, 2.85, 1.1, 1],
    [0.95, 0.35, 3.85, 0.2, 0.9],
  ].map(([r, x, y, z, tall]) => ({ r, x, y, z, tall, plain: light }));
  const leaves = shape.count;
  // A lighter tree, for a whole orchard of them, has plainer lobes, fewer leaves and a third of the fruit.
  addLeafyCrown(shape, random, lobes, middle, { count: light ? 110 : 220, size: light ? 0.72 : 0.6 });
  // Each fruit sits a little into the faces of the crown, wherever they are that way out.
  for (let n = 0; n < (light ? 6 : 17); n++) {
    const a = n * 2.39996 + 0.6;
    const down = -0.1 - ((n * 0.37) % 0.45);
    const flat = Math.sqrt(1 - down * down);
    const way = [Math.cos(a) * flat, down, Math.sin(a) * flat];
    const out = shape.reach(middle, way, leaves) - 0.04;
    addFruit(
      shape,
      middle.map((v, k) => v + way[k] * out),
      0.11,
      FRUIT[fruit],
      fruit === 'pear' ? 1.35 : 1,
    );
  }
  return shape.geometry(true);
}

export function stumpGeometry() {
  const parts = new PartsBuilder();
  parts.add(new THREE.CylinderGeometry(0.42, 0.55, 0.7, 7), '#80694b', { y: 0.3 });
  parts.add(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 7), '#c9ad7c', { y: 0.66 });
  return parts.geometry();
}

export function logGeometry() {
  const parts = new PartsBuilder();
  parts.add(new THREE.CylinderGeometry(0.33, 0.38, 4.2, 7), '#7d6346', { y: 0.32, rz: Math.PI / 2 });
  for (const x of [-2.1, 2.1])
    parts.add(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 7), '#c6aa78', { x, y: 0.32, rz: Math.PI / 2 });
  parts.box(0.12, 0.7, 0.12, '#7d6346', { x: 0.6, y: 0.75, rz: -0.5 });
  return parts.geometry();
}

const placement = new THREE.Object3D();

/** Where a scattered item { x, z, scale, rotation, tilt?, sx?, sy? } stands: on the ground, sunk by `sink` of its size. */
function placed(item, sink = 0.2) {
  placement.position.set(item.x, terrainHeight(item.x, item.z) - sink * item.scale, item.z);
  placement.rotation.set(item.tilt ?? 0, item.rotation, 0);
  placement.scale.set(item.scale * (item.sx ?? 1), item.scale * (item.sy ?? 1), item.scale);
  placement.updateMatrix();
  return placement.matrix.clone();
}

/** Pines are drawn in full this close to the camera, and as plain cones beyond. */
const PINE_DETAIL = 150;
/** Broadleaved trees and birches are drawn in full this close to the camera, with plainer clumps beyond it, and far beyond it with one. */
const CROWN_DETAIL = 170;

/** The options scatter.add wants for a kind of tree, drawn in full within `near` metres of the camera, in its plainer shape far off and its plainest furthest off; the shapes are made once. */
function inThreeShapes(shape, near = CROWN_DETAIL) {
  if (!threeShapes.has(shape)) {
    const [geometry, far, furthest] = ['near', 'far', 'furthest'].map(distance => shape(distance));
    // Its shadow is that of its plainer shape, which costs a tenth as much to draw.
    threeShapes.set(shape, { geometry, far, furthest, shadow: far, near, cell: FAR_CELL });
  }
  return threeShapes.get(shape);
}
const threeShapes = new Map();

/** Spruces and firs are one kind of scenery: two shapes near the camera, alike enough to share those drawn far off. */
const slimConifers = () =>
  (slimShapes ??= {
    geometry: [coniferGeometry('spruce'), coniferGeometry('fir')],
    far: coniferGeometry('spruce', 'far'),
    furthest: coniferGeometry('spruce', 'furthest'),
    shadow: coniferGeometry('spruce', 'far'),
    near: PINE_DETAIL,
    cell: FAR_CELL,
  });
let slimShapes = null;

/** A number from 0 to 1 that depends only on where a thing stands, so that choosing by it draws none of a land's own numbers. */
const lot = (x, z, salt) => Math.abs(Math.sin(x * 12.9898 + z * 78.233 + salt) * 43758.5453) % 1;

/**
 * Adds a land's conifers to the scatter: spruces and firs as one kind and old pines, which look
 * quite unlike them from far off, as another. An item is a pine if its `pine` says so; of the
 * others, `pines` of them are by lot, though none that has turned gold, which is a larch. The
 * rest of `options` are scatter.add's own.
 */
function addConifers(scatter, items, material, { pines = 0.1, ...options } = {}) {
  const [slim, old] = [[], []];
  for (const item of items) {
    const [x, z] = [item.matrix.elements[12], item.matrix.elements[14]];
    const gold = item.color.r > item.color.g;
    if (item.pine ?? (!gold && lot(x, z, 1.7) < pines)) old.push(item);
    else slim.push({ ...item, shape: lot(x, z, 4.1) < 0.4 ? 1 : 0 });
  }
  scatter.add({ ...slimConifers(), ...options, material, items: slim });
  scatter.add({ ...inThreeShapes(oldPineGeometry, PINE_DETAIL), ...options, material, items: old });
}

/**
 * Turns the lone conifers beyond a land's fence, which no car can reach, into groups, as a wood on a
 * hillside is seen from a distance: each of `trees` for which `beyond(x, z)` is true gets two or
 * three smaller ones close by, in its own colour, wherever `clear(x, z)` says there is room. `items`
 * are those of the trees, one for one. Inside the fence the trees stand apart, to drive between.
 * Where each goes depends only on where its tree stands, so none of a land's own numbers are drawn.
 */
function thickets(trees, items, beyond, clear) {
  return trees.flatMap(({ x, z, scale }, i) => {
    if (!beyond(x, z)) return [];
    return Array.from({ length: 2 + Math.floor(lot(x, z, 11.7) * 2) }, (_, k) => {
      const a = lot(x, z, 12.3) * 6.3 + k * 2.2;
      const out = scale * (2 + lot(x, z, 13.9 + k) * 1.8);
      return {
        x: x + Math.cos(a) * out,
        z: z + Math.sin(a) * out,
        scale: scale * (0.55 + lot(z, x, 14.1 + k) * 0.4),
        rotation: a,
      };
    })
      .filter(tree => beyond(tree.x, tree.z) && clear(tree.x, tree.z))
      .map(tree => ({ matrix: placed(tree), color: items[i].color }));
  });
}

/**
 * Tints for the leaves, as [hue, saturation, lightness] and how far each may vary. The woods
 * have turned: many larches among the spruces have gone gold, most broadleaved trees are
 * yellow, orange or red, and most birches gold.
 */
const TINTS = {
  spruce: [0.3, 0.33, 0.25, 0.035, 0.08, 0.05],
  larch: [0.11, 0.78, 0.47, 0.012, 0.08, 0.05],
  green: [0.2, 0.38, 0.36, 0.04, 0.1, 0.06],
  yellow: [0.13, 0.86, 0.5, 0.012, 0.08, 0.05],
  orange: [0.06, 0.88, 0.47, 0.015, 0.08, 0.05],
  red: [0.01, 0.76, 0.41, 0.012, 0.08, 0.04],
  birch: [0.19, 0.45, 0.47, 0.03, 0.1, 0.06],
  bush: [0.09, 0.45, 0.33, 0.04, 0.1, 0.06],
  pine: [0.25, 0.3, 0.3, 0.03, 0.08, 0.05],
  // The forest's: dark spruces, beeches turned copper and gold, bracken gone rusty and
  // some still green, bilberry and
  // the dwarf pines of the bog.
  fir: [0.33, 0.3, 0.2, 0.03, 0.06, 0.04],
  beech: [0.075, 0.74, 0.42, 0.02, 0.1, 0.06],
  bracken: [0.09, 0.5, 0.36, 0.03, 0.1, 0.05],
  fern: [0.2, 0.42, 0.33, 0.03, 0.08, 0.05],
  bilberry: [0.28, 0.32, 0.27, 0.04, 0.08, 0.04],
  dwarf: [0.3, 0.28, 0.24, 0.02, 0.05, 0.03],
};

/**
 * A tint for the leaves. In the winter (`winter` from 0 to 1) it turns to the `snowy` one, which
 * is worked out from the same random numbers, so the winter doesn't move anything else. The
 * numbers are the valley's, or come from `source`.
 */
function tint(name, winter = 0, snowy = name, source = random) {
  const [h, s, l, dh, ds, dl] = TINTS[name];
  const [a, b, c] = [source() - 0.5, source() - 0.5, source() - 0.5];
  const color = new THREE.Color().setHSL(h + a * 2 * dh, s + b * 2 * ds, l + c * 2 * dl);
  if (winter <= 0) return color;
  const [wh, ws, wl, wdh, wds, wdl] = WINTER_TINTS[snowy];
  return color.lerp(new THREE.Color().setHSL(wh + a * 2 * wdh, ws + b * 2 * wds, wl + c * 2 * wdl), winter);
}

/** What colour a broadleaved tree has turned. */
function turned() {
  const roll = random();
  return roll < 0.2 ? 'green' : roll < 0.52 ? 'yellow' : roll < 0.8 ? 'orange' : 'red';
}

/** The tint of the bracken at a place: most patches of it have gone rusty, and some are still green. */
const brackenAt = (x, z) => (lot(Math.round(x / 14), Math.round(z / 14), 15.1) < 0.4 ? 'fern' : 'bracken');

/** Ferns are small, and only drawn this close to the camera. */
const FERN_RANGE = 110;

/**
 * More undergrowth for the feet of `trees` ({ x, z }): by one tree a bush, by another a few
 * ferns, wherever `clear(x, z)` says there is room. Where each goes, and its colour, depend only
 * on where the trees stand, so none of a land's own numbers are drawn for them. `bush` names the
 * bushes' tint, `share` is how many of the trees have each, and `winter(x, z)` is how deep in the
 * winter a place is: the ferns have died back where it is deep. Gives back the items of each, for
 * scatter.add.
 */
function undergrowthRound(trees, clear, { bush = 'bush', share = [0.3, 0.45], winter = () => 0 } = {}) {
  const source = createRandom(40961);
  const found = { bushes: [], ferns: [] };
  const grow = (into, name, x, z, scale, rotation, sink) => {
    if (!clear(x, z)) return;
    into.push({ matrix: placed({ x, z, scale, rotation }, sink), color: tint(name, winter(x, z), 'grass', source) });
  };
  for (const { x, z } of trees) {
    if (lot(x, z, 7.3) < share[0]) {
      const a = lot(x, z, 2.9) * 6.3;
      const out = 2.2 + lot(x, z, 5.1) * 2.6;
      grow(found.bushes, bush, x + Math.cos(a) * out, z + Math.sin(a) * out, 0.6 + lot(z, x, 1.3) * 0.7, a, 0.1);
    }
    if (lot(x, z, 9.1) >= share[1] || winter(x, z) > 0.5) continue;
    for (let k = 2 + Math.floor(lot(x, z, 6.7) * 3); k > 0; k--) {
      const a = lot(x, z, 3.3 + k) * 6.3;
      const out = 1.6 + lot(x, z, 8.2 + k) * 3.4;
      grow(
        found.ferns,
        brackenAt(x, z),
        x + Math.cos(a) * out,
        z + Math.sin(a) * out,
        0.7 + lot(z, x, 4.4 + k) * 0.7,
        a * 3,
        0.05,
      );
    }
  }
  return found;
}

function buildTrees(scatter, obstacles) {
  const pines = [];
  const rounds = [];
  const birches = [];
  const bushes = [];
  // One try for every 275 square metres, out to a band of woods beyond the fence.
  const reach = VALLEY_RADIUS + 160;
  for (let i = 0; i < (2 * reach) ** 2 / 275; i++) {
    const x = (random() - 0.5) * 2 * reach;
    const z = (random() - 0.5) * 2 * reach;
    const r = Math.hypot(x, z);
    // Beyond the fence the woods are thinner: only seen from afar, through the haze.
    if (r > reach || (r > VALLEY_RADIUS + 10 && random() < 0.6) || !isClearGround(x, z)) continue;
    // Woods in some places, open meadows in others. They are kept open enough to drive through.
    const woods = smoothstep(fractalNoise(x / 150 + 3.3, z / 150 + 8.1, 2, 5), 0.36, 0.6);
    if (random() > 0.1 + woods * 0.9) continue;
    const height = placementHeight(x, z);
    // Trees thin out towards the treeline and stop at it, and hardly grow on bare rock.
    if (random() < smoothstep(height, 84, 104) || steepness(x, z) > 0.9) continue;
    if (random() < rockiness(x, z) * 0.85) continue;
    const tree = { x, z, scale: 0.65 + random() * 1.0, rotation: random() * Math.PI * 2 };
    const roll = random();
    if ((r > 300 && r < UPLANDS_RADIUS + 40) || height > 45 || r > VALLEY_RADIUS) pines.push(tree);
    else if (roll < 0.16) rounds.push(tree);
    else if (roll < 0.3) birches.push({ ...tree, scale: 0.8 + random() * 0.5 });
    else pines.push(tree);
    // A few bushes at the edge of the woods.
    if (r < VALLEY_RADIUS - 6 && random() < 0.35) {
      const a = random() * Math.PI * 2;
      const bush = { x: x + Math.cos(a) * 4, z: z + Math.sin(a) * 4, scale: 0.7 + random() * 0.7, rotation: a };
      if (isClearGround(bush.x, bush.z, { road: 6 })) bushes.push(bush);
    }
  }
  // Lone trees on top of the open knolls.
  for (const knoll of KNOLLS.slice(1)) rounds.push({ x: knoll.x, z: knoll.z, scale: 1.7, rotation: knoll.x });

  // In the winter the woods are birch woods, with firs among them: the broadleaved trees and
  // about half the pines are swapped for birches, tree for tree, so there are no more or fewer.
  const wintry = tree => winterness(tree.x, tree.z) > 0.5;
  const birchOf = tree => ({ ...tree, scale: 0.8 + (tree.scale - 0.65) * 0.5 });
  // The lists themselves are left as they are, as the stumps and logs below are drawn from them.
  const swapped = new Set();
  for (const tree of rounds) if (wintry(tree)) swapped.add(tree);
  for (const tree of pines) {
    const pick = Math.abs(Math.sin(tree.x * 12.9898 + tree.z * 78.233) * 43758.5453) % 1;
    if (wintry(tree) && pick < 0.8) swapped.add(tree);
  }
  const standing = list => list.filter(tree => !swapped.has(tree));
  const turnedBirches = [...swapped].map(birchOf);

  const tinted =
    (name, snowy, sink = 0.2) =>
    tree => {
      const picked = typeof name === 'function' ? name(tree) : name;
      return { matrix: placed(tree, sink), color: tint(picked, winterness(tree.x, tree.z), snowy) };
    };
  // Larches grow among the spruces on the lower slopes.
  const conifer = tree =>
    random() < 0.38 * (1 - smoothstep(terrainHeight(tree.x, tree.z), 60, 90)) ? 'larch' : 'spruce';
  const trees = foliageMaterial('boughs');
  const conifers = standing(pines);
  const coniferItems = conifers.map(tinted(conifer, 'fir'));
  const outside = (x, z) => Math.hypot(x, z) > VALLEY_RADIUS + 10;
  addConifers(scatter, [...coniferItems, ...thickets(conifers, coniferItems, outside, isClearGround)], trees);
  scatter.add({
    ...inThreeShapes(roundTreeGeometry),
    material: trees,
    items: standing(rounds).map(tinted(turned, 'birch')),
  });
  scatter.add({
    ...inThreeShapes(birchGeometry),
    material: trees,
    items: [...birches, ...turnedBirches].map(tinted(() => (random() < 0.75 ? 'yellow' : 'birch'), 'birch')),
  });
  // And more of them, and ferns, under the trees.
  const more = undergrowthRound(
    [...pines, ...rounds, ...birches].filter(tree => Math.hypot(tree.x, tree.z) < VALLEY_RADIUS - 6),
    (x, z) => isClearGround(x, z, { road: 6 }),
    { winter: winterness },
  );
  scatter.add({
    geometry: bushGeometry(),
    near: UNDERGROWTH_RANGE,
    shadows: false,
    material: trees,
    items: [...bushes.map(tinted('bush', 'grass', 0.1)), ...more.bushes],
  });
  scatter.add({ geometry: fernGeometry(), near: FERN_RANGE, material: foliageMaterial('boughs'), items: more.ferns });
  for (const tree of [...pines, ...rounds, ...birches]) {
    if (Math.hypot(tree.x, tree.z) < VALLEY_RADIUS + 5)
      obstacles.push({ x: tree.x, z: tree.z, radius: 0.3 * tree.scale });
  }

  // Stumps and fallen logs in the woods, by about one pine in sixty.
  const stumps = [];
  const logs = [];
  for (const tree of pines) {
    if (random() > 1 / 60 || Math.hypot(tree.x, tree.z) > VALLEY_RADIUS - 8) continue;
    const a = random() * Math.PI * 2;
    const spot = { x: tree.x + Math.cos(a) * 5, z: tree.z + Math.sin(a) * 5, scale: 0.8 + random() * 0.5, rotation: a };
    if (!isClearGround(spot.x, spot.z, { road: 7 }) || steepness(spot.x, spot.z) > 0.35) continue;
    (random() < 0.5 ? stumps : logs).push(spot);
  }
  scatter.add({
    geometry: stumpGeometry(),
    near: UNDERGROWTH_RANGE,
    items: stumps.map(stump => ({ matrix: placed(stump, 0.05) })),
  });
  scatter.add({
    geometry: logGeometry(),
    near: UNDERGROWTH_RANGE,
    items: logs.map(log => ({ matrix: placed(log, 0.08) })),
  });
  for (const item of stumps) obstacles.push({ x: item.x, z: item.z, radius: 0.5 * item.scale });
  for (const item of logs) {
    const half = 2.1 * item.scale;
    const dx = Math.cos(item.rotation) * half;
    const dz = -Math.sin(item.rotation) * half;
    obstacles.push({ ax: item.x - dx, az: item.z - dz, bx: item.x + dx, bz: item.z + dz, radius: 0.36 * item.scale });
  }
}

/** How much deeper in the ground boulders go than their shape alone (see boulderGeometry): they stand on slopes too. */
const ROOT = 0.7;

/** The mossy stones by the brook and the rivers, made the first time they are wanted. */
let mossy = null;
const mossyStones = () => (mossy ??= [0, 1, 2, 3].map(seed => boulderGeometry(seed + 11, { moss: 0.5, root: ROOT })));

/** The same stones with snow lying on them, made the first time they are wanted. */
let cappedStones = null;
const snowyStones = () =>
  (cappedStones ??= [0, 1, 2, 3].map(seed => boulderGeometry(seed + 11, { moss: 0, snow: 1, root: ROOT })));

/** Where a stone `size` across and `height` high stands at (x, z), sunk a little, turned by `turn`. */
function stoneMatrix(x, z, size, height, turn) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, terrainHeight(x, z) - size * 0.12, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)),
    new THREE.Vector3(size, height, size),
  );
}

/**
 * Stones along the brook and round its spring. They have numbers of their own, so they
 * don't move anything else that is scattered.
 */
function buildBrookStones(scene) {
  const stoneRandom = createRandom(5150);
  const shapes = mossyStones();
  const parts = [];
  const stone = (x, z, size) => {
    const shape = shapes[Math.floor(stoneRandom() * shapes.length)];
    const matrix = stoneMatrix(x, z, size, size * 0.7, stoneRandom() * 6.3);
    placeBoulder(shape, matrix.elements);
    parts.push(shape.clone().applyMatrix4(matrix));
  };
  for (let s = 2; s < BROOK.length - 14; s += 2.6) {
    if (Math.abs(s - FORD.brook) < 10) continue;
    const side = stoneRandom() < 0.5 ? -1 : 1;
    const p = BROOK.offset(s, side * (BROOK_HALF_WIDTH + 0.4 + stoneRandom() * 1.4));
    stone(p.x, p.z, 0.25 + stoneRandom() * 0.4);
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + stoneRandom() * 0.4;
    const d = SPRING.radius + 0.8 + stoneRandom() * 0.8;
    stone(SPRING.x + Math.cos(a) * d, SPRING.z + Math.sin(a) * d, 0.3 + stoneRandom() * 0.45);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), rockMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
}

/**
 * The rocks across the tracks, which the car drives over rather than bumps into (see
 * rockHeight): as high as the bumps the tyres ride over, a little wider than them.
 */
function buildTrackRocks(scatter) {
  const stoneRandom = createRandom(6421);
  const shapes = [0, 1, 2, 3].map(seed => boulderGeometry(seed + 11, { moss: 0.3 }));
  const items = [...TRACK_ROCKS, ...ROUGH.rocks].map(rock => {
    const matrix = stoneMatrix(rock.x, rock.z, rock.r * 0.85, rock.h / 0.72, stoneRandom() * 6.3);
    return { matrix, shape: Math.floor(stoneRandom() * shapes.length) };
  });
  scatter.add({ geometry: shapes, far: shapes[0], near: UNDERGROWTH_RANGE, range: 600, material: rockMaterial, items });
}

/**
 * Stones along the rivers' banks and in the stream, though not where the roads cross them. The
 * small ones are only for looking at: the car drives over them, and they stand in the shallows,
 * on the bars and along the edges. The big boulders are solid, and stand in the stream and on
 * its banks wherever the water is shallow enough for them to show. They have numbers of their own.
 */
function buildRiverStones(scatter, obstacles) {
  const sharedRandom = createRandom(7321);
  const shapes = mossyStones();
  const capped = snowyStones();
  const items = [];
  const boulders = [];
  for (const river of RIVERS) {
    const stoneRandom = river.own ? createRandom(river.own + 1) : sharedRandom;
    // Not within reach of a road: the fords are driven through and the bridges stand over the water.
    const crossings = river.sites.filter(site => site.kind !== 'pool').map(site => site.s);
    for (let s = 2; s < river.path.length; s += 1.4 + stoneRandom() * 2) {
      const clear = !crossings.some(at => Math.abs(at - s) < 24);
      const halfWidth = river.halfWidth(s);
      // Along the edges, and out in the stream.
      const across =
        stoneRandom() < 0.55
          ? (stoneRandom() < 0.5 ? -1 : 1) * (halfWidth - 0.8 + stoneRandom() * 2.6)
          : (stoneRandom() * 2 - 1) * halfWidth;
      const p = river.path.offset(s, across);
      const size = 0.3 + stoneRandom() * 0.6;
      const turn = stoneRandom() * 6.3;
      const shape = Math.floor(stoneRandom() * shapes.length);
      const outlands = Math.hypot(p.x, p.z) > VALLEY_RADIUS + 60 && !inOwnLand(p.x, p.z);
      if (outlands || !clear) continue;
      // None in the ruts of the tracks that run beside the becks.
      if (TRACKS.some(track => (track.land || track.laid) && track.path.isNear(p.x, p.z, 2.6))) continue;
      // Only where it stands clear of the water, or is just under it.
      const depth = waterLevel(p.x, p.z) - terrainHeight(p.x, p.z);
      if (depth > 0.5) continue;
      items.push({ matrix: stoneMatrix(p.x, p.z, size, size * 0.7, turn), shape });
    }
    // Boulders: a few to every stretch, on the banks and in the water.
    for (let s = 20; s < river.path.length - 10; s += 9 + stoneRandom() * 16) {
      const near = river.sites.some(site => site.kind !== 'pool' && Math.abs(site.s - s) < 30);
      const halfWidth = river.halfWidth(s);
      const across = (stoneRandom() * 2 - 1) * (halfWidth + 3);
      const p = river.path.offset(s, across);
      const size = 0.9 + stoneRandom() ** 2 * 1.1;
      const turn = stoneRandom() * 6.3;
      const shape = Math.floor(stoneRandom() * shapes.length);
      if (near || (Math.hypot(p.x, p.z) > VALLEY_RADIUS + 60 && !inOwnLand(p.x, p.z))) continue;
      // Not where it would be a stone's throw from the road or the hut's track.
      if (onGravel(p.x, p.z, 8) || TRACKS.some(track => track.path.isNear(p.x, p.z, 7))) continue;
      if (waterLevel(p.x, p.z) - terrainHeight(p.x, p.z) > 0.8) continue;
      if (Math.hypot(p.x - FISHING.x, p.z - FISHING.z) < 14) continue;
      const matrix = stoneMatrix(p.x, p.z, size, size * 1.15, turn);
      boulders.push({ matrix, shape });
      if (Math.hypot(p.x, p.z) < VALLEY_RADIUS - 2 || inOwnLand(p.x, p.z, 2)) {
        const drawn = winterness(p.x, p.z) > 0.5 ? capped : shapes;
        obstacles.push({ x: p.x, z: p.z, radius: size * 0.95, climb: boulderClimb(drawn[shape], matrix.elements) });
      }
    }
  }
  // In the winter they wear caps of snow, from shapes of their own.
  const wintry = ({ matrix }) => winterness(matrix.elements[12], matrix.elements[14]) > 0.5;
  const bare = list => list.filter(item => !wintry(item));
  const snowy = list => list.filter(wintry).map(item => ({ ...item }));
  scatter.add({ geometry: shapes, near: UNDERGROWTH_RANGE, material: rockMaterial, items: bare(items), stones: true });
  scatter.add({ geometry: capped, near: UNDERGROWTH_RANGE, material: rockMaterial, items: snowy(items), stones: true });
  for (const [geometry, list] of [
    [shapes, bare(boulders)],
    [capped, snowy(boulders)],
  ]) {
    scatter.add({
      geometry,
      far: geometry[0],
      near: UNDERGROWTH_RANGE,
      range: 600,
      material: rockMaterial,
      items: list,
      stones: true,
    });
  }
}

/**
 * The boulders along the rough trail, which the car goes round, and rocky outcrops over the
 * rugged country round it, a tall block of stone with smaller ones beside it, on the steeper
 * ground and well back from the trail. They have numbers of their own, so they don't move
 * anything else that is scattered.
 */
function buildRoughRocks(scatter, obstacles) {
  const random = createRandom(8123);
  const shapes = [0, 1, 2, 3, 4].map(seed => boulderGeometry(seed, { detail: 2, root: ROOT }));
  const lists = shapes.map(() => []);
  // None of the solid ones stands within the trail's drivable width: 2 m and 1.2 m more either side.
  const clear = ({ x, z, size }) => ROUGH.path.nearest(x, z).distance - size * 1.05 >= 3.6;
  const add = rock => clear(rock) && lists[Math.floor(random() * shapes.length)].push(rock);
  for (const { x, z, size, rotation, tall } of ROUGH.boulders) add({ x, z, size, rotation, tilt: 0, tall });
  let outcrops = 0;
  for (let tries = 0; tries < 6000 && outcrops < 80; tries++) {
    const angle = ((RUGGED.from + random() * (RUGGED.to - RUGGED.from)) * Math.PI) / 180;
    const radius = RUGGED.near + random() * (RUGGED.far - RUGGED.near);
    const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    if (ruggedness(x, z) < 0.4 || steepness(x, z) < 0.3 || ROUGH.path.isNear(x, z, 9) || gullyDepth(x, z) > 0.2)
      continue;
    if (!isClearGround(x, z, { road: 10 })) continue;
    outcrops++;
    add({
      x,
      z,
      size: 1.8 + random() * 1.8,
      rotation: random() * 6.3,
      tilt: (random() - 0.5) * 0.4,
      tall: 1.5 + random() * 0.6,
    });
    for (let k = 1 + Math.floor(random() * 3); k > 0; k--) {
      const a = random() * Math.PI * 2;
      const d = 2.8 + random() * 2.4;
      add({
        x: x + Math.cos(a) * d,
        z: z + Math.sin(a) * d,
        size: 0.8 + random() * 1.1,
        rotation: random() * 6.3,
        tilt: random() * 0.4,
        tall: 1.1,
      });
    }
  }
  const items = [];
  lists.forEach((list, shape) => {
    for (const rock of list) {
      const item = {
        x: rock.x,
        z: rock.z,
        scale: rock.size,
        rotation: rock.rotation,
        tilt: rock.tilt,
        sx: 1.25,
        sy: rock.tall,
      };
      const matrix = placed(item, 0.18);
      items.push({ matrix, color: new THREE.Color().setScalar(0.92 + random() * 0.14), shape });
      obstacles.push({
        x: rock.x,
        z: rock.z,
        radius: rock.size * 1.05,
        climb: boulderClimb(shapes[shape], matrix.elements),
      });
    }
  });
  scatter.add({
    geometry: shapes,
    far: boulderGeometry(5, { detail: 0, root: ROOT }),
    near: ROCK_DETAIL,
    shadows: true,
    cell: FAR_CELL,
    material: rockMaterial,
    items,
    stones: true,
  });
}

function buildRocks(scatter, obstacles) {
  const shapes = [0, 1, 2, 3, 4].map(seed => boulderGeometry(seed, { detail: 2, root: ROOT }));
  const snowShapes = [0, 1, 2, 3, 4].map(seed => boulderGeometry(seed, { detail: 2, snow: 1, root: ROOT }));
  const lists = shapes.map(() => []);
  // A rock that would stand within the rough trail's drivable width is moved back out of it, so
  // nothing solid can hold the car there, and one big enough to be solid is moved a car's width
  // clear of a side track's line by its edge (they are placed clear of it by their middles
  // only). That takes no random numbers.
  const add = rock => {
    const { sample, distance } = ROUGH.path.nearest(rock.x, rock.z);
    const room = rock.size * 1.05 + 3.6;
    if (distance < room && distance > 0) {
      rock.x = sample.x + ((rock.x - sample.x) / distance) * room;
      rock.z = sample.z + ((rock.z - sample.z) / distance) * room;
    }
    if (rock.size > 0.9) {
      const clear = rock.size * 1.05 + 3.4;
      for (const track of PLACED_TRACKS) {
        if (!track.path.isNear(rock.x, rock.z, clear)) continue;
        const near = track.path.nearest(rock.x, rock.z);
        if (near.distance <= 0) continue;
        rock.x = near.sample.x + ((rock.x - near.sample.x) / near.distance) * clear;
        rock.z = near.sample.z + ((rock.z - near.sample.z) / near.distance) * clear;
      }
    }
    lists[Math.floor(random() * shapes.length)].push(rock);
  };

  const across = 2 * VALLEY_RADIUS;
  // Boulders scattered across the valley, one try for every 2720 square metres, often with a
  // few smaller stones beside them.
  for (let i = 0; i < across ** 2 / 2720; i++) {
    const x = (random() - 0.5) * across;
    const z = (random() - 0.5) * across;
    if (!isClearGround(x, z, { road: 8 })) continue;
    // Stony ground up high has more of them.
    if (placementHeight(x, z) < 80 && Math.hypot(x, z) > UPLANDS_RADIUS && random() < 0.4) continue;
    const size = 0.6 + random() ** 2 * 2.4;
    add({ x, z, size, rotation: random() * 6.3, tilt: (random() - 0.5) * 0.3 });
    for (let k = Math.floor(random() * 3); k > 0; k--) {
      const a = random() * Math.PI * 2;
      const d = size * (1.2 + random() * 0.8);
      const stone = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, size: size * (0.25 + random() * 0.3) };
      if (isClearGround(stone.x, stone.z, { road: 7 }))
        add({ ...stone, rotation: random() * 6.3, tilt: random() * 0.4 });
    }
  }
  // Outcrops on steep ground, mostly up in the northern crags: a try for every 123 square
  // metres, and no more than one for every 5440.
  let outcrops = 0;
  for (let i = 0; i < across ** 2 / 123 && outcrops < across ** 2 / 5440; i++) {
    const x = (random() - 0.5) * across;
    const z = (random() - 0.5) * across;
    if (Math.hypot(x, z) > VALLEY_RADIUS + 15 || steepness(x, z) < 0.55 || !isClearGround(x, z, { road: 10 })) continue;
    add({ x, z, size: 1.6 + random() * 2.6, rotation: random() * 6.3, tilt: (random() - 0.5) * 0.4, tall: 1.4 });
    outcrops++;
  }
  // Rocky ground is strewn with boulders, a try for every 70 square metres, and here and
  // there a tall tower of rock stands among them, away from the roads.
  for (const field of ROCK_FIELDS) {
    for (let i = 0; i < (Math.PI * field.radius ** 2) / 70; i++) {
      const a = random() * Math.PI * 2;
      const d = Math.sqrt(random()) * field.radius;
      const x = field.x + Math.cos(a) * d;
      const z = field.z + Math.sin(a) * d;
      if (random() > rockiness(x, z) || !isClearGround(x, z, { road: 7 })) continue;
      const tower =
        random() < 0.06 && !onPlacedGravel(x, z, 16) && !VALLEY_TRACKS.some(track => track.path.isNear(x, z, 12));
      const size = tower ? 2.4 + random() * 1.8 : 0.5 + random() ** 2 * 2.6;
      const tall = tower ? 2.6 + random() * 1.6 : 1;
      add({ x, z, size, rotation: random() * 6.3, tilt: (random() - 0.5) * 0.3, tall });
    }
  }

  const items = [];
  // The rocks in the winter have snow lying on their tops: they are drawn with shapes of their own.
  const snowItems = [];
  lists.forEach((list, shape) => {
    for (const rock of list) {
      const item = {
        x: rock.x,
        z: rock.z,
        scale: rock.size,
        rotation: rock.rotation,
        tilt: rock.tilt,
        sx: 1.25,
        sy: rock.tall ?? 1,
      };
      const color = new THREE.Color().setScalar(0.92 + random() * 0.14);
      const matrix = placed(item, 0.18);
      const snowy = winterness(rock.x, rock.z) > 0.5;
      (snowy ? snowItems : items).push({ matrix, color, shape });
      rock.climb = boulderClimb((snowy ? snowShapes : shapes)[shape], matrix.elements);
    }
    for (const rock of list) {
      if (rock.size > 0.9) obstacles.push({ x: rock.x, z: rock.z, radius: rock.size * 1.05, climb: rock.climb });
    }
  });
  // Far off, one plainer shape stands in for all five.
  scatter.add({
    geometry: shapes,
    far: boulderGeometry(5, { detail: 0, root: ROOT }),
    near: ROCK_DETAIL,
    shadows: true,
    cell: FAR_CELL,
    material: rockMaterial,
    items,
    stones: true,
  });
  scatter.add({
    geometry: snowShapes,
    far: boulderGeometry(5, { detail: 0, snow: 1, root: ROOT }),
    near: ROCK_DETAIL,
    shadows: true,
    cell: FAR_CELL,
    material: rockMaterial,
    items: snowItems,
    stones: true,
  });
}

/**
 * A few wildflowers from one spot, to draw many of: thin stems with a leaf or two at the foot,
 * each with a head of five petals round a yellow middle, facing up and cupped a little. The petals
 * are white, to take each one's own colour; the stems, the leaves and the middles keep theirs.
 */
function flowerGeometry() {
  const [STEM, LEAF, MIDDLE] = ['#7d9c4b', '#8aa857', '#e5b83b'];
  const parts = new PartsBuilder();
  /** A flat triangle with a face on both sides. */
  const both = (a, b, c) => prism([a, b, c, a, c, b]);
  for (const [x, z, height, turn] of [
    [0, 0, 0.42, 0],
    [0.09, 0.05, 0.33, 2.1],
    [-0.06, 0.08, 0.26, 4.4],
  ]) {
    parts.add(both([x - 0.012, 0, z], [x + 0.012, 0, z], [x, height, z]), STEM);
    const at = (angle, r, lift) => [x + Math.cos(angle) * r, height + lift, z + Math.sin(angle) * r];
    for (let k = 0; k < 5; k++) {
      const a = turn + (k * Math.PI * 2) / 5;
      parts.add(prism([at(0, 0, 0), at(a + 0.38, 0.085, 0.03), at(a - 0.38, 0.085, 0.03)]), '#ffffff');
    }
    parts.add(prism([at(turn, 0.028, 0.014), at(turn + 4.2, 0.028, 0.014), at(turn + 2.1, 0.028, 0.014)]), MIDDLE);
  }
  for (const a of [0.6, 3.5]) {
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    parts.add(both([-dz * 0.02, 0, dx * 0.02], [dz * 0.02, 0, -dx * 0.02], [dx * 0.11, 0.14, dz * 0.11]), LEAF);
  }
  return tintable(parts.geometry(), [STEM, LEAF, MIDDLE]);
}

/** Wildflowers: tiny, numerous and shadowless. */
function buildGroundCover(scatter) {
  const dummy = new THREE.Object3D();
  // Daisies, buttercups, clover, cornflowers and the odd poppy.
  const flowerColors = ['#f4f1e6', '#f4f1e6', '#f0cf4a', '#f0cf4a', '#c98fc4', '#7f96d8', '#dd5b3e'];
  const flowers = [];
  const tufts = [];
  // A try for every 58 square metres, and no more than one patch of flowers for every 237.
  const across = 2 * VALLEY_RADIUS;
  for (let i = 0; i < across ** 2 / 58 && flowers.length < across ** 2 / 237; i++) {
    const x = (random() - 0.5) * across;
    const z = (random() - 0.5) * across;
    if (Math.hypot(x, z) > VALLEY_RADIUS - 4 || !isClearGround(x, z, { road: 6 }) || inMud(x, z)) continue;
    if (placementHeight(x, z) > 96) continue;
    // Flowers gather in drifts; tufts of long grass grow everywhere else.
    const drift = fractalNoise(x / 40 + 2, z / 40 + 6, 2, 17);
    if (drift > 0.55) flowers.push({ x, z, color: flowerColors[Math.floor(random() * flowerColors.length)] });
    else if (random() < 0.5) tufts.push({ x, z });
  }
  const flowerItems = flowers.map(flower => {
    dummy.position.set(flower.x, terrainHeight(flower.x, flower.z) - 0.02, flower.z);
    dummy.rotation.set(0, random() * 3, 0);
    dummy.scale.setScalar(0.7 + random() * 0.8);
    dummy.updateMatrix();
    return { matrix: dummy.matrix.clone(), color: new THREE.Color(flower.color) };
  });
  const grass = foliageMaterial('grass', DETAIL_RANGE);
  // None come up through the snow.
  const flowering = flowerItems.filter(({ matrix }) => winterness(matrix.elements[12], matrix.elements[14]) < 0.2);
  scatter.add({ geometry: flowerGeometry(), near: DETAIL_RANGE, shadows: false, material: grass, items: flowering });

  // The grass covers the meadows now (see grass.js), so the tufts that once dotted them aren't
  // drawn. Their random numbers are still drawn, so nothing placed after them moves.
  // Their random numbers are still drawn, four to a tuft, so nothing placed after them moves.
  for (let i = 0; i < tufts.length * 4; i++) random();
}

/** The square the valley's grass mask covers, a metre to a texel: everywhere inside its fence. */
const GRASS_AREA = { x0: -1024, z0: -1024, size: 2048 };
/** The square the lakeland's covers. Where the two overlap, the lakeland's grass is the lakeland's. */
const LAKELAND_GRASS_AREA = (() => {
  const size = Math.ceil((2 * LAKELAND.radius + 16) / 64) * 64;
  return { x0: Math.round(LAKELAND.x - size / 2), z0: Math.round(LAKELAND.z - size / 2), size };
})();
/** The square the rock town's covers, in the same way. */
const ROCKTOWN_GRASS_AREA = (() => {
  const size = Math.ceil((2 * ROCKTOWN.radius + 16) / 64) * 64;
  return { x0: Math.round(ROCKTOWN.x - size / 2), z0: Math.round(ROCKTOWN.z - size / 2), size };
})();
/** The square the foothills' covers, in the same way. */
const FOOTHILLS_GRASS_AREA = (() => {
  const size = Math.ceil((2 * FOOTHILLS.radius + 16) / 64) * 64;
  return { x0: Math.round(FOOTHILLS.x - size / 2), z0: Math.round(FOOTHILLS.z - size / 2), size };
})();

/** The foothills' fields that are crops, with no grass among them. */
const CROPPED = { grain: true, rape: true };

/** The squares of grass whose masks are worked out ahead of time (see compile.js), and the name each is kept by. */
export const GRASS_AREAS = [GRASS_AREA, LAKELAND_GRASS_AREA, ROCKTOWN_GRASS_AREA, FOOTHILLS_GRASS_AREA];
export const maskName = ({ x0, z0, size }) => `${x0},${z0},${size}`;

/** The mask of a square of grass (see clearedGround) as a texture for the grass to look up. */
function grassMask(area) {
  // Loaded on a page, where it was worked out ahead of time (see compiled.js), or worked out here.
  const bytes = compiled?.grassMasks?.[maskName(area)] ?? clearedGround(area);
  const texture = new THREE.DataTexture(bytes, area.size, area.size, THREE.RedFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { clear: texture, clearBytes: bytes, area };
}

/**
 * Where the grass doesn't grow, or only short, at a metre to a texel (see grass.js): the
 * trails, roads, tracks and railway, with a short verge either side and short grass between
 * the ruts of a track, the yards round buildings, the crop fields and the airfield. The water,
 * rock, snow, sand and mud are left out by the ground's colouring instead (see groundcolor.js).
 */
export function clearedGround(area) {
  const { x0, z0, size } = area;
  const bytes = new Uint8Array(size * size);
  const mark = (i, value) => {
    if (value > bytes[i]) bytes[i] = value;
  };
  /** Marks within `half` of a segment, easing off over `soft` more, up to `value` (0 to 1). */
  const segment = (ax, az, bx, bz, half, soft, value) => {
    const reach = half + soft;
    const reach2 = reach * reach;
    const [dx, dz] = [bx - ax, bz - az];
    const length2 = dx * dx + dz * dz || 1e-9;
    const tx0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach - x0));
    const tx1 = Math.min(size - 1, Math.ceil(Math.max(ax, bx) + reach - x0));
    const tz0 = Math.max(0, Math.floor(Math.min(az, bz) - reach - z0));
    const tz1 = Math.min(size - 1, Math.ceil(Math.max(az, bz) + reach - z0));
    for (let tz = tz0; tz <= tz1; tz++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const px = x0 + tx + 0.5 - ax;
        const pz = z0 + tz + 0.5 - az;
        const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / length2));
        const d2 = (px - dx * t) ** 2 + (pz - dz * t) ** 2;
        if (d2 < reach2) mark(tz * size + tx, Math.round(255 * value * (1 - smoothstep(Math.sqrt(d2), half, reach))));
      }
    }
  };
  const along = (path, half, soft, { value = 1, offset = 0, skip = () => false } = {}) => {
    const end = path.closed ? path.length : path.length - 0.01;
    for (let s = 0; s < end; s += 1) {
      if (skip(s)) continue;
      const a = path.offset(s, offset);
      const b = path.offset(Math.min(s + 1, path.closed ? s + 1 : path.length), offset);
      segment(a.x, a.z, b.x, b.z, half, soft, value);
    }
  };
  const disc = (x, z, half, soft, value = 1) => segment(x, z, x, z, half, soft, value);
  /** Marks every texel in a box where `inside(x, z)` holds. */
  const where = (bx0, bx1, bz0, bz1, inside, value = 1) => {
    for (let tz = Math.max(0, Math.floor(bz0 - z0)); tz <= Math.min(size - 1, Math.ceil(bz1 - z0)); tz++) {
      for (let tx = Math.max(0, Math.floor(bx0 - x0)); tx <= Math.min(size - 1, Math.ceil(bx1 - x0)); tx++) {
        if (inside(x0 + tx + 0.5, z0 + tz + 0.5)) mark(tz * size + tx, Math.round(255 * value));
      }
    }
  };

  along(ROAD, ROAD_HALF_WIDTH - 0.2, 1.1);
  along(CAMP_TRAIL, 2, 0.9);
  for (const path of PAVED) along(path, ROAD_HALF_WIDTH - 0.1, 1.2);
  // The asphalt widens to the mountain tunnel's bores over the last few metres to each portal.
  for (const { path, portalS } of VALLAVIK.arms)
    along(path, VALLAVIK.bore.radius + 0.6, 1.2, { skip: s => s < portalS - 7 || s > portalS + 2 });
  along(ROADWORKS.path, ROAD_HALF_WIDTH, 1.5);
  for (const path of GRAVEL) along(path, GRAVEL_HALF_WIDTH - 0.1, 1.1);
  for (const { road, border } of FAR_LANDS) along(road, GRAVEL_HALF_WIDTH - 0.1, 1.1, { skip: s => s > border });
  for (const { path, halfWidth } of DRIVEWAYS) along(path, halfWidth, 0.8);
  along(RAILWAY, 1.7, 0.8);
  for (const track of TRACKS) {
    if (track.ruts) {
      for (const offset of [-0.85, 0.85]) along(track.path, 0.6, 0.45, { offset });
      along(track.path, 0.5, 0.3, { value: 0.55 });
    } else {
      along(track.path, 0.8, 0.45);
    }
  }
  // Where the rough trail's ruts are dug deep, the churned earth is bare.
  for (const { from, to } of ROUGH.ruts) along(ROUGH.path, 3.4, 0.7, { skip: s => s < from - 2 || s > to + 2 });
  // And where a side track is laid with logs, slabs and stones, or dug out: as far as the bare ground goes.
  for (const { path, half, from, to, shape } of ROUGH_GROUND) {
    const reach = half + 1;
    const near = path.samples.filter(p => p.s > from - 4 && p.s < to + 4);
    const [bx0, bx1] = [Math.min(...near.map(p => p.x)) - reach, Math.max(...near.map(p => p.x)) + reach];
    const [bz0, bz1] = [Math.min(...near.map(p => p.z)) - reach, Math.max(...near.map(p => p.z)) + reach];
    for (let tz = Math.max(0, Math.floor(bz0 - z0)); tz <= Math.min(size - 1, Math.ceil(bz1 - z0)); tz++) {
      for (let tx = Math.max(0, Math.floor(bx0 - x0)); tx <= Math.min(size - 1, Math.ceil(bx1 - x0)); tx++) {
        const { s, side, distance } = path.nearest(x0 + tx + 0.5, z0 + tz + 0.5);
        if (distance < reach && s > from - 4 && s < to + 4) mark(tz * size + tx, Math.round(255 * shape(s, side)));
      }
    }
  }
  // The orchard's grass is mown short, between the trees and round them.
  const { x: ox, z: oz } = ORCHARD;
  where(ox - 45, ox + 45, oz - 45, oz + 45, (x, z) => inOrchard(x, z, 2), 0.6);
  // The plane's scar is bare earth, and so are the glade in the logging camp and the mine's yard.
  along(CRASH.scar, 1.2, 1);
  for (const { x, z, r, soft } of BARE_GROUND) disc(x, z, r, soft, 1);
  // Round the buildings and in their yards.
  const yards = [
    [SPAWN, 8],
    [DEPOT, 16],
    [CABIN, 8],
    [TUNNEL, 20],
    [FARM, 14],
    [TOWER, 6],
    [WINDMILL, 7],
    [{ ...RAILWAY.at((HALT.from + HALT.to) / 2) }, 14],
    [ROADWORKS.path.at(ROADWORKS.gravel), 22],
    [CHAPEL, 6],
    [FARMSTEAD, 10],
    [AIRFIELD.hangar, 18],
    [AIRFIELD.tower, 8],
    ...FJORD_VILLAGE.houses.map(house => [house, 4.5]),
    [FJORD_VILLAGE.church, 7],
    ...FARMS.map(farm => [farm, 12]),
    ...VILLAGE.houses.map(house => [house, 5]),
    [VILLAGE.fireStation, 11],
  ];
  for (const [{ x, z }, r] of yards) disc(x, z, r, 3, 0.8);
  // None through the heaps, nor on the concrete: the hangar's floor and the helipads.
  for (const { x, z, radius } of ROADWORKS.heaps) disc(x, z, radius, 0.8);
  disc(AIRFIELD.hangar.x, AIRFIELD.hangar.z, 14, 1);
  for (const pad of [HELIPAD, KRYSTOF.pad]) disc(pad.x, pad.z, PAD_RADIUS + 0.4, 0.8);
  const { ground } = AIRFIELD;
  where(ground.x0 - 6, ground.x1 + 6, ground.z0 - 6, ground.z1 + 6, () => true, 0.6);
  where(ground.x0 - 6, ground.x1 + 6, ground.z0 - 6, ground.z1 + 6, (x, z) => onAirfield(x, z, 1));
  for (const { x, z, r } of [
    { ...FARM, r: 90 },
    { ...FIELDS, r: FIELDS.radius + 10 },
  ]) {
    where(x - r, x + r, z - r, z + r, (px, pz) => inCrop(px, pz, 1));
  }
  for (const yard of [DEPOT, VILLAGE.fireStation]) {
    where(yard.x - 30, yard.x + 30, yard.z - 30, yard.z + 30, onForecourt);
  }

  // The foothills' railway and the yards of their sites, and their fields: the grain and the rape
  // are crops, with no grass among them, and the hay meadows and the orchard are mown short.
  along(FOOTHILLS.railway, 1.7, 0.8);
  for (const pad of FOOTHILLS.pads) disc(pad.x, pad.z, pad.radius, 3, 0.8);
  {
    const [cx, cz, reach] = [FOOTHILLS.x, FOOTHILLS.z, FOOTHILLS.radius];
    where(cx - reach, cx + reach, cz - reach, cz + reach, (x, z) => CROPPED[FOOTHILLS.plotAt(x, z, 1)?.kind], 1);
    where(cx - reach, cx + reach, cz - reach, cz + reach, (x, z) => FOOTHILLS.plotAt(x, z, 1) !== null, 0.6);
  }

  // The valley's grass stops at the lakeland's fence, and the lakeland's grows only inside it; and
  // the same for the rock town's and the foothills'.
  for (const [land, inLand, own] of [
    [LAKELAND, inLakeland, LAKELAND_GRASS_AREA],
    [ROCKTOWN, inRocktown, ROCKTOWN_GRASS_AREA],
    [FOOTHILLS, inFoothills, FOOTHILLS_GRASS_AREA],
  ]) {
    const [lx, lz, reach] = [land.x, land.z, land.radius + 2];
    const ours = area === own;
    where(lx - reach, lx + reach, lz - reach, lz + reach, (x, z) => inLand(x, z, 3) !== ours);
    if (ours) where(x0, x0 + size, z0, z0 + size, (x, z) => !inLand(x, z, -2));
  }

  return bytes;
}

/**
 * True on the Lofoten coast where something may stand: on dry land, `room` metres from every
 * road, and clear of the village, the quay and the jetty.
 */
function coastIsClear(x, z, room) {
  if (terrainHeight(x, z) < FJORD.level + 0.9 || inFjord(x, z, 4)) return false;
  if (Object.values(LOFOTEN.roads).some(road => road.nearest(x, z).distance < room)) return false;
  const near = (list, reach) => list.some(spot => Math.hypot(spot.x - x, spot.z - z) < reach);
  const { church, lighthouse, jetty } = LOFOTEN;
  return (
    !near([...LOFOTEN.cabins, ...LOFOTEN.houses, ...LOFOTEN.racks, church, lighthouse, jetty], room + 14) &&
    Math.hypot(x - LOFOTEN.quay.x, z - LOFOTEN.quay.z) > 30
  );
}

/**
 * What lies on the snow of the Lofoten coast: snow-capped stones to look at and drive over on the
 * flats, a few big boulders in the foothills under the mountains where nobody drives, scrub of
 * snowy birch there and in the lee of the village, and tufts of frosted grass. It has numbers of
 * its own, so it doesn't move anything else. Built in slices (see core/slices.js).
 */
function* buildCoastScenery(scatter, obstacles) {
  const coastRandom = createRandom(9161);
  const centre = LOFOTEN;
  const spot = (inner, outer) => {
    const a = coastRandom() * Math.PI * 2;
    const r = Math.sqrt(inner ** 2 + coastRandom() * (outer ** 2 - inner ** 2));
    return { x: centre.x + Math.cos(a) * r, z: centre.z + Math.sin(a) * r };
  };
  const capped = snowyStones();
  const grey = () => new THREE.Color().setScalar(0.9 + coastRandom() * 0.14);

  // Small stones, only for looking at, over all the flats.
  const stones = [];
  for (let tries = 0; tries < 900 && stones.length < 190; tries++) {
    if (tries % 150 === 149) yield 'stones';
    const { x, z } = spot(10, centre.radius - 20);
    if (!coastIsClear(x, z, 2.5)) continue;
    const size = 0.3 + coastRandom() ** 2 * 0.7;
    stones.push({
      matrix: placed({ x, z, scale: size, rotation: coastRandom() * 6.3, sy: 0.7 }, 0.15),
      color: grey(),
      shape: Math.floor(coastRandom() * capped.length),
    });
  }
  scatter.add({ geometry: capped, near: UNDERGROWTH_RANGE, material: rockMaterial, items: stones, stones: true });
  yield 'stones';

  // Boulders, solid, in the foothills and no nearer the roads than a long way.
  const boulders = [];
  for (let tries = 0; tries < 900 && boulders.length < 34; tries++) {
    if (tries % 150 === 149) yield 'boulders';
    const { x, z } = spot(centre.radius - 80, centre.radius - 6);
    if (!coastIsClear(x, z, 30)) continue;
    const size = 1.2 + coastRandom() ** 2 * 2.4;
    const matrix = placed(
      { x, z, scale: size, rotation: coastRandom() * 6.3, tilt: (coastRandom() - 0.5) * 0.3, sx: 1.25, sy: 1.2 },
      0.18,
    );
    const color = grey();
    const shape = Math.floor(coastRandom() * capped.length);
    boulders.push({ matrix, color, shape });
    obstacles.push({ x, z, radius: size * 1.05, climb: boulderClimb(capped[shape], matrix.elements) });
  }
  scatter.add({
    geometry: capped,
    far: capped[0],
    near: ROCK_DETAIL,
    shadows: true,
    cell: FAR_CELL,
    material: rockMaterial,
    items: boulders,
    stones: true,
  });
  yield 'boulders';

  // Scrub: birches stunted by the wind, in small groups, in the foothills and behind the village.
  const trees = [];
  for (let tries = 0; tries < 1200 && trees.length < 34; tries++) {
    if (tries % 150 === 149) yield 'birches';
    const { x, z } = spot(170, centre.radius - 10);
    if (!coastIsClear(x, z, 22) || coastRandom() > smoothstep(Math.hypot(x - centre.x, z - centre.z), 190, 260))
      continue;
    for (let k = 1 + Math.floor(coastRandom() * 3); k > 0; k--) {
      const a = coastRandom() * Math.PI * 2;
      const d = coastRandom() * 6;
      const [tx, tz] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      if (!coastIsClear(tx, tz, 20)) continue;
      const scale = 0.55 + coastRandom() * 0.35;
      const [h, sat, l, dh, ds, dl] = WINTER_TINTS.birch;
      const [u, v, w] = [coastRandom() - 0.5, coastRandom() - 0.5, coastRandom() - 0.5];
      trees.push({
        matrix: placed({ x: tx, z: tz, scale, rotation: coastRandom() * 6.3 }, 0.2),
        color: new THREE.Color().setHSL(h + u * 2 * dh, sat + v * 2 * ds, l + w * 2 * dl),
      });
      obstacles.push({ x: tx, z: tz, radius: 0.3 * scale });
    }
  }
  scatter.add({
    ...inThreeShapes(birchGeometry),
    material: foliageMaterial('boughs'),
    items: trees,
  });
  yield 'birches';

  // Tufts of grass poking out of the snow, frosted pale blue, in loose patches.
  const tufts = [];
  for (let patches = 0, tries = 0; patches < 70 && tries < 900; tries++) {
    if (tries % 150 === 149) yield 'tufts';
    const { x, z } = spot(20, centre.radius - 10);
    if (!coastIsClear(x, z, 4)) continue;
    patches++;
    const radius = 2 + coastRandom() * 5;
    for (let k = Math.round(radius * radius * 1.6); k > 0; k--) {
      const a = coastRandom() * Math.PI * 2;
      const d = Math.sqrt(coastRandom()) * radius;
      const [tx, tz] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      if (!coastIsClear(tx, tz, 3)) continue;
      const [h, sat, l, dh, ds, dl] = WINTER_TINTS.grass;
      const spread = coastRandom() - 0.5;
      tufts.push({
        matrix: placed({ x: tx, z: tz, scale: 0.5 + coastRandom() * 0.7, rotation: coastRandom() * 6.3 }, 0.05),
        color: new THREE.Color().setHSL(h + spread * 2 * dh, sat + spread * 2 * ds, l + spread * 2 * dl),
      });
    }
    if (patches % 6 === 0) yield 'tufts';
  }
  yield 'tufts';
  scatter.add({
    geometry: tintable(grassClumpGeometry()),
    near: LONG_GRASS_RANGE,
    shadows: false,
    material: foliageMaterial('grass', LONG_GRASS_RANGE),
    items: tufts,
  });
}

/**
 * A ring of snow-capped mountains beyond the fence, merged into one mesh. Each is a cone that
 * steepens towards its summit, with ridges running down it and snow lying lower in the gullies
 * between them, smooth-shaded like the ground and with the same detail drawn on it.
 */
function buildPeaks(scene) {
  const MOUNTAINS = 40;
  const SIDES = 40;
  const RINGS = 12;
  const positions = [];
  const colors = [];
  const indices = [];
  const snow = new THREE.Color('#edf0ec');
  const forest = new THREE.Color('#4f5f3d');
  const rock = new THREE.Color();
  const color = new THREE.Color();
  const tones = ['#7c8094', '#84889a', '#8a8d9c', '#787d91'];
  const mouth = FJORD.mouth;
  const fjordAngle = Math.atan2(mouth.x, mouth.z);
  for (let m = 0; m < MOUNTAINS; m++) {
    let angle = (m / MOUNTAINS) * Math.PI * 2;
    const distance = VALLEY_RADIUS + 200 + random() * 250;
    const radius = 130 + random() * 110;
    // None stands in the way of the fjord: one that would stands beside it instead.
    const clear = (radius + 70) / distance;
    const off = angleDelta(fjordAngle, angle);
    if (Math.abs(off) < clear) angle = fjordAngle + (off < 0 ? -clear : clear);
    // Nor does one stand on the Lofoten coast, which has mountains of its own: it moves aside too.
    for (
      let k = 0;
      k < 60 &&
      Math.hypot(Math.sin(angle) * distance - LOFOTEN.x, Math.cos(angle) * distance - LOFOTEN.z) <
        radius + LOFOTEN.radius + 60;
      k++
    )
      angle += (off < 0 ? -1 : 1) * 0.02;
    const cx = Math.sin(angle) * distance;
    const cz = Math.cos(angle) * distance;
    // One that would stand in the lakeland, the rock town or the foothills, which have mountains of
    // their own round them, is left out, once its share of the random numbers has been drawn.
    const drawn =
      [LAKELAND, ROCKTOWN, FOOTHILLS, HARBOUR, ISLAND].every(
        land => Math.hypot(cx - land.x, cz - land.z) > radius + land.radius + 40,
      ) &&
      cx + radius < coastAt(cz) &&
      // Nor in the mountains in the north, with their own ring of peaks.
      !inMountains(cx, cz, -(radius + 60)) &&
      (Math.abs(cx - FOREST.x) > FOREST.half[0] + radius + 40 ||
        Math.abs(cz - FOREST.z) > FOREST.half[1] + radius + 40) &&
      GORGE.outside(cx, cz) > radius + 60 &&
      NEWTOWN.outside(cx, cz) > radius + 60 &&
      polygonDistance(BEACH.outline, cx, cz) > radius + 40 &&
      // Nor on the frozen sea's northern shore.
      Math.hypot(cx - FROZENSEA.north.x, cz - FROZENSEA.north.z) > radius + 230;
    const height = 140 + random() * 150;
    const base = naturalHeight(cx, cz) - 18;
    const ridges = 3 + Math.floor(random() * 3);
    const twist = random() * Math.PI * 2;
    const lean = { x: (random() - 0.5) * radius * 0.3, z: (random() - 0.5) * radius * 0.3 };
    rock.set(tones[m % 4]);
    const first = positions.length / 3;
    const summit = base + height;
    // Where the foot of the mountain meets the ground all round, a little below it so it never floats.
    const feet = [];
    for (let j = 0; j <= RINGS; j++) {
      const f = j / RINGS;
      for (let k = 0; k < SIDES; k++) {
        const a = (k / SIDES) * Math.PI * 2;
        // 1 along a ridge, 0 in the gully between two.
        const ridge = Math.abs(Math.cos(((a + twist) * ridges) / 2)) ** 2;
        // The outline wanders round the mountain but keeps its shape on the way up, so no
        // ring stands out beyond the one below it.
        const wobble = fractalNoise(Math.cos(a) * 1.7 + m * 7.3, Math.sin(a) * 1.7, 2, 400 + m) - 0.5;
        const rough = (valueNoise(k * 0.7, j * 0.9, m) - 0.5) * 0.06;
        const reach = radius * (1 - f) * (0.82 + 0.3 * ridge + wobble * 0.4 + rough);
        const x = cx + Math.cos(a) * reach + lean.x * f;
        const z = cz + Math.sin(a) * reach + lean.z * f;
        if (j === 0) feet[k] = Math.min(base, naturalHeight(x, z) - 25);
        positions.push(x, lerp(feet[k], summit, f ** 1.35) + ridge * height * 0.05 * (1 - f) * f, z);
        const snowline = 0.62 - 0.17 * (1 - ridge) + (valueNoise(a * 6 + m, 3.1, 77) - 0.5) * 0.16;
        color.copy(rock).lerp(forest, 1 - smoothstep(f, 0.12, 0.42));
        color.lerp(snow, smoothstep(f, snowline - 0.03, snowline + 0.03));
        color.multiplyScalar(0.94 + random() * 0.1);
        colors.push(color.r, color.g, color.b);
      }
    }
    for (let j = 0; drawn && j < RINGS; j++) {
      for (let k = 0; k < SIDES; k++) {
        const a = first + j * SIDES + k;
        const b = first + j * SIDES + ((k + 1) % SIDES);
        indices.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const peaks = new THREE.Mesh(geometry, groundMaterial({ name: 'peaks' }));
  peaks.name = 'peaks';
  scene.add(peaks);
}

/**
 * True in the lakeland where one of its own trees or rocks may stand: on dry ground, `room` metres
 * from its road and tracks, off the floor of the gorge, and clear of its bridges and its places.
 */
function lakelandIsClear(x, z, room) {
  if (LAKELAND.ashore(x, z) < 3) return false;
  if (LAKELAND.road.isNear(x, z, room + 3) || OUTER_ROAD.isNear(x, z, room + 3)) return false;
  if (TRACKS.some(track => track.land && track.path.isNear(x, z, room))) return false;
  if (RIVERS.at(-1).path.isNear(x, z, 16)) return false;
  if (SPANS.some(span => Math.hypot(x - span.x, z - span.z) < span.length / 2 + 10)) return false;
  return !LAKELAND.clearings.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);
}

/**
 * The lakeland's own trees and rocks, wherever it has cleared the valley's away (see
 * lakelandTakes): open woods of spruce and larch on the bench and up the slopes round it,
 * broadleaved trees and birches nearer the water, bushes at their edges, and mossy boulders out
 * on the open ground, well back from the road and the tracks. They have numbers of their own, so
 * they move nothing else, and they stand further apart than the valley's, to drive between. Built
 * in slices (see core/slices.js).
 */
function* buildLakelandScenery(scatter, obstacles) {
  const landRandom = createRandom(9721);
  const reach = LAKELAND.radius + 170;
  const tinted = name => {
    const [h, s, l, dh, ds, dl] = TINTS[name];
    const [a, b, c] = [landRandom() - 0.5, landRandom() - 0.5, landRandom() - 0.5];
    return new THREE.Color().setHSL(h + a * 2 * dh, s + b * 2 * ds, l + c * 2 * dl);
  };
  // By the land as it was before the harbour and the sea were laid beside it (see eastTook).
  const steep = (x, z) => {
    const h = heightBeforeEast(x, z);
    return Math.hypot(heightBeforeEast(x + 1.5, z) - h, heightBeforeEast(x, z + 1.5) - h) / 1.5;
  };
  const pines = [];
  const rounds = [];
  const birches = [];
  const bushes = [];
  // One try for every 400 square metres.
  for (let i = 0; i < (2 * reach) ** 2 / 400; i++) {
    if (i % 300 === 299) yield 'trees';
    const x = LAKELAND.x + (landRandom() - 0.5) * 2 * reach;
    const z = LAKELAND.z + (landRandom() - 0.5) * 2 * reach;
    const scale = 0.65 + landRandom() * 1.0;
    const rotation = landRandom() * Math.PI * 2;
    const [chance, thin, kind, bushy] = [landRandom(), landRandom(), landRandom(), landRandom()];
    if (!lakelandTakes(x, z) || LAKELAND.road.isNear(x, z, 12)) continue;
    const inside = inLakeland(x, z, 4);
    // Beyond the fence the woods are thinner: only seen from afar.
    if ((!inside && thin < 0.45) || !lakelandIsClear(x, z, 7)) continue;
    const woods = smoothstep(fractalNoise(x / 140 + 7.7, z / 140 + 2.2, 2, 463), 0.38, 0.62);
    if (chance > 0.07 + woods * 0.8) continue;
    const height = heightBeforeEast(x, z);
    if (thin < smoothstep(height, 84, 104) || steep(x, z) > 0.75) continue;
    const tree = { x, z, scale, rotation };
    const shore = LAKELAND.ashore(x, z);
    if (!inside || height > 47) pines.push(tree);
    else if (kind < (shore < 60 ? 0.4 : 0.14)) rounds.push(tree);
    else if (kind < (shore < 60 ? 0.75 : 0.3)) birches.push({ ...tree, scale: 0.8 + (scale - 0.65) * 0.5 });
    else pines.push(tree);
    if (inside && bushy < 0.3) {
      const bush = { x: x + Math.cos(rotation) * 4, z: z + Math.sin(rotation) * 4, scale: 0.7 + bushy * 2, rotation };
      if (lakelandIsClear(bush.x, bush.z, 6)) bushes.push(bush);
    }
  }
  yield 'trees';
  const leaves = foliageMaterial('boughs');
  const item =
    (name, sink = 0.2) =>
    tree => ({
      matrix: placed(tree, sink),
      color: tinted(typeof name === 'function' ? name(tree) : name),
    });
  const conifer = tree =>
    landRandom() < 0.4 * (1 - smoothstep(heightBeforeEast(tree.x, tree.z), 60, 90)) ? 'larch' : 'spruce';
  const turned = () => {
    const roll = landRandom();
    return roll < 0.2 ? 'green' : roll < 0.52 ? 'yellow' : roll < 0.8 ? 'orange' : 'red';
  };
  // No tree stands on the land's fence or within a few metres inside it, where a wide vehicle
  // driven along the fence would be squeezed between the two. Those are left out only here, once
  // every tree has had its colour drawn, so the others are the same trees they would have been.
  const byFence = tree => {
    const beyond = Math.hypot(tree.x - LAKELAND.x, tree.z - LAKELAND.z) - LAKELAND.radius;
    return beyond > -6 && beyond < 5.8;
  };
  const standing = (trees, name) => trees.map(item(name)).filter((_, i) => !byFence(trees[i]));
  yield 'shapes';
  const conifers = standing(pines, conifer);
  const kept = pines.filter(tree => !byFence(tree));
  const outside = (x, z) => lakelandTakes(x, z) && !inLakeland(x, z, -8) && !LAKELAND.road.isNear(x, z, 12);
  const clear = (x, z) => lakelandIsClear(x, z, 7);
  addConifers(scatter, [...conifers, ...thickets(kept, conifers, outside, clear)], leaves);
  yield 'pines';
  scatter.add({
    ...inThreeShapes(roundTreeGeometry),
    material: leaves,
    items: standing(rounds, turned),
  });
  yield 'rounds';
  scatter.add({
    ...inThreeShapes(birchGeometry),
    material: leaves,
    items: standing(birches, () => (landRandom() < 0.75 ? 'yellow' : 'birch')),
  });
  yield 'birches';
  scatter.add({
    geometry: bushGeometry(),
    near: UNDERGROWTH_RANGE,
    shadows: false,
    material: leaves,
    items: bushes.map(item('bush', 0.1)),
  });
  yield 'bushes';
  for (const tree of [...pines, ...rounds, ...birches]) {
    if (!byFence(tree) && inLakeland(tree.x, tree.z, -5))
      obstacles.push({ x: tree.x, z: tree.z, radius: 0.3 * tree.scale });
  }
  yield 'trees';

  // Mossy boulders, one try for every 4200 square metres inside the fence, a long way from anything driven on.
  const shapes = mossyStones();
  const boulders = [];
  for (let i = 0; i < (Math.PI * LAKELAND.radius ** 2) / 4200; i++) {
    if (i % 100 === 99) yield 'boulders';
    const a = landRandom() * Math.PI * 2;
    const d = Math.sqrt(landRandom()) * (LAKELAND.radius - 12);
    const [x, z] = [LAKELAND.x + Math.cos(a) * d, LAKELAND.z + Math.sin(a) * d];
    const size = 0.7 + landRandom() ** 2 * 2;
    const rock = { x, z, scale: size, rotation: landRandom() * 6.3, tilt: (landRandom() - 0.5) * 0.3, sx: 1.25 };
    const shape = Math.floor(landRandom() * shapes.length);
    const shade = 0.92 + landRandom() * 0.14;
    if (!lakelandTakes(x, z) || !lakelandIsClear(x, z, 14) || steep(x, z) > 0.6) continue;
    const matrix = placed(rock, 0.18);
    boulders.push({ matrix, color: new THREE.Color().setScalar(shade), shape });
    if (size > 0.9) obstacles.push({ x, z, radius: size * 1.05, climb: boulderClimb(shapes[shape], matrix.elements) });
  }
  yield 'boulders';
  scatter.add({
    geometry: shapes,
    far: shapes[0],
    near: ROCK_DETAIL,
    shadows: true,
    cell: FAR_CELL,
    material: rockMaterial,
    items: boulders,
    stones: true,
  });
}

/**
 * The rock town's own trees and rocks, wherever it has cleared the valley's away (see
 * rocktownTakes): open stands of pine on the plateau, on the heath and up the mountains round it,
 * birches here and there on the heath and by the water, and boulders of pale sandstone lying out on
 * the open ground, well back from the road and the tracks. Nothing stands in the clefts, on the
 * beach, on the top of the castle rock or by the winch anchors (see rocktownIsClear), and no two
 * things it puts down are so close that a car could be wedged between them. They have numbers of
 * their own, so they move nothing else.
 */
function buildRocktownScenery(scatter, obstacles) {
  const landRandom = createRandom(6151);
  const reach = ROCKTOWN.radius + 170;
  const tinted = name => {
    const [h, s, l, dh, ds, dl] = TINTS[name];
    const [a, b, c] = [landRandom() - 0.5, landRandom() - 0.5, landRandom() - 0.5];
    return new THREE.Color().setHSL(h + a * 2 * dh, s + b * 2 * ds, l + c * 2 * dl);
  };
  // By the land as it was before the harbour and the sea were laid beside it (see eastTook).
  const steep = (x, z) => {
    const h = heightBeforeEast(x, z);
    return Math.hypot(heightBeforeEast(x + 1.5, z) - h, heightBeforeEast(x, z + 1.5) - h) / 1.5;
  };
  // What already stands inside the fence, so that nothing is put down a car's width from it.
  const solid = [];
  const roomy = (x, z, radius) =>
    solid.every(o => Math.hypot(x - o.x, z - o.z) - radius - o.radius > 5.6 || Math.hypot(x - o.x, z - o.z) < 0.01);
  const byFence = ({ x, z }) => {
    const beyond = Math.hypot(x - ROCKTOWN.x, z - ROCKTOWN.z) - ROCKTOWN.radius;
    return beyond > -6 && beyond < 5.8;
  };
  const pines = [];
  const birches = [];
  // One try for every 400 square metres.
  for (let i = 0; i < (2 * reach) ** 2 / 400; i++) {
    const x = ROCKTOWN.x + (landRandom() - 0.5) * 2 * reach;
    const z = ROCKTOWN.z + (landRandom() - 0.5) * 2 * reach;
    const scale = 0.7 + landRandom() * 0.9;
    const rotation = landRandom() * Math.PI * 2;
    const [chance, thin, kind] = [landRandom(), landRandom(), landRandom()];
    if (!rocktownTakes(x, z) || ROCKTOWN.road.isNear(x, z, 12)) continue;
    const inside = inRocktown(x, z, 4);
    // Beyond the fence the woods are thinner: only seen from afar.
    if ((!inside && thin < 0.45) || (inside && (!rocktownIsClear(x, z, 7) || rockTaken(x, z, 7.5)))) continue;
    const woods = smoothstep(fractalNoise(x / 130 + 4.1, z / 130 + 8.6, 2, 547), 0.4, 0.66);
    // The heath is open, the plateau a little less so.
    const plateau = heightBeforeEast(x, z) > ROCKTOWN.heath + 20;
    if (chance > (plateau || !inside ? 0.06 : 0.03) + woods * (plateau || !inside ? 0.7 : 0.45)) continue;
    const height = heightBeforeEast(x, z);
    if (thin < smoothstep(height, 150, 175) || steep(x, z) > 0.7) continue;
    const tree = { x, z, scale, rotation };
    if (inside) {
      // Nor on the road out to the ice harbour.
      if (byFence(tree) || !roomy(x, z, 0.3 * scale) || eastTook(x, z)) continue;
      solid.push({ x, z, radius: 0.3 * scale });
    }
    const wet = ROCKTOWN.wet(x, z);
    if (inside && !plateau && kind < (wet < 50 ? 0.55 : 0.3))
      birches.push({ ...tree, scale: 0.8 + (scale - 0.7) * 0.5 });
    else pines.push(tree);
  }
  const leaves = foliageMaterial('boughs');
  const item = name => tree => ({
    matrix: placed(tree, 0.2),
    color: tinted(typeof name === 'function' ? name() : name),
  });
  const outside = trees => trees.filter(tree => !byFence(tree));
  addConifers(scatter, outside(pines).map(item('pine')), leaves, { pines: 0.7 });
  scatter.add({
    ...inThreeShapes(birchGeometry),
    material: leaves,
    items: outside(birches).map(item(() => (landRandom() < 0.7 ? 'yellow' : 'birch'))),
  });
  for (const tree of [...pines, ...birches]) {
    if (!byFence(tree) && inRocktown(tree.x, tree.z, -5))
      obstacles.push({ x: tree.x, z: tree.z, radius: 0.3 * tree.scale });
  }

  // Boulders of sandstone, one try for every 3600 square metres inside the fence, a long way from
  // anything driven on, warmer and paler than the valley's.
  const shapes = mossyStones();
  const boulders = [];
  for (let i = 0; i < (Math.PI * ROCKTOWN.radius ** 2) / 3600; i++) {
    const a = landRandom() * Math.PI * 2;
    const d = Math.sqrt(landRandom()) * (ROCKTOWN.radius - 12);
    const [x, z] = [ROCKTOWN.x + Math.cos(a) * d, ROCKTOWN.z + Math.sin(a) * d];
    const size = 0.7 + landRandom() ** 2 * 2.2;
    const rock = { x, z, scale: size, rotation: landRandom() * 6.3, tilt: (landRandom() - 0.5) * 0.3, sx: 1.3 };
    const shape = Math.floor(landRandom() * shapes.length);
    const color = new THREE.Color().setHSL(0.09 + landRandom() * 0.03, 0.28, 0.62 + landRandom() * 0.1);
    if (!rocktownTakes(x, z) || !rocktownIsClear(x, z, 14) || steep(x, z) > 0.6 || rockTaken(x, z, size * 1.05 + 6.5))
      continue;
    // Nor where the way down to the ice harbour and its snow have taken the ground.
    if (byFence(rock) || !roomy(x, z, size * 1.05) || eastTook(x, z)) continue;
    const matrix = placed(rock, 0.18);
    boulders.push({ matrix, color, shape });
    if (size > 0.9) {
      obstacles.push({ x, z, radius: size * 1.05, climb: boulderClimb(shapes[shape], matrix.elements) });
      solid.push({ x, z, radius: size * 1.05 });
    }
  }
  scatter.add({
    geometry: shapes,
    far: shapes[0],
    near: ROCK_DETAIL,
    shadows: true,
    cell: FAR_CELL,
    material: rockMaterial,
    items: boulders,
    stones: true,
  });
}

/**
 * The foothills' own trees, hedges and rocks, wherever they have cleared the valley's away (see
 * foothillsTakes): woods of autumn broadleaves and birches like the valley's, with spruce and larch
 * higher up and in the mountains round them, copses on the hilltops, alders in a line along the
 * stream either side, low hedgerows between the fields, and the odd mossy boulder out on the open
 * ground. Nothing stands on the roads, the tracks, the railway, the fields or the sites (see
 * foothillsIsClear), and no two solid things it puts down are so close that a car could be wedged
 * between them. They have numbers of their own, so they move nothing else. Built in slices (see
 * core/slices.js).
 */
function* buildFoothillsScenery(scatter, obstacles) {
  const landRandom = createRandom(6271);
  const reach = FOOTHILLS.radius + 170;
  const tinted = name => {
    const [h, s, l, dh, ds, dl] = TINTS[name];
    const [a, b, c] = [landRandom() - 0.5, landRandom() - 0.5, landRandom() - 0.5];
    return new THREE.Color().setHSL(h + a * 2 * dh, s + b * 2 * ds, l + c * 2 * dl);
  };
  // By the land as it was before the road to the rainforest was cut (see heightBeforeEast).
  const steep = (x, z) => {
    const h = heightBeforeEast(x, z);
    return Math.hypot(heightBeforeEast(x + 1.5, z) - h, heightBeforeEast(x, z + 1.5) - h) / 1.5;
  };
  // What already stands inside the fence, so that nothing is put down a car's width from it.
  const solid = [];
  const roomy = (x, z, radius) =>
    solid.every(o => Math.hypot(x - o.x, z - o.z) - radius - o.radius > 5.6 || Math.hypot(x - o.x, z - o.z) < 0.01);
  const byFence = ({ x, z }) => {
    const beyond = Math.hypot(x - FOOTHILLS.x, z - FOOTHILLS.z) - FOOTHILLS.radius;
    return beyond > -6 && beyond < 5.8;
  };
  // The hedgerows first, so the trees keep their distance from them: along the gap between two
  // fields that lie side by side, stopping well short of the road at either end.
  const hedges = [];
  for (const [first, second] of [
    ['meadow', 'barley'],
    ['pasture', 'wheat'],
  ]) {
    const [p, q] = [first, second].map(id => FOOTHILLS.plots.find(plot => plot.id === id));
    const a = (p.a1 + q.a0) / 2;
    const [c0, c1] = [Math.max(p.c0, q.c0) + 6, Math.min(p.c1, q.c1) - 6];
    const ends = [FOOTHILLS.spot(a, c0), FOOTHILLS.spot(a, c1)];
    hedges.push(ends);
    const length = Math.hypot(ends[1].x - ends[0].x, ends[1].z - ends[0].z);
    for (let t = 0; t <= length; t += 2) {
      const k = t / length;
      solid.push({ x: lerp(ends[0].x, ends[1].x, k), z: lerp(ends[0].z, ends[1].z, k), radius: 1 });
    }
  }
  const rounds = [];
  const birches = [];
  const pines = [];
  // One try for every 400 square metres.
  for (let i = 0; i < (2 * reach) ** 2 / 400; i++) {
    if (i % 400 === 399) yield 'foothills';
    const x = FOOTHILLS.x + (landRandom() - 0.5) * 2 * reach;
    const z = FOOTHILLS.z + (landRandom() - 0.5) * 2 * reach;
    const scale = 0.7 + landRandom() * 0.9;
    const rotation = landRandom() * Math.PI * 2;
    const [chance, thin, kind] = [landRandom(), landRandom(), landRandom()];
    if (!foothillsTakes(x, z) || FOOTHILLS.road.isNear(x, z, 12)) continue;
    const inside = inFoothills(x, z, 4);
    // Beyond the fence the woods are thinner: only seen from afar.
    if ((!inside && thin < 0.45) || (inside && !foothillsIsClear(x, z, 7))) continue;
    const woods = smoothstep(fractalNoise(x / 140 + 2.3, z / 140 + 7.1, 2, 6277), 0.4, 0.66);
    // Copses on the tops of the hills.
    const { a, c } = FOOTHILLS.local(x, z);
    const { hill } = FOOTHILLS;
    const copse = 1 - smoothstep(Math.abs(Math.hypot(a - hill.a, c - hill.c) - 34), 6, 16);
    if (chance > 0.04 + woods * 0.55 + copse * 0.35) continue;
    const height = heightBeforeEast(x, z);
    if (thin < smoothstep(height, 120, 150) || steep(x, z) > 0.7) continue;
    const tree = { x, z, scale, rotation };
    if (inside) {
      if (byFence(tree) || !roomy(x, z, 0.3 * scale)) continue;
      solid.push({ x, z, radius: 0.3 * scale });
    }
    if (!inside || height > 85) pines.push(tree);
    else if (kind < 0.6) rounds.push(tree);
    else if (kind < 0.85) birches.push({ ...tree, scale: 0.8 + (scale - 0.7) * 0.5 });
    else pines.push(tree);
  }
  yield 'foothills';
  // Alders along the stream, a few metres back from the water on either bank, with gaps where the
  // tracks and the road cross it.
  const stream = RIVERS.find(river => river.id === 'foot-stream');
  const alders = [];
  for (let s = 8; s < stream.path.length - 8; s += 9 + landRandom() * 7) {
    const side = landRandom() < 0.5 ? -1 : 1;
    const out = stream.halfWidth(s) + 7 + landRandom() * 3;
    const { x, z } = stream.path.offset(s, side * out);
    const scale = 0.7 + landRandom() * 0.5;
    const rotation = landRandom() * Math.PI * 2;
    if (!foothillsIsClear(x, z, 7) || byFence({ x, z }) || !roomy(x, z, 0.3 * scale)) continue;
    solid.push({ x, z, radius: 0.3 * scale });
    alders.push({ x, z, scale, rotation });
  }
  const leaves = foliageMaterial('boughs');
  const item = name => tree => ({
    matrix: placed(tree, 0.2),
    color: tinted(typeof name === 'function' ? name() : name),
  });
  const turned = () => {
    const roll = landRandom();
    return roll < 0.2 ? 'green' : roll < 0.52 ? 'yellow' : roll < 0.8 ? 'orange' : 'red';
  };
  const conifer = () => (landRandom() < 0.35 ? 'larch' : 'spruce');
  const outside = trees => trees.filter(tree => !byFence(tree));
  const conifers = outside(pines);
  const coniferItems = conifers.map(item(conifer));
  const beyond = (x, z) => foothillsTakes(x, z) && !inFoothills(x, z, -8) && !FOOTHILLS.road.isNear(x, z, 12);
  addConifers(scatter, [...coniferItems, ...thickets(conifers, coniferItems, beyond, () => true)], leaves);
  scatter.add({
    ...inThreeShapes(roundTreeGeometry),
    material: leaves,
    items: [...rounds, ...alders].map(item(() => (landRandom() < 0.5 ? 'green' : turned()))),
  });
  scatter.add({
    ...inThreeShapes(birchGeometry),
    material: leaves,
    items: outside(birches).map(item(() => (landRandom() < 0.7 ? 'yellow' : 'birch'))),
  });
  for (const tree of [...pines, ...rounds, ...birches, ...alders]) {
    if (!byFence(tree) && inFoothills(tree.x, tree.z, -5))
      obstacles.push({ x: tree.x, z: tree.z, radius: 0.3 * tree.scale });
  }
  yield 'foothills';
  // The hedgerows: bushes close together along each, and a solid wall the length of it, low enough
  // to see over.
  const bushes = [];
  for (const [from, to] of hedges) {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    for (let t = 0; t <= length; t += 1.6) {
      const k = t / length;
      const [x, z] = [lerp(from.x, to.x, k), lerp(from.z, to.z, k)];
      bushes.push({ x, z, scale: 0.9 + landRandom() * 0.5, rotation: landRandom() * 6.3 });
    }
    obstacles.push({ ax: from.x, az: from.z, bx: to.x, bz: to.z, radius: 0.9 });
  }
  scatter.add({
    geometry: bushGeometry(),
    near: UNDERGROWTH_RANGE,
    shadows: false,
    material: leaves,
    items: bushes.map(item('bush')),
  });

  yield 'foothills';
  // Mossy boulders, one try for every 6000 square metres inside the fence, a long way from anything driven on.
  const shapes = mossyStones();
  const boulders = [];
  for (let i = 0; i < (Math.PI * FOOTHILLS.radius ** 2) / 6000; i++) {
    const turn = landRandom() * Math.PI * 2;
    const d = Math.sqrt(landRandom()) * (FOOTHILLS.radius - 12);
    const [x, z] = [FOOTHILLS.x + Math.cos(turn) * d, FOOTHILLS.z + Math.sin(turn) * d];
    const size = 0.7 + landRandom() ** 2 * 1.8;
    const rock = { x, z, scale: size, rotation: landRandom() * 6.3, tilt: (landRandom() - 0.5) * 0.3, sx: 1.25 };
    const shape = Math.floor(landRandom() * shapes.length);
    const shade = 0.92 + landRandom() * 0.14;
    if (!foothillsTakes(x, z) || !foothillsIsClear(x, z, 14) || steep(x, z) > 0.6) continue;
    if (byFence(rock) || !roomy(x, z, size * 1.05)) continue;
    const matrix = placed(rock, 0.18);
    boulders.push({ matrix, color: new THREE.Color().setScalar(shade), shape });
    if (size > 0.9) {
      obstacles.push({ x, z, radius: size * 1.05, climb: boulderClimb(shapes[shape], matrix.elements) });
      solid.push({ x, z, radius: size * 1.05 });
    }
  }
  scatter.add({
    geometry: shapes,
    far: shapes[0],
    near: ROCK_DETAIL,
    shadows: true,
    cell: FAR_CELL,
    material: rockMaterial,
    items: boulders,
    stones: true,
  });
}

/** A dwarf pine: a low, spreading clump of boughs no higher than a car's roof, as it grows on the plateau. */
function dwarfPineGeometry() {
  const parts = new PartsBuilder();
  for (const [r, x, y, z] of [
    [1.15, 0, 0.55, 0],
    [0.9, 1.1, 0.42, 0.35],
    [0.85, -1.0, 0.4, -0.45],
    [0.75, 0.3, 0.38, -1.1],
    [0.7, -0.4, 0.36, 1.05],
  ]) {
    parts.add(new THREE.IcosahedronGeometry(r, 0), LEAVES, { x, y, z, sy: 0.62, ry: x * 2 });
  }
  return crownShading(tintable(parts.geometry()), 0.45);
}

/**
 * The mountains' own trees and rocks, wherever they have cleared the valley's away (see
 * mountainsTakes): spruce woods, their boughs loaded with snow, low down in the neck and the
 * hanging valley and on the lower slopes of the peaks round the land; dwarf pine in low clumps all
 * over the plateau, thinning out with height; nothing on the summit's dome or high up the peaks,
 * which are bare; and snow-capped boulders out on the open ground, well back from the road and the
 * tracks. Nothing stands on the ways, the lake, the sites or by the rails along the edges (see
 * mountainsIsClear), and no two solid things it puts down are so close that a car could be wedged
 * between them. They have numbers of their own, so they move nothing else. Built in slices (see
 * core/slices.js).
 */
function* buildMountainsScenery(scatter, obstacles) {
  const landRandom = createRandom(6343);
  const { x: mx, z: mz, half, radius, local, outside } = NORTH;
  const reach = half + radius + 170;
  const wintry = (name, snowy) => {
    const [h, s, l, dh, ds, dl] = TINTS[name];
    const [wh, ws, wl, wdh, wds, wdl] = WINTER_TINTS[snowy];
    const [a, b, c] = [landRandom() - 0.5, landRandom() - 0.5, landRandom() - 0.5];
    const color = new THREE.Color().setHSL(h + a * 2 * dh, s + b * 2 * ds, l + c * 2 * dl);
    return color.lerp(new THREE.Color().setHSL(wh + a * 2 * wdh, ws + b * 2 * wds, wl + c * 2 * wdl), 0.85);
  };
  const steep = (x, z) => {
    const h = terrainHeight(x, z);
    return Math.hypot(terrainHeight(x + 1.5, z) - h, terrainHeight(x, z + 1.5) - h) / 1.5;
  };
  const solid = [];
  const roomy = (x, z, room) =>
    solid.every(o => Math.hypot(x - o.x, z - o.z) - room - o.radius > 5.6 || Math.hypot(x - o.x, z - o.z) < 0.01);
  const byFence = ({ x, z }) => {
    const { a, c } = local(x, z);
    const beyond = outside(a, c);
    return beyond > -6 && beyond < 5.8;
  };
  const spruces = [];
  const dwarfs = [];
  // One try for every 300 square metres, over the capsule and the peaks round it.
  const area = 4 * reach * (radius + 170);
  for (let i = 0; i < area / 300; i++) {
    if (i % 300 === 299) yield 'trees';
    const x = mx + (landRandom() - 0.5) * 2 * reach;
    const z = mz + (landRandom() - 0.5) * 2 * (radius + 170);
    const scale = 0.7 + landRandom() * 0.8;
    const rotation = landRandom() * Math.PI * 2;
    const [chance, thin] = [landRandom(), landRandom()];
    if (!mountainsTakes(x, z)) continue;
    const inside = inMountains(x, z, 4);
    if (!inside && thin < 0.4) continue;
    if (inside && (!mountainsIsClear(x, z, 6) || byFence({ x, z }))) continue;
    const height = terrainHeight(x, z);
    if (steep(x, z) > 0.85) continue;
    const woods = smoothstep(fractalNoise(x / 120 + 2.3, z / 120 + 6.1, 2, 619), 0.35, 0.62);
    // Spruce up to the plateau's edge, dwarf pine above it, and nothing at all above the line of the
    // summit's foot. The cirque is above the trees, low as its floor lies: only dwarf pine grows in it.
    const cirque = NORTH.offLake(local(x, z).a, local(x, z).c) < 70;
    const plateau = cirque ? 1 : smoothstep(height, 140, 152);
    if (height > 196 + (thin - 0.5) * 16) continue;
    if (plateau < 0.5) {
      if (chance > 0.08 + woods * 0.75) continue;
      const tree = { x, z, scale, rotation };
      if (inside) {
        if (!roomy(x, z, 0.3 * scale)) continue;
        solid.push({ x, z, radius: 0.3 * scale });
        obstacles.push({ x, z, radius: 0.3 * scale });
      }
      spruces.push(tree);
    } else {
      if (chance > (0.12 + woods * 0.5) * (1 - smoothstep(height, 175, 196))) continue;
      dwarfs.push({ x, z, scale: 0.8 + (scale - 0.7) * 0.9, rotation });
    }
  }
  yield 'trees';
  const leaves = foliageMaterial('boughs');
  // The spruces and the boulders far off are drawn from anywhere in the land and from the end of
  // the valley nearest it, but not from further in, where the valley's wall hides them.
  const far = 900;
  addConifers(
    scatter,
    spruces.map(tree => ({ matrix: placed(tree, 0.2), color: wintry('spruce', 'fir') })),
    leaves,
    { pines: 0, range: far },
  );
  yield 'spruces';
  // The rock steps across the hard trail, frozen and capped with snow (see rockHeight in terrain.js).
  const capped = snowyStones();
  scatter.add({
    geometry: capped,
    far: capped[0],
    near: UNDERGROWTH_RANGE,
    range: 600,
    material: rockMaterial,
    items: NORTH.trail.rocks.map(rock => ({
      matrix: stoneMatrix(rock.x, rock.z, rock.r * 0.85, rock.h / 0.72, landRandom() * 6.3),
      shape: Math.floor(landRandom() * capped.length),
    })),
  });
  yield 'dwarfs';
  scatter.add({
    geometry: dwarfPineGeometry(),
    near: UNDERGROWTH_RANGE * 1.6,
    shadows: false,
    material: leaves,
    items: dwarfs.map(tree => ({ matrix: placed(tree, 0.25), color: wintry('pine', 'fir') })),
  });
  yield 'stones';

  // Boulders capped with snow, one try for every 2500 square metres inside the fence, a long way
  // from anything driven on.
  const shapes = capped;
  const boulders = [];
  for (let i = 0; i < (4 * half * radius + Math.PI * radius ** 2) / 2500; i++) {
    if (i % 100 === 99) yield 'boulders';
    const x = mx + (landRandom() - 0.5) * 2 * (half + radius);
    const z = mz + (landRandom() - 0.5) * 2 * radius;
    const size = 0.7 + landRandom() ** 2 * 2;
    const rock = { x, z, scale: size, rotation: landRandom() * 6.3, tilt: (landRandom() - 0.5) * 0.3, sx: 1.2 };
    const shape = Math.floor(landRandom() * shapes.length);
    const color = new THREE.Color().setHSL(0.6, 0.06, 0.55 + landRandom() * 0.1);
    if (!inMountains(x, z, 8) || !mountainsIsClear(x, z, 12) || steep(x, z) > 0.6) continue;
    if (byFence(rock) || !roomy(x, z, size * 1.05)) continue;
    const matrix = placed(rock, 0.18);
    boulders.push({ matrix, color, shape });
    if (size > 0.9) {
      obstacles.push({ x, z, radius: size * 1.05, climb: boulderClimb(shapes[shape], matrix.elements) });
      solid.push({ x, z, radius: size * 1.05 });
    }
  }
  yield 'boulders';
  scatter.add({
    geometry: shapes,
    far: shapes[0],
    near: ROCK_DETAIL,
    shadows: true,
    range: far,
    cell: FAR_CELL,
    material: rockMaterial,
    items: boulders,
    stones: true,
  });
}

/**
 * The forest's own trees, undergrowth and stones, wherever it has cleared the valley's away (see
 * forestTakes): dark spruce woods thick on the hillsides, beeches turned copper on the lower slopes
 * in the south and east, glades here and there, bracken and bilberry under the trees, dwarf pines
 * and heather out on the bog, mossy granite boulders among the trees, and beyond the fence the
 * spruces climbing the mountains, thinning out as they go. Nothing stands on a way, in the water or
 * on a site (see forestIsClear), and no two trunks or boulders inside the fence are so far apart
 * that a car could be wedged between them, nor so close but where they grow from one stool. They
 * have numbers of their own, so they move nothing else. Built in slices, a strip of the woods at a
 * time (see core/slices.js).
 */
function* buildForestScenery(scatter, obstacles) {
  const landRandom = createRandom(6331);
  const tinted = name => {
    const [h, s, l, dh, ds, dl] = TINTS[name];
    const [a, b, c] = [landRandom() - 0.5, landRandom() - 0.5, landRandom() - 0.5];
    return new THREE.Color().setHSL(h + a * 2 * dh, s + b * 2 * ds, l + c * 2 * dl);
  };
  const steep = (x, z) => {
    const h = terrainHeight(x, z);
    return Math.hypot(terrainHeight(x + 1.5, z) - h, terrainHeight(x, z + 1.5) - h) / 1.5;
  };
  const byFence = (x, z) => {
    const beyond = FOREST.outside(x, z);
    return beyond > -6 && beyond < 5.8;
  };
  // Trunks and boulders inside the fence, in cells, so that each new one is checked against those near it.
  const cells = new Map();
  const key = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  const nearby = (x, z) => {
    const found = [];
    const [cx, cz] = [Math.floor(x / 8), Math.floor(z / 8)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) found.push(...(cells.get(`${cx + i},${cz + j}`) ?? []));
    return found;
  };
  /** Room for something `radius` round: a car's width clear of everything else, or growing from the same stool. */
  const roomy = (x, z, radius) =>
    nearby(x, z).every(o => {
      const gap = Math.hypot(x - o.x, z - o.z) - radius - o.radius;
      return gap > 5.6 || gap < 0.6;
    });
  const stand = (x, z, radius) => {
    const k = key(x, z);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push({ x, z, radius });
  };
  const spruces = [];
  const beeches = [];
  const dwarfs = [];
  const under = [];
  const step = 5.6;
  const [x0, x1] = [FOREST.x - FOREST.half[0] - 260, FOREST.x + FOREST.half[0] + 60];
  const [z0, z1] = [FOREST.z - FOREST.half[1] - 200, FOREST.z + FOREST.half[1] + 200];
  for (let gx = x0; gx < x1; gx += step) {
    yield 'forest';
    for (let gz = z0; gz < z1; gz += step) {
      const x = gx + (landRandom() - 0.5) * step * 0.9;
      const z = gz + (landRandom() - 0.5) * step * 0.9;
      const [chance, kind, size, turn, more] = [landRandom(), landRandom(), landRandom(), landRandom(), landRandom()];
      if (!forestTakes(x, z) || FOREST.road.isNear(x, z, 12)) continue;
      const inside = inForest(x, z, 4);
      const bog = FOREST.bogOut(x, z);
      const h = terrainHeight(x, z);
      // Out on the bog only dwarf pines grow, scattered, and heather between them.
      if (inside && bog < 4) {
        if (chance < 0.22 && forestIsClear(x, z, 1)) {
          dwarfs.push({ x, z, scale: 0.28 + size * 0.22, rotation: turn * 6.3, sy: 0.5 + more * 0.22 });
        } else if (chance < 0.5 && forestIsClear(x, z, 0.5)) {
          under.push({ x, z, scale: 0.35 + size * 0.3, rotation: turn * 6.3, tint: 'dwarf' });
        }
        continue;
      }
      // Glades, and the woods thinning out up the mountains beyond the fence.
      const glade = smoothstep(fractalNoise(x / 90 + 1.7, z / 90 + 5.3, 2, 6333), 0.62, 0.74);
      const high = inside ? 0 : smoothstep(h, 112, 150);
      const edge = inside ? 0 : 0.25;
      if (chance < glade * 0.7 + high + edge || (!inside && steep(x, z) > 0.95)) {
        if (inside && more < 0.25 && forestIsClear(x, z, 0.5))
          under.push({ x, z, scale: 0.5 + size * 0.5, rotation: turn * 6.3, tint: 'bracken' });
        continue;
      }
      // Smaller beside the ways, so that their boughs do not reach over them.
      const scale = inside && forestByWay(x, z, 10) ? 0.85 + size * 0.4 : 1.1 + size * 0.8;
      // Beeches on the lower slopes in the south and east, and wherever the noise says.
      const beechy =
        smoothstep(fractalNoise(x / 160 + 8.4, z / 160 + 2.2, 2, 6337), 0.45, 0.62) * (1 - smoothstep(h, 84, 96)) +
        0.35 * smoothstep(z, 150, 400) * smoothstep(x, -1250, -1100);
      const tree = { x, z, scale, rotation: turn * 6.3 };
      if (inside) {
        if (byFence(x, z) || !forestIsClear(x, z, 0.6)) continue;
        if (!roomy(x, z, 0.3 * scale)) continue;
        stand(x, z, 0.3 * scale);
      }
      if (kind < Math.min(0.85, beechy)) beeches.push({ ...tree, scale: scale * 0.95 });
      else spruces.push({ ...tree, sx: 0.85, sy: 0.9 + more * 0.2 });
      // Bracken and bilberry under the trees.
      if (inside && more < 0.55) {
        const [ux, uz] = [x + (landRandom() - 0.5) * 5, z + (landRandom() - 0.5) * 5];
        if (forestIsClear(ux, uz, 0.5))
          under.push({
            x: ux,
            z: uz,
            scale: 0.4 + landRandom() * 0.4,
            rotation: landRandom() * 6.3,
            tint: more < 0.3 ? 'bilberry' : 'bracken',
          });
      }
    }
  }
  const leaves = foliageMaterial('boughs');
  const item = name => tree => ({ matrix: placed(tree, 0.2), color: tinted(name) });
  // The spruces are placed a few hundred at a time, there being thousands of them.
  const firs = [];
  for (const [i, tree] of spruces.entries()) {
    firs.push(item('fir')(tree));
    if (i % 600 === 599) yield 'forest';
  }
  yield 'forest';
  addConifers(scatter, firs, leaves, { pines: 0.06 });
  yield 'forest';
  scatter.add({
    ...inThreeShapes(roundTreeGeometry),
    material: leaves,
    items: beeches.map(tree => ({ matrix: placed(tree, 0.2), color: tinted(landRandom() < 0.3 ? 'yellow' : 'beech') })),
  });
  yield 'forest';
  // The dwarf pines are low and bushy, and a car brushes past them.
  addConifers(
    scatter,
    dwarfs.map(tree => ({ matrix: placed({ ...tree, sx: 1.5 }, 0.1), color: tinted('dwarf') })),
    leaves,
    { pines: 0 },
  );
  yield 'forest';
  // The bracken is ferns, and the rest low bushes; and there is more of both under the trees.
  const more = undergrowthRound([...spruces, ...beeches], (x, z) => inForest(x, z, 4) && forestIsClear(x, z, 0.5), {
    bush: 'bilberry',
    share: [0.12, 0.4],
  });
  const low = under.map(bush => ({
    bracken: bush.tint === 'bracken',
    matrix: placed(bush.tint === 'bracken' ? { ...bush, scale: bush.scale * 1.5 } : { ...bush, sy: 0.6 }, 0.15),
    color: tinted(bush.tint === 'bracken' ? brackenAt(bush.x, bush.z) : bush.tint),
  }));
  scatter.add({
    geometry: bushGeometry(),
    near: UNDERGROWTH_RANGE,
    shadows: false,
    material: leaves,
    items: [...low.filter(bush => !bush.bracken), ...more.bushes],
  });
  scatter.add({
    geometry: fernGeometry(),
    near: FERN_RANGE,
    material: foliageMaterial('boughs'),
    items: [...low.filter(bush => bush.bracken), ...more.ferns],
  });
  yield 'forest';
  for (const tree of [...spruces, ...beeches]) {
    if (!byFence(tree.x, tree.z) && inForest(tree.x, tree.z, -5))
      obstacles.push({ x: tree.x, z: tree.z, radius: 0.3 * tree.scale });
  }

  yield 'forest';
  // Mossy granite boulders among the trees, one try for every 900 square metres, solid if big,
  // and a long way from anything driven on.
  const shapes = mossyStones();
  const boulders = [];
  const area = 4 * FOREST.half[0] * FOREST.half[1];
  for (let i = 0; i < area / 900; i++) {
    const x = FOREST.x + (landRandom() - 0.5) * 2 * (FOREST.half[0] - 8);
    const z = FOREST.z + (landRandom() - 0.5) * 2 * (FOREST.half[1] - 8);
    const size = 0.6 + landRandom() ** 2 * 2;
    const rock = { x, z, scale: size, rotation: landRandom() * 6.3, tilt: (landRandom() - 0.5) * 0.3, sx: 1.3 };
    const shape = Math.floor(landRandom() * shapes.length);
    const shade = 0.82 + landRandom() * 0.14;
    if (!inForest(x, z, 8) || FOREST.bogOut(x, z) < 6 || !forestIsClear(x, z, 4 + size) || steep(x, z) > 0.6) continue;
    if (byFence(x, z) || !roomy(x, z, size * 1.05)) continue;
    const matrix = placed(rock, 0.18);
    boulders.push({ matrix, color: new THREE.Color().setScalar(shade), shape });
    if (size > 0.9) {
      obstacles.push({ x, z, radius: size * 1.05, climb: boulderClimb(shapes[shape], matrix.elements) });
      stand(x, z, size * 1.05);
    }
  }
  yield 'forest';
  scatter.add({
    geometry: shapes,
    far: shapes[0],
    near: ROCK_DETAIL,
    shadows: true,
    cell: FAR_CELL,
    material: rockMaterial,
    items: boulders,
    stones: true,
  });
}

/**
 * The harbour's own trees: pines bent by the wind off the sea on the slopes above the town and the
 * quays and along the cliffs either side, leaning inland, thinning out up the mountains and none
 * on the island, which is bare. Inside the fence they keep well clear of the roads, the quays and
 * each other, and are solid.
 */
/** The box the harbour's scenery is scattered over, as [x0, x1, z0, z1]. */
const HARBOUR_SCENERY = [960, 1330, -470, 480];

function* buildHarbourScenery(scatter, obstacles) {
  const landRandom = createRandom(7741);
  const [x0, x1, z0, z1] = HARBOUR_SCENERY;
  const steep = (x, z) => {
    const h = terrainHeight(x, z);
    return Math.hypot(terrainHeight(x + 1.5, z) - h, terrainHeight(x, z + 1.5) - h) / 1.5;
  };
  const ways = [
    HARBOUR.road,
    HARBOUR.street,
    HARBOUR.quayside,
    OUTER_ROAD,
    ...TRACKS.filter(t => t.laid === 'harbour').map(t => t.path),
  ];
  const sites = PADS.filter(pad => pad.laid === 'harbour');
  const solid = [];
  const pines = [];
  // One try for every 300 square metres.
  for (let i = 0; i < ((x1 - x0) * (z1 - z0)) / 300; i++) {
    if (i % 300 === 299) yield 'pines';
    const x = x0 + landRandom() * (x1 - x0);
    const z = z0 + landRandom() * (z1 - z0);
    const scale = 0.6 + landRandom() * 0.7;
    const [rotation, lean, chance] = [landRandom() * Math.PI * 2, landRandom(), landRandom()];
    if (!eastTakes(x, z) || x > HARBOUR.shoreAt(z) - 8 || HARBOUR.onFlat(x, z)) continue;
    const height = terrainHeight(x, z);
    const woods = smoothstep(fractalNoise(x / 90 + 4.1, z / 90 + 1.7, 2, 7745), 0.35, 0.6);
    if (chance > 0.05 + woods * 0.5 || height < SEA.level + 2 || height > 150 || steep(x, z) > 0.8) continue;
    const inside = inHarbour(x, z, 6);
    if (inHarbour(x, z, -6) && !inside) continue;
    if (inside) {
      if (
        ways.some(path => path.isNear(x, z, 9)) ||
        sites.some(pad => Math.hypot(pad.x - x, pad.z - z) < pad.radius + 4)
      )
        continue;
      if (HARBOUR.flats.some(f => x > f.x0 - 6 && x < f.x1 + 6 && z > f.z0 - 6 && z < f.z1 + 6)) continue;
      if (solid.some(o => Math.hypot(o.x - x, o.z - z) < 6.4)) continue;
      solid.push({ x, z, radius: 0.3 * scale });
    }
    pines.push({ x, z, scale, rotation, lean: 0.1 + lean * 0.14 });
  }
  yield 'pines';
  // Bent away from the sea, which lies to the east: the top leans west, and the crown is squat.
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const bend = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const north = new THREE.Vector3(0, 0, 1);
  const items = pines.map(tree => {
    turn.setFromAxisAngle(up, tree.rotation);
    bend.setFromAxisAngle(north, tree.lean);
    matrix.compose(
      new THREE.Vector3(tree.x, terrainHeight(tree.x, tree.z) - 0.2 * tree.scale, tree.z),
      bend.multiply(turn),
      new THREE.Vector3(tree.scale * 1.15, tree.scale * 0.8, tree.scale * 1.15),
    );
    const [h, s, l, dh, ds, dl] = TINTS.pine;
    const color = new THREE.Color().setHSL(
      h + (landRandom() - 0.5) * 2 * dh,
      s + (landRandom() - 0.5) * 2 * ds,
      l + (landRandom() - 0.5) * 2 * dl,
    );
    return { matrix: matrix.clone(), color };
  });
  yield 'items';
  addConifers(scatter, items, foliageMaterial('boughs'), { pines: 1 });
  obstacles.push(...solid);
}

/** Where the low posts beside the trail stand, one side of it and then the other, none on the bridge or in the tunnel. */
export function trailPostSpots() {
  const spots = [];
  for (let i = 0; i < 44; i++) {
    const s = (i / 44) * ROAD.length;
    if (onBridge(s) || inTunnel(s)) continue;
    const side = i % 2 ? 1 : -1;
    const p = ROAD.offset(s, side * (ROAD_HALF_WIDTH + 1.8));
    spots.push({ x: p.x, z: p.z, i });
  }
  return spots;
}

/**
 * The gorge's own trees, undergrowth and stones, wherever it has cleared the valley's away (see
 * gorgeTakes): mixed woods on the steep sides of the valley in autumn colours, oaks and beeches
 * turned gold, copper and red among spruces and birches, pines on the rocky faces and the crag,
 * and beyond the fence the woods climbing the mountains, thinning out as they go. Nothing stands on
 * a way, in the water or on a site (see gorgeIsClear); trees on ground too steep for a car are not
 * solid, where none could reach them but by sliding down; and no two solid trunks or boulders are
 * so far apart that a car could be wedged between them. They have numbers of their own, so they
 * move nothing else.
 */
function buildGorgeScenery(scatter, obstacles) {
  const landRandom = createRandom(6431);
  const tinted = name => {
    const [h, s, l, dh, ds, dl] = TINTS[name];
    const [a, b, c] = [landRandom() - 0.5, landRandom() - 0.5, landRandom() - 0.5];
    return new THREE.Color().setHSL(h + a * 2 * dh, s + b * 2 * ds, l + c * 2 * dl);
  };
  const steep = (x, z) => {
    const h = terrainHeight(x, z);
    return Math.hypot(terrainHeight(x + 1.5, z) - h, terrainHeight(x, z + 1.5) - h) / 1.5;
  };
  // In the neck the road comes in by, the fence runs along its sides.
  const byFence = (x, z) => {
    const { s, distance } = GORGE.road.nearest(x, z);
    const neck = s > GORGE.neck.from - 20 && s < GORGE.neck.to + 30 ? distance - GORGE.neck.width : Infinity;
    const beyond = Math.min(GORGE.outside(x, z), neck);
    return beyond > -7 && beyond < 5.8;
  };
  const cells = new Map();
  const key = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  const nearby = (x, z) => {
    const found = [];
    const [cx, cz] = [Math.floor(x / 8), Math.floor(z / 8)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) found.push(...(cells.get(`${cx + i},${cz + j}`) ?? []));
    return found;
  };
  const roomy = (x, z, radius) =>
    nearby(x, z).every(o => {
      const gap = Math.hypot(x - o.x, z - o.z) - radius - o.radius;
      return gap > 5.6 || gap < 0.6;
    });
  const stand = (x, z, radius) => {
    const k = key(x, z);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push({ x, z, radius });
  };
  const pines = [];
  const rounds = [];
  const birches = [];
  const under = [];
  const solid = [];
  const step = 6;
  const [x0, x1] = [GORGE.x - GORGE.half - GORGE.radius - 140, GORGE.x + GORGE.half + GORGE.radius + 140];
  const [z0, z1] = [GORGE.z - GORGE.radius - 60, GORGE.z + GORGE.radius + 200];
  for (let gx = x0; gx < x1; gx += step) {
    for (let gz = z0; gz < z1; gz += step) {
      const x = gx + (landRandom() - 0.5) * step * 0.9;
      const z = gz + (landRandom() - 0.5) * step * 0.9;
      const [chance, kind, size, turn, more] = [landRandom(), landRandom(), landRandom(), landRandom(), landRandom()];
      if (!gorgeTakes(x, z) || GORGE.road.isNear(x, z, 12)) continue;
      const inside = inGorge(x, z, 4);
      const h = terrainHeight(x, z);
      const slope = steep(x, z);
      // Open ground on the plateau here and there, and the woods thinning out up the mountains.
      const glade =
        smoothstep(fractalNoise(x / 110 + 2.7, z / 110 + 4.3, 2, 6433), 0.58, 0.72) * (slope < 0.4 ? 1 : 0.3);
      const high = inside ? 0 : smoothstep(h, 150, 200);
      if (chance < glade * 0.8 + high + (inside ? 0 : 0.2) || slope > 1.7) {
        if (inside && more < 0.2 && gorgeIsClear(x, z, 0.5))
          under.push({ x, z, scale: 0.5 + size * 0.5, rotation: turn * 6.3, tint: 'bracken' });
        continue;
      }
      if (inside && (byFence(x, z) || !gorgeIsClear(x, z, 0.6))) {
        // The rocky faces too steep to climb keep their trees, which no car can be wedged against.
        if (slope < 0.75 || gorgeByWay(x, z, 9) || GORGE.waterOut(x, z) < 3) continue;
      }
      const wall = slope > 0.75;
      const scale = inside && gorgeByWay(x, z, 10) ? 0.85 + size * 0.4 : 1 + size * 0.75;
      if (inside && !wall) {
        if (!roomy(x, z, 0.3 * scale)) continue;
        stand(x, z, 0.3 * scale);
      }
      const tree = { x, z, scale, rotation: turn * 6.3, solid: inside && !wall };
      // Pines on the rocky faces, spruces in the hollows, and broadleaves turned for the autumn.
      const rocky = smoothstep(slope, 0.6, 1.1);
      if (kind < 0.12 + 0.5 * rocky) pines.push({ ...tree, sx: 0.9, sy: 0.8 + more * 0.2, tint: 'pine' });
      else if (kind < 0.3 + 0.3 * rocky) pines.push({ ...tree, sx: 0.85, sy: 0.85 + more * 0.2, tint: 'spruce' });
      else if (kind < 0.4) birches.push({ ...tree, scale: scale * 0.9 });
      else {
        const roll = landRandom();
        rounds.push({
          ...tree,
          tint: roll < 0.3 ? 'beech' : roll < 0.55 ? 'yellow' : roll < 0.8 ? 'orange' : roll < 0.9 ? 'red' : 'green',
        });
      }
      if (inside && !wall && more < 0.4) {
        const [ux, uz] = [x + (landRandom() - 0.5) * 5, z + (landRandom() - 0.5) * 5];
        if (gorgeIsClear(ux, uz, 0.5))
          under.push({
            x: ux,
            z: uz,
            scale: 0.4 + landRandom() * 0.4,
            rotation: landRandom() * 6.3,
            tint: more < 0.2 ? 'bush' : 'bracken',
          });
      }
    }
  }
  const leaves = foliageMaterial('boughs');
  addConifers(
    scatter,
    pines.map(tree => ({ matrix: placed(tree, 0.2), color: tinted(tree.tint), pine: tree.tint === 'pine' })),
    leaves,
  );
  scatter.add({
    ...inThreeShapes(roundTreeGeometry),
    material: leaves,
    items: rounds.map(tree => ({ matrix: placed(tree, 0.2), color: tinted(tree.tint) })),
  });
  scatter.add({
    ...inThreeShapes(birchGeometry),
    material: leaves,
    items: birches.map(tree => ({ matrix: placed(tree, 0.2), color: tinted(landRandom() < 0.6 ? 'yellow' : 'birch') })),
  });
  // The bracken is ferns, and the rest low bushes; and there is more of both under the trees.
  const more = undergrowthRound(
    [...pines, ...rounds, ...birches],
    (x, z) => inGorge(x, z, 4) && gorgeIsClear(x, z, 0.5),
    { share: [0.12, 0.4] },
  );
  const low = under.map(bush => ({
    bracken: bush.tint === 'bracken',
    matrix: placed(bush.tint === 'bracken' ? { ...bush, scale: bush.scale * 1.5 } : { ...bush, sy: 0.6 }, 0.15),
    color: tinted(bush.tint === 'bracken' ? brackenAt(bush.x, bush.z) : bush.tint),
  }));
  scatter.add({
    geometry: bushGeometry(),
    near: UNDERGROWTH_RANGE,
    shadows: false,
    material: leaves,
    items: [...low.filter(bush => !bush.bracken), ...more.bushes],
  });
  scatter.add({
    geometry: fernGeometry(),
    near: FERN_RANGE,
    material: foliageMaterial('boughs'),
    items: [...low.filter(bush => bush.bracken), ...more.ferns],
  });
  for (const tree of [...pines, ...rounds, ...birches]) {
    if (tree.solid) solid.push({ x: tree.x, z: tree.z, radius: 0.3 * tree.scale });
  }
  obstacles.push(...solid);

  // Grey boulders on the plateau and at the foot of the faces, solid if big, and a long way from
  // anything driven on.
  const shapes = mossyStones();
  const boulders = [];
  const area = (2 * GORGE.half + 2 * GORGE.radius) * 2 * GORGE.radius;
  for (let i = 0; i < area / 1100; i++) {
    const x = GORGE.x + (landRandom() - 0.5) * 2 * (GORGE.half + GORGE.radius - 8);
    const z = GORGE.z + (landRandom() - 0.5) * 2 * (GORGE.radius - 8);
    const size = 0.6 + landRandom() ** 2 * 1.8;
    const rock = { x, z, scale: size, rotation: landRandom() * 6.3, tilt: (landRandom() - 0.5) * 0.3, sx: 1.3 };
    const shape = Math.floor(landRandom() * shapes.length);
    const shade = 0.78 + landRandom() * 0.14;
    if (!inGorge(x, z, 8) || !gorgeIsClear(x, z, 4 + size) || steep(x, z) > 0.6) continue;
    if (byFence(x, z) || !roomy(x, z, size * 1.05)) continue;
    const matrix = placed(rock, 0.18);
    boulders.push({ matrix, color: new THREE.Color().setScalar(shade), shape });
    if (size > 0.9) {
      obstacles.push({ x, z, radius: size * 1.05, climb: boulderClimb(shapes[shape], matrix.elements) });
      stand(x, z, size * 1.05);
    }
  }
  scatter.add({
    geometry: shapes,
    far: shapes[0],
    near: ROCK_DETAIL,
    shadows: true,
    cell: FAR_CELL,
    material: rockMaterial,
    items: boulders,
    stones: true,
  });
}

/**
 * The woods on the mountains round the new town (see newtownTakes): spruces and pines, beeches and
 * birches, thicker low down and thinning out higher up, none inside its fence or in the neck its
 * road comes up by, where a car could reach them (see newtownIsClear). They have numbers of their
 * own, so they move nothing else.
 */
function buildNewtownScenery(scatter) {
  const landRandom = createRandom(6531);
  const tinted = name => {
    const [h, s, l, dh, ds, dl] = TINTS[name];
    const [a, b, c] = [landRandom() - 0.5, landRandom() - 0.5, landRandom() - 0.5];
    return new THREE.Color().setHSL(h + a * 2 * dh, s + b * 2 * ds, l + c * 2 * dl);
  };
  const steep = (x, z) => {
    const h = terrainHeight(x, z);
    return Math.hypot(terrainHeight(x + 1.5, z) - h, terrainHeight(x, z + 1.5) - h) / 1.5;
  };
  const [pines, rounds, birches] = [[], [], []];
  const step = 7;
  const reach = NEWTOWN.half + 200;
  for (let gx = NEWTOWN.x - reach; gx < NEWTOWN.x + reach; gx += step) {
    for (let gz = NEWTOWN.z - reach; gz < NEWTOWN.z + reach; gz += step) {
      const x = gx + (landRandom() - 0.5) * step * 0.9;
      const z = gz + (landRandom() - 0.5) * step * 0.9;
      const [chance, kind, size, turn, more] = [landRandom(), landRandom(), landRandom(), landRandom(), landRandom()];
      if (!newtownTakes(x, z) || !newtownIsClear(x, z, 1) || beachTakes(x, z)) continue;
      const h = terrainHeight(x, z);
      const glade = smoothstep(fractalNoise(x / 90 + 6.1, z / 90 + 2.2, 2, 6533), 0.55, 0.7);
      if (chance < glade * 0.8 + smoothstep(h, 140, 190) + 0.15 || steep(x, z) > 1.5) continue;
      const tree = { x, z, scale: 1 + size * 0.7, rotation: turn * 6.3 };
      if (kind < 0.3) pines.push({ ...tree, sx: 0.85, sy: 0.85 + more * 0.2, tint: 'spruce' });
      else if (kind < 0.45) pines.push({ ...tree, sx: 0.9, sy: 0.8 + more * 0.2, tint: 'pine' });
      else if (kind < 0.58) birches.push({ ...tree, scale: tree.scale * 0.9 });
      else rounds.push({ ...tree, tint: more < 0.55 ? 'green' : more < 0.8 ? 'beech' : 'yellow' });
    }
  }
  const leaves = foliageMaterial('boughs');
  addConifers(
    scatter,
    pines.map(tree => ({ matrix: placed(tree, 0.2), color: tinted(tree.tint), pine: tree.tint === 'pine' })),
    leaves,
  );
  scatter.add({
    ...inThreeShapes(roundTreeGeometry),
    material: leaves,
    items: rounds.map(tree => ({ matrix: placed(tree, 0.2), color: tinted(tree.tint) })),
  });
  scatter.add({
    ...inThreeShapes(birchGeometry),
    material: leaves,
    items: birches.map(tree => ({ matrix: placed(tree, 0.2), color: tinted(landRandom() < 0.3 ? 'yellow' : 'birch') })),
  });
}

/**
 * Split-rail fence around the valley, and round the Lofoten coast wherever that is on land, and
 * low posts beside the trail.
 */
function buildFences(scene, scatter) {
  const rings = [
    // Open where the lakeland lies beyond it, and where the rock town's road and the foothills' go
    // out through the mountains to them, whose own fences take over there. Either side of that the
    // ground climbs into the valley's mountains, so the fence stays.
    {
      x: 0,
      z: 0,
      radius: VALLEY_RADIUS + 1.8,
      kept: (x, z) =>
        !inLakeland(x, z, -4) &&
        !(inRocktown(x, z, -4) && ROCKTOWN.road.isNear(x, z, 170)) &&
        !(inFoothills(x, z, -4) && FOOTHILLS.road.isNear(x, z, 170)) &&
        !(inMountains(x, z, -4) && NORTH.road.isNear(x, z, 60)) &&
        !(inForest(x, z, -4) && FOREST.road.isNear(x, z, 170)) &&
        !(inHarbour(x, z, -4) && HARBOUR.road.isNear(x, z, 170)) &&
        !(inGorge(x, z, -4) && GORGE.road.isNear(x, z, 60)) &&
        !(inNewtown(x, z, -4) && NEWTOWN.road.isNear(x, z, 60)),
    },
    ...[LAKELAND, ROCKTOWN, FOOTHILLS].map(land => ({
      x: land.x,
      z: land.z,
      radius: land.radius + 1.8,
      // The rock town's is open where the road goes out through the hills to the ice harbour.
      kept: (x, z) => Math.hypot(x, z) > VALLEY_RADIUS + 4 && FROZENSEA.outSouth(x, z) > 1,
    })),
    // The forest's, round its rounded square, but not inside the valley's own.
    {
      length: FOREST.fenceLength(1.8),
      point: t => {
        const { x, z } = FOREST.fenceAt(t, 1.8);
        return [x, z];
      },
      kept: (x, z) => Math.hypot(x, z) > VALLEY_RADIUS + 4,
    },
    // The gorge's, round its capsule, but not inside the valley's own nor across the neck where its
    // road comes in.
    {
      length: GORGE.fenceLength(1.8),
      point: t => {
        const { x, z } = GORGE.fenceAt(t, 1.8);
        return [x, z];
      },
      kept: (x, z) => Math.hypot(x, z) > VALLEY_RADIUS + 4 && !GORGE.road.isNear(x, z, 24),
    },
    // And up both sides of the neck its road comes in by, from the valley's fence to its own.
    {
      outline: [1, -1].flatMap(side => {
        const { road, neck } = GORGE;
        const steps = Math.ceil((neck.to - neck.from + 20) / 5);
        return Array.from({ length: steps + 1 }, (_, k) => {
          const t = side > 0 ? k / steps : 1 - k / steps;
          const p = road.offset(lerp(neck.from - 20, neck.to, t), side * (neck.width + 1.8));
          return [p.x, p.z];
        });
      }),
      kept: (x, z) =>
        Math.hypot(x, z) > VALLEY_RADIUS + 4 && GORGE.outside(x, z) > 1.8 && !GORGE.road.isNear(x, z, GORGE.neck.width),
    },
    // The new town's, round its rounded square, but not across the neck its road comes up by.
    {
      outline: NEWTOWN.outline(1.8),
      // Nor across the beach's road, which leaves by the far corner.
      kept: (x, z) =>
        Math.hypot(x, z) > VALLEY_RADIUS + 4 &&
        !NEWTOWN.road.isNear(x, z, NEWTOWN.neck.width + 1) &&
        !BEACH.road.isNear(x, z, BEACH.neck.width + 1),
    },
    // And up both sides of the neck, from the valley's fence to its own.
    {
      outline: [1, -1].flatMap(side => {
        const { road, neck } = NEWTOWN;
        const steps = Math.ceil((neck.to - neck.from + 20) / 5);
        return Array.from({ length: steps + 1 }, (_, k) => {
          const t = side > 0 ? k / steps : 1 - k / steps;
          const p = road.offset(lerp(neck.from - 20, neck.to, t), side * (neck.width + 1.8));
          return [p.x, p.z];
        });
      }),
      kept: (x, z) =>
        Math.hypot(x, z) > VALLEY_RADIUS + 4 &&
        NEWTOWN.outside(x, z) > 1.8 &&
        !NEWTOWN.road.isNear(x, z, NEWTOWN.neck.width),
    },
    // Not across the water, where nothing can be driven in any case.
    {
      x: LOFOTEN.x,
      z: LOFOTEN.z,
      radius: LOFOTEN.radius + 1.8,
      kept: (x, z) => !inFjord(x, z, 14) && terrainHeight(x, z) > FJORD.level + 0.2,
    },
    // Round the harbour where its fence runs over land, out of the valley's ring: up the mountains
    // and across the north end of the shipyard. Out over the sea it is left out, and so is the
    // island's, which is all over the sea.
    {
      outline: HARBOUR.outline,
      kept: (x, z) => Math.hypot(x, z) > VALLEY_RADIUS + 4 && terrainHeight(x, z) > SEA.level + 0.6,
    },
    // The ice harbour's, up its cove to the rock town's own, and the northern shore's, but not out on
    // the ice, where a ridge of it goes round, nor along the foot of the glacier.
    {
      outline: FROZENSEA.south.outline,
      kept: (x, z) => !inRocktown(x, z, -1.8) && x < FROZENSEA.south.x - 2,
    },
    {
      outline: FROZENSEA.north.outline,
      kept: (x, z) =>
        terrainHeight(x, z) > FROZENSEA.quay - 0.4 && FROZENSEA.offIce(x, z) > 4 && FROZENSEA.glacierOut(x, z) > 9,
    },
  ];
  /** Points every 6 m or so round a ring, along its `point(t)` or round its outline where it has one. */
  const around = ring => {
    if (ring.point) {
      const count = Math.ceil(ring.length / 6);
      return Array.from({ length: count }, (_, i) => ring.point(i / count));
    }
    if (!ring.outline) {
      const count = Math.ceil((2 * Math.PI * ring.radius) / 6);
      return Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2;
        return [ring.x + Math.sin(angle) * ring.radius, ring.z + Math.cos(angle) * ring.radius];
      });
    }
    return ring.outline.flatMap(([x, z], i) => {
      const [nx, nz] = ring.outline[(i + 1) % ring.outline.length];
      const count = Math.max(1, Math.round(Math.hypot(nx - x, nz - z) / 6));
      return Array.from({ length: count }, (_, k) => [lerp(x, nx, k / count), lerp(z, nz, k / count)]);
    });
  };
  const posts = [];
  const rails = [];
  const dummy = new THREE.Object3D();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (const ring of rings) {
    // Open wherever a road to a far land goes out through one, and fenced either side by itself (see farways.js).
    const open = (x, z) => FAR_LANDS.some(({ road, neck }) => road.isNear(x, z, neck.width + 1.8));
    const points = around(ring).map(([x, z]) => {
      return { x, z, y: terrainHeight(x, z), on: ring.kept(x, z) && !open(x, z) };
    });
    const count = points.length;
    points.forEach((p, i) => {
      const next = points[(i + 1) % count];
      if (!p.on) return;
      dummy.position.set(p.x, p.y + 0.55, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.push({ matrix: dummy.matrix.clone() });
      if (!next.on) return;
      for (const height of [0.65, 1.3]) {
        a.set(p.x, p.y + height, p.z);
        b.set(next.x, next.y + height, next.z);
        dummy.position.copy(a).add(b).multiplyScalar(0.5);
        dummy.lookAt(b);
        dummy.scale.set(1, 1, a.distanceTo(b));
        dummy.updateMatrix();
        rails.push({ matrix: dummy.matrix.clone() });
      }
    });
  }
  // The mountains' fence, round their capsule of land and up both sides of the neck their road
  // comes in by, open where the one meets the other, and across the neck's top end where that
  // is out past the capsule.
  {
    const { road, neck, local, outside, at } = NORTH;
    const lines = [];
    const round = [];
    // Along the north side, round the east end, back along the south side and round the west end.
    for (let c = -NORTH.half; c <= NORTH.half; c += 6) round.push(at(NORTH.radius + 1.8, c));
    for (let k = 1; k < 120; k++) {
      const angle = (k / 120) * Math.PI;
      round.push(at(Math.cos(angle) * (NORTH.radius + 1.8), NORTH.half + Math.sin(angle) * (NORTH.radius + 1.8)));
    }
    for (let c = NORTH.half; c >= -NORTH.half; c -= 6) round.push(at(-NORTH.radius - 1.8, c));
    for (let k = 1; k < 120; k++) {
      const angle = Math.PI + (k / 120) * Math.PI;
      round.push(at(Math.cos(angle) * (NORTH.radius + 1.8), -NORTH.half + Math.sin(angle) * (NORTH.radius + 1.8)));
    }
    round.push(round[0]);
    const inNeck = ([x, z]) => {
      const { s, distance } = road.nearest(x, z);
      return s > neck.from - 20 && s < neck.to && distance < neck.width + 2;
    };
    lines.push(round.map(([x, z]) => ({ x, z, on: !inNeck([x, z]) })));
    for (const side of [-1, 1]) {
      const line = [];
      const steps = Math.ceil((neck.to - neck.from + 20) / 5);
      for (let k = 0; k <= steps; k++) {
        const p = road.offset(lerp(neck.from - 20, neck.to, k / steps), side * (neck.width + 1.8));
        const { a, c } = local(p.x, p.z);
        line.push({ x: p.x, z: p.z, on: Math.hypot(p.x, p.z) > VALLEY_RADIUS + 1 && outside(a, c) > 0 });
      }
      // Across the top end, in to the capsule's fence.
      for (let d = neck.width - 1.2; d > 0; d -= 3) {
        const p = road.offset(neck.to, side * d);
        const { a, c } = local(p.x, p.z);
        if (outside(a, c) < 1.8) break;
        line.push({ x: p.x, z: p.z, on: true });
      }
      lines.push(line);
    }
    for (const line of lines) {
      line.forEach((p, i) => {
        const next = line[i + 1];
        if (!p.on) return;
        p.y ??= terrainHeight(p.x, p.z);
        dummy.position.set(p.x, p.y + 0.55, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        posts.push({ matrix: dummy.matrix.clone() });
        if (!next?.on) return;
        next.y ??= terrainHeight(next.x, next.z);
        for (const height of [0.65, 1.3]) {
          a.set(p.x, p.y + height, p.z);
          b.set(next.x, next.y + height, next.z);
          dummy.position.copy(a).add(b).multiplyScalar(0.5);
          dummy.lookAt(b);
          dummy.scale.set(1, 1, a.distanceTo(b));
          dummy.updateMatrix();
          rails.push({ matrix: dummy.matrix.clone() });
        }
      });
    }
  }
  const wood = '#8d886b';
  const post = new PartsBuilder().box(0.24, 2.2, 0.24, wood).geometry();
  const rail = new PartsBuilder().box(0.14, 0.15, 1, wood).geometry();
  scatter.add({ geometry: post, far: post, range: FENCE_RANGE, items: posts });
  scatter.add({ geometry: rail, far: rail, range: FENCE_RANGE, items: rails });

  const trailPosts = new PartsBuilder();
  for (const { x, z, i } of trailPostSpots()) {
    const y = terrainHeight(x, z);
    trailPosts.box(0.22, 1.5, 0.22, '#a3956f', { x, y: y + 0.35, z, ry: i });
  }
  scene.add(trailPosts.mesh());

  // White marker posts with a black band along the paved roads, on alternate sides.
  const markers = new PartsBuilder();
  for (const path of [RING_ROAD, ...LINKS.map(link => link.path)]) {
    for (let s = 20, i = 0; s < path.length - 20; s += 24, i++) {
      const side = i % 2 ? 1 : -1;
      const p = path.offset(s, side * (ROAD_HALF_WIDTH + 1.2));
      if (onAirfield(p.x, p.z, 4) || ROAD.isNear(p.x, p.z, ROAD_HALF_WIDTH + 3)) continue;
      if (PAVED_JOINS.some(join => Math.hypot(join.x - p.x, join.z - p.z) < 14)) continue;
      const y = terrainHeight(p.x, p.z);
      const yaw = Math.atan2(p.dx, p.dz);
      markers.box(0.16, 1.1, 0.12, '#f2f0e8', { x: p.x, y: y + 0.45, z: p.z, ry: yaw });
      markers.box(0.17, 0.22, 0.13, '#2c302d', { x: p.x, y: y + 0.85, z: p.z, ry: yaw });
    }
  }
  scene.add(markers.mesh());
}

/** Where the link roads, the new road and the road into the mountain tunnel meet the ring. */
const PAVED_JOINS = [
  ...LINKS.map(link => link.path.at(link.path.length)),
  ROADWORKS.path.at(0),
  ...VALLAVIK.arms.map(arm => arm.join),
];

export const ASPHALT = '#7d7f79';

/**
 * Lays a long road in pieces about 300 m long, so the pieces out of view are skipped:
 * `lay(outside)` is called for each, with `outside(s)` true away from that piece.
 */
function inPieces(path, lay) {
  for (const outside of piecesOf(path)) lay(outside);
}

/** The pieces inPieces lays a road in, each as its `outside(s)`. */
function piecesOf(path) {
  const pieces = Math.max(1, Math.round(path.length / 300));
  return Array.from({ length: pieces }, (_, k) => {
    const from = (k / pieces) * path.length;
    const to = ((k + 1) / pieces) * path.length + 1.5;
    return s => s < from || s > to;
  });
}

/** The paved roads: grey asphalt with a dashed white line down the middle. */
function buildPavedRoads(scene) {
  const dashes = s => s % 9 > 4.5;
  inPieces(RING_ROAD, outside => {
    const asphalt = ribbonGeometry(RING_ROAD, ROAD_HALF_WIDTH, ASPHALT, { lift: 0.07, skip: outside });
    // A few centimetres above the asphalt, or the two flicker against each other far off.
    const line = ribbonGeometry(RING_ROAD, 0.1, '#eeece2', {
      lift: 0.1,
      across: 1,
      skip: s => outside(s) || dashes(s),
    });
    scene.add(ribbonMesh(mergeGeometries([asphalt, line])));
  });
  for (const { path } of LINKS) {
    // Each one stops at the edge of the trail, and tucks under the ring where it joins it.
    const between = s => s < ROAD_HALF_WIDTH || s > path.length - 3;
    const meets = [{ road: ROAD, half: ROAD_HALF_WIDTH }];
    scene.add(ribbon(path, ROAD_HALF_WIDTH, ASPHALT, { lift: 0.06, across: 8, meets, skip: s => s > path.length - 3 }));
    scene.add(
      ribbon(path, 0.1, '#eeece2', {
        lift: 0.1,
        across: 1,
        skip: s => between(s) || s > path.length - 6 || dashes(s),
      }),
    );
  }
  // The roads into the mountain tunnel leave from under the roads they join, and stop just inside
  // its portals: the floor in there is the tunnel's own (see landmarks/vallavik.js).
  for (const { path, portalS, road } of VALLAVIK.arms) {
    const inside = s => s > portalS + 1.5;
    // Off a gravel road, the asphalt starts at that road's edge and leaves its gravel whole.
    const meets = road === RING_ROAD ? [] : [{ road, half: GRAVEL_HALF_WIDTH }];
    const parts = [
      ribbonGeometry(path, ROAD_HALF_WIDTH, ASPHALT, { lift: 0.05, across: 8, meets, skip: s => s > portalS - 4 }),
      // The asphalt widens to the width of the bore over the last few metres to the portal.
      ribbonGeometry(path, VALLAVIK.bore.radius - 0.05, ASPHALT, {
        lift: 0.045,
        skip: s => s < portalS - 6 || inside(s),
      }),
      ribbonGeometry(path, 0.1, '#eeece2', {
        lift: 0.09,
        across: 1,
        skip: s => s < ROAD_HALF_WIDTH + 4 || s > portalS - 1 || dashes(s),
      }),
    ];
    scene.add(ribbonMesh(mergeGeometries(parts)));
  }
  // The foothills' village street, from the square out to where the road round the basin begins.
  scene.add(ribbon(FOOTHILLS.street, ROAD_HALF_WIDTH, ASPHALT, { lift: 0.06, across: 8 }));
  // The harbour's road in from the outer road, as far as the valley's ground goes (see harbourRoads),
  // and in the same mesh the new town's, as far as the mouth of its neck, the town drawing the rest
  // (see newtownRoadGeometry).
  scene.add(
    ribbonMesh(
      mergeGeometries([
        harbourRoadGeometry(s => s > HARBOUR_ROAD_SPLIT),
        newtownRoadGeometry(s => s > NEWTOWN_ROAD_SPLIT),
      ]),
    ),
  );
}

/** Where along the new town's road the valley stops drawing it and the town takes over: at one of its own points, at the mouth of the neck. */
export const NEWTOWN_ROAD_SPLIT = NEWTOWN.road.samples.findLast(sample => sample.s <= NEWTOWN.neck.from).s;

/** The new town's road, asphalt with a line down its middle, but where `skip(s)`. */
export function newtownRoadGeometry(skip) {
  const { road } = NEWTOWN;
  const dashes = s => s % 9 > 4.5;
  const meets = [
    { road: OUTER_ROAD, half: GRAVEL_HALF_WIDTH },
    { road: NEWTOWN.ring, half: ROAD_HALF_WIDTH, end: true },
  ];
  const asphalt = ribbonGeometry(road, ROAD_HALF_WIDTH, ASPHALT, { lift: 0.07, across: 8, meets, skip });
  const line = ribbonGeometry(road, 0.1, '#eeece2', {
    lift: 0.1,
    across: 1,
    skip: s => skip(s) || s < GRAVEL_HALF_WIDTH + 4 || s > road.length - 20 || dashes(s),
  });
  return mergeGeometries([asphalt, line]);
}

/**
 * Where along the harbour's road the valley's ground ends and the harbour's begins, a little way
 * on down from the top of the pass: the valley draws the road as far as here, the harbour from here
 * on, with the rest of its roads (see harbourRoads). At one of the road's own points, which both
 * draw, so there is no gap between them; and short of where the valley's roads are merged into the
 * next square (see mergeByArea), so that the valley's part adds no mesh of its own there.
 */
const HARBOUR_ROAD_SPLIT = HARBOUR.road.samples.findLast(sample => sample.x <= 955).s;

/** The harbour's road, asphalt with a line down its middle, but where `skip(s)`. */
function harbourRoadGeometry(skip) {
  const { road } = HARBOUR;
  const dashes = s => s % 9 > 4.5;
  const meets = [{ road: OUTER_ROAD, half: GRAVEL_HALF_WIDTH }];
  const asphalt = ribbonGeometry(road, ROAD_HALF_WIDTH, ASPHALT, { lift: 0.07, across: 8, meets, skip });
  const line = ribbonGeometry(road, 0.1, '#eeece2', {
    lift: 0.1,
    across: 1,
    skip: s => skip(s) || s < GRAVEL_HALF_WIDTH + 4 || s > road.length - 6 || dashes(s),
  });
  return mergeGeometries([asphalt, line]);
}

/**
 * The harbour's roads on its own ground, in one mesh: its road on down from where the valley's
 * ground ends, its street, the road along the back of the quays and out along the breakwater,
 * which tuck under it, and its track. They are drawn with the harbour, so only where it can be
 * seen (see buildHarbour).
 */
export const harbourRoads = () => runToEnd(harbourRoadSlices());

/** The same, yielding after each road so the game can build them a slice at a time (see core/slices.js). */
export function* harbourRoadSlices() {
  const { road, street, quayside, breakwater } = HARBOUR;
  const geometries = [harbourRoadGeometry(s => s < HARBOUR_ROAD_SPLIT)];
  yield 'road';
  for (const track of TRACKS) if (track.laid === 'harbour') geometries.push(...trackGeometries(track));
  yield 'track';
  for (const path of [street, quayside, breakwater]) {
    const meets = [{ road, half: ROAD_HALF_WIDTH }];
    geometries.push(ribbonGeometry(path, ROAD_HALF_WIDTH, ASPHALT, { lift: 0.06, across: 8, meets }));
    yield 'roads';
  }
  return ribbonMesh(mergeGeometries(geometries));
}

/** A track's strips: two ruts, or one worn strip. */
export function trackGeometries(track) {
  // Tracks that leave a paved or gravel road start at its edge.
  const paved = s => {
    const p = track.path.at(s);
    return (
      onPaved(p.x, p.z, ROAD_HALF_WIDTH + 0.4) ||
      onGravel(p.x, p.z, GRAVEL_HALF_WIDTH + 0.2) ||
      onBridgeDeck(track.path, s)
    );
  };
  // A rut is two hands wide: two strips across it follow the ground as well as four did. None
  // underground, where the mine has a floor of its own.
  if (track.ruts) {
    const skip = s => paved(s) || insideMountainMine(track.path.at(s).x, track.path.at(s).z) !== null;
    return [-0.85, 0.85].map(offset =>
      ribbonGeometry(track.path, 0.32, '#b3a078', { lift: 0.05, offset, across: 2, skip }),
    );
  }
  return [ribbonGeometry(track.path, 0.8, '#cdbf96', { lift: 0.05, skip: paved })];
}

/** The gravel roads in the outlands: pale gravel worn darker in two wheel tracks. */
function buildGravelRoads(scene) {
  // The island's are drawn with it, only where it can be seen (see buildIsland).
  // The new town's gravel streets are drawn with the town (see landmarks/newtown.js), and the road to
  // the ice harbour with that.
  for (const path of GRAVEL) {
    if (ISLAND_ROADS.includes(path) || NEWTOWN.gravel.includes(path) || path === FROZENSEA.south.road) continue;
    // The beach's road and tracks are drawn with it too (see landmarks/beachshore.js).
    if (path !== BEACH.road) scene.add(...gravelRoad(path));
  }
}

/** The island's gravel roads. */
const ISLAND_ROADS = [ISLAND.loop, ISLAND.townStreet, ISLAND.quayRoad];

/** A gravel road, in pieces of about 300 m, each one mesh. */
export const gravelRoad = path => runToEnd(gravelRoadSlices(path));

/** The same, yielding after each piece so it can be built a slice at a time (see core/slices.js). */
export function* gravelRoadSlices(path) {
  const meshes = [];
  // The roads out from the ring start at its edge, and the ends of the others meet the outer road
  // along its edge. Whichever road is at an end of one is the one it meets.
  const meets = [];
  if (!path.closed) {
    for (const end of [false, true]) {
      const point = path.at(end ? path.length : 0);
      const parents = [
        ...PAVED.map(road => ({ road, half: ROAD_HALF_WIDTH, tuck: 0.3 })),
        ...GRAVEL.filter(road => road !== path).map(road => ({ road, half: GRAVEL_HALF_WIDTH, tuck: 0.04 })),
      ];
      const parent = parents.find(({ road, half }) => road.isNear(point.x, point.z, half + 0.5));
      if (parent) meets.push({ ...parent, end });
    }
  }
  const off = s => {
    const p = path.at(s);
    // Near an end that meets a road the gravel is laid up to that road's edge instead (see meets).
    const inner = path.closed || (s > 30 && s < path.length - 30);
    return (inner && onPaved(p.x, p.z, ROAD_HALF_WIDTH + 0.4)) || onBridgeDeck(path, s);
  };
  for (const outside of piecesOf(path)) {
    const skip = s => outside(s) || off(s);
    const gravel = ribbonGeometry(path, GRAVEL_HALF_WIDTH, '#bdae8b', { lift: 0.06, across: 8, meets, skip });
    const tracks = [-1.15, 1.15].map(offset =>
      ribbonGeometry(path, 0.4, '#a69676', { lift: 0.075, offset, across: 1, meets, skip }),
    );
    meshes.push(ribbonMesh(mergeGeometries([gravel, ...tracks])));
    yield 'gravel';
  }
  return meshes;
}

/**
 * Freezes in place what has been added to `scene`, frozen already, since `count` of its parts were
 * there, and gives its meshes their materials of their own kind (see separateMeshKinds).
 */
function settle(scene, count) {
  for (const object of scene.children.slice(count)) {
    object.traverse(part => {
      part.updateMatrix();
      part.matrixAutoUpdate = false;
    });
    object.updateMatrixWorld(true);
    separateMeshKinds(object);
  }
}

/** True for the obstacles of the valley's scenery that are kept: none where something else takes the ground. */
function keptInValley(o) {
  if (o.x !== undefined) return grows(o.x, o.z);
  const [x, z] = [(o.ax + o.bx) / 2, (o.az + o.bz) / 2];
  if (lakelandTakes(x, z) || rocktownTakes(x, z) || foothillsTakes(x, z) || tunnelTakes(x, z)) return false;
  if (mountainsTakes(x, z) || forestTakes(x, z) || eastTook(x, z) || gorgeTakes(x, z)) return false;
  if (newtownTakes(x, z) || beachTakes(x, z)) return false;
  return !desertTakes(x, z) && !inOrchard(x, z) && !inDiscovery(x, z);
}

function* scenerySlices(parent, later = null) {
  // None of it ever moves, so it is kept together and frozen in place.
  const scene = new THREE.Group();
  scene.name = 'scenery';
  const obstacles = [];
  const ground = createGround(groundColors());
  // The ground's old share of the shared numbers is skipped (see LEGACY_GROUND_DRAWS).
  random.skip(LEGACY_GROUND_DRAWS);
  scene.add(ground.group);
  yield 'ground';
  scene.add(ribbon(ROAD, ROAD_HALF_WIDTH, '#cfc29c', { skip: onBridge }));
  scene.add(ribbon(CAMP_TRAIL, 2.1, '#c7b994', { lift: 0.05 }));
  buildPavedRoads(scene);
  yield 'paved';
  buildGravelRoads(scene);
  // The harbour's, the island's and the frozen sea's tracks are drawn with them, only where they can be
  // seen (see harbourRoads and buildIsland, and landmarks/frozensea.js).
  for (const track of TRACKS) {
    if (['harbour', 'island', 'frozensea', 'beach'].includes(track.laid)) continue;
    for (const geometry of trackGeometries(track)) scene.add(ribbonMesh(geometry));
  }
  // Concrete driveways out to the road, a little under the road where they meet it.
  for (const { path, halfWidth } of DRIVEWAYS) scene.add(ribbon(path, halfWidth, '#b9b6ab', { lift: 0.045 }));
  yield 'tracks';
  const water = buildWater(scene);
  yield 'roads';
  // What would grow in the crop fields, or in the desert, is left out as it is added rather than
  // where it is placed, so that leaving it out doesn't move everything placed after it.
  const everything = createScatter(scene);
  const growing = keeps => ({
    ...everything,
    add: kind => {
      const items = kind.items.filter(({ matrix: m }) => keeps(m.elements[12], m.elements[14]));
      // The stones that are left are in the height field, for the tyres to ride over.
      if (kind.stones) for (const { matrix, shape } of items) placeBoulder(kind.geometry[shape], matrix.elements);
      everything.add({ ...kind, items });
    },
  });
  // What the valley places is left out of the lakeland too, which has stones along its beck and
  // scenery of its own.
  const scatter = growing(grows);
  const own = growing(growsAnywhere);
  // Where the rock town's and the lakeland's mountains come down to the harbour and the sea, theirs
  // grow instead, or nothing does (see eastTook).
  const beside = growing((x, z) => growsAnywhere(x, z) && !eastTook(x, z));
  const ownObstacles = [];
  buildTrees(scatter, obstacles);
  yield 'trees';
  buildRocks(scatter, obstacles);
  buildBrookStones(scene);
  buildTrackRocks(scatter);
  buildRoughRocks(scatter, obstacles);
  // The crags are set clear of the trees and rocks placed so far, and of every way (see crags.js).
  const crags = placeCrags(everything, obstacles);
  buildRiverStones(own, ownObstacles);
  yield 'rocks';
  buildGroundCover(scatter);
  yield 'litter';
  addLongGrass(everything);
  yield 'cover';
  /**
   * Builds a land's scenery, which `build(list)` puts the obstacles of in `list`: now, or, given
   * `later`, once the game is under way, keeping the obstacles that `keep` keeps. The lands lie
   * far from the start (see FAR in later.js).
   */
  const far = (name, { x, z, radius, beyond }, list, keep, build) => {
    if (!later) {
      const made = build(list);
      return inSlices(made) ? runToEnd(made) : made;
    }
    later.add({
      name,
      x,
      z,
      radius,
      beyond,
      near: NEAR,
      // A land's scenery may be built in slices (see core/slices.js), a few at a time once the game is under way.
      *build() {
        const [count, added] = [scene.children.length, []];
        const made = build(added);
        if (inSlices(made)) yield* made;
        yield name;
        settle(scene, count);
        return { obstacles: added.filter(keep) };
      },
    });
  };
  const anywhere = o => growsAnywhere(o.x, o.z);
  far('coast', LOFOTEN, obstacles, keptInValley, list => buildCoastScenery(scatter, list));
  far('lakeland', LAKELAND, ownObstacles, anywhere, list => buildLakelandScenery(beside, list));
  // The rock town's trees can be made out from the start, on the ridge beyond the valley, so they are
  // there from the first frame.
  buildRocktownScenery(beside, ownObstacles);
  far('foothills', FOOTHILLS, ownObstacles, anywhere, list => buildFoothillsScenery(own, list));
  const { x: mx, z: mz, half, radius } = NORTH;
  const mountainsReach = {
    x: mx,
    z: mz,
    radius: half + radius,
    beyond: (x, z) => {
      const { a, c } = NORTH.local(x, z);
      return NORTH.outside(a, c);
    },
  };
  far('mountains', mountainsReach, ownObstacles, anywhere, list => buildMountainsScenery(own, list));
  // The forest is long and narrow, so how far off it is goes by its own outline.
  const forestReach = { x: FOREST.x, z: FOREST.z, radius: Math.hypot(...FOREST.half), beyond: FOREST.outside };
  far('forest', forestReach, ownObstacles, anywhere, list => buildForestScenery(own, list));
  // The gorge's goes by its own outline too.
  const gorgeReach = { x: GORGE.x, z: GORGE.z, radius: GORGE.half + GORGE.radius, beyond: GORGE.outside };
  far('gorge', gorgeReach, ownObstacles, anywhere, list => buildGorgeScenery(own, list));
  // The new town's woods on the mountains round it go by its own outline as well.
  const newtownReach = { x: NEWTOWN.x, z: NEWTOWN.z, radius: NEWTOWN.half * 1.42, beyond: NEWTOWN.outside };
  far('newtown', newtownReach, ownObstacles, anywhere, () => buildNewtownScenery(own));
  // The beach's wood, its dunes' grass and what the sea has left on its sand.
  far('beach', BEACH_REACH, ownObstacles, anywhere, list => buildBeachScenery(own, list, oldPineGeometry));
  // The harbour's lies in a box on the coast, beyond the valley's mountains.
  const [hx0, hx1, hz0, hz1] = HARBOUR_SCENERY;
  const harbourReach = {
    x: (hx0 + hx1) / 2,
    z: (hz0 + hz1) / 2,
    radius: Math.hypot(hx1 - hx0, hz1 - hz0) / 2,
    beyond: (x, z) => Math.hypot(Math.max(hx0 - x, 0, x - hx1), Math.max(hz0 - z, 0, z - hz1)),
  };
  far('harbour', harbourReach, ownObstacles, anywhere, list => buildHarbourScenery(own, list));
  yield 'lands';
  // The valley's grass, and the lakeland's, the rock town's and the foothills', which lie beyond the
  // square the valley's covers (and, given `later`, are grown once the game is under way).
  const meadows = [];
  const grown = [];
  for (const [area, land] of [
    [GRASS_AREA, null],
    [LAKELAND_GRASS_AREA, LAKELAND],
    [ROCKTOWN_GRASS_AREA, ROCKTOWN],
    [FOOTHILLS_GRASS_AREA, FOOTHILLS],
  ]) {
    const grow = () => createGrass({ ground: ground.texture, colors: ground.colors, ...grassMask(area) });
    if (later && land) {
      // Its grass grows only inside the land's fence.
      later.add({
        name: `meadow ${area.x0} ${area.z0}`,
        x: land.x,
        z: land.z,
        radius: land.radius,
        near: NEAR,
        build() {
          const meadow = grow();
          const count = scene.children.length;
          scene.add(meadow.group);
          meadow.eachTile((x, z, half) => growsTall(x, z, half));
          settle(scene, count);
          meadows.push(meadow);
        },
      });
      continue;
    }
    meadows.push(grow());
    grown.push(meadows.at(-1));
    yield 'meadow';
  }
  const grass = {
    ...meadows[0],
    getState: () => meadows.map(meadow => meadow.getState()),
    amountAt: (x, z) => Math.max(...meadows.map(meadow => meadow.amountAt(x, z))),
    update: camera => meadows.forEach(meadow => meadow.update(camera)),
  };
  for (const meadow of grown) {
    scene.add(meadow.group);
    // Wherever it grows, a car driving through lays it over.
    meadow.eachTile((x, z, half) => growsTall(x, z, half));
  }
  yield 'meadows';
  buildPeaks(scene);
  // The far ranges stand beyond all the ground there is (see ranges.js).
  const ranges = buildRanges(scene);
  // The fences run on over the banks of the roads to the far lands, where nothing grows.
  buildFences(
    scene,
    growing((x, z) => growsAnywhere(x, z) || cutForFarRoad(x, z)),
  );
  yield 'fences';
  // The logs' obstacles are left out with them, by their middles.
  const kept = obstacles.filter(keptInValley);
  kept.push(...ownObstacles.filter(anywhere));
  kept.push(...buildDesertScenery(everything));
  // The roads, tracks and paths, merged by area: from up high, a view takes in dozens of them.
  mergeByArea(scene, RIBBON, RIBBON_CELL);
  const ribbons = scene.children.filter(mesh => mesh.material === RIBBON).map(ribbonReach);
  freeze(scene);
  parent.add(scene);
  return {
    obstacles: kept,
    grass,
    /** Where the crags stand (see placeCrags in crags.js). */
    crags,
    /** `camera` is the camera, and `sun` the light whose shadows are drawn (if any). */
    update(dt, camera, sun) {
      const eye = camera.position;
      SWAY.time.value += dt;
      lookOverHills(eye);
      water.update(dt, eye);
      ground.update(eye);
      scatter.update(eye, sun, camera);
      ranges.update();
      // The roads and tracks behind the hills or lost in the haze are left out, as the ground is.
      if (haze.fresh) {
        for (const { mesh, x0, z0, x1, z1, lift } of ribbons)
          mesh.visible = !lostInHaze(mesh.geometry.boundingSphere) && !groundBehindHills(x0, z0, x1, z1, lift);
      }
      grass.update(camera);
    },
  };
}

/** Builds the scenery all at once, as the tests and the tools want it; given `later`, as buildSceneryInSlices does. */
export const buildScenery = (parent, later = null) => runToEnd(scenerySlices(parent, later));

/**
 * Builds the scenery a slice at a time, waiting for `between(name)` after each. Given `later` (see
 * later.js), the lands beyond the valley are left in it, to be built once the game is under way.
 */
export const buildSceneryInSlices = (parent, between, later = null) =>
  runInSlices(scenerySlices(parent, later), between);
