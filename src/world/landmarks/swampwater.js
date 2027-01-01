// What makes the swamp's water look as still as it is: the trees and whatever else stands in it seen
// upside down in it, the mist that lies on it in the morning and the evening, and the fireflies at night.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { SWAY, TINTED_COLOR } from '../detail.js';
import { jointed } from '../joints.js';
import { HAZE } from '../sky.js';
import { SWAMP, WATER } from '../swamp.js';
import { DOT_SHARE } from '../dots.js';

// --- What the water mirrors ---------------------------------------------------------------------

/**
 * Each corner is put where the eye sees its image: on the water, on the way to the point as far
 * under it as the corner is above it. So the whole image lies on the water, and banks and reeds hide
 * it as they hide the water. It is drawn a hair nearer the nearer the thing itself is, so that its
 * own front hides its back.
 */
const MIRROR_VERTEX = /* glsl */ `
  vec4 mvPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  mvPosition = modelMatrix * mvPosition;
  float overWater = max( mvPosition.y - waterLevel, 0.0 );
  // The water is never quite still: the image wavers, the more the higher up the thing it is.
  mvPosition.xz += vec2( sin( swayTime * 1.3 + overWater * 0.9 + mvPosition.x ), cos( swayTime * 1.1 + overWater * 0.7 + mvPosition.z ) ) * min( overWater, 6.0 ) * 0.012;
  vec3 image = vec3( mvPosition.x, waterLevel - overWater, mvPosition.z );
  float eyeOver = max( cameraPosition.y - waterLevel, 0.1 );
  vMirrored = cameraPosition + ( image - cameraPosition ) * ( eyeOver / ( eyeOver + overWater ) );
  vMirrored.y = waterLevel + 0.03;
  mvPosition = viewMatrix * vec4( image, 1.0 );
  vec4 imageDepth = projectionMatrix * mvPosition;
  gl_Position = projectionMatrix * viewMatrix * vec4( vMirrored, 1.0 );
  gl_Position.z += gl_Position.w * 0.01 * ( imageDepth.z / max( imageDepth.w, 0.5 ) - 1.0 );
`;

/** The image over the water's own colour in the same light: hardly there straight down, and nearly all there is at a low angle. */
const MIRROR_FRAGMENT = /* glsl */ `
  vec3 upInView = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  vec3 onWater = ambientLightColor;
  #if NUM_HEMI_LIGHTS > 0
    onWater += getHemisphereLightIrradiance( hemisphereLights[ 0 ], upInView );
  #endif
  #if NUM_DIR_LIGHTS > 0
    onWater += directionalLights[ 0 ].color * max( dot( directionalLights[ 0 ].direction, upInView ), 0.0 );
  #endif
  float low = pow( 1.0 - clamp( normalize( cameraPosition - vMirrored ).y, 0.0, 1.0 ), 3.0 );
  outgoingLight = mix( onWater * waterTone * RECIPROCAL_PI, outgoingLight * 0.8, 0.12 + 0.76 * low );
  #include <opaque_fragment>
`;

const uniforms = { waterLevel: { value: WATER }, waterTone: { value: new THREE.Color(SWAMP.waterColor) } };

/** A material that draws the image in the water of whatever is painted by its corners; `tinted` for plants, whose leaves take each one's own tint. */
function mirrorMaterial(name, tinted) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.BackSide, name });
  material.defines = { [tinted ? 'MIRROR_TINTED' : 'MIRROR_PLAIN']: '' };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms, { swayTime: SWAY.time });
    const pars = 'varying vec3 vMirrored;\nuniform float waterLevel;\nuniform float swayTime;\n';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${pars}#ifdef MIRROR_TINTED\nattribute float tinted;\n#endif`)
      // Seen upside down its faces are wound the other way, but the light on them is the same.
      .replace(
        '#include <defaultnormal_vertex>',
        '#include <defaultnormal_vertex>\ntransformedNormal = - transformedNormal;',
      )
      .replace('#include <project_vertex>', MIRROR_VERTEX);
    if (tinted) shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', TINTED_COLOR);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMirrored;\nuniform vec3 waterTone;')
      .replace('#include <opaque_fragment>', MIRROR_FRAGMENT);
  };
  return material;
}

const plain = mirrorMaterial('mirrored', false);
/** For the scatter: plants in the water, upside down. Their shape must be one from `forMirror`. */
export const mirroredPlants = mirrorMaterial('mirrored plants', true);

/** `geometry` for drawing its image: drawn whenever the thing could be, though the image itself lies nearer than it. */
export function forMirror(geometry) {
  const image = geometry.clone();
  image.computeBoundingSphere();
  const { center, radius } = image.boundingSphere;
  image.boundingSphere = new THREE.Sphere(new THREE.Vector3(), center.length() + radius);
  return image;
}

/** The image in the water of a `mesh` built by PartsBuilder, to go in the same group. */
export function imageOf(mesh) {
  const { joints } = mesh.userData;
  const image = new THREE.Mesh(mesh.geometry, joints ? jointed(plain, joints) : plain);
  // It may be seen where the thing itself isn't, and moves with it.
  image.onBeforeRender = mesh.onBeforeRender;
  image.position.copy(mesh.position);
  image.rotation.copy(mesh.rotation);
  image.scale.copy(mesh.scale);
  image.frustumCulled = false;
  return image;
}

/** The same for an instanced `mesh`: the image of each goes with it. */
export function instancedImage(mesh) {
  const image = new THREE.InstancedMesh(mesh.geometry, plain, mesh.count);
  image.instanceMatrix = mesh.instanceMatrix;
  image.frustumCulled = false;
  return image;
}

// --- The air ------------------------------------------------------------------------------------

/** How high over the water the mist lies, in metres, and how much thicker it is than in the valley. */
const MIST = { over: 6.5, thicker: 1.8 };
/** How much of that mist there is at sundown, when the valley has none. */
const EVENING_MIST = 1.1;
/** How much thicker the air over all that water is at any hour, so that the trees fade one behind another. */
const THICKER_AIR = 0.8;
/** And how it leans, by day, to the colour of the light that comes through it. */
const GOLD = new THREE.Color('#dcdcae');
const GILDED = { air: 0.55, haze: 0.3, cool: 0.1 };
/** In the evening it is warmer, and there is more of it, or all that mist would be as pink as the sky. */
const EVENING_GOLD = new THREE.Color('#f0c084');
const EVENING_GILDED = { air: 0.8, haze: 0.6, cool: 0.55 };
const [light, leant] = [new THREE.Color(), new THREE.Color()];

/**
 * The swamp's own air. The morning mist, which elsewhere lies only by the lake (see atmosphere.js), lies on
 * the water here, and comes back in the evening. As the car comes in, the valley's fades out before the
 * swamp's fades in, so none of it is seen to rise.
 */
export function swampMist(group) {
  let into = 0;
  return {
    update(_dt, night, player) {
      if (player) into = smoothstep(-SWAMP.outside(player.x, player.z), -330, 0);
      if (into <= 0) return;
      let scene = group;
      while (scene.parent) scene = scene.parent;
      // How far the sun has gone down is told by how wide the haze glows round it.
      const evening = smoothstep(26 - HAZE.glow[1], 2, 14);
      HAZE.mist[0] *= into < 0.5 ? 1 - into * 2 : (into * 2 - 1) * MIST.thicker;
      if (into >= 0.5) {
        HAZE.mist[0] = Math.max(HAZE.mist[0], evening * (into * 2 - 1) * EVENING_MIST);
        HAZE.mist[1] = WATER + MIST.over;
      }
      if (!scene.fog) return;
      scene.fog.density *= 1 + THICKER_AIR * into * (1 - 0.6 * evening);
      const gold = into * (1 - night);
      const share = of => gold * lerp(GILDED[of], EVENING_GILDED[of], evening);
      light.lerpColors(GOLD, EVENING_GOLD, evening);
      for (const [shown, of] of [
        [HAZE.airColor, 'air'],
        [HAZE.coolColor, 'cool'],
      ]) {
        gild(leant.fromArray(shown).convertSRGBToLinear(), share(of));
        leant.convertLinearToSRGB().toArray(shown);
      }
      // The far haze is the fog's own colour and the sky's at the horizon, which have to match.
      gild(scene.fog.color, share('haze'));
      leant.copy(scene.fog.color).convertLinearToSRGB().toArray(HAZE.color);
    },
  };
}

/** Leans one of the haze's colours towards the light's by a share, keeping it as bright as it is. */
function gild(color, share) {
  const bright = (color.r + color.g + color.b) / (light.r + light.g + light.b);
  color.r = lerp(color.r, light.r * bright, share);
  color.g = lerp(color.g, light.g * bright, share);
  color.b = lerp(color.b, light.b * bright, share);
}

// --- Fireflies ----------------------------------------------------------------------------------

/** What the fireflies are drawn with, made once however often the swamp is built: the renderer holds on to every material with a shader of its own. */
const fireflyMaterial = new THREE.ShaderMaterial({
  name: 'fireflies',
  uniforms: { time: SWAY.time, dark: { value: 0 }, waterLevel: { value: WATER }, dotShare: DOT_SHARE },
  vertexShader: /* glsl */ `
    uniform float dotShare;
    uniform float time;
    uniform float dark;
    uniform float waterLevel;
    attribute vec3 phase;
    varying float glow;
    void main() {
      float t = time * 0.35 * phase.y + phase.x;
      vec3 at = position + vec3( sin( t ) + sin( t * 0.43 + 2.0 ), 0.5 * sin( t * 0.77 + 1.0 ), cos( t * 0.9 ) + sin( t * 0.31 ) ) * 1.3;
      if ( phase.z > 0.5 ) {
        // Its image, on the water between it and the eye.
        float over = max( at.y - waterLevel, 0.0 );
        float eyeOver = max( cameraPosition.y - waterLevel, 0.1 );
        at = cameraPosition + ( vec3( at.x, waterLevel - over, at.z ) - cameraPosition ) * eyeOver / ( eyeOver + over );
        at.y = waterLevel + 0.06;
      }
      vec4 seen = viewMatrix * vec4( at, 1.0 );
      float away = - seen.z;
      glow = pow( 0.5 + 0.5 * sin( t * 3.1 + phase.x * 7.0 ), 3.0 ) * dark * ( 1.0 - smoothstep( 80.0, 150.0, away ) ) * ( 1.0 - 0.55 * phase.z );
      gl_Position = projectionMatrix * seen;
      // A small light a few centimetres across, and never less than a couple of dots.
      gl_PointSize = clamp( 560.0 / max( away, 1.0 ), 7.0, 52.0 ) * dotShare;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float glow;
    void main() {
      float out_ = length( gl_PointCoord - 0.5 ) * 2.0;
      float halo = exp( - out_ * out_ * 4.0 ) * ( 1.0 - smoothstep( 0.75, 1.0, out_ ) );
      float light = 1.0 - smoothstep( 0.08, 0.32, out_ );
      gl_FragColor = vec4( ( vec3( 0.42, 0.55, 0.1 ) * halo + vec3( 0.75, 0.8, 0.45 ) * light ) * glow, 1.0 );
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

/**
 * Fireflies about the `spots` ({ x, y, z, radius, count }): each drifts about, and glows and fades in its
 * own time, over its image in the water. They come out as it gets dark. All of them are one set of points,
 * moved by the graphics card.
 */
export function addFireflies(group, spots, seed) {
  const random = createRandom(seed);
  const positions = [];
  const phases = [];
  for (const { x, y, z, radius, count } of spots) {
    for (let k = 0; k < count; k++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * radius;
      const at = [x + Math.cos(a) * r, y + 0.4 + random() ** 1.6 * 4.5, z + Math.sin(a) * r];
      const phase = [random() * 100, 0.7 + random() * 0.6];
      positions.push(...at, ...at);
      phases.push(...phase, 0, ...phase, 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('phase', new THREE.Float32BufferAttribute(phases, 3));
  const points = new THREE.Points(geometry, fireflyMaterial);
  points.name = 'swamp-fireflies';
  points.visible = false;
  group.add(points);
  return {
    update(_dt, night) {
      const dark = smoothstep(night, 0.35, 0.85);
      points.visible = dark > 0.01;
      fireflyMaterial.uniforms.dark.value = dark;
    },
  };
}
