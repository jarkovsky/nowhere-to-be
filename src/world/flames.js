// Fire and smoke as every hearth in the world has them: the shape of a flame, a campfire's tongues
// of it, and the soft puffs that a chimney's smoke is made of.
import * as THREE from 'three';

const tint = new THREE.Color();

/** One flame: a low teardrop of five sides, deep orange at its foot and yellow at its tip, its faces shaded a little apart. */
export function flameGeometry() {
  const ring = [
    [0, 0],
    [0.3, 0.08],
    [0.36, 0.34],
    [0.26, 0.64],
    [0.12, 0.88],
    [0, 1.15],
  ];
  const sides = 5;
  const positions = [];
  const colors = [];
  const foot = new THREE.Color('#e4521b');
  const middle = new THREE.Color('#ff8a24');
  const tip = new THREE.Color('#ffd447');
  const colorAt = y => (y < 0.45 ? foot.clone().lerp(middle, y / 0.45) : middle.clone().lerp(tip, (y - 0.45) / 0.7));
  const light = new THREE.Vector3(0.5, 0.4, 0.75).normalize();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let k = 0; k < ring.length - 1; k++) {
    const [r0, y0] = ring[k];
    const [r1, y1] = ring[k + 1];
    for (let s = 0; s < sides; s++) {
      // Each ring turned a little on the one below, so the flame looks twisted.
      const t0 = ((s + k * 0.35) / sides) * Math.PI * 2;
      const t1 = ((s + 1 + k * 0.35) / sides) * Math.PI * 2;
      const u0 = ((s + (k + 1) * 0.35) / sides) * Math.PI * 2;
      const u1 = ((s + 1 + (k + 1) * 0.35) / sides) * Math.PI * 2;
      const quad = [
        [Math.cos(t0) * r0, y0, Math.sin(t0) * r0],
        [Math.cos(u0) * r1, y1, Math.sin(u0) * r1],
        [Math.cos(u1) * r1, y1, Math.sin(u1) * r1],
        [Math.cos(t1) * r0, y0, Math.sin(t1) * r0],
      ];
      for (const [i, j, l] of [
        [0, 1, 2],
        [0, 2, 3],
      ]) {
        a.fromArray(quad[i]);
        b.fromArray(quad[j]);
        c.fromArray(quad[l]);
        if (a.distanceTo(b) < 1e-6 || a.distanceTo(c) < 1e-6 || b.distanceTo(c) < 1e-6) continue;
        normal.subVectors(c, b).cross(a.clone().sub(b)).normalize();
        const shade = 0.82 + 0.18 * Math.abs(normal.dot(light));
        for (const p of [a, b, c]) {
          positions.push(p.x, p.y, p.z);
          tint.copy(colorAt(p.y)).multiplyScalar(shade);
          colors.push(tint.r, tint.g, tint.b);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A campfire's tongues of flame: where each stands from the middle, how big it is, and how yellow. */
const TONGUES = [
  [0, 0, 1.45, 0],
  [0.3, 0.12, 1.05, 0],
  [-0.28, 0.18, 1.12, 0],
  [0.06, -0.32, 1, 0],
  [0.14, 0.34, 0.8, 1],
  [-0.2, -0.16, 0.85, 1],
  [0.4, -0.2, 0.62, 1],
  [-0.46, -0.04, 0.6, 1],
];

/**
 * A campfire's flames, burning on the ground at (x, y, z): `mesh`, all in one draw, and
 * `update(time, size)`, which has them lick up and sink back, each in its own time.
 */
export function campfireFlames(x, y, z) {
  const mesh = new THREE.InstancedMesh(
    flameGeometry(),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
    TONGUES.length,
  );
  mesh.name = 'flames';
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y + 1, z), 2);
  TONGUES.forEach(([, , , yellow], i) => mesh.setColorAt(i, tint.setRGB(1, 1 + yellow * 0.14, 1 - yellow * 0.2)));
  const dummy = new THREE.Object3D();
  const update = (time, size = 1) => {
    TONGUES.forEach(([dx, dz, big], i) => {
      const t = time + i * 1.7;
      const lick = 1 + 0.2 * Math.sin(t * 4.7) + 0.1 * Math.sin(t * 8.1 + i);
      const wide = size * big * (1 + 0.08 * Math.sin(t * 5.6 + 1));
      dummy.position.set(x + dx * size, y, z + dz * size);
      dummy.rotation.set(0.12 * Math.sin(t * 2.3), t * 0.35, 0.12 * Math.sin(t * 1.9));
      dummy.scale.set(wide, size * big * lick, wide);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}

/**
 * What smoke is drawn with: round puffs that thin away to nothing towards their edges, so a row of
 * them runs together into a plume. The edge is found from how far round the ball a point is, which
 * needs no picture of a puff. With `drawn`, it is for a puff that is a square (see farPuffGeometry):
 * the square is turned to the camera about the puff's middle and the same ball is worked out on it,
 * lit and thinned as the round one is.
 */
export function smokeMaterial(color = '#e7e8e1', opacity = 0.17, drawn = false) {
  const material = new THREE.MeshLambertMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    emissive: '#34342f',
  });
  material.name = 'smoke';
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
      float facingUs = abs( dot( ${drawn ? 'normal' : 'normalize( vNormal )'}, normalize( vViewPosition ) ) );
      diffuseColor.a *= smoothstep( 0.12, 0.95, facingUs );
      #include <opaque_fragment>`,
    );
    if (!drawn) return;
    const shared = /* glsl */ `
      #include <common>
      varying vec2 vPuff;
      varying vec3 vPuffMiddle;`;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', shared).replace(
      '#include <project_vertex>',
      /* glsl */ `
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
      vPuffMiddle = mvPosition.xyz;
      vPuff = uv * 2.0 - 1.0;
      vec3 puffToUs = normalize( - mvPosition.xyz );
      vec3 puffAcross = normalize( cross( vec3( 0.0, 1.0, 0.0 ), puffToUs ) );
      mvPosition.xyz += ( puffAcross * transformed.x + cross( puffToUs, puffAcross ) * transformed.y ) * length( instanceMatrix[ 0 ].xyz );
      gl_Position = projectionMatrix * mvPosition;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', shared).replace(
      '#include <normal_fragment_maps>',
      /* glsl */ `
      #include <normal_fragment_maps>
      float puffOut = dot( vPuff, vPuff );
      if ( puffOut > 1.0 ) discard;
      vec3 puffToUs = normalize( - vPuffMiddle );
      vec3 puffAcross = normalize( cross( vec3( 0.0, 1.0, 0.0 ), puffToUs ) );
      normal = normalize( puffAcross * vPuff.x + cross( puffToUs, puffAcross ) * vPuff.y + puffToUs * sqrt( 1.0 - puffOut ) );`,
    );
  };
  material.customProgramCacheKey = () => (drawn ? 'smoke drawn' : 'smoke');
  return material;
}

/** One puff, as round as it needs to be for its edge not to be seen. */
export const puffGeometry = size => new THREE.IcosahedronGeometry(size, 1);

/**
 * A puff from far off: a square of two triangles for the material to draw the ball on (see smokeMaterial), so a
 * wisp of twenty-eight puffs is 56 triangles where it is 2,240 from near.
 */
export const farPuffGeometry = size => new THREE.PlaneGeometry(size * 2, size * 2);

/**
 * How far the puff of eighty triangles is from the ball drawn on the square, for a puff a metre across its
 * half: the middle of a face of it lies that much inside the ball. The drawn one takes over where that is too
 * small to be made out, as a far shape does (see farshapes.js).
 */
export const PUFF_APART = 0.066;

/** The most a puff swells as it rises, in times its size (see layPuff). */
export const PUFF_SWELL = 2.28;

/** How many thin puffs are drawn for each one asked for, close enough to run together. */
export const THICK = 4;

/**
 * Lays `puff` (an Object3D) where one is that has gone `t` of its way (0 to 1) up from `origin` to
 * `rise` metres over it: a thread at the chimney that leans over with the wind, wavers, swells and
 * thins away. `own` is a number of the puff's own.
 */
export function layPuff(puff, origin, t, rise, own) {
  const waver = Math.sin(t * 9 + own * 2.4) * 0.3 * t;
  puff.position.set(origin.x + t * t * 3.2 + waver, origin.y + t * rise, origin.z - t * t * 1.6 + waver * 0.6);
  puff.scale.setScalar((0.6 + t * 2.3) * (0.85 + 0.3 * Math.abs(Math.sin(own * 5.1))) * Math.min(1, (1 - t) * 2.5));
  puff.updateMatrix();
}
