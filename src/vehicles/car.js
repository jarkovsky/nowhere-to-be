// The player's vehicles, each from its model (see modelled.js): the little off-roader and the
// others in the garage, among them a lorry with a trailer and a rally car. They all drive the
// same way. Paint is a separate material so the colour can change; everything else on each
// vehicle is one merged mesh.
import * as THREE from 'three';
import { PartsBuilder, flatMaterial, prism, smoothColorMaterial } from '../world/build.js';
import { detailMap } from '../world/detail.js';
import { whole } from '../core/slices.js';
import { glowMaterial, lampGlow, setGlow } from '../world/glow.js';
import { shadowOnly } from '../world/shadows.js';
import { createLoadSpot } from './loads.js';
import { createBikes } from './bikes.js';
import {
  FLASHERS,
  glassMaterial,
  modelOf,
  modelled,
  modelledWheel,
  satinMaterial,
  satinPaint,
  vehicleAwaited,
} from './modelled.js';
import { planOf } from './plan.js';
import { keepSize } from '../world/dots.js';

export const CAR_COLORS = {
  orange: '#d16b38',
  sage: '#72947d',
  blue: '#5f97ab',
  berry: '#ac6075',
  yellow: '#dfbb57',
  // Not in the garage: the two lorries waiting at the depot have paints of their own.
  navy: '#2f6cb3',
  red: '#c43b2e',
};

const METAL = '#737e73';
const CHROME = '#c9cdc6';
const DARK = '#2a2e33';

/** How bright the brake and reversing lamps glow when on, and how long they take to come on or go out, in seconds. */
const BRAKE_GLOW = 1.4;
const REVERSE_GLOW = 1.2;
const LAMP_FADE = 0.1;
/** How far the headlamps' beam reaches, in metres, unless something closed stands just ahead. */
const LAMP_REACH = 70;
/** How far the edges of a vehicle's panels are bevelled. */
export const BEVEL = 0.05;
/** Where a line through [z, value] points, in order along z, is at `z`. */
function along(points, z) {
  const i = points.findIndex(([pz]) => pz >= z);
  if (i <= 0) return points[i < 0 ? points.length - 1 : 0][1];
  const [[z0, v0], [z1, v1]] = [points[i - 1], points[i]];
  return v0 + ((v1 - v0) * (z - z0)) / (z1 - z0);
}

/** A number plate's half width and half height. */
const PLATE = [0.275, 0.0725];

/**
 * A number plate at height `y` with its back against `z`, facing out at the front (`out` -1)
 * or the back (1), `x` across from the middle: white in a dark rim, with the blue strip of a
 * European plate at its left end, and no number on it.
 */
export function plate(parts, y, z, out, x = 0) {
  parts.box(PLATE[0] * 2, PLATE[1] * 2, 0.02, '#33383a', { x, y, z: z + out * 0.008 });
  parts.box(0.52, 0.12, 0.02, '#f4f2ea', { x, y, z: z + out * 0.016 });
  // The left end as you face it: the car's right at the front, its left at the back.
  parts.box(0.07, 0.11, 0.02, '#2f58a6', { x: x - out * 0.225, y, z: z + out * 0.022 });
}

const HEMP = '#d8c08a';
const STEEL = '#4a504b';

/**
 * A small winch about 0.35 m wide, built round `at`, the point where its rope leaves the fairlead
 * (x across, y up, z back, as the vehicle's other mounts are): a hook on the rope's end, a roller in
 * a frame, the drum with its rope wound on and the motor beside it, on a plate that reaches back
 * under the bumper.
 */
export function winchParts(parts, [x, y, z]) {
  parts.box(0.34, 0.03, 0.5, STEEL, { x: x + 0.03, y: y - 0.1, z: z + 0.28 });
  for (const side of [-1, 1]) parts.box(0.03, 0.11, 0.1, DARK, { x: x + side * 0.1, y: y - 0.02, z: z + 0.07 });
  parts.box(0.17, 0.05, 0.05, METAL, { x, y: y - 0.03, z: z + 0.07 });
  parts.add(new THREE.CylinderGeometry(0.065, 0.065, 0.18, 6), HEMP, { x, y, z: z + 0.33, rz: Math.PI / 2 });
  for (const side of [-1, 1]) parts.box(0.025, 0.2, 0.2, DARK, { x: x + side * 0.1, y, z: z + 0.33 });
  parts.box(0.1, 0.14, 0.14, DARK, { x: x + 0.17, y, z: z + 0.33 });
  parts.beam({ x, y: y + 0.07, z: z + 0.33 }, { x, y: y - 0.005, z: z + 0.02 }, 0.03, HEMP);
  parts.box(0.045, 0.1, 0.04, METAL, { x, y: y - 0.06, z: z + 0.02 });
}

/**
 * A tow ball on a short bar that reaches forward under the bumper, `at` the top of the ball
 * (x across, y up, z back, as the vehicle's other mounts are).
 */
export function hitchParts(parts, [x, y, z]) {
  parts.box(0.1, 0.06, 0.38, DARK, { x, y: y - 0.11, z: z - 0.17 });
  parts.add(new THREE.IcosahedronGeometry(0.05, 0), CHROME, { x, y: y - 0.05, z });
}

/**
 * Blue lenses in two banks that flash by turns (see createBlueLights): each [x, y, z, width,
 * height, depth, bank].
 */
const lens = (x, y, z, width, height, depth, bank) => [x, y, z, width, height, depth, bank];
/**
 * The parts of one of the garage's vehicles, for building it here or a copy of it elsewhere (the
 * farm's tractors, the traffic), from its model (see `modelled` in modelled.js, which says what is
 * in its description). A copy that no material paints has its body in the colour `paint`.
 */
export const vehicleParts = (name, paint) => whole(vehiclePartsSlices(name, paint), name);

/** The same, a slice at a time (see core/slices.js). */
export function* vehiclePartsSlices(name, paint = null) {
  const painted = new PartsBuilder({ bevel: BEVEL });
  const trim = new PartsBuilder({ bevel: BEVEL });
  const cargo = new PartsBuilder({ bevel: BEVEL });
  const spec = yield* modelled(name, painted, trim, cargo, paint);
  yield 'vehicle';
  for (const [x, y, z, out] of spec.platesAt) plate(trim, y, z, out, x);
  if (spec.trailer) {
    for (const [x, y, z, out] of spec.trailer.platesAt) plate(spec.trailer.parts, y, z, out, x);
    hitchParts(spec.trailer.parts, spec.trailer.tow);
  }
  return { painted, trim, cargo, spec };
}

/**
 * The garage's tractor at work on a farm, in the paint `color`: its body as `root`, without its
 * wheels, and its description. `fit(trim)` may add to its fittings. Its lamps are never lit.
 */
export function tractorAtWork(color, fit = null) {
  const { painted, trim, spec } = vehicleParts('tractor', color);
  fit?.(trim);
  // The body has room left in it for its lamps.
  for (const { shape } of [spec.headlamps, spec.brakeLights, spec.reverseLights]) trim.add(shape, null);
  const root = new THREE.Group();
  root.add(painted.mesh({ material: satinMaterial }), trim.mesh());
  root.add(new THREE.Mesh(spec.glass, glassMaterial));
  return { root, spec };
}

/**
 * Mud thrown up over the car from below: `amount` (0 clean to 1 caked) sets how high it
 * reaches, and `space` turns world positions into the car's own, where y is the height
 * above the ground under it, so the splashes stay put on the car as it moves.
 */
const MUD = {
  amount: { value: 0 },
  color: { value: new THREE.Color('#5e4a33') },
  space: { value: new THREE.Matrix4() },
};

const MUD_FRAGMENT = /* glsl */ `
  {
    float splash = texture2D( mudDetail, vMud.xz * 0.8 + vMud.y * 0.5 ).a;
    float spots = texture2D( mudDetail, vec2( vMud.x * 1.3 + vMud.z * 0.7, vMud.y * 1.1 ) ).r;
    // A ragged line up to where it reaches, and spots flicked up above it.
    float reach = mudAmount * 1.4 + ( splash - 0.5 ) * 0.4;
    float mud = 1.0 - smoothstep( reach - 0.15, reach + 0.05, vMud.y );
    mud = max( mud, smoothstep( 0.58, 0.66, spots ) * ( 1.0 - smoothstep( reach, reach + 0.6, vMud.y ) ) );
    mud *= smoothstep( 0.0, 0.08, mudAmount );
    diffuseColor.rgb = mix( diffuseColor.rgb, mudColor * ( 0.8 + 0.4 * splash ), mud * 0.85 );
    mudCover = mud;
  }
`;

/**
 * Lets `material` show the mud. What the material already does to its shader goes on after the
 * mud, and can tell how much of it there is at each point (`mudCover`, where `MUDDY` is defined).
 */
function addMud(material) {
  const rest = material.onBeforeCompile;
  material.defines = { ...material.defines, MUDDY: '' };
  material.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, {
      mudAmount: MUD.amount,
      mudColor: MUD.color,
      mudSpace: MUD.space,
      mudDetail: detailMap(),
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 mudSpace;\nvarying vec3 vMud;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMud = ( mudSpace * modelMatrix * vec4( transformed, 1.0 ) ).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float mudAmount;\nuniform vec3 mudColor;\nuniform sampler2D mudDetail;\nvarying vec3 vMud;',
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat mudCover = 0.0;\n${MUD_FRAGMENT}`);
    rest.call(material, shader, renderer);
  };
  return material;
}

/**
 * Pop-up lamps come up once it is this dark, and turn at this rate (all the way in 1 / POP_SPEED
 * seconds). A wink flips them for WINK seconds, lamps flashed on hold them up for LATCH seconds,
 * and a car parked for WINK_AFTER seconds winks.
 */
const POP_ON = 0.25;
const POP_SPEED = 2.2;
const WINK = 1.1;
const LATCH = 0.6;
const WINK_AFTER = 4;

/** A pair of pop-up lamps from their spec, each turning on its own hinge, whose lids are in `paint`. */
function createPopups({ pods }, paint, glow) {
  return pods.map(({ hinge, painted, parts, lens }) => {
    const pod = new THREE.Group();
    pod.position.set(...hinge);
    pod.add(painted.mesh({ material: paint }), parts.mesh(), new THREE.Mesh(lens, glow));
    return pod;
  });
}

/** How fast the tow truck's beacons turn while they are on, in radians a second, and how fast they light up. */
const BEACON_TURN = 4.4;
const BEACON_FADE = 3;

/**
 * How often the first responders' blue lamps flash, in flashes a second for each bank (the two
 * banks take turns), how bright a lens glows at the top of a flash, and how fast they come on.
 * A lit lens has a soft round glow about it, faint by day and bright at night (`BLUE_HALO_DAY`
 * of the way there in full daylight), so that the lamps show from behind and from far off without
 * lighting anything round them. `BLUE_HALO` is the size of the points that draw it, which with
 * the game's camera comes to a glow a little under half as many metres across.
 */
const BLUE_RATE = 1.6;
const BLUE_GLOW = 1.4;
const BLUE_FADE = 4;
const BLUE_HALO = 3.6;
const BLUE_HALO_DAY = 0.35;
/** The glow is held to lie this much nearer the camera than its lamp, in metres, so that the panel a lamp is set in doesn't cut it in half. */
const BLUE_HALO_AHEAD = 0.6;

/** A soft round spot, white and fading out from its middle, for the glow round a lit lamp. */
let haloTexture = null;
function haloSpot() {
  if (haloTexture) return haloTexture;
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const out = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      data.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - out) ** 1.6)], (y * size + x) * 4);
    }
  }
  haloTexture = new THREE.DataTexture(data, size, size);
  haloTexture.magFilter = haloTexture.minFilter = THREE.LinearFilter;
  haloTexture.needsUpdate = true;
  return haloTexture;
}

/** Has points drawn as big and where they are, but hidden only by what is `BLUE_HALO_AHEAD` in front of them. */
function drawnAhead(material) {
  material.onBeforeCompile = shader => {
    shader.uniforms.haloAhead = { value: BLUE_HALO_AHEAD };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float haloAhead;')
      .replace(
        '#include <project_vertex>',
        /* glsl */ `#include <project_vertex>
        vec4 nearer = projectionMatrix * vec4( mvPosition.xy, min( mvPosition.z + haloAhead, -0.2 ), 1.0 );
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;`,
      );
  };
  return material;
}

/**
 * The blue lenses of a first responder, as one mesh for each bank (`shapes`), and for each bank
 * the glows round its lenses ([x, y, z, width, height, depth, bank] each), as points drawn in `halos`.
 */
function createBlueLights(lenses, materials, halos, shapes) {
  return materials.flatMap((material, bank) => {
    const mesh = new THREE.Mesh(shapes[bank], material);
    mesh.castShadow = false;
    const spots = new THREE.BufferGeometry().setFromPoints(
      lenses.filter(l => l[6] === bank).map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    return [mesh, new THREE.Points(spots, halos[bank])];
  });
}

/**
 * The fire engine's water monitor from its spec: the base turning about its own Y on top of the
 * engine (`yaw`), the barrel tipping up about X on it (`pitch`), and an empty point at the
 * barrel's mouth (`nozzle`) whose -Z points out along it. Straight ahead and level as built.
 */
function createMonitor({ at, base, barrel, pivot, tip }) {
  const yaw = new THREE.Group();
  yaw.position.set(...at);
  const pitch = new THREE.Group();
  pitch.position.set(0, ...pivot);
  const nozzle = new THREE.Object3D();
  nozzle.position.set(0, ...tip);
  yaw.add(base.mesh());
  pitch.add(barrel.mesh(), nozzle);
  yaw.add(pitch);
  return { yaw, pitch, nozzle };
}

/**
 * The tow truck's wheel-lift from its spec: the arm on its hinge, folded up, and the slide in it.
 * `meshes` are all of its meshes, for the mud.
 */
function createLift({ painted, parts, slide, hinge, folded }, paint) {
  const root = new THREE.Group();
  root.position.set(...hinge);
  root.rotation.x = folded;
  const arm = [painted.mesh({ material: paint }), parts.mesh()];
  const sliding = new THREE.Group();
  const inner = slide.mesh();
  sliding.add(inner);
  // A second, inner stage of the slide, a metre long, stretched to fill the arm and the slide
  // between them while the slide is out further than usual for a bus or a lorry (see setLift).
  const stage = new PartsBuilder().box(0.15, 0.11, 1, STEEL, { z: 0.5 }).mesh();
  stage.visible = false;
  root.add(...arm, sliding, stage);
  return { root, slide: sliding, stage, meshes: [...arm, inner, stage] };
}

/**
 * A beacon standing `at` [x, y, z], on the base its model has for it: its lens, an amber `shape`,
 * and two reflectors just proud of the lens on opposite sides, which glow and sweep round as the
 * lens turns.
 */
function createBeacon(at, lens, glow, shape) {
  const root = new THREE.Group();
  root.position.set(...at);
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox;
  const [height, middle] = [(max.y - min.y) * 0.8, (max.y + min.y) / 2];
  const reflectors = new PartsBuilder();
  for (const end of [-1, 1])
    reflectors.box(max.x * 0.7, height, 0.012, '#ffffff', { y: middle, z: end * (max.z + 0.002) });
  const spin = new THREE.Group();
  spin.add(new THREE.Mesh(shape, lens), reflectors.mesh({ material: glow, castShadow: false }));
  root.add(spin);
  return { root, spin };
}

/**
 * The player's car, able to be any of the garage's vehicles. Without `mud` it stays clean and
 * shares its materials with the rest of the world; without `headlight` its lamps glow but cast
 * no beam, as another spotlight would change the shaders of everything lit.
 */
export function createCar({ mud = true, headlight: beam = true } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Parts painted grey rather than white come out a darker shade of the paint, which has a soft
  // sheen where it catches the sun.
  const paint = satinPaint(CAR_COLORS.orange);
  // One that wears its own colours has them in the same paint, its black trim matt.
  const livery = satinPaint('#ffffff', { own: true });
  // Lamps glow brighter at night; brake lights glow when braking.
  const headlampMaterial = new THREE.MeshLambertMaterial({
    color: '#fff3ce',
    emissive: '#ffd88e',
    emissiveIntensity: 0.3,
  });
  const brakeMaterial = new THREE.MeshLambertMaterial({ color: '#ad3f28', emissive: '#ff3a1c', emissiveIntensity: 0 });
  // The white lamps that light up in reverse.
  const reverseMaterial = new THREE.MeshLambertMaterial({
    color: '#d9d8cc',
    emissive: '#ffffff',
    emissiveIntensity: 0,
  });

  // The tow truck's beacons: the lens glows a little while they turn, and the reflectors in it brightly.
  const beaconLens = new THREE.MeshLambertMaterial({ color: '#d58a32', emissive: '#ffae42', emissiveIntensity: 0 });
  const beaconGlow = new THREE.MeshLambertMaterial({ color: '#d58a32', emissive: '#ffb84d', emissiveIntensity: 0 });

  // The first responders' flashing lamps, in two banks that take turns, each blue or red (see
  // `tintFlashers`), and the glow round each lit one.
  const blueMaterials = [0, 1].map(() => new THREE.MeshLambertMaterial({ emissiveIntensity: 0 }));
  const blueHalos = [0, 1].map(() =>
    drawnAhead(
      keepSize(
        new THREE.PointsMaterial({
          map: haloSpot(),
          size: BLUE_HALO,
          transparent: true,
          opacity: 0,
          visible: false,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      ),
    ),
  );
  /** Gives the two banks the colours of the vehicle that is out, blue unless it says otherwise. */
  function tintFlashers(colours = ['blue', 'blue']) {
    colours.forEach((colour, bank) => {
      const { lens, lit, halo } = FLASHERS[colour];
      blueMaterials[bank].color.set(lens);
      blueMaterials[bank].emissive.set(lit);
      blueHalos[bank].color.set(halo);
    });
  }

  // The lamps, and the glass with them, as what stays clean of the mud.
  const lampMaterials = [
    headlampMaterial,
    brakeMaterial,
    reverseMaterial,
    beaconLens,
    beaconGlow,
    ...blueMaterials,
    glassMaterial,
  ];
  // The soft glow round the lit lamps in the dark, ahead and behind (see world/glow.js).
  const headGlow = glowMaterial('#ffd088');
  const tailGlow = glowMaterial('#ff4326');

  // The lorry's trailer isn't fixed to the lorry, so it lives beside it in the scene.
  const towed = new THREE.Group();

  // The mud goes on the body, the wheels and the trailers, but not on the lamps or what rides
  // on the roof. Materials shared with the rest of the world get copies of their own.
  const muddied = new Map([paint, livery].map(material => [material, mud ? addMud(material) : material]));
  const muddy = mesh => {
    if (!mud) return;
    if (!muddied.has(mesh.material)) muddied.set(mesh.material, addMud(mesh.material.clone()));
    mesh.material = muddied.get(mesh.material);
  };

  /**
   * What a vehicle is from far off, and to the sun: its far shape, twice. One copy draws
   * nothing and only casts the vehicle's shadow, in place of its body and wheels, which then cast
   * none: the shadows are too coarse to show the difference, and it is a tenth of the triangles.
   * The other, in the body's own paint, is drawn in place of the body and wheels while it is far
   * away (see setFar).
   */
  function createDistant(spec) {
    const root = new THREE.Group();
    const shadow = new THREE.Mesh(spec.far(), shadowOnly);
    shadow.castShadow = true;
    const shape = new THREE.Group();
    for (const { shape: geometry, painted, at } of spec.farParts) {
      const part = new THREE.Mesh(geometry, painted ? paint : spec.livery ? livery : smoothColorMaterial);
      part.applyMatrix4(at);
      part.receiveShadow = true;
      shape.add(part);
    }
    shape.visible = false;
    root.add(shadow, shape);
    return { root, shape };
  }

  /**
   * Each vehicle is built the first time it is chosen: at once for whoever chooses it, and a slice at a time
   * (see core/slices.js) for one that is made between the game's frames. Nothing of it is on the car until
   * the last slice is done.
   */
  const vehicles = {};
  function* buildSlices(name) {
    const { painted, trim, cargo: cargoParts, spec } = yield* vehiclePartsSlices(name);
    yield 'car';
    const shell = new THREE.Group();
    if (!painted.isEmpty) shell.add(yield* painted.meshSlices({ material: paint }));
    yield 'car';
    shell.add(yield* trim.meshSlices(spec.livery ? { material: livery } : {}));
    yield 'car';
    if (spec.coat) shell.add(yield* spec.coat.meshSlices({ material: satinMaterial }));
    // What a far shape stands in for: the body, and the wheels and the fittings further down.
    const bodywork = [...shell.children];
    const glass = new THREE.Mesh(spec.glass, glassMaterial);
    glass.receiveShadow = true;
    shell.add(glass);
    const cargo = cargoParts.isEmpty ? null : yield* cargoParts.meshSlices();
    if (cargo) shell.add(cargo);
    yield 'car';
    const [tx, ty, tz, length, ladder] = spec.tent;
    // An open car has no roof to put the tent up on, so it carries it packed.
    const tent = spec.openTop ? createPackedTent(length) : createRoofTent(length, ty, ladder);
    tent.root.position.set(tx, ty, tz);
    tent.root.visible = false;
    shell.add(tent.root);
    // Pop-up lamps have the lamps in them.
    const popups = spec.popups ? createPopups(spec.popups, paint, headlampMaterial) : [];
    for (const pod of popups) shell.add(pod);
    // Each pair of lamps is one mesh, its own shape lying on the body.
    const lamps = (pair, material) => shell.add(new THREE.Mesh(pair.shape, material));
    lamps(spec.brakeLights, brakeMaterial);
    // The lorry's reversing lamps are on its trailer.
    if (spec.reverseLights) lamps(spec.reverseLights, reverseMaterial);
    if (!spec.popups) lamps(spec.headlamps, headlampMaterial);
    // The tow truck's wheel-lift, folded up, and the beacons on its roof, the second turned a
    // quarter of the way round from the first.
    const lift = spec.lift ? createLift(spec.lift, paint) : null;
    if (lift) shell.add(lift.root);
    const beacons = (spec.beacons ?? []).map((at, i) => {
      const beacon = createBeacon(at, beaconLens, beaconGlow, spec.beaconShapes[i]);
      beacon.spin.rotation.y = (i * Math.PI) / 2;
      shell.add(beacon.root);
      return beacon;
    });
    const blue = spec.blue ? createBlueLights(spec.blue, blueMaterials, blueHalos, spec.blueShapes) : [];
    if (blue.length) shell.add(...blue);
    const monitor = spec.monitor ? createMonitor(spec.monitor) : null;
    if (monitor) shell.add(monitor.yaw);
    yield 'car';
    // Measured before it goes on the car, so where the car is doesn't come into it.
    const reach = sizeOf(shell, spec);
    const drawn = planOf(shell, spec.wheels, reach);
    yield 'car';
    // Nor do the glows round the lamps come into it.
    shell.add(lampGlow(spec.headlamps, -1, headGlow), lampGlow(spec.brakeLights, 1, tailGlow, 1.4));
    // The winch and the tow ball are fixed to every vehicle but stay out of its size, which the
    // collisions use. The lorry's ball is on the back of its trailer.
    const fittings = new PartsBuilder();
    winchParts(fittings, spec.mounts.winch);
    if (!spec.trailer) hitchParts(fittings, spec.mounts.hitch);
    bodywork.push(yield* fittings.meshSlices());
    shell.add(bodywork.at(-1));
    // What the bed carries rides on it, clean of the mud and out of the size, like the fittings.
    const load = spec.bed ? createLoadSpot(shell, spec.bed, spec.bed.at) : null;
    if (load && spec.bed.load) load.show(spec.bed.load, load.slotsOf(spec.bed.load).length);
    yield 'car';
    const trailer = spec.trailer ? createTrailer(spec.trailer, paint, brakeMaterial, reverseMaterial) : null;
    yield 'car';

    // Wheels hang from the root rather than the body, so they don't lean with it.
    const wheels = spec.wheels.map(({ x, z, radius, shape }) => {
      const wheel = modelledWheel(shape, radius);
      // At rest each wheel sits a little above its own radius, leaving room to droop.
      wheel.rest = radius + 0.06;
      wheel.pivot.position.set(x, wheel.rest, z);
      return { ...wheel, front: z < 0 };
    });
    yield 'car';

    for (const part of [...shell.children, ...popups.flatMap(pod => pod.children), ...(lift?.meshes ?? [])]) {
      if (part.isMesh && !lampMaterials.includes(part.material)) muddy(part);
    }
    for (const wheel of wheels) wheel.spin.children.forEach(muddy);
    trailer?.root.traverse(part => part.isMesh && !lampMaterials.includes(part.material) && muddy(part));
    // Whoever drives an open one: out of its size and the mud, and left out of the shadow.
    const driver = spec.driver ? new THREE.Mesh(spec.driver, satinMaterial) : null;
    if (driver) {
      driver.receiveShadow = true;
      driver.visible = false;
      shell.add(driver);
    }
    yield 'car';
    // The far shape casts the shadow of the body and the wheels. What it carries casts its own.
    const distant = createDistant(spec);
    for (const part of bodywork) part.castShadow = false;
    for (const wheel of wheels) wheel.tire.castShadow = false;
    yield 'car';
    // Only now is it put on the car, all of it at once.
    body.add(shell);
    if (trailer) towed.add(trailer.root);
    for (const wheel of wheels) root.add(wheel.pivot);
    return (vehicles[name] = {
      shell,
      bodywork,
      distant,
      wheels,
      spec,
      cargo,
      tent,
      trailer,
      popups,
      lift,
      beacons,
      blue,
      monitor,
      load,
      driver,
      size: reach,
      plan: drawn,
    });
  }

  // One spotlight between the headlamps keeps the light count (and cost) down.
  const headlight = beam ? new THREE.SpotLight('#fff0bd', 0, LAMP_REACH, Math.PI * 0.24, 0.6, 1.2) : null;
  if (headlight) body.add(headlight, headlight.target);

  const decorations = {
    flag: createFlag(),
    teddy: createTeddy(),
  };
  for (const decoration of Object.values(decorations)) {
    decoration.visible = false;
    body.add(decoration);
  }
  // The bikes, on their carrier on the tow ball or up on the roof (see bikes.js).
  const bikes = createBikes({ lamps: { brake: brakeMaterial, reverse: reverseMaterial }, muddy });
  body.add(bikes.root);

  let current = whole(buildSlices('offroader'), 'offroader');
  let driven = false;
  let rainbow = false;
  let tentOpen = 0;
  let tentChosen = false;

  // Pop-up lamps stand up while the lamps are on (`lamps`, how dark it is), and flip the other
  // way for a moment as a wink. `lifts` is how far up each one is, from 0 down to 1 up.
  let lamps = 0;
  let latch = 0;
  const lifts = [0, 0];
  const flips = [0, 0];
  let lastTime = 0;
  const parkedAt = new THREE.Vector3();
  let parkedFor = 0;
  let winks = 0;
  // The tow truck's beacons light up and turn while they are on, and stop where they are once off.
  let beaconOn = false;
  let beaconLight = 0;
  // The first responders' blue lamps flash while they are on, coming on and going out softly.
  let blueOn = false;
  let blueLight = 0;

  // The brake and reversing lamps ease to where they are going rather than switching.
  const glow = { eased: false, brake: { at: 0, to: 0 }, reverse: { at: 0, to: 0 } };
  const lampMaterial = { brake: brakeMaterial, reverse: reverseMaterial };
  /** Moves each of them `part` of the way from off to fully on. */
  function fadeLamps(part) {
    for (const name of ['brake', 'reverse']) {
      const lamp = glow[name];
      const full = name === 'brake' ? BRAKE_GLOW : REVERSE_GLOW;
      lamp.at += THREE.MathUtils.clamp(lamp.to - lamp.at, -part * full, part * full);
      lampMaterial[name].emissiveIntensity = lamp.at;
    }
    // The lamps behind glow a little in the dark, and brightly under braking.
    setGlow(tailGlow, Math.min(1, (glow.brake.at / BRAKE_GLOW) * (0.3 + 0.7 * Math.min(1, lamps)) * 1.6));
  }

  /** Turns the pop-up lamps as far up as they have got, easing in and out like a motor, and the beam with them. */
  function poseLamps() {
    const ease = lift => (1 - Math.cos(lift * Math.PI)) / 2;
    current.popups.forEach((pod, i) => {
      const { down, up = 0 } = current.spec.popups;
      pod.rotation.x = THREE.MathUtils.lerp(down, up, ease(lifts[i]));
    });
    const up = current.popups.length ? ease(Math.min(...lifts)) : 1;
    if (headlight) headlight.intensity = lamps * 55 * up;
    setGlow(headGlow, THREE.MathUtils.smoothstep(lamps, 0.25, 0.8) * up);
  }

  /** Moves the pop-up lamps on by `dt` seconds, towards standing up or lying down. */
  function popUp(dt) {
    // Parked for a while, the car winks: with one lamp, and with the other the next time.
    if (root.position.distanceToSquared(parkedAt) > 0.01) {
      parkedAt.copy(root.position);
      parkedFor = 0;
    } else if (parkedFor < WINK_AFTER && (parkedFor += dt) >= WINK_AFTER) car.wink(winks++ % 2);
    latch = Math.max(0, latch - dt);
    for (let i = 0; i < 2; i++) {
      flips[i] = Math.max(0, flips[i] - dt);
      const up = (lamps >= POP_ON || latch > 0) !== flips[i] > 0;
      lifts[i] = THREE.MathUtils.clamp(lifts[i] + (up ? dt : -dt) * POP_SPEED, 0, 1);
    }
    poseLamps();
  }

  const car = {
    root,
    body,
    towed,
    wheels: current.wheels,
    /** The current vehicle's description, and its trailer ({ root, wheels, spec }) if it has one. */
    spec: current.spec,
    /**
     * Where the current vehicle's fixed fittings are, in its own frame (x right, y up, z back):
     * `winch`, where the rope leaves the fairlead at the front, and `hitch`, the top of the tow
     * ball at the back (the lorry's, on the back of its trailer when that is straight behind).
     * `flag` and `teddy` are the roof item mounts, and `seat` is where its driver sits, for a
     * camera inside.
     */
    mounts: current.spec.mounts,
    /** How far it reaches ahead of its middle and behind (its trailer left out), and half its width. */
    size: current.size,
    trailer: null,
    /** Where the current vehicle's bed carries its load (see createLoadSpot), if it has one. */
    load: current.load,
    /**
     * The fire engine's water monitor, { yaw, pitch, nozzle } (see createMonitor), to turn it and
     * aim the water from its nozzle; null on every other vehicle.
     */
    monitor: current.monitor,
    headlight,
    /**
     * `chosen` lists the roof items to show, and `bikes` for the bikes on their rack; they all fit at
     * once. With the tent, the roof ones ride on it. A vehicle whose model is still to come is not put
     * on: the car stays as it is, and this gives false (see vehicleAwaited in modelled.js).
     */
    customize(color, chosen = [], vehicle = 'offroader') {
      if (vehicleAwaited(vehicle)) return false;
      const name = modelOf(vehicle) ? vehicle : 'offroader';
      // Whatever it was is whole again by the time it is next chosen.
      car.setFar(false);
      current = vehicles[name] ?? whole(buildSlices(name), name);
      car.wheels = current.wheels;
      car.spec = current.spec;
      car.mounts = current.spec.mounts;
      car.size = current.size;
      car.plan = current.plan;
      car.trailer = current.trailer;
      car.load = current.load;
      car.monitor = current.monitor;
      // Only the chosen vehicle is in the scene: hidden ones would still be updated every frame.
      for (const v of Object.values(vehicles)) {
        const attach = (parent, object) => (v === current ? parent.add(object) : parent.remove(object));
        attach(body, v.shell);
        attach(body, v.distant.root);
        for (const wheel of v.wheels) attach(root, wheel.pivot);
        if (v.trailer) attach(towed, v.trailer.root);
      }
      car.setDriven(driven);
      const { headlamps, mounts } = current.spec;
      const [beamX, beamY, beamZ] = current.spec.beam;
      headlight?.position.set(beamX, beamY, beamZ);
      headlight?.target.position.set(beamX, -1, headlamps.z - 20);
      // A first responder wears its own colours whatever paint is chosen: they are in its corners.
      rainbow = color === 'rainbow' && !current.spec.livery;
      if (current.spec.livery) paint.color.set('#ffffff');
      else if (!rainbow) paint.color.set(CAR_COLORS[color] ?? CAR_COLORS.orange);
      if (current.blue.length) tintFlashers(current.spec.flashers);
      else car.setBlue(false);
      const withTent = chosen.includes('tent');
      for (const v of Object.values(vehicles)) {
        v.tent.root.visible = withTent && v === current;
        if (v.cargo) v.cargo.visible = !withTent;
      }
      tentChosen = withTent;
      bikes.fit(name, current.spec, current.shell, {
        on: chosen.includes('bikes'),
        roof: !withTent,
        skip: [current.tent.root, current.cargo],
      });
      if (current.cargo) current.cargo.visible = !withTent && !bikes.onRoof;
      for (const [name, object] of Object.entries(decorations)) {
        object.visible = chosen.includes(name);
        const onRoof = mounts[name][1] >= current.spec.tent[1] - 0.1;
        if (withTent && onRoof) current.tent.carry(name, object);
        else {
          body.add(object);
          object.position.set(...mounts[name]);
        }
      }
      car.setTent(tentOpen, 0);
      // Pop-up lamps stand as the lamps are straight away, and wink again once parked.
      lifts.fill(lamps >= POP_ON ? 1 : 0);
      flips.fill(0);
      latch = 0;
      parkedFor = 0;
      poseLamps();
      return true;
    },
    /**
     * Whether something is on the tow ball or the back of the car, or about to be (a trailer, a rope):
     * the bikes leave their carrier for the roof, or step aside, until it is clear again.
     */
    clearBack(busy) {
      bikes.clear(busy);
    },
    /** How far behind its middle the bikes' carrier reaches while it is out, and half its width ({ back, half }); null otherwise. */
    get rack() {
      return bikes.rack;
    },
    /** The bikes (see createBikes), for the tests. */
    bikes,
    /** Opens the roof tent by `amount` (0 folded, 1 open); `night` lights the lantern inside. */
    setTent(amount, night) {
      tentOpen = amount;
      current.tent.open(amount, night);
    },
    /** `night` is how dark it is, `braking` whether the brake lamps are on and `reversing` whether the white ones are. */
    setLights(night, braking, reversing = false) {
      // Lamps flashed on hold pop-up lamps up long enough for them to stand right up.
      if (night >= POP_ON && lamps < POP_ON) latch = LATCH;
      lamps = night;
      headlampMaterial.emissiveIntensity = 0.3 + night * 1.6;
      glow.brake.to = braking ? BRAKE_GLOW : night * 0.35;
      glow.reverse.to = reversing ? REVERSE_GLOW : 0;
      // Before the first frame has been drawn there is no time to ease in.
      if (!glow.eased) fadeLamps(1);
      poseLamps();
    },
    /**
     * Draws the vehicle's body and wheels as its far shape (`far` true) or whole. Far away the two
     * look the same, and the far shape is a tenth of the triangles. Its glass, its lamps and what
     * it carries are drawn either way.
     */
    setFar(far) {
      const { distant, trailer } = current;
      if (distant.shape.visible === far) return;
      distant.shape.visible = far;
      for (const part of current.bodywork) part.visible = !far;
      for (const wheel of current.wheels) wheel.pivot.visible = !far;
      car.setDriven(driven);
      if (!trailer) return;
      trailer.far.visible = far;
      for (const part of trailer.near) part.visible = !far;
    },
    /** Whether somebody drives it: an open one then has them at the wheel, and stands empty otherwise. From far off nobody is seen. */
    setDriven(on) {
      driven = on;
      if (current.driver) current.driver.visible = on && !current.distant.shape.visible;
    },
    /** Stops the headlamps' beam `reach` metres out, as at a ferry's closed bow just ahead; Infinity for all of it. */
    setLampReach(reach = Infinity) {
      if (headlight) headlight.distance = Math.min(LAMP_REACH, reach);
    },
    /**
     * Swings the tow truck's wheel-lift from folded up (0) down to the ground and out (1): it turns
     * down over the first part of the way and slides out over the rest. `raise` takes it up from
     * the ground (0) to carry a car (1). `further` slides it that many metres further out, for the
     * long nose of a bus or a lorry, turned down and up a little less so its forks still come to
     * the ground and lift the wheels as high. Other vehicles have none.
     */
    setLift(amount, raise = 0, further = 0) {
      if (!current.lift) return;
      const { folded, fork, reach } = current.spec.lift;
      let { down, up } = current.spec.lift;
      if (further > 0) {
        const span = fork[1] + reach;
        down = Math.asin((Math.sin(down) * span) / (span + further));
        up = Math.asin((Math.sin(up) * span) / (span + further));
      }
      const ease = t => (1 - Math.cos(Math.PI * THREE.MathUtils.clamp(t, 0, 1))) / 2;
      current.lift.root.rotation.x = folded + (down - folded) * ease(amount / 0.6) + (up - down) * ease(raise);
      const out = (reach + further) * ease((amount - 0.5) / 0.5);
      current.lift.slide.position.z = out;
      // The inner stage shows once the slide is out further than the arm holds it.
      const { stage } = current.lift;
      stage.visible = out > reach + 0.05;
      stage.position.z = 0.6;
      stage.scale.z = Math.max(0.01, out - 0.5);
    },
    /**
     * Where the middle of a tyre of `radius` sits in the tow truck's wheel-lift as it is drawn, in
     * the world, written into `out`; null for a vehicle without one.
     */
    liftSeat(radius, out) {
      if (!current.lift) return null;
      const [y, z, gap] = current.spec.lift.fork;
      out.set(0, y + Math.sqrt(Math.max(0, radius ** 2 - (gap / 2) ** 2)), z);
      current.lift.slide.updateWorldMatrix(true, false);
      return current.lift.slide.localToWorld(out);
    },
    /** Sets the tow truck's beacons turning (`on`) or stops them. Other vehicles have none. */
    setBeacon(on) {
      beaconOn = on;
    },
    /** Sets a first responder's blue lamps flashing (`on`) or puts them out. Other vehicles have none. */
    setBlue(on) {
      blueOn = on && current.blue.length > 0;
    },
    /** Whether the blue lamps are flashing. */
    get blue() {
      return blueOn;
    },
    /** Flips pop-up lamps the other way for a moment: both for the horn, or one (0 or 1) as a wink. */
    wink(side) {
      for (let i = 0; i < 2; i++) if (side === undefined || side === i) flips[i] = WINK;
    },
    /**
     * Moves what moves by itself: the rainbow paint, the pop-up lamps, the beacons, the flag and the bikes. `motion` is how
     * the car is driving, { speed, yawRate, impact } (see createFlag); left out, the car is standing still.
     */
    animate(time, motion) {
      if (rainbow) paint.color.setHSL((time * 0.08) % 1, 0.55, 0.55);
      const dt = THREE.MathUtils.clamp(time - lastTime, 0, 0.1);
      lastTime = time;
      if (decorations.flag.visible) decorations.flag.userData.wave(dt, time, motion);
      bikes.update(dt, motion);
      // What rides on the roof makes way for the bikes' bars there, as it does for the tent.
      if (current.cargo) current.cargo.visible = !tentChosen && !bikes.onRoof;
      if (current.popups.length) popUp(dt);
      if (current.beacons.length) {
        beaconLight = THREE.MathUtils.clamp(beaconLight + (beaconOn ? dt : -dt) * BEACON_FADE, 0, 1);
        beaconLens.emissiveIntensity = beaconLight * 0.35;
        beaconGlow.emissiveIntensity = beaconLight * 1.8;
        for (const beacon of current.beacons) beacon.spin.rotation.y += dt * BEACON_TURN * beaconLight;
      }
      if (current.blue.length) {
        blueLight = THREE.MathUtils.clamp(blueLight + (blueOn ? dt : -dt) * BLUE_FADE, 0, 1);
        // Each bank flashes for a little under half of its turn, softened at the edges, and its
        // glow with it, brighter the darker it is.
        blueMaterials.forEach((material, bank) => {
          const wave = Math.sin((time * BLUE_RATE + bank / 2) * Math.PI * 2);
          const flash = blueLight * THREE.MathUtils.smoothstep(wave, 0.1, 0.45);
          material.emissiveIntensity = flash * BLUE_GLOW;
          blueHalos[bank].opacity = flash * THREE.MathUtils.lerp(BLUE_HALO_DAY, 1, Math.min(1, lamps));
          blueHalos[bank].visible = blueHalos[bank].opacity > 0.002;
        });
      }
      glow.eased = true;
      fadeLamps(dt / LAMP_FADE);
    },
    /** How dirty the car is, from 0 (clean) to 1. Call it once the car has been moved for the frame. */
    setMud(amount) {
      MUD.amount.value = amount;
      root.updateWorldMatrix(false, false);
      MUD.space.value.copy(root.matrixWorld).invert();
    },
  };
  car.customize('orange');
  return car;
}

/**
 * How far a vehicle's body (`shell`, as built) and wheels reach ahead of its middle and behind it,
 * and half its width: what of it can bump into things. Hidden parts, like the packed tent, don't count.
 */
function sizeOf(shell, spec) {
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  shell.updateMatrixWorld(true);
  shell.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
    box.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
  });
  for (const { x, z, radius, width } of spec.wheels) {
    box.expandByPoint(part.min.set(Math.abs(x) + width / 2, 0, z - radius));
    box.expandByPoint(part.min.set(-Math.abs(x) - width / 2, 0, z + radius));
  }
  return { front: -box.min.z, back: box.max.z, half: Math.max(-box.min.x, box.max.x) };
}

/** A trailer built from its spec, with its own wheels and lamps. Its origin is the hitch point. */
function createTrailer(spec, paint, brakeMaterial, reverseMaterial) {
  const root = new THREE.Group();
  root.add(
    spec.painted.mesh({ material: paint }),
    spec.parts.mesh(),
    new THREE.Mesh(spec.lampShape, brakeMaterial),
    new THREE.Mesh(spec.reverseShape, reverseMaterial),
  );
  // Each axle's pair of wheels turns as one.
  const axles = spec.axles.map(z => {
    const pivot = new THREE.Group();
    const spin = spec.pair.mesh();
    pivot.add(spin);
    pivot.position.set(0, spec.rest, z);
    root.add(pivot);
    return { pivot, spin, z };
  });
  // Its far shape casts the shadow of the whole.
  root.traverse(part => (part.castShadow = false));
  const near = [...root.children];
  const shadow = new THREE.Mesh(spec.far, shadowOnly);
  shadow.castShadow = true;
  // Far away it is drawn as that shape, as the lorry is (see setFar).
  const far = new THREE.Group();
  for (const { shape, painted } of spec.farParts) far.add(new THREE.Mesh(shape, painted ? paint : smoothColorMaterial));
  far.visible = false;
  root.add(shadow, far);
  return { root, axles, spec, near, far };
}

const TENT_WIDTH = 1.5;
const TENT_SHELL = '#3f4541';
const CANVAS = '#d9893b';

/** A triangular prism, `width` across and one metre tall, running `length` along Z, with its ends open. */
function ridgeGeometry(width, length) {
  const w = width / 2;
  const d = length / 2;
  return prism([
    [-w, 0, d],
    [0, 1, -d],
    [-w, 0, -d],
    [-w, 0, d],
    [0, 1, d],
    [0, 1, -d],
    [w, 0, d],
    [w, 0, -d],
    [0, 1, -d],
    [w, 0, d],
    [0, 1, -d],
    [0, 1, d],
  ]);
}

/**
 * A roof tent: a low box on the roof that opens into a little ridge tent. The lid
 * flips right over to lie flat beside it as an awning, two poles slide down to hold
 * it up, the canvas rises and a ladder slides down on the other side, hooked onto
 * the base on brackets so it hangs `ladderOut` metres from the middle, clear of the
 * vehicle. There is room at the front for the teddy. The origin is the middle of the
 * base, which sits `roof` metres above the ground.
 */
function createRoofTent(length, roof, ladderOut) {
  const half = length / 2;
  const w = TENT_WIDTH / 2;
  const porch = 0.45;
  const tentLength = length - porch;
  const middle = porch / 2; // the tent's centre, behind the porch
  const root = new THREE.Group();
  root.add(
    new PartsBuilder()
      .box(TENT_WIDTH, 0.2, length, TENT_SHELL, { y: 0.1 })
      .box(TENT_WIDTH + 0.02, 0.04, length + 0.02, '#c9c3b0', { y: 0.2 })
      .mesh(),
  );

  // The lid turns about its right-hand edge. Its pale lining faces up once it is open.
  const lid = new THREE.Group();
  lid.position.set(w, 0.22, middle);
  root.add(lid);
  lid.add(
    new PartsBuilder()
      .box(TENT_WIDTH, 0.2, tentLength, TENT_SHELL, { x: -w, y: 0.1 })
      .box(TENT_WIDTH - 0.1, 0.012, tentLength - 0.1, '#d8d2c0', { x: -w, y: -0.004 })
      .mesh(),
  );

  // Poles under the open lid's outer corners, down to the ground, and a canvas flap along its edge.
  const valance = new PartsBuilder()
    .box(0.03, 1, tentLength - 0.04, CANVAS, { x: 3 * w - 0.02, y: -0.5, z: middle })
    .mesh();
  valance.position.y = 0.02;
  root.add(valance);
  const poleParts = new PartsBuilder();
  for (const end of [-1, 1]) {
    poleParts.box(0.06, 1, 0.06, '#b8beb7', { x: 3 * w - 0.08, y: -0.5, z: middle + end * (tentLength / 2 - 0.1) });
  }
  const poles = poleParts.mesh({ receiveShadow: false });
  poles.position.y = 0.02;
  root.add(poles);

  // The canvas, with a doorway at the back that is lit from inside after dark.
  const tent = new THREE.Group();
  tent.position.set(0, 0.22, middle);
  root.add(tent);
  const canvas = new THREE.Mesh(
    ridgeGeometry(TENT_WIDTH - 0.04, tentLength),
    flatMaterial(CANVAS, { side: THREE.DoubleSide }),
  );
  canvas.castShadow = true;
  const ends = new PartsBuilder();
  for (const end of [-1, 1]) {
    ends.add(
      prism([
        [-w + 0.02, 0, 0],
        [w - 0.02, 0, 0],
        [0, 1, 0],
      ]),
      '#c97a33',
      { z: (end * tentLength) / 2 },
    );
  }
  const glow = new THREE.MeshLambertMaterial({ color: '#4b3b2c', emissive: '#ffbf5e', emissiveIntensity: 0 });
  const doorway = new THREE.Mesh(
    prism([
      [-0.3, 0, 0],
      [0.3, 0, 0],
      [0, 0.78, 0],
    ]),
    glow,
  );
  doorway.position.z = tentLength / 2 + 0.01;
  tent.add(
    canvas,
    ends.mesh({ material: flatMaterial('#ffffff', { vertexColors: true, side: THREE.DoubleSide }) }),
    doorway,
  );
  tent.add(new PartsBuilder().box(0.06, 0.06, tentLength + 0.1, '#6b5a45', { y: 1 }).mesh({ castShadow: false })); // ridge pole

  // A ladder at the side, leaning out a little, down to the ground.
  const ladderParts = new PartsBuilder();
  for (const z of [-0.22, 0.22]) ladderParts.box(0.05, 1, 0.05, '#b8beb7', { y: -0.5, z });
  for (let k = 1; k <= 5; k++) ladderParts.box(0.04, 0.035, 0.44, '#b8beb7', { y: -k / 6 });
  const ladder = ladderParts.mesh({ receiveShadow: false });
  ladder.position.set(-ladderOut, 0.18, middle);
  ladder.rotation.z = -0.2;
  root.add(ladder);
  const reach = (roof + 0.18) / Math.cos(0.2);
  // The brackets it hangs from, out from the edge of the base.
  const bracketParts = new PartsBuilder();
  for (const z of [-0.22, 0.22]) {
    bracketParts.box(ladderOut - w + 0.04, 0.05, 0.05, '#b8beb7', { x: -(w + ladderOut) / 2, y: 0.17, z: middle + z });
  }
  const brackets = bracketParts.mesh({ receiveShadow: false });
  root.add(brackets);

  const spots = {
    flag: { parent: root, at: [-w - 0.05, 0.05, half - 0.12] },
    teddy: { parent: root, at: [-0.3, 0.22, -half + 0.24] },
  };

  return {
    root,
    carry(name, object) {
      const spot = spots[name];
      spot.parent.add(object);
      object.position.set(...spot.at);
    },
    open(amount, night) {
      // The lid flips over first, then the tent rises, then the poles and the ladder slide out.
      const swing = Math.min(1, amount / 0.5);
      const rise = Math.min(1, Math.max(0, (amount - 0.3) / 0.5));
      const slide = Math.max(0, (amount - 0.65) / 0.35);
      lid.rotation.z = -((1 - Math.cos(swing * Math.PI)) / 2) * Math.PI;
      tent.visible = rise > 0;
      tent.scale.y = Math.max(0.001, rise * 1.05);
      glow.emissiveIntensity = night * rise * 1.5;
      ladder.visible = brackets.visible = poles.visible = valance.visible = slide > 0;
      ladder.scale.y = Math.max(0.001, slide * reach);
      poles.scale.y = Math.max(0.001, slide * (roof + 0.02));
      valance.scale.y = Math.max(0.001, slide * 0.24);
    },
  };
}

/**
 * The roof tent rolled up and strapped on a rack, for an open car with no roof to put it up on,
 * so it stays packed. The origin is the middle of the rack's rails, `length` long.
 */
function createPackedTent(length) {
  const half = length / 2;
  const parts = new PartsBuilder();
  for (const x of [-0.42, 0.42]) {
    parts.box(0.03, 0.03, length, CHROME, { x });
    for (const z of [-half + 0.04, half - 0.04]) parts.box(0.03, 0.07, 0.03, CHROME, { x, y: -0.035, z });
  }
  for (const z of [-half + 0.06, 0, half - 0.06]) parts.box(0.84, 0.025, 0.025, CHROME, { z });
  parts.add(new THREE.CylinderGeometry(0.13, 0.13, 0.92, 10), CANVAS, { y: 0.145, rz: Math.PI / 2 });
  for (const x of [-0.26, 0.26]) {
    parts.add(new THREE.CylinderGeometry(0.142, 0.142, 0.05, 10), TENT_SHELL, { x, y: 0.145, rz: Math.PI / 2 });
  }
  const root = new THREE.Group();
  root.add(parts.mesh());
  const spots = { flag: [0.42, 0.015, half - 0.03], teddy: [-0.2, 0.27, 0] };
  return {
    root,
    carry(name, object) {
      root.add(object);
      object.position.set(...spots[name]);
    },
    open() {},
  };
}

/** How many strips the pennant is cut into, so a wave can travel along it. */
const PENNANT_STRIPS = 6;
const PENNANT_LENGTH = 0.8;
const PENNANT_HEIGHT = 0.5;

/**
 * A pennant on a pole. The group's origin is the foot of the pole. `userData.wave(dt, time, motion)`
 * moves it as cloth in the wind the driving makes: `motion` is { speed, yawRate, impact }, the
 * speed along the car (negative backing), the turn in radians a second (positive to the left) and
 * how hard the car has just landed or bumped. It hangs nearly limp standing still, streams out
 * behind going forwards and ripples faster with speed, swings out to the outside of a bend and
 * flies forwards when reversing. The pole leans back with speed and whips a little as the car
 * speeds up, brakes, turns or bumps. Everything is damped, and does not depend on the frame rate.
 */
function createFlag() {
  const flag = new THREE.Group();
  // The pole stands in a tilting group, so it leans from its foot.
  const lean = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), flatMaterial(METAL));
  pole.position.y = 0.75;
  // The pennant is a strip of triangles, its length along +Z (back), narrowing to a point.
  const strips = PENNANT_STRIPS;
  const slice = i => {
    const along = i / strips;
    const half = (PENNANT_HEIGHT * (1 - along)) / 2;
    return { along, top: PENNANT_HEIGHT / 2 + half, bottom: PENNANT_HEIGHT / 2 - half };
  };
  const shape = new THREE.BufferGeometry();
  const corners = new Float32Array((strips * 2 - 1) * 9);
  shape.setAttribute('position', new THREE.BufferAttribute(corners, 3));
  const pennant = new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ color: '#e5bb56', side: THREE.DoubleSide }));
  // It is redrawn every frame, so its bounds are never the ones it started with.
  pennant.frustumCulled = false;
  // The cloth turns about the top of the pole to lie along the wind.
  const cloth = new THREE.Group();
  cloth.position.y = 1;
  cloth.add(pennant);
  lean.add(pole, cloth);
  flag.add(lean);
  flag.userData.pennant = pennant;

  const state = {
    wind: 0,
    // The way the air goes past the car, as a vector across (+X) and back (+Z), eased.
    airX: 0,
    airZ: 0.1,
    phase: 0,
    sway: 0,
    // The pole's lean back and out to the right, as springs: angle and how fast it is going.
    back: 0,
    backSpeed: 0,
    side: 0,
    sideSpeed: 0,
    speed: 0,
    accel: 0,
    impact: 0,
    ready: false,
  };
  const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

  flag.userData.wave = (dt, time, { speed = 0, yawRate = 0, impact = 0 } = {}) => {
    if (dt <= 0) return;
    // Acceleration along the car from how the speed changes, smoothed so a stepped physics doesn't jitter it.
    const pushed = state.ready ? (speed - state.speed) / dt : 0;
    state.ready = true;
    state.speed = speed;
    const struck = state.impact;
    state.impact = impact;
    state.accel = damp(state.accel, THREE.MathUtils.clamp(pushed, -9, 9), 6, dt);
    const turn = THREE.MathUtils.clamp(yawRate, -1.2, 1.2) * speed;

    state.wind = damp(state.wind, 1 - Math.exp(-Math.abs(speed) / 4.5), 5, dt);
    state.airX = damp(state.airX, turn * 1.2, 3.5, dt);
    state.airZ = damp(state.airZ, speed, 3.5, dt);
    // Barely moving, it keeps the way it was pointing.
    if (Math.hypot(state.airX, state.airZ) > 0.25) {
      const turnBy = Math.atan2(state.airX, state.airZ) - cloth.rotation.y;
      cloth.rotation.y += Math.atan2(Math.sin(turnBy), Math.cos(turnBy)) * (1 - Math.exp(-7 * dt));
    }

    // The pole: leaning back with speed, pushed back as the car speeds up, forward as it brakes, out in a bend.
    const wind = state.wind;
    const targetBack = THREE.MathUtils.clamp(0.1 * wind * Math.sign(speed || 1) + 0.014 * state.accel, -0.2, 0.2);
    const targetSide = THREE.MathUtils.clamp(-0.009 * turn, -0.14, 0.14);
    // A bump kicks the pole back and over a little.
    if (impact > 0.6 && impact > struck) {
      state.backSpeed += Math.min(impact, 5) * 0.14;
      state.sideSpeed += Math.min(impact, 5) * 0.05 * Math.sin(time * 37);
    }
    // A spring with a little less damping than critical, in small steps so it stays steady.
    const steps = Math.ceil(dt / 0.01);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      state.backSpeed += (-110 * (state.back - targetBack) - 9 * state.backSpeed) * h;
      state.back += state.backSpeed * h;
      state.sideSpeed += (-110 * (state.side - targetSide) - 9 * state.sideSpeed) * h;
      state.side += state.sideSpeed * h;
    }
    lean.rotation.x = state.back;
    lean.rotation.z = state.side;

    // The cloth: a wave runs down it from the pole, faster and bigger with the wind, and it hangs down when there is none.
    state.phase += dt * (1.1 + 9.5 * wind);
    const slow = (time * 0.7) % (Math.PI * 2);
    state.sway = Math.sin(slow);
    const amplitude = 0.03 + 0.17 * wind;
    const droop = 0.5 * (1 - wind) ** 1.4;
    const out = [];
    for (let i = 0; i <= strips; i++) {
      const { along: s, top, bottom } = slice(i);
      const wave = amplitude * s ** 1.4;
      const sideways = edge => wave * Math.sin(state.phase - 3.4 * s + edge * 0.8) + 0.04 * (1 - wind) * s * state.sway;
      const down = -droop * s * s + 0.05 * wind * s * Math.sin(state.phase * 0.8 - 2.6 * s);
      const z = PENNANT_LENGTH * s * (1 - 0.35 * droop * s);
      out.push({ z, top: [sideways(0), top + down, z], bottom: [sideways(1), bottom + down, z] });
    }
    let n = 0;
    const put = (...points) => points.forEach(p => corners.set(p, 3 * n++));
    for (let i = 0; i < strips - 1; i++) {
      const [a, b] = [out[i], out[i + 1]];
      put(a.top, a.bottom, b.bottom, a.top, b.bottom, b.top);
    }
    const [last, tip] = [out[strips - 1], out[strips]];
    put(last.top, last.bottom, tip.top);
    shape.attributes.position.needsUpdate = true;
    shape.computeVertexNormals();
  };
  flag.userData.wave(0.016, 0);
  return flag;
}

/** A teddy bear sitting with its feet on the roof. */
function createTeddy() {
  const parts = new PartsBuilder();
  const fur = '#bd9368';
  const bead = '#343c32';
  const ball = (r, x, y, z, color = fur) => parts.add(new THREE.IcosahedronGeometry(r, 1), color, { x, y, z });
  ball(0.33, 0, 0.28, 0);
  ball(0.28, 0, 0.76, 0);
  for (const side of [-1, 1]) {
    ball(0.12, side * 0.23, 0.98, 0);
    ball(0.14, side * 0.32, 0.4, 0);
    ball(0.16, side * 0.19, 0.06, -0.19);
    ball(0.035, side * 0.1, 0.8, -0.25, bead);
  }
  ball(0.07, 0, 0.7, -0.28, bead);
  const teddy = parts.mesh({ castShadow: false });
  teddy.scale.setScalar(0.85);
  return teddy;
}
