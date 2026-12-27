// More of the other travellers, out for the day: a camper van with a canoe on its roof, an old
// bonneted coach, a motorcycle whose sidecar has a dog in it, a small open car with two people in
// it, an old pickup stacked with hay, and a lorry with a racing car on its bed. They are built as
// the ones in traffic.js and travellers.js are, and take turns with those on the roads (see
// `kinds` there).
import * as THREE from 'three';
import { PartsBuilder } from '../world/build.js';
import { BEVEL, loft, wipers } from './car.js';
import { traveller } from './modelledtraveller.js';

const GLASS = '#4b6a6c';
const DARK = '#2f3430';
const STEEL = '#8e9490';
const CREAM = '#efe6cc';
const CHROME = '#b8bcb5';
const SKIN = '#d9a884';
const RUBBER = '#2c3230';

const at = (x, y, z) => ({ x, y, z });
const SIDES = [-1, 1];
/** The corners across a body for loft, from its right-hand ones given from the bottom up. */
const section = right => [...right, ...right.map(([x, y]) => [-x, y]).reverse()];

/** Parts whose boxes are bevelled only where it shows, bumpers too: panes, bars and other thin things are left square. */
class Parts extends PartsBuilder {
  constructor(bevel = BEVEL) {
    super({ bevel });
    this.most = bevel;
  }
  box(width, height, depth, color, transform) {
    const bumper = width > 1.2 && height < 0.25 && height >= 0.1 && depth < 0.25 && depth >= 0.1;
    this.bevel = Math.min(width, height, depth) < 0.24 && !bumper ? 0 : this.most;
    return super.box(width, height, depth, color, transform);
  }

  /** Everything built, for the number plates to be added to with their edges bevelled as on the others. */
  built() {
    const parts = new PartsBuilder({ bevel: this.most });
    parts.parts.push(...this.parts);
    return parts;
  }
}

/** Someone sitting with their hips at (x, y, z), facing -Z, hands held out to `reach` ahead of them. */
function sitter(parts, x, y, z, { coat, hair, cap = null, reach = 0.4 }) {
  parts.box(0.4, 0.5, 0.24, coat, { x, y: y + 0.27, z });
  parts.add(new THREE.IcosahedronGeometry(0.13, 1), SKIN, { x, y: y + 0.66, z: z - 0.01, sy: 1.15 });
  parts.add(new THREE.IcosahedronGeometry(0.145, 1), cap ?? hair, { x, y: y + 0.71, z: z + 0.025, sy: 1.02 });
  for (const side of SIDES)
    parts.beam(at(x + side * 0.21, y + 0.44, z), at(x + side * 0.14, y + 0.3, z - reach), 0.09, coat);
}

/** A motorhome: a small van's cab under a big pale box with a sage band, a canoe upside down on its roof and a bench of windows. */
export function canoeCamper() {
  const made = traveller('canoecamper');
  if (made) return made;
  const parts = new Parts();
  const pale = '#ece7d8';
  const band = '#7f9f86';
  parts.box(2.0, 0.75, 2.0, pale, { y: 0.92, z: -2.0 }); // the cab
  parts.box(1.86, 0.62, 0.9, pale, { y: 1.55, z: -1.75 });
  parts.box(1.7, 0.6, 0.08, GLASS, { y: 1.62, z: -2.26, rx: -0.42 }); // windscreen
  wipers(parts, { width: 1.7, height: 0.6, depth: 0.08, y: 1.62, z: -2.26, rx: -0.42 });
  for (const x of [-0.95, 0.95]) parts.box(0.03, 0.42, 0.62, GLASS, { x, y: 1.62, z: -1.72 });
  parts.box(2.2, 2.0, 4.3, pale, { y: 1.7, z: 0.85 }); // the box behind, reaching out over the cab
  parts.box(2.14, 0.72, 1.3, pale, { y: 2.33, z: -1.75 });
  parts.box(1.3, 0.3, 0.04, GLASS, { y: 2.36, z: -2.4 });
  parts.box(2.22, 0.2, 4.32, band, { y: 1.18, z: 0.85 });
  for (const z of [-0.25, 1.75]) parts.box(2.23, 0.5, 0.95, GLASS, { y: 1.98, z });
  parts.box(0.06, 1.55, 0.62, '#dcd5c0', { x: 1.1, y: 1.6, z: 0.75 }); // the door
  parts.box(1.1, 0.5, 0.04, GLASS, { y: 2.0, z: 3.0 });
  parts.box(2.1, 0.2, 0.22, '#8e8b80', { y: 0.62, z: -3.02 });
  parts.box(2.26, 0.2, 0.22, '#8e8b80', { y: 0.66, z: 2.98 });
  // The canoe, keel up on two bars, strapped down to them.
  parts.add(new THREE.SphereGeometry(1, 12, 6), '#b5533c', { y: 3.02, z: 0.6, sx: 0.44, sy: 0.27, sz: 2.45 });
  for (const z of [-0.2, 1.4]) {
    parts.box(1.5, 0.09, 0.08, DARK, { y: 2.78, z });
    const strap = [at(-0.56, 2.8, z), at(-0.27, 3.25, z), at(0.27, 3.25, z), at(0.56, 2.8, z)];
    strap.slice(1).forEach((to, i) => parts.beam(strap[i], to, 0.05, CREAM, 0.02));
  }
  return { parts: parts.built(), wheelX: 0.93, wheelZ: [-2.1, 1.75], wheelRadius: 0.42, length: 6.1, lampY: 1.0 };
}

/** An old coach, its bonnet out in front between round wings, cream over deep red, with a rack of cases on the roof. */
export function oldCoach() {
  const made = traveller('oldcoach');
  if (made) return made;
  const parts = new Parts();
  const red = '#8f3b35';
  // The body, red below a bright strip and cream above, drawn in to the roof and rounded at the back.
  const ends = [
    [-2.35, 1.04, 2.62],
    [-1.9, 1.13, 2.74],
    [3.3, 1.13, 2.74],
    [3.95, 1, 2.5],
  ];
  const slices = corners => loft(ends.map(([z, half, high]) => [z, section(corners(half, high))]));
  parts.add(
    slices(half => [
      [half - 0.05, 0.6],
      [half, 1.42],
    ]),
    red,
  );
  parts.add(
    slices((half, high) => [
      [half, 1.42],
      [half - 0.05, 2.2],
      [half * 0.72, high],
    ]),
    CREAM,
  );
  for (const side of SIDES) parts.beam(at(side * 1.13, 1.42, -1.9), at(side * 1.13, 1.42, 3.3), 0.03, CHROME, 0.06);
  // Windows along the sides between cream posts, a split windscreen and a small pane at the back.
  parts.box(2.21, 0.56, 4.9, GLASS, { y: 1.86, z: 0.8 });
  for (let z = -0.85; z <= 2.8; z += 0.82) parts.box(2.24, 0.58, 0.1, CREAM, { y: 1.86, z });
  parts.box(1.7, 0.66, 0.08, GLASS, { y: 2.0, z: -2.36 });
  wipers(parts, { width: 1.7, height: 0.66, depth: 0.08, y: 2.0, z: -2.36 });
  parts.box(0.07, 0.68, 0.1, CREAM, { y: 2.0, z: -2.37 });
  parts.box(1.1, 0.4, 0.06, GLASS, { y: 1.95, z: 3.95 });
  // The bonnet, narrowing to a tall grille, with a round wing over each front wheel.
  const nose = (z, half, high) => [
    z,
    section([
      [half, 0.62],
      [half, high - 0.2],
      [half * 0.62, high],
    ]),
  ];
  parts.add(loft([nose(-3.85, 0.42, 1.42), nose(-2.3, 0.72, 1.62)]), red);
  parts.box(0.62, 0.7, 0.08, CHROME, { y: 1.0, z: -3.87 });
  for (const x of [-0.18, -0.06, 0.06, 0.18]) parts.box(0.05, 0.44, 0.03, DARK, { x, y: 1.06, z: -3.92 });
  for (const side of SIDES) {
    const x = side * 0.88;
    const wing = [
      [0.72, -3.85],
      [1.05, -3.62],
      [1.17, -3.15],
      [1.05, -2.68],
      [0.72, -2.4],
    ];
    wing.slice(1).forEach(([y, z], i) => parts.beam(at(x, wing[i][0], wing[i][1]), at(x, y, z), 0.42, red, 0.07));
  }
  parts.box(2.1, 0.18, 0.2, CHROME, { y: 0.6, z: -4.02 });
  parts.box(2.1, 0.18, 0.2, CHROME, { y: 0.6, z: 4.0 });
  // The rack, with cases and a rolled blanket.
  for (const x of [-0.7, 0.7]) parts.box(0.05, 0.05, 2.7, CHROME, { x, y: 2.9, z: 1.9 });
  for (const z of [0.7, 1.9, 3.1]) parts.box(1.44, 0.14, 0.05, CHROME, { y: 2.82, z });
  parts.box(0.62, 0.26, 0.85, '#8a5a38', { x: -0.3, y: 3.01, z: 1.2 });
  parts.box(0.5, 0.32, 0.7, '#5d6f78', { x: 0.32, y: 3.04, z: 1.5 });
  parts.box(0.8, 0.24, 0.6, '#b98d4f', { x: -0.1, y: 3.0, z: 2.9 });
  return {
    parts: parts.built(),
    wheelX: 0.92,
    wheelZ: [-3.12, 2.35],
    wheelRadius: 0.5,
    length: 8.1,
    lampX: 0.62,
    lampY: 1.12,
    lampZ: -3.87,
    lampSize: [0.2, 0.2],
  };
}

/** A small open car from the 1960s in pale yellow, two people in it unless it is `parked`, and a picnic basket behind them. */
export function convertible({ parked = false } = {}) {
  const made = traveller('convertible', { without: parked ? ['people'] : [] });
  if (made) return made;
  const parts = new Parts();
  const paint = '#e3cd82';
  // One body from nose to tail, dipping at the doors, the cockpit let down into it.
  const slice = (z, half, low, high, cut = null) => [
    z,
    section([
      [half - 0.06, low],
      [half, low + (high - low) * 0.5],
      [half - 0.05, high - 0.05],
      [half - 0.14, high],
      [half - 0.2, cut ?? high],
    ]),
  ];
  parts.add(
    loft([
      slice(-1.86, 0.58, 0.45, 0.72),
      slice(-1.7, 0.7, 0.36, 0.82),
      slice(-1.1, 0.76, 0.34, 0.92),
      slice(-0.42, 0.76, 0.34, 0.95),
      slice(-0.41, 0.76, 0.34, 0.95, 0.5),
      slice(0.2, 0.76, 0.34, 0.88, 0.5),
      slice(0.8, 0.76, 0.34, 0.93, 0.5),
      slice(0.81, 0.76, 0.34, 0.93),
      slice(1.6, 0.7, 0.38, 0.86),
      slice(1.84, 0.6, 0.46, 0.76),
    ]),
    paint,
  );
  parts.box(1.1, 0.03, 1.18, '#4a3428', { y: 0.51, z: 0.2 });
  parts.box(1.1, 0.4, 0.14, '#7a4a2f', { y: 0.72, z: 0.66, rx: 0.15 }); // the seats
  parts.box(1.1, 0.13, 0.46, '#7a4a2f', { y: 0.57, z: 0.36 });
  parts.box(1.06, 0.16, 0.12, '#7a4a2f', { y: 0.86, z: -0.36 }); // dashboard
  // The windscreen in its bright frame, the wheel, and the hood folded behind the seats.
  parts.box(1.08, 0.3, 0.02, '#9db7b6', { y: 1.1, z: -0.36, rx: 0.42 });
  parts.box(1.14, 0.035, 0.04, CHROME, { y: 1.24, z: -0.295, rx: 0.42 });
  for (const x of [-0.56, 0.56]) parts.box(0.035, 0.34, 0.04, CHROME, { x, y: 1.09, z: -0.36, rx: 0.42 });
  parts.add(new THREE.TorusGeometry(0.15, 0.016, 4, 12), DARK, { x: -0.28, y: 0.93, z: -0.16, rx: -0.4 });
  parts.beam(at(-0.28, 0.93, -0.16), at(-0.28, 0.87, -0.34), 0.03, DARK);
  for (const turn of [0, Math.PI / 2])
    parts.box(0.28, 0.02, 0.012, CHROME, { x: -0.28, y: 0.93, z: -0.16, rx: -0.4, rz: turn });
  parts.box(1.16, 0.12, 0.24, CREAM, { y: 0.97, z: 0.94 });
  if (!parked) sitter(parts, -0.28, 0.56, 0.44, { coat: '#54707e', cap: '#c9b48a', reach: 0.52 });
  if (!parked) sitter(parts, 0.28, 0.56, 0.44, { coat: '#b5674f', hair: '#6b4630', reach: 0.2 });
  // The basket strapped on the boot, with a check cloth over its edge.
  parts.box(0.62, 0.22, 0.4, '#b08a55', { y: 1.0, z: 1.38 });
  parts.box(0.66, 0.05, 0.44, '#9a7443', { y: 1.13, z: 1.38 });
  parts.box(0.2, 0.05, 0.46, '#c9584a', { x: 0.12, y: 1.135, z: 1.38 });
  // A bright grille and bumpers.
  parts.box(0.72, 0.14, 0.05, CHROME, { y: 0.62, z: -1.87 });
  parts.box(1.3, 0.1, 0.1, CHROME, { y: 0.46, z: -1.93 });
  parts.box(1.3, 0.1, 0.1, CHROME, { y: 0.48, z: 1.89 });
  return {
    parts: parts.built(),
    wheelX: 0.72,
    wheelZ: [-1.18, 1.18],
    wheelRadius: 0.33,
    wheelWidths: [0.24, 0.24],
    length: 3.95,
    lampX: 0.5,
    lampY: 0.72,
    lampZ: -1.8,
    lampSize: [0.18, 0.18],
  };
}

/** A rounded old pickup in faded blue, its bed stacked with bales of hay. */
export function hayPickup() {
  const made = traveller('haypickup');
  if (made) return made;
  const parts = new Parts();
  const paint = '#7d9cab';
  const wood = '#9a7a52';
  const nose = (z, half, high) => [
    z,
    section([
      [half, 0.62],
      [half, high - 0.24],
      [half * 0.66, high],
    ]),
  ];
  parts.add(loft([nose(-2.25, 0.5, 1.3), nose(-2.0, 0.62, 1.42), nose(-1.0, 0.76, 1.5)]), paint); // bonnet
  parts.add(
    loft([
      [
        -1.02,
        section([
          [0.9, 0.62],
          [0.92, 1.45],
          [0.78, 1.62],
        ]),
      ],
      [
        -0.8,
        section([
          [0.92, 0.62],
          [0.94, 1.45],
          [0.74, 2.05],
        ]),
      ],
      [
        -0.55,
        section([
          [0.92, 0.62],
          [0.94, 1.45],
          [0.72, 2.16],
        ]),
      ],
      [
        0.3,
        section([
          [0.92, 0.62],
          [0.94, 1.45],
          [0.72, 2.14],
        ]),
      ],
      [
        0.42,
        section([
          [0.9, 0.62],
          [0.92, 1.45],
          [0.7, 2.02],
        ]),
      ],
    ]),
    paint,
  );
  parts.box(1.3, 0.44, 0.05, GLASS, { y: 1.83, z: -0.92, rx: 0.42 }); // windscreen
  wipers(parts, { width: 1.3, height: 0.44, depth: 0.05, y: 1.83, z: -0.92, rx: 0.42 });
  for (const side of SIDES) {
    parts.box(0.04, 0.4, 0.78, GLASS, { x: side * 0.862, y: 1.76, z: -0.15, rz: side * 0.31 });
    // Round wings over the wheels.
    for (const [z, x] of [
      [-1.5, 0.84],
      [1.4, 0.92],
    ]) {
      const wing = [
        [0.6, -0.62],
        [1.0, -0.42],
        [1.1, 0],
        [1.0, 0.42],
        [0.6, 0.62],
      ];
      wing
        .slice(1)
        .forEach(([y, dz], i) =>
          parts.beam(at(side * x, wing[i][0], z + wing[i][1]), at(side * x, y, z + dz), 0.36, paint, 0.07),
        );
    }
  }
  parts.box(0.8, 0.42, 0.06, CREAM, { y: 1.0, z: -2.27 }); // grille
  for (let i = -2; i <= 2; i++) parts.box(0.05, 0.36, 0.04, DARK, { x: i * 0.15, y: 1.0, z: -2.3 });
  parts.box(1.9, 0.18, 0.18, CHROME, { y: 0.64, z: -2.4 });
  parts.box(1.8, 0.18, 0.18, CHROME, { y: 0.64, z: 2.4 });
  // The bed: boards on a frame, with low sides.
  parts.box(1.1, 0.2, 2.0, DARK, { y: 0.72, z: 1.35 });
  parts.box(1.76, 0.1, 1.95, wood, { y: 1.12, z: 1.4 });
  for (const x of [-0.9, 0.9]) parts.box(0.06, 0.34, 1.98, '#86683f', { x, y: 1.25, z: 1.4 });
  parts.box(1.76, 0.36, 0.06, '#86683f', { y: 1.26, z: 2.36 });
  // Bales two abreast and two deep, and one more on top.
  const straw = ['#e0c46a', '#d6b85c', '#e8cf7a'];
  for (let level = 0; level < 2; level++)
    for (const x of [-0.43, 0.43])
      for (let k = 0; k < 3; k++)
        parts.box(0.84, 0.42, 0.6, straw[(k + level + (x > 0 ? 1 : 0)) % 3], {
          x,
          y: 1.4 + level * 0.43,
          z: 0.78 + k * 0.62,
        });
  parts.box(0.84, 0.42, 0.6, straw[1], { x: 0.1, y: 2.26, z: 1.4, ry: 0.12 });
  return {
    parts: parts.built(),
    wheelX: 0.86,
    wheelZ: [-1.5, 1.4],
    wheelRadius: 0.44,
    wheelWidths: [0.28, 0.28],
    length: 4.8,
    lampX: 0.62,
    lampY: 1.12,
    lampZ: -2.16,
    lampSize: [0.2, 0.2],
  };
}

/** The motorcycle's rider, over its saddle at `x`, leaning to the bar behind the front wheel at `front`, knees to the tank. */
function rider(parts, x, front) {
  parts.box(0.4, 0.54, 0.26, '#6b5a43', { x, y: 1.17, z: 0.3, rx: -0.22 });
  for (const side of SIDES) {
    parts.beam(at(x + side * 0.22, 1.34, 0.24), at(x + side * 0.31, 1.08, front + 0.5), 0.09, '#6b5a43');
    parts.beam(at(x + side * 0.13, 0.94, 0.34), at(x + side * 0.23, 0.78, -0.08), 0.13, '#46525e');
    parts.beam(at(x + side * 0.23, 0.78, -0.08), at(x + side * 0.22, 0.36, 0.14), 0.1, '#46525e');
    parts.box(0.1, 0.1, 0.26, DARK, { x: x + side * 0.22, y: 0.32, z: 0.1 });
  }
  parts.add(new THREE.IcosahedronGeometry(0.12, 1), SKIN, { x, y: 1.57, z: 0.2 });
  parts.add(new THREE.IcosahedronGeometry(0.155, 1), CREAM, { x, y: 1.62, z: 0.235 });
  parts.box(0.2, 0.06, 0.04, DARK, { x, y: 1.59, z: 0.085 }); // goggles
}

/**
 * A motorcycle with a sidecar, both in dark green: a rider in a cream helmet, unless it is `parked`,
 * and a dog sitting up in the sidecar.
 */
export function sidecar({ parked = false } = {}) {
  const made = traveller('sidecar', { without: parked ? ['rider'] : [] });
  if (made) return made;
  const parts = new Parts(0.02);
  const green = '#456353';
  const x = -0.42;
  const [front, back] = [-0.72, 0.7];
  // The motorcycle: fork, frame, tank, saddle, the engine with a barrel out to either side, and a silencer.
  for (const side of [-0.1, 0.1]) parts.beam(at(x + side, 0.36, front), at(x + side, 0.98, front + 0.3), 0.04, CHROME);
  parts.beam(at(x, 0.9, front + 0.28), at(x, 0.45, -0.18), 0.06, DARK);
  parts.beam(at(x, 0.45, -0.18), at(x, 0.36, back), 0.06, DARK);
  parts.beam(at(x, 0.84, front + 0.34), at(x, 0.7, 0.55), 0.06, DARK);
  parts.box(0.28, 0.22, 0.56, green, { x, y: 0.86, z: -0.16 });
  parts.box(0.286, 0.05, 0.5, CREAM, { x, y: 0.87, z: -0.16 });
  parts.box(0.24, 0.1, 0.62, '#3a2a22', { x, y: 0.86, z: 0.42 });
  parts.box(0.26, 0.32, 0.42, STEEL, { x, y: 0.46, z: 0.02 });
  for (const side of SIDES) parts.box(0.16, 0.15, 0.18, CHROME, { x: x + side * 0.2, y: 0.44, z: -0.1 });
  parts.beam(at(x - 0.2, 0.32, 0), at(x - 0.2, 0.34, 0.98), 0.08, CHROME);
  parts.beam(at(x - 0.36, 1.06, front + 0.48), at(x + 0.36, 1.06, front + 0.48), 0.04, DARK); // handlebar
  parts.add(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 10), green, { x, y: 0.94, z: front + 0.16, rx: Math.PI / 2 });
  for (const z of [front, back]) {
    // A mudguard close over each wheel.
    const guard = [-0.35, 0.35, 1.05, 1.7].map(a => at(x, 0.35 + Math.sin(a + 0.5) * 0.4, z + Math.cos(a + 0.5) * 0.4));
    guard.slice(1).forEach((to, i) => parts.beam(guard[i], to, 0.17, green, 0.025));
  }
  parts.box(0.12, 0.06, 0.04, '#ad3f28', { x, y: 0.68, z: back + 0.41 });
  if (!parked) rider(parts, x, front);
  // The sidecar, like a small boat with a pointed nose, on its own wheel and two struts.
  const c = 0.42;
  const slice = (z, half, low, high, cut = high) => [
    z,
    [
      [half * 0.6, low],
      [half, low + (high - low) * 0.55],
      [half * 0.86, high],
      [half * 0.7, cut],
      [-half * 0.7, cut],
      [-half * 0.86, high],
      [-half, low + (high - low) * 0.55],
      [-half * 0.6, low],
    ].map(([dx, y]) => [c + dx, y]),
  ];
  parts.add(
    loft([
      slice(-1.12, 0.06, 0.42, 0.52),
      slice(-0.86, 0.2, 0.34, 0.64),
      slice(-0.3, 0.31, 0.3, 0.78),
      slice(-0.29, 0.31, 0.3, 0.78, 0.4),
      slice(0.42, 0.32, 0.3, 0.8, 0.4),
      slice(0.43, 0.32, 0.3, 0.8),
      slice(0.82, 0.24, 0.36, 0.72),
    ]),
    green,
  );
  parts.box(0.44, 0.02, 0.7, '#3a2a22', { x: c, y: 0.41, z: 0.07 });
  parts.box(0.46, 0.2, 0.02, '#9db7b6', { x: c, y: 0.88, z: -0.3, rx: 0.4 });
  parts.box(0.32, 0.13, 0.4, RUBBER, { x: c + 0.43, y: 0.72, z: 0.2, rx: 0.02 }); // its mudguard
  for (const z of [-0.2, 0.42]) parts.beam(at(x, 0.42, z), at(c, 0.36, z), 0.05, DARK);
  parts.beam(at(c, 0.36, 0.2), at(c + 0.42, 0.33, 0.2), 0.05, DARK);
  // The dog, brown with a pale muzzle and a red scarf, looking ahead over the screen.
  const dog = '#8a5f3c';
  parts.box(0.26, 0.42, 0.28, dog, { x: c, y: 0.72, z: 0.16, rx: -0.12 });
  parts.box(0.29, 0.08, 0.3, '#b5433a', { x: c, y: 0.93, z: 0.12 });
  parts.box(0.24, 0.23, 0.25, dog, { x: c, y: 1.07, z: 0.07 });
  parts.box(0.13, 0.11, 0.16, '#e6d8bd', { x: c, y: 1.02, z: -0.11 });
  parts.box(0.05, 0.04, 0.03, DARK, { x: c, y: 1.06, z: -0.195 });
  for (const side of SIDES) {
    parts.box(0.06, 0.17, 0.1, '#6b4629', { x: c + side * 0.14, y: 1.06, z: 0.1, rz: side * 0.25 });
    parts.box(0.03, 0.03, 0.02, DARK, { x: c + side * 0.06, y: 1.11, z: -0.06 });
  }
  return {
    parts: parts.built(),
    plated: true,
    wheelsAt: [
      { x, z: front, radius: 0.35, width: 0.13 },
      { x, z: back, radius: 0.35, width: 0.14 },
      { x: c + 0.44, z: 0.2, radius: 0.33, width: 0.13 },
    ],
    wheelX: 0.6,
    wheelZ: [front, back],
    wheelRadius: 0.35,
    length: 2.3,
    lampShape: new THREE.CylinderGeometry(0.085, 0.085, 0.02, 10)
      .rotateX(Math.PI / 2)
      .translate(x, 0.94, front + 0.085),
  };
}

/** A single-seater racing car in few parts, standing on a deck `deck` high with its middle `z` along. */
function carriedRacer(parts, deck, z, paint) {
  const slim = new PartsBuilder();
  const lines = [
    [-2.4, 0.08, 0.16, 0.26],
    [-1.4, 0.17, 0.18, 0.5],
    [-0.5, 0.28, 0.14, 0.64],
    [0.3, 0.3, 0.14, 0.7],
    [1.3, 0.16, 0.18, 0.46],
    [1.9, 0.1, 0.24, 0.38],
  ];
  slim.add(
    loft(
      lines.map(([dz, half, low, high]) => [
        z + dz,
        section([
          [half * 0.8, deck + low],
          [half, deck + (low + high) / 2],
          [half * 0.8, deck + high],
        ]),
      ]),
    ),
    paint,
  );
  slim.add(
    loft([
      [
        z + 0.25,
        section([
          [0.12, deck + 0.6],
          [0.1, deck + 1.0],
        ]),
      ],
      [
        z + 0.6,
        section([
          [0.16, deck + 0.5],
          [0.09, deck + 1.02],
        ]),
      ],
      [
        z + 1.75,
        section([
          [0.06, deck + 0.35],
          [0.02, deck + 0.7],
        ]),
      ],
    ]),
    paint,
  );
  for (const side of SIDES) {
    slim.box(0.42, 0.34, 1.35, paint, { x: side * 0.47, y: deck + 0.38, z: z + 0.35 });
    slim.box(0.36, 0.2, 0.02, DARK, { x: side * 0.47, y: deck + 0.42, z: z - 0.335 });
    slim.box(0.025, 0.26, 0.46, paint, { x: side * 0.9, y: deck + 0.22, z: z - 2.35 });
    slim.box(0.03, 0.5, 0.42, paint, { x: side * 0.5, y: deck + 0.82, z: z + 2.0 });
    slim.beam(at(side * 0.14, deck + 0.9, z - 0.05), at(side * 0.24, deck + 0.74, z + 0.3), 0.045, DARK);
    for (const [dz, radius, width, x] of [
      [-1.55, 0.33, 0.32, 0.78],
      [1.4, 0.35, 0.4, 0.76],
    ]) {
      const spot = { x: side * x, y: deck + radius, z: z + dz, rz: Math.PI / 2 };
      slim.add(new THREE.CylinderGeometry(radius, radius, width, 14), RUBBER, spot);
      slim.add(new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.02, 10), STEEL, spot);
      slim.beam(at(side * 0.12, deck + 0.36, z + dz), at(side * 0.62, deck + 0.36, z + dz), 0.05, DARK);
      // A strap over each tyre, down to the deck.
      slim.box(0.12, 0.03, 0.62, '#d07a2c', { x: side * x, y: deck + radius * 2 + 0.015, z: z + dz });
    }
  }
  slim.box(1.5, 0.05, 2.0, DARK, { y: deck + 0.12, z: z + 0.35 });
  slim.box(1.8, 0.03, 0.34, DARK, { y: deck + 0.14, z: z - 2.4 });
  slim.box(1.8, 0.03, 0.18, paint, { y: deck + 0.27, z: z - 2.24, rx: -0.3 });
  slim.box(1.0, 0.04, 0.34, DARK, { y: deck + 0.98, z: z + 2.0, rx: -0.12 });
  slim.box(0.1, 0.55, 0.08, DARK, { y: deck + 0.62, z: z + 1.9 });
  slim.beam(at(0, deck + 0.62, z - 0.62), at(0, deck + 0.92, z - 0.36), 0.045, DARK);
  for (const side of SIDES) slim.beam(at(0, deck + 0.92, z - 0.37), at(side * 0.15, deck + 0.9, z - 0.04), 0.045, DARK);
  slim.box(0.34, 0.02, 0.6, DARK, { y: deck + 0.69, z: z - 0.1 }); // the cockpit's cover
  parts.parts.push(...slim.parts);
}

/** A lorry in deep blue with a pale stripe, taking a red racing car somewhere on its low bed. */
export function racingTransporter() {
  const made = traveller('racingtransporter');
  if (made) return made;
  const parts = new Parts();
  const paint = '#3e5f7d';
  const deck = 1.12;
  parts.box(1.2, 0.35, 8.4, DARK, { y: 0.82, z: 0.2 }); // chassis
  parts.box(2.3, 1.85, 1.9, paint, { y: 1.9, z: -3.4 }); // cab
  parts.box(2.32, 0.16, 1.92, CREAM, { y: 1.62, z: -3.4 });
  parts.box(2.05, 0.8, 0.08, GLASS, { y: 2.34, z: -4.36 }); // windscreen
  wipers(parts, { width: 2.05, height: 0.8, depth: 0.08, y: 2.34, z: -4.36 });
  parts.box(2.32, 0.6, 1.1, GLASS, { y: 2.34, z: -3.6 }); // cab windows
  parts.box(1.4, 0.32, 0.05, DARK, { y: 1.24, z: -4.36 }); // grille
  parts.box(2.4, 0.3, 0.3, DARK, { y: 0.82, z: -4.4 }); // bumper
  parts.box(1.9, 0.3, 1.1, paint, { y: 2.93, z: -3.15, rx: 0.22 }); // the fairing on its roof
  parts.box(2.3, 0.9, 0.1, paint, { y: 1.6, z: -2.28 }); // headboard
  parts.box(2.36, 0.16, 6.7, STEEL, { y: deck - 0.08, z: 1.1 }); // the bed
  for (const x of [-1.12, 1.12]) parts.box(0.07, 0.12, 6.68, paint, { x, y: deck + 0.05, z: 1.1 });
  for (const x of [-0.7, 0.7]) parts.box(0.5, 1.0, 0.08, '#5c615e', { x, y: deck + 0.46, z: 4.42 }); // ramps, folded up
  parts.box(2.36, 0.2, 0.2, '#5c615e', { y: 0.7, z: 4.42 });
  carriedRacer(parts, deck, 1.35, '#b8452f');
  return {
    parts: parts.built(),
    wheelX: 0.97,
    wheelZ: [-3.15, 2.9],
    wheelRadius: 0.5,
    length: 9.0,
    lampY: 1.24,
    lampX: 0.86,
    lampZ: -4.4,
  };
}
