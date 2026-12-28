// A snow plough on the outer road through the winter. An orange lorry with a blade on its front and
// a sander behind drives the road from one end of the snow to the other and back, its amber beacon
// flashing slowly, and turns round across the road at each end. The blade pushes the snow to the
// right of the way it is going, and it settles into a low ridge along that verge that sinks away
// again over a couple of minutes. It drives in its lane as the other travellers do, waits for the
// car and for them, and never pushes anything.
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/math.js';
import { turnWheel } from '../../core/standing.js';
import { createSteering, steer } from '../../core/steering.js';
import { chassisPose, layoutOf } from '../../core/suspension.js';
import { BRIDGES, GRAVEL_HALF_WIDTH, OUTER_ROAD, SNOW_PLOUGH } from '../layout.js';
import { headingOf } from '../path.js';
import { drivingHeight, terrainHeight } from '../terrain.js';
import { fileOf, satinMaterial } from '../../vehicles/modelled.js';
import { PartsBuilder, flatMaterial } from '../build.js';
import { drawModel, meshesOf } from './onemodel.js';
import { axlesOf, together } from './workvehicles.js';

const ORANGE = '#e0782c';
const DARK = '#3b3f3c';
const RUBBER = '#2c302e';
const GLASS = '#4f6f73';
const STEEL = '#8e918c';
const SNOW = '#f4f6f8';
const SNOW_SHADE = '#cfd8e2';

/** How far from the middle of the road the plough drives: out at the edge, its blade reaching in over the road and out over the verge. */
export const LANE = 5;
/** And over a bridge, where it comes in between the rails, and in how many metres it does so. */
const ON_BRIDGE = 2;
const EASE = 22;
/** How fast it ploughs, which is slower than the car on cruise. */
const CRUISE = 4.2;
/** How much room it leaves between its blade and whatever it is waiting behind. */
const FOLLOW_GAP = 5;
/** How far ahead of the middle of the lorry the blade reaches, and how far behind it the tail. */
const BLADE = 5.9;
/** The turn at each end: half a circle from the one lane to the other, how fast it goes round, and how fast it backs out of it. */
const TURN_LENGTH = Math.PI * LANE;
const TURNING = 1.9;
const YIELDING = 4;
/** How quickly it picks up speed in the turn, and slows down for the end of its round. */
const [PULL, BRAKE] = [1, 1.2];
/** The car must be further than this from the lorry at the end of its round for it to start turning. */
const CLEAR = 100;
/** How quickly the lorry's springs, and what holds its blade, take up a bump. */
const SPRINGS = 14;
/** How far out from the middle the lorry's back wheels are. */
const OUT = 1.02;
/** Points along the foot of the blade, as [right, z] from the lorry's middle. */
const EDGE = [
  [-1.4, -6.4],
  [-0.4, -6.1],
  [0.5, -5.8],
  [1.4, -5.4],
  [2.1, -4.9],
];
/** Length of the ridge's pieces along the road. */
const PIECE = 2;
/** Seconds for the ridge to settle to its height, then to start sinking and to be gone. */
const SETTLE = 10;
const SINK = [70, 170];
/** The ridge's height, and where its edges lie across the verge, from the edge of the road. */
const RIDGE = 0.26;
const PROFILE = [
  [3, 0],
  [3.5, 0.75],
  [4.2, 1],
  [5, 0],
];
/** Where the bridges are on the outer road, as [from, to] metres along it. */
const SPANS = BRIDGES.filter(bridge => bridge.path === OUTER_ROAD).map(bridge => [
  bridge.s - bridge.length / 2 - 4,
  bridge.s + bridge.length / 2 + 4,
]);

/** How far from the middle of the road the plough drives at `s`. */
function laneAt(s) {
  let away = Infinity;
  for (const [from, to] of SPANS) away = Math.min(away, Math.max(from - s, s - to));
  return ON_BRIDGE + (LANE - ON_BRIDGE) * smoothstep(away, 0, EASE);
}
/** Beyond this many metres from the car the lorry is not drawn, and the round is left where it is. */
const SIGHT = 330;

function wheelPair(parts, radius, width, x) {
  for (const side of [-1, 1]) {
    parts.add(new THREE.CylinderGeometry(radius, radius, width, 10), RUBBER, { x: side * x, rz: Math.PI / 2 });
    parts.add(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width + 0.02, 8), ORANGE, {
      x: side * x,
      rz: Math.PI / 2,
    });
  }
  return parts.mesh();
}

/** What the amber beacons are drawn with, which glow and fade slowly together. */
const beaconGlass = () =>
  new THREE.MeshLambertMaterial({ color: '#f2a93a', emissive: '#ffb347', emissiveIntensity: 0 });

/**
 * The lorry where the models could be had: the three-axle lorry in the road service's orange, with
 * the blade on its nose, the spreader on its bed and the lamps on its roof drawn as one with it.
 */
function modelledPlough() {
  const models = ['sixwheeler', 'snowplough', 'spreader', 'lampbar'].map(fileOf);
  if (!models.every(Boolean)) return null;
  const [truck] = models;
  const root = new THREE.Group();
  const axles = axlesOf(truck, { steers: true }).map(({ mesh, ...axle }) => ({ ...axle, spin: mesh }));
  const light = beaconGlass();
  const domes = new PartsBuilder();
  for (const { modelPosition } of models
    .flatMap(found => found.points)
    .filter(({ name }) => name.startsWith('beacon'))) {
    const { x, y, z } = modelPosition;
    domes.add(new THREE.CylinderGeometry(0.05, 0.075, 0.15, 9), '#ffffff', { x, y: y + 0.075, z });
  }
  // The blade floats on the ground ahead of the lorry, with the roll of snow it pushes.
  const [, plough] = models;
  const blade = new THREE.Group();
  blade.name = 'blade';
  const own = new PartsBuilder();
  for (const node of plough.parts) own.add(node.geometry, null, node.modelMatrix);
  blade.add(own.mesh({ material: satinMaterial }));
  const all = together(models, name => name.startsWith('wheel') && name !== 'wheel.spare');
  const drawn = drawModel(
    { ...all, parts: all.parts.filter(node => !plough.parts.includes(node)) },
    {
      paint: node => (/^(far\.)?painted$/.test(node.name) ? ORANGE : null),
      also: [blade, ...axles.map(({ pivot }) => pivot)],
      far: 90,
    },
  );
  root.add(
    drawn,
    // Out of the levels, so that they are seen glowing from as far as the lorry is.
    domes.mesh({ material: light, castShadow: false }),
  );
  return {
    root,
    /** What the check that it moves as it should looks at: all of it near to but the glowing domes on its lamps. */
    parts: meshesOf(drawn.levels[0].object),
    axles,
    blade,
    light,
    radius: axles[0].radius,
    wheelbase: 4.44,
    /** How far behind its middle the point between its back axles is, which never slides sideways. */
    pivot: middleOf(axles),
    /** Circles for collisions, as [right, z, radius] from the middle of the lorry (z is negative ahead), the blade's among them. */
    hits: [
      [0, -3, 1.4],
      [0, -0.9, 1.4],
      [0, 1.3, 1.4],
      [0, 3.1, 1.4],
      [-1.1, -6, 0.9],
      [0, -5.45, 0.9],
      [1.1, -4.9, 0.9],
    ],
  };
}

/** How far behind the lorry's middle the point between the axles that don't steer is. */
function middleOf(axles) {
  const fixed = axles.filter(axle => !axle.steers).map(({ pivot }) => pivot.position.z);
  return fixed.reduce((sum, z) => sum + z, 0) / fixed.length;
}

/** The lorry, facing -Z: its body, the axles that turn and the beacon. */
export function snowPlough() {
  return modelledPlough() ?? ploughInCode();
}

/** The same lorry in plain boxes, where the models could not be had. */
function ploughInCode() {
  const root = new THREE.Group();
  const parts = new PartsBuilder({ bevel: 0.08 });
  parts.box(1.3, 0.5, 7.6, DARK, { y: 1, z: 0.4 }); // chassis
  parts.box(2.5, 1.7, 2, ORANGE, { y: 2.15, z: -2.6 }); // cab
  parts.box(2.52, 0.14, 2.1, '#c96420', { y: 3.05, z: -2.6 });
  parts.box(2.3, 0.75, 0.06, GLASS, { y: 2.55, z: -3.62 }); // windscreen
  for (const x of [-1.27, 1.27]) parts.box(0.06, 0.65, 1.2, GLASS, { x, y: 2.55, z: -2.7 });
  parts.box(2.55, 0.3, 0.4, DARK, { y: 1, z: -3.7 }); // bumper
  for (const x of [-0.9, 0.9]) parts.box(0.34, 0.22, 0.06, '#fff3ce', { x, y: 1.55, z: -3.62 });
  // The sander behind the cab: a hopper that narrows to the spreader at the back.
  parts.box(2.4, 1.1, 3, ORANGE, { y: 2.1, z: 1.5 });
  parts.box(2.2, 0.5, 2.8, '#b8662a', { y: 2.9, z: 1.5 });
  parts.box(2.4, 0.18, 3.1, STEEL, { y: 3.2, z: 1.5 }); // lid
  parts.add(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 10), STEEL, { y: 1.1, z: 3.9 }); // spreader disc
  for (const x of [-1.3, 1.3]) parts.box(0.1, 0.5, 6.4, DARK, { x, y: 0.95, z: 0.3 }); // mudguards
  // The blade on its frame, set at an angle so it throws the snow to the right.
  for (const x of [-0.5, 0.5]) parts.beam({ x, y: 1, z: -3.8 }, { x: x * 2.4, y: 0.95, z: -4.8 }, 0.18, DARK, 0.3);
  const blade = { y: 1.12, z: -4.95, ry: -0.5 };
  parts.box(3.4, 1.15, 0.2, ORANGE, blade);
  parts.box(3.4, 0.22, 0.42, '#c96420', { ...blade, y: 1.8, rx: -0.3 }); // the lip
  parts.box(3.46, 0.14, 0.26, STEEL, { ...blade, y: 0.5 }); // the wearing edge
  // Yellow and dark stripes across the blade, so it is seen coming.
  for (let k = 0; k < 7; k++) {
    const along = (k - 3) * 0.46;
    parts.box(0.46, 0.3, 0.04, k % 2 ? DARK : '#e3b23c', {
      x: along * Math.cos(0.5),
      y: 1.3,
      z: blade.z + along * Math.sin(0.5) - 0.12,
      ry: -0.5,
    });
  }
  // The roll of snow the blade carries along, thickest at the right-hand end where it falls away.
  for (const [k, size] of [
    [-0.8, 0.5],
    [-0.1, 0.62],
    [0.6, 0.78],
    [1.2, 0.9],
  ]) {
    const x = k * 1.3;
    parts.add(new THREE.SphereGeometry(1, 6, 4), k > 0.3 ? SNOW : SNOW_SHADE, {
      x,
      y: 1.5 + size * 0.2,
      z: -5.05 + x * 0.48 + 0.5,
      sx: size * 1.1,
      sy: size * 0.62,
      sz: size * 0.9,
    });
  }
  // Poles with red and white tips at the ends of the blade, which show where it reaches in deep snow.
  for (const end of [-1.5, 1.5]) {
    const z = -4.95 + end * 0.48;
    parts.box(0.06, 1.1, 0.06, DARK, { x: end, y: 2.2, z });
    parts.box(0.08, 0.35, 0.08, '#c8302a', { x: end, y: 2.95, z });
  }
  parts.box(0.5, 0.1, 0.5, DARK, { y: 3.12, z: -2.4 }); // the beacon's base
  root.add(parts.mesh());

  // The wheels turn on their axles: the front pair steer a little, and the two axles behind carry the load.
  const axles = [-2.7, 1.2, 2.55].map((z, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.7, z);
    const spin = wheelPair(new PartsBuilder(), 0.7, 0.48, 1.08);
    pivot.add(spin);
    root.add(pivot);
    return { pivot, spin, steers: i === 0 };
  });

  const light = beaconGlass();
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.3, 8), light);
  beacon.position.set(0, 3.27, -2.4);
  root.add(beacon);
  root.traverse(child => {
    if (child.isMesh) child.castShadow = true;
  });
  return {
    root,
    axles,
    light,
    radius: 0.7,
    wheelbase: 3.9,
    pivot: middleOf(axles),
    /** Circles for collisions, as [right, z, radius] from the middle of the lorry (z is negative ahead), the blade's among them. */
    hits: [
      [0, -3.1, 1.4],
      [0, -0.9, 1.4],
      [0, 1.3, 1.4],
      [0, 3.2, 1.4],
      [-1.1, -4.7, 0.9],
      [0, -4.95, 0.9],
      [1.1, -5.2, 0.9],
    ],
  };
}

/**
 * The ridges of snow along both verges, in pieces `PIECE` metres long: each rises as it is laid
 * and sinks away again. `ages[side][i]` is how long ago a piece was laid, or null where there is none.
 */
function ridges() {
  const { from, to } = SNOW_PLOUGH;
  const count = Math.ceil((to - from) / PIECE);
  const ages = [new Array(count).fill(null), new Array(count).fill(null)];
  const spots = [];
  for (const side of [1, -1]) {
    const list = [];
    for (let i = 0; i <= count; i++) {
      const s = from + i * PIECE;
      const p = OUTER_ROAD.offset(s, 0);
      list.push(
        PROFILE.map(([across]) => {
          const x = p.x - p.dz * side * (GRAVEL_HALF_WIDTH + across);
          const z = p.z + p.dx * side * (GRAVEL_HALF_WIDTH + across);
          return [x, terrainHeight(x, z) + 0.02, z];
        }),
      );
    }
    spots.push(list);
  }
  const perPiece = (PROFILE.length - 1) * 6;
  const positions = new Float32Array(2 * count * perPiece * 3);
  const colors = new Float32Array(positions.length);
  const shade = [new THREE.Color(SNOW_SHADE), new THREE.Color(SNOW), new THREE.Color('#b4c3d6')];
  const at = (side, i, row) => spots[side][i][row];
  const write = () => {
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < count; i++) {
        const age = ages[side][i];
        const height = age === null ? 0 : RIDGE * smoothstep(age, 0, SETTLE) * (1 - smoothstep(age, SINK[0], SINK[1]));
        let k = (side * count + i) * perPiece * 3;
        for (let row = 0; row < PROFILE.length - 1; row++) {
          const lift = [PROFILE[row][1] * height, PROFILE[row + 1][1] * height];
          const corner = (j, r) => {
            const [x, y, z] = at(side, i + j, row + r);
            positions[k] = x;
            positions[k + 1] = y + lift[r];
            positions[k + 2] = z;
            const tone = shade[row];
            colors[k] = tone.r;
            colors[k + 1] = tone.g;
            colors[k + 2] = tone.b;
            k += 3;
          };
          // Two triangles a piece across each strip.
          for (const [j, r] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 0],
            [1, 1],
            [0, 1],
          ])
            corner(j, r);
        }
      }
    }
  };
  write();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, flatMaterial('#ffffff', { vertexColors: true, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  return {
    mesh,
    ages,
    /** Lays the pieces between two distances along the road on the verge on `side` (1 or -1). */
    lay(side, a, b) {
      const [lo, hi] = a < b ? [a, b] : [b, a];
      const first = Math.max(0, Math.floor((lo - from) / PIECE));
      const last = Math.min(count - 1, Math.floor((hi - from) / PIECE));
      for (let i = first; i <= last; i++) {
        const s = from + (i + 0.5) * PIECE;
        // None where it has come in for a bridge.
        if (laneAt(s) < LANE - 0.5) continue;
        const list = ages[side > 0 ? 0 : 1];
        // Still being laid by the blade, or new snow on what has sunk away.
        if (list[i] === null || list[i] > SETTLE * 2) list[i] = 0;
      }
    },
    age(dt) {
      let changed = false;
      for (const list of ages) {
        for (let i = 0; i < list.length; i++) {
          if (list[i] === null) continue;
          list[i] += dt;
          changed = true;
          if (list[i] > SINK[1]) list[i] = null;
        }
      }
      return changed;
    },
    refresh() {
      write();
      geometry.attributes.position.needsUpdate = true;
    },
  };
}

export function buildSnowPlough(scene) {
  const lorry = snowPlough();
  const verge = ridges();
  scene.add(verge.mesh, lorry.root);
  const { from, to } = SNOW_PLOUGH;
  const steering = createSteering(lorry.wheelbase);
  // Part of the way along its first trip, so it is not at an end when the car first comes by.
  const round = { s: from + (to - from) * 0.4, dir: 1, speed: 0, turn: null, rate: 0, waiting: false, yielding: false };
  const colliders = [];
  const points = [];
  const pose = { x: 0, z: 0, heading: 0 };
  /** Where the snow it pushes lies on the ground, round the blade. */
  const heap = { x: 0, z: 0, radius: 2.7 };
  const point = new THREE.Vector3();
  const layout = layoutOf(lorry.axles.flatMap(({ pivot: { position } }) => [-1, 1].map(x => ({ x, z: position.z }))));
  const middle = OUTER_ROAD.at((from + to) / 2);
  let time = 0;
  let sinceRidge = 0;

  /** Where the lorry is and which way it faces, on its way or part way through a turn: it is steered from the front, and its back axles follow. */
  function place() {
    const { pivot } = lorry;
    const back = round.s - round.dir * pivot;
    const angle = (round.turn ?? 0) * Math.PI;
    // Out across the road to the other lane, round to the left.
    const lane = laneAt(back);
    const p = OUTER_ROAD.offset(back + round.dir * LANE * Math.sin(angle), round.dir * lane * Math.cos(angle));
    // And a little to the left or right as it comes in for a bridge or goes out after one.
    const aslant = round.turn === null ? Math.atan((laneAt(back + 0.5) - laneAt(back - 0.5)) * round.dir) : 0;
    pose.heading = headingOf(p.dx * round.dir, p.dz * round.dir) + angle - aslant;
    pose.x = p.x - Math.sin(pose.heading) * pivot;
    pose.z = p.z - Math.cos(pose.heading) * pivot;
  }

  /** A point of the lorry, `right` metres to its right and `z` along it (negative is ahead). */
  const spot = (right, z) => ({
    x: pose.x + Math.cos(pose.heading) * right + Math.sin(pose.heading) * z,
    z: pose.z - Math.sin(pose.heading) * right + Math.cos(pose.heading) * z,
  });

  /** How far ahead on its way a point is, or Infinity if it is no concern: off its lane or far off. */
  function gapTo(x, z) {
    if (!OUTER_ROAD.isNear(x, z, 9)) return Infinity;
    const near = OUTER_ROAD.nearest(x, z);
    if (Math.abs(near.side - round.dir * laneAt(near.s)) > 3.4) return Infinity;
    const ahead = (near.s - round.s) * round.dir;
    return ahead > -3 && ahead < 40 ? ahead : Infinity;
  }

  /** Puts the lorry on the ground where it is: at once, or as its springs let it in `dt` seconds. */
  function settle(dt = 1) {
    const { root, blade } = lorry;
    const lift = chassisPose(pose.x, pose.z, pose.heading, drivingHeight, layout);
    const eased = (from, to) => damp(from, to, SPRINGS, dt);
    const middle = Math.tan(lift.pitch) * ((layout.front + layout.rear) / 2);
    root.position.set(pose.x, eased(root.position.y, lift.height + 0.06 + middle), pose.z);
    root.rotation.set(eased(root.rotation.x, lift.pitch), pose.heading, eased(root.rotation.z, lift.roll), 'YXZ');
    root.updateMatrixWorld(true);
    // Each axle lies on the ground under its own wheels.
    for (const { pivot, radius } of lorry.axles) {
      const { x, z } = pivot.position;
      const [left, right] = (x ? [x, x] : [-OUT, OUT]).map(across => {
        let up = -Infinity;
        for (const side of [-0.24, 0.24]) {
          for (const ahead of [-0.35, 0, 0.35]) {
            // The tyre is this much higher there than at its foot.
            const rise = radius - Math.sqrt(radius * radius - ahead * ahead);
            point.set(across + side, rise, z + ahead).applyMatrix4(root.matrixWorld);
            up = Math.max(up, drivingHeight(point.x, point.z) - point.y);
          }
        }
        return up;
      });
      pivot.position.y = radius + clamp((left + right) / 2, -0.25, 0.45);
      pivot.rotation.z = x ? 0 : Math.atan((right - left) / (2 * OUT));
    }
    if (!blade) return;
    // The blade's edge lies on the highest of the ground under it.
    point.set(0.3, 0, -5.7).applyMatrix4(root.matrixWorld);
    Object.assign(heap, { x: point.x, z: point.z });
    let up = -Infinity;
    for (const [x, z] of EDGE) {
      point.set(x, 0, z).applyMatrix4(root.matrixWorld);
      up = Math.max(up, drivingHeight(point.x, point.z) - point.y);
    }
    blade.position.y = eased(blade.position.y, clamp(up, -0.15, 0.6));
  }
  place();
  settle();

  return {
    root: lorry.root,
    /** What drives here, for the check that machines move as they do (see dev/motion.js). */
    machines: [
      {
        name: 'plough',
        root: lorry.root,
        parts: lorry.parts,
        pivot: lorry.pivot,
        speed: CRUISE + 0.2,
        turn: 1,
        pull: 4,
        digs: [heap],
      },
    ],
    statics: [],
    /** Circles round the lorry and its blade, for collisions. */
    colliders,
    /** Points along the lorry, for the traffic to wait behind. */
    blockers: points,
    getState: () => ({
      s: round.s,
      dir: round.dir,
      speed: round.speed,
      turning: round.turn !== null,
      waiting: round.waiting,
      x: pose.x,
      z: pose.z,
      heading: pose.heading,
      ridges: verge.ages.map(list => list.filter(age => age !== null).length),
    }),
    /** Puts the round at a place `s` metres along the road, going `dir`, for tests and screenshots. */
    set(s, dir = 1, turn = null) {
      Object.assign(round, { s, dir, speed: 0, turn, rate: 0, yielding: false });
      place();
      settle();
    },
    /** The ridge along the verges, and how long ago each piece of it was laid (or null), for tests. */
    ridge: verge.mesh,
    ridgeAges: verge.ages,
    /**
     * Drives the round on. `player` is the car, `others` those on the road that it waits for, as
     * [{ x, z }, ...] or a function that gives them, and `night` how dark it is.
     */
    update(dt, { player = null, others = [] } = {}) {
      const distance = player ? Math.hypot(player.x - middle.x, player.z - middle.z) : 0;
      // From a long way off it is a speck, and the round waits where it is.
      const inSight = distance < SIGHT + (to - from) / 2;
      lorry.root.visible = verge.mesh.visible = inSight;
      if (!inSight) {
        colliders.length = points.length = 0;
        return;
      }
      time += dt;
      const around = typeof others === 'function' ? others() : others;
      const watched = player ? [player, ...around] : around;
      const before = { x: pose.x, z: pose.z };

      // It waits for anything ahead in its lane. Turning across the road, it backs out of the way of anything that comes near, and does not go on until it has gone.
      let target = CRUISE;
      if (round.turn === null) {
        let gap = Infinity;
        for (const thing of watched) gap = Math.min(gap, gapTo(thing.x, thing.z));
        target = clamp((gap - BLADE - FOLLOW_GAP) * 0.6, 0, CRUISE);
        // Close up behind something it stops, rather than creeping towards it for ever.
        if (target < 0.2) target = 0;
      } else if (watched.some(thing => colliders.some(c => Math.hypot(thing.x - c.x, thing.z - c.z) < c.radius + 5))) {
        round.yielding = true;
      }
      if (round.yielding && !watched.some(thing => Math.hypot(thing.x - pose.x, thing.z - pose.z) < CLEAR / 2)) {
        round.yielding = false;
      }
      round.speed = damp(round.speed, target, target < round.speed ? 4 : 0.8, dt);
      if (target === 0 && round.speed < 0.05) round.speed = 0;
      round.waiting = target === 0 || round.yielding;
      // It slows down for the end of its round.
      const left = round.dir > 0 ? to - round.s : round.s - from;
      if (round.turn === null)
        round.speed = Math.min(round.speed, Math.max(0.1, Math.sqrt(2 * BRAKE * Math.max(0, left))));

      if (round.turn === null) {
        const last = round.s;
        round.s += round.dir * round.speed * dt;
        // The snow the blade turns aside is laid along the verge as it goes.
        verge.lay(round.dir, last + round.dir * BLADE, round.s + round.dir * BLADE);
        // At the end of its round it waits for the road to be clear and turns across it to come back.
        if (round.dir > 0 ? round.s >= to : round.s <= from) {
          round.s = clamp(round.s, from, to);
          round.speed = 0;
          if (!watched.some(thing => Math.hypot(thing.x - pose.x, thing.z - pose.z) < CLEAR)) {
            round.turn = 0;
            round.rate = 0;
          }
        }
      } else {
        const gone = round.turn * TURN_LENGTH;
        const wanted = round.yielding ? -Math.min(YIELDING, Math.sqrt(2 * PULL * gone)) : TURNING;
        const pull = (round.yielding ? 4 : PULL) * dt;
        round.rate = clamp(wanted, round.rate - pull, round.rate + pull);
        round.turn = Math.max(0, round.turn + (round.rate * dt) / TURN_LENGTH);
        if (round.turn >= 1) {
          // Its middle is as far ahead of its back axles as before, but the other way along the road.
          Object.assign(round, {
            turn: null,
            s: round.s - round.dir * (2 * lorry.pivot + (round.turn - 1) * TURN_LENGTH),
            dir: -round.dir,
            speed: round.rate,
          });
        }
      }
      place();
      settle(dt);

      const [mx, mz] = [pose.x - before.x, pose.z - before.z];
      // Backwards when it backs out of a turn.
      const moved = Math.hypot(mx, mz) * (mx * Math.sin(pose.heading) + mz * Math.cos(pose.heading) > 0 ? -1 : 1);
      const angle = steer(steering, pose.heading, moved / dt, dt);
      for (const axle of lorry.axles) {
        if (axle.steers) axle.pivot.rotation.y = angle;
        turnWheel(axle.spin, moved, lorry.radius);
      }
      // The beacon swells and fades, a breath every two seconds.
      lorry.light.emissiveIntensity = 0.15 + 0.85 * (0.5 + 0.5 * Math.sin(time * Math.PI));

      colliders.length = points.length = 0;
      for (const [right, z, radius] of lorry.hits) colliders.push({ ...spot(right, z), radius });
      for (const z of [-5.5, -1, 3]) points.push(spot(0, z));

      // The ridge settles and sinks, a few times a second.
      sinceRidge += dt;
      if (sinceRidge > 0.25) {
        if (verge.age(sinceRidge)) verge.refresh();
        sinceRidge = 0;
      }
    },
  };
}
