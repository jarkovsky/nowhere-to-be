// A cheap mirror for flat water: the sky's colour, as the sky dome draws it but a little darker
// and richer, mixed in mostly at grazing angles, with a dark band where the far hills would stand
// in it. Nothing is drawn twice: the colour comes from the same haze the fog and the sky use.
// A car's paint and glass, which face every way, take a sheen of the same sky (see sheenOfSky).
import { WETNESS } from './detail.js';
import { HAZE } from './sky.js';

const PARS = /* glsl */ `
  uniform float skyMirror;
  uniform float skySaturation;
  uniform float skyDark;
  uniform float skyBand;
  uniform vec3 hazeZenith;
  varying vec3 vMirrorPosition;
  #ifdef MIRROR_MASK
    varying float vMirror;
  #endif
`;

const VERTEX = /* glsl */ `
  #include <project_vertex>
  vec4 mirrorPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    mirrorPosition = instanceMatrix * mirrorPosition;
  #endif
  vMirrorPosition = ( modelMatrix * mirrorPosition ).xyz;
  #ifdef MIRROR_MASK
    vMirror = mirror;
  #endif
`;

const FRAGMENT = /* glsl */ `
  #ifdef USE_FOG
  {
    vec3 toEye = normalize( cameraPosition - vMirrorPosition );
    // Straight back off a flat surface.
    vec3 mirrored = vec3( - toEye.x, abs( toEye.y ), - toEye.z );
    float fresnel = 0.02 + 0.98 * pow( 1.0 - clamp( toEye.y, 0.0, 1.0 ), 5.0 );
    vec3 sky = mix( hazeColor( mirrored ), hazeZenith, skyRise( mirrored.y ) );
    // Water shows the sky darker than it is, and richer or greyer than it, as the material says.
    float grey = dot( sky, vec3( 0.3, 0.59, 0.11 ) );
    sky = mix( vec3( grey ), sky, skySaturation ) * skyDark;
    float mask = 1.0;
    #ifdef MIRROR_MASK
      mask = vMirror;
    #endif
    // The hills on the far shore, a dark band low in the sky, strongest where the view is lowest.
    float hills = smoothstep( 0.0, 0.008, mirrored.y ) * ( 1.0 - smoothstep( 0.06, 0.22, mirrored.y ) );
    outgoingLight *= 1.0 - hills * clamp( fresnel * 2.0, 0.0, 1.0 ) * 0.8 * skyBand;
    outgoingLight = mix( outgoingLight, sky, fresnel * skyMirror * mask );
  }
  #endif
  #include <opaque_fragment>
`;

/** How much of the sky the lake and the fjord mirror at the most (at the lowest angles). */
export const WATER_MIRROR = { strength: 0.38, saturation: 1.55, dark: 0.78, band: 1 };

/**
 * Makes a material (a Lambert one, already with fog) mirror the sky, and returns it. `options`
 * are `strength` (the most of the sky that mixes in, 0 to 1), `saturation` and `dark` (how rich
 * and how bright the sky it mirrors is, 1 being as the sky is), `band` (the strength of the dark
 * band of far hills, 0 for none) and `mask` (true where the geometry has a `mirror` attribute, 1 where it
 * mirrors and 0 where it doesn't).
 */
export function reflectSky(material, options) {
  const { strength, saturation, dark, band, mask = false } = options;
  if (mask) material.defines = { ...material.defines, MIRROR_MASK: '' };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      skyMirror: { value: strength },
      skySaturation: { value: saturation },
      skyDark: { value: dark },
      skyBand: { value: band },
      hazeZenith: { value: HAZE.zenith },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS}${mask ? 'attribute float mirror;' : ''}`)
      .replace('#include <project_vertex>', VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <opaque_fragment>', FRAGMENT);
  };
  return material;
}

const SHEEN_PARS = /* glsl */ `
  uniform float sheenGlance;
  uniform float sheenFacing;
  uniform float sheenWet;
  uniform vec2 sheenDark;
  uniform float wetness;
  uniform vec3 hazeZenith;
  varying vec3 vSheenNormal;
`;

const SHEEN_NORMAL = /* glsl */ `
  #include <beginnormal_vertex>
  #ifdef USE_INSTANCING
    vSheenNormal = mat3( modelMatrix ) * mat3( instanceMatrix ) * objectNormal;
  #else
    vSheenNormal = mat3( modelMatrix ) * objectNormal;
  #endif
`;

/** The sky a picture is taken under where there is no haze to ask, as in the garage's pictures. */
const STUDIO_SKY = 'vec3( 0.5, 0.58, 0.62 )';

const SHEEN = /* glsl */ `
  {
    // The way to the eye and the way the surface faces, both in the world.
    vec3 sheenEye = normalize( inverseTransformDirection( vViewPosition, viewMatrix ) );
    vec3 sheenFace = normalize( vSheenNormal );
    vec3 mirrored = reflect( - sheenEye, sheenFace );
    vec3 upward = normalize( vec3( mirrored.x, abs( mirrored.y ) + 0.02, mirrored.z ) );
    #ifdef USE_FOG
      vec3 sky = mix( hazeColor( upward ), hazeZenith, smoothstep( 0.0, 0.75, sqrt( upward.y ) ) * 0.85 );
    #else
      vec3 sky = ${STUDIO_SKY};
    #endif
    // Below the horizon it is the ground that shows in it, and just above it the hills, darker than the sky.
    sky *= mix( 0.22, 1.0, smoothstep( - 0.1, 0.4, mirrored.y ) );
    float glancing = pow( 1.0 - max( dot( sheenFace, sheenEye ), 0.0 ), 4.0 );
    float sheen = mix( sheenFacing, sheenGlance, glancing ) * ( 1.0 + sheenWet * wetness );
    sheen *= sheenOpen;
    #if SKY_SHEEN == 2
      outgoingLight = mix( outgoingLight, sky, min( sheen, 1.0 ) );
    #else
      outgoingLight += sky * sheen;
    #endif
  }
  #include <opaque_fragment>
`;

/**
 * How much of the shine there is at each point, for the sky and the glint of the sun alike: none on
 * the darkest corners, which are hollows or black trim, and none where mud lies.
 */
const OPEN = /* glsl */ `
  float sheenOpen = 1.0;
  #if SKY_SHEEN == 1
    sheenOpen = smoothstep( sheenDark.x, sheenDark.y, max( vColor.r, max( vColor.g, vColor.b ) ) );
  #endif
  #ifdef MUDDY
    sheenOpen *= 1.0 - mudCover;
  #endif
  material.specularStrength *= sheenOpen;
`;

/**
 * Gives a Phong material with vertex colours, lit by its normals, the sheen of the sky on
 * a curved surface, a car's paint or its glass, and returns it: the sky's colour the way each
 * part of it is turned, a dim ground below the horizon, most of it where the surface is seen at
 * a low angle. `facing` is how much of it shows seen straight on and `glance` at the lowest
 * angles, each from 0 to 1; `wet` is how much more there is in the rain, as a share. With `solid`
 * the sky takes the place of the surface's own colour, as in glass; without, it is added to it,
 * as on paint, and corners whose colour is as dark as the first of `dark` have no shine, those as
 * light as the second all of it. The mud on a car (see car.js) hides it.
 */
export function sheenOfSky(material, { facing, glance, wet = 0, solid = false, dark = [0, 0.01] }) {
  // The two kinds are different shaders, and neither is the shader of a material without it.
  material.defines = { ...material.defines, SKY_SHEEN: solid ? 2 : 1 };
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, {
      sheenFacing: { value: facing },
      sheenGlance: { value: glance },
      sheenWet: { value: wet },
      sheenDark: { value: dark },
      wetness: WETNESS,
      hazeZenith: { value: HAZE.zenith },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSheenNormal;')
      .replace('#include <beginnormal_vertex>', SHEEN_NORMAL);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SHEEN_PARS}`)
      .replace('#include <lights_phong_fragment>', `#include <lights_phong_fragment>\n${OPEN}`)
      .replace('#include <opaque_fragment>', SHEEN);
  };
  return material;
}
