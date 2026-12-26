// The tones of the picture: how the light worked out for each dot becomes the colour shown. It is
// done in every material's own shader, where three.js maps tones, so nothing is drawn twice. The
// curve is the game's own: it keeps the middle tones where a film curve puts them, lets the darkest
// ones fall away gently, so that nothing in the shade goes black, and bends the brightest over
// softly towards white, so that a lamp glows and does not go flat. Each of red, green and blue is
// bent by itself, which is what whitens a lamp, but that alone washes the colour out of anything
// bright; so half of the way the three are kept in step with the strongest of them instead, and a
// sunlit field keeps its gold. The hold lets go as the light passes white.
import * as THREE from 'three';

/** How bright the picture is: what the light is multiplied by before the curve. */
export const EXPOSURE = 1.05;

/** The curve, for light `x`: `x (RISE x + FOOT) / (x (RISE x + SHOULDER) + 1)`. */
const RISE = 6.285;
const FOOT = 0.5775;
const SHOULDER = 1.3455;

/** How far a bright colour is kept as rich as it was, and the light, in whites, over which that is given up. */
const HOLD = 0.5;
const LET_GO = [1, 4];

const glsl = number => number.toFixed(4);

/** Where three.js leaves room for a curve of one's own. */
const OWN = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes(OWN)) throw new Error(`Not in three.js's shaders: ${OWN}`);

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  OWN,
  /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
	color = max( color * toneMappingExposure, 0.0 );
	vec3 each = color * ( ${glsl(RISE)} * color + ${glsl(FOOT)} ) / ( color * ( ${glsl(RISE)} * color + ${glsl(SHOULDER)} ) + 1.0 );
	float most = max( max( color.r, color.g ), max( color.b, 0.0001 ) );
	float kept = ( ${glsl(RISE)} * most + ${glsl(FOOT)} ) / ( most * ( ${glsl(RISE)} * most + ${glsl(SHOULDER)} ) + 1.0 );
	float hold = ${glsl(HOLD)} * ( 1.0 - smoothstep( ${glsl(LET_GO[0])}, ${glsl(LET_GO[1])}, most ) );
	return saturate( mix( each, color * kept, hold ) );
}`,
);

/** What the curve makes of light `x` in one of red, green and blue, before the hold: from 0 up to 1. */
export const toned = x => (x * (RISE * x + FOOT)) / (x * (RISE * x + SHOULDER) + 1);

/** The light the curve makes `y` of: the other way round. */
function untoned(y) {
  const a = RISE * (1 - y);
  const b = FOOT - y * SHOULDER;
  return (Math.sqrt(b * b + 4 * a * y) - b) / (2 * a);
}

/**
 * The brightest a colour shown is worked back to a light from. Nearer white the curve is so flat that
 * the light behind it runs away: a peach sky's red would be ten times its green, and water mirroring
 * a part of it would turn scarlet.
 */
const BRIGHTEST = 0.8;

/**
 * The light that is shown as the colour `shown`, one of red, green and blue as it is on the screen
 * (from 0 to 1): what a mirror must give back for the sky to look in it as it does above. The hold
 * is left out, so a rich colour comes back a little richer.
 */
export function lightShowing(shown) {
  const linear = shown <= 0.04045 ? shown / 12.92 : ((shown + 0.055) / 1.055) ** 2.4;
  return untoned(Math.min(linear, BRIGHTEST)) / EXPOSURE;
}

/** The same in a shader, for a whole colour. */
export const LIGHT_SHOWING = /* glsl */ `
  vec3 lightShowing( vec3 shown ) {
    vec3 y = min( sRGBTransferEOTF( vec4( shown, 1.0 ) ).rgb, ${glsl(BRIGHTEST)} );
    vec3 a = ${glsl(RISE)} * ( 1.0 - y );
    vec3 b = ${glsl(FOOT)} - y * ${glsl(SHOULDER)};
    return ( sqrt( b * b + 4.0 * a * y ) - b ) / ( 2.0 * a * ${glsl(EXPOSURE)} );
  }
`;

/** Has `renderer` map its tones with the curve. */
export function setTones(renderer) {
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
}
