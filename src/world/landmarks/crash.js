// The crash site: a small vintage high-wing plane that came down in the meadow long ago and slid
// on its belly, nose low, with a bent propeller and one wing torn off and lying a little way
// back. Its paint has faded, and the grass and wildflowers have grown up round it. Behind it
// runs a long scar of torn earth, with a few panels and a wheel scattered along it.
//
// The plane and all that came off it are a model made in Blender (see models/wreck.py), life size.
import * as THREE from 'three';
import { createRandom, valueNoise } from '../../core/math.js';
import { CRASH } from '../layout.js';
import { placeDrawn, terrainHeight } from '../terrain.js';
import { fileOf } from '../../vehicles/modelled.js';
import { PartsBuilder } from '../build.js';
import { framer } from './frame.js';

const EARTH = ['#6d4f34', '#85633f', '#5f452d'];

/** Further from the camera than this, in metres, the modelled plane is drawn as its far shape. */
const FAR = 130;

/** Which piece of the plane's skin lies at each of CRASH.panels. */
const PIECES = ['door', 'sheet', 'cowl', 'sheet'];

/** How far each wing reaches from the side of the fuselage, and how deep it is, before `SIZE`. */
const SPAN = 5.2;
const CHORD = 1.45;
/** What is solid of its wings is laid out for a plane this much smaller than the model. */
const SIZE = 1.2;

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
function modelledPlane(matrix, far = false) {
  const found = fileOf('wreck');
  const parts = new PartsBuilder();
  const nodes = far ? found.far : [found.node('body'), found.node('wheel.l')];
  for (const node of nodes) parts.add(node.geometry, null, matrix.clone().multiply(ABOUT).multiply(node.modelMatrix));
  return parts.mesh();
}

/** How the model of the plane lies: nose low, and settled into the meadow. */
const settled = (at, ground) => lying(at, 1.6, 2.4, { pitch: 0.012, sunk: 0.08, ground });

/** The wreck on its own at the origin, nose low and facing -Z like the other models, for the viewer. */
export function wreckedPlane() {
  return modelledPlane(settled({ x: 0, z: 0, rotation: Math.PI }, () => 0));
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
  parts.add(fileOf('wreck').node('wing').geometry, null, lying(CRASH.wing, 2.6, 0.6, { sunk: 0.06 }).multiply(ABOUT));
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

/** The plane where it came to rest: the model, and a plain shape of it from far off. */
function plane() {
  // About its own middle, which is what it is near to or far from.
  const lies = settled(CRASH);
  const shown = new THREE.LOD();
  shown.position.setFromMatrixPosition(lies);
  lies.setPosition(0, 0, 0);
  shown.addLevel(modelledPlane(lies), 0).addLevel(modelledPlane(lies, true), FAR, 0.05);
  shown.levels[1].object.visible = false;
  // The one not drawn is left alone each frame, so both have their place from the start.
  shown.updateMatrixWorld(true);
  return shown;
}

export function buildCrash(scene, obstacles) {
  const parts = new PartsBuilder();
  scene.add(plane());
  looseWing(parts, obstacles);
  scar(parts);
  debris(parts, obstacles);
  wildlife(parts);
  // The fuselage from the tail to the nose, the wing and the tailplane.
  const { local } = framer(CRASH);
  const [tail, nose] = [local(0, -4.8), local(0, 2.35)];
  obstacles.push({ ax: tail.x, az: tail.z, bx: nose.x, bz: nose.z, radius: 0.8 });
  obstacles.push({
    ...local(3.3 * SIZE, 0.1 * SIZE),
    halfX: (SPAN / 2 + 0.2) * SIZE,
    halfZ: (CHORD / 2 + 0.1) * SIZE,
    rotation: CRASH.rotation,
    radius: 0,
  });
  obstacles.push({
    ...local(0, -4.95),
    halfX: 1.8 * SIZE,
    halfZ: 0.5 * SIZE,
    rotation: CRASH.rotation,
    radius: 0,
  });
  scene.add(parts.mesh());
}
