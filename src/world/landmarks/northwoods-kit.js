// What the northwoods' places and animals are put together with: skins stretched over ribs, a small
// fire that can be lit, and a troop of animals of one kind drawn in three calls however many there are.
import * as THREE from 'three';
import { clamp } from '../../core/math.js';
import { ANIMAL_BEVEL, PartsBuilder, flatMaterial } from '../build.js';
import { pulled } from '../dots.js';
import { terrainHeight } from '../terrain.js';

/** Weathered boards and logs. */
export const WOOD = { old: '#7d7467', older: '#6a6258', pale: '#9a8f7c', dark: '#4e463d', fresh: '#a98d63' };
export const RUST = '#8a5a40';
export const IRON = '#45443f';

/** Adds what `parts` holds to `group` as one mesh, set down at (x, z) on the ground or at `y`, turned `ry`. */
export function setDown(group, parts, { x, z, y = terrainHeight(x, z), ry = 0, ...look }) {
  const mesh = parts.mesh(look);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  group.add(mesh);
  return mesh;
}

/**
 * A skin over ribs: `ribs` is a list of `{ x, ring }` along +X, each ring the same number of [y, z]
 * corners in order round it. Closed at both ends.
 */
export function skin(ribs) {
  const corners = ribs.map(({ x, ring }) => ring.map(([y, z]) => [x, y, z]));
  const points = [];
  const n = corners[0].length;
  for (let i = 0; i < corners.length - 1; i++) {
    for (let k = 0; k < n; k++) {
      const [a, b] = [corners[i][k], corners[i][(k + 1) % n]];
      const [c, d] = [corners[i + 1][k], corners[i + 1][(k + 1) % n]];
      points.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  }
  const cap = (ring, flip) => {
    for (let k = 1; k < n - 1; k++) {
      const [a, b, c] = [ring[0], ring[k], ring[k + 1]];
      points.push(...a, ...(flip ? c : b), ...(flip ? b : c));
    }
  };
  cap(corners[0], true);
  cap(corners.at(-1), false);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A soft round glow painted once, for every fire here. */
let glowMap = null;
function softGlow() {
  if (glowMap) return glowMap;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 178, 92, 0.85)');
  gradient.addColorStop(0.4, 'rgba(255, 146, 70, 0.32)');
  gradient.addColorStop(1, 'rgba(255, 132, 58, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  glowMap = new THREE.CanvasTexture(canvas);
  return glowMap;
}

const dummy = new THREE.Object3D();

/** A fire at (x, y, z), out until `burn` gives it something: five flames in one call, and its light on the ground round it. */
export function addFire(group, x, y, z) {
  const flames = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.2, 0.8, 5).translate(0, 0.4, 0),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    5,
  );
  const tones = ['#f08a3c', '#f6a244', '#f5963f', '#ffc860', '#ffe08f'].map(tone => new THREE.Color(tone));
  tones.forEach((tone, i) => flames.setColorAt(i, tone));
  flames.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y + 0.5, z), 1.2);
  const light = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2),
    pulled(
      new THREE.MeshBasicMaterial({
        map: softGlow(),
        color: '#ffa05c',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }),
    ),
  );
  light.position.set(x, y + 0.12, z);
  group.add(flames, light);
  let time = 0;
  const burn = (dt, size, night) => {
    time += dt;
    flames.visible = size > 0.02;
    light.visible = flames.visible && night > 0.05;
    if (!flames.visible) return;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.9 + 0.4;
      const from = i < 3 ? 0.2 : 0.06;
      const lick = 1 + Math.sin(time * (6.5 + i * 1.7) + i * 2) * 0.16;
      dummy.position.set(x + Math.cos(a) * from * size, y, z + Math.sin(a) * from * size);
      dummy.rotation.set(Math.sin(time * 4 + i) * 0.09, time * 0.6 + i, Math.cos(time * 3.4 + i * 2) * 0.09);
      const wide = size * (i < 3 ? 1 : 0.7);
      dummy.scale.set(wide, size * lick * (i === 3 ? 1.35 : 0.95), wide);
      dummy.updateMatrix();
      flames.setMatrixAt(i, dummy.matrix);
    }
    flames.instanceMatrix.needsUpdate = true;
    light.material.opacity = clamp(night, 0, 1) * size * (0.8 + Math.sin(time * 7) * 0.06);
  };
  burn(0, 0, 0);
  return burn;
}

/** What the animals are painted with: lighter than other things, so that a dark coat still shows its shape in the shade. */
const coat = flatMaterial('#ffffff', { vertexColors: true });
coat.color.setScalar(1.5);

/**
 * `count` animals of one `kind` (as in KINDS in herds.js: their body, head and leg, facing +X, and where
 * the head and the legs are hung), in three calls. They keep within `reach` metres of `middle`.
 * `pose(i, { x, y, z, heading, scale, nod, look, stride, pace })` sets one: `nod` lowers its head,
 * `look` turns it, its legs swing `pace` far at `stride`, and it sits up by `sits` radians. `flush()`
 * sends them all.
 */
export function createTroop(group, kind, count, { x, z }, reach) {
  const about = new THREE.Sphere(new THREE.Vector3(x, terrainHeight(x, z), z), reach);
  const [bodies, heads, legs] = [
    [kind.body, count],
    [kind.head, count],
    [kind.leg, count * 4],
  ].map(([build, n]) => {
    const mesh = new THREE.InstancedMesh(build(new PartsBuilder({ bevel: ANIMAL_BEVEL })).geometry(), coat, n);
    mesh.castShadow = true;
    mesh.boundingSphere = about;
    group.add(mesh);
    return mesh;
  });
  const root = new THREE.Object3D();
  const neck = new THREE.Object3D();
  neck.position.set(kind.neck[0], kind.neck[1], 0);
  neck.rotation.order = 'YZX';
  const hips = [-1, 1].flatMap(along =>
    [-1, 1].map(side => {
      const hip = new THREE.Object3D();
      hip.position.set(along * kind.feet[0], kind.hip, side * kind.feet[1]);
      return hip;
    }),
  );
  root.add(neck, ...hips);
  return {
    pose(i, { x: px, y, z: pz, heading, scale = 1, nod = 0, look = 0, stride = 0, pace = 0, sits = 0 }) {
      root.position.set(px, y + Math.abs(Math.sin(stride)) * 0.05 * pace * scale, pz);
      root.rotation.set(0, heading, sits, 'YZX');
      root.scale.setScalar(scale);
      neck.rotation.set(0, look, -nod);
      hips.forEach((hip, k) => {
        const swing = Math.sin(stride + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.5 * pace;
        // Sitting, its front legs stay upright and its hind ones go out before it.
        hip.rotation.z = swing - sits + (k < 2 && sits ? 1.15 : 0);
      });
      root.updateMatrixWorld(true);
      bodies.setMatrixAt(i, root.matrixWorld);
      heads.setMatrixAt(i, neck.matrixWorld);
      hips.forEach((hip, k) => legs.setMatrixAt(i * 4 + k, hip.matrixWorld));
    },
    flush() {
      for (const mesh of [bodies, heads, legs]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
