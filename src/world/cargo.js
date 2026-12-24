// The loads in the world (see core/cargo.js for what decides them): the stacks and heaps at the
// places a load can be had, with an excavator by each heap to load from it, the piles left about the
// map, the ring by whichever the car has room for, and the pieces hopping between a bed or a
// trailer's deck and the ground, one after the other, or tipped from the excavator's bucket.
import * as THREE from 'three';
import {
  KINDS,
  capacity,
  createCargo,
  departs,
  guided,
  progress,
  requestUnload,
  settle,
  stepCargo,
  tapSource,
} from '../core/cargo.js';
import { createLoadSpot, heapTop, pieceGeometry, shadeOf } from '../vehicles/loads.js';
import { vertexColorMaterial } from './build.js';
import { CARGO_SITES } from './layout.js';
import { createLoader } from './loader.js';
import { drivingHeight } from './terrain.js';
import { createMark } from './trailers.js';

/** How far stacks and piles are drawn from the car, and how far off their sides are solid, in metres. */
const NEAR = 260;
const SOLID = 60;
/** How big the stack or the heap at a place is, for each kind: plenty more than a load. */
export const STOCK = {
  hay: { width: 2.7, length: 3.6, height: 1.4 },
  logs: { width: 3.4, length: 3.5, height: 1.2 },
  stone: { width: 2.5, length: 3.2, height: 0.9 },
  planks: { width: 2.4, length: 3.8, height: 0.86 },
  sacks: { width: 2.7, length: 2.7, height: 0.8 },
  apples: { width: 2.0, length: 2.6, height: 0.8 },
  sand: { width: 5.2, length: 6, height: 2.2, sides: 1.9 },
  gravel: { width: 5, length: 5.6, height: 2.1, sides: 1.8 },
  rocks: { width: 5, length: 5.4, height: 1.9, sides: 1.6 },
  snow: { width: 5.6, length: 6.4, height: 2.4, sides: 2.1 },
  earth: { width: 4.8, length: 5.4, height: 1.9, sides: 1.6 },
};
/** How high a hopping piece goes over the higher of where it leaves and where it lands, in metres. */
const ARC = 1.1;
/** The most pieces in the air at once. */
const FLYING = 96;

const from = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3() };
const to = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3() };
const leave = new THREE.Matrix4();
const land = new THREE.Matrix4();
const moved = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const point = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const shade = new THREE.Color();

/**
 * The extent of the first `count` of `slots` of `kind`, in their frame, as circles down the
 * length, for the car to bump into: [{ along, across, radius }].
 */
function footprint(kind, slots, count) {
  const [sx, , sz] = KINDS[kind].size;
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const slot of slots.slice(0, Math.max(1, count))) {
    x0 = Math.min(x0, slot.x - sx / 2);
    x1 = Math.max(x1, slot.x + sx / 2);
    z0 = Math.min(z0, slot.z - sz / 2);
    z1 = Math.max(z1, slot.z + sz / 2);
  }
  const width = x1 - x0;
  const length = z1 - z0;
  const radius = Math.min(width, length) / 2 + 0.05;
  const across = (x0 + x1) / 2;
  const reach = Math.max(0, length / 2 - radius);
  const steps = Math.ceil(reach / Math.max(0.4, radius * 0.9));
  const circles = [];
  for (let k = -steps; k <= steps; k++)
    circles.push({ along: (z0 + z1) / 2 + (steps ? (k / steps) * reach : 0), across, radius });
  if (length < width) {
    // Wider than long: circles across it instead.
    circles.length = 0;
    const wide = Math.max(0, width / 2 - radius);
    const n = Math.ceil(wide / Math.max(0.4, radius * 0.9));
    for (let k = -n; k <= n; k++)
      circles.push({ along: (z0 + z1) / 2, across: across + (n ? (k / n) * wide : 0), radius });
  }
  return circles;
}

/**
 * The loads in `scene`. Each frame: `update(dt, car, carriers, { active, clear, others })` with the
 * car as the trailers see it ({ x, z, heading, speed }), what it carries (its bed and its trailer's
 * deck, each a carrier of core/cargo.js with `place` set and `spot`, where its load is shown) and
 * the trailers that stand about, whose loads are shown as they are. `onLand(kind)` is told as each
 * piece lands.
 */
export function createCargoWorld(scene, { sample = drivingHeight, onLand = () => {}, sites = CARGO_SITES } = {}) {
  const cargo = createCargo(sites);
  const mark = createMark(scene, { ring: '#9fd6f2', arrow: '#3f8fc9', glow: '#d6f0ff' });
  const colliders = [];
  const beds = new Map();
  /** The excavators by the heaps, by their sites. */
  const machines = new Map();
  /** What lies on the ground, by the site or pile it shows: its spot and its circles in its own frame. */
  const views = new Map();
  /** The pieces in the air, an instanced mesh for each kind. */
  const flying = new Map();

  /** A spot on the ground at (x, z), facing `heading`, leaning as the ground does under it. */
  function groundSpot({ x, z, heading }, area) {
    const spot = createLoadSpot(scene, area, [x, sample(x, z), z], { ground: true });
    const right = { x: Math.cos(heading), z: -Math.sin(heading) };
    const back = { x: Math.sin(heading), z: Math.cos(heading) };
    const at = (along, across) => sample(x + back.x * along + right.x * across, z + back.z * along + right.z * across);
    const [l, w] = [area.length / 2, area.width / 2];
    spot.group.rotation.order = 'YXZ';
    spot.group.rotation.set(-Math.atan2(at(l, 0) - at(-l, 0), 2 * l), heading, Math.atan2(at(0, w) - at(0, -w), 2 * w));
    spot.group.position.y = Math.min(at(0, 0), (at(l, 0) + at(-l, 0)) / 2, (at(0, w) + at(0, -w)) / 2) - 0.03;
    spot.group.updateMatrixWorld(true);
    return spot;
  }

  function viewOf(source) {
    if (views.has(source)) return views.get(source);
    const area = source.type === 'site' ? STOCK[source.kind] : source.area;
    const spot = groundSpot(source.type === 'site' ? source.stock : source, area);
    const view = { spot, circles: null, count: -1 };
    views.set(source, view);
    return view;
  }

  /** Shows `count` pieces of `source`'s kind where it lies, and works out its circles once they change. */
  function showGround(source, count) {
    const view = viewOf(source);
    view.spot.show(source.kind, count);
    if (view.count !== count) {
      view.count = count;
      view.circles = count > 0 ? footprint(source.kind, view.spot.slotsOf(source.kind), count) : [];
    }
  }

  // The stacks at the places a load can be had are always full.
  for (const site of cargo.sites) showGround(site, viewOf(site).spot.slotsOf(site.kind).length);
  for (const site of cargo.sites) {
    if (site.machine) machines.set(site, createLoader(scene, site, { sample, top: heapTop(STOCK[site.kind]) }));
  }

  /** The pieces of `kind` in the air: a mesh with room for many, in the world's frame. */
  function flyingOf(kind) {
    if (!flying.has(kind)) {
      const mesh = new THREE.InstancedMesh(pieceGeometry(kind), vertexColorMaterial, FLYING);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.count = 0;
      for (let i = 0; i < FLYING; i++) mesh.setColorAt(i, shade.setScalar(shadeOf(kind, i)));
      scene.add(mesh);
      flying.set(kind, mesh);
    }
    return flying.get(kind);
  }

  /** Where piece `k` of a moving load leaves from and lands, as world matrices. */
  function ends(transfer, k) {
    const { type, kind, carrier, source, count } = transfer;
    const ground = viewOf(source).spot;
    if (type === 'unload') {
      carrier.spot.pieceMatrix(kind, count - 1 - k, leave);
      ground.pieceMatrix(kind, k, land);
    } else if (transfer.machine) {
      // Tipped from the excavator's bucket, a little apart, into the carrier.
      machines.get(transfer.machine).drop(point);
      const spread = 0.35;
      leave
        .makeRotationY(k * 2.4)
        .setPosition(
          point.x + Math.sin(k * 2.4) * spread * (k % 3) * 0.5,
          point.y,
          point.z + Math.cos(k * 2.4) * spread * (k % 3) * 0.5,
        );
      carrier.spot.pieceMatrix(kind, k, land);
    } else {
      // From a pile its top pieces first; from a stack, from along its top, which never runs out.
      const stock = ground.slotsOf(kind).length;
      const top = Math.min(stock, 8);
      const index = source.type === 'pile' ? transfer.from - 1 - k : stock - 1 - ((k * 5) % top);
      ground.pieceMatrix(kind, index, leave);
      carrier.spot.pieceMatrix(kind, k, land);
    }
  }

  /** Puts the pieces of the moving load that are in the air where they have got to on their hop. */
  function fly(transfer, { started, landed }) {
    const mesh = flyingOf(transfer.kind);
    let n = 0;
    for (let k = landed; k < started && n < FLYING; k++) {
      const u = THREE.MathUtils.clamp((transfer.time - departs(transfer, k)) / transfer.hop, 0, 1);
      ends(transfer, k);
      leave.decompose(from.position, from.quaternion, from.scale);
      land.decompose(to.position, to.quaternion, to.scale);
      const e = u * u * (3 - 2 * u);
      point.lerpVectors(from.position, to.position, u);
      if (transfer.machine) {
        // Tipped: it falls, gathering speed, rather than hopping.
        point.lerpVectors(from.position, to.position, u * u);
      } else {
        const rise = Math.max(from.position.y, to.position.y) + ARC - (from.position.y + to.position.y) / 2;
        point.y += 4 * rise * u * (1 - u);
      }
      turn.slerpQuaternions(from.quaternion, to.quaternion, e);
      mesh.setMatrixAt(n, moved.compose(point, turn, one));
      mesh.setColorAt(n, shade.setScalar(shadeOf(transfer.kind, k)));
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** The moving load whose pieces were last heard landing, and how many had. */
  let landingOf = null;
  let landedBefore = 0;

  const world = {
    cargo,
    colliders,
    /** The loads themselves (see core/cargo.js). */
    set: cargo,
    get cap() {
      return cargo.cap;
    },
    get transfer() {
      return cargo.transfer;
    },
    /** The bed of `vehicle`, if `bed` (its spec's) says it has one: kept for the visit, with what it carries. */
    bedFor(vehicle, bed) {
      if (!bed) return null;
      if (!beds.has(vehicle)) {
        const load = bed.load ? { kind: bed.load, count: capacity(bed.load, bed) } : null;
        beds.set(vehicle, { id: `bed-${vehicle}`, area: bed, load, place: null, spot: null });
      }
      return beds.get(vehicle);
    },
    /** What the car is driven with: held while a load moves. */
    guide: input => guided(cargo, input),
    holding: () => Boolean(cargo.transfer),
    /** Asks for the load the car carries to be put down. True if there is one. */
    unload: carriers => requestUnload(cargo, carriers),
    /** Ends whatever is moving at once, as before the car is moved or becomes another vehicle. */
    settle() {
      settle(cargo);
      for (const mesh of flying.values()) mesh.count = 0;
    },
    /**
     * A tap's ray (a Raycaster): the nearest load it points at, a load on the car ({ own: carrier })
     * or a stack or a pile ({ source }), and how far along the ray it is (`distance`); or null.
     */
    pick(ray, carriers) {
      let best = null;
      const consider = (hit, found) => {
        if (hit && (!best || hit.distance < best.distance)) best = { ...found, distance: hit.distance };
      };
      for (const carrier of carriers) {
        for (const mesh of carrier.spot?.meshes() ?? [])
          consider(ray.intersectObject(mesh, false)[0], { own: carrier });
      }
      for (const [source, view] of views) {
        if (!view.spot.group.visible || view.count <= 0) continue;
        for (const mesh of view.spot.meshes()) consider(ray.intersectObject(mesh, false)[0], { source });
      }
      return best;
    },
    /** A tap on what `pick` found: that load on the car is put down, or a stack or pile loaded from. True if either. */
    tap(hit, car, carriers) {
      if (hit.own) return requestUnload(cargo, carriers, hit.own);
      return tapSource(cargo, hit.source, car, carriers);
    },
    /** For the button: the kind of load that would be put down next, or null while it is moving or asked for. */
    nextUnload(carriers) {
      if (cargo.transfer || cargo.unloading) return null;
      return carriers.find(carrier => carrier.load && carrier.place)?.load.kind ?? null;
    },
    update(dt, car, carriers, { active = true, clear, others = [], eased = true } = {}) {
      stepCargo(cargo, dt, car, carriers, { active, clear, eased });
      const transfer = cargo.transfer;
      const moving = transfer ? progress(transfer, transfer.time) : null;
      if (transfer !== landingOf) landedBefore = 0;
      if (transfer && moving.landed > landedBefore) onLand(transfer.kind);
      landingOf = transfer;
      landedBefore = transfer ? moving.landed : 0;

      // What each carrier shows: as many pieces as have landed on it, or not yet left it.
      const shownOn = new Set();
      for (const carrier of [...carriers, transfer?.carrier].filter(Boolean)) {
        if (shownOn.has(carrier) || !carrier.spot) continue;
        shownOn.add(carrier);
        let { kind, count } = carrier.load ?? { kind: null, count: 0 };
        if (transfer?.carrier === carrier) {
          kind = transfer.kind;
          count = transfer.type === 'load' ? moving.landed : transfer.count - moving.started;
        }
        carrier.spot.show(kind, count);
      }
      for (const entity of others) {
        if (!shownOn.has(entity)) entity.model?.load?.show(entity.load?.kind, entity.load?.count ?? 0);
      }

      // The piles: as many pieces as they have, or as have landed on them or not yet left.
      const lying = new Set(cargo.piles);
      if (transfer?.source.type === 'pile') lying.add(transfer.source);
      for (const [source, view] of views) {
        if (source.type === 'pile' && !lying.has(source)) {
          view.spot.dispose();
          views.delete(source);
        }
      }
      for (const pile of lying) {
        let count = pile.count;
        if (transfer?.source === pile)
          count = transfer.type === 'load' ? transfer.from - moving.started : moving.landed;
        showGround(pile, count);
      }
      // The excavator loading the car works; the others rest.
      for (const [site, machine] of machines) {
        const working = transfer?.machine === site ? transfer : null;
        if (working) {
          const { area } = working.carrier;
          working.carrier.spot.group.getWorldPosition(point);
          point.y += area.sides ?? area.height;
          machine.update(dt, working, point);
        } else machine.update(dt, null);
      }
      if (transfer) fly(transfer, moving);
      else for (const mesh of flying.values()) mesh.count = 0;

      // Near ones are drawn and solid; the ring shows by whichever the car has room for.
      colliders.length = 0;
      for (const machine of machines.values()) {
        const { x, z } = machine.site.machine;
        const distance = Math.hypot(x - car.x, z - car.z);
        machine.mesh.visible = distance < NEAR;
        if (distance < SOLID) colliders.push(...machine.circles);
      }
      for (const [source, view] of views) {
        const at = source.type === 'site' ? source.stock : source;
        const distance = Math.hypot(at.x - car.x, at.z - car.z);
        view.spot.group.visible = distance < NEAR;
        if (distance > SOLID || !view.circles) continue;
        const { heading } = at;
        const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
        for (const { along, across, radius } of view.circles) {
          colliders.push({ x: at.x + sin * along + cos * across, z: at.z + cos * along - sin * across, radius });
        }
      }
      const { cue } = cargo;
      if (cue) mark.show(cue.x, cue.z, sample(cue.x, cue.z), cue.radius, cue.strength, cargo.clock, 3.0);
      else mark.hide();
      return cargo.events;
    },
    /** For the tests: what lies about. */
    getState: () => ({
      piles: cargo.piles.map(({ id, kind, count, x, z }) => ({ id, kind, count, x, z })),
      moving: cargo.transfer
        ? {
            type: cargo.transfer.type,
            kind: cargo.transfer.kind,
            count: cargo.transfer.count,
            machine: cargo.transfer.machine?.id ?? null,
          }
        : null,
      machines: [...machines.values()].map(machine => ({ id: machine.site.id, ...machine.getState() })),
      cue: cargo.cue ? { kind: cargo.cue.source.kind, x: cargo.cue.x, z: cargo.cue.z } : null,
    }),
  };
  return world;
}
