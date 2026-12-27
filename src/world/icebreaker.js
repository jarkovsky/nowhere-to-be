// The icebreaker that sails across the frozen sea with a car aboard (it sails as the ferries do, see
// world/ferry.js and core/ferry.js): a broad red hull with a rounded bow sloping away under the water
// to ride up on the ice, an open deck forward for the cars between deep bulwarks, and aft of it, up on
// two legs so that a car drives on under it, a high white superstructure with the bridge on top. A car
// drives on over the stern and off over the bow, at each a length of the bulwark sinks into the hull
// and a steel plate slides out from under the deck. A crane stands on the port side of the deck.
import * as THREE from 'three';
import { ICE_HULL, RAMP } from '../core/ferry.js';
import { clamp, lerp, smoothstep } from '../core/math.js';
import { PartsBuilder, triangleGeometry, vertexColorMaterial } from './build.js';
import { laneMarks, modelledShip, railing } from './ships.js';

const RED = '#b5382b';
const RED_DARK = '#8f2c23';
const BELT = '#5d2620';
const WHITE = '#f3f0e7';
const SHADE = '#d9d8d0';
const GLASS = '#31474f';
const DECK = '#66756d';
const STEEL = '#5e676b';
const YELLOW = '#e2a93a';
const ORANGE = '#e2632e';
const BLACK = '#24282a';

const { halfLength: L, halfBeam: B, lanes, deck } = ICE_HULL;
/** How high over the deck the top of the bulwarks is. */
const RAIL = 1.25;
/** How far aft of the bow's tip it has reached its full breadth, and how far out past the deck's end the tip is, at the water. */
const FLARE = { from: L - 9, water: L + 1.9, deck: L + 1 };
/** How far the hull reaches out at each end at the water. */
export const REACH = { bow: FLARE.water, stern: L };

/**
 * How far out either side the hull is at the water, `ahead` metres forward of its middle (aft below
 * 0), or -1 where there is none: a rounded bow, straight sides and a square stern with round corners.
 */
export function hullAt(ahead) {
  if (ahead > FLARE.water || ahead < -L) return -1;
  if (ahead > FLARE.from)
    return B * Math.max(0, 1 - ((ahead - FLARE.from) / (FLARE.water - FLARE.from)) ** 2.2) ** (1 / 2.2);
  return ahead < -L + 5 ? B * (1 - 0.1 * ((-L + 5 - ahead) / 5) ** 2) : B;
}

/** The same at the deck, whose bow is blunter, to take the ramp's breadth. */
function deckAt(ahead) {
  if (ahead > FLARE.from)
    return B * Math.max(0, 1 - ((ahead - FLARE.from) / (FLARE.deck - FLARE.from)) ** 3) ** (1 / 3);
  return ahead < -L + 5 ? B * (1 - 0.06 * ((-L + 5 - ahead) / 5) ** 2) : B;
}

/** Where the hull is drawn from, stern to bow, each a share of the way (see `along`). */
const STATIONS = [-1, -0.95, -0.9, -0.82, -0.4, 0, 0.4, 0.667, 0.74, 0.81, 0.87, 0.92, 0.96, 0.985, 1];

/** How far forward the deck's edge is at the share `t` of the way to the bow. */
const tipAt = t => lerp(FLARE.from, FLARE.deck, (t - 0.667) / 0.333);

/** The outer hull from under the water up to the top of the bulwarks, but for the gates in them at either end, and the decks. */
function hullGeometry() {
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  // A flat piece with any number of corners, left out where they fall together, as at the bow's tip.
  const piece = (side, corners, paint) => {
    const own = corners.filter((p, i) => {
      const q = corners[(i + 1) % corners.length];
      return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-4;
    });
    if (side < 0) own.reverse();
    color.set(paint);
    for (let i = 1; i + 1 < own.length; i++) {
      positions.push(...own[0], ...own[i], ...own[i + 1]);
      for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
    }
  };
  // Each level: how high, how far forward the bow's tip is at it, and how far out it is there.
  const tip = (t, end) =>
    t <= 0 ? t * L : t < 0.667 ? (t / 0.667) * FLARE.from : lerp(FLARE.from, end, (t - 0.667) / 0.333);
  const under = t => ({
    z: tip(t, L - 5),
    half: hullAt(tip(t, FLARE.water)) * (t > 0.667 ? lerp(0.9, 0.62, (t - 0.667) / 0.333) : 0.9),
  });
  const water = t => ({ z: tip(t, FLARE.water), half: hullAt(tip(t, FLARE.water)) });
  const top = t => ({ z: tip(t, FLARE.deck), half: deckAt(tip(t, FLARE.deck)) });
  const between = (a, b, k) => t => {
    const [p, q] = [a(t), b(t)];
    return { z: lerp(p.z, q.z, k), half: lerp(p.half, q.half, k) };
  };
  /** The deck itself, a little under where the wheels are. */
  const floor = deck - 0.02;
  const rail = deck + RAIL;
  const levels = [
    { y: -3, at: under, paint: BELT },
    { y: -0.2, at: water, paint: BELT },
    { y: 0.55, at: between(water, top, 0.35), paint: RED_DARK },
    { y: floor, at: top, paint: RED },
    { y: rail, at: top, paint: RED },
  ];
  const upper = levels.length - 1;
  /** Whether the bulwarks reach as far forward as the share `t`: past there the bow gate stands instead. */
  const walled = t => top(t).half >= lanes + 0.2;
  for (const side of [-1, 1]) {
    const at = (half, y, z) => [side * half, y, -z];
    for (let k = 0; k + 1 < STATIONS.length; k++) {
      const [t0, t1] = [STATIONS[k], STATIONS[k + 1]];
      const [a, b] = [top(t0), top(t1)];
      const bulwark = walled(t0) && walled(t1);
      for (let i = 0; i < (bulwark ? upper : upper - 1); i++) {
        const [low, high] = [levels[i], levels[i + 1]];
        const point = (level, t) => {
          const { z, half } = level.at(t);
          return at(half, level.y, z);
        };
        piece(side, [point(low, t0), point(low, t1), point(high, t1), point(high, t0)], high.paint);
      }
      // The deck between the bulwarks, and out over the bow under the ramp.
      const [ha, hb] = [Math.min(a.half, lanes), Math.min(b.half, lanes)];
      piece(side, [at(0, floor, a.z), at(ha, floor, a.z), at(hb, floor, b.z), at(0, floor, b.z)], DECK);
      if (!bulwark) {
        piece(side, [at(ha, floor, a.z), at(a.half, floor, a.z), at(b.half, floor, b.z), at(hb, floor, b.z)], DECK);
        // The forward end of the bulwark.
        if (walled(t0)) {
          const end = [at(lanes, floor, a.z), at(lanes, rail, a.z), at(a.half, rail, a.z), at(a.half, floor, a.z)];
          piece(side, end, RED);
        }
        continue;
      }
      // The tops of the bulwarks, and the walls along the deck between them.
      const cap = [at(lanes, rail, a.z), at(a.half, rail, a.z), at(b.half, rail, b.z), at(lanes, rail, b.z)];
      piece(side, cap, SHADE);
      const wall = [at(lanes, floor, a.z), at(lanes, rail, a.z), at(lanes, rail, b.z), at(lanes, floor, b.z)];
      piece(side, wall, WHITE);
    }
    // Across the stern, under its gate and either side of it.
    for (let i = 0; i + 1 < upper; i++) {
      const [low, high] = [levels[i], levels[i + 1]];
      const [p, q] = [low.at(-1).half, high.at(-1).half];
      const corners = [at(0, low.y, -L), at(p, low.y, -L), at(q, high.y, -L), at(0, high.y, -L)];
      // The deck's edge is in two lengths there: across the deck, and under the end of the bulwark.
      if (high.y === floor) corners.splice(3, 0, at(lanes, floor, -L));
      piece(side, corners, high.paint);
    }
    const d = top(-1).half;
    piece(side, [at(lanes, floor, -L), at(d, floor, -L), at(d, rail, -L), at(lanes, rail, -L)], RED);
  }
  return triangleGeometry(positions, colors);
}

/** The gate in the bow's bulwark, curved round with it, its foot at y 0. */
function bowGate() {
  const positions = [];
  const colors = [];
  const [red, white] = [new THREE.Color(RED), new THREE.Color(WHITE)];
  const STEPS = 12;
  // As far out either way as the bulwarks begin (see hullGeometry).
  const wide = Math.min(
    ...STATIONS.filter(t => t > 0.667)
      .map(t => deckAt(tipAt(t)))
      .filter(half => half >= lanes + 0.2),
  );
  const at = k => {
    const x = lerp(-wide, wide, k / STEPS);
    // How far forward the deck's edge is that far out.
    const reach = (1 - (Math.abs(x) / B) ** 3) ** (1 / 3);
    return { x, z: -(FLARE.from + (FLARE.deck - FLARE.from) * reach) };
  };
  const quad = (a, b, c, d, color) => {
    for (const p of [a, b, c, a, c, d]) positions.push(...p);
    for (let i = 0; i < 6; i++) colors.push(color.r, color.g, color.b);
  };
  const thick = 0.22;
  for (let k = 0; k < STEPS; k++) {
    const [p, q] = [at(k), at(k + 1)];
    const [top, inside] = [RAIL + 0.04, thick];
    quad([p.x, 0, p.z], [p.x, top, p.z], [q.x, top, q.z], [q.x, 0, q.z], red);
    quad([q.x, 0, q.z + inside], [q.x, top, q.z + inside], [p.x, top, p.z + inside], [p.x, 0, p.z + inside], white);
    quad([p.x, top, p.z], [p.x, top, p.z + inside], [q.x, top, q.z + inside], [q.x, top, q.z], white);
    quad([p.x, 0, p.z], [q.x, 0, q.z], [q.x, 0, q.z + inside], [p.x, 0, p.z + inside], red);
  }
  for (const [end, p] of [
    [-1, at(0)],
    [1, at(STEPS)],
  ]) {
    const corners = [
      [p.x, 0, p.z],
      [p.x, 0, p.z + thick],
      [p.x, RAIL + 0.04, p.z + thick],
      [p.x, RAIL + 0.04, p.z],
    ];
    quad(...(end < 0 ? corners : corners.reverse()), red);
  }
  return triangleGeometry(positions, colors);
}

/** What stands on the hull: the rails, the superstructure on its legs, the bridge, funnels, boats, crane and mast. */
function upperworks(parts, glass) {
  const top = deck + RAIL;
  for (const sx of [-1, 1]) {
    // A rail along the outside of the bulwark forward, clear of the crane.
    for (let z = -15; z <= 2; z += 2.4) parts.box(0.07, 0.85, 0.07, WHITE, { x: sx * (B - 0.18), y: top + 0.42, z });
    for (const y of [0.45, 0.85]) parts.box(0.06, 0.06, 17, WHITE, { x: sx * (B - 0.18), y: top + y, z: -6.4 });
    // Bollards on the bulwark, and an anchor either side of the bow.
    for (const z of [-17.2, 19.5, 23.5]) {
      parts.box(0.28, 0.4, 0.28, BLACK, { x: sx * (lanes + 1.3), y: top + 0.2, z });
      parts.box(0.28, 0.4, 0.28, BLACK, { x: sx * (lanes + 1.3), y: top + 0.2, z: z + 0.6 });
    }
    parts.box(0.2, 0.9, 0.2, BLACK, { x: sx * 8.16, y: 1.1, z: -21.9, rz: sx * -0.17 });
    parts.box(0.22, 0.2, 0.9, BLACK, { x: sx * 8.11, y: 0.7, z: -21.9 });
    // The leg on each side, with a door and round windows, and yellow edges where the cars go by.
    parts.box(2.9, 4.1, 13.6, WHITE, { x: sx * (lanes + 1.45), y: top + 2.05, z: 11 });
    parts.box(0.06, 4.9, 0.4, YELLOW, { x: sx * (lanes - 0.02), y: deck + 2.6, z: 4.35 });
    parts.box(0.06, 4.9, 0.4, YELLOW, { x: sx * (lanes - 0.02), y: deck + 2.6, z: 17.65 });
    parts.box(0.05, 1.9, 0.9, SHADE, { x: sx * (lanes - 0.01), y: deck + 1, z: 11 });
    for (let z = 6; z <= 16; z += 2) {
      glass.add(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 8), GLASS, {
        x: sx * (lanes + 2.92),
        y: top + 2.3,
        z,
        rz: Math.PI / 2,
      });
    }
    // An enclosed orange lifeboat high on each side, in its davits.
    parts.box(1.5, 1.1, 5, ORANGE, { x: sx * 8.1, y: deck + 8.7, z: 11.6 });
    parts.box(1.1, 0.6, 3.9, ORANGE, { x: sx * 8.1, y: deck + 9.45, z: 11.6 });
    parts.box(1.54, 0.12, 5.04, WHITE, { x: sx * 8.1, y: deck + 8.75, z: 11.6 });
    for (const z of [9.9, 13.3]) {
      parts.box(1.9, 0.14, 0.16, STEEL, { x: sx * 7.7, y: deck + 10.2, z });
      parts.box(0.14, 2.35, 0.14, STEEL, { x: sx * 6.9, y: deck + 9.1, z });
      // What the boat hangs by.
      parts.box(0.06, 0.6, 0.06, STEEL, { x: sx * 8.1, y: deck + 9.95, z });
    }
    // The funnels, side by side, red with a white band and black tops.
    parts.box(1.7, 3.2, 2.6, RED, { x: sx * 3.4, y: deck + 12.2, z: 14.6 });
    parts.box(1.74, 0.5, 2.64, WHITE, { x: sx * 3.4, y: deck + 12.6, z: 14.6 });
    parts.box(1.76, 0.5, 2.66, BLACK, { x: sx * 3.4, y: deck + 13.75, z: 14.6 });
    // A searchlight on each wing of the bridge.
    parts.box(0.16, 0.85, 0.12, STEEL, { x: sx * 8.2, y: deck + 13.5, z: 4.95 });
    glass.box(0.5, 0.42, 0.36, '#e9e4cf', { x: sx * 8.2, y: deck + 14.05, z: 4.9 });
  }
  // The decks across the legs: two rows of windows, and the open deck round the upper one.
  parts.box(2 * B - 0.8, 0.3, 14, SHADE, { y: deck + 5.45, z: 11 });
  parts.box(2 * B - 0.8, 2.3, 13.6, WHITE, { y: deck + 6.7, z: 11 });
  parts.box(2 * B - 0.5, 0.16, 14, SHADE, { y: deck + 7.95, z: 11 });
  parts.box(13, 2.6, 10.4, WHITE, { y: deck + 9.3, z: 10.6 });
  parts.box(13.6, 0.16, 11, SHADE, { y: deck + 10.65, z: 10.6 });
  for (let x = -6.6; x <= 6.7; x += 1.65) glass.box(0.95, 0.8, 0.06, GLASS, { x, y: deck + 6.95, z: 4.18 });
  for (let x = -5.2; x <= 5.3; x += 1.73) glass.box(0.95, 0.85, 0.06, GLASS, { x, y: deck + 9.55, z: 5.38 });
  for (const sx of [-1, 1]) {
    for (let z = 5.8; z <= 16.5; z += 1.8) glass.box(0.06, 0.8, 0.95, GLASS, { x: sx * (B - 0.38), y: deck + 6.95, z });
    for (let z = 6.6; z <= 9; z += 1.7) glass.box(0.06, 0.8, 0.95, GLASS, { x: sx * 6.52, y: deck + 9.55, z });
  }
  for (let x = -7.8; x <= 7.9; x += 2.6) parts.box(0.06, 0.8, 0.06, WHITE, { x, y: deck + 8.4, z: 4.2 });
  parts.box(15.7, 0.06, 0.06, WHITE, { y: deck + 8.8, z: 4.2 });
  // The bridge, out over both sides of the ship, its windows all round leaning out at the top.
  parts.box(2 * B + 0.6, 1.15, 4.8, WHITE, { y: deck + 11.3, z: 7.2 });
  glass.box(2 * B + 0.7, 1.05, 4.9, GLASS, { y: deck + 12.35, z: 7.15 });
  for (let x = -8.4; x <= 8.5; x += 1.68) parts.box(0.14, 1.1, 0.1, WHITE, { x, y: deck + 12.35, z: 4.68 });
  parts.box(2 * B + 1.3, 0.24, 5.6, WHITE, { y: deck + 13, z: 7.1 });
  parts.box(2 * B + 1.32, 0.1, 5.62, RED, { y: deck + 13.16, z: 7.1 });
  // The mast on its roof, with two radar bars, and a crow's nest.
  parts.beam({ x: -0.7, y: deck + 13.1, z: 8.6 }, { x: 0, y: deck + 17.6, z: 8 }, 0.16, WHITE);
  parts.beam({ x: 0.7, y: deck + 13.1, z: 8.6 }, { x: 0, y: deck + 17.6, z: 8 }, 0.16, WHITE);
  parts.beam({ x: 0, y: deck + 13.1, z: 7.3 }, { x: 0, y: deck + 18.6, z: 8 }, 0.18, WHITE);
  parts.box(1.5, 0.9, 1.2, RED, { y: deck + 15.7, z: 8 });
  parts.box(2.6, 0.1, 0.1, WHITE, { y: deck + 17.2, z: 8 });
  // The crane, on the bulwark to port: a stout post, and its boom lying aft along the side.
  const cx = -(lanes + 1.6);
  parts.add(new THREE.CylinderGeometry(0.55, 0.65, 2.4, 10), YELLOW, { x: cx, y: top + 1.2, z: -9.4 });
  parts.box(1.3, 1.2, 1.7, YELLOW, { x: cx, y: top + 2.9, z: -9.4 });
  glass.box(0.5, 0.7, 0.8, GLASS, { x: cx + 0.72, y: top + 3, z: -9.7 });
  parts.beam({ x: cx, y: top + 3.1, z: -9.2 }, { x: cx, y: top + 2.6, z: 1.2 }, 0.45, YELLOW, 0.6);
  parts.beam({ x: cx, y: top + 2.5, z: -8.6 }, { x: cx, y: top + 2.6, z: -4.6 }, 0.18, STEEL);
  parts.box(0.1, 0.9, 0.1, BLACK, { x: cx, y: top + 2, z: 1.1 });
  parts.box(0.34, 0.3, 0.34, RED, { x: cx, y: top + 1.45, z: 1.1 });
  parts.box(0.5, 0.9, 0.5, STEEL, { x: cx, y: top + 0.45, z: 2.6 });
  // Crates lashed on the bulwark opposite, and coiled rope.
  parts.box(1.4, 0.9, 1.8, '#8f7a56', { x: lanes + 1.6, y: top + 0.45, z: -9.6 });
  parts.box(1.2, 0.7, 1.3, '#6f8a93', { x: lanes + 1.6, y: top + 0.35, z: -7.6 });
  parts.add(new THREE.TorusGeometry(0.42, 0.14, 5, 10), '#c9b98f', {
    x: lanes + 1.7,
    y: top + 0.14,
    z: -5,
    rx: Math.PI / 2,
  });
  for (const [sx, z] of [
    [-1, -3.4],
    [1, -2.6],
    [-1, 6],
    [1, 6],
  ]) {
    parts.add(new THREE.TorusGeometry(0.34, 0.09, 6, 12), ORANGE, {
      x: sx * (lanes - 0.06),
      y: deck + 0.72,
      z,
      ry: Math.PI / 2,
    });
  }
}

/** Marks on the deck: dashed lines between the three lanes, and a yellow edge along each bulwark. */
function deckMarks(parts) {
  for (const x of [-lanes / 3, lanes / 3]) {
    for (let z = -L + 1.5; z < L - 1; z += 3) parts.box(0.14, 0.02, 1.6, WHITE, { x, y: deck + 0.005, z });
  }
  for (const sx of [-1, 1]) parts.box(0.16, 0.02, 2 * L, YELLOW, { x: sx * (lanes - 0.14), y: deck + 0.005 });
}

/** The icebreaker from its model (see models/icebreaker.py), with its railings and the marks on its deck, or null if there is none. */
function modelledIcebreaker() {
  const top = deck + RAIL;
  const ship = modelledShip('icebreaker', parts => {
    laneMarks(parts, [-lanes / 3, lanes / 3], L, deck);
    const rail = (points, y, rails = 2) =>
      railing(
        parts,
        points.map(([x, z]) => ({ x, y, z })),
        { every: 1.9, rails },
      );
    for (const side of [-1, 1]) {
      const [out, boats, roof] = [side * (B - 0.2), deck + 7.94, deck + 10.2];
      // Along the outside of the bulwarks forward and round the stern, and along the edges of the decks aft.
      rail([[out, 4.2], [out, -17]], top); // prettier-ignore
      rail([[out, 18.2], [out, 22], [side * 7.8, L - 0.3], [side * (lanes + 0.35), L - 0.3]], top); // prettier-ignore
      rail([[side * 7.95, 10.2], [side * 7.95, 17.55], [side * 0.05, 17.55]], boats, 3); // prettier-ignore
      rail([[side * 6.1, 9.6], [side * 6.1, 16.75], [side * 0.05, 16.75]], roof); // prettier-ignore
    }
    for (const [side, z] of [
      [-1, -3.4],
      [1, -2.6],
    ]) {
      // prettier-ignore
      const ring = new THREE.TorusGeometry(0.32, 0.08, 7, 16);
      parts.add(ring, ORANGE, { x: side * (lanes - 0.09), y: deck + 0.78, z, ry: Math.PI / 2 });
    }
  });
  if (!ship) return null;
  const gates = ['gate.bow', 'gate.stern'].map(name => {
    const gate = ship.part(name);
    gate.position.copy(ship.at(name));
    return gate;
  });
  const plates = [-1, 1].map(end => {
    const plate = ship.part('plate');
    if (end > 0) plate.rotation.y = Math.PI;
    const pivot = new THREE.Group();
    pivot.add(plate);
    return pivot;
  });
  const radar = ship.part('radar');
  radar.position.copy(ship.at('radar'));
  ship.root.add(...gates, ...plates, radar);
  // Clear of the lookout's cabin.
  return { root: ship.root, gates, plates, radar, pennant: [0, 19.7, 8.15], light: ship.light };
}

/** The same built from boxes, for when the file of models could not be had. */
function codeBuiltIcebreaker() {
  const root = new THREE.Group();
  const hull = new THREE.Mesh(hullGeometry(), vertexColorMaterial);
  hull.castShadow = hull.receiveShadow = true;
  const parts = new PartsBuilder({ bevel: 0.05 });
  const glass = new PartsBuilder();
  deckMarks(parts);
  upperworks(parts, glass);
  const lit = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    emissive: '#ffcf87',
    emissiveIntensity: 0,
  });
  const windows = glass.mesh({ material: lit, castShadow: false });
  root.add(hull, parts.mesh(), windows);

  // The gates in the bulwark, bow and stern, which sink into the hull, and the plates that slide out.
  const stern = new PartsBuilder();
  stern.box(2 * lanes + 0.3, RAIL, 0.2, RED, { y: RAIL / 2 });
  stern.box(2 * lanes + 0.26, 0.06, 0.24, WHITE, { y: RAIL });
  const gates = [new THREE.Mesh(bowGate(), vertexColorMaterial), stern.mesh()];
  gates[0].castShadow = true;
  gates[1].position.z = L - 0.14;
  const plates = [-1, 1].map(end => {
    const plate = new PartsBuilder();
    plate.box(2 * lanes - 0.1, 0.16, RAMP, STEEL, { y: -0.08, z: (end * RAMP) / 2 });
    for (const x of [-lanes + 0.16, lanes - 0.16])
      plate.box(0.2, 0.18, RAMP - 0.02, YELLOW, { x, y: -0.075, z: (end * RAMP) / 2 });
    for (let k = 1; k < 5; k++) plate.box(2 * lanes - 0.6, 0.04, 0.08, '#4f575b', { y: 0.01, z: (end * RAMP * k) / 5 });
    const pivot = new THREE.Group();
    pivot.add(plate.mesh({ castShadow: false }));
    return pivot;
  });
  root.add(...gates, ...plates);

  // The radar turning on the mast.
  const bar = new PartsBuilder();
  bar.box(3, 0.24, 0.2, WHITE, {});
  const radar = bar.mesh({ castShadow: false });
  radar.position.set(0, deck + 14.6, 5.9);
  const post = new PartsBuilder();
  post.box(0.3, 1.3, 0.3, WHITE, { y: deck + 13.8, z: 5.9 });
  root.add(radar, post.mesh({ castShadow: false }));
  const light = night => {
    lit.emissiveIntensity = clamp(smoothstep(night, 0.3, 0.7), 0, 1) * 0.95;
  };
  return { root, gates, plates, radar, pennant: [0, deck + 18.4, 8.1], light };
}

/**
 * The icebreaker, in its own frame (front to -Z), as ferryModel's in ferry.js: { root, flag, blocks },
 * and `work(ferry, rest, night)`, which moves its gates and plates as its ramps go up and down (`rest`
 * is how far down a plate slopes on to the quay) and lights its windows at night.
 */
export function icebreakerModel() {
  const { root, gates, plates, radar, pennant, light } = modelledIcebreaker() ?? codeBuiltIcebreaker();
  // A long pennant flying from the mast.
  const flag = new THREE.Group();
  flag.position.set(...pennant);
  const cloth = triangleGeometry(
    [0, 0.35, 0, 0, -0.35, 0, 2.4, 0, 0, 0, 0.35, 0, 2.4, 0, 0, 0, -0.35, 0],
    Array(6).fill([0.72, 0.16, 0.1]).flat(),
  );
  flag.add(new THREE.Mesh(cloth, vertexColorMaterial));
  root.add(flag);

  const top = deck + RAIL;
  const blocks = [
    ...[-1, 1].flatMap(sx => [
      { x: sx * (lanes + 1.6), z: 0, halfX: 1.6, halfZ: L, top },
      { x: sx * (lanes + 1.6), z: 11, halfX: 1.6, halfZ: 6.9, top: deck + 5.4 },
    ]),
    { x: -(lanes + 1.6), z: -4.4, halfX: 0.8, halfZ: 6, top: top + 3.6 },
    // The superstructure on its legs, which the camera comes in under as a roof.
    { x: 0, z: 11, halfX: B, halfZ: 7.2, under: deck + 5.2, always: true },
  ];

  let turned = 0;
  return {
    root,
    flag,
    blocks,
    /** Its ends are closed by low bulwarks, which a car's lamps shine out over. */
    open: true,
    work({ ramps }, rest, night = 0, dt = 0) {
      ramps.forEach((up, i) => {
        const end = i === 0 ? -1 : 1;
        // Going down: the gate first, then the plate out from under the deck, and last on to the quay.
        gates[i].position.y = deck - 0.02 - (RAIL + 0.06) * (1 - smoothstep(up, 0.6, 0.98));
        const out = 1 - smoothstep(up, 0.12, 0.62);
        const flush = 1 - smoothstep(up, 0, 0.16);
        plates[i].position.set(0, deck - 0.2 + 0.2 * flush, end * (L - RAMP * (1 - out)));
        plates[i].rotation.x = end * rest * flush;
        plates[i].visible = out > 0.01;
      });
      light(night);
      turned = (turned + dt * 0.9) % (Math.PI * 2);
      radar.rotation.y = turned;
    },
  };
}
