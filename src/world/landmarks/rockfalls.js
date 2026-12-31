// The falls where the rock town's beck goes over the lip of the scarp: a sheet of water down the
// chute from the lip to the pool, white where it lands, with a little mist over the pool, and
// streaks that slide slowly down it. A tower stands either side of the foot of it (see rockplan.js),
// so it falls down a slot in the rock; the trestle of the easy track crosses just below, and the fall
// is the view from it. The sound of it is the land's sound bed's already.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { RIVERS, ROCKTOWN } from '../layout.js';
import { terrainHeight } from '../terrain.js';

const BECK = RIVERS.find(river => river.id === 'rockbeck').path;
const WATER = new THREE.Color('#cdeeed');
const WHITE = new THREE.Color('#f6fbf8');
const SHEET = new THREE.Color('#9fd0d0');

export const buildRockFalls = group => runToEnd(rockFallsSlices(group));

/** The same, a slice at a time (see core/slices.js). */
export function* rockFallsSlices(group) {
  const random = createRandom(8821);
  const from = ROCKTOWN.lip - 5;
  const to = ROCKTOWN.pool + 7;
  /** The sheet's width at `s`: narrow at the lip, spreading as it comes down, and wider where it runs out over the pool. */
  const widthAt = s =>
    lerp(2.1, 3.6, smoothstep(s, ROCKTOWN.lip, ROCKTOWN.pool)) * (1 + 0.25 * smoothstep(s, ROCKTOWN.pool, to));
  /** The ground at `s` across the sheet's width, its highest point. */
  const levelAt = (s, across) => {
    const p = BECK.offset(s, across);
    return terrainHeight(p.x, p.z);
  };
  const heightAt = s => Math.max(...[-1, -0.5, 0, 0.5, 1].map(k => levelAt(s, k * widthAt(s) * 0.5))) + 0.28;

  const verts = [];
  const tints = [];
  const strip = (scale, lift) => {
    const rows = [];
    for (let s = from; s <= to + 0.01; s += 1) {
      const half = (widthAt(s) * scale) / 2;
      const [a, b] = [BECK.offset(s, -half), BECK.offset(s, half)];
      const y = heightAt(s) + lift;
      const white = smoothstep(s, ROCKTOWN.pool - 7, ROCKTOWN.pool + 1);
      rows.push({
        a: [a.x, y, a.z],
        b: [b.x, y, b.z],
        color: SHEET.clone()
          .lerp(WATER, smoothstep(s, from, ROCKTOWN.lip + 2))
          .lerp(WHITE, white),
      });
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      const [p, q] = [rows[i], rows[i + 1]];
      verts.push(...p.a, ...q.a, ...p.b, ...p.b, ...q.a, ...q.b);
      for (const c of [p.color, q.color, p.color, p.color, q.color, q.color]) tints.push(c.r, c.g, c.b);
    }
  };
  strip(1, 0);
  strip(0.55, 0.12);
  const water = new THREE.BufferGeometry();
  water.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  water.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  water.computeVertexNormals();
  water.computeBoundingSphere();
  group.add(
    new THREE.Mesh(
      water,
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        emissive: '#4f8f97',
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        forceSinglePass: true,
      }),
    ),
  );

  // Streaks sliding down the sheet, slowly and evenly.
  const streaks = Array.from({ length: 12 }, (_, i) => ({
    offset: (i + random() * 0.5) / 12,
    lateral: (random() - 0.5) * 1.6,
    speed: 0.07 + random() * 0.03,
  }));
  const streakMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.11, 0.07, 1.3),
    new THREE.MeshBasicMaterial({ color: '#f4fbf8', transparent: true, opacity: 0.8 }),
    streaks.length,
  );
  const pool = BECK.at(ROCKTOWN.pool);
  streakMesh.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(pool.x, terrainHeight(pool.x, pool.z) + 8, pool.z),
    Math.max(20, Math.hypot(BECK.at(from).x - pool.x, BECK.at(from).z - pool.z) + 12),
  );
  group.add(streakMesh);
  const dummy = new THREE.Object3D();
  const spot = (s, lateral) => {
    const p = BECK.offset(s, lateral * widthAt(s) * 0.3);
    return new THREE.Vector3(p.x, heightAt(s) + 0.2, p.z);
  };

  // The foam where it lands, and a little mist that rises from it and thins.
  const foam = [0, 1, 2].map(i => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.2 + i * 0.9, 1.8 + i * 0.9, 18),
      new THREE.MeshBasicMaterial({ color: '#eef8f4', transparent: true, opacity: 0.5, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    const p = BECK.at(ROCKTOWN.pool + 1.5);
    ring.position.set(p.x, heightAt(ROCKTOWN.pool + 1.5) + 0.12 + i * 0.01, p.z);
    group.add(ring);
    return ring;
  });
  const mist = [0, 1, 2, 3].map(i => {
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: '#f4faf8', transparent: true, opacity: 0.2, depthWrite: false }),
    );
    const p = BECK.offset(ROCKTOWN.pool - 1 + i * 1.2, (i % 2 ? 1 : -1) * 0.9);
    puff.userData = { x: p.x, y: heightAt(ROCKTOWN.pool) + 0.8, z: p.z, phase: i / 4 };
    group.add(puff);
    return puff;
  });

  return {
    update(time) {
      streaks.forEach(({ offset, lateral, speed }, i) => {
        const t = (offset + time * speed) % 1;
        const s = lerp(ROCKTOWN.lip, ROCKTOWN.pool, t);
        dummy.position.copy(spot(s, lateral));
        dummy.lookAt(spot(s + 1, lateral));
        dummy.scale.set(1, 1, 0.6 + 0.8 * t);
        dummy.updateMatrix();
        streakMesh.setMatrixAt(i, dummy.matrix);
      });
      streakMesh.instanceMatrix.needsUpdate = true;
      foam.forEach((ring, i) => {
        const pulse = (time * 0.35 + i / 3) % 1;
        ring.scale.setScalar(0.8 + pulse * 0.8);
        ring.material.opacity = 0.45 * (1 - pulse) + 0.08;
      });
      for (const puff of mist) {
        const { x, y, z, phase } = puff.userData;
        const t = (time * 0.07 + phase) % 1;
        puff.position.set(x, y + t * 3, z);
        puff.scale.setScalar(1.4 + t * 1.6);
        puff.material.opacity = 0.2 * Math.sin(t * Math.PI);
      }
    },
  };
}
