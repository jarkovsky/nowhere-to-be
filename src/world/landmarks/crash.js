// The crash site: a small vintage high-wing plane that came down in the meadow long ago and slid
// on its belly, nose low, with a bent propeller and one wing torn off and lying a little way
// back. Its paint has faded, and the grass and wildflowers have grown up round it. Behind it
// runs a long scar of torn earth, with a few panels and a wheel scattered along it.
//
// The plane and all that came off it are a model made in Blender (see models/wreck.py), life size.
// The one built from boxes here is for when the file of models could not be had.
import * as THREE from 'three';
import { createRandom, valueNoise } from '../../core/math.js';
import { CRASH } from '../layout.js';
import { placeDrawn, terrainHeight } from '../terrain.js';
import { fileOf } from '../../vehicles/modelled.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { framer } from './frame.js';

const CREAM = '#e3d6b4';
const RED = '#a9483b';
const GLASS = '#44535a';
const METAL = '#8d8f88';
const DARK = '#2c2b29';
const EARTH = ['#6d4f34', '#85633f', '#5f452d'];

/** Further from the camera than this, in metres, the modelled plane is drawn as its far shape. */
const FAR = 130;

/** Which piece of the plane's skin lies at each of CRASH.panels. */
const PIECES = ['door', 'sheet', 'cowl', 'sheet'];

/** How far each wing of the plane built here reaches from the side of the fuselage. */
const SPAN = 5.2;
const CHORD = 1.45;
/** The tail sticks up this far above the ground, in the plane's own frame. */
const BELLY = 0.12;
/** The plane is built life size, then made a fifth bigger, so it can be made out from far along the track. */
const SIZE = 1.2;

/**
 * A wing, flat, from its root at x = 0 out to `length`, a little thicker towards the root and
 * with a faded red tip. `side` is 1 or -1: which way it points.
 */
function wing(parts, at, side, { length = SPAN, tip = true } = {}) {
  const [thick, tipLength] = [0.14, 0.55];
  const body = length - (tip ? tipLength : 0);
  parts.box(body, thick, CHORD, CREAM, at(side * (body / 2), 0, 0));
  if (tip) parts.box(tipLength, thick - 0.02, CHORD - 0.04, RED, at(side * (body + tipLength / 2), 0, 0));
}

/** The plane, built in its own frame: belly on the ground at y = 0, nose towards +Z, left wing to +X. */
function planeParts(parts) {
  const at = (x, y, z, extra = {}) => ({ x, y, z, ...extra });
  // Cabin, with the cowling in front of it and the tail boom behind, each a little narrower.
  parts.box(1.2, 1.35, 2.6, CREAM, at(0, BELLY + 0.675, 0.1));
  parts.box(1.1, 1.0, 1.5, CREAM, at(0, BELLY + 0.5, 2.15));
  parts.box(0.96, 1.05, 1.7, CREAM, at(0, BELLY + 0.62, -2.05));
  parts.box(0.7, 0.8, 1.5, CREAM, at(0, BELLY + 0.7, -3.5));
  parts.box(0.46, 0.55, 1.1, CREAM, at(0, BELLY + 0.78, -4.6));
  // A faded red stripe all the way along, a little proud of the paint, and dark windows.
  for (const side of [-1, 1]) {
    parts.box(0.03, 0.14, 2.6, RED, at(side * 0.6, BELLY + 0.62, 0.1));
    parts.box(0.03, 0.14, 1.5, RED, at(side * 0.55, BELLY + 0.5, 2.15));
    parts.box(0.03, 0.12, 1.7, RED, at(side * 0.49, BELLY + 0.6, -2.05));
    parts.box(0.03, 0.12, 1.5, RED, at(side * 0.355, BELLY + 0.68, -3.5));
    parts.box(0.03, 0.55, 1.35, GLASS, at(side * 0.6, BELLY + 1.0, 0.45));
    parts.box(0.03, 0.5, 0.7, GLASS, at(side * 0.6, BELLY + 1.0, -0.85));
  }
  // The windscreen, raked back.
  parts.box(1.02, 0.5, 0.05, GLASS, at(0, BELLY + 1.38, 1.4, { rx: -0.5 }));
  // The nose: a dark intake in the cowling, a red cap and the spinner, set back a little where it struck.
  parts.box(0.8, 0.5, 0.04, DARK, at(0, BELLY + 0.4, 2.92));
  parts.box(1.14, 0.18, 1.56, RED, at(0, BELLY + 0.9, 2.15));
  parts.add(new THREE.ConeGeometry(0.3, 0.5, 8), METAL, at(0, BELLY + 0.55, 3.2, { rx: Math.PI / 2 }));
  // The propeller: one blade standing up, bent over at its tip; the other broken off short.
  parts.box(0.14, 1.0, 0.05, DARK, at(0, BELLY + 1.05, 3.35));
  parts.box(0.14, 0.45, 0.05, DARK, at(0, BELLY + 1.7, 3.3, { rx: -0.7 }));
  parts.box(0.14, 0.3, 0.05, DARK, at(0, BELLY + 0.3, 3.35));
  // The middle of the wing over the cabin, and the wing that is left, on a strut.
  parts.box(1.2, 0.14, CHORD, CREAM, at(0, BELLY + 1.42, 0.1));
  wing(parts, (x, y, z, extra) => at(x + 0.6, BELLY + 1.42 + y, z + 0.1, extra), 1);
  parts.beam({ x: 0.6, y: BELLY + 0.3, z: 0.1 }, { x: 2.6, y: BELLY + 1.36, z: 0.1 }, 0.07, METAL);
  // Where the other came off: a stump of wing, torn across, with ribs showing.
  parts.box(0.55, 0.14, CHORD, CREAM, at(-0.88, BELLY + 1.42, 0.1));
  for (const z of [-0.5, 0, 0.5]) {
    parts.box(0.34, 0.06, 0.05, METAL, at(-1.35, BELLY + 1.45, 0.1 + z + 0.04 * Math.sign(z), { rz: 0.2 * z }));
  }
  // The tail: a fin that is still straight, with a red rudder, and the tailplane, one side bent down.
  parts.box(0.1, 1.5, 1.1, CREAM, at(0, BELLY + 1.5, -4.35, { rx: 0.0 }));
  parts.box(0.12, 1.25, 0.5, RED, at(0, BELLY + 1.62, -5.15));
  parts.box(1.5, 0.12, 0.8, CREAM, at(0.85, BELLY + 0.95, -4.65));
  parts.box(1.5, 0.12, 0.8, CREAM, at(-0.95, BELLY + 0.9, -4.65, { rz: 0.3 }));
  // The undercarriage: a wheel still on its bent leg on the left, folded back under the wing.
  parts.box(0.09, 0.9, 0.14, METAL, at(0.9, BELLY + 0.1, 0.55, { rz: -0.9 }));
  parts.add(
    new THREE.CylinderGeometry(0.33, 0.33, 0.2, 10),
    DARK,
    at(1.45, BELLY + 0.1, 0.6, { rz: Math.PI / 2 - 0.15 }),
  );
  parts.add(
    new THREE.CylinderGeometry(0.15, 0.15, 0.24, 8),
    METAL,
    at(1.45, BELLY + 0.1, 0.6, { rz: Math.PI / 2 - 0.15 }),
  );
}

/** Parts of the plane laid in the world: settled on the slope, nose low. */
function settle(parts, from, { x, z, rotation }, ground = terrainHeight) {
  const [nose, tail] = [3 * SIZE, -4.5 * SIZE].map(lz => {
    const p = framer({ x, z, rotation }, 0).local(0, lz);
    return ground(p.x, p.z);
  });
  // The ground falls away to the nose; the plane lies along it, a little more nose-down.
  const pitch = Math.atan2(tail - nose, 7.5 * SIZE) + 0.05;
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(x, ground(x, z) - BELLY * SIZE - 0.04, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, rotation, 0, 'YXZ')),
    new THREE.Vector3(SIZE, SIZE, SIZE),
  );
  for (const part of parts.parts.slice(from)) part.applyMatrix4(matrix);
}

/**
 * Where something that lies on the ground goes: about (x, z), its local +Z turned by `rotation`,
 * leaning as the ground does under it. It is held up by the ground `halfX` to either side of its
 * middle and `halfZ` ahead and behind, tipped forward by `pitch` more, and `sunk` that deep.
 */
function lying({ x, z, rotation }, halfX, halfZ, { pitch = 0, sunk = 0, ground = terrainHeight } = {}) {
  const { local } = framer({ x, z, rotation }, 0);
  const under = (lx, lz) => {
    const p = local(lx, lz);
    return ground(p.x, p.z);
  };
  const [left, right, ahead, behind] = [under(halfX, 0), under(-halfX, 0), under(0, halfZ), under(0, -halfZ)];
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, (left + right + ahead + behind) / 4 - sunk, z),
    new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        Math.atan2(behind - ahead, 2 * halfZ) + pitch,
        rotation,
        Math.atan2(left - right, 2 * halfX),
        'YXZ',
      ),
    ),
    new THREE.Vector3(1, 1, 1),
  );
}

/** Turns a model, which faces -Z, to face the +Z of the frame it is put in. */
const ABOUT = new THREE.Matrix4().makeRotationY(Math.PI);

/** The plane of the model where `matrix` puts it, whole or (with `far`) as its far shape, in one mesh. */
function modelledPlane(found, matrix, far = false) {
  const parts = new PartsBuilder();
  const nodes = far ? found.far : [found.node('body'), found.node('wheel.l')];
  for (const node of nodes) parts.add(node.geometry, null, matrix.clone().multiply(ABOUT).multiply(node.modelMatrix));
  return parts.mesh();
}

/** How the model of the plane lies: nose low, and settled into the meadow. */
const settled = (at, ground) => lying(at, 1.6, 2.4, { pitch: 0.012, sunk: 0.08, ground });

/** The wreck on its own at the origin, nose low and facing -Z like the other models, for the viewer. */
export function wreckedPlane() {
  const found = fileOf('wreck');
  if (found)
    return modelledPlane(
      found,
      settled({ x: 0, z: 0, rotation: Math.PI }, () => 0),
    );
  const parts = new PartsBuilder({ bevel: 0.04 });
  planeParts(parts);
  settle(parts, 0, { x: 0, z: 0, rotation: Math.PI }, () => 0);
  return new THREE.Mesh(parts.geometry(), vertexColorMaterial);
}

/** The torn-off wing, lying on the ground. */
function looseWing(parts, obstacles) {
  const { x, z, rotation } = CRASH.wing;
  const y = terrainHeight(x, z);
  const frame = framer({ x, z, rotation }, y);
  obstacles.push({
    ...frame.local(0, 0),
    halfX: (SPAN / 2 + 0.2) * SIZE,
    halfZ: (CHORD / 2 + 0.2) * SIZE,
    rotation,
    radius: 0,
  });
  const found = fileOf('wreck');
  if (found) {
    parts.add(found.node('wing').geometry, null, lying(CRASH.wing, 2.6, 0.6, { sunk: 0.06 }).multiply(ABOUT));
    return;
  }
  // Its root end faces the plane, torn across; it lies on its side edge on a tussock, tilted.
  const start = parts.parts.length;
  wing(parts, (lx, ly, lz, extra) => ({ x: lx - SPAN / 2, y: ly + 0.16, z: lz, ...extra }), 1);
  const turn = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, rotation, 0, 'YXZ')),
    new THREE.Vector3(SIZE, SIZE, SIZE),
  );
  for (const part of parts.parts.slice(start)) part.applyMatrix4(turn);
}

/** A strip of torn earth along the scar, narrowest where the plane first touched down, with a berm of earth along each side. */
function scar(parts) {
  const random = createRandom(4513);
  const path = CRASH.scar;
  const step = 0.9;
  const halfWidth = s => 1.55 - 0.85 * (s / path.length) + 0.12 * Math.sin(s * 0.9);
  /** Where the strip has its corners across it, from edge to edge: lowest along the middle, as a furrow is. */
  const across = [-1, -0.55, 0, 0.55, 1];
  const earth = EARTH.map(color => new THREE.Color(color));
  const mixed = new THREE.Color();
  const corners = [];
  for (let s = 0; s <= path.length; s += step) {
    corners.push(
      across.map(share => {
        // Its edges are ragged.
        const ragged = Math.abs(share) === 1 ? 1 + 0.4 * (valueNoise(s / 1.1, share * 7, 8) - 0.5) : 1;
        const p = path.offset(s, share * halfWidth(s) * ragged);
        // Lighter and darker earth run into each other, a couple of metres across.
        const dark = valueNoise(p.x / 2.2, p.z / 2.2, 5);
        mixed.copy(earth[2]).lerp(earth[1], 0.15 + 0.55 * dark);
        if (Math.abs(share) < 0.3) mixed.lerp(earth[2], 0.45);
        return { at: [p.x, terrainHeight(p.x, p.z) + 0.03, p.z], color: mixed.toArray() };
      }),
    );
  }
  const strip = corners.slice(1).flatMap((row, i) =>
    across.slice(1).flatMap((_, k) => {
      const [a, b, c, d] = [corners[i][k], corners[i][k + 1], row[k], row[k + 1]];
      return [a, b, c, b, d, c];
    }),
  );
  // Wound so that the strip faces up, whichever side is which.
  const [a, b, c] = strip.map(({ at }) => at);
  if ((b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2])) strip.reverse();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      strip.flatMap(({ at }) => at),
      3,
    ),
  );
  geometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      strip.flatMap(({ color }) => color),
      3,
    ),
  );
  geometry.computeVertexNormals();
  parts.add(geometry, null);
  // Banks of turned earth either side, and clods in the furrow.
  const clod = new THREE.IcosahedronGeometry(1, 0);
  for (let s = 1; s < path.length; s += 2.2 + random() * 1.4) {
    const side = random() < 0.5 ? -1 : 1;
    const p = path.offset(s, side * (halfWidth(s) + 0.1 + random() * 0.3));
    const size = 0.35 + random() * 0.4 * (1 - 0.5 * (s / path.length));
    parts.add(clod, EARTH[Math.floor(random() * 3)], {
      x: p.x,
      y: terrainHeight(p.x, p.z) - 0.12,
      z: p.z,
      sx: size * 1.4,
      sy: 0.05 + size * 0.07,
      sz: size,
      ry: random() * 3,
    });
  }
  for (let k = 0; k < 14; k++) {
    const p = path.offset(random() * path.length, (random() - 0.5) * 1.8);
    const size = 0.1 + random() * 0.15;
    parts.add(clod, EARTH[2], {
      x: p.x,
      y: terrainHeight(p.x, p.z),
      z: p.z,
      sx: size,
      sy: size * 0.5,
      sz: size,
      ry: k,
    });
  }
}

/** The wheel's middle, half its width off the ground it lies on. */
const LIFTED = new THREE.Matrix4().makeTranslation(0, 0.085, 0);

/** Panels of the plane's skin lying about, and a wheel that came off. */
function debris(parts, obstacles) {
  const found = fileOf('wreck');
  if (found) {
    CRASH.panels.forEach((at, i) =>
      parts.add(found.node(PIECES[i]).geometry, null, lying(at, 0.4, 0.4, { sunk: 0.015 })),
    );
    const { x, z } = CRASH.wheel;
    const at = { x, z, rotation: 0 };
    parts.add(found.node('wheel').geometry, null, lying(at, 0.3, 0.3).multiply(LIFTED));
    // Lying flat in the grass, the wheel is a bump a car rides over.
    const climb = placeDrawn(x, z, parts.parts.at(-1));
    parts.add(found.node('leg').geometry, null, lying({ x: x + 0.75, z: z + 0.35, rotation: 0.5 }, 0.4, 0.4));
    obstacles.push({ x, z, radius: 0.5, climb });
    return;
  }
  const random = createRandom(4517);
  CRASH.panels.forEach(({ x, z, rotation }, i) => {
    const y = terrainHeight(x, z);
    const [w, d] = [0.6 + random() * 0.4, 0.5 + random() * 0.3];
    // Lying almost flat, a little tipped.
    const lean = 0.05;
    parts.box(w, 0.04, d, i % 3 === 0 ? RED : CREAM, {
      x,
      y: y + 0.02 + (w / 2) * Math.sin(lean),
      z,
      ry: rotation,
      rz: lean,
    });
  });
  const { x, z } = CRASH.wheel;
  const y = terrainHeight(x, z);
  parts.add(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 10), DARK, { x, y: y + 0.1, z, rz: 0.12 });
  const tyre = parts.parts.at(-1);
  parts.add(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 8), METAL, { x, y: y + 0.1, z, rz: 0.12 });
  // Lying flat in the grass, the wheel is a bump a car rides over.
  const climb = placeDrawn(x, z, tyre, parts.parts.at(-1));
  parts.box(0.09, 0.8, 0.14, METAL, { x: x + 0.45, y: y + 0.1, z, ry: 0.5, rz: Math.PI / 2 - 0.05 });
  obstacles.push({ x, z, radius: 0.5, climb });
}

/** Tall grass and wildflowers grown up round the plane and along its scar. */
function wildlife(parts) {
  const random = createRandom(4519);
  const tuft = new THREE.ConeGeometry(0.045, 1, 3);
  const bloom = new THREE.IcosahedronGeometry(0.06, 0);
  const flowers = ['#e1b73b', '#efe7d2', '#8b60a9', '#d9782c', '#d9d36a'];
  const grass = ['#e2bd57', '#d0ab50', '#c3b25c', '#ead078'];
  const { x: cx, z: cz, rotation } = CRASH;
  const { local } = framer({ x: cx, z: cz, rotation });
  /** True where the plane, its wing or its scar lie, which the grass leaves bare. */
  const bare = (x, z) =>
    CRASH.scar.isNear(x, z, 1.7) ||
    Math.hypot(x - CRASH.wing.x, z - CRASH.wing.z) < 3.4 ||
    Math.hypot(x - cx, z - cz) < 1.5;
  const spot = () => {
    for (;;) {
      // Thickest round the plane, thinning out along the scar.
      const a = random() * Math.PI * 2;
      const r = 1.3 + Math.sqrt(random()) * 13;
      const p =
        random() < 0.3
          ? CRASH.scar.offset(random() * CRASH.scar.length, (random() - 0.5) * 7)
          : { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
      if (!bare(p.x, p.z)) return p;
    }
  };
  for (let k = 0; k < 90; k++) {
    // Along the plane's flanks the tufts grow right up against it, in a row under each wing.
    const p =
      k < 24 ? local((k % 2 ? 1 : -1) * (1.1 + random() * 0.8), (-3.4 + (k / 24) * 7 + random()) * SIZE) : spot();
    if (bare(p.x, p.z) && k >= 24) continue;
    const y = terrainHeight(p.x, p.z);
    const height = 0.7 + random() * 0.7;
    for (let blade = 0; blade < 3; blade++) {
      parts.add(tuft, grass[Math.floor(random() * grass.length)], {
        x: p.x + (random() - 0.5) * 0.3,
        y: y + height / 2 - 0.15,
        z: p.z + (random() - 0.5) * 0.3,
        sy: height * (0.8 + random() * 0.4),
        rx: (random() - 0.5) * 0.25,
        rz: (random() - 0.5) * 0.25,
      });
    }
  }
  for (let k = 0; k < 75; k++) {
    const p = spot();
    const y = terrainHeight(p.x, p.z);
    const height = 0.35 + random() * 0.4;
    parts.box(0.02, height, 0.02, '#8aa052', { x: p.x, y: y + height / 2 - 0.02, z: p.z });
    parts.add(bloom, flowers[Math.floor(random() * flowers.length)], { x: p.x, y: y + height, z: p.z, sy: 0.7 });
  }
}

/** The plane where it came to rest: the model, a plain shape of it from far off, or else the one built here. */
function plane(parts) {
  const found = fileOf('wreck');
  if (!found) {
    // Built in its own frame, then settled onto the slope.
    const built = new PartsBuilder({ bevel: 0.04 });
    planeParts(built);
    settle(built, 0, CRASH);
    parts.parts.push(...built.parts);
    return null;
  }
  // About its own middle, which is what it is near to or far from.
  const lies = settled(CRASH);
  const shown = new THREE.LOD();
  shown.position.setFromMatrixPosition(lies);
  lies.setPosition(0, 0, 0);
  shown.addLevel(modelledPlane(found, lies), 0).addLevel(modelledPlane(found, lies, true), FAR, 0.05);
  shown.levels[1].object.visible = false;
  // The one not drawn is left alone each frame, so both have their place from the start.
  shown.updateMatrixWorld(true);
  return shown;
}

export function buildCrash(scene, obstacles) {
  const parts = new PartsBuilder();
  const shown = plane(parts);
  if (shown) scene.add(shown);
  looseWing(parts, obstacles);
  scar(parts);
  debris(parts, obstacles);
  wildlife(parts);
  // The fuselage from the tail to the nose, the wing and the tailplane.
  const { local } = framer(CRASH);
  const [back, front, wide] = shown ? [-4.8, 2.35, 0.8] : [-4.9 * SIZE, 3.1 * SIZE, 0.75 * SIZE];
  const [tail, nose] = [local(0, back), local(0, front)];
  obstacles.push({ ax: tail.x, az: tail.z, bx: nose.x, bz: nose.z, radius: wide });
  obstacles.push({
    ...local(3.3 * SIZE, 0.1 * SIZE),
    halfX: (SPAN / 2 + 0.2) * SIZE,
    halfZ: (CHORD / 2 + 0.1) * SIZE,
    rotation: CRASH.rotation,
    radius: 0,
  });
  obstacles.push({
    ...local(0, shown ? -4.95 : -4.65 * SIZE),
    halfX: 1.8 * SIZE,
    halfZ: 0.5 * SIZE,
    rotation: CRASH.rotation,
    radius: 0,
  });
  scene.add(parts.mesh());
}
