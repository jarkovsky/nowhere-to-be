// The foothills' fields at work, grown and worked as the valley's are (see fields.js), in three
// parts that are drawn and moved on their own: the wheat, where a combine cuts a strip across the
// standing grain with a tractor and grain trailer following it, leaving straw; the barley, whose
// cut end a baler works, leaving round bales along its far end beside the barley still standing,
// with the yellow rape; and the meadow, which a tractor ploughs with gulls behind it. The pasture
// is left to the sheep. Everything gives way to the car, and the work starts again once nobody is
// looking.
import * as THREE from 'three';
import { clamp } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { createSteering, steer } from '../../core/steering.js';
import { chassisPose } from '../../core/suspension.js';
import { FOOTHILLS } from '../layout.js';
import { headingOf } from '../path.js';
import { terrainHeight } from '../terrain.js';
import { cutTrample } from '../trample.js';
import { PartsBuilder, flatMaterial } from '../build.js';
import {
  CROPS,
  HEADER,
  STRAW,
  WHEAT,
  TAIL,
  chaffCloud,
  combineHarvester,
  drapeSlices,
  farmTractor,
  fieldMesh,
  gullFlock,
  laneRoute,
  ploughedGroundSlices,
  reached,
  rows,
  standingCropSlices,
  swaths,
} from './fields.js';
import { balerRig } from './hay.js';

const point = FOOTHILLS.fieldPoint;
const plots = Object.fromEntries(FOOTHILLS.plots.map(plot => [plot.id, plot]));
/** The wheat and the barley are built a little coarser than the valley's, in rows a metre and a fifth apart. */
const COARSE = { row: 1.2, piece: 1.2 };
const GRAIN = { ...WHEAT, ...COARSE };
/** Barley: a little shorter and paler than the wheat. */
const BARLEY = {
  ...GRAIN,
  name: 'barley',
  height: 0.8,
  colors: {
    main: new THREE.Color('#dcc471'),
    pale: new THREE.Color('#e8d690'),
    deep: new THREE.Color('#c9b565'),
    furrow: new THREE.Color('#a08a45'),
    foot: new THREE.Color('#2f2e17'),
  },
  laid: '#dcc87a',
  sheaf: {
    ...WHEAT.sheaf,
    ear: [0.17, 0.027],
    colors: { foot: '#73703d', neck: '#cdb468', ear: '#e9d283', dusk: '#cfb766', tip: '#f1e09a', leaf: '#d8c684' },
  },
};
/** The part of the meadow that is ploughed. */
const PLOUGHED = { ...plots.meadow, z0: -200, z1: -150 };
/** The wheat still standing, the far end of its plot: the rest has been cut. */
const WHEAT_STANDING = { ...plots.wheat, z0: 96 };
/** The barley is cut at its far end, the strip the baler works. */
const CUT = { ...plots.barley, z0: -56 };
const STANDING = { ...plots.barley, z1: -62 };
/** The bale the baler leaves: its radius and length, and how far behind the tractor it comes out. */
const BALE = { radius: 0.85, length: 1.2, behind: 7.6 };
const HAY = '#d6bc5c';
const HAY_ENDS = '#c4a84c';
/** The work is only drawn within this many metres of the car, and set going again beyond the second. */
const SIGHT = 330;
const FAR = 220;
/** How far behind the combine the tractor with the grain trailer keeps. */
const FOLLOW = 15;
const ROTATION = FOOTHILLS.fields.rotation;
const [cos, sin] = [Math.cos(ROTATION), Math.sin(ROTATION)];
/** A direction in the fields' frame as one in the world. */
const toWorld = (dx, dz) => ({ x: dx * cos + dz * sin, z: -dx * sin + dz * cos });

/** Builds a part of the foothills' fields all at once (see footFieldSlices). */
export const buildFootFields = (group, obstacles, part) => runToEnd(footFieldSlices(group, obstacles, part));

/** Builds a part of the foothills' fields, yielding between its pieces so the game can build it a slice at a time (see core/slices.js). */
export function* footFieldSlices(group, obstacles, part) {
  const [wheatPart, barleyPart, meadowPart] = ['wheat', 'barley', 'meadow'].map(name => name === part);
  // The ground: the cut wheat, the cut barley and the yellow rape, or the meadow's stubble.
  const ground = wheatPart
    ? rows(plots.wheat, CROPS.cut, WHEAT.row * 3)
    : barleyPart
      ? [...rows(CUT, CROPS.cut, WHEAT.row * 3), ...rows(plots.rape, CROPS.rapeseed)]
      : rows(plots.meadow, CROPS.stubble);
  group.add(fieldMesh(yield* drapeSlices(ground, 0.05, point), -2));
  yield 'ground';

  const barley = barleyPart ? yield* standingCropSlices(STANDING, point, null, BARLEY) : null;
  if (barley) group.add(barley.mesh);
  yield 'barley';

  // The workers of this part, each with its plot, route and what it leaves behind it. `lead` is how
  // far in front of the machine what it works with works (behind it, if negative).
  const makeBaler = () => {
    const rig = balerRig();
    const zs = rig.axles.map(axle => axle.pivot.position.z);
    return {
      root: rig.root,
      kind: 'baler',
      wheels: [...rig.axles, ...rig.towed],
      steering: createSteering(Math.max(...zs) - Math.min(...zs)),
      gate: rig.gate,
      reel: rig.reel,
      hits: rig.hits,
      reach: [4.5, 4.5],
      cuts: null,
    };
  };
  const makers = {
    plough: () => ({
      id: 'plough',
      plot: PLOUGHED,
      machine: farmTractor('#b5402f', 'plough'),
      speed: 1.7,
      start: 0.3,
      lead: -3.3,
      trail: -3.3,
    }),
    combine: () => ({
      id: 'combine',
      plot: WHEAT_STANDING,
      machine: combineHarvester(),
      width: HEADER,
      first: -1,
      speed: 1.4,
      start: 0.25,
      lead: 4.4,
      trail: -4,
    }),
    baler: () => ({
      id: 'baler',
      plot: CUT,
      machine: makeBaler(),
      speed: 1.9,
      start: 0.1,
      lead: 0,
      trail: 0,
      overrun: 0,
    }),
  };
  const worker = ['plough', 'combine', 'baler'][[meadowPart, wheatPart, barleyPart].indexOf(true)];
  const own = makers[worker]();
  const route = laneRoute(own.plot, own.width, own.first, own.overrun ?? -Math.min(0, own.lead, own.trail));
  const work = { ...own, route, d: route.total * own.start };
  const [plougher, harvester, bale] = [meadowPart, wheatPart, barleyPart].map(wanted => (wanted ? work : null));
  yield 'worker';
  if (plougher) plougher.ground = yield* ploughedGroundSlices(PLOUGHED, route, point);
  if (harvester) {
    harvester.standing = yield* standingCropSlices(WHEAT_STANDING, point, route, GRAIN);
    yield 'wheat';
    harvester.ground = swaths(WHEAT_STANDING, route, STRAW, 1, 0.26, point);
  }
  yield 'stubble';
  group.add(work.machine.root);
  if (work.ground) group.add(work.ground.mesh);
  if (work.standing) group.add(work.standing.mesh);

  // The tractor with the grain trailer, which follows the combine's route a little behind it.
  const hauler = harvester && {
    machine: farmTractor('#3f6f9a', 'trailer'),
    d: 0,
    hits: [
      [0, -1.2, 1.3],
      [0, 1.2, 1.3],
      [0, 4.2, 1.5],
      [0, 6.2, 1.5],
    ],
  };
  if (hauler) group.add(hauler.machine.root);

  const gulls = plougher ? gullFlock(group, 4) : null;
  const chaff = harvester ? chaffCloud(group) : null;
  for (const mesh of [gulls, chaff]) if (mesh) mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();

  // The round bales, as one instanced mesh.
  const baleMesh = bale
    ? new THREE.InstancedMesh(
        new PartsBuilder()
          .add(new THREE.CylinderGeometry(BALE.radius, BALE.radius, BALE.length, 14), (x, y) =>
            Math.abs(y) > BALE.length / 2 - 0.02 ? HAY_ENDS : HAY,
          )
          .geometry(),
        flatMaterial('#ffffff', { vertexColors: true }),
        8,
      )
    : null;
  if (baleMesh) {
    baleMesh.castShadow = true;
    baleMesh.frustumCulled = false;
    baleMesh.count = 0;
    group.add(baleMesh);
  }
  const bales = [];
  const across = (() => {
    const [a, b] = [point(0, 0), point(1, 0)];
    return Math.atan2(-(b.z - a.z), b.x - a.x);
  })();

  const colliders = [];
  let time = 0;
  const centre = point((work.plot.x0 + work.plot.x1) / 2, (work.plot.z0 + work.plot.z1) / 2);
  const distance = player => (player ? Math.hypot(player.x - centre.x, player.z - centre.z) : 0);

  /** Puts a machine where `here` (from a route's `at`) says, and works out the circles round it. */
  function pose(machine, here, extra = machine.hits) {
    const p = point(here.lx, here.lz);
    const facing = toWorld(here.dx, here.dz);
    const heading = headingOf(facing.x, facing.z);
    const body = chassisPose(p.x, p.z, heading, terrainHeight);
    machine.root.position.set(p.x, body.height, p.z);
    machine.root.rotation.set(body.pitch, heading, body.roll, 'YXZ');
    for (const [right, behind, radius] of extra) {
      colliders.push({
        x: p.x - facing.x * behind - facing.z * right,
        z: p.z - facing.z * behind + facing.x * right,
        radius,
        kind: machine.kind ?? 'tractor',
      });
    }
    return { p, facing, heading };
  }

  const tool = {
    group,
    /** Circles round the machines and the bales, each with the `kind` of machine. */
    colliders,
    /** True if standing grain, barley or wheat, stands at (x, z). */
    cropAt: (x, z) => Boolean(barley?.stands(x, z) || harvester?.standing.stands(x, z)),
    getState: () => ({
      workers: [
        {
          id: work.id,
          d: work.d,
          total: route.total,
          moving: work.moving,
          x: work.position?.x,
          z: work.position?.z,
        },
      ],
      hauler: hauler && { d: hauler.d, x: hauler.machine.root.position.x, z: hauler.machine.root.position.z },
      bales: bales.map(({ x, z }) => ({ x, z })),
    }),
    update(dt, player = null) {
      time += dt;
      colliders.length = 0;
      const { machine } = work;
      const here = route.at(work.d);
      const p = point(here.lx, here.lz);
      const facing = toWorld(here.dx, here.dz);
      const [reach, room] = machine.reach;
      const ahead = { x: p.x + facing.x * reach, z: p.z + facing.z * reach };
      let blocked = player && Math.hypot(player.x - ahead.x, player.z - ahead.z) < room;
      const near = distance(player) < SIGHT;
      machine.root.visible = near;
      // The combine and its trailer wait for each other.
      if (harvester && player) {
        const behind = route.at(Math.max(-12, work.d - FOLLOW));
        const q = point(behind.lx, behind.lz);
        const face = toWorld(behind.dx, behind.dz);
        blocked ||= Math.hypot(player.x - (q.x + face.x * 3.5), player.z - (q.z + face.z * 3.5)) < 4.5;
      }
      work.moving = false;
      // The baler stands for a few seconds at the end of some lanes to let a bale out.
      if (bale && work.rest > 0) {
        work.rest -= dt;
        machine.gate.rotation.x = -Math.sin(Math.PI * clamp(1 - work.rest / 3.5, 0, 1)) * 1.1;
        if (work.rest <= 0) machine.gate.rotation.x = 0;
      } else if (work.d >= route.total) {
        // Done: the field grows back, and the bales are taken away, once nobody is looking.
        if (distance(player) > FAR) {
          work.d = 0;
          if (bale) {
            bales.length = 0;
            baleMesh.count = 0;
          }
        }
      } else if (!blocked) {
        const next = Math.min(route.total, work.d + work.speed * dt);
        const before = route.at(work.d);
        work.d = next;
        work.moving = true;
        for (const wheel of machine.wheels) wheel.mesh.rotation.x -= (work.speed * dt) / wheel.radius;
        // A bale comes out at the end of every fourth lane.
        const after = route.at(next);
        if (
          bale &&
          before.lane % 4 === 0 &&
          before.turned === 0 &&
          after.turned > 0 &&
          !work.dropped?.has(before.lane)
        ) {
          (work.dropped ??= new Set()).add(before.lane);
          work.rest = 3.5;
          const dropAt = point(before.lx, plots.barley.z1 - BALE.behind);
          bales.push({ x: dropAt.x, z: dropAt.z });
          baleMesh.count = bales.length;
        }
        if (next >= route.total && bale) work.dropped = new Set();
      }
      const now = route.at(work.d);
      const pos = pose(machine, now);
      work.position = pos.p;
      work.facing = pos.facing;
      if (near) {
        const angle = steer(machine.steering, pos.heading, work.moving ? work.speed : 0, dt);
        for (const wheel of machine.wheels) if (wheel.steers) wheel.pivot.rotation.y = angle;
      } else machine.steering.heading = null;
      work.standing?.show(reached(route, now, work.lead));
      work.ground?.show(Math.max(0, reached(route, now, work.trail)));
      if (work.standing && work.moving) {
        const [front, back, half] = machine.cuts;
        cutTrample(pos.p.x, pos.p.z, -Math.sin(pos.heading), -Math.cos(pos.heading), front, back, half);
      }

      if (harvester) {
        // The grain trailer follows the combine, on the same route.
        const trail = route.at(Math.max(-12, work.d - FOLLOW));
        hauler.machine.root.visible = near;
        const pulled = pose(hauler.machine, trail, hauler.hits);
        hauler.d = work.d - FOLLOW;
        if (work.moving) {
          for (const wheel of hauler.machine.wheels) wheel.mesh.rotation.x -= (work.speed * dt) / wheel.radius;
        }
        const wheelAngle = steer(hauler.machine.steering, pulled.heading, work.moving ? work.speed : 0, dt);
        for (const wheel of hauler.machine.wheels) if (wheel.steers) wheel.pivot.rotation.y = wheelAngle;
        if (work.moving) machine.reel.rotation.x -= dt * 2.2;
        machine.intake.visible = work.moving && now.dx === 0;
        // Chaff blows out of the back of the combine while it works.
        chaff.visible = near;
        for (let i = 0; i < 10; i++) {
          const t = (time * 0.7 + i / 10) % 1;
          const behind = TAIL + t * 4.5;
          const drift = Math.sin(i * 2.3) * t * 2.6;
          const x = pos.p.x - pos.facing.x * behind - pos.facing.z * drift;
          const z = pos.p.z - pos.facing.z * behind + pos.facing.x * drift;
          dummy.position.set(x, terrainHeight(x, z) + 1.2 + t * 1.1, z);
          dummy.rotation.set(t * 3, i, 0);
          dummy.scale.setScalar(work.moving ? (0.15 + t * 0.7) * Math.min(1, (1 - t) * 3) : 0);
          dummy.updateMatrix();
          chaff.setMatrixAt(i, dummy.matrix);
        }
        chaff.instanceMatrix.needsUpdate = true;
      }
      if (plougher) {
        // Gulls circle a few metres behind the plough.
        gulls.visible = near;
        for (let i = 0; i < 4; i++) {
          const a = time * (0.5 + i * 0.07) + i * 1.7;
          const cx = pos.p.x - pos.facing.x * 7;
          const cz = pos.p.z - pos.facing.z * 7;
          const radius = 3.5 + i * 0.8;
          const x = cx + Math.cos(a) * radius;
          const z = cz + Math.sin(a) * radius;
          dummy.position.set(x, terrainHeight(x, z) + 3 + Math.sin(time * 1.3 + i) * 0.8 + i * 0.4, z);
          dummy.rotation.set(0.3, -a - Math.PI / 2, 0, 'YXZ');
          dummy.updateMatrix();
          gulls.setMatrixAt(i, dummy.matrix);
        }
        gulls.instanceMatrix.needsUpdate = true;
      }
      if (bale) {
        // The bales, lying across the way the baler went.
        bales.forEach((b, i) => {
          dummy.position.set(b.x, terrainHeight(b.x, b.z) + BALE.radius, b.z);
          dummy.rotation.set(0, across, Math.PI / 2, 'YXZ');
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          baleMesh.setMatrixAt(i, dummy.matrix);
          colliders.push({ x: b.x, z: b.z, radius: BALE.radius + 0.05, kind: 'bale' });
        });
        baleMesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
  // The machines are put at their places now, so the landmark's reach is where they stand.
  tool.update(0.001, null);
  return tool;
}
