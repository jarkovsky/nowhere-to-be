// The sky and the haze. The haze is the renderer's fog, changed so that its colour depends on
// where you look and on how deep in it a thing is. Far off it is the colour of the sky at the
// horizon, pale and bright, warm towards the sun and cool away from it, so the furthest hills melt
// into the sky. Nearer by it is the colour of the air itself, a richer one (peach by day, pink at
// sunset, blue at night and in the rain), so each ridge takes that colour first and then pales:
// that is what sets one ridge off from the next. It stays thin over the first hundred metres or two
// and then thickens faster than plain fog does, and is thicker low down, so it settles in the
// valley. In the early morning a thin mist lies in the lowest ground (the lake basin and the
// oxbow), added to the same fog. The sky is a dome around the camera that starts from the same
// colours at the horizon and deepens towards the top, with the sun in it, so the far hills meet it
// without a seam.
//
// The haze is mixed in after the picture's tones are set (see tones.js), so its colours are given
// as they are to show on the screen, and the sky is painted in the same: one colour here is one
// colour on the hills and in the sky.
import * as THREE from 'three';
import { LIGHT_SHOWING } from './tones.js';

/** A pale day, which the haze is until the atmosphere sets it (see atmosphere.js). */
const DAY = [0.97, 0.92, 0.83];

/**
 * Shared by every material that has fog, and by the sky. Plain arrays rather than vectors:
 * the renderer copies vectors for each material, but passes these along as they are, so
 * setting them once updates them everywhere. The colours are as they show on the screen.
 */
export const HAZE = {
  /** The haze far off, which the renderer hands the materials itself as the fog's colour: here for the sky. */
  color: new Float32Array(DAY),
  /** The haze round the sun, or the moon. */
  sunColor: new Float32Array(DAY),
  sunDirection: new Float32Array([0, 1, 0]),
  /** How far the haze takes that colour: right at the sun and how tightly round it (a power), and across that whole side of the sky. */
  glow: new Float32Array([0.7, 7, 0.3]),
  /** The haze on the side away from the sun: a little cooler by day, bluer at sunrise and sunset. */
  coolColor: new Float32Array(DAY),
  /** The air between the camera and what is not yet far off. */
  airColor: new Float32Array(DAY),
  /** The sky straight up, for what the water mirrors: as light, before the picture's tones are set. */
  zenith: new Float32Array(3),
  /**
   * The colour water and wet ground take from higher up the sky, and how much of it. Even still water
   * is never flat, so what it gives back is not the pale line of the horizon alone but some of the
   * blue above it: without that a sea under a bright, warm horizon would be brown.
   */
  mirror: new Float32Array(4),
  /** The morning mist: how much of it there is from 0 to 1, and the height it lies up to. */
  mist: new Float32Array([0, 3, 0]),
};

/**
 * In clear air the haze thickens with the distance `d` as `d (1 - HAZE_NEAR + d HAZE_FAR / 1000)`:
 * less than plain fog close by, so the first hundred metres or two stay clear, and faster further
 * off, so that it has hidden nearly as much by the far hills as it would have. Rain and blizzards already
 * fill the air, so they keep to plain fog. What is lost in the haze is worked out from the same
 * (see sight.js).
 */
export const HAZE_NEAR = 0.5;
export const HAZE_FAR = 0.6;
/** How thick the fog is in clear air; and from where to where, as rain or snow fills it, it turns to plain fog. */
export const CLEAR_AIR = 0.0015;
export const HAZE_THICK = [0.0026, 0.0046];

/**
 * How far up the sky is still the haze's own colour: `skyRise` is how much of the colour overhead
 * it has taken, by the height of the way looked along (its `y`, from 0 level to 1 straight up).
 * The brightness of the horizon reaches well up before the sky deepens.
 */
const SKY_RISE = /* glsl */ `
  float skyRise( float up ) {
    return smoothstep( 0.0, 1.0, pow( max( up, 0.0 ), 0.6 ) ) * 0.9;
  }
`;

/** The same, for working out what stands against the sky above the haze (see sight.js). */
export function skyRise(up) {
  const t = Math.min(1, Math.max(0, up) ** 0.6);
  return t * t * (3 - 2 * t) * 0.9;
}

const HAZE_COLOR = /* glsl */ `
  // The haze far off in a direction, as it shows: the colour of the sky at the horizon there.
  vec3 hazeShown( vec3 direction ) {
    float facing = dot( direction, hazeSunDirection );
    float sun = max( facing, 0.0 );
    vec3 away = mix( fogColor, hazeCoolColor, smoothstep( 0.3, - 0.8, facing ) );
    return mix( away, hazeSunColor, min( hazeGlow.x * pow( sun, hazeGlow.y ) + hazeGlow.z * sun * sun, 1.0 ) );
  }
  ${SKY_RISE}
`;

/** For what mirrors the sky: the sky low down in a direction, as light, which the picture's tones then show as it is up there. */
const HAZE_LIGHT = /* glsl */ `
  ${LIGHT_SHOWING}
  vec3 hazeColor( vec3 direction ) {
    return lightShowing( mix( hazeShown( direction ), hazeMirror.rgb, hazeMirror.a ) );
  }
`;

THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
  #ifdef USE_FOG
    #ifndef MANY_CORNERS
      varying float vFogDepth;
    #endif
    varying vec3 vFogOffset;
  #endif
`;

THREE.ShaderChunk.fog_vertex = /* glsl */ `
  #ifdef USE_FOG
    #ifndef MANY_CORNERS
      vFogDepth = - mvPosition.z;
    #endif
    // From the camera to the point, turned back into world space.
    vFogOffset = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
  #endif
`;

THREE.ShaderChunk.fog_pars_fragment = /* glsl */ `
  #ifdef USE_FOG
    uniform vec3 fogColor;
    uniform vec3 hazeSunColor;
    uniform vec3 hazeSunDirection;
    uniform vec3 hazeGlow;
    uniform vec3 hazeCoolColor;
    uniform vec3 hazeAirColor;
    uniform vec4 hazeMirror;
    uniform vec3 hazeMist;
    // Not handed on for shapes with many corners, but worked out (see shading.js).
    #ifndef MANY_CORNERS
      varying float vFogDepth;
    #endif
    varying vec3 vFogOffset;
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear;
      uniform float fogFar;
    #endif
    ${HAZE_COLOR}
    ${HAZE_LIGHT}
    // The haze before something that is lost in it by the share given: the air's own colour until it is
    // deep in it, which is what a far range stands out against the sky by, and wholly the far haze's just
    // before the thing is lost, so that nothing shows of its going. Mist is pale however thin it is, and
    // misty is its share of the haze there.
    vec3 hazeAt( vec3 direction, float amount, float misty ) {
      float far = clamp( ( amount - 0.2 ) / 0.76, 0.0, 1.0 );
      far *= far;
      far *= far;
      far *= far;
      return mix( hazeAirColor, hazeShown( direction ), max( far, misty ) );
    }
  #endif
`;

THREE.ShaderChunk.fog_fragment = /* glsl */ `
  #ifdef USE_FOG
    float hazeMisty = 0.0;
    #ifdef MANY_CORNERS
      float vFogDepth = vViewPosition.z;
    #endif
    #ifdef FOG_EXP2
      // The scene's density is used for haze that is thicker in the valley than up on the hills,
      // judged halfway along the line of sight. In clear air it stays thin close by and thickens
      // faster further off, so that every ridge stands out against the one behind it; rain and
      // blizzards already fill the air, so they keep to plain haze.
      float hazeHeight = cameraPosition.y + vFogOffset.y * 0.5;
      float hazeDensity = fogDensity * mix( 1.6, 0.6, smoothstep( - 5.0, 130.0, hazeHeight ) );
      float hazeClear = 1.0 - smoothstep( ${HAZE_THICK.map(d => d.toFixed(4)).join(', ')}, fogDensity );
      float hazeReach = vFogDepth * ( 1.0 + hazeClear * ( vFogDepth * ${(HAZE_FAR / 1000).toFixed(5)} - ${HAZE_NEAR.toFixed(2)} ) );
      float fogFactor = 1.0 - exp( - hazeDensity * hazeReach );
      // The morning mist, lying below the height in hazeMist.y and thinning out over the metres above it:
      // how much of the way to the point is under that, judged at the camera, halfway and at the point.
      if ( hazeMist.x > 0.001 ) {
        float lowest = cameraPosition.y;
        float middle = lowest + vFogOffset.y * 0.5;
        float highest = lowest + vFogOffset.y;
        float inside = 1.0 - ( smoothstep( hazeMist.y - 5.0, hazeMist.y, lowest ) + 2.0 * smoothstep( hazeMist.y - 5.0, hazeMist.y, middle ) + smoothstep( hazeMist.y - 5.0, hazeMist.y, highest ) ) * 0.25;
        float mist = min( 1.0 - exp( - hazeMist.x * 0.0045 * vFogDepth * inside ), 0.8 );
        fogFactor = 1.0 - ( 1.0 - fogFactor ) * ( 1.0 - mist );
        hazeMisty = mist / max( fogFactor, 0.0001 );
      }
    #else
      float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeAt( normalize( vFogOffset ), fogFactor, hazeMisty ), fogFactor );
  #endif
`;

for (const shader of Object.values(THREE.ShaderLib)) {
  if (!shader.uniforms.fogColor) continue;
  shader.uniforms.hazeSunColor = { value: HAZE.sunColor };
  shader.uniforms.hazeSunDirection = { value: HAZE.sunDirection };
  shader.uniforms.hazeGlow = { value: HAZE.glow };
  shader.uniforms.hazeCoolColor = { value: HAZE.coolColor };
  shader.uniforms.hazeAirColor = { value: HAZE.airColor };
  shader.uniforms.hazeMirror = { value: HAZE.mirror };
  shader.uniforms.hazeMist = { value: HAZE.mist };
}

/** Far enough for the most distant hills, but inside the camera's far plane. */
const DOME_RADIUS = 1850;

/**
 * The dome, with soft clouds drifting across it and the sun, which the clouds pass in front
 * of. Its colours are set through the material's uniforms every frame, as they are to show on the
 * screen: it is painted, not lit, so the picture's tones are not set for it again.
 */
export function createSkyDome() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      fogColor: { value: HAZE.color },
      hazeSunColor: { value: HAZE.sunColor },
      hazeSunDirection: { value: HAZE.sunDirection },
      hazeGlow: { value: HAZE.glow },
      hazeCoolColor: { value: HAZE.coolColor },
      zenith: { value: new THREE.Color() },
      cloudColor: { value: new THREE.Color() },
      /** How much of the sky the clouds cover, from 0 to 1. */
      cloudCover: { value: 0.3 },
      /** Seconds, for the clouds' drift. */
      time: { value: 0 },
      sunDirection: { value: new THREE.Vector3(0, 1, 0) },
      /** Black when the sun isn't out. */
      sunColor: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 fogColor;
      uniform vec3 hazeSunColor;
      uniform vec3 hazeSunDirection;
      uniform vec3 hazeGlow;
      uniform vec3 hazeCoolColor;
      uniform vec3 zenith;
      uniform vec3 cloudColor;
      uniform float cloudCover;
      uniform float time;
      uniform vec3 sunDirection;
      uniform vec3 sunColor;
      varying vec3 vDirection;
      ${HAZE_COLOR}

      float hash( vec2 p ) {
        p = fract( p * vec2( 123.34, 456.21 ) );
        p += dot( p, p + 45.32 );
        return fract( p.x * p.y );
      }
      float noise( vec2 p ) {
        vec2 i = floor( p );
        vec2 f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        return mix(
          mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ),
          mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ),
          f.y
        );
      }
      float clouds( vec2 p ) {
        float value = 0.0;
        float weight = 0.5;
        for ( int i = 0; i < 4; i ++ ) {
          value += weight * noise( p );
          p = p * 2.07 + vec2( 17.1, 4.3 );
          weight *= 0.5;
        }
        return value;
      }

      void main() {
        vec3 direction = normalize( vDirection );
        // At the horizon it is the haze far off, exactly, glow and all: the hills lost in the haze are that colour too.
        vec3 color = mix( hazeShown( direction ), zenith, skyRise( direction.y ) );

        // The sun, and the light spilling a little way round it: tight enough to be gone by the horizon under it.
        float sun = dot( direction, sunDirection );
        color += sunColor * 0.45 * pow( max( sun, 0.0 ), 600.0 );
        color = mix( color, sunColor, smoothstep( 0.99982, 0.99988, sun ) );

        // Clouds on a flat layer overhead, so they bunch up towards the horizon, stretched
        // along the wind and fading out before they reach the hills.
        vec2 layer = direction.xz / ( direction.y + 0.12 );
        float shape = clouds( layer * vec2( 0.9, 2.2 ) + vec2( time * 0.006, time * 0.002 ) );
        float edge = 0.62 - cloudCover * 0.32;
        float cover = smoothstep( edge, edge + 0.16, shape );
        cover *= smoothstep( 0.02, 0.2, direction.y ) * 0.85;
        vec3 lit = mix( cloudColor, hazeSunColor, 0.5 * pow( max( sun, 0.0 ), 6.0 ) );
        color = mix( color, lit, cover );

        gl_FragColor = vec4( color, 1.0 );
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_RADIUS, 32, 16), material);
  dome.name = 'sky';
  dome.frustumCulled = false;
  // Drawn after everything solid, so only the sky that shows between things is filled in.
  dome.renderOrder = 1000;
  dome.matrixAutoUpdate = false;
  dome.onBeforeRender = (renderer, scene, camera) => {
    dome.position.copy(camera.position);
    dome.updateMatrix();
    dome.updateMatrixWorld();
  };
  return dome;
}
