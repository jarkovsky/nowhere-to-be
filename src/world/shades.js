// The colour of a corner in one byte a number, and the light of a window pane in the byte that is left over. Eight bits
// of light as it is would step where it is dark, so it is the root of it that is kept, as a picture on a screen does: no
// colour is then off by more than half of what a screen can show. Three.js's shaders, which take the colours of every shape
// by the one piece of code, take either kind here: what is kept so counts from two, and a colour never comes to more than one.
import * as THREE from 'three';

/** What full light is kept as, over what none is: from 2 to 255. */
const LEVELS = 253;
const LEAST = 2;
/** And of a pane's light (see glowOf in windowlight.js) how many turns there are, and how many steps of brightness in each. */
const TURNS = 4;
const STEPS = 62;

const TAKEN = 'vColor *= color;';
if (!THREE.ShaderChunk.color_vertex.includes(TAKEN)) throw new Error(`Not in three.js's shaders: ${TAKEN}`);
THREE.ShaderChunk.color_vertex = THREE.ShaderChunk.color_vertex.replace(
  TAKEN,
  /* glsl */ `
	#ifdef USE_COLOR_ALPHA
		vColor *= color;
	#else
		vec3 rootOfColor = ( color - ${LEAST}.0 ) / ${LEVELS}.0;
		vColor *= color.x > 1.5 ? rootOfColor * rootOfColor : color;
	#endif`,
);

/** What a vertex shader has the light of a pane from, `glowHere()`, kept either way: a number by itself has 1 for its fourth. */
export const GLOW_PARS = /* glsl */ `
	attribute vec4 glow;
	float glowHere() {
		if ( glow.w == 1.0 ) return glow.x;
		if ( glow.w == 0.0 ) return 0.0;
		float turn = floor( ( glow.w - ${LEAST}.0 + 0.5 ) / ${STEPS + 1}.0 );
		return turn + ( glow.w - ${LEAST}.0 - turn * ${STEPS + 1}.0 ) / ${STEPS}.0;
	}
`;

/** Writes the colours of the corners from `from` to `to` in `array` into `bytes`, four to a corner; false for one that is out of bounds. */
export function shortColours(array, bytes, from, to) {
  for (let i = from; i < to; i++) {
    for (let k = 0; k < 3; k++) {
      const value = array[i * 3 + k];
      if (!(value >= 0 && value <= 1.001)) return false;
      bytes[i * 4 + k] = LEAST + Math.round(Math.sqrt(Math.min(value, 1)) * LEVELS);
    }
  }
  return true;
}

/** The same for the light of the panes, into the fourth byte of each corner. */
export function shortGlow(array, bytes, from, to) {
  for (let i = from; i < to; i++) {
    const value = array[i];
    if (!(value >= 0 && value < TURNS)) return false;
    const turn = Math.floor(value);
    bytes[i * 4 + 3] = value === 0 ? 0 : LEAST + turn * (STEPS + 1) + Math.round((value - turn) * STEPS);
  }
  return true;
}

/** The colour kept as `byte`. */
export const colourOf = byte => ((byte - LEAST) / LEVELS) ** 2;
